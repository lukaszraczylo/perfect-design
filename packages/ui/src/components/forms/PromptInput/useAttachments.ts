import { computed, nextTick, onBeforeUnmount, ref, type Ref } from 'vue'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import type { FileRejection, FileRejectReason } from '../FileDropzone/FileDropzone.vue'
import { formatLabel } from '../Field/format-label'
import { formatFileSize } from '../PromptAttachments/size'

export interface PromptInputLabels {
  attach: string
  drop: string
  added: string
  addedMany: string
  typeNotAllowed: string
  tooLarge: string
  onlyOne: string
  atMost: string
  /** File name, without extension, for a pasted image. */
  pastedImage: string
}

const DEFAULT_LABELS: PromptInputLabels = {
  attach: 'Attach files',
  drop: 'Drop files to attach',
  added: '{name} added',
  addedMany: '{count} files added',
  typeNotAllowed: 'file type not allowed',
  tooLarge: 'larger than {size}',
  onlyOne: 'Only one file is allowed',
  atMost: 'At most {count} files are allowed',
  pastedImage: 'pasted-image-{n}',
}

interface AttachmentProps {
  attachable?: boolean
  accept?: string
  maxSize?: number
  maxFiles?: number
  multiple?: boolean
  fileCount?: number
  labels?: Partial<PromptInputLabels>
}

interface AttachmentOptions {
  root: Ref<HTMLElement | null>
  locked: Ref<boolean>
  attach: (files: File[]) => void
  reject: (rejections: FileRejection[], message: string) => void
}

/** Name every browser gives a clipboard image that has no file behind it. */
const GENERIC_IMAGE = /^image\.(png|jpe?g|gif|webp|bmp|tiff?|avif)$/i

// FileDropzone keeps its matching private: keep the two in step.
function matchesType(file: File, accept: string | undefined): boolean {
  const tokens = (accept ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const mime = (file.type || '').toLowerCase()
  return tokens.some((t) => {
    if (t.startsWith('.')) return name.endsWith(t)
    if (t.endsWith('/*')) return mime.startsWith(t.slice(0, -1))
    return mime === t
  })
}

/** A copied file also puts its name on the clipboard as text. Any other text is content the person wants to paste. */
function isOnlyFileNames(text: string, files: File[]): boolean {
  const names = new Set(files.map((f) => f.name))
  return text.split(/\r\n|\r|\n/).every((line) => !line.trim() || names.has(line.trim()))
}

/** A dropped folder also shows up in `files`, as an unreadable entry: only the items can tell it apart. */
function droppedFiles(data: DataTransfer): File[] {
  if (!data.items?.length) return Array.from(data.files ?? [])
  return Array.from(data.items).flatMap((item) => {
    if (item.kind !== 'file' || item.webkitGetAsEntry?.()?.isDirectory) return []
    const file = item.getAsFile()
    return file ? [file] : []
  })
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

export function useAttachments(props: AttachmentProps, options: AttachmentOptions) {
  const config = useConfig()
  const provided = useConfigLabels('promptInput', DEFAULT_LABELS)
  const text = computed<PromptInputLabels>(() => ({ ...provided.value, ...props.labels }))

  const announcement = ref('')
  // Emptied first, so the same sentence twice in a row is read twice.
  function announce(message: string) {
    announcement.value = ''
    if (message) void nextTick(() => (announcement.value = message))
  }

  function describe(rejections: FileRejection[], limit: number): string {
    const named = (reason: FileRejectReason) => rejections.filter((r) => r.reason === reason).map((r) => r.file.name).join(', ')
    const parts: string[] = []
    if (named('type')) parts.push(`${named('type')}: ${text.value.typeNotAllowed}`)
    if (named('size')) parts.push(`${named('size')}: ${formatLabel(text.value.tooLarge, { size: formatFileSize(props.maxSize, config.value.locale ?? 'en') })}`)
    if (named('count')) parts.push(limit === 1 || !props.multiple ? text.value.onlyOne : formatLabel(text.value.atMost, { count: limit }))
    return parts.join('. ')
  }

  function add(incoming: File[]) {
    if (!incoming.length) return
    const limit = !props.multiple ? 1 : props.maxFiles && props.maxFiles > 0 ? props.maxFiles : Infinity
    const room = props.multiple ? limit - Math.max(0, props.fileCount ?? 0) : limit
    const accepted: File[] = []
    const rejections: FileRejection[] = []
    for (const file of incoming) {
      if (!matchesType(file, props.accept)) rejections.push({ file, reason: 'type' })
      else if (props.maxSize !== undefined && file.size > props.maxSize) rejections.push({ file, reason: 'size' })
      else if (accepted.length >= room) rejections.push({ file, reason: 'count' })
      else accepted.push(file)
    }
    const message = rejections.length ? describe(rejections, limit) : ''
    // PromptAttachments inside the prompt announces the files it gets, so a second sentence would repeat it.
    const listed = !!options.root.value?.querySelector('[data-slot=prompt-attachments]')
    const added = !accepted.length || listed ? '' : accepted.length === 1 ? formatLabel(text.value.added, { name: accepted[0]!.name }) : formatLabel(text.value.addedMany, { count: accepted.length })
    announce([message, added].filter(Boolean).join('. '))
    if (rejections.length) options.reject(rejections, message)
    if (accepted.length) options.attach(accepted)
  }

  let pasted = 0
  function renamed(file: File): File {
    const extension = GENERIC_IMAGE.exec(file.name)?.[1]
    if (!extension) return file
    const name = `${formatLabel(text.value.pastedImage, { n: ++pasted })}.${extension}`
    return new File([file], name, { type: file.type, lastModified: file.lastModified })
  }

  function onPaste(e: ClipboardEvent) {
    if (!props.attachable || options.locked.value || e.defaultPrevented) return
    const files = Array.from(e.clipboardData?.files ?? [])
    if (!files.length || !isOnlyFileNames(e.clipboardData!.getData('text/plain'), files)) return
    e.preventDefault()
    add(files.map(renamed))
  }

  const dragging = ref(false)
  const onEscape = (e: KeyboardEvent) => e.key === 'Escape' && stop()
  // A drag can end without a `dragleave` here, for example when the element under the pointer was removed.
  const onOutside = (e: Event) => !options.root.value?.contains(e.target as Node) && stop()
  function start() {
    if (dragging.value) return
    dragging.value = true
    window.addEventListener('keydown', onEscape, true)
    window.addEventListener('dragend', stop, true)
    window.addEventListener('drop', onOutside, true)
    window.addEventListener('dragenter', onOutside, true)
  }
  function stop() {
    if (!dragging.value) return
    dragging.value = false
    window.removeEventListener('keydown', onEscape, true)
    window.removeEventListener('dragend', stop, true)
    window.removeEventListener('drop', onOutside, true)
    window.removeEventListener('dragenter', onOutside, true)
  }
  onBeforeUnmount(stop)

  function onDragOver(e: DragEvent) {
    if (!props.attachable || !hasFiles(e)) return
    // Cancelled even when blocked: the browser must not open the file.
    e.preventDefault()
    if (options.locked.value) {
      e.dataTransfer!.dropEffect = 'none'
      stop()
    } else start()
  }
  function onDragLeave(e: DragEvent) {
    if (!options.root.value?.contains(e.relatedTarget as Node | null)) stop()
  }
  function onDrop(e: DragEvent) {
    if (!props.attachable || !hasFiles(e)) return
    stop()
    if (e.defaultPrevented) return
    e.preventDefault()
    if (!options.locked.value) add(droppedFiles(e.dataTransfer!))
  }

  const input = ref<HTMLInputElement | null>(null)
  function open() {
    if (!options.locked.value) input.value?.click()
  }
  function onPick() {
    const el = input.value!
    const files = Array.from(el.files ?? [])
    // An unchanged value fires no `change`, so the same file could not be picked again.
    el.value = ''
    if (!options.locked.value) add(files)
  }

  return { text, announcement, dragging: computed(() => dragging.value && !!props.attachable && !options.locked.value), input, open, onPick, onPaste, onDragOver, onDragLeave, onDrop }
}

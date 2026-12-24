import { violation } from '../../../lib/contract'
import { hasText } from '../_shared/contract'
import type { TreeItem } from './flatten'

/** Every node, collapsed ones included: a duplicate id inside a closed branch is dropped silently otherwise. */
export function checkNodeIds(component: string, items: readonly TreeItem[]): void {
  const ids = new Set<string>()
  const seen = new Set<TreeItem>()
  const walk = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return
    for (const node of nodes as TreeItem[]) {
      if (!node || typeof node !== 'object' || seen.has(node)) continue
      seen.add(node)
      if (!hasText(node.id)) violation(component, 'requires-node-id', `every node needs a non-empty string \`id\` (found one without an id${hasText(node.label) ? `, labelled "${node.label}"` : ''}).`)
      else if (ids.has(node.id)) violation(component, 'unique-node-ids', `node ids must be unique, but "${node.id}" appears more than once. Duplicates are dropped from the tree.`)
      else ids.add(node.id)
      walk(node.children)
    }
  }
  walk(items)
}

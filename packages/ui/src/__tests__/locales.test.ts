import { beforeAll, describe, expect, it } from 'vitest'
import { CONFIG_LABEL_KEYS } from '../components/layout/ConfigProvider/labelKeys'
import pkg from '../../package.json'
import { PLURAL_SUFFIXES } from '../lib/plural'
import { labelReads } from './label-reads'

const packs = Object.fromEntries(
  Object.entries(import.meta.glob<Record<string, string>>(['../locales/*.ts', '!../locales/types.ts'], { eager: true, import: 'default' })).map(([path, pack]) => [path.slice(path.lastIndexOf('/') + 1, -3), pack]),
)

const names = Object.entries(CONFIG_LABEL_KEYS as Record<string, readonly string[]>).flatMap(([prefix, keys]) => keys.map((key) => ({ name: `${prefix}.${key.replace('*', '')}`, plural: key.endsWith('*') })))

/** The keys a complete pack of `locale` has: every name, and for plural names each category the language uses. */
function expectedKeys(locale: string): string[] {
  const used = new Intl.PluralRules(locale).resolvedOptions().pluralCategories
  const suffixes = PLURAL_SUFFIXES.filter((suffix) => used.includes(suffix.toLowerCase() as Intl.LDMLPluralRule))
  return names.flatMap(({ name, plural }) => (plural ? [name, ...suffixes.map((suffix) => `${name}${suffix}`)] : [name]))
}

// Values that are the same word in the language as in English. Each entry says why.
const SAME: Record<string, { why: string; locales: string[]; keys: RegExp }[]> = Object.fromEntries(
  ['de', 'fr', 'es', 'pl', 'ar'].map((locale) => [
    locale,
    [
      { why: 'log level names are identifiers', locales: ['de', 'fr', 'es', 'pl', 'ar'], keys: /^logViewer\.(debug|info|warn|error)$/ },
      { why: 'only placeholders and punctuation, or a mathematical symbol', locales: ['de', 'fr', 'es', 'pl', 'ar'], keys: /^(chart\.(trendEquation|xColumn|yColumn|bulletSummary|sankeySummary|pointTitle)|flowCanvas\.listNode|chatTool\.announcement|fileDropzone\.status|promptAttachments\.announcement|networkGraph\.(node|neighbours)|textarea\.count)$/ },
      { why: 'proper names of fonts, styles, palettes and keys', locales: ['de', 'fr', 'es', 'pl', 'ar'], keys: /^(fontPicker\.default|shortcutsDialog\.(alt|control|option|command|windows|escape|enter|tab|shift|backspace|delete|insert|home|end|pageUp|pageDown|plus)|accentPicker\.(indigo|cyan)|cornerPicker\.squircle|stylePicker\.terminal)$/ },
      { why: 'the month segment is written MM in these languages too', locales: ['de', 'fr', 'es', 'pl'], keys: /^datePicker\.mm$/ },
      { why: 'the day segment is written DD in these languages too', locales: ['es', 'pl'], keys: /^datePicker\.dd$/ },
      { why: 'German uses the English word', locales: ['de'], keys: /^(accentPicker\.lime|activityFeed\.info|timeline\.info|avatar\.(info|neutral)|codeBlock\.code|markdown\.code|diffViewer\.(original|diff)|chart\.treemap|descriptionList\.copied|filterBar\.filter|fontPicker\.system|palettePicker\.(nocturne|harbor)|stylePicker\.(contrast)|themeToggle\.system|timeInput\.(period|am|pm)|shortcutsDialog\.(then)|chart\.segmentsOne|dataTable\.detailsColumn|shortcutsDialog\.(join|minus)|stepper\.optional)$/ },
      { why: 'French uses the English word', locales: ['fr'], keys: /^(accentPicker\.(rose|violet)|avatar\.danger|carousel\.status|chart\.(total|totalWord|runningTitle|ranges|rangeTitle|point|points|pointName|donutSummary|sankey|treemapSummary|waterfallSummary)|chatMessage\.image|codeBlock\.code|codeViewer\.source|markdown\.(code|image)|palettePicker\.(graphite|saffron|nocturne|palette|label)|pagination\.(nav|page)|dataTable\.pagination|stylePicker\.(label|tactile|style)|surfacePicker\.(label|surface)|timeInput\.(minutes|am|pm)|transferList\.chosen|shortcutsDialog\.(option)|chart\.(defaultSeries|points(One|Many)?|axes(Many)?|segments(One|Many)?)|conversationList\.list|filterBar\.operator|fontPicker\.grotesque|palettePicker\.glacier|shortcutsDialog\.(join|apostrophe)|siteHeader\.mobileNav|timeInput\.period|timeRangePicker\.date|toaster\.label|themeSettings\.(palette|style|surface))$/ },
      { why: 'only placeholders and punctuation', locales: ['ar', 'de', 'es', 'fr', 'pl'], keys: /^mermaidDiagram\.barTitle$/ },
      { why: 'the summary is joined by a comma in these languages too', locales: ['de', 'es', 'fr', 'pl'], keys: /^mermaidDiagram\.summaryDirection$/ },
      { why: 'German and Polish use the same word', locales: ['de', 'pl'], keys: /^mermaidDiagram\.region$/ },
      { why: 'German uses the same preposition', locales: ['de'], keys: /^mermaidDiagram\.inGroup$/ },
      { why: 'French spells these diagram words the same way', locales: ['fr'], keys: /^mermaidDiagram\.(classesTitle|notesTitle|participantsTitle|messagesTitle|transitionsTitle|sectionsTitle)$/ },
      { why: 'the menu button has the same name in these languages', locales: ['fr', 'pl'], keys: /^(siteHeader|appHeader)\.menuLabel$/ },
      { why: 'German and French spell the noun the same way', locales: ['de', 'fr'], keys: /^mobileNav\.label$/ },
      { why: 'French spells the noun the same way', locales: ['fr'], keys: /^(notificationList|docsSidebar)\.label$/ },
      { why: 'Spanish uses the English word', locales: ['es'], keys: /^(activityFeed\.danger|timeline\.danger|chart\.total(Word)?|chart\.runningTitle|filterBar\.no|diffViewer\.original|stylePicker\.editorial|shortcutsDialog\.control|codeBlock\.code|chart\.(series|donutSummary|subtotalWord|treemapSummary)|shortcutsDialog\.general|stepper\.error)$/ },
      { why: 'Polish uses the English word', locales: ['pl'], keys: /^(stylePicker\.(label)|accentPicker\.lime|timeInput\.(period|am|pm)|shortcutsDialog\.(option)|surfacePicker\.label|chart\.segmentsOne|shortcutsDialog\.(join|minus))$/ },
    ].filter((entry) => entry.locales.includes(locale)),
  ]),
)

const plurals = new Set(names.filter((n) => n.plural).map((n) => n.name))
// Only a plural name has category forms: `addedMany` is a string of its own.
const bareName = (key: string) => {
  const bare = key.replace(/(Zero|One|Two|Few|Many)$/, '')
  return plurals.has(bare) ? bare : key
}

const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort()

const english = new Map<string, string>()
beforeAll(async () => {
  const reads = await labelReads()
  // A later read with a blank default (an alias of the same strings) never replaces the English text.
  for (const { prefix, defaults } of reads) for (const [name, text] of Object.entries(defaults)) if (text) english.set(`${prefix}.${name}`, text)
  for (const [alias, prefix] of [['price', 'Price'], ['rateCard', 'RateCard'], ['tieredPricing', 'TieredPricing']]) {
    for (const [key, text] of [...english]) if (key.startsWith(`${prefix}.`)) english.set(`${alias}${key.slice(prefix!.length)}`, text)
  }
})

/** The English string a key translates: the category form for `One`, else the bare (`other`) form. */
const source = (key: string) => english.get(key) ?? english.get(bareName(key)) ?? ''

describe('locale packs', () => {
  it('ships de, fr, es, pl and ar', () => expect(Object.keys(packs).sort()).toEqual(['ar', 'de', 'es', 'fr', 'pl']))

  it('exports each pack from the package', () => {
    expect(pkg.exports['./locales/*']).toEqual({ types: './dist/locales/*.d.ts', import: './dist/locales/*.js', default: './dist/locales/*.js' })
  })

  describe.each(Object.entries(packs))('%s', (locale, pack) => {
    it('has every key with the plural forms of the language, and no other key', () => {
      expect(Object.keys(pack).sort()).toEqual(expectedKeys(locale).sort())
    })

    it('has no blank value', () => {
      expect(Object.keys(pack).filter((key) => !pack[key]!.trim())).toEqual([])
    })

    it('keeps the placeholders of the English string', () => {
      const wrong = Object.entries(pack).flatMap(([key, text]) => {
        const bare = bareName(key)
        const want = [...new Set([...placeholders(source(key)), ...placeholders(source(bare))])].sort()
        // A form that stands for one exact number can say it in words.
        const got = /(Zero|One|Two)$/.test(key) && want.includes('{count}') ? [...new Set([...placeholders(text), '{count}'])].sort() : placeholders(text)
        // A blank English default leaves the wording to the component, so there is nothing to compare with.
        return !source(key) || String(got) === String(want) ? [] : [`${key}: ${got} instead of ${want}`]
      })
      expect(wrong).toEqual([])
    })

    it('leaves no English value behind', () => {
      const left = Object.keys(pack).filter((key) => pack[key]!.toLowerCase() === source(key).toLowerCase() && !SAME[locale]!.some((entry) => entry.keys.test(key)))
      expect(left).toEqual([])
    })
  })

  it('knows the English text of every key it compares', () => {
    const blank = names.filter(({ name }) => !source(name)).map(({ name }) => name)
    expect(blank).toEqual(['staleNotice.justNow'])
  })
})

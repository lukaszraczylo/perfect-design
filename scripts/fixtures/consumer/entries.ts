import { DateTimePicker, MaskedInput, NAV_LINK_KEY, ThemeSettings, TransferList } from '@perfect-design/ui'
import ar from '@perfect-design/ui/locales/ar'
import de from '@perfect-design/ui/locales/de'
import es from '@perfect-design/ui/locales/es'
import fr from '@perfect-design/ui/locales/fr'
import pl from '@perfect-design/ui/locales/pl'
import { PerfectDesignResolver } from '@perfect-design/ui/resolver'

export const packs = { ar, de, es, fr, pl }
export const components = [PerfectDesignResolver({ prefix: 'Pd' })]
export const added = [DateTimePicker, MaskedInput, NAV_LINK_KEY, ThemeSettings, TransferList]
console.log(Object.keys(packs), components, added.length)

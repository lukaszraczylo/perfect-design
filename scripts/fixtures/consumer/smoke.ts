// Bundled by Vite: using the whole namespace makes every import inside the package resolve.
import * as ui from '@perfect-design/ui'
import * as lib from '@perfect-design/ui/lib/index'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import './entries'
import './styles.css'

createApp(ui.Button).use(createPinia()).mount('#app')
export const names = [...Object.keys(ui), ...Object.keys(lib)]
console.log(names.length)

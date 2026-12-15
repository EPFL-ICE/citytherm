import App from '@/App.vue'
import vuetify from '@/plugins/vuetify'
import router from '@/router'
import { PiniaColada } from '@pinia/colada'
import { createPinia } from 'pinia'
import { createApp } from 'vue'

import './assets/main.css'

const app = createApp(App)

app.use(createPinia())
app.use(PiniaColada)
app.use(router)
app.use(vuetify)

app.mount('#app')

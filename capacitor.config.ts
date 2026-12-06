import type { CapacitorConfig } from '@capacitor/cli'
import { configDoApp } from './capacitor/ambiente'

// O app Android do Levia é uma casca nativa (Capacitor) que abre o site: o site continua sendo a única tela do app,
// e o que é nativo (widget, aviso por FCM) fica na pasta android/. Qual endereço o app abre vem de `capacitor/ambiente.ts`.
const config: CapacitorConfig = configDoApp(process.env)

export default config

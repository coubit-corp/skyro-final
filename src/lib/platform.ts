import { Capacitor } from '@capacitor/core'
import { APP_SCHEME, PUBLIC_URL } from './deepLink'

/** true dentro do app instalado (Android ou iOS); false no navegador. */
export const isNativeApp = Capacitor.isNativePlatform()

/**
 * Para onde o Supabase manda a pessoa depois de um link de e-mail (senha nova, confirmação).
 * No app, o link volta para o próprio app pelo esquema com.coubit.skyro://
 */
export function authRedirect(path: string): string {
  return isNativeApp ? `${APP_SCHEME}://${path.replace(/^\//, '')}` : `${window.location.origin}${path}`
}

/** Link para compartilhar com outra pessoa (convites): no app, usa o endereço público. */
export function shareUrl(path: string): string {
  return `${isNativeApp ? PUBLIC_URL : window.location.origin}${path}`
}

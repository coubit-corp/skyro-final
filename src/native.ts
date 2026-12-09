// Ajustes que só valem dentro do app instalado (Android e iOS).
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { isNativeApp } from './lib/platform'

/** Barra de status com ícones claros no tema escuro e escuros no tema claro. */
function syncSystemBars() {
  const dark = document.documentElement.dataset.theme !== 'light'
  SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

export function initNative() {
  if (!isNativeApp) return
  document.documentElement.classList.add('native-app')

  syncSystemBars()
  new MutationObserver(syncSystemBars).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })

  // Esconde a abertura quando a primeira tela já foi desenhada
  requestAnimationFrame(() => {
    setTimeout(() => SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {}), 100)
  })
}

import type { CapacitorConfig } from '@capacitor/cli'

// App nativo (Android e iOS) gerado a partir do mesmo código React.
// Depois de mudar o app: `npm run app:sync` copia a versão nova para os projetos nativos.
const config: CapacitorConfig = {
  appId: 'com.coubit.skyro',
  appName: 'Skyro',
  webDir: 'dist',
  backgroundColor: '#0a0a0a',
  android: {
    // Só o build de depuração deixa inspecionar a WebView pelo chrome://inspect
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'never',
  },
  plugins: {
    SystemBars: {
      // Injeta --safe-area-inset-* e respeita o viewport-fit=cover do index.html
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      // O app esconde a abertura quando a primeira tela aparece (src/native.ts)
      launchAutoHide: false,
      backgroundColor: '#0a0a0a',
      showSpinner: false,
    },
    Keyboard: {
      resize: 'native',
      resizeOnFullScreen: true,
    },
  },
}

export default config

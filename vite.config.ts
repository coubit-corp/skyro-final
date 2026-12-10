import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // Mostrada em Configurações
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': o main.tsx decide a hora de trocar de versão (sem apagar rascunhos)
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Skyro',
        short_name: 'Skyro',
        description: 'Sua rotina acompanhada de verdade pelo profissional que cuida de você.',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        background_color: '#0a0a0a',
        theme_color: '#0a0a0a',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Fontes também ficam salvas no aparelho
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Dados do Supabase nunca ficam em cache: só os arquivos do app.
        navigateFallbackDenylist: [/^\/auth\//],
        // Já na primeira visita o service worker assume a aba, para ela receber as próximas versões
        clientsClaim: true,
      },
    }),
  ],
})

import { App as CapApp } from '@capacitor/app'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { parseDeepLink } from '../lib/deepLink'
import { isNativeApp } from '../lib/platform'
import { supabase } from '../lib/supabase'

/**
 * Liga o app nativo ao roteador: botão "voltar" do Android e links que abrem o app
 * (senha nova, confirmação de e-mail e convites). No navegador não faz nada.
 */
export function NativeBridge() {
  const navigate = useNavigate()
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!isNativeApp) return

    async function open(raw: string | undefined) {
      if (!raw || raw === handled.current) return
      handled.current = raw
      const link = parseDeepLink(raw)
      if (!link) return
      if (link.tokens) await supabase.auth.setSession(link.tokens)
      else if (link.code) await supabase.auth.exchangeCodeForSession(link.code)
      navigate(link.path, { replace: link.path === '/' })
    }

    // Aberto a frio por um link
    CapApp.getLaunchUrl()
      .then((launch) => open(launch?.url))
      .catch(() => {})

    const subs = [
      CapApp.addListener('appUrlOpen', ({ url }) => void open(url)),
      CapApp.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) window.history.back()
        else void CapApp.minimizeApp()
      }),
    ]
    return () => {
      for (const s of subs) void s.then((h) => h.remove())
    }
  }, [navigate])

  return null
}

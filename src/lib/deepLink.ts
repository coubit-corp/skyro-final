// Links que abrem o app: o "esqueci minha senha" do Supabase e convites de desafio.

/** Esquema próprio do app (Android e iOS): com.coubit.skyro://nova-senha */
export const APP_SCHEME = 'com.coubit.skyro'

/** Endereço público usado em links compartilhados (convites), já que o app roda em https://localhost. */
export const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://skyro-final.vercel.app'

export interface DeepLink {
  /** Rota do app a abrir, ex.: /nova-senha ou /convite/123 */
  path: string
  /** Sessão de recuperação de senha (fluxo implícito do Supabase, no #hash) */
  tokens: { access_token: string; refresh_token: string } | null
  /** Código de login (fluxo PKCE do Supabase, no ?code=) */
  code: string | null
}

/**
 * Lê um link recebido pelo app. Aceita o esquema próprio e links do endereço público.
 * Devolve null para links que não são do app.
 */
export function parseDeepLink(raw: string, publicUrl = PUBLIC_URL): DeepLink | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  let path: string
  if (url.protocol === `${APP_SCHEME}:`) {
    // com.coubit.skyro://nova-senha/x → host "nova-senha", pathname "/x"
    path = `/${url.host}${url.pathname === '/' ? '' : url.pathname}`
  } else {
    let pub: URL
    try {
      pub = new URL(publicUrl)
    } catch {
      return null
    }
    if (url.origin !== pub.origin) return null
    path = url.pathname || '/'
  }
  path = path.replace(/\/{2,}/g, '/')
  if (path.length > 1) path = path.replace(/\/$/, '')

  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  const access = hash.get('access_token')
  const refresh = hash.get('refresh_token')
  return {
    path: path + (url.search && !url.searchParams.has('code') ? url.search : ''),
    tokens: access && refresh ? { access_token: access, refresh_token: refresh } : null,
    code: url.searchParams.get('code'),
  }
}

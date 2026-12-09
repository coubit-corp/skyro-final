import { describe, expect, it } from 'vitest'
import { parseDeepLink } from './deepLink'

const PUB = 'https://skyro.exemplo.com'

describe('parseDeepLink', () => {
  it('lê o link de recuperação de senha com tokens no #hash', () => {
    const link = parseDeepLink(
      'com.coubit.skyro://nova-senha#access_token=a1&refresh_token=r1&type=recovery',
      PUB,
    )
    expect(link).toEqual({ path: '/nova-senha', tokens: { access_token: 'a1', refresh_token: 'r1' }, code: null })
  })

  it('lê o código do fluxo PKCE e não o repassa na rota', () => {
    expect(parseDeepLink('com.coubit.skyro://nova-senha?code=xyz', PUB)).toEqual({
      path: '/nova-senha',
      tokens: null,
      code: 'xyz',
    })
  })

  it('aceita convites do endereço público', () => {
    expect(parseDeepLink(`${PUB}/convite/abc/`, PUB)?.path).toBe('/convite/abc')
  })

  it('mantém a busca quando não há código', () => {
    expect(parseDeepLink('com.coubit.skyro://comunidade?desafio=9', PUB)?.path).toBe('/comunidade?desafio=9')
  })

  it('ignora links de outros sites e textos inválidos', () => {
    expect(parseDeepLink('https://outro.com/convite/abc', PUB)).toBeNull()
    expect(parseDeepLink('não é link', PUB)).toBeNull()
  })

  it('esquema sem rota abre o início', () => {
    expect(parseDeepLink('com.coubit.skyro://', PUB)?.path).toBe('/')
  })
})

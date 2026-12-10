import { describe, expect, it } from 'vitest'
import {
  buildChatMessages,
  buildSummaryMessage,
  cleanReply,
  crisisDetected,
  MESSAGE_MAX,
  openingMessage,
  parseRequestBody,
  parseSummary,
  SCRIPT,
  scriptedReply,
  scriptedSummary,
  type ConversationContext,
} from './prompt'

const ctx: ConversationContext = { firstName: 'Lucas', daysWithoutLog: 2, reason: 'sem_registro', team: ['nutricionista'] }
const ID = 'd0000000-0000-4000-8000-000000000001'

describe('openingMessage', () => {
  it('fala dos dias sem registro quando o app abriu a conversa', () => {
    expect(openingMessage(ctx)).toContain('Lucas')
    expect(openingMessage(ctx)).toContain('há 2 dias')
  })
  it('não fala em dias quando a pessoa abriu sozinha', () => {
    expect(openingMessage({ firstName: 'Lucas', daysWithoutLog: 0, reason: 'pessoa' })).not.toContain('dias')
  })
})

describe('crisisDetected', () => {
  it('reconhece fala de risco, com ou sem acento', () => {
    expect(crisisDetected('Às vezes penso em suicídio')).toBe(true)
    expect(crisisDetected('nao aguento mais viver assim')).toBe(true)
    expect(crisisDetected('QUERO MORRER')).toBe(true)
    expect(crisisDetected('tenho vontade de me machucar')).toBe(true)
  })
  it('não dispara em conversa comum', () => {
    expect(crisisDetected('Morri de cansaço no trabalho essa semana')).toBe(false)
    expect(crisisDetected('Viajei e acabei esquecendo de registrar')).toBe(false)
  })
})

describe('roteiro sem IA', () => {
  it('segue as perguntas e repete a última', () => {
    expect(scriptedReply(1)).toBe(SCRIPT[0])
    expect(scriptedReply(3)).toBe(SCRIPT[2])
    expect(scriptedReply(9)).toBe(SCRIPT[2])
  })
  it('resume com as palavras da pessoa: a 3ª resposta é o que ajudaria', () => {
    const s = scriptedSummary(
      ctx,
      [
        { role: 'assistant', body: 'Oi' },
        { role: 'user', body: 'Muito trabalho' },
        { role: 'assistant', body: '?' },
        { role: 'user', body: 'Dormi mal' },
        { role: 'assistant', body: '?' },
        { role: 'user', body: 'Um treino mais curto' },
      ],
      false,
    )
    expect(s.summary).toContain('Lucas ficou 2 dias sem registrar')
    expect(s.problems).toEqual(['Muito trabalho', 'Dormi mal'])
    expect(s.helps).toEqual(['Um treino mais curto'])
    expect(s.urgent).toBe(false)
  })
})

describe('mensagens para a IA', () => {
  it('começa pelo contexto e junta falas seguidas do mesmo lado', () => {
    const m = buildChatMessages(ctx, [
      { role: 'assistant', body: 'Oi, Lucas' },
      { role: 'user', body: 'a' },
      { role: 'user', body: 'b' },
    ])
    expect(m[0].role).toBe('user')
    expect(m[0].content).toContain('<contexto>')
    expect(m[0].content).toContain('há 2 dias sem registrar')
    expect(m[1]).toEqual({ role: 'assistant', content: 'Oi, Lucas' })
    expect(m[2]).toEqual({ role: 'user', content: 'a\n\nb' })
  })
  it('o pedido do resumo leva a conversa entre tags', () => {
    const s = buildSummaryMessage(ctx, [{ role: 'user', body: 'trabalho\ndemais' }])
    expect(s).toContain('<conversa>\nLucas: trabalho demais\n</conversa>')
  })
})

describe('parseSummary', () => {
  it('aceita o formato certo e limita as listas', () => {
    const r = parseSummary(
      JSON.stringify({ resumo: ' ok ', problemas: ['1', '', '2', '3', '4', '5', '6'], o_que_ajudaria: ['a'], urgente: true }),
    )
    expect(r).toEqual({ summary: 'ok', problems: ['1', '2', '3', '4', '5'], helps: ['a'], urgent: true })
  })
  it('recusa JSON inválido ou resumo vazio', () => {
    expect(() => parseSummary('x')).toThrow()
    expect(() => parseSummary('{"resumo":"","problemas":[],"o_que_ajudaria":[],"urgente":false}')).toThrow()
    expect(() => parseSummary('{"resumo":"a","problemas":"b","o_que_ajudaria":[],"urgente":false}')).toThrow()
  })
  it('cleanReply recusa resposta vazia', () => {
    expect(() => cleanReply('  ')).toThrow()
    expect(cleanReply(' oi ')).toBe('oi')
  })
})

describe('parseRequestBody', () => {
  it('aceita as três ações', () => {
    expect(parseRequestBody({ action: 'abrir' })).toEqual({ action: 'abrir' })
    expect(parseRequestBody({ action: 'concluir', checkinId: ID })).toEqual({ action: 'concluir', checkinId: ID })
    expect(parseRequestBody({ action: 'responder', checkinId: ID, text: ' oi ' })).toEqual({
      action: 'responder',
      checkinId: ID,
      text: 'oi',
    })
  })
  it('recusa ação, id ou texto inválidos', () => {
    expect(() => parseRequestBody(null)).toThrow()
    expect(() => parseRequestBody({ action: 'apagar' })).toThrow()
    expect(() => parseRequestBody({ action: 'concluir', checkinId: '1; drop table' })).toThrow()
    expect(() => parseRequestBody({ action: 'responder', checkinId: ID, text: '   ' })).toThrow()
    expect(() => parseRequestBody({ action: 'responder', checkinId: ID, text: 'a'.repeat(MESSAGE_MAX + 1) })).toThrow()
  })
})

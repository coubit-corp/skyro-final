import { describe, expect, it } from 'vitest'
import { checkinInvite, checkinPdf, checkinPdfBlocks, checkinPdfName, checkinReasonText } from './checkin'
import type { AiCheckin } from './database.types'
import { createPdf, toWinAnsi, wrap } from './pdf'

const TODAY = '2026-12-10'
const at = (iso: string) => new Date(`${iso}T15:00:00`).toISOString()

describe('checkinInvite', () => {
  const base = { todayIso: TODAY, lastCheckin: null, dismissedOn: null }

  it('convida com 2 dias ou mais sem registrar', () => {
    expect(checkinInvite({ ...base, lastLogDate: '2026-12-08' })).toEqual({ days: 2, resume: false })
    expect(checkinInvite({ ...base, lastLogDate: '2026-12-09' })).toBeNull()
  })
  it('não convida quem nunca registrou (conta nova)', () => {
    expect(checkinInvite({ ...base, lastLogDate: null })).toBeNull()
  })
  it('uma conversa por afastamento: concluída some; aberta vira "continuar"', () => {
    const lastLogDate = '2026-12-07'
    expect(
      checkinInvite({ ...base, lastLogDate, lastCheckin: { status: 'concluida', created_at: at('2026-12-09') } }),
    ).toBeNull()
    expect(
      checkinInvite({ ...base, lastLogDate, lastCheckin: { status: 'aberta', created_at: at('2026-12-09') } }),
    ).toEqual({ days: 3, resume: true })
  })
  it('conversa de um afastamento anterior não impede o convite novo', () => {
    expect(
      checkinInvite({
        ...base,
        lastLogDate: '2026-12-07',
        lastCheckin: { status: 'concluida', created_at: at('2026-11-20') },
      }),
    ).toEqual({ days: 3, resume: false })
  })
  it('quem dispensou hoje só vê de novo amanhã', () => {
    expect(checkinInvite({ ...base, lastLogDate: '2026-12-01', dismissedOn: TODAY })).toBeNull()
    expect(checkinInvite({ ...base, lastLogDate: '2026-12-01', dismissedOn: '2026-12-09' })).not.toBeNull()
  })
})

const checkin: AiCheckin = {
  id: 'x',
  person_id: 'p',
  reason: 'sem_registro',
  days_without_log: 2,
  status: 'concluida',
  summary: 'Lucas contou que a semana de provas apertou e ele deixou de dormir bem.',
  problems: ['Dormindo cerca de 5 horas', 'Sem tempo para treinar'],
  helps: ['Treinos mais curtos'],
  urgent: false,
  summary_source: 'ia',
  created_at: at(TODAY),
  finished_at: at(TODAY),
}

describe('resumo em PDF', () => {
  it('motivo em texto', () => {
    expect(checkinReasonText(checkin)).toBe('2 dias sem registrar a rotina')
    expect(checkinReasonText({ reason: 'pessoa', days_without_log: 0 })).toBe('conversa aberta pela própria pessoa')
  })
  it('leva resumo, problemas e o que ajudaria; urgente aparece em destaque', () => {
    const texts = checkinPdfBlocks({ checkin, personName: 'Lucas Almeida' }).map((b) => b.text)
    expect(texts).toContain('Paciente: Lucas Almeida')
    expect(texts).toContain(checkin.summary)
    expect(texts).toContain('Sem tempo para treinar')
    expect(texts).toContain('O que Lucas disse que ajudaria')
    expect(texts.some((t) => t.startsWith('URGENTE'))).toBe(false)
    const urgent = checkinPdfBlocks({ checkin: { ...checkin, urgent: true }, personName: 'Lucas Almeida' })
    expect(urgent.some((b) => b.text.startsWith('URGENTE'))).toBe(true)
  })
  it('gera um PDF válido', () => {
    const bytes = checkinPdf({ checkin, personName: 'Lucas Almeida' })
    const text = String.fromCharCode(...bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Encoding /WinAnsiEncoding')
    expect(text).toContain('Resumo da conversa com a assistente')
  })
  it('nome do arquivo sem acentos', () => {
    expect(checkinPdfName('Lúcas Ândrade', at(TODAY))).toBe('skyro-resumo-lucas-andrade-2026-12-10.pdf')
  })
})

describe('pdf', () => {
  it('converte acentos para WinAnsi e tira emojis', () => {
    expect(toWinAnsi('ação')).toBe('a\xe7\xe3o')
    expect(toWinAnsi('oi 😊 — tudo')).toBe('oi  \x97 tudo')
  })
  it('quebra linhas pela largura e corta palavras gigantes', () => {
    const lines = wrap('palavra '.repeat(40), 200, 11)
    expect(lines.length).toBeGreaterThan(3)
    expect(wrap('x'.repeat(300), 100, 11).length).toBeGreaterThan(1)
  })
  it('passa para a página seguinte quando o texto não cabe, com xref coerente', () => {
    const bytes = createPdf(
      Array.from({ length: 120 }, (_, i) => ({ text: `Linha ${i}` })),
      { footer: (p, t) => `Página ${p} de ${t}` },
    )
    const text = String.fromCharCode(...bytes)
    const count = Number(/\/Count (\d+)/.exec(text)![1])
    expect(count).toBeGreaterThan(1)
    expect(text).toContain(`P\xe1gina ${count} de ${count}`)
    // cada objeto começa exatamente na posição que a tabela xref diz
    const xrefAt = Number(/startxref\n(\d+)/.exec(text)![1])
    const offsets = text.slice(xrefAt).match(/^\d{10} 00000 n $/gm)!.map((l) => Number(l.slice(0, 10)))
    offsets.forEach((o, i) => expect(text.startsWith(`${i + 1} 0 obj\n`, o)).toBe(true))
  })
})

// Conversa com a assistente: quando convidar a pessoa e como montar o resumo
// em PDF para o profissional. Funções puras, testadas com o Vitest.

import type { AiCheckin } from './database.types'
import { toISODate } from './dates'
import { createPdf, type PdfBlock } from './pdf'

/** A partir de quantos dias sem registrar o Início convida para conversar (mesma regra do alerta). */
export const INVITE_AFTER_DAYS = 2

export interface Invite {
  /** dias sem registrar a rotina */
  days: number
  /** já existe uma conversa aberta sobre este afastamento */
  resume: boolean
}

function daysBetween(fromIso: string, toIso: string): number {
  const [a, b] = [fromIso, toIso].map((d) => new Date(`${d}T12:00:00`).getTime())
  return Math.round((b - a) / 86_400_000)
}

/**
 * Deve aparecer o convite "Está tudo bem?" no Início?
 * - só para quem já registrou alguma vez e está há 2 dias ou mais sem registrar;
 * - uma conversa por afastamento: se já conversou depois do último registro,
 *   só volta a aparecer quando ela ainda estiver aberta (para continuar);
 * - quem dispensou o convite hoje não vê de novo até amanhã.
 */
export function checkinInvite(input: {
  todayIso: string
  lastLogDate: string | null
  lastCheckin: Pick<AiCheckin, 'status' | 'created_at'> | null
  dismissedOn: string | null
}): Invite | null {
  const { todayIso, lastLogDate, lastCheckin, dismissedOn } = input
  if (!lastLogDate) return null
  const days = daysBetween(lastLogDate, todayIso)
  if (days < INVITE_AFTER_DAYS) return null
  if (dismissedOn === todayIso) return null
  if (lastCheckin) {
    const talkedOn = toISODate(new Date(lastCheckin.created_at))
    const sameGap = talkedOn > lastLogDate
    if (sameGap) return lastCheckin.status === 'aberta' ? { days, resume: true } : null
  }
  return { days, resume: false }
}

/** Data em que o convite foi dispensado pela última vez (guardada no aparelho). */
export const DISMISS_KEY = 'skyro:conversa-dispensada'

/** Frase curta do motivo da conversa, para o resumo e o PDF. */
export function checkinReasonText(c: Pick<AiCheckin, 'reason' | 'days_without_log'>): string {
  if (c.reason === 'sem_registro' && c.days_without_log != null) {
    return `${c.days_without_log} ${c.days_without_log === 1 ? 'dia' : 'dias'} sem registrar a rotina`
  }
  return 'conversa aberta pela própria pessoa'
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const INK: [number, number, number] = [0.1, 0.1, 0.12]
const MUTED: [number, number, number] = [0.42, 0.42, 0.47]
const ATTENTION: [number, number, number] = [0.78, 0.16, 0.16]

/** Conteúdo do PDF que o profissional baixa (só o resumo que a pessoa aprovou). */
export function checkinPdfBlocks(input: {
  checkin: AiCheckin
  personName: string
  sentAt?: string | null
  professionalName?: string
}): PdfBlock[] {
  const { checkin: c, personName, sentAt, professionalName } = input
  const first = personName.split(' ')[0]
  const blocks: PdfBlock[] = [
    { text: 'Skyro', size: 10, bold: true, color: MUTED },
    { text: 'Resumo da conversa com a assistente', size: 18, bold: true, gap: 4 },
    { text: `Paciente: ${personName}`, gap: 14 },
    { text: `Conversa: ${formatDateTime(c.created_at)} · Motivo: ${checkinReasonText(c)}`, color: MUTED, size: 10 },
  ]
  if (sentAt) {
    blocks.push({
      text: `Enviado por ${first}${professionalName ? ` para ${professionalName}` : ''} em ${formatDateTime(sentAt)}`,
      color: MUTED,
      size: 10,
    })
  }
  if (c.urgent) {
    blocks.push({
      text: `URGENTE: ${first} falou em risco à própria vida ou à saúde durante a conversa. A assistente indicou o SAMU (192) e o CVV (188). Entre em contato assim que possível.`,
      bold: true,
      color: ATTENTION,
      gap: 14,
    })
  }
  blocks.push({ text: 'Resumo', size: 13, bold: true, gap: 18 }, { text: c.summary ?? '', gap: 6, color: INK })
  if (c.problems.length) {
    blocks.push({ text: 'O que está acontecendo', size: 13, bold: true, gap: 16 })
    c.problems.forEach((p, i) => blocks.push({ text: p, indent: 14, bullet: '•', gap: i === 0 ? 6 : 3 }))
  }
  if (c.helps.length) {
    blocks.push({ text: `O que ${first} disse que ajudaria`, size: 13, bold: true, gap: 16 })
    c.helps.forEach((h, i) => blocks.push({ text: h, indent: 14, bullet: '•', gap: i === 0 ? 6 : 3 }))
  }
  blocks.push({
    text:
      (c.summary_source === 'ia'
        ? 'Resumo escrito por IA a partir da conversa e revisado pela pessoa antes do envio. '
        : 'Resumo montado com as respostas da pessoa e revisado por ela antes do envio. ') +
      'Não é diagnóstico: use como apoio à sua avaliação. As mensagens da conversa ficam só com a pessoa.',
    size: 9,
    color: MUTED,
    gap: 24,
  })
  return blocks
}

/** Gera o PDF do resumo. */
export function checkinPdf(input: Parameters<typeof checkinPdfBlocks>[0]): Uint8Array {
  return createPdf(checkinPdfBlocks(input), {
    title: `Resumo da conversa - ${input.personName}`,
    footer: (page, total) => `Skyro · Resumo da conversa de ${input.personName} · Página ${page} de ${total}`,
  })
}

/** Nome do arquivo: "skyro-resumo-lucas-2026-12-10.pdf". */
export function checkinPdfName(personName: string, createdAt: string): string {
  const slug = personName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `skyro-resumo-${slug || 'paciente'}-${toISODate(new Date(createdAt))}.pdf`
}

/** Baixa o PDF no navegador. */
export function downloadPdf(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

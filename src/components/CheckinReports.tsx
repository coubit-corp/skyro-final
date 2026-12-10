import { AlertTriangle, Bot, Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { useMarkReportRead, type ReceivedReport } from '../hooks/useCheckin'
import { checkinPdf, checkinPdfName, checkinReasonText, downloadPdf } from '../lib/checkin'
import { Avatar } from './Avatar'

function when(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/**
 * Resumo de uma conversa da pessoa com a assistente, que ela escolheu enviar.
 * `compact`: na fila de Hoje (texto curto e link para a ficha).
 */
export function CheckinReportCard({ report, compact = false }: { report: ReceivedReport; compact?: boolean }) {
  const { profile } = useAuth()
  const markRead = useMarkReportRead()
  const c = report.ai_checkins
  const person = c.profiles
  const first = person.full_name.split(' ')[0]
  const unread = !report.read_at

  function download() {
    downloadPdf(
      checkinPdf({ checkin: c, personName: person.full_name, sentAt: report.sent_at, professionalName: profile?.full_name }),
      checkinPdfName(person.full_name, c.created_at),
    )
    if (unread) markRead.mutate(c.id)
  }

  return (
    <article className={`card space-y-3 ${c.urgent ? 'border border-attention/40' : 'border border-line'}`}>
      <header className="flex items-center gap-3">
        <Avatar seed={person.avatar_seed} photo={person.avatar_path} name={person.full_name} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {compact ? (
              <Link to={`/pro/pacientes/${c.person_id}`} className="hover:underline">{person.full_name}</Link>
            ) : (
              <>Conversa com a assistente</>
            )}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" /> Enviado {when(report.sent_at)} · {checkinReasonText(c)}
          </p>
        </div>
        {unread && <span className="chip shrink-0 bg-lavender-soft font-semibold text-primary">Novo</span>}
      </header>

      {c.urgent && (
        <p className="flex gap-2 rounded-xl bg-attention-soft px-3 py-2 text-sm font-semibold text-attention">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Urgente: {first} falou em risco à própria vida ou à saúde. A assistente indicou o SAMU (192) e o CVV (188).
        </p>
      )}

      <p className={`text-sm leading-relaxed ${compact ? 'line-clamp-3' : ''}`}>{c.summary}</p>

      {!compact && c.problems.length > 0 && (
        <div>
          <h3 className="eyebrow mb-1">O que está acontecendo</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {c.problems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
      )}
      {!compact && c.helps.length > 0 && (
        <div>
          <h3 className="eyebrow mb-1">O que {first} disse que ajudaria</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {c.helps.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary gap-2 px-4 py-2 text-sm" onClick={download}>
          <Download className="h-4 w-4" aria-hidden="true" /> Baixar PDF
        </button>
        {compact ? (
          <Link to={`/pro/pacientes/${c.person_id}`} className="btn-outline px-4 py-2 text-sm">Abrir ficha</Link>
        ) : (
          unread && (
            <button type="button" className="btn-outline px-4 py-2 text-sm" onClick={() => markRead.mutate(c.id)}>
              Marcar como lido
            </button>
          )
        )}
      </div>
      {!compact && (
        <p className="text-[11px] text-muted">
          {c.summary_source === 'ia' ? 'Escrito por IA e revisado' : 'Montado com as respostas e revisado'} por {first} antes do
          envio. As mensagens da conversa ficam só com {first}. Não é diagnóstico.
        </p>
      )}
    </article>
  )
}

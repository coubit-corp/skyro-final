import { AlertTriangle, Bot, Check, ChevronLeft, Download, SendHorizontal, Trash2 } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { Avatar } from '../../components/Avatar'
import { CheckButton, ErrorState, Modal, Skeleton } from '../../components/ui'
import {
  useCheckin,
  useDeleteCheckin,
  useFinishCheckin,
  useOpenCheckin,
  useReplyCheckin,
  useSendCheckinReport,
  type CheckinThread,
} from '../../hooks/useCheckin'
import { useMyTeam } from '../../hooks/usePersonData'
import { checkinPdf, checkinPdfName, checkinReasonText, downloadPdf } from '../../lib/checkin'
import { timeLabel } from '../../lib/messages'
import { specialtyLabel } from '../../lib/specialties'

const MESSAGE_MAX = 1000

/** /conversa: abre (ou retoma) a conversa e vai para ela. */
export function ConversaNova() {
  const navigate = useNavigate()
  const open = useOpenCheckin()
  const started = useRef(false)
  const { mutate } = open

  useEffect(() => {
    if (started.current) return
    started.current = true
    mutate(undefined, { onSuccess: (id) => navigate(`/conversa/${id}`, { replace: true }) })
  }, [mutate, navigate])

  if (open.isError) {
    return (
      <section className="space-y-4">
        <BackToStart />
        <ErrorState message={open.error.message} onRetry={() => open.mutate(undefined, { onSuccess: (id) => navigate(`/conversa/${id}`, { replace: true }) })} />
      </section>
    )
  }
  return (
    <section className="space-y-4" aria-busy="true">
      <BackToStart />
      <Skeleton className="h-16" />
      <Skeleton className="h-24 w-3/4" />
      <p className="text-center text-sm text-muted">Chamando a assistente…</p>
    </section>
  )
}

/** /conversa/:id: a conversa aberta ou o resumo para revisar e enviar. */
export function Conversa() {
  const { id } = useParams()
  const thread = useCheckin(id)

  if (thread.isLoading) {
    return (
      <section className="space-y-4">
        <BackToStart />
        <Skeleton className="h-96" />
      </section>
    )
  }
  if (thread.error) return <ErrorState message={thread.error.message} onRetry={() => thread.refetch()} />
  if (!thread.data) {
    return (
      <section className="card space-y-3 text-center">
        <p className="font-semibold">Conversa não encontrada.</p>
        <Link to="/inicio" className="btn-primary">Voltar ao início</Link>
      </section>
    )
  }
  return thread.data.checkin.status === 'aberta' ? <ChatPanel thread={thread.data} /> : <SummaryPanel thread={thread.data} />
}

function BackToStart() {
  return (
    <Link to="/inicio" className="tap gap-1 text-sm font-semibold text-primary">
      <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Início
    </Link>
  )
}

function AssistantAvatar({ size = 40 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-navy text-white"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Bot className="h-1/2 w-1/2" strokeWidth={1.75} />
    </span>
  )
}

function UrgentNotice() {
  return (
    <div role="alert" className="rounded-2xl border border-attention/30 bg-attention-soft px-3 py-2 text-xs text-attention">
      <p className="font-semibold">Se você estiver em perigo agora, ligue 192 (SAMU) ou vá a um pronto-socorro.</p>
      <p>
        O CVV atende de graça, a qualquer hora, pelo{' '}
        <a href="tel:188" className="font-semibold underline">188</a> ou em{' '}
        <a href="https://cvv.org.br" target="_blank" rel="noreferrer" className="font-semibold underline">cvv.org.br</a>.
      </p>
    </div>
  )
}

// --------------------------------------------------------------- conversa

function ChatPanel({ thread }: { thread: CheckinThread }) {
  const { checkin, messages } = thread
  const reply = useReplyCheckin(checkin.id)
  const finish = useFinishCheckin(checkin.id)
  const [text, setText] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputId = useId()
  const userTurns = messages.filter((m) => m.role === 'user').length
  const busy = reply.isPending || finish.isPending

  useLayoutEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, pending])

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    setPending(body)
    setText('')
    try {
      await reply.mutateAsync(body)
    } catch {
      setText(body) // devolve o texto para tentar de novo
    } finally {
      setPending(null)
    }
  }

  return (
    <section className="flex h-[calc(100dvh-12rem)] min-h-96 flex-col overflow-hidden rounded-card bg-card lg:h-[calc(100dvh-9rem)]">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link
          to="/inicio"
          className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary hover:bg-lavender-soft"
          aria-label="Voltar ao início"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <AssistantAvatar />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold">Assistente Skyro</h1>
          <p className="truncate text-xs text-muted">Só você vê esta conversa</p>
        </div>
      </header>

      <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions">
        {checkin.urgent && <UrgentNotice />}
        <ul className="space-y-1.5">
          {messages.map((m) => (
            <Bubble key={m.id} mine={m.role === 'user'} body={m.body} time={timeLabel(m.created_at)} />
          ))}
          {pending && <Bubble mine body={pending} time="enviando…" />}
          {reply.isPending && (
            <li className="flex justify-start">
              <p className="rounded-2xl rounded-bl-md bg-chip px-3.5 py-2 text-sm text-muted">
                <span className="animate-pulse">A assistente está escrevendo…</span>
              </p>
            </li>
          )}
        </ul>
      </div>

      <div className="space-y-2 border-t border-line p-3">
        {(reply.isError || finish.isError) && (
          <p role="alert" className="rounded-xl bg-attention-soft px-3 py-2 text-xs text-attention">
            {(reply.error ?? finish.error)?.message}
          </p>
        )}
        <form onSubmit={submit} className="flex items-end gap-2">
          <label htmlFor={inputId} className="sr-only">Mensagem para a assistente</label>
          <textarea
            id={inputId}
            rows={1}
            className="input max-h-32 min-h-11 resize-none py-2.5"
            placeholder="Conte o que está acontecendo"
            maxLength={MESSAGE_MAX}
            value={text}
            disabled={finish.isPending}
            onChange={(e) => {
              setText(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void submit()
              }
            }}
          />
          <button type="submit" className="btn-primary h-11 w-11 shrink-0 p-0" disabled={!text.trim() || busy} aria-label="Enviar mensagem">
            <SendHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted">Não substitui seus profissionais. Emergência: 192 · CVV: 188.</p>
          <button
            type="button"
            className="btn-outline shrink-0 px-4 py-2 text-sm"
            disabled={userTurns === 0 || busy}
            onClick={() => finish.mutate()}
          >
            {finish.isPending ? 'Montando o resumo…' : 'Concluir conversa'}
          </button>
        </div>
      </div>
    </section>
  )
}

function Bubble({ mine, body, time }: { mine: boolean; body: string; time: string }) {
  return (
    <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
          mine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-chip text-ink'
        }`}
      >
        <span className="sr-only">{mine ? 'Você' : 'Assistente'}: </span>
        <p className="break-words whitespace-pre-wrap">{body}</p>
        <p className={`mt-0.5 text-right text-[11px] ${mine ? 'opacity-75' : 'text-muted'}`}>{time}</p>
      </div>
    </li>
  )
}

// ---------------------------------------------------- resumo para revisar

function SummaryPanel({ thread }: { thread: CheckinThread }) {
  const { checkin, messages, reports } = thread
  const { profile } = useAuth()
  const navigate = useNavigate()
  const team = useMyTeam()
  const send = useSendCheckinReport(checkin.id)
  const remove = useDeleteCheckin()
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const sentTo = new Set(reports.map((r) => r.professional_id))
  const members = team.data ?? []
  const available = members.filter((s) => !sentTo.has(s.professional_id))
  // Por padrão, todos da equipe que ainda não receberam ficam marcados.
  const selected = picked ?? new Set(available.map((s) => s.professional_id))
  const name = profile?.full_name || 'Você'

  function toggle(id: string, on: boolean) {
    const next = new Set(selected)
    if (on) next.add(id)
    else next.delete(id)
    setPicked(next)
  }

  return (
    <section className="space-y-4">
      <BackToStart />
      <div className="flex items-center gap-3">
        <AssistantAvatar size={48} />
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold">Resumo da conversa</h1>
          <p className="text-sm text-muted">
            {new Date(checkin.created_at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })} · {checkinReasonText(checkin)}
          </p>
        </div>
      </div>

      {checkin.urgent && <UrgentNotice />}

      <div className="card space-y-3 border border-lavender">
        <p className="text-sm leading-relaxed">{checkin.summary}</p>
        {checkin.problems.length > 0 && (
          <div>
            <h2 className="eyebrow mb-1">O que está acontecendo</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {checkin.problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </div>
        )}
        {checkin.helps.length > 0 && (
          <div>
            <h2 className="eyebrow mb-1">O que ajudaria</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {checkin.helps.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </div>
        )}
        <p className="text-[11px] text-muted">
          {checkin.summary_source === 'ia' ? 'Escrito por IA a partir da sua conversa.' : 'Montado com as suas respostas.'} Os
          profissionais veem só este resumo, nunca as mensagens.
        </p>
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold">Enviar para os seus profissionais</h2>
        {team.isLoading ? (
          <Skeleton className="h-12" />
        ) : members.length === 0 ? (
          <p className="text-sm text-muted">
            Você ainda não compartilha a rotina com nenhum profissional.{' '}
            <Link to="/saude/perto" className="font-semibold text-primary">Encontre um perto de você</Link>.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {members.map((s) => {
              const p = s.professionals
              const already = sentTo.has(s.professional_id)
              return (
                <li key={s.professional_id} className="flex items-center gap-3 py-2.5">
                  {already ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-chip text-primary" aria-hidden="true">
                      <Check className="h-4 w-4" />
                    </span>
                  ) : (
                    <CheckButton
                      checked={selected.has(s.professional_id)}
                      onChange={(on) => toggle(s.professional_id, on)}
                      label={`Enviar para ${p.profiles.full_name}`}
                    />
                  )}
                  <Avatar seed={p.profiles.avatar_seed} photo={p.profiles.avatar_path} name={p.profiles.full_name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{p.profiles.full_name}</p>
                    <p className="text-xs text-muted">{specialtyLabel(p.specialty)}</p>
                  </div>
                  {already && <span className="text-xs font-semibold text-muted">Enviado</span>}
                </li>
              )
            })}
          </ul>
        )}
        {send.isError && <p role="alert" className="text-sm text-attention">Não deu para enviar: {send.error.message}</p>}
        {available.length > 0 && (
          <button
            className="btn-primary w-full"
            disabled={selected.size === 0 || send.isPending}
            onClick={() =>
              send.mutate([...selected].filter((id) => !sentTo.has(id)), { onSuccess: () => setPicked(null) })
            }
          >
            {send.isPending ? 'Enviando…' : `Enviar resumo${selected.size > 1 ? ` para ${selected.size} profissionais` : ''}`}
          </button>
        )}
        {members.length > 0 && available.length === 0 && (
          <p className="text-sm text-muted">Resumo enviado. Eles veem no painel e podem baixar em PDF.</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          className="btn-outline gap-2 px-4 py-2"
          onClick={() => downloadPdf(checkinPdf({ checkin, personName: name }), checkinPdfName(name, checkin.created_at))}
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Baixar PDF
        </button>
        <button className="btn-outline gap-2 px-4 py-2 text-attention" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Apagar conversa
        </button>
      </div>

      <details className="card text-sm">
        <summary className="cursor-pointer font-semibold">Ver a conversa ({messages.length} mensagens)</summary>
        <ul className="mt-3 space-y-1.5">
          {messages.map((m) => (
            <Bubble key={m.id} mine={m.role === 'user'} body={m.body} time={timeLabel(m.created_at)} />
          ))}
        </ul>
      </details>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Apagar esta conversa?">
        <p className="flex gap-2 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-attention" aria-hidden="true" />
          As mensagens e o resumo somem do app, inclusive para os profissionais que receberam. Não dá para desfazer.
        </p>
        {remove.isError && <p className="text-sm text-attention">{remove.error.message}</p>}
        <div className="flex gap-2">
          <button className="btn-outline flex-1" onClick={() => setConfirmDelete(false)}>Cancelar</button>
          <button
            className="btn-primary flex-1"
            disabled={remove.isPending}
            onClick={() => remove.mutate(checkin.id, { onSuccess: () => navigate('/inicio', { replace: true }) })}
          >
            Apagar
          </button>
        </div>
      </Modal>
    </section>
  )
}

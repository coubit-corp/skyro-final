import { Bot } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLastLogDate, useLatestCheckin } from '../hooks/useCheckin'
import { checkinInvite, DISMISS_KEY } from '../lib/checkin'
import { today } from '../lib/dates'

function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY)
  } catch {
    return null
  }
}

/**
 * Alerta no Início quando a pessoa está há 2 dias ou mais sem registrar:
 * a assistente pergunta se está tudo bem e chama para conversar.
 */
export function CheckinInvite({ firstName }: { firstName: string }) {
  const todayIso = today()
  const lastLog = useLastLogDate()
  const latest = useLatestCheckin()
  const [dismissedOn, setDismissedOn] = useState(readDismissed)

  if (lastLog.isLoading || latest.isLoading || !latest.data?.available) return null
  const invite = checkinInvite({
    todayIso,
    lastLogDate: lastLog.data ?? null,
    lastCheckin: latest.data.checkin,
    dismissedOn,
  })
  if (!invite) return null

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, todayIso)
    } catch {
      /* sem armazenamento: some só até recarregar */
    }
    setDismissedOn(todayIso)
  }

  const to = invite.resume && latest.data.checkin ? `/conversa/${latest.data.checkin.id}` : '/conversa'
  return (
    <aside role="status" aria-label="Mensagem da assistente" className="card space-y-3 border border-lavender">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-white" aria-hidden="true">
          <Bot className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Assistente Skyro</p>
          <p className="mt-0.5 font-semibold">
            {invite.resume ? `Vamos continuar a conversa, ${firstName}?` : `Está tudo bem, ${firstName}?`}
          </p>
          <p className="text-sm text-muted">
            Faz {invite.days} dias que você não registra a rotina. Me conta o que está acontecendo: eu tento ajudar e, se você
            quiser, mando um resumo para os seus profissionais.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Link to={to} className="btn-primary flex-1 justify-center py-2.5">
          {invite.resume ? 'Continuar conversa' : 'Conversar'}
        </Link>
        {!invite.resume && (
          <button type="button" className="btn-outline px-4 py-2.5" onClick={dismiss}>
            Agora não
          </button>
        )}
      </div>
    </aside>
  )
}

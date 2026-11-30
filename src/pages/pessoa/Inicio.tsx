import { MessageSquare, Settings } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { Avatar } from '../../components/Avatar'
import { DemoBanner } from '../../components/DemoBanner'
import { PersonUnreadBadge } from '../../components/UnreadBadge'
import { useGreeting } from '../../hooks/useAccount'
import { useNowMinutes } from '../../hooks/useNowMinutes'
import { Logo } from '../../components/Logo'
import { CheckButton, ErrorState, Modal, Skeleton } from '../../components/ui'
import {
  useDailyLogs,
  useHabitChecks,
  useHabits,
  useLatestTip,
  useMarkTipRead,
  useMyTeam,
  useToggleHabit,
} from '../../hooks/usePersonData'
import { addDays, formatHours, formatMinutes, formatTime, today } from '../../lib/dates'
import { SPECIALTIES, specialtyLabel } from '../../lib/specialties'
import { nextStep } from '../../lib/nextStep'
import { bestStreak, currentStreak } from '../../lib/streak'

export function Inicio() {
  const { profile } = useAuth()
  const hello = useGreeting(profile?.full_name)
  const todayIso = today()

  const habits = useHabits()
  const checks = useHabitChecks()
  const logs = useDailyLogs(7)
  const tip = useLatestTip()
  const team = useMyTeam()
  const toggle = useToggleHabit()
  const markRead = useMarkTipRead()
  const [tipOpen, setTipOpen] = useState(false)

  const daysWithChecks = useMemo(() => new Set((checks.data ?? []).map((c) => c.check_date)), [checks.data])
  const doneToday = useMemo(
    () => new Set((checks.data ?? []).filter((c) => c.check_date === todayIso).map((c) => c.habit_id)),
    [checks.data, todayIso],
  )

  const streak = currentStreak(daysWithChecks, todayIso)
  const record = Math.max(bestStreak(daysWithChecks), streak)
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(todayIso, i - 6))
  const todayLog = logs.data?.find((l) => l.log_date === todayIso)
  // Mesma regra da ficha do profissional (lib/alerts): a última noite é o registro de hoje; se ainda não houver, o de ontem.
  const yesterdayLog = logs.data?.find((l) => l.log_date === addDays(todayIso, -1))
  const lastSleep = todayLog?.sleep_hours ?? yesterdayLog?.sleep_hours
  const remaining = (habits.data ?? []).filter((h) => !doneToday.has(h.id)).length
  const nowMinutes = useNowMinutes()
  const next = useMemo(() => nextStep(habits.data ?? [], doneToday, nowMinutes), [habits.data, doneToday, nowMinutes])

  if (habits.error || checks.error) {
    return <ErrorState message={(habits.error ?? checks.error)?.message} onRetry={() => { habits.refetch(); checks.refetch() }} />
  }

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between lg:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <Link
            to="/mensagens"
            className="relative flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:bg-lavender-soft hover:text-ink"
            aria-label="Mensagens"
          >
            <MessageSquare className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            <PersonUnreadBadge className="absolute -top-0.5 -right-0.5" />
          </Link>
          <Link
            to="/configuracoes"
            className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:bg-lavender-soft hover:text-ink"
            aria-label="Configurações"
          >
            <Settings className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            to="/configuracoes"
            className="flex h-11 w-11 items-center justify-center rounded-full ring-lavender transition hover:ring-2"
            aria-label="Meu perfil"
          >
            <Avatar seed={profile?.avatar_seed} photo={profile?.avatar_path} name={profile?.full_name || 'você'} size={40} />
          </Link>
        </div>
      </header>

      <div>
        <h1 className="text-[28px] leading-tight font-bold" aria-live="polite">
          {hello}
        </h1>
        <p className="text-sm text-muted">
          {habits.isLoading
            ? 'Carregando seu dia…'
            : remaining === 0
              ? 'Você fechou o dia. Mandou bem!'
              : remaining === 1 ? 'Falta 1 hábito para fechar o dia.' : `Faltam ${remaining} hábitos para fechar o dia.`}
        </p>
      </div>

      {/* Próximo passo: a ação mais útil agora vem antes da sequência */}
      {next && (
        <div className="card flex items-center gap-4 border border-line">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Seu próximo passo</p>
            <p className="mt-1 text-lg leading-snug font-semibold">{next.habit.name}</p>
            <p className="text-sm text-muted">
              {next.status === 'proximo' && `Hoje às ${formatTime(next.habit.scheduled_time)}`}
              {next.status === 'dia_todo' && 'Pode fazer a qualquer hora hoje'}
              {next.status === 'atrasado' && `Estava marcado para ${formatTime(next.habit.scheduled_time)}`}
            </p>
          </div>
          <button
            className="btn-primary shrink-0 px-5 py-2.5"
            disabled={toggle.isPending}
            onClick={() => toggle.mutate({ habitId: next.habit.id, date: todayIso, done: true })}
            aria-label={`Marcar como feito: ${next.habit.name}`}
          >
            Feito
          </button>
        </div>
      )}

      {/* Sem ninguém acompanhando: a busca entra logo depois da ação do dia */}
      {team.data?.length === 0 && (
        <div className="card space-y-3">
          <div>
            <h2 className="font-semibold">Qual profissional você procura?</h2>
            <p className="text-sm text-muted">Compare o que cada um oferece antes de escolher.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SPECIALTIES.map((s) => (
              <Link
                key={s.value}
                to={`/saude/perto?especialidade=${s.value}`}
                className="rounded-full border border-line px-4 py-2 text-sm font-semibold transition hover:border-ink/40"
              >
                {s.label}
              </Link>
            ))}
            <Link
              to="/saude/perto"
              className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-muted transition hover:border-ink/40"
            >
              Ainda não sei
            </Link>
          </div>
        </div>
      )}

      {/* Sequência */}
      {checks.isLoading ? (
        <Skeleton className="h-24" />
      ) : (
        <div className="rounded-card bg-navy p-4 text-white">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-lavender">Sequência</span>
            <span className="text-white/70">Recorde: {record} dias</span>
          </div>
          <p className="mt-1 font-display text-lg font-bold">
            {streak === 0 ? 'Sua sequência começa hoje' : `${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'}`}
          </p>
          <div className="mt-3 flex gap-2" aria-label="Últimos 7 dias">
            {last7.map((d) => (
              <span
                key={d}
                title={d}
                className={`h-2 flex-1 rounded-full ${daysWithChecks.has(d) ? 'bg-lavender' : 'bg-white/15'}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Sono e foco */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <p className="text-xs text-muted">Sono da última noite</p>
          <p className="mt-1 font-display text-2xl font-bold">
            {logs.isLoading ? '…' : formatHours(lastSleep)}
          </p>
        </div>
        <div className="card">
          <p className="text-xs text-muted">Foco hoje</p>
          <p className="mt-1 font-display text-2xl font-bold">
            {logs.isLoading ? '…' : formatMinutes(todayLog?.focus_minutes ?? 0)}
          </p>
        </div>
      </div>
      {!logs.isLoading && !todayLog && (
        <Link to="/rotina" className="block text-center text-sm font-semibold text-primary">
          Registrar sono, água e foco de hoje →
        </Link>
      )}

      {/* Dica do profissional */}
      {tip.data && (
        <div className="card flex items-center gap-3 border border-line">
          <Avatar
            seed={tip.data.professionals.profiles.avatar_seed}
            photo={tip.data.professionals.profiles.avatar_path}
            name={tip.data.professionals.profiles.full_name}
            size={44}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {specialtyLabel(tip.data.professionals.specialty)} {tip.data.professionals.profiles.full_name.split(' ')[0]}{' '}
              {tip.data.read_at ? 'deixou uma dica' : 'viu sua rotina'}
            </p>
            <p className="truncate text-xs text-muted">{tip.data.body}</p>
          </div>
          <button
            className="relative rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white"
            onClick={() => {
              setTipOpen(true)
              if (!tip.data!.read_at) markRead.mutate(tip.data!.id)
            }}
          >
            Ver
            {!tip.data.read_at && (
              <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-card bg-attention" />
            )}
          </button>
        </div>
      )}

      {/* Checklist de hoje */}
      <div className="card">
        <h2 className="eyebrow mb-1">Hoje</h2>
        {habits.isLoading ? (
          <div className="space-y-2 pt-2">
            <Skeleton className="h-8" />
            <Skeleton className="h-8" />
            <Skeleton className="h-8" />
          </div>
        ) : habits.data!.length === 0 ? (
          <p className="py-3 text-sm text-muted">
            Você ainda não tem hábitos.{' '}
            <Link to="/rotina" className="font-semibold text-primary">
              Monte sua rotina
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {habits.data!.map((h) => {
              const done = doneToday.has(h.id)
              return (
                <li key={h.id} className="flex items-center gap-3 py-3">
                  <CheckButton
                    checked={done}
                    label={h.name}
                    onChange={(next) => toggle.mutate({ habitId: h.id, date: todayIso, done: next })}
                  />
                  <span className={`flex-1 text-sm ${done ? 'text-muted line-through' : ''}`}>{h.name}</span>
                  <span className="text-xs text-muted">{formatTime(h.scheduled_time) ?? 'dia todo'}</span>
                </li>
              )
            })}
          </ul>
        )}
        {toggle.isError && <p className="pt-2 text-xs text-attention">Não deu para salvar. Tente de novo.</p>}
      </div>

      <DemoBanner />

      <Modal
        open={tipOpen}
        onClose={() => setTipOpen(false)}
        title={tip.data ? `Dica de ${tip.data.professionals.profiles.full_name}` : 'Dica'}
      >
        <p className="text-sm leading-relaxed">{tip.data?.body}</p>
        <button className="btn-primary w-full" onClick={() => setTipOpen(false)}>
          Entendi
        </button>
      </Modal>
    </section>
  )
}

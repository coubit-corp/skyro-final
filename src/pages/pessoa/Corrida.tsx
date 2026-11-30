import { Check, FileUp, Pencil, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ImportRuns } from '../../components/RunImport'
import { ErrorState, Modal, PageHeader, Skeleton } from '../../components/ui'
import { useDeleteRunPlan, useRunPlan, useRuns, useSaveRunPlan, useSaveRuns, type SportPlanState } from '../../hooks/useRunning'
import { addDays, todayBRT } from '../../lib/dates'
import { evolutionDate } from '../../lib/evolution'
import { isoWeekday } from '../../lib/plan'
import {
  buildSportPlan,
  countsFor,
  distanceOptional,
  distanceUnit,
  effortFor,
  GOALS_BY_SPORT,
  goalOption,
  LEVELS_BY_SPORT,
  manualRun,
  PLAN_SPORT_LABEL,
  PLAN_SPORTS,
  planProgress,
  runSummary,
  SPORT_LABEL,
  type PlanGoal,
  type PlanSport,
  type RunLevel,
  type RunSession,
  type Sport,
  type SportPlan,
} from '../../lib/running'

/** Como cada esporte chama a atividade do dia. */
const ACTIVITY: Record<PlanSport, { one: string; many: string; none: string }> = {
  corrida: { one: 'a corrida', many: 'Suas corridas', none: 'Nenhuma corrida ainda. Elas aparecem aqui e na sua Evolução.' },
  pedal: { one: 'o pedal', many: 'Seus pedais', none: 'Nenhum pedal ainda. Eles aparecem aqui e na sua Evolução.' },
  natacao: { one: 'a natação', many: 'Suas natações', none: 'Nenhuma natação ainda. Elas aparecem aqui e na sua Evolução.' },
  hyrox: { one: 'o treino de Hyrox', many: 'Seus treinos de Hyrox', none: 'Nenhum treino de Hyrox ainda. Eles aparecem aqui e na sua Evolução.' },
}

const INTRO: Record<PlanSport, string> = {
  corrida: 'Um plano que cresce aos poucos e as corridas que você faz, num lugar só.',
  pedal: 'Pedais cada vez mais longos, com treinos de tiro e semanas para recuperar.',
  natacao: 'Da piscina em blocos de 25 m até nadar sem parar, no seu ritmo.',
  hyrox: '8 voltas de 1 km de corrida + uma estação. Corrida, circuitos e simulados até a prova.',
}

const MIGRATION_MISSING: Record<PlanSport, string> = {
  corrida: 'A corrida ainda não foi ativada no banco de dados (falta rodar a migration 20261128000004_corrida.sql).',
  pedal: 'O plano de bike ainda não foi ativado no banco de dados (falta rodar a migration 20261129000001_natacao_e_bike.sql).',
  natacao: 'A natação ainda não foi ativada no banco de dados (falta rodar a migration 20261129000001_natacao_e_bike.sql).',
  hyrox: 'O Hyrox ainda não foi ativado no banco de dados (faltam as migrations 20261129000001_natacao_e_bike.sql e 20261129000002_hyrox.sql).',
}

function isPlanSport(v: string | null): v is PlanSport {
  return (PLAN_SPORTS as string[]).includes(v ?? '')
}

/** Corrida, bike e natação: plano progressivo de cada esporte e as atividades registradas. */
export function Corrida() {
  const todayIso = todayBRT()
  const [params, setParams] = useSearchParams()
  const sport: PlanSport = isPlanSport(params.get('esporte')) ? (params.get('esporte') as PlanSport) : 'corrida'
  const plan = useRunPlan(sport)
  const runs = useRuns()
  const [editing, setEditing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [manual, setManual] = useState(false)

  const mine = useMemo(() => (runs.data ?? []).filter((r) => countsFor(sport, r.details.sport)), [runs.data, sport])
  const runDates = useMemo(() => new Set(mine.map((r) => r.occurred_on)), [mine])
  const current = plan.data?.plan ?? null

  return (
    <section className="space-y-4">
      <PageHeader title={PLAN_SPORT_LABEL[sport]} subtitle={INTRO[sport]} back={{ to: '/plano', label: 'Meu plano' }} />

      <div className="grid grid-cols-4 rounded-2xl bg-lavender-soft p-1" role="tablist" aria-label="Esporte">
        {PLAN_SPORTS.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={sport === s}
            onClick={() => {
              setEditing(false)
              setParams(s === 'corrida' ? {} : { esporte: s }, { replace: true })
            }}
            className={`min-h-11 rounded-xl text-sm font-semibold transition ${
              sport === s ? 'bg-card text-ink shadow-sm' : 'text-muted'
            }`}
          >
            {PLAN_SPORT_LABEL[s]}
          </button>
        ))}
      </div>

      {plan.isLoading ? (
        <Skeleton className="h-64" />
      ) : plan.error ? (
        <ErrorState message={plan.error.message} onRetry={() => plan.refetch()} />
      ) : !plan.data?.available ? (
        <p className="card text-sm text-muted">{MIGRATION_MISSING[sport]}</p>
      ) : (
        <>
          {current && !editing ? (
            <PlanView
              key={sport}
              sport={sport}
              state={plan.data}
              plan={current}
              runDates={runDates}
              todayIso={todayIso}
              onEdit={() => setEditing(true)}
              onLog={() => setManual(true)}
            />
          ) : (
            <PlanForm key={sport} sport={sport} state={plan.data} todayIso={todayIso} onDone={() => setEditing(false)} />
          )}

          <div className="card space-y-3">
            <div>
              <h2 className="font-semibold">Registrar atividade</h2>
              <p className="text-sm text-muted">Traga o arquivo do Strava, Garmin ou outro app, ou registre à mão.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-outline flex-1 gap-2" onClick={() => setImporting(true)}>
                <FileUp className="h-4 w-4" aria-hidden="true" /> Importar arquivo
              </button>
              <button type="button" className="btn-outline flex-1 gap-2" onClick={() => setManual(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Registrar à mão
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold">{ACTIVITY[sport].many}</h2>
            {runs.isLoading ? (
              <Skeleton className="h-24" />
            ) : runs.error ? (
              <ErrorState message={runs.error.message} onRetry={() => runs.refetch()} />
            ) : mine.length === 0 ? (
              <p className="card text-sm text-muted">{ACTIVITY[sport].none}</p>
            ) : (
              <ul className="card divide-y divide-line py-1">
                {mine.slice(0, 15).map((r) => (
                  <li key={r.id} className="py-2.5 text-sm">
                    <p className="font-semibold break-words">{r.title}</p>
                    <p className="text-muted">
                      {evolutionDate(r.occurred_on, todayIso)} · {runSummary(r.details)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <p className="text-xs text-muted">
        Plano de orientação geral. Se sentir dor ou tiver alguma limitação, pare e fale com um profissional.
        {sport === 'natacao' && ' Nade em piscina ou local com supervisão.'}
        {sport === 'pedal' && ' Use capacete e prefira ciclovias ou locais com pouco trânsito.'}
        {sport === 'hyrox' &&
          ' Sem SkiErg ou trenó na academia? Troque por remo ou tiros curtos de corrida. Aumente as cargas só com a técnica firme.'}
      </p>

      {importing && <ImportRuns todayIso={todayIso} onClose={() => setImporting(false)} />}
      {manual && <ManualRun sport={sport} todayIso={todayIso} onClose={() => setManual(false)} />}
    </section>
  )
}

function PlanView({
  sport,
  state,
  plan,
  runDates,
  todayIso,
  onEdit,
  onLog,
}: {
  sport: PlanSport
  state: SportPlanState
  plan: SportPlan
  runDates: Set<string>
  todayIso: string
  onEdit: () => void
  onLog: () => void
}) {
  const sessions = useMemo(() => buildSportPlan(sport, plan), [sport, plan])
  const p = planProgress(sessions, runDates, todayIso)
  const remove = useDeleteRunPlan(sport)
  const [confirming, setConfirming] = useState(false)
  const [all, setAll] = useState(false)
  const goal = goalOption(sport, plan.goal)
  const weeks = sessions.at(-1)?.week ?? 1
  const thisWeek = sessions.filter((s) => s.week === p.week)
  const pct = p.due ? Math.round((p.done / p.due) * 100) : 0

  return (
    <div className="space-y-3">
      <div className="rounded-card bg-navy p-5 text-white">
        <p className="eyebrow text-lavender">
          {goal.label} · semana {Math.min(p.week, weeks)} de {weeks}
        </p>
        {p.next ? (
          <>
            <h2 className="mt-2 text-2xl font-bold">{p.next.title}</h2>
            <p className="mt-1 text-sm text-white/80">
              {p.next.date === todayIso ? 'Hoje' : evolutionDate(p.next.date, todayIso)} · {p.next.description}
            </p>
            <p className="mt-2 text-xs text-white/70">{effortFor(sport, p.next.kind)}</p>
            {p.today && !p.doneDates.has(todayIso) && (
              <button type="button" className="mt-3 min-h-11 rounded-full bg-lavender px-4 text-sm font-semibold text-black" onClick={onLog}>
                Registrar {ACTIVITY[sport].one} de hoje
              </button>
            )}
          </>
        ) : (
          <h2 className="mt-2 text-2xl font-bold">Plano concluído. Parabéns!</h2>
        )}
      </div>

      {p.due > 0 && (
        <div className="card space-y-2">
          <p className="text-sm">
            <span className="font-semibold">
              {p.done} de {p.due}
            </span>{' '}
            sessões até hoje feitas (vale atividade em outro dia da mesma semana)
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-chip" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sessões feitas">
            <div className="h-full rounded-full bg-lavender" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="card space-y-2">
        <h3 className="font-semibold">{all ? 'Plano completo' : 'Esta semana'}</h3>
        <SessionList sessions={all ? sessions : thisWeek} doneDates={p.doneDates} todayIso={todayIso} showWeek={all} />
        <button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={() => setAll((x) => !x)}>
          {all ? 'Ver só esta semana' : `Ver as ${weeks} semanas`}
        </button>
      </div>

      <div className="flex gap-2">
        <button type="button" className="btn-outline flex-1 gap-2" onClick={onEdit}>
          <Pencil className="h-4 w-4" aria-hidden="true" /> Mudar plano
        </button>
        {confirming ? (
          <button
            type="button"
            className="btn-outline flex-1 text-attention"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ legacy: state.legacy })}
          >
            Confirmar: encerrar
          </button>
        ) : (
          <button type="button" className="btn-outline flex-1" onClick={() => setConfirming(true)}>
            Encerrar plano
          </button>
        )}
      </div>
    </div>
  )
}

function SessionList({
  sessions,
  doneDates,
  todayIso,
  showWeek,
}: {
  sessions: RunSession[]
  doneDates: Set<string>
  todayIso: string
  showWeek: boolean
}) {
  return (
    <ul className="divide-y divide-line">
      {sessions.map((s, i) => {
        const done = doneDates.has(s.date)
        const past = s.date < todayIso
        return (
          <li key={s.date} className="flex items-start gap-3 py-2 text-sm">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? 'bg-lavender text-black' : 'bg-chip'}`}
              aria-label={done ? 'Feita' : past ? 'Sem atividade registrada' : 'A fazer'}
            >
              {done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              {showWeek && (i === 0 || sessions[i - 1].week !== s.week) && <p className="eyebrow">Semana {s.week}</p>}
              <p className={`font-semibold ${past && !done ? 'text-muted' : ''}`}>
                {s.date === todayIso ? 'Hoje' : evolutionDate(s.date, todayIso)} · {s.title}
              </p>
              <p className="text-muted">{s.description}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Próxima segunda-feira (ou hoje, se já for segunda). */
function nextMonday(todayIso: string): string {
  const wd = isoWeekday(todayIso)
  return wd === 1 ? todayIso : addDays(todayIso, 8 - wd)
}

function PlanForm({
  sport,
  state,
  todayIso,
  onDone,
}: {
  sport: PlanSport
  state: SportPlanState
  todayIso: string
  onDone: () => void
}) {
  const initial = state.plan
  const save = useSaveRunPlan(sport)
  const goals = GOALS_BY_SPORT[sport]
  const [goal, setGoal] = useState<PlanGoal>(initial?.goal ?? goals[0].value)
  const [days, setDays] = useState(initial?.days_per_week ?? 3)
  const [level, setLevel] = useState<RunLevel>(initial?.level ?? 'iniciante')
  const [start, setStart] = useState(initial?.starts_on ?? nextMonday(todayIso))
  const preview = buildSportPlan(sport, { goal, days_per_week: days, level, starts_on: start })
  // Hyrox é nome próprio; os outros esportes vão em minúscula ("plano de corrida").
  const name = sport === 'hyrox' ? PLAN_SPORT_LABEL[sport] : PLAN_SPORT_LABEL[sport].toLowerCase()

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(
          { plan: { goal, days_per_week: days, level, starts_on: start }, exists: Boolean(initial), legacy: state.legacy },
          { onSuccess: onDone },
        )
      }}
    >
      <div>
        <h2 className="font-semibold">{initial ? `Mudar plano de ${name}` : `Montar plano de ${name}`}</h2>
        <p className="text-sm text-muted">O treino cresce aos poucos, com semanas mais leves para recuperar.</p>
      </div>
      <fieldset className="space-y-1">
        <legend className="eyebrow mb-1">Objetivo</legend>
        {goals.map((g) => (
          <label key={g.value} className="flex min-h-11 items-center gap-3 text-sm">
            <input type="radio" name="objetivo" checked={goal === g.value} onChange={() => setGoal(g.value)} /> {g.label}
          </label>
        ))}
      </fieldset>
      <fieldset className="space-y-1">
        <legend className="eyebrow mb-1">Onde você está hoje</legend>
        {LEVELS_BY_SPORT[sport].map((l) => (
          <label key={l.value} className="flex min-h-11 items-start gap-3 text-sm">
            <input type="radio" name="nivel" className="mt-1" checked={level === l.value} onChange={() => setLevel(l.value)} />
            <span>
              {l.label}
              <span className="block text-xs text-muted">{l.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs font-semibold text-muted">
          Dias por semana
          <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} dias
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-muted">
          Começa em
          <input type="date" className="input" value={start} min={addDays(todayIso, -28)} onChange={(e) => setStart(e.target.value)} />
        </label>
      </div>
      <p className="text-sm text-muted">
        {preview.at(-1)?.week ?? 0} semanas, {preview.length} sessões. A primeira: {preview[0]?.title.toLowerCase()} em{' '}
        {preview[0] ? evolutionDate(preview[0].date, todayIso) : '—'}.
      </p>
      {save.error && (
        <p className="text-sm text-attention" role="alert">
          {save.error.message}
        </p>
      )}
      <div className="flex gap-2">
        {initial && (
          <button type="button" className="btn-outline flex-1" onClick={onDone}>
            Cancelar
          </button>
        )}
        <button type="submit" className="btn-primary flex-1" disabled={save.isPending || !start}>
          {save.isPending ? 'Salvando…' : initial ? 'Salvar plano' : 'Criar plano'}
        </button>
      </div>
    </form>
  )
}

function ManualRun({ sport: planSport, todayIso, onClose }: { sport: PlanSport; todayIso: string; onClose: () => void }) {
  const save = useSaveRuns()
  const [sport, setSport] = useState<Sport>(planSport)
  const [date, setDate] = useState(todayIso)
  const [distance, setDistance] = useState('')
  const [duration, setDuration] = useState('')
  const [error, setError] = useState<string | null>(null)
  const meters = distanceUnit(sport) === 'm'
  const optional = distanceOptional(sport)

  return (
    <Modal open onClose={onClose} title="Registrar atividade">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          const run = manualRun({ date, distance, duration, sport }, todayIso)
          if (typeof run === 'string') return setError(run)
          setError(null)
          save.mutate([run], { onSuccess: onClose })
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs font-semibold text-muted">
            Atividade
            <select className="input" value={sport} onChange={(e) => setSport(e.target.value as Sport)}>
              {(Object.keys(SPORT_LABEL) as Sport[]).map((s) => (
                <option key={s} value={s}>
                  {SPORT_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-muted">
            Data
            <input type="date" className="input" value={date} max={todayIso} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold text-muted">
            {optional ? 'Corrida (km, opcional)' : `Distância (${meters ? 'm' : 'km'})`}
            <input
              className="input"
              inputMode={meters ? 'numeric' : 'decimal'}
              placeholder={meters ? '1500' : optional ? '8' : '5,2'}
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-muted">
            Duração (min)
            <input className="input" inputMode="numeric" placeholder="32 ou 31:30" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </label>
        </div>
        {(error || save.error) && (
          <p className="text-sm text-attention" role="alert">
            {error ?? save.error?.message}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn-outline flex-1" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary flex-1" disabled={save.isPending}>
            {save.isPending ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

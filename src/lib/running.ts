// Corrida, bike e natação: leitura de arquivos GPX/TCX (exportados pelo Strava,
// Garmin e outros), ritmo e os planos progressivos. Tudo cálculo puro; quem grava e protege é o banco.

import { addDays, todayBRT } from './dates'
import { isoWeekday } from './plan'

// ---------------------------------------------------------------------------
// Corridas registradas
// ---------------------------------------------------------------------------

export type Sport = 'corrida' | 'caminhada' | 'pedal' | 'natacao' | 'hyrox'
export type RunOrigin = 'gpx' | 'tcx' | 'manual'

export const SPORT_LABEL: Record<Sport, string> = {
  corrida: 'Corrida',
  caminhada: 'Caminhada',
  pedal: 'Pedal',
  natacao: 'Natação',
  hyrox: 'Hyrox',
}

export interface RunDetails {
  sport: Sport
  origin: RunOrigin
  distance_km: number
  duration_min: number
  elevation_m?: number
}

export interface ParsedRun {
  occurred_on: string
  title: string
  /** Chave da origem: o horário de início. Importar o mesmo arquivo de novo não duplica. */
  source_key: string
  details: RunDetails
}

export const RUN_FILE_MAX_BYTES = 15 * 1024 * 1024
export const MAX_RUN_FILES = 30

const R = 6371 // raio da Terra em km

function haversine(a: [number, number], b: [number, number]): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLon = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

function round(n: number, places: number): number {
  const f = 10 ** places
  return Math.round(n * f) / f
}

function sportFrom(raw: string | undefined): Sport {
  const t = (raw ?? '').toLowerCase()
  if (/swim|nata/.test(t)) return 'natacao'
  if (/bik|cycl|ride|pedal/.test(t)) return 'pedal'
  if (/walk|hik|caminh/.test(t)) return 'caminhada'
  return 'corrida'
}

function tag(xml: string, name: string): string | undefined {
  const m = xml.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`, 'i'))
  return m?.[1].trim()
}

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim()
}

interface Point {
  lat?: number
  lon?: number
  ele?: number
  time?: number
  dist?: number
}

/** Subida acumulada, ignorando oscilações menores que 2 m do GPS. */
function elevationGain(points: Point[]): number | undefined {
  const eles = points.map((p) => p.ele).filter((e): e is number => e != null && Number.isFinite(e))
  if (eles.length < 2) return undefined
  let gain = 0
  let base = eles[0]
  for (const e of eles.slice(1)) {
    if (e - base >= 2) {
      gain += e - base
      base = e
    } else if (e < base) base = e
  }
  return Math.round(gain)
}

function summarize(points: Point[], sport: Sport, origin: RunOrigin, name: string | undefined, distanceKm?: number): ParsedRun | null {
  const times = points.map((p) => p.time).filter((t): t is number => t != null && Number.isFinite(t))
  if (times.length < 2) return null
  const start = Math.min(...times)
  const end = Math.max(...times)
  const durationMin = (end - start) / 60_000
  let km = distanceKm
  if (km == null) {
    km = 0
    let prev: [number, number] | null = null
    for (const p of points) {
      if (p.lat == null || p.lon == null) continue
      const cur: [number, number] = [p.lat, p.lon]
      if (prev) km += haversine(prev, cur)
      prev = cur
    }
  }
  if (durationMin < 1 || km <= 0) return null
  const elevation = elevationGain(points)
  const label = SPORT_LABEL[sport]
  return {
    occurred_on: todayBRT(new Date(start)),
    title: (name ? decode(name) : '').slice(0, 120) || label,
    source_key: new Date(start).toISOString(),
    details: {
      sport,
      origin,
      distance_km: round(Math.min(km, 500), 2),
      duration_min: round(Math.min(durationMin, 1440), 1),
      ...(elevation != null ? { elevation_m: Math.min(elevation, 20000) } : {}),
    },
  }
}

/** Lê um GPX (Strava, Garmin, Nike Run Club via exportadores). Sem pontos com horário: null. */
export function parseGpx(xml: string): ParsedRun | null {
  if (!/<gpx\b/i.test(xml)) return null
  const trk = tag(xml, 'trk') ?? xml
  const points: Point[] = []
  for (const m of trk.matchAll(/<(?:\w+:)?trkpt\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?trkpt>/gi)) {
    const attrs = m[1]
    const lat = Number(attrs.match(/lat="([^"]+)"/)?.[1])
    const lon = Number(attrs.match(/lon="([^"]+)"/)?.[1])
    const ele = tag(m[2], 'ele')
    const time = tag(m[2], 'time')
    points.push({
      lat: Number.isFinite(lat) ? lat : undefined,
      lon: Number.isFinite(lon) ? lon : undefined,
      ele: ele != null ? Number(ele) : undefined,
      time: time ? Date.parse(time) : undefined,
    })
  }
  return summarize(points, sportFrom(tag(trk, 'type')), 'gpx', tag(trk, 'name') ?? tag(xml, 'name'))
}

/** Lê um TCX (Garmin, Strava). Usa a distância do próprio arquivo quando existe. */
export function parseTcx(xml: string): ParsedRun | null {
  if (!/<TrainingCenterDatabase\b/i.test(xml)) return null
  const sport = sportFrom(xml.match(/<Activity\b[^>]*Sport="([^"]+)"/i)?.[1])
  const points: Point[] = []
  let maxDist = 0
  for (const m of xml.matchAll(/<(?:\w+:)?Trackpoint\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Trackpoint>/gi)) {
    const body = m[1]
    const time = tag(body, 'Time')
    const lat = tag(body, 'LatitudeDegrees')
    const lon = tag(body, 'LongitudeDegrees')
    const ele = tag(body, 'AltitudeMeters')
    const dist = tag(body, 'DistanceMeters')
    const p: Point = {
      time: time ? Date.parse(time) : undefined,
      lat: lat != null ? Number(lat) : undefined,
      lon: lon != null ? Number(lon) : undefined,
      ele: ele != null ? Number(ele) : undefined,
    }
    if (dist != null && Number.isFinite(Number(dist))) maxDist = Math.max(maxDist, Number(dist))
    points.push(p)
  }
  const name = tag(xml, 'Notes') ?? tag(xml, 'Name')
  return summarize(points, sport, 'tcx', name, maxDist > 0 ? maxDist / 1000 : undefined)
}

/** Tenta GPX e TCX. Arquivo de outro tipo, sem horário ou com data no futuro: null. */
export function parseRunFile(text: string, todayIso: string): ParsedRun | null {
  const run = parseGpx(text) ?? parseTcx(text)
  if (!run || run.occurred_on > todayIso) return null
  return run
}

/** Natação mede a distância em metros; os outros esportes, em km. */
/** Hyrox registra só os km de corrida da sessão, e eles podem ficar em branco. */
export function distanceOptional(sport: Sport): boolean {
  return sport === 'hyrox'
}

export function distanceUnit(sport: Sport): 'm' | 'km' {
  return sport === 'natacao' ? 'm' : 'km'
}

/**
 * Atividade registrada à mão: distância em km ("5,2"), ou em metros na natação
 * ("1500"), e duração em minutos ("31" ou "31:30").
 */
export function manualRun(
  input: { date: string; distance: string; duration: string; sport: Sport },
  todayIso: string,
): ParsedRun | string {
  const raw = input.distance.trim()
  let km: number
  if (input.sport === 'natacao') {
    // Metros: aceita "1500" e "1.500".
    const m = Number(raw.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'))
    if (!Number.isFinite(m) || m < 25 || m > 20000) return 'Informe a distância em metros (ex.: 750 ou 1500).'
    km = m / 1000
  } else if (input.sport === 'hyrox' && raw === '') {
    km = 0
  } else {
    km = Number(raw.replace(',', '.'))
    if (!Number.isFinite(km) || km <= 0 || km > 500) return 'Informe a distância em km (ex.: 5 ou 5,2).'
  }
  const d = input.duration.trim()
  const mmss = d.match(/^(\d{1,4}):([0-5]\d)$/)
  const min = mmss ? Number(mmss[1]) + Number(mmss[2]) / 60 : Number(d.replace(',', '.'))
  if (!Number.isFinite(min) || min < 1 || min > 1440) return 'Informe a duração em minutos (ex.: 32 ou 31:30).'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date > todayIso) return 'A data não pode ser no futuro.'
  return {
    occurred_on: input.date,
    title: SPORT_LABEL[input.sport],
    source_key: `manual-${input.date}-${Date.now()}`,
    details: { sport: input.sport, origin: 'manual', distance_km: round(km, 3), duration_min: round(min, 1) },
  }
}

function mmss(totalSec: number): string {
  const sec = Math.round(totalSec)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/** Ritmo: "6:05 /km"; na natação, "2:10 /100 m"; no pedal, velocidade "24,5 km/h". */
export function paceLabel(d: Pick<RunDetails, 'distance_km' | 'duration_min'> & { sport?: Sport }): string {
  if (!d.distance_km || d.sport === 'hyrox') return ''
  if (d.sport === 'pedal') return `${km.format(Math.round((d.distance_km / d.duration_min) * 600) / 10)} km/h`
  if (d.sport === 'natacao') return `${mmss((d.duration_min * 60) / (d.distance_km * 10))} /100 m`
  return `${mmss((d.duration_min * 60) / d.distance_km)} /km`
}

const km = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const meters = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** "1.500 m" na natação; "5,2 km" nos outros. */
export function distanceLabel(d: Pick<RunDetails, 'distance_km' | 'sport'>): string {
  return d.sport === 'natacao' ? `${meters.format(d.distance_km * 1000)} m` : `${km.format(d.distance_km)} km`
}

/** "5,2 km · 31 min · 6:03 /km · 42 m de subida" */
export function runSummary(d: RunDetails): string {
  return [
    !d.distance_km ? '' : d.sport === 'hyrox' ? `${distanceLabel(d)} de corrida` : distanceLabel(d),
    `${Math.round(d.duration_min)} min`,
    paceLabel(d),
    d.elevation_m ? `${d.elevation_m} m de subida` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** É uma corrida (ou caminhada, pedal ou natação) registrada no formato do app? */
export function isRunDetails(d: unknown): d is RunDetails {
  const x = d as Partial<RunDetails> | null
  return Boolean(x && typeof x === 'object' && x.sport && typeof x.distance_km === 'number' && typeof x.duration_min === 'number')
}

// ---------------------------------------------------------------------------
// Plano progressivo
// ---------------------------------------------------------------------------

/** Esportes com plano progressivo. Cada pessoa pode ter um plano de cada. */
export type PlanSport = 'corrida' | 'pedal' | 'natacao' | 'hyrox'
export const PLAN_SPORTS: PlanSport[] = ['corrida', 'pedal', 'natacao', 'hyrox']

export const PLAN_SPORT_LABEL: Record<PlanSport, string> = {
  corrida: 'Corrida',
  pedal: 'Bike',
  natacao: 'Natação',
  hyrox: 'Hyrox',
}

/** Atividades registradas que contam para o plano de cada esporte. */
export function countsFor(planSport: PlanSport, activity: Sport): boolean {
  return planSport === 'corrida' ? activity === 'corrida' || activity === 'caminhada' : activity === planSport
}

export type RunGoal = '5k' | '10k' | '21k'
export type BikeGoal = '40k' | '90k'
export type SwimGoal = '1000m' | '2000m'
export type HyroxGoal = 'completar' | 'melhorar'
export type PlanGoal = RunGoal | BikeGoal | SwimGoal | HyroxGoal
export type RunLevel = 'iniciante' | 'intermediario'

export interface GoalOption {
  value: PlanGoal
  label: string
  weeks: number
}

export const GOALS: { value: RunGoal; label: string; km: number; weeks: number }[] = [
  { value: '5k', label: '5 km', km: 5, weeks: 8 },
  { value: '10k', label: '10 km', km: 10, weeks: 10 },
  { value: '21k', label: 'Meia maratona (21 km)', km: 21.1, weeks: 12 },
]

export const GOALS_BY_SPORT: Record<PlanSport, GoalOption[]> = {
  corrida: GOALS,
  pedal: [
    { value: '40k', label: 'Pedalar 40 km', weeks: 8 },
    { value: '90k', label: 'Pedalar 90 km', weeks: 12 },
  ],
  natacao: [
    { value: '1000m', label: 'Nadar 1 km sem parar', weeks: 8 },
    { value: '2000m', label: 'Nadar 2 km sem parar', weeks: 10 },
  ],
  hyrox: [
    { value: 'completar', label: 'Completar minha primeira prova', weeks: 12 },
    { value: 'melhorar', label: 'Baixar meu tempo de prova', weeks: 10 },
  ],
}

export const LEVELS: { value: RunLevel; label: string; hint: string }[] = [
  { value: 'iniciante', label: 'Começando agora', hint: 'Ainda não corre 20 minutos sem parar.' },
  { value: 'intermediario', label: 'Já corro', hint: 'Corre 30 minutos sem parar.' },
]

export const LEVELS_BY_SPORT: Record<PlanSport, { value: RunLevel; label: string; hint: string }[]> = {
  corrida: LEVELS,
  pedal: [
    { value: 'iniciante', label: 'Começando agora', hint: 'Ainda não pedala 1 hora sem parar.' },
    { value: 'intermediario', label: 'Já pedalo', hint: 'Pedala 1 hora sem parar.' },
  ],
  natacao: [
    { value: 'iniciante', label: 'Começando agora', hint: 'Sabe nadar, mas ainda não nada 200 m sem parar.' },
    { value: 'intermediario', label: 'Já nado', hint: 'Nada 500 m sem parar.' },
  ],
  hyrox: [
    { value: 'iniciante', label: 'Começando agora', hint: 'Ainda não corre 5 km sem parar ou não treina força.' },
    { value: 'intermediario', label: 'Já treino', hint: 'Corre 5 km e faz treino de força toda semana.' },
  ],
}

export function goalOption(sport: PlanSport, goal: PlanGoal): GoalOption {
  const list = GOALS_BY_SPORT[sport]
  return list.find((g) => g.value === goal) ?? list[0]
}

export interface RunPlan {
  goal: RunGoal
  days_per_week: number
  level: RunLevel
  starts_on: string
}

/** Plano de qualquer esporte. A corrida usa o mesmo formato de sempre. */
export interface SportPlan {
  goal: PlanGoal
  days_per_week: number
  level: RunLevel
  starts_on: string
}

export type SessionKind = 'leve' | 'qualidade' | 'longo' | 'prova'

export const EFFORT: Record<SessionKind, string> = {
  leve: 'Leve: dá para conversar (esforço 3 a 4 de 10)',
  qualidade: 'Moderado a forte nos tiros (esforço 6 a 8 de 10)',
  longo: 'Leve e constante (esforço 4 a 5 de 10)',
  prova: 'No seu ritmo: o objetivo é completar',
}

/** Esforço de cada sessão; no Hyrox, o longo é o simulado e o tiro é o circuito. */
export function effortFor(sport: PlanSport, kind: SessionKind): string {
  if (sport === 'hyrox' && kind === 'longo') return 'Ritmo de prova controlado (esforço 6 a 7 de 10)'
  if (sport === 'hyrox' && kind === 'qualidade') return 'Moderado a forte, sem perder a técnica (esforço 6 a 8 de 10)'
  return EFFORT[kind]
}

export interface RunSession {
  date: string
  week: number
  kind: SessionKind
  title: string
  minutes: number
  description: string
}

/** Dias da semana (1 = segunda) de cada sessão, com descanso entre elas. */
const DAYS: Record<number, number[]> = { 2: [2, 6], 3: [2, 4, 6], 4: [1, 3, 5, 7] }

function minutesRound(n: number): number {
  return Math.max(10, Math.round(n / 5) * 5)
}

/**
 * Plano progressivo: o treino longo cresce aos poucos até duas semanas antes do
 * objetivo, com uma semana mais leve a cada quatro para recuperar, uma semana de
 * diminuição e, no fim, a prova (ou teste) da distância escolhida.
 */
export function buildRunPlan(plan: RunPlan): RunSession[] {
  const goal = GOALS.find((g) => g.value === plan.goal) ?? GOALS[0]
  const weeks = goal.weeks + (plan.level === 'iniciante' && plan.goal !== '5k' ? 2 : 0)
  const days = DAYS[plan.days_per_week] ?? DAYS[3]
  const startLong = plan.level === 'iniciante' ? 20 : 35
  const peakLong = { '5k': plan.level === 'iniciante' ? 35 : 45, '10k': 70, '21k': 120 }[plan.goal]
  // A semana do plano começa na segunda-feira da data de início.
  const monday = addDays(plan.starts_on, 1 - isoWeekday(plan.starts_on))
  const out: RunSession[] = []

  for (let w = 1; w <= weeks; w++) {
    const build = Math.max(1, weeks - 2)
    const progress = Math.min(1, (w - 1) / Math.max(1, build - 1))
    let long = startLong + (peakLong - startLong) * progress
    // Uma semana mais leve a cada quatro, menos na de pico e nas duas últimas.
    const recovery = w % 4 === 0 && w < build
    if (recovery) long *= 0.8
    if (w === weeks - 1) long *= 0.7
    const longMin = minutesRound(long)
    const easyMin = minutesRound(longMin * 0.6)
    // Iniciante, na primeira metade: corrida intercalada com caminhada.
    const runWalk = plan.level === 'iniciante' && w <= Math.ceil(weeks / 2)
    const runMin = Math.min(8, 1 + Math.floor((w - 1) * 1.5))
    const intervals = Math.min(8, 4 + Math.floor(w / 2))

    days.forEach((wd, i) => {
      const date = addDays(monday, (w - 1) * 7 + wd - 1)
      const last = i === days.length - 1
      if (w === weeks && last) {
        out.push({
          date,
          week: w,
          kind: 'prova',
          title: `Prova ou teste: ${goal.label}`,
          minutes: 0,
          description: `Corra ${goal.label} no seu ritmo. Aqueça 10 minutos caminhando e trotando antes.`,
        })
        return
      }
      if (last) {
        out.push({
          date,
          week: w,
          kind: 'longo',
          title: `Longo: ${longMin} min`,
          minutes: longMin,
          description: runWalk
            ? `Alterne ${runMin} min correndo e 1 min caminhando até completar ${longMin} min.`
            : `${longMin} min em ritmo leve e constante.${recovery ? ' Semana mais leve, para recuperar.' : ''}`,
        })
        return
      }
      // Com 3 ou 4 dias, a segunda sessão da semana é de qualidade (fora as semanas leves e o fim).
      if (i === 1 && plan.days_per_week >= 3 && !recovery && w < weeks - 1 && !runWalk) {
        const tempo = w % 2 === 0
        out.push({
          date,
          week: w,
          kind: 'qualidade',
          title: tempo ? 'Ritmo' : 'Tiros',
          minutes: easyMin + 10,
          description: tempo
            ? `Aqueça 10 min leve, corra ${Math.min(30, 10 + w * 2)} min em ritmo moderado e solte 5 min.`
            : `Aqueça 10 min leve, faça ${intervals}× 2 min forte com 2 min leve entre eles e solte 5 min.`,
        })
        return
      }
      out.push({
        date,
        week: w,
        kind: 'leve',
        title: `Leve: ${easyMin} min`,
        minutes: easyMin,
        description: runWalk
          ? `Alterne ${runMin} min correndo e ${runMin >= 4 ? 1 : 2} min caminhando até completar ${easyMin} min.`
          : `${easyMin} min em ritmo de conversa.`,
      })
    })
  }
  // Começando no meio da semana, as sessões dos dias que já passaram ficam de fora.
  return out.filter((x) => x.date >= plan.starts_on)
}

/**
 * Sessões feitas: corridas da mesma semana do plano preenchem as sessões daquela
 * semana, em ordem (correu na quarta em vez da terça: a sessão de terça conta).
 * Só valem corridas até hoje e a partir do início do plano.
 */
export function doneSessions(sessions: RunSession[], runDates: Set<string>, todayIso: string): Set<string> {
  const done = new Set<string>()
  const weeks = new Map<number, RunSession[]>()
  for (const s of sessions) weeks.set(s.week, [...(weeks.get(s.week) ?? []), s])
  for (const list of weeks.values()) {
    const first = list[0].date
    const monday = addDays(first, 1 - isoWeekday(first))
    const sunday = addDays(monday, 6)
    const runs = [...runDates].filter((d) => d >= monday && d <= sunday && d <= todayIso && d >= sessions[0].date).length
    list.slice(0, runs).forEach((s) => done.add(s.date))
  }
  return done
}

export function planProgress(
  sessions: RunSession[],
  runDates: Set<string>,
  todayIso: string,
): { done: number; due: number; total: number; next: RunSession | null; today: RunSession | null; week: number; doneDates: Set<string> } {
  const doneDates = doneSessions(sessions, runDates, todayIso)
  const due = sessions.filter((s) => s.date <= todayIso)
  // A próxima é a primeira ainda não feita a partir de hoje.
  const next = sessions.find((s) => s.date >= todayIso && !doneDates.has(s.date)) ?? null
  return {
    done: due.filter((s) => doneDates.has(s.date)).length,
    due: due.length,
    total: sessions.length,
    next,
    today: sessions.find((s) => s.date === todayIso) ?? null,
    week: next?.week ?? sessions.at(-1)?.week ?? 1,
    doneDates,
  }
}

// ---------------------------------------------------------------------------
// Bike e natação: mesma estrutura do plano de corrida (longo crescendo aos
// poucos, uma semana mais leve a cada quatro, diminuição antes do objetivo).
// ---------------------------------------------------------------------------

interface WeekShape {
  weeks: number
  /** Quanto o longo vale em cada semana (minutos no pedal, metros na natação). */
  longOf: (w: number) => number
  recovery: (w: number) => boolean
}

function weekShape(weeks: number, start: number, peak: number, round: (n: number) => number): WeekShape {
  const build = Math.max(1, weeks - 2)
  const recovery = (w: number) => w % 4 === 0 && w < build
  return {
    weeks,
    recovery,
    longOf: (w) => {
      const progress = Math.min(1, (w - 1) / Math.max(1, build - 1))
      let long = start + (peak - start) * progress
      if (recovery(w)) long *= 0.8
      if (w === weeks - 1) long *= 0.7
      return round(long)
    },
  }
}

function sessionsFrom(
  plan: SportPlan,
  shape: WeekShape,
  make: (w: number, i: number, last: boolean, long: number, recovery: boolean) => Omit<RunSession, 'date' | 'week'>,
): RunSession[] {
  const days = DAYS[plan.days_per_week] ?? DAYS[3]
  const monday = addDays(plan.starts_on, 1 - isoWeekday(plan.starts_on))
  const out: RunSession[] = []
  for (let w = 1; w <= shape.weeks; w++) {
    const long = shape.longOf(w)
    days.forEach((wd, i) => {
      const date = addDays(monday, (w - 1) * 7 + wd - 1)
      out.push({ date, week: w, ...make(w, i, i === days.length - 1, long, shape.recovery(w)) })
    })
  }
  return out.filter((x) => x.date >= plan.starts_on)
}

const metersLabel = (m: number) => `${meters.format(m)} m`

/** Pedal: o longo é medido em minutos; os tiros são de 4 minutos. */
export function buildBikePlan(plan: SportPlan): RunSession[] {
  const goal = goalOption('pedal', plan.goal)
  const beginner = plan.level === 'iniciante'
  const weeks = goal.weeks + (beginner && goal.value === '90k' ? 2 : 0)
  const peak = goal.value === '90k' ? 240 : 120
  const shape = weekShape(weeks, beginner ? 40 : 60, peak, minutesRound)
  return sessionsFrom(plan, shape, (w, i, last, long, recovery) => {
    const easy = Math.max(30, minutesRound(long * 0.5))
    if (w === weeks && last) {
      return {
        kind: 'prova',
        title: `Objetivo: ${goal.label.toLowerCase()}`,
        minutes: 0,
        description: `${goal.label} no seu ritmo. Leve água e coma algo a cada 45 minutos.`,
      }
    }
    if (last) {
      return {
        kind: 'longo',
        title: `Longo: ${long} min`,
        minutes: long,
        description: `${long} min pedalando leve e constante. Beba água a cada 20 minutos.${recovery ? ' Semana mais leve, para recuperar.' : ''}`,
      }
    }
    if (i === 1 && plan.days_per_week >= 3 && !recovery && w < weeks - 1 && !(beginner && w <= weeks / 2)) {
      const reps = Math.min(8, 3 + Math.floor(w / 2))
      return {
        kind: 'qualidade',
        title: 'Tiros',
        minutes: 20 + reps * 7,
        description: `Aqueça 10 min leve, faça ${reps}× 4 min forte com 3 min leve entre eles e solte 10 min.`,
      }
    }
    return {
      kind: 'leve',
      title: `Leve: ${easy} min`,
      minutes: easy,
      description: `${easy} min de pedal leve, com cadência confortável.`,
    }
  })
}

function metersRound(n: number): number {
  return Math.max(100, Math.round(n / 50) * 50)
}

/** Natação: o longo é medido em metros; os tiros são de 50 m. */
export function buildSwimPlan(plan: SportPlan): RunSession[] {
  const goal = goalOption('natacao', plan.goal)
  const beginner = plan.level === 'iniciante'
  const weeks = goal.weeks + (beginner && goal.value === '2000m' ? 2 : 0)
  const target = goal.value === '2000m' ? 2000 : 1000
  const shape = weekShape(weeks, beginner ? 300 : 600, Math.round(target * 0.9), metersRound)
  // Uns 2:30 a cada 100 m, contando os descansos.
  const minutesFor = (m: number) => Math.round((m / 100) * 2.5)
  return sessionsFrom(plan, shape, (w, i, last, long, recovery) => {
    const easy = metersRound(long * 0.7)
    const blocks = beginner && w <= Math.ceil(weeks / 2)
    if (w === weeks && last) {
      return {
        kind: 'prova',
        title: `Objetivo: ${goal.label.toLowerCase()}`,
        minutes: minutesFor(target),
        description: `${goal.label.replace(' sem parar', '')} sem parar, no seu ritmo. Aqueça 100 m bem leve antes.`,
      }
    }
    if (last) {
      return {
        kind: 'longo',
        title: `Longo: ${metersLabel(long)}`,
        minutes: minutesFor(long),
        description: blocks
          ? `Complete ${metersLabel(long)} em blocos de ${w <= 2 ? 25 : 50} m, com 30 s de descanso na borda entre eles.`
          : `${metersLabel(long)} sem parar, em ritmo confortável.${recovery ? ' Semana mais leve, para recuperar.' : ''}`,
      }
    }
    if (i === 1 && plan.days_per_week >= 3 && !recovery && w < weeks - 1 && !blocks) {
      const reps = Math.min(12, 6 + w)
      return {
        kind: 'qualidade',
        title: 'Tiros',
        minutes: minutesFor(300 + reps * 50),
        description: `Aqueça 200 m leve, faça ${reps}× 50 m forte com 30 s de descanso e solte 100 m.`,
      }
    }
    return {
      kind: 'leve',
      title: `Leve: ${metersLabel(easy)}`,
      minutes: minutesFor(easy),
      description: blocks
        ? `${metersLabel(easy)} em blocos de 50 m, com 30 s de descanso. Capriche na respiração.`
        : `${metersLabel(easy)} leve, alternando 100 m de nado e 50 m de técnica (só pernas ou só braços).`,
    }
  })
}

// ---------------------------------------------------------------------------
// Hyrox: 8 voltas de 1 km de corrida + uma estação. O plano alterna corrida
// leve, circuito de estações e simulados com cada vez mais voltas.
// ---------------------------------------------------------------------------

/** As oito estações, na ordem da prova, com o volume completo e o reduzido. */
export const HYROX_STATIONS: { name: string; full: string; half: string }[] = [
  { name: 'SkiErg', full: '1.000 m de SkiErg', half: '500 m de SkiErg' },
  { name: 'Empurrar trenó', full: '50 m empurrando o trenó', half: '25 m empurrando o trenó' },
  { name: 'Puxar trenó', full: '50 m puxando o trenó', half: '25 m puxando o trenó' },
  { name: 'Burpee com salto à frente', full: '80 m de burpee com salto à frente', half: '40 m de burpee com salto à frente' },
  { name: 'Remo', full: '1.000 m de remo', half: '500 m de remo' },
  { name: 'Carregar pesos (farmer)', full: '200 m carregando pesos', half: '100 m carregando pesos' },
  { name: 'Afundo com saco', full: '100 m de afundo com saco de areia', half: '50 m de afundo com saco de areia' },
  { name: 'Wall ball', full: '100 wall balls', half: '50 wall balls' },
]

/** Estações da volta i em diante (sem repetir até passar pelas oito). */
function stationsFrom(start: number, n: number, half: boolean): string[] {
  return Array.from({ length: n }, (_, k) => {
    const st = HYROX_STATIONS[(start + k) % HYROX_STATIONS.length]
    return half ? st.half : st.full
  })
}

export function buildHyroxPlan(plan: SportPlan): RunSession[] {
  const goal = goalOption('hyrox', plan.goal)
  const beginner = plan.level === 'iniciante'
  const weeks = goal.weeks + (beginner && goal.value === 'completar' ? 2 : 0)
  // O longo é o simulado: quantas voltas de 1 km + estação.
  const peak = goal.value === 'melhorar' ? 8 : 6
  const shape = weekShape(weeks, beginner ? 2 : 3, peak, (n) => Math.max(2, Math.round(n)))
  return sessionsFrom(plan, shape, (w, i, last, rounds, recovery) => {
    const half = beginner ? w <= Math.ceil((weeks * 2) / 3) : w <= Math.ceil(weeks / 3)
    if (w === weeks && last) {
      return {
        kind: 'prova',
        title: 'Prova ou simulado completo',
        minutes: 0,
        description: '8 voltas de 1 km de corrida + estação, na ordem da prova. Aqueça 10 min antes e beba água entre as voltas.',
      }
    }
    if (last) {
      const list = stationsFrom(w - 1, rounds, half)
      return {
        kind: 'longo',
        title: `Simulado: ${rounds} voltas`,
        minutes: rounds * (half ? 9 : 12),
        description: `${rounds} voltas de 1 km de corrida + estação: ${list.join('; ')}.${recovery ? ' Semana mais leve, para recuperar.' : ''}`,
      }
    }
    if (i === 1 && plan.days_per_week >= 3) {
      const laps = Math.min(5, (recovery ? 1 : 2) + Math.floor(w / 3))
      return {
        kind: 'qualidade',
        title: `Estações: ${laps} voltas`,
        minutes: 15 + laps * 8,
        description: `Aqueça 10 min. Faça ${laps} voltas de 250 m de remo, 15 wall balls, 10 burpees com salto à frente e 20 passos de afundo, com 2 min de descanso entre as voltas.`,
      }
    }
    const easy = minutesRound((beginner ? 20 : 30) + w * 2)
    return {
      kind: 'leve',
      title: `Corrida leve: ${easy} min`,
      minutes: easy,
      description: `${easy} min de corrida em ritmo de conversa${i === 0 && plan.days_per_week >= 3 ? ', mais 3× 10 agachamentos e 10 flexões no fim' : ''}.`,
    }
  })
}

/** O plano de cada esporte. */
export function buildSportPlan(sport: PlanSport, plan: SportPlan): RunSession[] {
  if (sport === 'hyrox') return buildHyroxPlan(plan)
  if (sport === 'pedal') return buildBikePlan(plan)
  if (sport === 'natacao') return buildSwimPlan(plan)
  return buildRunPlan({ ...plan, goal: plan.goal as RunGoal })
}

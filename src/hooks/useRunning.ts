// Corrida, bike e natação: atividades registradas (history_entries com origem
// 'corrida') e o plano de cada esporte. Quem pode ler e gravar é o banco (RLS); aqui só buscamos e enviamos.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { isRunDetails, type ParsedRun, type PlanSport, type RunDetails, type SportPlan } from '../lib/running'
import { supabase } from '../lib/supabase'

function useMe(): string | undefined {
  return useAuth().session?.user.id
}

/** O banco ainda não tem a migration de corrida? */
function unavailable(message: string): boolean {
  return /schema cache|does not exist|could not find|source_check/i.test(message)
}

export interface RunEntry {
  id: string
  occurred_on: string
  title: string
  source_key: string
  details: RunDetails
}

/** Corridas, caminhadas, pedais e natação registrados, do mais novo para o mais antigo. */
export function useRuns() {
  const me = useMe()
  return useQuery({
    queryKey: ['evolution', 'corridas', me],
    enabled: Boolean(me),
    queryFn: async (): Promise<RunEntry[]> => {
      const { data, error } = await supabase
        .from('history_entries')
        .select('id, occurred_on, title, source_key, details')
        .eq('person_id', me!)
        .eq('source', 'corrida')
        .order('occurred_on', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throw new Error(error.message)
      return ((data ?? []) as RunEntry[]).filter((r) => isRunDetails(r.details))
    },
  })
}

/** Grava as corridas. As que já estavam (mesmo horário de início) são ignoradas pelo banco. */
export function useSaveRuns() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (runs: ParsedRun[]): Promise<{ added: number; repeated: number }> => {
      const rows = runs.map((r) => ({
        kind: 'treino',
        occurred_on: r.occurred_on,
        title: r.title,
        details: r.details,
        source: 'corrida',
        source_key: r.source_key,
      }))
      const { data, error } = await supabase
        .from('history_entries')
        .upsert(rows, { onConflict: 'person_id,source,source_key', ignoreDuplicates: true })
        .select('id')
      if (error) {
        const swim = runs.some((r) => r.details.sport === 'natacao')
        throw new Error(
          unavailable(error.message)
            ? 'A corrida ainda não foi ativada no banco de dados (falta rodar a migration 20261128000004_corrida.sql).'
            : swim && /corrida_formato/.test(error.message)
              ? 'A natação ainda não foi ativada no banco de dados (falta rodar a migration 20261129000001_natacao_e_bike.sql).'
              : `Não deu para salvar. Tente de novo. (${error.message})`,
        )
      }
      const added = data?.length ?? 0
      return { added, repeated: runs.length - added }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['evolution'] }),
  })
}

/** O banco ainda não tem a coluna sport (falta a migration de natação e bike)? */
function noSportColumn(message: string): boolean {
  return /sport/i.test(message) && /column|schema cache|does not exist|could not find/i.test(message)
}

export interface SportPlanState {
  plan: SportPlan | null
  /** O esporte existe no banco. */
  available: boolean
  /** Banco sem a coluna sport: só há o plano de corrida, um por pessoa. */
  legacy: boolean
}

/** Plano de um esporte. null = ainda não criou. */
export function useRunPlan(sport: PlanSport) {
  const me = useMe()
  return useQuery({
    queryKey: ['running_plan', me, sport],
    enabled: Boolean(me),
    queryFn: async (): Promise<SportPlanState> => {
      const { data, error } = await supabase
        .from('running_plans')
        .select('goal, days_per_week, level, starts_on')
        .eq('person_id', me!)
        .eq('sport', sport)
        .maybeSingle()
      if (!error) return { plan: (data as SportPlan | null) ?? null, available: true, legacy: false }
      if (noSportColumn(error.message)) {
        if (sport !== 'corrida') return { plan: null, available: false, legacy: true }
        const old = await supabase
          .from('running_plans')
          .select('goal, days_per_week, level, starts_on')
          .eq('person_id', me!)
          .maybeSingle()
        if (old.error) throw new Error(old.error.message)
        return { plan: (old.data as SportPlan | null) ?? null, available: true, legacy: true }
      }
      if (unavailable(error.message)) return { plan: null, available: false, legacy: false }
      throw new Error(error.message)
    },
  })
}

export function useSaveRunPlan(sport: PlanSport) {
  const me = useMe()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ plan, exists, legacy }: { plan: SportPlan; exists: boolean; legacy: boolean }) => {
      const row = { goal: plan.goal, days_per_week: plan.days_per_week, level: plan.level, starts_on: plan.starts_on }
      let query
      if (exists) {
        query = supabase.from('running_plans').update(row).eq('person_id', me!)
        if (!legacy) query = query.eq('sport', sport)
      } else {
        const insertRow: Record<string, unknown> = legacy ? row : { ...row, sport }
        query = supabase.from('running_plans').insert(insertRow)
      }
      const { error } = await query
      if (error) throw new Error(`Não deu para salvar o plano. (${error.message})`)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['running_plan', me, sport] }),
  })
}

export function useDeleteRunPlan(sport: PlanSport) {
  const me = useMe()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ legacy }: { legacy: boolean }) => {
      let query = supabase.from('running_plans').delete().eq('person_id', me!)
      if (!legacy) query = query.eq('sport', sport)
      const { error } = await query
      if (error) throw new Error(error.message)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['running_plan', me, sport] }),
  })
}

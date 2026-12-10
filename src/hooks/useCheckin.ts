// Conversa com a assistente: a pessoa conversa pela Edge Function "conversa-ia"
// e decide para quem enviar o resumo; o profissional lê os resumos recebidos.
// Quem garante quem vê o quê é o banco (RLS).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import type { AiCheckin, AiCheckinMessage, AiCheckinReport, ProfileBrief } from '../lib/database.types'
import { supabase } from '../lib/supabase'

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

function useUserId(): string {
  const { session } = useAuth()
  if (!session) throw new Error('Usuário não autenticado')
  return session.user.id
}

const ERRORS: Record<string, string> = {
  limite_do_dia: 'Você já abriu várias conversas hoje. Tente de novo amanhã.',
  limite_da_conversa: 'Esta conversa chegou ao limite de mensagens. Toque em "Concluir conversa".',
  conversa_concluida: 'Esta conversa já foi concluída.',
  conversa_vazia: 'Conte um pouco do que está acontecendo antes de concluir.',
  conversa_nao_encontrada: 'Não encontramos esta conversa.',
  so_pessoa: 'A assistente conversa só com quem registra a rotina.',
}

/** Chama a Edge Function e transforma o motivo do erro numa frase para a tela. */
async function callAssistant<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('conversa-ia', { body })
  if (error) {
    let reason = ''
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) reason = ((await ctx.json()) as { error?: string }).error ?? ''
    } catch {
      /* segue com a mensagem genérica */
    }
    throw new Error(ERRORS[reason] ?? 'A assistente não respondeu agora. Tente de novo em instantes.')
  }
  return data as T
}

// ------------------------------------------------------------------ pessoa

/** Data do registro diário mais recente (null = nunca registrou). */
export function useLastLogDate() {
  const userId = useUserId()
  return useQuery({
    queryKey: ['daily_logs', userId, 'last'],
    queryFn: async () => {
      const row = unwrap<{ log_date: string } | null>(
        await supabase
          .from('daily_logs')
          .select('log_date')
          .eq('user_id', userId)
          .order('log_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
      )
      return row?.log_date ?? null
    },
  })
}

/** Conversa mais recente da pessoa. Se a tabela ainda não existir, devolve null. */
export function useLatestCheckin() {
  const userId = useUserId()
  return useQuery({
    queryKey: ['ai_checkins', userId, 'latest'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_checkins')
        .select('*')
        .eq('person_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      // Banco sem a migration da conversa: o convite simplesmente não aparece.
      if (error) return { available: false as const, checkin: null }
      return { available: true as const, checkin: data as AiCheckin | null }
    },
  })
}

export interface CheckinThread {
  checkin: AiCheckin
  messages: AiCheckinMessage[]
  /** profissionais para quem a pessoa já enviou o resumo */
  reports: AiCheckinReport[]
}

/** Uma conversa com as mensagens e os envios. null = não existe (ou não é desta pessoa). */
export function useCheckin(id: string | undefined) {
  const userId = useUserId()
  return useQuery({
    queryKey: ['ai_checkin', userId, id],
    enabled: Boolean(id),
    queryFn: async (): Promise<CheckinThread | null> => {
      const checkin = unwrap<AiCheckin | null>(
        await supabase.from('ai_checkins').select('*').eq('id', id!).eq('person_id', userId).maybeSingle(),
      )
      if (!checkin) return null
      const [messages, reports] = await Promise.all([
        supabase.from('ai_checkin_messages').select('id, role, body, created_at').eq('checkin_id', id!).order('created_at'),
        supabase.from('ai_checkin_reports').select('*').eq('checkin_id', id!),
      ])
      return {
        checkin,
        messages: unwrap<AiCheckinMessage[]>(messages),
        reports: unwrap<AiCheckinReport[]>(reports),
      }
    },
  })
}

/** Abre (ou retoma) a conversa. Devolve o id para a tela navegar até ela. */
export function useOpenCheckin() {
  const userId = useUserId()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const r = await callAssistant<{ checkin: AiCheckin; messages: AiCheckinMessage[] }>({ action: 'abrir' })
      return r.checkin.id
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai_checkins', userId] }),
  })
}

export function useReplyCheckin(id: string) {
  const userId = useUserId()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (text: string) =>
      callAssistant<{ messages: AiCheckinMessage[]; urgent: boolean }>({ action: 'responder', checkinId: id, text }),
    onSuccess: (r) => {
      qc.setQueryData<CheckinThread | null>(['ai_checkin', userId, id], (old) =>
        old ? { ...old, messages: r.messages, checkin: { ...old.checkin, urgent: r.urgent } } : old,
      )
    },
  })
}

export function useFinishCheckin(id: string) {
  const userId = useUserId()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => callAssistant<{ checkin: AiCheckin }>({ action: 'concluir', checkinId: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai_checkin', userId, id] })
      qc.invalidateQueries({ queryKey: ['ai_checkins', userId] })
    },
  })
}

/** Envia o resumo (já revisado pela pessoa) para os profissionais escolhidos. */
export function useSendCheckinReport(id: string) {
  const userId = useUserId()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (professionalIds: string[]) =>
      unwrap(
        await supabase
          .from('ai_checkin_reports')
          .insert(professionalIds.map((professional_id) => ({ checkin_id: id, professional_id }))),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai_checkin', userId, id] }),
  })
}

export function useDeleteCheckin() {
  const userId = useUserId()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('ai_checkins').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai_checkins', userId] }),
  })
}

// ------------------------------------------------------------ profissional

export type ReceivedReport = AiCheckinReport & {
  ai_checkins: AiCheckin & { profiles: ProfileBrief }
}

/**
 * Resumos de conversa que as pessoas enviaram para o profissional (de quem
 * ainda compartilha). Vazio se o banco ainda não tiver a migration.
 */
export function useReceivedReports(personId?: string) {
  const { session } = useAuth()
  const proId = session?.user.id
  return useQuery({
    queryKey: ['ai_checkin_reports', proId, personId ?? 'todos'],
    enabled: Boolean(proId),
    queryFn: async (): Promise<ReceivedReport[]> => {
      let q = supabase
        .from('ai_checkin_reports')
        .select('*, ai_checkins!inner(*, profiles(full_name, avatar_seed, avatar_path))')
        .eq('professional_id', proId!)
        .order('sent_at', { ascending: false })
        .limit(50)
      if (personId) q = q.eq('ai_checkins.person_id', personId)
      const { data, error } = await q
      if (error) return []
      return (data ?? []) as ReceivedReport[]
    },
  })
}

export function useMarkReportRead() {
  const { session } = useAuth()
  const proId = session?.user.id
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (checkinId: string) =>
      unwrap(
        await supabase
          .from('ai_checkin_reports')
          .update({ read_at: new Date().toISOString() })
          .eq('checkin_id', checkinId)
          .eq('professional_id', proId!),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai_checkin_reports', proId] }),
  })
}

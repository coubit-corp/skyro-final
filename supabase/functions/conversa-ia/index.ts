// Supabase Edge Function: conversa da pessoa com a assistente da Skyro (Claude).
//
// Ações (POST, corpo JSON):
//   { action: 'abrir' }                           → devolve a conversa aberta ou cria uma nova
//   { action: 'responder', checkinId, text }      → grava a mensagem da pessoa e a resposta da assistente
//   { action: 'concluir', checkinId }             → escreve o resumo para os profissionais e fecha a conversa
//
// Segurança:
// - A chave da Anthropic fica só aqui (secret ANTHROPIC_API_KEY), nunca no celular.
// - Quem chamou é identificado pelo token dele; só a própria pessoa mexe na conversa dela.
// - As gravações usam a chave de serviço (as tabelas não aceitam escrita pelo app),
//   para ninguém gravar mensagem "da assistente" ou um resumo falso pelo app.
// - Vai para a IA só o primeiro nome, os dias sem registro, as áreas da equipe e a conversa.
// - Fala em risco à própria vida: resposta fixa com 192 e CVV 188, sem passar pela IA.
//
// Sem chave configurada (ou se a IA falhar), a conversa segue por um roteiro fixo
// e o resumo é montado com as respostas da pessoa.

import Anthropic from 'npm:@anthropic-ai/sdk@1.8.0'
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import {
  buildChatMessages,
  buildSummaryMessage,
  CHAT_SYSTEM_PROMPT,
  cleanReply,
  crisisDetected,
  CRISIS_MESSAGE,
  daysBetween,
  MAX_CHECKINS_PER_DAY,
  MAX_USER_TURNS,
  MODEL,
  openingMessage,
  parseRequestBody,
  parseSummary,
  scriptedReply,
  scriptedSummary,
  specialtyLabel,
  SUMMARY_SCHEMA,
  SUMMARY_SYSTEM_PROMPT,
  type ChatMessage,
  type CheckinSummary,
  type ConversationContext,
} from './prompt.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

/** "Hoje" no horário de Brasília, igual ao app e aos seeds. */
function todayInBrazil(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

const CHECKIN_COLUMNS =
  'id, person_id, reason, days_without_log, status, summary, problems, helps, urgent, summary_source, created_at, finished_at'

type Admin = ReturnType<typeof createClient>

interface CheckinRow {
  id: string
  person_id: string
  reason: 'sem_registro' | 'pessoa'
  days_without_log: number | null
  status: 'aberta' | 'concluida'
  urgent: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { error: 'metodo_nao_permitido' })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json(401, { error: 'nao_autenticado' })

  let body
  try {
    body = parseRequestBody(await req.json())
  } catch (e) {
    return json(400, { error: 'pedido_invalido', message: (e as Error).message })
  }

  const url = Deno.env.get('SUPABASE_URL')!
  // Cliente agindo como quem chamou: só para saber quem é.
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userError } = await asUser.auth.getUser()
  if (userError || !userData.user) return json(401, { error: 'nao_autenticado' })
  const personId = userData.user.id

  // Cliente com a chave de serviço: lê e grava sempre filtrando pela pessoa.
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const { data: profile } = await admin.from('profiles').select('full_name, role').eq('id', personId).maybeSingle()
  if (!profile || profile.role !== 'person') return json(403, { error: 'so_pessoa' })
  const firstName = (profile.full_name as string).split(' ')[0] || 'você'

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  const anthropic = apiKey ? new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 }) : null

  try {
    if (body.action === 'abrir') return await open(admin, personId, firstName)

    const { data: checkin } = await admin
      .from('ai_checkins')
      .select(CHECKIN_COLUMNS)
      .eq('id', body.checkinId)
      .eq('person_id', personId)
      .maybeSingle()
    if (!checkin) return json(404, { error: 'conversa_nao_encontrada' })
    if ((checkin as CheckinRow).status !== 'aberta') return json(409, { error: 'conversa_concluida' })

    const ctx = await context(admin, personId, firstName, checkin as CheckinRow)
    const history = await messages(admin, body.checkinId)

    if (body.action === 'responder') return await reply(admin, anthropic, checkin as CheckinRow, ctx, history, body.text)
    return await finish(admin, anthropic, checkin as CheckinRow, ctx, history)
  } catch (e) {
    console.error('conversa-ia', e)
    return json(500, { error: 'erro_interno' })
  }
})

/** Conversa aberta da pessoa ou uma nova, já com a mensagem de abertura. */
async function open(admin: Admin, personId: string, firstName: string): Promise<Response> {
  const { data: existing } = await admin
    .from('ai_checkins')
    .select(CHECKIN_COLUMNS)
    .eq('person_id', personId)
    .eq('status', 'aberta')
    .maybeSingle()
  if (existing) return json(200, { checkin: existing, messages: await messages(admin, existing.id as string) })

  const today = todayInBrazil()
  const { count } = await admin
    .from('ai_checkins')
    .select('id', { count: 'exact', head: true })
    .eq('person_id', personId)
    .gte('created_at', `${today}T00:00:00-03:00`)
  if ((count ?? 0) >= MAX_CHECKINS_PER_DAY) return json(429, { error: 'limite_do_dia' })

  const { data: last } = await admin
    .from('daily_logs')
    .select('log_date')
    .eq('user_id', personId)
    .order('log_date', { ascending: false })
    .limit(1)
    .maybeSingle()
  const days = last ? Math.max(0, daysBetween(last.log_date as string, today)) : null
  const reason = days != null && days >= 2 ? 'sem_registro' : 'pessoa'

  const { data: created, error } = await admin
    .from('ai_checkins')
    .insert({ person_id: personId, reason, days_without_log: days })
    .select(CHECKIN_COLUMNS)
    .single()
  if (error) {
    // Dois "abrir" ao mesmo tempo: o segundo bate no índice de "uma aberta por pessoa".
    const { data: again } = await admin
      .from('ai_checkins')
      .select(CHECKIN_COLUMNS)
      .eq('person_id', personId)
      .eq('status', 'aberta')
      .maybeSingle()
    if (again) return json(200, { checkin: again, messages: await messages(admin, again.id as string) })
    throw error
  }

  await admin
    .from('ai_checkin_messages')
    .insert({ checkin_id: created.id, role: 'assistant', body: openingMessage({ firstName, daysWithoutLog: days, reason }) })
  return json(200, { checkin: created, messages: await messages(admin, created.id as string) })
}

async function messages(admin: Admin, checkinId: string) {
  const { data, error } = await admin
    .from('ai_checkin_messages')
    .select('id, role, body, created_at')
    .eq('checkin_id', checkinId)
    .order('created_at')
  if (error) throw error
  return data ?? []
}

async function context(admin: Admin, personId: string, firstName: string, c: CheckinRow): Promise<ConversationContext> {
  const { data: shares } = await admin
    .from('shares')
    .select('professionals(specialty)')
    .eq('person_id', personId)
    .is('revoked_at', null)
  const team = [
    ...new Set(
      (shares ?? []).flatMap((s) => {
        const p = s.professionals as unknown as { specialty: string } | null
        return p ? [specialtyLabel(p.specialty)] : []
      }),
    ),
  ]
  return { firstName, daysWithoutLog: c.days_without_log, reason: c.reason, team }
}

async function reply(
  admin: Admin,
  anthropic: Anthropic | null,
  checkin: CheckinRow,
  ctx: ConversationContext,
  history: { role: string; body: string }[],
  text: string,
): Promise<Response> {
  const userTurns = history.filter((m) => m.role === 'user').length + 1
  if (userTurns > MAX_USER_TURNS) return json(409, { error: 'limite_da_conversa' })

  const { error } = await admin.from('ai_checkin_messages').insert({ checkin_id: checkin.id, role: 'user', body: text })
  if (error) throw error

  const crisis = crisisDetected(text)
  if (crisis) await admin.from('ai_checkins').update({ urgent: true }).eq('id', checkin.id)

  let answer: string
  let source: 'ia' | 'roteiro' | 'seguranca'
  if (crisis) {
    answer = CRISIS_MESSAGE
    source = 'seguranca'
  } else {
    const full = [...history, { role: 'user', body: text }] as ChatMessage[]
    const ai = anthropic ? await chatWithAi(anthropic, ctx, full) : null
    answer = ai ?? scriptedReply(userTurns)
    source = ai ? 'ia' : 'roteiro'
  }
  if (userTurns === MAX_USER_TURNS && !crisis) {
    answer += ' Esta conversa chegou ao limite de mensagens: toque em "Concluir conversa" para revisar o resumo.'
  }

  const { error: e2 } = await admin.from('ai_checkin_messages').insert({ checkin_id: checkin.id, role: 'assistant', body: answer })
  if (e2) throw e2
  return json(200, { source, urgent: crisis || checkin.urgent, messages: await messages(admin, checkin.id) })
}

/** Resposta da IA na conversa; null se não der (a conversa segue pelo roteiro). */
async function chatWithAi(anthropic: Anthropic, ctx: ConversationContext, history: ChatMessage[]): Promise<string | null> {
  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: CHAT_SYSTEM_PROMPT,
      messages: buildChatMessages(ctx, history),
      // Conversa curta e acolhedora: esforço baixo responde rápido.
      output_config: { effort: 'low' },
      // Se o modelo recusar o pedido, a própria API tenta de novo no modelo recomendado.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    if (response.stop_reason === 'refusal') return null
    return cleanReply(response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join(''))
  } catch (e) {
    console.error('conversa-ia: IA falhou na resposta', e instanceof Anthropic.APIError ? e.status : e)
    return null
  }
}

async function finish(
  admin: Admin,
  anthropic: Anthropic | null,
  checkin: CheckinRow,
  ctx: ConversationContext,
  history: { role: string; body: string }[],
): Promise<Response> {
  if (!history.some((m) => m.role === 'user')) return json(409, { error: 'conversa_vazia' })

  const chat = history as ChatMessage[]
  const ai = anthropic ? await summarizeWithAi(anthropic, ctx, chat) : null
  const result: CheckinSummary = ai ?? scriptedSummary(ctx, chat, checkin.urgent)
  // A regra fixa de risco vale mesmo se a IA não marcar como urgente.
  const urgent = result.urgent || checkin.urgent

  const { data, error } = await admin
    .from('ai_checkins')
    .update({
      status: 'concluida',
      summary: result.summary,
      problems: result.problems,
      helps: result.helps,
      urgent,
      summary_source: ai ? 'ia' : 'roteiro',
      finished_at: new Date().toISOString(),
    })
    .eq('id', checkin.id)
    .eq('status', 'aberta')
    .select(CHECKIN_COLUMNS)
    .maybeSingle()
  if (error) throw error
  if (!data) return json(409, { error: 'conversa_concluida' })
  return json(200, { checkin: data })
}

/** Resumo estruturado pela IA; null se não der (o app usa o resumo pelo roteiro). */
async function summarizeWithAi(anthropic: Anthropic, ctx: ConversationContext, history: ChatMessage[]): Promise<CheckinSummary | null> {
  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SUMMARY_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildSummaryMessage(ctx, history) }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SUMMARY_SCHEMA } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    if (response.stop_reason === 'refusal') return null
    return parseSummary(response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join(''))
  } catch (e) {
    console.error('conversa-ia: IA falhou no resumo', e instanceof Anthropic.APIError ? e.status : e)
    return null
  }
}

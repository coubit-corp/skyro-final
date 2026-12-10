// Supabase Edge Function: a própria pessoa exclui a conta dela (exigência da App Store e do Google Play).
//
// POST com o token de quem está logado e o corpo { "confirmacao": "EXCLUIR" }.
// Apaga as fotos e vídeos da pessoa no Storage e depois o usuário do Auth.
// Todas as tabelas apontam para profiles com "on delete cascade", então registros,
// planos, mensagens, compartilhamentos, posts e conversas somem junto.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/** Pastas de cada pessoa nos buckets: o primeiro nível do caminho é o id dela. */
const BUCKETS = ['avatars', 'portfolio', 'community', 'meal-photos']

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { error: 'metodo_nao_permitido' })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json(401, { error: 'nao_autenticado' })

  let body: { confirmacao?: unknown } = {}
  try {
    body = await req.json()
  } catch {
    // corpo vazio cai na checagem abaixo
  }
  if (body.confirmacao !== 'EXCLUIR') return json(400, { error: 'confirmacao_invalida' })

  const url = Deno.env.get('SUPABASE_URL')!
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userError } = await asUser.auth.getUser()
  if (userError || !userData.user) return json(401, { error: 'nao_autenticado' })
  const userId = userData.user.id

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  try {
    for (const bucket of BUCKETS) await removeFolder(admin, bucket, userId)
    const { error } = await admin.auth.admin.deleteUser(userId)
    if (error) throw error
    return json(200, { ok: true })
  } catch (e) {
    console.error('excluir-conta', e)
    return json(500, { error: 'erro_interno' })
  }
})

/** Apaga tudo dentro de "<bucket>/<userId>/", inclusive subpastas. */
async function removeFolder(admin: ReturnType<typeof createClient>, bucket: string, prefix: string): Promise<void> {
  const storage = admin.storage.from(bucket)
  for (;;) {
    const { data, error } = await storage.list(prefix, { limit: 1000 })
    if (error) {
      // Bucket que não existe neste projeto: nada para apagar
      if (/not found/i.test(error.message)) return
      throw error
    }
    if (!data?.length) return
    const files: string[] = []
    for (const item of data) {
      const path = `${prefix}/${item.name}`
      // Pastas vêm sem id
      if (item.id == null) await removeFolder(admin, bucket, path)
      else files.push(path)
    }
    if (files.length) {
      const { error: e2 } = await storage.remove(files)
      if (e2) throw e2
    }
    if (data.length < 1000 && files.length === data.length) return
    if (!files.length) return
  }
}

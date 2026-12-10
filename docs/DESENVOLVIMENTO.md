# Desenvolvimento

Guia técnico para quem vai mexer no código: como rodar, preparar o Supabase, ligar a IA e publicar.

## Stack

- **Frontend:** React 19 + TypeScript + Vite, Tailwind CSS v4, React Router e React Query
- **Banco, login e regras de acesso:** Supabase (Postgres + Auth + Row Level Security)
- **App:** web responsivo e instalável (PWA), pensado primeiro para o celular
- **Mapa:** OpenStreetMap + Leaflet. Busca de endereço pelo Nominatim, só ao tocar em "Buscar"
- **IA:** resumo semanal escrito por um modelo de linguagem (via API) numa Supabase Edge Function (Deno)
- **Testes:** Vitest (lógica) e SQL contra um Postgres local (regras de acesso)

## Como rodar

Pré-requisito: Node.js 22.12 ou mais novo (versões 23 e 25 não são suportadas pelo Vitest).

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie o `.env` a partir do modelo e preencha com a URL e a **publishable key** do Supabase (Project Settings → API). Nunca coloque a secret key aqui:

   ```bash
   cp .env.example .env
   ```

   No Windows (PowerShell): `Copy-Item .env.example .env`. O arquivo precisa ficar na pasta do projeto, ao lado do `package.json`, e se chamar exatamente `.env`.

3. No **SQL Editor** do Supabase, rode **em ordem**, um arquivo por vez (New query → colar → Run):
   1. as migrations de `supabase/migrations/`, na ordem do nome do arquivo
   2. **só em projeto de teste:** os seeds de `supabase/seed/`, de `01_contas_demo.sql` até `12_conversa_demo.sql`, na ordem do nome do arquivo. Eles criam contas e dados fictícios. **Nunca rode os seeds no projeto de produção**; se já rodou, apague tudo com `supabase/limpar_demo.sql`.

   Rode cada migration uma vez só: rodar de novo dá erro "already exists" (só a `20261118000002_mensagens.sql` pode ser repetida). Se uma parar no meio, o banco fica pela metade; em projeto de teste, o mais simples é recriar o projeto ou apagar as tabelas e começar de novo. Em teste, os seeds podem ser rodados de novo quando os dados ficarem bagunçados: eles apagam e recriam tudo com as datas de hoje.

4. Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email** (para criar contas de teste sem clicar no link do e-mail). Em **Authentication → URL Configuration**, coloque `http://localhost:5173` em **Site URL**.

5. Suba o app e abra http://localhost:5173:

   ```bash
   npm run dev
   ```

### Contas de teste (só em projeto de teste)

O app não tem mais botões de demonstração. Com os seeds rodados, entre digitando o e-mail e a senha `skyro-demo-2026` na aba **Entrar**:

| Conta | E-mail |
|---|---|
| Cliente (Lucas Martins) | `demo.pessoa@skyro.app` |
| Profissional (Ana Lima, nutricionista) | `demo.nutri@skyro.app` |
| Equipe Skyro (aprova registros; só mexe em perfis demo) | `demo.equipe@skyro.app` |

### Ligar o resumo por IA (opcional)

Sem isto o app funciona igual: a ficha do paciente mostra o resumo **montado por regras**. Com isto, o resumo passa a ser **escrito por um modelo de linguagem**. A chave fica guardada no Supabase e nunca vai para o navegador.

1. Crie uma chave de API no console do provedor do modelo (a função usa a API da Anthropic).
2. No painel do Supabase: **Edge Functions → Secrets** → adicione `ANTHROPIC_API_KEY` com a chave.
3. Instale a [Supabase CLI](https://supabase.com/docs/guides/cli), entre na conta e publique a função:

   ```bash
   supabase login
   ```

   ```bash
   supabase link --project-ref <ref-do-seu-projeto>
   ```

   ```bash
   supabase functions deploy resumo-semanal
   ```

   ```bash
   supabase functions deploy conversa-ia
   ```

   ```bash
   supabase functions deploy excluir-conta
   ```

A função `excluir-conta` apaga a conta pelo app (Configurações → Conta → Excluir minha conta), exigência das lojas. A função `conversa-ia` (a assistente que conversa com a pessoa) precisa ser publicada mesmo sem chave: sem `ANTHROPIC_API_KEY`, ela conversa por um roteiro fixo de perguntas e monta o resumo com as respostas. Ela usa a chave de serviço do Supabase (`SUPABASE_SERVICE_ROLE_KEY`), que o Supabase já entrega às Edge Functions; não é preciso cadastrar.

Pronto: ao abrir um paciente, o selo do resumo muda de **Automático** para **Escrito por IA**. O resumo é guardado e só é gerado de novo quando há registro novo ou o dia vira. Cada resumo novo é uma chamada paga à API; para desligar, apague o secret e o app volta para o resumo por regras.

### Publicar na Vercel

1. Em vercel.com, importe o repositório (**Add New → Project**). O `vercel.json` já define build, saída e as regras de rotas; o preset é **Vite**.
2. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (as mesmas do `.env`). Só a publishable key.
3. Em **Settings → Deployment Protection**, desligue a proteção se o link precisa abrir para qualquer pessoa.
4. No Supabase, em **Authentication → URL Configuration**, coloque o link da Vercel em **Site URL** e `https://seu-link.vercel.app/**` em **Redirect URLs**. Sem isso, links de confirmação e de recuperação de senha apontam para o lugar errado.
5. Confira o que foi publicado (deve terminar com **Tudo certo.**):

   ```bash
   npm run smoke -- https://seu-link.vercel.app
   ```

Com o repositório ligado à Vercel, cada merge na `main` publica sozinho.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com recarga automática |
| `npm run build` | Checa os tipos e gera a versão de produção em `dist/` |
| `npm run preview` | Serve a versão de produção localmente |
| `npm run lint` | Procura problemas no código (oxlint) |
| `npm test` | Testes automáticos (alertas, strike, datas, resumo, formulário, avatar e prompt da IA) |
| `npm run smoke -- <link>` | Confere se o app publicado está no ar e configurado |

## Estrutura

```
src/
  auth/          sessão, perfil e proteção das rotas (por tipo de conta e perfil completo)
  components/    peças reutilizáveis (navegação, avatar, mapa, formulário…)
  hooks/         consultas ao Supabase (pessoa e profissional) e localização
  lib/           regras puras e testadas: alertas, resumo, strike, datas, formulário, endereço
  pages/
    pessoa/        telas do app da pessoa
    profissional/  telas do painel do profissional
    equipe/        área da equipe Skyro (aprovar ou recusar registros)
supabase/
  functions/     Edge Functions resumo-semanal (resumo por IA) e conversa-ia (assistente)
  migrations/    SQL do banco (tabelas + regras de acesso)
  seed/          dados fictícios, só para projeto de teste
  limpar_demo.sql  apaga as contas e os dados fictícios do banco
  tests/         testes das regras de acesso num Postgres local
docs/            especificação, pitch, análise de mercado, telas do app e guias
```

## Banco de dados

| Migration | O que cria |
|---|---|
| `20261113000001_schema_inicial.sql` | Tabelas `profiles`, `professionals`, `habits`, `habit_checks`, `daily_logs`, `shares`, `tips` e as regras de acesso |
| `20261114000001_resumos_ia.sql` | Cache dos resumos por IA (`ai_summaries`) |
| `20261114000002_cadastro_profissional.sql` | Edição do perfil pelo profissional, local obrigatório no presencial e perda do selo ao trocar o registro |
| `20261115000001_aprovacao_registros.sql` | Papel `admin` (equipe), aprovação e recusa do registro pela função `review_professional()`, histórico em `registry_reviews` e recusado fora da busca |
| `20261115000002_planos.sql` | "Meu plano": itens por especialidade (`plan_items`), recado (`plan_notes`), marcações (`plan_checks`) e dor do dia (`daily_logs.pain_level`) |
| `20261116000001_perfil.sql` | Configurações de perfil: `profiles.bio` e `avatar_path`, telefone privado (`private_contacts`), horários (`professionals.availability`) e o bucket `avatars` |
| `20261118000001_vitrine_profissional.sql` | Vitrine do profissional: formação, anos na área, ano de nascimento, experiências e redes sociais (`professionals`), galeria (`professional_media` e bucket `portfolio`) e avaliações (`professional_reviews`), com nota e total recalculados pelo banco |
| `20261118000002_mensagens.sql` | Mensagens entre a pessoa e o profissional (`messages`), só com compartilhamento ativo |
| `20261126000001_registro_refeicao.sql` | Nutrição: cada marcação do plano guarda se foi feita, substituída ou "não consegui" (`plan_checks.outcome`), com nota |
| `20261126000002_permissoes_api.sql` | Permissões da API (`anon` e `authenticated`) para projetos Supabase novos, que podem vir sem os GRANTs padrão |
| `20261127000001_comunidade.sql` | Comunidade: posts com tema e fotos, comentários, curtidas e denúncias |
| `20261127000002_desafios.sql` | Clubes e desafios semanais, com participantes e meta pessoal |
| `20261127000003_pedidos_ajuste.sql` | "A rotina mudou?": pedido de ajuste (`adjustment_requests`), proposta do profissional e decisão da pessoa |
| `20261127000004_ofertas.sql` | Compare: a oferta de acompanhamento de cada profissional (`professional_offers`) |
| `20261127000005_evolucao.sql` | Evolução: histórico que a pessoa traz de fora, como treinos do Hevy e marcos (`history_entries`) |
| `20261127000006_meus_treinos.sql` | Meus treinos: treinos montados pela pessoa (`workout_routines`) e registrados série a série |
| `20261128000001_equipe_do_paciente.sql` | Função `patient_teams()`: os outros profissionais que acompanham o mesmo paciente, para a fila do profissional |
| `20261128000002_treino_adaptado.sql` | Treino adaptado ao dia: opções liberadas pelo personal (`plan_adaptations`) e a versão feita em cada dia |
| `20261128000003_nutricao_detalhada.sql` | Nutrição: macros opcionais, substituições sugeridas e foto da refeição |
| `20261128000004_corrida.sql` | Corridas importadas (GPX ou TCX) ou registradas à mão, e plano progressivo de corrida (`running_plans`) |
| `20261129000001_natacao_e_bike.sql` | Natação e bike como atividades, e um plano progressivo por esporte |
| `20261129000002_hyrox.sql` | Hyrox como atividade e como plano progressivo (completar a primeira prova ou baixar o tempo) |
| `20261210000001_conversa_ia.sql` | Conversa com a assistente: conversas (`ai_checkins`), mensagens (`ai_checkin_messages`, só a pessoa lê) e os envios do resumo aos profissionais (`ai_checkin_reports`) |

Regra central, garantida pelo banco (RLS) e não só pela tela: **o profissional só lê a rotina de quem compartilhou com ele, e perde o acesso na hora em que a pessoa revoga.**

## Segurança

- Só a **publishable key** vai para o navegador. A secret key do Supabase e a chave da API de IA nunca entram no código nem no repositório.
- O `.env` está no `.gitignore`.
- Selo de verificado, nota e marcação de demo não podem ser alterados pelo próprio usuário (permissões por coluna).
- **Telefone:** fica em `private_contacts`, que só o dono lê e escreve.
- **Fotos:** bucket `avatars`. Cada conta só envia e apaga na própria pasta, e o perfil só aponta para um arquivo dessa pasta. Contas demo não enviam foto nem guardam telefone.
- **Galeria do profissional:** bucket `portfolio` (fotos reduzidas no aparelho e vídeos de até 50 MB). Mesma regra da pasta própria; no máximo 12 itens. Vídeos do YouTube, Google Drive e Vimeo guardam só o código do vídeo, e o app monta o endereço do player oficial.
- **Redes sociais:** o banco só aceita links `https` do próprio site de cada rede (Instagram, Facebook, TikTok, YouTube, LinkedIn) e `https` para o site. Contas demo não colocam links.
- **Avaliações:** só avalia quem já compartilhou a rotina com o profissional (mesmo que tenha parado), uma por pessoa. A avaliação mostra só o primeiro nome e a inicial do sobrenome, gravados pelo banco. Psicólogos não recebem avaliações públicas (regras do CFP). Conta demo só avalia profissional demo.
- **Mensagens:** só conversa quem tem compartilhamento ativo. Quando a pessoa para de compartilhar, o profissional perde o acesso à conversa (inclusive ao histórico) e ninguém manda mensagem nova; a pessoa continua lendo o próprio histórico. Ninguém edita nem apaga mensagens, e só quem recebeu marca como lida. Contas demo só conversam com contas demo. Sem tempo real: a conversa aberta é buscada de novo a cada 8 s.
- **Conversa com a assistente:** só a Edge Function `conversa-ia` grava conversas, mensagens e resumos (com a chave de serviço); pelo app ninguém escreve mensagem "da assistente" nem muda um resumo. As mensagens são só da pessoa. O resumo só chega a um profissional que a pessoa escolheu e que tem compartilhamento ativo; ao revogar, ele deixa de ver. A pessoa pode apagar a conversa, e o resumo some para todos. No máximo uma conversa aberta por pessoa, 5 conversas novas por dia e 12 mensagens por conversa.
- **Equipe (admin):** o papel só é dado por SQL; o cadastro pelo app nunca cria admin. O selo só muda pela função `review_professional()`, que confere o papel de quem chama. A conta demo da equipe só decide sobre perfis demo.

## Como a IA entra

- **Quem está em "Atenção" é decidido por regras fixas** (`src/lib/alerts.ts`), nunca pela IA.
- **No resumo da semana, a IA só escreve o texto para o profissional**: não diagnostica e não prescreve (`supabase/functions/resumo-semanal/prompt.ts`).
- **A assistente conversa com a pessoa só quando ela aceita** o convite do Início (2 dias ou mais sem registro, regra em `src/lib/checkin.ts`). Ela acolhe, dá dicas gerais e, no fim, escreve o resumo; a pessoa revisa e escolhe para quem enviar (`supabase/functions/conversa-ia/prompt.ts`). Fala de risco à própria vida tem resposta fixa com SAMU (192) e CVV (188), sem passar pela IA, e marca o resumo como urgente.
- **PDF do resumo:** gerado no próprio aparelho, sem biblioteca externa (`src/lib/pdf.ts`).
- **O que vai para a IA:** no resumo da semana, só o primeiro nome e os números dos últimos 14 dias; na conversa, o primeiro nome, os dias sem registro, as áreas da equipe e o que a pessoa escreveu.
- **Cache:** o resumo só é refeito quando há registro novo ou o dia vira.
- **Reserva:** sem chave, ou se a IA falhar ou recusar, aparece o resumo por regras (`src/lib/weekSummary.ts`).

Como ligar: seção "Ligar o resumo por IA", acima.

## Testar as regras de acesso

Com um Postgres local (nunca no Supabase de verdade). Cada arquivo de `supabase/tests/` precisa rodar num banco recém-criado, porque o teste muda o papel da sessão e alguns mudam dados. Este loop faz isso: cria um banco novo por teste, aplica o stub, as migrations e os seeds, roda o teste e apaga o banco.

```bash
for t in supabase/tests/[0-9][0-9]_*.sql; do
  case "$t" in *00_stub*) continue;; esac
  db="skyro_teste_$(basename "$t" .sql)"
  dropdb --if-exists "$db"; createdb "$db"
  psql -q -v ON_ERROR_STOP=1 -d "$db" -f supabase/tests/00_stub_supabase.sql $(printf -- '-f %s ' supabase/migrations/*.sql) >/dev/null
  case "$t" in *01_rls*) ;; *) psql -q -v ON_ERROR_STOP=1 -d "$db" $(printf -- '-f %s ' supabase/seed/*.sql) >/dev/null ;; esac
  echo "== $t"; psql -d "$db" -f "$t"; dropdb "$db"
done
```

Como ler o resultado: as linhas marcadas com "deve FALHAR" precisam terminar em `ERROR` (é o banco recusando o que não pode). O `01_rls.sql` cria os próprios usuários e por isso roda só com o stub e as migrations, sem os seeds. Um erro de tabela ou coluna inexistente, ou de sintaxe, é teste quebrado.

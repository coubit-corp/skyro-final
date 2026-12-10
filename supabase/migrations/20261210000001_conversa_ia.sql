-- =============================================================================
-- Skyro · conversa com a assistente (IA) quando a pessoa some da rotina
--
--   ai_checkins           uma conversa entre a pessoa e a assistente, com o
--                         resumo que sai no fim (o que aconteceu, o que ajudaria)
--   ai_checkin_messages   as mensagens da conversa
--   ai_checkin_reports    para quais profissionais a pessoa ENVIOU o resumo
--
-- Fluxo: a pessoa fica 2 dias sem registrar → o Início convida para conversar →
-- a assistente pergunta o que houve e ajuda no que der → no fim, monta um
-- resumo → a pessoa REVISA e escolhe para quais profissionais enviar → o
-- profissional vê o resumo (e baixa em PDF) na fila de Hoje e na ficha.
--
-- Garantias feitas pelo banco (não só pela tela):
--   1. A conversa é só da pessoa. O profissional nunca lê as mensagens, só o
--      resumo, e só depois que a pessoa decide enviar para ele.
--   2. Só envia para quem tem compartilhamento ativo (e conta demo só envia
--      para conta demo, como no chat). Ao revogar, o profissional deixa de ver
--      os resumos na hora.
--   3. Mensagens e resumo são gravados só pela Edge Function "conversa-ia"
--      (com a chave de serviço): ninguém escreve mensagem "da assistente" pelo app.
--
-- Rodar no Supabase: SQL Editor → colar → Run (depois das migrations anteriores).
-- =============================================================================

create table public.ai_checkins (
  id                uuid primary key default gen_random_uuid(),
  person_id         uuid not null references public.profiles (id) on delete cascade,
  -- 'sem_registro': o app convidou porque a pessoa sumiu; 'pessoa': ela abriu sozinha
  reason            text not null check (reason in ('sem_registro', 'pessoa')),
  -- dias sem registro quando a conversa começou (nulo = nunca registrou)
  days_without_log  integer check (days_without_log >= 0),
  status            text not null default 'aberta' check (status in ('aberta', 'concluida')),
  -- Resumo para o profissional (preenchido ao concluir)
  summary           text check (length(summary) <= 1200),
  problems          text[] not null default '{}',
  helps             text[] not null default '{}',
  -- A pessoa falou de risco à própria vida ou à saúde: o resumo vai marcado como urgente
  urgent            boolean not null default false,
  -- 'ia' = escrito pela IA; 'roteiro' = montado pelas respostas (IA desligada ou falhou)
  summary_source    text check (summary_source in ('ia', 'roteiro')),
  created_at        timestamptz not null default now(),
  finished_at       timestamptz
);

comment on table public.ai_checkins is 'Conversa da pessoa com a assistente da Skyro e o resumo que ela pode enviar aos profissionais.';

create index ai_checkins_pessoa_idx on public.ai_checkins (person_id, created_at desc);
-- No máximo uma conversa aberta por pessoa.
create unique index ai_checkins_uma_aberta on public.ai_checkins (person_id) where status = 'aberta';

create table public.ai_checkin_messages (
  id          uuid primary key default gen_random_uuid(),
  checkin_id  uuid not null references public.ai_checkins (id) on delete cascade,
  role        text not null check (role in ('assistant', 'user')),
  body        text not null check (length(trim(body)) between 1 and 2000),
  created_at  timestamptz not null default now()
);

create index ai_checkin_messages_conversa_idx on public.ai_checkin_messages (checkin_id, created_at);

create table public.ai_checkin_reports (
  checkin_id       uuid not null references public.ai_checkins (id) on delete cascade,
  professional_id  uuid not null references public.professionals (id) on delete cascade,
  sent_at          timestamptz not null default now(),
  read_at          timestamptz,
  primary key (checkin_id, professional_id)
);

create index ai_checkin_reports_pro_idx on public.ai_checkin_reports (professional_id, sent_at desc);

-- Dono da conversa (security definer: evita que as regras de uma tabela
-- consultem as da outra em círculo).
create or replace function public.checkin_owner(p_checkin uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select person_id from public.ai_checkins where id = p_checkin;
$$;

create or replace function public.checkin_status(p_checkin uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select status from public.ai_checkins where id = p_checkin;
$$;

alter table public.ai_checkins enable row level security;
alter table public.ai_checkin_messages enable row level security;
alter table public.ai_checkin_reports enable row level security;

-- Conversa: a pessoa vê as dela; o profissional vê só a que recebeu, enquanto
-- a pessoa compartilha com ele.
create policy "ai_checkins: leitura" on public.ai_checkins
  for select to authenticated
  using (
    person_id = auth.uid()
    or (
      public.has_active_share(person_id)
      and exists (
        select 1 from public.ai_checkin_reports r
        where r.checkin_id = ai_checkins.id and r.professional_id = auth.uid()
      )
    )
  );

-- A pessoa pode apagar uma conversa dela (some também dos profissionais).
create policy "ai_checkins: pessoa apaga" on public.ai_checkins
  for delete to authenticated
  using (person_id = auth.uid());

-- Mensagens: só a própria pessoa.
create policy "ai_checkin_messages: leitura" on public.ai_checkin_messages
  for select to authenticated
  using (public.checkin_owner(checkin_id) = auth.uid());

-- Envios: a pessoa vê para quem mandou; o profissional, o que recebeu.
create policy "ai_checkin_reports: leitura" on public.ai_checkin_reports
  for select to authenticated
  using (
    public.checkin_owner(checkin_id) = auth.uid()
    or (professional_id = auth.uid() and public.has_active_share(public.checkin_owner(checkin_id)))
  );

-- Só a pessoa envia, só conversa concluída e só para quem tem compartilhamento
-- ativo (can_message também barra conta demo enviando para conta real).
create policy "ai_checkin_reports: pessoa envia" on public.ai_checkin_reports
  for insert to authenticated
  with check (
    public.checkin_owner(checkin_id) = auth.uid()
    and public.checkin_status(checkin_id) = 'concluida'
    and read_at is null
    and public.can_message(auth.uid(), professional_id)
  );

-- O profissional marca como lido (só a coluna read_at).
create policy "ai_checkin_reports: profissional marca como lido" on public.ai_checkin_reports
  for update to authenticated
  using (professional_id = auth.uid() and public.has_active_share(public.checkin_owner(checkin_id)))
  with check (professional_id = auth.uid());

revoke insert, update, delete on public.ai_checkins from authenticated, anon;
revoke insert, update, delete on public.ai_checkin_messages from authenticated, anon;
revoke insert, update, delete on public.ai_checkin_reports from authenticated, anon;
grant select on public.ai_checkins, public.ai_checkin_messages, public.ai_checkin_reports to authenticated;
grant delete on public.ai_checkins to authenticated;
grant insert (checkin_id, professional_id) on public.ai_checkin_reports to authenticated;
grant update (read_at) on public.ai_checkin_reports to authenticated;

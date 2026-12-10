-- Teste das regras de acesso da conversa com a assistente. Rodar num banco novo
-- com stub + migrations + seeds. As linhas "deve FALHAR" precisam dar ERROR.
-- Lucas (d...001) compartilha com Ana (d...002) e Pedro (c...003); não
-- compartilha com c...002. A paciente e...001 compartilha só com a Ana.
\set ON_ERROR_STOP 0

-- A Edge Function grava com a chave de serviço: aqui, como superusuário.
insert into ai_checkins (id, person_id, reason, days_without_log, status, summary, problems, helps, summary_source, finished_at)
values ('a1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'sem_registro', 2, 'concluida',
        'Lucas contou que a semana de provas apertou.', '{"Dormindo pouco"}', '{"Treinos curtos"}', 'ia', now());
insert into ai_checkins (id, person_id, reason, days_without_log)
values ('a1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'pessoa', 0);
insert into ai_checkin_messages (checkin_id, role, body) values
  ('a1000000-0000-4000-8000-000000000001', 'assistant', 'Oi, Lucas! Está tudo bem?'),
  ('a1000000-0000-4000-8000-000000000001', 'user', 'Semana de provas, dormi pouco.');

set role authenticated;

set request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000001';
\echo '-- Lucas le as proprias mensagens (esperado 2):'
select count(*) from ai_checkin_messages;
\echo '-- Lucas cria conversa direto pelo app (deve FALHAR):'
insert into ai_checkins (person_id, reason) values (auth.uid(), 'pessoa');
\echo '-- Lucas grava mensagem "da assistente" pelo app (deve FALHAR):'
insert into ai_checkin_messages (checkin_id, role, body) values ('a1000000-0000-4000-8000-000000000001', 'assistant', 'falsa');
\echo '-- Lucas muda o proprio resumo pelo app (deve FALHAR):'
update ai_checkins set summary = 'outro' where id = 'a1000000-0000-4000-8000-000000000001';
\echo '-- Lucas envia o resumo para a Ana e o Pedro (OK):'
insert into ai_checkin_reports (checkin_id, professional_id) values
  ('a1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002'),
  ('a1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003');
\echo '-- Lucas envia para quem NAO acompanha ele (deve FALHAR):'
insert into ai_checkin_reports (checkin_id, professional_id) values ('a1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002');
\echo '-- Lucas envia conversa ainda aberta (deve FALHAR):'
insert into ai_checkin_reports (checkin_id, professional_id) values ('a1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002');

set request.jwt.claim.sub = 'e0000000-0000-4000-8000-000000000001';
\echo '-- Outra paciente envia a conversa do Lucas para a Ana (deve FALHAR):'
insert into ai_checkin_reports (checkin_id, professional_id) values ('a1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002');
\echo '-- Outra paciente le conversas do Lucas (esperado 0):'
select count(*) from ai_checkins where person_id = 'd0000000-0000-4000-8000-000000000001';

set request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000002';
\echo '-- Ana ve o resumo recebido (esperado 1):'
select count(*) from ai_checkins;
\echo '-- Ana NAO le as mensagens da conversa (esperado 0):'
select count(*) from ai_checkin_messages;
\echo '-- Ana ve so o envio dela (esperado 1):'
select count(*) from ai_checkin_reports;
\echo '-- Ana marca como lido (esperado UPDATE 1):'
update ai_checkin_reports set read_at = now() where checkin_id = 'a1000000-0000-4000-8000-000000000001';
\echo '-- Ana muda o resumo (deve FALHAR):'
update ai_checkins set summary = 'outro';

set request.jwt.claim.sub = 'c0000000-0000-4000-8000-000000000001';
\echo '-- Carlos acompanha o Lucas mas nao recebeu o resumo (esperado 0):'
select count(*) from ai_checkins;

set request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000001';
update shares set revoked_at = now() where person_id = auth.uid() and professional_id = 'd0000000-0000-4000-8000-000000000002';
set request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000002';
\echo '-- Lucas revogou: Ana nao ve mais o resumo nem o envio (esperado 0 e 0):'
select count(*) from ai_checkins;
select count(*) from ai_checkin_reports;

set request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000001';
\echo '-- Lucas apaga a conversa (esperado DELETE 1):'
delete from ai_checkins where id = 'a1000000-0000-4000-8000-000000000001';
set request.jwt.claim.sub = 'c0000000-0000-4000-8000-000000000003';
\echo '-- Pedro nao ve mais o resumo apagado (esperado 0):'
select count(*) from ai_checkins;

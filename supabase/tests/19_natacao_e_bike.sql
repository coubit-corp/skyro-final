-- Teste de natação e bike. Rodar num banco novo com stub + todas as migrations +
-- os seeds. Linhas "deve FALHAR" precisam dar ERROR.
\set ON_ERROR_STOP 0
insert into auth.users (id, raw_user_meta_data) values
  ('fb000000-0000-4000-8000-000000000001', '{"full_name":"Atleta","role":"person"}'),
  ('fb000000-0000-4000-8000-000000000002', '{"full_name":"Outra","role":"person"}'),
  ('fb000000-0000-4000-8000-000000000003', '{"full_name":"Paula Personal","role":"professional"}');
insert into professionals (id, specialty, modality) values ('fb000000-0000-4000-8000-000000000003', 'personal', 'online');
insert into shares (person_id, professional_id) values ('fb000000-0000-4000-8000-000000000001', 'fb000000-0000-4000-8000-000000000003');
set role authenticated;

\echo '== Atleta =='
set request.jwt.claim.sub = 'fb000000-0000-4000-8000-000000000001';
\echo '-- registra natacao de 1.500 m (OK):'
insert into history_entries (kind, occurred_on, title, details, source) values ('treino', current_date, 'Natação', '{"sport":"natacao","origin":"manual","distance_km":1.5,"duration_min":33}', 'corrida');
\echo '-- natacao de 25 km (deve FALHAR):'
insert into history_entries (kind, occurred_on, title, details, source) values ('treino', current_date, 'x', '{"sport":"natacao","origin":"manual","distance_km":25,"duration_min":600}', 'corrida');
\echo '-- plano de corrida sem informar o esporte vira corrida (OK):'
insert into running_plans (goal, days_per_week, level, starts_on) values ('5k', 3, 'iniciante', current_date);
\echo '-- plano de bike ao lado do de corrida (OK):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('pedal', '40k', 3, 'iniciante', current_date);
\echo '-- plano de natacao (OK):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('natacao', '1000m', 2, 'iniciante', current_date);
\echo '-- segundo plano de bike (deve FALHAR):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('pedal', '90k', 3, 'iniciante', current_date);
\echo '-- objetivo de corrida no plano de natacao (deve FALHAR):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('natacao', '5k', 3, 'iniciante', current_date + 1);
\echo '-- esporte desconhecido (deve FALHAR):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('remo', '5k', 3, 'iniciante', current_date);
\echo '-- objetivo de bike trocado por um de natacao (deve FALHAR):'
update running_plans set goal = '2000m' where sport = 'pedal';
\echo '-- troca o objetivo da bike (OK):'
update running_plans set goal = '90k' where sport = 'pedal';
\echo '-- troca o esporte de um plano (deve FALHAR):'
update running_plans set sport = 'pedal' where sport = 'natacao';
\echo '-- tem os tres planos (esperado 3):'
select count(*) from running_plans;
\echo '-- encerra so o de natacao (esperado DELETE 1):'
delete from running_plans where sport = 'natacao';

\echo '== Paula (personal) =='
set request.jwt.claim.sub = 'fb000000-0000-4000-8000-000000000003';
\echo '-- le os planos da paciente (esperado 2: corrida 5k e pedal 90k):'
select sport, goal from running_plans order by sport;
\echo '-- nao muda o plano (esperado UPDATE 0):'
update running_plans set goal = '40k' where sport = 'pedal';

\echo '== Outra pessoa =='
set request.jwt.claim.sub = 'fb000000-0000-4000-8000-000000000002';
\echo '-- nao ve os planos da atleta (esperado 0):'
select count(*) from running_plans;
reset role;

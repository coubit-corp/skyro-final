-- Teste do Hyrox. Rodar num banco novo com stub + todas as migrations +
-- os seeds. Linhas "deve FALHAR" precisam dar ERROR.
\set ON_ERROR_STOP 0
insert into auth.users (id, raw_user_meta_data) values
  ('fd000000-0000-4000-8000-000000000001', '{"full_name":"Atleta","role":"person"}');
set role authenticated;

\echo '== Atleta =='
set request.jwt.claim.sub = 'fd000000-0000-4000-8000-000000000001';
\echo '-- registra treino de Hyrox sem km de corrida (OK):'
insert into history_entries (kind, occurred_on, title, details, source) values ('treino', current_date, 'Hyrox', '{"sport":"hyrox","origin":"manual","distance_km":0,"duration_min":75}', 'corrida');
\echo '-- registra treino de Hyrox com 8 km de corrida (OK):'
insert into history_entries (kind, occurred_on, title, details, source) values ('treino', current_date, 'Simulado', '{"sport":"hyrox","origin":"manual","distance_km":8,"duration_min":95}', 'corrida');
\echo '-- Hyrox com 80 km de corrida (deve FALHAR):'
insert into history_entries (kind, occurred_on, title, details, source) values ('treino', current_date, 'x', '{"sport":"hyrox","origin":"manual","distance_km":80,"duration_min":95}', 'corrida');
\echo '-- plano de Hyrox para completar a prova (OK):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('hyrox', 'completar', 3, 'iniciante', current_date);
\echo '-- objetivo de corrida no plano de Hyrox (deve FALHAR):'
update running_plans set goal = '10k' where sport = 'hyrox';
\echo '-- troca para baixar o tempo (OK):'
update running_plans set goal = 'melhorar' where sport = 'hyrox';
\echo '-- segundo plano de Hyrox (deve FALHAR):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('hyrox', 'completar', 3, 'iniciante', current_date);
\echo '-- objetivo de Hyrox no plano de corrida (deve FALHAR):'
insert into running_plans (sport, goal, days_per_week, level, starts_on) values ('corrida', 'completar', 3, 'iniciante', current_date);
\echo '-- le o plano (esperado: hyrox, melhorar):'
select sport, goal from running_plans;
reset role;

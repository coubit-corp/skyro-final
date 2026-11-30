-- Teste das credenciais fixas das contas demo. Rodar num banco novo com stub +
-- todas as migrations + os seeds. Linhas "deve FALHAR" precisam dar ERROR.
\set ON_ERROR_STOP 0
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin nologin; end if;
end $$;
grant usage on schema auth to supabase_auth_admin;
grant select, update on auth.users to supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('fe000000-0000-4000-8000-000000000001', 'real@exemplo.com', '{"full_name":"Pessoa Real","role":"person"}');

set session authorization supabase_auth_admin;
\echo '== Servidor de Auth =='
\echo '-- troca a senha da conta demo (deve FALHAR):'
update auth.users set encrypted_password = 'x' where email = 'demo.pessoa@skyro.app';
\echo '-- troca o e-mail da conta demo (deve FALHAR):'
update auth.users set email = 'outro@exemplo.com' where email = 'demo.nutri@skyro.app';
\echo '-- pede troca de e-mail da conta demo (deve FALHAR):'
update auth.users set email_change = 'outro@exemplo.com' where email = 'demo.equipe@skyro.app';
\echo '-- atualiza outro campo da conta demo, como no login (OK):'
update auth.users set updated_at = now() where email = 'demo.pessoa@skyro.app';
\echo '-- troca a senha de uma conta real (OK):'
update auth.users set encrypted_password = 'y' where id = 'fe000000-0000-4000-8000-000000000001';
reset session authorization;

\echo '== SQL Editor (postgres) =='
\echo '-- redefine a senha da conta demo (OK):'
update auth.users set encrypted_password = extensions.crypt('skyro-demo-2026', extensions.gen_salt('bf')) where email = 'demo.pessoa@skyro.app';
\echo '-- confere (esperado: real@exemplo.com com senha y; demo com o e-mail original):'
select email, encrypted_password = 'y' as trocou from auth.users where email in ('real@exemplo.com', 'demo.nutri@skyro.app') order by email;

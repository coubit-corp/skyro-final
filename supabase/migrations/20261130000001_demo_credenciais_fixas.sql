-- Contas de demonstração com senha e e-mail fixos.
--
-- A senha das contas demo é pública (src/lib/demo.ts), então qualquer pessoa
-- logada nelas poderia chamar a API de Auth (supabase.auth.updateUser) e trocar
-- a senha ou o e-mail, trancando todo mundo fora da demo. Este gatilho recusa
-- essas mudanças quando vêm do servidor de Auth (papel supabase_auth_admin).
-- O SQL Editor e os seeds (papel postgres) continuam podendo mexer nelas.

create or replace function public.demo_credenciais_fixas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if session_user = 'supabase_auth_admin'
     and (new.encrypted_password is distinct from old.encrypted_password
          or new.email is distinct from old.email
          or coalesce(new.email_change, '') is distinct from coalesce(old.email_change, ''))
     and exists (select 1 from public.profiles p where p.id = old.id and p.is_demo)
  then
    raise exception 'demo_credenciais_fixas: a senha e o e-mail das contas de demonstração não podem ser alterados';
  end if;
  return new;
end;
$$;

revoke all on function public.demo_credenciais_fixas() from public, anon, authenticated;

drop trigger if exists demo_credenciais_fixas on auth.users;
create trigger demo_credenciais_fixas
  before update of encrypted_password, email, email_change on auth.users
  for each row execute function public.demo_credenciais_fixas();

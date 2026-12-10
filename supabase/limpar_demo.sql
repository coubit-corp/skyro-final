-- Apaga as contas de demonstração e todos os dados fictícios (pessoas, profissionais,
-- equipe, mensagens, posts, desafios, avaliações, conversas e resumos).
-- Rode UMA vez no SQL Editor do Supabase antes de publicar o app nas lojas.
--
-- Como funciona: as contas fictícias têm profiles.is_demo = true. Apagar o usuário do
-- Auth apaga em cascata o perfil e tudo o que depende dele. Contas reais não são tocadas.

begin;

-- 1. Clubes e desafios de demonstração
delete from public.community_clubs where is_demo;

-- 2. Usuários de demonstração (e, em cascata, todos os dados deles)
delete from auth.users
where id in (select id from public.profiles where is_demo);

-- 3. Algum profissional marcado como demo sem usuário (não deveria existir)
delete from public.professionals where is_demo;

commit;

-- Conferência: tudo deve vir 0
select
  (select count(*) from public.profiles where is_demo)          as perfis_demo,
  (select count(*) from public.professionals where is_demo)     as profissionais_demo,
  (select count(*) from public.community_clubs where is_demo)   as clubes_demo,
  (select count(*) from auth.users where email like '%@skyro.app') as contas_skyro_app;

-- Depois: quem aprova os cadastros de profissionais é a equipe (papel admin).
-- Crie sua conta pelo app e dê o papel de equipe a ela (troque o e-mail):
-- update public.profiles set role = 'admin'
-- where id = (select id from auth.users where email = 'seu-email@exemplo.com');

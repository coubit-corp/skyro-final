-- =============================================================================
-- Skyro · Natação e bike: um plano progressivo por esporte
--
--   history_entries   atividades de origem 'corrida' passam a aceitar natação
--                     (além de corrida, caminhada e pedal). A distância continua
--                     em km no banco; o app mostra natação em metros.
--   running_plans     ganha a coluna sport ('corrida', 'pedal', 'natacao').
--                     Cada pessoa pode ter um plano de cada esporte; os planos
--                     de corrida que já existem ficam como 'corrida'.
--
-- Garantias feitas pelo banco:
--   1. Cada esporte só aceita os próprios objetivos (corrida 5k/10k/21k,
--      bike 40k/90k, natação 1000m/2000m).
--   2. Um plano por pessoa e esporte. O esporte não muda depois de criado.
--   3. As regras de acesso continuam as mesmas: a pessoa lê e muda os próprios
--      planos; o profissional com compartilhamento ativo só lê.
--
-- Rodar no Supabase: SQL Editor → colar → Run (depois de 20261128000004_corrida.sql).
-- Pode rodar mais de uma vez.
-- =============================================================================

create or replace function public.running_details_ok(d jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(d) is distinct from 'object' then return false; end if;
  if coalesce(d ->> 'sport', '') not in ('corrida', 'caminhada', 'pedal', 'natacao') then return false; end if;
  if coalesce(d ->> 'origin', '') not in ('gpx', 'tcx', 'manual') then return false; end if;
  if jsonb_typeof(d -> 'distance_km') is distinct from 'number'
     or (d ->> 'distance_km')::numeric not between 0 and 500 then return false; end if;
  -- Natação: até 20 km.
  if d ->> 'sport' = 'natacao' and (d ->> 'distance_km')::numeric > 20 then return false; end if;
  if jsonb_typeof(d -> 'duration_min') is distinct from 'number'
     or (d ->> 'duration_min')::numeric not between 1 and 1440 then return false; end if;
  if d ? 'elevation_m' and (jsonb_typeof(d -> 'elevation_m') <> 'number'
     or (d ->> 'elevation_m')::numeric not between 0 and 20000) then return false; end if;
  return true;
end;
$$;

-- ------------------------------------------------------------ um plano por esporte
alter table public.running_plans add column if not exists sport text not null default 'corrida';

alter table public.running_plans drop constraint if exists running_plans_sport_check;
alter table public.running_plans
  add constraint running_plans_sport_check check (sport in ('corrida', 'pedal', 'natacao'));

alter table public.running_plans drop constraint if exists running_plans_goal_check;
alter table public.running_plans
  add constraint running_plans_goal_check check (
    (sport = 'corrida' and goal in ('5k', '10k', '21k'))
    or (sport = 'pedal' and goal in ('40k', '90k'))
    or (sport = 'natacao' and goal in ('1000m', '2000m'))
  );

-- Chave: pessoa + esporte (antes era só a pessoa).
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.running_plans'::regclass and c.contype = 'p' and a.attname = 'sport'
  ) then
    alter table public.running_plans drop constraint if exists running_plans_pkey;
    alter table public.running_plans add constraint running_plans_pkey primary key (person_id, sport);
  end if;
end $$;

-- O esporte é escolhido ao criar e não muda depois.
grant insert (sport, goal, days_per_week, level, starts_on) on public.running_plans to authenticated;

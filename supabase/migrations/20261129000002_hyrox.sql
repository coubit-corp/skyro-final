-- =============================================================================
-- Skyro · Hyrox: treino de Hyrox como atividade e como plano progressivo
--
--   history_entries   atividades de origem 'corrida' aceitam 'hyrox'. A distância
--                     guarda só os km de corrida da sessão e pode ser 0.
--   running_plans     aceita o esporte 'hyrox', com os objetivos 'completar'
--                     (primeira prova) e 'melhorar' (baixar o tempo).
--
-- As regras de acesso não mudam: a pessoa lê e muda os próprios planos; o
-- profissional com compartilhamento ativo só lê.
--
-- Rodar no Supabase: SQL Editor → colar → Run (depois de 20261129000001_natacao_e_bike.sql).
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
  if coalesce(d ->> 'sport', '') not in ('corrida', 'caminhada', 'pedal', 'natacao', 'hyrox') then return false; end if;
  if coalesce(d ->> 'origin', '') not in ('gpx', 'tcx', 'manual') then return false; end if;
  if jsonb_typeof(d -> 'distance_km') is distinct from 'number'
     or (d ->> 'distance_km')::numeric not between 0 and 500 then return false; end if;
  -- Natação: até 20 km. Hyrox: até 50 km de corrida na sessão.
  if d ->> 'sport' = 'natacao' and (d ->> 'distance_km')::numeric > 20 then return false; end if;
  if d ->> 'sport' = 'hyrox' and (d ->> 'distance_km')::numeric > 50 then return false; end if;
  if jsonb_typeof(d -> 'duration_min') is distinct from 'number'
     or (d ->> 'duration_min')::numeric not between 1 and 1440 then return false; end if;
  if d ? 'elevation_m' and (jsonb_typeof(d -> 'elevation_m') <> 'number'
     or (d ->> 'elevation_m')::numeric not between 0 and 20000) then return false; end if;
  return true;
end;
$$;

alter table public.running_plans drop constraint if exists running_plans_sport_check;
alter table public.running_plans
  add constraint running_plans_sport_check check (sport in ('corrida', 'pedal', 'natacao', 'hyrox'));

alter table public.running_plans drop constraint if exists running_plans_goal_check;
alter table public.running_plans
  add constraint running_plans_goal_check check (
    (sport = 'corrida' and goal in ('5k', '10k', '21k'))
    or (sport = 'pedal' and goal in ('40k', '90k'))
    or (sport = 'natacao' and goal in ('1000m', '2000m'))
    or (sport = 'hyrox' and goal in ('completar', 'melhorar'))
  );

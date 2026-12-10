-- =============================================================================
-- Skyro · demo da conversa com a assistente
--
-- Rafael Ferreira (paciente demo da Ana, sem registro há 2 dias) conversou com
-- a assistente e enviou o resumo para a Ana: aparece em "Resumos da assistente"
-- no Hoje dela e na ficha do Rafael, com o PDF para baixar.
--
-- Pode rodar mais de uma vez (apaga e recria a conversa demo).
-- Rodar depois de 03_pacientes_demo.sql e da migration 20261210000001_conversa_ia.sql.
-- =============================================================================

do $$
declare
  v_rafael  constant uuid := 'e0000000-0000-4000-8000-000000000002';
  v_ana     constant uuid := 'd0000000-0000-4000-8000-000000000002';
  v_checkin constant uuid := 'a0000000-0000-4000-8000-0000000000c1';
  v_inicio  timestamptz := now() - interval '3 hours';
begin
  if not exists (select 1 from public.profiles where id = v_rafael) then
    raise notice 'Rafael (03_pacientes_demo.sql) não existe: pulando a conversa demo.';
    return;
  end if;

  delete from public.ai_checkins where id = v_checkin;

  insert into public.ai_checkins (
    id, person_id, reason, days_without_log, status, summary, problems, helps, urgent, summary_source, created_at, finished_at
  ) values (
    v_checkin, v_rafael, 'sem_registro', 2, 'concluida',
    'Rafael contou que entrou num projeto novo no trabalho e passou a sair tarde do escritório. Nos últimos dias jantou fora de hora, pulou o treino e acabou esquecendo de registrar. Diz que quer voltar, mas está sem energia à noite.',
    array[
      'Saindo do trabalho depois das 21h por causa de um projeto novo',
      'Jantando tarde e pedindo comida pronta quase todo dia',
      'Pulou os treinos da semana por cansaço'
    ],
    array[
      'Opções de jantar rápido para levar pronto de casa',
      'Treinar de manhã, mesmo que por menos tempo'
    ],
    false, 'ia', v_inicio, v_inicio + interval '9 minutes'
  );

  insert into public.ai_checkin_messages (checkin_id, role, body, created_at) values
    (v_checkin, 'assistant', 'Oi, Rafael! Aqui é a assistente da Skyro. Percebi que você não registra a rotina há 2 dias. Está tudo bem? Se quiser, me conta o que está acontecendo. Eu tento ajudar e, no fim, monto um resumo para os seus profissionais, só se você concordar.', v_inicio),
    (v_checkin, 'user', 'Entrei num projeto novo e tô saindo muito tarde do trabalho, depois das 21h. Acabei largando tudo.', v_inicio + interval '1 minute'),
    (v_checkin, 'assistant', 'Que fase puxada, Rafael. Faz sentido a rotina ter ficado de lado. Isso tem afetado mais a alimentação, o sono ou os treinos?', v_inicio + interval '2 minutes'),
    (v_checkin, 'user', 'Alimentação e treino. Janto tarde, quase sempre pedindo comida, e não tenho energia pra treinar à noite.', v_inicio + interval '4 minutes'),
    (v_checkin, 'assistant', 'Entendi. Uma ideia é deixar algo simples pronto em casa para os dias longos. E se o treino à noite não está cabendo, o que acha de tentar de manhã, mesmo que mais curto?', v_inicio + interval '5 minutes'),
    (v_checkin, 'user', 'De manhã eu consigo, uns 30 minutos. E queria umas opções de jantar rápido pra levar pronto.', v_inicio + interval '7 minutes'),
    (v_checkin, 'assistant', 'Ótimo plano. A Ana pode sugerir opções de jantar que combinem com o seu plano. Quando quiser, toque em "Concluir conversa" para revisar o resumo antes de enviar.', v_inicio + interval '8 minutes');

  insert into public.ai_checkin_reports (checkin_id, professional_id, sent_at)
  values (v_checkin, v_ana, v_inicio + interval '10 minutes');
end $$;

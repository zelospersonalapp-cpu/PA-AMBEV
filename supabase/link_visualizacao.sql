-- Link de visualização (somente leitura) por agendamento.
-- Pode ser executado mais de uma vez sem problema.

create table if not exists public.links_visualizacao (
  agendamento_id uuid primary key references public.agendamentos(id) on delete cascade,
  codigo         text not null unique,
  criado_em      timestamptz not null default now(),
  revogado_em    timestamptz
);

-- RLS ligado e nenhuma política: ninguém lê os códigos direto, só pelas funções abaixo.
alter table public.links_visualizacao enable row level security;
revoke all on public.links_visualizacao from anon, authenticated;

-- Devolve o código do agendamento, criando na primeira vez.
-- Se o link foi revogado, devolve null, a menos que p_novo = true (gera outro código).
create or replace function public.obter_link_agendamento(p_agendamento_id uuid, p_novo boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo text;
begin
  insert into public.links_visualizacao (agendamento_id, codigo)
  values (p_agendamento_id, replace(gen_random_uuid()::text, '-', ''))
  on conflict (agendamento_id) do nothing;

  if p_novo then
    update public.links_visualizacao
       set codigo = replace(gen_random_uuid()::text, '-', ''), criado_em = now(), revogado_em = null
     where agendamento_id = p_agendamento_id and revogado_em is not null;
  end if;

  select codigo into v_codigo
    from public.links_visualizacao
   where agendamento_id = p_agendamento_id and revogado_em is null;
  return v_codigo;
end;
$$;

create or replace function public.revogar_link_agendamento(p_agendamento_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.links_visualizacao set revogado_em = now()
   where agendamento_id = p_agendamento_id and revogado_em is null;
$$;

-- Usada pela página pública: devolve só os campos liberados de UM agendamento.
-- O link vale até o fim do dia da devolução (horário de Brasília).
create or replace function public.ver_agendamento(p_codigo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r record;
begin
  select a.data_inicio::date as data_inicio, a.data_fim::date as data_fim, a.status::text as status,
         p.patrimonio, p.modelo, p.tipo::text as tipo,
         l.ug, l.setor_linha, l.ponto_ref,
         s.nome as solicitante, g.nome as agendado_por
    into r
    from public.links_visualizacao v
    join public.agendamentos a on a.id = v.agendamento_id
    left join public.ptas p on p.id = a.pta_id
    left join public.locais l on l.id = a.local_id
    left join public.colaboradores s on s.id::text = a.solicitante_id::text
    left join public.colaboradores g on g.id::text = a.agendado_por::text
   where v.codigo = p_codigo and v.revogado_em is null;

  if not found then
    return jsonb_build_object('situacao', 'invalido');
  end if;
  if (now() at time zone 'America/Sao_Paulo')::date > r.data_fim then
    return jsonb_build_object('situacao', 'expirado');
  end if;
  return jsonb_build_object('situacao', 'ok') || to_jsonb(r);
end;
$$;

grant execute on function public.obter_link_agendamento(uuid, boolean) to anon, authenticated;
grant execute on function public.revogar_link_agendamento(uuid) to anon, authenticated;
grant execute on function public.ver_agendamento(text) to anon, authenticated;

notify pgrst, 'reload schema';

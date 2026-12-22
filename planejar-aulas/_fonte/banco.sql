-- =====================================================================
-- Planejar aulas como designer · banco de dados (Supabase / Postgres)
-- Rode este arquivo inteiro no SQL Editor do projeto Supabase.
-- Pode rodar de novo sem perder dados (idempotente).
-- Todas as tabelas têm prefixo pa_ para não misturar com outros cursos.
-- =====================================================================

-- ---------- 1. Escolas e oficinas (pronto para mais de um colégio) ----------
create table if not exists public.pa_escolas (
  id         text primary key,                 -- slug, ex.: colegio-visao
  nome       text not null,
  criado_em  timestamptz not null default now()
);

create table if not exists public.pa_oficinas (
  id         text primary key,                 -- slug, ex.: visao-2026-12
  escola_id  text not null references public.pa_escolas(id),
  nome       text not null,
  inicio     date,
  fim        date,
  criado_em  timestamptz not null default now()
);

-- ---------- 2. Perfil do professor (1 por conta) ----------
create table if not exists public.pa_perfis (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  nome                 text not null,
  email                text,
  escola_id            text references public.pa_escolas(id),
  oficina_id           text references public.pa_oficinas(id),
  segmento             text,                   -- Educação Infantil, Fund. I, Fund. II, Médio, Gestão…
  disciplinas          text,
  consentimento_em     timestamptz not null,
  consentimento_versao text not null,
  preferencias         jsonb not null default '{}'::jsonb,  -- contexto do Montador PROMPT, arsenal, plano aberto
  criado_em            timestamptz not null default now(),
  atualizado_em        timestamptz not null default now()
);

-- ---------- 3. Quem pode ver tudo (coordenação e facilitador) ----------
-- escola_id NULL = vê todas as escolas (facilitador). Só se altera pelo SQL Editor.
create table if not exists public.pa_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  escola_id  text references public.pa_escolas(id),
  papel      text not null default 'coordenacao',  -- facilitador | coordenacao
  criado_em  timestamptz not null default now()
);

-- ---------- 4. Planejamentos (1 linha por canvas de cada professor) ----------
create table if not exists public.pa_planejamentos (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plano_id            text not null,            -- id gerado no aparelho
  escola_id           text references public.pa_escolas(id),
  oficina_id          text references public.pa_oficinas(id),
  nome                text,
  serie               text,
  disciplina          text,
  blocos_preenchidos  int not null default 0,   -- 0 a 8 blocos do canvas
  dados               jsonb not null,           -- planejamento completo (folhas 1 a 6, canvas, prompts)
  criado_em           timestamptz not null default now(),
  editado_no_aparelho timestamptz,
  atualizado_em       timestamptz not null default now(),
  apagado_em          timestamptz,              -- apagado pelo professor (fica no histórico)
  unique (user_id, plano_id)
);
create index if not exists pa_planejamentos_escola_idx on public.pa_planejamentos (escola_id, atualizado_em desc);

-- ---------- 5. Histórico: uma foto a cada 10 min de edição ----------
create table if not exists public.pa_versoes (
  id                bigint generated always as identity primary key,
  planejamento_id   uuid not null references public.pa_planejamentos(id) on delete cascade,
  user_id           uuid not null references auth.users(id) on delete cascade,
  escola_id         text,
  blocos_preenchidos int,
  dados             jsonb not null,
  salvo_em          timestamptz not null default now()
);
create index if not exists pa_versoes_plan_idx on public.pa_versoes (planejamento_id, salvo_em desc);

-- ---------- 6. Funções e gatilhos ----------
create or replace function public.pa_is_admin(escola text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pa_admins a
                 where a.user_id = auth.uid() and (a.escola_id is null or a.escola_id = escola));
$$;

create or replace function public.pa_planejamento_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.user_id := coalesce(auth.uid(), new.user_id);
  select p.escola_id, p.oficina_id into new.escola_id, new.oficina_id
    from public.pa_perfis p where p.user_id = new.user_id;
  new.atualizado_em := now();
  if tg_op = 'UPDATE' then new.criado_em := old.criado_em; end if;
  return new;
end $$;

drop trigger if exists pa_planejamento_antes on public.pa_planejamentos;
create trigger pa_planejamento_antes before insert or update on public.pa_planejamentos
for each row execute function public.pa_planejamento_antes();

create or replace function public.pa_planejamento_versao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.dados is not distinct from old.dados then return new; end if;
  if not exists (select 1 from public.pa_versoes v
                 where v.planejamento_id = new.id and v.salvo_em > now() - interval '10 minutes') then
    insert into public.pa_versoes (planejamento_id, user_id, escola_id, blocos_preenchidos, dados)
    values (new.id, new.user_id, new.escola_id, new.blocos_preenchidos, new.dados);
  end if;
  return new;
end $$;

drop trigger if exists pa_planejamento_versao on public.pa_planejamentos;
create trigger pa_planejamento_versao after insert or update on public.pa_planejamentos
for each row execute function public.pa_planejamento_versao();

create or replace function public.pa_perfil_antes()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  if tg_op = 'UPDATE' then new.criado_em := old.criado_em; end if;
  return new;
end $$;

drop trigger if exists pa_perfil_antes on public.pa_perfis;
create trigger pa_perfil_antes before insert or update on public.pa_perfis
for each row execute function public.pa_perfil_antes();

-- ---------- 7. Segurança (RLS): cada professor só vê o que é seu ----------
alter table public.pa_escolas       enable row level security;
alter table public.pa_oficinas      enable row level security;
alter table public.pa_perfis        enable row level security;
alter table public.pa_admins        enable row level security;
alter table public.pa_planejamentos enable row level security;
alter table public.pa_versoes       enable row level security;

revoke all on public.pa_escolas, public.pa_oficinas, public.pa_perfis, public.pa_admins,
              public.pa_planejamentos, public.pa_versoes from anon;

drop policy if exists pa_escolas_ler on public.pa_escolas;
create policy pa_escolas_ler on public.pa_escolas for select to authenticated using (true);
drop policy if exists pa_oficinas_ler on public.pa_oficinas;
create policy pa_oficinas_ler on public.pa_oficinas for select to authenticated using (true);

drop policy if exists pa_perfis_ler on public.pa_perfis;
create policy pa_perfis_ler on public.pa_perfis for select to authenticated
  using (user_id = auth.uid() or public.pa_is_admin(escola_id));
drop policy if exists pa_perfis_criar on public.pa_perfis;
create policy pa_perfis_criar on public.pa_perfis for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists pa_perfis_editar on public.pa_perfis;
create policy pa_perfis_editar on public.pa_perfis for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists pa_admins_ler on public.pa_admins;
create policy pa_admins_ler on public.pa_admins for select to authenticated
  using (user_id = auth.uid());

drop policy if exists pa_plan_ler on public.pa_planejamentos;
create policy pa_plan_ler on public.pa_planejamentos for select to authenticated
  using (user_id = auth.uid() or public.pa_is_admin(escola_id));
drop policy if exists pa_plan_criar on public.pa_planejamentos;
create policy pa_plan_criar on public.pa_planejamentos for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists pa_plan_editar on public.pa_planejamentos;
create policy pa_plan_editar on public.pa_planejamentos for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- sem DELETE pela API: o professor "apaga" marcando apagado_em; exclusão definitiva só pelo SQL Editor.

drop policy if exists pa_versoes_ler on public.pa_versoes;
create policy pa_versoes_ler on public.pa_versoes for select to authenticated
  using (user_id = auth.uid() or public.pa_is_admin(escola_id));

grant select on public.pa_escolas, public.pa_oficinas, public.pa_admins, public.pa_versoes to authenticated;
grant select, insert, update on public.pa_perfis, public.pa_planejamentos to authenticated;

-- ---------- 8. Visão para análise (respeita as mesmas regras de acesso) ----------
create or replace view public.pa_vw_planejamentos with (security_invoker = true) as
select
  pl.id, pl.escola_id, pl.oficina_id,
  pf.nome  as professor, pf.email, pf.segmento, pf.disciplinas,
  pl.nome  as planejamento,
  coalesce(nullif(pl.serie,''), pl.dados->'ficha'->>'serie') as serie,
  coalesce(nullif(pl.disciplina,''), pl.dados->'ficha'->>'disc') as disciplina,
  pl.blocos_preenchidos,
  pl.dados->'canvas'->>'b1' as b1_problema,
  pl.dados->'canvas'->>'b2' as b2_aluno,
  pl.dados->'canvas'->>'b3' as b3_causa,
  pl.dados->'canvas'->>'b4' as b4_desafio,
  pl.dados->'canvas'->>'b5' as b5_solucao,
  pl.dados->'canvas'->>'b6' as b6_aula,
  pl.dados->'canvas'->>'b7' as b7_evidencia,
  pl.dados->'canvas'->>'b8' as b8_recursos_riscos,
  pl.dados->'ficha'->>'conteudo' as ficha_conteudo,
  pl.dados->'ficha'->>'ideia'    as ficha_ideia,
  pl.dados->'ficha'->>'evid'     as ficha_evidencia,
  jsonb_array_length(coalesce(pl.dados->'f1'->'notes','[]'::jsonb))  as n_problemas_levantados,
  jsonb_array_length(coalesce(pl.dados->'f4'->'ideias','[]'::jsonb)) as n_ideias,
  (select count(*) from public.pa_versoes v where v.planejamento_id = pl.id) as n_versoes,
  pl.criado_em, pl.atualizado_em, pl.apagado_em
from public.pa_planejamentos pl
left join public.pa_perfis pf on pf.user_id = pl.user_id;

grant select on public.pa_vw_planejamentos to authenticated;
revoke all on public.pa_vw_planejamentos from anon;

-- ---------- 9. Dados iniciais ----------
insert into public.pa_escolas (id, nome) values ('colegio-visao', 'Colégio Visão')
  on conflict (id) do nothing;
insert into public.pa_oficinas (id, escola_id, nome, inicio, fim)
  values ('visao-2026-12', 'colegio-visao', 'Planejar aulas como designer', '2026-12-21', '2026-12-22')
  on conflict (id) do nothing;

-- ---------- 10. Dar acesso ao painel (rode depois que a pessoa criar a conta) ----------
-- Facilitador (vê todas as escolas):
--   insert into public.pa_admins (user_id, escola_id, papel)
--   select id, null, 'facilitador' from auth.users where email = 'SEU-EMAIL-AQUI'
--   on conflict (user_id) do update set escola_id = excluded.escola_id, papel = excluded.papel;
-- Coordenação do colégio (vê só o próprio colégio):
--   insert into public.pa_admins (user_id, escola_id, papel)
--   select id, 'colegio-visao', 'coordenacao' from auth.users where email = 'EMAIL-DA-COORDENACAO'
--   on conflict (user_id) do update set escola_id = excluded.escola_id, papel = excluded.papel;

-- ---------- 11. Ajustes de segurança (avisos do Security Advisor) ----------
alter function public.pa_perfil_antes() set search_path = public;
revoke execute on function public.pa_is_admin(text) from public, anon;
grant execute on function public.pa_is_admin(text) to authenticated;
revoke execute on function public.pa_planejamento_antes() from public, anon, authenticated;
revoke execute on function public.pa_planejamento_versao() from public, anon, authenticated;

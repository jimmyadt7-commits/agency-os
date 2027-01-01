-- NEXUS OS · núcleo. Todo vive en el esquema privado "nexus" (no expuesto por la Data API de Supabase).
create extension if not exists vector;
create extension if not exists pg_trgm;
create schema if not exists nexus;

-- Rol sin login con el que corren todas las consultas de la aplicación: RLS siempre aplica.
do $$ begin
  if not exists (select from pg_roles where rolname = 'nexus_app') then
    create role nexus_app nologin noinherit;
  end if;
  execute format('grant nexus_app to %I', current_user);
end $$;
grant usage on schema nexus to nexus_app;

create function nexus.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
-- Espacio activo: real (off) o demostración (on). La separación se impone en la base de datos.
create function nexus.demo() returns boolean language sql stable as
  $$ select coalesce(current_setting('app.demo', true), 'off') = 'on' $$;

create function nexus.touch() returns trigger language plpgsql as
  $$ begin new.updated_at := now(); return new; end $$;
create function nexus.notify() returns trigger language plpgsql as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  perform pg_notify('nexus', json_build_object('u', r->>'user_id', 't', tg_table_name)::text);
  return null;
end $$;

-- ───────── Identidad ─────────
create table nexus.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table nexus.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references nexus.users on delete cascade,
  token_hash text not null unique,
  user_agent text, ip text,
  method text not null default 'clave',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  expires_at timestamptz not null
);
create table nexus.passkeys (
  id text primary key,
  user_id uuid not null references nexus.users on delete cascade,
  name text not null,
  public_key bytea not null,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  created_at timestamptz not null default now(),
  last_used timestamptz
);
create table nexus.challenges (
  id uuid primary key default gen_random_uuid(),
  purpose text not null, value text not null, data jsonb not null default '{}',
  user_id uuid references nexus.users on delete cascade,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create table nexus.attempts (
  id bigint generated always as identity primary key,
  key text not null, at timestamptz not null default now()
);
create index on nexus.attempts (key, at);
create index on nexus.sessions (user_id);

-- ───────── Plantilla de tablas de usuario ─────────
create table nexus._base (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default nexus.uid(),
  is_demo boolean not null default nexus.demo(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Llave foránea, RLS, permisos, índices, updated_at y realtime para una tabla de usuario.
create function nexus.setup(t text, scoped boolean default true) returns void language plpgsql as $$
declare rule text := '(user_id = (select nexus.uid())' ||
  case when scoped then ' and is_demo = (select nexus.demo()))' else ')' end;
begin
  execute format('alter table nexus.%I add foreign key (user_id) references nexus.users on delete cascade', t);
  execute format('alter table nexus.%I enable row level security', t);
  execute format('create policy propio on nexus.%I for all to nexus_app using %s with check %s', t, rule, rule);
  execute format('grant select, insert, update, delete on nexus.%I to nexus_app', t);
  execute format('create index on nexus.%I (user_id, is_demo, created_at desc)', t);
  execute format('create trigger touch before update on nexus.%I for each row execute function nexus.touch()', t);
  execute format('create trigger notify after insert or update or delete on nexus.%I for each row execute function nexus.notify()', t);
end $$;

-- ───────── Sistema ─────────
create table nexus.audit_log (like nexus._base including all,
  actor text not null default 'usuario', action text not null, entity text, entity_id text,
  detail jsonb not null default '{}', ip text);
create table nexus.notifications (like nexus._base including all,
  title text not null, body text, kind text not null default 'info', link text,
  read_at timestamptz, dedupe text, unique (user_id, is_demo, dedupe));
create table nexus.jobs (like nexus._base including all,
  kind text not null, payload jsonb not null default '{}',
  status text not null default 'en_cola' check (status in ('en_cola','ejecutando','hecho','error','cancelado')),
  run_at timestamptz not null default now(), attempts int not null default 0, max_attempts int not null default 3,
  locked_at timestamptz, finished_at timestamptz, last_error text, dedupe text);
create index on nexus.jobs (status, run_at);
create unique index on nexus.jobs (user_id, dedupe) where dedupe is not null and status in ('en_cola','ejecutando');
create table nexus.backups (like nexus._base including all,
  file text, bytes bigint not null, sha256 text not null, rows int not null, content bytea);

-- ───────── IA ─────────
create table nexus.ai_providers (like nexus._base including all,
  kind text not null, label text not null, base_url text, secret text,
  model text not null default '', embed_model text, enabled boolean not null default true,
  is_default boolean not null default false, price_in numeric not null default 0, price_out numeric not null default 0,
  monthly_budget numeric, last_ok timestamptz, last_error text);
create table nexus.agents (like nexus._base including all,
  slug text not null, name text not null, role text not null, personality text not null default '',
  instructions text not null default '', provider_id uuid references nexus.ai_providers on delete set null,
  model text, tools text[] not null default '{}', color text not null default '#7950FF',
  status text not null default 'activo' check (status in ('activo','pausado','detenido')),
  monthly_budget numeric, memory_enabled boolean not null default true, position jsonb,
  last_active timestamptz, unique (user_id, slug));
create table nexus.conversations (like nexus._base including all,
  title text not null default 'Nueva conversación', agent_id uuid references nexus.agents on delete set null,
  summary text, pinned boolean not null default false);
create table nexus.messages (like nexus._base including all,
  conversation_id uuid not null references nexus.conversations on delete cascade,
  role text not null check (role in ('user','assistant')), content text not null default '',
  attachments jsonb not null default '[]', steps jsonb not null default '[]',
  engine text, tokens_in int not null default 0, tokens_out int not null default 0, cost numeric not null default 0);
create index on nexus.messages (conversation_id, created_at);
create table nexus.ai_usage (like nexus._base including all,
  provider_id uuid references nexus.ai_providers on delete set null, agent_id uuid references nexus.agents on delete set null,
  model text not null, tokens_in int not null, tokens_out int not null, cost numeric not null, purpose text);
create table nexus.memories (like nexus._base including all,
  agent_id uuid references nexus.agents on delete cascade, content text not null,
  kind text not null default 'hecho', source text not null default 'usuario', embedding vector(768));
create index on nexus.memories using hnsw (embedding vector_cosine_ops);
create index on nexus.memories using gin (to_tsvector('spanish', content));
create table nexus.documents (like nexus._base including all,
  name text not null, mime text not null, bytes int not null, status text not null default 'listo',
  summary text, content text not null default '');
create table nexus.doc_chunks (like nexus._base including all,
  document_id uuid not null references nexus.documents on delete cascade, n int not null,
  content text not null, embedding vector(768));
create index on nexus.doc_chunks using hnsw (embedding vector_cosine_ops);
create index on nexus.doc_chunks using gin (to_tsvector('spanish', content));
create table nexus.agent_tasks (like nexus._base including all,
  agent_id uuid not null references nexus.agents on delete cascade, title text not null, instructions text not null default '',
  status text not null default 'en_cola' check (status in ('en_cola','ejecutando','esperando_aprobacion','completada','error','cancelada')),
  result text, error text, steps jsonb not null default '[]', engine text, cost numeric not null default 0,
  parent_id uuid references nexus.agent_tasks on delete set null,
  started_at timestamptz, finished_at timestamptz);
create table nexus.agent_logs (like nexus._base including all,
  agent_id uuid not null references nexus.agents on delete cascade, task_id uuid references nexus.agent_tasks on delete cascade,
  level text not null default 'info', message text not null, data jsonb not null default '{}');
create table nexus.approvals (like nexus._base including all,
  agent_id uuid references nexus.agents on delete set null, task_id uuid references nexus.agent_tasks on delete cascade,
  run_id uuid, tool text not null, args jsonb not null default '{}', summary text not null, reason text,
  status text not null default 'pendiente' check (status in ('pendiente','aprobada','rechazada','ejecutada','error')),
  result text, decided_at timestamptz, expires_at timestamptz not null default now() + interval '7 days');

-- ───────── Automatizaciones, integraciones, dispositivos ─────────
create table nexus.automations (like nexus._base including all,
  slug text, name text not null, description text, enabled boolean not null default false,
  graph jsonb not null default '{"nodes":[],"edges":[]}', webhook_hash text,
  max_attempts int not null default 3, next_run_at timestamptz, last_run_at timestamptz, last_status text);
create table nexus.automation_runs (like nexus._base including all,
  automation_id uuid not null references nexus.automations on delete cascade, trigger text not null,
  status text not null default 'ejecutando' check (status in ('ejecutando','esperando_aprobacion','completada','error','cancelada')),
  attempt int not null default 1, context jsonb not null default '{}', steps jsonb not null default '[]',
  pending jsonb, error text, finished_at timestamptz);
create table nexus.integrations (like nexus._base including all,
  slug text not null, status text not null default 'desconectado'
    check (status in ('conectado','desconectado','requiere_configuracion','error')),
  config jsonb not null default '{}', secret text, identity text, scopes text[] not null default '{}',
  last_test timestamptz, last_sync timestamptz, last_error text, unique (user_id, slug));
create table nexus.emails (like nexus._base including all,
  external_id text not null, sender text not null, subject text not null, snippet text, received_at timestamptz not null,
  unread boolean not null default false, important boolean not null default false, label text, unique (user_id, is_demo, external_id));
create table nexus.devices (like nexus._base including all,
  name text not null, kind text not null default 'computadora', token_hash text not null unique,
  platform text, agent_version text, last_seen timestamptz, latest jsonb);
create table nexus.device_metrics (like nexus._base including all,
  device_id uuid not null references nexus.devices on delete cascade,
  cpu numeric, ram numeric, disk numeric, temp numeric, gpu numeric);
create index on nexus.device_metrics (device_id, created_at desc);

select nexus.setup(t) from unnest(array['audit_log','notifications','conversations','messages','memories','documents',
  'doc_chunks','agent_tasks','agent_logs','approvals','automation_runs','emails']) t;
-- Configuración compartida entre ambos espacios.
select nexus.setup(t, false) from unnest(array['jobs','backups','ai_providers','agents','ai_usage','automations',
  'integrations','devices','device_metrics']) t;
-- Auditoría: sólo agregar y leer.
revoke update, delete on nexus.audit_log from nexus_app;
-- Tablas de identidad: sin política ni permisos para nexus_app; sólo el rol dueño del servidor las lee.
alter table nexus.users enable row level security;
alter table nexus.sessions enable row level security;
alter table nexus.passkeys enable row level security;
alter table nexus.challenges enable row level security;
alter table nexus.attempts enable row level security;
alter table nexus._base enable row level security;

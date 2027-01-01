-- NEXUS OS · módulos de vida, finanzas y negocio.

-- ───────── Negocio ─────────
create table nexus.clients (like nexus._base including all,
  name text not null, company text, email text, phone text,
  status text not null default 'prospecto' check (status in ('prospecto','activo','inactivo')),
  source text, notes text, tags text[] not null default '{}', last_contact date, next_followup date);
create table nexus.projects (like nexus._base including all,
  name text not null, client_id uuid references nexus.clients on delete set null,
  scope text not null default 'negocio' check (scope in ('personal','negocio')),
  status text not null default 'planificado' check (status in ('planificado','en_desarrollo','revision','entregado','pausado')),
  progress int not null default 0 check (progress between 0 and 100), budget numeric(14,2),
  starts_on date, due_on date, url text, repo_url text, description text);
create table nexus.deals (like nexus._base including all,
  title text not null, client_id uuid references nexus.clients on delete set null,
  stage text not null default 'nuevo' check (stage in ('nuevo','contactado','propuesta','negociacion','ganado','perdido')),
  value numeric(14,2) not null default 0, currency text not null default 'GTQ', probability int not null default 20 check (probability between 0 and 100),
  expected_close date, closed_at date, notes text);
create table nexus.biz_docs (like nexus._base including all,
  kind text not null check (kind in ('propuesta','cotizacion','contrato','factura')), number text, title text not null,
  client_id uuid references nexus.clients on delete set null, project_id uuid references nexus.projects on delete set null,
  status text not null default 'borrador' check (status in ('borrador','enviado','aceptado','rechazado','pagado','vencido')),
  items jsonb not null default '[]', currency text not null default 'GTQ', tax_rate numeric(5,2) not null default 0,
  total numeric(14,2) not null default 0, advance numeric(14,2) not null default 0, advance_paid boolean not null default false,
  issued_on date, due_on date, body text);
create table nexus.recurring (like nexus._base including all,
  name text not null, client_id uuid references nexus.clients on delete set null, amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'GTQ', cycle text not null default 'mensual' check (cycle in ('semanal','mensual','anual')),
  next_charge date, active boolean not null default true);
create table nexus.followups (like nexus._base including all,
  client_id uuid references nexus.clients on delete cascade, subject text not null, channel text not null default 'whatsapp',
  due_on date not null, done boolean not null default false, notes text);
create table nexus.portfolio (like nexus._base including all,
  title text not null, url text, image_url text, description text, tags text[] not null default '{}',
  delivered_on date, published boolean not null default false);

-- ───────── Productividad ─────────
create table nexus.goals (like nexus._base including all,
  title text not null, area text not null default 'personal' check (area in ('personal','profesional','comercial')),
  description text, unit text, start_value numeric not null default 0, current_value numeric not null default 0,
  target_value numeric not null default 100, due_on date,
  status text not null default 'activa' check (status in ('activa','lograda','pausada')));
create table nexus.tasks (like nexus._base including all,
  title text not null, notes text, status text not null default 'pendiente' check (status in ('pendiente','en_progreso','revision','hecha')),
  priority int not null default 2 check (priority between 1 and 4), due_at timestamptz, remind_at timestamptz,
  scope text not null default 'personal' check (scope in ('personal','negocio')), estimate_min int,
  project_id uuid references nexus.projects on delete set null, goal_id uuid references nexus.goals on delete set null,
  tags text[] not null default '{}', completed_at timestamptz, source text not null default 'usuario');
create table nexus.events (like nexus._base including all,
  title text not null, description text, location text, starts_at timestamptz not null, ends_at timestamptz not null,
  all_day boolean not null default false, category text not null default 'general',
  source text not null default 'nexus', external_id text, check (ends_at >= starts_at));
create unique index on nexus.events (user_id, is_demo, source, external_id) where external_id is not null;
create table nexus.notes (like nexus._base including all,
  title text not null, body text not null default '', kind text not null default 'nota' check (kind in ('nota','conocimiento')),
  folder text, tags text[] not null default '{}', pinned boolean not null default false);
create index on nexus.notes using gin (to_tsvector('spanish', title || ' ' || body));
create table nexus.habits (like nexus._base including all,
  name text not null, description text, target_per_week int not null default 7 check (target_per_week between 1 and 7), active boolean not null default true);
create table nexus.habit_logs (like nexus._base including all,
  habit_id uuid not null references nexus.habits on delete cascade, day date not null, unique (habit_id, day));
create table nexus.routines (like nexus._base including all,
  name text not null, moment text not null default 'mañana', steps jsonb not null default '[]', active boolean not null default true);
create table nexus.routine_logs (like nexus._base including all,
  routine_id uuid not null references nexus.routines on delete cascade, day date not null, done int[] not null default '{}', unique (routine_id, day));
create table nexus.sleep_logs (like nexus._base including all,
  day date not null, hours numeric(4,2) not null check (hours between 0 and 24), bed_time time, wake_time time, quality int check (quality between 1 and 5), notes text);
create table nexus.workouts (like nexus._base including all,
  day date not null, kind text not null, minutes int not null check (minutes > 0), intensity int check (intensity between 1 and 5), calories int, notes text);
create table nexus.meals (like nexus._base including all,
  day date not null, moment text not null default 'almuerzo', description text not null, calories int, water_ml int, notes text);
create table nexus.journal (like nexus._base including all, day date not null, title text, body text not null);
create table nexus.moods (like nexus._base including all,
  day date not null, mood int not null check (mood between 1 and 5), energy int check (energy between 1 and 5), tags text[] not null default '{}', notes text);
create table nexus.shopping (like nexus._base including all,
  name text not null, qty text, category text, price numeric(14,2), done boolean not null default false);
create table nexus.wishlist (like nexus._base including all,
  name text not null, price numeric(14,2), currency text not null default 'GTQ', url text, priority int not null default 2, status text not null default 'deseado', notes text);
create table nexus.pomodoros (like nexus._base including all,
  day date not null, minutes int not null, task_id uuid references nexus.tasks on delete set null, label text);
create table nexus.learning (like nexus._base including all,
  title text not null, kind text not null default 'curso', url text, progress int not null default 0 check (progress between 0 and 100),
  hours numeric not null default 0, status text not null default 'en_curso', notes text);
create table nexus.xp_events (like nexus._base including all,
  source text not null, source_id text not null, points int not null, reason text not null, unique (user_id, is_demo, source, source_id));
create table nexus.rewards (like nexus._base including all,
  name text not null, description text, cost int not null default 100 check (cost >= 0), claimed_at timestamptz);
create table nexus.achievements (like nexus._base including all, code text not null, unique (user_id, is_demo, code));

-- ───────── Finanzas ─────────
create table nexus.accounts (like nexus._base including all,
  name text not null, kind text not null default 'efectivo', scope text not null default 'personal' check (scope in ('personal','negocio')),
  currency text not null default 'GTQ' check (currency in ('GTQ','USD')), opening_balance numeric(14,2) not null default 0, archived boolean not null default false);
create table nexus.categories (like nexus._base including all,
  name text not null, kind text not null default 'gasto' check (kind in ('ingreso','gasto')), keywords text[] not null default '{}', unique (user_id, is_demo, kind, name));
create table nexus.transactions (like nexus._base including all,
  kind text not null check (kind in ('ingreso','gasto','transferencia')), amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'GTQ' check (currency in ('GTQ','USD')), rate numeric(12,6) not null default 1 check (rate > 0),
  amount_gtq numeric(14,2) generated always as (round(amount * rate, 2)) stored,
  scope text not null default 'personal' check (scope in ('personal','negocio')), day date not null, description text,
  category_id uuid references nexus.categories on delete set null, account_id uuid references nexus.accounts on delete set null,
  to_account_id uuid references nexus.accounts on delete set null, client_id uuid references nexus.clients on delete set null,
  project_id uuid references nexus.projects on delete set null, source text not null default 'usuario');
create index on nexus.transactions (user_id, is_demo, day desc);
create table nexus.debts (like nexus._base including all,
  name text not null, kind text not null default 'bancaria' check (kind in ('bancaria','personal','por_cobrar')), counterparty text,
  principal numeric(14,2) not null check (principal >= 0), balance numeric(14,2) not null check (balance >= 0), currency text not null default 'GTQ',
  interest_rate numeric(6,3), installment numeric(14,2), next_due date, scope text not null default 'personal',
  status text not null default 'activa' check (status in ('activa','pagada')), notes text);
create table nexus.debt_payments (like nexus._base including all,
  debt_id uuid not null references nexus.debts on delete cascade, amount numeric(14,2) not null check (amount > 0), day date not null, notes text);
create function nexus.apply_debt_payment() returns trigger language plpgsql as $$
declare d uuid := coalesce(new.debt_id, old.debt_id); delta numeric := 0;
begin
  if tg_op in ('UPDATE','DELETE') then delta := delta + old.amount; end if;
  if tg_op in ('UPDATE','INSERT') then delta := delta - new.amount; end if;
  update nexus.debts set balance = greatest(0, balance + delta),
    status = case when balance + delta <= 0 then 'pagada' else 'activa' end where id = d;
  return null;
end $$;
create trigger apply after insert or update or delete on nexus.debt_payments for each row execute function nexus.apply_debt_payment();
create table nexus.budgets (like nexus._base including all,
  category_id uuid not null references nexus.categories on delete cascade, amount numeric(14,2) not null check (amount > 0),
  scope text not null default 'personal', unique (user_id, is_demo, category_id, scope));
create table nexus.savings (like nexus._base including all,
  name text not null, target numeric(14,2) not null check (target > 0), saved numeric(14,2) not null default 0, currency text not null default 'GTQ', due_on date);
create table nexus.subscriptions (like nexus._base including all,
  name text not null, amount numeric(14,2) not null check (amount >= 0), currency text not null default 'GTQ',
  cycle text not null default 'mensual' check (cycle in ('semanal','mensual','anual')), next_charge date, scope text not null default 'personal', active boolean not null default true);
create table nexus.assets (like nexus._base including all,
  name text not null, kind text not null default 'bien', value numeric(14,2) not null, currency text not null default 'GTQ', scope text not null default 'personal');

select nexus.setup(t) from unnest(array['clients','projects','deals','biz_docs','recurring','followups','portfolio','goals','tasks','events',
  'notes','habits','habit_logs','routines','routine_logs','sleep_logs','workouts','meals','journal','moods','shopping','wishlist',
  'pomodoros','learning','xp_events','rewards','achievements','accounts','categories','transactions','debts','debt_payments',
  'budgets','savings','subscriptions','assets']) t;
create index on nexus.tasks (user_id, is_demo, status, due_at);
create index on nexus.events (user_id, is_demo, starts_at);

# Esquema de la base de datos

Generado desde PostgreSQL con `npm run db:docs`. Esquema privado `nexus`, 62 tablas. Las migraciones están en `db/migrations`.

Todas las tablas de contenido llevan `user_id` e `is_demo`. La aplicación consulta con el rol `nexus_app`, limitado por RLS a la persona y al espacio (real o demostración) activos en la transacción.

## Índice

[accounts](#accounts) · [achievements](#achievements) · [agent_logs](#agent_logs) · [agent_tasks](#agent_tasks) · [agents](#agents) · [ai_providers](#ai_providers) · [ai_usage](#ai_usage) · [approvals](#approvals) · [assets](#assets) · [attempts](#attempts) · [audit_log](#audit_log) · [automation_runs](#automation_runs) · [automations](#automations) · [backups](#backups) · [biz_docs](#biz_docs) · [budgets](#budgets) · [categories](#categories) · [challenges](#challenges) · [clients](#clients) · [conversations](#conversations) · [deals](#deals) · [debt_payments](#debt_payments) · [debts](#debts) · [device_metrics](#device_metrics) · [devices](#devices) · [doc_chunks](#doc_chunks) · [documents](#documents) · [emails](#emails) · [events](#events) · [followups](#followups) · [goals](#goals) · [habit_logs](#habit_logs) · [habits](#habits) · [integrations](#integrations) · [jobs](#jobs) · [journal](#journal) · [learning](#learning) · [meals](#meals) · [memories](#memories) · [messages](#messages) · [moods](#moods) · [notes](#notes) · [notifications](#notifications) · [passkeys](#passkeys) · [pomodoros](#pomodoros) · [portfolio](#portfolio) · [projects](#projects) · [recurring](#recurring) · [rewards](#rewards) · [routine_logs](#routine_logs) · [routines](#routines) · [savings](#savings) · [sessions](#sessions) · [shopping](#shopping) · [sleep_logs](#sleep_logs) · [subscriptions](#subscriptions) · [tasks](#tasks) · [transactions](#transactions) · [users](#users) · [wishlist](#wishlist) · [workouts](#workouts) · [xp_events](#xp_events)

## accounts

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| kind | text | sí | `'efectivo'::text` |  |
| scope | text | sí | `'personal'::text` |  |
| currency | text | sí | `'GTQ'::text` |  |
| opening_balance | numeric(14,2) | sí | `0` |  |
| archived | boolean | sí | `false` |  |

## achievements

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| code | text | sí |  |  |

## agent_logs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| agent_id | uuid | sí |  | agents |
| task_id | uuid |  |  | agent_tasks |
| level | text | sí | `'info'::text` |  |
| message | text | sí |  |  |
| data | jsonb | sí | `'{}'::jsonb` |  |

## agent_tasks

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| agent_id | uuid | sí |  | agents |
| title | text | sí |  |  |
| instructions | text | sí | `''::text` |  |
| status | text | sí | `'en_cola'::text` |  |
| result | text |  |  |  |
| error | text |  |  |  |
| steps | jsonb | sí | `'[]'::jsonb` |  |
| engine | text |  |  |  |
| cost | numeric | sí | `0` |  |
| parent_id | uuid |  |  | agent_tasks |
| started_at | timestamp with time zone |  |  |  |
| finished_at | timestamp with time zone |  |  |  |

## agents

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| slug | text | sí |  |  |
| name | text | sí |  |  |
| role | text | sí |  |  |
| personality | text | sí | `''::text` |  |
| instructions | text | sí | `''::text` |  |
| provider_id | uuid |  |  | ai_providers |
| model | text |  |  |  |
| tools | text[] | sí | `'{}'::text[]` |  |
| color | text | sí | `'#7950FF'::text` |  |
| status | text | sí | `'activo'::text` |  |
| monthly_budget | numeric |  |  |  |
| memory_enabled | boolean | sí | `true` |  |
| position | jsonb |  |  |  |
| last_active | timestamp with time zone |  |  |  |

## ai_providers

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| kind | text | sí |  |  |
| label | text | sí |  |  |
| base_url | text |  |  |  |
| secret | text |  |  |  |
| model | text | sí | `''::text` |  |
| embed_model | text |  |  |  |
| enabled | boolean | sí | `true` |  |
| is_default | boolean | sí | `false` |  |
| price_in | numeric | sí | `0` |  |
| price_out | numeric | sí | `0` |  |
| monthly_budget | numeric |  |  |  |
| last_ok | timestamp with time zone |  |  |  |
| last_error | text |  |  |  |

## ai_usage

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| provider_id | uuid |  |  | ai_providers |
| agent_id | uuid |  |  | agents |
| model | text | sí |  |  |
| tokens_in | integer | sí |  |  |
| tokens_out | integer | sí |  |  |
| cost | numeric | sí |  |  |
| purpose | text |  |  |  |

## approvals

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| agent_id | uuid |  |  | agents |
| task_id | uuid |  |  | agent_tasks |
| run_id | uuid |  |  |  |
| tool | text | sí |  |  |
| args | jsonb | sí | `'{}'::jsonb` |  |
| summary | text | sí |  |  |
| reason | text |  |  |  |
| status | text | sí | `'pendiente'::text` |  |
| result | text |  |  |  |
| decided_at | timestamp with time zone |  |  |  |
| expires_at | timestamp with time zone | sí | `(now() + '7 days'::interval)` |  |

## assets

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| kind | text | sí | `'bien'::text` |  |
| value | numeric(14,2) | sí |  |  |
| currency | text | sí | `'GTQ'::text` |  |
| scope | text | sí | `'personal'::text` |  |

## attempts

RLS activo sin políticas: sólo el servidor la lee.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | bigint | sí |  |  |
| key | text | sí |  |  |
| at | timestamp with time zone | sí | `now()` |  |

## audit_log

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| actor | text | sí | `'usuario'::text` |  |
| action | text | sí |  |  |
| entity | text |  |  |  |
| entity_id | text |  |  |  |
| detail | jsonb | sí | `'{}'::jsonb` |  |
| ip | text |  |  |  |

## automation_runs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| automation_id | uuid | sí |  | automations |
| trigger | text | sí |  |  |
| status | text | sí | `'ejecutando'::text` |  |
| attempt | integer | sí | `1` |  |
| context | jsonb | sí | `'{}'::jsonb` |  |
| steps | jsonb | sí | `'[]'::jsonb` |  |
| pending | jsonb |  |  |  |
| error | text |  |  |  |
| finished_at | timestamp with time zone |  |  |  |

## automations

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| slug | text |  |  |  |
| name | text | sí |  |  |
| description | text |  |  |  |
| enabled | boolean | sí | `false` |  |
| graph | jsonb | sí | `'{"edges": [], "nodes": []}'::jsonb` |  |
| webhook_hash | text |  |  |  |
| max_attempts | integer | sí | `3` |  |
| next_run_at | timestamp with time zone |  |  |  |
| last_run_at | timestamp with time zone |  |  |  |
| last_status | text |  |  |  |

## backups

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| file | text |  |  |  |
| bytes | bigint | sí |  |  |
| sha256 | text | sí |  |  |
| rows | integer | sí |  |  |
| content | bytea |  |  |  |

## biz_docs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| kind | text | sí |  |  |
| number | text |  |  |  |
| title | text | sí |  |  |
| client_id | uuid |  |  | clients |
| project_id | uuid |  |  | projects |
| status | text | sí | `'borrador'::text` |  |
| items | jsonb | sí | `'[]'::jsonb` |  |
| currency | text | sí | `'GTQ'::text` |  |
| tax_rate | numeric(5,2) | sí | `0` |  |
| total | numeric(14,2) | sí | `0` |  |
| advance | numeric(14,2) | sí | `0` |  |
| advance_paid | boolean | sí | `false` |  |
| issued_on | date |  |  |  |
| due_on | date |  |  |  |
| body | text |  |  |  |

## budgets

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| category_id | uuid | sí |  | categories |
| amount | numeric(14,2) | sí |  |  |
| scope | text | sí | `'personal'::text` |  |

## categories

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| kind | text | sí | `'gasto'::text` |  |
| keywords | text[] | sí | `'{}'::text[]` |  |

## challenges

RLS activo sin políticas: sólo el servidor la lee.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| purpose | text | sí |  |  |
| value | text | sí |  |  |
| data | jsonb | sí | `'{}'::jsonb` |  |
| user_id | uuid |  |  | users |
| expires_at | timestamp with time zone | sí | `(now() + '00:10:00'::interval)` |  |

## clients

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| company | text |  |  |  |
| email | text |  |  |  |
| phone | text |  |  |  |
| status | text | sí | `'prospecto'::text` |  |
| source | text |  |  |  |
| notes | text |  |  |  |
| tags | text[] | sí | `'{}'::text[]` |  |
| last_contact | date |  |  |  |
| next_followup | date |  |  |  |

## conversations

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí | `'Nueva conversación'::text` |  |
| agent_id | uuid |  |  | agents |
| summary | text |  |  |  |
| pinned | boolean | sí | `false` |  |

## deals

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| client_id | uuid |  |  | clients |
| stage | text | sí | `'nuevo'::text` |  |
| value | numeric(14,2) | sí | `0` |  |
| currency | text | sí | `'GTQ'::text` |  |
| probability | integer | sí | `20` |  |
| expected_close | date |  |  |  |
| closed_at | date |  |  |  |
| notes | text |  |  |  |

## debt_payments

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| debt_id | uuid | sí |  | debts |
| amount | numeric(14,2) | sí |  |  |
| day | date | sí |  |  |
| notes | text |  |  |  |

## debts

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| kind | text | sí | `'bancaria'::text` |  |
| counterparty | text |  |  |  |
| principal | numeric(14,2) | sí |  |  |
| balance | numeric(14,2) | sí |  |  |
| currency | text | sí | `'GTQ'::text` |  |
| interest_rate | numeric(6,3) |  |  |  |
| installment | numeric(14,2) |  |  |  |
| next_due | date |  |  |  |
| scope | text | sí | `'personal'::text` |  |
| status | text | sí | `'activa'::text` |  |
| notes | text |  |  |  |

## device_metrics

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| device_id | uuid | sí |  | devices |
| cpu | numeric |  |  |  |
| ram | numeric |  |  |  |
| disk | numeric |  |  |  |
| temp | numeric |  |  |  |
| gpu | numeric |  |  |  |

## devices

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| kind | text | sí | `'computadora'::text` |  |
| token_hash | text | sí |  |  |
| platform | text |  |  |  |
| agent_version | text |  |  |  |
| last_seen | timestamp with time zone |  |  |  |
| latest | jsonb |  |  |  |

## doc_chunks

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| document_id | uuid | sí |  | documents |
| n | integer | sí |  |  |
| content | text | sí |  |  |
| embedding | vector(768) |  |  |  |

## documents

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| mime | text | sí |  |  |
| bytes | integer | sí |  |  |
| status | text | sí | `'listo'::text` |  |
| summary | text |  |  |  |
| content | text | sí | `''::text` |  |

## emails

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| external_id | text | sí |  |  |
| sender | text | sí |  |  |
| subject | text | sí |  |  |
| snippet | text |  |  |  |
| received_at | timestamp with time zone | sí |  |  |
| unread | boolean | sí | `false` |  |
| important | boolean | sí | `false` |  |
| label | text |  |  |  |

## events

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| description | text |  |  |  |
| location | text |  |  |  |
| starts_at | timestamp with time zone | sí |  |  |
| ends_at | timestamp with time zone | sí |  |  |
| all_day | boolean | sí | `false` |  |
| category | text | sí | `'general'::text` |  |
| source | text | sí | `'nexus'::text` |  |
| external_id | text |  |  |  |

## followups

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| client_id | uuid |  |  | clients |
| subject | text | sí |  |  |
| channel | text | sí | `'whatsapp'::text` |  |
| due_on | date | sí |  |  |
| done | boolean | sí | `false` |  |
| notes | text |  |  |  |

## goals

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| area | text | sí | `'personal'::text` |  |
| description | text |  |  |  |
| unit | text |  |  |  |
| start_value | numeric | sí | `0` |  |
| current_value | numeric | sí | `0` |  |
| target_value | numeric | sí | `100` |  |
| due_on | date |  |  |  |
| status | text | sí | `'activa'::text` |  |

## habit_logs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| habit_id | uuid | sí |  | habits |
| day | date | sí |  |  |

## habits

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| description | text |  |  |  |
| target_per_week | integer | sí | `7` |  |
| active | boolean | sí | `true` |  |

## integrations

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| slug | text | sí |  |  |
| status | text | sí | `'desconectado'::text` |  |
| config | jsonb | sí | `'{}'::jsonb` |  |
| secret | text |  |  |  |
| identity | text |  |  |  |
| scopes | text[] | sí | `'{}'::text[]` |  |
| last_test | timestamp with time zone |  |  |  |
| last_sync | timestamp with time zone |  |  |  |
| last_error | text |  |  |  |

## jobs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| kind | text | sí |  |  |
| payload | jsonb | sí | `'{}'::jsonb` |  |
| status | text | sí | `'en_cola'::text` |  |
| run_at | timestamp with time zone | sí | `now()` |  |
| attempts | integer | sí | `0` |  |
| max_attempts | integer | sí | `3` |  |
| locked_at | timestamp with time zone |  |  |  |
| finished_at | timestamp with time zone |  |  |  |
| last_error | text |  |  |  |
| dedupe | text |  |  |  |

## journal

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| day | date | sí |  |  |
| title | text |  |  |  |
| body | text | sí |  |  |

## learning

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| kind | text | sí | `'curso'::text` |  |
| url | text |  |  |  |
| progress | integer | sí | `0` |  |
| hours | numeric | sí | `0` |  |
| status | text | sí | `'en_curso'::text` |  |
| notes | text |  |  |  |

## meals

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| day | date | sí |  |  |
| moment | text | sí | `'almuerzo'::text` |  |
| description | text | sí |  |  |
| calories | integer |  |  |  |
| water_ml | integer |  |  |  |
| notes | text |  |  |  |

## memories

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| agent_id | uuid |  |  | agents |
| content | text | sí |  |  |
| kind | text | sí | `'hecho'::text` |  |
| source | text | sí | `'usuario'::text` |  |
| embedding | vector(768) |  |  |  |

## messages

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| conversation_id | uuid | sí |  | conversations |
| role | text | sí |  |  |
| content | text | sí | `''::text` |  |
| attachments | jsonb | sí | `'[]'::jsonb` |  |
| steps | jsonb | sí | `'[]'::jsonb` |  |
| engine | text |  |  |  |
| tokens_in | integer | sí | `0` |  |
| tokens_out | integer | sí | `0` |  |
| cost | numeric | sí | `0` |  |

## moods

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| day | date | sí |  |  |
| mood | integer | sí |  |  |
| energy | integer |  |  |  |
| tags | text[] | sí | `'{}'::text[]` |  |
| notes | text |  |  |  |

## notes

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| body | text | sí | `''::text` |  |
| kind | text | sí | `'nota'::text` |  |
| folder | text |  |  |  |
| tags | text[] | sí | `'{}'::text[]` |  |
| pinned | boolean | sí | `false` |  |

## notifications

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| body | text |  |  |  |
| kind | text | sí | `'info'::text` |  |
| link | text |  |  |  |
| read_at | timestamp with time zone |  |  |  |
| dedupe | text |  |  |  |

## passkeys

RLS activo sin políticas: sólo el servidor la lee.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | text | sí |  |  |
| user_id | uuid | sí |  | users |
| name | text | sí |  |  |
| public_key | bytea | sí |  |  |
| counter | bigint | sí | `0` |  |
| transports | text[] | sí | `'{}'::text[]` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| last_used | timestamp with time zone |  |  |  |

## pomodoros

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| day | date | sí |  |  |
| minutes | integer | sí |  |  |
| task_id | uuid |  |  | tasks |
| label | text |  |  |  |

## portfolio

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| url | text |  |  |  |
| image_url | text |  |  |  |
| description | text |  |  |  |
| tags | text[] | sí | `'{}'::text[]` |  |
| delivered_on | date |  |  |  |
| published | boolean | sí | `false` |  |

## projects

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| client_id | uuid |  |  | clients |
| scope | text | sí | `'negocio'::text` |  |
| status | text | sí | `'planificado'::text` |  |
| progress | integer | sí | `0` |  |
| budget | numeric(14,2) |  |  |  |
| starts_on | date |  |  |  |
| due_on | date |  |  |  |
| url | text |  |  |  |
| repo_url | text |  |  |  |
| description | text |  |  |  |

## recurring

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| client_id | uuid |  |  | clients |
| amount | numeric(14,2) | sí |  |  |
| currency | text | sí | `'GTQ'::text` |  |
| cycle | text | sí | `'mensual'::text` |  |
| next_charge | date |  |  |  |
| active | boolean | sí | `true` |  |

## rewards

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| description | text |  |  |  |
| cost | integer | sí | `100` |  |
| claimed_at | timestamp with time zone |  |  |  |

## routine_logs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| routine_id | uuid | sí |  | routines |
| day | date | sí |  |  |
| done | integer[] | sí | `'{}'::integer[]` |  |

## routines

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| moment | text | sí | `'mañana'::text` |  |
| steps | jsonb | sí | `'[]'::jsonb` |  |
| active | boolean | sí | `true` |  |

## savings

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| target | numeric(14,2) | sí |  |  |
| saved | numeric(14,2) | sí | `0` |  |
| currency | text | sí | `'GTQ'::text` |  |
| due_on | date |  |  |  |

## sessions

RLS activo sin políticas: sólo el servidor la lee.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí |  | users |
| token_hash | text | sí |  |  |
| user_agent | text |  |  |  |
| ip | text |  |  |  |
| method | text | sí | `'clave'::text` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| last_seen | timestamp with time zone | sí | `now()` |  |
| expires_at | timestamp with time zone | sí |  |  |

## shopping

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| qty | text |  |  |  |
| category | text |  |  |  |
| price | numeric(14,2) |  |  |  |
| done | boolean | sí | `false` |  |

## sleep_logs

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| day | date | sí |  |  |
| hours | numeric(4,2) | sí |  |  |
| bed_time | time without time zone |  |  |  |
| wake_time | time without time zone |  |  |  |
| quality | integer |  |  |  |
| notes | text |  |  |  |

## subscriptions

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| amount | numeric(14,2) | sí |  |  |
| currency | text | sí | `'GTQ'::text` |  |
| cycle | text | sí | `'mensual'::text` |  |
| next_charge | date |  |  |  |
| scope | text | sí | `'personal'::text` |  |
| active | boolean | sí | `true` |  |

## tasks

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| title | text | sí |  |  |
| notes | text |  |  |  |
| status | text | sí | `'pendiente'::text` |  |
| priority | integer | sí | `2` |  |
| due_at | timestamp with time zone |  |  |  |
| remind_at | timestamp with time zone |  |  |  |
| scope | text | sí | `'personal'::text` |  |
| estimate_min | integer |  |  |  |
| project_id | uuid |  |  | projects |
| goal_id | uuid |  |  | goals |
| tags | text[] | sí | `'{}'::text[]` |  |
| completed_at | timestamp with time zone |  |  |  |
| source | text | sí | `'usuario'::text` |  |

## transactions

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| kind | text | sí |  |  |
| amount | numeric(14,2) | sí |  |  |
| currency | text | sí | `'GTQ'::text` |  |
| rate | numeric(12,6) | sí | `1` |  |
| amount_gtq | numeric(14,2) |  | `round((amount * rate), 2)` |  |
| scope | text | sí | `'personal'::text` |  |
| day | date | sí |  |  |
| description | text |  |  |  |
| category_id | uuid |  |  | categories |
| account_id | uuid |  |  | accounts |
| to_account_id | uuid |  |  | accounts |
| client_id | uuid |  |  | clients |
| project_id | uuid |  |  | projects |
| source | text | sí | `'usuario'::text` |  |

## users

RLS activo sin políticas: sólo el servidor la lee.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| email | text | sí |  |  |
| name | text | sí |  |  |
| password_hash | text | sí |  |  |
| settings | jsonb | sí | `'{}'::jsonb` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |

## wishlist

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| name | text | sí |  |  |
| price | numeric(14,2) |  |  |  |
| currency | text | sí | `'GTQ'::text` |  |
| url | text |  |  |  |
| priority | integer | sí | `2` |  |
| status | text | sí | `'deseado'::text` |  |
| notes | text |  |  |  |

## workouts

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| day | date | sí |  |  |
| kind | text | sí |  |  |
| minutes | integer | sí |  |  |
| intensity | integer |  |  |  |
| calories | integer |  |  |  |
| notes | text |  |  |  |

## xp_events

RLS activo.

| Columna | Tipo | Obligatoria | Predeterminado | Referencia |
|---|---|---|---|---|
| id | uuid | sí | `gen_random_uuid()` |  |
| user_id | uuid | sí | `uid()` | users |
| is_demo | boolean | sí | `demo()` |  |
| created_at | timestamp with time zone | sí | `now()` |  |
| updated_at | timestamp with time zone | sí | `now()` |  |
| source | text | sí |  |  |
| source_id | text | sí |  |  |
| points | integer | sí |  |  |
| reason | text | sí |  |  |

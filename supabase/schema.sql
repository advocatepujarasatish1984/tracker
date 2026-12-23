-- Pujara Firm Tracker: run this once in Supabase (SQL Editor > New query > Run).
-- Closed to the public: only the tracker's server (api/sb.js), which asks for the office password, can reach the data.

create table if not exists public.docs (
  collection text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

alter table public.docs enable row level security;

drop policy if exists docs_read   on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;
drop policy if exists docs_open   on public.docs;
revoke all on public.docs from anon, authenticated, public;
grant select, insert, update, delete on public.docs to service_role;

-- Left over from the earlier sign-in version; no longer used.
drop function if exists public.tracker_role();
drop table if exists public.members;

-- Pujara Firm Tracker: run this once in Supabase (SQL Editor > New query > Run).
-- Open access: there is no sign-in, so anyone who has the site address can read and change everything.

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
create policy docs_open on public.docs for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.docs to anon, authenticated;

-- Left over from the earlier sign-in version; no longer used.
drop function if exists public.tracker_role();
drop table if exists public.members;

-- Live updates between people who have the tracker open.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; when undefined_object then null; end $$;

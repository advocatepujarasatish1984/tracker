-- Pujara Firm Tracker: run this once in Supabase (SQL Editor > New query > Run).
-- Before running, change the email on the last line to the owner's login email.

create table if not exists public.members (
  email text primary key,
  role  text not null default 'staff' check (role in ('owner','staff'))
);

create table if not exists public.docs (
  collection text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

create or replace function public.tracker_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where lower(email) = lower(auth.jwt() ->> 'email')
$$;

alter table public.members enable row level security;
alter table public.docs    enable row level security;

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

-- Staff and owner see and change everything except the "private" collection
-- (Aadhaar, PAN, home address, salary account), which only the owner can touch.
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (public.tracker_role() = 'owner' or (public.tracker_role() = 'staff' and collection <> 'private'));

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated
  with check (public.tracker_role() = 'owner' or (public.tracker_role() = 'staff' and collection <> 'private'));

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.tracker_role() = 'owner' or (public.tracker_role() = 'staff' and collection <> 'private'))
  with check (public.tracker_role() = 'owner' or (public.tracker_role() = 'staff' and collection <> 'private'));

-- Staff may delete only activity lines and expense entries; the owner may delete anything.
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated
  using (public.tracker_role() = 'owner' or (public.tracker_role() = 'staff' and collection in ('activity','expenses')));

-- Live updates between people who have the tracker open.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- The owner. Add staff later with:  insert into public.members (email, role) values ('name@example.com', 'staff');
insert into public.members (email, role) values ('OWNER-EMAIL-HERE', 'owner')
on conflict (email) do update set role = excluded.role;

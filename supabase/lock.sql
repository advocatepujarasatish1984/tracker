-- Closes the database to everyone except the tracker's own server, which asks for the office password.
-- Run once in Supabase (SQL Editor > New query > Run), AFTER signing in with the password works on the live site.
-- No data is changed. To undo, run the "create policy" and "grant" lines of an older schema.sql.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'docs' loop
    execute format('drop policy %I on public.docs', p.policyname);
  end loop;
end $$;
alter table public.docs enable row level security;
revoke all on public.docs from anon, authenticated, public;
grant select, insert, update, delete on public.docs to service_role;

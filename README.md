# Adv. Satish Pujara – Task Tracker

The firm's task tracker as a website: hosted on Vercel, data in Supabase.

**Sign-in:** one office password, kept in Vercel as `TRACKER_PASSWORD` (at least 12 characters). Everyone who knows it can
read and change everything. A device stays signed in for 30 days. To change the password, change the variable and redeploy;
that signs everybody out.

## Files

- `index.html` – the tracker. It started as the Claude artifact's page and is now changed here directly.
- `supabase-shim.js` – the link between the page and Supabase.
- `api/login.js`, `api/_auth.js` – check the office password.
- `supabase/schema.sql` – the table and its access rule. Run once in Supabase.
- `api/sb.js` – passes database requests on to Supabase for signed-in people, adding the secret key on the server.
- `supabase/lock.sql` – closes a database that was set up before the password existed. Run once.

## One-time setup

1. **Supabase → SQL Editor**: paste `supabase/schema.sql` and run it.
2. **Vercel → Project → Settings → Environment Variables**: set `TRACKER_PASSWORD`. Variables ending in `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) must also exist (the Supabase–Vercel integration adds them).
   Redeploy after any change. Never put the password or the secret key in this repository.

## Publishing

Changes are pushed to the `main` branch. If Vercel's production branch is `main`, each push goes live on its own;
otherwise promote the newest build in Vercel (Deployments → ⋯ → Promote to Production).

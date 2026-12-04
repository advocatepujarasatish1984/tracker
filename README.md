# Adv. Satish Pujara – Task Tracker

The firm's task tracker as a website: hosted on Vercel, data in Supabase, sign-in required.

## Files

- `index.html` – the tracker (same page as the Claude artifact).
- `supabase-shim.js` – sign-in screen and the link between the page and Supabase.
- `api/config.js` – gives the page the Supabase URL and public key from Vercel's environment variables.
- `supabase/schema.sql` – tables and access rules. Run once in Supabase.
- `vendor/` – the Supabase browser library.

## One-time setup

1. **Supabase → SQL Editor**: open `supabase/schema.sql`, replace `OWNER-EMAIL-HERE` with the owner's email, run it.
2. **Supabase → Authentication → Users → Add user**: create the owner (same email) with a password. Tick "Auto confirm user".
3. **Vercel → Project → Settings → Environment Variables**: `SUPABASE_URL` and `SUPABASE_ANON_KEY` must exist
   (the Supabase–Vercel integration adds them). Redeploy after adding them.

## Adding staff

1. Supabase → Authentication → Users → Add user (email + password).
2. Supabase → SQL Editor: `insert into public.members (email, role) values ('name@example.com', 'staff');`

Staff see and edit everything except Aadhaar, PAN, home address and salary details, and cannot delete tasks or contacts.
To sign out on a shared computer, open the site address with `?signout` at the end.

`index.html` is the artifact's page byte for byte, plus two `<script>` lines that load Supabase.

# Adv. Satish Pujara – Task Tracker

The firm's task tracker as a website: hosted on Vercel, data in Supabase.

**There is no sign-in.** Anyone who has the site address can read and change everything, so share the address only with the office.

## Files

- `index.html` – the tracker. It started as the Claude artifact's page and is now changed here directly.
- `supabase-shim.js` – the link between the page and Supabase.
- `api/config.js` – gives the page the Supabase URL and public key from Vercel's environment variables.
- `app/` – the phone app: name and colours (`manifest.webmanifest`), icons, phone layout, install help and the "no internet" page.
- `app/wa-parse.js` – reads a copied WhatsApp message for the "Paste from WhatsApp" button. Test: `node --test tests/wa-parse.test.js`.
- `sw.js` – lets phones install the site as an app. It keeps no tasks or client details on the phone.
- `supabase/schema.sql` – the table and its access rule. Run once in Supabase.
- `api/sb.js` – passes database requests through the site, for networks that block supabase.co.

## One-time setup

1. **Supabase → SQL Editor**: paste `supabase/schema.sql` and run it.
2. **Vercel → Project → Settings → Environment Variables**: a variable ending in `SUPABASE_URL` and one ending in
   `SUPABASE_ANON_KEY` must exist (the Supabase–Vercel integration adds them). Redeploy after adding them.

## Publishing

Changes are pushed to the `main` branch. If Vercel's production branch is `main`, each push goes live on its own;
otherwise promote the newest build in Vercel (Deployments → ⋯ → Promote to Production).

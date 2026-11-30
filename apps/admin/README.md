# MEME MASTER — Admin (Next.js)

**Status: SKELETON ONLY — Stage 1 Step 1.** No dashboard, no auth, no data.

## What exists here
- `src/app/page.tsx` — redirects to `/login`.
- `src/app/login/page.tsx` — login form UI only. Submitting shows an honest
  "Admin login connects to Supabase in Step 3 — not wired yet" message.
  No authentication happens, no credentials are hard-coded, no fake success.
- `src/lib/supabase.ts` — lazy Supabase client, created only from
  `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` env vars.
  Throws a clear error if they are missing. No secrets in this app.
- `src/app/globals.css` — minimal skeleton styles.

## What does NOT exist yet
- Dashboard sections (Overview, Users, Meme Library, Questions, … — 15 sections, Step 3+).
- Supabase Auth / role-based access (Step 3).
- Any real data — no fake analytics, no placeholder rows presented as real.

## Run (after root `npm install` by the parent)
```bash
npm run dev      # from apps/admin, or: npm run dev --workspace=admin
npm run typecheck
npm run build
```

Env vars (see root `.env.example`): copy it to `.env.local` and fill in
the Supabase URL + anon key. Never put `SUPABASE_SERVICE_ROLE_KEY` here.

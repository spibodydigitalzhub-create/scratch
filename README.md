# Scratch Public — by Spibody Digitalz Hub

**Your second self. Built from scratch. Working while you sleep.**

Deployable public version of Scratch: landing page, accounts, person-like chat
and voice call, story, documents, goals + money, work + approvals, Cloud
Browser UI, connections centre, privacy centre, Billing in dollars ($9/month
Pro), theme toggle, feedback comments, installable PWA.

Architecture (same proven pattern as Konkomba AI):

- Static frontend: `index.html`, `styles.css`, `app.js`, PWA `manifest.webmanifest` + `sw.js`
- Backend: **single** `api/index.go` (only file in `api/`) — Vercel Go function, standard library only
- AI: Gemini API for chat, recorded-audio speech-to-text, and young neural TTS voices
- Database: Neon Postgres (free tier) via `DATABASE_URL`; schema in `migrations.sql`
  (API also creates tables automatically on first auth/data request)
- Email password reset: Resend or Brevo
- Payments: Paystack-ready checkout + verified webhook (honest not-live until keys added)
- Cloud Browser: separate worker service, contract in `browser-worker/README.md`
  (honest stub included; production needs a Playwright/Chromium host)

No secrets in code. Keys live only in Vercel environment variables.
Never paste keys into chat or GitHub.

---

## Founder checklist (exact order)

### 1. GitHub repo
1. Create a new GitHub repository, e.g. `scratch-public` (private is fine).
2. Upload **all files in this package**, keeping folders exactly:
   `api/index.go` must be the only file inside `api/`.
3. Confirm `index.html`, `app.js`, `styles.css`, `vercel.json`, `go.mod` are at repo root.

### 2. Free database (Neon)
1. Create a free Neon project (neon.tech), database `scratch`.
2. Copy the connection string. You will paste it **only** into Vercel env vars.
3. Optional: run `migrations.sql` in Neon SQL editor (API also auto-creates tables).

### 3. Gemini API key
1. In Google AI Studio, create an API key for Scratch.
2. Keep it for Vercel env vars only. Set a billing alert/quota in Google Cloud.

### 4. Vercel project
1. Import the GitHub repo into Vercel. Framework preset: **Other**. No build command.
2. Project → Settings → Environment Variables. Add (Production + Preview):
   - `GEMINI_API_KEY` = your key (you enter it yourself)
   - `DATABASE_URL` = Neon connection string
   - `APP_URL` = `https://scratch.spibody.online`
   - `SESSION_SECRET` = a long random string you generate
   - Optional now: `RESEND_API_KEY` or `BREVO_API_KEY`, `EMAIL_FROM`
   - Later: `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`
   - Later: `BROWSER_WORKER_URL`, `BROWSER_WORKER_TOKEN`
   - Optional OAuth later: `GOOGLE_CLIENT_ID/SECRET`, `MICROSOFT_*`, `META_*`, `SLACK_*`, `GITHUB_*`
3. Deploy.

### 5. Domain `scratch.spibody.online`
1. Vercel → Project → Settings → Domains → Add `scratch.spibody.online`.
2. Vercel shows the exact DNS record. At Namecheap (spibody.online → Advanced DNS) add:
   - Type: `CNAME`, Host: `scratch`, Value: the target Vercel shows
     (usually `cname.vercel-dns.com`), TTL: Automatic.
   - Use the exact value Vercel displays if it differs.
3. Wait for Vercel to show the domain as Valid, HTTPS automatic.

### 6. Verify (in order)
1. Open `https://scratch.spibody.online/api/health`
   → `geminiApi:true, database:true` (email/payments/browser may be false at first).
2. Register an account, log out, log back in.
3. Chat: “Hello Scratch, what can you do?” → real Gemini API reply.
4. Voice call in **Chrome**: allow microphone, speak one sentence,
   check transcript + young voice reply matching the person.
5. Create a document, a goal, a money entry. Toggle light/dark.
6. Password reset email (after Resend/Brevo key + verified sender domain).
7. Billing shows Pro $9; checkout stays honest not-live until Paystack keys added.
8. Cloud Browser shows honest worker-required state until worker deployed.

### 7. Pilot users
1. Invite 5 pilot users. Watch feedback comments and failures daily.
2. Gate from Phase 0 listening still applies: same top pain, willingness to pay,
   then open Pro payments.

---

## Environment variables

See `.env.example`. Required for full public launch: `GEMINI_API_KEY`,
`DATABASE_URL`, `APP_URL`, `SESSION_SECRET`. Email, payments, browser worker
and OAuth providers can be added one by one; the app states each honestly
until configured.

## Local development

```bash
go run ./dev          # http://localhost:8080 (static + /api)
node --check app.js   # JS syntax
```

Without keys, health reports config honestly, chat returns setup-required
reply, auth returns setup-required, browser returns worker-required.
Nothing is faked.

## Costs: free first, what costs later

Free tiers can carry launch: Vercel Hobby, Neon free, Gemini API free quota
(check current limits), Resend/Brevo free email, GitHub.
Costs appear with scale: Gemini API usage beyond quota (chat + STT + TTS
volume), browser worker host (Chromium needs a real container/VPS — main
fixed cost), database/storage growth, email volume, Paystack transaction fees.
Pro at $9/month must cover AI + browser minutes per user; enforce plan limits
before opening payments widely.

## Honest limits in this package

- Cloud Browser needs the production Playwright worker deployed; stub proves
  the contract only. WhatsApp QR / live screenshots come from that worker.
- OAuth connections are ready-states; each provider app must be created and
  approved by that provider before connect buttons go live.
- Payments need Paystack account + USD settings + keys; webhook upgrades plan.
- Voice quality depends on Gemini API TTS availability/quota; device voice is
  the fallback and is labelled as such.
- Account deletion is local + support-assisted until self-service server
  deletion endpoint is added; export/delete-by-type work now.

---

## Logo + installable PWA

Logo: orange **S** path (building from scratch), two white heads (you + your
second self), black scratch cut. Vector master `assets/logo.svg`
(`assets/icon.svg` same mark, `assets/icon-maskable.svg` padded full-bleed).
PNG icons in `assets/icons/` (192, 512, maskable 192/512, Apple touch 180,
favicons + `.ico`, shortcut icons). Regenerate with
`python3 tools/generate_icons.py` (needs Pillow).

PWA: `manifest.webmanifest` (name/short_name Scratch, standalone, portrait,
orange theme `#ff7a1a`, black background `#0b0b0f`, start `/?source=pwa`,
Chat/Call/Browser shortcuts), splash screen with logo, install prompt
(Android `beforeinstallprompt` button, iOS Share → Add to Home Screen
instructions, dismiss remembered 14 days, manual install entry in
Menu/Settings/Profile), service worker `sw.js` v2 (offline shell,
stale-while-revalidate static assets, update prompt, **never caches
`/api/` or private data**).

Founder install test (Chrome Android, after deploy):
1. Open `https://scratch.spibody.online` in Chrome. Splash shows logo.
2. Tap **Install Scratch** on landing (or Chrome menu → Install app).
3. Confirm install. Scratch logo appears on home screen.
4. Open from logo: full-screen, no browser bar, splash then app.
5. Long-press logo: Chat / Call / Browser shortcuts appear; each opens
   that screen (sign in first if needed).
6. Turn on airplane mode, reopen: shell loads offline; chat/API honestly
   needs internet.
7. After a new deploy, reopen: "New Scratch version ready" → Update.

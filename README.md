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
- Cloud Browser: separate worker service deployed later on a Playwright/Chromium
  host (not part of this Vercel package; honest worker-required state until then)

No secrets in code. Keys live only in Vercel environment variables.
Never paste keys into chat or GitHub.

---

## Founder checklist (exact order)

### 1. GitHub repo
1. Create a new GitHub repository named `scratch` (private is fine).
2. Upload the **contents** of this package (not the zip, not a wrapper
   folder), keeping folders exactly. **Do not flatten files**: if every file
   lands at repo root, the site breaks (logo/icons 404) and stray Go files
   break the build. On phone, upload folder by folder, or use GitHub
   "Create new file" and type the path (e.g. `assets/logo.svg`) — typing `/`
   in the filename creates the folder.
3. Exact repo root structure must be:

   ```
   api/index.go            <- only file inside api/
   assets/logo.svg
   assets/icon.svg
   assets/icon-maskable.svg
   assets/og-image.png
   assets/icons/           <- all PNG icons + favicon.ico inside here
   index.html
   app.js
   styles.css
   sw.js
   manifest.webmanifest
   vercel.json
   go.mod
   .vercelignore
   README.md               (optional, ignored by Vercel)
   migrations.sql          (optional, ignored by Vercel)
   .env.example            (optional, ignored by Vercel)
   ```

4. There must be **no `main.go` and no `generate_icons.py` at repo root**.
   If they exist from an earlier flattened upload, delete them in GitHub
   (open file → trash icon → commit), delete root copies of `logo.svg`,
   `icon.svg`, `icon-maskable.svg`, then re-upload the whole `assets/`
   folder and replace `vercel.json` with the one in this package, then
   redeploy in Vercel.

### 2. Free database (Neon)
1. Create a free Neon project (neon.tech), database `scratch`.
2. Copy the connection string. You will paste it **only** into Vercel env vars.
3. Optional: run `migrations.sql` in Neon SQL editor (API also auto-creates tables).

### 3. Gemini API key
1. In Google AI Studio, create an API key for Scratch.
2. Keep it for Vercel env vars only. Set a billing alert/quota in Google Cloud.

### 4. Vercel project
1. Import the GitHub repo into Vercel. Project Settings → Build and
   Deployment: Framework Preset **Other** (not Go — a root `main.go`
   makes Vercel run a Go server that hijacks `/`; `vercel.json` also
   forces `"framework": null`), Root Directory **`./`**, Build Command
   blank/default, Output Directory blank/default (`vercel.json` sets
   `"."` so the static frontend at repo root is served). No build command.
   Routing: `vercel.json` rewrites `/api/:path*` to the Go function with
   the endpoint preserved as `?__scratch_path=:path*`, and all other
   paths fall back to `index.html` (real static files are served first).
2. Project → Settings → Environment Variables. Add (Production + Preview):
   - `GEMINI_API_KEY` = your key (you enter it yourself)
   - `DATABASE_URL` = Neon connection string
   - `APP_URL` = `https://scratch.spibody.online`
   - `SESSION_SECRET` = a long random string you generate
   - Optional now: `RESEND_API_KEY` or `BREVO_API_KEY`, `EMAIL_FROM`
   - Later: `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`
   - Later: `BROWSER_WORKER_URL`, `BROWSER_WORKER_TOKEN`
   - Account connections: `CONNECTIONS_ENCRYPTION_KEY` (long random secret, 32+ chars) plus per-provider `GOOGLE_CLIENT_ID/SECRET`, `MICROSOFT_*`, `META_*`, `SLACK_*`, `GITHUB_*` (see Account connections below)
3. Deploy.

### 5. Domain `scratch.spibody.online`
1. Vercel → Project → Settings → Domains → Add `scratch.spibody.online`.
2. Vercel shows the exact DNS record. At Namecheap (spibody.online → Advanced DNS) add:
   - Type: `CNAME`, Host: `scratch`, Value: the target Vercel shows
     (usually `cname.vercel-dns.com`), TTL: Automatic.
   - Use the exact value Vercel displays if it differs.
3. Wait for Vercel to show the domain as Valid, HTTPS automatic.

### 6. Verify (in order)
1. Open the deployment root (`https://scratch-five-tau.vercel.app/` or
   the domain) → Scratch landing page, **not** a file listing
   (`___vc/`, `executable`, `user-server` means a root `main.go` /
   Go preset is still hijacking `/` — delete root `main.go`, set
   Framework Preset to Other, redeploy).
2. Open `https://scratch.spibody.online/api/health`
   → `geminiApi:true, database:true` (email/payments/browser may be false at first).
3. Register an account, log out, log back in.
4. Chat: “Hello Scratch, what can you do?” → real Gemini API reply.
5. Voice call in **Chrome**: allow microphone, speak one sentence,
   check transcript + young voice reply matching the person.
6. Create a document, a goal, a money entry. Toggle light/dark.
7. Password reset email (after Resend/Brevo key + verified sender domain).
8. Billing shows Pro $9; checkout stays honest not-live until Paystack keys added.
9. Cloud Browser shows honest worker-required state until worker deployed.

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
- Account connections are real OAuth (Google, GitHub, Microsoft, Slack,
  Meta) once the founder creates each provider app and adds its keys +
  `CONNECTIONS_ENCRYPTION_KEY` in Vercel. Until then Connect honestly
  opens founder setup steps. Meta Instagram/Pages permissions need App
  Review; Threads needs its own Threads app/API. LinkedIn/WhatsApp/X/
  YouTube stay Cloud Browser and need the worker host.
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
favicons + `.ico`, shortcut icons).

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


## Account connections (OAuth, read-only first)

Scratch connects Google (Gmail + Calendar + Drive in one consent), GitHub,
Microsoft (Outlook mail + calendar), Slack and Meta (Facebook/Instagram/
Threads where Meta permissions allow) with the authorization-code flow,
state nonce and PKCE where supported. Tokens are AES-GCM encrypted in
Neon with `CONNECTIONS_ENCRYPTION_KEY`; without that key nothing is stored
and Connect shows founder setup steps. Read-only scopes first: chat can
check email, calendar, Drive files and GitHub repos/issues. Drafts need
owner approval; nothing sends or posts in v13. Disconnect revokes at the
provider where supported and deletes stored tokens.

Exact redirect URIs to paste into each provider app (add both hosts when
the custom domain is live):

- Google: `https://scratch-five-tau.vercel.app/api/connections/google/callback`
  and `https://scratch.spibody.online/api/connections/google/callback`
- GitHub: `https://scratch-five-tau.vercel.app/api/connections/github/callback`
  and `https://scratch.spibody.online/api/connections/github/callback`
- Microsoft: `https://scratch-five-tau.vercel.app/api/connections/microsoft/callback`
  and `https://scratch.spibody.online/api/connections/microsoft/callback`
- Slack: `https://scratch-five-tau.vercel.app/api/connections/slack/callback`
  and `https://scratch.spibody.online/api/connections/slack/callback`
- Meta: `https://scratch-five-tau.vercel.app/api/connections/meta/callback`
  and `https://scratch.spibody.online/api/connections/meta/callback`

Environment variables (Vercel only, never chat/GitHub):
`CONNECTIONS_ENCRYPTION_KEY`, `APP_URL`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`,
`MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `SLACK_CLIENT_ID`,
`SLACK_CLIENT_SECRET`, `META_APP_ID`, `META_APP_SECRET`.
In the app, Menu → Connections → Connect shows the same steps per provider
in phone-simple order, Google first.

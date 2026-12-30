# Scratch connectors & cloud browser — setup
## Google (Gmail, Calendar, Drive) — already implemented in api/index.go
OAuth flow: GET /api/connections, POST /api/connections/google/start, GET /api/connections/google/callback, POST .../disconnect|check, GET /api/connections/read?kind=email|calendar|drive. Tokens AES-encrypted (CONNECTIONS_ENCRYPTION_KEY), read-only scopes, honest not-configured state.
Setup (founder only, never paste secrets in chat/GitHub):
1. Google Cloud Console: enable Gmail API, Calendar API, Drive API.
2. OAuth consent screen + Web client. Authorized redirect URIs (exact):
   https://scratch.spibody.online/api/connections/google/callback
   https://<your-vercel-domain>/api/connections/google/callback
3. Vercel env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, CONNECTIONS_ENCRYPTION_KEY (32+ random chars), DATABASE_URL, APP_URL=https://scratch.spibody.online. Redeploy.
4. Note: gmail/calendar/drive readonly are sensitive scopes — Google verification needed for public users; test users work before verification.
## Cloud browser worker contract (honest: not live until deployed)
Scratch (Vercel) -> POST BROWSER_WORKER_URL/tasks {instruction,url,userId} with Bearer BROWSER_WORKER_TOKEN; worker (Playwright/Chromium on Render/Railway/Fly/VPS) returns {id,status,statusLabel,steps,screenshot}; GET /tasks/:id polls; POST /tasks/:id/action {action:approve|cancel|instruct}. Worker must stop before send/post/submit/buy/delete and wait for approval, never store passwords in chat, isolate per-user browser contexts. Until BROWSER_WORKER_URL is set, UI shows worker-not-connected — no fake browsing.
## Performance notes v14
Versioned shell v14, network-first code, stale-while-revalidate images, lazy/decoded images, debounced search+sync, reduced-motion support.

## Live search (v15)
Chat auto-detects current questions (today/latest/trending/news/price/weather/jobs/score/etc.) on client and server and uses Gemini Google Search grounding (`google_search` tool) with source links. No new env var: uses existing `GEMINI_API_KEY` (optional `GEMINI_MODEL`). Note: grounding may incur Google charges/quota per search query on paid tiers; only triggered for current-info questions to limit cost. If grounding returns no sources, Scratch says live search is unavailable and answers from knowledge without claiming currency.
People portraits: `assets/people/{amara,kwame,noa}.webp` are AI-generated fictional photorealistic portraits (640px, ~25KB each), labelled AI companion in UI.

## v17: daily briefing, firing reminders, worker scaffold
- Daily briefing card (chat empty state + Morning brief view): goals due, reminders today, money this month (tracked entries, not bank balance), connector status from GET /api/connections, live-search chips. Honest empty states; device mode says connectors need an account.
- Reminders: create in Morning brief form or chat ("Remind me tomorrow at 7am to ..."), list/done/snooze/cancel; persisted localStorage + synced via existing work namespace when logged in. Exact-time timer + 30s check + visibility check; device notification via service worker registration.showNotification with Done/Snooze actions (notificationclick in sw.js). LIMIT: no push server/VAPID yet, so alerts while app fully closed are not promised; due reminders surface on reopen.
- Cloud browser worker: real scaffold in worker/ (Playwright server.mjs, Dockerfile, render.yaml, railway.json, fly.toml, README with deploy steps). Queue + per-task isolated context + screenshots + approval gates; never send/post/submit/buy/delete/login. Deploy worker, then set BROWSER_WORKER_URL + BROWSER_WORKER_TOKEN (same token both sides) in Vercel and redeploy. Until then UI shows worker-not-connected.

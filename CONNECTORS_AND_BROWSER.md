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

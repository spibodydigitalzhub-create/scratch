# Scratch Cloud Browser worker

Real Playwright/Chromium service. Scratch on Vercel cannot run a browser, so
this runs separately. Until it is deployed and `BROWSER_WORKER_URL` is set in
Vercel, the app honestly shows **“Worker not connected”** and does not fake
browsing (live search in chat still works without it).

## Contract
Called only by the Scratch API proxy (`api/index.go`), never by user browsers.

| Route | Body / result |
|---|---|
| `GET /health` | `{ok, playwright, queued, running}` |
| `POST /tasks` | `{instruction,url,userId,approvalPolicy}` → `201 {ok,task}` |
| `GET /tasks/:id` | `{ok,task:{id,status,statusLabel,steps,screenshot,report,approval,url,title}}` |
| `POST /tasks/:id/action` | `{action:"approve"\|"cancel"\|"instruct",instruction}` |

Auth on every route except `/health`:
`Authorization: Bearer $BROWSER_WORKER_TOKEN`. Without the token set the
worker returns 503 — it never runs open.

Statuses: `queued → running → done | waiting_approval | waiting_owner |
failed | cancelled`. One task runs at a time (queue, `WORKER_MAX_QUEUE`),
each in an isolated browser context (no shared cookies). Tasks/screenshots
expire after 30 minutes.

## Safety / approval gates
- Navigates, reads text and screenshots only.
- Never clicks send/post/submit/buy/delete, fills passwords, logs in as the
  user, or solves CAPTCHAs.
- Consequential-sounding instructions pause at `waiting_approval`.
  Approving records consent and waits for an exact safe next instruction —
  it does **not** auto-complete the consequential action.
- No credentials are accepted or stored. Sites needing login need a future
  owner-takeover flow; do not add password handling here.

## Deploy (pick one)
Generate a long random token first; use the **same** value on the worker and
in Vercel as `BROWSER_WORKER_TOKEN`. Never paste it in chat/GitHub.

### Render
New → Blueprint → this repo (`worker/render.yaml`), or Web Service with
Root Directory `worker`, Runtime Docker. Set `BROWSER_WORKER_TOKEN`.
Note: free/starter instances sleep — first task may be slow to wake.

### Railway
New service from repo, Dockerfile path `worker/Dockerfile`
(`worker/railway.json` included). Set `BROWSER_WORKER_TOKEN`, generate a
public domain.

### Fly.io
From `worker/`: `fly launch --no-deploy` (keep `fly.toml`), then
`fly secrets set BROWSER_WORKER_TOKEN=...` and `fly deploy`.
1 GB RAM minimum for Chromium.

### VPS / local
```sh
cd worker && npm install && npx playwright install --with-deps chromium
BROWSER_WORKER_TOKEN=... npm start   # listens on $PORT (8787)
```

## Connect Scratch (Vercel)
Project → Settings → Environment Variables, then redeploy:
- `BROWSER_WORKER_URL=https://<worker-host>` (no trailing path)
- `BROWSER_WORKER_TOKEN=<same token as worker>`

Verify: `GET https://<worker-host>/health` shows `playwright:true`, then in
Scratch open Cloud Browser and task it with a public site — screenshot and
page text should appear. Consequential wording should pause for approval.

## Limits
Single-instance in-memory queue (restart loses tasks), one browser at a
time, screenshot polling (not live video), no login/session persistence.
Scale-out needs Redis/queue + per-user persistent contexts — future work.

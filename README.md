# Scratch Cloud Browser Worker

The public app never fakes browsing. Real browsing runs in this separate worker
service because Vercel serverless functions cannot hold a live browser session.

## Contract (implemented by `stub.mjs` honestly, replace with Playwright service)

Auth: `Authorization: Bearer $BROWSER_WORKER_TOKEN` on every request.

- `POST /tasks` `{instruction,url,userId,approvalPolicy}`
  -> `{ok:true, task:{id,status:"running",title,url,steps:[],screenshot:null,updatedAt}}`
- `GET /tasks/:id`
  -> `{ok:true, task:{id,status,title,url,steps,screenshot,report,approval,updatedAt}}`
  - `status`: `running | waiting_owner | done | failed | cancelled`
  - `screenshot`: data URL or signed image URL of the *actual* current page,
    refreshed each step (WhatsApp QR must be scannable and refresh).
  - `approval`: when the next action sends/posts/submits/buys/deletes/reacts,
    set `{description, exactContent}` and status `waiting_owner`. Do not act
    until `POST /tasks/:id/action {action:"approve"}`.
- `POST /tasks/:id/action` `{action:"approve|cancel|instruct",instruction?}`

## Production worker requirements

- Playwright/Chromium, one isolated browser context per user/task.
- Owner-approved sign-in only; never collect passwords in chat; use secure
  credential vault / provider OAuth / QR scan by owner (WhatsApp).
- Screenshot every step + heartbeat at least every 5 seconds; timeout with
  plain failure + retry; respect site rate limits; stop on blocks/CAPTCHA and
  ask owner (screenshot + exact step). No bypassing access controls.
- Session storage encrypted, per user, deletable from Privacy centre.

## Free/cheap hosting options to evaluate

A small VPS or container host that allows Chromium (browser workers do not fit
most free serverless tiers). Budget for this separately; it is the main running
cost after AI usage. Start with one small instance for pilot users, queue tasks,
one task per user at a time.

## Run the stub (interface test only)

```bash
BROWSER_WORKER_TOKEN=dev-token node browser-worker/stub.mjs
# then set BROWSER_WORKER_URL=http://localhost:8787 for local API testing
```

The stub returns honest `waiting_owner`/`failed` states. It does not browse.

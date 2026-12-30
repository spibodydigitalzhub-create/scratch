// Scratch Cloud Browser worker — real Playwright/Chromium, approval-gated.
// Contract (called only by the Scratch API proxy, never by browsers):
//   GET  /health                  -> {ok, playwright, queue}
//   POST /tasks {instruction,url,userId,approvalPolicy}
//   GET  /tasks/:id               -> {ok, task:{id,status,statusLabel,steps,screenshot,report,approval,url}}
//   POST /tasks/:id/action {action:"approve"|"cancel"|"instruct", instruction}
// Auth: Authorization: Bearer $BROWSER_WORKER_TOKEN (required in production).
// Safety: navigates + reads + screenshots only. It NEVER clicks submit/send/
// post/buy/delete, fills passwords, or solves CAPTCHAs. Consequential intent
// pauses at waiting_approval; approving records consent and stops for the
// owner to take over / instruct a safe next navigation — it does not fake
// completing the consequential action.
import http from "node:http";
import { randomUUID } from "node:crypto";

const PORT = +(process.env.PORT || 8787);
const TOKEN = process.env.BROWSER_WORKER_TOKEN || "";
const MAX_QUEUE = +(process.env.WORKER_MAX_QUEUE || 20);
const NAV_TIMEOUT = +(process.env.WORKER_NAV_TIMEOUT_MS || 30000);
const TASK_TTL_MS = 30 * 60 * 1000;

let chromium = null, playwrightError = "";
try { ({ chromium } = await import("playwright")); }
catch (e) { playwrightError = "Playwright not installed. Run: npm install && npx playwright install chromium"; }

const tasks = new Map();
const queue = [];
let running = false, browser = null;

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};
const now = () => new Date().toISOString();
function publicTask(t) {
  const { context, page, ...rest } = t;
  return rest;
}
function step(t, label) { t.steps.push(label); t.updatedAt = now(); }

const CONSEQUENTIAL = /\b(send|post|submit|buy|purchase|pay|delete|remove|apply|sign ?up|log ?in|password|transfer|book|order|react|like|comment|message|email)\b/i;

function targetUrl(instruction, url) {
  const raw = (url || "").trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(raw)) return "https://" + raw;
  const m = String(instruction || "").match(/https?:\/\/\S+|[\w-]+(\.[\w-]+)+(\/\S*)?/);
  if (m) return /^https?:\/\//i.test(m[0]) ? m[0] : "https://" + m[0];
  return "https://duckduckgo.com/?q=" + encodeURIComponent(instruction || "");
}

async function getBrowser() {
  if (!chromium) throw new Error(playwrightError);
  if (!browser || !browser.isConnected())
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  return browser;
}

async function snapshot(t) {
  if (!t.page) return;
  try {
    const buf = await t.page.screenshot({ type: "jpeg", quality: 55 });
    t.screenshot = "data:image/jpeg;base64," + buf.toString("base64");
    t.url = t.page.url();
    t.title = await t.page.title().catch(() => t.title || "");
  } catch {}
}

async function runTask(t) {
  t.status = "running"; t.statusLabel = "Opening browser…"; step(t, "Opening isolated browser context");
  try {
    const b = await getBrowser();
    t.context = await b.newContext({ viewport: { width: 1280, height: 800 } }); // per-task isolation, no shared cookies
    t.page = await t.context.newPage();
    const dest = targetUrl(t.instruction, t.requestedUrl);
    step(t, "Opening " + dest);
    await t.page.goto(dest, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT });
    await t.page.waitForTimeout(800);
    await snapshot(t);
    const text = (await t.page.evaluate(() => document.body?.innerText || "").catch(() => ""))
      .replace(/\s+/g, " ").trim().slice(0, 2000);
    t.report = text ? ("Page: " + (t.title || dest) + "\n" + text) : "Page loaded; no readable text found.";
    step(t, "Page loaded and screenshot taken");
    if (CONSEQUENTIAL.test(t.instruction)) {
      t.status = "waiting_approval"; t.statusLabel = "Approval needed before any consequential action";
      t.approval = { description: "Scratch has only opened and read the page. Approve to record consent, then instruct the exact next step. Scratch will not send, post, submit, buy, delete or enter passwords itself." };
      step(t, "Paused for owner approval (nothing sent/submitted)");
    } else {
      t.status = "done"; t.statusLabel = "Done — page read";
      step(t, "Task complete");
      await closeTask(t);
    }
  } catch (e) {
    t.status = "failed"; t.statusLabel = "Browser task failed";
    t.report = String(e.message || e).slice(0, 500);
    step(t, "Failed: " + t.report);
    await closeTask(t);
  }
  t.updatedAt = now();
}

async function closeTask(t) {
  try { await t.context?.close(); } catch {}
  t.context = null; t.page = null;
}

async function pump() {
  if (running) return;
  const t = queue.shift();
  if (!t) return;
  running = true;
  try { if (t.status !== "cancelled") await runTask(t); }
  finally { running = false; pump(); }
}

setInterval(() => { // expire old tasks + screenshots (memory hygiene)
  const cutoff = Date.now() - TASK_TTL_MS;
  for (const [id, t] of tasks)
    if (new Date(t.updatedAt).getTime() < cutoff && ["done", "failed", "cancelled"].includes(t.status)) tasks.delete(id);
}, 60000).unref();

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/health")
    return json(res, 200, { ok: true, service: "scratch-browser-worker", playwright: !!chromium, error: playwrightError || undefined, queued: queue.length, running });
  if (!TOKEN) return json(res, 503, { ok: false, error: "worker_not_configured", message: "Set BROWSER_WORKER_TOKEN on the worker and the same value in Vercel." });
  if (req.headers.authorization !== `Bearer ${TOKEN}`)
    return json(res, 401, { ok: false, error: "unauthorized", message: "Bad worker token." });

  let body = "";
  for await (const c of req) { body += c; if (body.length > 1e6) return json(res, 413, { ok: false, message: "Body too large" }); }
  let data = {};
  try { data = body ? JSON.parse(body) : {}; } catch { return json(res, 400, { ok: false, message: "Invalid JSON" }); }

  if (req.method === "POST" && url.pathname === "/tasks") {
    if (queue.length >= MAX_QUEUE) return json(res, 429, { ok: false, message: "Browser queue is full. Try again shortly." });
    const instruction = String(data.instruction || "").slice(0, 2000);
    const t = { id: randomUUID(), status: "queued", statusLabel: "Queued", instruction,
      requestedUrl: String(data.url || ""), userId: String(data.userId || ""),
      url: "", title: "", screenshot: null, steps: ["Task queued"], report: "", approval: null,
      createdAt: now(), updatedAt: now(), context: null, page: null };
    tasks.set(t.id, t); queue.push(t); pump();
    return json(res, 201, { ok: true, task: publicTask(t) });
  }

  const m = url.pathname.match(/^\/tasks\/([\w-]+)(\/action)?$/);
  if (m && tasks.has(m[1])) {
    const t = tasks.get(m[1]);
    if (req.method === "GET" && !m[2]) return json(res, 200, { ok: true, task: publicTask(t) });
    if (req.method === "POST" && m[2]) {
      if (data.action === "cancel") {
        t.status = "cancelled"; t.statusLabel = "Cancelled"; t.approval = null;
        step(t, "Cancelled by owner"); await closeTask(t);
      } else if (data.action === "approve") {
        if (t.status !== "waiting_approval") return json(res, 409, { ok: false, message: "Task is not waiting for approval." });
        t.approval = null; t.status = "waiting_owner";
        t.statusLabel = "Approved — waiting for your exact next instruction";
        step(t, "Owner approved. No consequential action taken automatically; instruct a safe next navigation or cancel.");
        await snapshot(t);
      } else if (data.action === "instruct") {
        const instruction = String(data.instruction || "").slice(0, 2000);
        if (!instruction) return json(res, 400, { ok: false, message: "Instruction required." });
        if (CONSEQUENTIAL.test(instruction)) {
          t.status = "waiting_approval"; t.statusLabel = "Approval needed";
          t.approval = { description: "That instruction looks consequential (send/post/submit/buy/delete/login). Scratch will not do it automatically." };
          step(t, "Instruction paused for approval: " + instruction.slice(0, 120));
        } else if (t.page) {
          t.status = "running"; step(t, "Instruction: " + instruction.slice(0, 120));
          try {
            await t.page.goto(targetUrl(instruction, ""), { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT });
            await snapshot(t);
            t.status = "waiting_owner"; t.statusLabel = "Page updated — instruct again or cancel";
          } catch (e) { t.status = "failed"; t.report = String(e.message || e).slice(0, 500); await closeTask(t); }
        } else {
          // Browser context already closed: requeue as a fresh read task.
          t.instruction = instruction; t.status = "queued"; t.statusLabel = "Queued";
          step(t, "Requeued with new instruction"); queue.push(t); pump();
        }
      } else return json(res, 400, { ok: false, message: "Action must be approve, cancel or instruct." });
      t.updatedAt = now();
      return json(res, 200, { ok: true, task: publicTask(t) });
    }
  }
  return json(res, 404, { ok: false, error: "not_found", message: "Unknown worker endpoint." });
}).listen(PORT, () => console.log("Scratch browser worker on", PORT, chromium ? "(Playwright ready)" : "(Playwright MISSING)"));

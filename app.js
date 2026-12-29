"use strict";
/* Scratch Public — phone-first PWA. No secrets in client. API keys live in Vercel env. */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36);
const moneyFmt = (n, cur="GHS") => { try { return new Intl.NumberFormat("en",{style:"currency",currency:cur}).format(n||0); } catch { return cur+" "+Number(n||0).toFixed(2); } };

const ICONS = {
  home:"M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z",
  chat:"M4 5h16v11H9l-5 4z", call:"M5 4h4l2 5-3 2a13 13 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 6a2 2 0 0 1 2-2",
  menu:"M4 7h16M4 12h16M4 17h16", work:"M4 8h16v12H4zM9 8V5h6v3",
  user:"M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5m-8 9a8 8 0 0 1 16 0",
  story:"M5 4h13v16H5zM9 8h6M9 12h6", doc:"M7 3h7l4 4v14H7zM14 3v5h5",
  goal:"M12 21a9 9 0 1 0-9-9 9 9 0 0 0 9 9m0-5a4 4 0 1 0-4-4 4 4 0 0 0 4 4",
  money:"M3 7h18v10H3zM12 15a3 3 0 1 0-3-3 3 3 0 0 0 3 3",
  globe:"M12 21a9 9 0 1 0-9-9 9 9 0 0 0 9 9m-9-9h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  link:"M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  shield:"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  card:"M3 6h18v12H3zM3 10h18", people:"M9 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4m-6 9a6 6 0 0 1 12 0M17 11a4 4 0 0 0-2-7M18 14a6 6 0 0 1 3 6",
  brain:"M9 4a4 4 0 0 0-4 4 4 4 0 0 0-1 7 4 4 0 0 0 5 4zM15 4a4 4 0 0 1 4 4 4 4 0 0 1 1 7 4 4 0 0 1-5 4z",
  check:"M4 12l5 5L20 6", sun:"M12 17a5 5 0 1 0-5-5 5 5 0 0 0 5 5M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  back:"M15 5l-7 7 7 7", send:"M4 12l16-8-5 16-3-6z", clip:"M8 12l7-7a4 4 0 0 1 6 6l-9 9a6 6 0 0 1-8-8l8-8",
  mic:"M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3m-7 9a7 7 0 0 0 14 0M12 19v3",
  brief:"M5 5h14v14H5zM9 2h6v5H9z",
  eye:"M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6m10 3a3 3 0 1 0-3-3 3 3 0 0 0 3 3",
  chev:"M9 5l7 7-7 7", bolt:"M13 2L4 14h6l-1 8 9-12h-6z",
  lock:"M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3"
};
const icon = (name, size=20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]||ICONS.home}"/></svg>`;


/* Inline logo: displays even if assets/ upload is imperfect. No broken image icons. */
const logoSVG = (size=34) => `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 512 512" role="img" aria-label="Scratch logo"><rect width="512" height="512" rx="112" fill="#0b0b0f"/><path d="M352 158 C330 104 272 88 226 104 C164 126 146 182 178 224 C204 258 252 264 296 280 C352 300 374 342 348 392 C322 442 252 456 202 430 C166 412 148 384 146 350" fill="none" stroke="#ff7a1a" stroke-width="56" stroke-linecap="round"/><path d="M196 300 L332 198" stroke="#0b0b0f" stroke-width="15" stroke-linecap="round"/><circle cx="360" cy="138" r="36" fill="#ffffff"/><circle cx="146" cy="350" r="24" fill="#ffffff"/></svg>`;
/* Any image that fails (attachment, screenshot) becomes a clean placeholder, never a broken icon. */
addEventListener("error", (e) => {
  const t = e.target;
  if (t && t.tagName === "IMG" && !t.dataset.fallbackDone) {
    t.dataset.fallbackDone = "1";
    const span = document.createElement("span");
    span.className = "img-fallback";
    span.innerHTML = logoSVG(34);
    t.replaceWith(span);
  }
}, true);

const PEOPLE = {
  woman:{label:"Woman", skin:"#8a5a3b", hair:"#17110d", cloth:"#ff7a1a", style:"braids"},
  man:{label:"Man", skin:"#7a4a2d", hair:"#120d0a", cloth:"#1d1d28", style:"short"},
  neutral:{label:"Neutral", skin:"#9c6a44", hair:"#241610", cloth:"#fff", style:"curly"}
};
function personSVG(kind="woman", emotion="calm", speaking=false, cls="person") {
  const p = PEOPLE[kind] || PEOPLE.woman;
  const mouth = emotion==="happy" ? "M92 138 Q110 154 128 138" : emotion==="sad" ? "M94 148 Q110 136 126 148" : "M96 142 Q110 150 124 142";
  const browY = emotion==="sad" ? 92 : emotion==="happy" ? 86 : 89;
  const hair = p.style==="braids"
    ? `<path d="M58 92 C52 34 84 18 110 18 C140 18 166 40 162 96 L150 150 L138 96 C136 62 128 48 110 48 C90 48 80 64 78 98 L68 150 Z" fill="${p.hair}"/>`
    : p.style==="curly"
    ? `<circle cx="72" cy="58" r="24" fill="${p.hair}"/><circle cx="104" cy="40" r="28" fill="${p.hair}"/><circle cx="140" cy="56" r="24" fill="${p.hair}"/><circle cx="154" cy="84" r="18" fill="${p.hair}"/><circle cx="62" cy="86" r="18" fill="${p.hair}"/>`
    : `<path d="M62 84 C64 38 86 24 110 24 C136 24 156 42 158 84 C146 58 132 48 110 48 C88 48 72 60 62 84Z" fill="${p.hair}"/>`;
  return `<svg class="${cls} ${speaking?"speaking":""}" viewBox="0 0 220 220" role="img" aria-label="Scratch person">
    <path d="M38 220 C44 178 74 164 110 164 C146 164 176 178 182 220Z" fill="${p.cloth}"/>
    <path d="M92 166 L110 196 L128 166 L118 160 L110 172 L102 160Z" fill="#fff" opacity=".92"/>
    <rect x="98" y="140" width="24" height="34" rx="10" fill="${p.skin}"/>
    <ellipse cx="110" cy="104" rx="52" ry="58" fill="${p.skin}"/>
    ${hair}
    <path d="M76 ${browY} Q88 ${browY-6} 100 ${browY}" stroke="#241610" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M120 ${browY} Q132 ${browY-6} 144 ${browY}" stroke="#241610" stroke-width="5" fill="none" stroke-linecap="round"/>
    <ellipse cx="88" cy="106" rx="10" ry="7" fill="#fff"/><ellipse cx="132" cy="106" rx="10" ry="7" fill="#fff"/>
    <circle cx="88" cy="106" r="4" fill="#17110d"/><circle cx="132" cy="106" r="4" fill="#17110d"/>
    <ellipse class="lid" cx="88" cy="106" rx="11" ry="8" fill="${p.skin}"/><ellipse class="lid" cx="132" cy="106" rx="11" ry="8" fill="${p.skin}"/>
    <path d="M110 112 Q104 126 112 130" stroke="#5d3822" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path class="mouth" d="${mouth}" stroke="#4a2417" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="72" cy="130" r="9" fill="#ff7a1a" opacity=".28"/><circle cx="148" cy="130" r="9" fill="#ff7a1a" opacity=".28"/>
  </svg>`;
}

/* ---------- state ---------- */
const LS_KEY = "scratch_public_v1";
const blank = () => ({
  user:null, localMode:false, theme:"system", person:"woman", personName:"Scratch",
  emotion:"calm", chat:[], stories:[], documents:[], goals:[], money:[], budgets:{},
  work:[], approvals:[], memory:[], people:[], feedback:[], settings:{voiceSpeed:1, hideMoney:false},
  browserTasks:[], usage:{chat:0, browser:0, documents:0, callMinutes:0}
});
let S = blank();
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(LS_KEY) || "{}")); } catch {}
let view = "landing", viewStack = [], pendingAttachments = [], callState = null, browserPoll = null;

let syncTimer=null, syncBusy=false;
function save(sync=true) {
  localStorage.setItem(LS_KEY, JSON.stringify(S));
  if (sync && S.user && !S.localMode) { /* debounce: one sync, not a storm */
    clearTimeout(syncTimer);
    syncTimer=setTimeout(()=>{ if(!syncBusy){syncBusy=true; syncData().catch(()=>{}).finally(()=>syncBusy=false);} }, 2500);
  }
}
async function syncData() {
  const payload = {profile:{person:S.person,personName:S.personName,theme:S.theme}, chat:S.chat.slice(-100),
    memory:S.memory, people:S.people, goals:S.goals, money:{entries:S.money,budgets:S.budgets},
    documents:S.documents, work:{work:S.work,approvals:S.approvals}, stories:S.stories, settings:S.settings};
  for (const [ns,data] of Object.entries(payload)) {
    await api(`/api/data?namespace=${ns}`, {method:"PUT", body:{data}}).catch(()=>{});
  }
}
function applyTheme() {
  const t = S.theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : S.theme;
  document.documentElement.dataset.theme = t;
}
function toast(msg) { const el=$("#toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"), 3200); }
async function api(path, opts={}) {
  const method = opts.method || "GET";
  const timeout = opts.timeout || (path.includes("/chat")||path.includes("/transcribe")||path.includes("/tts") ? 60000 : 25000);
  const safeRetry = method==="GET" || /\/auth\/(login|reset-request|me)$/.test(path) || path.includes("/api/chat");
  let lastErr = null;
  for (let attempt=0; attempt<(safeRetry?2:1); attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(()=>ctrl.abort(), timeout);
    try {
      const res = await fetch(path, {method, credentials:"same-origin", signal:ctrl.signal,
        headers:{"Content-Type":"application/json"}, body: opts.body ? JSON.stringify(opts.body) : undefined});
      clearTimeout(timer);
      const data = await res.json().catch(()=>({ok:false,message:"Scratch server sent an unreadable reply. Try again."}));
      if (!res.ok && !opts.allowError) throw new Error(data.message || "Request failed. Try again.");
      return data;
    } catch (e) {
      clearTimeout(timer);
      if (e.name === "AbortError") lastErr = new Error("Scratch is taking long to wake up. Check your connection and tap Retry.");
      else if (e instanceof TypeError) lastErr = new Error(navigator.onLine===false
        ? "You are offline. Check your internet and tap Retry."
        : "Could not reach Scratch. The server may be waking up — tap Retry.");
      else throw e;
      if (attempt===0 && safeRetry) await new Promise(r=>setTimeout(r,1500));
    }
  }
  if (opts.allowError) return {ok:false, message:lastErr.message};
  throw lastErr;
}
function go(next, push=true) {
  if (push && view !== next) viewStack.push(view);
  view = next; stopBrowserPoll(); render(); scrollTo({top:0});
}
function back() { const prev = viewStack.pop() || (S.user||S.localMode ? "home" : "landing"); view = prev; stopBrowserPoll(); render(); scrollTo({top:0}); }
function contextString() {
  const bits = [];
  if (S.user) bits.push("Owner name: "+S.user.name);
  if (S.memory.length) bits.push("Memory:\n"+S.memory.slice(-20).map(m=>"- "+m.text).join("\n"));
  if (S.people.length) bits.push("People:\n"+S.people.map(p=>`- ${p.name}: ${p.note||""}`).join("\n"));
  if (S.goals.length) bits.push("Goals:\n"+S.goals.map(g=>`- ${g.title} (${g.progress||0}%, due ${g.deadline||"no date"})`).join("\n"));
  if (S.work.length) bits.push("Work:\n"+S.work.slice(-15).map(w=>`- [${w.status}] ${w.title}`).join("\n"));
  return bits.join("\n\n");
}
function greeting() {
  const h = new Date().getHours();
  const part = h<12 ? "Good morning" : h<17 ? "Good afternoon" : "Good evening";
  const name = S.user?.name?.split(" ")[0] || "";
  return name ? `${part}, ${name}` : part;
}

/* ---------- PWA install ---------- */
const INSTALL_DISMISS_KEY = "scratch_install_dismissed_at";
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function installDismissed() {
  const at = +localStorage.getItem(INSTALL_DISMISS_KEY) || 0;
  return Date.now() - at < 14 * 24 * 60 * 60 * 1000; /* ask again after 14 days, never nag */
}
function installCard(always=false) {
  if (isStandalone()) return always
    ? `<div class="install-card">${logoSVG(54)}<div><h3>Scratch is installed</h3><p class="muted small">You are using the installed app. Long-press the Scratch icon for Chat, Call and Browser shortcuts.</p></div></div>` : "";
  if (!always && installDismissed()) return "";
  const canPrompt = !!window.__scratchInstallPrompt;
  if (!canPrompt && !isIOS() && !always) return "";
  return `<div class="install-card">
    ${logoSVG(54)}
    <div style="flex:1;min-width:200px">
      <h3>Install Scratch</h3>
      <p class="muted small">Add Scratch to your home screen. Faster opening, full-screen, works offline for the shell, Chat / Call / Browser shortcuts.</p>
      <div class="install-actions">
        ${canPrompt ? `<button class="btn primary" data-act="install-app">Install Scratch</button>` : ""}
        ${isIOS() ? `<button class="btn primary" data-act="install-ios">How to install on iPhone</button>` : ""}
        ${!canPrompt && !isIOS() ? `<span class="muted small">In Chrome: menu (three dots) → <b>Install app</b> / <b>Add to Home screen</b>.</span>` : ""}
        ${always ? "" : `<button class="btn ghost" data-act="install-dismiss">Not now</button>`}
      </div>
    </div>
  </div>`;
}
function consumePendingGo() {
  const target = localStorage.getItem("scratch_pending_go");
  if (target && ["chat","call","browser"].includes(target)) {
    localStorage.removeItem("scratch_pending_go"); return target;
  }
  return "home";
}
async function promptInstall() {
  const prompt = window.__scratchInstallPrompt;
  if (!prompt) { toast("Chrome menu → Install app"); return; }
  prompt.prompt();
  const choice = await prompt.userChoice.catch(() => null);
  window.__scratchInstallPrompt = null;
  if (choice && choice.outcome === "accepted") toast("Installing Scratch…");
  else { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())); render(); }
}

/* ---------- landing / auth ---------- */
function topbar() {
  return `<header class="topbar"><div class="wrap topbar-in">
    <a class="logo" href="#" data-act="landing">${logoSVG(34)}<span>Scratch<small>by Spibody Digitalz Hub</small></span></a>
    <div class="spacer"></div>
    <button class="icon-btn" data-act="theme" aria-label="Toggle theme">${icon("sun")}</button>
    <button class="btn ghost" data-act="login">Log in</button>
    <button class="btn primary" data-act="register">Start free</button>
  </div></header>`;
}
function landing() {
  return `${topbar()}<main class="wrap">
  <section class="hero">
    <div>
      <div class="eyebrow">Your second self</div>
      <h1>Built from scratch.<br><span class="accent">Working while you sleep.</span></h1>
      <p class="lead">Scratch is a person-like AI who talks with you, remembers your life, creates documents, tracks goals and money, checks your accounts and browses the web for you — and always asks before sending, posting or submitting anything.</p>
      <div class="hero-cta">
        <button class="btn primary big" data-act="register">Create free account ${icon("chev",17)}</button>
        <button class="btn big" data-act="local">Try on this device</button>
      </div>
      ${installCard()}
      <div class="trust">${[["call","Voice call"],["globe","Cloud browser"],["doc","Documents"],["goal","Goals + money"],["shield","Your approval first"]].map(([i,t])=>`<span class="chip">${icon(i,15)}${t}</span>`).join("")}</div>
      <div class="hero-proof"><div><b>24/7</b><span>Works while you sleep</span></div><div><b>1</b><span>Second self, every part of life</span></div><div><b>100%</b><span>Approval before action</span></div></div>
    </div>
    <div class="card person-stage hero-card">
      <div class="hero-chips" aria-label="Scratch highlights">
        <span class="float-chip">${icon("call",15)} Voice call ready</span>
        <span class="float-chip">${icon("check",15)} Approval first</span>
        <span class="float-chip">${icon("globe",15)} Browser working</span>
      </div>
      <div class="aura">${personSVG(S.person, S.emotion)}</div>
      <div><h3>${esc(S.personName)} is here with you</h3><p class="muted" style="margin:0">Knows when you are sad. Celebrates when you are happy. Works when you rest.</p></div>
      <div class="row">${Object.entries(PEOPLE).map(([k,v])=>`<button class="btn small ${S.person===k?"primary":""}" data-person="${k}">${v.label}</button>`).join("")}</div>
    </div>
  </section>
  <section class="section"><h2>One second self. Every part of life.</h2>
    <p class="lead">Not another chatbot. Scratch keeps up with your work, money, people and plans, then prepares the next step for your approval.</p>
    <div class="grid grid3" style="margin-top:22px">
      ${[["call","Talk like a person","Voice call with a young natural voice, expressions, memory and feelings."],
         ["globe","Cloud browser","Task Scratch: the browser opens itself, you watch it work, you approve before anything sends."],
         ["doc","Create documents","CVs, letters, proposals, reports and invoices. Edit, improve, export PDF or Word."],
         ["goal","Goals + money","Milestones, budgets, savings and honest progress from your real entries."],
         ["link","Connected accounts","Gmail, calendar, Drive, social and work accounts — read with permission, draft for approval."],
         ["shield","Private by design","Export or delete your data anytime. No passwords in chat. Honest AI, always."]]
        .map(([i,t,d])=>`<article class="card feature-card"><div class="fic">${icon(i,26)}</div><h3>${t}</h3><p class="muted">${d}</p></article>`).join("")}
    </div>
  </section>
  <section class="section" id="pricing"><h2>Simple pricing in dollars</h2>
    <div class="grid grid2" style="margin-top:20px">
      <article class="card price-card"><h3>Free</h3><div class="price">$0<span> / month</span></div>
        <ul class="ticks"><li>Chat and story with Scratch</li><li>Goals, money and documents on your device</li><li>Person, voice and theme choices</li><li>Privacy export and delete</li></ul>
        <button class="btn" data-act="register">Start free</button></article>
      <article class="card price-card pro"><span class="pop">MOST POWERFUL</span><div class="eyebrow">Pro</div><div class="price">$9<span> / month</span></div>
        <ul class="ticks"><li>Everything in Free</li><li>More voice call and browser tasks</li><li>Connected accounts and approvals</li><li>Cloud sync across devices</li><li>Priority speed</li></ul>
        <button class="btn primary" data-act="register">Start with Pro</button>
        <p class="muted small">Yearly $90. Payments open when checkout is live; no charge until then.</p></article>
    </div>
  </section>
  <section class="section"><div class="card cta-band"><h2>Honest AI. Owner in control.</h2>
    <p class="muted" style="max-width:640px;margin:0 auto">Scratch is an AI second self, not a human and not you. It never sends, posts, submits, buys or deletes without your exact approval.</p>
    <div class="hero-cta" style="justify-content:center;position:relative;z-index:1"><button class="btn primary big" data-act="register">Build your second self</button></div>
    <p class="muted small" style="margin-top:16px">Read our <a href="#" data-act="privacy-page">Privacy Policy</a> and <a href="#" data-act="terms-page">Terms</a>.</p></div>
  </section></main>
  <footer class="footer"><div class="wrap row between"><span class="row">${logoSVG(28)} Scratch, by Spibody Digitalz Hub</span><span>Aedificans ex nihilo — building from scratch.</span></div></footer>`;
}
function authView(mode) {
  const isReg = mode==="register", isReset = mode==="reset", isConfirm = mode==="reset-confirm";
  const title = isReg ? "Create your Scratch" : isReset ? "Reset password" : isConfirm ? "Set new password" : "Welcome back";
  const sub = isReg ? "Your second self starts here. Free plan, no card needed."
    : isReset ? "We will email you a secure reset link."
    : isConfirm ? "Choose a strong new password."
    : "Scratch kept your place. Log in and continue.";
  return `${topbar()}<main class="wrap"><div class="auth-wrap"><div class="card form-card">
    <button class="btn ghost small" data-act="back" style="position:relative;z-index:1">${icon("back",16)} Back</button>
    <div class="auth-head">
      <div class="aura">${personSVG(S.person,"calm")}</div>
      <h2>${title}</h2><p class="muted" style="margin:0">${sub}</p>
    </div>
    <div id="auth-error" style="position:relative;z-index:1"></div>
    <form id="auth-form" data-mode="${mode}" style="position:relative;z-index:1">
      ${isReg?`<label class="field">Your name<input class="input" name="name" autocomplete="name" required minlength="2" placeholder="What should Scratch call you?"></label>`:""}
      ${!isConfirm?`<label class="field">Email<input class="input" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label>`:""}
      ${!isReset?`<label class="field">${isConfirm?"New password":"Password"}
        <span class="pw-wrap"><input class="input" name="password" type="password" autocomplete="${isReg||isConfirm?"new-password":"current-password"}" required ${isReg||isConfirm?`minlength="8" placeholder="At least 8 characters"`:`placeholder="Your password"`}>
        <button class="pw-eye" type="button" data-act="pw-eye" aria-label="Show or hide password">${icon("eye",20)}</button></span>
        ${isReg||isConfirm?`<span class="muted small">At least 8 characters. Longer is stronger.</span>`:""}</label>`:""}
      <button class="btn primary big" style="width:100%" type="submit" id="auth-submit">${icon("lock",17)} ${isReg?"Create account":isReset?"Send reset link":isConfirm?"Update password":"Log in"}</button>
    </form>
    <p class="muted small" style="text-align:center;position:relative;z-index:1">
      ${isReg?`Already have an account? <a href="#" data-act="login">Log in</a>`:`New here? <a href="#" data-act="register">Create account</a>`}
      ${mode==="login"?` · <a href="#" data-act="reset">Forgot password?</a>`:""}
    </p>
    <div class="divider">or</div>
    <button class="btn ghost" style="width:100%" data-act="local">Continue on this device without account</button>
    <p class="muted small" style="text-align:center">Device mode keeps data only in this browser. Account mode syncs privately to your Scratch account.</p>
  </div></div></main>`;
}
function legalView(kind) {
  const privacy = kind==="privacy-page";
  return `${topbar()}<main class="wrap section" style="max-width:820px">
    <button class="btn ghost small" data-act="back">${icon("back",16)} Back</button>
    <h1 style="font-size:42px">${privacy?"Privacy Policy":"Terms of Use"}</h1>
    <p class="muted">Last updated 29 December 2026 · Scratch, by Spibody Digitalz Hub</p>
    ${privacy ? `
    <h3>What Scratch stores</h3><p class="muted">Account details, chat and call transcripts, memory and people you approve, goals, money entries, documents, uploads, browser task history, feedback and settings. Device mode stores this only in your browser.</p>
    <h3>What Scratch never does</h3><p class="muted">Scratch does not sell your data, does not store passwords in chat, and does not send, post, submit, buy or delete without your exact approval. Scratch is honest AI and will say so when asked.</p>
    <h3>Providers</h3><p class="muted">Public Scratch may use the Gemini API for chat, speech-to-text and voice, Neon Postgres for account data, an email provider for password reset, Paystack for payments, and a browser worker for Cloud Browser tasks. Only the data needed for the feature you use is sent.</p>
    <h3>Your controls</h3><p class="muted">In Privacy centre you can export your data, delete by type, disconnect accounts, pause Scratch, change password and delete your account. Voice recordings are used for transcription and not kept unless you save them.</p>
    <h3>Contact</h3><p class="muted">Spibody Digitalz Hub — info@spibody.online</p>`
    : `
    <h3>Using Scratch</h3><p class="muted">Scratch is an AI second self that helps you talk, plan, create and work. You remain responsible for decisions and for approving actions. Check important documents, money figures and messages before using them.</p>
    <h3>Approvals</h3><p class="muted">Scratch prepares drafts and browser actions for your approval. Nothing consequential should send, post, submit, buy or delete without your exact approval.</p>
    <h3>Plans</h3><p class="muted">Free is $0. Pro is $9/month or $90/year when payments are live. Prices may change with notice. You can cancel Pro and keep your data export/delete rights.</p>
    <h3>Fair use</h3><p class="muted">Do not use Scratch for fraud, impersonation, spam, harassment, or breaking another service's rules. Connected accounts and browser tasks must use your own accounts and permissions.</p>
    <h3>Contact</h3><p class="muted">Spibody Digitalz Hub — info@spibody.online</p>`}
  </main>`;
}

/* ---------- app shell ---------- */
const MENU = [
  ["Talk", [["chat","chat","Chat","Talk, upload, react"],["call","call","Voice call","Speak with your person"],["story","story","Story","Interactive storytelling"]]],
  ["Work", [["work","work","Work","Tasks and next steps"],["check","approvals","Approvals","Drafts waiting for you"],["brief","brief","Morning brief","Your day in one place"],["globe","browser","Cloud Browser","Watch Scratch browse"]]],
  ["Life", [["goal","goals","Goals","Milestones and progress"],["money","money","Money","Income, expenses, budgets"],["people","people","People","Who matters"],["brain","memory","Memory","What Scratch remembers"]]],
  ["Create", [["doc","documents","Documents","Create, edit, export"]]],
  ["Accounts", [["link","connections","Connections","Gmail, social, work accounts"]]],
  ["Settings", [["user","settings","Person & voice","Change your Scratch"],["shield","privacy","Privacy","Export, delete, permissions"],["card","billing","Billing","Free and Pro $9"],["sun","theme-page","Theme","Light, dark or system"]]]
];
const TITLES = {home:"Home",menu:"Menu",chat:"Chat",call:"Voice call",story:"Story",work:"Work",approvals:"Approvals",brief:"Morning brief",browser:"Cloud Browser",goals:"Goals",money:"Money",people:"People",memory:"Memory",documents:"Documents",connections:"Connections",settings:"Person & voice",privacy:"Privacy",billing:"Billing","theme-page":"Theme",profile:"Profile"};
function shell(content, title) {
  const approvals = S.approvals.filter(a=>a.status==="waiting").length;
  const nav = [["home","home","Home"],["chat","chat","Talk"],["menu","menu","Menu"],["work","work","Work"],["profile","user","Profile"]];
  return `<div class="app">
    <header class="app-head">
      ${view!=="home"?`<button class="icon-btn" data-act="back" aria-label="Back">${icon("back")}</button>`:`${logoSVG(34)}`}
      <h2>${esc(title||TITLES[view]||"Scratch")}</h2>${view!=="home"?`${logoSVG(30)}`:""}
      <button class="icon-btn" data-act="theme" aria-label="Toggle theme">${icon("sun")}</button>
    </header>
    ${content}
  </div>
  <nav class="bottom-nav" aria-label="Main">
    ${nav.map(([v,i,label])=>`<button data-go="${v}" class="${view===v?"active":""}"><span class="ic">${icon(i,21)}</span>${label}${v==="work"&&approvals?`<span class="badge">${approvals}</span>`:""}</button>`).join("")}
  </nav>`;
}
function homeView() {
  const waiting = S.approvals.filter(a=>a.status==="waiting").length;
  const openWork = S.work.filter(w=>w.status!=="done");
  const next = waiting ? `${waiting} approval${waiting>1?"s":""} waiting for you` : openWork[0] ? openWork[0].title : "Tell Scratch your next goal";
  const income = S.money.filter(m=>m.type==="income").reduce((a,m)=>a+ +m.amount,0);
  const expense = S.money.filter(m=>m.type==="expense").reduce((a,m)=>a+ +m.amount,0);
  return shell(`
  <section class="card home-hero">
    <div class="row" style="position:relative;z-index:1">
      <div class="aura">${personSVG(S.person,S.emotion)}</div>
      <div class="home-hero-text">
        <div class="eyebrow">${S.localMode?"Device mode":esc(S.user?.plan||"free")+" plan"}</div>
        <h2 style="font-size:26px">${esc(greeting())}</h2>
        <p class="muted" style="margin:0">${esc(S.personName)} is ${S.emotion==="sad"?"concerned for you":S.emotion==="happy"?"happy with you":"here with you"}, working for you around the clock.</p>
      </div>
    </div>
    <div class="next-step">${icon("bolt",20)}<span><b>Next best step</b><br><span class="muted">${esc(next)}</span></span></div>
    <div class="row" style="margin-top:16px;position:relative;z-index:1">
      <button class="btn primary" data-go="call">${icon("call",17)} Call Scratch</button>
      <button class="btn" data-go="chat">${icon("chat",17)} Chat</button>
      <button class="btn" data-go="browser">${icon("globe",17)} Browser task</button>
    </div>
  </section>
  <div class="tiles">
    <button class="tile" data-go="brief"><span class="ic">${icon("brief",21)}</span><b>Today</b><span>${openWork.length} open work · ${waiting} approvals</span></button>
    <button class="tile" data-go="goals"><span class="ic">${icon("goal",21)}</span><b>Goals</b><span>${S.goals.length} goal${S.goals.length===1?"":"s"} tracked</span></button>
    <button class="tile" data-go="money"><span class="ic">${icon("money",21)}</span><b>Money</b><span>${S.settings.hideMoney?"Hidden":moneyFmt(income-expense)} tracked net</span></button>
    <button class="tile" data-go="documents"><span class="ic">${icon("doc",21)}</span><b>Documents</b><span>${S.documents.length} document${S.documents.length===1?"":"s"}</span></button>
  </div>
  <h3 style="margin:22px 0 10px">All features</h3>
  <div class="feature-grid">${MENU.flatMap(([,items])=>items).map(([i,v,t])=>`<button class="feature-tile" data-go="${v}"><span class="ic">${icon(i,20)}</span><b>${t}</b></button>`).join("")}</div>
  <h3 style="margin:22px 0 4px">Quick add</h3>
  <div class="row">
    <button class="btn small" data-quick="task">+ Task</button>
    <button class="btn small" data-quick="goal">+ Goal</button>
    <button class="btn small" data-quick="money">+ Money</button>
    <button class="btn small" data-quick="document">+ Document</button>
  </div>`);
}
function menuView() {
  return shell(`${installCard()}
  <label class="field">Search features<input class="input" id="menu-search" placeholder="Try money, browser, privacy…"></label>
  <div id="menu-list">${MENU.map(([group,items])=>`
    <div class="menu-group">${group}</div>
    ${items.map(([i,v,t,d])=>`<button class="menu-row" data-go="${v}" data-search="${esc((t+" "+d+" "+group).toLowerCase())}"><span class="ic">${icon(i)}</span><span><b>${t}</b><span>${d}</span></span><span class="spacer"></span><span class="chev">${icon("chev",18)}</span>${v==="approvals"&&S.approvals.some(a=>a.status==="waiting")?`<span class="badge" style="position:static">${S.approvals.filter(a=>a.status==="waiting").length}</span>`:""}</button>`).join("")}
  `).join("")}</div>`);
}
function profileView() {
  return shell(`<div class="card" style="margin-top:16px;text-align:center">
    <div class="aura" style="width:150px;margin:0 auto">${personSVG(S.person,S.emotion)}</div>
    <h2 style="margin-top:14px">${esc(S.user?.name || "Device owner")}</h2>
    <p class="muted">${esc(S.user?.email || "Device mode — data stays in this browser")} · ${esc(S.user?.plan || "free")} plan</p>
    <div class="row" style="justify-content:center">
      <button class="btn" data-go="settings">Person & voice</button>
      ${isStandalone() ? "" : `<button class="btn primary" data-act="install-app">Install Scratch</button>`}
      <button class="btn" data-go="privacy">Privacy</button>
      <button class="btn" data-go="billing">Billing</button>
      <button class="btn danger" data-act="logout">Log out</button>
    </div></div>`);
}

/* ---------- chat ---------- */
function chatView() {
  const msgs = S.chat.length ? S.chat : [{role:"assistant", content:`${greeting()}. I am ${S.personName}, your second self. Talk to me — what is on your mind?`, reactions:{}}];
  return shell(`
  <div class="chat-list" id="chat-list">
    ${msgs.map((m,i)=>`<div class="msg ${m.role==="user"?"me":"scratch"}" data-msg="${i}">${m.role!=="user"?`<span class="who">${logoSVG(16)} ${esc(S.personName)}</span>`:""}<span class="msg-text">${esc(m.content)}</span>${(m.attachments||[]).map(a=>a.dataUrl&&a.mimeType?.startsWith("image/")?`<img src="${a.dataUrl}" alt="${esc(a.name)}">`:`<div class="chip" style="margin-top:8px">${esc(a.name)}</div>`).join("")}${Object.entries(m.reactions||{}).filter(([,n])=>n>0).length?`<div class="reaction-counts">${Object.entries(m.reactions).filter(([,n])=>n>0).map(([r,n])=>`<span>${r} ${n}</span>`).join("")}</div>`:""}<button class="react-btn" data-react-toggle="${i}" aria-label="React">☺</button><div class="reactions" id="react-${i}" hidden>${["❤️","👍","😂","😢","🔥"].map(r=>`<button data-react="${i}|${r}" aria-label="React ${r}">${r}</button>`).join("")}</div></div>`).join("")}
  </div>
  ${window.__chatError?`<div class="error">${esc(window.__chatError)}<br><button class="btn small primary" data-chat-retry="1">Retry</button></div>`:""}<div id="attach-preview" class="row"></div>
  <form class="composer" id="chat-form">
    <button class="icon-btn" type="button" data-act="attach" aria-label="Upload">${icon("clip")}</button>
    <textarea id="chat-input" rows="1" placeholder="Message Scratch…"></textarea>
    <button class="icon-btn" type="button" data-go="call" aria-label="Voice call">${icon("mic")}</button>
    <button class="btn primary" type="submit" aria-label="Send">${icon("send",18)}</button>
  </form>
  <p class="muted small">Upload photos or documents. Scratch reads them and answers. External sending always needs your approval.</p>`);
}
async function sendChat(text, mode="chat", targetList=null) {
  const userMsg = {role:"user", content:text, attachments:pendingAttachments, reactions:{}, at:new Date().toISOString()};
  S.chat.push(userMsg); pendingAttachments = []; S.usage.chat++;
  // Scratch reacts naturally sometimes
  const emotion = /sad|failed|lonely|worried/i.test(text) ? "sad" : /happy|got the job|passed|won|excited/i.test(text) ? "happy" : "calm";
  S.emotion = emotion;
  if (emotion==="happy") userMsg.reactions["🔥"] = 1;
  if (emotion==="sad") userMsg.reactions["❤️"] = 1;
  save(false); if (view==="chat") render();
  try {
    const data = await api("/api/chat", {method:"POST", body:{
      mode, context:contextString(),
      messages:S.chat.slice(-20).map(m=>({role:m.role, content:m.content, attachments:(m.attachments||[]).map(a=>({name:a.name,mimeType:a.mimeType,dataUrl:a.dataUrl,text:a.text}))}))
    }});
    S.chat.push({role:"assistant", content:data.reply, reactions:{}, at:new Date().toISOString()});
    if (data.emotion) S.emotion = data.emotion;
    save(); if (view==="chat"||view==="story") render();
    return data.reply;
  } catch (e) {
    window.__chatError = e.message || "Scratch could not answer. Tap Retry.";
    window.__chatRetryText = text; window.__chatRetryMode = mode;
    save(false); if (view==="chat"||view==="story") render();
    return "";
  }
}
function storyView() {
  return shell(`
  <div class="card" style="margin-top:16px"><div class="person-stage"><div class="aura" style="width:170px">${personSVG(S.person,"happy")}</div>
  <h2>Story time</h2><p class="muted">Choose a spark. Scratch tells one scene, you choose what happens next.</p></div>
  <div class="grid grid2">
    ${["Adventure in a hidden city","History of science and technology","Faith and courage","Mystery of the missing key","Business journey from scratch","Konkomba-inspired tale (English)"]
      .map(s=>`<button class="btn" data-story="${esc(s)}">${esc(s)}</button>`).join("")}
  </div>
  <form id="story-form" style="margin-top:14px"><label class="field">Or your own idea<input class="input" id="story-idea" placeholder="A young builder who…"></label>
  <button class="btn primary" style="width:100%">Start story</button></form></div>
  <div class="chat-list">${S.chat.slice(-6).map(m=>`<div class="msg ${m.role==="user"?"me":"scratch"}"><span class="msg-text">${esc(m.content)}</span></div>`).join("")}</div>`);
}

/* ---------- voice call ---------- */
function callView() {
  const st = callState?.status || "ready";
  return shell(`
  <section class="call-stage">
    <div class="aura">${personSVG(S.person, S.emotion, st==="speaking")}</div>
    <h2 style="margin-top:16px">${esc(S.personName)}</h2>
    <span class="status-pill"><span class="dot ${st==="thinking"||st==="listening"?"busy":""}"></span><span id="call-status">${esc(callState?.label || "Ready when you are")}</span></span>
    <div class="caption" id="call-caption">${esc(callState?.caption || `${greeting()}. Tap Call and talk to me like a person.`)}</div>
    <div class="row" style="justify-content:center">
      ${!callState?.active
        ? `<button class="btn primary" data-act="call-start">${icon("call",18)} Call Scratch</button>`
        : `<button class="btn" data-act="call-talk">${icon("mic",18)} ${st==="listening"?"Done speaking":"Talk now"}</button>
           <button class="btn" data-act="call-mute">${callState.muted?"Unmute":"Mute"}</button>
           <button class="btn danger" data-act="call-leave">Leave call</button>`}
    </div>
    <form class="composer" id="call-type" style="margin-top:16px">
      <button class="icon-btn" type="button" data-act="attach" aria-label="Upload">${icon("clip")}</button>
      <textarea id="call-input" rows="1" placeholder="Type instead…"></textarea>
      <button class="btn primary" type="submit">${icon("send",18)}</button>
    </form>
    <p class="muted small">Recorded voice is transcribed by the Gemini API. Replies use young neural voice when available, otherwise your phone voice matched to your person.</p>
  </section>`);
}
function setCall(patch) { callState = Object.assign({}, callState, patch); if (view==="call") render(); }
async function speak(text) {
  if (!callState?.active || callState.muted) return;
  const generation = callState.generation;
  setCall({status:"speaking", label:"Speaking", caption:text});
  try {
    const data = await api("/api/tts", {method:"POST", body:{text, voice:S.person}});
    if (!callState?.active || callState.generation !== generation) return; // left call: stay silent
    const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
    callState.audio = audio;
    await new Promise((resolve) => { audio.onended = resolve; audio.onerror = resolve; audio.play().catch(resolve); });
  } catch {
    if (!callState?.active || callState.generation !== generation) return;
    await deviceSpeak(text);
  }
  if (callState?.active && callState.generation === generation) setCall({status:"ready", label:"Your turn — speak now"});
}
function deviceSpeak(text) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const female = /female|woman|zira|samantha|google uk english female|zira/i;
    const male = /male|man|david|daniel|google uk english male/i;
    const want = S.person==="woman" ? female : S.person==="man" ? male : null;
    u.voice = (want && voices.find(v=>want.test(v.name))) || voices.find(v=>/en[-_](GH|GB|US)/i.test(v.lang)) || voices[0] || null;
    u.rate = S.settings.voiceSpeed || 1;
    u.pitch = S.person==="man" ? 0.92 : S.person==="woman" ? 1.08 : 1;
    u.onend = resolve; u.onerror = resolve;
    speechSynthesis.speak(u);
  });
}
async function startCall() {
  callState = {active:true, status:"speaking", label:"Connecting", muted:false, generation:Date.now(), startedAt:Date.now(), caption:""};
  render();
  const hello = `${greeting()}. It is ${S.personName}, I am here with you. Talk to me — what is on your mind?`;
  S.chat.push({role:"assistant", content:hello, reactions:{}});
  await speak(hello);
  if (callState?.active) startListening();
}
async function startListening() {
  if (!callState?.active || callState.listening) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (!callState?.active) { stream.getTracks().forEach(t=>t.stop()); return; }
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    const rec = new MediaRecorder(stream, mime ? {mimeType:mime} : undefined);
    const chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach(t=>t.stop());
      if (!callState?.active) return;
      callState.listening = false;
      const blob = new Blob(chunks, {type: rec.mimeType || "audio/webm"});
      if (blob.size < 1200) { setCall({status:"ready", label:"I did not hear words. Tap Talk now."}); return; }
      setCall({status:"thinking", label:"Hearing you…"});
      try {
        const base64 = await blobToBase64(blob);
        const data = await api("/api/transcribe", {method:"POST", body:{audioBase64:base64, mimeType:blob.type}});
        if (!callState?.active) return;
        if (!data.text) { setCall({status:"ready", label:"No speech heard. Tap Talk now."}); return; }
        setCall({caption:"You: "+data.text});
        const reply = await sendChat(data.text, "call");
        if (callState?.active) { await speak(reply); if (callState?.active) startListening(); }
      } catch (e) {
        if (callState?.active) setCall({status:"ready", label:e.message || "Voice hearing failed. Type instead or retry."});
      }
    };
    callState.recorder = rec; callState.stream = stream; callState.listening = true;
    rec.start();
    setCall({status:"listening", label:"Listening — speak now", caption:"Your turn. Speak one clear sentence, then tap Done speaking."});
    callState.autoStop = setTimeout(()=>{ if (rec.state==="recording") rec.stop(); }, 45000);
  } catch {
    setCall({status:"ready", label:"Microphone blocked. Allow microphone for this site, or type instead."});
  }
}
function blobToBase64(blob) {
  return new Promise((resolve,reject)=>{
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = reject; r.readAsDataURL(blob);
  });
}
function endCallSilently() {
  if (callState?.audio) { try{callState.audio.pause();}catch{} }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  clearTimeout(callState?.autoStop);
  try { if (callState?.recorder?.state==="recording") callState.recorder.stop(); } catch {}
  callState?.stream?.getTracks().forEach(t=>t.stop());
  const mins = callState?.startedAt ? Math.max(0,(Date.now()-callState.startedAt)/60000) : 0;
  S.usage.callMinutes += Math.round(mins*10)/10;
  callState = null; save(false);
}

/* ---------- documents / goals / money / work ---------- */
function documentsView() {
  return shell(`
  <div class="card" style="margin-top:16px"><h3>Create with Scratch</h3>
    <form id="doc-create">
      <label class="field">Type<select class="input" id="doc-type">${["CV / resume","Cover letter","Formal letter","Proposal","Business plan","Report","Essay help","Application letter","Invoice / quotation","Meeting notes","Speech","Blank document"].map(t=>`<option>${t}</option>`).join("")}</select></label>
      <label class="field">Tell Scratch what you need<textarea class="input" id="doc-brief" rows="3" placeholder="Example: CV for a Flutter developer with CathFaith and Konkomba AI projects"></textarea></label>
      <button class="btn primary" style="width:100%">Create document</button>
    </form>
    <div class="row" style="margin-top:12px"><button class="btn small" data-act="attach">Upload document</button>
    <button class="btn small" data-quick="document">Blank document</button></div>
  </div>
  <div class="list">${S.documents.length ? S.documents.map((d,i)=>`
    <article class="item"><div class="row between"><b>${esc(d.title)}</b><span class="chip">${esc(d.type||"Document")}</span></div>
    <p class="muted small">${esc((d.body||"").slice(0,180))}…</p>
    <div class="row">
      <button class="btn small" data-doc-open="${i}">Open / edit</button>
      <button class="btn small" data-doc-improve="${i}">Improve</button>
      <button class="btn small" data-doc-export="${i}">Export</button>
      <button class="btn small danger" data-doc-delete="${i}">Delete</button>
    </div></article>`).join("") : `<div class="item muted">No documents yet. Create your first one above.</div>`}
  </div>`);
}
function goalsView() {
  return shell(`
  <form class="card" id="goal-form" style="margin-top:16px"><h3>New goal</h3>
    <label class="field">Goal<input class="input" id="goal-title" required placeholder="Land a paid remote software role"></label>
    <div class="grid grid2">
      <label class="field">Deadline<input class="input" id="goal-deadline" type="date"></label>
      <label class="field">Category<select class="input" id="goal-cat"><option>Work</option><option>School</option><option>Business</option><option>Faith</option><option>Health</option><option>Money</option><option>Personal</option></select></label>
    </div>
    <label class="field">Why it matters<input class="input" id="goal-why" placeholder="So I can buy a laptop and support my family"></label>
    <button class="btn primary" style="width:100%">Add goal</button></form>
  <div class="list">${S.goals.length ? S.goals.map((g,i)=>`
    <article class="item"><div class="row between"><b>${esc(g.title)}</b><span class="chip">${esc(g.category||"Goal")}</span></div>
    <p class="muted small">${esc(g.why||"")} ${g.deadline?"· Due "+esc(g.deadline):""}</p>
    <div class="progress"><i style="width:${g.progress||0}%"></i></div>
    <div class="row" style="margin-top:10px"><span class="muted small">${g.progress||0}% recorded progress</span><span class="spacer"></span>
    <button class="btn small" data-goal-progress="${i}">+10%</button>
    <button class="btn small" data-goal-task="${i}">Next task</button>
    <button class="btn small danger" data-goal-delete="${i}">Delete</button></div></article>`).join("")
    : `<div class="item muted">No goals yet. Add one clear goal.</div>`}</div>`);
}
function moneyView() {
  const income = S.money.filter(m=>m.type==="income").reduce((a,m)=>a+ +m.amount,0);
  const expense = S.money.filter(m=>m.type==="expense").reduce((a,m)=>a+ +m.amount,0);
  const hide = S.settings.hideMoney;
  const show = n => hide ? "••••" : moneyFmt(n);
  return shell(`
  <div class="stat-grid">
    <div class="card"><div class="eyebrow">Tracked net</div><div class="price" style="font-size:30px">${show(income-expense)}</div><p class="muted small">Not a bank balance</p></div>
    <div class="card"><div class="eyebrow">Income</div><div class="price" style="font-size:30px">${show(income)}</div></div>
    <div class="card"><div class="eyebrow">Expenses</div><div class="price" style="font-size:30px">${show(expense)}</div></div>
  </div>
  <form class="card" id="money-form" style="margin-top:14px"><h3>Add money</h3>
    <div class="grid grid2">
      <label class="field">Type<select class="input" id="money-type"><option value="income">Income</option><option value="expense">Expense</option></select></label>
      <label class="field">Amount (GHS)<input class="input" id="money-amount" type="number" min="0" step="0.01" required></label>
    </div>
    <label class="field">Category / note<input class="input" id="money-note" placeholder="Data, transport, client payment…"></label>
    <button class="btn primary" style="width:100%">Save entry</button>
    <button class="btn ghost" type="button" data-act="toggle-money" style="width:100%">${hide?"Show amounts":"Hide amounts"}</button>
  </form>
  <div class="list">${S.money.slice().reverse().map(m=>`<div class="item row between"><span><b>${m.type==="income"?"+":"−"} ${show(+m.amount)}</b><br><span class="muted small">${esc(m.note||m.type)} · ${esc(m.date||"")}</span></span><button class="btn small danger" data-money-delete="${m.id}">Delete</button></div>`).join("") || `<div class="item muted">No entries yet. In chat you can say “I spent 20 cedis on transport” and confirm.</div>`}</div>`);
}
function workView() {
  const groups = [["needs","Needs you"],["running","Running"],["waiting","Waiting"],["done","Done"]];
  return shell(`
  <form class="card" id="work-form" style="margin-top:16px"><h3>Add work</h3>
    <label class="field">Task<input class="input" id="work-title" required placeholder="Prepare proposal for client"></label>
    <button class="btn primary" style="width:100%">Add to work queue</button></form>
  ${groups.map(([status,label])=>{
    const items = S.work.filter(w=>w.status===status);
    if (!items.length) return "";
    return `<div class="menu-group">${label}</div><div class="list">${items.map(w=>`
      <article class="item"><b>${esc(w.title)}</b><p class="muted small">${esc(w.note||"")}</p>
      <div class="row"><button class="btn small" data-work-done="${w.id}">Mark done</button>
      <button class="btn small danger" data-work-delete="${w.id}">Delete</button></div></article>`).join("")}</div>`;
  }).join("") || `<div class="item muted" style="margin-top:14px">Work queue is clear. Add a task or ask Scratch in chat.</div>`}`);
}
function approvalsView() {
  return shell(`<div class="list" style="margin-top:16px">${S.approvals.length ? S.approvals.map((a,i)=>`
    <article class="item"><div class="row between"><b>${esc(a.title)}</b><span class="chip">${esc(a.status)}</span></div>
    <p class="muted">${esc(a.body||"")}</p>
    ${a.status==="waiting"?`<div class="row"><button class="btn primary small" data-approve="${i}">Approve exact action</button>
    <button class="btn small" data-reject="${i}">Reject</button></div>`:""}
    </article>`).join("") : `<div class="item muted">Nothing waiting. Drafts, external reactions and browser submissions will appear here for your exact approval.</div>`}</div>`);
}
function briefView() {
  const waiting = S.approvals.filter(a=>a.status==="waiting").length;
  const open = S.work.filter(w=>w.status!=="done");
  return shell(`<div class="card" style="margin-top:16px">
    <div class="eyebrow">Morning brief</div><h2>${esc(greeting())}</h2>
    <p class="muted">Priority: <b style="color:var(--text)">${esc(waiting?waiting+" approval(s) waiting":open[0]?.title||"Set one clear goal for today")}</b></p>
    <ul class="ticks"><li>${open.length} open work item(s)</li><li>${S.goals.length} goal(s) tracked</li>
    <li>${S.documents.length} document(s) ready</li><li>Connected mail appears here after you connect Gmail</li></ul>
    <div class="row"><button class="btn primary" data-go="chat">Ask Scratch for today plan</button><button class="btn" data-go="work">Open work</button></div>
  </div>`);
}
function peopleMemoryView(kind) {
  const isPeople = kind==="people";
  const items = isPeople ? S.people : S.memory;
  return shell(`
  <form class="card" id="pm-form" data-kind="${kind}" style="margin-top:16px"><h3>${isPeople?"Add person":"Teach Scratch a memory"}</h3>
    <label class="field">${isPeople?"Name":"Memory"}<input class="input" id="pm-main" required placeholder="${isPeople?"Fareed":"I study Visual Arts at KASEC"}"></label>
    ${isPeople?`<label class="field">Note<input class="input" id="pm-note" placeholder="Friend from Tamale, ATS TECH"></label>`:""}
    <button class="btn primary" style="width:100%">Save with my approval</button></form>
  <div class="list">${items.length ? items.map((x,i)=>`<div class="item row between"><span><b>${esc(x.name||x.text)}</b><br><span class="muted small">${esc(x.note||"")}</span></span>
    <button class="btn small danger" data-pm-delete="${kind}|${i}">Delete</button></div>`).join("")
    : `<div class="item muted">Nothing saved yet. Scratch only remembers what you approve.</div>`}</div>`);
}

/* ---------- browser / connections ---------- */
let browserTask = null;
function browserView() {
  const t = browserTask;
  return shell(`
  <form class="card" id="browser-form" style="margin-top:16px">
    <label class="field">Task Scratch or enter a site<input class="input" id="browser-input" placeholder="Check my LinkedIn messages — or example.com"></label>
    <button class="btn primary" style="width:100%">${icon("globe",17)} Open browser and do it</button>
    <p class="muted small">Scratch opens the browser itself and you watch. It stops for your approval before sending, posting, submitting, buying, deleting or reacting.</p>
  </form>
  <div class="viewport" id="browser-viewport" style="margin-top:14px">
    ${t?.screenshot ? `<img src="${t.screenshot}" alt="Live browser page">`
      : `<div style="padding:24px"><div style="color:var(--orange)">${icon("globe",42)}</div>
         <h3>${esc(t?.statusLabel || "Browser ready")}</h3>
         <p style="color:#bbb">${esc(t?.message || "Give Scratch a task above. The page will appear here as it works.")}</p></div>`}
  </div>
  ${t ? `<div class="card" style="margin-top:12px">
    <div class="row between"><b>${esc(t.title || t.instruction || "Browser task")}</b><span class="chip">${esc(t.status||"running")}</span></div>
    <p class="muted small">${esc(t.url||"")} ${t.updatedAt?"· Updated "+esc(t.updatedAt):""}</p>
    <div class="step-log">${(t.steps||[]).map(s=>`<div>› ${esc(typeof s==="string"?s:s.label||JSON.stringify(s))}</div>`).join("")}</div>
    ${t.report?`<p class="muted">${esc(t.report)}</p>`:""}
    ${t.approval?`<div class="notice"><b>Approval needed</b><p>${esc(t.approval.description||"Approve this exact action?")}</p>
      <div class="row"><button class="btn primary small" data-browser-action="approve">Approve</button>
      <button class="btn small" data-browser-action="cancel">Cancel task</button></div></div>`
      : `<div class="row"><button class="btn small" data-browser-action="cancel">Cancel</button>
         <button class="btn small" data-act="browser-retry">Retry</button></div>`}
  </div>`:""}`);
}
function stopBrowserPoll() { if (browserPoll) { clearInterval(browserPoll); browserPoll = null; } }
async function startBrowserTask(instruction) {
  browserTask = {instruction, status:"starting", statusLabel:"Opening browser…", steps:["Opening browser…"], updatedAt:new Date().toLocaleTimeString()};
  if (view!=="browser") go("browser"); else render();
  try {
    const isUrl = /^https?:\/\//i.test(instruction) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(instruction);
    const data = await api("/api/browser/tasks", {method:"POST", body:{instruction, url:isUrl?instruction:""}, allowError:true});
    if (!data.ok) {
      browserTask = {instruction, status:"backend_required", statusLabel:"Browser worker not connected yet",
        message:data.message, steps:["Browser screen opened","Worker service is not connected yet — see deployment guide"], updatedAt:new Date().toLocaleTimeString()};
      render(); return;
    }
    browserTask = Object.assign({}, data.task || data, {instruction});
    S.usage.browser++; save(false); render();
    pollBrowser();
  } catch (e) {
    browserTask = {instruction, status:"failed", statusLabel:"Browser could not start", message:e.message, steps:["Start failed — tap Retry"], updatedAt:new Date().toLocaleTimeString()};
    render();
  }
}
function pollBrowser() {
  stopBrowserPoll();
  if (!browserTask?.id) return;
  let misses = 0;
  browserPoll = setInterval(async () => {
    if (view!=="browser") return stopBrowserPoll();
    try {
      const data = await api(`/api/browser/tasks?id=${encodeURIComponent(browserTask.id)}`, {allowError:true});
      if (data.ok) { browserTask = Object.assign({}, browserTask, data.task || data, {updatedAt:new Date().toLocaleTimeString()}); misses=0; render(); }
      else if (++misses >= 3) { browserTask.statusLabel="Connection to browser worker lost"; browserTask.message=data.message; stopBrowserPoll(); render(); }
      if (["done","failed","cancelled","waiting_owner"].includes(browserTask.status)) stopBrowserPoll();
    } catch { if (++misses>=3) stopBrowserPoll(); }
  }, 2500);
}
function connectionsView() {
  return shell(`<div id="connections-list" class="list" style="margin-top:16px"><div class="item muted">Loading connection states…</div></div>
  <div class="notice">Scratch never asks for passwords in chat. OAuth accounts connect through the provider. LinkedIn, WhatsApp, X and YouTube use Cloud Browser with your approval.</div>`);
}
async function loadConnections() {
  try {
    const data = await api("/api/connections");
    const el = $("#connections-list"); if (!el) return;
    el.innerHTML = data.providers.map(p=>`<article class="item"><div class="row between"><b>${esc(p.name)}</b>
      <span class="chip">${p.status==="oauth_ready"?"Ready to connect":p.status==="browser"?"Cloud Browser":"Setup required"}</span></div>
      <p class="muted small">${esc(p.note)}</p>
      <button class="btn small" data-connect="${esc(p.id)}|${esc(p.status)}">${p.status==="browser"?"Open in Cloud Browser":"Connect"}</button></article>`).join("");
  } catch (e) { const el=$("#connections-list"); if (el) el.innerHTML = `<div class="error">${esc(e.message)}</div>`; }
}

/* ---------- privacy / billing / settings ---------- */
function privacyView() {
  return shell(`<div class="card" style="margin-top:16px"><h3>Your data, your control</h3>
  <p class="muted">Scratch stores account, chat, memory, people, goals, money, documents, uploads, browser tasks and feedback only to serve you. No selling data. No sending without approval.</p>
  <div class="row">
    <button class="btn" data-act="export-data">Export my data</button>
    <button class="btn" data-go="connections">Connected accounts</button>
    <button class="btn" data-act="privacy-page">Privacy Policy</button>
    <button class="btn" data-act="terms-page">Terms</button>
  </div></div>
  <div class="list">
    ${[["chat","Delete chats"],["documents","Delete documents"],["money","Delete money data"],["memory","Delete memory & people"],["browser","Delete browser history"]]
      .map(([k,label])=>`<div class="item row between"><span><b>${label}</b></span><button class="btn small danger" data-delete-type="${k}">Delete</button></div>`).join("")}
    <div class="item row between"><span><b>Pause Scratch</b><br><span class="muted small">Stop proactive work until you resume</span></span>
      <button class="btn small" data-act="pause">${S.settings.paused?"Resume":"Pause"}</button></div>
    <div class="item row between"><span><b>Delete account & all data</b><br><span class="muted small">Permanent. Export first if needed.</span></span>
      <button class="btn small danger" data-act="delete-account">Delete</button></div>
  </div>`);
}
function billingView() {
  const plan = S.user?.plan || "free";
  return shell(`
  <div class="card" style="margin-top:16px"><div class="eyebrow">Current plan</div>
    <h2 style="text-transform:capitalize">${esc(plan)} ${S.localMode?"(device mode)":""}</h2>
    <p class="muted">Usage this month: ${S.usage.chat} chats · ${S.usage.browser} browser tasks · ${S.usage.documents} documents · ${S.usage.callMinutes} call minutes</p></div>
  <div class="grid grid2" style="margin-top:14px">
    <article class="card"><h3>Free</h3><div class="price">$0<span> / month</span></div>
      <ul class="ticks"><li>Chat, story, goals, money</li><li>Documents on device</li><li>Privacy controls</li></ul></article>
    <article class="card price-card pro"><span class="pop">PRO</span><div class="eyebrow">Pro</div><div class="price">$9<span> / month</span></div>
      <ul class="ticks"><li>More voice + browser tasks</li><li>Connected accounts</li><li>Cloud sync + priority speed</li></ul>
      <button class="btn primary" data-act="upgrade" ${plan==="pro"?"disabled":""}>${plan==="pro"?"Pro active":"Upgrade to Pro — $9"}</button>
      <p class="muted small">Yearly $90. Checkout opens through Paystack when payments are live. No card details in Scratch.</p></article>
  </div>
  <div class="card" style="margin-top:14px"><h3>Invoices</h3><p class="muted">${plan==="pro"?"Receipts will appear here after payment.":"No invoices yet."}</p></div>`);
}
function settingsView() {
  return shell(`${installCard(true)}<div class="card" style="margin-top:16px"><h3>Your Scratch person</h3>
    <div class="person-stage"><div class="aura" style="width:190px">${personSVG(S.person,S.emotion)}</div></div>
    <label class="field">Name<input class="input" id="person-name" value="${esc(S.personName)}"></label>
    <div class="row">${Object.entries(PEOPLE).map(([k,v])=>`<button class="btn ${S.person===k?"primary":""}" data-person="${k}">${v.label} person</button>`).join("")}</div>
    <p class="muted small">Voice matches the person: woman person uses a young woman voice, man person uses a young man voice.</p>
    <label class="field">Voice speed<input class="input" id="voice-speed" type="range" min="0.8" max="1.2" step="0.05" value="${S.settings.voiceSpeed||1}"></label>
    <div class="row"><button class="btn" data-act="voice-preview">Preview voice</button>
    <button class="btn primary" data-act="save-settings">Save</button></div></div>
  <div class="card" style="margin-top:14px"><h3>Theme</h3><div class="row">
    ${["light","dark","system"].map(t=>`<button class="btn ${S.theme===t?"primary":""}" data-theme-set="${t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}
  </div></div>`);
}
function themeView() { return settingsView(); }

/* ---------- modal / feedback ---------- */
function modal(html) { $("#modal-root").innerHTML = `<div class="modal-back"><div class="modal">${html}</div></div>`; }
function closeModal() { $("#modal-root").innerHTML = ""; }
function confirmModal(title, body, confirmLabel, onConfirm) {
  modal(`<h3>${esc(title)}</h3><p class="muted">${esc(body)}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="modal-cancel">Cancel</button>
    <button class="btn primary" id="modal-ok">${esc(confirmLabel)}</button></div>`);
  $("#modal-cancel").onclick = closeModal;
  $("#modal-ok").onclick = () => { closeModal(); onConfirm(); };
}
function feedbackPrompt(context="chat") {
  let rating = 0;
  modal(`<h3>How was that?</h3><p class="muted">Leave a comment for Scratch. Skip anytime.</p>
    <div class="stars">${[1,2,3,4,5].map(n=>`<button data-star="${n}" aria-label="${n} stars">★</button>`).join("")}</div>
    <label class="field">Comment<textarea class="input" id="feedback-comment" rows="3" placeholder="What worked? What should improve?"></textarea></label>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="feedback-skip">Skip</button>
    <button class="btn primary" id="feedback-send">Send comment</button></div>`);
  $$("[data-star]").forEach(b=>b.onclick=()=>{ rating=+b.dataset.star; $$("[data-star]").forEach(x=>x.classList.toggle("on",+x.dataset.star<=rating)); });
  $("#feedback-skip").onclick = closeModal;
  $("#feedback-send").onclick = async () => {
    const comment = $("#feedback-comment").value.trim();
    S.feedback.push({rating,comment,context,at:new Date().toISOString()}); save(false);
    await api("/api/feedback",{method:"POST",body:{rating,comment,context}}).catch(()=>{});
    closeModal(); toast("Thank you for your comment");
  };
}

/* ---------- render ---------- */
function render() {
  applyTheme();
  const root = $("#app");
  const inApp = S.user || S.localMode;
  if (!inApp && !["landing","login","register","reset","reset-confirm","privacy-page","terms-page"].includes(view)) view = "landing";
  switch (view) {
    case "landing": root.innerHTML = landing(); break;
    case "login": case "register": case "reset": case "reset-confirm": root.innerHTML = authView(view); break;
    case "privacy-page": case "terms-page": root.innerHTML = legalView(view); break;
    case "home": root.innerHTML = homeView(); break;
    case "menu": root.innerHTML = menuView(); break;
    case "profile": root.innerHTML = profileView(); break;
    case "chat": root.innerHTML = chatView(); { const l=$("#chat-list"); if(l) l.lastElementChild?.scrollIntoView({block:"end"}); } break;
    case "call": root.innerHTML = callView(); break;
    case "story": root.innerHTML = storyView(); break;
    case "documents": root.innerHTML = documentsView(); break;
    case "goals": root.innerHTML = goalsView(); break;
    case "money": root.innerHTML = moneyView(); break;
    case "work": root.innerHTML = workView(); break;
    case "approvals": root.innerHTML = approvalsView(); break;
    case "brief": root.innerHTML = briefView(); break;
    case "people": root.innerHTML = peopleMemoryView("people"); break;
    case "memory": root.innerHTML = peopleMemoryView("memory"); break;
    case "browser": root.innerHTML = browserView(); break;
    case "connections": root.innerHTML = connectionsView(); loadConnections(); break;
    case "privacy": root.innerHTML = privacyView(); break;
    case "billing": root.innerHTML = billingView(); break;
    case "settings": case "theme-page": root.innerHTML = settingsView(); break;
    default: root.innerHTML = inApp ? homeView() : landing();
  }
  bind();
}

/* ---------- events ---------- */
function download(name, content, type="text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content],{type})); a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
function bind() {
  $$("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
  $$("[data-person]").forEach(b=>b.onclick=()=>{ S.person=b.dataset.person; save(false); render(); toast(PEOPLE[S.person].label+" person selected"); });
  $$("[data-theme-set]").forEach(b=>b.onclick=()=>{ S.theme=b.dataset.themeSet; save(false); render(); });
  $$("[data-act]").forEach(b=>b.onclick=async (e)=>{
    const act = b.dataset.act;
    if (act==="landing") { e.preventDefault(); go("landing",false); }
    if (act==="login"||act==="register"||act==="reset") { e.preventDefault(); go(act); }
    if (act==="privacy-page"||act==="terms-page") { e.preventDefault(); go(act); }
    if (act==="back") back();
    if (act==="theme") { S.theme = document.documentElement.dataset.theme==="dark" ? "light" : "dark"; save(false); render(); }
    if (act==="local") { S.localMode=true; save(false); go(consumePendingGo(),false); toast("Device mode on"); }
    if (act==="logout") {
      confirmModal("Log out?","Scratch will lock on this device. Your synced data stays in your account.","Log out", async ()=>{
        await api("/api/auth/logout",{method:"POST",body:{}}).catch(()=>{});
        S.user=null; S.localMode=false; save(false); viewStack=[]; go("landing",false);
      });
    }
    if (act==="install-app") { if (isIOS() && !window.__scratchInstallPrompt) act="install-ios"; else await promptInstall(); }
    if (act==="install-dismiss") { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())); render(); }
    if (act==="install-ios") modal(`<div style="text-align:center">${logoSVG(72)}
      <h3 style="margin-top:12px">Install Scratch on iPhone</h3></div>
      <ol class="muted" style="line-height:1.9;padding-left:22px">
        <li>Open Scratch in <b>Safari</b>.</li>
        <li>Tap the <b>Share</b> button.</li>
        <li>Tap <b>Add to Home Screen</b>.</li>
        <li>Tap <b>Add</b>. Scratch opens full-screen from its logo.</li>
      </ol>
      <button class="btn primary" style="width:100%" onclick="document.querySelector('#modal-root').innerHTML=''">Understood</button>`);
    if (act==="pw-eye") { const inp=b.closest(".pw-wrap")?.querySelector("input"); if(inp) inp.type = inp.type==="password" ? "text" : "password"; }
    if (act==="attach") $("#file-picker").click();
    if (act==="call-start") startCall();
    if (act==="call-talk") {
      if (callState?.listening && callState.recorder?.state==="recording") callState.recorder.stop();
      else startListening();
    }
    if (act==="call-mute" && callState) { callState.muted=!callState.muted; if(callState.muted){callState.audio?.pause(); speechSynthesis?.cancel();} render(); }
    if (act==="call-leave") {
      confirmModal("Leave call?","Scratch will stop talking and listening immediately.","Leave call",()=>{
        endCallSilently(); render(); setTimeout(()=>feedbackPrompt("call"), 350);
      });
    }
    if (act==="browser-retry" && browserTask?.instruction) startBrowserTask(browserTask.instruction);
    if (act==="toggle-money") { S.settings.hideMoney=!S.settings.hideMoney; save(false); render(); }
    if (act==="pause") { S.settings.paused=!S.settings.paused; save(); render(); toast(S.settings.paused?"Scratch paused":"Scratch resumed"); }
    if (act==="export-data") download("scratch-my-data.json", JSON.stringify(S,null,2), "application/json");
    if (act==="delete-account") {
      confirmModal("Delete account and all data?","This removes Scratch data on this device. Account deletion on the server completes through Privacy support until self-service deletion is enabled.","Delete everything here",()=>{
        localStorage.removeItem(LS_KEY); S=blank(); go("landing",false); toast("Local Scratch data deleted");
      });
    }
    if (act==="upgrade") {
      try {
        const data = await api("/api/billing/checkout",{method:"POST",body:{}});
        if (data.live && data.checkoutUrl) location.href = data.checkoutUrl;
        else modal(`<h3>Pro — $9/month</h3><p class="muted">${esc(data.message||"Payments are not live yet.")}</p><button class="btn primary" onclick="document.querySelector('#modal-root').innerHTML=''">Understood</button>`);
      } catch (err) { toast(err.message); }
    }
    if (act==="save-settings") {
      S.personName = $("#person-name").value.trim() || "Scratch";
      S.settings.voiceSpeed = +$("#voice-speed").value || 1;
      save(); toast("Saved"); render();
    }
    if (act==="voice-preview") {
      const wasActive = callState?.active;
      if (!wasActive) callState = {active:true, generation:Date.now(), muted:false};
      await speak(`Hello, I am ${S.personName}. This is my young voice.`);
      if (!wasActive) callState = null;
    }
  });
  $$("[data-quick]").forEach(b=>b.onclick=()=>{
    const q=b.dataset.quick;
    if (q==="task") go("work"); if (q==="goal") go("goals"); if (q==="money") go("money");
    if (q==="document") { S.documents.unshift({id:uid(),title:"Untitled document",type:"Blank document",body:"",at:new Date().toISOString()}); S.usage.documents++; save(); go("documents"); }
  });
  $$("[data-react-toggle]").forEach(b=>b.onclick=()=>{ const el=document.getElementById("react-"+b.dataset.reactToggle); if(el) el.hidden=!el.hidden; });
  $$("[data-chat-retry]").forEach(b=>b.onclick=async ()=>{ const t=window.__chatRetryText; window.__chatError=""; if(S.chat.length && S.chat[S.chat.length-1].role==="user" && S.chat[S.chat.length-1].content===t) S.chat.pop(); await sendChat(t, window.__chatRetryMode||"chat"); render(); });
  $$("[data-react]").forEach(b=>b.onclick=()=>{
    const [i,r]=b.dataset.react.split("|"); const m=S.chat[+i]; if(!m) return;
    m.reactions=m.reactions||{}; m.reactions[r]=(m.reactions[r]||0)+1; save(false); render();
  });
  $$("[data-story]").forEach(b=>b.onclick=async ()=>{ await sendChat("Start an interactive story: "+b.dataset.story, "story"); render(); });
  $$("[data-connect]").forEach(b=>b.onclick=()=>{
    const [id,status]=b.dataset.connect.split("|");
    if (status==="browser") startBrowserTask("Open "+id+" and check what needs my attention. Do not send anything.");
    else if (status==="oauth_ready") toast("OAuth connect opens through the provider in the live deployment.");
    else toast("Setup required: add provider keys in Vercel first.");
  });
  $$("[data-browser-action]").forEach(b=>b.onclick=async ()=>{
    const action=b.dataset.browserAction;
    if (!browserTask?.id) { browserTask=null; render(); return; }
    const data = await api("/api/browser/action",{method:"POST",body:{taskId:browserTask.id,action},allowError:true}).catch(e=>({ok:false,message:e.message}));
    toast(data.ok ? "Sent to browser worker" : (data.message||"Browser action failed"));
    if (action==="cancel") { stopBrowserPoll(); browserTask.status="cancelled"; render(); }
    else pollBrowser();
  });
  $$("[data-delete-type]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.deleteType;
    confirmModal("Delete this data?","This cannot be undone on this device.","Delete",()=>{
      if(k==="chat")S.chat=[]; if(k==="documents")S.documents=[]; if(k==="money"){S.money=[];S.budgets={};}
      if(k==="memory"){S.memory=[];S.people=[];} if(k==="browser"){S.browserTasks=[];browserTask=null;}
      save(); render(); toast("Deleted");
    });
  });
  // forms
  const auth = $("#auth-form");
  if (auth) auth.onsubmit = async (e)=>{
    e.preventDefault();
    const mode=auth.dataset.mode, fd=new FormData(auth);
    const body={name:fd.get("name")||"",email:fd.get("email")||"",password:fd.get("password")||"",
      token:new URLSearchParams(location.search).get("reset")||""};
    const path = mode==="register"?"/api/auth/register":mode==="login"?"/api/auth/login":
      mode==="reset"?"/api/auth/reset-request":"/api/auth/reset-confirm";
    const btn=$("#auth-submit"), original=btn.innerHTML;
    btn.disabled=true; btn.innerHTML=`<span class="spin"></span> ${mode==="login"?"Logging in…":"Working…"}`;
    const wake=setTimeout(()=>{ if(btn.disabled) btn.innerHTML=`<span class="spin"></span> Waking Scratch…`; }, 4000);
    $("#auth-error").innerHTML="";
    try {
      const data = await api(path,{method:"POST",body});
      clearTimeout(wake);
      if (data.user) { S.user=data.user; S.localMode=false; save(false); history.replaceState({},"","/"); go(consumePendingGo(),false); toast("Welcome to Scratch"); }
      else { btn.disabled=false; btn.innerHTML=original;
        $("#auth-error").innerHTML=`<div class="notice">${esc(data.message||"Done.")}</div>`;
        if(mode==="reset-confirm") setTimeout(()=>go("login"),900); }
    } catch (err) {
      clearTimeout(wake); btn.disabled=false; btn.innerHTML=original;
      $("#auth-error").innerHTML=`<div class="error">${esc(err.message)}<br><button class="btn small" type="button" id="auth-retry">Retry</button></div>`;
      $("#auth-retry").onclick=()=>auth.requestSubmit();
    }
  };
  const chatForm=$("#chat-form");
  if (chatForm) chatForm.onsubmit=async e=>{
    e.preventDefault(); const input=$("#chat-input"); const text=input.value.trim();
    if(!text && !pendingAttachments.length) return;
    input.value="";
    const moneyMatch = text.match(/i (spent|paid|received|earned)\s+(\d+(?:\.\d+)?)\s*(cedis|ghs|gh₵)?\s*(?:on|for|from)?\s*(.*)/i);
    const browserMatch = /^(open|check|browse|go to)\b/i.test(text) && /(linkedin|whatsapp|example\.|https?:|website|messages|browser)/i.test(text);
    await sendChat(text||"Please read my attachment.");
    if (moneyMatch) {
      const type=/spent|paid/i.test(moneyMatch[1])?"expense":"income";
      confirmModal("Save money entry?",`${type==="expense"?"Expense":"Income"} ${moneyFmt(+moneyMatch[2])} ${moneyMatch[4]||""}`,"Save entry",()=>{
        S.money.push({id:uid(),type,amount:+moneyMatch[2],note:moneyMatch[4]||type,date:new Date().toISOString().slice(0,10)}); save(); toast("Money entry saved");
      });
    } else if (browserMatch) startBrowserTask(text);
  };
  const callType=$("#call-type");
  if (callType) callType.onsubmit=async e=>{
    e.preventDefault(); const text=$("#call-input").value.trim(); if(!text)return; $("#call-input").value="";
    if(!callState?.active) callState={active:true,generation:Date.now(),muted:false,startedAt:Date.now()};
    const reply=await sendChat(text,"call"); await speak(reply);
  };
  const storyForm=$("#story-form");
  if (storyForm) storyForm.onsubmit=async e=>{ e.preventDefault(); const idea=$("#story-idea").value.trim(); if(idea){ await sendChat("Start an interactive story: "+idea,"story"); render(); } };
  const docCreate=$("#doc-create");
  if (docCreate) docCreate.onsubmit=async e=>{
    e.preventDefault(); const type=$("#doc-type").value, brief=$("#doc-brief").value.trim();
    toast("Scratch is creating your document…");
    const body=await sendChat(`Create a ${type}. Brief: ${brief||"Use my saved context"}. Complete professional document, mark missing facts [add: ...].`,"document");
    S.documents.unshift({id:uid(),title:(brief||type).slice(0,64),type,body,at:new Date().toISOString()});
    S.usage.documents++; save(); render();
  };
  $$("[data-doc-open]").forEach(b=>b.onclick=()=>{
    const d=S.documents[+b.dataset.docOpen];
    modal(`<h3>Edit document</h3><label class="field">Title<input class="input" id="doc-title" value="${esc(d.title)}"></label>
      <label class="field">Body<textarea class="input" id="doc-body" rows="14">${esc(d.body)}</textarea></label>
      <div class="row" style="justify-content:flex-end"><button class="btn" id="doc-cancel">Cancel</button>
      <button class="btn primary" id="doc-save">Save</button></div>`);
    $("#doc-cancel").onclick=closeModal;
    $("#doc-save").onclick=()=>{ d.title=$("#doc-title").value; d.body=$("#doc-body").value; save(); closeModal(); render(); };
  });
  $$("[data-doc-improve]").forEach(b=>b.onclick=async ()=>{
    const d=S.documents[+b.dataset.docImprove]; toast("Improving…");
    d.body=await sendChat("Improve this document professionally. Return only the improved document:\n\n"+d.body,"document");
    save(); render();
  });
  $$("[data-doc-export]").forEach(b=>b.onclick=()=>{
    const d=S.documents[+b.dataset.docExport];
    modal(`<h3>Export document</h3><p class="muted">Choose a format.</p><div class="row">
      <button class="btn" id="exp-txt">Text</button><button class="btn" id="exp-md">Markdown</button>
      <button class="btn primary" id="exp-pdf">Print / PDF</button></div>`);
    $("#exp-txt").onclick=()=>download(d.title+".txt",d.body);
    $("#exp-md").onclick=()=>download(d.title+".md","# "+d.title+"\n\n"+d.body,"text/markdown");
    $("#exp-pdf").onclick=()=>{ const w=open("","_blank"); w.document.write(`<title>${esc(d.title)}</title><pre style="font-family:Georgia,serif;white-space:pre-wrap;line-height:1.6;padding:40px">${esc(d.body)}</pre>`); w.document.close(); w.print(); };
  });
  $$("[data-doc-delete]").forEach(b=>b.onclick=()=>{ S.documents.splice(+b.dataset.docDelete,1); save(); render(); });
  const goalForm=$("#goal-form");
  if (goalForm) goalForm.onsubmit=e=>{ e.preventDefault();
    S.goals.unshift({id:uid(),title:$("#goal-title").value,deadline:$("#goal-deadline").value,category:$("#goal-cat").value,why:$("#goal-why").value,progress:0});
    save(); render(); };
  $$("[data-goal-progress]").forEach(b=>b.onclick=()=>{ const g=S.goals[+b.dataset.goalProgress]; g.progress=Math.min(100,(g.progress||0)+10); save(); render(); });
  $$("[data-goal-task]").forEach(b=>b.onclick=()=>{ const g=S.goals[+b.dataset.goalTask];
    S.work.unshift({id:uid(),title:"Next step: "+g.title,status:"needs",note:g.why||""}); save(); go("work"); });
  $$("[data-goal-delete]").forEach(b=>b.onclick=()=>{ S.goals.splice(+b.dataset.goalDelete,1); save(); render(); });
  const moneyForm=$("#money-form");
  if (moneyForm) moneyForm.onsubmit=e=>{ e.preventDefault();
    S.money.push({id:uid(),type:$("#money-type").value,amount:+$("#money-amount").value,note:$("#money-note").value,date:new Date().toISOString().slice(0,10)});
    save(); render(); };
  $$("[data-money-delete]").forEach(b=>b.onclick=()=>{ S.money=S.money.filter(m=>m.id!==b.dataset.moneyDelete); save(); render(); });
  const workForm=$("#work-form");
  if (workForm) workForm.onsubmit=e=>{ e.preventDefault();
    S.work.unshift({id:uid(),title:$("#work-title").value,status:"needs",note:""}); save(); render(); };
  $$("[data-work-done]").forEach(b=>b.onclick=()=>{ const w=S.work.find(x=>x.id===b.dataset.workDone); if(w)w.status="done"; save(); render(); });
  $$("[data-work-delete]").forEach(b=>b.onclick=()=>{ S.work=S.work.filter(x=>x.id!==b.dataset.workDelete); save(); render(); });
  $$("[data-approve]").forEach(b=>b.onclick=()=>{ S.approvals[+b.dataset.approve].status="approved"; save(); render(); toast("Approved. Scratch will carry out the exact action."); });
  $$("[data-reject]").forEach(b=>b.onclick=()=>{ S.approvals[+b.dataset.reject].status="rejected"; save(); render(); });
  const pmForm=$("#pm-form");
  if (pmForm) pmForm.onsubmit=e=>{ e.preventDefault(); const kind=pmForm.dataset.kind;
    if(kind==="people") S.people.unshift({name:$("#pm-main").value,note:$("#pm-note")?.value||""});
    else S.memory.unshift({text:$("#pm-main").value});
    save(); render(); };
  $$("[data-pm-delete]").forEach(b=>b.onclick=()=>{ const [kind,i]=b.dataset.pmDelete.split("|");
    (kind==="people"?S.people:S.memory).splice(+i,1); save(); render(); });
  const browserForm=$("#browser-form");
  if (browserForm) browserForm.onsubmit=e=>{ e.preventDefault(); const v=$("#browser-input").value.trim(); if(v) startBrowserTask(v); };
  const menuSearch=$("#menu-search");
  if (menuSearch) menuSearch.oninput=()=>{
    const q=menuSearch.value.toLowerCase();
    $$("#menu-list .menu-row").forEach(r=>r.style.display=r.dataset.search.includes(q)?"":"none");
    $$("#menu-list .menu-group").forEach(g=>g.style.display=q?"none":"");
  };
}
/* uploads */
$("#file-picker").addEventListener("change", async (e)=>{
  for (const file of e.target.files) {
    if (file.size > 8*1024*1024) { toast(file.name+" is over 8MB"); continue; }
    const att={name:file.name,mimeType:file.type||"application/octet-stream"};
    if (file.type.startsWith("image/")) att.dataUrl = await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(file);});
    else if (/text|json|markdown|csv/.test(file.type) || /\.(txt|md|csv|json)$/i.test(file.name)) att.text = (await file.text()).slice(0,20000);
    else att.text = "[File attached: "+file.name+". Text extraction for this type runs in Documents.]";
    pendingAttachments.push(att);
    if (view==="documents" && att.text) {
      S.documents.unshift({id:uid(),title:file.name,type:"Uploaded",body:att.text,at:new Date().toISOString()});
      pendingAttachments=[]; save(); render(); toast("Document added");
    }
  }
  e.target.value="";
  const prev=$("#attach-preview");
  if (prev) prev.innerHTML=pendingAttachments.map(a=>`<span class="chip">${esc(a.name)}</span>`).join("");
  if (pendingAttachments.length) toast(pendingAttachments.length+" file(s) attached — send your message");
});
/* init */
function hideSplash() {
  const el = $("#splash"); if (!el) return;
  setTimeout(() => { el.classList.add("hide"); setTimeout(() => el.remove(), 550); }, 650);
}
function showUpdatePrompt(worker) {
  if ($("#update-banner")) return;
  const bar = document.createElement("div");
  bar.className = "update-banner"; bar.id = "update-banner";
  bar.innerHTML = `${logoSVG(38)}<div style="flex:1;min-width:0"><b>New Scratch version ready</b><div class="muted small">Tap Update to load the fixed design. Your data stays safe.</div></div>
    <button class="btn ghost small" id="update-later">Later</button>
    <button class="btn primary small" id="update-now">Update</button>`;
  document.body.appendChild(bar);
  $("#update-later").onclick = () => bar.remove();
  $("#update-now").onclick = () => { bar.remove(); worker.postMessage({type:"SKIP_WAITING"}); };
}
async function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js?v=8", {updateViaCache:"none"});
    reg.update().catch(()=>{});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(()=>{}); });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdatePrompt(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing; if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) showUpdatePrompt(worker);
      });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading) return; reloading = true; location.reload();
    });
  } catch {}
}
addEventListener("scratch-installable", () => { if (["landing","menu","settings","profile"].includes(view)) render(); });
addEventListener("scratch-installed", () => { toast("Scratch installed"); render(); });
(async function init(){
  applyTheme();
  registerSW();
  const params=new URLSearchParams(location.search);
  if (params.get("reset")) view="reset-confirm";
  const goTarget = params.get("go");
  if (goTarget && ["chat","call","browser"].includes(goTarget)) {
    if (S.user || S.localMode) view = goTarget;
    else { localStorage.setItem("scratch_pending_go", goTarget); view = "landing"; }
    history.replaceState({}, "", "/");
  }
  try {
    const me=await api("/api/auth/me",{allowError:true});
    if (me.ok && me.user) { S.user=me.user; S.localMode=false; if(view==="landing") view="home"; }
  } catch {}
  if (params.get("billing")) toast("Billing return received. Plan updates after payment confirmation.");
  render();
  hideSplash();
})();

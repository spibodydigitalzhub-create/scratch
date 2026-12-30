"use strict";
/* Scratch Public — phone-first PWA. No secrets in client. API keys live in Vercel env. */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36);
const debounce=(fn,ms=180)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}};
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
  lock:"M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3",
  plus:"M12 5v14M5 12h14",
  compose:"M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  copy:"M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  clock:"M12 21a9 9 0 1 0-9-9 9 9 0 0 0 9 9m0-13v5l3 2",
  trash:"M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v6M14 11v6",
  smile:"M12 21a9 9 0 1 0-9-9 9 9 0 0 0 9 9M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
  volume:"M4 10v4h4l5 4V6l-5 4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11",
  refresh:"M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5",
  bell:"M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15zM10 21a2.2 2.2 0 0 0 4 0",
  search:"M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12M20 20l-3.8-3.8",
  x:"M6 6l12 12M18 6L6 18"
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
  woman:{label:"Amara · warm & sharp",trait:"Warm, organised, notices feelings early", skin:"#8a5636", skinLight:"#a9714a", skinShadow:"#6e4025", hair:"#17100b", hairLight:"#3a2618", cloth:"#23232c", style:"waves", img:"assets/people/amara.webp"},
  man:{label:"Kwame · calm & direct",trait:"Calm, practical, gets things done", skin:"#7c4c2c", skinLight:"#99643c", skinShadow:"#5f3820", hair:"#100b08", hairLight:"#2c1e13", cloth:"#1b1b22", style:"crop", img:"assets/people/kwame.webp"},
  neutral:{label:"Noa · curious & gentle",trait:"Curious, gentle, creative thinker", skin:"#96633e", skinLight:"#b38055", skinShadow:"#774a2a", hair:"#20140d", hairLight:"#45301d", cloth:"#2a2a33", style:"curls", img:"assets/people/noa.webp"}
};
/* Serious, elegant illustrated presence — refined portrait, calm premium
   lighting, subtle breathing/blink/mouth. Never childish cartoon. */
function personSVG(kind="woman", emotion="calm", speaking=false, cls="person") {
  const p = PEOPLE[kind] || PEOPLE.woman;
  const name = p.label.split(" ·")[0];
  return `<img class="${cls} person-photo ${speaking?"speaking":""} emotion-${emotion}" src="${p.img}" alt="${name}, AI companion portrait" loading="lazy" decoding="async" width="640" height="640">`;
}
/* ---------- state ---------- */
const LS_KEY = "scratch_public_v1";
const blank = () => ({
  user:null, localMode:false, theme:"system", person:"woman", personName:"Scratch",
  emotion:"calm", chat:[], chatHistory:[], currentChatId:"", stories:[], documents:[], goals:[], money:[], budgets:{},
  work:[], approvals:[], reminders:[], memory:[], people:[], feedback:[], settings:{voiceSpeed:1, hideMoney:false},
  browserTasks:[], followUps:[], usage:{chat:0, browser:0, documents:0, callMinutes:0}
});
let S = blank();
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(LS_KEY) || "{}")); } catch {}
if (!Array.isArray(S.chat)) S.chat = [];
if (!Array.isArray(S.chatHistory)) S.chatHistory = [];
if (!Array.isArray(S.reminders)) S.reminders = [];
if (!S.currentChatId) S.currentChatId = uid();
/* v12: after login / device mode / reopen there is NO home or landing.
   A known user goes straight to chat, even before /api/auth/me answers. */
let chatBusy=false;
let view = (S.user || S.localMode) ? "chat" : "landing", viewStack = [], pendingAttachments = [], callState = null, browserPoll = null;
let clearComposerOnRender = false;

let syncTimer=null, syncBusy=false;
function save(sync=true) {
  localStorage.setItem(LS_KEY, JSON.stringify(S));
  if (sync && S.user && !S.localMode) { /* debounce: one sync, not a storm */
    clearTimeout(syncTimer);
    syncTimer=setTimeout(()=>{ if(!syncBusy){syncBusy=true; syncData().catch(()=>{}).finally(()=>syncBusy=false);} }, 2500);
  }
}
async function syncData() {
  const payload = {profile:{person:S.person,personName:S.personName,theme:S.theme},
    chat:{current:S.chat.slice(-100), currentChatId:S.currentChatId, history:(S.chatHistory||[]).slice(0,30)},
    memory:S.memory, people:S.people, goals:S.goals, money:{entries:S.money,budgets:S.budgets},
    documents:S.documents, work:{work:S.work,approvals:S.approvals,reminders:(S.reminders||[]).slice(0,100)}, stories:S.stories, settings:S.settings};
  for (const [ns,data] of Object.entries(payload)) {
    await api(`/api/data?namespace=${ns}`, {method:"PUT", body:{data}}).catch(()=>{});
  }
}
async function pullData() {
  if (!S.user || S.localMode) return;
  const mergeArr=(local,server,key)=>{ const seen=new Set((local||[]).map(x=>key(x))); return [...(local||[]), ...((server||[]).filter(x=>!seen.has(key(x))))]; };
  for (const ns of ["profile","chat","memory","people","goals","money","documents","work","stories","settings"]) {
    try {
      const r=await api(`/api/data?namespace=${ns}`,{allowError:true});
      if(!r.ok || r.data==null) continue;
      const d=r.data;
      if(ns==="profile"&&d){ if(d.person)S.person=d.person; if(d.personName)S.personName=d.personName; if(d.theme)S.theme=d.theme; }
      if(ns==="chat"){
        /* v12 object form {current,currentChatId,history}; old array form still read.
           Messages already archived in history never resurrect into current chat. */
        if (Array.isArray(d)) {
          const inHist=new Set((S.chatHistory||[]).flatMap(c=>(c.messages||[]).map(m=>m.at+"|"+m.content)));
          S.chat=mergeArr(S.chat,d.filter(m=>!inHist.has(m.at+"|"+m.content)),m=>m.at+"|"+m.content);
        } else if (d && typeof d==="object") {
          if (Array.isArray(d.history)) {
            const ids=new Set((S.chatHistory||[]).map(c=>c.id));
            S.chatHistory=[...(S.chatHistory||[]), ...d.history.filter(c=>c&&c.id&&!ids.has(c.id))].slice(0,30);
          }
          const inHist=new Set((S.chatHistory||[]).flatMap(c=>(c.messages||[]).map(m=>m.at+"|"+m.content)));
          if (Array.isArray(d.current)) S.chat=mergeArr(S.chat,d.current.filter(m=>!inHist.has(m.at+"|"+m.content)),m=>m.at+"|"+m.content);
        }
      }
      if(ns==="memory") S.memory=mergeArr(S.memory,d,m=>m.text);
      if(ns==="people") S.people=mergeArr(S.people,d,m=>m.name);
      if(ns==="goals") S.goals=mergeArr(S.goals,d,m=>m.id||m.title);
      if(ns==="documents") S.documents=mergeArr(S.documents,d,m=>m.id||m.title);
      if(ns==="stories") S.stories=mergeArr(S.stories,d,m=>m.id||m.title);
      if(ns==="money"&&d){ S.money=mergeArr(S.money,d.entries||[],m=>m.id); S.budgets=Object.assign({},d.budgets||{},S.budgets); }
      if(ns==="work"&&d){ S.work=mergeArr(S.work,d.work||[],m=>m.id||m.title); S.approvals=mergeArr(S.approvals,d.approvals||[],m=>m.id||m.title); if(Array.isArray(d.reminders)) S.reminders=mergeArr(S.reminders||[],d.reminders,m=>m.id); }
      if(ns==="settings"&&d) S.settings=Object.assign({},d,S.settings);
    } catch {}
  }
  save(false);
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
  if (view==="call" && next!=="call" && callState?.active) {
    confirmModal("Leave call?","Scratch will stop talking and listening immediately.","Leave call",()=>{ endCallSilently(); go(next,push); setTimeout(()=>feedbackPrompt("call"),350); });
    return;
  }
  if (push && view !== next) viewStack.push(view);
  view = next; stopBrowserPoll(); render(); scrollTo({top:0});
}
function back() { if(view==="call" && callState?.active){ confirmModal("Leave call?","Scratch will stop talking and listening immediately.","Leave call",()=>{ endCallSilently(); back(); setTimeout(()=>feedbackPrompt("call"),350); }); return; } const prev = viewStack.pop() || (S.user||S.localMode ? "chat" : "landing"); view = prev; stopBrowserPoll(); render(); scrollTo({top:0}); }
function contextString() {
  const bits = [];
  if (S.user) bits.push("Owner name: "+S.user.name);
  if (S.memory.length) bits.push("Memory:\n"+S.memory.slice(-20).map(m=>"- "+m.text).join("\n"));
  if (S.people.length) bits.push("People:\n"+S.people.map(p=>`- ${p.name}: ${p.note||""}`).join("\n"));
  if (S.goals.length) bits.push("Goals:\n"+S.goals.map(g=>`- ${g.title} (${g.progress||0}%, due ${g.deadline||"no date"})`).join("\n"));
  if (S.work.length) bits.push("Work:\n"+S.work.slice(-15).map(w=>`- [${w.status}] ${w.title}`).join("\n"));
  const upcoming=(S.reminders||[]).filter(r=>r.status==="active").slice(0,10);
  if (upcoming.length) bits.push("Reminders:\n"+upcoming.map(r=>`- ${r.title} at ${new Date(r.dueAt).toLocaleString()}`).join("\n"));
  return bits.join("\n\n");
}
function greeting() {
  const h = new Date().getHours();
  const part = h<12 ? "Good morning" : h<17 ? "Good afternoon" : "Good evening";
  const name = S.user?.name?.split(" ")[0] || "";
  return name ? `${part}, ${name}` : part;
}
/* ---------- chat history: new chat archives, never deletes ---------- */
function chatTitle(msgs) {
  const f = (msgs||[]).find(m=>m.role==="user" && m.content) || (msgs||[])[0];
  return ((f?.content || "Chat").replace(/\s+/g," ").slice(0,64)) || "Chat";
}
function archiveCurrentChat() {
  if (!S.chat.length) return;
  const id = S.currentChatId || uid();
  /* Archived copies keep text; large image data stays only in current chat
     so localStorage cannot blow up with old photos. */
  const msgs = S.chat.slice(-100).map(m=>({...m, attachments:(m.attachments||[]).map(a=>({name:a.name,mimeType:a.mimeType,text:a.text}))}));
  S.chatHistory = [{id, title:chatTitle(S.chat), messages:msgs,
    updatedAt:S.chat[S.chat.length-1]?.at || new Date().toISOString()},
    ...(S.chatHistory||[]).filter(c=>c.id!==id)].slice(0,30);
}
function newChat() {
  if (chatBusy) { toast("Wait for Scratch to finish this reply first"); return; }
  archiveCurrentChat();
  S.chat = []; S.currentChatId = uid(); pendingAttachments = []; window.__chatError = "";
  clearComposerOnRender = true; viewStack = []; view = "chat"; save(); render();
  setTimeout(()=>$("#chat-input")?.focus(), 60);
}
function openHistoryChat(id) {
  if (chatBusy) { toast("Wait for Scratch to finish this reply first"); return; }
  if (id === S.currentChatId) { view="chat"; render(); return; }
  const entry = (S.chatHistory||[]).find(c=>c.id===id); if (!entry) return;
  archiveCurrentChat();
  S.chatHistory = (S.chatHistory||[]).filter(c=>c.id!==id);
  S.chat = entry.messages || []; S.currentChatId = id;
  pendingAttachments = []; window.__chatError = "";
  clearComposerOnRender = true; viewStack = []; view = "chat"; save(); render();
}
/* ---------- in-chat voice dictation (Web Speech API) ---------- */
let dictation = null;
function startDictation() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    confirmModal("Voice typing not supported here",
      "This browser cannot do in-chat voice typing. You can still talk with Scratch on a voice call.",
      "Voice call", ()=>go("call"));
    return;
  }
  if (dictation) { dictation.stop(); return; }
  const input = $("#chat-input"); if (!input) return;
  const rec = new SR(); dictation = rec;
  rec.lang = navigator.language || "en-US"; rec.interimResults = true; rec.continuous = false;
  const base = input.value ? input.value.replace(/\s+$/,"") + " " : "";
  const btn = $("#dictate-btn");
  btn?.classList.add("dictating"); btn?.setAttribute("aria-label","Stop voice typing");
  toast("Listening… speak now");
  rec.onresult = (e) => {
    let final = "", interim = "";
    for (let i=0;i<e.results.length;i++) {
      if (e.results[i].isFinal) final += e.results[i][0].transcript;
      else interim += e.results[i][0].transcript;
    }
    input.value = base + final + interim;
    input.dispatchEvent(new Event("input",{bubbles:true}));
  };
  rec.onerror = (e) => toast(e.error==="not-allowed"
    ? "Microphone blocked. Allow microphone for Scratch, or type."
    : "Voice typing stopped. Try again or type.");
  rec.onend = () => { dictation = null; btn?.classList.remove("dictating"); btn?.setAttribute("aria-label","Voice typing"); input.focus(); };
  try { rec.start(); } catch { dictation = null; toast("Voice typing could not start. Type instead."); }
}
function autoGrow(el) { if (!el) return; el.style.height="auto"; el.style.height=Math.min(el.scrollHeight,120)+"px"; }
function updateSendBtn() {
  const btn = $("#chat-send"), input = $("#chat-input"); if (!btn || !input) return;
  btn.disabled = chatBusy || (!input.value.trim() && !pendingAttachments.length);
}

/* ---------- v13: + actions, slash commands, reminders, read aloud ---------- */
const COMMANDS = [
  {cmd:"brief", icon:"brief", label:"Morning brief", desc:"Your day, priority first", run:"Make my morning brief"},
  {cmd:"goal", icon:"goal", label:"Add a goal", desc:"Save a goal in chat", prefill:"Add a goal: "},
  {cmd:"task", icon:"work", label:"Add a task", desc:"Add to your work queue", prefill:"Add task: "},
  {cmd:"money", icon:"money", label:"Add money", desc:"Expense or income, you confirm", prefill:"I spent "},
  {cmd:"document", icon:"doc", label:"Create document", desc:"CV, letter, proposal and more", prefill:"Create a document: "},
  {cmd:"draft", icon:"check", label:"Draft for approval", desc:"Exact text, nothing sends alone", prefill:"Draft for approval: "},
  {cmd:"remember", icon:"brain", label:"Remember", desc:"Teach Scratch a memory", prefill:"Remember: "},
  {cmd:"remind", icon:"bell", label:"Remind me", desc:"Tomorrow at 7am, in 2 hours…", prefill:"Remind me tomorrow at 7am to "},
  {cmd:"research", icon:"search", label:"Research the web", desc:"Live search with sources", prefill:"Search for "},
  {cmd:"story", icon:"story", label:"Tell a story", desc:"Interactive, scene by scene", prefill:"Tell me a story about "},
  {cmd:"browser", icon:"globe", label:"Browser task", desc:"Watch Scratch browse, you approve", prefill:"Browse: "},
  {cmd:"call", icon:"call", label:"Voice call", desc:"Talk with your person", go:"call"},
  {cmd:"help", icon:"bolt", label:"What can you do?", desc:"See everything in chat", run:"What can you do?"}
];
const PLUS_ACTIONS = [
  ["doc","document","Create document","CV, letter, proposal…"],
  ["goal","goal","Add goal","Save it right here"],
  ["work","task","Add task","To your work queue"],
  ["money","money","Add money","You confirm before saving"],
  ["brief","brief","Morning brief","Priority first"],
  ["check","draft","Draft for approval","Nothing sends alone"],
  ["brain","remember","Remember","Teach Scratch"],
  ["bell","remind","Remind me","At a time you choose"],
  ["search","research","Research web","Live answers with sources"],
  ["globe","browser","Browser task","You watch and approve"],
  ["story","story","Story","Scene by scene"],
  ["call","call","Voice call","Talk like a person"],
  ["clip","upload","Upload file","Photo or document"]
];
function prefillComposer(text) {
  closeModal();
  if (view!=="chat") { view="chat"; viewStack=[]; render(); }
  const input=$("#chat-input"); if(!input) return;
  input.value=text; autoGrow(input); updateSendBtn(); hideSlashMenu();
  input.focus();
  try { input.setSelectionRange(text.length,text.length); } catch {}
}
function runCommand(c) {
  hideSlashMenu();
  if (!c) return;
  if (c.go) { go(c.go); return; }
  if (c.prefill) { prefillComposer(c.prefill); return; }
  if (c.run) { const input=$("#chat-input"); if(input){input.value="";autoGrow(input);updateSendBtn();} sendChat(c.run); }
}
function openPlusSheet() {
  modal(`<div class="sheet-head"><h3>Do it in chat</h3>
    <button class="icon-btn" id="plus-close" aria-label="Close">${icon("x",19)}</button></div>
    <div class="plus-grid">${PLUS_ACTIONS.map(([ic,key,label,desc])=>`
      <button class="plus-item" data-plus="${key}"><span class="ic">${icon(ic,21)}</span>
      <span><b>${label}</b><span>${desc}</span></span></button>`).join("")}</div>`);
  $("#plus-close").onclick=closeModal;
  $$("[data-plus]").forEach(b=>b.onclick=()=>{
    const key=b.dataset.plus;
    if (key==="upload") { closeModal(); $("#file-picker").click(); return; }
    const c=COMMANDS.find(x=>x.cmd===key);
    if (c) runCommand(c);
  });
  const back=$(".modal-back");
  if (back) back.onclick=e=>{ if(e.target===back) closeModal(); };
}
let slashActive=0, slashItems=[];
function hideSlashMenu(){ const m=$("#slash-menu"); if(m){m.hidden=true;m.innerHTML="";} slashItems=[]; }
function showSlashMenu(query) {
  const menu=$("#slash-menu"); if(!menu) return;
  const q=(query||"").toLowerCase();
  slashItems=COMMANDS.filter(c=>c.cmd.startsWith(q)||c.label.toLowerCase().includes(q));
  if (!slashItems.length) { hideSlashMenu(); return; }
  slashActive=Math.min(slashActive, slashItems.length-1);
  menu.innerHTML=slashItems.map((c,i)=>`<button type="button" class="slash-item ${i===slashActive?"active":""}" data-slash="${c.cmd}">
    <span class="ic">${icon(c.icon,18)}</span><span><b>/${c.cmd}</b><span>${c.desc}</span></span></button>`).join("");
  menu.hidden=false;
  $$("#slash-menu [data-slash]").forEach(b=>{
    b.onmousedown=e=>e.preventDefault();
    b.onclick=()=>runCommand(COMMANDS.find(c=>c.cmd===b.dataset.slash));
  });
}
function slashMenuOpen(){ const m=$("#slash-menu"); return !!(m && !m.hidden && slashItems.length); }

/* reminders: local timezone, persisted + synced in work namespace.
   Honest limit: no push server yet, so due reminders surface when
   Scratch is open or reopened (plus a device notification if the
   owner allowed it and the browser is running). */
function fmtWhen(iso) {
  const d=new Date(iso); if (isNaN(d)) return String(iso||"");
  return d.toLocaleString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit"});
}
function parseClock(str) {
  if (!str) return null;
  const m=String(str).toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!m) return null;
  let h=+m[1]; const min=m[2]?+m[2]:0;
  if (m[3]==="pm" && h<12) h+=12;
  if (m[3]==="am" && h===12) h=0;
  if (h>23||min>59) return null;
  return {h,min};
}
function parseReminder(text, now=new Date()) {
  const t=String(text||"").trim();
  const m=t.match(/^remind me\s+(.+?)\s+to\s+(.+)$/i);
  if (!m) return null;
  const when=m[1].trim().toLowerCase().replace(/[.,]+$/,"");
  const title=m[2].trim().replace(/[.!]+$/,"").trim();
  if (!title) return null;
  const due=new Date(now);
  let rel;
  if ((rel=when.match(/^in\s+(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)$/))) {
    const n=parseFloat(rel[1]), unit=rel[2];
    const ms=n*(unit.startsWith("min")?60000:unit.startsWith("hour")||unit.startsWith("hr")?3600000:unit.startsWith("day")?86400000:604800000);
    return {title, dueAt:new Date(now.getTime()+ms)};
  }
  const timeMatch=when.match(/(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/) || when.match(/\bat\s+(\d{1,2}:\d{2})\b/);
  const clock=timeMatch?parseClock(timeMatch[1]):null;
  const setClock=(d,defH=9,defMin=0)=>{ const c=clock||{h:defH,min:defMin}; d.setHours(c.h,c.min,0,0); return d; };
  if (/^tomorrow\b/.test(when)) { due.setDate(due.getDate()+1); return {title,dueAt:setClock(due)}; }
  if (/^tonight\b/.test(when)) return {title,dueAt:setClock(due,20,0)};
  if (/^today\b/.test(when)) return {title,dueAt:setClock(due)};
  const days={sunday:0,monday:1,tuesday:2,wednesday:3,thursday:4,friday:5,saturday:6};
  const dm=when.match(/^(?:on\s+)?(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (dm) {
    let add=(days[dm[2]]-now.getDay()+7)%7;
    setClock(due);
    if (add===0 && due<=now) add=7;
    if (dm[1]) add+=7;
    due.setDate(due.getDate()+add);
    return {title,dueAt:due};
  }
  if (/^(at\s+)?\d{1,2}(:\d{2})?\s*(am|pm)?$/.test(when) && clock) {
    setClock(due);
    if (due<=now) due.setDate(due.getDate()+1);
    return {title,dueAt:due};
  }
  const months={january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,october:9,november:10,december:11,jan:0,feb:1,mar:2,apr:3,jun:5,jul:6,aug:7,sep:8,sept:8,oct:9,nov:10,dec:11};
  const datem=when.match(/^(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\b/) || when.match(/^(?:on\s+)?([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (datem) {
    const a=datem[1], b=datem[2];
    const day=/^\d+$/.test(a)?+a:+b, mon=months[/^\d+$/.test(a)?b:a];
    if (mon!==undefined && day>=1 && day<=31) {
      due.setMonth(mon,day); setClock(due);
      if (due<=now) due.setFullYear(due.getFullYear()+1);
      return {title,dueAt:due};
    }
  }
  return null;
}
function activeReminders(){ return (S.reminders||[]).filter(r=>r.status==="active"||r.status==="due")
  .sort((a,b)=>new Date(a.dueAt)-new Date(b.dueAt)); }
function reminderActions(r, i) {
  const acts=[{label:"Show reminders",prompt:"Show my reminders"}];
  if (typeof Notification!=="undefined" && Notification.permission==="default")
    acts.push({label:"Allow notifications",reminderNotify:true});
  acts.push({label:"Cancel reminder",reminderCancel:r.id});
  return acts;
}
let reminderTimer=null, reminderExactTimer=null;
async function showReminderNotification(r) {
  if (typeof Notification==="undefined" || Notification.permission!=="granted") return;
  const opts={body:r.title, tag:"scratch-reminder-"+r.id, renotify:true,
    icon:"/assets/icons/icon-192.png", badge:"/assets/icons/favicon-32.png",
    data:{reminderId:r.id, url:"/?go=chat"},
    actions:[{action:"done",title:"Done"},{action:"snooze",title:"Snooze 1 hour"}]};
  try {
    const reg = ("serviceWorker" in navigator) ? await navigator.serviceWorker.ready : null;
    if (reg && reg.showNotification) { await reg.showNotification("Scratch reminder", opts); return; }
  } catch {}
  try { new Notification("Scratch reminder",{body:r.title,tag:opts.tag}); } catch {}
}
function scheduleNextReminder() {
  clearTimeout(reminderExactTimer);
  const next=activeReminders().find(r=>r.status==="active" && !r.notifiedAt);
  if (!next) return;
  const wait=Math.min(Math.max(new Date(next.dueAt).getTime()-Date.now(),0), 2147483647);
  reminderExactTimer=setTimeout(()=>{ checkDueReminders(); scheduleNextReminder(); }, wait);
}
function applyReminderAction(id, action) {
  const r=(S.reminders||[]).find(x=>x.id===id); if(!r) return;
  if (action==="done") r.status="done";
  else if (action==="snooze") { r.status="active"; r.notifiedAt=""; r.dueAt=new Date(Date.now()+3600000).toISOString(); }
  else return;
  save(); scheduleNextReminder(); render();
  toast(action==="done" ? "Reminder done" : "Snoozed 1 hour");
}
function checkDueReminders() {
  if (!(S.user||S.localMode)) return;
  const now=Date.now(); let changed=false;
  for (const r of (S.reminders||[])) {
    if (r.status==="active" && new Date(r.dueAt).getTime()<=now && !r.notifiedAt) {
      r.status="due"; r.notifiedAt=new Date().toISOString(); changed=true;
      pushAssistant("Reminder: "+r.title, {icon:"bell",title:"Reminder due",
        body:r.title+"\n"+fmtWhen(r.dueAt),
        actions:[{label:"Done",reminderDone:r.id,primary:true},
                 {label:"Snooze 1 hour",reminderSnooze:r.id},
                 {label:"Show reminders",prompt:"Show my reminders"}]});
      toast("Reminder due: "+r.title);
      showReminderNotification(r);
    }
  }
  if (changed) { save(); if (["chat","brief","work"].includes(view)) render(); }
  scheduleNextReminder();
}
async function enableReminderNotifications() {
  if (typeof Notification==="undefined") { toast("Notifications are not supported in this browser"); return; }
  try {
    const p=await Notification.requestPermission();
    toast(p==="granted"
      ? "Notifications allowed. Due reminders will notify on this device while Scratch or its service worker is running; fully-closed alerts need a push server (not live yet)."
      : "Notifications not allowed. Reminders will still appear in chat when Scratch opens.");
  } catch { toast("Could not ask for notifications here"); }
}
/* match goals/tasks by title words for progress updates */
function matchByWords(items, query) {
  const stop=new Set(["my","the","a","an","to","for","of","goal","task","please","update","mark","done","finished","complete","progress"]);
  const words=String(query||"").toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/)
    .filter(w=>w && !stop.has(w));
  if (!words.length) return {item:null,candidates:[]};
  const scored=(items||[]).map(item=>{
    const title=String(item.title||"").toLowerCase();
    let score=0;
    if (title.includes(words.join(" "))) score+=10;
    for (const w of words) if (title.includes(w)) score+=2;
    return {item,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  if (!scored.length) return {item:null,candidates:[]};
  if (scored.length>1 && scored[0].score===scored[1].score)
    return {item:null,candidates:scored.slice(0,4).map(x=>x.item)};
  return {item:scored[0].item,candidates:scored.slice(0,4).map(x=>x.item)};
}
/* read aloud: neural TTS first, device voice fallback, tap again stops */
let readAloud={index:-1,audio:null,token:0};
function stopReadAloud() {
  readAloud.token++;
  try { readAloud.audio?.pause(); } catch {}
  readAloud.audio=null; readAloud.index=-1;
  try { speechSynthesis?.cancel(); } catch {}
  $$("[data-msg-read]").forEach(b=>b.classList.remove("reading"));
}
function cleanForSpeech(text) {
  return String(text||"")
    .replace(/```[\s\S]*?```/g," code block. ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g,"$1")
    .replace(/[#>*_`|]/g," ")
    .replace(/\s+/g," ").trim().slice(0,1800);
}
async function toggleReadAloud(i, btn) {
  if (readAloud.index===i) { stopReadAloud(); return; }
  const m=S.chat[i]; if(!m||!m.content) return;
  stopReadAloud();
  const token=readAloud.token; readAloud.index=i;
  btn?.classList.add("reading");
  const text=cleanForSpeech(m.content);
  try {
    const data=await api("/api/tts",{method:"POST",body:{text,voice:S.person}});
    if (readAloud.token!==token) return;
    if (!data.audioBase64) throw new Error("no audio");
    const audio=new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
    readAloud.audio=audio;
    await new Promise(res=>{ audio.onended=res; audio.onerror=res; audio.play().catch(res); });
  } catch {
    if (readAloud.token!==token) return;
    await deviceSpeak(text);
  }
  if (readAloud.token===token) { readAloud.index=-1; readAloud.audio=null; btn?.classList.remove("reading"); }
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
  return "chat";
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
    </div>
    <div class="person-stage">
      <div class="aura">${personSVG(S.person, S.emotion)}</div>
      <div><h3>${esc(S.personName)} is here with you</h3><p class="muted" style="margin:0">An AI companion with a consistent personality, memory and voice — honest that it is AI, here to help you think, plan and get work done.</p></div>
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
  const sub = isReg ? "Meet your voice-first second self. Free plan, no card needed."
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
    <p class="muted small" style="text-align:center">Scratch is an AI companion, not a human or therapist. Nothing sends without your approval. Device mode keeps data only in this browser; account mode syncs privately.</p>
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
  ["Talk", [["chat","chat","Chat","Talk, upload, react"],["clock","history","Chat history","New chat and old chats"],["call","call","Voice call","Speak with your person"],["story","story","Story","Interactive storytelling"]]],
  ["Work", [["work","work","Work","Tasks and next steps"],["check","approvals","Approvals","Drafts waiting for you"],["brief","brief","Morning brief","Your day in one place"],["globe","browser","Cloud Browser","Watch Scratch browse"]]],
  ["Life", [["goal","goals","Goals","Milestones and progress"],["money","money","Money","Income, expenses, budgets"],["people","people","People","Who matters"],["brain","memory","Memory","What Scratch remembers"]]],
  ["Create", [["doc","documents","Documents","Create, edit, export"]]],
  ["Accounts", [["link","connections","Connections","Google, GitHub, Microsoft, Slack, Meta"]]],
  ["Settings", [["user","profile","Profile","Your account"],["user","settings","Person & voice","Change your Scratch"],["shield","privacy","Privacy","Export, delete, permissions"],["card","billing","Billing","Free and Pro $9"],["sun","theme-page","Theme","Light, dark or system"]]]
];
const TITLES = {home:"Chat",menu:"Menu",chat:"Chat",history:"Chats",call:"Voice call",story:"Story",work:"Work",approvals:"Approvals",brief:"Morning brief",browser:"Cloud Browser",goals:"Goals",money:"Money",people:"People",memory:"Memory",documents:"Documents",connections:"Connections",settings:"Person & voice",privacy:"Privacy",billing:"Billing","theme-page":"Theme",profile:"Profile"};
function shell(content, title) {
  /* v12 clean Percy chat: NO bottom nav, NO home. Header carries menu,
     person/profile, call and new chat. Everything else lives in Menu. */
  const approvals = S.approvals.filter(a=>a.status==="waiting").length;
  const menuBtn = `<button class="icon-btn head-btn" data-go="menu" aria-label="Menu">${icon("menu")}${approvals?`<span class="badge head-badge">${approvals}</span>`:""}</button>`;
  const newBtn = `<button class="icon-btn" data-act="new-chat" aria-label="New chat" title="New chat">${icon("compose")}</button>`;
  const profileBtn = `<button class="icon-btn" data-go="profile" aria-label="Profile">${icon("user")}</button>`;
  const head = view==="chat"
    ? `${menuBtn}
       <button class="chat-id" data-go="profile" aria-label="Profile">
         <span class="chat-avatar">${personSVG(S.person,S.emotion)}</span>
         <span class="chat-id-text"><b>${esc(S.personName)}</b><span>${S.settings.paused?"Paused":S.localMode?"Device mode · your second self":"Your second self · here with you"}</span></span>
       </button>
       <button class="icon-btn" data-go="call" aria-label="Voice call">${icon("call")}</button>
       ${newBtn}`
    : `<button class="icon-btn" data-act="back" aria-label="Back">${icon("back")}</button>
       <h2>${esc(title||TITLES[view]||"Scratch")}</h2>
       ${view!=="menu"?menuBtn:""}${newBtn}${view!=="profile"?profileBtn:""}`;
  return `<div class="app ${view==="chat"?"app-chat":""}">
    <header class="app-head">${head}</header>
    ${content}
  </div>`;
}
function historyView() {
  const items = S.chatHistory || [];
  const when = (iso) => { const d=new Date(iso); return isNaN(d) ? "" :
    d.toLocaleDateString(undefined,{day:"numeric",month:"short"}) + " · " +
    d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}); };
  return shell(`<div class="history-head">
      <div><h3>Your chats</h3><p class="muted small" style="margin:0">New chat keeps the old one here. Nothing is deleted.</p></div>
      <button class="btn primary" data-act="new-chat">${icon("compose",17)} New chat</button>
    </div>
    ${S.chat.length?`<button class="menu-row" data-go="chat"><span class="ic">${icon("chat")}</span><span><b>Current chat</b><span>${esc(chatTitle(S.chat))} · ${S.chat.length} messages</span></span><span class="spacer"></span><span class="chev">${icon("chev",18)}</span></button>`:""}
    <div id="history-list">${items.length ? items.map(c=>`
      <div class="history-row">
        <button class="history-open" data-history-open="${esc(c.id)}">
          <b>${esc(c.title||"Chat")}</b>
          <span>${esc(when(c.updatedAt))} · ${(c.messages||[]).length} messages</span>
        </button>
        <button class="icon-btn" data-history-delete="${esc(c.id)}" aria-label="Delete this chat">${icon("trash",18)}</button>
      </div>`).join("")
      : `<div class="item muted">No old chats yet. Tap New chat and the chat you leave will be kept here.</div>`}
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
  return shell(`<div style="margin-top:28px;text-align:center">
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

/* ---------- safe markdown-lite: escape first, never raw HTML ---------- */
function mdInline(s) {
  const codes = [];
  s = s.replace(/`([^`\n]+)`/g, (m,c)=>{ codes.push(c); return "\u0000"+(codes.length-1)+"\u0000"; });
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/\u0000(\d+)\u0000/g, (m,i)=>"<code>"+codes[+i]+"</code>");
  return s;
}
function mdLite(text) {
  const lines = esc(text||"").split("\n");
  let html="", para=[], list=null, code=null;
  const flushPara=()=>{ if(para.length){ html+="<p>"+para.map(mdInline).join("<br>")+"</p>"; para=[]; } };
  const flushList=()=>{ if(list){ html+="</"+list+">"; list=null; } };
  const cells=row=>{
    let r=row.trim();
    if (r.startsWith("|")) r=r.slice(1);
    if (r.endsWith("|")) r=r.slice(0,-1);
    return r.split("|").map(c=>c.trim());
  };
  const isSep=row=>/^\s*\|?[\s:|-]+\|?\s*$/.test(row) && row.includes("-") && row.includes("|");
  for (let idx=0; idx<lines.length; idx++) {
    const raw=lines[idx], line=raw.replace(/\s+$/,"");
    if (/^```/.test(line.trim())) {
      if (code===null){ flushPara(); flushList(); code=[]; }
      else { html+="<pre><code>"+code.join("\n")+"</code></pre>"; code=null; }
      continue;
    }
    if (code!==null){ code.push(raw); continue; }
    /* table: header row + separator row + body rows (already escaped) */
    if (line.includes("|") && idx+1<lines.length && isSep(lines[idx+1])) {
      flushPara(); flushList();
      const head=cells(line), seps=cells(lines[idx+1]);
      const align=seps.map(c=>/^:-+:$/.test(c)?"center":/^-+:$/.test(c)?"right":"left");
      idx+=2;
      let rows="";
      while (idx<lines.length && lines[idx].includes("|") && lines[idx].trim()) {
        const cs=cells(lines[idx]);
        rows+="<tr>"+head.map((_,ci)=>`<td style="text-align:${align[ci]||"left"}">${mdInline(cs[ci]||"")}</td>`).join("")+"</tr>";
        idx++;
      }
      idx--;
      html+=`<div class="md-table-wrap"><table class="md-table"><thead><tr>${head.map((h,ci)=>`<th style="text-align:${align[ci]||"left"}">${mdInline(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { flushPara(); flushList(); html+='<hr class="md-hr">'; continue; }
    const h = line.match(/^(#{1,4})\s+(.+)/);
    if (h){ flushPara(); flushList(); const lvl=h[1].length<=2?3:4;
      html+=`<h${lvl} class="md-h">${mdInline(h[2])}</h${lvl}>`; continue; }
    const ul = line.match(/^\s*[-*•]\s+(.+)/), ol = line.match(/^\s*\d+[.)]\s+(.+)/);
    if (ul||ol){ flushPara(); const kind=ul?"ul":"ol";
      if (list!==kind){ flushList(); html+=`<${kind} class="md-list">`; list=kind; }
      html+="<li>"+mdInline((ul||ol)[1])+"</li>"; continue; }
    if (!line.trim()){ flushPara(); flushList(); continue; }
    flushList(); para.push(line.replace(/^\s*>\s?/,""));
  }
  if (code!==null) html+="<pre><code>"+code.join("\n")+"</code></pre>";
  flushPara(); flushList();
  return html || "<p></p>";
}
function msgTextHTML(m) {
  return m.role==="user"
    ? `<span class="msg-text">${esc(m.content)}</span>`
    : `<div class="msg-text md">${mdLite(m.content)}</div>`;
}

/* ---------- chat ---------- */
function cardHTML(m, i) {
  const c = m.card; if (!c) return "";
  const btn = a => {
    let attrs = "";
    if (a.go) attrs = `data-go="${a.go}"`;
    else if (a.docOpen) attrs = `data-doc-open="${S.documents.findIndex(d=>d.id===a.docOpen)}"`;
    else if (a.docExport) attrs = `data-doc-export="${S.documents.findIndex(d=>d.id===a.docExport)}"`;
    else if (a.approve) attrs = `data-approve="${S.approvals.findIndex(x=>x.id===a.approve)}"`;
    else if (a.reject) attrs = `data-reject="${S.approvals.findIndex(x=>x.id===a.reject)}"`;
    else if (a.moneyConfirm) attrs = `data-money-confirm="${i}"`;
    else if (a.moneyCancel) attrs = `data-money-cancel="${i}"`;
    else if (a.reminderCancel) attrs = `data-reminder-cancel="${esc(a.reminderCancel)}|${i}"`;
    else if (a.reminderDone) attrs = `data-reminder-done="${esc(a.reminderDone)}|${i}"`;
    else if (a.reminderSnooze) attrs = `data-reminder-snooze="${esc(a.reminderSnooze)}|${i}"`;
    else if (a.reminderNotify) attrs = `data-reminder-notify="1"`;
    else if (a.prompt) attrs = `data-prompt="${esc(a.prompt)}"`;
    return `<button class="btn small ${a.primary?"primary":""}" ${attrs}>${esc(a.label)}</button>`;
  };
  return `<div class="action-card"><div class="action-card-head">${icon(c.icon||"check",17)}<b>${esc(c.title)}</b></div>
    ${c.body?`<p class="muted small" style="margin:6px 0 0;white-space:pre-wrap">${esc(c.body)}</p>`:""}
    ${(c.actions||[]).length?`<div class="row" style="margin-top:12px">${c.actions.map(btn).join("")}</div>`:""}</div>`;
}
const SUGGESTIONS = ["Make my morning brief","Add a goal: land a paid remote role",
  "Remind me tomorrow at 7am to plan my day","Search for latest Ghana tech news",
  "Create a CV for me","Tell me a story","I spent 20 cedis on transport","What can you do?"];
function chatView() {
  const empty = !S.chat.length;
  if (empty) loadBriefingConnectors();
  const msgs = S.chat;
  let lastAssistant=-1;
  msgs.forEach((m,i)=>{ if(m.role!=="user") lastAssistant=i; });
  return shell(`
  ${empty?`<div class="chat-empty">
      <div class="aura">${personSVG(S.person,S.emotion)}</div>
      <h2>${esc(greeting())}</h2>
      <p class="muted">I am ${esc(S.personName)}, your second self. Ask me to do work right here. I prepare, you approve.</p>
      <div class="suggest">${SUGGESTIONS.slice(0,6).map(p=>`<button class="suggest-chip" data-prompt="${esc(p)}">${esc(p)}</button>`).join("")}</div>
    </div>
    <div class="chat-briefing">${dailyBriefingHTML(true)}</div>`:""}
  <div class="chat-list ${empty?"chat-list-empty":""}" id="chat-list">
    ${msgs.map((m,i)=>`<div class="msg ${m.role==="user"?"me":"scratch"}" data-msg="${i}">${m.role!=="user"?`<span class="who">${logoSVG(16)} ${esc(S.personName)}</span>`:""}${msgTextHTML(m)}${(m.attachments||[]).map(a=>a.dataUrl&&a.mimeType?.startsWith("image/")?`<img loading="lazy" decoding="async" src="${a.dataUrl}" alt="${esc(a.name)}">`:`<div class="chip" style="margin-top:8px">${esc(a.name)}</div>`).join("")}${cardHTML(m,i)}${Object.entries(m.reactions||{}).filter(([,n])=>n>0).length?`<div class="reaction-counts">${Object.entries(m.reactions).filter(([,n])=>n>0).map(([r,n])=>`<span>${r} ${n}</span>`).join("")}</div>`:""}<div class="msg-actions">${m.role!=="user"?`<button class="react-btn" data-msg-read="${i}" aria-label="Read aloud" title="Read aloud">${icon("volume",16)}</button>`:""}${i===lastAssistant && i===msgs.length-1?`<button class="react-btn" data-msg-regen="${i}" aria-label="Regenerate reply" title="Regenerate">${icon("refresh",15)}</button>`:""}<button class="react-btn" data-msg-copy="${i}" aria-label="Copy" title="Copy">${icon("copy",15)}</button><button class="react-btn" data-react-toggle="${i}" aria-label="React" title="React">${icon("smile",16)}</button><button class="react-btn" data-msg-save="${i}" aria-label="Save to memory" title="Save to memory">${icon("brain",15)}</button></div><div class="reactions" id="react-${i}" hidden>${["❤️","👍","😂","😢","🔥"].map(r=>`<button data-react="${i}|${r}" aria-label="React ${r}">${r}</button>`).join("")}</div></div>`).join("")}
  ${chatBusy?`<div class="msg scratch"><span class="who">${logoSVG(16)} ${esc(S.personName)}</span><span class="typing"><i></i><i></i><i></i></span></div>`:""}
  </div>
  <div class="composer-dock">
    ${window.__chatError?`<div class="error">${esc(window.__chatError)}<br><button class="btn small primary" data-chat-retry="1">Retry</button></div>`:""}
    <div id="slash-menu" class="slash-menu" hidden></div>
    <div id="attach-preview" class="row">${pendingAttachments.map((a,i)=>`<span class="chip">${esc(a.name)} <button data-att-remove="${i}" aria-label="Remove">×</button></span>`).join("")}</div>
    <form class="composer" id="chat-form">
      <button class="icon-btn plus-btn" type="button" data-act="plus-sheet" aria-label="Actions" title="Actions">${icon("plus",22)}</button>
      <textarea id="chat-input" rows="1" placeholder="Message Scratch…  / for commands" aria-label="Message Scratch"></textarea>
      <button class="icon-btn" type="button" id="dictate-btn" data-act="dictate" aria-label="Voice typing" title="Voice typing">${icon("mic")}</button>
      <button class="btn primary" type="submit" id="chat-send" aria-label="Send" disabled>${icon("send",18)}</button>
    </form>
    <p class="composer-note">Scratch is honest AI and can make mistakes. Nothing sends without your approval.</p>
  </div>`);
}
function pushAssistant(content, card) {
  const m = {role:"assistant", content, reactions:{}, at:new Date().toISOString()};
  if (card) m.card = card;
  S.chat.push(m); return m;
}
async function geminiReply(prompt, mode="chat") {
  const data = await api("/api/chat", {method:"POST", body:{
    mode, context:contextString(),
    messages:[...S.chat.slice(-16).map(m=>({role:m.role, content:m.content})),
      {role:"user", content:prompt}]}});
  if (data.emotion) S.emotion = data.emotion;
  return (data.reply || "") + formatSources(data);
}

/* ---------- v13 research + connected accounts in chat ---------- */
function isResearchText(t) {
  const x=String(t||"").trim().toLowerCase();
  return /^(search|research|look up|find)\b/.test(x) ||
    /\b(today|latest|trending|trendy|news|current|currently|now|this week|weather|forecast|price|prices|cost of|how much is|exchange rate|bitcoin|crypto|stock|score|who won|jobs?|hiring|vacanc|election|release date|near me|open now|happening)\b/.test(x);
}
function formatSources(data) {
  const src=(data&&data.sources)||[];
  if (!src.length) return "";
  const seen=new Set(), lines=[];
  for (const x of src) {
    if (!x||!x.url||seen.has(x.url)) continue;
    seen.add(x.url);
    lines.push("- ["+String(x.title||x.url).replace(/[\[\]]/g,"")+"]("+x.url+")");
    if (lines.length>=8) break;
  }
  return lines.length?"\n\n**Sources**\n"+lines.join("\n"):"";
}
async function accountIntent(kind) {
  const done=(reply,card)=>{ pushAssistant(reply,card); return {reply}; };
  if (!S.user || S.localMode) {
    return done("Account connections need a Scratch account, because tokens are stored encrypted on the server — never on this device alone. Log in or create your account, then I bring you back to Connections.",
      {icon:"link",title:"Log in to connect accounts",
       body:"Google, GitHub, Microsoft, Slack and Meta connect with their own sign-in. I never ask for passwords in chat.",
       actions:[{label:"Log in",go:"login",primary:true},{label:"Create account",go:"register"}]});
  }
  if (kind==="connect") {
    let body="Google (Gmail, Calendar, Drive), GitHub, Microsoft (Outlook), Slack and Meta connect here. LinkedIn, WhatsApp, X and YouTube use Cloud Browser and need the browser worker host.";
    try {
      const data=await api("/api/connections",{allowError:true});
      if (data.ok && Array.isArray(data.providers)) {
        body=data.providers.map(p=>"• "+p.label+": "+
          (p.connected?("connected as "+(p.identity||"your account"))
           :p.setupRequired?"founder setup needed (provider keys)"
           :"not connected")).join("\n");
      }
    } catch {}
    return done("Your accounts, real state:",{icon:"link",title:"Connections",body,
      actions:[{label:"Open Connections",go:"connections",primary:true},
               {label:"Check my email",prompt:"Check my email"},
               {label:"My calendar",prompt:"What is on my calendar"}]});
  }
  const labels={email:"email",calendar:"calendar",drive:"Drive files",github:"GitHub"};
  try {
    const data=await api("/api/connections/read?kind="+encodeURIComponent(kind),{allowError:true});
    if (data.ok) {
      return done(data.summary||("Here is your "+labels[kind]+":"),
        {icon:kind==="github"?"work":kind==="calendar"?"brief":kind==="drive"?"doc":"link",
         title:data.title||labels[kind], body:data.body||"",
         actions:[{label:"Open Connections",go:"connections"},
                  ...(kind==="email"?[{label:"Draft a reply for approval",prompt:"Draft for approval: a polite reply to my latest email"}]:[])]});
    }
    return done(data.message||("I cannot read your "+labels[kind]+" yet."),
      {icon:"link",title:"Connect first",
       body:data.nextStep||"Open Connections and connect the account. Read-only first; drafts need your approval, nothing sends in this version.",
       actions:[{label:"Open Connections",go:"connections",primary:true}]});
  } catch (e) {
    return done("I could not reach the connections service. "+(e.message||""),
      {icon:"link",title:"Connections",body:"Try again, or open Connections to see the state.",
       actions:[{label:"Open Connections",go:"connections",primary:true}]});
  }
}
async function revealReply(msg, reply) {
  render();
  const node=document.querySelector(`[data-msg="${S.chat.indexOf(msg)}"] .msg-text`);
  if (!node) return;
  const words=reply.split(/(?<=\s)/);
  const step=Math.max(3,Math.ceil(words.length/55)); let i=0, shown="";
  node.textContent="";
  await new Promise(res=>{ const timer=setInterval(()=>{
    shown+=words.slice(i,i+step).join(""); i+=step;
    node.textContent=shown;
    node.closest(".msg")?.scrollIntoView({block:"end"});
    if (i>=words.length){ clearInterval(timer); res(); }
  },24); });
  node.innerHTML=mdLite(reply);
  node.closest(".msg")?.scrollIntoView({block:"end"});
}
async function regenerateLast() {
  if (chatBusy) { toast("Wait for Scratch to finish this reply first"); return; }
  let ai=-1; S.chat.forEach((m,i)=>{ if(m.role!=="user") ai=i; });
  if (ai<0 || ai!==S.chat.length-1) return;
  let ui=-1; for (let i=ai-1;i>=0;i--) if (S.chat[i].role==="user"){ ui=i; break; }
  if (ui<0) return;
  const old=S.chat[ai], userText=S.chat[ui].content||"";
  S.chat.splice(ai,1);
  chatBusy=true; save(false); render();
  try {
    const data=await api("/api/chat",{method:"POST",body:{
      mode:isResearchText(userText)?"research":"chat", context:contextString(),
      messages:S.chat.slice(-20).map(m=>({role:m.role,content:m.content,
        attachments:(m.attachments||[]).map(a=>({name:a.name,mimeType:a.mimeType,dataUrl:a.dataUrl,text:a.text}))}))}});
    const reply=(data.reply||"")+formatSources(data);
    if (!reply.trim()) throw new Error("Scratch got an empty reply. Your old reply is restored.");
    if (data.emotion) S.emotion=data.emotion;
    chatBusy=false;
    const msg=pushAssistant(reply);
    if (view==="chat") await revealReply(msg,reply); else render();
    save(); updateSendBtn();
  } catch (e) {
    S.chat.splice(ai,0,old);
    chatBusy=false; save(false); render();
    toast(e.message||"Regenerate failed. Your old reply is restored.");
  }
}
/* Work happens in chat: intents execute real local features and answer with
   result cards + tappable actions. Returns {reply} when handled, else null
   and the message goes to the Gemini API as normal conversation. */
async function handleIntent(text) {
  const t = text.trim(), low = t.toLowerCase();
  const done = (reply, card) => { pushAssistant(reply, card); return {reply}; };

  /* slash commands typed with arguments: /goal land a job, /remind ... */
  const slash = t.match(/^\/([a-z]+)\s*(.*)$/i);
  if (slash && COMMANDS.some(c=>c.cmd===slash[1].toLowerCase())) {
    const cmd=slash[1].toLowerCase(), arg=(slash[2]||"").trim();
    const equiv={brief:"Make my morning brief",help:"What can you do?",
      goal:"Add a goal: "+arg, task:"Add task: "+arg, money:arg?("I spent "+arg):"",
      document:"Create a document: "+arg, draft:"Draft for approval: "+arg,
      remember:"Remember: "+arg, remind:arg?("Remind me "+arg):"",
      research:"Search for "+arg, story:"Tell me a story about "+arg,
      browser:"Browse: "+arg, call:"Voice call"}[cmd];
    if (equiv && equiv.trim() && !/:\s*$/.test(equiv)) return handleIntent(equiv);
    return done("Type a little more after /"+cmd+" and I will do it in chat.", null);
  }
  /* live web research goes to the research mode in sendChat */
  if (isResearchText(t)) return null;

  /* reminders */
  if (/\b(show|my|list) reminders?\b|what reminders/.test(low)) {
    const list=activeReminders();
    return done(list.length?"Your reminders:":"No reminders yet. Say: Remind me tomorrow at 7am to plan my day.",
      {icon:"bell",title:list.length+" reminder(s)",
       body:list.map(r=>"• "+r.title+" — "+fmtWhen(r.dueAt)+(r.status==="due"?" (due)":"")).join("\n"),
       actions:[...list.slice(0,3).map(r=>({label:"Cancel: "+r.title.slice(0,28),reminderCancel:r.id})),
                ...(typeof Notification!=="undefined"&&Notification.permission==="default"?[{label:"Allow notifications",reminderNotify:true}]:[])]});
  }
  let m;
  if ((m=t.match(/^cancel reminder[:\s]+(.+)/i))) {
    const {item,candidates}=matchByWords(activeReminders(), m[1]);
    if (!item) return done(candidates.length?"Which reminder should I cancel?":"I could not find that reminder. Here is what you have:",
      {icon:"bell",title:"Cancel a reminder",
       body:(candidates.length?candidates:activeReminders()).map(r=>"• "+r.title+" — "+fmtWhen(r.dueAt)).join("\n")||"No active reminders.",
       actions:(candidates.length?candidates:activeReminders()).slice(0,4).map(r=>({label:"Cancel: "+r.title.slice(0,28),reminderCancel:r.id}))});
    item.status="cancelled";
    return done("Reminder cancelled.",{icon:"bell",title:item.title,body:fmtWhen(item.dueAt),
      actions:[{label:"Show reminders",prompt:"Show my reminders"}]});
  }
  const parsedReminder=parseReminder(t);
  if (parsedReminder) {
    const r={id:uid(),title:parsedReminder.title,dueAt:parsedReminder.dueAt.toISOString(),
             status:"active",createdAt:new Date().toISOString(),notifiedAt:""};
    S.reminders=[r,...(S.reminders||[])].slice(0,100); scheduleNextReminder();
    return done("Reminder set. I will surface it here when Scratch is open or reopened — no push server yet, so I cannot promise an alert while the app is fully closed.",
      {icon:"bell",title:"Reminder · "+fmtWhen(r.dueAt),body:r.title,actions:reminderActions(r)});
  }
  if (/^remind me\b/i.test(t) && !/^remind me to\b/i.test(t)) {
    return done("I need a time I understand. Try: Remind me tomorrow at 7am to plan my day — or Remind me in 2 hours to drink water — or Remind me on Friday to call home.", null);
  }

  /* progress: goal percent + task done */
  if ((m=t.match(/^(?:update|set)\s+(?:my\s+)?goal\s+(.+?)\s+(?:to|at)\s+(\d{1,3})\s*%?\.?$/i)) ||
      (m=t.match(/^(?:my\s+)?goal\s+(.+?)\s+is\s+(\d{1,3})\s*%\s*(?:done|complete)?\.?$/i)) ||
      (m=t.match(/^mark\s+(?:my\s+)?goal\s+(.+?)\s+(\d{1,3})\s*%\.?$/i))) {
    const pct=Math.max(0,Math.min(100,+m[2]));
    const {item,candidates}=matchByWords(S.goals,m[1]);
    if (!item) return done(candidates.length?"Which goal do you mean?":"I could not find that goal. Your goals:",
      {icon:"goal",title:"Update goal progress",
       body:(candidates.length?candidates:S.goals).map(g=>"• "+g.title+" — "+(g.progress||0)+"%").join("\n")||"No goals yet. Say: Add a goal: …",
       actions:(candidates.length?candidates:S.goals).slice(0,4).map(g=>({label:g.title.slice(0,34)+" → "+pct+"%",prompt:"Update my goal "+g.title+" to "+pct+"%"}))});
    item.progress=pct;
    return done(pct>=100?"Goal complete. Well done — we built it step by step.":"Progress saved. Keep going, small improvement makes big difference.",
      {icon:"goal",title:item.title,body:pct+"% recorded progress",
       actions:[{label:"Show goals",prompt:"Show my goals",primary:true},{label:"Open Goals",go:"goals"}]});
  }
  if ((m=t.match(/^(?:mark|complete|finish)\s+(?:my\s+)?task\s+(.+?)(?:\s+done)?\.?$/i)) ||
      (m=t.match(/^i (?:finished|completed|did)\s+(.+?)\.?$/i)) ||
      (m=t.match(/^(.+?)\s+is done\.?$/i))) {
    const query=m[1].replace(/\s+done$/i,"").trim();
    const open=S.work.filter(w=>w.status!=="done");
    const {item,candidates}=matchByWords(open,query);
    if (item) {
      item.status="done";
      return done("Task done. One less thing on your plate.",
        {icon:"check",title:item.title,body:"Status: Done",
         actions:[{label:"Show my tasks",prompt:"Show my tasks",primary:true},{label:"Open Work",go:"work"}]});
    }
    const goalMatch=matchByWords(S.goals,query);
    if (goalMatch.item && /^i (finished|completed)/i.test(t)) {
      goalMatch.item.progress=100;
      return done("Goal complete. Well done.",
        {icon:"goal",title:goalMatch.item.title,body:"100% recorded progress",
         actions:[{label:"Show goals",prompt:"Show my goals",primary:true}]});
    }
    return done(candidates.length?"Which task do you mean?":"I could not find that open task. Your open tasks:",
      {icon:"work",title:"Mark a task done",
       body:(candidates.length?candidates:open).slice(0,8).map(w=>"• "+w.title).join("\n")||"Work queue is clear.",
       actions:(candidates.length?candidates:open).slice(0,4).map(w=>({label:"Done: "+w.title.slice(0,30),prompt:"Mark task "+w.title+" done"}))});
  }

  /* connected accounts: real read-only checks, drafts only */
  if (/\b(check|read|show|open) (my )?(email|emails|inbox|mail)\b|unread (email|mail)/.test(low))
    return accountIntent("email");
  if (/\b(what is on|show|check) (my )?calendar\b|my (schedule|events) (today|tomorrow)?\b|calendar today/.test(low))
    return accountIntent("calendar");
  if (/\b(show|list|check) (my )?(drive|google drive) files?\b|my drive\b/.test(low))
    return accountIntent("drive");
  if (/\b(show|list|check) (my )?github\b|my (repos|repositories|github issues)\b/.test(low))
    return accountIntent("github");
  if (/\b(connect|connections|connected accounts|link) (my )?(accounts?|gmail|google|github|outlook|slack|facebook|instagram)\b|^connect\b/.test(low))
    return accountIntent("connect");

  if (/^(what can you do|help|your features|show features)\b/.test(low)) {
    return done("I work right here in chat, like a real second self. Ask me, for example:", {icon:"bolt", title:"Things I can do in chat",
      body:"• Create documents (CV, letter, proposal…)\n• Goals, tasks, money and reminders\n• Morning brief and today plan\n• Live web research with sources\n• Connected accounts: email, calendar, Drive, GitHub\n• Stories, memory and people\n• Drafts for your approval\n• Tap + for actions, type / for commands\n• Voice typing — tap the mic · voice call from the top",
      actions:[{label:"Morning brief",prompt:"Make my morning brief",primary:true},{label:"Create a document",prompt:"Create a CV for me"},{label:"Menu",go:"menu"}]});
  }
  if ((m = t.match(/i (spent|paid|received|earned|got)\s+(?:gh₵|ghs|cedis?)?\s*(\d+(?:\.\d+)?)\s*(?:cedis|ghs|gh₵)?\s*(?:on|for|from)?\s*(.*)/i))) {
    const type = /spent|paid/i.test(m[1]) ? "expense" : "income";
    const note = (m[3]||"").replace(/[.!]+$/,"").trim() || type;
    return done(`I heard a money entry. Confirm and I save it:`, {icon:"money", title:`${type==="expense"?"Expense":"Income"} · ${moneyFmt(+m[2])}`,
      body:note, money:{type, amount:+m[2], note},
      actions:[{label:"Save entry",moneyConfirm:true,primary:true},{label:"Cancel",moneyCancel:true}]});
  }
  if (/\b(show|my) (money|balance|expenses|income)\b|how much (have i|did i) (spent|earned)/.test(low)) {
    const inc=S.money.filter(x=>x.type==="income").reduce((a,x)=>a+ +x.amount,0);
    const exp=S.money.filter(x=>x.type==="expense").reduce((a,x)=>a+ +x.amount,0);
    const hide=S.settings.hideMoney, show=n=>hide?"••••":moneyFmt(n);
    return done("Here is your tracked money (not a bank balance):", {icon:"money", title:`Net ${show(inc-exp)}`,
      body:`Income ${show(inc)} · Expenses ${show(exp)} · ${S.money.length} entries`,
      actions:[{label:"Open Money",go:"money",primary:true},{label:"Add expense",prompt:"I spent 20 cedis on transport"}]});
  }
  if ((m = t.match(/^(?:add (?:a )?goal|my goal is|set (?:a )?goal)[:\s]+(.+)/i))) {
    const title=m[1].replace(/[.!]+$/,"").trim();
    S.goals.unshift({id:uid(),title,deadline:"",category:"Personal",why:"",progress:0,milestones:[]});
    return done("Goal saved. We build it step by step.", {icon:"goal", title, body:"0% recorded progress",
      actions:[{label:"Open Goals",go:"goals",primary:true},{label:"Add next task",prompt:"Add task: first step for "+title}]});
  }
  if (/\b(show|my) goals\b/.test(low)) {
    return done(S.goals.length?"Your goals:":"No goals yet. Tell me one and I save it.", {icon:"goal", title:`${S.goals.length} goal(s)`,
      body:S.goals.map(g=>`• ${g.title} — ${g.progress||0}%`).join("\n")||"Example: Add a goal: land a paid remote role",
      actions:[{label:"Open Goals",go:"goals",primary:true}]});
  }
  if ((m = t.match(/^(?:add (?:a )?task|remind me to|task)[:\s]+(.+)/i))) {
    const title=m[1].replace(/[.!]+$/,"").trim();
    S.work.unshift({id:uid(),title,status:"needs",note:"Added from chat"});
    return done("Added to your work queue.", {icon:"work", title, body:"Status: Needs you",
      actions:[{label:"Open Work",go:"work",primary:true}]});
  }
  if (/\b(show|my) (tasks|work)\b|what('s| is) (on my plate|next)\b/.test(low)) {
    const open=S.work.filter(w=>w.status!=="done");
    return done(open.length?"Your open work:":"Work queue is clear.", {icon:"work", title:`${open.length} open item(s)`,
      body:open.slice(0,8).map(w=>`• [${w.status}] ${w.title}`).join("\n"),
      actions:[{label:"Open Work",go:"work",primary:true},{label:"Morning brief",prompt:"Make my morning brief"}]});
  }
  if (/\b(morning brief|today plan|my day|plan my day|brief me)\b/.test(low)) {
    const waiting=S.approvals.filter(a=>a.status==="waiting").length;
    const open=S.work.filter(w=>w.status!=="done");
    const plan=await geminiReply("Make my today plan from my goals, work and approvals. Short, priority first, realistic hours. Start with the single most important thing.","brief");
    return done(plan, {icon:"brief", title:"Morning brief",
      body:`Priority: ${waiting?waiting+" approval(s) waiting":open[0]?.title||"Set one clear goal today"} · ${open.length} open work · ${S.goals.length} goals`,
      actions:[{label:"Approvals",go:"approvals",primary:!!waiting},{label:"Open Work",go:"work"}]});
  }
  if ((m = t.match(/^(?:create|write|make|draft|prepare)\b.*\b(cv|resume|cover letter|formal letter|letter|proposal|business plan|report|essay|application|invoice|quotation|speech|document)\b[:\s]*(.*)/i))) {
    const type=m[1].toLowerCase()==="cv"||m[1].toLowerCase()==="resume"?"CV / resume":m[1][0].toUpperCase()+m[1].slice(1);
    const body=await geminiReply(`Create a complete professional ${type}. Request: ${t}. Use my saved context where relevant. Mark missing facts [add: ...]. Return only the document.`,"document");
    if (!body) return null;
    const doc={id:uid(),title:(m[2]||type).slice(0,64)||type,type,body,at:new Date().toISOString()};
    S.documents.unshift(doc); S.usage.documents++;
    return done(`Done — your ${type} is ready. Open it to edit, or export it.`, {icon:"doc", title:doc.title,
      body:body.slice(0,220)+"…",
      actions:[{label:"Open / edit",docOpen:doc.id,primary:true},{label:"Export",docExport:doc.id},{label:"All documents",go:"documents"}]});
  }
  if (/\b(show|my) documents\b/.test(low)) {
    return done(S.documents.length?"Your documents:":"No documents yet. Ask me to create one.", {icon:"doc", title:`${S.documents.length} document(s)`,
      body:S.documents.slice(0,8).map(d=>`• ${d.title}`).join("\n"),
      actions:[{label:"Open Documents",go:"documents",primary:true}]});
  }
  if (/\b(tell me a story|start a story|story about|interactive story)\b/.test(low)) {
    const reply=await geminiReply("Start an interactive story from my request, scene by scene, and end by asking what I do next. Request: "+t,"story");
    return done(reply, {icon:"story", title:"Story started", body:"Reply with your move and the story continues here in chat.",
      actions:[{label:"Story page",go:"story"}]});
  }
  if (/^(open|check|browse|go to|visit)\b/i.test(t) && /(linkedin|whatsapp|gmail|example\.|https?:|www\.|\.[a-z]{2,}\b|website|messages|browser|youtube|facebook|instagram)/i.test(t)) {
    pushAssistant("Opening my browser and doing it. You can watch, and I stop for your approval before sending, posting or submitting.");
    const task=await startBrowserTask(t, true);
    return done(task?.status==="backend_required"
      ? "Honest limit: my browser worker host is not connected yet, so I cannot really open pages until it is deployed. Your task is saved here."
      : "Browser task started.", {icon:"globe", title:task?.statusLabel||"Browser task",
      body:(task?.steps||[]).join("\n")||t,
      actions:[{label:"Watch browser",go:"browser",primary:true}]});
  }
  if ((m = t.match(/^(?:remember|teach scratch|save to memory)[:\s]+(.+)/i))) {
    S.memory.unshift({text:m[1].trim()});
    return done("Saved to memory, with your approval.", {icon:"brain", title:"Remembered", body:m[1].trim(),
      actions:[{label:"Open Memory",go:"memory"}]});
  }
  if ((m = t.match(/^add person[:\s]+([^,—-]+)(?:[,—-]\s*(.+))?/i))) {
    S.people.unshift({name:m[1].trim(), note:(m[2]||"").trim()});
    return done("Person saved.", {icon:"people", title:m[1].trim(), body:(m[2]||"").trim(),
      actions:[{label:"Open People",go:"people"}]});
  }
  if (/\b(show|my) (people|memory|memories)\b|what do you remember/.test(low)) {
    return done("What I remember, only what you approved:", {icon:"brain", title:`${S.memory.length} memories · ${S.people.length} people`,
      body:[...S.memory.slice(0,6).map(x=>"• "+x.text), ...S.people.slice(0,6).map(p=>"• "+p.name+(p.note?" — "+p.note:""))].join("\n")||"Nothing yet. Say: Remember …",
      actions:[{label:"Memory",go:"memory",primary:true},{label:"People",go:"people"}]});
  }
  if ((m = t.match(/^draft\b.*?(?:for approval)?[:\s]+(.+)/i)) || /\bdraft\b.*\bfor approval\b/i.test(t)) {
    const brief=(m&&m[1])||t;
    const body=await geminiReply("Draft this professionally and seriously, ready to send. Return only the exact draft text. Request: "+brief,"chat");
    const a={id:uid(),title:"Draft: "+brief.slice(0,48),body:body||brief,status:"waiting"};
    S.approvals.unshift(a);
    return done("Draft ready. Nothing sends until you approve the exact text — and a connected account or browser worker is live to send it.", {icon:"check", title:a.title, body:a.body,
      actions:[{label:"Approve exact action",approve:a.id,primary:true},{label:"Reject",reject:a.id},{label:"All approvals",go:"approvals"}]});
  }
  if (/\b(show|my) approvals\b|waiting for (me|approval)/.test(low)) {
    const waiting=S.approvals.filter(a=>a.status==="waiting");
    return done(waiting.length?"Waiting for your approval:":"Nothing waiting for approval.", {icon:"check", title:`${waiting.length} waiting`,
      body:waiting.map(a=>"• "+a.title).join("\n"),
      actions:[{label:"Open Approvals",go:"approvals",primary:true}]});
  }
  if (/\b(connect|connections|gmail|my accounts)\b/.test(low)) return accountIntent("connect");
  if (/\b(privacy|delete my data|export my data)\b/.test(low)) {
    return done("Your data, your control. Export or delete by type, pause me, change password — all in Privacy.", {icon:"shield", title:"Privacy centre",
      body:"I do not sell data, store passwords in chat, or act externally without your exact approval.",
      actions:[{label:"Open Privacy",go:"privacy",primary:true}]});
  }
  if (/\b(billing|price|pricing|pro plan|upgrade|how much)\b/.test(low)) {
    return done("Free is $0. Pro is $9/month or $90/year. Honest state: payments are not live until Paystack keys are added — no charge until then.", {icon:"card", title:"Billing in dollars",
      body:`Current plan: ${S.user?.plan||"free"}`,
      actions:[{label:"Open Billing",go:"billing",primary:true}]});
  }
  if (/^(call me|voice call|let'?s talk|talk to me)\b/.test(low)) {
    go("call"); return {reply:""};
  }
  if (/\b(dark mode|light mode|change theme)\b/.test(low)) {
    S.theme=/light/.test(low)?"light":"dark"; applyTheme();
    return done(`Theme set to ${S.theme}.`, null);
  }
  return null;
}
async function sendChat(text, mode="chat") {
  const userMsg = {role:"user", content:text, attachments:pendingAttachments, reactions:{}, at:new Date().toISOString()};
  S.chat.push(userMsg); pendingAttachments = []; S.usage.chat++;
  const emotion = /sad|failed|lonely|worried/i.test(text) ? "sad" : /happy|got the job|passed|won|excited/i.test(text) ? "happy" : "calm";
  S.emotion = emotion;
  if (emotion==="happy") userMsg.reactions["🔥"] = 1;
  if (emotion==="sad") userMsg.reactions["❤️"] = 1;
  chatBusy=true; save(false); if (["chat","story"].includes(view)) render();
  try {
    if (mode==="chat" && !(userMsg.attachments||[]).length) {
      const handled = await handleIntent(text);
      if (handled) { chatBusy=false; save(); if (view==="chat") render(); return handled.reply||""; }
    }
    const effectiveMode = (mode==="chat" && isResearchText(text)) ? "research" : mode;
    const data = await api("/api/chat", {method:"POST", body:{
      mode:effectiveMode, context:contextString(),
      messages:S.chat.slice(-20).map(m=>({role:m.role, content:m.content, attachments:(m.attachments||[]).map(a=>({name:a.name,mimeType:a.mimeType,dataUrl:a.dataUrl,text:a.text}))}))
    }});
    const reply = (data.reply || "") + formatSources(data);
    if (data.emotion) S.emotion = data.emotion;
    chatBusy=false;
    if (view==="chat" && reply) {
      /* Streaming-like reveal updates ONLY this message node, so the
         composer keeps its draft, focus and keyboard. No full render. */
      const msg = pushAssistant(reply);
      await revealReply(msg, reply);
      save(); updateSendBtn();
      return reply;
    } else pushAssistant(reply);
    save(); if (["chat","story"].includes(view)) render();
    return reply;
  } catch (e) {
    window.__chatError = e.message || "Scratch could not answer. Tap Retry.";
    window.__chatRetryText = text; window.__chatRetryMode = mode;
    chatBusy=false; save(false); if (["chat","story"].includes(view)) render();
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
  <div class="chat-list">${S.chat.slice(-8).map(m=>`<div class="msg ${m.role==="user"?"me":"scratch"}">${msgTextHTML(m)}</div>`).join("")}</div>
  <form id="story-continue" class="composer"><textarea id="story-move" rows="1" placeholder="Your move: what happens next?"></textarea><button class="btn primary" type="submit">${icon("send",18)}</button></form>
  <div class="row"><button class="btn small" data-act="story-save">Save story to library</button><button class="btn small" data-act="feedback">Leave a comment</button></div>
  <h3 style="margin:18px 0 8px">Story library</h3>
  <div class="list">${S.stories.length?S.stories.map((st,i)=>`<div class="item row between"><span><b>${esc(st.title)}</b><br><span class="muted small">${esc(st.at||"")}</span></span><span class="row"><button class="btn small" data-story-open="${i}">Read</button><button class="btn small danger" data-story-delete="${i}">Delete</button></span></div>`).join(""):`<div class="item muted">No saved stories yet.</div>`}</div>`);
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
      <button class="btn small" data-doc-transform="${i}|shorten">Shorten</button>
      <button class="btn small" data-doc-transform="${i}|formal">Formal</button>
      <button class="btn small" data-doc-transform="${i}|expand">Expand</button>
      ${(d.versions||[]).length?`<button class="btn small" data-doc-versions="${i}">Versions (${d.versions.length})</button>`:""}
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
    ${(g.milestones||[]).map((ms,mi)=>`<label class="row small" style="margin-top:6px"><input type="checkbox" data-milestone="${i}|${mi}" ${ms.done?"checked":""}> <span style="${ms.done?"text-decoration:line-through":""}">${esc(ms.title)}</span></label>`).join("")}
    <div class="row" style="margin-top:10px"><span class="muted small">${g.progress||0}% recorded progress</span><span class="spacer"></span>
    <button class="btn small" data-goal-progress="${i}">+10%</button>
    <button class="btn small" data-goal-task="${i}">Next task</button>
    <button class="btn small" data-goal-milestone="${i}">+ Milestone</button>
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
      <label class="field">Amount<input class="input" id="money-amount" type="number" min="0" step="0.01" required></label>
    </div>
    <label class="field">Category / note<input class="input" id="money-note" placeholder="Data, transport, client payment…"></label>
    <button class="btn primary" style="width:100%">Save entry</button>
    <button class="btn ghost" type="button" data-act="toggle-money" style="width:100%">${hide?"Show amounts":"Hide amounts"}</button>
  </form>
  <form class="card" id="budget-form" style="margin-top:14px"><h3>Monthly budget</h3>
    <div class="grid grid2"><label class="field">Category<input class="input" id="budget-cat" placeholder="Transport"></label>
    <label class="field">Limit (GHS)<input class="input" id="budget-limit" type="number" min="0" step="0.01"></label></div>
    <button class="btn" style="width:100%">Save budget</button>
    ${Object.entries(S.budgets||{}).map(([cat,limit])=>{const spent=S.money.filter(m=>m.type==="expense"&&(m.note||"").toLowerCase().includes(cat.toLowerCase())).reduce((a,m)=>a+ +m.amount,0);return `<p class="muted small">${esc(cat)}: ${show(spent)} of ${show(+limit)} ${spent>limit?"— over budget":""}</p><div class="progress"><i style="width:${Math.min(100,limit?spent/limit*100:0)}%"></i></div>`}).join("")}
    <button class="btn ghost" type="button" data-act="money-csv" style="width:100%;margin-top:10px">Export CSV</button></form>
  <div class="list">${S.money.slice().reverse().map(m=>`<div class="item row between"><span><b>${m.type==="income"?"+":"−"} ${show(+m.amount)}</b><br><span class="muted small">${esc(m.note||m.type)} · ${esc(m.date||"")}</span></span><button class="btn small danger" data-money-delete="${m.id}">Delete</button></div>`).join("") || `<div class="item muted">No entries yet. In chat you can say “I spent 20 cedis on transport” and confirm.</div>`}</div>`);
}
function workView() {
  const groups = [["needs","Needs you"],["running","Running"],["waiting","Waiting"],["done","Done"]];
  const rems=activeReminders();
  return shell(`
  ${rems.length?`<div class="menu-group">Reminders</div><div class="list">${rems.map(r=>`
    <article class="item"><b>${esc(r.title)}</b>
    <p class="muted small">${esc(fmtWhen(r.dueAt))}${r.status==="due"?" · due now":""}</p>
    <div class="row"><button class="btn small" data-reminder-done="${esc(r.id)}|-1">Done</button>
    <button class="btn small" data-reminder-snooze="${esc(r.id)}|-1">Snooze 1 hour</button>
    <button class="btn small danger" data-reminder-cancel="${esc(r.id)}|-1">Cancel</button></div></article>`).join("")}</div>`:""}
  <form class="card" id="work-form" style="margin-top:16px"><h3>Add work</h3>
    <label class="field">Task<input class="input" id="work-title" required placeholder="Prepare proposal for client"></label>
    <button class="btn primary" style="width:100%">Add to work queue</button></form>
  ${groups.map(([status,label])=>{
    const items = S.work.filter(w=>w.status===status);
    if (!items.length) return "";
    return `<div class="menu-group">${label}</div><div class="list">${items.map(w=>`
      <article class="item"><b>${esc(w.title)}</b><p class="muted small">${esc(w.note||"")}</p>
      <div class="row"><button class="btn small" data-work-done="${w.id}">Mark done</button>
      <button class="btn small" data-work-move="${w.id}">Move</button>
      <button class="btn small" data-work-follow="${w.id}">Follow-up</button>
      <button class="btn small danger" data-work-delete="${w.id}">Delete</button></div></article>`).join("")}</div>`;
  }).join("") || `<div class="item muted" style="margin-top:14px">Work queue is clear. Add a task or ask Scratch in chat.</div>`}`);
}
function approvalsView() {
  return shell(`<form class="card" id="approval-form" style="margin-top:16px"><h3>New draft for approval</h3>
    <label class="field">Title<input class="input" id="approval-title" required placeholder="Reply to client"></label>
    <label class="field">Exact draft / action<textarea class="input" id="approval-body" rows="3" placeholder="Write the exact message Scratch should send after you approve"></textarea></label>
    <button class="btn primary" style="width:100%">Save draft</button>
    <p class="muted small">Nothing sends from here until the connected account or browser worker is live and you approve the exact action.</p></form>
  <div class="list" style="margin-top:16px">${S.approvals.length ? S.approvals.map((a,i)=>`
    <article class="item"><div class="row between"><b>${esc(a.title)}</b><span class="chip">${esc(a.status)}</span></div>
    <p class="muted">${esc(a.body||"")}</p>
    ${a.status==="waiting"?`<div class="row"><button class="btn primary small" data-approve="${i}">Approve exact action</button>
    <button class="btn small" data-reject="${i}">Reject</button></div>`:""}
    </article>`).join("") : `<div class="item muted">Nothing waiting. Drafts, external reactions and browser submissions will appear here for your exact approval.</div>`}</div>`);
}

/* ---------- v17 daily briefing: real local/synced data, honest empties ---------- */
let briefingConnState = null, briefingConnLoading = false;
function briefingData() {
  const now=new Date(), today=now.toISOString().slice(0,10);
  const startToday=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const endToday=new Date(startToday.getTime()+86400000);
  const goalsDue=(S.goals||[]).filter(g=>(g.progress||0)<100 && g.deadline && new Date(g.deadline+"T23:59:59")<endToday)
    .sort((a,b)=>String(a.deadline).localeCompare(String(b.deadline)));
  const goalsNext=(S.goals||[]).filter(g=>(g.progress||0)<100 && !goalsDue.includes(g))
    .sort((a,b)=>String(a.deadline||"9999").localeCompare(String(b.deadline||"9999"))).slice(0,3);
  const rems=activeReminders();
  const remsToday=rems.filter(r=>new Date(r.dueAt)<endToday);
  const month=today.slice(0,7);
  const moneyMonth=(S.money||[]).filter(m=>String(m.date||"").startsWith(month));
  const inc=moneyMonth.filter(m=>m.type==="income").reduce((a,m)=>a+ +m.amount,0);
  const exp=moneyMonth.filter(m=>m.type==="expense").reduce((a,m)=>a+ +m.amount,0);
  const hide=S.settings.hideMoney, show=n=>hide?"••••":moneyFmt(n);
  return {today,goalsDue,goalsNext,rems,remsToday,inc,exp,show,
    approvals:(S.approvals||[]).filter(a=>a.status==="waiting"),
    openWork:(S.work||[]).filter(w=>w.status!=="done")};
}
function connectorStatusHTML() {
  if (!S.user || S.localMode) return `<p class="muted small">Device mode — connectors need a Scratch account. <button class="btn small" data-go="connections">Connect accounts</button></p>`;
  if (!briefingConnState) return `<p class="muted small">Checking connected accounts…</p>`;
  const ps=briefingConnState.providers||[];
  const connected=ps.filter(x=>x.connected), setup=ps.filter(x=>x.setupRequired);
  if (!connected.length) return `<p class="muted small">No accounts connected yet${setup.length?" (founder setup needed for "+setup.length+")":""}. Gmail, Calendar and Drive will appear here once connected.</p>
    <div class="row"><button class="btn small primary" data-go="connections">Open Connections</button></div>`;
  return `<p class="muted small">${connected.map(x=>esc(x.label||x.name)).join(" · ")} connected (read-only).</p>
    <div class="row"><button class="btn small" data-prompt="Check my connected accounts">Check accounts</button><button class="btn small" data-go="connections">Connections</button></div>`;
}
async function loadBriefingConnectors() {
  if (!S.user || S.localMode || briefingConnLoading || briefingConnState) return;
  briefingConnLoading=true;
  try { const d=await api("/api/connections",{allowError:true}); if(d.ok) briefingConnState=d; else briefingConnState={providers:[]}; }
  catch { briefingConnState={providers:[]}; }
  briefingConnLoading=false;
  if (["brief","chat"].includes(view)) render();
}
const LIVE_CHIPS=["What's trending today?","Latest Ghana tech news today","Weather in Bimbilla today","Remote Flutter jobs posted this week"];
function dailyBriefingHTML(compact=false) {
  const d=briefingData();
  const dateLabel=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"});
  const priority=d.approvals.length?d.approvals.length+" approval(s) waiting for you"
    :d.remsToday.length?"Reminder: "+d.remsToday[0].title
    :d.goalsDue.length?"Goal due: "+d.goalsDue[0].title
    :d.openWork.length?d.openWork[0].title:"Set one clear goal for today";
  const list=(items,empty,fmt)=>items.length?`<ul class="ticks">${items.map(fmt).join("")}</ul>`:`<p class="muted small">${empty}</p>`;
  return `<section class="card briefing-card" aria-label="Daily briefing">
    <div class="row between"><div><div class="eyebrow">Daily briefing</div><h2>${esc(greeting())}</h2>
    <p class="muted small">${esc(dateLabel)} · Priority: <b style="color:var(--text)">${esc(priority)}</b></p></div>
    <span class="chip">${d.openWork.length} open work</span></div>
    <div class="brief-grid">
      <div class="brief-cell"><h3>${icon("goal",16)} Goals due</h3>
        ${list(d.goalsDue.slice(0,4),"No goals due today. "+(d.goalsNext.length?"Next: "+esc(d.goalsNext[0].title):"Add one clear goal."),g=>`<li>${esc(g.title)} — ${g.progress||0}% · due ${esc(g.deadline)}</li>`)}
        <button class="btn small" data-go="goals">Goals</button></div>
      <div class="brief-cell"><h3>${icon("bell",16)} Reminders today</h3>
        ${list(d.remsToday.slice(0,4),"No reminders due today. Say: Remind me tomorrow at 7am to plan my day.",r=>`<li>${esc(r.title)} — ${esc(new Date(r.dueAt).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}))}${r.status==="due"?" · due now":""}</li>`)}
        <button class="btn small" data-go="brief">Reminders</button></div>
      <div class="brief-cell"><h3>${icon("money",16)} Money this month</h3>
        ${(S.money||[]).length?`<p class="muted small">Net <b style="color:var(--text)">${d.show(d.inc-d.exp)}</b> · Income ${d.show(d.inc)} · Expenses ${d.show(d.exp)}<br>Tracked entries only, not a bank balance.</p>`
          :`<p class="muted small">No money entries yet. Say: I spent 20 cedis on transport.</p>`}
        <button class="btn small" data-go="money">Money</button></div>
      <div class="brief-cell"><h3>${icon("link",16)} Connected accounts</h3><div id="brief-connectors">${connectorStatusHTML()}</div></div>
    </div>
    <h3 style="margin:14px 0 8px">${icon("search",16)} Live now</h3>
    <div class="suggest" style="justify-content:flex-start">${LIVE_CHIPS.map(q=>`<button class="suggest-chip" data-prompt="${esc(q)}">${esc(q)}</button>`).join("")}</div>
    ${compact?"":`<div class="row" style="margin-top:14px"><button class="btn primary" data-act="brief-plan">Generate today plan</button><button class="btn" data-go="work">Open work</button><button class="btn" data-go="approvals">Approvals (${d.approvals.length})</button></div>
    <div id="brief-plan-out">${window.__briefPlan?`<p style="white-space:pre-wrap">${esc(window.__briefPlan)}</p>`:""}</div>`}
  </section>`;
}
function remindersPanelHTML() {
  const rems=activeReminders();
  const perm=(typeof Notification!=="undefined")?Notification.permission:"unsupported";
  return `<section class="card" style="margin-top:14px" aria-label="Reminders">
    <div class="row between"><h3>${icon("bell",17)} Reminders</h3><span class="chip">${rems.length} active</span></div>
    <p class="muted small">Reminders fire in-app and as a device notification while Scratch or its service worker is running. Alerts while the app is fully closed need a push server, which is not live yet — due reminders surface on reopen.</p>
    ${perm==="default"?`<button class="btn small primary" data-reminder-notify="1">Allow notifications</button>`
      :perm==="granted"?`<p class="muted small">Notifications allowed on this device.</p>`
      :perm==="denied"?`<p class="muted small">Notifications blocked in browser settings. In-app reminders still work.</p>`
      :`<p class="muted small">Notifications not supported in this browser. In-app reminders still work.</p>`}
    <form id="reminder-form" style="margin-top:12px">
      <label class="field">Remind me to<input class="input" id="reminder-title" required placeholder="Plan my day"></label>
      <label class="field">When<input class="input" id="reminder-when" type="datetime-local" required></label>
      <button class="btn primary" style="width:100%">Set reminder</button></form>
    <div class="list" style="margin-top:12px">${rems.length?rems.map(r=>`
      <article class="item"><b>${esc(r.title)}</b><p class="muted small">${esc(fmtWhen(r.dueAt))}${r.status==="due"?" · due now":""}</p>
      <div class="row"><button class="btn small" data-reminder-done="${esc(r.id)}|-1">Done</button>
      <button class="btn small" data-reminder-snooze="${esc(r.id)}|-1">Snooze 1 hour</button>
      <button class="btn small danger" data-reminder-cancel="${esc(r.id)}|-1">Cancel</button></div></article>`).join("")
      :`<div class="item muted">No active reminders.</div>`}</div>
  </section>`;
}
function briefView() {
  loadBriefingConnectors();
  const d=briefingData();
  return shell(`<div style="margin-top:16px">${dailyBriefingHTML(false)}
    ${(S.followUps||[]).length?`<div class="card" style="margin-top:14px"><h3>Follow-ups</h3><ul class="ticks">${S.followUps.map(f=>`<li>${esc(f.title)} — ${esc(f.date||"")}</li>`).join("")}</ul></div>`:""}
    ${remindersPanelHTML()}</div>`);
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
    ${(!t||t.status==="backend_required")?`<div class="notice"><b>Worker not connected.</b> Cloud Browser needs the separate worker service deployed and BROWSER_WORKER_URL set on the server. Until then Scratch will not fake browsing — tasks are saved and live search still works in chat.</div>`:""}
  </form>
  <div class="viewport" id="browser-viewport" style="margin-top:14px">
    ${t?.screenshot ? `<img loading="lazy" decoding="async" src="${t.screenshot}" alt="Live browser page">`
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
         <button class="btn small" data-act="browser-retry">Retry</button></div>
    <form id="browser-instruct" class="composer" style="margin-top:10px"><textarea id="browser-instruct-text" rows="1" placeholder="Add instruction while Scratch works…"></textarea><button class="btn primary" type="submit">Send</button></form>`}
  </div>`:""}`);
}
function stopBrowserPoll() { if (browserPoll) { clearInterval(browserPoll); browserPoll = null; } }
async function startBrowserTask(instruction, stayInChat=false) {
  browserTask = {instruction, status:"starting", statusLabel:"Opening browser…", steps:["Opening browser…"], updatedAt:new Date().toLocaleTimeString()};
  if (!stayInChat && view!=="browser") go("browser"); else if (view==="browser") render();
  try {
    const isUrl = /^https?:\/\//i.test(instruction) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(instruction);
    const data = await api("/api/browser/tasks", {method:"POST", body:{instruction, url:isUrl?instruction:""}, allowError:true});
    if (!data.ok) {
      browserTask = {instruction, status:"backend_required", statusLabel:"Browser worker not connected yet",
        message:data.message, steps:["Browser screen opened","Worker service is not connected yet — see deployment guide"], updatedAt:new Date().toLocaleTimeString()};
      if (view==="browser") render(); return browserTask;
    }
    browserTask = Object.assign({}, data.task || data, {instruction});
    S.usage.browser++; save(false); if (view==="browser") render();
    pollBrowser(); return browserTask;
  } catch (e) {
    browserTask = {instruction, status:"failed", statusLabel:"Browser could not start", message:e.message, steps:["Start failed — tap Retry"], updatedAt:new Date().toLocaleTimeString()};
    if (view==="browser") render(); return browserTask;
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
let connectionsCache=null;
function connectionsView() {
  if (!S.user || S.localMode) {
    return shell(`<div class="card" style="margin-top:16px">
      <h3>Log in to connect accounts</h3>
      <p class="muted">Account tokens are stored encrypted on the server, so connections need a Scratch account. Device mode cannot connect accounts. After login I bring you back here.</p>
      <div class="row"><button class="btn primary" data-go="login">Log in</button>
      <button class="btn" data-go="register">Create account</button></div></div>`);
  }
  return shell(`<p class="muted" style="margin:16px 0 4px">Read-only first. Scratch drafts replies for your approval — nothing sends or posts in this version. Never enter passwords in chat; each provider signs you in itself.</p>
  <div id="connections-list" class="list"><div class="item muted">Loading connection states…</div></div>
  <div class="notice">LinkedIn, WhatsApp, X and YouTube use Cloud Browser with your approval. That needs the browser worker host, which is not live yet — Scratch will say so honestly instead of faking it.</div>`);
}
async function loadConnections() {
  const el=$("#connections-list"); if(!el) return;
  try {
    const data=await api("/api/connections",{allowError:true});
    if (!data.ok) throw new Error(data.message||"Could not load connections");
    connectionsCache=data;
    const groups={};
    for (const p of data.providers) (groups[p.group||"Accounts"]=groups[p.group||"Accounts"]||[]).push(p);
    el.innerHTML=Object.entries(groups).map(([group,items])=>`
      <div class="menu-group">${esc(group)}</div>
      ${items.map(p=>{
        const state=p.connected?("Connected"+(p.identity?" as "+p.identity:""))
          :p.needsReconnect?"Reconnect needed"
          :p.setupRequired?"Founder setup needed"
          :p.browser?"Cloud Browser":"Not connected";
        const checked=p.lastChecked?(" · checked "+new Date(p.lastChecked).toLocaleString(undefined,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"})):"";
        return `<article class="item conn-item"><div class="row between"><b>${esc(p.label||p.name)}</b>
          <span class="chip ${p.connected?"chip-good":""}">${esc(state)}</span></div>
          <p class="muted small">${esc(p.note||"")}${esc(checked)}</p>
          <div class="row">
          ${p.browser
            ? `<button class="btn small" data-connect-browser="${esc(p.id)}">Open in Cloud Browser</button>`
            : p.connected
              ? `<button class="btn small" data-connect-check="${esc(p.provider)}">Check now</button>
                 <button class="btn small danger" data-connect-disconnect="${esc(p.provider)}|${esc(p.label||p.name)}">Disconnect</button>`
              : `<button class="btn small primary" data-connect-start="${esc(p.provider)}">${p.needsReconnect?"Reconnect":"Connect"}</button>`}
          </div></article>`;}).join("")}`).join("");
    bindConnectButtons();
  } catch (e) {
    el.innerHTML=`<div class="error">${esc(e.message||"Could not load connections")}</div>
      <button class="btn small" id="conn-retry">Retry</button>`;
    const r=$("#conn-retry"); if(r) r.onclick=loadConnections;
  }
}
function founderSetupSheet(p) {
  const steps=(p.setupSteps||[]).map((x,i)=>`<li>${esc(x)}</li>`).join("");
  modal(`<div class="sheet-head"><h3>Connect ${esc(p.label||p.name)} — founder setup</h3>
    <button class="icon-btn" id="setup-close" aria-label="Close">${icon("x",19)}</button></div>
    <p class="muted">This provider app is not created yet, so there is no real sign-in to open. Do these steps once on your phone, then tap Connect again and it will open ${esc(p.label||p.name)} sign-in for real.</p>
    <ol class="setup-steps">${steps}</ol>
    <p class="muted small">Exact redirect URI to paste in the provider app:</p>
    <div class="copy-line"><code>${esc(p.redirectUri||"")}</code>
      <button class="btn small" id="setup-copy">Copy</button></div>
    <p class="muted small">Environment variables to add in Vercel (Settings → Environment Variables), then redeploy:</p>
    <div class="copy-line"><code>${esc((p.envVars||[]).join("\n"))}</code></div>
    <p class="muted small">Never paste keys or passwords in chat. Keys go only in Vercel.</p>
    <button class="btn primary" style="width:100%" id="setup-done">Understood</button>`);
  $("#setup-close").onclick=closeModal;
  $("#setup-done").onclick=closeModal;
  const cp=$("#setup-copy");
  if (cp) cp.onclick=async ()=>{ try{ await navigator.clipboard.writeText(p.redirectUri||""); toast("Redirect URI copied"); }catch{ toast("Copy failed — long-press to copy"); } };
}
function bindConnectButtons() {
  $$("[data-connect-start]").forEach(b=>b.onclick=async ()=>{
    const provider=b.dataset.connectStart;
    const p=(connectionsCache?.providers||[]).find(x=>x.provider===provider);
    if (p && p.setupRequired) { founderSetupSheet(p); return; }
    b.disabled=true; b.textContent="Opening sign-in…";
    try {
      const data=await api("/api/connections/"+encodeURIComponent(provider)+"/start",{method:"POST",body:{},allowError:true});
      if (data.ok && data.authorizationUrl) { location.href=data.authorizationUrl; return; }
      if (data.setupRequired && data.provider) { founderSetupSheet(data.provider); }
      else toast(data.message||"Could not start sign-in");
    } catch(e){ toast(e.message||"Could not start sign-in"); }
    b.disabled=false; loadConnections();
  });
  $$("[data-connect-disconnect]").forEach(b=>b.onclick=()=>{
    const [provider,label]=b.dataset.connectDisconnect.split("|");
    confirmModal("Disconnect "+label+"?",
      "Scratch will delete the stored tokens and revoke access at the provider where supported. You can reconnect anytime.",
      "Disconnect", async ()=>{
        const data=await api("/api/connections/"+encodeURIComponent(provider)+"/disconnect",{method:"POST",body:{},allowError:true}).catch(e=>({ok:false,message:e.message}));
        toast(data.ok?"Disconnected":(data.message||"Disconnect failed"));
        loadConnections();
      });
  });
  $$("[data-connect-check]").forEach(b=>b.onclick=async ()=>{
    b.disabled=true; b.textContent="Checking…";
    const data=await api("/api/connections/"+encodeURIComponent(b.dataset.connectCheck)+"/check",{method:"POST",body:{},allowError:true}).catch(e=>({ok:false,message:e.message}));
    toast(data.ok?("Connected as "+(data.identity||"your account")):(data.message||"Check failed — reconnect may be needed"));
    loadConnections();
  });
  $$("[data-connect-browser]").forEach(b=>b.onclick=()=>{
    const names={linkedin:"LinkedIn",whatsapp:"WhatsApp",x:"X",youtube:"YouTube"};
    startBrowserTask("Open "+(names[b.dataset.connectBrowser]||b.dataset.connectBrowser)+" and check what needs my attention. Do not send, post or react to anything.");
  });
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
    ${[["chat","Delete chats"],["documents","Delete documents"],["money","Delete money data"],["memory","Delete memory & people"],["reminders","Delete reminders"],["browser","Delete browser history"]]
      .map(([k,label])=>`<div class="item row between"><span><b>${label}</b></span><button class="btn small danger" data-delete-type="${k}">Delete</button></div>`).join("")}
    <div class="item row between"><span><b>Pause Scratch</b><br><span class="muted small">Stop proactive work until you resume</span></span>
      <button class="btn small" data-act="pause">${S.settings.paused?"Resume":"Pause"}</button></div>
    <div class="item row between"><span><b>Change password</b><br><span class="muted small">Secure email reset link</span></span><button class="btn small" data-act="reset">Reset</button></div>
    <div class="item"><b>Permissions</b><p class="muted small">Microphone and camera are asked only when you use call/upload. Notifications: ${"Notification" in window?Notification.permission:"not supported"}. Browser tasks stop for approval before consequential actions.</p>
    <label class="row small"><input type="checkbox" id="feedback-consent" ${S.settings.feedbackConsent?"checked":""}> Share my feedback comments to improve Scratch</label></div>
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
  /* Preserve composer draft + focus across re-renders (reactions, replies). */
  const prevInput = $("#chat-input");
  const savedComposer = (!clearComposerOnRender && prevInput)
    ? {value:prevInput.value, start:prevInput.selectionStart, end:prevInput.selectionEnd,
       focused:document.activeElement===prevInput} : null;
  clearComposerOnRender = false;
  const inApp = S.user || S.localMode;
  if (inApp && (view==="landing" || view==="home")) view = "chat"; /* no home, ever, after login */
  if (!inApp && !["landing","login","register","reset","reset-confirm","privacy-page","terms-page"].includes(view)) view = "landing";
  switch (view) {
    case "landing": root.innerHTML = landing(); break;
    case "login": case "register": case "reset": case "reset-confirm": root.innerHTML = authView(view); break;
    case "privacy-page": case "terms-page": root.innerHTML = legalView(view); break;
    case "home": view="chat"; root.innerHTML = chatView(); break;
    case "menu": root.innerHTML = menuView(); break;
    case "history": root.innerHTML = historyView(); break;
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
    default: root.innerHTML = inApp ? chatView() : landing();
  }
  bind();
  if (view==="chat" && savedComposer) {
    const inp = $("#chat-input");
    if (inp) {
      inp.value = savedComposer.value; autoGrow(inp); updateSendBtn();
      if (savedComposer.focused) { inp.focus();
        try { inp.setSelectionRange(savedComposer.start, savedComposer.end); } catch {} }
    }
  }
}

/* ---------- events ---------- */
function download(name, content, type="text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content],{type})); a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
function bind() {
  $$("[data-go]").forEach(b=>b.onclick=()=>{ if(view==="connections"&&(b.dataset.go==="login"||b.dataset.go==="register")) localStorage.setItem("scratch_pending_view","connections"); go(b.dataset.go==="home"?"chat":b.dataset.go); });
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
    if (act==="install-app") {
      if (window.__scratchInstallPrompt) await promptInstall();
      else if (isIOS()) modal(`<div style="text-align:center">${logoSVG(72)}<h3 style="margin-top:12px">Install Scratch on iPhone</h3></div><ol class="muted" style="line-height:1.9;padding-left:22px"><li>Open Scratch in <b>Safari</b>.</li><li>Tap <b>Share</b>.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><button class="btn primary" style="width:100%" onclick="document.querySelector('#modal-root').innerHTML=''">Understood</button>`);
      else modal(`<div style="text-align:center">${logoSVG(72)}<h3 style="margin-top:12px">Install Scratch</h3></div><ol class="muted" style="line-height:1.9;padding-left:22px"><li>Open Scratch in <b>Chrome</b>.</li><li>Tap the <b>three-dot menu</b>.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol><button class="btn primary" style="width:100%" onclick="document.querySelector('#modal-root').innerHTML=''">Understood</button>`);
    }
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
    if (act==="new-chat") newChat();
    if (act==="dictate") startDictation();
    if (act==="plus-sheet") openPlusSheet();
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
    if (act==="feedback") feedbackPrompt(view);
    if (act==="story-save") {
      const text=S.chat.slice(-12).map(m=>(m.role==="user"?"You: ":"Scratch: ")+m.content).join("\n\n");
      S.stories.unshift({id:uid(),title:"Story "+new Date().toLocaleDateString(),body:text,at:new Date().toLocaleString()}); save(); render(); toast("Story saved");
    }
    if (act==="brief-plan") { toast("Scratch is planning your day…"); window.__briefPlan=await sendChat("Make my today plan from my goals, work and approvals. Short, priority first, realistic hours.","brief"); render(); }
    if (act==="money-csv") download("scratch-money.csv","date,type,amount,note\n"+S.money.map(m=>[m.date,m.type,m.amount,JSON.stringify(m.note||"")].join(",")).join("\n"),"text/csv");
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
  $$("[data-msg-copy]").forEach(b=>b.onclick=async ()=>{
    const m=S.chat[+b.dataset.msgCopy]; if(!m) return;
    try { await navigator.clipboard.writeText(m.content); toast("Copied"); }
    catch {
      const ta=document.createElement("textarea"); ta.value=m.content;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("Copied"); } catch { toast("Copy failed on this browser"); }
      ta.remove();
    }
  });
  $$("[data-history-open]").forEach(b=>b.onclick=()=>openHistoryChat(b.dataset.historyOpen));
  $$("[data-history-delete]").forEach(b=>b.onclick=()=>{
    confirmModal("Delete this chat?","This old chat will be removed from this device and your synced history. This cannot be undone.","Delete chat",()=>{
      S.chatHistory=(S.chatHistory||[]).filter(c=>c.id!==b.dataset.historyDelete);
      save(); render(); toast("Chat deleted");
    });
  });
  $$("[data-msg-read]").forEach(b=>b.onclick=()=>toggleReadAloud(+b.dataset.msgRead,b));
  $$("[data-msg-regen]").forEach(b=>b.onclick=()=>regenerateLast());
  const reminderBtn=(attr,fn)=>$$("["+attr+"]").forEach(b=>b.onclick=()=>{
    const [id,idx]=String(b.dataset[attr.replace("data-","").replace(/-([a-z])/g,(m,c)=>c.toUpperCase())]||"").split("|");
    fn(id,+idx);
  });
  reminderBtn("data-reminder-cancel",(id,idx)=>{
    const r=(S.reminders||[]).find(x=>x.id===id); if(r) r.status="cancelled";
    if (idx>=0 && S.chat[idx]?.card) S.chat[idx].card={icon:"bell",title:"Reminder cancelled",body:r?r.title:"",actions:[{label:"Show reminders",prompt:"Show my reminders"}]};
    save(); scheduleNextReminder(); render(); toast("Reminder cancelled");
  });
  reminderBtn("data-reminder-done",(id,idx)=>{
    const r=(S.reminders||[]).find(x=>x.id===id); if(r) r.status="done";
    if (idx>=0 && S.chat[idx]?.card) S.chat[idx].card={icon:"check",title:"Reminder done",body:r?r.title:"",actions:[{label:"Show reminders",prompt:"Show my reminders"}]};
    save(); render(); toast("Reminder done");
  });
  reminderBtn("data-reminder-snooze",(id,idx)=>{
    const r=(S.reminders||[]).find(x=>x.id===id);
    if (r){ r.status="active"; r.notifiedAt=""; r.dueAt=new Date(Date.now()+3600000).toISOString(); }
    if (idx>=0 && S.chat[idx]?.card && r) S.chat[idx].card={icon:"bell",title:"Snoozed · "+fmtWhen(r.dueAt),body:r.title,actions:reminderActions(r)};
    save(); scheduleNextReminder(); render(); toast("Snoozed 1 hour");
  });
  $$("[data-reminder-notify]").forEach(b=>b.onclick=()=>enableReminderNotifications());
  $$("[data-chat-retry]").forEach(b=>b.onclick=async ()=>{ const t=window.__chatRetryText; window.__chatError=""; if(S.chat.length && S.chat[S.chat.length-1].role==="user" && S.chat[S.chat.length-1].content===t) S.chat.pop(); await sendChat(t, window.__chatRetryMode||"chat"); render(); });
  $$("[data-msg-save]").forEach(b=>b.onclick=()=>{ const m=S.chat[+b.dataset.msgSave]; if(!m)return;
    confirmModal("Save to memory?","Scratch will remember this with your approval.","Save",()=>{ S.memory.unshift({text:m.content.slice(0,500)}); save(); toast("Saved to memory"); }); });
  $$("[data-att-remove]").forEach(b=>b.onclick=()=>{ pendingAttachments.splice(+b.dataset.attRemove,1); render(); });
  $$("[data-react]").forEach(b=>b.onclick=()=>{
    const [i,r]=b.dataset.react.split("|"); const m=S.chat[+i]; if(!m) return;
    m.reactions=m.reactions||{}; m.reactions[r]=(m.reactions[r]||0)+1; save(false); render();
  });
  $$("[data-story]").forEach(b=>b.onclick=async ()=>{ await sendChat("Start an interactive story: "+b.dataset.story, "story"); render(); });
  bindConnectButtons();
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
      if(k==="chat"){S.chat=[];S.chatHistory=[];S.currentChatId=uid();} if(k==="documents")S.documents=[]; if(k==="money"){S.money=[];S.budgets={};}
      if(k==="memory"){S.memory=[];S.people=[];} if(k==="reminders")S.reminders=[]; if(k==="browser"){S.browserTasks=[];browserTask=null;}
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
      if (data.user) { S.user=data.user; S.localMode=false; save(false); await pullData(); history.replaceState({},"","/"); const backTo=localStorage.getItem("scratch_pending_view"); localStorage.removeItem("scratch_pending_view"); go(backTo==="connections"?"connections":consumePendingGo(),false); toast("Welcome to Scratch"); checkDueReminders(); }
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
    input.value=""; autoGrow(input); updateSendBtn(); hideSlashMenu();
    await sendChat(text||"Please read my attachment.");
  };
  const chatInput=$("#chat-input");
  if (chatInput) {
    autoGrow(chatInput); updateSendBtn();
    chatInput.oninput=()=>{
      autoGrow(chatInput); updateSendBtn();
      const m=chatInput.value.match(/^\/(\w*)$/);
      if (m) { if(!slashMenuOpen()) slashActive=0; showSlashMenu(m[1]); }
      else hideSlashMenu();
    };
    chatInput.onblur=()=>setTimeout(hideSlashMenu,180);
    chatInput.onkeydown=e=>{
      if (slashMenuOpen()) {
        if (e.key==="ArrowDown"||e.key==="ArrowUp") {
          e.preventDefault();
          slashActive=(slashActive+(e.key==="ArrowDown"?1:-1)+slashItems.length)%slashItems.length;
          showSlashMenu(chatInput.value.slice(1));
          return;
        }
        if (e.key==="Escape") { hideSlashMenu(); return; }
        if ((e.key==="Enter"||e.key==="Tab") && !e.isComposing) {
          e.preventDefault(); runCommand(slashItems[slashActive]); return;
        }
      }
      /* Desktop: Enter sends, Shift+Enter new line. Phone: Enter = new line. */
      if (e.key==="Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer:fine)").matches) {
        e.preventDefault(); chatForm?.requestSubmit();
      }
    };
  }
  $$("[data-prompt]").forEach(b=>b.onclick=async ()=>{ if(view!=="chat") go("chat"); await sendChat(b.dataset.prompt); });
  $$("[data-money-confirm]").forEach(b=>b.onclick=()=>{
    const msg=S.chat[+b.dataset.moneyConfirm]; const money=msg?.card?.money; if(!money) return;
    S.money.push({id:uid(),type:money.type,amount:money.amount,note:money.note,date:new Date().toISOString().slice(0,10)});
    msg.card={icon:"money",title:"Money entry saved",body:`${money.type==="expense"?"Expense":"Income"} ${moneyFmt(money.amount)} · ${money.note}`,actions:[{label:"Open Money",go:"money"}]};
    save(); render(); toast("Money entry saved");
  });
  $$("[data-money-cancel]").forEach(b=>b.onclick=()=>{
    const msg=S.chat[+b.dataset.moneyCancel]; if(msg?.card) msg.card={icon:"money",title:"Not saved",body:"Money entry cancelled.",actions:[]};
    save(false); render();
  });
  const callType=$("#call-type");
  if (callType) callType.onsubmit=async e=>{
    e.preventDefault(); const text=$("#call-input").value.trim(); if(!text)return; $("#call-input").value="";
    if(!callState?.active) callState={active:true,generation:Date.now(),muted:false,startedAt:Date.now()};
    const reply=await sendChat(text,"call"); await speak(reply);
  };
  const storyForm=$("#story-form");
  if (storyForm) storyForm.onsubmit=async e=>{ e.preventDefault(); const idea=$("#story-idea").value.trim(); if(idea){ await sendChat("Start an interactive story: "+idea,"story"); render(); } };
  const storyContinue=$("#story-continue");
  if (storyContinue) storyContinue.onsubmit=async e=>{ e.preventDefault(); const v=$("#story-move").value.trim(); if(v){ await sendChat(v,"story"); render(); } };
  $$("[data-story-open]").forEach(b=>b.onclick=()=>{ const st=S.stories[+b.dataset.storyOpen];
    modal(`<h3>${esc(st.title)}</h3><p style="white-space:pre-wrap" class="muted">${esc(st.body)}</p><button class="btn primary" onclick="document.querySelector('#modal-root').innerHTML=''">Close</button>`); });
  $$("[data-story-delete]").forEach(b=>b.onclick=()=>{ S.stories.splice(+b.dataset.storyDelete,1); save(); render(); });
  const docCreate=$("#doc-create");
  if (docCreate) docCreate.onsubmit=async e=>{
    e.preventDefault(); const type=$("#doc-type").value, brief=$("#doc-brief").value.trim();
    toast("Scratch is creating your document…");
    const body=await sendChat(`Create a ${type}. Brief: ${brief||"Use my saved context"}. Complete professional document, mark missing facts [add: ...].`,"document");
    if(!body){ toast("Document not created — chat failed, tap Retry in Chat"); return; }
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
    $("#doc-save").onclick=()=>{ d.versions=d.versions||[]; if(d.body!==$("#doc-body").value) d.versions.unshift({body:d.body,at:new Date().toLocaleString()}); d.title=$("#doc-title").value; d.body=$("#doc-body").value; save(); closeModal(); render(); };
  });
  $$("[data-doc-improve]").forEach(b=>b.onclick=async ()=>{
    const d=S.documents[+b.dataset.docImprove]; toast("Improving…");
    const out=await sendChat("Improve this document professionally. Return only the improved document:\n\n"+d.body,"document");
    if(out){ d.versions=d.versions||[]; d.versions.unshift({body:d.body,at:new Date().toLocaleString()}); d.body=out; save(); }
    render();
  });
  $$("[data-doc-transform]").forEach(b=>b.onclick=async ()=>{
    const [i,kind]=b.dataset.docTransform.split("|"); const d=S.documents[+i]; toast("Working…");
    const out=await sendChat(`${kind==="shorten"?"Shorten":kind==="formal"?"Make formal and professional":"Expand with useful detail"} this document. Return only the document:\n\n`+d.body,"document");
    if(out){ d.versions=d.versions||[]; d.versions.unshift({body:d.body,at:new Date().toLocaleString()}); d.body=out; save(); }
    render();
  });
  $$("[data-doc-versions]").forEach(b=>b.onclick=()=>{ const d=S.documents[+b.dataset.docVersions];
    modal(`<h3>Versions</h3>${(d.versions||[]).map((v,vi)=>`<div class="item"><p class="muted small">${esc(v.at)}</p><p class="muted small">${esc(v.body.slice(0,160))}…</p><button class="btn small" data-doc-restore="${b.dataset.docVersions}|${vi}">Restore</button></div>`).join("")}<button class="btn" onclick="document.querySelector('#modal-root').innerHTML=''">Close</button>`);
    $$("[data-doc-restore]").forEach(x=>x.onclick=()=>{ const [di,vi]=x.dataset.docRestore.split("|"); const doc=S.documents[+di];
      doc.versions.unshift({body:doc.body,at:new Date().toLocaleString()}); doc.body=doc.versions[+vi+1].body; save(); closeModal(); render(); });
  });
  $$("[data-doc-export]").forEach(b=>b.onclick=()=>{
    const d=S.documents[+b.dataset.docExport];
    modal(`<h3>Export document</h3><p class="muted">Choose a format.</p><div class="row">
      <button class="btn" id="exp-txt">Text</button><button class="btn" id="exp-md">Markdown</button>
      <button class="btn" id="exp-word">Word</button><button class="btn primary" id="exp-pdf">Print / PDF</button></div>`);
    $("#exp-txt").onclick=()=>download(d.title+".txt",d.body);
    $("#exp-md").onclick=()=>download(d.title+".md","# "+d.title+"\n\n"+d.body,"text/markdown");
    $("#exp-word").onclick=()=>download(d.title+".doc",`<html><head><meta charset="utf-8"><title>${esc(d.title)}</title></head><body><h1>${esc(d.title)}</h1><pre style="font-family:Georgia,serif;white-space:pre-wrap;line-height:1.6">${esc(d.body)}</pre></body></html>`,"application/msword");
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
  $$("[data-goal-milestone]").forEach(b=>b.onclick=()=>{ const g=S.goals[+b.dataset.goalMilestone];
    modal(`<h3>Add milestone</h3><label class="field">Milestone<input class="input" id="ms-title" placeholder="Finish portfolio"></label><div class="row" style="justify-content:flex-end"><button class="btn" id="ms-cancel">Cancel</button><button class="btn primary" id="ms-save">Save</button></div>`);
    $("#ms-cancel").onclick=closeModal;
    $("#ms-save").onclick=()=>{ const t=$("#ms-title").value.trim(); if(t){ g.milestones=g.milestones||[]; g.milestones.push({title:t,done:false}); save(); } closeModal(); render(); };
  });
  $$("[data-milestone]").forEach(c=>c.onchange=()=>{ const [gi,mi]=c.dataset.milestone.split("|"); const g=S.goals[+gi];
    g.milestones[+mi].done=c.checked;
    g.progress=g.milestones.length?Math.round(g.milestones.filter(m=>m.done).length/g.milestones.length*100):g.progress;
    save(); render(); });
  $$("[data-goal-delete]").forEach(b=>b.onclick=()=>{ S.goals.splice(+b.dataset.goalDelete,1); save(); render(); });
  const moneyForm=$("#money-form");
  if (moneyForm) moneyForm.onsubmit=e=>{ e.preventDefault();
    S.money.push({id:uid(),type:$("#money-type").value,amount:+$("#money-amount").value,note:$("#money-note").value,date:new Date().toISOString().slice(0,10)});
    save(); render(); };
  const budgetForm=$("#budget-form");
  if (budgetForm) budgetForm.onsubmit=e=>{ e.preventDefault(); const cat=$("#budget-cat").value.trim(), limit=+$("#budget-limit").value;
    if(cat&&limit>0){ S.budgets[cat]=limit; save(); render(); } };
  $$("[data-money-delete]").forEach(b=>b.onclick=()=>{ S.money=S.money.filter(m=>m.id!==b.dataset.moneyDelete); save(); render(); });
  const reminderForm=$("#reminder-form");
  if (reminderForm) reminderForm.onsubmit=e=>{ e.preventDefault();
    const title=$("#reminder-title").value.trim(), when=new Date($("#reminder-when").value);
    if(!title||isNaN(when)){ toast("Add a title and a valid time"); return; }
    S.reminders=[{id:uid(),title,dueAt:when.toISOString(),status:"active",createdAt:new Date().toISOString()},...(S.reminders||[])].slice(0,100);
    save(); scheduleNextReminder(); render(); toast("Reminder set for "+fmtWhen(when.toISOString())); };
  const workForm=$("#work-form");
  if (workForm) workForm.onsubmit=e=>{ e.preventDefault();
    S.work.unshift({id:uid(),title:$("#work-title").value,status:"needs",note:""}); save(); render(); };
  $$("[data-work-done]").forEach(b=>b.onclick=()=>{ const w=S.work.find(x=>x.id===b.dataset.workDone); if(w)w.status="done"; save(); render(); });
  $$("[data-work-delete]").forEach(b=>b.onclick=()=>{ S.work=S.work.filter(x=>x.id!==b.dataset.workDelete); save(); render(); });
  $$("[data-work-move]").forEach(b=>b.onclick=()=>{ const w=S.work.find(x=>x.id===b.dataset.workMove); if(!w)return;
    const order=["needs","running","waiting","done"]; w.status=order[(order.indexOf(w.status)+1)%order.length]; save(); render(); });
  $$("[data-work-follow]").forEach(b=>b.onclick=()=>{ const w=S.work.find(x=>x.id===b.dataset.workFollow); if(!w)return;
    modal(`<h3>Follow-up</h3><label class="field">Date<input class="input" id="fu-date" type="date"></label><div class="row" style="justify-content:flex-end"><button class="btn" id="fu-cancel">Cancel</button><button class="btn primary" id="fu-save">Save</button></div>`);
    $("#fu-cancel").onclick=closeModal;
    $("#fu-save").onclick=()=>{ S.followUps=S.followUps||[]; S.followUps.unshift({id:uid(),title:w.title,date:$("#fu-date").value}); save(); closeModal(); toast("Follow-up saved"); };
  });
  const approvalForm=$("#approval-form");
  if (approvalForm) approvalForm.onsubmit=e=>{ e.preventDefault();
    S.approvals.unshift({id:uid(),title:$("#approval-title").value,body:$("#approval-body").value,status:"waiting"}); save(); render(); };
  $$("[data-approve]").forEach(b=>b.onclick=()=>{ const a=S.approvals[+b.dataset.approve]; a.status="approved"; S.work.unshift({id:uid(),title:"Approved: "+a.title,status:"running",note:a.body||""}); save(); render(); toast("Approved and added to Work running."); });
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
  const browserInstruct=$("#browser-instruct");
  if (browserInstruct) browserInstruct.onsubmit=async e=>{ e.preventDefault(); const v=$("#browser-instruct-text").value.trim(); if(!v||!browserTask?.id)return;
    const data=await api("/api/browser/action",{method:"POST",body:{taskId:browserTask.id,action:"instruct",instruction:v},allowError:true}).catch(err=>({ok:false,message:err.message}));
    toast(data.ok?"Instruction sent":(data.message||"Could not send instruction")); };
  const fbConsent=$("#feedback-consent");
  if (fbConsent) fbConsent.onchange=()=>{ S.settings.feedbackConsent=fbConsent.checked; save(false); toast("Saved"); };
  const menuSearch=$("#menu-search");
  if (menuSearch) menuSearch.oninput=debounce(()=>{
    const q=menuSearch.value.toLowerCase();
    $$("#menu-list .menu-row").forEach(r=>r.style.display=r.dataset.search.includes(q)?"":"none");
    $$("#menu-list .menu-group").forEach(g=>g.style.display=q?"none":"");
  },120);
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
  updateSendBtn();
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
  bar.innerHTML = `${logoSVG(38)}<div style="flex:1;min-width:0"><b>New Scratch version ready</b><div class="muted small">Tap Update to load Scratch v17 — daily briefing, firing reminders and cloud browser worker. Your data stays safe.</div></div>
    <button class="btn ghost small" id="update-later">Later</button>
    <button class="btn primary small" id="update-now">Update</button>`;
  document.body.appendChild(bar);
  $("#update-later").onclick = () => bar.remove();
  $("#update-now").onclick = () => { bar.remove(); worker.postMessage({type:"SKIP_WAITING"}); };
}
async function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js?v=17", {updateViaCache:"none"});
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
    if (me.ok && me.user) { S.user=me.user; S.localMode=false; await pullData(); }
  } catch {}
  /* Reopen rule: logged-in or device-mode users land in chat, never home. */
  if ((S.user || S.localMode) && view==="landing") view="chat";
  if (params.get("billing")) toast("Billing return received. Plan updates after payment confirmation.");
  const remDone=params.get("reminderDone"), remSnooze=params.get("reminderSnooze");
  if (remDone) applyReminderAction(remDone,"done");
  if (remSnooze) applyReminderAction(remSnooze,"snooze");
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message",e=>{
    if (e.data && e.data.type==="scratch-reminder-action") applyReminderAction(e.data.reminderId, e.data.action);
  });
  render();
  hideSplash();
  checkDueReminders(); scheduleNextReminder();
  if (!reminderTimer) reminderTimer=setInterval(checkDueReminders,30000);
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) checkDueReminders(); });
  const conn=params.get("connected"), connErr=params.get("connection_error");
  if (conn) { view="connections"; render(); toast("Connected: "+conn); history.replaceState({},"","/"); }
  if (connErr) { view="connections"; render(); toast("Connection did not finish: "+connErr); history.replaceState({},"","/"); }
})();

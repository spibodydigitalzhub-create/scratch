/* Scratch PWA service worker.
   Offline app shell only. API, auth and private data are NEVER cached. */
const VERSION = "v17"; /* + actions, slash, reminders, research, connections: versioned shell, code is network-first */
const CACHE = "scratch-public-" + VERSION;
const SHELL = [
  "/", "/index.html", "/styles.css?v=17", "/app.js?v=17", "/manifest.webmanifest",
  "/assets/people/amara.webp","/assets/people/kwame.webp","/assets/people/noa.webp","/assets/logo.svg", "/assets/icon.svg", "/assets/og-image.png",
  "/assets/icons/icon-192.png", "/assets/icons/icon-512.png",
  "/assets/icons/icon-maskable-192.png", "/assets/icons/icon-maskable-512.png",
  "/assets/icons/apple-touch-icon.png", "/assets/icons/favicon-32.png",
  "/assets/icons/shortcut-chat.png", "/assets/icons/shortcut-call.png",
  "/assets/icons/shortcut-browser.png"
];

self.addEventListener("install", (e) => {
  /* Do not skipWaiting automatically: the page shows an update prompt first. */
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))); /* one missing asset never blocks install */
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  /* Never cache API, auth, uploads or any non-GET: private data stays live. */
  if (url.pathname === "/api" || url.pathname.startsWith("/api/") || e.request.method !== "GET") return; /* API/auth: network only, never intercepted or cached */
  if (url.origin !== self.location.origin) return;

  /* Page navigations: network first, offline shell fallback. */
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.match("/index.html").then((hit) => hit || caches.match("/"))
      )
    );
    return;
  }

  /* Code (HTML/CSS/JS): network-first so a phone can never mix old CSS with new JS.
     Cache is only the offline fallback, and it is one versioned set. */
  if (/\.(?:css|js)$/.test(url.pathname) || url.pathname === "/index.html") {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request, {ignoreSearch:true}))
    );
    return;
  }

  /* Images/icons/manifest: stale-while-revalidate for speed. */
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const network = fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

/* Reminder notification: Done/Snooze act in the open app, or open it with
   the action in the URL. No push server yet: this fires only for
   notifications shown while Scratch / this worker is running. */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.reminderId;
  const action = e.action;
  e.waitUntil((async () => {
    const clients = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    if (clients.length) {
      const c = clients[0];
      if (id && (action==="done"||action==="snooze"))
        c.postMessage({type:"scratch-reminder-action", reminderId:id, action});
      return c.focus();
    }
    const q = id && action==="done" ? "?reminderDone="+encodeURIComponent(id)
      : id && action==="snooze" ? "?reminderSnooze="+encodeURIComponent(id) : "?go=chat";
    return self.clients.openWindow("/"+q);
  })());
});

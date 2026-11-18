/* Lit Labs service worker: the app keeps working offline after one visit.
 *
 * - App shell and code chunks: network first (with a timeout), cached copy when offline.
 * - audio/* and textures/*: cache first (clip names carry a content hash, so they never go stale).
 * - On install: pre-caches the whole app build (list injected by `npm run build:web`) plus the
 *   clips the manifest marks "precache" (phonemes, Pip's lines, the first lessons).
 * - Works under a sub-path (GitHub Pages): everything is relative to this file's folder.
 *
 * Template file: public/sw.js. scripts/build-audio.ts (sw step) writes dist/sw.js from it,
 * replacing BUILD and PRECACHE. Do not edit dist/sw.js by hand.
 */
/* eslint-disable no-restricted-globals */
const BUILD = "dev";
const PRECACHE = [];

const BASE = new URL("./", self.location.href).pathname; // "/" or "/lit-labs/"
const SHELL_CACHE = "litlabs-shell-" + BUILD;
const MEDIA_CACHE = "litlabs-media-v1";
const NETWORK_TIMEOUT_MS = 4000;

const isMedia = (path) => path.startsWith(BASE + "audio/") || path.startsWith(BASE + "textures/");
const isManifest = (path) => path === BASE + "audio/manifest.json";

async function fetchManifest(keep) {
  try {
    const r = await fetch(BASE + "audio/manifest.json", { cache: "no-cache" });
    if (!r.ok) return null;
    // Keep a copy so the app finds its clips offline even if the page fetched the manifest
    // before this worker was in control (the very first visit).
    if (keep) await (await caches.open(SHELL_CACHE)).put(BASE + "audio/manifest.json", r.clone());
    const m = await r.json();
    return m && m.clips ? m : null;
  } catch (e) {
    return null;
  }
}

async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  const urls = [BASE, ...PRECACHE.map((p) => BASE + p)];
  // One by one, so a single missing file does not abort the whole install.
  await Promise.all(urls.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => undefined)));
}

async function precacheMedia() {
  const m = await fetchManifest(true);
  if (!m) return;
  const cache = await caches.open(MEDIA_CACHE);
  const files = [...new Set(Object.values(m.clips).filter((c) => c.precache).map((c) => c.file))];
  await Promise.all(files.map(async (f) => {
    const u = BASE + "audio/" + f;
    if (!(await cache.match(u))) await cache.add(u).catch(() => undefined);
  }));
}

/** Drop clips the current manifest no longer lists (for example a replaced phoneme recording). */
async function pruneMedia() {
  const m = await fetchManifest();
  if (!m) return;
  const keep = new Set(Object.values(m.clips).map((c) => BASE + "audio/" + c.file));
  const cache = await caches.open(MEDIA_CACHE);
  for (const req of await cache.keys()) {
    const u = new URL(req.url);
    if (u.pathname.startsWith(BASE + "audio/") && !keep.has(u.pathname + u.search)) await cache.delete(req);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(Promise.all([precacheShell(), precacheMedia()]).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("litlabs-shell-") && k !== SHELL_CACHE) await caches.delete(k);
    await pruneMedia().catch(() => undefined);
    await self.clients.claim();
  })());
});

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await withTimeout(fetch(request), NETWORK_TIMEOUT_MS);
    if (res.ok && res.type === "basic") cache.put(request, res.clone()).catch(() => undefined);
    return res;
  } catch (e) {
    const hit = (await cache.match(request)) || (await caches.match(request));
    if (hit) return hit;
    if (fallbackUrl) {
      const shell = (await cache.match(fallbackUrl)) || (await cache.match(BASE + "index.html"));
      if (shell) return shell;
    }
    throw e;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(MEDIA_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone()).catch(() => undefined);
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname === BASE + "sw.js") return;
  if (isManifest(url.pathname)) { event.respondWith(networkFirst(req)); return; }
  if (isMedia(url.pathname)) { event.respondWith(cacheFirst(req)); return; }
  // Single-page app: any page URL falls back to the cached index.html when offline.
  event.respondWith(networkFirst(req, req.mode === "navigate" ? BASE : null));
});

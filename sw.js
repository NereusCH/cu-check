/* Offline-Start für den CU-Einkaufscheck. Diese Datei muss im selben Ordner liegen wie index.html. */
"use strict";
const CACHE = "cu-check-1";
const PAGE = "./";
const LIB_SCAN = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
// Feste Programmversionen und Schriften: einmal geladen, bleiben sie gespeichert
const KEEP = ["https://unpkg.com/", "https://cdn.jsdelivr.net/", "https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

self.addEventListener("install", function (ev) {
  ev.waitUntil((async function () {
    const c = await caches.open(CACHE);
    await c.add(new Request(PAGE, { cache: "no-cache" }));
    await c.add(LIB_SCAN).catch(function () {});
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", function (ev) {
  ev.waitUntil((async function () {
    for (const k of await caches.keys()) if (k.indexOf("cu-check-") === 0 && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Seite: zuerst neueste Version aus dem Netz, nach 3 Sekunden oder ohne Empfang die gespeicherte
async function page(ev) {
  const c = await caches.open(CACHE);
  const net = fetch(new Request(PAGE, { cache: "no-cache" })).then(async function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    await c.put(PAGE, r.clone());
    return r;
  });
  ev.waitUntil(net.catch(function () {}));
  const saved = await c.match(PAGE);
  if (!saved) return net;
  const wait = new Promise(function (res) { setTimeout(function () { res(saved); }, 3000); });
  return Promise.race([net.catch(function () { return saved; }), wait]);
}
async function keep(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req.url);
  if (hit && !(hit.type === "opaque" && req.mode === "cors")) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === "opaque") await c.put(req.url, r.clone()).catch(function () {});
  return r;
}
self.addEventListener("fetch", function (ev) {
  const req = ev.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") { ev.respondWith(page(ev)); return; }
  if (KEEP.some(function (p) { return req.url.indexOf(p) === 0; })) ev.respondWith(keep(req));
});

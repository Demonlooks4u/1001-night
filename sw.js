"use strict";
// Each release must change the version; caches are scoped to this Pages repository.
const VERSION = "2.0.0";
const SCOPE = self.registration.scope;
const PREFIX = "1001-night:" + SCOPE + ":";
const CACHE = PREFIX + VERSION;
const assets = [
  "index.html",
  "content.js",
  "show.css",
  "show.js",
  "manifest.webmanifest",
  "pwa.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "icons/apple-touch-icon.png",
];
const urls = assets.map((path) => new URL(path, SCOPE).href);
const index = urls[0];
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(
        urls.map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== new URL(SCOPE).origin || !url.href.startsWith(SCOPE))
    return;
  url.search = "";
  url.hash = "";
  const isGame = url.href === SCOPE || url.href === index;
  if (req.mode === "navigate" && isGame) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(index)) || fetch(req);
      })(),
    );
  } else if (urls.includes(url.href)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(url.href)) || fetch(req);
      })(),
    );
  }
});

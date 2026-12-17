const name = "plantcare-web-shell-1.0.0";
const files = [
  "./",
  "index.html",
  "care.js",
  "ai.js",
  "app.js",
  "vectors.json",
  "references.json",
  "style.css",
  "sophora.jpg",
  "hinoki.jpg",
  "icon.png",
  "icon192.png",
  "manifest.webmanifest",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(name)
      .then((c) =>
        c.addAll(files.map((x) => new Request(x, { cache: "reload" }))),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("plantcare-web-shell-") && k !== name)
          await caches.delete(k);
      await clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !u.href.startsWith(self.registration.scope))
    return;
  u.search = "";
  e.respondWith(
    caches
      .open(name)
      .then(async (c) => (await c.match(u.href)) || fetch(e.request)),
  );
});

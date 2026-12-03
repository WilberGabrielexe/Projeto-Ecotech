// Service Worker — EcoTech TGA
// HTML/JS/CSS do próprio site: rede primeiro (atualizações chegam na hora), cache como reserva offline.
// Bibliotecas de CDN e fontes: cache primeiro. API (Google Apps Script) e mapas: nunca passam pelo cache.
const CACHE = "ecotech-tga-v16";
const ASSETS = [
    "./",
    "./index.html",
    "./painel.html",
    "./cartaz.html",
    "./base.css",
    "./style.css",
    "./painel.css",
    "./config.js",
    "./tema.js",
    "./motion-kit.js", "./arte.js",
    "./app.js",
    "./painel.js",
    "./logo-ecotech.svg",
    "./manifest.json"
];
const CDN_CACHEAVEL = ["https://cdn.jsdelivr.net/", "https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

self.addEventListener("install", (e) => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener("activate", (e) => {
    e.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (e) => {
    const req = e.request;
    if (req.method !== "GET") return;
    const url = req.url;

    if (url.startsWith(self.location.origin)) {
        e.respondWith(
            fetch(req)
                .then((res) => {
                    if (res.ok) {
                        const copia = res.clone();
                        caches.open(CACHE).then((c) => c.put(req, copia));
                    }
                    return res;
                })
                .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("./index.html")))
        );
        return;
    }

    if (CDN_CACHEAVEL.some((base) => url.startsWith(base))) {
        e.respondWith(
            caches.match(req).then(
                (r) =>
                    r ||
                    fetch(req).then((res) => {
                        if (res.ok || res.type === "opaque") {
                            const copia = res.clone();
                            caches.open(CACHE).then((c) => c.put(req, copia));
                        }
                        return res;
                    })
            )
        );
    }
    // Demais domínios (API, mapas): segue direto para a rede
});

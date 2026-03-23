const CACHE = "living-notebook-v2";
const ASSETS = ["/", "/index.html", "/manifest.json"];

// External API domains that must NEVER be served from cache
const API_DOMAINS = [
  "generativelanguage.googleapis.com",  // Gemini AI
  "api.jsonbin.io",                      // JSONBin sync
  "fonts.googleapis.com",                // Google Fonts CSS
  "fonts.gstatic.com"                    // Google Fonts files
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const url = e.request.url;

  // Let all external API / font calls go straight to network — never cache
  if (API_DOMAINS.some(d => url.includes(d))) return;

  // For app shell files: network-first, fall back to cache (enables offline)
  e.respondWith(
    fetch(e.request)
      .then(res => {
        // Cache successful app-shell responses
        if (res.ok && ASSETS.some(a => url.endsWith(a) || url.endsWith("/"))) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

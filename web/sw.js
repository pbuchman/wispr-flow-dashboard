// The server embeds a new cache name whenever a static asset changes.
const prefix = "wispr-dashboard-";
const cacheName = prefix + "__REVISION__";
const shell = __SHELL__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(shell)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys
        .filter((key) => key.startsWith(prefix) && key !== cacheName)
        .map((key) => caches.delete(key))),
    ),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.search || !shell.includes(url.pathname)) return;

  event.respondWith(loadStatic(request));
});

async function loadStatic(request) {
  let response;
  try {
    response = await fetch(request, { signal: AbortSignal.timeout(5000) });
    if (response.status < 500) return response;
  } catch {
    // The Mac may be asleep or unreachable over the tailnet.
  }
  const cache = await caches.open(cacheName);
  return (await cache.match(request)) || response || Response.error();
}

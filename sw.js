const V = 'mb-v23';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// m/*.bin and icons never change under the same name -> cache first.
// the page itself and the manifest change on every rebuild -> network first,
// so a new version reaches the phone; the cache is only the offline fallback.
function immutable(p) {
  return p.includes('/m/') || /icon-\d+(-maskable)?\.png$/.test(p);
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;

  if (immutable(u.pathname)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(V).then(c => c.put(r, copy)).catch(() => {});
      }
      return res;
    })));
    return;
  }

  e.respondWith(
    fetch(r).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(V).then(c => c.put(r, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(r).then(hit => hit || caches.match('./index.html')))
  );
});

const C = 'lost-property-0db33379', KEEP = /\.(glb|jpg|png|webp|woff2|mp3)$|\/voice\/|\/three\/.*\.js$/;
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('lost-property-') && n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(registration.scope).pathname) || !KEEP.test(u.pathname)) return;
  e.respondWith(caches.open(C).then(async c => { const h = await c.match(u.pathname); if (h) return h; const r = await fetch(e.request); if (r.status === 200) c.put(u.pathname, r.clone()).catch(() => {}); return r })) });

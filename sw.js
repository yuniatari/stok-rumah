// Menyimpan seluruh aplikasi di HP supaya bisa dibuka tanpa internet.
const CACHE = 'stok-rumah-v3';
const FILES = ['./', './index.html', './manifest.webmanifest', './sw.js', './icon-180.png', './icon-192.png', './icon-512.png'];

// Salinan bersih (tanpa tanda "redirect") supaya Safari mau memakainya.
async function clean(res) {
  if (!res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Satu per satu: kalau satu file gagal, yang lain tetap tersimpan.
    await Promise.all(FILES.map(async f => {
      try { const r = await fetch(f, { cache: 'reload' }); if (r.ok) await c.put(f, await clean(r)); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      // Halaman utama: pakai salinan di HP dulu, perbarui diam-diam kalau ada internet.
      const hit = (await c.match('./index.html')) || (await c.match('./'));
      const net = fetch(req).then(async r => { if (r.ok) await c.put('./index.html', await clean(r.clone())); return r; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || new Response('Stok Rumah belum tersimpan di HP. Buka sekali saat ada internet.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { const r = await fetch(req); if (r.ok) await c.put(req, await clean(r.clone())); return r; }
    catch (err) { return new Response('', { status: 504 }); }
  })());
});

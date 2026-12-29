// Gerado por tools/build-site.js - nao editar a mao. Lost Relics offline.
const CACHE = 'lostrelics-lite-0d0c266e72';
const FILES = ["./","index.html","manifest.json"];
self.addEventListener('install', (e) => {
  // 28/11: baixa tudo conferindo com o servidor; se faltar um arquivo, a versão anterior continua valendo
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(FILES.map((u) => c.add(new Request(u, { cache: 'no-cache' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('lostrelics-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // anúncios e o resto passam direto
  if (u.pathname.includes('/assets/abertura/') || u.pathname.includes('/assets/cenas/')) return; // vídeo vem direto da rede, sem pesar o cache
  if (r.mode === 'navigate') { // ao abrir vem a versão nova e grava no cache; sem rede, com erro ou após 3,5 s cai na cópia guardada.
    e.respondWith(caches.open(CACHE).then((c) => c.match('index.html').then((hit) => {
      const net = fetch(r.url, { cache: 'no-cache' }).then((resp) => {
        if (resp.ok && !resp.redirected) { c.put('index.html', resp.clone()); return resp; }
        return hit || resp;
      }, () => hit);
      if (!hit) return net;
      return Promise.race([
        net,
        new Promise((ok) => setTimeout(() => ok(hit), 3500)),
      ]);
    })));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((resp) => { if (resp.ok) { const cp = resp.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return resp; })));
});

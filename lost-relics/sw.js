// Gerado por tools/build-site.js - nao editar a mao. Lost Relics offline.
const CACHE = 'lostrelics-lite-bba0a544c8';
const FILES = ["./","ads.js?v=7f0d4c76","art-data.js?v=e1645c0d","art.js?v=df4a4945","assets/fonts/anton-400.woff2","assets/fonts/comico-400.woff2","assets/fonts/switzer-400.woff2","assets/fonts/switzer-600.woff2","assets/fonts/switzer-700.woff2","assets/fonts/uncial-latin-ext.woff2","assets/fonts/uncial-latin.woff2","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","assets/logo.png","colheita-data.js?v=21cc4c6e","colheita-engine.js?v=9390b26a","energia-infinita.js?v=530e76f4","engine.js?v=cd76db4e","especiais-fx.js?v=f88782b6","f1-cadeado.js?v=91c12b60","f1-uma.css?v=124d4b5d","f1-uma.js?v=c38113d3","fonts.css?v=bb055f8e","fundo-vivo.js?v=5b084ffa","game.js?v=0609769e","gems3d.js?v=392c3408","home.css?v=289fbb8c","home.js?v=c800fb70","i18n.js?v=f4d887f1","impacto89.js?v=f1b2964f","index.html","levels.js?v=fae5980e","loja.css?v=02080f5f","loja.js?v=09a9b750","manifest.json","mapa-mundo.css?v=7ae5444d","mapa-mundo.js?v=4a79dce8","mapa-tela.js?v=c97e631f","missions.js?v=cc942f36","pay-web.js?v=d694c84b","portable-save.js?v=737c6aab","queda.js?v=d31be3a0","ranking.css?v=32578479","ranking.js?v=3a716853","records.js?v=e8227aea","restaurar-data.js?v=6c74ef4d","restaurar.css?v=c474188c","restaurar.js?v=6da88b03","retention.js?v=1339e415","santuario-data.js?v=79d47cc6","santuario-engine.js?v=3f4a8051","santuario-onca.js?v=cbeafc76","santuario-passada.js?v=418f58a0","santuario-rig.js?v=50649b7b","santuario-ui.js?v=66e059c7","santuario.css?v=6dc97410","share-card.js?v=29cb2567","sound.js?v=78f90be6","storage.js?v=4ad31ab5","style.css?v=b8d0860c","telemetry.js?v=a0e69ba1","temple-ui.js?v=36e67ab6","temple.css?v=f11aab4a","textures.js?v=8d50ccfa","ticket-aventura.css?v=1e4ca2d8","ticket-aventura.js?v=8030d932","trilha.js?v=f25318aa","ui-art.js?v=b066a145","v1v2.css?v=aa4ccce9","v3-colecao.js?v=a5542166","v3-corrida.js?v=f59f82b2","v3-eventos.js?v=e4b4d450","v3-vitoria.js?v=3ab93601","v3.css?v=2414d1ac"];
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
  if (r.mode === 'navigate') { // 28/11: ao abrir já vem a versão nova; sem rede, com erro ou após 3,5 s abre a cópia guardada. Sem recarregar a página.
    e.respondWith(caches.open(CACHE).then((c) => c.match('index.html')).then((hit) => {
      const net = fetch(r.url, { cache: 'no-cache' });
      if (!hit) return net;
      return Promise.race([
        net.then((resp) => (resp.ok && !resp.redirected ? resp : hit), () => hit),
        new Promise((ok) => setTimeout(() => ok(hit), 3500)),
      ]);
    }));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((resp) => { if (resp.ok) { const cp = resp.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return resp; })));
});

// Gerado por tools/build-site.js - nao editar a mao. Lost Relics offline.
const CACHE = 'lostrelics-lite-20cb1a9780';
const FILES = ["./","ads.js?v=7f0d4c76","art-data.js?v=aedb82ad","art.js?v=301d7fbe","assets/fonts/anton-400.woff2","assets/fonts/baloo2-devanagari.woff2","assets/fonts/baloo2-latin-ext.woff2","assets/fonts/baloo2-latin.woff2","assets/fonts/comico-400.woff2","assets/fonts/switzer-400.woff2","assets/fonts/switzer-600.woff2","assets/fonts/switzer-700.woff2","assets/fonts/uncial-latin-ext.woff2","assets/fonts/uncial-latin.woff2","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","assets/logo.png","bau-area-v2.css?v=3afafe4b","bau-area-v2.js?v=731b2eb2","colheita-data.js?v=21cc4c6e","colheita-engine.js?v=d144e2d9","energia-infinita.js?v=530e76f4","engine.js?v=b8d9aa73","especiais-fx.js?v=316f94b8","f1-cadeado.js?v=91c12b60","f1-uma.css?v=124d4b5d","f1-uma.js?v=ac6210bc","fonts.css?v=7b489cc4","fundo-vivo.js?v=8522be45","game.js?v=d136711a","gems3d.js?v=392c3408","guilda.css?v=a1cf296f","guilda.js?v=f4846197","home.css?v=2632a0b5","home.js?v=9a83036e","i18n.js?v=8cd24c99","impacto89.js?v=1d066eeb","index.html","levels.js?v=bd08209b","loja.css?v=02080f5f","loja.js?v=45942773","manifest.json","mapa-mundo.css?v=7fa70626","mapa-mundo.js?v=10c03492","mapa-tela.js?v=1fa35191","missions.js?v=cc942f36","onca-hud.css?v=5c65631c","onca-hud.js?v=17d9c49f","pay-web.js?v=d694c84b","portable-save.js?v=737c6aab","queda.js?v=a0a1a773","ranking.css?v=7c8ae3b6","ranking.js?v=3a716853","records.js?v=46e7c25b","resgate-balam.css?v=daffc5dc","resgate-balam.js?v=66ad70b3","restaurar-data.js?v=6c74ef4d","restaurar.css?v=9f08880d","restaurar.js?v=134297be","retention.js?v=1339e415","santuario-data.js?v=79d47cc6","santuario-engine.js?v=3f4a8051","santuario-onca.js?v=cbeafc76","santuario-passada.js?v=418f58a0","santuario-rig.js?v=50649b7b","santuario-ui.js?v=66e059c7","santuario.css?v=6dc97410","share-card.js?v=29cb2567","sound.js?v=c6731a8e","storage.js?v=4ad31ab5","style.css?v=b8d0860c","telemetry.js?v=a0e69ba1","temple-ui.js?v=36e67ab6","temple.css?v=f11aab4a","textures.js?v=8d50ccfa","ticket-aventura.css?v=1e4ca2d8","ticket-aventura.js?v=8030d932","transicao-area.css?v=ee64cc91","transicao-area.js?v=f82874ca","trilha.js?v=f25318aa","ui-art.js?v=b066a145","v1v2.css?v=aa4ccce9","v3-colecao.js?v=e3752071","v3-corrida.js?v=f59f82b2","v3-eventos.js?v=4079f2cc","v3-vitoria.js?v=9b12ec17","v3.css?v=80ee7f41","vitoria-v4.css?v=a8ad5d71","vitoria-v4.js?v=b1f489e8"];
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

// Gerado por tools/build-site.js - nao editar a mao. Lost Relics offline.
const CACHE = 'lostrelics-39764f0abb';
const FILES = ["./","ads.js?v=796b33cd","art-data.js?v=3c12fa20","art.js?v=46577cbc","assets/diaria/bau-dia7.webp","assets/diaria/moldura.webp","assets/diaria/selo-resgatado.webp","assets/diaria/slot-ativo.webp","assets/diaria/slot-dia7.webp","assets/diaria/slot-normal.webp","assets/fonts/anton-400.woff2","assets/fonts/comico-400.woff2","assets/fonts/switzer-400.woff2","assets/fonts/switzer-600.woff2","assets/fonts/switzer-700.woff2","assets/fonts/uncial-latin-ext.woff2","assets/fonts/uncial-latin.woff2","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","assets/logo.png","assets/mapa/botoes-v2/atual.png","assets/mapa/botoes-v2/bloqueada.png","assets/mapa/botoes-v2/dificil.png","assets/mapa/botoes-v2/normal.png","assets/moedas/diamante-azul.webp","assets/palavras/en/p1.webp","assets/palavras/en/p2.webp","assets/palavras/en/p3.webp","assets/palavras/en/rush.webp","assets/skins-lr/floresta-casa.webp","assets/skins-lr/floresta-moldura.webp","assets/skins-lr/mini-floresta.webp","assets/skins-lr/mini-padrao.webp","assets/skins-lr/solar/amethyst.webp","assets/skins-lr/solar/diamond.webp","assets/skins-lr/solar/emerald.webp","assets/skins-lr/solar/ruby.webp","assets/skins-lr/solar/sapphire.webp","assets/skins-lr/solar/topaz.webp","assets/tutorial/p01.webp","assets/tutorial/p02.webp","assets/tutorial/p03.webp","assets/tutorial/p04.webp","assets/tutorial/p05.webp","assets/tutorial/p06.webp","assets/tutorial/p07.webp","assets/tutorial/p08.webp","assets/tutorial/p09.webp","assets/tutorial/p10.webp","assets/tutorial/p11.webp","assets/tutorial/p12.webp","assets/tutorial/p13.webp","assets/tutorial/p14.webp","assets/tutorial/p15.webp","assets/tutorial/p16.webp","assets/ui/shop-merchant-v1.webp","assets/ui-lr/aro.webp","assets/ui-lr/btn-fechar.webp","assets/ui-lr/btn-voltar.webp","assets/ui-lr/cadeado.webp","assets/ui-lr/diamante.webp","assets/ui-lr/dr-bau-grande.webp","assets/ui-lr/dr-fundo.webp","assets/ui-lr/dr-onca-guia.webp","assets/ui-lr/dr-pedra-hoje.webp","assets/ui-lr/dr-pedra.webp","assets/ui-lr/dz-bau-aberto.webp","assets/ui-lr/dz-bau.webp","assets/ui-lr/dz-bussola.webp","assets/ui-lr/dz-conta-acesa.webp","assets/ui-lr/dz-conta.webp","assets/ui-lr/dz-faixa-chefes.webp","assets/ui-lr/dz-faixa-diaria.webp","assets/ui-lr/dz-faixa-expedicao.webp","assets/ui-lr/dz-faixa-maldicao.webp","assets/ui-lr/dz-selo.webp","assets/ui-lr/dz-tabua-rara.webp","assets/ui-lr/dz-tabua.webp","assets/ui-lr/medalha-bronze.webp","assets/ui-lr/medalha-ouro.webp","assets/ui-lr/medalha-pedra.webp","assets/ui-lr/medalha-prata.webp","assets/ui-lr/moeda.webp","assets/ui-lr/onca-apontando.webp","assets/ui-lr/onca-bau.webp","assets/ui-lr/onca-comemorando.webp","assets/ui-lr/onca-incentivo.webp","assets/ui-lr/onca-missoes.webp","assets/ui-lr/placa-bronze.webp","assets/ui-lr/placa-ouro.webp","assets/ui-lr/placa-pedra.webp","assets/ui-lr/placa-prata.webp","assets/ui-lr/placa-titulo.webp","engine.js?v=6b030bce","fonts.css?v=a99eca64","game.js?v=688c15af","gems3d.js?v=0505a951","i18n.js?v=f5a996db","index.html","levels.js?v=265ef53a","manifest.json","missions.js?v=fde18707","pay-web.js?v=9ac55fd0","portable-save.js?v=e1fc8666","records.js?v=57bb1e59","retention.js?v=85dd3326","share-card.js?v=d8d98497","sound.js?v=56559168","storage.js?v=797e343a","style.css?v=f45af804","telemetry.js?v=a729ff5c","textures.js?v=b46ed567","ui-art.js?v=f6e2bcd0"];
self.addEventListener('install', (e) => {
  // 28/11: baixa tudo conferindo com o servidor; se faltar um arquivo, a versão anterior continua valendo
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((u) => c.add(new Request(u, { cache: 'no-cache' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('lostrelics-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // anúncios e o resto passam direto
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

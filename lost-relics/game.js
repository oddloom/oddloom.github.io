// Lost Relics — tela, animação, toque, efeitos, mapa e janelas.
// As regras ficam no engine.js; aqui só se mostra o que ele decide.
(function () {
  'use strict';
  const T = (k, v) => I18N.t(k, v);
  const $ = (id) => document.getElementById(id);
  const track = (name, params) => { if (window.Telemetry) Telemetry.event(name, params || {}); };
  const canvas = $('stage'), ctx = canvas.getContext('2d');
  const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- progresso salvo no aparelho ----------
  const SAVE_KEY = 'lostrelics.save.v1';
  let save = { unlocked: 1, stars: {}, best: {}, wins: 0 };
  try { const s = JSON.parse(LRStorage.getItem(SAVE_KEY)); if (s && s.unlocked) save = Object.assign(save, s); } catch (e) {}
  save.coins = save.coins == null ? 300 : save.coins;
  save.items = Object.assign({ moves: 0, dyn: 0, seal: 0, orb: 0, hammer: 0 }, save.items); // martelo libera na fase 3 (com x3 grátis)
  // 18/10: entrou a Onça normal como fase 9; o progresso que era da fase 9 em diante passa a ser da fase seguinte (uma vez só, e já grava)
  if (!save.v2) {
    const sh = (o) => { const n = {}; for (const k in (o || {})) n[+k >= 9 ? +k + 1 : k] = o[k]; return n; };
    save.stars = sh(save.stars); save.best = sh(save.best);
    if (save.unlocked >= 9) save.unlocked++;
    if (save.fogShown != null && save.fogShown >= 8) save.fogShown++;
    save.v2 = 1;
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  // 18/10: entrou o Mundo 1 = Amazônia (15 fases novas na frente); todo progresso anda +15 (uma vez só, e já grava).
  // Quem nunca jogou (fase 1 aberta, sem estrela) começa na Amazônia.
  if (!save.v3) {
    const played = save.unlocked > 1 || Object.keys(save.stars || {}).length > 0;
    if (played) {
      const sh = (o) => { const n = {}; for (const k in (o || {})) n[+k + 15] = o[k]; return n; };
      save.stars = sh(save.stars); save.best = sh(save.best);
      save.unlocked += 15;
      if (save.fogShown != null) save.fogShown += 15;
      if (save.orbAt != null) save.orbAt += 15;
    }
    save.v3 = 1;
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  // 18/10: Amazônia ganhou 6 fases (a antiga 15, chefe final, virou a 21) e o Egito 14 (o chefe final antigo, 66, virou a 86):
  // o progresso anda +6 a partir da 15 e +20 a partir da 66 (uma vez só, e já grava)
  if (!save.v4) {
    const mv = (k) => (k >= 66 ? k + 20 : k >= 15 ? k + 6 : k);
    const sh = (o) => { const n = {}; for (const k in (o || {})) n[mv(+k)] = o[k]; return n; };
    save.stars = sh(save.stars); save.best = sh(save.best);
    save.unlocked = mv(save.unlocked);
    if (save.fogShown != null) save.fogShown = mv(save.fogShown + 1) - 1;
    if (save.orbAt != null) save.orbAt = mv(save.orbAt + 1) - 1;
    save.v4 = 1;
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  // skins compradas no Códice (16/10): owned = ids comprados; skins = a que está em uso em cada aba (null = a de fábrica)
  save.owned = save.owned || [];
  // quando este jogador começou (para não mostrar anúncio de tela cheia no 1º dia). 0 = já jogava antes
  if (save.adSince == null) save.adSince = save.unlocked > 1 || save.wins ? 0 : Date.now();
  // v29: marca uma única vez quem já tinha comprado antes de existir "remover anúncios" (continua sem tela cheia)
  if (!save.adsRule) { save.adsLegacy = LR.legacyBuyer(save); save.adsRule = 2; }
  save.diamonds = Math.max(0, Math.floor(+save.diamonds || 0));
  save.skins = Object.assign({ gem: null, word: null, trail: null, board: null }, save.skins);
  // O modo normal abre a jornada; vencer uma fase libera a versão difícil competitiva dela.
  save.hardBest = save.hardBest || {};
  save.hardWeekly = save.hardWeekly || { week: '', scores: {} };
  // Trilha do Explorador (16/10, adaptado do "win streak" do Candy): vitórias seguidas (0-3) viram vantagem grátis na fase seguinte
  save.streak = save.streak || 0;
  // link de teste (tools/montar-link.js): todas as fases abertas, pra testar qualquer uma em qualquer aparelho
  if (window.LR_TESTE) save.unlocked = Math.max(save.unlocked, LEVELS.length);
  // moedas da fase = pontos / 100 (+10 por estrela na vitória)
  const coinsOf = (score) => Math.floor(score / 100);
  // art = ícone pintado (loja do Códice); icon = vetor de reserva
  const COIN_IMG = 'assets/ui-lr/moeda.webp', DIAMOND_IMG = 'assets/ui-lr/diamante.webp';
  const SHOP = [
    { id: 'moves', price: 150, icon: 'hourglass', art: 'ixmoves' },
    { id: 'dyn', price: 200, icon: 'dynamite', art: 'ixarrow' },
    { id: 'seal', price: 250, icon: 'barrel', art: 'ixseal' },
    { id: 'hammer', price: 250, icon: 'hammer', art: 'hham' },
    { id: 'orb', price: 400, icon: 'idol', art: 'ixorb' },
  ];
  // 05/12 (Moa): combos pagos só com moedas do jogo; 'was' = soma dos itens avulsos
  const SHOP_KITS = [{ id: 'trilha', price: 300, items: ['moves', 'dyn'] }, { id: 'templo', price: 750, items: ['seal', 'hammer', 'orb'] }];
  const itemImg = (it, size) => ART.nodeImg(it.art) || ART.icon(it.icon, size);
  // aplica as skins em uso (joia e rastro trocam a arte no art.js; palavra troca as imagens do anúncio e dos elogios)
  const FILE_GEM_SKINS = ['solar', 'ticket1', 'ticket2', 'resgate']; // ticket1/2: só saem no Ticket Aventura
  // tabuleiro de floresta: moldura em 9 fatias + uma pedra por casa. 'in' = borda interna da moldura na imagem
  const FOREST = { in: [177,182,540,540], frame: null, tile: null, wait: null };
  function loadForest() {
    if (!FOREST.wait) FOREST.wait = Promise.all([['frame', 'floresta-moldura'], ['tile', 'floresta-casa']].map(([k, f]) => new Promise((ok) => {
      const im = new Image(); im.onload = () => { FOREST[k] = im; ok(true); }; im.onerror = () => ok(false); im.src = 'assets/skins-lr/' + f + '.webp';
    }))).then((r) => { const all = r.every(Boolean); if (!all) FOREST.wait = null; return all; });
    return FOREST.wait;
  }
  // espera só o que está equipado (se um arquivo falhar, o visual padrão continua valendo)
  const skinsReady = () => Promise.all([FILE_GEM_SKINS.includes(save.skins.gem) ? ART.loadSkinGems(save.skins.gem) : null, save.skins.board === 'forest' ? loadForest() : null]);
  const applySkins = () => {
    ART.setSkins({ gem: save.skins.gem, fx: save.skins.trail });
    skinsReady().then(() => { if (state && scene === 'play') buildBoardLayer(); });
  };
  const wordImg = (k) => (save.skins.word === 'rare' && ART.nodeImg('wr_' + k)) || ART.nodeImg(k);
  // palavras pintadas por idioma, em arquivos separados (assets/palavras/<idioma>/): só baixa/decodifica o idioma em uso.
  // Português segue no pacote de arte. Se a imagem não carregar, fica o texto de sempre.
  const WORD_LANGS = { en: ['p1', 'p2', 'p3', 'rush'] }, wordFiles = {};
  function loadWords() {
    const lang = I18N.lang === 'pt' ? 'pt' : 'en';
    (WORD_LANGS[lang] || []).forEach((k) => {
      const id = lang + '/' + k;
      if (id in wordFiles) return;
      wordFiles[id] = null;
      const im = new Image();
      im.onload = () => { wordFiles[id] = im.src; };
      im.onerror = () => { delete wordFiles[id]; };
      im.src = 'assets/palavras/' + id + '.webp';
    });
  }
  function paintedWord(k) {
    if (I18N.lang === 'pt') return k === 'rush' ? ART.nodeImg('rush') : wordImg(k);
    const useEnglishArt = /^p[123]$/.test(k) || (k === 'rush' && I18N.lang === 'hi');
    const lang = useEnglishArt ? 'en' : I18N.lang;
    return wordFiles[lang + '/' + k] || null;
  }
  const keepSave = () => { try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };
  const persist = () => { save.savedAt = Date.now(); try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} if (typeof cloudPush === 'function') cloudPush(); };
  const hardWeeklyScores = () => {
    const week = Records.week();
    if (save.hardWeekly.week !== week) save.hardWeekly = { week, scores: {} };
    return save.hardWeekly.scores;
  };
  const cloneLevel = (L) => Object.assign({}, L, {
    goals: L.goals.map((g) => Object.assign({}, g)), layout: L.layout.slice(), stars: L.stars.slice(),
  });
  function normalLevel(base) {
    const L = cloneLevel(base);
    L.normal = true;
    if (L.puzzle) return L; // quebra-cabeça: as jogadas e a meta foram medidas pra esse tabuleiro, não facilita
    L.moves = Math.max(base.moves + 4, Math.ceil(base.moves * 1.25));
    L.weak = false;
    if (L.bossHp) L.bossHp = Math.max(2, Math.ceil(L.bossHp * 0.75));
    if (L.scarabHp) L.scarabHp = Math.max(1, Math.ceil(L.scarabHp * 0.75));
    if (L.bombTimer) L.bombTimer += 3;
    if (L.bombSpawn) L.bombSpawn *= 0.6;
    if (L.clockSpawn) L.clockSpawn *= 1.5;
    L.goals.forEach((g) => {
      if (g.target && ['score', 'collect', 'rock', 'vine', 'make'].includes(g.type)) g.target = Math.max(1, Math.ceil(g.target * 0.82));
    });
    L.stars = L.stars.map((n) => Math.max(1, Math.round(n * 0.82)));
    return L;
  }
  function hardSeed(week, levelId) {
    let h = 2166136261;
    const key = 'lost-relics:level:' + week + ':' + levelId;
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function levelMode(id, hard) {
    const base = LEVELS[id - 1];
    if (!hard) return normalLevel(base);
    const L = cloneLevel(base), week = Records.week();
    L.hard = true; L.week = week; L.seed = hardSeed(week, id);
    L.noSquare = true; // o servidor refaz a partida com o motor antigo: sem 2x2 no Difícil até o Worker ganhar o novo
    return L;
  }

  // ---------- tempo do jogo: animações e agendamentos ----------
  const tweens = [], timers = [];
  let now = 0;
  const EASE = {
    lin: (p) => p, out: (p) => 1 - (1 - p) * (1 - p), in: (p) => p * p,
    inout: (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2),
    back: (p) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
    fall: (p) => 0.65 * p + 0.35 * p * p,
  };
  function anim(dur, fn, ease, delay) {
    return new Promise((res) => tweens.push({ t: -(delay || 0), dur: Math.max(0.0001, dur), fn, ease: EASE[ease || 'out'], res }));
  }
  function tween(o, to, dur, ease, delay) {
    let from = null;
    return anim(dur, (e) => {
      if (!from) { from = {}; for (const k in to) from[k] = o[k]; }
      for (const k in to) o[k] = from[k] + (to[k] - from[k]) * e;
    }, ease, delay);
  }
  const wait = (s) => anim(s, () => {}, 'lin');
  const later = (s, fn) => timers.push({ t: s, fn });
  function stepTime(dt) {
    now += dt;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      if (tw.t < 0) continue;
      const p = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.ease(p), p);
      if (p >= 1) { tweens.splice(i, 1); tw.res(); }
    }
    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); }
    }
  }

  // ---------- tela e tamanho ----------
  let W = 0, H = 0, dpr = 1, cs = 48, ox = 0, oy = 0, S = 96, backdrop = null;
  // 29/10: no app Android (Redmi) ficou lento; lá a tela desenha no máx. 2x, sem desfoque de fundo e com menos partículas
  const APP = /^android/.test(window.LR_BUILD || '');
  if (APP) document.documentElement.classList.add('app-android');
  // 29/10: gráficos Completo/Leve. 'auto' começa Completo e mede os primeiros 8 s jogando: abaixo de 56 FPS passa pro
  // Leve e guarda (mede uma vez só). Aparelho com até 2 GB já começa Leve. O jogador pode fixar no menu de pausa.
  const GFX_KEY = 'lr.gfx', GFX_AUTO_KEY = 'lr.gfxAuto';
  const lsGet = (k) => { try { return LRStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { LRStorage.setItem(k, v); } catch (e) {} };
  let gfxPref = lsGet(GFX_KEY) || 'auto', gfxAuto = lsGet(GFX_AUTO_KEY) || (navigator.deviceMemory && navigator.deviceMemory <= 2 ? 'lite' : '');
  let LITE = false;
  function applyGfx() { LITE = gfxPref === 'lite' || (gfxPref === 'auto' && gfxAuto === 'lite'); document.documentElement.classList.toggle('gfx-lite', LITE); }
  applyGfx();
  const gfxProbe = { t: 0, n: 0 };
  function probeGfx(dt) {
    if (gfxAuto || scene !== 'play' || modalOpen() || document.hidden) return;
    gfxProbe.t += dt; gfxProbe.n++;
    if (gfxProbe.t < 8) return;
    gfxAuto = gfxProbe.n / gfxProbe.t < 56 ? 'lite' : 'full';
    lsSet(GFX_AUTO_KEY, gfxAuto); applyGfx();
  }

  // ---------- energia + baú do explorador (30/10, só no app) ----------
  // 5 energias; a fase normal da 11 em diante cobra 1 ao começar e devolve se vencer (perder ou desistir gasta).
  // Volta 1 a cada 30 min. Sem energia: anúncio premiado (+1), 60 moedas (+1) ou esperar. Fases 1-10,
  // Difícil e Desafio semanal não gastam. Baú a cada 12 h: moedas que crescem com dias seguidos + energia extra
  // (pode passar de 5). Notificações locais avisam baú pronto e energia cheia (plugin LocalNotifications, se existir).
  // No site fica desligado; pra testar no navegador: ?energia=1
  const ENERGY_ON = APP || /[?&]energia=1\b/.test(location.search);
  // O relógio e a mesclagem do servidor ainda não foram implantados. Não oferecer nem consumir o bônus até então.
  const INFINITE_ON = false;
  const E_MAX = 5, E_REGEN = 30 * 60e3, E_FREE_UNTIL = 10, E_COINS = 60, E_COINS_DAY = 5, CHEST_EVERY = 12 * 3600e3;
  const maxEnergy = () => E_MAX + ((window.LRTemple && LRTemple.bonuses().energyMax) || 0);
  save.energy = save.energy || { n: E_MAX, t: Date.now() };
  save.chest = save.chest || { next: 0, streak: 0, day: '' };
  save.dailyReward = save.dailyReward || { day: 0, last: 0, streak: 0 };
  let runCharged = false, runChargedFrom = E_MAX;
  const energiaInfinita = LREnergiaInfinita.criar({
    monotonic: () => performance.now(), parede: () => Date.now(),
    buscar: async () => {
      const r = await fetch((window.LR_RECORDS_API || '') + '/energia/hora', { cache: 'no-store' });
      if (!r.ok) throw new Error('hora indisponível');
      return (await r.json()).now;
    },
  });
  let energiaSync = null;
  function sincronizarEnergia() {
    if (energiaSync) return energiaSync;
    energiaSync = energiaInfinita.sincronizar().then((ok) => {
      let mudou = ok && energiaInfinita.ativarPendentes(save);
      if (ok && save.energiaInfinitaAte && energiaInfinita.restante(save) === 0) { save.energiaInfinitaAte = 0; mudou = true; }
      if (mudou) persist();
      paintEnergy();
      return ok;
    }).finally(() => { energiaSync = null; });
    return energiaSync;
  }
  function premioEnergia(id, minutos) {
    if (!ENERGY_ON || !INFINITE_ON || !energiaInfinita.registrar(save, id, minutos)) return;
    if (energiaInfinita.ativarPendentes(save)) paintEnergy();
    persist();
    sincronizarEnergia();
  }
  function energyNow() {
    const e = save.energy, now = Date.now(), cap = maxEnergy();
    if (e.t > now) e.t = now; // relógio voltou: não dá energia de graça nem trava
    if (e.n >= cap) { e.t = now; return e.n; }
    const k = Math.floor((now - e.t) / E_REGEN);
    if (k > 0) { e.n = Math.min(cap, e.n + k); e.t = e.n >= cap ? now : e.t + k * E_REGEN; }
    return e.n;
  }
  const energyNextIn = () => (energyNow() >= maxEnergy() ? 0 : Math.max(0, E_REGEN - (Date.now() - save.energy.t)));
  const energyFullAt = () => (energyNow() >= maxEnergy() ? 0 : save.energy.t + (maxEnergy() - save.energy.n) * E_REGEN);
  const energyCost = (id, hard) => ENERGY_ON && Number.isInteger(id) && id > E_FREE_UNTIL && !hard && !window.LR_TESTE;
  const clock = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  function addEnergy(k) { energyNow(); save.energy.n += k; persist(); paintEnergy(); scheduleNotes(); }
  // cobra 1 energia (se a fase cobra) e segue com go(cobrou?); sem energia abre a janela de energia
  function payEnergy(id, hard, go, back) {
    if (!energyCost(id, hard)) return go(false);
    const infinito = INFINITE_ON ? energiaInfinita.restante(save) : 0;
    if (infinito > 0) return go(false);
    const energiaPendente = Object.values(save.energiaInfinitaEventos || {}).some((e) => e && !e.ate);
    if (infinito === null && ((+save.energiaInfinitaAte || 0) > 0 || energiaPendente)) {
      sincronizarEnergia();
      showPraise(T('energy.sync'), 'info');
      return;
    }
    if (energyNow() < 1) return openEnergy(() => payEnergy(id, hard, go, back), back);
    runChargedFrom = save.energy.n; save.energy.n--; persist(); paintEnergy(); scheduleNotes();
    go(true);
  }
  function refundEnergy() {
    if (!runCharged) return;
    runCharged = false; energyNow();
    if (save.energy.n < Math.max(maxEnergy(), runChargedFrom)) save.energy.n++;
    persist(); scheduleNotes();
  }
  // ---------- compras com dinheiro real (03/11, só no app, pela Play) ----------
  // O preço vem sempre da loja. Sem produto criado no Console ou fora do app, nenhum botão aparece.
  // Ordem segura: entrega, grava e só então consome. Se o app fechar no meio, iapRecover entrega ao abrir de novo.
  const IAP_DIAMONDS_ENABLED = true; // ligada em 29/11 a pedido do Moa. Sem PLAY_SERVICE_ACCOUNT no Worker a compra é entregue sem conferência no servidor
  const IAP_ENERGY = { energy_5: 5, energy_15: 15 }, IAP_DIAMONDS = { diamonds_50: 50, diamonds_120: 120, diamonds_300: 300 }, IAP_COINS = { coins_4000: 4000 }, IAP_SKINS = {
    skin_temple: { id: 'gem.temple', slot: 'gem', value: 'temple' },
    skin_gold: { id: 'gem.gold', slot: 'gem', value: 'gold' },
    skin_word_rare: { id: 'word.rare', slot: 'word', value: 'rare' },
  };
  const IAP_NO_ADS = 'remove_ads';
  const IapPlugin = () => (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.NativePurchases) || null;
  let iapProducts = {};
  const iapPrice = (sku) => (iapProducts[sku] && iapProducts[sku].priceString) || '';
  // chave curta do comprovante inteiro. 'antiga' = formato usado até a versão 22 (começo do comprovante)
  const iapKey = (token) => {
    let a = 2166136261, b = 5381;
    for (const ch of String(token)) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
    return 'h' + (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
  };
  const iapSeen = (token) => !!(save.iapDone && (save.iapDone[iapKey(token)] || save.iapDone[String(token).slice(0, 32)]));
  // "remover anúncios" não se consome: restaurar entrega de novo; comprovante estornado (0) não volta
  function grantNoAds(token) {
    if (!token) return false;
    const k = iapKey(token);
    if (save.noAds && save.noAds[k] != null) return false;
    save.noAds = Object.assign({}, save.noAds, { [k]: 1 });
    save.iapDone = Object.assign({}, save.iapDone, { [k]: 'noads' });
    persist(); cloudPush(true);
    track('noads_buy', { via: 'iap', result: IAP_NO_ADS });
    return true;
  }
  async function iapCheckRevoked() {
    const keys = Object.keys(save.noAds || {}).filter((k) => save.noAds[k] === 1);
    if (!keys.length || !window.LR_RECORDS_API) return;
    try {
      const r = await fetch(window.LR_RECORDS_API + '/iap/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys }) });
      if (!r.ok) return;
      const revoked = (await r.json()).revoked || [];
      if (!revoked.length) return;
      revoked.forEach((k) => { if (save.noAds[k] === 1) save.noAds[k] = 0; });
      persist();
    } catch (e) {}
  }
  async function iapRestore() {
    const pl = IapPlugin();
    if (!pl) return;
    try { if (pl.restorePurchases) await pl.restorePurchases(); } catch (e) {}
    try { await iapRecover(pl); await iapCheckRevoked(); showPraise(T(LR.hasNoAds(save) ? 'noads.restored' : 'noads.nothing'), 'info'); }
    catch (e) { showPraise(T('iap.later'), 'info'); }
  }
  function iapGrant(sku, token) {
    if (sku === IAP_NO_ADS) return grantNoAds(token);
    if (!token || iapSeen(token)) return false; // sem comprovante não entrega; a mesma compra nunca entrega duas vezes
    save.iapDone = save.iapDone || {};
    // diamantes guardam a quantidade: a junção de saves usa isso pra compra paga nunca sumir
    save.iapDone[iapKey(token)] = IAP_DIAMONDS[sku] ? { d: IAP_DIAMONDS[sku] } : 1;
    if (IAP_ENERGY[sku]) { energyNow(); save.energy.n += IAP_ENERGY[sku]; }
    if (IAP_DIAMONDS[sku]) { save.diamonds = (save.diamonds || 0) + IAP_DIAMONDS[sku]; }
    if (IAP_COINS[sku]) { save.coins = (save.coins || 0) + IAP_COINS[sku]; }
    const sk = IAP_SKINS[sku];
    if (sk && !save.owned.includes(sk.id)) { save.owned.push(sk.id); save.skins[sk.slot] = sk.value; applySkins(); }
    persist(); paintWallet(); paintEnergy(); scheduleNotes();
    if (IAP_DIAMONDS[sku]) { cloudPush(true); if (typeof gainFx === 'function') setTimeout(() => gainFx('diamonds', IAP_DIAMONDS[sku], null, 0), 60); }
    if (IAP_COINS[sku]) { cloudPush(true); if (typeof gainFx === 'function') setTimeout(() => gainFx('coins', IAP_COINS[sku], null, 0), 60); }
    track(IAP_DIAMONDS[sku] ? 'diamonds_buy' : IAP_COINS[sku] ? 'coins_buy' : 'energy_buy', { via: 'iap', result: sku });
    return true;
  }
  async function iapFinish(pl, sku, token) { if ((IAP_ENERGY[sku] || IAP_DIAMONDS[sku] || IAP_COINS[sku]) && token) await pl.consumePurchase({ purchaseToken: token }); else if (token) await pl.acknowledgePurchase({ purchaseToken: token }); }
  // Diamantes: o servidor confere o comprovante com o Google antes da entrega (barra compra falsa, cancelada ou já usada).
  // Sem resposta, não entrega nem consome: a compra volta na próxima abertura. Compra nunca confirmada é estornada pela Play.
  async function iapVerify(sku, token) {
    if ((!IAP_DIAMONDS[sku] && !IAP_COINS[sku] && sku !== IAP_NO_ADS) || !window.LR_RECORDS_API) return 'ok';
    try {
      const r = await fetch(window.LR_RECORDS_API + '/iap/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sku, token, session: (typeof cloud !== 'undefined' && cloud && cloud.session) || undefined }) });
      if (r.status === 404) return 'ok'; // servidor sem essa conferência ainda
      if (!r.ok) return 'retry';
      const s = (await r.json()).status;
      return s === 'ok' || s === 'unconfigured' ? 'ok' : s === 'pending' || s === 'invalid' ? s : 'retry';
    } catch (e) { return 'retry'; }
  }
  const iapNotice = (v) => showPraise(T(v === 'invalid' ? 'iap.fail' : v === 'pending' ? 'iap.pending' : 'iap.later'), 'info');
  async function iapBuy(sku) {
    const pl = IapPlugin();
    if (!pl) return false;
    try {
      const r = await pl.purchaseProduct({ productIdentifier: sku, productType: 'inapp', quantity: 1, isConsumable: false, autoAcknowledgePurchases: false });
      if (r && r.purchaseState && String(r.purchaseState) !== '1') { showPraise(T('iap.pending'), 'info'); return false; } // Pix ou boleto ainda sem confirmar: entrega quando abrir depois de pago
      const token = r && r.purchaseToken;
      if (!token) { iapNotice('retry'); return false; }
      const v = await iapVerify(sku, token);
      if (v !== 'ok') { iapNotice(v); return false; }
      iapGrant(sku, token);
      await iapFinish(pl, sku, token).catch(() => {});
      return true;
    } catch (e) {
      // no Android o plugin recusa a chamada quando o pagamento fica pendente
      const why = String((e && e.code) || '') + ' ' + String((e && e.message) || '');
      if (/pending/i.test(why)) showPraise(T('iap.pending'), 'info');
      else if (sku === IAP_NO_ADS && /already|owned/i.test(why)) await iapRestore();
      else if (!/cancel/i.test(why)) showPraise(T('iap.fail'), 'info');
      return false;
    }
  }
  async function iapRecover(pl) {
    const { purchases } = await pl.getPurchases({ productType: 'inapp' });
    for (const p of purchases || []) {
      const sku = p.productIdentifier, token = p.purchaseToken;
      if (String(p.purchaseState) !== '1' || (!IAP_ENERGY[sku] && !IAP_SKINS[sku] && !IAP_DIAMONDS[sku] && !IAP_COINS[sku] && sku !== IAP_NO_ADS)) continue;
      if (!token) continue;
      if (sku === IAP_NO_ADS) {
        if (!(save.noAds && save.noAds[iapKey(token)] != null)) {
          if ((await iapVerify(sku, token)) !== 'ok') continue;
          if (grantNoAds(token) && shopOpen()) showPraise(T('noads.restored'), 'info');
        }
        if (p.isAcknowledged === false) await iapFinish(pl, sku, token).catch(() => {});
        continue;
      }
      if (!iapSeen(token)) {
        if ((await iapVerify(sku, token)) !== 'ok') continue; // fica na Play e é conferida de novo depois
        if (iapGrant(sku, token) && modalOpen()) showPraise(T('iap.recovered'), 'info');
      }
      if (IAP_ENERGY[sku] || IAP_DIAMONDS[sku] || IAP_COINS[sku] || p.isAcknowledged === false) await iapFinish(pl, sku, token).catch(() => {});
    }
  }
  async function iapInit() {
    const pl = IapPlugin();
    if (!pl) return;
    try {
      const { isBillingSupported } = await pl.isBillingSupported();
      if (!isBillingSupported) return;
      const skus = [...Object.keys(IAP_ENERGY), ...Object.keys(IAP_SKINS), ...(IAP_DIAMONDS_ENABLED ? Object.keys(IAP_DIAMONDS) : []), ...Object.keys(IAP_COINS), IAP_NO_ADS];
      const { products } = await pl.getProducts({ productIdentifiers: skus, productType: 'inapp' });
      for (const p of products || []) iapProducts[p.identifier] = p;
      await iapRecover(pl);
      iapCheckRevoked();
      // pagamento pendente (Pix, boleto) confirmado com o app em segundo plano: entrega ao voltar
      document.addEventListener('visibilitychange', () => { if (!document.hidden) iapRecover(pl).catch(() => {}); });
    } catch (e) {}
  }
  const energyBoughtToday = () => { const d = new Date().toDateString(), b = save.energyBuy; return b && b.day === d ? b.n : 0; };
  function openEnergy(onReady, back) {
    const buysLeft = () => Math.max(0, E_COINS_DAY - energyBoughtToday());
    const card = openModal(
      '<h2 class="metal">' + T('energy.title') + '</h2><div class="orn"><i></i></div>' +
      '<div class="en-big"><img alt="" src="' + ART.icon('sun', 160) + '"><b id="enCount"></b></div>' +
      '<div class="moves-line" id="enNext"></div>' +
      '<div class="btns">' +
      '<button class="btn stack" id="mEnAd" type="button" hidden>' + T('energy.ad') + '<span class="sub">' + T('energy.adSub') + '</span></button>' +
      '<button class="btn stone stack" id="mEnCoins" type="button"' + (save.coins < E_COINS || !buysLeft() ? ' disabled' : '') + '>' + T('energy.coins') + '<span class="sub">' + T(buysLeft() ? 'energy.coinsSub' : 'energy.coinsDone', { n: E_COINS, r: buysLeft() }) + '</span></button>' +
      Object.keys(IAP_ENERGY).filter(iapPrice).map((sku) => '<button class="btn stack" type="button" data-iap="' + sku + '">' + T('energy.pack', { n: IAP_ENERGY[sku] }) + '<span class="sub">' + iapPrice(sku) + '</span></button>').join('') +
      '<button class="btn dark small" id="mEnBack" type="button">' + T('map') + '</button></div>');
    card.classList.add('energy-card');
    if (card.querySelector('[data-iap]')) card.classList.add('has-iap'); // com os pacotes são 4 botões: compacta pra caber na moldura
    const paint = () => {
      if (!card.isConnected || $('modal').hidden || !card.querySelector('#enCount')) return clearInterval(iv);
      const n = energyNow(), cap = maxEnergy(), inf = INFINITE_ON ? energiaInfinita.restante(save) : 0;
      card.querySelector('#enCount').textContent = inf > 0 ? '∞' : n + '/' + cap;
      card.querySelector('#enNext').textContent = inf > 0 ? T('energy.infinite') + ' · ' + clock(inf) : n >= cap ? T('energy.full') : T('energy.next', { t: clock(energyNextIn()) });
      if (n > 0 && startN === 0) { clearInterval(iv); closeModal(); onReady(); }
    };
    // 02/12: aberto pelo mapa com energia (ex. 5/5) o popup ficava aberto só 1 s e fechava sozinho; só fecha sozinho se abriu zerado
    const startN = energyNow();
    const iv = setInterval(paint, 1000); paint();
    const grant = () => { save.energy.n = Math.max(save.energy.n, 0); addEnergy(1); paint(); };
    card.querySelectorAll('[data-iap]').forEach((b) => { b.onclick = async () => { Sound.play('click'); b.disabled = true; await iapBuy(b.dataset.iap); b.disabled = false; paint(); }; });
    card.querySelector('#mEnCoins').onclick = () => { if (save.coins < E_COINS || !buysLeft()) return; Sound.play('click'); save.coins -= E_COINS; save.energyBuy = { day: new Date().toDateString(), n: energyBoughtToday() + 1 }; paintWallet(); track('energy_buy', { via: 'coins' }); grant(); };
    card.querySelector('#mEnBack').onclick = () => { Sound.play('click'); clearInterval(iv); closeModal(); if (back) back(); else if (scene !== 'map') wipe(openMap); };
    Ads.offerReward({
      level: 0,
      placement: 'energy_refill',
      anchor: card.querySelector('#mEnAd'),
      onAvailable(show) { const b = card.querySelector('#mEnAd'); if (!b) return; b.hidden = false; b.onclick = () => { Sound.play('click'); show(); }; },
      onReward() { track('energy_buy', { via: 'ad' }); grant(); },
    });
  }
  // ---------- ganho voando até o saldo (30/11; como no Mesa: "+N" e pulo no saldo, aqui com moedas/diamantes voando e contagem) ----------
  // Só visual: o saldo já foi creditado e gravado antes. Sincronização/login da conta não passam por aqui.
  // O número mostrado é sempre "saldo real menos o que ainda está voando", então gastar no meio não desencontra.
  const GAIN_SEL = {
    coins: ['#modalCard .sp-wallet .sp-coins b', '#modalCard .sp-wallet > .exp-purse b', '#modalCard .best .wallet-row .digits', '#v3CoinsN', '#mapCoins'],
    diamonds: ['#modalCard .sp-wallet .sp-gems b', '#mGems b', '#v3GemsN'],
  };
  const gains = {};
  const gainBal = (kind) => (kind === 'coins' ? save.coins : save.diamonds || 0);
  const rectOf = (el) => { if (!el || !el.isConnected) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
  const calm = () => REDUCED || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function gainTarget(kind) {
    for (const q of GAIN_SEL[kind]) {
      const el = document.querySelector(q);
      if (!el || (modalOpen() ? !$('modal').contains(el) : $('modal').contains(el))) continue;
      const r = rectOf(el);
      if (r && r.top >= 0 && r.bottom <= window.innerHeight) return el;
    }
    return null;
  }
  function gainLayer() {
    let l = $('gainLayer');
    if (!l) { l = document.createElement('div'); l.id = 'gainLayer'; l.setAttribute('aria-hidden', 'true'); l.innerHTML = '<div class="gain-pills"></div>'; document.body.appendChild(l); }
    return l;
  }
  function gainPaint(el, v) {
    if (el.classList.contains('digits')) { el.innerHTML = digitsHTML(v); el.setAttribute('aria-label', String(v)); } else el.textContent = v.toLocaleString();
  }
  // onde o número aparece agora: o saldo da própria tela; se ela não mostra saldo, uma plaquinha no topo
  function gainSpot(kind, g) {
    const el = gainTarget(kind);
    if (el) { if (g.pill) { g.pill.remove(); g.pill = null; } return { num: el, icon: (el.parentElement && el.parentElement.querySelector('img')) || el, box: el.closest('button, .exp-purse, .wallet-row, .map-shop-wallet') || el }; }
    if (!g.pill) {
      g.pill = document.createElement('span'); g.pill.className = 'gain-pill ' + kind;
      g.pill.innerHTML = '<img alt="" src="' + (kind === 'coins' ? COIN_IMG : DIAMOND_IMG) + '"><b></b>';
      gainLayer().firstChild.appendChild(g.pill);
    }
    return { num: g.pill.lastChild, icon: g.pill.firstChild, box: g.pill };
  }
  function gainChip(cls, kind, n, x, y) {
    const c = document.createElement('span');
    c.className = cls + ' ' + kind;
    c.innerHTML = '<img alt="" src="' + (kind === 'coins' ? COIN_IMG : DIAMOND_IMG) + '"><b>+' + n.toLocaleString() + '</b>';
    c.style.left = Math.max(48, Math.min(window.innerWidth - 48, x)) + 'px'; c.style.top = y + 'px';
    gainLayer().appendChild(c);
    setTimeout(() => c.remove(), 1600);
  }
  function gainTick(kind) {
    const g = gains[kind];
    if (!g) return;
    const want = gainBal(kind) - g.hidden, d = want - g.shown;
    g.shown = Math.abs(d) <= 1 ? want : g.shown + Math.sign(d) * Math.max(1, Math.round(Math.abs(d) * 0.28));
    gainPaint(gainSpot(kind, g).num, g.shown);
    if (g.hidden <= 0 && g.shown === want) {
      if (!g.doneAt) g.doneAt = Date.now();
      if (Date.now() - g.doneAt > 1100) { clearInterval(g.iv); if (g.pill) { const p = g.pill; p.classList.add('out'); setTimeout(() => p.remove(), 260); } delete gains[kind]; }
    } else g.doneAt = 0;
  }
  function gainFx(kind, n, from, wait) {
    n = Math.floor(+n || 0);
    if (n <= 0) return;
    let g = gains[kind];
    if (g) g.hidden += n;
    else { g = gains[kind] = { hidden: n, shown: gainBal(kind) - n, pill: null, doneAt: 0 }; g.iv = setInterval(() => gainTick(kind), 40); }
    gainTick(kind);
    const src = from && from.width ? from : rectOf(from);
    let left = n;
    const arrive = (part) => {
      const take = Math.min(left, part);
      if (take <= 0) return;
      left -= take; g.hidden = Math.max(0, g.hidden - take);
      const box = gainSpot(kind, g).box;
      if (box.animate && !calm()) box.animate([{ scale: '1' }, { scale: '1.14' }, { scale: '1' }], { duration: 220, easing: 'cubic-bezier(.34,1.35,.64,1)' });
      if (!left) { const r = rectOf(gainSpot(kind, g).box); if (r) gainChip('gain-delta', kind, n, r.left + r.width / 2, r.bottom + 4); }
    };
    setTimeout(() => {
      if (calm()) return arrive(n);
      const sx = src ? src.left + src.width / 2 : window.innerWidth / 2, sy = src ? src.top + src.height / 2 : window.innerHeight * 0.55;
      gainChip('gain-pop', kind, n, sx, Math.max(40, sy) + (kind === 'diamonds' && gains.coins ? 40 : 0));
      const k = kind === 'coins' ? Math.max(5, Math.min(9, n)) : Math.max(1, Math.min(6, n)), part = Math.ceil(n / k);
      for (let i = 0; i < k; i++) {
        const dst = rectOf(gainSpot(kind, g).icon);
        const f = document.createElement('img');
        f.className = 'gain-fly ' + kind; f.alt = ''; f.src = kind === 'coins' ? COIN_IMG : DIAMOND_IMG;
        gainLayer().appendChild(f);
        const tx = dst ? dst.left + dst.width / 2 : sx, ty = dst ? dst.top + dst.height / 2 : 24;
        const a = (i / k) * Math.PI * 2 + 0.6, bx = sx + Math.cos(a) * (26 + (i % 3) * 12), by = sy + Math.sin(a) * (18 + (i % 3) * 8);
        const at = (x, y, s) => 'translate(' + (x - 16).toFixed(1) + 'px,' + (y - 16).toFixed(1) + 'px) scale(' + s + ')';
        const end = () => { if (!f.isConnected) return; f.remove(); arrive(part); };
        if (!f.animate) { end(); continue; }
        const an = f.animate([
          { transform: at(sx, sy, 0.4), opacity: 0 },
          { transform: at(bx, by, 1.15), opacity: 1, offset: 0.28 },
          { transform: at(tx, ty, 0.62), opacity: 1 },
        ], { duration: 780, delay: i * 75, easing: 'cubic-bezier(.5,.05,.35,1)', fill: 'both' });
        an.onfinish = end;
        setTimeout(end, 1100 + i * 75); // app em segundo plano pode não avisar o fim da animação
      }
    }, wait || 0);
    setTimeout(() => arrive(left), (wait || 0) + 2400);
  }
  // ---------- Ticket Aventura: cartão de 7 carimbos no lugar da recompensa diária ----------
  // Regra e prêmios ficam em engine.js (LR.TICKET_CARDS), a mesma tabela que o servidor usa. A tela é o módulo do Design (ticket-aventura.js).
  const drDayKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  function drShopItem(id) { return SHOP.find((x) => x.id === id); }
  function drRewardLabel(r) {
    const parts = [];
    const c = r.energy && !ENERGY_ON ? r.coins + 30 : r.coins;
    if (c) parts.push('+' + c);
    if (r.diamonds) parts.push('+' + r.diamonds + ' 💎');
    if (r.energy && ENERGY_ON) parts.push('+1 ⚡');
    if (r.infiniteMinutes && ENERGY_ON && INFINITE_ON) parts.push('∞ ' + T('energy.minutes', { n: r.infiniteMinutes }));
    const fmtItem = (id, qty) => { const one = 'item.' + id + '.one', nm = qty === 1 && T(one) !== one ? T(one) : T('item.' + id); return (qty === 1 && nm.startsWith('+')) ? nm : '+' + qty + ' ' + nm; };
    if (r.item) parts.push(fmtItem(r.item, r.qty || 1));
    if (r.item2) parts.push(fmtItem(r.item2, r.qty2 || 1));
    return parts.join(' · ');
  }
  function drGrant(r, multCoins) {
    const coins = (r.energy && !ENERGY_ON ? (r.coins || 0) + 30 : (r.coins || 0)) * (multCoins || 1);
    if (coins) save.coins += coins;
    if (r.diamonds) save.diamonds = (save.diamonds || 0) + r.diamonds;
    if (r.energy && ENERGY_ON) { energyNow(); save.energy.n += r.energy; }
    if (r.item) save.items[r.item] = (save.items[r.item] || 0) + (r.qty || 1);
    if (r.item2) save.items[r.item2] = (save.items[r.item2] || 0) + (r.qty2 || 1);
    return coins;
  }
  const TK_BOLT = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M14 1 4 14h6l-1 9 11-14h-7z" fill="#ffd54a" stroke="#7a4b00" stroke-width="1.4" stroke-linejoin="round"/></svg>');
  const ticketNow = () => LR.ticketState(save, Date.now());
  const ticketOpen = () => !!document.querySelector('.tk-ovl');
  const sanctuary = () => (window.LRSantuario && LRSantuario._engine()) || null;
  // o que aparece em cada casa; ovo e energia mostram o que a pessoa vai receber de verdade
  function ticketItems(day, card) {
    const p = LR.ticketPrizes(card)[day - 1], out = [], lang = I18N.lang;
    const D = window.COLHEITA_DATA || { foods: [], supplies: [] }, nm = (x) => (x && x.name && (x.name[lang] || x.name.en)) || '';
    const add = (img, qtd, nome) => out.push({ img, qtd, nome });
    if (p.egg) {
      const S = sanctuary();
      if (!S || S.canGetEgg(p.egg, 'r')) add('assets/santuario/ovo-' + p.egg + '-r.webp', 1, T('tk.egg'));
      else add(DIAMOND_IMG, p.eggDiamonds, T('shop.tab.diamonds'));
    }
    const hasSet = p.jewelSet && (save.owned || []).includes('gem.' + p.jewelSet);
    if (p.jewelSet && !hasSet) add('assets/skins-lr/' + p.jewelSet + '/topaz.webp', 1, T('codex.gem.' + p.jewelSet));
    if (p.coins) add(COIN_IMG, p.coins, T('shop.coins'));
    if (p.diamonds) add(DIAMOND_IMG, hasSet ? p.dupeDiamonds : p.diamonds, T('shop.tab.diamonds'));
    if (p.water) { const w = D.supplies.find((x) => x.id === 'agua'); add((w && w.art) || COIN_IMG, p.water, nm(w)); }
    for (const id in p.food || {}) { const f = D.foods.find((x) => x.id === id); add((f && f.art) || COIN_IMG, p.food[id], nm(f)); }
    for (const id in p.items || {}) { const it = drShopItem(id), one = 'item.' + id + '.one'; add(it ? itemImg(it, 128) : COIN_IMG, p.items[id], p.items[id] === 1 && T(one) !== one ? T(one) : T('item.' + id)); }
    if (p.energy) { if (ENERGY_ON) add(TK_BOLT, p.energy, T('tk.energy')); else add(COIN_IMG, p.energyCoins, T('shop.coins')); }
    if (ENERGY_ON && INFINITE_ON && day === 6) add(TK_BOLT, '∞ 15:00', T('energy.infinite'));
    return out;
  }
  // carimbo + prêmio gravados de uma vez, na batida; se o app fechar antes, o carimbo continua esperando
  function ticketGrant(rect) {
    const r = LR.ticketStamp(save, Date.now());
    if (!r) return;
    const p = r.prize, c0 = r.coinsBefore, d0 = r.diamondsBefore;
    if (p.energy) { if (ENERGY_ON) { energyNow(); save.energy.n += p.energy; } else save.coins += p.energyCoins; }
    const farm = window.LRTemple && LRTemple._engine(), S = sanctuary();
    if (farm && p.water) farm.giveWater(p.water);
    if (farm) for (const id in p.food || {}) farm.giveFood(id, p.food[id]);
    if (p.egg && !(S && S.grantEgg(p.egg, 'r').ok)) save.diamonds = (save.diamonds || 0) + p.eggDiamonds;
    if (r.day === 6) premioEnergia('ticket:' + r.card + ':' + r.day, 15);
    persist(); paintWallet(); paintEnergy(); askNotes(); scheduleNotes();
    track('chest_open', { streak: r.day });
    if (p.diamonds || p.egg || p.jewelSet) cloudPush(true);
    if (p.jewelSet && !p.dupe) ticketNewSet = p.jewelSet;
    gainFx('coins', save.coins - c0, rect, 120); gainFx('diamonds', (save.diamonds || 0) - d0, rect, 300);
  }
  let ticketShownDay = 0, ticketShowTimer = 0, ticketSyncPending = false;
  let ticketNewSet = ''; // conjunto de joias que acabou de sair: oferece usar quando o ticket fecha
  function useGemSkin(value) {
    save.skins.gem = value; persist(); applySkins();
    skinsReady().then(() => { applySkins(); });
  }
  function offerNewSet(set, then) {
    const card = openModal('<h2 class="plaque-title">' + T('tk.set.new') + '</h2><div class="orn"><i></i></div><p>' + T('codex.gem.' + set) + '</p>' +
      '<div class="tk-set">' + ['ruby', 'emerald', 'sapphire', 'topaz', 'amethyst', 'diamond'].map((k) => '<img alt="" src="assets/skins-lr/' + set + '/' + k + '.webp">').join('') + '</div>' +
      '<p class="info-line">' + T('tk.set.note') + '</p><div class="btns"><button class="btn" id="mUse" type="button">' + T('tk.set.use') + '</button><button class="btn dark small" id="mLater" type="button">' + T('tk.set.later') + '</button></div>');
    const done = () => { closeModal(); if (then) then(); };
    card.querySelector('#mUse').onclick = () => { Sound.play('click'); useGemSkin(set); done(); };
    card.querySelector('#mLater').onclick = () => { Sound.play('click'); done(); };
  }
  function openTicket(back) {
    const st = ticketNow();
    if (ticketOpen() || !window.TicketAventura) return false;
    ticketShownDay = st.today;
    if (st.due) Sound.init();
    TicketAventura.abrir({
      dia: st.day,
      carimbos: st.stamps,
      resgatado: !st.due,
      premios: LR.ticketPrizes(st.card).map((p, i) => ({ itens: ticketItems(i + 1, st.card), marco: !!p.mark })),
      pausado: st.paused,
      numero: String(st.card * LR.TICKET_DAYS + st.day).padStart(6, '0'),
      calmo: calm(),
      textos: { titulo: T('tk.title'), sub: T('tk.sub'), dia: T('tk.day'), hoje: T('tk.today'), resgatado: T('tk.claimed'), premioFinal: T('tk.final'), exclusivo: T('tk.excl'), continuar: T('tk.go'), pausado: T('tk.paused') },
      aoImpacto: () => { Sound.play('chest'); buzz([30, 40, 70]); },
      aoRasgar: () => Sound.play('rock'),
      aoCarimbar: st.due ? ticketGrant : null,
      aoFechar: () => {
        const set = ticketNewSet, next = () => { if (scene === 'menu') paintMenu(); if (back) back(); };
        ticketNewSet = '';
        if (set) offerNewSet(set, next); else next();
      },
    });
    return true;
  }
  const ticketAutoDue = () => !isNewPlayer() && !!window.TicketAventura && ticketShownDay !== drDayKey(new Date()) && (save.unlocked > 1 || !!cloud);
  const ticketCanOpen = () => (scene === 'map' || (scene === 'menu' && !welcomeHold)) &&
    !ticketSyncPending && !document.hidden && !modalOpen() && !ticketOpen() && !(window.LRTemple && LRTemple.isOpen()) && ticketAutoDue();
  function queueTicket() {
    if (ticketShowTimer || !ticketCanOpen()) return;
    ticketShowTimer = setTimeout(() => {
      ticketShowTimer = 0;
      if (ticketCanOpen()) openTicket(null);
    }, 350);
  }
  // ---------- onça mascote (29/11) ----------
  // fica dentro do layout (nunca flutua sobre botão ou tabuleiro); o ✕ esconde naquela tela e fica salvo no aparelho
  const MC_KEY = 'lr.mascot.off';
  const mcOff = () => { try { return JSON.parse(lsGet(MC_KEY)) || {}; } catch (e) { return {}; } };
  const mcHide = (where) => { const o = mcOff(); o[where] = 1; lsSet(MC_KEY, JSON.stringify(o)); };
  const mcSrc = (pose) => 'assets/ui-lr/' + (pose === 'ola' ? 'dr-onca-guia' : 'onca-' + pose) + '.webp';
  const mcClose = () => '<button type="button" class="mc-x" aria-label="' + T('mc.hide') + '">✕</button>';
  const mcHero = (where, pose, text, extra) => (mcOff()[where] ? '' : '<div class="mc-hero mc-' + where + '"><img alt="" decoding="async" src="' + mcSrc(pose) + '"><div class="mc-say"><p>' + text + '</p>' + (extra || '') + mcClose() + '</div></div>');
  function mcBind(root, where, after) {
    const hero = root.querySelector('.mc-hero.mc-' + where);
    if (hero) hero.querySelector('.mc-x').onclick = () => { Sound.play('click'); mcHide(where); if (after) after(hero); else hero.remove(); };
  }
  // tutorial: o texto da página vira o balão da oncinha
  function mcTutorial(page, total) {
    const copy = document.querySelector('#screen-tutorial .tut-copy');
    if (!copy) return;
    let img = copy.querySelector('.mc-tut-img'), x = copy.querySelector('.mc-x');
    const on = !mcOff().tutorial;
    copy.classList.toggle('mc-bubble', on);
    if (!on) { if (img) img.remove(); if (x) x.remove(); return; }
    if (!img) {
      img = document.createElement('img'); img.className = 'mc-tut-img'; img.alt = ''; img.decoding = 'async'; copy.prepend(img);
      copy.insertAdjacentHTML('beforeend', mcClose()); x = copy.querySelector('.mc-x');
      x.onclick = () => { Sound.play('click'); mcHide('tutorial'); mcTutorial(page, total); };
    }
    x.setAttribute('aria-label', T('mc.hide'));
    img.src = mcSrc(page === 0 ? 'ola' : page === total - 1 ? 'comemorando' : 'apontando');
  }
  // ---------- mapa: energia (esquerda) ----------
  let mapTick = null;
  function paintEnergy() {
    const b = $('btnEnergy'), ch = $('btnChest'), ms = $('btnMapMissions');
    if (ms) { // atalho de Missões no mapa, abaixo da Loja; o "!" é prêmio de missão esperando
      ms.hidden = !window.LRMissions;
      $('mapMissionsName').textContent = T('ms.tab');
      $('mapMissionsBadge').hidden = !missionsReady();
    }
    if (b) {
      b.hidden = !ENERGY_ON;
      if (ENERGY_ON) {
        if (!$('mapEnergyIc').getAttribute('src')) $('mapEnergyIc').src = ART.icon('sun', 64);
        const n = energyNow(), left = energyNextIn(), infinito = INFINITE_ON ? energiaInfinita.restante(save) : 0;
        const aguardando = INFINITE_ON && infinito === null && (!!save.energiaInfinitaAte || Object.values(save.energiaInfinitaEventos || {}).some((e) => e && !e.ate));
        $('mapEnergy').textContent = infinito > 0 || aguardando ? '∞' : n + '/' + maxEnergy();
        $('mapEnergyT').textContent = infinito > 0 ? clock(infinito) : aguardando ? '…' : left ? clock(left) : '';
        for (const el of [$('v3CoinsN'), $('v3GemsN')]) if (el && el.clientWidth) { el.style.fontSize = ''; fitText(el, 7); }
      }
    }
    if (ch) ch.hidden = true; // 04/12: o Ticket Aventura abre sozinho, sem ícone
    paintChalBadge();
  }
  // Desafios abrem depois de passar esta fase (o Templo usa TEMPLE_AT); o '!' é relíquia esperando resgate
  const CHAL_DOCK_AT = 10;
  const chalUnlocked = () => (save.unlocked || 1) > CHAL_DOCK_AT;
  function paintChalBadge() { const b = $('mapChalBadge'); if (b) b.hidden = !(chalUnlocked() && relicPending().coins); }
  function startMapTick() { clearInterval(mapTick); paintEnergy(); mapTick = setInterval(() => { if (scene === 'map') paintEnergy(); else clearInterval(mapTick); }, 1000); }

  // ---------- conta Google opcional + progresso na nuvem (30/10, só no app) ----------
  // Na 1ª abertura pergunta: Entrar com Google ou Jogar sem login. Logado, o progresso sobe pro servidor
  // (Worker) alguns segundos depois de cada gravação; ao entrar, fica o save com mais progresso (nuvem ou aparelho).
  // Precisa do plugin SocialLogin (@capgo/capacitor-social-login) e do Web client ID em window.LR_GOOGLE_ID.
  const CLOUD_KEY = 'lr.cloud', CLOUD_API = window.LR_RECORDS_API || '';
  const MESA_ACCOUNT = window.LR_MESA && /^[A-Z0-9]{8}$/.test(window.LR_MESA.code) && typeof window.LR_MESA.session === 'string' && window.LR_MESA.session.length === 72 ? window.LR_MESA : null;
  const SocialLogin = () => (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.SocialLogin) || null;
  const CLOUD_ON = !!CLOUD_API && (!!MESA_ACCOUNT || !!window.LR_GOOGLE_ID);
  let cloud = null;
  try { cloud = JSON.parse(lsGet(CLOUD_KEY) || 'null'); } catch (e) {}
  if (MESA_ACCOUNT) {
    cloud = { session: MESA_ACCOUNT.session, name: MESA_ACCOUNT.name, source: 'mesa' };
    lsSet(CLOUD_KEY, JSON.stringify(cloud));
  }
  if (Records && Records.attachSession) Records.attachSession(() => cloud && cloud.session);
  if (window.Telemetry && Telemetry.setMetaProvider) {
    Telemetry.setMetaProvider(() => ({
      unlocked: save.unlocked || 1,
      level: scene === 'play' && level && Number.isInteger(level.id) ? level.id : (save.unlocked || 1),
      alias: (Records && Records.getName()) || '',
    }));
  }
  // Aviso ilustrado de atualização (app Android) e "Novidades desta versão" (site e app recém-atualizado).
  // O texto de /app-version entra só por textContent; o ícone só pode ser um dos nomes abaixo (arte que já vai no app).
  const GAME_RELEASE = '1.48';
  const SEEN_VER_KEY = 'lr.seenVersion';
  const UPD_ICONS = { diamante: 'diamante', moeda: 'moeda', bau: 'dz-bau', trofeu: 'dz-selo', bussola: 'dz-bussola' };
  const releaseNewsItems = () => [
    { icon: UPD_ICONS.diamante, text: T('upd.n1') },
    { icon: UPD_ICONS.trofeu, text: T('upd.n2') },
    { icon: UPD_ICONS.bussola, text: T('upd.n3') },
  ].filter((it) => it.text && !/^upd\.n[0-9]$/.test(it.text)); // 02/12: item vazio em i18n cairia na chave; só mostra os que têm texto
  function updateNews(news) {
    if (!news || typeof news !== 'object') return [];
    const clean = (list) => (Array.isArray(list) ? list : []).map((it) => {
      const raw = typeof it === 'string' ? it : it && it.text;
      const chars = Array.from(typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '');
      const key = it && Object.prototype.hasOwnProperty.call(UPD_ICONS, it.icon) ? it.icon : 'diamante';
      return { icon: UPD_ICONS[key], text: chars.length > 70 ? chars.slice(0, 69).join('') + '…' : chars.join('') };
    }).filter((it) => it.text).slice(0, 3);
    const mine = clean(news[I18N.lang]);
    return mine.length ? mine : clean(news.en);
  }
  let updateChecked = false;
  async function checkAppUpdate() {
    if (updateChecked) return;
    updateChecked = true;
    // 1) App Android: se /app-version indicar versão mais nova na Play, mostra o card "Atualizar agora"
    if (APP && CLOUD_API && window.LR_VERSION_CODE) {
      try {
        const r = await fetch(CLOUD_API + '/app-version', { cache: 'no-store' });
        if (r.ok) {
          const d = await r.json();
          if (d && d.latestVersionCode > window.LR_VERSION_CODE) {
            whenMenuFree(() => showUpdateNotice(d, 'update'));
            return;
          }
        }
      } catch (e) {}
    }
    // 2) Site ou app já atualizado: mostra "Novidades desta versão" uma vez por versão, sem empilhar com Diária nem boas-vindas
    const seen = lsGet(SEEN_VER_KEY);
    if (seen === GAME_RELEASE) return;
    if (!seen && isNewPlayer()) { lsSet(SEEN_VER_KEY, GAME_RELEASE); return; }
    whenMenuFree(() => {
      if (lsGet(SEEN_VER_KEY) === GAME_RELEASE) return;
      lsSet(SEEN_VER_KEY, GAME_RELEASE);
      showUpdateNotice({ version: GAME_RELEASE }, 'whatsnew');
    });
  }
  // Com outra janela aberta (boas-vindas, missões ou Recompensa Diária) o card não se perde nem empilha:
  // espera o jogador estar no menu, sem janela e sem Diária pendente, em duas olhadas seguidas
  function whenMenuFree(show) {
    let free = 0;
    const look = () => {
      const dailyPending = ticketAutoDue() || ticketOpen();
      free = !isNewPlayer() && !welcomeHold && !dailyPending && scene === 'menu' && !$('screen-menu').hidden && !modalOpen() ? free + 1 : 0;
      if (free >= 2) return show();
      setTimeout(look, 400);
    };
    look();
  }
  function showUpdateNotice(d, mode) {
    const isNew = mode === 'whatsnew';
    const storeUrl = (d && d.storeUrl) || 'https://play.google.com/store/apps/details?id=io.github.oddloom.lostrelics';
    const items = isNew ? releaseNewsItems() : updateNews(d && d.news);
    const pill = isNew ? T('upd.new.badge', { v: (d && d.version) || GAME_RELEASE }) : T('upd.badge');
    const title = isNew ? T('upd.new.title') : T('upd.title');
    const btn = isNew ? T('upd.continue') : T('upd.btn');
    const card = openModal(
      '<div class="upd-hero">' +
        '<span class="upd-pill">' + pill + '</span>' +
        '<img alt="" src="assets/ui-lr/upd-hero.webp">' +
      '</div>' +
      '<div class="upd-body">' +
        '<h2 class="metal">' + title + '</h2>' +
        '<div class="upd-orn" aria-hidden="true"><i></i></div>' +
        (items.length
          ? '<ul class="upd-news">' + items.map((it) =>
              '<li><span class="upd-news-ic" aria-hidden="true"><img alt="" src="assets/ui-lr/' + it.icon + '.webp"></span><span></span></li>'
            ).join('') + '</ul>'
          : '<p class="upd-generic">' + T('upd.msg') + '</p>') +
        (isNew ? '' : '<p class="upd-safe">' + T('upd.safe') + '</p>') +
        '<div class="btns">' +
          '<button class="btn" id="mUpdGo" type="button">' + btn + '</button>' +
          (isNew ? '' : '<button class="upd-later" id="mUpdLater" type="button">' + T('upd.later') + '</button>') +
        '</div>' +
      '</div>'
    );
    card.classList.add('upd-card');
    if (isNew) card.classList.add('upd-whatsnew');
    card.querySelectorAll('.upd-news li > span:last-child').forEach((el, i) => { el.textContent = items[i].text; });
    card.querySelector('#mUpdGo').onclick = () => {
      Sound.play('click');
      if (!isNew) window.open(storeUrl, '_blank', 'noopener');
      closeModal();
    };
    const later = card.querySelector('#mUpdLater');
    if (later) later.onclick = () => { Sound.play('click'); closeModal(); };
  }
  let cloudTimer = null, socialReady = null;
  const progressOf = (s) => (s.unlocked || 0) * 1000 + Object.values(s.stars || {}).reduce((a, b) => a + (+b || 0), 0);
  async function cloudCall(route, body) {
    const r = await fetch(CLOUD_API + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'http_' + r.status), { status: r.status });
    return j;
  }
  function cloudPush(now) {
    try { if (!CLOUD_ON || !cloud) return; } catch (e) { return; } // persist() pode rodar antes deste bloco existir
    clearTimeout(cloudTimer);
    const go = () => cloudCall('/cloud/save', { session: cloud.session, data: save }).then((r) => applyCloud(r && r.data)).catch((e) => { if (e.status === 401) { cloud = null; lsSet(CLOUD_KEY, 'null'); paintAccount(); } });
    if (now) return go(); else cloudTimer = setTimeout(go, 4000);
  }
  // a resposta do servidor já vem juntada com o outro aparelho: entra aqui sem recarregar a página
  function applyCloud(data, join) {
    if (!data || typeof data !== 'object') return;
    const merged = (join || LR.mergeSaves)(save, data), before = progressOf(save), coins = save.coins, diamonds = save.diamonds || 0;
    Object.assign(save, merged);
    save.diamonds = Math.max(0, Math.floor(+save.diamonds || 0));
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    if (window.LRTemple) LRTemple.syncFromSave();
    queuePrizeNotice();
    if (progressOf(save) === before && save.coins === coins && save.diamonds === diamonds) return;
    if (modalOpen()) return;
    if (scene === 'menu') paintMenu(); else if (scene === 'map') openMap();
  }
  // de que conta é o save deste aparelho: um resumo do identificador que já vem no login do Google; fica só no aparelho
  const OWNER_KEY = 'lr.cloudOwner';
  function ownerTag(idToken) {
    try {
      const b = String(idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const sub = String(JSON.parse(atob(b + '='.repeat((4 - (b.length % 4)) % 4))).sub || '');
      let a = 2166136261, z = 5381;
      for (let i = 0; i < sub.length; i++) { a = Math.imul(a ^ sub.charCodeAt(i), 16777619) >>> 0; z = (Math.imul(z, 33) + sub.charCodeAt(i)) >>> 0; }
      return sub ? 'o' + a.toString(36) + '-' + z.toString(36) : '';
    } catch (e) { return ''; }
  }
  async function finishLogin(idToken, auto) {
    if (!idToken) throw new Error('no_token');
    const r = await cloudCall('/cloud/login', { idToken });
    const who = ownerTag(idToken), had = lsGet(OWNER_KEY) || '';
    const owner = !who || !had ? '' : had === who ? 'same' : 'other';
    // antes de ligar a nuvem: junta pelo critério do login (LR.loginMerge); o resultado sobe logo abaixo
    if (r.data) applyCloud(r.data, (mine, account) => LR.loginMerge(mine, account, owner));
    if (who) lsSet(OWNER_KEY, who);
    cloud = { session: r.session, name: r.name || '' };
    lsSet(CLOUD_KEY, JSON.stringify(cloud));
    track('login', { result: 'ok', via: auto ? 'auto' : 'menu' });
    if (auto) track('login_prompt', { result: 'ok' });
    ticketShownDay = 0;
    queueTicket();
    syncRanking();
  }
  // site: botão oficial do Google (a janela de login é dele); o token volta pelo callback
  let gsiLoading = null;
  function loadGsi() {
    if (!gsiLoading) gsiLoading = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = ok; sc.onerror = () => { gsiLoading = null; no(new Error('gsi_load')); }; document.head.appendChild(sc); });
    return gsiLoading;
  }
  async function googleLogin(auto) {
    const sl = SocialLogin();
    if (!sl) throw new Error('no_plugin');
    if (!socialReady) socialReady = sl.initialize({ google: { webClientId: window.LR_GOOGLE_ID } });
    await socialReady;
    // sem scopes: o plugin recusa scopes sem mudar a MainActivity ("You CANNOT use scopes...") e o idToken já vem no login básico (30/10)
    const res = await sl.login({ provider: 'google', options: {} });
    await finishLogin(res && res.result && res.result.idToken, auto);
  }
  async function googleLogout() {
    const c = cloud; cloud = null; lsSet(CLOUD_KEY, 'null');
    try { const sl = SocialLogin(); if (sl) await sl.logout({ provider: 'google' }); else if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); } catch (e) {}
    if (c) cloudCall('/cloud/logout', { session: c.session }).catch(() => {});
  }
  // janela "Salve seu progresso" (convite automático depois do 1º chefe e botão do menu)
  const LOGIN_PROMPT_LEVEL = 10;
  function openAccount(after, auto) {
    const via = auto ? 'auto' : 'menu';
    const done = () => { closeModal(); paintAccount(); if (after) after(); };
    if (MESA_ACCOUNT) {
      const card = openModal('<h2 class="plaque-title">' + T('acct.title') + '</h2><div class="orn"><i></i></div>' +
        '<p class="save-summary"></p><p class="info-line">' + T('acct.mesaManaged') + '</p>' +
        '<div class="btns"><button class="btn" id="mAcOk" type="button">' + T('resume') + '</button></div>');
      card.querySelector('.save-summary').textContent = cloud ? T('acct.on', { n: cloud.name || 'Google' }) : T('acct.mesaReconnect');
      card.querySelector('#mAcOk').onclick = done;
      return;
    }
    if (cloud) {
      const card = openModal('<h2 class="plaque-title">' + T('acct.title') + '</h2><div class="orn"><i></i></div>' +
        '<p class="save-summary">' + T('acct.on', { n: cloud.name || 'Google' }) + '</p>' +
        '<div class="btns"><button class="btn" id="mAcOk" type="button">' + T('resume') + '</button>' +
        '<button class="btn dark small" id="mAcOut" type="button">' + T('acct.logout') + '</button></div>');
      card.querySelector('#mAcOk').onclick = () => { Sound.play('click'); done(); };
      card.querySelector('#mAcOut').onclick = async () => { Sound.play('click'); await googleLogout(); done(); };
      return;
    }
    const card = openModal('<h2 class="plaque-title">' + T('acct.title') + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + T('acct.why') + '</p>' +
      '<div class="btns"><button class="btn g-btn" id="mAcIn" type="button">' + G_LOGO + '<span>' + T('acct.login') + '</span></button>' +
      '<button class="link-btn" id="mAcSkip" type="button">' + T('acct.skip') + '</button></div>' +
      '<p class="info-line" id="mAcMsg" hidden></p>');
    card.querySelector('#mAcSkip').onclick = () => { Sound.play('click'); track('login', { result: 'skip', via }); if (auto) track('login_prompt', { result: 'skip' }); done(); };
    if (!APP) {
      // site: troca o botão pelo oficial do Google
      const slot = card.querySelector('#mAcIn'), msg = card.querySelector('#mAcMsg'), box = document.createElement('div');
      box.className = 'gsi-box'; slot.replaceWith(box);
      const fail = (e) => { msg.textContent = T('acct.fail') + ' (' + String((e && (e.code || e.message)) || 'erro').slice(0, 80) + ')'; msg.hidden = false; };
      loadGsi().then(() => {
        google.accounts.id.initialize({ client_id: window.LR_GOOGLE_ID, callback: async (res) => {
          try { await finishLogin(res && res.credential, auto); done(); showPraise(T('acct.ok'), 'info'); }
          catch (e) { track('login', { result: 'error', via }); fail(e); }
        } });
        google.accounts.id.renderButton(box, { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill', locale: I18N.lang === 'pt' ? 'pt-BR' : 'en', width: 230 });
      }).catch(fail);
      return;
    }
    card.querySelector('#mAcIn').onclick = async (ev) => {
      Sound.init(); Sound.play('click');
      const b = ev.currentTarget, msg = card.querySelector('#mAcMsg');
      b.disabled = true; msg.hidden = true;
      try { await googleLogin(auto); done(); showPraise(T('acct.ok'), 'info'); }
      catch (e) {
        b.disabled = false;
        const cancelled = /cancel/i.test(String(e && (e.message || e.code)));
        track('login', { result: cancelled ? 'cancel' : 'error', via });
        // mostra o código do erro: dá pra diagnosticar pelo print do celular (30/10)
        msg.textContent = cancelled ? T('acct.cancel') : T('acct.fail') + ' (' + String((e && (e.code || e.message)) || 'erro').slice(0, 80) + ')'; msg.hidden = false;
      }
    };
  }
  // "G" oficial do Google (cores da marca) nos botões de entrar
  const G_LOGO = '<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  function paintAccount() {
    const b = $('btnAccount');
    if (!b) return;
    b.hidden = !CLOUD_ON;
    // 02/12: conectado = só um "conectado" pequeno e discreto (sem cara de botão); desconectado = botão normal "Conectar" (abre o login com Google)
    const discreet = !MESA_ACCOUNT && !!cloud;
    b.className = discreet ? 'acct-btn acct-on' : 'btn dark small acct-btn';
    b.innerHTML = MESA_ACCOUNT ? T(cloud ? 'acct.mesaOn' : 'acct.mesaRetry') : cloud ? T('acct.btnOn') : '<span>' + T('acct.btn') + '</span>';
  }

  // ---------- avaliação na Play + "Sua opinião" (30/10) ----------
  // A janela de estrelas da Play aparece sozinha depois de vencer um chefe (app, 5+ vitórias, no máx. 1x a cada
  // 30 dias). Política da Play: sem recompensa e sem pergunta antes ("está gostando?"). A opinião mandada dentro
  // do jogo vai pro servidor de forma anônima e, desde 01/12, não dá mais moedas.
  const REVIEW_EVERY = 30 * 864e5;
  function maybeReview() {
    const ir = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.InAppReview;
    if (!APP || !ir || (save.wins || 0) < 5 || Date.now() - (save.reviewAt || 0) < REVIEW_EVERY) return;
    save.reviewAt = Date.now(); persist();
    track('review_prompt', {});
    setTimeout(() => { ir.requestReview().catch(() => {}); }, 1800);
  }
  function openFeedback(onBack, opts) {
    const auto = !!(opts && opts.auto);
    const on = ART.nodeImg('vstar') || ART.icon('star', 64), off = ART.nodeImg('vstar0') || ART.icon('star0', 64);
    let stars = 0, cat = 'improve';
    const cats = [['idea', T('fb.cat.idea')], ['improve', T('fb.cat.improve')], ['bug', T('fb.cat.bug')]];
    const card = openModal('<h2 class="plaque-title">' + T('fb.title') + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + T('fb.ask') + '</p>' +
      '<div class="fb-cats">' + cats.map(([k, label]) => '<button type="button" class="fb-cat' + (k === cat ? ' on' : '') + '" data-cat="' + k + '">' + label + '</button>').join('') + '</div>' +
      '<div class="fb-stars">' + [1, 2, 3, 4, 5].map((n) => '<button type="button" data-n="' + n + '" aria-label="' + n + '"><img alt="" src="' + off + '"></button>').join('') + '</div>' +
      '<textarea id="fbText" class="save-code fb-text" maxlength="460" placeholder="' + T('fb.placeholder') + '"></textarea>' +
      '<div class="btns"><button class="btn" id="mFbSend" type="button" disabled>' + T('fb.send') + '</button>' +
      '<button class="btn dark small" id="mFbBack" type="button">' + T(auto ? 'fb.later' : 'menu.back') + '</button></div>');
    card.classList.add('energy-card');
    card.querySelectorAll('.fb-cat').forEach((b) => {
      b.onclick = () => {
        Sound.play('click'); cat = b.dataset.cat;
        card.querySelectorAll('.fb-cat').forEach((x) => x.classList.toggle('on', x === b));
      };
    });
    card.querySelectorAll('.fb-stars button').forEach((b) => {
      b.onclick = () => {
        Sound.play('click'); stars = +b.dataset.n;
        card.querySelectorAll('.fb-stars img').forEach((im, i) => { im.src = i < stars ? on : off; });
        card.querySelector('#mFbSend').disabled = false;
      };
    });
    card.querySelector('#mFbBack').onclick = () => { Sound.play('click'); closeModal(); if (onBack) onBack(); };
    card.querySelector('#mFbSend').onclick = async (ev) => {
      const b = ev.currentTarget; if (!stars) return;
      Sound.play('click'); b.disabled = true;
      try {
        const tag = { idea: '[Sugestão]', improve: '[Melhorar]', bug: '[Bug]' }[cat] || '[Feedback]';
        const curLvl = scene === 'play' && level && Number.isInteger(level.id) ? ' [Fase ' + level.id + ']' : '';
        const rawText = card.querySelector('#fbText').value.trim();
        const fullText = (tag + curLvl + (rawText ? ' ' + rawText : '')).slice(0, 500);
        const r = await fetch((window.LR_RECORDS_API || '') + '/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stars, text: fullText, platform: APP ? 'android' : 'web', build: window.LR_BUILD || 'web', lang: I18N.lang, level: scene === 'play' && level && Number.isInteger(level.id) ? level.id : save.unlocked }) });
        if (!r.ok) throw new Error('http_' + r.status);
        track('feedback_send', { value: stars });
        // o nome do campo é antigo: hoje só marca "já mandou opinião", para o lembrete não aparecer depois
        if (!save.feedbackRewarded) { save.feedbackRewarded = 1; persist(); }
        closeModal(); paintMenu(); showPraise(T('fb.thanks'), 'info');
        if (auto && onBack) onBack();
      } catch (e) { b.disabled = false; showPraise(T('fb.fail'), 'info'); }
    };
  }
  // ---------- notificações locais (app) ----------
  const LN = () => (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications) || null;
  async function askNotes() {
    const ln = LN();
    if (!ln || save.notesAsked) return;
    save.notesAsked = 1; persist();
    try { await ln.requestPermissions(); } catch (e) {}
    scheduleNotes();
  }
  async function scheduleNotes() {
    const ln = LN();
    if (!ln || !save.notesAsked) return;
    try {
      // quem recusou o aviso não é perguntado de novo (no Android 13+ o schedule() do plugin abriria o pedido outra vez)
      if (ln.checkPermissions) { const p = await ln.checkPermissions(); if (p && p.display === 'denied') return; }
      await ln.cancel({ notifications: [{ id: 101 }, { id: 102 }, { id: 103 }] });
      const list = [], now = Date.now() + 60e3, full = ENERGY_ON ? energyFullAt() : 0;
      const note = (id, body, at) => ({ id, title: 'Lost Relics', body, largeIcon: 'ic_notif_emerald', schedule: { at }, isExactNotification: false });
      const tk = save.ticket;
      for (const x of LRRetention.dailyNotes(Date.now(), tk ? { day: tk.n, last: tk.last } : save.dailyReward, LR.TICKET_DAYS, true)) if (x.at.getTime() > now) list.push(note(x.id, T(x.text, { n: x.n }), x.at));
      if (full > now) list.push(note(101, T('note.energy'), new Date(full)));
      if (list.length) await ln.schedule({ notifications: list });
    } catch (e) {}
  }
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, APP ? 2 : 2.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    backdrop = ART.drawBackdrop(canvas.width, canvas.height);
    // barras do sistema deixando pouca altura útil: telas altas (tutorial, recompensa, menu) usam a versão compacta
    const safeV = safeInset('top') + safeInset('bottom');
    document.documentElement.classList.toggle('lr-short', safeV > 0 && H - safeV < 570);
    document.documentElement.classList.toggle('lr-snug', safeV > 0 && H - safeV < 800);
    fitMenuAd();
    if (state) fitBoard();
    initFlies();
  }
  // área ocupada pelas barras do sistema (--safe-*): lida por um elemento invisível, porque a variável pode ser env() ou um valor do Android
  function safeInset(side) {
    let p = $('safeProbe');
    if (!p) { p = document.createElement('i'); p.id = 'safeProbe'; p.setAttribute('aria-hidden', 'true'); document.body.appendChild(p); }
    return parseFloat(getComputedStyle(p).getPropertyValue('padding-' + side)) || 0;
  }
  function fitBoard() {
    const hud = $('hud');
    if (scene === 'play' && level && level.rescue && state && !hud.hidden) rgLayout();
    if (scene === 'play' && level && level.hook && state && !hud.hidden) f1Layout();
    const top = hud.hidden ? 12 : hud.getBoundingClientRect().bottom + 6;
    // banner do AdMob embaixo também na fase (03/12): reserva --ad-space (banner + folga) para a moldura não ficar por baixo
    const adH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const botRes = Math.max(safeInset('bottom'), adH > 0 ? adH + safeInset('bottom') + 10 : 0);
    const availH = H - top - 18 - botRes, availW = Math.min(W, 640) - 20;
    const G = window.ART_DATA && ART_DATA.boardGrid;
    if (ART.board && G && state.W === 8 && state.H === 8) {
      // tabuleiro pintado: a moldura ocupa casas extras em volta da grade
      const px = G.w / 8, py = G.h / 8;
      const L = (G.x - G.visX0) / px, R = (G.visX1 - G.x - G.w) / px, T = (G.y - G.visY0) / py, B = (G.visY1 - G.y - G.h) / py;
      // em tela estreita a moldura pode passar um pouco da borda (até 0,7 casa de cada lado); em cima ela entra por baixo do painel
      // fase de chefe: um pouco mais de espaço em cima pra barra de vida
      const barH = level && (level.boss || level.scarab || level.bossKind) && ART.nodeImg('hpbar') ? 0.45 : 0;
      const needH = 8 + T * 0.45 + B * (scene === 'play' && level && level.rescue ? 0.35 : 0.9) + barH;
      // tela estreita (celular): a pedra de fora da moldura pode sair da tela; ficam o filete de ouro e a faixa de glifos (~0,55 casa de cada lado)
      const crop = W < 560 ? Math.max(1.4, L + R - 1.1) : 1.4;
      cs = Math.max(20, Math.floor(Math.min(W / (8 + L + R - crop), availH / needH, 80)));
      ox = Math.round((W - cs * 8) / 2);
      oy = Math.round(top + (T * 0.45 + barH) * cs + Math.max(0, (availH - needH * cs) * 0.35));
    } else {
      cs = Math.max(20, Math.floor(Math.min(availW / state.W, availH / state.H, 82)));
      ox = Math.round((W - cs * state.W) / 2);
      oy = Math.round(top + Math.max(0, (availH - cs * state.H) * 0.35));
    }
    S = Math.round(cs * dpr);
    buildBoardLayer();
    if (scene === 'play' && level && level.hook && state && !hud.hidden) f1Place();
  }

  // ---------- estado da partida ----------
  let scene = 'menu', state = null, level = null, busy = false;
  let runStartedAt = 0, runEnded = false, tutorialMove = null;
  let vis = new Map(), dying = [], parts = [], floats = [], glints = [];
  let shake = 0, hint = null, idle = 0, selected = null, drag = null, usedExtra = false, praiseLevel = 0, glintClock = 0;
  const modalOpen = () => !$('modal').hidden || !!document.querySelector('.tk-ovl');
  function syncMapAttention() {
    $('screen-map').classList.toggle('map-attention-active', scene === 'map' && !modalOpen() && !document.hidden);
  }
  const runMode = () => level && (level.rescue ? 'rescue' : level.weekly ? 'weekly' : level.hard ? 'hard' : 'normal');
  function finishRun(result, extra) {
    if (runEnded || !level || !state) return;
    runEnded = true;
    if (!level.rescue && !level.oncinha) save.matches = (save.matches || 0) + 1; // grava junto com o resultado da partida
    if (window.LRRetention && Number.isInteger(level.id) && !level.puzzle && !level.run) LRRetention.recTick(save);
    track('level_end', Object.assign({
      level: Number.isInteger(level.id) ? level.id : 0,
      mode: runMode(), result, score: Math.max(0, Math.floor(state.score || 0)),
      moves_left: Math.floor(state.moves || 0), duration_ms: Math.max(0, Date.now() - runStartedAt),
    }, extra || {}));
  }
  function abandonRun(reason) {
    if (runEnded || !level || !state) return;
    runEnded = true;
    track('level_abandon', {
      level: Number.isInteger(level.id) ? level.id : 0,
      mode: runMode(), result: reason || 'leave', score: Math.max(0, Math.floor(state.score || 0)),
      moves_left: Math.floor(state.moves || 0), duration_ms: Math.max(0, Date.now() - runStartedAt),
    });
  }
  function V(p, x, y) {
    let v = vis.get(p.id);
    if (!v) { v = { x, y, s: 1, a: 1, sq: 0 }; vis.set(p.id, v); }
    return v;
  }
  const cellX = (x) => ox + (x + 0.5) * cs, cellY = (y) => oy + (y + 0.5) * cs;

  let runStats = { items: false, cascade: 0, left: 0, specials: 0 };
  // continuar com moedas: +5 jogadas por 300, 600, 900 (teto) na mesma tentativa; volta a 300 quando a fase recomeça ou é vencida
  let coinConts = 0;
  const CONT_STEP = 300, CONT_MAX = 900;
  const contPrice = () => Math.min(CONT_MAX, CONT_STEP * (coinConts + 1));
  let rgEl = null, rgSeen = { open: 0 }, rgOver = '', rgAskIntro = false, rgNoteT = 0; // Resgate da Oncinha (tela)
  async function startLevel(id, boosts, hard, charged) {
    loadWords(); // sem esperar: não atrasa a fase
    if (ART.whenReady) await withSpin(ART.whenReady(), ART.playProgress); // a animação só aparece se a espera passar de 300 ms
    if (FILE_GEM_SKINS.includes(save.skins.gem) || save.skins.board === 'forest') await withSpin(skinsReady());
    runCharged = !!charged;
    const hardAllowed = Number.isInteger(id) && !!hard && !!save.stars[id];
    if (id === 'oncinha' && (!templeOpen() || !f1UmaOn())) return;
    const Ld = id === 'resgate' ? LR.rescueLevel() : id === 'oncinha' ? { ...campaignLevel(TEMPLE_AT, false), id, oncinha: true } : id === 'weekly' ? weeklyLevel() : id === 'run' ? runLevel() : campaignLevel(id, hardAllowed);
    if ((Ld.bossKind || Ld.scarab || Ld.portals || Ld.river) && !EXTRA.done) await withSpin(extraReady(), extraProgress);
    level = Ld;
    if (ART.beetle && !Ld.noSquare) ART.beetle.load(); // Escaravelho Dourado: arte só baixa quando a fase pode criar o quadrado 2x2
    runStartedAt = Date.now(); runEnded = false; tutorialMove = null;
    weeklyReplay = level.weekly || level.hard ? [] : weeklyReplay;
    state = level.rescue ? LR.rescueState(level, (Date.now() & 0x7fffffff) >>> 0) : LR.createState(level, level.weekly || level.hard ? level.seed : ((Date.now() & 0x7fffffff) ^ (id * 7919)) >>> 0);
    runStats = { items: !!(boosts && Object.values(boosts).some(Boolean)), cascade: 0, left: 0, specials: 0 };
    pfAttempt(id, Ld);
    coinConts = 0;
    if (level.run) applyBoosts(boosts || {}); // desafio: só o poder escolhido entre as etapas
    else if (!level.rescue && !level.weekly && !level.hard && !level.puzzle && !(level.hook && f1UmaOn())) { applyBoosts(boosts || {}); applyStreak(); applyRelicPower(); } // modos competitivos são iguais pra todos: sem loja nem trilha
    hammerMode = false;
    RUIN_KEYS.forEach(nodeImgObj);
    if (level.portals) { nodeImgObj('portal0'); nodeImgObj('portal1'); }
    if (level.river) { nodeImgObj('rioagua'); nodeImgObj('rioseta'); }
    vis = new Map(); dying = []; parts = []; floats = []; glints = []; bossAnims = []; bossFlash = []; serpTrail = []; bombTick = {}; threads = []; barShown = null; barHp = null; barHitT = -9;
    // fase de chefe: já carrega toda a arte dele (vidas, golpe, morte), senão o 1º golpe aparece sem desenho
    if (level.bossKind || level.scarab) { // chefe ou enxame de escaravelhos em fase comum
      for (const k of Object.values(BOSS_SPR[bossKindOf(level)])) if (typeof k === 'string') nodeImgObj(k);
      nodeImgObj('sshield'); nodeImgObj('jstone'); nodeImgObj('ostone'); nodeImgObj('alump');
      ['hpbar', 'hpgreen', 'hpred', 'hpcrack', 'name_' + bossKindOf(level)].forEach(nodeImgObj);
    }
    hint = null; selected = null; drag = null; usedExtra = false; idle = 0; shake = 0;
    scene = 'play';
    syncMapAttention();
    $('screen-map').hidden = true; $('screen-menu').hidden = true; if ($('screen-tutorial')) $('screen-tutorial').hidden = true; tutState.open = false; $('hud').hidden = false;
    buildGoalChips();
    if (level.weekly || level.rescue) { $('goals').innerHTML = ''; chipEls = []; }
    $('hud').classList.toggle('rg', !!level.rescue);
    if (level.rescue) rgReset();
    f1Setup();
    renderHUD();
    fitBoard();
    Ads.gameplay(true);
    track('level_start', { level: Number.isInteger(level.id) ? level.id : 0, mode: runMode(), moves: state.moves });
    busy = true;
    if (level.hook && f1 && f1.uma) { // tabuleiro do módulo: o do engine fica parado por baixo
      await withSpin(f1.m.pronto);
      if (level === Ld && scene === 'play') busy = false;
      return;
    }
    if (level.hook && f1) { // fase 1: a cena entra pronta, com as joias ainda fora da tela
      for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) if (state.grid[y][x]) V(state.grid[y][x], x, y - state.H - 1);
      await withSpin(f1.c.pronto);
      if (level !== Ld || scene !== 'play' || !state) return;
    }
    const proms = [];
    for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
      const p = state.grid[y][x];
      if (!p) continue;
      const v = V(p, x, y - state.H - 1);
      proms.push(tween(v, { y }, 0.42, 'in', x * 0.025 + (state.H - y) * 0.035).then(() => { v.sq = 0.1; tween(v, { sq: 0 }, 0.14); }));
    }
    if (level.rescue) {} // sem aviso: a entrada tem a própria janela
    else if (level.weekly) showPraise(T('weekly.hint'), 'info');
    else if (!firstLesson()) announceLevel(level);
    intro = null;
    if (level.boss || level.bossKind) startIntro(level);
    await Promise.all(proms);
    if (intro) await wait(Math.max(0, intro.t0 + INTRO_DUR - now)); // sem jogar durante a entrada do chefe
    busy = false;
    // resumo de 3 s quando o tabuleiro fica pronto (depois da entrada do chefe, pra não brigar com ela)
    if (level.rescue) { if (rgAskIntro && scene === 'play' && level === Ld) rgIntro(); }
    else if (level.hook && scene === 'play' && level === Ld) f1Guide();
    else if (scene === 'play' && level === Ld && firstLesson()) {
      hint = LR.findMove(state);
      track('tutorial_begin', { level: 1, mode: 'normal' });
      showTutorialTip(T('tutorial.firstSwap'), true);
    }
    else if (!level.weekly && scene === 'play' && level === Ld) {
      // Etapa 1 (B): reforço que acabou de liberar ganha o aviso antes do resumo da fase
      // Etapa 1 (E): por volta da fase 8, quem ainda não tem nome é convidado a escolher um (uma vez só)
      const brief = () => { if (scene === 'play' && level === Ld) briefLevel(level); };
      const next = () => { if (scene !== 'play' || level !== Ld) return; if (pfNameDue(Ld)) { busy = true; askProfileName(() => { if (level === Ld) busy = false; brief(); }); } else brief(); };
      if (boostGiftNext()) showBoostGift(next);
      else next();
    }
  }

  // Trilha do Explorador: 1 vitória seguida = 1 Joia Flecha grátis; 2 = + Joia Selo; 3 = + Orbe Solar
  function applyStreak() {
    const n = Math.min(3, save.streak || 0);
    if (!n) return;
    const l = []; for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) { const p = state.grid[y][x]; if (p && p.kind === 'gem' && !p.special && !p.vine) l.push(p); }
    const take = () => l.splice(Math.floor(Math.random() * l.length), 1)[0];
    if (n >= 1 && l.length) take().special = Math.random() < 0.5 ? 'lineH' : 'lineV';
    if (n >= 2 && l.length) take().special = 'barrel';
    if (n >= 3 && l.length) { const p = take(); p.special = 'idol'; p.color = null; }
  }
  const breakStreak = () => { if (!(level && (level.weekly || level.hard || level.rescue)) && save.streak) { save.streak = 0; persist(); } };
  // fileira da trilha na janela antes da fase: 3 vantagens, acesas até a sequência atual
  const streakHTML = () => {
    const n = Math.min(3, save.streak || 0);
    return '<div class="streak"><div class="moves-line">' + T('streak.title') + '</div><div class="streak-row">' +
      ['ixarrow', 'ixseal', 'ixorb'].map((k, i) => '<img alt="" class="' + (i < n ? 'on' : '') + '" src="' + ART.nodeImg(k) + '">').join('<i></i>') +
      '</div><small>' + (n ? T('streak.n', { n }) : T('streak.0')) + (ENERGY_ON && INFINITE_ON ? ' · ∞ 30:00 (' + T('energy.infinite') + ')' : '') + '</small></div>';
  };
  // vantagens da loja aplicadas no começo da fase
  function applyBoosts(b) {
    if (b.moves) state.moves += 3;
    const plain = () => { const out = []; for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) { const p = state.grid[y][x]; if (p && p.kind === 'gem' && !p.special && !p.vine) out.push(p); } return out; };
    if (b.dyn) { const l = plain(); for (let k = 0; k < 2 && l.length; k++) { const p = l.splice(Math.floor(Math.random() * l.length), 1)[0]; p.special = Math.random() < 0.5 ? 'lineH' : 'lineV'; } }
    if (b.seal) { const l = plain(); for (let k = 0; k < 2 && l.length; k++) l.splice(Math.floor(Math.random() * l.length), 1)[0].special = 'barrel'; }
    if (b.orb) { const l = plain(); if (l.length) { const p = l[Math.floor(Math.random() * l.length)]; p.special = 'idol'; p.color = null; } }
  }

  // dica do tutorial: fixa fora do tabuleiro (embaixo; em cima se não couber) até a primeira jogada
  let tutTip = null, announcedAt = 0;
  const firstLesson = () => level && level.id === 1 && !level.hard && !level.hook && !save.stars[1] && !save.tutorialDone;
  function placeTutorialTip() {
    const below = oy + cs * state.H + 12;
    const banner = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const bottom = innerHeight - banner - safeInset('bottom');
    if (below + tutTip.offsetHeight + 8 <= bottom) { tutTip.style.top = below + 'px'; tutTip.style.transform = 'translateX(-50%)'; }
    else { tutTip.style.top = Math.max(8, oy - 12) + 'px'; tutTip.style.transform = 'translate(-50%,-100%)'; }
  }
  function showTutorialTip(text, first = false) {
    if (tutTip) return;
    tutTip = document.createElement('div');
    tutTip.className = first ? 'tut-tip first-swap-tip' : 'tut-tip';
    tutTip.setAttribute('role', 'status');
    tutTip.textContent = text || T('tutorial.follow');
    document.body.appendChild(tutTip);
    placeTutorialTip();
  }
  function hideTutorialTip() { if (tutTip) { tutTip.remove(); tutTip = null; } }

  // encolhe a letra até o texto caber numa linha (títulos em línguas compridas)
  function fitText(el, min) {
    if (!el) return;
    let px = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && px > min) el.style.fontSize = (px -= 0.5) + 'px';
  }
  // 01/12: as letras pintadas (ainda mais as raras) têm sobras transparentes desiguais e podiam passar da placa,
  // deixando "FASE 20" torto. Aqui as peças viram uma imagem só, medida pela tinta, que cabe e fica no meio.
  const inkCache = {};
  function inkBox(img) {
    if (inkCache[img.src]) return inkCache[img.src];
    const h = 120, w = Math.max(1, Math.round(img.naturalWidth * h / img.naturalHeight));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    let l = w, r = -1, t = h, b = -1;
    const cols = new Uint16Array(w), rows = new Uint16Array(h);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) if (d[(v * w + u) * 4 + 3] > 205) { cols[u]++; rows[v]++; }
    // fileiras com só um ou outro ponto (as faíscas da pintura rara) não contam como letra
    for (let u = 0; u < w; u++) if (cols[u] >= 5) { if (u < l) l = u; r = u; }
    for (let v = 0; v < h; v++) if (rows[v] >= Math.max(4, w * 0.05)) { if (v < t) t = v; b = v; }
    const box = r < 0 ? { l: 0, r: 1, t: 0, b: 1 } : { l: l / w, r: (r + 1) / w, t: t / h, b: (b + 1) / h };
    return (inkCache[img.src] = box);
  }
  async function centerAnnWord(art) {
    if (!art) return;
    art.style.visibility = 'hidden';
    try {
      const imgs = [...art.querySelectorAll('img')];
      await Promise.all(imgs.map((i) => i.decode()));
      const L = 100;
      let x = 0, top = 1e9, bot = -1e9;
      const pieces = imgs.map((img, i) => {
        const word = i === 0, H2 = L * (word ? 2.33 : 2), W2 = img.naturalWidth * H2 / img.naturalHeight, k = inkBox(img);
        if (i) x += L * (i === 1 ? 0.4 : 0.05);
        const y = -H2 / 2 + (word ? 0 : L * 0.14), p = { img, dx: x - k.l * W2, y, W2, H2 };
        x += (k.r - k.l) * W2;
        top = Math.min(top, y + k.t * H2); bot = Math.max(bot, y + k.b * H2);
        return p;
      });
      const pad = L * 0.3, c = document.createElement('canvas');
      c.width = Math.ceil(x + pad * 2); c.height = Math.ceil(bot - top + pad * 2);
      const g2 = c.getContext('2d');
      for (const p of pieces) g2.drawImage(p.img, p.dx + pad, p.y - top + pad, p.W2, p.H2);
      c.className = 'ann-word';
      // a letra mira a mesma altura em qualquer pintura; número comprido encolhe até caber na janela da placa.
      // A sobra do brilho (pad) fica fora da conta de largura, com margem negativa igual dos dois lados.
      const room = art.parentElement.clientWidth || Math.min(260, window.innerWidth * 0.66);
      const unit = Math.min(Math.min(50, window.innerWidth * 0.128) / (bot - top), room * 0.95 / x);
      c.style.width = (c.width * unit).toFixed(1) + 'px';
      c.style.margin = (-pad * unit * 0.7).toFixed(1) + 'px ' + (-pad * unit).toFixed(1) + 'px';
      art.textContent = '';
      art.appendChild(c);
    } catch (e) {}
    art.style.visibility = '';
  }
  // com banner no menu: aperta o menu só o quanto for preciso (3 degraus) para tudo caber acima do anúncio, sem rolar
  function fitMenuAd() {
    const root = document.documentElement, sc = $('screen-menu'), steps = ['lr-ad-1', 'lr-ad-2', 'lr-ad-3'];
    if (!sc) return;
    root.classList.remove(...steps);
    if (sc.hidden || !(parseFloat(getComputedStyle(root).getPropertyValue('--ad-banner-h')) > 0)) return;
    for (const c of steps) { if (sc.scrollHeight <= sc.clientHeight + 1) break; root.classList.add(c); }
  }
  // FASE N na tela + locutor (estrondo, gongo e a voz grave dizendo a fase)
  function announceLevel(L) {
    announcedAt = performance.now();
    const el = document.createElement('div');
    el.className = 'announce' + (L.boss ? ' boss' : '');
    // letreiro em placa do templo (28/11): moldura, disco solar e pedra são imagens que o jogo já tem; o texto é escrito pelo jogo,
    // então vale pra qualquer número e idioma. Em português o título segue com as letras pintadas (respeita a skin de palavras).
    const painted = I18N.lang === 'pt' && ART.nodeImg('fase') && ART.nodeImg('n0');
    const word = painted
      ? '<div class="ann-art"><img class="ann-fase" alt="" src="' + wordImg('fase') + '">' + String(L.id).split('').map((d) => '<img class="ann-num" alt="" src="' + wordImg('n' + d) + '">').join('') + '</div>'
      : '<div class="an-title"><b>' + T('announce', { n: L.id }).toLocaleUpperCase(I18N.lang) + '</b></div>';
    el.className += ' plaque';
    el.innerHTML = '<div class="an-board"><i class="an-sun"></i>' + word + '</div>' + (L.boss ? '<div class="an-sub">' + T('boss') + '</div>' : '');
    if (painted) el.setAttribute('aria-label', T('announce', { n: L.id }));
    document.body.appendChild(el);
    if (painted) centerAnnWord(el.querySelector('.ann-art'));
    // texto comprido em tela estreita: encolhe até caber na placa
    el.querySelectorAll('.an-title b, .an-sub').forEach((t) => { let px = parseFloat(getComputedStyle(t).fontSize); while (t.scrollWidth > t.clientWidth + 1 && px > 11) t.style.fontSize = (px -= 1) + 'px'; });
    setTimeout(() => el.remove(), 2300);
    Sound.play('announce');
    later(0.18, () => addShake(0.45));
    setTimeout(() => Sound.voice(L.id === LEVELS.length ? 'final' : L.boss ? 'boss' : 'fase' + L.id, I18N.lang), 200);
  }

  // ---------- toque ----------
  function cellAt(px, py) {
    if (!state) return null;
    const x = Math.floor((px - ox) / cs), y = Math.floor((py - oy) / cs);
    return LR.inside(state, x, y) ? [x, y] : null;
  }
  const adj = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  canvas.addEventListener('pointerdown', (e) => {
    Sound.init();
    if (scene !== 'play' || busy || modalOpen()) return;
    idle = 0; hint = tutorialMove || null;
    const c = cellAt(e.clientX, e.clientY);
    if (!c) { selected = null; return; }
    if (hammerMode) { const hp = state.grid[c[1]][c[0]]; if (hp && hp.kind !== 'artifact') { selected = null; useHammer(c); } return; }
    if (selected && adj(selected, c)) { const a = selected; selected = null; trySwap(a, c); return; }
    const p = state.grid[c[1]][c[0]];
    if (!LR.swappable(p)) { selected = null; if (p) nudge(p, c); return; }
    selected = c;
    drag = { x: e.clientX, y: e.clientY, c };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || busy) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.3) return;
    const a = drag.c;
    const b = Math.abs(dx) > Math.abs(dy) ? [a[0] + Math.sign(dx), a[1]] : [a[0], a[1] + Math.sign(dy)];
    drag = null; selected = null;
    if (LR.inside(state, b[0], b[1])) trySwap(a, b);
  });
  const endDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function nudge(p, c) {
    const v = V(p, c[0], c[1]);
    v.s = 0.88; tween(v, { s: 1 }, 0.25, 'back');
    Sound.play('bad');
  }

  async function trySwap(a, b) {
    const pa = state.grid[a[1]][a[0]], pb = state.grid[b[1]][b[0]];
    if (!LR.swappable(pa)) return;
    if (tutorialMove) {
      const [ta, tb] = tutorialMove;
      const same = (x, y) => x[0] === y[0] && x[1] === y[1];
      if (!((same(a, ta) && same(b, tb)) || (same(a, tb) && same(b, ta)))) {
        hint = tutorialMove;
        nudge(pa, a);
        showTutorialTip();
        return;
      }
    }
    busy = true;
    const va = V(pa, a[0], a[1]);
    if (!LR.swappable(pb)) {
      Sound.play('bad');
      await tween(va, { x: a[0] + (b[0] - a[0]) * 0.22, y: a[1] + (b[1] - a[1]) * 0.22 }, 0.08);
      await tween(va, { x: a[0], y: a[1] }, 0.12);
      busy = false; return;
    }
    const vb = V(pb, b[0], b[1]);
    Sound.play('swap');
    await Promise.all([tween(va, { x: b[0], y: b[1] }, 0.19, 'back'), tween(vb, { x: a[0], y: a[1] }, 0.19, 'back')]);
    const start = LR.doSwap(state, a, b);
    if (!start) {
      Sound.play('bad'); buzz(10);
      await Promise.all([tween(va, { x: a[0], y: a[1] }, 0.17, 'back'), tween(vb, { x: b[0], y: b[1] }, 0.17, 'back')]);
      busy = false; return;
    }
    if (level.weekly || level.hard) weeklyReplay.push([a[0], a[1], b[0], b[1]]);
    if (firstLesson()) {
      save.tutorialDone = 1;
      persist();
      hideTutorialTip();
      track('tutorial_complete', { level: 1, mode: 'normal' });
    }
    if (level.hook) { f1Hand(false); if (tutorialMove) { tutorialMove = null; hideTutorialTip(); } hint = null; }
    if (tutorialMove) {
      tutorialMove = null; hint = null; save.tutorialDone = 1; persist();
      hideTutorialTip();
      showPraise(T('tutorial.done'), 'info');
      track('tutorial_complete', { level: 1, mode: 'normal' });
    }
    praiseLevel = 0;
    renderHUD();
    if (start.combo) comboFx(start);
    await play(LR.resolve(state, start));
    await beetleIntro();
    await afterMove();
  }

  // Escaravelho Dourado (quadrado 2x2): na 1ª vez que um nasce no tabuleiro, um cartão curto explica (como os outros especiais).
  // Fecha pelo botão; se outra janela tomar o lugar (pausa, voltar do Android), o jogo segue do mesmo jeito.
  const BEETLE_PAGE = 'assets/escaravelho/tutorial/p-escaravelho.webp', BEETLE_ICON = 'assets/escaravelho/tutorial/icone-escaravelho.webp';
  function beetleIntro() {
    if (save.beetleTut || !state || !level || level.hook || level.rescue || state.cursed || state.moves <= 0 || LR.isWon(state)) return Promise.resolve();
    let on = false;
    for (const row of state.grid) for (const p of row) if (p && p.special === 'beetle') on = true;
    if (!on) return Promise.resolve();
    save.beetleTut = 1; persist();
    return new Promise((done) => {
      const card = openModal('<h2 class="metal">' + T('beetle.name') + '</h2><div class="orn"><i></i></div>' +
        '<img class="bt-img" alt="" src="' + BEETLE_PAGE + '">' +
        '<ul class="tut-list">' + T('tut.beetle').split('|').map((t) => '<li>' + t + '</li>').join('') + '</ul>' +
        '<div class="btns"><button class="btn" id="mBeetleOk" type="button">' + T('beetle.ok') + '</button></div>');
      card.classList.add('beetle-tut');
      let iv = 0;
      const end = () => { clearInterval(iv); done(); };
      card.querySelector('#mBeetleOk').onclick = () => { Sound.play('click'); closeModal(); end(); };
      iv = setInterval(() => { if ($('modal').hidden || !card.querySelector('#mBeetleOk')) end(); }, 250);
    });
  }

  async function play(gen) { for (const ev of gen) await handle(ev); }
  function handle(ev) {
    if (ev.type === 'clear') { runStats.cascade = Math.max(runStats.cascade, ev.cascade || 0); runStats.specials += (ev.created || []).length; return onClear(ev); }
    if (ev.type === 'gates') return onGates(ev);
    if (ev.type === 'phase2') return onPhase2();
    if (ev.type === 'revived') { Sound.play('barrel'); addShake(0.7); showPraise(T('boss.revived'), 'banner'); return wait(0.7); }
    if (ev.type === 'flood') { Sound.play(ev.drained ? 'sand' : 'click'); buzz(15); return wait(0.25); }
    if (ev.type === 'spin') { Sound.play('rock'); addShake(0.5); showPraise(T('spin.now'), 'info'); return wait(0.3); }
    if (ev.type === 'batdark') { Sound.play('create'); bossAnims[ev.idx] = { type: 'fly', t0: now, from: ev.from ? [cellX(ev.from[0]), cellY(ev.from[1])] : null }; return wait(0.4); }
    if (ev.type === 'fall') return onFall(ev);
    if (ev.type === 'collect') return onCollect(ev);
    if (ev.type === 'drain') return onDrain(ev);
    if (ev.type === 'pour') return onPour(ev);
    if (ev.type === 'water') return onWater(ev);
    if (ev.type === 'shuffle') return onShuffle();
    if (ev.type === 'convert') return onConvert(ev);
    if (ev.type === 'bossland') { bossAnims[ev.idx] = null; return Promise.resolve(); }
    if (ev.type === 'bossflee') return onBossFlee(ev);
    if (ev.type === 'bossclaw') return onBossClaw(ev);
    if (ev.type === 'bosseat') return onBossEat(ev);
    if (ev.type === 'bossswap') return onBossSwap(ev);
    if (ev.type === 'bossspit') return onBossSpit(ev);
    if (ev.type === 'bossweb') return onBossWeb(ev);
    if (ev.type === 'cocoontick') return onCocoonTick(ev);
    if (ev.type === 'bossmove') return onBossMove(ev);
    if (ev.type === 'mossgrow') return onMossGrow(ev);
    if (ev.type === 'bombtick') return onBombTick(ev);
    if (ev.type === 'thiefclimb') return onThiefClimb(ev);
    if (ev.type === 'storm') return onStorm(ev);
    if (ev.type === 'cavein') return onCavein(ev);
    return Promise.resolve();
  }

  const WAVE = 0.085;
  async function onClear(ev) {
    if (ev.kind !== 'armed') Sound.play('match', ev.cascade);
    if (ev.removed.length) Sound.play('glass', Math.min(3, 1 + Math.floor(ev.removed.length / 6) + (ev.blasts.length ? 1 : 0)));
    buzz(ev.blasts.length ? 35 : 12);
    if (level.hook) later(0.1, () => f1Hit(ev.removed));
    for (const b of ev.blasts) later(b.wave * WAVE, () => blastFx(b));
    for (const r of ev.removed) {
      const d = r.wave * WAVE;
      const v = vis.get(r.piece.id) || { x: r.x, y: r.y, s: 1, a: 1, sq: 0 };
      vis.delete(r.piece.id);
      dying.push({ p: r.piece, v: { x: r.x, y: r.y, s: v.s, a: 1, sq: 0 }, t: -d, dur: 0.26 });
      later(d + 0.06, () => (r.piece.kind === 'pebble' ? pedraCai(r.x, r.y, 5) : burst(r.x, r.y, r.piece)));
    }
    let rockSnd = false, sandSnd = false, vineSnd = false;
    for (const r of ev.rocks) later(r.wave * WAVE, () => {
      dust(r.x, r.y);
      if (!rockSnd) { rockSnd = true; Sound.play('rock'); }
      if (r.dead) { vis.delete(r.p.id); dying.push({ p: Object.assign({}, r.p, { hp: 1 }), v: { x: r.x, y: r.y, s: 1, a: 1, sq: 0 }, t: 0, dur: 0.25 }); }
      else { const v = V(r.p, r.x, r.y); v.s = 1.15; tween(v, { s: 1 }, 0.22, 'back'); }
    });
    for (const s of ev.sand) later(s.wave * WAVE + 0.04, () => { sandPuff(s.x, s.y); if (!sandSnd) { sandSnd = true; Sound.play('sand'); } });
    for (const c of ev.clocks || []) later(0.05, () => { floats.push({ x: cellX(c.x), y: cellY(c.y), text: '+2', num: 2, color: '#8ff3ea', t: 0 }); sparks(c.x, c.y, 14, '#7ff3ea'); Sound.play('star', 2); later(0.15, renderHUD); });
    for (const s of ev.vines) later(s.wave * WAVE, () => { leaves(s.x, s.y); if (!vineSnd) { vineSnd = true; Sound.play('vine'); } });
    for (const c of ev.created) {
      const v = V(c.piece, c.x, c.y);
      v.s = 0;
      later(ev.waves * WAVE + 0.05, () => { tween(v, { s: 1 }, 0.32, 'back'); ring(c.x, c.y, 'rgba(255,220,120,0.9)', 1.1); Sound.play('create'); if (c.piece.special === 'beetle') beetleGlow(c.x, c.y, 0.7); });
    }
    if (ev.score > 0 && ev.removed.length && !level.rescue) {
      let sx = 0, sy = 0; const colorCount = {};
      for (const r of ev.removed) { sx += r.x; sy += r.y; if (r.piece.color != null) colorCount[r.piece.color] = (colorCount[r.piece.color] || 0) + 1; }
      const top = Object.keys(colorCount).sort((a, b) => colorCount[b] - colorCount[a])[0];
      const g = top != null ? ART.GEMS[+top] : null;
      floats.push({ x: cellX(sx / ev.removed.length), y: cellY(sy / ev.removed.length), text: '+' + ev.score, num: ev.score, color: g ? ART.hsl(g.h, g.s, Math.max(62, g.l + 22)) : '#ffe08a', t: 0 });
    }
    if (ev.cascade >= 7) praise(3); else if (ev.cascade >= 5) praise(2); else if (ev.cascade >= 3) praise(1);
    for (const b of ev.bosses || []) bossHit(b);
    // ídolo: combinação comum ou golpe durante o escudo só faz o escudo de runas brilhar
    for (const im of ev.immune || []) { bossFlash[im.idx] = now; later(0.05, () => Sound.play('click')); }
    if (level.rescue) rgCombo(ev);
    later(0.12, renderHUD);
    await wait(0.2 + ev.waves * WAVE + ((ev.bosses || []).length ? 0.35 : 0));
  }

  // ---------- chefes (escaravelho, onça, ídolo, serpente) ----------
  // bossAnims[i]: null = parado | hit (golpe no lugar) → fly (vai até a joia nova) | dead (quebra) | gone
  //               claw (onça cravando a garra) | slide (serpente rastejando 1 casa)
  // bossFlash[i] = instante em que o escudo de runas do ídolo brilhou (golpe que não pegou)
  let bossAnims = [], bossFlash = [];
  let threads = []; // fios da aranha (x0,y0 -> x1,y1 em casas, t0 = início)
  let bombTick = {}; // id da joia amaldiçoada -> hora da última contagem (pisca)
  let mossC = null;
  function mossSprite(im) {
    if (mossC || !im || !im.naturalWidth) return mossC;
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(140,235,110,0.42)'; x.fillRect(0, 0, c.width, c.height);
    return (mossC = c);
  }

  // ---------- Kukulkán articulado (15/10) ----------
  // Montado em peças vistas de cima (cabeça, anéis do corpo, cauda de penas) sobre um caminho:
  // cabeça → cauda (as 2 casas que valem golpe) → casas por onde ela passou (só as penas da cauda chegam lá).
  // Ondula de lado o tempo todo: serpenteia mesmo parada. serpTrail[i] = casas antigas atrás da cauda (mais nova primeiro).
  let serpTrail = [];
  function serpPolyline(i, head, tail) {
    const pts = [head, tail];
    for (const [x, y] of serpTrail[i] || []) {
      const last = pts[pts.length - 1], p = [cellX(x), cellY(y)];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > cs * 1.2) break; // rastro só vale se for contínuo
      pts.push(p);
    }
    // prolonga reto pra sempre ter caminho pra cauda
    const a = pts[pts.length - 2], b = pts[pts.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    pts.push([b[0] + (b[0] - a[0]) / d * cs * 2, b[1] + (b[1] - a[1]) / d * cs * 2]);
    // arredonda as curvas de 90° (Chaikin, mantendo cabeça e ponta)
    let out = pts;
    for (let k = 0; k < 2; k++) {
      const n = [out[0]];
      for (let j = 0; j < out.length - 1; j++) {
        const p = out[j], q = out[j + 1];
        if (j > 0) n.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25]);
        if (j < out.length - 2) n.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]);
      }
      n.push(out[out.length - 1]); out = n;
    }
    return out;
  }
  // ponto a 's' px da cabeça ao longo do caminho
  function serpAt(pts, s) {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s <= L || k === pts.length - 2) { const f = L ? s / L : 0; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
      s -= L;
    }
    return pts[0];
  }
  // ponto com a ondulação: parada na cabeça e na casa da cauda, livre nas penas
  function serpWave(pts, s) {
    const p = serpAt(pts, s), q = serpAt(pts, s + cs * 0.1);
    let dx = p[0] - q[0], dy = p[1] - q[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const u = s / cs, env = u < 1 ? Math.sin(Math.PI * u) : Math.min(1, (u - 1) * 1.6);
    const o = 0; // 17/10 (pedido dele): parada de verdade, sem ondular (era cs * 0.1 * env * Math.sin(now * 4.2 - u * 3.4))
    return [p[0] - dy * o, p[1] + dx * o];
  }
  // ângulo (apontando pra cabeça) no trecho em volta de s
  function serpAngle(pts, s) {
    const a = serpWave(pts, Math.max(0, s - cs * 0.15)), b = serpWave(pts, s + cs * 0.15);
    return Math.atan2(a[1] - b[1], a[0] - b[0]);
  }
  // desenha uma peça girada; pivô em pivotX (fração da largura). Virada pra esquerda espelha na vertical pra luz ficar em cima
  // clipFrom (opcional): só desenha da fração clipFrom da largura pra frente (o crânio por cima do corpo, sem a crista)
  function drawSerpPart(im, x, y, ang, w, pivotX, clipFrom) {
    const h = w * im.naturalHeight / im.naturalWidth;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (Math.cos(ang) < 0) ctx.scale(1, -1);
    if (clipFrom != null) { ctx.beginPath(); ctx.rect(-w * pivotX + w * clipFrom, -h, w, h * 2); ctx.clip(); }
    ctx.drawImage(im, -w * pivotX, -h / 2, w, h);
    ctx.restore();
  }
  function drawSerpent(boss, i, an, K) {
    const seg = nodeImgObj(K.seg), headIm = nodeImgObj(K.head), roarIm = nodeImgObj(K.roar), tailIm = nodeImgObj(K.tail);
    if (!seg || !headIm || !tailIm) return null;
    const toScreen = (cs2) => cs2.map(([x, y]) => [cellX(x), cellY(y)]);
    let head, tail, alpha = 1, scale = 1, roar = false;
    const live = boss.hp > 0 ? bossScreenCells(boss) : [];
    if (an && an.type === 'hit' && an.cells && an.cells.length === 2) {
      // golpe: ruge e treme no lugar antigo
      [head, tail] = toScreen(an.cells); roar = true;
      scale = 1 + 0.08 * Math.sin(Math.min(1, (now - an.t0) / 0.35) * Math.PI);
    } else if (an && an.type === 'fly') {
      // mergulha no lugar antigo e emerge no novo
      const q = Math.min(1, (now - an.t0) / 0.6);
      if (q < 0.5 && an.cells && an.cells.length === 2) { [head, tail] = toScreen(an.cells); alpha = 1 - q * 2; scale = 1 - q * 0.5; }
      else if (live.length === 2) { [head, tail] = live; alpha = q * 2 - 1; scale = 0.75 + 0.25 * alpha; }
      if (q >= 1) bossAnims[i] = null;
    } else if (an && an.type === 'slide' && live.length === 2 && an.from.length === 2) {
      const q = Math.min(1, (now - an.t0) / 0.3), e = q * q * (3 - 2 * q);
      head = [an.from[0][0] + (live[0][0] - an.from[0][0]) * e, an.from[0][1] + (live[0][1] - an.from[0][1]) * e];
      tail = [an.from[1][0] + (live[1][0] - an.from[1][0]) * e, an.from[1][1] + (live[1][1] - an.from[1][1]) * e];
      if (q >= 1) bossAnims[i] = null;
    } else if (live.length === 2) [head, tail] = live;
    if (!head || alpha <= 0.01) return 'hide'; // no meio do mergulho: nada na tela (nem as vidas)
    // sibilo de vez em quando: abre a boca por um instante
    // (sem o sibilo aleatório de antes: boca só abre quando ela apanha)
    const pts = serpPolyline(i, head, tail);
    ctx.save(); ctx.globalAlpha = alpha;
    // marca as 2 casas que valem golpe: brilho de jade pulsando por baixo
    const pulse = 0.35 + 0.2 * Math.sin(now * 3);
    for (const [cx, cy] of [head, tail]) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.62);
      g.addColorStop(0, 'rgba(80,240,200,' + pulse + ')'); g.addColorStop(1, 'rgba(80,240,200,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs, cy - cs, cs * 2, cs * 2);
    }
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = cs * 0.18; ctx.shadowOffsetY = cs * 0.07;
    const S = scale;
    // cabeça: balança de leve; ruge no golpe e de vez em quando. A crista de penas fica por baixo do corpo
    const aH = serpAngle(pts, cs * 0.1);
    const hIm = roar && roarIm ? roarIm : headIm, hW = cs * 2.1 * S * (roar ? 1.05 : 1);
    drawSerpPart(hIm, head[0], head[1], aH, hW, 0.8);
    // cauda de penas (balança um pouco além da ondulação)
    const sT = cs * 1.25;
    const pT = serpWave(pts, sT), aT = serpAngle(pts, sT + cs * 0.6);
    drawSerpPart(tailIm, pT[0], pT[1], aT, cs * 2.3 * S, 0.97);
    // anéis do corpo, de trás pra frente
    for (const u of [1.15, 0.8, 0.45]) {
      const p = serpWave(pts, cs * u), breathe = 1;
      drawSerpPart(seg, p[0], p[1], serpAngle(pts, cs * u), cs * 1.15 * S * breathe, 0.5);
    }
    // crânio de novo por cima do pescoço
    drawSerpPart(hIm, head[0], head[1], aH, hW, 0.8, 0.62);
    ctx.restore();
    return [head[0], head[1] - cs * 0.62];
  }
  // penas soltas voando (golpe na serpente)
  function feathers(x, y) {
    const px = cellX(x), py = cellY(y);
    for (let k = 0; k < 7; k++) {
      parts.push({ type: 'leaf', x: px, y: py, vx: (Math.random() - 0.5) * cs * 4, vy: -cs * (1.2 + Math.random() * 2), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9,
        size: cs * 0.14, color: ['#2fbf86', '#1f8f66', '#d9b04c'][k % 3], life: 0, max: 1.1 });
    }
  }
  // centro de um grupo de pontos já em coordenadas de tela
  const midOf = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
  // brilho em volta de cada chefe (marca que é o chefe)
  const BOSS_GLOW = { scarab: '255,196,70', jaguar: '90,255,150', statue: '70,235,220', serpent: '80,240,200', boa: '215,190,90', monkey: '235,180,110', frog: '110,235,90', onca: '255,170,60', spider: '120,240,170' };
  function bossHit(b) {
    const boss = state.bosses[b.idx], kind = (boss && boss.kind) || 'scarab';
    const cells = b.cells && b.cells.length ? b.cells : [b.from];
    const from = midOf(cells.map(([x, y]) => [cellX(x), cellY(y)]));
    Sound.play('rock'); buzz([40, 30, 60]); addShake(kind === 'statue' ? 0.8 : 0.5);
    for (const [cx, cy] of cells) ring(cx, cy, 'rgba(255,215,110,0.95)', 1.4);
    if (kind === 'serpent') { for (const [cx, cy] of cells) feathers(cx, cy); serpTrail[b.idx] = []; }
    bossAnims[b.idx] = { type: 'hit', t0: now, from, cells };
    if (b.dead) {
      later(0.35, () => { bossAnims[b.idx] = { type: 'dead', t0: now, from }; Sound.play('glass', 3); praise(state.bosses.every((x) => x.hp <= 0) ? 3 : 2); });
      later(1.4, () => { if (bossAnims[b.idx] && bossAnims[b.idx].type === 'dead') bossAnims[b.idx] = { type: 'gone' }; });
    } else if (kind === 'statue') {
      // o ídolo não sai do lugar: depois do golpe ergue o escudo de runas
      later(0.4, () => { if (bossAnims[b.idx] && bossAnims[b.idx].type === 'hit') bossAnims[b.idx] = null; bossFlash[b.idx] = now; Sound.play('create'); });
    } else later(0.35, () => { bossAnims[b.idx] = { type: 'fly', t0: now, from, cells }; Sound.play('create'); });
  }
  // escaravelho que ficou 3 jogadas sem apanhar foge voando
  function onBossFlee(ev) {
    if (!ev.from) return Promise.resolve();
    bossAnims[ev.idx] = { type: 'fly', t0: now, from: [cellX(ev.from[0]), cellY(ev.from[1])] };
    Sound.play('create');
    return wait(0.45);
  }
  // onça crava a garra: as joias perto dela viram pedra com a marca verde
  async function onBossClaw(ev) {
    bossAnims[ev.idx] = { type: 'claw', t0: now, from: ev.from ? [cellX(ev.from[0]), cellY(ev.from[1])] : null };
    Sound.play('rock'); buzz([30, 40, 30]); addShake(0.45);
    ev.cells.forEach(([x, y], k) => {
      const p = state.grid[y][x];
      if (!p) return;
      const v = V(p, x, y); v.s = 0;
      later(0.15 + k * 0.12, () => { tween(v, { s: 1 }, 0.3, 'back'); ring(x, y, 'rgba(90,255,140,0.95)', 1.2); dust(x, y); Sound.play('rock'); });
    });
    later(0.55, () => { if (bossAnims[ev.idx] && bossAnims[ev.idx].type === 'claw') bossAnims[ev.idx] = null; });
    await wait(0.75);
  }
  // macaco troca 2 joias: as duas cruzam em arco até o lugar novo (o motor já trocou na grade)
  // sapo cospe gosma: as joias perto dele viram bolhas verdes presas (2 camadas)
  async function onBossSpit(ev) {
    bossAnims[ev.idx] = { type: 'eat', t0: now, from: ev.from ? [cellX(ev.from[0]), cellY(ev.from[1])] : null };
    Sound.play('vine'); buzz([25, 30, 25]); addShake(0.3);
    ev.cells.forEach(([x, y], k) => {
      const p = state.grid[y][x];
      if (!p) return;
      const v = V(p, x, y); v.s = 0;
      later(0.2 + k * 0.12, () => { tween(v, { s: 1 }, 0.3, 'back'); ring(x, y, 'rgba(110,235,90,0.95)', 1.2); leaves(x, y); Sound.play('rock'); });
    });
    later(0.75, () => { if (bossAnims[ev.idx] && bossAnims[ev.idx].type === 'eat') bossAnims[ev.idx] = null; });
    await wait(0.8);
  }
  // aranha embrulha uma joia: o fio desce dela até a casa e o casulo aparece
  async function onBossWeb(ev) {
    bossAnims[ev.idx] = { type: 'eat', t0: now, from: ev.from ? [cellX(ev.from[0]), cellY(ev.from[1])] : null };
    Sound.play('vine'); buzz([20, 30, 20]); addShake(0.2);
    ev.cells.forEach(([x, y], k) => {
      const p = state.grid[y][x];
      if (!p) return;
      const v = V(p, x, y); v.s = 0;
      if (ev.from) threads.push({ x0: ev.from[0], y0: ev.from[1], x1: x, y1: y, t0: now + 0.1 + k * 0.1 });
      later(0.3 + k * 0.1, () => { tween(v, { s: 1 }, 0.3, 'back'); ring(x, y, 'rgba(235,240,255,0.95)', 1.2); dust(x, y); Sound.play('rock'); });
    });
    later(0.75, () => { if (bossAnims[ev.idx] && bossAnims[ev.idx].type === 'eat') bossAnims[ev.idx] = null; });
    await wait(0.8);
  }
  // fim da jogada: casulos contam; o que zera eclode (filhotes!) e custa movimentos
  async function onCocoonTick(ev) {
    for (const [x, y] of ev.ticks) { const p = state.grid[y][x]; if (p) bombTick[p.id] = now; }
    if (ev.ticks.length) Sound.play('click');
    if (ev.hatched.length) {
      Sound.play('barrel'); buzz([60, 40, 60]); addShake(0.6);
      for (const h of ev.hatched) {
        const v = V(h.piece, h.x, h.y); v.s = 0;
        tween(v, { s: 1 }, 0.35, 'back'); ring(h.x, h.y, 'rgba(255,90,70,0.95)', 1.6); dust(h.x, h.y);
        floats.push({ x: cellX(h.x), y: cellY(h.y), text: '-2', num: 2, color: '#ff8a7a', t: 0 });
      }
      later(0.1, renderHUD);
      await wait(0.7);
    } else await wait(0.15);
  }
  async function onBossSwap(ev) {
    bossAnims[ev.idx] = { type: 'eat', t0: now };
    Sound.play('swap'); buzz([20, 40, 20]);
    for (const [to, fromC, lift] of [[ev.a, ev.b, -1], [ev.b, ev.a, 1]]) {
      const p = state.grid[to[1]][to[0]];
      if (!p) continue;
      const v = V(p, fromC[0], fromC[1]); v.x = fromC[0]; v.y = fromC[1];
      const x0 = fromC[0], y0 = fromC[1];
      anim(0.45, (q) => { const e = q * q * (3 - 2 * q); v.x = x0 + (to[0] - x0) * e; v.y = y0 + (to[1] - y0) * e + Math.sin(q * Math.PI) * 0.6 * lift; });
    }
    later(0.75, () => { if (bossAnims[ev.idx] && bossAnims[ev.idx].type === 'eat') bossAnims[ev.idx] = null; });
    await wait(0.6);
  }
  // jiboia engole: abre a boca e a joia vizinha vira bolo de pedra
  async function onBossEat(ev) {
    bossAnims[ev.idx] = { type: 'eat', t0: now };
    Sound.play('create'); buzz([40, 30, 40]); addShake(0.3);
    ev.cells.forEach(([x, y]) => {
      const p = state.grid[y][x];
      if (!p) return;
      const v = V(p, x, y); v.s = 0;
      later(0.3, () => { tween(v, { s: 1 }, 0.35, 'back'); ring(x, y, 'rgba(215,190,90,0.95)', 1.1); dust(x, y); Sound.play('rock'); });
    });
    later(0.75, () => { if (bossAnims[ev.idx] && bossAnims[ev.idx].type === 'eat') bossAnims[ev.idx] = null; });
    await wait(0.8);
  }
  // serpente rasteja: anima da posição antiga (cabeça, cauda) até a nova
  function onBossMove(ev) {
    // a cauda antiga vira rastro: as penas da cauda seguem por onde o corpo passou
    if (ev.from && ev.from[1]) serpTrail[ev.idx] = [ev.from[1]].concat(serpTrail[ev.idx] || []).slice(0, 3);
    bossAnims[ev.idx] = { type: 'slide', t0: now, from: ev.from.map(([x, y]) => [cellX(x), cellY(y)]) };
    return wait(0.32);
  }
  // casas do chefe na tela (acompanham as joias caindo); a serpente vem como [cabeça, cauda]
  function bossScreenCells(b) {
    return LR.bossCells(state, b).map(([x, y]) => {
      const p = state.grid[y][x], v = p && vis.get(p.id);
      return v ? [cellX(v.x), cellY(v.y)] : [cellX(x), cellY(y)];
    });
  }
  function drawThreads() {
    threads = threads.filter((t) => now - t.t0 < 0.9);
    for (const t of threads) {
      const q = (now - t.t0) / 0.9; if (q < 0) continue;
      const grow = Math.min(1, q / 0.3), fade = q > 0.6 ? 1 - (q - 0.6) / 0.4 : 1;
      const x0 = cellX(t.x0), y0 = cellY(t.y0), x1 = x0 + (cellX(t.x1) - x0) * grow, y1 = y0 + (cellY(t.y1) - y0) * grow;
      ctx.save(); ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = '#f2f6ff'; ctx.lineWidth = Math.max(2, cs * 0.05); ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(200,220,255,0.9)'; ctx.shadowBlur = cs * 0.2;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + cs * 0.25, (y0 + y1) / 2 + cs * 0.2, x1, y1); ctx.stroke(); ctx.restore();
    }
  }
  function drawBosses() { drawThreads(); state.bosses.forEach((b, i) => drawBoss(b, i)); drawBossBar(); }

  // ---------- barra de vida dos chefes (15/10) ----------
  // Uma barra só no topo do tabuleiro, no lugar das vidas em cima de cada bicho: moldura de pedra com o retrato
  // do chefe no medalhão, ouro líquido verde que vira vermelho no fim, desce suave e racha a cada golpe.
  // Vários chefes (escaravelhos) = soma das vidas. Canal e medalhão em px da moldura (926x211).
  const HPB = { w: 926, h: 211, cx0: 205, cx1: 872, cy0: 66, cy1: 136, mx: 112, my: 100, mr: 58 };
  let barShown = null, barHp = null, barHitT = -9;
  const hasBossBar = () => !!(nodeImgObj('hpbar') && nodeImgObj('hpgreen'));
  function drawBossBar() {
    const frame = nodeImgObj('hpbar'), green = nodeImgObj('hpgreen'), red = nodeImgObj('hpred'), crack = nodeImgObj('hpcrack');
    if (!frame || !green || !state.bosses.length) return;
    const max = state.bosses.reduce((a, b) => a + b.max, 0), hp = state.bosses.reduce((a, b) => a + Math.max(0, b.hp), 0);
    if (barHp != null && hp < barHp) barHitT = now;
    barHp = hp;
    const target = max ? hp / max : 0;
    barShown = barShown == null ? target : barShown + (target - barShown) * Math.min(1, lastDt * 6);
    const hitQ = Math.max(0, 1 - (now - barHitT) / 0.6);
    const bw = cs * 5.6, bh = bw * HPB.h / HPB.w, k = bw / HPB.w;
    const bx = ox + cs * 4 - bw / 2 + (hitQ ? (Math.random() - 0.5) * cs * 0.12 * hitQ : 0), by = oy - bh - cs * 0.02;
    // canal: ouro líquido cortado na largura da vida
    // a moldura vem com o canal pintado de preto: desenha ela primeiro e o líquido por cima, dentro do filete de ouro
    ctx.drawImage(frame, bx, by, bw, bh);
    const ins = 5 * k, chX = bx + HPB.cx0 * k + ins, chY = by + HPB.cy0 * k + ins, chW = (HPB.cx1 - HPB.cx0) * k - ins * 2, chH = (HPB.cy1 - HPB.cy0) * k - ins * 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(chX, chY, chW * barShown, chH); ctx.clip();
    ctx.drawImage(green, chX, chY, chW, chH);
    const redA = red ? Math.max(0, Math.min(1, (0.5 - barShown) / 0.18)) : 0;
    if (redA > 0) { ctx.globalAlpha = redA; ctx.drawImage(red, chX, chY, chW, chH); ctx.globalAlpha = 1; }
    // brilho correndo pelo líquido
    const sx = chX + ((now * 0.35) % 1.4 - 0.2) * chW, gl = ctx.createLinearGradient(sx - chH, 0, sx + chH, 0);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,250,220,0.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(chX, chY, chW, chH);
    ctx.restore();
    // retrato do chefe no medalhão
    const K = BOSS_SPR[state.bosses[0].kind || 'scarab'], face = nodeImgObj(K.idle);
    if (face) {
      const mx = bx + HPB.mx * k, my = by + HPB.my * k, r = HPB.mr * k;
      ctx.save(); ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#0b1310'; ctx.fillRect(mx - r, my - r, r * 2, r * 2);
      const fw = r * 2.3, fh = fw * face.naturalHeight / face.naturalWidth, pop = 1 + 0.15 * hitQ;
      ctx.drawImage(face, mx - fw * pop / 2, my - fh * pop / 2, fw * pop, fh * pop);
      ctx.restore();
    }
    // nome do chefe pintado (Solar) sobre a faixa de glifos de cima da moldura
    const nm = I18N.lang === 'pt' && nodeImgObj('name_' + (state.bosses[0].kind || 'scarab'));
    if (nm) {
      let nh = cs * 0.46, nw = nh * nm.naturalWidth / nm.naturalHeight;
      const maxW = chW * 0.95; if (nw > maxW) { nh *= maxW / nw; nw = maxW; }
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = cs * 0.15;
      ctx.drawImage(nm, chX + chW / 2 - nw / 2, by + HPB.cy0 * k * 0.42 - nh / 2, nw, nh);
      ctx.restore();
    }
    else {
      // outros idiomas (ou sem arte): o jogo escreve o nome em ouro, no mesmo lugar, sem imagem nova
      drawBossName(state.bosses[0].kind || 'scarab', chX + chW / 2, by + HPB.cy0 * k * 0.42, cs * 0.38, chW * 0.95);
    }
    // racha no ponto onde a vida caiu
    if (hitQ > 0 && crack) {
      const cw = chH * 2.4 * (1 + (1 - hitQ) * 0.3);
      ctx.save(); ctx.globalAlpha = hitQ; ctx.drawImage(crack, chX + chW * target - cw / 2, chY + chH / 2 - cw / 2, cw, cw); ctx.restore();
    }
  }
  // ---------- Onça em partes (15/10) ----------
  // Peças recortadas da mesma folha do Gemini, então todas têm a mesma escala: as medidas abaixo são px da folha,
  // relativos ao canto do tronco. Cada peça = [ponto no tronco x, y, pivô na peça x, y]. A arte olha pra direita.
  const JAG = { span: 823, cx: 160, cy: 190, head: [385, 45, 30, 85], legF: [320, 150, 54, 33], legB: [95, 150, 60, 40], tail: [20, 70, 12, 32] };
  function jagPart(im, at, ang, mirror) {
    ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(ang); if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(im, -at[2], -at[3]); ctx.restore();
  }
  // desenha a onça na origem atual; pose = idle | hit | leap | claw | intro, q = progresso da pose (0-1)
  function drawJaguar(K, sc, pose, q, i, flip) {
    const torso = nodeImgObj(K.torso), head = nodeImgObj(K.head), roarIm = nodeImgObj(K.roar), tail = nodeImgObj(K.tail),
      legF = nodeImgObj(K.legF), legB = nodeImgObj(K.legB);
    if (!torso || !head || !tail || !legF || !legB) return false;
    const k = cs * 2.8 * sc / JAG.span, s = Math.sin(Math.min(1, Math.max(0, q)) * Math.PI);
    const breathe = Math.sin(now * 2.4 + i);
    let headA = Math.sin(now * 1.7 + i) * 0.04, legFA = Math.sin(now * 1.3 + i) * 0.04, legBA = -legFA;
    let tailA = 0.35 + Math.sin(now * 2.2 + i) * 0.18, roar = ((now + i * 1.3) % 6) < 0.5;
    if (pose === 'hit') { roar = true; headA -= 0.15 * s; }
    else if (pose === 'leap') { legFA = -0.75; legBA = 0.6; tailA = 0.05; headA = -0.05; }
    else if (pose === 'claw') { roar = true; legFA = -1.3 * s; headA -= 0.12 * s; tailA += 0.3 * s; }
    else if (pose === 'intro') { roar = q > 0.15 && q < 0.85; const r = roar ? Math.sin((q - 0.15) / 0.7 * Math.PI) : 0; headA -= 0.2 * r; legFA -= 0.35 * r; tailA += 0.4 * r; }
    ctx.save(); ctx.scale(flip ? -k : k, k); ctx.translate(-JAG.cx, -JAG.cy);
    jagPart(tail, JAG.tail, tailA, true);
    jagPart(legB, JAG.legB, legBA);
    jagPart(legF, JAG.legF, legFA);
    // tronco respira (escala só na altura, a partir da barriga)
    ctx.save(); ctx.translate(0, torso.naturalHeight); ctx.scale(1, 1 + 0.015 * breathe); ctx.drawImage(torso, 0, -torso.naturalHeight); ctx.restore();
    jagPart(roar && roarIm ? roarIm : head, JAG.head, headA);
    // garrada: rastro verde passando na frente da pata
    const claw = pose === 'claw' && nodeImgObj(K.claw);
    if (claw && s > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = s; ctx.shadowColor = 'transparent';
      ctx.translate(470 + q * 140, 250); ctx.rotate(-0.35); const cw = claw.naturalWidth * (0.6 + 0.6 * q);
      ctx.drawImage(claw, -cw / 2, -cw * claw.naturalHeight / claw.naturalWidth / 2, cw, cw * claw.naturalHeight / claw.naturalWidth);
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  // ---------- entrada do chefe (15/10) ----------
  // Depois do "FASE N": tela escurece, o chefe aparece grande no meio com o nome pintado, ruge (a onça) e some.
  const INTRO_DUR = 2;
  let intro = null;
  function drawIntro() {
    if (!intro || now < intro.t0) return;
    const q = (now - intro.t0) / INTRO_DUR;
    if (q >= 1) { intro = null; return; }
    const kind = intro.kind, K = BOSS_SPR[kind];
    const vis1 = Math.max(0, Math.min(1, q / 0.12, (1 - q) / 0.15));
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,' + 0.62 * vis1 + ')'; ctx.fillRect(0, 0, W, H);
    // entra com um tranco (passa um pouco do tamanho e volta) e encolhe na saída
    const pin = Math.min(1, q / 0.15), pop = pin < 1 ? 0.6 + 0.55 * Math.sin(pin * Math.PI * 0.75) : 1, out = q > 0.85 ? 1 - (q - 0.85) / 0.15 * 0.3 : 1;
    const bw = Math.min(W * 0.85, 520), cy = H * 0.4, sh = intro.hitT && now - intro.hitT < 0.4 ? (Math.random() - 0.5) * cs * 0.15 : 0;
    ctx.globalAlpha = vis1;
    ctx.translate(W / 2 + sh, cy);
    ctx.shadowColor = 'rgba(' + BOSS_GLOW[kind] + ',0.8)'; ctx.shadowBlur = cs * 0.5;
    if (!(kind === 'jaguar' && drawJaguar(K, bw / (cs * 2.8) * pop * out, 'intro', q, 0, false))) {
      const im = nodeImgObj(K.idle);
      if (im) { const w = bw * 0.7 * pop * out, h = w * im.naturalHeight / im.naturalWidth; ctx.drawImage(im, -w / 2, -h / 2, w, h); }
    }
    ctx.restore();
    const nm = I18N.lang === 'pt' && nodeImgObj('name_' + kind);
    if (!nm) {
      ctx.save(); ctx.globalAlpha = Math.min(1, Math.max(0, (q - 0.1) / 0.2)) * vis1;
      drawBossName(kind, W / 2, H * 0.62, cs * 0.9, Math.min(W * 0.86, 480));
      ctx.restore();
    }
    if (nm) {
      const nq = Math.min(1, Math.max(0, (q - 0.1) / 0.2)), nw = Math.min(W * 0.8, 460) * (1.3 - 0.3 * nq), nh = nw * nm.naturalHeight / nm.naturalWidth;
      ctx.save(); ctx.globalAlpha = nq * vis1; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = cs * 0.2;
      ctx.drawImage(nm, W / 2 - nw / 2, H * 0.62 - nh / 2, nw, nh); ctx.restore();
    }
  }
  function startIntro(L) {
    const kind = bossKindOf(L);
    intro = { t0: now + 2.2, kind };
    later(2.2 + 0.3, () => {
      if (!intro) return;
      intro.hitT = now; addShake(0.6); buzz([60, 40, 90]);
      Sound.play(kind === 'jaguar' ? 'roar' : 'barrel');
    });
  }

  function drawBoss(boss, i) {
    const an = bossAnims[i];
    if (an && an.type === 'gone') return;
    const kind = boss.kind || 'scarab', K = BOSS_SPR[kind];
    // Kukulkán: corpo articulado em peças (a morte continua com a explosão de penas pintada)
    if (kind === 'serpent' && !(an && an.type === 'dead')) {
      const at = drawSerpent(boss, i, an, K);
      if (at) { if (at !== 'hide' && boss.hp > 0 && !hasBossBar()) drawBossLives(boss, K, kind, at[0], at[1]); return; }
    }
    const cells = boss.hp > 0 ? bossScreenCells(boss) : [];
    // 18/10: sapo também parado (pedido dele), como o ídolo e a jiboia
    const bob = kind === 'statue' || kind === 'boa' || kind === 'frog' ? 0 :Math.sin(now * 3.2 + i * 2.1) * cs * 0.04;
    let key = K.idle, x = null, y = null, a = 1, sc = 1, dir = null; // dir = cabeça - cauda (serpente)
    if (cells.length) [x, y] = midOf(cells);
    if (kind === 'serpent' && cells.length === 2) dir = [cells[0][0] - cells[1][0], cells[0][1] - cells[1][1]];
    if (an && an.type === 'hit') { key = K.hit; [x, y] = an.from; sc = 1 + 0.12 * Math.sin(Math.min(1, (now - an.t0) / 0.35) * Math.PI); }
    else if (an && an.type === 'fly') {
      const q = Math.min(1, (now - an.t0) / 0.6), e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
      const to = cells.length ? midOf(cells) : an.from;
      key = K.move; x = an.from[0] + (to[0] - an.from[0]) * e; y = an.from[1] + (to[1] - an.from[1]) * e - Math.sin(q * Math.PI) * cs * 1.2; sc = 1.15;
      if (kind === 'serpent') { dir = null; sc = 0.7; } // mergulha enrolada e reaparece longe
      if (q >= 1) bossAnims[i] = null;
    } else if (an && an.type === 'slide') {
      const q = Math.min(1, (now - an.t0) / 0.3), e = q * q * (3 - 2 * q);
      if (cells.length === 2 && an.from.length === 2) {
        const h = [an.from[0][0] + (cells[0][0] - an.from[0][0]) * e, an.from[0][1] + (cells[0][1] - an.from[0][1]) * e];
        const t = [an.from[1][0] + (cells[1][0] - an.from[1][0]) * e, an.from[1][1] + (cells[1][1] - an.from[1][1]) * e];
        x = (h[0] + t[0]) / 2; y = (h[1] + t[1]) / 2; dir = [h[0] - t[0], h[1] - t[1]];
      }
      if (q >= 1) bossAnims[i] = null;
    } else if (an && an.type === 'claw') {
      key = K.move; sc = 1.05 + 0.15 * Math.sin(Math.min(1, (now - an.t0) / 0.5) * Math.PI);
      if (an.from && !cells.length) [x, y] = an.from;
    } else if (an && an.type === 'eat') {
      key = K.eat || K.idle; sc = 1 + 0.14 * Math.sin(Math.min(1, (now - an.t0) / 0.7) * Math.PI);
      if (!cells.length) return;
    } else if (an && an.type === 'dead') { key = K.dead; [x, y] = an.from; const q = Math.min(1, (now - an.t0) / 1); a = 1 - q * q; sc = 1 + q * 0.25; dir = null; }
    else { if (!cells.length || boss.hp <= 0) return; y += bob; }
    if (x == null) return;
    const im = nodeImgObj(key) || nodeImgObj(K.idle);
    if (!im) return;
    // a jiboia cresce um pouco a cada joia engolida
    const grow = kind === 'boa' ? 1 + 0.08 * Math.min(4, boss.meals || 0) : 1;
    const w = cs * K.size * sc * grow, h = w * im.naturalHeight / im.naturalWidth;
    const vert = !!dir && Math.abs(dir[1]) > Math.abs(dir[0]);
    const anchor = kind === 'statue' || kind === 'serpent' ? 0.5 : 0.55;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
    // a arte da serpente olha pra direita: espelha ou gira pra cabeça ficar do lado certo
    if (dir) { if (vert) ctx.rotate(dir[1] > 0 ? Math.PI / 2 : -Math.PI / 2); else if (dir[0] < 0) ctx.scale(-1, 1); }
    ctx.shadowColor = 'rgba(' + BOSS_GLOW[kind] + ',' + (0.65 + 0.25 * Math.sin(now * 4)) + ')'; ctx.shadowBlur = cs * 0.35;
    // onça em partes: olha pro meio do tabuleiro (a pose segue a animação da vez)
    const jagPose = kind === 'jaguar' && key !== K.dead && (!an ? ['idle', 0] : an.type === 'hit' ? ['hit', (now - an.t0) / 0.35]
      : an.type === 'fly' ? ['leap', 0] : an.type === 'claw' ? ['claw', (now - an.t0) / 0.5] : ['idle', 0]);
    const fx = cells.length ? midOf(cells)[0] : x;
    if (!(jagPose && drawJaguar(K, sc, jagPose[0], jagPose[1], i, fx > ox + cs * state.W / 2))) {
      // arte de uma peça só: a vida vem do código. Onça sentada respira e vira a cabeça (balanço leve); aranha treme as pernas e pulsa
      if ((kind === 'onca' || kind === 'spider') && key !== K.dead) {
        const ph = now + i * 1.7, foot = h * (1 - anchor);
        ctx.translate(0, foot);
        if (kind === 'onca') { ctx.rotate(Math.sin(ph * 0.9) * 0.018); ctx.scale(1 + 0.008 * Math.sin(ph * 2.2), 1 + 0.022 * Math.sin(ph * 2.2)); }
        else { ctx.rotate(Math.sin(ph * 7) * 0.012); ctx.scale(1 + 0.02 * Math.sin(ph * 3.1), 1 - 0.018 * Math.sin(ph * 3.1 + 0.6)); }
        ctx.translate(0, -foot);
      }
      ctx.drawImage(im, -w / 2, -h * anchor, w, h);
    }
    ctx.restore();
    // ponto fraco (fases avançadas): anel brilhante da cor que fere o chefe agora, em volta da casa dele (não cobre a joia)
    if (boss.weak != null && boss.hp > 0 && key !== K.dead) {
      const gm = ART.GEMS[boss.weak], pu = 0.5 + 0.5 * Math.sin(now * 4), r = cs * 0.5;
      ctx.save(); ctx.translate(x, y + (kind === 'statue' ? 0 : 0));
      ctx.lineCap = 'round';
      ctx.shadowColor = ART.hsl(gm.h, Math.max(40, gm.s), 62, 1); ctx.shadowBlur = cs * (0.28 + 0.22 * pu);
      ctx.strokeStyle = ART.hsl(gm.h, Math.max(30, gm.s), gm.key === 'diamond' ? 85 : 64, 0.55 + 0.4 * pu);
      ctx.lineWidth = Math.max(3, cs * 0.075);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(now * 1.6); ctx.setLineDash([cs * 0.22, cs * 0.5]); ctx.lineWidth = Math.max(2, cs * 0.05); ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(0, 0, r + cs * 0.06, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // ídolo: escudo de runas girando enquanto protegido, e piscando quando um golpe não pega
    if (kind === 'statue' && key !== K.dead) {
      const fl = bossFlash[i] != null ? Math.max(0, 1 - (now - bossFlash[i]) / 0.8) : 0;
      const sa = Math.max(boss.shield > 0 ? 0.7 + 0.2 * Math.sin(now * 5) : 0, fl);
      const sh = nodeImgObj('sshield');
      if (sa > 0.01 && sh) {
        const sw = cs * 2.55;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = sa; ctx.translate(x, y); ctx.rotate(now * 0.3);
        ctx.drawImage(sh, -sw / 2, -sw / 2, sw, sw); ctx.restore();
      }
    }
    // vidas em cima: carapaças (escaravelho), garras (onça), máscaras (ídolo), penas (serpente)
    if (key === K.dead || hasBossBar()) return;
    drawBossLives(boss, K, kind, x, y - (vert ? w / 2 : h * anchor));
  }
  // vidas em fileira acima de 'topY' (centro x)
  function drawBossLives(boss, K, kind, x, topY) {
    const hp = Math.max(0, boss.hp), max = boss.max, ls = cs * (max > 4 ? 0.3 : 0.34);
    const top = topY - ls * 1.05;
    // faixa escura atrás das vidas: lê de longe e não se mistura com o desenho do chefe
    const rowW = max * ls * 0.9 + ls * 0.3;
    ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#0b0f0c';
    ART.roundRect(ctx, x - rowW / 2, top - ls * 0.12, rowW, ls * 1.24, ls * 0.5); ctx.fill(); ctx.restore();
    for (let k = 0; k < max; k++) {
      const lim = nodeImgObj(k < hp ? K.l3 : K.l1);
      if (!lim) continue;
      const lw = kind === 'serpent' ? ls * 0.8 : ls, lh = lw * lim.naturalHeight / lim.naturalWidth;
      ctx.drawImage(lim, x - (max * ls * 0.9) / 2 + k * ls * 0.9 + (ls - lw) / 2, top - (lh - ls) / 2, lw, lh);
    }
  }

  async function onFall(ev) {
    const CELL = 0.05, paths = new Map();
    ev.steps.forEach((step, k) => {
      for (const m of step) {
        let e = paths.get(m.p.id);
        if (!e) {
          e = { p: m.p, pts: [[m.fx, m.fy]], start: k };
          paths.set(m.p.id, e);
          if (m.spawn) vis.set(m.p.id, { x: m.fx, y: m.fy, s: 1, a: 1, sq: 0 });
        }
        e.pts.push([m.tx, m.ty]);
        if (m.portal) (e.jumps = e.jumps || new Set()).add(e.pts.length - 2); // passagem secreta: some numa ponta e aparece na outra
      }
    });
    const proms = [];
    for (const e of paths.values()) {
      const v = V(e.p, e.pts[0][0], e.pts[0][1]);
      v.x = e.pts[0][0]; v.y = e.pts[0][1];
      const n = e.pts.length - 1;
      proms.push(anim(n * CELL + 0.04, (q) => {
        const f = q * n, i = Math.min(n - 1, Math.floor(f)), fr = f - i, A = e.pts[i], B = e.pts[i + 1];
        if (e.jumps && e.jumps.has(i)) { v.x = fr < 0.5 ? A[0] : B[0]; v.y = fr < 0.5 ? A[1] : B[1]; v.s = Math.abs(1 - 2 * fr); return; }
        if (e.jumps) v.s = 1;
        v.x = A[0] + (B[0] - A[0]) * fr; v.y = A[1] + (B[1] - A[1]) * fr;
      }, 'fall', e.start * CELL).then(() => { v.sq = 0.17; tween(v, { sq: 0 }, 0.22, 'back'); }));
    }
    await Promise.all(proms);
  }

  async function onCollect(ev) {
    for (const it of ev.items) {
      vis.delete(it.piece.id);
      dying.push({ p: it.piece, v: { x: it.x, y: it.y, s: 1, a: 1, sq: 0 }, t: 0, dur: 0.45, kind: 'collect' });
      sparks(it.x, it.y, 18, '#ffd76a');
      floats.push({ x: cellX(it.x), y: cellY(it.y), text: '+' + LR.SCORE.artifact, num: LR.SCORE.artifact, color: '#ffe08a', t: 0 });
    }
    Sound.play('chest');
    praise(2);
    later(0.2, renderHUD);
    await wait(0.32);
  }

  // musgo vivo cresce: a joia vira musgo com um estalo de folhas
  async function onMossGrow(ev) {
    const [x, y] = ev.to, p = state.grid[y][x];
    if (p) { const v = V(p, x, y); v.s = 0; tween(v, { s: 1 }, 0.35, 'back'); }
    leaves(x, y); Sound.play('vine'); buzz([20]);
    await new Promise((r) => setTimeout(r, 400));
  }
  async function onGates(ev) {
    Sound.play('rock'); buzz([30, 40, 60]); addShake(0.6);
    ev.cells.forEach(([x, y], k) => later(k * 0.05, () => dust(x, y)));
    showPraise(T('gate.open'), 'info');
    await wait(0.45);
  }
  async function onPhase2() {
    Sound.play('barrel'); buzz([60, 40, 60]); addShake(0.9);
    parts.push({ type: 'flash', life: 0, max: 0.4 });
    showPraise(T('boss.phase2'), 'banner');
    await wait(0.9);
  }
  // ladrão sobe uma casa; se chegou na fileira de cima, fugiu com a relíquia
  async function onThiefClimb(ev) {
    bossAnims[ev.idx] = { type: 'fly', t0: now, from: [cellX(ev.from[0]), cellY(ev.from[1])] };
    Sound.play('create');
    await wait(0.4);
    if (ev.escaped) { Sound.play('barrel'); buzz([80, 40, 120]); addShake(0.9); ring(ev.to[0], ev.to[1], 'rgba(255,40,60,0.95)', 3); await wait(0.6); }
  }
  async function onStorm(ev) {
    Sound.play('sand'); buzz(15); addShake(0.2);
    ev.cells.forEach(([x, y], k) => later(k * 0.08, () => sandPuff(x, y)));
    await wait(0.35);
  }
  // teto cai: as joias viram pedra com poeira
  async function onCavein(ev) {
    Sound.play('rock'); buzz([30, 40, 30]); addShake(0.45);
    ev.cells.forEach(([x, y], k) => {
      const p = state.grid[y][x];
      if (!p) return;
      const v = V(p, x, y); v.s = 0;
      later(k * 0.12, () => { tween(v, { s: 1 }, 0.3, 'back'); dust(x, y); });
    });
    await wait(0.5);
  }
  // ídolos amaldiçoados contam 1 a menos; se algum zerou, explode e a fase acaba
  async function onBombTick(ev) {
    for (const [x, y] of ev.cells) { const p = state.grid[y][x]; if (p) bombTick[p.id] = now; }
    Sound.play('click');
    if (ev.cursed) {
      const [x, y] = ev.cursed;
      await wait(0.3);
      Sound.play('barrel'); buzz([80, 40, 120]); addShake(0.9);
      ring(x, y, 'rgba(255,40,60,0.95)', 3); fire(x, y, 40); parts.push({ type: 'flash', life: 0, max: 0.5 });
      await wait(0.7);
    } else await wait(0.15);
  }
  async function onShuffle() {
    showPraise(T('shuffle'), 'info');
    const proms = [];
    for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
      const p = state.grid[y][x];
      if (p) proms.push(tween(V(p, x, y), { x, y }, 0.5, 'inout'));
    }
    await Promise.all(proms);
    await wait(0.1);
  }

  async function onConvert(ev) {
    const v = V(ev.piece, ev.x, ev.y);
    v.s = 1.45; tween(v, { s: 1 }, 0.25, 'back');
    sparks(ev.x, ev.y, 8, '#ffcf6a');
    Sound.play('convert');
    renderHUD();
    await wait(0.07);
  }

  function comboFx(start) {
    const [ax, ay] = start.at;
    if (start.combo.startsWith('idol')) {
      Sound.play('idol');
      for (const h of start.hits) if (h.x !== ax || h.y !== ay) parts.push({ type: 'bolt', x1: cellX(ax), y1: cellY(ay), x2: cellX(h.x), y2: cellY(h.y), life: 0, max: 0.4 });
      parts.push({ type: 'flash', life: 0, max: 0.35 });
      addShake(0.35);
      praise(start.combo === 'idol+gem' ? 2 : 3);
    } else if (start.combo === 'line+line') {
      Sound.play('line');
      beam('h', ay); beam('v', ax); addShake(0.25); praise(1);
    } else if (start.combo === 'line+barrel') {
      Sound.play('line'); Sound.play('barrel');
      for (let d = -1; d <= 1; d++) { beam('h', ay + d); beam('v', ax + d); }
      addShake(0.5); praise(2);
    } else if (start.combo === 'nova+x') {
      Sound.play('barrel'); Sound.play('line');
      for (let d = -1; d <= 1; d++) { beam('h', ay + d); beam('v', ax + d); }
      ring(ax, ay, 'rgba(255,130,40,0.95)', 3.2); fire(ax, ay, 44); addShake(0.7); praise(3);
    } else if (start.combo === 'barrel+barrel') {
      Sound.play('barrel');
      ring(ax, ay, 'rgba(255,140,40,0.9)', 2.8); fire(ax, ay, 40); addShake(0.6); praise(2);
    } else if (start.combo.startsWith('beetle')) {
      // escaravelho trocado: sozinho só acende; com flecha/selo leva o poder no voo; com outro escaravelho saem 3
      Sound.play('create'); beetleGlow(ax, ay, 0.5);
      ring(ax, ay, 'rgba(255,215,110,0.95)', start.combo === 'beetle' ? 1.2 : 2.2);
      if (start.combo !== 'beetle') { sparks(ax, ay, 16, '#ffd36a'); addShake(0.25); praise(start.combo === 'beetle+beetle' ? 2 : 1); }
    }
  }

  function blastFx(b) {
    if (b.special === 'lineH' || b.special === 'lineV') {
      Sound.play('line'); beam(b.special === 'lineH' ? 'h' : 'v', b.special === 'lineH' ? b.y : b.x); addShake(0.15);
      // dardo do templo: sai da moldura e atravessa a fileira (os dois sentidos)
      if (ART.fx('dart')) for (const dir of [1, -1]) parts.push({ type: 'dart', h: b.special === 'lineH', at: b.special === 'lineH' ? b.y : b.x, dir, life: 0, max: 0.42 });
    } else if (b.special === 'barrel') {
      Sound.play('barrel'); addShake(0.35);
      if (ART.fx('shock')) { parts.push({ type: 'fxsprite', key: 'shock', x: cellX(b.x), y: cellY(b.y), s0: 0.6, s1: 3.6, life: 0, max: 0.55 }); sparks(b.x, b.y, 14, '#7ff3ea'); }
      else { ring(b.x, b.y, 'rgba(255,150,50,0.95)', 1.7); fire(b.x, b.y, 22); }
    } else if (b.special === 'nova') {
      Sound.play('barrel'); Sound.play('line');
      beam('h', b.y); beam('v', b.x); ring(b.x, b.y, 'rgba(255,130,40,0.95)', 2.6); fire(b.x, b.y, 34); addShake(0.55);
      if (ART.fx('novaboom')) parts.push({ type: 'fxsprite', key: 'novaboom', x: cellX(b.x), y: cellY(b.y), s0: 1.5, s1: 6, life: 0, max: 0.6 });
      if (ART.fx('novacross')) parts.push({ type: 'fxsprite', key: 'novacross', x: cellX(b.x), y: cellY(b.y), s0: 4, s1: 12, life: 0, max: 0.55 });
    } else if (b.special === 'idol') {
      Sound.play('idol');
      if (ART.fx('sunbeam')) { b.area.forEach(([x, y], k) => parts.push({ type: 'fxsprite', key: 'sunbeam', x: cellX(x), y: cellY(y) - cs * 1.4, s0: 1, s1: 1, tall: true, life: -k * 0.02, max: 0.6 })); parts.push({ type: 'fxsprite', key: 'flare2', x: cellX(b.x), y: cellY(b.y), s0: 1, s1: 2.6, life: 0, max: 0.5 }); }
      else for (const [x, y] of b.area) parts.push({ type: 'bolt', x1: cellX(b.x), y1: cellY(b.y), x2: cellX(x), y2: cellY(y), life: 0, max: 0.4 });
      addShake(0.25);
    } else if (b.special === 'beetle') {
      // Escaravelho Dourado: estoura a cruz e levanta voo; o pouso (e o golpe no alvo) acontece LR.BEETLE_FLY ondas depois
      Sound.play('create'); addShake(0.15);
      ring(b.x, b.y, 'rgba(255,215,110,0.95)', 1.5); sparks(b.x, b.y, 10, '#ffd36a'); beetleGlow(b.x, b.y, 0.5);
      for (const [x, y] of b.area) if (x !== b.x || y !== b.y) sparks(x, y, 3, '#ffe39a');
      for (const f of b.fly || []) {
        const dur = LR.BEETLE_FLY * WAVE, delay = Math.max(0, (f.wave - b.wave) * WAVE - dur);
        parts.push({ type: 'beetle', x0: b.x, y0: b.y, x1: f.x, y1: f.y, color: b.color, carry: f.carry, life: -delay, max: dur });
        later(delay + dur, () => { ring(f.x, f.y, 'rgba(255,215,110,0.95)', 1.3); sparks(f.x, f.y, 12, '#ffd36a'); beetleGlow(f.x, f.y, 0.45); Sound.play('glass', 1); addShake(0.12); });
      }
    }
  }
  function beetleGlow(x, y, dur) { parts.push({ type: 'bglow', x: cellX(x), y: cellY(y), life: 0, max: dur }); }
  // escaravelho em voo: arco suave para cima, acelera no meio; devolve [x, y, ângulo do movimento, altura 0..1]
  function beetlePos(p, q) {
    const e = EASE.inout(q), x0 = cellX(p.x0), y0 = cellY(p.y0), x1 = cellX(p.x1), y1 = cellY(p.y1);
    const d = Math.hypot(x1 - x0, y1 - y0), lift = Math.min(cs * 1.1, d * 0.3), h = Math.sin(Math.PI * e);
    const dx = x1 - x0, dy = y1 - y0 - lift * Math.PI * Math.cos(Math.PI * e);
    return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - lift * h, Math.atan2(dy, dx || 1e-6), h];
  }

  // ---------- Resgate da Oncinha (01/12) ----------
  // 1ª versão: desafio solto em Desafios. Sem prêmio, sem energia e nada gravado no progresso, estrelas ou recordes.
  // As regras ficam em engine.js (rescueLevel/rescueInfo). Entradas para a animação: paintRescue (cena, barreiras e lava),
  // rgCombo (cada limpeza) e rescueEnd (salvo/derrota).
  const RG_ART = (k) => 'assets/ui-lr/resgate-' + k + '.webp'; // quadro parado: hoje só o cartão em Desafios
  // 01/12 (Design): a cena é montada em camadas (assets/ui-lr/rg2-*.webp) para a lava subir nos 5 níveis em qualquer altura.
  const rgImg = (n) => 'assets/ui-lr/rg2-' + n + '.webp';
  const RG_PARTS = ['fundo', 'lava', 'saliencia', 'piso', 'porta', 'portao', 'pedras', 'areia', 'onca-presa', 'onca-esperanca', 'onca-medo', 'onca-salto', 'onca-triste', 'onca-festa'];
  const RG_LAVA = [0.14, 0.20, 0.26, 0.32, 0.385, 0.525]; // altura da superfície em cada nível (fração da cena): no 4 alaga o piso, no 5 encosta na saliência
  const RG_FLOOR = 0.43, RG_LEDGE = 0.60, RG_PERCH = 0.665;
  const RG_CUB = { presa: [256, 288, 0.39], esperanca: [312, 300, 0.40], medo: [320, 196, 0.29], salto: [440, 376, 0.42], triste: [328, 324, 0.34], festa: [292, 412, 0.48] };
  let rgBox = null, rgTimers = [];
  const rgLater = (ms, fn) => { rgTimers.push(setTimeout(fn, ms)); };
  const rgCalm = () => REDUCED || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rgAnim = (el, frames, opt) => (el && el.animate && !rgCalm() ? el.animate(frames, opt) : null);
  const rgLayer = (cls, n) => '<span class="rgs ' + cls + '"><img alt="" src="' + rgImg(n) + '"></span>';
  function rgPanel() {
    if (rgEl) return rgEl;
    const el = document.createElement('div'); el.id = 'rgPanel';
    el.innerHTML = '<div class="rg-scene"><div class="rg-world" aria-hidden="true">' +
        '<i class="rg-back" style="background-image:url(' + rgImg('fundo') + ')"></i>' +
        rgLayer('rg-perch', 'saliencia') + rgLayer('rg-ledge', 'saliencia') + rgLayer('rg-floor', 'piso') + rgLayer('rg-door', 'porta') +
        '<span class="rgs rg-gatebox"><img class="rg-gate rg-ob" alt="" src="' + rgImg('portao') + '"></span>' +
        '<span class="rgs rg-rocks rg-ob"><img alt="" src="' + rgImg('pedras') + '">' + [1, 2, 3, 4].map((n) => '<img class="rg-shard s' + n + '" alt="" src="' + rgImg('pedras') + '">').join('') + '</span>' +
        rgLayer('rg-sand rg-ob', 'areia') +
        '<span class="rgs rg-cub"><img alt="" src="' + rgImg('onca-presa') + '"></span>' +
        '<span class="rg-sea"><i style="background-image:url(' + rgImg('lava') + ')"></i></span>' +
        '<span class="rg-glow"></span><span class="rg-embers">' + '<i></i>'.repeat(9) + '</span><span class="rg-fx"></span></div>' +
      '<span class="rg-alarm"></span><h2 class="rg-title"><span></span></h2><p class="rg-note" role="status" hidden></p></div>' +
      '<div class="rg-row"><button type="button" class="rg-pause"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg></button>' +
      '<ol class="rg-bars">' + '<li><span></span><i><b></b></i></li>'.repeat(3) + '</ol></div>' +
      '<div class="rg-lava"><span class="rg-level"><b></b><span class="rg-pips" aria-hidden="true">' + '<i></i>'.repeat(5) + '</span></span><small></small></div>';
    $('hud').appendChild(el);
    el.querySelector('.rg-pause').onclick = () => { const back = modalOpen() && $('modalCard').classList.contains('rg-card') && $('rgBack'); if (back) back.click(); else openPause(); };
    return (rgEl = el);
  }
  // posições em px a partir do tamanho da cena; a lava e os pisos seguem a altura, os objetos respeitam também a largura
  function rgPlace() {
    const el = rgEl, sc = el && el.querySelector('.rg-scene');
    if (!sc || !sc.clientWidth) return;
    const W2 = sc.clientWidth, H2 = sc.clientHeight, U = Math.min(H2, W2 * 0.6);
    const q = (c) => el.querySelector('.' + c);
    const set = (c, l, b, w, h) => { const e = q(c); e.style.left = Math.round(l) + 'px'; e.style.bottom = Math.round(b) + 'px'; e.style.width = Math.round(w) + 'px'; e.style.height = Math.round(h) + 'px'; };
    const floor = RG_FLOOR * H2, ledge = RG_LEDGE * H2, perch = RG_PERCH * H2;
    const lw = Math.min(W2 * 0.44, H2 * 0.7), lh = lw / 1.193;
    set('rg-ledge', 0, ledge - lh * 0.73, lw, lh);
    set('rg-perch', 0, perch - lh * 0.62 * 0.73, lw * 0.62, lh * 0.62);
    const fw = W2 * 0.58, fh = Math.max(fw * 0.461, floor * 1.1);
    set('rg-floor', W2 - fw, floor - fh * 0.9, fw, fh);
    const dh = U * 0.52, dw = dh * 0.717, dl = W2 - dw - W2 * 0.015, db = floor - dh * 0.04;
    set('rg-door', dl, db, dw, dh);
    set('rg-gatebox', dl + dw * 0.2, db + dh * 0.04, dw * 0.62, dh * 0.8);
    const rh = U * 0.33, rw = rh * 1.04, rl = dl + dw * 0.24 - rw * 0.86;
    set('rg-rocks', rl, floor - rh * 0.07, rw, rh);
    const sh = U * 0.25, sw = sh * 1.6;
    set('rg-sand', rl + rw * 0.3 - sw * 0.86, floor - sh * 0.12, sw, sh);
    rgBox = { W: W2, H: H2, U, lw, floor, ledge, perch, dl, dw, db };
    const sea = q('rg-sea'), seaH = Math.round(H2 * 0.62), tile = Math.round(seaH * 5.45);
    sea.style.height = seaH + 'px'; sea.style.setProperty('--tile', tile + 'px');
    rgSea(+sea.dataset.level || 0, true);
    rgCubPlace(true);
  }
  function rgSea(level, now) {
    const el = rgEl, sea = el.querySelector('.rg-sea');
    sea.dataset.level = level;
    if (!rgBox) return;
    const px = RG_LAVA[level] * rgBox.H, y = Math.round(rgBox.H * 0.62 * 0.84 - px);
    if (now) sea.style.transition = 'none';
    sea.style.transform = 'translateY(' + y + 'px)';
    el.querySelector('.rg-embers').style.bottom = Math.round(px - 4) + 'px';
    el.querySelector('.rg-glow').style.height = Math.round(px + rgBox.H * 0.22) + 'px';
    if (now) { void sea.offsetHeight; sea.style.transition = ''; }
  }
  // onde a oncinha fica: na saliência, no alto (derrota) ou na frente da saída (salvo)
  function rgCubSpot(where, pose) {
    const B = rgBox, d = RG_CUB[pose], h = d[2] * B.U, w = h * d[0] / d[1];
    if (where === 'alto') return { l: B.lw * 0.62 * 0.64 - w / 2, b: B.perch - h * 0.04, w, h };
    if (where === 'saida') return { l: B.dl - w * 0.62, b: B.floor - h * 0.04, w, h };
    return { l: B.lw * 0.64 - w / 2, b: B.ledge - h * 0.04, w, h };
  }
  function rgCubPlace(now) {
    if (!rgBox) return;
    const cub = rgEl.querySelector('.rg-cub'), pose = cub.dataset.pose || 'presa', p = rgCubSpot(cub.dataset.where || 'saliencia', pose);
    cub.style.left = Math.round(p.l) + 'px'; cub.style.bottom = Math.round(p.b) + 'px'; cub.style.width = Math.round(p.w) + 'px'; cub.style.height = Math.round(p.h) + 'px';
  }
  function rgPose(pose, where) {
    const cub = rgEl.querySelector('.rg-cub');
    if (cub.dataset.pose !== pose) { cub.dataset.pose = pose; cub.firstChild.src = rgImg('onca-' + pose); }
    if (where) cub.dataset.where = where;
    rgCubPlace();
  }
  // salto em arco entre dois pontos (a posição final já fica aplicada; a animação só desenha o caminho)
  function rgJump(where, pose, endPose, ms, lift) {
    const cub = rgEl.querySelector('.rg-cub'), from = { l: parseFloat(cub.style.left), b: parseFloat(cub.style.bottom) };
    rgPose(pose, where);
    const to = { l: parseFloat(cub.style.left), b: parseFloat(cub.style.bottom) }, dx = from.l - to.l, dy = to.b - from.b;
    rgAnim(cub, [{ translate: dx + 'px ' + dy + 'px' }, { translate: (dx * 0.5) + 'px ' + (dy * 0.5 - lift * rgBox.H) + 'px', offset: 0.5 }, { translate: '0 0' }], { duration: ms, easing: 'cubic-bezier(.3,.05,.6,1)' });
    if (endPose) rgLater(rgCalm() ? 0 : ms, () => rgPose(endPose));
  }
  // faíscas e poeira dentro da cena
  function rgDust(x, y, cls, n, spread) {
    const fx = rgEl.querySelector('.rg-fx');
    if (rgCalm()) return;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'); d.className = 'rg-bit ' + cls; d.style.left = x + 'px'; d.style.top = y + 'px'; fx.appendChild(d);
      const a = Math.PI * (1.05 + 0.9 * (i / Math.max(1, n - 1))) + (i % 2) * 0.2, r = spread * (0.45 + (i % 3) * 0.28);
      const an = d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * r + 'px,' + Math.sin(a) * r + 'px) scale(.9)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + Math.cos(a) * r * 1.2 + 'px,' + (Math.sin(a) * r + spread * 0.7) + 'px) scale(.4)', opacity: 0 }], { duration: 520 + (i % 4) * 90, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'forwards' });
      an.onfinish = () => d.remove(); setTimeout(() => d.remove(), 1100);
    }
  }
  const RG_OB = ['.rg-sand', '.rg-rocks', '.rg-gate'];
  function rgMid(k) { // centro da barreira k, em px da cena
    const s = rgEl.querySelector('.rg-scene').getBoundingClientRect(), r = (k === 2 ? rgEl.querySelector('.rg-gatebox') : rgEl.querySelector(RG_OB[k])).getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height * 0.5, sx: r.left + r.width / 2, sy: r.top + r.height * 0.5, w: r.width };
  }
  function rgHit(k) {
    const ob = rgEl.querySelector(k === 2 ? '.rg-gatebox' : RG_OB[k]);
    rgAnim(ob, [{ translate: '0 0' }, { translate: '-4px 1px', filter: 'brightness(1.7)' }, { translate: '4px -1px' }, { translate: '-2px 0' }, { translate: '0 0', filter: 'brightness(1)' }], { duration: 300 });
    const m = rgMid(k); rgDust(m.x, m.y, 'b' + (k + 1), 6, Math.max(14, m.w * 0.45));
  }
  // a barreira k caiu de vez
  function rgFall(k) {
    const ob = rgEl.querySelector(RG_OB[k]), m = rgMid(k);
    ob.classList.add('gone', 'falling');
    rgDust(m.x, m.y, 'b' + (k + 1), 14, Math.max(24, m.w * 0.9));
    if (k === 2) rgDust(m.x, m.y, 'luz', 10, Math.max(24, m.w));
    rgLater(900, () => ob.classList.remove('falling'));
  }
  function rgFit(el, box) { // textos longos (alemão, francês, indonésio) encolhem até caber
    el.style.fontSize = '';
    for (let px = parseFloat(getComputedStyle(el).fontSize); px > 8 && el.scrollWidth > box.clientWidth + 1;) el.style.fontSize = (px -= 0.5) + 'px';
  }
  function rgReset() {
    rgPanel(); rgSeen = { open: 0, lava: 0, scene: '' }; rgOver = ''; clearTimeout(rgNoteT);
    rgTimers.forEach(clearTimeout); rgTimers = [];
    rgEl.querySelector('.rg-note').hidden = true; rgEl.querySelector('.rg-fx').textContent = ''; rgEl.classList.remove('over'); delete rgEl.dataset.scene;
    RG_OB.forEach((c) => { const e = rgEl.querySelector(c); e.classList.remove('gone', 'falling'); e.style.setProperty('--p', 0); });
    const cub = rgEl.querySelector('.rg-cub'); cub.dataset.where = 'saliencia'; if (cub.getAnimations) cub.getAnimations().forEach((a) => a.cancel());
    rgPose('presa', 'saliencia'); rgSea(0, true);
    RG_PARTS.forEach((n) => { new Image().src = rgImg(n); });
  }
  function rgNote(text, cls) {
    const n = rgEl.querySelector('.rg-note');
    n.textContent = text; n.className = 'rg-note' + (cls ? ' ' + cls : ''); n.hidden = true; void n.offsetWidth; n.hidden = false;
    clearTimeout(rgNoteT); rgNoteT = setTimeout(() => { n.hidden = true; }, 1700);
  }
  // toda limpeza responde: faíscas saem das joias e batem na barreira da vez
  function rgCombo(ev) {
    const info = LR.rescueInfo(state), specials = (ev.created || []).length + (ev.blasts || []).length, gem = ev.removed || [];
    const k = info.won ? 2 : info.current;
    if (gem.length && !rgCalm()) {
      let sx = 0, sy = 0; for (const r of gem) { sx += r.x; sy += r.y; }
      const x0 = cellX(sx / gem.length), y0 = cellY(sy / gem.length), to = rgMid(k), n = Math.min(9, 3 + specials * 2 + Math.max(0, (ev.cascade || 1) - 1));
      for (let i = 0; i < n; i++) {
        const s = document.createElement('i'); s.className = 'rg-spark'; document.body.appendChild(s);
        const bx = x0 + (i - n / 2) * 15, by = y0 + (to.sy - y0) * 0.4 + (i % 3) * 14 - 14;
        const an = s.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.5)', opacity: 0 }, { transform: 'translate(' + bx + 'px,' + by + 'px) scale(1.25)', opacity: 1, offset: 0.4 },
          { transform: 'translate(' + to.sx + 'px,' + to.sy + 'px) scale(.7)', opacity: 1 }], { duration: 430, delay: i * 28, easing: 'cubic-bezier(.45,.05,.55,1)', fill: 'both' });
        an.onfinish = () => s.remove(); setTimeout(() => s.remove(), 900);
      }
    }
    if (gem.length) rgLater(rgCalm() ? 0 : 470, () => { if (scene === 'play' && level && level.rescue && !rgEl.querySelector(RG_OB[k]).classList.contains('gone')) rgHit(k); });
    if (!info.won && (ev.cascade > 1 || specials)) rgNote(T('rg.combo') + (ev.cascade > 1 ? ' ×' + ev.cascade : '') + ' · ' + T('rg.open' + (info.current + 1)));
  }
  function paintRescue() {
    const el = rgPanel(), info = LR.rescueInfo(state);
    // a última jogada ainda pode salvar na cascata: a lava só "chega à saída" quando a derrota é confirmada
    const lava = rgOver === 'lose' ? info.levels : Math.min(info.lava, info.levels - 1);
    const toRise = info.lava >= info.levels ? 1 : info.toRise;
    const danger = !info.won && lava >= info.levels - 1;
    const title = el.querySelector('.rg-title span'); title.textContent = T('rg.title'); rgFit(title, title.parentElement);
    el.querySelector('.rg-pause').setAttribute('aria-label', T('pause'));
    el.querySelectorAll('.rg-bars li').forEach((li, k) => {
      const done = info.bars[k] >= 1, name = li.firstChild;
      li.classList.toggle('done', done); li.classList.toggle('now', !info.won && info.current === k);
      name.textContent = T('rg.b' + (k + 1)) + (done ? ' ✓' : ''); rgFit(name, li);
      li.querySelector('b').style.width = Math.round(100 * info.bars[k]) + '%';
      el.querySelector(RG_OB[k]).style.setProperty('--p', info.bars[k].toFixed(3));
    });
    const sc = info.won ? 'salvo' : rgOver === 'lose' ? 'derrota' : danger ? 'perigo' : info.current >= 1 ? 'progresso' : 'inicio';
    const changed = el.dataset.scene !== sc; el.dataset.scene = sc;
    const opened = info.bars.filter((b) => b >= 1).length;
    if (opened > rgSeen.open) { // uma barreira (ou mais) caiu
      for (let k = rgSeen.open; k < opened; k++) rgLater((k - rgSeen.open) * 220, () => rgFall(k));
      rgSeen.open = opened;
      if (!info.won) {
        rgNote(T('rg.b' + opened) + ' ✓', 'open'); Sound.play('rock'); addShake(0.6); buzz(30);
        if (!danger) { rgPose('esperanca'); rgAnim(el.querySelector('.rg-cub'), [{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }], { duration: 620 }); }
      }
    }
    if (lava > rgSeen.lava) { // a lava subiu um (ou mais) níveis
      rgSeen.lava = lava; rgSea(lava);
      Sound.play('barrel'); buzz(rgOver === 'lose' ? 40 : 20);
      rgAnim(el.querySelector('.rg-scene'), [{ translate: '0 0' }, { translate: '-3px 1px' }, { translate: '3px -1px' }, { translate: '-2px 1px' }, { translate: '2px 0' }, { translate: '0 0' }], { duration: 420 });
      const top = rgBox ? rgBox.H * (1 - RG_LAVA[lava]) : 0;
      if (rgBox) [0.2, 0.5, 0.8].forEach((f, i) => rgLater(i * 160, () => rgDust(rgBox.W * f, top, 'fogo', 7, 26)));
      if (!info.won && !rgOver && !(opened === info.bars.length)) rgNote(T('rg.rose'), 'hot');
    }
    if (changed) {
      if (sc === 'perigo') rgPose('medo', 'saliencia');
      else if (sc === 'inicio') rgPose('presa', 'saliencia');
      else if (sc === 'progresso') rgPose(rgSeen.open ? 'esperanca' : 'presa', 'saliencia');
      else if (sc === 'salvo') rgLater(520, () => { Sound.play('chest'); rgJump('saida', 'salto', 'festa', 900, 0.24); });
      else if (sc === 'derrota') rgLater(180, () => rgJump('alto', 'salto', 'triste', 760, 0.1));
    }
    // contador: as casinhas são a altura da lava; a placa ao lado diz quantas jogadas faltam para a próxima subida
    const box = el.querySelector('.rg-lava'); box.classList.toggle('danger', danger || rgOver === 'lose');
    box.querySelector('b').textContent = T('rg.lava');
    box.querySelectorAll('.rg-pips i').forEach((p, k) => p.classList.toggle('on', k < lava));
    const left = box.querySelector('small');
    const msg = info.won ? T('rg.stopped') : rgOver === 'lose' ? T('rg.reached')
      : danger ? (toRise === 1 ? T('rg.final1') : T('rg.final', { n: '|' + toRise + '|' })) : toRise === 1 ? T('rg.rise1') : T('rg.rise', { n: '|' + toRise + '|' });
    if (left.dataset.msg !== msg) {
      left.dataset.msg = msg; left.textContent = '';
      msg.split('|').forEach((part, i) => { if (i % 2) { const em = document.createElement('em'); em.textContent = part; left.appendChild(em); } else if (part) left.appendChild(document.createTextNode(part)); });
      rgAnim(left, [{ scale: '1.12' }, { scale: '1' }], { duration: 220 });
    }
    rgFit(left, box);
    el.classList.toggle('over', !!rgOver);
    if (rgOver) el.querySelector('.rg-note').hidden = true;
  }
  // a cena fica com a altura que sobra sem encolher as casas do tabuleiro (importa nas telas pequenas)
  function rgLayout() {
    const el = rgPanel(), pic = el.querySelector('.rg-scene');
    const G2 = window.ART_DATA && ART_DATA.boardGrid;
    let boardH = Math.min(W - 20, 656);
    if (ART.board && G2) {
      const px = G2.w / 8, py = G2.h / 8;
      const L = (G2.x - G2.visX0) / px, R = (G2.visX1 - G2.x - G2.w) / px, Tp = (G2.y - G2.visY0) / py, B = (G2.visY1 - G2.y - G2.h) / py;
      const crop = W < 560 ? Math.max(1.4, L + R - 1.1) : 1.4;
      boardH = Math.floor(Math.min(W / (8 + L + R - crop), 80)) * (8 + Tp * 0.45 + B * 0.35);
    }
    const width = Math.min(W, 640), rest = $('hud').getBoundingClientRect().height - pic.getBoundingClientRect().height;
    const free = H - rest - 6 - 18 - safeInset('bottom') - boardH;
    const height = Math.round(Math.max(H < 460 ? 70 : W >= 560 ? Math.min(H * 0.28, width * 0.4) : 110, Math.min(free, width * 0.75, H * 0.36)));
    pic.style.height = height + 'px';
    el.classList.toggle('compact', height < 200);
    rgPlace();
  }
  function startRescue(intro) {
    rgAskIntro = !!intro;
    closeModal();
    wipe(() => startLevel('resgate'));
  }
  function rgLeave() {
    abandonRun('map');
    closeModal();
    wipe(() => { openMenu(); chalTab = 'chal'; openChallenges(); });
  }
  function rgCard(keys, go, back) {
    document.documentElement.style.setProperty('--rg-top', Math.round($('hud').getBoundingClientRect().bottom) + 'px');
    const card = openModal('<h2 class="rg-h">' + T(keys[0]) + '</h2><p>' + T(keys[1]) + '</p>' + (keys[4] ? '<p class="rg-tip">' + T(keys[4]) + '</p>' : '') +
      '<div class="btns"><button class="btn" id="rgGo" type="button">' + T(keys[2]) + '</button><button class="rg-link" id="rgBack" type="button">' + T(keys[3]) + '</button></div>');
    card.classList.add('rg-card');
    card.querySelector('#rgGo').onclick = go;
    card.querySelector('#rgBack').onclick = back;
    return card;
  }
  function rgIntro() {
    rgAskIntro = false; busy = false;
    rgCard(['rg.intro.title', 'rg.intro.text', 'rg.start', 'rg.back', 'rg.intro.tip'],
      () => { Sound.play('click'); closeModal(); },
      () => { Sound.play('click'); rgLeave(); });
  }
  async function rescueEnd(won) {
    Ads.gameplay(false);
    finishRun(won ? 'win' : 'lose', won ? undefined : { reason: 'moves' });
    rgOver = won ? 'win' : 'lose';
    paintRescue();
    Sound.play(won ? 'win' : 'lose'); buzz(won ? [30, 60, 30, 60, 90] : 40);
    const run = state;
    await wait(2); // dá para ver o salto (ou a lava fechando a saída) antes da janela
    if (state !== run || scene !== 'play') return;
    rgCard(won ? ['rg.win.title', 'rg.win.text', 'rg.next', 'rg.tochal'] : ['rg.lose.title', 'rg.lose.text', 'rg.again', 'rg.tochal'],
      () => { Sound.play('click'); startRescue(false); },
      () => { Sound.play('click'); rgLeave(); });
  }

  // ---------- 04/12: fase 1 "o filhote e a água" (cena do Design: f1-agua.js) ----------
  // O filhote está preso numa câmara que vai enchendo de água. Um poço de pedrinhas desce pela coluna da esquerda e escorre
  // entre as joias: cada combinação encostada solta pedrinhas, o poço baixa e a porta abre. Tutorial passo a passo, sem derrota.
  const F1_BASE = 'assets/fase1/agua/', F1_AGUA = [0, 3, 5, 7]; // altura da água na cena em cada estágio (3 = afogou)
  // semente fixa: as duas jogadas guiadas saem sempre iguais. 3 jogadas sem descer pedra = a água sobe um estágio; no 3º, perdeu
  // noSquare: a abertura guiada continua igual (sem quadrado 2x2 / Escaravelho Dourado nela)
  const F1_NIVEL = { moves: 25, colors: 5, fixedSeed: 153, noSquare: true, pebbles: { stock: 14, min: 0, max: 9, hold: 11, water: { every: 3, max: 2 } },
    layout: ['ooo.....', 'ooo.....', 'ooo.....', 'oo......', 'oo......', 'o.......', '........', '........'] };
  const F1_SFX = { quebra: ['rock', 0.35], pedras: ['sand', 0.5], abre: ['idol', 0], pulo: ['create', 0], premio: ['chest', 0] };
  let f1 = null, gravel = [], pedraImg = null;
  const pedraCache = {};
  function f1Level(L) { return Object.assign({}, L, F1_NIVEL, { hook: true, tut: null, goals: [{ type: 'pebble', f1: true }], stars: [200, 400, 600] }); }
  function campaignLevel(id, hard) {
    const base = levelMode(id, hard);
    if (id !== TEMPLE_AT || hard || !f1UmaOn()) return base;
    return { ...f1Level(base), dificil: true, boss: false, bossKind: null };
  }
  const f1Frac = () => { const g = state && state.goals[0]; return g && g.target ? Math.min(1, g.count / g.target) : 0; };
  const f1Left = () => Math.ceil((1 - f1Frac()) * 100);
  function f1Sound(n) {
    const m = F1_SFX[n]; if (!m || !f1) return;
    const t = performance.now() / 1000;
    if (m[1] && t - (f1.snd[n] || -9) < m[1]) return;
    f1.snd[n] = t; Sound.play(m[0]);
  }
  function f1Setup() {
    f1Close();
    if (!level.hook) return;
    if (f1UmaOn()) { f1UmaSetup(); return; }
    if (!pedraImg) { pedraImg = new Image(); pedraImg.src = F1_BASE + 'pedrinhas.webp'; }
    $('hud').classList.add('f1'); document.documentElement.classList.add('f1-ativa'); // letreiros ficam sobre o tabuleiro
    const el = document.createElement('div'); el.id = 'f1Scene'; el.setAttribute('aria-hidden', 'true'); // reserva a altura no painel
    const host = document.createElement('div'); host.id = 'f1Host'; host.setAttribute('aria-hidden', 'true'); // cena por cima do topo do tabuleiro
    $('hud').append(el, host);
    const lite = document.documentElement.classList.contains('gfx-lite') || LITE;
    const reduced = !!REDUCED || document.documentElement.classList.contains('reduce-motion');
    f1 = { el, host, c: null, moves: 0, step: 3, pend: false, hand: null, key: '', snd: {}, tipT: 0 };
    f1.c = F1Agua.mount(host, { base: F1_BASE, lite, reduced, evento: f1Sound });
  }
  function f1Close() {
    f1Hand(false);
    gravel = [];
    if (f1) { clearTimeout(f1.tipT); if (level && level.hook) { tutorialMove = null; hideTutorialTip(); } if (f1.volta) document.removeEventListener('visibilitychange', f1.volta); try { f1.c && f1.c.destroy(); f1.m && f1.m.destruir(); } catch (e) {} f1.el.remove(); f1.host.remove(); f1 = null; }
    $('hud').classList.remove('f1'); document.documentElement.classList.remove('f1-ativa', 'f1uma-ativa');
  }
  // escala da arte (780x582): o poço (centro em 118) cai sobre a coluna 0 e a cena cobre a tela até a direita
  function f1Escala(cell, left) {
    const w = Math.min(W, 640), x = Math.round((W - w) / 2), col = left + cell * 0.5 - x;
    const s = Math.max(w * 1.045 / 780, (w - col) / 662);
    return { s, x, w, artX: col - 118 * s };
  }
  // altura reservada no painel para a cena (antes de o tabuleiro ser medido)
  function f1Layout() {
    if (!f1 || f1.uma) return;
    const G2 = window.ART_DATA && ART_DATA.boardGrid;
    let cell = Math.min((W - 20) / 8, 80), boardH = cell * 8;
    if (ART.board && G2) {
      const px = G2.w / 8, py = G2.h / 8;
      const L = (G2.x - G2.visX0) / px, R = (G2.visX1 - G2.x - G2.w) / px, Tp = (G2.y - G2.visY0) / py, B = (G2.visY1 - G2.y - G2.h) / py;
      const crop = W < 560 ? Math.max(1.4, L + R - 1.1) : 1.4;
      cell = Math.floor(Math.min(W / (8 + L + R - crop), 80));
      boardH = cell * (8 + Tp * 0.45 + B * 0.9);
    }
    const adH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const botRes = Math.max(safeInset('bottom'), adH > 0 ? adH + safeInset('bottom') + 10 : 0);
    const rest = $('hud').getBoundingClientRect().height - f1.el.getBoundingClientRect().height;
    const free = H - rest - 6 - 18 - botRes - boardH;
    const s = f1Escala(cell, (W - cell * 8) / 2).s;
    f1.el.style.height = Math.round(Math.max(366 * s, Math.min(free, 572 * s))) + 'px'; // aperta cortando o teto (até 190 px da arte)
  }
  // com o tabuleiro medido: a cena termina na primeira fileira e o poço da arte desemboca na coluna 0
  function f1Place() {
    if (!f1 || !f1.c) return;
    const hud = $('hud').getBoundingClientRect(), ph = f1.el.getBoundingClientRect();
    const k = f1Escala(cs, ox), h = Math.round(Math.min(oy - ph.top, 582 * k.s)), top = oy - h;
    const key = [k.x, top, k.w, h, k.s.toFixed(4), k.artX.toFixed(1), Math.round(hud.left), Math.round(hud.top)].join();
    if (key === f1.key) return;
    f1.key = key;
    Object.assign(f1.host.style, { left: (k.x - hud.left) + 'px', top: (top - hud.top) + 'px', width: k.w + 'px', height: h + 'px' });
    document.documentElement.style.setProperty('--f1-top', Math.round(top) + 'px');
    f1.c.layout({ x: k.artX, y: h - 582 * k.s, s: k.s });
    if (f1.hand && hint) f1Hand(true, hint);
    if (tutTip) placeTutorialTip();
  }

  // ---- pedrinhas no tabuleiro ----
  const rnd = (a, b) => a + Math.random() * (b - a);
  // uma casa cheia de pedrinhas, desenhada uma vez por tamanho (4 variações)
  function pedraCasa(id) {
    if (!pedraImg || !pedraImg.complete || !pedraImg.naturalWidth) return null;
    const v = id % 4, key = S + ':' + v;
    if (pedraCache[key]) return pedraCache[key];
    const t = Math.round(S * 1.12), c = document.createElement('canvas'); c.width = c.height = t;
    const g = c.getContext('2d'); let sem = 11 + v * 97;
    const al = () => (sem = (sem * 48271) % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(16,22,18,.9)'; ART.roundRect(g, t * 0.07, t * 0.07, t * 0.86, t * 0.86, t * 0.2); g.fill();
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const d = t * (0.31 + al() * 0.08), px = t * (0.17 + i * 0.22 + (j % 2) * 0.03) + (al() - 0.5) * t * 0.07, py = t * (0.17 + j * 0.22) + (al() - 0.5) * t * 0.07;
      g.save(); g.translate(px, py); g.rotate(al() * 6.3); g.drawImage(pedraImg, ((al() * 6) | 0) * 96, 0, 96, 96, -d / 2, -d / 2, d, d); g.restore();
    }
    return (pedraCache[key] = c);
  }
  function pedraSolta(k) {
    const key = 's' + S + ':' + k;
    if (pedraCache[key]) return pedraCache[key];
    if (!pedraImg || !pedraImg.complete || !pedraImg.naturalWidth) return null;
    const t = Math.round(S * 0.34), c = document.createElement('canvas'); c.width = c.height = t;
    c.getContext('2d').drawImage(pedraImg, k * 96, 0, 96, 96, 0, 0, t, t);
    return (pedraCache[key] = c);
  }
  // as pedrinhas soltas caem pela frente das joias e somem embaixo do tabuleiro
  function pedraCai(x, y, n) {
    const max = LITE ? 30 : 80;
    for (let i = 0; i < n && gravel.length < max; i++) gravel.push({ x: cellX(x) + rnd(-0.32, 0.32) * cs, y: cellY(y) + rnd(-0.32, 0.32) * cs,
      vx: rnd(-0.7, 0.7) * cs, vy: rnd(-1.5, 1.5) * cs, d: cs * rnd(0.24, 0.36), k: (Math.random() * 6) | 0, r: rnd(0, 6), vr: rnd(-8, 8) });
  }
  function gravelStep(dt) {
    const fim = oy + cs * 9.5;
    for (let i = gravel.length - 1; i >= 0; i--) {
      const p = gravel[i];
      p.vy += cs * 34 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      if (p.y > fim) gravel.splice(i, 1);
    }
  }
  function drawGravel() {
    const base = oy + cs * 8;
    for (const p of gravel) {
      const im = pedraSolta(p.k); if (!im) continue;
      ctx.globalAlpha = p.y > base ? Math.max(0, 1 - (p.y - base) / (cs * 1.5)) : 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.drawImage(im, -p.d / 2, -p.d / 2, p.d, p.d); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  async function onDrain(ev) {
    ev.items.forEach((it, i) => later(i * 0.035, () => {
      if (it.pit) { pedraCai(0, 0, 3); pedraCai(0, 3, 3); return; }
      vis.delete(it.piece.id); pedraCai(it.x, it.y, 5);
    }));
    for (const it of ev.items) if (!it.pit) dying.push({ p: it.piece, v: { x: it.x, y: it.y, s: 1, a: 1, sq: 0 }, t: 0, dur: 0.22, kind: 'drain' });
    f1Sound('pedras');
    if (f1 && f1.c) { f1.c.golpe(ev.items.length); f1.c.progresso(f1Frac()); }
    renderHUD();
    await wait(0.1 + Math.min(0.2, ev.items.length * 0.025));
  }
  // o poço repõe o tabuleiro: a joia dá lugar a um punhado de pedrinhas que vem de cima
  async function onPour(ev) {
    ev.items.forEach((it, i) => {
      dying.push({ p: it.old, v: { x: it.x, y: it.y, s: 1, a: 1, sq: 0 }, t: -i * 0.04, dur: 0.2 });
      const v = V(it.piece, it.x, it.y); v.y = it.y - 1.1; v.s = 0.4; v.a = 0;
      tween(v, { y: it.y, s: 1, a: 1 }, 0.24, 'in', i * 0.04);
    });
    f1Sound('pedras');
    await wait(0.26 + ev.items.length * 0.04);
  }
  // a jogada não desceu pedra: a água sobe um estágio
  async function onWater(ev) {
    if (!f1 || !f1.c) return;
    f1.c.agua(F1_AGUA[Math.min(3, ev.well)]); f1.c.susto(); f1Sound('pedras'); buzz([40, 50, 40]);
    if (!ev.drowned) showPraise(T(ev.well >= 2 ? 'f1.water2' : 'f1.water'), 'info');
    await wait(0.55);
  }
  // joias e pedrinhas quebradas numa combinação
  function f1Hit(removed) {
    if (!f1 || !f1.c) return;
    const n = removed.reduce((s, r) => s + (r.piece.kind === 'pebble' ? 1 : 0), 0);
    if (n) { f1Sound('pedras'); f1.c.golpe(n); f1.c.progresso(f1Frac()); }
  }

  // ---- ritmo, tutorial e vitória ----
  function f1AfterMove() {
    if (!f1 || !f1.c) return;
    f1.moves++;
    f1.c.progresso(f1Frac());
    if (LR.isWon(state)) return;
    if (f1.step < 3) { f1.step++; f1.pend = true; if (f1.step === 3) { save.tutorialDone = 1; persist(); track('tutorial_complete', { level: 1, mode: 'normal' }); } }
  }
  // ---------- 05/12: fase 1 com tabuleiro próprio do Design (f1-uma.js): pedras e joias caem juntas, filhote em vídeo ----------
  // O módulo cobre a tela por cima da fase; vitória, derrota, recompensas e medições continuam sendo as do jogo.
  const f1UmaOn = () => !!window.F1Uma;
  const F1U_BASE = 'assets/fase1/uma/', F1U_TEXTOS = ['dica', 'dicaPedras', 'dicaAgua', 'pedras', 'agua', 'venceu', 'continuar', 'perdeu', 'denovo'];
  function f1UmaSetup() {
    const host = document.createElement('div'); host.id = 'f1Uma';
    const area = document.createElement('div'); area.className = 'f1u-area'; host.appendChild(area);
    document.body.appendChild(host); document.documentElement.classList.add('f1uma-ativa'); // esconde o que ficou por baixo
    const cur = f1 = { uma: true, L: level, el: host, host, c: null, m: null, moves: 0, combo: 0, over: false, hand: null, snd: {}, tipT: 0, volta: null };
    const textos = {}; for (const k of F1U_TEXTOS) textos[k] = T('f1u.' + k);
    let p = null;
    cur.m = F1Uma.montar(area, { base: F1U_BASE, textos, cartao: false, modo: level.dificil ? 'dificil' : 'tutorial',
      aoSom: (n) => f1UmaSound(cur, n),
      aoDrenar: (n) => { if (f1 === cur && state) state.score += n * 30; },
      aoJogada: () => f1UmaMove(cur),
      aoVitoria: (etapa) => { if (etapa === 'fim') f1UmaWin(cur); },
      aoDerrota: () => {
        if (f1 !== cur || !state || runEnded) return;
        finishRun('lose', { reason: 'water' });
        if (!cur.L.oncinha) { breakStreak(); persist(); }
        cur.over = false;
        p.hidden = false;
      } });
    p = document.createElement('button'); p.type = 'button'; p.className = 'f1u-pausa'; p.setAttribute('aria-label', T('pause')); p.innerHTML = $('btnPause').innerHTML;
    p.onclick = openPause; area.querySelector('.f1u-palco').appendChild(p);
    // "Tentar de novo": é uma partida nova para o jogo também (medição de início, jogadas e pontos do zero)
    host.addEventListener('click', (e) => {
      if (!e.target.closest || !e.target.closest('.f1u-fim.perdeu button') || f1 !== cur) return;
      e.stopPropagation(); Sound.play('click');
      const again = () => {
        state.score = 0; state.moves = cur.L.moves; cur.moves = 0; cur.over = false; p.hidden = false;
        runStartedAt = Date.now(); runEnded = false; runStats.left = 0;
        track('level_start', { level: Number.isInteger(cur.L.id) ? cur.L.id : 0, mode: runMode(), moves: state.moves });
        cur.m.reiniciar();
      };
      if (!cur.L.dificil || cur.L.oncinha) again();
      else payEnergy(cur.L.id, false, (c) => { if (f1 !== cur) return; runCharged = !!c; closeModal(); again(); }, () => wipe(openMap));
    }, true);
    // voltando de outro app, o vídeo do filhote precisa ser chamado de novo
    cur.volta = () => { if (!document.hidden) host.querySelectorAll('video').forEach((v) => { if (v.style.opacity === '1' && v.paused && !v.ended) v.play().catch(() => {}); }); };
    document.addEventListener('visibilitychange', cur.volta);
  }
  function f1UmaMove(cur) {
    if (f1 !== cur || !state) return;
    cur.moves++; cur.combo = 0;
    state.moves = Math.max(0, cur.L.moves - cur.moves);
  }
  function f1UmaSound(cur, n) {
    if (f1 !== cur) return;
    if (n === 'joia') Sound.play('match', (cur.combo = 1));
    else if (n === 'combo') { Sound.play('match', ++cur.combo); buzz(12); }
    else if (n === 'flecha') Sound.play('line');
    else if (n === 'selo') Sound.play('barrel');
    else if (n === 'orbe') Sound.play('idol');
    else if (n === 'nao') Sound.play('bad');
    else if (n === 'escorre') f1Sound('pedras');
    else if (n === 'pedras') f1Sound('quebra');
    else if (n === 'agua') { Sound.play('sand'); buzz([40, 50, 40]); }
    else if (n === 'vitoria' || n === 'derrota') { // a partida acabou: sem pausa enquanto o filme final roda
      cur.over = true; const p = cur.host.querySelector('.f1u-pausa'); if (p) p.hidden = true;
      Sound.play(n === 'vitoria' ? 'idol' : 'lose');
    }
  }
  function f1UmaWin(cur) {
    if (f1 !== cur || level !== cur.L || scene !== 'play' || !state || runEnded) return;
    if (modalOpen()) closeModal();
    runStats.left = state.moves;
    for (const g of state.goals) if (g.type === 'pebble') g.count = g.target;
    state.score = Math.max(state.score, cur.L.stars[2]);
    if (cur.L.oncinha) { finishRun('win'); oncinhaWin(); }
    else showWin();
  }
  // Após a fase 10, Desafios permite repetir o resgate sem mexer no progresso.
  function startOncinha() { closeModal(); wipe(() => startLevel('oncinha')); }
  function oncinhaLeave() { abandonRun('map'); closeModal(); wipe(() => { openMap(); chalTab = 'chal'; openChallenges(); }); }
  function oncinhaWin() {
    const card = openModal('<h2 class="plaque-title">' + T('onca.ch.win') + '</h2><div class="orn"><i></i></div><i class="onca-spr onca-art"></i><p>' + T('onca.ch.wintext') + '</p>' +
      '<div class="btns"><button class="btn" id="mAgain" type="button">' + T('rg.again') + '</button><button class="btn dark small" id="mChal" type="button">' + T('rg.tochal') + '</button></div>');
    card.querySelector('#mAgain').onclick = () => { Sound.play('click'); startOncinha(); };
    card.querySelector('#mChal').onclick = () => { Sound.play('click'); oncinhaLeave(); };
  }
  function oncinhaCardHTML() {
    if (!f1UmaOn() || !templeOpen()) return '';
    return '<li class="chal chal-rescue chal-oncinha"><div class="chal-scene" style="background-image:url(assets/ui-lr/resgate-onca.webp)"></div>' +
      '<div class="chal-txt"><b>' + T('onca.ch.title') + '</b><span>' + T('onca.ch.desc') + '</span></div>' +
      '<div class="chal-foot"><small>' + T('rg.cardfoot') + '</small><button class="chal-go" type="button" data-oncinha="1">' + T('play') + '</button></div></li>';
  }
  const oncaPreHTML = () => (save.oncaPrize ? '' : '<div class="onca-pre"><i class="onca-spr"></i><span>' + T('onca.pre') + '</span></div>');
  // texto do passo, abaixo do tabuleiro
  function f1Tip(text, secs) {
    if (!f1) return;
    clearTimeout(f1.tipT); hideTutorialTip(); showTutorialTip(text);
    tutTip.classList.add('f1-tip');
    if (secs) f1.tipT = setTimeout(hideTutorialTip, secs * 1000);
  }
  // passos 1 e 2: só vale a jogada da mão (trocar, depois juntar 3); passo 3: jogo livre, a mão volta se parar
  function f1Step() {
    if (!f1 || !state) return;
    const mv = f1BestMove(); if (!mv) return;
    hint = mv; idle = 0;
    if (f1.step < 3) { tutorialMove = mv; f1Tip(T('f1.t' + f1.step)); f1Hand(true, mv); }
    else { f1Tip(T('f1.t3'), 4.5); f1Hand(true, mv); }
  }
  // quem já venceu a fase 1 não precisa das duas jogadas travadas
  function f1Guide() {
    if (!f1 || busy || !state) return;
    f1.step = save.stars[1] ? 3 : 1;
    f1Step();
  }
  function f1Idle() {
    if (f1 && !f1.uma && !f1.hand && hint && idle > 3.2 && !modalOpen()) f1Hand(true, hint);
  }
  // a água chegou lá em cima (ou acabaram as jogadas): sem comprar jogadas, é tentar de novo
  async function f1Defeat() {
    f1Hand(false); hideTutorialTip();
    const cur = f1, L = level; if (!cur || !cur.c) return;
    cur.c.agua(F1_AGUA[3]); cur.c.susto();
    finishRun('lose', { reason: state.drowned ? 'water' : 'moves' });
    Sound.play('lose');
    await wait(1.1); if (f1 !== cur || level !== L || scene !== 'play') return;
    const card = openModal('<div class="eyebrow">' + T('level') + ' 1</div><h2 class="plaque-title">' + T('f1.lose') + '</h2><div class="orn"><i></i></div><p>' + T('f1.lose.say') + '</p>' +
      '<div class="btns"><button class="btn" id="mRetry" type="button">' + T('f1.retry') + '</button><button class="btn dark small" id="mMap" type="button">' + T('map') + '</button></div>');
    card.classList.add('f1-lose');
    card.querySelector('#mRetry').onclick = () => { Sound.play('click'); closeModal(); startLevel(1); };
    card.querySelector('#mMap').onclick = () => { Sound.play('click'); closeModal(); wipe(openMap); };
  }
  async function f1Victory() {
    f1Hand(false); hideTutorialTip();
    const cur = f1; if (!cur || !cur.c) return;
    await wait(0.25); if (f1 !== cur) return;
    try { await cur.c.vitoria(); } catch (e) {}
    await wait(0.2);
  }
  // jogada sugerida: a combinação que encosta em mais pedrinhas (e, no empate, a mais baixa, embaixo delas)
  function f1BestMove() {
    let best = null, top = -1;
    for (const mv of LR.allMoves(state)) {
      const [a, b] = mv, pa = state.grid[a[1]][a[0]], pb = state.grid[b[1]][b[0]];
      state.grid[a[1]][a[0]] = pb; state.grid[b[1]][b[0]] = pa;
      const hit = new Set(); let v = 0;
      for (const g of LR.findGroups(state)) for (const [x, y] of g.cells) {
        v += y + 2;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = LR.inside(state, x + dx, y + dy) && state.grid[y + dy][x + dx]; if (q && q.kind === 'pebble') hit.add(q.id); }
        for (let yy = y - 1; yy >= 0; yy--) { const q = state.grid[yy][x]; if (q && q.kind === 'pebble') { v += 3; break; } }
      }
      state.grid[a[1]][a[0]] = pa; state.grid[b[1]][b[0]] = pb;
      v += hit.size * 100;
      if (v > top) { top = v; best = mv; }
    }
    return best;
  }
  // com a jogada travada, o resto do tabuleiro escurece e as duas casas ganham contorno
  function drawTutorialFocus() {
    if (!tutorialMove || busy) return;
    const [a, b] = tutorialMove, x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]) + 1, h = Math.abs(a[1] - b[1]) + 1;
    const X = ox + x0 * cs, Y = oy + y0 * cs;
    ctx.fillStyle = 'rgba(4,8,6,.5)';
    ctx.fillRect(ox, oy, cs * state.W, y0 * cs);
    ctx.fillRect(ox, Y + h * cs, cs * state.W, (state.H - y0 - h) * cs);
    ctx.fillRect(ox, Y, x0 * cs, h * cs);
    ctx.fillRect(X + w * cs, Y, (state.W - x0 - w) * cs, h * cs);
    ctx.strokeStyle = 'rgba(255,226,140,' + (0.75 + 0.25 * Math.sin(now * 6)) + ')'; ctx.lineWidth = Math.max(2, cs * 0.07);
    ART.roundRect(ctx, X + 1, Y + 1, w * cs - 2, h * cs - 2, cs * 0.2); ctx.stroke();
  }
  // 04/12: quem é novo e ainda não mexeu na fase 1 vê a mesma mão apontando uma jogada boa, depois do resumo do objetivo
  let firstHand = null, firstHandKey = '';
  function firstHandTick() {
    const want = scene === 'play' && state && level && level.id === 1 && !level.hook && !level.hard && !level.weekly && !level.rescue && !level.puzzle &&
      !busy && !drag && hint && !modalOpen() && (firstLesson() || idle > 8);
    const key = want ? [cs, ox, oy, hint].join() : '';
    if (key === firstHandKey) return;
    if (firstHand) { firstHand.remove(); firstHand = null; }
    firstHandKey = key;
    if (want) firstHand = handAt(hint);
  }
  function f1Hand(on, mv) {
    if (f1 && f1.hand) { f1.hand.remove(); f1.hand = null; }
    if (!on || !f1 || !mv) return;
    f1.hand = handAt(mv);
  }
  function handAt(mv) {
    const h = document.createElement('div'); h.className = 'f1-hand'; h.setAttribute('aria-hidden', 'true');
    const cr = canvas.getBoundingClientRect();
    const ax = cr.left + ox + (mv[0][0] + 0.5) * cs, ay = cr.top + oy + (mv[0][1] + 0.5) * cs, bx = cr.left + ox + (mv[1][0] + 0.5) * cs, by = cr.top + oy + (mv[1][1] + 0.5) * cs;
    h.style.cssText = 'left:' + ax + 'px;top:' + ay + 'px;--dx:' + (bx - ax) + 'px;--dy:' + (by - ay) + 'px';
    h.innerHTML = '<svg viewBox="0 0 64 64"><path d="M26 6c3 0 5 2 5 5v18l2-1c2-1 5 0 6 2l1 2 2-1c2-1 5 0 6 2l1 2 2-1c3-1 6 1 6 4v10c0 9-6 16-15 16h-6c-5 0-9-2-12-6L10 40c-2-2-2-5 0-7s5-2 7 0l4 4V11c0-3 2-5 5-5z" fill="#fff" stroke="#3a2a12" stroke-width="3" stroke-linejoin="round"/></svg>';
    document.body.appendChild(h);
    return h;
  }
  async function afterMove() {
    if (level.hook) f1AfterMove();
    renderHUD();
    if (state.cursed) { showLose(); return; } // ídolo amaldiçoado zerou
    if (level.weekly && state.moves <= 0) { showWeekly(); return; }
    if (level.hook && LR.isWon(state)) { // o filhote escapou: cena da vitória no lugar da sobra de jogadas
      const L = level; runStats.left = state.moves;
      await f1Victory();
      if (level !== L || scene !== 'play' || !state) return;
      state.score = Math.max(state.score + Math.min(state.moves, 6) * 40, L.stars[2]); renderHUD(); showWin(); return;
    }
    if (LR.isWon(state)) { runStats.left = state.moves; if (!level.run && !level.rescue) await treasureRush(); showWin(); return; } // nos desafios as jogadas que sobram seguem pra próxima etapa
    if (level.hook && (state.drowned || state.moves <= 0)) { await f1Defeat(); return; } // fase 1 do filhote: água no alto ou sem jogadas
    if (state.moves <= 0) { showLose(); return; }
    busy = false;
    if (level.hook && f1 && f1.pend) { f1.pend = false; f1Step(); }
  }

  async function treasureRush() {
    await wait(0.25);
    if (state.moves > 0) {
      const rushArt = paintedWord('rush');
      showPraise(T('rush'), rushArt ? 'art rush' : 'banner', rushArt);
      Sound.play('rush');
      Sound.voice('rush', I18N.lang);
      await wait(0.7);
    }
    await play(LR.treasureRush(state));
    renderHUD();
    await wait(0.35);
  }

  // ---------- transição entre telas (24/11) ----------
  // View Transitions API (a tela nova entra com zoom suave por cima da antiga) + brilho dourado cruzando a tela.
  // Entrar (menu > mapa > fase) = zoom pra frente; voltar = zoom pra trás; mesma tela (trocar de mundo) = troca suave.
  // Sem suporte (WebView/navegador antigo): fade escuro rápido. Só opacity/transform, nada de clip-path (pesado no celular).
  let wiping = false;
  const SCENE_RANK = { menu: 0, map: 1, tutorial: 1, play: 2 };
  function wipe(fn) {
    const el = $('wipe');
    const reduced = REDUCED || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced || !el.animate || wiping) { fn(); return; }
    if (!el.firstChild) el.innerHTML = '<i class="wv"></i><i class="ws"></i>';
    const veil = el.querySelector('.wv'), glint = el.querySelector('.ws'), root = document.documentElement;
    const from = SCENE_RANK[scene] != null ? SCENE_RANK[scene] : 1;
    const dirNow = () => { const to = SCENE_RANK[scene] != null ? SCENE_RANK[scene] : from; return to > from ? 'in' : to < from ? 'out' : 'swap'; };
    const shine = (dir) => {
      const back = dir === 'out';
      glint.animate([
        { transform: 'translateX(' + (back ? 380 : -120) + '%) skewX(-16deg)', opacity: 0 },
        { opacity: 1, offset: .4 },
        { transform: 'translateX(' + (back ? -120 : 380) + '%) skewX(-16deg)', opacity: 0 },
      ], { duration: 640, easing: 'cubic-bezier(.4,0,.2,1)' });
    };
    wiping = true;
    Sound.play('swap');
    // passo 1 (resposta imediata ao toque): a tela atual escurece em 130 ms. Montar o mapa/fase pesa no celular, e esse
    // trabalho acontece escondido atrás do escuro, sem a imagem "congelar" à vista.
    el.style.pointerEvents = 'auto';
    const a = veil.animate([{ opacity: 0 }, { opacity: .94 }], { duration: 130, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => {
      // passo 2: troca a tela. Com View Transitions a tela nova entra com zoom suave + brilho; sem suporte, o escuro só clareia.
      const finish = () => { veil.getAnimations().forEach((x) => x.cancel()); el.style.pointerEvents = 'none'; wiping = false; };
      if (document.startViewTransition) {
        let vt = null;
        try {
          vt = document.startViewTransition(() => {
            fn(); // não espera a fase terminar de montar: só a parte síncrona vai pra foto da tela nova
            veil.getAnimations().forEach((x) => x.cancel()); // a tela nova nasce sem o escuro; o escuro fica só na foto da antiga
            const dir = dirNow(); root.dataset.vt = dir; shine(dir);
          });
        } catch (e) { vt = null; }
        if (vt) {
          vt.updateCallbackDone.catch((e) => { try { console.error(e); } catch (x) {} });
          vt.finished.catch(() => {}).then(() => { delete root.dataset.vt; finish(); });
          return;
        }
      }
      try { fn(); } catch (e) { finish(); throw e; }
      shine(dirNow());
      veil.animate([{ opacity: .94 }, { opacity: 0 }], { duration: 320, delay: 60, easing: 'ease-in', fill: 'forwards' }).onfinish = finish;
    };
  }
  // vibração curta no celular (segue a chave de SOM)
  function buzz(p) { try { if (navigator.vibrate && Sound.sfx) navigator.vibrate(p); } catch (e) {} }

  // ---------- efeitos ----------
  const addShake = (v) => { if (!REDUCED) shake = Math.max(shake, v); };
  function praise(n) {
    if (n <= praiseLevel) return;
    praiseLevel = n;
    // em português: palavra pintada estilo Solar (Ótimo/Incrível/Lendário); senão, texto
    const art = paintedWord('p' + n);
    showPraise(T('praise.' + n), art ? 'art p' + n : '', art);
    Sound.voice('p' + n, I18N.lang);
  }
  function showPraise(text, cls, img) {
    const el = document.createElement('div');
    el.className = 'praise' + (cls ? ' ' + cls : '');
    if (scene === 'play' && level && level.rescue && state) { el.classList.add('rg-over'); el.style.top = Math.round(oy + cs * 3.4) + 'px'; }
    if (img) { el.innerHTML = '<img alt="" src="' + img + '">'; el.setAttribute('aria-label', text); } else el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => { if (!/^#evento-/.test(location.hash)) el.remove(); }, 1150);
  }
  function beam(dir, at) { parts.push({ type: 'beam', dir, at, life: 0, max: 0.38 }); }
  function ring(x, y, color, r) { parts.push({ type: 'ring', x: cellX(x), y: cellY(y), r: r * cs, color, life: 0, max: 0.45 }); }
  function burst(x, y, p) {
    const g = p.color != null ? ART.GEMS[p.color] : null;
    const px = cellX(x), py = cellY(y);
    for (let i = 0, n = APP || LITE ? 6 : 9; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = cs * (2 + Math.random() * 4);
      parts.push({ type: 'shard', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - cs * 2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
        size: cs * (0.07 + Math.random() * 0.07), color: g ? ART.hsl(g.h, g.s, g.l + Math.random() * 30) : '#f5c94f', life: 0, max: 0.55 + Math.random() * 0.3 });
    }
    sparks(x, y, APP || LITE ? 3 : 5, g ? ART.hsl(g.h, 60, 85) : '#fff3b0');
  }
  function sparks(x, y, n, color) {
    const px = cellX(x), py = cellY(y);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = cs * (1 + Math.random() * 3);
      parts.push({ type: 'spark', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: cs * (0.05 + Math.random() * 0.05), color, life: 0, max: 0.4 + Math.random() * 0.3 });
    }
  }
  function fire(x, y, n) {
    const px = cellX(x), py = cellY(y);
    if (APP || LITE) n = Math.ceil(n * (LITE ? 0.5 : 0.6));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = cs * (2 + Math.random() * 5);
      parts.push({ type: 'spark', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: cs * (0.08 + Math.random() * 0.1), color: Math.random() < 0.5 ? '#ff9a3c' : '#ffd36a', life: 0, max: 0.5 + Math.random() * 0.3 });
    }
  }
  function dust(x, y) {
    const px = cellX(x), py = cellY(y);
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, sp = cs * (0.6 + Math.random() * 1.5);
      parts.push({ type: 'dust', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: cs * (0.12 + Math.random() * 0.12), color: 'rgba(160,150,128,', life: 0, max: 0.6 });
      parts.push({ type: 'shard', x: px, y: py, vx: Math.cos(a) * sp * 2, vy: Math.sin(a) * sp * 2 - cs * 2, rot: 0, vr: 8, size: cs * 0.07, color: '#6f6858', life: 0, max: 0.6 });
    }
  }
  function sandPuff(x, y) {
    const px = cellX(x), py = cellY(y);
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, sp = cs * (0.5 + Math.random());
      parts.push({ type: 'dust', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: cs * (0.1 + Math.random() * 0.1), color: 'rgba(220,181,122,', life: 0, max: 0.55 });
    }
  }
  function leaves(x, y) {
    const px = cellX(x), py = cellY(y);
    for (let i = 0; i < 6; i++) {
      parts.push({ type: 'leaf', x: px, y: py, vx: (Math.random() - 0.5) * cs * 3, vy: -cs * (1 + Math.random() * 2), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, size: cs * 0.1, color: Math.random() < 0.5 ? '#5fa046' : '#3f8a34', life: 0, max: 0.9 });
    }
  }

  // brasas douradas subindo (no lugar dos vaga-lumes)
  let embers = [];
  function initFlies() {
    embers = [];
    const n = Math.round(Math.min(60, (W * H) / 16000));
    for (let i = 0; i < n; i++) embers.push({ x: Math.random() * W, y: Math.random() * H, sp: 12 + Math.random() * 30, ph: Math.random() * 6, sw: 0.4 + Math.random() * 0.8, r: 0.8 + Math.random() * 1.6 });
  }

  // camada do tabuleiro: pedra, filete de ouro e casas fundas (redesenha só quando muda tamanho ou fase)
  let boardLayer = null, boardLayerX = 0, boardLayerY = 0;
  // blocos de ruína (folha: ruin1 calendário, ruin2 musgo, ruin3 runa acesa, ruin4 raízes).
  // Escolha dele (15/10): todas as casas com o mesmo bloco, o de musgo (misturado ficou bagunçado)
  const RUIN_KEYS = ['ruin2'];
  const ruinPick = () => 0;
  function buildBoardLayer() {
    const G = window.ART_DATA && ART_DATA.boardGrid;
    if (save.skins.board === 'forest' && FOREST.frame && FOREST.tile) return buildForestBoard();
    if (ART.board && G && state.W === 8 && state.H === 8) return buildPaintedBoard(G);
    buildCodeBoard();
  }
  // Tabuleiro da Floresta: mesmas casas e mesmo espaço do padrão. A moldura é recortada para nunca cobrir uma casa;
  // areia, obstáculos, chefes e barra continuam desenhados por cima, como no tabuleiro padrão.
  function buildForestBoard() {
    const BW = state.W, BH = state.H, side = cs * .6, top = cs * .62, bot = cs * .68;
    const iw = BW * cs + side * 2, ih = BH * cs + top + bot;
    const cv = document.createElement('canvas'); cv.width = Math.round(iw * dpr); cv.height = Math.round(ih * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high';
    const im = FOREST.frame, [l, t, r, b] = FOREST.in, W0 = im.naturalWidth, H0 = im.naturalHeight;
    const sx = [0, l, r, W0], sy = [0, t, b, H0], dx = [0, side, side + BW * cs, iw], dy = [0, top, top + BH * cs, ih];
    g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = cs * .45; g.shadowOffsetY = cs * .1;
    g.fillStyle = '#0c1511'; g.fillRect(side * .5, top * .5, BW * cs + side, BH * cs + top); g.restore();
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (i !== 1 || j !== 1) g.drawImage(im, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
    g.clearRect(side, top, BW * cs, BH * cs); g.fillStyle = '#0c1511'; g.fillRect(side, top, BW * cs, BH * cs);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const X = side + x * cs, Y = top + y * cs;
      if (state.mask[y][x]) {
        g.drawImage(FOREST.tile, X + .5, Y + .5, cs - 1, cs - 1);
        g.fillStyle = (x + y) % 2 ? 'rgba(3,10,7,.52)' : 'rgba(3,10,7,.40)'; g.fillRect(X + .5, Y + .5, cs - 1, cs - 1); // fundo escuro: as joias se destacam
      } else {
        const ruin = nodeImgObj(RUIN_KEYS[0]); if (ruin) g.drawImage(ruin, X, Y, cs, cs);
      }
    }
    boardLayer = cv; boardLayerX = ox - side; boardLayerY = oy - top;
  }
  // tabuleiro pintado (IA): a imagem é esticada pra grade pintada cair exatamente nas casas do jogo
  function buildPaintedBoard(G) {
    const im = ART.board, sx = cs / (G.w / 8), sy = cs / (G.h / 8);
    const iw = (im.naturalWidth || im.width) * sx, ih = (im.naturalHeight || im.height) * sy;
    const ix = ox - G.x * sx, iy = oy - G.y * sy;
    const c = document.createElement('canvas');
    c.width = Math.round(iw * dpr); c.height = Math.round(ih * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.imageSmoothingQuality = 'high';
    g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = cs * 0.5; g.shadowOffsetY = cs * 0.12;
    g.drawImage(im, 0, 0, iw, ih);
    g.restore();
    // areia dourada escorrendo pela direita e pelo canto de baixo, como na referência
    const sandIm = ART.pieceImage('sand');
    if (sandIm) {
      const W2 = Math.ceil(iw), H2 = Math.ceil(ih);
      const lc = document.createElement('canvas'); lc.width = W2; lc.height = H2;
      const sg = lc.getContext('2d');
      const tile = document.createElement('canvas'); tile.width = tile.height = Math.max(16, Math.round(cs * 3.2));
      tile.getContext('2d').drawImage(sandIm, sandIm.width * 0.18, sandIm.height * 0.18, sandIm.width * 0.64, sandIm.height * 0.64, 0, 0, tile.width, tile.height);
      sg.fillStyle = sg.createPattern(tile, 'repeat'); sg.fillRect(0, 0, W2, H2);
      const mk = document.createElement('canvas'); mk.width = W2; mk.height = H2;
      const mg = mk.getContext('2d'); mg.globalCompositeOperation = 'lighter';
      const gx = ox - ix, gy = oy - iy;
      const blobs = [[8.15, 3.4, 0.75], [7.95, 4.7, 0.95], [7.7, 5.9, 1.1], [7.45, 7.0, 1.25], [6.5, 8.0, 1.05], [5.4, 8.2, 0.75]];
      for (const [bx, by, br] of blobs) {
        const X = gx + bx * cs, Y = gy + by * cs, R = br * cs;
        const rg = mg.createRadialGradient(X, Y, 0, X, Y, R);
        rg.addColorStop(0, 'rgba(0,0,0,0.6)'); rg.addColorStop(0.5, 'rgba(0,0,0,0.3)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        mg.fillStyle = rg; mg.fillRect(X - R, Y - R, R * 2, R * 2);
      }
      sg.globalCompositeOperation = 'destination-in'; sg.drawImage(mk, 0, 0);
      g.save(); g.shadowColor = 'rgba(40,24,6,0.55)'; g.shadowBlur = cs * 0.15; g.drawImage(lc, 0, 0, iw, ih); g.restore();
    }
    // casas que não existem na fase: blocos de ruína que não quebram (pintados; fosso escuro só enquanto a arte carrega)
    const dark = g.createPattern(TEX.get('dark'), 'repeat');
    const ruins = RUIN_KEYS.map(nodeImgObj);
    const ready = ruins.every(Boolean);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (state.mask[y][x]) continue;
      const X = ox - ix + x * cs, Y = oy - iy + y * cs;
      g.fillStyle = dark; g.fillRect(X - 1, Y - 1, cs + 2, cs + 2);
      if (ready) {
        g.drawImage(ruins[ruinPick(x, y)], X, Y, cs, cs);
        // sombra leve no pé do bloco pra ele assentar na moldura
        const sh = g.createLinearGradient(0, Y + cs * 0.7, 0, Y + cs);
        sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = sh; g.fillRect(X, Y, cs, cs);
        continue;
      }
      const sh = g.createLinearGradient(0, Y, 0, Y + cs);
      sh.addColorStop(0, 'rgba(0,0,0,0.85)'); sh.addColorStop(1, 'rgba(0,0,0,0.55)');
      g.fillStyle = sh; g.fillRect(X - 1, Y - 1, cs + 2, cs + 2);
    }
    // a arte ainda não carregou: refaz a camada quando chegar
    if (!ready) for (const k of RUIN_KEYS) { const im = nodeImgs[k]; if (im && !im.complete) im.addEventListener('load', () => { if (state) buildBoardLayer(); }, { once: true }); }
    boardLayer = c; boardLayerX = ix; boardLayerY = iy;
  }
  function buildCodeBoard() {    const M = Math.round(cs * 0.55), BW = state.W, BH = state.H;
    const c = document.createElement('canvas');
    c.width = Math.round((BW * cs + M * 2) * dpr); c.height = Math.round((BH * cs + M * 2) * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr); g.translate(M, M);
    const shape = (pad, r) => {
      g.beginPath();
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
        if (!state.mask[y][x]) continue;
        const X = x * cs - pad, Y = y * cs - pad, w = cs + pad * 2;
        g.moveTo(X + r, Y); g.arcTo(X + w, Y, X + w, Y + w, r); g.arcTo(X + w, Y + w, X, Y + w, r); g.arcTo(X, Y + w, X, Y, r); g.arcTo(X, Y, X + w, Y, r); g.closePath();
      }
    };
    const P = Math.max(10, cs * 0.24);
    // sombra projetada
    g.save(); g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = cs * 0.6; g.shadowOffsetY = cs * 0.15;
    shape(P, cs * 0.22); g.fillStyle = '#0a0907'; g.fill('nonzero'); g.restore();
    // laje de pedra
    shape(P, cs * 0.22);
    g.save(); g.clip('nonzero');
    g.fillStyle = g.createPattern(TEX.get('slab'), 'repeat'); g.fillRect(-M, -M, BW * cs + M * 2, BH * cs + M * 2);
    const lit = g.createLinearGradient(0, -P, 0, BH * cs + P);
    lit.addColorStop(0, 'rgba(255,220,160,0.16)'); lit.addColorStop(0.5, 'rgba(0,0,0,0.2)'); lit.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = lit; g.fillRect(-M, -M, BW * cs + M * 2, BH * cs + M * 2);
    g.restore();
    // filete de ouro + vala escura
    const gold = g.createLinearGradient(0, -P, 0, BH * cs + P);
    gold.addColorStop(0, '#fff0bd'); gold.addColorStop(0.25, '#d4a84b'); gold.addColorStop(0.55, '#7c5a1c'); gold.addColorStop(0.8, '#d9ae58'); gold.addColorStop(1, '#8e6420');
    shape(P * 0.5, cs * 0.16); g.fillStyle = gold; g.fill('nonzero');
    shape(P * 0.5 - 1.6, cs * 0.15); g.fillStyle = '#0b0906'; g.fill('nonzero');
    // casas: pedra escura funda, com sombra interna em cima
    const dark = g.createPattern(TEX.get('dark'), 'repeat');
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (!state.mask[y][x]) continue;
      const X = x * cs + 1.5, Y = y * cs + 1.5, w = cs - 3;
      ART.roundRect(g, X, Y, w, w, cs * 0.1);
      g.fillStyle = dark; g.fill();
      g.fillStyle = (x + y) % 2 ? 'rgba(255,230,180,0.045)' : 'rgba(0,0,0,0.12)'; g.fill();
      g.save(); g.clip();
      const ins = g.createLinearGradient(0, Y, 0, Y + w);
      ins.addColorStop(0, 'rgba(0,0,0,0.6)'); ins.addColorStop(0.25, 'rgba(0,0,0,0)'); ins.addColorStop(0.9, 'rgba(0,0,0,0)'); ins.addColorStop(1, 'rgba(255,220,160,0.08)');
      g.fillStyle = ins; g.fillRect(X, Y, w, w);
      g.restore();
    }
    // losangos de ouro nos cantos da laje
    const corners = [[0, 0], [BW - 1, 0], [0, BH - 1], [BW - 1, BH - 1]];
    for (const [x, y] of corners) {
      if (!state.mask[y][x]) continue;
      const X = x === 0 ? -P * 0.5 : BW * cs + P * 0.5, Y = y === 0 ? -P * 0.5 : BH * cs + P * 0.5;
      g.save(); g.translate(X, Y); g.rotate(Math.PI / 4);
      g.shadowColor = 'rgba(255,210,120,0.8)'; g.shadowBlur = 10;
      g.fillStyle = gold; g.fillRect(-P * 0.28, -P * 0.28, P * 0.56, P * 0.56);
      g.restore();
    }
    boardLayer = c; boardLayerX = ox - M; boardLayerY = oy - M;
  }

  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      if (p.vx != null) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.type === 'shard') p.vy += cs * 22 * dt;
        if (p.type === 'leaf') { p.vy += cs * 4 * dt; p.vx *= 0.97; }
        if (p.type === 'spark' || p.type === 'dust') { p.vx *= 0.92; p.vy *= 0.92; }
        if (p.rot != null) p.rot += p.vr * dt;
      }
    }
    if (gravel.length) gravelStep(dt);
    for (let i = floats.length - 1; i >= 0; i--) { if (floats[i].hold) continue; floats[i].t += dt; if (floats[i].t > 0.9) floats.splice(i, 1); }
    for (let i = dying.length - 1; i >= 0; i--) { dying[i].t += dt; if (dying[i].t >= dying[i].dur) dying.splice(i, 1); }
    for (let i = glints.length - 1; i >= 0; i--) { glints[i].t += dt; if (glints[i].t > 0.7) glints.splice(i, 1); }
    shake = Math.max(0, shake - dt * 1.6);
    if (scene === 'play' && state) {
      glintClock += dt;
      if (glintClock > 0.35) {
        glintClock = 0;
        const x = (Math.random() * state.W) | 0, y = (Math.random() * state.H) | 0;
        const p = LR.inside(state, x, y) && state.grid[y][x];
        if (p && p.kind === 'gem' && !p.special) glints.push({ id: p.id, t: 0 });
      }
      if (!busy && !modalOpen()) {
        idle += dt;
        const limit = level.id === 1 ? 1.5 : level.id <= 3 ? 3 : 6;
        if (idle > limit && !hint) hint = level.hook ? f1BestMove() : LR.findMove(state);
        if (level.hook) f1Idle();
      }
    }
    firstHandTick();
  }

  // ---------- desenho ----------
  function draw() {
    if (f1 && f1.uma && scene === 'play') return; // o tabuleiro do módulo cobre a tela: nada a desenhar por baixo
    if (scene === 'map' && window.LRMap3 && LRMap3.on) return; // o mapa v3 cobre a tela toda: não redesenhar o fundo escondido
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (backdrop) ctx.drawImage(backdrop, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!LITE) drawEmbers(lastDt);
    if (scene === 'play' && state && !(f1 && f1.uma)) { drawBoard(); drawIntro(); }
  }

  let emberC = null;
  function emberSprite() {
    if (emberC) return emberC;
    emberC = document.createElement('canvas'); emberC.width = emberC.height = 32;
    const x = emberC.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,214,140,1)'); g.addColorStop(0.35, 'rgba(240,150,60,0.5)'); g.addColorStop(1, 'rgba(240,150,60,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    return emberC;
  }
  function drawEmbers(dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      e.y -= e.sp * (dt || 0.016); e.ph += (dt || 0.016);
      if (e.y < -10) { e.y = H + 10; e.x = Math.random() * W; }
      const x = e.x + Math.sin(e.ph * e.sw) * 14;
      const a = (0.35 + 0.35 * Math.sin(e.ph * 3 + e.x)) * Math.min(1, e.y / (H * 0.25));
      ctx.globalAlpha = Math.max(0, a);
      ctx.drawImage(emberSprite(), x - e.r * 4, e.y - e.r * 4, e.r * 8, e.r * 8);
    }
    ctx.restore();
  }

  // 02/11: rio (água pintada correndo na fileira, seta de pedra nas pontas) e faixa vermelha da saída do ladrão
  function drawMechanics(BW) {
    ctx.save();
    const water = nodeImgObj('rioagua'), arrow = nodeImgObj('rioseta');
    for (const r of level.river || []) {
      const y0 = oy + r.row * cs, ym = y0 + cs / 2;
      if (water) {
        ctx.save();
        ctx.beginPath(); ctx.rect(ox, y0, cs * BW, cs); ctx.clip();
        const tw = cs * water.naturalWidth / water.naturalHeight, off = ((now * cs * 0.5 * r.dir) % tw + tw) % tw;
        for (let x = ox - tw + off; x < ox + cs * BW; x += tw) ctx.drawImage(water, x, y0, tw, cs);
        ctx.restore();
      }
      if (arrow) {
        const aw = cs * 0.52, ah = aw * arrow.naturalHeight / arrow.naturalWidth;
        for (const edge of [ox - aw * 0.52, ox + cs * BW + aw * 0.52]) {
          ctx.save(); ctx.translate(edge, ym); ctx.scale(r.dir, 1); ctx.drawImage(arrow, -aw / 2, -ah / 2, aw, ah); ctx.restore();
        }
      }
    }
    // placas de pressão e trilho da vagoneta ficam no chão
    (state.plates || []).forEach((q) => {
      const im = nodeImgObj(q.on ? 'plate1' : 'plate0'), x = ox + q.x * cs, y = oy + q.y * cs;
      if (im) { ctx.drawImage(im, x, y, cs, cs); return; }
      ctx.fillStyle = q.on ? 'rgba(70,235,215,0.55)' : 'rgba(255,200,80,0.5)'; ctx.fillRect(x + cs * 0.06, y + cs * 0.06, cs * 0.88, cs * 0.88);
      ctx.strokeStyle = q.on ? '#7ff5e4' : '#ffd77a'; ctx.lineWidth = Math.max(2, cs * 0.05); ctx.strokeRect(x + cs * 0.06, y + cs * 0.06, cs * 0.88, cs * 0.88);
    });
    if (level.cart) {
      ctx.strokeStyle = 'rgba(200,170,110,0.75)'; ctx.lineWidth = Math.max(3, cs * 0.1); ctx.setLineDash([cs * 0.16, cs * 0.1]);
      ctx.beginPath(); level.cart.path.forEach(([x, y], i) => { const px = cellX(x), py = oy + (y + 0.5) * cs; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke(); ctx.setLineDash([]);
    }
    if (level.thief) {
      ctx.fillStyle = 'rgba(255,40,30,' + (0.34 + 0.14 * Math.sin(now * 4)) + ')';
      ctx.fillRect(ox, oy, cs * BW, cs);
    }
    ctx.restore();
  }
  // o que fica por cima das joias: água, escuridão e a vagoneta
  function drawOverPieces(BW, BH) {
    if (state.flood > 0) {
      const y0 = oy + (BH - state.flood) * cs, water = nodeImgObj('rioagua');
      ctx.save(); ctx.globalAlpha = 0.55;
      if (water) { const tw = cs * water.naturalWidth / water.naturalHeight, off = (now * cs * 0.25) % tw; for (let r = 0; r < state.flood; r++) for (let x = ox - tw + off; x < ox + cs * BW; x += tw) { ctx.save(); ctx.beginPath(); ctx.rect(ox, y0 + r * cs, cs * BW, cs); ctx.clip(); ctx.drawImage(water, x, y0 + r * cs, tw, cs); ctx.restore(); } }
      else { ctx.fillStyle = 'rgba(30,140,200,1)'; ctx.fillRect(ox, y0, cs * BW, cs * state.flood); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(190,245,255,0.95)'; ctx.lineWidth = Math.max(2, cs * 0.05); ctx.beginPath(); ctx.moveTo(ox, y0); ctx.lineTo(ox + cs * BW, y0); ctx.stroke();
    }
    if (state.lit) {
      ctx.fillStyle = 'rgba(4,3,8,0.93)';
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (state.mask[y][x] && !state.lit[y][x]) ctx.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5);
      const torch = nodeImgObj('torch');
      for (const [x, y] of (level.dark && level.dark.torches) || []) {
        const cx = cellX(x), cy = oy + (y + 0.5) * cs;
        if (torch) { const r = cs * 0.2, tx = cx + cs * 0.27, ty = cy - cs * 0.27; ctx.save(); ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(torch, tx - r, ty - r, r * 2, r * 2); ctx.restore(); ctx.strokeStyle = 'rgba(255,190,90,0.9)'; ctx.lineWidth = Math.max(1.5, cs * 0.03); ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(255,170,60,' + (0.7 + 0.3 * Math.sin(now * 8 + x)) + ')'; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.14, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (level.cart) {
      const a = level.cart.path[Math.min(state.cartI, level.cart.path.length - 1)], im = nodeImgObj('cart'), cx = cellX(a[0]), cy = oy + (a[1] + 0.5) * cs;
      if (im) { const k = cs * 0.56, ix = cx + cs * 0.5 - k, iy = cy - cs * 0.5; ctx.save(); ART.roundRect(ctx, ix, iy, k, k, cs * 0.08); ctx.clip(); ctx.drawImage(im, ix, iy, k, k); ctx.restore(); ctx.strokeStyle = '#ffd77a'; ctx.lineWidth = Math.max(1.5, cs * 0.03); ART.roundRect(ctx, ix, iy, k, k, cs * 0.08); ctx.stroke(); }
      else { const ic = ART.nodeImg('chest'); ctx.fillStyle = 'rgba(120,70,20,0.95)'; ART.roundRect(ctx, cx - cs * 0.34, cy - cs * 0.24, cs * 0.68, cs * 0.48, cs * 0.08); ctx.fill(); ctx.strokeStyle = '#ffd77a'; ctx.lineWidth = Math.max(2, cs * 0.05); ctx.stroke(); }
    }
  }
  // passagens secretas: os anéis ficam na casa vazia do corte, entrada em cima e saída embaixo, com a mesma cor nas duas pontas
  function drawPortals() {
    (level.portals || []).forEach((q, i) => {
      const im = nodeImgObj('portal' + (i % 2));
      if (!im) return;
      const w = cs * 0.72, h = w * im.naturalHeight / im.naturalWidth;
      ctx.drawImage(im, cellX(q[0]) - w / 2, oy + (q[1] + 1) * cs + cs * 0.26 - h / 2, w, h);
      ctx.drawImage(im, cellX(q[2]) - w / 2, oy + (q[3] - 1) * cs + cs * 0.74 - h / 2, w, h);
    });
  }
  function drawBoard() {
    const sh = shake * cs * 0.22;
    const sx = sh ? (Math.random() - 0.5) * sh : 0, sy = sh ? (Math.random() - 0.5) * sh : 0;
    ctx.save();
    ctx.translate(sx, sy);
    const BW = state.W, BH = state.H;
    // tabuleiro de pedra com filete de ouro (pré-desenhado em fitBoard)
    if (boardLayer) ctx.drawImage(boardLayer, boardLayerX, boardLayerY, boardLayer.width / dpr, boardLayer.height / dpr);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (state.mask[y][x] && state.sand[y][x] > 0) { ctx.globalAlpha = ART.board ? 0.82 : 1; ctx.drawImage(ART.sandSprite(state.sand[y][x], S), ox + x * cs, oy + y * cs, cs, cs); ctx.globalAlpha = 1; }
    }
    drawMechanics(BW, BH);
    // saída dos baús
    if (level.artifacts) {
      ctx.fillStyle = 'rgba(255,214,110,' + (0.55 + 0.35 * Math.sin(now * 4)) + ')';
      for (let x = 0; x < BW; x++) for (let y = BH - 1; y >= 0; y--) {
        if (!state.mask[y][x]) continue;
        if (!LR.isExit(state, x, y)) break;
        const cx = cellX(x), cy = oy + (y + 1) * cs + 8 + Math.sin(now * 4) * 2;
        ctx.beginPath(); ctx.moveTo(cx - cs * 0.22, cy); ctx.lineTo(cx + cs * 0.22, cy); ctx.lineTo(cx, cy + cs * 0.18); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(60,35,5,0.9)'; ctx.stroke();
        break;
      }
    }
    if (selected) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,220,120,0.9)'; ctx.shadowBlur = cs * 0.3;
      ctx.strokeStyle = 'rgba(255,230,150,0.95)'; ctx.lineWidth = Math.max(2, cs * 0.05);
      ART.roundRect(ctx, ox + selected[0] * cs + 2, oy + selected[1] * cs + 2, cs - 4, cs - 4, cs * 0.14); ctx.stroke();
      ctx.restore();
    }
    // peças (cortadas no topo pra as novas entrarem por cima)
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 6, oy - 3, cs * BW + 12, cs * BH + 10); ctx.clip();
    const glintMap = new Map(glints.map((g) => [g.id, g.t]));
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const p = state.grid[y][x];
      if (!p) continue;
      const v = V(p, x, y);
      let extra = 1;
      if (hint && ((hint[0][0] === x && hint[0][1] === y) || (hint[1][0] === x && hint[1][1] === y))) extra = 1 + 0.09 * Math.sin(now * 9);
      if (selected && selected[0] === x && selected[1] === y) extra = 1.08;
      drawPiece(p, v, extra, glintMap.get(p.id));
    }
    ctx.restore();
    drawPortals();
    drawOverPieces(BW, BH);
    for (const d of dying) {
      if (d.t < 0) { drawPiece(d.p, d.v, 1); continue; }
      const q = Math.min(1, d.t / d.dur);
      const v = Object.assign({}, d.v);
      if (d.kind === 'collect') { v.y = d.v.y - q * 0.8; v.s = 1 + q * 0.4; v.a = 1 - q; }
      else if (d.kind === 'drain') { v.y = d.v.y + q * q * 0.7; v.s = 1 - q * 0.5; v.a = 1 - q; }
      else { v.s = d.v.s * (q < 0.3 ? 1 + q * 0.8 : 1.24 * (1 - (q - 0.3) / 0.7)); v.a = 1 - q * q; }
      drawPiece(d.p, v, 1);
    }
    if (state.bosses && state.bosses.length) drawBosses();
    drawHammerFx();
    drawParts();
    if (level.hook) { drawTutorialFocus(); drawGravel(); }
    ctx.restore();
    drawFloats();
  }

  function drawPiece(p, v, extra, glintT) {
    if (p.kind === 'statue') return; // o ídolo inteiro (2x2) é desenhado em drawBoss
    const s = v.s * (extra || 1);
    if (s <= 0.01 || v.a <= 0.01) return;
    const cx = ox + (v.x + 0.5) * cs, cy = oy + (v.y + 0.5) * cs;
    const w = cs * s * (1 + v.sq), h = cs * s * (1 - v.sq);
    ctx.globalAlpha = v.a;
    // joia que a onça transformou em pedra: pedra pintada com a marca verde da garra
    // joia engolida pela jiboia: bolo de escamas com a joia brilhando dentro
    // Musgo Vivo (16/10): o bloco de musgo pintado das ruínas, com um brilho verde que pulsa (está vivo, cresce)
    if (p.kind === 'pebble') {
      const im = pedraCasa(p.id);
      if (im) ctx.drawImage(im, cx - w * 0.56, cy - h * 0.56, w * 1.12, h * 1.12);
      else { ctx.fillStyle = '#5d6a62'; ART.roundRect(ctx, cx - w * 0.44, cy - h * 0.44, w * 0.88, h * 0.88, cs * 0.2); ctx.fill(); }
      ctx.globalAlpha = 1; return;
    }
    if (p.kind === 'gate' || p.kind === 'keg') {
      // arte pintada quando chegar; até lá, bloco de pedra com barras (portão) ou barril escuro com brilho (barril)
      const im = nodeImgObj(p.kind);
      if (im) ctx.drawImage(im, cx - w * 0.5, cy - h * 0.5, w, h);
      else {
        ctx.fillStyle = p.kind === 'gate' ? '#4a4338' : '#6b3f1d'; ART.roundRect(ctx, cx - w * 0.44, cy - h * 0.44, w * 0.88, h * 0.88, cs * 0.1); ctx.fill();
        ctx.strokeStyle = p.kind === 'gate' ? '#a89878' : '#ffb04a'; ctx.lineWidth = Math.max(2, cs * 0.05); ctx.stroke();
        if (p.kind === 'gate') for (const dx of [-0.2, 0, 0.2]) { ctx.beginPath(); ctx.moveTo(cx + w * dx, cy - h * 0.4); ctx.lineTo(cx + w * dx, cy + h * 0.4); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(cx - w * 0.4, cy); ctx.lineTo(cx + w * 0.4, cy); ctx.stroke(); }
      }
      ctx.globalAlpha = 1; return;
    }
    if (p.kind === 'moss') {
      const im = nodeImgObj('ruin2'), pulse = 0.5 + 0.5 * Math.sin(now * 2.6 + p.id);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.62 * s);
      g.addColorStop(0, 'rgba(120,255,110,' + (0.45 + 0.25 * pulse) * v.a + ')'); g.addColorStop(1, 'rgba(120,255,110,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs, cy - cs, cs * 2, cs * 2);
      const k = 0.9 + 0.03 * pulse;
      // bloco mais claro que a casa vazia (que usa a mesma arte): pintado uma vez, esverdeado; o cipó pintado por cima respira
      const ms = mossSprite(im);
      if (ms) ctx.drawImage(ms, cx - w * 0.5 * k, cy - h * 0.5 * k, w * k, h * k);
      const vine = ART.pieceImage('vine');
      if (vine) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(now * 1.3 + p.id) * 0.12); ctx.globalAlpha = v.a * 0.95; ctx.drawImage(vine, -w * 0.52, -h * 0.52, w * 1.04, h * 1.04); ctx.restore(); }
      ctx.globalAlpha = 1; return;
    }
    if (p.cocoon) {
      const im = nodeImgObj('cocoon'), urgent = p.cocoon <= 1, pulse = 0.5 + 0.5 * Math.sin(now * (urgent ? 9 : 3) + p.id);
      const tick = bombTick[p.id] != null ? Math.max(0, 1 - (now - bombTick[p.id]) / 0.4) : 0;
      if (im) ctx.drawImage(im, cx - w * 0.49, cy - h * 0.49, w * 0.98, h * 0.98);
      if (urgent) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,60,60,' + (0.18 + 0.22 * pulse) * v.a + ')'; ctx.fillRect(cx - w * 0.49, cy - h * 0.49, w * 0.98, h * 0.98); ctx.restore(); }
      // disco escuro atrás da contagem: o dourado dos dígitos some em cima da teia branca
      ctx.save(); ctx.globalAlpha = 0.82 * v.a; ctx.fillStyle = urgent ? '#5a0f12' : '#0f2a1c'; ctx.beginPath(); ctx.arc(cx, cy, cs * s * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = urgent ? '#ff8a7a' : '#7fe0a8'; ctx.lineWidth = Math.max(1.5, cs * 0.04); ctx.stroke(); ctx.restore();
      const ds = String(p.cocoon).split('').map((d) => nodeImgObj('n' + d)).filter(Boolean);
      if (ds.length) {
        const dh = cs * s * (0.46 + 0.14 * tick), dw = ds.map((i2) => dh * i2.naturalWidth / i2.naturalHeight * 0.8);
        let x0 = cx - dw.reduce((a, b) => a + b, 0) / 2;
        ctx.save(); ctx.globalAlpha = v.a; ctx.shadowColor = urgent ? 'rgba(255,40,40,0.95)' : 'rgba(0,30,10,0.95)'; ctx.shadowBlur = cs * 0.18;
        ds.forEach((i2, i) => { ctx.drawImage(i2, x0, cy - dh / 2, dw[i], dh); x0 += dw[i]; });
        ctx.restore();
      }
      ctx.globalAlpha = 1; return;
    }
    const stoneIm = (p.claw && nodeImgObj(p.claw === 'onca' ? 'ostone' : 'jstone')) || (p.lump && nodeImgObj('alump'));
    if (stoneIm) { ctx.drawImage(stoneIm, cx - w * 0.48, cy - h * 0.48, w * 0.96, h * 0.96); ctx.globalAlpha = 1; return; }
    // feitiço: aura da cor da pedra que "respira" devagar, cada joia no seu ritmo
    if (p.kind === 'gem' && !p.special && p.color != null && ART.hasAI && !LITE) {
      const gg = ART.GEMS[p.color], pulse = 0.5 + 0.5 * Math.sin(now * 2.1 + p.id * 1.7);
      const r = cs * s * (0.6 + 0.1 * pulse);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.55 + 0.45 * pulse) * v.a;
      ctx.drawImage(auraSprite(p.color), cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    }
    if (p.special === 'idol') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 0.8);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,210,100,0.16)';
      for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cs * 0.62 * s, -cs * 0.1); ctx.lineTo(cs * 0.62 * s, cs * 0.1); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    if (p.special === 'barrel' && ART.fx('runering')) {   // Joia Selo: anel de runas girando em volta
      const r = ART.fx('runering'), sz = cs * s * 1.12;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 0.9); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = v.a * (0.8 + 0.2 * Math.sin(now * 5));
      ctx.drawImage(r, -sz / 2, -sz / 2, sz, sz); ctx.restore();
    }
    if (p.armed) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.6);
      g.addColorStop(0, 'rgba(255,90,40,' + (0.5 + 0.3 * Math.sin(now * 20)) + ')'); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs * 0.6, cy - cs * 0.6, cs * 1.2, cs * 1.2);
    }
    // Escaravelho Dourado: halo dourado que respira atrás; a cada ~3,4 s bate as asas por um instante
    let flap = null;
    if (p.special === 'beetle' && p.color != null && ART.beetle) {
      const gl = ART.beetle.img.glow, pulse = 0.5 + 0.5 * Math.sin(now * 2.4 + p.id), r = cs * s * (0.78 + 0.06 * pulse);
      if (gl) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (0.3 + 0.25 * pulse) * v.a; ctx.drawImage(gl, cx - r, cy - r, r * 2, r * 2); ctx.restore(); ctx.globalAlpha = v.a; }
      const ft = (now + p.id * 0.83) % 3.4;
      if (ft < 0.42 && !REDUCED && !LITE) flap = { im: ART.beetle.frame(p.color, Math.floor(now / 0.07) % 2 ? 'a' : 'b', S), up: Math.sin(Math.PI * ft / 0.42) };
    }
    // cintilar: cada joia alterna entre os quadros 3D no seu próprio ritmo (vai e volta)
    let fr = 0;
    const NF = !ART.hasAI && window.GEM3D && GEM3D.ready ? GEM3D.FRAMES : 1;
    if (NF > 1 && p.kind === 'gem' && !p.special) { const k = Math.floor(now * 5 + (p.id * 2.37) % 14) % (NF * 2 - 2); fr = k < NF ? k : NF * 2 - 2 - k; }
    const spr = ART.pieceSprite(p, S, fr);
    const isSel = selected && v === vis.get(p.id) && state && state.grid[selected[1]] && state.grid[selected[1]][selected[0]] === p;
    // joia parada e nítida; a cada ~7 s uma faixa de luz atravessa as facetas (cada joia no seu momento)
    const sweepU = ((now + p.id * 1.37) % 7) / 0.9;
    if (p.kind === 'gem' && !p.special && ART.hasAI && !REDUCED && !LITE && (sweepU < 1 || isSel)) {
      const im = sweepU < 1 ? sweepFrame(spr, Math.min(SWEEP_N - 1, Math.floor(sweepU * SWEEP_N))) : spr;
      ctx.save();
      ctx.translate(cx, cy + (cs * v.sq) / 2);
      if (isSel) { const k = Math.sin(now * 4); ctx.transform(Math.cos(k * 0.35), 0.03 * k, 0, 1, 0, 0); }   // selecionada: inclina e respira
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore()
    } else if (flap) {
      const k = flap.im.width / S;
      ctx.drawImage(flap.im, cx - w * k / 2, cy - h * k / 2 - cs * s * 0.05 * flap.up, w * k, h * k);
    } else {
      ctx.drawImage(spr, cx - w / 2, cy - h / 2 + (cs * v.sq) / 2, w, h);
    }
    // Ídolo Amaldiçoado (16/10): aura vermelha que pulsa mais rápido quanto menos falta, e a contagem em dígitos Solar
    if (p.bomb) {
      const urgent = p.bomb <= 3, sp = urgent ? 9 : 3.5, pulse = 0.5 + 0.5 * Math.sin(now * sp + p.id);
      const tick = bombTick[p.id] != null ? Math.max(0, 1 - (now - bombTick[p.id]) / 0.4) : 0;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.7 * s);
      g.addColorStop(0, 'rgba(255,40,60,' + ((urgent ? 0.45 : 0.25) + 0.25 * pulse + 0.4 * tick) * v.a + ')'); g.addColorStop(1, 'rgba(160,0,60,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs, cy - cs, cs * 2, cs * 2); ctx.restore();
      const ds = String(p.bomb).split('').map((d) => nodeImgObj('n' + d)).filter(Boolean);
      if (ds.length) {
        const dh = cs * s * (0.5 + 0.15 * tick), dw = ds.map((im) => dh * im.naturalWidth / im.naturalHeight * 0.8);
        let x0 = cx - dw.reduce((a, b) => a + b, 0) / 2;
        ctx.save(); ctx.globalAlpha = v.a; ctx.shadowColor = urgent ? 'rgba(255,40,40,0.95)' : 'rgba(0,0,0,0.9)'; ctx.shadowBlur = cs * 0.15;
        ds.forEach((im, i) => { ctx.drawImage(im, x0, cy - dh / 2, dw[i], dh); x0 += dw[i]; });
        ctx.restore();
      }
    }
    // Gosma do Sapo (18/10): bolha verde brilhante em cima da joia (2 camadas = grossa; 1 = rachada). Arte própria entra como nó 'slime'/'slime2'
    if (p.vine && p.slime) {
      const r = cs * s * 0.5, im = nodeImgObj(p.slime > 1 ? 'slime' : 'slime2'), wob = 1 + 0.03 * Math.sin(now * 3 + p.id);
      ctx.save(); ctx.globalAlpha = v.a; ctx.translate(cx, cy); ctx.scale(wob, 2 - wob);
      if (im) ctx.drawImage(im, -r, -r, r * 2, r * 2);
      else {
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, p.slime > 1 ? 'rgba(170,255,120,0.78)' : 'rgba(170,255,120,0.5)'); g.addColorStop(0.7, p.slime > 1 ? 'rgba(60,170,60,0.74)' : 'rgba(60,170,60,0.42)'); g.addColorStop(1, 'rgba(20,90,30,0.85)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2); ctx.fill();
        if (p.slime <= 1) { ctx.strokeStyle = 'rgba(20,70,20,0.9)'; ctx.lineWidth = r * 0.08; ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.1); ctx.lineTo(0, r * 0.1); ctx.lineTo(r * 0.3, -r * 0.2); ctx.stroke(); }
      }
      ctx.restore();
    } else if (p.vine) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 0.35 + p.id); ctx.globalAlpha = v.a * (0.85 + 0.15 * Math.sin(now * 3 + p.id)); ctx.drawImage(ART.vineSprite(S), -(cs * s) / 2, -(cs * s) / 2, cs * s, cs * s); ctx.restore(); }
    // Joia de Tempo (18/10): ampulheta turquesa no canto; combinar dá +2 movimentos
    if (p.skull) {
      const im = nodeImgObj('skull'), r = cs * s * 0.25, bx = cx + cs * s * 0.27, by = cy - cs * s * 0.27;
      ctx.save(); ctx.globalAlpha = v.a; ctx.fillStyle = 'rgba(40,6,10,0.92)'; ctx.beginPath(); ctx.arc(bx, by, r * 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,80,0.95)'; ctx.lineWidth = Math.max(1.5, cs * 0.03); ctx.stroke();
      if (im) ctx.drawImage(im, bx - r, by - r, r * 2, r * 2);
      else { ctx.fillStyle = '#ffd9d0'; ctx.font = '900 ' + Math.round(r * 1.5) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('-1', bx, by); }
      ctx.restore();
    }
    if (p.clock) {
      const im = nodeImgObj('ixmoves'), r = cs * s * 0.25, bx = cx + cs * s * 0.27, by = cy - cs * s * 0.27, pulse = 1 + 0.08 * Math.sin(now * 4 + p.id);
      ctx.save(); ctx.globalAlpha = v.a; ctx.fillStyle = 'rgba(8,20,24,0.88)'; ctx.beginPath(); ctx.arc(bx, by, r * 1.25 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(143,243,234,0.95)'; ctx.lineWidth = Math.max(1.5, cs * 0.03); ctx.stroke();
      if (im) ctx.drawImage(im, bx - r * pulse, by - r * pulse, r * 2 * pulse, r * 2 * pulse);
      ctx.restore();
    }
    if (p.special === 'lineH' || p.special === 'lineV') {
      const [fx, fy] = ART.fusePoint(cs * s, p.special === 'lineV');
      const r = cs * (0.05 + Math.random() * 0.04);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx + fx, cy + fy, 0, cx + fx, cy + fy, r * 2.5);
      g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.4, 'rgba(255,150,40,0.9)'); g.addColorStop(1, 'rgba(255,100,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + fx, cy + fy, r * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (glintT != null) {
      const k = Math.sin((Math.PI * glintT) / 0.7), h = (p.id * 37) % 10;
      flare(cx + cs * (-0.2 + h * 0.035), cy - cs * (0.12 + (h % 4) * 0.04), cs * 0.27 * k, k * v.a);
    }
    ctx.globalAlpha = 1;
  }

  // aura (uma por cor) e faixa de reflexo pré-desenhadas: o quadro só copia imagem, sem recriar gradiente
  const auraCache = {};
  function auraSprite(color) {
    if (auraCache[color]) return auraCache[color];
    const gg = ART.GEMS[color], c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), au = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    au.addColorStop(0, ART.hsl(gg.h, Math.min(100, gg.s + 12), Math.min(78, gg.l + 28), gg.key === 'diamond' ? 0.16 : 0.26));
    au.addColorStop(1, ART.hsl(gg.h, gg.s, gg.l, 0));
    x.fillStyle = au; x.fillRect(0, 0, 128, 128);
    return (auraCache[color] = c);
  }
  let bandC = null;
  function bandSprite(S) {
    if (bandC && bandC.height === S) return bandC;
    bandC = document.createElement('canvas'); bandC.width = S * 2; bandC.height = S;
    const x = bandC.getContext('2d'), g = x.createLinearGradient(S * 0.8, 0, S * 1.2, S * 0.35);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,252,240,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S * 2, S);
    return bandC;
  }
  // reflexo que corre pela joia: 29/10 virou quadros prontos por joia (antes remontava numa tela de apoio a cada
  // quadro, e no Redmi isso sozinho derrubava a fase de 57 pra 43 FPS). Cada quadro é desenhado uma vez e guardado.
  const SWEEP_N = 24, sweepCache = new WeakMap();
  function sweepFrame(spr, k) {
    let arr = sweepCache.get(spr);
    if (!arr) sweepCache.set(spr, (arr = []));
    if (arr[k]) return arr[k];
    const u = (k + 0.5) / SWEEP_N, e = u * u * (3 - 2 * u);
    const c = document.createElement('canvas'); c.width = spr.width; c.height = spr.height;
    const x = c.getContext('2d');
    x.drawImage(spr, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.globalAlpha = Math.sin(Math.PI * u);
    x.drawImage(bandSprite(S), -S * 1.4 + e * S * 1.8, 0, S * 2, S);
    return (arr[k] = c);
  }

  // faísca de joia: brilho central + raios longos em cruz (estrela de luz)
  function flare(x, y, r, a) {
    if (r <= 0.5 || a <= 0.02) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.55);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,250,235,0.6)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (const [len, w, ang] of [[r * 1.7, r * 0.06, 0], [r * 1.7, r * 0.06, Math.PI / 2], [r * 0.8, r * 0.04, Math.PI / 4], [r * 0.8, r * 0.04, -Math.PI / 4]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + now * 0.4);
      ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, -w); ctx.lineTo(len, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawParts() {    for (const p of parts) {
      const q = p.life / p.max;
      if (p.type === 'shard') {
        ctx.save(); ctx.globalAlpha = 1 - q; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.8, p.size * 0.6); ctx.lineTo(-p.size * 0.8, p.size * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.type === 'leaf') {
        ctx.save(); ctx.globalAlpha = 1 - q; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.type === 'dust') {
        ctx.fillStyle = p.color + (0.5 * (1 - q)) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + q * 1.5), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const q = p.life / p.max;
      if (p.type === 'spark') {
        const r = p.size * (1 - q * 0.5);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
        g.addColorStop(0, 'rgba(255,255,255,' + (1 - q) + ')'); g.addColorStop(0.35, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1 - q; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'ring') {
        ctx.globalAlpha = 1 - q; ctx.strokeStyle = p.color; ctx.lineWidth = cs * 0.22 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * EASE.out(q), 0, Math.PI * 2); ctx.stroke();
      } else if (p.type === 'beam') {
        const th = cs * (0.95 - q * 0.7);
        ctx.globalAlpha = 1 - q * q;
        if (p.dir === 'h') {
          const y = cellY(p.at);
          const g = ctx.createLinearGradient(0, y - th / 2, 0, y + th / 2);
          g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.5, 'rgba(255,245,200,1)'); g.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = g; ctx.fillRect(ox - cs * 0.3, y - th / 2, cs * (state.W + 0.6), th);
        } else {
          const x = cellX(p.at);
          const g = ctx.createLinearGradient(x - th / 2, 0, x + th / 2, 0);
          g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.5, 'rgba(255,245,200,1)'); g.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = g; ctx.fillRect(x - th / 2, oy - cs * 0.3, th, cs * (state.H + 0.6));
        }
      } else if (p.type === 'bolt') {
        ctx.globalAlpha = 1 - q; ctx.strokeStyle = 'rgba(255,225,140,0.95)'; ctx.lineWidth = Math.max(1.5, cs * 0.05);
        ctx.beginPath(); ctx.moveTo(p.x1, p.y1);
        const n = 6;
        for (let i = 1; i < n; i++) {
          const t = i / n;
          ctx.lineTo(p.x1 + (p.x2 - p.x1) * t + (Math.random() - 0.5) * cs * 0.35, p.y1 + (p.y2 - p.y1) * t + (Math.random() - 0.5) * cs * 0.35);
        }
        ctx.lineTo(p.x2, p.y2); ctx.stroke();
      } else if (p.type === 'dart' && p.life >= 0) {
        // rastro de skin (jade/fogo) é bem mais comprido e fino que o dardo: desenha maior e somando luz
        const im = ART.fx('dart'), q2 = EASE.inout(q), long = im.width / im.height > 4.5, L = cs * (long ? 3 : 1.9), Hh = L * im.height / im.width * (long ? 1.6 : 1);
        const span = (p.h ? state.W : state.H) * cs + cs * 2, start = -cs + (p.dir > 0 ? 0 : span), pos = start + p.dir * q2 * span;
        const x = p.h ? ox + pos : cellX(p.at), y = p.h ? cellY(p.at) : oy + pos;
        ctx.save(); if (long) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - Math.max(0, (q - 0.8) / 0.2); ctx.translate(x, y); ctx.rotate((p.h ? 0 : Math.PI / 2) + (p.dir < 0 ? Math.PI : 0));
        ctx.drawImage(im, -L * 0.8, -Hh / 2, L, Hh); ctx.restore();
      } else if (p.type === 'fxsprite' && p.life >= 0) {
        const im = ART.fx(p.key); if (im) {
          const sc = p.s0 + (p.s1 - p.s0) * EASE.out(q), w0 = p.tall ? cs * 0.75 : cs * sc, h0 = p.tall ? cs * 2.6 : w0 * im.height / im.width;
          const peak = { sunbeam: 0.42, flare2: 0.6, shock: 0.8 }[p.key] || 0.8;
          ctx.globalAlpha = peak * (1 - q) * (q < 0.15 ? q / 0.15 : 1); ctx.drawImage(im, p.x - w0 / 2, p.y - h0 / 2, w0, h0);
        }
      } else if (p.type === 'bglow' && p.life >= 0) {
        const im = ART.beetle && ART.beetle.img.glow, sz = cs * (1.3 + 0.9 * EASE.out(q));
        ctx.globalAlpha = 0.85 * (1 - q) * (q < 0.12 ? q / 0.12 : 1);
        if (im) ctx.drawImage(im, p.x - sz / 2, p.y - sz / 2, sz, sz);
        else { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, sz / 2); g.addColorStop(0, 'rgba(255,225,140,0.9)'); g.addColorStop(1, 'rgba(255,180,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, sz / 2, 0, Math.PI * 2); ctx.fill(); }
      } else if (p.type === 'beetle' && p.life >= 0) {
        // rastro dourado atrás do escaravelho (a cabeça da arte fica à direita: gira para o sentido do voo)
        const [x, y, ang] = beetlePos(p, q), im = ART.beetle && ART.beetle.img.trail;
        if (im) { const L = cs * 2, Hh = L * im.height / im.width; ctx.save(); ctx.globalAlpha = 0.9 * Math.min(1, q * 5); ctx.translate(x, y); ctx.rotate(ang); ctx.drawImage(im, -L * 0.9, -Hh / 2, L, Hh); ctx.restore(); }
        else { ctx.globalAlpha = 0.6; ctx.strokeStyle = 'rgba(255,215,110,0.9)'; ctx.lineWidth = cs * 0.12; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(ang) * cs, y - Math.sin(ang) * cs); ctx.stroke(); }
      } else if (p.type === 'flash') {
        ctx.globalAlpha = 0.5 * (1 - q); ctx.fillStyle = '#fff4cc';
        ctx.fillRect(ox - cs, oy - cs, cs * (state.W + 2), cs * (state.H + 2));
      }
    }
    ctx.restore();
    // Escaravelho Dourado em voo: asas batendo (quadros a/b a cada 70 ms), virado para onde vai, sombra no tabuleiro
    for (const p of parts) {
      if (p.type !== 'beetle' || p.life < 0 || !ART.beetle) continue;
      const q = p.life / p.max, [x, y, ang, h] = beetlePos(p, q), e = EASE.inout(q);
      const gx = cellX(p.x0) + (cellX(p.x1) - cellX(p.x0)) * e, gy = cellY(p.y0) + (cellY(p.y1) - cellY(p.y0)) * e;
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,' + (0.28 * (1 - h * 0.4)) + ')'; ctx.beginPath(); ctx.ellipse(gx, gy + cs * 0.3, cs * 0.34 * (1 - h * 0.25), cs * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      let rot = ang + Math.PI / 2; rot = Math.atan2(Math.sin(rot), Math.cos(rot)); rot *= Math.min(1, q / 0.2);
      const im = ART.beetle.frame(p.color, Math.floor(now / 0.07) % 2 ? 'a' : 'b', S), sz = cs * (im.width / S) * (1 + 0.18 * h);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      // levando a flecha ou o selo: a marca do poder vai junto, por cima do escaravelho
      const mk = p.carry === 'barrel' ? ART.fx('runering') : p.carry ? ART.fx('arrowmark') : null;
      if (mk) { const k = cs * (p.carry === 'barrel' ? 1.25 : 1) / mk.width; ctx.save(); ctx.translate(x, y); ctx.rotate(p.carry === 'barrel' ? now * 3 : p.carry === 'lineV' ? Math.PI / 2 : 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95; ctx.drawImage(mk, -mk.width * k / 2, -mk.height * k / 2, mk.width * k, mk.height * k); ctx.restore(); }
      else if (p.carry) { ctx.save(); ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = cs * 0.08; ctx.beginPath(); if (p.carry === 'barrel') ctx.arc(x, y, cs * 0.5, 0, Math.PI * 2); else if (p.carry === 'lineV') { ctx.moveTo(x, y - cs * 0.5); ctx.lineTo(x, y + cs * 0.5); } else { ctx.moveTo(x - cs * 0.5, y); ctx.lineTo(x + cs * 0.5, y); } ctx.stroke(); ctx.restore(); }
    }
  }

  function drawFloats() {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of floats) {
      const q = f.t / 0.9;
      ctx.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
      const y = f.y - q * cs * 0.9;
      // pontos em dígitos Solar pintados (os mesmos do placar); sem a arte, cai no texto
      const ims = f.num != null ? String(f.num).split('').map(digitImg) : null;
      if (ims && ims.every(Boolean)) {
        const h = cs * 0.78, ws = ims.map((im) => h * im.naturalWidth / im.naturalHeight), gap = -h * 0.2;
        let x = f.x - (ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1)) / 2;
        ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = cs * 0.14; ctx.shadowOffsetY = cs * 0.03;
        ims.forEach((im, k) => { ctx.drawImage(im, x, y - h / 2, ws[k], h); x += ws[k] + gap; });
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        continue;
      }
      ctx.font = '700 ' + Math.round(cs * 0.42) + 'px "Uncial Antiqua", Georgia, serif';
      ctx.lineWidth = Math.max(2, cs * 0.08); ctx.strokeStyle = 'rgba(10,8,4,0.85)'; ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
    }
    ctx.restore();
  }

  // ---------- painel do jogo ----------
  // ícone da meta: o chefe usa o próprio sprite pintado
  // sprites de cada chefe (art-data.js, folhas do Gemini em assets\boss): parado, golpe, movimento, morte, vida cheia/perdida.
  // size = largura do desenho em casas do tabuleiro
  const BOSS_SPR = {
    scarab: { idle: 'bidle', hit: 'bhit', move: 'bfly', dead: 'bdead', l3: 'blife3', l1: 'blife1', size: 1.3 },
    jaguar: { idle: 'jidle', hit: 'jhit', move: 'jleap', dead: 'jdead', l3: 'jlife3', l1: 'jlife1', size: 1.95,
      torso: 'jtorso', head: 'jhead', roar: 'jroar', tail: 'jtail', legF: 'jlegf', legB: 'jlegb', claw: 'jclaw' }, // peças (drawJaguar)
    statue: { idle: 'sidle', hit: 'shit', move: 'sidle', dead: 'sdead', l3: 'slife3', l1: 'slife1', size: 2.05 },
    // jiboia (fase 12): enrolada, golpe, fugindo (também na saída), engolindo; vidas = carapaças do escaravelho (só se faltar a barra)
    // macaco (fase 18): pendurado no cipó, assustado, fugindo, trocando joias
    // sapo (18/10): enquanto não chega a arte própria, usa os desenhos do macaco; trocar os nomes aqui (fidle, fhit...) e no gerar-arte-data.ps1
    frog: { idle: 'fidle', hit: 'fhit', move: 'fflee', dead: 'fflee', eat: 'fspit', l3: 'blife3', l1: 'blife1', size: 1.85 },
    // onça-pintada normal (18/10): poses inteiras (parada, golpe, salto), sem montar em partes como a de jade
    // 18/10: onça SENTADA (pedido dele, a de salto era esquisita); a animação é de código (respira, balança, apanha, salta em arco)
    onca: { idle: 'oidle', hit: 'ohit', move: 'oidle', dead: 'ohit', l3: 'jlife3', l1: 'jlife1', size: 1.75 },
    // aranha-tecelã (18/10): casulos com contagem; a mesma pose serve pra tudo, o código mexe as pernas (balanço rápido)
    spider: { idle: 'spidle', hit: 'sphit', move: 'spidle', dead: 'sphit', eat: 'spidle', l3: 'jlife3', l1: 'jlife1', size: 2.2 },
    // morcego e Rei Múmia (02/11, Gemini, assets/mecanicas/novas)
    bat: { idle: 'batidle', hit: 'bathit', move: 'batfly', dead: 'batdead', l3: 'blife3', l1: 'blife1', size: 2.2 },
    mummy: { idle: 'mumidle', hit: 'mumhit', move: 'mummove', dead: 'mumdead', eat: 'mumeat', l3: 'blife3', l1: 'blife1', size: 1.75 },
    monkey: { idle: 'midle', hit: 'mhit', move: 'mflee', dead: 'mflee', eat: 'mswap', l3: 'blife3', l1: 'blife1', size: 1.4 },
    boa: { idle: 'aidle', hit: 'ahit', move: 'aflee', dead: 'aflee', eat: 'aeat', l3: 'blife3', l1: 'blife1', size: 1.35 },
    serpent: { idle: 'kidle', hit: 'khit', move: 'kcoil', dead: 'kdead', l3: 'klife3', l1: 'klife1', size: 2.3,
      head: 'khead', roar: 'kroar', seg: 'kseg', tail: 'ktail' }, // peças do corpo articulado (drawSerpent)
  };
  const bossKindOf = (L) => (L && (L.bossKind || (L.scarab ? 'scarab' : null))) || 'scarab';
  // musgo e Pedido do Sacerdote usam a arte pintada (bloco de musgo, ícones da loja)
  const MAKE_ART = { line: 'ixarrow', barrel: 'ixseal', idol: 'ixorb', nova: 'ixorb' };
  const goalIcon = (g, size, L) => (g.type === 'boss' && ART.nodeImg(BOSS_SPR[bossKindOf(L || level)].idle)) ||
    (g.f1 && F1_BASE + 'icone-filhote.webp') || (g.type === 'moss' && ART.nodeImg('ruin2')) || (g.type === 'make' && g.special === 'beetle' && BEETLE_ICON) || (g.type === 'make' && ART.nodeImg(MAKE_ART[g.special])) || ART.icon(goalIconKey(g), size);
  const goalIconKey = (g) => (g.type === 'score' ? 'star' : g.type === 'collect' ? 'gem' + g.color : g.type === 'sand' ? 'sand' : g.type === 'rock' ? 'rock' : g.type === 'vine' ? 'vine' : g.type === 'ritual' ? 'gem' + g.order[0] : g.type === 'plate' ? 'sand' : g.type === 'light' ? 'idol' : 'chest');
  function goalLeft(g) {
    if (g.f1) return f1Left(); // fase 1: quanto falta da coluna, em %
    if (g.type === 'score') return Math.max(0, g.target - state.score);
    if (g.type === 'sand') return LR.sandLeft(state);
    if (g.type === 'moss') return LR.countKind(state, 'moss'); // o musgo cresce: falta o que tem no tabuleiro
    if (g.type === 'light') return LR.darkLeft(state);
    return Math.max(0, g.target - g.count);
  }
  let chipEls = [], lastLeft = [];
  function buildGoalChips() {
    const box = $('goals');
    box.innerHTML = '';
    chipEls = state.goals.map((g) => {
      const el = document.createElement('div');
      el.className = 'chip';
      el.innerHTML = '<img alt="" src="' + goalIcon(g, 64) + '"><b></b>';
      box.appendChild(el);
      return el;
    });
    lastLeft = state.goals.map(() => null);
    for (const k of ['mk1', 'mk2', 'mk3']) { $(k).classList.remove('on'); $(k).style.opacity = ''; $(k).src = paintedBar() ? ART.nodeImg('vstar') : ART.icon('star0', 48); }
  }
  // dígitos Solar sem halo como imagem, pra desenhar no canvas (pontos que sobem do tabuleiro)
  const nodeImgs = {};
  // nome do chefe em ouro entalhado, desenhado com a fonte do jogo (acentos e japonês sempre corretos)
  function drawBossName(kind, x, y, size, maxW) {
    const text = T('bossname.' + kind).toLocaleUpperCase(I18N.lang);
    const font = I18N.lang === 'ja' ? '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", "Noto Serif CJK JP", serif' : 'Georgia, "Noto Serif", "Times New Roman", serif';
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.font = '900 ' + Math.round(size) + 'px ' + font;
    const wide = ctx.measureText(text).width;
    if (wide > maxW) { size *= maxW / wide; ctx.font = '900 ' + Math.floor(size) + 'px ' + font; }
    ctx.shadowColor = 'rgba(255,170,50,0.65)'; ctx.shadowBlur = size * 0.35;
    ctx.lineWidth = size * 0.17; ctx.strokeStyle = '#2a1500'; ctx.strokeText(text, x, y);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#7a4a0c'; ctx.fillText(text, x, y + size * 0.055);
    const gold = ctx.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.45);
    [[0, '#fffbe0'], [0.42, '#ffd75a'], [0.56, '#d98f16'], [0.8, '#ffe27a'], [1, '#b8720f']].forEach(([o, c]) => gold.addColorStop(o, c));
    ctx.fillStyle = gold; ctx.fillText(text, x, y);
    ctx.lineWidth = Math.max(0.5, size * 0.018); ctx.strokeStyle = 'rgba(255,248,205,0.8)'; ctx.strokeText(text, x, y - size * 0.012);
    ctx.restore();
  }

  function nodeImgObj(key) {
    let im = nodeImgs[key];
    if (!im) { const src = ART.nodeImg(key); if (!src) return null; im = nodeImgs[key] = new Image(); im.src = src; }
    return im.complete && im.naturalWidth ? im : null;
  }
  const digitImg = (d) => nodeImgObj('s' + d);
  // placar v2 pintado: barra com 3 encaixes fixos e números em dígitos Solar
  const paintedBar = () => !!(ART.uiImages().bar && ART.uiImages().barfill && ART.nodeImg('vstar'));
  const SOCK = [12.1, 51.6, 87.7]; // centro dos encaixes na arte da barra (% da largura)
  const digitsHTML = (n) => String(n).split('').map((d) => '<img alt="" src="' + (ART.nodeImg('s' + d) || ART.nodeImg('n' + d)) + '">').join('');
  // "Você tem N moedas" (16/10 ele achou texto solto): moeda pintada + dígitos Solar
  const fxURLs = {};
  const fxURL = (k) => { if (fxURLs[k]) return fxURLs[k]; const o = ART.fx(k); if (!o) return ''; return (fxURLs[k] = o.toDataURL ? o.toDataURL('image/png') : o.src); };
  const walletHTML = () => (ART.nodeImg('s0')
    ? '<span class="wallet-row"><img class="coin" alt="" src="' + COIN_IMG + '"><span class="digits" aria-label="' + save.coins + '">' + digitsHTML(save.coins) + '</span></span>'
    : T('wallet', { n: save.coins.toLocaleString() }));
  const lastShown = {};
  function setNum(id, n) {
    if (lastShown[id] === n) return;
    lastShown[id] = n;
    const el = $(id);
    if (ART.nodeImg('n0')) { el.innerHTML = digitsHTML(n); el.setAttribute('aria-label', String(n)); el.classList.add('digits'); }
    else el.textContent = n;
  }
  function renderHUD() {
    if (!state) return;
    if (level && level.rescue) { paintRescue(); updateHammerBtn(); return; }
    const mv = $('moves');
    setNum('moves', state.moves);
    mv.classList.toggle('low', state.moves <= 5 && state.moves > 0 && !LR.isWon(state));
    if (ART.nodeImg('n0') && ART.uiImages().coinbar) setNum('score', coinsOf(state.score));
    else { lastShown.score = null; $('score').innerHTML = '<img class="coin" alt="" src="' + COIN_IMG + '">' + coinsOf(state.score).toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US'); }
    updateHammerBtn();
    const top = level.stars[2];
    if (paintedBar()) {
      // o ouro sai do 1º encaixe e chega em cada encaixe exatamente na pontuação daquela estrela
      const [s1, s2, s3] = level.stars, sc = state.score;
      const w = sc <= s1 ? 0 : sc <= s2 ? (sc - s1) / (s2 - s1) * (SOCK[1] - SOCK[0]) : (SOCK[1] - SOCK[0]) + Math.min(1, (sc - s2) / (s3 - s2)) * (SOCK[2] - SOCK[1]);
      $('starfill').style.width = w + '%';
    } else $('starfill').style.width = Math.min(100, (state.score / top) * 100) + '%';
    level.stars.forEach((v, i) => {
      const el = $('mk' + (i + 1));
      el.style.left = paintedBar() ? SOCK[i] + '%' : Math.min(100, (v / top) * 100) - (i === 2 ? 4 : 0) + '%';
      const on = state.score >= v;
      // antes da 1ª estrela a barra não anda: a estrela do 1º encaixe vai aparecendo aos poucos
      if (paintedBar() && i === 0 && !on) el.style.opacity = (0.5 * state.score / v).toFixed(2);
      if (on !== el.classList.contains('on')) { el.classList.toggle('on', on); if (on) el.style.opacity = ''; if (!paintedBar()) el.src = ART.icon(on ? 'star' : 'star0', 48); if (on && scene === 'play') Sound.play('star', i); }
    });
    state.goals.forEach((g, i) => {
      const left = goalLeft(g), el = chipEls[i];
      if (!el) return;
      const done = g.f1 ? left === 0 : LR.goalDone(state, g);
      el.classList.toggle('done', done);
      if (g.type === 'ritual') { const im = el.querySelector('img'), k = 'gem' + g.order[state.ritualI % g.order.length]; if (im && im.dataset.k !== k) { im.dataset.k = k; im.src = ART.icon(k, 80); } } // a cor pedida agora
      // meta de pontos mostra quanto FALTA (desce a cada jogada), como as outras metas
      el.querySelector('b').textContent = done ? '✓' : left.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US') + (g.f1 ? '%' : '');
      if (lastLeft[i] != null && left !== lastLeft[i]) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      lastLeft[i] = left;
    });
  }

  // ---------- janelas ----------
  // título da placa pintada nunca passa dela: diminui a fonte até caber (vale pros 8 idiomas)
  function fitPlaque(card) {
    const fit = () => {
      const h = card.querySelector(':scope > h2.plaque-title');
      if (!h || !h.isConnected || !h.clientWidth) return;
      h.style.fontSize = '';
      let px = parseFloat(getComputedStyle(h).fontSize);
      while (h.scrollWidth > h.clientWidth + 1 && px > 9) { px -= .5; h.style.fontSize = px + 'px'; }
    };
    requestAnimationFrame(fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }
  function openModal(html) {
    const card = $('modalCard');
    // 25/10: zera as classes a cada janela. Antes a classe "pre" (altura fixa + corte) vazava do card da fase
    // pra loja e pros recordes: o botão Fechar da loja ficava cortado e o conteúdo passava da moldura.
    card.className = 'card';
    card.innerHTML = html;
    $('modal').hidden = false;
    syncMapAttention();
    fitPlaque(card);
    const first = card.querySelector('.btn');
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
    return card;
  }
  // 24/11: ao fechar, uma cópia sem toque da janela some em 170 ms (escala .98 + fade, estilo transitions.dev "Modal").
  // Se outra janela abre logo em seguida, ela nasce por cima e a antiga some por baixo (troca suave). A lógica do jogo não espera a cópia.
  function closeModal() {
    const m = $('modal');
    if (!m.hidden && m.animate && !(REDUCED || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches))) {
      try {
        const g = m.cloneNode(true);
        g.removeAttribute('id'); g.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
        g.classList.add('modal-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true; g.hidden = false;
        document.body.appendChild(g);
        const a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' });
        g.querySelector('.card').animate([{ transform: 'scale(1)' }, { transform: 'scale(.97) translateY(6px)' }], { duration: 170, easing: 'ease-out', fill: 'forwards' });
        a.onfinish = () => g.remove();
        setTimeout(() => g.remove(), 400);
      } catch (e) {}
    }
    m.hidden = true; syncMapAttention();
    queueTicket();
  }
  // festa da vitória: gemas coloridas estouram e caem (só transform/opacity, some sozinho em ~2 s)
  function winBurst(n) {
    if (REDUCED || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const host = document.createElement('div');
    host.className = 'confetti'; host.setAttribute('aria-hidden', 'true');
    const cols = ['#e0463c', '#2fbf71', '#3a7bd5', '#f3d27a', '#a95bd6', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'), a = (Math.random() - .5) * Math.PI * 1.1, v = 90 + Math.random() * 190, s = 8 + Math.random() * 9;
      p.style.cssText = '--c:' + cols[i % cols.length] + ';--s:' + s.toFixed(1) + 'px;--dx:' + (Math.sin(a) * v).toFixed(0) + ';--dy:' + (-Math.cos(a) * v * .8 - 30).toFixed(0) + ';--rot:' + (Math.random() * 540 - 270).toFixed(0) + 'deg;--dl:' + (Math.random() * .18).toFixed(2) + 's';
      host.appendChild(p);
    }
    document.body.appendChild(host);
    setTimeout(() => host.remove(), 2400);
  }
  const goalText = (g, L) => {
    if (g.f1) return T('f1.goal');
    if (g.type === 'collect') return T('goal.collect', { n: g.target }) + ' ' + I18N.gem(g.color);
    if (g.type === 'make') return T('goal.make.' + g.special, { n: g.target });
    if (g.type === 'boss' && bossKindOf(L || level) !== 'scarab') return T('goal.' + bossKindOf(L || level));
    const s = T('goal.' + g.type, { n: g.type === 'score' ? g.target.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US') : g.target });
    return s.replace('baú(s)', g.target === 1 ? 'baú' : 'baús').replace('chest(s)', g.target === 1 ? 'chest' : 'chests');
  };
  const TUT_ART = { moss: 'ruin2', make: 'ixseal', bomb: 'ixorb', nova: 'ixorb', portal: 'ixorb', river: 'ixseal', puzzle: 'ixseal', clock: 'ixorb' }; // tutoriais das fases 21+ com arte pintada
  const TUT_ICON = { swap: 'gem3', collect: 'gem0', line: 'dynamite', sand: 'sand', barrel: 'barrel', artifact: 'chest', idol: 'idol', rock: 'rock', diamond: 'gem5', vine: 'vine', storm: 'sand', cavein: 'rock' };

  // explicação da fase em tópicos curtos (texto do i18n separado por |); fase com ponto fraco ganha a linha do selo
  const tutBullets = (key, L) => {
    // a regra do ponto fraco vem primeiro: é a que muda como se joga e não pode ficar escondida na rolagem
    const parts = (L.weak ? [T('weak.hint')] : []).concat(key ? T(key).split('|') : []);
    return parts.map((t, i) => '<li' + (L.weak && i === 0 ? ' class="weak"' : '') + '>' + t + '</li>').join('');
  };
  const goalRowsHTML = (L) => L.goals.map((g) => {
    const gg = Object.assign({}, g);
    if (g.type === 'sand') { gg.target = L.layout.join('').split('').reduce((n, c) => n + (c === 's' || c === 'w' || c === 'G' ? 1 : c === 'S' || c === 'W' ? 2 : 0), 0); }
    if (g.type === 'moss') gg.target = L.layout.join('').split('m').length - 1;
    if (g.type === 'plate' || g.type === 'light' || g.type === 'cart') gg.target = LR.createState(L, 1).goals.find((q) => q.type === g.type).target;
    return '<div class="goal-row"><img alt="" src="' + goalIcon(g, 80, L) + '"><span>' + goalText(gg, L) + '</span></div>';
  }).join('');
  const tutKeyOf = (L) => (L.tut ? 'tut.' + L.tut : L.id === 25 ? 'tip.combo' : null);
  // 25/10 (pedido dele): ao começar, objetivo + 1 dica curta por ~3 s sobre o tabuleiro, sem bloquear o toque
  function briefLevel(L) {
    // 25/10: só o objetivo; a única dica que aparece é a do ponto fraco (sem ela o chefe parece imortal). O resto fica no "i".
    const tip = L.weak ? T('weak.short') : '';
    const el = document.createElement('div');
    el.className = 'brief';
    el.innerHTML = '<div class="goal-list">' + goalRowsHTML(L) + '</div>' + (tip ? '<p' + (L.weak ? ' class="weak"' : '') + '>' + tip + '</p>' : '');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }
  let preOpen = null; // última janela de fase aberta (pra voltar nela se o Android recarregar o app)
  function openPre(id, hard) {
    track('pre_level_open', { level: id, mode: hard ? 'hard' : 'normal' });
    const hardOpen = !!save.stars[id], hardMode = !!hard && hardOpen;
    preOpen = { id, hard: hardMode };
    const L = campaignLevel(id, hardMode);
    const tutKey = tutKeyOf(L);
    prePuzzle = !!L.puzzle;
    const rows = goalRowsHTML(L);
    // 25/10 (pedido dele: "tudo clean, info só se clicar"): o card mostra só fase, modo, objetivo, movimentos e
    // itens/ranking. Explicação, regras do Difícil e Trilha ficam atrás do botão "i".
    const lockSvg = '<svg class="lk" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 8V6a4 4 0 1 1 8 0v2h1v10H5V8zm2 0h4V6a2 2 0 1 0-4 0z"/></svg>';
    const tutImg = (L.tut === 'beetle' && BEETLE_ICON) || ((L.boss || L.tut === 'boa' || L.tut === 'monkey' || L.tut === 'frog' || L.tut === 'spider') && L.tut && ART.nodeImg(BOSS_SPR[bossKindOf(L)].idle)) || (TUT_ART[L.tut] && ART.nodeImg(TUT_ART[L.tut])) || ART.icon(TUT_ICON[L.tut] || 'barrel', 108);
    const infoHTML =
      (tutKey || L.weak ? '<div class="tut open"><img alt="" src="' + tutImg + '"><ul class="tut-list">' + tutBullets(tutKey, L) + '</ul></div>' : '') +
      '<p class="info-line">' + T(hardMode ? 'mode.hard.rules' : hardOpen ? 'info.hardOpen' : 'info.locked') + '</p>' +
      (!hardMode && ART.nodeImg('ixarrow') ? streakHTML() : '');
    const card = openModal(
      '<h2 class="pre-title" style="text-align:center">' + id + '</h2>' +
      '<div class="mode-pick"><button type="button" id="mNormal" class="' + (!hardMode ? 'on' : '') + '">' + T('mode.normal') + '</button>' +
      '<button type="button" id="mHard" class="' + (hardMode ? 'on' : hardOpen ? '' : 'locked') + '"' + (hardOpen ? '' : ' aria-disabled="true" aria-label="' + lockText('hard', id) + '"') + '>' + (hardOpen ? '' : lockSvg) + T('mode.hard') + '</button>' +
      '<button type="button" id="mInfo" class="info-dot" aria-label="' + T('info.btn') + '" aria-expanded="false">i</button></div>' +
      '<div class="pre-body"><div class="pre-main">' +
        (L.boss ? '<div class="boss-tag">' + T('boss') + '</div>' : '') +
        (!hardMode && !(L.hook && f1UmaOn()) ? sealLine(L) : '') +
        '<div class="goal-list">' + rows + '</div>' +
        (L.dificil ? oncaPreHTML() : '') +
        (L.hook && f1UmaOn() ? '' : '<div class="pre-moves">' + T('pre.moves', { n: '<b>' + L.moves + '</b>' }) + '</div>' +
        (hardMode ? '<div class="weekly-list"><div class="weekly-status">' + SPIN + T('weekly.loading') + '</div></div>' : boostPicker())) +
      '</div><div class="pre-info">' + infoHTML + '</div></div>' +
      '<div class="btns"><button class="btn" id="mPlay" type="button">' + T('play') + '</button>' +
      '<button class="btn dark small" id="mMap" type="button">' + T('map') + '</button></div>');
    card.classList.add('pre');
    if (hardMode) card.classList.add('hard-pre');
    const tl = card.querySelector('.tut-list'), info = card.querySelector('#mInfo');
    info.onclick = () => {
      Sound.play('click');
      const open = card.classList.toggle('info-open');
      info.setAttribute('aria-expanded', open);
      // se a explicação passar da caixa, mostra um degradê embaixo (só ela rola)
      if (open && tl) requestAnimationFrame(() => { tl.classList.toggle('more', tl.scrollHeight > tl.clientHeight + 2); tl.onscroll = () => tl.classList.toggle('more', tl.scrollTop + tl.clientHeight < tl.scrollHeight - 4); });
    };
    const picked = {};
    card.querySelectorAll('.boost').forEach((b) => { b.onclick = () => { const k = b.dataset.k; picked[k] = !picked[k]; b.classList.toggle('on', picked[k]); b.setAttribute('aria-pressed', picked[k]); Sound.play('click'); }; });
    const shopLink = card.querySelector('#mShop'); if (shopLink) shopLink.onclick = () => { Sound.play('click'); openShop(() => openPre(id, false)); };
    card.querySelector('#mNormal').onclick = () => { if (hardMode) { Sound.play('click'); openPre(id, false); } };
    card.querySelector('#mHard').onclick = () => {
      if (!hardOpen) { Sound.play('click'); showPraise(lockText('hard', id), 'info'); return; }
      if (hardMode) return;
      Sound.play('click');
      if (!Records.validName(Records.getName())) return askWeeklyName(() => openPre(id, false), () => openPre(id, true));
      openPre(id, true);
    };
    card.querySelector('#mPlay').onclick = () => {
      Sound.init(); Sound.play('click');
      if (hardMode && !Records.validName(Records.getName())) return askWeeklyName(() => openPre(id, false), () => openPre(id, true));
      payEnergy(id, hardMode, (c) => {
        for (const k in picked) if (picked[k] && save.items[k] > 0) save.items[k]--; else delete picked[k];
        persist(); closeModal(); wipe(() => startLevel(id, picked, hardMode, c));
      }, () => openPre(id, hardMode));
    };
    card.querySelector('#mMap').onclick = () => { Sound.play('click'); closeModal(); if (scene !== 'map') openMap(); };
    if (hardMode) loadLevelBoards(card, id, Records.listLevel(id, L.week), L.week);
  }

  // anúncio entre fases: fases 1–3 livres (onboarding), depois elegível a cada 2 vitórias (filtrado pelo cooldown de 90s em ads.js)
  const adDue = (id) => id >= 4 && save.wins % 2 === 0;
  async function showWin() {
    if (level.rescue) return rescueEnd(true);
    if (level.run) return runStageWon();
    Ads.gameplay(false);
    finishRun('win', { moves_left: runStats.left }); // 04/12: sobra de antes da chuva de tesouro (ela zera o contador)
    refundEnergy();
    const id = level.id, hardMode = !!level.hard, stars = LR.stars(state);
    const weeklyBest = hardMode ? hardWeeklyScores() : null;
    const firstClear = !hardMode && !(save.stars[id] > 0); // para os avisos de marco
    const firstWin = id === 1 && firstClear;
    const prevBest = hardMode ? (weeklyBest[id] || 0) : (save.best[id] || 0), isNew = state.score > prevBest && prevBest > 0;
    if (hardMode) {
      save.hardBest[id] = Math.max(save.hardBest[id] || 0, state.score);
      weeklyBest[id] = Math.max(prevBest, state.score);
    } else {
      save.stars[id] = Math.max(save.stars[id] || 0, stars);
      save.best[id] = Math.max(prevBest, state.score);
      const prevUnlocked = save.unlocked || 1;
      save.unlocked = Math.max(prevUnlocked, Math.min(LEVELS.length, id + 1));
      if (worldOf(save.unlocked) > worldOf(prevUnlocked)) { track('map_unlock', { map: worldOf(save.unlocked) + 1 }); mapWorld = worldOf(save.unlocked); mapFocusFirst = true; }
      else { const wCur = worldOf(id); if (id === WORLDS[wCur].to && wCur + 1 < WORLDS.length && save.unlocked >= WORLDS[wCur + 1].from) { mapWorld = wCur + 1; mapFocusFirst = true; } }
      save.wins = (save.wins || 0) + 1;
      const streakAntes = save.streak || 0;
      save.streak = Math.min(3, streakAntes + 1);
      if (streakAntes === 2 && !level.weekly && !level.rescue) premioEnergia('trilha:' + save.wins, 30);
      pfWin(id, firstClear, level);
    }
    const sealNew = !hardMode && sealCheck(level);
    const baseEarned = (hardMode ? 0 : coinsOf(state.score) + stars * 10) + (sealNew ? SEAL_COINS : 0);
    const petBonusPct = !hardMode && window.LRTemple ? (LRTemple.bonuses().winCoinsPct || 0) : 0;
    const earned = petBonusPct ? Math.round(baseEarned * (1 + petBonusPct / 100)) : baseEarned;
    if (!hardMode) track('win_coins', { level: Number.isInteger(id) ? id : 0, coins: earned, continues: coinConts });
    if (!hardMode) save.coins += earned;
    const rescuedJaguar = !hardMode && id === TEMPLE_AT && level.hook && !!sanctuary()?.claimJaguarRescue(TEMPLE_AT);
    if (Number.isInteger(id) && !level.puzzle) missionEvent({ type: 'win', stars, hard: hardMode, level: id, specials: runStats.specials });
    persist();
    if (!hardMode && level.boss) { maybeReview(); if (window.LRSantuario) LRSantuario.bossWin(bossKindOf(level)); }
    Sound.play('win'); buzz([30, 60, 30, 60, 90]);
    setTimeout(() => Sound.voice('win', I18N.lang), 350);
    const last = id === LEVELS.length;
    const card = openModal(
      '<h2 class="win-plate"><span>' + T('win.title') + '</span></h2>' +
      '<div class="stars-big"><img alt=""><img alt=""><img alt=""></div>' +
      // moedas ganhas: mesma placa de moeda pintada do placar, número em dígitos Solar
      (ART.uiImages().coinbar && ART.nodeImg('s0')
        ? '<div class="final-score painted"><span id="mScore" class="digits"></span></div>'
        : '<div class="final-score"><img class="coin" alt="" src="' + COIN_IMG + '">+<span id="mScore">0</span></div>') +
      '<div class="best' + (isNew ? ' new' : '') + '">' + (isNew ? T('win.new') + ' · ' : '') + (hardMode ? T('mode.hard.score', { n: state.score.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US') }) : walletHTML()) + '</div>' +
      (hardMode ? '<div class="weekly-list"><div class="weekly-status">' + SPIN + T('weekly.loading') + '</div></div>' : firstWin ? '' : '<div class="moves-line streak-up">' + T('streak.up', { n: save.streak }) + '</div>') +
      (sealNew ? '<div class="seal-line on">' + T('seal.done', { c: SEAL_COINS }) + '</div>' : '') +
      (last ? '<p>' + T('map.soon') + '</p>' : '') +
      '<div class="btns">' + (!hardMode && earned > 0 ? '<button class="btn stack" id="mDouble" type="button" hidden>' + T('win.double', { n: earned }) + '<span class="sub">' + T('win.doubleAd') + '</span></button>' : '') + (last || hardMode ? '' : '<button class="btn" id="mNext" type="button">' + T('next') + '</button>') +
      (hardMode ? '<button class="btn" id="mShare" type="button">' + T('records.share') + '</button>' : '') +
      '<button class="btn dark small" id="mMap" type="button">' + T('map') + '</button></div>');
    if (firstWin) card.classList.add('first-win-card');
    fitText(card.querySelector('.win-plate span'), 10);
    winBurst(hardMode ? 14 : 10 + stars * 6);
    const imgs = card.querySelectorAll('.stars-big img');
    // estrelas pintadas: começa no encaixe de pedra vazio e troca pela estrela Solar ao acender
    const vOn = ART.nodeImg('vstar'), vOff = ART.nodeImg('vstar0');
    imgs.forEach((im) => { im.src = vOff || vOn || ART.icon('star', 128); });
    if (vOn) card.querySelector('.stars-big').classList.add('painted');
    if (vOn && vOff) card.querySelector('.stars-big').classList.add('slots');
    const lightStar = (im) => { if (vOn) im.src = vOn; im.classList.add('on'); };
    const sc = { v: 0 }, target = hardMode ? state.score : earned;
    tween(sc, { v: target }, 1, 'out').then(() => {});
    const scoreEl = card.querySelector('#mScore');
    const paintedScore = scoreEl.classList.contains('digits');
    let shownScore = -1;
    const showScore = (n) => { if (n === shownScore) return; shownScore = n; if (paintedScore) scoreEl.innerHTML = digitsHTML(n); else scoreEl.textContent = n.toLocaleString(); };
    showScore(0);
    const iv = setInterval(() => { showScore(Math.round(sc.v)); if (sc.v >= target) clearInterval(iv); }, 40);
    if (!hardMode && earned > 0) gainFx('coins', earned, card.querySelector('.final-score'), 1100);
    const next = card.querySelector('#mNext');
    let doubled = false;
    if (!hardMode && id > 1 && earned > 0) {
      Ads.offerReward({
        level: id,
        placement: 'win_double_coins',
        anchor: card.querySelector('#mDouble'),
        onAvailable(show) {
          const b = card.querySelector('#mDouble');
          if (!b || doubled) return;
          b.hidden = false;
          b.onclick = () => { if (doubled) return; Sound.play('click'); b.disabled = true; show(); };
        },
        onReward() {
          if (doubled) return;
          doubled = true;
          save.coins += earned; persist(); paintWallet();
          const b = card.querySelector('#mDouble'), from = rectOf(b); if (b) b.remove();
          clearInterval(iv); showScore(earned * 2);
          const bestEl = card.querySelector('.best');
          if (bestEl) bestEl.innerHTML = (isNew ? T('win.new') + ' · ' : '') + walletHTML();
          showPraise(T('win.doubled', { n: earned }), 'info');
          gainFx('coins', earned, from, 150);
        },
        onSkip() { const b = card.querySelector('#mDouble'); if (b && !doubled) b.disabled = false; },
      });
    }
    // 29/11: o convite de login saiu da fase 3 (bem no começo) para depois do 1º chefe; continua sendo uma vez só
    const loginDue = !hardMode && id >= LOGIN_PROMPT_LEVEL && APP && CLOUD_ON && !MESA_ACCOUNT && !cloud && !save.loginPrompted && !lsGet('lr.loginAsked');
    const fbDue = !hardMode && (save.matches || 0) >= 3 && !save.fbPrompted && !save.fbTip && !save.feedbackRewarded;
    let markDue = rescuedJaguar || (firstClear && (id === 3 || id === TEMPLE_AT) && !(save.marks || {})[id]);
    const runPostWin = (after, placement) => {
      if (markDue) {
        markDue = false;
        save.marks = Object.assign({}, save.marks, { [id]: 1 }); persist();
        openMilestone(id, () => runPostWin(after, placement), rescuedJaguar);
        return;
      }
      if (loginDue) {
        save.loginPrompted = 1; lsSet('lr.loginAsked', '1'); persist();
        track('login_prompt', { result: 'shown', level: id });
        openAccount(after, true);
        return;
      }
      if (fbDue) {
        save.fbPrompted = 1; persist();
        openFeedbackNudge(after);
        return;
      }
      if (adDue(id)) { Ads.interstitial(after, { level: id, placement }); return; } // anúncio como antes; o aviso espera o próximo fim
      const recId = !hardMode && window.LRRetention && !popHidden('recorde') ? LRRetention.recDue(save, LEVELS, id) : 0;
      if (recId) openRecordNudge(recId, after); else after();
    };
    if (next) next.onclick = () => {
      Sound.play('click'); closeModal();
      if (firstWin) {
        const nextId = id + 1;
        return payEnergy(nextId, false, (charged) => {
          persist(); wipe(() => startLevel(nextId, {}, false, charged));
        }, () => openPre(nextId));
      }
      runPostWin(() => (level && level.hook ? wipe(openMap) : openPre(id + 1)), 'win_next');
    };
    const share = card.querySelector('#mShare');
    if (share) share.onclick = async () => {
      Sound.play('click');
      const n = state.score.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US');
      try {
        const r = await ShareCard.share({
          kind: 'hard', level: id, score: n,
          title: T('records.shareTitle', { n: id }), subtitle: T('records.shareSubtitle'),
          scoreLabel: T('records.points'), call: T('records.shareCall'),
          text: T('records.shareText', { level: id, score: n }), copyHint: T('share.copyHint'),
        });
        shareDone(share, r);
        track('share_result', { mode: 'hard', level: id, result: r === 'shared' ? 'ok' : r, score: state.score });
      } catch (e) { track('share_result', { mode: 'hard', level: id, result: 'cancel' }); }
    };
    card.querySelector('#mMap').onclick = () => {
      Sound.play('click'); closeModal();
      runPostWin(() => wipe(openMap), 'win_map');
    };
    if (hardMode) {
      // envio ao ranking com aviso do resultado: ✓ no ranking, ou "não enviado" com botão de tentar de novo
      const runWeek = level.week, replay = weeklyReplay.slice(), score = state.score;
      const statusEl = document.createElement('div');
      statusEl.className = 'rank-status'; statusEl.setAttribute('role', 'status'); // leitor de tela anuncia "No ranking" / "Não enviado"
      card.querySelector('.weekly-list').after(statusEl);
      const send = () => {
        statusEl.className = 'rank-status'; statusEl.textContent = T('rank.sending');
        loadLevelBoards(card, id, Records.submitLevel(id, score, { week: runWeek, replay, onStatus: (s) => {
          track('score_submit', { mode: 'hard', level: id, result: s });
          if (!statusEl.isConnected) return;
          statusEl.className = 'rank-status ' + s;
          if (s === 'fail') {
            statusEl.innerHTML = T('rank.fail') + ' <button type="button" class="rank-retry">' + T('rank.retry') + '</button>';
            statusEl.querySelector('.rank-retry').onclick = () => { Sound.play('click'); send(); };
          } else statusEl.textContent = s === 'ok' ? T('rank.ok') : s === 'name' ? T('rank.name') : '';
        } }), runWeek);
      };
      send();
    }
    for (let i = 0; i < stars; i++) { await wait(0.35); lightStar(imgs[i]); Sound.play('star', i); }
  }

  // 04/12 (Moa): avisos de marco, uma vez, ao passar a fase 3 (o que vem pela frente) e a do Templo
  const CHAL_NOTICE_AT = 0; // linha dos Desafios na janela da fase 3: aguarda decisão do Moa (0 = não mostra)
  function openMilestone(id, after, rescuedJaguar) {
    const temple = id === TEMPLE_AT, art = temple ? 'fase10' : 'fase3';
    const card = popOpen('mk-pop',
      popBanner(art) +
      '<h2 class="metal">' + T(temple ? 'mk10.title' : 'mk3.title') + '</h2>' +
      '<p class="pop-say">' + (temple ? T(rescuedJaguar ? 'onca.templeReady' : 'mk10.body') : T('mk3.temple', { n: TEMPLE_AT }) + (CHAL_NOTICE_AT ? '<br>' + T('mk3.chal', { n: CHAL_NOTICE_AT }) : '')) + '</p>' +
      '<div class="btns"><button class="btn mc-cta" id="mWelcomeTut" type="button">' + T(temple ? 'mk10.go' : 'mk3.go') + '</button>' +
      (temple ? '<button class="btn dark small" id="mWelcomePlay" type="button">' + T('mk.later') + '</button>' : '') + '</div>');
    const banner = card.querySelector('.pop-banner'), img = banner && banner.querySelector('img');
    if (img) img.onerror = () => banner.remove();
    track('milestone', { level: id, result: 'shown' });
    const seguir = () => { Sound.play('click'); closeModal(); after(); };
    card.querySelector('#mWelcomeX').onclick = seguir;
    card.querySelector('#mWelcomeTut').onclick = temple ? () => {
      Sound.play('click');
      closeModal();
      wipe(() => { openMenu(); if (templeOpen() && window.LRTemple) LRTemple.open(); });
    } : seguir;
    const later = card.querySelector('#mWelcomePlay'); if (later) later.onclick = seguir;
  }

  // convite para o ranking: "jogue no Difícil uma fase que você já venceu". Só em fim de partida; quem fecha vê cada vez menos
  function openRecordNudge(recId, after) {
    LRRetention.recShown(save); persist();
    const card = popOpen('rec-pop',
      popBanner('recorde') +
      '<h2 class="metal">' + T('rec.title') + '</h2>' +
      '<p class="rec-level">' + T('level') + ' ' + recId + ' · ' + T('mode.hard') + '</p>' +
      '<p class="pop-say rec-text">' + T('rec.body') + '</p>' +
      (CLOUD_ON ? '<div class="pop-prize"><img alt="" src="' + DIAMOND_IMG + '"><span>' + prizeText(Records.week()) + '</span></div>' : '') +
      '<div class="btns"><button class="btn mc-cta" id="mWelcomeTut" type="button">' + T('rec.go') + '</button>' +
      '<button class="btn dark small" id="mWelcomePlay" type="button">' + T('rec.later') + '</button></div>' + popNoHide());
    card.querySelector('#mWelcomeTut').onclick = () => {
      Sound.play('click'); LRRetention.recAnswer(save, true); persist(); closeModal();
      wipe(() => {
        openMap();
        if (!Records.validName(Records.getName())) askWeeklyName(() => openPre(recId, false), () => openPre(recId, true));
        else openPre(recId, true);
      });
    };
    const no = () => { LRRetention.recAnswer(save, false); persist(); closeModal(); after(); };
    card.querySelector('#mWelcomePlay').onclick = () => { Sound.play('click'); no(); };
    card.querySelector('#mWelcomeX').onclick = () => { Sound.play('click'); no(); };
    popBindHide(card, 'recorde', no);
  }

  // again = voltou da loja de moedas para a mesma tela (sem tocar o som nem encerrar a tentativa de novo)
  function showLose(again) {
    if (level.run) return runLost();
    if (level.rescue) return rescueEnd(false);
    if (!again) {
      Ads.gameplay(false);
      if (level.hard || state.cursed || usedExtra) finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' });
      Sound.play('lose');
    }
    const id = level.id;
    // continuar com moedas: nunca no Difícil nem quando a derrota não é por falta de jogadas
    const coinOk = !level.hard && !level.weekly && !level.oncinha && !state.cursed && !(level.hook && f1UmaOn());
    const price = contPrice();
    const rows = state.goals.filter((g) => !LR.goalDone(state, g)).map((g) =>
      '<div class="goal-row"><img alt="" src="' + goalIcon(g, 80) + '"><span>' + goalText(g) + '</span><b>' + (g.type === 'score' ? goalLeft(g).toLocaleString() : goalLeft(g)) + '</b></div>').join('');
    const card = openModal(
      '<div class="eyebrow">' + T('level') + ' ' + id + '</div>' +
      '<h2 class="plaque-title">' + T('lose.title') + '</h2><div class="orn"><i></i></div>' +
      (state.cursed ? '<p>' + T(state.escaped ? 'lose.escaped' : 'lose.cursed') + '</p>' : '') +
      '<div class="moves-line">' + T(coinOk ? 'lose.almost' : 'lose.left') + '</div>' +
      '<div class="goal-list">' + rows + '</div>' +
      (!level.hard && save.streak ? '<div class="moves-line streak-lost">' + T('streak.lost') + '</div>' : '') +
      '<div class="btns">' +
      '<button class="btn stack" id="mExtra" type="button" hidden>' + T('lose.extra') + '<span class="sub">' + T('lose.extraAd') + '</span></button>' +
      (coinOk ? '<button class="btn stack lose-coins' + ((save.coins || 0) < price ? ' short' : '') + '" id="mCoins" type="button" aria-label="' + T('lose.coins.aria', { n: nf(price) }) + '">' + T('lose.coins') + '<span class="sub"><img class="coin" alt="" src="' + COIN_IMG + '">' + nf(price) + '</span></button>' : '') +
      '<button class="btn' + (id === 1 || usedExtra ? '' : ' stone') + '" id="mRetry" type="button">' + T('retry') + '</button>' +
      '<button class="btn dark small" id="mMap" type="button">' + T('map') + '</button></div>');
    card.classList.add('lose-card');
    const coinBtn = card.querySelector('#mCoins');
    if (coinBtn) coinBtn.onclick = () => {
      const p = contPrice(), have = save.coins || 0;
      if (have < p) { // sem moedas: loja de moedas; ao fechar, volta para esta mesma tela (a fase e a tentativa continuam)
        track('continue_coins_short', { level: id, price: p, coins: have });
        openShop(() => { if (scene === 'play' && level && level.id === id && state && state.moves <= 0 && !LR.isWon(state)) showLose(true); }, 'coins', p - have);
        return;
      }
      save.coins = have - p; coinConts++; persist();
      track('continue_coins', { level: id, price: p, n: coinConts });
      Sound.play('create');
      state.moves += 5;
      closeModal(); renderHUD();
      Ads.gameplay(true);
      busy = false;
    };
    // perdeu e desistiu (tentar de novo ou mapa) = trilha zera; se pegar +5 movimentos e vencer, mantém
    card.querySelector('#mRetry').onclick = () => {
      Sound.play('click'); finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' }); breakStreak();
      const hd = !!level.hard;
      const retryNow = () => payEnergy(id, hd, (c) => { closeModal(); wipe(() => startLevel(id, {}, hd, c)); }, () => wipe(openMap));
      if (id >= 4) Ads.interstitial(retryNow, { level: id, placement: 'lose_retry' }); else retryNow();
    };
    card.querySelector('#mMap').onclick = () => {
      Sound.play('click'); finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' }); breakStreak(); closeModal();
      const go = () => wipe(openMap);
      if (id >= 4) Ads.interstitial(go, { level: id, placement: 'lose_map' }); else go();
    };
    if (id > 1 && !level.hard && !usedExtra && !state.cursed) { // mantém a primeira fase focada em jogar e tentar novamente
      Ads.offerReward({
        level: id,
        placement: 'lose_extra_moves',
        anchor: card.querySelector('#mExtra'),
        onAvailable(show) {
          const b = card.querySelector('#mExtra');
          if (!b) return;
          b.hidden = false;
          b.onclick = () => { Sound.play('click'); show(); };
        },
        onReward() {
          usedExtra = true;
          state.moves += 5;
          closeModal(); renderHUD();
          Ads.gameplay(true);
          busy = false;
        },
      });
    }
  }

  function openPause() {
    if (scene !== 'play' || modalOpen() || busy || (f1 && f1.uma && f1.over)) return;
    Sound.play('click');
    const card = openModal(
      '<h2 class="plaque-title">' + T('pause') + '</h2><div class="orn"><i></i></div>' +
      '<div class="btns"><button class="btn" id="mResume" type="button">' + T('resume') + '</button>' +
      '<button class="btn dark" id="mRestart" type="button">' + T('restart') + '</button>' +
      '<button class="btn dark" id="mMap" type="button">' + T('map') + '</button>' +
      '<button class="btn dark small" id="mFb" type="button">' + T('fb.btn') + '</button>' +
      '<button class="btn dark small" id="mGfx" type="button"></button></div>' +
      '<div class="toggle-row icons"><button class="icon-btn toggle" id="mSfx" type="button">' + $('btnSfx').innerHTML + '</button><button class="icon-btn toggle" id="mMusic" type="button">' + $('btnMusic').innerHTML + '</button></div>');
    const paint = () => {
      for (const [id, on, key] of [['#mSfx', Sound.sfx, 'menu.sound'], ['#mMusic', Sound.music, 'menu.music']]) { const b = card.querySelector(id); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', T(key) + ': ' + T(on ? 'on' : 'off')); }
    };
    const paintGfx = () => { card.querySelector('#mGfx').textContent = T('gfx') + ': ' + T('gfx.' + gfxPref); };
    paint(); paintGfx();
    card.querySelector('#mFb').onclick = () => { Sound.play('click'); openFeedback(openPause); };
    card.querySelector('#mGfx').onclick = () => { Sound.play('click'); gfxPref = { auto: 'full', full: 'lite', lite: 'auto' }[gfxPref] || 'auto'; lsSet(GFX_KEY, gfxPref); applyGfx(); paintGfx(); };
    card.querySelector('#mResume').onclick = () => { Sound.play('click'); closeModal(); };
    card.querySelector('#mRestart').hidden = !!level.run; // desafio não recomeça a etapa
    card.querySelector('#mRestart').onclick = () => { Sound.play('click'); abandonRun('restart'); breakStreak(); const lid = level.id, hd = !!level.hard; payEnergy(lid, hd, (c) => { closeModal(); wipe(() => startLevel(lid, {}, hd, c)); }, () => wipe(openMap)); };
    card.querySelector('#mMap').onclick = () => { Sound.play('click'); abandonRun('map'); breakStreak(); closeModal(); wipe(openMap); };
    card.querySelector('#mSfx').onclick = () => { Sound.setSfx(!Sound.sfx); paint(); };
    card.querySelector('#mMusic').onclick = () => { Sound.setMusic(!Sound.music); paint(); };
    if (level.oncinha) { // resgate do filhote em Desafios: sem energia nem sequência
      card.querySelector('#mRestart').onclick = () => { Sound.play('click'); abandonRun('restart'); startOncinha(); };
      const volta = card.querySelector('#mMap'); volta.textContent = T('rg.tochal'); volta.onclick = () => { Sound.play('click'); oncinhaLeave(); };
    }
    if (level.rescue) { // sem energia no resgate: recomeçar é direto, e a saída volta para Desafios
      card.querySelector('#mRestart').onclick = () => { Sound.play('click'); abandonRun('restart'); startRescue(false); };
      const back = card.querySelector('#mMap'); back.textContent = T('rg.tochal'); back.onclick = () => { Sound.play('click'); rgLeave(); };
    }
  }
  $('btnPause').onclick = openPause;
  // Configurações (botão do mapa, 03/12): som, música, gráficos, idioma, privacidade dos anúncios e opinião, tudo o que já existia
  function openSettings() {
    if (modalOpen()) return;
    const card = openModal(
      '<h2 class="plaque-title">' + T('map.settings') + '</h2><div class="orn"><i></i></div>' +
      '<div class="toggle-row icons"><button class="icon-btn toggle" id="sSfx" type="button">' + $('btnSfx').innerHTML + '</button><button class="icon-btn toggle" id="sMusic" type="button">' + $('btnMusic').innerHTML + '</button></div>' +
      '<div class="btns"><button class="btn dark small" id="sGfx" type="button"></button>' +
      '<button class="btn dark small" id="sLang" type="button"></button>' +
      '<button class="btn dark small" id="sPriv" type="button" hidden></button>' +
      '<button class="btn dark small" id="sFb" type="button">' + T('fb.btn') + '</button>' +
      '<button class="btn dark small" id="sMenu" type="button">' + T('menu.back') + '</button>' +
      '<button class="btn" id="sClose" type="button">' + T('close') + '</button></div>');
    const priv = $('adPrivacy');
    const paint = () => {
      for (const [id, on, key] of [['#sSfx', Sound.sfx, 'menu.sound'], ['#sMusic', Sound.music, 'menu.music']]) { const b = card.querySelector(id); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', T(key) + ': ' + T(on ? 'on' : 'off')); }
      card.querySelector('#sGfx').textContent = T('gfx') + ': ' + T('gfx.' + gfxPref);
      card.querySelector('#sLang').textContent = T('lang');
      const pb = card.querySelector('#sPriv'); pb.hidden = !(priv && !priv.hidden); if (priv) pb.textContent = priv.textContent.trim();
      card.querySelector('h2').textContent = T('map.settings'); card.querySelector('#sFb').textContent = T('fb.btn'); card.querySelector('#sMenu').textContent = T('menu.back'); card.querySelector('#sClose').textContent = T('close');
    };
    paint();
    let gfxChanged = false, langChanged = false;
    card.querySelector('#sSfx').onclick = () => { Sound.setSfx(!Sound.sfx); paint(); Sound.play('click'); };
    card.querySelector('#sMusic').onclick = () => { Sound.setMusic(!Sound.music); paint(); };
    card.querySelector('#sGfx').onclick = () => { Sound.play('click'); gfxPref = { auto: 'full', full: 'lite', lite: 'auto' }[gfxPref] || 'auto'; lsSet(GFX_KEY, gfxPref); applyGfx(); gfxChanged = true; paint(); };
    card.querySelector('#sLang').onclick = () => { Sound.play('click'); I18N.toggle(); paintMenu(); langChanged = true; paint(); };
    card.querySelector('#sPriv').onclick = () => { Sound.play('click'); Ads.showPrivacy(); };
    card.querySelector('#sFb').onclick = () => { Sound.play('click'); openFeedback(openSettings); };
    card.querySelector('#sMenu').onclick = () => { closeModal(); const back = $('btnMapBack'); if (back) back.click(); };
    card.querySelector('#sClose').onclick = () => { Sound.play('click'); closeModal(); if ((gfxChanged || langChanged) && scene === 'map') buildMap(); };
  }
  $('modal').addEventListener('pointerdown', (e) => { e.stopPropagation(); });

  // ---------- loja do templo e vantagens ----------
  let prePuzzle = false; // quebra-cabeça é igual pra todos: sem itens na largada
  function boostPicker() {
    if (prePuzzle) return '';
    const owned = SHOP.filter((it) => it.id !== 'hammer' && save.items[it.id] > 0);
    // 25/10: só os ícones dos itens que ele tem (nome no aria-label); sem item, nada (a loja fica no menu)
    if (!owned.length) return '';
    return '<div class="boosts"><div class="boost-row">' +
      owned.map((it) => '<button class="boost" type="button" aria-pressed="false" aria-label="' + T('item.' + it.id) + '" title="' + T('item.' + it.id) + '" data-k="' + it.id + '"><img alt="" src="' + itemImg(it, 80) + '"><b>×' + save.items[it.id] + '</b></button>').join('') +
      '</div></div>';
  }
  // Códice do Templo (16/10): a loja é a página do livro pintado; as medalhas penduradas são as abas
  // (Itens · Skins de joia · Skins de palavra · Rastro de combo) e a medalha de baixo, do lado, volta.
  // 6 cartas por página; tocar numa carta mostra o detalhe e o botão de comprar embaixo do livro.
  // Skins: a de fábrica (value null) vem de graça; as outras se compram uma vez e depois é só tocar em USAR.
  const CODEX_TABS = [
    { id: 'items', icon: 'assets/loja-reliquias/itens.webp' },
    { id: 'gems', icon: 'assets/loja-reliquias/joias.webp', slot: 'gem', skins: [
      { id: 'gem.classic', art: 'skclassic', value: null },
      { id: 'gem.resgate', art: 'assets/skins-lr/resgate/emerald.webp', value: 'resgate', free: true },
      { id: 'gem.obsidian', art: 'skobsidian', value: 'obsidian', price: 800 },
      { id: 'gem.gold', art: 'skgold', value: 'gold', gems: 100 },
      // gems = preço em diamantes. Quem já é dono (moedas ou compra antiga na Play) continua dono
      { id: 'gem.temple', art: 'sktemple', value: 'temple', gems: 150 },
      { id: 'gem.solar', art: 'assets/skins-lr/solar/topaz.webp', value: 'solar', gems: 150 },
      // conjuntos do Ticket Aventura: sem preço; aparecem na lista só para quem ganhou
      { id: 'gem.ticket1', art: 'assets/skins-lr/ticket1/topaz.webp', value: 'ticket1', ticket: true },
      { id: 'gem.ticket2', art: 'assets/skins-lr/ticket2/topaz.webp', value: 'ticket2', ticket: true }] },
    { id: 'words', icon: 'assets/loja-reliquias/palavras.webp', slot: 'word', skins: [
      { id: 'word.solar', art: 'p3', value: null },
      { id: 'word.rare', art: 'wr_p3', value: 'rare', gems: 100 },
      { id: 'word.goldgem', soon: true }] },
    { id: 'trail', icon: 'assets/loja-reliquias/rastros.webp', slot: 'trail', skins: [
      { id: 'trail.gold', art: 'ixarrow', value: null },
      { id: 'trail.jade', art: 'skjade', value: 'jade', price: 400 },
      { id: 'trail.fire', art: 'skfire', value: 'fire', price: 400 }] },
    { id: 'board', icon: 'assets/loja-reliquias/tabuleiro.webp', slot: 'board', skins: [
      { id: 'board.classic', art: 'assets/skins-lr/mini-padrao.webp', value: null },
      { id: 'board.forest', art: 'assets/skins-lr/mini-floresta.webp', value: 'forest', gems: 120 }] },
  ];
  // Loja em página inteira (28/11, pedido do Moa): abas com nome, uma frase explicando cada aba e todos os produtos
  // numa lista com a descrição sempre visível, separados por faixa de preço (itens) ou forma de compra (skins).
  const SHOP_CHEAP_MAX = 200;
  // moedas compradas com diamantes. O menor custa 20: é a sobra de quem compra um item de 100 no pacote de 120
  const COIN_PACKS = [{ coins: 400, gems: 20 }, { coins: 1500, gems: 60 }, { coins: 4000, sku: 'coins_4000' }]; // 06/12 (Moa): o de 4.000 é por dinheiro real (Play Billing)
  const GEM_PACKS = [50, 120, 300]; // quantidades provisórias; a venda só liga quando os produtos existirem na Play
  function openShop(back, startTab, need) {
    if (!ART.nodeImg('cxcard')) return openShopList(back);
    Sound.play('click');
    let tab = startTab || 'items', ret = null, short = need > 0 ? need : null; // ret = aba de onde veio quando faltou saldo; need = quanto falta (continuar com moedas)
    const coin = (sz) => '<img class="coin" alt="" src="' + COIN_IMG + '">';
    const gemIc = () => '<img class="coin gem-ic" alt="" src="' + DIAMOND_IMG + '">';
    const render = () => {
      const old = $('modalCard').querySelector('.sp-list');
      const keep = old && old.dataset.tab === tab ? old.scrollTop : 0;
      const T0 = CODEX_TABS.find((t) => t.id === tab);
      const diamonds = save.diamonds || 0;
      const owns = (s) => s.free || s.value == null || save.owned.includes(s.id);
      const inUse = (s) => (save.skins[T0.slot] || null) === s.value;
      // arte de skin vem no pacote extra: enquanto não chega, usa a do item (nunca imagem quebrada)
      const art = (k) => (k && (k.startsWith('assets/') ? k : ART.nodeImg(k))) || ART.nodeImg('ixseal') || ART.icon('chest', 128);
      const coinOffers = (tab === 'items' || tab === 'coins') ? COIN_PACKS.map((pack) => ({
        key: 'coins' + pack.coins, img: COIN_IMG, name: pack.coins.toLocaleString(I18N.lang),
        desc: T('shop.coins'), btn: pack.sku ? 'money' : 'buy', sku: pack.sku, price: pack.gems, gems: true, pack,
      })) : [];
      const offers = tab === 'coins' ? [] : tab === 'diamonds'
        // venda desligada: nenhum pacote aparece, para a loja não prometer uma compra que não existe
        ? (IAP_DIAMONDS_ENABLED ? GEM_PACKS : []).map((n) => ({ key: 'pack' + n, sku: 'diamonds_' + n, img: DIAMOND_IMG, name: n.toLocaleString(), desc: T('shop.gems.unit'), note: '', btn: 'pack', sec: '' }))
        : tab === 'items'
        ? SHOP.map((it) => ({ key: it.id, img: itemImg(it, 128), name: T('item.' + it.id), desc: T('item.' + it.id + '.d'),
          note: T('shop.have', { n: save.items[it.id] || 0 }), btn: 'buy', price: it.price, it,
          sec: it.price <= SHOP_CHEAP_MAX ? 'shop.sec.cheap' : 'shop.sec.top' }))
        : T0.skins.filter((sk) => !sk.ticket || owns(sk)).map((sk) => ({ key: sk.id, img: art(sk.art), sk, strip: FILE_GEM_SKINS.includes(sk.value) ? sk.value : '',
          name: T('codex.' + sk.id), desc: sk.soon ? T('codex.soon.d') : '',
          note: !sk.soon && !inUse(sk) && owns(sk) ? T('codex.owned') : '',
          btn: sk.soon ? 'soon' : inUse(sk) ? 'inuse' : owns(sk) ? 'use' : 'buy', price: sk.gems || sk.price, gems: !!sk.gems,
          sec: sk.soon ? 'codex.soon' : '' }));
      const order = ['shop.sec.cheap', 'shop.sec.top', '', 'codex.soon'];
      const action = (o) => {
        // só o ícone da moeda ou do diamante + o valor (28/11, pedido do Moa)
        if (o.btn === 'buy') {
          const miss = o.price - (o.gems ? diamonds : save.coins), ic = o.gems ? gemIc(48) : coin(48);
          return '<button type="button" class="sp-buy' + (o.gems ? ' gems' : '') + '" data-k="' + o.key + '" aria-label="' + T('shop.buy') + ' ' + o.name + (o.pack ? ' ' + o.desc : '') + ' ' + o.price + ' ' + T(o.gems ? 'shop.tab.diamonds' : 'shop.coins') + '"' + (miss > 0 ? ' data-short="1"' : '') + '>' +
            '<b>' + ic + o.price + '</b></button>';
        }
        if (o.btn === 'money') {
          // sem Play Billing (site, iPhone) não há pagamento: fica travado, sem inventar outro jeito
          const pr = APP ? iapPrice(o.sku) : '';
          return pr ? '<button type="button" class="sp-buy money" data-pack="' + o.sku + '" aria-label="' + T('shop.buy') + ' ' + o.name + ' ' + o.desc + ' ' + pr + '"><b>' + pr + '</b></button>'
            : '<small class="sp-miss sp-money-off">' + T(APP ? 'codex.paid.soon' : 'shop.coins.web') + '</small>';
        }
        if (o.btn === 'pack') {
          const pr = IAP_DIAMONDS_ENABLED && o.sku ? iapPrice(o.sku) : '';
          return pr ? '<button type="button" class="sp-buy gems" data-pack="' + o.sku + '"><b>' + pr + '</b></button>' : '<small class="sp-miss">' + T('codex.paid.soon') + '</small>';
        }
        if (o.btn === 'use') return '<button type="button" class="sp-use" data-k="' + o.key + '">' + T('codex.use') + '</button>';
        if (o.btn === 'inuse') return '<strong class="sp-state">✓ ' + T('codex.inuse') + '</strong>';
        return '';
      };
      // joias padrão: qualquer uma vira o ícone de perfil, de graça (linha própria, com área de toque de dedo)
      const row = (o) => '<li class="sp-item' + (o.key === 'gem.resgate' ? ' sp-featured' : '') + (o.key === 'gem.classic' ? ' sp-classic' : '') + (o.btn === 'soon' ? ' soon' : '') + (o.btn === 'inuse' ? ' on' : '') + '">' +
        (o.key === 'hammer' ? '<span class="sp-ribbon-tag jade">' + T('shop.tag.used') + '</span>' : '') +
        '<div class="sp-art"><img alt="" src="' + o.img + '"></div>' +
        '<div class="sp-text"><b>' + o.name + '</b>' + (o.desc ? '<span>' + o.desc + '</span>' : '') +
        (o.strip ? '<span class="sp-strip">' + ['ruby', 'emerald', 'sapphire', 'topaz', 'amethyst', 'diamond'].map((k) => '<img alt="" src="assets/skins-lr/' + o.strip + '/' + k + '.webp">').join('') + '</span>' : '') + (o.note ? '<small>' + o.note + '</small>' : '') +'</div>' +
        '<div class="sp-act">' + action(o) + '</div></li>';
      const packSection = () => {
        if (!coinOffers.length) return '';
        const ordered = coinOffers.slice().sort((a, b) => b.pack.coins - a.pack.coins);
        const baseRate = 20; // 400 moedas / 20 diamantes
        return '<section class="sp-packs" aria-labelledby="spPacksTitle">' +
          '<h3 id="spPacksTitle" class="sp-sec">' + T('shop.packs.coins') + '</h3><ul class="sp-pack-grid">' +
          ordered.map((o, i) => {
            const feature = i === 0;
            const bonus = !feature && o.price ? Math.round(((o.pack.coins / o.price) / baseRate - 1) * 100) : 0;
            const badge = feature ? '<span class="sp-ribbon-tag gold">' + T('shop.tag.best') + '</span>' : (bonus > 0 ? '<span class="sp-ribbon-tag jade">' + T('shop.tag.popular') + '</span><span class="sp-badge-pct">+' + bonus + '%</span>' : '');
            return '<li class="sp-item sp-pack' + (feature ? ' sp-pack-hero' : '') + '">' + badge +
              '<div class="sp-pack-art" aria-hidden="true"><img alt="" src="assets/loja-reliquias/moedas-' + o.pack.coins + '.webp"></div>' +
              '<div class="sp-pack-value"><strong>' + o.name + '</strong><span>' + o.desc + '</span></div>' +
              '<div class="sp-act">' + action(o) + '</div></li>';
          }).join('') + '</ul></section>';
      };
      const kitSection = () => (tab !== 'items' ? '' : '<section class="sp-kits" aria-labelledby="spKitsTitle"><h3 id="spKitsTitle" class="sp-sec">' + T('shop.kits') + '</h3><ul>' + SHOP_KITS.map((k, idx) => {
        const its = k.items.map(drShopItem), was = its.reduce((n, it) => n + it.price, 0), miss = k.price - save.coins, name = T('shop.kit.' + k.id);
        const pct = was > k.price ? Math.round((1 - k.price / was) * 100) : 0;
        return '<li class="sp-item sp-kit' + (idx === 0 ? ' sp-kit-hero' : '') + '" data-kit="' + k.id + '">' +
          (idx === 0 ? '<span class="sp-ribbon-tag red">' + T('shop.tag.offer') + '</span>' : '') +
          (pct > 0 ? '<span class="sp-badge-pct">-' + pct + '%</span>' : '') +
          '<b class="sp-kit-name">' + name + '</b><div class="sp-kit-row">' + its.map((it) => '<figure data-it="' + it.id + '"><span><img alt="" src="' + itemImg(it, 128) + '"><i>1×</i></span><figcaption>' + T('item.' + it.id) + '</figcaption><small>' + T('shop.have', { n: save.items[it.id] || 0 }) + '</small></figure>').join('<em aria-hidden="true">+</em>') + '</div>' +
          '<div class="sp-kit-foot"><span class="sp-kit-was">' + T('shop.kit.was') + ' ' + coin(32) + '<s>' + was + '</s></span><div class="sp-act"><button type="button" class="sp-buy" data-buykit="' + k.id + '" aria-label="' + T('shop.buy') + ' ' + name + ' ' + k.price + ' ' + T('shop.coins') + '"' + (miss > 0 ? ' data-short="1"' : '') + '><b>' + coin(48) + k.price + '</b></button></div></div></li>';
      }).join('') + '</ul></section>');
      const list = order.map((sec) => {
        const group = offers.filter((o) => o.sec === sec);
        return group.length ? (sec ? '<h3 class="sp-sec">' + T(sec) + '</h3>' : '') + '<ul class="sp-catalog">' + group.map(row).join('') + '</ul>' : '';
      }).join('');
      const webSale = tab === 'diamonds' && IAP_DIAMONDS_ENABLED && !APP;
      const webPay = () => !!(window.LRPay && LRPay.enabled()); // compra pela web: arquivo que só existe no site
      const webPacks = () => '<ul class="sp-webpacks">' + GEM_PACKS.map((n) => '<li><img alt="" src="' + DIAMOND_IMG + '"><b>' + n + '</b><small>' + T('shop.gems.unit') + '</small></li>').join('') + '</ul>' +
        '<p class="sp-earn sp-web">' + T('shop.gems.web') + '</p>' +
        '<a class="btn small sp-playbtn" href="https://play.google.com/store/apps/details?id=io.github.oddloom.lostrelics" target="_blank" rel="noopener">' + T('shop.gems.openplay') + '</a>';
      const card = openModal(
        '<header class="sp-head">' +
          '<button type="button" class="sp-back" id="mBack" aria-label="' + T('close') + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg></button>' +
          '<h2 style="background-image:url(' + (ART.nodeImg('cxplate') || 'assets/ui-lr/placa-titulo.webp') + ')"><span' + (tab === 'diamonds' ? ' class="long"' : '') + '>' + T(tab === 'diamonds' ? 'shop.tab.diamonds' : 'shop.title') + '</span></h2>' +
          '<div class="sp-wallet"><button type="button" class="sp-coins" aria-label="' + T('shop.tab.coins') + ': ' + save.coins + '">' + coin(64) + '<b>' + save.coins.toLocaleString() + '</b></button>' +
            '<button type="button" class="sp-gems" aria-label="' + T('shop.tab.diamonds') + ': ' + diamonds + '">' + gemIc(64) + '<b>' + diamonds.toLocaleString() + '</b></button></div></header>' +
        // a página de diamantes não tem aba: abre pelo saldo no topo (aqui e em Desafios) ou quando falta saldo
        (tab === 'diamonds' ? '' : '<nav class="sp-tabs" aria-label="' + T('shop.title') + '">' + CODEX_TABS.map((t) => '<button type="button" data-tab="' + t.id + '"' + (t.id === tab ? ' class="on"' : '') + ' aria-pressed="' + (t.id === tab) + '"><img alt="" src="' + art(t.icon) + '"><span>' + T('shop.tab.' + t.id) + '</span></button>').join('') + '</nav>') +
        (!short && tab === 'items' && !mcOff().shop ? '' : '<p class="sp-help' + (short ? ' short' : '') + '">' + (short ? T('shop.short.' + (tab === 'coins' ? 'coins' : 'gems'), { n: short }) : T('shop.help.' + tab)) + '</p>') +
        '<div class="sp-list" data-tab="' + tab + '">' +
        (tab === 'items' ? (!short ? mcHero('shop', 'bau', T('shop.help.items')) : '') + kitSection() + adCoinsHTML() + list + packSection()
          : packSection() + ((tab === 'coins') ? adCoinsHTML() : '') + (webSale ? (webPay() ? LRPay.html(DIAMOND_IMG) : webPacks()) : list)) +
        (tab === 'diamonds' ? '<p class="sp-earn sp-free">' + gemIc() + '<span>' + T('shop.gems.free') + '</span></p>' + noAdsHTML()
          : tab === 'coins' ? '' : '<p class="sp-earn">' + coin(48) + T('shop.earn') + '</p>') + '</div>');
      const openBank = (to, missing) => { if (tab === to) return; if (!ret) ret = tab; tab = to; short = missing || null; render(); };
      offerAdCoins(card, () => { if (shopOpen()) render(); });
      mcBind(card, 'shop', (hero) => { card.querySelector('.sp-list').insertAdjacentHTML('beforebegin', '<p class="sp-help">' + T('shop.help.items') + '</p>'); hero.remove(); });
      card.querySelector('.sp-gems').onclick = () => { Sound.play('click'); openBank('diamonds'); };
      card.querySelector('.sp-coins').onclick = () => { Sound.play('click'); openBank('coins'); };
      card.classList.add('shop-page', 'shop-vault');
      if (webSale && webPay()) LRPay.bind(card);
      card.querySelector('.sp-list').scrollTop = keep;
      card.querySelectorAll('.sp-tabs button').forEach((b) => { b.onclick = () => { if (tab === b.dataset.tab) return; Sound.play('click'); tab = b.dataset.tab; ret = short = null; render(); }; });
      const find = (k) => offers.find((o) => o.key === k) || coinOffers.find((o) => o.key === k);
      card.querySelectorAll('.sp-buy[data-k]').forEach((b) => { b.onclick = () => {
        const o = find(b.dataset.k); if (!o) return;
        const missing = o.price - (o.gems ? save.diamonds || 0 : save.coins);
        if (missing > 0) { Sound.play('click'); openBank(o.gems ? 'diamonds' : 'coins', missing); return; }
        const from = o.pack ? rectOf(b) : null;
        if (o.gems) save.diamonds -= o.price; else save.coins -= o.price;
        if (o.pack) save.coins += o.pack.coins;
        else if (o.it) save.items[o.it.id] = (save.items[o.it.id] || 0) + 1;
        else { save.owned.push(o.sk.id); save.skins[T0.slot] = o.sk.value; applySkins(); }
        persist(); Sound.play('chest'); render(); paintWallet();
        if (o.pack) gainFx('coins', o.pack.coins, from, 80);
      }; });
      card.querySelectorAll('[data-buykit]').forEach((b) => { b.onclick = () => {
        const k = SHOP_KITS.find((x) => x.id === b.dataset.buykit); if (!k) return;
        const missing = k.price - save.coins;
        if (missing > 0) { Sound.play('click'); openBank('coins', missing); return; }
        const before = save.coins, from = rectOf(b);
        save.coins -= k.price; for (const id of k.items) save.items[id] = (save.items[id] || 0) + 1;
        persist(); Sound.play('chest'); render(); paintWallet(); kitFx(k.id, before, from);
      }; });
      card.querySelectorAll('.sp-buy[data-pack]').forEach((b) => { b.onclick = async () => {
        if (!IAP_DIAMONDS_ENABLED) return;
        const sku = b.dataset.pack; if (!IAP_DIAMONDS[sku] && !IAP_COINS[sku]) return;
        b.disabled = true; Sound.play('click');
        const ok = await iapBuy(sku);
        if (shopOpen()) render();
        if (ok) paintWallet();
      }; });
      card.querySelectorAll('[data-noads]').forEach((b) => { b.onclick = async () => { b.disabled = true; Sound.play('click'); await iapBuy(IAP_NO_ADS); if (shopOpen()) render(); }; });
      card.querySelectorAll('[data-restore]').forEach((b) => { b.onclick = async () => { b.disabled = true; Sound.play('click'); await iapRestore(); if (shopOpen()) render(); }; });
      card.querySelectorAll('.sp-use').forEach((b) => { b.onclick = () => {
        const o = find(b.dataset.k); if (!o) return;
        save.skins[T0.slot] = o.sk.value; persist(); applySkins(); Sound.play('create'); render();
      }; });
      // voltar: se veio por falta de saldo, volta pra aba onde estava
      card.querySelector('#mBack').onclick = () => { Sound.play('click'); if (ret) { tab = ret; ret = short = null; render(); return; } closeModal(); if (back) back(); };
    };
    render();
    // prévias das skins vêm no pacote extra: se a loja abriu antes dele chegar, redesenha quando chegar
    if (!EXTRA.done) extraReady().then(() => { if (shopOpen()) render(); });
  }
  // compra de combo: o saldo desce, as moedas vão do saldo ao botão e cada item salta para o contador dele
  function kitFx(id, before, from) {
    const card = $('modalCard'), li = card.querySelector('[data-kit="' + id + '"]');
    if (!li || calm()) return;
    const bal = card.querySelector('.sp-coins b'), src = rectOf(card.querySelector('.sp-coins img')), dst = rectOf(li.querySelector('[data-buykit]')) || from;
    if (bal) { const t0 = performance.now(), end = save.coins; const step = (t) => { if (!bal.isConnected) return; const p = Math.min(1, (t - t0) / 700); bal.textContent = Math.round(before + (end - before) * p).toLocaleString(); if (p < 1) requestAnimationFrame(step); }; bal.textContent = before.toLocaleString(); requestAnimationFrame(step); }
    const mid = (r) => [r.left + r.width / 2 - 16, r.top + r.height / 2 - 16];
    if (src && dst) for (let i = 0; i < 6; i++) {
      const f = document.createElement('img'); f.className = 'gain-fly coins'; f.alt = ''; f.src = COIN_IMG; gainLayer().appendChild(f);
      if (!f.animate) { f.remove(); continue; }
      const [ax, ay] = mid(src), [bx, by] = mid(dst);
      f.animate([{ transform: 'translate(' + ax + 'px,' + ay + 'px) scale(.8)', opacity: 1 }, { transform: 'translate(' + bx + 'px,' + by + 'px) scale(.45)', opacity: .2 }], { duration: 560, delay: i * 60, easing: 'cubic-bezier(.5,.05,.35,1)', fill: 'both' });
      setTimeout(() => f.remove(), 600 + i * 60);
    }
    li.querySelectorAll('figure').forEach((fig, i) => {
      const img = fig.querySelector('img'), n = fig.querySelector('small');
      if (img.animate) img.animate([{ transform: 'scale(1)' }, { transform: 'translateY(-14px) scale(1.28)', offset: .4 }, { transform: 'scale(1)' }], { duration: 620, delay: 380 + i * 140, easing: 'cubic-bezier(.34,1.35,.64,1)' });
      const plus = document.createElement('b'); plus.className = 'sp-kit-plus'; plus.textContent = '+1'; fig.appendChild(plus);
      plus.style.animationDelay = (380 + i * 140) + 'ms'; setTimeout(() => plus.remove(), 1900 + i * 140);
      if (n.animate) n.animate([{ scale: '1' }, { scale: '1.25' }, { scale: '1' }], { duration: 300, delay: 620 + i * 140 });
    });
  }
  // Etapa 1 (Moa): sem intersticial e sem banner em lugar nenhum, então a oferta "Remover anúncios" saiu da loja.
  // O produto (IAP_NO_ADS) e o registro de quem comprou (save.noAds) continuam; a restauração segue automática (iapRecover).
  // Quem já comprou só vê a confirmação.
  function noAdsHTML() {
    if (!APP || !LR.hasNoAds(save)) return '';
    return '<div class="sp-noads on"><b>✓ ' + T('noads.owned') + '</b><span>' + T('noads.rewarded') + '</span></div>';
  }
  const AD_COINS = 40, AD_COINS_PER_DAY = 3;
  const adCoinsLeft = () => AD_COINS_PER_DAY - (save.adCoins && String(save.adCoins.day) === String(drDayKey(new Date())) ? +save.adCoins.n || 0 : 0);
  const adCoinsHTML = () => (adCoinsLeft() > 0 ? '<button type="button" class="sp-adcoins" id="mAdCoins" hidden><img alt="" src="' + COIN_IMG + '"><span><b>' + T('shop.adcoins', { n: AD_COINS }) +
    '</b><small>' + T('shop.adcoins.sub', { left: adCoinsLeft() }) + '</small></span><i aria-hidden="true">▶</i></button>' : '');
  // o botão só aparece quando há anúncio carregado; no site não há anúncio, então ele nunca aparece
  function offerAdCoins(card, redraw) {
    const b = card.querySelector('#mAdCoins');
    if (!b) return;
    Ads.offerReward({
      level: 0,
      placement: 'shop_coins',
      anchor: b,
      onAvailable(show) { if (!b.isConnected) return; b.hidden = false; b.onclick = () => { Sound.play('click'); b.disabled = true; show(); }; },
      onReward() {
        if (adCoinsLeft() <= 0) return;
        const day = drDayKey(new Date()), used = AD_COINS_PER_DAY - adCoinsLeft();
        save.adCoins = { day, n: used + 1 };
        save.coins += AD_COINS;
        const from = rectOf(b);
        persist(); paintWallet(); Sound.play('chest'); redraw();
        showPraise(T('shop.adcoins.got', { n: AD_COINS }), 'info');
        gainFx('coins', AD_COINS, from, 120);
      },
      onSkip() { b.disabled = false; },
    });
  }
  const shopOpen = () => modalOpen() && $('modalCard').classList.contains('shop-page') && !$('modalCard').classList.contains('champ-page') && !$('modalCard').classList.contains('exp-page');
  const pageOpen = () => modalOpen() && $('modalCard').classList.contains('shop-page'); // loja ou campeões: voltar do Android
  // ---------- botão Voltar do Android (01/12) ----------
  // Nunca fecha o jogo nem perde a partida: tutorial e janelas fecham; partida abre a pausa; mapa volta ao menu; no menu
  // o app só vai para o segundo plano (quem decide é o ouvinte, quando recebe 'menu'). Devolve o que fez, para o teste.
  const BACK_CLOSERS = ['mBack', 'mDrX', 'mWelcomeX', 'rgBack', 'mResume', 'mFbBack', 'mEnBack', 'mFbnLater', 'mAcSkip', 'mUpdLater', 'mDrClose', 'mPrizeOk', 'mMap'];
  function androidBack() {
    if (document.hidden || document.getElementById('loading')) return 'ignorado';
    if (ticketOpen()) { const b = document.querySelector('.tk-btn'); if (b && !b.disabled) b.click(); return 'ticket'; }
    if (tutState.open) { closeTutorial(false); return 'tutorial'; }
    if (modalOpen()) {
      if (window.LRTemple && LRTemple.handleBack()) return 'templo';
      const card = $('modalCard');
      if (card.classList.contains('upd-whatsnew')) {
        const g = card.querySelector('#mUpdGo');
        if (g && !g.disabled && !g.hidden && g.offsetParent !== null) { g.click(); return 'mUpdGo'; }
      }
      for (const id of BACK_CLOSERS) {
        const b = card.querySelector('#' + id);
        if (b && !b.disabled && !b.hidden && b.offsetParent !== null) { b.click(); return id; }
      }
      return 'janela';
    }
    if (scene === 'play') { openPause(); return 'pausa'; }
    if (scene === 'map') { const b = $('btnMapBack'); if (b) b.click(); return 'mapa'; }
    return scene === 'menu' ? 'menu' : 'ignorado';
  }
  window.__lrBack = androidBack; // teste no navegador/emulador: o mesmo caminho do botão
  // loja antiga em lista (reserva se a arte do Códice não carregar)
  function openShopList(back) {
    Sound.play('click');
    const render = () => {
      const card = openModal(
        '<div class="eyebrow">' + T('shop.eyebrow') + '</div>' +
        '<h2 class="metal">' + T('shop.title') + '</h2><div class="orn"><i></i></div>' +
        '<div class="wallet"><img class="coin" alt="" src="' + COIN_IMG + '"><b>' + save.coins.toLocaleString() + '</b></div>' +
        '<div class="shop-list">' + SHOP.map((it) =>
          '<div class="shop-item"><img alt="" src="' + itemImg(it, 96) + '"><div><b>' + T('item.' + it.id) + '</b><span>' + T('item.' + it.id + '.d') + '</span><small>' + T('shop.have', { n: save.items[it.id] }) + '</small></div>' +
          '<button class="btn small buy" type="button" data-id="' + it.id + '"' + (save.coins < it.price ? ' disabled' : '') + '><img class="coin" alt="" src="' + COIN_IMG + '">' + it.price + '</button></div>').join('') + '</div>' +
        '<p class="shop-note">' + T('shop.note') + '</p>' +
        '<div class="btns"><button class="btn dark small" id="mBack" type="button">' + T('close') + '</button></div>');
      card.querySelectorAll('.buy').forEach((b) => { b.onclick = () => {
        const it = SHOP.find((x) => x.id === b.dataset.id);
        if (!it || save.coins < it.price) return;
        save.coins -= it.price; save.items[it.id]++; persist();
        Sound.play('chest'); render(); paintWallet();
      }; });
      card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); if (back) back(); };
    };
    render();
  }
  function paintWallet() {
    if ($('v3CoinsN')) { $('v3CoinsN').textContent = save.coins.toLocaleString(); $('v3GemsN').textContent = (save.diamonds || 0).toLocaleString(); }
    const el = $('mapCoins');
    if (el) el.textContent = save.coins.toLocaleString();
    $('mapShopName').textContent = T('shop.title');
    $('btnShop').setAttribute('aria-label', T('map.shop.label', { n: save.coins.toLocaleString() }));
  }

  // martelo: o próximo toque quebra a joia escolhida (não gasta movimento)
  let hammerMode = false, hammerFx = null;
  // desenha a marretada: 0..0.32s ergue e desce girando até a joia, depois fica 0.25s no impacto e some
  function drawHammerFx() {
    if (!hammerFx) return;
    const q = now - hammerFx.t0, im = nodeImgObj('hhamon') || nodeImgObj('hham');
    if (q > 0.6 || !im) { if (q > 0.6) hammerFx = null; return; }
    const down = Math.min(1, q / 0.32), e = down * down * down;
    const ang = -1.1 + e * 1.5; // ergue pra trás e bate pra frente
    const w = cs * 1.7, h = w * im.naturalHeight / im.naturalWidth;
    const px = cellX(hammerFx.x) + cs * 0.55, py = cellY(hammerFx.y) + cs * 0.6; // pivô = mão no cabo
    ctx.save(); ctx.globalAlpha = q < 0.32 ? 1 : Math.max(0, 1 - (q - 0.32) / 0.28);
    ctx.translate(px, py); ctx.rotate(ang);
    ctx.drawImage(im, -w * 0.78, -h * 0.92, w, h); // cabeça do martelo em cima à esquerda da imagem
    ctx.restore();
  }
  function updateHammerBtn() {
    const b = $('btnHammer'); if (!b) return;
    // Etapa 1 (C): o martelo mora na barra de reforços e aparece mesmo sem unidades (apagado); antes da fase 3, com cadeado
    b.hidden = scene !== 'play' || (level && (level.weekly || level.hard || level.run || level.rescue));
    b.classList.toggle('on', hammerMode);
    const n = save.items.hammer || 0, hc = $('hammerCount');
    b.classList.toggle('empty', !n);
    paintBoostBar();
    if (b.classList.contains('painted')) {
      $('hammerIc').src = ART.nodeImg(hammerMode ? 'hhamon' : 'hham');
      hc.innerHTML = digitsHTML(n); hc.classList.add('digits');
    } else hc.textContent = '×' + n;
  }
  $('btnHammer').onclick = () => useBoostSlot('hammer');
  // ---------- Etapa 1 (C): barra de reforços dentro da fase ----------
  // Ordem fixa: +3 movimentos, flecha, martelo (no meio), selo, orbe. Item que ainda não liberou aparece cinza com cadeado;
  // tocar mostra "Libera na fase X". Quem já tem unidades (comprou na loja) pode usar antes da fase, menos o martelo:
  // ele é o 1º a liberar (fase 3) e os martelos guardados antes disso (presente de lançamento, ticket, loja) só aparecem nessa hora.
  const BOOST_AT = { hammer: 3, moves: 5, dyn: 8, seal: 12, orb: 16 };
  const BAR_ORDER = ['moves', 'dyn', 'hammer', 'seal', 'orb'];
  const boostReached = (k) => (save.unlocked || 1) >= BOOST_AT[k];
  // saves antigos: quem já tinha passado da fase de um item não recebe o aviso de "reforço novo" dele (marca uma vez só)
  function boostGifts() {
    if (!save.boostGift) {
      save.boostGift = {};
      const veteran = (save.unlocked || 1) > 1 || (save.wins || 0) > 0;
      // martelo: quem já passou da fase 3 continua com ele liberado, sem popup retroativo
      for (const k in BOOST_AT) if (veteran && (k === 'hammer' ? (save.unlocked || 1) > BOOST_AT.hammer : boostReached(k))) save.boostGift[k] = 1;
      persist();
    }
    return save.boostGift;
  }
  const boostGiftDue = (k) => boostReached(k) && !boostGifts()[k];
  const boostOpen = (k) => (k !== 'hammer' && (save.items[k] || 0) > 0) || (boostReached(k) && !boostGiftDue(k));
  const boostBarOff = () => scene !== 'play' || !level || !state || !!(level.weekly || level.hard || level.run || level.rescue || level.puzzle || (level.hook && f1UmaOn())) || document.documentElement.classList.contains('f1-ativa');
  function boostBar() {
    let bar = $('boostBar'); if (bar) return bar;
    bar = document.createElement('div'); bar.id = 'boostBar'; bar.hidden = true;
    for (const k of BAR_ORDER) {
      if (k === 'hammer') { const hb = $('btnHammer'); hb.dataset.k = k; hb.insertAdjacentHTML('beforeend', '<img class="bb-lock" alt="" src="assets/ui-lr/cadeado.webp" hidden>'); bar.appendChild(hb); continue; }
      const it = SHOP.find((x) => x.id === k);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tool-btn bb-slot'; b.dataset.k = k;
      b.innerHTML = '<img class="bb-ic" alt="" src="' + itemImg(it, 80) + '"><b class="bb-n"></b><img class="bb-lock" alt="" src="assets/ui-lr/cadeado.webp" hidden>';
      b.onclick = () => useBoostSlot(k);
      bar.appendChild(b);
    }
    document.body.appendChild(bar);
    return bar;
  }
  function paintBoostBar() {
    const bar = boostBar(), off = boostBarOff();
    bar.hidden = off;
    if (off) return;
    if (ART.nodeImg('hbtn') && !bar.classList.contains('painted')) {
      bar.classList.add('painted');
      bar.style.setProperty('--h-btn', 'url(' + ART.nodeImg('hbtn') + ')');
      bar.style.setProperty('--h-badge', 'url(' + ART.nodeImg('hbadge') + ')');
      bar.querySelectorAll('.bb-slot').forEach((b) => b.classList.add('painted'));
    }
    bar.querySelectorAll('.bb-slot').forEach((b) => {
      const k = b.dataset.k, open = boostOpen(k) && !giftFlying.has(k), n = save.items[k] || 0, nEl = b.querySelector('.bb-n');
      b.classList.toggle('locked', !open); b.classList.toggle('empty', open && !n);
      b.querySelector('.bb-lock').hidden = open; nEl.hidden = !open;
      b.setAttribute('aria-label', T('item.' + k) + (open ? ' ×' + n : '. ' + T('boost.at', { n: BOOST_AT[k] })));
      if (open && nEl.dataset.n !== String(n)) { nEl.dataset.n = n; if (b.classList.contains('painted') && ART.nodeImg('s0')) { nEl.innerHTML = digitsHTML(n); nEl.classList.add('digits'); } else nEl.textContent = '×' + n; }
    });
    const hb = $('btnHammer'), hOpen = boostOpen('hammer') && !giftFlying.has('hammer');
    hb.classList.toggle('locked', !hOpen);
    if (!hOpen) hb.classList.remove('empty');
    hb.querySelector('.bb-lock').hidden = hOpen; $('hammerCount').hidden = !hOpen;
    hb.setAttribute('aria-label', T('item.hammer') + (hOpen ? ' ×' + (save.items.hammer || 0) : '. ' + T('boost.at', { n: BOOST_AT.hammer })));
  }
  function useBoostSlot(k) {
    if (scene !== 'play' || !state || boostBarOff()) return;
    if (!boostOpen(k)) { Sound.play('click'); showPraise(T('boost.at', { n: BOOST_AT[k] }), 'info'); return; }
    if (!(save.items[k] > 0)) { Sound.play('click'); showPraise(T('boost.none'), 'info'); return; }
    if (busy || LR.isWon(state) || state.moves <= 0) return;
    Sound.play('click');
    if (k === 'hammer') { hammerMode = !hammerMode; updateHammerBtn(); return; }
    hammerMode = false;
    save.items[k]--; runStats.items = true; persist();
    if (k === 'moves') state.moves += 3;
    else {
      const had = new Set();
      for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) { const p = state.grid[y][x]; if (p && p.special) had.add(p); }
      applyBoosts({ [k]: 1 });
      for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) { const p = state.grid[y][x]; if (p && p.special && !had.has(p)) ring(x, y, 'rgba(255,215,110,0.95)', 1.3); }
    }
    Sound.play('create');
    renderHUD();
  }
  // ---------- Etapa 1 (B): "Novo reforço desbloqueado!" ----------
  // Na 1ª fase em que o item libera: raios girando, painel de ouro com o item grande, nome e x3. Tocar resgata
  // 3 unidades grátis, que voam até o espaço do item na barra (o espaço só destrava quando elas chegam).
  const BOOST_GIFT = 3, giftFlying = new Set();
  const boostGiftNext = () => (boostBarOff() ? null : BAR_ORDER.find((k) => boostGiftDue(k)) || null);
  function showBoostGift(done) {
    const k = boostGiftNext();
    if (!k) { if (done) done(); return; }
    const it = SHOP.find((x) => x.id === k), wasBusy = busy;
    busy = true;
    const ovl = document.createElement('div');
    ovl.className = 'bg-ovl'; ovl.setAttribute('role', 'dialog'); ovl.setAttribute('aria-modal', 'true'); ovl.setAttribute('aria-label', T('boost.new'));
    ovl.innerHTML = '<h2 class="bg-title">' + T('boost.new') + '</h2>' +
      '<div class="bg-stage"><img class="bg-rays" alt="" src="assets/ui-lr/reforco/popup-raios-1024.webp"><img class="bg-panel" alt="" src="assets/ui-lr/reforco/popup-painel-ouro.webp">' +
      '<img class="bg-item" alt="" src="' + itemImg(it, 128) + '"><b class="bg-x">x' + BOOST_GIFT + '</b></div>' +
      '<p class="bg-name">' + T('item.' + k) + '</p>' +
      '<button type="button" class="btn bg-claim">' + T('boost.claim') + '</button>';
    document.body.appendChild(ovl);
    Sound.play('chest');
    setTimeout(() => { const b = ovl.querySelector('.bg-claim'); if (b) b.focus({ preventScroll: true }); }, 60);
    let claimed = false;
    ovl.onclick = () => {
      if (claimed) return; claimed = true;
      Sound.play('click');
      // grava já (não perde o prêmio se o app fechar no meio do voo); o espaço continua travado até os itens chegarem
      giftFlying.add(k);
      save.items[k] = (save.items[k] || 0) + BOOST_GIFT; boostGifts()[k] = 1; persist();
      track('boost_unlock', { item: k, level: Number.isInteger(level && level.id) ? level.id : 0 });
      const src = rectOf(ovl.querySelector('.bg-item'));
      const finish = () => {
        giftFlying.delete(k); if (k === 'hammer') updateHammerBtn(); else paintBoostBar(); // martelo: o contador mora no próprio botão
        const slot = boostSlotEl(k);
        if (slot && slot.animate && !calm()) slot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.34,1.5,.64,1)' });
        Sound.play('star');
        busy = wasBusy;
        if (boostGiftNext()) setTimeout(() => showBoostGift(done), 350); else if (done) done();
      };
      if (ovl.animate && !calm()) ovl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => ovl.remove();
      else ovl.remove();
      flyToSlot(k, itemImg(it, 80), src, BOOST_GIFT, finish);
    };
  }
  const boostSlotEl = (k) => (k === 'hammer' ? $('btnHammer') : document.querySelector('#boostBar [data-k="' + k + '"]'));
  // n cópias do ícone saem do item grande e pousam no espaço da barra, uma atrás da outra
  function flyToSlot(k, img, src, n, done) {
    const dst = rectOf(boostSlotEl(k));
    if (!src || !dst || calm()) { done(); return; }
    const sx = src.left + src.width / 2, sy = src.top + src.height / 2, tx = dst.left + dst.width / 2, ty = dst.top + dst.height / 2;
    let left = n;
    const land = () => { if (--left === 0) done(); };
    for (let i = 0; i < n; i++) {
      const f = document.createElement('img'); f.className = 'bg-fly'; f.alt = ''; f.src = img;
      document.body.appendChild(f);
      const at = (x, y, s) => 'translate(' + (x - 28).toFixed(1) + 'px,' + (y - 28).toFixed(1) + 'px) scale(' + s + ')';
      const mx = (sx + tx) / 2 + (i - 1) * 60, my = Math.min(sy, ty) - 40 + i * 20;
      let ended = false;
      const end = () => { if (ended) return; ended = true; f.remove(); land(); };
      if (!f.animate) { end(); continue; }
      f.animate([{ transform: at(sx, sy, 1.5), opacity: 1 }, { transform: at(mx, my, 1.15), opacity: 1, offset: 0.4 }, { transform: at(tx, ty, 0.7), opacity: 1 }],
        { duration: 820, delay: i * 140, easing: 'cubic-bezier(.5,.05,.35,1)', fill: 'both' }).onfinish = end;
      setTimeout(end, 1300 + i * 140);
    }
  }
  async function useHammer(c) {
    hammerMode = false; save.items.hammer--; runStats.items = true; persist(); updateHammerBtn();
    busy = true; praiseLevel = 0;
    // marretada: o martelo aceso ergue, desce na joia e racha (o golpe acontece no impacto)
    hammerFx = { x: c[0], y: c[1], t0: now };
    await wait(0.32);
    Sound.play('rock'); Sound.play('glass', 2); addShake(0.6); buzz([50]);
    ring(c[0], c[1], 'rgba(255,215,110,0.95)', 1.5); dust(c[0], c[1]);
    await play(LR.resolve(state, { hits: [{ x: c[0], y: c[1], src: 'blast' }] }));
    await afterMove();
  }

  // 23/11: sem folha de compartilhar (WebView do app sem plugin Share) o texto é copiado; o botão avisa por 2 s em vez de ficar mudo
  function shareDone(btn, r) {
    if (r !== 'copied' || !btn) return;
    const label = btn.textContent; btn.textContent = T('daily.copied');
    setTimeout(() => { btn.textContent = label; }, 2000);
  }

  // ---------- Recorde semanal ----------
  // Um tabuleiro e uma semente por semana, sempre 20 jogadas. Itens, martelo, anúncio de +5 e Trilha ficam fora;
  // skins continuam porque são apenas visuais. O backend usa o mesmo week id e mantém só o melhor placar de cada jogador.
  const weeklyCache = {};
  let weeklyReplay = [];
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function weeklySeed(key) {
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function weeklyLevel() {
    const week = Records.week();
    if (weeklyCache.week === week) return weeklyCache.L;
    const L = {
      id: 'weekly', weekly: true, noSquare: true, week, seed: weeklySeed('lost-relics:' + week), moves: 20, colors: 6, // noSquare: servidor ainda usa o motor antigo
      goals: [{ type: 'score', target: 999999999 }], layout: Array(8).fill('........'), stars: [8000, 16000, 24000],
    };
    weeklyCache.week = week; weeklyCache.L = L;
    return L;
  }
  const weeklyDate = (key) => { const p = key.split('-'); return p[2] + '/' + p[1]; };
  // ---------- ranking (24/11): medalhas nos 3 primeiros, tag VOCÊ, liga embaixo do nome e linhas que entram em sequência ----------
  const isMeRow = (r, me) => !!(r.me || String(r.name || '').toLocaleLowerCase() === me);
  function rankRowHTML(i, r, me, val, sub) {
    const mine = isMeRow(r, me);
    return '<div class="rk-row' + (i < 3 ? ' top t' + (i + 1) : '') + (mine ? ' me' : '') + (sub ? ' has-sub' : '') + '" style="--i:' + Math.min(i, 9) + '"><i class="rk-pos">' + (i + 1) + '</i>' +
      '<span class="rk-name"><b>' + esc(r.name) + '</b>' + (mine ? '<em class="rk-you">' + T('rank.you') + '</em>' : '') + '</span>' + (sub || '') + '<strong class="rk-val">' + val + '</strong></div>';
  }
  // mostra os 20 primeiros; se o jogador estiver mais abaixo, a linha dele aparece no fim, depois de um separador
  function rankBoardHTML(rows, valOf, subOf) {
    const me = Records.getName().toLocaleLowerCase(), cap = 20;
    let html = rows.slice(0, cap).map((r, i) => rankRowHTML(i, r, me, valOf(r), subOf && subOf(r))).join('');
    const mi = rows.findIndex((r, i) => i >= cap && isMeRow(r, me));
    if (mi >= 0) html += '<div class="rk-gap" aria-hidden="true"></div>' + rankRowHTML(mi, rows[mi], me, valOf(rows[mi]), subOf && subOf(rows[mi]));
    return '<div class="weekly-board rk-board">' + html + '</div>';
  }
  // ranking só com jogadores reais: lista vazia ganha um estado simples; lista curta, um convite
  const SHORT_BOARD = 5;
  const rankEmptyHTML = (key) => '<div class="rk-empty"><img alt="" src="assets/ui-lr/medalha-pedra.webp"><p>' + T(key) + '</p></div>';
  const rankOpenHTML = (n) => (n < SHORT_BOARD ? '<p class="rk-open">' + T('rank.open') + '</p>' : '');
  function weeklyRowsHTML(rows, emptyKey) {
    if (!rows || !rows.length) return rankEmptyHTML(emptyKey || 'weekly.empty');
    return rankBoardHTML(rows, (r) => nf(r.score)) + rankOpenHTML(rows.length);
  }
  function loadWeeklyRows(card, promise) {
    const box = card.querySelector('.weekly-list');
    const paint = (rows) => { if (box && box.isConnected) box.innerHTML = weeklyRowsHTML(rows); };
    promise.then(paint).catch(() => paint([]));
  }
  // ao abrir ou entrar na conta: usa a entrada desta conta no ranking e envia o ícone escolhido que ainda não subiu
  async function syncRanking() {
    try {
      if (cloud) { await cloudPush(true); await Records.identity(); }
      await Records.syncAvatar(save.avatar);
      if (Records.syncPf) await Records.syncPf(PF_AVS.includes(+pfData().av) ? +pfData().av : 7);
    } catch (e) {}
  }
  // fase Difícil: duas abas, Semanal (reseta toda segunda) e Total (recordista de todos os tempos)
  function loadLevelBoards(card, id, weeklyPromise, week) {
    const box = card.querySelector('.weekly-list');
    if (!box) return;
    const rows = { week: null, all: null };
    const shownWeek = week || Records.week();
    let tab = 'week';
    const fmt = (n) => (+n || 0).toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US');
    // abas montadas uma vez só: o brilho (pill) desliza até a aba ativa só com CSS (idea: transitions.dev "Tabs sliding"),
    // e só a lista troca. Assim a chegada do ranking Total não refaz a animação da lista Semanal.
    box.innerHTML = '<div class="rank-tabs" data-on="week" role="tablist"><span class="rk-pill" aria-hidden="true"></span>' +
      '<button type="button" role="tab" data-tab="week" class="on" aria-selected="true">' + T('records.tabWeek') + '</button>' +
      '<button type="button" role="tab" data-tab="all" aria-selected="false">' + T('records.tabAll') + '</button></div><p class="rk-prize" hidden></p><div class="rk-body"></div>';
    const tabsEl = box.querySelector('.rank-tabs'), body = box.querySelector('.rk-body');
    let shown = '';
    const render = () => {
      if (!box.isConnected) return;
      const r = rows[tab], key = tab + ':' + (r ? r.length : 'x');
      tabsEl.dataset.on = tab;
      tabsEl.querySelectorAll('button').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      if (key === shown) return;
      shown = key;
      // 24/11: a linha "Recordista da fase" saiu; o 1º lugar agora já é a linha dourada com medalha, no topo da lista
      const holder = '';
      paintPrizeRule(box.querySelector('.rk-prize'), tab === 'week' && !!(r && r.prize) && shownWeek === Records.week(), shownWeek);
      body.scrollTop = 0;
      body.innerHTML = r ? holder + weeklyRowsHTML(r, tab === 'all' ? 'records.allEmpty' : 'weekly.empty') : '<div class="weekly-status">' + SPIN + T('weekly.loading') + '</div>';
    };
    tabsEl.querySelectorAll('button').forEach((b) => { b.onclick = () => { if (tab === b.dataset.tab) return; Sound.play('click'); tab = b.dataset.tab; render(); }; });
    render();
    // o total só é buscado depois do semanal, para já incluir o placar que acabou de ser enviado
    // sem nome válido o envio é recusado: ainda assim busca a lista no servidor
    weeklyPromise.catch(() => Records.listLevel(id, shownWeek)).catch(() => []).then((r) => { rows.week = r || []; render(); return Records.listLevelAll(id); })
      .catch(() => []).then((r) => { rows.all = r || []; render(); });
  }
  // ---------- prêmio semanal: regra junto do ranking e aviso quando os diamantes chegam ----------
  function paintPrizeRule(el, on, week) {
    if (!el) return;
    el.hidden = !(on && CLOUD_ON);
    if (el.hidden) return;
    el.textContent = prizeText(week);
  }
  // a semana fecha na segunda 00:00 UTC; o texto mostra no horário do aparelho (domingo 21:00 em Brasília)
  function prizeText(week) {
    const close = new Date(Date.parse(week + 'T00:00:00Z') + 7 * 86400000);
    const when = close.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : I18N.lang, { weekday: 'long', hour: '2-digit', minute: '2-digit' });
    return T('prize.rule', { when }) + (cloud ? '' : ' ' + T('prize.login'));
  }
  // ---------- popups da abertura (30/11): 1º boas-vindas + inauguração, 2º missões, um de cada vez ----------
  // Ordem na entrada: inauguração → missões → Recompensa Diária (se não resgatada) → prêmio da semana → aviso de atualização.
  // A fila espera o jogador vencer a primeira fase e voltar ao menu.
  // 01/12 (Moa): inauguração e missões 1 vez por dia (dia do aparelho). Contam como vistas quando aparecem: se o jogo
  // fechar antes de uma delas, ela ainda aparece no mesmo dia.
  // welcomeHold segura os outros popups enquanto a fila está aberta.
  let welcomeHold = false;
  const localDay = () => { const d = new Date(), two = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
  const POP_KEY = 'lr.popHide';
  const popMap = () => { try { return JSON.parse(lsGet(POP_KEY)) || {}; } catch (e) { return {}; } };
  const popHidden = (id) => popMap()[id] === localDay();
  const popHide = (id) => { const m = popMap(); m[id] = localDay(); lsSet(POP_KEY, JSON.stringify(m)); };
  const isNewPlayer = () => (save.unlocked || 1) <= 1 && !(save.stars || {})[1];
  const festaDue = () => LR.welcomeDue(save, localDay()) || (localDay() <= LR.WELCOME.until && !popHidden('festa'));
  const missionsPopDue = () => !!window.LRMissions && !isNewPlayer() && !popHidden('missoes') && LRMissions.list(save, missionDay(), Records.week()).some((m) => !m.claimed);
  const popFree = () => scene === 'menu' && !$('screen-menu').hidden && !modalOpen();
  const popX = '<button type="button" class="w-x" id="mWelcomeX" aria-label="{x}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.6 3 10 8.4 15.4 3 17 4.6 11.6 10 17 15.4 15.4 17 10 11.6 4.6 17 3 15.4 8.4 10 3 4.6z"/></svg></button>';
  const popBanner = (art, ribbon) => '<div class="pop-banner pop-' + art + '"><img alt="" src="assets/ui-lr/pop-' + art + '.webp">' + (ribbon ? '<span class="pop-ribbon">' + ribbon + '</span>' : '') + '</div>';
  const popNoHide = () => '<label class="pop-nohide"><input type="checkbox" id="mPopHide"><span>' + T('pop.nohide') + '</span></label>';
  function popOpen(cls, html) {
    const card = openModal(popX.replace('{x}', T('close')) + html);
    card.classList.add('welcome-card', 'lr-pop', cls);
    return card;
  }
  // marcar "não mostrar de novo hoje" guarda a escolha e fecha, como no Mesa
  function popBindHide(card, id, close) {
    const c = card.querySelector('#mPopHide');
    if (c) c.onchange = () => { if (c.checked) { popHide(id); Sound.play('click'); close(); } };
  }
  let welcomeSync;
  async function maybeWelcome() {
    // quem ainda não recebeu o presente e entra com Google: primeiro vê o que a nuvem sabe
    if (LR.welcomeDue(save, localDay())) await Promise.race([Promise.resolve(welcomeSync).catch(() => {}), new Promise((ok) => setTimeout(ok, 5000))]);
    let tries = 0;
    const tryShow = () => {
      if (!festaDue() && !missionsPopDue()) return popQueueEnd();
      if (popFree()) return festaDue() ? openWelcome() : openMissionsPop();
      if (++tries < 40) setTimeout(tryShow, 700); else welcomeHold = false; // está jogando: fica para a próxima abertura
    };
    setTimeout(tryShow, 500);
  }
  function popQueueEnd() {
    welcomeHold = false;
    if (scene === 'menu' && !$('screen-menu').hidden) menuNotices();
    else queueTicket();
  }
  function openWelcome() {
    if (!festaDue()) return popQueueEnd();
    welcomeHold = true;
    popHide('festa'); // vista hoje
    const gift = LR.claimWelcome(save, Date.now()); // o presente continua o mesmo: uma vez só
    const novo = isNewPlayer();
    if (gift) { keepSave(); cloudPush(true); paintWallet(); }
    track('welcome', { result: 'shown' });
    const hammer = SHOP.find((x) => x.id === 'hammer');
    const card = popOpen('pop-inaug',
      popBanner('festa', T('pop.ribbon')) +
      '<h2 class="metal">' + T('welcome.title') + '</h2>' +
      '<p class="pop-say">' + T('pop.say') + '</p>' +
      (gift ? '<div class="w-gift"><small>' + T('welcome.gift') + '</small><div><span><img alt="" src="' + COIN_IMG + '"><b>+' + LR.WELCOME.coins + '</b><i>' + T('shop.coins') + '</i></span>' +
        '<span><img alt="" src="' + itemImg(hammer, 64) + '"><b>+' + LR.WELCOME.hammer + '</b><i>' + T('welcome.hammers') + '</i></span></div></div>' +
        '<p class="mc-w-fb">' + T('welcome.feedback') + '</p>' : '') +
      '<div class="btns"><button class="btn mc-cta" id="mWelcomeTut" type="button">' + T(novo ? 'welcome.play' : 'pop.next') + '</button>' +
      '<button class="btn dark small" id="mWelcomePlay" type="button">' + T(novo ? 'welcome.tutorial' : 'welcome.play') + '</button></div>');
    // o presente voa para o saldo quando a janela fecha
    const leave = (how) => {
      const from = gift ? rectOf(card.querySelector('.w-gift span img')) : null;
      track('welcome', { result: how }); closeModal(); paintMenu();
      if (gift) gainFx('coins', LR.WELCOME.coins, from, 120);
    };
    const next = (how) => {
      leave(how);
      if (!missionsPopDue()) return popQueueEnd();
      setTimeout(() => { if (popFree()) openMissionsPop(); else welcomeHold = false; }, gift ? 1700 : 330);
    };
    card.querySelector('#mWelcomeX').onclick = () => { Sound.play('click'); next('close'); };
    const jogar = () => { leave('play'); welcomeHold = false; $('btnPlay').click(); };
    const guia = () => { leave('tutorial'); welcomeHold = false; openTutorial(0, false, true); };
    card.querySelector('#mWelcomeTut').onclick = () => {
      Sound.init(); Sound.play('click');
      if (!novo) return next('next');
      jogar();
    };
    card.querySelector('#mWelcomePlay').onclick = () => { Sound.init(); if (novo) { Sound.play('click'); return guia(); } jogar(); };
  }
  function openMissionsPop() {
    if (!missionsPopDue()) return popQueueEnd();
    welcomeHold = true;
    popHide('missoes'); // visto hoje
    const list = LRMissions.list(save, missionDay(), Records.week()), ready = list.some((m) => m.ready);
    const card = popOpen('pop-ms',
      popBanner('missoes') +
      '<h2 class="metal">' + T('pop.ms.title') + '</h2>' +
      '<p class="pop-say">' + T(ready ? 'pop.ms.ready' : 'pop.ms.say') + '</p>' +
      '<ul class="pop-mslist">' + list.map((m) => '<li class="' + (m.ready ? 'ready' : m.claimed ? 'done' : '') + '"><span>' + T('ms.' + m.id) + '</span><em>' + (m.claimed ? '✓' : m.n + '/' + m.goal) + '</em><b>' + missionPrize(m.reward) + '</b></li>').join('') + '</ul>' +
      '<div class="btns"><button class="btn mc-cta" id="mWelcomeTut" type="button">' + T(ready ? 'pop.ms.claim' : 'pop.ms.go') + '</button>' +
      '<button class="btn dark small" id="mWelcomePlay" type="button">' + T('rec.later') + '</button></div>');
    const close = () => { closeModal(); paintMenu(); popQueueEnd(); };
    card.querySelector('#mWelcomeX').onclick = () => { Sound.play('click'); close(); };
    card.querySelector('#mWelcomePlay').onclick = () => { Sound.play('click'); close(); };
    card.querySelector('#mWelcomeTut').onclick = () => {
      Sound.init(); Sound.play('click'); closeModal(); welcomeHold = false;
      chalTab = 'missions'; openChallenges();
    };
  }
  // quem pulou o tutorial recebe um único lembrete de onde deixar recado, depois de umas 3 partidas e fora da fase
  function openFeedbackNudge(after) {
    const card = openModal('<h2 class="metal">' + T('fbn.title') + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + T('fbn.msg') + '</p>' +
      '<div class="btns"><button class="btn" id="mFbnGo" type="button">' + T('fbn.go') + '</button>' +
      '<button class="btn dark small" id="mFbnLater" type="button">' + T('fbn.later') + '</button></div>');
    card.classList.add('energy-card', 'fbn-card');
    card.querySelector('#mFbnGo').onclick = () => { Sound.play('click'); closeModal(); openFeedback(after, { auto: true }); };
    card.querySelector('#mFbnLater').onclick = () => { Sound.play('click'); closeModal(); after(); };
  }
  let prizeTimer = null;
  // só no menu e sem outra janela aberta; só vira "visto" quando o jogador toca no botão
  function queuePrizeNotice() {
    clearTimeout(prizeTimer);
    if (welcomeHold) return; // não empilha com as boas-vindas
    if (!LR.prizePending(save).diamonds) return;
    prizeTimer = setTimeout(() => {
      if (scene !== 'menu' || $('screen-menu').hidden) return;
      if (modalOpen() || ticketOpen()) return queuePrizeNotice();
      showPrizeNotice();
    }, 900);
  }
  function showPrizeNotice() {
    const p = LR.prizePending(save);
    if (!p.diamonds) return;
    const one = p.diamonds === 1;
    const card = openModal('<h2 class="metal">' + T('prize.title') + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + T(one ? 'prize.msg.one' : 'prize.msg', { n: p.diamonds }) + '</p>' +
      '<p class="prize-got">' + T(one ? 'prize.got.one' : 'prize.got', { n: p.diamonds }) + '</p>' +
      '<div class="btns"><button class="btn" id="mPrizeOk" type="button">' + T('prize.ok') + '</button></div>');
    card.classList.add('energy-card', 'prize-card');
    card.querySelector('#mPrizeOk').onclick = () => { Sound.play('click'); save.prizeSeen = p.week; persist(); const from = rectOf(card.querySelector('.prize-got')); closeModal(); gainFx('diamonds', p.diamonds, from, 120); };
  }
  function askWeeklyName(back, next) {
    const card = openModal(
      '<div class="eyebrow">' + T('weekly.btn') + '</div><h2 class="metal">' + T('weekly.name') + '</h2><div class="orn"><i></i></div>' +
      '<input id="weeklyName" class="weekly-name" maxlength="18" autocomplete="nickname" placeholder="' + T('weekly.placeholder') + '" value="' + esc(Records.getName()) + '">' +
      '<p class="weekly-rules">' + T('weekly.rules') + ' ' + T('name.once') + '</p><div class="btns"><button class="btn" id="mSaveName" type="button">' + T('weekly.play') + '</button>' +
      '<button class="btn dark small" id="mBack" type="button">' + T('menu.back') + '</button></div>');
    const input = card.querySelector('#weeklyName');
    const say = (msg) => {
      let err = card.querySelector('.name-error');
      if (!err) { err = document.createElement('p'); err.className = 'name-error'; err.setAttribute('role', 'status'); input.after(err); }
      err.textContent = msg;
    };
    const nameDate = (ts) => new Date(ts).toLocaleDateString(I18N.lang === 'pt' ? 'pt-BR' : I18N.lang);
    // quem decide é o servidor; aqui só mostra quando o nome poderá ser trocado
    const info = Records.nameInfo();
    if (info.locked) { input.value = info.name; input.readOnly = true; say(T('name.locked', { d: nameDate(info.nextChangeAt) })); }
    let sending = false;
    const go = async () => {
      if (sending) return;
      const done = () => { Sound.play('click'); closeModal(); if (next) next(); else wipe(() => startLevel('weekly')); };
      if (input.readOnly) return done();
      // mesma regra do servidor: senão o jogador acha que está no ranking e o envio é recusado
      if (!Records.validName(input.value)) { say(T('rank.nameRule')); input.focus(); return; }
      sending = true; card.querySelector('#mSaveName').disabled = true;
      const r = await Records.rename(input.value);
      sending = false;
      if (!card.isConnected || !input.isConnected) return;
      card.querySelector('#mSaveName').disabled = false;
      if (r.ok) return done();
      if (r.error === 'name_locked') { input.value = r.name || Records.getName(); input.readOnly = true; say(T('name.locked', { d: nameDate(r.nextChangeAt) })); }
      else { say(T(r.error === 'name_taken' ? 'name.taken' : r.error === 'invalid_name' ? 'rank.nameRule' : 'name.offline')); input.focus(); }
    };
    card.querySelector('#mSaveName').onclick = go;
    input.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); if (back) back(); };
    setTimeout(() => input.focus(), 50);
  }
  // Legacy weekly challenge is preserved for data/API compatibility, but is no longer linked from the menu.
  function openLegacyWeeklyHub() {
    if (!Records.getName()) return askWeeklyName(openMenu);
    const L = weeklyLevel(), local = !Records.online;
    const card = openModal(
      '<div class="eyebrow">' + T('weekly.week', { d: weeklyDate(L.week) }) + '</div><h2 class="metal">' + T('weekly.title') + '</h2><div class="orn"><i></i></div>' +
      '<p class="weekly-rules">' + T('weekly.rules') + '</p><div class="weekly-list"><div class="weekly-status">' + SPIN + T('weekly.loading') + '</div></div>' +
      '<div class="weekly-status">' + T(local ? 'weekly.local' : 'weekly.online') + '</div>' +
      '<div class="btns"><button class="btn" id="mWeeklyPlay" type="button">' + T('weekly.play') + '</button>' +
      '<button class="btn dark small" id="mWeeklyName" type="button">' + T('weekly.change') + '</button>' +
      '<button class="btn dark small" id="mBack" type="button">' + T('menu.back') + '</button></div>');
    loadWeeklyRows(card, Records.list(L.week));
    card.querySelector('#mWeeklyPlay').onclick = () => { Sound.play('click'); closeModal(); wipe(() => startLevel('weekly')); };
    card.querySelector('#mWeeklyName').onclick = () => { Sound.play('click'); closeModal(); askWeeklyName(openLegacyWeeklyHub); };
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); };
  }
  // ---------- Etapa 1 (E): perfil (avatar, nome e estatísticas) ----------
  // save.pf = { av: 1-8, first: vitórias de primeira, boss: chefes derrotados, att: { fase: tentativas até a 1ª vitória }, nameAsked }
  // Os avatares ficam só no perfil (o servidor do ranking ainda só aceita as joias). Saves antigos: chefes = relíquias já ganhas
  const PF_NAME_AT = 8, PF_AVS = [1, 2, 3, 4, 5, 6, 7, 8];
  function pfData() {
    if (!save.pf || typeof save.pf !== 'object') save.pf = { av: 7, first: 0, boss: LEVELS.filter((L) => L.boss && save.stars[L.id] > 0).length, att: {}, nameAsked: 0 };
    if (!save.pf.att) save.pf.att = {};
    return save.pf;
  }
  // conta as tentativas de cada fase da campanha até a primeira vitória (repetir depois de perder conta de novo)
  function pfAttempt(id, L) {
    if (!Number.isInteger(id) || L.id !== id || L.hard || L.weekly || L.run || L.rescue || save.stars[id] > 0) return;
    const a = pfData().att; a[id] = (a[id] || 0) + 1;
  }
  function pfWin(id, firstClear, L) {
    const pf = pfData();
    if (firstClear && Number.isInteger(id)) { if ((pf.att[id] || 1) <= 1) pf.first = (pf.first || 0) + 1; delete pf.att[id]; }
    if (L && L.boss) pf.boss = (pf.boss || 0) + 1;
  }
  const pfNameDue = (L) => Number.isInteger(L.id) && L.id >= PF_NAME_AT && !L.hard && !L.run && !Records.getName() && !pfData().nameAsked;
  const pfSrc = (n, big) => 'assets/ui-lr/perfil/avatar-0' + n + '-' + (big ? 256 : 128) + '.webp';
  const pfFace = (n, cls) => '<span class="pf-face' + (cls ? ' ' + cls : '') + '"><img class="pf-pic" alt="" src="' + pfSrc(n, cls === 'big') + '"><img class="pf-frame" alt="" src="assets/ui-lr/perfil/moldura.webp"></span>';
  function askProfileName(done) {
    const pf = pfData(); pf.nameAsked = 1; persist();
    track('profile_name_ask', { level: level && Number.isInteger(level.id) ? level.id : 0 });
    const card = openModal(
      '<h2 class="plaque-title">' + T('pf.title') + '</h2><div class="orn"><i></i></div>' +
      '<div class="pf-ask-av">' + pfFace(pf.av, 'big') + '</div><p class="pf-ask-q">' + T('pf.ask') + '</p>' +
      '<input id="pfName" class="weekly-name" maxlength="18" autocomplete="nickname" placeholder="' + T('weekly.placeholder') + '" value="' + esc(Records.getName()) + '">' +
      '<p class="weekly-rules">' + T('pf.ask.d') + ' ' + T('name.once') + '</p><div class="btns"><button class="btn" id="pfSave" type="button">' + T('pf.save') + '</button>' +
      '<button class="btn dark small" id="pfLater" type="button">' + T('pf.later') + '</button></div>');
    card.classList.add('pf-card');
    const input = card.querySelector('#pfName');
    const say = (msg) => {
      let err = card.querySelector('.name-error');
      if (!err) { err = document.createElement('p'); err.className = 'name-error'; err.setAttribute('role', 'status'); input.after(err); }
      err.textContent = msg;
    };
    const nameDate = (ts) => new Date(ts).toLocaleDateString(I18N.lang === 'pt' ? 'pt-BR' : I18N.lang);
    const info = Records.nameInfo();
    if (info.locked) { input.value = info.name; input.readOnly = true; say(T('name.locked', { d: nameDate(info.nextChangeAt) })); }
    let sending = false;
    const finish = () => { closeModal(); if (done) done(); };
    const go = async () => {
      if (sending) return;
      if (input.readOnly) { Sound.play('click'); return finish(); }
      if (!Records.validName(input.value)) { say(T('rank.nameRule')); input.focus(); return; }
      sending = true; card.querySelector('#pfSave').disabled = true;
      const r = await Records.rename(input.value);
      sending = false;
      if (!card.isConnected || !input.isConnected) return;
      card.querySelector('#pfSave').disabled = false;
      if (r.ok) { Sound.play('create'); track('profile_name_set', {}); return finish(); }
      if (r.error === 'name_locked') { input.value = r.name || Records.getName(); input.readOnly = true; say(T('name.locked', { d: nameDate(r.nextChangeAt) })); }
      else { say(T(r.error === 'name_taken' ? 'name.taken' : r.error === 'invalid_name' ? 'rank.nameRule' : 'name.offline')); input.focus(); }
    };
    card.querySelector('#pfSave').onclick = go;
    input.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    card.querySelector('#pfLater').onclick = () => { Sound.play('click'); finish(); };
  }
  function openProfile() {
    const pf = pfData();
    // 11/12 (Moa): perfil sem status e sem rolagem: só foto, nome e escolha do avatar.
    const card = openModal(
      '<h2 class="plaque-title">' + T('pf.title') + '</h2><div class="orn"><i></i></div>' +
      '<div class="pf-head">' + pfFace(pf.av, 'big') + '<div class="pf-who"><b>' + esc(Records.getName() || T('pf.noname')) + '</b>' +
      '<button type="button" class="pf-rename" id="pfRename">' + T('pf.rename') + '</button></div></div>' +
      '<h3 class="sp-sec">' + T('pf.avatar') + '</h3><div class="pf-grid">' +
      PF_AVS.map((n) => '<button type="button" class="pf-pick' + (n === pf.av ? ' on' : '') + '" data-av="' + n + '" aria-pressed="' + (n === pf.av) + '" aria-label="' + T('pf.av', { n }) + '">' + pfFace(n) + '</button>').join('') + '</div>' +
      '<div class="btns"><button class="btn dark small" id="pfClose" type="button">' + T('close') + '</button></div>');
    card.classList.add('pf-card');
    // 11/12 (Moa): joias e iniciais como foto saíram do perfil; a foto é só o avatar novo (pf.av). Compras de joias seguem na Loja (visual do tabuleiro).
    card.querySelectorAll('.pf-pick').forEach((b) => {
      b.onclick = () => {
        const n = +b.dataset.av; if (n === pf.av) return;
        pf.av = n; persist(); Sound.play('create'); track('profile_avatar', { av: n }); if (Records.setPf) Records.setPf(n);
        card.querySelectorAll('.pf-pick').forEach((o) => { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); });
        card.querySelector('.pf-head .pf-pic').src = pfSrc(n, true);
        document.querySelectorAll('#screen-map.m3 .cc-face.exp').forEach((img) => { img.src = pfSrc(n, false); }); showPraise(T('pf.av.set'), 'info');
      };
    });
    card.querySelector('#pfRename').onclick = () => { Sound.play('click'); closeModal(); askProfileName(openProfile); };
    card.querySelector('#pfClose').onclick = () => { Sound.play('click'); closeModal(); };
  }
  // ---------- Campeões (28/11, no lugar de Recordes) ----------
  // Telas: top 10 (mais 1º lugares no Difícil) | fases -> top 10 da fase | perfil de um campeão (1º, 2º e 3º lugares)
  // pontos por fase no Difícil (28/11, regra do Moa): 1º=5, 2º=4, 3º=3, 4º=2, 5º=1; do 6º em diante não pontua
  const champPoints = (pos) => (pos >= 1 && pos <= 5 ? 6 - pos : 0);
  // 11/12 (Moa): foto nos rankings = avatar novo do perfil (joias/iniciais como foto saíram).
  // O servidor devolve pf (1 a 8; 0 = sem avatar novo, ex.: app antigo): sem avatar aparece o padrão (7).
  const myAv = () => (PF_AVS.includes(+pfData().av) ? +pfData().av : 7);
  const avatarHTML = (me, cls, pf) => pfFace(me ? myAv() : (PF_AVS.includes(+pf) ? +pf : 7), cls);
  const medalHTML = (pos) => (pos <= 3 ? '<i class="medal m' + pos + '">' + pos + '</i>' : '<i class="rk-pos">' + pos + '</i>');
  const flagHTML = (cc) => {
    if (!/^[A-Z]{2}$/.test(cc || '')) return '';
    let nm = cc; try { nm = new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' }).of(cc); } catch (e) {}
    return '<div class="pf-flag"><span>' + String.fromCodePoint(...[...cc].map((ch) => 127397 + ch.charCodeAt(0))) + '</span> ' + esc(nm) + '</div>';
  };
  const posHTML = (i) => (i < 3 ? medalHTML(i + 1) : '<i class="rk-pos">' + (i + 1) + '</i>');
  function openChampions(start) {
    track('leaderboard_open', { mode: 'champions' });
    let view = { k: 'top' };
    let period = 'all'; // 02/12: Total vem primeiro; sub-abas dos recordes de fase: 'week' (semana atual) ou 'all' (total)
    const stack = [];
    const forward = (v) => { Sound.play('click'); stack.push(view); view = v; render(); };
    const render = () => {
      const title = view.k === 'level' ? T('level') + ' ' + view.id : view.k === 'profile' ? T('champ.profile') : T('champ.title');
      const card = openModal(
        '<header class="sp-head">' +
          '<button type="button" class="sp-back" id="mBack" aria-label="' + T('close') + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg></button>' +
          '<h2 class="ch-title" style="background-image:url(' + (ART.nodeImg('cxplate') || 'assets/ui-lr/placa-titulo.webp') + ')"><span>' + title + '</span></h2><i></i></header>' +
        (view.k === 'level' ? '<nav class="ch-sub">' + ['all', 'week'].map((p) => '<button type="button" data-p="' + p + '"' + (period === p ? ' class="on"' : '') + ' aria-pressed="' + (period === p) + '">' + T(p === 'week' ? 'records.tabWeek' : 'records.tabAll') + '</button>').join('') + '</nav>' : '') +
        (view.k === 'top' ? '<p class="sp-help">' + T('champ.help') + '</p>' +
          '<div class="ch-legend">' + [1, 2, 3, 4, 5].map((n) => '<span>' + medalHTML(n) + champPoints(n) + ' ' + T('champ.pt') + '</span>').join('') + '</div>' : '') +
        '<div class="sp-list ch-list"><div class="weekly-status">' + SPIN + T('weekly.loading') + '</div></div>' +
        '');
      card.classList.add('shop-page', 'champ-page');
      card.querySelector('#mBack').onclick = () => { Sound.play('click'); if (stack.length) { view = stack.pop(); render(); return; } closeModal(); };
      const box = card.querySelector('.ch-list'), mine = view;
      const alive = () => box.isConnected && view === mine;
      const empty = (k) => { box.innerHTML = rankEmptyHTML(k); };
      let onPeriod = () => {};
      card.querySelectorAll('.ch-sub button').forEach((b) => { b.onclick = () => {
        if (period === b.dataset.p) return;
        Sound.play('click'); period = b.dataset.p;
        card.querySelectorAll('.ch-sub button').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        onPeriod();
      }; });
      if (view.k === 'top') {
        Records.champions().then((rows) => {
          if (!alive()) return;
          if (!rows) return empty('champ.offline');
          const list = rows.slice(0, 10);
          if (!list.length) return empty('champ.empty');
          box.innerHTML = '<ol>' + list.map((p, i) => '<li><button type="button" class="ch-row av' + (i < 3 ? ' t' + (i + 1) : '') + (p.me ? ' me' : '') + '" data-i="' + i + '">' + posHTML(i) +
            avatarHTML(p.me, 'ch-av', p.pf) + '<span class="ch-name"><b>' + esc(p.name) + '</b>' + (p.me ? '<em class="rk-you">' + T('rank.you') + '</em>' : '') + '</span>' +
            '<span class="ch-n"><strong>' + nf(p.points) + '</strong><small>' + T('champ.unit') + '</small></span></button></li>').join('') + '</ol>' + rankOpenHTML(list.length);
          box.querySelectorAll('.ch-row[data-i]').forEach((b) => { b.onclick = () => { const i = +b.dataset.i; forward({ k: 'profile', p: list[i], i }); }; });
        });
      } else if (view.k === 'level') {
        onPeriod = () => {
          const asked = period;
          box.innerHTML = '<div class="weekly-status">' + SPIN + T('weekly.loading') + '</div>';
          (asked === 'week' ? Records.listLevel(view.id) : Records.listLevelAll(view.id)).then((rows) => {
          if (!alive() || asked !== period) return;
          const me = Records.getName().toLocaleLowerCase();
          if (!rows || !rows.length) empty(asked === 'week' ? 'weekly.empty' : 'records.allEmpty');
          else box.innerHTML = '<ol>' + rows.slice(0, 10).map((p, i) => '<li><div class="ch-row av' + (i < 3 ? ' t' + (i + 1) : '') + (isMeRow(p, me) ? ' me' : '') + '">' + posHTML(i) +
            avatarHTML(isMeRow(p, me), 'ch-av', p.pf) + '<span class="ch-name"><b>' + esc(p.name) + '</b></span><span class="ch-n"><strong>' + nf(p.score) + '</strong></span></div></li>').join('') + '</ol>' + rankOpenHTML(rows.length);
          if (save.stars[mine.id]) {
            box.insertAdjacentHTML('beforeend', '<button type="button" class="btn small ch-play">' + T('champ.play') + '</button>');
            box.querySelector('.ch-play').onclick = () => { Sound.play('click'); closeModal(); wipe(() => { openMap(); openPre(mine.id, true); }); };
          }
          });
        };
        onPeriod();
      } else {
        Records.champion(mine.p.id).then((d) => {
          if (!alive()) return;
          if (!d) return empty('champ.offline');
          const recs = (d.records || []).filter((x) => x.pos >= 1 && x.pos <= 5).sort((x, y) => x.pos - y.pos || x.level - y.level);
          const shown = recs.filter((x) => x.level <= (save.unlocked || 1)), hidden = recs.length - shown.length;
          box.innerHTML = '<div class="pf-head">' + avatarHTML(mine.p.me, 'big', d.pf || mine.p.pf) + '<b>' + esc(d.name || mine.p.name) + '</b>' + flagHTML(d.country) +
            '<div class="pf-points"><strong>' + nf(recs.reduce((n, x) => n + champPoints(x.pos), 0)) + '</strong> ' + T('champ.unit') + '</div>' +
            '<div class="pf-count">' + [1, 2, 3, 4, 5].map((n) => '<span>' + medalHTML(n) + recs.filter((x) => x.pos === n).length + '</span>').join('') + '</div></div>' +
            '<ol>' + shown.map((x) => '<li><button type="button" class="ch-row t' + x.pos + '" data-id="' + x.level + '">' + medalHTML(x.pos) + '<span class="ch-name"><b>' + T('level') + ' ' + x.level + '</b></span><span class="ch-n"><strong>' + nf(x.score) + '</strong><small>+' + champPoints(x.pos) + ' ' + T('champ.pt') + '</small></span></button></li>').join('') + '</ol>' +
            (hidden ? '<p class="ch-empty small">' + T('champ.hidden', { n: hidden }) + '</p>' : '');
          box.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { period = 'all'; forward({ k: 'level', id: +b.dataset.id }); }; });
        });
      }
    };
    render();
  }

  // ---------- temporada (3 meses) ----------
  const nf = (n) => (+n || 0).toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US');
  function showWeekly() {
    Ads.gameplay(false);
    finishRun('win', { value: state.score });
    const sc = Math.max(0, Math.floor(state.score)), L = level;
    Sound.play('win'); buzz([30, 60, 30, 60]);
    const card = openModal(
      '<div class="eyebrow">' + T('weekly.week', { d: weeklyDate(L.week) }) + '</div><h2 class="metal">' + T('weekly.title') + '</h2><div class="orn"><i></i></div>' +
      '<div class="daily-score">' + sc.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US') + '</div>' +
      '<div class="moves-line">' + T('weekly.score', { n: sc.toLocaleString(I18N.lang === 'pt' ? 'pt-BR' : 'en-US') }) + '</div>' +
      '<div class="weekly-list"><div class="weekly-status">' + SPIN + T('weekly.loading') + '</div></div>' +
      '<div class="btns"><button class="btn" id="mRetry" type="button">' + T('weekly.retry') + '</button>' +
      '<button class="btn dark small" id="mMap" type="button">' + T('menu.back') + '</button></div>');
    loadWeeklyRows(card, Records.submit(sc, { week: L.week, seed: L.seed, moves: 20, replay: weeklyReplay.slice() }));
    card.querySelector('#mRetry').onclick = () => { Sound.play('click'); closeModal(); wipe(() => startLevel('weekly')); };
    card.querySelector('#mMap').onclick = () => { Sound.play('click'); closeModal(); wipe(openMenu); };
  }

  // ---------- menu ----------
  // 04/12: o Templo (Reino, Colheita, Mascotes) só abre depois da fase TEMPLE_AT. Cadeado do Design (f1-cadeado.js)
  const TEMPLE_AT = 10;
  const templeOpen = () => (save.unlocked || 1) > TEMPLE_AT;
  // Etapa 1 (F): recurso travado aparece com cadeado e "Alcance a Fase X para desbloquear ___!".
  // X = a fase seguinte à que libera (o recurso abre quando o jogador chega nela)
  const reachAt = (at) => at + 1;
  const lockText = (k, at) => T('lock.' + k, { n: reachAt(at) });
  // Relíquias (Códice): abrem depois do primeiro chefe que guarda relíquia
  const relicsAt = () => Math.min(...relicLevels().map((L) => L.id));
  const relicsOpen = () => (save.unlocked || 1) > relicsAt();
  function paintLockedBtn(btn, nameKey, k, at) {
    btn.classList.add('menu-locked'); btn.classList.remove('prize-ready');
    btn.setAttribute('aria-disabled', 'true');
    btn.innerHTML = '<img class="ml-lock" alt="" src="assets/ui-lr/cadeado.webp"><span class="tp-name">' + T(nameKey) + '</span><small class="tp-msg">' + lockText(k, at) + '</small>';
  }
  function unlockBtn(btn) { btn.classList.remove('menu-locked'); btn.removeAttribute('aria-disabled'); }
  let tpLock = null, tpFreeing = false, tpRetry = 0, tpCalm = 0;
  function paintTempleBtn() {
    const tpBtn = $('btnTemple'); if (!tpBtn || tpFreeing) return;
    const open = templeOpen();
    // quem viu o cadeado e acabou de passar da fase: mostra fechado mais uma vez e abre com animação
    const pending = open && save.templeLockSeen && !save.templeFreed && !!window.F1Cadeado;
    if (open && !pending) {
      if (!save.templeFreed) { save.templeFreed = true; persist(); }
      tpLock = null; tpBtn.classList.remove('tp-locked');
      const tpReady = !!(window.LRTemple && LRTemple.hasAttention());
      tpBtn.textContent = T('menu.temple') + (tpReady ? ' !' : '');
      tpBtn.classList.toggle('prize-ready', tpReady);
      tpBtn.removeAttribute('aria-disabled');
      return;
    }
    tpBtn.classList.add('tp-locked'); tpBtn.classList.remove('prize-ready');
    tpBtn.setAttribute('aria-disabled', 'true');
    tpBtn.innerHTML = '<span class="tp-name">' + T('menu.temple') + '</span><small class="tp-msg">' + lockText('temple', TEMPLE_AT) + '</small>';
    tpLock = window.F1Cadeado ? F1Cadeado.mount(tpBtn, { base: 'assets/fase1/', lado: 'topo', sombra: false, fechado: 'assets/ui-lr/cadeado.webp', aberto: 'assets/ui-lr/cadeado.webp', reduced: !!REDUCED || document.documentElement.classList.contains('reduce-motion') }) : null;
    if (!open) { if (!save.templeLockSeen) { save.templeLockSeen = true; persist(); } return; }
    tpCalm = 0; clearTimeout(tpRetry); tpRetry = setTimeout(tryFreeTemple, 700);
  }
  // abre o cadeado só com o menu na tela e ~2 s sem janela (boas-vindas, missões...), pra animação ser vista
  function tryFreeTemple() {
    if (tpFreeing || !tpLock || save.templeFreed || !templeOpen()) return;
    if (scene !== 'menu' || $('screen-menu').hidden) return;   // a próxima ida ao menu repinta e tenta de novo
    if (modalOpen()) { tpCalm = 0; tpRetry = setTimeout(tryFreeTemple, 700); return; }
    if (++tpCalm < 3) { tpRetry = setTimeout(tryFreeTemple, 700); return; }
    tpFreeing = true;
    Sound.play('create');
    Promise.resolve(tpLock.liberar()).then(() => {
      tpFreeing = false; save.templeFreed = true; persist();
      paintTempleBtn(); showPraise(T('temple.unlocked'), 'info');
    });
  }
  function paintMenu() {
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
    const adPrivacy = $('adPrivacy');
    if (adPrivacy) { adPrivacy.hidden = !Ads.privacyRequired(); adPrivacy.onclick = () => { Sound.play('click'); Ads.showPrivacy(); }; }
    const going = save.unlocked > 1; // botão principal: maior, com seta e, para quem já começou, a fase em que parou
    $('screen-menu').classList.toggle('first-session-menu', isNewPlayer());
    // Etapa 1 (G): o botão principal mostra a fase em que o jogador parou ("FASE 6"); quem nunca jogou vê JOGAR
    $('btnPlay').innerHTML = '<span class="play-main">' + (going ? T('level') + ' ' + Math.min(save.unlocked, LEVELS.length) : T('menu.play')) + '</span>';
    $('btnPlay').classList.toggle('play-level', going);
    paintHomeMissions();
    const drBtn = $('btnDailyReward');
    if (drBtn) drBtn.hidden = true;
    $('btnWeekly').textContent = T('weekly.btn');
    for (const [id, on, key] of [['btnSfx', Sound.sfx, 'menu.sound'], ['btnMusic', Sound.music, 'menu.music']]) {
      const b = $(id); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', T(key) + ': ' + T(on ? 'on' : 'off')); b.title = T(key);
    }
    $('btnLang').textContent = T('lang');
    $('btnPause').setAttribute('aria-label', T('pause'));
    $('btnHammer').setAttribute('aria-label', T('item.hammer'));
    paintAccount();
    const chBtn = $('btnChallenges');
    if (!chalUnlocked()) paintLockedBtn(chBtn, 'chal.btn', 'chal', CHAL_DOCK_AT);
    else { unlockBtn(chBtn); chBtn.textContent = T('chal.btn') + (relicPending().coins ? ' !' : ''); chBtn.classList.remove('prize-ready'); }
    paintTempleBtn();
    $('btnFeedback').textContent = T('fb.btn');
    if ($('btnTutorial')) $('btnTutorial').textContent = T('guide.btn');
    const storeBtn = $('btnPlayStore');
    if (storeBtn) {
      storeBtn.hidden = APP;
      if (!APP) storeBtn.setAttribute('aria-label', T('playstore.label'));
    }
  }
  // ---------- coleção de relíquias + altar de estrelas (02/11) ----------
  // Motivo pra seguir fora das fases: cada chefe vencido no Normal guarda uma relíquia; juntar estrelas enche o altar.
  // Quem já venceu antes entra na coleção na hora (vem das estrelas salvas), e resgata as moedas de uma vez.
  const RELIC_COINS = 50, ALTAR_STARS = 30, ALTAR_COINS = 100;
  // fase do chefe -> relíquia da folha (assets/mecanicas/reliquias, peca12 = vaso canopo, da múmia; rl16 = amuleto do morcego)
  const RELIC_ART = { 21: 1, 26: 2, 32: 3, 37: 4, 38: 5, 42: 6, 47: 7, 52: 8, 57: 9, 61: 10, 54: 16, 71: 11, 77: 12, 80: 15, 84: 13, 86: 14 };
  const relicLevels = () => LEVELS.filter((L) => L.boss);
  // A coleção guarda cada fase; a corrida enfrenta cada tipo de chefe uma única vez.
  function rushLevels() {
    const seen = new Set();
    return relicLevels().filter((L) => {
      const kind = bossKindOf(L);
      if (seen.has(kind)) return false;
      seen.add(kind);
      return true;
    });
  }
  const totalStars = () => Object.values(save.stars || {}).reduce((a, b) => a + (+b || 0), 0);
  function relicPending() {
    const paid = save.relicsPaid || {}, relics = relicLevels().filter((L) => save.stars[L.id] && !paid[L.id]);
    const altars = Math.max(0, Math.floor(totalStars() / ALTAR_STARS) - (save.altarPaid || 0));
    return { relics, altars, coins: relics.length * RELIC_COINS + altars * ALTAR_COINS };
  }
  async function openRelics() {
    if (!EXTRA.done) await withSpin(extraReady(), extraProgress);
    const all = relicLevels(), got = all.filter((L) => save.stars[L.id]).length;
    // só as conquistadas + a próxima (sem números de fase nem o total)
    const next = all.find((L) => !save.stars[L.id]), list = all.filter((L) => save.stars[L.id] || L === next);
    const stars = totalStars(), fill = stars % ALTAR_STARS, pend = relicPending();
    const card = openModal('<h2 class="plaque-title">' + T('relic.title') + '</h2><div class="orn"><i></i></div>' +
      '<p class="relic-line">' + T('relic.count', { n: got }) + '</p>' +
      '<div class="relic-grid">' + list.map((L) => '<div class="relic' + (save.stars[L.id] ? ' on' : '') + (save.relicOn === L.id ? ' worn' : '') + '" data-id="' + L.id + '"><img alt="" src="' + (ART.nodeImg('rl' + RELIC_ART[L.id]) || ART.nodeImg(BOSS_SPR[bossKindOf(L)].idle)) + '"></div>').join('') + '</div>' +
      '<p class="relic-line small">' + (save.relicOn && save.stars[save.relicOn] ? T('relic.worn', { p: T('relic.power.' + RELIC_POWER[save.relicOn]) }) : T('relic.pick')) + '</p>' +
      '<p class="relic-line">' + T('relic.altar', { n: fill, m: ALTAR_STARS, c: ALTAR_COINS }) + '</p>' +
      '<div class="relic-bar"><i style="width:' + Math.round(100 * fill / ALTAR_STARS) + '%"></i></div>' +
      '<div class="btns">' + (pend.coins ? '<button class="btn" id="mRelClaim" type="button">' + T('relic.claim', { c: pend.coins }) + '</button>' : '') +
      '<button class="btn dark small" id="mBack" type="button">' + T('menu.back') + '</button></div>');
    card.querySelectorAll('.relic.on').forEach((el) => { el.onclick = () => { const id = +el.dataset.id; save.relicOn = save.relicOn === id ? 0 : id; persist(); Sound.play('click'); openRelics(); }; });
    const claim = card.querySelector('#mRelClaim');
    if (claim) claim.onclick = () => {
      const p = relicPending();
      save.relicsPaid = save.relicsPaid || {};
      p.relics.forEach((L) => { save.relicsPaid[L.id] = 1; });
      save.altarPaid = (save.altarPaid || 0) + p.altars;
      save.coins += p.coins; persist();
      const from = rectOf(claim);
      Sound.play('create'); paintMenu(); openRelics(); gainFx('coins', p.coins, from, 200);
    };
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); openChallenges(); };
  }
  // 1 relíquia em uso dá uma vantagem nas fases normais; não vale nos desafios nem no Difícil
  const RELIC_POWER = { 21: 'moves', 26: 'dyn', 32: 'seal', 37: 'moves', 38: 'dyn', 42: 'seal', 47: 'moves', 52: 'dyn', 54: 'moves', 57: 'seal', 61: 'moves', 71: 'dyn', 77: 'dyn', 80: 'seal', 84: 'moves', 86: 'orb' };
  function applyRelicPower() {
    const id = save.relicOn;
    if (id && save.stars[id] && RELIC_POWER[id]) applyBoosts({ [RELIC_POWER[id]]: 1 });
  }

  // ---------- selos de desafio (02/11): 1 objetivo extra por fase normal, paga uma vez ----------
  const SEAL_COINS = 30;
  const sealKind = (id) => ['noitem', 'combo', 'left'][id % 3];
  function sealLine(L) {
    if (L.puzzle || !Number.isInteger(L.id)) return '';
    const done = !!(save.seals || {})[L.id];
    return '<div class="seal-line' + (done ? ' on' : '') + '">' + (done ? '✓ ' : '') + T('seal.' + sealKind(L.id), { c: SEAL_COINS }) + '</div>';
  }
  function sealCheck(L) {
    if (L.puzzle || !L.normal || !Number.isInteger(L.id)) return false;
    save.seals = save.seals || {};
    if (save.seals[L.id]) return false;
    const k = sealKind(L.id);
    const ok = k === 'noitem' ? !runStats.items && !usedExtra : k === 'combo' ? runStats.cascade >= 3 : runStats.left >= 3;
    if (ok) save.seals[L.id] = 1;
    return ok;
  }

  // ---------- aba Desafios (02/11): libera ao chegar na fase ou comprando com moedas ----------
  const CHAL = { curse: { fase: 15, cost: 600 }, exp: { fase: 22, cost: 1500 }, rush: { fase: 27, cost: 1000 } };
  const chalOpen = (k) => save.unlocked >= CHAL[k].fase || !!(save.chalBought || {})[k];
  const chalRecord = (k) => (k === 'exp' ? T('chal.best.exp', { n: save.expBest || 0 }) : k === 'rush' ? T('chal.best.rush', { n: Math.min(save.rushBest || 0, rushLevels().length), m: rushLevels().length }) : T(curseDoneThisWeek() ? 'chal.best.curseDone' : 'chal.best.curse', { c: CURSE_COINS }) + (curseDoneThisWeek() ? '' : ' · +' + CURSE_DIAMONDS + ' 💎'));
  // missões do dia (data do aparelho, como a recompensa diária) e da semana (mesma semana dos rankings)
  const missionDay = () => String(drDayKey(new Date()));
  const missionEvent = (ev) => { if (window.LRMissions) LRMissions.record(save, ev, missionDay(), Records.week()); };
  const missionsReady = () => (window.LRMissions ? LRMissions.pending(save, missionDay(), Records.week()) : 0);
  let chalTab = 'chal'; // 05/12 (Moa): Missões e Desafios são telas separadas; quem abre escolhe qual
  // arte da tela Desafios ("diário de expedição", 28/11): assets/ui-lr/dz-*.webp
  const dz = (n) => 'assets/ui-lr/dz-' + n + '.webp';
  function missionPrize(r) {
    const part = (img, text, name) => '<span class="ms-got"><img alt="' + (name || '') + '" src="' + img + '">' + text + '</span>';
    const out = [];
    if (r.coins) out.push(part(COIN_IMG, '+' + r.coins, T('shop.coins')));
    if (r.diamonds) out.push(part(DIAMOND_IMG, '+' + r.diamonds, T('shop.tab.diamonds')));
    if (r.infiniteMinutes && ENERGY_ON && INFINITE_ON) out.push(part(TK_BOLT, '∞ ' + T('energy.minutes', { n: r.infiniteMinutes }), T('energy.infinite')));
    if (r.item) { const it = drShopItem(r.item); out.push(part(it ? itemImg(it, 64) : COIN_IMG, drRewardLabel({ item: r.item, qty: r.qty }))); }
    return out.join('');
  }
  // progresso em contas de pedra: cada passo cumprido acende uma joia de jade
  function missionBeads(m) {
    let h = '';
    for (let i = 0; i < m.goal; i++) h += '<i' + (i < m.n ? ' class="lit"' : '') + '></i>';
    return '<span class="ms-beads" style="--n:' + m.goal + '" role="progressbar" aria-valuemin="0" aria-valuemax="' + m.goal + '" aria-valuenow="' + m.n + '" aria-label="' + m.n + '/' + m.goal + '">' + h + '</span>';
  }
  function missionsHTML() {
    const all = LRMissions.list(save, missionDay(), Records.week());
    const row = (m) => '<li class="ms-row' + (m.ready ? ' ready' : '') + (m.claimed ? ' done' : '') + (m.hardest ? ' top' : '') + '">' +
      (m.hardest ? '<em class="ms-flag">' + T('ms.hardest') + '</em>' : '') +
      '<div class="ms-txt"><b>' + T('ms.' + m.id) + '</b>' + missionBeads(m) +
      '<small><span class="ms-count">' + m.n + '/' + m.goal + '</span><span class="ms-prize">' + missionPrize(m.reward) + '</span></small></div>' +
      '<div class="ms-chest" aria-hidden="true"><img alt="" src="' + dz(m.claimed ? 'bau-aberto' : 'bau') + '"></div>' +
      (m.ready ? '<button class="ms-claim" type="button" data-ms="' + m.id + '">' + T('ms.claim') + '</button>' : '') +
      (m.claimed ? '<strong class="ms-ok"><img alt="" src="' + dz('selo') + '"><span>' + T('ms.claimed') + '</span></strong>' : '') + '</li>';
    return ['day', 'week'].map((p) => '<h3 class="ms-sec"><img alt="" src="' + dz('bussola') + '"><span>' + T('ms.' + p) + '</span></h3><ul class="ms-list">' + all.filter((m) => m.period === p).map(row).join('') + '</ul>').join('') +
      '<p class="ms-note">' + T('ms.note') + '</p>';
  }
  function claimMission(id, fromEl) {
    const r = LRMissions.claim(save, id, missionDay(), Records.week()); // só devolve a recompensa uma vez
    if (!r) return;
    const from = rectOf(fromEl || document.querySelector('[data-ms="' + id + '"]')), c0 = save.coins, dem0 = save.diamonds || 0;
    drGrant(r, 1);
    if (id === 'win2') premioEnergia('missao:' + missionDay() + ':' + id, 15);
    // a tela é redesenhada logo depois: o voo começa já com o saldo novo na tela
    setTimeout(() => { gainFx('coins', save.coins - c0, from, 60); gainFx('diamonds', (save.diamonds || 0) - dem0, from, 260); }, 0);
    persist(); paintWallet(); if (r.diamonds) cloudPush(true);
    track('mission_claim', { result: id });
    Sound.play('chest'); showPraise(drRewardLabel(r), 'info');
  }
  // Etapa 1 (G): missões na tela inicial, logo abaixo do botão da fase. Barra de progresso com "3/5" e prêmio;
  // missão cumprida ganha RESGATAR ali mesmo (moedas/diamantes voam até o saldo). Tocar no painel abre a tela Missões.
  // Mostra até 3: primeiro as prontas, depois as em andamento; as resgatadas saem da lista.
  function paintHomeMissions() {
    let box = $('homeMissions');
    if (!box) {
      box = document.createElement('div'); box.id = 'homeMissions'; box.className = 'home-ms';
      $('btnPlay').insertAdjacentElement('afterend', box);
      box.onclick = (e) => {
        const b = e.target.closest('[data-hm]');
        Sound.init(); Sound.play('click');
        if (b) { b.disabled = true; claimMission(b.dataset.hm, b); return paintMenu(); }
        chalTab = 'missions'; openChallenges();
      };
    }
    const list = window.LRMissions && !isNewPlayer() ? LRMissions.list(save, missionDay(), Records.week()).filter((m) => !m.claimed) : [];
    box.hidden = !list.length;
    if (!list.length) return;
    list.sort((a, b) => (b.ready - a.ready) || (b.n / b.goal - a.n / a.goal));
    box.innerHTML = '<h3 class="hm-head"><img alt="" src="' + dz('bussola') + '"><span>' + T('ms.tab') + '</span><i aria-hidden="true">›</i></h3>' +
      list.slice(0, 3).map((m) => '<div class="hm-row' + (m.ready ? ' ready' : '') + '"><div class="hm-txt"><b>' + T('ms.' + m.id) + '</b>' +
        '<span class="hm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + m.goal + '" aria-valuenow="' + m.n + '"><i style="width:' + Math.round(100 * m.n / m.goal) + '%"></i><em>' + m.n + '/' + m.goal + '</em></span></div>' +
        (m.ready ? '<button type="button" class="hm-claim" data-hm="' + m.id + '">' + T('ms.claim') + '</button>' : '<span class="hm-prize">' + missionPrize(m.reward) + '</span>') + '</div>').join('');
  }
  const CHAL_ART = { curse: 'faixa-maldicao', exp: 'faixa-expedicao', rush: 'faixa-chefes' };
  // 05/12 (Moa): o desafio da lava saiu da lista; o que o jogador ganhou nele continua no save
  function openChallenges() {
    const pend = relicPending(), tab = window.LRMissions ? chalTab : 'chal';
    const old = $('modalCard').querySelector('.sp-list[data-chtab="' + tab + '"]'), keep = old && !$('modal').hidden ? old.scrollTop : 0;
    const rows = () => Object.keys(CHAL).map((k) => {
      const c = CHAL[k], open = chalOpen(k);
      const desc = k === 'curse' ? T('chal.curse.now', { c: T('curse.' + weekCurse().k) }) : T('chal.' + k + '.desc');
      const record = open ? chalRecord(k).replace('💎', '<img class="gem-ic" alt="' + T('shop.tab.diamonds') + '" src="' + DIAMOND_IMG + '">') : T('chal.unlock', { n: c.fase });
      return '<li class="chal chal-' + k + (open ? '' : ' locked') + '"><div class="chal-scene" style="background-image:url(' + dz(CHAL_ART[k]) + ')"></div>' +
        (open ? '' : '<img class="chal-lock" alt="" src="assets/ui-lr/cadeado.webp">') +
        '<div class="chal-txt"><b>' + T('chal.' + k) + '</b><span>' + desc + '</span></div>' +
        '<div class="chal-foot"><small>' + record + '</small>' +
        (open ? '<button class="chal-go" type="button" data-play="' + k + '">' + T('play') + '</button>'
          : '<button class="chal-go buy" type="button" data-buy="' + k + '"' + (save.coins < c.cost ? ' disabled' : '') + '><img class="coin" alt="' + T('shop.coins') + '" src="' + COIN_IMG + '">' + c.cost + '</button>') + '</div></li>';
    }).join('');
    const purse = (img, n, name) => '<span class="exp-purse"><img class="coin" alt="' + name + '" src="' + img + '"><b>' + n.toLocaleString() + '</b></span>';
    const card = openModal('<header class="sp-head"><button type="button" class="sp-back" id="mBack" aria-label="' + T('menu.back') + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg></button>' +
      '<h2 class="ch-title" style="background-image:url(' + (ART.nodeImg('cxplate') || 'assets/ui-lr/placa-titulo.webp') + ')"><span class="fit">' + T(tab === 'missions' ? 'ms.tab' : 'chal.title') + '</span></h2>' +
      '<div class="sp-wallet">' + purse(COIN_IMG, save.coins, T('shop.coins')) + '<button type="button" class="exp-gems" id="mGems" aria-label="' + T('shop.tab.diamonds') + ': ' + (save.diamonds || 0) + '">' + purse(DIAMOND_IMG, save.diamonds || 0, T('shop.tab.diamonds')) + '</button></div></header>' +
      '<div class="sp-list" data-chtab="' + tab + '">' + (tab === 'missions' ? mcHero('missions', 'missoes', T('mc.missions')) + missionsHTML()
        : '<ul class="chal-list">' + oncinhaCardHTML() + rows() + '</ul>' + (relicsOpen() ? '<button class="exp-relics" id="mRelics" type="button"><img alt="" src="' + dz('bau') + '"><span>' + T('relic.btn') + '</span>' + (pend.coins ? '<i class="ms-dot">!</i>' : '') + '</button>'
          : '<button class="exp-relics locked" id="mRelics" type="button" aria-disabled="true"><img alt="" src="assets/ui-lr/cadeado.webp"><span>' + T('relic.btn') + '<small>' + lockText('relics', relicsAt()) + '</small></span></button>')) + '</div>');
    card.classList.add('shop-page', 'exp-page', tab === 'missions' ? 'exp-missions' : 'exp-chal');
    // textos longos (alemão, francês) encolhem até caber na placa
    const fit = () => card.querySelectorAll('.fit').forEach((el) => {
      el.style.fontSize = ''; el.classList.toggle('long', el.parentElement.tagName === 'H2' && el.textContent.length > 12);
      const box = el.parentElement, max = (box.tagName === 'H2' ? box.clientWidth * 0.7 - 2 : box.clientWidth - 12);
      for (let px = parseFloat(getComputedStyle(el).fontSize); px > 8 && el.getBoundingClientRect().width > max; ) el.style.fontSize = (px -= 0.5) + 'px';
    });
    fit(); if (document.fonts) document.fonts.ready.then(fit);
    if (!EXTRA.done) extraReady().then(() => { if (card.querySelector('[data-chtab]') && card.classList.contains('exp-page') && !$('modal').hidden) openChallenges(); });
    if (keep) card.querySelector('.sp-list').scrollTop = keep;
    mcBind(card, 'missions');
    const onGo = card.querySelector('[data-oncinha]');
    if (onGo) onGo.onclick = () => { Sound.init(); Sound.play('click'); startOncinha(); };
    card.querySelectorAll('[data-ms]').forEach((b) => { b.onclick = () => {
      b.disabled = true; claimMission(b.dataset.ms); paintMenu();
      // a recompensa já foi gravada; aqui é só o baú abrindo antes de redesenhar a tela
      const li = b.closest('.ms-row'), still = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || REDUCED;
      if (still) return openChallenges();
      li.classList.add('opening'); li.querySelector('.ms-chest img').src = dz('bau-aberto');
      setTimeout(() => { if (li.isConnected && !$('modal').hidden) openChallenges(); }, 750);
    }; });
    card.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => { Sound.play('click'); closeModal(); startRun(b.dataset.play); }; });
    card.querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => {
      const k = b.dataset.buy, cost = CHAL[k].cost;
      if (save.coins < cost) return;
      save.coins -= cost; save.chalBought = save.chalBought || {}; save.chalBought[k] = 1; persist();
      Sound.play('create'); paintMenu(); openChallenges();
    }; });
    const relics = card.querySelector('#mRelics'); if (relics) relics.onclick = () => { Sound.play('click'); if (!relicsOpen()) return showPraise(lockText('relics', relicsAt()), 'info'); openRelics(); };
    const gems = card.querySelector('#mGems'); if (gems) gems.onclick = () => openShop(() => openChallenges(), 'diamonds');
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); };
  }

  // Maldição da Semana: uma fase e uma regra extra sorteadas pela semana, iguais pra todos
  const CURSE_COINS = 150, CURSE_DIAMONDS = 3;
  const CURSES = [
    { k: 'noline', on: (L) => { L.noLine = true; } },
    { k: 'color', on: (L) => { L.colors = 6; } },
    { k: 'short', on: (L) => { L.moves = Math.max(8, Math.ceil(L.moves * 0.8)); } },
    { k: 'storm', on: (L) => { L.storm = { every: 4, n: 2, cap: 14 }; } },
    { k: 'cavein', on: (L) => { L.cavein = { every: 4, n: 2, cap: 10 }; } },
    { k: 'river', on: (L) => { L.river = [{ row: 3, dir: 1 }, { row: 5, dir: -1 }]; } },
    { k: 'spin', on: (L) => { L.spin = { every: 5 }; } },
  ];
  function weekCurse() {
    const h = hardSeed(Records.week(), 0), pool = LEVELS.filter((L) => L.id >= 22 && L.id <= 60 && !L.puzzle);
    return Object.assign({ level: pool[(h >>> 8) % pool.length].id }, CURSES[h % CURSES.length]);
  }
  const curseDoneThisWeek = () => save.curseWeek === Records.week();

  // Expedição Sem Fim e Corrida de Chefes: etapas em sequência, as jogadas que sobram seguem adiante
  let run = null;
  const POWERS = ['moves', 'dyn', 'seal', 'orb', 'coins'];
  function startRun(type) {
    run = { type, stage: 0, carry: 0, coins: 0, diamonds: 0, boost: {}, used: [], extra: false, moves: 42, list: rushLevels().map((L) => L.id) };
    nextRunStage();
  }
  function nextRunStage() {
    run.stage++;
    const boost = run.boost; run.boost = {};
    closeModal();
    wipe(() => startLevel('run', boost));
  }
  function runLevel() {
    let L;
    if (run.type === 'rush') {
      L = normalLevel(LEVELS[run.list[run.stage - 1] - 1]);
      L.goals = L.goals.filter((g) => g.type === 'boss');
      L.moves = run.moves;
    } else if (run.type === 'curse') {
      const c = weekCurse();
      L = normalLevel(LEVELS[c.level - 1]);
      c.on(L);
    } else {
      // Expedição: a fase sorteada fica mais difícil conforme avança, sem repetir na mesma corrida
      const top = Math.min(LEVELS.length, 14 + run.stage * 6), low = Math.max(4, run.stage * 3);
      let pool = LEVELS.filter((q) => q.id >= low && q.id <= top && !q.puzzle && !run.used.includes(q.id));
      if (!pool.length) { run.used = []; pool = LEVELS.filter((q) => q.id >= 4 && !q.puzzle); }
      const base = pool[Math.floor(Math.random() * pool.length)];
      run.used.push(base.id);
      L = normalLevel(base);
      L.moves = Math.max(8, Math.ceil(L.moves * Math.max(0.72, 1 - run.stage * 0.025))) + run.carry;
      run.carry = 0;
    }
    L.run = run.type; L.id = run.stage; delete L.tut;
    return L;
  }
  function runStageWon() {
    Ads.gameplay(false); finishRun('win'); Sound.play('win'); buzz([30, 60, 30]);
    if (run.type === 'curse') {
      if (!curseDoneThisWeek()) { save.curseWeek = Records.week(); run.coins += CURSE_COINS; run.diamonds += CURSE_DIAMONDS; }
      return runFinish(true);
    }
    if (run.type === 'rush') {
      save.rushBest = Math.max(save.rushBest || 0, run.stage); run.coins += 40; persist();
      if (run.stage >= run.list.length) return runFinish(true);
      run.moves = state.moves + 6;
      const card = openModal('<h2 class="plaque-title">' + T('chal.short.rush') + '</h2><div class="orn"><i></i></div>' +
        '<p class="save-summary">' + T('run.rush.next', { n: run.stage, m: run.list.length, v: run.moves }) + '</p>' +
        '<div class="btns"><button class="btn" id="mNext" type="button">' + T('next') + '</button><button class="btn dark small" id="mEnd" type="button">' + T('run.stop') + '</button></div>');
      const go = () => nextRunStage();
      card.querySelector('#mNext').onclick = () => { Sound.play('click'); if (run.stage % 2 === 0) Ads.interstitial(go, { level: 0, placement: 'run_stage' }); else go(); };
      card.querySelector('#mEnd').onclick = () => { Sound.play('click'); runFinish(true); };
      return;
    }
    save.expBest = Math.max(save.expBest || 0, run.stage); run.coins += 20; run.carry = Math.min(12, state.moves); persist();
    const pick = POWERS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    const card = openModal('<h2 class="plaque-title">' + T('chal.short.exp') + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + T('run.exp.next', { n: run.stage, v: run.carry }) + '</p>' +
      '<div class="btns power-list">' + pick.map((p) => '<button class="btn" type="button" data-p="' + p + '">' + T('power.' + p) + '</button>').join('') +
      '<button class="btn dark small" id="mEnd" type="button">' + T('run.stop') + '</button></div>');
    card.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => {
      Sound.play('create');
      const p = b.dataset.p;
      if (p === 'moves') run.carry += 5; else if (p === 'coins') run.coins += 60; else run.boost = { [p]: 1 };
      const go = () => nextRunStage();
      if (run.stage % 2 === 0) Ads.interstitial(go, { level: 0, placement: 'run_stage' }); else go();
    }; });
    card.querySelector('#mEnd').onclick = () => { Sound.play('click'); runFinish(true); };
  }
  function runLost() {
    Ads.gameplay(false); Sound.play('lose');
    const card = openModal('<h2 class="plaque-title">' + T('chal.short.' + run.type) + '</h2><div class="orn"><i></i></div>' +
      (state.cursed ? '<p>' + T(state.escaped ? 'lose.escaped' : 'lose.cursed') + '</p>' : '') +
      '<p class="save-summary">' + T('run.lost', { n: run.stage }) + '</p>' +
      '<div class="btns"><button class="btn stack" id="mExtra" type="button" hidden>' + T('lose.extra') + '<span class="sub">' + T('lose.extraAd') + '</span></button>' +
      '<button class="btn" id="mEnd" type="button">' + T('run.finish') + '</button></div>');
    card.querySelector('#mEnd').onclick = () => { Sound.play('click'); finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' }); runFinish(false); };
    if (!run.extra && !state.cursed) Ads.offerReward({ // 1 vez por corrida
      level: 0,
      placement: 'run_extra_moves',
      anchor: card.querySelector('#mExtra'),
      onAvailable(show) { const b = card.querySelector('#mExtra'); if (!b) return; b.hidden = false; b.onclick = () => { Sound.play('click'); show(); }; },
      onReward() { run.extra = true; state.moves += 5; closeModal(); renderHUD(); Ads.gameplay(true); busy = false; },
    });
  }
  function runFinish(won) {
    save.coins += run.coins;
    if (run.diamonds) save.diamonds = (save.diamonds || 0) + run.diamonds;
    persist();
    const type = run.type, stage = won ? run.stage : run.stage - 1, coins = run.coins, dems = run.diamonds || 0;
    const card = openModal('<h2 class="plaque-title">' + T('chal.short.' + type) + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + (type === 'curse' ? T(won ? 'run.curse.won' : 'run.curse.lost') : T('run.result', { n: Math.max(0, stage) })) + (coins ? ' ' + T('run.coins', { c: coins }) : '') + (dems ? ' · +' + dems + ' 💎' : '') + '</p>' +
      '<div class="btns"><button class="btn" id="mAgain" type="button">' + T('retry') + '</button><button class="btn dark small" id="mBack" type="button">' + T('chal.btn') + '</button></div>');
    gainFx('coins', coins, card.querySelector('.save-summary'), 600); gainFx('diamonds', dems, card.querySelector('.save-summary'), 850);
    card.querySelector('#mAgain').onclick = () => { Sound.play('click'); closeModal(); Ads.interstitial(() => startRun(type), { level: 0, placement: 'run_again' }); };
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); run = null; Ads.interstitial(() => wipe(() => { openMenu(); chalTab = 'chal'; openChallenges(); }), { level: 0, placement: 'run_back' }); };
  }
  let menuReadySent = false;
  // 06/12 (Analista Oddloom, aprovado pelo Moa): quem vem do "Fazer o tutorial" da boas-vindas vê só as 3 páginas essenciais (3 joias, topo da tela, joia seta) e vai jogar;
  // o guia completo (16 páginas) continua no botão TUTORIAL do menu.
  const TUT_FULL = 16, TUT_SHORT = 3, TUT_OPTIONAL = 14, TUT_SKIP = 7;
  let tutShort = false;
  const tutN = () => (tutShort ? TUT_SHORT : TUT_FULL); // TUT_SKIP: fim do essencial // da página 14 em diante é opcional (modos, ranking e conta)
  // rótulos por cima das figuras: [x%, y%, chave, largura%]. As imagens não têm texto, servem pros 8 idiomas
  const TUT_LABELS = [
    [[28.5,3,'tgl.before',24],[27.1,38.8,'tgl.match',24],[27.1,77.9,'tgl.gone',24]],
    [[28.1,67.5,'tgl.moves',26],[60.9,32.5,'tgl.goal',20],[81.8,32.5,'tgl.score',22],[79.8,67.5,'tgl.stars',26]],
    [[42.2,2.7,'tgl.make4',67],[75.7,34.1,'tgl.arrow',29],[70.8,72.9,'tgl.fxcol',40]],
    [[13,19.6,'tgl.makeL',26],[84.5,48.9,'item.seal',31],[52.2,100,'tgl.fxaround',88]],
    [[49.4,3.7,'tgl.make5',79],[84.4,37.1,'tgl.orb',31],[49.4,101.5,'tgl.fxorb',90]],
    [[50,8,'tgl.make6',70],[80.9,35,'tgl.sun',28],[50,92,'tgl.fxsun',80]],
    [[26.2,2.9,'tgl.before',24],[26.2,54.6,'tgl.after',24]],
    [[23.1,43.5,'tgl.rock',44],[76.9,43.5,'tgl.sand',44],[23.1,89.5,'tgl.sand2',44],[76.9,89.5,'tgl.moss',44]],
    [[24,43.5,'tgl.vine',48],[76,43.5,'tgl.chest',48],[24,89.5,'tgl.bomb',48],[76,89.5,'tgl.beside',48]],
    [[18.5,63.5,'tgl.hit',37],[77.5,63.5,'tgl.hpdown',45]],
    [[12.8,41.5,'item.moves',23],[37.6,41.5,'item.dyn',23],[62.4,41.5,'item.seal',23],[87.2,41.5,'item.orb',23],[20.1,78.6,'item.hammer',30],[68.6,78.6,'tgl.tapgem',40]],
    [[50,38.5,'tgl.emax',60],[50,78.8,'tgl.eregen',70]],
    [[22.5,48.2,'tgl.coins',41],[77.5,48.2,'tgl.chest12',41],[50,84.2,'tgl.trail',90]],
    [[21.5,89.2,'mode.normal',30],[78.5,89.2,'mode.hard',30]],
    [[50.2,86.3,'tgl.records',88]],
    [[50,96.2,'tgl.cloud',80]],
  ];
  const tutState = { open: false, page: 0, completed: false, pushed: false, uiBound: false, preloaded: false, swipeX: 0, swipeY: 0, swiping: false };
  const tutImgSrc = (i) => 'assets/tutorial/p' + (i + 1 < 10 ? '0' : '') + (i + 1) + '.webp';
  function markTutDone() {
    if (!tutState.completed) { tutState.completed = true; track('tutorial_complete', { mode: 'guide' }); }
  }
  function bindTutUi() {
    if (tutState.uiBound || !$('screen-tutorial')) return;
    tutState.uiBound = true;
    const dotsEl = $('tutDots');
    if (dotsEl && !dotsEl.children.length) {
      for (let i = 0; i < TUT_FULL; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tut-dot';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-label', (i + 1) + '/' + TUT_FULL);
        b.onclick = () => {
          const dir = i === tutState.page ? 0 : (i > tutState.page ? 1 : -1);
          Sound.play('click');
          renderTutPage(i, dir);
        };
        dotsEl.appendChild(b);
      }
    }
    $('btnTutExit').onclick = () => { Sound.play('click'); closeTutorial(false); };
    $('btnTutPrev').onclick = () => { Sound.play('click'); tutStep(-1); };
    $('btnTutNext').onclick = () => { Sound.play('click'); tutStep(1); };
    $('btnTutDone').onclick = $('btnTutSkip').onclick = () => { Sound.play('click'); markTutDone(); closeTutorial(false, true); };
    const imgEl = $('tutImg');
    if (imgEl) {
      imgEl.draggable = false;
      imgEl.addEventListener('dragstart', (e) => e.preventDefault());
    }
    const stageEl = $('tutStage');
    if (stageEl) {
      stageEl.addEventListener('pointerdown', (e) => {
        tutState.swiping = true;
        tutState.swipeX = e.clientX;
        tutState.swipeY = e.clientY;
      });
      stageEl.addEventListener('pointerup', (e) => {
        if (!tutState.swiping) return;
        tutState.swiping = false;
        const dx = e.clientX - tutState.swipeX;
        const dy = e.clientY - tutState.swipeY;
        if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          tutStep(dx < 0 ? 1 : -1);
        }
      });
      stageEl.addEventListener('pointercancel', () => { tutState.swiping = false; });
    }
  }
  function tutStep(delta) {
    if (!tutState.open) return;
    const next = tutState.page + delta;
    if (next < 0 || next >= tutN()) return;
    Sound.play('swap');
    renderTutPage(next, delta > 0 ? 1 : -1);
  }
  function renderTutPage(idx, dir) {
    const p = Math.max(0, Math.min(tutN() - 1, idx | 0));
    tutState.page = p;
    const n = p + 1;
    $('tutScreenTitle').textContent = T('guide.title');
    $('btnTutExit').setAttribute('aria-label', T('guide.exit'));
    $('btnTutPrev').textContent = T('guide.back');
    $('btnTutNext').textContent = T('guide.fwd');
    $('btnTutDone').textContent = T('guide.play');
    $('tutCounter').textContent = n + '/' + tutN();
    $('tutScreenTitle').textContent = T(tutShort ? 'guide.title' : n === TUT_FULL ? 'guide.save' : n >= TUT_OPTIONAL ? 'guide.optional' : 'guide.title');
    $('tutScreenTitle').classList.toggle('mc-save', !tutShort && n === TUT_FULL);
    $('tutLabels').innerHTML = TUT_LABELS[p].map(([x, y, k, w]) => '<span style="left:' + x + '%;top:' + y + '%;width:' + (w || 20) + '%">' + T(k) + '</span>').join('');
    $('tutPageTitle').textContent = T('tg.' + n + '.t');
    $('tutPageBody').textContent = T('tg.' + n + '.d');
    mcTutorial(p, tutN());
    const imgEl = $('tutImg');
    imgEl.alt = T('tg.' + n + '.t');
    imgEl.src = tutImgSrc(p);
    $('btnTutPrev').disabled = p === 0;
    const last = p === tutN() - 1;
    $('btnTutNext').hidden = last;
    $('btnTutDone').hidden = !last;
    $('btnTutSkip').textContent = T('guide.play');
    $('btnTutSkip').hidden = tutShort || last || n < TUT_SKIP;
    if (last) markTutDone();
    const tip = $('tutFbTip');
    if (tip) { tip.hidden = !last || tutShort; tip.textContent = T('guide.feedback'); }
    if (last && !tutShort && !save.fbTip) { save.fbTip = 1; keepSave(); } // já viu onde deixar recado: sem lembrete depois
    const dotsEl = $('tutDots');
    if (dotsEl) {
      Array.from(dotsEl.children).forEach((d, i) => {
        const on = i === p;
        d.classList.toggle('on', on);
        d.setAttribute('aria-selected', on ? 'true' : 'false');
        d.hidden = i >= tutN();
      });
    }
    const stageEl = $('tutStage');
    if (stageEl && dir) {
      stageEl.classList.remove('anim-next', 'anim-prev');
      void stageEl.offsetWidth;
      stageEl.classList.add(dir > 0 ? 'anim-next' : 'anim-prev');
    }
  }
  function closeTutorial(fromPop, toGame) {
    if (!tutState.open) return;
    tutState.open = false;
    markTutDone();
    if (!fromPop && tutState.pushed) {
      tutState.pushed = false;
      try { history.back(); } catch (e) {}
    }
    const scr = $('screen-tutorial');
    if (scr) scr.hidden = true;
    const go = toGame ? (isNewPlayer() ? playFirst : openMap) : openMenu;
    if (fromPop || REDUCED) go(); else wipe(go);
  }
  function openTutorial(startPage = 0, immediate = false, short = false) {
    tutShort = !!short;
    if (modalOpen()) closeModal();
    track('tutorial_begin', { mode: 'guide' });
    tutState.completed = false;
    bindTutUi();
    if (!tutState.preloaded) {
      tutState.preloaded = true;
      for (let i = 0; i < TUT_FULL; i++) { const im = new Image(); im.src = tutImgSrc(i); }
    }
    const enter = () => {
      tutState.open = true;
      scene = 'tutorial'; state = null; updateHammerBtn();
      $('hud').hidden = true; $('screen-menu').hidden = true; $('screen-map').hidden = true;
      $('screen-tutorial').hidden = false;
      syncMapAttention();
      if (!tutState.pushed && history.pushState) {
        try { history.pushState({ lrTutorial: true }, ''); tutState.pushed = true; } catch (e) {}
      }
      renderTutPage(startPage, 0);
    };
    if (immediate) enter(); else wipe(enter);
  }
  function openMenu() {
    tutState.open = false;
    scene = 'menu'; state = null; updateHammerBtn();
    $('hud').hidden = true; $('screen-map').hidden = true; if ($('screen-tutorial')) $('screen-tutorial').hidden = true; $('screen-menu').hidden = false;
    paintMenu();
    fitMenuAd();
    setTimeout(fitMenuAd, 700);
    syncMapAttention();
    if (!menuReadySent) { menuReadySent = true; track('menu_ready'); }
    menuPops();
  }
  function menuPops() {
    if (isNewPlayer() || welcomeHold) return;
    if (festaDue() || missionsPopDue()) {
      welcomeHold = true;
      maybeWelcome();
      return;
    }
    menuNotices();
  }
  function menuNotices() {
    queuePrizeNotice();
    queueTicket();
  }
  // voltou para o app num outro dia, parado no menu: o carimbo de hoje aparece
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (scene === 'menu') menuPops();
    else queueTicket();
  });
  // Até a primeira vitória, Jogar volta direto à fase 1.
  let firstStarting = false;
  function playFirst() {
    if (firstStarting) return;
    payEnergy(1, false, (charged) => {
      persist(); firstStarting = true;
      Promise.resolve(startLevel(1, {}, false, charged)).finally(() => { firstStarting = false; });
    }, () => { openMap(); openPre(1); });
  }
  $('btnPlay').onclick = () => {
    Sound.init(); Sound.play('click');
    if (firstStarting) return;
    track('play_tap', { level: save.unlocked || 1 });
    wipe(() => { if (isNewPlayer()) return playFirst(); openMap(); });
  };
  $('btnWeekly').onclick = () => { Sound.init(); Sound.play('click'); openChampions(); };
  $('btnAccount').onclick = () => { Sound.init(); Sound.play('click'); openAccount(); };
  $('btnChallenges').onclick = () => { Sound.init(); Sound.play('click'); if (!chalUnlocked()) return showPraise(lockText('chal', CHAL_DOCK_AT), 'info'); chalTab = 'chal'; openChallenges(); };
  if (window.LRTemple) {
    LRTemple.init({
      pushNow: () => cloudPush(true), // envia já (despedida do Santuário)
      getSave: () => save,
      rescueLevel: TEMPLE_AT,
      persist,
      paintWallet,
      paintMenu: () => { paintMenu(); queueTicket(); }, // ao sair do Templo, o ticket que esperava aparece
      paintEnergy,
      openModal,
      closeModal,
      coinImg: () => COIN_IMG,
      backImg: () => 'assets/ui-lr/seta-voltar.svg',
      getLang: () => I18N.lang,
      sound: (s) => Sound.play(s),
      track,
    });
  }
  if ($('btnTemple')) $('btnTemple').onclick = () => {
    Sound.init();
    if (!templeOpen() || tpFreeing) { if (tpFreeing) return; Sound.play('click'); if (tpLock) tpLock.negar(); showPraise(lockText('temple', TEMPLE_AT), 'info'); return; }
    Sound.play('click'); if (window.LRTemple) LRTemple.open();
  };
  if ($('btnTutorial')) $('btnTutorial').onclick = () => { Sound.init(); Sound.play('click'); openTutorial(); };
  $('btnFeedback').onclick = () => { Sound.init(); Sound.play('click'); openFeedback(); };
  $('btnSfx').onclick = () => { Sound.init(); Sound.setSfx(!Sound.sfx); paintMenu(); Sound.play('click'); };
  $('btnMusic').onclick = () => { Sound.init(); Sound.setMusic(!Sound.music); paintMenu(); };
  $('btnLang').onclick = () => { I18N.toggle(); paintMenu(); Sound.play('click'); };
  $('btnMapBack').onclick = () => { Sound.play('click'); wipe(openMenu); };

  // ---------- mapa ----------
  // as setas do mapa só aparecem na tela do mapa
  const hideMapNav = () => { const n = $('mapNav'); if (n) n.hidden = true; };
  function openMap() {
    Ads.gameplay(false);
    track('map_open', { level: save.unlocked || 1 });
    tutState.open = false;
    f1Close();
    scene = 'map'; state = null; updateHammerBtn();
    $('hud').hidden = true; $('screen-menu').hidden = true; if ($('screen-tutorial')) $('screen-tutorial').hidden = true; $('screen-map').hidden = false;
    paintMenu();
    buildMap();
    startMapTick();
    syncMapAttention();
    queueTicket();
  }
  // ---------- pacote extra (15/10) ----------
  // A abertura só baixa e monta o essencial (joias, tabuleiro, interface). Chefes, bichos, barra de vida e o mapa 3D
  // vêm no art-extra.js, baixado depois que o menu aparece; o mapa entra assim que o arquivo chega e os bichos são
  // montados um por vez. Fase com chefe/bicho aberta antes disso espera o pacote terminar.
  const EXTRA = { done: false, wait: [], p: 0 };
  const extraProgress = () => EXTRA.p;
  const extraReady = () => (EXTRA.done ? Promise.resolve() : new Promise((r) => EXTRA.wait.push(r)));
  // espera (05/12): a logo do jogo. Nas listas ela só acende (um pedido ao servidor não tem progresso para medir);
  // na tela cheia (withSpin) enche pelo progresso real e só aparece se passar de 300 ms
  const SPIN = '<span class="lr-spin sm wait" aria-hidden="true"><svg viewBox="-2 -2 324 232"><use href="#lrcM"/><use href="#lrcF"/></svg><svg viewBox="-2 -2 324 232"><use href="#lrcM"/><use href="#lrcF"/></svg></span>';
  const withSpin = (p, frac) => LRCarga.espera(p, frac);
  function loadExtra() {
    const finish = () => { EXTRA.done = true; EXTRA.wait.splice(0).forEach((r) => r()); };
    const cacheExtra = (url) => {
      if (!window.caches || !url) return;
      const ready = navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.catch(() => null) : Promise.resolve();
      ready.then(() => caches.keys()).then((keys) => {
        const key = keys.find((k) => k.indexOf('lostrelics-') === 0);
        if (!key) return;
        return caches.open(key).then((cache) => cache.match(url).then((hit) => hit || fetch(url).then((res) => {
          if (res.ok) return cache.put(url, res.clone());
        })));
      }).catch(() => {});
    };
    const go = () => {
      const E = window.ART_EXTRA, D = window.ART_DATA;
      if (!E || !D) return finish();
      D.map3 = E.map3; D.mapDepth = E.mapDepth; D.map3b = E.map3b; D.mapDepthB = E.mapDepthB; D.map3c = E.map3c; D.mapDepthC = E.mapDepthC; D.map3a = E.map3a; D.mapDepthA = E.mapDepthA;
      if (scene === 'map' && !MAP3.gl) buildMap();
      EXTRA.p = Math.max(EXTRA.p, 0.7);
      ART.loadExtra(E, finish, (f) => { EXTRA.p = Math.max(EXTRA.p, 0.7 + 0.3 * f); });
    };
    if (window.ART_EXTRA) return go();
    const url = 'art-extra.js' + (window.LR_VER && LR_VER['art-extra.js'] ? '?v=' + LR_VER['art-extra.js'] : '');
    LRCarga.baixar(url, LR_BYTES.extra, (f) => { EXTRA.p = Math.max(EXTRA.p, 0.7 * f); }).then((ok) => {
      if (!ok) return finish();
      go(); cacheExtra(new URL(url, location.href).href);
    });
  }

  // ---------- mapa 3D falso (15/10) ----------
  // Maquete pintada (ampliada 4x) + mapa de profundidade: um shader desloca cada ponto conforme a distância,
  // então ao rolar a cidade ganha relevo. As fases recebem o mesmo deslocamento (amostram a profundidade na CPU).
  const MAP3 = { gl: null, cv: null, U: null, ready: false, depth: null, raf: 0, cam: null, tilt: [0, 0], lastTop: 0, lastT: 0, nodes: [] };
  function mapGLInit() {
    const D = window.ART_DATA || {};
    if (MAP3.gl || !D.map3 || !D.mapDepth) return !!MAP3.gl;
    const cv = document.createElement('canvas'); cv.id = 'mapGL';
    const gl = cv.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return false;
    const vs = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; v.y = 1.0 - v.y; gl_Position = vec4(p, 0.0, 1.0); }';
    const fs = 'precision mediump float; varying vec2 v; uniform sampler2D img, dep; uniform vec2 cam; uniform float top, span, left, spanX, k;' +
      'void main(){ vec2 uv = vec2(left + v.x * spanX, top + v.y * span); vec2 t = uv;' +
      ' for (int i = 0; i < 2; i++) { float d = texture2D(dep, t).r; t = uv + cam * k * (d - 0.5); }' +
      ' vec3 c = texture2D(img, t).rgb; float d = texture2D(dep, t).r; c *= 0.86 + 0.22 * d; gl_FragColor = vec4(c, 1.0); }';
    const sh = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    MAP3.U = {}; for (const u of ['cam', 'top', 'span', 'left', 'spanX', 'k']) MAP3.U[u] = gl.getUniformLocation(pr, u);
    gl.uniform1i(gl.getUniformLocation(pr, 'img'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'dep'), 1);
    // texturas do mundo (16/10: cada mundo tem a sua maquete + profundidade; trocar de mundo recarrega as duas)
    const texs = [gl.createTexture(), gl.createTexture()];
    let loaded = 0, ticket = 0;
    const tex = (src, unit, my, onImg) => { const im = new Image(); im.onload = () => {
      if (my !== ticket) return; // chegou atrasada de outro mundo
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texs[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      if (onImg) onImg(im);
      if (++loaded === 2) MAP3.ready = true;
    }; im.src = src; };
    MAP3.setWorld = (W) => {
      if (MAP3.texWorld === W) return;
      MAP3.texWorld = W; MAP3.ready = false; loaded = 0; const my = ++ticket;
      tex(D[W.map], 0, my);
      tex(D[W.depth], 1, my, (im) => { const c = document.createElement('canvas'); c.width = 572; c.height = 1024; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 572, 1024); MAP3.depth = x.getImageData(0, 0, 572, 1024).data; });
    };
    MAP3.gl = gl; MAP3.cv = cv;
    $('screen-map').insertBefore(cv, $('mapScroll'));
    return true;
  }
  const mapDepthAt = (x, y) => MAP3.depth ? MAP3.depth[(Math.max(0, Math.min(1023, y | 0)) * 572 + Math.max(0, Math.min(571, x | 0))) * 4] / 255 : 0.5;
  function mapGLFrame(t) {
    MAP3.raf = 0;
    if (scene !== 'map' || !MAP3.cam) return;
    const { gl, U, cam } = MAP3, V = MAP3.view;
    const dt = Math.min(0.05, MAP3.lastT ? (t - MAP3.lastT) / 1000 : 0.016); MAP3.lastT = t;
    // inclinação: velocidade da rolagem + balanço lento (a maquete "respira" mesmo parada)
    // rolagem do próprio jogo (arrasto + inércia + deslize até um alvo), no mesmo quadro do desenho: sem descompasso
    // rolagem nativa (16/10): o dedo rola o próprio celular; aqui só lemos a posição e desenhamos tudo no mesmo quadro
    if (V && V.native) V.top = V.el.scrollTop;
    else if (V && !V.drag) {
      if (V.target != null) { V.top += (V.target - V.top) * Math.min(1, dt * 6); if (Math.abs(V.target - V.top) < 0.5) { V.top = V.target; V.target = null; } }
      else if (Math.abs(V.vel) > 8) { V.top += V.vel * dt; V.vel *= Math.pow(0.06, dt); } else V.vel = 0;
    }
    if (V) { V.top = Math.max(0, Math.min(V.max, V.top)); if (V.top === 0 || V.top === V.max) V.vel = 0; V.frame(); }
    const top = V ? V.top : 0, vy = (top - MAP3.lastTop) / Math.max(0.001, dt); MAP3.lastTop = top;
    const tgt = [Math.sin(t / 2300) * 0.2, Math.max(-1, Math.min(1, vy / 1400)) + Math.cos(t / 3100) * 0.14];
    MAP3.tilt[0] += (tgt[0] - MAP3.tilt[0]) * Math.min(1, dt * 5); MAP3.tilt[1] += (tgt[1] - MAP3.tilt[1]) * Math.min(1, dt * 5);
    const K = REDUCED ? 0 : 0.026, tx = MAP3.tilt[0], ty = MAP3.tilt[1] * (572 / 1024);
    if (MAP3.ready) {
      gl.uniform2f(U.cam, tx, ty); gl.uniform1f(U.k, K);
      gl.uniform1f(U.top, top / cam.mapH); gl.uniform1f(U.span, cam.h / cam.mapH);
      gl.uniform1f(U.left, -cam.O / cam.mapW); gl.uniform1f(U.spanX, cam.w / cam.mapW);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // fases: o mesmo deslocamento do relevo no ponto onde cada uma está
    const px = K * 572 * cam.s;
    for (const nd of MAP3.nodes) { const d = mapDepthAt(nd.x, nd.y) - 0.5; nd.el.style.translate = (-tx * px * d).toFixed(1) + 'px ' + (-MAP3.tilt[1] * px * d).toFixed(1) + 'px'; }
    MAP3.raf = requestAnimationFrame(mapGLFrame);
  }
  // arrasto com inércia e roda do mouse; um arrasto não vira clique numa fase
  const MAP_DRAG = false;
  function mapView(scroll, inner, max) {
    const old = MAP3.view;
    if (old && old.off) old.off();
    scroll.scrollTop = 0; scroll.style.overflowY = 'hidden'; scroll.style.touchAction = 'none'; inner.style.willChange = 'transform';
    const V = { top: old ? Math.min(old.top, max) : 0, target: null, vel: 0, max, drag: null, moved: false, frame: () => {} };
    const down = (e) => { V.drag = { y: e.clientY, top: V.top, lastY: e.clientY, lastT: performance.now() }; V.target = null; V.vel = 0; V.moved = false; };
    const move = (e) => {
      const d = V.drag; if (!d) return;
      const tm = performance.now(), dy = e.clientY - d.y;
      if (Math.abs(dy) > 6) V.moved = true;
      V.top = Math.max(0, Math.min(V.max, d.top - dy));
      const dts = (tm - d.lastT) / 1000; if (dts > 0) V.vel = V.vel * 0.3 + (-(e.clientY - d.lastY) / dts) * 0.7;
      d.lastY = e.clientY; d.lastT = tm;
    };
    const up = () => {
      if (!V.drag) return;
      if (performance.now() - V.drag.lastT > 90) V.vel = 0;
      const moved = V.moved; V.drag = null;
      // em vez de parar solto, plana até a fase mais perto de onde a inércia levaria
      if (moved && V.snapAt) { const proj = V.top + V.vel / 2.8; V.vel = 0; V.snapAt(Math.max(0, Math.min(V.max, proj))); }
    };
    const wheel = (e) => { e.preventDefault(); V.target = Math.max(0, Math.min(V.max, (V.target == null ? V.top : V.target) + e.deltaY)); };
    const click = (e) => { if (V.moved) { e.stopPropagation(); e.preventDefault(); V.moved = false; } };
    // 16/10, pedido dele: sem deslizar nem roda do mouse; o mapa só anda pelas setas (arrasto/roda ficam aqui se quiser voltar)
    if (MAP_DRAG) {
      scroll.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      scroll.addEventListener('wheel', wheel, { passive: false }); scroll.addEventListener('click', click, true);
    }
    V.off = () => { scroll.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); scroll.removeEventListener('wheel', wheel); scroll.removeEventListener('click', click, true); };
    MAP3.view = V;
    return V;
  }
  function mapGLResize(fullW, w, h) {
    const cv = MAP3.cv, dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.style.left = Math.round((fullW - w) / 2) + 'px'; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); MAP3.gl.viewport(0, 0, cv.width, cv.height);
  }

  // ---------- mundos (16/10) ----------
  // Cada mundo tem a sua maquete 3D, a sua profundidade e o seu caminho (px da pintura 572x1024, de baixo pra cima).
  // Mundo 2 = Cenote Sagrado (maquete do Gemini, 16/10); caminho conferido com tools\previa-caminho.ps1.
  // 18/10: Mundo 1 = Amazônia (maquete do Gemini, trilha de troncos em S); os outros andaram +15.
  const WORLDS = [
    { from: 1, to: 21, longMap: 'assets/mapa/mundo1-comprido.jpg', map: 'map3a', depth: 'mapDepthA', path: [[290, 918], [260, 885], [245, 850], [254, 816], [273, 783], [305, 758], [322, 730], [321, 696], [291, 654], [248, 624], [218, 588], [230, 555], [285, 520], [325, 494], [350, 462], [351, 430], [332, 402], [299, 378], [279, 350], [282, 319], [293, 290]],
      // nodes = centro de cada tronco: 21 troncos, 21 fases
      nodes: [[290, 918], [260, 885], [245, 850], [254, 816], [273, 783], [305, 758], [322, 730], [321, 696], [291, 654], [248, 624], [218, 588], [230, 555], [285, 520], [325, 494], [350, 462], [351, 430], [332, 402], [299, 378], [279, 350], [282, 319], [293, 290]] },
    { from: 22, to: 42, longMap: 'assets/mapa/mundo2-comprido.jpg', map: 'map3', depth: 'mapDepth', pathKey: 'mapPath3', nodes: [[301, 984], [316, 935], [357, 885], [358, 850], [364, 794], [364, 736], [335, 695], [290, 660], [224, 614], [202, 582], [210, 525], [230, 480], [235, 450], [245, 410], [247, 376], [258, 336], [269, 298], [270, 264], [270, 230], [271, 194], [279, 160]] },
    { from: 43, to: 57, longMap: 'assets/mapa/mundo3-comprido.jpg', map: 'map3b', depth: 'mapDepthB', path: [[300, 1005], [320, 935], [300, 870], [240, 835], [235, 770], [265, 715], [190, 680], [110, 610], [85, 530], [130, 455], [215, 420], [300, 400], [385, 410], [455, 440], [470, 380], [400, 330], [395, 250]], nodes: [[300, 980], [316, 935], [337, 868], [259, 830], [229, 768], [235, 710], [105, 590], [92, 505], [150, 455], [217, 420], [291, 420], [364, 426], [433, 448], [367, 332], [400, 270]] },
    // Mundo 3 = Vale das Pirâmides (maquete do Gemini, 18/10); caminho conferido com tools\previa-caminho.ps1
    { from: 58, to: 86, longMap: 'assets/mapa/mundo4-comprido.jpg', map: 'map3c', depth: 'mapDepthC', path: [[257, 880], [290, 856], [320, 836], [338, 808], [350, 776], [324, 751], [298, 730], [267, 712], [229, 698], [193, 684], [162, 665], [139, 640], [120, 614], [110, 585], [125, 551], [156, 525], [190, 502], [227, 487], [275, 470], [318, 462], [352, 441], [362, 413], [345, 388], [303, 372], [271, 352], [262, 322], [277, 294], [298, 270], [318, 236]],
      // 29 discos de areia = 29 fases
      nodes: [[257, 880], [290, 856], [320, 836], [338, 808], [350, 776], [324, 751], [298, 730], [267, 712], [229, 698], [193, 684], [162, 665], [139, 640], [120, 614], [110, 585], [125, 551], [156, 525], [190, 502], [227, 487], [275, 470], [318, 462], [352, 441], [362, 413], [345, 388], [303, 372], [271, 352], [262, 322], [277, 294], [298, 270], [318, 236]] },
  ];
  const worldOf = (id) => Math.max(0, WORLDS.findIndex((w) => id >= w.from && id <= w.to));
  let mapWorld = null; // mundo aberto no mapa (null = o da fase atual)
  let mapFocusFirst = false; // foca no 1o estagio da proxima fase ao clicar Seguir ou concluir o ultimo estagio
  // Uncial Antiqua tem algarismos "old-style": 3/4/5/7/9 descem da linha e 6/8 sobem.
  // Altura da tinta de cada algarismo (subida/descida em % da fonte, medida no canvas) pra centralizar no anel.
  const DIGIT_INK = { 0: [56, 3], 1: [55, 2], 2: [57, 13], 3: [56, 21], 4: [55, 22], 5: [55, 21], 6: [74, 3], 7: [55, 20], 8: [74, 3], 9: [56, 21] };
  const numShift = (id) => {
    let up = 0, down = 0;
    for (const d of String(id)) { up = Math.max(up, DIGIT_INK[d][0]); down = Math.max(down, DIGIT_INK[d][1]); }
    // com line-height 1 a linha de base fica a .83em do topo; desloca o centro da tinta pro meio
    return ((up - down) / 200 - 0.33).toFixed(3);
  };
  // Família pintada no próprio projeto: normal, atual, difícil concluída e bloqueada.
  const nodeFace = (id, state) => {
    const src = 'assets/mapa/botoes-v2/' + state + '.png';
    // d2/d3: número com 2/3 algarismos fica menor pra caber dentro do furo do anel
    const dg = String(id).length;
    return '<img class="btn-img" alt="" src="' + src + '"><span class="num map-phase-num' + (dg > 1 ? ' d' + dg : '') + '" style="transform: translateY(' + numShift(id) + 'em)" aria-label="' + id + '">' + id + '</span>';
  };
  // 03/12 (Moa): mapa estilo Candy Crush — mundo pintado sem fim num "planeta" que rola, estrada de pedra com trilha
  // de runas ligando as fases, cenários por zona que se misturam, bichos místicos em pedestais, pino do jogador que
  // anda até a próxima fase e barras de HUD por cima (nenhuma arte do mundo fica embaixo dos botões).
  const CC = {
    dir: 'assets/mapa/cc/',
    tiles: ['floresta', 'cristais', 'aguas', 'ruinas', 'ceu'],
    props: [['p-arvore', 'p-cogumelos'], ['p-cristal', 'p-geodo'], ['p-lotus', 'p-cascata'], ['p-arco', 'p-piramide'], ['p-arvore', 'p-lotus', 'p-cristal']],
    beasts: [['b-cervo', 'b-raposa'], ['b-gato', 'b-dragao'], ['b-lontra', 'b-raposa'], ['b-coruja', 'b-dragao'], ['b-gato', 'b-cervo', 'b-coruja']],
    sets: ['t-ponte', 't-escada', 't-rio'],
    ZL: 24,          // fases por zona no território sem fim (depois da última fase real)
    CHUNK: 30,       // quantas fases futuras entram de cada vez quando a câmera chega perto do topo
  };
  // 03/12: qual marco fica ao lado de cada fase (só nas que trazem algo marcante: chefes e o que aparece pela 1ª vez)
  const CC_MARK = { boss: { boa: 'jiboia', frog: 'sapo', spider: 'aranha', statue: 'estatua', serpent: 'serpente', bat: 'morcego', mummy: 'mumia' },
    tut: { sand: 'areia', barrel: 'barril', artifact: 'bau', vine: 'cipo', rock: 'rocha', idol: 'idolo', diamond: 'diamante', moss: 'musgo', portal: 'portal', bomb: 'bomba',
      cavein: 'desabamento', clock: 'ampulheta', puzzle: 'quebracabeca', ritual: 'altar', gate: 'placa', flood: 'onda', storm: 'tempestade', dark: 'lanterna', skull: 'caveira',
      keg: 'barril', mirror: 'espelho', cart: 'carrinho', spin: 'roda', thief: 'ladrao', statue: 'estatua', serpent: 'serpente', bat: 'morcego', mummy: 'mumia', boa: 'jiboia', frog: 'sapo', spider: 'aranha' } };
  const markerOf = (L) => {
    if (!L) return null;
    if (L.thief) return 'ladrao';
    if (L.bossKind && CC_MARK.boss[L.bossKind]) return CC_MARK.boss[L.bossKind];
    if (L.scarab && L.boss) return 'escaravelho';
    return (L.tut && CC_MARK.tut[L.tut]) || null;
  };
  function ccHud() {
    // Uma vez só: monta a barra de baixo (Missões · Configurações · Loja · Baú) acima do banner e tira os botões do topo
    const mapa = $('screen-map');
    if ($('mapDock')) return;
    const dock = document.createElement('nav');
    dock.id = 'mapDock';
    dock.className = 'cc-dock';
    dock.innerHTML = '<div class="cc-dock-in"></div>';
    mapa.appendChild(dock);
    const din = dock.firstChild;
    const sky = document.createElement('div');
    sky.className = 'cc-sky'; sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<i class="cc-limb"></i>';
    mapa.insertBefore(sky, $('mapScroll').nextSibling);
    [$('btnMapMissions'), $('btnShop'), $('btnChest')].forEach((b) => b && din.appendChild(b));
    // 03/12 (Moa): o baú usa a mesma placa dos outros ícones, com o tempo dentro da placa
    const ch = $('btnChest');
    if (ch && !ch.querySelector('.chest-plaque')) {
      ch.innerHTML = '<img id="mapChestIc" alt=""><span class="map-missions-plaque chest-plaque"><strong id="mapChestName"></strong><small id="mapChestT"></small></span>';
    }
    mapa.classList.add('cc');
  }
  function mapSettingsButton() {
    let wx = $('mapSettings');
    if (!wx) {
      const old = $('mapWorlds'); if (old) old.remove();
      const nx = $('mapNext'); if (nx) nx.remove();
      wx = document.createElement('button'); wx.type = 'button'; wx.id = 'mapSettings'; wx.className = 'map-missions map-settings';
      wx.innerHTML = '<img class="map-missions-ic" alt="" src="assets/ui-lr/mapa-config.webp"><span class="map-missions-plaque"><strong></strong></span>';
      const din = $('mapDock').firstChild; din.insertBefore(wx, din.children[1] || null);
    }
    wx.querySelector('strong').textContent = T('map.settings');
    wx.setAttribute('aria-label', T('map.settings'));
    fitText(wx.querySelector('strong'), 9);
    wx.onclick = () => { Sound.init(); Sound.play('click'); openSettings(); };
  }
  // 05/12 (Moa): Desafios e Templo na barra de baixo, travados até a fase que libera. Ordem: Missões · Desafios · Templo · Loja
  // (Ajustes saiu da barra: a engrenagem do topo abre a mesma tela)
  function mapDockExtras() {
    const din = $('mapDock').firstChild;
    const make = (id, art, before, name, lk, at, go) => {
      let b = $(id);
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'map-missions map-extra';
        b.innerHTML = '<span class="dock-art"><img class="map-missions-ic" alt="" src="' + art + '"><img class="dock-lock" alt="" src="assets/ui-lr/cadeado.webp"><small class="dock-at"></small></span><span class="map-missions-plaque"><strong></strong></span>';
        din.insertBefore(b, before());
      }
      const open = (save.unlocked || 1) > at, label = b.querySelector('strong'), msg = lockText(lk, at);
      b.classList.toggle('dock-locked', !open);
      b.setAttribute('data-unlock-level', String(reachAt(at)));
      label.textContent = T(name); fitText(label, 8);
      b.querySelector('.dock-at').textContent = T('dock.at', { n: reachAt(at) });
      b.setAttribute('aria-label', T(name) + (open ? '' : ': ' + msg));
      b.onclick = () => { Sound.init(); Sound.play('click'); if (!((save.unlocked || 1) > at)) return showPraise(msg, 'info'); go(); };
    };
    make('mapChal', 'assets/ui-lr/dz-bussola.webp', () => $('btnShop'), 'dock.chal', 'chal', CHAL_DOCK_AT, () => { chalTab = 'chal'; openChallenges(); });
    make('mapTemple', 'assets/templo/casa-onca.webp', () => $('btnShop'), 'dock.temple', 'temple', TEMPLE_AT, () => { if (window.LRTemple) LRTemple.open(); });
    if (!$('mapChalBadge')) $('mapChal').insertAdjacentHTML('beforeend', '<i id="mapChalBadge" class="map-missions-badge" hidden>!</i>');
    paintChalBadge();
  }
  function mapChestIcon() {
    const mc = $('mapChestIc');
    mc.onerror = () => { mc.onerror = null; mc.src = ART.icon('chest', 128); };
    mc.src = 'assets/diaria/bau-dia7.webp';
  }
  // mapa v3 (map3.js): padrão desde 04/12; ?mapa=v2 volta ao antigo
  function buildMap3() {
    ccHud(); if ($('mapSettings')) $('mapSettings').remove(); mapDockExtras(); mapChestIcon();
    const mapa = $('screen-map'), html = document.documentElement.classList;
    save.orbAt = Math.min(Math.max(1, save.unlocked || 1), LEVELS.length) - 1;
    LRMap3.build({
      screen: mapa, scroll: $('mapScroll'), inner: $('mapInner'), save, persist, LEVELS, WORLDS, T, Sound, nodeFace,
      avatarHtml: '<img class="cc-face exp" alt="" src="' + pfSrc(PF_AVS.includes(+pfData().av) ? +pfData().av : 7, false) + '">',
      coinImg: COIN_IMG, diamondImg: DIAMOND_IMG,
      lite: html.contains('gfx-lite'), calm: !!REDUCED || html.contains('reduce-motion'),
      modalOpen, isMap: () => scene === 'map',
      openLevel: (id) => { Sound.init(); Sound.play('click'); openPre(id); },
      openShop: (back, tab) => { Sound.init(); Sound.play('click'); openShop(back, tab); },
      openProfile: () => { Sound.init(); Sound.play('click'); openProfile(); },
      openSettings: () => { Sound.init(); Sound.play('click'); openSettings(); },
    });
    paintWallet();
    const w = $('mapScroll').clientWidth;
    mapa.style.setProperty('--map-controls-width', w + 'px');
    mapa.style.setProperty('--map-head-height', Math.ceil(mapa.querySelector('.map-head').getBoundingClientRect().height) + 'px');
    if ($('mapNav')) $('mapNav').hidden = true;
    if ($('mapBack')) $('mapBack').classList.remove('on');
    $('mapInner').onclick = null; $('mapScroll').onclick = null;
  }
  function buildMap() {
    if (window.LRMap3 && LRMap3.on) { buildMap3(); return; }
    const inner = $('mapInner'), scroll = $('mapScroll'), mapa = $('screen-map');
    if (MAP3.cv) MAP3.cv.hidden = true;
    if (MAP3.view && MAP3.view.off) MAP3.view.off();
    MAP3.view = null;
    ccHud();

    const lite = document.documentElement.classList.contains('gfx-lite');
    const still = lite || REDUCED || document.documentElement.classList.contains('reduce-motion');
    const totalLevels = LEVELS.length;
    const lastId = Math.min(Math.max(1, save.unlocked || 1), totalLevels);
    const curIdx = lastId - 1;
    save.orbAt = curIdx;

    mapa.classList.toggle('sphere', !still);
    const fullW = scroll.clientWidth || W, h = scroll.clientHeight || H;
    const w = Math.min(fullW, Math.round(h * 0.72));          // coluna jogável (nós e estrada)
    const tilt = still ? 0 : 1;                                // 1 = mundo em esfera (LEVE e menos movimento: plano)
    const WW = Math.round(still ? Math.max(fullW, w) : Math.max(fullW, w) * 2.2); // sobra lateral: perto do horizonte o globo mostra mais largura
    const ox = (WW - w) / 2;
    const stepY = Math.round(Math.max(104, Math.min(124, w * 0.28)));
    const GZ = Math.round(stepY * 1.15);                       // vão extra na divisa de zonas (ponte, escada, rio)
    const botPad = 120;
    const nsPx = Math.max(54, Math.min(70, w * 0.17));
    const RW = Math.round(nsPx * 0.92);                        // largura da estrada

    const nW = WORLDS.length;
    const zoneOf = (i) => (i < totalLevels ? worldOf(i + 1) : nW + Math.floor((i - totalLevels) / CC.ZL));
    const themeOf = (z) => (z < nW ? z : [4, 0, 1, 2, 3][(z - nW) % 5]);
    const zoneFrom = (z) => (z < nW ? WORLDS[z].from - 1 : totalLevels + (z - nW) * CC.ZL);
    const zoneTo = (z) => (z < nW ? WORLDS[z].to - 1 : zoneFrom(z) + CC.ZL - 1);
    const ptX = (i) => ox + w * (0.5 + 0.2 * Math.sin(i * 0.63 + 0.35) + 0.05 * Math.sin(i * 1.7 + 1.1));
    const ptY = (i) => { const z = zoneOf(Math.max(0, i)); return botPad + i * stepY + z * GZ + (z >= nW ? GZ * 0.8 : 0); }; // y de baixo pra cima (portão ganha vão maior)
    const P = (i) => (i < 0 ? [ptX(0), ptY(0) + i * stepY] : [ptX(i), ptY(i)]);
    // Catmull-Rom -> Bézier: a mesma curva desenha a estrada e guia o pino
    const seg = (i) => {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      return [p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2];
    };
    const bez = (s, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * s[0][k] + 3 * u * u * t * s[1][k] + 3 * u * t * t * s[2][k] + t * t * t * s[3][k]); };
    const roadAt = (f) => { const i = Math.floor(f); return bez(seg(i), f - i); };

    let NL = Math.max(totalLevels + CC.CHUNK, curIdx + CC.CHUNK); // fases desenhadas (reais + futuras)
    const MAXL = totalLevels + 60 * CC.ZL;
    let mapH = ptY(NL - 1) + stepY * 3;
    const yTop = (yb) => mapH - yb;                            // de baixo (yb) para topo (scrollTop)

    inner.className = 'cc-map' + (still ? ' still' : '');
    inner.style.cssText = '';
    inner.style.setProperty('--ns', nsPx.toFixed(1) + 'px');
    inner.style.setProperty('--rw', RW + 'px');
    inner.style.width = WW + 'px';
    inner.style.marginLeft = Math.round((fullW - WW) / 2) + 'px';
    inner.style.height = mapH + 'px';
    mapa.style.backgroundImage = 'none';
    mapa.style.background = '#0e1d1a';
    scroll.style.overflowY = 'auto';
    scroll.style.overflowX = 'hidden';
    scroll.style.touchAction = 'pan-y';
    scroll.style.overscrollBehavior = 'contain';
    scroll.style.perspective = '';
    inner.style.transform = '';

    const lock = '<svg class="lock" viewBox="0 0 20 20"><path d="M6 8V6a4 4 0 1 1 8 0v2h1v10H5V8zm2 0h4V6a2 2 0 1 0-4 0z"/></svg>';
    const img = (name, cls, style) => '<img class="' + cls + '" src="' + CC.dir + name + '.webp" alt="" decoding="async" loading="lazy" style="' + style + '">';
    const at = (x, yb, inner2, cls, z) => '<div class="cc-at' + (cls ? ' ' + cls : '') + '" data-x="' + x.toFixed(1) + '" data-y="' + yb.toFixed(1) + '"' + (z != null ? ' data-k="' + z + '"' : '') +
      ' style="left:' + x.toFixed(1) + 'px;bottom:' + yb.toFixed(1) + 'px' + (z != null ? ';z-index:' + z : '') + '">' + inner2 + '</div>';
    const zoneMid = (z) => (ptY(zoneFrom(z)) + ptY(zoneFrom(z) - 1)) / 2;  // meio do vão entre duas zonas
    const dPath = (a, b, y0, H) => { // trecho a..b em coordenadas locais do svg (topo = y0 + H)
      const L = (p) => p[0].toFixed(1) + ' ' + (y0 + H - p[1]).toFixed(1);
      let d = 'M ' + L(P(a));
      for (let i = a; i < b; i++) { const s = seg(i); d += ' C ' + L(s[1]) + ' ' + L(s[2]) + ' ' + L(s[3]); }
      return d;
    };

    // ---- uma zona (chão pintado + estrada + cenário + fases) ----
    const zoneHtml = (z) => {
      const th = themeOf(z), a = zoneFrom(z), b = Math.min(zoneTo(z), NL - 1);
      if (a > b) return { ground: '', road: '', deco: '', nodes: '' };
      const g0 = z === 0 ? 0 : zoneMid(z) - 150, g1 = (b + 1 < NL ? zoneMid(z + 1) + 150 : mapH);
      const tile = CC.dir + 'chao-' + CC.tiles[th] + (lite ? '-leve' : '') + '.webp';
      const ground = '<div class="cc-ground t-' + CC.tiles[th] + (z ? ' blend' : '') + (z >= nW ? ' future' : '') + '" style="bottom:' + g0.toFixed(0) + 'px;height:' + (g1 - g0).toFixed(0) + 'px;z-index:' + (z + 1) + ';background-image:url(' + tile + ')"></div>';

      // estrada: do 1º nó da zona até o 1º da seguinte (sem sobrepor trechos)
      const ra = z === 0 ? -1 : a, rb = Math.min(b + 1, NL - 1);
      const y0 = (z === 0 ? P(-1)[1] : ptY(a)) - RW, H = ptY(rb) + RW - y0;
      const pid = 'ccr' + z;
      const dAll = dPath(ra, rb, y0, H);
      const doneTo = Math.min(curIdx, rb), dDone = doneTo > ra ? dPath(ra, doneTo, y0, H) : '';
      const road = '<svg class="cc-road" style="bottom:' + y0.toFixed(0) + 'px;height:' + H.toFixed(0) + 'px;width:' + WW + 'px" viewBox="0 0 ' + WW + ' ' + H.toFixed(0) + '" aria-hidden="true">' +
        '<path class="r-dsh" d="' + dAll + '"/><path class="r-dot" d="' + dAll + '"/>' +
        (dDone ? '<path class="r-dsh done" d="' + dDone + '"/><path class="r-dot done" d="' + dDone + '"/>' : '') +
      '</svg>';

      // marcos das fases: ao lado do estágio, algo que representa a novidade daquela fase (chefe, bicho, mecânica)
      const mk = new Map();
      for (let i = a; i <= b && i < totalLevels; i++) { const m = markerOf(LEVELS[i]); if (m) mk.set(i, m); }
      // cenário: no lado livre de cada trecho, alternando objetos e bichos nos pedestais
      let deco = '';
      const every = lite ? 2 : 1;
      for (let i = a; i < b; i += every) {
        if (i === a || i === b - 1) continue; // perto das divisas ficam a placa e a travessia
        if (mk.has(i) || mk.has(i + 1)) continue; // o marco da fase ocupa esse lado
        const m = roadAt(i + 0.5), cx = m[0] - ox;
        const left = cx > w * 0.5, free = left ? cx - RW / 2 - 10 : w - cx - RW / 2 - 10;
        const k = i - a, beast = k % 5 === 2;
        const list = beast ? CC.beasts[th] : CC.props[th];
        const name = list[Math.floor(k / (beast ? 5 : 1)) % list.length];
        if (free < 64) continue;
        const sz = Math.min(beast ? 100 : 128, free * 1.02, w * 0.34);
        const x = left ? ox + Math.max(sz * 0.5 - 8, free - sz * 0.62) : ox + w - Math.max(sz * 0.5 - 8, free - sz * 0.62);
        const flip = !beast && (k % 4 === 3) ? ' flip' : '';
        deco += at(x, m[1] - sz * 0.32, img(name, 'cc-prop' + flip + (beast ? ' beast' : ''), 'width:' + sz.toFixed(0) + 'px'), 'deco', 2);
        if (!lite && !beast && k % 3 === 1) { // segundo objeto menor do outro lado, para encher como no Candy Crush
          const m2 = roadAt(i + 0.15), c2 = m2[0] - ox, l2 = c2 > w * 0.5, f2 = l2 ? c2 - RW / 2 - 8 : w - c2 - RW / 2 - 8;
          if (f2 > 70) {
            const s2 = Math.min(84, f2 * 0.8), x2 = l2 ? ox - s2 * 0.15 + s2 * 0.5 : ox + w + s2 * 0.15 - s2 * 0.5;
            deco += at(x2, m2[1] - s2 * 0.3, img(CC.props[th][(k + 1) % CC.props[th].length], 'cc-prop small' + (k % 2 ? ' flip' : ''), 'width:' + s2.toFixed(0) + 'px'), 'deco', 1);
          }
        }
      }
      for (const [i, name] of mk) {
        const p = P(i), q0 = P(i - 1), q1 = P(Math.min(i + 1, NL - 1));
        let nx = -(q1[1] - q0[1]), ny = q1[0] - q0[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        if ((nx > 0) !== (p[0] - ox < w * 0.5)) { nx = -nx; ny = -ny; } // para o lado com mais espaço
        ny *= 0.35; { const l2 = Math.hypot(nx, ny); nx /= l2; ny /= l2; }
        const sz = Math.min(76, w * 0.19), dd = nsPx * 0.62 + sz * 0.5;
        deco += at(p[0] + nx * dd, p[1] + ny * dd - sz * 0.42, img('m-' + name, 'cc-prop mark', 'width:' + sz.toFixed(0) + 'px'), 'deco mark', 3);
      }
      // objetos grandes na sobra lateral (aparecem com a curvatura do planeta)
      if (!still) for (let i = a + 1; i < b; i += 3) {
        const m = roadAt(i + 0.3), s = Math.min(170, ox * 0.95);
        if (s < 60) break;
        deco += at(ox * 0.45, m[1], img(CC.props[th][i % CC.props[th].length], 'cc-prop side', 'width:' + s.toFixed(0) + 'px'), 'deco', 1);
        deco += at(WW - ox * 0.45, m[1] + stepY * 1.4, img(CC.props[th][(i + 1) % CC.props[th].length], 'cc-prop side flip', 'width:' + s.toFixed(0) + 'px'), 'deco', 1);
      }
      // divisa: travessia (ponte, escada, rio) ou o portão "Em breve" depois da última fase real
      if (z > 0 && a < NL) {
        const mid = roadAt(a - 0.5), sw = Math.min(w * 0.7, 300);
        if (z === nW) {
          const gw = Math.min(140, w * 0.34);
          deco += at(mid[0], mid[1] - gw * 0.75, img('i-portao', 'cc-gate', 'width:' + gw.toFixed(0) + 'px'), 'gate', 6);
          deco += at(ox + w / 2, mid[1] + gw * 0.42, '<div class="cc-soon"><strong>' + T('map.cc.soon') + '</strong><small>' + T('map.theme' + (th + 1)) + ' · ' + T('map.soon.sub') + '</small></div>', 'soon', 34);
        } else {
          deco += at(mid[0], mid[1] - sw * 0.27, img(CC.sets[(z - 1) % CC.sets.length], 'cc-set', 'width:' + sw.toFixed(0) + 'px'), 'set', 5);
        }
        // placa da zona no lado livre do 1º estágio (no portão o nome já vai na placa Em breve)
        if (z !== nW) {
        const p = P(a), cx = p[0] - ox, left = cx > w * 0.5, free = (left ? cx : w - cx) - nsPx * 0.7 - 6;
        const pw = Math.max(118, Math.min(170, free));
        const sx = left ? ox + Math.max(pw / 2 + 4, cx - nsPx * 0.7 - 6 - pw / 2) : ox + Math.min(w - pw / 2 - 4, cx + nsPx * 0.7 + 6 + pw / 2);
        deco += at(sx, p[1] - 22, '<div class="cc-sign" style="width:' + pw.toFixed(0) + 'px"><span data-t="level">' + T('level') + ' ' + (z + 1) + '</span><strong>' + T('map.theme' + (th + 1)) + '</strong></div>', 'sign', 33);
        }
      }
      // fases
      let nodes = '';
      for (let i = a; i <= b; i++) {
        const id = i + 1, real = i < totalLevels, L = real ? LEVELS[i] : null, st = real ? save.stars[id] || 0 : 0;
        const locked = !real || id > save.unlocked, current = real && id === save.unlocked && !st;
        const stateName = locked ? 'bloqueada' : current ? 'atual' : (save.hardBest[id] || (L.boss && st > 0)) ? 'dificil' : 'normal';
        const cls = 'node simple art-v2 state-' + stateName + (st ? ' done' : '') + (L && L.boss ? ' boss' : '') + (locked ? ' locked' : '') + (current ? ' current' : '') + (real ? '' : ' future');
        const starsHtml = st > 0 ? '<span class="node-stars" aria-hidden="true">' + [1, 2, 3].map((k) => '<i class="' + (k <= st ? 'on' : '') + '">★</i>').join('') + '</span>' : '';
        const badge = L && L.boss ? img(st === 3 ? 'i-coroa' : 'i-caveira', 'cc-badge ' + (st === 3 ? 'crown' : 'skull'), '') : (st === 3 && save.hardBest[id] ? img('i-coroa', 'cc-badge crown', '') : '');
        const p = P(i);
        nodes += at(p[0], p[1], '<button type="button" class="' + cls + '" data-id="' + id + '"' + (locked ? ' disabled' : '') +
          ' aria-label="' + T('level') + ' ' + id + (locked ? ' (' + T('map.locked') + ')' : '') + '">' + nodeFace(id, stateName) + starsHtml + badge + (locked && real ? lock : '') + '</button>', 'n', current ? 40 : 20);
      }
      return { ground, road, deco, nodes };
    };

    const tagZ = (s, z) => s.replace(/<(div|svg) class="(cc-ground|cc-road|cc-at)/g, '<$1 data-z="' + z + '" class="$2');
    let zMax = zoneOf(NL - 1);
    const parts = { ground: '', road: '', deco: '', nodes: '' };
    for (let z = 0; z <= zMax; z++) { const r = zoneHtml(z); for (const k in parts) parts[k] += tagZ(r[k], z); }
    const mist = '<div class="cc-mist" style="bottom:' + zoneMid(nW).toFixed(0) + 'px"></div>';
    // Chão, estrada e névoa ficam no plano que gira (o "planeta"). Objetos, bichos, placas, fases e o pino ficam de pé
    // num quadro por cima (dentro da rolagem), reposicionados pela mesma projeção: assim as fases nunca ficam atrás
    // de um objeto e o toque/arrasto continua rolando o mapa.
    let board = scroll.querySelector('.cc-board');
    if (tilt) {
      if (!board) { board = document.createElement('div'); board.className = 'cc-board'; scroll.insertBefore(board, inner); }
      board.style.height = h + 'px';
      board.style.marginBottom = -h + 'px';
      board.hidden = false;
      inner.innerHTML = '';
      board.innerHTML = '<div class="cc-layer decos">' + parts.deco + '</div><div class="map-pan nodes cc-layer">' + parts.nodes + '</div><div class="cc-pin-wrap"></div>';
    } else {
      if (board) { board.hidden = true; board.innerHTML = ''; }
      board = inner;
      inner.innerHTML = '<div class="cc-layer ground">' + parts.ground + '</div>' + '<div class="cc-layer roads">' + parts.road + '</div>' +
        '<div class="cc-layer decos">' + parts.deco + '</div>' + mist + '<div class="map-pan nodes cc-layer">' + parts.nodes + '</div><div class="cc-pin-wrap"></div>';
    }

    // ---- pino do jogador (avatar escolhido na Loja ou o explorador) ----
    const face = '<img class="cc-face exp" alt="" src="' + pfSrc(myAv(), false) + '">';
    const pin = document.createElement('div');
    pin.className = 'cc-at cc-pin';
    pin.dataset.k = 900;
    pin.setAttribute('aria-hidden', 'true');
    pin.innerHTML = '<div class="cc-pin-body"><img class="cc-pin-frame" alt="" src="' + CC.dir + 'i-pino.webp">' + face + '</div>';
    board.querySelector('.cc-pin-wrap').appendChild(pin);

    // ---- câmera e curvatura ----
    const camTop = (yb) => Math.max(0, Math.min(mapH - h, yTop(yb) - h * 0.62));
    const setTop = (y, smooth) => { if (smooth && !still) scroll.scrollTo({ top: y, behavior: 'smooth' }); else scroll.scrollTop = y; };
    // ---- 03/12 (Moa): o mundo é uma ESFERA que gira com a rolagem ----
    // Modelo: o chão (zonas + estrada) é enrolado num globo de raio R visto de frente. A linha "âncora" perto do pé
    // da tela é a frente do globo; subindo, o chão curva para trás até o horizonte, que vai chegando conforme avança.
    // O chão é pintado em pedaços (chunks) num canvas fora da tela e desenhado em faixas, cada faixa na altura e na
    // largura que a esfera dá. Objetos, bichos e fases são "papelão": longe ficam deitados (achatados como o chão) e,
    // ao chegar na frente, levantam e ficam em pé. Tudo 2D (drawImage + transform), leve para Android fraco.
    const G = { on: !!tilt };
    const mL = (fullW - WW) / 2;
    let bbs = [];
    const collect = () => { bbs = [...board.querySelectorAll('.cc-at')].map((el) => ({ el, x: +el.dataset.x, y: +el.dataset.y, k: +(el.dataset.k || 0), on: true, lie: !el.classList.contains('n') && !el.classList.contains('cc-pin') })); };
    if (G.on) {
      G.A = h * 0.86;                                  // linha da frente do globo (tela)
      G.P = h * 2.6;                                   // distância da câmera
      G.R = h * 0.92;                                   // raio do globo: mostra ~1,2 tela de mundo até o horizonte
      G.yOf = (ph) => G.A - G.R * Math.sin(ph) * G.P / (G.P + G.R * (1 - Math.cos(ph)));
      G.sOf = (ph) => G.P / (G.P + G.R * (1 - Math.cos(ph)));
      // horizonte = ponto mais alto que a esfera mostra
      let phH = 0, yH = G.A;
      for (let ph = 0; ph < 1.6; ph += 0.002) { const y = G.yOf(ph); if (y < yH) { yH = y; phH = ph; } }
      G.phH = phH; G.yH = yH;
      let phMin = 0; while (G.yOf(phMin) < h + 6 && phMin > -1) phMin -= 0.002;
      // faixas de ~3px na tela (mais finas não melhoram nada; mais grossas aparecem degraus)
      G.bands = [];
      let a = phMin, ya = G.yOf(a);
      for (let ph = phMin; ph <= phH; ph += 0.0004) {
        const y = G.yOf(ph);
        if (ya - y >= 3 || ph + 0.0004 > phH) { G.bands.push({ d0: a * G.R, d1: ph * G.R, y0: ya, y1: y, s: G.sOf((a + ph) / 2) }); a = ph; ya = y; }
      }
      G.Rc = fullW * 0.62;                             // silhueta curva do globo (arco do horizonte)
      G.dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
      G.rs = Math.min(window.devicePixelRatio || 1, 1.25); // resolução dos pedaços do chão
      G.CH = 1024; G.cache = new Map();
      board.insertAdjacentHTML('afterbegin', '<canvas class="cc-globe" aria-hidden="true"></canvas>');
      G.cv = board.querySelector('.cc-globe');
      G.cv.width = Math.round(fullW * G.dpr); G.cv.height = Math.round(h * G.dpr);
      G.cv.style.width = fullW + 'px'; G.cv.style.height = h + 'px';
      G.ctx = G.cv.getContext('2d');
      // imagens do chão e da estrada (se ainda não carregaram, o pedaço é refeito quando chegarem)
      G.img = {};
      const load = (k, src) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { G.cache.clear(); bend(); }; im.src = src; G.img[k] = im; };
      CC.tiles.forEach((t) => load(t, CC.dir + 'chao-' + t + '.webp'));
      load('road', CC.dir + 'estrada.webp');
    }
    const ready = (im) => im && im.complete && im.naturalWidth > 0;
    // pinta um pedaço do mundo (yb de k*CH até (k+1)*CH, medido de baixo pra cima)
    const paintChunk = (k) => {
      const CH = G.CH, rs = G.rs, c = document.createElement('canvas');
      c.width = Math.round(WW * rs); c.height = Math.round(CH * rs);
      const x = c.getContext('2d');
      x.scale(rs, rs);
      const y0 = k * CH, y1 = y0 + CH, Y = (yb) => y1 - yb;
      x.fillStyle = '#24402f'; x.fillRect(0, 0, WW, CH);
      const tileW = w * 1.45;
      const drawZone = (z, b0, b1, alpha) => {
        const im = G.img[CC.tiles[themeOf(z)]]; if (!ready(im)) return;
        const lo = Math.max(b0, y0), hi = Math.min(b1, y1); if (hi <= lo) return;
        const tH = tileW * im.naturalHeight / im.naturalWidth;
        x.save(); x.globalAlpha = alpha; x.beginPath(); x.rect(0, Y(hi), WW, hi - lo); x.clip();
        const n = Math.ceil((WW / 2) / tileW) + 1;
        for (let r = Math.floor(lo / tH); r * tH < hi; r++) {
          for (let j = -n; j <= n; j++) {
            const tx = WW / 2 - tileW / 2 + j * tileW, ty = Y((r + 1) * tH);
            if (j & 1) { x.save(); x.translate(tx + tileW, ty); x.scale(-1, 1); x.drawImage(im, 0, 0, tileW, tH + 0.5); x.restore(); }
            else x.drawImage(im, tx, ty, tileW, tH + 0.5);
          }
        }
        x.restore();
      };
      for (let z = 0; z <= zMax; z++) {
        const a = zoneFrom(z); if (a >= NL) break;
        const b = Math.min(zoneTo(z), NL - 1);
        const g0 = z === 0 ? -400 : zoneMid(z) - 150, g1 = b + 1 < NL ? zoneMid(z + 1) + 150 : mapH + 400;
        if (g1 < y0 || g0 > y1) continue;
        if (z === 0) { drawZone(z, g0, g1, 1); continue; }
        const F = 260, n = 13;
        for (let q = 0; q < n; q++) drawZone(z, g0 + (F * q) / n, g0 + (F * (q + 1)) / n, (q + 0.5) / n);
        drawZone(z, g0 + F, g1, 1);
      }
      // estrada (mesma curva das fases)
      const iA = Math.max(-1, Math.floor(((y0 - botPad) / stepY)) - 3), iB = Math.min(NL - 1, Math.ceil((y1 - botPad) / stepY) + 2);
      let i0 = 0; while (i0 < NL - 2 && ptY(i0 + 1) < y0 - RW * 2) i0++;
      let i1 = i0; while (i1 < NL - 1 && ptY(i1) < y1 + RW * 2) i1++;
      if (iA > iB) i0 = i1; // nada
      const L = (p) => [p[0], Y(p[1])];
      // 03/12 (Moa): pontilhado só ENTRE os estágios — nada abaixo da fase 1 e nada por baixo dos botões/estrelas.
      // Cada trecho é amostrado e recortado em volta do botão (círculo) e da faixa das 3 estrelas abaixo dele.
      const nodeClear = (w2, c) => {
        const r = nsPx * 0.56, dx = w2[0] - c[0], dy = w2[1] - c[1];
        if (dx * dx + dy * dy < r * r) return true;
        return dy < 0 && dy > -(nsPx * 0.54 + 26) && Math.abs(dx) < nsPx * 0.46;
      };
      const roadRuns = (a2, b2) => {
        const runs = [];
        for (let i = a2; i < b2; i++) {
          const s = seg(i), n0 = P(i), n1 = P(i + 1);
          let run = [];
          for (let k = 0; k <= 22; k++) {
            const p = bez(s, k / 22);
            const skip = nodeClear(p, n0) || nodeClear(p, n1);
            if (skip) { if (run.length > 1) runs.push(run); run = []; }
            else run.push(L(p));
          }
          if (run.length > 1) runs.push(run);
        }
        return runs;
      };
      const strokeRuns = (runs, col, wd, lift) => {
        x.save(); x.lineCap = 'round'; x.setLineDash([0, 17]); x.lineDashOffset = 0;
        x.strokeStyle = col; x.lineWidth = wd; if (lift) x.translate(0, lift);
        for (const run of runs) { x.beginPath(); x.moveTo(run[0][0], run[0][1]); for (let k = 1; k < run.length; k++) x.lineTo(run[k][0], run[k][1]); x.stroke(); }
        x.restore();
      };
      if (i1 > i0) {
        const all = roadRuns(i0, i1), dTo = Math.min(curIdx, i1);
        strokeRuns(all, 'rgba(0,0,0,.35)', 10.5, 2.5);
        strokeRuns(all, 'rgba(255,255,255,.62)', 7.5, 0);
        if (dTo > i0) {
          const dn = roadRuns(i0, dTo);
          strokeRuns(dn, 'rgba(60,35,0,.45)', 11, 2.5);
          strokeRuns(dn, '#fff6d8', 8.5, 0);
        }
      }
      // névoa do território futuro (depois do portão)
      const gm = zoneMid(nW);
      if (gm < y1) { const lo = Math.max(gm, y0); const gr = x.createLinearGradient(0, Y(gm), 0, Y(gm + 260)); gr.addColorStop(0, 'rgba(26,14,48,0)'); gr.addColorStop(1, 'rgba(26,14,48,.42)'); x.fillStyle = gr; x.fillRect(0, 0, WW, Y(lo)); }
      return c;
    };
    const chunk = (k) => {
      let c = G.cache.get(k);
      if (!c) { c = paintChunk(k); G.cache.set(k, c); if (G.cache.size > 5) G.cache.delete(G.cache.keys().next().value); }
      else { G.cache.delete(k); G.cache.set(k, c); }
      return c;
    };
    // desenha o globo para a câmera atual
    const drawGlobe = (ybA) => {
      const ctx = G.ctx, dpr = G.dpr, cx = fullW / 2, CH = G.CH, rs = G.rs;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, fullW, h);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, G.yH + G.Rc, G.Rc, 0, Math.PI * 2); ctx.rect(0, G.yH + G.Rc, fullW, h); ctx.clip();
      for (const b of G.bands) {
        let lo = ybA + b.d0, hi = ybA + b.d1;
        const dw = WW * b.s, dx = cx - (WW / 2) * b.s;
        // a faixa pode cruzar a divisa de dois pedaços
        while (hi > lo) {
          const k = Math.floor(lo / CH), top = Math.min(hi, (k + 1) * CH), c = chunk(k);
          const f0 = (lo - (ybA + b.d0)) / (b.d1 - b.d0 || 1), f1 = (top - (ybA + b.d0)) / (b.d1 - b.d0 || 1);
          const sy0 = b.y0 + (b.y1 - b.y0) * f0, sy1 = b.y0 + (b.y1 - b.y0) * f1;
          ctx.drawImage(c, 0, ((k + 1) * CH - top) * rs, WW * rs, (top - lo) * rs, dx, sy1, dw, sy0 - sy1 + 0.6);
          lo = top;
        }
      }
      // longe = acinzentado + neblina; perto = cor plena
      const FH = h * 0.5;
      const gs = ctx.createLinearGradient(0, G.yH, 0, G.yH + FH);
      gs.addColorStop(0, 'rgba(128,128,128,.9)'); gs.addColorStop(0.55, 'rgba(128,128,128,.35)'); gs.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = gs; ctx.fillRect(0, G.yH, fullW, FH);
      const gr = ctx.createLinearGradient(0, G.yH, 0, G.yH + FH);
      gr.addColorStop(0, 'rgba(222,232,246,.82)'); gr.addColorStop(0.3, 'rgba(222,232,246,.42)'); gr.addColorStop(0.7, 'rgba(222,232,246,.1)'); gr.addColorStop(1, 'rgba(222,232,246,0)');
      ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = gr; ctx.fillRect(0, G.yH, fullW, FH);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath(); ctx.arc(cx, G.yH + G.Rc, G.Rc, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = 'rgba(200,255,240,.35)'; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    };
    // posição de um ponto do mundo no globo: tela (X, Y), escala e quanto o chão ali está achatado
    const project = (b, ybA) => {
      const ph = (b.y - ybA) / G.R;
      const vis = ph < G.phH - 0.10 && ph > -1;
      let X = 0, Y = 0, s = 1;
      if (vis) { s = G.sOf(ph); Y = G.yOf(ph); }
      const isNode = !b.lie;
      const isPin = b.el.classList.contains('cc-pin');
      if (vis && isNode) s = Math.max(s, isPin ? 0.58 : 0.64);
      if (vis) X = fullW / 2 + (mL + b.x - fullW / 2) * s;
      const inDisc = vis && (Y > G.yH + G.Rc || (X - fullW / 2) ** 2 + (Y - G.yH - G.Rc) ** 2 < G.Rc * G.Rc) && Y > -200 && Y < h + 220 && X > -260 && X < fullW + 260;
      if (inDisc !== b.on) { b.on = inDisc; b.el.style.display = inDisc ? '' : 'none'; }
      if (!inDisc) return null;
      // papelão: longe fica deitado (achatado como o chão ali), perto levanta e fica em pé
      const e = 0.002, fl = (G.yOf(ph - e) - G.yOf(ph + e)) / (2 * e * G.R) / G.sOf(ph); // achatamento do chão (1 = de frente)
      const far = Math.max(0, Math.min(1, (ph - 0.16) / 0.5)), lie = far * far * (3 - 2 * far);
      const sy = b.lie ? s * (1 + (fl - 1) * lie) : isNode ? s * Math.max(0.72, 1 + (fl - 1) * lie * 0.55) : s;
      return { b, X, Y, s, sy, isNode, isPin };
    };
    const applyP = (p) => {
      const b = p.b;
      b.el.style.transform = 'translate(' + p.X.toFixed(1) + 'px,' + p.Y.toFixed(1) + 'px) scale(' + p.s.toFixed(3) + ',' + Math.max(0.04, p.sy).toFixed(3) + ')';
      b.el.style.zIndex = b.k >= 20 ? 2000 + b.k : Math.round(p.Y + 400);
      const fq = (p.Y - G.yH) / h, fog = b.el.classList.contains('cc-pin') ? 0 : fq < 0.1 ? 3 : fq < 0.2 ? 2 : fq < 0.32 ? 1 : 0;
      if (fog !== b.fog) { if (b.fog) b.el.classList.remove('fog' + b.fog); if (fog) b.el.classList.add('fog' + fog); b.fog = fog; }
    };
    let bendRaf = 0;
    const bendNow = () => {
      bendRaf = 0;
      if (!G.on) return;
      const ybA = mapH - (scroll.scrollTop + G.A);
      drawGlobe(ybA);
      const recs = [];
      for (const b of bbs) { const p = project(b, ybA); if (p) recs.push(p); }
      // near the horizon the sphere squeezes rows more than the button: keep a minimum screen gap
      const ns = recs.filter((p) => p.isNode && !p.isPin).sort((a, b) => b.Y - a.Y);
      for (let i = 1; i < ns.length; i++) {
        const near = ns[i - 1], cur = ns[i];
        const sc = Math.max(near.s, cur.s), sy = Math.max(near.sy, cur.sy);
        const gap = nsPx * sy + 15 * sc;
        if (cur.Y > near.Y - gap) cur.Y = near.Y - gap;
      }
      for (const p of recs) {
        if (p.isNode && p.Y < G.yH + 6) { p.b.on = false; p.b.el.style.display = 'none'; continue; }
        applyP(p);
      }
    };
    const bend = () => { if (G.on && !bendRaf) bendRaf = requestAnimationFrame(bendNow); };
    let pinAt = curIdx;
    const pinB = () => bbs.find((b) => b.el === pin);
    const placePin = (f) => {
      const p = roadAt(Math.min(f, NL - 1.001)), yb = p[1] + nsPx * 0.42;
      pin.dataset.x = p[0].toFixed(1); pin.dataset.y = yb.toFixed(1);
      if (G.on) { const b = pinB(); if (b) { b.x = p[0]; b.y = yb; } }
      else { pin.style.left = p[0].toFixed(1) + 'px'; pin.style.bottom = yb.toFixed(1) + 'px'; }
      return p;
    };
    if (G.on) collect();

    // ---- território sem fim: quando a câmera chega perto do topo, entram mais fases (a tela não pula) ----
    const grow = () => {
      if (NL >= MAXL || scroll.scrollTop > h * 1.6) return;
      const oldH = mapH, z0 = zMax;
      NL = Math.min(MAXL, NL + CC.CHUNK);
      mapH = ptY(NL - 1) + stepY * 3;
      zMax = zoneOf(NL - 1);
      // a última zona aberta é redesenhada inteira (ganhou fases); as novas entram depois
      const layers = ['ground', 'roads', 'decos', 'nodes'].map((k) => (k === 'ground' || k === 'roads' ? inner : board).querySelector(k === 'nodes' ? '.map-pan.nodes' : '.cc-layer.' + k));
      inner.querySelectorAll('[data-z="' + z0 + '"]').forEach((e) => e.remove());
      if (board !== inner) board.querySelectorAll('[data-z="' + z0 + '"]').forEach((e) => e.remove());
      let add = { ground: '', road: '', deco: '', nodes: '' };
      for (let z = z0; z <= zMax; z++) { const r = zoneHtml(z); for (const k in add) add[k] += tagZ(r[k], z); }
      inner.style.height = mapH + 'px';
      if (!G.on) { layers[0].insertAdjacentHTML('beforeend', add.ground); layers[1].insertAdjacentHTML('beforeend', add.road); } else G.cache.clear();
      layers[2].insertAdjacentHTML('beforeend', add.deco); layers[3].insertAdjacentHTML('beforeend', add.nodes);
      scroll.scrollTop += mapH - oldH;
      if (G.on) { collect(); placePin(pinAt); bend(); }
    };
    // ---- cabeçalho (Fase N + estrelas) e Configurações (03/12: o Moa trocou o Seguir pela engrenagem) ----
    mapSettingsButton();
    const starsOfWorld = (wi) => { const wd = WORLDS[wi]; if (!wd) return 0; let sum = 0; for (let i = wd.from; i <= wd.to; i++) sum += save.stars[i] || 0; return sum; };
    let lastVis = -1;
    const sync = () => {
      bend();
      grow();
      const midYb = mapH - (scroll.scrollTop + h * 0.5);
      let vi = 0; while (vi + 1 < NL && ptY(vi + 1) < midYb) vi++;
      const vz = zoneOf(vi);
      if (vz !== lastVis) {
        lastVis = vz;
        const mt = document.querySelector('.map-title'), st = mt && mt.querySelector('strong');
        // 03/12 (Moa): sem "FASE N" no topo — o nome da região é o título (a contagem de fases nunca aparece)
        if (mt) { mt.classList.add('only-phase'); if (st) { st.removeAttribute('data-t'); st.textContent = T('map.theme' + (themeOf(vz) + 1)); st.style.fontSize = ''; fitText(st, 9); } }
        $('mapStars').textContent = vz < nW ? starsOfWorld(vz) : 0;
      }
    };
    scroll.onscroll = sync;
    if ($('mapNav')) $('mapNav').hidden = true;
    const back = $('mapBack');
    if (back) back.classList.remove('on');

    // ---- chegada: o pino anda da fase anterior até a nova (a câmera acompanha) ----
    let from = save.fogShown == null ? curIdx : Math.min(curIdx, save.fogShown);
    if (curIdx - from > 3) from = curIdx - 1;
    pinAt = from;
    placePin(from);
    requestAnimationFrame(() => {
      setTop(camTop(ptY(from)));
      sync();
      if (from < curIdx) {
        const t0 = performance.now() + (still ? 0 : 450), dur = still ? 0 : 950 * (curIdx - from);
        const expImg = pin.querySelector('.cc-face.exp');
        pin.classList.add('walk');
        const walkId = (buildMap.walk = (buildMap.walk || 0) + 1);
        const step = (now) => {
          if (walkId !== buildMap.walk || !pin.isConnected) return;
          const k = dur ? Math.max(0, Math.min(1, (now - t0) / dur)) : 1;
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          pinAt = from + (curIdx - from) * e;
          const p = placePin(pinAt);
          if (!still) { scroll.scrollTop = camTop(p[1]); bendNow(); }
          if (expImg && !still) expImg.src = 'assets/mapa/explorador/anda' + (1 + (Math.floor(now / 140) % 3)) + '.png';
          if (k < 1) requestAnimationFrame(step);
          else {
            pin.classList.remove('walk');
            save.fogShown = Math.max(save.fogShown || 0, curIdx); persist(); // só conta como visto quando o pino chega
            if (expImg) expImg.src = 'assets/mapa/explorador/parado.png';
            Sound.play('idol');
            const cur = inner.querySelector('.node[data-id="' + lastId + '"]');
            if (cur) { cur.classList.add('arrive'); setTimeout(() => cur.classList.remove('arrive'), 900); }
          }
        };
        requestAnimationFrame(step);
      } else if ((save.fogShown || 0) < curIdx) { save.fogShown = curIdx; persist(); }
    });

    $('mapStarIc').src = ART.icon('star', 44);
    $('mapCoinIc').src = COIN_IMG;
    $('mapEnergyIc').src = ART.icon('sun', 64);
    mapChestIcon();
    paintWallet();
    mapa.style.setProperty('--map-controls-width', Math.min(fullW, Math.max(w, 420)) + 'px');
    mapa.style.setProperty('--map-head-height', Math.ceil(mapa.querySelector('.map-head').getBoundingClientRect().height) + 'px');
    inner.onclick = null;
    scroll.onclick = (ev) => {
      const b = ev.target.closest('.node');
      if (!b || b.disabled || b.classList.contains('locked')) return;
      Sound.init(); Sound.play('click'); openPre(+b.dataset.id);
    };
  }
  $('btnShop').onclick = () => { Sound.init(); openShop(); };
  $('btnEnergy').onclick = () => { Sound.init(); Sound.play('click'); openEnergy(() => {}, () => {}); };
  if ($('btnMapMissions')) $('btnMapMissions').onclick = () => { Sound.init(); Sound.play('click'); chalTab = 'missions'; openChallenges(); };
  // ---------- laço principal ----------
  let last = performance.now(), lastDt = 0.016;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t; lastDt = dt;
    stepTime(dt);
    update(dt);
    if (f1 && f1.uma && (scene !== 'play' || level !== f1.L)) f1Close(); // saiu da fase: tira o tabuleiro do módulo
    draw();
    probeGfx(dt);
    // a dica do tutorial some se o jogador sair da fase, e acompanha o tabuleiro se a tela mudar de tamanho
    if (tutTip) { if (scene !== 'play' || (!firstLesson() && !tutorialMove && !(f1 && tutTip.classList.contains('f1-tip')))) hideTutorialTip(); else placeTutorialTip(); }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { layout(); if (scene === 'map') buildMap(); });
  // 23/11 (testador no Android): saiu do app na janela da Fase 4 pra mandar print e voltou no menu. O jogo não muda de tela
  // ao esconder; quem zera é o Android, que encerra o app em segundo plano e ao voltar a página recarrega do zero (boot abre
  // o menu). Agora guarda onde o jogador estava ao sair e o boot volta pro mapa / janela da fase se foi há menos de 30 min.
  const RESUME_KEY = 'lr.resumeAt', RESUME_MAX = 30 * 60e3;
  function saveResume() {
    let at = null;
    const pre = modalOpen() && $('modalCard').classList.contains('pre') && preOpen;
    if (pre) at = { pre: preOpen.id, hard: preOpen.hard };
    else if (scene === 'map') at = {};
    else if (scene === 'play' && level && Number.isInteger(level.id) && !level.run) at = { pre: level.id, hard: !!level.hard };
    if (at) { at.t = Date.now(); lsSet(RESUME_KEY, JSON.stringify(at)); } else lsSet(RESUME_KEY, '');
  }
  function takeResume() {
    let at = null;
    try { at = JSON.parse(lsGet(RESUME_KEY) || 'null'); } catch (e) {}
    lsSet(RESUME_KEY, '');
    if (!at || !(Date.now() - at.t < RESUME_MAX) || (at.pre != null && !(Number.isInteger(at.pre) && at.pre >= 1 && at.pre <= Math.min(save.unlocked, LEVELS.length)))) return false;
    if (at.pre === 1 && isNewPlayer()) return false; // Jogar retoma a primeira fase sem passar pelo mapa.
    openMap(); if (at.pre != null) openPre(at.pre, at.hard);
    return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { saveResume(); Sound.pause(); scheduleNotes(); cloudPush(true); } else { lsSet(RESUME_KEY, ''); cloudPush(true); Sound.resume(); if (scene === 'map') paintEnergy(); } syncMapAttention(); });
  document.addEventListener('visibilitychange', () => {
    energiaInfinita.invalidar();
    if (!document.hidden && ENERGY_ON && INFINITE_ON) sincronizarEnergia();
  });
  if (ENERGY_ON && INFINITE_ON) {
    const precisaHoraEnergia = () => !!save.energiaInfinitaAte || Object.values(save.energiaInfinitaEventos || {}).some((e) => e && !e.ate);
    if (precisaHoraEnergia()) sincronizarEnergia();
    setInterval(() => { if (!document.hidden && precisaHoraEnergia()) sincronizarEnergia(); }, 30000);
  }
  document.addEventListener('pause', saveResume); // evento do Capacitor quando o app vai pro segundo plano
  window.addEventListener('pagehide', () => { saveResume(); if (scene === 'play' && !runEnded) abandonRun('pagehide'); });
  window.addEventListener('popstate', () => { if (tutState.open) { tutState.pushed = false; closeTutorial(true); } });
  document.addEventListener('backbutton', (e) => { if (!tutState.open) return; if (e && e.preventDefault) e.preventDefault(); closeTutorial(false); });
  window.addEventListener('keydown', (e) => {
    if (scene === 'tutorial') {
      if (e.key === 'Escape') { Sound.play('click'); closeTutorial(false); }
      else if (e.key === 'ArrowRight') tutStep(1);
      else if (e.key === 'ArrowLeft') tutStep(-1);
      return;
    }
    if (e.key === 'Escape') { if (modalOpen() && $('modalCard').querySelector('#mResume')) closeModal(); else openPause(); }
  });
  Ads.setHooks({ pause: () => Sound.pause(), resume: () => Sound.resume(), quiet: () => LR.adsQuiet(save, Date.now()), holdMenu: () => isNewPlayer() || welcomeHold });
  window.addEventListener('lr:adprivacy', () => { if (scene === 'menu') paintMenu(); });

  // atalho de teste automático: avança o relógio do jogo sem depender da tela (aba escondida não anima)
  window.__lr = {
    async step(sec) {
      for (let t = 0; t < sec; t += 1 / 60) {
        stepTime(1 / 60); update(1 / 60);
        for (let k = 0; k < 6; k++) await null; // deixa as etapas assíncronas andarem
      }
      draw();
    },
    swap(a, b) { if (!busy) trySwap(a, b); },
    get state() { return state; }, get busy() { return busy; }, get scene() { return scene; },
    get save() { return save; }, get tutorialMove() { return tutorialMove; }, openPre, startLevel, openRelics, openChallenges, openRecordNudge, openAccount, startRun, openChampions, openShop, openTutorial, closeTutorial, showUpdateNotice,
    findMove() { return state && LR.findMove(state); },
  };

  function startWebPay() {
    if (APP || MESA_ACCOUNT || !window.LRPay) return;
    LRPay.start({
      api: CLOUD_API, lang: () => I18N.lang, session: () => cloud && cloud.session, sync: () => cloudPush(true),
      notify: (msg) => showPraise(msg, 'info'), login: () => openAccount(() => openShop(null, 'diamonds')), refresh() {},
    });
  }
  function boot() {
    applySkins();
    layout();
    // kit de interface pintado: usa URLs blob/webp prontas fora da main thread (evita toDataURL PNG sincrono no boot)
    const UIK = ART.uiImages(), UIU = ART.uiUrls ? ART.uiUrls() : {};
    const hasUiKit = Object.keys(UIK).length > 0;
    for (const k in UIK) { const im = UIK[k]; const url = UIU[k] || (im.toDataURL ? im.toDataURL('image/webp', 0.92) : im.src); document.documentElement.style.setProperty('--ui-' + k, 'url(' + url + ')'); }
    if (hasUiKit) { document.documentElement.classList.add('ui-kit'); setTimeout(() => TEX.applyCss(), 250); }
    else TEX.applyCss();
    const navArt = ART.nodeImg('navarrow');
    if (navArt && $('screen-tutorial')) $('screen-tutorial').style.setProperty('--tut-arrow', 'url(' + navArt + ')');
    else document.querySelectorAll('.tut-nav').forEach((b) => b.classList.add('no-art'));
    try {
      const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (capApp && capApp.addListener) capApp.addListener('backButton', () => {
        const feito = androidBack();
        if (feito === 'menu' && capApp.minimizeApp) capApp.minimizeApp(); // no menu: segundo plano, sem fechar nem perder nada
      });
    } catch (e) {}
    UIART.applyCorners();
    // martelo pintado (15/10): botão de pedra redondo, martelo (aceso quando armado) e selo de pedra com o contador
    if (ART.nodeImg('hbtn')) {
      const hb = $('btnHammer'); hb.classList.add('painted');
      hb.style.setProperty('--h-btn', 'url(' + ART.nodeImg('hbtn') + ')');
      hb.style.setProperty('--h-badge', 'url(' + ART.nodeImg('hbadge') + ')');
      $('hammerIc').src = ART.nodeImg('hham');
      nodeImgObj('hham'); nodeImgObj('hhamon');
    } else $('hammerIc').src = ART.icon('hammer', 80);
    if (!window.ART_DATA) GEM3D.init();
    ART.clearCache();
    LRCarga.fim(); // 100% só com o jogo montado
    Ads.loading(false);
    setTimeout(loadExtra, 900);
    setTimeout(loadWords, 1200);
    const hardLink = /^#dificil(\d+)$/.exec(location.hash || '');
    const m = /^#fase(\d+)$/.exec(location.hash || '');
    if (hardLink && LEVELS[+hardLink[1] - 1]) { openMap(); openPre(+hardLink[1], !!save.stars[+hardLink[1]]); }
    else if (m && LEVELS[+m[1] - 1]) { openMap(); openPre(+m[1]); }
    else if (/^#jogar\d+$/.test(location.hash)) startLevel(+location.hash.slice(6));
    else if (location.hash === '#fxdemo') { startLevel(5); setTimeout(() => { state.grid[3][2].special = 'lineH'; state.grid[5][5].special = 'barrel'; state.grid[6][1] = { id: 9997, kind: 'gem', color: null, special: 'idol', armed: false, vine: false }; setInterval(() => { if (Math.random() < 0.34) blastFx({ special: 'lineH', x: 2, y: 3, area: [] }); else if (Math.random() < 0.5) blastFx({ special: 'barrel', x: 5, y: 5, area: [] }); else blastFx({ special: 'idol', x: 1, y: 6, area: [[0, 0], [3, 1], [6, 2], [4, 7]] }); }, 1400); if (0) setInterval(() => { blastFx({ special: 'lineH', x: 2, y: 3, area: [] }); blastFx({ special: 'barrel', x: 5, y: 5, area: [] }); blastFx({ special: 'idol', x: 1, y: 6, area: [[0, 0], [3, 1], [6, 2], [4, 7]] }); }, 900); }, 1500); }
    else if (/^#evento-/.test(location.hash)) { if (location.hash === '#evento-anton') document.documentElement.classList.add('ev-anton'); startLevel(3); setTimeout(() => { const p3 = I18N.lang === 'pt' && ART.nodeImg('p3'); showPraise(T('praise.3'), p3 ? 'art p3' : '', p3); const b = document.createElement('div'); const ra = I18N.lang === 'pt' && ART.nodeImg('rush'); b.className = 'praise ' + (ra ? 'art rush' : 'banner'); if (ra) b.innerHTML = '<img alt="" src="' + ra + '">'; else b.textContent = T('rush'); b.style.top = '62%'; b.style.animation = 'none'; b.style.transform = 'translate(-50%,-50%)'; document.body.appendChild(b); const a = document.querySelector('.praise:not(.banner)'); if (a) { a.style.animation = 'none'; a.style.transform = 'translate(-50%,-50%)'; a.style.opacity = '1'; a.style.top = '40%'; setTimeout(() => document.body.appendChild(a), 1); } }, 2600); }
    else if (location.hash === '#mapa') openMap();
    else if (/^#tutorial(\d*)$/.test(location.hash)) { const pm = /^#tutorial(\d+)$/.exec(location.hash); openTutorial(pm ? Math.max(0, Math.min(TUT_FULL - 1, +pm[1] - 1)) : 0, true); }
    // #conta / #progresso: janelas de login e do código de progresso (print da moldura, 30/10)
    else if (location.hash === '#conta') openAccount();
    // #maparolaN: mapa com a fase N aberta, rolado meia tela pra baixo (confere a rolagem nativa e o botão de voltar)
    // #mapavoltaN: abre o mapa na fase N e toca de verdade (elementFromPoint) na seta de mundo; anota o título em body[data-teste]
    else if (/^#mapavolta\d+$/.test(location.hash)) { const u = +location.hash.slice(10); save.unlocked = u; save.fogShown = u - 1; for (let i = 1; i < u; i++) save.stars[i] = 1; openMap();
      setTimeout(() => { const wpv = document.querySelector('#mapNext'); if (!wpv) return; const r = wpv.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); document.body.dataset.teste = 'toque em: ' + (el && (el.className || el.id || el.tagName)); el && el.click(); setTimeout(() => { document.body.dataset.teste += ' | titulo: ' + document.querySelector('.map-title strong').textContent; if (/Cenote/.test(document.querySelector('.map-title strong').textContent)) { mapWorld = 0; buildMap(); document.body.dataset.teste += ' | sem cortina: ' + document.querySelector('.map-title strong').textContent + ', fases na tela: ' + document.querySelectorAll('#mapInner .node').length; mapWorld = 1; buildMap(); document.body.dataset.teste += ' | volta ao 2: ' + document.querySelector('.map-title strong').textContent; } }, 2500); }, 4000); }
    else if (/^#maparola\d*$/.test(location.hash)) { const u = +location.hash.slice(9) || 20; save.unlocked = u; save.fogShown = u - 1; for (let i = 1; i < u; i++) save.stars[i] = (i % 3) + 1; openMap(); setTimeout(() => { $('mapScroll').scrollTop += 700; }, 5000); }
    else if (/^#mapademo\d*$/.test(location.hash)) { const u = +location.hash.slice(9) || 7; save.unlocked = u; save.fogShown = u - 2; for (let i = 1; i < u; i++) save.stars[i] = (i % 3) + 1; openMap(); }
    else if (location.hash === '#reliquias') openRelics();
    else if (location.hash === '#desafios') { chalTab = 'chal'; openChallenges(); }
    else if (location.hash === '#missoes') { chalTab = 'missions'; openChallenges(); }
    else if (/^#loja/.test(location.hash)) { const m2 = /^#loja-(\w+)(?:-(\w+))?/.exec(location.hash); if (m2 && m2[2]) { save.skins[{ gems: 'gem', words: 'word', trail: 'trail' }[m2[1]]] = m2[2]; applySkins(); } openMap(); openShop(null, m2 ? m2[1] : null); }
    // #pelesN: fase N com a skin de joia/rastro dada (#peles3-gold-fire), pra print
    else if (/^#peles\d+/.test(location.hash)) { const m2 = /^#peles(\d+)-(\w+)-(\w+)/.exec(location.hash); save.skins.gem = m2[2]; save.skins.trail = m2[3]; applySkins(); startLevel(+m2[1]); let n = 0; const iv = setInterval(() => { if (n === 70) blastFx({ special: 'lineH', x: 3, y: 4, area: [] }); stepTime(0.05); update(0.05); draw(); if (++n > 74) clearInterval(iv); }, 50); }
    else if (/^#anuncio\d+$/.test(location.hash)) { const n = +location.hash.slice(8); startLevel(n); setTimeout(() => { announceLevel(LEVELS[n - 1]); const a = document.querySelector('.announce:last-of-type'); if (a) { a.style.animation = 'none'; a.remove = () => {}; } }, 600); }
    else if (location.hash === '#placardemo') { startLevel(3); setTimeout(() => { state.score = Math.round((level.stars[1] + level.stars[2]) / 2); renderHUD(); }, 900); }
    // #verN: fase N com o laço rodando por timer (pra print no Chrome sem janela)
    else if (/^#ver\d+$/.test(location.hash)) {
      startLevel(+location.hash.slice(4));
      let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50);
    }
    // #entradaN: fase N parada no meio da entrada do chefe (rugido); #garraN: onça dando a garrada
    else if (/^#entrada\d+$/.test(location.hash)) {
      startLevel(+location.hash.slice(8));
      const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (intro && now >= intro.t0 + 0.9) clearInterval(iv); }, 50);
    }
    else if (/^#garra\d+$/.test(location.hash)) {
      startLevel(+location.hash.slice(6));
      let t1 = null; const iv = setInterval(() => {
        if (t1 == null && state && !intro && !busy) { t1 = now; bossAnims[0] = { type: 'claw', t0: now }; }
        stepTime(0.05); update(0.05); draw(); if (t1 != null && now >= t1 + 0.25) clearInterval(iv);
      }, 50);
    }
    // #novademo: Supernova, gosma e Joia de Tempo no tabuleiro; #sapodemo: fase 18 com o sapo (sprites provisórios)
    else if (location.hash === '#novademo') { startLevel(3); setTimeout(() => { const g = state.grid; g[3][3].special = 'nova'; g[5][2].vine = true; g[5][2].slime = 2; g[2][5].vine = true; g[2][5].slime = 1; g[6][5].clock = true; g[1][1].clock = true; }, 700); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 50) clearInterval(iv); }, 50); }
    else if (location.hash === '#aranhademo') { startLevel(20); setTimeout(() => { state.grid[3][2] = { id: 9001, kind: 'rock', hp: 1, cocoon: 3 }; state.grid[5][5] = { id: 9002, kind: 'rock', hp: 1, cocoon: 1 }; }, 800); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    else if (location.hash === '#fracodemo') { startLevel(+(location.search.slice(1)) || 21); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    else if (location.hash === '#oncademo') { startLevel(TEMPLE_AT); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    else if (location.hash === '#sapodemo') { startLevel(13); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    // #serpdemo: fase 20 com o laço rodando por timer (o Chrome sem janela não roda requestAnimationFrame) e um rastro em curva
    else if (location.hash === '#serpdemo') {
      startLevel(36);
      setTimeout(() => {
        const [h, t] = LR.bossCells(state, state.bosses[0]), dx = h[0] - t[0], dy = h[1] - t[1];
        const back = [t[0] - dx, t[1] - dy], side = [back[0] + dy, back[1] + dx];
        serpTrail[0] = [back, side].filter(([x, y]) => x >= 0 && y >= 0 && x < 8 && y < 8);
      }, 300);
      let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50);
    }
    else if (location.hash === '#chefedemo') { startLevel(20); setTimeout(() => { vis = new Map(); state.bosses[0].hp = 0; state.bosses[1].hp = 1; state.goals[0].count = 1; renderHUD(); }, 1500); }
    else if (location.hash === '#derrotademo') { startLevel(1); setTimeout(() => { showLose(); const x = document.getElementById('mExtra'); if (x) x.hidden = false; }, 900); }
    else if (location.hash === '#pontosdemo') { startLevel(1); setTimeout(() => { state.score = 1290; renderHUD(); floats.push({ x: cellX(3), y: cellY(4), text: '+90', num: 90, color: '#ffe08a', t: 0, hold: true }); }, 900); }
    else if (location.hash === '#vitoriademo') { startLevel(1); setTimeout(() => { state.score = 16900; showWin(); }, 1200); setTimeout(() => document.querySelectorAll('.stars-big img').forEach((im, i) => { if (i < 2) { im.src = ART.nodeImg('vstar') || im.src; im.classList.add('on'); } }), 2600); }
    else {
      if (MESA_ACCOUNT && MESA_ACCOUNT.data) applyCloud(MESA_ACCOUNT.data);
      ticketSyncPending = !!cloud;
      const synced = syncRanking();
      welcomeSync = synced;
      openMenu();
      takeResume();
      iapInit();
      if (ticketSyncPending) {
        Promise.race([synced, new Promise((ok) => setTimeout(ok, 3000))]).finally(() => {
          ticketSyncPending = false;
          queueTicket();
        });
      }
      startWebPay();
      setTimeout(() => checkAppUpdate(), 1200);
    }
    requestAnimationFrame(frame);
  }
  $('loadingTxt').textContent = T('loading');
  const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 600))]) : Promise.resolve();
  const aiReady = new Promise((r) => ART.loadAI(r));
  fontsReady.then(() => LRCarga.fontes());
  Promise.all([fontsReady, aiReady]).then(boot);
})();

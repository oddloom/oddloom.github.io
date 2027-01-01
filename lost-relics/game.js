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
  save.items = Object.assign({ moves: 0, dyn: 0, seal: 0, orb: 0, hammer: 0, lanca: 0, raiz: 0, tambor: 0, chuva: 0 }, save.items);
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
  // 12/2026: os diamantes saíram do jogo. O saldo vira moedas (20 por diamante); a animação até o saldo roda na tela inicial
  { const c = LR.convertDiamonds(save); if (c && !save.dconvMsg) save.dconvShow = c; }
  save.blue = Math.max(0, Math.floor(+save.blue || 0));
  // diamante azul das fases vencidas antes desta versão: decisão do Moa. Desligado = só vitórias novas contam
  const BLUE_RETRO = false;
  if (!save.v5) {
    if (BLUE_RETRO) for (let i = 1; i < (save.unlocked || 1); i++) LR.blueWin(save, i);
    save.v5 = 1;
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  // 12/12 (Moa): progresso volta para a fase 1 (ver engine.resetProgress); a partida pausada de fase antiga sai junto
  if (LR.resetProgress(save)) {
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); LRStorage.removeItem('lr.resumeAt'); } catch (e) {}
  }
  save.skins = Object.assign({ gem: null, word: null, trail: null, board: null }, save.skins);
  if (save.skins.trail === 'fire' || save.skins.trail === 'jade') save.skins.trail = null;
  // Manter recordes antigos disponíveis para consulta.
  save.hardBest = save.hardBest || {};
  save.hardWeekly = save.hardWeekly || { week: '', scores: {} };
  // Trilha do Explorador (16/10, adaptado do "win streak" do Candy): vitórias seguidas (0-3) viram vantagem grátis na fase seguinte
  save.streak = save.streak || 0;
  // link de teste (tools/montar-link.js): todas as fases abertas, pra testar qualquer uma em qualquer aparelho
  if (window.LR_TESTE) {
    const hh0 = location.hash || '';
    const mH = /^#home(\d+)$/.exec(hh0);
    if (mH) { save.unlocked = +mH[1]; save.peak = Math.max(save.peak || 0, +mH[1]); save.stars[1] = 3; save.stars[2] = 3; save.homeLesson = 3; save.gemChoice = 2; }
    else if (hh0 === '#corrida') { save.unlocked = 40; save.peak = 40; save.stars[1] = 3; save.stars[2] = 3; save.homeLesson = 3; save.gemChoice = 2; }
    else if (/^#guilda/.test(hh0)) { save.unlocked = 45; save.peak = 45; save.stars[1] = 3; save.stars[2] = 3; save.homeLesson = 3; save.gemChoice = 2; }
    else if (hh0 === '#colecao') { save.unlocked = 30; save.peak = 30; save.stars[1] = 3; save.stars[2] = 3; save.homeLesson = 3; save.gemChoice = 2; }
    else if (!/^#nova\d+/.test(hh0)) save.unlocked = Math.max(save.unlocked, LEVELS.length);
  }
  // ícones da Home: marca se a conta é nova ou antiga antes de qualquer fase ou nuvem (engine.js, iconsSync)
  if (LR.iconsSync(save)) { try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  const reached = () => (typeof window !== 'undefined' && window.__lrForceReached != null ? window.__lrForceReached : Math.max(save.unlocked || 1, save.peak || 0));
  // 12/12 (Moa): o jogo só anda pra frente. Próxima fase = a primeira aberta ainda sem vitória (0 = não há outra por enquanto)
  const nextLevel = () => {
    let id = Math.min(save.unlocked || 1, LEVELS.length);
    while (id < LEVELS.length && save.stars[id]) id++;
    return save.stars[id] ? 0 : id;
  };
  // moedas da fase = pontos / 100 (+10 por estrela na vitória)
  const coinsOf = (score) => Math.floor(score / 100);
  // art = ícone pintado (loja do Códice); icon = vetor de reserva
  const COIN_IMG = 'assets/ui-lr/moeda.webp', BLUE_IMG = 'assets/inicio/diamante-azul.webp';
  const PECA = (k) => 'assets/especiais-v4/' + k + '.webp'; // especiais v4: foguete, foguete-v, bomba, escaravelho
  const SHOP = [
    { id: 'moves', price: 150, icon: 'hourglass', art: 'ixmoves' },
    { id: 'dyn', price: 200, img: PECA('foguete') },
    { id: 'seal', price: 250, img: PECA('bomba') },
    { id: 'orb', price: 400, icon: 'idol', img: PECA('bola_luz') },
    { id: 'hammer', price: 250, icon: 'hammer', art: 'hham' },
    { id: 'lanca', price: 300, icon: 'hammer', img: 'assets/v2/booster_lanca.png' },
    { id: 'raiz', price: 300, icon: 'vine', img: 'assets/fx/serpente/booster_serpente.png' },
    { id: 'tambor', price: 350, icon: 'hammer', img: 'assets/v2/booster_tambor.png' },
    { id: 'chuva', price: 450, icon: 'idol', img: 'assets/v2/booster_chuva.png' },
  ];
  const itemImg = (it, size) => (it && it.img) || (it && it.art && ART.nodeImg(it.art)) || ART.icon((it && it.icon) || 'hammer', size);
  // aplica as skins em uso (joia e rastro trocam a arte no art.js; palavra troca as imagens do anúncio e dos elogios)
  const FILE_GEM_SKINS = ['obsidian', 'gold', 'solar', 'ticket1', 'ticket2', 'resgate']; // obsidian/gold: skins novas tabuleiro_v2; ticket1/2: Ticket Aventura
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
    if (save.skins && (save.skins.trail === 'fire' || save.skins.trail === 'jade')) save.skins.trail = null;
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
    if (!hard) {
      const n = normalLevel(base);
      let out = n;
      if (base.battleCampaign) {
        const b = base.battleCampaign;
        out = Object.assign({}, n, b, {
          id: base.id, normal: true, fundo: base.fundo, stars: (b.stars || n.stars).slice(),
          layout: b.layout.slice(), goals: b.goals.map((g) => Object.assign({}, g)),
          battle: { campos: b.battle.campos.map((f) => f.slice()) },
        });
      } else if (base.rkCampaign) {
        const c = base.rkCampaign;
        out = Object.assign({ id: base.id, normal: true, stars: n.stars.slice(), fundo: base.fundo, portals: [] }, c, {
          moves: base.campaign?.moves ?? n.moves, layout: c.layout.slice(), goals: c.goals.map((g) => Object.assign({}, g)),
        });
      } else if (base.campaign) {
        const c = base.campaign;
        Object.assign(out, c, { goals: (c.goals || n.goals).map((g) => Object.assign({}, g)), layout: (c.layout || n.layout).slice(), stars: (c.stars || n.stars).slice() });
      }
      if (base.v1Diff && !out.puzzle) {
        out.diff = base.v1Diff.diff;
        out.diffDiamonds = base.v1Diff.diamantes || 1;
        if (base.v1Diff.jogadasExtras) out.moves += base.v1Diff.jogadasExtras;
        if (base.v1Diff.especiaisNoInicio) out.easySpecials = base.v1Diff.especiaisNoInicio.slice();
      }
      return out;
    }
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
  const GFX_KEY = 'lr.gfx', GFX_AUTO_KEY = 'lr.gfxAuto2'; // 2: a medição antiga era do desenho mais lento; mede de novo uma vez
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
  const energyClock = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    if (s >= 3600) return Math.floor(s / 3600) + 'h' + String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  function guildEnergy(n, id) {
    energyNow();
    const marks = save.energy.guildClaims || {};
    if (id && marks[id]) return false;
    if (id) save.energy.guildClaims = Object.fromEntries([...Object.entries(marks), [id, 1]].slice(-128));
    addEnergy(n);
    return true;
  }
  function addEnergy(k) { energyNow(); save.energy.n += k; persist(); paintEnergy(); scheduleNotes(); }
  // cobra 1 energia (se a fase cobra) e segue com go(cobrou?); sem energia abre a janela de energia
  function payEnergy(id, hard, go, back) {
    if (!energyCost(id, hard)) return go(false);
    if (window.LRCorrida && LRCorrida.isInfiniteLivesActive(save)) return go(false);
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
  const IAP_DIAMONDS_ENABLED = false; // 12/2026: diamantes saíram. Os ids ficam só para entregar (em moedas) compra antiga que ficou pendente
  const IAP_ENERGY = { energy_5: 5, energy_15: 15 }, IAP_DIAMONDS = { diamonds_50: 50, diamonds_120: 120, diamonds_300: 300 }, IAP_SKINS = {
    skin_obsidian: { id: 'gem.obsidian', slot: 'gem', value: 'obsidian' },
    skin_solar: { id: 'gem.solar', slot: 'gem', value: 'solar' },
    board_jaguar: { id: 'board.forest', slot: 'board', value: 'forest' },
    skin_temple: { id: 'gem.temple', slot: 'gem', value: 'temple' },
    skin_gold: { id: 'gem.gold', slot: 'gem', value: 'gold' },
    skin_word_rare: { id: 'word.rare', slot: 'word', value: 'rare' },
  };
  // loja nova (loja.js): Starter Pack (compra única) e pacotes/moedas (consumíveis)
  const IAP_PACKS = [LRShop.OFFERS.starter, ...LRShop.OFFERS.packs, ...LRShop.OFFERS.coins].map((o) => o.sku);
  const consumablePack = (sku) => { const p = LRShop.product(sku); return !!p && !p.once; };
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
    if (save.iapPending) delete save.iapPending;
    if (save.iconsAnn && !LR.iconVisible(save, 'shop')) track('shop_early_buy', { level: reached(), sku });
    if (sku === IAP_NO_ADS) return grantNoAds(token);
    if (!token || iapSeen(token)) return false; // sem comprovante não entrega; a mesma compra nunca entrega duas vezes
    save.iapDone = save.iapDone || {};
    // diamantes guardam a quantidade: a junção de saves usa isso pra compra paga nunca sumir
    save.iapDone[iapKey(token)] = IAP_DIAMONDS[sku] ? { d: IAP_DIAMONDS[sku] } : 1;
    if (IAP_ENERGY[sku]) { energyNow(); save.energy.n += IAP_ENERGY[sku]; }
    let fromDiamonds = 0;
    if (IAP_DIAMONDS[sku]) { save.diamonds = (save.diamonds || 0) + IAP_DIAMONDS[sku]; fromDiamonds = LR.convertDiamonds(save); }
    const pack = LRShop.product(sku);
    const gotCoins = pack ? LRShop.grantPack(save, sku) : 0;
    const sk = IAP_SKINS[sku];
    if (sk && !save.owned.includes(sk.id)) { save.owned.push(sk.id); save.skins[sk.slot] = sk.value; applySkins(); }
    persist(); paintWallet(); paintEnergy(); scheduleNotes();
    if (fromDiamonds) { cloudPush(true); if (typeof gainFx === 'function') gainFx('coins', fromDiamonds, null, 60); }
    if (pack) { cloudPush(true); if (pack.once && shopOpen()) setTimeout(() => LRShop.refresh?.(), 0); }
    if (gotCoins) {
      const popup = pack.once && modalOpen() && $('modalCard').querySelector('.sk-art');
      // pacotes e moedas avulsas: o voo sai do cartão comprado
      const source = pack.once ? $('modalCard').querySelector('.lj-starter') : document.querySelector('[data-sku="' + sku + '"]')?.parentElement;
      const coinFrom = rectOf(popup ? popup.querySelector('[data-reward="coins"]') : source && source.querySelector('.lj-chest, .lj-pack-coins img, .lj-coin-ic'));
      const items = Object.entries(pack.items || {}).filter(([, n]) => n > 0);
      const icons = source && source.querySelectorAll('.lj-boosts img');
      const origins = items.map(([key], i) => rectOf(popup ? popup.querySelector('[data-reward="' + key + '"]') : icons && icons[i]));
      // Medir antes de fechar. O voo termina no saldo da Home mesmo na recuperação de uma compra pendente.
      if (popup) closeModal();
      gainFx('coins', gotCoins, coinFrom, 60);
      items.forEach(([key, n], i) => gainFx(key, n, origins[i], 500 + i * 230));
    }
    track(IAP_DIAMONDS[sku] ? 'diamonds_buy' : pack ? 'coins_buy' : sk ? 'skin_buy' : 'energy_buy', { via: 'iap', result: sku });
    return true;
  }
  async function iapFinish(pl, sku, token) { if ((IAP_ENERGY[sku] || IAP_DIAMONDS[sku] || consumablePack(sku)) && token) await pl.consumePurchase({ purchaseToken: token }); else if (token) await pl.acknowledgePurchase({ purchaseToken: token }); }
  // Diamantes: o servidor confere o comprovante com o Google antes da entrega (barra compra falsa, cancelada ou já usada).
  // Sem resposta, não entrega nem consome: a compra volta na próxima abertura. Compra nunca confirmada é estornada pela Play.
  async function iapVerify(sku, token) {
    if ((!IAP_DIAMONDS[sku] && !IAP_PACKS.includes(sku) && sku !== IAP_NO_ADS) || !window.LR_RECORDS_API) return 'ok';
    try {
      const r = await fetch(window.LR_RECORDS_API + '/iap/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sku, token, session: (typeof cloud !== 'undefined' && cloud && cloud.session) || undefined }) });
      if (r.status === 404) return 'ok'; // servidor sem essa conferência ainda
      if (!r.ok) return 'retry';
      const s = (await r.json()).status;
      return s === 'ok' || s === 'unconfigured' ? 'ok' : s === 'pending' || s === 'invalid' ? s : 'retry';
    } catch (e) { return 'retry'; }
  }
  const iapNotice = (v) => showPraise(T(v === 'invalid' ? 'iap.fail' : v === 'pending' ? 'iap.pending' : 'iap.later'), 'info');
  // compra esperando o pagamento: a mochila da Loja já fica à mostra, mesmo antes da fase dela
  const iapWaiting = () => { save.iapPending = 1; LR.iconsSync(save); persist(); paintWallet(); };
  let starterPending = false;
  async function iapBuy(sku) {
    const pl = IapPlugin();
    const offer = LRShop.product(sku);
    if (!pl || (offer && (!APP || !iapPrice(sku) || !LRShop.defined(offer) || (offer.once && save.owned.includes(offer.once))))) return false;
    const starter = offer === LRShop.OFFERS.starter;
    if (starter && starterPending) return false;
    if (starter) starterPending = true;
    try {
      const r = await pl.purchaseProduct({ productIdentifier: sku, productType: 'inapp', quantity: 1, isConsumable: false, autoAcknowledgePurchases: false });
      if (r && r.purchaseState && String(r.purchaseState) !== '1') { iapWaiting(); showPraise(T('iap.pending'), 'info'); return false; } // Pix ou boleto ainda sem confirmar: entrega quando abrir depois de pago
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
      if (/pending/i.test(why)) { iapWaiting(); showPraise(T('iap.pending'), 'info'); }
      else if (sku === IAP_NO_ADS && /already|owned/i.test(why)) await iapRestore();
      else if (!/cancel/i.test(why)) showPraise(T('iap.fail'), 'info');
      return false;
    } finally {
      if (starter) starterPending = false;
    }
  }
  async function iapRecover(pl) {
    const { purchases } = await pl.getPurchases({ productType: 'inapp' });
    for (const p of purchases || []) {
      const sku = p.productIdentifier, token = p.purchaseToken;
      if (String(p.purchaseState) !== '1' || (!IAP_ENERGY[sku] && !IAP_SKINS[sku] && !IAP_DIAMONDS[sku] && !IAP_PACKS.includes(sku) && sku !== IAP_NO_ADS)) continue;
      const offer = LRShop.product(sku);
      if (!token || (offer && !LRShop.defined(offer))) continue;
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
      if (IAP_ENERGY[sku] || IAP_DIAMONDS[sku] || consumablePack(sku) || p.isAcknowledged === false) await iapFinish(pl, sku, token).catch(() => {});
    }
  }
  async function iapInit() {
    const pl = IapPlugin();
    if (!pl) return;
    try {
      const { isBillingSupported } = await pl.isBillingSupported();
      if (!isBillingSupported) return;
      const skus = [...Object.keys(IAP_ENERGY), ...Object.keys(IAP_SKINS), ...Object.keys(IAP_DIAMONDS), ...IAP_PACKS, IAP_NO_ADS];
      const { products } = await pl.getProducts({ productIdentifiers: skus, productType: 'inapp' });
      for (const p of products || []) iapProducts[p.identifier] = p;
      LRShop.refresh?.();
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
      '<button class="btn dark small" id="mEnBack" type="button">' + T('menu.back') + '</button></div>');
    card.classList.add('energy-card');
    if (card.querySelector('[data-iap]')) card.classList.add('has-iap'); // com os pacotes são 4 botões: compacta pra caber na moldura
    const paint = () => {
      if (!card.isConnected || $('modal').hidden || !card.querySelector('#enCount')) return clearInterval(iv);
      const n = energyNow(), cap = maxEnergy(), inf = INFINITE_ON ? energiaInfinita.restante(save) : 0;
      const enCount = card.querySelector('#enCount');
      enCount.textContent = inf > 0 ? '∞' : n + '/' + cap;
      enCount.classList.toggle('is-inf', inf > 0);
      card.querySelector('#enNext').textContent = inf > 0 ? T('energy.infinite') + ' · ' + energyClock(inf) : n >= cap ? T('energy.full') : T('energy.next', { t: energyClock(energyNextIn()) });
      if (n > 0 && startN === 0) { clearInterval(iv); closeModal(); onReady(); }
    };
    // 02/12: aberto pelo mapa com energia (ex. 5/5) o popup ficava aberto só 1 s e fechava sozinho; só fecha sozinho se abriu zerado
    const startN = energyNow();
    const iv = setInterval(paint, 1000); paint();
    const grant = () => { save.energy.n = Math.max(save.energy.n, 0); addEnergy(1); paint(); };
    card.querySelectorAll('[data-iap]').forEach((b) => { b.onclick = async () => { Sound.play('click'); b.disabled = true; await iapBuy(b.dataset.iap); b.disabled = false; paint(); }; });
    card.querySelector('#mEnCoins').onclick = () => { if (save.coins < E_COINS || !buysLeft()) return; Sound.play('click'); save.coins -= E_COINS; save.energyBuy = { day: new Date().toDateString(), n: energyBoughtToday() + 1 }; paintWallet(); track('energy_buy', { via: 'coins' }); grant(); };
    card.querySelector('#mEnBack').onclick = () => { Sound.play('click'); clearInterval(iv); closeModal(); if (back) back(); else if (scene !== 'menu') wipe(openMenu); };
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
    coins: ['#modalCard .rk-saldo b', '#modalCard .sp-wallet .sp-coins b', '#modalCard .sp-wallet > .exp-purse b', '#hmCoinsN'],
    blue: ['#wmBlueN','#hmBlueN'],
  };
  const GAIN_IMG = { coins: COIN_IMG, blue: BLUE_IMG };
  const gains = {};
  const gainBal = (kind) => kind === 'coins' ? save.coins : kind === 'blue' ? save.blue || 0 : save.items[kind] || 0;
  const rectOf = (el) => { if (!el || !el.isConnected) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
  const mqCalmo = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null; // objeto vivo: .matches acompanha o sistema
  const calm = () => REDUCED || !!(mqCalmo && mqCalmo.matches);
  function gainTarget(kind) {
    for (const q of GAIN_SEL[kind] || []) {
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
  const fmtNum = (n) => (window.I18N && I18N.num ? I18N.num(n) : (+n || 0).toLocaleString(window.I18N && I18N.lang === 'pt' ? 'pt-BR' : 'en-US'));
  function gainPaint(el, v) {
    if (el.classList.contains('digits')) { el.innerHTML = digitsHTML(v); el.setAttribute('aria-label', String(v)); } else el.textContent = fmtNum(v);
  }
  // onde o número aparece agora: o saldo da própria tela; se ela não mostra saldo, uma plaquinha no topo
  function gainSpot(kind, g) {
    const el = gainTarget(kind);
    if (el) { if (g.pill) { g.pill.remove(); g.pill = null; } return { num: el, icon: (el.parentElement && el.parentElement.querySelector('img')) || el, box: el.closest('button, .exp-purse, .wallet-row, .map-shop-wallet') || el }; }
    if (!g.pill) {
      g.pill = document.createElement('span'); g.pill.className = 'gain-pill ' + kind;
      g.pill.innerHTML = '<img alt="" src="' + GAIN_IMG[kind] + '"><b></b>';
      gainLayer().firstChild.appendChild(g.pill);
    }
    return { num: g.pill.lastChild, icon: g.pill.firstChild, box: g.pill };
  }
  function gainChip(cls, kind, n, x, y) {
    const c = document.createElement('span');
    c.className = cls + ' ' + kind;
    c.innerHTML = '<img alt="" src="' + GAIN_IMG[kind] + '"><b>+' + fmtNum(n) + '</b>';
    c.style.left = Math.max(48, Math.min(window.innerWidth - 48, x)) + 'px'; c.style.top = y + 'px';
    gainLayer().appendChild(c);
    return new Promise(done => setTimeout(() => { c.remove(); done(); }, 1600));
  }
  function gainTick(kind) {
    const g = gains[kind];
    if (!g) return;
    const want = Math.max(0, gainBal(kind) - reservedGain(kind) - g.hidden), d = want - g.shown;
    g.shown = Math.abs(d) <= 1 ? want : g.shown + Math.sign(d) * Math.max(1, Math.round(Math.abs(d) * 0.28));
    gainPaint(gainSpot(kind, g).num, g.shown);
    // o saldo da Home aparece esmaecido atrás da janela: não pode adiantar o que ainda está voando
    const hud = modalOpen() && $(kind === 'coins' ? 'hmCoinsN' : kind === 'blue' ? 'hmBlueN' : '');
    if (hud) gainPaint(hud, g.shown);
    // Na vitória, o destino é o saldo no alto, afastado do prêmio. O cartão acompanha a contagem.
    if (kind === 'coins' && modalOpen()) {
      const wallet = document.querySelector('#modalCard .best .wallet-row .digits');
      if (wallet && wallet.getAttribute('aria-label') !== String(g.shown)) gainPaint(wallet, g.shown);
    }
    if (g.hidden <= 0 && g.shown === want) {
      if (!g.doneAt) g.doneAt = Date.now();
      if (Date.now() - g.doneAt > 1100) { clearInterval(g.iv); if (g.pill) { const p = g.pill; p.classList.add('out'); setTimeout(() => p.remove(), 260); } delete gains[kind]; }
    } else g.doneAt = 0;
  }
  // Tempo de tela: um travamento no WebView não pode gastar o voo inteiro entre dois quadros.
  function gainFrames(duration, paint) {
    return new Promise(resolve => {
      let prev, elapsed = 0;
      function frame(now) {
        if (prev != null && !document.hidden) elapsed += Math.min(100, Math.max(0, now - prev));
        prev = document.hidden ? null : now;
        if (paint) paint(elapsed);
        if (elapsed >= duration) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  function gainFx(kind, n, from, wait, noPop) {
    n = Math.floor(+n || 0);
    if (n <= 0) return;
    if (kind !== 'coins' && kind !== 'blue') GAIN_IMG[kind] = LRShop.boostIcon(kind);
    let g = gains[kind];
    if (g) g.hidden += n;
    else { g = gains[kind] = { hidden: n, shown: gainBal(kind) - reservedGain(kind) - n, pill: null, doneAt: 0 }; g.iv = setInterval(() => gainTick(kind), 40); }
    gainTick(kind);
    let left = n, delta;
    const arrive = (part) => {
      const take = Math.min(left, part);
      if (take <= 0) return;
      left -= take; g.hidden = Math.max(0, g.hidden - take);
      const box = gainSpot(kind, g).box;
      if (box.animate && !calm()) box.animate([{ scale: '1' }, { scale: '1.14' }, { scale: '1' }], { duration: 220, easing: 'cubic-bezier(.34,1.35,.64,1)' });
      if (!left) { const r = rectOf(gainSpot(kind, g).box); if (r) delta = gainChip('gain-delta', kind, n, r.left + r.width / 2, r.bottom + 4); }
    };
    const icon = new Image();
    icon.src = GAIN_IMG[kind];
    const ready = icon.decode ? Promise.race([icon.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]) : null;
    return Promise.all([ready, gainFrames(wait || 0)]).then(async () => {
      const quiet = calm();
      // Medir depois da entrada do cartão, já na posição final.
      const src = from && Number.isFinite(from.left) ? from : rectOf(from);
      const sx = src ? src.left + src.width / 2 : window.innerWidth / 2, sy = src ? src.top + src.height / 2 : window.innerHeight * 0.55;
      if (!quiet && !noPop) gainChip('gain-pop', kind, n, sx, Math.max(40, sy) + (kind === 'blue' && gains.coins ? 40 : 0));
      const k = quiet ? 1 : Math.min(kind === 'coins' ? 9 : 6, n);
      const dst = rectOf(gainSpot(kind, g).icon);
      const tx = dst ? dst.left + dst.width / 2 : sx, ty = dst ? dst.top + dst.height / 2 : 24;
      const duration = quiet ? 400 : 900, flights = [];
      for (let i = 0; i < k; i++) {
        const f = document.createElement('img');
        f.className = 'gain-fly ' + kind; f.alt = ''; f.src = GAIN_IMG[kind];
        f.style.opacity = '0';
        gainLayer().appendChild(f);
        const a = (i / k) * Math.PI * 2 + 0.6;
        flights.push({ f, dx: Math.cos(a) * (26 + (i % 3) * 12), dy: Math.sin(a) * (18 + (i % 3) * 8) });
      }
      await gainFrames(duration + (k - 1) * 75, elapsed => {
        flights.forEach(({ f, dx, dy }, i) => {
          const t = (elapsed - i * 75) / duration;
          if (t < 0 || !f.isConnected) return;
          if (t >= 1) {
            f.remove();
            arrive(Math.floor(n * (i + 1) / k) - Math.floor(n * i / k));
            return;
          }
          const u = quiet ? t : t * t * (3 - 2 * t), arc = quiet ? 0 : Math.sin(Math.PI * t);
          const x = sx + (tx - sx) * u + dx * arc, y = sy + (ty - sy) * u + dy * arc;
          f.style.opacity = String(Math.min(1, t * 8));
          f.style.transform = 'translate3d(' + (x - 16) + 'px,' + (y - 16) + 'px,0) scale(' + (1 - 0.25 * u + 0.25 * arc) + ')';
        });
      });
      arrive(left);
      gainTick(kind);
      if (noPop) await delta; else await gainFrames(350);
    });
  }
  // ---------- prêmio de fase só voa na Home (Moa 13/12) ----------
  // O saldo já foi gravado na vitória; aqui fica só o que falta animar. Se o app fechar antes, o saldo aparece pronto.
  let afterRescueFlight = null;
  const homeGain = { coins: 0, blue: 0 };
  let homeFlight = null;
  const homePending = () => !!(homeFlight || homeGain.coins || homeGain.blue);
  // presente de boas-vindas: já está no saldo, mas só aparece quando as moedas voam (janela fechada)
  let welcomeGift = 0;
  // Cr?ditos j? persistidos, ainda ? espera de um voo. HUD e anima??o usam a mesma reserva.
  const reservedGain = kind => (homeGain[kind] || 0) + (kind === 'coins' ? welcomeGift : 0);
  const homeShown = kind => Math.max(0, gains[kind]?.shown ?? (gainBal(kind) - reservedGain(kind)));
  function flushHomeGain() {
    if (typeof maybeCena === 'function' && maybeCena()) return;
    if (homeFlight || !(homeGain.coins || homeGain.blue) || !popFree() || ticketOpen() ||
      window.LRRanking?.isOpen?.() || window.LRRestaurar?.isOpen?.() || window.LRTemple?.isOpen?.()) return;
    // nasce no meio da tela, não no botão de fase (Moa 18/12)
    const from = { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    // Congela o lote antes de iniciar. Acertos posteriores ficam reservados para o pr?ximo lote.
    const batch = { ...homeGain };
    const flight = kind => {
      const n = Math.min(batch[kind], gainBal(kind));
      homeGain[kind] -= batch[kind];
      return gainFx(kind, n, from, 300, true);
    };
    homeFlight = (async () => {
      if (batch.coins) await flight('coins');
      if (batch.blue) await flight('blue');
    })().then(() => { homeFlight = null; paintWallet(); menuPops(); });
  }
  // ---------- Ticket Aventura: cartão de 7 carimbos no lugar da recompensa diária ----------
  // Regra e prêmios ficam em engine.js (LR.TICKET_CARDS), a mesma tabela que o servidor usa. A tela é o módulo do Design (ticket-aventura.js).
  const drDayKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  function drShopItem(id) { return SHOP.find((x) => x.id === id); }
  function drRewardLabel(r) {
    const parts = [];
    const c = (r.energy && !ENERGY_ON ? r.coins + 30 : r.coins || 0) + (r.diamonds || 0) * LR.DIAMOND_RATE;
    if (c) parts.push('+' + c);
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
    if (r.diamonds) save.coins += r.diamonds * LR.DIAMOND_RATE;
    if (r.energy && ENERGY_ON) { energyNow(); save.energy.n += r.energy; }
    if (r.item) save.items[r.item] = (save.items[r.item] || 0) + (r.qty || 1);
    if (r.item2) save.items[r.item2] = (save.items[r.item2] || 0) + (r.qty2 || 1);
    return coins;
  }
  const TK_BOLT = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M14 1 4 14h6l-1 9 11-14h-7z" fill="#ffd54a" stroke="#7a4b00" stroke-width="1.4" stroke-linejoin="round"/></svg>');
  // Ticket em cada entrada. O recibo controla a entrega.
  const TICKET_AFTER_WIN = 0;
  const ticketUnlocked = () => save.iconsV !== 2 || LR.iconVisible(save, 'ticket'); // conta antiga: como sempre foi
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
      else add(COIN_IMG, p.eggDiamonds * LR.DIAMOND_RATE, T('shop.coins'));
    }
    const hasSet = p.jewelSet && (save.owned || []).includes('gem.' + p.jewelSet);
    if (p.jewelSet && !hasSet) add('assets/skins-lr/' + p.jewelSet + '/topaz.webp', 1, T('codex.gem.' + p.jewelSet));
    const coinPrize = (p.coins || 0) + (p.diamonds ? (hasSet ? p.dupeDiamonds : p.diamonds) * LR.DIAMOND_RATE : 0);
    if (coinPrize) add(COIN_IMG, coinPrize, T('shop.coins'));
    if (p.water) { const w = D.supplies.find((x) => x.id === 'agua'); add((w && w.art) || COIN_IMG, p.water, nm(w)); }
    for (const id in p.food || {}) { const f = D.foods.find((x) => x.id === id); add((f && f.art) || COIN_IMG, p.food[id], nm(f)); }
    for (const id in p.items || {}) { const it = drShopItem(id), one = 'item.' + id + '.one'; add(it ? itemImg(it, 128) : COIN_IMG, p.items[id], p.items[id] === 1 && T(one) !== one ? T(one) : T('item.' + id)); }
    if (p.energy) { if (ENERGY_ON) add(TK_BOLT, p.energy, T('tk.energy')); else add(COIN_IMG, p.energyCoins, T('shop.coins')); }
    if (ENERGY_ON && INFINITE_ON && day === 6) add(TK_BOLT, '∞ 15:00', T('energy.infinite'));
    return out;
  }
  // carimbo + prêmio gravados de uma vez, na batida; se o app fechar antes, o carimbo continua esperando
  function ticketGrant() {
    if (!ticketUnlocked()) return;
    const r = LR.ticketStamp(save, Date.now());
    if (!r) return;
    const p = r.prize, c0 = r.coinsBefore;
    if (p.energy) { if (ENERGY_ON) { energyNow(); save.energy.n += p.energy; } else save.coins += p.energyCoins; }
    const farm = window.LRTemple && LRTemple._engine(), S = sanctuary();
    if (farm && p.water) farm.giveWater(p.water);
    if (farm) for (const id in p.food || {}) farm.giveFood(id, p.food[id]);
    if (p.egg && !(S && S.grantEgg(p.egg, 'r').ok)) save.coins += p.eggDiamonds * LR.DIAMOND_RATE;
    if (r.day === 6) premioEnergia('ticket:' + r.card + ':' + r.day, 15);
    persist(); paintWallet(); paintEnergy();
    if (!save.notesAsked && LN()) whenMenuFree(askNotes);
    scheduleNotes();
    track('chest_open', { streak: r.day });
    if (p.diamonds || p.egg || p.jewelSet) cloudPush(true);
    if (p.jewelSet && !p.dupe) ticketNewSet = p.jewelSet;
    homeGain.coins += Math.max(0, save.coins - c0); // voa quando o ticket fecha: atrás dele ninguém vê (19/12)
  }
  let ticketFlight = null;
  let ticketShownDay = 0, ticketShowTimer = 0, ticketSyncPending = false;
  let ticketNewSet = ''; // conjunto de joias que acabou de sair: oferece usar quando o ticket fecha
  function useGemSkin(value) {
    save.skins.gem = value; persist(); applySkins();
    skinsReady().then(() => { applySkins(); });
  }
  function offerNewSet(set, then) {
    const card = openModal('<h2 class="plaque-title">' + T('tk.set.new') + '</h2><div class="orn"><i></i></div><p class="set-name">' + T('codex.gem.' + set) + '</p>' +
      '<div class="set-row">' + ['ruby', 'emerald', 'sapphire', 'topaz', 'amethyst', 'diamond'].map((k) => '<img alt="" width="40" height="40" src="assets/skins-lr/' + set + '/' + k + '.webp">').join('') + '</div>' +
      '<p class="info-line">' + T('tk.set.note') + '</p><div class="btns"><button class="chal-go" id="mUse" type="button">' + T('tk.set.use') + '</button><button class="btn dark small" id="mLater" type="button">' + T('tk.set.later') + '</button></div>');
    card.classList.add('set-pop');
    const done = () => { closeModal(); if (then) then(); };
    card.querySelector('#mUse').onclick = () => { Sound.play('click'); useGemSkin(set); done(); };
    card.querySelector('#mLater').onclick = () => { Sound.play('click'); done(); };
    card.querySelector('#mUse').focus({ preventScroll: true });
  }
  const ticketPremios = (card) => LR.ticketPrizes(card).map((p, i) => ({ itens: ticketItems(i + 1, card), marco: !!p.mark }));
  function openTicket(back) {
    if (!ticketUnlocked() || ticketSyncPending || !popFree() || ticketOpen() || !window.TicketAventura) return false;
    const st = ticketNow();
    ticketFlight = null;
    ticketShownDay = st.today;
    if (st.due) Sound.init();
    TicketAventura.abrir({
      dia: st.day,
      carimbos: st.stamps,
      resgatado: !st.due,
      premios: ticketPremios(st.card),
      pausado: st.paused,
      numero: String(st.card * LR.TICKET_DAYS + st.day).padStart(6, '0'),
      calmo: calm(),
      textos: { titulo: T('tk.title'), sub: T('tk.sub'), dia: T('tk.day'), hoje: T('tk.today'), resgatado: T('tk.claimed'), premioFinal: T('tk.final'), exclusivo: T('tk.excl'), continuar: T('tk.go'), pausado: T('tk.paused') },
      aoImpacto: () => { Sound.play('chest'); buzz([30, 40, 70]); },
      aoRasgar: () => Sound.play('rock'),
      aoCarimbar: st.due ? ticketGrant : null,
      aoFechar: () => {
        const set = ticketNewSet, next = async () => {
          if (scene === 'menu') paintMenu();
          flushHomeGain(); ticketFlight = homeFlight;
          const flight = ticketFlight;
          await flight;
          if (ticketFlight !== flight) return;
          ticketFlight = null;
          if (back) back();
        };
        ticketNewSet = '';
        if (set) offerNewSet(set, next); else next();
      },
    });
    return true;
  }
  const ticketAutoDue = () => !ticketHold && !iconArriving() && (save.unlocked || 1) >= 2 && ticketUnlocked() && !!window.TicketAventura && ticketShownDay !== drDayKey(new Date());
  // conta nova: enquanto um ícone chega e se apresenta, nenhuma janela automática abre por cima
  const iconArriving = () => save.iconsV === 2 && !!window.LREventos?.arriving?.();
  // conta nova: a vitória da fase 3 já abre "Novos Caminhos"; o ícone do Ticket aparece, mas a janela dele fica para a próxima visita
  let homeSince = 0; // quando a visita atual à Home começou
  let ticketHold = 0; // 2 = houve marco, a Home ainda vai abrir; 1 = visita que veio logo depois dele
  const firstTicketDue = () => !save.ticket?.last && ticketAutoDue();
  const ticketCanOpen = () => popFree() && !welcomeHold &&
    !homePending() && !ticketSyncPending && !ticketOpen() && !(window.LRTemple && LRTemple.isOpen()) &&
    !(window.LRRestaurar && LRRestaurar.isOpen()) && ticketAutoDue();
  function queueTicket() {
    flushHomeGain();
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
  // ---------- energia e saldos da tela inicial ----------
  const paintEnergy = () => { if (window.LRHome) LRHome.paint(); };
  // Desafios abrem depois de passar esta fase (o Templo usa TEMPLE_AT); o '!' é relíquia esperando resgate
  const CHAL_DOCK_AT = 10;
  const chalUnlocked = () => reached() > CHAL_DOCK_AT;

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
  if (Records && Records.guild && Records.online && window.LRGuilda) LRGuilda.ligar(Records.guild); // sem servidor, a Guilda segue em "Em breve"
  if (window.Telemetry && Telemetry.setMetaProvider) {
    Telemetry.setMetaProvider(() => ({
      unlocked: save.unlocked || 1,
      level: scene === 'play' && level && Number.isInteger(level.id) ? level.id : (save.unlocked || 1),
      alias: (Records && Records.getName()) || '',
    }));
  }
  // Aviso ilustrado de atualização (app Android) e "Novidades desta versão" (site e app recém-atualizado).
  // O texto de /app-version entra só por textContent; o ícone só pode ser um dos nomes abaixo (arte que já vai no app).
  const GAME_RELEASE = String(window.LR_BUILD || '').match(/^android-(.+)$/)?.[1] || '1.89';
  const SEEN_VER_KEY = 'lr.seenVersion';
  const UPD_ICONS = { diamante: 'diamante', moeda: 'moeda', bau: 'dz-bau', trofeu: 'dz-selo', bussola: 'dz-bussola' };
  const releaseNewsItems = () => [
    { icon: UPD_ICONS.diamante, text: T('upd.n1') },
    { icon: UPD_ICONS.bussola, text: T('upd.n2') },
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
  let updateCheckedAt = 0, updateChecking = false, updateDismissed = false, updateNoticeOpen = false, updatePromptQueued = false;
  const UPDATE_CHECK_MS = 3600000;
  async function checkAppUpdate(fromResume) {
    if (updateChecking || updateDismissed || updateNoticeOpen || updatePromptQueued) return;
    const now = Date.now();
    if (updateCheckedAt && (now - updateCheckedAt) < UPDATE_CHECK_MS) return;
    updateChecking = true;
    updateCheckedAt = now;
    try {
      // 1) App Android: se /app-version indicar versão mais nova na Play, mostra o card "Atualizar agora"
      if (APP && CLOUD_API && window.LR_VERSION_CODE) {
        try {
          const r = await fetch(CLOUD_API + '/app-version', { cache: 'no-store' });
          if (r.ok) {
            const d = await r.json();
            if (d && d.latestVersionCode > window.LR_VERSION_CODE) {
              if (!updateDismissed && !updateNoticeOpen && !updatePromptQueued) {
                updatePromptQueued = true;
                whenMenuFree(() => {
                  updatePromptQueued = false;
                  if (!updateDismissed && !updateNoticeOpen) showUpdateNotice(d, 'update');
                });
              }
              return;
            }
          }
        } catch (e) {}
      }
      if (fromResume) return;
      // 2) Site ou app já atualizado: mostra "Novidades desta versão" uma vez por versão, sem empilhar com Diária nem boas-vindas
      const seen = lsGet(SEEN_VER_KEY);
      if (seen === GAME_RELEASE) return;
      if (!seen && isNewPlayer()) { lsSet(SEEN_VER_KEY, GAME_RELEASE); return; }
      whenMenuFree(() => {
        if (lsGet(SEEN_VER_KEY) === GAME_RELEASE) return;
        lsSet(SEEN_VER_KEY, GAME_RELEASE);
        showUpdateNotice({ version: GAME_RELEASE }, 'whatsnew');
      });
    } finally {
      updateChecking = false;
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && APP) checkAppUpdate(true); });
  // Com outra janela aberta (boas-vindas, missões ou Recompensa Diária) o card não se perde nem empilha:
  // espera o jogador estar no menu, sem janela e sem Diária pendente, em duas olhadas seguidas
  const canPrompt = () => popFree() && !iconArriving() && !isNewPlayer() && !welcomeHold &&
    !ticketSyncPending && !ticketFlight && !homePending() && !ticketAutoDue() && !ticketOpen() && !window.LRRanking?.isOpen?.() && !window.LRRestaurar?.isOpen?.();
  function whenMenuFree(show) {
    let free = 0;
    const look = () => {
      free = canPrompt() ? free + 1 : 0;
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
    if (!isNew) updateNoticeOpen = true;
    card.querySelector('#mUpdGo').onclick = () => {
      Sound.play('click');
      if (!isNew) { updateNoticeOpen = false; window.open(storeUrl, '_blank', 'noopener'); }
      closeModal();
    };
    const later = card.querySelector('#mUpdLater');
    if (later) later.onclick = () => { Sound.play('click'); updateNoticeOpen = false; updateDismissed = true; closeModal(); };
  }
  let cloudTimer = null, socialReady = null;
  const progressOf = (s) => (s.unlocked || 0) * 1000 + Object.values(s.stars || {}).reduce((a, b) => a + (+b || 0), 0);
  async function cloudCall(route, body) {
    body = Object.assign({ era: LR.ERA }, body); // o servidor sabe que este cliente já fez o reset
    const r = await fetch(CLOUD_API + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'http_' + r.status), { status: r.status });
    return j;
  }
  // Piloto negociado pelo Worker para uma conta. A fila é privada deste
  // aparelho. Reserva e ID entram na mesma gravação antes do primeiro envio.
  function boostNotice(kind) {
    const texts = {
      pt: ['Aguardando conexão', 'Saldo insuficiente', 'Compra não salva'],
      en: ['Waiting for connection', 'Not enough coins', 'Purchase not saved'],
      es: ['Esperando conexión', 'Saldo insuficiente', 'Compra sin guardar'],
      fr: ['Connexion en attente', 'Solde insuffisant', 'Achat non enregistré'],
      de: ['Warte auf Verbindung', 'Zu wenig Münzen', 'Kauf nicht gespeichert'],
      it: ['Attendo la connessione', 'Saldo insufficiente', 'Acquisto non salvato'],
      id: ['Menunggu koneksi', 'Koin tidak cukup', 'Pembelian gagal disimpan'],
      ja: ['接続を待っています', 'コインが足りません', '購入を保存できません'],
      hi: ['कनेक्शन की प्रतीक्षा है', 'सिक्के कम हैं', 'खरीद सेव नहीं हुई']
    };
    showPraise((texts[I18N.lang] || texts.en)[kind], 'info');
  }
  function boostPending(item) {
    return save.boostLocal?.ops.some(op => op.item === item);
  }
  function boostHeld(op) {
    return Number.isSafeInteger(op?.held) ? op.held : op.price;
  }
  const boostOrigins = new Map();
  function reserveBoost(it, src) {
    const q = save.boostLocal;
    if (!q || !cloud || save.coins < it.price || boostPending(it.id)) return false;
    try {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      const ops = q.ops.concat({ id, item: it.id, price: it.price, held: it.price });
      const next = { ...save, coins: save.coins - it.price, boostLocal: { owner: q.owner, ops } };
      LRStorage.setItem(SAVE_KEY, JSON.stringify(next));
      Object.assign(save, next);
      boostOrigins.set(id, src);
      return true;
    } catch (e) { return false; }
  }
  function applyBoostReply(r, sent) {
    const q = save.boostLocal, d = r?.delta, ack = r?.ack || [];
    if (!q || q.owner !== r?.boostOwner || !d || d.base !== (save.boostRev || 0) ||
        !Number.isSafeInteger(d.rev) || d.rev <= d.base || !Array.isArray(d.changes) ||
        ack.length !== sent.length || sent.some((op, i) => q.ops[i]?.id !== op.id ||
          ack[i]?.id !== op.id || !['ok', 'insufficient'].includes(ack[i].status))) throw Error('boost_reply');
    // A diferença inclui também compras do outro aparelho. Recompõe o saldo bruto
    // sem reservas locais, aplica os débitos confirmados e reserva só o que couber.
    let gross = save.coins + q.ops.reduce((n, op) => n + boostHeld(op), 0);
    const items = { ...save.items };
    for (const { item, cost, n } of d.changes) {
      if (!BAR_ORDER.includes(item) || !Number.isSafeInteger(cost) || cost <= 0 ||
          !Number.isSafeInteger(n) || n <= 0) throw Error('boost_change');
      gross -= cost;
      items[item] = (items[item] || 0) + n;
    }
    let avail = Math.max(0, gross);
    const rest = q.ops.slice(sent.length).map(op => {
      const held = Math.min(avail, op.price);
      avail -= held;
      return { id: op.id, item: op.item, price: op.price, held };
    });
    const next = { ...save, coins: avail, items, boostRev: d.rev,
      boostLocal: { owner: q.owner, ops: rest } };
    LR.iconsSync(next, { shop: 1 });
    LRStorage.setItem(SAVE_KEY, JSON.stringify(next));
    const change = next.coins - save.coins;
    Object.assign(save, next);
    if (change > 0) gainFx('coins', change, null, 60);
    if (ack.some(a => a.status === 'insufficient')) boostNotice(1);
    if (scene === 'play') {
      ack.forEach((a, i) => {
        if (a.status !== 'ok') return;
        const k = sent[i].item;
        giftFlying.add(k);
        flyToSlot(k, boostImg(SHOP.find(it => it.id === k), 80), boostOrigins.get(a.id), 1,
          () => { giftFlying.delete(k); updateHammerBtn(); Sound.play('star'); });
      });
      updateHammerBtn();
    }
    ack.forEach(a => boostOrigins.delete(a.id));
    paintWallet();
  }
  // Por sessão, uma resposta de cada vez. Um pedido em voo pode ser seguido
  // por outra compra. Nunca subir uma foto com moedas apenas reservadas.
  let boostFlight = Promise.resolve();
  async function syncBoost(c) {
    for (let i = 0; i < 6 && cloud === c; i++) {
      const q = save.boostLocal, sent = q?.ops || [];
      let r;
      try {
        if (sent.length) {
          r = await cloudCall('/cloud/boost', {
            session: c.session, boostOwner: q.owner, base: save.boostRev || 0,
            ops: sent.map(({ id, item, price }) => ({ id, item, price }))
          });
        } else {
          const { boostLocal, ...data } = save;
          r = await cloudCall('/cloud/save', { session: c.session, boostOwner: boostLocal?.owner, data });
        }
      } catch (e) {
        if (e.status === 409 && e.message === 'boost_busy') continue;
        throw e;
      }
      if (cloud !== c) return;
      if (sent.length || r.delta) { applyBoostReply(r, sent); continue; }
      if (save.boostLocal?.ops.length) continue;
      if (q && r.boostOwner !== q.owner) throw Error('boost_owner');
      if (r.boostOwner && !q) {
        save.boostLocal = { owner: r.boostOwner, ops: [] };
        if (r.data?.boostRev) acceptBoostWallet(r.data);
      }
      applyCloud(r.data);
      return;
    }
    if (cloud === c) cloudPush();
  }
  function acceptBoostWallet(data) {
    save.boostRev = data.boostRev;
    save.coins = data.coins;
    save.items = { ...save.items, ...data.items };
    for (const k of BAR_ORDER) save.items[k] = data.items?.[k] || 0;
  }
  function cloudPush(now) {
    try { if (!CLOUD_ON || !cloud) return; } catch (e) { return; } // persist() pode rodar antes deste bloco existir
    clearTimeout(cloudTimer);
    const c = cloud;
    const go = () => {
      boostFlight = boostFlight.then(() => syncBoost(c)).catch(e => {
        if (cloud !== c) return;
        if (e.status === 401) { cloud = null; lsSet(CLOUD_KEY, 'null'); paintAccount(); }
        else if (save.boostLocal?.ops.length && !e.status) boostNotice(0);
      });
      return boostFlight;
    };
    if (now) return go(); else cloudTimer = setTimeout(go, 4000);
  }
  window.addEventListener('online', () => { if (save.boostLocal?.ops.length) cloudPush(true); });
  // a resposta do servidor já vem juntada com o outro aparelho: entra aqui sem recarregar a página
  function applyCloud(data, join) {
    if (!data || typeof data !== 'object') return;
    const merged = (join || LR.mergeSaves)(save, data), before = progressOf(save), coins = save.coins, blue = save.blue || 0;
    const hadStarter = LRShop.hasStarter(save);
    const hadIcons = LR.ICON_IDS.filter((id) => LR.iconVisible(save, id));
    Object.assign(save, merged);
    // Entrou na conta: tudo o que ela já tem chega sem "Novo!". Resposta de rotina: só o que veio do outro aparelho.
    LR.iconsSync(save, null, !!join);
    for (const id of LR.ICON_IDS) if (!hadIcons.includes(id) && !save.iconsAnn[id] && LR.iconVisible(save, id)) save.iconsAnn[id] = 2;
    for (const k of ['chalRefunded', 'relicSettled', 'relicBasis', 'chalBasis', 'balam']) if (!(k in merged)) delete save[k]; // a marca segue a carteira escolhida
    if (hadStarter !== LRShop.hasStarter(save)) { paintWallet(); if (shopOpen()) LRShop.refresh?.(); }
    // saldo de diamantes que veio da nuvem (ou de um app antigo) entra como moedas; o prêmio semanal tem aviso próprio
    { const c = LR.convertDiamonds(save) - LR.prizePending(save).diamonds * LR.DIAMOND_RATE; if (c > 0 && !save.dconvMsg) save.dconvShow = c; }
    try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    if (window.LRTemple) LRTemple.syncFromSave();
    if (window.LRRestaurar) { LRRestaurar.sync(save); LRRestaurar.refresh(); }
    window.LRMapa?.refresh();
    queuePrizeNotice();
    settleRemovedRewards(); // a nuvem pode trazer prêmios ainda não acertados (login em aparelho novo)
    if (progressOf(save) === before && save.coins === coins && (save.blue || 0) === blue) return;
    if (modalOpen()) return;
    if (scene === 'menu') { paintMenu(); showConversion(); queueTicket(); }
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
    // Uma resposta perdida já pode estar no login. Primeiro acertar os
    // recibos da mesma conta. Nunca transferir reservas para outro titular.
    const sameBoost = r.boostOwner && save.boostLocal?.owner === r.boostOwner;
    if (!sameBoost) {
      if (save.boostLocal?.ops.length) throw Error('boost_pending');
      delete save.boostLocal;
      delete save.boostRev;
      if (r.boostOwner) {
        save.boostLocal = { owner: r.boostOwner, ops: [] };
        if (r.data?.boostRev) acceptBoostWallet(r.data);
      }
      if (r.data) applyCloud(r.data, (mine, account) => LR.loginMerge(mine, account, owner));
    }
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
    if (save.boostLocal && !save.boostLocal.ops.length) {
      delete save.boostLocal;
      delete save.boostRev;
      try { LRStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    }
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
      if (ticketUnlocked()) for (const x of LRRetention.dailyNotes(Date.now(), tk ? { day: tk.n, last: tk.last } : save.dailyReward, LR.TICKET_DAYS, true)) if (x.at.getTime() > now) list.push(note(x.id, T(x.text, { n: x.n }), x.at));
      if (full > now) list.push(note(101, T('note.energy'), new Date(full)));
      if (list.length) await ln.schedule({ notifications: list });
    } catch (e) {}
  }
  // fundo por fase (prévia v7 + tabuleiro v2): 5 fundos originais + 2 novos (patio_claro e templo_escuro) na rotação
  const FUNDOS_1_20 = { 1: 'selva', 2: 'selva', 3: 'cenote', 4: 'patio_claro', 5: 'cenote', 6: 'floresta_nuvens', 7: 'cenote', 8: 'templo_sol', 9: 'floresta_nuvens', 10: 'templo_sol', 11: 'patio_claro', 12: 'lagoa_lua', 13: 'patio_claro', 14: 'floresta_nuvens', 15: 'templo_sol', 16: 'selva', 17: 'templo_escuro', 18: 'floresta_nuvens', 19: 'templo_sol', 20: 'templo_escuro' };
  const TABV2_FUNDOS = { patio_claro: 'assets/tabuleiro_v2/fundos/fundo_fase_claro.png', templo_escuro: 'assets/tabuleiro_v2/fundos/fundo_fase_escuro.png' };
  let tabv2FundosStarted = false;
  function loadTabV2Fundos() {
    if (tabv2FundosStarted || typeof Image === 'undefined') return;
    tabv2FundosStarted = true;
    for (const k in TABV2_FUNDOS) {
      const im = new Image();
      im.onload = () => { V7.bg[k] = im; if (scene === 'play' && level && levelFundo(level) === k) refreshBackdrop(); };
      im.src = TABV2_FUNDOS[k];
    }
  }
  function levelFundo(L) {
    if (!L) return 'selva';
    const id = Number.isInteger(L.id) ? L.id : 0;
    if (id > 0 && FUNDOS_1_20[id]) return FUNDOS_1_20[id];
    if (id > 20) {
      if (L.boss || L.bossKind || L.scarab || L.hard || L.weekly) {
        if (id % 3 === 0) return 'templo_escuro';
        return L.fundo || (id % 2 ? 'templo_sol' : 'lagoa_lua');
      }
      if (id % 7 === 2) return 'patio_claro';
      if (id % 7 === 5) return 'templo_escuro';
    }
    if (L.fundo) return L.fundo;
    if (id % 9 === 0) return 'lagoa_lua';
    if (id % 5 === 0) return 'templo_sol';
    return ['selva', 'cenote', 'floresta_nuvens', 'patio_claro', 'templo_escuro'][id % 5];
  }
  function v7Backdrop(w, h, im) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#0a0907'; g.fillRect(0, 0, w, h);
    const iw = im.naturalWidth, ih = im.naturalHeight, s = Math.max(h / ih, w / iw); // escala pela altura, centralizado
    g.drawImage(im, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
    // véu suave nas bordas: o meio (onde fica o tabuleiro) fica calmo
    const veil = g.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.25, w / 2, h * 0.5, Math.max(w, h) * 0.75);
    veil.addColorStop(0, 'rgba(0,0,0,0.06)'); veil.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = veil; g.fillRect(0, 0, w, h);
    return c;
  }
  function sceneBackdrop() {
    if (scene === 'play' && level) {
      const im = V7.bg[levelFundo(level)] || V7.bg.selva;
      if (im && im.complete && im.naturalWidth) return v7Backdrop(canvas.width, canvas.height, im);
    }
    return ART.drawBackdrop(canvas.width, canvas.height);
  }
  function refreshBackdrop() { backdrop = sceneBackdrop(); }
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, APP ? 2 : 2.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    backdrop = sceneBackdrop();
    // barras do sistema deixando pouca altura útil: telas altas (tutorial, recompensa, menu) usam a versão compacta
    const safeV = safeInset('top') + safeInset('bottom');
    document.documentElement.classList.toggle('lr-short', safeV > 0 && H - safeV < 570);
    document.documentElement.classList.toggle('lr-snug', safeV > 0 && H - safeV < 800);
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
    if (scene === 'play' && level && level.monte && state) { LRBalam.fit(); return; } // Resgate do Balam: tela própria, tabuleiro embaixo
    if (scene === 'play' && level && level.celeiro && state) { LRCeleiro.fit(); return; } // Celeiro do Templo: tela própria
    if (scene === 'play' && level && level.rescue && state && !hud.hidden) rgLayout();
    if (scene === 'play' && level && level.hook && state && !hud.hidden) f1Layout();
    const top = hud.hidden ? 12 : hud.offsetTop + hud.offsetHeight + 6; // sem o deslocamento da animação de entrada
    // banner do AdMob embaixo também na fase (03/12): reserva --ad-space (banner + folga) para a moldura não ficar por baixo
    const adH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const botRes = Math.max(safeInset('bottom'), adH > 0 ? adH + safeInset('bottom') + 10 : 0);
    const availH = H - top - 18 - botRes, availW = Math.min(W, 640) - 20;
    const G = window.ART_DATA && ART_DATA.boardGrid;
    playTop = top;
    const isBattle = !!(level && level.battle && state && state.battle);
    const hasVases = !!(level && !level.hard && !level.weekly && !level.rescue && !level.run && !level.puzzle && level.id >= (window.LRTrilha ? LRTrilha.ABRE_NA_FASE : 21));
    const extraTop = hasVases && !isBattle ? 38 : 0;
    const boostBarH = scene === 'play' && level && !level.hard && !level.weekly && !level.rescue && !level.run && !level.puzzle ? 72 : 0;
    const effAvailH = Math.max(200, availH - extraTop - boostBarH);
    const bossLvl = !!(level && !isBattle && (level.boss || level.scarab || level.bossKind));
    if (isBattle) {
      // A reserva inferior inclui a prateleira real, inclusive em tela curta.
      const shelf = $('boostBar');
      const bottom = H - Math.max(botRes + 66, shelf.offsetHeight + (parseFloat(getComputedStyle(shelf).bottom) || 0) + 6);
      cs = Math.floor(Math.min((W - 4) / (state.W + .46), (bottom - top) * (isFort(level) ? .54 : .62) / state.H, 80));
      cs = Math.max(16, cs);
      ox = Math.round((W - cs * state.W) / 2);
      oy = Math.round(bottom - (state.H + .3) * cs);
    } else if (V7.done && ART.nodeImg('v7_casaD') && !(level && level.hook && f1UmaOn())) {
      const barH = 0; // Barra de vida v2 fica sobre cada chefe, sem duplicar v7_bossbar no topo
      cs = Math.max(20, Math.floor(Math.min(availW / (state.W + 1), effAvailH / (state.H + 0.95 + barH), 82)));
      ox = Math.round((W - cs * state.W) / 2);
      oy = Math.round(top + extraTop + 0.42 * cs + barH * cs + Math.max(0, (effAvailH - (state.H + 0.95 + barH) * cs) * 0.22));
    } else if (ART.board && G && state.W === 8 && state.H === 8) {
      // tabuleiro pintado: a moldura ocupa casas extras em volta da grade
      const px = G.w / 8, py = G.h / 8;
      const L = (G.x - G.visX0) / px, R = (G.visX1 - G.x - G.w) / px, T = (G.y - G.visY0) / py, B = (G.visY1 - G.y - G.h) / py;
      // em tela estreita a moldura pode passar um pouco da borda (até 0,7 casa de cada lado); em cima ela entra por baixo do painel
      // Barra de vida v2 fica sobre cada chefe, sem reservar faixa extra duplicada no topo
      const barH = 0;
      const needH = 8 + T * 0.45 + B * (scene === 'play' && level && level.rescue ? 0.35 : 0.9) + barH;
      // tela estreita (celular): a pedra de fora da moldura pode sair da tela; ficam o filete de ouro e a faixa de glifos (~0,55 casa de cada lado)
      const crop = W < 560 ? Math.max(1.4, L + R - 1.1) : 1.4;
      cs = Math.max(20, Math.floor(Math.min(W / (8 + L + R - crop), effAvailH / needH, 80)));
      ox = Math.round((W - cs * 8) / 2);
      oy = Math.round(top + extraTop + (T * 0.45 + barH) * cs + Math.max(0, (effAvailH - needH * cs) * 0.25));
    } else {
      cs = Math.max(20, Math.floor(Math.min(availW / state.W, effAvailH / state.H, 82)));
      ox = Math.round((W - cs * state.W) / 2);
      oy = Math.round(top + extraTop + Math.max(0, (effAvailH - cs * state.H) * 0.25));
    }
    S = Math.round(cs * dpr);
    buildBoardLayer();
    if (scene === 'play' && level && level.hook && state && !hud.hidden) f1Place();
    if (typeof updateHudDiffSeal === 'function') updateHudDiffSeal();
  }

  // ---------- estado da partida ----------
  // A nuvem pode responder antes de LRCarga.fim(). Só openMenu libera a Home.
  let scene = 'loading', state = null, level = null, busy = false;
  let runStartedAt = 0, runEnded = false, tutorialMove = null;
  let vis = new Map(), dying = [], parts = [], floats = [], glints = [];
  let hitPause = 0;
  // v2 PARTE C: o motor já quebrou tudo; até a hora de cada acerto o desenho segue mostrando a peça/piso de antes
  let held = new Map(), heldPiso = new Map();
  let shake = 0, hint = null, idle = 0, selected = null, drag = null, usedExtra = false, praiseLevel = 0, glintClock = 0;
  // Dica com autonomia (nudging). own = jogadas seguidas feitas sem seguir a dica; seq = dicas seguidas em sequência;
  // bad = trocas inválidas seguidas; at = quando a dica acendeu.
  // Fases 1-5: a melhor jogada da meta; se a pessoa continua parada, as duas joias mostram a direção. 6-10: uma jogada mediana da meta, só brilho.
  // 11+: a dica de sempre. Depois de 3 dicas seguidas, a espera cresce: pensar passa a valer mais que esperar.
  const pace = { own: 0, seq: 0, bad: 0, at: 0 };
  const paceOn = () => !!level && Number.isInteger(level.id) && level.id <= 10 && !level.hard && !level.hook && !level.monte && !level.celeiro;
  let paceBusca = null, paceAchou; // procura da próxima dica: uma troca por quadro enquanto a pessoa pensa
  function pacePensa() { paceBusca = paceBusca || LR.goalSearch(state, false, level.id > 5); return (paceAchou = paceBusca.next().value); }
  const paceWait = () => pace.bad >= 2 ? 1.5 : pace.seq >= 3 ? [6.5, 8, 10][Math.min(2, pace.seq - 3)] : Math.min(8, (level.id <= 5 ? 5 : 6.5) + pace.own * 0.75);
  // 2 pulsos e uma pausa, para não virar pisca-pisca; com menos movimento, brilho parado
  function pacePulse() {
    if (calm()) return 0.6;
    if (!paceOn() || tutorialMove) return 0.5 - 0.5 * Math.cos(now * Math.PI * 2 / 0.9);
    const t = (now - pace.at) % 3.6;
    return t < 2.2 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 1.1) : 0;
  }
  const paceMore = () => paceOn() && level.id <= 5 && !tutorialMove && (pace.bad >= 2 || now - pace.at > 3.6); // reforço
  const paceLean = () => paceMore() && !calm() ? 0.13 * pacePulse() : 0;
  const tkAbertos = document.getElementsByClassName('tk-ovl'); // lista viva: consultada a cada quadro sem varrer a página
  const modalOpen = () => !$('modal').hidden || tkAbertos.length > 0 || !!$('lr-ranking') || !!$('winV7');
  const runMode = () => level && (level.rescue ? 'rescue' : level.weekly ? 'weekly' : level.hard ? 'hard' : 'normal');
  let loseDim = 0, lastOriginCol = 3.5, comboShakePx = 0, comboShakeT = 0, comboShakeDur = 0;
  let activeBooster = null, boostHover = null, v2FxList = [], battleSparks = [], battleTrans = null, battleEnemyFx = new Map();
  let battleMoveCtx = { comboDone: false, cascHits: 0 };
  const v2Imgs = {};
  const fortArt = name => 'assets/v2/forte/' + name + '.webp';
  const isFort = L => !!(L && L.battle && L.towerHp);
  function v2Img(name) {
    let im = v2Imgs[name];
    if (!im) { im = v2Imgs[name] = new Image(); im.src = (name.startsWith('forte/') || name.startsWith('boss31/')) ? 'assets/v2/' + name + '.webp' : 'assets/v2/' + name + '.png'; }
    return im.naturalWidth ? im : null;
  }
  function preloadV2(names) { names.forEach(v2Img); }
  // v2 Item 2: barra de vida modular pedra/jade (<=10 segmentos individuais; >10 continua com marcas a cada 5; zero CSS verde liso)
  function drawHpBarV2(cx, bottomY, hp, max, opts) {
    if (!max || max <= 0) return;
    opts = opts || {};
    const mEsq = v2Img('vida_moldura_esq'), mMeio = v2Img('vida_moldura_meio'), mDir = v2Img('vida_moldura_dir');
    const segOn = v2Img('vida_segmento_cheio'), segOff = v2Img('vida_segmento_vazio'), escIm = v2Img('vida_escudo');
    const bar5 = v2Img('vida_barra_5_vazia');
    const hitAgo = opts.hitAt != null ? (now - opts.hitAt) : 9;
    const shakeX = !calm() && hitAgo >= 0 && hitAgo < 0.25 ? Math.sin(now * 90) * 2 : 0;
    const segCount = Math.min(10, Math.max(2, max));
    const bh = Math.max(14, Math.min(20, Math.round(cs * 0.36)));
    const bw = Math.min(opts.maxW || (cs * 2.4), Math.max(cs * 1.15, segCount * (bh * 0.72) + bh * 0.9));
    const bx = Math.round(cx - bw / 2 + shakeX);
    const by = Math.round(bottomY - bh);
    ctx.save();
    // Moldura de pedra (sem CSS verde liso)
    if (max === 5 && bar5) {
      ctx.drawImage(bar5, bx, by, bw, bh);
    } else if (mEsq && mMeio && mDir) {
      const capW = Math.round(bh * (mEsq.naturalWidth / mEsq.naturalHeight));
      const midW = Math.max(2, bw - capW * 2);
      ctx.drawImage(mEsq, bx, by, capW, bh);
      ctx.drawImage(mMeio, bx + capW - 1, by, midW + 2, bh);
      ctx.drawImage(mDir, bx + bw - capW, by, capW, bh);
    } else {
      ctx.fillStyle = '#231b14'; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#c99a42'; ctx.lineWidth = 1.5; ctx.strokeRect(bx, by, bw, bh);
    }
    const padX = Math.max(3, Math.round(bh * 0.24)), padY = Math.max(2, Math.round(bh * 0.2));
    const inX = bx + padX, inY = by + padY, inW = Math.max(4, bw - padX * 2), inH = Math.max(4, bh - padY * 2);
    if (max <= 10) {
      const gap = max > 6 ? 1 : 1.5;
      const sw = (inW - gap * (max - 1)) / max;
      for (let i = 0; i < max; i++) {
        const sx = inX + i * (sw + gap);
        if (segOff) ctx.drawImage(segOff, sx, inY, sw, inH);
        if (i < hp && segOn) {
          let alpha = 1;
          if (hp === 1 && i === 0 && !calm()) alpha = 0.65 + 0.35 * Math.sin(now * Math.PI * 2);
          ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(segOn, sx, inY, sw, inH); ctx.restore();
        } else if (opts.prevHp != null && i >= hp && i < opts.prevHp && hitAgo >= 0 && hitAgo < 0.35) {
          // Golpe: segmento perdido pisca branco 0.1s e some em 0.25s
          ctx.save();
          if (hitAgo < 0.1) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.95; ctx.fillRect(sx, inY, sw, inH); }
          else if (segOn) { ctx.globalAlpha = Math.max(0, 1 - (hitAgo - 0.1) / 0.25); ctx.drawImage(segOn, sx, inY, sw, inH); }
          ctx.restore();
        }
      }
    } else {
      // HP > 10 (ex.: Golem Gigante 20 HP): barra continua usando pecas de pedra/jade com marcas a cada 5
      if (segOff) ctx.drawImage(segOff, inX, inY, inW, inH);
      const frac = Math.max(0, Math.min(1, hp / max));
      if (frac > 0 && segOn) {
        ctx.save(); ctx.beginPath(); ctx.rect(inX, inY, inW * frac, inH); ctx.clip();
        ctx.drawImage(segOn, inX, inY, inW, inH);
        ctx.restore();
      }
      if (hitAgo >= 0 && hitAgo < 0.12) {
        ctx.save(); ctx.globalAlpha = 0.75 * (1 - hitAgo / 0.12); ctx.fillStyle = '#ffffff'; ctx.fillRect(inX, inY, inW * frac, inH); ctx.restore();
      }
      ctx.strokeStyle = 'rgba(20,14,8,0.75)'; ctx.lineWidth = 1.5;
      for (let m = 5; m < max; m += 5) {
        const mx = inX + inW * (m / max);
        ctx.beginPath(); ctx.moveTo(mx, inY); ctx.lineTo(mx, inY + inH); ctx.stroke();
      }
    }
    // Numero branco centralizado com contorno escuro forte (auditoria Design)
    ctx.font = '900 ' + Math.max(11, Math.round(bh * 0.76)) + 'px Switzer, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#120b05';
    ctx.strokeText(String(Math.max(0, hp)), bx + bw / 2, by + bh / 2 + 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(Math.max(0, hp)), bx + bw / 2, by + bh / 2 + 0.5);
    // Escudo a esquerda quando protegido (estatua com escudo ou totem)
    if (opts.shield && escIm) {
      const es = Math.round(bh * 1.25);
      const shPulse = opts.shieldFlash && (now - opts.shieldFlash) < 0.35 ? 1.25 : 1;
      ctx.drawImage(escIm, bx - es * 0.78 - (es * (shPulse - 1)) / 2, by + (bh - es * shPulse) / 2, es * shPulse, es * shPulse);
    }
    ctx.restore();
  }
  // v2 Item 3: geometria e desenho do campo de batalha acima do tabuleiro
  // A mira, a ocupação de cada faixa e o toque usam a mesma grade.
  let response = null, lastStrike = -10, faceState = '';
  // Desenho novo da construção. As ruínas de campo ('templo') usam a mesma torre; o totem tem as próprias peças.
  const buildingArt = e => e.slots === 5 || e.tipo === 'totem' ? e.tipo : e.tipo === 'templo' ? 'torre' : null;
  const buildingWidth = { torre: 1.55, totem: 1.5, fortaleza: 2.45 }; // maior base, em casas
  const mobileEnemy = e => e.tipo === 'golem' || e.tipo === 'golemGigante';
  const unit = v => Math.min(1, Math.max(0, v));
  // Renderizador de Lost Relics Design Especialista. Tempo em segundos.
  const B = (() => {
    'use strict';
    const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
    const suave = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
    const sai = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3), entra = k => Math.pow(clamp(k, 0, 1), 3);
    const sorte = s => { s = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0; s = Math.imul(s ^ (s >>> 12), 0x297a2d39) >>> 0; s = (s ^ (s >>> 15)) >>> 0; return s / 4294967296; }; };
    let novaTela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const IMG = {}; let ATLAS = null;

    /* ---------- carga ---------- */
    function carregar(base, fazImagem, fazTela, fort) {
      if (fazTela) novaTela = fazTela;
      const abre = fazImagem || (src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('não abriu ' + src)); i.src = src; }));
      return Promise.all(Object.keys(ARQ).filter(k => !IMG[k] && (fort ? !/^(golem|totem)/.test(k) : !k.startsWith("fortaleza"))).map(k => abre(base + ARQ[k]).then(i => { IMG[k] = i; }))).then(() => { ATLAS = Boss31.ATLAS; return Boss31; });
    }
    const ARQ = {
      campo1: 'cenario/caminho-1.webp', campo2: 'cenario/caminho-2.webp', campo3: 'cenario/caminho-3.webp', campo4: 'cenario/caminho-4.webp', mata: 'cenario/mata.webp',
      golem: 'inimigos/golem-partes.webp', golemX: 'inimigos/golem-ruina.webp', golem1: 'inimigos/golem-partes-rachado.webp', golem2: 'inimigos/golem-partes-quebrado.webp',
      torre: 'inimigos/torre.webp', torreR: 'inimigos/torre-rachada.webp', torreX: 'inimigos/torre-ruina.webp',
      totem: 'inimigos/totem.webp', totemR: 'inimigos/totem-rachado.webp', totemX: 'inimigos/totem-ruina.webp',
      fortaleza: 'inimigos/fortaleza.webp', fortalezaR: 'inimigos/fortaleza-rachada.webp', fortalezaX: 'inimigos/fortaleza-ruina.webp',
      fx: 'fx/pecas.webp', broca: 'fx/broca.webp', barra: 'hud/vida-moldura.webp',
      chefe: 'hud/chefe-repouso.webp', chefePisca: 'hud/chefe-pisca.webp', chefeOlha: 'hud/chefe-olha.webp', chefeDor: 'hud/chefe-impacto.webp', chefeRi: 'hud/chefe-provoca.webp', chefeFim: 'hud/chefe-derrota.webp',
    };
    const brancos = new Map();
    function clara(img) { // cópia quase branca, feita uma vez, para o clarão do acerto
      let c = brancos.get(img); if (c) return c;
      c = novaTela(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fffdf2'; g.fillRect(0, 0, c.width, c.height); brancos.set(img, c); return c;
    }

    /* ---------- golem: esqueleto ---------- */
    // pivôs em px da peça original; e = tamanho da peça no corpo
    const P = {
      corpo: { a: [326, 841], e: 1 }, 'corpo-grito': { a: [326, 841], e: 1 }, 'corpo-dor': { a: [326, 841], e: 1 },
      ombro: { a: [165, 150], e: 1.04 }, braco: { a: [138, 70], b: [96, 262], e: 1 }, mao: { a: [128, 52], b: [112, 398], e: 1.02 }, perna: { a: [128, 310], e: 1 },
    };
    const ALT = 930, BACIA = -89; // altura do modelo e fundo do corpo, em px originais
    const base = () => ({ x: 0, cy: 0, roll: 0, sx: 1, sy: 1, hr: 0, hy: 0, face: 'corpo',
      pes: [{ x: -172, y: 0, l: 0, s: 1 }, { x: 172, y: 0, l: 0, s: 1 }],
      br: [{ ex: -42, ey: 186, fx: -46, fy: 530, s: 1 }, { ex: 42, ey: 186, fx: 46, fy: 530, s: 1 }] });

    function posa(acao, t) {
      const p = base();
      if (acao === 'anda') { // t = fração do ciclo (dois passos): bamboleio curto e pesado
        const f = t - Math.floor(t);
        for (let i = 0; i < 2; i++) {
          const lado = i ? 1 : -1, q = (f + i * .5) % 1; let z, l = 0;
          if (q < .6) z = 1 - 2 * q / .6; else { const v = (q - .6) / .4; z = -1 + 2 * suave(Math.pow(v, .85)); l = Math.pow(Math.sin(Math.PI * Math.pow(v, .8)), 1.15); }
          const e = p.pes[i]; e.y = z * 24; e.l = l; e.s = 1 + z * .06 + l * .04; e.x = lado * (172 - l * 4);
          const b = Math.cos(TAU * (q - .04)), fr = (1 - b) / 2, a = p.br[i]; // braço contrário à perna; fr 1 = à frente
          a.ex = lado * lerp(48, 30, fr); a.ey = lerp(186, 178, fr); a.fx = lado * lerp(66, -22, fr); a.fy = lerp(502, 456, fr); a.s = 1 + (fr - .5) * .16;
        }
        const w = Math.cos(TAU * (f - .82)); p.x = 26 * w; p.roll = .070 * w; p.hr = -.03 * w;
        const c = ((f * 2) % 1), queda = Math.exp(-Math.pow((c - .1) / .085, 2)) + Math.exp(-Math.pow((c - 1.1) / .085, 2)); // peso ao pisar
        p.cy = 16 * queda - 18 * Math.sin(Math.PI * clamp((c - .15) / .85, 0, 1)); p.sy = 1 - .04 * queda; p.sx = 1 + .03 * queda;
        const atraso = ((c + .93) % 1), q2 = Math.exp(-Math.pow((atraso - .1) / .09, 2)); p.hy = 12 * q2;
        return p;
      }
      if (acao === 'ataca') { // t em 0..1; golpe em .46
        const sobe = suave(t / .30), bate = entra((t - .34) / .12), volta = suave((t - .70) / .30);
        const alto = sobe * (1 - bate), chao = bate * (1 - volta);
        const treme = t > .46 && t < .72 ? Math.sin((t - .46) * 150) * 7 * (1 - (t - .46) / .26) : 0;
        p.cy = -30 * alto + 62 * chao + treme * .6; p.sy = 1 + .05 * alto - .09 * chao; p.sx = 1 - .03 * alto + .06 * chao; p.hy = -10 * alto + 16 * chao;
        p.pes[0].x -= 20 * (alto + chao); p.pes[1].x += 20 * (alto + chao); p.hr = treme * .002;
        for (let i = 0; i < 2; i++) {
          const l = i ? 1 : -1, r = p.br[i], c = base().br[i];
          const A = [l * 64, -196, l * 6, -540, 1.02], B = [l * 6, 190, -l * 190, 500, 1.22];
          let v;
          if (t < .34) {
            const arco = (x0, y0, x1, y1, k) => { let a = Math.atan2(y0, l * x0), b = Math.atan2(y1, l * x1); if (a < -.5) a += TAU; if (b > 1.6) b -= TAU; const g = lerp(a, b, k), d = lerp(Math.hypot(x0, y0), Math.hypot(x1, y1), k) * (1 + .10 * Math.sin(Math.PI * k)); return [l * Math.cos(g) * d, Math.sin(g) * d]; };
            const e = arco(c.ex, c.ey, A[0], A[1], sobe), m = arco(c.fx - c.ex, c.fy - c.ey, A[2] - A[0], A[3] - A[1], suave(t / .30 * 1.05 - .05)); v = [e[0], e[1], e[0] + m[0], e[1] + m[1], lerp(1, A[4], sobe)];
          }
          else v = [0, 1, 2, 3, 4].map(k => { const g = lerp(A[k], B[k], bate); return lerp(g, k < 4 ? [c.ex, c.ey, c.fx, c.fy][k] : 1, volta); });
          r.ex = v[0]; r.ey = v[1]; r.fx = v[2]; r.fy = v[3]; r.s = v[4];
        }
        p.face = t > .16 && t < .80 ? 'corpo-grito' : 'corpo';
        return p;
      }
      if (acao === 'impacto') { // 0..1
        const k = sai(t / .16) * (1 - suave((t - .28) / .72)), v = Math.sin(t * 34) * Math.exp(-t * 5.5);
        p.cy = 20 * k; p.sy = 1 - .08 * k; p.sx = 1 + .06 * k; p.hy = -14 * k + 12 * v; p.hr = .05 * v; p.x = 14 * v; p.roll = .04 * v;
        for (let i = 0; i < 2; i++) { const l = i ? 1 : -1, r = p.br[i]; r.ex += l * 44 * k; r.ey -= 40 * k; r.fx += l * 104 * k; r.fy -= 90 * k; p.pes[i].x += l * 12 * k; }
        p.face = t < .74 ? 'corpo-dor' : 'corpo'; return p;
      }
      const s = Math.sin(TAU * t); // parado: t = fração do respiro
      p.sy = 1 + .014 * s; p.cy = -2 * s; p.hy = -4 * Math.sin(TAU * (t - .08)); for (const a of p.br) { a.fy -= 5 * s; a.fx *= 1 + .08 * s; }
      return p;
    }

    const mistura = (a, b, k) => { if (k >= 1 || !a) return b; const m = (x, y) => typeof y === 'number' ? lerp(x == null ? y : x, y, k) : Array.isArray(y) ? y.map((v, i) => m(x[i], v)) : y && typeof y === 'object' ? Object.fromEntries(Object.keys(y).map(q => [q, m(x[q], y[q])])) : y; return m(a, b); };

    // devolve a lista de peças com matriz, na ordem de pintura
    function monta(p) {
      const L = [], rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
      const osso = (n, A, B, larg, vira) => { const d = P[n], dx = d.b[0] - d.a[0], dy = d.b[1] - d.a[1], l = Math.hypot(dx, dy), th = Math.atan2(dy, dx), X = B[0] - A[0], Y = B[1] - A[1], C = Math.hypot(X, Y) || 1;
        L.push({ n, m: comp([[1, 0, 0, 1, A[0], A[1]], giro(Math.atan2(Y, X)), [C / l, 0, 0, d.e * larg * (vira ? -1 : 1), 0, 0], giro(-th), [1, 0, 0, 1, -d.a[0], -d.a[1]]]) }); };
      const solto = (n, x, y, a, ex, ey) => { const d = P[n]; L.push({ n, m: comp([[1, 0, 0, 1, x, y], giro(a), [d.e * ex, 0, 0, d.e * ey, 0, 0], [1, 0, 0, 1, -d.a[0], -d.a[1]]]) }); };
      // ordem: pernas, corpo com o rosto, braços, ombreiras; tudo em poucas peças grandes
      [0, 1].map(i => ({ i, l: i ? 1 : -1, e: p.pes[i] })).sort((a, b) => a.e.y - b.e.y).forEach(({ i, l, e }) => solto('perna', e.x, e.y - e.l * 74, -l * .05 * e.l, (i ? 1 : -1) * e.s, e.s));
      const tb = [p.x, BACIA + p.cy], noCorpo = (x, y) => { const v = rot(x * p.sx, y * p.sy, p.roll); return [tb[0] + v[0], tb[1] + v[1]]; };
      const corpo = () => solto(p.face, tb[0], tb[1], p.roll, p.sx, p.sy);
      const bracos = [0, 1].map(i => { const l = i ? 1 : -1, a = p.br[i], o = noCorpo(l * 352, -608); return { i, l, o, c: [o[0] + a.ex, o[1] + a.ey], f: [o[0] + a.fx, o[1] + a.fy], s: a.s }; }).sort((a, b) => a.s - b.s);
      corpo();
      for (const k of bracos) { osso('braco', k.o, k.c, (k.s + 1) / 2, k.i === 1); osso('mao', k.c, k.f, k.s, k.i === 0); }
      for (const k of bracos) { const sobe = clamp(-(k.c[1] - k.o[1]) / 200, 0, 1), o = noCorpo(k.l * 338, -590 + p.hy - 34 * sobe); solto('ombro', o[0], o[1], p.roll + p.hr + k.l * -.42 * sobe, k.l === 1 ? -1 : 1, 1); }
      return L;
    }
    const giro = a => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
    const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    const comp = l => l.reduce(mul);

    let oficina = null;
    function pinta(ctx, L, folha, clarao) {
      const E = ATLAS.escala;
      const passa = (img, ctx) => { for (const q of L) { const r = ATLAS.pecas[q.n]; ctx.save(); ctx.transform(q.m[0], q.m[1], q.m[2], q.m[3], q.m[4], q.m[5]); ctx.scale(1 / E, 1 / E); ctx.drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore(); } };
      passa(folha, ctx); if (clarao <= .01) return;
      // silhueta clara do corpo inteiro, em meia resolução (modelo 1400 x 1500, pés em 700,1420)
      const c = oficina || (oficina = novaTela(700, 750)), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 700, 750); g.setTransform(.5, 0, 0, .5, 350, 710); passa(clara(folha), g);
      ctx.save(); ctx.globalAlpha *= Math.min(1, clarao); ctx.drawImage(c, -700, -1420, 1400, 1500); ctx.restore();
    }

    const DUR = { ataca: 1.25, impacto: .55, cai: 1.05 }, GOLPE = .46;
    class Golem {
      constructor(o) { o = o || {}; this.semente = o.semente || 1; this.ciclo = o.ciclo || 1.24; this.t = (o.fase || 0); this.acao = 'parado'; this.vida = 1; this.claro = 0; this.ant = null; this.mis = 1; this.golpe = false; this.pisou = 0; }
      faz(a) { if (this.acao === 'cai') return; if (a === this.acao && (a === 'anda' || a === 'parado')) return; this.ant = this.atual; this.mis = 0; this.acao = a; this.t = 0; if (a === 'impacto') this.claro = 1; if (a === 'cai') { this.claro = 1; this.queda = quebra(monta(this.atual || posa('parado', 0)), this.semente); } }
      // avança dt segundos; devolve 'pisou', 'golpe' ou 'fim' no instante do acontecimento
      passa(dt) {
        let ev = null; const t0 = this.t; this.t += dt; this.mis = Math.min(1, this.mis + dt / .13); this.claro = Math.max(0, this.claro - dt / .17);
        if (this.acao === 'anda') { const a = Math.floor((t0 / this.ciclo) * 2 - .1), b = Math.floor((this.t / this.ciclo) * 2 - .1); if (b > a) ev = 'pisou'; this.pose = posa('anda', this.t / this.ciclo); }
        else if (this.acao === 'parado') this.pose = posa('parado', this.t / 2.6);
        else if (this.acao !== 'cai') { const d = DUR[this.acao]; if (this.acao === 'ataca' && t0 / d < GOLPE && this.t / d >= GOLPE) ev = 'golpe'; if (this.t >= d) { const era = this.volta || 'parado'; this.faz(era); ev = 'fim'; this.pose = posa(era, 0); } else this.pose = posa(this.acao, this.t / d); }
        else if (t0 < DUR.cai && this.t >= DUR.cai) ev = 'fim';
        if (this.acao !== 'cai') this.atual = mistura(this.ant, this.pose, suave(this.mis));
        return ev;
      }
      // x,y = meio dos pés no chão; h = altura do corpo em px
      desenha(ctx, x, y, h) {
        if (!this.atual) this.passa(0); const s = h / ALT, f = this.vida > .66 ? IMG.golem : this.vida > .33 ? IMG.golem1 : IMG.golem2; ctx.save(); ctx.translate(x, y);
        const cai = this.acao === 'cai'; sombra(ctx, (cai ? 0 : this.atual.x * .5) * s, 6 * s, (cai ? 520 : 400) * s, 78 * s, .36); ctx.scale(s, s);
        const some = cai ? suave((this.t - .44) / .16) : 0;
        if (some < 1) { ctx.save(); ctx.globalAlpha *= 1 - some; pinta(ctx, cai ? quadroQueda(this.queda, this.t) : monta(this.atual), cai ? IMG.golem2 : f, this.claro * .9); ctx.restore(); }
        if (cai && this.t > .40) { const q = suave((this.t - .40) / .12), u = clamp((this.t - .46) / .3, 0, 1), am = Math.sin(u * TAU) * (1 - u) * .09, R = Boss31.RUINA, e = 1250 / R[2]; ctx.save(); ctx.globalAlpha *= q; ctx.scale(e * (1 + am), e * (1 - am)); ctx.drawImage(IMG.golemX, -R[0], -R[1]); ctx.restore(); }
        ctx.restore();
      }
    }
    function quebra(L, sem) { // cada pedra ganha voo próprio e assenta num monte
      const r = sorte(sem * 77 + 5);
      return L.map(q => { const a = ATLAS.pecas[q.n], c = [a[2] / ATLAS.escala / 2, a[3] / ATLAS.escala / 2], cx = q.m[0] * c[0] + q.m[2] * c[1] + q.m[4], cy = q.m[1] * c[0] + q.m[3] * c[1] + q.m[5];
        const corpo = q.n.startsWith('corpo'), lado = cx > 0 ? 1 : -1, d = { perna: [190, 90, .9, 0], braco: [330, 150, .9, 3], mao: [470, 120, 1.2, 4], ombro: [520, 130, .7, 5] }[q.n];
        return corpo ? { n: 'corpo-dor', m: q.m, c, cx, cy, fx: 0, fy: -360, gira: -.10, atraso: .02, salto: 60, z: 1 }
          : { n: q.n, m: q.m, c, cx, cy, fx: lado * (d[0] + (r() - .5) * 40), fy: -d[1] - r() * 14, gira: lado * (d[2] + r() * .4), atraso: r() * .05, salto: 60 + r() * 90, z: d[3] }; }).sort((a, b) => a.z - b.z);
    }
    function quadroQueda(Q, t) {
      return Q.map(q => { const d = .50 + (q.z === 1 ? .06 : 0), k = clamp((t - q.atraso) / d, 0, 1), x = lerp(q.cx, q.fx, sai(k)); let y;
        const sobe = 4 * k * (1 - k) * q.salto; y = lerp(q.cy, q.fy, k * k) - sobe * .55; const r = clamp((t - q.atraso - d) / .24, 0, 1); if (r > 0 && r < 1) y -= Math.sin(Math.PI * r) * 26; const a = q.gira * sai(k) + (r > 0 && r < 1 ? Math.sin(r * Math.PI) * .05 : 0);
        return { n: q.n, m: comp([[1, 0, 0, 1, x, y], giro(a), [1, 0, 0, 1, -q.cx, -q.cy], q.m]) }; });
    }

    function sombra(ctx, x, y, rx, ry, a) { ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); const g = ctx.createRadialGradient(0, 0, rx * .25, 0, 0, rx); g.addColorStop(0, 'rgba(24,52,14,' + a + ')'); g.addColorStop(.7, 'rgba(24,52,14,' + a * .72 + ')'); g.addColorStop(1, 'rgba(24,52,14,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore(); }

    /* ---------- cenário contínuo ---------- */
    // Uma faixa só, do primeiro campo (embaixo) ao templo (em cima), em 4 pedaços.
    // W = largura da tela; fundo = y do topo do tabuleiro; pos = campo atual, 0 a 2, com fração durante o avanço
    const FAIXA = { larg: 1170, alt: 4900, pedaco: 1225, passo: 1320, pe: 4490, folga: 5 }; // folga: sobra lateral em px de tela, para o tremor não mostrar borda
    const escFaixa = (W, fundo) => Math.max((W + FAIXA.folga * 2) / FAIXA.larg, fundo / (FAIXA.pe - 2 * FAIXA.passo));
    function cenario(ctx, W, fundo, pos) {
      const s = escFaixa(W, fundo); // tela muito alta: cresce em vez de faltar fundo
      const x = (W - FAIXA.larg * s) / 2, y0 = fundo - (FAIXA.pe - pos * FAIXA.passo) * s;
      for (let i = 0; i < 4; i++) { const y = y0 + i * FAIXA.pedaco * s, h = FAIXA.pedaco * s; if (y + h < 0 || y > fundo + 240 * s) continue; ctx.drawImage(IMG['campo' + (i + 1)], x, y, FAIXA.larg * s, h + .7); }
      return FAIXA.passo * s; // quanto a faixa anda por campo, em px de tela
    }
    // casas claras do gramado, alinhadas às colunas do tabuleiro: x0 = esquerda da 1ª coluna, cs = casa
    function chao(ctx, W, fundo, pos, x0, cs, cols) {
      cols = cols || 8; const passo = FAIXA.passo * escFaixa(W, fundo), h = cs * .84, n = 4;
      ctx.save(); ctx.fillStyle = '#f4ff9a'; const a0 = ctx.globalAlpha;
      for (let c = Math.floor(pos); c <= Math.ceil(pos); c++) { const base = fundo + (pos - c) * passo;
        for (let l = 0; l < n; l++) { const y = base - (l + 1) * h - cs * .06, f = [.75, 1, .85, .4][l]; if (y > fundo || y + h < 0) continue; for (let k = -1; k <= cols; k++) if ((k + l) & 1) { ctx.globalAlpha = a0 * .19 * f; ctx.beginPath(); const r = cs * .07, X = x0 + k * cs + 1, Y = y + 1, w = cs - 2, H = h - 2; if (ctx.roundRect) ctx.roundRect(X, Y, w, H, r); else ctx.rect(X, Y, w, H); ctx.fill(); } } }
      ctx.restore();
    }
    // topo = onde a mata começa a cobrir o gramado (já escondido pelo tabuleiro); vai até o fim da tela
    function mata(ctx, W, topo, H) { const m = IMG.mata, s = Math.max(W / m.width, (H - topo) / m.height); ctx.drawImage(m, (W - m.width * s) / 2, topo, m.width * s, m.height * s); }

    /* ---------- torre e fortaleza ---------- */
    class Estrutura {
      constructor(tipo) { this.tipo = tipo; this.vida = 1; this.t = 9; this.claro = 0; this.morta = false; this.tm = 0; this.racha = 0; this.lado = 1; }
      impacto() { if (this.morta) return; this.t = 0; this.claro = 1; this.lado *= -1; }
      defende() { if (this.morta) return; this.t = 0; this.claro = .45; this.lado *= -1; } // escudo devolve a joia: treme, sem dano
      cai() { if (this.morta) return; this.morta = true; this.tm = 0; this.claro = 1; }
      passa(dt) { this.t += dt; this.claro = Math.max(0, this.claro - dt / .17); this.racha = clamp(this.racha + (this.vida <= .5 ? dt / .1 : -dt), 0, 1); if (this.morta) { const a = this.tm; this.tm += dt; if (a < .5 && this.tm >= .5) return 'fim'; } return null; }
      desenha(ctx, x, y, w) { // x,y = meio da base; w = largura da base
        const A = IMG[this.tipo], B = IMG[this.tipo + 'R'], C = IMG[this.tipo + 'X'], M = Boss31.ESTRUTURAS[this.tipo], e = w / M.base;
        const bota = (img, ref, sx, sy, dx, dy, al) => { ctx.save(); ctx.globalAlpha *= al; ctx.translate(x + dx, y + dy); ctx.scale(e * sx, e * sy); ctx.drawImage(img, -ref[0], -ref[1]); if (this.claro > .01) { ctx.globalAlpha *= this.claro * .9; ctx.drawImage(clara(img), -ref[0], -ref[1]); } ctx.restore(); };
        sombra(ctx, x, y - w * .07, w * .60, w * .15, .38);
        if (!this.morta) { const v = Math.sin(this.t * 46) * Math.exp(-this.t * 9), k = Math.exp(-this.t * 11); if (this.racha < 1) bota(A, M.a, 1 + .035 * k, 1 - .05 * k, v * w * .028 * this.lado, 0, 1); if (this.racha > 0) bota(B, M.b, 1 + .035 * k, 1 - .05 * k, v * w * .028 * this.lado, 0, this.racha); return; }
        const k = clamp(this.tm / .42, 0, 1), tr = Math.sin(this.tm * 70) * w * .018 * (1 - k);
        if (k < 1) { ctx.save(); ctx.beginPath(); ctx.rect(x - w * 2, y - w * 4, w * 4, w * 4 + 1 + w * .02); ctx.clip(); bota(B, M.b, 1 + .10 * k, 1 - .18 * k, tr, w * 1.15 * k * k, 1 - suave((k - .62) / .38)); ctx.restore(); }
        const q = suave((this.tm - .16) / .2); if (q > 0) { const s = 1 + .10 * Math.sin(Math.PI * clamp((this.tm - .3) / .26, 0, 1)); bota(C, M.c, lerp(.86, 1, q), lerp(.55, 1, q) / s * 1, 0, 0, q); }
      }
    }

    /* ---------- retrato do chefe ---------- */
    class Retrato {
      constructor(sem) { this.r = sorte(sem || 9); this.t = 0; this.prox = 1.6; this.ate = 0; this.idle = 'chefe'; this.est = null; this.te = 0; this.ant = 'chefe'; this.f = 1; }
      faz(e) { if (this.est === 'derrota') return; this.est = e; this.te = 0; } // 'impacto' | 'provoca' | 'derrota'
      passa(dt) { this.t += dt; this.te += dt; if (this.est === 'impacto' && this.te > .55 || this.est === 'provoca' && this.te > 1.7) this.est = null;
        if (this.t > this.prox) { const k = this.r(); this.idle = k < .62 ? 'chefePisca' : 'chefeOlha'; this.ate = this.t + (k < .62 ? .13 : 1.1); this.prox = this.ate + 1.1 + this.r() * 2.2; } if (this.t > this.ate) this.idle = 'chefe';
        const n = this.nome(); if (n !== this.alvo) { this.ant = this.alvo || n; this.alvo = n; this.f = 0; } this.f = Math.min(1, this.f + dt / .07); }
      nome() { return this.est === 'impacto' ? 'chefeDor' : this.est === 'provoca' ? 'chefeRi' : this.est === 'derrota' ? 'chefeFim' : this.idle; }
      desenha(ctx, x, y, l) { // canto superior esquerdo, lado l
        const h = this.est === 'impacto' ? Math.sin(this.te * 52) * Math.exp(-this.te * 9) * l * .05 : 0, p = this.est === 'provoca' ? 1 + .025 * Math.abs(Math.sin(this.te * 9)) * Math.exp(-this.te) : 1;
        ctx.save(); ctx.translate(x + l / 2 + h, y + l / 2); ctx.scale(p, p); if (this.f < 1 && IMG[this.ant]) ctx.drawImage(IMG[this.ant], -l / 2, -l / 2, l, l); ctx.globalAlpha *= this.f; ctx.drawImage(IMG[this.alvo || 'chefe'], -l / 2, -l / 2, l, l);
        if (this.est === 'impacto' && this.te < .12) { ctx.globalAlpha *= (1 - this.te / .12) * .55; ctx.drawImage(clara(IMG.chefeDor), -l / 2, -l / 2, l, l); } ctx.restore(); }
    }

    /* ---------- barra de vida ---------- */
    // cx,y = meio e topo; v = vida mostrada 0..1; vA = vida antiga (rastro claro); n = número que resta
    function vida(ctx, cx, y, larg, v, vA, n, fonte) {
      const M = Boss31.BARRA, im = IMG.barra, alt = Math.max(11, larg * .17), x = cx - larg / 2, pt = alt * M.ponta / im.height, r = [x + pt * .8, y + alt * .20, larg - pt * 1.6, alt * .60];
      ctx.save(); ctx.fillStyle = '#1d120d'; ctx.fillRect(r[0], r[1], r[2], r[3]); if (vA > v) { ctx.fillStyle = '#ffe9b0'; ctx.fillRect(r[0], r[1], r[2] * clamp(vA, 0, 1), r[3]); }
      const g = ctx.createLinearGradient(0, r[1], 0, r[1] + r[3]); g.addColorStop(0, '#ff7a63'); g.addColorStop(.32, '#ee2f2b'); g.addColorStop(1, '#a80f1c'); ctx.fillStyle = g; ctx.fillRect(r[0], r[1], r[2] * clamp(v, 0, 1), r[3]);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(r[0], r[1] + r[3] * .1, r[2] * clamp(v, 0, 1), r[3] * .16);
      const c = M.ponta, q = im.width; ctx.drawImage(im, 0, 0, c, im.height, x, y, pt, alt); ctx.drawImage(im, c, 0, q - 2 * c, im.height, x + pt - .4, y, larg - 2 * pt + .8, alt); ctx.drawImage(im, q - c, 0, c, im.height, x + larg - pt, y, pt, alt);
      if (n != null) { const f = Math.max(11, alt * .92); ctx.font = '900 ' + f + 'px ' + (fonte || 'system-ui, sans-serif'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = f * .3; ctx.strokeStyle = '#3a0d10'; ctx.strokeText(n, cx, y + alt * .53); ctx.fillStyle = '#fff'; ctx.fillText(n, cx, y + alt * .53); }
      ctx.restore(); return alt;
    }

    /* ---------- efeitos ---------- */
    const COR = { verde: ['#0f8f2c', '#35d94a', '#d8ffc4'], vermelho: ['#b80f1e', '#ff3d3a', '#ffd9c8'], roxo: ['#6a1fc0', '#b45cff', '#f0dcff'], amarelo: ['#d98a00', '#ffc928', '#fff6c0'], azul: ['#0f56c8', '#2f9dff', '#d4f0ff'] };
    const cometas = {};
    function cometa(cor) { // núcleo branco, corpo na cor da joia, línguas soltas e faíscas na cauda
      if (cometas[cor]) return cometas[cor]; const C = COR[cor] || COR.verde, W = 128, H = 420, X = 64, Y = 58, c = novaTela(W, H), g = c.getContext('2d'), r = sorte(cor.length * 31 + cor.charCodeAt(0));
      const bola = (x, y, a, cc, m) => { const q = g.createRadialGradient(x, y, 0, x, y, a); q.addColorStop(0, cc); q.addColorStop(m, cc); q.addColorStop(1, cc + '00'); g.fillStyle = q; g.beginPath(); g.arc(x, y, a, 0, TAU); g.fill(); };
      const lingua = (larg, comp, dx, cc, al) => { const q = g.createLinearGradient(0, Y, 0, Y + comp); q.addColorStop(0, cc); q.addColorStop(.35, cc); q.addColorStop(1, cc + '00'); g.globalAlpha = al; g.fillStyle = q; g.beginPath(); g.moveTo(X - larg, Y); g.bezierCurveTo(X - larg, Y - larg * 1.3, X + larg, Y - larg * 1.3, X + larg, Y); g.bezierCurveTo(X + larg * .9, Y + comp * .35, X + dx + larg * .3, Y + comp * .6, X + dx, Y + comp); g.bezierCurveTo(X + dx - larg * .3, Y + comp * .6, X - larg * .9, Y + comp * .35, X - larg, Y); g.fill(); };
      g.globalAlpha = .55; bola(X, Y, 56, C[1], 0); lingua(30, 330, 0, C[0], .55); lingua(24, 250, -17, C[1], .75); lingua(24, 285, 15, C[1], .75); lingua(23, 345, 0, C[1], .9); lingua(15, 215, 4, C[2], .85); lingua(8, 130, 0, '#ffffff', .95); g.globalAlpha = 1; bola(X, Y - 1, 21, '#ffffff', .45);
      for (let i = 0; i < 22; i++) { const k = r(), y = Y + 70 + k * 270, x = X + (r() - .5) * (62 - k * 20), a = 2 + r() * 4 * (1 - k * .5); g.globalAlpha = 1 - k * .7; g.fillStyle = r() < .45 ? '#ffffff' : C[2]; g.beginPath(); g.moveTo(x, y - a * 1.7); g.quadraticCurveTo(x, y, x + a, y); g.quadraticCurveTo(x, y, x, y + a * 1.7); g.quadraticCurveTo(x, y, x - a, y); g.quadraticCurveTo(x, y, x, y - a * 1.7); g.fill(); }
      return cometas[cor] = c; }
    // disparo da joia: sobe SEMPRE reto na própria coluna, na mesma velocidade; não procura alvo.
    // x = meio da coluna, y = ponta, idade = segundos desde que saiu, tam = casa do tabuleiro em px
    function disparo(ctx, x, y, cor, idade, tam) { const e = tam * .80 / 68, cresce = Math.min(1, idade / .08); ctx.save(); ctx.translate(x, y); ctx.scale(e, e * lerp(.35, 1, cresce)); ctx.drawImage(cometa(cor), -64, -58); ctx.restore(); }
    // o mesmo por fração: k = 0..1 de y0 a y1. Sem inimigo na coluna, use y1 = -tam * 5 (sai pelo alto da tela)
    function salva(ctx, x, y0, y1, cor, k, tam) { if (k <= 0 || k >= 1) return; disparo(ctx, x, lerp(y0, y1, k), cor, k * .45, tam); }

    // broca de jade e ouro: entra por baixo, sobe a coluna girando e sai reta para o inimigo
    class Broca {
      constructor(x, y0, tam) { this.x = x; this.y = y0; this.tam = tam; this.t = 0; } // y = ponta da broca
      passa(dt, v) { this.t += dt; if (this.t > .22) this.y -= v * Math.min(1, (this.t - .22) / .12) * dt; } // .22 s de preparo, depois v px/s
      desenha(ctx) { const im = IMG.broca, prep = clamp(this.t / .22, 0, 1), h = this.tam * 1.62, e = h / im.height, w = im.width, a = im.height, corre = clamp((this.t - .22) / .15, 0, 1), y = this.y + (prep < 1 ? Math.sin(prep * Math.PI) * h * .12 : 0);
        ctx.save(); ctx.translate(this.x + Math.sin(this.t * 95) * this.tam * .018, y); 
        if (corre > 0) { const g = ctx.createLinearGradient(0, h * .8, 0, h * 2.5); g.addColorStop(0, 'rgba(255,246,190,' + .85 * corre + ')'); g.addColorStop(.4, 'rgba(255,200,60,' + .5 * corre + ')'); g.addColorStop(1, 'rgba(255,170,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-this.tam * .36, h * .9); ctx.lineTo(this.tam * .36, h * .9); ctx.quadraticCurveTo(this.tam * .22, h * 1.8, 0, h * 2.5); ctx.quadraticCurveTo(-this.tam * .22, h * 1.8, -this.tam * .36, h * .9); ctx.fill(); }
        ctx.scale(e, e); ctx.drawImage(im, -w / 2, 0);
        // rosca girando: o cone cresce a partir da ponta, em laço curto
        const z = (this.t * 7) % 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * .41, a * .46); ctx.quadraticCurveTo(0, a * .60, -w * .41, a * .46); ctx.closePath(); ctx.clip();
        for (const [k, al] of [[z, 1], [z - 1, z]]) { const q = 1.22 + k * .30; ctx.globalAlpha = al; ctx.drawImage(im, 0, 0, w, a * .46, -w / 2 * q, 0, w * q, a * .46 * q); }
        ctx.restore(); }
    }
    // joia que estoura no tabuleiro: clarão curto e seis lascas da cor dela
    class Brilho {
      constructor(x, y, cor, tam, sem) { this.x = x; this.y = y; this.C = COR[cor] || COR.verde; this.tam = tam; this.t = 0; const r = sorte(sem || 3); this.p = []; for (let i = 0; i < 6; i++) this.p.push([TAU * (i + r() * .6) / 6, .55 + r() * .45, r() < .3 ? 2 : 1, .09 + r() * .07]); }
      passa(dt) { this.t += dt; return this.t < .38; }
      desenha(ctx) { const k = this.t / .38, T = this.tam, s = sai(k); ctx.save(); ctx.translate(this.x, this.y);
        if (k < .5) { const R = T * (.3 + .35 * s), g = ctx.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(255,255,255,' + (1 - k * 2) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); }
        ctx.globalAlpha *= 1 - k * k; for (const [a, d, c, l] of this.p) { const x = Math.cos(a) * d * T * s, y = Math.sin(a) * d * T * s + T * .5 * k * k, q = l * T * (1 - k * .5); ctx.fillStyle = this.C[c]; ctx.beginPath(); ctx.moveTo(x, y - q); ctx.lineTo(x + q * .7, y); ctx.lineTo(x, y + q); ctx.lineTo(x - q * .7, y); ctx.fill(); } ctx.restore(); }
    }

    // lascas na cor do alvo: 'barro' (torre e fortaleza), 'ametista' (totem) ou 'areia' (golem); tingidas uma vez só
    const TOM = { barro: 'rgba(232,74,38,.62)', ametista: 'rgba(158,92,196,.62)', areia: 'rgba(228,186,118,.62)' }, tingidos = {};
    function lascas(tom) { if (!tom) return IMG.fx; if (tingidos[tom]) return tingidos[tom]; const c = novaTela(IMG.fx.width, IMG.fx.height), g = c.getContext('2d'); g.drawImage(IMG.fx, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = TOM[tom] || TOM.areia; g.fillRect(0, 0, c.width, c.height); return tingidos[tom] = c; }
    function pedra(ctx, n, x, y, l, a, al, tom) { const r = Boss31.FX[n]; if (!r) return; const e = l / Math.max(r[2], r[3]); ctx.save(); ctx.globalAlpha *= al == null ? 1 : al; ctx.translate(x, y); ctx.rotate(a || 0); ctx.scale(e, e); ctx.drawImage(lascas(tom), r[0], r[1], r[2], r[3], -r[2] / 2, -r[3] / 2, r[2], r[3]); ctx.restore(); }
    class Estouro { // clarão, poeira e fragmentos de um acerto; tam = largura do alvo; forca 1 = acerto, 2.2 = queda
      constructor(x, y, chao, tam, forca, sem, semClarao, tom) { this.sc = semClarao; this.tom = tom || 'areia'; const r = sorte(sem || 3); this.x = x; this.y = y; this.chao = chao; this.tam = tam; this.f = forca || 1; this.t = 0; this.p = []; this.n = [];
        const q = Math.round(7 + 7 * this.f); for (let i = 0; i < q; i++) this.p.push({ n: 'pedra' + (1 + (i % 7)), vx: (r() - .5) * tam * 3.4 * Math.sqrt(this.f), vy: -tam * (1.1 + r() * 1.9) * Math.sqrt(this.f), a: r() * TAU, w: (r() - .5) * 13, l: tam * (.075 + r() * .10) * (this.f > 1.5 ? 1.3 : 1), c: chao + (r() - .35) * tam * .13, ox: (r() - .5) * tam * .4 * (this.f > 1.5 ? 1.7 : 1), oy: (r() - .5) * tam * (this.sc ? .1 : .5) });
        const m = this.f > 1.5 ? 8 : 3; for (let i = 0; i < m; i++) this.n.push({ x: (r() - .5) * tam * (this.f > 1.5 ? 1.1 : .5), vx: (r() - .5) * tam * .9, l: tam * (.34 + r() * .26) * (this.f > 1.5 ? 1.25 : 1), d: r() * .08, g: 1 + (i % 2), s: r() < .5 ? -1 : 1 }); }
      passa(dt) { this.t += dt; return this.t < 1.35; }
      desenha(ctx) { const t = this.t, T = this.tam;
        for (const n of this.n) { const k = (t - n.d) / .62; if (k <= 0 || k >= 1) continue; const l = n.l * (.45 + .75 * sai(k)); pedra(ctx, k < .55 ? 'poeira' + n.g : 'poeira' + (n.g + 2), this.x + n.x + n.vx * k * .5, (this.f > 1.5 ? this.chao - T * .12 : this.chao - T * .02) - T * .10 * k, l * (this.f > 1.5 ? 1 : .8), n.s * .25 * k, .92 * (1 - suave((k - .45) / .55))); }
        if (t < .16 && !this.sc) { const k = t / .16, R = T * (.22 + .40 * sai(k)) * Math.min(1.5, this.f), g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, R); g.addColorStop(0, 'rgba(255,255,255,' + (1 - k * .6) + ')'); g.addColorStop(.45, 'rgba(255,248,205,' + .8 * (1 - k) + ')'); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.x, this.y, R, 0, TAU); ctx.fill(); }
        const G = T * 8.5; for (const p of this.p) { let x = this.x + p.ox + p.vx * t, y = this.y + p.oy + p.vy * t + G * t * t / 2, a = p.a + p.w * t; const tq = (-p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * G * (p.c - this.y - p.oy)))) / G; // tempo até o chão
          if (t > tq) { const u = t - tq, ub = .2; x = this.x + p.ox + p.vx * tq + p.vx * .3 * sai(u / .3) * .3; y = p.c - (u < ub ? Math.sin(Math.PI * u / ub) * T * .06 : 0); a = p.a + p.w * tq + p.w * .06 * sai(u / .2); }
          pedra(ctx, p.n, x, y, p.l, a, 1 - suave((t - 1.0) / .33), this.tom); } } }
    class Rachadura { // marca no chão quando o golem bate; é só cenário
      constructor(x, y, larg, grande) { this.x = x; this.y = y; this.l = larg; this.n = grande ? 'chao2' : 'chao1'; this.t = 0; }
      passa(dt) { this.t += dt; return this.t < 2.2; }
      desenha(ctx) { const k = sai(this.t / .10), r = Boss31.FX[this.n], e = this.l / r[2] * lerp(.5, 1, k); ctx.save(); ctx.globalAlpha *= k * (1 - suave((this.t - 1.5) / .7)); ctx.translate(this.x, this.y); ctx.scale(e, e); ctx.drawImage(IMG.fx, r[0], r[1], r[2], r[3], -r[2] / 2, -r[3] / 2, r[2], r[3]); ctx.restore(); } }

    // rolagem entre campos: 0..1 -> 0..1 com arranque, ida longa e freada
    const avanca = k => { k = clamp(k, 0, 1); return k * k * k * (k * (6 * k - 15) + 10); };

    const Boss31 = { carregar, IMG, cenario, chao, passoCampo: (W, fundo) => FAIXA.passo * escFaixa(W, fundo), mata, FAIXA, Golem, Estrutura, Retrato, Estouro, Rachadura, disparo, salva, Broca, Brilho, vida, avanca, clara, posa, monta, pinta, COR, DUR, GOLPE, ATLAS: /*ATLAS*/{"escala":0.5,"pecas":{"corpo":[2,2,327,421],"corpo-grito":[333,2,327,421],"corpo-dor":[664,2,327,421],"mao":[2,427,122,203],"braco":[128,427,117,165],"ombro":[249,427,147,164],"perna":[400,427,119,157]}}/*fim*/, FX: /*FX*/{"pedra1":[2,2,115,117],"pedra2":[121,2,128,113],"pedra3":[253,2,125,118],"pedra4":[382,2,114,116],"pedra5":[500,2,110,122],"pedra6":[614,2,114,110],"pedra7":[2,128,116,109],"pedra8":[122,128,92,86],"poeira1":[218,128,109,98],"poeira2":[331,128,143,130],"poeira3":[478,128,170,149],"poeira4":[2,281,173,173],"chao1":[179,281,358,141],"chao2":[2,458,503,204]}/*fim*/, ESTRUTURAS: /*ESTRUTURAS*/{"torre":{"a":[240,716],"base":477,"alt":740,"b":[240,708],"c":[240,412]},"totem":{"a":[263,737],"base":422,"alt":760,"b":[263,737],"c":[263,467]},"fortaleza":{"a":[326,595],"base":616,"alt":626,"b":[325,599],"c":[334,383]}}/*fim*/, RUINA: [310,280,620], BARRA: /*BARRA*/{"ponta":34}/*fim*/ };


    return Boss31;
  })();
  const ART_BATTLE = 'assets/v2/boss31/';
  const actorMap = new WeakMap();
  const fieldArt = {};
  let portrait, portraitTime, useActors = false;
  const warningTime = B.GOLPE, stepTimeBoss = .43, strikeTimeBoss = .94;
  function enterArena(fortress) {
    portrait = new B.Retrato(11); portraitTime = now;
    const current = state, group = fortress ? 'fort' : 'campo';
    useActors = false;
    // A página sem cache dos personagens continua jogável com os sprites locais.
    if (!fieldArt[group]) {
      fieldArt[group] = B.carregar(ART_BATTLE, null, null, fortress).catch(() => {
        delete fieldArt[group];
        return null;
      });
    }
    fieldArt[group].then(loaded => {
      if (loaded && current === state && scene === 'play') useActors = true;
    });

  }
  function drawPortrait() {
    if (!useActors) return;
    portrait.passa(calm() ? 0 : Math.max(0, now - portraitTime)); portraitTime = now;
    const face = portrait.nome();
    if (faceState === face) return;
    faceState = face;
    const panel = $('kaiBox');
    panel.style.backgroundImage = 'url("' + B.IMG[face].src + '")';
    panel.dataset.face = face;
  }
  // O relógio do jogo também rege as poses. Nunca se aplica dano a partir de um quadro.
  function drawActor(e, rect, fx, active, strike) {
    if (!useActors || (!mobileEnemy(e) && !buildingArt(e))) return false;
    const { cx, floorY, height } = battleEnemyPos(e, rect);
    const walk = mobileEnemy(e);
    let a = actorMap.get(e);
    if (!a) {
      const model = walk ? new B.Golem({semente:e.id+1,ciclo:stepTimeBoss*2,fase:e.slot*.31}) : new B.Estrutura(buildingArt(e));
      a = { model, t:now }; actorMap.set(e,a);
    }
    const m = a.model;
    m.vida = e.hp / e.max;
    let dt = Math.max(0,now-a.t);
    a.t = now;
    if ((fx.hitAt != null && a.hit !== fx.hitAt) || (!e.hp && !a.dead)) {
      a.dead = e.hp <= 0; a.hit = fx.hitAt;
      if (walk) m.faz(a.dead ? 'cai' : 'impacto');
      else if (a.dead) m.cai(); else m.impacto();
      if (!calm() && fx.hitAt != null) {
        const size = Math.min(height, e.slots===5 ? cs*2 : height);
        a.dust = new B.Estouro(fx.x, floorY-height*.4, floorY, size, a.dead ? 2.3 : .92, e.id*79+e.hp+1, false, walk ? 'areia' : e.tipo === 'totem' ? 'ametista' : 'barro');
      }
      if (calm() || fx.hitAt == null) dt = 2;
    }
    if (!walk && !calm() && fx.shieldFlash != null && a.shield !== fx.shieldFlash) { a.shield = fx.shieldFlash; m.defende(); }
    if (walk && !a.dead && active && a.response !== response) {
      a.response = response;
      m.faz(strike ? 'ataca' : 'anda');
      if (!strike && Math.floor((state.battle.turn-1)%3) === 1) m.t = stepTimeBoss;
    } else if (walk && !active && (m.acao === 'anda' || m.acao === 'ataca')) m.faz('parado');
    if (walk && active && strike) dt *= B.DUR.ataca / strikeTimeBoss;
    if (calm() && !a.dead) { if (walk && m.acao !== 'parado') m.faz('parado'); dt = 0; m.claro = 0; if (!walk) m.racha = m.vida <= .5 ? 1 : 0; }
    m.passa(dt);
    if (walk) {
      if (strike && now - response.t0 >= response.dur * warningTime && a.cracked !== response) {
        a.cracked = response;
        a.crack = new B.Rachadura(cx, floorY, Math.min(W*.76,height*1.45),e.tipo==='golemGigante');
      }
      if (a.crack && a.crack.passa(Math.max(0,now-(a.prev ?? now)))) a.crack.desenha(ctx);
      a.prev = now;
      m.desenha(ctx,cx,floorY,height);
    } else {
      const art = buildingArt(e), bounds = B.ESTRUTURAS[art];
      m.desenha(ctx,cx,floorY,Math.min(height * bounds.base / bounds.a[1], cs*buildingWidth[art]));
    }
    if (a.dust && a.dust.passa(dt)) a.dust.desenha(ctx);
    return true;
  }
  function battleRect() {
    if (!level?.battle || !state?.battle) return null;
    const y = Math.round(playTop - 3), bottom = oy - Math.ceil(cs * .28);
    return { x: 0, y, w: W, bottom, h: bottom - y };
  }
  function responseFrame(e) {
    const active = response?.ids.includes(e.id);
    const q = active ? unit((now - response.t0) / response.dur) : 1;
    const round = battleTrans?.old.includes(e) ? battleTrans.round : state.battle.turn;
    const step = t => Math.min(4, t - Math.floor(t / 3));
    const depth = (active ? step(round - 1) + (step(round) - step(round - 1)) * EASE.inout(q) : step(round)) / 4;
    return { active, q, depth, strike: active && response.strike };
  }
  function battleEnemyPos(e, rect) {
    const cx = cellX((e.colunas[0] + e.colunas.at(-1)) / 2);
    const front = e.slots === 5 && (e.slot === 1 || e.slot === 3);
    const keep = e.tipo === 'fortaleza', giant = e.tipo === 'golemGigante', totem = e.tipo === 'totem';
    if (e.slots === 5) {
      const barW = cs * (keep ? 2.42 : front ? 1.55 : 1.93);
      const floorY = rect.y + rect.h * (front ? .975 : .56);
      const height = Math.min(cs * (keep ? 3 : front ? 2.05 : 2.25),
        rect.h * (front ? .415 : .56) - fortBarHeight(barW) - 3);
      return { cx, floorY, height, barW, aim: height * .45 };
    }
    const walk = mobileEnemy(e), depth = walk ? responseFrame(e).depth : 0;
    const height = Math.min(cs * (giant ? 3.6 : totem ? 2.55 : 2.36),
      rect.h * (giant ? .61 : totem ? .56 : .52)) * (1 + depth * .1);
    const floorY = rect.y + rect.h * (walk ? .74 + .21 * depth : .81);
    return { cx, floorY, height, barW: cs * (giant ? 3.5 : 2.05), aim: height * .47 };
  }
  function battleSprite(e, hit) {
    const dead = e.hp <= 0, broken = e.hp <= Math.ceil(e.max / 2);
    if (e.slots === 5) return v2Img('forte/' + e.tipo + (dead ? '-caida' : ''));
    if (e.tipo === 'templo') return v2Img('templo_' + (dead ? 'ruina' : e.hp === 1 ? 'quebrado' : broken ? 'rachado' : 'inteiro'));
    if (e.tipo === 'totem') return v2Img('boss31/inimigos/totem' + (dead ? '-ruina' : broken ? '-rachado' : ''));
    return v2Img('golem_' + (dead ? 'destruido' : hit ? 'dano' : broken ? 'rachado' : 'parado'));
  }
  // Máscara calculada uma vez por desenho, nunca por quadro do jogo.
  const flashCache = new WeakMap();
  function flashSprite(img) {
    if (flashCache.has(img)) return flashCache.get(img);
    const c = document.createElement('canvas');
    c.width = 300; c.height = Math.round(300 * img.naturalHeight / img.naturalWidth);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fffadd'; g.fillRect(0, 0, c.width, c.height);
    flashCache.set(img, c);
    return c;
  }
  function impactStones(x, y, q, dead) {
    if (q < 0 || q >= 1 || calm()) return;
    ctx.save();
    const stone = v2Img('fx_pedra');
    const count = dead ? 13 : 6;
    for (let k = 0; k < count; k++) {
      const side = (k % 2 ? 1 : -1) * (.35 + (k % 5) / 4);
      const size = cs * (.08 + .04 * (k % 4)) * (1 - q * .65);
      ctx.save();
      ctx.translate(x + q * side * cs * (dead ? 1.5 : .85), y + cs * q * (2.4 * q - 1.2 - k % 3 * .5));
      ctx.rotate(q * side * 9);
      ctx.globalAlpha = 1 - q * q;
      if (stone) ctx.drawImage(stone, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawBattleEnemy(e, rect) {
    const fx = battleEnemyFx.get(e.id) || {};
    const { cx, floorY, height, barW } = battleEnemyPos(e, rect);
    const dead = e.hp <= 0, walk = mobileEnemy(e);
    const age = now - (fx.hitAt ?? -10), hit = unit(1 - age / .22);
    const im = battleSprite(e, hit);
    if ((!im && (!useActors || (!walk && !buildingArt(e)))) || height <= 0) return;
    const { active, q, strike } = responseFrame(e);
    const warning = !dead && walk && state.battle.turn % 3 === 2 && (!active || q > .75);
    const leap = calm() || !active ? 0 : Math.sin(q * Math.PI);
    const width = !im ? height : Math.min(height * im.naturalWidth / im.naturalHeight, cs * (e.slots === 5 ? e.tipo === 'torre' ? 1.88 : 3.05 : e.slots === 1 ? 4.3 : e.tipo === 'totem' ? 1.78 : 2.48));
    const h = !im ? height : width * im.naturalHeight / im.naturalWidth;
    const x = cx + (calm() ? 0 : Math.sin(now * 80) * hit * 2);
    ctx.save();
    ctx.fillStyle = 'rgba(24,12,4,.48)';
    ctx.beginPath(); ctx.ellipse(cx, floorY - 2, width * .46, h * .067, 0, 0, 2 * Math.PI); ctx.fill();
    if (warning || strike) {
      const wave = strike ? unit((q - warningTime) / (1 - warningTime)) : 0;
      const radius = width * (.51 + wave * .25);
      ctx.strokeStyle = '#ffbc38'; ctx.lineWidth = 3;
      ctx.globalAlpha = wave ? 1 - wave : calm() ? .85 : .73 + .25 * Math.sin(now * 8);
      ctx.beginPath(); ctx.ellipse(cx, floorY - 3, radius, radius * .23, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (!drawActor(e, rect, fx, active, strike)) {
    ctx.translate(x, floorY - (strike ? Math.sin(q * 2 * Math.PI) * leap * 9 : leap * 4));
    if (walk && active && !calm()) ctx.rotate((strike ? -.08 : state.battle.turn % 2 ? .048 : -.048) * leap);
    ctx.drawImage(im, -width / 2, -h, width, h);
    if (!dead && e.slots === 5 && e.hp <= e.max * .6) {
      ctx.save(); ctx.scale(width, h); ctx.strokeStyle = '#2d190e'; ctx.lineWidth = .023;
      ctx.beginPath(); ctx.moveTo(-.13,-.55); ctx.lineTo(-.05,-.44); ctx.lineTo(-.09,-.35); ctx.lineTo(.03,-.22); ctx.lineTo(.02,-.09); ctx.moveTo(-.09,-.35);ctx.lineTo(-.21,-.31);ctx.stroke();
      ctx.restore();
    }
    if (hit) {
      ctx.globalAlpha = hit * (calm() ? .24 : .86);
      ctx.drawImage(flashSprite(im), -width / 2, -h, width, h);
    }
    }
    ctx.restore();
    if (!useActors || (!walk && !buildingArt(e))) impactStones(fx.x ?? cx, floorY - height * .41, age / (dead ? .56 : .32), dead);
    if (dead) return;
    const art = buildingArt(e), actualH = useActors && art
      ? Math.min(height, cs * buildingWidth[art] * B.ESTRUTURAS[art].a[1] / B.ESTRUTURAS[art].base)
      : height;
    const top = floorY - actualH - fortBarHeight(barW);
    if (useActors) {
      const oldHp = e.hp + (fx.damage || 0) * unit(1 - age / .42);
      B.vida(ctx, cx, top, barW, e.hp / e.max, oldHp / e.max, e.hp, '"Baloo 2", sans-serif');
    } else drawBossLives(e, null, 'torre', cx, top, barW);
    if (e.tipo === 'totem') {
      const shield = v2Img('vida_escudo'), size = cs * (now - fx.shieldFlash < .28 ? .72 : .53);
      if (shield) ctx.drawImage(shield, cx - barW / 2 - size * .55, top - 2, size, size);
    }
    if (warning && !calm()) {
      const glow = v2Img('faisca');
      if (glow) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55 + .25 * Math.sin(now * 8);
        for (const dir of [-1,1]) ctx.drawImage(glow, cx + dir * width * .35 - cs * .32, floorY - h * .49, cs * .64, cs * .64);
        ctx.restore();
      }
    }
  }
  function drawBattleField() {
    const rect = battleRect();
    if (!rect) return;
    const b = state.battle;
    const q = battleTrans ? unit((now - battleTrans.t0) / battleTrans.dur) : 1;
    const travel = B.avanca(q);
    const bg = !useActors && v2Img('forte/arena');
    const distance = useActors ? B.passoCampo(W,oy) : oy;
    ctx.save();
    if (useActors) {
      const offset = Math.max(0, b.fieldIdx - 1 + travel);
      B.cenario(ctx,W,oy,offset);
      B.chao(ctx,W,oy,offset,ox,cs,state.W);
      B.mata(ctx,W,oy + cs * 2,H);
    } else if (bg) {
      const zoom = 1 + .09 * (b.fieldIdx + travel - 1);
      ctx.drawImage(bg, W * (1 - zoom) / 2, 0, W * zoom, oy * zoom);
      ctx.save(); ctx.translate(0, H); ctx.scale(1, -1);
      ctx.drawImage(bg, 0, 0, W, H - oy); ctx.restore();
    }
    ctx.beginPath(); ctx.rect(0, 0, W, oy - 2); ctx.clip();
    if (battleTrans && q < 1) {
      ctx.save();ctx.translate(0, distance * travel);
      for (const e of battleTrans.old) drawBattleEnemy(e, rect);
      ctx.restore();
      ctx.translate(0, -distance * (1 - travel));
    } else battleTrans = null;
    if (isFort(level)) for (const i of [0,4,2,1,3]) drawBattleEnemy(b.enemies[i], rect);
    else for (const e of b.enemies) drawBattleEnemy(e, rect);
    if (response?.strike && !calm()) {
      const shock = unit(((now - response.t0) / response.dur - warningTime) / (1 - warningTime));
      if (shock > 0 && shock < 1) for (const e of b.enemies) {
        if (!response.ids.includes(e.id)) continue;
        const {cx,floorY} = battleEnemyPos(e,rect);
        const y = floorY + (rect.bottom - floorY) * Math.min(1,shock*2);
        ctx.save();
        ctx.globalAlpha = 1 - shock;
        ctx.lineWidth = 5 - 3 * shock; ctx.strokeStyle = '#ffe5a4';
        ctx.beginPath(); ctx.ellipse(cx,y,cs*(.5+2.3*shock),cs*.27,0,0,Math.PI*2); ctx.stroke();
        ctx.restore();
        impactStones(cx,rect.bottom,shock,false);
      }
    }
    ctx.restore();
    if (useActors) { drawPortrait(); return; }
    const face = now - lastStrike < .24 ? 'hit' : !calm() && now % 4 < .14 ? 'blink' : 'idle';
    if (faceState !== face) { faceState = face; $('kaiBox').dataset.face = face; }
  }
  function prepareBattleHUD() {
    const show = !!level.battle, hud = $('hud'), bar = boostBar();
    hud.classList.toggle('fort-hud', show);
    bar.classList.toggle('battle-tools', show);
    response = null; lastStrike = -10; faceState = '';
    $('battleCaption')?.remove();
    $('battleGear')?.remove();
    $('kaiBox').style.removeProperty('background-image');
    delete $('kaiBox').dataset.face;
    delete lastShown.moves;
    if (!show) return;
    enterArena(isFort(level));
    const button = document.createElement('button');
    button.type = 'button'; button.id = 'battleGear'; button.onclick = openPause;
    button.setAttribute('aria-label', T('map.settings'));
    bar.appendChild(button);
    $('movesBox').insertAdjacentHTML('beforeend',
      '<svg id="battleCaption" viewBox="0 0 112 36"><path id="bossArc" fill="none" d="M2 29 Q56 20 110 29"/>' +
      '<text text-anchor="middle"><textPath href="#bossArc" startOffset="50%">' + T('tgl.moves') + '</textPath></text></svg>');
  }
  async function playBattleResponse(board) {
    const action = LR.battleResponse(board);
    if (!action || calm()) return;
    response = { ...action, t0: now, dur: action.strike ? strikeTimeBoss : stepTimeBoss };
    if (action.strike) portrait.faz('provoca');
    if (action.strike) {
      await wait(response.dur * warningTime);
      if (board !== state || scene !== 'play') return;
      Sound.play('rock'); triggerComboShake(3, .14); buzz(14);
      await wait(response.dur * (1 - warningTime));
    } else await wait(response.dur);
    if (board === state) response = null;
  }

  function drawBattleSparks() {
    if (!battleSparks.length) return;
    const im = v2Img('faisca');
    ctx.save();
    // Núcleo aditivo, mas a cor da joia deve sobreviver ao fundo claro.
    for (let i = battleSparks.length - 1; i >= 0; i--) {
      const sp = battleSparks[i];
      const dt0 = now - sp.t0;
      if (dt0 < 0) continue;
      const q = Math.min(1, dt0 / sp.dur);
      if (sp.bounce) {
        const x = sp.x0 + sp.vx * dt0, y = sp.y0 + sp.vy * dt0 + 260 * dt0 * dt0;
        const sz = cs * 0.65 * (1 - q * 0.4);
        ctx.globalAlpha = Math.max(0, 1 - q);
        if (im) ctx.drawImage(im, x - sz / 2, y - sz / 2, sz, sz);
        if (q >= 1) battleSparks.splice(i, 1);
        continue;
      }
      // Traço vertical preso à coluna. O disparo sem alvo sai pelo topo da arena.
      const x = sp.x0, y = sp.y0 + (sp.y1 - sp.y0) * q;
      const sz = cs * sp.scale;
      if (useActors && sp.cor && !calm()) {
        ctx.globalAlpha = sp.alvo && sp.alvo.hp > 0 ? 1 : Math.min(1, (1-q)*5);
        B.salva(ctx,x,sp.y0,sp.y1,sp.cor,q,Math.min(cs * 1.32,sz));
        if (q >= 1) { battleSparks.splice(i,1); sp.onArrive(); }
        continue;
      }
      const tail = Math.min(sp.y0 - y, sz * 2.15);
      ctx.globalAlpha = sp.alvo && sp.alvo.hp > 0 ? .95 : Math.min(.95, (1 - q) * 5);
      if (tail > 0) {
        const glow = ctx.createLinearGradient(x, y, x, y + tail);
        glow.addColorStop(0, '#fffde2');
        glow.addColorStop(.16, sp.tint);
        glow.addColorStop(.6, sp.tint + 'ce');
        glow.addColorStop(1, sp.tint + '00');
        ctx.fillStyle = glow;
        ctx.beginPath();
        const half = Math.min(cs * .41, sz * .27);
        ctx.moveTo(x - half, y);
        ctx.quadraticCurveTo(x - half * .86, y + tail * .65, x, y + tail);
        ctx.quadraticCurveTo(x + half * .86, y + tail * .65, x + half, y);
        ctx.arc(x, y, half, 0, Math.PI, true); ctx.fill();
        ctx.fillStyle = '#fffbe5bd';
        ctx.beginPath(); ctx.moveTo(x - half * .32,y); ctx.lineTo(x,y + tail * .66); ctx.lineTo(x + half * .32,y); ctx.fill();
      }
      if (im) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(im, x - sz * .23, y - sz * .45, sz * .46, sz * .9);
        ctx.globalCompositeOperation = 'source-over';
      }
      if (q >= 1) {
        battleSparks.splice(i, 1);
        if (sp.onArrive) sp.onArrive();
      }
    }
    ctx.restore();
  }
  function launchBattleSpark(col, row, fonte, delay, color) {
    const rect = battleRect();
    if (!rect || !state || !state.battle) return Promise.resolve(null);
    const alvo = LR.battleTarget(state, col);
    const pos = alvo && battleEnemyPos(alvo, rect);
    const x0 = cellX(col), y0 = cellY(row);
    const endY = pos ? pos.floorY - pos.aim : -cs * 3;
    const dur = calm() ? .12 : Math.max(.12, (y0 - endY) / (cs * 26));
    return new Promise((resolve) => {
      battleSparks.push({
        x0, y0, y1: endY, t0: now + (delay || 0), dur,
        cor: ['vermelho','verde','azul','amarelo','roxo'][color] || (color == null ? 'amarelo' : null),
        alvo, tint: ['#ff4140','#2ee671','#369dff','#ffbe17','#cf5dff','#95fff7'][color] || '#ffbb24',
        scale: fonte === 'combo' ? 1.85 : fonte === 'especial' ? 1.6 : 1.0,
        onArrive: () => {
          // Outra faísca pode já ter derrubado este alvo no mesmo combo.
          const res = LR.battleHit(state, col, fonte, alvo);
          if (!res.alvo) { resolve(res); return; }
          const hitTime = now;
          const impact = battleEnemyPos(alvo, rect);
          const x1 = x0, y1 = impact.floorY - impact.aim;
          const fx = battleEnemyFx.get(alvo.id) || {};
          if (res.quicou) {
            fx.shieldFlash = now; battleEnemyFx.set(alvo.id, fx);
            Sound.play('shield');
            battleSparks.push({ x0: x1, y0: y1, vx: (Math.random() < 0.5 ? -1 : 1) * 110, vy: -90, t0: now, dur: 0.35, bounce: true });
            floats.push({ x: x1, y: y1 - 18, text: T('battle.totemHint'), color: '#8ff3ea', t: 0 });
          } else {
            fx.hitAt = hitTime; fx.x = x1; fx.damage = Math.min(res.dano, alvo.max - alvo.hp);
            lastStrike = hitTime;
            if (!calm()) portrait.faz(state.battle.done ? 'derrota' : 'impacto');
            if (res.morreu) { fx.deadAt = now; Sound.play('glass', 2); }
            battleEnemyFx.set(alvo.id, fx);
            Sound.play('rock'); Sound.play('spark');
            if (!calm()) triggerComboShake(2, 0.12);
            renderHUD();
          }
          resolve(res);
        },
      });
    });
  }
  let serpenteFx = null, serpenteFxPromise = null;
  function ensureSerpenteFx() {
    if (serpenteFx) return Promise.resolve(serpenteFx);
    if (!serpenteFxPromise && window.SerpenteFX) {
      serpenteFxPromise = window.SerpenteFX.load('assets/fx/serpente/').then((fx) => { serpenteFx = fx; return fx; }).catch(() => null);
    }
    return serpenteFxPromise || Promise.resolve(null);
  }
  ensureSerpenteFx();
  function drawV2Fx() {
    if (serpenteFx && serpenteFx.playing) serpenteFx.draw(ctx, performance.now());
    if (!v2FxList.length) return;
    ctx.save();
    for (let i = v2FxList.length - 1; i >= 0; i--) {
      const f = v2FxList[i], dt0 = now - f.t0;
      if (dt0 < 0) continue;
      const q = Math.min(1, dt0 / f.dur);
      if (f.kind === 'broca') {
        f.drill.y = cellY(state.H) - Math.max(0, dt0 - .22) * cs / .078;
        f.drill.t = dt0;
        f.drill.desenha(ctx);
      } else if (f.kind === 'lanca') {
        const im = v2Img('fx_lanca');
        const y = cellY(f.row), x = ox - cs + (cs * (state.W + 2)) * EASE.out(q);
        if (im) {
          const w = cs * 2.8, h = w * (im.naturalHeight / im.naturalWidth);
          ctx.globalAlpha = q < 0.85 ? 1 : (1 - q) / 0.15;
          ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
        }
      } else if (f.kind === 'raiz') {
        // Raiz da ceiba: varre a coluna inteira de baixo ate o topo com corpo encorpado, folhas e terra progressivos
        const im = v2Img('fx_raiz');
        const x = cellX(f.col);
        const yBot = oy + cs * (state.H + 0.25);
        const yTop = oy - cs * 0.45;
        const reach = EASE.out(Math.min(1, q / 0.72));
        const yHead = yBot - (yBot - yTop) * reach;
        const fade = q < 0.76 ? 1 : Math.max(0, (1 - q) / 0.24);
        // Emite folhas, terra e faiscas de jade conforme a raiz alcança cada linha da coluna
        const curRow = Math.max(0, Math.min(state.H - 1, Math.floor((yHead - oy) / cs)));
        if (f.emittedRow == null) f.emittedRow = state.H;
        while (f.emittedRow > curRow) {
          f.emittedRow--;
          const ry = f.emittedRow;
          leaves(f.col, ry);
          dust(f.col, ry);
          sparks(f.col, ry, calm() ? 2 : 5, '#62e8a8');
          if (!calm()) ring(f.col, ry, 'rgba(110, 224, 148, 0.55)', 0.85);
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - cs * 1.15, Math.max(oy - cs * 0.6, yHead - cs * 0.55), cs * 2.3, (yBot + cs * 0.4) - Math.max(oy - cs * 0.6, yHead - cs * 0.55));
        ctx.clip();
        // Brilho organico jade/terra acompanhando toda a coluna varrida
        const colGrad = ctx.createLinearGradient(x - cs * 0.65, 0, x + cs * 0.65, 0);
        colGrad.addColorStop(0, 'rgba(34, 92, 52, 0)');
        colGrad.addColorStop(0.35, 'rgba(72, 185, 118, 0.36)');
        colGrad.addColorStop(0.5, 'rgba(182, 245, 178, 0.52)');
        colGrad.addColorStop(0.65, 'rgba(72, 185, 118, 0.36)');
        colGrad.addColorStop(1, 'rgba(34, 92, 52, 0)');
        ctx.globalAlpha = fade * 0.85;
        ctx.fillStyle = colGrad;
        ctx.fillRect(x - cs * 0.65, yHead, cs * 1.3, yBot - yHead);
        if (im) {
          // Empilha segmentos encorpados de fx_raiz.png da base ate a ponta, rotacionando para alinhar a coluna
          const segH = cs * 2.55, segW = segH * (im.naturalWidth / im.naturalHeight);
          const stepY = cs * 1.45;
          ctx.globalAlpha = fade;
          for (let sy = yBot - cs * 0.4, idx = 0; sy >= yHead - cs * 0.3; sy -= stepY, idx++) {
            ctx.save();
            ctx.translate(x + (idx % 2 === 0 ? -cs * 0.08 : cs * 0.08), sy);
            ctx.rotate(idx % 2 === 0 ? -0.34 : -0.26);
            if (idx % 2 === 1) ctx.scale(-1, 1);
            ctx.drawImage(im, -segW * 0.62, -segH * 0.55, segW * 1.24, segH * 1.1);
            ctx.restore();
          }
          // Ponta principal encorpada na cabeca da subida
          ctx.save();
          ctx.translate(x, yHead + cs * 0.35);
          ctx.rotate(-0.32);
          ctx.drawImage(im, -segW * 0.68, -segH * 0.6, segW * 1.36, segH * 1.18);
          ctx.restore();
        }
        ctx.restore();
      } else if (f.kind === 'tambor') {
        const im = v2Img('booster_tambor');
        const cx0 = ox + cs * state.W / 2, cy0 = oy + cs * state.H / 2;
        const beatPulse = [0, 0.25, 0.5].some((bt) => dt0 >= bt && dt0 < bt + 0.14) ? 1.18 : 1.0;
        const sz = cs * 2.3 * beatPulse;
        ctx.globalAlpha = q < 0.82 ? 1 : (1 - q) / 0.18;
        if (im) ctx.drawImage(im, cx0 - sz / 2, cy0 - sz / 2, sz, sz);
      } else if (f.kind === 'pedra') {
        const im = v2Img('fx_pedra');
        const tx = cellX(f.x), ty = cellY(f.y);
        const x = tx - cs * 2.2 * (1 - q), y = ty - cs * 4.5 * (1 - q);
        const sz = cs * (1.55 - 0.25 * q);
        ctx.globalAlpha = q < 0.9 ? 1 : (1 - q) / 0.1;
        if (im) ctx.drawImage(im, x - sz / 2, y - sz / 2, sz, sz);
      }
      if (q >= 1) v2FxList.splice(i, 1);
    }
    ctx.restore();
  }
  let vaseFlights = [], pendingStartSpecials = [];
  const v1Imgs = {};
  function v1Img(name) {
    let im = v1Imgs[name];
    if (!im) { im = v1Imgs[name] = new Image(); im.src = 'assets/v1/' + name + '.png'; }
    return im.naturalWidth ? im : null;
  }
  const diffSealFile = (d) => d === 'superhard' ? 'selo_muito_dificil' : d === 'hard' ? 'selo_dificil' : d === 'easy' ? 'selo_facil' : null;
  const diffSealSrc = (d) => { const f = diffSealFile(d); return f ? 'assets/v1/' + f + '.png' : ''; };
  function triggerComboShake(px, dur) {
    if (calm()) return;
    if (px >= comboShakePx || comboShakeT <= 0) { comboShakePx = px; comboShakeDur = dur; comboShakeT = dur; }
  }
  // Fila explicita de modais de abertura de fase (evita colisao F11 tut+Lanca, F21 vasos, F32 chefe+Chuva)
  function runModalQueue(steps, finalCb) {
    const list = (steps || []).filter(Boolean);
    let idx = 0;
    const next = () => {
      if (idx >= list.length) { if (finalCb) finalCb(); return; }
      const fn = list[idx++];
      fn(next);
    };
    next();
  }
  function finishRun(result, extra) {
    if (runEnded || !level || !state) return;
    runEnded = true;
    if (!level.rescue && !level.oncinha) save.matches = (save.matches || 0) + 1;
    const lid = Number.isInteger(level.id) ? level.id : 0;
    save.attempts = save.attempts || {};
    const attempt = lid ? (save.attempts[lid] = (save.attempts[lid] || 0) + 1) : 1;
    const goalsLeft = (state.goals || []).reduce((n, gg) => n + goalLeft(gg), 0);
    track('level_end', Object.assign({
      level: lid, attempt, won: result === 'win', diff: level.diff || 'normal',
      mode: runMode(), result, score: Math.max(0, Math.floor(state.score || 0)),
      moves_left: Math.floor(state.moves || 0), goals_left: goalsLeft,
      boosters_used: (proof.items ? proof.items.length : 0) + (proof.boosts ? proof.boosts.length : 0),
      plus5_bought: coinConts, duration_ms: Math.max(0, Date.now() - runStartedAt),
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
  let coinConts = 0, boardEnterT = -9, pendingAreaPopup = false;
  const CONT_BASE = 300, CONT_MAX_OFFERS = 2;
  const contPrice = () => Math.round(CONT_BASE * (coinConts === 0 ? 1 : 1.5));
  let rgEl = null, rgSeen = { open: 0 }, rgOver = '', rgAskIntro = false, rgNoteT = 0; // Resgate da Oncinha (tela)
  let startingLevel = false; // entre o "Jogar" e a fase abrir: nenhum aviso da Home pode surgir por cima
  async function startLevel(id, boosts, hard, charged) {
    if (welcomeTimer) { clearTimeout(welcomeTimer); welcomeTimer = 0; }
    welcomeHold = false;
    document.querySelectorAll('.bg-ovl, .tk-ovl, .v3-new-pop').forEach((e) => e.remove());
    if ($('modalCard') && $('modalCard').classList.contains('pop-inaug')) closeModal();
    startingLevel = true;
    try { return await startLevelRun(id, boosts, hard, charged); } finally { startingLevel = false; }
  }
  async function startLevelRun(id, boosts, hard, charged) {
    const pecas = window.LREspeciais?.preload();
    loadWords(); // sem esperar: não atrasa a fase
    if (ART.whenReady) await withSpin(ART.whenReady(), ART.playProgress); // a animação só aparece se a espera passar de 300 ms
    if (pecas) await withSpin(Promise.race([pecas, wait(4)])); // peças especiais paradas (4 arquivos pequenos)
    if (FILE_GEM_SKINS.includes(save.skins.gem) || save.skins.board === 'forest') await withSpin(skinsReady());
    runCharged = !!charged;
    // Desafios, Semanal e Resgate têm IDs próprios. A campanha só aceita a fase em andamento.
    if (!window.LR_TESTE && Number.isInteger(id) && id !== nextLevel()) {
      refundEnergy();
      return openMap();
    }
    const hardAllowed = !!window.LR_TESTE && Number.isInteger(id) && !!hard && !!save.stars[id];
    if (id === 'balam') await withSpin(LRBalam.pronto());
    if (id === 'celeiro') await withSpin(LRCeleiro.pronto());
    if (id === 'oncinha' && (!templeOpen() || !f1UmaOn() || !RESGATE_ONCA)) return;
    const Ld = id === 'resgate' ? LR.rescueLevel() : id === 'balam' ? LRBalam.nivel() : id === 'celeiro' ? LRCeleiro.nivel() : id === 'oncinha' ? { ...campaignLevel(TEMPLE_AT, false), id, oncinha: true } : id === 'weekly' ? weeklyLevel() : id === 'run' ? runLevel() : campaignLevel(id, hardAllowed);
    if ((Ld.bossKind || Ld.scarab || Ld.portals || Ld.river || [Ld.tut].concat(autoLessons(id)).some((k) => LESSON_EXTRA.includes(k))) && !EXTRA.done) await withSpin(extraReady(), extraProgress);
    level = Ld;
    runStartedAt = Date.now(); runEnded = false; tutorialMove = null;
    weeklyReplay = [];
    proof = { seed: 0, items: [], boosts: [], plus5: 0, clocks: 0, open: true };
    state = level.monte || level.celeiro ? LR.createState(level, window.LR_TESTE && window.LR_SEMENTE ? window.LR_SEMENTE : (Date.now() & 0x7fffffff) >>> 0) : level.rescue ? LR.rescueState(level, (Date.now() & 0x7fffffff) >>> 0) : LR.createState(level, proof.seed = level.weekly || level.hard ? level.seed : ((Date.now() & 0x7fffffff) ^ (id * 7919)) >>> 0);
    // Tutorial enxuto v3: mao guiada SO nas fases 1, 2 e 3 (conta nova); F4+ sem jogada obrigatoria
    lessonKind = lessonKindOf(level);
    // F1: o tabuleiro só vale se a mão tiver uma troca que junta a meta
    const f1Guided = Ld.id === 1 && !Ld.hard && !Ld.hook && !(save.stars && save.stars[1]);
    if (f1Guided) {
      for (let i = 0; i < 60 && !goalSwap(state, false); i++) state = LR.createState(level, proof.seed = ((Date.now() & 0x7fffffff) ^ ((i + 1) * 104729)) >>> 0);
    } else if (lessonKind === 'v3f2') {
      for (let i = 0; i < 60 && !goalSwap(state, true); i++) state = LR.createState(level, proof.seed = ((Date.now() & 0x7fffffff) ^ ((i + 1) * 104729)) >>> 0);
      if (!goalSwap(state, true)) {
        // garante formacao de 4 em linha no centro da F2 na 1a partida
        const c0 = goalColor(state) ?? 0, c1 = (c0 + 1) % level.colors;
        state.grid[3][2] = { id: 9101, kind: 'gem', color: c0, special: null, vine: false };
        state.grid[3][3] = { id: 9102, kind: 'gem', color: c0, special: null, vine: false };
        state.grid[3][4] = { id: 9103, kind: 'gem', color: c1, special: null, vine: false };
        state.grid[3][5] = { id: 9104, kind: 'gem', color: c0, special: null, vine: false };
        state.grid[4][4] = { id: 9105, kind: 'gem', color: c0, special: null, vine: false };
      }
    } else if (lessonKind === 'v3f3') {
      // garante 2 especiais adjacentes no centro da F3 na 1a partida
      if (state.grid[3]?.[3] && state.grid[3]?.[4]) {
        state.grid[3][3].special = 'lineH'; state.grid[3][3].color = 0;
        state.grid[3][4].special = 'barrel'; state.grid[3][4].color = 1;
      }
    } else {
      for (let i = 0; lessonKind && i < 30 && !lessonMove(state, lessonKind); i++) state = LR.createState(level, proof.seed = ((Date.now() & 0x7fffffff) ^ ((i + 1) * 104729)) >>> 0);
    }
    const v3NewItem = !isFort(level) && window.LRV3 ? LRV3.newItemInfo(level, {
      save, T,
      auto: autoLessons(id), iconOf: lessonImg,
    }) : null;
    runStats = { items: !!(boosts && Object.values(boosts).some(Boolean)), cascade: 0, left: 0, specials: 0, corridaFlames: 0 };
    // Carrega a arte com antecedência para o aviso já abrir sobre a tábua pintada.
    if (v3NewItem && typeof Image !== 'undefined') {
      const fontes = ['assets/ui-lr/dz-tabua-lisa.webp', 'assets/loja-nova/faixa_titulo.webp', v3NewItem.icon];
      for (const src of fontes) if (src) new Image().src = src;
    }
    pfAttempt(id, Ld);
    coinConts = 0;
    loseDim = 0; vaseFlights = []; pendingStartSpecials = [];
    activeBooster = null; boostHover = null; v2FxList = []; battleSparks = []; battleTrans = null; battleEnemyFx = new Map();
    preloadV2(['vida_moldura_esq', 'vida_moldura_meio', 'vida_moldura_dir', 'vida_segmento_cheio', 'vida_segmento_vazio', 'vida_escudo', 'vida_barra_5_vazia', 'booster_lanca', 'booster_raiz', 'booster_tambor', 'booster_chuva', 'fx_lanca', 'fx_raiz', 'fx_pedra']);
    prepareBattleHUD(); updateBattleProgress();
    if (level.battle) preloadV2(['forte/arena', 'forte/vida-cheia', 'forte/vida-moldura']);
    if (isFort(level)) preloadV2(['forte/torre', 'forte/fortaleza',
      'forte/torre-caida', 'forte/fortaleza-caida', 'forte/vida-cheia', 'forte/vida-moldura', 'faisca']);
    else if (level.battle) preloadV2(['faisca', 'golem_parado', 'golem_dano', 'golem_rachado', 'golem_destruido', 'templo_inteiro', 'templo_rachado', 'templo_quebrado', 'templo_ruina', 'boss31/inimigos/totem', 'boss31/inimigos/totem-rachado', 'boss31/inimigos/totem-ruina']);
    if (Sound.setIntensity) Sound.setIntensity(level.diff === 'superhard' ? 2 : level.diff === 'hard' ? 1 : 0);
    if (level.run) applyBoosts(boosts || {});
    else if (!level.rescue && !level.weekly && !level.hard && !level.puzzle && !(level.hook && f1UmaOn())) { applyBoosts(boosts || {}); applyStreak(); applyRelicPower(); } // modos competitivos são iguais pra todos: sem loja nem trilha
    proof.open = false; // daqui em diante, poder usado conta como item
    hammerMode = false;
    RUIN_KEYS.forEach(nodeImgObj);
    if (level.portals) { nodeImgObj('portal0'); nodeImgObj('portal1'); }
    if (level.river) { nodeImgObj('rioagua'); nodeImgObj('rioseta'); }
    const cartOk = level.cart && cartReady();
    vis = new Map(); held.clear(); heldPiso.clear(); dying = []; parts = []; floats = []; glints = []; bossAnims = []; bossFlash = []; serpTrail = []; bombTick = {}; threads = []; barShown = null; barHp = null; barHitT = -9;
    // fase de chefe: já carrega toda a arte dele (vidas, golpe, morte), senão o 1º golpe aparece sem desenho
    if (level.bossKind || level.scarab) { // chefe ou enxame de escaravelhos em fase comum
      for (const k of Object.values(BOSS_SPR[bossKindOf(level)])) if (typeof k === 'string') nodeImgObj(k);
      nodeImgObj('sshield'); nodeImgObj('jstone'); nodeImgObj('ostone'); nodeImgObj('alump');
      ['hpbar', 'hpgreen', 'hpred', 'hpcrack', 'name_' + bossKindOf(level)].forEach(nodeImgObj);
    }
    hint = null; selected = null; drag = null; usedExtra = false; idle = 0; pace.own = pace.seq = pace.bad = 0; pace.last = null; shake = hitPause = 0; // o ritmo da dica recomeça a cada fase
    KAI.blinkAt = now + 2 + Math.random() * 2; KAI.happyUntil = 0; KAI.seqUntil = 0; KAI.img = ''; KAI.perdeu = false; if (window.LROncaHud) LROncaHud.reiniciar(); // prévia v7: rosto do Kai recomeça
    scene = 'play';
    window.LRMedicao?.mudou();
    // prévia v7: a tela da fase nova espera o pacote da arte carregar (com a logo de espera, se demorar)
    // arte antes da fase: campanha a cada fase nova (menos a 1ª, que tem vídeo e tutorial, e menos ao tentar de novo);
    // nos outros modos, só quando estreia um item. O pacote da fase carrega por trás dela.
    const pacote = v7Ready();
    // arte da vitória: só depois do pacote da fase, sem ninguém esperar por ela
    Promise.resolve(pacote).finally(() => window.LRV3?.anteciparWin?.());
    const campanha = Number.isInteger(id);
    if (window.LRV3 && (campanha ? id > 1 && LRV3.primeiraEntrada(id) : v3NewItem)) {
      await LRV3.showItemLoadingCard(v3NewItem, {
        T, campanha, ready: pacote, progresso: () => V7.p,
        alive: () => level === Ld && scene === 'play' && !!state,
      });
      if (level !== Ld || scene !== 'play' || !state) return;
    }
    await withSpin(pacote, () => V7.p); // 18/12: a logo enche pelos bytes (antes ficava parada em 0% e parecia travada)
    if (level !== Ld || scene !== 'play' || !state) return;
    if (cartOk) { await withSpin(cartOk); if (level !== Ld || scene !== 'play' || !state) return; }
    refreshBackdrop();
    paintV7HUD();
    $('screen-menu').hidden = true; if ($('screen-tutorial')) $('screen-tutorial').hidden = true; tutState.open = false; $('hud').hidden = false;
    buildGoalChips();
    if (level.weekly || level.rescue) { $('goals').innerHTML = ''; chipEls = []; }
    $('hud').classList.toggle('rg', !!level.rescue && !level.monte && !level.celeiro); $('hud').classList.toggle('bl', !!level.monte); $('hud').classList.toggle('ce', !!level.celeiro);
    if (level.monte) LRBalam.reset(); else if (level.celeiro) LRCeleiro.reset(); else if (level.rescue) rgReset();
    f1Setup();
    renderHUD();
    fitBoard();
    boardEnterT = now;
    if (window.LRV3) LRV3.runBoardEntrance({ hud: $('hud'), bar: $('boostBar'), goals: $('goals') });
    Ads.gameplay(true);
    track('level_start', { level: Number.isInteger(level.id) ? level.id : 0, mode: runMode(), moves: state.moves });
    window.LRMedicao?.fase(level.id);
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
    if (level.monte) { // Resgate do Balam: a cena é pintada atrás da cortina; as joias só caem depois que ela abre
      await LRBalam.cortina();
      if (level !== Ld || scene !== 'play' || !state) return;
      vis = new Map(); boardEnterT = now;
    }
    if (id === 1 && firstStarting) document.body.classList.add('f1-ready');
    const proms = [];
    if (level.battle && !calm()) proms.push(wait(.43));
    for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
      const p = state.grid[y][x];
      if (!p) continue;
      if (level.battle) { V(p, x, y); continue; }
      const v = V(p, x, y - state.H - 1);
      // v3 entrada: joias caem coluna por coluna de fora para dentro (ate 1,5s do toque em Jogar)
      const colDist = Math.min(x, state.W - 1 - x);
      const delay = 0.08 + colDist * 0.03 + (state.H - 1 - y) * 0.02;
      proms.push(tween(v, { y }, 0.34, 'in', delay).then(() => { v.sq = 0.12; tween(v, { sq: 0 }, 0.12); }));
    }
    if (level.rescue) {} // sem aviso: a entrada tem a própria janela
    else if (level.weekly) showPraise(T('weekly.hint'), 'info');
    else if (!isFort(level) && !firstLesson() && !lessonKind) announceLevel(level);
    intro = null;
    if (level.boss || level.bossKind) startIntro(level);
    await Promise.all(proms);
    if (pendingStartSpecials.length && scene === 'play' && level === Ld) await flyStartSpecials();
    if (intro) await wait(Math.max(0, intro.t0 + INTRO_DUR - now));
    busy = false;
    // resumo de 3 s quando o tabuleiro fica pronto (depois da entrada do chefe, pra não brigar com ela)
    if (level.rescue) { if (rgAskIntro && scene === 'play' && level === Ld) rgIntro(); }
    else if (level.hook && scene === 'play' && level === Ld) f1Guide();
    else if (scene === 'play' && level === Ld && (firstLesson() || lessonKind === 'v3f1' || lessonKind === 'v3f2' || lessonKind === 'v3f3')) {
      const lm = lessonKind === 'v3f3' ? [[3, 3], [4, 3]] : lessonKind === 'v3f2' ? goalSwap(state, true) || lessonMove(state, 'line') : goalSwap(state, false) || LR.goalMove(state, true) || LR.findMove(state);
      if (lm) {
        runStats.tutorial = true;
        tutorialMove = lm; hint = lm;
        const tipKey = lessonKind === 'v3f3' ? 'v3.tut.f3' : lessonKind === 'v3f2' ? 'v3.tut.f2' : 'v3.tut.f1';
        track('tutorial_begin', { level: level.id, mode: 'normal' });
        showTutorialTip(T(tipKey), true);
      } else {
        lessonKind = null;
      }
    }
    else if (!level.weekly && scene === 'play' && level === Ld) {
      const brief = () => { if (scene === 'play' && level === Ld) briefLevel(level); };
      const next = () => {
        if (scene !== 'play' || level !== Ld) return;
        if (v3NewItem && window.LRV3) {
          const aulas = (v3NewItem.more || []).slice(); // a fase pode estrear mais de uma mecanica: um pop-up por vez
          const seen = (it) => { save.v3NewSeen = Object.assign({}, save.v3NewSeen, { [it.key]: 1 }); persist(); };
          const outra = () => { const it = aulas.shift(); if (!it || scene !== 'play' || level !== Ld) return; seen(it); LRV3.showNewItemPopup(it, { T, onClose: outra }); };
          seen(v3NewItem);
          LRV3.showNewItemPopup(v3NewItem, { T, onClose: outra });
          return;
        }
        if (pfNameDue(Ld)) { busy = true; askProfileName(() => { if (level === Ld) busy = false; brief(); }); } else brief();
      };
      lessonKind = null;
      const q = [];
      if (streak5IntroDue()) q.push((done) => showStreak5Intro(done));
      if (boostGiftNext()) q.push((done) => showBoostGift(done));
      runModalQueue(q, next);
    }
  }

  function streak5IntroDue() {
    return !!(level && !level.hard && !level.weekly && !level.rescue && !level.run && Number.isInteger(level.id) && level.id >= LRTrilha.ABRE_NA_FASE && !save.streak5IntroSeen);
  }
  function showStreak5Intro(done) {
    save.streak5IntroSeen = 1; persist();
    const vases = Array.from({ length: 5 }, () => '<img alt="" src="assets/v1/vaso_aceso.png">').join('');
    const card = openModal(
      '<h2 class="plaque-title">' + T('streak5.introTitle') + '</h2><div class="orn"><i></i></div>' +
      '<div class="streak5-row">' + vases + '</div>' +
      '<p>' + T('streak5.introBody') + '</p>' +
      '<div class="btns"><button class="btn" id="mS5Ok" type="button">' + T('menu.continue') + '</button></div>'
    );
    Sound.play('chest');
    card.querySelector('#mS5Ok').onclick = () => { Sound.play('click'); closeModal(); if (done) done(); };
  }
  function applyStreak() {
    const list = [];
    if (level && level.easySpecials && level.easySpecials.length) list.push(...level.easySpecials);
    if (window.LRTrilha && level && Number.isInteger(level.id)) {
      list.push(...LRTrilha.especiaisDaTrilha(save.streak || 0, level.id, runMode()));
    }
    if (!list.length) return;
    const livres = [];
    for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
      const p = state.grid[y][x];
      if (p && p.kind === 'gem' && !p.special && !p.vine) livres.push([x, y]);
    }
    list.forEach((esp, idx) => {
      if (!livres.length) return;
      const [x, y] = livres.splice(Math.floor(Math.random() * livres.length), 1)[0];
      const sp = esp === 'lineH' ? (Math.random() < 0.5 ? 'lineH' : 'lineV') : esp;
      pendingStartSpecials.push({ x, y, special: sp, vaseIdx: Math.min(4, idx) });
    });
  }
  async function flyStartSpecials() {
    const items = pendingStartSpecials.splice(0);
    if (!items.length || !state) return;
    const quiet = calm();
    const proms = items.map((it, i) => {
      const delay = quiet ? 0 : i * 0.15;
      const dur = quiet ? 0.05 : 0.40;
      const src = level.battle ? { x: cellX(it.x), y: oy + cs * state.H } : vaseCenter(it.vaseIdx);
      const f = { x0: src.x, y0: src.y, x1: cellX(it.x), y1: cellY(it.y), t: -delay, dur };
      vaseFlights.push(f);
      return anim(dur, (_, q) => { f.t = q * dur; }, 'inout', delay).then(() => {
        const fi = vaseFlights.indexOf(f); if (fi >= 0) vaseFlights.splice(fi, 1);
        const p = state && state.grid[it.y] && state.grid[it.y][it.x];
        if (p && p.kind === 'gem') {
          p.special = it.special;
          if (it.special === 'idol') p.color = null;
          const v = V(p, it.x, it.y); v.s = 1.25; tween(v, { s: 1 }, 0.22, 'back');
          ring(it.x, it.y, 'rgba(255,230,140,0.95)', 1.2);
          Sound.play('create');
        }
      });
    });
    await Promise.all(proms);
  }
  function vaseRowGeom() {
    const size = 34, gap = 8;
    const totalW = 5 * size + 4 * gap;
    const sideSeal = level && level.diff && !level.hard && W <= 420;
    const x0 = Math.round(sideSeal ? Math.max((W - totalW) / 2, Math.min(108, W - totalW - 8)) : (W - totalW) / 2);
    const y0 = Math.round(playTop + 2);
    return { x0, y0, size, gap };
  }
  function vaseCenter(idx) {
    const g0 = vaseRowGeom();
    return { x: g0.x0 + idx * (g0.size + g0.gap) + g0.size / 2, y: g0.y0 + g0.size / 2 };
  }
  function drawVases() {
    if (!level || level.hard || level.weekly || level.rescue || level.run || level.puzzle) return;
    if (!Number.isInteger(level.id) || level.id < (window.LRTrilha ? LRTrilha.ABRE_NA_FASE : 21)) return;
    if (!level.battle) {
      const n = Math.min(5, save.streak || 0);
      const g0 = vaseRowGeom();
    const imOn = v1Img('vaso_aceso'), imOff = v1Img('vaso_apagado');
    for (let i = 0; i < 5; i++) {
      const im = i < n ? imOn : imOff;
      if (im) ctx.drawImage(im, g0.x0 + i * (g0.size + g0.gap), g0.y0, g0.size, g0.size);
    }
    }
    if (vaseFlights.length) {
      const orb = v1Img('presente_luz');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of vaseFlights) {
        if (f.t < 0) continue;
        const q = Math.min(1, f.t / f.dur), e = EASE.inout(q);
        const x = f.x0 + (f.x1 - f.x0) * e;
        const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(Math.PI * q) * cs * 0.6;
        const sz = cs * (0.95 - 0.15 * q);
        if (orb) ctx.drawImage(orb, x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.restore();
    }
  }
  const breakStreak = () => { if (!(level && (level.weekly || level.hard || level.rescue)) && save.streak) { save.streak = 0; persist(); } };
  const streakHTML = (lvlId) => {
    const id = lvlId || (preOpen && preOpen.id) || 1;
    if (id < (window.LRTrilha ? LRTrilha.ABRE_NA_FASE : 21)) return '';
    const n = Math.min(5, save.streak || 0);
    return '<div class="streak"><div class="moves-line">' + T('streak5.title') + (n >= 5 ? '<span class="streak5-double">' + T('streak5.double') + '</span>' : '') + '</div><div class="streak5-row">' +
      Array.from({ length: 5 }, (_, i) => '<img alt="" src="assets/v1/' + (i < n ? 'vaso_aceso' : 'vaso_apagado') + '.png">').join('') +
      '</div><small>' + (n ? T('streak5.n', { n }) : T('streak5.0')) + '</small></div>';
  };
  // vantagens da loja aplicadas no começo da fase
  function applyBoosts(b) {
    if (b.moves) state.moves += 3;
    if (proof.open) proof.boosts.push(...['moves', 'dyn', 'seal', 'orb'].filter((k) => b[k]));
    const plain = () => { const out = []; for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) { const p = state.grid[y][x]; if (p && p.kind === 'gem' && !p.special && !p.vine) out.push(p); } return out; };
    if (b.dyn) { const l = plain(); for (let k = 0; k < 2 && l.length; k++) { const p = l.splice(Math.floor(Math.random() * l.length), 1)[0]; p.special = Math.random() < 0.5 ? 'lineH' : 'lineV'; } }
    if (b.seal) { const l = plain(); for (let k = 0; k < 2 && l.length; k++) l.splice(Math.floor(Math.random() * l.length), 1)[0].special = 'barrel'; }
    if (b.orb) { const l = plain(); if (l.length) { const p = l[Math.floor(Math.random() * l.length)]; p.special = 'idol'; p.color = null; } }
  }

  // dica do tutorial: fixa fora do tabuleiro (embaixo; em cima se não couber) até a primeira jogada
  let tutTip = null, announcedAt = 0;
  const ANNOUNCE_MS = 2300; // tempo do letreiro "FASE N" na tela
  let firstTutorial = false;
  const firstLesson = () => level && level.id === 1 && !level.hard && !level.hook && !save.stars[1] && (firstTutorial || !save.tutorialDone);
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
    tutTip.className = (first ? 'tut-tip first-swap-tip' : 'tut-tip') + ' v3-tip-box';
    tutTip.setAttribute('role', 'status');
    tutTip.textContent = text || T('tutorial.follow');
    document.body.appendChild(tutTip);
    placeTutorialTip();
  }
  function hideTutorialTip() { if (tutTip) { tutTip.remove(); tutTip = null; } }
  // Tutorial enxuto v3: mao guiada SO nas fases 1, 2 e 3 (conta nova); F4+ sem jogada travada
  let lessonKind = null;
  const lessonKindOf = (L) => {
    if (!L || L.hard || L.weekly || L.rescue || L.run || L.puzzle || L.hook || L.boss || (save.stars && save.stars[L.id])) return null;
    if (L.id === 1 && !(save.tutSeen && save.tutSeen['lesson.v3f1'])) return 'v3f1';
    if (L.id === 2 && !(save.tutSeen && save.tutSeen['lesson.v3f2'])) return 'v3f2';
    if (L.id === 3 && !(save.tutSeen && save.tutSeen['lesson.v3f3'])) return 'v3f3';
    return null;
  };
  // cor que a meta pede (F1 e F2 pedem uma cor)
  const goalColor = (s) => { const g = s.goals.find((x) => x.type === 'collect'); return g ? g.color : null; };
  // troca demonstrada que junta a cor da meta: 3 em linha, ou (line) 4 em linha que vira Foguete
  function goalSwap(s, line) {
    const color = goalColor(s);
    let best = null, top = 0;
    if (color == null) return null;
    for (const [a, b] of LR.allMoves(s)) {
      const c = LR.cloneState(s), pa = c.grid[a[1]][a[0]], pb = c.grid[b[1]][b[0]];
      if (!pa || !pb || pa.special || pb.special) continue;
      c.grid[a[1]][a[0]] = pb; c.grid[b[1]][b[0]] = pa;
      let v = 0, made = false;
      const groups = LR.findGroups(c);
      for (const g of groups) {
        const sp = LR.groupSpecial(g), n = g.cells.filter(([x, y]) => c.grid[y][x].color === color).length;
        if (!n) continue;
        if (line ? sp && (sp.type === 'lineH' || sp.type === 'lineV') : !sp) { made = true; v += n; }
      }
      if (made && (line || groups.every((g) => !LR.groupSpecial(g))) && v > top) { top = v; best = [a, b]; }
    }
    return best;
  }
  // flecha: troca que alinha 4; areia: troca cuja combinação cobre mais casas de areia
  function lessonMove(s, k) {
    let best = null, top = 0;
    for (const [a, b] of LR.allMoves(s)) {
      const c = LR.cloneState(s), pa = c.grid[a[1]][a[0]], pb = c.grid[b[1]][b[0]];
      if (!pa || !pb || pa.special || pb.special) continue;
      c.grid[a[1]][a[0]] = pb; c.grid[b[1]][b[0]] = pa;
      let v = 0;
      for (const g of LR.findGroups(c)) {
        if (k === 'line') { const sp = LR.groupSpecial(g); if (sp && (sp.type === 'lineH' || sp.type === 'lineV')) v = Math.max(v, 10); }
        else if (k === 'barrel') { if (LR.groupSpecial(g)?.type === 'barrel') v++; }
        else if (k === 'moss') {
          for (const [x,y] of g.cells) for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
            if (c.grid[y+dy]?.[x+dx]?.kind === 'moss') v++;
        } else if (k === 'vine') {
          for (const [x,y] of g.cells) if (c.grid[y][x]?.vine) v++;
        } else for (const [x, y] of g.cells) if (c.sand[y] && c.sand[y][x] > 0) v++;
      }
      if (v > top) { top = v; best = [a, b]; }
    }
    return best;
  }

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
    setTimeout(() => el.remove(), ANNOUNCE_MS);
    Sound.play('announce');
    later(0.18, () => addShake(0.45));
    setTimeout(() => Sound.voice(L.id === LEVELS.length ? 'final' : L.boss ? 'boss' : 'fase' + L.id, I18N.lang), 200);
  }

  // ---------- toque ----------
  function cellAt(px, py) {
    if (!state) return null;
    const x = Math.floor((px - ox) / cs), y = Math.floor((py - oy) / (level && level.celeiro ? cs * LRCeleiro.R : cs)); // no Celeiro a casa é mais baixa que larga
    return LR.inside(state, x, y) ? [x, y] : null;
  }
  const adj = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  function swipeFrom(a, dx, dy) {
    const b = Math.abs(dx) > Math.abs(dy) ? [a[0] + Math.sign(dx), a[1]] : [a[0], a[1] + Math.sign(dy)];
    if (LR.inside(state, b[0], b[1])) trySwap(a, b);
    else if (LR.isSpecial(state.grid[a[1]][a[0]])) tryActivateSpecial(a, b);
  }
  canvas.addEventListener('pointerdown', (e) => {
    Sound.init();
    if (scene !== 'play' || busy || modalOpen()) return;
    idle = 0; pace.last = hint || pace.last; hint = tutorialMove || null;
    const c = cellAt(e.clientX, e.clientY);
    if (activeBooster) {
      if (!c) { cancelBooster(); return; }
      selected = null;
      const k = activeBooster;
      if (e.pointerType !== 'mouse') {
        boostHover = c;
        busy = true;
        setTimeout(() => {
          busy = false;
          if (activeBooster === k && scene === 'play' && state) confirmBooster(k, c);
        }, calm() ? 40 : 130);
      } else {
        confirmBooster(k, c);
      }
      return;
    }
    if (!c) { selected = null; return; }
    if (selected && adj(selected, c)) { const a = selected; selected = null; trySwap(a, c); return; }
    const p = state.grid[c[1]][c[0]];
    if (!LR.swappable(p)) { selected = null; if (p) nudge(p, c); return; }
    selected = c;
    drag = { x: e.clientX, y: e.clientY, c, tapSpecial: LR.isSpecial(p) || LR.monteTap(state, c) };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', (e) => {
    if (activeBooster && scene === 'play' && !busy) { if (e.pointerType === 'mouse') boostHover = cellAt(e.clientX, e.clientY); return; }
    if (!drag || busy) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.3) return;
    const a = drag.c;
    drag = null; selected = null;
    swipeFrom(a, dx, dy);
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || busy || scene !== 'play' || modalOpen()) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= cs * 0.3) { selected = null; swipeFrom(d.c, dx, dy); return; }
    if (d.tapSpecial) { selected = null; tryActivateSpecial(d.c); }
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });

  function nudge(p, c) {
    const v = V(p, c[0], c[1]);
    v.s = 0.88; tween(v, { s: 1 }, 0.25, 'back');
    Sound.play('bad');
  }

  async function finishPlayMove(start) {
    window.LRMedicao?.jogada();
    if (firstLesson()) {
      firstTutorial = false;
      save.tutorialDone = 1;
      persist();
      hideTutorialTip();
      track('tutorial_complete', { level: 1, mode: 'normal' });
    }
    if (level.hook) { f1Hand(false); if (tutorialMove) { tutorialMove = null; hideTutorialTip(); } hint = null; }
    if (tutorialMove && lessonKind) {
      if (lessonKind === 'beetle') save.beetleTut = 1;
      tutorialMove = null; hint = null;
      (save.tutSeen || (save.tutSeen = {}))['lesson.' + lessonKind] = 1; lessonKind = null; persist();
      hideTutorialTip();
      showPraise(T('tutorial.done'), 'info');
      track('tutorial_complete', { level: level.id, mode: 'normal' });
    }
    if (tutorialMove) {
      tutorialMove = null; hint = null; save.tutorialDone = 1; persist();
      hideTutorialTip();
      showPraise(T('tutorial.done'), 'info');
      track('tutorial_complete', { level: 1, mode: 'normal' });
    }
    praiseLevel = 0;
    renderHUD();
    if (start.combo) comboFx(start);
    await play(LR.resolve(state, start), start);
    await beetleIntro();
    await afterMove();
  }

  async function tryActivateSpecial(a, dirCell) {
    const pa = state && state.grid[a[1]] && state.grid[a[1]][a[0]];
    if ((!LR.isSpecial(pa) && !LR.monteTap(state, a)) || !LR.swappable(pa)) return;
    if (tutorialMove && !(lessonKind === 'beetle' && pa.special === 'beetle')) {
      hint = tutorialMove;
      nudge(pa, a);
      showTutorialTip();
      return;
    }
    busy = true;
    const va = V(pa, a[0], a[1]);
    const start = LR.activateSpecial(state, a);
    if (!start) {
      Sound.play('bad'); buzz(10);
      if (dirCell) {
        await tween(va, { x: a[0] + (dirCell[0] - a[0]) * 0.22, y: a[1] + (dirCell[1] - a[1]) * 0.22 }, 0.08);
        await tween(va, { x: a[0], y: a[1] }, 0.12);
      } else nudge(pa, a);
      busy = false; return;
    }
    if (dirCell) {
      Sound.play('swap');
      await tween(va, { x: a[0] + (dirCell[0] - a[0]) * 0.22, y: a[1] + (dirCell[1] - a[1]) * 0.22 }, 0.07);
      await tween(va, { x: a[0], y: a[1] }, 0.06);
    } else {
      va.s = 1.14;
      await tween(va, { s: 1 }, 0.07);
    }
    weeklyReplay.push([a[0], a[1], a[0], a[1]]);
    paceMoved(a, a);
    await finishPlayMove(start);
  }

  // item 9: troca inválida vai e volta em 0,24 s e assenta com um balanço leve
  function vaiEVolta(va, vb, a, b, alcance = 1) {
    const dx = (b[0] - a[0]) * alcance, dy = (b[1] - a[1]) * alcance;
    return anim(0.24, (_, p) => {
      const k = p >= 1 ? 0 : p < 0.8 ? Math.pow(Math.sin(Math.PI * p / 0.8), 2) : -0.06 * Math.sin(Math.PI * (p - 0.8) / 0.2);
      va.x = a[0] + dx * k; va.y = a[1] + dy * k;
      if (vb) { vb.x = b[0] - dx * k; vb.y = b[1] - dy * k; }
    }, 'lin');
  }

  // seguiu a dica: conta para a sequência. Jogou por conta própria ou ignorou: sai da sequência e, se já jogava sozinho, a próxima demora mais
  function paceMoved(a, b) {
    const m = pace.last, same = (p, q) => p[0] === q[0] && p[1] === q[1];
    if (tutorialMove) pace.own = 0;
    else if (m && ((same(a, m[0]) && same(b, m[1])) || (same(a, m[1]) && same(b, m[0])))) { pace.own = 0; pace.seq++; }
    else { pace.own = pace.seq >= 3 ? 0 : pace.own + 1; pace.seq = 0; }
    pace.bad = 0; pace.last = null; hint = null;
  }
  async function trySwap(a, b) {
    const pa = state.grid[a[1]][a[0]], pb = state.grid[b[1]][b[0]];
    if (!LR.swappable(pa)) return;
    if (tutorialMove) {
      const [ta, tb] = tutorialMove;
      const same = (x, y) => x[0] === y[0] && x[1] === y[1];
      // 1ª aula (trocar): qualquer troca que combina ensina o mesmo, então vale. As outras aulas pedem a jogada delas.
      if (!((same(a, ta) && same(b, tb)) || (same(a, tb) && same(b, ta))) && !(lessonKind === 'v3f1' && LR.swapIsValid(state, a, b))) {
        hint = tutorialMove;
        nudge(pa, a);
        showTutorialTip();
        return;
      }
    }
    if (!LR.swappable(pb) || (LR.flooded(state, b[1]) && LR.isSpecial(pa) && !LR.flooded(state, a[1]))) {
      if (LR.isSpecial(pa)) return tryActivateSpecial(a, b);
      busy = true;
      const va = V(pa, a[0], a[1]);
      Sound.play('bad');
      await vaiEVolta(va, null, a, b, 0.22);
      busy = false; return;
    }
    busy = true;
    const va = V(pa, a[0], a[1]);
    const vb = V(pb, b[0], b[1]);
    Sound.play('swap');
    const validCheck = LR.swapIsValid(state, a, b);
    if (!validCheck) {
      if (++pace.bad >= 2) pace.own = pace.seq = 0; // 2 erros: ajuda logo e volta ao ritmo normal
      later(0.1, () => { Sound.play('bad'); buzz(10); });
      await vaiEVolta(va, vb, a, b);
      busy = false; return;
    }
    // item 17: dois especiais se juntam no meio da troca (0,2 s); os outros trocam de casa em 0,16 s
    const junta = !calm() && LR.isSpecial(pa) && LR.isSpecial(pb), meio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const par = junta ? [pa, pb].map((p) => ({ id: p.id, special: p.special })) : null;
    if (junta) await Promise.all([va, vb].map((v) => tween(v, { x: meio[0], y: meio[1], s: 1.12 }, 0.2, 'inout')));
    else await Promise.all([tween(va, { x: b[0], y: b[1] }, 0.16, 'inout'), tween(vb, { x: a[0], y: a[1] }, 0.16, 'inout')]);
    const partner = pa.special === 'nova' ? pb.special : pa.special;
    const start = LR.doSwap(state, a, b);
    if (start?.combo === 'nova+x') start.visualPartner = /^line/.test(partner) ? 'line' : partner;
    if (!start) {
      Sound.play('bad'); buzz(10);
      await Promise.all([tween(va, { x: a[0], y: a[1], s: 1 }, 0.16, 'inout'), tween(vb, { x: b[0], y: b[1], s: 1 }, 0.16, 'inout')]);
      busy = false; return;
    }
    if (junta) {
      if (start.combo) { start.par = par; start.meio = meio; }
      // peça que continua no tabuleiro volta para a casa dela
      else { tween(va, { x: b[0], y: b[1], s: 1 }, 0.1, 'inout'); tween(vb, { x: a[0], y: a[1], s: 1 }, 0.1, 'inout'); }
    }
    weeklyReplay.push([a[0], a[1], b[0], b[1]]);
    paceMoved(a, b);
    await finishPlayMove(start);
  }

  // Escaravelho Dourado (quadrado 2x2): na 1ª vez que um nasce no tabuleiro, um cartão curto explica (como os outros especiais).
  // Fecha pelo botão; se outra janela tomar o lugar (pausa, voltar do Android), o jogo segue do mesmo jeito.
  function beetleIntro() {
    // O guia da primeira partida tem prioridade. O escaravelho continua pendente.
    if (level?.id === 1 && !level.hard && !save.stars[1]) return Promise.resolve();
    // Tutorial enxuto v3: da fase 4 em diante nenhuma jogada e obrigatoria
    if (level && Number.isInteger(level.id) && level.id >= 4) return Promise.resolve();
    if (save.beetleTut || !state || !level || level.hook || level.rescue || state.cursed || state.moves <= 0 || LR.isWon(state)) return Promise.resolve();
    const move = LR.allMoves(state).find(pair => pair.some(([x,y]) => state.grid[y][x]?.special === 'beetle'));
    if (move && !level.hard && !level.weekly && !level.run && !level.puzzle) {
      if (state.grid[move[1][1]][move[1][0]]?.special === 'beetle') move.reverse();
      lessonKind = 'beetle'; tutorialMove = hint = move;
      showTutorialTip(T('lesson.beetle'), true);
    }
    return Promise.resolve();
  }

  async function play(gen, start) {
    battleMoveCtx = { comboDone: false, cascHits: 0 };
    for (const ev of gen) {
      await handle(ev, start);
      if (ev.type === 'clear') start = null;
    }
  }
  // o que cada estouro vale fora do placar (selo de combo, tempo, chamas da Corrida). Na chuva final quem chama é o treasureRush,
  // para o evento contar uma vez só, com ou sem animação
  let rushOn = false;
  function countClear(ev) {
    runStats.cascade = Math.max(runStats.cascade, ev.cascade || 0);
    runStats.specials += (ev.created || []).length;
    proof.clocks += (ev.clocks || []).length;
    if (rushOn && window.LRCorrida) for (const b of ev.blasts || []) runStats.corridaFlames = (runStats.corridaFlames || 0) + LRCorrida.flamesForSpecial(b.special);
  }
  function handle(ev, start) {
    if (ev.type === 'clear') { if (!rushOn) countClear(ev); return onClear(ev, start); }
    if (ev.type === 'cart') return onCart(ev);
    if (ev.type === 'gates') return onGates(ev);
    if (ev.type === 'phase2') return onPhase2();
    if (ev.type === 'revived') { Sound.play('barrel'); addShake(0.7); showPraise(T('boss.revived'), 'banner'); return wait(0.7); }
    if (ev.type === 'flood') { Sound.play(ev.drained ? 'sand' : 'click'); buzz(15); return wait(0.25); }
    if (ev.type === 'spin') { Sound.play('rock'); addShake(0.5); showPraise(T('spin.now'), 'info'); return wait(0.3); }
    if (ev.type === 'batdark') { Sound.play('create'); bossAnims[ev.idx] = { type: 'fly', t0: now, from: ev.from ? [cellX(ev.from[0]), cellY(ev.from[1])] : null }; return wait(0.4); }
    if (ev.type === 'fall') return level.monte ? onFall(ev).then(LRBalam.assentou) : onFall(ev);
    if (ev.type === 'monte') return LRBalam.onMonte(ev);
    if (ev.type === 'monteOut') return LRBalam.onOut(ev);
    if (ev.type === 'monteGems') return LRBalam.onGems(ev);
    if (ev.type === 'monteCede') return LRBalam.onCede(ev);
    if (ev.type === 'celeiro') return LRCeleiro.onCeleiro(ev);
    if (ev.type === 'celeiroCede') return LRCeleiro.onCede(ev);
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
  // guarda a aparência de antes de uma peça que continua no tabuleiro, até o acerto chegar nela
  function segura(id, ate, p) {
    if (!(ate > 0)) return;
    const l = held.get(id) || [];
    l.push({ ate: now + ate, p }); l.sort((a, b) => a.ate - b.ate); held.set(id, l);
  }
  function seguraPiso(x, y, ate, campo, valor) {
    if (!(ate > 0)) return;
    const k = x + ',' + y, h = heldPiso.get(k) || {};
    h[campo] = { ate: now + ate, valor }; heldPiso.set(k, h);
  }
  const pisoDe = (x, y, campo, valor) => { const h = heldPiso.size && heldPiso.get(x + ',' + y)?.[campo]; return h && now < h.ate ? h.valor : valor; };
  // item 12: escala 0 → 1,2 → 1 em 0,25 s
  const mola = (p) => p < 0.55 ? 1.2 * EASE.out(p / 0.55) : 1.2 - 0.2 * EASE.inout((p - 0.55) / 0.45);
  // item 19: 4 a 6 lascas do material e a rachadura do próximo estado por 0,3 s
  const LASCAS = { pedra: ['#8b8272', '#6f6858', '#a79c86'], musgo: ['#5c8a45', '#3f6a34', '#77806a'], f: ['#9a6a34', '#b98645', '#5e3d1e'], pilar: ['#c9a46a', '#a8834c', '#86663a'], h: ['#c79a4f', '#8a6230', '#a67c3d'], V: ['#b58a4e', '#7d5a30', '#d0a865'] };
  function lascas(x, y, p) {
    const cores = LASCAS[p.pilar ? 'pilar' : p.rk] || LASCAS[p.kind === 'moss' ? 'musgo' : 'pedra'], px = cellX(x), py = cellY(y);
    for (let i = 0, n = calm() ? 0 : 4 + Math.floor(Math.random() * (APP || LITE ? 1 : 3)); i < n; i++) {
      const a = Math.PI * 2 * (i + Math.random() * 0.7) / n, sp = cs * (1.6 + Math.random() * 1.8);
      parts.push({ type: 'shard', x: px + Math.cos(a) * cs * 0.2, y: py + Math.sin(a) * cs * 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - cs * 2.2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, size: cs * (0.09 + Math.random() * 0.06), color: cores[i % cores.length], life: 0, max: 0.3 });
    }
    if (!calm()) parts.push({ type: 'racha', x: px, y: py, semente: (x * 7 + y * 13 + p.id) % 6.28, life: 0, max: 0.3 });
  }

  async function onClear(ev, start) {
    const pair = !!start?.par, naChuva = rushOn;
    const C = !calm() && window.LREspeciais?.cronograma ? LREspeciais.cronograma(ev, { start, onda: WAVE, W: state.W, H: state.H }) : null;
    const hora = (r) => C ? C.hora.get(r) ?? 0 : (r.wave || 0) * WAVE;
    const chave = (r) => r.x + ',' + r.y;
    if (ev.removed.length) lastOriginCol = ev.removed.reduce((acc, r) => acc + r.x, 0) / ev.removed.length;
    let fim = C ? C.fim : ev.waves * WAVE;
    const temEsp = !!(ev.blasts.length || start?.combo);
    if (!temEsp) {
      if (ev.kind !== 'armed') Sound.play('match', ev.cascade);
      if (ev.removed.length) Sound.play('glass', Math.min(3, 1 + Math.floor(ev.removed.length / 6)));
    } else if (ev.removed.length) {
      const hs = ev.removed.map(hora).filter((t) => t > 0.02);
      const tVidro = hs.length ? Math.min(...hs) : 0;
      if (tVidro > 0) later(tVidro, () => Sound.play('glass', 0.35));
      else Sound.play('glass', 0.35);
    }
    buzz(ev.blasts.length ? 35 : 12);
    if (level.hook) later(0.1, () => f1Hit(ev.removed));
    const daCasa = new Map();
    const corPorCasa = new Map();
    for (const r of ev.removed) if (r.piece && r.piece.color != null) corPorCasa.set(chave(r), ART.GEMS[r.piece.color]?.key);
    for (const b of ev.blasts) {
      if (!daCasa.has(chave(b)) || !b.carried) daCasa.set(chave(b), b);
      later(C ? C.blasts.get(b).inicio : b.wave * WAVE, () => blastFx(b, C && C.blasts.get(b), naChuva, corPorCasa));
    }
    // ---- joias: brilho, estouro em onda, cacos; as que formam um especial voam até ele
    for (const r of ev.removed) {
      const d = hora(r), p = r.piece, v0 = vis.get(p.id) || { x: r.x, y: r.y, s: 1 };
      vis.delete(p.id); held.delete(p.id);
      const junto = pair && start.par.find((o) => o.id === p.id), destino = C && C.leva.get(r);
      const d1 = { p, v: { x: r.x, y: r.y, s: v0.s, a: 1, sq: 0 }, t: -d, dur: 0.24, kind: C ? 'sai' : 'estoura', seco: !!C?.seco.has(r) };
      if (junto) { // as duas peças da troca se fundem no clarão do combo
        if (C) d1.fusao = destinoBola(start);
        dying.push(Object.assign(d1, { p: Object.assign({}, p, { special: junto.special }), v: { x: v0.x, y: v0.y, s: v0.s, a: 1, sq: 0 }, t: 0, dur: 0.12, kind: 'funde' }));
        continue;
      }
      if (destino) {
        dying.push(Object.assign(d1, { t: 0, dur: LREspeciais.ritmo.voa, kind: 'voa', para: [destino.x, destino.y] }));
        later(0.05, () => sparks(r.x, r.y, 2, '#fff3b0'));
        continue;
      }
      if (C && start?.combo === 'idol+gem' && r.x === start.at[0] && r.y === start.at[1]) { // bola de luz v5: esconde o sprite parado no quadro 0
        continue;
      }
      const tMarca = C && C.marcadaEm && C.marcadaEm.get(chave(r));
      if (tMarca != null) {
        dying.push(Object.assign(d1, { t: -tMarca, dur: 0.01, kind: 'sai', seco: true }));
        continue;
      }
      const virou = C && C.virou.get(chave(r));
      if (virou != null && virou < d) d1.vira = { em: virou - d, antes: Object.assign({}, p, { special: null, armed: false }) };
      const proprio = daCasa.get(chave(r));
      if (C && proprio && !proprio.carried && p.special === 'idol') {
        const tIni = C.blasts.get(proprio)?.inicio ?? 0;
        if (tIni > 0) dying.push(Object.assign(d1, { t: -tIni, dur: 0.01, kind: 'sai', seco: true }));
        continue;
      }
      if (C && proprio && !proprio.carried && p.special === 'nova') d1.kind = 'corta', d1.dur = 0.08; // o efeito dele já desenha a peça
      dying.push(d1);
      // C.seco: os quadros da bomba e do escaravelho já trazem as lascas; a joia só some
      if (p.kind === 'pebble') later(d, () => pedraCai(r.x, r.y, 5));
      else if (!d1.seco) later(d, () => burst(r.x, r.y, p));
    }
    // especial convertido pela bola de luz que continua no tabuleiro: só aparece quando o raio chega nela
    if (C) for (const [k, t] of C.virou) {
      const [x, y] = k.split(',').map(Number), p = state.grid[y][x];
      if (!p || !p.special || !start?.converted?.some(([cx, cy]) => cx === x && cy === y) || start.par?.some((o) => o.id === p.id)) continue;
      segura(p.id, t, Object.assign({}, p, { special: null, armed: false }));
      const v = V(p, x, y); later(t, () => anim(LREspeciais.ritmo.nasce, (_, q) => { v.s = mola(q); }, 'lin'));
    }
    if (pair) for (const o of start.par) { // peça da troca que segue no tabuleiro
      for (const [x, y] of [start.at, start.meio.map((m, i) => 2 * m - start.at[i])]) {
        const p = state.grid[y]?.[x]; if (p && p.id === o.id) tween(V(p, x, y), { x, y, s: 1 }, 0.12, 'inout');
      }
    }
    // ---- obstáculos
    let rockSnd = false, sandSnd = false, vineSnd = false;
    for (const r of ev.rocks) {
      const d = hora(r), antes = Object.assign({}, r.p);
      if (r.p.rk === 'V') { if (r.colorRK != null) antes.orb = r.colorRK; } else if (r.p.rk === 'f') antes.hp = 3 - r.p.hp; else if (r.dead) antes.hp = 1; else if (r.release !== 'bird') antes.hp = r.p.hp + 1;
      if (r.opening) for (let k = 0; k < 4; k++) { const q = state.grid[r.p.ay + (k >> 1)]?.[r.p.ax + (k & 1)]; if (q && q.rk === 'V') segura(q.id, d, Object.assign({}, q, { orb: -1 })); }
      else if (r.p.pilar) { // o pilar encurta: a base segue com o tamanho antigo até a pancada, depois a cabeça desce
        const cab = state.grid[r.p.ay][r.p.ax];
        if (r.y === r.p.ay) { dying.push({ p: antes, v: { x: r.x, y: r.y, s: 1, a: 1, sq: 0 }, t: -d, dur: 0.42, kind: 'some' }); later(d, () => { antes.len = 0.6; }); }
        else if (cab && cab.rk === 'P' && !held.has(cab.id)) segura(cab.id, d, Object.assign({}, cab, { len: Math.max(...ev.rocks.filter((q) => q.p.pilar && q.p.ay === r.p.ay && q.p.ax === r.p.ax).map((q) => q.p.len)) }));
      } else if (r.dead) { vis.delete(r.p.id); dying.push({ p: antes, v: { x: r.x, y: r.y, s: 1, a: 1, sq: 0 }, t: -d, dur: 0.3, kind: 'some' }); }
      else if (r.release !== 'bird') segura(r.p.id, d, antes);
      if (r.dead && r.p.pilar) vis.delete(r.p.id);
      const cor = r.colorRK, seco = !!C?.seco.has(r);
      later(d, () => {
        const furo = r.p.rk === 'V' && cor != null ? VEIL_HOLE[(r.y - r.p.ay) * 2 + r.x - r.p.ax] : null;
        const cx = furo ? r.p.ax + furo[0] - 0.5 : r.x, cy = furo ? r.p.ay + furo[1] - 0.5 : r.y;
        if (!seco && r.p.rk !== 'f' && (r.p.rk !== 'V' || cor != null)) lascas(cx, cy, r.p);
        if (!rockSnd) { rockSnd = true; Sound.play('rock'); }
        if (r.p.rk === 'h') { r.p.shakeUntil = now + 0.28; rkEffect(r, 'cabana-poeira'); }
        if (r.p.pilar) rkPilarQuebra(r);
        if (r.opening) rkEffect({ ...r, x: r.x + 0.5, y: r.y + 0.5 }, 'veu-abrindo', null, 2);
        if (r.p.rk === 'f') { if (antes.hp === 2) { sparks(r.x, r.y, 10, '#ffb347'); Sound.play('create'); } else rkApaga(r); }
        if (cor != null) {
          const ponto = { x: cx, y: cy };
          rkEffect(ponto, 'veu-estilhacos');
          const board = state, hud = birdFlights.get(board);
          const alvo = chipEls[state.goals.findIndex((g0) => g0.type === 'orb')]?.querySelector('img');
          const flight = (alvo && !calm() ? voaAteMeta(rkPaths['esfera-' + VEIL_COLORS[cor]], cx, cy, alvo, 0.59) : Promise.resolve()).then(() => {
            if (!hud || !hud.pending.delete(flight)) return;
            hud.orbs++;
            if (board === state && scene === 'play') renderHUD();
          });
          if (hud) hud.pending.add(flight);
        }
        if (r.release === 'bird') animateHouse(r);
        if (r.release === 'cup') { ring(r.x,r.y,'#f7e2a1',1.25); sparks(r.x,r.y,12,'#ffcf52'); }
        if (!r.dead && !r.opening && state.grid[r.y]?.[r.x] === r.p) { const v = V(r.p, r.x, r.y); v.s = 1.15; tween(v, { s: 1 }, 0.3, 'back'); }
      });
    }
    for (const s of ev.sand) {
      const d = hora(s) + (C ? 0 : 0.04);
      seguraPiso(s.x, s.y, d, s.rk ? 'rk' : 'areia', s.left + 1);
      later(d, () => {
        if (s.rk) { if (s.covered && !s.left) rkEffect(s, 'piso-quartzo-rachado'); rkEffect(s, s.covered && s.left ? 'piso-areia-poeira' : 'piso-quartzo-cacos'); }
        sandPuff(s.x, s.y); if (!sandSnd) { sandSnd = true; Sound.play('sand'); }
      });
    }
    const relogio = (c) => { const r = ev.removed.find((q) => q.x === c.x && q.y === c.y); return r ? hora(r) : 0.05; };
    for (const c of ev.clocks || []) later(relogio(c), () => { floats.push({ x: cellX(c.x), y: cellY(c.y), text: '+2', num: 2, color: '#8ff3ea', t: 0 }); sparks(c.x, c.y, 14, '#7ff3ea'); Sound.play('star', 2); later(0.15, renderHUD); });
    for (const s of ev.vines) {
      const d = hora(s), p = state.grid[s.y]?.[s.x];
      if (p) segura(p.id, d, Object.assign({}, p, { vine: true, slime: s.slime ? (p.slime || 0) + 1 : s.era || 0 }));
      later(d, () => { if (window.LRTrava?.modo && !s.slime && !s.era) { parts.push(LRTrava.nova(cellX(s.x), cellY(s.y), calm(), state.goals.some((g) => g.type === 'vine'), LITE)); if (!calm()) sparks(s.x, s.y + LRTrava.dy, LITE ? 3 : LRTrava.modo === 'a' ? 5 : 8, LRTrava.faisca); } else leaves(s.x, s.y); if (!vineSnd) { vineSnd = true; Sound.play('vine'); } });
    }
    // ---- item 12: nascimento do especial
    for (const c of ev.created) {
      const v = V(c.piece, c.x, c.y), t = C ? C.criado.get(c) : ev.waves * WAVE;
      v.s = 0; window.LREspeciais?.precisa([c.piece.special]);
      fim = Math.max(fim, t + 0.05);
      later(t, () => {
        if (C) {
          anim(LREspeciais.ritmo.nasce, (_, q) => { v.s = q >= 1 ? 1 : mola(q); }, 'lin');
          parts.push({ type: 'clarao1', x: cellX(c.x), y: cellY(c.y), life: 0, max: 0.18 }, { type: 'anel', x: c.x, y: c.y, r: 1.15, color: 'rgba(255,226,150,.95)', life: 0, max: 0.35 });
        } else v.s = 1;
        Sound.play('create', c.piece.special);
      });
    }
    if ((ev.created || []).length) kaiHappy(); // prévia v7: Kai fica feliz quando nasce uma especial
    if (ev.cascade >= 4) kaiHappy(1.2);
    if (ev.cascade >= 7) praise(3); else if (ev.cascade >= 5) praise(2); else if (ev.cascade >= 3) praise(1);
    for (const b of ev.bosses || []) { // o golpe aparece quando a joia encostada no chefe estoura
      const perto = ev.removed.filter((r) => b.cells.some(([x, y]) => Math.abs(r.x - x) + Math.abs(r.y - y) <= 1)).map(hora);
      const t = C && perto.length ? Math.min(...perto) : 0;
      if (t > 0) later(t, () => bossHit(b)); else bossHit(b);
      fim = Math.max(fim, t);
    }
    // ídolo: combinação comum ou golpe durante o escudo só faz o escudo de runas brilhar
    for (const im of ev.immune || []) { bossFlash[im.idx] = now; later(0.05, () => Sound.play('click')); }
    if (level.rescue && !level.monte && !level.celeiro) rgCombo(ev);
    const sparkProms = [];
    if (state.battle && !state.battle.done) {
      const bHits = LR.battleClearHits(state, ev, start, battleMoveCtx);
      for (const h of bHits) {
        const r = ev.removed.find(q => q.x === h.x && q.y === h.y);
        sparkProms.push(launchBattleSpark(h.x, h.y, h.fonte, h.wave * WAVE, r?.piece?.color));
      }
    }
    metaVoos(ev, hora, C);
    later(Math.max(.12, fim + .06), renderHUD);
    await Promise.all([wait(fim + 0.2 + ((ev.bosses || []).length ? 0.35 : 0)), ...sparkProms]);
  }

  // ---------- item 18: cada joia ou obstáculo da meta voa em arco até o objetivo (0,5 s) ----------
  function voaAteMeta(src, x, y, alvo, tam = 0.72) {
    const o = origin89(x, y), b = alvo.getBoundingClientRect(), w = cs * tam;
    const dx = b.left + b.width / 2 - o.x, dy = b.top + b.height / 2 - o.y, fimS = Math.max(0.3, Math.min(1, b.width / w));
    const lado = dx >= 0 ? -1 : 1, mx = dx * 0.35 + lado * cs * 1.1, my = dy * 0.55 - cs * 0.6; // curva: sai para o lado e sobe
    const im = new Image(); im.src = src; im.alt = '';
    im.style.cssText = 'position:fixed;pointer-events:none;z-index:60;object-fit:contain;will-change:transform;width:' + w + 'px;height:' + w + 'px;left:' + (o.x - w / 2) + 'px;top:' + (o.y - w / 2) + 'px';
    document.body.append(im);
    const quadros = [];
    for (let i = 0; i <= 12; i++) {
      const p = i / 12, e = EASE.inout(p), u = 1 - e, s = p < 0.2 ? 0.7 + 0.5 * EASE.out(p / 0.2) : 1.2 + (fimS - 1.2) * (p - 0.2) / 0.8;
      quadros.push({ transform: 'translate(' + (2 * u * e * mx + e * e * dx).toFixed(1) + 'px,' + (2 * u * e * my + e * e * dy).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')', opacity: p < 0.08 ? 0.4 : 1 });
    }
    return im.animate(quadros, { duration: 500, easing: 'linear' }).finished.catch(() => {}).finally(() => im.remove());
  }
  const META_VOA = new Set(['collect', 'rock', 'moss', 'cup', 'fire', 'pillar', 'vine', 'sand', 'quartz', 'pebble', 'plate', 'make']);
  function fontesDaMeta(g, ev) {
    if (g.type === 'collect') return ev.removed.filter((r) => r.piece.color === g.color);
    if (g.type === 'pebble') return ev.removed.filter((r) => r.piece.kind === 'pebble');
    if (g.type === 'make') return (ev.created || []).filter((c) => c.piece.special === g.special || (g.special === 'line' && /^line/.test(c.piece.special)));
    if (g.type === 'vine') return ev.vines.filter((v) => !v.slime);
    if (g.type === 'sand') return ev.sand.filter((s) => !s.rk);
    if (g.type === 'quartz') return ev.sand.filter((s) => s.rk && !s.left);
    if (g.type === 'plate') return ev.removed.filter((r) => (state.plates || []).some((p) => p.x === r.x && p.y === r.y));
    if (g.type === 'fire') return ev.rocks.filter((r) => r.p.rk === 'f' && r.p.hp === 1);
    return ev.rocks.filter((r) => r.dead && (g.type === 'pillar' ? r.p.pilar && r.y === r.p.ay : g.type === 'cup' ? r.p.cup : g.type === 'moss' ? r.p.kind === 'moss' : r.p.kind === 'rock' && !r.p.cup && !r.p.rk));
  }
  function metaVoos(ev, hora, C) {
    const board = state, hud = birdFlights.get(board);
    if (!hud || calm() || level.rescue || level.hook || scene !== 'play') return;
    board.goals.forEach((g, i) => {
      if (!META_VOA.has(g.type) || !chipEls[i]) return;
      const agora = goalLeft(g, true), delta = (hud.raw[i] ?? agora) - agora;
      hud.raw[i] = agora;
      const fontes = delta > 0 ? fontesDaMeta(g, ev) : [];
      if (!fontes.length) return;
      const alvo = chipEls[i].querySelector('img'), n = Math.min(delta, fontes.length, APP || LITE ? 8 : 14);
      hud.emVoo[i] = (hud.emVoo[i] || 0) + delta;
      for (let k = 0; k < n; k++) {
        const f = fontes[Math.floor(k * fontes.length / n)], qtd = Math.floor(delta * (k + 1) / n) - Math.floor(delta * k / n);
        const t = g.type === 'make' ? (C ? C.criado.get(f) + LREspeciais.ritmo.nasce : 0) : hora(f) + 0.06;
        let pronto; const voo = new Promise((ok) => { pronto = ok; });
        hud.pending.add(voo);
        const chega = () => {
          if (!hud.pending.delete(voo)) return;
          hud.emVoo[i] = Math.max(0, hud.emVoo[i] - qtd); pronto();
          if (board === state && scene === 'play') renderHUD();
        };
        later(t + (g.type === 'vine' && window.LRTrava?.espera || 0), () => { if (board !== state || scene !== 'play' || !alvo.isConnected) return chega(); voaAteMeta(g.type === 'vine' && window.LRTrava?.modo ? LRTrava.voo : alvo.src, f.x, f.y + (g.type === 'vine' && window.LRTrava?.dy || 0), alvo).then(chega); });
      }
    });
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
    if (boss) { boss._prevHp = (boss.hp || 0) + 1; boss._hitAt = now; }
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
  const hasBossBar = () => true; // Barra de vida v2 modular ativa em todos os chefes de tabuleiro (evita duplicacao)
  function drawBossBar() {
    // Quando a barra de vida v2 esta ativa nos chefes de tabuleiro, nao desenhar a v7_bossbar larga duplicada no topo
    return;
    const v7f = V7.done && nodeImgObj('v7_bossbar');
    const frame = nodeImgObj('hpbar'), green = nodeImgObj('hpgreen'), red = nodeImgObj('hpred'), crack = nodeImgObj('hpcrack');
    if (!state.bosses.length) return;
    if (!v7f && (!frame || !green)) return;
    const max = state.bosses.reduce((a, b) => a + b.max, 0), hp = state.bosses.reduce((a, b) => a + Math.max(0, b.hp), 0);
    if (barHp != null && hp < barHp) barHitT = now;
    barHp = hp;
    const target = max ? hp / max : 0;
    barShown = barShown == null ? target : barShown + (target - barShown) * Math.min(1, lastDt * 6);
    const hitQ = Math.max(0, 1 - (now - barHitT) / 0.6);
    if (v7f) {
      // prévia v7: moldura + preenchimento logo abaixo do topo (largura do tabuleiro, igual à prévia)
      const fill = nodeImgObj('v7_bossfill');
      const bw = Math.min(W - 14, cs * state.W + cs * 0.55), bh = Math.max(28, bw * 152 / 1500);
      const bx = (W - bw) / 2 + (hitQ ? (Math.random() - 0.5) * cs * 0.1 * hitQ : 0), by = playTop + 2;
      ctx.drawImage(v7f, bx, by, bw, bh);
      if (fill) {
        const inX = bw * 0.042, inY = bh * 0.24, inW = bw * 0.916, inH = bh * 0.5;
        ctx.save(); ctx.beginPath(); ctx.rect(bx + inX, by + inY, inW * barShown, inH); ctx.clip();
        ctx.drawImage(fill, bx + inX, by + inY, inW, inH);
        const sx = bx + inX + ((now * 0.35) % 1.4 - 0.2) * inW, gl = ctx.createLinearGradient(sx - inH, 0, sx + inH, 0);
        gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,250,220,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(bx + inX, by + inY, inW * Math.max(0.02, barShown), inH);
        ctx.restore();
      }
      drawBossName(state.bosses[0].kind || 'scarab', bx + bw / 2, by + bh * 1.12, Math.max(12, bh * 0.58), bw * 0.86);
      return;
    }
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
      if (at) {
        if (at !== 'hide' && boss.hp > 0) drawHpBarV2(at[0], at[1] - 8, boss.hp, boss.max, { maxW: cs * 2.35, hitAt: boss._hitAt, prevHp: boss._prevHp });
        return;
      }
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
    if (key === K.dead) return;
    drawHpBarV2(x, y - (vert ? w / 2 : h * anchor) - 8, boss.hp, boss.max, {
      maxW: cs * 2.35, hitAt: boss._hitAt, prevHp: boss._prevHp,
      shield: boss.kind === 'statue' && boss.shield > 0, shieldFlash: bossFlash[i],
    });
  }
  // vidas em fileira acima de 'topY' (centro x)
  const fortBarHeight = width => Math.max(16, width * 96 / 420);
  function drawBossLives(boss, K, kind, x, topY, width) {
    if (kind === 'fortaleza' || kind === 'torre') {
      const frame = v2Img('forte/vida-moldura'), life = v2Img('forte/vida-cheia');
      const h = fortBarHeight(width), left = x - width / 2, frac = boss.hp / boss.max;
      ctx.save();
      if (frame) ctx.drawImage(frame, left, topY, width, h);
      if (life && frac > 0) ctx.drawImage(life, 0, 0, life.naturalWidth * frac, life.naturalHeight,
        x - width * .375, topY + h * .17, width * .75 * frac, h * .62);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.round(Math.max(12, h * .64)) + 'px "Baloo 2", sans-serif';
      ctx.lineJoin = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = '#301711'; ctx.fillStyle = '#fff';
      ctx.strokeText(String(boss.hp), x, topY + h * .52);
      ctx.fillText(String(boss.hp), x, topY + h * .52);
      ctx.restore();
      return;
    }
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

  let landSoundFrame = -1, landSoundCount = 0;
  async function onFall(ev) {
    const paths = new Map();
    ev.steps.forEach((step, k) => {
      for (const m of step) {
        let e = paths.get(m.p.id);
        if (!e) {
          const startY = m.spawn ? Math.min(-1, m.fy) : m.fy;
          e = { p: m.p, pts: [[m.fx, startY]], start: k, spawn: !!m.spawn };
          paths.set(m.p.id, e);
          if (m.spawn) vis.set(m.p.id, { x: m.fx, y: startY, s: 1, a: 1, sq: 0 });
        }
        e.pts.push([m.tx, m.ty]);
        if (m.portal) (e.jumps = e.jumps || new Set()).add(e.pts.length - 2);
      }
    });
    // Identifica a peca mais baixa de cada coluna para o amassadinho no pouso
    const bottomByCol = new Map();
    for (const e of paths.values()) {
      const last = e.pts[e.pts.length - 1];
      const prev = bottomByCol.get(last[0]);
      if (!prev || last[1] > prev.y) bottomByCol.set(last[0], { id: e.p.id, y: last[1] });
    }
    const Q = window.LRQueda;
    const proms = [], fila = new Map();
    for (const e of paths.values()) {
      if (e.spawn && !e.jumps) { // peças novas entram empilhadas: a 2ª da coluna sai uma casa acima da 1ª e as duas caem juntas
        const x = e.pts[0][0], k = fila.get(x) || 0; fila.set(x, k + 1);
        const topo = e.pts[0][1];
        for (let i = 1; i <= k; i++) e.pts.unshift([x, topo - i]);
        e.fila = k;
      }
      const v = V(e.p, e.pts[0][0], e.pts[0][1]);
      v.x = e.pts[0][0]; v.y = e.pts[0][1]; v.sx = 1; v.sy = 1;
      const token = v.pouso = {}; // um pouso antigo não mexe mais na peça que voltou a cair
      const n = e.pts.length - 1;
      const last = e.pts[n];
      const isBottom = bottomByCol.get(last[0])?.id === e.p.id;
      const colDelay = Q ? Q.columnDelay(last[0], lastOriginCol) : 0;
      const dur = Q ? Math.max(0.06, Q.fallTime(n)) : (n * 0.05 + 0.04);
      const startDelay = colDelay + Math.min(0.12, Math.max(0, e.start - (e.fila || 0)) * 0.015);
      proms.push(anim(dur, (_, rawP) => {
        const q = Q ? Q.fallProgress(n, rawP * dur) : rawP;
        const f = q * n, i = Math.min(n - 1, Math.floor(f)), fr = f - i, A = e.pts[i], B = e.pts[i + 1];
        if (e.jumps && e.jumps.has(i)) { portalPulse.set(A[0] + ',' + A[1], performance.now()); v.x = fr < 0.5 ? A[0] : B[0]; v.y = fr < 0.5 ? A[1] : B[1]; v.s = Math.abs(1 - 2 * fr); return; }
        if (e.jumps) v.s = 1;
        v.x = A[0] + (B[0] - A[0]) * fr; v.y = A[1] + (B[1] - A[1]) * fr;
      }, 'lin', startDelay).then(() => {
        v.x = last[0]; v.y = last[1];
        const fId = Math.floor(now * 60);
        if (fId !== landSoundFrame) { landSoundFrame = fId; landSoundCount = 0; }
        if (isBottom && landSoundCount < (Q ? Q.Q.maxLandSoundsPerFrame : 3)) { landSoundCount++; Sound.play('land'); }
        if (Q && !calm()) {
          const totalSquash = Q.Q.squashT + Q.Q.backT;
          anim(totalSquash, (_, p2) => {
            if (v.pouso !== token) return;
            const sc = Q.landScale(p2 * totalSquash);
            v.sx = sc.sx; v.sy = sc.sy;
          }, 'lin').then(() => { if (v.pouso === token) { v.sx = 1; v.sy = 1; } });
        }
      }));
    }
    await Promise.all(proms);
    if (Q && !calm()) await wait(Q.Q.squashT); // a coluna achata antes da próxima combinação
  }

  async function onCollect(ev) {
    for (const it of ev.items) {
      vis.delete(it.piece.id);
      dying.push({ p: it.piece, v: { x: it.x, y: it.y, s: 1, a: 1, sq: 0 }, t: 0, dur: 0.45, kind: 'collect' });
      sparks(it.x, it.y, 18, '#ffd76a');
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
    const leve = level.monte || level.celeiro; if (!leve) showPraise(T('shuffle'), 'info'); // no resgate as joias trocam de lugar rápido, sem aviso no meio da tela
    const proms = [];
    for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
      const p = state.grid[y][x];
      if (p) proms.push(tween(V(p, x, y), { x, y }, leve ? 0.3 : 0.5, 'inout'));
    }
    await Promise.all(proms);
    if (!leve) await wait(0.1);
  }

  async function onConvert(ev) {
    const v = V(ev.piece, ev.x, ev.y);
    v.s = 1.45; tween(v, { s: 1 }, 0.25, 'back');
    sparks(ev.x, ev.y, 8, '#ffcf6a');
    Sound.play('convert');
    renderHUD();
    await wait(0.07);
  }

  function origin89(x,y){
    const bounds=canvas.getBoundingClientRect(), game=state
    return {x:bounds.left+cellX(x),y:bounds.top+cellY(y),s:cs,live:()=>scene==='play'&&state===game}
  }
  const birdFlights = new WeakMap();
  function animateHouse(r){
    const board=state, hud=birdFlights.get(board);
    if(!hud)return;
    let resolve;
    const flight=new Promise(done=>{resolve=done});
    hud.pending.add(flight);
    const finish=()=>{
      if(!hud.pending.delete(flight))return;
      hud.arrived++;
      resolve();
      if(board===state && scene==='play')renderHUD();
    };
    const target=chipEls[board.goals.findIndex(g=>g.type==='bird')]?.querySelector('img');
    if(!target)return finish();
    RelicsImpact.house(r,{...origin89(r.x,r.y),finish},target);
  }
  // feixe do Sol Ardente: sai da casa nos sentidos pedidos; a ponta leva 0,25 s até a borda mais longe
  function feixe(x, y, sentidos, lados, vel, opt) {
    const alcance = { d: state.W - 1 - x, e: x, b: state.H - 1 - y, c: y }, ang = { d: 0, b: Math.PI / 2, e: Math.PI, c: -Math.PI / 2 };
    const rays = [];
    for (const s of sentidos) for (const lado of lados) if (alcance[s] > 0) rays.push({ angle: ang[s], length: alcance[s], lado });
    const R = LREspeciais.ritmo;
    parts.push(Object.assign({ type: 'feixe', x, y, rays, vel, life: 0, max: R.feixe + R.rastro }, opt || {}));
  }
  function explode(b, escala) { // Sol Ardente (e reserva da bomba enquanto os quadros não chegam): anel de choque, fumaça e fogo
    const R = LREspeciais.ritmo;
    fire(b.x, b.y, 22);
    parts.push({ type: 'anel', x: b.x, y: b.y, r: 1.9 * escala, color: 'rgba(255,196,110,.95)', life: 0, max: R.explosao });
    for (let i = 0, n = LITE ? 2 : escala > 1 ? 7 : 4; i < n; i++) {
      const a = Math.PI * 2 * (i + Math.random() * 0.6) / n;
      parts.push({ type: 'fumaca', x: b.x, y: b.y, dx: Math.cos(a) * 1.15 * escala, dy: Math.sin(a) * 1.15 * escala, w: 1.25 * escala, rot: a, life: -0.03 * (i % 2), max: R.explosao });
    }
  }
  // ---- especiais v4: quadros pintados (assets/especiais-v4), na escala casa / 78
  function toca(nome, x, y, opt) { parts.push(Object.assign({ type: 'seq', nome, x, y, life: 0, max: LREspeciais.duracao(nome) }, opt || {})); }
  // foguete: a partida no lugar e um foguetinho para cada lado; faixas = fileiras vizinhas (0 = a própria)
  function foguete(x, y, eixos, faixas) {
    const sai = LREspeciais.V4.foguete.sai, borda = { h: [state.W - 1 - x, x], v: [state.H - 1 - y, y] };
    for (const e of eixos) {
      toca('foguete_partida', x, y, { rot: e === 'v' ? Math.PI / 2 : 0, espera: 0.1, parada: e === 'v' ? 'lineV' : 'lineH' });
      for (const lado of faixas) borda[e].forEach((alcance, i) => parts.push({ type: 'foguetinho', cima: 1, x, y, gira: e === 'v', flip: i === 1, lado, alcance, life: -sai, max: 0.7 }));
    }
  }
  function bomba(x, y, escala, extraFuse) {
    const B = LREspeciais.V4.bomba;
    Sound.play('barrelFuse', { scale: escala, dur: B.estouro + (extraFuse || 0) });
    toca('bomba', x, y, { escala, espera: B.estouro, parada: 'barrel' });
    later(B.estouro, () => {
      Sound.play('barrel', escala); treme(B.tremor);
      if (!LREspeciais.pronto('bomba')) explode({ x, y }, 5 / 3 * escala);
    });
  }
  // tremor do especiais.json: pixels medidos numa casa de 78 px
  const treme = ([px, dur]) => triggerComboShake(px * cs / 78, dur);
  function bolaDispara(x, y, alvos, tEstouro, corPorCasa, opt) { // Bola de Luz v5 (bola_luz.json)
    const B = LREspeciais.V4.bola, o = opt || {}, esc = o.escala || 1;
    parts.push({ type: 'bola', camada: 2, x, y, sx: o.sx, sy: o.sy, slideDur: o.slideDur || 0, escala: esc, life: 0, max: tEstouro });
    alvos.forEach((a, i) => {
      const tRaio = a.tRaio ?? 0.15, tMarca = a.tMarca ?? (tRaio + B.marcaApos);
      const rot = Math.atan2(a.y - y, a.x - x);
      parts.push({ type: 'raiov5', camada: 3, x, y, tx: a.x, ty: a.y, escala: esc, life: -tRaio, max: B.raioDur });
      parts.push({ type: 'raioponta', camada: 4, x: a.x, y: a.y, rot, life: -tRaio, max: B.raioDur });
      later(tRaio, () => Sound.play('idolRay', i));
      if (!o.converte) {
        const gk = (corPorCasa && corPorCasa.get(a.x + ',' + a.y)) || o.corPadrao || 'ruby';
        const cor = LREspeciais.corDe(gk);
        parts.push({ type: 'marcada', camada: 1, x: a.x, y: a.y, cor, life: -tMarca, max: Math.max(0.05, tEstouro - tMarca) });
        toca(LREspeciais.estouroAlvoDe(gk), a.x, a.y, { camada: 5, life: -tEstouro });
      }
    });
    toca('bolha_centro', x, y, { camada: 5, life: -tEstouro, escala: o.escalaBolha || esc });
    later(tEstouro, () => treme(B.tremor));
  }
  const DESLIZE_BOLA = 0.1;
  function destinoBola(start) {
    if (!start.meio || !start.combo?.startsWith('idol')) return null;
    return start.combo === 'idol+idol' ? [(state.W - 1) / 2, (state.H - 1) / 2] : start.at;
  }
  function comboFx(start) {
    const cm = start.combo;
    if (window.LRCorrida && runStats) {
      const pts = cm.startsWith('idol') || cm === 'nova+x' ? 4 : cm.includes('barrel') || cm.includes('beetle') ? 3 : 2;
      runStats.corridaFlames = (runStats.corridaFlames || 0) + pts;
    }
    const [ax, ay] = start.at, vivo = !calm() && window.LREspeciais?.cronograma, R = vivo && LREspeciais.ritmo;
    kaiHappy(1.2);
    const nota = { 'idol+idol': 3, 'idol+gem': 2, 'line+line': 1, 'line+barrel': 2, 'nova+x': 3, 'barrel+barrel': 2, 'beetle+beetle': 2, 'beetle': 0 }[cm] ?? (cm.startsWith('idol') ? 3 : 1);
    // Deixa livre todo o percurso da fusão, inclusive quando duas bolas vão até o centro.
    const destinoFusao = vivo && destinoBola(start);
    // Bola + joia não tem ponto de fusão. A bola dispara da casa de destino da troca.
    const referencia = cm === 'idol+gem' ? start.at : destinoFusao && start.meio;
    const acima = referencia && referencia[1] >= (state.H - 1) / 2;
    if (nota) praise(nota, referencia ? (acima ? 1.05 : state.H - 1.05) : null);
    const hp = vivo && start.meio ? 0.08 : 0;
    const C = vivo ? LREspeciais.cronograma({ removed: [], rocks: [], blasts: [] }, { start, W: state.W, H: state.H }) : null;
    const dDupla = vivo ? LREspeciais.V4.bola.dupla : 0.30;
    if (cm === 'idol+idol') {
      if (!vivo) Sound.play('combo', 'idol+idol-burst');
      else { Sound.play('idolCharge', { dur: dDupla + hp }); later(dDupla, () => Sound.play('combo', 'idol+idol-burst')); }
    } else if (cm.startsWith('idol')) {
      const m = cm === 'idol+gem' ? 'gem' : 'combo';
      if (!vivo) Sound.play('idol', m);
      else { const tEst = C.fogo || LREspeciais.V4.bola.estouro; Sound.play('idolCharge', { dur: tEst + hp }); later(tEst, () => Sound.play('idolBurst', m)); }
    } else if (cm === 'line+line') {
      if (!vivo) Sound.play('line', 'cross');
      else { Sound.play('lineCharge', { dur: LREspeciais.V4.foguete.sai + hp }); later(LREspeciais.V4.foguete.sai, () => Sound.play('lineFire', 'cross')); }
    } else if (cm === 'line+barrel') {
      if (!vivo) Sound.play('combo', 'line+barrel-fire');
      else { Sound.play('barrelFuse', { scale: 1.15, dur: LREspeciais.V4.foguete.sai + hp }); later(LREspeciais.V4.foguete.sai, () => Sound.play('combo', 'line+barrel-fire')); }
    } else if (cm === 'nova+x') Sound.play('nova', 'combo');
    else if (cm === 'barrel+barrel') { if (!vivo) Sound.play('barrel', 1.4); }
    else if (cm.includes('beetle')) Sound.play('combo', 'beetle');
    else Sound.play('create');
    if (!vivo) return;
    const deslize = destinoFusao ? { sx: start.meio[0], sy: start.meio[1], slideDur: DESLIZE_BOLA } : null;
    if (start.meio) { // as duas peças se fundem: clarão, pausa de impacto e tremor maior
      const [mx, my] = start.meio;
      const [fx, fy] = destinoFusao || start.meio;
      const c1 = { type: 'clarao1', x: cellX(mx), y: cellY(my), life: 0, max: 0.2 };
      if (deslize) Object.assign(c1, { toX: cellX(fx), toY: cellY(fy), slideDur: deslize.slideDur });
      parts.push(c1, { type: 'anel', x: fx, y: fy, ...deslize, r: 1.6, color: 'rgba(255,232,170,.95)', life: 0, max: 0.35 });
      sparks(mx, my, APP || LITE ? 8 : 14, '#ffe3a0');
      hitPause = 0.08;
      if (cm === 'nova+x') triggerComboShake(6, 0.25);
    }
    if (cm === 'idol+idol') { // onda do centro para fora com bola v5
      const x = (state.W - 1) / 2, y = (state.H - 1) / 2, r = Math.hypot(x, y) + 0.6, d = r * R.solSol;
      parts.push({ type: 'bola', camada: 2, x, y, ...deslize, escala: 1.6, life: 0, max: dDupla });
      toca('bolha_centro', x, y, { camada: 5, life: -dDupla, escala: 2.4 });
      for (const at of [0, 0.09]) parts.push({ type: 'anel', x, y, r, reto: 1, color: 'rgba(255,214,120,.95)', life: -dDupla - at, max: d });
      parts.push({ type: 'clarao', life: -dDupla, max: 0.2 });
      later(dDupla, () => triggerComboShake(6, 0.25));
    } else if (cm.startsWith('idol')) {
      const corPorCasa = new Map();
      for (const h of start.hits || []) {
        const p0 = state.grid[h.y]?.[h.x];
        if (p0 && p0.color != null) corPorCasa.set(h.x + ',' + h.y, ART.GEMS[p0.color]?.key);
      }
      const corPadrao = start.color != null ? ART.GEMS[start.color]?.key : (corPorCasa.values().next().value || 'ruby');
      bolaDispara(ax, ay, C.alvosSol, C.fogo || LREspeciais.V4.bola.estouro, corPorCasa, { converte: cm !== 'idol+gem', corPadrao, ...deslize });
      if (cm !== 'idol+gem') later(C.fogo, () => triggerComboShake(6, 0.25));
    } else if (cm === 'line+line') foguete(ax, ay, 'hv', [0]);
    else if (cm === 'line+barrel') { // a bomba aparece e vira três fileiras e três colunas de foguetinhos
      foguete(ax, ay, 'hv', [-1, 0, 1]); toca('bomba', ax, ay, { max: LREspeciais.V4.foguete.sai });
    } else if (cm === 'nova+x') {
      feixe(ax, ay, 'debc', [-1, 0, 1], 1 / R.raio3x3); explode({ x: ax, y: ay }, 5 / 3); fire(ax, ay, 16);
    } else if (cm === 'barrel+barrel') bomba(ax, ay, 1.4, hp);
  }

  // info = hora de cada parte (LREspeciais.cronograma); sem ela (movimento reduzido) só som e um anel
  function blastFx(b, info, naChuva, corPorCasa) {
    if (window.LRCorrida && runStats && b && b.special) {
      if (!naChuva) runStats.corridaFlames = (runStats.corridaFlames || 0) + LRCorrida.flamesForSpecial(b.special);
    }
    const fx = window.LREspeciais, linha = b.special === 'lineH' || b.special === 'lineV';
    if (!info) {
      Sound.play(linha ? 'line' : b.special === 'nova' ? 'nova' : b.special === 'beetle' ? 'beetleTakeoff' : b.special);
      ring(b.x, b.y, 'rgba(255,215,110,0.9)', 1.3);
      for (const f of b.fly || []) later((f.wave - b.wave) * WAVE, () => ring(f.x, f.y, 'rgba(95,224,160,0.95)', 1.1));
      return;
    }
    const R = fx.ritmo;
    if (linha) {
      Sound.play('lineCharge'); later(fx.V4.foguete.sai, () => Sound.play('lineFire')); foguete(b.x, b.y, b.special === 'lineV' ? 'v' : 'h', [0]);
    } else if (b.special === 'barrel') {
      bomba(b.x, b.y, info.escala);
    } else if (b.special === 'nova') {
      Sound.play('nova'); triggerComboShake(4, 0.2);
      feixe(b.x, b.y, 'debc', [0], 1 / R.raio3x3); explode(b, 5 / 3); fire(b.x, b.y, 20);
    } else if (b.special === 'idol') {
      const B = fx.V4.bola;
      Sound.play('idolCharge', { dur: B.estouro }); later(B.estouro, () => Sound.play('idolBurst', 'gem'));
      const alvos = info.alvos.filter((a) => a.x !== b.x || a.y !== b.y).map((a) => ({ x: a.x, y: a.y, tRaio: a.tRaio - info.inicio, tMarca: a.tMarca - info.inicio, t: a.t - info.inicio }));
      bolaDispara(b.x, b.y, alvos, B.estouro, corPorCasa, {});
    } else if (b.special === 'beetle') {
      // limpa a cruz, decola e voa até o alvo (no enxame, os outros dois abrem em curva)
      const E = fx.V4.escaravelho;
      Sound.play('beetleTakeoff', info.voos.length || 1);
      // Só a cruz que acende uma bola passa atrás dela. O voo continua por cima.
      const bolas = dying.filter(d => d.t < 0 && d.p.special === 'idol' &&
        Math.abs(d.v.x - b.x) + Math.abs(d.v.y - b.y) === 1);
      for (const d of bolas) d.sobreCruz = true; // mantém a peça visível até o primeiro quadro da ativação
      toca('escaravelho_decolagem', b.x, b.y, { cima: !bolas.length, espera: E.sai, parada: 'beetle' });
      later(E.tremorSai[0], () => treme(E.tremorSai.slice(1)));
      info.voos.forEach((f, i) => {
        parts.push({ type: 'voo', cima: 1, x: b.x, y: b.y, dx: f.x - b.x, dy: f.y - b.y, leva: f.carry, arco: [0, 0.8, -0.8][i % 3], life: -(f.ini - info.inicio), max: E.voo });
        later(f.ini - info.inicio, () => Sound.play('beetleFly', i));
        later(f.fim - info.inicio, () => {
          toca('escaravelho_impacto', f.x, f.y); Sound.play('beetleImpact');
          later(E.tremorPousa[0], () => treme(E.tremorPousa.slice(1)));
          if (!fx.pronto('escaravelho_impacto')) parts.push({ type: 'anel', x: f.x, y: f.y, r: 1.15, color: 'rgba(255,214,120,1)', life: 0, max: 0.35 });
        });
      });
      if (!info.voos.length) parts.push({ type: 'voo', cima: 1, x: b.x, y: b.y, dx: 0, dy: -1.2, foge: 1, life: -E.sai, max: 0.35 }); // sem alvo: sobe e some
    }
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
    wipe(() => { openMenu(); openChallenges(); });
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
    if (level.monte) return LRBalam.fim(won);
    if (level.celeiro) return LRCeleiro.fim(won);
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
  // Moa 14/12: fase 10 normal até consertar o resgate da onça (o canvas do módulo some ao abrir a fase).
  // true religa tudo: fase 10 vira o resgate de novo e o cartão de repetição volta aos Desafios.
  const RESGATE_ONCA = false;
  function f1Level(L) { return Object.assign({}, L, F1_NIVEL, { hook: true, tut: null, goals: [{ type: 'pebble', f1: true }], stars: [200, 400, 600] }); }
  function campaignLevel(id, hard) {
    const base = levelMode(id, hard);
    if (base.campo || id !== TEMPLE_AT || hard || !f1UmaOn() || !RESGATE_ONCA) return base;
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
  function oncinhaLeave() { abandonRun('map'); closeModal(); wipe(() => { openMap(); openChallenges(); }); }
  function oncinhaWin() {
    const card = openModal('<h2 class="plaque-title">' + T('onca.ch.win') + '</h2><div class="orn"><i></i></div><i class="onca-spr onca-art"></i><p>' + T('onca.ch.wintext') + '</p>' +
      '<div class="btns"><button class="btn" id="mAgain" type="button">' + T('rg.again') + '</button><button class="btn dark small" id="mChal" type="button">' + T('rg.tochal') + '</button></div>');
    card.querySelector('#mAgain').onclick = () => { Sound.play('click'); startOncinha(); };
    card.querySelector('#mChal').onclick = () => { Sound.play('click'); oncinhaLeave(); };
  }
  function oncinhaCardHTML() {
    if (!f1UmaOn() || !templeOpen() || !RESGATE_ONCA) return '';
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
      '<div class="btns"><button class="btn" id="mRetry" type="button">' + T('f1.retry') + '</button><button class="btn dark small" id="mMap" type="button">' + T('menu.back') + '</button></div>');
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
  // com a jogada travada, o resto do tabuleiro escurece 60% e as casas da jogada ficam acesas
  function drawTutorialFocus() {
    if (!tutorialMove || busy) return;
    const [a, b] = tutorialMove, x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]) + 1, h = Math.abs(a[1] - b[1]) + 1;
    const X = ox + x0 * cs, Y = oy + y0 * cs;
    ctx.fillStyle = 'rgba(4,8,6,.6)';
    for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
      if (!LR.inside(state, x, y) || (x >= x0 && x < x0 + w && y >= y0 && y < y0 + h)) continue;
      ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
    }
    ctx.strokeStyle = 'rgba(255,226,140,' + (0.75 + 0.25 * Math.sin(now * 6)) + ')'; ctx.lineWidth = Math.max(2, cs * 0.07);
    ART.roundRect(ctx, X + 1, Y + 1, w * cs - 2, h * cs - 2, cs * 0.2); ctx.stroke();
  }
  // Tutorial enxuto v3: pata dourada guiada SO nas fases 1, 2 e 3
  let firstHand = null, firstHandKey = '';
  function removeFirstHand() {
    if (firstHand) {
      if (firstHand._arrow) firstHand._arrow.remove();
      firstHand.remove();
      firstHand = null;
    }
  }
  function firstHandTick() {
    const allowedLvl = level && Number.isInteger(level.id) && level.id >= 1 && level.id <= 3;
    const want = scene === 'play' && state && allowedLvl && !level.hook && !level.hard && !level.weekly && !level.rescue && !level.puzzle &&
      !busy && !drag && tutorialMove && !modalOpen();
    const key = want ? [cs, ox, oy, tutorialMove].join() : '';
    if (key === firstHandKey) return;
    removeFirstHand();
    firstHandKey = key;
    if (want) firstHand = handAt(tutorialMove);
  }
  function f1Hand(on, mv) {
    if (f1 && f1.hand) { if (f1.hand._arrow) f1.hand._arrow.remove(); f1.hand.remove(); f1.hand = null; }
    if (!on || !f1 || !mv) return;
    f1.hand = handAt(mv);
  }
  function handAt(mv) {
    const h = document.createElement('div'); h.className = 'f1-hand v3-paw'; h.setAttribute('aria-hidden', 'true');
    const cr = canvas.getBoundingClientRect();
    const ax = cr.left + ox + (mv[0][0] + 0.5) * cs, ay = cr.top + oy + (mv[0][1] + 0.5) * cs, bx = cr.left + ox + (mv[1][0] + 0.5) * cs, by = cr.top + oy + (mv[1][1] + 0.5) * cs;
    h.style.cssText = 'left:' + ax + 'px;top:' + ay + 'px;--dx:' + (bx - ax) + 'px;--dy:' + (by - ay) + 'px';
    h.innerHTML = '<img alt="" src="assets/v3/tutorial_pata.png">';
    document.body.appendChild(h);
    const arr = document.createElement('img');
    arr.className = 'v3-tut-arrow'; arr.alt = ''; arr.src = 'assets/v3/tutorial_seta.png'; arr.setAttribute('aria-hidden', 'true');
    const ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    arr.style.left = Math.round((ax + bx) / 2 - 25) + 'px';
    arr.style.top = Math.round((ay + by) / 2 - 16) + 'px';
    arr.style.transform = 'rotate(' + ang.toFixed(1) + 'deg)';
    document.body.appendChild(arr);
    h._arrow = arr;
    return h;
  }
  async function afterMove() {
    const board = state;
    if (LR.isWon(board)) { // espera o que ainda voa até a meta
      await Promise.all(birdFlights.get(board)?.pending || []);
      if (state !== board || scene !== 'play') return;
    }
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
    if (state.battle) {
      await playBattleResponse(board);
      if (state !== board || scene !== 'play') return;
    }
    if (state.battle?.done) {
      await wait(calm() ? 0.12 : 0.45);
      if (state !== board || scene !== 'play') return;
    }
    if (state.battle?.done && !calm() && state.battle.enemies.some(e => mobileEnemy(e) && now - battleEnemyFx.get(e.id)?.deadAt < .75)) await wait(.68);
    if (state !== board || scene !== 'play') return;
    if (state.battle && !state.battle.done && state.battle.enemies.every((e) => e.hp <= 0)) {
      await wait(calm() ? 0.15 : 0.65);
      if (state !== board || scene !== 'play') return;
      const old = state.battle.enemies, round = state.battle.turn;
      if (LR.battleAdvanceField(state)) {
        battleEnemyFx = new Map();
        battleTrans = { old, round, t0: now, dur: calm() ? .01 : .9 };
        Sound.play('announce');
        updateBattleProgress();
        await wait(calm() ? 0.2 : 1.05);
        if (state !== board || scene !== 'play') return;
        renderHUD();
      }
    }
    if (LR.isWon(state)) { runStats.left = state.moves; if (level.cart) { cartVis().casa = state.cartI; renderHUD(); } if (!level.run && !level.rescue) await treasureRush(); showWin(); return; } // nos desafios as jogadas que sobram seguem pra próxima etapa
    if (level.hook && (state.drowned || state.moves <= 0)) { await f1Defeat(); return; } // fase 1 do filhote: água no alto ou sem jogadas
    if (state.celeiro && state.celeiro.perdeu) { await loseSequence(); return; } // mistura demais ou tempo
    if (state.moves <= 0) { await loseSequence(); return; }
    busy = false;
    if (level.hook && f1 && f1.pend) { f1.pend = false; f1Step(); }
  }

  async function treasureRush() {
    const leftBefore = state.moves;
    KAI.seqUntil = now + 1.2;
    await wait(0.25);
    if (leftBefore > 0) {
      const rushArt = paintedWord('rush');
      showPraise(T('rush'), rushArt ? 'art rush' : 'gold-word', rushArt);
      Sound.play('rush');
      // um toque termina a chuva: o motor joga o resto na hora, com o mesmo sorteio e as mesmas contas; só a animação acaba antes
      const t0 = performance.now();
      let skip = false, solta;
      const toque = new Promise((r) => { solta = r; });
      const onTap = (e) => {
        if (!e.isTrusted || !e.isPrimary || e.button !== 0 || e.timeStamp < t0 || (e.target.closest && e.target.closest('button, .modal'))) return;
        skip = true; solta();
      };
      document.addEventListener('pointerdown', onTap, true);
      const aviso = document.createElement('div');
      aviso.className = 'v3-rush-skip'; aviso.textContent = T('v3.tapSkip');
      aviso.style.top = Math.round(oy + cs * state.H + 20) + 'px'; // logo abaixo do tabuleiro, sem cobrir os impulsos
      if (leftBefore >= 3) document.body.appendChild(aviso);
      rushOn = true;
      try {
        await Promise.race([wait(Math.min(0.45, leftBefore * 0.12)), toque]);
        for (const ev of LR.treasureRush(state)) {
          if (ev.type === 'clear') countClear(ev);
          if (skip) continue; // o gerador já aplicou o evento no tabuleiro
          await Promise.race([handle(ev, null), toque]);
        }
        if (skip) { vis = new Map(); held.clear(); heldPiso.clear(); dying = []; } // tabuleiro final, sem peça no meio do caminho
        renderHUD();
        if (!skip) {
          if (leftBefore >= 10) praise(3); else if (leftBefore >= 6) praise(2); else if (leftBefore >= 3) praise(1);
          if (leftBefore >= 3) await Promise.race([wait(0.65), toque]);
        }
      } finally {
        rushOn = false;
        document.removeEventListener('pointerdown', onTap, true);
        aviso.remove();
      }
    }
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
    const a = veil.animate([{ opacity: 0 }, { opacity: .94 }], { duration: from === 2 ? 250 : 130, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => {
      // passo 2: troca a tela. Com View Transitions a tela nova entra com zoom suave + brilho; sem suporte, o escuro só clareia.
      const finish = () => { veil.getAnimations().forEach((x) => x.cancel()); el.style.pointerEvents = 'none'; wiping = false; if (homeVisible() && (homePending() || firstTicketDue())) menuPops(); };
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
          vt.ready.catch(() => {}); // celular lento: o navegador aborta a transição por tempo; a tela nova já entrou, só não anima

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
  function praise(n, linhaBola) {
    if (n <= praiseLevel || $('winV7')) return;
    praiseLevel = n;
    // em português: palavra pintada estilo Solar (Ótimo/Incrível/Lendário); senão, texto
    const art = paintedWord('p' + n);
    showPraise(T('praise.' + n), art ? 'art p' + n : 'gold-word', art, linhaBola);
    Sound.voice('p' + n, I18N.lang);
  }
  function showPraise(text, cls, img, linhaBola) {
    if ($('winV7')) return;
    if (!/^#evento-/.test(location.hash)) document.querySelectorAll('.praise').forEach((p) => p.remove());
    const el = document.createElement('div');
    el.className = 'praise' + (cls ? ' ' + cls : '');
    if (scene === 'play' && level && level.rescue && state) { el.classList.add('rg-over'); el.style.top = Math.round(oy + cs * 3.4) + 'px'; }
    if (img) { el.innerHTML = '<img alt="" src="' + img + '">'; el.setAttribute('aria-label', text); } else el.textContent = text;
    document.body.appendChild(el);
    if (linhaBola != null) {
      // Prefere a clareira abaixo da grade. Sem espaço, usa o lado oposto à fusão.
      const topo = canvas.getBoundingClientRect().top + oy;
      const base = topo + cs * state.H;
      const barra = $('boostBar')?.getBoundingClientRect().top;
      const livre = barra - base >= cs * 2.65;
      el.style.top = Math.round(livre ? base + cs * 1.55 : topo + cs * linhaBola) + 'px';
      // A entrada começa a 160%. Reserve a margem já no primeiro quadro.
      const largura = Math.min(W * 0.59, cs * 6);
      if (img) el.firstElementChild.style.cssText = 'width:' + largura + 'px;max-height:' + cs * 1.2 + 'px;object-fit:contain';
      else {
        el.style.setProperty('letter-spacing', '.03em', 'important');
        el.style.fontSize = cs * .8 + 'px';
        if (el.offsetWidth > largura) el.style.fontSize = cs * .8 * largura / el.offsetWidth + 'px';
      }
    } else if (scene === 'play' && state && !level.rescue && (el.classList.contains('art') || el.classList.contains('gold-word'))) {
      // Posiciona sobre o tabuleiro (abaixo dos 5 vasos e do campo de batalha), nunca cobrindo os 5 vasos
      const boardTop = canvas.getBoundingClientRect().top + oy;
      const targetY = Math.round(boardTop + cs * Math.max(2.2, state.H * 0.42));
      el.style.top = targetY + 'px';
      if (el.classList.contains('art')) {
        const imEl = el.querySelector('img');
        if (imEl) imEl.style.cssText = 'max-height:' + Math.round(cs * 2.1) + 'px;object-fit:contain';
      }
    }
    setTimeout(() => { if (!/^#evento-/.test(location.hash)) el.remove(); }, 1150);
  }
  function ring(x, y, color, r) { parts.push({ type: 'ring', x: cellX(x), y: cellY(y), r: r * cs, color, life: 0, max: 0.45 }); }
  // toda joia destruída estoura com os quadros da cor dela (especiais v4), sem caquinhos em triângulo
  function burst(x, y, p) {
    const nome = p.color != null && window.LREspeciais?.estouroDe(ART.GEMS[p.color].key);
    if (!nome || !LREspeciais.pronto(nome)) return sparks(x, y, 4, '#f5c94f');
    toca(nome, x, y, save.skins?.gem ? { life: 0.034 } : null); // com skin, pula os dois quadros em que a joia comum ainda está inteira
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
  let boardLayer = null, boardLayerX = 0, boardLayerY = 0, playTop = 12;
  // blocos de ruína (folha: ruin1 calendário, ruin2 musgo, ruin3 runa acesa, ruin4 raízes).
  // Escolha dele (15/10): todas as casas com o mesmo bloco, o de musgo (misturado ficou bagunçado)
  const RUIN_KEYS = ['ruin2'];
  const ruinPick = () => 0;
  // ---------- tabuleiro v2 (lavanda + borda fina de pedra em peças, auditoria Design aplicada) ----------
  const TABV2 = {
    casaClara: null, casaEscura: null, faixa: null, canto: null,
    ready: false, started: false,
    load() {
      if (this.started || typeof Image === 'undefined') return;
      this.started = true;
      const items = [
        ['casaClara', 'assets/tabuleiro_v2/casas/casa_clara.png'],
        ['casaEscura', 'assets/tabuleiro_v2/casas/casa_escura.png'],
        ['faixa', 'assets/tabuleiro_v2/borda/faixa_horizontal.png'],
        ['canto', 'assets/tabuleiro_v2/borda/canto_externo.png'],
      ];
      for (const [k, src] of items) {
        const im = new Image();
        im.onload = () => {
          this[k] = im;
          this.ready = !!(this.casaClara && this.casaEscura && this.faixa && this.canto);
          if (state && scene === 'play') buildBoardLayer();
        };
        im.src = src;
      }
    }
  };
  function buildTabuleiroV2Board() {
    TABV2.load();
    if (!TABV2.ready) return buildV7Board();
    const BW = state.W, BH = state.H, cell = cs;
    const band = Math.max(4, Math.round(cell * (level && level.monte ? 0.175 : 0.21)));
    const blurPx = Math.max(2, Math.round(cell * 0.15));
    const dy = Math.round(cell * 0.15);
    const cz = Math.round(band * 1.3);
    const M = Math.ceil(band + dy + blurPx * 2 + cz * 0.4 + 4);
    const cv = document.createElement('canvas');
    cv.width = Math.round((BW * cell + M * 2) * dpr);
    cv.height = Math.round((BH * cell + M * 2) * dpr);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    g.imageSmoothingQuality = 'high';
    const boca = level && level.monte ? level.monte.mouth.length : 0; // Resgate do Balam: em cima dessas colunas a moldura abre para o poço
    const tem = (l, c) => (l === -1 && c >= 0 && c < boca) || (l >= 0 && l < BH && c >= 0 && c < BW && !!state.mask[l][c]);
    const x0 = M, y0 = M;

    // 1) Sombra: cor #0A0814, opacidade 0.65, desce 15% da casa, desfoque 15% da casa, silhueta unica
    g.save();
    if ('filter' in g) {
      g.filter = 'blur(' + blurPx + 'px)';
      g.globalAlpha = 0.65;
      g.fillStyle = '#0A0814';
    } else {
      g.shadowColor = 'rgba(10,8,20,0.65)';
      g.shadowBlur = blurPx * 2;
      g.shadowOffsetY = dy;
      g.fillStyle = '#0A0814';
    }
    g.beginPath();
    for (let l = 0; l < BH; l++) for (let c = 0; c < BW; c++) {
      if (!tem(l, c)) continue;
      g.rect(x0 + c * cell - band, y0 + l * cell - band + (('filter' in g) ? dy : 0), cell + 2 * band, cell + 2 * band);
    }
    g.fill('nonzero');
    g.restore();

    // 2) Fundo solido escuro sob todas as casas + casas lavanda em xadrez (clara se l+c par, escura se impar)
    g.fillStyle = '#2d2842';
    for (let l = 0; l < BH; l++) for (let c = 0; c < BW; c++) {
      if (!tem(l, c)) continue;
      g.fillRect(x0 + c * cell - 1, y0 + l * cell - 1, cell + 2, cell + 2);
    }
    for (let l = 0; l < BH; l++) for (let c = 0; c < BW; c++) {
      if (!tem(l, c)) continue;
      g.drawImage((l + c) % 2 === 0 ? TABV2.casaClara : TABV2.casaEscura, x0 + c * cell, y0 + l * cell, cell, cell);
    }

    // 3) Faixas retas continuas por segmento (sem risco vertical entre casas; pedra fora, friso dourado nas casas)
    const fw = TABV2.faixa.naturalWidth || TABV2.faixa.width;
    const fh = TABV2.faixa.naturalHeight || TABV2.faixa.height;
    const srcPerPx = fh / band;
    let seed = 7 + (level ? (level.id || 0) * 13 : 0);
    const nextOff = () => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * fw); };
    function drawStripSeg(rot, px, py, segPx, sxStart) {
      g.save();
      if (rot === 0) { g.translate(px, py); }
      else if (rot === 180) { g.translate(px, py + band); g.scale(1, -1); }
      else if (rot === -90) { g.translate(px, py + segPx); g.rotate(-Math.PI / 2); }
      else if (rot === 90) { g.translate(px + band, py); g.rotate(Math.PI / 2); }
      let drawn = 0, sx = ((sxStart % fw) + fw) % fw;
      while (drawn < segPx - 0.05) {
        const remainPx = segPx - drawn;
        const availPx = (fw - sx) / srcPerPx;
        const stepPx = Math.min(remainPx, availPx);
        const stepSrc = Math.min(fw - sx, stepPx * srcPerPx);
        if (stepPx > 0.01 && stepSrc > 0.01) {
          g.drawImage(TABV2.faixa, sx, 0, stepSrc, fh, drawn, 0, stepPx + 0.3, band);
        }
        drawn += stepPx;
        sx = 0;
      }
      g.restore();
    }

    // Agrupa segmentos horizontais (topo e baixo) e guarda metadados para mitragem 45° dos cantos internos
    const topSeg = new Map(), botSeg = new Map();
    for (let l = 0; l < BH; l++) {
      // Topo
      let c = 0;
      while (c < BW) {
        if (!tem(l, c) || tem(l - 1, c)) { c++; continue; }
        const c0 = c;
        while (c < BW && tem(l, c) && !tem(l - 1, c)) c++;
        const seg = { rot: 0, px: x0 + c0 * cell, py: y0 + l * cell - band, segPx: (c - c0) * cell, sxStart: nextOff() };
        drawStripSeg(seg.rot, seg.px, seg.py, seg.segPx, seg.sxStart);
        for (let cc = c0; cc < c; cc++) topSeg.set(l + ',' + cc, seg);
      }
      // Baixo
      c = 0;
      while (c < BW) {
        if (!tem(l, c) || tem(l + 1, c)) { c++; continue; }
        const c0 = c;
        while (c < BW && tem(l, c) && !tem(l + 1, c)) c++;
        const seg = { rot: 180, px: x0 + c0 * cell, py: y0 + (l + 1) * cell, segPx: (c - c0) * cell, sxStart: nextOff() };
        drawStripSeg(seg.rot, seg.px, seg.py, seg.segPx, seg.sxStart);
        for (let cc = c0; cc < c; cc++) botSeg.set(l + ',' + cc, seg);
      }
    }
    // Agrupa segmentos verticais (esquerda e direita)
    for (let c = 0; c < BW; c++) {
      // Esquerda
      let l = 0;
      while (l < BH) {
        if (!tem(l, c) || tem(l, c - 1)) { l++; continue; }
        const l0 = l;
        while (l < BH && tem(l, c) && !tem(l, c - 1)) l++;
        drawStripSeg(-90, x0 + c * cell - band, y0 + l0 * cell, (l - l0) * cell, nextOff());
      }
      // Direita
      l = 0;
      while (l < BH) {
        if (!tem(l, c) || tem(l, c + 1)) { l++; continue; }
        const l0 = l;
        while (l < BH && tem(l, c) && !tem(l, c + 1)) l++;
        drawStripSeg(90, x0 + (c + 1) * cell, y0 + l0 * cell, (l - l0) * cell, nextOff());
      }
    }

    // 4) Mitragem 45° nos cantos internos (buracos e degraus concavos):
    // redesenha o triangulo da faixa horizontal por cima da vertical para o friso dourado dobrar limpo em 90°
    function miterH(seg, pts) {
      if (!seg) return;
      g.save();
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      g.lineTo(pts[1][0], pts[1][1]);
      g.lineTo(pts[2][0], pts[2][1]);
      g.closePath();
      g.clip();
      drawStripSeg(seg.rot, seg.px, seg.py, seg.segPx, seg.sxStart);
      g.restore();
    }
    for (let hl = -1; hl <= BH; hl++) for (let hc = -1; hc <= BW; hc++) {
      if (tem(hl, hc)) continue;
      // A: casa abaixo e casa a direita -> topo de (hl+1, hc) cruza esquerda de (hl, hc+1)
      if (tem(hl + 1, hc) && tem(hl, hc + 1)) {
        const vx = x0 + (hc + 1) * cell, vy = y0 + (hl + 1) * cell;
        miterH(topSeg.get((hl + 1) + ',' + hc), [[vx, vy], [vx - band - 0.5, vy + 0.5], [vx - band - 0.5, vy - band]]);
      }
      // B: casa abaixo e casa a esquerda -> topo de (hl+1, hc) cruza direita de (hl, hc-1)
      if (tem(hl + 1, hc) && tem(hl, hc - 1)) {
        const vx = x0 + hc * cell, vy = y0 + (hl + 1) * cell;
        miterH(topSeg.get((hl + 1) + ',' + hc), [[vx, vy], [vx + band + 0.5, vy + 0.5], [vx + band + 0.5, vy - band]]);
      }
      // C: casa acima e casa a direita -> baixo de (hl-1, hc) cruza esquerda de (hl, hc+1)
      if (tem(hl - 1, hc) && tem(hl, hc + 1)) {
        const vx = x0 + (hc + 1) * cell, vy = y0 + hl * cell;
        miterH(botSeg.get((hl - 1) + ',' + hc), [[vx, vy], [vx - band - 0.5, vy - 0.5], [vx - band - 0.5, vy + band]]);
      }
      // D: casa acima e casa a esquerda -> baixo de (hl-1, hc) cruza direita de (hl, hc-1)
      if (tem(hl - 1, hc) && tem(hl, hc - 1)) {
        const vx = x0 + hc * cell, vy = y0 + hl * cell;
        miterH(botSeg.get((hl - 1) + ',' + hc), [[vx, vy], [vx + band + 0.5, vy - 0.5], [vx + band + 0.5, vy + band]]);
      }
    }

    // 5) Cantos externos (convexos): limpos, deslocados meio band para fora cobrindo band x band,
    // espelhados corretamente nos 4 quadrantes (arte base = canto superior esquerdo com chanfro interno limpo)
    const drawnCorners = new Set();
    for (let l = 0; l < BH; l++) for (let c = 0; c < BW; c++) {
      if (!tem(l, c)) continue;
      for (const [dl, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        if (tem(l + dl, c) || tem(l, c + dc)) continue;
        const px = x0 + (dc > 0 ? (c + 1) * cell : c * cell);
        const py = y0 + (dl > 0 ? (l + 1) * cell : l * cell);
        const key = px + ',' + py + ',' + dl + ',' + dc;
        if (drawnCorners.has(key)) continue;
        drawnCorners.add(key);
        const cx = px + dc * (band * 0.5);
        const cy = py + dl * (band * 0.5);
        g.save();
        g.translate(cx, cy);
        g.scale(dc < 0 ? 1 : -1, dl < 0 ? 1 : -1);
        g.drawImage(TABV2.canto, -cz / 2, -cz / 2, cz, cz);
        g.restore();
      }
    }

    boardLayer = cv; boardLayerX = ox - M; boardLayerY = oy - M;
  }
  function buildBoardLayer() {
    const G = window.ART_DATA && ART_DATA.boardGrid;
    if (save.skins.board === 'forest' && FOREST.frame && FOREST.tile) return buildForestBoard();
    if (V7.done && !(level && level.hook && f1UmaOn())) return buildTabuleiroV2Board();
    if (ART.board && G && state.W === 8 && state.H === 8) return buildPaintedBoard(G);
    buildCodeBoard();
  }
  // ---------- tabuleiro v7 (prévia 14/12): casas alternadas + moldura em peças seguindo o formato da fase ----------
  // borda-reta girada conforme o lado, canto-externo nas pontas, canto-interno nos recortes, rebite nas junções.
  function buildV7Board() {
    const BW = state.W, BH = state.H, M = Math.round(cs * 0.5), t = cs * 0.22;
    const cv = document.createElement('canvas');
    cv.width = Math.round((BW * cs + M * 2) * dpr); cv.height = Math.round((BH * cs + M * 2) * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high';
    const cell = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH && !!state.mask[y][x];
    const casaD = v7Node('v7_casaD'), casaL = v7Node('v7_casaL'), borda = v7Node('v7_borda');
    const cext = v7Node('v7_cext'), cint = v7Node('v7_cint'), reb = v7Node('v7_rebite');
    // sombra projetada do conjunto das casas (sem bloco de ruína fora do formato recortado)
    g.save(); g.shadowColor = 'rgba(0,0,0,0.82)'; g.shadowBlur = cs * 0.45; g.shadowOffsetY = cs * 0.14;
    g.fillStyle = '#120d08';
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (cell(x, y)) g.fillRect(M + x * cs - t * 0.6, M + y * cs - t * 0.6, cs + t * 1.2, cs + t * 1.2);
    g.restore();
    // pedido do Moa (18/12): casas azul-bebê translúcidas como nas referências; o cenário aparece de leve por trás.
    // A sombra acima fica só do lado de fora: o miolo é limpo e recebe o vidro azul, com divisão suave entre casas.
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (cell(x, y)) g.clearRect(M + x * cs - 0.5, M + y * cs - 0.5, cs + 1, cs + 1);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (!cell(x, y)) continue;
      const X = M + x * cs, Y = M + y * cs, claro = (x + y) % 2;
      // Chefe/Moa (18/12, 2ª rodada): azul-céu ~#A8C8EC com 55–65% de opacidade, sem camada dupla, para o cenário aparecer
      const v = g.createLinearGradient(0, Y, 0, Y + cs);
      v.addColorStop(0, claro ? 'rgba(178,208,240,0.58)' : 'rgba(168,200,236,0.62)');
      v.addColorStop(1, claro ? 'rgba(168,200,236,0.58)' : 'rgba(158,192,232,0.62)');
      g.fillStyle = v; g.fillRect(X, Y, cs, cs);
      g.strokeStyle = 'rgba(96,132,186,0.45)'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, cs - 1, cs - 1); // fio entre casas
      ART.roundRect(g, X + 1.6, Y + 1.6, cs - 3.2, cs - 3.2, cs * 0.12);
      g.strokeStyle = 'rgba(240,248,255,0.30)'; g.stroke();
    }
    // buraco cercado de casas: o cenário escurecido aparece, bem diferente do vidro azul
    for (let y = 1; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) {
      if (cell(x, y) || !(cell(x - 1, y) && cell(x + 1, y) && cell(x, y - 1) && cell(x, y + 1))) continue;
      g.fillStyle = 'rgba(14,20,34,0.55)'; g.fillRect(M + x * cs, M + y * cs, cs, cs);
    }
    // buraco cercado de casas: pedra apagada em vez de poço preto (o contraste puxava o olho para fora das joias)
    if (casaD) for (let y = 1; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) {
      if (cell(x, y) || !(cell(x - 1, y) && cell(x + 1, y) && cell(x, y - 1) && cell(x, y + 1))) continue;
      g.save(); g.globalAlpha = 0.5; g.drawImage(casaD, M + x * cs, M + y * cs, cs, cs); g.restore();
    }
    // passe 1: bordas retas contínuas ao redor do formato da fase
    const strip = (px, py, rot) => {
      if (!borda) return;
      g.save(); g.translate(px, py); g.rotate(rot);
      g.drawImage(borda, -cs * 0.53, -t / 2, cs * 1.06, t);
      g.restore();
    };
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (!cell(x, y)) continue;
      const T = !cell(x, y - 1), B = !cell(x, y + 1), L = !cell(x - 1, y), R = !cell(x + 1, y);
      const cx = M + x * cs, cy = M + y * cs;
      if (T) strip(cx + cs / 2, cy - t / 2, 0);
      if (B) strip(cx + cs / 2, cy + cs + t / 2, 0);
      if (L) strip(cx - t / 2, cy + cs / 2, Math.PI / 2);
      if (R) strip(cx + cs + t / 2, cy + cs / 2, Math.PI / 2);
    }
    // passe 2: cantos externos e internos alinhados aos eixos das bordas retas
    const csz = t * 2.85;
    const drawExt = (px, py, rot) => {
      if (!cext) return;
      g.save(); g.translate(px, py); g.rotate(rot);
      g.drawImage(cext, -csz * 0.25, -csz * 0.25, csz, csz);
      g.restore();
    };
    const drawInt = (px, py, rot) => {
      if (!cint) return;
      const iw = t * 2.35, ih = iw * (cint.height / cint.width);
      g.save(); g.translate(px, py); g.rotate(rot);
      g.drawImage(cint, -iw * 0.22, -ih * 0.22, iw, ih);
      g.restore();
      if (reb) { const rs = t * 1.1; g.drawImage(reb, px - rs / 2, py - rs / 2, rs, rs); }
    };
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (!cell(x, y)) continue;
      const T = !cell(x, y - 1), B = !cell(x, y + 1), L = !cell(x - 1, y), R = !cell(x + 1, y);
      const cx = M + x * cs, cy = M + y * cs;
      if (T && L) drawExt(cx - t / 2, cy - t / 2, 0);
      if (T && R) drawExt(cx + cs + t / 2, cy - t / 2, Math.PI / 2);
      if (B && R) drawExt(cx + cs + t / 2, cy + cs + t / 2, Math.PI);
      if (B && L) drawExt(cx - t / 2, cy + cs + t / 2, -Math.PI / 2);
      if (!T && !L && !cell(x - 1, y - 1)) drawInt(cx - t / 2, cy - t / 2, Math.PI);
      if (!T && !R && !cell(x + 1, y - 1)) drawInt(cx + cs + t / 2, cy - t / 2, -Math.PI / 2);
      if (!B && !R && !cell(x + 1, y + 1)) drawInt(cx + cs + t / 2, cy + cs + t / 2, 0);
      if (!B && !L && !cell(x - 1, y + 1)) drawInt(cx - t / 2, cy + cs + t / 2, Math.PI / 2);
    }
    // arte ainda não carregada: refaz a camada quando qualquer peça da moldura terminar de decodificar
    if (!casaD || !casaL || !borda || !cext || !cint || !reb) ['v7_casaD', 'v7_casaL', 'v7_borda', 'v7_cext', 'v7_cint', 'v7_rebite'].forEach((k) => {
      const im = nodeImgs[k]; if (im && !im.complete) im.addEventListener('load', () => { if (state && scene === 'play') buildBoardLayer(); }, { once: true });
    });
    boardLayer = cv; boardLayerX = ox - M; boardLayerY = oy - M;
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

  let olharPecas = 0;
  function update(dt) {
    if (scene === 'play' && state && (olharPecas -= dt) <= 0) { // só ficam abertos os quadros das peças que estão no tabuleiro
      olharPecas = 0.5;
      const kinds = [];
      for (const linha of state.grid) for (const p of linha) if (p) { if (p.special) kinds.push(p.special); else if (p.kind === 'keg') kinds.push('barrel'); }
      window.LREspeciais?.precisa(kinds);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      if (p.vx != null) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.type === 'shard') p.vy += cs * 22 * dt;
        if (p.type === 'leaf') { p.vy += cs * 4 * dt; p.vx *= 0.97; }
        if (p.g) p.vy += cs * 22 * dt;
        else if (p.type === 'spark' || p.type === 'dust') { p.vx *= 0.92; p.vy *= 0.92; }
        if (p.rot != null) p.rot += p.vr * dt;
      }
    }
    if (gravel.length) gravelStep(dt);
    for (let i = floats.length - 1; i >= 0; i--) { if (floats[i].hold) continue; floats[i].t += dt; if (floats[i].t > 0.9) floats.splice(i, 1); }
    for (let i = dying.length - 1; i >= 0; i--) { dying[i].t += dt; if (dying[i].t >= dying[i].dur) dying.splice(i, 1); }
    for (let i = glints.length - 1; i >= 0; i--) { glints[i].t += dt; if (glints[i].t > 0.7) glints.splice(i, 1); }
    shake = Math.max(0, shake - dt * 1.6);
    if (comboShakeT > 0) comboShakeT = Math.max(0, comboShakeT - dt);
    if (scene === 'play' && state) {
      glintClock += dt;
      if (glintClock > 0.35 && !calm()) {
        glintClock = 0;
        const x = (Math.random() * state.W) | 0, y = (Math.random() * state.H) | 0;
        const p = LR.inside(state, x, y) && state.grid[y][x];
        if (p && p.kind === 'gem' && !p.special) glints.push({ id: p.id, t: 0 });
      }
      if (!busy && !modalOpen()) {
        idle += dt;
        const limit = paceOn() ? paceWait() : level.id <= 10 || level.monte || level.celeiro ? 5 : 8;
        if (idle > limit && !hint && paceOn() && (activeBooster || drag || document.querySelector('.v3-new-pop'))) idle = 0; // lendo a novidade ou mirando reforço: ainda não é hesitação
        else if (idle > limit && !hint) {
          if (paceOn()) while (pacePensa() === undefined);
          hint = level.hook ? f1BestMove() : level.monte ? LRBalam.dica(state) : level.celeiro ? LRCeleiro.dica(state) : paceOn() ? paceAchou : LR.findMove(state);
          pace.at = now;
        }
        if (level.hook) f1Idle();
        if (idle < 1 || hint || !paceOn()) paceBusca = null; else pacePensa();
      } else paceBusca = null; // o tabuleiro pode mudar: procura de novo
    }
    if (scene === 'play' && level && level.monte) LRBalam.update(dt);
    if (scene === 'play' && level && level.celeiro) LRCeleiro.update(dt);
    firstHandTick();
  }

  // ---------- desenho ----------
  function draw() {
    // O mapa cobre o fundo. O restante do loop e as animacoes visiveis continuam ativos.
    if (scene === 'menu' && window.LRMapa?.isOpen() && !$('screen-menu').hidden) return;
    if (f1 && f1.uma && scene === 'play') return; // o tabuleiro do módulo cobre a tela: nada a desenhar por baixo
    if (window.LRV3 && LRV3.cobre) return; // a vitória v4 cobre a tela inteira: não desenha o tabuleiro por baixo
    if (scene === 'play' && !V7.done) return; // 18/12: sem isto, ao pular a abertura aparecia um tabuleiro com joias antigas e sem HUD antes da espera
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
    const brasa = rapida(emberSprite());
    for (const e of embers) {
      e.y -= e.sp * (dt || 0.016); e.ph += (dt || 0.016);
      if (e.y < -10) { e.y = H + 10; e.x = Math.random() * W; }
      const x = e.x + Math.sin(e.ph * e.sw) * 14;
      const a = (0.35 + 0.35 * Math.sin(e.ph * 3 + e.x)) * Math.min(1, e.y / (H * 0.25));
      ctx.globalAlpha = Math.max(0, a);
      ctx.drawImage(brasa, x - e.r * 4, e.y - e.r * 4, e.r * 8, e.r * 8);
    }
    ctx.restore();
  }

  // ---------- vagoneta: trilho pintado no chão e o carrinho que anda por ele, no lugar de uma joia ----------
  const CART_ART = {
    cart: 'assets/obstaculos/vagoneta/vagoneta.webp',
    fim: 'assets/obstaculos/vagoneta/chegada-dourada.webp',
    inicio: 'assets/obstaculos/vagoneta/trilho-inicio-l.webp',
    h: 'assets/obstaculos/vagoneta/trilho-h.webp',
    v: 'assets/obstaculos/vagoneta/trilho-v.webp',
    'oe-n': 'assets/obstaculos/vagoneta/trilho-curva-oe-n.webp',
    's-oe': 'assets/obstaculos/vagoneta/trilho-curva-s-oe.webp',
    'n-l': 'assets/obstaculos/vagoneta/trilho-curva-n-l.webp',
    'l-s': 'assets/obstaculos/vagoneta/trilho-curva-l-s.webp',
    curva: 'assets/obstaculos/vagoneta/vagoneta-curva.webp', // 3/4 por trás, subindo para a direita
    sobe: 'assets/obstaculos/vagoneta/vagoneta-subida.webp', // por trás
    pepitas: 'assets/obstaculos/vagoneta/pepitas.webp', // 3 formas (linhas), 8 quadros de giro cada
    brilho: 'assets/obstaculos/vagoneta/chegada-brilho.webp',
    raios: 'assets/obstaculos/vagoneta/chegada-raios.webp',
    estrela: 'assets/obstaculos/vagoneta/faisca-estrela.webp',
    ponto: 'assets/obstaculos/vagoneta/faisca-ponto.webp',
    risco: 'assets/obstaculos/vagoneta/faisca-risco.webp',
  };
  const cartArt = (k) => assetImg(CART_ART[k]);
  // a fase espera a arte (no máximo 4 s): sem ela a casa da vagoneta apareceria vazia
  const cartReady = () => Promise.race([
    Promise.all(Object.values(CART_ART).map((src) => {
      if (assetImgs[src] && assetImgs[src].complete && !assetImgs[src].naturalWidth) delete assetImgs[src]; // falhou antes (sem rede): tenta de novo
      assetImg(src); return assetImgs[src].decode().catch(() => {});
    })).then(() => { cartHalo('cart'); cartHalo('curva'); cartHalo('sobe'); }),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  const cartDir = (path, i) => (i < 0 || i >= path.length - 1 ? null : [path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]]);
  const LADO = (d) => (d[0] > 0 ? 'l' : d[0] < 0 ? 'oe' : d[1] > 0 ? 's' : 'n');
  // peça de cada casa: [arte, giro]
  function trackTile(path, i) {
    const ent = cartDir(path, i - 1), sai = cartDir(path, i);
    if (!sai) return ['fim', 0];
    if (!ent) return ['inicio', Math.atan2(sai[1], sai[0])];
    if (!ent[1] && !sai[1]) return ['h', 0]; // reta: vale o eixo em que ela anda
    if (!ent[0] && !sai[0]) return ['v', 0];
    const a = LADO([-ent[0], -ent[1]]), b = LADO(sai);
    return [CART_ART[a + '-' + b] ? a + '-' + b : b + '-' + a, 0];
  }
  // joia em cima do trilho fica um pouco menor, para os dois trilhos aparecerem dos lados; cresce aos poucos ao sair dele
  let trilhoCasas = null;
  function noTrilho(x, y) {
    if (!trilhoCasas || trilhoCasas.path !== level.cart.path) { trilhoCasas = new Set(level.cart.path.map((c) => c[0] + c[1] * 64)); trilhoCasas.path = level.cart.path; }
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, tem = (a, b) => (trilhoCasas.has(a + b * 64) ? 1 : 0);
    const k = !fx && !fy ? tem(x0, y0) : (tem(x0, y0) * (1 - fx) + tem(x0 + 1, y0) * fx) * (1 - fy) + (tem(x0, y0 + 1) * (1 - fx) + tem(x0 + 1, y0 + 1) * fx) * fy;
    return 1 - 0.15 * k;
  }
  let cartTrack = null;
  function drawTrack() {
    const path = level.cart.path, prontas = Object.keys(CART_ART).filter((k) => cartArt(k)).length, k = [cs, dpr, prontas].join();
    if (!cartTrack || cartTrack.path !== path || cartTrack.k !== k) { // pintado uma vez; depois é uma cópia por quadro
      const xs = path.map((c) => c[0]), ys = path.map((c) => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
      const q = Math.max(1, Math.round(cs * dpr)), c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = w * q; c.height = h * q; x.imageSmoothingQuality = 'high';
      path.forEach(([px, py], i) => {
        const [art, giro] = trackTile(path, i), im = cartArt(art);
        if (!im) return;
        x.save(); x.translate((px - x0 + 0.5) * q, (py - y0 + 0.5) * q); x.rotate(giro); x.drawImage(im, -q / 2, -q / 2, q, q); x.restore();
      });
      cartTrack = { path, k, c, x0, y0, w, h };
    }
    const t = cartTrack, fim = path[path.length - 1];
    ctx.drawImage(rapida(t.c), ox + t.x0 * cs, oy + t.y0 * cs, t.w * cs, t.h * cs);
    // a chegada chama de longe: a luz sai por trás da joia que estiver em cima dela
    const r = cs * 0.95, pulso = calm() ? 0.6 : 0.5 + 0.5 * Math.sin(now * 2.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + 0.35 * pulso;
    ctx.drawImage(rapida(brilho('#ffcf5a')), cellX(fim[0]) - r, oy + (fim[1] + 0.5) * cs - r, r * 2, r * 2);
    ctx.restore();
    cartLuz(1);
  }
  // posição e jeito da vagoneta parada em cada casa. sx negativo = virada para a direita (a arte olha para a esquerda)
  function cartPose(path, i) {
    const ent = cartDir(path, i - 1), sai = cartDir(path, i);
    let lado = 0;
    for (let j = i; j < path.length - 1 && !lado && j <= i; j++) lado = -cartDir(path, j)[0];
    for (let j = i - 1; j >= 0 && !lado; j--) lado = -cartDir(path, j)[0];
    for (let j = i + 1; j < path.length - 1 && !lado; j++) lado = -cartDir(path, j)[0];
    lado = lado || 1;
    // subindo, ela tem vista própria (por trás) e, na curva, a de três quartos; descendo, a lateral inclinada
    const de = (d) => (d[0] || d[1] < 0 ? { sx: lado, sy: 1, rot: 0 } : { sx: lado * 0.83, sy: 0.98, rot: -0.21 * lado });
    const sobe = (d) => d && d[1] < 0, vista = sobe(ent || sai) && sobe(sai || ent) ? 'sobe' : sobe(ent) || sobe(sai) ? 'curva' : 'cart';
    const a = de(ent || sai), b = de(sai || ent), curva = ent && sai && ent[0] !== sai[0] && ent[1] !== sai[1] ? 0.07 : 0;
    return {
      x: path[i][0] + curva * (curva && sai[0] - ent[0]), y: path[i][1] + curva * (curva && sai[1] - ent[1]), // na curva, um pouco para dentro
      sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2, rot: (a.rot + b.rot) / 2, vista,
    };
  }
  function cartAt(path, u) {
    const n = path.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(u))), f = Math.max(0, Math.min(1, u - i));
    const P = (j) => cartPose(path, Math.max(0, Math.min(n, j))), A = P(i), B = P(i + 1), Z = P(i - 1), C = P(i + 2);
    const cr = (k) => 0.5 * (2 * A[k] + (B[k] - Z[k]) * f + (2 * Z[k] - 5 * A[k] + 4 * B[k] - C[k]) * f * f + (3 * A[k] - Z[k] - 3 * B[k] + C[k]) * f * f * f);
    const mix = (k, q) => A[k] + (B[k] - A[k]) * q;
    let sx = mix('sx', f);
    const troca = A.vista !== B.vista ? Math.max(0, Math.min(1, (f - 0.25) / 0.5)) : 0; // uma vista entra por cima da outra
    if (A.vista !== 'cart' || B.vista !== 'cart') sx = f < 0.5 ? A.sx : B.sx;
    else if (A.sx * B.sx < 0) { // vira de lado: afina, troca e abre, sem sumir de perfil
      sx = mix('sx', EASE.inout(Math.max(0, Math.min(1, (f - 0.15) / 0.6))));
      if (Math.abs(sx) < 0.3) sx = sx < 0 ? -0.3 : 0.3;
    }
    return { x: cr('x'), y: cr('y'), sx, sy: mix('sy', f), rot: mix('rot', f), f, troca, A, B };
  }
  let cartV = null;
  function cartVis() {
    if (!cartV || cartV.st !== state) {
      const [x, y] = level.cart.path[state.cartI], p = state.grid[y][x];
      cartV = { st: state, id: p && p.kind === 'cart' ? p.id : null, u: state.cartI, casa: state.cartI, fim: -9, vez: 0, anda: false };
    }
    return cartV;
  }
  // quanto falta no topo: segue a vagoneta que se vê, não o motor, que já sabe o fim da jogada antes dela andar
  function cartFalta(g) {
    const c = cartVis();
    if (!busy && !c.anda) c.casa = state.cartI;
    return Math.max(0, g.target - Math.min(g.count, c.casa));
  }
  function cartFaiscas(c, n) {
    const q = cartAt(level.cart.path, c.u), px = ox + (q.x + 0.5) * cs, py = oy + (q.y + 0.86) * cs;
    for (let i = 0; i < n; i++) parts.push({ type: 'spark', x: px + (Math.random() - 0.5) * cs * 0.6, y: py, vx: Math.sign(q.sx) * cs * (0.6 + Math.random() * 1.6), vy: -cs * (0.4 + Math.random() * 1.2), size: cs * (0.03 + Math.random() * 0.03), color: '#ffd36a', life: 0, max: 0.25 + Math.random() * 0.2 });
  }
  async function onCart(ev) {
    const c = cartVis(), leve = calm(), vez = ++c.vez, de = c.u, dur = leve ? 0.16 : 0.36;
    const joia = ev.swap != null ? vis.get(ev.swap) : null;
    Sound.play('cart'); buzz(10);
    c.anda = true;
    const chegou = anim(dur, (e) => { if (c.vez === vez) c.u = de + (ev.i - de) * e; }, 'inout').then(() => { if (c.vez !== vez || state !== c.st) return; c.anda = false; if (!ev.end) { c.casa = ev.i; renderHUD(); } });
    if (!leve) for (let i = 0; i < 3; i++) later(0.06 + i * 0.08, () => { if (state === c.st) cartFaiscas(c, LITE ? 1 : 2); });
    if (joia) { // a joia da frente dá passagem: desvia para o lado, continua à vista e fica na casa que a vagoneta deixou
      const x0 = joia.x, y0 = joia.y, deita = ev.from[1] === ev.to[1], foge = leve ? 0 : 0.42;
      const ax = deita ? 0 : ev.from[0] >= state.W / 2 ? -foge : foge, ay = deita ? -foge : 0;
      await anim(leve ? 0.14 : 0.28, (e, p) => {
        const arco = p >= 1 ? 0 : Math.sin(Math.PI * p);
        joia.x = x0 + (ev.from[0] - x0) * e + ax * arco; joia.y = y0 + (ev.from[1] - y0) * e + ay * arco; joia.s = 1 - (leve ? 0 : 0.1 * arco);
      }, 'inout');
    } else await wait(leve ? 0.14 : 0.28);
    if (!ev.end) return;
    await chegou;
    if (state !== c.st) return; // saiu ou reiniciou no caminho
    const [x, y] = ev.to;
    c.fim = now; c.solta = leve ? [] : cartTesouro(x);
    Sound.play('cartEnd'); buzz([20, 40, 60]);
    const conta = () => { c.casa = ev.i; if (state === c.st && scene === 'play') renderHUD(); }; // o contador e o selo da meta esperam a chegada inteira
    if (leve) { await wait(0.45); conta(); return; }
    later(CART_BATE, () => { if (state !== c.st || scene !== 'play') return; addShake(0.3); Sound.play('chest'); buzz(18); cartFaiscas(c, LITE ? 3 : 6); });
    await wait(0.72);
    await cartAteMeta(c, x, y);
    conta();
  }
  // chegada: a vagoneta salta com peso, bate no chão e pepitas de ouro pulam para fora, quicam e afundam ali mesmo, antes de as joias novas descerem.
  // É só festa: pepita, e não moeda ou gema, para não parecer prêmio; nada voa para o saldo nem para a meta além das faíscas de luz
  const CART_BATE = 0.38, CART_FESTA = 1.95, CART_AFUNDA = 0.14;
  function cartTesouro(fx) {
    const poucas = APP || LITE, n = poucas ? 11 : 18, BW = state.W, l = [];
    // para que lado há chão: os dois, ou só o de dentro quando a chegada fica no canto
    const esq = fx >= 2 ? 1 : 0, dir = fx <= BW - 3 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const r = (k) => (i * k + 0.1) % 1, frente = i % 5 === 4, m = r(0.618), lado = esq && dir ? (i % 2 ? 1 : -1) : dir ? 1 : -1;
      const dx = frente ? lado * (0.05 + 0.4 * m) : lado * (0.72 + (esq && dir ? 1.3 : 2) * m);
      // cada uma com seu tempo e sua altura, para não pousarem juntas nem em fila
      l.push({ k: i % 3, dx, dy: frente ? 0.56 + 0.2 * r(0.414) : 0.02 + 0.62 * r(0.414), alto: 0.8 + 0.85 * r(0.732), t0: CART_BATE - 0.02 + (poucas ? 0.1 : 0.17) * r(0.236), voa: 0.36 + 0.14 * r(0.732), quica: 0.12 + 0.08 * r(0.303), pulo: 0.12 + 0.2 * r(0.303), tam: 0.4 + 0.12 * r(0.555), gira: 8 + (i % 4) * 2, tomba: (r(0.866) - 0.5) * 0.8 });
    }
    return l.sort((a, b) => a.dy - b.dy); // quem cai mais perto fica na frente
  }
  function drawTesouro(c, cx, chao, t) {
    const im = cartArt('pepitas'); if (!im) return;
    for (const o of c.solta) {
      const p = t - o.t0; if (p < 0) continue;
      const q = Math.min(1, p / o.voa), b = Math.max(0, Math.min(1, (p - o.voa) / o.quica)), some = Math.max(0, Math.min(1, (p - o.voa - o.quica) / CART_AFUNDA));
      if (some >= 1) continue;
      const y0 = -0.3;
      const x = cx + o.dx * (0.88 * q + 0.12 * EASE.out(b)) * cs, base = y0 + (o.dy - y0) * q * q, y = chao + (base - o.alto * 4 * q * (1 - q) * 0.62 - (q >= 1 ? o.pulo * 4 * b * (1 - b) : 0) + 0.16 * some * some) * cs;
      const s = cs * o.tam * (0.55 + 0.45 * Math.min(1, q * 3)) * (1 - 0.45 * some), am = q >= 1 && b < 0.3 ? 0.16 * Math.sin((Math.PI * b) / 0.3) : 0;
      if (q > 0.6) { ctx.globalAlpha = 0.34 * (q - 0.6) / 0.4 * (1 - some); ctx.fillStyle = '#1c0f04'; ctx.beginPath(); ctx.ellipse(x, chao + (o.dy + o.tam * 0.42) * cs, s * 0.42, s * 0.13, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.save(); ctx.globalAlpha = 1 - some * some; ctx.translate(x, y); ctx.scale(1 + am, 1 - am);
      // rola no ar, vai perdendo giro e cai com a face mais clara para cima
      const resta = Math.pow(1 - Math.min(1, p / (o.voa + o.quica)), 1.4);
      ctx.rotate(o.tomba + resta * 1.6 * Math.sign(o.dx)); ctx.drawImage(im, (Math.ceil(resta * o.gira) % 8) * 96, o.k * 96, 96, 96, -s / 2, -s / 2, s, s);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // faíscas douradas saem da vagoneta e vão até a meta; quem chama marca a meta quando a última chega.
  // Andam no relógio do jogo e somem na hora se a fase acabar, for reiniciada ou o jogador sair
  function cartAteMeta(c, fx, fy) {
    if (state !== c.st || scene !== 'play') return Promise.resolve();
    const chip = chipEls[state.goals.findIndex((g) => g.type === 'cart')], alvo = chip && chip.querySelector('img');
    if (!alvo) return Promise.resolve();
    const o = origin89(fx, fy), r = alvo.getBoundingClientRect(), x0 = o.x, y0 = o.y - cs * 0.3, dx = r.left + r.width / 2 - x0, dy = r.top + r.height / 2 - y0;
    const n = APP || LITE ? 4 : 8, voos = [];
    for (let i = 0; i < n; i++) {
      const el = new Image(), tipo = i % 3 === 0 ? 'estrela' : i % 3 === 1 ? 'risco' : 'ponto', w = cs * (tipo === 'estrela' ? 0.62 : tipo === 'risco' ? 0.72 : 0.42);
      el.className = 'lr-faisca-meta'; el.alt = ''; el.src = CART_ART[tipo];
      el.style.cssText = 'position:fixed;pointer-events:none;z-index:60;opacity:0;mix-blend-mode:plus-lighter;will-change:transform;width:' + w + 'px;height:' + w + 'px;left:' + (x0 - w / 2) + 'px;top:' + (y0 - w / 2) + 'px';
      document.body.append(el);
      const abre = (i / (n - 1) - 0.5) * 2, mx = dx * 0.25 + abre * cs * 1.7, my = dy * 0.45 - cs * (0.5 + 0.4 * (i % 2));
      let ax = 0, ay = 0, viva = true;
      voos.push(anim(0.5, (e, p) => {
        if (!viva) return;
        if (state !== c.st || scene !== 'play' || !chip.isConnected) { viva = false; el.remove(); return; }
        const u = 1 - e, x = 2 * u * e * mx + e * e * dx, y = 2 * u * e * my + e * e * dy, s = p < 0.25 ? 0.4 + 0.9 * (p / 0.25) : 1.3 - 0.75 * (p - 0.25) / 0.75;
        const rumo = tipo === 'risco' ? Math.atan2(y - ay, x - ax) : p * 4; ax = x; ay = y;
        el.style.opacity = p < 0.12 ? p / 0.12 : 1;
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + rumo.toFixed(2) + 'rad) scale(' + s.toFixed(3) + ')';
        if (p >= 1) { viva = false; el.remove(); chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); if (i % 3 === 0) Sound.play('spark'); }
      }, 'inout', i * 0.03));
    }
    return Promise.all(voos);
  }
  const CART_TAM = 1.13, CART_CY = 0.46; // em casas: tamanho e altura do centro
  // contorno dourado e halo atrás da vagoneta: pintados uma vez por arte, com folga em volta
  const cartHalos = {}, HALO_F = 1.3;
  function cartHalo(k) {
    const im = cartArt(k);
    if (!im) return null;
    if (cartHalos[k]) return cartHalos[k];
    const n = 256, m = Math.round(n * HALO_F), o = (m - n) / 2, novo = () => { const c = document.createElement('canvas'); c.width = c.height = m; return c; };
    const cor = novo(), a = cor.getContext('2d'); a.drawImage(im, o, o, n, n); a.globalCompositeOperation = 'source-in'; a.fillStyle = '#ffd65c'; a.fillRect(0, 0, m, m);
    const c = novo(), x = c.getContext('2d');
    for (const [r, al] of [[15, 0.04], [11, 0.06], [7.5, 0.09]]) { x.globalAlpha = al; for (let i = 0; i < 20; i++) { const g = (i * Math.PI) / 10; x.drawImage(cor, Math.cos(g) * r, Math.sin(g) * r); } }
    x.globalAlpha = 1; for (let i = 0; i < 20; i++) { const g = (i * Math.PI) / 10; x.drawImage(cor, Math.cos(g) * 3.6, Math.sin(g) * 3.6); }
    return (cartHalos[k] = c);
  }
  // rodas na arte de 256 px: centro e raios do miolo, para os aros girarem enquanto ela anda
  const CART_RODAS = { cart: [[46, 196, 16, 20.5], [118.5, 211, 17, 21]], curva: [[218.5, 183.5, 12, 20], [166.7, 209, 13, 22]] }; // por trás as rodas ficam de perfil: não há giro a mostrar
  // uma vista da vagoneta, com o centro da arte na origem
  function cartVista(vista, c, k, a, contorno) {
    const im = cartArt(vista) || cartArt('cart'), halo = cartHalo(vista), hk = k * HALO_F, e = k / 256, gira = c.anda && !calm();
    if (!im || a <= 0.01) return;
    if (contorno) { if (!halo) return; ctx.globalAlpha = a * (calm() ? 0.9 : 0.8 + 0.2 * Math.sin(now * 2.6)); ctx.drawImage(rapida(halo), -hk / 2, -hk / 2, hk, hk); ctx.globalAlpha = 1; return; }
    ctx.globalAlpha = a;
    ctx.drawImage(im, -k / 2, -k / 2, k, k);
    if (gira) for (const [wx, wy, rx, ry] of CART_RODAS[vista] || []) {
      ctx.save(); ctx.translate((wx - 128) * e, (wy - 128) * e);
      ctx.beginPath(); ctx.ellipse(0, 0, rx * e, ry * e, 0, 0, Math.PI * 2); ctx.clip();
      ctx.scale(rx / ry, 1); ctx.rotate((vista === 'curva' ? 1 : -1) * c.u * Math.PI * 2); ctx.scale(ry / rx, 1); // uma volta por casa: ao parar, a roda está como na arte
      ctx.drawImage(im, -wx * e, -wy * e, k, k);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // brilho e raios da chegada nascem atrás dela e nunca passam por cima
  function cartLuz(f) {
    const c = cartVis(), t = now - c.fim, b = cartArt('brilho'), r = cartArt('raios');
    if (!(t >= 0 && t < CART_FESTA)) return;
    const q = cartAt(level.cart.path, c.u), abre = calm() ? 1 : EASE.out(Math.min(1, t / 0.42)), some = f * (t < CART_FESTA - 0.55 ? 1 : (CART_FESTA - t) / 0.55);
    ctx.save(); ctx.translate(ox + (q.x + 0.5) * cs, oy + (q.y + CART_CY) * cs);
    if (b) { const m = cs * 2 * (0.35 + 0.65 * abre); ctx.globalAlpha = some * Math.min(1, t / 0.18); ctx.drawImage(b, -m, -m, m * 2, m * 2); }
    if (r && !calm()) { const m = cs * 2.1 * abre; ctx.globalAlpha = some; ctx.rotate(t * 0.55); ctx.drawImage(r, -m, -m, m * 2, m * 2); }
    ctx.restore();
  }
  // sombra no chão, em casas: [meia largura, meia altura, inclinação]; deita com o trilho na curva e fica funda na subida
  const cartSombra = (P) => (P.vista === 'sobe' ? [0.35, 0.13, 0] : P.vista === 'curva' ? [0.4, 0.115, Math.sign(P.sx) * 0.24] : [0.5 * Math.max(0.6, Math.abs(P.sx)), 0.096, P.rot]);
  function drawCart() {
    const im = cartArt('cart'), path = level.cart.path, c = cartVis();
    if (!im) return;
    if (!busy && !c.anda) c.u = state.cartI; // parada: vale sempre a casa do motor
    const q = cartAt(path, c.u), v = c.id != null && vis.get(c.id), k = cs * CART_TAM * (v ? v.s : 1), lado = Math.sign(q.sx);
    const cx = ox + (q.x + 0.5) * cs, t = now - c.fim, festa = t >= 0 && t < CART_FESTA;
    let cy = oy + (q.y + CART_CY) * cs, rot = q.rot, sx = q.sx, sy = q.sy, alto = 0;
    if (c.anda && !calm()) { // sacode nos dormentes; empina ao arrancar e mergulha ao frear
      cy -= Math.abs(Math.sin(q.f * Math.PI * 3)) * cs * 0.025;
      rot += lado * 0.06 * Math.sin(q.f * Math.PI * 2);
    }
    if (festa) {
      cartLuz(0.24); // reflexo leve nas joias; a luz cheia fica no chão, em drawTrack
      if (!calm()) {
        const pulo = t < CART_BATE ? Math.sin((Math.PI * t) / CART_BATE) * 0.26 : t < 0.6 ? Math.sin((Math.PI * (t - CART_BATE)) / 0.22) * 0.07 : 0;
        cy -= pulo * cs; alto = pulo;
        const bate = (t0) => (t >= t0 && t < t0 + 0.13 ? Math.sin((Math.PI * (t - t0)) / 0.13) : 0), am = bate(CART_BATE) * 0.14 + bate(0.6) * 0.05;
        sx *= 1 + am; sy *= 1 - am; cy += am * 0.49 * cs;
      }
    }
    ctx.save();
    const sa = cartSombra(q.A), sb = cartSombra(q.B), so = sa.map((a, i) => a + (sb[i] - a) * q.troca), f = 1 - alto * 0.9;
    ctx.fillStyle = 'rgba(12,6,0,' + (0.42 * f).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(cx, oy + (q.y + 0.91) * cs, so[0] * f * cs, so[1] * f * cs, so[2], 0, Math.PI * 2); ctx.fill();
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.imageSmoothingQuality = 'high';
    const cada = (P, a, contorno) => { // a arte da curva olha para a direita, a lateral para a esquerda; por trás ela é igual dos dois lados
      ctx.save(); ctx.scale(P.vista === 'cart' ? sx : (P.vista === 'curva' ? -Math.sign(P.sx) : 1) * Math.abs(sx), sy); cartVista(P.vista, c, k, a, contorno); ctx.restore();
    };
    cada(q.A, 1 - q.troca, true); cada(q.B, q.troca, true);
    if (q.troca < 1) cada(q.A, Math.min(1, 2 - 2 * q.troca));
    if (q.troca > 0) cada(q.B, Math.min(1, 2 * q.troca));
    ctx.restore();
    if (festa && c.solta && c.solta.length) drawTesouro(c, cx, oy + (q.y + 0.42) * cs, t);
    const b = now % 4;
    if (!c.anda && !festa && !LITE && !calm() && b < 0.6) flare(cx + (Math.floor(now / 4) % 2 ? -0.16 : 0.14) * cs, cy - cs * 0.28, cs * 0.2 * Math.sin((Math.PI * b) / 0.6), 0.9);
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
    if (level.cart) drawTrack();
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
    if (level.cart) drawCart();
  }
  // passagens secretas: os anéis ficam na casa vazia do corte, entrada em cima e saída embaixo, com a mesma cor nas duas pontas
  const portalPulse=new Map();
  const gates89=[1,2].map(i=>{
    const img=new Image();img.src='assets/mecanicas/portal/peca0'+i+'.png';return img;
  });
  function drawPortals() {
    const now=performance.now();
    (level.portals||[]).forEach(([x,y,u,v],i)=>{
      const age=now-(portalPulse.get(x+','+y)??-1000);
      const active=Math.max(0,1-age/580);
      const wave=REDUCED?.5:.5+.5*Math.sin(now*.004+i*Math.PI);
      const color=i%2?'#ffae29':'#24f6ff';
      for(const out of [false,true]){
        ctx.save();
        ctx.translate(cellX(out?u:x),cellY(out?v:y)+(out?-.76:.76)*cs);
        ctx.scale(cs,cs);
        const im=gates89[i%2];
        ctx.shadowColor=color;ctx.shadowBlur=cs*(.08+.08*wave+.18*active);
        if(im.naturalWidth)ctx.drawImage(im,-.46,-.245,.92,.49);
        ctx.beginPath();ctx.ellipse(0,0,.36+.045*wave,.155,0,0,Math.PI*2);
        ctx.fillStyle='#201734';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=.043+.024*wave;ctx.stroke();
        ctx.shadowBlur=0;
        for(let k=0;k<(active?3:1);k++){
          const a=(out?1:-1)*(.025+k*.13)+(active?(1-active)*.13:0);
          ctx.beginPath();ctx.moveTo(-.11,a-.05);ctx.lineTo(0,a+.025);ctx.lineTo(.11,a-.05);
          ctx.strokeStyle='#261638';ctx.lineWidth=.095;ctx.stroke();
          ctx.strokeStyle=k?color:'#fffbd7';ctx.lineWidth=.052;ctx.stroke();
        }
        ctx.restore();
      }
    });
  }
  // silhueta branca da peça, para o brilho de 0,06 s antes do estouro
  const brancas = new WeakMap();
  function brancaDe(p) {
    let im = null;
    if (p.kind !== 'gem' || p.vine || p.cocoon || p.claw || p.lump) return null;
    if (p.special) im = p.special === 'nova' ? window.LREspeciais?.sprite('nova') : window.LREspeciais?.peca(p.special);
    else im = ART.pieceSprite(p, S, 0);
    if (!im) return null;
    let c = brancas.get(im);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, 128, 128);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 128, 128);
      brancas.set(im, c);
    }
    return c;
  }
  function clareia(p, v, a) {
    const c = a > 0 && brancaDe(p); if (!c) return;
    const w = cs * v.s, x = ox + (v.x + 0.5) * cs, y = oy + (v.y + 0.5) * cs;
    ctx.save(); ctx.globalAlpha = a; if (p.special && window.LREspeciais) LREspeciais.poe(ctx, p.special, c, x, y, w); else ctx.drawImage(c, x - w / 2, y - w / 2, w, w); ctx.restore();
  }
  // peça que já saiu do tabuleiro no motor: espera a hora dela (t < 0) e sai com movimento, nunca com corte
  function drawDying(d) {
    const v = Object.assign({}, d.v), q = Math.max(0, Math.min(1, d.t / d.dur));
    let p = d.p;
    if (d.vira) { // convertida pelo sol: joia até o raio chegar, depois o especial brota
      const u = d.t - d.vira.em;
      if (u < 0) p = d.vira.antes; else if (u < 0.25) v.s *= 0.5 + 0.5 * mola(u / 0.25);
    }
    if (d.t < 0) return drawPiece(p, v, 1);
    if (d.kind === 'sai' && (d.seco || p.color == null || LREspeciais.pronto('estouro_joia'))) return; // o efeito já desenha a joia estourando
    if (d.kind === 'collect') { v.y = d.v.y - q * 0.8; v.s = 1 + q * 0.4; v.a = 1 - q; }
    else if (d.kind === 'drain') { v.y = d.v.y + q * q * 0.7; v.s = 1 - q * 0.5; v.a = 1 - q; }
    else if (calm()) { v.a = 1 - q; }
    else if (d.kind === 'voa') {
      const e = EASE.inout(q);
      v.x += (d.para[0] - v.x) * e; v.y += (d.para[1] - v.y) * e; v.s *= 1 - 0.4 * e;
      drawPiece(p, v, 1); clareia(p, v, 0.75 * q); return;
    } else if (d.kind === 'funde') {
      // O brilho das duas peças também viaja com a bola, sem uma segunda silhueta na origem.
      if (d.fusao) {
        const e = EASE.out(Math.min(1, d.t / DESLIZE_BOLA));
        v.x += (d.fusao[0] - v.x) * e;
        v.y += (d.fusao[1] - v.y) * e;
      }
      v.s *= 1 + 0.25 * q; v.a = 1 - q * q; drawPiece(p, v, 1); clareia(p, v, 1 - q); return;
    }
    else if (d.kind === 'corta' || d.kind === 'some') { v.s *= 1 + 0.1 * q; v.a = 1 - q; }
    else {
      const t = d.t / d.dur * 0.24;
      if (t < 0.06) { v.s *= 1 + 0.15 * t / 0.06; drawPiece(p, v, 1); clareia(p, v, 0.9 * t / 0.06); return; }
      const k = (t - 0.06) / 0.18; v.s *= 1.15 * (1 - k * k);
      drawPiece(p, v, 1); clareia(p, v, 0.9 * Math.max(0, 1 - k / 0.4)); return;
    }
    drawPiece(p, v, 1);
  }
  function drawDoubleSand(){
    for(let y=0;y<state.H;y++)for(let x=0;x<state.W;x++){
      if(!state.mask[y][x]||pisoDe(x,y,'areia',state.sand[y][x])<2)continue;
      ctx.save();ctx.translate(cellX(x),cellY(y));ctx.scale(cs,cs);
      ctx.beginPath();ctx.roundRect(-.445,-.445,.89,.89,.12);
      ctx.strokeStyle='#632b10';ctx.lineWidth=.105;ctx.stroke();
      ctx.strokeStyle='#ffda73';ctx.lineWidth=.048;ctx.stroke();
      ctx.fillStyle='#522609';ctx.beginPath();ctx.roundRect(-.285,.235,.57,.245,.08);ctx.fill();
      ctx.fillStyle='#fff5a4';
      for(const d of [-.17,.055])ctx.fillRect(d,.275,.115,.165);
      ctx.restore();
    }
  }
  const rkPaths = {"arara-chegada-brilho":"assets/rk/01_cabana_arara/arara-chegada-brilho.png","arara-saindo":"assets/rk/01_cabana_arara/arara-saindo.png","arara-voo-1":"assets/rk/01_cabana_arara/arara-voo-1.png","arara-voo-2":"assets/rk/01_cabana_arara/arara-voo-2.png","arara-voo-3":"assets/rk/01_cabana_arara/arara-voo-3.png","cabana-batida":"assets/rk/01_cabana_arara/cabana-batida.png","cabana-fechada":"assets/rk/01_cabana_arara/cabana-fechada.png","cabana-parada":"assets/rk/01_cabana_arara/cabana-parada.png","cabana-poeira":"assets/rk/01_cabana_arara/cabana-poeira.png","icone-missao-arara":"assets/rk/01_cabana_arara/icone-missao-arara.png","esfera-azul":"assets/rk/03_veu/esfera-azul.png","esfera-laranja":"assets/rk/03_veu/esfera-laranja.png","esfera-amarela":"assets/rk/03_veu/esfera-amarela.png","esfera-roxa":"assets/rk/03_veu/esfera-roxa.png","esfera-verde":"assets/rk/03_veu/esfera-verde.png","esfera-vermelha":"assets/rk/03_veu/esfera-vermelha.png","veu-aberto":"assets/rk/03_veu/veu-aberto.png","veu-abrindo":"assets/rk/03_veu/veu-abrindo.png","veu-estilhacos":"assets/rk/03_veu/veu-estilhacos.png","veu-fechado":"assets/rk/03_veu/veu-fechado.png","piso-areia-folhas":"assets/rk/04_piso/piso-areia-folhas.png","piso-areia-poeira":"assets/rk/04_piso/piso-areia-poeira.png","piso-quartzo-cacos":"assets/rk/04_piso/piso-quartzo-cacos.png","piso-quartzo-rachado":"assets/rk/04_piso/piso-quartzo-rachado.png","piso-quartzo":"assets/rk/04_piso/piso-quartzo.png","braseiro-apagado":"assets/rk/pe/braseiro-apagado.webp","braseiro-aceso-1":"assets/rk/pe/braseiro-aceso-1.webp","braseiro-aceso-2":"assets/rk/pe/braseiro-aceso-2.webp","braseiro-aceso-3":"assets/rk/pe/braseiro-aceso-3.webp","braseiro-aceso-4":"assets/rk/pe/braseiro-aceso-4.webp","braseiro-fumaca":"assets/rk/pe/braseiro-fumaca.webp","braseiro-aceso":"assets/rk/pe/braseiro-aceso-1.webp"}, rkImages = {};
  for (const k of ['1', '4', 'coluna', 'cabeca', 'pedacos']) rkPaths['pilar-pe-' + k] = 'assets/rk/pe/pilar-pe-' + k + '.webp';
  // pilar em pé: a base não sai do lugar; racha + treme 0,12 s, pedaço quebra/cai e o resto assenta com quique
  function rkPilarQuebra(r) {
    rkEffect(r, 'pilar-pe-pedacos', null, 1.3);
    lascas(r.x, r.y, r.p);
    if (calm()) return;
    const o = origin89(r.x, r.y);
    // poeira da fratura subindo e abrindo
    for (let i = 0; i < 7; i++) {
      const d = document.createElement('div');
      const ang = (i / 7) * Math.PI * 2 + (i % 2) * 0.35;
      const sz = cs * (0.28 + (i % 3) * 0.12);
      const dx = Math.cos(ang) * cs * (0.35 + (i % 3) * 0.18);
      const dy = Math.sin(ang) * cs * 0.25 - cs * 0.18;
      d.style.cssText = 'position:fixed;pointer-events:none;z-index:59;border-radius:50%;background:radial-gradient(circle,rgba(232,221,196,.85) 0%,rgba(168,154,128,.45) 55%,rgba(120,108,88,0) 100%);width:' + sz + 'px;height:' + sz + 'px;left:' + (o.x - sz / 2) + 'px;top:' + (o.y - sz / 2) + 'px';
      document.body.append(d);
      d.animate([
        { transform: 'translate(0,0) scale(.4)', opacity: 0.9 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.45)', opacity: 0 }
      ], { duration: 420 + (i % 3) * 60, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.catch(() => {}).finally(() => d.remove());
    }
    // 3 pedaços de pedra quebrando e caindo com gravidade e rotação
    const dirs = [-1, 1, -0.4];
    dirs.forEach((dir, i) => {
      const el = document.createElement('div');
      const w = cs * (0.34 - i * 0.04), h = cs * (0.26 - i * 0.03);
      el.style.cssText = 'position:fixed;pointer-events:none;z-index:61;border-radius:3px;background:linear-gradient(135deg,#c9be9f 0%,#9e9176 55%,#6b614e 100%);box-shadow:inset 0 1px 0 rgba(255,248,225,.45),0 2px 5px rgba(0,0,0,.45);width:' + w + 'px;height:' + h + 'px;left:' + (o.x - w / 2 + dir * cs * 0.14) + 'px;top:' + (o.y - h / 2) + 'px';
      document.body.append(el);
      const vx = dir * cs * (0.55 + i * 0.18), vyUp = -cs * (0.28 + (i % 2) * 0.16), vyDown = cs * (1.15 + i * 0.22);
      el.animate([
        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: 'translate(' + (vx * 0.45) + 'px,' + vyUp + 'px) rotate(' + (dir * 55) + 'deg) scale(1.04)', opacity: 1, offset: 0.32 },
        { transform: 'translate(' + vx + 'px,' + vyDown + 'px) rotate(' + (dir * 165) + 'deg) scale(.65)', opacity: 0 }
      ], { duration: 480 + i * 50, easing: 'cubic-bezier(.3,0,.7,1)' }).finished.catch(() => {}).finally(() => el.remove());
    });
  }
  function rkPilar(p, a) {
    if (p.hv == null) { p.hv = p.de = p.alvo = p.len; p.t0 = -9; }
    if (p.alvo !== p.len) { p.de = p.hv; p.alvo = p.len; p.t0 = now; }
    const dt = now - p.t0;
    const q = calm() ? 1 : Math.max(0, Math.min(1, (dt - 0.12) / 0.3));
    const cai = q < 0.72 ? (q / 0.72) ** 2 : 1 - 0.08 * Math.sin((q - 0.72) / 0.28 * Math.PI);
    p.hv = p.de + (p.alvo - p.de) * cai;
    if (!calm() && dt >= 0 && dt < 0.14) ctx.translate(Math.sin(dt * 130) * cs * 0.045, 0);
    const C = 144, topo = a + cs - p.hv * cs, corte = 66 / C, sy = (4 - p.hv + corte) * C;
    const col = rkImages['pilar-pe-coluna'] || (rkImages['pilar-pe-coluna'] = Object.assign(new Image(), { src: rkPaths['pilar-pe-coluna'] }));
    if (col.naturalWidth && p.hv > corte) ctx.drawImage(col, 0, sy, C, 4 * C - sy, a, topo + corte * cs, cs, (p.hv - corte) * cs);
    rkDraw('pilar-pe-cabeca', a, topo);
    // rachadura de fratura visível no momento da pancada antes de assentar
    if (!calm() && dt >= 0 && dt < 0.22) {
      const alpha = dt < 0.12 ? 0.95 : Math.max(0, 1 - (dt - 0.12) / 0.1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#2d2419';
      ctx.lineWidth = Math.max(2, cs * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const cy = topo + cs * 0.52;
      ctx.moveTo(a + cs * 0.18, cy - cs * 0.14);
      ctx.lineTo(a + cs * 0.44, cy + cs * 0.04);
      ctx.lineTo(a + cs * 0.62, cy - cs * 0.06);
      ctx.lineTo(a + cs * 0.84, cy + cs * 0.12);
      ctx.moveTo(a + cs * 0.44, cy + cs * 0.04);
      ctx.lineTo(a + cs * 0.36, cy + cs * 0.24);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,214,.75)';
      ctx.lineWidth = Math.max(1, cs * 0.018);
      ctx.stroke();
      ctx.restore();
    }
  }
  // braseiro apaga: fumaça sobe do vaso, que continua no lugar
  function rkApaga(r) {
    const im = new Image(), o = origin89(r.x, r.y);
    im.src = rkPaths['braseiro-fumaca'];
    im.style.cssText = 'position:fixed;pointer-events:none;z-index:60;width:' + cs + 'px;height:' + cs * 1.3 + 'px;left:' + (o.x - cs / 2) + 'px;top:' + (o.y - cs * 0.8) + 'px';
    document.body.append(im);
    return im.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0, transform: 'translateY(-8%)' }], { duration: calm() ? 200 : 620 }).finished.catch(() => {}).finally(() => im.remove());
  }
  function rkEffect(r, name, target, size = 1) {
    const im = new Image(), o = origin89(r.x, r.y), b = target?.getBoundingClientRect();
    im.src = rkPaths[name];
    im.style.cssText = 'position:fixed;pointer-events:none;z-index:60;object-fit:contain;width:' + cs + 'px;height:' + cs + 'px;left:' + (o.x - cs / 2) + 'px;top:' + (o.y - cs / 2) + 'px';
    im.style.scale = String(size); document.body.append(im);
    const dest = b ? 'translate(' + (b.left + b.width / 2 - o.x) + 'px,' + (b.top + b.height / 2 - o.y) + 'px) scale(.35)' : 'scale(1.7) rotate(18deg)';
    return im.animate([{ transform: 'scale(.6)' }, { transform: 'translateY(-20%)' }, { transform: dest, opacity: b ? 1 : 0 }], { duration: calm() ? 120 : b ? 650 : 340 }).finished.catch(() => {}).finally(() => im.remove());
  }
  // Véu Místico e esferas entram junto: carregados só no 1º desenho, deixavam as 4 casas do véu vazias na abertura da fase
  for (const name of ['cabana-parada','cabana-batida','cabana-fechada','cabana-poeira','veu-fechado','veu-aberto','veu-abrindo','veu-estilhacos','esfera-vermelha','esfera-verde','esfera-azul','esfera-amarela','esfera-roxa']) {
    const im = rkImages[name] = new Image();
    im.src = rkPaths[name];
  }
  function rkDraw(name, x, y, w = cs, h = cs) {
    let im = rkImages[name];
    if (!im) { im = rkImages[name] = new Image(); im.src = rkPaths[name]; }
    if (im.naturalWidth) ctx.drawImage(im, x, y, w, h);
  }
  // moldura vermelha das fases difíceis: o desfoque é caro e só a transparência muda de um quadro para o outro.
  // Sombra e traço são pintados uma vez, separados, e o quadro só copia os dois com a transparência da vez.
  let brilhoNv = null;
  function brilhoNivel(strong, band, BW, BH) {
    const k = [strong, band, ox, oy, cs, dpr, BW, BH, state.mask.map((l) => l.map((c) => (c ? 1 : 0)).join('')).join('/')].join();
    if (brilhoNv && brilhoNv.k === k) return brilhoNv;
    const M = band + 2 + 4 + 40, X0 = Math.floor((ox - M) * dpr), Y0 = Math.floor((oy - M) * dpr);
    const w = Math.ceil((cs * BW + M * 2) * dpr) + 2, h = Math.ceil((cs * BH + M * 2) * dpr) + 2;
    const pinta = (so) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      const longe = so === 'sombra' ? w + 200 : 0; // sombra sozinha: o traço fica fora da tela, só a sombra cai dentro
      g.setTransform(dpr, 0, 0, dpr, -X0 - longe, -Y0);
      g.lineWidth = strong ? 4 : 2.5;
      g.strokeStyle = strong ? 'rgb(235,62,38)' : 'rgb(220,96,46)';
      if (longe) { g.shadowOffsetX = longe; g.shadowColor = strong ? 'rgba(255,55,30,0.85)' : 'rgba(220,90,40,0.55)'; g.shadowBlur = strong ? 18 : 10; }
  let fullRect = true;
  for (let y = 0; y < BH && fullRect; y++) for (let x = 0; x < BW; x++) if (!state.mask[y][x]) { fullRect = false; break; }
  if (fullRect) {
    ART.roundRect(g, ox - band - 2, oy - band - 2, cs * BW + (band + 2) * 2, cs * BH + (band + 2) * 2, 12);
    g.stroke();
  } else {
    const has = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH && !!state.mask[y][x];
    g.beginPath();
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      if (!has(x, y)) continue;
      const X = ox + x * cs, Y = oy + y * cs;
      if (!has(x, y - 1)) { g.moveTo(X - (has(x - 1, y) ? 0 : band), Y - band); g.lineTo(X + cs + (has(x + 1, y) ? 0 : band), Y - band); }
      if (!has(x, y + 1)) { g.moveTo(X - (has(x - 1, y) ? 0 : band), Y + cs + band); g.lineTo(X + cs + (has(x + 1, y) ? 0 : band), Y + cs + band); }
      if (!has(x - 1, y)) { g.moveTo(X - band, Y - (has(x, y - 1) ? 0 : band)); g.lineTo(X - band, Y + cs + (has(x, y + 1) ? 0 : band)); }
      if (!has(x + 1, y)) { g.moveTo(X + cs + band, Y - (has(x, y - 1) ? 0 : band)); g.lineTo(X + cs + band, Y + cs + (has(x, y + 1) ? 0 : band)); }
    }
    g.stroke();
  }
      return c;
    };
    return (brilhoNv = { k, x: X0 / dpr, y: Y0 / dpr, w: w / dpr, h: h / dpr, sombra: pinta('sombra'), traco: pinta('traco') });
  }
  let hintDe = null, hintCasas = null, hintMarca = 0;
  // No Resgate leve, agrupa apenas trechos contiguos de joias comuns.
  // A tela fica presa a partida e cada casa e validada pelo sprite atual.
  const joiasMonte = new WeakMap();
  function folhaMonte() {
    const px = cs * dpr;
    let f = joiasMonte.get(state);
    if (!f || f.px !== px) {
      const tela = document.createElement('canvas');
      tela.width = px * state.W; tela.height = px * state.H;
      f = { tela, px, g: tela.getContext('2d'), sprites: [] };
      joiasMonte.set(state, f);
    }
    return f;
  }
  function drawBoard() {
    if (state.battle) drawBattleField();
    const sh = calm() ? 0 : shake * cs * 0.22;
    const cSh = !calm() && comboShakeT > 0 && comboShakeDur > 0 ? comboShakePx * (comboShakeT / comboShakeDur) : 0;
    const sx = cSh ? cSh * Math.cos(now * 95) : sh ? (Math.random() - 0.5) * sh : 0;
    const sy = cSh ? cSh * Math.sin(now * 115) : sh ? (Math.random() - 0.5) * sh : 0;
    ctx.save();
    if (!level.celeiro) ctx.translate(sx, sy); // o Celeiro tem o próprio tremor
    const BW = state.W, BH = state.H;
    // tabuleiro de pedra com filete de ouro (pré-desenhado em fitBoard); entrada v3 desce 20px com mola
    let boardDropY = 0;
    if (!calm() && boardEnterT >= 0 && now - boardEnterT < 0.55) {
      const q = Math.max(0, Math.min(1, (now - boardEnterT - 0.15) / 0.25));
      if (state.battle) ctx.translate(W * (1 - EASE.out(unit((now - boardEnterT) / .42))), 0);
      else boardDropY = -20 * (1 - EASE.back(q));
    }
    if (level.monte) { boardDropY = 0; LRBalam.fundo(ctx); }
    if (level.celeiro) { boardDropY = 0; LRCeleiro.fundo(ctx); }
    if (boardLayer && !level.celeiro) ctx.drawImage(boardLayer, boardLayerX, boardLayerY + boardDropY, boardLayer.width / dpr, boardLayer.height / dpr);
    // v1 item 1: moldura com brilho vermelho suave em hard e mais forte em superhard; easy sem brilho
    if (level && (level.diff === 'hard' || level.diff === 'superhard')) {
      const strong = level.diff === 'superhard';
      const pulse = calm() ? 0.7 : 0.6 + 0.4 * Math.sin(now * (strong ? 3.2 : 2));
      const band = Math.max(4, Math.round(cs * 0.21));
      const bn = brilhoNivel(strong, band, BW, BH);
      ctx.globalAlpha = strong ? 0.48 + 0.34 * pulse : 0.28 + 0.2 * pulse;
      ctx.drawImage(rapida(bn.sombra), bn.x, bn.y, bn.w, bn.h);
      ctx.drawImage(rapida(bn.traco), bn.x, bn.y, bn.w, bn.h);
      ctx.globalAlpha = 1;
    }
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      let q = pisoDe(x, y, 'rk', state.floorRK?.[y][x]);
      const areia = state.mask[y][x] ? pisoDe(x, y, 'areia', state.sand[y][x]) : 0;
      if (q && level.layout[y][x] === 'Q') q++;
      if (q) rkDraw(['', 'piso-quartzo-rachado', 'piso-quartzo', 'piso-areia-folhas'][q], ox + x * cs, oy + y * cs);
      if (areia > 0) { ctx.globalAlpha = ART.board ? 0.82 : 1; ctx.drawImage(ART.sandSprite(areia, S), ox + x * cs, oy + y * cs, cs, cs); ctx.globalAlpha = 1; }
    }
    drawMechanics(BW, BH);
    if (level.monte) LRBalam.pedras(ctx);
    if (level.celeiro) { LRCeleiro.pedras(ctx); LRCeleiro.espreme(ctx); }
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
      const selIm = V7.done && nodeImgObj('v7_selecao');
      if (selIm) ctx.drawImage(selIm, ox + selected[0] * cs, oy + selected[1] * cs, cs, cs);
      else {
        ctx.save();
        ctx.shadowColor = 'rgba(255,220,120,0.9)'; ctx.shadowBlur = cs * 0.3;
        ctx.strokeStyle = 'rgba(255,230,150,0.95)'; ctx.lineWidth = Math.max(2, cs * 0.05);
        ART.roundRect(ctx, ox + selected[0] * cs + 2, oy + selected[1] * cs + 2, cs - 4, cs - 4, cs * 0.14); ctx.stroke();
        ctx.restore();
      }
    }
    // brilho da dica (prévia v7 + v3): pulsa as 3+ joias da jogada sugerida
    const hintCells = (() => {
      if (!hint) { hintDe = null; return []; }
      let marca = 0; // mesma dica e mesmo tabuleiro = mesmas casas: não copia o estado a cada quadro
      for (const lin of state.grid) for (const p of lin) marca = (marca * 31 + (p ? p.id * 13 + (p.color == null ? 7 : p.color) + (p.special || p.vine || p.cocoon || p.claw || p.lump ? 97 : 0) : 1)) | 0;
      if (hintDe === hint && hintCasas && hintMarca === marca) return hintCasas;
      hintDe = hint; hintMarca = marca; hintCasas = null;
      const set = new Map();
      for (const [hx, hy] of hint) set.set(hx + ',' + hy, [hx, hy]);
      try {
        const c = LR.cloneState(state), a = hint[0], b = hint[1];
        const pa = c.grid[a[1]]?.[a[0]], pb = c.grid[b[1]]?.[b[0]];
        if (pa && pb) {
          c.grid[a[1]][a[0]] = pb; c.grid[b[1]][b[0]] = pa;
          for (const g of LR.findGroups(c)) for (const [gx, gy] of g.cells) set.set(gx + ',' + gy, [gx, gy]);
        }
      } catch (_) {}
      return (hintCasas = [...set.values()]);
    })();
    const hintPh = pacePulse;
    const hintGlow = V7.done && hintCells.length && (!level.rescue || level.monte || level.celeiro) && ART.fx('v7_dicabrilho');
    if (hintGlow) {
      const ph = hintPh();
      for (const [hx, hy] of hintCells) {
        if (!state.mask[hy] || !state.mask[hy][hx]) continue;
        const par = !paceOn() || hint.some((h) => h[0] === hx && h[1] === hy); // o par a trocar brilha cheio; as outras, metade
        const sz = cs * (paceOn() ? 1.32 : 1.12 + 0.2 * ph); // menor que isso, a luz some atrás da joia
        const piso = !paceOn() ? 0.4 : par ? 0.6 : 0.8; // nas fases 1-10 a dica continua acesa na pausa entre os pulsos (par 0,6; as outras 0,4)
        ctx.save(); ctx.globalAlpha = (piso + (1 - piso) * ph) * (par ? 1 : 0.5);
        ctx.drawImage(hintGlow, ox + (hx + 0.5) * cs - sz / 2, oy + (hy + 0.5) * cs - sz / 2, sz, sz);
        ctx.restore();
      }
    }
    // peças (cortadas no topo pra as novas entrarem por cima)
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 6, oy - 3, cs * BW + 12, cs * BH + 10); ctx.clip();
    const glintMap = new Map(glints.map((g) => [g.id, g.t]));
    const folha = level.monte && LITE && ART.hasAI && !sx && !sy && !held.size && Number.isInteger(dpr) ? folhaMonte() : null;
    let inicio = -1;
    const hintKeySet = hintCells.length ? new Set(hintCells.map(([hx, hy]) => hx + ',' + hy)) : null;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const p = state.grid[y][x];
      if (folha) {
        const v = p && V(p, x, y);
        const comum = p && p.kind === 'gem' && !p.special && !p.armed && !p.vine && !p.claw && !p.lump &&
          !p.cocoon && !p.skull && !p.bomb && !p.rk && v.x === x && v.y === y && v.s === 1 && v.a === 1 &&
          v.sq === 0 && (v.sx == null || v.sx === 1) && (v.sy == null || v.sy === 1) &&
          !glintMap.has(p.id) && !hintKeySet?.has(x + ',' + y) && !(selected && selected[0] === x && selected[1] === y);
        const { px, sprites, g, tela } = folha;
        if (comum) {
          const k = y * BW + x, spr = ART.pieceSprite(p, S, 0);
          if (sprites[k] !== spr) {
            g.clearRect(x * px, y * px, px, px);
            g.drawImage(rapida(spr), x * px, y * px, px, px);
            sprites[k] = spr;
          }
          if (inicio < 0) inicio = x;
        }
        // Fecha antes da proxima animacao para preservar as sobreposicoes.
        if (inicio >= 0 && (!comum || x === BW - 1)) {
          const n = x - inicio + (comum ? 1 : 0);
          ctx.drawImage(tela, inicio * px, y * px, n * px, px, ox + inicio * cs, oy + y * cs, n * cs, cs);
          inicio = -1;
        }
        if (comum) continue;
      }
      if (!p) continue;
      let v = V(p, x, y);
      let extra = 1;
      if (hintKeySet && hintKeySet.has(x + ',' + y)) {
        const k = paceLean(), i = hint.findIndex((h) => h[0] === x && h[1] === y);
        if (!calm()) extra = 1 + (i < 0 && paceOn() ? 0.04 : 0.08) * pacePulse();
        if (k && i >= 0) v = Object.assign({}, v, { x: v.x + (hint[1 - i][0] - x) * k, y: v.y + (hint[1 - i][1] - y) * k });
      }
      if (selected && selected[0] === x && selected[1] === y) extra = 1.08;
      drawPiece(p, v, extra, glintMap.get(p.id));
    }
    ctx.restore();
    drawDoubleSand();
    drawPortals();
    drawOverPieces(BW, BH);
    if (calm() && hintCells.length && (!level.rescue || level.monte || level.celeiro)) drawHintStill();
    for (const d of dying) if (!d.sobreCruz) drawDying(d);
    if (state.bosses && state.bosses.length) drawBosses();
    drawHammerFx();
    drawParts();
    for (const d of dying) if (d.sobreCruz) drawDying(d);
    if (level.hook) { drawTutorialFocus(); drawGravel(); }
    else if (lessonKind) drawTutorialFocus();
    if (loseDim > 0.01) {
      ctx.fillStyle = 'rgba(0,0,0,' + loseDim + ')';
      ctx.fillRect(ox - 6, oy - 6, cs * BW + 12, cs * BH + 12);
    }
    ctx.restore();
    // Pre-selecao de booster ativo: escurece 30% fora da area possivel e ilumina casa/linha/coluna sob o dedo
    if (activeBooster && boostHover && scene === 'play' && state) {
      ctx.save();
      const hc = boostHover;
      const inArea = (x, y) => activeBooster === 'hammer' ? (x === hc[0] && y === hc[1])
        : activeBooster === 'lanca' ? (y === hc[1])
        : activeBooster === 'raiz' ? (x === hc[0])
        : true;
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
        if (!state.mask[y][x]) continue;
        if (!inArea(x, y)) {
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
        } else {
          ctx.fillStyle = 'rgba(255,232,140,0.18)';
          ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
        }
      }
      ctx.strokeStyle = '#ffd978'; ctx.lineWidth = 2.5;
      if (activeBooster === 'hammer') ctx.strokeRect(ox + hc[0] * cs + 2, oy + hc[1] * cs + 2, cs - 4, cs - 4);
      else if (activeBooster === 'lanca') ctx.strokeRect(ox + 2, oy + hc[1] * cs + 2, cs * BW - 4, cs - 4);
      else if (activeBooster === 'raiz') ctx.strokeRect(ox + hc[0] * cs + 2, oy + 2, cs - 4, cs * BH - 4);
      else ctx.strokeRect(ox + 2, oy + 2, cs * BW - 4, cs * BH - 4);
      ctx.restore();
    }
    if (level.celeiro) { LRCeleiro.meio(ctx); ctx.save(); LRCeleiro.espreme(ctx); }
    drawV2Fx();
    drawBattleSparks();
    drawVases();
    drawFloats();
    if (level.celeiro) ctx.restore();
    if (level.monte) LRBalam.frente(ctx);
    if (level.celeiro) LRCeleiro.frente(ctx);
  }

  const VEIL_COLORS = ['vermelha', 'verde', 'azul', 'amarela', 'roxa'];
  // centro de cada buraco pintado na moldura do véu, em casas a partir do canto de cima à esquerda do bloco 2x2
  const VEIL_HOLE = [[0.69, 0.812], [1.29, 0.812], [0.6866, 1.40], [1.289, 1.40]];
  function drawPiece(p, v, extra, glintT) {
    if (held.size) { // o acerto ainda não chegou nesta peça: desenha como ela estava
      const l = held.get(p.id);
      if (l) { while (l.length && now >= l[0].ate) l.shift(); if (l.length) p = l[0].p; else held.delete(p.id); }
    }
    if (p.kind === 'statue') return; // o ídolo inteiro (2x2) é desenhado em drawBoss
    if (p.kind === 'cart') return; // desenhada por cima das joias em drawCart
    const s = v.s * (extra || 1) * (level.cart ? noTrilho(v.x, v.y) : 1);
    if (s <= 0.01 || v.a <= 0.01) return;
    const cx = ox + (v.x + 0.5) * cs, cy = oy + (v.y + 0.5 + (v.sy != null ? (1 - v.sy) * 0.42 * s : 0)) * cs; // achata apoiada no chão da casa
    const sx0 = v.sx != null ? v.sx : (1 + v.sq), sy0 = v.sy != null ? v.sy : (1 - v.sq);
    const w = cs * s * sx0 * (level.celeiro ? 0.818 : 1), h = cs * s * sy0 * (level.celeiro ? 0.92 : 1); // Celeiro: joia redonda em casa baixa
    ctx.globalAlpha = v.a;
    // joia que a onça transformou em pedra: pedra pintada com a marca verde da garra
    // joia engolida pela jiboia: bolo de escamas com a joia brilhando dentro
    // Musgo Vivo (16/10): o bloco de musgo pintado das ruínas, com um brilho verde que pulsa (está vivo, cresce)
    if (p.kind === 'pebble') {
      if (level.monte || level.celeiro) { ctx.globalAlpha = 1; return; } // o monte inteiro é desenhado pelo módulo
      const im = pedraCasa(p.id);
      if (im) ctx.drawImage(im, cx - w * 0.56, cy - h * 0.56, w * 1.12, h * 1.12);
      else { ctx.fillStyle = '#5d6a62'; ART.roundRect(ctx, cx - w * 0.44, cy - h * 0.44, w * 0.88, h * 0.88, cs * 0.2); ctx.fill(); }
      ctx.globalAlpha = 1; return;
    }
    if (p.kind === 'keg') {
      const im = window._lrKegImg || (window._lrKegImg = Object.assign(new Image(), { src: 'assets/obstaculos/barril.png' }));
      if (im && im.complete && im.naturalWidth > 0) { const kw = w * 0.9, kh = h * 0.9; ctx.drawImage(im, cx - kw * 0.5, cy - kh * 0.5, kw, kh); }
      else { const fallback = nodeImgObj('keg'); if (fallback) ctx.drawImage(fallback, cx - w * 0.5, cy - h * 0.5, w, h); }
      ctx.globalAlpha = 1; return;
    }
    if (p.kind === 'gate') {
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
      const gg = ART.GEMS[p.color], pulse = calm() ? 0.5 : 0.5 + 0.5 * Math.sin(now * 2.1 + p.id * 1.7);
      const r = cs * s * (0.6 + 0.1 * pulse);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.55 + 0.45 * pulse) * v.a;
      ctx.drawImage(rapida(auraSprite(p.color)), cx - r, cy - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = v.a;
    }
    // bola de luz e Sol Ardente: halo, contorno e reflexo próprios, preenchendo a casa
    const fxSp = window.LREspeciais, livre = p.kind === 'gem' && p.special && !p.vine && !p.claw && !p.lump && !p.cocoon && !p.skull;
    const v7Sp = !livre ? null : p.special === 'nova' ? fxSp?.sprite('nova') : null;
    if (v7Sp) {
      const sw = w, sh = h;
      const rc = realceEsp(p.special, v7Sp);
      const hs = cs * s * 0.96; // halo atrás: raio 48% da casa, não passa para a vizinha
      ctx.drawImage(rapida(haloEsp()), cx - hs / 2, cy - hs / 2 + (cs * v.sq) / 2, hs, hs);
      if (!calm()) fxSp?.idle(ctx, p.special, cx, cy, cs * s, now);
      // reflexo a cada 3,5 s (cada peça defasada pelo id), 0,5 s cruzando; fora no modo leve e no movimento reduzido
      const tr = (now + (p.id % 7) * 0.5) % 3.5, sh0 = rc && !LITE && !calm() && tr < 0.5 ? rc.shine[Math.min(9, Math.floor(tr / 0.05))] : null;
      const pic = rc ? rapida(rc.base) : v7Sp;
      const dx = cx - sw * 0.5, dy = cy - sh * 0.5 + (cs * v.sq) / 2;
      ctx.drawImage(pic, dx, dy, sw, sh);
      if (sh0) ctx.drawImage(sh0, dx, dy, sw, sh);
    }
    if (v7Sp) { ctx.globalAlpha = 1; return; }
    if (p.armed) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.6);
      g.addColorStop(0, 'rgba(255,90,40,' + (0.5 + 0.3 * Math.sin(now * 20)) + ')'); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs * 0.6, cy - cs * 0.6, cs * 1.2, cs * 1.2);
    }
    // cintilar: cada joia alterna entre os quadros 3D no seu próprio ritmo (vai e volta)
    let fr = 0;
    const NF = !ART.hasAI && window.GEM3D && GEM3D.ready ? GEM3D.FRAMES : 1;
    if (NF > 1 && p.kind === 'gem' && !p.special) { const k = Math.floor(now * 5 + (p.id * 2.37) % 14) % (NF * 2 - 2); fr = k < NF ? k : NF * 2 - 2 - k; }
    if (p.rk) {
      ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = v.a;
      const a = -cs / 2;
      if (p.rk === 'h') {
        const dt = Math.max(0, (p.shakeUntil || 0) - now);
        const closed = state.goals.some(g => g.type === 'bird' && (birdFlights.get(state)?.arrived || 0) >= g.target);
        if (dt && !REDUCED) ctx.rotate(Math.sin(dt * 45) * dt * .55);
        rkDraw(closed ? 'cabana-fechada' : dt ? 'cabana-batida' : 'cabana-parada', a, a);
      }
      if (p.rk === 'P') rkPilar(p, a);
      if (p.rk === 'f') {
        // mesma caixa nos dois estados: 1 casa de largura, 1,3 de altura (a chama sobe na casa de cima)
        rkDraw(p.hp === 2 ? 'braseiro-apagado' : 'braseiro-aceso-' + (calm() ? 1 : 1 + Math.floor(now * 10) % 4), a, a - cs * 0.3, cs, cs * 1.3);
      }
      if (p.rk === 'V') {
        const gx = Math.round(v.x), gy = Math.round(v.y);
        if (s !== 1) ctx.scale(s, s);
        if (gx === p.ax && gy === p.ay) rkDraw(p.orb === -1 || !rkImages['veu-aberto'].naturalWidth ? 'veu-fechado' : 'veu-aberto', a, a, 2 * cs, 2 * cs);
        if (p.orb >= 0) { // a esfera fica no centro do buraco pintado na moldura, não no centro da casa
          const [hx, hy] = VEIL_HOLE[(gy - p.ay) * 2 + gx - p.ax], d = 0.59 * cs;
          rkDraw('esfera-' + VEIL_COLORS[p.orb], a + (p.ax - gx + hx) * cs - d / 2, a + (p.ay - gy + hy) * cs - d / 2, d, d);
        }
      }
      ctx.restore(); ctx.globalAlpha = 1; return;
    }
    const nova4 = p.kind === 'gem' && p.special && fxSp?.peca(p.special); // foguete, bomba e escaravelho: arte v4 (100 px pintados para uma casa de 78)
    const spr = nova4 || ART.pieceSprite(p, S, fr);
    // joia parada e nítida; a cada ~7 s uma faixa de luz atravessa as facetas (cada joia no seu momento)
    const sweepU = ((now + p.id * 1.37) % 7) / 0.9;
    if (p.kind === 'gem' && !p.special && ART.hasAI && !REDUCED && !LITE && sweepU < 1) {
      const im = sweepFrame(spr, Math.min(SWEEP_N - 1, Math.floor(sweepU * SWEEP_N)));
      ctx.save();
      ctx.translate(cx, cy + (cs * v.sq) / 2);
      ctx.drawImage(rapida(im), -w / 2, -h / 2, w, h);
      ctx.restore()
    } else if (nova4 && p.special === 'barrel' && !LITE && !calm() && fxSp.pronto('bomba') && fxSp.quadro(ctx, 'bomba_repouso', Math.floor((now + p.id * 0.37) * 30) % 36, cx, cy + (cs * v.sq) / 2, cs, { escalaX: s * sx0, escalaY: s * sy0 })) { // dinamite parada: pavio aceso
    } else if (nova4) {
      fxSp.poe(ctx, p.special, rapida(nova4), cx, cy + (cs * v.sq) / 2, w, h);
    } else {
      ctx.drawImage(rapida(spr), cx - w / 2, cy - h / 2 + (cs * v.sq) / 2, w, h);
    }
    // Ídolo Amaldiçoado (16/10): aura vermelha que pulsa mais rápido quanto menos falta, e a contagem em dígitos Solar
    if (p.bomb) {
      const urgent = p.bomb <= 3, sp = urgent ? 9 : 3.5, pulse = 0.5 + 0.5 * Math.sin(now * sp + p.id);
      const tick = bombTick[p.id] != null ? Math.max(0, 1 - (now - bombTick[p.id]) / 0.4) : 0;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.7 * s);
      g.addColorStop(0, 'rgba(255,40,60,' + ((urgent ? 0.45 : 0.25) + 0.25 * pulse + 0.4 * tick) * v.a + ')'); g.addColorStop(1, 'rgba(160,0,60,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs, cy - cs, cs * 2, cs * 2); ctx.restore();
      // 18/12 (Chefe): o ídolo tem cara própria (máscara dourada de olhos vermelhos) no meio da joia, pequena o bastante para a cor da joia seguir legível
      const idol = assetImg('assets/pecas/idol.png');
      if (idol) {
        const iw = cs * s * (0.56 + 0.06 * tick + (urgent ? 0.03 * pulse : 0));
        ctx.save(); ctx.globalAlpha = v.a; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = cs * 0.08;
        ctx.drawImage(idol, cx - iw / 2, cy - cs * s * 0.08 - iw / 2, iw, iw); ctx.restore();
      }
      const ds = String(p.bomb).split('').map((d) => nodeImgObj('n' + d)).filter(Boolean);
      if (ds.length) {
        const dh = cs * s * ((idol ? 0.36 : 0.5) + 0.15 * tick), dw = ds.map((im) => dh * im.naturalWidth / im.naturalHeight * 0.8);
        const dy = idol ? cy + cs * s * 0.27 : cy; // com o ídolo, a contagem fica no queixo, sem tapar o rosto
        let x0 = cx - dw.reduce((a, b) => a + b, 0) / 2;
        ctx.save(); ctx.globalAlpha = v.a; ctx.shadowColor = urgent ? 'rgba(255,40,40,0.95)' : 'rgba(0,0,0,0.9)'; ctx.shadowBlur = cs * 0.15;
        ds.forEach((im, i) => { ctx.drawImage(im, x0, dy - dh / 2, dw[i], dh); x0 += dw[i]; });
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
    } else if (p.vine && window.LRTrava?.modo && LRTrava.desenha(ctx, cx, cy, cs * s, S, v.a)) { // trava nova já desenhada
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
    if (glintT != null) {
      const k = Math.sin((Math.PI * glintT) / 0.7), h = (p.id * 37) % 10;
      flare(cx + cs * (-0.2 + h * 0.035), cy - cs * (0.12 + (h % 4) * 0.04), cs * 0.27 * k, k * v.a);
    }
    ctx.globalAlpha = 1;
  }

  // aura (uma por cor) e faixa de reflexo pré-desenhadas: o quadro só copia imagem, sem recriar gradiente
  // Copiar de uma <canvas> obriga o navegador a tirar uma "foto" dela a cada quadro; de um ImageBitmap, não.
  // Só para telas pintadas uma vez e nunca mais alteradas. Enquanto o bitmap não fica pronto, usa a própria tela.
  const rapidas = new WeakMap();
  function rapida(c) {
    if (!c || !c.getContext || typeof createImageBitmap !== 'function') return c;
    const b = rapidas.get(c);
    if (b) return b;
    if (b === undefined) { rapidas.set(c, null); createImageBitmap(c).then((x) => rapidas.set(c, x), () => {}); }
    return c;
  }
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
  // Especial parado (pedido do Crítico, 18/12): mesma arte, mas lida de longe como as joias. Pintado uma vez por peça
  // numa casa de 160 px: recorte do vazio do PNG, maior lado em 94% da casa,
  // contorno escuro e brilho extra (o Sol só ganha o contorno). Os quadros do reflexo também ficam prontos.
  const REALCE = { idol: 1, nova: 1.08 };
  const realceCache = {};
  function realceEsp(sp, im) {
    const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height;
    if (!nw || !nh || (im.complete === false)) return null;
    const k = sp + ':' + nw;
    if (realceCache[k]) return realceCache[k];
    const C = 160, c = document.createElement('canvas'); c.width = c.height = C;
    const x = c.getContext('2d');
    let bx = 0, by = 0, bw = nw, bh = nh;
    try { // caixa do que é pintado (alfa > 24)
      const t = document.createElement('canvas'); t.width = nw; t.height = nh; const tx = t.getContext('2d'); tx.drawImage(im, 0, 0);
      const d = tx.getImageData(0, 0, nw, nh).data; let x0 = nw, y0 = nh, x1 = -1, y1 = -1;
      for (let yy = 0; yy < nh; yy++) for (let xx = 0; xx < nw; xx++) if (d[(yy * nw + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      if (x1 > x0 && y1 > y0) { bx = x0; by = y0; bw = x1 - x0 + 1; bh = y1 - y0 + 1; }
    } catch (e) {}
    const big = C * 0.94, f = big / Math.max(bw, bh);
    const dw = bw * f, dh = bh * f;
    const px = (C - dw) / 2, py = (C - dh) / 2;
    // silhueta escura em volta (~1,5 px na tela): 8 cópias deslocadas, tingidas
    const sil = document.createElement('canvas'); sil.width = sil.height = C; const sx = sil.getContext('2d');
    sx.drawImage(im, bx, by, bw, bh, px, py, dw, dh); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = 'rgba(24,12,4,0.92)'; sx.fillRect(0, 0, C, C);
    const o = 3;
    for (let a = 0; a < 8; a++) x.drawImage(sil, Math.round(Math.cos(a * Math.PI / 4) * o), Math.round(Math.sin(a * Math.PI / 4) * o));
    const br = REALCE[sp] || 1;
    if (br !== 1 && 'filter' in x) x.filter = 'brightness(' + br + ')';
    x.drawImage(im, bx, by, bw, bh, px, py, dw, dh); x.filter = 'none';
    // reflexo: 10 quadros de uma faixa clara cruzando a peça, só onde há pintura
    const shine = [];
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('canvas'); s.width = s.height = C; const q = s.getContext('2d');
      q.drawImage(im, bx, by, bw, bh, px, py, dw, dh); q.globalCompositeOperation = 'source-in';
      const cxs = -C * 0.4 + (i / 9) * C * 1.8, g = q.createLinearGradient(cxs - C * 0.22, 0, cxs + C * 0.22, C * 0.5);
      g.addColorStop(0, 'rgba(255,250,230,0)'); g.addColorStop(0.5, 'rgba(255,250,230,0.55)'); g.addColorStop(1, 'rgba(255,250,230,0)');
      q.fillStyle = g; q.fillRect(0, 0, C, C); shine.push(s);
    }
    return (realceCache[k] = { base: c, shine });
  }
  let haloEspC = null;
  function haloEsp() { // creme/dourado, alfa 0,46 no centro, some na borda (raio = 48% da casa quando desenhado em 0,96 cs)
    if (haloEspC) return haloEspC;
    const c = haloEspC = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,248,226,0.5)'); g.addColorStop(0.62, 'rgba(255,236,180,0.46)'); g.addColorStop(0.86, 'rgba(250,214,130,0.26)'); g.addColorStop(1, 'rgba(240,190,100,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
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

  // brilho redondo pintado uma vez por cor (antes era um degradê novo por faísca, por quadro)
  const brilhos = new Map();
  function brilho(cor) {
    let c = brilhos.get(cor);
    if (!c) {
      if (brilhos.size > 80) brilhos.clear();
      c = document.createElement('canvas'); c.width = c.height = 48;
      const g = c.getContext('2d'), r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      r.addColorStop(0, '#fff'); r.addColorStop(0.35, cor); r.addColorStop(1, /,[89]\d%,1\)$/.test(cor) ? cor.replace(/1\)$/, '0)') : 'rgba(0,0,0,0)'); // cor clara (pérola): some na própria cor, sem borda cinza
      g.fillStyle = r; g.beginPath(); g.arc(24, 24, 24, 0, Math.PI * 2); g.fill();
      brilhos.set(cor, c);
    }
    return c;
  }
  function drawParts() {
    window.LREspeciais?.aquecer(ctx);
    for (const p of parts) {
      const q = p.life / p.max;
      if (window.LREspeciais?.novos[p.type]) {
        if (p.life >= 0 && !p.cima && !p.camada) LREspeciais.draw(ctx,p,cellX(p.x),cellY(p.y),cs);
      } else if (p.type === 'shard') {
        ctx.save(); ctx.globalAlpha = 1 - q; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.8, p.size * 0.6); ctx.lineTo(-p.size * 0.8, p.size * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.type === 'racha') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.semente); ctx.lineCap = 'round';
        const k = Math.min(1, q / 0.25);
        for (const [cor, w, a] of [['#2a2018', 0.075, 0.8], ['#fff1cf', 0.03, 0.9]]) {
          ctx.globalAlpha = a * (1 - q); ctx.strokeStyle = cor; ctx.lineWidth = cs * w; ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const b = i * 1.57 + (i % 2) * 0.4;
            ctx.moveTo(0, 0); ctx.lineTo(Math.cos(b) * cs * 0.18 * k, Math.sin(b) * cs * 0.18 * k);
            ctx.lineTo(Math.cos(b + 0.35) * cs * 0.29 * k, Math.sin(b + 0.35) * cs * 0.29 * k); ctx.lineTo(Math.cos(b + 0.05) * cs * 0.42 * k, Math.sin(b + 0.05) * cs * 0.42 * k);
          }
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.type === 'trava') { LRTrava.parte(ctx, p, cs, S);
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
        ctx.globalAlpha = 1 - q; if (p.g) ctx.globalCompositeOperation = 'source-over'; // na casa clara, somar luz viraria só branco
        ctx.drawImage(brilho(p.color), p.x - r * 2.2, p.y - r * 2.2, r * 4.4, r * 4.4); if (p.g) ctx.globalCompositeOperation = 'lighter';
      } else if (p.type === 'clarao1') { // clarão curto na casa
        let px = p.x, py = p.y;
        if (p.toX != null && p.slideDur > 0) { const sq = Math.max(0, Math.min(1, p.life / p.slideDur)), se = 1 - (1 - sq) * (1 - sq); px += (p.toX - px) * se; py += (p.toY - py) * se; }
        const w = cs * (1.1 + 1.3 * EASE.out(q)); ctx.globalAlpha = 1 - q; ctx.drawImage(brilho('#ffe9b0'), px - w / 2, py - w / 2, w, w);
      } else if (p.type === 'clarao') { // a tela clareia 15% (sol)
        if (p.life >= 0) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.15 * Math.sin(Math.PI * Math.sqrt(q)); ctx.fillStyle = '#fff'; ctx.fillRect(-20, -20, innerWidth + 40, innerHeight + 40); ctx.restore(); }
      } else if (p.type === 'ring') {
        ctx.globalAlpha = 1 - q; ctx.strokeStyle = p.color; ctx.lineWidth = cs * 0.22 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * EASE.out(q), 0, Math.PI * 2); ctx.stroke();
      } else if (p.type === 'flash') {
        ctx.globalAlpha = 0.5 * (1 - q); ctx.fillStyle = '#fff4cc';
        ctx.fillRect(ox - cs, oy - cs, cs * (state.W + 2), cs * (state.H + 2));
      }
    }
    ctx.restore();
    // camadas ordenadas da Bola de Luz v5 (1: joias marcadas, 2: bola, 3: raios, 4: estrelas ponta, 5: bolha e estouros)
    for (let cm = 1; cm <= 5; cm++) for (const p of parts) if (p.camada === cm && p.life >= 0) LREspeciais.draw(ctx, p, cellX(p.x), cellY(p.y), cs);
    // foguetinhos e escaravelhos passam por cima dos estouros
    for (const p of parts) if (p.cima && p.life >= 0) LREspeciais.draw(ctx, p, cellX(p.x), cellY(p.y), cs);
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
  const MAKE_ART = { idol: PECA('bola_luz'), nova: 'assets/ui-lr/especiais-fx/nova.png' };
  const goalIcon = (g, size, L) => (g.type === 'battle' && (isFort(L || level) ? fortArt('fortaleza') : 'assets/v2/boss31/hud/icone-golem.webp')) ||
    (g.type === 'boss' && ART.nodeImg(BOSS_SPR[bossKindOf(L || level)].idle)) ||
    (g.type === 'score' && (ART.nodeImg('v7_vestrela') || ART.nodeImg('vstar'))) ||
    rkPaths[({ pillar: 'pilar-pe-1', orb: 'esfera-verde', quartz: 'piso-quartzo', fire: 'braseiro-aceso', bird: 'icone-missao-arara' })[g.type]] ||
    (g.type === 'cup' && 'assets/impacto/calice.svg') || (g.type === 'cart' && CART_ART.cart) ||
    (g.f1 && F1_BASE + 'icone-filhote.webp') || (g.type === 'moss' && ART.nodeImg('ruin2')) || (g.type === 'make' && g.special === 'nova' && 'assets/ui-lr/especiais-fx/nova.png') || (g.type === 'make' && window.LREspeciais?.iconeDe(g.special)) || (g.type === 'make' && MAKE_ART[g.special]) || ART.icon(goalIconKey(g), size);
  const goalIconKey = (g) => (g.type === 'score' ? 'star' : g.type === 'collect' ? 'gem' + g.color : g.type === 'sand' ? 'sand' : g.type === 'rock' ? 'rock' : g.type === 'vine' ? 'vine' : g.type === 'ritual' ? 'gem' + g.order[0] : g.type === 'plate' ? 'sand' : g.type === 'light' ? 'idol' : 'chest');
  // cru = o que falta no motor; sem ele, soma o que ainda está voando até o topo (item 18)
  function goalLeft(g, cru) {
    const voando = cru ? 0 : birdFlights.get(state)?.emVoo[state.goals.indexOf(g)] || 0;
    if (voando) return goalLeft(g, true) + voando;
    if (g.type === 'battle') return LR.battleRemaining(state);
    if (g.type === 'orb') return Math.max(0, g.target - (birdFlights.get(state)?.orbs || 0));
    if (g.type === 'bird') return Math.max(0, g.target - (birdFlights.get(state)?.arrived || 0));
    if (g.f1) return f1Left(); // fase 1: quanto falta da coluna, em %
    if (g.type === 'score') return Math.max(0, g.target - state.score);
    if (g.type === 'sand') return LR.sandLeft(state);
    if (g.type === 'moss') return LR.countKind(state, 'moss'); // o musgo cresce: falta o que tem no tabuleiro
    if (g.type === 'light') return LR.darkLeft(state);
    if (g.type === 'cart' && !cru && level?.cart) return cartFalta(g);
    return Math.max(0, g.target - g.count);
  }
  let chipEls = [], lastLeft = [];
  // topo v7 (prévia 14/12): liga as imagens pintadas do pacote (moldura do Kai, medalhão, painel, pílulas, selo, pausa)
  function paintV7HUD() {
    if (!V7.done || !ART.nodeImg('v7_moldura')) return;
    document.documentElement.classList.add('lr-v7');
    const hud = $('hud');
    const vars = { '--kai-frame': 'v7_moldura', '--moves-medal': 'v7_medalha', '--goals-panel': 'v7_painel', '--pill': 'v7_pilula', '--check': 'v7_check', '--pause-btn': 'v7_pausa' };
    for (const v in vars) hud.style.setProperty(v, 'url(' + (ART.nodeImg(vars[v]) || '') + ')');
    const rosto = ART.nodeImg('v7_rosto1');
    if (rosto) $('kaiImg').src = rosto;
    if (window.LROncaHud) LROncaHud.montar($('kaiBox'));
  }
  function buildGoalChips() {
    const box = $('goals');
    box.innerHTML = '';
    box.classList.toggle('many', state.goals.length >= 4);
    if (!birdFlights.has(state)) birdFlights.set(state, { arrived: 0, orbs: 0, pending: new Set(), raw: [], emVoo: [] });
    chipEls = state.goals.map((g) => {
      const el = document.createElement('div');
      el.className = 'chip';
      // prévia v7: ícone do objetivo + pílula com o que falta; quando completa, o selo de check entra no lugar
      el.innerHTML = '<img alt="" src="' + goalIcon(g, 64) + '"><span class="pill"><b></b></span><i class="ok" aria-hidden="true"></i>';
      box.appendChild(el);
      return el;
    });
    birdFlights.get(state).raw = state.goals.map((g) => goalLeft(g, true));
    lastLeft = state.goals.map(() => null);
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

  // menos movimento: contorno dourado parado no par e, no reforço, a seta do app fixa entre as duas joias
  function drawHintStill() {
    const [a, b] = hint;
    ctx.save();
    for (const [x, y] of a[0] === b[0] && a[1] === b[1] ? [a] : [a, b]) for (const [w, c] of [[0.13, 'rgba(58,30,6,0.9)'], [0.075, '#ffd75e']]) {
      ctx.lineWidth = Math.max(c[0] === '#' ? 3 : 5, cs * w); ctx.strokeStyle = c;
      ART.roundRect(ctx, ox + x * cs + cs * 0.05, oy + y * cs + cs * 0.05, cs * 0.9, cs * 0.9, cs * 0.16); ctx.stroke();
    }
    const im = paceMore() && assetImg('assets/v3/tutorial_seta.png');
    if (im) {
      const w = cs, h = w * im.naturalHeight / im.naturalWidth;
      ctx.translate(ox + (a[0] + b[0] + 1) / 2 * cs, oy + (a[1] + b[1] + 1) / 2 * cs); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      ctx.shadowColor = 'rgba(40,18,0,0.95)'; ctx.shadowBlur = cs * 0.12; // separa a seta das joias amarelas
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }
  function nodeImgObj(key) {
    let im = nodeImgs[key];
    if (!im) { const src = ART.nodeImg(key); if (!src) return null; im = nodeImgs[key] = new Image(); im.src = src; }
    return im.complete && im.naturalWidth ? im : null;
  }
  const digitImg = (d) => nodeImgObj('s' + d);
  // imagem avulsa de assets/ (carrega na primeira chamada; null até ficar pronta)
  const assetImgs = {};
  function assetImg(src) {
    let im = assetImgs[src];
    if (!im) { im = assetImgs[src] = new Image(); im.src = src; }
    return im.complete && im.naturalWidth ? im : null;
  }
  // placar v2 pintado: barra com 3 encaixes fixos e números em dígitos Solar
  const paintedBar = () => !!(ART.uiImages().bar && ART.uiImages().barfill && ART.nodeImg('vstar'));
  const SOCK = [12.1, 51.6, 87.7]; // centro dos encaixes na arte da barra (% da largura)
  const digitsHTML = (n) => String(n).split('').map((d) => {
    if (!/^[0-9]$/.test(d)) return '';
    const src = ART.nodeImg('s' + d) || ART.nodeImg('n' + d);
    return src ? '<img alt="" src="' + src + '">' : d;
  }).join('');
  // "Você tem N moedas" (16/10 ele achou texto solto): moeda pintada + dígitos Solar
  const fxURLs = {};
  const fxURL = (k) => { if (fxURLs[k]) return fxURLs[k]; const o = ART.fx(k); if (!o) return ''; return (fxURLs[k] = o.toDataURL ? o.toDataURL('image/png') : o.src); };
  const walletHTML = () => (ART.nodeImg('s0')
    ? '<span class="wallet-row"><img class="coin" alt="" src="' + COIN_IMG + '"><span class="digits" aria-label="' + homeShown('coins') + '">' + digitsHTML(homeShown('coins')) + '</span></span>'
    : T('wallet', { n: fmtNum(homeShown('coins')) }));
  const lastShown = {};
  function setNum(id, n) {
    if (lastShown[id] === n) return;
    lastShown[id] = n;
    const el = $(id);
    if (ART.nodeImg('n0')) { el.innerHTML = digitsHTML(n); el.setAttribute('aria-label', String(n)); el.classList.add('digits'); }
    else el.textContent = n;
  }
  function updateBattleProgress() {
    let el = $('battleProgress');
    if (!state?.battle || state.battle.fields.length === 1) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'battleProgress'; el.setAttribute('role','img');
      $('hud').appendChild(el);
    }
    const b = state.battle;
    el.setAttribute('aria-label', T('battle.field', { a: b.fieldIdx + 1, b: b.fields.length }));
    el.innerHTML = b.fields.map((_,i) => '<i class="' + (i <= b.fieldIdx ? 'lit' : '') + '"></i>').join('');
  }
  function renderHUD() {
    if (!state) return;
    if (level && level.rescue) { if (level.monte) LRBalam.paint(); else if (level.celeiro) LRCeleiro.paint(); else paintRescue(); updateHammerBtn(); return; }
    const mv = $('moves');
    if (state.battle) {
      mv.classList.remove('digits');
      mv.textContent = String(state.moves);
      mv.setAttribute('aria-label', mv.textContent);
    } else setNum('moves', state.moves);
    mv.classList.toggle('low', state.moves <= 5 && state.moves > 0 && !LR.isWon(state));
    updateHammerBtn();
    updateHudDiffSeal();
    state.goals.forEach((g, i) => {
      const left = goalLeft(g), el = chipEls[i], hud = birdFlights.get(state);
      if (!el) return;
      if (hud) hud.raw[i] = goalLeft(g, true);
      const done = (g.f1 || g.type === 'bird' || g.type === 'orb' || g.type === 'cart') ? left === 0 : LR.goalDone(state, g) && !hud?.emVoo[i];
      el.classList.toggle('done', done);
      if (g.type === 'ritual') { const im = el.querySelector('img'), k = 'gem' + g.order[state.ritualI % g.order.length]; if (im && im.dataset.k !== k) { im.dataset.k = k; im.src = ART.icon(k, 80); } } // a cor pedida agora
      // meta de pontos mostra quanto FALTA (desce a cada jogada), como as outras metas
      el.querySelector('b').textContent = done ? '✓' : fmtNum(left) + (g.f1 ? '%' : '');
      if (lastLeft[i] != null && left !== lastLeft[i]) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      lastLeft[i] = left;
    });
  }

  // ---------- rosto do Kai no topo (prévia v7, 14/12) ----------
  // Parado pisca a cada 3-5 s; feliz ~1 s quando nasce especial ou sai combo; preocupado nas últimas 3 jogadas;
  // ao vencer: 05 a 08 (~0,15 s cada) com a moldura dando um pulinho, antes da tela de parabéns.
  const KAI = { blinkAt: 2, blinkUntil: 0, happyUntil: 0, seqUntil: 0, img: '' };
  function kaiHappy(dur) { KAI.happyUntil = Math.max(KAI.happyUntil, now + (dur || 1)); }
  function updateHudDiffSeal() {
    let el = document.getElementById('hudDiffSeal');
    const show = scene === 'play' && level && level.diff && !level.battle && !$('hud').hidden;
    if (!show) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'hudDiffSeal'; document.body.appendChild(el); }
    el.className = 'hud-diff-seal ' + level.diff;
    el.innerHTML = '<img alt="" src="' + diffSealSrc(level.diff) + '"><span>' + T('diff.' + level.diff) + '</span>';
    const isBattle = !!(level && level.battle && state && state.battle);
    const hasVases = !!(level && !level.hard && !level.weekly && !level.rescue && !level.run && !level.puzzle && level.id >= (window.LRTrilha ? LRTrilha.ABRE_NA_FASE : 21));
    const vaseH = hasVases ? (isBattle ? 26 : 38) : 0;
    el.style.transform = '';
    if (hasVases && !isBattle && W <= 420) {
      const row = vaseRowGeom();
      el.style.left = '6px';
      el.style.top = Math.round(row.y0 + (row.size - el.offsetHeight) / 2) + 'px';
      el.style.transformOrigin = 'left center';
      if (el.offsetWidth > 0) el.style.transform = 'scale(' + Math.min(1, (row.x0 - 12) / el.offsetWidth) + ')';
      return;
    }
    const sealLift = innerWidth <= 340 ? 6 : 0;
    const sealTop = Math.max(4, (hasVases ? Math.min(playTop + vaseH + 4, Math.max(playTop + 4, oy - 34)) : Math.max(4, playTop + 4)) - sealLift);
    el.style.left = Math.max(8, ox) + 'px';
    el.style.top = Math.round(sealTop) + 'px';
  }
  function kaiFace() {
    if (level?.battle) return;
    // retrato novo (onca-hud.js): só diz o humor; expressão, piscada e movimento ficam no módulo
    if (window.LROncaHud && scene === 'play' && !$('hud').hidden && !(level && level.rescue)) {
      const ganhou = KAI.seqUntil > now || (state && LR.isWon(state));
      const semJogadas = state && state.moves <= 0 && !ganhou;
      const humor = KAI.perdeu && state && state.moves <= 0 ? 'derrota' : ganhou ? 'vitoria' : semJogadas ? 'tensa' : now < KAI.happyUntil ? 'feliz' : state && state.moves <= 3 && state.moves > 0 ? 'tensa' : 'normal';
      LROncaHud.quadro(now, lastDt, humor, calm());
    }
    if (!save.oncaPrize) return;
    if (!V7.done || !ART.nodeImg('v7_rosto1') || scene !== 'play' || $('hud').hidden || (level && level.rescue)) return;
    let k = 'v7_rosto1';
    if (KAI.seqUntil > now) k = 'v7_rosto' + Math.max(5, Math.min(8, 9 - Math.ceil((KAI.seqUntil - now) / 0.15)));
    else if (now < KAI.happyUntil) k = 'v7_rosto3';
    else if (state && state.moves <= 3 && state.moves > 0 && !LR.isWon(state)) k = 'v7_rosto4';
    else {
      if (now > KAI.blinkAt) { KAI.blinkUntil = now + 0.1; KAI.blinkAt = now + 3 + Math.random() * 2; }
      if (now < KAI.blinkUntil) k = 'v7_rosto2';
    }
    if (k !== KAI.img) { KAI.img = k; const src = ART.nodeImg(k); if (src) $('kaiImg').src = src; }
  }

  // ---------- tela de parabéns v7 (simplificada: só fundo de festa + ganho de diamante, sem popup/estrelas/tigre) ----------
  let wvTimers = [], wvIvs = [];
  const wvT = (fn, ms) => wvTimers.push(setTimeout(fn, ms));
  function closeWinV7() {
    wvTimers.forEach(clearTimeout); wvTimers = [];
    wvIvs.forEach(clearInterval); wvIvs = [];
    const el = $('winV7'); if (el) el.remove();
  }
  function openWinV7(o) {
    closeWinV7();
    document.querySelectorAll('.praise').forEach((p) => p.remove());
    const ni = (k) => ART.nodeImg(k) || '';
    const loc = ({ pt: 'pt-BR', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', id: 'id-ID', ja: 'ja-JP', hi: 'hi-IN' })[I18N.lang] || 'pt-BR';
    const fmt = (n) => Math.round(+n || 0).toLocaleString(loc);
    const band = ni('v7_vbandeiras'), tambor = ni('v7_vtambor'), tocha = ni('v7_vtocha');
    const el = document.createElement('div');
    el.id = 'winV7';
    let skipBtn = null;
    el.innerHTML =
      '<div class="wv-dim"></div>' +
      '<div class="jewelWin">' + T('gem.win') + '</div>' +
      (band ? '<img class="wv-band" alt="" aria-hidden="true" src="' + band + '">' : '') +
      (tambor ? '<img class="wv-tambor tl" alt="" aria-hidden="true" src="' + tambor + '"><img class="wv-tambor tr" alt="" aria-hidden="true" src="' + tambor + '">' : '') +
      (tocha ? '<img class="wv-tocha l" alt="" aria-hidden="true" src="' + tocha + '"><img class="wv-tocha r" alt="" aria-hidden="true" src="' + tocha + '">' : '') +
      '<div class="wv-conf" aria-hidden="true"></div>' +
      '<div class="wv-fogos" aria-hidden="true"></div>' +
      (o && o.blueGot > 0
        ? '<div class="wv-diamond" role="status" aria-label="' + T('blue.name') + ' +' + fmt(o.blueGot) + '">' +
            '<span class="wv-diamond-glow" aria-hidden="true"></span>' +
            '<img alt="" src="' + BLUE_IMG + '">' +
            '<b id="mBlueGot">+' + fmt(o.blueGot) + '</b>' +
          '</div>'
        : '');
    document.body.appendChild(el);
    const st = el.style;
    if (ni('v7_vconfete')) st.setProperty('--wv-conf', 'url(' + ni('v7_vconfete') + ')');
    if (ni('v7_vfogos')) st.setProperty('--wv-fogos', 'url(' + ni('v7_vfogos') + ')');
    // confete de pétalas e penas caindo (cópias girando em velocidades diferentes)
    const conf = el.querySelector('.wv-conf');
    if (conf && ni('v7_vconfete')) for (let i = 0; i < 16; i++) {
      const c = document.createElement('i');
      c.style.cssText = 'left:' + (4 + Math.random() * 92) + '%;animation-duration:' + (2.4 + Math.random() * 2.6) + 's;animation-delay:' + (-Math.random() * 3).toFixed(2) + 's;transform:scale(' + (0.55 + Math.random() * 0.7).toFixed(2) + ')';
      conf.appendChild(c);
    }
    // fogos dourados estourando no céu, em momentos diferentes
    const fogos = el.querySelector('.wv-fogos');
    if (fogos && ni('v7_vfogos')) {
      const spawnFogo = () => {
        const f = document.createElement('i');
        f.style.cssText = 'left:' + (12 + Math.random() * 76) + '%;top:' + (8 + Math.random() * 28) + '%;transform:scale(' + (0.65 + Math.random() * 0.85).toFixed(2) + ')';
        fogos.appendChild(f);
        setTimeout(() => f.remove(), 900);
      };
      spawnFogo();
      const ivf = setInterval(spawnFogo, 580);
      wvIvs.push(ivf);
    }
    if (o && o.onSkip) {
      wvT(() => {
        if (!el.isConnected) return;
        skipBtn = document.createElement('button');
        skipBtn.type = 'button'; skipBtn.className = 'wv-skip'; skipBtn.id = 'btnWinSkip';
        skipBtn.textContent = T('win.skip');
        skipBtn.onclick = () => { Sound.play('click'); o.onSkip(); };
        el.appendChild(skipBtn);
      }, 1000);
    }
    return { card: el, el };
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
    const hg = document.getElementById('v2HandGuide'); if (hg) hg.remove();
    const np = document.querySelector && document.querySelector('.v3-new-pop'); if (np) np.remove();
    fitPlaque(card);
    const first = card.querySelector('.btn');
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
    window.LRMedicao?.mudou();
    return card;
  }
  // 24/11: ao fechar, uma cópia sem toque da janela some em 170 ms (escala .98 + fade, estilo transitions.dev "Modal").
  // Se outra janela abre logo em seguida, ela nasce por cima e a antiga some por baixo (troca suave). A lógica do jogo não espera a cópia.
  function closeModal() {
    closeWinV7(); // tela de parabéns v7: sai junto com qualquer janela que abrir no lugar
    if (window.LRV3) LRV3.closeWinV3();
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
    m.hidden = true;
    window.LRMedicao?.mudou();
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
    if (g.type === 'battle' && isFort(L || level)) return T('goal.fortress');
    if (g.f1) return T('f1.goal');
    if (g.type === 'collect') return T('goal.collect', { n: g.target }) + ' ' + I18N.gem(g.color);
    if (g.type === 'make') return T('goal.make.' + g.special, { n: g.target });
    if (g.type === 'boss' && bossKindOf(L || level) !== 'scarab') return T('goal.' + bossKindOf(L || level));
    const s = T('goal.' + g.type, { n: g.type === 'score' ? fmtNum(g.target) : g.target });
    return s.replace('baú(s)', g.target === 1 ? 'baú' : 'baús').replace('chest(s)', g.target === 1 ? 'chest' : 'chests');
  };
  const TUT_ART = { moss: 'ruin2', bomb: 'ixorb', portal: 'ixorb', clock: 'ixorb' }; // tutoriais das fases 21+ com arte pintada
  // a explicação da fase mostra a peça como ela está no tabuleiro
  const TUT_PECA = { line: PECA('foguete'), make: PECA('foguete'), barrel: PECA('bomba'), river: PECA('bomba'), puzzle: PECA('bomba'), beetle: PECA('escaravelho'), idol: PECA('bola_luz'), nova: 'assets/ui-lr/especiais-fx/nova.png' };
  const tutV7 = (t) => TUT_PECA[t] || (t === 'idol' && window.LREspeciais?.iconeDe('idol')) || null;
  const TUT_ICON = { swap: 'gem3', collect: 'gem0', sand: 'sand', artifact: 'chest', idol: 'idol', rock: 'rock', diamond: 'gem5', vine: 'vine', storm: 'sand', cavein: 'rock', mirror: 'gem3', spin: 'gem0' };

  // desenho de cada mecânica: a mesma arte que aparece no tabuleiro
  const LESSON_ART = { moss: 'ruin2', river: 'rioagua', flood: 'rioagua', clock: 'ixmoves', gate: 'gate', keg: 'keg', skull: 'skull', dark: 'torch', portal: 'portal0' };
  const LESSON_EXTRA = ['flood', 'gate', 'skull', 'dark']; // desenho que vem no art-extra: a fase espera o pacote antes de mostrar a aula
  const LESSON_BOSS = ['boss', 'boa', 'monkey', 'frog', 'spider', 'statue', 'mummy', 'bat', 'jaguar', 'onca', 'serpent'];
  function lessonImg(L, k) {
    if (k === 'fortress') return fortArt('fortaleza');
    const ritual = k === 'ritual' && L.goals.find((g) => g.type === 'ritual');
    return { nest: rkPaths['cabana-parada'], pillar: rkPaths['pilar-pe-4'], orb: rkPaths['veu-fechado'], quartz: rkPaths['piso-quartzo'], fire: rkPaths['braseiro-aceso'], battle: 'assets/v2/boss31/hud/icone-golem.webp', battleTotem: 'assets/v2/boss31/hud/icone-totem.webp', bomb: 'assets/pecas/idol.png', keg: 'assets/obstaculos/barril.png', cart: CART_ART.cart }[k] ||
      tutV7(k) || (LESSON_BOSS.includes(k) && ART.nodeImg(BOSS_SPR[bossKindOf(L)].idle)) || (LESSON_ART[k] && ART.nodeImg(LESSON_ART[k])) ||
      (ritual && ART.icon('gem' + ritual.order[0], 108)) || (TUT_ART[k] && ART.nodeImg(TUT_ART[k])) || ART.icon(TUT_ICON[k] || 'chest', 108);
  }
  // aulas que a fase estreia sem ter 'tut' próprio (lê a trilha inteira uma vez só)
  let lessonTab = null;
  const autoLessons = (id) => {
    if (!window.LRV3 || !LRV3.lessonTable) return [];
    if (!lessonTab) lessonTab = LRV3.lessonTable(LEVELS.map((_, i) => levelMode(i + 1, false)));
    return lessonTab[id] || [];
  };

  // explicação da fase em tópicos curtos (texto do i18n separado por |); fase com ponto fraco ganha a linha do selo
  const tutBullets = (key, L) => {
    // a regra do ponto fraco vem primeiro: é a que muda como se joga e não pode ficar escondida na rolagem
    // 18/12 (Chefe): fase de areia sem areia escura (aula 4) não fala de "duas vezes"
    if (key === 'tut.sand' && !/[SW]/.test((L.layout || []).join(''))) key = 'tut.sand1';
    const parts = (L.weak ? [T('weak.hint')] : []).concat(key ? T(key).split('|') : [], ...autoLessons(L.id).filter((k) => 'tut.' + k !== key).map((k) => T('tut.' + k).split('|')));
    return parts.map((t, i) => '<li' + (L.weak && i === 0 ? ' class="weak"' : '') + '>' + t + '</li>').join('');
  };
  const goalRowsHTML = (L) => L.goals.map((g) => {
    const gg = Object.assign({}, g);
    if (g.type === 'sand') { gg.target = L.layout.join('').split('').reduce((n, c) => n + (c === 's' || c === 'w' || c === 'G' ? 1 : c === 'S' || c === 'W' ? 2 : 0), 0); }
    if (g.type === 'moss') gg.target = L.layout.join('').split('m').length - 1;
    if (g.type === 'plate' || g.type === 'light' || g.type === 'cart') gg.target = LR.createState(L, 1).goals.find((q) => q.type === g.type).target;
    return '<div class="goal-row"><img alt="" src="' + goalIcon(g, 80, L) + '"><span>' + goalText(gg, L) + '</span></div>';
  }).join('');
  // dica de combinar especiais: 1ª fase sem novidade depois que todos os especiais já foram apresentados
  const COMBO_TIP_AT = 21;
  const tutKeyOf = (L) => { const k = L.tut || autoLessons(L.id)[0]; return k ? 'tut.' + k : L.id === COMBO_TIP_AT ? 'tip.combo' : null; };
  // 25/10 (pedido dele): ao começar, objetivo + 1 dica curta por ~3 s sobre o tabuleiro, sem bloquear o toque
  function briefLevel(L) {
    if (isFort(L)) {
      const card = document.createElement('div');
      card.className = 'brief fort-brief';
      card.setAttribute('role', 'status');
      card.innerHTML = '<div><strong>' + T('goal.fortress') + '</strong><span>' + T('fort.hint') + '</span></div>';
      card.style.top = (oy + state.H * cs / 2) + 'px';
      document.body.appendChild(card);
      const dismiss = () => { card.remove(); document.removeEventListener('pointerdown', dismiss, true); };
      document.addEventListener('pointerdown', dismiss, true);
      setTimeout(dismiss, 4400);
      return;
    }
    // 25/10: só o objetivo; a única dica que aparece é a do ponto fraco (sem ela o chefe parece imortal). O resto fica no "i".
    const tip = L.weak ? T('weak.short') : '';
    const el = document.createElement('div');
    el.className = 'brief';
    el.innerHTML = '<div class="goal-list">' + goalRowsHTML(L) + '</div>' + (tip ? '<p' + (L.weak ? ' class="weak"' : '') + '>' + tip + '</p>' : '');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }
  // letra que encolhe até caber na caixa pintada (9 idiomas), sem cortar com reticências
  function fitText(el, over, min) {
    if (!el) return;
    el.style.fontSize = '';
    for (let px = parseFloat(getComputedStyle(el).fontSize); px > min && over(); ) el.style.fontSize = (px -= 0.5) + 'px';
  }
  function fitPre(card) {
    if (!card.isConnected) return;
    const box = card.querySelector('.v3-pre-box'), list = card.querySelector('.goal-list'), play = card.querySelector('#mPlay'), top = card.querySelector('.v3-pre-top');
    // lista centralizada também vaza por cima, e isso o scrollHeight não conta: mede cada linha contra a caixa
    fitText(list, () => {
      const b = box.getBoundingClientRect();
      return [...list.children].some((row) => { const r = row.getBoundingClientRect(); return r.top < b.top + 2 || r.bottom > b.bottom - 2 || row.scrollWidth > row.clientWidth; });
    }, 9);
    fitText(play, () => play.scrollWidth > play.clientWidth, 10);
    for (const selector of ['.pre-kind', '.pre-boost-title', '.v3-pre-reward', '.v3-pre-corrida-strip span', '#mPreCorrida']) {
      const el = card.querySelector(selector);
      if (el) fitText(el, () => el.scrollWidth > el.clientWidth, 9);
    }
    fitText(top, () => top.scrollHeight > top.clientHeight + 1 || top.scrollWidth > top.clientWidth, 9);
    const title = card.querySelector('.pre-title');
    const label = title.querySelector('text');
    if (label) {
      label.style.fontSize = '';
      const w = label.getComputedTextLength();
      if (w > 173) label.style.fontSize = (28 * 173 / w) + 'px';
    }
  }
  // ajuda do "i": o texto e os vasos ficam dentro do pergaminho; se não couber, aperta figura e vasos e só então encolhe a letra
  function fitInfo(card) {
    const p = card.querySelector('.pre-info');
    if (!card.isConnected || !p) return;
    const over = () => p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1 || [...p.querySelectorAll('.tut')].some((e) => e.scrollHeight > e.clientHeight + 1);
    p.classList.remove('apertado');
    p.style.fontSize = '';
    if (over()) { p.classList.add('apertado'); fitText(p, over, 11); }
  }
  let preOpen = null; // última janela de fase aberta (pra voltar nela se o Android recarregar o app)
  function openPre(id) {
    if (!window.LR_TESTE) id = nextLevel();
    if (!id) return showPraise(T('map.soon'), 'info');
    track('pre_level_open', { level: id, mode: 'normal' });
    preOpen = { id };
    const L = campaignLevel(id, false);
    const tutKey = tutKeyOf(L);
    const rows = goalRowsHTML(L);
    const tutAuto = L.tut || autoLessons(id)[0];
    const tutImg = (['nest', 'cups'].includes(tutAuto) && !L.rk && goalIcon(L.goals[0], 108, L)) || (tutKey === 'tip.combo' ? window.LREspeciais?.iconeDe('idol') : null) || (!tutAuto && L.weak && ART.nodeImg(BOSS_SPR[bossKindOf(L)].idle)) || lessonImg(L, tutAuto);
    const infoHTML =
      (tutKey || L.weak ? '<div class="tut open"><img alt="" src="' + tutImg + '"><ul class="tut-list">' + tutBullets(tutKey, L) + '</ul></div>' : '') +
      streakHTML(id);
    const difficult = L.diff === 'hard' || L.diff === 'superhard';
    const paid = save.stars?.[id] || save.blueWins?.[id] || id <= save.blueFloor?.through;
    const baseBlue = (L.diff === 'superhard' ? 3 : L.diff === 'hard' ? 2 : 1) + (L.blueBonus || 0);
    const firstBlue = paid ? 0 : Math.min(6, baseBlue * (window.LRTrilha && LRTrilha.diamantesEmDobro(save.streak || 0, id, 'normal') ? 2 : 1));
    const type = L.battle ? 'pre.battle' : L.puzzle ? 'v3.item.puzzle' : L.boss || L.bossKind || L.scarab ? 'boss' : 'pre.adventure';
    const corridaSt = window.LRCorrida ? LRCorrida.status(save) : null;
    const corridaStripHTML = corridaSt && corridaSt.unlocked && corridaSt.state === 'ready'
      ? '<div class="v3-pre-corrida-strip"><img alt="" src="assets/v3/corrida_icone_evento.png"><span>' + T(corridaSt.stage === 'corridaElite' ? 'v3.corrida.eliteTitle' : 'v3.corrida.title') + '</span><button type="button" class="v3-btn-green" id="mPreCorrida">' + T('v3.corrida.start') + '</button></div>'
      : '';
    const card = openModal(
      '<button type="button" class="v3-btn-close" id="mMap" aria-label="' + T('close') + '"></button>' +
      '<img class="pre-emblem" alt="" src="' + fortArt('emblema-' + (L.battle ? 'batalha' : difficult ? 'dificil' : 'normal')) + '">' +
      '<div class="v3-pre-head">' +
        '<button type="button" id="mInfo" class="v3-pre-info-btn" aria-label="' + T('info.btn') + '" aria-expanded="false">i</button>' +
        '<h2 class="pre-title"><svg viewBox="0 0 200 36"><defs><path id="preArc" d="M4 35 Q100 14 196 35"/></defs>' +
          '<text text-anchor="middle"><textPath href="#preArc" startOffset="50%">' + T('level') + ' ' + id + '</textPath></text></svg></h2>' +
      '</div>' +
      '<div class="pre-body"><div class="pre-main">' +
        '<div class="v3-pre-top">' +
        '<strong class="pre-kind">' + T(L.diff ? 'diff.' + L.diff : type) + '</strong>' +
          '<div class="v3-pre-meta">' +
            (L.hook && f1UmaOn() ? '' : '<span>' + T('pre.moves', { n: '<b>' + L.moves + '</b>' }) + '</span>') +
            (firstBlue ? '<span class="v3-pre-reward">' + T('pre.reward') + ' <img alt="" src="' + BLUE_IMG + '"><b>+' + firstBlue + '</b></span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="v3-pre-box" data-n="' + L.goals.length + '"><div class="goal-list">' + rows + '</div></div>' +
        corridaStripHTML +
        '<strong class="pre-boost-title">' + T('pre.boosts') + '</strong>' +
        boostPicker(L) +
      '</div><div class="pre-info">' + infoHTML + '</div></div>' +
      '<div class="btns"><button class="v3-btn-green" id="mPlay" type="button">' + T('play') + '</button></div>');
    card.classList.add('pre', 'v3-pre');
    card.classList.toggle('with-race', !!corridaStripHTML);
    card.classList.toggle('pre-difficult', difficult);
    card.classList.toggle('pre-battle', !!L.battle);
    card.classList.toggle('pre-fort', isFort(L));
    fitPre(card);
    // aberta antes da arte da fase chegar (volta do app em segundo plano): sem isto a meta "Crie n..." ficava com o ícone do baú
    if (!V7.done) {
      const metas = [...card.querySelectorAll('.goal-row img')], aula = card.querySelector('.pre-info .tut img');
      v7Ready().then(() => {
        L.goals.forEach((g, i) => { if (g.type === 'make' && metas[i]?.isConnected) metas[i].src = goalIcon(g, 80, L); });
        if (L.goals[0].type === 'make' && L.tut && aula?.isConnected) aula.src = lessonImg(L, L.tut);
      });
    }
    if (document.fonts && document.fonts.status === 'loading') document.fonts.ready.then(() => fitPre(card));
    const tl = card.querySelector('.tut-list'), info = card.querySelector('#mInfo');
    const showInfo = (open) => {
      card.classList.toggle('info-open', open);
      info.setAttribute('aria-expanded', open);
      if (open) fitInfo(card);
      if (open && tl) requestAnimationFrame(() => { tl.classList.toggle('more', tl.scrollHeight > tl.clientHeight + 2); tl.onscroll = () => tl.classList.toggle('more', tl.scrollTop + tl.clientHeight < tl.scrollHeight - 4); });
    };
    info.onclick = () => { Sound.play('click'); showInfo(!card.classList.contains('info-open')); };
    const picked = {};
    card.querySelectorAll('.boost').forEach((b) => { b.onclick = () => { if (b.disabled) return; const k = b.dataset.k; picked[k] = !picked[k]; b.classList.toggle('on', picked[k]); b.setAttribute('aria-pressed', picked[k]); Sound.play('click'); }; });
    const corBtn = card.querySelector('#mPreCorrida');
    if (corBtn) corBtn.onclick = async () => {
      corBtn.disabled = true;
      const synced = navigator.onLine !== false && await LRCorrida.syncClock();
      if (!corBtn.isConnected) return;
      if (!synced || !LRCorrida.start(save)) {
        corBtn.disabled = false;
        corBtn.previousElementSibling.textContent = T('champ.offline');
        return;
      }
      Sound.play('chest');
      persist();
      corBtn.closest('.v3-pre-corrida-strip')?.remove();
      paintEnergy();
    };
    card.querySelector('#mPlay').onclick = () => {
      Sound.init(); Sound.play('click');
      if (!window.LR_TESTE && id !== nextLevel()) { closeModal(); return openMap(); }
      payEnergy(id, false, (c) => {
        for (const k in picked) if (picked[k] && save.items[k] > 0) save.items[k]--; else delete picked[k];
        persist(); closeModal(); wipe(() => startLevel(id, picked, false, c));
      }, () => openPre(id));
    };
    card.querySelector('#mMap').onclick = () => { Sound.play('click'); closeModal(); if (scene !== 'menu') openMap(); };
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
    const ticketWin = firstClear && id === TICKET_AFTER_WIN && !!window.TicketAventura;
    const prevBest = hardMode ? (weeklyBest[id] || 0) : (save.best[id] || 0), isNew = state.score > prevBest && prevBest > 0;
    let streakAntes = save.streak || 0;
    if (hardMode) {
      save.hardBest[id] = Math.max(save.hardBest[id] || 0, state.score);
      weeklyBest[id] = Math.max(prevBest, state.score);
    } else {
      save.stars[id] = Math.max(save.stars[id] || 0, stars);
      save.best[id] = Math.max(prevBest, state.score);
      const prevUnlocked = save.unlocked || 1;
      save.unlocked = Math.max(prevUnlocked, Math.min(LEVELS.length, id + 1));
      const world = LRHome.worldOf(save.unlocked);
      if (world > LRHome.worldOf(prevUnlocked)) track('map_unlock', { map: world + 1 });
      sendLevelWin(id);
      save.wins = (save.wins || 0) + 1;
      const streakOn = Number.isInteger(id) && id >= (window.LRTrilha ? LRTrilha.ABRE_NA_FASE : 21) && !level.weekly && !level.rescue;
      save.streak = streakOn ? Math.min(5, streakAntes + 1) : streakAntes;
      if (streakOn && streakAntes === 2) premioEnergia('trilha:' + save.wins, 30);
      pfWin(id, firstClear, level);
    }
    const sealNew = !hardMode && sealCheck(level);
    const baseEarned = (hardMode ? 0 : (level.campo || level.id <= 5 ? Math.min(90, Math.floor(state.score / (level.coinPoints || 400))) : coinsOf(state.score)) + stars * 10) + (sealNew ? SEAL_COINS : 0);
    const petBonusPct = !hardMode && window.LRTemple ? (LRTemple.bonuses().winCoinsPct || 0) : 0;
    const earned = petBonusPct ? Math.round(baseEarned * (1 + petBonusPct / 100)) : baseEarned;
    if (!hardMode) track('win_coins', { level: Number.isInteger(id) ? id : 0, coins: earned, continues: coinConts });
    if (!hardMode) save.coins += earned;
    const rescuedJaguar = !hardMode && id === TEMPLE_AT && !level.weekly && !level.rescue && !level.puzzle && !level.run && !!sanctuary()?.claimJaguarRescue(TEMPLE_AT);
    // diamante azul do templo: 1 por fase, só na primeira vitória (o módulo Restaurar pode assumir a regra)
    const dbl = !hardMode && window.LRTrilha && LRTrilha.diamantesEmDobro(streakAntes, id, runMode());
    const blueGot = firstClear && Number.isInteger(id) && !level.run
      ? (window.LRRestaurar && LRRestaurar.reward ? LRRestaurar.reward(save, id, { diff: level.diff, extra: level.blueBonus || 0, double: !!dbl }) : LR.blueWin(save, id)) || 0 : 0;
    if (!hardMode && window.LRCorrida) LRCorrida.recordWin(save, runStats.corridaFlames || 0, runStats.left || 0, level);
    if (!hardMode && dbl && window.LRColecao && LRColecao.isUnlocked(save)) LRColecao.grantPack(save, 1);
    if (blueGot > 0 && typeof pendingAreaPopup !== 'undefined') pendingAreaPopup = true;
    persist();
    // a vitória v4 já leva moedas e diamante voando até o saldo; só sem ela o voo acontece na Home
    if (!(window.LRV3 && LRV3.winFliesRewards)) { homeGain.coins += earned; homeGain.blue += blueGot; }
    if (firstClear && !window.LR_TESTE) syncWorldProgress();
    if (!hardMode && level.boss) { maybeReview(); if (window.LRSantuario) LRSantuario.bossWin(bossKindOf(level)); }
    Sound.play('win'); buzz([30, 60, 30, 60, 90]);
    setTimeout(() => Sound.voice('win', I18N.lang), 350);
    // comemoração: v3 (parapeito, placa jaguar, conchas, fogos, confete, tela de recompensa com Kai + Continuar)
    if (Sound.setIntensity) Sound.setIntensity(0);
    const WIN_AUTO_MS = 3500;
    const wonState = state;
    const winStartedAt = Date.now();
    let winSkipped = false, wakeSkip = null;
    const onSkip = () => { winSkipped = true; if (wakeSkip) wakeSkip(); };
    const useWinV3 = !!(window.LRV3 && typeof document !== 'undefined');
    if (!useWinV3) {
      if (typeof openWinV7 === 'function' && typeof document !== 'undefined') {
        openWinV7({ blueGot, onSkip });
      } else {
        openModal(blueGot ? '<div class="blue-got" aria-label="' + T('blue.name') + ' +' + blueGot + '"><img alt="" src="' + BLUE_IMG + '"><b>+' + blueGot + '</b></div>' : '');
      }
      winBurst(hardMode ? 18 : 16 + stars * 4);
    }
    // 29/11: o convite de login saiu da fase 3 (bem no começo) para depois do 1º chefe; continua sendo uma vez só
    const loginDue = !hardMode && id >= LOGIN_PROMPT_LEVEL && APP && CLOUD_ON && !MESA_ACCOUNT && !cloud && !save.loginPrompted && !lsGet('lr.loginAsked');
    let markDue = rescuedJaguar || (firstClear && (id === 3 || id === TEMPLE_AT) && !(save.marks || {})[id]);
    // 18/12 (Crítico): a pesquisa não empilha com "Novos Caminhos" (fase 3) nem com outro marco; fica para a próxima vitória
    const fbDue = !ticketWin && !hardMode && !markDue && (save.matches || 0) >= 3 && !save.fbPrompted && !save.fbTip && !save.feedbackRewarded;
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
      after();
    };
    if (hardMode && typeof Records !== 'undefined' && Records.submitLevel) {
      // envio ao ranking em segundo plano durante a comemoração
      const runWeek = level.week, replay = weeklyReplay.slice(), score = state.score;
      Records.submitLevel(id, score, { week: runWeek, replay, onStatus: (s) => {
        track('score_submit', { mode: 'hard', level: id, result: s });
      } });
    }
    if (useWinV3) {
      document.querySelectorAll('.brief').forEach(el => el.remove());
      await window.LRV3.playWinV3({
        T, fmt: fmtNum, blueGot, coinsGot: earned, movesLeft: runStats.left || 0,
        coinTotal: save.coins, blueTotal: save.blue || 0,
        coinImg: COIN_IMG,
        sound: (k, a) => Sound.play(k, a),
      });
    } else {
      const restMs = Math.max(0, WIN_AUTO_MS - (Date.now() - winStartedAt));
      if (restMs > 0 && !winSkipped) await Promise.race([gainFrames(restMs), new Promise((r) => { wakeSkip = r; })]);
    }
    if (scene !== 'play' || state !== wonState) return;
    closeModal();
    if (rescuedJaguar) {
      afterRescueFlight = () => runPostWin(menuPops, "win");
      return wipe(openMenu);
    }
    if (firstWin) return wipe(openMap);
    runPostWin(() => { if (typeof LRBalam === 'undefined' || !(LRBalam.oferta(id) || LRCeleiro.oferta(id))) wipe(openMap); }, 'win_auto');
  }

  // 04/12 (Moa): avisos de marco, uma vez, ao passar a fase 3 (o que vem pela frente) e a do Templo
  const CHAL_NOTICE_AT = 0; // linha dos Desafios na janela da fase 3: aguarda decisão do Moa (0 = não mostra)
  function openMilestone(id, after, rescuedJaguar) {
    if (id === 3 && save.iconsV === 2) ticketHold = 2;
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
      if (save.oncaPrize && window.LRSantuario && templeOpen()) return LRSantuario.open();
      wipe(() => { openMenu(); if (templeOpen() && window.LRTemple) LRTemple.open(); });
    } : seguir;
    const later = card.querySelector('#mWelcomePlay'); if (later) later.onclick = seguir;
  }

  async function loseSequence() {
    if (level.run || level.rescue) { showLose(); return; }
    KAI.perdeu = true;
    if (!calm()) {
      loseDim = 0.3;
      const mv = $('movesBox') || $('moves');
      if (mv && mv.animate) mv.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0.25, transform: 'scale(1.16)' }, { opacity: 1, transform: 'scale(1)' }, { opacity: 0.25, transform: 'scale(1.16)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 400 });
      const ki = $('kaiImg'), sad = ART.nodeImg('v7_rosto4');
      if (ki && sad) ki.src = sad;
      await wait(0.4);
    } else {
      loseDim = 0.3;
    }
    showLose();
  }
  function loseGoalLabel(g) {
    if (level.rk && ['fire', 'pillar', 'quartz', 'orb'].includes(g.type)) return T('goal.' + g.type, { n: '' }).trim();
    if (g.type === 'battle' && isFort(level)) return T('fort.targets');
    if (g.type === 'battle') return T('goal.battle', { n: '' }).trim();
    return goalText(g);
  }
  function showLose(again, refused) {
    if (level.run) return runLost();
    if (level.rescue) return rescueEnd(false);
    if (!again && !refused) {
      Ads.gameplay(false);
      if (Sound.setIntensity) Sound.setIntensity(0);
      if (level.hard || state.cursed || coinConts >= CONT_MAX_OFFERS) finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' });
      Sound.play('lose');
    }
    const id = level.id;
    const canOffer = !refused && !level.hard && !level.weekly && !level.oncinha && !state.cursed && !(level.hook && f1UmaOn()) && coinConts < CONT_MAX_OFFERS;
    const freeMoves = canOffer && (save.items.moves || 0) > 0 ? save.items.moves : 0;
    const price = contPrice();
    const pending = state.goals.filter((g) => !LR.goalDone(state, g)).map((g) => {
      const left = goalLeft(g), tot = Math.max(left, g.target || left || 1);
      return { g, left, tot, pct: Math.min(96, Math.max(12, Math.round(((tot - left) / tot) * 100))) };
    }).sort((a, b) => b.left - a.left);
    const topGoal = pending[0];
    const restGoals = pending.slice(1);
    const focusHTML = topGoal ? (
      '<div class="lose-focus-goal"><img alt="" src="' + goalIcon(topGoal.g, 80) + '">' +
      '<div class="lose-focus-info"><div class="lose-focus-head"><span>' + loseGoalLabel(topGoal.g) + '</span><b>' + topGoal.left + '</b></div>' +
      '<div class="lose-focus-bar"><i style="width:' + topGoal.pct + '%"></i></div></div></div>'
    ) : '';
    const rows = restGoals.map(({ g, left }) =>
      '<div class="goal-row"><img alt="" src="' + goalIcon(g, 80) + '"><span>' + loseGoalLabel(g) + '</span><b>' + left + '</b></div>').join('');
    const hasStreakVases = !level.hard && !level.weekly && !level.rescue && (save.streak || 0) > 0;
    const litN = Math.min(5, save.streak || 0);
    const streakVasesHTML = hasStreakVases ? ('<div class="streak5-row" id="loseVases">' +
      Array.from({ length: 5 }, (_, i) => '<img alt="" data-lit="' + (i < litN ? '1' : '0') + '" src="assets/v1/' + (i < litN ? 'vaso_aceso' : 'vaso_apagado') + '.png">').join('') +
      '</div><div class="moves-line streak-lost">' + T('streak.lost') + '</div>') : '';
    const kaiSadFallback = ART.nodeImg('v7_rosto4') || '';
    const kaiSad = (window.LROncaHud && LROncaHud.derrota) || kaiSadFallback;
    const card = openModal(
      '<div class="eyebrow">' + T('level') + ' ' + id + '</div>' +
      '<h2 class="plaque-title">' + T('lose.title') + '</h2><div class="orn"><i></i></div>' +
      (kaiSad ? '<div class="lose-kai-wrap"><img class="' + (window.LROncaHud && kaiSad === LROncaHud.derrota ? 'oh-derrota' : '') + '" alt="" src="' + kaiSad + '" onerror="this.onerror=null;this.classList.remove(\'oh-derrota\');var fb=this.dataset.fb;if(fb)this.src=fb;" data-fb="' + kaiSadFallback + '">' + (refused ? '<p>' + T('lose.encourage') + '</p>' : '') + '</div>' : '') +
      (level.diff === 'superhard' ? '<div class="lose-superhard">' + T('lose.superhard') + '</div>' : '') +
      (state.cursed ? '<p>' + T(state.escaped ? 'lose.escaped' : 'lose.cursed') + '</p>' : '') +
      focusHTML +
      (rows ? '<div class="goal-list">' + rows + '</div>' : '') +
      streakVasesHTML +
      '<div class="btns">' +
      (freeMoves ? '<button class="btn" id="mFreeMoves" type="button">' + T('lose.freeMoves', { n: freeMoves }) + '</button>' : '') +
      (canOffer && !freeMoves ? '<button class="btn stack lose-coins' + ((save.coins || 0) < price ? ' short' : '') + '" id="mCoins" type="button" aria-label="' + T('lose.coins.aria', { n: nf(price) }) + '">' + T('lose.coins') + '<span class="sub"><img class="coin" alt="" src="' + COIN_IMG + '">' + nf(price) + '</span></button>' : '') +
      '<button class="btn' + (canOffer ? ' stone' : '') + '" id="mRetry" type="button">' + T('retry') + '</button>' +
      '<button class="btn dark small" id="mMap" type="button">' + T('menu.back') + '</button></div>');
    card.classList.add('lose-card');
    if (hasStreakVases && !again) {
      const imgs = [...card.querySelectorAll('#loseVases img[data-lit="1"]')].reverse();
      imgs.forEach((im, idx) => setTimeout(() => { if (im.isConnected) { im.src = 'assets/v1/vaso_apagado.png'; im.classList.add('extinguish'); } }, calm() ? 20 : 180 + idx * 150));
    }
    const grantPlus5 = () => {
      loseDim = 0; coinConts++; proof.plus5++; persist();
      Sound.play('create');
      state.moves += 5;
      // Em batalha: continua no campo atual (nunca volta ao campo 1)
      closeModal(); renderHUD();
      if (Sound.setIntensity) Sound.setIntensity(level.diff === 'superhard' ? 2 : level.diff === 'hard' ? 1 : 0);
      Ads.gameplay(true);
      busy = false;
    };
    const freeBtn = card.querySelector('#mFreeMoves');
    if (freeBtn) freeBtn.onclick = () => {
      save.items.moves = Math.max(0, (save.items.moves || 0) - 1);
      track('continue_free_stock', { level: id, left: save.items.moves });
      grantPlus5();
    };
    const coinBtn = card.querySelector('#mCoins');
    if (coinBtn) coinBtn.onclick = () => {
      const p = contPrice(), have = save.coins || 0;
      if (have < p) {
        track('continue_coins_short', { level: id, price: p, coins: have });
        openShop(() => { if (scene === 'play' && level && level.id === id && state && state.moves <= 0 && !LR.isWon(state)) showLose(true); }, 'coins', p - have);
        return;
      }
      save.coins = have - p;
      track('continue_coins', { level: id, price: p, n: coinConts + 1 });
      grantPlus5();
    };
    card.querySelector('#mRetry').onclick = () => {
      Sound.play('click'); loseDim = 0; finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' }); breakStreak();
      const hd = !!level.hard;
      payEnergy(id, hd, (c) => { closeModal(); startLevel(id, {}, hd, c); }, () => wipe(openMap));
    };
    card.querySelector('#mMap').onclick = () => {
      Sound.play('click'); loseDim = 0; finishRun('lose', { reason: state.cursed ? 'cursed' : 'moves' }); breakStreak(); closeModal();
      wipe(openMap);
    };
  }

  function openPause() {
    if (scene !== 'play' || modalOpen() || busy || (f1 && f1.uma && f1.over)) return;
    Sound.play('click');
    const card = openModal(
      '<h2 class="plaque-title">' + T('pause') + '</h2><div class="orn"><i></i></div>' +
      '<div class="btns"><button class="btn" id="mResume" type="button">' + T('resume') + '</button>' +
      '<button class="btn dark" id="mRestart" type="button">' + T('restart') + '</button>' +
      '<button class="btn dark" id="mMap" type="button">' + T('menu.back') + '</button>' +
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
      if (level.monte) { card.querySelector('#mRestart').onclick = () => { Sound.play('click'); abandonRun('restart'); LRBalam.entra(); }; back.textContent = T('bl.leave'); back.onclick = () => { Sound.play('click'); LRBalam.sai(); }; }
      if (level.celeiro) { card.querySelector('#mRestart').onclick = () => { Sound.play('click'); abandonRun('restart'); LRCeleiro.entra(); }; back.textContent = T('bl.leave'); back.onclick = () => { Sound.play('click'); LRCeleiro.sai(); }; }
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
      '<button class="btn dark small" id="sGems" type="button">' + T('home.jewels') + '</button>' +
      '<button class="btn dark small" id="sPriv" type="button" hidden></button>' +
      '<button class="btn dark small" id="sAcct" type="button" hidden></button>' +
      '<button class="btn dark small" id="sGuide" type="button">' + T('guide.btn') + '</button>' +
      '<button class="btn dark small" id="sFb" type="button">' + T('fb.btn') + '</button>' +
      '<button class="btn" id="sClose" type="button">' + T('close') + '</button></div>' +
      '<div class="set-links"></div>' +
      '<button class="set-cred" id="sCred" type="button">' + T('credits.btn') + '</button>');
    { const tpl = $('tplLinks'); if (tpl) card.querySelector('.set-links').appendChild(tpl.content.cloneNode(true)); }
    { const store = card.querySelector('[data-store]'); if (store) store.hidden = APP; }
    const priv = $('adPrivacy');
    const paint = () => {
      for (const [id, on, key] of [['#sSfx', Sound.sfx, 'menu.sound'], ['#sMusic', Sound.music, 'menu.music']]) { const b = card.querySelector(id); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', T(key) + ': ' + T(on ? 'on' : 'off')); }
      card.querySelector('#sGfx').textContent = T('gfx') + ': ' + T('gfx.' + gfxPref);
      card.querySelector('#sLang').textContent = T('lang');
      const pb = card.querySelector('#sPriv'); pb.hidden = !(priv && !priv.hidden); if (priv) pb.textContent = priv.textContent.trim();
      card.querySelector('h2').textContent = T('map.settings'); card.querySelector('#sFb').textContent = T('fb.btn'); card.querySelector('#sGuide').textContent = T('guide.btn'); card.querySelector('#sGems').textContent = T('home.jewels'); card.querySelector('#sClose').textContent = T('close'); card.querySelector('#sCred').textContent = T('credits.btn');
      const acct = $('btnAccount'), sa = card.querySelector('#sAcct'); sa.hidden = !(acct && !acct.hidden); if (acct) sa.textContent = acct.textContent.trim();
    };
    paint();
    card.querySelector('#sAcct').onclick = () => { Sound.play('click'); closeModal(); openAccount(); };
    card.querySelector('#sGems').onclick = () => { Sound.play('click'); closeModal(); openJewelChoice(); };
    card.querySelector('#sGuide').onclick = () => { Sound.play('click'); closeModal(); openTutorial(); };
    card.querySelector('#sSfx').onclick = () => { Sound.setSfx(!Sound.sfx); paint(); Sound.play('click'); };
    card.querySelector('#sMusic').onclick = () => { Sound.setMusic(!Sound.music); paint(); };
    card.querySelector('#sGfx').onclick = () => { Sound.play('click'); gfxPref = { auto: 'full', full: 'lite', lite: 'auto' }[gfxPref] || 'auto'; lsSet(GFX_KEY, gfxPref); applyGfx(); paint(); };
    card.querySelector('#sLang').onclick = () => { Sound.play('click'); I18N.toggle(); paintMenu(); paint(); };
    card.querySelector('#sPriv').onclick = () => { Sound.play('click'); Ads.showPrivacy(); };
    card.querySelector('#sFb').onclick = () => { Sound.play('click'); openFeedback(openSettings); };
    card.querySelector('#sCred').onclick = () => { Sound.play('click'); closeModal(); openCredits(); };
    card.querySelector('#sClose').onclick = () => { Sound.play('click'); closeModal(); };
  }
  // áudio usado na abertura (assets/abertura/abertura.mp4): trocou a trilha/efeitos, editar só este bloco
  const INTRO_CREDITS = {
    music: {
      title: 'Dreaming Big',
      source: 'Mixkit (#31)',
      licenseUrl: 'https://mixkit.co/license/#musicFree',
      licenseLabel: null, // null usa T('credits.musicLic'); preencher se mudar de biblioteca/licença
    },
    sfx: {
      source: 'Mixkit (mixkit.co)',
      licenseUrl: 'https://mixkit.co/license/#sfxFree',
      licenseLabel: null, // null usa T('credits.sfxLic')
    },
  };
  function openCredits() {
    if (modalOpen()) return;
    const m = INTRO_CREDITS.music, s = INTRO_CREDITS.sfx;
    const mLic = m.licenseLabel || T('credits.musicLic');
    const sLic = s.licenseLabel || T('credits.sfxLic');
    const card = openModal('<h2 class="plaque-title">' + T('credits.btn') + '</h2><div class="orn"><i></i></div>' +
      '<p class="credits"><b>' + T('credits.music') + '</b><br>“' + m.title + '” — ' + m.source + '<br>' +
      (m.licenseUrl ? '<a href="' + m.licenseUrl + '" target="_blank" rel="noopener">' + mLic + '</a>' : mLic) + '<br><br>' +
      '<b>' + T('credits.sfx') + '</b><br>' + s.source + '<br>' +
      (s.licenseUrl ? '<a href="' + s.licenseUrl + '" target="_blank" rel="noopener">' + sLic + '</a>' : sLic) + '<br><br>' +
      '<b>Twemoji</b><br><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p>' +
      '<div class="btns"><button class="btn" id="mBack" type="button">' + T('close') + '</button></div>');
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); openSettings(); };
  }
  $('modal').addEventListener('pointerdown', (e) => { e.stopPropagation(); });

  // ---------- loja do templo e vantagens ----------
  const PRE_BOOST_IDS = ['dyn', 'seal', 'orb'];
  function boostPicker(L) {
    return '<div class="v3-pre-slots">' + PRE_BOOST_IDS.map(k => {
      const it = SHOP.find(item => item.id === k), cnt = save.items[k] || 0;
      // Conserva o uso antecipado de presentes. Tabuleiros fixos não aceitam reforços.
      const locked = L.puzzle || (L.hook && f1UmaOn()) || (L.id < 6 && !cnt);
      const name = T('item.' + k) + ', ' + cnt + (locked ? ', ' + T('pre.locked') : '');
      return '<button type="button" class="v3-pre-slot boost' + (locked ? ' locked' : '') +
        '" aria-pressed="false" aria-label="' + name + '" data-k="' + k + '"' + (locked || !cnt ? ' disabled' : '') +
        '><img alt="" src="' + itemImg(it, 80) + '"><b>' + cnt + '</b></button>';
    }).join('') + '</div>';
  }
  // ---------- loja nova (12/12): página única (Moa 13/12), desenhada em loja.js ----------
  // startTab antigo: 'coins' = moedas; 'gems'/'words'/'trail' = rola até Joias na mesma página
  function openShop(back, startTab, need) {
    Sound.play('click');
    const jewelsOnly = startTab === 'jewelsOnly';
    track('shop_open', { level: reached(), source: scene === 'play' ? 'fase' : jewelsOnly ? 'joias' : startTab === 'coins' ? 'saldo' : 'menu', early: !LR.iconVisible(save, 'shop') });
    const ctx = {
      T, lang: I18N.lang, save: () => save, app: APP, price: iapPrice, openModal, nav: jewelsOnly ? null : { labels: { ...homeState().labels, champions: window.LRRanking ? LRRanking.title() : T('home.champions') }, onSelect: (key) => { if (blockedNav(key)) return; Sound.play('click'); if (key === 'shop') { const sc = document.querySelector('#modalCard .lj-scroll'); if (sc) sc.scrollTop = 0; } else { closeModal(); HOME_OPEN[key](); } } },
      coinsShown: () => gains.coins ? gains.coins.shown : save.coins, // redesenhar a loja não adianta o saldo que ainda está voando
      buy: async (sku) => { const ok = await iapBuy(sku); if (ok) paintWallet(); return ok; },
      equip: (slot, value) => { save.skins[slot] = value; persist(); applySkins(); Sound.play('create'); },
      sound: () => Sound.play('click'),
      art: (k) => ART.nodeImg(k) || ART.icon('chest', 128),
      close: () => { closeModal(); if (back) back(); },
      isOpen: () => shopOpen() && $('modalCard').classList.contains('loja'),
    };
    LRShop.open(ctx, jewelsOnly ? 'jewelsOnly' : (['gems', 'words', 'trail'].includes(startTab) ? 'visual' : 'offers'), { need: need > 0 ? need : 0, toCoins: startTab === 'coins', jewelsOnly });
    // prévias das skins vêm no pacote extra: se a loja abriu antes dele chegar, redesenha quando chegar
    if (!EXTRA.done) extraReady().then(() => { if (ctx.isOpen()) LRShop.render(ctx); });
  }
  const shopOpen = () => modalOpen() && $('modalCard').classList.contains('shop-page') && !$('modalCard').classList.contains('champ-page') && !$('modalCard').classList.contains('exp-page');
  const pageOpen = () => modalOpen() && $('modalCard').classList.contains('shop-page'); // loja ou campeões: voltar do Android
  // ---------- botão Voltar do Android (01/12) ----------
  // Nunca fecha o jogo nem perde a partida: tutorial e janelas fecham; partida abre a pausa; mapa volta ao menu; no menu
  // o app só vai para o segundo plano (quem decide é o ouvinte, quando recebe 'menu'). Devolve o que fez, para o teste.
  const BACK_CLOSERS = ['mBack', 'mDrX', 'mWelcomeX', 'rgBack', 'mResume', 'mFbBack', 'mEnBack', 'mFbnLater', 'mAcSkip', 'mUpdLater', 'mDrClose', 'mPrizeOk', 'mMap'];
  function androidBack() {
    if (document.hidden || document.getElementById('loading')) return 'ignorado';
    if (document.getElementById('winV3')) { const b = document.getElementById('btnWinContinue'); if (b) b.click(); return 'winV3'; }
    const arte = document.querySelector('.v3-load-ovl'); if (arte) { arte.click(); return 'arte'; } // voltar = pular a arte
    const np = document.querySelector('.v3-new-pop'); if (np) { np.click(); return 'newPop'; }
    if (!$('modal').hidden && $('modalCard').classList.contains('jewelCard')) { closeModal(); openSettings(); return 'jewels'; }
    if (introDone) { introDone('back'); return 'abertura'; }
    if (window.LRRanking?.handleBack()) return 'ranking';
    if (window.LRRestaurar && LRRestaurar.handleBack()) return 'restaurar';
    if (ticketOpen()) { const b = document.querySelector('.tk-btn'); if (b && !b.disabled) b.click(); return 'ticket'; }
    if (tutState.open) { closeTutorial(false); return 'tutorial'; }
    if (modalOpen()) {
      if (window.LRTemple && LRTemple.handleBack()) return 'templo';
      const card = $('modalCard');
      if (card.classList.contains('upd-whatsnew')) {
        const g = card.querySelector('#mUpdGo');
        if (g && !g.disabled && !g.hidden && g.offsetParent !== null) { g.click(); return 'mUpdGo'; }
      }
      const bl = card.classList.contains('bl-card') && card.querySelector('[data-volta]'); if (bl) { bl.click(); return bl.id; } // Resgate do Balam
      for (const id of BACK_CLOSERS) {
        const b = card.querySelector('#' + id);
        if (b && !b.disabled && !b.hidden && b.offsetParent !== null) { b.click(); return id; }
      }
      return 'janela';
    }
    if (window.LRGuilda?.handleBack()) return 'guilda';
    if (window.LRMapa?.isOpen()) { if (LRMapa.handleBack) LRMapa.handleBack(); else LRMapa.close(); return 'mapa'; }
    if (scene === 'play') { openPause(); return 'pausa'; }
    return scene === 'menu' ? 'menu' : 'ignorado';
  }
  window.__lrBack = androidBack; // teste no navegador/emulador: o mesmo caminho do botão
  function paintWallet() { if (window.LRHome) LRHome.paint(); }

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
    const barV7 = $('boostBar') && $('boostBar').classList.contains('v7');
    if (state?.battle && n) {
      hc.classList.remove('digits'); hc.textContent = String(n);
    } else if (barV7 && ART.nodeImg('v7_ic_hammer')) {
      $('hammerIc').src = ART.nodeImg('v7_ic_hammer');
      if (ART.nodeImg('s0')) { hc.innerHTML = digitsHTML(n); hc.classList.add('digits'); }
      else { hc.classList.remove('digits'); hc.textContent = String(n); }
    } else if (b.classList.contains('painted')) {
      $('hammerIc').src = ART.nodeImg(hammerMode ? 'hhamon' : 'hham');
      hc.innerHTML = digitsHTML(n); hc.classList.add('digits');
    } else hc.textContent = '×' + n;
    if (!n && boostPending('hammer')) { hc.classList.remove('digits'); hc.textContent = '…'; }
  }
  $('btnHammer').onclick = () => useBoostSlot('hammer');
  // ---------- Etapa 1 (C): barra de reforços dentro da fase ----------
  // Ordem fixa: +3 movimentos, flecha, martelo (no meio), selo, orbe. Item que ainda não liberou aparece cinza com cadeado;
  // tocar mostra "Libera na fase X". Quem já tem unidades (comprou na loja) pode usar antes da fase, menos o martelo:
  // ele é o 1º a liberar (fase 3) e os martelos guardados antes disso (presente de lançamento, ticket, loja) só aparecem nessa hora.
  // lote 1 (18/12, crítica): martelo sai da fase 3 (prática sem dica) pra 6 e o +3 movimentos sai da 5 pra 14
  const BOOST_AT = { hammer: 6, lanca: 11, raiz: 16, tambor: 23, chuva: 32 };
  const BAR_ORDER = ['hammer', 'lanca', 'raiz', 'tambor', 'chuva'];
  const giftFlying = new Set();
  const boostReached = (k) => {
    const lv = typeof level !== 'undefined' ? level : null;
    const cur = Math.max(reached(), (lv && Number.isInteger(lv.id) && !lv.hard && !lv.weekly) ? lv.id : 0);
    return (typeof window !== 'undefined' && window.__lrForceReached != null ? window.__lrForceReached : cur) >= BOOST_AT[k];
  };
  function boostGifts() {
    if (!save.boostGift) save.boostGift = {};
    return save.boostGift;
  }
  const boostGiftDue = (k) => boostReached(k) && !boostGifts()[k];
  const boostOpen = (k) => !!boostGifts()[k] && !giftFlying.has(k);
  const boostBarOff = () => scene !== 'play' || !level || !state || !!(level.weekly || level.hard || level.run || level.rescue || level.puzzle || (level.hook && f1UmaOn())) || document.documentElement.classList.contains('f1-ativa');
  const boostLockText = (k) => T('item.' + k) + ': ' + T('boost.at', { n: BOOST_AT[k] });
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
    // prateleira v7 (prévia 14/12): botões pintados, selo de quantidade (ou "+"), cadeado novo
    if (V7.done && ART.nodeImg('v7_prateleira') && !bar.classList.contains('v7')) {
      bar.classList.add('v7');
      bar.style.setProperty('--v7-shelf', 'url(' + ART.nodeImg('v7_prateleira') + ')');
      bar.style.setProperty('--v7-btn', 'url(' + (ART.nodeImg('v7_bbtn') || '') + ')');
      bar.style.setProperty('--v7-badge', 'url(' + (ART.nodeImg('v7_seloq') || '') + ')');
      bar.style.setProperty('--v7-mais', 'url(' + (ART.nodeImg('v7_selomais') || '') + ')');
      bar.style.setProperty('--v7-lock', 'url(' + (ART.nodeImg('v7_cadeado') || '') + ')');
      bar.querySelectorAll('.bb-slot').forEach((b) => {
        const k = b.dataset.k, ic = b.querySelector('.bb-ic');
        const it = SHOP.find((x) => x.id === k);
        if (!it?.img && k !== 'hammer' && k !== 'raiz' && ic && ART.nodeImg('v7_ic_' + k)) ic.src = ART.nodeImg('v7_ic_' + k); // foguete, bomba e bola usam it.img
        const lk = b.querySelector('.bb-lock');
        if (lk && ART.nodeImg('v7_cadeado')) lk.src = ART.nodeImg('v7_cadeado');
      });
      if (ART.nodeImg('v7_ic_hammer')) { $('hammerIc').src = ART.nodeImg('v7_ic_hammer'); nodeImgObj('v7_ic_hammer'); }
      const hlk = $('btnHammer') && $('btnHammer').querySelector('.bb-lock');
      if (hlk && ART.nodeImg('v7_cadeado')) hlk.src = ART.nodeImg('v7_cadeado');
    }
    bar.classList.add('v2-bar');
    let firstGuideSlot = null;
    bar.querySelectorAll('.bb-slot').forEach((b) => {
      const k = b.dataset.k, open = boostOpen(k), n = save.items[k] || 0, nEl = b.querySelector('.bb-n');
      b.hidden = false;
      b.classList.toggle('locked', !open);
      b.classList.toggle('empty', open && !n);
      b.classList.toggle('on', activeBooster === k);
      const needGuide = open && n > 0 && !(save.boostUsed && save.boostUsed[k]);
      b.classList.toggle('first-glow', needGuide && !activeBooster);
      if (needGuide && !firstGuideSlot) firstGuideSlot = b;
      nEl.hidden = !open;
      if (open) { b.removeAttribute('aria-disabled'); b.setAttribute('aria-label', T('item.' + k) + ' ×' + n); }
      else { b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-label', boostLockText(k)); }
      if (open) {
        const label = n > 0 ? String(n) : boostPending(k) ? '…' : '+';
        if (state?.battle) {
          delete nEl.dataset.n;
          nEl.classList.remove('digits');
          nEl.textContent = label;
        } else if (nEl.dataset.n !== label) {
          nEl.dataset.n = label;
          if (n > 0 && b.classList.contains('painted') && ART.nodeImg('s0')) { nEl.innerHTML = digitsHTML(n); nEl.classList.add('digits'); }
          else { nEl.classList.remove('digits'); nEl.textContent = label; }
        }
      }
    });
    const hb = $('btnHammer'), hOpen = boostOpen('hammer'), hn = save.items.hammer || 0;
    hb.hidden = false;
    hb.classList.toggle('locked', !hOpen);
    hb.classList.toggle('empty', hOpen && !hn);
    hb.classList.toggle('on', activeBooster === 'hammer');
    const hGuide = hOpen && hn > 0 && !(save.boostUsed && save.boostUsed.hammer);
    hb.classList.toggle('first-glow', hGuide && !activeBooster);
    if (hGuide && !firstGuideSlot) firstGuideSlot = hb;
    $('hammerCount').hidden = !hOpen;
    if (hOpen && hn === 0) { $('hammerCount').classList.remove('digits'); $('hammerCount').textContent = boostPending('hammer') ? '…' : '+'; }
    if (hOpen) { hb.removeAttribute('aria-disabled'); hb.setAttribute('aria-label', T('item.hammer') + ' ×' + hn); }
    else { hb.setAttribute('aria-disabled', 'true'); hb.setAttribute('aria-label', boostLockText('hammer')); }
    bar.hidden = off;
    updateBoostGuideHand(firstGuideSlot && !activeBooster && !off && !busy && !modalOpen() ? firstGuideSlot : null);
    updateBoostHint();
  }
  function updateBoostGuideHand(slotEl) {
    let h = document.getElementById('v2HandGuide');
    if (!slotEl || calm()) { if (h) h.remove(); return; }
    const r = slotEl.getBoundingClientRect();
    if (!r.width) { if (h) h.remove(); return; }
    if (!h) {
      h = document.createElement('div'); h.id = 'v2HandGuide'; h.className = 'v2-hand-guide'; h.setAttribute('aria-hidden', 'true');
      h.innerHTML = '<svg viewBox="0 0 64 72"><defs><linearGradient id="lrGoldPtr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff6c4"/><stop offset="42%" stop-color="#eab342"/><stop offset="100%" stop-color="#8b5211"/></linearGradient><linearGradient id="lrStonePtr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4e4033"/><stop offset="100%" stop-color="#1e1610"/></linearGradient><radialGradient id="lrJadePtr" cx="45%" cy="35%" r="60%"><stop offset="0%" stop-color="#b8ffea"/><stop offset="55%" stop-color="#38c49a"/><stop offset="100%" stop-color="#145c47"/></radialGradient></defs><path d="M32 68 L10 38 L21 38 L21 10 C21 6 25 4 32 4 C39 4 43 6 43 10 L43 38 L54 38 Z" fill="url(#lrStonePtr)" stroke="url(#lrGoldPtr)" stroke-width="4" stroke-linejoin="round"/><path d="M32 61 L16 40 L25 40 L25 12 L39 12 L39 40 L48 40 Z" fill="url(#lrGoldPtr)" stroke="#2c1907" stroke-width="1.8" stroke-linejoin="round"/><polygon points="32,18 38,26 32,34 26,26" fill="url(#lrJadePtr)" stroke="#241608" stroke-width="1.6"/></svg>';
      document.body.appendChild(h);
    }
    h.style.left = Math.round(r.left + r.width / 2) + 'px';
    h.style.top = Math.round(r.top - 52) + 'px';
  }
  function updateBoostHint() {
    let el = document.getElementById('v2BoostHint');
    if (!activeBooster || scene !== 'play' || modalOpen()) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'v2BoostHint'; el.className = 'v2-boost-hint'; document.body.appendChild(el); }
    el.textContent = T('item.' + activeBooster) + ' · ' + T('boost.cancelHint');
    el.style.top = Math.max(8, oy - 34) + 'px';
  }
  function cancelBooster() {
    if (!activeBooster) return;
    activeBooster = null; hammerMode = false; boostHover = null;
    Sound.play('click'); updateHammerBtn();
  }
  function useBoostSlot(k) {
    if (scene !== 'play' || !state || boostBarOff()) return;
    if (!boostOpen(k)) { if (!giftFlying.has(k)) { Sound.play('click'); showPraise(boostLockText(k), 'info'); } return; }
    if (busy || battleTrans || LR.isWon(state) || state.moves <= 0) return;
    if (activeBooster === k) { cancelBooster(); return; }
    if (!(save.items[k] > 0) && boostPending(k)) { boostNotice(0); cloudPush(true); return; }
    if (!(save.items[k] > 0)) { activeBooster = null; hammerMode = false; Sound.play('click'); openBoostBuy(k); return; }
    Sound.play('click');
    activeBooster = k;
    hammerMode = k === 'hammer';
    boostHover = null;
    updateHammerBtn();
  }
  async function confirmBooster(k, c) {
    if (!state || busy || !(save.items[k] > 0)) { cancelBooster(); return; }
    if (k === 'hammer') {
      const hp = state.grid[c[1]][c[0]];
      if (!hp || hp.kind === 'artifact' || hp.kind === 'cart') { cancelBooster(); return; }
    }
    activeBooster = null; hammerMode = false; boostHover = null;
    save.boostUsed = Object.assign({}, save.boostUsed, { [k]: 1 });
    if (k === 'hammer') { updateHammerBtn(); await useHammer(c); return; }
    save.items[k]--; runStats.items = true; persist(); updateHammerBtn();
    proof.items.push({ k, at: weeklyReplay.length, c: [c[0], c[1]] });
    busy = true; praiseLevel = 0;
    if (k === 'lanca') {
      const row = c[1];
      v2FxList.push({ kind: 'lanca', row, t0: now, dur: calm() ? 0.15 : 0.5 });
      Sound.play('spear'); triggerComboShake(3, 0.18);
      for (let x = 0; x < state.W; x++) sparks(x, row, 4, '#56f0c4');
      await wait(calm() ? 0.12 : 0.35);
      const hits = [];
      for (let x = 0; x < state.W; x++) if (LR.inside(state, x, row)) hits.push({ x, y: row, src: 'blast' });
      if (state.battle) await launchBattleSpark(c[0], row, 'joia', 0);
      await play(LR.resolve(state, { hits }));
    } else if (k === 'raiz') {
      const col = c[0];
      const drill = state.battle && useActors && !calm();
      const fx = state.battle ? null : await ensureSerpenteFx();
      if (drill) {
        const board = state, hits = [];
        v2FxList.push({kind:'broca', drill:new B.Broca(cellX(col),cellY(board.H),cs), t0:now, dur:.22 + (board.H + 2) * .078});
        Sound.play('root');
        await wait(.22);
        for (let y = board.H - 1; y >= 0; y--) {
          await wait(.078);
          if (board !== state || scene !== 'play') return;
          if (!LR.inside(board,col,y)) continue;
          hits.push({x:col,y,src:'blast'});
          const piece = board.grid[y][col];
          if (piece) V(piece,col,y).a = 0;
          sparks(col,y,4,'#ffd370'); Sound.play('pop');
        }
        await launchBattleSpark(col,0,'joia',0);
        if (board !== state || scene !== 'play') return;
        await play(LR.resolve(board,{hits}));
      } else if (fx) {
        const S = Math.max(64, Math.ceil(cs * dpr));
        const colImgs = [];
        for (let y = 0; y < state.H; y++) {
          const p = state.grid[y] && state.grid[y][col];
          colImgs[y] = (p && p.kind === 'gem') ? rapida(ART.pieceSprite(p, S, 0)) : null;
        }
        const eatenHits = [];
        let refillProm = null;
        Sound.play('root');
        await new Promise((done) => {
          fx.play({
            col,
            rows: state.H,
            boardX: ox,
            boardY: oy,
            cellSize: cs,
            gemImage: (row) => colImgs[row] || null,
            onHideGem: (row) => {
              const p = state.grid[row] && state.grid[row][col];
              if (p) { const v = V(p, col, row); v.a = 0; }
            },
            onEaten: (row) => {
              if (row < state.H && LR.inside(state, col, row)) {
                eatenHits.push({ x: col, y: row, src: 'blast' });
                Sound.play('pop');
              }
            },
            onShake: (px, dur) => triggerComboShake(px, dur),
            onRefill: () => {
              const hits = eatenHits.length ? eatenHits : [];
              if (!hits.length) for (let y = 0; y < state.H; y++) if (LR.inside(state, col, y)) hits.push({ x: col, y, src: 'blast' });
              refillProm = (async () => {
                if (state.battle) await launchBattleSpark(col, c[1], 'joia', 0);
                await play(LR.resolve(state, { hits }));
              })();
            },
            onDone: () => done(),
          });
        });
        if (refillProm) await refillProm;
      } else {
        const hits = [];
        for (let y = 0; y < state.H; y++) if (LR.inside(state, col, y)) hits.push({ x: col, y, src: 'blast' });
        if (state.battle) await launchBattleSpark(col, c[1], 'joia', 0);
        await play(LR.resolve(state, { hits }));
      }
    } else if (k === 'tambor') {
      v2FxList.push({ kind: 'tambor', t0: now, dur: calm() ? 0.2 : 1.0 });
      [0, 0.25, 0.5].forEach((dt0) => later(calm() ? 0 : dt0, () => { Sound.play('drum'); triggerComboShake(3, 0.12); }));
      const prevPos = new Map();
      for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) { const p = state.grid[y][x]; if (p) prevPos.set(p.id, [x, y]); }
      await wait(calm() ? 0.1 : 0.45);
      LR.tamborShuffle(state);
      const proms = [];
      for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
        const p = state.grid[y][x]; if (!p) continue;
        const from = prevPos.get(p.id) || [x, y];
        const v = V(p, from[0], from[1]);
        if (!calm()) proms.push(anim(0.55, (e) => { v.x = from[0] + (x - from[0]) * e; v.y = from[1] + (y - from[1]) * e - Math.sin(Math.PI * e) * 0.65; }, 'inout'));
        else { v.x = x; v.y = y; }
      }
      await Promise.all(proms);
    } else if (k === 'chuva') {
      const targets = LR.chuvaTargets(state);
      const hits = [];
      const seen = new Set();
      for (let i = 0; i < targets.length; i++) {
        const tg = targets[i];
        const delay = calm() ? 0 : i * 0.2;
        v2FxList.push({ kind: 'pedra', x: tg.x, y: tg.y, t0: now + delay, dur: calm() ? 0.15 : 0.42 });
        later(delay + (calm() ? 0.05 : 0.32), () => { Sound.play('meteor'); triggerComboShake(6, 0.25); fire(tg.x, tg.y, 16); ring(tg.x, tg.y, 'rgba(255,140,40,0.95)', 1.8); });
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = tg.x + dx, ny = tg.y + dy, key = ny * state.W + nx;
          if (LR.inside(state, nx, ny) && !seen.has(key)) { seen.add(key); hits.push({ x: nx, y: ny, src: 'blast' }); }
        }
      }
      await wait(calm() ? 0.2 : 0.95);
      if (state.battle) {
        await Promise.all(targets.map((tg, i) => launchBattleSpark(tg.x, tg.y, 'especial', i * 0.08)));
      }
      await play(LR.resolve(state, { hits }));
    }
    await afterMove();
  }
  // loja nova: reforço avulso só se compra aqui, com moedas, durante a fase
  function openBoostBuy(k) {
    const it = SHOP.find((x) => x.id === k);
    if (!it || modalOpen()) return;
    hammerMode = false; updateHammerBtn();
    const card = openModal(
      '<h2 class="plaque-title">' + LRShop.t(I18N.lang, 'buy') + '</h2><div class="orn"><i></i></div>' +
      '<div class="bb-buy-art"><img alt="" src="' + boostImg(it, 128) + '"><b>×1</b></div>' +
      '<div class="moves-line">' + T('item.' + k) + '</div>' +
      '<div class="wallet"><img class="coin" alt="" src="' + COIN_IMG + '"><b>' + nf(save.coins) + '</b></div>' +
      '<div class="btns"><button class="btn stack" id="mBuyBoost" type="button" aria-label="' + T('shop.buy') + ' ' + it.price + ' ' + T('shop.coins') + '">' + T('shop.buy') +
      '<span class="sub"><img class="coin" alt="" src="' + COIN_IMG + '">' + nf(it.price) + '</span></button>' +
      '<button class="btn dark small" id="mBack" type="button">' + LRShop.t(I18N.lang, 'cancel') + '</button></div>');
    card.classList.add('boost-buy');
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); };
    card.querySelector('#mBuyBoost').onclick = () => {
      const miss = it.price - save.coins;
      if (miss > 0) { closeModal(); openShop(() => openBoostBuy(k), 'coins', miss); return; }
      if (save.boostLocal) {
        if (!cloud || boostPending(k)) { boostNotice(0); if (cloud) cloudPush(true); return; }
        if (!reserveBoost(it, rectOf(card.querySelector('.bb-buy-art img')))) { boostNotice(2); return; }
        track('boost_buy', { item: k, level: Number.isInteger(level && level.id) ? level.id : 0 });
        closeModal(); Sound.play('click'); renderHUD(); updateHammerBtn(); cloudPush(true);
        return;
      }
      save.coins -= it.price; giftFlying.add(k); save.items[k] = (save.items[k] || 0) + 1;
      LR.iconsSync(save, { shop: 1 }); persist(); // quem já comprou algo fica com a Loja à mão
      track('boost_buy', { item: k, level: Number.isInteger(level && level.id) ? level.id : 0 });
      const src = rectOf(card.querySelector('.bb-buy-art img'));
      closeModal(); Sound.play('chest'); renderHUD();
      flyToSlot(k, boostImg(it, 80), src, 1, () => { giftFlying.delete(k); if (k === 'hammer') updateHammerBtn(); else paintBoostBar(); Sound.play('star'); });
    };
  }
  // ---------- Etapa 1 (B): "Novo reforço desbloqueado!" ----------
  // Na 1ª fase em que o item libera: raios girando, painel de ouro com o item grande, nome e x3. Tocar resgata
  // 3 unidades grátis, que voam até o espaço do item na barra (o espaço só destrava quando elas chegam).
  const BOOST_GIFT = 3;
  const boostGiftNext = () => (boostBarOff() ? null : BAR_ORDER.find((k) => boostGiftDue(k)) || null);
  // 19/12 (Crítico): um card só com todos os reforços devidos, e só antes da 1ª jogada da fase.
  // A arte é a mesma da barra (v7, com alpha); a ix* tem fundo preto e virava um quadrado voando sobre o tabuleiro.
  const boostImg = (it, size) => (it && it.img) || (V7.done && it && ART.nodeImg('v7_ic_' + it.id)) || itemImg(it, size);
  function showBoostGift(done) {
    const ks = boostGiftNext() && !(state.moves < level.moves) ? BAR_ORDER.filter(boostGiftDue) : [];
    if (!ks.length) { if (done) done(); return; }
    if (document.querySelector('.bg-ovl')) return;
    const its = ks.map((k) => SHOP.find((x) => x.id === k)), wasBusy = busy;
    const isVet = ks.length > 1;
    busy = true;
    const ovl = document.createElement('div');
    ovl.className = 'bg-ovl'; ovl.setAttribute('role', 'dialog'); ovl.setAttribute('aria-modal', 'true'); ovl.setAttribute('aria-label', T(isVet ? 'boost.vetTitle' : 'boost.new'));
    ovl.innerHTML = '<h2 class="bg-title">' + T(isVet ? 'boost.vetTitle' : 'boost.new') + '</h2>' +
      '<div class="bg-stage"><img class="bg-rays" alt="" src="assets/ui-lr/reforco/popup-raios-1024.webp"><img class="bg-panel" alt="" src="assets/ui-lr/reforco/popup-painel-ouro.webp">' +
      (its.length > 1 ? '<div class="bg-many">' + its.map((it) => '<span><img class="bg-item" alt="" src="' + boostImg(it, 128) + '"><b>x' + BOOST_GIFT + '</b></span>').join('') + '</div></div>'
        : '<img class="bg-item" alt="" src="' + boostImg(its[0], 128) + '"><b class="bg-x">x' + BOOST_GIFT + '</b></div>') +
      '<p class="bg-name">' + ks.map((k) => T('item.' + k)).join(' · ') + '</p>' +
      '<p class="bg-desc" style="max-width:300px;margin:4px auto 10px;color:#f7f2e4;font-size:13px;text-align:center">' + (isVet ? T('boost.vetBody') : T('boost.desc.' + ks[0])) + '</p>' +
      '<button type="button" class="btn bg-claim">' + T('boost.claim') + '</button>';
    document.body.appendChild(ovl);
    Sound.play('chest');
    setTimeout(() => { const b = ovl.querySelector('.bg-claim'); if (b) b.focus({ preventScroll: true }); }, 60);
    let claimed = false;
    ovl.onclick = () => {
      if (claimed) return; claimed = true;
      Sound.play('click');
      // grava já (não perde o prêmio se o app fechar no meio do voo); o espaço continua travado até os itens chegarem
      for (const k of ks) {
        giftFlying.add(k);
        save.items[k] = (save.items[k] || 0) + BOOST_GIFT; boostGifts()[k] = 1;
        track('boost_unlock', { item: k, level: Number.isInteger(level && level.id) ? level.id : 0 });
      }
      persist();
      const srcs = [...ovl.querySelectorAll('.bg-item')].map(rectOf);
      let left = ks.length;
      const finish = (k) => async () => {
        const slot = boostSlotEl(k);
        await openPadlock(slot);
        giftFlying.delete(k); if (k === 'hammer') updateHammerBtn(); else paintBoostBar(); // martelo: o contador mora no próprio botão
        if (slot && slot.animate && !calm()) slot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.34,1.5,.64,1)' });
        Sound.play('star');
        if (--left) return;
        busy = wasBusy;
        if (done) done();
      };
      if (ovl.animate && !calm()) ovl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => ovl.remove();
      else ovl.remove();
      ks.forEach((k, i) => flyToSlot(k, boostImg(its[i], 80), srcs[i], BOOST_GIFT, finish(k)));
    };
  }
  // item 23: o cadeado do espaço abre com brilho (a argola sobe e gira, o corpo cai) e só então o reforço aparece
  function openPadlock(slot) {
    if (!slot || !slot.animate || calm() || !slot.classList.contains('locked')) return Promise.resolve();
    const fx = document.createElement('span'); fx.className = 'bb-abre'; fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<i class="bb-luz"></i><i class="bb-arg"></i><i class="bb-corpo"></i>';
    slot.appendChild(fx); slot.classList.add('abrindo');
    Sound.play('create');
    const go = (sel, k, o) => fx.querySelector(sel).animate(k, Object.assign({ duration: 620, fill: 'both', easing: 'ease-in-out' }, o));
    go('.bb-luz', [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.25)', offset: 0.45 }, { opacity: 0, transform: 'scale(1.7)' }]);
    go('.bb-arg', [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-14%) rotate(0)', opacity: 1, offset: 0.35 }, { transform: 'translate(10%,-20%) rotate(32deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(14%,-30%) rotate(40deg)', opacity: 0 }]);
    const a = go('.bb-corpo', [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'translateY(24%) scale(.8)', opacity: 0 }]);
    return new Promise((ok) => { const end = () => { fx.remove(); slot.classList.remove('abrindo'); ok(); }; a.onfinish = end; setTimeout(end, 900); });
  }
  const boostSlotEl = (k) => (k === 'hammer' ? $('btnHammer') : document.querySelector('#boostBar [data-k="' + k + '"]'));
  // n cópias do ícone saem do item grande e pousam no espaço da barra, uma atrás da outra
  function flyToSlot(k, img, src, n, done) {
    const slotEl = boostSlotEl(k);
    if (slotEl) { slotEl.hidden = false; const bar = $('boostBar'); if (bar) bar.hidden = false; }
    const dst = rectOf(slotEl);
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
        { duration: 600, delay: i * 110, easing: 'cubic-bezier(.5,.05,.35,1)', fill: 'both' }).onfinish = end;
      setTimeout(end, 1300 + i * 140);
    }
  }
  async function useHammer(c) {
    proof.items.push({ k: 'hammer', at: weeklyReplay.length, c: [c[0], c[1]] });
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
  let proof = { seed: 0, items: [], boosts: [], plus5: 0, clocks: 0, open: false };
  // 1.84: avisa o ranking de cada fase vencida no Normal (o envio fica na fila se estiver sem rede)
  function sendLevelWin(id) {
    if (window.LR_TESTE || !Number.isInteger(id) || level.rescue || level.run || level.weekly || !Records.levelWin) return;
    const moves = weeklyReplay.slice(0, 400);
    const plus3 = proof.boosts.filter((k) => k === 'moves').length + proof.items.filter((i) => i.k === 'moves').length;
    Records.levelWin({
      matchId: Records.newId(), // um por partida vencida: a Guilda conta cada vitória uma vez só
      level: id, era: save.era, seed: proof.seed, moves,
      hookMoves: moves.length ? undefined : Math.max(1, Math.min(80, level.moves + 3 * plus3 + 5 * proof.plus5 - (runStats.left || 0))),
      items: proof.items.slice(0, 60), boosts: proof.boosts.slice(0, 8),
      extras: { plus3, plus5: proof.plus5, clocks: Math.min(60, proof.clocks) },
    });
  }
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
  function syncWorldProgress() {
    if (cloud) cloudPush(true);
    else Records.worldRanking(save, { progressOnly: true }).catch(() => {});
  }
  async function syncRanking() {
    try {
      if (cloud) { await cloudPush(true); await Records.identity(); }
      await Records.syncAvatar(save.avatar);
      Records.flushWins?.();
      if (Records.syncPf) {
        const pf = pfData();
        if (pfChosen(pf)) await Records.syncPf(+pf.av);
      }
      // A conta pode ter sido vinculada por identity() depois do primeiro envio do save.
      if (!window.LR_TESTE) Records.worldRanking(save, { progressOnly: true }).catch(() => {});
    } catch (e) {}
  }
  // fase Difícil: duas abas, Semanal (reseta toda segunda) e Total (recordista de todos os tempos)
  function loadLevelBoards(card, id, weeklyPromise, week) {
    const box = card.querySelector('.weekly-list');
    if (!box) return;
    const rows = { week: null, all: null };
    const shownWeek = week || Records.week();
    let tab = 'week';
    const fmt = (n) => fmtNum(n);
    // abas montadas uma vez só: o brilho (pill) desliza até a aba ativa só com CSS (idea: transitions.dev "Tabs sliding"),
    // e só a lista troca. Assim a chegada do ranking Total não refaz a animação da lista Semanal.
    box.innerHTML = '<div class="rank-tabs" data-on="week" role="tablist"><span class="rk-pill" aria-hidden="true"></span>' +
      '<button type="button" role="tab" data-tab="week" class="on" aria-selected="true">' + T('records.tabWeek') + '</button>' +
      '<button type="button" role="tab" data-tab="all" aria-selected="false">' + T('records.tabAll') + '</button></div><div class="rk-body"></div>';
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
  const isNewPlayer = () => reached() <= 1 && !(save.stars || {})[1];
  const needsFirstEntry = () => nextLevel() === 1 && (!save.introSeen || isNewPlayer());
  const festaDue = () => LR.welcomeDue(save, localDay()) || (localDay() <= LR.WELCOME.until && !popHidden('festa'));
  const homeVisible = () => scene === 'menu' && !startingLevel && !wiping && !$('screen-menu').hidden && !$('loading');
  const popFree = () => homeVisible() && !document.hidden && !modalOpen() && !window.LRMapa?.isOpen() && !window.LRGuilda?.isOpen() && !(document.querySelector && document.querySelector('.v3-new-pop, .v3-area-pop'));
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
  let welcomeSync, welcomeTimer = 0;
  async function maybeWelcome() {
    if (scene === 'play') { welcomeHold = false; return; }
    // quem ainda não recebeu o presente e entra com Google: primeiro vê o que a nuvem sabe
    if (LR.welcomeDue(save, localDay())) await Promise.race([Promise.resolve(welcomeSync).catch(() => {}), new Promise((ok) => setTimeout(ok, 5000))]);
    if (scene === 'play') { welcomeHold = false; return; }
    let tries = 0;
    const tryShow = () => {
      welcomeTimer = 0;
      if (scene === 'play') { welcomeHold = false; return; }
      if (!festaDue()) return popQueueEnd();
      if (popFree() && !iconArriving()) return openWelcome();
      if (++tries < 40) welcomeTimer = setTimeout(tryShow, 700); else welcomeHold = false; // está jogando: fica para a próxima abertura
    };
    welcomeTimer = setTimeout(tryShow, 500);
  }
  function popQueueEnd() {
    welcomeHold = false;
    if (scene === 'menu' && !$('screen-menu').hidden) menuPops();
    else queueTicket();
  }
  function openWelcome() {
    if (scene === 'play' || !popFree()) { welcomeHold = false; return; }
    if (!festaDue()) return popQueueEnd();
    welcomeHold = true;
    popHide('festa'); // vista hoje
    const gift = LR.claimWelcome(save, Date.now()); // o presente continua o mesmo: uma vez só
    const novo = isNewPlayer();
    if (gift) { welcomeGift += LR.WELCOME.coins; keepSave(); cloudPush(true); paintWallet(); }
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
      // passa o valor escondido para o voo no mesmo instante: o saldo sobe só quando as moedas chegam
      if (gift && welcomeGift) { const n = welcomeGift; welcomeGift = 0; return gainFx('coins', n, from, 120, true); }
    };
    const next = (how) => {
      const flight = leave(how);
      if (flight) flight.then(popQueueEnd, popQueueEnd);
      else popQueueEnd();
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
      '<p class="prize-got">' + T(one ? 'prize.got.one' : 'prize.got', { n: p.diamonds * LR.DIAMOND_RATE }) + '</p>' +
      '<div class="btns"><button class="btn" id="mPrizeOk" type="button">' + T('prize.ok') + '</button></div>');
    card.classList.add('energy-card', 'prize-card');
    card.querySelector('#mPrizeOk').onclick = () => { Sound.play('click'); save.prizeSeen = p.week; persist(); const from = rectOf(card.querySelector('.prize-got')); closeModal(); gainFx('coins', p.diamonds * LR.DIAMOND_RATE, from, 120); };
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
      if (r.ok) { if (!window.LR_TESTE) syncWorldProgress(); return done(); }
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
  // Catálogo unificado (1..10): 1..8 do Perfil + 9=Preguiça e 10=Sapo do Ranking (sem repetir personagem).
  const PF_NAME_AT = 8, PF_AVS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const ANIMAL_PF = { arara: 2, macaco: 3, tucano: 4, preguica: 9, sapo: 10 };
  // 1 = Kai (padrão novo), 7 = padrão antigo: nenhum dos dois conta como escolha do jogador
  const PF_KAI = 1, pfChosen = (pf) => !!pf.avSet || (PF_AVS.includes(+pf.av) && +pf.av !== PF_KAI && +pf.av !== 7);
  function adoptRankAvatar(info) {
    const pf = pfData();
    if (pfChosen(pf)) return pf.av;
    const srvPf = info && PF_AVS.includes(+info.pf) ? +info.pf : 0;
    const picked = srvPf; // só o que o jogador escolheu; sem escolha fica o rosto do Kai
    if (picked && pf.av !== picked) {
      pf.av = picked;
      persist();
      if (window.LRHome) LRHome.paint();
    }
    return pf.av;
  }
  function pfData() {
    if (!save.pf || typeof save.pf !== 'object') save.pf = { av: PF_KAI, first: 0, boss: LEVELS.filter((L) => L.boss && save.stars[L.id] > 0).length, att: {}, nameAsked: 0 };
    if (!save.pf.att) save.pf.att = {};
    // quem nunca escolheu (padrão antigo ou bicho sorteado) passa a ter o rosto do Kai
    if (!save.pf.avSet && save.pf.av !== PF_KAI) {
      const auto = typeof Records !== 'undefined' && Records.getAutoAnimal ? ANIMAL_PF[Records.getAutoAnimal()] : 0;
      if (+save.pf.av === 7 || (auto && auto === +save.pf.av)) save.pf.av = PF_KAI;
    }
    return save.pf;
  }
  function chooseProfileAvatar(n, silent) {
    n = +n;
    if (!PF_AVS.includes(n)) return false;
    const pf = pfData();
    const changed = pf.av !== n || !pf.avSet;
    pf.av = n; pf.avSet = 1; persist();
    if (Records.setPf) Records.setPf(n);
    if (window.LRHome) LRHome.paint();
    if (changed && !silent) { Sound.play('create'); track('profile_avatar', { av: n }); }
    return changed;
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
  const pfSrc = (n, big) => {
    const id = PF_AVS.includes(+n) ? +n : 7;
    if (id === 9) return 'assets/ranking/preguica.webp';
    if (id === 10) return 'assets/ranking/sapo.webp';
    return 'assets/ui-lr/perfil/avatar-0' + id + '-' + (big ? 256 : 128) + '.webp';
  };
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
      if (r.ok) { if (!window.LR_TESTE) syncWorldProgress(); Sound.play('create'); track('profile_name_set', {}); return finish(); }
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
    // 15/12 (Moa): sem botão Campeões; 10 avatares unificados (Perfil + Ranking).
    const card = openModal(
      '<h2 class="plaque-title">' + T('pf.title') + '</h2><div class="orn"><i></i></div>' +
      '<div class="pf-head">' + pfFace(pf.av, 'big') + '<div class="pf-who"><b>' + esc(Records.getName() || T('pf.noname')) + '</b>' +
      '<button type="button" class="pf-rename" id="pfRename">' + T('pf.rename') + '</button></div></div>' +
      '<h3 class="sp-sec">' + T('pf.avatar') + '</h3><div class="pf-grid">' +
      PF_AVS.map((n) => '<button type="button" class="pf-pick' + (n === pf.av ? ' on' : '') + '" data-av="' + n + '" aria-pressed="' + (n === pf.av) + '" aria-label="' + T('pf.av', { n }) + '">' + pfFace(n) + '</button>').join('') + '</div>' +
      '<div class="btns"><button class="btn dark small" id="pfClose" type="button">' + T('close') + '</button></div>');
    card.classList.add('pf-card');
    // 11/12 (Moa): joias e iniciais como foto saíram do perfil; a foto é só o avatar unificado (pf.av).
    card.querySelectorAll('.pf-pick').forEach((b) => {
      b.onclick = () => {
        const n = +b.dataset.av;
        if (!chooseProfileAvatar(n)) return;
        card.querySelectorAll('.pf-pick').forEach((o) => { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); });
        card.querySelector('.pf-head .pf-pic').src = pfSrc(n, true);
        showPraise(T('pf.av.set'), 'info');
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
  const myAv = () => (PF_AVS.includes(+pfData().av) ? +pfData().av : PF_KAI);
  const avatarHTML = (me, cls, pf) => pfFace(me ? myAv() : (PF_AVS.includes(+pf) ? +pf : 7), cls);
  const medalHTML = (pos) => (pos <= 3 ? '<i class="medal m' + pos + '">' + pos + '</i>' : '<i class="rk-pos">' + pos + '</i>');
  const flagHTML = (cc) => {
    if (!/^[A-Z]{2}$/.test(cc || '')) return '';
    let nm = cc; try { nm = new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' }).of(cc); } catch (e) {}
    return '<div class="pf-flag"><span>' + String.fromCodePoint(...[...cc].map((ch) => 127397 + ch.charCodeAt(0))) + '</span> ' + esc(nm) + '</div>';
  };
  const posHTML = (i) => (i < 3 ? medalHTML(i + 1) : '<i class="rk-pos">' + (i + 1) + '</i>');
  function openChampions() {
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
        '<div class="sp-list ch-list"><div class="weekly-status">' + SPIN + T('weekly.loading') + '</div></div>');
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
            '<span class="ch-n"><strong>' + nf(p.points) + '</strong><small>' + T('champ.unit') + '</small></span></button></li>').join('') + '</ol>';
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
            avatarHTML(isMeRow(p, me), 'ch-av', p.pf) + '<span class="ch-name"><b>' + esc(p.name) + '</b></span><span class="ch-n"><strong>' + nf(p.score) + '</strong></span></div></li>').join('') + '</ol>';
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
  const nf = (n) => fmtNum(n);
  function showWeekly() {
    Ads.gameplay(false);
    finishRun('win', { value: state.score });
    const sc = Math.max(0, Math.floor(state.score)), L = level;
    Sound.play('win'); buzz([30, 60, 30, 60]);
    const card = openModal(
      '<div class="eyebrow">' + T('weekly.week', { d: weeklyDate(L.week) }) + '</div><h2 class="metal">' + T('weekly.title') + '</h2><div class="orn"><i></i></div>' +
      '<div class="daily-score">' + fmtNum(sc) + '</div>' +
      '<div class="moves-line">' + T('weekly.score', { n: fmtNum(sc) }) + '</div>' +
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
  const templeOpen = () => reached() > TEMPLE_AT;
  // Etapa 1 (F): recurso travado aparece com cadeado e "Alcance a Fase X para desbloquear ___!".
  // X = a fase seguinte à que libera (o recurso abre quando o jogador chega nela)
  const reachAt = (at) => at + 1;
  const lockText = (k, at) => T('lock.' + k, { n: reachAt(at) });
  // Relíquias (Códice): abrem depois do primeiro chefe que guarda relíquia
  const relicsAt = () => Math.min(...relicLevels().map((L) => L.id));
  const relicsOpen = () => reached() > relicsAt();
  function paintMenu() {
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
    const adPrivacy = $('adPrivacy');
    if (adPrivacy) adPrivacy.hidden = !Ads.privacyRequired();
    for (const [id, on, key] of [['btnSfx', Sound.sfx, 'menu.sound'], ['btnMusic', Sound.music, 'menu.music']]) {
      const b = $(id); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', T(key) + ': ' + T(on ? 'on' : 'off')); b.title = T(key);
    }
    $('btnPause').setAttribute('aria-label', T('pause'));
    $('btnHammer').setAttribute('aria-label', T('item.hammer'));
    paintAccount();
    // o Templo abre ao passar da fase dele; quem viu o cadeado recebe o aviso uma vez
    if (!templeOpen()) { if (!save.templeLockSeen) { save.templeLockSeen = true; persist(); } }
    else if (!save.templeFreed) {
      const seen = save.templeLockSeen; save.templeFreed = true; persist();
      if (seen && scene === 'menu' && !(save.marks || {})[TEMPLE_AT]) showPraise(T('temple.unlocked'), 'info'); // quem já viu o popup não recebe de novo
    }
    if (window.LRHome) LRHome.paint();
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
      gainFx('coins', p.coins, from, 200);
      Sound.play('create'); paintMenu(); openRelics();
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
  const chalOpen = (k) => reached() >= CHAL[k].fase || !!(save.chalBought || {})[k];
  const chalRecord = (k) => (k === 'exp' ? T('chal.best.exp', { n: save.expBest || 0 }) : k === 'rush' ? T('chal.best.rush', { n: Math.min(save.rushBest || 0, rushLevels().length), m: rushLevels().length }) : T(curseDoneThisWeek() ? 'chal.best.curseDone' : 'chal.best.curse', { c: CURSE_COINS + CURSE_DIAMONDS * LR.DIAMOND_RATE }));
  // missões do dia (data do aparelho, como a recompensa diária) e da semana (mesma semana dos rankings)
  const missionDay = () => String(drDayKey(new Date()));
  // 12/12 (Moa): as missões viraram a reforma do templo. Não conta mais progresso; o que já estava pronto
  // para resgatar é pago sozinho (LRMissions.claim só devolve uma vez)
  function settleMissions() {
    if (!window.LRMissions || !homeVisible()) return;
    const day = missionDay(), week = Records.week(), c0 = save.coins;
    let paid = 0;
    for (const m of LRMissions.list(save, day, week)) {
      const r = m.ready && LRMissions.claim(save, m.id, day, week);
      if (!r) continue;
      drGrant(r, 1); paid++;
      if (m.id === 'win2') premioEnergia('missao:' + day + ':' + m.id, 15);
    }
    if (!paid) return;
    homeGain.coins += Math.max(0, save.coins - c0);
    persist(); paintWallet(); flushHomeGain(); track('mission_claim', { result: 'auto' });
  }
  // o botão Missões abre a reforma do templo; a bolinha avisa que dá para restaurar uma peça
  function availableTemple() {
    const R = window.LRRestaurar;
    if (!R) return 0;
    // Ordem estrita: Área 1 -> Área 2 (Selva) -> Mundos seguintes; áreas bloqueadas nunca entram.
    const order = [1,...Object.keys(window.LR_RESTAURAR_DATA.areas)];
    for (const w of order) {
      const s = R.status(save, w);
      if (!s.soon && !s.locked && s.next >= 0) return s.falta === 0 ? w : 0;
    }
    return 0;
  }
  const canRestore = () => !!availableTemple();
  // Desafios saiu (Moa 18/12): paga o pendente e devolve os desbloqueios, uma vez; o ganho voa do meio até o saldo
  function settleRemovedRewards() {
    if (!homeVisible()) return;
    const chal = {};
    for (const k in CHAL) chal[k] = CHAL[k].cost;
    const checked = save.relicSettled;
    const got = LR.settleRemoved(save, { bosses: relicLevels().map((L) => L.id), relic: RELIC_COINS, altarStars: ALTAR_STARS, altar: ALTAR_COINS, chal });
    if (!got) { if (!checked) persist(); return; }
    homeGain.coins += got; persist(); paintWallet(); flushHomeGain();
    if (!afterRescueFlight) setTimeout(() => showPraise(T('rewards.settled', { c: got }), 'info'), 400);
  }
  // arte da tela Desafios ("diário de expedição", 28/11): assets/ui-lr/dz-*.webp
  const dz = (n) => 'assets/ui-lr/dz-' + n + '.webp';
  const CHAL_ART = { curse: 'faixa-maldicao', exp: 'faixa-expedicao', rush: 'faixa-chefes' };
  // 05/12 (Moa): o desafio da lava saiu da lista; o que o jogador ganhou nele continua no save
  function openChallenges() {
    const pend = relicPending();
    const old = $('modalCard').querySelector('.sp-list[data-chtab="chal"]'), keep = old && !$('modal').hidden ? old.scrollTop : 0;
    const rows = () => Object.keys(CHAL).map((k) => {
      const c = CHAL[k], open = chalOpen(k);
      const desc = k === 'curse' ? T('chal.curse.now', { c: T('curse.' + weekCurse().k) }) : T('chal.' + k + '.desc');
      const record = open ? chalRecord(k) : T('chal.unlock', { n: c.fase });
      return '<li class="chal chal-' + k + (open ? '' : ' locked') + '"><div class="chal-scene" style="background-image:url(' + dz(CHAL_ART[k]) + ')"></div>' +
        (open ? '' : '<img class="chal-lock" alt="" src="assets/ui-lr/cadeado.webp">') +
        '<div class="chal-txt"><b>' + T('chal.' + k) + '</b><span>' + desc + '</span></div>' +
        '<div class="chal-foot"><small>' + record + '</small>' +
        (open ? '<button class="chal-go" type="button" data-play="' + k + '">' + T('play') + '</button>'
          : '<button class="chal-go buy" type="button" data-buy="' + k + '"' + (save.coins < c.cost ? ' disabled' : '') + '><img class="coin" alt="' + T('shop.coins') + '" src="' + COIN_IMG + '">' + c.cost + '</button>') + '</div></li>';
    }).join('');
    const bal = fmtNum(gains.coins ? gains.coins.shown : save.coins);
    // topo igual ao do Ranking (v84): saldo, X e a faixa; #mBack segue sendo o alvo do Voltar do Android
    const card = openModal('<header class="rk-hud rk-fita"><div class="rk-saldo" role="img" aria-label="' + T('shop.coins') + ': ' + bal + '"><b' + (bal.length > 7 ? ' style="font-size:' + (27 / bal.length) + 'cqw"' : '') + '>' + bal + '</b></div>' +
      '<button type="button" class="rk-x" id="mBack" aria-label="' + T('close') + '"></button>' +
      '<h2 class="rk-titulo" aria-label="' + T('chal.title') + '"><svg viewBox="0 0 865 177" aria-hidden="true"><defs><path id="rkCurva" d="M 145 112 Q 432 66 720 112"/></defs><text text-anchor="middle"><textPath href="#rkCurva" startOffset="50%">' + T('chal.title') + '</textPath></text></svg></h2></header>' +
      '<div class="sp-list" data-chtab="chal"><ul class="chal-list">' + LRBalam.cartao() + LRCeleiro.cartao() + oncinhaCardHTML() + rows() + '</ul>' + (relicsOpen() ? '<button class="exp-relics" id="mRelics" type="button"><img alt="" src="' + dz('bau') + '"><span>' + T('relic.btn') + '</span>' + (pend.coins ? '<i class="ms-dot">!</i>' : '') + '</button>'
          : '<button class="exp-relics locked" id="mRelics" type="button" aria-disabled="true"><img alt="" src="assets/ui-lr/cadeado.webp"><span>' + T('relic.btn') + '<small>' + lockText('relics', relicsAt()) + '</small></span></button>') + '</div><nav class="lrw-nav"></nav>');
    card.classList.add('shop-page', 'exp-page', 'exp-chal');
    const list = card.querySelector('.sp-list');
    LRHome.screenNav(card.querySelector('.lrw-nav'), { ...homeState().labels, champions: LRRanking.title() }, 'challenges', (key) => {
      if (blockedNav(key)) return;
      Sound.play('click');
      if (key === 'challenges') list.scrollTop = 0;
      else if (key === 'shop') openShop(openChallenges);
      else { closeModal(); HOME_OPEN[key](); }
    });
    // nome longo encolhe até caber na faixa
    const tx = card.querySelector('.rk-titulo text'), fit = () => {
      tx.style.fontSize = '';
      for (let px = parseFloat(getComputedStyle(tx).fontSize); px > 22 && tx.getComputedTextLength() > 530; ) tx.style.fontSize = (px -= 1) + 'px';
    };
    fit(); if (document.fonts) document.fonts.ready.then(fit);
    if (!EXTRA.done) extraReady().then(() => { if (card.querySelector('[data-chtab]') && card.classList.contains('exp-page') && !$('modal').hidden) openChallenges(); });
    if (keep) list.scrollTop = keep;
    const blGo = card.querySelector('[data-balam]');
    if (blGo) blGo.onclick = () => { Sound.init(); Sound.play('click'); LRBalam.abre(); };
    const ceGo = card.querySelector('[data-celeiro]');
    if (ceGo) ceGo.onclick = () => { Sound.init(); Sound.play('click'); LRCeleiro.abre(); };
    const onGo = card.querySelector('[data-oncinha]');
    if (onGo) onGo.onclick = () => { Sound.init(); Sound.play('click'); startOncinha(); };
    card.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => { Sound.play('click'); closeModal(); startRun(b.dataset.play); }; });
    card.querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => {
      const k = b.dataset.buy, cost = CHAL[k].cost;
      if (save.coins < cost) return;
      save.coins -= cost; save.chalBought = save.chalBought || {}; save.chalBought[k] = 1; persist();
      Sound.play('create'); paintMenu(); openChallenges();
    }; });
    const relics = card.querySelector('#mRelics'); if (relics) relics.onclick = () => { Sound.play('click'); if (!relicsOpen()) return showPraise(lockText('relics', relicsAt()), 'info'); openRelics(); };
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
      if (!curseDoneThisWeek()) { save.curseWeek = Records.week(); run.coins += CURSE_COINS + CURSE_DIAMONDS * LR.DIAMOND_RATE; }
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
    persist();
    const type = run.type, stage = won ? run.stage : run.stage - 1, coins = run.coins;
    const card = openModal('<h2 class="plaque-title">' + T('chal.short.' + type) + '</h2><div class="orn"><i></i></div>' +
      '<p class="save-summary">' + (type === 'curse' ? T(won ? 'run.curse.won' : 'run.curse.lost') : T('run.result', { n: Math.max(0, stage) })) + (coins ? ' ' + T('run.coins', { c: coins }) : '') + '</p>' +
      '<div class="btns"><button class="btn" id="mAgain" type="button">' + T('retry') + '</button><button class="btn dark small" id="mBack" type="button">' + T('chal.btn') + '</button></div>');
    gainFx('coins', coins, card.querySelector('.save-summary'), 600);
    card.querySelector('#mAgain').onclick = () => { Sound.play('click'); closeModal(); Ads.interstitial(() => startRun(type), { level: 0, placement: 'run_again' }); };
    card.querySelector('#mBack').onclick = () => { Sound.play('click'); closeModal(); run = null; Ads.interstitial(() => wipe(() => { openMenu(); openChallenges(); }), { level: 0, placement: 'run_back' }); };
  }
  let menuReadySent = false;
  // 06/12 (Analista Oddloom, aprovado pelo Moa): quem vem do "Fazer o tutorial" da boas-vindas vê só as 3 páginas essenciais (3 joias, topo da tela, joia seta) e vai jogar;
  // Pular a antiga página 14, que ensinava a jogar fases vencidas no Difícil.
  const TUT_FULL = 15, TUT_SHORT = 3, TUT_OPTIONAL = 14, TUT_SKIP = 7;
  const tutSource = (idx) => idx >= 13 ? idx + 1 : idx;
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
    [[50.2,86.3,'tgl.records',88]],
    [[50,96.2,'tgl.cloud',80]],
  ];
  const tutState = { open: false, page: 0, completed: false, pushed: false, uiBound: false, preloaded: false, swipeX: 0, swipeY: 0, swiping: false };
  const tutImgSrc = (i) => 'assets/tutorial/p' + String(tutSource(i) + 1).padStart(2, '0') + '.webp';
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
    const sourcePage = tutSource(p) + 1;
    $('tutPageTitle').textContent = T('tg.' + sourcePage + '.t');
    $('tutPageBody').textContent = T('tg.' + sourcePage + '.d');
    mcTutorial(p, tutN());
    const imgEl = $('tutImg');
    imgEl.alt = T('tg.' + sourcePage + '.t');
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
    const go = toGame && isNewPlayer() ? playFirst : openMenu;
    const run = () => { if (fromPop || REDUCED) go(); else wipe(go); };
    run();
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
      window.LRMedicao?.mudou();
      $('hud').hidden = true; $('screen-menu').hidden = true;
      $('screen-tutorial').hidden = false;
        if (!tutState.pushed && history.pushState) {
        try { history.pushState({ lrTutorial: true }, ''); tutState.pushed = true; } catch (e) {}
      }
      renderTutPage(startPage, 0);
    };
    if (immediate) enter(); else wipe(enter);
  }
  function openMenu() {
    clearPlayOverlays();
    tutState.open = false;
    scene = 'menu'; state = null; updateHammerBtn();
    window.LRMedicao?.mudou();
    $('hud').hidden = true; if ($('screen-tutorial')) $('screen-tutorial').hidden = true; $('screen-menu').hidden = false;
    paintMenu();
    if (window.LRHome) LRHome.show();
    paintHomeEvents();
    flushHomeGain();
    showConversion();
    settleMissions();
    settleRemovedRewards();
    if (!menuReadySent) { menuReadySent = true; track('menu_ready'); }
    menuPops();
  }
  // diamantes antigos viraram moedas: aviso e voo até o saldo, uma única vez
  function showConversion() {
    const c = save.dconvShow;
    if (!c || !homeVisible()) return;
    delete save.dconvShow; save.dconvMsg = 1; persist();
    homeGain.coins += c; paintWallet(); flushHomeGain();
  }
  function openResetNotice() {
    save.resetSeen = 1; persist();
    const card = openModal('<h2 class="plaque-title">' + T('reset.title') + '</h2><div class="orn"><i></i></div><p class="save-summary">' + T('reset.msg') + '</p>' +
      '<div class="btns"><button class="btn" id="mResetOk" type="button">' + T('reset.ok') + '</button></div>');
    card.querySelector('#mResetOk').onclick = () => { Sound.init(); Sound.play('click'); closeModal(); menuPops(); };
  }

  function menuPops() {
    flushHomeGain();
    if (!popFree() || homePending() || ticketOpen() || welcomeHold) return;
    if (afterRescueFlight) { const show = afterRescueFlight; afterRescueFlight = null; return show(); }
    // Inclui quem voltou à Home já tendo vencido a fase, mas sem o primeiro carimbo.
    if (firstTicketDue()) return queueTicket();
    if (save.resetNotice && !save.resetSeen) return openResetNotice();
    if (isNewPlayer()) return;
    if (festaDue()) {
      welcomeHold = true;
      maybeWelcome();
      return;
    }
    if (typeof pendingAreaPopup !== 'undefined' && pendingAreaPopup && window.LRV3 && window.LRRestaurar) {
      pendingAreaPopup = false;
      const prog = LRHome.templeProgress(save);
      if (prog && prog.includes('/')) {
        const [done, total] = prog.split('/').map(Number);
        LRV3.showAreaProgressPopup({ title: T('v3.areaProgress'), subtitle: T('home.missions'), done, total, onClose: () => menuPops() });
        return;
      }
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
    if (homeVisible()) menuPops();
  });
  // Até a primeira vitória, Jogar volta direto à fase 1.
  let firstStarting = false;
  // 30/12: a escolha das joias saiu do caminho da fase 1 e mora nos Ajustes (saves antigos com gemChoice/homeLesson seguem válidos)
  let choiceLoading = false;
  function openJewelChoice() {
    if (!V7.gemsReady) {
      if (choiceLoading) return;
      choiceLoading = true;
      loadV7();
      withSpin(gemsReady, () => V7.p).then(() => { choiceLoading = false; if (homeVisible() && !modalOpen()) openJewelChoice(); });
      return;
    }
    const option = (key, label) => {
      const gems = ART.GEMS.slice(0,6).map((_,i) => '<img alt="" src="' + (ART.skinGem(i,key) || '') + '">').join('');
      const on = key === 'classic' ? !save.skins.gem : save.skins.gem === key;
      return '<button type="button" class="jewelOption" aria-pressed="' + on + '"><b>' + T(label) + '</b><span>' + gems + '</span></button>';
    };
    const card = openModal('<h2 class="plaque-title">' + T('gem.choose') + '</h2><div class="jewelRows">' +
      option('classic','codex.gem.classic') + option('realista','gem.old') +
      '</div><button type="button" class="jewelConfirm">' + T('gem.confirm') + '</button>');
    card.classList.add('jewelCard');
    const buttons = card.querySelectorAll('.jewelOption');
    let value; // sem toque numa opção, a skin em uso (até uma comprada) fica como está
    buttons.forEach((b,i) => { b.onclick = () => {
      value = i ? 'realista' : null;
      buttons.forEach(x => x.setAttribute('aria-pressed',String(x === b)));
      Sound.play('click');
    }; });
    card.querySelector('.jewelConfirm').onclick = () => {
      Sound.play('click');
      if (value !== undefined) useGemSkin(value);
      closeModal(); openSettings();
    };
  }
  // vídeo de abertura: só antes da primeira fase 1; se não der para tocar, a fase começa direto
  let introDone = null;
  // vídeos de chegada (Moa 19/12): um por mundo, uma vez. save.cena = maior mundo já resolvido.
  function cenaDue() {
    const nivel = save.unlocked || 1, w = LRHome.worldOf(nivel) + 1;
    // quem já estava no meio de um mundo quando isto chegou não revê; só vê quem está na 1ª fase dele
    if (save.cena == null) { save.cena = nivel === 1 || LRHome.worldOf(nivel - 1) + 1 < w ? w - 1 : w; persist(); }
    return w >= 2 && save.cena < w ? w : 0; // o mundo 1 toca antes da primeira fase (playFirst)
  }
  function maybeCena() {
    if (!window.LRHome || !popFree() || ticketOpen() || window.LRRanking?.isOpen?.() || window.LRRestaurar?.isOpen?.() || window.LRTemple?.isOpen?.()) return false;
    const w = cenaDue();
    if (!w) return false;
    playIntro(openMenu, w);
    return true;
  }
  // sem "cena" é o vídeo de abertura; com "cena" é o vídeo de chegada daquele mundo
  function playIntro(then, cena) {
    if (introDone) return;
    const box = $('intro'), v = $('introVideo'), skip = $('introSkip'), audio = $('introAudio');
    const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); // no app o arquivo vai junto
    const vista = () => (cena ? (save.cena || 0) >= cena : save.introSeen);
    if (vista()) return then();
    const seen = () => { if (vista()) return; if (cena) save.cena = cena; else save.introSeen = 1; persist(); };
    const src = cena ? 'assets/cenas/mundo' + cena + '.mp4' : 'assets/abertura/abertura.mp4';
    if (!box || !v || !v.canPlayType || !v.canPlayType('video/mp4') || (!native && navigator.onLine === false)) { seen(); return then(); }
    let timer = 0;
    // Android: o primeiro quadro pode demorar enquanto o WebView inicializa o decodificador.
    // O prazo só corre em primeiro plano e volta ao início se a mídia avançar.
    let lastTime = -1;
    const arm = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(() => end('timeout'), native ? 20000 : 6000);
    };
    const end = (how) => {
      if (introDone !== end) return;
      introDone = null; clearTimeout(timer);
      seen();
      v.onplaying = v.onended = v.onerror = v.onwaiting = v.ontimeupdate = v.onloadeddata = v.onloadedmetadata = v.onclick = skip.onclick = audio.onclick = null;
      document.removeEventListener('visibilitychange', visibility);
      v.pause(); v.removeAttribute('src'); v.load();
      box.hidden = true; delete box.dataset.preparing; Sound.resume();
      if (!cena) track('intro_end', { how });
      then();
    };
    introDone = end;
    scene = 'intro';
    window.LRMedicao?.mudou();
    skip.textContent = T('intro.skip'); skip.onclick = () => { end('skip'); Sound.play('click'); };
    // O WebView mostra seu próprio ícone de reprodução antes de decodificar o vídeo.
    box.dataset.preparing = '1';
    if (cena) box.dataset.cena = '1'; else delete box.dataset.cena;
    box.hidden = false; Sound.pause();
    v.muted = !Sound.sfx && !Sound.music;
    audio.hidden = true;
    v.onplaying = () => { delete box.dataset.preparing; arm(); seen(); };
    v.onloadedmetadata = v.onloadeddata = arm;
    // 18/12: com 2 s de vídeo rodando (buffer cheio), a arte da fase 1 começa a baixar; prefetchV7 só age uma vez
    v.ontimeupdate = () => { if (v.currentTime > lastTime) { lastTime = v.currentTime; arm(); } if (v.currentTime >= 2) prefetchV7(); };
    v.onended = () => end('ended');
    v.onerror = () => end('error');
    const introVer = !native && window.LR_VER && window.LR_VER[src];
    v.src = src + (introVer ? '?v=' + introVer : '');
    // Sem gesto inicial, alguns navegadores permitem apenas vídeo silencioso.
    const play = async () => {
      arm();
      try { await v.play(); } catch (e) {
        if (introDone !== end || document.hidden) return;
        if (e?.name !== 'NotAllowedError' || v.muted) return end('blocked');
        v.muted = true;
        audio.textContent = T('intro.audio');
        audio.hidden = false;
        audio.onclick = v.onclick = () => { v.muted = false; audio.hidden = true; if (v.paused) play(); };
        play();
      }
    };
    function visibility() {
      if (document.hidden) { clearTimeout(timer); v.pause(); }
      else play();
    }
    document.addEventListener('visibilitychange', visibility);
    visibility();
  }
  function playFirst() {
    if (firstStarting) return;
    if (!(save.cena >= 1)) return playIntro(() => nextLevel() === 1 ? playFirst() : openMenu(), 1); // chegada ao mundo 1
    payEnergy(1, false, (charged) => {
      persist(); firstStarting = true; document.body.classList.add('f1-preparing');
      Promise.resolve(startLevel(1, {}, false, charged)).finally(() => { document.body.classList.remove('f1-preparing', 'f1-ready'); firstStarting = false; });
    }, () => { openMenu(); openPre(1); });
  }
  $('btnPlay').onclick = () => {
    Sound.init(); Sound.play('click');
    if (firstStarting) return;
    track('play_tap', { level: save.unlocked || 1 });
    if (isNewPlayer()) return wipe(playFirst);
    // Um toque durante a espera do primeiro carimbo não pula o Ticket.
    if (firstTicketDue() && homePending()) return;
    if (firstTicketDue() && ticketCanOpen() && openTicket(() => openPre(nextLevel()))) return;
    openPre(nextLevel());
  };
  $('btnAccount').onclick = () => { Sound.init(); Sound.play('click'); openAccount(); };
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
  { const p = $('adPrivacy'); if (p) p.onclick = () => { Sound.play('click'); Ads.showPrivacy(); }; }
  // ---------- tela inicial (12/2026): ela substitui o menu antigo e o mapa ----------
  function sanctuaryOpen(tab) {
    if (!templeOpen()) return showPraise(lockText('temple', TEMPLE_AT), 'info');
    if (window.LRTemple) LRTemple.open(tab);
  }
  function grantV3Reward(rew) {
    if (!rew) return;
    if (rew.coins > 0) { save.coins = (save.coins || 0) + rew.coins; homeGain.coins += rew.coins; }
    if (rew.blue > 0) {
      save.blueWins = save.blueWins || {};
      save.blueWins['corrida:' + save.corrida.day + ':' + save.corrida.stage] = rew.blue;
      if (window.LRRestaurar) LRRestaurar.sync(save);
      else save.blue = (save.blue || 0) + rew.blue;
      homeGain.blue += rew.blue;
    }
    if (rew.boosters > 0) {
      const ks = ['hammer', 'lanca', 'raiz', 'tambor', 'chuva'];
      for (let i = 0; i < rew.boosters; i++) {
        const k = ks[i % ks.length];
        save.items[k] = (save.items[k] || 0) + 1;
      }
    }
    if (rew.pack > 0 && window.LRColecao && LRColecao.isUnlocked(save)) {
      LRColecao.grantPack(save, rew.pack);
    }
    persist();
    paintWallet();
    paintHomeEvents();
    flushHomeGain();
  }
  function openCorrida() {
    if (!window.LRCorrida) return;
    if (!LRCorrida.isUnlocked(save)) return showPraise(lockText('corrida', LRCorrida.ABRE_NA_FASE), 'info');
    LRCorrida.openModalUI({
      save, T, openModal, closeModal,
      sound: (k) => Sound.play(k),
      onStart: () => { persist(); paintEnergy(); paintHomeEvents(); },
      onClaim: (res) => {
        grantV3Reward(res.reward);
        if (res.openedElite) showPraise(T('v3.corrida.eliteOpen'), 'info');
      },
    });
  }
  function openColecao() {
    if (!window.LRColecao) return;
    if (!LRColecao.isUnlocked(save)) return showPraise(lockText('colecao', LRColecao.ABRE_NA_FASE), 'info');
    LRColecao.openAlbumUI({
      save, T, openModal, closeModal, persist,
      sound: (k) => Sound.play(k),
      saldo: () => homeShown('coins'),
      onReward: (rew) => grantV3Reward(rew),
      // o prêmio já está creditado e gravado: aqui só voa até o saldo da própria tela, em vez de esperar a Home
      fly: (n, from) => { homeGain.coins = Math.max(0, homeGain.coins - n); gainFx('coins', n, from, 450, true); },
    });
  }
  function paintHomeEvents() {
    if (!window.LREventos || $('screen-menu').hidden) return;
    // conta nova: se algo cobria a Home quando ela abriu, o Ticket do dia ainda entra no começo da visita
    if (save.iconsV === 2 && Date.now() - homeSince < 3000 && ticketCanOpen()) queueTicket();
    if (LR.iconsSync(save, { missions: canRestore() })) { persist(); LRHome.paint(); return; }
    const tkDue = !!(ticketUnlocked() && window.TicketAventura && LR.ticketState && LR.ticketState(save, Date.now()).due);
    LREventos.paint({
      // têm a vez: escolha das joias, guia da Home e o Ticket que abre sozinho (no máximo 3 s de espera por ele)
      hold: !!ticketShowTimer || (Date.now() - homeSince < 3000 && ticketCanOpen()),
      save, T, persist, names: { champions: window.LRRanking ? LRRanking.title() : T('home.champions') }, now: window.LRCorrida ? LRCorrida.nowMs() : Date.now(),
      templeOpen: templeOpen(),
      ticketUnlocked: ticketUnlocked(),
      ticketDue: tkDue,
      corridaStatus: window.LRCorrida ? LRCorrida.status(save) : null,
      colUnlocked: !!(window.LRColecao && LRColecao.isUnlocked(save)),
      colProgress: window.LRColecao ? LRColecao.totalProgress(save) : { owned: 0, total: 81 },
      colAttention: !!(window.LRColecao && LRColecao.hasAttention(save)),
    }, (evId) => {
      Sound.init(); Sound.play('click');
      if (evId === 'corridaDoSol') openCorrida();
      else if (evId === 'jogadaDoDia') wipe(() => startLevel('weekly'));
      else if (evId === 'ticket') HOME_OPEN.ticket();
      else if (evId === 'horta') HOME_OPEN.harvest();
      else if (evId === 'santuario') HOME_OPEN.sanctuary();
      else if (evId === 'colecao') openColecao();
      else if (evId === 'starter_pack') HOME_OPEN.starter();
    });
  }
  function openWorldMap() {
    if (!window.LRMapa) return HOME_OPEN.restore(availableTemple());
    if (LRMapa.isOpen()) return LRMapa.close();
    const sync = () => { persist(); LRHome.paint(); };
    LRMapa.open({
      world: [1,2,3,4].find(n=>!save.areaProgress?.[n+':finished'] && !save.areaProgress?.[n+':8:chest']) || 5, getSave: () => save, persist: sync, saveOnly: () => persist(), commitChest: next => {
        if (window.LRColecao && LRColecao.isUnlocked(next)) LRColecao.grantPack(next, 1);
        next.savedAt = Date.now();
        try { LRStorage.setItem(SAVE_KEY, JSON.stringify(next)); } catch (_) { return false; }
        Object.assign(save, next); cloudPush(); return true;
      }, paintHud: () => LRHome.paint(), T, sound: Sound, gain: gainFx,
      openTemple: (area, hooks) => LRRestaurar.open({
        nav: screenNavFor('missions', () => { LRRestaurar.close(true); LRMapa.close(); }),
        world: area.templo, getSave: () => save, persist: sync, T, sound: Sound, ...hooks,
      }),
      closeArea: () => LRRestaurar.close(),
      close: () => { paintMenu(); queueTicket(); },
    });
  }
  function shouldOpenWorldMap(targetWorld) {
    if (!window.LRMapa || !window.LRRestaurar) return false;
    return true;
  }
  // barra de baixo das telas cheias: fecha a tela atual e abre a escolhida ('home' cai na Home)
  const screenNavFor = (current, leave) => ({ current, labels: { ...homeState().labels, champions: window.LRRanking ? LRRanking.title() : T('home.champions') },
    onSelect: (key) => { if (blockedNav(key)) return; Sound.play('click'); if (key === current) return; leave(); HOME_OPEN[key](); } });
  const HOME_OPEN = {
    profile: () => openProfile(),
    energy: () => openEnergy(() => {}, () => {}),
    restore: (world, mapForJungle) => {
      if (!window.LRRestaurar) return showPraise(T('home.soon'), 'info');
      const mapCb = mapForJungle || (window.LRMapa && openWorldMap);
      if (shouldOpenWorldMap(world)) return openWorldMap();
      LRRestaurar.open({ nav: screenNavFor('missions', () => LRRestaurar.close(true)), world, mapForJungle: mapCb, getSave: () => save, persist: () => { persist(); LRHome.paint(); }, T, sound: Sound, close: () => {
        paintMenu(); queueTicket();
      } });
    },
    settings: () => openSettings(),
    harvest: () => sanctuaryOpen('harvest'),
    sanctuary: () => sanctuaryOpen('santuario'),
    ticket: () => openTicket(null),
    starter: () => {
      if (modalOpen() || LRShop.hasStarter(save)) return;
      LRShop.openStarter({
        T, lang: I18N.lang, app: APP, save: () => save, price: iapPrice, buy: iapBuy,
        openModal, close: closeModal, sound: () => Sound.play('click'),
        isOpen: () => modalOpen() && $('modalCard').classList.contains('starter-card'),
      });
    },
    shop: () => openShop(),
    coins: () => openShop(null, 'coins'), // o saldo do topo abre a Loja desde o começo
    jewels: () => openShop(null, 'jewelsOnly'),
    missions: () => HOME_OPEN.restore(availableTemple(), window.LRMapa && openWorldMap),
    champions: () => {
      track('leaderboard_open', { mode: 'world' });
      LRRanking.open({
        state: homeState, T, sound: Sound, name: Records.getName, avatar: myAv,
        avatarSrc: (n) => pfSrc(n, false),
        avatarSet: () => { const pf = pfData(); return pfChosen(pf); },
        setAvatar: (n) => chooseProfileAvatar(n),
        onMe: (me) => adoptRankAvatar(me),
        fetchBoard: (opts) => Records.worldRanking(save, opts),
        blocked: blockedNav, navigate: (key) => key === 'shop' ? openShop(() => HOME_OPEN.champions()) : HOME_OPEN[key](), // o X da loja volta para o Ranking
        close: () => { paintMenu(); queueTicket(); },
      });
    },
    guild: () => {
      if (!window.LRGuilda) return showPraise(T('home.soon'), 'info');
      if (!guildOpen()) return showPraise(T('gl.lock', { n: LRGuilda.ABRE }), 'info');
      if (!LRGuilda.pronta()) return showPraise(T('home.soon'), 'info'); // sem servidor ligado ninguém vê guilda de mentira
      if (modalOpen()) closeModal();
      LRGuilda.open({
        T, sound: Sound, notify: (t) => showPraise(t, 'info'), level: () => save.unlocked || 1, avatarSrc: (n) => pfSrc(n, false),
        infinite: () => !ENERGY_ON, busy: modalOpen, account: (after) => openAccount(after), lives: guildEnergy, reward: guildReward, paid: (week, tier) => !!(save.guildPaid && save.guildPaid[week + ':' + tier]),
        close: () => { paintMenu(); queueTicket(); },
      });
    },
    home: () => { if (window.LRGuilda?.isOpen()) return LRGuilda.close(); if (window.LRMapa && LRMapa.isOpen && LRMapa.isOpen()) LRMapa.close(); if (window.LRRestaurar && LRRestaurar.isOpen && LRRestaurar.isOpen()) LRRestaurar.close(); LRHome.reset(); paintMenu(); queueTicket(); },
  };
  const guildOpen = () => !!window.LRGuilda && reached() >= LRGuilda.ABRE;
  // prêmio do baú da guilda: moedas, itens e a marca save.guildPaid["semana:baú"] entram na mesma gravação, uma vez só.
  // As moedas sempre voam até o saldo do topo (sem lugar de saída, nascem no meio da tela).
  function guildReward(week, tier, reward, from, wait = 200) {
    const r = LRGuilda.creditaBau(save, week, tier, reward);
    if (!r) return false;
    persist();
    if (r.coins) gainFx('coins', r.coins, from, wait);
    Object.entries(r.items || {}).forEach(([k, n], i) => gainFx(k, n, from, wait + 300 + i * 230));
    LRHome.paint();
    return true;
  }
  function blockedNav(key) {
    if (key !== 'guild' || (guildOpen() && LRGuilda.pronta())) return false;
    HOME_OPEN[key]();
    return true;
  }
  function homeState() {
    const level = Math.min(save.unlocked || 1, LEVELS.length), open = templeOpen();
    const playable = nextLevel();
    const T2 = (keys) => Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, T(v)]));
    return {
      level, coins: homeShown('coins'), blue: homeShown('blue'), showStarter: !LRShop.hasStarter(save), showTicket: ticketUnlocked(),
      avatar: pfSrc(pfData().av, false), templeProgress: LRHome.templeProgress(save),
      play: T('level') + ' ' + (playable || level), canPlay: !!playable,
      diff: (playable || level) && LEVELS[(playable || level) - 1] && LEVELS[(playable || level) - 1].v1Diff ? LEVELS[(playable || level) - 1].v1Diff.diff : '',
      labels: T2({ profile: 'home.profile', coins: 'shop.coins', blue: 'blue.name', energy: 'home.energy', settings: 'map.settings', jewels: 'gem.choose',
        harvest: 'home.harvest', sanctuary: 'home.sanctuary', ticket: 'home.ticket', starter: 'home.starter', shop: 'home.shop',
        missions: 'home.missions', home: 'home.home', guild: 'home.guild', champions: 'home.champions' }),
      badges: { temple: open && !!(window.LRTemple && LRTemple.hasAttention()), missions: canRestore() },
      locks: { temple: open ? '' : lockText('temple', TEMPLE_AT), guild: window.LRGuilda && !guildOpen() ? T('gl.lock', { n: LRGuilda.ABRE }) : '' },
      guildReady: !!window.LRGuilda?.pronta(),
    };
  }
  function homeEnergy() {
    if (window.LRCorrida && LRCorrida.isInfiniteLivesActive(save)) {
      const st = LRCorrida.status(save);
      return { n: '∞', t: energyClock(st.remaining), inf: true };
    }
    if (!ENERGY_ON) return { n: '∞', t: '', off: true, inf: true };
    const n = energyNow(), left = energyNextIn(), inf = INFINITE_ON ? energiaInfinita.restante(save) : 0;
    const waiting = INFINITE_ON && inf === null && (!!save.energiaInfinitaAte || Object.values(save.energiaInfinitaEventos || {}).some((e) => e && !e.ate));
    if (inf > 0) return { n: '∞', t: energyClock(inf), inf: true };
    if (waiting) return { n: '∞', t: '…', inf: true };
    return { n: n + '/' + maxEnergy(), t: left ? energyClock(left) : '', inf: false };
  }
  if (window.LRHome) LRHome.init({
    open: (name) => {
      Sound.init(); Sound.play('click');
      if (window.LRMapa?.isOpen()) {
        if (name === 'restore') { LRMapa.openArea(); return; }
        LRMapa.close();
        if (name === 'missions') return;
      }
      // perfil, energia e ajustes abrem por cima da Guilda; o resto sai dela
      if (name !== 'home' && window.LRGuilda?.isOpen()) { if (name === 'guild') return; if (!['profile', 'energy', 'settings'].includes(name)) LRGuilda.close(); }
      if (HOME_OPEN[name]) HOME_OPEN[name]();
    },
    state: homeState,
    energy: homeEnergy,
    paintEvents: paintHomeEvents,
    icon: (id) => LR.iconVisible(save, id),
    visit: () => { homeSince = Date.now(); ticketHold = ticketHold === 2 ? 1 : 0; if (window.LREventos) LREventos.newVisit(); },
  });
  $('btnSfx').onclick = () => { Sound.init(); Sound.setSfx(!Sound.sfx); paintMenu(); Sound.play('click'); };
  $('btnMusic').onclick = () => { Sound.init(); Sound.setMusic(!Sound.music); paintMenu(); };

  // ---------- o mapa saiu (12/2026): quem "voltava pro mapa" cai na tela inicial ----------
  function clearPlayOverlays() {
    const ds = document.getElementById('hudDiffSeal'); if (ds) ds.remove();
    $('battleProgress')?.remove();
    const bh = document.getElementById('v2BoostHint'); if (bh) bh.remove();
    const hg = document.getElementById('v2HandGuide'); if (hg) hg.remove();
    const np = document.querySelector && document.querySelector('.v3-new-pop'); if (np) np.remove();
    if (Sound.setIntensity) Sound.setIntensity(0);
  }
  function openMap() {
    clearPlayOverlays();
    Ads.gameplay(false);
    f1Close();
    openMenu();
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
  // ---------- pacote da tela da fase v7 + joias novas (prévia 14/12) ----------
  // Carrega em paralelo com o art-extra, depois do menu. gems substituem as joias de fábrica,
  // fx traz a joia selecionada, o sumir, o brilho da dica e as animações; nodes o resto da tela.
  // fundos (opacos) viram Images próprias. A fase espera o pacote (v7Ready) antes de montar o HUD.
  const V7 = { done: false, wait: [], bg: {}, p: 0, pre: null, started: false };
  // A escolha precisa das joias, sem esperar os efeitos e as molduras do tabuleiro.
  let resolveGems;
  const gemsReady = new Promise(resolve => { resolveGems = resolve; });
  function markGemsReady() { V7.gemsReady = true; resolveGems(); }
  const v7Ready = () => (V7.done ? Promise.resolve() : new Promise((r) => V7.wait.push(r)));
  const v7Node = (k) => nodeImgObj(k);
  const v7Url = () => 'art-v7.js' + (window.LR_VER && LR_VER['art-v7.js'] ? '?v=' + LR_VER['art-v7.js'] : '');
  const v7Bytes = () => (window.LR_BYTES && LR_BYTES.v7) || 2e7;
  // 18/12 (funil: metade sai na fase 1): jogador novo esperava a abertura inteira e só então baixava a arte da fase,
  // com a logo parada em 0%. Agora o arquivo só BAIXA durante a abertura (sem montar nem decodificar imagens, que é o que
  // disputava com o vídeo); a montagem continua depois da abertura, em loadV7.
  function prefetchV7() {
    if (V7.pre || V7.started || V7.done || window.ART_V7 || !window.fetch || !window.ReadableStream) return;
    V7.pre = fetch(v7Url()).then((r) => {
      if (!r.ok || !r.body) return null;
      const rd = r.body.getReader(), parts = []; let n = 0;
      const read = () => rd.read().then((x) => {
        if (x.done) return new Blob(parts, { type: 'text/javascript' });
        parts.push(x.value); n += x.value.length; V7.p = Math.max(V7.p, Math.min(0.9, 0.9 * n / v7Bytes()));
        return read();
      });
      return read();
    }).catch(() => null);
    // montagem: uma imagem por intervalo do navegador (ART.loadExtra), então pode seguir com o vídeo rodando
    if (V7_MONTA_NA_ABERTURA) V7.pre.then((blob) => { if (blob) loadV7(); });
  }
  const V7_MONTA_NA_ABERTURA = true;
  function loadV7() {
    if (V7.started) return;
    V7.started = true;
    const finish = () => {
      if (V7.done) return;
      V7.done = true;
      markGemsReady();
      V7.wait.splice(0).forEach((r) => r());
      if (scene === 'play' && state) { paintV7HUD(); paintBoostBar(); fitBoard(); }
    };
    const merge = () => {
      TABV2.load();
      loadTabV2Fundos();
      const P = window.ART_V7;
      if (!P) return finish();
      for (const k in P.fundos || {}) {
        const im = new Image();
        im.onload = () => { V7.bg[k] = im; if (scene === 'play' && level) { layout(); } };
        im.src = P.fundos[k];
      }
      V7.p = Math.max(V7.p, 0.9);
      ART.loadExtra(P, finish, (f) => { V7.p = Math.max(V7.p, 0.9 + 0.1 * (f || 0)); }, markGemsReady);
    };
    if (window.ART_V7) return merge();
    const comum = () => LRCarga.baixar(v7Url(), v7Bytes(), (f) => { V7.p = Math.max(V7.p, 0.9 * f); }).then((ok) => { if (!ok) return finish(); merge(); });
    if (!V7.pre) return comum();
    // já baixado (ou baixando) durante a abertura: só injeta; se falhou, baixa do jeito de sempre
    V7.pre.then((blob) => {
      if (!blob) return comum();
      const u = URL.createObjectURL(blob), s = document.createElement('script');
      s.onload = () => { URL.revokeObjectURL(u); merge(); };
      s.onerror = () => { URL.revokeObjectURL(u); comum(); };
      s.src = u; document.body.appendChild(s);
    });
  }

  // ---------- laço principal ----------
  let last = performance.now(), lastDt = 0.016;
  function frame(t) {
    if (scene === 'intro' && introDone) { last = t; requestAnimationFrame(frame); return; }
    const elapsed = Math.max(0, (t - last) / 1000);
    if (scene !== 'play') hitPause = 0;
    const held = Math.min(elapsed, hitPause);
    hitPause -= held;
    const dt = Math.min(.05, elapsed - held);
    last = t; lastDt = dt;
    vigiarTelas();
    stepTime(dt);
    update(dt);
    kaiFace(); // prévia v7: rosto do Kai reage no topo
    if (f1 && f1.uma && (scene !== 'play' || level !== f1.L)) f1Close(); // saiu da fase: tira o tabuleiro do módulo
    draw();
    probeGfx(Math.min(.05, elapsed));
    // a dica do tutorial some se o jogador sair da fase, e acompanha o tabuleiro se a tela mudar de tamanho
    if (tutTip) { if (scene !== 'play' || (!firstLesson() && !tutorialMove && !(f1 && tutTip.classList.contains('f1-tip')))) hideTutorialTip(); else placeTutorialTip(); }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { layout(); });
  // 18/12: no Android o navegador pode perder as telas aceleradas (pouca memória de GPU). Imagens soltas voltam sozinhas,
  // mas as telas guardadas (joias, tabuleiro, fundo) ficavam vazias para sempre e as joias comuns sumiam do tabuleiro.
  // Ao perder e recuperar o contexto, todo cache de tela é refeito.
  let telaPerdida = false, telasRefeitas = 0;
  function refazerTelas() {
    telasRefeitas++;
    ART.clearCache();
    for (const o of [pedraCache, auraCache]) for (const k in o) delete o[k];
    cartTrack = null; for (const k in cartHalos) delete cartHalos[k];
    mossC = emberC = bandC = brilhoNv = haloEspC = null;
    for (const k in realceCache) delete realceCache[k];
    layout();
  }
  const ctxDe = new WeakMap();
  const telaSemContexto = (c) => { try { let x = c && ctxDe.get(c); if (c && !x) { x = c.getContext('2d'); if (x) ctxDe.set(c, x); } return !!(x && x.isContextLost && x.isContextLost()); } catch (e) { return false; } };
  function vigiarTelas() {
    if (telaSemContexto(canvas) || telaSemContexto(boardLayer) || telaSemContexto(backdrop)) telaPerdida = true;
    else if (telaPerdida) { telaPerdida = false; refazerTelas(); }
  }
  canvas.addEventListener('contextlost', () => { telaPerdida = true; });
  canvas.addEventListener('contextrestored', () => { telaPerdida = false; refazerTelas(); });
  // 23/11 (testador no Android): saiu do app na janela da Fase 4 pra mandar print e voltou no menu. O jogo não muda de tela
  // ao esconder; quem zera é o Android, que encerra o app em segundo plano e ao voltar a página recarrega do zero (boot abre
  // o menu). Agora guarda onde o jogador estava ao sair e o boot volta pro mapa / janela da fase se foi há menos de 30 min.
  const RESUME_KEY = 'lr.resumeAt', RESUME_MAX = 30 * 60e3;
  function saveResume() {
    let at = null;
    const pre = modalOpen() && $('modalCard').classList.contains('pre') && preOpen;
    if (pre) at = { pre: preOpen.id };
    else if (scene === 'menu') at = {};
    else if (scene === 'play' && level && Number.isInteger(level.id) && !level.run) at = { pre: level.id, hard: !!level.hard };
    if (at) { at.t = Date.now(); lsSet(RESUME_KEY, JSON.stringify(at)); } else lsSet(RESUME_KEY, '');
  }
  function takeResume() {
    let at = null;
    try { at = JSON.parse(lsGet(RESUME_KEY) || 'null'); } catch (e) {}
    lsSet(RESUME_KEY, '');
    if (!at || !(Date.now() - at.t < RESUME_MAX) || (at.pre != null && !(Number.isInteger(at.pre) && at.pre >= 1 && at.pre <= Math.min(save.unlocked, LEVELS.length)))) return false;
    if (at.pre === 1 && isNewPlayer()) return false; // Jogar retoma a primeira fase sem passar pelo mapa.
    openMap(); if (at.pre != null) openPre(at.pre);
    return true;
  }
  document.addEventListener('visibilitychange', () => { if (introDone) return; if (document.hidden) { saveResume(); Sound.pause(); scheduleNotes(); cloudPush(true); } else { lsSet(RESUME_KEY, ''); cloudPush(true); Sound.resume(); if (scene === 'menu') paintEnergy(); } });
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
    if (e.key === 'Escape' && introDone) { introDone('back'); return; }
    if (e.key === 'Escape') { if (modalOpen() && $('modalCard').querySelector('#mResume')) closeModal(); else openPause(); }
  });
  Ads.setHooks({ pause: () => Sound.pause(), resume: () => Sound.resume(), quiet: () => LR.adsQuiet(save, Date.now()), holdMenu: () => isNewPlayer() || welcomeHold });
  window.addEventListener('lr:adprivacy', () => { if (scene === 'menu') paintMenu(); });

  LRBalam.conecta({ // tela do Resgate do Balam (resgate-balam.js)
    get state() { return state; }, get level() { return level; }, get scene() { return scene; }, get save() { return save; },
    get cs() { return cs; }, get ox() { return ox; }, get oy() { return oy; }, get W() { return W; }, get H() { return H; }, get dpr() { return dpr; }, get LITE() { return LITE; },
    tabuleiro(m) { cs = m.cs; ox = m.ox; oy = m.oy; playTop = m.top; S = Math.round(cs * dpr); buildBoardLayer(); },
    T, Sound, Ads, buzz, addShake, anim, tween, wait, V, openModal, closeModal, openPause, calm, safeInset, winBurst, homeGain, lang: () => I18N.lang, persist, wipe, openMap, openMenu, openChallenges, startLevel, finishRun, abandonRun,
  });

  LRCeleiro.conecta({ // Celeiro do Templo (celeiro.js)
    get state() { return state; }, get level() { return level; }, get scene() { return scene; }, get busy() { return busy; }, get save() { return save; },
    get cs() { return cs; }, get ox() { return ox; }, get oy() { return oy; }, get W() { return W; }, get H() { return H; }, get dpr() { return dpr; }, get LITE() { return LITE; },
    tabuleiro(m) { cs = m.cs; ox = m.ox; oy = m.oy; playTop = m.top; S = Math.round(cs * dpr); boardLayer = null; },
    trava() { busy = true; }, janela: modalOpen, T, Sound, Ads, buzz, addShake, anim, wait, openModal, closeModal, openPause, calm, safeInset, winBurst, homeGain, lang: () => I18N.lang, persist, wipe, openMap, openMenu, openChallenges, startLevel, finishRun, abandonRun,
  });

  // atalho de teste automático: avança o relógio do jogo sem depender da tela (aba escondida não anima)
  window.__lr = {
    get telasRefeitas() { return telasRefeitas; },
    get canPrompt() { return canPrompt(); },
    get creditPending() { return !!(ticketSyncPending || ticketFlight || homePending() || ticketOpen()); },
    async step(sec) {
      for (let t = 0; t < sec; t += 1 / 60) {
        stepTime(1 / 60); update(1 / 60);
        for (let k = 0; k < 6; k++) await null; // deixa as etapas assíncronas andarem
      }
      draw();
    },
    swap(a, b) { if (!busy) trySwap(a, b); },
    tap(c) { if (!busy) tryActivateSpecial(c); },
    cellPos(x, y) { const cr = canvas.getBoundingClientRect(); return { x: cr.left + ox + (x + 0.5) * cs, y: cr.top + oy + (y + 0.5) * cs * (level && level.celeiro ? LRCeleiro.R : 1), cs }; },
    get state() { return state; }, get level() { return level; }, get busy() { return busy; }, get scene() { return scene; },
    get save() { return save; }, get activeBooster() { return activeBooster; }, get tutorialMove() { return tutorialMove; },
    openPre, startLevel, useBoostSlot, confirmBooster, cancelBooster, showLose, loseSequence, showWin, openCorrida, openColecao, paintHomeEvents, openRelics, openChallenges, openAccount, startRun, openChampions, openShop, openTutorial, closeTutorial, showUpdateNotice, openMenu, openMap, renderHUD,
    findMove() { return state && LR.findMove(state); },
    setupFreshAccount(lvl) {
      window.__lrForceReached = lvl;
      save.unlocked = lvl; save.peak = 0; save.wins = Math.max(0, lvl - 1); save.stars = {};
      save.boostGift = {}; save.boostUsed = {};
      save.items = { moves: 0, dyn: 0, seal: 0, orb: 0, hammer: 0, lanca: 0, raiz: 0, tambor: 0, chuva: 0 };
      for (const k of BAR_ORDER) if (BOOST_AT[k] < lvl) { save.boostGift[k] = 1; save.items[k] = 3; save.boostUsed[k] = 1; }
      save.streak = lvl >= 21 ? 2 : 0; save.streak5IntroSeen = lvl > 21 ? 1 : 0;
      persist();
    },
  };

  function startWebPay() {
    if (APP || MESA_ACCOUNT || !window.LRPay || !IAP_DIAMONDS_ENABLED) return; // a compra pela web era só de diamantes
    LRPay.start({
      api: CLOUD_API, lang: () => I18N.lang, session: () => cloud && cloud.session, sync: () => cloudPush(true),
      notify: (msg) => showPraise(msg, 'info'), login: () => openAccount(() => openShop(null, 'coins')), refresh() {},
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
    if (window.LRCorrida) LRCorrida.syncClock();
    let liberar;
    const loadingDone = new Promise((ok) => { liberar = ok; }).then(() => { window.LRMedicao?.carregou(); return LRCarga.fim(); });
    if (window.LR_TESTE && location.hash) {
      const hh = location.hash;
      const mNova = /^#nova(\d+)$/.exec(hh);
      const mJogar = /^#jogar(\d+)$/.exec(hh);
      const mVasos = /^#vasos(\d+)$/.exec(hh);
      const mPre = /^#pre(\d+)$/.exec(hh);
      const mSkin = /^#skin(obsidian|gold)(\d+)?$/i.exec(hh);
      const mHome = /^#home(\d+)$/.exec(hh);
      const mGuilda = /^#guilda/.test(hh);
      const isCorrida = hh === '#corrida';
      const isColecao = hh === '#colecao';
      const isWinV3 = hh === '#winv3';
      const mBalam = /^#balam(-oferta|-desafios)?$/.exec(hh);
      const mCeleiro = /^#celeiro(?:-(tempo|oferta|desafios|\d+))?$/.exec(hh);
      if (mCeleiro || mNova || mJogar || mVasos || mPre || mSkin || mHome || mGuilda || isCorrida || isColecao || isWinV3 || mBalam) {
        loadingDone.then(async () => {
          await v7Ready();
          if (mCeleiro) { // prévia do Celeiro do Templo
            window.__lr.setupFreshAccount(LRBalam.CFG.oferta + 1);
            for (let i = 1; i <= LRBalam.CFG.oferta; i++) save.stars[i] = 3;
            save.tutorialDone = 1; save.homeLesson = 3; save.gemChoice = 2; const q = mCeleiro[1], n = +q || 0; save.areaProgress = {}; if (q !== 'oferta') { save.areaProgress['celeiro:0'] = n ? 2 : 1; for (let i = 1; i <= n; i++) save.areaProgress['celeiro:' + i] = i < n ? 2 : 1; } persist(); popHide('festa');
            openMenu(); if (q === 'oferta') { openMap(); LRCeleiro.convida(0); } else if (q === 'desafios') openChallenges(); else LRCeleiro.abre(q === 'tempo' ? { contador: 'tempo' } : null);
          } else if (mBalam) { // prévia do resgate: conta de teste depois da fase da oferta
            window.__lr.setupFreshAccount(LRBalam.CFG.oferta + 1);
            for (let i = 1; i <= LRBalam.CFG.oferta; i++) save.stars[i] = 3;
            save.tutorialDone = 1; save.homeLesson = 3; save.gemChoice = 2; save.balam = undefined; persist(); popHide('festa');
            openMenu(); if (mBalam[1] === '-oferta') { openMap(); LRBalam.oferta(0, true); } else if (mBalam[1]) openChallenges(); else LRBalam.abre();
          } else if (mNova) {
            const lid = +mNova[1];
            window.__lr.setupFreshAccount(lid);
            save.tutSeen = {}; save.v3NewSeen = {}; save.tutorialDone = 0; persist();
            startLevel(lid, {}, false, false);
          } else if (mHome) {
            const lid = +mHome[1];
            save.unlocked = Math.max(save.unlocked || 1, lid); save.peak = Math.max(save.peak || 1, lid);
            save.stars = Object.assign({ 1: 3, 2: 3 }, save.stars || {});
            save.homeLesson = 3; save.gemChoice = 2; ticketShownDay = drDayKey(new Date()); persist();
            openMenu();
          } else if (mGuilda) {
            save.unlocked = Math.max(save.unlocked || 1, 45); save.peak = Math.max(save.peak || 1, 45);
            save.stars = Object.assign({ 1: 3, 2: 3 }, save.stars || {});
            save.homeLesson = 3; save.gemChoice = 2; ticketShownDay = drDayKey(new Date()); persist();
            openMenu(); HOME_OPEN.guild();
          } else if (isCorrida) {
            save.unlocked = Math.max(save.unlocked || 1, 40); save.peak = Math.max(save.peak || 1, 40);
            save.stars = Object.assign({ 1: 3, 2: 3 }, save.stars || {});
            save.homeLesson = 3; save.gemChoice = 2; ticketShownDay = drDayKey(new Date()); persist();
            openMenu(); setTimeout(() => openCorrida(), 120);
          } else if (isColecao) {
            save.unlocked = Math.max(save.unlocked || 1, 30); save.peak = Math.max(save.peak || 1, 30);
            save.stars = Object.assign({ 1: 3, 2: 3 }, save.stars || {});
            save.homeLesson = 3; save.gemChoice = 2; ticketShownDay = drDayKey(new Date());
            if (window.LRColecao) { LRColecao.ensureData(save); if ((save.colecao.packs || 0) < 1) LRColecao.grantPack(save, 2); }
            persist();
            openMenu(); setTimeout(() => openColecao(), 120);
          } else if (isWinV3) {
            save.unlocked = Math.max(save.unlocked || 1, 14); save.stars = Object.assign({ 1: 3, 2: 3 }, save.stars || {});
            save.homeLesson = 3; save.gemChoice = 2; persist();
            await startLevel(14, {}, false, false);
            setTimeout(() => { if (state) { runStats.left = 6; showWin(); } }, 650);
          } else if (mVasos) {
            const lid = +mVasos[1];
            save.streak = 5; save.streak5IntroSeen = 0; persist();
            startLevel(lid, {}, false, false);
          } else if (mPre) {
            openMenu(); setTimeout(() => openPre(+mPre[1]), 150);
          } else if (mSkin) {
            const sk = mSkin[1].toLowerCase();
            const lid = +(mSkin[2] || 13);
            if (!save.owned.includes('gem.' + sk)) save.owned.push('gem.' + sk);
            save.skins.gem = sk;
            persist();
            applySkins();
            await skinsReady();
            for (const k of BAR_ORDER) { save.boostGift = save.boostGift || {}; save.boostGift[k] = 1; save.items[k] = Math.max(3, save.items[k] || 0); }
            startLevel(lid, {}, false, false);
          } else if (mJogar) {
            const lid = +mJogar[1];
            for (const k of BAR_ORDER) { save.boostGift = save.boostGift || {}; save.boostGift[k] = 1; save.items[k] = Math.max(3, save.items[k] || 0); }
            startLevel(lid, {}, false, false);
          }
        });
      }
    }
    Ads.loading(false);
    // Não disputar o decodificador e a memória com as artes de outras fases durante a abertura.
    const firstBoot = needsFirstEntry(); // jogador novo vai direto da abertura para a fase 1
    function loadAfterIntro() {
      if (introDone || $('loading') || ticketSyncPending) return setTimeout(loadAfterIntro, 500);
      // 18/12: a fase 1 não usa o pacote extra (chefes, bichos, mapa). Para o jogador novo ele vem depois da arte da fase,
      // em vez de dividir a rede com ela; quem já joga continua baixando os dois juntos.
      if (firstBoot) v7Ready().then(loadExtra); else loadExtra();
      loadV7();
      setTimeout(loadWords, 300);
    }
    setTimeout(loadAfterIntro, 900);
    // Atalhos de captura não devem iniciar uma fase antiga em uma conta comum.
    const route = !window.LR_TESTE && (needsFirstEntry() || /demo|^#(?:evento-|ver|entrada|garra|anuncio|peles)/.test(location.hash)) ? '' : location.hash;
    requestAnimationFrame(frame);
    const hardLink = /^#dificil(\d+)$/.exec(route || '');
    const m = /^#fase(\d+)$/.exec(route || '');
    if (hardLink && LEVELS[+hardLink[1] - 1]) { openMap(); openPre(+hardLink[1]); }
    else if (m && LEVELS[+m[1] - 1]) { openMap(); openPre(+m[1]); }
    else if (/^#jogar\d+$/.test(route) && (window.LR_TESTE || +route.slice(6) === nextLevel())) startLevel(+route.slice(6));
    else if (route === '#fxdemo') { startLevel(5); setTimeout(() => { state.grid[3][2].special = 'lineH'; state.grid[5][5].special = 'barrel'; state.grid[6][1] = { id: 9997, kind: 'gem', color: null, special: 'idol', armed: false, vine: false }; setInterval(() => { if (Math.random() < 0.34) blastFx({ special: 'lineH', x: 2, y: 3, area: [] }); else if (Math.random() < 0.5) blastFx({ special: 'barrel', x: 5, y: 5, area: [] }); else blastFx({ special: 'idol', x: 1, y: 6, area: [[0, 0], [3, 1], [6, 2], [4, 7]] }); }, 1400); if (0) setInterval(() => { blastFx({ special: 'lineH', x: 2, y: 3, area: [] }); blastFx({ special: 'barrel', x: 5, y: 5, area: [] }); blastFx({ special: 'idol', x: 1, y: 6, area: [[0, 0], [3, 1], [6, 2], [4, 7]] }); }, 900); }, 1500); }
    else if (route === '#combodemo') { // prévia v7: os 10 combos das especiais, um a cada ~5 s (vídeo da prévia)
      startLevel(3);
      const V7_PAIRS = [['lineH', 'lineH'], ['lineH', 'barrel'], ['beetle', 'lineH'], ['lineH', 'idol'], ['barrel', 'barrel'], ['beetle', 'barrel'], ['barrel', 'idol'], ['beetle', 'beetle'], ['beetle', 'idol'], ['idol', 'idol']];
      let vi = 0;
      const v7Step = () => {
        if (scene !== 'play' || !state || vi >= V7_PAIRS.length) return;
        const [a, b] = V7_PAIRS[vi++];
        const put = (sp, x, y) => { const p = state.grid[y][x]; if (!p) return; p.special = sp; p.color = sp === 'idol' ? null : (p.color == null ? 0 : p.color); p.armed = false; p.carry = null; };
        put(a, 3, 3); put(b, 4, 3);
        state.score = 0; state.moves = Math.max(state.moves, 12); renderHUD();
        trySwap([3, 3], [4, 3]);
        setTimeout(v7Step, 5200);
      };
      setTimeout(v7Step, 1600);
    }
    else if (route === '#winv7demo') { // prévia v7: tela de parabéns sem esperar a vitória de verdade
      startLevel(6);
      const ivWv = setInterval(() => {
        if (!state || scene !== 'play' || !V7.done || !ART.nodeImg('v7_vpainel')) return;
        clearInterval(ivWv);
        state.score = 4800; state.moves = 3; renderHUD();
        Promise.resolve(showWin()).catch((e) => console.error('winv7demo', e));
      }, 250);
    }
    else if (route === '#quatrodemo') { // prévia v7: painel de objetivos com 4 metas (nenhuma fase usa 4 hoje)
      startLevel(3);
      const ivQ = setInterval(() => {
        if (!state || scene !== 'play' || !V7.done) return;
        clearInterval(ivQ);
        state.goals.push({ type: 'score', target: 9999, count: 0 }, { type: 'rock', target: 3, count: 0 }, { type: 'vine', target: 4, count: 0 });
        state.goals[0].target = 30; state.goals[0].count = 0;
        buildGoalChips(); renderHUD();
      }, 250);
    }
    else if (route === '#perdedemo') { // prévia v7: tela de derrota (cartão de sempre) com as metas novas
      startLevel(3);
      const ivL = setInterval(() => {
        if (!state || scene !== 'play' || !V7.done) return;
        clearInterval(ivL);
        state.moves = 0; renderHUD(); showLose();
      }, 250);
    }
    else if (route === '#previa2demo') { // prévia v7 completa (vídeo curto: paradas, selecionada, dica, 5 cores sumindo, combos, Kai e vitória)
      startLevel(3);
      const ivP = setInterval(() => {
        if (!state || scene !== 'play' || !V7.done || !ART.nodeImg('v7_vpainel') || !boardLayer) return;
        clearInterval(ivP);
        const setGem = (x, y, c) => { const p = state.grid[y][x]; if (p) { p.kind = 'gem'; p.color = c; p.special = null; p.armed = false; p.vine = false; p.carry = null; } };
        const setSp = (x, y, sp, c) => { const p = state.grid[y][x]; if (p) { p.kind = 'gem'; p.special = sp; p.color = sp === 'idol' ? null : (c ?? 0); p.armed = false; p.vine = false; p.carry = null; } };
        // garante roxa (3) em (3,3) pra seleção limpa e impede vitória antecipada antes do fim da sequência
        state.goals[0].target = 99999; renderHUD();
        setGem(3, 3, 3);
        const seq = [
          // 1) selecionada (roxa triângulo)
          [2000, () => { selected = [3, 3]; }],
          [3800, () => { selected = null; hint = [[2, 2], [3, 2]]; }],
          // 2) dica pulsando ~2,6 s, depois combinações das 5 cores (0..4) sumindo
          [6400, () => { hint = null; setGem(1, 3, 0); setGem(2, 3, 0); setGem(3, 4, 0); setGem(3, 3, 1); trySwap([3, 4], [3, 3]); }],
          [8200, () => { setGem(1, 4, 1); setGem(2, 4, 1); setGem(3, 5, 1); setGem(3, 4, 2); trySwap([3, 5], [3, 4]); }],
          [10000, () => { setGem(4, 3, 2); setGem(5, 3, 2); setGem(6, 4, 2); setGem(6, 3, 3); trySwap([6, 4], [6, 3]); }],
          [11800, () => { setGem(1, 2, 3); setGem(2, 2, 3); setGem(3, 3, 3); setGem(3, 2, 4); trySwap([3, 3], [3, 2]); }],
          [13600, () => { setGem(4, 5, 4); setGem(5, 5, 4); setGem(6, 6, 4); setGem(6, 5, 0); trySwap([6, 6], [6, 5]); }],
          // 3) especiais + combos marcantes (raio+dinamite, besouro+besouro, dinamite+dinamite, sol+sol) + Kai reagindo
          [15800, () => { state.moves = 12; renderHUD(); setSp(3, 3, 'lineH', 0); setSp(4, 3, 'barrel', 1); trySwap([3, 3], [4, 3]); }],
          [19200, () => { state.moves = 10; renderHUD(); setSp(3, 4, 'beetle', 2); setSp(4, 4, 'beetle', 3); trySwap([3, 4], [4, 4]); }],
          [23200, () => { state.moves = 3; renderHUD(); setSp(3, 3, 'barrel', 0); setSp(4, 3, 'barrel', 4); trySwap([3, 3], [4, 3]); }],
          [26800, () => { state.moves = 2; renderHUD(); setSp(3, 3, 'idol', null); setSp(4, 3, 'idol', null); trySwap([3, 3], [4, 3]); }],
          // 4) vitória com Kai comemorando (05->08) e tela de parabéns v7
          [31200, () => { state.goals[0].target = 5000; state.score = 6400; state.moves = 2; renderHUD(); Promise.resolve(showWin()).catch((e) => console.error('previa2demo win', e)); }],
        ];
        seq.forEach(([ms, fn]) => setTimeout(() => { if (scene === 'play' && state) fn(); }, ms));
      }, 250);
    }
    else if (/^#evento-/.test(route)) { if (route === '#evento-anton') document.documentElement.classList.add('ev-anton'); startLevel(3); setTimeout(() => { const p3 = I18N.lang === 'pt' && ART.nodeImg('p3'); showPraise(T('praise.3'), p3 ? 'art p3' : '', p3); const b = document.createElement('div'); const ra = I18N.lang === 'pt' && ART.nodeImg('rush'); b.className = 'praise ' + (ra ? 'art rush' : 'banner'); if (ra) b.innerHTML = '<img alt="" src="' + ra + '">'; else b.textContent = T('rush'); b.style.top = '62%'; b.style.animation = 'none'; b.style.transform = 'translate(-50%,-50%)'; document.body.appendChild(b); const a = document.querySelector('.praise:not(.banner)'); if (a) { a.style.animation = 'none'; a.style.transform = 'translate(-50%,-50%)'; a.style.opacity = '1'; a.style.top = '40%'; setTimeout(() => document.body.appendChild(a), 1); } }, 2600); }
    else if (route === '#mapa') openMap();
    else if (route === '#selva') { openMap(); openWorldMap(); }
    else if (/^#tutorial(\d*)$/.test(route)) { const pm = /^#tutorial(\d+)$/.exec(route); openTutorial(pm ? Math.max(0, Math.min(TUT_FULL - 1, +pm[1] - 1)) : 0, true); }
    // #conta / #progresso: janelas de login e do código de progresso (print da moldura, 30/10)
    else if (route === '#conta') openAccount();
    // #mapademoN: tela inicial com a fase N liberada (teste)
    else if (/^#mapademo\d*$/.test(route)) { const u = +route.slice(9) || 7; save.unlocked = u; for (let i = 1; i < u; i++) save.stars[i] = (i % 3) + 1; openMenu(); }
    else if (route === '#missoes') { openMap(); HOME_OPEN.missions(); }
    else if (/^#loja/.test(route)) { const m2 = /^#loja-(\w+)(?:-(\w+))?/.exec(route); if (m2 && m2[2]) { save.skins[{ gems: 'gem', words: 'word', trail: 'trail' }[m2[1]]] = m2[2]; applySkins(); } openMap(); openShop(null, m2 ? m2[1] : null); }
    // #pelesN: fase N com a skin de joia/rastro dada (#peles3-gold-fire), pra print
    else if (/^#peles\d+/.test(route)) { const m2 = /^#peles(\d+)-(\w+)-(\w+)/.exec(route); save.skins.gem = m2[2]; save.skins.trail = m2[3]; applySkins(); startLevel(+m2[1]); let n = 0; const iv = setInterval(() => { if (n === 70) blastFx({ special: 'lineH', x: 3, y: 4, area: [] }); stepTime(0.05); update(0.05); draw(); if (++n > 74) clearInterval(iv); }, 50); }
    else if (/^#anuncio\d+$/.test(route)) { const n = +route.slice(8); startLevel(n); setTimeout(() => { announceLevel(LEVELS[n - 1]); const a = document.querySelector('.announce:last-of-type'); if (a) { a.style.animation = 'none'; a.remove = () => {}; } }, 600); }
    else if (route === '#placardemo') { startLevel(3); setTimeout(() => { state.score = Math.round((level.stars[1] + level.stars[2]) / 2); renderHUD(); }, 900); }
    // #verN: fase N com o laço rodando por timer (pra print no Chrome sem janela)
    else if (/^#ver\d+$/.test(route)) {
      startLevel(+route.slice(4));
      let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50);
    }
    // #entradaN: fase N parada no meio da entrada do chefe (rugido); #garraN: onça dando a garrada
    else if (/^#entrada\d+$/.test(route)) {
      startLevel(+route.slice(8));
      const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (intro && now >= intro.t0 + 0.9) clearInterval(iv); }, 50);
    }
    else if (/^#garra\d+$/.test(route)) {
      startLevel(+route.slice(6));
      let t1 = null; const iv = setInterval(() => {
        if (t1 == null && state && !intro && !busy) { t1 = now; bossAnims[0] = { type: 'claw', t0: now }; }
        stepTime(0.05); update(0.05); draw(); if (t1 != null && now >= t1 + 0.25) clearInterval(iv);
      }, 50);
    }
    // #novademo: Supernova, gosma e Joia de Tempo no tabuleiro; #sapodemo: fase 18 com o sapo (sprites provisórios)
    else if (route === '#novademo') { startLevel(3); setTimeout(() => { const g = state.grid; g[3][3].special = 'nova'; g[5][2].vine = true; g[5][2].slime = 2; g[2][5].vine = true; g[2][5].slime = 1; g[6][5].clock = true; g[1][1].clock = true; }, 700); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 50) clearInterval(iv); }, 50); }
    else if (route === '#aranhademo') { startLevel(20); setTimeout(() => { state.grid[3][2] = { id: 9001, kind: 'rock', hp: 1, cocoon: 3 }; state.grid[5][5] = { id: 9002, kind: 'rock', hp: 1, cocoon: 1 }; }, 800); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    else if (route === '#fracodemo') { startLevel(+(location.search.slice(1)) || 21); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    else if (route === '#oncademo') { startLevel(TEMPLE_AT); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    else if (route === '#sapodemo') { startLevel(13); let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50); }
    // #serpdemo: fase 20 com o laço rodando por timer (o Chrome sem janela não roda requestAnimationFrame) e um rastro em curva
    else if (route === '#serpdemo') {
      startLevel(36);
      setTimeout(() => {
        const [h, t] = LR.bossCells(state, state.bosses[0]), dx = h[0] - t[0], dy = h[1] - t[1];
        const back = [t[0] - dx, t[1] - dy], side = [back[0] + dy, back[1] + dx];
        serpTrail[0] = [back, side].filter(([x, y]) => x >= 0 && y >= 0 && x < 8 && y < 8);
      }, 300);
      let n = 0; const iv = setInterval(() => { stepTime(0.05); update(0.05); draw(); if (++n > 80) clearInterval(iv); }, 50);
    }
    else if (route === '#chefedemo') { startLevel(20); setTimeout(() => { vis = new Map(); state.bosses[0].hp = 0; state.bosses[1].hp = 1; state.goals[0].count = 1; renderHUD(); }, 1500); }
    else if (route === '#derrotademo') { startLevel(1); setTimeout(() => { showLose(); const x = document.getElementById('mExtra'); if (x) x.hidden = false; }, 900); }
    else if (route === '#pontosdemo') { startLevel(1); setTimeout(() => { state.score = 1290; renderHUD(); floats.push({ x: cellX(3), y: cellY(4), text: '+90', num: 90, color: '#ffe08a', t: 0, hold: true }); }, 900); }
    else if (route === '#vitoriademo') { startLevel(1); const ivVd = setInterval(() => { if (state && scene === 'play' && !busy) { clearInterval(ivVd); state.score = 16900; showWin(); } }, 200); setTimeout(() => document.querySelectorAll('#modalCard .stars-big img').forEach((im, i) => { if (i < 2) { im.src = ART.nodeImg('vstar') || im.src; im.classList.add('on'); } }), 2600); }
    else {
      if (MESA_ACCOUNT && MESA_ACCOUNT.data && !save.boostLocal) applyCloud(MESA_ACCOUNT.data);
      ticketSyncPending = !!cloud;
      const synced = syncRanking();
      welcomeSync = synced;
      const waitingForAccount = ticketSyncPending && nextLevel() === 1;
      // Só prepara a Home se for o destino da entrada, já com a conta escolhida.
      const preparar = async () => {
        if (needsFirstEntry()) return;
        await Promise.all([
          window.LRHome?.preparar(),
          ticketAutoDue() && TicketAventura.precarregar(ticketPremios(ticketNow().card)),
        ]);
      };
      const enter = () => {
        // O recorde histórico só serve para desbloqueios. A abertura pertence à conta.
        if (needsFirstEntry()) {
          lsSet(RESUME_KEY, '');
          const unseen = !save.introSeen;
          firstTutorial = unseen || !save.tutorialDone;
          if (unseen) { save.introSeen = 1; persist(); }
          playFirst();
        } else {
          openMenu();
          if (!firstTicketDue() && !modalOpen()) takeResume();
          else lsSet(RESUME_KEY, '');
        }
      };
      if (!waitingForAccount) liberar(preparar().catch(() => {}));
      loadingDone.then(enter);
      iapInit();
      if (ticketSyncPending) {
        Promise.race([synced, new Promise((ok) => setTimeout(ok, 3000))]).finally(() => {
          ticketSyncPending = false;
          if (waitingForAccount) liberar(preparar().catch(() => {}));
          queueTicket();
        });
      }
      startWebPay();
      setTimeout(() => checkAppUpdate(), 1200);
      return;
    }
    liberar(); // atalhos que entram diretamente no jogo
  }
  window.LRMedicao?.tela(() => {
    if ($('winV3')?.id === 'winV3') return 'winV3:' + (level?.id ?? '');
    if (preOpen && !$('modal').hidden && $('modalCard').classList.contains('pre')) return 'pre:' + preOpen.id;
    return scene + (scene === 'play' && level ? ':' + level.id : '') + (modalOpen() ? '+janela' : '');
  });
  $('loadingTxt').textContent = T('loading');
  const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 600))]) : Promise.resolve();
  const aiReady = new Promise((r) => ART.loadAI(r));
  fontsReady.then(() => LRCarga.fontes());
  Promise.all([fontsReady, aiReady]).then(boot);
})();

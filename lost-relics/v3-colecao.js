// Lost Relics Gameplay v3 — Item 5b: Colecao de Reliquias (abre na fase 20, 60 dias, 9 conjuntos x 9 cartas, baus 100/250/500)
(function (root) {
  'use strict';

  const ABRE_NA_FASE = 20;
  const SEASON_DAYS = 60;
  const SEASON_MS = SEASON_DAYS * 24 * 3600 * 1000;
  const STAR_CHESTS = [
    { cost: 100, coins: 150, boosters: 1, packs: 1, chest: 'bau_bronze.png' },
    { cost: 250, coins: 350, boosters: 2, packs: 2, chest: 'bau_prata.png' },
    { cost: 500, coins: 800, boosters: 4, packs: 3, chest: 'bau_ouro.png' },
  ];
  const SETS = [
    { id: 'mascara_jade', idx: 1, img: 'assets/v3/colecao_medalhao_1_mascara_jade.png', coins: 200, boosters: 1 },
    { id: 'faca_obsidiana', idx: 2, img: 'assets/v3/colecao_medalhao_2_faca_obsidiana.png', coins: 220, boosters: 1 },
    { id: 'cacau', idx: 3, img: 'assets/v3/colecao_medalhao_3_cacau.png', coins: 240, boosters: 1 },
    { id: 'pena_quetzal', idx: 4, img: 'assets/v3/colecao_medalhao_4_pena_quetzal.png', coins: 260, boosters: 2 },
    { id: 'calendario', idx: 5, img: 'assets/v3/colecao_medalhao_5_calendario.png', coins: 280, boosters: 2 },
    { id: 'ceramica', idx: 6, img: 'assets/v3/colecao_medalhao_6_ceramica.png', coins: 300, boosters: 2 },
    { id: 'jaguar', idx: 7, img: 'assets/v3/colecao_medalhao_7_jaguar.png', coins: 350, boosters: 2 },
    { id: 'concha', idx: 8, img: 'assets/v3/colecao_medalhao_8_concha.png', coins: 380, boosters: 3 },
    { id: 'milho', idx: 9, img: 'assets/v3/colecao_medalhao_9_milho.png', coins: 420, boosters: 3 },
  ];
  // Raridade 1..5 estrelas das 9 cartas dentro de cada conjunto
  const CARD_RARITY = [1, 1, 2, 2, 3, 3, 4, 4, 5];

  function currentSeasonId(now) {
    return Math.floor((now || Date.now()) / SEASON_MS);
  }

  function seasonRemaining(now) {
    const t = now || Date.now();
    const end = (currentSeasonId(t) + 1) * SEASON_MS;
    return Math.max(0, end - t);
  }

  function ensureData(save, now) {
    const sid = currentSeasonId(now);
    if (!save.colecao || typeof save.colecao !== 'object') {
      save.colecao = { season: sid, cards: {}, stars: 0, packs: 0, setClaimed: {}, grandClaimed: false, grandWins: 0 };
    }
    const col = save.colecao;
    // Fim da temporada: cartas e estrelas zeram; itens visuais ganhos (save.owned / grandWins) ficam
    if (col.season !== sid) {
      col.season = sid;
      col.cards = {};
      col.stars = 0;
      col.setClaimed = {};
      col.grandClaimed = false;
    }
    if (!col.cards) col.cards = {};
    if (!col.setClaimed) col.setClaimed = {};
    return col;
  }

  function isUnlocked(save) {
    return Math.max(save.unlocked || 1, save.peak || 1) >= ABRE_NA_FASE;
  }

  function cardKey(setIdx, cardIdx) {
    return setIdx + ':' + cardIdx;
  }

  function setProgress(save, setIdx) {
    const col = ensureData(save);
    let owned = 0;
    for (let c = 0; c < 9; c++) if ((col.cards[cardKey(setIdx, c)] || 0) > 0) owned++;
    return { owned, total: 9, done: owned >= 9, claimed: !!col.setClaimed[setIdx] };
  }

  function totalProgress(save) {
    const col = ensureData(save);
    let owned = 0, setsDone = 0;
    for (let s = 0; s < 9; s++) {
      const p = setProgress(save, s);
      owned += p.owned;
      if (p.done) setsDone++;
    }
    return { owned, total: 81, setsDone, stars: col.stars || 0, packs: col.packs || 0 };
  }

  function grantPack(save, count) {
    if (!isUnlocked(save)) return 0;
    const col = ensureData(save);
    const n = Math.max(1, count | 0);
    col.packs = (col.packs || 0) + n;
    return col.packs;
  }

  // Abre 1 pacote (3 cartas); repetidas viram estrelas (1 por estrela da carta)
  function openPack(save, rand) {
    const col = ensureData(save);
    if ((col.packs || 0) < 1) return null;
    col.packs--;
    const rng = rand || Math.random;
    const drawn = [];
    let starsAdded = 0;
    for (let i = 0; i < 3; i++) {
      const sIdx = Math.floor(rng() * 9);
      // Peso decrescente para raridade mais alta
      const r = rng();
      const cIdx = r < 0.28 ? (rng() < 0.5 ? 0 : 1) : r < 0.56 ? (rng() < 0.5 ? 2 : 3) : r < 0.80 ? (rng() < 0.5 ? 4 : 5) : r < 0.94 ? (rng() < 0.5 ? 6 : 7) : 8;
      const k = cardKey(sIdx, cIdx);
      const rarity = CARD_RARITY[cIdx];
      const prev = col.cards[k] || 0;
      col.cards[k] = prev + 1;
      const isDup = prev > 0;
      if (isDup) { col.stars = (col.stars || 0) + rarity; starsAdded += rarity; }
      drawn.push({ setIdx: sIdx, cardIdx: cIdx, rarity, isDup, set: SETS[sIdx] });
    }
    return { drawn, starsAdded, packsLeft: col.packs };
  }

  function claimStarChest(save, chestIdx) {
    const col = ensureData(save);
    const ch = STAR_CHESTS[chestIdx];
    if (!ch || (col.stars || 0) < ch.cost) return null;
    col.stars -= ch.cost;
    col.packs = (col.packs || 0) + ch.packs;
    return { ...ch };
  }

  function claimSetReward(save, setIdx) {
    const col = ensureData(save);
    const p = setProgress(save, setIdx);
    if (!p.done || p.claimed) return null;
    col.setClaimed[setIdx] = 1;
    return { coins: SETS[setIdx].coins, boosters: SETS[setIdx].boosters };
  }

  function claimGrandPrize(save) {
    const col = ensureData(save);
    const tot = totalProgress(save);
    if (tot.setsDone < 9 || col.grandClaimed) return null;
    col.grandClaimed = true;
    col.grandWins = (col.grandWins || 0) + 1;
    save.owned = save.owned || [];
    if (!save.owned.includes('gem.gold')) save.owned.push('gem.gold');
    return { coins: 2000, skin: 'gem.gold' };
  }

  function hasAttention(save) {
    if (!isUnlocked(save)) return false;
    const col = ensureData(save);
    if ((col.packs || 0) > 0) return true;
    if ((col.stars || 0) >= STAR_CHESTS[0].cost) return true;
    for (let s = 0; s < 9; s++) {
      const p = setProgress(save, s);
      if (p.done && !p.claimed) return true;
    }
    return false;
  }

  // ---------- Tela da Coleção (página inteira): álbum, conjunto, estrelas, pacote e guia ----------
  // Só visual. Regras, prêmios e save ficam nas funções acima.
  const A3 = 'assets/v3/', LN = 'assets/loja-nova/', COIN = 'assets/ui-lr/moeda.webp', STAR = A3 + 'colecao_estrela.png', PACK = A3 + 'colecao_pacote.webp';
  // mesma ordem de entrega do jogo (grantV3Reward)
  const BOOST_IMG = [LN + 'booster_martelo.webp', 'assets/v2/booster_lanca.png', 'assets/fx/serpente/booster_serpente.png', 'assets/v2/booster_tambor.png', 'assets/v2/booster_chuva.png'];
  const GUIDE_KEY = 'lostrelics.colguia';
  let listScroll = 0, cardArtPreloaded = false;
  function preloadCardArt() {
    if (cardArtPreloaded || typeof Image === "undefined") return;
    cardArtPreloaded = true;
    const srcs = [A3 + "colecao_verso.webp", PACK, STAR, ...SETS.map((s) => s.img)];
    for (const src of srcs) {
      try {
        const im = new Image();
        im.decoding = "async";
        im.src = src;
        if (typeof im.decode === "function") im.decode().catch(() => {});
      } catch (e) {}
    }
  }

  const img = (src, cls) => '<img alt="" src="' + src + '"' + (cls ? ' class="' + cls + '"' : '') + '>';
  const num = (n) => (root.I18N && root.I18N.num ? root.I18N.num(n) : String(n));
  const isQuiet = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const guideSeen = () => { try { return !!root.LRStorage.getItem(GUIDE_KEY); } catch (e) { return true; } };
  const guideDone = () => { try { root.LRStorage.setItem(GUIDE_KEY, '1'); } catch (e) {} };
  const setName = (T, s) => T('v3.col.set.' + s.id);

  function daysText(T) {
    const d = Math.max(1, Math.ceil(seasonRemaining() / (24 * 3600 * 1000)));
    try { return new Intl.NumberFormat(root.I18N.locale, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(d); } catch (e) { return T('v3.col.daysLeft', { n: d }); }
  }
  // prêmio sempre em ícone + número
  const chip = (src, n) => '<span class="cl-chip">' + img(src) + '<b>' + num(n) + '</b></span>';
  const prizeChips = (r) => (r.coins ? chip(COIN, r.coins) : '') + BOOST_IMG.slice(0, r.boosters || 0).map((b) => chip(b, 1)).join('') + (r.packs ? chip(PACK, r.packs) : '');
  const bar = (n, total, cls, unit) => '<span class="cl-bar' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.min(100, Math.round(n / total * 100)) + '%"></i><b>' + num(n) + '/' + num(total) + (unit ? ' ' + unit : '') + '</b></span>';
  const btn = (id, text, icon) => '<button type="button" class="cl-go" id="' + id + '">' + (icon ? img(icon) : '') + '<span>' + text + '</span></button>';
  const doneSeal = (text) => '<p class="cl-done">' + img(LN + 'placa_equipado.webp') + '<span>' + text + '</span></p>';

  // texto cabe na arte em qualquer idioma: diminui a letra até o mínimo
  function fit(el, min) {
    if (!el) return;
    const box = el.parentElement;
    let px = parseFloat(getComputedStyle(el).fontSize);
    const cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const extra = [...box.children].reduce((s, c) => s + (c === el ? 0 : c.offsetWidth + 6), 0);
    while (px > min && (el.scrollWidth > w - extra + 1 || el.offsetWidth > w - extra + 1 || el.offsetHeight > h + 1)) el.style.fontSize = (px -= 0.5) + 'px';
  }

  function splitTwoLines(str) {
    const t = (str || '').trim();
    if (t.length <= 13 || !t.includes(' ')) return null;
    const mid = t.length / 2;
    let best = -1, bestDist = 1e9;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === ' ') { const d = Math.abs(i - mid); if (d < bestDist) { bestDist = d; best = i; } }
    }
    if (best <= 0 || best >= t.length - 1) return null;
    return [t.slice(0, best).trim(), t.slice(best + 1).trim()];
  }
  function fitFaixaSvg(el) {
    if (!el) return;
    const svg = el.querySelector('svg');
    if (!svg) return;
    const fullText = (el.getAttribute('aria-label') || svg.textContent || '').trim();
    const measure = (str, baseSize, refText) => {
      let w = 0;
      if (typeof document !== 'undefined' && typeof document.createElementNS === 'function') {
        const probe = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        probe.setAttribute('x', '0'); probe.setAttribute('y', '0'); probe.setAttribute('visibility', 'hidden');
        probe.setAttribute('class', 'lr-faixa-txt');
        probe.setAttribute('font-size', baseSize); probe.style.fontSize = baseSize + 'px';
        probe.textContent = str; svg.appendChild(probe);
        try {
          const ctl = typeof probe.getComputedTextLength === 'function' ? probe.getComputedTextLength() : 0;
          let box = 0; try { box = typeof probe.getBBox === 'function' ? (probe.getBBox().width || 0) : 0; } catch (e) {}
          w = Math.max(ctl || 0, box || 0);
        } finally { svg.removeChild(probe); }
      }
      if (!w && str && typeof document !== 'undefined') {
        try {
          const cs = refText ? getComputedStyle(refText) : {};
          const ctx2d = document.createElement('canvas').getContext('2d');
          if (ctx2d) { ctx2d.font = (cs.fontWeight || '800') + ' ' + baseSize + 'px ' + (cs.fontFamily || 'sans-serif'); w = (ctx2d.measureText(str).width || 0) * 1.08; }
        } catch (e) {}
      }
      return w;
    };
    const two = splitTwoLines(fullText);
    if (two) {
      const uid = 'faixaArc' + Math.random().toString(36).slice(2, 7);
      const escXml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      svg.innerHTML = '<defs>' +
        '<path id="' + uid + 'a" d="M56 84 Q240 20 424 84"/>' +
        '<path id="' + uid + 'b" d="M56 130 Q240 66 424 130"/>' +
        '</defs>' +
        '<text class="lr-faixa-txt" font-size="42" text-anchor="middle"><textPath href="#' + uid + 'a" startOffset="50%">' + escXml(two[0]) + '</textPath></text>' +
        '<text class="lr-faixa-txt" font-size="42" text-anchor="middle"><textPath href="#' + uid + 'b" startOffset="50%">' + escXml(two[1]) + '</textPath></text>';
    }
    const run = () => {
      if (!el.isConnected) return;
      const texts = [...svg.querySelectorAll('text.lr-faixa-txt')];
      if (!texts.length) return;
      if (two && texts.length === 2) {
        const base = 44;
        const maxW = Math.max(measure(two[0], base, texts[0]), measure(two[1], base, texts[1]));
        const size = Math.min(base, base * 314 / (maxW || 314));
        for (const t of texts) {
          t.setAttribute('font-size', size); t.style.fontSize = size + 'px';
          const tp = t.querySelector('textPath');
          if (tp) { tp.setAttribute('font-size', size); tp.style.fontSize = size + 'px'; tp.setAttribute('startOffset', '50%'); }
        }
        return;
      }
      const text = texts[0];
      const arc = svg.querySelector('defs path');
      const base = 60;
      const width = measure((text.textContent || '').trim(), base, text);
      const size = Math.min(base, base * 314 / (width || 314));
      if (arc) arc.setAttribute('d', width && width < 230 ? 'M52 134 Q240 24 428 134' : 'M52 116 Q240 46 428 116');
      text.setAttribute('font-size', size); text.style.fontSize = size + 'px';
      const tp = text.querySelector('textPath');
      if (tp) { tp.setAttribute('font-size', size); tp.style.fontSize = size + 'px'; tp.setAttribute('startOffset', '50%'); }
      text.setAttribute('dy', (size - base) * 0.34);
    };
    run();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    if (root.document && root.document.fonts && root.document.fonts.status !== 'loaded') root.document.fonts.ready.then(run);
  }
  root.LRFitFaixa = fitFaixaSvg;
  function page(opts, view, title, body, foot, onBack) {
    const { T, openModal, sound } = opts;
    const saldo = opts.saldo ? opts.saldo() : opts.save.coins || 0;
    const card = openModal(
      '<header class="cl-head"><button type="button" class="cl-back" id="mBack" aria-label="' + T('close') + '"></button>' +
      '<h2 class="cl-title lr-faixa-svg" aria-label="' + title + '"><svg viewBox="0 0 480 158" role="img" aria-hidden="true"><defs><path id="clFaixaArc" d="M52 116 Q240 46 428 116"/></defs><text class="lr-faixa-txt" font-size="52" text-anchor="middle"><textPath href="#clFaixaArc" startOffset="50%">' + title + '</textPath></text></svg></h2>' +
      '<div class="cl-saldo rk-saldo" aria-label="' + T('shop.coins') + '">' + img(COIN) + '<b>' + num(saldo) + '</b></div></header>' +
      '<div class="cl-body">' + body + '</div>' + (foot ? '<footer class="cl-foot">' + foot + '</footer>' : '')
    );
    card.classList.add('cl-pg', 'cl-' + view);
    card.querySelector('#mBack').onclick = () => { if (sound) sound('click'); onBack(); };
    fitFaixaSvg(card.querySelector('.cl-title'));
    fit(card.querySelector('.cl-foot .cl-go span'), 12);
    fit(card.querySelector('.cl-saldo b'), 9);
    if (root.document.fonts && root.document.fonts.status !== 'loaded') root.document.fonts.ready.then(() => { if (card.isConnected) { fitFaixaSvg(card.querySelector('.cl-title')); fit(card.querySelector('.cl-foot .cl-go span'), 12); } });
    return card;
  }
  const on = (card, sel, fn) => { const b = card.querySelector(sel); if (b) b.onclick = fn; };

  // festa curta do prêmio: o que ganhou aparece grande e a moeda voa dali até o saldo do topo
  function celebrate(card, opts, r, hero) {
    const f = root.document.createElement('div');
    f.className = 'cl-festa'; f.setAttribute('role', 'status');
    f.innerHTML = img(A3 + 'vitoria_raios_sol.png', 'cl-raios') + img(hero, 'cl-festa-hero') + '<p>' + prizeChips(r) + '</p>';
    card.appendChild(f);
    const c = f.querySelector('.cl-chip'), q = c && c.getBoundingClientRect();
    if (opts.fly && r.coins) opts.fly(r.coins, q && { left: q.left, top: q.top, width: q.width, height: q.height });
    const end = () => { f.classList.add('sai'); setTimeout(() => f.remove(), 260); };
    f.onclick = end;
    setTimeout(end, 1900);
  }

  function openAlbumUI(opts, activeSet) {
    preloadCardArt();
    if (typeof activeSet === 'number') return openSetUI(opts, activeSet);
    if (!guideSeen()) return openGuideUI(opts);
    const { save, T, closeModal, persist, sound, onReward } = opts;
    const col = ensureData(save), tot = totalProgress(save);
    // o melhor baú que as estrelas já pagam; sem nenhum, o primeiro que falta
    const bau = [...STAR_CHESTS].reverse().find((c) => tot.stars >= c.cost), next = bau || STAR_CHESTS[0];
    const ready = SETS.findIndex((s, i) => { const p = setProgress(save, i); return p.done && !p.claimed; });
    const grandReady = tot.setsDone >= 9 && !col.grandClaimed;

    const hero = '<section class="cl-hero">' +
        '<div class="cl-hero-art">' + img(A3 + 'vitoria_raios_sol.png', 'cl-raios') + img(LN + 'joias_reliquias_ouro.webp', 'cl-gems') + '</div>' +
        '<div class="cl-hero-txt"><h3>' + T('v3.col.grand') + '</h3><p>' + T(col.grandClaimed ? 'v3.col.allDone' : 'v3.col.goal') + '</p>' +
          '<div class="cl-prizes">' + (col.grandClaimed ? img(LN + 'placa_equipado.webp', 'cl-ok') : '<span class="cl-chip cl-skin"><b>' + T('codex.gem.gold') + '</b></span>' + chip(COIN, 2000)) + '</div></div>' +
        '<button type="button" class="cl-help" id="v3ColHelp" aria-label="' + T('v3.col.guide') + '">?</button>' +
        '<div class="cl-total">' + img(PACK) + bar(tot.owned, 81, '', T('v3.col.cards')) + '</div>' +
      '</section>';
    const line = '<div class="cl-line"><button type="button" class="cl-estrelas" id="v3ColStars">' + img(STAR) + '<b>' + (bau ? '' : num(tot.stars) + '/') + num(next.cost) + '</b>' + img(A3 + next.chest) +
      (bau ? '<i class="cl-dot">!</i>' : '') + '</button><span class="cl-time"><b>' + daysText(T) + '</b></span></div>';
    const sets = '<div class="cl-sets">' + SETS.map((s, i) => {
      const p = setProgress(save, i), st = p.claimed ? 'claimed' : p.done ? 'ready' : '';
      return '<button type="button" class="cl-set ' + st + '" data-set="' + i + '">' + img(s.img, 'cl-med') + '<span class="cl-name">' + setName(T, s) + '</span>' +
        (p.claimed ? img(LN + 'placa_equipado.webp', 'cl-ok') : p.done ? '<span class="cl-get"><b>' + T('v3.col.get') + '</b></span>' : bar(p.owned, 9) + '<span class="cl-win">' + img(COIN) + '<b>' + num(s.coins) + '</b>' + '<span class="cl-bst">' + BOOST_IMG.slice(0, s.boosters).map((b) => img(b)).join('') + '</span></span>') + '</button>';
    }).join('') + '</div>';
    // uma ação principal por vez: grande prêmio > conjunto > baú de estrelas > pacote > como ganhar
    const foot = grandReady ? btn('v3ClaimGrand', T('v3.col.claim')) : ready >= 0 ? btn('v3ColReady', T('v3.col.claim'), SETS[ready].img)
      : bau ? btn('v3ColBau', T('v3.col.claim'), A3 + bau.chest) : tot.packs > 0 ? btn('v3OpenPack', T('v3.col.openPack', { n: tot.packs }), PACK) : btn('v3ColHow', T('v3.col.howTo'), PACK);

    const card = page(opts, 'album', T('v3.col.title'), hero + line + sets, foot, () => { listScroll = 0; closeModal(); });
    const body = card.querySelector('.cl-body');
    body.scrollTop = listScroll;
    body.onscroll = () => { listScroll = body.scrollTop; };
    card.querySelectorAll('.cl-get b').forEach((b) => fit(b, 8));
    card.querySelectorAll('.cl-name').forEach((b) => { let px = 13; while (px > 9 && (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)) b.style.fontSize = (px -= 0.5) + 'px'; });
    const tap = (fn) => () => { if (sound) sound('click'); fn(); };
    card.querySelectorAll('[data-set]').forEach((b) => { b.onclick = tap(() => openSetUI(opts, +b.dataset.set)); });
    on(card, '#v3ColHelp', tap(() => openGuideUI(opts)));
    on(card, '#v3ColHow', tap(() => openWaysUI(opts)));
    on(card, '#v3ColStars', tap(() => openStarsUI(opts)));
    on(card, '#v3ColBau', tap(() => openStarsUI(opts)));
    on(card, '#v3ColReady', tap(() => openSetUI(opts, ready)));
    on(card, '#v3OpenPack', () => startPack(opts));
    on(card, '#v3ClaimGrand', () => {
      const res = claimGrandPrize(save);
      if (!res) return;
      if (sound) sound('win');
      if (onReward) onReward(res);
      if (persist) persist();
      listScroll = 0;
      openAlbumUI(opts);
      celebrate(root.document.querySelector('.cl-pg'), opts, res, LN + 'joias_reliquias_ouro.webp');
    });
    return card;
  }

  function openSetUI(opts, idx) {
    const { save, T, persist, sound, onReward } = opts;
    const col = ensureData(save), s = SETS[idx], p = setProgress(save, idx), packs = col.packs || 0;
    const cards = CARD_RARITY.map((r, c) => {
      const n = col.cards[cardKey(idx, c)] || 0;
      return '<div class="cl-card r' + r + (n ? '' : ' locked') + '">' + (n ? '<i class="cl-halo"></i>' + img(s.img, 'cl-med') : '') +
        '<span class="cl-st">' + img(STAR).repeat(r) + '</span>' + (n > 1 ? '<b class="cl-x">×' + num(n) + '</b>' : '') + '</div>';
    }).join('');
    const goal = '<section class="cl-goal"><button type="button" class="cl-seta" data-go="-1" aria-label="' + setName(T, SETS[(idx + 8) % 9]) + '"></button>' +
      '<div><p>' + T(p.claimed ? 'v3.col.claimed' : p.done ? 'v3.col.setDone' : 'v3.col.setGoal') + '</p><div class="cl-prizes">' + (p.claimed ? img(LN + 'placa_equipado.webp', 'cl-ok') : prizeChips(s)) + '</div>' + bar(p.owned, 9) + '</div>' +
      '<button type="button" class="cl-seta dir" data-go="1" aria-label="' + setName(T, SETS[(idx + 1) % 9]) + '"></button></section>';
    const foot = p.done && !p.claimed ? btn('v3ClaimSet', T('v3.col.claim')) : packs > 0 ? btn('v3OpenPack', T('v3.col.openPack', { n: packs }), PACK)
      : p.claimed ? btn('v3ColBack', T('v3.continue')) : btn('v3ColHow', T('v3.col.howTo'), PACK);
    const back = () => openAlbumUI(opts);
    const card = page(opts, 'set', setName(T, s), goal + '<div class="cl-cards">' + cards + '</div>', foot, back);
    const tap = (fn) => () => { if (sound) sound('click'); fn(); };
    card.querySelectorAll('[data-go]').forEach((b) => { b.onclick = tap(() => openSetUI(opts, (idx + 9 + +b.dataset.go) % 9)); });
    on(card, '#v3ColBack', tap(back));
    on(card, '#v3ColHow', tap(() => openWaysUI(opts, idx)));
    on(card, '#v3OpenPack', () => startPack(opts));
    on(card, '#v3ClaimSet', () => {
      const res = claimSetReward(save, idx);
      if (!res) return;
      if (sound) sound('win');
      if (onReward) onReward(res);
      if (persist) persist();
      openSetUI(opts, idx);
      celebrate(root.document.querySelector('.cl-pg'), opts, res, s.img);
    });
    return card;
  }

  // repetidas viram estrelas; estrelas compram baús
  function openStarsUI(opts) {
    const { save, T, persist, sound, onReward } = opts;
    const stars = ensureData(save).stars || 0;
    const rows = STAR_CHESTS.map((ch, i) => {
      const ok = stars >= ch.cost;
      return '<section class="cl-chest' + (ok ? ' ready' : '') + '">' + img(A3 + ch.chest, 'cl-bau') + '<div class="cl-prizes">' + prizeChips(ch) + '</div>' +
        (ok ? '<button type="button" class="cl-go cl-buy" data-chest="' + i + '"><span>' + num(ch.cost) + '</span>' + img(STAR) + '</button>' : '<div class="cl-need">' + bar(stars, ch.cost) + img(STAR) + '</div>') + '</section>';
    }).join('');
    const card = page(opts, 'stars', T('v3.col.stars'), '<section class="cl-tip">' + img(STAR, 'cl-big') + '<div><b>' + num(stars) + '</b><p>' + T('v3.col.starTip') + '</p></div></section>' + rows, '', () => openAlbumUI(opts));
    card.querySelectorAll('[data-chest]').forEach((b) => {
      b.onclick = () => {
        const res = claimStarChest(save, +b.dataset.chest);
        if (!res) return;
        if (sound) sound('chest');
        if (onReward) onReward({ coins: res.coins, boosters: res.boosters });
        if (persist) persist();
        openStarsUI(opts);
        celebrate(root.document.querySelector('.cl-pg'), opts, res, A3 + 'bau_aberto.png');
      };
    });
    return card;
  }

  const row = (icon, text) => '<section class="cl-row"><span>' + img(icon) + '</span><p>' + text + '</p></section>';
  function openGuideUI(opts) {
    const { T, sound } = opts;
    const done = () => { guideDone(); openAlbumUI(opts); };
    const card = page(opts, 'guide', T('v3.col.title'),
      '<div class="cl-onca">' + img('assets/ui-lr/onca-apontando.webp') + '<h3>' + T('v3.col.guide') + '</h3></div>' +
      row(PACK, T('v3.col.guide1')) + row(LN + 'moedas_saco.webp', T('v3.col.guide2')) + row(STAR, T('v3.col.guide3')),
      btn('v3ColOk', T('beetle.ok')), done);
    on(card, '#v3ColOk', () => { if (sound) sound('click'); done(); });
    return card;
  }
  function openWaysUI(opts, fromSet) {
    const { T, sound } = opts;
    const back = () => openAlbumUI(opts, fromSet);
    const card = page(opts, 'guide', T('v3.col.howTo'),
      '<div class="cl-onca">' + img('assets/ui-lr/onca-bau.webp') + '<h3>' + T('v3.col.howTo') + '</h3></div>' +
      row(A3 + 'bau_fechado.png', T('v3.col.way1')) + row(A3 + 'corrida_icone_evento.png', T('v3.col.way2')) + row('assets/v1/vaso_aceso.png', T('v3.col.way3')),
      btn('v3ColOk', T('beetle.ok')), back);
    on(card, '#v3ColOk', () => { if (sound) sound('click'); back(); });
    return card;
  }

  function startPack(opts) {
    const before = SETS.map((s, i) => setProgress(opts.save, i).done);
    const res = openPack(opts.save);
    if (!res) return;
    if (opts.sound) opts.sound('chest');
    if (opts.persist) opts.persist();
    res.filled = SETS.findIndex((s, i) => !before[i] && setProgress(opts.save, i).done);
    showPackResultUI(opts, res);
  }

  // As três cartas entram viradas e abrem uma por vez. Tocar abre todas.
  function showPackResultUI(opts, res) {
    const { save, T, sound } = opts;
    const html = res.drawn.map((d) => {
      const p = setProgress(save, d.setIdx);
      return '<div class="cl-flip"><div class="cl-flip-box"><div class="cl-flip-in"><div class="cl-verso"></div>' +
        '<div class="cl-card r' + d.rarity + (d.isDup ? ' dup' : '') + '"><i class="cl-halo"></i>' + img(d.set.img, 'cl-med') + '<span class="cl-st">' + img(STAR).repeat(d.rarity) + '</span><i class="cl-luz"></i></div></div></div>' +
        '<div class="cl-res"><b>' + setName(T, d.set) + '</b>' + (d.isDup ? '<span class="cl-dup">' + T('v3.col.dup') + ' <em>+' + d.rarity + img(STAR) + '</em></span>' : '<span class="cl-new"><em>' + T('v3.col.new') + '</em> ' + p.owned + '/9</span>') + '</div></div>';
    }).join('');
    const left = res.packsLeft || 0;
    const back = () => openAlbumUI(opts);
    const foot = res.filled >= 0 ? btn('v3PackSet', T('v3.col.claim'), SETS[res.filled].img) : left > 0 ? btn('v3OpenPack', T('v3.col.openMore', { n: left }), PACK) : btn('v3PackOk', T('v3.continue'));
    const card = page(opts, 'pack', T('v3.col.packTitle'), '<div class="cl-trio">' + html + '</div>' +
      (res.starsAdded ? '<p class="cl-sum">' + T('v3.col.dupTip') + ' <em>+' + num(res.starsAdded) + img(STAR) + '</em></p>' : ''), foot, back);
    const flips = [...card.querySelectorAll('.cl-flip')];
    const show = (f) => { if (!f.isConnected || f.classList.contains('aberta')) return; f.classList.add('aberta'); if (sound) sound('create'); if (flips.every((x) => x.classList.contains('aberta'))) card.classList.add('fim'); };
    flips.forEach((f, i) => {
      if (isQuiet()) { f.classList.add('aberta'); card.classList.add('fim'); } else setTimeout(() => show(f), 620 + i * 620);
    });
    card.querySelector('.cl-body').onclick = () => flips.forEach(show);
    const tap = (fn) => () => { if (sound) sound('click'); fn(); };
    on(card, '#v3PackOk', tap(back));
    on(card, '#v3PackSet', tap(() => openSetUI(opts, res.filled)));
    on(card, '#v3OpenPack', () => startPack(opts));
    return card;
  }

  root.LRColecao = {
    ABRE_NA_FASE,
    SEASON_DAYS,
    STAR_CHESTS,
    SETS,
    CARD_RARITY,
    currentSeasonId,
    seasonRemaining,
    ensureData,
    isUnlocked,
    setProgress,
    totalProgress,
    grantPack,
    openPack,
    claimStarChest,
    claimSetReward,
    claimGrandPrize,
    hasAttention,
    openAlbumUI,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LRColecao;
})(typeof window !== 'undefined' ? window : globalThis);

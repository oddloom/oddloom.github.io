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

  function fmtDays(ms, T) {
    const d = Math.max(1, Math.ceil(ms / (24 * 3600 * 1000)));
    return T('v3.col.daysLeft', { n: d });
  }

  function openAlbumUI(opts, activeSet) {
    const { save, T, openModal, closeModal, onReward, persist, sound } = opts;
    const col = ensureData(save);
    const tot = totalProgress(save);
    const remStr = fmtDays(seasonRemaining(), T);

    let inner = '';
    if (typeof activeSet === 'number') {
      const s = SETS[activeSet];
      const sp = setProgress(save, activeSet);
      const cardsHTML = Array.from({ length: 9 }, (_, c) => {
        const cnt = col.cards[cardKey(activeSet, c)] || 0;
        const rarity = CARD_RARITY[c];
        const starsHTML = Array.from({ length: rarity }, () => '<img alt="" src="assets/v3/colecao_estrela.png">').join('');
        return '<div class="v3-card-tile' + (cnt > 0 ? '' : ' locked') + '">' +
          '<div class="v3-card-stars">' + starsHTML + '</div>' +
          '<img class="v3-card-med" alt="" src="' + s.img + '">' +
          '<div class="v3-card-num">#' + (c + 1) + '</div>' +
          (cnt > 1 ? '<span class="v3-card-dup">×' + cnt + '</span>' : '') +
        '</div>';
      }).join('');
      inner =
        '<div class="v3-col-head">' +
          '<h2>' + T('v3.col.set.' + s.id) + ' (' + sp.owned + '/9)</h2>' +
        '</div>' +
        '<div class="v3-col-cards">' + cardsHTML + '</div>' +
        (sp.done && !sp.claimed
          ? '<button type="button" class="v3-btn-green" id="v3ClaimSet" style="margin-bottom:8px">' + T('v3.col.claimSet') + '</button>'
          : '') +
        '<div class="btns"><button type="button" class="btn dark small" id="v3ColBack">' + T('v3.col.title') + '</button></div>';
    } else {
      const chestsHTML = STAR_CHESTS.map((ch, idx) => {
        const ok = (col.stars || 0) >= ch.cost;
        return '<button type="button" class="v3-col-chest-btn' + (ok ? ' ready' : '') + '" data-chest="' + idx + '"' + (ok ? '' : ' disabled') + '>' +
          '<img alt="" src="assets/v3/' + ch.chest + '">' +
          '<span>' + ch.cost + ' ★</span>' +
        '</button>';
      }).join('');

      const setsHTML = SETS.map((s, idx) => {
        const sp = setProgress(save, idx);
        return '<button type="button" class="v3-col-set' + (sp.done ? ' done' : '') + '" data-set="' + idx + '">' +
          '<img alt="" src="' + s.img + '">' +
          '<span>' + T('v3.col.set.' + s.id) + '</span>' +
          '<b>' + sp.owned + '/9</b>' +
        '</button>';
      }).join('');

      inner =
        '<div class="v3-col-head">' +
          '<h2>' + T('v3.col.title') + '</h2>' +
          '<span class="v3-col-season">' + remStr + '</span>' +
        '</div>' +
        '<div class="v3-col-stats">' +
          '<span>' + tot.owned + '/81 ' + T('v3.col.cards') + '</span>' +
          '<span class="v3-col-stars"><img alt="" src="assets/v3/colecao_estrela.png">' + tot.stars + '</span>' +
        '</div>' +
        (tot.packs > 0
          ? '<div class="v3-col-pack-bar"><button type="button" class="v3-btn-green" id="v3OpenPack">' + T('v3.col.openPack', { n: tot.packs }) + '</button></div>'
          : '') +
        '<div class="v3-col-grand">' +
          '<span>' + T('v3.col.grandPrize') + ' (' + tot.setsDone + '/9)</span>' +
          (tot.setsDone >= 9 && !col.grandClaimed ? '<button type="button" class="v3-btn-green" id="v3ClaimGrand" style="min-width:96px;height:36px;font-size:12px">' + T('v3.event.open') + '</button>' : '') +
        '</div>' +
        '<div class="v3-col-chests">' + chestsHTML + '</div>' +
        '<div class="v3-col-sets">' + setsHTML + '</div>' +
        '<p class="v3-corrida-rules">' + T('v3.col.howToGet') + '</p>';
    }

    const card = openModal(
      '<button type="button" class="v3-btn-close" id="mBack" aria-label="' + T('close') + '"></button>' +
      inner
    );
    card.classList.add('v3-col-card');
    card.querySelector('#mBack').onclick = () => { if (sound) sound('click'); closeModal(); };

    const backBtn = card.querySelector('#v3ColBack');
    if (backBtn) backBtn.onclick = () => { if (sound) sound('click'); openAlbumUI(opts); };

    card.querySelectorAll('[data-set]').forEach((b) => {
      b.onclick = () => { if (sound) sound('click'); openAlbumUI(opts, +b.dataset.set); };
    });
    card.querySelectorAll('[data-chest]').forEach((b) => {
      b.onclick = () => {
        const res = claimStarChest(save, +b.dataset.chest);
        if (!res) return;
        if (sound) sound('chest');
        if (onReward) onReward({ coins: res.coins, boosters: res.boosters });
        if (persist) persist();
        openAlbumUI(opts);
      };
    });
    const op = card.querySelector('#v3OpenPack');
    if (op) op.onclick = () => {
      const res = openPack(save);
      if (!res) return;
      if (sound) sound('chest');
      if (persist) persist();
      showPackResultUI(opts, res);
    };
    const cs = card.querySelector('#v3ClaimSet');
    if (cs) cs.onclick = () => {
      const res = claimSetReward(save, activeSet);
      if (!res) return;
      if (sound) sound('win');
      if (onReward) onReward(res);
      if (persist) persist();
      openAlbumUI(opts, activeSet);
    };
    const cg = card.querySelector('#v3ClaimGrand');
    if (cg) cg.onclick = () => {
      const res = claimGrandPrize(save);
      if (!res) return;
      if (sound) sound('win');
      if (onReward) onReward({ coins: res.coins, skin: res.skin });
      if (persist) persist();
      openAlbumUI(opts);
    };
  }

  // Itens 13-20: cartas entram viradas e abrem uma por vez, com brilho
  function showPackResultUI(opts, res) {
    const { T, openModal, sound } = opts;
    const html = res.drawn.map((d) => {
      const stars = '<img alt="" src="assets/v3/colecao_estrela.png">'.repeat(d.rarity);
      const badge = d.isDup
        ? '<span class="v3-card-badge v3-card-badge-dup">+' + d.rarity + '<img alt="★" src="assets/v3/colecao_estrela.png"></span>'
        : '<span class="v3-card-badge v3-card-badge-new"><span>' + T('v3.col.new') + '</span></span>';
      return '<div class="v3-flip"><div class="v3-flip-in"><div class="v3-flip-back" aria-hidden="true"></div>' +
        '<div class="v3-card-tile' + (d.isDup ? ' is-dup' : ' is-new') + '">' +
          '<div class="v3-card-stars">' + stars + '</div>' +
          '<img class="v3-card-med" alt="' + T('v3.col.set.' + d.set.id) + '" src="' + d.set.img + '">' +
          badge +
        '</div></div></div>';
    }).join('');
    const card = openModal(
      '<button type="button" class="v3-btn-close v3-canto-x" id="mBack" aria-label="' + T('close') + '"></button>' +
      '<h2 class="lr-faixa"><span>' + T('v3.col.packTitle') + '</span></h2>' +
      '<div class="v3-col-cards v3-pack-cards">' + html + '</div>' +
      '<button type="button" class="v3-btn-green v3-pack-ok" id="v3PackOk">' + T('v3.continue') + '</button>'
    );
    card.classList.add('v3-col-card', 'v3-pack-card', 'lr-moldura');
    const flips = [...card.querySelectorAll('.v3-flip')];
    const title = card.querySelector('.lr-faixa');
    for (let px = 21, s = title.firstChild; px > 11 && s.offsetWidth > title.clientWidth * 0.76; ) title.style.fontSize = (px -= 0.5) + 'px';
    card.querySelectorAll('.v3-card-badge-new').forEach((b) => {
      const s = b.firstChild;
      for (let px = 12; px > 7 && s.offsetWidth > b.clientWidth; ) b.style.fontSize = (px -= 0.5) + 'px';
    });
    const quiet = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    flips.forEach((f, i) => {
      if (quiet) return f.classList.add('aberta');
      setTimeout(() => { if (!f.isConnected) return; f.classList.add('aberta'); if (sound) sound('create'); }, 520 + i * 620);
    });
    const back = () => { if (sound) sound('click'); openAlbumUI(opts); };
    card.querySelector('#mBack').onclick = back;
    card.querySelector('#v3PackOk').onclick = back;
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

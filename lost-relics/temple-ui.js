// Tela do Templo (Reino + Colheita + Mascotes) integrada ao Lost Relics.
// Lê tudo de COLHEITA_DATA + Colheita (motor data-driven); sem texto fixo e sem citar número de fases/mapas.
(function (root) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let H = null;   // hooks injetados por game.js
  let g = null;   // instância do motor Colheita
  let D = null;   // COLHEITA_DATA
  let plantsBy = {}, foodsBy = {}, itemsBy = {}, supBy = {};
  let ui = { open: false, tab: 'harvest', edit: false, sel: null, src: null, shownCoins: 0, sig: '', sheetOpen: false };
  let cardEl = null, rootEl = null, sheetBackEl = null, sheetEl = null, toastEl = null, tickIv = 0, toastT = 0;

  function artTag(src, fallback, cls) {
    const c = cls || 'tp-art';
    const fb = esc(fallback || '');
    if (!src) return '<span class="tp-em">' + fb + '</span>';
    return '<span class="tp-imgwrap"><img class="' + c + '" src="' + esc(src) + '" alt="" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="tp-em" hidden>' + fb + '</span></span>';
  }

  function coinTag() {
    const src = H && H.coinImg ? H.coinImg() : '';
    return src ? '<img class="tp-coin-ic" src="' + esc(src) + '" alt="">' : '🪙';
  }

  function fmt(ms) {
    const T = g.T;
    const s = Math.ceil(Math.max(0, ms) / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? h + T('hour') + ' ' + String(m).padStart(2, '0') + T('min') : m + ':' + String(r).padStart(2, '0');
  }

  function tm(ms) {
    return '<span data-end="' + (g.now() + ms) + '">' + fmt(ms) + '</span>';
  }

  function localeOf() {
    const l = (g && g.lang) || 'pt';
    return ({ pt: 'pt-BR', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', id: 'id-ID', ja: 'ja-JP', hi: 'hi-IN' })[l] || 'pt-BR';
  }

  function fmtNum(n) {
    try { return Math.round(n || 0).toLocaleString(localeOf()); } catch (e) { return String(Math.round(n || 0)); }
  }

  function playSfx(name) {
    try { if (H && H.sound) H.sound(name); } catch (e) {}
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => { if (toastEl) toastEl.classList.remove('on'); }, 2200);
  }

  function errToast(code, res) {
    const k = 'err_' + (code || 'other');
    const vars = res && res.need != null ? { n: res.need } : null;
    const txt = g.T(k, vars);
    toast(txt === k ? g.T('err_other') : txt);
  }

  // ---------- animações de ganho/gasto indo/vindo do saldo ou celeiro ----------
  function flyHtml(html, cls, fromEl, toEl) {
    if (!fromEl || !toEl) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    if (!a.width && !a.height) return;
    if (!b.width && !b.height) return;
    const el = document.createElement('div');
    el.className = 'tp-fly ' + cls;
    el.innerHTML = html;
    document.body.appendChild(el);
    const x0 = a.left + a.width / 2 - 22, y0 = a.top + a.height / 2 - 12;
    const x1 = b.left + b.width / 2 - 22, y1 = b.top + b.height / 2 - 12;
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anim = el.animate([
      { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.9)', opacity: 1 },
      { transform: 'translate(' + (x0 + (x1 - x0) * 0.38) + 'px,' + Math.max(8, Math.min(y0, y1) - 34) + 'px) scale(1.22)', opacity: 1, offset: 0.38 },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.82)', opacity: 0.15 },
    ], { duration: reduce ? 1 : 820, easing: 'cubic-bezier(.2,.8,.2,1)' });
    anim.onfinish = () => el.remove();
  }

  // 03/12: faísca de colheita sobre o canteiro (folhas + estrelas). Modo LEVE: poucas partículas; sem movimento: nenhuma
  function harvestBurst(el, n) {
    if (!el || !el.getBoundingClientRect) return;
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !el.animate) return;
    const lite = document.documentElement.classList.contains('gfx-lite');
    const a = el.getBoundingClientRect();
    if (!a.width && !a.height) return;
    const cx = a.left + a.width / 2, cy = a.top + a.height * 0.45;
    const glyphs = ['✦', '🍃', '✨', '🍃'];
    const count = lite ? 4 : Math.min(12, 6 + (n || 0));
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'tp-hv'; p.textContent = glyphs[i % glyphs.length];
      p.style.color = i % 2 ? '#ffe27a' : '#9be86a';
      document.body.appendChild(p);
      const ang = (-Math.PI / 2) + (i / count - 0.5) * Math.PI * 1.5 + (Math.random() - 0.5) * 0.4;
      const dist = 34 + Math.random() * 40;
      const x1 = cx + Math.cos(ang) * dist, y1 = cy + Math.sin(ang) * dist - 10;
      const an = p.animate([
        { transform: 'translate(' + cx + 'px,' + cy + 'px) scale(.4) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(1.15) rotate(' + (Math.random() * 120 - 60) + 'deg)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + x1 + 'px,' + (y1 + 22) + 'px) scale(.7) rotate(' + (Math.random() * 200 - 100) + 'deg)', opacity: 0 },
      ], { duration: 640 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.3,1)' });
      an.onfinish = () => p.remove();
    }
  }

  function bumpEl(el) {
    if (!el) return;
    el.classList.remove('tp-bump');
    void el.offsetWidth;
    el.classList.add('tp-bump');
    setTimeout(() => { if (el) el.classList.remove('tp-bump'); }, 420);
  }

  function tweenCoins(to) {
    const numEl = rootEl && rootEl.querySelector('#tpBalNum');
    const pillEl = rootEl && rootEl.querySelector('#tpBal');
    const from = ui.shownCoins;
    ui.shownCoins = to;
    if (!numEl) return;
    bumpEl(pillEl);
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || from === to) { numEl.textContent = fmtNum(to); return; }
    const t0 = performance.now(), dur = 460;
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur);
      numEl.textContent = fmtNum(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  function init(hooks) {
    H = hooks || {};
    D = root.COLHEITA_DATA;
    if (!D || !root.Colheita) return false;
    plantsBy = {}; foodsBy = {}; itemsBy = {}; supBy = {};
    D.plants.forEach((p) => { plantsBy[p.id] = p; });
    D.foods.forEach((f) => { foodsBy[f.id] = f; });
    D.items.forEach((i) => { itemsBy[i.id] = i; });
    D.supplies.forEach((s) => { supBy[s.id] = s; });

    const storage = {
      get: () => {
        const sv = H.getSave ? H.getSave() : null;
        if (sv && sv.colheita) return sv.colheita;
        try { return root.LRStorage ? root.LRStorage.getItem(root.Colheita.KEY) : null; } catch (e) { return null; }
      },
      set: (k, v) => {
        try {
          const parsed = typeof v === 'string' ? JSON.parse(v) : v;
          const sv = H.getSave ? H.getSave() : null;
          if (sv) { sv.colheita = parsed; if (H.persist) H.persist(); }
          if (root.LRStorage) root.LRStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(parsed));
        } catch (e) {}
      },
    };
    const wallet = {
      get: () => { const sv = H.getSave ? H.getSave() : null; return sv ? Math.max(0, Math.floor(sv.coins || 0)) : 0; },
      add: (n) => {
        const sv = H.getSave ? H.getSave() : null;
        if (!sv) return;
        sv.coins = Math.max(0, Math.floor((sv.coins || 0) + n));
        if (H.persist) H.persist();
        if (H.paintWallet) H.paintWallet();
      },
    };

    g = root.Colheita.create({
      data: D,
      getLang: () => (H.getLang ? H.getLang() : 'pt'),
      storage,
      wallet,
      hooks: {
        onChange: () => {
          if (H.paintMenu) H.paintMenu();
        },
      },
    });
    g.load();
    // migra save antigo do localStorage para save.colheita se existir
    const sv = H.getSave ? H.getSave() : null;
    if (sv && !sv.colheita) { sv.colheita = g.serialize(); }

    g.on((e) => {
      if (!ui.open || !rootEl) return;
      if (e.type === 'coins') {
        const bal = rootEl.querySelector('#tpBal');
        const src = ui.src || rootEl.querySelector('#tpBoard') || bal;
        if (e.delta < 0) flyHtml('−' + fmtNum(-e.delta) + ' ' + coinTag(), 'loss', bal, src);
        else { flyHtml('+' + fmtNum(e.delta) + ' ' + coinTag(), 'gain', src, bal); playSfx('chest'); }
        tweenCoins(g.coins());
      } else if (e.type === 'harvest') {
        const f = foodsBy[e.food];
        const dst = rootEl.querySelector('[data-food-pill="' + e.food + '"]') || rootEl.querySelector('#tpFoods');
        const src = ui.src || rootEl.querySelector('#tpBoard');
        flyHtml('+' + e.n + ' ' + artTag(f && f.art, f && f.icon, 'tp-fly-ic'), 'gain food-gain', src, dst);
        bumpEl(dst);
        harvestBurst(src, e.n);
        playSfx('chest');
        toast(g.T('gotHarvest', { n: e.n, food: g.nm(f) }));
      } else if (e.type === 'feed') {
        const pet = D.pets.find((p) => p.id === e.pet);
        const f = foodsBy[e.food];
        const dst = rootEl.querySelector('[data-pet-card="' + e.pet + '"]');
        const src = ui.src || dst;
        flyHtml('+' + e.xp + ' XP ' + artTag(f && f.art, f && f.icon, 'tp-fly-ic'), 'gain xp-gain', src, dst);
        bumpEl(dst);
        playSfx('click');
        toast(g.T('fed', { pet: g.nm(pet), food: g.nm(f), xp: e.xp }));
      } else if (e.type === 'kingdom') {
        const part = (D.kingdom.parts || []).find((p) => p.id === e.part);
        playSfx(e.complete ? 'win' : 'chest');
        toast(e.complete ? g.T('kingdomAll') : g.T('kingdomBought', { part: g.nm(part) }));
        ui.kpop = e.part;
        setTimeout(() => { ui.kpop = null; }, 900);
      } else if (e.type === 'levelUp') {
        const pet = D.pets.find((p) => p.id === e.pet);
        playSfx('win');
        setTimeout(() => { if (ui.open) toast('★ ' + g.T('levelUp', { pet: g.nm(pet) })); }, 900);
      }
    });
    if (root.LRSantuario) {
      root.LRSantuario.init(H, g, { back: () => (ui.direct ? close() : open()), harvest: () => { open(); ui.tab = 'harvest'; render(); }, close: () => close(), fmtNum });
    }
    return true;
  }

  function syncFromSave() {
    if (!g || !H || !H.getSave) return;
    const sv = H.getSave();
    if (sv && sv.colheita) g.hydrate(sv.colheita);
    if (ui.open) render();
    if (root.LRSantuario) root.LRSantuario.refresh();
  }

  function act(fn, srcEl) {
    ui.src = srcEl || null;
    const r = fn();
    ui.src = null;
    if (r && r.ok === false) errToast(r.error, r);
    render();
    return r;
  }

  // tab: 'harvest' ou 'santuario' quando a tela inicial abre direto; aí o voltar sai pra tela inicial
  function open(tab) {
    if (!g || !H || !H.openModal) return;
    ui.direct = !!tab;
    if (tab === 'santuario' && root.LRSantuario) { ui.open = false; root.LRSantuario.open(); return; }
    ui.open = true;
    ui.arteColheita = false;
    ui.tab = tab === 'harvest' ? tab : null; // null = tela inicial do Templo (2 opcoes: Colheita e Mascotes)
    ui.edit = false;
    ui.sel = null;
    ui.sheetOpen = false;
    ui.shownCoins = g.coins();
    ui.zsel = null;
    if (H.track) H.track('temple_open', { level: g.view().temple.level });

    const PLATE = 'assets/ui-lr/placa-titulo.webp', COINSRC = (H && H.coinImg && H.coinImg()) || 'assets/ui-lr/moeda.webp';
    cardEl = H.openModal(
      '<div class="tp-wrap" id="tpRoot">' +
        '<header class="sp-head tp-top">' +
          '<button type="button" class="sp-back tp-back" id="tpBack" aria-label="' + esc(g.T('back')) + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg></button>' +
          '<h2 class="tp-plate" style="background-image:url(' + esc(PLATE) + ')"><span id="tpTitle"></span></h2>' +
          '<div class="sp-wallet tp-bal">' +
            '<button type="button" class="sp-coins" id="tpBal"><img class="coin" alt="" src="' + esc(COINSRC) + '"><b id="tpBalNum">0</b></button>' +
            '<button type="button" class="sp-gems tp-lvl" id="tpLvl" tabindex="-1"></button>' +
          '</div>' +
        '</header>' +
        '<div class="tp-meta"><span class="fz-chip streak" id="tpStreak" hidden></span></div>' +
        '<div class="tp-body" id="tpBody"></div>' +
        '<div class="tp-toast" id="tpToast" role="status" aria-live="polite"></div>' +
        '<div class="tp-sheet-back" id="tpSheetBack" hidden><div class="tp-sheet" id="tpSheet"></div></div>' +
      '</div>'
    );
    cardEl.classList.add('shop-page', 'temple-page');
    rootEl = cardEl.querySelector('#tpRoot');
    sheetBackEl = rootEl.querySelector('#tpSheetBack');
    sheetEl = rootEl.querySelector('#tpSheet');
    toastEl = rootEl.querySelector('#tpToast');

    rootEl.querySelector('#tpBack').onclick = () => { playSfx('click'); handleBack(); };
    sheetBackEl.addEventListener('click', (e) => { if (e.target === sheetBackEl) closeSheet(); });

    clearInterval(tickIv);
    tickIv = setInterval(tick, 1000);
    render();
  }

  function close() {
    clearInterval(tickIv); tickIv = 0; stopZoo();
    clearTimeout(toastT); toastT = 0;
    ui.open = false; ui.sheetOpen = false; ui.sel = null; ui.edit = false;
    cardEl = rootEl = sheetBackEl = sheetEl = toastEl = null;
    if (H && H.closeModal) H.closeModal();
    if (H && H.paintMenu) H.paintMenu();
    if (H && H.paintEnergy) H.paintEnergy();
  }

  function closeSheet() {
    if (!sheetBackEl) return;
    sheetBackEl.hidden = true;
    sheetBackEl.classList.remove('pp');
    sheetEl.innerHTML = '';
    ui.sheetOpen = false;
  }

  function openSheet(html, bind) {
    if (!sheetBackEl || !sheetEl) return;
    sheetEl.innerHTML = html;
    sheetBackEl.hidden = false;
    ui.sheetOpen = true;
    if (bind) bind(sheetEl);
  }

  // sai do Templo para o Santuário sem fechar a janela do jogo
  function openSantuario() {
    clearInterval(tickIv); tickIv = 0; stopZoo();
    ui.open = false; ui.sheetOpen = false; ui.sel = null; ui.edit = false;
    cardEl = rootEl = sheetBackEl = sheetEl = toastEl = null;
    root.LRSantuario.open();
  }

  function handleBack() {
    if (root.LRSantuario && root.LRSantuario.isOpen()) return root.LRSantuario.handleBack();
    if (!ui.open) return false;
    if (ui.sheetOpen) { closeSheet(); return true; }
    if (ui.sel) { ui.sel = null; render(); return true; }
    if (ui.tab && !ui.direct) { ui.tab = null; ui.edit = false; render(); return true; }
    close();
    return true;
  }

  function sigOf(v) {
    return JSON.stringify([
      ui.tab, ui.edit, ui.sel, v.coins, v.kingdom.stage, v.area.cols, v.area.rows, !!v.area.pending,
      v.water.n, !!v.water.nextMs, v.food, v.temple.level, v.daily.streak,
      v.daily.goals.map((x) => [x.cur, x.claimed]),
      v.pets.map((p) => [p.hasHouse, p.houseReady, p.xp, p.level]),
      v.placed.map((o) => [o.uid, o.id, o.x, o.y, o.built, o.crop && [o.crop.plant, o.crop.ready, cropStage(o.crop.progress), o.crop.water, o.crop.fert]]),
    ]);
  }

  // 03/12: estágio visual do plantio (1 montinho, 2 broto, 3 crescendo, 4 quase pronto; 5 = pronto, arte da planta)
  function cropStage(prog) { return prog < 0.18 ? 1 : prog < 0.42 ? 2 : prog < 0.72 ? 3 : 4; }

  function tick() {
    if (!ui.open || !rootEl) { clearInterval(tickIv); tickIv = 0; return; }
    if (ui.gest && Date.now() - (ui.gestT || 0) < 4000) return; // dedo/mouse no meio de arrastar ou pinçar: não troca o DOM debaixo do gesto
    const v = g.view();
    if (sigOf(v) !== ui.sig) { render(); return; }
    const t = g.now();
    rootEl.querySelectorAll('[data-end]:not(i)').forEach((el) => { el.textContent = fmt(Math.max(0, +el.dataset.end - t)); });
    rootEl.querySelectorAll('i[data-s]').forEach((el) => {
      const s = +el.dataset.s, en = +el.dataset.e;
      el.style.width = Math.round(Math.max(0, Math.min(1, (t - s) / Math.max(1, en - s))) * 100) + '%';
    });
  }

  function render() {
    if (!ui.open || !rootEl) return;
    const T = g.T, v = g.view();
    ui.sig = sigOf(v);
    const titleKey = ui.tab === 'kingdom' ? 'tabKingdom' : ui.tab === 'harvest' ? 'tabHarvest' : ui.tab === 'pets' ? 'tabPets' : 'title';
    rootEl.querySelector('#tpTitle').textContent = T(titleKey);
    rootEl.querySelector('#tpLvl').textContent = T('templeLvl', { n: v.temple.level });
    const stEl = rootEl.querySelector('#tpStreak');
    stEl.hidden = !(v.daily.streak > 0);
    if (v.daily.streak > 0) stEl.textContent = '🔥 ' + T('streak', { n: v.daily.streak });
    rootEl.querySelector('.tp-plate').classList.toggle('long', (T(titleKey) || '').length > 11);
    rootEl.querySelector('#tpBalNum').textContent = fmtNum(ui.shownCoins);

    const readyDaily = v.daily.goals.filter((x) => x.ready).length;
    const harvestBadge = v.readyCount + readyDaily;
    const foodTotal = Object.values(v.food).reduce((a, b) => a + (+b || 0), 0);
    const petReady = foodTotal > 0 && v.pets.some((p) => p.houseReady);
    const kingdomReady = !!(v.kingdom.next && v.coins >= v.kingdom.next.cost);

    const body = rootEl.querySelector('#tpBody');
    rootEl.classList.toggle('tp-is-hub', !ui.tab);
    // Colheita 2.5D: a fazenda vira o fundo da tela inteira e todo o HUD flutua por cima (design system: docs/design-system-colheita.md)
    const farm = ui.tab === 'harvest' && !!v.iso;
    rootEl.classList.toggle('tp-farm', farm);
    // Reino: a cena ocupa a tela inteira, cabeçalho e lista de peças flutuam por cima (a lista rola sozinha)
    const kfull = ui.tab === 'kingdom';
    rootEl.classList.toggle('tp-kfull', kfull);
    if (cardEl) cardEl.classList.toggle('kingdom-full', kfull);
    if (cardEl) cardEl.classList.toggle('farm-full', farm);
    // arte antes da Colheita: só quando a aba é aberta, não a cada repintura
    if (ui.tab === 'harvest' && !ui.arteColheita && root.LRV3) root.LRV3.mostraTela('colheita');
    ui.arteColheita = ui.tab === 'harvest';
    if (!ui.tab) renderHub(body, harvestBadge, petReady, kingdomReady);
    else if (ui.tab === 'kingdom') renderKingdomTab(body, v);
    else if (ui.tab === 'harvest') { if (v.iso) renderIsoHarvestTab(body, v); else renderHarvestTab(body, v); }
    else renderPetsTab(body, v);
  }

  function renderHub(body, harvestBadge, petReady, kingdomReady) {
    const T = g.T;
    body.innerHTML =
      '<div class="menu-buttons tp-hub">' +
        '<button type="button" class="btn dark" id="tpGoKingdom">' + esc(T('tabKingdom')) + '</button>' +
        '<button type="button" class="btn dark" id="tpGoHarvest">' + esc(T('tabHarvest')) + (harvestBadge ? ' !' : '') + '</button>' +
        '<button type="button" class="btn dark" id="tpGoPets">' + esc((root.LRSantuario && root.LRSantuario.title()) || T('tabPets')) + (root.LRSantuario && root.LRSantuario.hasAttention() ? ' !' : '') + '</button>' +
      '</div>';
    body.querySelector('#tpGoKingdom').onclick = () => { playSfx('click'); ui.tab = 'kingdom'; ui.sel = null; render(); };
    body.querySelector('#tpGoHarvest').onclick = () => { playSfx('click'); ui.tab = 'harvest'; ui.sel = null; render(); };
    body.querySelector('#tpGoPets').onclick = () => { playSfx('click'); if (root.LRSantuario) { openSantuario(); return; } ui.tab = 'pets'; ui.edit = false; ui.sel = null; render(); };
  }

  function renderFoodsStrip(v) {
    return '<div class="tp-card tp-foods" id="tpFoods"><span class="tp-card-lbl">' + esc(g.T('foodTitle')) + '</span><div class="tp-food-list">' +
      D.foods.map((f) =>
        '<span class="tp-food-pill" data-food-pill="' + f.id + '" title="' + esc(g.nm(f)) + '">' +
        artTag(f.art, f.icon, 'tp-mini-ic') + '<b>' + (v.food[f.id] || 0) + '</b></span>'
      ).join('') + '</div></div>';
  }

  function renderKingdomTab(body, v) {
    const T = g.T, k = v.kingdom;
    const layers = (k.stageArt || []).map((src, i) =>
      '<img class="tp-klayer' + (i === k.stage ? ' on' : '') + (i === k.stage && ui.kpop ? ' pop' : '') + '" data-stage="' + i + '" src="' + esc(src) + '" alt="" decoding="async" onerror="this.remove()">').join('');
    const prov = k.parts.map((p, i) =>
      '<i class="tp-kcol ' + p.state + '" style="--i:' + i + '"><b>' + esc(p.icon) + '</b></i>').join('');
    body.innerHTML =
      '<div class="tp-card tp-kingdom">' +
        '<div class="tp-kscene" id="tpBoard" data-stage="' + k.stage + '">' +
          layers +
          '<div class="tp-kprov" aria-hidden="true">' + prov + '</div>' +
          '<span class="tp-kstage">' + esc(T('kingdomStage', { n: k.stage, m: k.total })) + '</span>' +
        '</div>' +
        '<div class="tp-kpanel">' +
        '<p class="tp-khint">' + esc(k.complete ? T('kingdomAll') : T('kingdomHint')) + '</p>' +
        '<div class="tp-klist">' +
          k.parts.map((p, i) =>
            '<div class="tp-kstep ' + p.state + '" data-part="' + p.id + '">' +
              '<span class="tp-kic" aria-hidden="true">' + esc(p.icon) + '</span>' +
              '<span class="tp-kinfo"><span class="tp-kname">' + esc(p.name) + '</span>' +
                (p.unlock ? '<small class="tp-kunlock">' + esc(T('kingdomUnlockFmt', { txt: p.unlock })) + '</small>' : '') +
              '</span>' +
              (p.state === 'done'
                ? '<span class="tp-kdone">✓ ' + esc(T('kingdomDone')) + '</span>'
                : '<button type="button" class="tp-kbuy" data-buy="' + p.id + '"' + (p.state === 'next' ? '' : ' disabled') + '>' +
                    esc(T('kingdomBuy')) + ' · ' + coinTag() + ' ' + fmtNum(p.cost) + '</button>') +
            '</div>').join('') +
        '</div>' +
        '</div>' +
      '</div>';
    const btn = body.querySelector('[data-buy]:not([disabled])');
    if (btn) btn.onclick = () => { playSfx('click'); act(() => g.buildKingdom(), body.querySelector('#tpBoard')); };
  }


  // ---------- Colheita 2.5D isometrica (estilo Colheita Feliz) ----------
  function openDailySheet(v) {
    const T = g.T;
    const goalsHtml = v.daily.goals.map((dg) =>
      '<div class="tp-dgoal' + (dg.claimed ? ' done' : dg.ready ? ' ready' : '') + '">' +
        '<div class="tp-dg-info"><span>' + esc(dg.name) + '</span><small>' + dg.cur + '/' + dg.target + '</small></div>' +
        (dg.claimed
          ? '<span class="tp-dg-done">✓ ' + esc(T('claimed')) + '</span>'
          : dg.ready
            ? '<button type="button" class="tp-btn sm gold" data-claim="' + dg.id + '">' + esc(T('claim')) + ' +' + dg.rewardCoins + ' ' + coinTag() + '</button>'
            : '<span class="tp-dg-rew">+' + dg.rewardCoins + ' ' + coinTag() + '</span>') +
      '</div>'
    ).join('');
    openSheet(
      '<h3>' + esc(T('dailyTitle')) + '</h3>' +
      renderFoodsStrip(v) +
      '<div class="tp-daily-list" style="margin-top:8px">' + goalsHtml + '</div>' +
      '<div class="tp-sheet-act"><button type="button" class="tp-btn" id="tpShClose">' + esc(T('close')) + '</button></div>',
      (s) => {
        s.querySelectorAll('[data-claim]').forEach((b) => {
          b.onclick = () => { act(() => g.claimDaily(b.dataset.claim), b); closeSheet(); };
        });
        s.querySelector('#tpShClose').onclick = closeSheet;
      }
    );
  }

  // ---------- Colheita em tela cheia (03/12, redesign) — ver docs/design-system-colheita.md ----------
  // Geometria do bloco (FZ): losango 128x64 (2:1) + lateral; caixa do bloco 128x92. Luz de cima-esquerda em todas as artes.
  const FZ = { tw: 128, th: 92, dx: 64, dy: 32, face: 64 };
  function farmStage(vis) {
    // palco no formato da arte de fundo (9:16); a grade ocupa ~78% da largura e fica no centro da clareira
    const gridW = vis * FZ.tw;
    const W = Math.round(Math.max(820, gridW / 0.78));
    const H = Math.round(W * 16 / 9);
    return { W, H, cx: W / 2, cy: Math.round(H * 0.52) };
  }
  function renderIsoHarvestTab(body, v) {
    const T = g.T, I = v.iso, F = v.area.field, w = v.water, A = I.farm || {};
    const tool = ui.tool || 'plant';
    const lite = document.documentElement.classList.contains('gfx-lite');
    const oldWrap = body.querySelector('#tpBoard.tp-iso-wrap');
    if (oldWrap) ui.is = { x: oldWrap.scrollLeft, y: oldWrap.scrollTop };

    // estado de cada célula (c,r). A grade inteira aparece (qualquer quadrado pode ser comprado); o enquadramento
    // inicial (fit) cobre só o quadrado das zonas abertas/em obra (mínimo 5x5)
    const cellZone = {};
    const buy = []; // quadrados à venda, na ordem da tabela
    let openCount = 0, totalCount = 0, pendCell = null, fit = 5;
    const vis = Math.min(I.cols, I.rows);
    (F.zones || []).forEach((z) => {
      z.rects.forEach((rc) => {
        if (z.state === 'open' || z.state === 'pending') fit = Math.max(fit, rc[0] + rc[2], rc[1] + rc[3]);
        for (let x = rc[0]; x < rc[0] + rc[2]; x++) {
          for (let y = rc[1]; y < rc[1] + rc[3]; y++) {
            cellZone[x + ',' + y] = z;
            totalCount++;
            if (z.state === 'open') openCount++;
            if (z.state === 'pending' && !pendCell) pendCell = { x, y, z };
            if (z.state === 'next' || z.state === 'locked') buy.push({ x, y, z });
          }
        }
      });
    });
    fit = Math.min(fit, vis);
    buy.sort((a, b) => a.z.id - b.z.id);
    // o botão "Expandir terreno" aponta: a obra em andamento; senão um quadrado que dá para pagar; senão o primeiro fechado
    const affordCell = buy.find((b) => !b.z.needKingdom && v.coins >= b.z.cost) || null;
    const nextCell = pendCell || affordCell || buy[0] || null;
    const S = farmStage(vis);
    const gy0 = S.cy - (vis - 1) * FZ.dy - FZ.face / 2; // topo da caixa do bloco (0,0)
    const zoom = isoZoomGet();
    const placedBy = {};
    v.placed.forEach((o) => { placedBy[o.x + ',' + o.y] = o; });

    let tilesHtml = '', labelsHtml = '';
    for (let r = 0; r < vis; r++) {
      for (let c = 0; c < vis; c++) {
        const k = c + ',' + r;
        const z = cellZone[k];
        const o = placedBy[k];
        const left = Math.round(S.cx + (c - r) * FZ.dx - FZ.tw / 2);
        const top = Math.round(gy0 + (c + r) * FZ.dy);
        const isOpen = z && z.state === 'open';
        let tileImg = A.grass, extra = '', cls = 'fz-tile ' + (isOpen ? 'open' : z && z.state === 'pending' ? 'pending' : 'locked');
        if (isOpen) {
          const wet = o && o.crop && o.crop.water > 0;
          tileImg = wet ? A.wet : A.soil;
          if (wet) cls += ' wet';
          if (o && o.crop) {
            const p = plantsBy[o.crop.plant];
            const st = o.crop.ready ? 5 : cropStage(o.crop.progress);
            const spr = (p.sprites && p.sprites[st - 1]) || p.art;
            extra += '<img class="fz-stake" src="' + esc(A.stake) + '" alt="">' +
              '<span class="fz-pips s' + st + '" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
            if (o.crop.ready) {
              cls += ' ready';
              extra += '<img class="fz-crop st5" src="' + esc(spr) + '" alt="">';
              // o ícone "pronto" fica numa camada própria por cima de todos os blocos (senão a planta da frente cobre); tocar nele colhe
              labelsHtml += '<button type="button" class="fz-rdy" data-uid="' + o.uid + '" aria-label="' + esc(T('harvest') + ' · ' + g.nm(p)) + '" style="left:' + (left + 64) + 'px;top:' + (top - 74) + 'px"><img src="' + esc(p.ready || p.art) + '" alt=""></button>';
            } else {
              cls += ' growing';
              extra += '<img class="fz-crop st' + st + '" src="' + esc(spr) + '" alt="">';
              labelsHtml += '<span class="fz-tag" style="left:' + (left + 64) + 'px;top:' + (top + 50) + 'px"><span data-end="' + (g.now() + o.crop.msLeft) + '">' + tm(o.crop.msLeft) + '</span>' +
                '<span class="fz-prog"><i data-s="' + (g.now() + o.crop.msLeft - o.crop.total) + '" data-e="' + (g.now() + o.crop.msLeft) + '" style="width:' + Math.round(o.crop.progress * 100) + '%"></i></span></span>';
            }
          }
        } else if (z && z.state === 'pending') {
          const r0 = z.rects[0];
          if (c === r0[0] && r === r0[1]) labelsHtml += '<span class="fz-tag build" style="left:' + (left + 64) + 'px;top:' + (top + 18) + 'px">🚧 ' + tm(z.msLeft) + '</span>';
        }
        tilesHtml += '<button type="button" class="' + cls + '" data-c="' + c + '" data-r="' + r + '"' +
          (o ? ' data-uid="' + o.uid + '"' : '') +
          ' style="left:' + left + 'px;top:' + top + 'px;z-index:' + (c + r + 2) + '" aria-label="' + esc(T('plotsLbl')) + ' ' + (c + 1) + ',' + (r + 1) + '">' +
          '<img class="fz-block" src="' + esc(tileImg) + '" alt="" decoding="async">' + extra +
          '<span class="tp-iso-hit" aria-hidden="true"></span>' +
        '</button>';
      }
    }
    // decoração de relíquia nas pontas da grade (não recebe toque)
    // totem e pilar atrás da borda de trás da grade (nas pontas esquerda e direita da borda de cima)
    const ey = S.cy - vis * FZ.dy / 2;
    const deco = '<img class="fz-deco totem" src="' + esc(A.totem) + '" alt="" style="left:' + Math.round(S.cx - vis * FZ.dx / 2 - 92) + 'px;top:' + Math.round(ey - 150) + 'px;z-index:1">' +
      '<img class="fz-deco pillar" src="' + esc(A.pillar) + '" alt="" style="left:' + Math.round(S.cx + vis * FZ.dx / 2 + 26) + 'px;top:' + Math.round(ey - 128) + 'px;z-index:1">';

    const readyDaily = v.daily.goals.filter((x) => x.ready).length;
    const dockBtns = [
      { id: 'plant', img: I.tools.plant, lbl: T('plant'), badge: '' },
      { id: 'water', img: I.tools.water, lbl: T('water'), badge: String(w.n) },
      { id: 'fert', img: I.tools.fert, lbl: T('fertilize'), badge: '' },
      { id: 'harvest', img: I.tools.harvest, lbl: T('harvest'), badge: v.readyCount ? String(v.readyCount) : '' },
      { id: 'expand', img: I.tools.expand, lbl: T('expand'), badge: !pendCell && affordCell ? '+' : '' },
      { id: 'daily', img: I.tools.shop, lbl: T('foodTitle'), badge: readyDaily ? '!' : '' },
    ];

    const streakTxt = v.daily.streak > 0 ? '🔥 ' + T('streak', { n: v.daily.streak }) : '';
    const plotArt = ((itemsBy.canteiro || {}).art) || '';
    body.innerHTML =
      '<div class="tp-iso-viewport fz-world">' +
        '<div class="tp-iso-wrap" id="tpBoard">' +
          '<div class="tp-iso-zoomer" id="tpZoomer" style="width:' + Math.round(S.W * zoom) + 'px;height:' + Math.round(S.H * zoom) + 'px">' +
            '<div class="tp-iso-stage fz-stage' + (zoom < 0.9 ? ' zfar' : '') + '" id="tpStage" style="width:' + S.W + 'px;height:' + S.H + 'px;transform:scale(' + zoom + ');--lbl:' + isoLbl(zoom) + ';background-image:url(' + esc(lite ? (A.bgLite || A.bg) : A.bg) + ')">' + deco + tilesHtml + '<div class="fz-labels">' + labelsHtml + '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      // recursos: tábua de jade do app (mesma do contador de "Desafios"/"Hoje")
      '<div class="fz-res" id="tpRes">' +
        (streakTxt ? '<span class="fz-ri streak">' + esc(streakTxt) + '</span>' : '') +
        '<span class="fz-ri fz-water" title="' + esc(T('water')) + '"><img src="' + esc(I.tools.water) + '" alt="">' +
          '<span class="tp-drops">' + '●'.repeat(w.n) + '○'.repeat(Math.max(0, w.cap - w.n)) + '</span>' +
          (w.nextMs ? '<small><span data-end="' + (g.now() + w.nextMs) + '">' + tm(w.nextMs) + '</span></small>' : '') +
        '</span>' +
        '<span class="fz-foods" id="tpFoods">' +
          D.foods.map((f) => '<span class="fz-ri tp-food-pill" data-food-pill="' + f.id + '" title="' + esc(g.nm(f)) + '">' + artTag(f.art, f.icon, 'tp-mini-ic') + '<b>' + (v.food[f.id] || 0) + '</b></span>').join('') +
        '</span>' +
        '<span class="fz-ri fz-count" title="' + esc(T('plotsLbl')) + '">' + (plotArt ? '<img src="' + esc(plotArt) + '" alt="">' : '▦') + '<b>' + openCount + '/' + totalCount + '</b></span>' +
      '</div>' +
      // barra de ações: as mesmas medalhas das abas da Loja (.sp-tabs); dourada = ferramenta ativa
      '<nav class="sp-tabs fz-dock" role="toolbar">' +
        dockBtns.map((b) =>
          '<button type="button" data-tool="' + b.id + '"' + (tool === b.id ? ' class="on" aria-pressed="true"' : '') + '>' +
            '<img src="' + esc(b.img) + '" alt="">' + (b.badge ? '<em class="fz-badge">' + esc(b.badge) + '</em>' : '') +
            '<span>' + esc(b.lbl) + '</span>' +
          '</button>'
        ).join('') +
      '</nav>';

    const wrap = body.querySelector('#tpBoard');
    const view = { wrap, zoomer: body.querySelector('#tpZoomer'), stage: body.querySelector('#tpStage'), pct: null, W: S.W, H: S.H, span: fit * FZ.tw + 48, cx: S.cx, cy: S.cy - (vis - fit) * FZ.dy };
    if (ui.zoom < isoZMin(view)) isoApply(view, isoZMin(view)); // tela/grade mudou: nunca mostrar borda vazia
    if (ui.is) {
      // a grade cresceu desde a última vez: o palco mudou de tamanho; mantém o mesmo ponto do mundo no centro
      if (ui.isW && ui.isW !== S.W) {
        const k = S.W / ui.isW;
        wrap.scrollLeft = (ui.is.x + wrap.clientWidth / 2) * k - wrap.clientWidth / 2;
        wrap.scrollTop = (ui.is.y + wrap.clientHeight / 2) * k - wrap.clientHeight / 2;
      } else { wrap.scrollLeft = ui.is.x; wrap.scrollTop = ui.is.y; }
    } else isoZoomFit(view, false);
    ui.isW = S.W; ui.is = { x: wrap.scrollLeft, y: wrap.scrollTop };
    wrap.addEventListener('scroll', () => { ui.is = { x: wrap.scrollLeft, y: wrap.scrollTop }; }, { passive: true });
    bindIsoView(view);

    // ---- seleção de terreno bloqueado: contorno branco + opção "Expandir" perto do quadrado ----
    function paintSel() {
      const stage = body.querySelector('#tpStage'); if (!stage) return;
      stage.querySelectorAll('.fz-selsvg,.fz-pop').forEach((n) => n.remove());
      const sl = ui.zsel, z = sl && (F.zones || []).find((x) => x.id === sl.zid);
      if (!z || z.state === 'open') { ui.zsel = null; return; }
      const cells = {};
      z.rects.forEach((rc) => { for (let x = rc[0]; x < rc[0] + rc[2]; x++) for (let y = rc[1]; y < rc[1] + rc[3]; y++) cells[x + ',' + y] = 1; });
      const ctr = (c, r) => [S.cx + (c - r) * FZ.dx, gy0 + (c + r) * FZ.dy + FZ.face / 2];
      const hw = FZ.dx, hh = FZ.face / 2;
      const dia = (x, y, k) => (x) + ',' + (y - hh * k) + ' ' + (x + hw * k) + ',' + y + ' ' + x + ',' + (y + hh * k) + ' ' + (x - hw * k) + ',' + y;
      let fills = '', edges = '';
      Object.keys(cells).forEach((k) => {
        const c = +k.split(',')[0], r = +k.split(',')[1];
        if (c >= vis || r >= vis) return;
        const xy = ctr(c, r), x = xy[0], y = xy[1];
        fills += '<polygon points="' + dia(x, y, 1) + '"/>';
        const seg = (x1, y1, x2, y2) => { edges += 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2; };
        if (!cells[c + ',' + (r - 1)]) seg(x, y - hh, x + hw, y);
        if (!cells[(c - 1) + ',' + r]) seg(x - hw, y, x, y - hh);
        if (!cells[(c + 1) + ',' + r]) seg(x + hw, y, x, y + hh);
        if (!cells[c + ',' + (r + 1)]) seg(x, y + hh, x - hw, y);
      });
      const tp = ctr(sl.c, sl.r);
      const svg = '<svg class="fz-selsvg" width="' + S.W + '" height="' + S.H + '" viewBox="0 0 ' + S.W + ' ' + S.H + '" aria-hidden="true">' +
        '<g class="zone-fill">' + fills + '</g><path class="zone-edge" d="' + edges + '"/>' +
        '<polygon class="cell-fill" points="' + dia(tp[0], tp[1], 0.96) + '"/><polygon class="cell-edge" points="' + dia(tp[0], tp[1], 0.96) + '"/></svg>';
      stage.insertAdjacentHTML('beforeend', svg);
      // opção flutuante, sempre do tamanho legível (escala inversa ao zoom)
      const afford = g.coins() >= z.cost;
      let inner, act2 = false;
      const closed = z.state === 'next' || z.state === 'locked';
      if (closed && !pendCell && !z.needKingdom) {
        act2 = true;
        inner = '<img class="fz-pop-ic" src="' + esc(I.tools.expand) + '" alt=""><span class="fz-pop-t"><b>' + esc(T('expandShort')) + '</b><small class="' + (afford ? '' : 'short') + '">' + fmtNum(z.cost) + ' ' + coinTag() + '</small></span>';
      } else if (z.state === 'pending') {
        inner = '<span class="fz-pop-t"><b>🚧 ' + esc(T('expanding')) + '</b><small>' + tm(z.msLeft) + '</small></span>';
      } else if (pendCell) { // uma obra por vez
        inner = '<span class="fz-pop-t"><b>🚧 ' + esc(T('expanding')) + '</b><small>' + tm(pendCell.z.msLeft) + '</small></span>';
      } else {
        inner = '<span class="fz-pop-t"><b>🔒 ' + esc(T('needKingdom', { n: z.reqKingdom })) + '</b></span>';
      }
      stage.insertAdjacentHTML('beforeend', '<div class="fz-pop" style="left:' + tp[0] + 'px;top:' + (tp[1] - hh - 4) + 'px">' +
        (act2 ? '<button type="button" class="fz-pop-btn gold" id="tpPopExpand">' + inner + '</button>' : '<div class="fz-pop-btn stone">' + inner + '</div>') + '</div>');
      const pb = stage.querySelector('#tpPopExpand');
      if (pb) pb.onclick = () => { if (ui.gestureMoved) return; playSfx('click'); openExpandSheet(z, pb); };
    }
    function selectZone(z, c, r, center) {
      ui.zsel = { zid: z.id, c, r };
      paintSel();
      if (center) {
        const xy = [S.cx + (c - r) * FZ.dx, gy0 + (c + r) * FZ.dy + FZ.face / 2], zz = ui.zoom || 1;
        wrap.scrollLeft = xy[0] * zz - wrap.clientWidth / 2; wrap.scrollTop = (xy[1] - 40) * zz - wrap.clientHeight * 0.45;
        ui.is = { x: wrap.scrollLeft, y: wrap.scrollTop };
      }
    }
    wrap.addEventListener('click', (e) => {
      if (ui.gestureMoved || !ui.zsel) return;
      if (e.target.closest && e.target.closest('.fz-tile,.fz-pop,.fz-rdy')) return;
      ui.zsel = null; paintSel(); // toque fora: tira a seleção
    });

    body.querySelectorAll('.fz-tile').forEach((el) => {
      el.onclick = () => {
        if (ui.gestureMoved) return; // era arrastar/pinçar, não um toque
        const c = +el.dataset.c, r = +el.dataset.r, uid = el.dataset.uid;
        const z = cellZone[c + ',' + r];
        if (!z) return;
        if (z.state !== 'open') { playSfx('click'); selectZone(z, c, r, false); return; } // bloqueado/próximo/em obra: só seleciona
        if (ui.zsel) { ui.zsel = null; paintSel(); }
        if (!uid) return;
        const o = v.placed.find((p) => p.uid === uid); if (!o) return;
        if (o.crop && o.crop.ready) { act(() => g.harvest(o.uid), el); return; }
        if (o.crop) {
          if (tool === 'water') { playSfx('click'); act(() => g.water(o.uid), el); return; }
          if (tool === 'fert') { playSfx('click'); act(() => g.fertilize(o.uid), el); return; }
          playSfx('click'); openCareSheet(o, el); return;
        }
        playSfx('click'); openPlantSheet(o, el);
      };
    });

    // "Colher!" flutuante também colhe (é o rótulo do próprio canteiro)
    body.querySelectorAll('.fz-rdy[data-uid]').forEach((el) => {
      el.onclick = () => { if (ui.gestureMoved) return; act(() => g.harvest(el.dataset.uid), el); };
    });

    body.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.onclick = () => {
        playSfx('click');
        const id = btn.dataset.tool;
        if (id === 'daily') { openDailySheet(v); return; }
        if (id === 'expand') {
          // seleciona a próxima zona (contorno branco + opção "Expandir"), igual a tocar nela
          if (nextCell) { selectZone(nextCell.z, nextCell.x, nextCell.y, true); return; }
          toast(T('expand') + ' ✓'); return;
        }
        if (id === 'harvest' && v.readyCount > 0) {
          const readyPlot = v.placed.find((o) => o.crop && o.crop.ready);
          if (readyPlot) { act(() => g.harvest(readyPlot.uid), btn); return; }
        }
        ui.tool = id;
        render();
      };
    });
    paintSel();
  }

  // confirmação de expansão: mostra o que se ganha, quanto custa e quanto tempo leva (evita gastar moedas sem querer)
  function openExpandSheet(z, srcEl) {
    const T = g.T;
    if (z.needKingdom) { toast(T('needKingdom', { n: z.reqKingdom })); return; }
    const ex = z;
    const n = z.rects.reduce((a, r) => a + r[2] * r[3], 0);
    const info = ex.buildMin ? T('expandInfo', { n, t: fmt(ex.buildMin * 60000) }) : T('expandInstant', { n });
    const afford = g.coins() >= z.cost;
    openSheet(
      '<div class="fz-modal">' +
        '<img class="fz-modal-art" src="' + esc(g.view().iso.tools.expand) + '" alt="">' +
        '<h3>' + esc(T('expand')) + '</h3>' +
        '<p class="fz-modal-info">' + esc(info) + '</p>' +
        '<p class="fz-modal-cost' + (afford ? '' : ' short') + '">' + fmtNum(z.cost) + ' ' + coinTag() + '</p>' +
        '<div class="tp-sheet-act">' +
          '<button type="button" class="fz-btn ghost" id="tpShClose">' + esc(T('cancel')) + '</button>' +
          '<button type="button" class="fz-btn gold" id="tpExpOk"' + (afford ? '' : ' disabled') + '>' + esc(T('expandConfirm')) + '</button>' +
        '</div>' +
      '</div>',
      (s) => {
        s.querySelector('#tpShClose').onclick = closeSheet;
        s.querySelector('#tpExpOk').onclick = () => { closeSheet(); playSfx('click'); act(() => g.expandArea(z.id), srcEl); };
      }
    );
  }

  function renderHarvestTab(body, v) {
    const T = g.T, wd = D.supplies.find((s) => s.free);
    const w = v.water;
    const nx = v.area.next, pend = v.area.pending;

    let hintHtml = '';
    if (ui.sel) {
      const selObj = ui.sel.type === 'place' ? itemsBy[ui.sel.id] : itemsBy[(v.placed.find((o) => o.uid === ui.sel.uid) || {}).id];
      if (selObj) {
        hintHtml = '<div class="tp-hint">' + artTag(selObj.art, selObj.icon, 'tp-mini-ic') +
          '<span>' + esc(ui.sel.type === 'place' ? T('pick') : T('pickMove')) + '</span>' +
          '<button type="button" class="tp-btn sm" id="tpHintCancel">' + esc(T('cancel')) + '</button></div>';
      }
    }

    const editPanelHtml = ui.edit
      ? '<div class="tp-edit-bar">' +
          '<button type="button" class="tp-btn gold" id="tpShop">' + esc(T('addItem')) + '</button>' +
          '<button type="button" class="tp-btn" id="tpExpand"' + (pend || !nx || (nx.reqKingdom && v.kingdom.stage < nx.reqKingdom) ? ' disabled' : '') + '>' +
            (pend ? esc(T('expanding')) + ' · ' + tm(pend.msLeft) : nx ? (nx.reqKingdom && v.kingdom.stage < nx.reqKingdom ? '🔒 ' + esc(T('needKingdom', { n: nx.reqKingdom })) : esc(T('expand')) + ' · ' + nx.cost + ' ' + coinTag()) : esc(T('expand')) + ' ✓') +
          '</button>' +
        '</div>'
      : '';

    const dailyHtml = '<div class="tp-card tp-daily"><div class="tp-daily-head"><b>' + esc(T('dailyTitle')) + '</b></div><div class="tp-daily-list">' +
      v.daily.goals.map((dg) =>
        '<div class="tp-dgoal' + (dg.claimed ? ' done' : dg.ready ? ' ready' : '') + '">' +
          '<div class="tp-dg-info"><span>' + esc(dg.name) + '</span><small>' + dg.cur + '/' + dg.target + '</small></div>' +
          (dg.claimed
            ? '<span class="tp-dg-done">✓ ' + esc(T('claimed')) + '</span>'
            : dg.ready
              ? '<button type="button" class="tp-btn sm gold" data-claim="' + dg.id + '">' + esc(T('claim')) + ' +' + dg.rewardCoins + ' ' + coinTag() + '</button>'
              : '<span class="tp-dg-rew">+' + dg.rewardCoins + ' ' + coinTag() + '</span>') +
        '</div>'
      ).join('') + '</div></div>';

    const F = v.area.field;
    const oldField = body.querySelector('#tpBoard.tp-field');
    if (oldField) ui.fs = { x: oldField.scrollLeft, y: oldField.scrollTop };
    let fStyle = '';
    if (F) {
      const mods = F.modules || [], mh = F.moduleHeight || 1376;
      const imgs = mods.slice().reverse().concat(F.art || '');
      const bgImg = imgs.map((s) => 'url(' + esc(s) + ')').join(',');
      const bgPos = imgs.map((_, i) => '0 ' + (i * mh) + 'px').join(',');
      const bgSz = imgs.map(() => '768px ' + mh + 'px').join(',');
      fStyle = 'height:' + (imgs.length * mh) + 'px;background-image:' + bgImg + ';background-position:' + bgPos + ';background-size:' + bgSz;
    }
    const boardHtml = F
      ? '<div class="tp-field" id="tpBoard"><div class="tp-fboard" id="tpFBoard" style="' + fStyle + '"></div></div>' +
        '<p class="tp-subhint tp-fhint">' + esc(T('fieldHint')) + '</p>'
      : '<div class="tp-board-wrap" style="--tp-bg:url(' + esc((D.assets && D.assets.bg) || '') + ')"><div class="tp-board" id="tpBoard"></div></div>';

    body.innerHTML =
      '<div class="tp-toolbar">' +
        '<div class="tp-water">' + (wd ? artTag(wd.art, wd.icon, 'tp-mini-ic') : '') +
          '<span class="tp-drops">' + '●'.repeat(w.n) + '○'.repeat(Math.max(0, w.cap - w.n)) + '</span>' +
          (w.nextMs ? '<small>' + tm(w.nextMs) + '</small>' : '') +
        '</div>' +
        '<button type="button" class="tp-btn sm' + (ui.edit ? ' gold' : '') + '" id="tpEdit">' + esc(ui.edit ? T('done') : T('edit')) + '</button>' +
      '</div>' +
      editPanelHtml + hintHtml +
      boardHtml +
      renderFoodsStrip(v) + dailyHtml +
      '<div class="tp-card tp-social"><button type="button" class="tp-btn sm" disabled>' + esc(T('social')) + '</button><small>' + esc(T('socialNote')) + '</small></div>';

    body.querySelector('#tpEdit').onclick = () => { playSfx('click'); ui.edit = !ui.edit; ui.sel = null; render(); };
    if (body.querySelector('#tpShop')) body.querySelector('#tpShop').onclick = () => { playSfx('click'); openShop(null, null); };
    if (body.querySelector('#tpExpand')) body.querySelector('#tpExpand').onclick = (ev) => { playSfx('click'); act(() => g.expandArea(), ev.currentTarget); };
    if (body.querySelector('#tpHintCancel')) body.querySelector('#tpHintCancel').onclick = () => { playSfx('click'); ui.sel = null; render(); };
    body.querySelectorAll('[data-claim]').forEach((b) => {
      b.onclick = () => act(() => g.claimDaily(b.dataset.claim), b);
    });

    if (F) {
      const fe = body.querySelector('#tpBoard');
      renderBoard(body.querySelector('#tpFBoard'), v);
      // posição da rolagem: mantém a de antes; na primeira vez começa na zona inicial (embaixo, no meio)
      if (ui.fs) { fe.scrollLeft = ui.fs.x; fe.scrollTop = ui.fs.y; }
      else { fe.scrollTop = fe.scrollHeight; fe.scrollLeft = (fe.scrollWidth - fe.clientWidth) / 2; ui.fs = { x: fe.scrollLeft, y: fe.scrollTop }; }
      fe.addEventListener('scroll', () => { ui.fs = { x: fe.scrollLeft, y: fe.scrollTop }; }, { passive: true });
      bindFieldDrag(fe);
    } else {
      renderBoard(body.querySelector('#tpBoard'), v);
    }
  }

  // ---------- zoom e arrasto da Colheita 2.5D (03/12) ----------
  const ISO_ZMIN = 0.3, ISO_ZMAX = 2.2;
  function isoZoomGet() {
    if (!(ui.zoom > 0)) {
      let z = 1;
      try { const s = parseFloat(localStorage.getItem('lr.colheita.zoom')); if (s >= ISO_ZMIN && s <= ISO_ZMAX) z = s; } catch (e) {}
      ui.zoom = z;
    }
    return ui.zoom;
  }
  // aplica z ao palco: tamanho do sizer, transform e escala inversa dos rótulos (para continuarem legíveis ao afastar)
  function isoApply(view, z) {
    ui.zoom = z;
    view.zoomer.style.width = Math.round(view.W * z) + 'px';
    view.zoomer.style.height = Math.round(view.H * z) + 'px';
    view.stage.style.transform = 'scale(' + z + ')';
    view.stage.style.setProperty('--lbl', String(isoLbl(z)));
    view.stage.classList.toggle('zfar', z < 0.9);
    if (view.pct) view.pct.textContent = Math.round(z * 100) + '%';
    try { localStorage.setItem('lr.colheita.zoom', String(Math.round(z * 100) / 100)); } catch (e) {}
  }
  function isoLbl(z) { return Math.round(Math.max(0.45, Math.min(1.35, 0.95 / z)) * 100) / 100; } // rótulos/ícones mantêm tamanho legível na tela em qualquer zoom
  // zoom mínimo: o cenário sempre cobre a tela inteira (nunca aparece borda vazia em volta da fazenda)
  function isoZMin(view) {
    const w = view.wrap;
    return Math.max(ISO_ZMIN, Math.ceil(Math.max(w.clientWidth / view.W, w.clientHeight / view.H) * 1000) / 1000);
  }
  // aplica o zoom z mantendo o ponto (fx, fy), em pixels da janela, parado na tela. Não re-renderiza.
  function isoZoomTo(view, z, fx, fy) {
    const w = view.wrap;
    z = Math.max(isoZMin(view), Math.min(ISO_ZMAX, z));
    const old = ui.zoom || 1;
    if (Math.abs(z - old) < 1e-4) return;
    if (fx == null) { fx = w.clientWidth / 2; fy = w.clientHeight / 2; }
    const px = (w.scrollLeft + fx) / old, py = (w.scrollTop + fy) / old; // ponto em coordenadas do palco
    isoApply(view, z);
    w.scrollLeft = px * z - fx; w.scrollTop = py * z - fy;
    ui.is = { x: w.scrollLeft, y: w.scrollTop };
  }
  // "Centralizar": enquadra a grade na largura (no máx. 100%) e centra no meio dela
  function isoZoomFit(view, animate) {
    const w = view.wrap;
    const z = Math.max(isoZMin(view), Math.min(1, (w.clientWidth - 8) / view.span));
    if (animate || ui.zoom !== z) isoApply(view, z);
    w.scrollLeft = Math.max(0, view.cx * z - w.clientWidth / 2);
    w.scrollTop = Math.max(0, view.cy * z - w.clientHeight / 2);
    ui.is = { x: w.scrollLeft, y: w.scrollTop };
  }
  // arrastar (mouse e dedo), pinça com 2 dedos e roda do mouse. Os toques nos canteiros seguem o mapeamento normal do DOM
  // (o palco só tem transform: scale), então o canteiro tocado é sempre o certo, em qualquer zoom.
  function bindIsoView(view) {
    const wrap = view.wrap, ptrs = new Map();
    let drag = null, pinch = null, vel = null, raf = 0;
    const TH = 7;
    const endGesture = () => { ui.gest = false; setTimeout(() => { ui.gestureMoved = false; }, 60); };
    wrap.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      ui.gest = true; ui.gestT = Date.now();
      if (ptrs.size === 1) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop, moved: false, t: performance.now(), lx: e.clientX, ly: e.clientY };
        ui.gestureMoved = false;
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: ui.zoom };
        drag = null; ui.gestureMoved = true;
        try { wrap.setPointerCapture(e.pointerId); } catch (er) {}
      }
    });
    wrap.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      ui.gestT = Date.now();
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        const r = wrap.getBoundingClientRect();
        isoZoomTo(view, pinch.z0 * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const ddx = e.clientX - drag.x, ddy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(ddx) + Math.abs(ddy) < TH) return;
        drag.moved = true; ui.gestureMoved = true; wrap.classList.add('drag');
        try { wrap.setPointerCapture(e.pointerId); } catch (er) {}
      }
      wrap.scrollLeft = drag.sl - ddx; wrap.scrollTop = drag.st - ddy;
      const now = performance.now(), dt = Math.max(1, now - drag.t);
      vel = { x: (drag.lx - e.clientX) / dt, y: (drag.ly - e.clientY) / dt };
      drag.t = now; drag.lx = e.clientX; drag.ly = e.clientY;
    });
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      wrap.classList.remove('drag');
      if (pinch && ptrs.size < 2) {
        pinch = null;
        // quem ficou apoiado continua arrastando a partir de onde está
        const rest = [...ptrs.entries()][0];
        drag = rest ? { id: rest[0], x: rest[1].x, y: rest[1].y, sl: wrap.scrollLeft, st: wrap.scrollTop, moved: true, t: performance.now(), lx: rest[1].x, ly: rest[1].y } : null;
        vel = null;
      }
      if (ptrs.size === 0) {
        // inércia curta só para dedo
        if (drag && drag.moved && e.pointerType === 'touch' && vel && performance.now() - drag.t < 80 && Math.hypot(vel.x, vel.y) > 0.15) {
          let vx = vel.x * 16, vy = vel.y * 16;
          const step = () => {
            wrap.scrollLeft += vx; wrap.scrollTop += vy; vx *= 0.92; vy *= 0.92;
            raf = Math.hypot(vx, vy) > 0.4 ? requestAnimationFrame(step) : 0;
          };
          raf = requestAnimationFrame(step);
        }
        drag = null; vel = null; endGesture();
      }
    };
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
    // depois de arrastar/pinçar, o clique que o navegador gera não pode virar toque no canteiro
    wrap.addEventListener('click', (e) => { if (ui.gestureMoved) { e.stopPropagation(); e.preventDefault(); } }, true);
    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const r = wrap.getBoundingClientRect();
      isoZoomTo(view, ui.zoom * Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
  }

  // arrastar com o mouse (no celular a rolagem é a do toque)
  function bindFieldDrag(fe) {
    let d = null;
    fe.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      d = { x: e.clientX, y: e.clientY, sl: fe.scrollLeft, st: fe.scrollTop, moved: false };
    });
    fe.addEventListener('pointermove', (e) => {
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      d.moved = true; fe.classList.add('drag');
      fe.scrollLeft = d.sl - dx; fe.scrollTop = d.st - dy;
    });
    const end = () => { if (d && d.moved) { const cancel = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; fe.addEventListener('click', cancel, { capture: true, once: true }); } d = null; fe.classList.remove('drag'); };
    fe.addEventListener('pointerup', end);
    fe.addEventListener('pointerleave', end);
  }

  function renderBoard(b, v) {
    const T = g.T, A = v.area, F = A.field;
    b.style.gridTemplateColumns = 'repeat(' + A.cols + ', 1fr)';
    if (F) b.style.gridTemplateRows = 'repeat(' + A.rows + ', 1fr)';
    b.innerHTML = '';
    const baseRows = (F && F.baseRows) || A.rows;
    const modCount = (F && F.modules && F.modules.length) || 0;
    const visRow = (y) => (modCount ? (modCount - Math.floor(y / baseRows)) * baseRows + (y % baseRows) : y);
    const moving = ui.sel && ui.sel.type === 'move' ? ui.sel.uid : null;
    const selObj = ui.sel ? (ui.sel.type === 'place' ? ui.sel.id : (v.placed.find((o) => o.uid === ui.sel.uid) || {}).id) : null;

    const openSet = new Set();
    if (F) {
      F.zones.forEach((z) => {
        if (z.state === 'open') { z.rects.forEach((r) => { for (let x = r[0]; x < r[0] + r[2]; x++) for (let y = r[1]; y < r[1] + r[3]; y++) openSet.add(x + ',' + y); }); return; }
        // zona fechada: véu sobre a terra; a próxima mostra o botão de abrir
        z.rects.forEach((r, i) => {
          const veil = document.createElement('div');
          veil.className = 'tp-zveil ' + z.state;
          veil.style.gridColumn = (r[0] + 1) + ' / span ' + r[2];
          veil.style.gridRow = (visRow(r[1]) + 1) + ' / span ' + r[3];
          if (i === 0 && (z.state === 'next' || z.state === 'pending')) {
            const bt = document.createElement('button');
            bt.type = 'button'; bt.className = 'tp-zbuy' + (z.state === 'next' && z.needKingdom ? ' need-k' : '');
            bt.innerHTML = z.state === 'pending'
              ? '🚧 ' + tm(z.msLeft)
              : z.needKingdom
                ? '🔒 ' + esc(T('needKingdom', { n: z.reqKingdom }))
                : '🔒 ' + esc(T('expand')) + ' · ' + fmtNum(z.cost) + ' ' + coinTag();
            if (z.state === 'next') bt.onclick = () => { playSfx('click'); act(() => g.expandArea(), bt); };
            else bt.disabled = true;
            veil.appendChild(bt);
          } else if (z.state === 'locked' && i === 0) {
            veil.innerHTML = '<span class="tp-zlock">🔒</span>';
          }
          b.appendChild(veil);
        });
      });
    }

    for (let y = 0; y < A.rows; y++) {
      for (let x = 0; x < A.cols; x++) {
        if (F && !openSet.has(x + ',' + y)) continue;
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'tp-cell';
        c.style.gridColumn = String(x + 1); c.style.gridRow = String(visRow(y) + 1);
        c.setAttribute('aria-label', (x + 1) + ',' + (y + 1));
        if (selObj) {
          const ok = g.canPlace(selObj, x, y, moving);
          c.classList.add(ok ? 'ok' : 'bad');
          if (ok) c.onclick = () => dropAt(x, y, c);
        } else if (ui.edit) {
          c.classList.add('editable');
          c.onclick = () => { playSfx('click'); openShop(x, y); };
        }
        b.appendChild(c);
      }
    }

    v.placed.forEach((o) => {
      const it = itemsBy[o.id];
      if (!it) return;
      const [w, h] = it.size;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tp-obj ' + it.kind + (w > 1 ? ' wide' : '') + (!o.built ? ' building' : '') + (o.crop && o.crop.ready ? ' ready' : '') + (moving === o.uid ? ' selected' : '');
      el.style.gridColumn = (o.x + 1) + ' / span ' + w;
      el.style.gridRow = (visRow(o.y) + 1) + ' / span ' + h;

      let artSrc = it.art, fb = it.icon, lab = esc(g.nm(it)), extra = '';
      if (!o.built) {
        artSrc = D.assets && D.assets.building; fb = '🚧'; lab = tm(o.msLeft);
      } else if (it.kind === 'plot') {
        if (!o.crop) {
          artSrc = it.art; fb = '🟫'; lab = esc(T('empty'));
        } else {
          const p = plantsBy[o.crop.plant];
          artSrc = o.crop.ready ? p.art : (D.assets && D.assets.sprout);
          fb = o.crop.ready ? p.icon : (o.crop.progress < 0.45 ? '🌱' : '🌿');
          lab = o.crop.ready ? esc(T('ready')) : tm(o.crop.msLeft);
          extra = '<span class="tp-prog"><i data-s="' + (g.now() + o.crop.msLeft - o.crop.total) + '" data-e="' + (g.now() + o.crop.msLeft) + '" style="width:' + Math.round(o.crop.progress * 100) + '%"></i></span>';
        }
      } else if (it.kind === 'house') {
        const pet = D.pets.find((p) => p.id === it.pet);
        if (pet) lab = esc(g.nm(pet));
      }

      el.innerHTML = artTag(artSrc, fb, 'tp-tile-art') + '<span class="tp-lab">' + lab + '</span>' + extra;
      el.onclick = () => onObject(o, it, el);
      if (selObj) { el.style.pointerEvents = 'none'; el.style.opacity = '.82'; }
      b.appendChild(el);
    });
  }

  // ---------- Mascotes: zoologico (mascotes andando pelo caminho; toque abre a pagina de alimentar) ----------
  function petDetail(p, ps) {
    const T = g.T, b = ps.bonus;
    const bt = [
      b.winCoinsPct ? T('bonusWin', { n: b.winCoinsPct }) : '',
      b.energyMax ? T('bonusEnergy', { n: b.energyMax }) : '',
    ].filter(Boolean).join(' · ');
    const prev = p.levels[ps.level - 1].xp;
    const pct = ps.nextXp ? Math.round((ps.xp - prev) / Math.max(1, ps.nextXp - prev) * 100) : 100;
    return { bt, pct };
  }

  function stopZoo() { if (ui.zooIv) { clearInterval(ui.zooIv); ui.zooIv = 0; } }

  function zooState(pid) {
    ui.zoo = ui.zoo || {};
    const wp = D.zoo.path;
    if (!ui.zoo[pid]) {
      const s0 = wp[Math.floor(Math.random() * wp.length)];
      ui.zoo[pid] = { x: s0[0], y: s0[1], tx: s0[0], ty: s0[1], wait: 0.4 + Math.random() * 1.5, dir: 1, t: 0 };
    }
    return ui.zoo[pid];
  }

  function zooPaint(el, st, moving) {
    const sc = 0.72 + 0.5 * st.y;
    const frame = moving ? [1, 0, 2, 0][Math.floor(st.t / 0.16) % 4] : 0;
    el.style.left = (st.x * 100).toFixed(2) + '%';
    el.style.top = (st.y * 100).toFixed(2) + '%';
    el.style.zIndex = String(Math.round(st.y * 100));
    el.style.setProperty('--sc', sc.toFixed(3));
    el.style.setProperty('--fx', String(st.dir));
    const sp = el.querySelector('.tp-zsprite');
    if (sp) sp.style.backgroundPosition = (frame * 50) + '% 0';
  }

  function zooStep(dt) {
    if (!rootEl || ui.tab !== 'pets') { stopZoo(); return; }
    const wp = D.zoo.path;
    rootEl.querySelectorAll('[data-zpet]').forEach((el) => {
      const st = zooState(el.dataset.zpet);
      let moving = false;
      if (st.wait > 0) { st.wait -= dt; st.t = 0; }
      else {
        const dx = st.tx - st.x, dy = st.ty - st.y, dist = Math.hypot(dx, dy), step = 0.085 * dt;
        if (dist <= step) {
          st.x = st.tx; st.y = st.ty; st.wait = 1 + Math.random() * 2.6;
          let n; do { n = wp[Math.floor(Math.random() * wp.length)]; } while (n[0] === st.x && n[1] === st.y);
          st.tx = n[0]; st.ty = n[1];
        } else {
          st.x += dx / dist * step; st.y += dy / dist * step; st.t += dt; moving = true;
          if (Math.abs(dx) > 0.01) st.dir = dx > 0 ? 1 : -1;
        }
      }
      zooPaint(el, st, moving);
    });
  }

  function renderPetsTab(body, v) {
    const T = g.T;
    const ready = D.pets.filter((p) => v.pets.find((x) => x.id === p.id).houseReady);
    const sprites = ready.map((p) => {
      const sp = D.zoo.walk[p.id];
      return '<button type="button" class="tp-zpet" data-zpet="' + p.id + '" aria-label="' + esc(g.nm(p)) + '">' +
        (sp ? '<span class="tp-zsprite" style="background-image:url(' + esc(sp) + ')"></span>' : '<span class="tp-zfallback">' + artTag(p.art, p.icon, 'tp-pet-art') + '</span>') +
        '</button>';
    }).join('');
    const offCards = D.pets.filter((p) => !ready.includes(p)).map((p) => {
      const ps = v.pets.find((x) => x.id === p.id);
      const detail = ps.kingdomLocked
        ? '<b>' + esc(g.nm(p)) + '</b><small class="tp-lock-tag">🔒 ' + esc(T('err_kingdom', { n: ps.reqKingdom })) + '</small>'
        : '<b>' + esc(g.nm(p)) + '</b><button type="button" class="tp-btn sm gold tp-go-build" data-adopt="' + p.id + '"' + (v.coins < ps.cost ? ' disabled' : '') + '>' + esc(T('adoptPet')) + ' · ' + fmtNum(ps.cost) + ' ' + coinTag() + '</button>';
      return '<div class="tp-card tp-pet off" data-pet-card="' + p.id + '"><div class="tp-pet-face">' + artTag(p.art, p.icon, 'tp-pet-art') + '</div><div class="tp-pet-body">' + detail + '</div></div>';
    }).join('');

    body.innerHTML = renderFoodsStrip(v) +
      '<div class="tp-zscene" id="tpZoo"' + (D.zoo.bg ? ' style="background-image:url(' + esc(D.zoo.bg) + ')"' : '') + '>' + sprites + '</div>' +
      '<p class="tp-subhint">' + esc(ready.length ? T('zooHint') : T('petHint')) + '</p>' +
      (offCards ? '<div class="tp-pets">' + offCards + '</div>' : '');
    body.querySelectorAll('[data-zpet]').forEach((el) => {
      zooPaint(el, zooState(el.dataset.zpet), false);
      el.onclick = () => { playSfx('click'); ui.ppPage = 0; openPetPage(el.dataset.zpet); };
    });
    body.querySelectorAll('[data-adopt]').forEach((btn) => {
      btn.onclick = () => {
        playSfx('click');
        act(() => g.unlockPet(btn.dataset.adopt), btn);
      };
    });
    if (D.zoo.frame && !ui.zooPre) { ui.zooPre = new Image(); ui.zooPre.src = D.zoo.frame; }
    stopZoo();
    if (ready.length) {
      let last = performance.now();
      ui.zooIv = setInterval(() => {
        const n = performance.now(); const dt = Math.min(0.2, (n - last) / 1000); last = n;
        if (!ui.sheetOpen) zooStep(dt);
      }, 70);
    }
  }

  // Pagina do pet: moldura do Design; retrato, nivel, XP e 3 botoes de comida nas formas da moldura
  function openPetPage(pid) {
    const p = D.pets.find((x) => x.id === pid); if (!p || !sheetBackEl) return;
    const v = g.view(), ps = v.pets.find((x) => x.id === pid), T = g.T;
    const dt = petDetail(p, ps);
    // a moldura tem 3 encaixes: com mais de 3 comidas, pontos embaixo da tigela trocam de página
    const allFoods = Object.keys(p.eats).filter((k) => foodsBy[k]);
    const pages = Math.max(1, Math.ceil(allFoods.length / 3));
    const pg = Math.min(ui.ppPage || 0, pages - 1);
    const foods = allFoods.slice(pg * 3, pg * 3 + 3);
    const spots = [30, 50, 70];
    const html =
      '<div class="tp-pp" data-pet-card="' + p.id + '">' +
        (D.zoo.frame ? '<img class="tp-pp-frame" src="' + esc(D.zoo.frame) + '" alt="" decoding="async" onerror="this.remove()">' : '') +
        '<button type="button" class="tp-pp-close" id="tpPPClose" aria-label="' + esc(T('close')) + '">×</button>' +
        '<div class="tp-pp-photo">' +
          '<div class="tp-pp-art">' + artTag(p.art, p.icon, 'tp-pp-img') + '</div>' +
          '<b class="tp-pp-name">' + esc(g.nm(p)) + ' · ' + esc(T('level')) + ' ' + ps.level + '</b>' +
          '<div class="tp-xpbar"><i style="width:' + dt.pct + '%"></i></div>' +
          '<small class="tp-pp-xp">' + (ps.nextXp ? ps.xp + ' / ' + ps.nextXp + ' XP' : esc(T('maxLevel'))) + '</small>' +
          '<small class="tp-pp-bonus">' + esc(dt.bt) + '</small>' +
        '</div>' +
        '<div class="tp-pp-bowl" data-bowl></div>' +
        (pages > 1 ? '<div class="tp-pp-pg">' + Array.from({ length: pages }, (_, i) => '<button type="button" class="' + (i === pg ? 'on' : '') + '" data-ppg="' + i + '" aria-label="' + (i + 1) + '/' + pages + '"></button>').join('') + '</div>' : '') +
        foods.map((fid, i) => {
          const f = foodsBy[fid], qty = v.food[fid] || 0;
          return '<button type="button" class="tp-pp-food" data-feed="' + p.id + ':' + fid + '" style="left:' + spots[i] + '%"' + (qty < 1 ? ' disabled' : '') + ' aria-label="' + esc(g.nm(f)) + '">' +
            artTag(f.art, f.icon, 'tp-mini-ic') + '<i>' + qty + '</i><em>+' + p.eats[fid] + '</em></button>';
        }).join('') +
      '</div>';
    openSheet(html, (el) => {
      sheetBackEl.classList.add('pp');
      const ppEl = el.querySelector('.tp-pp'); if (ppEl) ppEl.style.fontSize = (ppEl.offsetWidth * 0.036).toFixed(2) + 'px';
      el.querySelector('#tpPPClose').onclick = () => { playSfx('click'); ui.ppPage = 0; closeSheet(); };
      el.querySelectorAll('[data-ppg]').forEach((b) => { b.onclick = () => { playSfx('click'); ui.ppPage = +b.dataset.ppg; openPetPage(pid); }; });
      el.querySelectorAll('[data-feed]').forEach((btn) => {
        btn.onclick = () => {
          const parts = btn.dataset.feed.split(':');
          act(() => g.feed(parts[0], parts[1], 1), btn);
          if (ui.sheetOpen) openPetPage(pid);
        };
      });
    });
  }

  function onObject(o, it, el) {
    if (ui.edit) { playSfx('click'); openObjectSheet(o, it, el); return; }
    if (!o.built) { toast(g.T('building') + ' · ' + fmt(o.msLeft)); return; }
    if (it.kind === 'plot') {
      if (!o.crop) { playSfx('click'); openPlantSheet(o, el); return; }
      if (o.crop.ready) { act(() => g.harvest(o.uid), el); return; }
      playSfx('click'); openCareSheet(o, el); return;
    }
    if (it.kind === 'house') { playSfx('click'); const pet = D.pets.find((x) => x.id === it.pet); toast(pet ? g.nm(pet) + ' · ' + g.T('tabPets') : g.T('tabPets')); }
  }

  function openPlantSheet(o, el) {
    const T = g.T, coins = g.coins(), kStage = g.view().kingdom.stage;
    openSheet(
      '<h3>' + esc(T('plant')) + '</h3><div class="tp-list tp-plant-grid">' +
      D.plants.map((p) => {
        const f = foodsBy[p.food], locked = !!(p.reqKingdom && kStage < p.reqKingdom);
        return '<button type="button" class="tp-opt" data-p="' + p.id + '"' + (locked || coins < p.cost ? ' disabled' : '') + '>' +
          artTag(p.art, p.icon, 'tp-opt-ic') +
          '<span class="tp-plant-info"><b>' + esc(g.nm(p)) + '</b><small>' + p.growMin + ' ' + esc(T('min')) + ' · ×' + p.yield + ' ' + esc(g.nm(f)) + '</small></span>' +
          (locked ? '<span class="tp-price tp-lock-tag">🔒 ' + esc(T('needKingdom', { n: p.reqKingdom })) + '</span>' : '<span class="tp-price">' + p.cost + ' ' + coinTag() + '</span>') + '</button>';
      }).join('') +
      '</div><div class="tp-sheet-act"><button type="button" class="tp-btn" id="tpShClose">' + esc(T('close')) + '</button></div>',
      (s) => {
        s.querySelectorAll('[data-p]').forEach((b) => {
          b.onclick = () => { closeSheet(); playSfx('click'); act(() => g.plant(o.uid, b.dataset.p), el); };
        });
        s.querySelector('#tpShClose').onclick = closeSheet;
      }
    );
  }

  function openCareSheet(o, el) {
    const T = g.T, wd = D.supplies.find((s) => s.free), fd = D.supplies.find((s) => s.yieldMult), v = g.view(), p = plantsBy[o.crop.plant];
    openSheet(
      '<h3>' + esc(g.nm(p)) + ' · ' + fmt(o.crop.msLeft) + '</h3><div class="tp-list">' +
        '<button type="button" class="tp-opt" id="tpWater">' + artTag(wd.art, wd.icon, 'tp-opt-ic') +
          '<span><b>' + esc(T('water')) + '</b><small>−' + Math.round(wd.speed * 100) + '% · ' + o.crop.water + '/' + wd.maxPerPlant + '</small></span>' +
          '<span class="tp-price">' + esc(T('free')) + ' (' + v.water.n + ')</span></button>' +
        '<button type="button" class="tp-opt" id="tpFert">' + artTag(fd.art, fd.icon, 'tp-opt-ic') +
          '<span><b>' + esc(T('fertilize')) + '</b><small>−' + Math.round(fd.speed * 100) + '% · ×' + fd.yieldMult + ' · ' + o.crop.fert + '/' + fd.maxPerPlant + '</small></span>' +
          '<span class="tp-price">' + fd.cost + ' ' + coinTag() + '</span></button>' +
      '</div><div class="tp-sheet-act"><button type="button" class="tp-btn" id="tpShClose">' + esc(T('close')) + '</button></div>',
      (s) => {
        s.querySelector('#tpWater').onclick = () => { closeSheet(); playSfx('click'); act(() => g.water(o.uid), el); };
        s.querySelector('#tpFert').onclick = () => { closeSheet(); playSfx('click'); act(() => g.fertilize(o.uid), el); };
        s.querySelector('#tpShClose').onclick = closeSheet;
      }
    );
  }

  function openShop(x, y) {
    const T = g.T, kStage = g.view().kingdom.stage;
    openSheet(
      '<h3>' + esc(T('shopTitle')) + '</h3><div class="tp-list">' +
      D.items.map((it) => {
        const cost = g.itemCost(it.id), full = it.max && g.count(it.id) >= it.max, poor = g.coins() < cost, locked = !!(it.reqKingdom && kStage < it.reqKingdom);
        return '<button type="button" class="tp-opt" data-i="' + it.id + '"' + (locked || full || poor ? ' disabled' : '') + '>' +
          artTag(it.art, it.icon, 'tp-opt-ic') +
          '<span><b>' + esc(g.nm(it)) + '</b><small>' + it.size[0] + '×' + it.size[1] + (it.buildMin ? ' · ' + it.buildMin + ' ' + esc(T('min')) : '') + (it.max ? ' · ' + g.count(it.id) + '/' + it.max : '') + '</small></span>' +
          (locked ? '<span class="tp-price tp-lock-tag">🔒 ' + esc(T('needKingdom', { n: it.reqKingdom })) + '</span>' : '<span class="tp-price">' + cost + ' ' + coinTag() + '</span>') + '</button>';
      }).join('') +
      '</div><div class="tp-sheet-act"><button type="button" class="tp-btn" id="tpShClose">' + esc(T('close')) + '</button></div>',
      (s) => {
        s.querySelectorAll('[data-i]').forEach((b) => {
          b.onclick = () => {
            closeSheet(); playSfx('click');
            ui.sel = { type: 'place', id: b.dataset.i };
            if (x != null && g.canPlace(b.dataset.i, x, y)) dropAt(x, y, b);
            else render();
          };
        });
        s.querySelector('#tpShClose').onclick = closeSheet;
      }
    );
  }

  function openObjectSheet(o, it, el) {
    const T = g.T;
    const raw = g._state().placed.find((p) => p.uid === o.uid);
    const back = Math.floor(((raw && raw.paid) || 0) * (it.refundPct != null ? it.refundPct : D.refundPct) / 100);
    openSheet(
      '<h3>' + esc(g.nm(it)) + '</h3><div class="tp-sheet-act">' +
        '<button type="button" class="tp-btn gold" id="tpMove">' + esc(T('move')) + '</button>' +
        (it.removable === false ? '' : '<button type="button" class="tp-btn danger" id="tpRem">' + esc(T('remove')) + (back ? ' (+' + back + ' ' + coinTag() + ')' : '') + '</button>') +
        '<button type="button" class="tp-btn" id="tpShClose">' + esc(T('close')) + '</button></div>',
      (s) => {
        s.querySelector('#tpMove').onclick = () => { closeSheet(); playSfx('click'); ui.sel = { type: 'move', uid: o.uid }; render(); };
        const rem = s.querySelector('#tpRem');
        if (rem) rem.onclick = () => { closeSheet(); playSfx('click'); act(() => g.remove(o.uid), el); };
        s.querySelector('#tpShClose').onclick = closeSheet;
      }
    );
  }

  function dropAt(x, y, srcEl) {
    const s = ui.sel; if (!s) return;
    const r = act(() => (s.type === 'place' ? g.place(s.id, x, y) : g.move(s.uid, x, y)), srcEl);
    if (r && r.ok) ui.sel = null;
    render();
  }

  root.LRTemple = {
    init, open, close, handleBack, syncFromSave,
    isOpen: () => ui.open || !!(root.LRSantuario && root.LRSantuario.isOpen()),
    bonuses: () => (g ? g.bonuses() : { winCoinsPct: 0, energyMax: 0 }),
    hasAttention: () => (g ? g.hasAttention() || !!(root.LRSantuario && root.LRSantuario.hasAttention()) : false),
    _engine: () => g,
  };
})(typeof window !== 'undefined' ? window : globalThis);

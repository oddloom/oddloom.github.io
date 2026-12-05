// Tela do Santuário das Relíquias: hub, setores, ficha do bicho, minijogos, álbum e primeira visita.
// Abre pelo Templo (temple-ui.js), que chama LRSantuario.init(hooks, colheita, navegação).
(function (root) {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let H = null, G = null, NAV = null, D = null, E = null;
  let ui = { open: false, screen: 'hub', pen: null, sector: null, sheet: null, pet: null, shownCoins: 0, shownGems: 0, sig: '' };
  let card = null, el = null, body = null, sheetBack = null, sheetEl = null, coachEl = null, toastEl = null;
  let tickIv = 0, walkIv = 0, toastT = 0, game = null, drag = null, src = null, audio = null;
  const walkers = {};
  let sceneKey = '';

  const lang = () => (H && H.getLang ? H.getLang() : 'pt');
  const T = (k, p) => { const t = (D.texts[lang()] || D.texts.pt)[k] || D.texts.pt[k] || k; return t.replace(/\{(\w+)\}/g, (_, n) => (p && n in p ? p[n] : '')); };
  const nm = (o) => (o && o.name ? o.name[lang()] || o.name.pt : '');
  const spec = (id) => D.species.find((s) => s.id === id);
  const sect = (id) => D.sectors.find((s) => s.id === id);
  const food = (id) => G.data.foods.find((f) => f.id === id);
  const lite = () => document.documentElement.classList.contains('gfx-lite');
  const reduce = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('reduce-motion');
  const sfx = (n) => { try { if (H.sound) H.sound(n); } catch (e) {} };
  const track = (n, p) => { try { if (H.track) H.track(n, p || {}); } catch (e) {} };
  const fmtNum = (n) => (NAV && NAV.fmtNum ? NAV.fmtNum(n) : String(Math.round(n)));
  const A = (f) => D.art + f + '.webp';
  const img = (url, cls) => '<img class="' + (cls || '') + '" src="' + esc(url) + '" alt="" draggable="false" decoding="async">';
  const COIN = () => (H.coinImg && H.coinImg()) || 'assets/ui-lr/moeda.webp';
  const GEM = 'assets/ui-lr/diamante.webp';
  const bgUrl = (base) => base + (lite() ? '-leve' : '') + '.jpg';
  const eggArt = (e) => { const s = sect(e.sector); return s ? s.eggs[e.rarity] || s.eggs.c : A('ovo-lenda'); };

  function dur(ms) {
    const s = Math.ceil(Math.max(0, ms) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? h + 'h ' + String(m).padStart(2, '0') + 'min' : m + ':' + String(r).padStart(2, '0');
  }
  const timer = (ms, key) => '<span data-end="' + (E.now() + ms) + '"' + (key ? ' data-fmt="' + key + '"' : '') + '>' + esc(key ? T(key, { t: dur(ms) }) : dur(ms)) + '</span>';

  // quadro 0 = parado; 1 e 2 = andando
  function arteBicho(id, stage) {
    const artId = id === 'arara' ? 'revisao2-arara' : ['onca', 'macaco', 'pantera', 'beijaflor', 'tucano', 'jaguatirica', 'espirito', 'quetzal'].includes(id) ? 'revisao-' + id : id;
    return A(artId + '-' + (spec(id).adultOnlyArt ? 'adulto' : stage));
  }
  function sprite(id, stage, cls) {
    const one = !!spec(id).adultOnlyArt;
    return '<span class="st-spr ' + (cls || '') + (one ? ' one' : '') + ' ' + (one ? 'adulto' : stage) + '" style="background-image:url(\'' + arteBicho(id, stage) + '\')"></span>';
  }

  function init(hooks, colheita, nav) {
    H = hooks; G = colheita; NAV = nav; D = root.SANTUARIO_DATA;
    if (!D || !root.Santuario) return false;
    E = root.Santuario.create({
      data: D, getSave: () => (H.getSave ? H.getSave() : null),
      persist: () => { if (H.persist) H.persist(); if (H.paintWallet) H.paintWallet(); },
      colheita: {
        food: () => G.foodStock(), useFood: (f, n) => G.useFood(f, n), giveFood: (f, n) => G.giveFood(f, n),
        legacyPet: (id) => G.legacyPet(id), syncPetXp: (id, xp) => G.syncPetXp(id, xp), kingdomLevel: () => G.kingdomBuilt(),
      },
    });
    E.on(onEvent);
    return true;
  }

  // ---------- ganhos e gastos sempre animados até o saldo ----------
  function fly(kind, delta, from) {
    if (!el) return;
    const bal = el.querySelector(kind === 'gems' ? '#stGems' : '#stCoins');
    const gain = delta > 0, a = (gain ? from || body : bal), b = (gain ? bal : from || body);
    if (!a || !b) return;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const x0 = ra.left + ra.width / 2, y0 = ra.top + ra.height / 2, x1 = rb.left + rb.width / 2, y1 = rb.top + rb.height / 2;
    const ic = kind === 'gems' ? GEM : COIN();
    const quick = reduce();
    const n = quick || lite() ? 1 : Math.min(7, 2 + Math.round(Math.abs(delta) / 5));
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'st-fly' + (gain ? '' : ' loss');
      c.innerHTML = img(ic) + (i === 0 ? '<b>' + (gain ? '+' : '−') + fmtNum(Math.abs(delta)) + '</b>' : '');
      document.body.appendChild(c);
      const mx = (x0 + x1) / 2 + (i - n / 2) * 22, my = Math.min(y0, y1) + Math.abs(y1 - y0) * 0.45 - 40 + (i % 2) * 26;
      const an = c.animate([
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.6)', opacity: 0 },
        { transform: 'translate(' + x0 + 'px,' + (y0 - 26) + 'px) scale(1.25)', opacity: 1, offset: 0.2 },
        { transform: 'translate(' + mx + 'px,' + my + 'px) scale(1.1)', opacity: 1, offset: 0.6 },
        { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.7)', opacity: 0.4 },
      ], { duration: quick ? 400 : 1000, delay: i * 70, easing: 'cubic-bezier(.35,.6,.3,1)', fill: 'backwards' });
      an.onfinish = () => c.remove();
    }
    setTimeout(() => tweenBal(kind), quick ? 100 : gain ? 800 : 0);
  }
  function tweenBal(kind) {
    if (!el) return;
    const key = kind === 'gems' ? 'shownGems' : 'shownCoins', to = kind === 'gems' ? E.diamonds() : E.coins(), from = ui[key];
    ui[key] = to;
    const pill = el.querySelector(kind === 'gems' ? '#stGems' : '#stCoins'), num = pill.querySelector('b');
    pill.classList.remove('st-bump'); void pill.offsetWidth; pill.classList.add('st-bump');
    const t0 = performance.now();
    (function step(t) { const k = Math.min(1, Math.max(0, (t - t0) / 450)); num.textContent = fmtNum(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); })(t0);
  }

  function onEvent(e) {
    if (e.type === 'hatch') track('pet_hatch', { result: e.pet });
    if (e.type === 'feed') track('pet_feed', { result: e.pet, value: e.xp });
    if (e.type === 'play') track('pet_play', { result: e.pet, value: e.coins });
    if (e.type === 'gift') track('pet_gift', { result: e.pet, value: e.coins });
    if (!ui.open) return;
    if (e.type === 'coins') { fly('coins', e.delta, src); if (e.delta > 0) sfx('chest'); }
    if (e.type === 'diamonds') fly('gems', e.delta, src);
    if (e.type === 'feed' || e.type === 'play') {
      if (e.grew) { sfx('win'); toast(T('grewUp', { pet: nm(spec(e.pet)) })); } else if (e.levelUp) { sfx('win'); toast(T('levelUp', { pet: nm(spec(e.pet)) })); }
    }
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => { if (toastEl) toastEl.classList.remove('on'); }, 2400);
  }
  function run(fn, from) {
    src = from ? snapshotRect(from) : null;
    const r = fn();
    src = null;
    if (r && r.ok === false) {
      if (r.error === 'kingdom') toast(T('needKingdom', { n: r.need }));
      else if (r.error === 'full') toast(T('full', { t: dur(r.waitMs) }));
      else toast(T(D.texts.pt['err_' + r.error] ? 'err_' + r.error : 'err_other'));
    }
    return r;
  }
  // o elemento de origem pode sumir no redesenho: guarda a posição
  function snapshotRect(node) { const r = node.getBoundingClientRect(); return { getBoundingClientRect: () => r }; }

  // ---------- abrir / fechar ----------
  function open() {
    if (!E || !H.openModal) return;
    sceneKey = '';
    ui = { open: true, screen: 'hub', pen: null, sector: null, sheet: null, pet: null, shownCoins: E.coins(), shownGems: E.diamonds(), sig: '' };
    card = H.openModal(
      '<div class="st-wrap" id="stRoot">' +
        '<div class="st-bg" id="stBg"></div>' +
        '<header class="st-top">' +
          '<button type="button" class="sp-back" id="stBack" aria-label="' + esc(T('back')) + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg></button>' +
          '<h2 class="st-plate"><span id="stTitle"></span></h2>' +
          '<div class="st-wallet">' +
            '<span class="st-pill" id="stCoins">' + img(COIN()) + '<b>' + fmtNum(ui.shownCoins) + '</b></span>' +
            '<span class="st-pill gems" id="stGems">' + img(GEM) + '<b>' + fmtNum(ui.shownGems) + '</b></span>' +
          '</div>' +
        '</header>' +
        '<div class="st-body" id="stBody"></div>' +
        '<div class="st-sheet-back" id="stSheetBack" hidden><div class="st-sheet" id="stSheet"></div></div>' +
        '<div class="st-coach" id="stCoach" hidden></div>' +
        '<div class="st-toast" id="stToast" role="status" aria-live="polite"></div>' +
      '</div>'
    );
    card.classList.add('shop-page', 'sant-page');
    el = card.querySelector('#stRoot'); body = el.querySelector('#stBody'); sheetBack = el.querySelector('#stSheetBack');
    sheetEl = el.querySelector('#stSheet'); coachEl = el.querySelector('#stCoach'); toastEl = el.querySelector('#stToast');
    el.querySelector('#stBack').onclick = () => { sfx('click'); handleBack(); };
    sheetBack.addEventListener('click', (ev) => { if (ev.target === sheetBack) { closeSheet(); render(); } });
    E.startFtue();
    track('pet_open');
    clearInterval(tickIv); tickIv = setInterval(tick, 1000);
    render();
  }
  function teardown() {
    stopGame(); stopWalk(); endDrag(null);
    clearInterval(tickIv); tickIv = 0; clearTimeout(toastT);
    ui.open = false; card = el = body = sheetBack = sheetEl = coachEl = toastEl = null;
  }
  function handleBack() {
    if (!ui.open) return false;
    if (game) { stopGame(); render(); return true; }
    if (ui.sheet) { closeSheet(); render(); return true; }
    if (ui.screen !== 'hub') { ui.screen = 'hub'; render(); return true; }
    if (ui.pen) { ui.pen = null; render(); return true; }
    teardown(); NAV.back();
    return true;
  }
  function closeSheet() { ui.sheet = null; ui.pet = null; if (el) el.classList.remove('st-has-care'); if (sheetBack) { sheetBack.hidden = true; sheetEl.innerHTML = ''; } }

  function sigOf(v) {
    return JSON.stringify([ui.screen, ui.pen, ui.sheet, v.ftue, v.eggs.length, v.nest && [v.nest.uid, v.nest.msLeft <= 0], v.kingdom,
      v.sectors.map((s) => s.pets.map((p) => [p.id, p.level, p.feedLeft, !p.playWaitMs, p.gift > 0])), v.food]);
  }
  function tick() {
    if (!ui.open || !el) return;
    if (!el.isConnected) { teardown(); return; } // outra janela do jogo tomou o lugar
    if (drag || game) return;
    const v = E.view();
    if (sigOf(v) !== ui.sig) { render(); return; }
    el.querySelectorAll('[data-end]').forEach((n) => { const t = dur(+n.dataset.end - E.now()); n.textContent = n.dataset.fmt ? T(n.dataset.fmt, { t }) : t; });
    const g = el.querySelector('#stGiftN'); if (g) g.textContent = fmtNum(v.gifts);
  }

  function render() {
    if (!ui.open || !el || game) return;
    const v = E.view();
    stopWalk();
    el.querySelector('#stTitle').textContent = T(ui.screen === 'album' ? 'album' : 'title');
    el.querySelector('.st-plate').classList.toggle('long', el.querySelector('#stTitle').textContent.length > 8);
    el.querySelector('#stBg').style.backgroundImage = "url('" + (ui.screen === 'album' ? bgUrl(D.art + 'mundo-jogavel') : 'assets/templo/fazenda/fazenda-fundo.jpg') + "')";
    el.dataset.screen = ui.screen;
    if (ui.screen === 'album') renderAlbum(v); else renderHub(v);
    const nextScene = ui.screen + ':' + ui.pen;
    const part = ui.screen === 'album' ? body : body.querySelector('.st-info');
    if (sceneKey && sceneKey !== nextScene && part && !reduce() && !lite()) part.animate([{ opacity: .3, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' });
    sceneKey = nextScene;
    el.classList.toggle('st-has-care', ui.sheet === 'pet');
    sheetEl.classList.toggle('st-care-page', ui.sheet === 'pet');
    if (ui.sheet === 'pet') renderPetSheet(); else if (ui.sheet === 'shop') renderShop(v);
    renderCoach(v);
    ui.sig = sigOf(E.view());
  }

  // ---------- mapa dos criadouros ----------
  // Piso isométrico único (360×312). Cada criadouro ocupa 3×3 casas; cada espécie tem seu canto.
  const PENS = [
    { id: 'cats', sector: 'felinos', col: 0, row: 0, gate: [1.9, 3.35], ground: ['#789447', '#82954b', '#728b42'],
      homes: { onca: [.95, .95], jaguatirica: [2.4, .8], pantera: [.75, 2.35], espirito: [2.15, 2.15] }, reach: .17 },
    { id: 'birds', sector: 'aves', col: 4, row: 0, gate: [5.65, 3.35], ground: ['#42766a', '#4d8174', '#548575'],
      homes: { arara: [.95, .95], tucano: [2.4, .8], beijaflor: [.75, 2.35], quetzal: [2.15, 2.15] }, reach: .17 },
    { id: 'monkeys', sector: 'aves', col: 0, row: 4, gate: [1.65, 7.4], ground: ['#967744', '#8c6b3d', '#997b48'],
      homes: { macaco: [1.65, 1.65] }, reach: .55 },
    { id: 'nursery', sector: null, col: 4, row: 4, gate: [5.65, 7.4], ground: ['#787747', '#85804a', '#7b7143'], homes: {}, reach: 0 },
  ];
  const SIZE = { onca: [.135, .17], jaguatirica: [.125, .155], pantera: [.135, .17], espirito: [.17, .17], arara: [.12, .15], tucano: [.12, .15], beijaflor: [.1, .12], quetzal: [.15, .15], macaco: [.135, .17] };
  const PROPS = [
    ['templo/fazenda/obj-toten', 7.15, -.15, 9], ['templo/fazenda/obj-toten', -.15, 7.15, 9],
    ['santuario/flor-1', .16, 6.74, 7], ['santuario/flor-2', 6.76, 4.37, 7], ['santuario/flor-1', 4.36, 6.68, 7],
  ];
  const pen = (id) => PENS.find((p) => p.id === id);
  const penOf = (petId) => PENS.find((p) => petId in p.homes);
  const penName = (p) => p.id === 'cats' ? nm(sect('felinos')) : T(p.id === 'birds' ? 'birdsHabitat' : p.id === 'monkeys' ? 'monkeyHabitat' : 'nursery');
  const project = (col, row, z) => [180 + (col - row) * 23.5, 70 + (col + row) * 12.4 - (z || 0)];
  const at = (col, row) => { const q = project(col, row); return 'left:' + (q[0] / 3.6).toFixed(2) + '%;top:' + (q[1] / 3.12).toFixed(2) + '%'; };

  function drawTerrain(canvas, selected) {
    const c = canvas.getContext('2d');
    const shape = (pts, fill, stroke, w) => {
      c.beginPath(); pts.forEach((p, i) => { const q = project(p[0], p[1], p[2]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.closePath(); c.fillStyle = fill; c.fill();
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = w || 1; c.stroke(); }
    };
    const square = (u, v, s, z) => [[u, v, z], [u + s, v, z], [u + s, v + s, z], [u, v + s, z]];
    const wall = (a, b, cap) => {
      shape([[a[0], a[1], 2], [b[0], b[1], 2], [b[0], b[1], 9.5], [a[0], a[1], 9.5]], '#3d5949', '#233a2d', .7);
      shape([[a[0], a[1], 6.8], [b[0], b[1], 6.8], [b[0], b[1], 9.5], [a[0], a[1], 9.5]], cap);
    };
    c.setTransform(3, 0, 0, 3, 0, 0); c.clearRect(0, 0, 360, 312);
    const low = -.29, far = 7.29;
    c.save(); c.shadowColor = '#071d17cc'; c.shadowBlur = 22; c.shadowOffsetY = 14; shape(square(low, low, far - low, -7), '#203625'); c.restore();
    shape([[far, low, 0], [far, far, 0], [far, far, -12], [far, low, -12]], '#3f5441', '#23372a');
    shape([[far, far, 0], [low, far, 0], [low, far, -12], [far, far, -12]], '#5d6747', '#263f31');
    shape(square(low, low, far - low), '#657058', '#b39a62', 1.6);
    [[8.08, 8.36, -12], [7.81, 8.08, -8], [7.54, 7.81, -4], [7.23, 7.54, 0]].forEach((s) => {
      shape([[3.06, s[0], s[2]], [3.94, s[0], s[2]], [3.94, s[1], s[2]], [3.06, s[1], s[2]]], '#bdb18c', '#5b684e', .8);
      shape([[3.06, s[1], s[2]], [3.94, s[1], s[2]], [3.94, s[1], s[2] - 4], [3.06, s[1], s[2] - 4]], '#6c7658', '#4a5e47', .6);
    });
    const stone = ['#a18c61', '#928862', '#ac966a', '#93835b', '#998f68'];
    for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) {
      const p = PENS.find((x) => col >= x.col && col < x.col + 3 && row >= x.row && row < x.row + 3);
      const tones = p ? p.ground : stone;
      shape(square(col, row, 1), tones[(col * 3 + row * 7) % tones.length], p ? '#243f2928' : '#4e5940', .65);
      for (let i = 1; i <= 4; i++) shape(square(col + ((col * 13 + row * 3 + i * 27) % 89) / 96, row + ((row * 9 + col * 3 + i * 23) % 79) / 88, .045 + (i % 3) * .021), p ? '#243c3c29' : '#d1bb835e');
    }
    PENS.forEach((p) => {
      const u = p.col, v = p.row, sel = selected === p.id, cap = sel ? '#f0c773' : '#939463';
      for (let i = 0; i < 3; i++) {
        wall([u + i, v], [u + i + 1, v], cap); wall([u, v + i], [u, v + i + 1], cap); wall([u + 3, v + i], [u + 3, v + i + 1], cap);
        if (i !== 1) wall([u + i, v + 3], [u + i + 1, v + 3], cap);
      }
      [[u, v], [u + 3, v], [u, v + 3], [u + 3, v + 3], [u + 1, v + 3], [u + 2, v + 3]].forEach((q) => shape(square(q[0] - .09, q[1] - .09, .18, 12), sel ? '#f8da88' : '#baa36a', '#344637', .9));
    });
  }

  function renderHub(v) {
    const pets = v.sectors.flatMap((s) => s.pets);
    // quem já tem bicho (ex.: Macaquinho da tela antiga) entra mesmo com o setor ainda fechado
    const openPen = (p) => !p.sector || v.sectors.find((s) => s.id === p.sector).open || pets.some((x) => x.id in p.homes);
    if (ui.pen && !openPen(pen(ui.pen))) ui.pen = null;
    const sel = ui.pen ? pen(ui.pen) : null;
    const gates = PENS.map((p) => {
      const open = openPen(p), gift = pets.some((x) => x.id in p.homes && x.gift > 0);
      const legacy = p.sector ? ' data-sector="' + p.sector + '" data-part="' + p.id + '"' : '';
      return '<button type="button" class="st-gate' + (open ? '' : ' locked') + '" data-pen="' + p.id + '"' + legacy + ' aria-pressed="' + (ui.pen === p.id) + '" style="' + at(p.gate[0], p.gate[1]) + '"><span>' +
        (open ? '' : img('assets/ui-lr/cadeado.webp')) + esc(penName(p)) + '</span>' + (gift ? img(A('presente'), 'st-badge') : '') + '</button>';
    }).join('');
    const animals = pets.map((p) => '<span class="st-ani" data-ani="' + p.id + '" style="width:' + (SIZE[p.id][p.stage === 'adulto' ? 1 : 0] * 100).toFixed(1) + '%">' + sprite(p.id, p.stage) + '</span>').join('');
    const props = PROPS.map((p) => '<img class="st-prop" src="assets/' + p[0] + '.webp" alt="" draggable="false" style="width:' + p[3] + '%;' + at(p[1], p[2]) + '">').join('');
    const n = v.nest;
    const nest = '<div class="st-nest' + (n ? ' full' : '') + (n && n.msLeft <= 0 ? ' ready' : '') + '" id="stNest" data-drop="nest" style="' + at(5.45, 5.45) + '">' +
      img(A('revisao-ninho'), 'st-nest-img') + (n ? img(eggArt(n), 'st-nest-egg') : '') + '</div>';
    const nestInfo = !n ? '' : '<div class="st-nest-info">' + (n.msLeft <= 0 ? '<button type="button" class="st-btn gold" id="stHatch">' + esc(T('hatch')) + '</button>' : '<small class="st-time">' + timer(n.msLeft) + '</small>') + '</div>';
    const eggs = v.eggs.map((e) => '<button type="button" class="st-egg' + (e.ftue ? ' shine' : '') + (E.sectorOpen(e.sector) ? '' : ' locked') + '" data-drag="egg" data-egg="' + e.uid + '" aria-label="' + esc(T(e.rarity === 'r' ? 'rare' : 'common') + ' · ' + nm(sect(e.sector))) + '">' + img(eggArt(e)) + '</button>').join('');
    const basket = !sel || sel.id === 'nursery' || v.ftue <= 2;
    body.innerHTML =
      '<div class="st-yard"><div class="st-view"><div class="st-map' + (sel ? ' zoom' : '') + '">' +
        '<canvas class="st-terrain" width="1080" height="936" aria-hidden="true"></canvas>' + props + nest + animals + gates + nestInfo +
      '</div></div></div>' +
      '<section class="st-info' + (sel ? ' open' : '') + '">' + infoPanel(v, sel, pets) + '</section>' +
      (basket ? '<div class="st-basket"><span class="st-lbl">' + esc(T('eggs')) + '</span><div class="st-egg-list">' + eggs +
        '<button type="button" class="st-egg add" id="stShop" aria-label="' + esc(T('shop')) + '">+</button></div></div>' : '') +
      '<nav class="st-dock">' +
        '<button type="button" class="st-tool" id="stAlbum">' + img(A('album')) + '<span>' + esc(T('album')) + '</span></button>' +
        '<button type="button" class="st-tool" id="stGifts"' + (v.gifts ? '' : ' data-off="1"') + '>' + img(A('presente')) + '<span>' + esc(T('gifts')) + ' <em id="stGiftN">' + fmtNum(v.gifts) + '</em></span></button>' +
      '</nav>';
    drawTerrain(body.querySelector('.st-terrain'), ui.pen);
    zoomMap(body.querySelector('.st-map'), sel);

    const choose = (id) => {
      const p = pen(id); sfx('click');
      if (!openPen(p)) { toast(T('needKingdom', { n: v.sectors.find((s) => s.id === p.sector).reqKingdom })); return; }
      ui.pen = id; if (p.sector) ui.sector = p.sector; render();
    };
    const care = (id) => { sfx('click'); ui.sector = spec(id).sector; ui.pet = id; ui.sheet = 'pet'; render(); };
    body.querySelectorAll('[data-pen]').forEach((b) => { b.onclick = () => choose(b.dataset.pen); });
    // tocar no chão do criadouro também abre; com ele aberto, tocar no bicho abre os cuidados
    body.querySelector('.st-map').addEventListener('click', (ev) => {
      if (ev.target.closest('button, .st-nest')) return;
      const hit = [...body.querySelectorAll('[data-ani]')].find((a) => { const r = a.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; });
      if (hit && penOf(hit.dataset.ani).id === ui.pen) { care(hit.dataset.ani); return; }
      const r = ev.currentTarget.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width * 360 - 180) / 23.5, y = ((ev.clientY - r.top) / r.height * 312 - 70) / 12.4;
      const col = (x + y) / 2, row = (y - x) / 2;
      const p = hit ? penOf(hit.dataset.ani) : PENS.find((q) => col >= q.col && col <= q.col + 3 && row >= q.row && row <= q.row + 3);
      if (p) choose(p.id);
    });
    body.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => care(b.dataset.open); });
    body.querySelectorAll('[data-gift]').forEach((b) => { b.onclick = () => { run(() => E.collectGift(b.dataset.gift), b); render(); }; });
    body.querySelectorAll('[data-raise]').forEach((b) => { b.onclick = () => { sfx('click'); ui.sector = b.dataset.raise; ui.sheet = 'shop'; render(); }; });
    const back = body.querySelector('#stOverview'); if (back) back.onclick = () => { sfx('click'); ui.pen = null; render(); };
    const hb = body.querySelector('#stHatch'); if (hb) hb.onclick = doHatch;
    body.querySelectorAll('[data-egg]').forEach((b) => draggable(b, '#stNest', () => { sfx('click'); run(() => E.toNest(b.dataset.egg)); render(); }));
    const shop = body.querySelector('#stShop'); if (shop) shop.onclick = () => { sfx('click'); ui.sheet = 'shop'; ui.sector = ui.sector || 'felinos'; render(); };
    body.querySelector('#stAlbum').onclick = () => { sfx('click'); if (v.ftue === 6) E.setFtue(7); ui.screen = 'album'; render(); };
    body.querySelector('#stGifts').onclick = (ev) => collectAll(ev.currentTarget);
    startYardMotion(pets);
  }

  // aproxima o criadouro aberto; a câmera desliza de onde estava até o novo ponto
  function zoomMap(map, sel) {
    let to = 'translate(0%, 0%) scale(1)';
    if (sel) {
      const k = 1.8, q = project(sel.col + 1.5, sel.row + 1.5);
      to = 'translate(' + ((180 - q[0] * k) / 3.6).toFixed(2) + '%, ' + ((168 - q[1] * k) / 3.12).toFixed(2) + '%) scale(' + k + ')';
    }
    if (ui.camera && ui.camera !== to && !reduce()) { map.style.transition = 'none'; map.style.transform = ui.camera; void map.offsetWidth; map.style.transition = ''; }
    map.style.transform = to; ui.camera = to;
  }

  // lista de quem mora no criadouro aberto, com as vagas que ainda dá para criar
  function infoPanel(v, sel, pets) {
    if (!sel) return '<p class="st-tip">' + esc(T('penHint')) + '</p>';
    const resident = (p) => {
      const gift = p.gift > 0 || (v.ftue === 5 && p.id === E.ftuePet());
      return '<div class="st-res"><button type="button" class="st-res-open" data-open="' + p.id + '">' + sprite(p.id, p.stage) +
        '<span><b>' + esc(nm(spec(p.id))) + '</b><small>' + esc(T(p.stage === 'adulto' ? 'adult' : 'baby') + ' · ' + (p.nextXp == null ? T('maxLevel') : T('level', { n: p.level }))) + '</small></span></button>' +
        (gift ? '<button type="button" class="st-res-gift" data-gift="' + p.id + '" aria-label="' + esc(T('gifts')) + '">' + img(A('presente')) + '</button>' : '') + '</div>';
    };
    let rows;
    if (sel.id === 'nursery') {
      const babies = pets.filter((p) => p.stage === 'filhote');
      rows = babies.map(resident).join('');
    } else {
      const seen = v.album.find((a) => a.sector === sel.sector).species;
      rows = Object.keys(sel.homes).map((id) => {
        const p = pets.find((x) => x.id === id); if (p) return resident(p);
        const sp = spec(id), known = seen.find((x) => x.id === id).seen, legend = sp.rarity === 'l';
        const inner = sprite(id, 'adulto', 'ghost') + '<span><b>' + esc(known ? nm(sp) : '???') + '</b><small>' + esc(T(legend ? 'mystery' : 'raise')) + '</small></span>';
        return legend ? '<div class="st-res empty"><div class="st-res-open">' + inner + '</div></div>'
          : '<div class="st-res empty"><button type="button" class="st-res-open" data-raise="' + sel.sector + '">' + inner + '</button></div>';
      }).join('');
    }
    const note = sel.id !== 'nursery' ? '' : '<p class="st-tip">' + esc(v.nest ? T(v.nest.msLeft <= 0 ? 'nestReady' : 'nestWait') : T('nestEmpty')) + '</p>' + (rows ? '<h4>' + esc(T('growing')) + '</h4>' : '');
    return '<header><h3>' + esc(penName(sel)) + '</h3><button type="button" class="st-btn" id="stOverview">' + esc(T('overview')) + '</button></header>' + note + '<div class="st-residents">' + rows + '</div>';
  }

  let limparPassadas = () => {};
  // cada bicho passeia só no chão do próprio canto, longe das muretas
  function startYardMotion(pets) {
    const map = body.querySelector('.st-map');
    const items = pets.map((p) => {
      const node = map.querySelector('[data-ani="' + p.id + '"]'), spr = node.querySelector('.st-spr');
      const home = penOf(p.id), c = [home.col + home.homes[p.id][0], home.row + home.homes[p.id][1]];
      const w = walkers[p.id] || (walkers[p.id] = { u: c[0], v: c[1], tu: c[0], tv: c[1], wait: Math.random() * 1.5, dir: 1, t: 0 });
      const draw = !lite() && root.SantuarioPassada ? root.SantuarioPassada.montar(spr, arteBicho(p.id, p.stage), p.stage, p.id) : null;
      return { p, node, spr, draw, w, c, reach: home.reach, bird: home.id === 'birds' };
    });
    limparPassadas = () => items.forEach((it) => { if (it.draw && it.draw.dispose) it.draw.dispose(); });
    let last = performance.now();
    const step = () => {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
      const still = reduce() || !!ui.sheet, width = map.clientWidth;
      items.forEach((it) => {
        const w = it.w, before = project(w.u, w.v); let moving = false;
        if (!still) {
          if (w.wait > 0) { w.wait -= dt; w.t = 0; } else {
            const du = w.tu - w.u, dv = w.tv - w.v, d = Math.hypot(du, dv), s = .3 * dt;
            if (d <= s) { w.u = w.tu; w.v = w.tv; w.wait = 1.4 + Math.random() * 3; w.tu = it.c[0] + (Math.random() * 2 - 1) * it.reach; w.tv = it.c[1] + (Math.random() * 2 - 1) * it.reach; }
            else { w.u += du / d * s; w.v += dv / d * s; w.t += dt; moving = true; }
          }
        }
        const q = project(w.u, w.v);
        if (moving && Math.abs(q[0] - before[0]) > .02) w.dir = q[0] > before[0] ? 1 : -1;
        it.node.style.left = (q[0] / 3.6).toFixed(3) + '%'; it.node.style.top = (q[1] / 3.12).toFixed(3) + '%';
        it.node.style.zIndex = String(10 + Math.round(q[1]));
        const side = root.SantuarioPassada && root.SantuarioPassada.sentido ? root.SantuarioPassada.sentido(it.p.id, w.dir) : w.dir;
        it.spr.style.transform = 'scaleX(' + side + ')';
        it.node.classList.toggle('fly', it.bird && moving);
        const px = Math.hypot(q[0] - before[0], q[1] - before[1]) * width / 360;
        const active = it.draw ? it.draw(px, dt, moving) : false;
        if (!active && !it.spr.classList.contains('one')) it.spr.style.backgroundPosition = (moving ? (it.bird ? [0, 50, 100, 50] : [0, 50, 0, 100])[Math.floor(w.t / .18) % 4] : 0) + '% 0';
      });
      walkIv = requestAnimationFrame(step);
    };
    step();
  }
  function stopWalk() { cancelAnimationFrame(walkIv); walkIv = 0; limparPassadas(); limparPassadas = () => {}; }

  function doHatch() {
    const r = run(() => E.hatch());
    if (r && r.ok) {
      sfx('win');
      const sp = spec(r.pet);
      ui.sheet = 'born'; render();
      sheetBack.hidden = false;
      sheetEl.innerHTML = '<div class="st-born"><span class="st-rays"></span>' + sprite(r.pet, 'filhote', 'big') + '<h3>' + esc(T('born', { pet: nm(sp) })) + '</h3><button type="button" class="st-btn gold" id="stOk">' + esc(T('again')) + '</button></div>';
      sheetEl.querySelector('#stOk').onclick = () => { sfx('click'); closeSheet(); ui.screen = 'hub'; ui.pen = penOf(r.pet).id; render(); };
      coachEl.hidden = true;
    } else render();
  }

  function collectAll(from) {
    const v = E.view();
    const list = v.sectors.reduce((a, s) => a.concat(s.pets.filter((p) => p.gift > 0)), []);
    if (!list.length) { toast(T('giftHint')); return; }
    list.forEach((p, i) => setTimeout(() => { if (!ui.open) return; run(() => E.collectGift(p.id), from.isConnected ? from : body); if (i === list.length - 1) render(); }, i * 160));
  }

  // ---------- loja de ovos ----------
  function renderShop(v) {
    const open = v.sectors.filter((s) => s.open);
    if (!open.some((s) => s.id === ui.sector)) ui.sector = open[0].id;
    const s = v.sectors.find((x) => x.id === ui.sector), d = sect(s.id);
    sheetBack.hidden = false;
    sheetEl.innerHTML = '<h3>' + esc(T('shop')) + '</h3>' +
      '<div class="st-tabs">' + v.sectors.map((x) => '<button type="button" data-tab="' + x.id + '" class="' + (x.id === s.id ? 'on' : '') + (x.open ? '' : ' locked') + '">' + esc(nm(sect(x.id))) + '</button>').join('') + '</div>' +
      '<div class="st-offers">' + s.shop.map((o) => {
        const gems = o.price.diamonds != null, price = gems ? o.price.diamonds : o.price.coins;
        return '<button type="button" class="st-offer ' + o.rarity + '" data-buy="' + o.rarity + '"' + (o.available ? '' : ' disabled') + '>' + img(d.eggs[o.rarity]) +
          '<b>' + esc(T(o.rarity === 'r' ? 'rare' : 'common')) + '</b><small>' + dur(D.hatchMin[o.rarity] * 60e3) + '</small>' +
          '<span class="st-price">' + (o.available ? img(gems ? GEM : COIN()) + fmtNum(price) : esc(T(o.complete ? 'allHere' : 'soldOut'))) + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="st-btn" id="stClose">' + esc(T('close')) + '</button>';
    sheetEl.querySelector('#stClose').onclick = () => { sfx('click'); closeSheet(); render(); };
    sheetEl.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { const x = v.sectors.find((y) => y.id === b.dataset.tab); sfx('click'); if (!x.open) { toast(T('needKingdom', { n: x.reqKingdom })); return; } ui.sector = x.id; render(); }; });
    sheetEl.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => { const r = run(() => E.buyEgg(ui.sector, b.dataset.buy), b); if (r && r.ok) { sfx('click'); toast(T('gotEgg')); } render(); };
    });
  }

  // ---------- ficha do bicho ----------
  function renderPetSheet() {
    const p = E.petView(ui.pet); if (!p) { closeSheet(); return; }
    const sp = spec(p.id), v = E.view(), can = E.canPlay(p.id);
    const foods = G.data.foods.slice().sort((a, b) => (v.food[b.id] > 0) - (v.food[a.id] > 0) || E.foodXp(sp, b.id) - E.foodXp(sp, a.id));
    const none = !foods.some((f) => v.food[f.id] > 0);
    const focus = ({onca:39,jaguatirica:68,pantera:24,espirito:76,macaco:51,arara:25,tucano:73,beijaflor:11,quetzal:89})[p.id] || 50;
    sheetBack.hidden = false;
    sheetEl.innerHTML =
      '<button type="button" class="st-x" id="stClose" aria-label="' + esc(T('close')) + '">×</button>' +
      '<div class="st-card-art" id="stPetDrop" style="background-image:url(\'' + bgUrl(p.id === 'macaco' ? D.art + 'cena-macacos' : sect(p.sector).bg) + '\');background-position:' + focus + '% 68%">' + sprite(p.id, p.stage, 'big') + '</div>' +
      '<h3>' + esc(nm(sp)) + ' <i class="st-chip ' + p.rarity + '">' + esc(T(p.stage === 'adulto' ? 'adult' : 'baby')) + '</i></h3>' +
      '<div class="st-xp"><i style="width:' + p.pct + '%"></i><span>' + esc(p.nextXp == null ? T('maxLevel') : T('level', { n: p.level }) + ' · ' + p.xp + ' / ' + p.nextXp + ' XP') + '</span></div>' +
      '<p class="st-hint">' + (p.feedLeft ? esc(none ? T('noFood') : T('feedHint')) : timer(p.feedWaitMs, 'full')) + '</p>' +
      '<div class="st-dots">' + Array.from({ length: D.feed.max }, (_, i) => '<i class="' + (i < D.feed.max - p.feedLeft ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="st-foods">' + foods.map((f) => {
        const q = v.food[f.id] || 0, xp = E.foodXp(sp, f.id);
        return '<button type="button" class="st-food' + (xp === D.feed.fav ? ' fav' : '') + '" data-food="' + f.id + '"' + (q && p.feedLeft ? '' : ' disabled') + ' aria-label="' + esc(G.nm(f)) + '">' + img(f.art) + '<b>' + q + '</b><em>+' + xp + '</em></button>';
      }).join('') + '</div>' +
      '<div class="st-actions">' +
        (none ? '<button type="button" class="st-btn" id="stHarvest">' + esc(T('goHarvest')) + '</button>' : '') +
        (p.stage === 'adulto' && v.ftue >= 8 ? '<button type="button" class="st-btn st-release" id="stRelease">' + esc(T('release')) + '</button>' : '') +
        '<button type="button" class="st-btn gold" id="stPlay">' + img(p.id === 'macaco' ? food('banana').art : sp.sector === 'aves' ? A('flor-1') : A('novelo')) + esc(T(can ? 'play' : 'freePlay')) + '</button>' +
        (can ? '' : '<small class="st-practice-hint">' + esc(T('noPrize')) + ' · ' + timer(p.playWaitMs, 'playIn') + '</small>') +
      '</div>';
    sheetEl.querySelector('#stClose').onclick = () => { sfx('click'); closeSheet(); render(); };
    sheetEl.querySelector('#stPlay').onclick = () => { sfx('click'); startGame(p.id); };
    const release = sheetEl.querySelector('#stRelease');
    if (release) release.onclick = () => {
      const preview = E.releasePreview(p.id); if (!preview.ok) return;
      const dialog = document.createElement('div'); dialog.className = 'st-release-overlay';
      dialog.innerHTML = '<section class="st-release-dialog" role="alertdialog" aria-modal="true" aria-labelledby="stReleaseTitle">' +
        '<h3 id="stReleaseTitle">' + esc(T('releaseTitle', { pet: nm(sp) })) + '</h3>' +
        '<p>' + esc(T('releaseExplain')) + '</p>' + (preview.maximum ? '<p class="st-max">' + esc(T('releaseMax')) + '</p>' : '') + '<strong>' + esc(T('releaseReward', { n: fmtNum(preview.total) })) + '</strong>' +
        (preview.pending ? '<p>' + esc(T('releasePending', { n: fmtNum(preview.pending) })) + '</p>' : '') +
        '<div class="st-release-actions"><button type="button" class="st-btn" data-cancel-release>' + esc(T('cancel')) + '</button>' +
        '<button type="button" class="st-btn gold" data-confirm-release>' + esc(T('release')) + '</button></div></section>';
      sheetEl.appendChild(dialog);
      dialog.querySelector('[data-cancel-release]').onclick = () => { dialog.remove(); release.focus(); };
      dialog.querySelector('[data-confirm-release]').onclick = (ev) => {
        ev.currentTarget.disabled = true;
        const result = run(() => E.releasePet(p.id), ev.currentTarget);
        if (result && result.ok) { if (H.pushNow) H.pushNow(); closeSheet(); render(); toast(T('releaseDone', { pet: nm(sp) })); }
        else { ev.currentTarget.disabled = false; }
      };
      dialog.querySelector('[data-cancel-release]').focus();
    };
    const hv = sheetEl.querySelector('#stHarvest'); if (hv) hv.onclick = () => { sfx('click'); teardown(); NAV.harvest(); };
    sheetEl.querySelectorAll('[data-food]').forEach((b) => draggable(b, '#stPetDrop', () => {
      const f = b.dataset.food, r = run(() => E.feed(p.id, f));
      render();
      if (r && r.ok) { sfx('click'); chew(food(f), r.xp); }
    }));
  }
  function chew(f, xp) {
    const box = sheetEl && sheetEl.querySelector('#stPetDrop'); if (!box) return;
    box.classList.add('chew');
    const n = document.createElement('div'); n.className = 'st-xpfx'; n.innerHTML = img(f.art) + '+' + xp + ' XP'; box.appendChild(n);
    setTimeout(() => { n.remove(); box.classList.remove('chew'); }, 1100);
  }

  // ---------- arrastar (tocar também vale) ----------
  function draggable(btn, target, done) {
    let moved = false, skipClick = false;
    btn.addEventListener('pointerdown', (ev) => {
      if (btn.disabled || ev.button > 0) return;
      moved = false;
      const x0 = ev.clientX, y0 = ev.clientY;
      const move = (m) => {
        if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 8) return;
        if (!moved) { moved = true; const g = btn.querySelector('img').cloneNode(); g.className = 'st-ghost'; document.body.appendChild(g); drag = { g, off: null }; }
        m.preventDefault();
        drag.g.style.transform = 'translate(' + m.clientX + 'px,' + m.clientY + 'px)';
        const t = el.querySelector(target); if (t) t.classList.toggle('over', over(t, m));
      };
      const up = (u) => {
        const t = el && el.querySelector(target);
        const hit = moved && t && u.type === 'pointerup' && over(t, u);
        if (t) t.classList.remove('over');
        if (moved) { skipClick = true; setTimeout(() => { skipClick = false; }, 50); }
        endDrag(off);
        if (hit) done();
      };
      const off = () => { root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); };
      root.addEventListener('pointermove', move, { passive: false }); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
    });
    btn.addEventListener('click', () => { if (!skipClick && !btn.disabled) done(); });
  }
  function over(t, ev) { const r = t.getBoundingClientRect(), m = 24; return ev.clientX >= r.left - m && ev.clientX <= r.right + m && ev.clientY >= r.top - m && ev.clientY <= r.bottom + m; }
  function endDrag(off) { if (off) off(); if (drag) { drag.g.remove(); drag = null; } }

  // ---------- minijogos (sem texto) ----------
  function startGame(petId) {
    const sp = spec(petId), p = E.petView(petId), kind = petId === 'macaco' ? 'fruta' : sect(sp.sector).game;
    const secs = E.state().ftue === 4 ? D.play.ftueSeconds : D.play.seconds;
    closeSheet(); stopWalk(); coachEl.hidden = true;
    el.dataset.screen = 'game';
    el.querySelector('#stTitle').textContent = T('play');
    el.querySelector('#stBg').style.backgroundImage = "url('" + bgUrl(petId === 'macaco' ? D.art + 'cena-macacos' : sect(sp.sector).bg) + "')";
    body.innerHTML = '<div class="st-game ' + kind + '"><div class="st-hud"><div class="st-timebar"><i></i></div><span class="st-score">' + img(kind === 'novelo' ? A('novelo') : kind === 'fruta' ? food('banana').art : A('flor-1')) + '<b>0</b></span></div><div class="st-arena"></div></div>';
    const arena = body.querySelector('.st-arena'), bar = body.querySelector('.st-timebar i'), num = body.querySelector('.st-score b');
    const g = game = { pet: petId, practice: !E.canPlay(petId), raf: 0, timers: [], t0: performance.now(), over: false, score: 0 };
    const setScore = (n) => { g.score = n; num.textContent = n; };
    const later = (fn, ms) => g.timers.push(setTimeout(() => { if (game === g && !g.over) fn(); }, ms));
    const target = kind !== 'canto' ? Math.round(secs * 0.7) : secs > 12 ? 3 : 2;
    let frame = null;
    if (kind === 'novelo') frame = novelo(arena, g, petId, p.stage, setScore);
    else if (kind === 'fruta') fruta(arena, g, petId, p.stage, setScore);
    else canto(arena, g, petId, p.stage, setScore, later);
    let last = g.t0;
    const loop = (t) => {
      if (game !== g) return;
      if (!arena.isConnected) { stopGame(); return; }
      const k = Math.min(1, (t - g.t0) / (secs * 1000)), dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
      bar.style.width = (100 - k * 100) + '%';
      if (frame) frame(dt);
      if (k >= 1) { endGame(g, Math.min(1, g.score / target)); return; }
      g.raf = requestAnimationFrame(loop);
    };
    g.raf = requestAnimationFrame(loop);
  }
  // Macacos: tocar na fruta a faz saltar para outro ponto; não altera a economia.
  function fruta(arena, g, petId, stage, setScore) {
    arena.innerHTML = '<div class="st-monkey-play">' + sprite(petId, stage) + '</div><button type="button" class="st-fruit" aria-label="' + esc(G.nm(food('banana'))) + '">' + img(food('banana').art) + '</button>';
    const monkey = arena.querySelector('.st-monkey-play'), fruit = arena.querySelector('.st-fruit');
    const move = () => { fruit.style.left = (14 + Math.random() * 72) + '%'; fruit.style.top = (10 + Math.random() * 56) + '%'; };
    fruit.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (g.over) return; setScore(g.score + 1); sfx('click'); monkey.classList.remove('jump'); void monkey.offsetWidth; monkey.classList.add('jump'); move(); });
    move();
  }
  // Felinos: "Novelo de cipó". Toque no novelo antes que ele pare; o bicho corre atrás.
  function novelo(arena, g, petId, stage, setScore) {
    arena.innerHTML = '<button type="button" class="st-ball" aria-label="' + esc(T('play')) + '">' + img(A('novelo')) + '</button><div class="st-chaser">' + sprite(petId, stage) + '</div>';
    const ball = arena.querySelector('.st-ball'), pet = arena.querySelector('.st-chaser'), s = pet.querySelector('.st-spr');
    const W = arena.clientWidth, H0 = arena.clientHeight, size = ball.offsetWidth, floor = H0 - size - 10;
    const b = { x: W / 2 - size / 2, y: H0 * 0.2, vx: 90, vy: 0, a: 0 };
    let px = W / 2 - pet.offsetWidth / 2, t = 0;
    ball.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); if (g.over) return;
      const r = ball.getBoundingClientRect(), side = (r.left + r.width / 2 - ev.clientX) / r.width;
      b.vy = -Math.min(620, H0 * 1.25); b.vx = side * 420 + (Math.random() - 0.5) * 120;
      setScore(g.score + 1); sfx('click');
      const fx = document.createElement('i'); fx.className = 'st-spark'; fx.style.left = (b.x + size / 2) + 'px'; fx.style.top = (b.y + size / 2) + 'px'; arena.appendChild(fx); setTimeout(() => fx.remove(), 500);
    });
    return (dt) => {
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt * 1.4;
      if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); } if (b.x > W - size) { b.x = W - size; b.vx = -Math.abs(b.vx); }
      if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy) * 0.5; }
      if (b.y > floor) { b.y = floor; b.vy = Math.abs(b.vy) > 120 ? -Math.abs(b.vy) * 0.55 : 0; b.vx *= 0.985; }
      ball.style.transform = 'translate(' + b.x + 'px,' + b.y + 'px)'; ball.firstChild.style.transform = 'rotate(' + b.a + 'deg)';
      const want = Math.max(0, Math.min(W - pet.offsetWidth, b.x + size / 2 - pet.offsetWidth / 2)), d = want - px, moving = Math.abs(d) > 6;
      px += Math.sign(d) * Math.min(Math.abs(d), 170 * dt); t += dt;
      pet.style.transform = 'translateX(' + px + 'px) scaleX(' + (d < -6 ? -1 : 1) + ')';
      if (!s.classList.contains('one')) s.style.backgroundPosition = (moving ? [50, 100][Math.floor(t / 0.18) % 2] : 0) + '% 0';
    };
  }
  // Aves: "Siga o canto". As flores cantam uma sequência; repita. Errou, ouve de novo.
  function canto(arena, g, petId, stage, setScore, later) {
    arena.innerHTML = '<div class="st-singer">' + sprite(petId, stage) + '<span class="st-note">♪</span></div><div class="st-pads wait">' + [1, 2, 3, 4].map((i) => '<button type="button" class="st-pad" data-pad="' + (i - 1) + '" aria-label="' + i + '">' + img(A('flor-' + i)) + '</button>').join('') + '</div>';
    const pads = arena.querySelector('.st-pads'), list = [...pads.children], singer = arena.querySelector('.st-singer'), s = singer.querySelector('.st-spr');
    const rnd = () => Math.floor(Math.random() * 4);
    let seq = [rnd(), rnd()], pos = 0, listening = true;
    const light = (i, ms) => { list[i].classList.add('on'); singer.classList.add('sing'); if (!s.classList.contains('one')) s.style.backgroundPosition = (i % 2 ? 50 : 100) + '% 0'; tone([523, 659, 784, 988][i]); later(() => { list[i].classList.remove('on'); singer.classList.remove('sing'); s.style.backgroundPosition = '0 0'; }, ms); };
    const sing = (delay) => {
      listening = true; pads.classList.add('wait'); pos = 0;
      seq.forEach((i, n) => later(() => light(i, 300), delay + n * 450));
      later(() => { listening = false; pads.classList.remove('wait'); }, delay + seq.length * 450);
    };
    list.forEach((b, i) => b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); if (g.over || listening) return;
      if (i !== seq[pos]) { pads.classList.add('miss'); later(() => pads.classList.remove('miss'), 350); tone(196); sing(700); return; }
      light(i, 200); pos++;
      if (pos >= seq.length) { setScore(g.score + 1); seq = seq.concat(rnd()); listening = true; later(() => sing(450), 150); }
    }));
    sing(500);
  }
  function tone(freq) {
    if (root.Sound && root.Sound.sfx === false) return;
    try {
      audio = audio || new (root.AudioContext || root.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
      o.type = 'triangle'; o.frequency.value = freq; v.gain.setValueAtTime(0.16, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(v); v.connect(audio.destination); o.start(t); o.stop(t + 0.36);
    } catch (e) {}
  }
  function endGame(g, score) {
    g.over = true; g.timers.forEach(clearTimeout);
    const box = document.createElement('div'); box.className = 'st-result';
    const stars = 1 + (score >= 0.5) + (score >= 1);
    box.innerHTML = '<div>' + '<p class="st-stars">' + [1, 2, 3].map((i) => '<i class="' + (i <= stars ? 'on' : '') + '">★</i>').join('') + '</p>' + sprite(g.pet, E.petView(g.pet).stage, 'big') + '<p class="st-gain" id="stGain"></p><button type="button" class="st-btn gold" id="stReplay">' + esc(T('playAgain')) + '</button> <button type="button" class="st-btn" id="stDone">' + esc(T('again')) + '</button></div>';
    body.querySelector('.st-game').appendChild(box);
    sfx('win');
    if (g.practice) box.querySelector('#stGain').textContent = T('noPrize');
    else { const r = run(() => E.finishPlay(g.pet, score), box.querySelector('.st-spr')); if (r && r.ok) box.querySelector('#stGain').innerHTML = '<span>+' + r.coins + ' ' + img(COIN()) + '</span><span>+' + r.xp + ' XP</span>'; }
    box.querySelector('#stReplay').onclick = () => { const id = g.pet; sfx('click'); stopGame(); startGame(id); };
    box.querySelector('#stDone').onclick = () => { sfx('click'); stopGame(); ui.screen = 'hub'; ui.pen = penOf(g.pet).id; ui.sector = spec(g.pet).sector; render(); };
  }
  function stopGame() { if (!game) return; cancelAnimationFrame(game.raf); game.timers.forEach(clearTimeout); game = null; }

  // ---------- álbum ----------
  function renderAlbum(v) {
    body.innerHTML = '<div class="st-album">' + v.album.map((a) => {
      const s = v.sectors.find((x) => x.id === a.sector);
      return '<section class="st-page"><h3>' + esc(nm(sect(a.sector))) + '</h3><div class="st-grid">' + a.species.map((x) =>
        '<figure class="' + (x.seen ? '' : 'unknown') + ' ' + x.rarity + '">' + sprite(x.id, x.owned ? s.pets.find((p) => p.id === x.id).stage : 'adulto') + '<figcaption>' + (x.seen ? esc(nm(spec(x.id))) : '???') + '</figcaption></figure>').join('') +
        '</div><div class="st-prize">' + img(A('ovo-aves-r')) + '<small>' + esc(T('albumPrize')) + '</small>' +
        (a.claimed ? '<em>✓ ' + esc(T('claimed')) + '</em>' : '<button type="button" class="st-btn gold" data-claim="' + a.sector + '"' + (a.complete ? '' : ' disabled') + '>' + esc(T('claim')) + '</button>') + '</div></section>';
    }).join('') +
      (v.stash.length ? '<section class="st-page"><h3>' + esc(T('saved')) + '</h3><div class="st-stash">' + v.stash.map(() => img(A('ovo-lenda'))).join('') + '</div><small>' + esc(T('savedHint')) + '</small></section>' : '') + '</div>';
    body.querySelectorAll('[data-claim]').forEach((b) => { b.onclick = () => { sfx('chest'); run(() => E.claimAlbum(b.dataset.claim)); toast(T('gotEgg')); render(); }; });
  }

  // ---------- primeira visita ----------
  function renderCoach(v) {
    el.querySelectorAll('.st-glow').forEach((n) => n.classList.remove('st-glow'));
    const f = v.ftue;
    if (!f || f >= 8 || ui.sheet === 'born') { coachEl.hidden = true; return; }
    let key = 'ft' + f, glow = null, next = false;
    const pet = E.ftuePet(), home = pet ? penOf(pet).id : 'cats';
    const entry = '[data-pen="' + home + '"]';
    const entryText = home === 'monkeys' ? 'ft2bMonkey' : home === 'birds' ? 'ft2bBird' : 'ft2b';
    // caminho até o bicho: fecha janelas, volta ao mapa, abre o criadouro, abre a ficha
    const toPet = (inSheet) => {
      if (ui.sheet === 'pet' && ui.pet === pet) return inSheet;
      if (ui.sheet) return '#stClose';
      if (ui.screen !== 'hub') return '#stBack';
      if (ui.pen !== home) { key = entryText; return entry; }
      return '[data-open="' + pet + '"]';
    };
    if (f <= 2) {
      if (ui.sheet) glow = '#stClose'; else if (ui.screen !== 'hub') glow = '#stBack';
      else glow = f === 1 ? '.st-egg.shine' : '#stHatch';
    } else if (f === 3) glow = toPet('[data-food="milho"]');
    else if (f === 4) glow = toPet('#stPlay');
    else if (f === 5) glow = ui.sheet ? '#stClose' : ui.screen !== 'hub' ? '#stBack' : ui.pen === home ? '[data-gift="' + pet + '"]' : entry;
    else if (f === 6) glow = ui.sheet ? '#stClose' : ui.screen === 'hub' ? '#stAlbum' : '#stBack';
    else { next = true; if (ui.screen !== 'album') key = 'ft7'; }
    coachEl.hidden = false;
    // o balão nunca cobre o que ele manda tocar: no mapa fica no alto (os botões ficam embaixo)
    coachEl.className = 'st-coach' + (ui.screen === 'hub' || ui.sheet ? ' top' : ' mid');
    coachEl.innerHTML = img('assets/templo/mascote-onca.webp', 'st-guide') + '<p>' + esc(T(key)) + '</p>' + '<button type="button" class="st-link" id="stSkip">' + esc(T(next ? 'again' : 'skip')) + '</button>';
    coachEl.querySelector('#stSkip').onclick = () => { sfx('click'); E.setFtue(8); render(); };
    const target = glow && el.querySelector(glow);
    if (target) target.classList.add('st-glow');
  }

  root.LRSantuario = {
    init, open, handleBack,
    isOpen: () => ui.open && !!el && el.isConnected,
    refresh: () => { if (ui.open) render(); },
    title: () => (D ? T('title') : ''),
    hasAttention: () => (E ? E.hasAttention() : false),
    bossWin: (kind) => (E ? E.bossWin(kind) : null),
    _engine: () => E,
  };
})(typeof window !== 'undefined' ? window : globalThis);

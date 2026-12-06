// Tela do Santuário das Relíquias: mapa dos criadouros, tela de cada criadouro (cuidados do bicho), minijogos, álbum e primeira visita.
// Abre pelo Templo (temple-ui.js), que chama LRSantuario.init(hooks, colheita, navegação).
(function (root) {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let H = null, G = null, NAV = null, D = null, E = null;
  let ui = { open: false, screen: 'hub', pen: null, sector: null, sheet: null, pet: null, tray: null, bath: null, motion: null, shownCoins: 0, shownGems: 0, sig: '' };
  let card = null, el = null, body = null, sheetBack = null, sheetEl = null, coachEl = null, toastEl = null;
  let tickIv = 0, walkIv = 0, toastT = 0, game = null, drag = null, src = null, audio = null;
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
    if (e.type === 'feed' || e.type === 'play' || e.type === 'bath') {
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
    ui = { open: true, screen: 'hub', pen: null, sector: null, sheet: null, pet: null, tray: null, bath: null, motion: null, shownCoins: E.coins(), shownGems: E.diamonds(), sig: '' };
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
    if (ui.screen !== 'hub') { ui.screen = 'hub'; ui.pen = null; ui.pet = null; ui.tray = null; ui.bath = null; render(); return true; }
    teardown(); NAV.back();
    return true;
  }
  function closeSheet() { ui.sheet = null; if (sheetBack) { sheetBack.hidden = true; sheetEl.innerHTML = ''; } }

  function sigOf(v) {
    return JSON.stringify([ui.screen, ui.pen, ui.pet, ui.tray, ui.sheet, v.ftue, v.eggs.length, v.nest && [v.nest.uid, v.nest.msLeft <= 0], v.kingdom,
      v.sectors.map((s) => s.pets.map((p) => [p.id, p.level, p.feedLeft, !p.playWaitMs, p.gift > 0, p.mood, p.care])), v.food]);
  }
  function tick() {
    if (!ui.open || !el) return;
    if (!el.isConnected) { teardown(); return; } // outra janela do jogo tomou o lugar
    if (drag || game || ui.bath) return;
    const v = E.view();
    if (sigOf(v) !== ui.sig) { render(); return; }
    const pv = ui.screen === 'habitat' && ui.pet ? E.petView(ui.pet) : null; // as barras caem aos poucos, sem refazer a tela
    if (pv) NEEDS.forEach((n) => { const row = el.querySelector('[data-need="' + n[0] + '"]'); if (row) { row.querySelector('i').style.width = pv.needs[n[0]] + '%'; row.classList.toggle('low', pv.needs[n[0]] < D.needs.low); } });
    el.querySelectorAll('[data-end]').forEach((n) => { const t = dur(+n.dataset.end - E.now()); n.textContent = n.dataset.fmt ? T(n.dataset.fmt, { t }) : t; });
    const g = el.querySelector('#stGiftN'); if (g) g.textContent = fmtNum(v.gifts);
  }

  function render() {
    if (!ui.open || !el || game) return;
    const v = E.view();
    stopWalk();
    if (ui.screen === 'album') renderAlbum(v); else if (ui.screen === 'habitat') renderHabitat(v); else renderHub(v);
    const title = el.querySelector('#stTitle');
    title.textContent = ui.screen === 'album' ? T('album') : ui.screen === 'habitat' && pen(ui.pen) ? penName(pen(ui.pen)) : T('title');
    el.querySelector('.st-plate').classList.toggle('long', title.textContent.length > 8);
    el.querySelector('#stBg').style.backgroundImage = "url('" + (ui.screen === 'album' ? bgUrl(D.art + 'mundo-jogavel') : 'assets/templo/fazenda/fazenda-fundo.jpg') + "')";
    el.dataset.screen = ui.screen;
    const nextScene = ui.screen + ':' + ui.pen;
    const part = ui.screen === 'hub' ? body.querySelector('.st-yard') : body.firstElementChild;
    if (sceneKey && sceneKey !== nextScene && part && !reduce() && !lite()) part.animate([{ opacity: .3, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' });
    sceneKey = nextScene;
    if (ui.sheet === 'shop') renderShop(v);
    renderCoach(v);
    ui.sig = sigOf(E.view());
  }

  // ---------- mapa dos criadouros ----------
  // Piso isométrico único (360×312): só os criadouros aparecem; os bichos ficam dentro de cada um.
  const PENS = [
    { id: 'cats', sector: 'felinos', col: 0, row: 0, gate: [1.9, 3.35], ground: ['#789447', '#82954b', '#728b42'], homes: { onca: 1, jaguatirica: 1, pantera: 1, espirito: 1 } },
    { id: 'birds', sector: 'aves', col: 4, row: 0, gate: [5.65, 3.35], ground: ['#42766a', '#4d8174', '#548575'], homes: { arara: 1, tucano: 1, beijaflor: 1, quetzal: 1 } },
    { id: 'monkeys', sector: 'aves', col: 0, row: 4, gate: [1.65, 7.4], ground: ['#967744', '#8c6b3d', '#997b48'], homes: { macaco: 1 } },
    { id: 'nursery', sector: null, col: 4, row: 4, gate: [5.65, 7.4], ground: ['#787747', '#85804a', '#7b7143'], homes: {} },
  ];
  const PROPS = [
    ['templo/fazenda/obj-toten', 7.15, -.15, 9], ['templo/fazenda/obj-toten', -.15, 7.15, 9],
    ['santuario/flor-1', .16, 6.74, 7], ['santuario/flor-2', 6.76, 4.37, 7], ['santuario/flor-1', 4.36, 6.68, 7],
  ];
  const pen = (id) => PENS.find((p) => p.id === id);
  const penOf = (petId) => PENS.find((p) => petId in p.homes);
  const penName = (p) => p.id === 'cats' ? nm(sect('felinos')) : T(p.id === 'birds' ? 'birdsHabitat' : p.id === 'monkeys' ? 'monkeyHabitat' : 'nursery');
  const project = (col, row, z) => [180 + (col - row) * 23.5, 70 + (col + row) * 12.4 - (z || 0)];
  const at = (col, row) => { const q = project(col, row); return 'left:' + (q[0] / 3.6).toFixed(2) + '%;top:' + (q[1] / 3.12).toFixed(2) + '%'; };
  const allPets = (v) => v.sectors.flatMap((s) => s.pets);
  // quem já tem bicho (ex.: Macaquinho da tela antiga) entra mesmo com o setor ainda fechado
  const openPen = (v, p) => !p.sector || v.sectors.find((s) => s.id === p.sector).open || allPets(v).some((x) => x.id in p.homes);
  const petsOf = (v, p) => p.id === 'nursery' ? allPets(v).filter((x) => x.stage === 'filhote') : Object.keys(p.homes).map((id) => allPets(v).find((x) => x.id === id)).filter(Boolean);

  function drawTerrain(canvas) {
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
      const u = p.col, v = p.row, cap = '#939463';
      for (let i = 0; i < 3; i++) {
        wall([u + i, v], [u + i + 1, v], cap); wall([u, v + i], [u, v + i + 1], cap); wall([u + 3, v + i], [u + 3, v + i + 1], cap);
        if (i !== 1) wall([u + i, v + 3], [u + i + 1, v + 3], cap);
      }
      [[u, v], [u + 3, v], [u, v + 3], [u + 3, v + 3], [u + 1, v + 3], [u + 2, v + 3]].forEach((q) => shape(square(q[0] - .09, q[1] - .09, .18, 12), '#baa36a', '#344637', .9));
    });
  }

  const nestHtml = (n, style) => '<div class="st-nest' + (n ? ' full' : '') + (n && n.msLeft <= 0 ? ' ready' : '') + '" id="stNest" data-drop="nest"' + (style ? ' style="' + style + '"' : '') + '>' +
    img(A('revisao-ninho'), 'st-nest-img') + (n ? img(eggArt(n), 'st-nest-egg') : '') + '</div>';
  const nestInfoHtml = (n) => !n ? '' : '<div class="st-nest-info">' + (n.msLeft <= 0 ? '<button type="button" class="st-btn gold" id="stHatch">' + esc(T('hatch')) + '</button>' : '<small class="st-time">' + timer(n.msLeft) + '</small>') + '</div>';
  const eggsHtml = (v) => '<div class="st-basket"><span class="st-lbl">' + esc(T('eggs')) + '</span><div class="st-egg-list">' + v.eggs.map((e) => '<button type="button" class="st-egg' + (e.ftue ? ' shine' : '') + (E.sectorOpen(e.sector) ? '' : ' locked') + '" data-drag="egg" data-egg="' + e.uid + '" aria-label="' + esc(T(e.rarity === 'r' ? 'rare' : 'common') + ' · ' + nm(sect(e.sector))) + '">' + img(eggArt(e)) + '</button>').join('') +
    '<button type="button" class="st-egg add" id="stShop" aria-label="' + esc(T('shop')) + '">+</button></div></div>';
  const dockHtml = (v) => '<nav class="st-dock">' +
    '<button type="button" class="st-tool" id="stAlbum">' + img(A('album')) + '<span>' + esc(T('album')) + '</span></button>' +
    '<button type="button" class="st-tool" id="stGifts"' + (v.gifts ? '' : ' data-off="1"') + '>' + img(A('presente')) + '<span>' + esc(T('gifts')) + ' <em id="stGiftN">' + fmtNum(v.gifts) + '</em></span></button>' +
  '</nav>';
  // ovos: arrastar até o ninho, abrir a loja, chocar
  function wireEggs(v) {
    const hb = body.querySelector('#stHatch'); if (hb) hb.onclick = doHatch;
    body.querySelectorAll('[data-egg]').forEach((b) => draggable(b, '#stNest', () => { sfx('click'); run(() => E.toNest(b.dataset.egg)); render(); }));
    const shop = body.querySelector('#stShop'); if (shop) shop.onclick = () => { sfx('click'); ui.sheet = 'shop'; ui.sector = ui.sector || 'felinos'; render(); };
  }
  function wireDock(v) {
    body.querySelector('#stAlbum').onclick = () => { sfx('click'); if (v.ftue === 6) E.setFtue(7); ui.screen = 'album'; ui.tray = null; render(); };
    body.querySelector('#stGifts').onclick = (ev) => collectAll(ev.currentTarget);
  }

  // ---------- tela principal: só os criadouros ----------
  function renderHub(v) {
    const pets = allPets(v);
    const gates = PENS.map((p) => {
      const open = openPen(v, p), here = pets.filter((x) => x.id in p.homes);
      const gift = here.some((x) => x.gift > 0 || (v.ftue === 5 && x.id === E.ftuePet()));
      const care = p.id === 'nursery' ? !!(v.nest && v.nest.msLeft <= 0) : here.some((x) => x.care);
      const legacy = p.sector ? ' data-sector="' + p.sector + '" data-part="' + p.id + '"' : '';
      return '<button type="button" class="st-gate' + (open ? '' : ' locked') + '" data-pen="' + p.id + '"' + legacy + ' style="' + at(p.gate[0], p.gate[1]) + '"><span>' +
        (open ? '' : img('assets/ui-lr/cadeado.webp')) + esc(penName(p)) + '</span>' +
        (gift ? img(A('presente'), 'st-badge') : care ? '<i class="st-care" role="img" aria-label="' + esc(T('careNeeded')) + '">!</i>' : '') + '</button>';
    }).join('');
    const props = PROPS.map((p) => '<img class="st-prop" src="assets/' + p[0] + '.webp" alt="" draggable="false" style="width:' + p[3] + '%;' + at(p[1], p[2]) + '">').join('');
    const n = v.nest;
    body.innerHTML =
      '<div class="st-yard"><div class="st-view"><div class="st-map">' +
        '<canvas class="st-terrain" width="1080" height="936" aria-hidden="true"></canvas>' + props + nestHtml(n, at(5.45, 5.45)) + gates + nestInfoHtml(n) +
      '</div></div></div>' +
      '<p class="st-tip st-hubtip">' + esc(T('penHint')) + '</p>' + eggsHtml(v) + dockHtml(v);
    drawTerrain(body.querySelector('.st-terrain'));
    const choose = (id) => {
      const p = pen(id); sfx('click');
      if (!openPen(v, p)) { toast(T('needKingdom', { n: v.sectors.find((s) => s.id === p.sector).reqKingdom })); return; }
      enter(id);
    };
    body.querySelectorAll('[data-pen]').forEach((b) => { b.onclick = () => choose(b.dataset.pen); });
    // tocar no chão do criadouro também abre
    body.querySelector('.st-map').addEventListener('click', (ev) => {
      if (ev.target.closest('button, .st-nest')) return;
      const r = ev.currentTarget.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width * 360 - 180) / 23.5, y = ((ev.clientY - r.top) / r.height * 312 - 70) / 12.4;
      const col = (x + y) / 2, row = (y - x) / 2;
      const p = PENS.find((q) => col >= q.col && col <= q.col + 3 && row >= q.row && row <= q.row + 3);
      if (p) choose(p.id);
    });
    wireEggs(v); wireDock(v);
  }
  function enter(id, petId) {
    const p = pen(id);
    ui.screen = 'habitat'; ui.pen = id; ui.pet = petId || null; ui.tray = null; ui.bath = null; if (p.sector) ui.sector = p.sector;
    render();
  }

  // ---------- tela de um criadouro ----------
  const bubbleIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="14" r="6" fill="#bff3ff" stroke="#fff" stroke-width="1.5"/><circle cx="17" cy="8" r="4" fill="#d9fbff" stroke="#fff" stroke-width="1.5"/><circle cx="7" cy="12" r="1.6" fill="#fff"/><circle cx="16" cy="6.6" r="1.1" fill="#fff"/></svg>';
  const playIcon = (sp) => sp.id === 'macaco' ? food('banana').art : sp.sector === 'aves' ? A('flor-1') : A('novelo');
  const NEEDS = [['h', 'needHunger'], ['c', 'needClean'], ['f', 'needFun']];
  const needIcon = (k, sp) => k === 'h' ? img(food(sp.fav[0]).art) : k === 'c' ? bubbleIcon : img(sp.id === 'macaco' ? A('novelo') : playIcon(sp));
  function needsHtml(pv, sp) {
    return '<div class="st-needs">' + NEEDS.map((n) => '<div class="st-need' + (pv.needs[n[0]] < D.needs.low ? ' low' : '') + '" data-need="' + n[0] + '"><span class="st-ni">' + needIcon(n[0], sp) + '</span>' +
      '<span class="st-nl">' + esc(T(n[1])) + '</span><span class="st-nb"><i style="width:' + pv.needs[n[0]] + '%"></i></span></div>').join('') + '</div>';
  }
  function trayHtml(pv, sp, v) {
    const foods = G.data.foods.slice().sort((a, b) => (v.food[b.id] > 0) - (v.food[a.id] > 0) || E.foodXp(sp, b.id) - E.foodXp(sp, a.id));
    const none = !foods.some((f) => v.food[f.id] > 0);
    return '<div class="st-tray"><p class="st-hint">' + (pv.feedLeft ? esc(none ? T('noFood') : T('feedHint')) : timer(pv.feedWaitMs, 'full')) + '</p>' +
      '<div class="st-foods">' + foods.map((f) => {
        const q = v.food[f.id] || 0, xp = E.foodXp(sp, f.id);
        return '<button type="button" class="st-food' + (xp === D.feed.fav ? ' fav' : '') + '" data-food="' + f.id + '"' + (q && pv.feedLeft ? '' : ' disabled') + ' aria-label="' + esc(G.nm(f)) + '">' + img(f.art) + '<b>' + q + '</b><em>+' + xp + '</em></button>';
      }).join('') + '</div>' + (none ? '<button type="button" class="st-btn" id="stHarvest">' + esc(T('goHarvest')) + '</button>' : '') + '</div>';
  }

  function renderHabitat(v) {
    const p = pen(ui.pen);
    if (!p || !openPen(v, p)) { ui.screen = 'hub'; ui.pen = null; renderHub(v); return; }
    if (p.id === 'nursery') { renderNursery(v); return; }
    const mine = petsOf(v, p);
    if (!mine.some((x) => x.id === ui.pet)) ui.pet = (mine.find((x) => x.id === E.ftuePet()) || mine[0] || {}).id || null;
    const pv = mine.find((x) => x.id === ui.pet) || null, seen = v.album.find((a) => a.sector === p.sector).species;
    const chips = Object.keys(p.homes).map((id) => {
      const x = mine.find((m) => m.id === id), sp = spec(id);
      if (x) {
        const gift = x.gift > 0 || (v.ftue === 5 && id === E.ftuePet());
        return '<button type="button" class="st-pick' + (id === ui.pet ? ' on' : '') + '" data-pick="' + id + '" aria-pressed="' + (id === ui.pet) + '">' + sprite(id, x.stage) + '<b>' + esc(nm(sp)) + '</b>' +
          (gift ? img(A('presente'), 'st-pk-badge') : x.care ? '<i class="st-care" aria-hidden="true">!</i>' : '') + '</button>';
      }
      const known = seen.find((a) => a.id === id).seen;
      return sp.rarity === 'l' ? '<div class="st-pick locked">' + sprite(id, 'adulto', 'ghost') + '<b>' + esc(known ? nm(sp) : '???') + '</b></div>'
        : '<button type="button" class="st-pick locked" data-raise="' + p.sector + '">' + sprite(id, 'adulto', 'ghost') + '<b>' + esc(T('raise')) + '</b></button>';
    }).join('');
    let main;
    if (!pv) {
      main = '<div class="st-stage empty" style="background-image:url(\'' + bgUrl(p.id === 'monkeys' ? D.art + 'cena-macacos' : sect(p.sector).bg) + '\')"><p class="st-tip">' + esc(T('emptyHabitat')) + '</p>' +
        '<button type="button" class="st-btn gold" data-raise="' + p.sector + '">' + esc(T('raise')) + '</button></div>';
    } else {
      const sp = spec(pv.id), can = E.canPlay(pv.id), gift = pv.gift > 0 || (v.ftue === 5 && pv.id === E.ftuePet());
      const focus = ({onca:39,jaguatirica:68,pantera:24,espirito:76,macaco:51,arara:25,tucano:73,beijaflor:11,quetzal:89})[pv.id] || 50;
      const low = NEEDS.map((n) => [n[0], pv.needs[n[0]]]).sort((a, b) => a[1] - b[1])[0];
      main =
        '<section class="st-stage ' + pv.mood + (pv.stage === 'adulto' ? ' grown' : '') + '" id="stStage" style="background-image:url(\'' + bgUrl(pv.id === 'macaco' ? D.art + 'cena-macacos' : sect(pv.sector).bg) + '\');background-position:' + focus + '% 68%">' +
          '<div class="st-pet-head"><h3>' + esc(nm(sp)) + ' <i class="st-chip ' + pv.rarity + '">' + esc(T(pv.stage === 'adulto' ? 'adult' : 'baby')) + '</i></h3>' +
            '<div class="st-xp"><i style="width:' + pv.pct + '%"></i><span>' + esc(pv.nextXp == null ? T('maxLevel') : T('level', { n: pv.level }) + ' · ' + pv.xp + ' / ' + pv.nextXp + ' XP') + '</span></div></div>' +
          '<div class="st-pet-wrap" id="stPetWrap">' + (pv.mood === 'sad' ? '<span class="st-bubble" data-need-icon="' + low[0] + '">' + needIcon(low[0], sp) + '</span>' : '') + sprite(pv.id, pv.stage, 'big') + '</div>' +
          (gift ? '<button type="button" class="st-stage-gift" data-gift="' + pv.id + '" aria-label="' + esc(T('gifts')) + '">' + img(A('presente')) + '<b>' + fmtNum(Math.max(pv.gift, 0)) + '</b></button>' : '') +
          '<div class="st-scrub" id="stScrub" hidden><span>' + esc(T('bathHint')) + '</span><i><b></b></i></div>' +
        '</section>' + needsHtml(pv, sp) + (ui.tray === 'feed' ? trayHtml(pv, sp, v) : '') +
        '<nav class="st-acts">' +
          '<button type="button" class="st-act' + (ui.tray === 'feed' ? ' on' : '') + '" id="stFeed" aria-pressed="' + (ui.tray === 'feed') + '">' + img(food(sp.fav[0]).art) + '<span>' + esc(T('actFeed')) + '</span></button>' +
          '<button type="button" class="st-act gold" id="stPlay">' + img(playIcon(sp)) + '<span>' + esc(T(can ? 'play' : 'freePlay')) + '</span></button>' +
          '<button type="button" class="st-act' + (ui.bath ? ' on' : '') + '" id="stBath" aria-pressed="' + !!ui.bath + '">' + bubbleIcon + '<span>' + esc(T('actBath')) + '</span></button>' +
        '</nav>' +
        '<div class="st-sub">' + (can ? '' : '<small>' + esc(T('noPrize')) + ' · ' + timer(pv.playWaitMs, 'playIn') + '</small>') +
          (pv.stage === 'adulto' && v.ftue >= 8 ? '<button type="button" class="st-link st-release" id="stRelease">' + esc(T('release')) + '</button>' : '') + '</div>';
    }
    body.innerHTML = '<div class="st-hab"><div class="st-picker" role="group">' + chips + '</div>' + main + '</div>';
    wireHabitat(v, p, pv);
  }

  function renderNursery(v) {
    const babies = petsOf(v, pen('nursery')), n = v.nest;
    body.innerHTML = '<div class="st-hab nursery">' +
      '<section class="st-nestcard"><div class="st-nest-box">' + nestHtml(n) + nestInfoHtml(n) + '</div><p class="st-tip">' + esc(T(n ? (n.msLeft <= 0 ? 'nestReady' : 'nestWait') : 'nestEmpty')) + '</p></section>' +
      eggsHtml(v) +
      '<h4 class="st-sec">' + esc(T('growing')) + '</h4><div class="st-picker wrap">' + (babies.length ? babies.map((x) => '<button type="button" class="st-pick" data-goto="' + x.id + '">' + sprite(x.id, x.stage) + '<b>' + esc(nm(spec(x.id))) + '</b>' + (x.care ? '<i class="st-care" aria-hidden="true">!</i>' : '') + '</button>').join('') : '<p class="st-tip">' + esc(T('emptyNursery')) + '</p>') + '</div></div>';
    body.querySelectorAll('[data-goto]').forEach((b) => { b.onclick = () => { sfx('click'); enter(penOf(b.dataset.goto).id, b.dataset.goto); }; });
    wireEggs(v);
  }

  function wireHabitat(v, p, pv) {
    body.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { sfx('click'); ui.pet = b.dataset.pick; ui.bath = null; render(); }; });
    body.querySelectorAll('[data-raise]').forEach((b) => { b.onclick = () => { sfx('click'); ui.sector = b.dataset.raise; ui.sheet = 'shop'; render(); }; });
    if (!pv) return;
    const sp = spec(pv.id), stage = body.querySelector('#stStage');
    body.querySelectorAll('[data-gift]').forEach((b) => { b.onclick = () => { run(() => E.collectGift(b.dataset.gift), b); render(); }; });
    body.querySelector('#stFeed').onclick = () => { sfx('click'); ui.tray = ui.tray === 'feed' ? null : 'feed'; ui.bath = null; render(); };
    body.querySelector('#stPlay').onclick = () => { sfx('click'); startGame(pv.id); };
    body.querySelector('#stBath').onclick = () => { sfx('click'); ui.tray = null; ui.bath = ui.bath ? null : { p: 0 }; render(); };
    const hv = body.querySelector('#stHarvest'); if (hv) hv.onclick = () => { sfx('click'); teardown(); NAV.harvest(); };
    body.querySelectorAll('[data-food]').forEach((b) => draggable(b, '#stStage', () => {
      const f = b.dataset.food, from = b.getBoundingClientRect(), r = run(() => E.feed(pv.id, f));
      render();
      if (r && r.ok) { sfx('click'); chew(food(f), r.xp, from); }
    }));
    const rel = body.querySelector('#stRelease'); if (rel) rel.onclick = () => askRelease(pv, sp);
    stage.addEventListener('click', (ev) => { if (ui.bath || ev.target.closest('button')) return; petPet(stage); });
    if (ui.bath) startScrub(stage, pv);
    startStageMotion(pv);
  }

  // carinho: tocar no bicho faz ele saltar e soltar corações (não altera nada do jogo)
  function petPet(stage) {
    const wrap = stage.querySelector('#stPetWrap'); if (!wrap || reduce()) return;
    sfx('click');
    wrap.classList.remove('hop'); void wrap.offsetWidth; wrap.classList.add('hop');
    burst(stage, 'heart', 3, wrap);
  }
  // partículas simples dentro do espaço do bicho
  function burst(stage, kind, n, anchor) {
    if (lite() && n > 2) n = 2;
    const sr = stage.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const b = document.createElement('i'); b.className = 'st-fx ' + kind;
      b.style.left = (ar.left - sr.left + ar.width * (.25 + Math.random() * .5)) + 'px'; b.style.top = (ar.top - sr.top + ar.height * (.2 + Math.random() * .35)) + 'px';
      b.style.setProperty('--dx', ((Math.random() - .5) * 60).toFixed(0) + 'px'); b.style.animationDelay = (i * 90) + 'ms';
      stage.appendChild(b); setTimeout(() => b.remove(), 1500 + i * 90);
    }
  }

  // banho: esfregar o bichinho com o dedo enche a barra; ao completar, enxágue e limpeza
  function startScrub(stage, pv) {
    const box = stage.querySelector('#stScrub'), bar = box.querySelector('b'); box.hidden = false; stage.classList.add('bathing');
    let lx = null, ly = null, since = 0, done = false;
    const add = (d) => {
      if (done) return;
      ui.bath.p = Math.min(1, ui.bath.p + d); bar.style.width = (ui.bath.p * 100) + '%';
      if (ui.bath.p >= 1) { done = true; finishBath(stage, pv); }
    };
    bar.style.width = (ui.bath.p * 100) + '%';
    const foam = (x, y) => {
      const b = document.createElement('i'); b.className = 'st-fx foam'; const r = stage.getBoundingClientRect();
      b.style.left = (x - r.left) + 'px'; b.style.top = (y - r.top) + 'px'; b.style.setProperty('--s', (10 + Math.random() * 16).toFixed(0) + 'px');
      stage.appendChild(b); setTimeout(() => b.remove(), 1100);
    };
    stage.addEventListener('pointerdown', (ev) => { lx = ev.clientX; ly = ev.clientY; add(.05); foam(ev.clientX, ev.clientY); });
    stage.addEventListener('pointermove', (ev) => {
      if (lx == null || ev.buttons === 0 && ev.pointerType === 'mouse') return;
      const d = Math.hypot(ev.clientX - lx, ev.clientY - ly); lx = ev.clientX; ly = ev.clientY;
      since += d; add(d / (stage.clientWidth * 5));
      if (since > 16) { since = 0; foam(ev.clientX, ev.clientY); const w = stage.querySelector('#stPetWrap'); if (w) w.classList.add('shake'); }
    });
    const end = () => { lx = null; ly = null; const w = stage.querySelector('#stPetWrap'); if (w) w.classList.remove('shake'); };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  }
  function finishBath(stage, pv) {
    ui.bath = null;
    const r = run(() => E.bath(pv.id));
    render();
    const st = body.querySelector('#stStage'), wrap = st && st.querySelector('#stPetWrap');
    if (!st || !wrap) return;
    sfx('win'); st.classList.add('rinse'); setTimeout(() => st.classList.remove('rinse'), 1400);
    burst(st, 'drop', 8, wrap); burst(st, 'spark', 4, wrap);
    toast(T('bathDone'));
    if (r && r.ok && r.xp) xpFx(st, '+' + r.xp + ' XP', null);
  }

  let limparPassadas = () => {};
  // o bicho passeia devagar pelo chão do próprio espaço, só na horizontal
  function startStageMotion(pv) {
    const stage = body.querySelector('#stStage'), wrap = stage && stage.querySelector('#stPetWrap'); if (!wrap) return;
    const spr = wrap.querySelector('.st-spr'), draw = !lite() && root.SantuarioPassada ? root.SantuarioPassada.montar(spr, arteBicho(pv.id, pv.stage), pv.stage, pv.id) : null;
    limparPassadas = () => { if (draw && draw.dispose) draw.dispose(); };
    const bird = spec(pv.id).sector === 'aves' && pv.id !== 'macaco';
    const w = ui.motion && ui.motion.id === pv.id ? ui.motion : (ui.motion = { id: pv.id, x: .5, tx: .5, wait: .8, dir: 1, t: 0 });
    let last = performance.now();
    const step = () => {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
      const still = reduce() || !!ui.bath || !!ui.sheet; let moving = false;
      if (!still) {
        if (w.wait > 0) { w.wait -= dt; w.t = 0; } else {
          const d = w.tx - w.x, s = .075 * dt;
          if (Math.abs(d) <= s) { w.x = w.tx; w.wait = 1.6 + Math.random() * 3; w.tx = .3 + Math.random() * .4; }
          else { w.x += Math.sign(d) * s; w.dir = d > 0 ? 1 : -1; w.t += dt; moving = true; }
        }
      }
      wrap.style.left = (w.x * 100).toFixed(2) + '%';
      const side = root.SantuarioPassada && root.SantuarioPassada.sentido ? root.SantuarioPassada.sentido(pv.id, w.dir) : w.dir;
      spr.style.transform = 'scaleX(' + side + ')';
      wrap.classList.toggle('fly', bird && moving);
      const active = draw ? draw(moving ? .075 * dt * stage.clientWidth : 0, dt, moving) : false;
      if (!active && !spr.classList.contains('one')) spr.style.backgroundPosition = (moving ? (bird ? [0, 50, 100, 50] : [0, 50, 0, 100])[Math.floor(w.t / .18) % 4] : 0) + '% 0';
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
      sheetEl.querySelector('#stOk').onclick = () => { sfx('click'); closeSheet(); enter(penOf(r.pet).id, r.pet); };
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

  // ---------- reações do bicho ----------
  function xpFx(box, text, art) {
    const n = document.createElement('div'); n.className = 'st-xpfx'; n.innerHTML = (art ? img(art) : '') + esc(text); box.appendChild(n);
    setTimeout(() => n.remove(), 1100);
  }
  // comer: a comida voa até o bicho, ele mastiga e solta corações
  function chew(f, xp, from) {
    const st = body && body.querySelector('#stStage'), wrap = st && st.querySelector('#stPetWrap'); if (!st || !wrap) return;
    st.classList.add('chew'); setTimeout(() => st.classList.remove('chew'), 1100);
    xpFx(st, '+' + xp + ' XP', f.art); burst(st, 'heart', 2, wrap);
    if (from && !reduce()) {
      const g = document.createElement('img'); g.src = f.art; g.className = 'st-ghost'; g.alt = ''; document.body.appendChild(g);
      const to = wrap.getBoundingClientRect(), x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, x1 = to.left + to.width / 2, y1 = to.top + to.height * .35;
      const an = g.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(1)', opacity: 1 }, { transform: 'translate(' + (x0 + x1) / 2 + 'px,' + (Math.min(y0, y1) - 40) + 'px) scale(1.2)', opacity: 1, offset: .5 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.5)', opacity: 0 }], { duration: 520, easing: 'ease-in' });
      an.onfinish = () => g.remove();
    }
  }

  // ---------- despedida ----------
  function askRelease(p, sp) {
    const preview = E.releasePreview(p.id); if (!preview.ok) return;
    const dialog = document.createElement('div'); dialog.className = 'st-release-overlay';
    dialog.innerHTML = '<section class="st-release-dialog" role="alertdialog" aria-modal="true" aria-labelledby="stReleaseTitle">' +
      '<h3 id="stReleaseTitle">' + esc(T('releaseTitle', { pet: nm(sp) })) + '</h3>' +
      '<p>' + esc(T('releaseExplain')) + '</p>' + (preview.maximum ? '<p class="st-max">' + esc(T('releaseMax')) + '</p>' : '') + '<strong>' + esc(T('releaseReward', { n: fmtNum(preview.total) })) + '</strong>' +
      (preview.pending ? '<p>' + esc(T('releasePending', { n: fmtNum(preview.pending) })) + '</p>' : '') +
      '<div class="st-release-actions"><button type="button" class="st-btn" data-cancel-release>' + esc(T('cancel')) + '</button>' +
      '<button type="button" class="st-btn gold" data-confirm-release>' + esc(T('release')) + '</button></div></section>';
    el.appendChild(dialog);
    dialog.querySelector('[data-cancel-release]').onclick = () => { dialog.remove(); };
    dialog.querySelector('[data-confirm-release]').onclick = (ev) => {
      ev.currentTarget.disabled = true;
      const result = run(() => E.releasePet(p.id), ev.currentTarget);
      if (result && result.ok) { if (H.pushNow) H.pushNow(); dialog.remove(); ui.pet = null; ui.tray = null; render(); toast(T('releaseDone', { pet: nm(sp) })); }
      else { ev.currentTarget.disabled = false; }
    };
    dialog.querySelector('[data-cancel-release]').focus();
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
    closeSheet(); stopWalk(); ui.bath = null; ui.tray = null; coachEl.hidden = true;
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
    if (g.practice) { run(() => E.playFun(g.pet)); box.querySelector('#stGain').textContent = T('noPrize'); }
    else { const r = run(() => E.finishPlay(g.pet, score), box.querySelector('.st-spr')); if (r && r.ok) box.querySelector('#stGain').innerHTML = '<span>+' + r.coins + ' ' + img(COIN()) + '</span><span>+' + r.xp + ' XP</span>'; }
    box.querySelector('#stReplay').onclick = () => { const id = g.pet; sfx('click'); stopGame(); startGame(id); };
    box.querySelector('#stDone').onclick = () => { sfx('click'); stopGame(); enter(penOf(g.pet).id, g.pet); };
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
    // caminho até o bicho: fecha janelas, volta ao mapa, abre o criadouro, escolhe o bicho
    const toPet = (inHab) => {
      if (ui.sheet) return '#stClose';
      if (ui.screen === 'album') return '#stBack';
      if (ui.screen === 'hub') { key = entryText; return entry; }
      if (ui.pen !== home) return '#stBack';
      if (ui.pet !== pet) return '[data-pick="' + pet + '"]';
      return inHab;
    };
    if (f <= 2) {
      if (ui.sheet) glow = '#stClose'; else if (ui.screen !== 'hub') glow = '#stBack';
      else glow = f === 1 ? '.st-egg.shine' : '#stHatch';
    } else if (f === 3) { glow = toPet(ui.tray === 'feed' ? '[data-food="milho"]' : '#stFeed'); if (glow === '#stFeed') key = 'ft3b'; }
    else if (f === 4) glow = toPet('#stPlay');
    else if (f === 5) glow = toPet('[data-gift="' + pet + '"]');
    else if (f === 6) glow = ui.sheet ? '#stClose' : ui.screen === 'hub' ? '#stAlbum' : '#stBack';
    else { next = true; if (ui.screen !== 'album') key = 'ft7'; }
    coachEl.hidden = false;
    // o balão nunca cobre o que ele manda tocar: no mapa fica no alto (os botões ficam embaixo)
    coachEl.className = 'st-coach' + (ui.screen === 'habitat' && !ui.sheet ? ' stage' : ui.screen === 'hub' || ui.sheet ? ' top' : ' mid');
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

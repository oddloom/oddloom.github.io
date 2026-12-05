// Tela do Santuário das Relíquias: hub, setores, ficha do bicho, minijogos, álbum e primeira visita.
// Abre pelo Templo (temple-ui.js), que chama LRSantuario.init(hooks, colheita, navegação).
(function (root) {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let H = null, G = null, NAV = null, D = null, E = null;
  let ui = { open: false, screen: 'hub', sector: null, sheet: null, pet: null, shownCoins: 0, shownGems: 0, sig: '' };
  let card = null, el = null, body = null, sheetBack = null, sheetEl = null, coachEl = null, toastEl = null;
  let tickIv = 0, walkIv = 0, toastT = 0, game = null, drag = null, src = null, audio = null;
  const walkers = {};
  let canopyView = null;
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
    ui = { open: true, screen: 'hub', sector: null, sheet: null, pet: null, shownCoins: E.coins(), shownGems: E.diamonds(), sig: '' };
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
    teardown(); NAV.back();
    return true;
  }
  function closeSheet() { ui.sheet = null; ui.pet = null; if (el) el.classList.remove('st-has-care'); if (sheetBack) { sheetBack.hidden = true; sheetEl.innerHTML = ''; } }

  function sigOf(v) {
    return JSON.stringify([ui.screen, ui.sheet, v.ftue, v.eggs.length, v.nest && [v.nest.uid, v.nest.msLeft <= 0], v.kingdom,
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
    el.querySelector('#stTitle').textContent = ui.screen === 'album' ? T('album') : ui.screen === 'sector' ? nm(sect(ui.sector)) : T('title');
    el.querySelector('.st-plate').classList.toggle('long', el.querySelector('#stTitle').textContent.length > 8);
    const base = ui.screen === 'sector' ? sect(ui.sector).bg : D.art + 'mundo-jogavel';
    el.querySelector('#stBg').style.backgroundImage = "url('" + bgUrl(base) + "')";
    el.dataset.screen = ui.screen;
    if (ui.screen === 'sector') renderSector(v); else if (ui.screen === 'album') renderAlbum(v); else renderHub(v);
    const nextScene = [ui.screen, ui.screen === 'sector' ? ui.sector : '', ui.screen === 'sector' && ui.sector === 'aves' ? canopyView : ''].join(':');
    if (sceneKey && sceneKey !== nextScene && !reduce() && !lite()) body.animate([{ opacity: .45, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' });
    sceneKey = nextScene;
    el.classList.toggle('st-has-care', ui.sheet === 'pet');
    sheetEl.classList.toggle('st-care-page', ui.sheet === 'pet');
    if (ui.sheet === 'pet') renderPetSheet(); else if (ui.sheet === 'shop') renderShop(v);
    renderCoach(v);
    ui.sig = sigOf(E.view());
  }

  // ---------- hub ----------
  function renderHub(v) {
    const places = [{id:'felinos', part:'cats'}, {id:'aves', part:'birds'}, {id:'aves', part:'monkeys'}];
    const sectors = places.map((place) => {
      const s = v.sectors.find((x) => x.id === place.id), d = sect(s.id);
      const pool = s.pets.filter((p) => place.part === 'cats' || (p.id === 'macaco') === (place.part === 'monkeys'));
      const lead = pool[0], first = D.species.find((x) => x.sector === s.id && (place.part === 'cats' || (x.id === 'macaco') === (place.part === 'monkeys')));
      const gifts = pool.some((p) => p.gift > 0), label = place.part === 'cats' ? nm(d) : T(place.part === 'birds' ? 'birdsHabitat' : 'monkeyHabitat');
      return '<button type="button" class="st-sector st-place-' + place.part + (s.open ? '' : ' locked') + '" data-sector="' + s.id + '" data-part="' + place.part + '" aria-label="' + esc(label) + '">' +
        sprite(lead ? lead.id : first.id, lead ? lead.stage : 'filhote', lead ? '' : 'ghost') +
        '<b>' + esc(label) + '</b>' +
        (s.open ? '' : '<small>' + img('assets/ui-lr/cadeado.webp') + esc(T('needKingdom', { n: s.reqKingdom })) + '</small>') +
        (gifts ? img(A('presente'), 'st-badge') : '') +
      '</button>';
    }).join('');
    // The map shows only companions the player owns; the tutorial keeps its guided route.
    const parkPets = D.species.map((sp) => v.sectors.flatMap((sector) => sector.pets).find((pet) => pet.id === sp.id)).filter(Boolean);
    const park = parkPets.map((p) => {
      const scenery = p.id === 'macaco' ? D.art + 'revisao-macacos' : p.sector === 'aves' ? D.art + 'revisao-aves' : D.art + 'revisao-felinos';
      return '<article class="st-park-plot ' + (p.sector === 'aves' && p.id !== 'macaco' ? 'canopy' : p.id === 'macaco' ? 'grove' : 'cats') + '">' +
        '<button type="button" class="st-park-entry" data-open="' + p.id + '" aria-label="' + esc(nm(spec(p.id))) + '">' +
        '<span class="st-park-island" style="--scenery:url(&quot;' + esc(bgUrl(scenery)) + '&quot;)">' +
        '<i class="st-park-stone"></i><i class="st-park-land"></i><i class="st-park-posts"></i>' +
        '<span class="st-enclosure-pet">' + sprite(p.id,p.stage) + '</span></span><span class="st-park-name">' + esc(nm(spec(p.id))) + '</span></button>' +
        (p.gift > 0 ? '<button type="button" class="st-park-gift" data-gift="' + p.id + '" aria-label="' + esc(T('gifts')) + '">' + img(A('presente')) + '</button>' : '') + '</article>';
    }).join('');
    const n = v.nest;
    const nest = '<div class="st-nest' + (n ? ' full' : '') + (n && n.msLeft <= 0 ? ' ready' : '') + '" id="stNest" data-drop="nest">' +
      img(A('revisao-ninho'), 'st-nest-img') +
      (n ? img(eggArt(n), 'st-nest-egg') : '') +
      '<div class="st-nest-info">' +
        (!n ? '<small>' + esc(v.eggs.length ? T('nestEmpty') : T('nest')) + '</small>'
          : n.msLeft <= 0 ? '<button type="button" class="st-btn gold" id="stHatch">' + esc(T('hatch')) + '</button>'
            : '<small class="st-time">' + timer(n.msLeft) + '</small>') +
      '</div></div>';
    const eggs = v.eggs.map((e) => '<button type="button" class="st-egg' + (e.ftue ? ' shine' : '') + (E.sectorOpen(e.sector) ? '' : ' locked') + '" data-drag="egg" data-egg="' + e.uid + '" aria-label="' + esc(T(e.rarity === 'r' ? 'rare' : 'common') + ' · ' + nm(sect(e.sector))) + '">' + img(eggArt(e)) + '</button>').join('');
    body.innerHTML =
      (v.ftue < 8 ? '<div class="st-world"><div class="st-sectors">' + sectors + '</div><div class="st-center">' + nest + '</div></div>' : '<div class="st-park">' + (park || '<p class="st-empty">' + esc(T('empty')) + '</p>') + '</div><div class="st-park-nest">' + nest + '</div>') +
      '<div class="st-basket"><span class="st-lbl">' + esc(T('eggs')) + '</span><div class="st-egg-list">' + eggs +
        '<button type="button" class="st-egg add" id="stShop" aria-label="' + esc(T('shop')) + '">+</button></div></div>' +
      '<nav class="st-dock">' +
        '<button type="button" class="st-tool" id="stAlbum">' + img(A('album')) + '<span>' + esc(T('album')) + '</span></button>' +
        '<button type="button" class="st-tool" id="stGifts"' + (v.gifts ? '' : ' data-off="1"') + '>' + img(A('presente')) + '<span>' + esc(T('gifts')) + ' <em id="stGiftN">' + fmtNum(v.gifts) + '</em></span></button>' +
      '</nav>';
    body.querySelectorAll('[data-sector]').forEach((b) => {
      b.onclick = () => {
        const s = v.sectors.find((x) => x.id === b.dataset.sector); sfx('click');
        if (!s.open) { toast(T('needKingdom', { n: s.reqKingdom })); return; }
        if (s.id === 'aves') canopyView = b.dataset.part;
        ui.screen = 'sector'; ui.sector = s.id; render();
      };
    });
    body.querySelectorAll('.st-park [data-open]').forEach((b) => { b.onclick = () => { const p = spec(b.dataset.open); ui.sector = p.sector; if (p.sector === 'aves') canopyView = p.id === 'macaco' ? 'monkeys' : 'birds'; ui.pet = p.id; ui.sheet = 'pet'; sfx('click'); render(); }; });
    body.querySelectorAll('.st-park [data-gift]').forEach((b) => { b.onclick = () => { run(() => E.collectGift(b.dataset.gift), b); render(); }; });
    if (v.ftue >= 8 && parkPets.length) startEnclosureMotion(parkPets);
    const hb = body.querySelector('#stHatch'); if (hb) hb.onclick = doHatch;
    body.querySelectorAll('[data-egg]').forEach((b) => draggable(b, '#stNest', () => { sfx('click'); run(() => E.toNest(b.dataset.egg)); render(); }));
    body.querySelector('#stShop').onclick = () => { sfx('click'); ui.sheet = 'shop'; ui.sector = ui.sector || 'felinos'; render(); };
    body.querySelector('#stAlbum').onclick = () => { sfx('click'); if (v.ftue === 6) E.setFtue(7); ui.screen = 'album'; render(); };
    body.querySelector('#stGifts').onclick = (ev) => collectAll(ev.currentTarget);
  }

  function doHatch() {
    const r = run(() => E.hatch());
    if (r && r.ok) {
      sfx('win');
      const sp = spec(r.pet);
      ui.sheet = 'born'; render();
      sheetBack.hidden = false;
      sheetEl.innerHTML = '<div class="st-born"><span class="st-rays"></span>' + sprite(r.pet, 'filhote', 'big') + '<h3>' + esc(T('born', { pet: nm(sp) })) + '</h3><button type="button" class="st-btn gold" id="stOk">' + esc(T('again')) + '</button></div>';
      sheetEl.querySelector('#stOk').onclick = () => { sfx('click'); closeSheet(); render(); };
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

  // ---------- setor ----------
  function renderSector(v) {
    const sector = v.sectors.find((x) => x.id === ui.sector);
    const canopy = sector.id === 'aves';
    if (canopy && !canopyView) canopyView = sector.pets.some((p) => p.id !== 'macaco') ? 'birds' : 'monkeys';
    if (canopy && canopyView === 'monkeys') {
      el.querySelector('#stTitle').textContent = T('monkeyHabitat');
      el.querySelector('#stBg').style.backgroundImage = "url('" + bgUrl(D.art + 'cena-macacos') + "')";
    }
    const pets = canopy ? sector.pets.filter((p) => (p.id === 'macaco') === (canopyView === 'monkeys')) : sector.pets;
    body.innerHTML = (canopy ? '<div class="st-habitats" role="group" aria-label="' + esc(nm(sect('aves'))) + '">' +
      '<button type="button" data-habitat="birds" aria-pressed="' + (canopyView === 'birds') + '">' + esc(T('birdsHabitat')) + '</button>' +
      '<button type="button" data-habitat="monkeys" aria-pressed="' + (canopyView === 'monkeys') + '">' + esc(T('monkeyHabitat')) + '</button></div>' : '') +
      '<div class="st-enclosures" id="stEnclosures">' + (pets.length ? pets.map((p) => {
        const sp = spec(p.id), landscape = p.id === 'macaco' ? D.art + 'cena-macacos' : sect(p.sector).bg;
        return '<article class="st-enclosure ' + esc(p.rarity) + '">' +
          '<button type="button" class="st-enclosure-enter" data-open="' + p.id + '" aria-label="' + esc(nm(sp)) + '">' +
          '<span class="st-enclosure-land" style="background-image:url(&quot;' + esc(bgUrl(landscape)) + '&quot;)"></span>' +
          '<span class="st-enclosure-pet">' + sprite(p.id, p.stage) + '</span>' +
          '<span class="st-enclosure-name">' + esc(nm(sp)) + '</span></button>' +
          (p.gift > 0 || (v.ftue === 5 && p.id === E.ftuePet()) ? '<button type="button" class="st-enclosure-gift" data-gift="' + p.id + '" aria-label="' + esc(T('gifts')) + '">' + img(A('presente')) + '</button>' : '') + '</article>';
      }).join('') : '<p class="st-empty">' + esc(T('empty')) + '</p>') + '</div>' +
      '<nav class="st-dock"><button type="button" class="st-tool" id="stShop">' + img(sect(sector.id).eggs.c) + '<span>' + esc(T('shop')) + '</span></button></nav>';
    body.querySelector('#stShop').onclick = () => { sfx('click'); ui.sheet = 'shop'; render(); };
    body.querySelectorAll('[data-habitat]').forEach((b) => { b.onclick = () => { canopyView = b.dataset.habitat; sfx('click'); render(); }; });
    body.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => { sfx('click'); ui.sheet = 'pet'; ui.pet = b.dataset.open; render(); }; });
    body.querySelectorAll('[data-gift]').forEach((b) => { b.onclick = () => { run(() => E.collectGift(b.dataset.gift), b); render(); }; });
    startEnclosureMotion(pets);
  }

  function startEnclosureMotion(pets) {
    const items = pets.map((p, i) => {
      const sprite = body.querySelector('[data-open="' + p.id + '"] .st-spr');
      const draw = pets.length <= 4 && root.SantuarioPassada && sprite ? root.SantuarioPassada.montar(sprite, arteBicho(p.id, p.stage), p.stage, p.id) : null;
      return {p, sprite, draw, phase:i*1.2, x:0};
    });
    limparPassadas = () => items.forEach(({draw}) => draw?.dispose?.());
    let last=performance.now();
    const step = () => {
      const now=performance.now(), dt=Math.min(.05,(now-last)/1000); last=now;
      items.forEach((it) => {
        if (!it.sprite) return;
        const moving = !ui.sheet && !reduce();
        if (moving) it.phase += dt*.8;
        const x = Math.sin(it.phase)*11, dir=Math.cos(it.phase)>=0 ? 1 : -1;
        const d = moving ? Math.abs(x-it.x) : 0; it.x=x;
        const side = root.SantuarioPassada?.sentido?.(it.p.id,dir) ?? dir;
        it.sprite.style.transform = 'translateX(' + x.toFixed(2) + 'px) scaleX(' + side + ')';
        if (it.draw) it.draw(d,dt,moving);
        else if (!it.sprite.classList.contains('one')) it.sprite.style.backgroundPosition = (moving ? [0,50,0,100][Math.floor(it.phase*4)%4] : 0) + '% 0';
      });
      walkIv=requestAnimationFrame(step);
    };
    walkIv=requestAnimationFrame(step);
  }

  function walkZone(field) {
    const b = el.querySelector('#stBg').getBoundingClientRect(), f = field.getBoundingClientRect();
    const imageRatio = 768 / 1376, scaleH = Math.max(b.height, b.width / imageRatio), imageW = scaleH * imageRatio;
    const imageLeft = b.left + (b.width - imageW) / 2, imageTop = b.bottom - scaleH;
    const bounds = ui.sector === 'felinos' ? [.23, .77, .735, .805] : canopyView === 'monkeys' ? [.24, .76, .775, .845] : [.24, .76, .69, .795];
    const limit = (n) => Math.max(.02, Math.min(.98, n));
    return { left: limit((imageLeft + bounds[0]*imageW - f.left)/f.width), right: limit((imageLeft + bounds[1]*imageW - f.left)/f.width), top: limit((imageTop + bounds[2]*scaleH - f.top)/f.height), bottom: limit((imageTop + bounds[3]*scaleH - f.top)/f.height) };
  }
  let limparPassadas = () => {};
  function startWalk(pets) {
    const field = body.querySelector('#stField');
    const bird = ui.sector === 'aves' && canopyView !== 'monkeys';
    const spot = () => { const z = walkZone(field); return { x: z.left + Math.random()*(z.right-z.left), y: z.top + Math.random()*(z.bottom-z.top) }; };
    pets.forEach((p, i) => { const z = walkZone(field), a = { x: z.left + (z.right-z.left)*(pets.length === 1 ? .5 : (i+1)/(pets.length+1)), y: z.top + (z.bottom-z.top)*(.35 + (i%2)*.3) }; walkers[p.id] = { x: a.x, y: a.y, tx: a.x, ty: a.y, wait: 0.6 + Math.random() * 2, dir: 1, t: 0 }; });
    const sprites = Array.from(field.querySelectorAll('[data-pet]'), (n) => {
      const sprite = n.querySelector('.st-spr');
      const p = pets.find((pet) => pet.id === n.dataset.pet);
      const passada = root.SantuarioPassada && p && sprite
        ? root.SantuarioPassada.montar(sprite, arteBicho(p.id, p.stage), p.stage, p.id) : null;
      return { n, sprite, passada };
    });
    limparPassadas = () => sprites.forEach(({ passada }) => passada?.dispose?.());
    let last = performance.now();
    const step = () => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
      const still = reduce() || ui.sheet || E.state().ftue < 8;
      const zone = walkZone(field), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      sprites.forEach(({ n, sprite, passada }, i) => {
        const w = walkers[n.dataset.pet]; let moving = false;
        const x0 = w.x, y0 = w.y;
        w.x = clamp(w.x, zone.left, zone.right); w.tx = clamp(w.tx, zone.left, zone.right);
        w.y = clamp(w.y, zone.top, zone.bottom); w.ty = clamp(w.ty, zone.top, zone.bottom);
        if (!still) {
          if (w.wait > 0) { w.wait -= dt; w.t = 0; } else {
            const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy), sp = 0.11 * dt;
            if (d <= sp) { w.x = w.tx; w.y = w.ty; w.wait = 1.2 + Math.random() * 3; const s = spot(i); w.tx = s.x; w.ty = s.y; } else { w.x += dx / d * sp; w.y += dy / d * sp; w.t += dt; moving = true; if (Math.abs(dx) > 0.01) w.dir = dx > 0 ? 1 : -1; }
          }
        }
        n.style.left = (w.x * 100).toFixed(2) + '%'; n.style.top = (w.y * 100).toFixed(2) + '%';
        n.style.zIndex = String(10 + Math.round(w.y * 50));
        n.style.setProperty('--fx', root.SantuarioPassada?.sentido?.(n.dataset.pet, w.dir) ?? w.dir);
        n.classList.toggle('fly', bird && moving);
        n.classList.toggle('walking', !bird && moving);
        const ativo = passada?.(Math.hypot((w.x-x0)*field.clientWidth, (w.y-y0)*field.clientHeight), dt, moving);
        if (sprite && !sprite.classList.contains('one') && !ativo) sprite.style.backgroundPosition = (moving ? (bird ? [0, 50, 100, 50] : [0, 50, 0, 100])[Math.floor(w.t / (bird ? 0.14 : 0.18)) % 4] : 0) + '% 0';
      });
    };
    const frame = () => { step(); walkIv = requestAnimationFrame(frame); };
    frame();
  }
  function stopWalk() { cancelAnimationFrame(walkIv); walkIv = 0; limparPassadas(); limparPassadas = () => {}; }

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
        '<button type="button" class="st-btn gold" id="stPlay">' + img(p.id === 'macaco' ? food('banana').art : sp.sector === 'aves' ? A('flor-1') : A('novelo')) + esc(T(can ? 'play' : 'freePlay')) + '</button>' +
        (can ? '' : '<small class="st-practice-hint">' + esc(T('noPrize')) + ' · ' + timer(p.playWaitMs, 'playIn') + '</small>') +
      '</div>';
    sheetEl.querySelector('#stClose').onclick = () => { sfx('click'); closeSheet(); render(); };
    sheetEl.querySelector('#stPlay').onclick = () => { sfx('click'); startGame(p.id); };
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
    const g = game = { pet: petId, fromHub: ui.screen === 'hub', practice: !E.canPlay(petId), raf: 0, timers: [], t0: performance.now(), over: false, score: 0 };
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
    box.querySelector('#stDone').onclick = () => { sfx('click'); stopGame(); ui.screen = g.fromHub ? 'hub' : 'sector'; ui.sector = spec(g.pet).sector; render(); };
  }
  function stopGame() { if (!game) return; cancelAnimationFrame(game.raf); game.timers.forEach(clearTimeout); game = null; }

  // ---------- álbum ----------
  function renderAlbum(v) {
    body.innerHTML = '<div class="st-album">' + v.album.map((a) => {
      const s = v.sectors.find((x) => x.id === a.sector);
      return '<section class="st-page"><h3>' + esc(nm(sect(a.sector))) + '</h3><div class="st-grid">' + a.species.map((x) =>
        '<figure class="' + (x.owned ? '' : 'unknown') + ' ' + x.rarity + '">' + sprite(x.id, x.owned ? s.pets.find((p) => p.id === x.id).stage : 'adulto') + '<figcaption>' + (x.owned ? esc(nm(spec(x.id))) : '???') + '</figcaption></figure>').join('') +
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
    const pet = E.ftuePet(), sector = pet ? spec(pet).sector : 'felinos';
    const petPart = pet === 'macaco' ? 'monkeys' : 'birds';
    const entry = sector === 'aves' ? '[data-sector="aves"][data-part="' + petPart + '"]' : '[data-sector="' + sector + '"]';
    // caminho até o bicho: fecha janelas, volta ao hub, entra no setor, abre a ficha
    const toPet = (inSheet) => {
      if (ui.sheet === 'pet' && ui.pet === pet) return inSheet;
      if (ui.sheet) return '#stClose';
      if (ui.screen === 'hub') { key = sector === 'aves' ? (petPart === 'monkeys' ? 'ft2bMonkey' : 'ft2bBird') : 'ft2b'; return entry; }
      if (ui.screen !== 'sector' || ui.sector !== sector) return '#stBack';
      if (sector === 'aves' && canopyView !== petPart) return '[data-habitat="' + petPart + '"]';
      return '[data-open="' + pet + '"]';
    };
    if (f <= 2) {
      if (ui.sheet) glow = '#stClose'; else if (ui.screen !== 'hub') glow = '#stBack';
      else glow = f === 1 ? '.st-egg.shine' : '#stHatch';
    } else if (f === 3) glow = toPet('[data-food="milho"]');
    else if (f === 4) glow = toPet('#stPlay');
    else if (f === 5) glow = ui.sheet ? '#stClose' : ui.screen === 'sector' && ui.sector === sector ? (sector === 'aves' && canopyView !== petPart ? '[data-habitat="' + petPart + '"]' : '[data-gift="' + pet + '"]') : ui.screen === 'hub' ? entry : '#stBack';
    else if (f === 6) glow = ui.sheet ? '#stClose' : ui.screen === 'hub' ? '#stAlbum' : '#stBack';
    else { next = true; if (ui.screen !== 'album') key = 'ft7'; }
    coachEl.hidden = false;
    // o balão nunca cobre o que ele manda tocar
    const high = ui.sheet || ui.screen === 'sector' || (ui.screen === 'hub' && (glow === '.st-egg.shine' || glow === '#stHatch'));
    coachEl.className = 'st-coach' + (ui.screen === 'sector' && !ui.sheet ? '' : high ? ' top' : ui.screen === 'hub' ? ' low' : ' mid');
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

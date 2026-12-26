// Lost Relics Gameplay v3 — Colunas laterais progressivas (config/liberacao_icones.json) + Faixa topo Corrida do Sol (F40+)
(function (root) {
  'use strict';

  const MAX_COL = 3;
  // Quando cada ícone aparece é regra do save (engine.js, ICON_AT): fase da conta + liberações. Aqui só se desenha.
  // iconsAnn: 1 = já foi anunciado, 2 = já foi tocado (ou não é novidade para esta conta).
  const rules = () => root.LR || (typeof require === 'function' ? require('./engine.js') : null);
  const BAR = ['shop', 'missions', 'champions', 'guild'];
  // chegam junto do martelo e da lança: brilham, mas sem mais uma fala
  const NO_TALK = { shop: 1, santuario: 1 };
  const NAME = { shop: 'home.shop', missions: 'home.missions', jewels: 'home.jewels', champions: 'home.champions', guild: 'home.guild' };

  function fmtShortTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
    return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function msUntilEndOfDay(now) {
    const d = new Date(now || Date.now());
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    return Math.max(1000, end - d.getTime());
  }

  function msUntilEndOfWeek(now) {
    const d = new Date(now || Date.now());
    const day = (d.getUTCDay() + 6) % 7;
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (7 - day));
    return Math.max(1000, end - d.getTime());
  }

  function buildEvents(ctx) {
    const { save, T, now, ticketDue, canRestore, corridaStatus, colProgress, colUnlocked, colAttention, names } = ctx;
    const t = now || Date.now();
    const dayRem = msUntilEndOfDay(t);
    const weekRem = msUntilEndOfWeek(t);
    const lvl = Math.max((save && save.unlocked) || 1, (save && save.peak) || 1);
    const LR = rules(), sv = save || {};
    LR.iconsSync(sv);
    const shows = (id) => LR.iconVisible(sv, id), ann = sv.iconsAnn;
    const isNew = (id) => ann[id] !== 2;
    const newLabel = () => T('v3.ev.new');

    const leftAll = [];
    const rightAll = [];
    const drawer = [];

    // Direita: missoes, starter_pack, santuario, horta
    if (shows('missoes')) {
      rightAll.push({
        id: 'missoes',
        icon: 'assets/v3/bau_ouro.png',
        label: T('home.missions'),
        sealType: (isNew('missoes') || canRestore) ? 'pronto' : 'tempo',
        sealText: isNew('missoes') ? newLabel() : (canRestore ? T('v3.event.open') : fmtShortTime(dayRem)),
        urgency: 10,
      });
    }
    if (shows('starter_pack') && !(root.LRShop && root.LRShop.hasStarter && root.LRShop.hasStarter(save))) {
      rightAll.push({
        id: 'starter_pack',
        icon: 'assets/inicio/icone_starter_pack.webp',
        label: T('starter.title'),
        sealType: 'pronto',
        sealText: isNew('starter_pack') ? newLabel() : T('v3.event.open'),
        urgency: 20,
      });
    }
    if (shows('santuario')) {
      rightAll.push({
        id: 'santuario',
        icon: 'assets/v3/colecao_medalhao_5_calendario.png',
        label: T('home.sanctuary'),
        sealType: isNew('santuario') ? 'pronto' : 'tempo',
        sealText: isNew('santuario') ? newLabel() : fmtShortTime(weekRem),
        urgency: 30,
      });
    }
    if (shows('horta')) {
      rightAll.push({
        id: 'horta',
        icon: 'assets/v3/colecao_medalhao_3_cacau.png',
        label: T('home.harvest'),
        sealType: isNew('horta') ? 'pronto' : 'tempo',
        sealText: isNew('horta') ? newLabel() : fmtShortTime(dayRem),
        urgency: 40,
      });
    }

    // Esquerda: ticket_aventura, colecao, jogo_diario
    if (shows('ticket')) {
      leftAll.push({
        id: 'ticket',
        icon: 'assets/inicio/icone_ticket_aventura.webp?v=84',
        label: T('home.ticket'),
        sealType: (isNew('ticket') || ticketDue) ? 'pronto' : 'tempo',
        sealText: isNew('ticket') ? newLabel() : (ticketDue ? T('v3.event.open') : fmtShortTime(dayRem)),
        urgency: 10,
      });
    }
    if (shows('colecao')) {
      const prog = colProgress || { owned: 0, total: 81 };
      leftAll.push({
        id: 'colecao',
        icon: 'assets/v3/colecao_botao.png',
        label: T('v3.col.title'),
        sealType: (isNew('colecao') || colAttention) ? 'pronto' : 'tempo',
        sealText: isNew('colecao') ? newLabel() : colAttention ? T('v3.event.open') : (prog.owned + '/' + prog.total),
        urgency: 20,
      });
    }


    // Max 3 de cada lado; o que passar vai para o botao Eventos
    const rightSlice = rightAll.slice(0, MAX_COL);
    if (rightAll.length > MAX_COL) drawer.unshift(...rightAll.slice(MAX_COL));
    const leftSlice = leftAll.slice(0, MAX_COL);
    if (leftAll.length > MAX_COL) drawer.unshift(...leftAll.slice(MAX_COL));

    if (drawer.length > 0) {
      const evBtn = {
        id: 'eventosMenu',
        icon: 'assets/v3/evento_moldura_icone.png',
        label: T('v3.ev.more'),
        sealText: T('v3.ev.more'),
        urgency: 90,
        drawerItems: drawer,
      };
      if (rightSlice.length < MAX_COL) rightSlice.push(evBtn);
      else if (leftSlice.length < MAX_COL) leftSlice.push(evBtn);
      else { drawer.unshift(rightSlice.pop()); rightSlice.push(evBtn); }
      evBtn.sealType = drawer.some((d) => d.sealType === 'pronto') ? 'pronto' : 'tempo';
      if (drawer.some((d) => isNew(d.id))) evBtn.sealText = newLabel();
    }

    // Faixa topo: APENAS Corrida do Sol a partir da fase 40 (sem icone lateral)
    let featured = null;
    if (lvl >= 40 && corridaStatus && corridaStatus.unlocked) {
      const st = corridaStatus.state;
      const sealText = st === 'ended' ? T('v3.event.ended') : st === 'ready' ? T('v3.event.open') : fmtShortTime(corridaStatus.remaining);
      featured = {
        id: 'corridaDoSol',
        label: T('v3.corrida.title'),
        progress: st === 'active' ? Math.min(100, Math.round(((corridaStatus.myFlames || 0) / 30) * 100)) : (st === 'ended' ? 100 : 20),
        featuredText: st === 'active' ? (T('v3.corrida.title') + ' · ' + (corridaStatus.myFlames || 0)) : T('v3.corrida.title'),
        featuredTime: sealText,
      };
    }

    // Novidades que ainda não chegaram, da fase mais baixa para a mais alta: aponta para o ícone, ou para "Eventos"
    // quando está na gaveta. Quem mostra é announce(), uma por visita.
    const fresh = [];
    for (const it of [...leftSlice, ...rightSlice, ...drawer]) {
      if (it.id === 'eventosMenu' || !isNew(it.id)) continue;
      it.isNew = true;
      if (!ann[it.id]) fresh.push({ id: it.id, label: it.label, at: drawer.includes(it) ? 'eventosMenu' : it.id });
    }
    for (const id of [...BAR, 'jewels']) if (shows(id) && !ann[id]) fresh.push({ id, label: (names && names[id]) || T(NAME[id]), at: id });
    const table = +sv.iconsV === 2 ? LR.ICON_AT : LR.ICON_AT_OLD, order = (f) => (table[f.id] == null ? 0 : table[f.id]) * 100 + LR.ICON_IDS.indexOf(f.id);
    fresh.sort((a, b) => order(a) - order(b));
    fresh.forEach((f) => { f.silent = !!NO_TALK[f.id]; });

    return {
      fresh,
      left: leftSlice,
      right: rightSlice,
      drawer,
      featured,
      collection: { unlocked: !!colUnlocked, progress: colProgress || { owned: 0, total: 81 } },
    };
  }

  function ensureDom() {
    const mid = document.getElementById('hmMid');
    const sc = document.getElementById('screen-menu');
    if (!mid || !sc) return null;
    sc.classList.add('v3-events-on');
    let bar = document.getElementById('v3EvBar');
    if (!bar) {
      bar = document.createElement('button');
      bar.id = 'v3EvBar';
      bar.type = 'button';
      bar.className = 'v3-ev-bar';
      bar.innerHTML = '<div class="v3-ev-bar-track"><i class="v3-ev-bar-fill"></i></div><div class="v3-ev-bar-txt"></div><div class="v3-ev-bar-time"></div>';
      mid.appendChild(bar);
    }
    let colL = document.getElementById('v3EvLeft');
    if (!colL) {
      colL = document.createElement('div');
      colL.id = 'v3EvLeft';
      colL.className = 'v3-ev-col left';
      mid.appendChild(colL);
    }
    let colR = document.getElementById('v3EvRight');
    if (!colR) {
      colR = document.createElement('div');
      colR.id = 'v3EvRight';
      colR.className = 'v3-ev-col right';
      mid.appendChild(colR);
    }
    let colBtn = document.getElementById('v3ColBtn');
    if (colBtn) colBtn.hidden = true;
    return { bar, colL, colR, colBtn };
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // letra do selo encolhe até caber na parte lisa da arte (nunca corta a palavra)
  function fitSeal(seal) {
    seal.style.fontSize = '';
    if (!seal.clientWidth) return;
    const span = seal.firstChild, max = seal.clientWidth * 0.8;
    for (let px = parseFloat(getComputedStyle(seal).fontSize); px > 9 && span.offsetWidth > max; ) seal.style.fontSize = (px -= 1) + 'px';
  }
  const iconHTML = (it) => (it.drawerItems && it.drawerItems.length > 1
    ? '<span class="v3-ev-ic v3-ev-mix" aria-hidden="true">' + it.drawerItems.slice(0, 4).map((d) => '<img alt="" src="' + d.icon + '">').join('') + '</span>'
    : '<img class="v3-ev-ic" alt="" src="' + (it.drawerItems ? it.drawerItems[0].icon : it.icon) + '">') +
    '<span class="v3-ev-seal ' + it.sealType + '"><span>' + esc(it.sealText) + '</span></span>';

  function openDrawer(items, onOpen, T, markSeen) {
    const old = document.getElementById('v3EvDrawer');
    if (old) old.remove();
    const ovl = document.createElement('div');
    ovl.id = 'v3EvDrawer';
    ovl.className = 'v3-ev-drawer-ovl';
    ovl.innerHTML = '<div class="v3-ev-drawer-card lr-moldura" role="dialog" aria-modal="true" aria-label="' + esc(T('v3.ev.more')) + '">' +
      '<button type="button" class="v3-btn-close v3-canto-x" aria-label="' + esc(T('close')) + '"></button>' +
      '<h3 class="lr-faixa lr-faixa-svg" aria-label="' + esc(T('v3.ev.more')) + '"><svg viewBox="0 0 480 158" role="img" aria-hidden="true"><defs><path id="evFaixaArc" d="M52 111 Q240 41 428 111"/></defs><text class="lr-faixa-txt" font-size="52" text-anchor="middle"><textPath href="#evFaixaArc" startOffset="50%">' + esc(T('v3.ev.more')) + '</textPath></text></svg></h3>' +
      '<div class="v3-ev-drawer-grid">' +
      items.map((it) => '<div class="v3-ev-cell"><button type="button" class="v3-ev-btn" data-ev="' + it.id + '" aria-label="' + esc(it.label + ' - ' + it.sealText) + '">' + iconHTML(it) + '</button>' +
        '<span class="v3-ev-name">' + esc(it.label) + '</span></div>').join('') +
      '</div></div>';
    ovl.onclick = (e) => { if (e.target === ovl) ovl.remove(); };
    ovl.querySelector('.v3-canto-x').onclick = () => ovl.remove();
    ovl.querySelectorAll('[data-ev]').forEach((b) => {
      b.onclick = () => { markSeen(b.dataset.ev); ovl.remove(); onOpen(b.dataset.ev); };
    });
    document.body.appendChild(ovl);
    ovl.querySelectorAll('.v3-ev-seal').forEach(fitSeal);
    if (window.LRFitFaixa) window.LRFitFaixa(ovl.querySelector('.lr-faixa-svg'));
  }

  function renderCol(container, items, onOpen, T, markSeen) {
    if (container && container.id === 'v3EvLeft') { const j = document.getElementById('hmJoia'); if (j) j.style.top = (168 + items.length * 190) + 'px'; }
    const key = JSON.stringify(items.map((i) => [i.id, i.icon, i.sealType, i.label, (i.drawerItems || []).map((d) => d.id)]));
    if (container.dataset.list === key && container.children.length === items.length) {
      items.forEach((it, n) => {
        const b = container.children[n], seal = b.querySelector('.v3-ev-seal');
        b._it = it;
        if (seal && seal.textContent !== it.sealText) {
          const refit = seal.textContent.length !== it.sealText.length;
          seal.firstChild.textContent = it.sealText;
          if (refit) fitSeal(seal);
          b.setAttribute('aria-label', it.label + ' - ' + it.sealText);
        }
      });
      return;
    }
    container.dataset.list = key;
    container.replaceChildren();
    for (const it of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'v3-ev-btn';
      b.dataset.ev = it.id;
      b._it = it;
      b.setAttribute('aria-label', it.label + ' - ' + it.sealText);
      b.innerHTML = iconHTML(it);
      b.onclick = () => {
        const talk = document.getElementById('v3EvTalk'); if (talk) talk.remove();
        if (it.id === 'eventosMenu') openDrawer(b._it.drawerItems || [], onOpen, T, markSeen);
        else { markSeen(it.id); onOpen(it.id); }
      };
      container.appendChild(b);
      fitSeal(b.querySelector('.v3-ev-seal'));
    }
  }

  // Item 5: ícone novo entra com brilho e uma frase curta, uma única vez, só com a Home livre.
  // No máximo uma novidade por visita à Home; as outras já estão no lugar e se apresentam nas próximas visitas.
  const COVER = '#loading, #hmGuide, #intro:not([hidden]), #modal:not([hidden]), #screen-menu[hidden], #lrMapa, #lrRestaurar, #lr-ranking, .tk-ovl, .v3-ev-drawer-ovl, .bg-ovl, .v3-load-ovl, #winV3, .v3-area-pop';
  const FREE_MS = 600, TALK_MS = 5200;
  let visitDone = false, freeSince = 0, clearing = 0, arrivedAt = 0;
  const target = (at) => document.querySelector(BAR.includes(at) ? '#hmBot .nv-ic[data-ic="' + at + '"]' : at === 'jewels' ? '#hmJoia' : '#hmMid .v3-ev-btn[data-ev="' + at + '"]');
  const clearClass = (name) => document.querySelectorAll('.' + name).forEach((e) => e.classList.remove(name));
  // a Home voltou a aparecer: abre a vez de uma nova novidade
  function newVisit() {
    visitDone = false; freeSince = 0; clearTimeout(clearing);
    const talk = document.getElementById('v3EvTalk'); if (talk) talk.remove();
    clearClass('chegou'); clearClass('vai-chegar');
  }
  // entrada com brilho, sem frase (o guia da Home já explica o ícone)
  function arrive(id) {
    const el = target(id);
    if (!el) return;
    visitDone = true; arrivedAt = Date.now();
    clearClass('vai-chegar'); el.classList.add('chegou');
    clearTimeout(clearing); clearing = setTimeout(() => clearClass('chegou'), TALK_MS + 300); // sem repetir a entrada quando a Home redesenha
  }
  function announce(fresh, T, mark, hold) {
    const f = !visitDone && fresh[0], el = f && target(f.at);
    if (!el) return clearClass('vai-chegar');
    if (!el.classList.contains('vai-chegar')) { clearClass('vai-chegar'); if (f.at !== 'eventosMenu') el.classList.add('vai-chegar'); }
    if (hold || document.hidden || document.querySelector(COVER)) { freeSince = 0; return; }
    if (!freeSince) freeSince = Date.now();
    if (Date.now() - freeSince < FREE_MS) return; // a janela que abre junto com a Home tem a vez
    mark(f.id, 1); // grava antes de mostrar: se o app fechar no meio, não repete
    arrive(f.at);
    if (f.silent) return;
    const talk = document.createElement('div'), bar = BAR.includes(f.at);
    talk.id = 'v3EvTalk';
    talk.className = 'v3-ev-talk ' + (bar ? f.at : f.at === 'jewels' || el.parentNode.classList.contains('left') ? 'left' : 'right');
    talk.setAttribute('role', 'status');
    talk.textContent = T('v3.ev.unlocked', { x: f.label });
    if (!bar) talk.style.top = ((f.at === 'jewels' ? 0 : el.parentNode.offsetTop) + el.offsetTop + 8) + 'px';
    document.getElementById(bar ? 'hmBot' : 'hmMid').appendChild(talk);
    setTimeout(() => { talk.classList.add('out'); setTimeout(() => talk.remove(), 260); }, TALK_MS);
  }

  function paint(ctx, onOpen) {
    const dom = ensureDom();
    if (!dom) return;
    const data = buildEvents(ctx);
    const mark = (id, v) => { const s = ctx.save; if ((+s.iconsAnn[id] || 0) >= v) return; s.iconsAnn[id] = v; if (ctx.persist) ctx.persist(); };
    const markSeen = (id) => mark(id, 2);
    renderCol(dom.colL, data.left, onOpen, ctx.T, markSeen);
    renderCol(dom.colR, data.right, onOpen, ctx.T, markSeen);
    announce(data.fresh, ctx.T, mark, ctx.hold);

    if (data.featured) {
      dom.bar.hidden = false;
      dom.bar.setAttribute('aria-label', data.featured.label);
      dom.bar.querySelector('.v3-ev-bar-fill').style.width = (data.featured.progress || 30) + '%';
      dom.bar.querySelector('.v3-ev-bar-txt').textContent = data.featured.featuredText || data.featured.label;
      dom.bar.querySelector('.v3-ev-bar-time').textContent = data.featured.featuredTime || data.featured.sealText;
      dom.bar.onclick = () => onOpen(data.featured.id);
    } else {
      dom.bar.hidden = true;
    }
  }

  root.LREventos = { MAX_COL, fmtShortTime, buildEvents, paint, newVisit, arrive, arriving: () => Date.now() - arrivedAt < TALK_MS + 800 };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LREventos;
})(typeof window !== 'undefined' ? window : globalThis);

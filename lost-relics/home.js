/* Tela inicial (substitui o menu e o mapa). A arte vem do pacote (941 x 1672, sem texto);
   todo texto, número e bicho são desenhados aqui em cima, nas mesmas coordenadas da arte. */
(function (root) {
  'use strict';
  const W = 941, H = 1672, CUT_TOP = 200, CUT_BOT = 1392;
  const BASE = 'assets/inicio/';
  // fundo por mundo: muda a cada 10 fases até a 30 e depois a cada 20; depois do último, repete o último
  const WORLD_UPTO = [10, 20, 30, 50];
  const worldOf = (level) => { const i = WORLD_UPTO.findIndex((top) => level <= top); return i < 0 ? WORLD_UPTO.length : i; };
  const $ = (id) => document.getElementById(id);
  let api = null, timer = 0, visible = false;

  // Deslizar na Home revê os cenários já liberados. Só muda o fundo: a fase atual e o save ficam como estão.
  let seen = 0, drag = null, sliding = 0;   // seen = mundo antigo em exibição (0 = o atual)
  const bgOf = (w) => 'url(' + BASE + 'fundo-' + w + '.webp)';
  const currentWorld = () => worldOf(api.state().level) + 1;
  const shownWorld = (cur) => (seen && seen < cur ? seen : cur);
  function setWorld(w, cur) {
    const bg = $('hmBg');
    if (bg.dataset.w !== String(w)) { bg.dataset.w = w; bg.style.backgroundImage = bgOf(w); }
    const dots = $('hmDots');
    dots.hidden = cur < 2;
    if (dots.children.length !== cur) dots.innerHTML = '<i></i>'.repeat(cur);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i + 1 === w));
  }
  // bg acompanha o dedo (x em px); o vizinho entra pelo lado oposto
  function place2(x, side, ms) {
    const bg = $('hmBg'), next = $('hmBgNext'), vw = $('screen-menu').clientWidth;
    const move = ms ? 'transform ' + ms + 'ms cubic-bezier(.22,1,.36,1)' : 'none';
    bg.style.transition = next.style.transition = move;
    bg.style.transform = x ? 'translateX(' + x + 'px)' : '';
    next.style.transform = 'translateX(' + (x - side * vw) + 'px)';
  }
  function settle() {
    clearTimeout(sliding); sliding = 0; drag = null;
    const bg = $('hmBg'), next = $('hmBgNext');
    bg.style.transition = bg.style.transform = next.style.transition = next.style.transform = '';
    next.hidden = true;
  }
  // side: 1 = o vizinho vem da esquerda (cenário anterior), -1 = vem da direita
  function finish(target, side, x, commit, cur) {
    const vw = $('screen-menu').clientWidth;
    place2(x, side);
    void $('hmBg').offsetWidth;
    place2(commit ? side * vw : 0, side, 260);
    sliding = setTimeout(() => {
      if (commit) seen = target === cur ? 0 : target;
      setWorld(shownWorld(cur), cur);
      settle();
    }, 270);
  }
  function neighbor(target) { const n = $('hmBgNext'); n.style.backgroundImage = bgOf(target); n.hidden = false; }
  function swipeInit() {
    const sc = $('screen-menu');
    const next = document.createElement('div'); next.id = 'hmBgNext'; next.className = 'hm-bg'; next.hidden = true;
    $('hmBg').after(next);
    const dots = document.createElement('div'); dots.id = 'hmDots'; dots.className = 'hm-dots'; dots.hidden = true;
    dots.setAttribute('aria-hidden', 'true');
    $('hmMid').appendChild(dots);
    sc.addEventListener('pointerdown', (e) => {
      if (!visible || drag || sliding || !e.isPrimary || $('hmGuide') || root.LRGuilda?.isOpen() || e.target.closest('button') || currentWorld() < 2) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, on: false };
    });
    sc.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
        drag.on = true;
        try { sc.setPointerCapture(e.pointerId); } catch (err) {}
      }
      const cur = currentWorld(), side = dx > 0 ? 1 : -1, target = shownWorld(cur) - side;
      if (target >= 1 && target <= cur) { neighbor(target); place2(dx, side); }
      else { $('hmBgNext').hidden = true; place2(dx * 0.12, side); }   // ponta: sem cenário futuro
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (!d.on) return;
      const dx = e.clientX - d.x, cur = currentWorld(), side = dx > 0 ? 1 : -1, target = shownWorld(cur) - side;
      const valid = target >= 1 && target <= cur;
      const commit = valid && e.type === 'pointerup' && (Math.abs(dx) > sc.clientWidth * 0.22 || (Math.abs(dx) > 40 && e.timeStamp - d.at < 300));
      if (valid) finish(target, side, dx, commit, cur);
      else { place2(0, side, 200); sliding = setTimeout(settle, 210); }
    };
    sc.addEventListener('pointerup', end);
    sc.addEventListener('pointercancel', end);
  }
  // botão Home já na Home: volta deslizando para o cenário atual
  function backToCurrent() {
    const cur = currentWorld();
    if (sliding || drag || shownWorld(cur) === cur) return;
    neighbor(cur);
    finish(cur, -1, 0, true, cur);
  }
  function reset() { seen = 0; if (api && $('hmBgNext')) { settle(); paint(); } }

  // Os ícones da barra são recortes por cima dos nichos vazios (assets/inicio/barra-*.webp), na Home e nas outras telas.
  // Nicho sem ícone fica só com a pedra: sem desenho, sem toque e sem leitura de tela.
  const BAR = { btnShop: 'shop', btnMissions: 'missions', btnWeekly: 'champions', btnChallenges: 'guild' };
  const shows = (id) => !(api && api.icon) || api.icon(id);
  function barIcons(box) {
    let layer = box.querySelector('.nv-ics');
    if (!layer) {
      layer = document.createElement('span');
      layer.className = 'nv-ics';
      layer.setAttribute('aria-hidden', 'true');
      for (const id of Object.values(BAR)) layer.innerHTML += '<i class="nv-ic" data-ic="' + id + '" hidden><img alt="" src="' + BASE + 'barra-' + id + '.webp"></i>';
      box.prepend(layer);
    }
    for (const el of layer.children) el.hidden = !shows(el.dataset.ic);
  }

  // texto que encolhe até caber na largura da caixa
  function fit(el, size) {
    el.style.fontSize = size + 'px';
    const max = el.clientWidth;
    if (!max) return;
    let s = size;
    while (s > 14 && el.scrollWidth > max) el.style.fontSize = (s -= 2) + 'px';
  }

  function layout() {
    const sc = $('screen-menu'); if (!sc || sc.hidden) return;
    const vw = sc.clientWidth, vh = sc.clientHeight;
    const cs = getComputedStyle(sc), top = parseFloat(cs.getPropertyValue('--hm-safe-top')) || 0, bot = parseFloat(cs.getPropertyValue('--hm-safe-bottom')) || 0;
    const usable = vh - top - bot, s = Math.min(vw / W, usable / H);
    const left = Math.round((vw - W * s) / 2), hTop = CUT_TOP * s, hBot = (H - CUT_BOT) * s, hMid = (CUT_BOT - CUT_TOP) * s;
    const free = Math.max(0, usable - hTop - hBot - hMid);
    const place = (id, y) => { const el = $(id); el.style.transform = 'translate(' + left + 'px,' + Math.round(y) + 'px) scale(' + s + ')'; };
    place('hmTop', top);
    place('hmMid', top + hTop + free * 0.6);
    place('hmBot', vh - bot - hBot);
    placeGuide();
  }

  function available(id) {
    const b = $(id);
    return !!(visible && b && !b.disabled && !b.hidden && b.getAttribute('aria-disabled') !== 'true' &&
      !b.classList.contains('locked') && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
  }
  function placeGuide() {
    const layer = $('hmGuide');
    if (!layer) return;
    const target = $(layer.dataset.target);
    const ring = layer.querySelector('.hm-focus'), tip = layer.querySelector('.hm-tip');
    const rect = target.getBoundingClientRect(), area = layer.getBoundingClientRect();
    const x = rect.left - area.left, y = rect.top - area.top;
    const pad = 3;
    Object.assign(ring.style, {left: x - pad + 'px', top: y - pad + 'px', width: rect.width + pad * 2 + 'px', height: rect.height + pad * 2 + 'px'});
    const top = y > tip.offsetHeight + 36 ? y - tip.offsetHeight - 19 : y + rect.height + 19;
    tip.style.top = Math.max(8, Math.min(top, area.height - tip.offsetHeight - 8)) + 'px';
    tip.classList.toggle('below', top > y);
    tip.style.setProperty('--arrow', Math.min(tip.offsetWidth - 22, Math.max(22, x + rect.width / 2 - (area.width - tip.offsetWidth) / 2)) + 'px');
  }
  function guide(id, step) {
    const previous = $('hmGuide');
    if (previous) {
      previous.remove();
      for (const key of ['hmTop','hmMid','hmBot']) $(key).inert = false;
    }
    if (!id || !available(id)) return;
    const layer = document.createElement('div');
    layer.id = 'hmGuide';
    layer.dataset.target = id;
    layer.setAttribute('role','dialog');
    layer.setAttribute('aria-modal','true');
    layer.setAttribute('aria-labelledby','hmTourTitle');
    layer.setAttribute('aria-describedby','hmInstruction');
    layer.innerHTML = '<div class="hm-focus"></div><div class="hm-tip"><div class="hm-heading"><strong id="hmTourTitle"></strong><small></small></div><div id="hmInstruction" role="status"></div><div class="hm-actions"><button type="button" id="hmSkip"></button><button type="button" id="hmNext"></button></div></div>';
    const target = $(id);
    layer.querySelector('strong').textContent = target.getAttribute('aria-label') || target.textContent.trim();
    layer.querySelector('small').textContent = step.count;
    layer.querySelector('#hmInstruction').textContent = step.message;
    const next = layer.querySelector('#hmNext'), skip = layer.querySelector('#hmSkip');
    next.textContent = step.next;
    skip.textContent = step.skip;
    layer.onclick = (e) => {
      e.stopPropagation();
      if (e.target === skip) step.dismiss();
      else step.advance();
    };
    for (const key of ['hmTop','hmMid','hmBot']) $(key).inert = true;
    $('screen-menu').appendChild(layer);
    placeGuide();
    next.focus({preventScroll:true});
  }

  function paintEnergy() {
    const e = api.energy(), btn = $('hmEnergy');
    btn.hidden = !e;
    if (!e) return;
    btn.disabled = !!e.off;
    const isInf = !!e.inf || e.n === '∞';
    const hasTimer = !!e.t;
    btn.classList.toggle('is-inf', isInf);
    btn.classList.toggle('has-timer', hasTimer);
    const nEl = $('hmEnergyN'), tEl = $('hmEnergyT');
    nEl.textContent = e.n;
    tEl.textContent = e.t;
    if (isInf) {
      nEl.style.fontSize = '';
      if (hasTimer) fit(tEl, 30); else tEl.style.fontSize = '';
    } else {
      tEl.style.fontSize = '';
      fit(nEl, hasTimer ? 34 : 40);
    }
  }

  function slot(id, label, badge, locked) {
    const b = $(id), t = b.querySelector('.hm-plaque');
    b.classList.toggle('locked', !!locked);
    b.setAttribute('aria-label', locked ? label + ': ' + locked : label);
    if (locked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    if (t) t.textContent = '';
    const dot = b.querySelector('.hm-dot');
    if (dot) dot.hidden = !badge || !!locked;
  }

  function offer(id, label) {
    const b = $(id), text = b.querySelector('.hm-plaque');
    b.setAttribute('aria-label', label.replace('\n', ''));
    if (text) text.textContent = '';
  }

  // A contagem acompanha a área em andamento na ordem (Área 1 -> Área 2 -> Mundo atual desbloqueado).
  function templeProgress(save, service = root.LRRestaurar) {
    if (!service) return '';
    const s1 = service.status(save, 1);
    if (s1 && s1.total && s1.done < s1.total) return s1.done + '/' + s1.total;
    const s12 = service.status(save, '1:2');
    if (s12 && s12.total && !s12.locked && s12.done < s12.total) return s12.done + '/' + s12.total;
    for(const k of Object.keys(root.LR_RESTAURAR_DATA?.areas||{})){
      const a=service.status(save,k);
      if(a?.total&&!a.locked&&a.done<a.total)return a.done+'/'+a.total;
    }
    if(root.LR_RESTAURAR_DATA?.areas?.['5:8']){
      const last=service.status(save,'5:8');
      if(last?.total)return last.done+'/'+last.total;
    }
    const s = service.status(save, service.world(save.unlocked || 1));
    return s && s.total && !s.locked ? s.done + '/' + s.total : '';
  }

  function paint(preparando = false) {
    if (!api || (!visible && !preparando)) return;
    const s = api.state();
    const cur = worldOf(s.level) + 1;
    setWorld(shownWorld(cur), cur);
    const av = $('hmAvatar').firstChild;
    if (av.getAttribute('src') !== s.avatar) av.src = s.avatar;
    $('hmAvatar').setAttribute('aria-label', s.labels.profile);
    const coins = $('hmCoinsN'), blue = $('hmBlueN');
    const fmt = (n) => (root.I18N && root.I18N.num ? root.I18N.num(n) : Number(n || 0).toLocaleString());
    coins.textContent = fmt(s.coins); fit(coins, 40);
    blue.textContent = fmt(s.blue); fit(blue, 40);
    $('hmCoins').setAttribute('aria-label', s.labels.coins + ': ' + s.coins + ' - ' + s.labels.shop);
    $('hmBlue').setAttribute('aria-label', s.labels.blue + ': ' + s.blue);
    $('hmEnergy').setAttribute('aria-label', s.labels.energy);
    $('hmGear').setAttribute('aria-label', s.labels.settings);
    const hmJoia = $('hmJoia');
    if (hmJoia) { hmJoia.setAttribute('aria-label', s.labels.jewels); hmJoia.hidden = !shows('jewels'); }
    paintEnergy();
    slot('hmHarvest', s.labels.harvest, false, s.locks.temple);
    slot('btnTemple', s.labels.sanctuary, false, s.locks.temple);
    $('hmTicket').hidden = !s.showTicket;
    if (s.showTicket) offer('hmTicket', s.labels.ticket);
    $('hmStarter').hidden = !s.showStarter;
    if (s.showStarter) offer('hmStarter', s.labels.starter);
    const built = $('hmBuilt');
    built.textContent = s.templeProgress || '';
    built.hidden = !s.templeProgress;
    const play = $('btnPlay');
    play.disabled = s.canPlay === false;
    const dFile = s.diff === 'superhard' ? 'selo_muito_dificil' : s.diff === 'hard' ? 'selo_dificil' : s.diff === 'easy' ? 'selo_facil' : '';
    play.innerHTML = '<span class="play-main">' + s.play + '</span>' + (dFile ? '<span class="hm-diff-seal ' + s.diff + '"><img alt="" src="assets/v1/' + dFile + '.png"></span>' : '');
    fit(play.firstChild, 64);
    barIcons($('hmBot'));
    for (const id in BAR) $(id).hidden = !shows(BAR[id]);
    for (const [id, label, badge] of [['btnShop', s.labels.shop, false], ['btnMissions', s.labels.missions, s.badges.missions], ['btnRestore', s.labels.home, false],
      ['btnWeekly', root.LRRanking.title(), false], ['btnChallenges', s.labels.guild, false]]) {
      const b = $(id), t = b.querySelector('.hm-tab');
      b.setAttribute('aria-label', id === 'btnMissions' && s.templeProgress ? label + ' ' + s.templeProgress : label);
      if (t) t.textContent = '';
      b.querySelector('.hm-dot').hidden = !badge;
    }
    // Guilda: cadeado antes da fase que libera; aberta, a aba das espadas fica acesa no lugar da casa
    const guild = $('btnChallenges'), inGuild = !!root.LRGuilda?.isOpen(), lock = s.locks.guild;
    guild.classList.toggle('locked', !!lock);
    guild.querySelector('.hm-lockt').textContent = lock || '';
    if (lock) guild.setAttribute('aria-label', s.labels.guild + ': ' + lock);
    if (lock || !s.guildReady) guild.setAttribute('aria-disabled', 'true'); else guild.removeAttribute('aria-disabled');
    for (const [b, on] of [[guild, inGuild], [$('btnRestore'), !inGuild]]) { if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if (api.paintEvents) api.paintEvents();
  }

  // Monta a tela atrás da logo sem iniciar a visita, os avisos ou o relógio da Home.
  function preparar() {
    const tela = $('screen-menu');
    tela.inert = true;
    tela.hidden = false;
    paint(true);
    layout();
    const fontes = [...tela.querySelectorAll('img[src]')].map((img) => img.src);
    // Usa as URLs do mundo e do CSS em vigor, inclusive versões e molduras dos eventos.
    const fundos = '#hmBg, #hmTop, #hmBot, #hmBuilt, .v3-ev-bar, .v3-ev-btn, .v3-ev-seal';
    for (const el of tela.querySelectorAll(fundos)) {
      if (!el.getClientRects().length) continue;
      const url = /^url\("(.+)"\)$/.exec(getComputedStyle(el).backgroundImage);
      if (url) fontes.push(url[1]);
    }
    return root.UIART.imagensProntas(fontes);
  }

  function show() {
    $('screen-menu').inert = false;
    if (seen || drag || sliding) { seen = 0; settle(); }
    if (!visible && api.visit) api.visit(); // uma visita = da chegada na Home até sair dela
    visible = true;
    paint(); layout(); paint();
    if (document.fonts?.status === 'loading') document.fonts.ready.then(paint);
    clearInterval(timer);
    timer = setInterval(() => { if ($('screen-menu').hidden) return hide(); paintEnergy(); if (api.paintEvents) api.paintEvents(); }, 1000);
  }
  function hide() { if (drag || sliding) settle(); visible = false; clearInterval(timer); timer = 0; guide(null); }

  function init(a) {
    api = a;
    const on = (id, fn) => { const b = $(id); if (b) b.onclick = () => fn(b); };
    on('hmAvatar', () => api.open('profile'));
    on('hmEnergy', () => api.open('energy'));
    on('hmCoins', () => api.open('coins'));
    on('hmBlue', () => api.open('restore'));
    on('hmGear', () => api.open('settings'));
    on('hmHarvest', () => api.open('harvest'));
    on('btnTemple', () => api.open('sanctuary'));
    on('hmTicket', () => api.open('ticket'));
    on('hmStarter', () => api.open('starter'));
    on('hmJoia', () => api.open('jewels'));
    on('btnShop', () => api.open('shop'));
    on('btnMissions', () => api.open('missions'));
    swipeInit();
    // no mapa e nas telas do templo o botão do meio volta para a Home; na Home, volta ao cenário atual
    on('btnRestore', () => ((root.LRMapa && root.LRMapa.isOpen()) || (root.LRRestaurar && root.LRRestaurar.isOpen()) || root.LRGuilda?.isOpen() ? api.open('home') : backToCurrent()));
    on('btnWeekly', () => api.open('champions'));
    on('btnChallenges', () => api.open('guild'));
    root.addEventListener('resize', layout);
    // saiu da tela: tira o bicho; ele volta no próximo show() (pode ter mudado na loja)
    new MutationObserver(() => { if ($('screen-menu').hidden) hide(); }).observe($('screen-menu'), { attributes: true, attributeFilter: ['hidden'] });
  }

  function screenNav(nav, labels, current, onSelect) {
    barIcons(nav);
    for (const key of ['shop', 'missions', 'home', 'champions', 'guild']) {
      if (key !== 'home' && !shows(key)) continue;
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'lrw-' + key;
      tab.setAttribute('aria-label', labels[key]);
      if (key === current) tab.setAttribute('aria-current', 'page');
      if (key === 'guild') { const s = api.state(); if (s.locks.guild || !s.guildReady) tab.setAttribute('aria-disabled', 'true'); tab.classList.toggle('locked', !!s.locks.guild); }
      tab.onclick = () => onSelect(key);
      nav.append(tab);
    }
  }

  root.LRHome = { init, preparar, show, hide, paint, reset, layout, guide, available, worldOf, templeProgress, screenNav };
  if (typeof module !== 'undefined' && module.exports) module.exports = { worldOf, templeProgress };
})(typeof window !== 'undefined' ? window : globalThis);

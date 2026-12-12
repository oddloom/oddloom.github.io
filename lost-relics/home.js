/* Tela inicial (substitui o menu e o mapa). A arte vem do pacote (941 x 1672, sem texto);
   todo texto, número e bicho são desenhados aqui em cima, nas mesmas coordenadas da arte. */
(function (root) {
  'use strict';
  const W = 941, H = 1672, CUT_TOP = 200, CUT_BOT = 1392;
  const BASE = 'assets/inicio/';
  // fundo por mundo: muda a cada 10 fases até a 30 e depois a cada 20; depois do último, repete o último
  const WORLD_UPTO = [10, 20, 30, 50];
  const worldOf = (level) => { const i = WORLD_UPTO.findIndex((top) => level <= top); return i < 0 ? WORLD_UPTO.length : i; };
  // bichos que já têm arte inteira; a onça é a imagem parada em pé do jogo (sem animação, Moa 12/12)
  const ONCA = BASE + 'onca-em-pe.webp';
  const PET_ART = {
    jaguatirica: ['jaguatirica-filhote', 'jaguatirica-adulto'], arara: ['arara-filhote', 'arara-adulto'],
    macaco: ['macaco-filhote', 'macaco-adulto'], beijaflor: ['beijaflor-filhote', 'beijaflor-adulto'], espirito: ['espirito-adulto', 'espirito-adulto'],
  };
  const $ = (id) => document.getElementById(id);
  let api = null, petShown = '', timer = 0, visible = false;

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

  const petList = () => {
    const owned = (api.pets() || []).filter((p) => p.id === 'onca' || PET_ART[p.id]);
    return owned.some((p) => p.id === 'onca') ? owned : [{ id: 'onca', adult: false }].concat(owned);
  };
  // bicho equipado no pedestal (tela inicial e loja); sem escolha, a onça
  function equippedPet() {
    const list = petList();
    return list.find((x) => x.id === api.homePet()) || list.find((x) => x.id === 'onca');
  }
  const petSrc = (p) => (p.id === 'onca' ? ONCA : 'assets/santuario/' + PET_ART[p.id][p.adult ? 1 : 0] + '.webp');
  const petHTML = (p) => '<i class="hm-shadow"></i><img class="hm-petimg' + (p.id === 'onca' ? ' onca' : p.id === 'espirito' ? '' : ' sheet') + '" data-pet="' + p.id + '" alt="" src="' + petSrc(p) + '">';
  function stepPet(dir) {
    const list = petList(); if (list.length < 2) return;
    const i = list.findIndex((p) => p.id === equippedPet().id);
    api.setHomePet(list[(i + dir + list.length) % list.length].id);
    paintPet();
  }
  function paintPet() {
    const p = equippedPet(), key = p.id + (p.adult ? ':a' : '');
    $('hmPetHit').disabled = petList().length < 2;
    if (key === petShown) return;
    petShown = key;
    $('hmPet').innerHTML = petHTML(p);
  }
  function clearPet() { petShown = ''; const box = $('hmPet'); if (box) box.innerHTML = ''; }

  function paintEnergy() {
    const e = api.energy();
    $('hmEnergy').hidden = !e;
    if (!e) return;
    $('hmEnergyN').textContent = e.n;
    $('hmEnergyT').textContent = e.t;
    fit($('hmEnergyN'), e.t ? 34 : 40);
  }

  function slot(id, label, badge, locked) {
    const b = $(id), t = b.querySelector('.hm-plaque');
    b.classList.toggle('locked', !!locked);
    b.setAttribute('aria-label', locked ? label + ': ' + locked : label);
    if (locked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    t.textContent = label; fit(t, 27);
    b.querySelector('.hm-dot').hidden = !badge || !!locked;
  }

  function offer(id, label, size) {
    const b = $(id), text = b.querySelector('.hm-plaque');
    b.setAttribute('aria-label', label.replace('\n', ''));
    text.textContent = label;
    fit(text, size);
  }

  // O aviso pode indicar uma obra anterior. A contagem é sempre do mundo atual.
  function templeProgress(save, service = root.LRRestaurar) {
    if (!service) return '';
    const s = service.status(save, service.world(save.unlocked || 1));
    return s.total ? s.done + '/' + s.total : '';
  }

  function paint() {
    if (!api || !visible) return;
    const s = api.state();
    const w = worldOf(s.level) + 1;
    const bg = $('hmBg');
    if (bg.dataset.w !== String(w)) { bg.dataset.w = w; bg.style.backgroundImage = 'url(' + BASE + 'fundo-' + w + '.webp)'; }
    const av = $('hmAvatar').firstChild;
    if (av.getAttribute('src') !== s.avatar) av.src = s.avatar;
    $('hmAvatar').setAttribute('aria-label', s.labels.profile);
    const coins = $('hmCoinsN'), blue = $('hmBlueN');
    coins.textContent = s.coins.toLocaleString(); fit(coins, 40);
    blue.textContent = s.blue.toLocaleString(); fit(blue, 40);
    $('hmCoins').setAttribute('aria-label', s.labels.coins + ': ' + s.coins);
    $('hmBlue').setAttribute('aria-label', s.labels.blue + ': ' + s.blue);
    $('hmEnergy').setAttribute('aria-label', s.labels.energy);
    $('hmGear').setAttribute('aria-label', s.labels.settings);
    paintEnergy();
    slot('hmHarvest', s.labels.harvest, s.badges.temple, s.locks.temple);
    slot('btnTemple', s.labels.sanctuary, s.badges.temple, s.locks.temple);
    offer('hmTicket', s.labels.ticket, 29);
    $('hmStarter').hidden = !s.showStarter;
    if (s.showStarter) offer('hmStarter', s.labels.starter, s.labels.starter.includes('\n') ? 22 : 26);
    const built = $('hmBuilt');
    built.textContent = s.templeProgress || '';
    built.hidden = !s.templeProgress;
    const play = $('btnPlay');
    play.innerHTML = '<span class="play-main">' + s.play + '</span>';
    fit(play.firstChild, 64);
    for (const [id, label, badge] of [['btnShop', s.labels.shop, false], ['btnMissions', s.labels.missions, s.badges.missions], ['btnRestore', s.labels.challenges, s.badges.chal],
      ['btnWeekly', root.LRRanking.title(), false], ['btnChallenges', s.labels.guild, false]]) {
      const b = $(id), t = b.querySelector('.hm-tab');
      b.setAttribute('aria-label', id === 'btnMissions' && s.templeProgress ? label + ' ' + s.templeProgress : label); t.textContent = label; fit(t, 26);
      b.querySelector('.hm-dot').hidden = !badge;
    }
    $('btnRestore').setAttribute('aria-disabled', String(s.locks.challenges));
    $('btnChallenges').setAttribute('aria-disabled', 'true');
    $('hmPetHit').setAttribute('aria-label', s.labels.pet);
    paintPet();
  }

  function show() {
    visible = true;
    paint(); layout(); paint();
    if (document.fonts?.status === 'loading') document.fonts.ready.then(paint);
    clearInterval(timer);
    timer = setInterval(() => { if ($('screen-menu').hidden) return hide(); paintEnergy(); }, 1000);
  }
  function hide() { visible = false; clearInterval(timer); timer = 0; clearPet(); guide(null); }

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
    on('btnShop', () => api.open('shop'));
    on('btnMissions', () => api.open('missions'));
    on('btnRestore', () => api.open('challenges'));
    on('btnWeekly', () => api.open('champions'));
    on('btnChallenges', () => api.open('guild'));
    on('hmPetHit', () => stepPet(1));
    root.addEventListener('resize', layout);
    // saiu da tela: tira o bicho; ele volta no próximo show() (pode ter mudado na loja)
    new MutationObserver(() => { if ($('screen-menu').hidden) hide(); }).observe($('screen-menu'), { attributes: true, attributeFilter: ['hidden'] });
  }

  root.LRHome = { init, show, hide, paint, layout, guide, available, worldOf, templeProgress, pets: petList, equippedPet, petHTML, stepPet };
  if (typeof module !== 'undefined' && module.exports) module.exports = { worldOf, templeProgress };
})(typeof window !== 'undefined' ? window : globalThis);

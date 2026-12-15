// Camada da Selva dentro da Home. Usa os botões, saldos e barra inferior que já estão lá.
(function (M) {
  'use strict';
  let active;
  const tr = key => M.translate(key, window.I18N?.lang || 'en');
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function image(path, className) {
    const img = new Image();
    img.className = className; img.draggable = false; img.alt = ''; img.src = path;
    return img;
  }

  async function open(ctx) {
    if (active) return false;
    const id = ctx.world || 1, base = 'assets/mundos/' + id + '/';
    const host = document.getElementById('screen-menu');
    const board = document.createElement('section');
    board.id = 'lrMapa';
    board.innerHTML = '<div class="wm-view"><div class="wm-scene"></div></div>' +
      '<div class="wm-header"><button class="sp-back" type="button"></button>' +
      '<div class="wm-name"><small></small><strong></strong></div></div>' +
      '<div class="wm-toast" role="status" hidden></div>' +
      '<div class="wm-load"><img src="assets/ui-lr/carregamento/logo-branco.svg" alt="Lost Relics"></div>';
    const top = host.querySelector('#hmTop'), bottom = host.querySelector('#hmBot');
    host.insertBefore(board, top);
    const q = sel => board.querySelector(sel), view = q('.wm-view'), scene = q('.wm-scene');
    const back = q('.sp-back'), tip = q('.wm-toast'), title = q('.wm-name strong');
    let w, cam, pos, focus, notice, busy = true, inside = false, resize, disposed = false;
    let dirty = false;
    const locked = new Map(), buttons = new Map(), save = ctx.getSave;
    const sound = () => ctx.sound?.play('click');
    function close() {
      if (disposed) return;
      disposed = true;
      clearTimeout(notice);
      resize?.disconnect();
      document.removeEventListener('keydown', escape);
      board.remove();
      active = null;
      ctx.close?.();
    }
    function escape(e) {
      if (!inside && e.key === 'Escape' && !document.querySelector('.modal:not([hidden])')) {
        e.preventDefault(); close();
      }
    }
    back.setAttribute('aria-label', ctx.T('close'));
    back.onclick = () => { sound(); close(); };
    document.addEventListener('keydown', escape);
    active = { close, refresh, openArea };
    function message(text, area) {
      clearTimeout(notice);
      tip.replaceChildren();
      if (area) {
        const name = document.createElement('strong');
        name.textContent = tr(area.nome_chave);
        tip.append(name);
      }
      tip.append(text); tip.hidden = false;
      notice = setTimeout(() => { tip.hidden = true; }, 2200);
    }
    function paint(next, animated = false) {
      pos = next;
      scene.style.transition = animated && !calm() ? 'transform 460ms cubic-bezier(.25,.8,.25,1)' : 'none';
      scene.style.transform = 'translate3d(' + next.x + 'px,' + next.y + 'px,0) scale(' + next.s + ')';
    }
    function name(a) {
      title.textContent = tr(a.nome_chave);
      title.style.fontSize = '';
      // O scrollWidth de texto centralizado só contabiliza o excesso à direita.
      let size = parseFloat(getComputedStyle(title).fontSize);
      while (title.clientWidth && title.scrollWidth > title.clientWidth && size > 11) {
        size -= .5;
        title.style.fontSize = size + 'px';
      }
    }
    function layout() {
      pointers.clear();
      const box = board.getBoundingClientRect();
      const topH = Math.max(0, Math.round(top.getBoundingClientRect().bottom - box.top));
      const botH = Math.max(0, Math.round(box.bottom - bottom.getBoundingClientRect().top));
      board.style.setProperty('--wm-top', topH + 'px');
      board.style.setProperty('--wm-bottom', botH + 'px');
      if (!w || !view.clientWidth || !view.clientHeight) return;
      const headH = q('.wm-header')?.offsetHeight || 54;
      cam = M.camera(w, view.clientWidth, view.clientHeight, { top: topH + headH, bottom: botH });
      name(focus);
      paint(cam.focus(focus, false));
    }
    function cover(a) {
      const cloud = image(base + a.nevoa, 'wm-fog'), lock = image(base + w.icones.cadeado, 'wm-lock');
      lock.style.left = a.cadeado[0] + 'px'; lock.style.top = a.cadeado[1] + 'px';
      lock.style.width = w.icones.cadeado_largura_no_mapa + 'px';
      cloud.dataset.area = lock.dataset.area = a.id;
      scene.append(cloud, lock);
      locked.set(a.id, { cloud, lock });
    }
    async function reveal(id) {
      const pair = locked.get(id);
      if (!pair) return;
      if (!calm()) {
        pair.cloud.classList.add('wm-clear');
        pair.lock.classList.add('wm-hop');
        await delay(810);
      }
      pair.cloud.remove(); pair.lock.remove(); locked.delete(id);
    }
    async function refresh() {
      if (!w || disposed || inside) return;
      if (busy) { dirty = true; return; }
      dirty = false;
      busy = true;
      const s = save(), key = id + ':seen';
      if (M.migrate(s, w)) ctx.persist();
      focus = M.current(s, w);
      name(focus);
      paint(cam.focus(focus, false), true);
      for (const a of w.areas) {
        buttons.get(a.id).setAttribute('aria-label', tr(a.nome_chave) +
          (a.id > focus.id ? ', ' + tr('locked') : ''));
      }
      for (const a of [...w.areas].reverse()) {
        if (a.id > focus.id && !locked.has(a.id)) cover(a);
      }
      for (const a of w.areas) {
        if (a.id > focus.id || disposed) break;
        if (!locked.has(a.id)) continue;
        await delay(calm() ? 0 : 450);
        if (disposed) return;
        await reveal(a.id);
        if (disposed || save() !== s) break;
        s.areaProgress[key] = a.id;
        ctx.persist();
      }
      busy = false;
      if (!disposed && (dirty || save() !== s || M.current(save(), w) !== focus)) refresh();
    }

    function mountChest(a, slot, progress, notify) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'wm-chest';
      btn.setAttribute('aria-label', tr('chest'));
      btn.append(image(base + w.icones.bau_area, ''));
      slot.replaceChildren(btn);
      if (save().areaProgress?.[a.key + ':chest']) btn.classList.add('claimed');
      btn.onclick = () => {
        const state = progress();
        if (state.busy) return;
        sound();
        if (state.done < a.construcoes) return notify(state.done + '/' + a.construcoes);
        if (save().areaProgress?.[a.key + ':chest']) return notify(tr('claimed'));
        const award = M.claim(save(), w, a.id);
        if (!award) return notify(tr('soon'));
        btn.disabled = true;
        const from = btn.getBoundingClientRect();
        ctx.persist();
        // Os dois saldos da Home reaparecem no mapa ao fechar a tela da obra.
        ctx.closeArea();
        if (award.coins) ctx.gain('coins', award.coins, from, 220);
        if (award.blue) ctx.gain('blue', award.blue, from, award.coins ? 550 : 220);
      };
    }
    async function openArea(areaId) {
      if (busy || inside || disposed) return false;
      const a = w.areas[areaId - 1];
      if (!a) return false;
      sound();
      if (a.id > M.current(save(), w).id) { message(tr('locked'), a); return false; }
      busy = true; tip.hidden = true;
      name(a);
      paint(cam.focus(a, true), true);
      await delay(calm() ? 0 : 475);
      if (disposed) return false;
      if (!a.templo && !ctx.areaScreens?.[a.key]) {
        message(tr('soon'), a);
        await delay(1000);
        if (disposed) return false;
        name(focus); paint(cam.focus(focus, false), true);
        await delay(calm() ? 0 : 465);
        busy = false;
        if (dirty) refresh();
        return false;
      }
      const screen = a.templo ? ctx.openTemple : ctx.areaScreens[a.key];
      inside = true; busy = false;
      const returned = () => { inside = false; refresh(); };
      const opened = screen(a, {
        close: returned,
        mountChest: (...args) => mountChest(a, ...args),
        built: piece => {
          if (!M.build(save(), w, a.id, piece)) return false;
          ctx.persist(); return true;
        },
      });
      if (opened === false) returned();
      return opened !== false;
    }

    // Unificar toque, arraste e pinça. Reancorar ao trocar o número de dedos evita saltos.
    const pointers = new Map();
    const point = e => {
      const r = view.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    let start, origin, tap;
    function anchor() { start = M.gesture([...pointers.values()]); origin = pos; }
    view.onpointerdown = e => {
      if (busy || inside || e.button !== 0 || pointers.size >= 2) return;
      view.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, point(e));
      tap = pointers.size === 1;
      anchor();
    };
    view.onpointermove = e => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, point(e));
      const now = M.gesture([...pointers.values()]);
      if (tap && Math.hypot(now.x - start.x, now.y - start.y) < 7) return;
      tap = false;
      paint(cam.move(origin, start, now));
    };
    view.onpointerup = view.onpointercancel = view.onlostpointercapture = e => {
      if (!pointers.delete(e.pointerId)) return;
      const p = point(e);
      if (pointers.size) { tap = false; anchor(); return; }
      if (tap && e.type === 'pointerup' && Math.hypot(p.x - start.x, p.y - start.y) < 7) {
        const a = M.target(w, (p.x - pos.x) / pos.s, (p.y - pos.y) / pos.s);
        if (a) openArea(a.id);
      }
    };
    view.onwheel = e => {
      e.preventDefault();
      if (busy || inside || pointers.size) return;
      const p = point(e);
      paint(cam.move(pos, { ...p, distance: 1 }, { ...p, distance: Math.exp(-e.deltaY * .002) }));
    };
    try {
      layout();
      const response = await fetch(base + 'config.json');
      if (!response.ok) throw Error('config.json');
      if (disposed) return false;
      w = M.world(await response.json(), window.LR_RESTAURAR_DATA);
      if (disposed) return false;
      if (w.mundo !== id) throw Error('mundo');
      if (M.migrate(save(), w)) ctx.persist();
      focus = M.current(save(), w);
      board.style.backgroundColor = w.mapa.cor_fora_do_mapa;
      q('.wm-name small').textContent = tr(w.nome_chave);
      scene.style.width = w.mapa.largura + 'px';
      scene.style.height = w.mapa.altura + 'px';
      scene.append(image(base + w.mapa.arquivo, 'wm-base'));
      const seen = save().areaProgress[id + ':seen'];
      for (const a of [...w.areas].reverse()) if (a.id > seen) cover(a);
      for (const a of w.areas) {
        const btn = document.createElement('button'), [l, t, r, b] = a.caixa;
        btn.className = 'wm-hit'; btn.type = 'button';
        btn.style.cssText = 'left:' + l + 'px;top:' + t + 'px;width:' + (r-l) + 'px;height:' + (b-t) + 'px';
        btn.onclick = e => { if (!e.detail) openArea(a.id); };
        scene.append(btn); buttons.set(a.id, btn);
      }
      await Promise.all([...scene.querySelectorAll('img')].map(img => img.decode()));
      // O atalho pode terminar de ler os PNGs antes de a Home sair da tela de carga.
      while (!disposed && (!board.clientWidth || !board.clientHeight || document.getElementById('loading'))) {
        await new Promise(requestAnimationFrame);
      }
      if (disposed) return false;
      document.fonts?.ready.then(() => { if (!disposed) name(focus); });
      layout();
      if (!cam) throw Error('viewport');
      let size = [board.clientWidth, board.clientHeight];
      resize = new ResizeObserver(() => {
        if (size[0] === board.clientWidth && size[1] === board.clientHeight) return;
        size = [board.clientWidth, board.clientHeight];
        layout();
      });
      resize.observe(board);
      q('.wm-load').remove();
      busy = false;
      await refresh();
      return !disposed;
    } catch (e) {
      if (disposed) return false;
      console.error('LRMapa', e);
      const retry = document.createElement('button');
      retry.type = 'button'; retry.textContent = tr('retry');
      retry.onclick = () => { close(); open(ctx); };
      q('.wm-load')?.replaceChildren(retry);
      return false;
    }
  }
  Object.assign(M, {
    open, close: () => active?.close(), isOpen: () => !!active,
    openArea: id => active?.openArea(id), refresh: () => active?.refresh(),
  });
})(window.LRMapa);

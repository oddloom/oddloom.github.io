// Camada do Mapa Único da Selva dentro da Home. Usa os botões, saldos e barra inferior que já estão lá.
(function (M) {
  'use strict';
  let active;
  const langOf = () => window.I18N?.lang || 'en';
  const tr = key => M.translate(key, langOf());
  const trR = (key, vars) => {
    const STR = window.LRRestaurar?.STR;
    const L = langOf();
    let s = (STR && ((STR[L] && STR[L][key]) || STR.en?.[key])) || key;
    for (const k in vars || {}) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  };
  const fmtNum = n => (window.I18N?.num ? window.I18N.num(n) : Number(n || 0).toLocaleString());
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const whole = v => Math.max(0, Math.floor(+v || 0));

  function image(path, className) {
    const img = new Image();
    img.className = className; img.draggable = false; img.alt = ''; img.src = path;
    return img;
  }
  function fitText(el, max) {
    if (!el) return;
    let s = max; el.style.fontSize = s + 'px';
    for (let n = 0; n < 16 && el.clientWidth && el.scrollWidth > el.clientWidth + 1 && s > 8; n++) {
      s *= 0.92;
      el.style.fontSize = s.toFixed(1) + 'px';
    }
  }
  function gainLayer() {
    let l = document.getElementById('gainLayer');
    if (!l) {
      l = document.createElement('div');
      l.id = 'gainLayer';
      l.setAttribute('aria-hidden', 'true');
      l.innerHTML = '<div class="gain-pills"></div>';
      document.body.appendChild(l);
    }
    return l;
  }

  async function open(ctx, previous = null) {
    window.LRTransicaoArea?.carregar();
    if (active) return false;
    const id = ctx.world || 1, base = 'assets/mundos/' + id + '/', hasSea = (id === 1 || id === 2 || id === 3);
    const host = document.getElementById('screen-menu');
    const board = document.createElement('section');
    board.id = 'lrMapa';
    board.innerHTML =
      '<div class="wm-view"><div class="wm-scene">' +
        '<div class="wm-pieces"></div>' +
        '<canvas class="wm-fx" aria-hidden="true"></canvas>' +
        '<div class="wm-beacon" hidden></div>' +
        '<div class="wm-beacon wm-beacon-b" hidden></div>' +
        '<div class="wm-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
        '<div class="wm-anchor" hidden></div>' +
      '</div></div>' +
      '<div class="wm-top-ui">' +
        '<div class="rk-hud"><div class="rk-saldo rk-blue wm-blue-pill" role="status"><b id="wmBlueN">0</b></div>' +
        '<button class="rk-x wm-close" type="button"></button></div>' +
      '</div>' +
      '<div class="wm-toast" role="status" hidden></div>' +
      '<div class="wm-load"><img src="assets/ui-lr/carregamento/logo-branco.svg" alt="Lost Relics"></div>';
    const top = host.querySelector('#hmTop'), bottom = host.querySelector('#hmBot');
    host.classList.add('mapa-open');
    host.insertBefore(board, top);
    const q = sel => board.querySelector(sel), view = q('.wm-view'), scene = q('.wm-scene');
    const piecesLayer = q('.wm-pieces'), fxCanvas = q('.wm-fx'), beacon = q('.wm-beacon'), beaconB = q('.wm-beacon-b'), dotsEl = q('.wm-dots');
    if(previous){
      previous.inert=true;
      previous.style.zIndex='21';
      previous.setAttribute('aria-hidden','true');
      board.append(previous);
    }
    const anchorEl = q('.wm-anchor'), topUi = q('.wm-top-ui'), bluePill = q('.wm-blue-pill'), bluePillN = q('#wmBlueN');
    const closeBtn = q('.wm-close'), tip = q('.wm-toast');
    let w, cam, pos, focus, notice, busy = true, inside = false, building = false, resize, disposed = false;
    let dirty = false, selectedArea = null, panelUi = null, shownDone = 0;
    let fxCtx = null, fxRaf = 0, fxLastT = 0, waterIv = 0, PS = [];
    const timers = new Set();
    const locked = new Map(), buttons = new Map(), areaLayers = new Map(), waterSources = new Map(), save = ctx.getSave;
    const sound = () => ctx.sound?.play('click');
    const sfx = () => window.LRRestaurar?.sfx;
    const hudArt = () => window.LR_RESTAURAR_DATA?.hud || {
      placa: { src: 'assets/restaurar/hud/placa.webp', size: [1536, 1024] },
      barra: { src: 'assets/restaurar/hud/barra.webp', size: [2172, 724] },
      icone: { src: 'assets/restaurar/hud/icone.webp', size: [1254, 1254] },
      diamante: { src: 'assets/restaurar/hud/diamante.webp', size: [1056, 907] },
    };

    function later(fn, ms) {
      const t = setTimeout(() => { timers.delete(t); if (!disposed) fn(); }, ms);
      timers.add(t);
      return t;
    }
    const wait = ms => new Promise(res => later(res, ms));

    function nextWorld() {
      if(disposed || id>=5)return;
      const outgoing=calm()?null:view;
      close(true);
      open({...ctx,world:id+1},outgoing);
    }
    function close(changing = false) {
      if (disposed) return;
      disposed = true;
      clearTimeout(notice);
      timers.forEach(clearTimeout); timers.clear();
      window.LRBauArea?.close();
      if (waterIv) { clearInterval(waterIv); waterIv = 0; }
      if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = 0; }
      resize?.disconnect();
      document.removeEventListener('keydown', escape);
      host.classList.remove('mapa-open');
      board.remove();
      active = null;
      if(changing!==true)ctx.close?.();
    }
    function handleBack() {
      if (disposed) return false;
      if (window.LRBauArea?.active()) { LRBauArea.skip(); return true; } // voltar pula/fecha a abertura do baú
      if (building || (busy && w && !q('.wm-load'))) return true; // aguarda fim da animação de obra
      if (selectedArea) { closePanel(true); return true; }
      close();
      return true;
    }
    function escape(e) {
      if (!inside && e.key === 'Escape' && !document.querySelector('.modal:not([hidden])')) {
        e.preventDefault();
        handleBack();
      }
    }
    closeBtn.setAttribute('aria-label', ctx.T('close'));
    closeBtn.onclick = () => { sound(); handleBack(); };
    document.addEventListener('keydown', escape);
    active = {
      close, handleBack, refresh, openArea,
      _state: () => ({
        open: !disposed, busy, building,
        selectedArea: selectedArea?.id || null,
        focus: focus?.id || null,
        pos: pos ? { ...pos } : null,
      }),
    };

    function message(text, area) {
      clearTimeout(notice);
      tip.replaceChildren();
      if (area) {
        const strong = document.createElement('strong');
        strong.textContent = tr(area.nome_chave);
        tip.append(strong);
      }
      tip.append(text);
      tip.hidden = false;
      if(!calm())tip.animate([{opacity:0},{opacity:1}],{duration:450,easing:'ease-out'});
      notice = setTimeout(() => { tip.hidden = true; }, 2200);
    }
    function areaDone(a) {
      message(M.doneText(a,langOf()),a);
    }
    function syncBlueHud(val) {
      const n = val == null ? whole(save().blue) : whole(val);
      if (bluePillN) {
        const txt = fmtNum(n);
        bluePillN.textContent = txt;
        bluePillN.style.fontSize = txt.length > 7 ? (27 / txt.length) + 'cqw' : '';
      }
      if (bluePill) bluePill.setAttribute('aria-label', ctx.T('blue.name') + ': ' + n);
    }
    function paint(next, animated = false) {
      pos = next;
      const invS = Math.max(0.72, Math.min(1.6, 1 / Math.max(0.25, next.s)));
      scene.style.setProperty('--wm-inv-s', invS.toFixed(4));
      scene.style.transition = animated && !calm() ? 'transform 460ms cubic-bezier(.25,.8,.25,1)' : 'none';
      scene.style.transform = 'translate3d(' + next.x + 'px,' + next.y + 'px,0) scale(' + next.s + ')';
      // Se o WebView atrasar a pintura da camada ampliada, o fundo parado mostra a própria arte (nunca o verde vazio).
      if (!hasSea) {
        view.style.backgroundSize = (w.mapa.largura * next.s) + 'px ' + (w.mapa.altura * next.s) + 'px';
        view.style.backgroundPosition = next.x + 'px ' + next.y + 'px';
      }
    }
    // ---------- partículas no canvas nativo 1024x1536 do mapa ----------
    function fxLoop() {
      fxRaf = 0;
      if (disposed || !fxCtx) return;
      const W = w.mapa.largura, H = w.mapa.altura;
      fxCtx.clearRect(0, 0, W, H);
      const now = performance.now();
      const f = fxLastT ? Math.max(0.25, Math.min(3, (now - fxLastT) / 16.667)) : 1;
      fxLastT = now;
      PS = PS.filter(p => now - p.t0 < p.life);
      const c = fxCtx;
      for (const p of PS) {
        if (now < p.t0) continue;
        const k = (now - p.t0) / p.life;
        p.vy += p.g * f; p.x += p.vx * f; p.y += p.vy * f;
        const a = 1 - k;
        if (p.kind === 'dust') {
          const r = p.r * (1 + k * 2.1);
          const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          gr.addColorStop(0, 'rgba(215,186,138,' + (0.62 * a) + ')');
          gr.addColorStop(1, 'rgba(215,186,138,0)');
          c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
        } else if (p.kind === 'puff') {
          const r = p.r * (0.5 + Math.pow(k, 0.45) * 1.05);
          const al = k < 0.16 ? k / 0.16 : Math.pow(1 - (k - 0.16) / 0.84, 1.4);
          const gr = c.createRadialGradient(p.x - r * 0.2, p.y - r * 0.25, 0, p.x, p.y, r);
          gr.addColorStop(0, 'rgba(250,238,215,' + (0.85 * al) + ')');
          gr.addColorStop(0.55, 'rgba(222,200,165,' + (0.65 * al) + ')');
          gr.addColorStop(1, 'rgba(200,175,135,0)');
          c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
        } else if (p.kind === 'leaf') {
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot += p.vr * f);
          c.fillStyle = 'rgba(' + p.col + ',' + a + ')';
          c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.45, 0, 0, 7); c.fill();
          c.restore();
        } else if (p.kind === 'stone') {
          if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; }
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot += p.vr * 0.5 * f);
          c.fillStyle = 'rgba(' + p.sh + ',' + (p.sh - 8) + ',' + (p.sh - 24) + ',' + Math.min(1, a * 1.6) + ')';
          c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.8);
          c.restore();
        } else if (p.kind === 'plank') {
          if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; }
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot += p.vr * 0.4 * f);
          c.fillStyle = 'rgba(196,128,52,' + Math.min(1, a * 1.5) + ')';
          c.fillRect(-p.r, -p.r * 0.22, p.r * 2, p.r * 0.44);
          c.restore();
        } else if (p.kind === 'spark') {
          c.save(); c.globalCompositeOperation = 'lighter';
          const s = p.r * (1 - k * 0.45);
          c.fillStyle = 'rgba(255,222,102,' + a + ')';
          c.translate(p.x, p.y); c.rotate(p.rot);
          c.fillRect(-s, -s * 0.2, s * 2, s * 0.4);
          c.fillRect(-s * 0.2, -s, s * 0.4, s * 2);
          c.restore();
        } else if (p.kind === 'glow') {
          const r = p.r * (0.6 + k * 0.75);
          const al = k < 0.28 ? k / 0.28 : (1 - k) / 0.72;
          const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          gr.addColorStop(0, 'rgba(255,232,140,' + (0.78 * al) + ')');
          gr.addColorStop(0.45, 'rgba(255,204,70,' + (0.3 * al) + ')');
          gr.addColorStop(1, 'rgba(255,204,70,0)');
          c.save(); c.globalCompositeOperation = 'lighter';
          c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
          c.restore();
        } else if (p.kind === 'jet') {
          // Acelera na queda; o traço acompanha a curva e engrossa junto com o fio.
          const head = Math.pow(k, 1.55), tail = Math.max(0, head - 0.07 - 0.2 * k);
          c.lineCap = 'round';
          c.strokeStyle = 'rgba(255,255,255,' + (0.85 * Math.min(1, k / 0.12, (1 - k) / 0.1)) + ')';
          c.lineWidth = p.r * (0.7 + head * 0.9);
          c.beginPath();
          for (let i = 0; i <= 4; i++) {
            const v = tail + (head - tail) * i / 4;
            const half = 1.5 + 2.5 * Math.pow(v, 1.1);
            c.lineTo(jetX(v) + p.off * half, JET.y0 + (JET.y1 - JET.y0) * v);
          }
          c.stroke();
        } else if (p.kind === 'drop') {
          c.fillStyle = 'rgba(138,230,255,' + a + ')';
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
          if (p.y > p.floor) { p.vy *= -0.2; p.y = p.floor; }
        } else if (p.kind === 'ring') {
          const r = p.r * (1 + k * 2.2);
          c.strokeStyle = 'rgba(210,250,255,' + (0.68 * a) + ')';
          c.lineWidth = 2.2 * (1 - k) + 0.6;
          c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.36, 0, 0, 7); c.stroke();
        }
      }
      if (PS.length) fxRaf = requestAnimationFrame(fxLoop); else fxLastT = 0;
    }
    function fxKick() { if (!fxRaf && !disposed && fxCtx) fxRaf = requestAnimationFrame(fxLoop); }
    function fxPush(p) { if (calm()) return; PS.push(p); fxKick(); }
    function fxBurst(kind, n, o) {
      if (calm()) return;
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        const ang = rnd(o.a0 ?? 0, o.a1 ?? 6.28), sp = rnd(o.s0, o.s1);
        PS.push({
          kind, t0, life: rnd(o.l0, o.l1),
          x: o.x + rnd(-o.dx, o.dx), y: o.y + rnd(-(o.dy || 0), o.dy || 0),
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
          g: o.g || 0, r: rnd(o.r0, o.r1),
          rot: rnd(0, 6), vr: rnd(-0.2, 0.2),
          floor: o.floor || 1e9, sh: Math.round(rnd(150, 200)),
          col: ['70,150,50', '110,180,60', '60,120,40'][i % 3],
        });
      }
      fxKick();
    }
    // Fio d'água da fonte: sai da boca da onça e cai em arco na bacia (coordenadas do mapa, iguais às da arte fonte_5).
    const JET = { x0: 475.8, y0: 1258.6, x1: 482.5, y1: 1294 };
    const jetX = v => JET.x0 + (JET.x1 - JET.x0) * Math.pow(v, 0.62);
    function startWaterFx(areaId, pieceCfg) {
      if (calm() || !pieceCfg) return;
      const key = areaId + ':' + pieceCfg.id;
      if (!waterSources.has(key)) waterSources.set(key, pieceCfg);
      if (waterIv) return;
      waterIv = setInterval(() => {
        if (disposed || document.hidden || !waterSources.size) return;
        const t0 = performance.now();
        for (const cfg of waterSources.values()) {
          if (cfg.id === 'fonte') {
            // Brilhos que escorrem por dentro do fio, da boca até a bacia
            for (let i = 0; i < 2; i++) PS.push({ kind: 'jet', t0: t0 + i * 120, life: 520, off: rnd(-0.55, 0.55), x: 0, y: 0, vx: 0, vy: 0, g: 0, r: rnd(0.75, 1.15) });
            // Respingo baixo e anéis só onde o fio toca a água
            PS.push({ kind: 'drop', t0, life: rnd(260, 380), x: JET.x1 + rnd(-3, 3), y: JET.y1, vx: rnd(-0.5, 0.5), vy: rnd(-0.75, -0.35), g: 0.09, r: rnd(0.9, 1.5), rot: 0, vr: 0, floor: JET.y1 + 1 });
            if (Math.random() < 0.5) {
              PS.push({ kind: 'ring', t0, life: 1000, x: JET.x1, y: JET.y1 + 1, vx: 0, vy: 0, g: 0, r: rnd(5, 8), rot: 0, vr: 0, floor: 1e9 });
            }
          } else if (cfg.id === 'lago') {
            const sx = cfg.centro[0], sy = cfg.centro[1];
            const bw = cfg.caixa[2] - cfg.caixa[0];
            if (Math.random() < 0.55) {
              PS.push({ kind: 'ring', t0, life: 1050, x: sx + rnd(-bw * 0.28, bw * 0.28), y: sy + rnd(-8, 10), vx: 0, vy: 0, g: 0, r: rnd(8, 13), rot: 0, vr: 0, floor: 1e9 });
            }
            if (Math.random() < 0.45) {
              PS.push({ kind: 'drop', t0, life: rnd(320, 520), x: sx + rnd(-22, 22), y: cfg.caixa[1] + 6, vx: rnd(-0.8, 0.8), vy: rnd(-1.6, -0.5), g: 0.14, r: rnd(1.8, 3.0), rot: 0, vr: 0, floor: sy + 10 });
            }
          }
        }
        fxKick();
      }, 240);
    }

    // ---------- camadas das peças do Mapa Único (Áreas com arte alinhada) ----------
    function buildPieceLayers() {
      for (const a of w.areas) {
        if (!a.mapa_unico?.pecas) continue;
        const list = a.mapa_unico.pecas.map((cfg, idx) => {
          const wrap = document.createElement('div');
          wrap.className = 'wm-piece';
          wrap.dataset.area = a.id;
          wrap.dataset.piece = cfg.id;
          // Áreas mais ao sul ficam à frente em perspectiva; dentro da área segue estritamente cfg.z.
          wrap.style.zIndex = String((20 - a.id) * 10 + (cfg.z || (idx + 1)));
          const ox = ((cfg.caixa[0] + cfg.caixa[2]) / 2).toFixed(1) + 'px';
          const oy = cfg.caixa[3].toFixed(1) + 'px';
          // Índices 0..3 correspondem às etapas visuais _2, _3, _4, _5 (antes da compra aparece a base do mapa).
          const imgs = [1, 2, 3, 4].map(stIdx => {
            const im = new Image();
            im.alt = ''; im.draggable = false; im.decoding = 'async';
            place(im,cfg.caixa); im.style.transformOrigin='50% 100%';
            im.dataset.src = base + cfg.etapas[stIdx];
            wrap.append(im);
            return im;
          });
          piecesLayer.append(wrap);
          return { cfg, idx, wrap, imgs, loadedAll: false, shine: null };
        });
        areaLayers.set(a.id, list);
      }
    }
    function loadPieceImg(im) {
      if (!im.getAttribute('src')) im.src = im.dataset.src;
      return im;
    }
    function preloadPiece(areaId, idx) {
      const list = areaLayers.get(areaId);
      const item = list && list[idx];
      if (!item || item.loadedAll) return;
      item.imgs.forEach(loadPieceImg);
      item.loadedAll = true;
    }
    function syncPieces() {
      const s = save();
      const pendingDecode = [];
      for (const a of w.areas) {
        const list = areaLayers.get(a.id);
        if (!list) continue;
        const st = window.LRRestaurar && a.templo ? window.LRRestaurar.status(s, a.templo) : null;
        list.forEach((item, idx) => {
          const done = st ? (st.stages[idx] >= 5) : false;
          const finalImg = item.imgs[3]; // _5
          if (done) {
            loadPieceImg(finalImg);
            item.imgs.forEach((im, k) => { im.style.opacity = k === 3 ? '1' : '0'; });
            if (finalImg.decode) pendingDecode.push(finalImg.decode().catch(() => {}));
            if (item.cfg.id === 'fonte' || item.cfg.id === 'lago') startWaterFx(a.id, item.cfg);
          } else {
            item.imgs.forEach(im => { im.style.opacity = '0'; });
          }
        });
      }
      return pendingDecode;
    }

    // ---------- gasto animado de diamantes azuis (sai do saldo #hmBlue -> peça no mapa) ----------
    function pieceScreenPoint(pieceCfg) {
      const vr = view.getBoundingClientRect();
      return {
        x: vr.left + pos.x + pieceCfg.centro[0] * pos.s,
        y: vr.top + pos.y + pieceCfg.centro[1] * pos.s,
      };
    }
    function spendBlueFx(cost, beforeBlue, afterBlue, targetPt) {
      const blueBtn = bluePill || document.getElementById('hmBlue');
      const blueNum = bluePillN || document.getElementById('hmBlueN');
      const br = blueBtn && blueBtn.getBoundingClientRect();
      const srcImg = hudArt().diamante.src;
      const finishHud = () => {
        syncBlueHud(afterBlue);
        const hmN = document.getElementById('hmBlueN');
        if (hmN) hmN.textContent = fmtNum(afterBlue);
        if (!building && !calm() && ctx.paintHud) ctx.paintHud();
      };
      if (!br || !br.width || calm()) {
        finishHud();
        return;
      }
      const sx = br.left + br.width * 0.28, sy = br.top + br.height * 0.5;
      const tx = targetPt ? targetPt.x : window.innerWidth / 2;
      const ty = targetPt ? targetPt.y : window.innerHeight * 0.52;
      const layer = gainLayer();
      // Chip "-N" abaixo do saldo azul no topo do mapa
      const chip = document.createElement('span');
      chip.className = 'gain-delta blue minus';
      chip.innerHTML = '<img alt="" src="' + srcImg + '"><b>−' + fmtNum(cost) + '</b>';
      chip.style.left = Math.max(48, Math.min(window.innerWidth - 48, br.left + br.width / 2)) + 'px';
      chip.style.top = (br.bottom + 4) + 'px';
      layer.appendChild(chip);
      later(() => chip.remove(), 1450);

      syncBlueHud(beforeBlue);
      if (blueBtn.animate) {
        blueBtn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.91)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
      }
      const k = Math.max(1, Math.min(5, cost));
      let landed = 0;
      for (let i = 0; i < k; i++) {
        const f = document.createElement('img');
        f.className = 'gain-fly blue'; f.alt = ''; f.src = srcImg;
        layer.appendChild(f);
        const mx = (sx + tx) / 2 + (i - (k - 1) / 2) * 24;
        const my = Math.min(sy, ty) - 24 + Math.abs(i - (k - 1) / 2) * 14;
        const at = (x, y, s) => 'translate(' + (x - 16).toFixed(1) + 'px,' + (y - 16).toFixed(1) + 'px) scale(' + s + ')';
        const doneOne = () => {
          if (!f.isConnected) return;
          f.remove();
          landed++;
          const cur = Math.round(beforeBlue - (beforeBlue - afterBlue) * (landed / k));
          if (blueNum) blueNum.textContent = fmtNum(Math.max(afterBlue, cur));
          if (landed >= k) finishHud();
        };
        if (!f.animate) { doneOne(); continue; }
        const an = f.animate([
          { transform: at(sx, sy, 0.85), opacity: 0.2 },
          { transform: at(mx, my, 1.15), opacity: 1, offset: 0.42 },
          { transform: at(tx, ty, 0.55), opacity: 0.95 },
        ], { duration: 540, delay: i * 65, easing: 'cubic-bezier(.4,.05,.35,1)', fill: 'both' });
        an.onfinish = doneOne;
        later(doneOne, 820 + i * 65);
      }
      later(finishHud, 950 + k * 65);
    }

    // ---------- botão Restaurar ancorado acima da obra ----------
    function panelTopReserve() {
      return Math.max(58, (topUi?.offsetHeight || 96) + 8);
    }
    function focusAreaWithPanel(a, animated) {
      // Enquadra a área e o espaço logo acima da próxima obra (onde o botão Restaurar fica ancorado), aproveitando ao máximo a tela.
      const vw = view.clientWidth || 360, vh = view.clientHeight || 640;
      const minScale = Math.max(vw / w.mapa.largura, vh / w.mapa.altura);
      const st = window.LRRestaurar && a.templo ? window.LRRestaurar.status(save(), a.templo) : null;
      const nextCfg = st && st.next >= 0 && a.mapa_unico ? a.mapa_unico.pecas[st.next] : null;
      const topReserve = panelTopReserve();
      const box = nextCfg
        ? [
            Math.min(a.caixa[0], nextCfg.caixa[0] - 40),
            Math.max(0, Math.min(a.caixa[1], nextCfg.caixa[1] - 210)),
            Math.max(a.caixa[2], nextCfg.caixa[2] + 40),
            a.caixa[3],
          ]
        : a.caixa;
      const areaW = box[2] - box[0];
      const fitWidthZ = (vw * 0.95) / (areaW * minScale);
      const capZ = areaW < 460 ? 1.75 : 1.5;
      const wantZ = Math.max(1.18, Math.min(capZ, fitWidthZ));
      paint(cam.focusBox(box, { top: topReserve, fill: 0.9, z: wantZ }), animated);
    }
    function positionAnchor(pieceCfg) {
      if (!pieceCfg) return;
      const cx = Math.max(110, Math.min(w.mapa.largura - 110, pieceCfg.centro[0]));
      const topY = Math.max(90, pieceCfg.caixa[1] - 10);
      anchorEl.style.left = cx + 'px';
      anchorEl.style.top = topY + 'px';
    }
    function updateBeacon(a) {
      if (!a || !a.mapa_unico || building) { beacon.hidden = true; beaconB.hidden = true; return; }
      const st = window.LRRestaurar.status(save(), a.templo);
      const piece = st.next >= 0 ? a.mapa_unico.pecas[st.next] : null;
      if (!piece) { beacon.hidden = true; beaconB.hidden = true; return; }
      const [x1, y1, x2, y2] = piece.caixa, pw = x2 - x1, ph = y2 - y1;
      if (pw > ph * 2.5) {
        const d = Math.max(92, Math.min(156, ph * 1.15));
        beacon.style.left = (x1 + pw * 0.16) + 'px'; beacon.style.top = piece.centro[1] + 'px';
        beacon.style.width = d + 'px'; beacon.style.height = d + 'px'; beacon.hidden = false;
        beaconB.style.left = (x2 - pw * 0.16) + 'px'; beaconB.style.top = piece.centro[1] + 'px';
        beaconB.style.width = d + 'px'; beaconB.style.height = d + 'px'; beaconB.hidden = false;
        return;
      }
      const bw = Math.max(84, Math.min(240, pw * 0.72));
      const bh = Math.max(84, Math.min(200, ph * 0.72));
      beacon.style.left = piece.centro[0] + 'px';
      beacon.style.top = piece.centro[1] + 'px';
      beacon.style.width = bw + 'px';
      beacon.style.height = bh + 'px';
      beacon.hidden = false;
      beaconB.hidden = true;
    }
    function ensurePanelDom() {
      if (panelUi) return panelUi;
      const HUD = hudArt();
      const vw = Math.min(board.clientWidth || 360, 420);
      const bw = Math.round(Math.min(152, Math.max(124, vw * 0.36)));
      const bh = Math.round(bw * HUD.placa.size[1] / HUD.placa.size[0]);
      anchorEl.innerHTML =
        '<span class="wm-part-tag"></span>' +
        '<button type="button" class="wm-plaque" style="width:' + bw + 'px;height:' + bh + 'px">' +
          '<img class="wm-plaque-bg" alt="" draggable="false" src="' + HUD.placa.src + '">' +
          '<span class="wm-go" style="top:' + (264 / 10.24) + '%;height:' + (257 / 10.24) + '%;font-size:' + (bw * 0.112).toFixed(1) + 'px"></span>' +
          '<span class="wm-cost" style="left:' + (310 / 15.36) + '%;width:' + (900 / 15.36) + '%;top:' + (547 / 10.24) + '%;height:' + (188 / 10.24) + '%;gap:' + (bw * 0.025).toFixed(1) + 'px">' +
            '<img alt="" draggable="false" src="' + HUD.diamante.src + '" style="height:' + (bh * 0.21).toFixed(1) + 'px">' +
            '<b style="font-size:' + (bw * 0.115).toFixed(1) + 'px">0</b></span>' +
        '</button>' +
        '<span class="wm-falta"><img alt="" draggable="false" src="' + HUD.diamante.src + '"><i></i></span>';

      const ui = {
        bw,
        partTag: anchorEl.querySelector('.wm-part-tag'),
        plaque: anchorEl.querySelector('.wm-plaque'),
        go: anchorEl.querySelector('.wm-go'),
        costB: anchorEl.querySelector('.wm-cost b'),
        faltaI: anchorEl.querySelector('.wm-falta i'),
      };
      ui.plaque.onpointerdown = e => e.stopPropagation();
      ui.plaque.onclick = e => { e.stopPropagation(); onBuyNext(); };
      panelUi = ui;
      return ui;
    }
    function renderPanel(a) {
      if (!a || !a.mapa_unico) return;
      const ui = ensurePanelDom();
      const s = save();
      syncBlueHud(s.blue);
      const st = window.LRRestaurar.status(s, a.templo);
      shownDone = st.done;
      const nextCfg = st.next >= 0 ? a.mapa_unico.pecas[st.next] : null;

      ui.go.textContent = trR('go');
      if (nextCfg) {
        preloadPiece(a.id, st.next);
        ui.partTag.textContent = tr(nextCfg.nome_chave);
        ui.partTag.hidden = false;
        const falta = Math.max(0, st.cost - whole(s.blue));
        ui.costB.textContent = fmtNum(st.cost);
        anchorEl.classList.toggle('short', falta > 0);
        ui.faltaI.textContent = trR(falta === 1 ? 'falta1' : 'falta', { n: falta });
        ui.plaque.setAttribute('aria-label', trR(st.cost === 1 ? 'cost1' : 'cost', { n: st.cost }) +
          (falta ? ' · ' + trR(falta === 1 ? 'falta1' : 'falta', { n: falta }) : ''));
        positionAnchor(nextCfg);
        anchorEl.classList.remove('building');
        anchorEl.hidden = false;
        anchorEl.classList.add('on');
      } else {
        anchorEl.classList.remove('on', 'building', 'short');
        anchorEl.hidden = true;
      }
      board.classList.add('area-open');
      if (nextCfg) fitText(ui.go, ui.bw * 0.112);
      updateBeacon(a);
    }
    function closePanel(recenter) {
      if (!selectedArea || building) return;
      selectedArea = null;
      beacon.hidden = true;
      beaconB.hidden = true;
      anchorEl.classList.remove('on', 'building', 'short');
      anchorEl.hidden = true;
      board.classList.remove('area-open');
      if (recenter && focus && cam) {
        paint(cam.focus(focus, false), true);
      }
    }

    // ---------- animação suave de construção da peça direto no mapa ----------
    function ensureShine(item) {
      if (item.shine) return item.shine;
      const maskUrl = item.imgs[3].dataset.src;
      const mk = (bg, blend) => {
        const d = document.createElement('div');
        d.className = 'wm-shine'; place(d,item.cfg.caixa);
        d.style.backgroundImage = bg;
        d.style.webkitMaskImage = 'url(' + maskUrl + ')';
        d.style.maskImage = 'url(' + maskUrl + ')';
        d.style.mixBlendMode = blend;
        item.wrap.append(d);
        return d;
      };
      item.shine = [
        mk('linear-gradient(110deg,rgba(255,255,255,0) 40%,rgba(255,250,210,.88) 50%,rgba(255,255,255,0) 60%)', 'soft-light'),
        mk('linear-gradient(110deg,rgba(255,255,255,0) 45%,rgba(255,250,220,.48) 50%,rgba(255,255,255,0) 55%)', 'normal'),
      ];
      return item.shine;
    }
    function pieceCloud(cfg) {
      const [x1, y1, x2, y2] = cfg.caixa;
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, bw = x2 - x1, bh = y2 - y1;
      const t0 = performance.now();
      for (let i = 0; i < 8; i++) {
        fxPush({
          kind: 'puff', t0: t0 + i * 18, life: rnd(850, 1200),
          x: cx + rnd(-bw * 0.42, bw * 0.42), y: cy + rnd(-bh * 0.35, bh * 0.42),
          vx: rnd(-0.45, 0.45), vy: rnd(-0.55, -0.1), g: -0.004,
          r: Math.max(26, Math.min(64, Math.max(bw, bh) * 0.24)) * rnd(0.8, 1.25),
          rot: 0, vr: 0, floor: 1e9,
        });
      }
      fxBurst('dust', 16, { x: cx, y: y2 - bh * 0.08, dx: bw * 0.45, dy: 14, s0: 0.8, s1: 2.6, a0: 3.1, a1: 6.3, g: -0.015, l0: 600, l1: 980, r0: 8, r1: 18 });
    }
    async function buildOnMap(a, pieceIdx) {
      const list = areaLayers.get(a.id);
      const item = list && list[pieceIdx];
      if (!item) return;
      const cfg = item.cfg;
      const [x1, y1, x2, y2] = cfg.caixa;
      const cx = cfg.centro[0], cy = cfg.centro[1], bw = x2 - x1, bh = y2 - y1;

      building = true;
      beacon.hidden = true;
      beaconB.hidden = true;
      anchorEl.classList.add('building');
      tip.hidden = true;
      preloadPiece(a.id, pieceIdx);
      const decoded = Promise.all(item.imgs.map(im => (im.decode ? im.decode().catch(() => {}) : null)));

      // Enquadra suavemente a peça no mapa com respiro ao redor (sem faixas verdes).
      const padX = Math.max(130, bw * 0.42), padY = Math.max(120, bh * 0.45);
      const focusRect = [Math.max(0, x1 - padX), Math.max(0, y1 - padY), Math.min(w.mapa.largura, x2 + padX), Math.min(w.mapa.altura, y2 + padY)];
      paint(cam.focusBox(focusRect, { top: panelTopReserve(), fill: 0.9, maxZ: 1.95 }), true);

      // Mostra 5 pontinhos de etapa logo abaixo da peça
      const dotEls = [...dotsEl.children];
      dotEls.forEach((d, i) => d.classList.toggle('on', i === 0));
      dotsEl.style.left = cx + 'px';
      dotsEl.style.top = Math.min(w.mapa.altura - 36, y2 + 12) + 'px';
      dotsEl.classList.add('on');

      await Promise.all([wait(calm() ? 80 : 420), decoded]);
      if (disposed) return;

      const K = cfg.quique ?? 0.22;
      const bs = v => +(1 + (v - 1) * K).toFixed(4);
      const snd = sfx();

      // Transições suaves: mapa base -> _2 -> _3 -> _4 -> _5
      const stepKinds = ['leaf', 'stone', 'plank', null];
      for (let step = 0; step < 4; step++) {
        if (disposed) return;
        const prevImg = step > 0 ? item.imgs[step - 1] : null;
        const nextImg = item.imgs[step];

        if (!calm()) {
          snd?.clack?.();
          if (step === 0) {
            snd?.rustle?.();
            fxBurst('leaf', 22, { x: cx, y: cy, dx: bw * 0.48, dy: bh * 0.42, s0: 1.4, s1: 4.2, a0: 3.3, a1: 6.1, g: 0.12, l0: 700, l1: 1150, r0: 5, r1: 10 });
          } else if (step === 1) {
            fxBurst('stone', 14, { x: cx, y: cy - bh * 0.1, dx: bw * 0.42, dy: bh * 0.25, s0: 1.0, s1: 3.2, a0: 3.6, a1: 5.8, g: 0.32, l0: 600, l1: 950, r0: 5, r1: 9, floor: y2 });
          } else if (step === 2) {
            fxBurst('plank', 10, { x: cx, y: cy, dx: bw * 0.4, dy: bh * 0.3, s0: 1.2, s1: 3.5, a0: 3.5, a1: 5.9, g: 0.28, l0: 650, l1: 1050, r0: 8, r1: 14, floor: y2 });
          } else {
            fxBurst('spark', 18, { x: cx, y: cy, dx: bw * 0.48, dy: bh * 0.45, s0: 0.5, s1: 1.8, a0: 0, a1: 6.28, g: -0.02, l0: 650, l1: 1100, r0: 5, r1: 10 });
          }
          await rise(nextImg,cfg.caixa,step===3,false,K);
          if (disposed) return;

          pieceCloud(cfg);
          dotEls[step+1].classList.add('on');
          if (disposed) return;
          if (prevImg) { prevImg.getAnimations?.().forEach(x => x.cancel()); prevImg.style.opacity = '0'; }
          nextImg.getAnimations?.().forEach(x => x.cancel());
          nextImg.style.opacity = '1';
        } else {
          if (prevImg) prevImg.style.opacity = '0';
          nextImg.style.opacity = '1';
          dotEls[step + 1].classList.add('on');
          await wait(90);
        }
      }

      // Libera texturas das etapas intermediárias (_2.._4) e brilhos para economizar VRAM no WebView Android.
      if (!calm()) {
        const shines = id===1 ? ensureShine(item) : [];
        snd?.plim?.([1568, 2093]);
        shines.forEach(s => {
          s.style.opacity = '1';
          s.animate?.([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 760, easing: 'ease-in-out', fill: 'forwards' });
        });
        if(id===1)fxPush({ kind: 'glow', t0: performance.now(), life: 950, x: cx, y: cy, vx: 0, vy: 0, g: 0, r: Math.max(90, Math.max(bw, bh) * 0.65), rot: 0, vr: 0, floor: 1e9 });
        fxBurst('spark', 26, { x: cx, y: cy, dx: bw * 0.5, dy: bh * 0.45, s0: 0.6, s1: 2.2, a0: 0, a1: 6.28, g: -0.02, l0: 750, l1: 1250, r0: 6, r1: 12 });
        if (cfg.id === 'fonte' || cfg.id === 'lago') {
          snd?.splash?.();
          const wx = cfg.id === 'fonte' ? JET.x1 : cx;
          const wy = cfg.id === 'fonte' ? JET.y1 : cy;
          fxBurst('drop', cfg.id === 'fonte' ? 10 : 22, { x: wx, y: wy, dx: cfg.id === 'fonte' ? 12 : Math.max(18, bw * 0.28), dy: 6, s0: cfg.id === 'fonte' ? 0.4 : 1.0, s1: cfg.id === 'fonte' ? 1.2 : 3.0, a0: 3.5, a1: 5.9, g: cfg.id === 'fonte' ? 0.1 : 0.22, l0: 460, l1: 860, r0: 2.0, r1: 3.8, floor: wy + 8 });
          for (let r = 0; r < 3; r++) later(() => fxPush({ kind: 'ring', t0: performance.now(), life: 960, x: wx, y: wy, vx: 0, vy: 0, g: 0, r: 12, rot: 0, vr: 0, floor: 1e9 }), r * 170);
          startWaterFx(a.id, cfg);
        }
        await wait(780);
        if (disposed) return;
        shines.forEach(s => s.remove());
        item.shine = null;
      } else if (cfg.id === 'fonte' || cfg.id === 'lago') {
        startWaterFx(a.id, cfg);
      }
      for (let k = 0; k < 3; k++) {
        item.imgs[k].style.opacity = '0';
        item.imgs[k].removeAttribute('src');
      }
      item.loadedAll = false;

      dotsEl.classList.remove('on');
      shownDone++;
      if(shownDone<a.construcoes)ctx.paintHud?.();

      const completedArea = shownDone >= a.construcoes;
      if (completedArea) {
        if (!calm()) {
          snd?.plim?.([1046.5, 1318.5, 1568, 2093]);
          fxBurst('spark', 46, { x: a.centro[0], y: a.centro[1], dx: 260, dy: 200, s0: 0.6, s1: 2.4, a0: 0, a1: 6.28, g: -0.015, l0: 900, l1: 1500, r0: 6, r1: 13 });
        }
        await wait(calm() ? 120 : 650);
        if (disposed) return;
        renderPanel(a);
        const badge=document.getElementById('hmBuilt');
        if(badge)badge.textContent=a.construcoes+'/'+a.construcoes;
        await scenery(true,false);
        building = false;
        // Revela a Área 2 (dissipa nuvem e cadeado) mantendo a Área 1 restaurada visível!
        await refresh();
        if(!disposed){areaDone(a);ctx.paintHud?.();}
      } else {
        await wait(calm() ? 80 : 380);
        if (disposed) return;
        building = false;
        renderPanel(a);
        focusAreaWithPanel(a, true);
      }
    }

    function onBuyNext() {
      if (building || busy || disposed || !selectedArea) return;
      const a = selectedArea;
      const s = save();
      const R = window.LRRestaurar;
      if (!R) return;
      const st = R.status(s, a.templo);
      if (st.next < 0 || st.locked) return;
      R.unlockAudio?.();
      const beforeBlue = whole(s.blue);
      const res = R.restore(s, a.templo, st.next);
      if (!res.ok) {
        if (res.why === 'falta') {
          panelUi?.plaque?.animate?.([
            { transform: 'translateX(0)' }, { transform: 'translateX(-6px)' },
            { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' },
          ], { duration: 300 });
          ctx.sound?.play('bad');
          message(trR('hint'), a);
          renderPanel(a);
        }
        return;
      }
      // Pago e gravado antes da animação (fechar no meio não cobra de novo nem desfaz).
      if (ctx.saveOnly) ctx.saveOnly(); else ctx.persist();
      sound();
      const badge=document.getElementById('hmBuilt');
      if(badge)badge.textContent=(st.done+1)+'/'+st.total;
      const pieceCfg = a.mapa_unico.pecas[st.next];
      spendBlueFx(res.custo, beforeBlue, whole(s.blue), pieceScreenPoint(pieceCfg));
      buildOnMap(a, st.next);
    }

    // ---------- layout, nuvens e refresh ----------
    function layout() {
      pointers.clear();
      const box = board.getBoundingClientRect();
      const botH = Math.max(0, Math.round(box.bottom - bottom.getBoundingClientRect().top));
      board.style.setProperty('--wm-bottom', botH + 'px');
      if (!w || !view.clientWidth || !view.clientHeight) return;
      const topH = Math.max(58, (topUi?.offsetHeight || 64) + 4);
      cam = M.camera(w, view.clientWidth, view.clientHeight, { top: topH, bottom: botH });
      if (hasSea && !view.querySelector('.mm-sea')) {
        view.style.backgroundImage = 'none';
        const seaUrl = 'assets/restaurar/mar/mar_mundo' + id + '.webp';
        const seaEl = document.createElement('div');
        seaEl.className = 'mm-sea';
        seaEl.innerHTML = '<div class="mm-sea-a" style="background-image:url(' + seaUrl + ')"></div>';
        scene.prepend(seaEl);
      }
      if (hasSea) sizeSea(topH, botH);
      window._LRMapaDebug = {
        id, hasSea,
        getCam: () => ({ min: cam.min, max: cam.max, scale: cam.scale, pos, W: w.mapa.largura, H: w.mapa.altura, vw: view.clientWidth, vh: view.clientHeight }),
        setZoom: (z) => {
          const s = z * cam.scale;
          const cx = (view.clientWidth - w.mapa.largura * s) / 2;
          const cy = (view.clientHeight - w.mapa.altura * s) / 2;
          paint(cam.frame(z, cx, cy), false);
        }
      };
      if (selectedArea && selectedArea.mapa_unico) {
        focusAreaWithPanel(selectedArea, false);
      } else {
        paint(cam.focus(focus, false));
      }
    }
    // o mar cobre, em coordenadas do mapa, tudo o que a câmera consegue mostrar (zoom mínimo e arrasto máximo)
    function sizeSea(topH, botH) {
      const sea = scene.querySelector('.mm-sea');
      if (!sea) return;
      const s = cam.min * cam.scale, [x1, y1, x2, y2] = w.mapa.costa?.caixa || [0, 0, w.mapa.largura, w.mapa.altura];
      const px = Math.max(0, view.clientWidth / s - (x2 - x1)) + 256;
      const py = Math.max(0, view.clientHeight / s - (y2 - y1)) + (topH + botH) / s + 256;
      const l = Math.floor((x1 - px) / 640) * 640, t = Math.floor((y1 - py) / 640) * 640;
      Object.assign(sea.style, { inset: 'auto', left: l + 'px', top: t + 'px', width: (x2 + px - l) + 'px', height: (y2 + py - t) + 'px' });
    }
    function place(el,[x,y,r,b]){
      Object.assign(el.style,{left:x+'px',top:y+'px',width:r-x+'px',height:b-y+'px'});
      return el;
    }
    async function rise(im,box,last,central=false,bounce=.25){
      const [x,y,r,b]=box, width=r-x,h=b-y, o=w.obra;
      const key=width>1.1*h?'andaime_largo':'andaime_alto';
      const [sw,sh]=o.tamanhos[key], k=Math.min(.8*width/sw,.85*h/sh);
      const temp=[];
      function sprite(path,X,Y,W,H,behind=false){
        const el=place(image(base+path,''),[X,Y,X+W,Y+H]);
        if(behind) im.before(el); else im.after(el);
        temp.push(el); el.style.opacity='1';return el;
      }
      const life=central&&w.piramide.animacao==='vida';
      const cut=t=>y+h*(1-Math.min(1,Math.max(0,(t-220)/800)))**3;
      const frames=fn=>Array.from({length:41},(_,i)=>fn(i/40));
      im.style.opacity='1';
      im.style.transformOrigin='50% 100%';
      im.style.maskRepeat='no-repeat';
      im.style.maskImage='linear-gradient(transparent 0px,black 10px)';
      im.style.maskSize='100% '+(h+10)+'px';
      im.animate(frames(t=>({maskPosition:'0 '+(cut(t*1300)-y)+'px'})),{duration:1300,fill:'backwards'});
      later(()=>{im.style.maskImage='none';},1020);
      if(life){
        for(let i=0;i<14;i++){
          const size=20+Math.random()*30,el=document.createElement('div');
          el.style.cssText='position:absolute;pointer-events:none;border-radius:50%;background:radial-gradient(#fffad5,transparent 70%)';
          place(el,[x+width*(i+.5)/14,y,x+width*(i+.5)/14+size,y+size]);
          im.after(el);temp.push(el);
          el.animate(frames(t=>({opacity:.85*Math.sin(Math.PI*t),transform:'translateY('+(cut(220+800*t)-y-size*t)+'px)'})),{delay:220+i*9,duration:800,fill:'both'});
        }
      }else{
        const frame=sprite(o[key],x+(width-sw*k)/2,b-sh*k,sw*k,sh*k,true);
        frame.animate([{opacity:0,transform:'scale(.85)',easing:'cubic-bezier(.3,1.6,.4,1)'},{opacity:.95,transform:'scale(1)',offset:220/1150},{opacity:.95,offset:1000/1150},{opacity:0}],{duration:1150,fill:'both'});
        const sy=1+.24*bounce;
        im.animate([{transform:'none'},{transform:'scale('+1/sy+','+sy+')'},{transform:'none'}],{delay:1020,duration:280});
        later(()=>sfx()?.thud?.(.75),1020);
        for(let i=0;i<5;i++){
          const X=x+width*(.15+.7*Math.random()),start=260+i*140,end=cut(start+380),size=.16*width;
          const src=o.blocos[i], [W,H]=o.tamanhos[src.split('/').pop().split('.')[0]];
          sprite(src,X-size/2,y-50-size*H/W,size,size*H/W).animate(frames(t=>({opacity:Math.min(1,t*380/50,(1-t)/.15),transform:'translateY('+((end-y+50)*t*t)+'px) rotate('+((t-1)*35)+'deg)'})),{delay:start,duration:380,fill:'both'});
          sprite(o.poeira[0],X-width*.11,end-width*.11,width*.22,width*.22).animate([{opacity:1,transform:'scale(.25)'},{opacity:0,transform:'scale(1.35)'}],{delay:start+380,duration:310,fill:'both'});
        }
        for(let i=0;i<3;i++){
          const size=.28*width;
          sprite(o.poeira[i],x+width*(.2+.3*i)-size/2,y-size/2,size,size).animate(frames(t=>{
            const phase=(880*t/270+i/3)%1;
            return {opacity:.82*Math.sin(Math.PI*phase),transform:'translateY('+(cut(220+880*t)-y-25*phase)+'px)'};
          }),{delay:220,duration:880,fill:'both'});
        }
      }
      if(last){
        const soft=id===3||id===5;
        const flashFrames=soft ? [{opacity:0},{opacity:.35,offset:.15},{opacity:0}] : [{opacity:life ? .35 : .55},{opacity:0}];
        const flashTiming={delay:1250,duration:soft?120:450,fill:'both'};
        const flash=sprite(im.src.slice(im.src.indexOf(base)+base.length),x,y,width,h);
        if(id===1){flash.style.filter='brightness(1.6)';flash.animate(flashFrames,flashTiming);}
        else{
          const white=document.createElement('div');
          white.style.cssText='position:absolute;background:white;mask:url("'+im.src+'") center/100% 100% no-repeat;pointer-events:none';
          place(white,box);flash.replaceWith(white);temp.push(white);
          white.animate(flashFrames,flashTiming);
        }
        for(let j=0;j<4;j++)sprite(o.estrela,x+width/2-18,y+h/2-18,36,36).animate(Array.from({length:17},(_,i)=>{
          const a=j*Math.PI/2+i*Math.PI/12,R=.45*Math.min(width,h);
          return {opacity:Math.sin(Math.PI*i/16),transform:'translate('+R*Math.cos(a)+'px,'+.6*R*Math.sin(a)+'px) rotate('+i*24+'deg)'};
        }),{delay:1250,duration:650,fill:'both'});
      }
      await wait(last?1900:1300);temp.forEach(el=>el.remove());
    }
    let stage=0, monument;
    async function scenery(animate,central){
      const done=w.areas.filter(a=>M.complete(save(),a));
      for(const a of done)if(a.ambiente&&!scene.querySelector('.garden'+a.id)){
        const im=place(image(base+a.ambiente.arquivo,'garden'+a.id),a.ambiente.caixa);
        scene.insertBefore(im,piecesLayer);
        if(animate&&!calm())await im.animate([{opacity:0},{opacity:1}],900).finished;
      }
      const p=w.piramide,n=Math.floor(done.length/2);
      if(!central||stage===n||disposed)return;
      if(animate&&!calm()){
        paint(cam.focus(p,true),true);
        await wait(465);
        if(disposed)return;
      }
      if(p.agua){
        let water=scene.querySelector('.cenote');
        if(!water){water=place(image(base+p.agua.arquivo,'cenote'),p.agua.caixa);scene.insertBefore(water,piecesLayer);}
        if(animate&&!stage){water.style.opacity=0;water.getBoundingClientRect();}
        water.style.transition=animate?'opacity .9s':'none';
        water.style.opacity=p.agua.opacidade_por_etapa[n];
      }
      const im=place(image(base+p.etapas[n],''),p.caixa);
      scene.insertBefore(im,piecesLayer);
      if(animate&&!calm()){im.style.opacity=0;await rise(im,p.caixa,n===4,true);}
      monument?.remove();monument=im;stage=n;
      if(n===4){
        const glow=place(image(base+p.brilho.arquivo,''),p.brilho.caixa);
        glow.style.mixBlendMode='screen';scene.append(glow);
        if(!calm())glow.animate([{opacity:.55},{opacity:1},{opacity:.55}],{duration:2400,iterations:Infinity});
      }
    }
    function chest(){
      if(board.querySelector('.area-chest'))return;
      const a=w.areas.find(a=>a.bau&&M.complete(save(),a)&&!save().areaProgress?.[a.key+':chest']&&!save().blueWins?.[a.key+':chest']);
      if(!a)return;
      const btn=document.createElement('button');
      btn.className='area-chest';btn.setAttribute('aria-label',tr(a.nome_chave)+' +'+a.bau.blue);
      btn.style.cssText='position:absolute;right:4%;bottom:16%;width:22%;padding:0;border:none;background:transparent;z-index:55';
      // o baú fica preso à tela (não ao terreno): a pedra pintada e a sombra dão o chão dele
      const ground=document.createElement('span');ground.className='area-chest-shadow';
      const stone=image('assets/ui-lr/dr-pedra.webp','area-chest-stone');
      const icon=image(base+w.icones.bau_area,'area-chest-art');btn.append(ground,stone,icon);board.append(btn);
      if(!calm()&&btn.animate)btn.animate([{transform:'translateY(-70px) scale(.4)',opacity:0},{transform:'translateY(0) scale(1.12,.88)',opacity:1,offset:.6},{transform:'translateY(-10px) scale(.95,1.05)',offset:.8},{transform:'none',opacity:1}],{duration:700,delay:500,easing:'ease-out',fill:'backwards'});
      window.LRBauArea?.preload();
      btn.onclick=async()=>{
        if(building||busy||btn.disabled)return;
        btn.disabled=true;
        const next = JSON.parse(JSON.stringify(save()));
        const reward = M.claim(next,w,a.id);
        if (!reward) { btn.remove(); chest(); return; }
        if (ctx.commitChest) {
          if (!ctx.commitChest(next)) { btn.disabled=false; btn.setAttribute('aria-label',tr('retry')); return; }
        } else { Object.assign(save(),next); (ctx.saveOnly||ctx.persist)(); }
        const r=icon.getBoundingClientRect();
        const paintSaldo=()=>{if(!disposed){syncBlueHud();ctx.paintHud?.();}};
        try {
          // O prêmio já está salvo acima: a abertura é só apresentação e pode ser pulada.
          // O baú do mapa fica à vista até a cena começar; se a arte falhar, o diamante voa dele mesmo.
          const shown = window.LRBauArea && await LRBauArea.open({
            from: r, reward, calm: calm(), hud: q('.wm-top-ui .rk-hud'), sound: k => ctx.sound?.play(k), onArrive: paintSaldo,
            onStart: () => { btn.style.visibility='hidden'; },
            before: { blue: whole(save().blue) - (reward.blue || 0), coins: whole(save().coins) - (reward.coins || 0) },
          });
          if (!shown && !disposed) await ctx.gain?.('blue',reward.blue,r,100,true);
        } finally {
          btn.remove();
          if(!disposed){syncBlueHud();ctx.paintHud?.();}
        }
        if(disposed)return;
        if(a.id===8&&id<5){nextWorld();}else chest();
      };
    }

    function cover(a) {
      const cloud = place(image(base + a.nuvem.arquivo, 'wm-fog'),a.nuvem.caixa), lock = image(base + w.icones.cadeado, 'wm-lock');
      lock.style.left = a.cadeado[0] + 'px'; lock.style.top = a.cadeado[1] + 'px';
      lock.style.width = w.icones.cadeado_largura_no_mapa + 'px';
      cloud.dataset.area = lock.dataset.area = a.id;
      scene.append(cloud, lock);
      locked.set(a.id, { cloud, lock });
    }
    async function reveal(areaId) {
      const pair = locked.get(areaId);
      if (!pair) return;
      if (!calm()) {
        pair.cloud.classList.add('wm-clear');
        pair.lock.classList.add('wm-hop');
        await delay(810);
      }
      pair.cloud.remove(); pair.lock.remove(); locked.delete(areaId);
    }
    async function refresh() {
      if (!w || disposed || inside || building) return;
      if (busy) { dirty = true; return; }
      dirty = false;
      busy = true;
      const s = save(), key = id + ':seen';
      syncBlueHud(s.blue);
      if (M.migrate(s, w)) ctx.persist();
      syncPieces();
      focus = M.current(s, w);
      if (!selectedArea) {
        if (!locked.has(focus.id)) paint(cam.focus(focus, false), true); // área nova: quem leva a câmera é o portal
      } else {
        renderPanel(selectedArea);
      }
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
        // Se estava com o painel aberto na área recém concluída sem baú pendente, limpa o painel para revelar a nova área.
        if (selectedArea) {
          const hasPendingChest = selectedArea.bau && !s.areaProgress?.[selectedArea.key + ':chest'];
          if (!hasPendingChest) {
            selectedArea = null;
            beacon.hidden = true;
            beaconB.hidden = true;
            anchorEl.classList.remove('on', 'building', 'short');
            anchorEl.hidden = true;
            board.classList.remove('area-open');
          }
        }
        // portal padrão primeiro (a câmera troca atrás dele); depois a névoa da área abre. Nenhum bicho entra.
        await LRTransicaoArea(() => { if (!disposed) paint(cam.focus(a, false), false); });
        if (disposed) return;
        await reveal(a.id);
        if (disposed || save() !== s) break;
        s.areaProgress[key] = a.id;
        (ctx.saveOnly||ctx.persist)();
      }
      await scenery(true,true);
      if(!disposed&&M.complete(s,w.areas[7])&&!w.areas[7].bau&&!s.areaProgress[id+':finished']){
        s.areaProgress[id+':finished']=1;
        ctx.persist();
        if(id<5)later(()=>{if(!disposed){nextWorld();}},1500);
      }
      chest();
      busy = false;
      if (!disposed && (dirty || save() !== s || M.current(save(), w) !== focus)) refresh();
    }

    async function openArea(areaId) {
      if (busy || inside || building || disposed) return false;
      const targetId = areaId == null ? (focus?.id || M.current(save(), w).id) : areaId;
      const a = w.areas[targetId - 1];
      if (!a) return false;
      sound();
      if (a.id > M.current(save(), w).id) {
        if (selectedArea) closePanel(false);
        message(tr('locked'), a);
        return false;
      }
      // Mapa Único: reformas acontecem direto sobre o mapa (sem tela separada).
      if (a.mapa_unico) {
        tip.hidden = true;
        selectedArea = a;
        renderPanel(a);
        if (window.LRRestaurar.status(save(), a.templo).next < 0) areaDone(a);
        focusAreaWithPanel(a, true);
        return true;
      }
      // Demais áreas (Área 3+ enquanto aguardam arte do Mapa Único): sem tela separada.
      if (selectedArea) closePanel(false);
      busy = true; tip.hidden = true;
      paint(cam.focus(a, true), true);
      await delay(calm() ? 0 : 475);
      if (disposed) return false;
      message(tr('soon'), a);
      await delay(1000);
      if (disposed) return false;
      paint(cam.focus(focus, false), true);
      await delay(calm() ? 0 : 465);
      busy = false;
      if (dirty) refresh();
      return false;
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
      if (busy || inside || building || e.button !== 0 || pointers.size >= 2) return;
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
    function inBox(box, x, y) {
      return !!box && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
    }
    function hitArea(mx, my) {
      const hits = w.areas.filter(a => inBox(a.caixa, mx, my));
      if (hits.length <= 1) return hits[0];
      // Nas interseções de caixas retangulares (ex.: Área 1 x Área 2), prioriza a área cuja peça real foi tocada.
      const byPiece = hits.filter(a => a.mapa_unico?.pecas?.some(p => inBox(p.caixa, mx, my)));
      if (byPiece.length === 1) return byPiece[0];
      const cur = M.current(save(), w);
      if (hits.includes(cur) && hits.some(a => a !== cur && M.complete(save(), a))) return cur;
      return M.target(w, mx, my);
    }
    view.onpointerup = view.onpointercancel = view.onlostpointercapture = e => {
      if (!pointers.delete(e.pointerId)) return;
      const p = point(e);
      if (pointers.size) { tap = false; anchor(); return; }
      if (tap && e.type === 'pointerup' && Math.hypot(p.x - start.x, p.y - start.y) < 7) {
        const a = hitArea((p.x - pos.x) / pos.s, (p.y - pos.y) / pos.s);
        if (a) openArea(a.id);
        else if (selectedArea) closePanel(false);
      }
    };
    view.onwheel = e => {
      e.preventDefault();
      if (busy || inside || building || pointers.size) return;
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
      syncBlueHud();
      focus = M.current(save(), w);
      board.style.backgroundColor = w.mapa.cor_fora_do_mapa;
      scene.style.width = w.mapa.largura + 'px';
      scene.style.height = w.mapa.altura + 'px';
      fxCanvas.width = Math.round(w.mapa.largura / 2);
      fxCanvas.height = Math.round(w.mapa.altura / 2);
      fxCtx = fxCanvas.getContext('2d');
      fxCtx?.scale(0.5, 0.5);
      scene.prepend(image(base + w.mapa.arquivo, 'wm-base'));
      if (w.mapa.costa) scene.prepend(place(image(base + w.mapa.costa.arquivo, 'wm-costa'), w.mapa.costa.caixa));
      view.style.backgroundImage = 'url("' + base + w.mapa.arquivo + '")'; view.style.backgroundRepeat = 'no-repeat';
      buildPieceLayers();
      await scenery(false,true);
      const pieceDecodes = syncPieces();
      const seen = save().areaProgress[id + ':seen'];
      for (const a of [...w.areas].reverse()) if (a.id > seen) cover(a);
      for (const a of w.areas) {
        const btn = document.createElement('button'), [l, t, r, b] = a.caixa;
        btn.className = 'wm-hit'; btn.type = 'button';
        btn.style.cssText = 'left:' + l + 'px;top:' + t + 'px;width:' + (r - l) + 'px;height:' + (b - t) + 'px';
        btn.onclick = e => { if (!e.detail) openArea(a.id); };
        scene.append(btn); buttons.set(a.id, btn);
      }
      const baseAndFog = [...scene.querySelectorAll('.wm-base, .wm-costa, .wm-fog, .wm-lock')].map(img => img.decode().catch(() => {}));
      await Promise.all([...baseAndFog, ...pieceDecodes]);
      while (!disposed && (!board.clientWidth || !board.clientHeight || document.getElementById('loading'))) {
        await new Promise(requestAnimationFrame);
      }
      if (disposed) return false;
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
      if(previous){
        if(!calm())await previous.animate([{opacity:1},{opacity:0}],{duration:500,easing:'ease-in-out',fill:'forwards'}).finished;
        previous.remove();
        if(disposed)return false;
      }
      busy = false;
      await refresh();
      if(!disposed && ctx.gain && ctx.saveOnly){
        const marked=save().areaProgress?.['refund:m2'];
        const amount=window.LRRestaurar.refundLegacyM2(save());
        if(!amount && !marked && save().areaProgress?.['refund:m2'])ctx.saveOnly();
        if(amount){
          ctx.saveOnly();
          await ctx.gain('blue',amount,null,60,true);
          if(!disposed){syncBlueHud();ctx.paintHud?.();}
        }
      }
      return !disposed;
    } catch (e) {
      if (disposed) return false;
      previous?.remove();
      console.error('LRMapa', e);
      const retry = document.createElement('button');
      retry.type = 'button'; retry.textContent = tr('retry');
      retry.onclick = () => { close(); open(ctx); };
      q('.wm-load')?.replaceChildren(retry);
      return false;
    }
  }

  Object.assign(M, {
    open,
    close: () => active?.close(),
    handleBack: () => active ? active.handleBack() : false,
    isOpen: () => !!active,
    openArea: id => active?.openArea(id),
    refresh: () => active?.refresh(),
    _state: () => active?._state() || { open: false },
  });
})(window.LRMapa);

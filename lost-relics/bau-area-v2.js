/* Abertura do bau da area (mapa): tremor, tampa abrindo em quadros do proprio bau, luz, diamante voando ate o saldo.
   O premio ja esta salvo antes da animacao comecar, entao pular ou fechar nunca perde nada. */
(function () {
  'use strict';
  const DIR = 'assets/v3/bau-area/';
  // medidas geradas junto com os quadros: passo de 4 graus, quadro de 585x345
  const FW = 585, FH = 345, H = 528, STEP = 4;
  // tampa-mapa.webp: cada quadro recortado no proprio contorno, sem reduzir (15 MB abertos, contra 23 MB da folha cheia)
  // [x na folha, y na folha, largura, altura, x no quadro, y no quadro]
  const LID = [[469,2327,467,227,98,118],[0,2327,467,235,97,110],[476,1843,468,241,95,104],[959,1350,468,245,93,100],[1076,274,467,247,91,98],[1075,0,468,247,90,98],[487,1350,470,245,88,100],[1075,548,471,245,87,100],[0,1597,473,244,85,101],[475,1597,474,243,84,102],[0,1843,474,241,84,104],[0,2086,475,239,83,106],[957,2086,476,238,82,107],[477,2086,478,238,80,107],[946,1843,480,240,78,105],[951,1597,482,242,76,103],[0,1350,485,245,73,100],[995,1091,488,249,70,96],[500,1091,493,253,65,92],[0,1091,498,257,60,88],[1031,821,504,262,54,83],[519,821,510,265,48,80],[0,821,517,268,41,77],[0,548,522,271,36,74],[0,274,528,272,30,73],[540,0,533,272,25,73],[0,0,538,272,20,73],[530,274,544,271,14,74],[524,548,549,268,9,77]];
  const ART = [0.15897, 0.21307, 0.81538, 0.78693], MOUTH = [0.5423, 0.5406];
  const ICON = { blue: 'assets/inicio/diamante-azul.webp', coins: 'assets/ui-lr/moeda.webp' };
  // roteiro (ms): o diamante chega ao saldo (arrive) antes de a cena comecar a fechar (auto); some de vez em auto + fade
  const T = { fly: 400, shake: [[440, 640, 4], [700, 900, 8], [950, 1150, 13]], squash: 1160, pop: 1270, open: 720, burst: 1650, rise: 1630, hover: 2300, leave: 2500, arrive: 3040, auto: 3260, fade: 200 };

  let cur = null, cache = null, pending = null;
  const img = (src) => { const i = new Image(); i.decoding = 'async'; i.src = src; return i; };
  function preload() {
    if (cache) return cache.ready;
    const c = { sheet: img(DIR + 'tampa-mapa.webp'), base: img(DIR + 'base.webp'), blue: img(ICON.blue), coins: img(ICON.coins), rays: img('assets/v3/vitoria_raios_sol.png') };
    c.ready = Promise.all([c.sheet, c.base, c.blue, c.coins].map((i) => i.decode())).then(() => c, () => { cache = null; return null; });
    cache = c;
    return c.ready;
  }

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeInOut = (p) => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const back = (p, s = 1.7) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const el = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (parent) parent.appendChild(n); return n; };

  function lidAngle(t) {
    // mesma curva da vitória: a tampa passa por quadros intermediários visíveis e assenta com um leve excesso
    if (t >= T.pop) { const p = seg(t, T.pop, T.pop + T.open), q = p / .82; return q < 1 ? 110 * (.4 * q + .6 * (.5 - .5 * Math.cos(Math.PI * q))) : 104 + 6 * Math.pow(1 - (p - .82) / .18, 3); }
    for (const [a, b, deg] of T.shake) if (t > a && t < b) return deg * Math.abs(Math.sin(Math.PI * 2 * (t - a) / (b - a)));
    return 0;
  }

  // o = { from, reward: {blue, coins}, before: {blue, coins}, hud, sound, calm, onStart, onArrive }
  // false = a cena nao rodou (arte falhou, demorou ou foi cancelada): quem chamou entrega o premio do jeito simples
  async function open(o) {
    if (cur || pending) return false;
    // enquanto a arte carrega o bau continua no mapa; voltar ou fechar o mapa cancela a espera
    const job = pending = {};
    let timer;
    const art = await Promise.race([preload(), new Promise((r) => { job.cancel = () => r(null); timer = setTimeout(() => r(null), 1800); })]);
    clearTimeout(timer);
    if (pending === job) pending = null;
    if (!art || job.off || cur) return false;
    return new Promise((done) => {
      try { cur = run(o, art, done); }
      catch (e) { console.warn(e); document.querySelector('.ba2')?.remove(); cur = null; cache = null; done(false); }
    });
  }
  function cancelWait() {
    if (!pending) return;
    pending.off = true;
    pending.cancel();
    pending = null;
  }

  function run(o, A, done) {
    const calm = !!o.calm;
    const kinds = ['blue', 'coins'].filter((k) => o.reward[k] > 0);
    const root = el('div', 'ba2');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    const scrim = el('div', 'ba2-scrim', root);
    const rays = el('img', 'ba2-rays', root); rays.alt = ''; rays.src = A.rays.src;
    // clarao macio atras do bau (a mesma arte de raios do app), no momento em que a tampa levanta
    const flash = el('img', 'ba2-flash', root); flash.alt = ''; flash.src = A.rays.src;
    const stage = el('div', 'ba2-stage', root);
    const shadow = el('div', 'ba2-shadow', stage);
    const lid = el('canvas', 'ba2-lid', stage); lid.width = FW; lid.height = FH;
    const light = el('canvas', 'ba2-light', stage); light.width = FW; light.height = H;
    const gem = el('img', 'ba2-gem', stage); gem.alt = ''; gem.src = A[kinds[0]].src;
    // usa a propria imagem ja decodificada: a base aparece no mesmo quadro em que o bau do mapa some
    const base = A.base; base.className = 'ba2-base'; base.alt = ''; base.decoding = 'sync'; stage.appendChild(base);
    const fx = el('canvas', 'ba2-fx', root);
    const plus = el('div', 'ba2-plus', root);
    plus.textContent = '+' + kinds.map((k) => o.reward[k]).join('  +');
    // saldo no mesmo lugar e com a mesma arte do topo do mapa
    const hud = el('div', 'rk-hud ba2-hud', root);
    const pills = {};
    kinds.forEach((k, i) => {
      const pill = el('div', 'rk-saldo' + (k === 'blue' ? ' rk-blue' : ''), hud);
      if (i) pill.style.left = '36%';
      const b = el('b', '', pill);
      b.textContent = fmt(o.before[k]);
      pills[k] = { pill, b, shown: o.before[k] };
    });
    document.body.appendChild(root);
    root.setAttribute('aria-label', plus.textContent);

    const lg = lid.getContext('2d'), gl = light.getContext('2d'), fg = fx.getContext('2d');
    let geo, frame = -1, raf = 0, t0 = performance.now(), offset = 0, arrived = false, closing = 0, finished = false, last = 0, trail = 0;
    const parts = [], played = {};
    const sound = (k, key) => { if (played[key || k]) return; played[key || k] = 1; o.sound?.(k); };

    function layout() {
      const vw = window.innerWidth, vh = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      const artW = Math.min(vw * .7, vh * .36 * 636 / 554, 380);
      const w = artW / ART[2], h = w * H / FW;
      // um pouco a direita do centro: a tampa aberta abre para a esquerda
      const left = vw * .525 - (ART[0] + ART[2] / 2) * w, top = vh * .71 - (ART[1] + ART[3]) * h;
      const hr = o.hud && o.hud.isConnected ? o.hud.getBoundingClientRect() : null;
      const hw = hr && hr.width ? hr : { left: (vw - Math.min(vw, 580)) / 2, top: 0, width: Math.min(vw, 580), height: Math.max(48, Math.min(vw, 580) * .135) };
      Object.assign(hud.style, { left: hw.left + 'px', top: hw.top + 'px', width: hw.width + 'px', height: hw.height + 'px' });
      Object.assign(stage.style, { left: left + 'px', top: top + 'px', width: w + 'px', height: h + 'px' });
      const f = o.from && o.from.width ? o.from : { left: vw / 2 - 40, top: vh / 2 - 35, width: 80, height: 70 };
      const k0 = f.width / artW;
      // ponto fixo da transformacao: centro da base do bau
      const ax = (ART[0] + ART[2] / 2) * w, ay = (ART[1] + ART[3]) * h;
      stage.style.transformOrigin = ax + 'px ' + ay + 'px';
      fx.width = Math.round(vw * dpr); fx.height = Math.round(vh * dpr);
      fg.setTransform(dpr, 0, 0, dpr, 0, 0);
      rays.style.width = rays.style.height = Math.max(vw, 420) * 1.5 + 'px';
      rays.style.left = vw / 2 + 'px'; rays.style.top = top + MOUTH[1] * h + 'px';
      flash.style.width = flash.style.height = artW * 1.9 + 'px';
      flash.style.left = left + MOUTH[0] * w + 'px'; flash.style.top = top + MOUTH[1] * h - artW * .12 + 'px';
      geo = { vw, vh, w, h, left, top, artW, k0, dx: f.left + f.width / 2 - (left + ax), dy: f.top + f.height - (top + ay) - f.height * .03, mx: left + MOUTH[0] * w, my: top + MOUTH[1] * h };
      plus.style.left = geo.mx + 'px';
    }

    const drawFrame = (deg) => {
      const i = clamp(Math.round(deg / STEP), 0, LID.length - 1);
      if (i === frame) return;
      frame = i;
      const [sx, sy, w, h, dx, dy] = LID[i];
      lg.clearRect(0, 0, FW, FH);
      lg.drawImage(A.sheet, sx, sy, w, h, dx, dy, w, h);
    };

    function drawLight(deg, t) {
      gl.clearRect(0, 0, FW, H);
      if (deg < 1 || calm) return;
      const mx = MOUTH[0] * FW, my = MOUTH[1] * H, k = clamp(deg / 40), pulse = .92 + .08 * Math.sin(t / 130);
      // quando o diamante sai, a boca fica um pouco mais clara para o bau nao parecer apagado
      const after = seg(t, T.leave, T.leave + 240);
      gl.globalCompositeOperation = 'lighter';
      // fresta / boca do bau: miolo claro (quase branco) para ficar forte sem puxar mais cor
      const R = 228;
      let g = gl.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, 'rgba(255,244,205,' + Math.min(1, (.92 + .08 * after) * k * pulse) + ')'); g.addColorStop(.45, 'rgba(255,196,100,' + (.42 + .1 * after) * k + ')'); g.addColorStop(1, 'rgba(255,150,40,0)');
      gl.save(); gl.translate(mx, my); gl.scale(1, .34); gl.fillStyle = g; gl.beginPath(); gl.arc(0, 0, R, 0, 7); gl.fill(); gl.restore();
      // feixes subindo
      const beam = clamp((t - T.pop) / 260) * clamp(1.3 - (t - T.pop) / 4000, .82, 1);
      if (beam > 0) {
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (i - 3) * .21 + Math.sin(t / 420 + i * 1.7) * .05, len = 250 + 60 * Math.sin(t / 300 + i * 2.3), wid = .055 + (i % 3) * .018;
          g = gl.createLinearGradient(mx, my, mx + Math.cos(a) * len, my + Math.sin(a) * len);
          g.addColorStop(0, 'rgba(255,240,190,' + .48 * beam + ')'); g.addColorStop(1, 'rgba(255,200,95,0)');
          gl.fillStyle = g; gl.beginPath(); gl.moveTo(mx + (i - 3) * 20, my + 6);
          gl.lineTo(mx + Math.cos(a - wid) * len, my + Math.sin(a - wid) * len); gl.lineTo(mx + Math.cos(a + wid) * len, my + Math.sin(a + wid) * len); gl.closePath(); gl.fill();
        }
      }
      gl.globalCompositeOperation = 'source-over';
    }

    const spark = (x, y, vx, vy, life, size, color, grav) => parts.push({ x, y, vx, vy, life, age: 0, size, color, grav });
    const ring = (x, y, r, life) => parts.push({ ring: true, x, y, r, life, age: 0 });
    function burst() {
      const s = geo.artW / 300;
      for (let i = 0; i < 46; i++) {
        const a = -Math.PI / 2 + (Math.random() - .5) * 2.3, v = (.22 + Math.random() * .46) * s;
        spark(geo.mx + (Math.random() - .5) * geo.artW * .5, geo.my + (Math.random() - .5) * geo.artW * .1, Math.cos(a) * v, Math.sin(a) * v, 620 + Math.random() * 620, (3 + Math.random() * 6) * s, ['#fff6c8', '#ffd35a', '#ffb132', '#9fe8ff'][i % 4], .0007 * s);
      }
    }
    function drawParts(dt) {
      fg.clearRect(0, 0, geo.vw, geo.vh);
      fg.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        const k = p.age / p.life;
        if (p.ring) {
          fg.strokeStyle = 'rgba(255,224,140,' + (1 - k) * .5 + ')'; fg.lineWidth = 6 * (1 - k) + 1;
          fg.beginPath(); fg.ellipse(p.x, p.y, p.r * easeOut(k), p.r * easeOut(k) * .62, 0, 0, 7); fg.stroke();
          continue;
        }
        p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(.998, dt);
        const s = p.size * (1 - k * .7);
        fg.globalAlpha = 1 - k * k; fg.fillStyle = p.color;
        fg.beginPath(); fg.moveTo(p.x, p.y - s); fg.lineTo(p.x + s * .28, p.y - s * .28); fg.lineTo(p.x + s, p.y); fg.lineTo(p.x + s * .28, p.y + s * .28);
        fg.lineTo(p.x, p.y + s); fg.lineTo(p.x - s * .28, p.y + s * .28); fg.lineTo(p.x - s, p.y); fg.lineTo(p.x - s * .28, p.y - s * .28); fg.fill();
        fg.globalAlpha = 1;
      }
      fg.globalCompositeOperation = 'source-over';
    }

    // posicao do diamante (em px da tela)
    function gemAt(t) {
      const size = geo.artW * .34, top = geo.my - geo.artW * .56;
      const rise = seg(t, T.rise, T.hover);
      let x = geo.mx, y = lerp(geo.my + size * .25, top, back(rise, 1.25)), s = lerp(.3, 1, back(rise, 1.6)), r = Math.sin(rise * Math.PI * 2) * 9;
      if (t > T.hover) { y = top + Math.sin((t - T.hover) / 150) * 4; r = Math.sin((t - T.hover) / 210) * 4; s = 1; }
      return { x, y, s, r, size };
    }
    function hudPoint(k) {
      const r = pills[k].pill.getBoundingClientRect();
      return { x: r.left + r.width * .2, y: r.top + r.height * .5, size: r.height * .78 };
    }
    function flightAt(k, p) {
      const a = gemAt(T.leave), b = hudPoint(k), e = p * p * (2.4 - 1.4 * p);
      const cx = Math.max(a.x, b.x) + geo.vw * .2, cy = Math.min(a.y, geo.vh * .5) - 40;
      const x = (1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * cx + e * e * b.x;
      const y = (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * cy + e * e * b.y;
      return { x, y, size: lerp(a.size, b.size, easeInOut(p)), r: p * 26 };
    }

    function count(k, to) {
      const P = pills[k];
      if (P.shown === to) return;
      P.shown = to;
      P.b.textContent = fmt(to);
    }
    function arrive() {
      if (arrived) return;
      arrived = true;
      kinds.forEach((k) => {
        count(k, o.before[k] + o.reward[k]);
        const p = hudPoint(k);
        if (!calm) {
          ring(p.x, p.y, p.size * 1.6, 380);
          for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; spark(p.x, p.y, Math.cos(a) * .16, Math.sin(a) * .16, 420, 5, i % 2 ? '#bfefff' : '#ffe59a', .0002); }
          pills[k].pill.classList.add('bump');
        }
      });
      sound('spark', 'arrive');
      o.onArrive?.();
    }

    // um erro no desenho nunca deixa a tela presa: entrega o saldo e fecha
    function paint(now) {
      try { step(now); }
      catch (e) { console.warn(e); try { arrive(); } finally { finish(); } }
    }
    function step(now) {
      if (finished) return;
      const dt = Math.min(48, last ? now - last : 16); last = now;
      let t = calm ? T.arrive : Math.max(0, now - t0 + offset);
      const fly = seg(t, 0, T.fly), f = back(fly, 1.1);
      // bau: voa do mapa, treme, agacha e abre
      let x = lerp(geo.dx, 0, easeOut(fly)), y = lerp(geo.dy, 0, easeOut(fly)) - Math.sin(Math.PI * fly) * 46;
      let sx = lerp(geo.k0, 1, f), sy = sx, rot = 0;
      for (const [a, b, deg] of T.shake) if (t > a && t < b) {
        const p = (t - a) / (b - a), env = Math.sin(Math.PI * p);
        x += Math.sin((t - a) * .082) * deg * .62 * env; rot = Math.sin((t - a) * .064) * deg * .38 * env;
      }
      if (t > T.squash && t < T.pop) { const p = easeOut(seg(t, T.squash, T.pop)); sx *= 1 + .08 * p; sy *= 1 - .11 * p; }
      else if (t >= T.pop && t < T.pop + 520) {
        const p = t - T.pop, q = p < 110 ? lerp(-.11, .09, easeOut(p / 110)) : .09 * Math.cos((p - 110) / 66) * Math.exp(-(p - 110) / 130);
        sy *= 1 + q; sx *= 1 - q * .7;
      }
      stage.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + rot + 'deg) scale(' + sx + ',' + sy + ')';
      const deg = calm ? 104 : lidAngle(t);
      drawFrame(deg);
      drawLight(deg, t);
      const enter = seg(t, 0, 260);
      scrim.style.opacity = enter;
      hud.style.opacity = seg(t, 80, 340);
      shadow.style.opacity = seg(t, 200, T.fly);
      rays.style.opacity = calm ? .3 : .14 * seg(t, 300, T.pop) + .36 * seg(t, T.pop + 180, T.pop + T.open);
      if (!calm) rays.style.transform = 'translate(-50%,-50%) rotate(' + (t * .008) + 'deg)';
      const fp = calm ? 0 : seg(t, T.burst - 60, T.burst + 520);
      flash.style.opacity = fp > 0 && fp < 1 ? .8 * (fp < .22 ? fp / .22 : Math.pow(1 - (fp - .22) / .78, 1.6)) : 0;
      flash.style.transform = 'translate(-50%,-50%) scale(' + lerp(.55, 1.12, easeOut(fp)) + ')';

      // sons e explosao
      if (!calm && !arrived) {
        T.shake.forEach(([a], i) => { if (t >= a) sound(i < 2 ? 'land' : 'drum', 'knock' + i); });
        if (t >= T.pop) sound('chest');
        if (t >= T.burst && !played.burst) { played.burst = 1; burst(); } // o clarão só sai com a tampa já levantada
        if (t >= T.rise + 60) sound('create');
        if (t > T.burst && t < T.leave && Math.random() < dt / 70) spark(geo.mx + (Math.random() - .5) * geo.artW * .6, geo.my, (Math.random() - .5) * .03, -.06 - Math.random() * .12, 700 + Math.random() * 500, 2 + Math.random() * 4, '#ffe9a0', 0);
      }

      // diamante: sobe de dentro (atras da frente do bau) e voa ate o saldo
      if (t >= T.arrive) { gem.style.opacity = 0; arrive(); }
      else if (t < T.rise) gem.style.opacity = 0;
      else if (t < T.leave) {
        const g = gemAt(t);
        place(gem, stage, (g.x - geo.left) - g.size / 2, (g.y - geo.top) - g.size / 2, g.size, g.r, g.s);
        gem.style.opacity = 1;
      } else {
        const p = seg(t, T.leave, T.arrive), g = flightAt(kinds[0], p);
        place(gem, root, g.x - g.size / 2, g.y - g.size / 2, g.size, g.r, 1);
        gem.style.opacity = 1;
        // rastro por tempo (nao por quadro), igual em telas de 60 ou 120 Hz
        for (trail += dt; trail > 18; trail -= 18) spark(g.x + (Math.random() - .5) * g.size * .5, g.y + (Math.random() - .5) * g.size * .5, 0, .02, 330, 2 + Math.random() * 4, Math.random() < .5 ? '#bfefff' : '#fff2b0', 0);
        // segunda recompensa (moedas), quando houver
        if (kinds[1]) count(kinds[1], o.before[kinds[1]] + Math.round(o.reward[kinds[1]] * p));
      }

      const pop = seg(t, T.rise + 260, T.rise + 520), away = seg(t, T.leave, T.leave + 220);
      plus.style.opacity = calm ? 1 : pop * (1 - away);
      plus.style.top = (geo.my - geo.artW * .56 - geo.artW * .3) + 'px';
      plus.style.transform = 'translate(-50%,-50%) scale(' + (calm ? 1 : lerp(.4, 1, back(pop, 2))) + ')';

      drawParts(dt);
      if (!closing && !calm && t >= T.auto) close();
      if (closing) {
        const p = seg(now, closing, closing + T.fade);
        root.style.opacity = 1 - p;
        stage.style.transform += ' translateY(' + 30 * p + 'px) scale(' + (1 - .18 * p) + ')';
        if (p >= 1) return finish();
      }
      raf = requestAnimationFrame(paint);
    }

    // move o diamante entre o palco (atras da frente) e a tela inteira (voo), sem piscar
    function place(node, parent, x, y, size, r, s) {
      if (node.parentNode !== parent) { if (parent === stage) stage.insertBefore(node, base); else root.insertBefore(node, plus); }
      node.style.width = node.style.height = size + 'px';
      node.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + r + 'deg) scale(' + s + ')';
    }

    function close() { if (!closing) closing = performance.now(); }
    function finish() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', layout);
      document.removeEventListener('keydown', key, true);
      root.remove();
      cur = null;
      cache = null; // solta a folha e as imagens: so ocupam memoria enquanto o bau esta na tela
      done(true);
    }
    // toque: 1o pula para o premio no saldo; 2o fecha
    function skip() {
      if (finished || closing) return;
      const now = performance.now();
      if (now - t0 < 220) return;
      if (!arrived) {
        offset = T.arrive - (now - t0);
        played.knock0 = played.knock1 = played.knock2 = played.create = played.burst = 1;
        sound('chest');
        parts.length = 0;
        gem.style.opacity = 0;
        arrive();
        skippedAt = now;
      } else if (now - skippedAt > 260) close();
    }
    let skippedAt = -1e9;
    const key = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); skip(); } };
    root.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); skip(); });
    root.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', layout);
    layout();
    if (calm) { arrive(); setTimeout(close, 1500); }
    paint(performance.now());
    if (finished) return null;
    o.onStart?.(); // a cena ja esta na tela: agora o bau do mapa pode sumir
    return { skip, destroy: finish };
  }

  function fmt(n) { return window.I18N && I18N.num ? I18N.num(n) : (+n || 0).toLocaleString(window.I18N && I18N.lang === 'pt' ? 'pt-BR' : 'en-US'); }

  window.LRBauArea = {
    preload, open,
    // voltar do Android durante a espera: desiste da cena e o premio voa do jeito simples
    skip: () => (pending ? cancelWait() : cur?.skip()),
    close: () => { cancelWait(); cur?.destroy(); cache = null; },
    active: () => !!(cur || pending),
  };
})();

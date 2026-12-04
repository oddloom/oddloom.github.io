/* Lost Relics: motor do mapa v3 (tambor sem fim). Código próprio.
 * Por enquanto liga só com ?mapa=v3 (LRMap3.on). O game.js monta o contexto e chama LRMap3.build(ctx).
 * Regra de desempenho: durante a rolagem nada de relayout. Só transform/opacity nos elementos, um canvas pro chão,
 * ouvintes passivos e requestAnimationFrame apenas enquanto algo se move. */
(function () {
  'use strict';
  const DIR = 'assets/mapa/v3/';
  // Ambientes ao longo do caminho (arte do Design, pasta assets/mapa/v3). Nenhum nome aparece na tela: o cenário só vai mudando.
  // Cada trecho de ~12 fases é um ambiente; entre dois trechos há uma travessia (rio + ponte/escada) com a arte do ambiente que começa.
  // Ambiente novo do Design: acrescente R(n, ...) e ponha o índice em ORDER (nunca dois iguais em seguida, nem o último igual ao primeiro).
  // haze = névoa da crista (clara, escura). Sem arquivo, o ambiente usa textura desenhada por código (reserva).
  const R = (n, tone, haze) => { const sfx = n > 1 ? '-' + n : ''; return { sky: 'ceu' + sfx + '.webp', canopy: 'copa' + sfx + '.webp',
    ground: 'chao-' + n + '.webp', lite: 'chao-' + n + '-leve.webp', river: 'rio' + sfx + '.webp', bridge: 'ponte' + sfx + '.webp',
    marks: [1, 2, 3, 4].map((k) => 'r' + n + '-m0' + k + '.webp'), tone, air: tone, haze }; };
  const REGIONS = [
    R(1, ['#2f6d3c', '#79c46a'], ['226,238,208', '10,58,48']),     // selva ao amanhecer
    R(2, ['#2a2a4e', '#6d68c4'], ['205,190,245', '22,16,48']),     // caverna de cristais
    R(3, ['#3f9fa6', '#bfeee6'], ['236,250,246', '20,92,100']),    // lagoa de lótus
    R(4, ['#b48a52', '#e2c486'], ['252,236,196', '96,64,24']),     // areias douradas
    R(5, ['#3f8f7a', '#9fd8c4'], ['246,246,252', '52,66,108']),    // ilhas nas nuvens
  ];
  const ORDER = [0, 1, 2, 3, 4];
  const LENS = [12, 13, 11, 12, 14, 12, 11, 13];   // fases por trecho (varia um pouco pra não ficar mecânico)
  // alt/larg de cada marco e, se tiver, o ponto que brilha (fração x, y)
  const MARK = { 'r1-m01.webp': [393 / 230, 0.5, 0.2], 'r1-m02.webp': [345 / 300], 'r1-m03.webp': [354 / 350], 'r1-m04.webp': [402 / 335, 0.5, 0.42],
    'r2-m01.webp': [480 / 269, 0.55, 0.16], 'r2-m02.webp': [466 / 329], 'r2-m03.webp': [480 / 269], 'r2-m04.webp': [422 / 282, 0.5, 0.17],
    'r3-m01.webp': [401 / 364], 'r3-m02.webp': [405 / 282], 'r3-m03.webp': [354 / 332], 'r3-m04.webp': [276 / 356],
    'r4-m01.webp': [480 / 316], 'r4-m02.webp': [394 / 374], 'r4-m03.webp': [343 / 363], 'r4-m04.webp': [310 / 370],
    'r5-m01.webp': [480 / 317], 'r5-m02.webp': [480 / 289], 'r5-m03.webp': [480 / 293], 'r5-m04.webp': [480 / 317] };
  const DRUM = { crest: 0.25, base: 0.86, k: 3.2, sq: 1.15, shrink: 1.9, arch: 0.034, seam: 46, skyAt: 0.33, skyRatio: 1520 / 780 };
  const CHUNK = 512;                 // altura (mundo) de cada pedaço do chão pré-pintado

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const mod = (a, n) => ((a % n) + n) % n;

  // ---------- imagens sob demanda ----------
  const imgs = new Map();
  function image(src, onload) {
    let e = imgs.get(src);
    if (!e) {
      e = { im: new Image(), ok: false, wait: [] };
      imgs.set(src, e);
      e.im.decoding = 'async';
      // decodifica fora da thread principal antes de usar: o 1º drawImage não trava a rolagem
      const done = () => { e.ok = true; e.wait.splice(0).forEach((f) => f()); };
      e.im.onload = () => { if (e.im.decode) e.im.decode().then(done, done); else done(); };
      e.im.onerror = () => { e.wait.length = 0; };
      e.im.src = src;
    }
    if (!e.ok && onload) e.wait.push(onload);
    return e.ok ? e.im : null;
  }

  // ---------- texturas provisórias (regiões ainda sem arte) ----------
  const drawn = new Map();
  function paintedGround(z) {
    const key = 'g' + z; if (drawn.has(key)) return drawn.get(key);
    const c = document.createElement('canvas'), x = c.getContext('2d'), [a, b] = REGIONS[z].tone;
    c.width = 512; c.height = 1024;
    x.fillStyle = a; x.fillRect(0, 0, 512, 1024);
    let seed = 71 + z * 137; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const px = rnd() * 512, py = rnd() * 1024, r = 22 + rnd() * 70;
      for (const dx of [-512, 0, 512]) for (const dy of [-1024, 0, 1024]) {
        if (px + dx + r < 0 || px + dx - r > 512 || py + dy + r < 0 || py + dy - r > 1024) continue;
        const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, r);
        g.addColorStop(0, i % 3 ? b + '77' : '#0a1a2255'); g.addColorStop(1, b + '00');
        x.fillStyle = g; x.fillRect(px + dx - r, py + dy - r, r * 2, r * 2);
      }
    }
    drawn.set(key, c); return c;
  }
  function paintedCanopy(z) {
    const key = 'c' + z; if (drawn.has(key)) return drawn.get(key);
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 390; c.height = 130; x.fillStyle = REGIONS[z].tone[0];
    x.beginPath(); x.moveTo(0, 130); x.lineTo(0, 78);
    [[40, 40, 78, 70], [104, 24, 130, 66], [158, 52, 190, 44], [226, 36, 250, 74], [292, 30, 318, 58], [352, 46, 390, 78]].forEach((q) => x.quadraticCurveTo(q[0], q[1], q[2], q[3]));
    x.lineTo(390, 130); x.fill();
    const url = c.toDataURL(); drawn.set(key, url); return url;
  }
  let S = null; // estado do mapa montado

  function destroy() {
    if (!S) return;
    S.dead = true;
    cancelAnimationFrame(S.raf);
    S.timers.forEach(clearTimeout);
    S.off.forEach((f) => f());
    S.stage.remove();
    S = null;
  }

  function build(ctx) {
    destroy();
    const { screen, scroll, save, T } = ctx;
    const lite = ctx.lite, calm = ctx.calm;
    const total = ctx.LEVELS.length;
    const curIdx = clamp((save.unlocked || 1), 1, total) - 1;

    screen.classList.add('cc', 'sphere', 'm3', 'v3');
    screen.classList.toggle('m3-calm', calm);
    screen.classList.toggle('m3-lite', lite);
    screen.style.backgroundImage = 'none'; screen.style.background = '#0e1d1a';
    const oldBoard = scroll.querySelector('.cc-board:not(.m3-stage)'); if (oldBoard) oldBoard.remove();
    ctx.inner.innerHTML = ''; ctx.inner.className = ''; ctx.inner.style.cssText = 'display:none';
    scroll.onscroll = null; scroll.style.cssText = ''; scroll.scrollTop = 0;
    hud(ctx);

    const fullW = scroll.clientWidth, h = scroll.clientHeight;
    const w = Math.min(fullW, Math.round(h * 0.72));
    const stepY = Math.round(clamp(w * 0.36, 132, 156)), GZ = Math.round(stepY * 1.15), botPad = 120;
    const ns = clamp(w * 0.17, 54, 70);
    const cx = fullW / 2;

    // ---------- mundo: trechos de ambiente ----------
    const starts = [0];                                   // 1ª fase de cada trecho; o fim das fases reais sempre cai numa travessia
    for (let k = 0; starts[starts.length - 1] < total + 5000; k++) {
      const s0 = starts[starts.length - 1]; let s1 = s0 + LENS[k % LENS.length];
      if (s0 < total && s1 > total - 4) s1 = total;
      starts.push(s1);
    }
    const E = (z) => ORDER[z % ORDER.length];               // trecho -> ambiente
    const zoneFrom = (z) => starts[z];
    const zoneOf = (i) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= i) lo = m; else hi = m - 1; } return lo; };
    const gateZ = zoneOf(total);
    const ptY = (i) => botPad + i * stepY + zoneOf(Math.max(0, i)) * GZ + (i >= total ? GZ * 0.8 : 0);
    const ptX = (f) => w * (0.2 * Math.sin(f * 0.63 + 0.35) + 0.05 * Math.sin(f * 1.7 + 1.1));
    const yAt = (f) => { const i = Math.floor(f), t = f - i; return t ? ptY(i) + (ptY(i + 1) - ptY(i)) * t : ptY(i); };
    const idxAt = (y) => { // índice da última fase com ptY <= y
      let lo = 0, hi = starts[starts.length - 1];
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ptY(m) <= y) lo = m; else hi = m - 1; }
      return lo;
    };
    const zoneMid = (z) => (ptY(zoneFrom(z)) + ptY(zoneFrom(z) - 1)) / 2;
    const zoneAtY = (y) => { let z = zoneOf(idxAt(y)); if (y >= zoneMid(z + 1)) z++; else if (z > 0 && y < zoneMid(z)) z--; return z; };

    // ---------- tambor: a = d/R; y = A - F*sin(a)/(1+k(1-cos a)) ----------
    const A = h * DRUM.base, yH = h * DRUM.crest, k = DRUM.k;
    const conv = (a) => 1 / (1 + k * (1 - Math.cos(a)));
    const rise = (a) => Math.sin(a) * conv(a);
    const ac = Math.acos(k / (1 + k)), F = (A - yH) / rise(ac), R = F / DRUM.sq, edge = ac * R;
    const sAt = (d) => conv(clamp(d / R, 0, ac));
    const bulge = h * DRUM.arch;
    const arc = (X) => { const u = (X - cx) / cx; return bulge * Math.min(1.5, u * u); };
    const lift = (X, Y) => arc(X) * clamp((A - Y) / (A - yH), 0, 1);
    const camFor = (f) => yAt(f) - h * 0.24;
    const camMin = camFor(0), camMax = camFor(total + 4000);

    // ---------- DOM ----------
    const stage = document.createElement('div');
    stage.className = 'cc-board m3-stage';
    stage.style.setProperty('--ns', ns.toFixed(1) + 'px');
    const mk = (cls, parent) => { const e = document.createElement('div'); e.className = cls; e.setAttribute('aria-hidden', 'true'); (parent || stage).appendChild(e); return e; };
    const skyH = Math.ceil(Math.max(h, fullW * 1.08 * DRUM.skyRatio));
    const skies = [mk('m3-sky'), mk('m3-sky')];
    const copaH = Math.round(h * 0.12), copaTile = Math.round(copaH * 3);
    const copas = [mk('m3-copa'), mk('m3-copa')];
    copas.forEach((e) => { e.style.height = copaH + 'px'; e.style.top = Math.round(yH - copaH * 0.68) + 'px'; e.style.width = (fullW + copaTile) + 'px'; });
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.25); // chão pintado: 1,25 basta e alivia o celular
    const T0 = Math.floor(yH) - 2, cvH = Math.ceil(h - T0);
    const cv = document.createElement('canvas'); cv.className = 'm3-ground'; cv.setAttribute('aria-hidden', 'true');
    cv.width = Math.round(fullW * dpr); cv.height = Math.round(cvH * dpr);
    cv.style.cssText = 'top:' + T0 + 'px;width:' + fullW + 'px;height:' + cvH + 'px';
    stage.appendChild(cv);
    const g2 = cv.getContext('2d');
    const buf = document.createElement('canvas'); buf.width = cv.width; buf.height = cv.height;
    const bx = buf.getContext('2d');
    const mist = mk('m3-mist'); mist.style.top = Math.round(yH - 24) + 'px';
    const leaves = [];
    if (!lite && !calm) [[5, 0.16], [90, 0.3], [11, 0.55], [84, 0.72], [3, 0.9], [93, 1.05]].forEach((l, i) => {
      const e = mk('m3-leaf'); e.innerHTML = '<i style="animation-delay:-' + (i * 1.3).toFixed(1) + 's"></i>';
      leaves.push({ e, x: l[0] / 100 * fullW, y: l[1] * h, sp: 0.16 + (i % 3) * 0.07, size: 0.8 + (i % 3) * 0.3 });
    });
    const things = mk('m3-things'); things.removeAttribute('aria-hidden');
    scroll.appendChild(stage);

    const st = {
      dead: false, raf: 0, timers: [], off: [], stage,
      cam: 0, v: 0, mode: 'idle', tween: null, last: 0, dirty: true, drawnCam: NaN,
      litTo: curIdx, pinF: curIdx, seq: null, frames: [],
    };
    S = st;
    const later = (fn, ms) => st.timers.push(setTimeout(() => { if (!st.dead) fn(); }, ms));
    const invalidate = () => { if (!st.dead) { st.dirty = true; kick(); } };

    // ---------- chão pré-pintado ----------
    const tw = Math.round(w * 1.15), PW = tw * 2, rs = lite ? 0.75 : Math.min(1, window.devicePixelRatio || 1);
    const chunks = new Map();
    const seamAt = (wx) => DRUM.seam * Math.cos(2 * Math.PI * wx / PW);   // wx: mundo, 0 = meio da tela
    const dropChunks = () => { chunks.clear(); invalidate(); };
    const art = (z, key) => {
      let f = REGIONS[z][key]; if (!f) return null;
      if (key === 'ground' && lite && REGIONS[z].lite) f = REGIONS[z].lite;
      return image(DIR + f, dropChunks);
    };
    function warm() { // fora dos quadros de rolagem: regiões vizinhas e pedaços ao redor da câmera, um por vez
      if (st.dead) return;
      if (st.mode !== 'idle' || drag || st.seq) { later(warm, 600); return; }
      const here = zoneAtY(st.cam + edge * 0.5);
      for (const e of [E(here), E(here + 1), E(Math.max(0, here - 1))]) {
        const key = 'w' + e; if (warmed.has(key)) continue;
        if (REGIONS[e].ground) { if (!art(e, 'ground')) { later(warm, 200); return; } if (art(e, 'river')) riverStrip(ORDER.indexOf(e)); art(e, 'bridge'); image(DIR + REGIONS[e].sky); image(DIR + REGIONS[e].canopy); }
        else paintedGround(e);
        if (!REGIONS[e].canopy) paintedCanopy(e);
        warmed.add(key); later(warm, 40); return;
      }
      const n0 = Math.floor((st.cam - h * 0.2) / CHUNK), n1 = Math.floor((st.cam + edge) / CHUNK);
      for (const n of [n1 + 1, n0 - 1, n1 + 2]) if (n >= -1 && !chunks.has(n)) { chunk(n); later(warm, 60); return; }
      later(warm, 700);
    }
    const warmed = new Set();
    const groundOf = (z) => (REGIONS[E(z)].ground ? art(E(z), 'ground') : paintedGround(E(z)));
    const riverOf = (z) => art(E(z), 'river');
    const bridgeOf = (z) => (REGIONS[E(z)].bridge ? image(DIR + REGIONS[E(z)].bridge, invalidate) : null);
    // rio da travessia já curvado, pintado uma vez por ambiente (os pedaços do chão só copiam)
    const strips = new Map();
    function riverStrip(z) {
      const e = E(z); if (strips.has(e)) return strips.get(e);
      const rv = riverOf(z); if (!rv) return null;
      const rh = tw * rv.naturalHeight / rv.naturalWidth, H = rh + DRUM.seam * 2 + 4;
      const c = document.createElement('canvas'); c.width = Math.round(PW * rs); c.height = Math.round(H * rs);
      const x = c.getContext('2d'); x.scale(rs, rs);
      const Y = (rel) => DRUM.seam + rh / 2 + 2 - rel;   // rel = altura em relação ao meio da travessia
      for (let px = 0; px < PW;) {
        const left = tw - (px % tw), sw = Math.min(8, left, PW - px), u = (px % tw) / tw;
        const ya = Y(seamAt(px - tw / 2)), yb = Y(seamAt(px + sw - tw / 2));
        x.save(); x.transform(1, (yb - ya) / sw, 0, 1, px, ya - rh / 2);
        x.drawImage(rv, u * rv.naturalWidth, 0, sw / tw * rv.naturalWidth, rv.naturalHeight, 0, 0, sw + 0.8, rh);
        x.restore(); px += sw;
      }
      const out = { c, rh, H }; strips.set(e, out); return out;
    }
    function paintChunk(n) {
      const c = document.createElement('canvas'); c.width = Math.round(PW * rs); c.height = Math.round(CHUNK * rs);
      const x = c.getContext('2d'); x.scale(rs, rs);
      const y0 = n * CHUNK, y1 = y0 + CHUNK, Y = (wy) => y1 - wy;
      const wxOf = (px) => px - tw / 2;              // x do pedaço -> x do mundo
      x.fillStyle = REGIONS[E(zoneAtY(y0 + CHUNK / 2))].tone[0]; x.fillRect(0, 0, PW, CHUNK);
      const zA = zoneOf(idxAt(y0 - 400)), zB = zoneOf(idxAt(y1 + 400));
      for (let z = zA; z <= zB; z++) {
        const g0 = z === 0 ? -1e5 : zoneMid(z), g1 = zoneMid(z + 1) + DRUM.seam + 60;
        if (g1 < y0 || g0 - DRUM.seam > y1) continue;
        const tile = groundOf(z); if (!tile) continue;
        const tH = tw * (tile.naturalHeight || tile.height) / (tile.naturalWidth || tile.width);
        const lo = Math.max(g0 - DRUM.seam, y0), hi = Math.min(g1, y1); if (hi <= lo) continue;
        x.save(); x.beginPath();
        if (z) { x.moveTo(0, Y(Math.min(g1, y1 + 80))); for (let px = 0; px <= PW + 8; px += 8) x.lineTo(px, Y(g0 + seamAt(wxOf(px)))); x.lineTo(PW + 8, Y(Math.min(g1, y1 + 80))); x.closePath(); }
        else x.rect(0, Y(hi), PW, hi - lo);
        x.clip();
        for (let r = Math.floor(lo / tH); r * tH < hi; r++) for (let j = 0; j < 2; j++) x.drawImage(tile, j * tw, Y((r + 1) * tH), tw + 0.7, tH + 0.7);
        x.restore();
      }
      for (let z = Math.max(1, zA); z <= zB + 1; z++) {
        const sr = riverStrip(z); if (!sr) continue;
        const m = zoneMid(z), top = m + DRUM.seam + sr.rh / 2 + 2;
        if (top - sr.H > y1 || top < y0) continue;
        x.drawImage(sr.c, 0, Y(top), PW, sr.H);
      }
      return c;
    }
    function chunk(n) {
      let c = chunks.get(n);
      if (c) { chunks.delete(n); chunks.set(n, c); return c; }
      c = paintChunk(n); chunks.set(n, c);
      if (chunks.size > 9) chunks.delete(chunks.keys().next().value);
      return c;
    }
    let ahead = 0;
    function prepaint() { // pinta o próximo pedaço fora do quadro, pra não engasgar quando ele chegar
      if (ahead || st.dead) return;
      const dirn = st.v < 0 ? -1 : 1;
      const n = Math.floor((st.cam + (dirn > 0 ? edge + CHUNK * 0.7 : -h * 0.2 - CHUNK * 0.7)) / CHUNK);
      if (chunks.has(n)) return;
      ahead = 1; later(() => { ahead = 0; chunk(n); }, 0);
    }

    // faixas do tambor entre a linha da frente e a crista
    const bands = [];
    for (let a = 0.002, a0 = 0, y0 = A; ; a += 0.002) {
      const end = a >= ac, b = end ? ac : a, y = A - F * rise(b);
      const tall = y0 - y;
      if (end || tall >= 10 || (tall >= 4 && conv(a0) - conv(b) >= 0.018)) { bands.push({ y0, y1: y, s: conv((a0 + b) / 2), d0: a0 * R, d1: b * R }); a0 = b; y0 = y; }
      if (end) break;
    }
    // névoa da crista (segue o arco como um círculo bem grande) e recorte liso da borda do mundo
    const Rc = (cx * cx) / (2 * bulge), deep = h * 0.15;
    let fade = null, fadeKey = '';
    const mixRgb = (p, q, t) => p.split(',').map((v, i) => Math.round(+v + (q.split(',')[i] - v) * t)).join(',');
    function hazeFor(z0, z1, t) {
      const key = z0 + '|' + z1 + '|' + t.toFixed(2); if (key === fadeKey) return fade;
      const lo = mixRgb(REGIONS[z0].haze[0], REGIONS[z1].haze[0], t), hi = mixRgb(REGIONS[z0].haze[1], REGIONS[z1].haze[1], t);
      fade = bx.createRadialGradient(cx, yH + Rc, Rc - deep, cx, yH + Rc, Rc);
      fade.addColorStop(1, 'rgba(' + lo + ',.95)'); fade.addColorStop(0.88, 'rgba(' + lo + ',.5)'); fade.addColorStop(0.6, 'rgba(' + hi + ',.26)'); fade.addColorStop(0, 'rgba(' + hi + ',0)');
      fadeKey = key; return fade;
    }
    let hz = [0, 0, 0];
    const sky = new Path2D();
    sky.moveTo(0, yH - 4); sky.lineTo(fullW, yH - 4); sky.lineTo(fullW, yH + arc(fullW) + 1.6); sky.quadraticCurveTo(cx, yH - bulge + 1.6, 0, yH + arc(0) + 1.6); sky.closePath();
    function slice(lo, hi, yLo, yHi, s) { // mundo lo..hi (lo mais perto) desenhado entre as linhas de tela yLo (baixo) e yHi (cima)
      const dw = PW * s; let dx0 = mod(cx - tw / 2 * s, dw); if (dx0 > 0) dx0 -= dw;
      let a = lo;
      while (hi - a > 0.01) {
        const n = Math.floor(a / CHUNK), top = Math.min(hi, (n + 1) * CHUNK), c = chunk(n);
        const f0 = (a - lo) / (hi - lo), f1 = (top - lo) / (hi - lo), sy0 = yLo + (yHi - yLo) * f0, sy1 = yLo + (yHi - yLo) * f1;
        const srcY = ((n + 1) * CHUNK - top) * rs, srcH = (top - a) * rs;
        for (let dx = dx0; dx < fullW; dx += dw) bx.drawImage(c, 0, srcY, c.width, srcH, dx, sy1, dw + 0.6, sy0 - sy1 + 0.7);
        a = top;
      }
    }
    const bridgeAt = new Map();
    const crossing = (z) => { let p = bridgeAt.get(z); if (!p) { const wx = ptX(zoneFrom(z) - 0.5); p = { z, wx, mid: zoneMid(z) + seamAt(wx) }; bridgeAt.set(z, p); } return p; };
    function bridge(lo, hi, yLo, yHi, s) {
      const z1 = zoneOf(idxAt(hi + 300)) + 1;
      for (let z = Math.max(1, zoneOf(idxAt(lo - 300))); z <= z1; z++) {
        const p = crossing(z);
        if (p.mid + 200 < lo || p.mid - 200 > hi) continue;
        const br = bridgeOf(z); if (!br) continue;
        const bw = Math.min(160, w * 0.4), bh = bw * br.naturalHeight / br.naturalWidth, g0 = p.mid - bh / 2;
        const l = Math.max(lo, g0), t = Math.min(hi, g0 + bh); if (t <= l) continue;
        const sy0 = yLo + (yHi - yLo) * (l - lo) / (hi - lo), sy1 = yLo + (yHi - yLo) * (t - lo) / (hi - lo);
        bx.drawImage(br, 0, (g0 + bh - t) / bh * br.naturalHeight, br.naturalWidth, (t - l) / bh * br.naturalHeight, cx + (p.wx - bw / 2) * s, sy1, bw * s, sy0 - sy1 + 0.7);
      }
    }
    // colunas do arco: largas no meio (quase plano), estreitas nas bordas
    const cols = [];
    for (let x = 0; x < cv.width;) {
      let n = Math.round(3 * dpr);
      while (n < 22 * dpr && x + n < cv.width && Math.abs(arc((x + n + 2) / dpr) - arc((x + 2) / dpr)) < 1.15) n += 2;
      n = Math.min(n, cv.width - x);
      cols.push([x, n, arc((x + n / 2) / dpr) * dpr]); x += n;
    }
    function drawGround(cam) {
      bx.setTransform(dpr, 0, 0, dpr, 0, -T0 * dpr); bx.clearRect(0, T0, fullW, cvH);
      const near = cam - (h + 4 - A) / F * R;
      slice(near, cam, h + 4, A, 1); bridge(near, cam, h + 4, A, 1);
      for (const b of bands) { slice(cam + b.d0, cam + b.d1, b.y0, b.y1, b.s); bridge(cam + b.d0, cam + b.d1, b.y0, b.y1, b.s); }
      // arco da crista: o miolo fica mais alto; cada coluna é descida um pouco
      g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, cv.width, cv.height);
      const split = Math.round((A - T0) * dpr), crestPx = (yH - T0) * dpr;
      g2.drawImage(buf, 0, split, cv.width, cv.height - split, 0, split, cv.width, cv.height - split);
      for (const [x, n, o] of cols) g2.drawImage(buf, x, crestPx, n, split - crestPx + 1, x, crestPx + o - 1.5 * dpr, n + 0.6, split - crestPx - o + 1 + 1.5 * dpr);
      g2.setTransform(dpr, 0, 0, dpr, 0, -T0 * dpr);
      g2.globalCompositeOperation = 'source-atop'; g2.fillStyle = hazeFor(hz[0], hz[1], hz[2]); g2.fillRect(0, yH - 4, fullW, deep + bulge * 1.6);
      g2.globalCompositeOperation = 'destination-out'; g2.fillStyle = '#000'; g2.fill(sky);
      g2.globalCompositeOperation = 'source-over';
    }

    // ---------- coisas em pé: fases, marcos, placa "em breve", marcador ----------
    const live = new Map();
    const img = (src, cls, style) => '<img class="' + cls + '" src="' + src + '" alt="" decoding="async" style="' + (style || '') + '">';
    function nodeState(i) {
      const id = i + 1, real = i < total, L = real ? ctx.LEVELS[i] : null, stars = real ? save.stars[id] || 0 : 0;
      let locked = !real || id > (save.unlocked || 1);
      if (st.seq && !st.seq.unlocked && i === st.seq.to) locked = true;   // ainda esperando o marcador chegar
      const current = !locked && i === curIdx && !stars;
      const name = locked ? 'bloqueada' : current ? 'atual' : (save.hardBest && save.hardBest[id]) || (L && L.boss && stars > 0) ? 'dificil' : 'normal';
      return { id, real, L, stars: locked ? 0 : stars, locked, current, name };
    }
    function nodeHtml(i) {
      const q = nodeState(i);
      const cls = 'node simple art-v2 state-' + q.name + (q.stars ? ' done' : '') + (q.L && q.L.boss ? ' boss' : '') + (q.locked ? ' locked' : '') + (q.current ? ' current' : '') + (q.real ? '' : ' future');
      const stars = q.stars > 0 ? '<span class="node-stars" aria-hidden="true">' + [1, 2, 3].map((n) => '<i class="' + (n <= q.stars ? 'on' : '') + '">★</i>').join('') + '</span>' : '';
      const crown = q.stars === 3 && ((q.L && q.L.boss) || (save.hardBest && save.hardBest[q.id]));
      const badge = crown ? img('assets/mapa/cc/i-coroa.webp', 'cc-badge crown') : q.L && q.L.boss ? img('assets/mapa/cc/i-caveira.webp', 'cc-badge skull') : '';
      return '<button type="button" class="' + cls + '" data-id="' + q.id + '"' + (q.locked ? ' disabled' : '') + ' aria-label="' + T('level') + ' ' + q.id + (q.locked ? ' (' + T('map.locked') + ')' : '') + '">' +
        ctx.nodeFace(q.id, q.name) + stars + badge + '</button>';
    }
    function make(key, cls, html) {
      let it = live.get(key); if (it) return it;
      const el = document.createElement('div'); el.className = 'cc-at ' + cls; el.innerHTML = html; el.style.visibility = 'hidden';
      things.appendChild(el);
      it = { key, el, shown: false, z: 0, tf: '' }; live.set(key, it); return it;
    }
    // marcos: cada arquivo aparece uma única vez, um a cada 4 botões, do lado livre da trilha
    const markCache = new Map();
    function zoneMarks(z) {
      let list = markCache.get(z); if (list) return list;
      list = []; const e = E(z), len = zoneFrom(z + 1) - zoneFrom(z), sp = (len - 2) / 4;
      REGIONS[e].marks.forEach((f, n) => {
        const i = zoneFrom(z) + Math.round(1.5 + n * sp); if (i >= zoneFrom(z + 1) - 1) return;
        const left = ptX(i + 0.5) > 0, q = MARK[f] || [1.35], size = Math.round(Math.min(144, w * 0.35) * (q[0] > 1.5 ? 0.9 : 1)), gl = q.length > 1 && !calm && !lite;
        list.push({ key: 'm' + z + '_' + n, wy: yAt(i + 0.5), wx: w * (left ? -0.38 : 0.38), size, h: size * q[0],
          html: () => img(DIR + f, 'cc-prop m3-mark', 'width:' + size + 'px') + (gl ? '<i class="m3-glint" style="left:' + Math.round((q[1] - 0.5) * size) + 'px;bottom:' + Math.round((1 - q[2]) * q[0] * size) + 'px;animation-delay:-' + (n * 0.7).toFixed(1) + 's"></i>' : '') });
      });
      markCache.set(z, list); return list;
    }
    function marksNear(cam) { const out = [], z1 = zoneOf(idxAt(cam + edge + 700)); for (let z = zoneOf(idxAt(cam - h * 0.5)); z <= z1; z++) out.push(...zoneMarks(z)); return out; }
    const soon = { key: 'soon', wy: zoneMid(gateZ) + stepY * 0.55, wx: 0, h: 70 };
    // marcador do jogador (avatar escolhido na Loja ou o explorador)
    const pin = document.createElement('div'); pin.className = 'cc-at cc-pin'; pin.setAttribute('aria-hidden', 'true');
    const badge = /cc-face gem/.test(ctx.avatarHtml) ? '<span class="m3-av">' + ctx.avatarHtml + '</span>' : '';
    pin.innerHTML = '<div class="cc-pin-body m3-pin"><img class="cc-pin-frame" alt="" src="' + DIR + 'marcador.webp">' + badge + '</div>';
    things.appendChild(pin);

    function place(it, X, foot, s, anchor, tall, rank) {
      // foot = linha da superfície onde o objeto apoia. Acima da crista ele está atrás do tambor: o canvas do chão o cobre.
      const sink = yH - foot;
      if (sink >= tall) { hide(it); return null; }
      const behind = sink > 0;
      const fy = behind ? yH + sink + arc(X) : foot + lift(X, foot);
      const y = fy - anchor;
      const tf = 'translate3d(' + X.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
      if (tf !== it.tf) { it.tf = tf; it.el.style.transform = tf; }
      const z = (behind ? 10000 : 20000) - rank;
      if (z !== it.z) { it.z = z; it.el.style.zIndex = z; }
      if (!it.shown) { it.shown = true; it.el.style.visibility = 'visible'; }
      return { x: X, y };
    }
    function hide(it) { if (it.shown) { it.shown = false; it.el.style.visibility = 'hidden'; } }

    let shownNodes = [];
    const pinItem = { el: pin, shown: true, z: 0, tf: '' };
    function layoutThings(cam) {
      const iLo = Math.max(0, idxAt(cam - h * 0.3) - 1), iHi = idxAt(cam + edge + 900) + 1;
      const want = new Set();
      const list = [];
      let prev = null;
      for (let i = iLo; i <= iHi; i++) {
        const d = ptY(i) - cam, c = sAt(d), s = Math.pow(c, DRUM.shrink), r = ns * 0.5 * s;
        const it = make('n' + i, 'n', ''); if (!it.html) { it.html = true; it.el.innerHTML = nodeHtml(i); it.starred = !!it.el.querySelector('.node-stars'); applySeqLook(i, it); }
        want.add(it.key);
        const flat = d <= edge ? (d <= 0 ? A - F * d / R : A - F * rise(d / R)) : yH - (d - edge) * 0.35;
        let foot = flat + r;
        if (prev) { // sem sobrepor: quem não cabe vai pra trás da crista
          const gap = ns * (prev.s + s) / 2 + ((it.starred ? 22 : 0) + 16) * s;
          if (foot - r > prev.foot - prev.r - gap) foot = prev.foot - prev.r - gap + r;
        }
        const n = { i, it, s, r, foot, X: cx + ptX(i) * c };
        prev = n; list.push(n);
      }
      shownNodes = [];
      for (const n of list) {
        if (n.foot - n.r > h + 90) { hide(n.it); n.off = true; } // saiu por baixo (continua valendo pra trilha)
        else if (!place(n.it, n.X, n.foot, n.s, n.r, 2 * n.r + (n.it.starred ? 20 * n.s : 4), n.i - iLo)) n.hidden = true;
        // posição "virtual" (sem arco) usada pela trilha e pelo marcador
        shownNodes.push({ i: n.i, x: n.X, y: n.foot - n.r, s: n.s, sy: n.s * Math.max(0.8, Math.min(1, 0.6 + 0.4 * n.s)), stars: n.it.starred && !(st.seq && st.seq.hideStars.has(n.i)), hidden: n.hidden });
      }
      for (const m of marksNear(cam)) {
        const d = m.wy - cam;
        if (d < -h * 0.45 || d > edge + 700) continue;
        const c = sAt(d), s = d <= 0 ? 1 : Math.pow(c, DRUM.shrink);
        const flat = d <= edge ? (d <= 0 ? A - F * d / R : A - F * rise(d / R)) : yH - (d - edge) * 0.35;
        const it = make(m.key, 'deco', ''); if (!it.html) { it.html = true; it.el.innerHTML = m.html(); }
        want.add(m.key);
        place(it, cx + m.wx * c, flat, s, 0, m.h * s, clamp(Math.round(d / 10) + 200, 0, 9000));
      }
      { const d = soon.wy - cam;
        if (d > -h * 0.3 && d < edge + 500) {
          const c = sAt(d), s = d <= 0 ? 1 : Math.pow(c, DRUM.shrink * 0.8);
          const it = make('soon', 'soon', ''); if (!it.html) { it.html = true; it.el.innerHTML = '<div class="cc-soon"><strong>' + T('map.cc.soon') + '</strong><small>' + T('map.soon.sub') + '</small></div>'; }
          want.add('soon');
          const flat = d <= edge ? (d <= 0 ? A - F * d / R : A - F * rise(d / R)) : yH - (d - edge) * 0.35;
          place(it, cx, flat, s, 0, 80 * s, 1);
        } }
      for (const [key, it] of live) {
        if (want.has(key)) continue;
        hide(it);
        if (key[0] === 'n') { const i = +key.slice(1); if (i < iLo - 6 || i > iHi + 6) { it.el.remove(); live.delete(key); } }
        else { it.el.remove(); live.delete(key); }
      }
    }

    // ---------- trilha pontilhada e marcador ----------
    function curve(list, j) { // Bézier (Catmull-Rom) entre os botões j e j+1, em tela
      const p0 = list[j - 1] || list[j], a = list[j], b = list[j + 1], p3 = list[j + 2] || b;
      const c1x = a.x + (b.x - p0.x) / 6, c1y = a.y + (b.y - p0.y) / 6, c2x = b.x - (p3.x - a.x) / 6, c2y = b.y - (p3.y - a.y) / 6;
      return (t) => { const u = 1 - t; return [u * u * u * a.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * b.x, u * u * u * a.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * b.y]; };
    }
    // ponto da trilha pré-desenhado (sombra + contorno): 1 drawImage por ponto em vez de 3 caminhos
    const dotSprite = (fill, line) => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
      x.fillStyle = 'rgba(0,0,0,.34)'; x.beginPath(); x.ellipse(16, 18, 10.4, 10.4, 0, 0, 7); x.fill();
      x.fillStyle = fill; x.beginPath(); x.arc(16, 16, 8, 0, 7); x.fill(); x.lineWidth = 1.6; x.strokeStyle = line; x.stroke(); return c; };
    const dotLit = dotSprite('#ffe08a', 'rgba(110,70,0,.55)'), dotOff = dotSprite('rgba(255,255,255,.92)', 'rgba(30,40,40,.5)');
    function drawTrail() {
      const list = shownNodes; if (list.length < 2) return;
      const near = list.filter((n) => n.y > yH - 60 && n.y < h + 220);
      const blocked = (x, y, r) => near.some((n) => {
        const dx = x - n.x, dy = y - n.y, rx = ns * 0.56 * n.s + r, ry = ns * 0.56 * n.sy + r;
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) < 1) return true;
        return n.stars && dy > 0 && dy < (ns * 0.54 + 20) * n.sy + r && Math.abs(dx) < ns * 0.48 * n.s + r;
      });
      g2.setTransform(dpr, 0, 0, dpr, 0, -T0 * dpr);
      for (let j = 0; j + 1 < list.length; j++) {
        const a = list[j], b = list[j + 1];
        if (Math.max(a.y, b.y) < yH || Math.min(a.y, b.y) > h + 30) continue;
        const at = curve(list, j);
        let [px, py] = at(0), acc = 0;
        for (let q = 1; q <= 120; q++) {
          const t = q / 120, [x, y] = at(t), s = a.s + (b.s - a.s) * t, sy = a.sy + (b.sy - a.sy) * t;
          acc += Math.hypot(x - px, y - py); px = x; py = y;
          if (acc < 12 * s) continue;
          acc = 0;
          const u = a.i + t, lit = u <= st.litTo, hot = st.seq && st.seq.walking && lit ? Math.max(0, 1 - (st.litTo - u) / 0.28) : 0;
          const r = (lit ? 4.3 : 3.7) * s * (1 + hot * 0.7);
          if (y < yH + 3 || blocked(x, y, r)) continue;
          const yy = y + lift(x, y), ry = r * 0.85 * sy / s;
          if (hot > 0) { g2.fillStyle = 'rgba(255,214,90,' + (0.45 * hot).toFixed(2) + ')'; g2.beginPath(); g2.ellipse(x, yy, r * 2.4, ry * 2.4, 0, 0, 7); g2.fill(); }
          const sp = lit ? dotLit : dotOff, k = r / 8;
          g2.drawImage(sp, x - 16 * k, yy - 16 * k * ry / r, 32 * k, 32 * k * ry / r);
        }
      }
    }
    function placePin() {
      const list = shownNodes, f = st.pinF, i = Math.floor(f + 1e-6), t = Math.max(0, f - i);
      const j = list.findIndex((n) => n.i === i);
      if (j < 0 || (t > 0.001 && !list[j + 1])) { hide(pinItem); return; }
      const a = list[j], b = list[j + 1] || a;
      if (a.hidden && (t <= 0.001 || b.hidden)) { hide(pinItem); return; } // a fase dele está atrás da crista
      const [x, y] = t > 0.001 ? curve(list, j)(t) : [a.x, a.y];
      const s = a.s + (b.s - a.s) * t;
      const hop = st.seq && st.seq.walking ? Math.abs(Math.sin(f * Math.PI * 4)) * 12 * s : 0;
      const r = ns * 0.42 * s, foot = y - r - hop;
      place(pinItem, x, foot, Math.max(s, 0.55), 0, 90 * Math.max(s, 0.55), -9000);
    }

    // ---------- céu, copa e folhas (paralaxe) ----------
    let skyKey = '';
    function setSky(el, z) {
      const q = REGIONS[z];
      if (q.sky) { el.style.background = 'url(' + DIR + q.sky + ') 50% ' + Math.round(yH - fullW * 1.08 * DRUM.skyRatio * DRUM.skyAt) + 'px / 100% auto no-repeat, #d9e6d3'; }
      else el.style.background = 'linear-gradient(' + q.air[0] + ' 0, ' + q.air[1] + ' ' + Math.round((yH + 20) / skyH * 100) + '%, ' + q.air[1] + ')';
    }
    function setCopa(el, z) {
      const q = REGIONS[z];
      el.style.backgroundImage = 'url(' + (q.canopy ? DIR + q.canopy : paintedCanopy(z)) + ')';
      el.classList.toggle('drawn', !q.canopy);
    }
    function parallax(cam) {
      const far = cam + edge * 0.75, z = zoneAtY(far - 300);
      const t = clamp((far - zoneMid(z + 1) + 300) / 600, 0, 1);
      const e0 = E(z), e1 = E(z + 1), key = e0 + '|' + e1;
      if (key !== skyKey) { skyKey = key; setSky(skies[0], e0); setSky(skies[1], e1); setCopa(copas[0], e0); setCopa(copas[1], e1); }
      hz = [e0, e1, Math.round(t * 20) / 20];
      const op = t.toFixed(3);
      if (skies[1].dataset.op !== op) { skies[1].dataset.op = op; skies[1].style.opacity = op; copas[1].style.opacity = op; copas[0].style.opacity = (1 - t * t).toFixed(3); }
      if (!calm) {
        const sway = Math.sin(cam / 2300), tf = 'translate3d(' + (sway * fullW * 0.025).toFixed(1) + 'px,' + (Math.sin(cam / 900) * 5).toFixed(1) + 'px,0)';
        skies[0].style.transform = tf; skies[1].style.transform = tf;
        const copa = 'translate3d(' + (-mod(cam * 0.07, copaTile)).toFixed(1) + 'px,0,0)';
        copas[0].style.transform = copa; copas[1].style.transform = copa;
        for (const l of leaves) l.e.style.transform = 'translate3d(' + l.x.toFixed(0) + 'px,' + (mod(l.y + cam * (DRUM.sq + l.sp), h + 80) - 40).toFixed(1) + 'px,0) scale(' + l.size + ')';
      }
    }

    function render() {
      const cam = st.cam;
      parallax(cam);
      drawGround(cam);
      layoutThings(cam);
      drawTrail();
      placePin();
      backBtn.classList.toggle('on', !st.seq && Math.abs(cam - camFor(curIdx)) > stepY * 4);
      st.drawnCam = cam; st.dirty = false;
      prepaint();
    }

    // ---------- câmera: arrasto, inércia, elástico, deslize automático ----------
    const rubber = (over) => (over * h * 0.55) / (h + 0.55 * Math.abs(over));
    const bounded = (raw) => (raw < camMin ? camMin + (calm ? 0 : rubber(raw - camMin)) : raw > camMax ? camMax + (calm ? 0 : rubber(raw - camMax)) : raw);
    function step(dt, now) {
      if (st.mode === 'glide') {
        st.cam += st.v * dt; st.v *= Math.exp(-dt * (calm ? 7 : 2.15));
        if (st.cam < camMin || st.cam > camMax) { if (calm) { st.cam = clamp(st.cam, camMin, camMax); st.mode = 'idle'; st.v = 0; } else st.mode = 'spring'; }
        else if (Math.abs(st.v) < 12) { st.mode = 'idle'; st.v = 0; }
      } else if (st.mode === 'spring') {
        const to = clamp(st.cam, camMin, camMax) !== st.cam ? clamp(st.cam, camMin, camMax) : st.to;
        st.to = to;
        for (let left = dt; left > 0; left -= 1 / 120) { const d = Math.min(left, 1 / 120); st.v += (-170 * (st.cam - to) - 26 * st.v) * d; st.cam += st.v * d; }
        if (Math.abs(st.cam - to) < 0.4 && Math.abs(st.v) < 8) { st.cam = to; st.v = 0; st.mode = 'idle'; }
      } else if (st.mode === 'tween') {
        const q = st.tween, kk = clamp((now - q.t0) / q.dur, 0, 1);
        st.cam = q.from + (q.to - q.from) * q.ease(kk);
        if (kk >= 1) { st.mode = 'idle'; st.tween = null; }
      }
    }
    function frame(now) {
      st.raf = 0;
      if (st.dead || !ctx.isMap()) return;
      const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 1 / 60; st.last = now;
      step(dt, now);
      const seqRunning = st.seq && seqStep(now);
      const t0 = performance.now();
      if (st.dirty || st.cam !== st.drawnCam || seqRunning) { render(); st.frames.push(performance.now() - t0); if (st.frames.length > 600) st.frames.shift(); }
      if (st.mode === 'glide' || st.mode === 'spring' || st.mode === 'tween' || seqRunning || st.dirty) kick(); else st.last = 0;
    }
    function kick() { if (!st.raf && !st.dead) st.raf = requestAnimationFrame(frame); }
    function glideTo(to, dur, ease) {
      to = clamp(to, camMin, camMax);
      if (calm || dur <= 0) { st.cam = to; st.mode = 'idle'; st.v = 0; invalidate(); return; }
      st.mode = 'tween'; st.v = 0; st.tween = { from: st.cam, to, t0: performance.now(), dur, ease: ease || easeInOut }; kick();
    }

    let drag = null, swallow = false;
    const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); st.off.push(() => target.removeEventListener(type, fn, opt)); };
    on(stage, 'pointerdown', (e) => {
      if (drag || (e.pointerType === 'mouse' && e.button)) return;
      swallow = (st.mode === 'glide' && Math.abs(st.v) > 90) || st.mode === 'spring'; // toque pra segurar o mapa não abre fase
      st.mode = 'idle'; st.v = 0;
      if (st.seq) st.seq.follow = false;
      drag = { id: e.pointerId, y: e.clientY, base: st.cam, moved: false, trail: [[e.timeStamp, st.cam]] };
    }, { passive: true });
    on(window, 'pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (!drag.moved) { if (Math.abs(dy) < 7) return; drag.moved = true; drag.y = e.clientY; return; }
      const raw = drag.base + (e.clientY - drag.y) / DRUM.sq;
      st.cam = bounded(raw);
      drag.trail.push([e.timeStamp, raw]); while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 110) drag.trail.shift();
      kick();
    }, { passive: true });
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (d.moved) swallow = true;
      const a = d.trail[0], b = d.trail[d.trail.length - 1];
      let v = e.type === 'pointercancel' || e.timeStamp - b[0] > 90 || b[0] - a[0] < 8 ? 0 : (b[1] - a[1]) / ((b[0] - a[0]) / 1000);
      v = clamp(v, -7000, 7000);
      if (st.cam < camMin || st.cam > camMax) { st.v = 0; st.to = clamp(st.cam, camMin, camMax); st.mode = 'spring'; }
      else if (d.moved && Math.abs(v) > 40) { st.v = v; st.mode = 'glide'; }
      kick();
    };
    on(window, 'pointerup', release, { passive: true });
    on(window, 'pointercancel', release, { passive: true });
    on(stage, 'wheel', (e) => {
      if (st.seq) st.seq.follow = false;
      const push = -e.deltaY * (e.deltaMode ? 30 : 1) * 2.1;
      st.v = clamp((st.mode === 'glide' ? st.v : 0) + push, -5000, 5000); st.mode = 'glide'; kick();
    }, { passive: true });
    on(stage, 'click', (e) => {
      if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; }
      const b = e.target.closest('.node');
      if (!b || b.disabled || b.classList.contains('locked')) return;
      ctx.openLevel(+b.dataset.id);
    }, true);
    on(scroll, 'scroll', () => { scroll.scrollTop = 0; scroll.scrollLeft = 0; }, { passive: true }); // foco por teclado não pode empurrar o palco
    on(things, 'focusin', (e) => { const b = e.target.closest('.node'); if (b && !drag && e.target.matches(':focus-visible')) glideTo(camFor(+b.dataset.id - 1), 350, easeOut); });
    on(document, 'visibilitychange', () => { st.last = 0; if (!document.hidden) invalidate(); });

    // botão de voltar pra fase atual (aparece quando o jogador vai longe)
    const backBtn = document.createElement('button');
    backBtn.type = 'button'; backBtn.className = 'm3-return'; backBtn.setAttribute('aria-label', T('level') + ' ' + (curIdx + 1));
    backBtn.innerHTML = '<img class="cc-pin-frame" alt="" src="' + DIR + 'marcador.webp">';
    backBtn.onclick = (e) => { e.stopPropagation(); ctx.Sound.play('click'); glideTo(camFor(curIdx), clamp(Math.abs(st.cam - camFor(curIdx)) * 0.5, 450, 1100)); };
    backBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    stage.appendChild(backBtn);

    // ---------- depois de uma vitória: estrelas, pontos acendendo, marcador andando, botão novo ----------
    function applySeqLook(i, it) {
      if (!st.seq) return;
      if (st.seq.hideStars.has(i)) it.el.classList.add('m3-wait-stars');
      else if (st.seq.popped.has(i)) it.el.classList.add('m3-stars-on');
    }
    function popStars(i) {
      const q = st.seq; if (!q.hideStars.delete(i)) return;
      q.popped.add(i);
      const it = live.get('n' + i);
      if (it) { it.el.classList.remove('m3-wait-stars'); it.el.classList.add('m3-stars-pop'); }
      const n = save.stars[i + 1] || 0;
      for (let s = 0; s < n; s++) later(() => ctx.Sound.play('click'), 90 + s * 220);
    }
    function unlock() {
      const q = st.seq; q.unlocked = true;
      const it = live.get('n' + q.to);
      if (it) { it.el.innerHTML = nodeHtml(q.to); it.starred = !!it.el.querySelector('.node-stars'); it.el.classList.add('m3-unlock'); const ring = document.createElement('i'); ring.className = 'm3-burst'; it.el.appendChild(ring); later(() => { it.el.classList.remove('m3-unlock'); ring.remove(); }, 1300); }
      ctx.Sound.play('idol');
      save.fogShown = Math.max(save.fogShown || 0, q.to); ctx.persist();   // só conta como visto quando o marcador chega
    }
    function seqStep(now) {
      const q = st.seq;
      if (!q.t0) { // espera janelas fecharem e o mapa aparecer
        if (ctx.modalOpen()) return false;
        q.t0 = now + 380;
      }
      const t = now - q.t0;
      if (t < 0) return true;
      popStars(q.from);
      const lead = 950, per = q.to - q.from > 1 ? 850 : 1150, walk = per * (q.to - q.from);
      if (t < lead) return true;
      const kk = clamp((t - lead) / walk, 0, 1), f = q.from + (q.to - q.from) * easeInOut(kk);
      q.walking = kk < 1;
      st.pinF = f; st.litTo = f;
      for (let i = q.from + 1; i < q.to; i++) if (f >= i - 0.05) popStars(i);
      if (q.follow) st.cam += (camFor(f) - st.cam) * 0.12;
      st.dirty = true;
      if (kk >= 1) {
        if (!q.unlocked) unlock();
        if (q.follow && Math.abs(camFor(q.to) - st.cam) > 0.8) return true;
        st.seq = null; st.dirty = true; return false;
      }
      return true;
    }
    const poll = () => { if (st.seq && !st.seq.t0) { if (!ctx.modalOpen()) invalidate(); else later(poll, 150); } };

    // ---------- chegada ----------
    const seen = save.fogShown == null ? curIdx : Math.min(curIdx, save.fogShown);
    const from = curIdx - seen > 3 ? curIdx - 1 : seen;
    if (from < curIdx && !calm) {
      const hideStars = new Set(); for (let i = from; i < curIdx; i++) hideStars.add(i);
      st.seq = { from, to: curIdx, t0: 0, follow: true, walking: false, unlocked: false, hideStars, popped: new Set() };
      st.pinF = from; st.litTo = from;
      st.cam = clamp(camFor(from), camMin, camMax);
      render(); poll();
    } else {
      if ((save.fogShown || 0) < curIdx) { save.fogShown = curIdx; ctx.persist(); }
      const target = clamp(camFor(curIdx), camMin, camMax);
      st.cam = calm ? target : curIdx > 1 ? Math.max(camMin, target - stepY * 2.6) : target + stepY * 2.4;
      render();
      glideTo(target, 1100, easeOut);
    }

    later(warm, 250);

    // para testes e medição
    st.api = {
      get cam() { return st.cam; }, set cam(v) { st.mode = 'idle'; st.cam = v; invalidate(); },
      get mode() { return st.mode; }, get seq() { return st.seq && { from: st.seq.from, to: st.seq.to, unlocked: st.seq.unlocked }; },
      camFor, camMin, camMax, frames: st.frames, live: () => live.size,
    };
  }

  // ---------- topo e barra de baixo (peças do Design). Sem nome de região/fase: o cenário fala por si ----------
  function hud(ctx) {
    const { screen, T } = ctx, head = screen.querySelector('.map-head');
    if (!head.querySelector('.v3-gear')) {
      const pill = (id, icon, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'v3-pill'; b.id = id; b.innerHTML = '<img alt="" src="' + icon + '"><b id="' + id + 'N"></b>'; b.onclick = fn; head.appendChild(b); };
      pill('v3Coins', ctx.coinImg, () => ctx.openShop());
      pill('v3Gems', ctx.diamondImg, () => ctx.openShop(null, 'diamonds'));
      const gear = document.createElement('button'); gear.type = 'button'; gear.className = 'v3-gear';
      gear.innerHTML = '<img alt="" src="' + DIR + 'hud/hud-ajustes.webp">'; head.appendChild(gear);
      const back = screen.querySelector('#btnMapBack');
      back.innerHTML = '<img alt="" src="' + DIR + 'hud/hud-voltar.webp">';
    }
    const gear = head.querySelector('.v3-gear'); gear.setAttribute('aria-label', T('map.settings')); gear.onclick = ctx.openSettings;
    const dock = (sel, file) => { const im = screen.querySelector(sel); if (im) im.src = DIR + 'hud/' + file; };
    dock('#btnMapMissions .map-missions-ic', 'barra-missoes.webp');
    dock('#btnShop .shop-merchant', 'barra-loja.webp');
    dock('#mapSettings .map-missions-ic', 'hud-ajustes.webp');
    dock('#mapChestIc', 'barra-bau.webp');
  }

  window.LRMap3 = {
    on: /[?&]mapa=v3\b/.test(location.search),
    build, destroy,
    get state() { return S && S.api; },
  };
})();

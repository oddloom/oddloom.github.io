/* Lost Relics: motor do mapa v3 (tambor sem fim). Código próprio.
 * Padrão desde 04/12 (LRMap3.on); ?mapa=v2 mostra o mapa antigo. O game.js monta o contexto e chama LRMap3.build(ctx).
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
    marks: ['r' + n + '-m01.webp', 'r' + n + '-m04.webp', 'r' + n + '-m02.webp', 'r' + n + '-m03.webp'], tone, air: tone, haze }; };
  const REGIONS = [
    R(1, ['#2f6d3c', '#79c46a'], ['226,238,208', '10,58,48']),     // selva ao amanhecer
    R(2, ['#2a2a4e', '#6d68c4'], ['205,190,245', '22,16,48']),     // caverna de cristais
    R(3, ['#3f9fa6', '#bfeee6'], ['236,250,246', '20,92,100']),    // lagoa de lótus
    R(4, ['#b48a52', '#e2c486'], ['252,236,196', '96,64,24']),     // areias douradas
    R(5, ['#3f8f7a', '#9fd8c4'], ['246,246,252', '52,66,108']),    // ilhas nas nuvens
    { ...R(6, ['#12343f', '#2f6d7a'], ['170,196,255', '10,20,56']), bridge: 'ponte-luar.webp' },     // noite de lua e vagalumes
    R(7, ['#c4d6e8', '#eef6ff'], ['244,250,255', '70,100,140']),   // gelo e neve
    R(8, ['#6b4a22', '#c98a3a'], ['255,226,180', '92,40,20']),     // floresta de outono
    R(9, ['#7d9a58', '#cfe3a8'], ['232,250,222', '30,92,60']),     // bambuzal
    R(10, ['#2f6e6a', '#9a7ac0'], ['252,214,236', '52,40,90']),    // floresta encantada em flor
  ];
  const ORDER = [0, 5, 2, 7, 1, 6, 3, 9, 8, 4];
  const LENS = [9, 8, 9, 8, 9, 9, 8, 9, 9, 8];   // fases por trecho (varia um pouco pra não ficar mecânico)
  // alt/larg de cada marco e, se tiver, o ponto que brilha (fração x, y)
  const MARK = {
    'r1-m01.webp': [404 / 320, 0.5, 0.24],
    'r1-m02.webp': [345 / 300],
    'r1-m03.webp': [324 / 320],
    'r1-m04.webp': [384 / 320, 0.5, 0.42],
    'r2-m01.webp': [420 / 235, 0.55, 0.16],
    'r2-m02.webp': [420 / 297],
    'r2-m03.webp': [420 / 300, 0.5, 0.2],
    'r2-m04.webp': [420 / 281, 0.5, 0.17],
    'r3-m01.webp': [353 / 320],
    'r3-m02.webp': [405 / 282],
    'r3-m03.webp': [320 / 290, 0.5, 0.46],
    'r3-m04.webp': [328 / 320, 0.5, 0.06],
    'r4-m01.webp': [420 / 277],
    'r4-m02.webp': [337 / 320],
    'r4-m03.webp': [308 / 320],
    'r4-m04.webp': [268 / 320],
    'r5-m01.webp': [372 / 320],
    'r5-m02.webp': [328 / 320, 0.5, 0.2],
    'r5-m03.webp': [420 / 300],
    'r5-m04.webp': [420 / 282],
    'r6-m01.webp': [294 / 290, 0.5, 0.48],
    'r6-m02.webp': [420 / 253],
    'r6-m03.webp': [358 / 290, 0.5, 0.45],
    'r6-m04.webp': [401 / 319, 0.5, 0.2],
    'r7-m01.webp': [420 / 275],
    'r7-m02.webp': [420 / 294, 0.5, 0.45],
    'r7-m03.webp': [408 / 320, 0.55, 0.33],
    'r7-m04.webp': [301 / 320],
    'r8-m01.webp': [420 / 315],
    'r8-m02.webp': [334 / 320, 0.5, 0.1],
    'r8-m03.webp': [382 / 320, 0.52, 0.18],
    'r8-m04.webp': [391 / 320],
    'r9-m01.webp': [420 / 281],
    'r9-m02.webp': [302 / 290],
    'r9-m03.webp': [420 / 320],
    'r9-m04.webp': [420 / 304],
    'r10-m01.webp': [420 / 308],
    'r10-m02.webp': [326 / 320, 0.5, 0.25],
    'r10-m03.webp': [420 / 305],
    'r10-m04.webp': [334 / 290, 0.5, 0.3],
  };
  const DRUM = { crest: 0.25, base: 0.86, k: 3.2, sq: 1.15, shrink: 1.9, arch: 0.034, seam: 11, skyAt: 0.33, skyRatio: 1520 / 780 };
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
    screen.style.backgroundImage = 'none'; screen.style.background = 'transparent';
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
    // quanto o chão aparece achatado na distância d: 1 = de frente, 0 = na crista
    const fore = (d) => { if (d <= 0) return 1; const a = d / R; return a >= ac ? 0 : ((1 + k) * Math.cos(a) - k) / (1 + k * (1 - Math.cos(a))); };
    const tiltAt = (d) => Math.min(1, Math.pow(Math.pow(clamp(fore(d) / 0.9, 0, 1), 3) + 0.054872, 1 / 3)); // piso 0,38 sem quina // botão deitando com a curva (nunca vira disco fantasma)
    // 05/12: o que está em pé NÃO fica translúcido nem parado na borda: segue o chão até a crista e desce por trás do planeta
    // (o chão pintado cobre a base). footAt = linha do apoio na tela; abaixo de yH = já está do outro lado.
    const surf = (d) => (d <= 0 ? A - F * d / R : A - F * rise(d / R));
    // 05/12 (salto no horizonte): tudo aqui é contínuo em posição E velocidade. Depois de dA o apoio segue na mesma velocidade
    // do chão e vai amaciando; quem faz a volta na crista é o turn(), aplicado na base final de cada objeto (com todos os ajustes).
    const dA = edge * 0.5, dB = edge * 0.77, yA = surf(dA);
    const V0 = surf(dA - 0.5) - surf(dA + 0.5), V1 = V0 * 0.78, VL = edge * 0.27;   // px de tela por px de mapa
    const footAt = (d) => { if (d <= dA) return surf(d); const t = d - dA; return t < VL ? yA - V0 * t - (V1 - V0) * t * t / (2 * VL) : yA - (V0 + V1) * VL / 2 - V1 * (t - VL); };
    const ease = (u) => u * u * (3 - 2 * u);
    const farAt = (d) => ease(clamp((d - edge * 0.36) / (dB - edge * 0.36), 0, 1)); // 0 = perto, 1 = na curva
    // volta na crista: perto da linha a velocidade vai a zero e volta (o objeto sobe, desacelera, e desce por trás), sem quique
    const TURN = 34;
    const turn = (foot) => { const g = foot - yH, u = Math.abs(g) / TURN; return u >= 1 ? foot : yH + (g < 0 ? -TURN : TURN) * u * u * (2 - u); };
    const softMin = (a, b, k) => { const t = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * t - k * t * (1 - t); };
    const bulge = h * DRUM.arch;
    const arc = (X) => { const u = (X - cx) / cx; return bulge * Math.min(1.5, u * u); };
    const lift = (X, Y) => arc(X) * clamp((A - Y) / (A - yH), 0, 1);
    const camFor = (f) => yAt(f) - h * 0.36; // 04/12: um pouco mais alto, a névoa ocupa o resto
    // 04/12 (Moa): o mapa só existe até a fase liberada; dali pra cima é névoa escura e a câmera não sobe
    const lim = curIdx;
    const camMin = camFor(0), camMax = Math.max(camMin, camFor(lim));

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
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 0.85 : 0.8); // chão pintado: 0,8 basta e alivia o celular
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
    if (!lite && !calm) [[6, 0.12, 0.9], [88, 0.42, 1.15], [14, 0.7, 1], [86, 0.95, 1.25]].forEach((l, i) => {
      const e = mk('m3-leaf');
      e.style.left = Math.round(l[0] / 100 * fullW) + 'px';
      e.style.setProperty('--fall', (h + 80) + 'px');
      e.style.animationDuration = (7.5 + (i % 3) * 1.6).toFixed(1) + 's';
      e.style.animationDelay = '-' + (i * 2.1).toFixed(1) + 's';
      e.innerHTML = '<i style="animation-delay:-' + (i * 1.3).toFixed(1) + 's"></i>';
      leaves.push({ e });
    });
    const things = mk('m3-things'); things.removeAttribute('aria-hidden');
    const FOG_H = Math.ceil(h * 1.5), FOG_SOFT = 150;
    const fog = mk('m3-unknown'); fog.style.height = FOG_H + 'px';
    let fogTf = '';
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
    const tw = Math.round(w * 1.15), PW = tw * 2, rs = lite ? 0.6 : 0.8;
    const chunks = new Map();
    const seamAt = (wx) => DRUM.seam * Math.cos(2 * Math.PI * wx / PW);   // wx: mundo, 0 = meio da tela
    const dropChunks = () => { chunks.clear(); invalidate(); };
    const art = (z, key) => {
      let f = REGIONS[z][key]; if (!f) return null;
      if (key === 'ground' && lite && REGIONS[z].lite) f = REGIONS[z].lite;
      return image(DIR + f, dropChunks);
    };
    function warm() { // fora dos quadros de rolagem: TODOS os ambientes uma vez, depois pedaços ao redor da câmera
      if (st.dead) return;
      if (st.mode !== 'idle' || drag || st.seq) { later(warm, 600); return; }
      // 1) pré-carrega cada ambiente (chão, rio, ponte, céu, copa) antes de rolar: nenhum decode no meio do movimento
      // só os ambientes perto da câmera (o anterior, o de agora e os 2 seguintes): com 10 ambientes, carregar todos pesa na memória
      const zc = zoneAtY(st.cam), near = [];
      for (let z = Math.max(0, zc - 1); z <= zc + 2; z++) if (!near.includes(E(z))) near.push(E(z));
      for (const e of near) {
        const key = 'w' + e; if (warmed.has(key)) continue;
        if (REGIONS[e].ground) {
          if (!art(e, 'ground')) { later(warm, 120); return; }
          if (REGIONS[e].river && !art(e, 'river')) { later(warm, 120); return; }
          if (REGIONS[e].bridge) art(e, 'bridge');
          if (REGIONS[e].sky) image(DIR + REGIONS[e].sky);
          if (REGIONS[e].canopy) image(DIR + REGIONS[e].canopy);
          riverStrip(ORDER.indexOf(e));
        } else paintedGround(e);
        if (!REGIONS[e].canopy) paintedCanopy(e);
        warmed.add(key); later(warm, 20); return;
      }
      if (!window.__m3nopre && prebuild()) { later(warm, 40); return; }
      const n0 = Math.floor((st.cam - h * 0.2) / CHUNK), n1 = Math.floor((st.cam + edge) / CHUNK);
      for (const n of [n1 + 1, n0 - 1, n1 + 2]) if (n >= -1 && !chunks.has(n)) { chunk(n); later(warm, 60); return; }
      later(warm, 700);
    }
    const warmed = new Set();
    const groundOf = (z) => (REGIONS[E(z)].ground ? art(E(z), 'ground') : paintedGround(E(z)));
    const riverOf = (z) => art(E(z), 'river');
    const riverHeight = (im) => tw * im.naturalHeight / im.naturalWidth * 0.83;
    const bridgeOf = (z) => (REGIONS[E(z)].bridge ? image(DIR + REGIONS[E(z)].bridge, invalidate) : null);
    // rio da travessia já curvado, pintado uma vez por ambiente (os pedaços do chão só copiam)
    const strips = new Map();
    function riverStrip(z) {
      const e = E(z); if (strips.has(e)) return strips.get(e);
      const rv = riverOf(z); if (!rv) return null;
      const rh = riverHeight(rv), H = rh + DRUM.seam * 2 + 4;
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
      const t0 = window.__m3prof ? performance.now() : 0;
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
      if (t0) (window.__m3paint = window.__m3paint || []).push([n, +(performance.now() - t0).toFixed(1), Math.round(PW * rs), Math.round(CHUNK * rs)]);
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
      if (end || tall >= 16 || (tall >= 6 && conv(a0) - conv(b) >= 0.032)) { bands.push({ y0, y1: y, s: conv((a0 + b) / 2), d0: a0 * R, d1: b * R }); a0 = b; y0 = y; }
      if (end) break;
    }
    // névoa da crista (segue o arco como um círculo bem grande) e recorte liso da borda do mundo
    const Rc = (cx * cx) / (2 * bulge), deep = h * 0.15;
    const hazeCache = new Map();
    const mixRgb = (p, q, t) => p.split(',').map((v, i) => Math.round(+v + (q.split(',')[i] - v) * t)).join(',');
    function hazeFor(z0, z1, t) {
      const key = z0 + '|' + z1 + '|' + t.toFixed(2);
      let cv2 = hazeCache.get(key); if (cv2) return cv2;
      const lo = mixRgb(REGIONS[z0].haze[0], REGIONS[z1].haze[0], t), hi = mixRgb(REGIONS[z0].haze[1], REGIONS[z1].haze[1], t);
      const H = deep + bulge * 1.6;
      cv2 = document.createElement('canvas'); cv2.width = Math.round(fullW); cv2.height = Math.ceil(H);
      const hx = cv2.getContext('2d'), fg = hx.createRadialGradient(cx, Rc + 4, Rc - deep, cx, Rc + 4, Rc);
      fg.addColorStop(1, 'rgba(' + lo + ',.95)'); fg.addColorStop(0.88, 'rgba(' + lo + ',.5)'); fg.addColorStop(0.6, 'rgba(' + hi + ',.26)'); fg.addColorStop(0, 'rgba(' + hi + ',0)');
      hx.fillStyle = fg; hx.fillRect(0, 0, cv2.width, cv2.height);
      if (hazeCache.size > 24) hazeCache.delete(hazeCache.keys().next().value);
      hazeCache.set(key, cv2); return cv2;
    }
    const hz = [0, 0, 0], hzKey = [-1, -1, -1]; let hzCv = null;
    const sky = new Path2D();
    sky.moveTo(0, yH - 4); sky.lineTo(fullW, yH - 4); sky.lineTo(fullW, yH + arc(fullW) + 1.6); sky.quadraticCurveTo(cx, yH - bulge + 1.6, 0, yH + arc(0) + 1.6); sky.closePath();
    function slice(lo, hi, yLo, yHi, s) { // mundo lo..hi (lo mais perto) desenhado entre as linhas de tela yLo (baixo) e yHi (cima)
      const dw = PW * s; let dx0 = mod(cx - tw / 2 * s, dw); if (dx0 > 0) dx0 -= dw;
      let a = lo;
      while (hi - a > 0.01) {
        const n = Math.floor(a / CHUNK), top = Math.min(hi, (n + 1) * CHUNK), c = chunk(n);
        const f0 = (a - lo) / (hi - lo), f1 = (top - lo) / (hi - lo), sy0 = yLo + (yHi - yLo) * f0, sy1 = yLo + (yHi - yLo) * f1;
        const srcY = ((n + 1) * CHUNK - top) * rs, srcH = (top - a) * rs;
        for (let dx = dx0; dx < fullW; dx += dw) dc.drawImage(c, 0, srcY, c.width, srcH, dx, sy1, dw + 0.6, sy0 - sy1 + 0.7);
        a = top;
      }
    }
    const bridgeAt = new Map();
    const crossing = (z) => { let p = bridgeAt.get(z); if (!p) { const wx = ptX(zoneFrom(z) - 0.5); p = { z, wx, mid: zoneMid(z) + seamAt(wx) }; bridgeAt.set(z, p); } return p; };
    function bridge(lo, hi, yLo, yHi, s) {
      const z1 = zoneOf(idxAt(hi + 300)) + 1;
      for (let z = Math.max(1, zoneOf(idxAt(lo - 300))); z <= z1; z++) {
        const p = crossing(z);
        if (p.mid + 320 < lo || p.mid - 320 > hi) continue;
        const br = bridgeOf(z); if (!br) continue;
        const lua = REGIONS[E(z)].bridge === 'ponte-luar.webp';
        const bw = Math.min(lua ? 130 : 160, w * (lua ? 0.33 : 0.4));
        const rv = riverOf(z);
        const bh = rv ? riverHeight(rv) + (lua ? 54 : 44) : bw * br.naturalHeight / br.naturalWidth;
        const g0 = p.mid - bh / 2;
        const l = Math.max(lo, g0), t = Math.min(hi, g0 + bh); if (t <= l) continue;
        const sy0 = yLo + (yHi - yLo) * (l - lo) / (hi - lo), sy1 = yLo + (yHi - yLo) * (t - lo) / (hi - lo);
        dc.drawImage(br, 0, (g0 + bh - t) / bh * br.naturalHeight, br.naturalWidth, (t - l) / bh * br.naturalHeight, cx + (p.wx - bw / 2) * s, sy1, bw * s, sy0 - sy1 + 0.7);
      }
    }
    // colunas do arco: largas no meio (quase plano), estreitas nas bordas
    const cols = [];
    for (let x = 0; x < cv.width;) {
      let n = Math.round(3 * dpr);
      while (n < 34 * dpr && x + n < cv.width && Math.abs(arc((x + n + 2) / dpr) - arc((x + 2) / dpr)) < 2) n += 2;
      n = Math.min(n, cv.width - x);
      cols.push([x, n, arc((x + n / 2) / dpr) * dpr]); x += n;
    }
    let gp = null, dc = null;
    const NOWARP = !window.__m3warp;   // arco por colunas desligado: a borda já sai em arco pelo recorte do céu e economiza uma cópia do chão por quadro
    function drawGround(cam) {
      const T = window.__m3prof ? performance.now() : 0;
      const warp = !NOWARP;
      dc = warp ? bx : g2;
      if (!warp) g2.globalCompositeOperation = 'source-over';
      dc.setTransform(dpr, 0, 0, dpr, 0, -T0 * dpr); dc.clearRect(0, T0, fullW, cvH);
      const near = cam - (h + 4 - A) / F * R;
      slice(near, cam, h + 4, A, 1); bridge(near, cam, h + 4, A, 1);
      for (const b of bands) { slice(cam + b.d0, cam + b.d1, b.y0, b.y1, b.s); bridge(cam + b.d0, cam + b.d1, b.y0, b.y1, b.s); }
      const T1 = T ? performance.now() : 0;
      // arco da crista: o miolo fica mais alto; cada coluna é descida um pouco
      if (warp) {
        g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, cv.width, cv.height);
        const split = Math.round((A - T0) * dpr), crestPx = (yH - T0) * dpr;
        g2.drawImage(buf, 0, split, cv.width, cv.height - split, 0, split, cv.width, cv.height - split);
        for (const [x, n, o] of cols) g2.drawImage(buf, x, crestPx, n, split - crestPx + 1, x, crestPx + o - 1.5 * dpr, n + 0.6, split - crestPx - o + 1 + 1.5 * dpr);
      }
      const T2 = T ? performance.now() : 0;
      g2.setTransform(dpr, 0, 0, dpr, 0, -T0 * dpr);
      g2.globalCompositeOperation = 'source-atop'; if (hzKey[0] !== hz[0] || hzKey[1] !== hz[1] || hzKey[2] !== hz[2]) { hzKey[0] = hz[0]; hzKey[1] = hz[1]; hzKey[2] = hz[2]; hzCv = hazeFor(hz[0], hz[1], hz[2]); }
      g2.drawImage(hzCv, 0, yH - 4, fullW, deep + bulge * 1.6);
      g2.globalCompositeOperation = 'destination-out'; g2.fillStyle = '#000'; g2.fill(sky);
      g2.globalCompositeOperation = 'source-over';
      if (T) { (window.__m3g = window.__m3g || []).push([+(T1 - T).toFixed(2), +(T2 - T1).toFixed(2), +(performance.now() - T2).toFixed(2)]); }
    }

    // ---------- coisas em pé: fases, marcos, placa "em breve", marcador ----------
    const live = new Map();
    const DISP = !window.__m3vis;      // escondido = display:none (menos camadas pro compositor)
    const HIDE = (el) => { if (DISP) el.style.display = 'none'; else el.style.visibility = 'hidden'; };
    const SHOW = (el) => { if (DISP) el.style.display = ''; else el.style.visibility = 'visible'; };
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
      const el = document.createElement('div'); el.className = 'cc-at ' + cls; el.innerHTML = html; HIDE(el);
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
    const soon = { key: 'soon', wy: zoneMid(gateZ) + stepY * 0.55, wx: 0, h: 70 };
    // marcador do jogador: uma joia com brilho e pulinho (04/12, sem bichos); a joia escolhida na Loja vira selo
    const pin = document.createElement('div'); pin.className = 'cc-at cc-pin'; pin.setAttribute('aria-hidden', 'true');
    const badge = /cc-face gem/.test(ctx.avatarHtml) ? '<span class="m3-av">' + ctx.avatarHtml + '</span>' : '';
    pin.innerHTML = '<div class="cc-pin-body m3-pin"><i class="m3-aura"></i><img class="cc-pin-frame" alt="" src="' + DIR + 'marcador.webp' + '"><i class="m3-spark"></i>' + badge + '</div>';
    things.appendChild(pin);

    // 06/12 (Moa): o que sobe até a curva some aos poucos (opacidade contínua, amarrada à distância até o horizonte) e reaparece do mesmo jeito
    // ao voltar da curva: nada troca de posição, escala nem visibilidade de uma vez (a troca de camada na crista acontece com o objeto invisível).
    const FADE = Math.max(80, h * 0.14);
    const fadeOp = (foot) => { const u = clamp((foot - yH) / FADE, 0, 1); return u * u * (3 - 2 * u); };
    function place(it, X, foot, s, anchor, tall, rank, sq = 1, roll = 0, lean = 1, fade = true) {
      // foot = linha da superfície onde o objeto apoia. Acima da crista ele está atrás do tambor: o canvas do chão o cobre.
      const sink = yH - foot;
      if (sink >= tall) { hide(it); return null; }
      const behind = sink > 0;
      const fy = behind ? yH + sink + arc(X) : foot + lift(X, foot);
      const y = fy - anchor;
      // roll antes da escala: o objeto se inclina junto com o arco; lean < 1: deita para trás na curva
      let tf = 'translate3d(' + X.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' + (roll ? ' rotate(' + roll.toFixed(1) + 'deg)' : '') + ' scale(' + s.toFixed(3) + (lean < 0.999 ? ',' + (s * lean).toFixed(3) : '') + ')';
      if (sq < 0.995) tf += ' perspective(' + Math.round(ns * 4) + 'px) rotateX(' + (Math.acos(sq) * 180 / Math.PI).toFixed(1) + 'deg)';
      if (tf !== it.tf) { it.tf = tf; it.el.style.transform = tf; }
      const z = (behind ? 10000 : 20000) - rank;
      if (z !== it.z) { it.z = z; it.el.style.zIndex = z; }
      if (fade) { const op = Math.round(fadeOp(foot) * 100) / 100; if (op !== it.op) { it.op = op; it.el.style.opacity = op >= 1 ? '' : op; } }
      if (!it.shown) { it.shown = true; SHOW(it.el); }
      return true;
    }
    function hide(it) { if (it.shown) { it.shown = false; HIDE(it.el); } }

    const shownNodes = [], shownPool = [], nKeys = [];
    const nKey = (i) => nKeys[i] || (nKeys[i] = 'n' + i);
    const want = new Set(), list = [];
    const pinItem = { el: pin, shown: true, z: 0, tf: '' };
    let zb = NaN; // base da ordem de profundidade: muda só a cada 4000 px, então o z-index fica parado durante a rolagem
    const rankAt = (wy, off) => off + clamp(Math.round((wy - zb) / 5), 0, 1999); // botões 0..1999, marcos 2000..3999 (frente: z 16000..20000, acima do chão 15000)
    function nodeItem(i) {
      const it = make(nKey(i), 'n', ''); it.wy = ptY(i);
      if (!it.html) { it.html = true; it.el.innerHTML = nodeHtml(i); it.starred = !!it.el.querySelector('.node-stars'); applySeqLook(i, it); }
      return it;
    }
    function markItem(m) { const it = make(m.key, 'deco', ''); it.wy = m.wy; if (!it.html) { it.html = true; it.el.innerHTML = m.html(); } return it; }
    // cria com antecedência (fora da rolagem) os botões e marcos de ~2600 px à frente e atrás: o quadro de rolagem só move, não monta HTML
    function prebuild() {
      let made = 0;
      const i0 = Math.max(0, idxAt(st.cam - h) - 2), i1 = Math.min(lim, idxAt(st.cam + edge + 2600));
      for (let i = i0; i <= i1 && made < 3; i++) if (!live.has(nKey(i))) { nodeItem(i); made++; }
      const z1 = zoneOf(i1);
      for (let z = zoneOf(i0); z <= z1 && made < 3; z++) for (const m of zoneMarks(z)) if (made < 3 && m.wy < ptY(lim) && !live.has(m.key)) { markItem(m); made++; }
      return made > 0;
    }
    function layoutThings(cam) {
      const zbNow = Math.floor(cam / 4000) * 4000 - 2000; if (zbNow !== zb) zb = zbNow;
      const iLo = Math.max(0, idxAt(cam - h * 0.3) - 1), iHi = Math.min(lim, idxAt(cam + edge + 450) + 1);
      want.clear();
      let cnt = 0, prev = null;
      for (let i = iLo; i <= iHi; i++) {
        const d = ptY(i) - cam, c = sAt(d), s = Math.pow(c, DRUM.shrink), sq = tiltAt(d), r = ns * 0.5 * s * sq;
        const it = nodeItem(i);
        want.add(it.key);
        let foot = footAt(d) + r * (1 - farAt(d));                  // perto da curva o botão assenta no apoio (sem degrau)
        if (prev) { // sem sobrepor: quem não cabe vai pra trás da crista (entrada suave no limite)
          const gap = ns * (prev.s * prev.sq + s * sq) / 2 + ((it.starred ? 22 : 0) + 16) * s * sq;
          foot = softMin(foot, prev.foot - prev.r - gap + r, 14);
        }
        const n = list[cnt] || (list[cnt] = {}); cnt++;   // objetos reaproveitados: nada novo por quadro (menos coleta de lixo)
        n.i = i; n.it = it; n.s = s; n.sq = sq; n.op = 1; n.r = r; n.foot = foot; n.X = cx + ptX(i) * c;
        n.st2 = it.starred ? 20 * s * sq : 0; n.shownFoot = turn(foot + n.st2) - n.st2; n.op = fadeOp(n.shownFoot + n.st2);
        prev = n;
      }
      list.length = cnt;
      shownNodes.length = cnt;
      for (let q = 0; q < cnt; q++) {
        const n = list[q]; let hidden = false;
        if (n.foot - n.r > h + 90) hide(n.it); // saiu por baixo (continua valendo pra trilha)
        else if (!place(n.it, n.X, n.shownFoot + n.st2, n.s, n.r + n.st2, 2 * n.r + n.st2 + 12, rankAt(ptY(n.i), 0), n.sq)) hidden = true; // as estrelas descem junto
        // posição "virtual" (sem arco) usada pela trilha e pelo marcador
        const o = shownPool[q] || (shownPool[q] = {});
        o.i = n.i; o.x = n.X; o.y = n.shownFoot - n.r; o.raw = n.foot - n.r; o.s = n.s; o.sy = n.s * Math.max(0.8, Math.min(1, 0.6 + 0.4 * n.s)) * n.sq; o.sq = n.sq; o.op = n.op;
        o.stars = n.it.starred && !(st.seq && st.seq.hideStars.has(n.i)); o.hidden = hidden;
        o.foot = n.shownFoot; o.nr = n.r;   // LR-15: base pós-turn e raio (já achatado) do botão, pro marcador acompanhar na crista
        shownNodes[q] = o;
      }
      const zm1 = zoneOf(idxAt(cam + edge + 700));
      for (let zm = zoneOf(idxAt(cam - h * 0.5)); zm <= zm1; zm++) for (const m of zoneMarks(zm)) {
        const d = m.wy - cam;
        if (d < -h * 0.45 || d > edge + 700 || m.wy >= ptY(lim)) continue;
        const c = sAt(d), far = farAt(d), curva = far * far;
        const s = d <= 0 ? 1 : Math.pow(c, DRUM.shrink) * (1 - .1 * curva);
        const lean = 1 - .2 * curva, foot = turn(footAt(d) + 3 * s + m.h * s * .19 * far);   // na curva a base entra no chão (abaixo da borda): nunca pousada no ar
        if (yH - foot >= m.h * s * lean * 1.08) continue;                      // já passou inteiro para o outro lado
        const X = cx + m.wx * c, it = markItem(m), u = (X - cx) / cx;
        const ar = Math.min(3, Math.round(far * 3));
        if (it.ar !== ar) { it.ar = ar; it.el.dataset.ar = String(ar); }
        want.add(m.key);
        const tilt = Math.atan(2 * bulge * u / cx) * 180 / Math.PI * curva;    // em pé sobre o arco
        place(it, X, foot, s, 0, m.h * s * lean * 1.08, rankAt(m.wy, 2000), 1, tilt, lean);
      }
      { const d = soon.wy - cam;
        if (lim >= total - 1 && d > -h * 0.3 && d < edge + 500) {
          const c = sAt(d), s = d <= 0 ? 1 : Math.pow(c, DRUM.shrink * 0.8);
          const it = make('soon', 'soon', ''); if (!it.html) { it.html = true; it.el.innerHTML = '<div class="cc-soon"><strong>' + T('map.cc.soon') + '</strong><small>' + T('map.soon.sub') + '</small></div>'; }
          want.add('soon');
          place(it, cx, turn(footAt(d)), s, 0, 80 * s, 1);
        } }
      for (const [key, it] of live) {
        if (want.has(key)) continue;
        hide(it);
        if (key !== 'soon' && Math.abs(it.wy - cam) < 4200) continue;   // longe demais: sai do DOM
        it.el.remove(); live.delete(key);
      }
    }

    // ---------- trilha pontilhada e marcador ----------
    const OUT = [0, 0];
    const CB = [0, 0, 0, 0, 0, 0, 0, 0];   // ax ay c1x c1y c2x c2y bx by (sem criar função por trecho)
    function curve(list, j) { // Bézier (Catmull-Rom) entre os botões j e j+1, em tela
      const p0 = list[j - 1] || list[j], a = list[j], b = list[j + 1], p3 = list[j + 2] || b;
      CB[0] = a.x; CB[1] = a.y; CB[2] = a.x + (b.x - p0.x) / 6; CB[3] = a.y + (b.y - p0.y) / 6; CB[4] = b.x - (p3.x - a.x) / 6; CB[5] = b.y - (p3.y - a.y) / 6; CB[6] = b.x; CB[7] = b.y;
      return at;
    }
    function at(t) { const u = 1 - t, A3 = u * u * u, B3 = 3 * u * u * t, C3 = 3 * u * t * t, D3 = t * t * t;
      OUT[0] = A3 * CB[0] + B3 * CB[2] + C3 * CB[4] + D3 * CB[6]; OUT[1] = A3 * CB[1] + B3 * CB[3] + C3 * CB[5] + D3 * CB[7]; return OUT; }
    // ponto da trilha pré-desenhado (sombra + contorno): 1 drawImage por ponto em vez de 3 caminhos
    const dotSprite = (fill, line) => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
      x.fillStyle = 'rgba(0,0,0,.34)'; x.beginPath(); x.ellipse(16, 18, 10.4, 10.4, 0, 0, 7); x.fill();
      x.fillStyle = fill; x.beginPath(); x.arc(16, 16, 8, 0, 7); x.fill(); x.lineWidth = 1.6; x.strokeStyle = line; x.stroke(); return c; };
    const dotLit = dotSprite('#ffe08a', 'rgba(110,70,0,.55)'), dotOff = dotSprite('rgba(255,255,255,.92)', 'rgba(30,40,40,.5)');
    const near = [];
    function blocked(x, y, r) {
      for (let q = 0; q < near.length; q++) {
        const n = near[q], dx = x - n.x, dy = y - n.y, rx = ns * 0.56 * n.s + r, ry = ns * 0.56 * n.sy + r;
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) < 1) return true;
        if (n.stars && dy > 0 && dy < (ns * 0.54 + 20) * n.sy + r && Math.abs(dx) < ns * 0.48 * n.s + r) return true;
      }
      return false;
    }
    function drawTrail() {
      const list = shownNodes; if (list.length < 2) return;
      near.length = 0;
      for (const n of list) if (n.y > yH - 60 && n.y < h + 220) near.push(n);
      g2.setTransform(dpr, 0, 0, dpr, 0, -T0 * dpr);
      for (let j = 0; j + 1 < list.length; j++) {
        const a = list[j], b = list[j + 1];
        if (Math.max(a.y, b.y) < yH || Math.min(a.y, b.y) > h + 30) continue;
        curve(list, j);
        at(0); let px = OUT[0], py = OUT[1], acc = 0;
        for (let q = 1; q <= 56; q++) {
          const t = q / 56; at(t); const x = OUT[0], y = OUT[1], s = a.s + (b.s - a.s) * t, sy = a.sy + (b.sy - a.sy) * t;
          acc += Math.hypot(x - px, y - py); px = x; py = y;
          if (acc < 13 * s) continue;
          acc = 0;
          const u = a.i + t, lit = u <= st.litTo, hot = st.seq && st.seq.walking && lit ? Math.max(0, 1 - (st.litTo - u) / 0.28) : 0;
          const r = (lit ? 4.3 : 3.7) * s * (1 + hot * 0.7);
          if (y < yH + 3 || blocked(x, y, r)) continue;
          const yy = y + lift(x, y), ry = r * 0.85 * sy / s;
          if (hot > 0) { g2.fillStyle = 'rgba(255,214,90,' + (0.45 * hot).toFixed(2) + ')'; g2.beginPath(); g2.ellipse(x, yy, r * 2.4, ry * 2.4, 0, 0, 7); g2.fill(); }
          const sp = lit ? dotLit : dotOff, k = r / 8;
          g2.globalAlpha = a.op + (b.op - a.op) * t;     // trilha some junto com os botões
          g2.drawImage(sp, x - 16 * k, yy - 16 * k * ry / r, 32 * k, 32 * k * ry / r);
          g2.globalAlpha = 1;
        }
      }
    }
    const HZ0 = 0.9, HZ1 = 0.58;   // LR-15b: faixa de sq (achatamento do botão) em que o marcador passa de em pé para deitado como o botão
    function placePin() {
      const list = shownNodes, f = st.pinF, i = Math.floor(f + 1e-6), t = Math.max(0, f - i);
      let j = -1; for (let q = 0; q < list.length; q++) if (list[q].i === i) { j = q; break; }
      if (j < 0 || (t > 0.001 && !list[j + 1])) { hide(pinItem); return; }
      const a = list[j], b = list[j + 1] || a;
      // LR-15/15b (08/12, portado para o mapa com horizonte/fade): marcador em pé longe da crista; perto da crista deita, encolhe e some em transparência junto com o botão
      if (a.hidden && (t <= 0.001 || b.hidden)) { hide(pinItem); return; }
      const s = a.s + (b.s - a.s) * t, sq = a.sq + (b.sq - a.sq) * t;
      const op = a.op + (b.op - a.op) * t;
      if (op < 0.04) { hide(pinItem); return; }
      let x, y;
      if (t > 0.001) { curve(list, j)(t); x = OUT[0]; y = OUT[1]; } else { x = a.x; y = a.y; }
      const hop = st.seq && st.seq.walking ? Math.abs(Math.sin(f * Math.PI * 4)) * 12 * s : 0;
      let foot = a.foot + (b.foot - a.foot) * t, nr = a.nr + (b.nr - a.nr) * t;
      if (t > 0.001) foot = y + nr;
      const sink = yH - foot;
      if (sink >= 2 * nr + 12) { hide(pinItem); return; }
      const fy = sink > 0 ? yH + sink + arc(x) : foot + lift(x, foot);
      const anchorNew = fy - 2 * nr - hop;
      const uHz = clamp((HZ0 - sq) / (HZ0 - HZ1), 0, 1), hz = uHz * uHz * (3 - 2 * uHz);
      const yRaw = y + (a.raw - a.y) * (1 - t) + (b.raw - b.y) * t;
      const rOld = ns * 0.42 * s * sq, footOld = turn(yRaw - rOld - hop), sinkOld = yH - footOld;
      const anchorOld = sinkOld > 0 ? yH + sinkOld + arc(x) : footOld + lift(x, footOld);
      const anchor = anchorOld + (anchorNew - anchorOld) * hz;
      const sOld = Math.max(s, 0.55), pinS = sOld + (s - sOld) * hz;
      const pinSq = 1 + (sq - 1) * hz;
      let tf = 'translate3d(' + x.toFixed(1) + 'px,' + anchor.toFixed(1) + 'px,0) scale(' + pinS.toFixed(3) + ')';
      if (pinSq < 0.995) tf += ' perspective(' + Math.round(ns * 4) + 'px) rotateX(' + (Math.acos(pinSq) * 180 / Math.PI).toFixed(1) + 'deg)';
      const o = Math.round(op * 100) / 100;
      if (o !== pinItem.op) { pinItem.op = o; pin.style.opacity = o >= 1 ? '' : o; }
      if (tf !== pinItem.tf) { pinItem.tf = tf; pin.style.transform = tf; }
      const z = sink > 0 ? 10000 - 9000 : 20000 + 9000;
      if (z !== pinItem.z) { pinItem.z = z; pin.style.zIndex = z; }
      if (!pinItem.shown) { pinItem.shown = true; SHOW(pin); }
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
      hz[0] = e0; hz[1] = e1; hz[2] = Math.round(t * 20) / 20;
      const op = t.toFixed(3);
      if (skies[1].dataset.op !== op) { skies[1].dataset.op = op; skies[1].style.opacity = op; copas[1].style.opacity = op; copas[0].style.opacity = (1 - t * t).toFixed(3); }
      if (!calm) {
        const sway = Math.sin(cam / 2300), tf = 'translate3d(' + (sway * fullW * 0.025).toFixed(1) + 'px,' + (Math.sin(cam / 900) * 5).toFixed(1) + 'px,0)';
        skies[0].style.transform = tf; skies[1].style.transform = tf;
        const copa = 'translate3d(' + (-mod(cam * 0.07, copaTile)).toFixed(1) + 'px,0,0)';
        copas[0].style.transform = copa; copas[1].style.transform = copa;
      }
    }

    // a névoa começa logo acima do marcador da última fase liberada e anda junto com o chão
    function placeFog(cam) {
      const d = ptY(lim) - cam, c = sAt(d), s = Math.pow(c, DRUM.shrink);
      const flat = d <= edge ? (d <= 0 ? A - F * d / R : A - F * rise(d / R)) : yH - (d - edge) * 0.35;
      const solid = flat - ns * 1.05 * Math.max(s, 0.55) - FOG_SOFT * 0.78; // dali pra cima nada aparece
      const tf = 'translate3d(0,' + Math.round(Math.max(solid + FOG_SOFT, h * 0.12) - FOG_H) + 'px,0)';
      if (tf !== fogTf) { fogTf = tf; fog.style.transform = tf; }
    }
    function render() {
      const cam = st.cam, pf = window.__m3prof ? performance.now() : 0;
      parallax(cam);
      const p1 = pf ? performance.now() : 0;
      if (!window.__m3noground) drawGround(cam);
      const p2 = pf ? performance.now() : 0;
      if (!window.__m3nothings) layoutThings(cam);
      const p3 = pf ? performance.now() : 0;
      drawTrail();
      const p4 = pf ? performance.now() : 0;
      placePin();
      placeFog(cam);
      if (pf) { const p5 = performance.now(); (window.__m3p = window.__m3p || []).push([p1 - pf, p2 - p1, p3 - p2, p4 - p3, p5 - p4]); }
      backBtn.classList.toggle('on', !st.seq && Math.abs(cam - camFor(curIdx)) > stepY * 4);
      st.drawnCam = cam; st.dirty = false;
      prepaint();
    }

    // ---------- câmera: arrasto, inércia, elástico, deslize automático ----------
    const rubber = (over) => (over * h * 0.55) / (h + 0.55 * Math.abs(over));
    const bounded = (raw) => (raw < camMin ? camMin + (calm ? 0 : rubber(raw - camMin)) : Math.min(raw, camMax));
    function step(dt, now) {
      if (st.mode === 'glide') {
        st.cam += st.v * dt; st.v *= Math.exp(-dt * (calm ? 7 : 2.15));
        if (st.cam > camMax) { st.cam = camMax; st.mode = 'idle'; st.v = 0; }
        else if (st.cam < camMin) { if (calm) { st.cam = clamp(st.cam, camMin, camMax); st.mode = 'idle'; st.v = 0; } else st.mode = 'spring'; }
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
      if (e.target.closest('.m3-return')) { swallow = false; return; } // o botão não passa pelo pointerdown do mapa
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
      get cam() { return st.cam; }, set cam(v) { st.mode = 'idle'; st.cam = clamp(v, camMin, camMax); invalidate(); },
      get mode() { return st.mode; }, get seq() { return st.seq && { from: st.seq.from, to: st.seq.to, unlocked: st.seq.unlocked }; },
      camFor, camMin, camMax, frames: st.frames, live: () => live.size, bands: bands.length, cols: cols.length,
    };
  }

  // ---------- topo e barra de baixo (peças do Design). Sem nome de região/fase: o cenário fala por si ----------
  function hud(ctx) {
    const { screen, T } = ctx, head = screen.querySelector('.map-head');
    let avatar = head.querySelector('.v3-avatar');
    if (!avatar) {
      avatar = document.createElement('div'); avatar.className = 'v3-avatar'; avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = '<span class="v3-avatar-face"></span><b class="v3-avatar-level"></b>';
      head.insertBefore(avatar, screen.querySelector('#btnMapBack'));
    }
    const referenceAvatar = !ctx.avatarHtml || ctx.avatarHtml.indexOf('assets/mapa/explorador/parado.png') !== -1;
    avatar.classList.toggle('v3-avatar-reference', referenceAvatar);
    avatar.querySelector('.v3-avatar-face').innerHTML = referenceAvatar ? '' : ctx.avatarHtml;
    avatar.querySelector('.v3-avatar-level').textContent = Math.max(1, ctx.save && ctx.save.unlocked || 1).toLocaleString();
    if (!head.querySelector('.v3-gear')) {
      const pill = (id, icon, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'v3-pill'; b.id = id; b.innerHTML = '<img alt="" src="' + icon + '"><b id="' + id + 'N"></b>'; b.onclick = fn; head.appendChild(b); };
      pill('v3Coins', ctx.coinImg, () => ctx.openShop());
      pill('v3Gems', ctx.diamondImg, () => ctx.openShop(null, 'diamonds'));
      const gear = document.createElement('button'); gear.type = 'button'; gear.className = 'v3-gear';
      gear.innerHTML = '<img alt="" src="' + DIR + 'hud/hud-ajustes.webp">'; head.appendChild(gear);
      const back = screen.querySelector('#btnMapBack');
      back.innerHTML = '<img alt="" src="' + DIR + 'hud/hud-voltar.webp">';
    }
    const coins = head.querySelector('#v3Coins'), gems = head.querySelector('#v3Gems');
    if (coins) coins.setAttribute('aria-label', T('shop.title'));
    if (gems) gems.setAttribute('aria-label', T('shop.tab.diamonds'));
    const gear = head.querySelector('.v3-gear'); gear.setAttribute('aria-label', T('map.settings')); gear.onclick = ctx.openSettings;
    const dock = (sel, file) => { const im = screen.querySelector(sel); if (im) im.src = DIR + 'hud/' + file; };
    dock('#btnMapMissions .map-missions-ic', 'barra-missoes.webp');
    dock('#btnShop .shop-merchant', 'barra-loja.webp');
    dock('#mapSettings .map-missions-ic', 'hud-ajustes.webp');
    dock('#mapChestIc', 'barra-bau.webp');
  }

  window.LRMap3 = {
    on: !/[?&]mapa=(v2|antigo)\b/.test(location.search),   // 04/12: o v3 é o padrão; ?mapa=v2 volta ao mapa antigo
    build, destroy,
    get state() { return S && S.api; },
  };
})();

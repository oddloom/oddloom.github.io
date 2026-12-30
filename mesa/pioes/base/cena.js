/* Bancada de competição, arena de liga metálica e três saídas. */
(() => {
  const INCL = 52, SN = Math.sin(INCL * Math.PI / 180), CS = Math.cos(INCL * Math.PI / 180);
  const { sin, cos, hypot, atan2, abs, max, PI, floor } = Math;
  const nova = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function* chaoG(g, w, h, dpr) {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#536671'); gr.addColorStop(.5, '#334650'); gr.addColorStop(1, '#222e3b');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    yield;
    const passo = 26 * dpr;
    g.lineWidth = dpr;
    g.strokeStyle = 'rgba(172,217,229,.085)';
    g.beginPath();
    for (let x = 0; x < w; x += passo) { g.moveTo(x, 0); g.lineTo(x, h); }
    for (let y = 0; y < h; y += passo) { g.moveTo(0, y); g.lineTo(w, y); }
    g.stroke();
  }
  function chao(g, w, h, dpr) { const it = chaoG(g, w, h, dpr); while (!it.next().done) {} }

  function bancada(g, w, topo, baixo, u) {
    // Réguas laterais e faixas de segurança fora da zona de jogo.
    for (const x of [15 * u, w - 15 * u]) {
      g.fillStyle = '#23323c';
      g.fillRect(x - 5 * u, topo - 56 * u, 10 * u, baixo - topo + 112 * u);
      for (let i = -4; i <= 4; i++) {
        g.fillStyle = i % 2 ? '#758992' : '#a9bdc4';
        g.fillRect(x - 3 * u, topo + i * 12 * u, 6 * u, u);
        g.fillRect(x - 3 * u, baixo + i * 12 * u, 6 * u, u);
      }
    }
    const x = w * .5 - 42 * u, y = topo - 44 * u, altura = 8 * u;
    g.fillStyle = '#25343e'; g.fillRect(x, y, 84 * u, altura);
    g.save();
    g.beginPath(); g.rect(x, y, 84 * u, altura); g.clip();
    g.strokeStyle = '#c99752'; g.lineWidth = 3.5 * u;
    for (let i = 0; i < 9; i++) {
      const a = x + i * 11 * u;
      g.beginPath(); g.moveTo(a, y + altura); g.lineTo(a + altura, y); g.stroke();
    }
    g.restore();
  }

  /* ----- tigela ----- */
  const R = 64, FORA = 70, ALT = 8, BASE = 7;
  const SAIDAS = [-PI / 2, PI * 5 / 6, PI / 6], MEIA = 15 * PI / 180;
  const naSaida = a => SAIDAS.some(s => abs(atan2(sin(a - s), cos(a - s))) < MEIA);
  const bordaSaida = a => SAIDAS.some(s => { const d = abs(atan2(sin(a - s), cos(a - s))); return d >= MEIA && d < MEIA + 5.5 * PI / 180; });
  function* parede(metade) { // metade: -1 fundo, 1 frente. z=BASE é o nível do piso
    const m = VOX.modelo();
    for (let x = -FORA - 1; x <= FORA; x++) for (let y = -FORA - 1; y <= FORA; y++) { if (y === 0) yield;
      const cx = x + .5, cy = y + .5, r = hypot(cx, cy), a = atan2(cy, cx);
      if (r < R || r > FORA || (metade < 0 ? cy >= 0 : cy < 0)) continue;
      const seg = floor((a + PI) / (PI / 12)) % 2;
      if (naSaida(a)) { // boca de saída: soleira rebaixada listrada
        const listra = floor((r - R) / 2.4 + abs(atan2(sin(a * 3 + PI / 2), cos(a * 3 + PI / 2))) * 4) % 2;
        for (let z = 0; z <= BASE - 2; z++) m.poe(x, y, z, z === BASE - 2 ? (r > FORA - 2 ? '#283640' : listra ? '#e5533d' : '#fff0cc') : '#33424f');
        continue;
      }
      const poste = bordaSaida(a);
      const topo = BASE + (poste ? ALT + 3 : r > R + 1.5 && r < FORA - 1.5 ? ALT : ALT - 1);
      for (let z = 0; z < topo; z++) {
        let c = seg ? '#738692' : '#647683';
        if (z === topo - 1) c = poste ? '#e5533d' : r < R + 2.6 || r > FORA - 2.6 ? '#c6d4da' : seg ? '#9eafb8' : '#869aa8';
        else if (poste && z >= topo - 3) c = '#fff0cc';
        else if (z === BASE + 2 || z === 2) c = '#3e515f';
        else if (z === BASE + 3 && floor((a + PI) / (PI / 36)) % 3 === 0 && r > FORA - 1.6) c = '#b4cdd5';
        m.poe(x, y, z, c);
      }
    }
    return m;
  }
  function* baseArena() {
    const m = VOX.modelo(), H = 20;
    for (let x = -80; x <= 80; x++) for (let y = -80; y <= 80; y++) { if (y % 20 === 0) yield;
      const r = hypot(x + .5, y + .5);
      if (r > 76) continue;
      const nervura = floor((atan2(y, x) + PI) * 12) % 6 === 0;
      for (let z = 0; z < H; z++) {
        const limite = z < 4 ? 76 : z < 15 ? 72 : 74;
        if (r > limite || (r < 65 && z < H - 1)) continue;
        const cor = z === 3 || z === 15 ? '#7d929e' : nervura ? '#465c6b' : '#324452';
        m.poe(x, y, z, cor);
      }
    }
    return m;
  }

  const pecasArena = new Map();
  /* monta o palco da luta. W,H em px de tela; dpr; Rpx = raio do piso em px de tela; cy = centro do piso */
  function* arena(W, H, { dpr = 2, Rpx, cy, props = true } = {}) {
    yield;
    const w = W * dpr, h = H * dpr, cx = w / 2, Cy = cy * dpr, s = Rpx * dpr / R, u = w / 390;
    const fundo = nova(w, h), g = fundo.getContext('2d'), frente = nova(w, h), f = frente.getContext('2d');
    yield;
    yield* chaoG(g, w, h, dpr);
    yield;
    const ry = Rpx * dpr * SN, topoY = Cy - ry * FORA / R, baixoY = Cy + ry * FORA / R;
    if (props) { bancada(g, w, topoY, baixoY, u); yield; }
    const sk = s.toFixed(3);
    let pa = pecasArena.get(sk);
    if (!pa) {
      const tc = yield* VOX.spriteG(yield* baseArena(), { s, incl: INCL, linha: max(2, s * .8), contorno: '#1e2932' });
      const tras = yield* VOX.spriteG(yield* parede(-1), { s, incl: INCL, linha: max(2, s * .7), contorno: '#25313c' });
      const fr = yield* VOX.spriteG(yield* parede(1), { s, incl: INCL, linha: max(2, s * .7), contorno: '#25313c' });
      pa = { tc, tras, fr };
      pecasArena.set(sk, pa);
      if (pecasArena.size > 3) pecasArena.delete(pecasArena.keys().next().value);
    }
    const { tc, tras, fr } = pa;
    g.save(); g.fillStyle = 'rgba(38,22,30,.34)'; g.beginPath(); g.ellipse(cx + 8 * s, Cy + 20 * s * CS + 9 * s, 82 * s, 82 * s * SN, 0, 0, 7); g.fill(); g.restore();
    g.drawImage(tc.canvas, cx - tc.cx, Cy - tc.cy + 20 * s * CS + BASE * s * CS);
    yield;
    yield* pisoG(g, cx, Cy, Rpx * dpr);
    yield;
    const fz = BASE * s * CS;
    g.drawImage(tras.canvas, cx - tras.cx, Cy + fz - tras.cy);
    yield;
    f.drawImage(fr.canvas, cx - fr.cx, Cy + fz - fr.cy);
    const k = Rpx / 100;
    return { fundo, frente, k, W, H, dpr,
      proj: (x, y) => [W / 2 + x * k, cy + y * k * SN], inverso: (px, py) => [(px - W / 2) / k, (py - cy) / (k * SN)] };
  }
  function* pisoG(g, cx, cy, r) {
    g.save(); g.translate(cx, cy); g.scale(1, SN);
    const gr = g.createRadialGradient(-r * .25, -r * .1, r * .1, 0, 0, r * 1.05);
    gr.addColorStop(0, '#e4eced'); gr.addColorStop(.6, '#d2dee1'); gr.addColorStop(.86, '#a4b7bf'); gr.addColorStop(1, '#7f98a5');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r * 1.02, 0, 7); g.fill();
    g.clip();
    // Linhas de referência no piso
    g.strokeStyle = 'rgba(53,88,104,.16)'; g.lineWidth = r * .012;
    for (const q of [.3, .62, .86]) { g.beginPath(); g.arc(0, 0, r * q, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(53,88,104,.09)'; g.lineWidth = r * .008;
    for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(-r, i * r * .16); g.lineTo(r, i * r * .16); g.stroke(); }
    yield;
    // sombra da parede do fundo (luz do alto à esquerda)
    const sg = g.createRadialGradient(r * .05, r * .2, r * .72, r * .05, r * .2, r * 1.22); sg.addColorStop(0, 'rgba(38,58,75,0)'); sg.addColorStop(1, 'rgba(38,58,75,.45)');
    g.fillStyle = sg; g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    // marcas dos lados: mel contínuo (você) e violeta tracejado (rival)
    for (const [lado, cor, traco] of [[-1, '#b97800', []], [1, '#6a3fc4', [r * .07, r * .05]]]) {
      g.strokeStyle = cor; g.fillStyle = cor; g.lineWidth = r * .028; g.setLineDash(traco); g.globalAlpha = .8;
      g.beginPath(); g.arc(lado * r * .52, 0, r * .15, 0, 7); g.stroke(); g.setLineDash([]);
      for (let i = 0; i < 2; i++) { const x = lado * (r * .3 - i * r * .085); g.beginPath(); g.moveTo(x + lado * r * .045, -r * .06); g.lineTo(x, 0); g.lineTo(x + lado * r * .045, r * .06); g.stroke(); }
    }
    g.globalAlpha = 1;
    // Três segmentos indicam a rotação em torno do eixo central.
    g.strokeStyle = 'rgba(42,68,81,.48)';
    g.lineWidth = r * .026;
    for (let i = 0; i < 3; i++) {
      const a = i * 2 * PI / 3 - PI / 2;
      g.beginPath(); g.arc(0, 0, r * .105, a, a + 1.35); g.stroke();
    }
    g.fillStyle = 'rgba(42,68,81,.5)';
    g.fillRect(-r * .021, -r * .021, r * .042, r * .042);
    // setas para as saídas
    g.fillStyle = '#d2482f';
    for (const a of SAIDAS) { g.save(); g.rotate(a); for (let i = 0; i < 2; i++) { g.globalAlpha = .75 - i * .3; const x = r * (.93 - i * .085); g.beginPath(); g.moveTo(x + r * .05, 0); g.lineTo(x, -r * .06); g.lineTo(x - r * .012, 0); g.lineTo(x, r * .06); g.fill(); } g.restore(); }
    g.restore();
  }

  /* Bancada da Oficina, com luz concentrada na peça. */
  function oficina(W, H, { dpr = 2 } = {}) {
    const w = W * dpr, h = H * dpr, c = nova(w, h), g = c.getContext('2d');
    chao(g, w, h, dpr);
    const luz = g.createRadialGradient(w / 2, h * .42, 0, w / 2, h * .42, h * .6);
    luz.addColorStop(0, 'rgba(218,231,237,.78)');
    luz.addColorStop(1, 'rgba(158,186,204,.22)');
    g.fillStyle = luz; g.fillRect(0, 0, w, h);
    return c;
  }
  function pedestal() {
    const m = VOX.modelo();
    for (let x = -26; x < 26; x++) for (let y = -26; y < 26; y++) { const r = hypot(x + .5, y + .5), an = atan2(y, x); if (r > 25) continue;
      for (let z = 0; z < 9; z++) m.poe(x, y, z, z === 8 ? (r > 22.5 ? '#526672' : r > 20 || (r < 5 && r > 3) ? '#8a9fa9' : '#b0bec6') : r > 23 && (floor(an * 14) % 3 === 0) ? '#3c4f5e' : '#637782'); }
    return m;
  }
  window.CENA = { arena, oficina, pedestal, INCL, SN, SAIDAS };
})();

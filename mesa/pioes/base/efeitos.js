/* Pião na arena e efeitos. Coordenadas em px do canvas; k = px por unidade do motor. */
(() => {
  const { sin, cos, PI, min, max } = Math, SN = () => CENA.SN;
  const COR = { voce: '#ffb81f', rival: '#8d5cf0' };
  const cache = {};
  // parts = [ponta, corpo, anel, topo]. O topo fica de frente; o resto gira.
  function piao(parts, k, { lado = 'voce', giro = 0, racha = 0 } = {}) {
    const s = .75 * 1.15 * k, // desenho 15% maior que o círculo de colisão (raio 12)
      key = parts.join() + s.toFixed(2) + lado + giro.toFixed(2) + racha;
    if (cache[key]) return cache[key];
    const sp = VOX.piao(parts, { s, giro, linha: max(1.2, s * .7) });
    const esp = max(2, k * 1.3), cv = document.createElement('canvas'); cv.width = sp.canvas.width + esp * 4; cv.height = sp.canvas.height + esp * 4;
    cv.getContext('2d').drawImage(sp.canvas, esp * 2, esp * 2);
    const borda = VOX.contorna(cv, esp, COR[lado], lado === 'rival');
    const out = { canvas: borda, cx: sp.cx + esp * 2, cy: sp.cy + esp * 2, s, anel: sp.anel };
    if (racha) trincas(out, racha);
    return cache[key] = out;
  }
  // rachadura em 3 níveis: 1 a 3 traços grossos, claros com borda escura, sobre o anel
  function trincas(p, n) {
    const c = p.canvas.getContext('2d'), s = p.s; c.save(); c.globalCompositeOperation = 'source-atop'; c.lineJoin = c.lineCap = 'round';
    const linhas = [[[-14, -3], [-9, 0], [-12, 3], [-7, 9]], [[14, -4], [9, -1], [12, 3], [8, 8]], [[-2, 3], [2, 5], [-1, 8], [2, 13]]];
    for (let i = 0; i < n; i++) for (const [cor, lw] of [['#1d0d22', s * 3.2], ['#fff3d6', s * 1.4]]) {
      c.strokeStyle = cor; c.lineWidth = lw; c.beginPath(); linhas[i].forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](p.cx + x * s, p.cy - p.anel + y * s * .8)); c.stroke(); }
    c.restore();
  }
  // a metade da frente da marca passa por cima do pião: a base fica sempre cercada
  function marcaFrente(g, x, y, k, lado) {
    g.save(); g.translate(x, y); g.lineCap = 'butt';
    for (const [cor, lw] of [['#2a1030', 3.6], [COR[lado], 2]]) {
      g.strokeStyle = cor; g.lineWidth = lw * k; if (lado === 'rival') g.setLineDash([4 * k, 3 * k]);
      g.beginPath(); g.ellipse(0, 0, 12 * k, 12 * k * SN(), 0, .04 * PI, .96 * PI); g.stroke(); }
    g.restore();
  }
  function poePiao(g, parts, x, y, k, o = {}) {
    const p = piao(parts, k, o), incl = o.bambo || 0;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(70,35,25,.34)'; g.beginPath(); g.ellipse(1 * k, 2.5 * k, 8.5 * k, 8.5 * k * SN(), 0, 0, 7); g.fill();
    // a marca tem o tamanho da colisão e fica na posição do motor; o bico desce meio caminho: o pião fica em pé dentro da marca
    g.strokeStyle = COR[o.lado || 'voce']; g.lineWidth = 2 * k; if (o.lado === 'rival') g.setLineDash([4 * k, 3 * k]);
    g.beginPath(); g.ellipse(0, 0, 12 * k, 12 * k * SN(), 0, 0, 7); g.stroke(); g.setLineDash([]);
    g.translate(0, p.anel * .45); g.rotate(incl); g.drawImage(p.canvas, -p.cx, -p.cy);
    g.restore();
    marcaFrente(g, x, y, k, o.lado || 'voce');
  }
  const pix = (g, x, y, t, cor) => { g.fillStyle = cor; g.fillRect(Math.round(x - t / 2), Math.round(y - t / 2), t, t); };
  const FX = {
    rastro(g, x0, y0, x1, y1, k, lado = 'voce') { // quadradinhos que somem atrás
      for (let i = 0; i < 22; i++) { const u = i / 22; g.globalAlpha = u * u * .9;
        pix(g, x0 + (x1 - x0) * u + sin(i * 7) * 4 * k * (1 - u), y0 + (y1 - y0) * u + cos(i * 5) * 3 * k * (1 - u), (2 + u * 7) * k, i % 3 ? COR[lado] : '#fff6d8'); }
      g.globalAlpha = 1;
    },
    seta(g, x0, y0, x1, y1, k, forca = 1, lado = 'voce') { // seta de investida no piso: mel em blocos (você), violeta tracejada (rival)
      const L = Math.hypot(x1 - x0, y1 - y0), cor = COR[lado], fio = '#2a1030';
      g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0));
      if (lado === 'rival') for (const [c, lw, mais] of [[fio, 9, 1.2], ['#fff0ff', 6.4, .6], [cor, 4.4, 0]]) { g.strokeStyle = c; g.lineWidth = lw * k; g.setLineDash([(9 + mais * 2) * k, (7 - mais * 2) * k]); g.lineDashOffset = mais * k; g.beginPath(); g.moveTo(20 * k, 0); g.lineTo(L - 16 * k, 0); g.stroke(); }
      else for (let x = 20 * k; x < L - 16 * k; x += 11 * k) { const t = 3.5 * k + 4 * k * (x / L) * forca; g.fillStyle = fio; g.fillRect(x - t / 2 - k, -t / 2 - k, t + 2 * k, t + 2 * k); g.fillStyle = cor; g.fillRect(x - t / 2, -t / 2, t, t); }
      g.setLineDash([]); g.beginPath(); g.moveTo(L, 0); g.lineTo(L - 17 * k, -12 * k); g.lineTo(L - 13 * k, 0); g.lineTo(L - 17 * k, 12 * k); g.closePath(); g.fillStyle = cor; g.strokeStyle = fio; g.lineWidth = 2.5 * k; g.stroke(); g.fill();
      g.restore();
    },
    turbo(g, x, y, k, t = .5) { // t de 0 a 1
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2 + (i % 3) * .13, r0 = (6 + 22 * t) * k, r1 = r0 + (8 + (i % 4) * 5) * k * (1 - t * .6);
        g.strokeStyle = i % 2 ? '#fff6c8' : '#ff9d1f'; g.lineWidth = (i % 2 ? 2 : 3) * k; g.beginPath(); g.moveTo(x + cos(a) * r0, y + sin(a) * r0 * .75); g.lineTo(x + cos(a) * r1, y + sin(a) * r1 * .75); g.stroke(); }
      for (let i = 0; i < 10; i++) { const a = i * 2.4, r = (14 + (i * 7) % 24) * k * (.4 + t); pix(g, x + cos(a) * r, y + sin(a) * r * .7, 3.5 * k, i % 2 ? '#fff' : '#ffcf3d'); }
      g.fillStyle = '#fffbe8'; g.globalAlpha = 1 - t; g.beginPath(); g.ellipse(x, y, 9 * k, 7 * k, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    },
    ricochete(g, x, y, k, ang, t = .4) {
      g.save(); g.translate(x, y); g.rotate(ang);
      for (let i = 0; i < 3; i++) { g.globalAlpha = 1 - i * .25 - t * .3; g.strokeStyle = i ? '#fff0b0' : '#ffffff'; g.lineWidth = (4 - i) * k; g.beginPath(); g.arc(0, 0, (8 + i * 8 + t * 10) * k, -.9, .9); g.stroke(); }
      g.restore(); g.globalAlpha = 1;
    },
    defesa(g, x, y, k, perfeita = false, t = .3) {
      const r = (19 + t * (perfeita ? 16 : 3)) * k;
      g.save(); g.translate(x, y - 7 * k);
      g.fillStyle = perfeita ? 'rgba(255,250,200,.35)' : 'rgba(150,215,255,.3)'; g.strokeStyle = perfeita ? '#fff3a8' : '#bfe9ff'; g.lineWidth = 3 * k;
      g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; g[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r * .9); } g.closePath(); g.fill(); g.stroke();
      if (perfeita) for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; pix(g, cos(a) * (r + 9 * k), sin(a) * (r + 9 * k) * .9, (i % 2 ? 4 : 6) * k, i % 2 ? '#fff' : '#ffd23f'); }
      g.restore();
    },
    tonto(g, x, y, k, t = 0) { // 3 estrelinhas em órbita sobre o topo
      for (let i = 0; i < 3; i++) { const a = t + i / 3 * PI * 2, px = x + cos(a) * 14 * k, py = y - 27 * k + sin(a) * 5 * k;
        for (const [dx, dy, c] of [[0, -1, '#ffe15a'], [-1, 0, '#ffe15a'], [0, 0, '#fff'], [1, 0, '#ffe15a'], [0, 1, '#f0a020']]) pix(g, px + dx * 2.6 * k, py + dy * 2.6 * k, 2.8 * k, c); }
    },
    bambo(g, x, y, k) { // arcos de balanço quando o Giro está baixo
      g.strokeStyle = 'rgba(90,45,25,.65)'; g.lineWidth = 2 * k;
      for (const l of [-1, 1]) for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(x, y - 6 * k, (19 + i * 5) * k, l > 0 ? -.45 : PI - .45, l > 0 ? .45 : PI + .45); g.stroke(); }
    },
    saida(g, x, y, k, dx, dy, t = .5) { // voou pela saída: poeira e lascas
      for (let i = 0; i < 18; i++) { const d = ((i * 13) % 30) * k * (.5 + t), a = Math.atan2(dy, dx) + ((i % 7) - 3) * .18;
        g.globalAlpha = 1 - t * .5; pix(g, x + cos(a) * d, y + sin(a) * d, (3 + i % 4) * k, ['#fff0cc', '#e5533d', '#d9ac72'][i % 3]); }
      g.globalAlpha = 1;
    }
  };
  window.EFEITOS = { ...FX, piao, poePiao, marcaFrente, COR };
})();

/* Desenhista de voxel do design (canvas 2D, câmera ortográfica inclinada). Sem biblioteca.
   VOX.sprite(ids | modelo, {s, incl, giro, contorno, linha}) -> {canvas, cx, cy}  (cx,cy = pé do eixo no chão)
   Luz única: alto à esquerda. */
(() => {
  const CAM = 26, GIRO = 25 * Math.PI / 180; // câmera e giro dos piões, iguais em todas as telas
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const tom = (c, f, q = 0) => { // f<1 escurece puxando para azul-violeta; f>1 clareia puxando para creme
    const [r, g, b] = c; let o;
    if (f >= 1) { const k = Math.min(1, f - 1); o = [r + (255 - r) * k, g + (247 - g) * k, b + (214 - b) * k]; }
    else { const k = 1 - f; o = [r + (38 - r) * k, g + (22 - g) * k, b + (62 - b) * k]; }
    return `rgb(${o[0] + q | 0},${o[1] + q | 0},${o[2] + q | 0})`;
  };
  // modelo: {v: Map "x,y,z" -> cor}, coordenadas centradas no eixo
  function modelo() { return { v: new Map(), poe(x, y, z, c) { this.v.set((x + 512) + 1024 * ((y + 512) + 1024 * z), c); } }; }
  function junta(ids, m = modelo(), z0 = 0) {
    for (const id of ids) {
      const p = window.PECAS_VOXEL[id];
      p.camadas.forEach((cam, z) => cam.forEach((lin, j) => { for (let i = 0; i < 32; i++) { const l = lin[i]; if (l !== '.') m.poe(i - 16, j - 16, z0 + z, p.paleta[l]); } }));
      z0 += p.camadas.length - (p.tipo === 'ponta' ? 0 : p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); // peças encaixam 1–2 voxels
    }
    m.alto = z0; return m;
  }
  function sprite(fonte, o = {}) {
    const s = o.s || 4, incl = (o.incl ?? CAM) * Math.PI / 180, giro = o.giro || 0;
    const m = Array.isArray(fonte) ? junta(fonte) : typeof fonte === 'string' ? junta([fonte]) : fonte;
    const sn = Math.sin(incl), cs = Math.cos(incl), ca = Math.cos(giro), sa = Math.sin(giro);
    // x direita, y para a câmera, z cima
    const proj = (x, y, z) => [(x * ca - y * sa) * s, ((x * sa + y * ca) * sn - z * cs) * s];
    const tem = (x, y, z) => z >= 0 && m.v.has((x + 512) + 1024 * ((y + 512) + 1024 * z));
    const faces = [];
    const LUZ = [-.55, .25, .8], nl = Math.hypot(...LUZ);
    const VIZ = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const lados = VIZ.map(([nx, ny]) => ({ nx, ny, rx: nx * ca - ny * sa, ry: nx * sa + ny * ca }));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const marca = p => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; };
    const cache = new Map(), rgb = c => cache.get(c) || cache.set(c, hex(c)).get(c);
    for (const [k, cor] of m.v) {
      const x = (k % 1024) - 512, y = (Math.floor(k / 1024) % 1024) - 512, z = Math.floor(k / 1048576);
      const c = rgb(cor), ru = ((x + 600) * 7 + (y + 600) * 13 + z * 29) % 5 - 2; // grão leve
      const prof = ((x + .5) * sa + (y + .5) * ca) * cs + (z + .5) * sn;
      if (!tem(x, y, z + 1)) {
        const q = [proj(x, y, z + 1), proj(x + 1, y, z + 1), proj(x + 1, y + 1, z + 1), proj(x, y + 1, z + 1)]; q.forEach(marca);
        let ao = 0; for (const [dx, dy] of VIZ) if (tem(x + dx, y + dy, z + 1)) ao++;
        const quina = (!tem(x - 1, y, z) || !tem(x, y - 1, z)) ? .1 : 0; // fio de luz na borda de trás/esquerda
        faces.push([prof + .5 * sn, q, tom(c, 1.14 + quina - ao * .12, ru * 2)]);
      }
      for (const L of lados) {
        if (L.ry <= .001 || tem(x + L.nx, y + L.ny, z)) continue;
        const a = L.nx === 1 ? [x + 1, y + 1] : L.nx === -1 ? [x, y] : L.ny === 1 ? [x, y + 1] : [x + 1, y];
        const b = L.nx === 1 ? [x + 1, y] : L.nx === -1 ? [x, y + 1] : L.ny === 1 ? [x + 1, y + 1] : [x, y];
        const q = [proj(a[0], a[1], z + 1), proj(b[0], b[1], z + 1), proj(b[0], b[1], z), proj(a[0], a[1], z)]; q.forEach(marca);
        const dif = (L.rx * LUZ[0] + L.ry * LUZ[1]) / nl; // esquerda mais clara que direita
        const base = !tem(x, y, z - 1) ? -.07 : 0;
        faces.push([prof + L.ry * .5 * cs, q, tom(c, .9 + dif * .75 + base, ru * 2)]);
      }
    }
    faces.sort((a, b) => a[0] - b[0]);
    const pad = o.contorno === false ? 2 : Math.ceil((o.linha || s * .6) + 3);
    const W = Math.ceil(x1 - x0) + pad * 2, H = Math.ceil(y1 - y0) + pad * 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }), ox = pad - x0, oy = pad - y0;
    g.lineJoin = 'round'; g.lineWidth = .7;
    for (const [, q, cor] of faces) {
      g.beginPath(); g.moveTo(q[0][0] + ox, q[0][1] + oy); for (let i = 1; i < 4; i++) g.lineTo(q[i][0] + ox, q[i][1] + oy); g.closePath();
      g.fillStyle = g.strokeStyle = cor; g.fill(); g.stroke();
    }
    const out = { canvas: cv, cx: ox, cy: oy };
    if (o.contorno !== false) out.canvas = contorna(cv, o.linha || Math.max(1.5, s * .6), o.contorno || '#24132e', o.tracejado);
    return out;
  }
  // contorno escuro em volta da silhueta; tracejado = rival
  function contorna(cv, esp, cor, tracejado) {
    const W = cv.width, H = cv.height;
    const sil = document.createElement('canvas'); sil.width = W; sil.height = H;
    const s = sil.getContext('2d'); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; s.drawImage(cv, Math.cos(a) * esp, Math.sin(a) * esp); }
    s.globalCompositeOperation = 'source-in'; s.fillStyle = cor; s.fillRect(0, 0, W, H);
    if (tracejado) { s.globalCompositeOperation = 'destination-out'; const cx = W / 2, cy = H / 2, R = W + H;
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; s.beginPath(); s.moveTo(cx, cy); s.arc(cx, cy, R, a, a + .16); s.fill(); } }
    s.globalCompositeOperation = 'source-over'; s.drawImage(cv, 0, 0); return sil;
  }
  // desenha em um <canvas> da página, centrado, na maior escala que couber
  function em(el, fonte, o = {}) {
    const dpr = o.dpr || Math.max(2, window.devicePixelRatio || 1), w = el.clientWidth || +el.getAttribute('width'), h = el.clientHeight || +el.getAttribute('height');
    el.width = w * dpr; el.height = h * dpr;
    if (o.giro === undefined && !(Array.isArray(fonte) && fonte.every(id => id.startsWith('topo')))) o = { ...o, giro: GIRO };
    const teste = sprite(fonte, { ...o, s: 4 });
    const s = 4 * Math.min(el.width * (o.ocupa || .94) / teste.canvas.width, el.height * (o.ocupa || .94) / teste.canvas.height);
    const r = sprite(fonte, { ...o, s });
    el.getContext('2d').drawImage(r.canvas, (el.width - r.canvas.width) / 2, (el.height - r.canvas.height) / 2);
  }
  /* pião montado: ponta, corpo e anel giram; o topo fica de frente. Cada peça é desenhada
     na própria grade (sem reamostrar) e o contorno vai em volta do conjunto. cx,cy = pé do bico. */
  function piao(ids, o = {}) {
    const s = o.s || 4, incl = o.incl ?? CAM, cs = Math.cos(incl * Math.PI / 180), giro = o.giro ?? GIRO;
    let z = 0, zAnel = 0; const partes = ids.map(id => { const p = window.PECAS_VOXEL[id];
      const sp = sprite([id], { s, incl, giro: p.tipo === 'topo' ? 0 : giro, contorno: false }), y = -z * s * cs;
      if (p.tipo === 'anel') zAnel = z + 3; z += p.camadas.length - (p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); return { sp, y }; });
    const linha = o.linha || Math.max(1.5, s * .6), pad = Math.ceil(linha + 3);
    const x0 = Math.min(...partes.map(q => -q.sp.cx)), x1 = Math.max(...partes.map(q => q.sp.canvas.width - q.sp.cx));
    const y0 = Math.min(...partes.map(q => q.y - q.sp.cy)), y1 = Math.max(...partes.map(q => q.y - q.sp.cy + q.sp.canvas.height));
    const cv = document.createElement('canvas'); cv.width = Math.ceil(x1 - x0) + pad * 2; cv.height = Math.ceil(y1 - y0) + pad * 2;
    const g = cv.getContext('2d'), cx = pad - x0, cy = pad - y0;
    for (const q of partes) g.drawImage(q.sp.canvas, cx - q.sp.cx, cy + q.y - q.sp.cy);
    return { canvas: o.contorno === false ? cv : contorna(cv, linha, o.contorno || '#24132e', o.tracejado), cx, cy, z, anel: zAnel * s * cs }; // anel = altura (px) do meio do anel acima do bico
  }
  window.VOX = { CAM, GIRO, piao, modelo, junta, sprite, em, contorna, tom, hex };
})();

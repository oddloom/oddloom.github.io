/* Mesmo desenho do base/voxel.js, mas pinta os pontos direto na memória em vez de traçar cada face no canvas.
   As versões com G no nome (spriteG, piaoG, contornaG) param no meio para dar a vez à tela: quem usa é tela/preparo.js. Câmera, luz e cores: iguais às do original. */
(() => {
  const { sin, cos, max, min, ceil, floor, hypot, PI } = Math, { CAM, GIRO } = VOX, contorna = VOX.contorna;
  const cores = new Map(), rgb = c => { let v = cores.get(c); if (v === undefined) cores.set(c, v = parseInt(c.slice(1), 16)); return v; };
  const nova = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // modelo solto (cenário): lista de cubinhos; o último posto no mesmo lugar vale
  const modelo = () => ({ xs: [], poe(x, y, z, c) { this.xs.push(x, y, z, rgb(c)); } });
  const VIZ = [[1, 0], [0, 1], [-1, 0], [0, -1]], LUZ = [-.55, .25, .8], nl = hypot(...LUZ);
  function* grade(m) { // caixa cheia com 1 de folga: olhar o vizinho nunca sai da conta
    if (m.g) return m.g; const l = m.xs, n = l.length; let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9;
    for (let i = 0; i < n; i += 4) { if (i % 4000 === 0) yield; const x = l[i], y = l[i + 1], z = l[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; }
    const nx = d - a + 3, ny = e - b + 3, nz = f - c + 3, v = new Int32Array(nx * ny * nz).fill(-1);
    for (let i = 0; i < n; i += 4) { if (i % 4000 === 0) yield; v[l[i] - a + 1 + nx * (l[i + 1] - b + 1 + ny * (l[i + 2] - c + 1))] = l[i + 3]; }
    m.xs = null; return m.g = { v, nx, ny, nz, x0: a - 1, y0: b - 1, z0: c - 1 };
  }
  const guardadas = new Map();
  function daPeca(ids) {
    const k = ids.join(); let m = guardadas.get(k); if (m) return m; m = modelo(); let z0 = 0;
    for (const id of ids) { const p = window.PECAS_VOXEL[id]; p.camadas.forEach((cam, z) => cam.forEach((lin, j) => { for (let i = 0; i < 32; i++) if (lin[i] !== '.') m.poe(i - 16, j - 16, z0 + z, p.paleta[lin[i]]); })); z0 += p.camadas.length - (p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); }
    guardadas.set(k, m); return m;
  }
  const lim8 = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;
  function tom(c, f, q) { // igual ao VOX.tom, em número
    const r = c >> 16, g = c >> 8 & 255, b = c & 255; let R, G, B;
    if (f >= 1) { const k = f - 1 > 1 ? 1 : f - 1; R = r + (255 - r) * k; G = g + (247 - g) * k; B = b + (214 - b) * k; } else { const k = 1 - f; R = r + (38 - r) * k; G = g + (22 - g) * k; B = b + (62 - b) * k; }
    return lim8(R + q) << 16 | lim8(G + q) << 8 | lim8(B + q);
  }
  const livres = []; // memória de pintura, reaproveitada
  function* spriteG(fonte, o = {}) {
    const m = typeof fonte === 'string' ? daPeca([fonte]) : Array.isArray(fonte) ? daPeca(fonte) : fonte, { v, nx, ny, nz, x0: gx, y0: gy, z0: gz } = yield* grade(m);
    const s = o.s || 4, incl = (o.incl ?? CAM) * PI / 180, giro = o.giro || 0, sn = sin(incl), cs = cos(incl), ca = cos(giro), sa = sin(giro), nxy = nx * ny;
    // faces: [x, y (canto na tela), prof, tipo, cor]. Tipo 0 = de cima; 1 a 4 = lados
    const lados = VIZ.map(([a, b]) => ({ nx: a, ny: b, rx: a * ca - b * sa, ry: a * sa + b * ca, d: a + b * nx })).filter(L => L.ry > .001), F = [];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const eixos = [[[ca * s, sa * sn * s], [-sa * s, ca * sn * s]], ...lados.map(L => { const a = L.nx ? [0, 1] : [1, 0]; return [[(a[0] * ca - a[1] * sa) * s, (a[0] * sa + a[1] * ca) * sn * s], [0, cs * s]]; })];
    const caixa = eixos.map(([a, b]) => [min(0, a[0]) + min(0, b[0]), min(0, a[1]) + min(0, b[1]), max(0, a[0]) + max(0, b[0]), max(0, a[1]) + max(0, b[1])]);
    const poe = (x, y, z, prof, t, cor) => { const px = (x * ca - y * sa) * s, py = ((x * sa + y * ca) * sn - z * cs) * s, k = caixa[t]; F.push(px, py, prof, t, cor); if (px + k[0] < x0) x0 = px + k[0]; if (px + k[2] > x1) x1 = px + k[2]; if (py + k[1] < y0) y0 = py + k[1]; if (py + k[3] > y1) y1 = py + k[3]; };
    const linha = (b, c) => { for (let a = 1, i = a + nx * (b + ny * c); a < nx - 1; a++, i++) {
      const cor = v[i]; if (cor < 0) continue; const x = a + gx, y = b + gy, z = c + gz;
      const cima = v[i + nxy] < 0; let ru = 0, prof = 0, feito = false; const base = () => { if (!feito) { feito = true; ru = (((x + 600) * 7 + (y + 600) * 13 + z * 29) % 5 - 2) * 2; prof = ((x + .5) * sa + (y + .5) * ca) * cs + (z + .5) * sn; } };
      if (cima) { base(); let ao = 0; const u = i + nxy; if (v[u + 1] >= 0) ao++; if (v[u - 1] >= 0) ao++; if (v[u + nx] >= 0) ao++; if (v[u - nx] >= 0) ao++; poe(x, y, z + 1, prof + .5 * sn, 0, tom(cor, 1.14 + (v[i - 1] < 0 || v[i - nx] < 0 ? .1 : 0) - ao * .12, ru)); }
      for (let q = 0; q < lados.length; q++) { const L = lados[q]; if (v[i + L.d] >= 0) continue; base();
        poe(L.nx === 1 ? x + 1 : x, L.ny === 1 ? y + 1 : y, z + 1, prof + L.ry * .5 * cs, q + 1, tom(cor, .9 + (L.rx * LUZ[0] + L.ry * LUZ[1]) / nl * .75 + (z === 0 && c === 1 || v[i - nxy] < 0 ? -.07 : 0), ru)); }
    } };
    for (let c = 1, n = 0; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) { linha(b, c); if ((n += nx) > 600) { n = 0; yield; } }
    const pad = o.contorno === false ? 2 : ceil((o.linha || s * .6) + 3), W = ceil(x1 - x0) + pad * 2, H = ceil(y1 - y0) + pad * 2, ox = pad - x0, oy = pad - y0;
    if (o.medir) return { w: W, h: H, cx: ox, cy: oy };
    // pinta com 2 ou 3 pontos por pixel e depois junta: borda macia, sem emenda
    const N = s < 5 ? 3 : 2, w = W * N, h = H * N, e = .35 / s; const mem = livres.pop() || {}; if (!mem.z || mem.z.length < w * h) { mem.z = new Float32Array(w * h); mem.c = new Int32Array(w * h); yield; } const zb = mem.z, cb = mem.c;
    for (let i = 0; i < w * h; i += 5e4) { zb.fill(-1e9, i, min(i + 5e4, w * h)); yield; }
    const inv = eixos.map(([a, b]) => { const det = a[0] * b[1] - a[1] * b[0]; return [b[1] / det, -b[0] / det, -a[1] / det, a[0] / det, abs(det) < 1e-6]; });
    const pinta = (de, ate) => { for (let f = de; f < ate; f += 5) {
      const t = F[f + 3], M = inv[t], K = caixa[t]; if (M[4]) continue; const px = F[f] + ox, py = F[f + 1] + oy, prof = F[f + 2], cor = F[f + 4];
      const X0 = max(0, floor((px + K[0] - .4) * N)), X1 = min(w - 1, ceil((px + K[2] + .4) * N)), Y0 = max(0, floor((py + K[1] - .4) * N)), Y1 = min(h - 1, ceil((py + K[3] + .4) * N)), da = M[0] / N, db = M[2] / N;
      for (let Y = Y0; Y <= Y1; Y++) { const dy = (Y + .5) / N - py, dx = (X0 + .5) / N - px; let a = M[0] * dx + M[1] * dy, b = M[2] * dx + M[3] * dy, i = Y * w + X0;
        for (let X = X0; X <= X1; X++, i++, a += da, b += db) if (a >= -e && a <= 1 + e && b >= -e && b <= 1 + e && prof >= zb[i]) { zb[i] = prof; cb[i] = cor; } }
    } };
    for (let f = 0, passo = s > 4 ? 60 : 200; f < F.length; f += passo) { pinta(f, min(f + passo, F.length)); yield; }
    const cv = nova(W, H), g = cv.getContext('2d', { willReadFrequently: true }), im = g.createImageData(W, H), D = im.data, NN = N * N;
    const junta = (de, ate) => { for (let y = de, p = de * W * 4; y < ate; y++) for (let x = 0; x < W; x++, p += 4) { let n = 0, R = 0, G = 0, B = 0; const i0 = y * N * w + x * N;
      for (let j = 0; j < N; j++) for (let i = i0 + j * w, q = i + N; i < q; i++) if (zb[i] > -1e9) { const c = cb[i]; n++; R += c >> 16; G += c >> 8 & 255; B += c & 255; }
      if (n) { D[p] = R / n; D[p + 1] = G / n; D[p + 2] = B / n; D[p + 3] = 255 * n / NN; } } };
    for (let y = 0, passo = max(2, floor(2000 / W)); y < H; y += passo) { junta(y, min(H, y + passo)); yield; }
    livres.push(mem); yield; g.putImageData(im, 0, 0); yield;
    const out = { canvas: cv, cx: ox, cy: oy };
    if (o.contorno !== false) out.canvas = yield* contornaG(cv, o.linha || max(1.5, s * .6), o.contorno || '#24132e', o.tracejado); return out;
  }
  const abs = Math.abs;
  function* contornaG(cv, esp, cor, tracejado) { // igual ao VOX.contorna; desenho grande é feito aos poucos
    const W = cv.width, H = cv.height; if (!tracejado && W * H < 4e3) return contorna(cv, esp, cor, tracejado); const sil = nova(W, H), s = sil.getContext('2d');
    const passo = W * H > 4e4 ? 1 : W * H > 1.2e4 ? 2 : 4;
    for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; s.drawImage(cv, cos(a) * esp, sin(a) * esp); if ((k + 1) % passo === 0) yield; }
    s.globalCompositeOperation = 'source-in'; s.fillStyle = cor; s.fillRect(0, 0, W, H); yield;
    if (tracejado) { s.globalCompositeOperation = 'destination-out'; const cx = W / 2, cy = H / 2, R = W + H;
      for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2; s.beginPath(); s.moveTo(cx, cy); s.arc(cx, cy, R, a, a + .16); s.fill(); if (k === 6) yield; } yield; }
    s.globalCompositeOperation = 'source-over'; s.drawImage(cv, 0, 0); return sil;
  }
  function* piaoG(ids, o = {}) { // cópia do original, usando o sprite rápido
    const s = o.s || 4, incl = o.incl ?? CAM, cs = cos(incl * PI / 180), giro = o.giro ?? GIRO; let z = 0, zAnel = 0;
    const partes = []; for (const id of ids) { const p = window.PECAS_VOXEL[id], sp = yield* spriteG([id], { s, incl, giro: p.tipo === 'topo' ? 0 : giro, contorno: false, medir: o.medir }), y = -z * s * cs; if (o.medir) sp.canvas = { width: sp.w, height: sp.h }; if (p.tipo === 'anel') zAnel = z + 3; z += p.camadas.length - (p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); partes.push({ sp, y }); yield; }
    const linha = o.linha || max(1.5, s * .6), pad = ceil(linha + 3), x0 = min(...partes.map(q => -q.sp.cx)), x1 = max(...partes.map(q => q.sp.canvas.width - q.sp.cx)), y0 = min(...partes.map(q => q.y - q.sp.cy)), y1 = max(...partes.map(q => q.y - q.sp.cy + q.sp.canvas.height));
    const w = ceil(x1 - x0) + pad * 2, h = ceil(y1 - y0) + pad * 2, cx = pad - x0, cy = pad - y0; if (o.medir) return { w, h, cx, cy };
    const cv = nova(w, h), g = cv.getContext('2d'); for (const q of partes) g.drawImage(q.sp.canvas, cx - q.sp.cx, cy + q.y - q.sp.cy);
    return { canvas: o.contorno === false ? cv : yield* contornaG(cv, linha, o.contorno || '#24132e', o.tracejado), cx, cy, z, anel: zAnel * s * cs };
  }
  const corre = f => (...a) => { const g = f(...a); let r; do r = g.next(); while (!r.done); return r.value; }; // versão de uma vez só
  window.VOX_ORIGINAL = { ...VOX }; Object.assign(VOX, { spriteG, piaoG, contornaG, sprite: corre(spriteG), piao: corre(piaoG), modelo, corre });
})();

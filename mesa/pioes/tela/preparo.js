/* Preparo em fatias: todo desenho pesado entra numa fila e roda aos pedaços de poucos ms, para a tela nunca travar.
   - faz(chave, prioridade, função*) → promessa. O que já foi feito volta na hora ("Lutar de novo" não prepara outra vez).
   - para(true) segura a fila: durante a luta nada é preparado. */
(() => {
  const FATIA = 2.5; // ms por vez; o limite combinado é 8
  const { max, min, ceil, cos, PI } = Math, feitos = new Map(), fila = [], canal = new MessageChannel();
  let parado = false, ligado = false, cena = null, n = 0; const med = { maior: 0, fatias: 0, naLuta: 0, acima8: 0, prep: 0, lista: [] };
  canal.port1.onmessage = gira;
  const chama = () => { if (!ligado && !parado && fila.length) { ligado = true; canal.port2.postMessage(0); } };
  function gira() {
    ligado = false; if (parado || !fila.length) return; const t0 = performance.now(); let j;
    do {
      j = fila.reduce((a, b) => b.p < a.p || b.p === a.p && b.n < a.n ? b : a); if (j.cena && cena && cena !== j) j = cena; if (j.cena) cena = j; // dois cenários nunca se misturam
      let r; const a = performance.now(); j.i = (j.i || 0) + 1; try { r = j.g.next(); const e = performance.now() - a; if (e > 6) med.lista.push([Math.round(e), j.k.slice(0, 16), j.i, r.value]); } catch (e) { sai(j); feitos.delete(j.k); j.rej(e); continue; }
      if (r.done) { sai(j); feitos.get(j.k).v = r.value; j.res(r.value); }
    } while (fila.length && performance.now() - t0 < FATIA);
    const d = performance.now() - t0; med.fatias++; if (d > med.maior) { med.maior = d; med.qual = j.k; } if (d > 8) med.acima8++; chama();
  }
  const sai = j => { fila.splice(fila.indexOf(j), 1); if (cena === j) cena = null; };
  function faz(k, p, G, ehCena) {
    let f = feitos.get(k); if (f) { const j = fila.find(j => j.k === k); if (j) j.p = min(j.p, p); feitos.delete(k); feitos.set(k, f); chama(); return f.p; }
    f = {}; f.p = new Promise((res, rej) => fila.push({ k, p, n: n++, g: G(), res, rej, cena: ehCena })); feitos.set(k, f); med.prep++; chama(); return f.p;
  }
  const ve = k => { const f = feitos.get(k); return f && f.v; };
  function limita(ini, q) { const l = [...feitos.keys()].filter(k => k.startsWith(ini) && feitos.get(k).v); while (l.length > q) feitos.delete(l.shift()); }
  function cancela(ini, menos) { for (const j of [...fila]) if (j.k.startsWith(ini) && !menos.includes(j.k)) { sai(j); feitos.delete(j.k); } }

  /* ----- peças soltas, guardadas por tamanho e volta ----- */
  const pecas = new Map();
  function* peca(id, s, giro, linha, contorno) {
    const k = [id, s.toFixed(2), giro.toFixed(3), contorno ? linha.toFixed(1) : ''].join('|'); let v = pecas.get(k); if (v) return v;
    v = yield* VOX.spriteG([id], { s, giro, linha, contorno: contorno ? '#24132e' : false }); pecas.set(k, v); if (pecas.size > 220) pecas.delete(pecas.keys().next().value); return v;
  }
  /* ----- pião com 16 quadros de volta: a mesma montagem de MOV.preparar, em fatias ----- */
  const Q = MOV.QUADROS, chaveAtor = (parts, k, lado) => 'ator|' + lado + '|' + parts.join() + '|' + k.toFixed(3);
  function* atorG(parts, k, lado, calmo) {
    const s = .75 * 1.15 * k, linha = max(1.2, s * .7), esp = max(2, k * 1.3), cs = cos(VOX.CAM * PI / 180), nova = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    let z = 0, zAnel = 0; const alt = parts.map(id => { const p = PECAS_VOXEL[id], a = z; if (p.tipo === 'anel') zAnel = z + 3; z += p.camadas.length - (p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); return a; }), y = i => -alt[i] * s * cs;
    const ponta = yield* peca(parts[0], s, VOX.GIRO, linha), topo = yield* peca(parts[3], s, 0, linha);
    const gira = function* (i, f) { const volta = Q / (MOV.SIMETRIA[parts[i]] || 1); return yield* peca(parts[i], s, VOX.GIRO + f % volta / Q * 2 * PI, linha); };
    const vira = function* (f) { return [ponta, yield* gira(1, f), yield* gira(2, f), topo]; }, um = yield* vira(0);
    const x0 = min(...um.map(p => -p.cx)) - 6 * s, x1 = max(...um.map(p => p.canvas.width - p.cx)) + 6 * s, y0 = min(...um.map((p, i) => y(i) - p.cy)) - 5 * s, y1 = max(...um.map((p, i) => y(i) - p.cy + p.canvas.height)) + 4 * s;
    const pad = ceil(linha + esp * 2 + 2), W = ceil(x1 - x0) + pad * 2, H = ceil(y1 - y0) + pad * 2, cx = ceil(pad - x0), cy = ceil(pad - y0), anel = zAnel * s * cs, folha = nova(W * Q, H), g = folha.getContext('2d'), rachas = [null];
    const soltas = []; for (let i = 0; i < 4; i++) { soltas.push({ ...(yield* peca(parts[i], s, i === 3 ? 0 : VOX.GIRO, linha, true)), y: y(i) - (i === 3 ? 3 * s : 0) }); yield; }
    for (let f = 0; f < Q; f++) {
      const l = f ? yield* vira(f) : um, q = nova(W, H), a = q.getContext('2d', { willReadFrequently: true }); l.forEach((p, i) => a.drawImage(p.canvas, cx - p.cx, cy + y(i) - p.cy)); yield;
      const c = yield* VOX.contornaG(q, linha, '#24132e'); yield; const pronto = yield* VOX.contornaG(c, esp, EFEITOS.COR[lado], lado === 'rival'); yield; g.drawImage(pronto, f * W, 0); yield;
      if (!f) for (let r = 1; r < 4; r++) { rachas[r] = MOV.trinca(cx, cy - anel, s, r, pronto); yield; }
    }
    return new MOV.Ator({ folha, rachas, W, H, cx, cy, anel, s, k, soltas, feitos: Q }, lado, calmo);
  }
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ator(parts, k, lado, p = 3) { return faz(chaveAtor(parts, k, lado), p, () => atorG(parts, k, lado, calmo())).then(a => { a.calmo = calmo(); limita('ator|', 6); return a; }); }

  /* ----- cenários ----- */
  const arena = (W, H, G, dpr, p = 2) => faz(['arena', W, H, G.Rpx.toFixed(1), G.cy.toFixed(1), dpr].join('|'), p, function* () { const a = yield* CENA.arena(W, H, { dpr, Rpx: G.Rpx, cy: G.cy }); a.inverso = (x, y) => [(x - W / 2) / a.k, (y - G.cy) / (a.k * CENA.SN)]; return a; }, true).then(a => { limita('arena|', 2); return a; });
  const bancada = (W, H, p = 5) => faz('bancada|' + W + '|' + H, p, function* () { return CENA.oficina(W, H, { dpr: 1 }); }, true);
  const toco = (rpx, dpr, p = 4) => faz('toco|' + rpx.toFixed(1) + '|' + dpr, p, function* () {
    const m = CENA.pedestal();
    yield; const s = rpx * dpr / 25, r = yield* VOX.spriteG(m, { s, incl: 34, linha: s * .7, contorno: '#25313c' }); r.s = s; r.desce = 9 * s * cos(34 * PI / 180); limita('toco|', 3); return r;
  });
  function poeToco(g, t, x, y) { const s = t.s; g.fillStyle = 'rgba(46,30,20,.25)'; g.beginPath(); g.ellipse(x + 3 * s, y + 3 * s, 29 * s, 29 * s * .56, 0, 0, 7); g.fill(); g.drawImage(t.canvas, x - t.cx, y - t.cy + t.desce); }

  /* ----- miniaturas dos cartões ----- */
  function mini(el, ids, p = 6) {
    const dpr = 2, w = (el.clientWidth || 64) * dpr, h = (el.clientHeight || 54) * dpr; el.width = w; el.height = h; const topo = ids.every(i => i.startsWith('topo')), o = { giro: topo ? 0 : VOX.GIRO };
    return faz(['mini', ids.join(), w, h].join('|'), p, function* () { const T = yield* VOX.spriteG(ids, { ...o, s: 4, contorno: false, medir: 1 }), s = 4 * min(w * .94 / (T.w + 4), h * .94 / (T.h + 4)); return yield* VOX.spriteG(ids, { ...o, s }); })
      .then(r => { if (el.width === w) el.getContext('2d').drawImage(r.canvas, (w - r.canvas.width) / 2, (h - r.canvas.height) / 2); });
  }
  window.PREP = { faz, ve, ator, chaveAtor, arena, bancada, toco, poeToco, mini, peca, cancela, med, fila: () => fila.length, para(v) { parado = v; if (!v) chama(); }, parado: () => parado };
})();

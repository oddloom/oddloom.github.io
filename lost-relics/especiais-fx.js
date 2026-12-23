// Renderização apenas. A malha, os alvos e as ondas vêm do motor.
(function (root) {
  'use strict';
  const escala = { lineH: 1, lineV: 1, barrel: 1, beetle: 1, idol: 1, nova: 1 }; // arte v4 (18/12): sprites já centrados e cheios (~94% da casa)
  const ajuste = {}; // a urna A já vem centrada; sem compensação
  let repouso;
  function configurarRepouso(im, idle) {
    if (!im) { repouso = null; return; }
    const { rows, columns, frameSize, fps } = idle;
    if (![columns, frameSize].every(n => Number.isInteger(n) && n > 0) ||
        !Number.isFinite(fps) || fps <= 0 || !Array.isArray(rows) ||
        im.naturalWidth !== columns * frameSize || im.naturalHeight !== rows.length * frameSize)
      throw new Error('Folha de repouso incompatível');
    repouso = { im, rows: rows.slice(), columns, frameSize, fps };
  }
  function desenharRepouso(ctx, key, cx, cy, w, h, seconds) {
    if (!repouso) return false;
    const { im, rows, columns, frameSize: n, fps } = repouso;
    const row = rows.indexOf(key);
    if (row < 0) return false;
    const col = Math.floor(seconds * fps) % columns;
    ctx.drawImage(im, col*n, row*n, n, n, cx-w/2, cy-h/2, w, h);
    return true;
  }
  // Pacote de especiais do Design (hoje FX-Brasa-v2): atlas, imagens e o código de desenho ficam na pasta
  // assets/ui-lr/especiais-fx/<PACOTE>/. Trocar a explosão (ex.: cacos e brasas novos) = trocar a pasta ou o PACOTE.
  // Sem pacote, o jogo usa os efeitos antigos. Só desenho: alvos, ondas e voos vêm do motor.
  const PACOTE = 'brasa-v2';
  let pacote = null;
  function configurarPacote(p) { pacote = p || null; }
  function carregarPacote(nome = PACOTE) {
    const base = 'assets/ui-lr/especiais-fx/' + nome + '/';
    const img = src => new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = erro; im.src = base + src; });
    const script = src => root.LRPacoteEspeciais ? Promise.resolve() : new Promise((ok, erro) => {
      const el = document.createElement('script'); el.charset = 'utf-8'; el.src = base + src; el.onload = ok; el.onerror = erro; document.head.append(el);
    });
    const json = src => fetch(base + src).then(r => { if (!r.ok) throw Error(src); return r.json(); });
    return json('pacote.json').then(async cfg => {
      const [atlas] = await Promise.all([json(cfg.atlas), script(cfg.desenho)]);
      if (!root.LRPacoteEspeciais?.desenharVoo || !root.LRPacoteEspeciais?.desenhar) return false;
      const nomes = Object.keys(cfg.imagens), ims = await Promise.all(nomes.map(k => img(cfg.imagens[k])));
      if (cfg.repouso) configurarRepouso(await img(cfg.repouso.arquivo), cfg.repouso);
      configurarPacote({ ...cfg, atlas, imagens: Object.fromEntries(nomes.map((k, i) => [k, ims[i]])), desenho: root.LRPacoteEspeciais });
      return true;
    }).catch(() => false);
  }
  // Explosão de um especial do pacote (hoje só a urna): uma partícula com as casas atingidas, em casas a partir da origem.
  function explosao(blast) {
    const par = pacote?.explosao?.[blast?.special], row = par && pacote.atlas.rows[par];
    if (!row || !blast.area?.length) return null;
    const passo = pacote.passo_ms ?? 0, fps = pacote.atlas.fps;
    const alvos = blast.area.map(([x, y]) => ({ dx: x - blast.x, dy: y - blast.y, tempoMs: Math.hypot(x - blast.x, y - blast.y) * passo }));
    const fimUrna = par === 'v7_dinamite' && pacote.atlas.urn ? (pacote.atlas.urn.frames - pacote.atlas.urn.charge) / pacote.atlas.urn.fps : 0;
    const fimImpacto = Math.max(...alvos.map(a => a.tempoMs)) / 1000 + (pacote.atlas.frames + 1) / fps;
    return { type: 'explosao', par, x: blast.x, y: blast.y, alvos, life: 0, max: Math.max(fimUrna, fimImpacto, row.duration / fps) };
  }
  function desenharExplosao(ctx, p, x, y, size) {
    if (!pacote) return;
    pacote.desenho.desenhar(ctx, pacote.atlas, pacote.imagens, { par: p.par, ms: p.life * 1000 * (p.vel || 1), casa: size, origem: { x, y },
      alvos: p.alvos.map(a => ({ x: x + a.dx * size, y: y + a.dy * size, tempoMs: a.tempoMs })) });
  }
  // Voo do Escaravelho com a assinatura do pacote (sozinho, levando flecha ou levando urna). false = usar o voo antigo.
  const temVoo = carry => !!pacote?.atlas?.voo?.estilos?.[pacote.voo?.[carry || ''] ?? pacote.voo?.['']];
  function voo(ctx, carry, de, para, q, size) {
    const par = pacote?.voo?.[carry || ''] ?? pacote?.voo?.[''];
    if (!par || !pacote.atlas.voo?.estilos?.[par]) return false;
    pacote.desenho.desenharVoo(ctx, pacote.atlas, pacote.imagens, { par, de, para, q, casa: size, lado: para.x >= de.x ? 1 : -1 });
    return true;
  }
  const tempo = { casa: .030, pausa: .060, tremor: .150, impacto: 8 / 30, pulso: 10 / 30, raio: 5 / 30, rastro: .54 / 30 };
  const arte = {};
  function preload() {
    if (arte.dart) return;
    if (typeof fetch === 'function' && typeof document !== 'undefined') carregarPacote();
    for (const key of ['dart','nova','estrela','flare2','halo18','halo19','halo20','runering',
      ...Array.from({length:8}, (_,i) => 'impacto' + i)]) {
      const im = arte[key] = new Image();
      im.decoding = 'async';
      im.src = 'assets/ui-lr/especiais-fx/' + key + '.png';
    }
  }
  const sprite = key => arte[key]?.naturalWidth ? arte[key] : null;
  function stamp(ctx, key, x, y, w, alpha, rot = 0) {
    const im = sprite(key);
    if (!im || alpha <= 0) return;
    const h = w * im.height / im.width;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rot);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(im,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function idle(ctx, kind, x, y, size, now) {
    const pulse = .5 + .5 * Math.sin(now * 3);
    const line = kind === 'lineH' || kind === 'lineV';
    stamp(ctx, kind === 'beetle' ? 'halo19' : 'halo18',x,y,size*(1.33+.14*pulse),.45+.35*pulse);
    if (line) for (const sign of [-1,1]) {
      const d = sign * size * (.39+.05*pulse);
      stamp(ctx,'flare2',x+(kind === 'lineH' ? d : 0),y+(kind === 'lineV' ? d : 0),size*.36,.6+.4*pulse);
    }
  }

  // Agrupa os extremos por sentido sem gerar coordenadas de impacto.
  function rays(blast, width, height) {
    const ends = new Map();
    for (const [x,y] of blast.area) {
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      const dx = x - blast.x, dy = y - blast.y;
      if ((!dx && !dy) || (dx && dy)) continue;
      const angle = Math.atan2(dy,dx);
      ends.set(angle,Math.max(ends.get(angle)||0,Math.abs(dx || dy)));
    }
    return [...ends].map(([angle,length]) => ({angle,length}));
  }
  function impactTimes(ev, wave, origin) {
    const times = new Map();
    for (const b of ev.blasts) {
      if (!b.area) continue;
      for (const [x,y] of b.area) {
        const key = x+','+y;
        const delay = b.wave*wave + Math.max(Math.abs(x-b.x),Math.abs(y-b.y))*tempo.casa;
        times.set(key,Math.min(times.get(key) ?? Infinity,delay));
      }
    }
    if (origin) for (const r of ev.removed) {
      if (r.wave === 0 && r.src === 'blast') times.set(r.x+','+r.y,
        Math.max(Math.abs(r.x-origin[0]),Math.abs(r.y-origin[1])) * tempo.casa);
    }
    return times;
  }
  // ---------- v2 PARTE C: quando cada casa é atingida ----------
  // O motor já resolveu a jogada; aqui só se decide a hora de mostrar cada acerto (segundos a partir do começo do evento).
  const ritmo = {
    onda: .03, voa: .18, nasce: .25,             // combinação: estouro em onda / joias voando até o especial / nascimento
    feixe: .25, rastro: .30,                     // raio: a ponta cruza a fileira / o rastro some
    pavio: .15, explosao: .35, raio3x3: .03,     // dinamite: pavio + explosão = 0,5 s
    asas: .15, voo: .45, entreVoos: .05,         // besouro
    carga: .30, entreRaios: .05, tiro: .05,      // sol
    area5: .053, solSol: .06,
  };
  function cronograma(ev, opt = {}) {
    const { start = null, onda = .085, W = 8, H = 8 } = opt;
    const K = (x, y) => x + ',' + y;
    const chega = new Map(), estouro = new Map(), blasts = new Map(), criado = new Map(), leva = new Map(), virou = new Map();
    const acerta = (x, y, t) => { const k = K(x, y), a = chega.get(k); if (a == null || t < a) chega.set(k, t); };
    const combo = start && start.combo, at = start && start.at;
    const duplo = !!combo && combo.includes('+') && combo !== 'idol+gem';
    // 1) combinações: cada grupo de casas vizinhas da mesma cor estoura em onda a partir da casa trocada
    const casas = new Map(ev.removed.filter(r => r.src === 'match' && r.wave === 0).map(r => [K(r.x, r.y), r]));
    const criados = new Map((ev.created || []).map(c => [K(c.x, c.y), c]));
    const vistos = new Set();
    for (const [k0, r0] of casas) {
      if (vistos.has(k0)) continue;
      vistos.add(k0);
      const grupo = [r0];
      for (let i = 0; i < grupo.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = K(grupo[i].x + dx, grupo[i].y + dy), q = casas.get(k);
        if (q && !vistos.has(k) && q.piece.color === r0.piece.color) { vistos.add(k); grupo.push(q); }
      }
      const c = grupo.map(r => criados.get(K(r.x, r.y))).find(Boolean);
      const o = grupo.find(r => (start?.prefer || []).some(([x, y]) => x === r.x && y === r.y)) || c || grupo[0];
      const ordem = grupo.slice().sort((a, b) => (Math.abs(a.x - o.x) + Math.abs(a.y - o.y)) - (Math.abs(b.x - o.x) + Math.abs(b.y - o.y)));
      ordem.forEach((r, i) => { estouro.set(K(r.x, r.y), i * ritmo.onda); if (c) leva.set(r, c); });
      if (c) criado.set(c, ritmo.voa);
    }
    for (const c of ev.created || []) if (!criado.has(c)) criado.set(c, ritmo.voa);
    // 2) troca de dois especiais (e sol + joia): o efeito sai da casa da troca
    const alcance = Math.max(1, at ? Math.max(at[0], W - 1 - at[0], at[1], H - 1 - at[1]) : 1);
    let fogo = 0; const alvosSol = [];
    if (start && start.hits && at) {
      const dist = ([x, y]) => Math.hypot(x - at[0], y - at[1]);
      if (combo && combo.startsWith('idol') && combo !== 'idol+idol') {
        const alvos = (start.converted || start.hits.map(h => [h.x, h.y])).filter(([x, y]) => x !== at[0] || y !== at[1]).sort((a, b) => dist(a) - dist(b));
        fogo = ritmo.carga + ritmo.entreRaios * alvos.length + .1;
        alvos.forEach(([x, y], i) => {
          const t = ritmo.carga + ritmo.entreRaios * i + ritmo.tiro;
          alvosSol.push({ x, y, t });
          if (duplo) virou.set(K(x, y), t);
          acerta(x, y, duplo ? fogo + ritmo.entreRaios * i : t);
        });
        acerta(at[0], at[1], duplo ? fogo : ritmo.carga);
      } else for (const h of start.hits) {
        const dx = Math.abs(h.x - at[0]), dy = Math.abs(h.y - at[1]);
        acerta(h.x, h.y,
          combo === 'idol+idol' ? .1 + Math.hypot(h.x - (W - 1) / 2, h.y - (H - 1) / 2) * ritmo.solSol
            : combo === 'line+line' || combo === 'line+barrel' ? Math.max(dx, dy) / alcance * ritmo.feixe
              : combo === 'barrel+barrel' ? Math.hypot(dx, dy) * ritmo.area5
                : combo === 'nova+x' ? Math.max(dx, dy) * ritmo.raio3x3 : 0);
      }
    }
    // 3) especiais disparados, na ordem das ondas do motor (um acende o outro)
    const pouso = new Map();
    for (const b of ev.blasts.slice().sort((p, q) => p.wave - q.wave)) {
      const k = K(b.x, b.y);
      const inicio = b.carried ? pouso.get(k) ?? b.wave * onda : estouro.get(k) ?? chega.get(k) ?? (b.wave ? b.wave * onda : 0);
      const info = { inicio, alvos: [], voos: [], lmax: 1, pavio: 0 };
      blasts.set(b, info);
      const area = (b.area || []).filter(([x, y]) => x >= 0 && y >= 0 && x < W && y < H);
      const cheb = ([x, y]) => Math.max(Math.abs(x - b.x), Math.abs(y - b.y));
      let hora;
      if (b.special === 'lineH' || b.special === 'lineV') {
        info.lmax = Math.max(1, ...area.map(cheb));
        hora = c => cheb(c) / info.lmax * ritmo.feixe;
      } else if (b.special === 'barrel') {
        info.pavio = b.carried || b.second ? 0 : ritmo.pavio;
        hora = ([x, y]) => info.pavio + Math.hypot(x - b.x, y - b.y) * ritmo.raio3x3;
      } else if (b.special === 'idol') {
        const ordem = area.filter(([x, y]) => x !== b.x || y !== b.y).sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.y) - Math.hypot(q[0] - b.x, q[1] - b.y));
        const pos = new Map(ordem.map((c, i) => [c, i]));
        hora = c => pos.has(c) ? ritmo.carga + ritmo.tiro + pos.get(c) * ritmo.entreRaios : 0;
      } else hora = c => cheb(c) * ritmo.raio3x3;
      for (const c of area) {
        const t = inicio + hora(c);
        info.alvos.push({ x: c[0], y: c[1], t });
        if (c[0] !== b.x || c[1] !== b.y) acerta(c[0], c[1], t);
      }
      (b.fly || []).forEach((f, i) => {
        const ini = inicio + ritmo.asas + i * ritmo.entreVoos, fim = ini + ritmo.voo;
        info.voos.push({ x: f.x, y: f.y, carry: f.carry, ini, fim });
        pouso.set(K(f.x, f.y), fim); acerta(f.x, f.y, fim);
      });
    }
    // 4) hora de cada coisa que o evento quebrou
    const proprio = new Map([...blasts].map(([b, i]) => [K(b.x, b.y), i.inicio + (b.special === 'barrel' ? i.pavio : 0)]));
    const lados = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const vizinha = (x, y) => Math.min(...lados.map(([dx, dy]) => estouro.get(K(x + dx, y + dy)) ?? Infinity)) + ritmo.onda;
    const naCasa = (x, y) => Math.min(chega.get(K(x, y)) ?? Infinity, estouro.get(K(x, y)) ?? Infinity);
    const hora = new Map();
    const marca = (r, t) => { const v = Number.isFinite(t) ? t : (r.wave || 0) * onda; hora.set(r, v); return v; };
    let fim = 0;
    const veu = new Map(); // esferas do mesmo véu quebram uma depois da outra, e a moldura some com a última
    for (const r of ev.removed) {
      const k = K(r.x, r.y);
      fim = Math.max(fim, marca(r, proprio.get(k) ?? (r.src === 'match' ? estouro.get(k) : r.src === 'adj' ? Math.min(naCasa(r.x, r.y), vizinha(r.x, r.y)) : chega.get(k))));
    }
    for (const r of ev.rocks) {
      let t;
      if (r.p && r.p.rk === 'V') { // qualquer lado do bloco 2x2
        t = Infinity;
        for (let y = r.p.ay - 1; y <= r.p.ay + 2; y++) for (let x = r.p.ax - 1; x <= r.p.ax + 2; x++) {
          const dentro = x >= r.p.ax && x <= r.p.ax + 1 && y >= r.p.ay && y <= r.p.ay + 1;
          const canto = (x < r.p.ax || x > r.p.ax + 1) && (y < r.p.ay || y > r.p.ay + 1);
          if (!canto) t = Math.min(t, dentro ? chega.get(K(x, y)) ?? Infinity : naCasa(x, y) + ritmo.onda);
        }
        if (!Number.isFinite(t)) t = r.wave * onda;
        const kv = K(r.p.ax, r.p.ay), antes = veu.get(kv);
        if (r.dead && antes?.dead) t = antes.t; // as 4 casas do mesmo véu somem juntas
        else if (antes) t = Math.max(t, antes.t + .1);
        veu.set(kv, { t, dead: r.dead });
      } else if (r.p && r.p.dir) { // pilar: qualquer casa dele
        t = Infinity;
        for (let i = 0; i < 4; i++) { const x = r.p.ax + i * r.p.dir; t = Math.min(t, chega.get(K(x, r.y)) ?? Infinity, vizinha(x, r.y)); }
      } else t = Math.min(chega.get(K(r.x, r.y)) ?? Infinity, vizinha(r.x, r.y));
      fim = Math.max(fim, marca(r, t));
    }
    for (const s of ev.sand || []) fim = Math.max(fim, marca(s, naCasa(s.x, s.y)));
    for (const s of ev.vines || []) fim = Math.max(fim, marca(s, naCasa(s.x, s.y)));
    for (const i of blasts.values()) fim = Math.max(fim, i.inicio + i.pavio, ...i.voos.map(v => v.fim), 0);
    return { hora, blasts, criado, leva, virou, alvosSol, fogo, fim, alcance };
  }

  // ---------- v2 PARTE C: desenhos novos (feixe, sol, anel, fumaça) ----------
  // Faixas pintadas uma vez; no jogo cada feixe é só uma cópia de imagem por sentido (leve no Android).
  const faixas = {};
  const CORES = { jade: ['20,120,110', '255,205,110', '255,252,235'], ouro: ['214,140,40', '255,214,120', '255,253,240'], verde: ['20,110,70', '90,220,150', '240,255,244'] };
  function faixa(cor, rastro) {
    const k = cor + (rastro ? 'r' : 'c');
    if (faixas[k]) return faixas[k];
    const [borda, meio, miolo] = CORES[cor], c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
    for (const [o, v, a] of [[0, borda, 0], [.17, borda, .8], [.34, meio, .95], [.45, miolo, 1], [.55, miolo, 1], [.66, meio, .95], [.83, borda, .8], [1, borda, 0]]) g.addColorStop(o, 'rgba(' + v + ',' + a + ')');
    x.fillStyle = g; x.fillRect(0, 0, 256, 64);
    if (rastro) { // transparente no fim do rastro, cheio na ponta
      const h = x.createLinearGradient(0, 0, 256, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.5, 'rgba(0,0,0,.45)'); h.addColorStop(1, 'rgba(0,0,0,1)');
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = h; x.fillRect(0, 0, 256, 64);
    }
    return (faixas[k] = c);
  }
  function fumacaSprite() {
    if (faixas.fumaca) return faixas.fumaca;
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d');
    for (const [px, py, r, a] of [[48, 48, 44, .5], [34, 40, 26, .45], [62, 38, 24, .45], [56, 62, 26, .4], [36, 62, 22, .4]]) {
      const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(146,130,112,' + a + ')'); g.addColorStop(1, 'rgba(96,84,72,0)');
      x.fillStyle = g; x.fillRect(0, 0, 96, 96);
    }
    return (faixas.fumaca = c);
  }
  // p.rays: [{angle, length (casas), lado (deslocamento em casas)}]; p.vel casas/s; dura feixe + rastro
  function desenharFeixe(ctx, p, x, y, size) {
    const im = faixa(p.cor || 'jade', true), rabo = ritmo.rastro * p.vel, h = size * (p.grosso || .92);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const { angle, length, lado = 0 } of p.rays) {
      const ponta = p.life * p.vel, ate = Math.min(ponta, length + .5), de = Math.max(0, ponta - rabo);
      if (de >= ate) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      const u0 = (de - ponta + rabo) / rabo * 256, u1 = (ate - ponta + rabo) / rabo * 256;
      // pinta a cor por cima (na casa clara, só somar luz viraria branco) e depois soma um pouco de brilho
      const pinta = () => ctx.drawImage(im, u0, 0, Math.max(1, u1 - u0), 64, de * size, lado * size - h / 2, (ate - de) * size, h);
      ctx.globalCompositeOperation = 'source-over'; pinta();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .3; pinta(); ctx.restore();
      ctx.restore();
      if (ponta < length + .8) {
        const a = 1 - Math.max(0, ponta - length) / .8;
        const cx = x + (Math.cos(angle) * ate - Math.sin(angle) * lado) * size, cy = y + (Math.sin(angle) * ate + Math.cos(angle) * lado) * size;
        stamp(ctx, 'halo18', cx, cy, size * 1.5, .7 * a); stamp(ctx, 'estrela', cx, cy, size * 1.15, a, p.life * 9);
      }
    }
    const q = p.life / .22; if (q < 1) stamp(ctx, 'estrela', x, y, size * (1 + q), 1 - q, q);
    ctx.restore();
  }
  // raio do sol até uma joia: cresce em 0,05 s, segura e some. dx/dy em casas
  function desenharRaioSol(ctx, p, x, y, size) {
    const L = Math.hypot(p.dx, p.dy) * size, sai = Math.min(1, p.life / ritmo.tiro), some = Math.max(0, (p.life - ritmo.tiro) / (p.max - ritmo.tiro));
    const im = faixa('ouro', false), h = size * .5 * (1 - some * .7);
    ctx.save(); ctx.globalAlpha *= 1 - some;
    ctx.translate(x, y); ctx.rotate(Math.atan2(p.dy, p.dx));
    ctx.drawImage(im, 0, 0, 256, 64, 0, -h / 2, L * sai, h);
    ctx.restore();
    if (sai === 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; stamp(ctx, 'halo18', x + p.dx * size, y + p.dy * size, size * (1 + .5 * some), 1 - some); stamp(ctx, 'estrela', x + p.dx * size, y + p.dy * size, size * (.7 + .5 * some), 1 - some, some * 2); ctx.restore(); }
  }
  // sol carregando: raios girando que crescem, o disco pulsa e encolhe no fim. p.im = arte do sol; p.carga = fim da carga
  function desenharSol(ctx, p, x, y, size) {
    const t = p.life, c = Math.min(1, t / ritmo.carga), sai = Math.min(1, (p.max - t) / .2), e = (1 - (1 - c) * (1 - c)) * sai, k = p.escala || 1;
    const im = faixa('ouro', true);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    stamp(ctx, 'halo18', x, y, size * k * (1.3 + 1.7 * e), .8 * e);
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3.4 + t * t * 3);
    for (let i = 0; i < 10; i++) {
      ctx.rotate(Math.PI / 5);
      const L = size * k * (i % 2 ? 1.25 : .9) * e, h = size * k * .22;
      ctx.globalAlpha = .85 * e;
      if (L > 1) { ctx.save(); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, 256, 64, -size * k * .2 - L, -h / 2, L, h); ctx.restore(); } // cheio no disco, some na ponta
    }
    ctx.restore();
    ctx.restore();
    if (p.im) {
      const w = size * k * (1 + .22 * e + .04 * Math.sin(t * 40) * c) * Math.min(1, sai * 1.2);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + 5 * c)); ctx.drawImage(p.im, -w / 2, -w / 2, w, w); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; stamp(ctx, 'estrela', x, y, size * k * 1.1 * e, .75 * e, -t * 2); ctx.restore();
  }
  // anel de choque/luz: p.r em casas
  function desenharAnel(ctx, p, x, y, size) {
    const q = p.life / p.max, e = 1 - Math.pow(1 - q, 3), r = p.r * size * e;
    ctx.save(); ctx.globalCompositeOperation = p.cheio ? 'source-over' : 'lighter'; // cheio: a cor não lava para branco sobre o piso claro
    for (const [w, a] of [[.3, .28], [.12, .8]]) {
      ctx.globalAlpha = a * (1 - q); ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, size * w * (1 - q * .6));
      ctx.beginPath(); ctx.arc(x, y, Math.max(.1, r), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  function desenharFumaca(ctx, p, x, y, size) {
    const q = p.life / p.max, w = size * p.w * (.55 + .75 * (1 - (1 - q) * (1 - q)));
    ctx.save(); ctx.globalAlpha = .62 * Math.min(1, q / .15) * (1 - q); ctx.translate(x + p.dx * size * q, y + (p.dy * q - .35 * q) * size); ctx.rotate(p.rot + q);
    ctx.drawImage(fumacaSprite(), -w / 2, -w / 2, w, w); ctx.restore();
  }
  // pavio aceso: brilho que treme na ponta do pavio enquanto a dinamite se prepara
  function desenharPavio(ctx, p, x, y, size) {
    const q = p.life / p.max; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    stamp(ctx, 'halo18', x, y, size * (1 + 1.1 * q), .35 + .5 * q);
    stamp(ctx, 'estrela', x + size * (.2 - .12 * q), y - size * (.42 - .3 * q), size * (.45 + .35 * Math.abs(Math.sin(p.life * 55))), 1, p.life * 12);
    ctx.restore();
  }
  const novos = { feixe: desenharFeixe, raiosol: desenharRaioSol, sol: desenharSol, anel: desenharAnel, fumaca: desenharFumaca, pavio: desenharPavio };
  function trail(ctx, p, position, size) {
    for (let i = 6; i >= 1; i--) {
      const age = p.life - i * tempo.rastro;
      if (age < 0) continue;
      const [x,y] = position(p, age / p.max);
      stamp(ctx,'halo18',x,y,size*(66-i*9)/72,.7);
    }
  }
  function draw(ctx, p, x, y, size) {
    const q = p.life/p.max;
    if (novos[p.type]) {
      novos[p.type](ctx, p, x, y, size);
    } else if (p.type === 'explosao') {
      desenharExplosao(ctx, p, x, y, size * (p.escala || 1));
    } else if (p.type === 'impacto') {
      stamp(ctx,'impacto'+Math.min(7,Math.floor(q*8)),x,y,size*1.14,1);
    } else if (p.type === 'pulso') {
      const w = p.width*size*Math.sqrt(q);
      if (p.key !== 'halo20') stamp(ctx,'halo20',x,y,w,.48*(1-q));
      stamp(ctx,p.key,x,y,w,1-q*q);
      stamp(ctx,'estrela',x,y,size*(.6+q),1-q,q);
    } else {
      const d = p.life/tempo.casa;
      for (const {angle,length} of p.rays) {
        if (d > length+.55) continue;
        const end = Math.min(d,length+.24);
        const w = Math.min(end,1.55)*size;
        const mid = end*size - w*.5;
        stamp(ctx,'dart',x+Math.cos(angle)*mid,y+Math.sin(angle)*mid,w,1,angle);
        stamp(ctx,'flare2',x+Math.cos(angle)*end*size,y+Math.sin(angle)*end*size,size*.43,.86);
      }
    }
  }
  const fx = { preload, sprite, idle, escala, ajuste, configurarRepouso, desenharRepouso, configurarPacote, carregarPacote, explosao, voo, temVoo, tempo, rays, impactTimes, draw, trail, ritmo, cronograma, novos };
  if (typeof module !== 'undefined') module.exports = fx;
  else root.LREspeciais = fx;
})(globalThis);

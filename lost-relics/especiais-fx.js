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
    pacote.desenho.desenhar(ctx, pacote.atlas, pacote.imagens, { par: p.par, ms: p.life * 1000, casa: size, origem: { x, y },
      alvos: p.alvos.map(a => ({ x: x + a.dx * size, y: y + a.dy * size, tempoMs: a.tempoMs })) });
  }
  // Voo do Escaravelho com a assinatura do pacote (sozinho, levando flecha ou levando urna). false = usar o voo antigo.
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
    if (p.type === 'explosao') {
      desenharExplosao(ctx, p, x, y, size);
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
  const fx = { preload, sprite, idle, escala, ajuste, configurarRepouso, desenharRepouso, configurarPacote, carregarPacote, explosao, voo, tempo, rays, impactTimes, draw, trail };
  if (typeof module !== 'undefined') module.exports = fx;
  else root.LREspeciais = fx;
})(globalThis);

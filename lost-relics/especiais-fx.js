// Renderização apenas. A malha, os alvos e as ondas vêm do motor.
(function (root) {
  'use strict';
  const escala = { lineH: 1, lineV: 1, barrel: 1, beetle: 1, idol: 1, nova: 1 };
  // Imagem já aberta (descomprimida fora da linha principal). Com <img>, o navegador só abria a folha grande no
  // primeiro desenho e a 1ª explosão da fase travava. Se falhar, volta para a <img> de sempre.
  const abrirImagem = src => new Promise((ok, erro) => {
    const comum = () => { const im = new Image(); im.onload = () => ok(im); im.onerror = erro; im.src = src; };
    if (typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return comum();
    fetch(src).then(r => { if (!r.ok) throw Error(src); return r.blob(); }).then(b => createImageBitmap(b))
      .then(b => { b.naturalWidth = b.width; b.naturalHeight = b.height; ok(b); }).catch(comum);
  });
  const arte = {};
  let pedido = null; // promessa das peças paradas; os quadros dos efeitos chegam depois, sem segurar a fase
  function preload() {
    if (pedido || typeof Image === 'undefined') return pedido;
    for (const key of ['nova', 'estrela', 'halo18']) abrirImagem('assets/ui-lr/especiais-fx/' + key + '.png').then(b => { arte[key] = b; }, () => {});
    pedido = Promise.all([
      ...Object.keys(PECAS).map(k => abrirImagem(PECAS[k]).then(b => { pecas[k] = b; }, () => {})),
      ...Object.values(COR).map(c => abrirImagem(PASTA + 'joia_marcada_' + c + '.webp').then(b => { marcadas[c] = b; }, () => {})),
    ]);
    pedido.then(baixar);
    return pedido;
  }
  const sprite = key => arte[key]?.naturalWidth ? arte[key] : null;
  function stamp(ctx, key, x, y, w, alpha, rot = 0) {
    const im = sprite(key);
    if (!im || alpha <= 0) return;
    const h = w * im.height / im.width;
    if (!rot) { // sem giro não precisa guardar e devolver o estado
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * alpha;
      ctx.drawImage(im,x-w/2,y-h/2,w,h);
      ctx.globalAlpha = a;
      return;
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rot);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(im,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function idle(ctx, kind, x, y, size, now) {
    if (kind === 'idol') return;
    const pulse = .5 + .5 * Math.sin(now * 3);
    stamp(ctx, 'halo18', x, y, size*(1.33+.14*pulse), .45+.35*pulse);
  }

  // ---------- especiais v4: foguete, bomba, escaravelho e estouro das joias ----------
  // Tempos do especiais.json do pacote (segundos). Tudo foi pintado para uma casa de 78 px e escala por casa/78.
  const V4 = {
    casa: 78, fps: 60,
    foguete: { sai: .22, anda: .27, vel: 20, cauda: 45 },                   // foguetinhos aparecem / partem / casas por segundo
    bomba: { estouro: .32, estouroArte: .55, repoe: .77, tremor: [8, .34] },
    escaravelho: { cruz: .18, sai: .2, voo: .6, alvo: .1, tremorSai: [.13, 2.5, .12], tremorPousa: [.1, 3, .16] },
    bola: { inicio: .3, dupla: .3, primeiroRaio: .15, intervaloMax: .13, janelaRaios: 1.6, raioDur: .417, marcaApos: .04, puloDur: .1, estouro: 1.95, repoe: .45, comprimentoBase: 312, tremor: [4, .22] },
  };
  // instante em que o foguetinho passa pelo centro da casa que está a d casas da partida
  const passa = d => V4.foguete.anda + Math.max(0, d - .15) / V4.foguete.vel;
  const PASTA = 'assets/especiais-v4/';
  // peça parada = recorte do quadro 0 do próprio efeito: a troca para a animação não dá salto
  const PECAS = { lineH: 'assets/especiais-v4/foguete.webp', lineV: 'assets/especiais-v4/foguete-v.webp', barrel: 'assets/especiais-v4/bomba.webp', beetle: 'assets/especiais-v4/escaravelho.webp', idol: 'assets/especiais-v4/bola_luz.webp' };
  const pecas = {}, marcadas = {};
  const peca = kind => pecas[kind] || null;
  // Encaixe da peça parada na casa: [lado do quadro em casas, ajuste x, ajuste y (fração do quadro)].
  // Cada arte tem uma sobra diferente; aqui o desenho fica centrado e enche a casa sem invadir a vizinha (93 a 99%).
  const CAIXA = { lineH: [1.2, 0, 0], lineV: [1.2, 0, 0], barrel: [100 / 78, 0, 0], beetle: [1.02, .03, -.1], idol: [.96, 0, 0] };
  // (x, y) = centro da casa
  function poe(ctx, kind, im, x, y, casaW, casaH = casaW) {
    const [k, ax, ay] = CAIXA[kind] || [1, 0, 0], w = casaW * k, h = casaH * k;
    ctx.drawImage(im, x - w / 2 + w * ax, y - h / 2 + h * ay, w, h);
  }
  const iconeDe = kind => PECAS[kind === 'line' ? 'lineH' : kind] || null;
  // Os quadros ficam comprimidos na memória e só são abertos (~4 bytes por ponto) quando a peça está no tabuleiro.
  const GRUPO = nome => nome.startsWith('estouro_joia') ? 'estouro' : nome.startsWith('fog') ? 'foguete' : nome.startsWith('escaravelho') ? 'escaravelho' : (nome.startsWith('bola_luz') || nome.startsWith('raio') || nome === 'bolha_centro' || nome.startsWith('estouro_alvo_')) ? 'bola' : 'bomba';
  const ORDEM = ['estouro', 'foguete', 'escaravelho', 'bomba', 'bola'], GUARDA = 20; // segundos sem uso até liberar
  const grupos = {};
  let indice = null;
  const agora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  const medida = { baixado: 0, aberto: 0, pico: 0, aberturas: 0, abrirMs: {} };
  function baixar() {
    if (typeof fetch !== 'function' || typeof createImageBitmap !== 'function') return Promise.resolve(false);
    return fetch(PASTA + 'indice.json').then(r => { if (!r.ok) throw Error('indice'); return r.json(); }).then(async j => {
      for (const g of ORDEM) grupos[g] = { arquivos: [], blobs: {}, abertas: {}, estado: 'baixando', querer: g === 'estouro' || g === 'foguete', uso: agora(), novas: [] };
      for (const nome in j.folhas) { const g = grupos[GRUPO(nome)]; for (const a of j.folhas[nome].arquivos) if (!g.arquivos.includes(a)) g.arquivos.push(a); }
      indice = j.folhas;
      for (const nome of ORDEM) await baixarGrupo(nome);
      return true;
    }).catch(() => false);
  }
  async function baixarGrupo(nome) {
    const g = grupos[nome];
    for (let vez = 0; vez < 3; vez++) try {
      await Promise.all(g.arquivos.map(async a => {
        if (g.blobs[a]) return;
        const r = await fetch(PASTA + a); if (!r.ok) throw Error(a);
        const b = await r.blob(); g.blobs[a] = b; medida.baixado += b.size;
      }));
      g.estado = 'fechado';
      if (g.querer) abrir(nome);
      return;
    } catch (e) { await new Promise(ok => setTimeout(ok, 1500 * (vez + 1))); }
    g.estado = 'falhou'; // sem os quadros o jogo segue com o aviso simples (anel e fumaça)
  }
  function abrir(nome) {
    const g = grupos[nome]; if (!g) return;
    g.querer = true; g.uso = agora();
    if (g.estado !== 'fechado') return;
    g.estado = 'abrindo'; medida.aberturas++;
    const t0 = agora();
    Promise.all(g.arquivos.map(a => createImageBitmap(g.blobs[a]))).then(ims => {
      ims.forEach((im, i) => { g.abertas[g.arquivos[i]] = im; g.novas.push(im); medida.aberto += im.width * im.height * 4; });
      medida.pico = Math.max(medida.pico, medida.aberto); medida.abrirMs[nome] = Math.round((agora() - t0) * 1000);
      g.estado = 'pronto';
    }, () => { g.estado = 'falhou'; });
  }
  function fechar(nome) {
    const g = grupos[nome]; if (g?.estado !== 'pronto') return;
    for (const a in g.abertas) { medida.aberto -= g.abertas[a].width * g.abertas[a].height * 4; g.abertas[a].close?.(); }
    g.abertas = {}; g.novas = []; g.estado = 'fechado'; g.querer = false;
  }
  // o jogo avisa quais especiais estão no tabuleiro (ou a caminho); o estouro das joias fica sempre aberto
  function precisa(kinds) {
    if (!indice) return;
    const t = agora(), quer = new Set(['estouro']);
    for (const k of kinds) quer.add(k === 'barrel' ? 'bomba' : k === 'beetle' ? 'escaravelho' : k === 'idol' ? 'bola' : k === 'lineH' || k === 'lineV' ? 'foguete' : 'estouro');
    for (const g of quer) if (grupos[g]) { grupos[g].uso = t; if (grupos[g].estado === 'fechado' || !grupos[g].querer) abrir(g); }
    for (const g of ORDEM) if (!quer.has(g) && t - grupos[g].uso > GUARDA) fechar(g);
  }
  const pronto = nome => grupos[GRUPO(nome)]?.estado === 'pronto';
  // manda uma folha recém-aberta por quadro para a placa de vídeo, para o primeiro efeito não engasgar
  function aquecer(ctx) {
    for (const g of ORDEM) { const im = grupos[g]?.novas.shift(); if (im) { const a = ctx.globalAlpha; ctx.globalAlpha = .004; ctx.drawImage(im, 0, 0, 1, 1, 0, 0, 1, 1); ctx.globalAlpha = a; return; } }
  }
  const COR = { ruby: 'vermelho', emerald: 'verde', sapphire: 'azul', topaz: 'amarelo', amethyst: 'roxo', diamond: 'branco' };
  const corDe = key => COR[key] || 'vermelho';
  const estouroDe = key => COR[key] ? 'estouro_joia_' + COR[key] : null;
  const estouroAlvoDe = key => 'estouro_alvo_' + corDe(key);
  const duracao = nome => { const d = indice?.[nome]?.dur || .4; return nome === 'bomba' ? Math.max(.1, d - (V4.bomba.estouroArte - V4.bomba.estouro)) : d; };
  // k = quadro; (x, y) = ponto do tabuleiro onde fica a âncora
  function quadro(ctx, nome, k, x, y, casa, o = {}) {
    const f = indice?.[nome], q = f?.quadros[k], g = q && grupos[GRUPO(nome)], im = g?.abertas[f.arquivos[q[0]]];
    if (!im) return false;
    g.uso = agora();
    const base = casa / V4.casa, sx = base * (o.escalaX ?? o.escala ?? 1), sy = base * (o.escalaY ?? o.escala ?? 1);
    ctx.save(); ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.flip) ctx.scale(-1, 1);
    if (o.alfa != null) ctx.globalAlpha *= o.alfa;
    ctx.drawImage(im, q[1], q[2], q[3], q[4], (q[5] - f.ax) * sx, (q[6] - f.ay) * sy, q[3] * sx, q[4] * sy);
    ctx.restore();
    return true;
  }
  // O quadro sai do tempo decorrido: com o jogo lento pula quadros, mas a duração não muda.
  function desenharSeq(ctx, p, x, y, size) {
    const f = indice?.[p.nome] || { quadros: { length: 1e3 } };
    let t = p.life;
    if (p.nome === 'bomba') { const B = V4.bomba; t = t < B.estouro ? t * (B.estouroArte / B.estouro) : B.estouroArte + (t - B.estouro); }
    const k = Math.floor(t * V4.fps + 1e-6);
    if (k >= f.quadros.length || quadro(ctx, p.nome, k, x, y, size, p)) return;
    const im = p.life < p.espera && peca(p.parada); // quadros ainda chegando: segura a peça parada até a hora do efeito
    if (im) poe(ctx, p.parada, im, x, y, size);
  }
  // pedaço do rastro fora da moldura com transparência em degradê (uma casa de largura, telinha única reaproveitada)
  let telinha;
  function pontaFora(im, sx, sy, sw, sh, parte) {
    const c = telinha || (telinha = Object.assign(document.createElement('canvas'), { width: V4.casa * 2, height: 128 })), g = c.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.drawImage(im, sx, sy, sw, sh, 0, 0, parte * c.width, sh);
    if (!c.degrade) { c.degrade = g.createLinearGradient(0, 0, c.width, 0); for (let i = 0; i <= 8; i++) c.degrade.addColorStop(i / 8, `rgba(0,0,0,${(1 - i / 8) ** 1.5})`); }
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = c.degrade; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  // foguetinho com o rastro. p.gira = 90° (coluna), p.flip = para a esquerda/cima, p.lado = faixa ao lado, p.alcance = casas até a borda
  function desenharFoguetinho(ctx, p, x, y, size) {
    const t = p.life + V4.foguete.sai, ate = p.alcance + 1.4, casas = .15 + Math.max(0, t - V4.foguete.anda) * V4.foguete.vel; // só o foguetinho para em ate; o rastro segue
    const n = indice?.foguetinho?.quadros.length; if (!n) return;
    ctx.save(); ctx.translate(x, y); if (p.gira) ctx.rotate(Math.PI / 2); if (p.flip) ctx.scale(-1, 1);
    const desvio = (p.lado || 0) * size * (p.gira ? -1 : 1);
    const r = indice.foguete_rastro, q = r.quadros[Math.floor(t * 30) % r.quadros.length], im = grupos.foguete.abertas[r.arquivos[q[0]]];
    // Preso na partida, como no teste do pacote. A faixa tem 8 casas; se a borda está mais longe que isso, ela estica para a ponta sair do tabuleiro.
    const s = size / V4.casa, andou = (casas - .15) * V4.casa, util = r.w - V4.foguete.cauda, L = Math.min(andou, util), longe = Math.min(andou, Math.max(util, (p.alcance + 2.6) * V4.casa)), k = longe / L;
    const some = 1 - Math.min(1, Math.max(0, (t - V4.foguete.anda - .28) / .37));
    if (im && L > 0 && some > 0) { // o lado direito da faixa é o do foguetinho (a ponta já vem esfumada na folha): recorta pelo caminho já andado
      const ini = Math.max(q[5], r.w - L), larg = q[5] + q[3] - ini;
      // inteiro dentro do tabuleiro; da moldura para fora some em uma casa, para não correr sem foguetinho por cima da tela
      const a = ctx.globalAlpha, e = k * s, x0 = (ini - r.w + L) * e, x1 = x0 + larg * e, y0 = desvio + (q[6] - r.h / 2) * s, sx = q[1] + ini - q[5];
      const m = ctx.getTransform?.(), o = m && (p.gira ? m.f : m.e), u = m && (p.gira ? m.b : m.a), b = (p.alcance + .6) * size;
      const borda = Math.min(x1, u ? (Math.round(o + u * b) - o) / u : b), fora = Math.min(x1 - borda, size); // emenda em pixel inteiro da tela
      ctx.globalAlpha = a * some;
      if (borda > x0) ctx.drawImage(im, sx, q[2], (borda - x0) / e, q[4], x0, y0, borda - x0, q[4] * s);
      if (borda > x0 && fora > .5) { const c = pontaFora(im, sx + (borda - x0) / e, q[2], fora / e, q[4], fora / size); ctx.drawImage(c, 0, 0, fora / size * c.width, q[4], borda, y0, fora, q[4] * s); }
      ctx.globalAlpha = a;
    }
    if (casas < ate) quadro(ctx, 'foguetinho', Math.floor(t * V4.fps) % n, casas * size, desvio, size, { escala: .55 + .5 * Math.min(1, p.life / .05), alfa: Math.min(1, (ate - casas) / .8) });
    ctx.restore();
  }
  // voo do escaravelho até (dx, dy) casas. p.arco = curva para o lado no enxame; p.leva = especial que vai junto; p.foge = sem alvo, sobe e some
  function desenharVoo(ctx, p, x, y, size) {
    const q = Math.min(1, p.life / p.max), u = q * q * (3 - 2 * q), alto = V4.escaravelho, seno = Math.sin(Math.PI * u);
    const L = Math.hypot(p.dx, p.dy) || 1, arco = (p.arco || 0) * seno;
    const px = x + (p.dx * u - p.dy / L * arco) * size, py = y + (-.45 + p.dy * u + p.dx / L * arco - .25 * seno) * size;
    const alfa = p.foge ? 1 - q * q : 1, giro = -.08 * Math.cos(Math.PI * u) * Math.sign(p.dx) + .32 * Math.sign(p.arco || 0) * seno;
    ctx.save(); ctx.globalAlpha *= alfa;
    ctx.fillStyle = 'rgba(30,20,40,.25)'; ctx.beginPath(); ctx.ellipse(px + 4 * size / V4.casa, py + .75 * size, .29 * size, .13 * size, 0, 0, Math.PI * 2); ctx.fill();
    const carga = p.leva && peca(p.leva);
    if (carga) { const w = size * .74; ctx.drawImage(carga, px - w / 2, py + .34 * size - w / 2, w, w); }
    const n = indice?.escaravelho_voo?.quadros.length || 1;
    if (Math.abs(giro) > 14 * Math.PI / 180) quadro(ctx, 'escaravelho_curva', 0, px, py, size, { rot: giro, flip: giro < 0 });
    else quadro(ctx, 'escaravelho_voo', Math.floor(p.life * V4.fps) % n, px, py, size, { rot: giro });
    ctx.restore();
  }

  // ---------- quando cada casa é atingida ----------
  // O motor já resolveu a jogada; aqui só se decide a hora de mostrar cada acerto (segundos a partir do começo do evento).
  const ritmo = {
    onda: .03, voa: .18, nasce: .25,             // combinação: estouro em onda / joias voando até o especial / nascimento
    feixe: .25, rastro: .30,                     // Sol Ardente: a ponta cruza a fileira / o rastro some
    explosao: .35, raio3x3: .03,                 // explosão do Sol Ardente
    entreVoos: .05,                              // enxame de escaravelhos
    carga: .30, entreRaios: .05, tiro: .05,      // sol
    solSol: .06,
  };
  function cronograma(ev, opt = {}) {
    const { start = null, onda = .085, W = 8, H = 8 } = opt;
    const K = (x, y) => x + ',' + y;
    const chega = new Map(), estouro = new Map(), blasts = new Map(), criado = new Map(), leva = new Map(), virou = new Map();
    const jaTem = new Set(), escalas = new Map(); // jaTem: casas cujo efeito já traz as lascas pintadas (só esconder a peça)
    const acerta = (x, y, t, semEstouro) => {
      const k = K(x, y), a = chega.get(k);
      if (a != null && t >= a) return;
      chega.set(k, t); if (semEstouro) jaTem.add(k); else jaTem.delete(k);
    };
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
    // 2) troca de dois especiais (e bola de luz + joia): o efeito sai da casa da troca
    const ordemBola = (lista, ox, oy) => lista.slice().sort((a, b) => (((a[0] * 73 + a[1] * 37 + ox * 19 + oy * 11) % 97) - ((b[0] * 73 + b[1] * 37 + ox * 19 + oy * 11) % 97)) || (a[1] - b[1]) || (a[0] - b[0]));
    let fogo = 0; const alvosSol = []; const marcadaEm = new Map();
    if (start && start.hits && at) {
      if (combo && combo.startsWith('idol') && combo !== 'idol+idol') {
        const B = V4.bola;
        const alvos = ordemBola((start.converted || start.hits.map(h => [h.x, h.y])).filter(([x, y]) => x !== at[0] || y !== at[1]), at[0], at[1]);
        const n = alvos.length;
        if (duplo) {
          const step = n > 1 ? Math.min(.09, 1.0 / (n - 1)) : 0;
          fogo = Math.max(.65, B.primeiroRaio + step * Math.max(0, n - 1) + .25);
          alvos.forEach(([x, y], i) => {
            const tRaio = B.primeiroRaio + step * i, tMarca = tRaio + B.marcaApos;
            alvosSol.push({ x, y, tRaio, tMarca, t: tMarca });
            virou.set(K(x, y), tMarca);
            acerta(x, y, fogo + ritmo.entreRaios * i);
          });
          acerta(at[0], at[1], fogo, true);
        } else {
          const step = n > 1 ? Math.min(B.intervaloMax, B.janelaRaios / (n - 1)) : 0;
          fogo = B.estouro;
          alvos.forEach(([x, y], i) => {
            const tRaio = B.primeiroRaio + step * i, tMarca = tRaio + B.marcaApos;
            alvosSol.push({ x, y, tRaio, tMarca, t: B.estouro });
            marcadaEm.set(K(x, y), tMarca);
            acerta(x, y, B.estouro, true);
          });
          acerta(at[0], at[1], B.estouro, true);
        }
      } else for (const h of start.hits) {
        const dx = Math.abs(h.x - at[0]), dy = Math.abs(h.y - at[1]);
        if (combo === 'barrel+barrel') acerta(h.x, h.y, V4.bomba.estouro, true);
        else acerta(h.x, h.y,
          combo === 'idol+idol' ? V4.bola.dupla + Math.hypot(h.x - (W - 1) / 2, h.y - (H - 1) / 2) * ritmo.solSol
            : combo === 'line+line' ? passa(Math.max(dx, dy))
              : combo === 'line+barrel' ? Math.min(dy <= 1 ? passa(dx) : Infinity, dx <= 1 ? passa(dy) : Infinity) // três fileiras e três colunas
                : combo === 'nova+x' ? Math.max(dx, dy) * ritmo.raio3x3 : 0);
      }
    }
    // 3) especiais disparados, na ordem das ondas do motor (um acende o outro)
    const pouso = new Map();
    for (const b of ev.blasts.slice().sort((p, q) => p.wave - q.wave)) {
      const k = K(b.x, b.y);
      const inicio = b.carried ? pouso.get(k) ?? b.wave * onda : estouro.get(k) ?? chega.get(k) ?? (b.wave ? b.wave * onda : 0);
      const info = { inicio, alvos: [], voos: [], escala: 1 };
      blasts.set(b, info);
      const area = (b.area || []).filter(([x, y]) => x >= 0 && y >= 0 && x < W && y < H);
      const cheb = ([x, y]) => Math.max(Math.abs(x - b.x), Math.abs(y - b.y));
      let hora;
      if (b.special === 'lineH' || b.special === 'lineV') {
        hora = c => passa(cheb(c));
      } else if (b.special === 'barrel') {
        hora = () => V4.bomba.estouro;
        // barril de pólvora (3x3) e bombas coladas explodindo juntas: desenho menor, para uma não cobrir a outra
        const raio = Math.max(1, ...area.map(cheb));
        info.escala = raio < 2 ? .6 : 1;
        for (const [q, outra] of blasts) if (q !== b && q.special === 'barrel' && outra.escala === 1 && Math.abs(outra.inicio - inicio) < .4 &&
          Math.max(Math.abs(q.x - b.x), Math.abs(q.y - b.y)) <= 1) info.escala = .6;
      } else if (b.special === 'beetle') {
        hora = () => V4.escaravelho.cruz;
      } else if (b.special === 'idol') {
        const B = V4.bola;
        const ordem = ordemBola(area.filter(([x, y]) => x !== b.x || y !== b.y), b.x, b.y);
        const n = ordem.length, step = n > 1 ? Math.min(B.intervaloMax, B.janelaRaios / (n - 1)) : 0;
        ordem.forEach(([x, y], i) => {
          const tRaio = inicio + B.primeiroRaio + step * i, tMarca = tRaio + B.marcaApos;
          info.alvos.push({ x, y, tRaio, tMarca, t: inicio + B.estouro });
          const k2 = K(x, y);
          if (!marcadaEm.has(k2) || tMarca < marcadaEm.get(k2)) marcadaEm.set(k2, tMarca);
          acerta(x, y, inicio + B.estouro, true);
        });
        hora = null;
      } else hora = c => cheb(c) * ritmo.raio3x3;
      if (hora) for (const c of area) {
        const t = inicio + hora(c);
        info.alvos.push({ x: c[0], y: c[1], t });
        if (c[0] !== b.x || c[1] !== b.y) acerta(c[0], c[1], t, b.special === 'barrel' || b.special === 'beetle');
      }
      (b.fly || []).forEach((f, i) => {
        const ini = inicio + V4.escaravelho.sai + i * ritmo.entreVoos, fim = ini + V4.escaravelho.voo;
        info.voos.push({ x: f.x, y: f.y, carry: f.carry, ini, fim });
        pouso.set(K(f.x, f.y), fim); acerta(f.x, f.y, fim + V4.escaravelho.alvo, true);
      });
    }
    // 4) hora de cada coisa que o evento quebrou
    const proprio = new Map([...blasts].filter(([b]) => !b.carried).map(([b, i]) => [K(b.x, b.y), i.inicio]));
    const seco = new Set(); // o que só some, sem estouro nem lascas por cima
    const lados = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const vizinha = (x, y) => Math.min(...lados.map(([dx, dy]) => estouro.get(K(x + dx, y + dy)) ?? Infinity)) + ritmo.onda;
    const naCasa = (x, y) => Math.min(chega.get(K(x, y)) ?? Infinity, estouro.get(K(x, y)) ?? Infinity);
    const hora = new Map();
    const marca = (r, t) => { const v = Number.isFinite(t) ? t : (r.wave || 0) * onda; hora.set(r, v); return v; };
    let fim = 0;
    const veu = new Map(); // esferas do mesmo véu quebram uma depois da outra, e a moldura some com a última
    for (const r of ev.removed) {
      const k = K(r.x, r.y);
      if (proprio.has(k) || (r.src === 'blast' && jaTem.has(k))) seco.add(r);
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
      } else {
        const k = K(r.x, r.y), direto = chega.get(k) ?? Infinity; t = Math.min(direto, vizinha(r.x, r.y));
        if (r.dead && jaTem.has(k) && t === direto) seco.add(r);
      }
      fim = Math.max(fim, marca(r, t));
    }
    for (const s of ev.sand || []) fim = Math.max(fim, marca(s, naCasa(s.x, s.y)));
    for (const s of ev.vines || []) fim = Math.max(fim, marca(s, naCasa(s.x, s.y)));
    // a reposição espera a explosão (1,0 s) e o pouso; o jogo soma 0,2 s de folga depois do fim
    for (const [b, i] of blasts) fim = Math.max(fim, i.inicio + (b.special === 'barrel' ? V4.bomba.repoe - .2 : b.special === 'idol' ? V4.bola.estouro + V4.bola.repoe - .2 : 0),
      b.special === 'beetle' && !i.voos.length ? i.inicio + .5 : 0, ...i.voos.map(v => v.fim + V4.escaravelho.alvo));
    if (combo === 'barrel+barrel') fim = Math.max(fim, V4.bomba.repoe - .2);
    if (combo === 'idol+gem') fim = Math.max(fim, V4.bola.estouro + V4.bola.repoe - .2);
    if (combo === 'idol+idol') fim = Math.max(fim, V4.bola.dupla + V4.bola.repoe - .2);
    return { hora, blasts, criado, leva, virou, alvosSol, marcadaEm, fogo, fim, seco };
  }

  // ---------- desenhos por código (feixe, sol, anel, fumaça) ----------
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
  // Bola de Luz v5: inicio (0,30 s) + giro em loop ate o estouro, 60 fps
  function desenharBola(ctx, p, x, y, size) {
    const t = p.life, B = V4.bola, esc = (p.escala || 1) * (p.escala > 1 ? 1 : 1 + .08 * Math.max(0, 1 - t / B.inicio)); // começa do tamanho da peça parada
    if (t < B.inicio) {
      const f = indice?.bola_luz_inicio;
      const k = f ? Math.min(f.quadros.length - 1, Math.max(0, Math.floor(t * V4.fps))) : 0;
      if (!quadro(ctx, 'bola_luz_inicio', k, x, y, size, { escala: esc })) {
        const im = pecas.idol; if (im) { const w = size * .92 * esc; ctx.drawImage(im, x - w / 2, y - w / 2, w, w); }
      }
      return;
    }
    const f = indice?.bola_luz_giro_loop;
    const k = f ? Math.floor((t - B.inicio) * V4.fps) % f.quadros.length : 0;
    if (!quadro(ctx, 'bola_luz_giro_loop', k, x, y, size, { escala: esc })) {
      const im = pecas.idol; if (im) { const w = size * .92 * esc; ctx.drawImage(im, x - w / 2, y - w / 2, w, w); }
    }
  }
  // Raio v5: sai da borda da bola e estica so na horizontal ate o centro da joia alvo
  function desenharRaioV5(ctx, p, x, y, size) {
    const dx = (p.tx - p.x) * size, dy = (p.ty - p.y) * size, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const off = size * (.45 * Math.abs(ux) + .25 * Math.abs(uy)) * (p.escala || 1);
    const sx0 = x + ux * off, sy0 = y + uy * off;
    const dist = Math.max(4, len - off);
    const f = indice?.raio;
    const k = f ? Math.min(f.quadros.length - 1, Math.max(0, Math.floor(p.life * V4.fps))) : 0;
    const basePx = V4.bola.comprimentoBase * (size / V4.casa);
    quadro(ctx, 'raio', k, sx0, sy0, size, { rot: Math.atan2(dy, dx), escalaX: dist / basePx, escalaY: 1 });
  }
  // Estrela na ponta do raio, no centro da joia alvo, sem esticar
  function desenharRaioPonta(ctx, p, x, y, size) {
    const f = indice?.raio_ponta;
    const k = f ? Math.min(f.quadros.length - 1, Math.max(0, Math.floor(p.life * V4.fps))) : 0;
    quadro(ctx, 'raio_ponta', k, x, y, size, { rot: p.rot || 0 });
  }
  // Joia marcada pelo raio: pulo 1,0 -> 1,09 -> 1,0 em 0,10 s e pulsacao +-3% ate o estouro
  function desenharMarcada(ctx, p, x, y, size) {
    const im = marcadas[p.cor];
    if (!im) return;
    const t = p.life, B = V4.bola;
    const esc = t < B.puloDur ? 1 + .09 * Math.sin(Math.PI * t / B.puloDur) : 1 + .03 * Math.sin((t - B.puloDur) * Math.PI * 9);
    const w = (im.naturalWidth || im.width) * (size / V4.casa) * esc;
    const h = (im.naturalHeight || im.height) * (size / V4.casa) * esc;
    ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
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
  const novos = { feixe: desenharFeixe, anel: desenharAnel, fumaca: desenharFumaca, seq: desenharSeq, foguetinho: desenharFoguetinho, voo: desenharVoo, bola: desenharBola, raiov5: desenharRaioV5, raioponta: desenharRaioPonta, marcada: desenharMarcada };
  function draw(ctx, p, x, y, size) {
    // A bola e seu anel compartilham a mesma trajetória em coordenadas da grade.
    if (p.slideDur > 0 && p.life < p.slideDur && p.sx != null) {
      const resto = (1 - Math.max(0, p.life / p.slideDur)) ** 2;
      x += (p.sx - p.x) * resto * size;
      y += (p.sy - p.y) * resto * size;
    }
    return novos[p.type]?.(ctx, p, x, y, size);
  }
  const fx = { preload, sprite, idle, escala, draw, ritmo, cronograma, novos, V4, passa, peca, poe, iconeDe, precisa, pronto, aquecer, corDe, estouroDe, estouroAlvoDe, duracao, quadro, medida };
  if (typeof module !== 'undefined') module.exports = fx;
  else root.LREspeciais = fx;
})(globalThis);

/* Resgate do Balam: fase bônus do monte de pedrinhas (peça nativa do engine.js, `level.monte`).
   Aqui fica só a tela: poço, pedras, corredor, serpente, Balam, HUD e janelas. A regra do jogo está no engine.
   Para trocar de personagem, mude só CFG.heroi. Para mudar a dificuldade, só CFG.nivel. */
(function () {
  'use strict';
  const CFG = {
    id: 'balam',
    ativo: false,     // chave geral: false esconde o convite e o cartão em Desafios; o resto do jogo não muda
    oferta: 7,       // o convite (Jogar ou Agora não) aparece uma vez, na primeira vitória a partir desta fase
    semOferta: (id) => id % 5 === 0 || [36, 51, 71].includes(id), // fases que já têm outra janela depois da vitória
    moedas: 50,      // só na primeira vitória
    nivel: { total: 72, flow: 2, last: 3, moves: 21, colors: 5, boca: 3, material: 'pedra' }, // material: o que enche o poço ('pedra' | 'areia' | 'joias')
    heroi: { calmo: 'assets/balam/serio.webp', aceno: 'assets/balam/aceno.webp' },
    aperto: 5,       // com esta quantidade de jogadas a serpente entra na câmara
  };
  const ARTE = {
    calmo: CFG.heroi.calmo, aceno: CFG.heroi.aceno, poco: 'assets/fase1/uma/poco.webp',
    porta: 'assets/ui-lr/rg2-porta.webp', camara: 'assets/ui-lr/rg2-fundo.webp', laje: 'assets/ui-lr/rg2-portao.webp',
    faixa: 'assets/tabuleiro_v2/borda/faixa_horizontal.png', canto: 'assets/tabuleiro_v2/borda/canto_externo.png',
    cabeca: 'assets/balam/cobra-cabeca.webp', bote: 'assets/balam/cobra-bote.webp', corpo: 'assets/balam/cobra-corpo.webp', pecas: 'assets/balam/pecas.webp',
  };
  // Tema do que enche o poço: escolhido por fase em `nivel.material`. A regra do jogo é a mesma; mudam arte, tamanho e jeito de cair.
  // folha: linhas = tipos, colunas = giros, 64 px por azulejo. Sem folha própria, usa a das pedrinhas com a `tinta` por cima (a arte entra depois).
  // raio: menor e maior em relação ao padrão; monte: quantas cabem por casa; quica: volta da batida; rola: giro ao andar; po: cor da poeira.
  const MATERIAIS = {
    pedra: { folha: 'assets/balam/pedras.webp', tipos: 12, giros: 24, pesos: [15, 13, 11, 6, 10, 9, 8, 9, 7, 6, 4.5, 4.5], raio: [0.74, 1.17], monte: 12.7, quica: 0.34, rola: 1, som: 'pebbles', po: 'po' },
    areia: { folha: '', tipos: 12, giros: 24, pesos: [1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0], raio: [0.66, 0.82], monte: 20, quica: 0.04, rola: 0.35, som: 'pebbles', po: 'po', tinta: 'rgba(236,196,120,.7)' },
    joias: { folha: '', tipos: 12, giros: 24, pesos: [0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 3, 3], raio: [0.86, 1.17], monte: 11.6, quica: 0.46, rola: 0.8, som: 'pebbles', po: 'faisca' },
  };
  const tema = () => MATERIAIS[(G && G.level && G.level.monte && G.level.monte.material) || CFG.nivel.material] || MATERIAIS.pedra;
  ARTE.pedras = MATERIAIS.pedra.folha; if (CFG.nivel.material !== 'pedra' && MATERIAIS[CFG.nivel.material] && MATERIAIS[CFG.nivel.material].folha) ARTE.graos = MATERIAIS[CFG.nivel.material].folha;

  // ---------- pedrinhas: física ----------
  // Medida em casas, origem no canto do tabuleiro, y para baixo. Verlet com correção de posição, passo fixo de 1/120 s.
  // `aberto[casa]` = casa sem joia; o poço é a faixa x 0..larg acima do tabuleiro; `comporta` = laje na boca do poço.
  function criaGraos(o) {
    const W = o.W, H = o.H, L = o.larg, MAX = o.max || 1300, R = o.raio || 0.145, YG = -0.1, PISO = o.moldura || 0.21, M = o.material || MATERIAIS.pedra;
    const x = new Float32Array(MAX), y = new Float32Array(MAX), px = new Float32Array(MAX), py = new Float32Array(MAX);
    const r = new Float32Array(MAX), alvo = new Float32Array(MAX), giro = new Float32Array(MAX), emb = new Uint8Array(MAX), cara = new Uint8Array(MAX), gira = new Float32Array(MAX), toca = new Uint8Array(MAX);
    const ord = new Int32Array(MAX), casaDe = new Int32Array(MAX);
    const G = { n: 0, x, y, px, py, r, alvo, giro, cara, emb, aberto: new Uint8Array(W * H), pedra: new Uint8Array(W * H), saida: new Uint8Array(W), topo: o.topo, fundo: H + 1.4,
      comporta: false, saindo: false, alvoPoco: 0, noPoco: 0, noTab: 0, sairam: 0, alfa: 1, choques: [], dorme: false, t: 0, evento: 0, larg: L, W, H, R };
    const conta = new Int32Array(W * H), dirX = new Float32Array(W * H), dirY = new Float32Array(W * H);
    let sd = o.semente || 12345;
    const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
    G.rnd = rnd;
    const soma = M.pesos.reduce((a, b) => a + b, 0), sorteia = () => { let q = rnd() * soma, k = 0; while (k < M.pesos.length - 1 && (q -= M.pesos[k]) > 0) k++; return k; };
    const novo = (nx, ny, nr, emT) => {
      if (G.n >= MAX) return -1;
      const i = G.n++; x[i] = px[i] = nx; y[i] = py[i] = ny; alvo[i] = R * (M.raio[0] + rnd() * (M.raio[1] - M.raio[0])); r[i] = nr == null ? alvo[i] : nr;
      giro[i] = rnd() * 6.28; cara[i] = sorteia(); gira[i] = 0; emb[i] = emT ? 1 : 0; return i;
    };
    const tira = (i) => {
      const k = --G.n; if (k === i) return;
      x[i] = x[k]; y[i] = y[k]; px[i] = px[k]; py[i] = py[k]; r[i] = r[k]; alvo[i] = alvo[k]; giro[i] = giro[k]; cara[i] = cara[k]; gira[i] = gira[k]; emb[i] = emb[k];
    };
    const aberta = (cx, cy) => {
      if (cy < 0) return cx >= 0 && cx < L;
      if (cy >= H) return cy > H || (cx >= 0 && cx < W && G.saida[cx] === 1);
      return cx >= 0 && cx < W && G.aberto[cy * W + cx] === 1;
    };
    G.acorda = () => { G.dorme = false; G.evento = G.t; };
    // enche o poço de uma vez, em fileiras, e deixa assentar antes de aparecer
    G.enche = (n) => {
      G.n = 0; const d = R * 1.98, col = Math.floor((L - 0.04) / d);
      for (let k = 0; k < n; k++) { const l = Math.floor(k / col), c = k % col; novo(R + 0.02 + c * d + (l % 2 ? d * 0.45 : 0) + (rnd() - 0.5) * 0.03, YG + 0.1 - R - l * d * 0.89, null, 0); }
      G.alvoPoco = n; G.acorda();
    };
        // para onde a pedra anda em cada casa: rumo à saída aberta, ou para o lado que ainda está vazio
    function campo() {
      dirX.fill(0); dirY.fill(0);
      if (G.saindo) {
        const d = new Int32Array(W * H).fill(-1), q = [];
        for (let c = 0; c < W; c++) if (G.saida[c] && G.aberto[(H - 1) * W + c]) { d[(H - 1) * W + c] = 0; dirY[(H - 1) * W + c] = 1; q.push((H - 1) * W + c); }
        for (let i = 0; i < q.length; i++) {
          const k = q[i], cx = k % W, cy = (k - cx) / W;
          for (const [ax, ay] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
            const bx = cx + ax, by = cy + ay, b = by * W + bx;
            if (bx < 0 || by < 0 || bx >= W || by >= H || !G.aberto[b] || d[b] >= 0) continue;
            d[b] = d[k] + 1; dirX[b] = -ax; dirY[b] = -ay; q.push(b);
          }
        }
        return;
      }
      for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
        const k = cy * W + cx; if (!G.aberto[k] || (cy + 1 < H && G.aberto[k + W] && conta[k + W] < 10)) continue;
        const e = cx > 0 && G.aberto[k - 1] ? conta[k - 1] : 99, f = cx < W - 1 && G.aberto[k + 1] ? conta[k + 1] : 99, m = Math.min(e, f);
        if (m < 11 && conta[k] > m) dirX[k] = e < f ? -1 : e > f ? 1 : 0;
      }
    }
    const CEL = 0.34, X0 = -0.4, NX = Math.ceil((W + 0.8) / CEL); let NY = 0, Y0 = 0, ini = new Int32Array(1);
    function malha() {
      Y0 = G.topo - 3; const ny = Math.ceil((G.fundo + 1 - Y0) / CEL);
      if (ny !== NY) { NY = ny; ini = new Int32Array(NX * NY + 1); }
      ini.fill(0);
      for (let i = 0; i < G.n; i++) {
        let a = Math.floor((x[i] - X0) / CEL), b = Math.floor((y[i] - Y0) / CEL);
        a = a < 0 ? 0 : a >= NX ? NX - 1 : a; b = b < 0 ? 0 : b >= NY ? NY - 1 : b;
        casaDe[i] = (NY - 1 - b) * NX + a; ini[casaDe[i] + 1]++; // de baixo para cima: quem apoia é corrigido antes
      }
      for (let k = 0; k < NX * NY; k++) ini[k + 1] += ini[k];
      const p = ini.slice(); for (let i = 0; i < G.n; i++) ord[p[casaDe[i]]++] = i;
    }
    function par(i, j) {
      const dx = x[j] - x[i], dy = y[j] - y[i], m = r[i] + r[j], q = dx * dx + dy * dy;
      if (q >= m * m) return;
      if (emb[i] !== emb[j] && G.comporta) return;
      toca[i]++; toca[j]++;
      const d = Math.sqrt(q) || 1e-4, f = (m - d) / d; let a = 0.5;
      if (dy > 0.04) a = 0.72; else if (dy < -0.04) a = 0.28; // a de baixo cede menos: o monte não afunda
      const ux = q > 1e-8 ? dx * f : m * 0.7, uy = q > 1e-8 ? dy * f : 0;
      x[i] -= ux * a; y[i] -= uy * a; x[j] += ux * (1 - a); y[j] += uy * (1 - a);
    }
    function parede(i) {
      const ri = r[i];
      if (G.comporta) { if (emb[i]) { if (y[i] < YG + ri && x[i] < L) y[i] = YG + ri; } else if (y[i] > YG - ri) y[i] = YG - ri; }
      if (y[i] >= H) { // na espessura da moldura a abertura guia; depois cai livre
        if (y[i] < H + PISO) { const c = Math.floor(px[i]); if (!aberta(c - 1, H) && x[i] - c < ri) x[i] = c + ri; if (!aberta(c + 1, H) && c + 1 - x[i] < ri) x[i] = c + 1 - ri; }
        return;
      }
      let cx = Math.floor(x[i]), cy = Math.floor(y[i]);
      if (!aberta(cx, cy)) { // atravessou: volta para a casa de onde veio
        const ax = Math.floor(px[i]), ay = Math.floor(py[i]);
        if (aberta(ax, cy)) x[i] = Math.min(ax + 1 - ri, Math.max(ax + ri, x[i])); else if (aberta(cx, ay)) y[i] = Math.min(ay + 1 - ri, Math.max(ay + ri, y[i]));
        else if (aberta(ax, ay)) { x[i] = Math.min(ax + 1 - ri, Math.max(ax + ri, x[i])); y[i] = Math.min(ay + 1 - ri, Math.max(ay + ri, y[i])); }
        else return;
        cx = Math.floor(x[i]); cy = Math.floor(y[i]);
      }
      const fx = x[i] - cx, fy = y[i] - cy;
      const B = aberta(cx, cy + 1), T = aberta(cx, cy - 1), E = aberta(cx - 1, cy), D = aberta(cx + 1, cy);
      if (!B && 1 - fy < ri) y[i] = cy + 1 - ri; else if (!T && fy < ri) y[i] = cy + ri;
      if (!E && fx < ri) x[i] = cx + ri; else if (!D && 1 - fx < ri) x[i] = cx + 1 - ri;
      const lx = fx < 0.5 ? -1 : 1, ly = fy < 0.5 ? -1 : 1;
      if ((lx < 0 ? E : D) && (ly < 0 ? T : B) && !aberta(cx + lx, cy + ly)) { // quina
        const qx = cx + (lx > 0 ? 1 : 0), qy = cy + (ly > 0 ? 1 : 0), dx = x[i] - qx, dy = y[i] - qy, q = dx * dx + dy * dy;
        if (q < ri * ri && q > 1e-9) { const d = Math.sqrt(q); x[i] = qx + dx / d * ri; y[i] = qy + dy / d * ri; }
      }
    }
    const DT = 1 / 120, GR = o.g || 58, LIM = 0.115;
    const vx0 = new Float32Array(MAX), vy0 = new Float32Array(MAX);
    let acc = 0;
    function passo() {
      G.t += DT; const idade = G.t - G.evento;
      let nP = 0, nT = 0; conta.fill(0);
      for (let i = G.n - 1; i >= 0; i--) {
        const cheio = G.saindo && emb[i] ? alvo[i] * 0.76 : alvo[i]; // na saída a pedra ocupa menos (só na conta): escorre sem entupir
        if (alvo[i] === 0) { r[i] -= DT * 0.9; if (r[i] < 0.02) { tira(i); continue; } } else if (r[i] < cheio) r[i] = Math.min(cheio, r[i] + DT * 0.5); else if (r[i] > cheio) r[i] = Math.max(cheio, r[i] - DT * 0.6);
        if (!G.comporta) emb[i] = y[i] > YG ? 1 : 0;
        if (y[i] > G.fundo) { tira(i); G.sairam++; continue; }
        if (alvo[i] === 0) continue;
        if (!emb[i]) nP++; else if (y[i] < H) { nT++; const cx = Math.floor(x[i]), cy = Math.max(0, Math.floor(y[i])); if (cx >= 0 && cx < W) conta[cy * W + cx]++; }
      }
      G.noPoco = nP; G.noTab = nT;
      // o poço sempre mostra o que falta: some um pouco por cima se sobrou, cresce no meio do monte se faltou
      if (nP < G.alvoPoco && nP > 0) {
        for (let k = Math.min(4, G.alvoPoco - nP); k > 0; k--) { let i = Math.floor(rnd() * G.n), t = 0; while (t++ < 12 && (emb[i] || y[i] > -1)) i = Math.floor(rnd() * G.n); if (!emb[i]) novo(Math.min(L - 0.1, Math.max(0.1, x[i] + (rnd() - 0.5) * 0.2)), y[i] - 0.05, 0.03, 0); }
      } else if (nP > G.alvoPoco && idade > 0.9 && !G.saindo) {
        let b = -1; for (let i = 0; i < G.n; i++) if (!emb[i] && alvo[i] && (b < 0 || y[i] < y[b])) b = i;
        if (b >= 0) alvo[b] = 0;
      }
      if (!G.saindo && idade > 0.55) for (let k = 0; k < W * H; k++) { // casa que o motor diz cheia fica cheia; a que diz vazia esvazia
        if (G.pedra[k] && conta[k] < 10) { if (rnd() < 0.3) novo(k % W + 0.2 + rnd() * 0.6, Math.floor(k / W) + 0.2 + rnd() * 0.6, 0.03, 1); } else if (!G.pedra[k] && G.aberto[k] && conta[k] > 2 && idade > 0.9) { for (let i = 0; i < G.n; i++) if (alvo[i] && emb[i] && Math.floor(x[i]) + Math.floor(y[i]) * W === k) { alvo[i] = 0; break; } }
      }
      campo();
      const am = idade > 1.6 ? 0.9 : 0.985; let mx = 0;
      for (let i = 0; i < G.n; i++) {
        let vx = (x[i] - px[i]) * am, vy = (y[i] - py[i]) * (y[i] > H ? 0.999 : am), ax = 0, ay = GR;
        if (y[i] >= 0 && y[i] < H) { const cx = Math.floor(x[i]), k = Math.floor(y[i]) * W + cx; if (cx >= 0 && cx < W) { ax = dirX[k] * GR * (G.saindo ? 2.2 : 0.8); if (G.saindo && emb[i]) ay = dirY[k] < 0 ? -GR * 0.9 : dirY[k] > 0 ? GR * 2.2 : GR * 0.5; } }
        else if (G.saindo && y[i] < 0 && y[i] > -2.5) { const cx = Math.floor(x[i]); for (let d = 0; d < L; d++) { if (cx - d >= 0 && G.aberto[cx - d]) { ax = d ? -GR * 0.9 : 0; break; } if (cx + d < L && G.aberto[cx + d]) { ax = GR * 0.9; break; } } } // no poço, corre para a coluna aberta
        vx += ax * DT * DT; vy += ay * DT * DT;
        const lim = y[i] > H ? 0.2 : G.saindo ? 0.15 : LIM; vx = vx > lim ? lim : vx < -lim ? -lim : vx; vy = vy > lim ? lim : vy < -lim ? -lim : vy;
        px[i] = x[i]; py[i] = y[i]; x[i] += vx; y[i] += vy; vx0[i] = vx; vy0[i] = vy; toca[i] = 0;
      }
      malha();
      for (let it = 0; it < 3; it++) {
        for (let q = 0; q < G.n; q++) {
          const i = ord[q], c = casaDe[i], a = c % NX, fim = ini[c + 1];
          for (let k = q + 1; k < fim; k++) par(i, ord[k]);
          if (a + 1 < NX) for (let k = ini[c + 1]; k < ini[c + 2]; k++) par(i, ord[k]);
          if (c + NX < NX * NY) { const e = c + NX - (a > 0 ? 1 : 0), f = c + NX + (a + 1 < NX ? 1 : 0); for (let k = ini[e]; k < ini[f + 1]; k++) par(i, ord[k]); }
          parede(i);
        }
      }
      for (let i = 0; i < G.n; i++) {
        const dx = x[i] - px[i], dy = y[i] - py[i], d = dx * dx + dy * dy;
        if (d < 4e-6 && idade > 0.5) { x[i] = px[i]; y[i] = py[i]; gira[i] = 0; } // atrito parado: sem tremedeira
        else {
          if (d > mx) mx = d;
          const bx = dx - vx0[i], by = dy - vy0[i], b = bx * bx + by * by, solta = toca[i] < 7; // o tranco que a batida deu
          if (solta && b > 0.0009 && y[i] < H) { px[i] -= bx * M.quica; py[i] -= by * M.quica; if (b > 0.0036 && G.choques.length < 6 && rnd() < 0.1) G.choques.push(x[i], y[i]); } // pedra solta quica de leve
          // encostada, rola na direção em que anda; no ar, continua girando
          if (toca[i] || b > 1e-6) gira[i] += (dx / Math.max(0.06, r[i]) * M.rola * (solta ? 1 : 0.55) - gira[i]) * 0.22; else gira[i] *= 0.998;
          giro[i] += gira[i];
        }
      }
      if (idade > 3.2 || (idade > 1.1 && mx < 2e-5 && !G.saindo && Math.abs(nP - G.alvoPoco) < 3)) { let cresce = false; for (let i = 0; i < G.n; i++) if (r[i] !== alvo[i]) { cresce = true; break; } if (!cresce || idade > 4) { G.dorme = !G.saindo; for (let i = 0; i < G.n; i++) { px[i] = x[i]; py[i] = y[i]; } } }
    }
    G.passo = (dt, teto) => { if (G.dorme) { G.alfa = 1; return 0; } acc = Math.min(acc + dt, (teto || 6) * DT); let k = 0; while (acc >= DT && !G.dorme) { acc -= DT; passo(); k++; } G.alfa = G.dorme ? 1 : acc / DT; return k; };
    G.conta = conta;
    G.some = (f) => { for (let i = 0; i < G.n; i++) if (f(i)) alvo[i] = 0; G.acorda(); };
    G.novo = novo;
    return G;
  }

  // ---------- estado da tela ----------
  let G = null, L = null, g = null, st = null, el = null, cena = null, atlas = null, vinheta = null, volta = 'desafios';
  const im = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, suave = (t) => t * t * (3 - 2 * t);
  const ok = (i) => !!i && i.complete && i.naturalWidth > 0;
  const T = (k, o) => G.T('bl.' + k, o);
  let baixando = null;
  function pronto() {
    if (!baixando) baixando = Promise.all(Object.keys(ARTE).map((k) => new Promise((r) => { const i = im[k] = new Image(); i.onload = i.onerror = () => (i.decode ? i.decode().then(r, r) : r()); i.src = ARTE[k]; })));
    return baixando;
  }
  function nivel() {
    const N = CFG.nivel, boca = []; for (let x = 0; x < N.boca; x++) boca.push([x, -1]);
    return { id: CFG.id, rescue: { balam: true }, monte: { total: N.total, flow: N.flow, last: N.last, mouth: boca, material: N.material }, moves: N.moves, colors: N.colors,
      stars: [1e9, 1e9 + 1, 1e9 + 2], layout: Array(8).fill('........'), goals: [{ type: 'monte', target: N.total }] };
  }
  const conecta = (o) => { G = o; };
  const ativo = () => !!(G && G.level && G.level.monte && G.state);

  // ---------- medidas ----------
  function fit() {
    const W = G.W, H = G.H, N = CFG.nivel.boca, adH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const base = Math.max(G.safeInset('bottom'), adH > 0 ? adH + G.safeInset('bottom') + 10 : 0), alto = G.safeInset('top');
    const cenaMin = Math.max(250, 0.47 * H), colW = Math.min(W, 640);
    let cs = Math.min(82, Math.floor((colW - 6) / 8.5));
    while (cs > 20 && 8.21 * cs + clamp(H * 0.06, 14, 1.1 * cs) > H - base - alto - cenaMin) cs--;
    const folga = clamp(H * 0.06, 14, 1.1 * cs), band = Math.max(4, Math.round(cs * 0.21)), ox = Math.round((W - 8 * cs) / 2), oy = Math.round(H - base - folga - band - 8 * cs);
    const baixa = oy < 330, hudH = baixa ? 50 : 58, y0 = alto + hudH + band, y5 = oy - band, xl = ox + N * cs + 2 * band, xr = ox + 8 * cs;
    const hc = Math.min((baixa ? 2.55 : 2.95) * cs, (y5 - y0) * 0.42), hl = (y5 - y0 - hc - 4 * band) / 2, gap = Math.min(hl, (xr - xl) * 0.52), fora = W + 60;
    const y1 = y0 + hl, y2 = y1 + 2 * band, y3 = y2 + hl, y4 = y3 + 2 * band, hp = hc * 0.84;
    G.tabuleiro({ cs, ox, oy, top: alto + hudH });
    const antes = L;
    L = { W, H, cs, ox, oy, band, N, xp: ox + N * cs, xl, xr, y0, y1, y2, y3, y4, y5, hc, hl, gap, hp, fora, baixa, hudH, alto, dpr: G.dpr,
      s: [[xl, y0], [fora, y0], [fora, y1], [xl + gap, y1], [xl + gap, y2], [xr, y2], [xr, y5], [xl, y5], [xl, y4], [xr - gap, y4], [xr - gap, y3], [xl, y3]] };
    L.caminho = trilha();
    L.gw = (N * ((oy - alto - hudH * 0.86) / cs) * tema().monte) / CFG.nivel.total; // pedrinhas desenhadas para cada pedra do contador
    if (!st) return;
    if (!antes || Math.abs(antes.oy / antes.cs - oy / cs) > 0.05 || !g) monta();
    if (!antes || antes.cs !== cs || antes.dpr !== L.dpr || !atlas) atlas = null;
    cena = null; vinheta = null;
    if (el) { el.style.setProperty('--bl-cs', cs + 'px'); el.style.setProperty('--bl-poco', (ox + N * cs / 2) + 'px'); el.style.setProperty('--bl-dir', (W - Math.min(W - 6, xr + band)) + 'px'); el.style.setProperty('--bl-oy', oy + 'px'); el.classList.toggle('baixa', baixa); }
  }
  // caminho da serpente: meio do corredor, com arcos de círculo e curvatura suavizada; amostras a cada 2 px, com o ângulo já contínuo
  function trilha() {
    const { xl, xr, y0, y1, y2, y3, y4, y5, gap, hl, hc, cs } = L, m1 = (y0 + y1) / 2, m2 = (y2 + y3) / 2, esp = Math.min(hl, hc) * 0.7, m3 = y5 - esp * 0.62;
    const P = [[xr + 26 * cs, m1], [xl + gap / 2, m1], [xl + gap / 2, m2], [xr - gap / 2, m2], [xr - gap / 2, m3], [xl - cs, m3]], bruto = [];
    const justo = Math.max(esp * 0.55, (hl * 0.707 - esp / 2 - 3) / 0.414), RAIO = [0, (m2 - m1) / 2, (m2 - m1) / 2, justo, cs * 1.3]; // `justo` passa sem encostar na ponta do divisor
    const reta = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let i = 0; i < n; i++) bruto.push([mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]); };
    let de = P[0];
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1]; if (!c) { reta(de, b); break; }
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, r = Math.min(RAIO[i], d1 / 2, d2 / 2), u = [(b[0] - a[0]) / d1, (b[1] - a[1]) / d1], v = [(c[0] - b[0]) / d2, (c[1] - b[1]) / d2];
      const e = [b[0] - u[0] * r, b[1] - u[1] * r], o = [e[0] + v[0] * r, e[1] + v[1] * r], n = Math.max(6, Math.round(r * 1.57)); // esquina reta: centro do arco a um raio dos dois lados
      reta(de, e); for (let k = 0; k < n; k++) { const t = k / n * Math.PI / 2, s = Math.sin(t), q = Math.cos(t); bruto.push([o[0] - v[0] * r * q + u[0] * r * s, o[1] - v[1] * r * q + u[1] * r * s]); }
      de = [b[0] + v[0] * r, b[1] + v[1] * r];
    }
    const PASSO = 2, media = (l, w) => { const n = l.length, sx = [0], sy = [0]; for (let i = 0; i < n; i++) { sx.push(sx[i] + l[i][0]); sy.push(sy[i] + l[i][1]); } return l.map((_, i) => { const k = Math.min(w, i, n - 1 - i), d = 2 * k + 1; return [(sx[i + k + 1] - sx[i - k]) / d, (sy[i + k + 1] - sy[i - k]) / d]; }); };
    const macio = media(media(bruto, Math.round(esp * 0.22)), Math.round(esp * 0.22)), pts = [macio[0]]; let resto = PASSO;
    for (let i = 1; i < macio.length; i++) { let a = macio[i - 1]; const b = macio[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d >= resto && d > 0) { const t = resto / d; a = [mix(a[0], b[0], t), mix(a[1], b[1], t)]; pts.push(a); d -= resto; resto = PASSO; } resto -= d; }
    const n = pts.length, ang = new Float64Array(n); for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let v = Math.atan2(b[1] - a[1], b[0] - a[0]); if (i) v += Math.round((ang[i - 1] - v) / 6.283185307) * 6.283185307; ang[i] = v; }
    const at = (q) => { const k = clamp(q / PASSO, 0, n - 1.001), i = k | 0, t = k - i, A = pts[i], B = pts[i + 1]; return [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(ang[i], ang[i + 1], t)]; };
    const acha = (f) => { for (let i = 0; i < n; i++) if (f(pts[i][0], pts[i][1])) return i * PASSO; return (n - 1) * PASSO; };
    return { at, esp, ini: acha((x) => x <= xr - cs * 0.75), camara: acha((x, y) => y >= y4 - esp * 0.1), fim: acha((x, y) => y > m3 - 2 && x <= balamX() + cs * 1.95), bote: acha((x, y) => y > m3 - 2 && x <= balamX() + cs * 1.05) };
  }
  const balamX = () => L.xl + Math.min(L.cs * 1.0, (L.xr - L.xl) * 0.24);
  const cobraAlvo = () => { const c = L.caminho, M = G.level.moves, u = M - G.state.moves, k = M - CFG.aperto; return u <= k ? mix(c.ini, c.camara, Math.pow(u / k, 0.92)) : mix(c.camara, c.fim, (u - k) / CFG.aperto); };

  // ---------- partida ----------
  function reset() {
    const s = G.state;
    st = { t: 0, fase: 'jogo', cobra: 0, cobraV: 0, cobra0: null, rasteja: 0, ondula: 0, brava: 0, bote: 1, boteT: 1.4, vira2: -1, tens: 0, susto: 0, gosta: 0, vibra: 0, vel: 0, mira: [0, 0], fr: 0, ff: 0, P: null, V: null, bx: 0, pulo: 0, puloH: 0, incl: 0, humor: 'calmo', acao: 0, acaoT: 1.2, fala: null, proxFala: 2.4, porta: 0, escuro: 0, conta: s.monte.total, espera: null,
      escav: new Float32Array(64), boca: new Float32Array(8), laje: 0, dica: true, dicaT: 0, aceno: 0, face: 1, foge: 0, po: [], ultimo: s.moves, treme: 0 };
    L = null; g = null; painel(); el.classList.remove('fim'); el.querySelector('.bl-dica').hidden = false; el.querySelector('.bl-dica span').textContent = T('tip');
  }
  function monta() {
    const N = CFG.nivel.boca, s = G.state;
    g = criaGraos({ W: 8, H: 8, larg: N, topo: -L.oy / L.cs - 1, moldura: 0.21, semente: 99, material: tema() });
    g.fundo = (L.H - L.oy) / L.cs + 0.4;
    g.enche(Math.round(s.monte.stock * L.gw)); region(true);
    for (let i = 0; i < 90; i++) g.passo(1 / 120, 1); // já aparece assentado
    st.cobra = cobraAlvo(); st.bx = balamX();
  }
  // casas por onde a pedra pode passar, segundo o motor
  function region(cheia) {
    const s = G.state; g.aberto.fill(0); g.pedra.fill(0);
    for (const [x, y] of LR.monteRegion(s)) { g.aberto[y * 8 + x] = 1; if (s.grid[y][x]) { g.pedra[y * 8 + x] = 1; if (cheia) for (let k = 0; k < 11; k++) g.novo(x + 0.18 + (k % 4) * 0.21, y + 0.2 + Math.floor(k / 4) * 0.28, null, 1); } }
  }
  function onMonte(ev) {
    region(); g.saindo = false; g.saida.fill(0); g.comporta = false; g.alvoPoco = Math.round(ev.stock * L.gw); g.acorda();
    G.Sound.play('pebbles', Math.min(1, 0.35 + ev.add.length / 14)); if (ev.add.length > 5) { G.addShake(0.12); st.gosta = 0.9; }
    return G.wait(ev.add.some((c) => c.y === 7) ? 0.34 : 0.14);
  }
  function onOut(ev) {
    st.espera = null; for (const c of ev.items) { g.aberto[c.y * 8 + c.x] = 1; if (c.y === 7) g.saida[c.x] = 1; }
    g.pedra.fill(0); g.saindo = true; g.alvoPoco = Math.round(ev.stock * L.gw); g.acorda();
    G.Sound.play('pebbles', 1.6); G.buzz([18, 40, 18]); G.addShake(0.3); st.treme = 1;
    for (const c of ev.items) if (c.y === 7) { const X = L.ox + (c.x + 0.5) * L.cs, Y = L.oy + 8.2 * L.cs; poeira(X, Y, 12); faiscas(X, Y, 7); }
    if (ev.left > 0) { st.vibra = 1.6; st.gosta = 0; pula(3); fala('good', 1.3); }
    return new Promise((r) => { st.espera = { de: st.t, ate: st.t + (ev.stock ? 2.3 : 3.4), seca: !ev.stock, n: g.noTab, fim: () => {
      g.some(ev.stock ? (i) => g.emb[i] === 1 && g.y[i] < 8 : () => true); // na última saída não fica pedrinha para trás
      g.saindo = false; g.saida.fill(0); if (ev.stock) { g.comporta = true; g.aberto.fill(0); } r(); } }; });
  }
  function onGems(ev) { // casa vazia ganha joia nova: ela cresce no lugar
    const p = []; for (const [x, y] of ev.cells) { const q = G.state.grid[y][x], v = G.V(q, x, y); v.s = 0; p.push(G.tween(v, { s: 1 }, 0.28, 'back', Math.random() * 0.12)); }
    G.Sound.play('create'); region(); return Promise.all(p);
  }
  function onCede(ev) { G.Sound.play('rock'); G.addShake(0.5); for (const [x, y] of ev.cells) poeira(G.ox + (x + 0.5) * G.cs, G.oy + (y + 0.5) * G.cs, 8); return G.wait(0.22); }
  function assentou() { if (!ativo() || !g) return; region(); g.comporta = false; g.acorda(); }
  const pula = (n) => { if (st.fase === 'jogo') { st.pulos = n; if (st.pulo <= 0) st.pulo = 0.001; } };
  function fala(k, t) { if (st.fase !== 'pego') st.fala = { txt: T(k), t: 0, dur: t || 2 }; }
  // poeira dourada e faíscas: pouca, macia, e menos ainda em aparelho fraco
  const cabePo = (n) => Math.max(0, Math.min(n, (G.LITE ? 24 : 64) - st.po.length));
  function poeira(x, y, n) { if (G.calm()) return; for (let i = cabePo(n); i > 0; i--) { const a = Math.random() * 6.28, v = (0.3 + Math.random() * 0.8) * L.cs * 1.7; st.po.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55 - L.cs * 0.7, t: 0, d: 0.5 + Math.random() * 0.5, r: L.cs * (0.16 + Math.random() * 0.2), g: -0.5, n: tema().po }); } }
  function faiscas(x, y, n) { if (G.calm()) return; for (let i = cabePo(n); i > 0; i--) { const a = -Math.PI * Math.random(), v = (1.2 + Math.random() * 2.4) * L.cs; st.po.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, d: 0.35 + Math.random() * 0.4, r: L.cs * (0.05 + Math.random() * 0.05), g: 9, n: 'faisca' }); } }
  function toque() { if (st && st.dica) { st.dica = false; if (el) el.querySelector('.bl-dica').hidden = true; } }

  function update(dt) {
    if (!ativo() || !st || !L || !g) return;
    st.t += dt; const s = G.state, restam = s.moves, jogo = st.fase === 'jogo';
    g.passo(dt, G.LITE ? 4 : 6);
    // comporta: fecha quando já saiu o que tinha de sair do poço
    if (g.saindo && !g.comporta && g.alvoPoco > 0 && g.noPoco <= g.alvoPoco) g.comporta = true;
    st.laje += clamp((g.comporta ? 1 : 0) - st.laje, -dt * 9, dt * 9);
    const e = st.espera; if (e && st.t - e.de > 0.3 && ((g.noTab < (e.seca ? 1 : 7) && (!e.seca || g.noPoco < 1)) || st.t > e.ate)) { st.espera = null; e.fim(); }
    for (let k = 0; k < 64; k++) { const p = s.grid[k >> 3][k & 7], a = !p || p.kind === 'pebble' ? 1 : 0; st.escav[k] = clamp(st.escav[k] + (a ? dt / 0.12 : -dt / 0.26), 0, 1); }
    for (let x = 0; x < 8; x++) st.boca[x] = clamp(st.boca[x] + (g.saida[x] ? dt / 0.12 : -dt / 0.35), 0, 1);
    // contador desce junto com as pedras
    const left = LR.monteLeft(s); if (st.conta !== left) { st.conta = Math.max(left, st.conta - Math.max(dt * 34, (st.conta - left) * dt * 3)); paint(); }
    st.treme = Math.max(0, st.treme - dt * 1.4);
    // serpente: arranca e para com maciez, como mola sem balanço; a ondulação acelera quando ela anda
    const viva = !G.calm(), h = Math.min(dt, 0.034), K = L.caminho;
    if (jogo) { const al = cobraAlvo(), w = 3.9; st.cobraV += ((al - st.cobra) * w * w - 2 * w * st.cobraV) * h; st.cobra += st.cobraV * h; }
    const v = dt > 0 && st.cobra0 != null ? Math.abs(st.cobra - st.cobra0) / dt : 0; st.cobra0 = st.cobra;
    st.rasteja += (clamp(v / (L.cs * 1.5), 0, 1) - st.rasteja) * (1 - Math.exp(-dt * 6)); st.ondula += dt * (1.5 + 3.4 * st.rasteja);
    const bravo = st.fase === 'pego' || jogo && restam <= CFG.aperto && (st.brava > 0 || Math.cos(K.at(st.cobra)[2]) < 0.35); st.brava = clamp(st.brava + (bravo ? dt : -dt) / 0.22, 0, 1);
    if (st.bote < 1) st.bote = Math.min(1, st.bote + dt / 0.5); // no aperto ela dá investidas curtas; o Balam se encolhe junto
    if (jogo && viva && st.brava === 1 && (st.boteT -= dt) <= 0) { st.bote = 0; st.boteT = 1.9 + Math.random() * 1.3; st.susto = Math.max(st.susto, 0.92); }
    // Balam
    const perto = jogo ? clamp((st.cobra - K.ini) / (K.camara - K.ini), 0, 2) : 0, q = clamp((perto - 0.42) / 0.53, 0, 1), x0 = st.bx;
    st.tens += ((jogo && restam <= CFG.aperto ? 1 : suave(q)) - st.tens) * (1 - Math.exp(-dt * 3.2));
    st.susto = Math.max(0, st.susto - dt / 0.5); st.gosta = Math.max(0, st.gosta - dt); st.vibra = Math.max(0, st.vibra - dt);
    if (jogo) {
      if (st.jog !== restam) { if (st.jog != null && perto > 0.45) st.susto = 1; st.jog = restam; } // cada jogada com ela por perto dá um susto
      st.humor = restam <= CFG.aperto ? 'panico' : perto > 0.45 ? 'medo' : 'calmo';
      st.acaoT -= dt;
      if (st.acaoT <= 0) {
        const c = st.humor === 'calmo' ? ['parado', 'aceno', 'ombro', 'passeia', 'empurra'] : ['parado', 'empurra', 'parado', 'aceno']; st.acaoN = ((st.acaoN || 0) + 1) % c.length; st.acao = c[st.acaoN];
        st.acaoT = { empurra: 1.6, aceno: 1.8, ombro: 2.2, passeia: 2.4, parado: st.humor === 'calmo' ? 1.8 : 2.1 }[st.acao];
        if (st.acao === 'aceno' && !st.fala) fala(st.humor === 'panico' ? 'hurry' : 'help', 1.6); if (st.acao === 'passeia') st.alvoX = balamX() + Math.random() * Math.max(0, (L.xr - L.xl) * 0.42);
      }
      const casa = balamX() - L.cs * 0.18 * st.tens, ax = st.acao === 'empurra' ? L.xl + L.cs * 0.7 : st.acao === 'passeia' ? st.alvoX : casa, dx = ax - st.bx, passo = L.cs * (st.humor === 'calmo' ? 1.3 : 2.4) * dt; // com medo, recua para perto da porta
      st.anda = Math.abs(dx) > 1.5 && st.vibra <= 0; if (st.anda || Math.abs(dx) <= 1.5) st.bx += clamp(dx, -passo, passo);
    }
    // para onde ele olha: a serpente, quase sempre; de vez em quando o poço
    const [cx, cy] = K.at(st.cobra), poco = jogo && st.tens < 0.6 && Math.sin(st.t * 0.63) > 0.45 || g.saindo, ox = poco ? L.ox + L.cs : cx, oy = poco ? L.y5 : cy, bx = ox - st.bx, by = oy - (L.y5 - L.hc * 0.6), bd = Math.hypot(bx, by) || 1, lm = 1 - Math.exp(-dt * 5.5);
    st.mira[0] += (bx / bd * (st.fase === 'salvo' ? 0 : 1) - st.mira[0]) * lm; st.mira[1] += (by / bd * (st.fase === 'salvo' ? 0 : 1) - st.mira[1]) * lm;
    st.vel = dt > 0 ? mix(st.vel, (st.bx - x0) / dt / L.cs * 6 * Math.sign(st.face || 1), 0.25) : 0; mexe(dt);
    if (st.pulo > 0) { st.pulo += dt / 0.36; if (st.pulo >= 1) { st.pulos--; st.pulo = st.pulos > 0 ? 0.001 : 0; if (st.pulos <= 0) st.pulo = 0; } }
    st.puloH = st.pulo > 0 ? Math.sin(Math.PI * clamp((st.pulo - 0.12) / 0.8, 0, 1)) * Math.min(L.cs * 0.42, L.hc * 0.12) : 0;
    if (st.fala && (st.fala.t += dt) > st.fala.dur) st.fala = null;
    // poeira: onde a pedra bate e onde ela escapa
    for (let i = st.po.length - 1; i >= 0; i--) { const p = st.po[i], f = Math.exp(-dt * 3.4); p.t += dt; if (p.t > p.d) { st.po.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy = p.vy * f + p.g * L.cs * dt; }
    if (viva) { for (let i = 0; i < g.choques.length; i += 2) if (st.po.length < (G.LITE ? 14 : 46)) st.po.push({ x: L.ox + g.choques[i] * L.cs, y: L.oy + g.choques[i + 1] * L.cs, vx: (Math.random() - 0.5) * L.cs * 0.8, vy: -L.cs * 0.35, t: 0, d: 0.45, r: L.cs * 0.17, g: -0.3, n: tema().po }); }
    g.choques.length = 0;
    if (g.saindo && viva && g.noTab > 3) for (let x = 0; x < 8; x++) if (g.saida[x] && Math.random() < dt * 26 && st.po.length < (G.LITE ? 18 : 56)) { const X = L.ox + (x + 0.1 + Math.random() * 0.8) * L.cs, Y = L.oy + 8.15 * L.cs; st.po.push({ x: X, y: Y, vx: (Math.random() - 0.5) * L.cs * 1.6, vy: L.cs * (0.2 + Math.random() * 0.9), t: 0, d: 0.7, r: L.cs * (0.2 + Math.random() * 0.16), g: -1.2, n: tema().po }); if (Math.random() < 0.3) faiscas(X, Y, 1); }
  }

  // ---------- desenho ----------
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  // faixa de pedra com filete de ouro (a mesma da moldura do tabuleiro) por fora da linha A→B; o lado de dentro fica à direita de quem anda
  function faixa(c, ax, ay, bx, by, sobra) {
    const len = Math.hypot(bx - ax, by - ay) + (sobra || 0) * 2, b = L.band, i = im.faixa; if (len < 1) return;
    c.save(); c.translate(ax, ay); c.rotate(Math.atan2(by - ay, bx - ax)); c.translate(-(sobra || 0), 0);
    if (ok(i)) { const e = i.naturalHeight / b, larg = i.naturalWidth / e; for (let x = 0; x < len; x += larg) { const w = Math.min(larg, len - x); c.drawImage(i, 0, 0, w * e, i.naturalHeight, x, -b, w + 0.4, b); } }
    else { c.fillStyle = '#b9ab8c'; c.fillRect(0, -b, len, b); c.fillStyle = '#d9b25a'; c.fillRect(0, -2, len, 2); }
    c.restore();
  }
  function no(c, x, y, k) { const t = L.band * (k || 2.1); if (ok(im.canto)) c.drawImage(im.canto, x - t / 2, y - t / 2, t, t); }
  const poli = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  function fazCena() {
    const { W, ox, oy, cs, band, xp, xl, xr, y0, y1, y2, y3, y4, y5, hp, gap, dpr, N, fora } = L;
    cena = tela(W * dpr, (oy + 2) * dpr); const c = cena.getContext('2d'); c.scale(dpr, dpr); c.imageSmoothingQuality = 'high';
    // sombra solta atrás da construção
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = cs * 0.5 * dpr; c.fillStyle = '#12100c'; c.fillRect(ox - band, -20, N * cs + 2 * band, oy + 20); poli(c, L.s); c.fill(); c.restore();
    // corredor e câmara: salão do templo ao fundo, escurecido
    c.save(); poli(c, L.s); c.clip(); c.fillStyle = '#2a2118'; c.fillRect(0, 0, W, oy);
    if (ok(im.camara)) {
      const i = im.camara, w = xr - xl, h = y5 - y4, e = Math.max(w / i.naturalWidth, h / i.naturalHeight); // câmara
      c.drawImage(i, xl + w / 2 - i.naturalWidth * e / 2, y4 + h - i.naturalHeight * e, i.naturalWidth * e, i.naturalHeight * e);
      c.fillStyle = 'rgba(24,14,6,.34)'; c.fillRect(xl, y4, w, h);
    }
    for (const [a, b] of [[y0, y1], [y1, y2], [y2, y3], [y3, y4]]) { // pedras do corredor
      if (ok(im.poco)) { const i = im.poco, t = cs * 2.2; c.globalAlpha = 1; for (let x = xl; x < fora; x += t) c.drawImage(i, 0, 0, 120, 120 * (b - a) / t, x, a, t + 0.5, b - a); }
    }
    c.fillStyle = 'rgba(196,142,82,.26)'; c.fillRect(xl, y0, fora - xl, y4 - y0);
    // sombra no alto e luz no chão de cada andar
    for (const [a, b, k] of [[y0, y1, 1], [y2, y3, 1], [y4, y5, 0.8]]) {
      let q = c.createLinearGradient(0, a, 0, a + cs * 0.9); q.addColorStop(0, 'rgba(0,0,0,' + 0.62 * k + ')'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(xl, a, fora - xl, cs * 0.9);
      q = c.createLinearGradient(0, b - cs * 0.5, 0, b); q.addColorStop(0, 'rgba(255,196,110,0)'); q.addColorStop(1, 'rgba(255,196,110,.2)'); c.fillStyle = q; c.fillRect(xl, b - cs * 0.5, fora - xl, cs * 0.5);
    }
    let q = c.createLinearGradient(xl, 0, xl + cs * 0.6, 0); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(xl, y0, cs * 0.6, y5 - y0);
    q = c.createLinearGradient(xr - cs * 0.6, 0, xr, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = q; c.fillRect(xr - cs * 0.6, y2, cs * 0.6, y5 - y2);
    c.restore();
    // poço
    c.save(); c.beginPath(); c.rect(ox, -4, N * cs, oy + 6); c.clip(); c.fillStyle = '#241c14'; c.fillRect(ox, -4, N * cs, oy + 6);
    if (ok(im.poco)) { const i = im.poco, w = N * cs, h = w * i.naturalHeight / i.naturalWidth; for (let y = oy; y > 0; y -= h) c.drawImage(i, ox, y - h, w, h); }
    c.fillStyle = 'rgba(206,150,90,.24)'; c.fillRect(ox, 0, N * cs, oy);
    if (ok(im.porta)) { const h = cs * 2.75, w = h * im.porta.naturalWidth / im.porta.naturalHeight; c.save(); c.shadowColor = 'rgba(120,255,190,.55)'; c.shadowBlur = cs * 0.5 * dpr; c.drawImage(im.porta, portaX() - w / 2, y5 - h + cs * 0.06, w, h); c.restore(); }
    q = c.createLinearGradient(0, 0, 0, oy * 0.7); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(ox, 0, N * cs, oy * 0.7);
    c.restore();
    // vão da porta entre a câmara e o poço
    c.fillStyle = '#17100a'; c.fillRect(xp - 1, y5 - hp, xl - xp + 2, hp + 1);
    // miolo dos divisores
    c.fillStyle = '#8d8064'; c.fillRect(xl + gap + band, y1 + band - 1, fora, 2); c.fillRect(xl - band, y3 + band - 1, xr - gap - xl, 2);
    // molduras
    faixa(c, ox, oy, ox, -10); faixa(c, xp, -10, xp, y5 - hp);
    faixa(c, xl, y0, fora, y0, band); faixa(c, fora, y1, xl + gap, y1); faixa(c, xl + gap, y2, xr, y2, band); faixa(c, xr, y2, xr, y5);
    faixa(c, xl, y5 - hp, xl, y0); faixa(c, xl, y4, xr - gap, y4); faixa(c, xr - gap, y3, xl, y3);
    faixa(c, xl + gap, y1, xl + gap, y2); faixa(c, xr - gap, y4, xr - gap, y3);
    c.save(); c.translate(0, 0); faixa(c, xp - 1, y5 - hp, xl + 1, y5 - hp); c.restore();
    no(c, xl + gap + band * 0.8, y1 + band, 2.7); no(c, xr - gap - band * 0.8, y3 + band, 2.7); no(c, xr + band / 2, y2 - band / 2); no(c, xl - band, y0 - band / 2, 2.6);
  }
  const portaX = () => L.ox + L.cs * 1.2;
  // folha das pedrinhas no tamanho exato do aparelho: uma coluna por giro, com a luz sempre do mesmo lado
  const FOLGA = 1.36 * 1.06; // o azulejo guarda também a sombra da pedra
  function fazAtlas() {
    const M = tema(), i = M.folha && ok(im.graos) ? im.graos : im.pedras, d = clamp(Math.ceil(2 * 0.145 * FOLGA * L.cs * L.dpr), 12, 64);
    atlas = tela(d * M.giros, d * M.tipos); atlas.d = d; atlas.M = M; const c = atlas.getContext('2d'); c.imageSmoothingQuality = 'high';
    if (ok(i)) { c.drawImage(i, 0, 0, atlas.width, atlas.height); if (!M.folha && M.tinta) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = M.tinta; c.fillRect(0, 0, atlas.width, atlas.height); } }
    else for (let l = 0; l < M.tipos; l++) for (let k = 0; k < M.giros; k++) { c.fillStyle = ['#d8c19a', '#b98a5c', '#a59a86'][l % 3]; c.beginPath(); c.arc((k + 0.5) * d, (l + 0.5) * d, d * 0.35, 0, 7); c.fill(); }
  }
  function fundo(c) { if (!L || !st) return; if (!cena || cena.velha) fazCena(); c.drawImage(cena, 0, 0, L.W, cena.height / L.dpr); }

  function desenhaGraos(c) {
    if (!atlas) fazAtlas();
    const { ox, oy, cs } = L, d = atlas.d, nG = atlas.M.giros, x = g.x, y = g.y, px = g.px, py = g.py, r = g.r, b = 1 - g.alfa, z = 2 * FOLGA * cs; // b: quanto falta para o próximo passo da física
    for (let i = 0; i < g.n; i++) {
      const a = g.alvo[i], t = (a ? Math.min(1, r[i] / (a * 0.76)) * a : r[i]) * z, X = ox + (x[i] - (x[i] - px[i]) * b) * cs, Y = oy + (y[i] - (y[i] - py[i]) * b) * cs;
      if (Y < -t) continue;
      const v = ((Math.round(g.giro[i] / 6.2832 * nG) % nG) + nG) % nG;
      c.drawImage(atlas, v * d, g.cara[i] * d, d, d, X - t / 2, Y - t / 2, t, t);
    }
  }
  let bordas = null;
  function sombraBorda(c, x, y, lado, a) {
    const { cs, ox, oy } = L, t = cs * 0.24;
    if (!bordas) { bordas = [0, 1, 2, 3].map((k) => { const v = tela(32, 32), q = v.getContext('2d'), l = k === 0 ? q.createLinearGradient(0, 0, 0, 32) : k === 1 ? q.createLinearGradient(0, 32, 0, 0) : k === 2 ? q.createLinearGradient(0, 0, 32, 0) : q.createLinearGradient(32, 0, 0, 0); l.addColorStop(0, 'rgba(8,4,0,.72)'); l.addColorStop(1, 'rgba(8,4,0,0)'); q.fillStyle = l; q.fillRect(0, 0, 32, 32); return v; }); }
    c.globalAlpha = a; const X = ox + x * cs, Y = oy + y * cs;
    if (lado === 0) c.drawImage(bordas[0], X, Y, cs, t * 1.3); else if (lado === 1) c.drawImage(bordas[1], X, Y + cs - t, cs, t); else if (lado === 2) c.drawImage(bordas[2], X, Y, t, cs); else c.drawImage(bordas[3], X + cs - t, Y, t, cs);
    c.globalAlpha = 1;
  }
  function pedras(c) {
    if (!L || !st || !g) return;
    const { ox, oy, cs, band, N, y5, xp, xl, hp } = L, E = st.escav;
    for (let k = 0; k < 64; k++) if (E[k] > 0.01) { c.globalAlpha = E[k] * 0.86; c.fillStyle = '#17100a'; c.fillRect(ox + (k & 7) * cs, oy + (k >> 3) * cs, cs + 0.5, cs + 0.5); }
    c.globalAlpha = 1;
    for (let x = 0; x < 8; x++) if (st.boca[x] > 0.01) { c.globalAlpha = st.boca[x]; c.fillStyle = '#17100a'; c.fillRect(ox + x * cs, oy + 8 * cs - 1, cs, band + 3); c.globalAlpha = 1; }
    c.fillStyle = '#17100a'; c.fillRect(ox, y5, N * cs, band + 1); // garganta entre o poço e o tabuleiro
    desenhaGraos(c);
    for (let k = 0; k < 64; k++) if (E[k] > 0.01) { // joias em volta projetam sombra no buraco
      const x = k & 7, y = k >> 3, v = (a, b) => (a < 0 || a > 7 || b > 7 ? 0 : b < 0 ? (a < N ? 1 : 0) : E[b * 8 + a]);
      for (const [l, a, b] of [[0, x, y - 1], [1, x, y + 1], [2, x - 1, y], [3, x + 1, y]]) { const f = E[k] * (1 - v(a, b)); if (f > 0.02) sombraBorda(c, x, y, l, f); }
    }
    let q = c.createLinearGradient(ox, 0, ox + N * cs, 0); q.addColorStop(0, 'rgba(20,8,0,.34)'); q.addColorStop(0.13, 'rgba(20,8,0,0)'); q.addColorStop(0.87, 'rgba(20,8,0,0)'); q.addColorStop(1, 'rgba(20,8,0,.34)'); c.fillStyle = q; c.fillRect(ox, 0, N * cs, y5);
    if (st.laje > 0.01) { // laje que segura o poço enquanto as joias voltam
      const w = N * cs * suave(st.laje), h = Math.max(4, cs * 0.17), y = oy - cs * 0.1 - h * 0.1; ouro(c, ox + N * cs - w, y, w, h);
    }
    cobra(c); porta(c); balam(c);
    for (const p of st.po) { const k = p.t / p.d, f = p.n === 'faisca' && p.g > 1, r = p.r * (f ? 1.6 - k : 0.7 + k * 1.3); c.globalAlpha = f ? 1 - k * k : 0.8 * Math.min(1, k * 7) * (1 - k); c.drawImage(luz(p.n), p.x - r, p.y - r, r * 2, r * 2); }
    c.globalAlpha = 1;
  }
  function ouro(c, x, y, w, h) {
    if (w < 1) return; const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#fff0b8'); q.addColorStop(0.3, '#eebf55'); q.addColorStop(1, '#8a5a1c');
    c.fillStyle = q; c.fillRect(x, y, w, h); c.strokeStyle = '#4a2b0c'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function porta(c) { // em pé fecha a câmara; na vitória tomba para a esquerda e vira ponte sobre o poço
    const { xp, xl, y5, hp, N, cs, band } = L, k = st.porta, esp = (xl - xp) * 0.8, alt = mix(hp - 1, N * cs + band, clamp(k, 0, 1)), treme = st.acao === 'empurra' && st.fase === 'jogo' && !G.calm() ? Math.sin(st.t * 38) * 0.8 * Math.max(0, Math.sin(st.t * 8)) : 0;
    c.save(); c.translate(xp + (xl - xp) / 2 + treme, y5); c.rotate(-Math.PI / 2 * k); c.translate(0, mix(0, esp * 0.5, clamp(k, 0, 1)));
    const e = mix(esp, esp * 0.75, clamp(k, 0, 1)), q = c.createLinearGradient(-e / 2, 0, e / 2, 0); q.addColorStop(0, '#8a5a1c'); q.addColorStop(0.35, '#ffe08a'); q.addColorStop(0.6, '#e6ad43'); q.addColorStop(1, '#7a4a14');
    c.fillStyle = q; c.fillRect(-e / 2, -alt, e, alt); c.strokeStyle = '#3d2308'; c.lineWidth = 1.5; c.strokeRect(-e / 2, -alt, e, alt);
    c.fillStyle = '#19b3a0'; c.strokeStyle = '#3d2308'; c.lineWidth = 1; for (const f of [0.22, 0.5, 0.78]) { c.beginPath(); c.arc(0, -alt * f, e * 0.24, 0, 7); c.fill(); c.stroke(); }
    c.restore();
  }
  // folhas da serpente já no tamanho exato da tela: desenho mais nítido e mais leve
  let pele = null;
  function fazPele() {
    const H = L.caminho.esp, e = H * 1.26 / 292, k = e * L.dpr, PW = 308, i = im.corpo;
    const corta = (img, x, y, w, h, z, sobra) => { const c = tela((w + (sobra || 0)) * z, h * z), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(img, x, y, w, h, 0, 0, w * z, h * z); if (sobra) q.drawImage(img, x, y, sobra, h, w * z, 0, sobra * z, h * z); return c; };
    pele = { H, e, k, PW, dpr: L.dpr, tubo: corta(i, 0, 0, PW, 292, k, 44), pena: corta(i, PW + 4, 0, 204, 292, k), aro: corta(i, PW + 212, 0, 216, 292, k) };
    for (const [n, img, q] of [['cab', im.cabeca, 1.24], ['bote', im.bote, 1.32]]) if (ok(img)) { const z = H * q / img.naturalHeight; pele[n] = corta(img, 0, 0, img.naturalWidth, img.naturalHeight, z * L.dpr); pele[n].e = z; pele[n].w = img.naturalWidth; pele[n].h = img.naturalHeight; }
  }
  // A serpente é um tubo contínuo: pele, penas e anéis saem em fatias finas que seguem o caminho, então a curva não tem quina.
  function cobra(c) {
    if (!ok(im.corpo) || !ok(im.cabeca)) return;
    const K = L.caminho, H = K.esp, t = st.t, viva = !G.calm(), fim = st.fase === 'pego';
    if (!pele || pele.H !== H || pele.dpr !== L.dpr) fazPele();
    const S = st.cobra + (viva && !fim ? Math.sin(t * 1.05) * H * 0.07 + Math.sin(Math.PI * clamp(st.bote, 0, 1)) * H * 0.34 : 0), kw = 1.5 / L.cs, amp = H * (0.055 + 0.03 * st.rasteja), fase = st.ondula;
    // ponto do corpo: caminho + ondulação que corre da cabeça para o rabo; a cabeça ondula menos
    const pos = (s) => { const p = K.at(s), A = viva ? amp * clamp((S - s) / (H * 1.6), 0.15, 1) : 0, f = s * kw + fase, o = A * Math.sin(f); return [p[0] - Math.sin(p[2]) * o, p[1] + Math.cos(p[2]) * o, p[2] + Math.atan(A * kw * Math.cos(f))]; };
    const gordo = (s) => (viva ? 1 + 0.022 * Math.sin(t * 2.3 + (S - s) / H * 0.8) : 1), dif = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    c.save(); poli(c, L.s); c.clip();
    const M = c.getTransform(), meia = H * 0.5;
    // fatia de `img` (colunas u..u+du, na escala z) centrada em s, com ds de comprimento no caminho
    const fatia = (img, u, du, z, s, ds, alt, abre) => { const p = pos(s); if (p[0] > L.W + H * 1.5) return; const a = Math.cos(p[2]), b = Math.sin(p[2]), w = ds * (1 + abre * meia) + 0.9, h = alt * gordo(s);
      c.setTransform(M.a * a + M.c * b, M.b * a + M.d * b, -M.a * b + M.c * a, -M.b * b + M.d * a, M.a * p[0] + M.c * p[1] + M.e, M.b * p[0] + M.d * p[1] + M.f);
      const x0 = Math.max(0, u * z), x1 = Math.min(img.width, (u + du) * z); if (x1 > x0) c.drawImage(img, x0, 0, x1 - x0, img.height, -w / 2, -h / 2, w, h); };
    // peça comprida (penas, anel): quantas fatias a curva pedir
    const peca = (img, w0, z, sa, sb, alt) => { const a = pos(sa), b = pos((sa + sb) / 2), d = pos(sb), giro = dif(a[2], b[2]) + dif(b[2], d[2]), n = clamp(Math.ceil(giro / 0.075), 2, 16), ds = (sb - sa) / n; for (let i = 0; i < n; i++) fatia(img, w0 * i / n, w0 / n, z, sa + ds * (i + 0.5), ds, alt, giro / Math.max(1, sb - sa)); };
    const alt = H * 1.26, P = pele, ini = Math.max(2, S - 19 * L.cs), pesc = S - H * 0.3;
    // sombra no chão do corredor
    c.beginPath(); let on = 0; for (let s = ini; s < pesc; s += 9) { const p = pos(s); if (p[0] > L.W + H * 2) continue; if (on) c.lineTo(p[0], p[1] + H * 0.13); else { c.moveTo(p[0], p[1] + H * 0.13); on = 1; } } c.lineWidth = H * 0.92; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,4,0,.34)'; c.stroke();
    // pele de escamas, sem emenda
    for (let s = ini; s < pesc;) { const a = pos(s), b = pos(s + 7), g = dif(a[2], b[2]), ds = Math.min(g > 0.05 ? 3.5 : 7, pesc - s + 1); if (a[0] < L.W + H * 1.5) { let u = ((s - S) / P.e) % P.PW; if (u < 0) u += P.PW; fatia(P.tubo, u, ds / P.e, P.k, s + ds / 2, ds, alt, g / 7); } s += ds; }
    // penas e anéis de ouro, do rabo para a cabeça; os anéis se apertam e abrem de leve quando ela rasteja
    const passo = H * 1.3, n = Math.ceil(19 * L.cs / passo);
    for (let i = n; i >= 1; i--) {
      const s = S - H * 0.1 - i * passo + (viva ? Math.sin(t * 2.6 - i * 0.9) * H * (0.02 + 0.05 * st.rasteja) : 0); if (s - H * 1.2 < 2) continue; if (K.at(s - H)[0] > L.W + H * 2) continue;
      const curva = clamp(dif(K.at(s - H * 1.1)[2], K.at(s)[2]) / 0.9, 0, 1), raiz = s - 84 * P.e, pena = 204 * P.e * mix(0.86, 1, curva); // na reta as penas são 14% mais curtas: a placa e a runa aparecem
      peca(P.pena, 204, P.k, raiz - pena, raiz, alt); peca(P.aro, 216, P.k, s - 99 * P.e, s + 117 * P.e, alt);
    }
    // cabeça: a gola de penas acompanha o corpo e o crânio aponta para onde ela vai
    const q = pos(S), mira = K.at(S + H * 0.4)[2], a = mira + (viva ? Math.sin(t * 1.35) * 0.055 + Math.sin(t * 2.9) * 0.02 : 0), v = st.brava;
    for (const [img, al] of [[P.cab, v < 0.6 ? 1 : 0], [P.bote, clamp((v - 0.35) / 0.25, 0, 1)]]) {
      if (!img || al < 0.01) continue; const bote = img === P.bote, z = img.e, w = img.w, h = img.h * z, anc = w * 0.68, jun = bote ? 236 : 246, vira = bote ? st.vira2 : 1; c.globalAlpha = al;
      peca(img, jun, L.dpr * z, S - anc * z, S - (anc - jun) * z, h);
      const resp = (viva ? 1 + 0.02 * Math.sin(t * 2.3) : 1) + 0.1 * Math.sin(Math.PI * v), boca = bote && viva ? 1 + 0.05 * Math.sin(t * 5.2) + 0.1 * Math.sin(Math.PI * clamp(st.bote, 0, 1)) : 1, ab = Math.cos(a), sb = Math.sin(a);
      c.setTransform(M.a * ab + M.c * sb, M.b * ab + M.d * sb, -M.a * sb + M.c * ab, -M.b * sb + M.d * ab, M.a * q[0] + M.c * q[1] + M.e, M.b * q[0] + M.d * q[1] + M.f); c.scale(resp, resp * boca * vira);
      const frente2 = (w - anc) * z;
      const linguada = () => { const f = (t + (bote ? 0.6 : 0)) % (bote ? 1.7 : 2.7), d = 0.62; if (f < d) lingua(c, bote ? (0.8 * w - anc) * z : frente2 * 0.9, bote ? h * 0.14 : 0, Math.sin(f / d * Math.PI) * H * (bote ? 0.78 : 0.55), t, H); };
      if (viva && !bote) linguada();
      const cj = (jun - 12) * z * L.dpr; c.drawImage(img, cj, 0, img.width - cj, img.height, (jun - 12 - anc) * z, -h / 2, (w - jun + 12) * z, h); if (viva && bote && al === 1) linguada();
      // olhos: brilho que pulsa e piscada
      const olhos = bote ? [[0.761, 0.289, 1]] : [[0.786, 0.245, 1], [0.786, 0.728, -1]], pisca = viva ? clamp(1 - Math.abs((t % 4.3) - 0.12) / 0.11, 0, 1) : 0;
      for (const [ex, ey] of olhos) { const X = (ex * w - anc) * z, Y = (ey - 0.5) * h, r = H * 0.2; c.globalAlpha = al * (1 - pisca) * (0.3 + (viva ? 0.16 * Math.sin(t * 3.1) : 0) + v * 0.2); c.globalCompositeOperation = 'lighter'; c.drawImage(luz('olho'), X - r, Y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = al;
        if (pisca > 0.02) { const rx = H * 0.08, ry = H * 0.055 * pisca + 0.3, gi = bote ? -0.3 : 0; c.fillStyle = '#3f7259'; c.beginPath(); c.ellipse(X, Y, rx, ry, gi, 0, 7); c.fill(); c.strokeStyle = '#1b3d31'; c.lineWidth = Math.max(0.8, H * 0.02); c.beginPath(); c.moveTo(X - rx * 0.9, Y); c.lineTo(X + rx * 0.9, Y - (bote ? rx * 0.5 : 0)); c.stroke(); } }
    }
    c.setTransform(M); c.restore();
  }
  function lingua(c, x, y, l, t, H) {
    const s = Math.sin(t * 21) * H * 0.07; c.strokeStyle = '#c92f49'; c.lineCap = 'round'; c.lineWidth = Math.max(1.6, H * 0.055); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.35, y - s, x + l * 0.66, y + s * 0.6); c.stroke();
    c.lineWidth = Math.max(1.1, H * 0.036); c.beginPath(); c.moveTo(x + l * 0.62, y + s * 0.5); c.quadraticCurveTo(x + l * 0.85, y + s, x + l, y + s * 1.2 - l * 0.2); c.moveTo(x + l * 0.62, y + s * 0.5); c.quadraticCurveTo(x + l * 0.85, y + s, x + l, y + s * 1.2 + l * 0.2); c.stroke();
  }
  // pontos de luz e poeira prontos para carimbar
  const luzes = {};
  function luz(n) {
    if (luzes[n]) return luzes[n]; const c = luzes[n] = tela(48, 48), q = c.getContext('2d'), g = q.createRadialGradient(24, 24, 0, 24, 24, 24);
    const T3 = { olho: ['rgba(255,190,255,.95)', 'rgba(226,60,255,.55)', 'rgba(190,20,230,0)'], po: ['rgba(238,206,142,.75)', 'rgba(222,178,104,.36)', 'rgba(206,150,78,0)'], faisca: ['rgba(255,250,214,1)', 'rgba(255,206,92,.85)', 'rgba(255,170,40,0)'], iris: ['rgba(255,255,255,1)', 'rgba(214,246,255,1)', 'rgba(120,214,250,0)'] }[n];
    g.addColorStop(0, T3[0]); g.addColorStop(n === 'faisca' ? 0.3 : 0.5, T3[1]); g.addColorStop(1, T3[2]); q.fillStyle = g; q.fillRect(0, 0, 48, 48);
    if (n === 'iris') { q.strokeStyle = 'rgba(96,200,244,.9)'; q.lineWidth = 3; q.beginPath(); q.arc(24, 24, 19, 0, 7); q.stroke(); }
    return c;
  }
  // ---------- Balam: boneco articulado ----------
  // Peças recortadas da arte original (trabalho/pecas.cjs). [x, y, largura, altura na folha, canto em relação ao eixo de giro]; medidas em px da arte (560 de altura).
  const PECAS = { tronco: [2,2,179,236,-110,-148], cabeca: [185,2,227,229,-120,-223], pernaE: [416,2,72,166,-46,-18], antebraco: [2,242,134,166,-16,-22], pernaD: [140,242,82,156,-26,-18], escudo: [226,242,116,154,-58,-77], acenoB: [346,242,96,124,-8.2,-104.7], pano: [446,242,59,122,-30,-11], bracoD: [509,242,41,99,-14,-16], acenoA: [2,412,84,47,-17.3,-23.8] };
  // pose neutra. ag agacha, bx quadril, tr tronco, c* cabeça, e* escudo, br/ct braço e antebraço da clava, mao troca a clava pela mão aberta (m1, m2), p* pernas,
  // ol* olhar, ab pálpebra, fz olho sorrindo, si/so sobrancelha por dentro e por fora, bk curva da boca, ba abertura, bl largura, bd dentes cerrados
  const NEUTRA = { ag: 0, bx: 0, tr: 0, cr: 0, cx: 0, cy: 0, ex: 0, ey: 0, er: 0, es: 1, br: 0, ct: 0, mao: 0, m1: 0, m2: 0, pe: 0, pd: 0, le: 0, ld: 0, olx: 0, oly: 0, ab: 1, fz: 0, si: 0, so: 0, bk: 0.1, ba: 0, bl: 1, bd: 0, pano: 0, suor: 0 };
  const JUNTAS = Object.keys(NEUTRA);
  // cada reação é uma pose-alvo; as molas em `mexe` levam o corpo até ela sem corte
  const POSES = {
    medo: (r) => ({ ag: 25 + 2.6 * r, bx: -9, tr: -0.12 + 0.012 * r, cr: 0.1, cx: 7, cy: 6, ex: 112, ey: -30 + 3 * r, er: 0.14, es: 0.95, br: -0.5 + 0.05 * r, ct: -0.7, si: 1.1, so: -0.9, ab: 1, bk: -0.8, ba: 0.62 + 0.1 * r, bl: 1.02, bd: 1, suor: 1, pe: 0.16, pd: -0.16 }),
    vibra: (r, f) => ({ ag: -2 + 5 * Math.cos(f), tr: 0.03 + 0.05 * Math.sin(f * 0.5), cr: -0.07 + 0.07 * Math.sin(f * 0.5), cy: -3, ex: -12, ey: -34 - 8 * Math.sin(f), er: -0.28, br: -2.12 + 0.34 * Math.sin(f), ct: -0.3 + 0.4 * Math.sin(f + 0.7), si: 0.55, so: 0.6, fz: 1, bk: 1, ba: 0.95, bl: 1.15, bd: 0, suor: 0, olx: 0, oly: 0, pe: 0.08, pd: -0.08 }),
    gosta: (r, f) => ({ ag: 3 + 3 * Math.cos(f), cr: -0.03 + 0.05 * Math.sin(f), br: -1.25 + 0.3 * Math.sin(f), ct: -0.95, si: 0.4, so: 0.4, bk: 1, ba: 0.45, bd: 0, ey: -8, suor: 0 }),
    aceno: (r, f) => ({ mao: 1, m1: -0.12 + 0.07 * Math.sin(f), m2: 0.36 * Math.sin(f), tr: 0.045, cr: 0.05 * Math.sin(f * 0.5), olx: 0, oly: 1, ba: 0.42, bl: 1 }),
    empurra: (r, f) => { const p = Math.max(0, Math.sin(f)); return { ag: 14, bx: -12 - 8 * p, tr: -0.17 - 0.06 * p, cr: 0.02 - 0.05 * p, cx: -4 * p, ex: -14 - 12 * p, ey: 4, er: -0.12, br: 0.28, ct: 0.12, olx: -4, ab: 0.35, si: -0.7, so: 0.1, bk: -0.35, ba: 0.3, bd: 1, pe: 0.02, pd: -0.2 }; },
    ombro: (r) => ({ br: -0.62 + 0.03 * r, ct: -1.75 + 0.05 * r, tr: 0.03, cr: 0.05, si: -0.35, so: 0.15, bk: 0.35 }),
    anda: (r, f) => ({ pe: 0.3 * Math.sin(f), pd: -0.3 * Math.sin(f), le: Math.max(0, Math.cos(f)), ld: Math.max(0, -Math.cos(f)), ag: 3 + 3.5 * Math.cos(f * 2), tr: -0.03, br: -0.2 * Math.sin(f), ct: -0.12 }),
    corre: (r, f) => ({ pe: 0.6 * Math.sin(f), pd: -0.6 * Math.sin(f), le: Math.max(0, Math.cos(f)), ld: Math.max(0, -Math.cos(f)), ag: 4 + 7 * Math.cos(f * 2), tr: 0.13, cr: -0.06 + 0.03 * Math.sin(f * 2), ex: -6, ey: -8 + 6 * Math.sin(f), br: -0.35 - 0.45 * Math.sin(f), ct: -0.75, si: 0.3, so: 0.4, bk: 1, ba: 0.7, bd: 0, suor: 0, olx: 4 }),
    pego: () => ({ ag: 12, bx: -10, tr: -0.17, cr: 0.1, cx: -5, cy: -5, ex: 118, ey: -52, er: 0.2, es: 0.95, br: -1.9, ct: 0.1, si: 1.25, so: -0.4, bk: -0.4, ba: 1, bl: 0.8, bd: 0, suor: 1, olx: 5 }),
  };
  function mexe(dt) {
    const viva = !G.calm(), P = st.P || (st.P = Object.assign({}, NEUTRA)), V = st.V || (st.V = {}), fs = st.fase, k = fs === 'jogo' ? st.tens : fs === 'pego' ? 1 : 0;
    st.fr += dt * mix(2.1, 5.2, k); st.ff += dt * (fs === 'corre' ? 15 : st.anda ? 11 : 9.5);
    const r = viva ? Math.sin(st.fr) : 0, f = viva ? st.ff : 0.9, l = viva ? (d) => Math.sin(st.fr * 0.5 + d) : () => 0, m = st.mira, A = Object.assign({}, NEUTRA);
    // espera: respira, troca o peso de perna, segue a serpente com os olhos e ajeita o escudo e a clava
    Object.assign(A, { ag: 2.5 + 2.2 * r, cy: -1.4 * (viva ? Math.sin(st.fr - 0.5) : 0), tr: 0.022 * l(0), bx: 4 * l(2.2) * 0.9, cr: 0.032 * l(0.8) + m[0] * 0.06, cx: m[0] * 3.5, olx: m[0] * 5.5, oly: m[1] * 3.4, ex: 2.5 * l(1), ey: -3 * (viva ? Math.sin(st.fr - 0.7) : 0), er: 0.055 * l(1.3), br: 0.07 * l(2.1), ct: 0.08 * l(2.9), si: -0.25, so: 0.05 });
    const vai = (o, q) => { for (const n in o) A[n] = mix(A[n], o[n], q); };
    if (k > 0) vai(POSES.medo(r), k); // o medo cresce com a chegada da serpente
    if (fs === 'jogo') {
      if (st.anda) vai(POSES.anda(r, f), 1); else if (st.acao === 'empurra' || st.acao === 'ombro' && k < 0.4) vai(POSES[st.acao](r, st.acao === 'empurra' ? st.t * (viva ? 8 : 0) : f), 1); else if (st.acao === 'aceno') { vai(POSES.aceno(r, f), 1); if (k < 0.5) vai({ bk: 0.7 }, 1); }
      if (st.susto > 0) { const e = Math.sin(Math.PI * Math.min(1, st.susto)); A.bx -= 16 * e; A.ag += 8 * e; A.tr -= 0.08 * e; A.cy += 4 * e; A.ey -= 12 * e; A.ba = Math.max(A.ba, 0.7 * e); A.bd *= 1 - e; A.si = Math.max(A.si, e); }
      if (st.gosta > 0) vai(POSES.gosta(r, st.t * 11), Math.min(1, st.gosta * 5)); if (st.vibra > 0) vai(POSES.vibra(r, st.t * 12), Math.min(1, st.vibra * 5));
    } else if (fs === 'corre') vai(POSES.corre(r, f), 1);
    else if (fs === 'pego') vai(POSES.pego(), 1);
    else { vai(POSES.vibra(r, st.t * 12), 1); if (st.aceno) { vai(POSES.aceno(r, st.t * 11), 1); vai({ fz: Math.sin(st.t * 1.7) > -0.2 ? 1 : 0, bk: 1, ba: 0.8 }, 1); } }
    A.pano = clamp(-(st.vel || 0) * 0.018 - A.tr * 0.6 + 0.05 * l(3.3), -0.3, 0.3); // o pano fica para trás quando ele anda
    const h = Math.min(dt, 0.034); for (const n of JUNTAS) { const mole = n === 'pano' ? 70 : n === 'mao' ? 260 : 190; const w = V[n] || 0; V[n] = w + ((A[n] - P[n]) * mole - w * Math.sqrt(mole) * 1.45) * h; P[n] += V[n] * h; }
    st.face += clamp((fs === 'corre' ? -1 : 1) - st.face, -dt * 13, dt * 13);
  }
  let folha = null;
  function rosto(c, P) { // olhos, sobrancelhas e boca ao vivo; origem no pescoço
    const t = st.t, viva = !G.calm(), PELE = '#b4623f', RISCO = '#1d0f0b', pisca = viva ? clamp(1 - Math.abs((t * (1 + st.tens * 0.5)) % 3.4 - 0.09) / 0.085, 0, 1) : 0;
    for (const [X, Y, a, b] of [[-17, -64.5, 21.5, 16], [53, -64.5, 16.5, 15.5]]) {
      c.save(); c.beginPath(); c.ellipse(X, Y, a, b, 0, 0, 7); c.clip(); c.fillStyle = '#bfe8fa'; c.fillRect(X - a, Y - b, a * 2, b * 2);
      const i = 34 * (1 - 0.2 * st.tens), dx = clamp(P.olx, -7, 7) * a / 21; c.drawImage(luz('iris'), X + dx - i / 2, Y + P.oly - i / 2, i, i);
      const f = Math.max(pisca, clamp(1 - P.ab, 0, 1), P.fz > 0.5 ? 1 : 0); if (f > 0.02) { c.fillStyle = PELE; c.fillRect(X - a, Y - b, a * 2, b * 2 * f); if (P.fz <= 0.5) { c.strokeStyle = RISCO; c.lineWidth = 4; c.beginPath(); c.moveTo(X - a, Y - b + b * 2 * f - 3); c.quadraticCurveTo(X, Y - b + b * 2 * f + 3, X + a, Y - b + b * 2 * f - 3); c.stroke(); } }
      c.restore();
      if (P.fz > 0.5) { c.fillStyle = PELE; c.beginPath(); c.ellipse(X, Y, a + 3.5, b + 3, 0, 0, 7); c.fill(); c.strokeStyle = RISCO; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - a * 0.8, Y + 5); c.quadraticCurveTo(X, Y - 15, X + a * 0.8, Y + 5); c.stroke(); }
    }
    c.strokeStyle = RISCO; c.lineCap = c.lineJoin = 'round';
    for (const [x0, y0, x1, y1] of [[10, -85, -41, -93], [41, -83, 75, -91]]) { const a = y0 - P.si * 13, b = y1 - P.so * 10; c.lineWidth = 10; c.beginPath(); c.moveTo(x0, a); c.quadraticCurveTo(mix(x0, x1, 0.5), Math.min(a, b) - 6 + Math.abs(a - b) * 0.25, x1, b); c.stroke(); }
    // boca: os cantos sobem com a alegria e descem com o medo; aberta mostra dentes ou língua
    const w = 17.5 * P.bl, X = 21, Y = -21, k = clamp(P.bk, -1, 1.2) * 6.5, o = clamp(P.ba, 0, 1.1) * 19, b = new Path2D(); b.moveTo(X - w, Y - k * 0.8); b.quadraticCurveTo(X, Y + k * (o > 3 ? 0.1 : 1.1), X + w, Y - k * 0.8 - 1);
    if (o < 2.4) { c.lineWidth = 4; c.stroke(b); } else {
      b.quadraticCurveTo(X + w * 0.85, Y + o * 1.12 + k * 0.4, X, Y + o * 1.05 + k * 0.5); b.quadraticCurveTo(X - w * 0.85, Y + o * 1.12 + k * 0.4, X - w, Y - k * 0.8); b.closePath(); c.fillStyle = '#4c1413'; c.fill(b); c.save(); c.clip(b);
      if (P.bd > 0.4) { c.fillStyle = '#f6eedb'; c.fillRect(X - w, Y - 9, w * 2, o + 16); c.strokeStyle = 'rgba(110,70,52,.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X - w, Y + o * 0.5 - k * 0.35); c.quadraticCurveTo(X, Y + o * 0.5 + k * 0.1, X + w, Y + o * 0.5 - k * 0.35); c.stroke(); } // dentes cerrados
      else { c.fillStyle = '#cf5a4e'; c.beginPath(); c.ellipse(X, Y + o * 1.08 + k * 0.4, w * 0.62, o * 0.42, 0, 0, 7); c.fill(); c.fillStyle = '#f8f0de'; c.fillRect(X - w, Y - 10, w * 2, 10 + o * 0.16 + Math.max(0, k) * 0.25); }
      c.restore(); c.strokeStyle = RISCO; c.lineWidth = 3.6; c.stroke(b);
    }
    if (P.suor > 0.35 && viva) for (const [x, y, d] of [[-58, -96, 0], [86, -84, 0.45]]) { const q = (t * 0.85 + d) % 1; c.globalAlpha = Math.min(1, P.suor) * Math.sin(Math.PI * q); c.fillStyle = '#bdeeff'; c.strokeStyle = '#2b6f8c'; c.lineWidth = 2; const Yg = y + q * 46; c.beginPath(); c.moveTo(x, Yg - 11); c.quadraticCurveTo(x + 9, Yg + 3, x, Yg + 6); c.quadraticCurveTo(x - 9, Yg + 3, x, Yg - 11); c.fill(); c.stroke(); c.globalAlpha = 1; }
  }
  function balam(c) {
    if (st.escuro > 0.95) return; // no escuro da derrota não sobra ponta do elmo na beira da porta
    if (st.fase === 'fora' || !ok(im.pecas)) return;
    const t = st.t, viva = !G.calm(), P = st.P || NEUTRA, al = Math.min(L.hc * 0.86, L.cs * 2.55), e = al / 546, chao = L.y5 - 1, x = st.bx + (viva && st.fase === 'jogo' ? Math.sin(t * 44) * 0.7 * st.tens : 0), y = chao - st.puloH;
    if (!folha || folha.e !== e || folha.dpr !== L.dpr) { const z = Math.min(1, e * L.dpr * 1.15), i = im.pecas; folha = tela(i.naturalWidth * z, i.naturalHeight * z); const q = folha.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, folha.width, folha.height); folha.e = e; folha.dpr = L.dpr; folha.z = z; }
    const z = folha.z, p = (n) => { const o = PECAS[n]; c.drawImage(folha, o[0] * z, o[1] * z, o[2] * z, o[3] * z, o[4], o[5], o[2], o[3]); };
    c.save(); c.globalAlpha = 0.42; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, chao, al * 0.25 * (1 - st.puloH / L.cs * 0.5), L.cs * 0.09, 0, 0, 7); c.fill(); c.restore();
    // pulo: abaixa antes de subir e amassa na chegada
    let sx = 1, sy = 1; if (viva && st.pulo > 0) { const q = st.pulo, d = q < 0.14 ? -0.07 : q > 0.88 ? -0.05 : 0.05; sy += d; sx -= d * 0.8; }
    const fx = Math.abs(st.face) < 0.12 ? 0.12 * (st.face < 0 ? -1 : 1) : st.face;
    c.save(); c.translate(x, y); c.scale(e * sx * fx, e * sy); c.translate(-160, -546);
    const corpo = () => { c.translate(166 + P.bx, 352 + P.ag); c.rotate(P.tr); }, clava = 1 - P.mao;
    // braço de trás
    c.save(); corpo();
    if (clava > 0.02) { c.save(); c.globalAlpha = clamp(clava * 1.6, 0, 1); c.translate(50, -82); c.rotate(P.br); p('bracoD'); c.translate(9, 70); c.rotate(P.ct); p('antebraco'); c.restore(); }
    if (P.mao > 0.02) { c.save(); c.globalAlpha = clamp(P.mao * 1.6, 0, 1); c.translate(38, -86); c.rotate(P.m1 + (1 - P.mao) * 0.9); p('acenoA'); c.translate(50.9, -1); c.rotate(P.m2 + (1 - P.mao) * 0.7); p('acenoB'); c.restore(); }
    c.restore();
    for (const [n, hx, g, l] of [['pernaD', 195, P.pd, P.ld], ['pernaE', 118, P.pe, P.le]]) { c.save(); c.translate(hx + P.bx, 408 + P.ag); c.rotate(Math.atan2(P.bx, 138) + g); c.scale(1, (138 - P.ag) / 138 * (1 - 0.2 * clamp(l, 0, 1))); p(n); c.restore(); }
    c.save(); corpo(); p('tronco'); c.save(); c.translate(6, 0); c.rotate(P.pano - P.tr * 0.5); p('pano'); c.restore();
    // braço do escudo: liga o ombro ao centro do escudo
    const ex = -102 + P.ex, ey = -1 + P.ey, tx = (-78 + ex) / 2 - 16, ty = (-72 + ey) / 2 + 12; c.lineCap = 'round'; for (const [w, k] of [[29, '#1c0f0b'], [23, '#a9573a']]) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(-74, -66); c.quadraticCurveTo(tx, ty, ex, ey); c.stroke(); }
    if (P.ex > 24) { c.save(); c.translate(-16 + P.cx, -124 + P.cy); c.rotate(P.cr - P.tr * 0.4); p('cabeca'); rosto(c, P); c.restore(); }
    c.save(); c.translate(ex, ey); c.rotate(P.er); c.scale(P.es, 1); p('escudo'); c.restore();
    if (P.ex <= 24) { c.save(); c.translate(-16 + P.cx, -124 + P.cy); c.rotate(P.cr - P.tr * 0.4); p('cabeca'); rosto(c, P); c.restore(); }
    c.restore(); c.restore();
    st.cab = [x, y - al * sy + P.ag * e];
  }
  // derrota: a luz da toca apaga e só ficam os olhos da serpente
  function breu(c) {
    const k = st.escuro, { xl, xr, y5, hc, cs } = L, x = mix(xl, xr, 0.52), y = y5 - hc * 0.52, a = clamp((k - 0.45) / 0.55, 0, 1), d = cs * 0.56, r = cs * 0.55;
    c.save(); poli(c, L.s); c.clip(); c.globalAlpha = k; c.fillStyle = '#0a0605'; c.fillRect(xl - cs, 0, xr - xl + cs * 2, L.H);
    for (const s of [-1, 1]) {
      c.save(); c.translate(x + s * d, y); c.rotate(s * -0.3); c.globalAlpha = a * 0.55; c.globalCompositeOperation = 'lighter'; c.drawImage(luz('olho'), -r, -r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a;
      const w = cs * 0.34, h = cs * 0.17 * a; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 2, w, 0); c.quadraticCurveTo(0, h * 2, -w, 0); c.fillStyle = '#d45bff'; c.fill(); c.beginPath(); c.ellipse(0, 0, w * 0.34, h * 0.8, 0, 0, 7); c.fillStyle = '#f4c9ff'; c.fill(); c.beginPath(); c.ellipse(0, 0, w * 0.11, h * 0.92, 0, 0, 7); c.fillStyle = '#1c0526'; c.fill(); c.restore();
    }
    c.restore();
  }
  // por cima de tudo: aperto, escuro da derrota, setas do começo e a fala
  function frente(c) {
    if (!L || !st) return; const { W, H, cs, ox, oy, N } = L, viva = !G.calm();
    if (st.fase === 'jogo' && G.state.moves <= CFG.aperto) {
      if (!vinheta) { vinheta = tela(90, 160); const q = vinheta.getContext('2d'); q.scale(1, 160 / 90); const l = q.createRadialGradient(45, 45, 26, 45, 45, 64); l.addColorStop(0, 'rgba(220,20,10,0)'); l.addColorStop(1, 'rgba(220,20,10,.85)'); q.fillStyle = l; q.fillRect(0, 0, 90, 90); }
      c.globalAlpha = 0.26 + (viva ? 0.15 * Math.sin(st.t * 5) : 0) + (CFG.aperto - G.state.moves) * 0.045; c.drawImage(vinheta, 0, 0, W, H); c.globalAlpha = 1;
    }
    if (st.escuro > 0) breu(c);
    if (st.dica && st.fase === 'jogo') for (let k = 0; k < N; k++) {
      const p = viva ? (st.t * 0.9 + k * 0.12) % 1 : 0.4, X = ox + (k + 0.5) * cs, Y = oy + (0.35 + p * 1.5) * cs, a = Math.sin(Math.PI * p), z = cs * 0.24;
      c.globalAlpha = a; c.beginPath(); c.moveTo(X - z * 0.45, Y - z * 1.3); c.lineTo(X + z * 0.45, Y - z * 1.3); c.lineTo(X + z * 0.45, Y); c.lineTo(X + z, Y); c.lineTo(X, Y + z * 1.2); c.lineTo(X - z, Y); c.lineTo(X - z * 0.45, Y); c.closePath(); c.fillStyle = '#ffd75e'; c.strokeStyle = '#5a3208'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); c.fill(); c.globalAlpha = 1;
    }
    if (st.fala && st.cab) {
      const f = st.fala, k = Math.min(1, f.t / 0.16), z = k < 1 ? 0.6 + 0.4 * suave(k) : 1, px = Math.round(clamp(cs * 0.4, 13, 24)); c.save(); c.font = '800 ' + px + 'px "Baloo 2","Switzer",sans-serif';
      const w = c.measureText(f.txt).width + px * 1.3, h = px * 1.7, X = clamp(st.cab[0] + cs * 0.5, w / 2 + 6, W - w / 2 - 6), Y = st.cab[1] - h * 0.62;
      c.globalAlpha = Math.min(1, (f.dur - f.t) / 0.2); c.translate(X, Y + h / 2); c.scale(z, z); c.translate(0, -h / 2);
      c.beginPath(); c.moveTo(clamp(st.cab[0] - X, -w / 2 + 10, w / 2 - 22) + 14, h / 2 - 2); c.lineTo(clamp(st.cab[0] - X, -w / 2 + 10, w / 2 - 22) + 3, h / 2 + px * 0.55); c.lineTo(clamp(st.cab[0] - X, -w / 2 + 10, w / 2 - 22), h / 2 - 2); c.closePath(); c.fillStyle = '#fff8e2'; c.strokeStyle = '#6b3f12'; c.lineWidth = 2.5; c.stroke(); const cauda = () => c.fill();
      const rr = h * 0.42; const cx = new Path2D(); cx.moveTo(-w / 2 + rr, -h / 2); cx.arcTo(w / 2, -h / 2, w / 2, h / 2, rr); cx.arcTo(w / 2, h / 2, -w / 2, h / 2, rr); cx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, rr); cx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, rr); cx.closePath(); c.stroke(cx); c.fill(cx); cauda();
      c.fillStyle = '#4a2407'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.txt, 0, px * 0.07); c.restore();
    }
  }

  // ---------- HUD ----------
  function painel() {
    if (!el) {
      el = document.createElement('div'); el.id = 'blPanel';
      el.innerHTML = '<div class="bl-conta"><i></i><b></b></div><div class="bl-mov"><b></b></div><button class="bl-pausa" type="button"></button><div class="bl-dica" aria-hidden="true"><span></span></div>';
      el.querySelector('.bl-pausa').onclick = () => { G.Sound.play('click'); G.openPause(); };
      document.addEventListener('pointerdown', (e) => { if (e.target && e.target.tagName === 'CANVAS') toque(); }, true);
    }
    const h = document.getElementById('hud'); if (el.parentNode !== h) h.appendChild(el);
    return el;
  }
  function paint() {
    if (!ativo() || !st) return; painel(); const s = G.state, n = Math.ceil(st.conta - 0.001), c = el.querySelector('.bl-conta b'), m = el.querySelector('.bl-mov b');
    if (c.textContent !== String(n)) c.textContent = n;
    if (m.textContent !== String(s.moves)) { m.textContent = s.moves; m.parentNode.classList.toggle('perigo', s.moves <= CFG.aperto); if (st.ultimo !== s.moves) { st.ultimo = s.moves; if (m.animate && !G.calm()) m.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); } }
    el.querySelector('.bl-conta').setAttribute('aria-label', T('left', { n })); el.querySelector('.bl-mov').setAttribute('aria-label', T('moves', { n: s.moves })); el.querySelector('.bl-pausa').setAttribute('aria-label', G.T('pause'));
  }

  // ---------- fim ----------
  async function fim(won) {
    const s = G.state, vivo = () => G.state === s && G.scene === 'play'; G.Ads.gameplay(false); G.finishRun(won ? 'win' : 'lose', won ? undefined : { reason: 'moves' });
    const moedas = won ? premio() : 0; // grava a vitória e as moedas antes da animação: fechar o app no meio não perde nem paga de novo
    toque(); st.fala = null; st.anda = false;
    if (won) await vitoria(vivo); else await derrota(vivo);
    if (vivo()) janela(won, moedas);
  }
  async function vitoria(vivo) {
    const { xl, xp, cs, ox, y5 } = L, c0 = st.cobra;
    st.fase = 'salvo'; st.humor = 'feliz'; el.classList.add('fim'); G.anim(0.9, (e) => { st.cobra = c0 - cs * 3.2 * e; }, 'inout');
    st.pulos = 2; st.pulo = 0.001; fala('good', 0.8); await G.wait(0.45); if (!vivo()) return;
    G.Sound.play('rock'); await G.anim(0.34, (e) => { st.porta = e; }, 'in'); if (!vivo()) return;
    G.addShake(0.6); G.buzz(30); poeira(ox + cs * 0.4, y5, 10); poeira(ox + cs * 2, y5, 10); faiscas(ox + cs * 1.2, y5, 8);
    G.anim(0.26, (_, p) => { st.porta = 1 - Math.sin(Math.PI * p) * 0.05; }, 'lin').then(() => { st.porta = 1; });
    await G.wait(0.14); if (!vivo()) return;
    const x0 = st.bx, x1 = portaX(); st.fase = 'corre'; await G.anim(0.95, (e) => { st.bx = mix(x0, x1, e); }, 'inout'); if (!vivo()) return;
    // livre: pula com a clava no alto e depois acena para quem jogou
    st.fase = 'salvo'; st.pulos = 3; st.pulo = 0.001; G.Sound.play('win'); G.buzz([30, 60, 30, 60, 90]); if (!G.calm()) G.winBurst(2); faiscas(x1, y5 - cs * 0.5, 10);
    await G.wait(1.05); if (!vivo()) return;
    st.aceno = 1; fala('thanks', 2.4); await G.wait(1.5);
  }
  async function derrota(vivo) {
    const c0 = st.cobra, K = L.caminho; st.fase = 'pego'; st.acao = 'parado'; st.humor = 'panico'; G.Sound.play('bad');
    await G.wait(0.25); if (!vivo()) return;
    const x0 = st.bx; G.anim(0.3, (e) => { st.bx = x0 - L.cs * 0.2 * e; }, 'out'); st.pulos = 1; st.pulo = 0.001;
    G.anim(0.42, (e) => { st.cobra = mix(c0, K.bote, e); }, 'in'); await G.wait(0.16); if (!vivo()) return;
    await G.anim(0.3, (e) => { st.escuro = e; }, 'lin'); if (!vivo()) return; // escurece antes do encontro: nada de cena feia
    G.Sound.play('lose'); G.addShake(0.6); G.buzz(40); await G.wait(0.7);
  }
  function premio() { const v = G.save.balam = G.save.balam || {}, n = v.salvo ? 0 : CFG.moedas; v.salvo = (v.salvo || 0) + 1; v.visto = 1; if (n) { G.save.coins += n; G.homeGain.coins += n; } G.persist(); return n; }
  // as moedas saem da janela e entram no saldo, no alto da tela. Se a janela fechar antes, o que faltou voa na Home (homeGain)
  async function voo(card, n) {
    const el = document.createElement('div'), fim = G.save.coins, num = (v) => v.toLocaleString(G.lang()); let falta = n;
    el.className = 'bl-voo'; el.innerHTML = '<div class="bl-saldo"><img alt="" src="assets/ui-lr/moeda.webp"><b></b></div>'; document.body.appendChild(el); document.getElementById('blPanel').classList.add('some');
    const b = el.querySelector('b'), caixa = el.firstChild, vivo = () => card.isConnected && !document.getElementById('modal').hidden && card.querySelector('.bl-premio');
    b.textContent = num(fim - n);
    const chega = (q) => { q = Math.min(falta, q); falta -= q; G.homeGain.coins = Math.max(0, G.homeGain.coins - q); b.textContent = num(fim - falta); };
    const t = setInterval(() => { if (!vivo()) { clearInterval(t); el.remove(); document.getElementById('blPanel').classList.remove('some'); } }, 60);
    if (G.calm()) { await G.wait(0.5); if (vivo()) chega(n); return; }
    await G.wait(0.55); if (!vivo()) return;
    // saem do ícone do prêmio (embaixo do texto), vão para a lateral esquerda da placa e sobem por ela: o texto fica sempre livre
    const de = card.querySelector('.bl-premio img').getBoundingClientRect(), K = 10, x0 = de.left + de.width / 2, y0 = de.top + de.height / 2;
    const linhas = [...card.querySelectorAll('h2, p')].map((o) => { const r = document.createRange(); r.selectNodeContents(o); return r.getBoundingClientRect(); });
    const xl = Math.max(14, Math.min(...linhas.map((r) => r.left)) - 24), yt = Math.max(...linhas.map((r) => r.bottom)), ym = linhas[0].top - 16;
    for (let i = 0; i < K; i++) {
      const m = new Image(); m.src = 'assets/ui-lr/moeda.webp'; m.alt = ''; m.className = 'bl-moeda'; el.appendChild(m);
      const at = (x, y, s) => 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + s + ')', p = caixa.querySelector('img').getBoundingClientRect(), x2 = p.left + p.width / 2, y2 = p.top + p.height / 2;
      const xi = xl - (i % 3) * 3, yi = Math.max(y0, yt + 17) + (i % 2) * 5, P = [[x0, yi], [xi + 16, yi], [xi, yi - 16], [xi, ym], [xi, (ym + y2) / 2], [x2, y2]], q = []; // saída, canto, subida, curva até o saldo
      const curva = (a, b, c, u) => [0, 1].map((d) => (1 - u) * (1 - u) * a[d] + 2 * (1 - u) * u * b[d] + u * u * c[d]), pts = [P[0]];
      for (let k = 0; k <= 4; k++) pts.push(curva(P[1], [xi, yi], P[2], k / 4)); pts.push(P[3]); for (let k = 1; k <= 8; k++) pts.push(curva(P[3], P[4], P[5], k / 8));
      const soma = [0]; for (let k = 1; k < pts.length; k++) soma.push(soma[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const total = soma[soma.length - 1];
      for (let k = 0; k <= 24; k++) { const u = k / 24, e = u * u * (3 - 2 * u), s = e * total; let j = 1; while (j < pts.length - 1 && soma[j] < s) j++; const f = Math.min(1, (s - soma[j - 1]) / (soma[j] - soma[j - 1] || 1)); q.push({ transform: at(mix(pts[j - 1][0], pts[j][0], f), mix(pts[j - 1][1], pts[j][1], f), 0.9 - 0.1 * e), offset: 0.12 + 0.88 * u }); }
      m.animate([{ transform: at(x0, y0, 0.3), opacity: 0, offset: 0 }, { transform: at(x0, yi, 0.9), opacity: 1, offset: 0.12 }].concat(q.map((o) => Object.assign(o, { opacity: 1 }))), { duration: 900, delay: i * 60, fill: 'both' }).onfinish = () => {
        m.remove(); if (!vivo()) return; chega(i === K - 1 ? falta : Math.floor(n / K)); if (i % 2 === 0) G.Sound.play('spark');
        caixa.animate([{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(1.1)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 150, easing: 'ease-out' });
      };
    }
  }
  function cartao(titulo, texto, extra, sim, nao, aSim, aNao, img, volta = 'blNao') { // volta: o botão que o voltar do Android aciona
    const card = G.openModal('<div class="bl-quadro"><h2>' + titulo + '</h2><img class="bl-heroi" alt="" src="' + img + '"><p>' + texto + '</p>' + extra + '</div><div class="bl-bts"><button class="bl-sim" id="blSim" type="button">' + sim + '</button><button class="bl-nao" id="blNao" type="button">' + nao + '</button></div>');
    card.classList.add('bl-card'); card.querySelector('#' + volta).dataset.volta = '1'; card.querySelector('#blSim').onclick = () => { G.Sound.play('click'); aSim(); }; card.querySelector('#blNao').onclick = () => { G.Sound.play('click'); aNao(); }; return card;
  }
  const entra = () => { G.closeModal(); G.wipe(() => G.startLevel(CFG.id)); };
  function sai() { G.abandonRun('map'); G.closeModal(); G.wipe(() => { if (volta === 'mapa') G.openMap(); else { G.openMenu(); G.openChallenges(); } }); }
  function janela(won, moedas) {
    const falta = LR.monteLeft(G.state);
    if (won) { const card = cartao(T('win'), T('wintext'), moedas ? '<div class="bl-premio"><img alt="" src="assets/ui-lr/moeda.webp"><b>+' + moedas + '</b></div>' : '', T('next'), T('again'), sai, entra, CFG.heroi.aceno, 'blSim'); if (moedas) voo(card, moedas); }
    else cartao(T('lose'), T(falta === 1 ? 'losetext1' : 'losetext', { n: falta }), '', T('retry'), T('leave'), entra, sai, CFG.heroi.calmo);
  }
  // convite opcional no caminho do mapa; não gasta vida e aparece uma vez só
  function oferta(id, teste) {
    if (!CFG.ativo) return false;
    const v = G.save.balam = G.save.balam || {}, l = G.level || {}; if (!teste && (v.visto || !Number.isInteger(id) || id < CFG.oferta || CFG.semOferta(id) || l.hard || l.weekly)) return false;
    pronto(); v.visto = 1; G.persist(); volta = 'mapa';
    cartao(T('title'), T('offer'), '<div class="bl-premio"><img alt="" src="assets/ui-lr/moeda.webp"><b>+' + CFG.moedas + '</b></div>', T('play'), T('skip'), entra, () => { G.closeModal(); G.wipe(G.openMap); }, CFG.heroi.aceno); return true;
  }
  const liberado = () => CFG.ativo && ((G.save.unlocked || 1) > CFG.oferta || !!(G.save.balam && G.save.balam.visto));
  const cartaoDesafio = () => (!liberado() ? '' : '<li class="chal chal-rescue chal-balam"><div class="chal-scene" style="background-image:url(' + ARTE.camara + ')"><img alt="" src="' + CFG.heroi.aceno + '"></div><div class="chal-txt"><b>' + T('title') + '</b><span>' + T('card') + '</span></div><div class="chal-foot"><small>' + G.T('rg.cardfoot') + '</small><button class="chal-go" type="button" data-balam="1">' + G.T('play') + '</button></div></li>');
  const abre = () => { volta = 'desafios'; pronto(); entra(); };
  const teste = (o) => { if (o) Object.assign(st, o); return st; }; // para fotos e testes
  const nota = () => st && { fase: st.fase, cobra: Math.round(st.cobra), graos: g && g.n, poco: g && g.noPoco, alvo: g && g.alvoPoco, tab: g && g.noTab, dorme: g && g.dorme, humor: st.humor, acao: st.acao, tens: +st.tens.toFixed(2), espera: !!st.espera, L: L && { cs: L.cs, ox: L.ox, oy: L.oy, hl: L.hl, hc: L.hc, gw: L.gw } };

  if (typeof window === 'undefined') return void (module.exports = { criaGraos, CFG, nivel, MATERIAIS });
  window.LRBalam = { CFG, conecta, nivel, pronto, fit, reset, onMonte, onOut, onGems, onCede, assentou, toque, paint, update, fundo, pedras, frente, fim, oferta, cartao: cartaoDesafio, abre, entra, sai, nota, teste };
})();

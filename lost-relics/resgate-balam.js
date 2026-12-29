/* Resgate do Balam: fase bônus do monte de pedrinhas (peça nativa do engine.js, `level.monte`).
   Aqui fica só a tela: poço, pedras, corredor, serpente, Balam, HUD e janelas. A regra do jogo está no engine.
   Para trocar de personagem, mude só CFG.heroi. Para mudar a dificuldade, só CFG.nivel. */
(function () {
  'use strict';
  const CFG = {
    id: 'balam',
    ativo: true,     // chave geral: false esconde o convite e o cartão em Desafios; o resto do jogo não muda
    oferta: 7,       // o convite (Jogar ou Agora não) aparece uma vez, na primeira vitória a partir desta fase
    semOferta: (id) => id % 5 === 0 || [36, 51, 71].includes(id), // fases que já têm outra janela depois da vitória
    moedas: 50,      // só na primeira vitória
    nivel: { cols: 9, rows: 10, total: 80, flow: 3, last: 3, moves: 21, colors: 5, boca: 3, material: 'pedra' }, // grade 9x10 (90 casas) para mais combinacoes e especiais; material: o que enche o poco ('pedra' | 'areia' | 'joias')
    heroi: { calmo: 'assets/balam/serio.webp', aceno: 'assets/balam/aceno.webp' },
    aperto: 5,       // com esta quantidade de jogadas a serpente entra na câmara
  };
  const ARTE = {
    calmo: CFG.heroi.calmo, aceno: CFG.heroi.aceno, poco: 'assets/fase1/uma/poco.webp',
    porta: 'assets/ui-lr/rg2-porta.webp', camara: 'assets/ui-lr/rg2-fundo.webp', laje: 'assets/ui-lr/rg2-portao.webp', tocha: 'assets/balam/tocha.webp',
    faixa: 'assets/tabuleiro_v2/borda/faixa_horizontal.png', canto: 'assets/tabuleiro_v2/borda/canto_externo.png',
    cobra: 'assets/balam/cobra-quadros.webp', pele: 'assets/balam/cobra-pele.webp', poses: 'assets/balam/balam-poses.webp',
    painel: 'assets/balam/painel.webp', sim: 'assets/balam/botao-verde.webp', nao: 'assets/balam/botao-turquesa.webp', saldo: 'assets/balam/pilula.webp', moeda: 'assets/ui-lr/moeda.webp', // moldura e botões do cartão final
  };
  const CARTAO = ['painel', 'sim', 'nao', 'calmo', 'aceno', 'saldo', 'moeda']; // o cartão só abre com estas prontas para pintar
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
        casaDe[i] = (NY - 1 - b) * NX + a; ini[casaDe[i]]++; // de baixo para cima: quem apoia é corrigido antes
      }
      for (let k = 1; k < NX * NY; k++) ini[k] += ini[k - 1];
      // Percurso inverso conserva a ordem dos pares e converte fins em inícios sem copiar a malha.
      ini[NX * NY] = G.n;
      for (let i = G.n - 1; i >= 0; i--) ord[--ini[casaDe[i]]] = i;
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
      // Acima da boca, só as laterais do poço podem ser alcançadas.
      if (y[i] < -ri && x[i] >= 0 && x[i] < L && ri < 0.5) {
        if (x[i] < ri) x[i] = ri;
        else if (x[i] > L - ri) x[i] = L - ri;
        return;
      }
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
      if (fx >= ri && 1 - fx >= ri && fy >= ri && 1 - fy >= ri) return;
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
          const i = ord[q], c = casaDe[i], a = c % NX, fim = ini[c + (a + 1 < NX ? 2 : 1)];
          for (let k = q + 1; k < fim; k++) par(i, ord[k]);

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
  // ---------- entrada: baixar, preparar em fatias e abrir a cortina ----------
  let baixando = null, preparo = null, pre = null;
  const vem = {}, pausa = (ms) => new Promise((r) => setTimeout(r, ms || 0));
  const pega = (k) => vem[k] || (vem[k] = new Promise((r) => { const i = im[k] = new Image(); i.onload = () => (i.decode ? i.decode().then(r, r) : r()); i.onerror = () => { vem[k] = null; r(); }; i.src = ARTE[k]; })); // a que falhar é pedida de novo na próxima vez
  function baixa() { // só os arquivos; o convite e o cartão chamam cedo, sem montar nada. A cena não espera o que é só do cartão: isso vem logo atrás
    if (!baixando) { baixando = Promise.all(Object.keys(ARTE).filter((k) => !CARTAO.includes(k)).map(pega)); baixando.then(() => CARTAO.forEach(pega)); }
    return baixando;
  }
  // moldura, botões e figura do cartão carregados e decodificados: sem isso ele abria só com o texto e a moldura piscava depois. Com a rede caída, tenta de novo e desiste no limite
  async function arteDoCartao(max) {
    const fim = performance.now() + max, resta = () => fim - performance.now();
    for (let i = 0; i < 6; i++) { // rede lenta: espera até o limite; rede caída: o erro vem na hora e bastam seis tentativas
      await Promise.race([Promise.all(CARTAO.map(pega)), pausa(Math.max(0, resta()))]); if (CARTAO.every((k) => ok(im[k])) || resta() <= 0) break; await pausa(Math.min(400, Math.max(0, resta())));
    }
    await Promise.race([Promise.all(CARTAO.map((k) => (ok(im[k]) && im[k].decode ? im[k].decode().catch(() => {}) : 0))), pausa(600)]); // o navegador pode ter soltado a imagem durante a partida
  }
  const pronto = () => preparo || (preparo = baixa().then(prepara).catch(() => {}).then(() => { preparo = null; }));
  // com a cena aberta, o jogo segura a montagem do resto da arte (pacote extra): nada disso aparece aqui e cada peça custava um tranco
  const emCena = () => ativo() && G.scene === 'play' && !cort && !!st && st.fase !== 'fora';
  // tudo o que a cena usa, uma parte por vez, com respiro entre elas: a logo continua viva e nada pesado sobra para o primeiro quadro
  async function prepara() {
    const s0 = L, m = mede(); let t = performance.now();
    const folga = async (ms) => { if (performance.now() - t > (ms || 0)) { await pausa(); t = performance.now(); } };
    const usa = () => { if (medida !== m) throw 0; L = m; }; // a tela mudou de tamanho no meio: o que faltar é feito na hora
    if (!cena) { await folga(); usa(); const p = cenaEmPartes(); while (!p.next().done) { await folga(6); usa(); } }
    if (!atlas) { await folga(); usa(); fazAtlas(); }
    if (!pele || pele.H !== m.caminho.esp || pele.dpr !== m.dpr) { await folga(); usa(); const p = peleEmPartes(); while (!p.next().done) { await folga(6); usa(); } }
    if (ok(im.poses) && (!poses || poses.al !== altB() || poses.dpr !== m.dpr)) { await folga(); usa(); fazPoses(); }
    for (const n of ['olho', 'po', 'faisca']) luz(n);
    fazBordas(); fazVinheta(); await folga(); usa();
    for (const c of [cena, atlas, poses, pele.fita, pele.quadros, fogo && fogo.t, ...bordas, ...Object.values(luzes)]) if (c && !leves.get(c)) { await alivia(c); await folga(); }
    usa(); const q = CFG.nivel.total, f = monte0(q); // pedras já assentadas
    for (let i = 0; i < 90; i++) { f.passo(1 / 120, 1); await folga(7); }
    pre = { m, stock: q, g: f }; if (!ativo()) L = s0;
  }
  // cortina: a fase nasce atrás de um véu escuro. Nele cada efeito é pintado uma vez (o aparelho prepara os desenhos); abre quando os quadros ficam lisos
  let cort = null, passoE = 0, ensaiado = null, abrindo = null;
  function fecha() {
    if (cort) return; cort = document.createElement('div'); cort.className = 'bl-cortina'; document.body.appendChild(cort); const refaz = !!ensaiado && ensaiado === medida; passoE = refaz ? 99 : 0; // de novo na mesma tela: tudo já foi pintado, a cortina só cobre a troca
    const t0 = performance.now(), liso = new Promise((r) => {
      let bons = 0, ant = 0; const max = refaz ? 500 : 3500, teto = setTimeout(r, max), q = (t) => { bons = ant && t - ant < 45 && passoE >= ENSAIO.length ? bons + 1 : 0; ant = t; if (bons >= 5 || t - t0 > max - 100) { clearTimeout(teto); r(); } else requestAnimationFrame(q); }; requestAnimationFrame(q);
    }).then(abreCortina);
    abrindo = refaz || typeof LRCarga === 'undefined' ? liso : LRCarga.espera(liso);
  }
  const cortina = () => abrindo || Promise.resolve(); // o jogo solta as joias depois disto
  function abreCortina() { const c = cort; if (!c) return; cort = null; ensaiado = L; c.classList.add('abre'); setTimeout(() => c.remove(), 320); }
  const faz = (o, f) => { const v = Object.assign({}, st); Object.assign(st, o); try { f(); } finally { Object.assign(st, v); for (const k in st) if (!(k in v)) delete st[k]; } };
  // brilho das joias (flare e pavio em game.js): cada jeito de pintar estreia num quadro, atrás da cortina
  const clarao = (c, r) => {
    const x = L.W / 2, y = L.oy + 40, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,250,235,0.6)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  };
  const ENSAIO = [
    (c) => clarao(c, L.cs * 0.14),
    (c) => { for (const r of [0.3, 0.6, 1, 1.6, 2.4]) clarao(c, r); },
    (c) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.fillStyle = 'rgba(255,255,255,0.95)'; c.translate(L.W / 2, L.oy + 40); c.rotate(0.4); c.beginPath(); c.moveTo(-18, 0); c.lineTo(0, -1); c.lineTo(18, 0); c.lineTo(0, 1); c.closePath(); c.fill(); },
    (c) => desenhaGraos(c),
    (c) => balam(c),
    (c) => faz({ cobra: L.caminho.camara, brava: 0, cq: 0.5 }, () => cobra(c)),
    (c) => faz({ cobra: L.caminho.fim, brava: 0.5, cq: 2.5, ld: 1 }, () => cobra(c)),
    (c) => faz({ cobra: L.caminho.fim, brava: 1, cq: 4, ld: 1 }, () => cobra(c)),
    (c) => { for (const n of ['po', 'faisca']) { c.globalAlpha = 0.5; c.drawImage(luz(n), L.xl, L.y4, 40, 40); } c.globalAlpha = 1; for (let l = 0; l < 4; l++) sombraBorda(c, l, 0, l, 0.7); faz({ porta: 0.5, laje: 1 }, () => porta(c)); },
    (c) => { c.globalAlpha = 0.3; c.drawImage(leve(vinheta), 0, 0, L.W, L.H); c.globalAlpha = 1; faz({ escuro: 0.7 }, () => breu(c)); },
    (c) => faz({ fala: { txt: T('help'), t: 0.3, dur: 2 }, cab: [L.xl + 40, L.y4 + 40] }, () => frase(c)),
  ];
  function nivel() {
    const N = CFG.nivel, GW = N.cols || 9, GH = N.rows || 10, boca = [];
    for (let x = 0; x < N.boca; x++) boca.push([x, -1]);
    return { id: CFG.id, rescue: { balam: true }, monte: { total: N.total, flow: N.flow, last: N.last, mouth: boca, material: N.material }, moves: N.moves, colors: N.colors,
      stars: [1e9, 1e9 + 1, 1e9 + 2], layout: Array(GH).fill('.'.repeat(GW)), goals: [{ type: 'monte', target: N.total }] };
  }
  const conecta = (o) => { G = o; };
  const ativo = () => !!(G && G.level && G.level.monte && G.state);

  // ---------- medidas (redesign 9x10 + palco 2 niveis + HUD compacto) ----------
  let medida = null;
  function mede() { // só calcula. Se nada mudou, devolve a mesma medida, e a cena pronta continua valendo
    const W = G.W, H = G.H, N = CFG.nivel.boca, GW = CFG.nivel.cols || 9, GH = CFG.nivel.rows || 10;
    const adH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const base = Math.max(G.safeInset('bottom'), adH > 0 ? adH + G.safeInset('bottom') + 10 : 0), alto = G.safeInset('top');
    const utilTela = H - base - alto;
    const cenaMin = utilTela < 590 ? Math.max(172, 0.33 * utilTela) : Math.max(204, 0.36 * H);
    const folgaMin = utilTela < 540 ? 6 : utilTela < 590 ? 8 : clamp(H * 0.02, 8, 18);
    const colW = Math.min(W, 640);
    let cs = Math.min(82, Math.floor((colW - 4) / (GW + 0.35)));
    while (cs > 20 && (GH + 0.175) * cs + folgaMin > utilTela - cenaMin) cs--;
    const band = Math.max(4, Math.round(cs * 0.175));
    const ox = Math.round((W - GW * cs) / 2);
    const oyFundo = Math.round(H - base - folgaMin - band - GH * cs);
    const oyTeto = Math.round(alto + Math.max(204, H * 0.436)); // em telas altas (390x844), limita o palco a ~43.6% deixando respiro ergonomico/AdMob embaixo
    const oy = Math.min(oyFundo, oyTeto);
    const baixa = oy < 275, hudH = baixa ? 38 : 44;
    const y0 = alto + hudH + band, y5 = oy - band, xl = ox + N * cs + 2 * band, xr = ox + GW * cs;
    const utilH = Math.max(88, y5 - y0 - 2 * band);
    const hc = Math.round(clamp(utilH * 0.58, Math.min(utilH * 0.58, cs * 2.5), cs * 4.35));
    const hl = Math.max(36, utilH - hc);
    const y1 = y0 + hl, y4 = y1 + 2 * band;
    const espEst = clamp(hl * 0.45, cs * 0.78, cs * 1.28);
    const gap = Math.round(clamp(Math.max(hl * 0.84, espEst * 1.48), espEst * 1.42, (xr - xl) * 0.44));
    const gapTop = Math.round(clamp(espEst * 1.48, Math.min(hl * 0.78, cs * 1.48), (xr - xl) * 0.36));
    const hp = Math.min(hc * 0.84, cs * 2.95), fora = W + 60;
    const chave = [W, H, GW, GH, cs, ox, oy, xl, xr, y0, y1, y4, y5, gap, gapTop, hudH, alto, G.dpr, tema().monte].join();
    if (medida && medida.chave === chave) return (L = medida);
    const antes = medida;
    // Palco 2 niveis: chamine vertical emoldurada (xl..xl+gapTop) -> Galeria Alta (y0..y1) -> passagem direita (xr-gap..xr) -> Camara ampla do Balam (y4..y5)
    const s = [[xl, -20], [xl + gapTop, -20], [xl + gapTop, y0], [xr, y0], [xr, y5], [xl, y5], [xl, y4], [xr - gap, y4], [xr - gap, y1], [xl, y1]];
    const sClip = [[xl, -20], [xl + gapTop, -20], [xl + gapTop, y0], [xr, y0], [xr, y5], [xl, y5]];
    L = medida = { chave, W, H, GW, GH, cs, ox, oy, band, N, xp: ox + N * cs, xl, xr, y0, y1, y2: y1, y3: y1, y4, y5, hc, hl, gap, gapTop, hp, fora, baixa, hudH, alto, dpr: G.dpr, s, sClip };
    L.caminho = trilha();
    const folgaPoco = Math.max(band * 2.5, cs * 0.55); // garante que nenhuma pedra fique cortada em y=0 mesmo em 320x568 ou com AdMob
    L.gw = (N * Math.max(1, (oy - alto - folgaPoco) / cs) * tema().monte) / CFG.nivel.total;
    if (!antes || antes.cs !== cs || antes.dpr !== L.dpr) { solta(atlas); atlas = null; }
    solta(cena); cena = null; return L;
  }
  function fit() {
    const antes = L, { W, cs, ox, oy, N, xr, band, alto, hudH, baixa } = mede();
    G.tabuleiro({ cs, ox, oy, top: alto + hudH });
    if (!st) return;
    if (!antes || Math.abs(antes.oy / antes.cs - oy / cs) > 0.05 || !g) monta();
    if (el) { el.style.setProperty('--bl-cs', cs + 'px'); el.style.setProperty('--bl-poco', (ox + N * cs / 2) + 'px'); el.style.setProperty('--bl-dir', Math.max(4, W - Math.min(W - 4, xr + band)) + 'px'); el.style.setProperty('--bl-oy', oy + 'px'); el.classList.toggle('baixa', baixa); el.classList.toggle('lite', !!G.LITE); }
  }
  // caminho da serpente (palco 2 niveis): desce pela chamine do teto -> percorre a Galeria Alta (esq->dir) -> curva na direita -> avanca na Camara contra o Balam (dir->esq)
  function trilha() {
    const { xl, xr, y0, y1, y4, y5, gap, gapTop, hl, hc, cs } = L;
    const m1 = y0 + hl * 0.52, esp = clamp(hl * 0.45, cs * 0.78, cs * 1.28), m3 = y5 - esp * 0.62;
    const xIn = xl + gapTop * 0.5, xOut = xr - Math.max(gap * 0.46, esp * 0.74); // recuo da parede direita: evita corpo e penas encostarem no clip xr
    const P = [[xIn, y0 - 24 * cs], [xIn, m1], [xOut, m1], [xOut, m3], [xl - cs, m3]], bruto = [];
    const r1 = Math.min(Math.max(12, m1 - y0 - 4), hl * 0.38, gapTop * 0.48); // dobra apenas abaixo de y0 (reta dentro da chamine)
    const r2 = Math.min(hl * 0.40, gap * 0.44, (xOut - xIn) * 0.36);
    const r3 = Math.min(hc * 0.36, cs * 1.15);
    const RAIO = [0, r1, r2, r3, 0];
    const reta = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let i = 0; i < n; i++) bruto.push([mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]); };
    let de = P[0];
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1]; if (!c) { reta(de, b); break; }
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, r = Math.min(RAIO[i], d1 / 2, d2 / 2), u = [(b[0] - a[0]) / d1, (b[1] - a[1]) / d1], v = [(c[0] - b[0]) / d2, (c[1] - b[1]) / d2];
      const e = [b[0] - u[0] * r, b[1] - u[1] * r], o = [e[0] + v[0] * r, e[1] + v[1] * r], n = Math.max(6, Math.round(r * 1.57));
      reta(de, e); for (let k = 0; k < n; k++) { const t = k / n * Math.PI / 2, s = Math.sin(t), q = Math.cos(t); bruto.push([o[0] - v[0] * r * q + u[0] * r * s, o[1] - v[1] * r * q + u[1] * r * s]); }
      de = [b[0] + v[0] * r, b[1] + v[1] * r];
    }
    const PASSO = 2, media = (l, w) => { const n = l.length, sx = [0], sy = [0]; for (let i = 0; i < n; i++) { sx.push(sx[i] + l[i][0]); sy.push(sy[i] + l[i][1]); } return l.map((_, i) => { const k = Math.min(w, i, n - 1 - i), d = 2 * k + 1; return [(sx[i + k + 1] - sx[i - k]) / d, (sy[i + k + 1] - sy[i - k]) / d]; }); };
    const macio = media(media(bruto, Math.round(esp * 0.22)), Math.round(esp * 0.22)), pts = [macio[0]]; let resto = PASSO;
    for (let i = 1; i < macio.length; i++) { let a = macio[i - 1]; const b = macio[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d >= resto && d > 0) { const t = resto / d; a = [mix(a[0], b[0], t), mix(a[1], b[1], t)]; pts.push(a); d -= resto; resto = PASSO; } resto -= d; }
    const n = pts.length, ang = new Float64Array(n); for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let v = Math.atan2(b[1] - a[1], b[0] - a[0]); if (i) v += Math.round((ang[i - 1] - v) / 6.283185307) * 6.283185307; ang[i] = v; }
    const at = (q) => { const k = clamp(q / PASSO, 0, n - 1.001), i = k | 0, t = k - i, A = pts[i], B = pts[i + 1]; return [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(ang[i], ang[i + 1], t)]; };
    const acha = (f) => { for (let i = 0; i < n; i++) if (f(pts[i][0], pts[i][1])) return i * PASSO; return (n - 1) * PASSO; };
    const px = new Float32Array(n), py = new Float32Array(n); for (let i = 0; i < n; i++) { px[i] = pts[i][0]; py[i] = pts[i][1]; }
    return {
      at, px, py, pa: ang, n, passo: PASSO, esp,
      vis: acha((x, y) => y >= -esp * 1.4),
      ini: acha((x, y) => y >= m1 - esp * 0.16 && x >= xIn + r1 * 0.55),
      camara: acha((x, y) => y >= y4 - esp * 0.08),
      fim: acha((x, y) => y >= y4 + esp * 0.5 && x <= xOut - esp * 0.25),
      bote: acha((x, y) => y >= m3 - esp * 0.25 && x <= xl + cs * 2.2),
    };
  }
  const altB = () => Math.min(L.hc * 0.82, L.cs * 3.1); // altura do Balam em pé (mais protagonista na câmara ampla)
  const balamX = () => L.xl + Math.min(altB() * 0.455, (L.xr - L.xl) * 0.30); // na distância em que o escudo dele encosta na porta
  const cobraAlvo = () => { const c = L.caminho, M = G.level.moves, u = M - G.state.moves, k = M - CFG.aperto; return u <= k ? mix(c.ini, c.camara, Math.pow(u / k, 0.92)) : mix(c.camara, c.fim, (u - k) / CFG.aperto); };

  // ---------- partida ----------
  function reset() {
    const s = G.state, GW = CFG.nivel.cols || 9, GH = CFG.nivel.rows || 10;
    st = { t: 0, fase: 'jogo', cobra: 0, cobraV: 0, cobra0: null, rasteja: 0, ondula: 0, brava: 0, bote: 1, boteT: 1.4, cq: 0, ld: 0, lado: 0, olha: 0, olhaT: 2.6, tens: 0, susto: 0, gosta: 0, vibra: 0, q: null, papel: '', amassa: 0, bx: 0, pulo: 0, puloH: 0, humor: 'calmo', acao: 0, acaoT: 1.2, fala: null, proxFala: 2.4, porta: 0, escuro: 0, solta: 0, mais: 0, fimT: 0, conta: s.monte.total, espera: null,
      escav: new Float32Array(GW * GH), boca: new Float32Array(GW), laje: 0, dica: true, dicaT: 0, po: [], ultimo: s.moves, treme: 0 };
    L = null; g = null; painel(); fecha(); el.classList.remove('fim'); el.querySelector('.bl-dica').hidden = false; poeDica();
  }
  function monte0(stock) {
    const GW = CFG.nivel.cols || 9, GH = CFG.nivel.rows || 10;
    const f = criaGraos({ W: GW, H: GH, larg: CFG.nivel.boca, topo: -L.oy / L.cs - 1, moldura: 0.175, semente: 99, material: tema() });
    f.fundo = (L.H - L.oy) / L.cs + 0.4; f.enche(Math.round(stock * L.gw)); return f;
  }
  function monta() {
    const s = G.state, p = pre; pre = null;
    if (p && p.m === L && p.stock === s.monte.stock && !LR.monteRegion(s).length) { g = p.g; region(); }
    else { g = monte0(s.monte.stock); region(true); for (let i = 0; i < 90; i++) g.passo(1 / 120, 1); } // já aparece assentado
    st.cobra = cobraAlvo(); st.bx = balamX();
  }
  // casas por onde a pedra pode passar, segundo o motor
  function region(cheia) {
    const s = G.state, GW = L.GW; g.aberto.fill(0); g.pedra.fill(0);
    for (const [x, y] of LR.monteRegion(s)) { g.aberto[y * GW + x] = 1; if (s.grid[y][x]) { g.pedra[y * GW + x] = 1; if (cheia) for (let k = 0; k < 11; k++) g.novo(x + 0.18 + (k % 4) * 0.21, y + 0.2 + Math.floor(k / 4) * 0.28, null, 1); } }
  }
  function onMonte(ev) {
    region(); g.saindo = false; g.saida.fill(0); g.comporta = false; g.alvoPoco = Math.round(ev.stock * L.gw); g.acorda();
    G.Sound.play('pebbles', Math.min(1, 0.35 + ev.add.length / 14)); if (ev.add.length > 5) { G.addShake(0.12); st.gosta = 0.9; }
    return G.wait(ev.add.some((c) => c.y === L.GH - 1) ? 0.34 : 0.14);
  }
  function onOut(ev) {
    const GW = L.GW, GH = L.GH;
    st.espera = null; for (const c of ev.items) { g.aberto[c.y * GW + c.x] = 1; if (c.y === GH - 1) g.saida[c.x] = 1; }
    g.pedra.fill(0); g.saindo = true; g.alvoPoco = Math.round(ev.stock * L.gw); g.acorda();
    G.Sound.play('pebbles', 1.6); G.buzz([18, 40, 18]); G.addShake(0.3); st.treme = 1;
    for (const c of ev.items) if (c.y === GH - 1) { const X = L.ox + (c.x + 0.5) * L.cs, Y = L.oy + (GH + 0.2) * L.cs; poeira(X, Y, 12); faiscas(X, Y, 7); }
    if (ev.left > 0) { st.alivia = st.tens > 0.25; st.vibra = st.alivia ? 1.7 : 1.5; st.gosta = 0; if (!st.alivia) pula(3); fala('good', 1.3); }
    return new Promise((r) => { st.espera = { de: st.t, ate: st.t + (ev.stock ? 2.3 : 3.4), seca: !ev.stock, n: g.noTab, fim: () => {
      g.some(ev.stock ? (i) => g.emb[i] === 1 && g.y[i] < GH : () => true); // na última saída não fica pedrinha para trás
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
    if (!ativo() || !st || !L || !g || cort) return; // atrás da cortina o tempo da fase não corre
    st.t += dt; const s = G.state, restam = s.moves, jogo = st.fase === 'jogo';
    g.passo(dt, G.LITE ? 4 : 6);
    // comporta: fecha quando já saiu o que tinha de sair do poço
    if (g.saindo && !g.comporta && g.alvoPoco > 0 && g.noPoco <= g.alvoPoco) g.comporta = true;
    st.laje += clamp((g.comporta ? 1 : 0) - st.laje, -dt * 9, dt * 9);
    const e = st.espera; if (e && st.t - e.de > 0.3 && ((g.noTab < (e.seca ? 1 : 7) && (!e.seca || g.noPoco < 1)) || st.t > e.ate)) { st.espera = null; e.fim(); }
    const GW = L.GW, GH = L.GH, totC = GW * GH;
    for (let k = 0; k < totC; k++) { const x = k % GW, y = (k - x) / GW, p = s.grid[y][x], a = !p || p.kind === 'pebble' ? 1 : 0; st.escav[k] = clamp(st.escav[k] + (a ? dt / 0.12 : -dt / 0.26), 0, 1); }
    for (let x = 0; x < GW; x++) st.boca[x] = clamp(st.boca[x] + (g.saida[x] ? dt / 0.12 : -dt / 0.35), 0, 1);
    // contador desce junto com as pedras
    const left = LR.monteLeft(s); if (st.conta !== left) { st.conta = Math.max(left, st.conta - Math.max(dt * 34, (st.conta - left) * dt * 3)); }
    st.treme = Math.max(0, st.treme - dt * 1.4);
    // serpente: arranca e para com maciez, como mola sem balanço; a ondulação acelera quando ela anda
    const viva = !G.calm(), h = Math.min(dt, 0.034), K = L.caminho;
    if (jogo) { const al = cobraAlvo(), w = 3.9; st.cobraV += ((al - st.cobra) * w * w - 2 * w * st.cobraV) * h; st.cobra += st.cobraV * h; }
    const v = dt > 0 && st.cobra0 != null ? Math.abs(st.cobra - st.cobra0) / dt : 0; st.cobra0 = st.cobra;
    st.rasteja += (clamp(v / (L.cs * 1.5), 0, 1) - st.rasteja) * (1 - Math.exp(-dt * 6)); st.ondula += dt * (1.5 + 3.4 * st.rasteja);
    const bravo = st.fase === 'pego' || jogo && restam <= CFG.aperto && (st.brava > 0 || Math.cos(K.at(st.cobra)[2]) < 0.35); st.brava = clamp(st.brava + (bravo ? dt : -dt) / 0.36, 0, 1);
    if (st.fase === 'pego') st.fimT += dt;
    if (st.bote < 1) st.bote = Math.min(1, st.bote + dt / 0.7); // no aperto ela dá investidas curtas; o Balam se encolhe junto
    if (jogo && viva && st.brava === 1 && (st.boteT -= dt) <= 0) { st.bote = 0; st.boteT = 1.9 + Math.random() * 1.3; st.susto = Math.max(st.susto, 0.92); }
    // cabeça: calma, vista de cima, às vezes vira para olhar; brava, mostra o lado e abre a boca; no bote escancara e depois fecha
    if (st.olha > 0) st.olha -= dt; else if (viva && (st.olhaT -= dt) <= 0) { st.olha = 1.1; st.olhaT = 3.4 + Math.random() * 3; }
    const reta = Math.abs(Math.cos(K.at(st.cobra)[2])) > 0.9, alvoQ = st.fase === 'pego' ? 4 : bravo ? (st.bote < 0.56 ? 4 : st.bote < 1 ? 2 : 3) : st.olha > 0 && reta ? 1 : 0;
    // lado em que a cabeça é pintada (1 = espelhada). De lado ela nunca troca: fecha a boca, gira até a vista de cima, que é igual dos dois lados, troca ali e só então volta a virar
    const quer = bravo ? 1 : st.lado, meta = alvoQ ? Math.round(quer) : quer; if (st.cq < 0.01) st.ld += clamp(meta - st.ld, -dt * 11, dt * 11);
    st.cq += clamp((alvoQ && Math.abs(meta - st.ld) > 0.01 ? 0 : alvoQ) - st.cq, -dt * 7.5, dt * 7.5);
    // Balam
    const perto = jogo ? clamp((st.cobra - K.ini) / (K.camara - K.ini), 0, 2) : 0, q = clamp((perto - 0.42) / 0.53, 0, 1);
    st.tens += ((jogo && restam <= CFG.aperto ? 1 : suave(q)) - st.tens) * (1 - Math.exp(-dt * 3.2));
    st.susto = Math.max(0, st.susto - dt / 0.5); st.gosta = Math.max(0, st.gosta - dt); st.vibra = Math.max(0, st.vibra - dt);
    if (jogo) {
      if (st.jog !== restam) { if (st.jog != null && perto > 0.45) st.susto = 1; st.jog = restam; } // cada jogada com ela por perto dá um susto
      st.humor = restam <= CFG.aperto ? 'panico' : perto > 0.45 ? 'medo' : 'calmo';
      st.acaoT -= dt;
      if (st.acaoT <= 0) {
        const c = st.humor === 'calmo' ? ['parado', 'aceno', 'parado', 'empurra'] : ['empurra', 'parado', 'parado', 'aceno', 'parado']; st.acaoN = ((st.acaoN == null ? -1 : st.acaoN) + 1) % c.length; st.acao = c[st.acaoN];
        st.acaoT = { empurra: 1.7, aceno: 1.8, parado: st.humor === 'calmo' ? 2.2 : 1.5 }[st.acao];
        if (st.acao === 'aceno' && !st.fala) fala(st.humor === 'panico' ? 'hurry' : 'help', 1.6); if (st.humor !== 'calmo' && st.acao === 'aceno') st.acao = 'parado'; // com medo ele só grita: nada de acenar sorrindo
      }
      const dx = balamX() - (st.humor === 'panico' && st.acao !== 'empurra' ? L.cs * 0.42 : 0) - st.bx, passo = L.cs * 1.3 * dt; st.bx += clamp(dx, -passo, passo);
    }
    quadro(dt);
    if (st.pulo > 0) { st.pulo += dt / 0.36; if (st.pulo >= 1) { st.pulos--; st.pulo = st.pulos > 0 ? 0.001 : 0; if (st.pulos <= 0) st.pulo = 0; } }
    st.puloH = st.pulo > 0 ? Math.sin(Math.PI * clamp((st.pulo - 0.12) / 0.8, 0, 1)) * Math.min(L.cs * 0.42, L.hc * 0.12) : 0;
    if (st.fala && (st.fala.t += dt) > st.fala.dur) st.fala = null;
    // poeira: onde a pedra bate e onde ela escapa
    for (let i = st.po.length - 1; i >= 0; i--) { const p = st.po[i], f = Math.exp(-dt * 3.4); p.t += dt; if (p.t > p.d) { st.po.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy = p.vy * f + p.g * L.cs * dt; }
    if (viva) { for (let i = 0; i < g.choques.length; i += 2) if (st.po.length < (G.LITE ? 14 : 46)) st.po.push({ x: L.ox + g.choques[i] * L.cs, y: L.oy + g.choques[i + 1] * L.cs, vx: (Math.random() - 0.5) * L.cs * 0.8, vy: -L.cs * 0.35, t: 0, d: 0.45, r: L.cs * 0.17, g: -0.3, n: tema().po }); }
    g.choques.length = 0;
    if (g.saindo && viva && g.noTab > 3) for (let x = 0; x < GW; x++) if (g.saida[x] && Math.random() < dt * 26 && st.po.length < (G.LITE ? 18 : 56)) { const X = L.ox + (x + 0.1 + Math.random() * 0.8) * L.cs, Y = L.oy + (GH + 0.15) * L.cs; st.po.push({ x: X, y: Y, vx: (Math.random() - 0.5) * L.cs * 1.6, vy: L.cs * (0.2 + Math.random() * 0.9), t: 0, d: 0.7, r: L.cs * (0.2 + Math.random() * 0.16), g: -1.2, n: tema().po }); if (Math.random() < 0.3) faiscas(X, Y, 1); }
  }

  // ---------- desenho ----------
  // copiar de uma <canvas> é lento; de um ImageBitmap, não. Só para telas pintadas uma vez. Enquanto não fica pronto, usa a própria tela
  const leves = new WeakMap();
  const alivia = (c) => { if (typeof createImageBitmap !== 'function') return Promise.resolve(); leves.set(c, null); return createImageBitmap(c).then((b) => { leves.set(c, b); }, () => {}); };
  const leve = (c) => { const b = leves.get(c); if (b) return b; if (b === undefined) alivia(c); return c; };
  const solta = (c) => { const b = c && leves.get(c); if (b) { leves.delete(c); b.close(); } }; // devolve a memória da imagem que saiu de uso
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
  const inteira = (p) => { while (!p.next().done); };
  const fazCena = () => inteira(cenaEmPartes());
  function* cenaEmPartes() {
    const { W, ox, oy, cs, band, xp, xl, xr, y0, y1, y4, y5, hp, hl, hc, gap, gapTop, dpr, N } = L;
    const pinta = tela(W * dpr, (oy + 2) * dpr), c = pinta.getContext('2d'); c.scale(dpr, dpr); c.imageSmoothingQuality = 'high';
    // sombra solta atrás da construção (poço + chaminé vertical + salão 2 níveis)
    c.save(); c.shadowColor = 'rgba(0,0,0,.62)'; c.shadowBlur = cs * 0.48 * dpr; c.fillStyle = '#12100c'; c.fillRect(ox - band, -20, N * cs + 2 * band, oy + 20); poli(c, L.sClip); c.fill(); c.restore(); yield;
    // Chaminé vertical + Galeria Alta + Câmara Principal do Balam (contínuos, sem linha horizontal seca em y0)
    c.save(); poli(c, L.sClip); c.clip(); c.fillStyle = '#241a12'; c.fillRect(xl, -20, xr - xl, y5 + 20);
    if (ok(im.camara)) {
      const i = im.camara, w = xr - xl, b2 = band * 2;
      // Galeria Alta + subida contínua pela chaminé (-10..y4): fundo de pedra sem emenda seca em y0
      const hGal = y4 + 10, eGal = Math.max(w / 900, hGal / 290);
      c.drawImage(i, 900 - Math.min(900, w / eGal), 0, Math.min(900, w / eGal), 290, xl, -10, w, hGal);
      c.fillStyle = 'rgba(20,14,8,.28)'; c.fillRect(xl, -10, w, hGal);
      yield;
      // Câmara Principal (y4..y5): enquadra o arco iluminado, pilar com jade e estandarte do templo atras do Balam
      const hCam = y5 - y4 + b2, eCam = Math.max(w / 900, hCam / 492);
      const t = tela(w * dpr, hCam * dpr), k = t.getContext('2d'); k.scale(dpr, dpr); k.imageSmoothingQuality = 'high';
      k.drawImage(i, w * 0.54 - 450 * eCam, hCam - 492 * eCam, 900 * eCam, 492 * eCam);
      k.fillStyle = 'rgba(18,10,4,.22)'; k.fillRect(0, 0, w, hCam);
      const m = k.createLinearGradient(0, 0, 0, b2 * 1.4); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000');
      k.globalCompositeOperation = 'destination-in'; k.fillStyle = m; k.fillRect(0, 0, w, hCam);
      c.drawImage(t, xl, y4 - b2, w, hCam);
    }
    yield;
    // Transição sombreada suave descendo da chaminé até a Galeria (profundidade do túnel) + luz quente dourada na câmara
    let q = c.createLinearGradient(0, 0, 0, y0 + hl * 0.55);
    q.addColorStop(0, 'rgba(8,14,14,.72)'); q.addColorStop(0.55, 'rgba(12,18,16,.24)'); q.addColorStop(1, 'rgba(12,18,16,0)');
    c.fillStyle = q; c.fillRect(xl, 0, gapTop, y0 + hl * 0.55);
    q = c.createRadialGradient(xl + (xr - xl) * 0.34, y5 - hc * 0.36, cs * 0.2, xl + (xr - xl) * 0.34, y5 - hc * 0.36, (xr - xl) * 0.62);
    q.addColorStop(0, 'rgba(255,196,105,.24)'); q.addColorStop(0.55, 'rgba(235,148,58,.08)'); q.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = q; c.fillRect(xl, y4, xr - xl, hc);
    // Sombras sob o teto sólido (à direita da chaminé) e sob a viga divisória única
    for (const [x, y, w, k] of [[xl + gapTop, y0 - cs, xr - xl - gapTop + cs, 0.92], [xl - cs, y1, xr - gap - xl + cs, 0.82]]) {
      c.save(); c.shadowColor = 'rgba(8,4,0,' + k + ')'; c.shadowBlur = cs * 0.5 * dpr; c.shadowOffsetY = cs * 0.2 * dpr;
      c.fillStyle = '#17100a'; c.fillRect(x, y, w, y < y0 ? cs : band * 2); c.restore();
    }
    // Brilho quente nos pisos (viga da Galeria e chão da Câmara)
    for (const [b, x0, x1] of [[y1, xl, xr - gap], [y5, xl, xr]]) {
      q = c.createLinearGradient(0, b - cs * 0.45, 0, b); q.addColorStop(0, 'rgba(255,196,110,0)'); q.addColorStop(1, 'rgba(255,196,110,.22)');
      c.fillStyle = q; c.fillRect(x0, b - cs * 0.45, x1 - x0, cs * 0.45);
    }
    // Tocha de pedra do app no piso ao fundo da Câmara Principal (a 65% da largura: folga limpa da maça em esforco-3 e fora do corpo da serpente)
    fogo = null;
    if (ok(im.tocha)) {
      const i = im.tocha, h = clamp(hc * 0.32, cs * 0.80, cs * 1.35), e = h / 287;
      const p = [[xl + (xr - xl) * 0.65, y5 - 1]];
      const t = tela(150 * e * dpr, 148 * e * dpr), k = t.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(i, 0, 0, 150, 148, 0, 0, t.width, t.height);
      for (const [x, y] of p) { const r = hc * 0.55, g1 = c.createRadialGradient(x, y - h * 0.72, 0, x, y - h * 0.72, r); g1.addColorStop(0, 'rgba(255,196,102,.46)'); g1.addColorStop(0.45, 'rgba(240,140,48,.16)'); g1.addColorStop(1, 'rgba(220,110,30,0)'); c.fillStyle = g1; c.fillRect(x - r, y - h * 0.72 - r, r * 2, Math.min(r * 2, r + h * 0.72)); c.drawImage(i, 0, 146, 150, 141, x - 75 * e, y - 141 * e, 150 * e, 141 * e); }
      fogo = { t, w: 150 * e, h: 148 * e, p: p.map(([x, y]) => [x, y - 139.5 * e]) };
    }
    q = c.createLinearGradient(xl, 0, xl + cs * 0.55, 0); q.addColorStop(0, 'rgba(0,0,0,.52)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(xl, -10, cs * 0.55, y5 + 10);
    q = c.createLinearGradient(xr - cs * 0.55, 0, xr, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.44)'); c.fillStyle = q; c.fillRect(xr - cs * 0.55, y0, cs * 0.55, y5 - y0);
    q = c.createLinearGradient(xl + gapTop - cs * 0.36, 0, xl + gapTop, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = q; c.fillRect(xl + gapTop - cs * 0.36, -10, cs * 0.36, y0 + 10);
    c.restore(); yield;
    // Poço de pedrinhas (3 colunas = 1/3 da largura, limpo ate o topo sem pilula cobrindo)
    c.save(); c.beginPath(); c.rect(ox, -4, N * cs, oy + 6); c.clip(); c.fillStyle = '#241c14'; c.fillRect(ox, -4, N * cs, oy + 6);
    if (ok(im.poco)) { const i = im.poco, w = N * cs, h = w * i.naturalHeight / i.naturalWidth; for (let y = oy; y > 0; y -= h) c.drawImage(i, ox, y - h, w, h); }
    c.fillStyle = 'rgba(206,150,90,.22)'; c.fillRect(ox, 0, N * cs, oy);
    if (ok(im.porta)) { const h = Math.min(hc * 0.92, cs * 2.9), w = h * im.porta.naturalWidth / im.porta.naturalHeight; c.save(); c.shadowColor = 'rgba(120,255,190,.6)'; c.shadowBlur = cs * 0.5 * dpr; c.drawImage(im.porta, portaX() - w / 2, y5 - h + cs * 0.06, w, h); c.restore(); }
    q = c.createLinearGradient(0, 0, 0, oy * 0.45); q.addColorStop(0, 'rgba(0,0,0,.48)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(ox, 0, N * cs, oy * 0.45);
    c.restore(); yield;
    // Vão da porta dourada entre a câmara e o poço
    c.fillStyle = '#17100a'; c.fillRect(xp - 1, y5 - hp, xl - xp + 2, hp + 1);
    // Miolo da viga divisória única
    c.fillStyle = '#8d8064'; c.fillRect(xl - band, y1 + band - 1, xr - gap - xl + band, 2);
    // Molduras de pedra e ouro (assets oficiais do tabuleiro_v2): chaminé vertical fechada até o topo
    faixa(c, ox, oy, ox, -10);
    faixa(c, xp, -10, xp, y5 - hp);
    faixa(c, xl, y5 - hp, xl, -10);              // coluna esquerda continua ate o topo junto ao poco
    faixa(c, xl + gapTop, -10, xl + gapTop, y0); // moldura direita da chamine ate o topo
    faixa(c, xl + gapTop, y0, xr, y0, band);     // teto solido a direita da chamine
    faixa(c, xr, y0, xr, y5);                    // parede direita continua
    faixa(c, xl, y4, xr - gap, y4);              // face inferior da viga
    faixa(c, xr - gap, y1, xl, y1);              // face superior da viga
    faixa(c, xr - gap, y4, xr - gap, y1);        // ponta direita da viga
    faixa(c, xp - 1, y5 - hp, xl + 1, y5 - hp);  // lintel acima da porta dourada
    // Cantos esculpidos de pedra e jade
    no(c, xr - gap - band * 0.75, y1 + band, 2.7);
    no(c, xr + band * 0.45, y0 - band * 0.45, 2.2);
    no(c, xl + gapTop + band * 0.45, y0 - band * 0.45, 2.3);
    cena = pinta;
  }
  const portaX = () => L.ox + L.cs * (L.N * 0.5);
  // folha das pedrinhas no tamanho exato do aparelho: uma coluna por giro, com a luz sempre do mesmo lado
  const FOLGA = 1.36 * 1.06; // o azulejo guarda também a sombra da pedra
  function fazAtlas() {
    const M = tema(), i = M.folha && ok(im.graos) ? im.graos : im.pedras, d = clamp(Math.ceil(2 * 0.145 * FOLGA * L.cs * L.dpr), 12, 64);
    atlas = tela(d * M.giros, d * M.tipos); atlas.d = d; atlas.M = M; const c = atlas.getContext('2d'); c.imageSmoothingQuality = 'high';
    if (ok(i)) { c.drawImage(i, 0, 0, atlas.width, atlas.height); if (!M.folha && M.tinta) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = M.tinta; c.fillRect(0, 0, atlas.width, atlas.height); } }
    else for (let l = 0; l < M.tipos; l++) for (let k = 0; k < M.giros; k++) { c.fillStyle = ['#d8c19a', '#b98a5c', '#a59a86'][l % 3]; c.beginPath(); c.arc((k + 0.5) * d, (l + 0.5) * d, d * 0.35, 0, 7); c.fill(); }
  }
  function fundo(c) { if (!L || !st) return; if (!cena) fazCena(); c.drawImage(leve(cena), 0, 0, L.W, cena.height / L.dpr); if (fogo) chamas(c); }
  // chama viva: a labareda pintada estica e inclina presa na boca da tocha, com brilho que oscila e fagulhas subindo
  let fogo = null;
  function chamas(c) {
    const { t, w, h, p } = fogo, viva = !G.calm(), T0 = st.t;
    p.forEach(([x, y], n) => {
      const a = T0 * 7.3 + n * 2.1, b = viva ? Math.sin(a) * 0.5 + Math.sin(a * 1.73 + 1) * 0.3 + Math.sin(a * 2.9) * 0.2 : 0, r = h * (1.5 + b * 0.1);
      c.globalAlpha = 0.34 + b * 0.1; c.drawImage(luz('po'), x - r, y - h * 0.45 - r, r * 2, r * 2); c.globalAlpha = 1;
      c.save(); c.transform(1, 0, viva ? -0.07 * Math.sin(a * 0.61 + 0.7) : 0, 1 + b * 0.075, x, y); c.drawImage(leve(t), -w / 2, -h, w, h); c.restore();
      if (viva) for (let k = 0; k < 2; k++) { const f = (T0 * 0.55 + k * 0.5 + n * 0.23) % 1, z = h * 0.055 * (1.3 - f); c.globalAlpha = Math.sin(f * Math.PI) * 0.9; c.drawImage(luz('faisca'), x + Math.sin(f * 5 + k * 3 + n) * w * 0.2 - z, y - h * (0.5 + f * 0.75) - z, z * 2, z * 2); }
      c.globalAlpha = 1;
    });
  }

  // com o monte parado, tudo vira uma imagem só: um desenho por quadro no lugar de trezentos
  let monte = null;
  function graos(c) {
    if (!g.dorme) { monte = null; return desenhaGraos(c); }
    if (!monte || monte.g !== g || monte.ev !== g.evento || monte.L !== L) {
      const { ox, oy, cs, dpr } = L; let a = 1e9, b = 1e9, d = -1e9, e = -1e9;
      for (let i = 0; i < g.n; i++) { const r = g.r[i] * 1.6; if (g.x[i] - r < a) a = g.x[i] - r; if (g.x[i] + r > d) d = g.x[i] + r; if (g.y[i] - r < b) b = g.y[i] - r; if (g.y[i] + r > e) e = g.y[i] + r; }
      const X = Math.floor(ox + a * cs), Y = Math.max(0, Math.floor(oy + b * cs)), w = Math.ceil(ox + d * cs) - X, h = Math.min(L.H, Math.ceil(oy + e * cs)) - Y;
      if (!(w > 0 && h > 0)) return;
      const t = tela(w * dpr, h * dpr), q = t.getContext('2d'); q.scale(dpr, dpr); q.translate(-X, -Y); desenhaGraos(q); monte = { t, X, Y, w: t.width / dpr, h: t.height / dpr, g, ev: g.evento, L };
    }
    c.drawImage(monte.t, monte.X, monte.Y, monte.w, monte.h);
  }
  function desenhaGraos(c) {
    if (!atlas) fazAtlas();
    const { ox, oy, cs } = L, folha = leve(atlas), d = atlas.d, nG = atlas.M.giros, x = g.x, y = g.y, px = g.px, py = g.py, r = g.r, b = 1 - g.alfa, z = 2 * FOLGA * cs; // b: quanto falta para o próximo passo da física
    for (let i = 0; i < g.n; i++) {
      const a = g.alvo[i], t = (a ? Math.min(1, r[i] / (a * 0.76)) * a : r[i]) * z, X = ox + (x[i] - (x[i] - px[i]) * b) * cs, Y = oy + (y[i] - (y[i] - py[i]) * b) * cs;
      if (Y < -t) continue;
      const v = ((Math.round(g.giro[i] / 6.2832 * nG) % nG) + nG) % nG;
      c.drawImage(folha, v * d, g.cara[i] * d, d, d, X - t / 2, Y - t / 2, t, t);
    }
  }
  let bordas = null;
  function fazBordas() {
    if (!bordas) bordas = [0, 1, 2, 3].map((k) => { const v = tela(32, 32), q = v.getContext('2d'), l = k === 0 ? q.createLinearGradient(0, 0, 0, 32) : k === 1 ? q.createLinearGradient(0, 32, 0, 0) : k === 2 ? q.createLinearGradient(0, 0, 32, 0) : q.createLinearGradient(32, 0, 0, 0); l.addColorStop(0, 'rgba(8,4,0,.72)'); l.addColorStop(1, 'rgba(8,4,0,0)'); q.fillStyle = l; q.fillRect(0, 0, 32, 32); return v; });
  }
  function sombraBorda(c, x, y, lado, a) {
    const { cs, ox, oy } = L, t = cs * 0.24; fazBordas();
    const B = leve(bordas[lado]); c.globalAlpha = a; const X = ox + x * cs, Y = oy + y * cs;
    if (lado === 0) c.drawImage(B, X, Y, cs, t * 1.3); else if (lado === 1) c.drawImage(B, X, Y + cs - t, cs, t); else if (lado === 2) c.drawImage(B, X, Y, t, cs); else c.drawImage(B, X + cs - t, Y, t, cs);
    c.globalAlpha = 1;
  }
  function pedras(c) {
    if (!L || !st || !g) return;
    const { ox, oy, cs, band, N, y5, GW, GH } = L, E = st.escav, totC = GW * GH;
    for (let k = 0; k < totC; k++) if (E[k] > 0.01) { const x = k % GW, y = (k - x) / GW; c.globalAlpha = E[k] * 0.86; c.fillStyle = '#17100a'; c.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5); }
    c.globalAlpha = 1;
    for (let x = 0; x < GW; x++) if (st.boca[x] > 0.01) { c.globalAlpha = st.boca[x]; c.fillStyle = '#17100a'; c.fillRect(ox + x * cs, oy + GH * cs - 1, cs, band + 3); c.globalAlpha = 1; }
    c.fillStyle = '#17100a'; c.fillRect(ox, y5, N * cs, band + 1); // garganta entre o poço e o tabuleiro
    graos(c);
    for (let k = 0; k < totC; k++) if (E[k] > 0.01) { // joias em volta projetam sombra no buraco
      const x = k % GW, y = (k - x) / GW;
      const cima = E[k] * (y ? 1 - E[k - GW] : x < N ? 0 : 1);
      const baixo = E[k] * (y + 1 < GH ? 1 - E[k + GW] : 1);
      const esq = E[k] * (x ? 1 - E[k - 1] : 1);
      const dir = E[k] * (x + 1 < GW ? 1 - E[k + 1] : 1);
      if (cima > 0.02) sombraBorda(c, x, y, 0, cima);
      if (baixo > 0.02) sombraBorda(c, x, y, 1, baixo);
      if (esq > 0.02) sombraBorda(c, x, y, 2, esq);
      if (dir > 0.02) sombraBorda(c, x, y, 3, dir);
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
    const { xp, xl, y5, hp, N, cs, band } = L, k = st.porta, esp = (xl - xp) * 0.8, alt = mix(hp - 1, N * cs + band, clamp(k, 0, 1)), treme = st.tranco && st.t - st.tranco < 0.26 && st.fase === 'jogo' && !G.calm() ? Math.sin(st.t * 62) * 1.1 * (1 - (st.t - st.tranco) / 0.26) : 0;
    c.save(); c.translate(xp + (xl - xp) / 2 + treme, y5); c.rotate(-Math.PI / 2 * k); c.translate(0, mix(0, esp * 0.5, clamp(k, 0, 1)));
    const e = mix(esp, esp * 0.75, clamp(k, 0, 1)), q = c.createLinearGradient(-e / 2, 0, e / 2, 0); q.addColorStop(0, '#8a5a1c'); q.addColorStop(0.35, '#ffe08a'); q.addColorStop(0.6, '#e6ad43'); q.addColorStop(1, '#7a4a14');
    c.fillStyle = q; c.fillRect(-e / 2, -alt, e, alt); c.strokeStyle = '#3d2308'; c.lineWidth = 1.5; c.strokeRect(-e / 2, -alt, e, alt);
    c.fillStyle = '#19b3a0'; c.strokeStyle = '#3d2308'; c.lineWidth = 1; for (const f of [0.22, 0.5, 0.78]) { c.beginPath(); c.arc(0, -alt * f, e * 0.24, 0, 7); c.fill(); c.stroke(); }
    c.restore();
  }
  // Folhas da serpente já no tamanho exato da tela. `fita` é um passo inteiro do corpo (escamas, penas e anel de ouro) que se repete; `quadros` são as cabeças pintadas, com o pescoço na mesma escama do corpo.
  let pele = null;
  const fazPele = () => inteira(peleEmPartes());
  function* peleEmPartes() {
    const H = L.caminho.esp, e = H * 1.26 / 292, d = L.dpr, i = im.pele, C = H * 0.906, P = C * 720 / 290, sobra = 26, Z = C / 193.33;
    const f = tela((P + sobra) * d, H * 1.26 * d), q = f.getContext('2d'), h = f.height; q.imageSmoothingQuality = 'high';
    for (let j = 0; j < 3; j++) q.drawImage(i, 0, 1, 480, 290, j * P * d / 1.5, (h - C * d) / 2, P * d / 1.5 + 1, C * d); // escamas
    for (let j = -2; j < 3; j++) { // do rabo para a cabeça: cada anel cobre as penas de trás. O último fica a um passo da gola
      const s = (j + 0.7) * P, raiz = s - 84 * e, pena = 204 * e * 0.92; q.drawImage(i, 480, 0, 204, 292, (raiz - pena) * d, 0, pena * d, h); q.drawImage(i, 684, 0, 216, 292, (s - 99 * e) * d, 0, 216 * e * d, h);
    }
    yield; const a = im.cobra, z = Z * d, k = tela(a.naturalWidth * z, a.naturalHeight * z), g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, k.width, k.height);
    if (pele) { solta(pele.fita); solta(pele.quadros); }
    pele = { H, dpr: d, P, Z, z, fita: f, quadros: k };
  }
  // Quadros de 640x320 com o pescoço entrando pela esquerda, na altura 160: de cima, três quartos, de lado, boca entreaberta, bote. Depois os dois de olho fechado e a gola de penas.
  // n: lugar na folha; bico: ponta do focinho; olhos: brilho; fecha: quadro da piscada
  const JUNTA = 230, EIXO = 333, GOLA = 7, CABECAS = [
    { n: 0, bico: 572, olhos: [[438, 93], [438, 223]], fecha: 5 },
    { n: 1, bico: 517, olhos: [[390, 177]] },
    { n: 2, bico: 530, olhos: [[399, 142]], fecha: 6 },
    { n: 3, bico: 530, olhos: [[399, 142]] },
    { n: 4, bico: 535, olhos: [[396, 95]] },
  ];
  const GIRO = (q) => -0.12 * clamp(q - 3, 0, 1) - 0.03 * clamp(q - 2, 0, 1); // a boca aberta levanta um pouco o focinho
  const BICO = [[295, -110], [305, -75], [300, 0], [297, 30], [285, 50], [252, 100], [269, 112], [262, 150]]; // contorno da frente da cabeça, de lado ou de boca aberta: à frente da junta e para o lado, em px da folha
  const VULTO = [[255, 200], [152, 340], [190, 610]]; // o Balam em qualquer pose da câmara: [até onde vai para a direita, até que altura], em px da arte
  // espinha: pontos do corpo no quadro, do rabo para a cabeça. Mais juntos na curva, mais soltos na reta
  const NE = 640, eX = new Float32Array(NE), eY = new Float32Array(NE), eA = new Float32Array(NE), eS = new Float32Array(NE), eL = new Float32Array(NE); let ne = 0, qX = 0, qY = 0, qA = 0;
  // A serpente é um tubo contínuo em fatias finas que seguem o caminho. O fim do pescoço gira aos poucos até o rumo da cabeça, então não há quina nem vão entre os dois.
  function cobra(c) {
    if (!ok(im.pele) || !ok(im.cobra)) return;
    const K = L.caminho, H = K.esp, t = st.t, viva = !G.calm(), fim = st.fase === 'pego', { px, py, pa, n, passo } = K;
    if (!pele || pele.H !== H || pele.dpr !== L.dpr) fazPele();
    const b = clamp(st.bote, 0, 1), golpe = !viva || fim ? 0 : b < 0.2 ? -0.3 * Math.sin(Math.PI * b / 0.2) : Math.sin(Math.PI * Math.pow((b - 0.2) / 0.8, 0.8)), S = st.cobra + (viva && !fim ? Math.sin(t * 1.05) * H * 0.07 : 0), kw = 1.5 / L.cs, amp = viva ? H * (0.055 + 0.03 * st.rasteja) : 0, fase = st.ondula, v = st.brava;
    // caminho + ondulação que corre da cabeça para o rabo; a cabeça ondula menos
    const pos = (s) => { let k = s / passo; k = k < 0 ? 0 : k > n - 1.001 ? n - 1.001 : k; const i = k | 0, u = k - i, a = pa[i] + (pa[i + 1] - pa[i]) * u, A = amp * clamp((S - s) / (H * 1.6), 0.15, 1), f = s * kw + fase, o = A * Math.sin(f);
      qX = px[i] + (px[i + 1] - px[i]) * u - Math.sin(a) * o; qY = py[i] + (py[i + 1] - py[i]) * u + Math.cos(a) * o; qA = a + Math.atan(A * kw * Math.cos(f)); };
    const M = c.getTransform(), m0 = M.a, m3 = M.d, e0 = M.e, f0 = M.f, meia = H * 0.5, { P, Z, z } = pele; // o jogo só aumenta e desloca a tela, nunca gira
    pos(S); let mira = 0; // brava, ela vira a cabeça para o Balam, tanto mais quanto já passou da viga
    if (v > 0) { const a = K.at(S + H * 0.4)[2], q = Math.atan2(L.y5 - altB() * 0.5 - qY, st.bx - qX) - a; mira = Math.atan2(Math.sin(q), Math.cos(q)) * suave(v) * mix(0.2, 1, suave(clamp((qY - L.y4) / (H * 0.95), 0, 1))); }
    const giro = viva ? GIRO(st.cq) : 0, rumo = K.at(S + H * 0.4)[2] + mira + (viva ? Math.sin(t * 1.35) * 0.055 + Math.sin(t * 2.9) * 0.02 : 0) + giro * 0.4 * (1 - 2 * st.ld), vira = rumo - qA; // a gola levanta junto com o focinho, e o pescoço acompanha
    const s1 = S - (EIXO - JUNTA) * Z, sc = s1 - JUNTA * Z, sg = sc + 33 * Z, s0 = s1 - H * 1.15; // sc: onde a folha da cabeça começa; de s0 a s1 o pescoço faz a volta
    ne = 0; let s = Math.max(2, K.vis, S - 19 * L.cs), nx = 0, ny = 0;
    while (ne < NE - 1) {
      pos(s); let x = qX, y = qY, a = qA; const w = s <= s0 ? 0 : suave(Math.min(1, (s - s0) / (s1 - s0)));
      if (w > 0 && ne) { const g = vira * suave(clamp((s + eS[ne - 1]) / 2 - s0, 0, s1 - s0) / (s1 - s0)), dx = x - nx, dy = y - ny, cg = Math.cos(g), sg = Math.sin(g); nx = x; ny = y; x = eX[ne - 1] + dx * cg - dy * sg; y = eY[ne - 1] + dx * sg + dy * cg; a += vira * w; } else { nx = x; ny = y; }
      eX[ne] = x; eY[ne] = y; eA[ne] = a; eS[ne++] = s; if (s >= s1) break;
      pos(s + 8); let g = Math.abs(qA - (a - vira * w)) / 8; if (s > s0 - 16) g += Math.abs(vira) * 1.5 / (s1 - s0); s = Math.min(s < sc ? sc : s < sg ? sg : s1, s + (s > s0 - 16 ? clamp(0.03 / (g + 1e-5), G.LITE ? 2.2 : 1.5, 6) : clamp(0.045 / (g + 1e-5), 2.2, v > 0 && s > s0 - H * 1.4 ? 3 : 15))); if (s1 - s < 2) s = s1; // sempre há um ponto onde a folha da cabeça e a gola começam
    }
    { // armada para o bote, ela recua o pescoço contra a parede da direita; no golpe ele se estica na direção da mira. A largura de cada fatia acompanha, sem abrir vão
      let mais = 0, rec = H * 0.27 * suave(v), e = H * (golpe * 0.36 + (st.mord || 0) * 0.5); const sr = s0 - H * 1.3;
      if (v > 0 && !fim) { // enquanto a partida corre ela nunca encosta nele: o bote para antes e, se ainda faltar espaço, o pescoço recua mais
        const vai = Math.cos(rumo), cai = Math.sin(rumo), gi = giro * 0.6, cg = Math.cos(gi), sg = Math.sin(gi), u = altB() / 546, perto = L.cs * mix(0.8, 0.36, clamp(golpe, 0, 1)), X = eX[ne - 1] - st.bx, Y = L.y5 - eY[ne - 1];
        const cabe = (e, r) => { for (const [f, l] of BICO) { const a = (f * cg - l * sg) * Z + e, b = -(f * sg + l * cg) * Z, x = X + r + a * vai - b * cai, y = Y - a * cai - b * vai; for (const [w, h] of VULTO) if (Math.hypot(Math.max(0, x - w * u), Math.max(0, y - h * u)) < perto) return false; } return true; };
        const acha = (f) => { let a = 0, b = 1; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (f(m)) a = m; else b = m; } return a; };
        if (!cabe(e, rec)) { if (e > 0 && cabe(0, rec)) e *= acha((k) => cabe(e * k, rec)); else { e = Math.min(e, 0); mais = H * 0.9 * (1 - acha((k) => cabe(e, rec + H * 0.9 * (1 - k)))) * suave(v); } }
        st.solta = e; st.mais = mais;
      } else if (fim) { e += st.solta * Math.max(0, 1 - st.fimT / 0.25); mais = st.mais * (1 - (st.mord || 0)); } // na derrota ela parte de onde estava, sem salto
      rec += mais;
      // Limita recuo para o corpo e as penas da serpente nunca encostarem no clip reto da parede direita xr
      let xMax = -1e9;
      for (let i = 1; i < ne; i++) if (eS[i] > sr && eX[i] > xMax) xMax = eX[i];
      if (rec > 0 && xMax > -1e8) rec = Math.min(rec, Math.max(0, L.xr - H * 0.68 - xMax));
      const ex = Math.cos(rumo) * e, ey = Math.sin(rumo) * e, puxa = Math.abs(e) > 0.1;
      let ax = eX[0], ay = eY[0];
      for (let i = 1; i < ne; i++) { const bx = eX[i], by = eY[i]; if (puxa && eS[i] > s0) { const w = suave((eS[i] - s0) / (s1 - s0)); eX[i] += ex * w; eY[i] += ey * w; } if (rec > 0 && eS[i] > sr) eX[i] += rec * suave(Math.min(1, (eS[i] - sr) / (H * 1.7))); eL[i] = eS[i] - eS[i - 1];
        if ((puxa || rec > 0) && eS[i] > sr) { const dx = eX[i] - eX[i - 1], dy = eY[i] - eY[i - 1], px = bx - ax, py = by - ay; eL[i] = Math.hypot(dx, dy); eA[i] += Math.atan2(px * dy - py * dx, px * dx + py * dy); } ax = bx; ay = by; } // a fatia gira junto com a curva nova
    }
    const ca = Math.cos(rumo), sa = Math.sin(rumo), X1 = eX[ne - 1], Y1 = eY[ne - 1];
    c.save(); poli(c, L.s); c.clip();
    // sombra no chão do corredor
    c.beginPath(); for (let i = 0; i < ne; i += 2) { if (i) c.lineTo(eX[i], eY[i] + H * 0.13); else c.moveTo(eX[0], eY[0] + H * 0.13); } c.lineTo(X1 + ca * H * 0.95, Y1 + sa * H * 0.95 + H * 0.13); c.lineWidth = H * 0.92; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = 'rgba(10,4,0,.34)'; c.stroke(); c.lineCap = 'butt';
    // corpo: a pele aperta e estica de leve quando ela rasteja (menos junto da cabeça, para casar com o pescoço) e engorda um pouco onde passa a respiração
    const onda = viva ? H * (0.02 + 0.05 * st.rasteja) : 0, estica = (s) => onda * Math.sin(t * 2.6 - (S - s) / P * 0.9) * clamp((sc - s) / (H * 2), 0, 1), gordo = (s) => (viva ? 1 + 0.022 * Math.sin(t * 2.3 + (S - s) / H * 0.8) : 1);
    // a luz do corredor vem sempre do alto: para a esquerda a pele é espelhada; no corpo a troca é larga, no meio da curva; na cabeça e na gola ela nunca fica pela metade com a serpente olhando para baixo
    const lado = (a, k = 1) => suave(mix((0.34 - Math.cos(a)) / 0.68, (-0.12 - Math.cos(a)) / 0.5, k)), ladoC = st.ld, junto = Math.max(v, Math.min(1, st.cq)), ladoS = (i) => { const w = lado((eA[i] + eA[i - 1]) / 2, clamp(1 - (sc - eS[i]) / (H * 1.2), 0, 1)); return junto > 0 ? mix(w, ladoC, junto * clamp(1 - (s1 - eS[i]) / (H * 1.6), 0, 1)) : w; };
    st.lado = clamp(lado(rumo), 0, 1);
    const fatia = (img, x0, y0, w0, h0, i, alt, al, min) => { // coluna de `img` entre os pontos i-1 e i; a sobra que tapa o vão de fora da curva continua o desenho dos lados, sem esticar
      const a = (eA[i - 1] + eA[i]) / 2, ca = Math.cos(a), sa = Math.sin(a), sb = (Math.abs(eA[i] - eA[i - 1]) * Math.max(meia, alt * 0.42) + 0.9) / 2, kx = w0 / Math.max(eL[i], 0.2), sa0 = Math.min(sb, (x0 - min) / kx), w = eL[i] + sa0 + sb, dx = -eL[i] / 2 - sa0, sx = x0 - sa0 * kx, sw = w0 + (sa0 + sb) * kx, h = alt * gordo(eS[i - 1]), x = m0 * (eX[i - 1] + eX[i]) / 2 + e0, y = m3 * (eY[i - 1] + eY[i]) / 2 + f0, q = ladoS(i);
      if (q < 0.98) { c.globalAlpha = al; c.setTransform(m0 * ca, m3 * sa, -m0 * sa, m3 * ca, x, y); c.drawImage(img, sx, y0, sw, h0, dx, -h / 2, w, h); }
      if (q > 0.02) { c.globalAlpha = al * (q < 0.98 ? q : 1); c.setTransform(m0 * ca, m3 * sa, m0 * sa, -m3 * ca, x, y); c.drawImage(img, sx, y0, sw, h0, dx, -h / 2, w, h); }
    };
    const fita = leve(pele.fita), hF = pele.fita.height, d = L.dpr; let u1 = eS[0] - estica(eS[0]) - sc;
    for (let i = 1; i < ne && eS[i - 1] < sc - 0.01; i++) { const u0 = u1; u1 = eS[i] - estica(eS[i]) - sc; let u = u0 % P; if (u < 0) u += P; fatia(fita, u * d, 0, (u1 - u0) * d, hF, i, H * 1.26, 1, 0); }
    // cabeça: `st.cq` anda de quadro em quadro. A troca é seca, no meio do caminho e com o focinho no mesmo lugar: fundir um no outro mostrava duas cabeças
    const folha = leve(pele.quadros), cq = clamp(st.cq, 0, CABECAS.length - 1), i0 = Math.min(CABECAS.length - 1, cq | 0), fr = suave(cq - i0), A = CABECAS[i0], B = CABECAS[i0 + 1] || A, l0 = A.bico - JUNTA, l1 = B.bico - JUNTA;
    const [C, sx] = fr < 0.5 ? [A, mix(1, l1 / l0, fr)] : [B, mix(l0 / l1, 1, fr)], fx = (n) => (n & 1) * 640 * z, fy = (n) => (n >> 1) * 320 * z;
    const manga = (n, de, al) => { const s = sc + de * Z, X = fx(n), Y = fy(n), k = z / Z; for (let i = 1; i < ne; i++) if (eS[i] > s + 0.01) { const a = Math.max(de * z, (eS[i - 1] - sc) * k); fatia(folha, X + a, Y, (eS[i] - sc) * k - a, 320 * z, i, 320 * Z, al, X + de * z); } };
    manga(C.n, 0, 1);
    c.setTransform(M); c.restore(); c.save(); poli(c, L.sClip); c.clip(); // a cabeça e a gola passam na frente da viga; só a moldura de fora recorta
    const resp = gordo(s1), pisca = viva ? clamp(1.5 - Math.abs((t % 4.3) - 0.14) / 0.09, 0, 1) : 0;
    const poe = (n, de, ate, sx, al) => c.drawImage(folha, fx(n) + de * z, fy(n), (ate - de) * z, 320 * z, (de - JUNTA) * Z * sx, -160 * Z, (ate - de) * Z * sx, 320 * Z, c.globalAlpha = al);
    const vai = (esp, giro) => { c.setTransform(m0 * ca, m3 * sa, -m0 * sa, m3 * ca, m0 * X1 + e0, m3 * Y1 + f0); c.scale(1, esp * resp); if (giro) c.rotate(giro); };
    const face = (esp, forca) => {
      vai(esp, giro * 0.6);
      {
        const X = (x) => (x - JUNTA) * Z * sx, Y = (y) => (y - 160) * Z;
        poe(C.n, JUNTA - 5, 600, sx, forca); if (C.fecha && pisca > 0.02) poe(C.fecha, JUNTA - 5, 600, sx, forca * pisca);
        c.globalCompositeOperation = 'lighter'; const r = H * (C.n ? 0.23 : 0.17); c.globalAlpha = forca * (C.fecha ? 1 - pisca : 1) * (0.26 + (viva ? 0.14 * Math.sin(t * 3.1) : 0) + v * 0.22); for (const [x, y] of C.olhos) c.drawImage(luz('olho'), X(x) - r, Y(y) - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over';
      }
    };
    const dois = (f) => { if (ladoC < 0.98) f(1, 1); if (ladoC > 0.02) f(-1, ladoC < 0.98 ? ladoC : 1); };
    dois(face); manga(GOLA, 33, 1); dois((esp, forca) => { vai(esp, 0); poe(GOLA, JUNTA - 6, 300, 1, forca); }); // a gola inteira por cima do rosto, para a emenda não aparecer entre as penas
    c.globalAlpha = 1; c.setTransform(M); c.restore();
  }
  // pontos de luz e poeira prontos para carimbar
  const luzes = {};
  function luz(n) {
    if (luzes[n]) return leve(luzes[n]); const c = luzes[n] = tela(48, 48), q = c.getContext('2d'), g = q.createRadialGradient(24, 24, 0, 24, 24, 24);
    const T3 = { olho: ['rgba(255,190,255,.95)', 'rgba(226,60,255,.55)', 'rgba(190,20,230,0)'], po: ['rgba(238,206,142,.75)', 'rgba(222,178,104,.36)', 'rgba(206,150,78,0)'], faisca: ['rgba(255,250,214,1)', 'rgba(255,206,92,.85)', 'rgba(255,170,40,0)'] }[n];
    g.addColorStop(0, T3[0]); g.addColorStop(n === 'faisca' ? 0.3 : 0.5, T3[1]); g.addColorStop(1, T3[2]); q.fillStyle = g; q.fillRect(0, 0, 48, 48);
    return c;
  }
  // ---------- Balam: quadros pintados ----------
  // [x, y, largura, altura na folha | canto x, y e tamanho em relação ao ponto do chão, em px da arte (546 de altura em pé) | topo do elmo x, y | sombra: centro e meia largura | altura do pulo já incluída]
  const QUADROS = {
    'giro-1': [218,346,193,333,-158,-552,322,555,16,-549,0,122], 'giro-2': [1686,346,198,329,-162,-548,330,549,4,-546,0,120], 'giro-3': [2,684,176,329,-135,-547,294,549,0,-545,0,117], 'giro-4': [525,2,176,334,-126,-555,293,557,-16,-550,0,123],
    'giro-5': [415,346,135,333,-99,-554,225,555,-20,-551,0,107], 'giro-6': [227,2,142,338,-105,-563,236,564,-40,-557,0,112], 'giro-7': [373,2,148,337,-119,-562,247,562,-48,-552,0,81], 'medo-1': [705,2,227,334,-171,-555,378,556,4,-553,0,132],
    'medo-2': [570,684,192,322,-111,-536,320,537,48,-534,0,130], 'medo-3': [1075,684,185,314,-115,-521,308,524,44,-520,0,121], 'medo-4': [1652,684,182,304,-112,-503,304,506,40,-502,0,120], 'medo-5': [233,1017,184,297,-113,-492,306,495,36,-487,0,119],
    'medo-6': [1465,684,183,305,-113,-506,305,509,48,-505,0,120], 'esforco-1': [1440,346,242,331,-193,-550,403,551,-36,-544,-2,168], 'esforco-2': [936,2,266,334,-250,-555,444,556,-100,-543,9,181], 'esforco-3': [766,684,305,316,-250,-526,509,527,-93,-524,56,214],
    'esforco-4': [958,346,262,332,-250,-553,436,554,-100,-543,-12,170], 'alivio-1': [356,684,210,328,-159,-544,350,546,10,-542,37,160], 'alivio-2': [182,684,170,329,-163,-548,284,549,-3,-546,0,128], 'alivio-3': [1224,346,212,332,-163,-550,353,553,8,-549,0,127],
    'alivio-4': [2,2,221,340,-178,-565,369,566,-6,-564,0,136], 'corrida-1': [2,1319,256,281,-173,-466,426,469,-60,-459,0,120], 'corrida-2': [870,1017,242,283,-158,-468,404,471,-44,-460,0,120], 'corrida-3': [629,1017,237,284,-157,-470,395,473,-44,-462,0,120],
    'corrida-4': [262,1319,247,277,-168,-458,411,461,-60,-451,0,120], 'corrida-5': [1587,1017,241,282,-157,-467,402,470,-60,-459,0,120], 'corrida-6': [1116,1017,239,283,-161,-469,398,472,-44,-462,0,120], 'calmo-1': [1206,2,212,334,-163,-554,354,556,8,-553,0,126],
    'calmo-2': [1422,2,223,334,-172,-555,372,557,16,-554,0,127], 'aceno-1': [1649,2,196,334,-164,-555,327,556,16,-554,0,126], 'aceno-2': [554,346,202,333,-164,-554,337,555,16,-553,0,126], 'aceno-3': [760,346,194,333,-165,-554,324,555,16,-553,0,126],
    'aceno-4': [2,346,212,334,-165,-555,354,556,16,-553,0,126], 'susto-1': [1359,1017,224,283,-172,-471,374,472,12,-469,0,132], 'susto-2': [2,1017,227,298,-187,-588,378,496,4,-586,0,92,93], 'pego-1': [1264,684,197,307,-127,-509,329,511,32,-507,0,150],
    'pego-2': [421,1017,204,293,-183,-487,340,488,-49,-486,-1,153], 'pego-3': [1838,684,205,299,-183,-497,341,499,-25,-495,0,161],
  };
  const lista = (n, t) => t.map(([k, ms]) => [n + '-' + k, ms]);
  // e: entrada; l: laço; s: saída. Um quadro troca pelo outro sem fundir (fundir faz fantasma)
  const VIRA = lista('giro', [[1, 60], [2, 55], [3, 55], [4, 55], [5, 55], [6, 55], [7, 60]]), VOLTA = VIRA.slice().reverse();
  const CENAS = {
    calmo: { l: lista('calmo', [[1, 900], [2, 900]]) },
    medo: { e: lista('medo', [[1, 90], [2, 90], [3, 80]]), l: lista('medo', [[4, 90], [5, 90], [4, 90], [5, 90], [6, 280]]), s: lista('medo', [[3, 80], [2, 90]]) },
    susto: { e: lista('susto', [[1, 90], [2, 240]]), l: lista('susto', [[1, 900]]) }, // pula e fica encolhido
    empurra: { e: VIRA.slice(1, 4).concat(lista('esforco', [[1, 110]])), l: lista('esforco', [[2, 100], [3, 260], [4, 130]]), s: lista('esforco', [[1, 90]]).concat(lista('giro', [[4, 55], [2, 60]])) },
    // com ela por perto ele vai para a porta e volta sem passar pelo rosto calmo do giro
    apavora: { e: lista('medo', [[1, 90]]).concat(lista('esforco', [[4, 110]])), l: lista('esforco', [[2, 100], [3, 260], [4, 130]]), s: lista('esforco', [[4, 90]]) },
    alivio: { e: lista('alivio', [[1, 420], [2, 520], [3, 260]]), l: lista('alivio', [[4, 600]]) },
    festa: { e: lista('alivio', [[3, 90]]), l: lista('alivio', [[4, 600]]) },
    aceno: { e: lista('aceno', [[1, 100]]), l: lista('aceno', [[2, 130], [3, 130], [4, 130], [3, 130]]), s: lista('aceno', [[1, 90]]) },
    corrida: { l: lista('corrida', [[1, 70], [2, 70], [3, 70], [4, 70], [5, 70], [6, 70]]) },
    vira: { e: VIRA, l: lista('giro', [[7, 900]]) },
    volta: { e: VOLTA, l: lista('giro', [[1, 900]]) },
    pego: { e: lista('pego', [[1, 80], [2, 90]]), l: lista('pego', [[3, 900]]) },
  };
  const papel = () => { // o que ele faz agora
    if (st.fase === 'corre') return 'corrida'; if (st.fase === 'pego') return 'pego'; if (st.fase !== 'jogo') return st.papel || 'calmo';
    return st.susto > 0.2 || st.bote < 0.92 ? 'susto' : st.vibra > 0 ? (st.alivia ? 'alivio' : 'festa') : st.gosta > 0 && st.tens < 0.7 ? 'festa' : CENAS[st.acao] ? (st.acao === 'empurra' && st.tens > 0.4 ? (G.calm() ? 'medo' : 'apavora') : st.acao) : st.tens > 0.4 ? 'medo' : 'calmo';
  };
  function quadro(dt) {
    const n = papel(), viva = !G.calm(); let q = st.q;
    if (!q || q.n !== n) {
      const C = CENAS[n], antes = q && !['susto', 'pego', 'corrida', 'vira'].includes(n) && q.k >= q.ini && CENAS[q.n].s || [], e = viva ? antes.concat(C.e || []) : [];
      q = st.q = { n, p: e.concat(C.l), ini: e.length, k: 0, t: 0 }; st.amassa = 1; passou(q);
    }
    st.amassa = Math.max(0, st.amassa - dt / 0.2); q.t += dt * 1000;
    if (!viva) { if (n === 'corrida' || n === 'susto') q.k = q.ini; return; }
    while (q.t >= q.p[q.k][1]) { q.t -= q.p[q.k][1]; if (++q.k >= q.p.length) q.k = q.ini; passou(q); }
  }
  function passou(q) { // o que cada quadro provoca ao entrar
    const n = q.p[q.k][0];
    if (q.n === 'alivio' && n === 'alivio-4' && st.pulo <= 0) { st.pulos = 1; st.pulo = 0.001; }
    if (n === 'corrida-1' || n === 'corrida-4') poeira(st.bx + L.cs * 0.25, L.y5, 2);
    if (n === 'esforco-3' && st.fase === 'jogo') st.tranco = st.t;
  }
  let poses = null;
  function fazPoses() { // a folha no tamanho exato da tela
    const al = altB(), z = Math.min(1, al / 546 * L.dpr / 0.6), i = im.poses, velha = poses; poses = tela(i.naturalWidth * z, i.naturalHeight * z); Object.assign(poses, { z, al, dpr: L.dpr });
    const q = poses.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, i.naturalWidth * z, i.naturalHeight * z); solta(velha);
  }
  function balam(c) {
    if (st.escuro > 0.95 || st.fase === 'fora' || !ok(im.poses)) return; // no escuro da derrota não sobra ponta do elmo na beira da porta
    const al = altB(), e = al / 546, t = st.t, viva = !G.calm(), chao = L.y5 - 1; if (!poses || poses.al !== al || poses.dpr !== L.dpr) fazPoses();
    const q = st.q, n = q ? q.p[q.k][0] : 'calmo-1', cena = q ? q.n : 'calmo', [ax, ay, aw, ah, dx, dy, w, h, hx, hy, sx, sw, ar] = QUADROS[n], z = poses.z;
    const medo = cena === 'medo', corre = cena === 'corrida', forca = n === 'esforco-3', passada = corre && q ? (q.k + q.t / 70) / 3 * Math.PI : 0;
    const x = st.bx + (viva ? (medo ? Math.sin(t * 47) * 0.9 : forca ? Math.sin(t * 60) * 0.6 : 0) : 0), sobe = corre && viva ? Math.abs(Math.cos(passada)) * al * 0.045 : 0, y = chao - st.puloH - sobe, alto = st.puloH + sobe + (ar || 0) * e;
    c.save(); c.globalAlpha = 0.42 * (1 - Math.min(0.5, alto / al)); c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + sx * e, chao, sw * e * (1 - Math.min(0.45, alto / al)), L.cs * 0.09, 0, 0, 7); c.fill(); c.restore();
    // vida entre um quadro e outro: respira, amassa na troca de pose, estica no pulo e inclina na corrida, sempre com o pé no chão
    let m = viva ? (medo ? 0.012 * Math.sin(t * 9) : corre ? 0 : 0.011 * Math.sin(t * 2.4)) - 0.035 * Math.sin(Math.PI * st.amassa) : 0;
    if (viva && st.pulo > 0) { const p = st.pulo; m += p < 0.14 ? -0.06 : p > 0.88 ? -0.05 : 0.04; }
    c.save(); c.translate(x, y); if (viva) c.rotate(corre ? -0.035 : cena === 'calmo' ? 0.008 * Math.sin(t * 1.3) : 0); c.scale(e * (1 - m * 0.6), e * (1 + m)); c.drawImage(leve(poses), ax * z, ay * z, aw * z, ah * z, dx, dy, w, h);
    if (viva && (medo || (cena === 'empurra' || cena === 'apavora') && q.k >= q.ini)) for (const [gx, gy, d, l] of [[-92, 92, 0, -1], [98, 80, 0.5, 1], [-70, 30, 0.75, -1]]) { // gotas de suor saltam do elmo
      const p = (t * 1.15 + d) % 1, X = hx + gx + l * p * 34, Y = hy + gy - Math.sin(p * 2.4) * 26 + p * p * 60, r = 8.5; c.globalAlpha = Math.min(1, st.tens + 0.5) * Math.min(1, p * 6) * (1 - p * p); c.fillStyle = '#c9f2ff'; c.strokeStyle = '#235f7c'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(X, Y - r * 1.7); c.quadraticCurveTo(X + r * 1.3, Y + r * 0.2, X, Y + r); c.quadraticCurveTo(X - r * 1.3, Y + r * 0.2, X, Y - r * 1.7); c.stroke(); c.fill();
    }
    c.restore(); st.cab = [x + hx * e, y + hy * e * (1 + m)];
  }
  // derrota: a luz da toca apaga suavemente dentro das paredes emolduradas e só ficam os olhos da serpente
  function breu(c) {
    const k = st.escuro, { xl, xr, y0, y1, y4, y5, gap, hc, cs } = L, x = mix(xl, xr, 0.52), y = y5 - hc * 0.52, a = clamp((k - 0.45) / 0.55, 0, 1), d = cs * 0.56, r = cs * 0.55;
    if (cena) { c.save(); c.beginPath(); c.rect(xl, y1, xr - gap - xl, y4 - y1); c.clip(); c.globalAlpha = k; c.drawImage(leve(cena), 0, 0, L.W, cena.height / L.dpr); c.restore(); } // a cabeça, que passa na frente da viga, some junto com a luz
    c.save(); poli(c, L.s); c.clip();
    const gEsc = c.createLinearGradient(0, 0, 0, y0 + cs * 0.4);
    gEsc.addColorStop(0, 'rgba(10,6,5,' + (k * 0.68).toFixed(3) + ')');
    gEsc.addColorStop(1, 'rgba(10,6,5,' + k.toFixed(3) + ')');
    c.fillStyle = gEsc; c.fillRect(xl - cs, 0, xr - xl + cs * 2, L.H);
    for (const s of [-1, 1]) {
      c.save(); c.translate(x + s * d, y); c.rotate(s * -0.3); c.globalAlpha = a * 0.55; c.globalCompositeOperation = 'lighter'; c.drawImage(luz('olho'), -r, -r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a;
      const w = cs * 0.34, h = cs * 0.17 * a; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 2, w, 0); c.quadraticCurveTo(0, h * 2, -w, 0); c.fillStyle = '#d45bff'; c.fill(); c.beginPath(); c.ellipse(0, 0, w * 0.34, h * 0.8, 0, 0, 7); c.fillStyle = '#f4c9ff'; c.fill(); c.beginPath(); c.ellipse(0, 0, w * 0.11, h * 0.92, 0, 0, 7); c.fillStyle = '#1c0526'; c.fill(); c.restore();
    }
    c.restore();
  }
  function fazVinheta() { if (vinheta) return; vinheta = tela(90, 160); const q = vinheta.getContext('2d'); q.scale(1, 160 / 90); const l = q.createRadialGradient(45, 45, 26, 45, 45, 64); l.addColorStop(0, 'rgba(220,20,10,0)'); l.addColorStop(1, 'rgba(220,20,10,.85)'); q.fillStyle = l; q.fillRect(0, 0, 90, 90); }
  // por cima de tudo: aperto, escuro da derrota, setas do começo e a fala
  function frente(c) {
    if (!L || !st) return; const { W, H, cs, ox, oy, N } = L, viva = !G.calm();
    if (st.fase === 'jogo' && G.state.moves <= CFG.aperto) {
      fazVinheta();
      c.globalAlpha = 0.26 + (viva ? 0.15 * Math.sin(st.t * 5) : 0) + (CFG.aperto - G.state.moves) * 0.045; c.drawImage(leve(vinheta), 0, 0, W, H); c.globalAlpha = 1;
    }
    if (st.escuro > 0) breu(c);
    if (st.dica && st.fase === 'jogo') for (let k = 0; k < N; k++) {
      const p = viva ? (st.t * 0.9 + k * 0.12) % 1 : 0.4, X = ox + (k + 0.5) * cs, Y = oy + (0.35 + p * 1.5) * cs, a = Math.sin(Math.PI * p), z = cs * 0.24;
      c.globalAlpha = a; c.beginPath(); c.moveTo(X - z * 0.45, Y - z * 1.3); c.lineTo(X + z * 0.45, Y - z * 1.3); c.lineTo(X + z * 0.45, Y); c.lineTo(X + z, Y); c.lineTo(X, Y + z * 1.2); c.lineTo(X - z, Y); c.lineTo(X - z * 0.45, Y); c.closePath(); c.fillStyle = '#ffd75e'; c.strokeStyle = '#5a3208'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); c.fill(); c.globalAlpha = 1;
    }
    if (st.fala && st.cab) frase(c);
    if (cort && passoE < ENSAIO.length) { const f = ENSAIO[passoE++]; c.save(); try { f(c); } catch {} c.restore(); }
  }
  function frase(c) {
      const { W, cs } = L, f = st.fala, k = Math.min(1, f.t / 0.16), z = k < 1 ? 0.6 + 0.4 * suave(k) : 1, px = Math.round(clamp(cs * 0.4, 13, 24)); c.save(); c.font = '800 ' + px + 'px "Baloo 2","Switzer",sans-serif';
      const w = c.measureText(f.txt).width + px * 1.3, h = px * 1.7, X = clamp(st.humor === 'panico' ? Math.min(st.cab[0] + cs * 0.5, st.cab[0] + cs * 0.72 - w / 2) : st.cab[0] + cs * 0.5, w / 2 + 6, W - w / 2 - 6), Y = st.cab[1] - h * 0.62;
      c.globalAlpha = Math.min(1, (f.dur - f.t) / 0.2); c.translate(X, Y + h / 2); c.scale(z, z); c.translate(0, -h / 2);
      c.beginPath(); c.moveTo(clamp(st.cab[0] - X, -w / 2 + 10, w / 2 - 22) + 14, h / 2 - 2); c.lineTo(clamp(st.cab[0] - X, -w / 2 + 10, w / 2 - 22) + 3, h / 2 + px * 0.55); c.lineTo(clamp(st.cab[0] - X, -w / 2 + 10, w / 2 - 22), h / 2 - 2); c.closePath(); c.fillStyle = '#fff8e2'; c.strokeStyle = '#6b3f12'; c.lineWidth = 2.5; c.stroke(); const cauda = () => c.fill();
      const rr = h * 0.42; const cx = new Path2D(); cx.moveTo(-w / 2 + rr, -h / 2); cx.arcTo(w / 2, -h / 2, w / 2, h / 2, rr); cx.arcTo(w / 2, h / 2, -w / 2, h / 2, rr); cx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, rr); cx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, rr); cx.closePath(); c.stroke(cx); c.fill(cx); cauda();
      c.fillStyle = '#4a2407'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.txt, 0, px * 0.07); c.restore();
  }

  // ---------- texto que acompanha o arco da faixa pintada ----------
  // A faixa (800 x 215) é um arco de círculo com centro em (400, 1166). Cada linha usa um arco do mesmo centro, então o texto fica paralelo à moldura.
  let regua = null;
  function curva(caixa, txt) {
    const MAX = 486, cjk = /[\u3040-\u30ff\u4e00-\u9fff]/.test(txt), alto = /[\u0900-\u097f]/.test(txt), F = cjk ? 33 : alto ? 34 : 36, letra = getComputedStyle(caixa).fontFamily; regua = regua || tela(1, 1).getContext('2d');
    const larg = (x, f) => { regua.font = '800 ' + f + 'px ' + letra; return regua.measureText(x).width; };
    txt = txt.trim().replace(/ (?=[!?:;»])/g, '\u00a0'); let linhas = [txt], f = Math.min(40, 40 * MAX / larg(txt, 40));
    if (f < F) { // não cabe em uma linha: quebra onde as duas ficam mais parecidas
      let melhor = 1e9; const corta = (i, a, b) => { const x = larg(a, F), y = larg(b, F), n = Math.max(x, y) + (cjk && !/[をてにではが、]/.test(txt[i - 1]) ? 90 : 0); if (n < melhor) { melhor = n; linhas = [a, b]; } };
      for (let i = 1; i < txt.length; i++) if (txt[i] === ' ') corta(i, txt.slice(0, i), txt.slice(i + 1)); else if (cjk && !/[！？、。ー]/.test(txt[i])) corta(i, txt.slice(0, i), txt.slice(i));
      f = Math.min(F, F * MAX / Math.max(...linhas.map((x) => larg(x, F))));
    }
    const NS = 'http://www.w3.org/2000/svg', no = (n, a, pai) => { const e = document.createElementNS(NS, n); for (const i in a) e.setAttribute(i, a[i]); if (pai) pai.appendChild(e); return e; }, svg = no('svg', { viewBox: '0 0 800 215', 'aria-hidden': 'true' }), meio = 78 + f * (alto ? 0.36 : cjk ? 0.35 : 0.29), passo = f * 0.96; // meio: linha de base de uma linha só
    linhas.forEach((x, i) => {
      const r = 1166 - (meio + (i - (linhas.length - 1) / 2) * passo), y = 1166 - Math.sqrt(r * r - 78400), id = 'blArco' + i; no('path', { id, d: 'M120 ' + y.toFixed(1) + 'A' + r.toFixed(1) + ' ' + r.toFixed(1) + ' 0 0 1 680 ' + y.toFixed(1), fill: 'none' }, svg);
      const e = no('text', { 'font-size': f.toFixed(1), 'text-anchor': 'middle' }, svg), p = no('textPath', { href: '#' + id, startOffset: '50%' }, e); p.textContent = x;
    });
    caixa.setAttribute('aria-label', txt); caixa.replaceChildren(svg); return linhas;
  }

  // dica de jogada: a conta da melhor troca é repartida, uma troca por quadro, para não segurar a tela; o resultado é o mesmo da conta inteira
  let busca = null;
  function dica(s) {
    const t = performance.now(); if (!busca || busca.s !== s || t - busca.t > 400) busca = { s, l: LR.allMoves(s), i: 0, m: null };
    busca.t = t; if (busca.i < busca.l.length) { const mv = busca.l[busca.i++]; busca.m = LR.monteBest(s, busca.m ? [busca.m, mv] : [mv]); return null; }
    const m = busca.m; busca = null; return m;
  }
  function poeDica() { // de novo quando a letra do jogo terminar de carregar: a largura muda
    const d = el.querySelector('.bl-dica'), x = T('tip'); curva(d, x); if (document.fonts && !document.fonts.check('800 36px "Baloo 2"', x)) document.fonts.load('800 36px "Baloo 2"', x).then((f) => { if (f.length && !d.hidden) curva(d, x); }, () => {});
  }

  // ---------- HUD (compacto: sem contador de pedras; apenas jogadas + pause pequenos no canto direito) ----------
  function painel() {
    if (!el) {
      el = document.createElement('div'); el.id = 'blPanel';
      el.innerHTML = '<div class="bl-mov"><b></b></div><button class="bl-pausa" type="button"></button><div class="bl-dica" role="img"></div>';
      el.querySelector('.bl-pausa').onclick = () => { G.Sound.play('click'); G.openPause(); };
      document.addEventListener('pointerdown', (e) => { if (e.target && e.target.tagName === 'CANVAS') toque(); }, true);
    }
    el.classList.toggle('lite', !!G.LITE);
    const h = document.getElementById('hud'); if (el.parentNode !== h) h.appendChild(el);
    return el;
  }
  function paint() {
    if (!ativo() || !st) return; painel(); const s = G.state, m = el.querySelector('.bl-mov b');
    if (m.textContent !== String(s.moves)) { m.textContent = s.moves; m.parentNode.classList.toggle('perigo', s.moves <= CFG.aperto); if (st.ultimo !== s.moves) { st.ultimo = s.moves; if (m.animate && !G.calm()) m.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); } }
    el.querySelector('.bl-mov').setAttribute('aria-label', T('moves', { n: s.moves })); el.querySelector('.bl-pausa').setAttribute('aria-label', G.T('pause'));
  }

  // ---------- fim ----------
  async function fim(won) {
    const s = G.state, vivo = () => G.state === s && G.scene === 'play'; G.Ads.gameplay(false); G.finishRun(won ? 'win' : 'lose', won ? undefined : { reason: 'moves' });
    const moedas = won ? premio() : 0; // grava a vitória e as moedas antes da animação: fechar o app no meio não perde nem paga de novo
    toque(); st.fala = null; const pronto = janela(won, moedas); // monta durante o desfecho
    if (won) await vitoria(vivo); else await derrota(vivo);
    const abrir = await pronto;
    if (vivo()) { const card = abrir(); if (moedas) voo(card, moedas); }
  }
  async function vitoria(vivo) {
    const { xl, xp, cs, ox, y5 } = L, c0 = st.cobra;
    st.fase = 'salvo'; st.humor = 'feliz'; el.classList.add('fim'); G.anim(0.9, (e) => { st.cobra = c0 - cs * 3.2 * e; }, 'inout');
    st.papel = 'alivio'; st.pulos = 0; fala('good', 1.1); await G.wait(1.25); if (!vivo()) return; st.papel = 'vira';
    G.Sound.play('rock'); await G.anim(0.34, (e) => { st.porta = e; }, 'in'); if (!vivo()) return;
    G.addShake(0.6); G.buzz(30); poeira(ox + cs * 0.4, y5, 10); poeira(ox + cs * 2, y5, 10); faiscas(ox + cs * 1.2, y5, 8);
    G.anim(0.26, (_, p) => { st.porta = 1 - Math.sin(Math.PI * p) * 0.05; }, 'lin').then(() => { st.porta = 1; });
    await G.wait(0.16); if (!vivo()) return;
    const x0 = st.bx, x1 = portaX(); st.fase = 'corre'; await G.anim(0.95, (e) => { st.bx = mix(x0, x1, e); }, 'inout'); if (!vivo()) return;
    // livre: pula com a clava no alto e depois acena para quem jogou
    st.fase = 'salvo'; st.papel = 'volta'; await G.wait(0.36); if (!vivo()) return;
    st.papel = 'festa'; st.pulos = 3; st.pulo = 0.001; G.Sound.play('win'); G.buzz([30, 60, 30, 60, 90]); if (!G.calm()) G.winBurst(2); faiscas(x1, y5 - cs * 0.5, 10);
    await G.wait(1.05); if (!vivo()) return;
    st.papel = 'aceno'; fala('thanks', 2.4); await G.wait(1.5);
  }
  async function derrota(vivo) {
    const c0 = st.cobra, K = L.caminho; st.fase = 'pego'; st.acao = 'parado'; st.humor = 'panico'; G.Sound.play('bad');
    await G.wait(0.25); if (!vivo()) return;
    const x0 = st.bx; G.anim(0.3, (e) => { st.bx = x0 - L.cs * 0.2 * e; }, 'out'); st.pulos = 0;
    G.anim(0.42, (e) => { st.cobra = mix(c0, K.bote, e); st.mord = e; }, 'in'); await G.wait(0.16); if (!vivo()) return;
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
    const p = caixa.querySelector('img').getBoundingClientRect(), x2 = p.left + p.width / 2, y2 = p.top + p.height / 2;
    for (let i = 0; i < K; i++) {
      const m = new Image(); m.src = 'assets/ui-lr/moeda.webp'; m.alt = ''; m.className = 'bl-moeda'; el.appendChild(m);
      const at = (x, y, s) => 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + s + ')';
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
  // Os dois WebP originais ficam disponíveis mesmo quando o servidor devolve 503.
  const reservaBotao = {
    sim: 'data:image/webp;base64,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',
    nao: 'data:image/webp;base64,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',
  };
  function veste(raiz) {
    for (const [k, q] of [['painel', '.bl-quadro'], ['sim', '.bl-sim'], ['nao', '.bl-nao']]) {
      const src = ok(im[k]) ? im[k].src : reservaBotao[k];
      if (src) raiz.querySelector(q).style.backgroundImage = 'url("' + src + '")';
    }
    raiz.classList.toggle('sem-arte', !ok(im.painel));
  }
  async function recupera(card) {
    const quadro = card.querySelector('.bl-quadro'), vivo = () => quadro.isConnected && !document.getElementById('modal').hidden;
    while (vivo() && !CARTAO.every((k) => ok(im[k]))) {
      await pausa(1200); if (!vivo()) return;
      await Promise.all(CARTAO.map(pega)); if (vivo()) veste(card);
    }
  }
  async function cartao(titulo, texto, extra, sim, nao, aSim, aNao, img, volta = 'blNao', convite = false) {
    const arte = arteDoCartao(9000), caixa = document.createElement('div');
    caixa.innerHTML = '<div class="bl-quadro"><h2>' + titulo + '</h2><img class="bl-heroi" alt="" decoding="async" src="' + img + '"><p>' + texto + '</p>' + extra + '</div><div class="bl-bts"><button class="bl-sim" id="blSim" type="button">' + sim + '</button><button class="bl-nao" id="blNao" type="button">' + nao + '</button></div>';
    caixa.querySelector('#' + volta).dataset.volta = '1';
    caixa.querySelector('#blSim').onclick = () => { G.Sound.play('click'); aSim(); };
    caixa.querySelector('#blNao').onclick = () => { G.Sound.play('click'); aNao(); };
    const imagens = [...caixa.querySelectorAll('img')];
    const decodifica = imagens.map((i) => (i.decode ? i.decode().catch(() => {}) : null));
    await Promise.all([arte, Promise.race([Promise.all(decodifica), pausa(900)])]);
    const reservas = ['sim', 'nao'].filter((k) => !ok(im[k])).map((k) => { const i = new Image(); i.src = reservaBotao[k]; return i.decode ? i.decode().catch(() => {}) : null; });
    if (reservas.length) await Promise.race([Promise.all(reservas), pausa(500)]);
    veste(caixa);
    return () => {
      const card = G.openModal('');
      card.classList.add('bl-card');
      if (convite) card.classList.add('bl-convite');
      card.classList.toggle('sem-arte', caixa.classList.contains('sem-arte'));
      card.append(...caixa.childNodes);
      recupera(card);
      return card;
    };
  }
  const entra = () => { G.closeModal(); G.wipe(() => G.startLevel(CFG.id)); };
  function sai() { G.abandonRun('map'); G.closeModal(); G.wipe(() => { if (volta === 'mapa') G.openMap(); else { G.openMenu(); G.openChallenges(); } }); }
  function janela(won, moedas) {
    const falta = LR.monteLeft(G.state);
    if (won) return cartao(T('win'), T('wintext'), moedas ? '<div class="bl-premio"><img alt="" src="assets/ui-lr/moeda.webp"><b>+' + moedas + '</b></div>' : '', T('next'), T('again'), sai, entra, CFG.heroi.aceno, 'blSim');
    return cartao(T('lose'), T(falta === 1 ? 'losetext1' : 'losetext', { n: falta }), '', T('retry'), T('leave'), entra, sai, CFG.heroi.calmo);
  }
  // convite opcional no caminho do mapa; não gasta vida e aparece uma vez só
  function oferta(id, teste) {
    if (!CFG.ativo) return false;
    const v = G.save.balam = G.save.balam || {}, l = G.level || {}; if (!teste && (v.visto || !Number.isInteger(id) || id < CFG.oferta || CFG.semOferta(id) || l.hard || l.weekly)) return false;
    v.visto = 1; G.persist(); volta = 'mapa'; const onde = G.scene;
    const pronto = cartao(T('title'), T('offer'), '<div class="bl-premio"><img alt="" src="assets/ui-lr/moeda.webp"><b>+' + CFG.moedas + '</b></div>', T('play'), T('skip'), entra, () => { G.closeModal(); G.wipe(G.openMap); }, CFG.heroi.aceno, 'blNao', true);
    pronto.then(baixa);
    (typeof LRCarga === 'undefined' ? pronto : LRCarga.espera(pronto)).then(async () => {
      const abrir = await pronto;
      if (G.scene === onde) abrir();
    });
    return true;
  }
  const liberado = () => CFG.ativo && ((G.save.unlocked || 1) > CFG.oferta || !!(G.save.balam && G.save.balam.visto));
  const cartaoDesafio = () => (!liberado() ? '' : '<li class="chal chal-rescue chal-balam"><div class="chal-scene" style="background-image:url(' + ARTE.camara + ')"><img alt="" src="' + CFG.heroi.aceno + '"></div><div class="chal-txt"><b>' + T('title') + '</b><span>' + T('card') + '</span></div><div class="chal-foot"><small>' + G.T('rg.cardfoot') + '</small><button class="chal-go" type="button" data-balam="1">' + G.T('play') + '</button></div></li>');
  const abre = () => { volta = 'desafios'; baixa(); entra(); };
  const teste = (o) => { if (o) Object.assign(st, o); return st; }; // para fotos e testes
  const nota = () => st && { fase: st.fase, cobra: Math.round(st.cobra), graos: g && g.n, poco: g && g.noPoco, alvo: g && g.alvoPoco, tab: g && g.noTab, dorme: g && g.dorme, humor: st.humor, acao: st.acao, tens: +st.tens.toFixed(2), espera: !!st.espera, L: L && { cs: L.cs, ox: L.ox, oy: L.oy, hl: L.hl, hc: L.hc, gw: L.gw, y0: L.y0 }, K: L && { ini: L.caminho.ini, camara: L.caminho.camara, fim: L.caminho.fim, bote: L.caminho.bote, esp: L.caminho.esp } };

  if (typeof window === 'undefined') return void (module.exports = { criaGraos, CFG, nivel, MATERIAIS });
  window.LRBalam = { CFG, conecta, nivel, pronto, cortina, emCena, fit, reset, onMonte, onOut, onGems, onCede, assentou, toque, paint, update, fundo, pedras, frente, fim, curva, dica, poeDica, oferta, cartao: cartaoDesafio, abre, entra, sai, nota, teste, graos: () => g };
})();

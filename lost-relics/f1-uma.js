// Fase "uma coisa só": joias e PEDRINHAS no mesmo tabuleiro, com o filhote em vídeo 3D por estado.
// O tabuleiro começa só com joias; na primeira jogada as pedrinhas caem pelo duto e preenche os vãos que as joias abriram.
// F1Uma.montar(el, {base, modo:'tutorial'|'dificil', textos, aoDrenar, aoJogada, aoVitoria, aoDerrota, aoSom, cartao})
(function (root) {
  'use strict';
  const W = 390, H = 844, COLS = 7, ROWS = 8, C = 50, X0 = 20, Y0 = 330;
  const CENA = { x: -18, y: 66, w: 448, h: 252 }, POCO = { x: 20, w: 50, topo: 66 };
  // tutorial: sem derrota (a água assusta e para antes do filhote). dificil: mais pedrinhas, 6 joias e água que afoga.
  const MODOS = {
    tutorial: { tipos: 5, pedras: 12, porJogada: 4, beat: 3, segmentos: 8, trava: 5, meio: 3, queixo: 99, fim: 99 },
    dificil: { tipos: 6, pedras: 22, porJogada: 5, beat: 2, segmentos: 6, trava: 99, meio: 2, queixo: 4, fim: 6 },
  };
  const BEAT = 2; // na 2ª jogada a água sobe de qualquer jeito (história)
  // nome: [arquivo, repete, velocidade]
  const VIDEOS = {
    tutorial: { baixo: ['v0-baixo', true, 1], sobe1: ['v1q-quase', false, 1], nivel1: ['v1q-quaseloop', true, 1], resgate: ['v6q-resgate', false, 1] },
    dificil: { baixo: ['v0-baixo', true, 1], sobe1: ['v1-sobe-meio', false, 1.8], nivel1: ['v2-meio', true, 1], sobe2: ['v3-sobe-queixo', false, 1.8], nivel2: ['v4-queixo', true, 1], derrota: ['v5-derrota', false, 1.35], resgate: ['v6-resgate', false, 1.3] },
  };
  const COR_JOIA = ['#ff5566', '#4fe08a', '#5c8cff', '#ffb43d', '#b66bff', '#dff6ff'];
  const TEXTOS = {
    tutorial: { dica: 'Junte 3 joias iguais!', dicaPedras: 'Abra espaço junto às pedras para elas se espalharem!', dicaAgua: 'A água está subindo! Libere as pedras para salvar o filhote.', pedras: 'Pedras', agua: 'Água', venceu: 'Filhote salvo!', continuar: 'Continuar', perdeu: 'A água subiu demais', denovo: 'Tentar de novo' },
    dificil: { dica: 'Libere todas as pedras antes que a água suba!', dicaPedras: 'Combine joias abaixo das pedras para elas descerem!', dicaAgua: 'A água subiu! Cada jogada sem liberar pedras custa caro.', pedras: 'Pedras', agua: 'Água', venceu: 'Filhote salvo!', continuar: 'Continuar', perdeu: 'A água subiu demais', denovo: 'Tentar de novo' },
  };

  // ================= motor (sem tela: também roda no Node para calibrar) =================
  function motor(modo, sorte) {
    const M = MODOS[modo] || MODOS.tutorial, rnd = sorte || Math.random;
    let id = 0, opcoesAtuais;
    const S = { M, g: null, reserva: 0, jogadas: 0, seco: 0, nivel: 0, fim: '' };
    const joia = () => ({ id: ++id, t: 'j', v: (rnd() * M.tipos) | 0 });
    const pedra = () => ({ id: ++id, t: 'p', v: 0 });
    const cada = (f) => { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) f(S.g[r][c], r, c); };
    const noTabuleiro = () => { let n = 0; cada((o) => { if (o && o.t === 'p') n++; }); return n; };
    const total = () => S.reserva + noTabuleiro();
    function grupos() {
      const g = S.g, encontrados = [];
      let vistos;
      function linha(y, x, dy, dx, tamanho) {
        let cor = -1, inicio = 0;
        for (let i = 0; i <= tamanho; i++) {
          const o = i < tamanho ? g[y + i * dy][x + i * dx] : null;
          const proxima = o && o.t === 'j' ? o.v : -1;
          if (proxima === cor) continue;
          if (cor !== -1 && i - inicio >= 3) {
            vistos ??= new Uint8Array(ROWS * COLS);
            for (let j = inicio; j < i; j++) {
              const r = y + j * dy, c = x + j * dx, k = r * COLS + c;
              if (!vistos[k]) encontrados.push([r, c]);
              vistos[k] = 1;
            }
          }
          inicio = i;
          cor = proxima;
        }
      }
      for (let r = 0; r < ROWS; r++) linha(r, 0, 0, 1, COLS);
      for (let c = 0; c < COLS; c++) linha(0, c, 1, 0, ROWS);
      return encontrados;
    }
    function assentar(g, limite, criarPedra, registrar) {
      let tempo = 0, entrou = 0, baixou = 0, lateral = 0, saiu = 0;
      let moveu;
      function mover(o, r, c, y, x) {
        if (r >= 0) g[r][c] = null;
        if (y < ROWS) g[y][x] = o;
        if (o.t === 'p') {
          baixou++;
          if (c !== x) lateral++;
          if (y === ROWS) saiu++;
        }
        if (registrar) registrar(o, r, c, y, x, tempo);
        moveu = true;
      }
      do {
        moveu = false;
        // Primeiro as pedras ocupam os vaos realmente abertos. As joias caem na mesma batida.
        for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
          const o = g[r][c];
          if (o?.t !== 'p') continue;
          const y = r + 1;
          if (y === ROWS) { mover(o, r, c, y, c); continue; }
          const lado = (r + c + tempo) % 2 === 0 ? 1 : -1;
          const livre = (x) => x >= 0 && x < COLS && !g[r][x] && !g[y][x];
          if (livre(c + lado)) mover(o, r, c, y, c + lado);
          else if (livre(c - lado)) mover(o, r, c, y, c - lado);
          else if (!g[y][c]) mover(o, r, c, y, c);
        }
        for (let r = ROWS - 2; r >= 0; r--) for (let c = 0; c < COLS; c++) {
          const o = g[r][c];
          if (o?.t === 'j' && !g[r + 1][c]) mover(o, r, c, r + 1, c);
        }
        if (entrou < limite && !g[0][0]) {
          mover(criarPedra(), -1, 0, 0, 0);
          entrou++;
        }
        tempo++;
      } while (moveu);
      return { tempo: tempo - 1, entrou, baixou, lateral, saiu };
    }
    const pedraDeTeste = { t: 'p' };
    function preverQueda(m, abreDuto) {
      const g = S.g.map((linha) => linha.slice());
      for (const [r, c] of m) g[r][c] = null;
      return assentar(g, abreDuto ? Math.min(M.porJogada, S.reserva) : 0, () => pedraDeTeste);
    }
    const abreColunaDoDuto = (m) => m.some(([, coluna]) => coluna === 0);
    const troca = (a, b) => { const g = S.g, x = g[a[0]][a[1]]; g[a[0]][a[1]] = g[b[0]][b[1]]; g[b[0]][b[1]] = x; };
    function opcoes() {
      if (opcoesAtuais) return opcoesAtuais;
      const l = [], g = S.g;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (let d = 0; d < 2; d++) {
        const y = r + d, x = c + 1 - d, a = g[r][c], b = g[y] && g[y][x];
        if (!a || !b || a.t !== 'j' || b.t !== 'j' || a.v === b.v) continue;
        troca([r, c], [y, x]);
        const m = grupos();
        if (m.length) {
          const abreDuto = S.reserva > 0 && abreColunaDoDuto(m);
          if (S.jogadas > 0 || abreDuto) {
            const { baixou, lateral, saiu } = preverQueda(m, abreDuto);
            const nota = saiu * 300 + baixou * 30 + lateral * (S.jogadas === 0 ? 400 : 35) + m.length * 4 + r;
            l.push({ a: [r, c], b: [y, x], nota, tira: baixou, abreDuto, lateral });
          }
        }
        troca([r, c], [y, x]);
      }
      return (opcoesAtuais = l.sort((p, q) => q.nota - p.nota));
    }
    function embaralha() {
      opcoesAtuais = null;
      const casas = []; cada((o, r, c) => { if (o && o.t === 'j') casas.push(o); });
      casas.forEach((o) => { o.v = (rnd() * M.tipos) | 0; });
      let m = grupos(), n = 0; while (m.length && n++ < 80) { m.forEach(([r, c]) => { S.g[r][c].v = (rnd() * M.tipos) | 0; }); m = grupos(); }
    }
    // procura uma sugestão que faça as pedras descerem (a fase nunca trava)
    function garantirJogada() {
      for (let t = 0; t < 150; t++) {
        const l = opcoes();
        if (l.length && (l[0].tira > 0 || l[0].abreDuto || t > 100)) return t > 0;
        embaralha();
      }
      return true;
    }
    function novo() {
      S.reserva = M.pedras; S.jogadas = 0; S.seco = 0; S.nivel = 0; S.fim = '';
      for (let t = 0; t < 300; t++) {
        opcoesAtuais = null;
        const g = S.g = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
        cada((_, r, c) => {
          let o; do o = joia(); while ((c > 1 && g[r][c - 1].v === o.v && g[r][c - 2].v === o.v) || (r > 1 && g[r - 1][c].v === o.v && g[r - 2][c].v === o.v));
          g[r][c] = o;
        });
        const l = opcoes();
        if (l[0]?.lateral >= 2 || (t >= 40 && l.length)) return;
      }
    }
    function gravidade(limite) {
      const trilhas = new Map();
      function registrar(o, r, c, y, x, tempo) {
        let trilha = trilhas.get(o);
        if (!trilha) {
          trilha = { o, de: { r, c }, etapas: [] };
          trilhas.set(o, trilha);
        }
        trilha.etapas.push({ r: y, c: x, tempo });
      }
      const g = S.g;
      const { tempo, entrou } = assentar(g, limite, pedra, registrar);
      S.reserva -= entrou;
      const quedas = [], saem = [];
      for (const trilha of trilhas.values()) {
        trilha.para = trilha.etapas.at(-1);
        (trilha.para.r === ROWS ? saem : quedas).push(trilha);
      }
      for (let c = 0; c < COLS; c++) {
        const livres = g.findIndex((linha) => linha[c]);
        const quantidade = livres < 0 ? ROWS : livres;
        for (let r = quantidade - 1; r >= 0; r--) {
          const o = joia();
          g[r][c] = o;
          quedas.push({ o, de: { r: r - quantidade, c }, para: { r, c }, espera: tempo });
        }
      }
      return { quedas, saem, entrou };
    }
    function jogar(a, b) {
      if (S.fim) return null;
      const A = S.g[a[0]] && S.g[a[0]][a[1]], B = S.g[b[0]] && S.g[b[0]][b[1]];
      if (!A || !B || A.t !== 'j' || B.t !== 'j' || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return null;
      troca(a, b);
      let m = grupos();
      if (!m.length || (S.jogadas === 0 && !abreColunaDoDuto(m))) { troca(a, b); return null; }
      opcoesAtuais = null;
      S.jogadas++;
      const passos = [];
      let tirou = 0, progresso = false, cabe = Math.min(M.porJogada, S.reserva);
      while (m.length && passos.length < 40) {
        const some = m.map(([r, c]) => ({ r, c, o: S.g[r][c] }));
        some.forEach((u) => { S.g[u.r][u.c] = null; });
        const { quedas, saem, entrou } = gravidade(cabe);
        tirou += saem.length;
        progresso ||= saem.length > 0 || quedas.some((q) => q.o.t === 'p');
        cabe -= entrou;
        passos.push({ some, saem, entrou, quedas, restam: total(), reserva: S.reserva });
        m = grupos();
      }
      let subiu = 0;
      if (S.reserva === 0) S.fim = 'venceu'; // 06/12 (Moa): vence quando a passagem (o poço escuro) fica livre; pedras que sobraram no tabuleiro não contam
      else {
        if (!progresso && S.jogadas > 1) S.seco++;
        if (S.jogadas >= BEAT && S.seco < M.beat) S.seco = M.beat;
        S.seco = Math.min(S.seco, M.trava);
        const nivel = S.seco >= M.queixo ? 2 : S.seco >= M.meio ? 1 : 0;
        if (S.seco >= M.fim) S.fim = 'perdeu';
        else if (nivel > S.nivel) { S.nivel = nivel; subiu = nivel; }
      }
      return { passos, tirou, subiu, embaralhou: S.fim ? false : garantirJogada() };
    }
    return Object.assign(S, { novo, jogar, opcoes, total, noTabuleiro, cada });
  }

  // ================= tela =================
  function montar(el, op) {
    op = op || {};
    const modo = op.modo === 'dificil' ? 'dificil' : 'tutorial';
    const base = op.base || 'assets/f1uma/', T = Object.assign({}, TEXTOS[modo], op.textos), vids_ = VIDEOS[modo], J = motor(modo);
    let vel = op.velocidade || 1, morto = false;
    const som = (n) => { if (op.aoSom) op.aoSom(n); };
    el.classList.add('f1u');
    el.innerHTML = '<div class="f1u-palco ' + modo + '"><div class="f1u-cena"><video muted playsinline preload="auto"></video><video muted playsinline preload="auto"></video><i class="f1u-flash"></i></div>' +
      '<canvas class="f1u-fundo"></canvas><canvas class="f1u-jogo"></canvas><div class="f1u-guia" hidden><i></i><img alt=""></div>' +
      '<div class="f1u-topo"><div class="f1u-chip"><i class="f1u-ico pedra"></i><span>' + T.pedras + '</span><b data-p></b></div><div class="f1u-chip agua"><span>' + T.agua + '</span><div class="f1u-nivel">' + '<i></i>'.repeat(J.M.segmentos) + '</div></div></div>' +
      '<p class="f1u-dica"></p><div class="f1u-fim" hidden><div><h2></h2><button type="button"></button></div></div></div>';
    const palco = el.firstChild, cvF = palco.querySelector('.f1u-fundo'), cv = palco.querySelector('.f1u-jogo'), g = cv.getContext('2d');
    const vids = palco.querySelectorAll('video'), cena = palco.querySelector('.f1u-cena'), flash = palco.querySelector('.f1u-flash');
    cena.style.cssText = 'left:' + CENA.x + 'px;top:' + CENA.y + 'px;width:' + CENA.w + 'px;height:' + CENA.h + 'px';
    const elPedras = palco.querySelector('[data-p]'), segs = palco.querySelectorAll('.f1u-nivel i'), elDica = palco.querySelector('.f1u-dica'), elFim = palco.querySelector('.f1u-fim');
    const guia = palco.querySelector('.f1u-guia'), guiaCaixa = guia.firstChild, guiaMao = guia.lastChild;
    let dpr = 1, escala = 1, sujo = true, caches = null;
    const medir = () => {
      escala = Math.min(el.clientWidth / W, el.clientHeight / H) || 1;
      palco.style.transform = 'translate(-50%,-50%) scale(' + escala + ')';
      const novo = Math.min(1, (root.devicePixelRatio || 1) * escala);
      if (novo === dpr && cv.width === Math.round(W * novo)) return;
      dpr = novo; cv.width = cvF.width = Math.round(W * dpr); cv.height = cvF.height = Math.round(H * dpr); caches = null; sujo = true;
    };

    // ---------- arte ----------
    const img = (n) => { const i = new Image(); i.src = base + n + '.webp'; return i; };
    const arte = { joias: img('joias'), pedrinhas: img('pedrinhas'), poco: img('poco'), parede: img('parede') };
    const pronta = Promise.all(Object.values(arte).map((i) => new Promise((ok) => { i.onload = i.onerror = ok; setTimeout(ok, 4000); })));
    const tela = (w, h, des) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); const z = c.getContext('2d'); z.scale(dpr, dpr); if (des) des(z, c); return c; };
    function caixa(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

    // A borda da pilha segue os seixos, inclusive nos cantos expostos.
    const TAM_PEDRAS = C + 12;
    function pintarPedrinhas(z, largura, altura, semente, mascara, camada) {
      let estado = semente;
      const sorte = () => (estado = (estado * 48271) % 2147483647) / 2147483647;
      const pilha = mascara !== null;
      const margem = pilha ? (largura - C) / 2 : 0;
      for (let linha = 0; linha < Math.ceil(altura / 8) + 1; linha++) {
        let coluna = 0;
        for (let x = -3 + (linha % 2) * 4; x < largura + 2; x += 8, coluna++) {
          const tamanho = 7 + sorte() * 6;
          const px = x + sorte() * 6;
          const py = linha * 8 + sorte() * 5;
          const v = Math.floor(sorte() * 6);
          const giro = sorte() * 1.8 - .9;
          if (camada !== undefined && (linha + coluna * 2) % 3 !== camada) continue;
          if (pilha) {
            const meia = largura / 2;
            const u = (px - meia) / (C / 2 - 3), d = (py - meia) / (C / 2 - 3);
            if (!(mascara & (px < meia ? 8 : 2)) && u * u + (mascara & (py < meia ? 1 : 4) ? 0 : d * d * .72) > 1.05) continue;
            if (!(mascara & (py < meia ? 1 : 4)) && Math.abs(d) > 1.06) continue;
            if (px < margem - 3 || px > largura - margem + 3 || py < margem - 3 || py > altura - margem + 3) continue;
          }
          z.save();
          z.translate(px, py);
          z.rotate(giro);
          if (arte.pedrinhas.naturalWidth === 576) {
            z.drawImage(arte.pedrinhas, v * 96, 0, 96, 96, -tamanho / 2, -tamanho * .43, tamanho, tamanho * .86);
          } else {
            z.fillStyle = ['#687375', '#7c8784', '#939d96'][v % 3];
            z.beginPath();
            z.ellipse(0, 0, tamanho / 2, tamanho * .38, 0, 0, Math.PI * 2);
            z.fill();
          }
          z.restore();
        }
      }
    }
    function montarCaches() {
      caches = { pedras: [], fluxo: [], joias: [] };
      for (let mask = 0; mask < 16; mask++) {
        caches.pedras.push(tela(TAM_PEDRAS, TAM_PEDRAS, (z) => pintarPedrinhas(z, TAM_PEDRAS, TAM_PEDRAS, 971, mask)));
      }
      for (let camada = 0; camada < 3; camada++) {
        caches.fluxo.push(tela(TAM_PEDRAS, TAM_PEDRAS, (z) => pintarPedrinhas(z, TAM_PEDRAS, TAM_PEDRAS, 971, 0, camada)));
      }
      for (let v = 0; v < 6; v++) {
        caches.joias.push(tela(48, 48, (z) => {
          if (op.joiasEmPedra) {
            z.drawImage(arte.joias, v * 128, 0, 128, 128, 0, 0, 48, 48);
            return;
          }
          const cor = COR_JOIA[v];
          caixa(z, 3, 3, 42, 42, 8);
          z.fillStyle = '#303632'; z.fill();
          z.strokeStyle = '#18211e'; z.lineWidth = 3; z.stroke();
          caixa(z, 6, 6, 36, 36, 5);
          z.fillStyle = cor; z.globalAlpha = .22; z.fill(); z.globalAlpha = 1;
          z.strokeStyle = cor; z.lineWidth = 1.2; z.stroke();
          z.drawImage(arte.joias, v * 128, 0, 128, 128, 8, 7, 32, 32);
        }));
      }
      // fundo parado do tabuleiro
      const x = cvF.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      x.fillStyle = '#0d100c'; x.fillRect(0, 318, W, H - 318);
      const grd = x.createLinearGradient(0, Y0, 0, Y0 + ROWS * C); grd.addColorStop(0, '#2a2f24'); grd.addColorStop(1, '#171b14');
      x.fillStyle = grd; x.fillRect(X0, Y0, COLS * C, ROWS * C);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const px = X0 + c * C, py = Y0 + r * C;
        x.fillStyle = (r + c) % 2 ? 'rgba(255,238,190,.035)' : 'rgba(0,0,0,.13)'; caixa(x, px + 2, py + 2, C - 4, C - 4, 11); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.5; x.stroke();
      }
      // moldura com a mesma pedra do poço do vídeo, que continua para dentro do tabuleiro
      const p = arte.parede, e = 13;
      if (p.width) {
        const deitada = (y, x0, larg) => { x.save(); x.translate(x0, y + e); x.rotate(-Math.PI / 2); for (let a = 0; a < larg; a += 252) x.drawImage(p, 0, 0, p.width, Math.min(720, (larg - a) / .35), 0, a, e, Math.min(252, larg - a)); x.restore(); };
        x.drawImage(p, 0, 0, 36, 720 * (Y0 - 318 + ROWS * C + e) / 252, X0 - e, 318, e, Y0 - 318 + ROWS * C + e);
        x.save(); x.translate(X0 + COLS * C + e, 318); x.scale(-1, 1); x.drawImage(p, 0, 0, 36, 720 * (Y0 - 318 + ROWS * C + e) / 252, 0, 0, e, Y0 - 318 + ROWS * C + e); x.restore();
        deitada(318, X0 + C, COLS * C - C + e);
        deitada(Y0 + ROWS * C, X0 - e, COLS * C + 2 * e);
      }
      // ralos sob cada coluna: é por onde a pedra sai
      for (let c = 0; c < COLS; c++) { x.fillStyle = '#050604'; caixa(x, X0 + c * C + 11, Y0 + ROWS * C + 2, C - 22, 8, 4); x.fill(); }
      const alt = Y0 - POCO.topo;
      caches.poco = tela(POCO.w, alt, (z) => {
        if (arte.poco.width) z.drawImage(arte.poco, 0, 0, POCO.w, alt);
        const s = z.createLinearGradient(0, 0, POCO.w, 0); s.addColorStop(0, 'rgba(0,0,0,.65)'); s.addColorStop(.3, 'rgba(0,0,0,.1)'); s.addColorStop(.75, 'rgba(0,0,0,.05)'); s.addColorStop(1, 'rgba(0,0,0,.55)');
        z.fillStyle = s; z.fillRect(0, 0, POCO.w, alt);
      });
      caches.coluna = tela(POCO.w, alt, (z) => {
        pintarPedrinhas(z, POCO.w, alt, 933, null);
        const sombra = z.createLinearGradient(0, 0, POCO.w, 0);
        sombra.addColorStop(0, 'rgba(5,10,12,.68)');
        sombra.addColorStop(.22, 'rgba(5,10,12,0)');
        sombra.addColorStop(.76, 'rgba(5,10,12,0)');
        sombra.addColorStop(1, 'rgba(5,10,12,.58)');
        z.fillStyle = sombra;
        z.fillRect(0, 0, POCO.w, alt);
      });
      caches.mao = tela(64, 76, (z) => desenhaMao(z, 26, 12));
      guiaMao.src = caches.mao.toDataURL();
    }
    function desenhaMao(g, x, y) {
      g.save(); g.translate(x, y); g.rotate(-.5);
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 7; g.shadowOffsetY = 4;
      g.fillStyle = '#fff3dc'; g.strokeStyle = '#7a4a1c'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-5, 2); g.quadraticCurveTo(-6, -5, 0, -5); g.quadraticCurveTo(5, -5, 5, 2); g.lineTo(5, 17); g.quadraticCurveTo(9, 13, 12, 17); g.quadraticCurveTo(17, 15, 19, 20); g.quadraticCurveTo(25, 19, 25, 27); g.lineTo(23, 40); g.quadraticCurveTo(20, 49, 10, 49); g.lineTo(3, 49); g.quadraticCurveTo(-5, 47, -15, 31); g.quadraticCurveTo(-18, 25, -12, 24); g.quadraticCurveTo(-8, 24, -5, 29); g.closePath();
      g.fill(); g.shadowColor = 'transparent'; g.stroke(); g.restore();
    }

    // ---------- vídeo do filhote ----------
    const urls = {};
    const cancelamento = new AbortController(), enderecos = new Set();
    function baixar(k) {
      const caminho = base + vids_[k][0] + '.mp4';
      return urls[k] || (urls[k] = fetch(caminho, { signal: cancelamento.signal })
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
        .then((blob) => {
          if (morto) return caminho;
          const url = URL.createObjectURL(blob);
          enderecos.add(url);
          return url;
        })
        .catch(() => caminho));
    }
    let vAtual = 0, cenaAtual = '', vez = 0;
    async function mostrar(k, aoFim) {
      if (cenaAtual === k) return; cenaAtual = k;
      const minha = ++vez, url = await baixar(k); if (minha !== vez || morto) return;
      const novo = vids[1 - vAtual], velho = vids[vAtual], [, loop, taxa] = vids_[k];
      novo.onended = null; novo.src = url; novo.loop = loop; novo.muted = true;
      await new Promise((ok) => { novo.onloadeddata = ok; setTimeout(ok, 2500); }); if (minha !== vez || morto) return;
      if (novo.readyState < 2) { if (!loop && aoFim) setTimeout(() => { if (minha === vez) aoFim(); }, 1200 / vel); return; } // vídeo não abriu: mantém o anterior na tela
      novo.defaultPlaybackRate = novo.playbackRate = taxa * vel;
      novo.play().catch(() => {});
      novo.style.zIndex = 2; velho.style.zIndex = 1; novo.style.opacity = 1; vAtual = 1 - vAtual;
      setTimeout(() => { if (minha === vez) { velho.style.opacity = 0; velho.pause(); } }, 320 / vel);
      if (!loop) {
        let foi = false; const fim = () => { if (foi || minha !== vez) return; foi = true; if (aoFim) aoFim(); };
        novo.onended = fim; setTimeout(fim, ((novo.duration || 8) * 1000) / (taxa * vel) + 900);
      }
    }

    // ---------- estado da tela ----------
    // "vista" é o que está desenhado agora; o motor já sabe o resultado, a vista anda passo a passo
    let vista, anims, drenando, faiscas, sel, ocupado = true, fim = '', ocioso = 0, pocoY = 0, pedrasNaTela = 0, reservaNaTela = 0, rodada = 0, jaCaiu = false;
    const cx = (c) => X0 + c * C + C / 2, cy = (r) => Y0 + r * C + C / 2;
    const altPoco = () => (Y0 - POCO.topo - 10) * reservaNaTela / J.M.pedras;
    let relogio = 0;
    const timers = [];
    const espera = (ms) => new Promise((ok) => timers.push({ t: relogio + ms, ok }));
    const anda = (o, a) => anims.set(o.id, Object.assign({ ini: relogio }, a));
    const queda = (dist) => 105 * Math.sqrt(Math.max(.3, dist / C)) + 70;

    function estouro(r, c, v) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + Math.random(), s = 40 + Math.random() * 70; faiscas.push({ ini: relogio, x: cx(c), y: cy(r), vx: Math.cos(a) * s, vy: Math.sin(a) * s, cor: COR_JOIA[v], d: 330 + Math.random() * 160, t: 2 + Math.random() * 3 }); } }

    async function animar(res, minha) {
      let combo = 0;
      for (const p of res.passos) {
        combo++;
        p.some.forEach((u) => anda(u.o, { tipo: 'some', at: 0, d: 190 }));
        som(combo > 1 ? 'combo' : 'joia'); await espera(150); if (minha !== rodada) return;
        p.some.forEach((u) => { estouro(u.r, u.c, u.o.v); vista[u.r][u.c] = null; anims.delete(u.o.id); });
        if (p.entrou) {
          if (!jaCaiu) { jaCaiu = true; elDica.textContent = T.dicaPedras; }
          som('pedras');
        }
        reservaNaTela = p.reserva;
        for (const q of [...p.quedas, ...p.saem]) {
          if (q.de.r >= 0 && vista[q.de.r][q.de.c] === q.o) vista[q.de.r][q.de.c] = null;
        }
        let maior = 0;
        const batida = 62;
        for (const q of p.saem) {
          const d = (q.para.tempo + 1) * batida + 32;
          drenando.push({ o: q.o, ini: relogio, d, batida, trilha: q });
          maior = Math.max(maior, d);
        }
        for (const q of p.quedas) {
          const { r, c } = q.para;
          vista[r][c] = q.o;
          if (q.etapas) {
            const d = (q.para.tempo + 1) * batida + (q.o.t === 'p' ? 32 : 0);
            anda(q.o, { tipo: 'trilha', at: 0, d, batida, trilha: q });
            maior = Math.max(maior, d);
          } else {
            const y0 = cy(q.de.r), y1 = cy(r), d = queda(y1 - y0), at = q.espera * batida;
            anda(q.o, { tipo: 'cai', y0, y1, at, d });
            maior = Math.max(maior, d + at);
          }
        }
        if (maior) { await espera(maior + 170); if (minha !== rodada) return; som('assenta'); }
        if (p.saem.length) {
          som('escorre');
          if (op.aoDrenar) op.aoDrenar(p.saem.length, p.restam);
        }
        pedrasNaTela = p.restam - p.reserva; pintarHud();
      }
    }

    function pintarHud() {
      elPedras.textContent = reservaNaTela; // só as pedras que ainda bloqueiam a passagem (as do poço)
      if (!reservaNaTela) sujo = true; // a coluna acende ao liberar
      segs.forEach((s, i) => s.classList.toggle('on', i < J.seco));
      palco.classList.toggle('alerta', modo === 'dificil' && J.seco >= J.M.queixo);
    }
    function subirAgua(nivel) {
      som('agua'); elDica.textContent = T.dicaAgua;
      mostrar('sobe' + nivel, () => { if (!fim && J.nivel === nivel) mostrar('nivel' + nivel); });
    }
    function terminar(venceu) {
      fim = venceu ? 'venceu' : 'perdeu'; sel = null; sujo = true; elDica.textContent = ''; palco.classList.remove('alerta');
      let aberto = false; const minha = rodada;
      const cartao = () => {
        if (aberto || morto || !fim || minha !== rodada) return; aberto = true;
        const h2 = elFim.querySelector('h2');
        if (venceu && op.cartao === false) { if (op.aoVitoria) op.aoVitoria('fim', cena.getBoundingClientRect()); return; }
        elFim.hidden = false; elFim.className = 'f1u-fim ' + fim;
        h2.textContent = venceu ? T.venceu : T.perdeu;
        const b = elFim.querySelector('button'); b.textContent = venceu ? T.continuar : T.denovo;
        b.onclick = () => { if (venceu) { if (op.aoVitoria) op.aoVitoria('continuar'); else reiniciar(); } else reiniciar(); };
        if (venceu) { if (op.aoVitoria) op.aoVitoria('fim', h2.getBoundingClientRect()); } else if (op.aoDerrota) op.aoDerrota();
      };
      som(venceu ? 'vitoria' : 'derrota');
      if (venceu && modo === 'tutorial') { flash.classList.remove('vai'); void flash.offsetWidth; flash.classList.add('vai'); }
      mostrar(venceu ? 'resgate' : 'derrota', () => setTimeout(cartao, 250));
    }

    function esconderGuia() { if (!guia.hidden) guia.hidden = true; }
    function mostrarGuia() {
      const m = J.opcoes()[0]; if (!m) return;
      const ax = cx(m.a[1]), ay = cy(m.a[0]), bx = cx(m.b[1]), by = cy(m.b[0]);
      guiaCaixa.style.cssText = 'left:' + (Math.min(ax, bx) - 25) + 'px;top:' + (Math.min(ay, by) - 25) + 'px;width:' + (Math.abs(ax - bx) + 50) + 'px;height:' + (Math.abs(ay - by) + 50) + 'px';
      guiaMao.style.cssText = 'left:' + (ax - 16) + 'px;top:' + (ay) + 'px;--dx:' + (bx - ax) + 'px;--dy:' + (by - ay) + 'px';
      guia.hidden = false;
    }

    async function jogar(a, b) {
      if (ocupado || fim) return false;
      const A = J.g[a[0]] && J.g[a[0]][a[1]], B = J.g[b[0]] && J.g[b[0]][b[1]];
      if (!A || !B || A.t !== 'j' || B.t !== 'j' || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return false;
      ocupado = true; sel = null; sujo = true; esconderGuia();
      const minha = rodada;
      const trocar = (p, q) => { const x = vista[p[0]][p[1]], y = vista[q[0]][q[1]]; vista[p[0]][p[1]] = y; vista[q[0]][q[1]] = x; anda(x, { tipo: 'troca', x0: cx(p[1]), y0: cy(p[0]), x1: cx(q[1]), y1: cy(q[0]), at: 0, d: 160 }); anda(y, { tipo: 'troca', x0: cx(q[1]), y0: cy(q[0]), x1: cx(p[1]), y1: cy(p[0]), at: 0, d: 160 }); };
      const res = J.jogar(a, b);
      trocar(a, b); await espera(175); if (minha !== rodada) return false;
      if (!res) { trocar(b, a); som('nao'); await espera(175); if (minha !== rodada) return false; ocupado = false; ocioso = relogio; if (!J.jogadas) mostrarGuia(); return false; }
      await animar(res, minha); if (minha !== rodada) return false;
      if (res.embaralhou) copiarVista();
      pedrasNaTela = J.noTabuleiro(); reservaNaTela = J.reserva; pintarHud(); sujo = true;
      if (op.aoJogada) op.aoJogada(res.tirou);
      if (J.fim) { terminar(J.fim === 'venceu'); ocupado = false; return true; }
      if (res.subiu) subirAgua(res.subiu);
      ocupado = false; ocioso = relogio; return true;
    }
    function copiarVista() { vista = J.g.map((l) => l.slice()); }

    function reiniciar() {
      rodada++; J.novo(); anims = new Map(); drenando = []; faiscas = []; timers.splice(0).forEach((t) => t.ok()); sel = null; fim = ''; jaCaiu = false;
      copiarVista(); pedrasNaTela = 0; reservaNaTela = J.reserva; pocoY = altPoco(); sujo = true; elFim.hidden = true; elDica.textContent = T.dica; esconderGuia(); pintarHud();
      cenaAtual = ''; mostrar('baixo');
      J.cada((o, r, c) => anda(o, { tipo: 'cai', x0: cx(c), y0: cy(r - ROWS), x1: cx(c), y1: cy(r), at: (ROWS - r) * 38 + c * 12, d: queda(ROWS * C) }));
      const minha = rodada; ocupado = true; espera(1000).then(() => { if (minha !== rodada) return; ocupado = false; ocioso = relogio; });
    }

    // ---------- desenho ----------
    const trava = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
    function posicaoNaTrilha(trilha, t, batida) {
      let anterior = trilha.de;
      for (const passo of trilha.etapas) {
        const k = (t - passo.tempo * batida) / batida;
        if (k >= 1) { anterior = passo; continue; }
        if (k <= 0) break;
        const horizontal = k * k * (3 - 2 * k);
        return [
          cx(anterior.c + (passo.c - anterior.c) * horizontal),
          cy(anterior.r + (passo.r - anterior.r) * k),
        ];
      }
      return [cx(anterior.c), cy(anterior.r)];
    }
    function mascaraPedras(r, c) {
      const aoLado = (y, x) => {
        const o = vista[y]?.[x];
        return o?.t === 'p' && !anims.has(o.id);
      };
      return (aoLado(r - 1, c) ? 1 : 0) | (aoLado(r, c + 1) ? 2 : 0) |
        (aoLado(r + 1, c) ? 4 : 0) | (aoLado(r, c - 1) ? 8 : 0);
    }
    function desenhaFluxo(a, t, limite) {
      for (let i = 0; i < caches.fluxo.length; i++) {
        const [x, y] = posicaoNaTrilha(a.trilha, t - i * 16, a.batida);
        const topo = y - TAM_PEDRAS / 2;
        const altura = Math.min(TAM_PEDRAS, limite - topo);
        const camada = caches.fluxo[i];
        if (altura > 0) g.drawImage(camada, 0, 0, camada.width, altura / TAM_PEDRAS * camada.height,
          x - TAM_PEDRAS / 2, topo, TAM_PEDRAS, altura);
      }
    }
    function desenhaPeca(o, r, c) {
      let x = cx(c), y = cy(r), esc = 1, alfa = 1, sy = 1;
      const a = anims.get(o.id);
      if (a) {
        const t = relogio - a.ini - a.at;
        if (a.tipo === 'some') { const k = trava(t / a.d); esc = k < .35 ? 1 + k * .6 : 1.21 * (1 - (k - .35) / .65); alfa = 1 - k * k; }
        else if (a.tipo === 'troca') { const k = trava(t / a.d), e = k * k * (3 - 2 * k); x = a.x0 + (a.x1 - a.x0) * e; y = a.y0 + (a.y1 - a.y0) * e; esc = 1 + Math.sin(k * Math.PI) * .12; if (k >= 1) anims.delete(o.id); }
        else if (a.tipo === 'trilha') {
          if (t >= a.d) anims.delete(o.id);
          else if (o.t === 'p') { desenhaFluxo(a, t, Y0 + ROWS * C + 8); return; }
          else [x, y] = posicaoNaTrilha(a.trilha, t, a.batida);
        }
        else {
          const k = trava(t / a.d); y = a.y0 + (a.y1 - a.y0) * k * k;
          if (k >= 1) { const b = (t - a.d) / 150; if (b >= 1) anims.delete(o.id); else sy = 1 - Math.sin(b * Math.PI) * .13; }
          
        }
      }
      if (o.t === 'j') {
        if (sel && sel[0] === r && sel[1] === c) { esc = 1.1; g.strokeStyle = '#fff2a8'; g.lineWidth = 3; caixa(g, x - 24, y - 24, 48, 48, 12); g.stroke(); }
        const d = 48 * esc;
        if (alfa < 1) g.globalAlpha = alfa;
        g.drawImage(caches.joias[o.v], x - d / 2, y - d / 2 + 24 * (1 - sy), d, d * sy);
        if (alfa < 1) g.globalAlpha = 1;
      } else g.drawImage(caches.pedras[mascaraPedras(r, c)], x - TAM_PEDRAS / 2, y - TAM_PEDRAS / 2, TAM_PEDRAS, TAM_PEDRAS);
    }
    function desenhaPoco(dt) {
      const alvo = altPoco(), alt = Y0 - POCO.topo; pocoY += (alvo - pocoY) * Math.min(1, dt / 150); if (Math.abs(alvo - pocoY) < .4) pocoY = alvo;
      g.drawImage(caches.poco, POCO.x, POCO.topo, POCO.w, alt);
      if (jaCaiu && !reservaNaTela && pocoY <= 1) { // passagem livre: a coluna e a porta acendem
        const l = g.createLinearGradient(POCO.x, 0, POCO.x + POCO.w, 0); l.addColorStop(0, 'rgba(255,214,110,.05)'); l.addColorStop(.5, 'rgba(255,226,140,.5)'); l.addColorStop(1, 'rgba(255,214,110,.12)');
        g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.fillRect(POCO.x, POCO.topo, POCO.w, alt); g.restore();
      }
      if (pocoY <= 1) return;
      const topo = Y0 - pocoY;
      g.save();
      g.beginPath();
      g.moveTo(POCO.x, Y0);
      g.lineTo(POCO.x, topo + 4);
      g.lineTo(POCO.x + 10, topo + 1);
      g.lineTo(POCO.x + 23, topo + 3);
      g.lineTo(POCO.x + 35, topo);
      g.lineTo(POCO.x + POCO.w, topo + 5);
      g.lineTo(POCO.x + POCO.w, Y0);
      g.closePath();
      g.clip();
      const deslize = pocoY === alvo ? 0 : (relogio / 18) % 8;
      g.drawImage(caches.coluna, POCO.x, POCO.topo + deslize, POCO.w, alt);
      g.restore();
    }
    let antes = 0;
    function quadro(agora) {
      if (morto) return;
      root.requestAnimationFrame(quadro);
      const dt = antes ? Math.min(50, agora - antes) * vel : 16; antes = agora; relogio += dt;
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i] && timers[i].t <= relogio) { const t = timers.splice(i, 1)[0]; t.ok(); }
      if (!vista) return;
      if (!caches) { montarCaches(); sujo = true; }
      anims.forEach((a, k) => { if (a.tipo !== 'some' && relogio - a.ini - a.at > a.d + 200) { anims.delete(k); sujo = true; } });
      // a mão de ajuda é uma camada em CSS: parado, o canvas não redesenha nada
      if (guia.hidden && !ocupado && !fim && !sel && relogio - ocioso >= (J.jogadas < 3 ? 900 : modo === 'tutorial' ? 2100 : 4500)) mostrarGuia();
      const vivo = anims.size || drenando.length || faiscas.length || pocoY !== altPoco();
      if (!vivo && !sujo) return;
      sujo = !!vivo;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      desenhaPoco(dt);
      g.save(); g.beginPath(); g.rect(X0, Y0, COLS * C, ROWS * C); g.clip();
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const o = vista[r][c]; if (o) desenhaPeca(o, r, c); }
      g.restore();
      for (let i = drenando.length - 1; i >= 0; i--) {
        const a = drenando[i], t = relogio - a.ini;
        if (t >= a.d) { drenando.splice(i, 1); continue; }
        desenhaFluxo(a, t, Y0 + ROWS * C + 8);
      }
      for (let i = faiscas.length - 1; i >= 0; i--) { const f = faiscas[i], k = (relogio - f.ini) / f.d; if (k < 0) continue; if (k >= 1) { faiscas.splice(i, 1); continue; } const s = f.d / 1000 * k, q = f.t * (2 - k * 1.2); g.globalAlpha = 1 - k; g.fillStyle = f.cor; g.fillRect(f.x + f.vx * s - q / 2, f.y + f.vy * s + 130 * s * s - q / 2, q, q); }
      g.globalAlpha = 1;
    }

    // ---------- toque ----------
    let toque = null;
    const casa = (e) => { sujo = true; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; return { x, y, c: Math.floor((x - X0) / C), r: Math.floor((y - Y0) / C) }; };
    cv.addEventListener('pointerdown', (e) => {
      const p = casa(e); ocioso = relogio; esconderGuia();
      if (ocupado || fim || p.c < 0 || p.c >= COLS || p.r < 0 || p.r >= ROWS || !vista[p.r][p.c] || vista[p.r][p.c].t !== 'j') return;
      if (sel && Math.abs(sel[0] - p.r) + Math.abs(sel[1] - p.c) === 1) { jogar(sel, [p.r, p.c]); return; }
      sel = [p.r, p.c]; toque = p; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cv.addEventListener('pointermove', (e) => {
      if (!toque || !sel) return; const p = casa(e), dx = p.x - toque.x, dy = p.y - toque.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      const a = [toque.r, toque.c], b = Math.abs(dx) > Math.abs(dy) ? [a[0], a[1] + Math.sign(dx)] : [a[0] + Math.sign(dy), a[1]];
      toque = null; if (b[0] >= 0 && b[0] < ROWS && b[1] >= 0 && b[1] < COLS) jogar(a, b);
    });
    cv.addEventListener('pointerup', () => { toque = null; });
    cv.addEventListener('pointercancel', () => { toque = null; });

    const ro = root.ResizeObserver ? new ResizeObserver(medir) : null; if (ro) ro.observe(el); else root.addEventListener('resize', medir);
    medir();
    Object.keys(vids_).forEach(baixar);
    const comecou = pronta.then(() => { if (morto) return; reiniciar(); root.requestAnimationFrame(quadro); });

    return {
      pronto: comecou, reiniciar, jogar,
      opcoes: () => J.opcoes(),
      estado: () => ({ modo, pedras: J.g ? J.total() : 0, poco: J.reserva, pedrasNoTabuleiro: J.g ? J.noTabuleiro() : 0, seco: J.seco, agua: J.nivel, fim, ocupado, jogadas: J.jogadas, cena: cenaAtual }),
      velocidade(v) { vel = v; const x = vids[vAtual], d = vids_[cenaAtual]; if (d) x.playbackRate = d[2] * v; },
      destruir() {
        morto = true;
        vez++;
        rodada++;
        cancelamento.abort();
        if (ro) ro.disconnect(); else root.removeEventListener('resize', medir);
        vids.forEach((v) => {
          v.pause();
          v.onended = v.onloadeddata = null;
          v.removeAttribute('src');
          v.load();
        });
        enderecos.forEach((url) => URL.revokeObjectURL(url));
        enderecos.clear();
        timers.splice(0).forEach((t) => t.ok());
        el.classList.remove('f1u');
        el.innerHTML = '';
      },
    };
  }
  root.F1Uma = { montar, motor, MODOS };
})(typeof window !== 'undefined' ? window : this);

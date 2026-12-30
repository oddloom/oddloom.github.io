/* Arena de Piões: movimento. SÓ VISUAL: não decide posição, dano nem resultado.
   Depende de voxel.js, efeitos.js (cena.js antes dele) e das peças (window.PECAS_VOXEL).
   Quadros prontos: os voxels são desenhados uma vez em MOV.preparar(); depois cada quadro é só drawImage e traços leves. */
(() => {
  const { sin, cos, min, max, abs, round, floor, hypot, PI } = Math;
  const lim = (v, a = 0, b = 1) => max(a, min(b, v));
  const QUADROS = 16; // voltas do corpo pré-desenhadas
  const SIMETRIA = { 'anel-rochedo': 4, 'anel-catavento': 4, 'corpo-almofada': 4, 'corpo-ima': 2 }; // peças que se repetem na volta não são redesenhadas

  // tempos em ms
  const T = {
    giroRps: 3.2,                 // voltas visuais por segundo no Giro cheio
    bamboAbaixo: .45,             // Giro (0..1) em que começa a bambear
    investir: { puxa: 90, lanca: 130, volta: 320 },
    leve: { pausa: 45, turbo: 220, tremor: 130, amp: 1.5, recuo: 260 },
    forte: { pausa: 110, turbo: 340, tremor: 260, amp: 5, recuo: 460 },
    defesa: { agacha: 80, abre: 170, segura: 420, some: 220 },
    trinca: 340,
    queda: { bambeia: 520, voa: 900 },
    saida: { tomba: 160, cai: 620 },
    vitoria: { pulo: 520, pulos: 2 }
  };
  // curvas (u de 0 a 1)
  const C = {
    sai: u => 1 - (1 - u) ** 3,                                   // = --c-sai
    entra: u => u * u,                                            // = --c-entra
    mola: u => { const c = 1.7; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; }, // = --c-mola
    amortecida: (u, voltas = 2) => sin(u * PI * 2 * voltas) * (1 - u) ** 2
  };

  const nova = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const respiro = () => new Promise(r => setTimeout(r, 0));

  /* ----- folhas de quadros ----- */
  async function preparar(parts, { k, lado = 'voce', calmo = false } = {}) {
    const s = .75 * 1.15 * k, linha = max(1.2, s * .7), esp = max(2, k * 1.3), cs = cos(VOX.CAM * PI / 180);
    const P = parts.map(id => window.PECAS_VOXEL[id]);
    const alturas = []; let z = 0, zAnel = 0;
    for (const p of P) { alturas.push(z); if (p.tipo === 'anel') zAnel = z + 3; z += p.camadas.length - (p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); }
    const sprite = (i, giro, contorno) => VOX.sprite([parts[i]], { s, giro, linha, contorno: contorno ? '#24132e' : false });
    // a ponta é redonda: um desenho vale para todas as voltas. Corpo e anel têm um por quadro
    const ponta = sprite(0, VOX.GIRO, false), topo = sprite(3, 0, false);
    const feitas = {};
    const giraPeca = (i, f) => { const passo = QUADROS / (SIMETRIA[parts[i]] || 1), n = f % passo; return feitas[i + ':' + n] || (feitas[i + ':' + n] = sprite(i, VOX.GIRO + n / QUADROS * 2 * PI, false)); };
    const vira = f => [ponta, giraPeca(1, f), giraPeca(2, f), topo];
    const primeiro = vira(0), y = i => -alturas[i] * s * cs;
    // caixa comum a todos os quadros (folga de um giro inteiro nos lados), para o contorno não dançar
    const x0 = min(...primeiro.map(sp => -sp.cx)) - 6 * s, x1 = max(...primeiro.map(sp => sp.canvas.width - sp.cx)) + 6 * s;
    const y0 = min(...primeiro.map((sp, i) => y(i) - sp.cy)) - 5 * s, y1 = max(...primeiro.map((sp, i) => y(i) - sp.cy + sp.canvas.height)) + 4 * s;
    const pad = Math.ceil(linha + esp * 2 + 2), W = Math.ceil(x1 - x0) + pad * 2, H = Math.ceil(y1 - y0) + pad * 2;
    const cx = Math.ceil(pad - x0), cy = Math.ceil(pad - y0), anel = zAnel * s * cs;
    const folha = nova(W * QUADROS, H), g = folha.getContext('2d'); // folha de quadros: uma linha, 16 voltas
    const rachas = [null]; // 3 camadas de rachadura, paradas por cima do quadro (não giram: leitura estável)
    const monta = (f, lista) => {
      const q = nova(W, H), a = q.getContext('2d', { willReadFrequently: true });
      lista.forEach((sp, i) => a.drawImage(sp.canvas, cx - sp.cx, cy + y(i) - sp.cy));
      const pronto = VOX.contorna(VOX.contorna(q, linha, '#24132e'), esp, EFEITOS.COR[lado], lado === 'rival');
      g.drawImage(pronto, f * W, 0);
      if (!f) for (let r = 1; r < 4; r++) rachas[r] = trinca(cx, cy - anel, s, r, pronto);
    };
    monta(0, primeiro);
    // peças soltas para o desmonte
    const soltas = parts.map((id, i) => ({ ...sprite(i, i === 3 ? 0 : VOX.GIRO, true), y: y(i) - (i === 3 ? 3 * s : 0) }));
    const ator = new Ator({ folha, rachas, W, H, cx, cy, anel, s, k, soltas, feitos: 1 }, lado, calmo);
    // o primeiro quadro já pode ir para a tela; o resto da volta entra aos poucos
    ator.pronto = (async () => { for (let f = 1; f < QUADROS; f++) { await respiro(); monta(f, vira(f)); ator.feitos = f + 1; } return ator; })();
    return ator;
  }
  // rachaduras só dentro do desenho do pião
  function trinca(cx, cy, s, n, mascara) {
    const cam = nova(mascara.width, mascara.height), c = cam.getContext('2d');
    const linhas = [[[-14, -3], [-9, 0], [-12, 3], [-7, 9]], [[14, -4], [9, -1], [12, 3], [8, 8]], [[-2, 3], [2, 5], [-1, 8], [2, 13]]];
    c.lineJoin = c.lineCap = 'round';
    for (let i = 0; i < n; i++) for (const [cor, lw] of [['#1d0d22', s * 3.2], ['#fff3d6', s * 1.4]]) {
      c.strokeStyle = cor; c.lineWidth = lw; c.beginPath(); linhas[i].forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](cx + x * s, cy + (y + 4) * s * .8)); c.stroke(); }
    c.globalCompositeOperation = 'destination-in'; c.drawImage(mascara, 0, 0);
    return cam;
  }

  /* ----- ator: um pião em cena ----- */
  class Ator {
    constructor(f, lado, calmo) { Object.assign(this, f); this.lado = lado; this.calmo = calmo; this.reiniciar(); }
    reiniciar() { this.t = 0; this.giro = 1; this.fase = 0; this.ang = 0; this.racha = 0; this.pausa = 0; this.ev = {}; this.fim = null; this.def = null; }
    /* eventos: o motor decide quando e onde; aqui só se desenha */
    investir(dx = 1, dy = 0) { const n = hypot(dx, dy) || 1; this.ev.investir = { t: 0, x: dx / n, y: dy / n }; }
    bater(forte = false, dx = 1, dy = 0, turbo = true) { const n = hypot(dx, dy) || 1, c = forte ? T.forte : T.leve; this.ev.batida = { t: 0, c, forte, turbo, x: dx / n, y: dy / n }; this.pausa = this.calmo ? 0 : c.pausa; }
    defender(perfeita = false) { this.def = { t: 0, perfeita }; }
    rachar(n) { this.racha = lim(n, 0, 3); if (n) this.ev.trinca = { t: 0 }; }
    cair() { this.fim = { tipo: 'queda', t: 0 }; this.def = null; }
    sair(dx = 1, dy = 0) { const n = hypot(dx, dy) || 1; this.fim = { tipo: 'saida', t: 0, x: dx / n, y: dy / n }; this.def = null; }
    vencer() { this.fim = { tipo: 'vitoria', t: 0 }; this.def = null; }
    emPausa() { return this.pausa > 0; }

    atualizar(dt) {
      if (this.pausa > 0) { this.pausa -= dt; if (this.ev.batida) this.ev.batida.t += dt * .3; return; } // pausa curta: tudo congela, só a faísca abre
      this.t += dt;
      const s = dt / 1000, g = this.fim && this.fim.tipo === 'vitoria' ? 1 : this.giro;
      this.ang = (this.ang + s * T.giroRps * (g > .02 ? g ** .8 : 0)) % 1;
      this.fase += s * 2 * PI * (1.3 + g * 2.2); // precessão do bambeio: mais lenta quando fraco
      for (const n in this.ev) this.ev[n].t += dt;
      if (this.def) this.def.t += dt;
      if (this.fim) this.fim.t += dt;
    }
    /* quanto o mundo deve tremer agora, em px de CSS (aplicar com transform no palco) */
    tremor() {
      const b = this.ev.batida;
      if (!b || this.calmo || b.t > b.c.tremor) return [0, 0];
      const u = b.t / b.c.tremor, a = b.c.amp * (1 - u) ** 2;
      return [a * sin(u * PI * 7) * (abs(b.x) * .7 + .3), a * cos(u * PI * 5) * .55];
    }
    inclinacao() {
      let ang = 0, sx = 1, sy = 1, dx = 0, dy = 0;
      const k = this.k, calmo = this.calmo ? .4 : 1;
      // bambeio por Giro baixo
      const fraco = lim((T.bamboAbaixo - this.giro) / T.bamboAbaixo);
      if (fraco && !this.fim) { const a = .36 * fraco ** 1.2 * calmo; ang += a * sin(this.fase); dx += a * 9 * k * cos(this.fase); }
      const inv = this.ev.investir, I = T.investir;
      if (inv) {
        let q = 0;
        if (inv.t < I.puxa) q = -.45 * C.sai(inv.t / I.puxa);
        else if (inv.t < I.puxa + I.lanca) q = -.45 + 1.45 * C.sai((inv.t - I.puxa) / I.lanca);
        else if (inv.t < I.puxa + I.lanca + I.volta) q = 1 - C.mola((inv.t - I.puxa - I.lanca) / I.volta);
        else delete this.ev.investir;
        ang += .36 * q * inv.x * calmo; sy *= 1 + .09 * q * inv.y * calmo;
      }
      const b = this.ev.batida;
      if (b) {
        const u = b.t / b.c.recuo;
        if (u >= 1) delete this.ev.batida;
        else {
          const f = b.forte ? 1 : .45, o = C.amortecida(u, b.forte ? 2 : 1.5);
          ang += (-.34 * f * b.x * (1 - u) ** 2 + .12 * f * o) * calmo;
          if (b.forte) { const amassa = .16 * max(0, 1 - b.t / 180) * calmo; sy *= 1 - amassa; sx *= 1 + amassa; }
          dx += -b.x * 5 * f * k * sin(min(1, u * 2) * PI) * calmo; dy += -b.y * 3 * f * k * sin(min(1, u * 2) * PI) * calmo;
        }
      }
      if (this.def) {
        const D = T.defesa, t = this.def.t, total = D.agacha + D.abre + D.segura + D.some;
        const q = t < D.agacha ? C.sai(t / D.agacha) : t < D.agacha + D.abre + D.segura ? 1 : 1 - lim((t - D.agacha - D.abre - D.segura) / D.some);
        sy *= 1 - .1 * q; sx *= 1 + .07 * q; if (t > total) this.def = null;
      }
      const tr = this.ev.trinca;
      if (tr) { if (tr.t > T.trinca) delete this.ev.trinca; else ang += .1 * C.amortecida(tr.t / T.trinca, 3) * calmo; }
      if (this.racha === 3 && !this.fim) dx += sin(this.t / 38) * .5 * k * calmo; // tremidinha de "vai quebrar", sem piscar
      return { ang, sx, sy, dx, dy };
    }

    /* (x,y) = posição do motor, já em px do canvas */
    desenhar(g, x, y) {
      const k = this.k, SN = CENA.SN, fim = this.fim, cor = EFEITOS.COR[this.lado], pe = this.anel * .45;
      if (fim && fim.tipo === 'queda') return this.desmonte(g, x, y);
      const m = this.inclinacao();
      let alt = 0, alfa = 1, esc = 1, marca = 1;
      if (fim && fim.tipo === 'saida') { // tomba para fora, encolhe e cai depois da soleira
        const S = T.saida, t = fim.t, q = lim((t - S.tomba) / S.cai);
        m.ang += .95 * fim.x * C.entra(lim(t / (S.tomba + S.cai * .5)));
        x += fim.x * 26 * k * C.sai(q); y += fim.y * 16 * k * C.sai(q) + 60 * k * C.entra(q) - 14 * k * sin(q * PI);
        esc = 1 - .35 * q; alfa = 1 - lim((q - .65) / .35); marca = 1 - lim(q * 3);
        if (q > 0 && q < 1) EFEITOS.saida(g, x - fim.x * 26 * k * C.sai(q), y - 60 * k * C.entra(q), k, fim.x, fim.y, q);
      }
      if (fim && fim.tipo === 'vitoria') {
        const V = T.vitoria, n = floor(fim.t / V.pulo), u = (fim.t % V.pulo) / V.pulo;
        if (n < V.pulos) { alt = sin(u * PI) * (n ? 9 : 16) * k * (this.calmo ? .4 : 1); const pouso = u < .12 ? 1 - u / .12 : 0; m.sy *= 1 - .14 * pouso; m.sx *= 1 + .12 * pouso; }
        this.raios(g, x, y - this.cy * .35, fim.t);
      }
      g.save(); g.translate(x, y);
      if (marca > 0) {
        g.globalAlpha = marca;
        g.fillStyle = 'rgba(70,35,25,.34)'; const r = 8.5 * k * (1 - alt / (60 * k)); g.beginPath(); g.ellipse(k, 2.5 * k, r, r * SN, 0, 0, 7); g.fill();
        this.anelChao(g, k, cor, 0, 2 * PI, 2);
        g.globalAlpha = 1;
      }
      g.globalAlpha = alfa;
      g.translate(m.dx, m.dy + pe - alt); g.rotate(m.ang); g.scale(m.sx * esc, m.sy * esc);
      this.quadroAtual(g);
      g.restore();
      if (marca > .9) { EFEITOS.marcaFrente(g, x, y, k, this.lado); this.riscos(g, x, y + pe - alt - this.anel); }
      this.sobre(g, x, y);
      if (fim && fim.tipo === 'vitoria') this.confete(g, x, y - this.cy * .6, fim.t);
    }
    quadroAtual(g) { // o quadro da volta e, se houver, a rachadura por cima
      const f = floor(this.ang * QUADROS) % this.feitos;
      g.drawImage(this.folha, f * this.W, 0, this.W, this.H, -this.cx, -this.cy, this.W, this.H);
      if (this.racha) g.drawImage(this.rachas[this.racha], -this.cx, -this.cy);
    }
    anelChao(g, k, cor, a0, a1, lw) {
      g.strokeStyle = cor; g.lineWidth = lw * k; if (this.lado === 'rival') g.setLineDash([4 * k, 3 * k]);
      g.beginPath(); g.ellipse(0, 0, 12 * k, 12 * k * CENA.SN, 0, a0, a1); g.stroke(); g.setLineDash([]);
    }
    riscos(g, x, y) { // arcos de velocidade: somem quando o Giro cai
      const q = lim((this.giro - .35) / .65); if (!q || this.fim) return;
      const k = this.k; g.save(); g.translate(x, y); g.strokeStyle = 'rgba(255,250,235,.85)'; g.lineWidth = 1.3 * k; g.lineCap = 'round'; g.globalAlpha = q;
      for (let i = 0; i < 2; i++) { const a = this.ang * PI * 2 * 1.6 + i * PI; g.beginPath(); g.ellipse(0, 2 * k, 15.5 * k, 15.5 * k * .42, 0, a, a + .5 + .5 * q); g.stroke(); }
      g.restore();
    }
    sobre(g, x, y) { // efeitos por cima
      const k = this.k, b = this.ev.batida, d = this.def;
      if (b && b.turbo && b.t < b.c.turbo) {
        const fx = x + b.x * 12 * k, fy = y + b.y * 9 * k - this.anel * .4;
        EFEITOS.turbo(g, fx, fy, k * (b.forte ? .72 : .45), b.t / b.c.turbo);
      }
      if (d) {
        const D = T.defesa, t = d.t - D.agacha;
        if (t > 0) { const abre = lim(t / D.abre), some = lim((t - D.abre - D.segura) / D.some);
          g.save(); g.globalAlpha = 1 - some; g.translate(x, y); const e = .35 + .65 * C.mola(abre); g.scale(e, e); EFEITOS.defesa(g, 0, 0, k, d.perfeita, d.perfeita ? lim(t / 500) : .2); g.restore(); }
      }
      const tr = this.ev.trinca;
      if (tr) { const u = lim(tr.t / T.trinca); g.fillStyle = '#fff3d6';
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + .4, r = (8 + 16 * C.sai(u)) * k, t = (3.4 - 2.4 * u) * k; g.fillRect(x + cos(a) * r - t / 2, y - this.anel * .4 + sin(a) * r * .6 + 14 * k * u * u - t / 2, t, t); } }
    }
    desmonte(g, x, y) { // bambeia forte, tomba e abre nas 4 peças; o topo pousa de pé, de frente
      const k = this.k, Q = T.queda, t = this.fim.t, pe = this.anel * .45;
      g.save(); g.translate(x, y); g.fillStyle = 'rgba(70,35,25,.26)'; g.beginPath(); g.ellipse(k, 3 * k, 13 * k, 13 * k * CENA.SN, 0, 0, 7); g.fill(); g.restore();
      if (t < Q.bambeia) {
        const u = t / Q.bambeia, ang = (.08 + .55 * u * u) * sin(u * PI * 5);
        g.save(); g.translate(x, y + pe); g.rotate(ang);
        this.quadroAtual(g); g.restore();
        return;
      }
      const u = lim((t - Q.bambeia) / Q.voa);
      // destino de cada peça (ponta, corpo, anel, topo), em unidades do motor, e giro final
      const D = [[-22, 7, -1.5], [20, 9, .5], [-12, -9, -.22], [9, -2, 0]];
      const ordem = [2, 1, 0, 3];
      for (const i of ordem) {
        const p = this.soltas[i], [tx, ty, giro] = D[i];
        const q = min(1, u / .72), r = lim((u - .72) / .28);
        const meio = p.canvas.height / 2 - p.cy; // gira em torno do meio da peça
        const x0 = x, y0 = y + pe + p.y + meio, x1 = x + tx * k, y1 = y + ty * k + meio * .4;
        const px = x0 + (x1 - x0) * C.sai(q);
        const py = y0 + (y1 - y0) * C.entra(q) - sin(q * PI) * (i === 3 ? 26 : 15) * k * (this.calmo ? .4 : 1) - sin(r * PI) * 4 * k * (1 - r);
        g.save(); g.translate(px, py); g.rotate(giro * C.sai(q));
        g.drawImage(p.canvas, -p.cx, -p.cy - meio); g.restore();
      }
      if (u > .7) EFEITOS.tonto(g, x + 9 * k, y + 2 * k, k, t / 300);
    }
    raios(g, x, y, t) { // leque dourado atrás, girando devagar (sem piscar)
      const k = this.k, a = C.sai(lim(t / 300)), R = 46 * k;
      g.save(); g.translate(x, y); g.globalAlpha = .5 * a; g.fillStyle = '#fff1a8';
      for (let i = 0; i < 10; i++) { const an = i / 10 * PI * 2 + (this.calmo ? 0 : t / 2600); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * a, an, an + .28); g.fill(); }
      g.restore();
    }
    confete(g, x, y, t) {
      if (this.calmo || t > 2600) return;
      const k = this.k, u = t / 1000, cores = ['#ffb81f', '#e5533d', '#58a0f2', '#8be36a', '#fff0cc'];
      g.save(); g.globalAlpha = 1 - lim((t - 1900) / 700);
      for (let i = 0; i < 26; i++) {
        const a = -PI / 2 + ((i * 37) % 26 - 13) * .085, v = (48 + (i * 13) % 34) * k;
        const px = x + cos(a) * v * min(u, 1.2) + sin(u * 6 + i) * 2 * k, py = y + sin(a) * v * min(u, 1.2) + 34 * k * u * u;
        g.fillStyle = cores[i % 5]; g.fillRect(px, py, 2.6 * k, (1.2 + abs(sin(u * 7 + i)) * 2) * k);
      }
      g.restore();
    }
  }
  window.MOV = { Ator, trinca, SIMETRIA, preparar, TEMPOS: T, CURVAS: C, QUADROS };
})();

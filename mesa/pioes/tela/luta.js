/* A luta: relógio, dedo, avisos e guia. As regras ficam todas no motor; o desenho dos piões é do base/movimento.js.
   Motor = vista de cima (raio 100). Tela = vista inclinada: arena.proj leva do motor à tela, arena.inverso traz de volta. */
(() => {
  const D = PIAO_DADOS, M = PiaoMotor, S = PiaoSave.s, E = EFEITOS, som = n => PiaoSom.tocar(n), DT = M.DT, SN = CENA.SN, { hypot, min, max, abs, atan2, round, ceil, random } = Math;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const MORTO = 18, CURSO = 90, PERIODO = 1.4, FECHA = .82, ALVO = 18; // arrasto que cancela, arrasto até a força máxima, volta do anel, hora de fechar, tamanho do anel certo
  const partes = (p, m) => ['ponta-' + p[2], 'corpo-' + p[1], 'anel-' + p[0], 'topo-' + m];
  const raio = W => (W / 2 - 10) * 64 / 71, geo = (W, H) => ({ Rpx: min(raio(W), H * .24), cy: H * (H < 700 ? .485 : .47) }), dprDe = () => min(2, max(1, devicePixelRatio || 1));
  let L = null;

  function abrir(raiz, o) {
    fechar(); PREP.para(false);
    const treino = o.modo === 'treino', guia = o.modo === 'guia', nivel = D.cpu[o.nivel], sem = o.semente || (Date.now() % 1e9) + 1, H = raiz.clientHeight, baixa = H < 700, lado = S.lado, b = baixa ? 12 : 30;
    const defX = lado === 'esquerda' ? 'left:20px' : lado === 'direita' ? 'right:20px' : 'left:calc(50% - 48px)', pauX = lado === 'esquerda' ? 'right:14px' : 'left:14px';
    const ficha = (c, nome) => `<div class="painel ficha ${c}"><div class="nome${nome.length>6?' extenso':''}"><span>${nome}</span><span class="trincas-bloco" aria-label="${t('trincas')}"><small>${t('trincas')}</small><span class="trincas"><b></b><b></b><b></b></span></span></div><div class="giro ${c === 'rival' ? 'rival' : ''}"><i></i></div><div class="num"></div></div>`;
    raiz.innerHTML = `<section class="luta"><div class="palco"></div>
      <div class="a hud">${ficha('voce', t('voce'))}<div class="meio"><span class="selo rod"></span><div class="placar"></div></div>${ficha('rival', tTopo(o.rival.quem))}</div>
      <div class="a centro" style="top:${baixa ? 108 : 150}px"><span class="aviso grito some" role="status"></span></div>
      <div class="a centro" style="bottom:${baixa ? 118 : 152}px"><span class="aviso dica some">${ICO('mao')}<span></span></span></div>
      <div class="foco-guia" hidden style="${lado === 'esquerda' ? 'left:10px' : lado === 'direita' ? 'right:10px' : 'left:calc(50% - 58px)'};bottom:${b - 10}px"></div>
      <div class="a" style="left:16px;right:16px;bottom:${b + 134}px;pointer-events:none"><div class="painel balao ${lado === 'meio' ? '' : 'semseta'}" hidden><canvas></canvas><div><b></b><br><span></span></div></div></div>
      <button class="btn btn-icone a pausa" style="${pauX};bottom:${baixa ? 22 : 34}px" aria-label="${t('pausar')}">${ICO('pausa')}</button>
      <button class="defesa def a desligado" style="${defX};bottom:${b}px">${ICO('defesa')}<span>${t('botaoDef')}</span></button>
      <button class="btn a pular" hidden style="${lado === 'direita' ? 'left:74px' : 'right:12px'};bottom:${b + 20}px;font-size:15px">${t('curtoPular')}</button>
      <div class="camada cortina" hidden><div class="veu"></div><div class="painel janela"><div class="placa">${t('pausado')}</div><button class="btn btn-principal" data-p="segue" style="margin-top:6px">${ICO('lutar')}${t('continuar')}</button>
        <div class="ajustes" style="display:grid;gap:12px"></div><button class="btn" data-p="sair">${ICO('fechar')}${t(treino ? 'sairTreino' : 'sair')}</button></div></div></section>`;
    const q = s => raiz.querySelector(s);
    L = { o, treino, raiz, q, P: PiaoPartida.nova(D, S.piao, o.rival.piao), cpu: PiaoCPU.nova(D, o.nivel, o.estilo, sem), lento: nivel === D.cpu.dificil ? 0 : 1, lentoResta: D.mira.max, semMira: 9,
      cmd: null, guarda: null, arr: null, acc: 0, ult: 0, anel: 0, pausado: false, trava: 0, fim: 0, txt: [], fx: [], rastro: [[], []], ant: null, fundoDito: false, alto: 16, pronto: false, A: [null, null], ar: null,
      g: guia ? { e: 'lanca', n: 0, fr: false } : null, dicaAte: 0, gritoAte: 0, peso: 0, raf: 0, hd: {}, tr: '' };
    const luta = q('.luta'); rodada();
    luta.addEventListener('pointerdown', baixaDedo); luta.addEventListener('pointermove', move); luta.addEventListener('pointerup', solta); luta.addEventListener('pointercancel', cancela);
    luta.addEventListener('contextmenu', e => e.preventDefault()); luta.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    q('.def').addEventListener('pointerdown', e => { e.stopPropagation(); defende(); });
    q('.pausa').addEventListener('click', () => pausa(true)); q('.pular').addEventListener('click', pulaGuia); q('.pular').hidden = !guia;
    q('.cortina').addEventListener('click', e => { const a = e.target.closest('[data-p]'), p = a && a.dataset.p; if (p === 'segue') pausa(false); if (p === 'sair') { const f = o.aoSair; fechar(); f(); } });
    if (guia) { balao('lanca'); PREP.mini(q('.balao canvas'), ['topo-' + S.topo], 1); } else grito(t('preparando'), 0);
    medir(); L.ult = performance.now(); L.raf = requestAnimationFrame(quadro);
  }
  function fechar() { if (!L) return; cancelAnimationFrame(L.raf); PiaoSom.zumbe(0); L = null; PREP.para(false); }
  function pausa(v) { if (!L || L.pausado === v) return; L.pausado = v; L.arr = null; if (v) PiaoApp.ajustes(L.q('.ajustes')); L.q('.cortina').hidden = !v; if (v) PiaoSom.zumbe(0); else { PiaoSom.acordar(); if (L.lado && L.lado !== S.lado) mudaLado(); } L.ult = performance.now(); if (v) L.lado = S.lado; }
  function mudaLado() { // o botão troca de lugar na hora
    const l = S.lado, d = L.q('.def').style, p = L.q('.pausa').style, f = L.q('.foco-guia').style, u = L.q('.pular').style; d.left = d.right = p.left = p.right = f.left = f.right = u.left = u.right = 'auto';
    if (l === 'esquerda') { d.left = '20px'; f.left = '10px'; p.right = '14px'; } else { p.left = '14px'; if (l === 'direita') { d.right = '20px'; f.right = '10px'; } else { d.left = 'calc(50% - 48px)'; f.left = 'calc(50% - 58px)'; } } if (l === 'direita') u.left = '74px'; else u.right = '12px'; L.q('.balao').classList.toggle('semseta', l !== 'meio');
  }
  function pulaGuia() { L.g = null; S.guia = true; PiaoSave.grava(); L.q('.pular').hidden = true; balao(''); L.P.R.fase === 'lancar' ? grito(t('lanceDica'), 0) : dica('arraste', 3); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(true); });
  addEventListener('blur', () => { if (L) L.arr = null; });
  addEventListener('resize', () => { if (!L) return; const r = L.raiz; if (r.clientWidth !== L.w || abs(r.clientHeight - L.h) > 60) { if (L.P.R.fase === 'luta') pausa(true); medir(); } });
  addEventListener('keydown', e => { if (!L) return; if (e.key === 'Escape') pausa(!L.pausado); if (L.pausado || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); L.P.R.fase === 'lancar' ? lanca() : defende(); } });

  /* monta o palco: arena e piões vêm da fila de preparo. Só libera o lançamento com tudo pronto; depois a fila para. */
  async function medir() {
    const eu = L, { raiz, q } = L, W = raiz.clientWidth, H = raiz.clientHeight, d = dprDe(), G = geo(W, H), k = G.Rpx / 100, de = [partes(S.piao, S.topo), partes(L.o.rival.piao, L.o.rival.quem)], lados = ['voce', 'rival'];
    PREP.para(false); Object.assign(L, { pronto: false, w: W, h: H, d, G, k, K: k * d, rect: raiz.getBoundingClientRect(), palcoEl: q('.palco'), gritoEl: q('.grito'), dicaEl: q('.dica'), chaves: de.map((p, i) => PREP.chaveAtor(p, k * d, lados[i])) });
    const ps = de.map((p, i) => PREP.ator(p, k * d, lados[i], 1 + i * .1)), ar = await PREP.arena(W, H, G, d, 0); if (L !== eu || L.G !== G) return;
    const vivo = document.createElement('canvas'), y0 = max(0, Math.floor(G.cy - G.Rpx * SN - 62 * k)), y1 = min(H, ceil(G.cy + G.Rpx * SN + 80 * k)); vivo.width = W * d; vivo.height = (y1 - y0) * d; vivo.style.cssText = `top:${y0}px;height:${y1 - y0}px`; L.y0 = y0; L.vivo = vivo; L.c = vivo.getContext('2d');
    L.palcoEl.replaceChildren(ar.fundo, vivo, ar.frente); L.ar = ar;
    ps.forEach((p, i) => p.then(a => { if (L === eu && L.G === G) { a.reiniciar(); a.rachar(L.P.R.p[i].rach); a.ev = {}; L.A[i] = a; } }));
    await Promise.all(ps); if (L !== eu || L.G !== G) return;
    // garante só os 3 letreiros do lançamento; os demais já vêm da fila em segundo plano ou sob demanda
    for (const [s, cor, tam] of [[t('perfeito'), '#ffe35c', 1.2], [t('bom'), '#ffe35c', 1.2], [t('fraco'), '#fffaf0', 1.2]]) letreiro(s, cor, tam, eu.K);
    await aquece(eu); if (L !== eu || L.G !== G) return;
    L.pronto = true; L.ult = performance.now(); PREP.para(true); if (!L.g && L.P.R.fase === 'lancar') grito(t('lanceDica'), 0);
  }

  /* Pré-aquecimento único dos estados CSS de luta (avisos, trincas, barra baixa, botão defesa) em segundo plano no Início,
     para a GPU compilar os shaders antes de o jogador tocar em "Lutar". */
  let cssAquecido = false;
  function aquecerCSS() {
    if (cssAquecido || typeof document === 'undefined') return;
    cssAquecido = true;
    const raiz = document.getElementById('app'); if (!raiz) return;
    const v = document.createElement('div'); v.className = 'mentira'; v.setAttribute('aria-hidden', 'true');
    v.innerHTML = `<div class="luta">
      <div class="a hud"><div class="painel ficha voce"><div class="nome"><span>A</span><span class="trincas-bloco"><small>${t('trincas')}</small><span class="trincas"><b class="on"></b><b class="on"></b><b class="on"></b></span></span></div><div class="giro baixo"><i style="transform:scaleX(.2)"></i></div><div class="num">G 20</div></div><div class="meio"><span class="selo rod">R1</span><div class="placar"><b class="voce"></b><b class="rival"></b><b></b></div></div><div class="painel ficha rival"><div class="nome"><span>B</span><span class="trincas-bloco"><small>${t('trincas')}</small><span class="trincas"><b class="on"></b><b></b><b></b></span></span></div><div class="giro rival"><i style="transform:scaleX(.63)"></i></div><div class="num">G 63</div></div></div>
      <span class="aviso a grito" style="left:20px;top:120px">${t('lanceDica')}</span>
      <span class="aviso a grito bom" style="left:20px;top:170px">${t('racha')}</span>
      <span class="aviso a grito ruim" style="left:20px;top:220px">${t('racha')}</span>
      <span class="aviso a grito forte bom" style="left:20px;top:270px">${t('fim.saiu')} <small>${t('pontoSeu')}</small></span>
      <span class="aviso a grito forte ruim" style="left:20px;top:330px">${t('fim.quebrou')} <small>${t('pontoSeu')}</small></span>
      <span class="aviso a dica" style="left:20px;top:390px">${ICO('mao')}<span>${t('arraste')}</span></span>
      <button class="defesa def a" data-e="ok" style="left:10px;top:440px;--r:0">${ICO('defesa')}<span>${t('botaoDef')}</span></button>
      <button class="defesa def a" data-e="rec" style="left:110px;top:440px;--r:.6">${ICO('defesa')}<span>${t('botaoDef')}</span></button>
      <button class="defesa def a desligado" data-e="tonto" style="left:210px;top:440px;--r:0">${ICO('defesa')}<span>${t('tonto')}</span></button>
    </div>`;
    raiz.append(v);
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => v.remove())));
  }

  /* Aquece texturas dos piões (incluindo as 3 rachaduras e peças do desmonte), letreiros e efeitos em até 2 quadros leves, sem travar a entrada na 1ª luta. */
  const aquecidos = new Set();
  async function aquece(eu) {
    const { K, A, vivo, c } = eu, tipo = vivo.width + 'x' + vivo.height;
    const novos = [0, 1].filter(i => !aquecidos.has(eu.chaves[i]) || !aquecidos.has(tipo + i));
    const fxNovo = !aquecidos.has('fx|' + tipo);
    if (!cssAquecido) aquecerCSS();
    if (!novos.length && !fxNovo) return;
    const X = vivo.width / 2, Y = vivo.height / 2;
    c.save(); c.globalAlpha = .004;
    for (const i of novos) {
      const a = A[i];
      c.drawImage(a.folha, 0, 0, a.W, a.H, 0, 0, a.W, a.H);
      c.drawImage(a.folha, 0, 0, a.W, a.H, .37, .41, a.W, a.H);
      for (let r = 1; r < 4; r++) if (a.rachas[r]) c.drawImage(a.rachas[r], 0, 0);
      for (const p of a.soltas) c.drawImage(p.canvas, 0, 0);
      aquecidos.add(eu.chaves[i]).add(tipo + i);
    }
    if (fxNovo) {
      E.seta(c, X, Y, X + 60 * K, Y + 30 * K, K, .8, 'voce');
      E.seta(c, X, Y, X + 60 * K, Y + 30 * K, K, .8, 'rival');
      E.rastro(c, X - 60 * K, Y, X, Y, K * .8, 'voce');
      E.turbo(c, X, Y, K * .72, .5);
      E.marcaFrente(c, X, Y, K, 'voce');
      E.marcaFrente(c, X, Y, K, 'rival');
      E.ricochete(c, X, Y, K, .5, .4);
      E.tonto(c, X, Y, K, 1);
      E.defesa(c, X, Y, K, true, .5);
      E.saida(c, X, Y, K, 1, .2, .5);
      oval(c, X, Y, 62 * K); c.fillStyle = 'rgba(80,30,20,.22)'; c.fill(); c.lineWidth = 2 * K; c.strokeStyle = 'rgba(194,58,38,.6)'; c.stroke();
      c.beginPath(); c.arc(X, Y, MORTO * eu.d, 0, 7); c.fill(); c.stroke();
      const p = eu.P.R.p[0], pt = (x, y) => { const v = eu.ar.proj(x, y); return [v[0] * eu.d, (v[1] - eu.y0) * eu.d]; };
      previsao(c, p, .8, .6, 1, pt);
      aquecidos.add('fx|' + tipo);
    }
    c.restore();
    await new Promise(requestAnimationFrame);
    if (L !== eu) return;
    if (fxNovo && letras.size) {
      c.save(); c.globalAlpha = .004;
      let y = 0; for (const q of letras.values()) c.drawImage(q, 10, (y++ % 8) * 10);
      c.restore();
      await new Promise(requestAnimationFrame);
      if (L !== eu) return;
    }
    c.clearRect(0, 0, vivo.width, vivo.height);
  }

  // --- dedo
  function baixaDedo(e) {
    if (e.target.closest('button,.cortina') || L.pausado) return; e.preventDefault(); PiaoSom.acordar();
    const R = L.P.R; if (L.fim) { if (L.fim < 1.2) L.fim = min(L.fim, .15); return; } if (R.fase === 'lancar') return lanca();
    if (L.g && L.g.e !== 'inv' || L.arr) return;
    try { L.q('.luta').setPointerCapture(e.pointerId); } catch (x) { /* ponteiro já solto */ }
    L.arr = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  }
  function move(e) { const a = L && L.arr; if (a && a.id === e.pointerId) { a.dx = e.clientX - a.x; a.dy = e.clientY - a.y; } }
  // o dedo aponta na tela inclinada; o motor recebe a direção vista de cima, e a seta sai para onde o dedo apontou
  function paraMotor(dx, dy) { const [x, y] = L.ar.inverso(dx, dy), [x0, y0] = L.ar.inverso(0, 0), n = hypot(x - x0, y - y0) || 1; return [(x - x0) / n, (y - y0) / n]; }
  function solta(e) {
    const a = L && L.arr; if (!a || a.id !== e.pointerId) return; move(e); L.arr = null; const n = hypot(a.dx, a.dy); if (n < MORTO) return;
    L.guarda = { inv: [...paraMotor(a.dx, a.dy), min(1, (n - MORTO) / CURSO)], ate: performance.now() + 350 }; // guarda por um instante se a recarga está no fim
  }
  function cancela(e) { if (L && L.arr && L.arr.id === e.pointerId) L.arr = null; }
  function lanca() {
    const R = L.P.R; if (!L.pronto || R.p[0].lancou || L.cmd) return; PiaoSom.acordar(); const u = (L.anel % PERIODO) / PERIODO, v = max(0, 1 - abs(u - FECHA) * PERIODO / .4); L.cmd = { lanca: v };
    texto(t(v > .85 ? 'perfeito' : v > .5 ? 'bom' : 'fraco'), R.p[0].x, R.p[0].y, 36, v > .5 ? '#ffe35c' : '#fffaf0', 1.2); grito('', 0);
    if (L.g && L.g.e === 'lanca') { S.guia = true; PiaoSave.grava(); L.g.e = 'inv'; balao('inv'); } else if (L.g) balao('def'); else dica('arraste', 3);
  }
  function defende() { if (!L || L.pausado || L.fim || L.P.R.fase === 'lancar') return; PiaoSom.acordar(); if (L.g && !L.g.fr) return; if (L.g) { L.g.fr = false; L.q('.foco-guia').hidden = true; } L.cmd = Object.assign(L.cmd || {}, { def: true }); }

  // --- guia: a CPU espera a vez dela
  function cpuGuia(R) {
    const g = L.g, e = R.p[1], v = R.p[0]; if (R.fase === 'lancar') return e.lancou || !v.lancou ? null : { lanca: .3 };
    if (g.e !== 'def') return null; g.n++;
    if (e.inv > 0 || e.recInv > 0) { g.n = min(g.n, 40); return null; }
    const dx = v.x - e.x, dy = v.y - e.y, n = hypot(dx, dy) || 1; if (g.n === 60) return { mira: [dx / n, dy / n] };
    if (g.n < 100) return g.n > 60 ? { mira: [dx / n, dy / n] } : null; g.n = 0; return { inv: [dx / n, dy / n, .7], mira: null };
  }
  function guiaPasso(R) {
    const g = L.g; for (const p of R.p) { if (p.giro < 60) p.giro = 60; p.rach = min(p.rach, 1); } R.t = min(R.t, 10);
    if (g.e === 'inv') for (const e of R.ev) { if (e.t === 'errou' && e.l === 0) balao('invDeNovo'); if (e.t === 'golpe' && e.l === 0) { g.e = 'def'; g.n = -30; balao('def'); } }
    if (g.e !== 'def') return;
    if (R.ev.some(e => e.t === 'perfeita' && e.l === 0)) { L.g = null; L.q('.pular').hidden = true; balao(''); dica('g_fim', 5); return; }
    if (R.ev.some(e => e.t === 'golpe' && e.l === 1)) balao('def'); // não foi perfeita: ele vem de novo
    const a = R.p[0], b = R.p[1]; if (b.inv <= 0 || b.bateu || a.recDef > 0) return;
    // só para a tela se o contato vai mesmo acontecer nos próximos 0,07 s
    const dx = b.x - a.x, dy = b.y - a.y, vx = b.vx - a.vx, vy = b.vy - a.vy, v2 = vx * vx + vy * vy, h = dx * vx + dy * vy, m = 2 * D.piao.raio - 1.5, q = h * h - v2 * (dx * dx + dy * dy - m * m);
    if (h < 0 && q > 0 && (-h - Math.sqrt(q)) / v2 < .07) { g.fr = true; balao('defJa'); L.q('.foco-guia').hidden = false; }
  }

  // --- um passo do motor
  function passo() {
    const R = L.P.R, eu = R.p[0]; let c = L.cmd; L.cmd = null;
    if (L.guarda && R.fase === 'luta') { if (eu.recInv <= 0 && eu.atordoa <= 0) { if (eu.giro <= D.investida.custoMax + eu.f.custo) texto(t('semGiro'), eu.x, eu.y, 32, '#fffaf0', .9); c = Object.assign(c || {}, { inv: L.guarda.inv }); L.guarda = null; } else if (performance.now() > L.guarda.ate) L.guarda = null; }
    L.ant = R.p.map(p => [p.x, p.y]); M.passo(D, R, [c, L.g ? cpuGuia(R) : L.cpu(R, 1)]);
    for (const e of R.ev) evento(e, R); if (L.g && !R.fim) guiaPasso(R);
    if (R.t >= D.rodada.morteSubita && !L.fundoDito) { L.fundoDito = true; grito(t('fundo'), 1.6, '', 1); }
  }
  const T = MOV.TEMPOS;
  // o motor avisa, a tela representa
  function evento(e, R) {
    const p = e.l !== undefined ? R.p[e.l] : null, a = e.l !== undefined ? L.A[e.l] : null, eu = e.l === 0;
    const para = (de, pr) => [pr.x - de.x, (pr.y - de.y) * SN]; // direção na tela
    if (e.t === 'lancou') som('lancou');
    if (e.t === 'investida') { som('investida'); a.investir(p.vx, p.vy * SN); if (eu) L.lentoResta = D.mira.max; }
    if (e.t === 'defesa') { som('defesa'); a.defender(false); }
    if (e.t === 'golpe') { const f = min(1, e.f / 230), forte = f > .5, v = R.p[1 - e.l]; som(f > .72 ? 'forte' : f > .4 ? 'media' : 'leve'); trava(forte ? T.forte.pausa : T.leve.pausa); if (forte) PiaoSom.vibra(30);
      a.bater(forte, ...para(p, v), true); L.A[1 - e.l].bater(forte, ...para(v, p), false); if (L.ant && forte) a.ev.batida.t = 0;
      texto('−' + max(1, round(e.giro)), v.x, v.y, 30, eu ? '#ffe35c' : '#ffb3a6', e.combo ? 1.5 : forte ? 1.3 : 1, v); if (e.combo) grito(t('combo'), .8, 'bom', 1); }
    if (e.t === 'choque') { trava(T.forte.pausa); som('forte'); L.A[0].bater(true, ...para(R.p[0], R.p[1]), true); L.A[1].bater(true, ...para(R.p[1], R.p[0]), false); }
    if (e.t === 'perfeita') { som('perfeita'); trava(80); a.defender(true); grito(t('defPerfeita'), 1, eu ? 'bom' : 'ruim', 2); }
    if (e.t === 'racha') { som('racha'); trava(120); a.rachar(p.rach); grito(t('racha'), 1.1, eu ? 'ruim' : 'bom', 3); }
    if (e.t === 'ricochete') { som('ricochete'); L.fx.push({ x: e.x * .98, y: e.y * .98, a: atan2(-e.y * SN, -e.x), t: 0 }); if (eu) texto(t('ricochete'), e.x * .72, e.y * .72, 14, '#b6ffb0', .95); }
    if (e.t === 'borda' && e.f > 70) { som('borda'); a.bater(false, e.x, e.y * SN, true); a.pausa = 0; }
    if (e.t === 'errou' && eu) som('errou');
    if (e.t === 'duvida') { texto(t('duvida'), p.x, p.y, 34, '#fffaf0', 2, p); som('duvida'); } // mirou e desistiu
    if (e.t === 'tonto') { som('tonto'); if (!e.errou) trava(90); grito(t('tonto'), .9, eu ? 'ruim' : 'bom', 2); }
    if (e.t === 'saiu') { const n = hypot(p.x, p.y) || 1; a.sair(p.x / n, p.y / n * SN); L.saiu = e.l; }
    if (e.t === 'fim') {
      som(e.como === 'saiu' ? 'saiu' : e.como === 'quebrou' ? 'quebrou' : 'parou'); PiaoSom.vibra(60); L.arr = null; L.guarda = null; trava(120); L.fim = 1.9; dica('');
      R.p.forEach((q, i) => { if (i === e.vence) L.A[i].vencer(); else if (L.A[i].fim) return; else if (e.como === 'quebrou' || e.como === 'parou' || q.giro <= 0) L.A[i].cair(); });
      grito(t('fim.' + e.como) + (e.vence < 0 ? '' : ` <small>${e.vence === 0 ? t('pontoSeu') : t('pontoDele', { nome: tTopo(L.o.rival.quem) })}</small>`), 1.9, 'forte ' + (e.vence === 0 ? 'bom' : e.vence === 1 ? 'ruim' : ''), 9);
    }
  }
  function proxima() {
    const P = L.P; L.fim = 0;
    if (L.treino) P.R = M.novaRodada(D, P.pioes[0], P.pioes[1]); else { PiaoPartida.fechar(D, P); if (P.vence >= 0) { const f = L.o.aoFim; fechar(); f(P); return; } }
    Object.assign(L, { rastro: [[], []], fx: [], ant: null, anel: 0, acc: 0, alto: 16, fundoDito: false, cmd: null, peso: 0 }); for (const a of L.A) a.reiniciar(); rodada(); dica(''); grito(t('lanceDica'), 0);
  }
  // --- avisos
  function rodada() {
    const P = L.P, r = P.rodadas.filter(x => x.vence >= 0), pl = L.q('.placar');
    L.q('.rod').textContent = L.treino ? t('soTreino') : 'R' + (P.rodadas.length + 1);
    if (L.treino) { if (pl.childElementCount) pl.replaceChildren(); return; }
    if (pl.childElementCount !== 3) pl.innerHTML = '<b></b><b></b><b></b>';
    for (let i = 0; i < 3; i++) pl.children[i].className = r[i] ? (r[i].vence ? 'rival' : 'voce') : '';
  }
  function dica(k, seg) { const d = L.dicaEl || L.q('.dica'); if (k && L.dicaTxt !== k) { L.dicaTxt = k; d.lastElementChild.textContent = t(k); } d.classList.toggle('some', !k); L.dicaAte = seg || 0; }
  function grito(h, seg, cl, peso) {
    peso = peso || 0; if (h && L.gritoAte > .25 && peso < L.peso) return;
    const g = L.gritoEl || L.q('.grito'), cn = h ? 'aviso grito ' + (cl || '') : '';
    if (h) { if (L.gritoHtml !== h) { g.innerHTML = h; L.gritoHtml = h; } if (g.className !== cn) g.className = cn; }
    else if (!g.classList.contains('some')) g.classList.add('some');
    L.gritoAte = h ? seg : 0; L.peso = peso;
  }
  function balao(k) { const b = L.q('.balao'); b.hidden = !k; if (!k) { L.q('.foco-guia').hidden = true; return; } b.querySelector('b').textContent = t('gt.' + k); b.querySelector('span').textContent = t('gx.' + k); }
  // Contornar letra custa caro no celular: cada texto é desenhado uma vez e depois só copiado
  const letras = new Map();
  function letreiro(s, cor, tam, kZ) {
    const z = kZ || L.K, k = [s, cor, tam, z.toFixed(3)].join('|'); let q = letras.get(k); if (q) return q; if (letras.size > 120) letras.clear();
    const f = 12 * tam * z, fonte = `700 ${f}px Jersey, monospace`; q = document.createElement('canvas'); let c = q.getContext('2d'); c.font = fonte;
    q.width = ceil(c.measureText(s).width + 7 * z); q.height = ceil(f * 1.25 + 6 * z); q.base = round(f + 2 * z);
    c.font = fonte; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.4 * z; c.strokeStyle = '#2a1822'; c.strokeText(s, q.width / 2, q.base); c.fillStyle = cor; c.fillText(s, q.width / 2, q.base); letras.set(k, q); return q;
  }
  function listaTextos() { const l = [[t('duvida'), '#fffaf0', 2], [t('ricochete'), '#b6ffb0', .95], [t('semGiro'), '#fffaf0', .9], [t('perfeito'), '#ffe35c', 1.2], [t('bom'), '#ffe35c', 1.2], [t('fraco'), '#fffaf0', 1.2]]; for (let n = 1; n <= 15; n++) for (const cor of ['#ffe35c', '#ffb3a6']) for (const tam of [1, 1.3]) l.push(['−' + n, cor, tam]); return l; }
  function prepararTextos(K, p = 5) { return PREP.faz('textos|' + K.toFixed(3), p, function* () { for (const [s, cor, tam] of listaTextos()) { letreiro(s, cor, tam, K); yield; } return true; }); }
  const trava = ms => { L.trava = max(L.trava, calmo.matches ? 0 : ms / 1000); };
  function texto(s, x, y, alt, cor, tam, p) { // com p, o texto acompanha o pião. alt = altura acima do chão
    for (let i = 0; i < 4 && L.txt.some(o => o.t < .5 && abs(o.x - x) < 30 && abs((o.y - y) * SN - o.alt + alt) < 12); i++) alt += 13;
    L.txt.push({ s, x, y, alt, cor, t: 0, tam: tam || 1, p }); if (L.txt.length > 8) L.txt.shift();
  }

  // --- quadro
  function quadro(agora) {
    if (!L) return; const eu = L; L.raf = requestAnimationFrame(quadro); const dt = min(.05, max(0, (agora - L.ult) / 1000)); L.ult = agora; if (L.pausado || !L.ar) return;
    let ritmo = 1; const R = L.P.R;
    if (L.pronto) {
      if (R.fase === 'lancar') { if (!R.p[0].lancou) L.anel += dt; } 
      if (L.arr) { L.semMira = 0; L.lentoResta -= dt; } else if ((L.semMira += dt) > 1.2) L.lentoResta = D.mira.max;
      if (L.gritoAte > 0 && (L.gritoAte -= dt) <= 0) grito('', 0); if (L.dicaAte > 0 && (L.dicaAte -= dt) <= 0) dica('');
      if (L.trava > 0) L.trava -= dt; else if (L.fim) { if ((L.fim -= dt) <= 0) { proxima(); if (L !== eu) return; } }
      else if (!(L.g && L.g.fr)) { if (L.arr && L.lento && L.lentoResta > 0 && hypot(L.arr.dx, L.arr.dy) >= MORTO) ritmo = D.mira.lento; L.acc += dt * ritmo; while (L.acc >= DT && !L.P.R.fim && L.trava <= 0 && !(L.g && L.g.fr)) { L.acc -= DT; passo(); } if (L.trava > 0) L.acc = 0; }
      if (L.g && L.g.fr) ritmo = .08; if (R.p[0].lancou && L.alto > 0) L.alto = max(0, L.alto - dt * 90);
    }
    L.P.R.p.forEach((p, i) => { const a = L.A[i]; if (!a) return; a.giro = L.P.R.fase === 'lancar' ? (p.lancou ? 1 : .55) : max(0, min(1, p.giro / 100)); a.atualizar(dt * 1000 * ritmo); const r = L.rastro[i]; if (L.trava <= 0) { r.push([p.x, p.y, p.inv > 0]); if (r.length > 12) r.shift(); } });
    for (const x of L.txt) x.t += dt; L.txt = L.txt.filter(x => x.t < .9); for (const x of L.fx) x.t += dt; L.fx = L.fx.filter(x => x.t < .35);
    desenha(); hud(); PiaoSom.zumbe(L.P.R.fase === 'luta' && !L.fim ? L.P.R.p[0].giro : 0);
  }
  // Caminho previsto, com a conta do motor, até a primeira batida na borda e a volta
  function previsao(c, p, ux, uy, f, pt) {
    const I = D.investida, v = (I.velMin + (I.velMax - I.velMin) * f) * p.f.vel, k = p.f.vira; let dx = p.vx * (1 - k) + ux * v, dy = p.vy * (1 - k) + uy * v, n = hypot(dx, dy) || 1; dx /= n; dy /= n;
    const lim = 100 - D.piao.raio, b = p.x * dx + p.y * dy, s = -b + Math.sqrt(max(0, b * b - (p.x * p.x + p.y * p.y - lim * lim))), al = v * .55, a = min(s, al), x = p.x + dx * a, y = p.y + dy * a;
    c.setLineDash([4 * L.K, 4 * L.K]); c.lineCap = 'butt'; c.beginPath(); c.moveTo(...pt(p.x, p.y)); c.lineTo(...pt(x, y));
    if (s < al) { const nx = x / lim, ny = y / lim, sai = D.arena.saidas.some(e => nx * e[0] + ny * e[1] >= D.arena.saidaCos), w = (dx * nx + dy * ny) * (1 + D.arena.quique); let ox = dx - nx * w, oy = dy - ny * w; n = hypot(ox, oy) || 1; if (!sai) c.lineTo(...pt(x + ox / n * 42, y + oy / n * 42)); }
    c.lineWidth = 3.4 * L.K; c.strokeStyle = 'rgba(42,24,34,.35)'; c.stroke(); c.lineWidth = 1.8 * L.K; c.strokeStyle = '#fffaf0'; c.stroke(); c.setLineDash([]);
  }
  const oval = (c, x, y, r) => { c.beginPath(); c.ellipse(x, y, r, r * SN, 0, 0, 7); };
  function desenha() {
    const { c, d, K, P, ar, A } = L, R = P.R, k = R.fase === 'luta' && L.ant && !L.fim && L.trava <= 0 ? min(1, L.acc / DT) : 1, pt = (x, y) => { const q = ar.proj(x, y); return [q[0] * d, q[1] * d]; };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, L.vivo.width, L.vivo.height); c.translate(0, -L.y0 * d);
    let tx = 0, ty = 0; for (const a of A) if (a) { const q = a.tremor(); tx += q[0]; ty += q[1]; } const tr = tx || ty ? `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)` : ''; if (tr !== L.tr) (L.palcoEl || L.q('.palco')).style.transform = L.tr = tr;
    const [mx, my] = pt(0, 0); if (R.t >= D.rodada.morteSubita && !L.fim) { oval(c, mx, my, 62 * K); c.fillStyle = 'rgba(80,30,20,.22)'; c.fill(); c.lineWidth = 2 * K; c.strokeStyle = 'rgba(194,58,38,.6)'; c.stroke(); }
    const pos = R.p.map((p, i) => pt(...(L.ant && k < 1 ? [L.ant[i][0] + (p.x - L.ant[i][0]) * k, L.ant[i][1] + (p.y - L.ant[i][1]) * k] : [p.x, p.y])));
    if (R.fase === 'lancar' && !R.p[0].lancou) { // anel que fecha
      const [x, y] = pos[0], u = (L.anel % PERIODO) / PERIODO, r = ALVO * max(.35, 1 + (FECHA - u) * 2.3), perto = abs(u - FECHA) * PERIODO < .07;
      for (const [q, cor, lw] of [[r, '#4a2410', perto ? 9 : 7], [r, perto ? '#fff6b8' : '#ffb81f', perto ? 5.5 : 3.5], [ALVO, '#fff6d8', 2.5]]) { c.strokeStyle = cor; c.lineWidth = lw * K; oval(c, x, y, q * K); c.stroke(); }
    }
    if (!calmo.matches) L.rastro.forEach((r, i) => { const j = r.findIndex(q => q[2]); if (j < 0 || L.fim) return; const [x0, y0] = pt(r[j][0], r[j][1]), v = r[r.length - 1][2]; if (hypot(pos[i][0] - x0, pos[i][1] - y0) > 8 * K) { if (!v) c.globalAlpha = .5; E.rastro(c, x0, y0, ...pos[i], K * .8, i ? 'rival' : 'voce'); } });
    const seta = (x, y, dx, dy, tam, forca, lado) => E.seta(c, x, y, x + dx * tam * K, y + dy * tam * K, K, forca, lado);
    if (R.p[1].mira && !L.fim) { const m = R.p[1].mira, n = hypot(m[0], m[1] * SN) || 1; seta(...pos[1], m[0] / n, m[1] * SN / n, 62, .6, 'rival'); }
    const a = L.arr, n = a ? hypot(a.dx, a.dy) : 0;
    if (a && n >= MORTO && !L.fim) { const fo = min(1, (n - MORTO) / CURSO), e = R.p[0], pronto = e.recInv <= .35 && e.atordoa <= 0; if (pronto) { const [x, y] = ar.inverso(pos[0][0] / d, pos[0][1] / d); previsao(c, { ...e, x, y }, ...paraMotor(a.dx, a.dy), fo, pt); } else c.globalAlpha = .4; seta(...pos[0], a.dx / n, a.dy / n, 44 + fo * 30, .4 + fo, 'voce'); c.globalAlpha = 1; }
    [0, 1].sort((i, j) => pos[i][1] - pos[j][1]).forEach(i => { if (!A[i]) return; const alto = R.fase === 'lancar' || L.alto > 0 ? (i ? 0 : L.alto * K) : 0; A[i].desenhar(c, pos[i][0], pos[i][1] - alto); if (R.p[i].atordoa > 0 && !L.fim) E.tonto(c, pos[i][0], pos[i][1], K, performance.now() / 180); });
    for (const x of L.fx) E.ricochete(c, ...pt(x.x, x.y), K, x.a, x.t / .35);
    for (const x of L.txt) { const q = letreiro(x.s, x.cor, x.tam), [px, py] = x.p && !x.p.fora ? pt(x.p.x, x.p.y) : pt(x.x, x.y), X = max(q.width / 2, min(L.vivo.width - q.width / 2, px)), sobe = calmo.matches ? 0 : 16 * (1 - (1 - min(1, x.t / .5)) ** 3); c.globalAlpha = min(1, (.9 - x.t) * 4); c.drawImage(q, round(X - q.width / 2), max(L.y0 * d, round(py - (x.alt + sobe) * K - q.base))); } c.globalAlpha = 1;
    if (a) { const b = L.rect || (L.rect = L.raiz.getBoundingClientRect()); c.beginPath(); c.arc((a.x - b.left) * d, (a.y - b.top) * d, MORTO * d, 0, 7); c.lineWidth = 2 * d; c.strokeStyle = 'rgba(255,250,240,.7)'; c.fillStyle = n < MORTO ? 'rgba(255,250,240,.3)' : 'rgba(255,250,240,.1)'; c.fill(); c.stroke(); }
  }
  function hud() { // só mexe na página quando o número muda
    const R = L.P.R, h = L.hd; if (!h.pl) h.pl = ['.ficha.voce', '.ficha.rival'].map(s => { const e = L.q(s), z = x => e.querySelector(x); return { b: z('.giro'), i: z('.giro i'), m: z('.num'), r: [...e.querySelectorAll('.trincas b')] }; });
    h.pl.forEach((x, i) => { const p = R.p[i], lanc = R.fase === 'lancar', g = lanc ? 100 : ceil(p.giro), w = lanc ? 1 : min(1, ceil(p.giro * 2) / 200); if (x.w !== w) { x.w = w; x.i.style.transform = `scaleX(${w})`; x.b.classList.toggle('baixo', w < .25); } if (x.g !== g) { x.g = g; x.m.textContent = t('giro') + ' ' + g; } if (x.n !== p.rach) { x.n = p.rach; x.r.forEach((b, j) => b.classList.toggle('on', j < p.rach)); } });
    const e = R.p[0], b = h.d || (h.d = L.q('.def')), falta = e.recDef > 0 ? ceil(e.recDef / e.f.defRecarga * 24) / 24 : 0, es = R.fase === 'lancar' || (L.g && !L.g.fr) ? 'off' : e.atordoa > 0 ? 'tonto' : falta ? 'rec' : 'ok', chama = !!(L.g && L.g.fr);
    if (h.r !== falta) { h.r = falta; b.style.setProperty('--r', falta); } if (h.es !== es) { h.es = es; b.dataset.e = es; b.classList.toggle('desligado', es === 'off' || es === 'tonto'); b.lastElementChild.textContent = t(es === 'tonto' ? 'tonto' : 'botaoDef'); } if (h.c !== chama) { h.c = chama; b.classList.toggle('chama', chama); }
  }
  window.PiaoLuta = { abrir, fechar, pausa, estado: () => L, geo, raio, partes, dpr: dprDe, prepararTextos, aquecerCSS };
})();

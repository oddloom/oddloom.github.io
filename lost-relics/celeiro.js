/* Celeiro do Templo: tomate e milho descem pelo tabuleiro e cada um precisa cair na sua caixa.
   Quem decide é o motor (engine.js, `celeiro`): casa por casa, igual para a mesma semente. Aqui é só desenho: um produto por porção,
   sempre na casa que o motor mandou, e o placar termina nos números dele. Arte e medidas: Design (assets/celeiro, medidas.json). */
(function () {
  'use strict';
  const CFG = {
    id: 'celeiro',
    ativo: true,      // chave geral: false esconde o convite e o cartão em Desafios
    moedas: 50,       // só na primeira vitória de cada oferta
    grade: { cols: 8, rows: 9, colors: 5, divisoria: 5, porVez: 2, contador: 'jogadas', segundos: 90 },
    // 1ª oferta: A. Depois B e C se revezam, cada uma com um desenho de tabuleiro (`alturas`: joias por coluna no começo)
    primeira: { nome: 'A', total: 18, moves: 16, limite: 8 },
    ciclo: [
      { nome: 'B', desenho: 'morro', total: 18, moves: 12, limite: 8, alturas: [6, 7, 8, 9, 9, 8, 7, 6] },
      { nome: 'C', desenho: 'degraus', total: 26, moves: 13, limite: 6, alturas: [7, 8, 9, 8, 8, 9, 8, 7] },
      { nome: 'B', desenho: 'varanda', total: 18, moves: 12, limite: 8, alturas: [5, 6, 9, 9, 9, 9, 6, 5] },
      { nome: 'C', desenho: 'cantos', total: 26, moves: 13, limite: 7, alturas: [7, 8, 9, 9, 9, 9, 8, 7] },
      { nome: 'B', desenho: 'ondas', total: 18, moves: 12, limite: 6, alturas: [9, 7, 6, 8, 8, 6, 7, 9] },
      { nome: 'C', desenho: 'ladeira', total: 26, moves: 12, limite: 7, alturas: [9, 9, 8, 8, 7, 7, 6, 6] },
    ],
    aperto: 4,        // contador fica vermelho
    graos: 1,         // produtos desenhados por porção
  };
  const MED = {320:{dir:'cena-320x568/',w:320,h:568,tab:{x:23,y:144.56,w:274,h:274,colunas:8,linhas:9,casaW:34.25,casaH:30.44,joia:28.01},eixo:160,meia:16.25,haste:4.5,pol:[[[-17,77.08],[23,77.08],[51.8,114.22],[51.8,126.76],[-17,126.76]],[[297,77.08],[337,77.08],[337,126.76],[268.2,126.76],[268.2,114.22]],[[154.4,76.91],[165.6,76.91],[194.4,114.18],[194.4,126.76],[125.6,126.76],[125.6,114.18]]],cx:[{x:2,y:421.56,w:146,h:127.26,e:14.22,d:135.62,sx:74.76,sy:511.18,sw:32.59,aw:51.37,ru:[[108.73,492.45,12.38,20.12],[108.73,508.74,12.38,20.12],[108.73,525.04,12.38,20.12]]},{x:172,y:421.56,w:146,h:127.26,e:184.22,d:305.62,sx:244.76,sy:511.18,sw:28.52,aw:51.37,ru:[[278.73,492.45,12.38,20.12],[278.73,508.74,12.38,20.12],[278.73,525.04,12.38,20.12]]}],cont:{x:160,y:30,w:62,numero:{umDigito:28.52,doisDigitos:24.8}},pausa:{x:296,y:21,w:36,toqueMinimo:44},div:{linhas:5,x:160,topoEscondido:107.56,fim:296.79,meio:{w:9,h:30.44},pe:{w:12,h:8.6}},placa:{x:12,y:538,w:296,h:30,subidaSegundos:0.18,texto:{peso:800,tamanho:16,larguraMaxima:218,cor:'#fff3d2',contorno:'#2e1204',contornoProporcao:0.26},triangulo:{arquivo:'aviso.webp',xMilho:293,xTomate:27,y:552,w:34}},chao:{w:189.8,h:23.36,dx:-21.9,dy:112.58},brasa:{lados:24,base:28.8,topo:21.6},filhote:{x:160,chao:548.83,escala:0.16,vitoria:{desce:14,escala:0.94},perigo:{desvioX:-10}},derrota:{coroa:{x:160,y:356.04,w:250},filhote:{x:160,chao:465.57,escala:0.2},faixa:{x:12,y:64,w:296,h:79.55},soltos:[{peca:'tomate-aberto',x:48,y:488.48,w:54.4,giro:-0.3},{peca:'tomate-aberto',x:275.2,y:471.44,w:48,giro:0.5},{peca:'milho-1',x:96,y:536.76,w:41.6,giro:1},{peca:'tomate-3',x:224,y:539.6,w:41.6,giro:0.4},{peca:'milho-2',x:288,y:545.28,w:38.4,giro:-0.6}]},raios:{x:160,y:453.38,raio:511.2,voltaEmSegundos:25,mistura:'lighter',forca:0.66},seg:{pePlaca:568,folga:2,topoContador:-1,somaMaxima:24},cam:{'1-fundo':[0,0,320,568],'2-deposito':[9,34.92,302,488.46],'3-colunas':[-30,0,380,728],'9-coluna':[120,30.92,80,103.84],'10-rampas':[0,0,320,568],'11-viga':[-30,0,380,112.92],'14-monte-tras':[0,0,320,568],'16-monte-frente':[0,0,320,568]}},390:{dir:'cena-390x844/',w:390,h:844,tab:{x:24,y:303.73,w:342,h:342,colunas:8,linhas:9,casaW:42.75,casaH:38,joia:34.96},eixo:195,meia:20.26,haste:5.5,pol:[[[-16,220.05],[24,220.05],[60,266.48],[60,282.16],[-16,282.16]],[[366,220.05],[406,220.05],[406,282.16],[330,282.16],[330,266.48]],[[188,219.84],[202,219.84],[238,266.43],[238,282.16],[152,282.16],[152,266.43]]],cx:[{x:4,y:654.73,w:172,h:149.92,e:18.4,d:161.41,sx:89.71,sy:760.31,sw:38.39,aw:60.52,ru:[[129.74,738.24,14.59,23.71],[129.74,757.43,14.59,23.71],[129.74,776.63,14.59,23.71]]},{x:214,y:654.73,w:172,h:149.92,e:228.4,d:371.41,sx:299.71,sy:760.31,sw:33.59,aw:60.52,ru:[[339.74,738.24,14.59,23.71],[339.74,757.43,14.59,23.71],[339.74,776.63,14.59,23.71]]}],cont:{x:195,y:68,w:84,numero:{umDigito:38.64,doisDigitos:33.6}},pausa:{x:363,y:26,w:42,toqueMinimo:44},div:{linhas:5,x:195,topoEscondido:258.16,fim:493.73,meio:{w:11,h:38},pe:{w:13.5,h:9.8}},placa:{x:12,y:794,w:366,h:46,subidaSegundos:0.18,texto:{peso:800,tamanho:21,larguraMaxima:250,cor:'#fff3d2',contorno:'#2e1204',contornoProporcao:0.26},triangulo:{arquivo:'aviso.webp',xMilho:355,xTomate:35,y:815,w:47}},chao:{w:223.6,h:27.52,dx:-25.8,dy:133.16},brasa:{lados:30,base:36,topo:27},filhote:{x:195,chao:810.66,escala:0.2,vitoria:{desce:26,escala:0.94},perigo:{desvioX:-12}},derrota:{coroa:{x:195,y:528.82,w:350},filhote:{x:195,chao:675.35,escala:0.26},faixa:{x:12,y:118,w:366,h:98.36},soltos:[{peca:'tomate-aberto',x:58.5,y:725.84,w:66.3,giro:-0.3},{peca:'tomate-aberto',x:335.4,y:700.52,w:58.5,giro:0.5},{peca:'milho-1',x:117,y:797.58,w:50.7,giro:1},{peca:'tomate-3',x:273,y:801.8,w:50.7,giro:0.4},{peca:'milho-2',x:351,y:810.24,w:46.8,giro:-0.6}]},raios:{x:195,y:692.21,raio:759.6,voltaEmSegundos:25,mistura:'lighter',forca:0.66},seg:{pePlaca:840,folga:2,topoContador:26,somaMaxima:64},cam:{'1-fundo':[0,0,390,844],'2-deposito':[10,83.75,370,690.92],'3-colunas':[-30,0,450,1004],'9-coluna':[145,79.75,100,210.4],'10-rampas':[0,0,390,844],'11-viga':[-30,0,450,161.75],'14-monte-tras':[0,0,390,844],'16-monte-frente':[0,0,390,844]}}};
  const T = (k) => G.T('ce.' + k), B = (k) => G.T('bl.' + k);
  // ---------- arte ----------
  // Peças do Design (assets/celeiro). As comuns servem para os dois tamanhos; de cada cena, o aparelho carrega só a sua, e só quando o bônus abre.
  const P = 'assets/celeiro/', BL = 'assets/balam/', RIGP = 'assets/santuario/mascote-2d/';
  const COMUM = ['anel-cheio', 'anel-trilho', 'aviso', 'caixa-frente', 'caixa-sombra', 'caixa-sombra-chao', 'caixa-tras', 'contador', 'explosao-molho', 'gotas', 'milho-1', 'milho-2', 'milho-3', 'pipoca', 'pipoca-molho', 'raios-vitoria', 'respingo', 'respingo-escorre', 'rubi-aceso', 'rubi-apagado', 'rubi-halo', 'selo-milho', 'selo-tomate', 'tomate-1', 'tomate-2', 'tomate-3', 'tomate-aberto'];
  const LEVE = ['caixa-tras', 'caixa-frente', 'tomate-1', 'tomate-2', 'milho-1', 'milho-2', 'selo-tomate', 'selo-milho']; // convite: só isto e a moldura
  const CENAS = ['1-fundo', '2-deposito', '3-colunas', '8-divisoria-meio', '8-divisoria-pe', '9-coluna', '10-rampas', '11-viga', '13-placa-aviso', '14-monte-tras', '16-monte-frente'];
  const CARTAO = { painel: BL + 'painel.webp', sim: BL + 'botao-verde.webp', nao: BL + 'botao-turquesa.webp', faixa: BL + 'faixa.webp', botaoPausa: BL + 'pausa.webp', moeda: 'assets/ui-lr/moeda.webp' };
  const CASAS = { clara: 'assets/tabuleiro_v2/casas/casa_clara.png', escura: 'assets/tabuleiro_v2/casas/casa_escura.png' };
  const CORPOS = ['sentado', 'agachado', 'pata', 'pulo', 'em-pe-frente', 'impulso', 'pouso'], CARAS = ['neutra', 'animada', 'riso', 'surpresa', 'eca', 'nojinho', 'fechada', 'incomodada', 'pre-espirro', 'espirro-atchim', 'pos-espirro', 'olha-dir', 'olha-esq'];
  const PROD = [['tomate-1', 'tomate-2', 'tomate-3'], ['milho-1', 'milho-2', 'milho-3']];
  const FONTE = '"Baloo 2","Baloo 2 Dev","Yu Gothic UI",sans-serif';

  let G = null, L = null, st = null, el = null, medida = null, RIG = null;
  const im = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, suave = (t) => t * t * (3 - 2 * t), rampa = (a, b, t) => suave(clamp((t - a) / (b - a), 0, 1));
  const ok = (i) => !!i && i.complete && i.naturalWidth > 0;
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const pega = (k, src) => new Promise((r) => { if (ok(im[k])) return r(); const i = im[k] = new Image(); i.onload = () => (i.decode ? i.decode().then(r, r) : r()); i.onerror = () => r(); i.src = src; });
  const lista = (o) => Promise.all(Object.keys(o).map((k) => pega(k, o[k])));
  const comum = (l) => Object.fromEntries(l.map((k) => [k, P + k + '.webp']));
  const daCena = (n) => Object.fromEntries(CENAS.map((k) => [n + ':' + k, P + MED[n].dir + k + '.webp']));
  const qual = () => (G.H > 700 ? 390 : 320);
  async function filhote() {
    if (rg.pronto) return;
    if (!RIG) try { RIG = await (await fetch(RIGP + '09-demo/rig-onca.json')).json(); } catch (_) { return; }
    const o = { colar: RIGP + '03-colares/colar-ouro-esmeralda.webp' }, de = (s) => RIGP + s.replace('../', '');
    for (const n of CORPOS) { const p = RIG.poses[n]; o['corpo-' + n] = de(p.corpo); if (p.cauda) o['cauda-' + p.cauda.arquivo] = de(RIG.caudas[p.cauda.arquivo].arquivo); }
    for (const n of CARAS) o['cab-' + n] = RIGP + '07-rig-onca/cabeca/cabeca-' + n + '.webp';
    await lista(o); if (!Object.keys(o).every((k) => ok(im[k]))) return; moldaFilhote();
  }
  const leve = () => lista(Object.assign(comum(LEVE), CARTAO));
  const pronto = () => Promise.all([lista(Object.assign(comum(COMUM), daCena(qual()), CARTAO, CASAS)), filhote()]);
  const completo = () => rg.pronto && Object.keys(Object.assign(comum(COMUM), daCena(qual()), CARTAO, CASAS)).every((k) => ok(im[k])); // toda a arte já está no aparelho?
  const ativo = () => !!(G && G.level && G.level.celeiro && G.state);
  const vivoEm = (s) => () => G.state === s && G.scene === 'play';
  const conecta = (o) => { G = o; };

  // ---------- ofertas ----------
  // Calendário por posição: 9, 16, 23, 31, 38, 46, 53, 61, 68... O marcador mora em save.areaProgress['celeiro:<posição>'] (1 = convidado,
  // 2 = prêmio pago): esse mapa já é juntado pelo maior valor no app e no servidor, então sobrevive à troca de aparelho.
  const faseDe = (k) => (k ? Math.ceil(23 + 7.5 * (k - 2)) : 9);
  const posicao = (f) => { let k = -1; while (faseDe(k + 1) <= f) k++; return k; };
  const marcas = () => { const o = {}, a = (G.save && G.save.areaProgress) || {}; for (const c in a) { const m = /^celeiro:(\d+)$/.exec(c); if (m && +a[c] > 0) o[+m[1]] = +a[c]; } return o; };
  const marca = (k, v) => { const a = G.save.areaProgress && typeof G.save.areaProgress === 'object' ? G.save.areaProgress : (G.save.areaProgress = {}), c = 'celeiro:' + k; a[c] = Math.max(+a[c] || 0, v); };
  // quem chega adiantado também começa pelo nível A: a ordem conta a partir da primeira oferta que a pessoa recebeu
  const receita = (k) => { const v = Object.keys(marcas()).map(Number), n = k - Math.min(k, ...v); return n ? CFG.ciclo[(n - 1) % CFG.ciclo.length] : CFG.primeira; };
  let atual = 0, volta = 'mapa', extra = null;

  function nivel() {
    const N = Object.assign({}, CFG.grade, receita(atual), extra), tempo = N.contador === 'tempo';
    return { id: CFG.id, rescue: { celeiro: true }, moves: tempo ? 999 : N.moves, colors: N.colors, stars: [1e9, 1e9 + 1, 1e9 + 2],
      celeiro: { produtos: ['tomate', 'milho'], total: [N.total, N.total], limite: N.limite, divisoria: N.divisoria, porVez: N.porVez, contador: N.contador, segundos: N.segundos, alturas: N.alturas },
      layout: Array(N.rows).fill('.'.repeat(N.cols)), goals: [{ type: 'celeiro', target: N.total * 2 }] };
  }

  // ---------- medidas ----------
  // Tudo sai de medidas.json (Design). k = escala, dx = centro na largura, sobe = afasta da beirada de baixo, desce = afasta da câmera.
  // Na física e no desenho dos produtos, 1 = a largura de uma casa; x vai de 0 a 8 e y = 0 é o alto do tabuleiro. A casa é mais baixa que larga (L.r).
  function mede() {
    const { W, H, dpr } = G, n = qual(), M = MED[n], A = M.seg, adH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ad-banner-h')) || 0;
    const base = Math.max(G.safeInset('bottom'), adH > 0 ? adH + G.safeInset('bottom') + 6 : 0), alto = G.safeInset('top'); let k = Math.min(W / M.w, H / M.h), sobe, desce;
    for (;;) { // sobrando altura embaixo, o conjunto também pode descer (sobe negativo) para dar lugar à câmera
      desce = alto > 0 ? Math.max(0, alto / k + A.folga - A.topoContador) : 0; sobe = base > 0 || desce > 0 ? Math.max(-desce, A.pePlaca + (base > 0 ? A.folga : 0) + base / k - H / k) : 0; if (sobe + desce <= A.somaMaxima || k < 0.4) break; k *= 0.995; }
    const chave = [n, W, H, dpr, k, sobe, desce, alto, base].join(); if (medida && medida.chave === chave) return medida;
    const dx = (W - M.w * k) / 2, X = (v) => dx + v * k, Y = (v) => (v - sobe) * k, D = (v) => (v + desce) * k, cs = M.tab.casaW * k, ox = X(M.tab.x), oy = Y(M.tab.y), u = (p) => [(p[0] - M.tab.x) / M.tab.casaW, (p[1] - M.tab.y) / M.tab.casaW];
    const cx = M.cx.map((c) => ({ x: X(c.x), y: Y(c.y), w: c.w * k, h: c.h * k, a: u([c.e, 0])[0], b: u([c.d, 0])[0], topo: u([0, c.y])[1], alt: c.h / M.tab.casaW, sx: (c.sx - c.x) * k, sy: (c.sy - c.y) * k, sw: c.sw * k, aw: c.aw * k, ru: c.ru.map((r) => [(r[0] - c.x) * k, (r[1] - c.y) * k, r[2] * k, r[3] * k]) }));
    return (medida = { chave, n, M, W, H, dpr, k, X, Y, D, sobe, desce, base, alto, cs, ox, oy, r: M.tab.casaH / M.tab.casaW, C: CFG.grade.cols, R: CFG.grade.rows, cx, pol: M.pol.map((q) => q.map(u)), meia: M.meia / M.tab.casaW, haste: M.haste / M.tab.casaW, meio: X(M.eixo), fimR: CFG.grade.rows * M.tab.casaH / M.tab.casaW });
  }
  function fit() {
    const antes = L; L = mede(); G.tabuleiro({ cs: L.cs, ox: L.ox, oy: L.oy, top: L.D(0) });
    if (antes !== L || !atras) { if (ok(im[L.n + ':1-fundo'])) pinta(); else pronto().then(() => { if (ativo() && L) pinta(); }); }
    if (!el) return; const { M, k, X, Y, D, alto } = L, f = M.derrota.faixa, p = M.placa, pw = M.pausa.w * k, py = alto > 0 ? Math.max(M.pausa.y * k, alto + (A2(M) + M.pausa.w / 2) * k) : M.pausa.y * k;
    const v = { meio: X(M.cont.x), cy: D(M.cont.y), cw: M.cont.w * k, c1: M.cont.numero.umDigito * k, c2: M.cont.numero.doisDigitos * k, px: Math.min(X(M.pausa.x), L.W - 22), py: Math.max(22, py), pw, pt: Math.max(44, pw), fx: X(f.x), fy: D(f.y), fw: f.w * k, fh: f.h * k,
      lx: X(p.x), ly: Y(p.y), lw: p.w * k, lh: p.h * k, tw: p.triangulo.w * k, tb: (p.triangulo.xMilho - p.x) * k, ta: (p.triangulo.xTomate - p.x) * k, ty: (p.triangulo.y - p.y) * k, bl: M.brasa.lados * k, bb: M.brasa.base * k, bt: M.brasa.topo * k };
    for (const n in v) el.style.setProperty('--ce-' + n, v[n] + 'px'); el.style.setProperty('--ce-placa', 'url(' + P + M.dir + '13-placa-aviso.webp)'); letra();
  }
  const A2 = (M) => M.seg.folga;

  // ---------- peças pintadas no tamanho da tela ----------
  const divisa = () => (G.level && G.level.celeiro ? G.level.celeiro.divisoria : CFG.grade.divisoria);
  const acaso = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  let atras = null, moldura = null, chaoCasas = null, cache = new Map(), caixas = [null, null];
  const cena = (k) => im[L.n + ':' + k];
  // peça já reduzida ao tamanho de uso: o quadro só copia pontos
  function molde(k, w) {
    const i = im[k]; if (!ok(i)) return null; w = Math.max(4, Math.ceil(w * L.dpr / 6) * 6); w = Math.min(w, i.naturalWidth); const c0 = cache.get(k + w); if (c0) return c0;
    const c = tela(w, w * i.naturalHeight / i.naturalWidth), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, c.width, c.height); cache.set(k + w, c); return c;
  }
  // centro em x,y; largura w; giro a
  function poe(c, k, x, y, w, a) { const i = molde(k, w); if (!i) return; const h = w * i.height / i.width; if (!a) { c.drawImage(i, x - w / 2, y - h / 2, w, h); return; } c.save(); c.translate(x, y); c.rotate(a); c.drawImage(i, -w / 2, -h / 2, w, h); c.restore(); }
  const pincel = (c) => { const q = c.getContext('2d'); q.scale(L.dpr, L.dpr); q.imageSmoothingQuality = 'high'; return q; };
  function camada(q, n) { const i = cena(n), m = L.M.cam[n], Y = /^(2|9|10)-/.test(n) ? L.Y : /^11-/.test(n) ? L.D : (v) => v * L.k; if (ok(i)) q.drawImage(i, L.X(m[0]), Y(m[1]), m[2] * L.k, m[3] * L.k); }
  function pinta() {
    const { W, H, dpr, k, X, Y, cx, M, cs, r } = L; cache = new Map(); caixas = [null, null];
    atras = tela(W * dpr, H * dpr); let q = pincel(atras); q.fillStyle = '#140a04'; q.fillRect(0, 0, W, H);
    { const i = cena('1-fundo'); if (ok(i)) { const z = Math.max(W / i.naturalWidth, H / i.naturalHeight), w = i.naturalWidth * z, h = i.naturalHeight * z; if (Math.abs(w - W) < 2 || W / H < M.w / M.h) q.drawImage(i, (W - w) / 2, 0, w, h); else q.drawImage(i, (W - w) / 2, (H - h) / 2, w, h); } }
    for (const c of cx) if (ok(im['caixa-sombra-chao'])) q.drawImage(im['caixa-sombra-chao'], c.x + M.chao.dx * k, c.y + M.chao.dy * k, M.chao.w * k, M.chao.h * k);
    camada(q, '2-deposito'); camada(q, '3-colunas'); for (const c of cx) if (ok(im['caixa-tras'])) q.drawImage(im['caixa-tras'], c.x, c.y, c.w, c.h);
    // tudo que fica na frente dos produtos soltos, numa folha só: divisória, coluna, rampas, colunas dos lados e viga
    moldura = tela(W * dpr, (cx[0].y - 1) * dpr); q = pincel(moldura); const d = M.div, linhas = divisa();
    if (linhas > 0) {
      const fim = Y(M.tab.y + linhas * M.tab.casaH), topo = Y(d.topoEscondido), pe = cena('8-divisoria-pe'), me = cena('8-divisoria-meio'), x = X(d.x), mw = d.meio.w * k, mh = d.meio.h * k, pw = d.pe.w * k, ph = d.pe.h * k;
      const v = tela(W * dpr, moldura.height), g = pincel(v); g.save(); g.beginPath(); g.rect(0, topo, W, H); g.clip(); if (ok(pe)) g.drawImage(pe, x - pw / 2, fim - ph, pw, ph); if (ok(me)) for (let y = fim - ph + k; y > topo; y -= mh) g.drawImage(me, x - mw / 2, y - mh, mw, mh); g.restore();
      q.save(); q.shadowColor = 'rgba(0,0,0,.6)'; q.shadowBlur = 5 * k * dpr; q.shadowOffsetX = k * dpr; q.shadowOffsetY = 1.5 * k * dpr; q.drawImage(v, 0, 0, W, v.height / dpr); q.restore();
    }
    camada(q, '9-coluna'); camada(q, '10-rampas'); camada(q, '3-colunas'); camada(q, '11-viga');
    chaoCasas = tela(L.C * cs * dpr, L.R * cs * r * dpr); q = pincel(chaoCasas); for (let y = 0; y < L.R; y++) for (let x = 0; x < L.C; x++) { const i = im[(x + y) % 2 ? 'clara' : 'escura']; if (ok(i)) q.drawImage(i, x * cs, y * cs * r, cs + 0.3, cs * r + 0.3); }
  }
  // frente de cada caixa: madeira, manchas, anel, selo e rubis. Só é repintada quando um número muda
  function frenteCaixa(b) {
    const c = L.cx[b], s = G.state.celeiro, lim = s.limite, mau = st.errado[b], luz = st.vencendo ? 0 : Math.min(3, Math.ceil(mau / lim * 3)), pr = clamp(st.anel[b], 0, 1), man = st.vencendo ? 0 : mau >= lim ? 3 : mau > lim / 2 ? 3 : mau > 1 ? 2 : mau > 0 ? 1 : 0, chave = [luz, pr.toFixed(3), man, mau === lim - 1].join();
    if (caixas[b] && caixas[b].chave === chave) return caixas[b]; const t = caixas[b] || (caixas[b] = tela(c.w * L.dpr, c.h * L.dpr)), q = t.getContext('2d'); t.chave = chave; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, t.width, t.height); q.scale(L.dpr, L.dpr); q.imageSmoothingQuality = 'high';
    for (const n of ['caixa-sombra', 'caixa-frente']) if (ok(im[n])) q.drawImage(im[n], 0, 0, c.w, c.h);
    if (man) { q.save(); q.globalCompositeOperation = 'source-atop'; poe(q, 'respingo-escorre', c.w * 0.2, c.h * 0.6, c.w * 0.25, 0.2); if (man > 1) poe(q, 'respingo', c.w * 0.9, c.h * 0.5, c.w * 0.17, 1); if (man > 2) poe(q, 'tomate-aberto', c.w * 0.75, c.h * 0.88, c.w * 0.24, -0.25); q.restore(); }
    poe(q, 'anel-trilho', c.sx, c.sy, c.aw);
    if (pr > 0) { q.save(); q.beginPath(); q.moveTo(c.sx, c.sy); q.arc(c.sx, c.sy, c.aw, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pr); q.closePath(); if (pr < 1) q.clip(); poe(q, 'anel-cheio', c.sx, c.sy, c.aw); q.restore(); }
    c.ru.forEach((r, i) => { if (!(mau === lim - 1 && !st.vencendo)) poe(q, i < luz ? 'rubi-aceso' : 'rubi-apagado', r[0], r[1], r[3]); }); return t;
  }

  // ---------- produtos ----------
  // Cada porção do motor é um produto desenhado. No poço e na caixa ele é livre (peso, choque, atrito); no tabuleiro fica na casa que o motor mandou
  // e, andando, segue `via`: numa descida de lado, primeiro vai para o vão e só depois cai, para nunca passar por dentro de uma joia.
  const POCO = 0, TAB = 1, CAI = 2, PESO = 40, Q = 0.43, RAIO = 0.367, LARG = 0.86;
  let serie = 0, conta = 0;
  function graoNovo(prod, m, x, y) { const n = ++conta, a = acaso(n * 7), b = acaso(n * 13 + 5); return { p: { prod }, m, b: prod, x, y, ax: x, ay: y, f: Math.floor(b * 3), z: 0.96 + a * 0.05, q: RAIO, r: (a - 0.5) * (prod ? 2.4 : 1.2), jx: (acaso(n * 3) - 0.5) * 0.12, toca: 0, t: 0, bate: 9 }; }
  function porcao(prod, id, g) { const p = { id, prod, n: ++serie, lx: 0, ly: 0, via: null, g: [g] }; g.p = p; g.m = TAB; return p; }
  function enchePocos() {
    const s = G.state;
    for (const b of [0, 1]) for (let i = 0; i < s.celeiro.estoque[b]; i++) { const l = Math.floor(i / 3), c = i % 3; st.gr.push(graoNovo(b, POCO, (b ? 4 : 0) + 1.15 + c * 0.78 + (l & 1) * 0.2 + (acaso(i + b * 40) - 0.5) * 0.08, -0.5 - l * 0.68)); }
    s.grid.forEach((l, y) => l.forEach((p, x) => { if (!p || p.kind !== 'pebble') return; const q = porcao(p.prod, p.id, graoNovo(p.prod, TAB, x + 0.5, (y + 0.5) * L.r)); q.lx = x; q.ly = y; st.tab.set(p.id, q); st.gr.push(q.g[0]); }));
    for (let i = 0; i < 260; i++) passo(1 / 90); st.sono = 0; // já começa assentado
  }
  function tiraDoPoco(b, x) { // o produto mais perto daquela entrada
    let m = null, d = 1e9; for (const o of st.gr) if (o.m === POCO && o.b === b) { const e = Math.hypot((o.x - x - 0.5) * 0.8, o.y + Q); if (e < d) { d = e; m = o; } }
    if (!m) { m = graoNovo(b, TAB, x + 0.5, -0.6); st.gr.push(m); } const p = porcao(b, null, m); p.de = [0, m.x - 0.5, m.y / L.r - 0.5]; return p;
  }
  const noPoco = (b) => st.gr.reduce((n, g) => n + (g.m === POCO && g.b === b ? 1 : 0), 0);
  const casa = (x, y) => [L.ox + (x + 0.5) * L.cs, L.oy + (y + 0.5) * L.cs * L.r];
  const lado = (x) => (x + 0.5 < L.C / 2 ? 0 : 1);
  function rota(p, t) { // lugar da porção no instante t, em casas
    const v = p.via; let a, b, k;
    if (t < v[0][0]) { if (!p.de) return [v[0][1], v[0][2]]; a = p.de; b = v[0]; k = clamp(1 - (v[0][0] - t) / p.antes, 0, 1); }
    else { let i = 0; while (i < v.length - 1 && v[i + 1][0] <= t) i++; a = v[i]; b = v[i + 1]; if (!b) return [a[1], a[2]]; k = clamp(t - (b[0] - 1), 0, 1); }
    if (Math.abs(b[1] - a[1]) > 0.01 && Math.abs(b[2] - a[2]) > 0.01) return [mix(a[1], b[1], suave(Math.min(1, k / 0.6))), mix(a[2], b[2], clamp((k - 0.3) / 0.7, 0, 1) ** 1.4)];
    return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
  }

  function onCeleiro(ev) {
    const calmo = G.calm(), ritmo = clamp(4 / Math.max(1, ev.instantes), calmo ? 0.014 : 0.042, calmo ? 0.026 : 0.088);
    G.Sound.play('pebbles'); st.vencendo = LR.isWon(G.state); st.sono = 0; let t0 = 0;
    // produto que vai cair na caixa errada: o aviso sobe antes da queda, com tempo de ler
    const mau = st.vencendo || st.misturou ? null : ev.unidades.filter((u) => u.caixa != null && u.caixa !== u.prod).sort((a, b) => a.fim - b.fim)[0];
    if (mau) { avisa(mau.caixa); t0 = -Math.min(calmo ? 0.3 : 0.55, Math.max(0, 0.9 - mau.fim * ritmo)) / ritmo; }
    return new Promise((fim) => { st.mov = { t: t0, passo: ritmo, ev, fila: ev.unidades.map((u) => ({ u, p: u.novo ? null : st.tab.get(u.id), saiu: false, solto: false })), ar: 0, fim }; });
  }
  function anda(dt) {
    const m = st.mov; if (!m) return; dt = Math.min(dt, 0.05); // num engasgo o desenho não fica para trás do motor
    const fuga = !G.calm() && !st.vencendo && m.fila.some((o) => o.p && !o.solto && o.u.caixa === 1 - o.u.prod && m.t >= o.u.via[0][0] && lado(o.p.lx) !== o.u.prod); // produto errado cruzando: mais devagar, para dar para ver
    m.v = mix(m.v || 1, fuga ? 0.6 : 1, Math.min(1, dt * 8)); m.t += dt / m.passo * m.v; let resta = m.t < m.ev.instantes;
    for (const o of m.fila) {
      if (o.solto) continue; const { u } = o, antes = 1.6;
      if (m.t < u.via[0][0] - (u.novo ? antes : 0)) { resta = true; continue; }
      if (!o.p) { o.p = tiraDoPoco(u.prod, u.via[0][1]); o.p.id = u.id; o.p.antes = antes; st.tab.set(u.id, o.p); }
      const p = o.p; if (!p.via) p.via = u.via; [p.lx, p.ly] = rota(p, m.t);
      if (u.caixa == null) { if (m.t >= u.via[u.via.length - 1][0] + 0.2) { p.via = null; p.de = null; p.g[0].bate = 0; o.solto = true; } else resta = true; continue; }
      resta = true; if (m.t >= u.fim) { o.saiu = o.solto = true; larga(p, u.caixa, m); }
    }
    for (const o of m.fila) if (o.saiu && !o.p.caiu) { resta = true; const g = o.p.g[0]; if ((g.toca && g.y > L.cx[g.b].topo + 0.1) || g.t > 0.9) pousa(o.p, m); }
    if (!resta && !m.ar) {
      const e = m.ev; for (const o of m.fila) if (!o.saiu && o.p) { const v = o.u.via[o.u.via.length - 1]; o.p.lx = v[1]; o.p.ly = v[2]; o.p.via = null; }
      st.certo = e.certo.slice(); st.errado = e.errado.slice(); st.mov = null; st.sono = 0;
      if (e.errado[0] + e.errado[1] === e.antes[0] + e.antes[1] && e.unidades.some((u) => u.caixa != null)) st.gosta = 2; vigia(); m.fim();
    }
  }
  function larga(p, b, m) { // passou da última fileira: cai no monte da caixa
    const g = p.g[0]; st.tab.delete(p.id); st.caixa[b]++; p.cx = b; m.ar++; g.m = CAI; g.b = b; g.t = 0; g.ax = g.x; g.ay = g.y - 0.1; g.toca = 0;
  }
  function pousa(p, m) {
    const b = p.cx, errou = b !== p.prod; p.caiu = true; m.ar--; (errou ? st.errado : st.certo)[b]++;
    if (errou && !st.vencendo) erro(b, p); else { st.pulsa[b] = 1; if (st.t - st.som > 0.07) { st.som = st.t; G.Sound.play('pebbles'); } }
  }
  const ultima = () => !st.vencendo && Math.max(...st.errado) >= G.state.celeiro.limite - 1;
  const perigo = () => st.fase === 'jogo' && (st.aviso || ultima());
  // aviso só vale antes da primeira mistura: há produto parado do lado errado, ou um já a caminho
  function vigia() {
    if (!st || st.fase !== 'jogo' || st.mov) return; let b = null;
    if (!st.misturou && !st.vencendo) for (const p of st.tab.values()) if (lado(p.lx) !== p.prod) b = 1 - p.prod;
    if (b == null) { if (st.aviso) esconde(); } else avisa(b);
  }
  function erro(b, p) {
    const c = L.cx[b], x = c.x + c.w / 2, y = c.y + c.h * 0.3; st.mist = 0; st.treme[b] = 1; st.brasa = 1.2; st.sujo = 1; if (st.aviso) esconde();
    if (st.t - st.somErro > 0.16) { st.somErro = st.t; G.Sound.play('bad'); G.Sound.play('pop'); G.buzz(st.misturou ? 25 : [40, 40, 60]); st.abala = 0.6; }
    if (!st.misturou) { st.misturou = true; st.boom = { b, t: 0, z: 0.55 }; }
    espalha(x + (acaso(p.n) - 0.5) * c.w * 0.4, y, 6, 5);
  }
  // gotas de molho e pipoca voando
  function espalha(x, y, gotas, pop, forte) {
    if (G.calm()) return; const l = G.LITE || st.leve ? 0.5 : 1, k = L.k, n = (v) => Math.round(v * l), f = (L.n === 320 ? 0.8 : 1) * k, sorte = Math.random;
    for (let i = 0; i < n(gotas) && st.po.length < 150; i++) st.po.push({ i: 'gotas', x, y, vx: (sorte() - 0.5) * 420 * f, vy: -(120 + sorte() * 330) * f, g: 760 * f, t: 0, d: 0.9 + sorte() * 0.4, w: (14 + sorte() * 16) * k, r: sorte() * 6, v: 0 });
    for (let i = 0; i < n(pop) && st.po.length < 150; i++) { const a = -Math.PI * (0.1 + 0.8 * sorte()), v = (215 + sorte() * (forte ? 320 : 160)) * f; st.po.push({ i: i % 3 ? 'pipoca' : 'pipoca-molho', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.25, g: 720 * f, t: 0, d: 1.15 + sorte() * 0.75, w: (20 + sorte() * 10) * k, r: sorte() * 6, v: (sorte() - 0.5) * 12 }); }
  }

  function foraDe(q, P, r) { // empurra o produto para fora de um polígono convexo (horário na tela)
    let dentro = true, mel = 1e9, mx = 0, my = 0, nx = 0, ny = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey), d = ((q.x - a[0]) * ey - (q.y - a[1]) * ex) / l; if (d > r) return; if (d > 0) dentro = false;
      const k = clamp(((q.x - a[0]) * ex + (q.y - a[1]) * ey) / (l * l), 0, 1), px = a[0] + ex * k, py = a[1] + ey * k, D = Math.hypot(q.x - px, q.y - py); if (D < mel) { mel = D; mx = px; my = py; nx = ey / l; ny = -ex / l; }
    }
    if (dentro) { q.x = mx + nx * r; q.y = my + ny * r; q.toca = 1; } else if (mel < r && mel > 1e-6) { const k = (r - mel) / mel; q.x += (q.x - mx) * k; q.y += (q.y - my) * k; q.toca = 1; }
  }
  const quantos = (b) => { let n = 0; for (const g of st.gr) if (g.m === CAI && g.b === b && g.p.caiu) n++; return n; };
  // quanto mais cheia, mais o monte sobe à vista, até a boca; o resto fica escondido atrás da tábua
  const pisoDe = (b, n) => { const c = L.cx[b], fila = (c.b - c.a - 0.86) / 0.74 + 1; return c.topo + c.alt * mix(0.2, 0.0, Math.min(1, n / 22)) + LARG + Math.max(0, n / fila - 1) * 0.62; };
  function limita(g) {
    if (g.m === CAI) {
      const c = L.cx[g.b], k = clamp((g.y - L.fimR + 0.1) / 0.8, 0, 1), a = c.a + Q, b = c.b - Q; // da boca da coluna até dentro da caixa, sem passar pela parede
      if (g.x < a) { g.x += (a - g.x) * (k < 1 ? k * 0.3 : 1); if (k === 1) g.toca = 1; } else if (g.x > b) { g.x += (b - g.x) * (k < 1 ? k * 0.3 : 1); if (k === 1) g.toca = 1; }
      const y = st.piso[g.b] - Q; if (g.y > y) { g.y = y; g.toca = g.pe = 1; } return;
    }
    const m = L.C / 2, b = g.b; foraDe(g, L.pol[b], Q); foraDe(g, L.pol[2], Q);
    const i = b ? m + L.meia + Q : Q * 0.7, j = b ? L.C - Q * 0.7 : m - L.meia - Q; if (g.y < L.pol[2][3][1]) { if (g.x < i) { g.x = i; g.toca = 1; } else if (g.x > j) { g.x = j; g.toca = 1; } }
    if (g.y > -Q) { g.y = -Q; g.toca = g.pe = 1; }
  }
  function passo(h) {
    const l = st.gr, n = l.length, cai = PESO * h * h; let mexe = 0;
    for (let i = 0; i < n; i++) { const g = l[i]; if (g.m === TAB) continue; const x = g.x, y = g.y, d = g.toca ? 0.94 : 0.996; g.toca = g.pe = 0; g.x += clamp((x - g.ax) * d, -0.2, 0.2); g.y += clamp((y - g.ay) * d, -0.2, 0.22) + cai; if (g.m === CAI) g.t += h; g.ax = x; g.ay = y; }
    for (let v = 3; v--;) {
      for (let i = 0; i < n; i++) {
        const g = l[i]; if (g.m === TAB && g.y > 0.4) continue;
        for (let j = i + 1; j < n; j++) {
          const o = l[j]; if ((g.m === CAI) !== (o.m === CAI) || g.b !== o.b || (g.m === TAB && o.m === TAB)) continue; const X = o.x - g.x; if (X > 0.74 || X < -0.74) continue; const Y = o.y - g.y, s = g.q + o.q, d2 = X * X + Y * Y; if (d2 >= s * s || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), f = (s - d) / d; if (g.m === TAB) { o.x += X * f * 0.5; o.y += Y * f * 0.5; o.toca = 1; } else if (o.m === TAB) { g.x -= X * f * 0.5; g.y -= Y * f * 0.5; g.toca = 1; } else { const w = f * (g.m === CAI && Math.min(g.y, o.y) < L.fimR + 0.3 ? 0.15 : 0.47); g.x -= X * w; g.y -= Y * w; o.x += X * w; o.y += Y * w; g.toca = o.toca = 1; }
          if (Y > d * 0.25) g.pe = 1; else if (-Y > d * 0.25) o.pe = 1;
        }
      }
      for (let i = 0; i < n; i++) if (l[i].m !== TAB) limita(l[i]);
    }
    for (let i = 0; i < n; i++) { // apoiado e quase parado fica parado: por isso o monte guarda a forma
      const g = l[i]; if (g.m === TAB) continue; const X = g.x - g.ax, Y = g.y - g.ay, w = Math.abs(X) + Math.abs(Y);
      if (g.pe && w < cai * 1.2) { g.x = g.ax; g.y = g.ay; } else { mexe = Math.max(mexe, w); if (g.toca) { g.ax += X * 0.06; g.ay += Y * 0.06; } g.r += clamp(X / Q, -0.2, 0.2); }
    }
    return mexe;
  }
  function graos(dt) {
    let rola = false; const puxa = 1 - Math.exp(-dt * 34), D = divisa(), m = L.C / 2;
    for (const p of st.tab.values()) { // no tabuleiro: vai para a casa, rolando
      const g = p.g[0], livre = 1; let X = p.lx + 0.5 + g.jx * livre, Y = (p.ly + 0.5) * L.r + 0.02; if (p.ly < D) { const e = L.haste + Q + 0.01; X = (p.ly < 0 ? p.prod === 0 : p.lx + 0.5 < m) ? Math.min(X, m - e) : Math.max(X, m + e); }
      g.bate += dt; if (g.bate < 0.3 && !p.via) Y -= 0.1 * Math.abs(Math.sin(g.bate * 16)) * (1 - g.bate / 0.3);
      const dx = (X - g.x) * puxa, dy = (Y - g.y) * puxa; g.x += dx; g.y += dy; g.r += dx / Q; g.ax = g.x; g.ay = g.y; if (Math.abs(dx) + Math.abs(dy) > 0.002) rola = true;
    }
    for (const b of [0, 1]) { const y = pisoDe(b, quantos(b)); st.piso[b] += (y - st.piso[b]) * Math.min(1, dt * 5); if (Math.abs(y - st.piso[b]) > 0.004) rola = true; }
    if (st.dormiu && !st.mov && !rola && st.sono > 0.5) return; // tudo assentado: não gasta nada
    const h = 1 / 90, t0 = performance.now(); st.sobra = Math.min(st.sobra + dt, h * 5); let mexe = 0, k = 0;
    while (st.sobra >= h) { st.sobra -= h; mexe = Math.max(mexe, passo(h)); k++; }
    if (k) { if (mexe < 0.004 && !st.mov && !rola) st.sono += dt; else st.sono = 0; st.dormiu = st.sono > 0.5; }
    st.custo += (performance.now() - t0 - st.custo) * 0.05;
  }
  // celular fraco: quadro arrastado por mais de um segundo liga o modo leve (menos respingo)
  function ritmo(dt) { if (document.hidden) return; st.lento = clamp(st.lento + (dt > 1 / 36 ? dt : -dt * 0.7), 0, 2); if (!st.leve && st.lento > 1.2) st.leve = true; }

  // ---------- filhote (rig do Santuário: um corpo por vez, deformado até o pescoço da próxima pose) ----------
  const Z = {}, rg = {};
  function moldaFilhote() { // já no maior tamanho de uso, com a sombra pintada: nenhum desfoque por quadro
    if (rg.pronto || !ok(im.colar)) return; const z = Math.min(1, 0.3 * (G.dpr || 2) * Math.max(1, G.W / 390));
    for (const k in im) {
      if (!/^(corpo|cauda|cab)-|^colar$/.test(k) || !ok(im[k])) continue; const i = im[k], f = /^corpo/.test(k) ? 14 : 0, c = tela((i.naturalWidth + f * 2) * z, (i.naturalHeight + f * 2) * z), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.scale(z, z);
      if (f) { q.shadowColor = 'rgba(20,6,0,.6)'; q.shadowBlur = f * z * 1.4; } q.drawImage(i, f, f); c.f = f; c.w = i.naturalWidth + f * 2; c.h = i.naturalHeight + f * 2; rg[k] = c;
      if (k === 'colar') { const d = q.getImageData(0, 0, c.width, c.height).data; let a = 1e9, b = 1e9, e = 0, g = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); g = Math.max(g, y); } c.q = [a, b, e - a + 1, g - b + 1]; }
    }
    rg.pronto = true; for (const k in rg) if (im[k]) delete im[k]; // os originais já podem sair da memória
    for (const n of CORPOS) if (!rg['corpo-' + n]) rg.pronto = false;
  }
  const zera = () => Object.assign(Z, { po: 'sentado', pa: 'sentado', k: 1, ex: 'neutra', ea: 'neutra', ke: 1, ox: 0, oy: 0, pul: 0, tr: 0, cf: 0, esp: 0, espA: 0, gira: 0, n0: null, nx: null, ny: 0, inc: 0, t: 0 });
  function ato() {
    const t = st.t;
    if (st.fase === 'venceu') { const c = st.tf % 1.5; return { ex: 'riso', po: c < 0.22 ? 'agachado' : c < 0.34 ? 'impulso' : c < 0.82 ? 'pulo' : c < 1 ? 'pouso' : 'sentado', pul: clamp((c - 0.34) / 0.5, 0, 1), ox: 0, oy: -0.4, cau: 3, vai: 0.13 }; }
    if (st.fase === 'perdeu' && st.motivo !== 'mistura') return { ex: 'incomodada', po: 'sentado', ox: 0.3, oy: 0.3, cau: 0.8 };
    if (st.mist < 3.6 || st.fase === 'perdeu') { const u = st.mist; return u < 0.28 ? { ex: 'surpresa', po: 'em-pe-frente', ox: 0.7, oy: 0, tr: 1, cau: 2 } : u < 2.2 ? { ex: 'eca', po: 'sentado', ox: -0.55, oy: 0.1, tr: u < 0.8 ? 0.7 : 0, cau: 1 } : { ex: 'nojinho', po: 'sentado', ox: 0.4, oy: 0.2, cau: 1 }; }
    if (perigo()) return { ex: 'surpresa', po: st.tp % 1.5 < 1.05 ? 'em-pe-frente' : 'sentado', ox: st.avisoB === 0 ? -1 : 1, oy: -0.8, tr: 0.35, cau: 3 };
    if (st.gosta > 0) { const u = 2 - st.gosta; return { ex: u < 1.2 ? 'riso' : 'animada', po: u > 0.25 && u < 0.8 ? 'pata' : 'sentado', esp: 1, ox: 0.8, oy: -0.3, cau: 2.2 }; }
    return { ex: t % 3 < 1.9 ? 'animada' : 'neutra', po: 'sentado', ox: t % 3 < 1.4 ? -0.7 : 0.8, oy: -0.7, cau: 1.4 };
  }
  function atoDerrota(u) { const c = u < 0.95 ? 0 : (u - 0.95) % 4.2 + 0.95; return { ex: u < 0.62 ? 'fechada' : u < 0.95 ? 'surpresa' : c < 2.2 ? 'incomodada' : c < 2.75 ? 'pre-espirro' : c < 3.1 ? 'espirro-atchim' : c < 3.7 ? 'pos-espirro' : 'riso', po: 'sentado', ox: c > 1.4 && c < 2.2 ? 0.5 : 0, oy: c > 2.2 && c < 2.75 ? -1 : 0.1, cau: 1 }; }
  function passoOnca(a, dt) {
    const f = 1 - Math.exp(-dt * 9); Z.t += dt;
    if (a.po !== Z.po) { const m = Z.k < 0.5 && Z.nx != null; Z.n0 = Z.nx != null ? [Z.nx, Z.ny, Z.inc] : null; if (!m) { Z.pa = Z.po; Z.espA = Z.esp; } Z.po = a.po; Z.esp = a.po === 'pata' && a.esp ? 1 : 0; Z.k = 0; }
    Z.k = Math.min(1, Z.k + dt / (a.vai || 0.26)); if (a.ex !== Z.ex) { Z.ea = Z.ex; Z.ex = a.ex; Z.ke = 0; } Z.ke = Math.min(1, Z.ke + dt / 0.13);
    Z.ox += (a.ox - Z.ox) * f; Z.oy += (a.oy - Z.oy) * f; Z.pul = a.pul || 0; Z.tr += ((a.tr || 0) - Z.tr) * Math.min(1, f * 2); Z.cf += dt * (a.cau || 1) * 2.2;
  }
  const geo = (n) => { const P = RIG.poses[n], e = P.escala, dx = 416 - P.pes[0] * e, dy = 786 - P.pes[1] * e; return { n, P, e, dx, dy, tx: dx + P.toco[0] * e, ty: dy + P.toco[1] * e }; };
  function corpo(c, A, esp) {
    const P = A.P; c.save(); if (esp) { c.translate(2 * A.tx, 0); c.scale(-1, 1); }
    const r = P.cauda && rg['cauda-' + P.cauda.arquivo]; if (r) { const C = RIG.caudas[P.cauda.arquivo], z = P.cauda.escala * A.e; c.save(); c.translate(A.dx + P.cauda.em[0] * A.e, A.dy + P.cauda.em[1] * A.e); c.rotate((9 * Math.sin(Z.cf) + (P.cauda.giro || 0)) * Math.PI / 180); c.scale(z, z); c.drawImage(r, -C.base[0], -C.base[1], r.w, r.h); c.restore(); }
    const i = rg['corpo-' + A.n]; if (i) c.drawImage(i, A.dx - i.f * A.e, A.dy - i.f * A.e, i.w * A.e, i.h * A.e); c.restore();
  }
  function rosto(c, ex) { // troca de cara com piscada: nunca duas caras ao mesmo tempo
    const pis = Z.t % 2.7 > 2.58 && !['riso', 'eca'].includes(ex), d = (n) => { const i = rg['cab-' + n]; if (i) c.drawImage(i, 0, 0, i.w, i.h); };
    if (Z.ke < 0.55 && Z.ea !== ex && ex !== 'surpresa' && ex !== 'espirro-atchim') return d('fechada'); if (!pis && ex === 'neutra' && Math.abs(Z.ox) > 0.45) return d(Z.ox > 0 ? 'olha-dir' : 'olha-esq'); d(pis ? 'fechada' : ex);
  }
  function onca(c, x, y, s, sujo) {
    if (!RIG || !rg['corpo-sentado']) return; const T = Z.t, A = geo(Z.pa), D = geo(Z.po), k = suave(Z.k), resp = Math.sin(T * 2.42), am = Math.sin(Z.k * Math.PI) * 0.13 - Math.sin(clamp((Z.k - 0.6) / 0.4, 0, 1) * Math.PI) * 0.05, sy = 1 + 0.012 * resp - am, sx = 1 - 0.004 * resp + am * 0.7, pl = Math.sin(clamp(Z.pul, 0, 1) * Math.PI);
    c.save(); c.translate(x, y); c.globalAlpha = 0.5 * (1 - pl * 0.6); c.fillStyle = '#0c0300'; c.beginPath(); c.ellipse(0, 0, 215 * s, 28 * s, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.translate(Math.sin(T * 66) * 2 * Z.tr * s * 5, -pl * (L && L.n === 320 ? 60 : 70) * s); c.rotate(Math.sin(T * 70) * 2.6 * Z.tr * Math.PI / 180); c.scale(s * sx, s * sy); c.translate(-416, -786);
    const n0 = Z.n0 || [A.tx, A.ty, A.P.inclinar], tx = mix(n0[0], D.tx, k), ty = mix(n0[1], D.ty, k), inc = mix(n0[2], D.P.inclinar, k); Z.nx = tx; Z.ny = ty; Z.inc = inc;
    const g = k < 0.5 ? A : D, v = (786 - ty) / (786 - g.ty), q0 = (tx - g.tx) / (786 - g.ty); c.save(); c.transform(1, 0, -q0, v, q0 * 786, 786 * (1 - v)); corpo(c, g, k < 0.5 ? Z.espA : Z.esp); c.restore();
    const cb = rg.colar, w = mix(A.P.colarLargura, D.P.colarLargura, k); if (cb) c.drawImage(cb, cb.q[0], cb.q[1], cb.q[2], cb.q[3], tx - w / 2, ty + 13, w, cb.q[3] * w / cb.q[2]);
    const h = RIG.cabeca, D2 = (n, X, Y, W, a) => { const i = im[n]; if (!ok(i)) return; const H = W * i.naturalHeight / i.naturalWidth, m = molde(n, W * s); if (!m) return; c.save(); c.translate(X, Y); c.rotate(a); c.drawImage(m, -W / 2, -H / 2, W, H); c.restore(); };
    c.save(); c.translate(tx, ty + h.acimaDoToco); c.scale(1 / sx, 1 / sy); c.rotate((Math.sin(T * 0.9) * 2.2 + Z.ox * 6 + inc + (Z.gira || 0)) * Math.PI / 180); c.translate(Z.ox * 8, -2 * resp + Z.oy * 10); c.scale(h.escala, h.escala); c.translate(-h.pescoco[0], -h.pescoco[1]); rosto(c, Z.ex);
    if (sujo > 0.02) { c.globalAlpha = sujo; D2('respingo-escorre', 150, 120, 150, 0.3); D2('respingo', 368, 250, 96, 1); D2('pipoca-molho', 275, 28, 120, -0.2); } c.restore();
    if (sujo > 0.02) { c.globalAlpha = sujo; D2('respingo-escorre', 470, 560, 150, -0.2); D2('respingo', 345, 640, 90, 2); } c.restore();
  }
  // figura parada para o cartão
  function retrato(ex, po) { if (!RIG || !rg['corpo-sentado']) return ''; const g = Object.assign({}, Z), c = tela(400, 400), q = c.getContext('2d'); zera(); Z.ex = Z.ea = ex; Z.po = Z.pa = po; Z.t = 0.4; onca(q, 200, 390, po === 'pulo' ? 0.45 : 0.55, 0); Object.assign(Z, g); return c.toDataURL('image/png'); }
  // convite: as duas caixas, cada uma com o seu produto
  function heroi() {
    const c = tela(620, 300), q = c.getContext('2d'); q.imageSmoothingQuality = 'high';
    [0, 1].forEach((b) => { const x = 10 + b * 305, w = 295, h = w * 149.92 / 172, y = 38, d = (n, X, Y, W, a) => { const i = im[n]; if (!ok(i)) return; q.save(); q.translate(x + X * w, y + Y * h); q.rotate(a || 0); q.drawImage(i, -W * w / 2, -W * w / 2 * i.naturalHeight / i.naturalWidth, W * w, W * w * i.naturalHeight / i.naturalWidth); q.restore(); };
      d('caixa-tras', 0.5, 0.5, 1); const n = b ? ['milho-1', 'milho-2'] : ['tomate-1', 'tomate-2']; [[0.27, 0.27, 0], [0.73, 0.27, 1], [0.5, 0.3, 1], [0.38, 0.12, 0], [0.63, 0.1, 1]].forEach(([X, Y, v], i) => d(n[v], X, Y, 0.27, (i - 2) * 0.35)); d('caixa-frente', 0.5, 0.5, 1); d(b ? 'selo-milho' : 'selo-tomate', 0.4984, 0.7043, b ? 0.24 : 0.26); });
    return c.toDataURL('image/webp', 0.92);
  }

  // ---------- quadro a quadro ----------
  let ultimoDt = 0;
  function update(dt) {
    if (!ativo() || !st || !L) return; st.t += dt; st.tf += dt; st.tp += dt; st.mist += dt; ultimoDt += dt; const s = G.state;
    anda(dt); graos(dt); ritmo(dt);
    for (const k of ['gosta', 'brasa', 'abala']) st[k] = Math.max(0, st[k] - dt); if (st.mist > 4 && st.fase === 'jogo') st.sujo = Math.max(0, st.sujo - dt * 0.7);
    for (const b of [0, 1]) { st.treme[b] = Math.max(0, st.treme[b] - dt * 2.4); st.pulsa[b] = Math.max(0, st.pulsa[b] - dt * 5); const alvo = st.certo[b] / G.level.celeiro.total[b]; if (st.anel[b] !== alvo) st.anel[b] = Math.abs(alvo - st.anel[b]) < 0.004 ? alvo : mix(st.anel[b], alvo, Math.min(1, dt * 10)); }
    if (st.boom) { st.boom.t += dt; if (st.boom.t > (st.boom.fim ? 9 : 0.75)) st.boom = null; }
    for (let i = st.po.length; i--;) { const o = st.po[i]; o.t += dt; if (o.t >= o.d) { st.po.splice(i, 1); continue; } o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.v * dt; }
    if (st.fase === 'venceu' && !G.calm() && st.chuva < 1.5) { const n = Math.floor(Math.min(1.5, st.tf) / 1.5 * (st.leve || G.LITE ? 30 : 60)); while (st.moedas < n) { const b = st.moedas++ & 1, c = L.cx[b], k = L.k; st.po.push({ i: 'moeda', x: c.x + c.w * (0.25 + 0.5 * Math.random()), y: c.y + c.h * 0.2, vx: (Math.random() - 0.5) * 190 * k, vy: -(300 + Math.random() * (L.n === 320 ? 260 : 420)) * k, g: 560 * k, t: 0, d: 2, w: (15 + Math.random() * 9) * k, r: 0, v: 0 }); } st.chuva = st.tf; }
    const e = G.calm() ? 0 : perigo() || st.brasa > 0 ? 1 : 0, B = st.brasa > 0 ? 'forte' : perigo() ? 'fraca' : ''; if (st.brasaN !== B && el) { st.brasaN = B; const o = el.querySelector('.ce-brasa'); o.className = 'ce-brasa ' + B; void e; }
    for (let x = 0; x < L.C; x++) { let y = L.R; for (let j = 0; j < L.R; j++) { const p = s.grid[j][x]; if (p && p.kind !== 'pebble') { y = j; break; } } y *= L.r; const v = st.vao[x]; st.vao[x] = Math.abs(y - v) < 0.01 ? y : v + (y - v) * Math.min(1, dt * 11); }
    // relógio: só anda quando a jogada é da pessoa; animação e janela aberta não gastam tempo
    if (st.relogio && st.fase === 'jogo' && !G.busy && !G.janela() && s.celeiro.tempo != null) { const antes = Math.ceil(s.celeiro.tempo), acabou = LR.celeiroTempo(s, dt); if (Math.ceil(s.celeiro.tempo) !== antes) paint(); if (acabou) { G.trava(); fim(false); } }
  }
  function grao(c, g) {
    const n = PROD[g.p.prod][g.f], w = LARG * L.cs * g.z, i = molde(n, w); if (!i) return; const x = L.ox + g.x * L.cs, y = L.oy + g.y * L.cs, z = i.height > i.width ? w / i.height : w / i.width, W = i.width * z, H = i.height * z;
    const s = sombra(n, w); c.save(); c.translate(x, y); if (s) { c.translate(L.k, 1.6 * L.k); c.rotate(g.r); c.drawImage(s, -W / 2, -H / 2, W, H); c.rotate(-g.r); c.translate(-L.k, -1.6 * L.k); } c.rotate(g.r); c.drawImage(i, -W / 2, -H / 2, W, H); c.restore();
  }
  function sombra(n, w) { const k = 'sombra' + n, c0 = cache.get(k); if (c0) return c0; const i = molde(n, w); if (!i) return null; const c = tela(i.width, i.height), q = c.getContext('2d'); q.drawImage(i, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgba(28,7,3,.42)'; q.fillRect(0, 0, c.width, c.height); cache.set(k, c); return c; }

  // a tela treme pouco e só na mistura; o fundo parado por baixo não deixa aparecer borda
  let tx = 0, ty = 0;
  function fundo(c) {
    if (!L || !atras || !st) return; const f = G.calm() ? 0 : st.abala > 0 ? 5 * (st.abala / 0.6) ** 2 * L.k : perigo() ? 0.7 * L.k : 0; tx = f * Math.sin(st.t * 71); ty = f * Math.cos(st.t * 83);
    if (f > 1) c.drawImage(atras, 0, 0, L.W, L.H); c.translate(tx, ty); c.drawImage(atras, 0, 0, L.W, L.H);
    if (st.fase === 'venceu') raios(c); if (!st.leve) atrasDosGraos(c);
  }
  // fileira de trás: cada produto deixa outro, escuro, na fresta ao lado. Fica atrás das joias e da madeira; é só volume, não conta porção
  function atrasDosGraos(c) {
    const { cs, ox, oy } = L, m = L.C / 2, e = L.haste + Q * 0.86, D = divisa() * L.r + 0.3, alto = L.D(L.M.cam['11-viga'][1] + 8);
    for (const g of st.gr) {
      if (g.m === CAI) continue; const l = g.f & 1 ? 1 : -1, n = PROD[g.p.prod][(g.f + 1) % 3], i = escuro(n, LARG * 0.86 * cs); if (!i) continue;
      let x = g.x + l * 0.4, y = g.y + 0.36; if (g.y < D) x = g.x < m ? Math.min(x, m - e) : Math.max(x, m + e); x = clamp(x, Q, L.C - Q); if (oy + (y - Q) * cs < alto) continue;
      const z = LARG * 0.86 * cs / Math.max(i.width, i.height), W = i.width * z, H = i.height * z; c.save(); c.translate(ox + x * cs, oy + y * cs); c.rotate(g.r + 1.1 * l); c.drawImage(i, -W / 2, -H / 2, W, H); c.restore();
    }
  }
  function escuro(n, w) { const k = 'escuro' + n, c0 = cache.get(k); if (c0) return c0; const i = molde(n, w); if (!i) return null; const c = tela(i.width, i.height), q = c.getContext('2d'); q.drawImage(i, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(40,10,2,.5)'; q.fillRect(0, 0, c.width, c.height); cache.set(k, c); return c; }
  function raios(c) {
    const r = L.M.raios, i = molde('raios-vitoria', 320); if (!i) return; const a = L.M.cam['2-deposito'], w = r.raio * L.k * 1.1; c.save(); c.beginPath(); c.rect(L.X(a[0]), L.Y(a[1]), a[2] * L.k, a[3] * L.k); c.clip(); c.globalAlpha = r.forca * Math.min(1, st.tf / 0.4); c.globalCompositeOperation = 'lighter';
    c.translate(L.X(r.x), L.Y(r.y)); c.rotate(G.calm() ? 0 : st.tf / r.voltaEmSegundos * Math.PI * 2); c.drawImage(i, -w, -w, w * 2, w * 2); c.restore();
  }
  // casas do tabuleiro: só debaixo das joias; onde a coluna abriu aparece o depósito
  function pedras(c) {
    if (!L || !st || !chaoCasas) return; const { cs, ox, oy, dpr, r, C } = L, alt = L.R * r;
    for (let x = 0; x < C; x++) { const v = st.vao[x]; if (v >= alt - 0.01) continue; const Y = v * cs * dpr, X = x * cs * dpr, w = Math.min(cs * dpr, chaoCasas.width - X); c.drawImage(chaoCasas, X, Y, w, chaoCasas.height - Y, ox + x * cs, oy + v * cs, cs, (alt - v) * cs); }
    c.strokeStyle = '#e9b64a'; c.lineWidth = 1.6 * L.k; c.lineJoin = 'round'; c.beginPath(); let abre = false;
    for (let x = 0; x < C; x++) { const y = oy + st.vao[x] * cs, a = ox + x * cs, cheio = st.vao[x] < alt - 0.01; if (cheio) { if (!abre) { c.moveTo(a, oy + alt * cs); abre = true; } c.lineTo(a, y); c.lineTo(a + cs, y); } if (abre && (!cheio || x === C - 1)) { c.lineTo(cheio ? a + cs : a, oy + alt * cs); abre = false; } } c.stroke();
  }
  const espreme = (c) => { if (!L) return; c.translate(0, L.oy); c.scale(1, L.r); c.translate(0, -L.oy); };
  // produtos soltos e, na frente deles, a madeira e a pedra
  function meio(c) {
    if (!L || !st || !moldura) return; const { cs, oy, W, H } = L, v = L.M.cam['11-viga'], alto = L.D(v[1] + v[3] * 0.45), pisos = [0, 1].map((b) => L.cx[b].topo + L.cx[b].alt * 0.39 + Q);
    c.save(); c.translate(tx, ty); c.save(); c.beginPath(); c.rect(0, alto, W, H); c.clip();
    for (const g of st.gr) if (oy + (g.y + Q) * cs > alto && (g.m !== CAI || g.y < pisos[g.b] + 0.1)) grao(c, g);
    c.restore(); c.drawImage(moldura, 0, 0, W, moldura.height / L.dpr); c.restore();
  }
  // por cima de tudo: frente das caixas, mistura, filhote e a cena da derrota
  function frente(c) {
    if (!L || !st || !atras) return; const viva = !G.calm(), lim = G.state.celeiro.limite, k = L.k, F = L.M.filhote; c.save(); c.translate(tx, ty);
    if (st.boom && !st.boom.fim) coroa(c, st.boom);
    for (const b of [0, 1]) {
      const q = L.cx[b], sx = viva ? Math.sin(st.t * 60) * st.treme[b] * 2.4 * k + (st.aviso && st.avisoB === b ? Math.sin(st.t * 48) * 1.1 * k : 0) : 0, x = q.x + sx, u = st.t % 0.45 / 0.45, p = viva ? 1.16 + 0.06 * Math.sin(u * Math.PI * 2) : 1.16; c.drawImage(frenteCaixa(b), x, q.y, q.w, q.h);
      poe(c, b ? 'selo-milho' : 'selo-tomate', x + q.sx, q.y + q.sy, q.sw * (1 + 0.14 * st.pulsa[b]));
      if (st.errado[b] === lim - 1 && !st.vencendo) for (const r of q.ru) { poe(c, 'rubi-halo', x + r[0], q.y + r[1], r[2] * 2.3 * p); poe(c, 'rubi-aceso', x + r[0], q.y + r[1], r[3] * p); }
    }
    for (const o of st.po) if (o.i !== 'moeda') { c.globalAlpha = 1 - (o.t / o.d) ** 4; poe(c, o.i, o.x, o.y, o.w, o.r); } c.globalAlpha = 1;
    const V = st.fase === 'venceu', dt = ultimoDt; ultimoDt = 0;
    if (!st.final) { passoOnca(ato(), dt); const j = st.desce += ((V ? 1 : 0) - st.desce) * Math.min(1, dt * 8), z = F.escala * k * mix(1, F.vitoria.escala, j); st.desvio += ((perigo() && st.mist > 3.6 ? F.perigo.desvioX * (st.avisoB === 0 ? -1 : 1) : 0) - st.desvio) * Math.min(1, dt * 8); onca(c, L.X(F.x) + st.desvio * k, L.Y(F.chao + F.vitoria.desce * j), z, st.sujo); }
    for (const o of st.po) if (o.i === 'moeda') { c.globalAlpha = Math.min(1, (o.d - o.t) * 4); const i = molde('moeda', o.w), w = o.w * Math.max(0.15, Math.abs(Math.cos(o.t * 7 + o.w))); if (i) c.drawImage(i, o.x - w / 2, o.y - o.w / 2, w, o.w); } c.globalAlpha = 1;
    c.restore(); if (st.final) derrota(c, st.tf - st.final, dt);
  }
  function coroa(c, b) { const q = L.cx[b.b], u = b.t, m = clamp(u / 0.18, 0, 1), z = m < 1 ? mix(0.3, 1.14, m) : mix(1.14, 1, clamp((u - 0.18) / 0.15, 0, 1)); c.globalAlpha = b.fim ? 1 : clamp((0.75 - u) / 0.25, 0, 1); poe(c, 'explosao-molho', q.x + q.w / 2, q.y + q.h * 0.12, q.w * 1.32 * b.z * z, 0); c.globalAlpha = 1; }
  // derrota por mistura: a montanha de pipoca com o filhote dentro
  function derrota(c, u, dt) {
    const { W, H, k, X, M } = L, d = M.derrota, Y = (v) => v * k, viva = !G.calm(), v = clamp(u / 0.3, 0, 1); if (!viva) u = Math.min(u + 1, 1.35);
    const g = c.createRadialGradient(W / 2, Y(M.h * 0.62), Y(M.h * 0.08), W / 2, Y(M.h * 0.62), Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(46,16,6,' + 0.72 * v + ')'); g.addColorStop(1, 'rgba(10,3,1,' + 0.9 * v + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const m = clamp(u / 0.22, 0, 1), z = m < 1 ? mix(0.3, 1.12, m) : mix(1.12, 1, clamp((u - 0.22) / 0.14, 0, 1)); poe(c, 'explosao-molho', X(d.coroa.x), Y(d.coroa.y), d.coroa.w * k * z);
    const sai = (n, t0) => { const q = clamp((u - t0) / 0.34, 0, 1), i = cena(n), a = M.cam[n]; if (q <= 0 || !ok(i)) return; const e = 1 - (1 - q) ** 3, s = Math.max(1, H / (M.h * k)); c.drawImage(i, X(a[0]), Y(a[1]) + (1 - e) * M.h * k * 0.45, a[2] * k, a[3] * k); if (s > 1.001) void s; };
    sai('14-monte-tras', 0.02);
    const f = d.filhote, s = f.escala * k, q = u < 0.5 ? 0 : 1 - Math.exp(-(u - 0.5) * 7) * Math.cos((u - 0.5) * 13), t = u < 0.95 ? 0 : (u - 0.95) % 4.2 + 0.95, at = t > 2.75 && t < 3.1 ? Math.sin((t - 2.75) / 0.35 * Math.PI) : 0, pre = t > 2.2 && t < 2.75 ? rampa(2.2, 2.75, t) : 0;
    if (t > 2.75 && t < 3.1 && !st.atchim) { st.atchim = true; G.Sound.play('pop'); } if (t < 1) st.atchim = false;
    if (q > 0) {
      const a = atoDerrota(u); a.tr = 0; passoOnca(a, dt); Z.gira = -pre * 7 + at * 12; const y = Y(f.chao) + (1 - q) * 450 * s - pre * 4 * k + at * 7 * k; onca(c, X(f.x), y, s, 1);
      const hy = Y(f.chao) - 786 * s * 0.595 - (L.n === 320 ? 48 : 62) * k + (1 - q) * 450 * s, vo = t > 2.8 ? t - 2.8 : 0, F = L.n === 320 ? 0.76 : 1; // chapéu de pipoca: voa no espirro
      if (vo < 1.1) [[-17, 4, 30, 0.4, 'pipoca'], [15, 0, 32, 2, 'pipoca-molho'], [0, -15, 34, 1, 'pipoca']].forEach(([x, b, w, r, n], i) => { c.globalAlpha = 1 - rampa(0.75, 1.1, vo); poe(c, n, X(f.x) + (x * F + ((i - 1) * 120 + 30) * vo) * k, hy + (b * F + (-210 - i * 30) * vo + 430 * vo * vo) * k, w * F * k, r + vo * 7); }); c.globalAlpha = 1;
    }
    sai('16-monte-frente', 0.12); if (H > (M.h + 1) * k) { c.fillStyle = '#2a0f04'; c.fillRect(0, M.h * k - 1, W, H); }
    for (const o of d.soltos) { const z = clamp((u - 0.45) / 0.2, 0, 1); if (z) poe(c, o.peca, X(o.x), Y(o.y) + (1 - z) * 40 * k, o.w * k * z, o.giro); }
  }

  // ---------- por cima da tela: contador, pausa, placa, faixa e brasa ----------
  function painel() {
    if (!el) {
      el = document.createElement('div'); el.id = 'cePanel';
      el.innerHTML = '<div class="ce-brasa"></div><div class="ce-placa" hidden><b></b><img alt="" src="' + P + 'aviso.webp"></div><div class="ce-mov"><i></i><b></b></div><button class="ce-pausa" type="button"><img alt="" src="' + BL + 'pausa.webp"></button><div class="bl-dica" role="img" hidden></div>';
      el.querySelector('.ce-pausa').onclick = () => { G.Sound.play('click'); G.openPause(); };
      document.addEventListener('pointerdown', (e) => { if (e.target && e.target.tagName === 'CANVAS') toque(); }, true);
    }
    const h = document.getElementById('hud'); if (el.parentNode !== h) h.appendChild(el); el.classList.toggle('lite', !!G.LITE); return el;
  }
  const pl = () => painel().querySelector('.ce-placa');
  function letra() { // uma linha; se não cabe, diminui até caber
    if (!el || !L) return; const o = el.querySelector('.ce-placa b'), t = L.M.placa.texto; let z = t.tamanho * L.k; regua.font = '800 ' + z + 'px ' + FONTE; const w = regua.measureText(o.textContent).width; if (w > t.larguraMaxima * L.k) z *= t.larguraMaxima * L.k / w; o.style.fontSize = z.toFixed(2) + 'px';
  }
  const regua = tela(1, 1).getContext('2d');
  function mostra(txt, cls) { const o = pl(); o.hidden = true; o.firstChild.textContent = txt; o.className = 'ce-placa ' + cls; letra(); void o.offsetWidth; o.hidden = false; o.setAttribute('role', 'status'); }
  function avisa(b) { if (st.aviso && st.avisoB === b) return; if (!st.aviso) { st.tp = 0; G.Sound.play('drum'); G.buzz(20); } st.aviso = true; st.avisoB = b; st.dica = false; mostra(T('warn'), b ? 'aviso milho' : 'aviso tomate'); }
  function esconde() { st.aviso = st.dica = false; pl().hidden = true; }
  function toque() { if (st && st.dica) { st.dica = false; pl().hidden = true; } }
  function faixa(txt) { const d = painel().querySelector('.bl-dica'); d.hidden = true; LRBalam.curva(d, txt); const p = d.querySelectorAll('textPath'), i = txt.indexOf('のポップ') + 1; if (i && p.length === 2) { p[0].textContent = txt.slice(0, i); p[1].textContent = txt.slice(i); } /* japonês: não parte a palavra */ void d.offsetWidth; d.hidden = false; }
  function paint() {
    if (!ativo() || !st) return; painel(); const s = G.state, seg = st.relogio ? Math.ceil(s.celeiro.tempo) : 0, txt = st.relogio ? Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0') : String(s.moves), m = el.querySelector('.ce-mov'), b = m.lastChild;
    if (b.textContent !== txt) { b.textContent = m.firstChild.textContent = txt; m.classList.toggle('tempo', st.relogio); m.classList.toggle('dois', txt.length === 2); m.classList.toggle('perigo', st.relogio ? seg <= 10 : s.moves <= CFG.aperto); if (m.animate && !G.calm() && !st.relogio) for (const o of m.children) o.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); }
    m.setAttribute('aria-label', txt + ' ' + T(st.relogio ? 'seconds' : 'moves')); el.querySelector('.ce-pausa').setAttribute('aria-label', T('pause'));
  }
  function reset() {
    serie = conta = 0; zera(); caixas = [null, null]; st = { t: 0, tf: 0, tp: 0, fase: 'jogo', relogio: G.level.celeiro.contador === 'tempo', gr: [], tab: new Map(), caixa: [0, 0], piso: [0, 0], anel: [0, 0], sono: 0, dormiu: false, sobra: 0, lento: 0, leve: !!G.LITE, custo: 0, vencendo: false, certo: [0, 0], errado: [0, 0], mov: null, po: [], vao: new Float32Array(CFG.grade.cols), treme: [0, 0], pulsa: [0, 0], gosta: 0, brasa: 0, abala: 0, mist: 99, sujo: 0, misturou: false, aviso: false, avisoB: 1, boom: null, dica: true, desce: 0, desvio: 0, chuva: 0, moedas: 0, som: 0, somErro: -1, brasaN: '' };
    L = mede(); { const s = G.state; for (let x = 0; x < L.C; x++) { let y = 0; while (y < L.R && (!s.grid[y][x] || s.grid[y][x].kind === 'pebble')) y++; st.vao[x] = y * L.r; } } for (const b of [0, 1]) st.piso[b] = pisoDe(b, 0); enchePocos();
    painel().querySelector('.bl-dica').hidden = true; el.querySelector('.ce-brasa').className = 'ce-brasa'; mostra(T('tip'), 'dica'); st.dica = true;
  }
  function onCede(ev) { G.Sound.play('rock'); st.abala = 0.3; for (const [x, y] of ev.cells) { const [X, Y] = casa(x, y); espalha(X, Y, 0, 1); } return G.wait(0.22); }

  // ---------- fim ----------
  async function fim(won) {
    const s = G.state, vivo = vivoEm(s), motivo = s.celeiro.perdeu || 'jogadas'; G.Ads.gameplay(false); G.finishRun(won ? 'win' : 'lose', won ? undefined : { reason: motivo === 'jogadas' ? 'moves' : motivo });
    const moedas = won ? premio() : 0; esconde(); // grava a vitória e as moedas antes da festa: fechar o app no meio não perde nem paga de novo
    if (won) {
      await G.wait(0.25); if (!vivo()) return;
      st.fase = 'venceu'; st.tf = 0; st.brasa = 0; st.sujo = 0; G.Sound.play('win'); G.Sound.play('announce'); G.buzz([30, 60, 30, 60, 90]); faixa(T('win')); if (!G.calm()) G.winBurst(G.LITE ? 20 : 40);
      for (let i = 0; i < 4; i++) { st.pulsa = [1, 1]; if (!G.calm()) salta(); G.Sound.play(i & 1 ? 'spark' : 'pebbles'); await G.wait(0.42); if (!vivo()) return; }
      await G.wait(1.1); if (!vivo()) return; el.querySelector('.bl-dica').hidden = true;
      const card = cartao(T('win'), s.celeiro.errado[0] + s.celeiro.errado[1] ? T('wintext') : T('clean'), retrato('riso', 'pulo'), moedas, B('next'), B('again'), sai, entra, true); if (moedas) voo(card, moedas); return;
    }
    st.fase = 'perdeu'; st.motivo = motivo; st.tf = 0;
    if (motivo !== 'mistura') { G.Sound.play('lose'); await G.wait(1); if (vivo()) cartao(T(motivo === 'tempo' ? 'notime' : 'nomoves'), T('missing'), retrato('incomodada', 'sentado'), 0, B('again'), B('leave'), entra, sai); return; }
    // a caixa estoura em pipoca; depois a montanha, a faixa e os botões
    const b = s.celeiro.errado[0] > s.celeiro.limite ? 0 : 1, c = L.cx[b]; st.mist = 0; st.brasa = 1.4; st.abala = 0.6; st.boom = { b, t: 0, z: 1 }; G.Sound.play('rock'); G.buzz([60, 40, 90]);
    let n = 0; for (const g of st.gr.slice().sort((p, q) => p.y - q.y)) if (g.m === CAI && g.b === b && n < 9) { n++; espalha(L.ox + g.x * L.cs, L.oy + g.y * L.cs, 0, 3, true); st.gr.splice(st.gr.indexOf(g), 1); } espalha(c.x + c.w / 2, c.y + c.h * 0.2, 14, 8, true);
    await G.wait(G.calm() ? 0.5 : 1.7); if (!vivo()) return; st.final = st.tf; st.brasa = 0; zera(); G.Sound.play('lose'); G.Sound.play('sand'); await G.wait(0.55); if (!vivo()) return; G.Sound.play('announce'); faixa(T('lose'));
    await G.wait(1.15); if (!vivo()) return; const card = cartao('', '', '', 0, B('again'), B('leave'), entra, sai); card.classList.add('ce-final'); card.setAttribute('aria-label', T('lose'));
  }
  const salta = () => { st.sono = 0; for (const g of st.gr) if (g.m === CAI && g.y < L.cx[g.b].topo + L.cx[g.b].alt * 0.45) { g.ay = g.y + 0.05 + 0.05 * acaso(g.x * 7 + st.t); g.ax = g.x - (acaso(g.y * 9 + st.t) - 0.5) * 0.04; } };
  // prêmio uma vez por oferta; repetir não paga
  function premio() { const n = marcas()[atual] >= 2 ? 0 : CFG.moedas; marca(atual, 2); if (n) { G.save.coins += n; G.homeGain.coins += n; } G.persist(); return n; }
  // as moedas saem da janela e entram no saldo, no alto da tela. Se a janela fechar antes, o que faltou voa na Home (homeGain)
  async function voo(card, n) {
    const el = document.createElement('div'), fim = G.save.coins, num = (v) => v.toLocaleString(G.lang()); let falta = n;
    el.className = 'bl-voo'; el.innerHTML = '<div class="bl-saldo"><img alt="" src="assets/ui-lr/moeda.webp"><b></b></div>'; document.body.appendChild(el); document.getElementById('cePanel').classList.add('some');
    const b = el.querySelector('b'), caixa = el.firstChild, vivo = () => card.isConnected && !document.getElementById('modal').hidden && card.querySelector('.bl-premio');
    b.textContent = num(fim - n);
    const chega = (q) => { q = Math.min(falta, q); falta -= q; G.homeGain.coins = Math.max(0, G.homeGain.coins - q); b.textContent = num(fim - falta); };
    const t = setInterval(() => { if (!vivo()) { clearInterval(t); el.remove(); document.getElementById('cePanel').classList.remove('some'); } }, 60);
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
  const htmlPremio = (n) => (n ? '<div class="bl-premio"><img alt="" src="assets/ui-lr/moeda.webp"><b>+' + n + '</b></div>' : '');
  function cartao(titulo, texto, img, moedas, sim, nao, aSim, aNao, voltaSim) { // a mesma moldura e os mesmos botões pintados do Resgate do Balam
    const card = G.openModal('<div class="bl-quadro"><h2>' + titulo + '</h2><img class="bl-heroi" alt="" src="' + img + '"><p>' + texto + '</p>' + htmlPremio(moedas) + '</div><div class="bl-bts"><button class="bl-sim" type="button">' + sim + '</button><button class="bl-nao" type="button">' + nao + '</button></div>');
    card.classList.add('bl-card', 'ce-card'); card.classList.toggle('sem-arte', !ok(im.painel)); card.querySelector(voltaSim ? '.bl-sim' : '.bl-nao').dataset.volta = '1';
    card.querySelector('.bl-sim').onclick = () => { G.Sound.play('click'); aSim(); }; card.querySelector('.bl-nao').onclick = () => { G.Sound.play('click'); aNao(); }; return card;
  }
  const joga = () => { G.closeModal(); G.wipe(() => G.startLevel(CFG.id)); }, carga = (p) => (typeof LRCarga === 'undefined' ? p : LRCarga.espera(p));
  let entrando = false; // sem internet e sem a arte guardada (só no site), o bônus não abre pela metade: avisa e deixa tentar de novo
  function semArte() { // nem a moldura do bônus está guardada: a janela pintada comum do jogo
    const c = G.openModal('<h2 class="plaque-title">' + T('title') + '</h2><div class="orn"><i></i></div><p>' + T('offline') + '</p><button class="btn big" type="button">' + B('skip') + '</button>'); const b = c.querySelector('button'); b.dataset.volta = '1';
    b.onclick = () => { G.Sound.play('click'); G.closeModal(); if (volta === 'mapa') G.wipe(G.openMap); };
  }
  function entra() {
    if (completo()) return joga(); if (entrando) return; entrando = true;
    carga(pronto()).then(() => { entrando = false; if (completo()) return joga(); if (!ok(im.painel)) return semArte(); cartao(T('title'), T('offline'), heroi(), 0, B('play'), B('skip'), entra, () => { G.closeModal(); if (volta === 'mapa') G.wipe(G.openMap); }); });
  }
  function sai() { G.abandonRun('map'); G.closeModal(); G.wipe(() => { if (volta === 'mapa') G.openMap(); else { G.openMenu(); G.openChallenges(); } }); }

  // convite depois de uma vitória: não gasta vida e aparece uma vez por oferta. Quem está adiantado recebe só a mais recente, sem fila
  const serve = (id, l) => Number.isInteger(id) && !LRBalam.CFG.semOferta(id) && !l.hard && !l.weekly && !l.boss && !/hard/.test(l.diff || '');
  function oferta(id) {
    if (!CFG.ativo || !serve(id, G.level || {})) return false;
    const k = posicao(Math.max(id, (G.save.unlocked || 1) - 1)), m = marcas(); if (k < 0 || Object.keys(m).some((v) => +v >= k)) return false;
    marca(k, 1); G.persist(); convida(k); return true;
  }
  function convida(k) {
    atual = k; volta = 'mapa'; extra = null; const onde = G.scene, p = leve(), abre = () => { if (G.scene !== onde) return; if (!ok(im.painel) || !ok(im['caixa-frente'])) { delete (G.save.areaProgress || {})['celeiro:' + k]; G.persist(); return G.wipe(G.openMap); } /* sem internet: o convite fica para a próxima vitória */ cartao(T('title'), T('offer'), heroi(), CFG.moedas, B('play'), B('skip'), entra, () => { G.closeModal(); G.wipe(G.openMap); }).classList.add('bl-convite'); };
    carga(p).then(abre);
  }
  // Desafios: a oferta recebida mais antiga que ainda não foi vencida; com todas vencidas, a última, só por diversão
  const daVez = () => { const m = marcas(), l = Object.keys(m).map(Number).sort((a, b) => a - b), k = l.find((v) => m[v] < 2); return k == null ? l[l.length - 1] : k; };
  const cartaoDesafio = () => (!CFG.ativo || daVez() == null ? '' : '<li class="chal chal-rescue chal-celeiro"><div class="chal-scene">' + [0, 1].map((b) => '<span class="ce-cx' + b + '">' + ['caixa-tras', PROD[b][0], PROD[b][1], 'caixa-frente', b ? 'selo-milho' : 'selo-tomate'].map((n) => '<img alt="" src="' + P + n + '.webp">').join('') + '</span>').join('') + '</div><div class="chal-txt"><b>' + T('title') + '</b><span>' + T('card') + '</span></div><div class="chal-foot"><small>' + G.T('rg.cardfoot') + '</small><button class="chal-go" type="button" data-celeiro="1">' + G.T('play') + '</button></div></li>');

  // dica de jogada: uma troca por quadro, para não segurar a tela
  let busca = null;
  function dica(s) {
    const t = performance.now(); if (!busca || busca.s !== s || t - busca.t > 400) busca = { s, l: LR.allMoves(s), i: 0, m: null };
    busca.t = t; if (busca.i < busca.l.length) { const mv = busca.l[busca.i++]; busca.m = LR.celeiroBest(s, busca.m ? [busca.m, mv] : [mv]); return null; }
    const m = busca.m; busca = null; return m;
  }
  // confere o desenho com o motor (testes): cada porção parada na casa certa, estoque e caixas iguais
  function confere() {
    const s = G.state, e = []; let n = 0;
    s.grid.forEach((l, y) => l.forEach((p, x) => { if (!p || p.kind !== 'pebble') return; n++; const q = st.tab.get(p.id); if (!q) e.push('sem desenho ' + p.id); else if (q.lx !== x || q.ly !== y || q.prod !== p.prod) e.push('fora do lugar ' + p.id); }));
    if (n !== st.tab.size) e.push('tabuleiro ' + n + '/' + st.tab.size);
    for (const b of [0, 1]) { const f = noPoco(b); if (f !== s.celeiro.estoque[b]) e.push('poço ' + b); if (st.certo[b] !== s.celeiro.certo[b] || st.errado[b] !== s.celeiro.errado[b]) e.push('placar ' + b); if (st.caixa[b] !== s.celeiro.certo[b] + s.celeiro.errado[b]) e.push('caixa ' + b); }
    return e;
  }
  const abre = (o) => { extra = o || null; volta = 'desafios'; const k = daVez(); atual = k == null ? 0 : k; entra(); };
  const nota = () => st && { fase: st.fase, mov: !!st.mov, certo: st.certo, errado: st.errado, L, oferta: atual, leve: st.leve, custo: +st.custo.toFixed(2), sono: +st.sono.toFixed(1), graos: st.gr.length, vencendo: st.vencendo, papel: Z.ex + '/' + Z.po, aviso: st.aviso, misturou: st.misturou };
  window.LRCeleiro = { CFG, get R() { return L ? L.r : 1; }, conecta, nivel, receita, faseDe, posicao, pronto, fit, reset, onCeleiro, onCede, paint, update, fundo, pedras, espreme, meio, frente, fim, dica, oferta, convida, cartao: cartaoDesafio, abre, entra, sai, confere, nota, grao: () => st.gr };
})();

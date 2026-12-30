/* Telas: Início, Oficina, Copa, Resultado e Prêmio. Nada pesado roda direto aqui: tudo o que demora passa pela fila do preparo.js. */
(() => {
  const D = PIAO_DADOS, S = PiaoSave.s, E = EFEITOS, SN = CENA.SN, app = document.getElementById('app'), G = ['anel', 'corpo', 'ponta'], ABAS = [...G, 'topo'], { min, max, round, hypot, sin, PI } = Math;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)'), sorte = a => a[Math.floor(Math.random() * a.length)], grava = PiaoSave.grava, partes = PiaoLuta.partes;
  const medidasTela = () => { const W = app.clientWidth, H = app.clientHeight; return { W, H, baixa: H < 700, d: PiaoLuta.dpr() }; };
  let tela = '', vez = 0, foco = ['anel', S.piao[0]], aberta = true, ultima = null, premios = [], ultimoFim = null, sorteado = null, tempo = 0;
  const q = s => app.querySelector(s), todos = s => app.querySelectorAll(s), nova = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const idTopo = k => G.find(g => D.pecas[g][k]) || 'topo', nome = k => D.topos[k] ? tTopo(k) : tPeca(k, 'nome'), idPeca = k => idTopo(k) + '-' + k, tipo = k => idTopo(k) === 'topo' ? t('topoCurto') : t(idTopo(k));
  const voltaBtn = a => `<button class="btn btn-icone" data-a="${a}" aria-label="${t('voltar')}">${ICO('voltar')}</button>`;

  function pinta(h, cl) { PiaoLuta.fechar(); clearTimeout(tempo); const minha = ++vez; tela = cl; app.innerHTML = `<section class="tela ${cl} ${cl === 'inicio' ? '' : 'calma'}">${h}</section>`; todos('canvas[data-p]').forEach(c => PREP.mini(c, c.dataset.p.split(','), 3)); return minha; }
  // cenário borrado atrás da Oficina, Copa e Resultado
  function fundo(minha) { const { W, H } = medidasTela(); PREP.bancada(W, H, 1).then(c => { if (minha !== vez) return; const f = q('.fundao'); f.width = c.width; f.height = c.height; f.getContext('2d').drawImage(c, 0, 0); f.classList.add('surge'); }); }

  /* ----- o que a próxima luta vai usar, em ordem: seu pião, rival, arena da luta, o resto ----- */
  const doCopa = i => { const r = D.copa[i]; return { quem: r.quem, piao: r.piao }; }, rivalVitrine = () => doCopa(min(S.copa, D.copa.length - 1));
  const sorteia = () => ({ quem: sorte(Object.keys(D.topos).filter(m => m !== S.topo)), piao: G.map(g => sorte(Object.keys(D.pecas[g]))) });
  const doGuia = () => ({ quem: S.topo === 'escudo' ? 'orbita' : 'escudo', piao: ['catavento', 'almofada', 'agulha'] });
  const chaveLuta = () => { const { W, H, d } = medidasTela(), g = PiaoLuta.geo(W, H); return { W, H, d, g, K: g.Rpx / 100 * d }; };
  function meu(p) { const { K } = chaveLuta(), ids = partes(S.piao, S.topo); PREP.cancela('ator|voce', [PREP.chaveAtor(ids, K, 'voce')]); return PREP.ator(ids, K, 'voce', p); }
  const dele = (r, p) => PREP.ator(partes(r.piao, r.quem), chaveLuta().K, 'rival', p);
  function adianta(r) { const { W, H, d, g, K } = chaveLuta(); meu(3); if (r) dele(r, 4); PREP.arena(W, H, g, d, 5); PiaoLuta.prepararTextos(K, 5.5); }
  const proximo = () => { if (!S.guia) return doGuia(); if (!sorteado || sorteado.quem === S.topo) sorteado = sorteia(); return sorteado; };

  /* ----- Início ----- */
  function inicio() {
    const { W, H, baixa, d } = medidasTela(), minha = pinta(`<div class="palco"></div>
      <div class="ui-entra"><div class="a topo" style="top:max(12px,env(safe-area-inset-top))"><a class="btn btn-icone" href="/mesa/" aria-label="Mesa">${ICO("voltar")}</a><button style="margin-left:auto" class="btn btn-icone" data-a="rever" aria-label="${t('guia')}">${ICO('ajuda')}</button><button class="btn btn-icone" data-a="abreAjustes" aria-label="${t('ajustes')}">${ICO('ajustes')}</button></div>
      <div class="a centro" style="top:${baixa ? 14 : 58}px"><h1 class="logo"><div class="placa">${t('tituloA')}<small>${t('tituloB')}</small></div></h1></div>
      <div class="a baixo" style="bottom:${baixa ? 12 : 22}px"><div class="seletor" role="group" aria-label="${t('nivel')}">${Object.keys(D.cpu).map(n => `<button class="aba ${n === S.nivel ? 'ativa' : ''}" data-a="nivel" data-v="${n}" aria-pressed="${n === S.nivel}">${t('nivel.' + n)}</button>`).join('')}</div>
      <button class="btn btn-principal" data-a="lutar">${ICO('lutar')}${t('lutar')}</button>
      <div class="tres"><button class="btn" data-a="copa">${ICO('copa')}${t('copa')}</button><button class="btn" data-a="oficina">${ICO('chave')}${t('oficina')}</button><button class="btn" data-a="treino">${ICO('alvo')}${t('treino')}</button></div></div></div>`, 'inicio');
    vitrine(minha, W, H, baixa, d); const r = proximo(); adianta(null); dele(r, 6); PREP.bancada(W, H, 7); setTimeout(() => PiaoLuta.aquecerCSS(), 120);
  }
  // vitrine: seu pião e o próximo rival da Copa trocam golpes
  async function vitrine(minha, W, H, baixa, d) {
    const g = { Rpx: min(PiaoLuta.raio(W), H * .225), cy: H * (baixa ? .43 : .45) }, r = rivalVitrine(), pa = meu(1), pb = dele(r, 2), ar = await PREP.arena(W, H, g, d, 0); if (minha !== vez) return;
    const v = nova(W * d, H * d), c = v.getContext('2d'), k = ar.k * d; q('.palco').replaceChildren(ar.fundo, v, ar.frente); q('.palco').classList.add('surge');
    const A = [await pa, null]; if (minha !== vez) return; pb.then(b => { A[1] = b; if (calmo.matches && minha === vez) quadro(performance.now()); }); A[0].reiniciar();
    const CASA = [[-6, 6], [46, 22]], n = hypot(52, 16), ux = 52 / n, uy = 16 / n; let ult = performance.now(), T = 0, bateu = false, foi = false, novoB = false;
    function quadro(agora) {
      if (minha !== vez) return; if (!calmo.matches) requestAnimationFrame(quadro); if (document.hidden) { ult = agora; return; } const dt = min(50, agora - ult); ult = agora; if (A[1] && !novoB) { A[1].reiniciar(); novoB = true; T = 0; }
      if (A[1]) T += dt; if (T > 2900) { T = 0; bateu = foi = false; }
      const ini = 900, bate = 1120, u = T < ini ? 0 : T < bate ? ((T - ini) / (bate - ini)) ** 2 : 1, volta = T < bate ? 0 : min(1, (T - bate) / 700), s = 1 - (1 - volta) ** 3;
      // recua na mira, avança até encostar e volta; o rival é empurrado e retorna
      const recuo = T < ini ? min(1, max(0, (T - 500) / 400)) * 14 : 14, avanca = -recuo + u * (14 + 26), eu = [CASA[0][0] + ux * avanca * (1 - s), CASA[0][1] + uy * avanca * (1 - s)], ele = [CASA[1][0] + ux * 14 * sin(volta * PI), CASA[1][1] + uy * 14 * sin(volta * PI)];
      if (T >= ini - 90 && !foi && A[1]) { foi = true; A[0].investir(ux, uy * SN); } if (T >= bate && !bateu && A[1]) { bateu = true; A[0].bater(true, ux, uy * SN, true); A[1].bater(true, -ux, -uy * SN, false); }
      const pt = p => ar.proj(...p).map(x => x * d), P = [pt(eu), pt(ele)], tr = A[0].tremor(), z = k * 1.15 / A[0].k; q('.palco').style.transform = tr[0] || tr[1] ? `translate(${tr[0].toFixed(1)}px,${tr[1].toFixed(1)}px)` : '';
      c.clearRect(0, H * d * .2, W * d, H * d * .6); if (T > ini && T < bate + 120 && A[1] && !calmo.matches) E.rastro(c, ...pt([CASA[0][0] - ux * 14, CASA[0][1] - uy * 14]), ...P[0], k * .8, 'voce');
      [0, 1].sort((a, b) => P[a][1] - P[b][1]).forEach(i => { const a = A[i]; if (!a) return; a.giro = 1; a.atualizar(calmo.matches ? 0 : dt); c.save(); c.translate(...P[i]); c.scale(z, z); a.desenhar(c, 0, 0); c.restore(); });
    }
    requestAnimationFrame(quadro);
  }

  /* ----- Ajustes (janela do Início e da pausa) ----- */
  function ajustes(el) {
    const linha = (c, ic, rot, ops) => `<div class="linha-ajuste"><span>${ICO(ic)}${rot}</span><div class="seletor" role="group" aria-label="${rot}">${ops.map(([v, s, x]) => `<button class="aba ${S[c] === v ? 'ativa' : ''}" data-a="ajuste" data-c="${c}" data-v="${v}" aria-pressed="${S[c] === v}" ${x ? `aria-label="${x}"` : ''}>${s}</button>`).join('')}</div></div>`, sn = [[true, t('sim')], [false, t('nao')]];
    el.innerHTML = linha('som', 'som', t('som'), sn) + linha('vibrar', 'vibrar', t('vibrar'), sn) + linha('lado', 'defesa', t('botaoDef'), [['esquerda', t('esq'), t('esquerda')], ['meio', t('meio')], ['direita', t('dir'), t('direita')]]);
  }
  function abreAjustes() { q('.tela').insertAdjacentHTML('beforeend', `<div class="camada" role="dialog" aria-label="${t('ajustes')}"><div class="veu" data-a="fechaJanela"></div><div class="painel janela"><div class="placa">${t('ajustes')}</div><div class="ajustes" style="display:grid;gap:12px;margin-top:6px"></div>${D.prototipo ? `<button class="btn" data-a="tudo">${ICO('cadeado')}${t(S.tudo ? 'liberarNada' : 'liberarTudo')}</button>` : ''}<button class="btn btn-principal" data-a="fechaJanela">${ICO('certo')}${t('fechar')}</button></div></div>`); ajustes(q('.ajustes')); }

  /* ----- Oficina ----- */
  const soma = p => [0, 1, 2, 3].map(i => max(0, min(5, 3 + p.reduce((s, k, g) => s + (k ? D.pecas[G[g]][k].medida[i] : 0), 0))));
  function medidas() { // blocos cheios = o que o pião tem; verde = o que a peça em foco soma; listrado = o que ela tira
    const i = G.indexOf(foco[0]), com = S.piao.slice(), sem = S.piao.slice(); if (i >= 0) { com[i] = foco[1]; sem[i] = null; } const a = soma(com), b = soma(sem);
    return ['ataque', 'defesa', 'folego', 'peso'].map((n, m) => `<div class="medida">${t(n)}<span role="img" aria-label="${t('media', { n: t(n), v: a[m] })}">${[1, 2, 3, 4, 5].map(x => `<i class="${x <= min(a[m], b[m]) ? 'on' : x <= a[m] ? 'mais' : x <= b[m] ? 'menos' : ''}"></i>`).join('')}</span></div>`).join('');
  }
  function gaveta() {
    const [g, k] = foco, ab = PiaoSave.abertas(), lista = Object.keys(g === 'topo' ? D.topos : D.pecas[g]), uso = g === 'topo' ? S.topo : S.piao[G.indexOf(g)], quem = PiaoSave.comoAbre(k);
    const frase = !ab.has(k) ? `${nome(k)}<em>${quem ? t('abreVencendo', { nome: tTopo(quem) }) : t('abreJogando')}</em>` : g === 'topo' ? t('soVisual') : `${tPeca(k, 'frase')}<em>${tPeca(k, 'preco')}</em>`;
    q('.gaveta').innerHTML = `<div class="seletor" role="tablist">${ABAS.map(x => `<button class="aba ${x === g ? 'ativa' : ''}" role="tab" aria-selected="${x === g}" data-a="aba" data-v="${x}">${x === 'topo' ? t('topoCurto') : t(x)}</button>`).join('')}</div>
      <div class="cartoes ${g === 'topo' ? 'seis' : ''}">${lista.map(p => `<button class="cartao ${p === uso ? 'ativo' : ''} ${ab.has(p) ? '' : 'fechado'} ${p === k && p !== uso ? 'foco' : ''}" data-a="peca" data-v="${p}" aria-pressed="${p === uso}" ${ab.has(p) ? '' : `aria-label="${nome(p)}, ${t('fechado')}"`}><canvas data-p="${g}-${p}"></canvas>${ab.has(p) ? '' : `<span class="cad">${ICO('cadeado')}</span>`}${nome(p)}${p === uso ? `<span class="marca">${ICO('certo')}</span>` : ''}</button>`).join('')}</div>
      <div class="frase" aria-live="polite">${frase}</div><div class="medidas">${medidas()}</div>
      <div class="acoes"><button class="btn btn-acao" data-a="surpresa">${ICO('surpresa')}<span>${t('surpresa')}</span></button><button class="btn btn-acao" data-a="testar">${ICO('alvo')}<span>${t('testar')}</span></button><button class="btn btn-principal" data-a="lutar">${ICO('lutar')}${t('lutar')}</button></div>`;
    q('.gaveta').querySelectorAll('canvas[data-p]').forEach(c => PREP.mini(c, [c.dataset.p], 2));
  }
  function oficina() {
    const { W, H } = medidasTela(), minha = pinta(`<canvas class="fundao"></canvas><canvas class="a toco"></canvas><div class="topo a">${voltaBtn('inicio')}<h1 class="placa" style="font-size:26px;padding:6px 20px">${t('oficina')}</h1><button class="btn btn-icone" data-a="rever" aria-label="${t('guia')}">${ICO('ajuda')}</button></div>
      <div class="bancada"><canvas class="cena"></canvas><div class="etqs"></div><span class="selo a seu" style="left:12px;top:8px">${t('seu')}</span><button class="btn a vira" data-a="vira" style="right:12px;bottom:4px;font-size:15px"></button></div><div class="painel gaveta"></div>`, 'oficina');
    gaveta(); fundo(minha); monta(0); const r = proximo(); adianta(null); dele(r, 6);
  }
  // mostra o pião aberto (peças empilhadas com etiqueta) ou montado; entre um e outro as peças viajam
  let visto = null, desenho = 0;
  async function monta(ms) {
    const minha = vez, meuDes = ++desenho, { d, baixa, W } = medidasTela(), b = q('.bancada'), r = b.getBoundingClientRect(), pai = app.getBoundingClientRect(), pw = r.width, ph = r.height, topoY = r.top - pai.top, ids = partes(S.piao, S.topo), abre = aberta, rpx = min(W * .25, ph * .36), base = a => ph * (a ? .97 : .76);
    q('.vira').innerHTML = abre ? ICO('juntar') + t('montar') : ICO('abrir') + t('abrir'); q('.seu').hidden = abre; q('.etqs').replaceChildren();
    const P = await PREP.faz(['bancada', ids.join(), pw, ph, abre, d].join('|'), 1, function* () {
      const un = function* (id, s, medir) { const o = { s, giro: id.startsWith('topo') ? 0 : VOX.GIRO, linha: max(2, s * .55) }; return medir ? yield* VOX.spriteG([id], { ...o, medir: 1 }) : yield* PREP.peca(id, s, o.giro, o.linha, true); }, pe = base(abre) * d, cx = pw * d / 2;
      if (abre) {
        const te = []; for (const id of ids) te.push(yield* un(id, 4, true)); const vao = (baixa ? 4 : 9) * d, s = min(4 * (pe + (baixa ? 4 : -8) * d - 3 * vao) / te.reduce((z, p) => z + p.h, 0), 4 * (pw - 180) * d / max(...te.map(p => p.w)));
        let y = pe; const pecas = []; for (const id of ids) { const sp = yield* un(id, s), w = sp.canvas.width, h = sp.canvas.height; y -= h; yield;
          // lê a borda no desenho sem contorno, que fica na memória comum: ler de volta da placa de vídeo trava a tela
          const li = max(2, s * .55), n = yield* VOX.spriteG([id], { s, giro: id.startsWith('topo') ? 0 : VOX.GIRO, contorno: false }), nw = n.canvas.width, meio = round(h * .56), px = n.canvas.getContext('2d').getImageData(0, max(0, min(n.canvas.height - 1, round(meio - sp.cy + n.cy))), nw, 1).data, esq = pecas.length % 2 === 0; let z = esq ? 0 : nw - 1; while (z >= 0 && z < nw && px[z * 4 + 3] < 128) z += esq ? 1 : -1; z += sp.cx - n.cx + (esq ? -li : li);
          pecas.push({ sp, x: cx, y: y + sp.cy, meio: (y + meio) / d, borda: (cx - sp.cx + z) / d, esq }); y -= vao; yield; }
        return { s, pecas };
      }
      const te = yield* VOX.piaoG(ids, { s: 4 }), foot = pe - 8 * d, s = min(4 * pw * d * .74 / te.canvas.width, 4 * (foot - 46 * d) / te.cy); yield; const sp = yield* VOX.piaoG(ids, { s }); let z = 0;
      const pecas = []; for (const id of ids) { const p = PECAS_VOXEL[id]; pecas.push({ sp: yield* un(id, s), x: cx, y: foot - z * s * Math.cos(VOX.CAM * PI / 180) }); z += p.camadas.length - (p.tipo === 'corpo' ? 1 : p.tipo === 'anel' ? 2 : 0); }
      return { s, pecas, junto: sp, foot, cx };
    });
    const tc = await PREP.toco(rpx, d, 1); if (minha !== vez || meuDes !== desenho) return;
    const te = q('.toco'); if (!te.dataset.ok) { const f = 1.5, w = tc.canvas.width * f, h = (tc.canvas.height + tc.desce) * f; te.width = w; te.height = h; te.dataset.ok = 1; te._cy = tc.cy + 2; PREP.poeToco(te.getContext('2d'), tc, w / 2, te._cy); te.style.cssText = `width:${w / d}px;height:${h / d}px;left:${(W - w / d) / 2}px;top:${topoY - te._cy / d}px`; te.classList.add('surge'); }
    const c = q('.cena'); if (c.width !== round(pw * d) || c.height !== round(ph * d)) { c.width = round(pw * d); c.height = round(ph * d); } const g = c.getContext('2d'), antes = visto && visto.vez === minha && ms && !calmo.matches ? visto : null, t0 = performance.now(); visto = { ...P, abre, vez: minha };
    const poeToco = y => { te.style.transform = `translateY(${y}px)`; };
    const fimAnim = () => { g.clearRect(0, 0, c.width, c.height); poeToco(base(abre)); if (P.junto) g.drawImage(P.junto.canvas, round(P.cx - P.junto.cx), round(P.foot - P.junto.cy)); else for (const p of P.pecas) g.drawImage(p.sp.canvas, round(p.x - p.sp.cx), round(p.y - p.sp.cy)); etiquetas(P, pw); c.dataset.ok = [ids.join(), abre].join('|'); };
    if (!antes || antes.abre === abre) return fimAnim();
    (function passo(agora) {
      if (minha !== vez || meuDes !== desenho) return; const u = min(1, max(0, (agora - t0) / ms)); if (u >= 1) return fimAnim(); const e = MOV.CURVAS.sai(u); poeToco(base(!abre) + (base(abre) - base(!abre)) * e);
      g.clearRect(0, 0, c.width, c.height); P.pecas.forEach((p, i) => { const a = antes.pecas[i], z = (a.s || antes.s) / P.s, f = z + (1 - z) * e, x = a.x + (p.x - a.x) * e, y = a.y + (p.y - a.y) * e; g.drawImage(p.sp.canvas, x - p.sp.cx * f, y - p.sp.cy * f, p.sp.canvas.width * f, p.sp.canvas.height * f); }); requestAnimationFrame(passo);
    })(t0);
  }
  function etiquetas(P, pw) { // a linha vai da etiqueta até a borda da peça
    if (P.junto) return; const cx = q('.etqs'), ks = [S.piao[2], S.piao[1], S.piao[0], S.topo];
    P.pecas.forEach((p, i) => { const e = document.createElement('button'); e.className = 'etq ' + (p.esq ? 'esq' : 'dir'); e.dataset.a = 'aba'; e.dataset.v = idTopo(ks[i]); e.innerHTML = tipo(ks[i]) + '<br><b>' + nome(ks[i]) + '</b>'; e.style.cssText = (p.esq ? 'left:10px' : 'right:10px') + `;top:${p.meio}px`; cx.appendChild(e); e.style.setProperty('--l', max(0, p.esq ? p.borda - 10 - e.offsetWidth + 2 : pw - 10 - e.offsetWidth - p.borda + 2) + 'px'); });
  }
  function trocou() { grava(); gaveta(); monta(0); clearTimeout(tempo); const m = vez; tempo = setTimeout(() => { if (m === vez) meu(3); }, 600); } // só prepara o pião da luta quando a pessoa para de mexer

  /* ----- Copa ----- */
  function copa() {
    const minha = pinta(`<canvas class="fundao"></canvas><div class="a topo">${voltaBtn('inicio')}<h1 class="placa" style="font-size:clamp(20px,7vw,28px);padding:6px 12px;white-space:nowrap">${t('tituloCopa')}</h1><span style="width:48px"></span></div>
      <div class="a lista">${D.copa.map((r, i) => { const v = i < S.copa, a = i === S.copa, m = `<canvas data-p="topo-${r.quem}"></canvas><span><b>${i + 1}. ${tTopo(r.quem)}</b><i>${v || a ? t('ensina.' + (i + 1)) : t('fechado')}</i></span>`;
        return v ? `<button class="painel adv" data-a="rival" data-v="${i}">${m}<span class="selo certo">${ICO('certo')} ${t('vencido')}</span></button>` : `<div class="painel adv ${a ? 'atual' : 'fechado'}">${m}${a ? `<button class="btn btn-principal" data-a="rival" data-v="${i}">${t('enfrentar')}</button>` : ICO('cadeado')}</div>`; }).join('')}</div>`, 'copa');
    fundo(minha); adianta(rivalVitrine());
  }

  /* ----- lutar ----- */
  function lutar(o) { ultima = o; clearTimeout(tempo); vez++; tela = 'luta'; PREP.cancela('mini|', []); PiaoLuta.abrir(app, { ...o, aoFim: P => fim(o, P), aoSair: o.volta === 'oficina' ? oficina : o.modo === 'copa' ? copa : inicio }); if (o.modo !== 'copa') sorteado = null; }
  const guia = volta => lutar({ modo: 'guia', volta, nivel: 'facil', estilo: 'padrao', rival: doGuia() });
  const rapida = () => S.guia ? lutar({ modo: 'rapida', nivel: S.nivel, estilo: 'padrao', rival: proximo() }) : guia();
  const contra = i => { const r = D.copa[i]; lutar({ modo: 'copa', i, nivel: r.nivel, estilo: r.estilo, rival: doCopa(i) }); };
  const treino = volta => lutar({ modo: 'treino', volta, nivel: 'facil', estilo: 'parado', rival: S.guia ? proximo() : sorteia() });

  /* ----- Resultado e Prêmio ----- */
  function fim(o, P) {
    const g = P.vence === 0, antes = PiaoSave.abertas(); S.lutas++; if (g) S.vitorias++; if (g && o.modo === 'copa' && o.i === S.copa) S.copa++; grava(); PiaoSom.tocar(g ? 'vitoria' : 'derrota');
    premios = [...PiaoSave.abertas()].filter(k => !antes.has(k)).sort((a, b) => !PiaoSave.comoAbre(a) - !PiaoSave.comoAbre(b)); ultimoFim = { o, P, g }; resultado(true);
  }
  const linhaRodada = (x, r) => x.vence < 0 ? t('foiEmpate') : x.como === 'tempo' ? t('fim.tempo') : x.vence === 0 ? t('foiRival', { nome: r, como: t('como_' + x.como) }) : t('foiVoce', { como: t('como_' + x.como) });
  function resultado(novo) {
    const { o, P, g } = ultimoFim, r = tTopo(o.rival.quem), { baixa } = medidasTela(), prox = g && o.modo === 'copa' && o.i < D.copa.length - 1, tem = premios.length > 0, casa = o.modo === 'copa' ? 'copa' : 'inicio';
    const minha = pinta(`<canvas class="fundao"></canvas><canvas class="a cenario"></canvas><canvas class="a peao"></canvas><div class="a centro" style="top:${baixa ? 22 : 62}px"><h1 class="placa" style="font-size:36px">${t(g ? 'venceu' : 'perdeu')}</h1></div>
      <div class="a baixo ${novo ? 'ui-entra' : ''}"><div class="painel rodadas">${P.rodadas.map((x, i) => `<div><span class="placar"><b class="${x.vence === 0 ? 'voce' : x.vence === 1 ? 'rival' : ''}"></b></span><b class="r">${t('rodadaFoi', { n: i + 1 })}</b><span>${linhaRodada(x, r)}</span></div>`).join('')}${o.modo === 'copa' && !g ? `<div class="frase">${t('dicaDe', { t: t('dica.' + (o.i + 1)) })}</div>` : ''}</div>
      ${tem ? `<button class="btn btn-principal" data-a="premio">${ICO('surpresa')}${t('verPremio')}</button>` : prox ? `<button class="btn btn-principal" data-a="rival" data-v="${o.i + 1}">${ICO('lutar')}${t('proximo')}</button>` : `<button class="btn btn-principal" data-a="denovo">${ICO('repetir')}${t('deNovo')}</button>`}
      <div class="dois">${tem || prox ? `<button class="btn" data-a="denovo">${ICO('repetir')}${t('curtoDeNovo')}</button>` : `<button class="btn" data-a="oficina">${ICO('chave')}${t('oficina')}</button>`}<button class="btn" data-a="${casa}">${ICO(casa)}${t(casa)}</button></div></div>`, 'resultado');
    fundo(minha); pedestal(minha, .43, g, novo, (s, d) => PREP.faz('conjunto|' + partes(S.piao, S.topo) + '|' + s.toFixed(2), 1, () => VOX.piaoG(partes(S.piao, S.topo), { s })), 4, g ? 0 : -.2); if (prox) dele(doCopa(o.i + 1), 4);
  }
  function premio() {
    const k = premios.shift(); if (!k) return resultado(); const { baixa } = medidasTela(), ehTopo = idTopo(k) === 'topo', id = idPeca(k); PiaoSom.tocar('perfeita');
    const minha = pinta(`<canvas class="fundao"></canvas><canvas class="a cenario"></canvas><canvas class="a peao"></canvas><div class="a centro" style="top:${baixa ? 30 : 70}px"><h1 class="placa" style="font-size:38px">${t(ehTopo ? 'topoNovo' : 'pecaNova')}</h1></div>
      <div class="a baixo ui-entra"><div class="painel premio"><span class="selo">${tipo(k)}</span><div class="t">${nome(k)}</div>${ehTopo ? `<div>${t('soVisual')}</div>` : `<div>${tPeca(k, 'frase')}</div><em>${tPeca(k, 'preco')}</em>`}</div>
      <button class="btn btn-principal" data-a="usar" data-v="${k}">${ICO('chave')}${t('verOficina')}</button><button class="btn" data-a="premio">${t('continua')}</button></div>`, 'premio');
    const an = id.startsWith('anel'); fundo(minha); pedestal(minha, .5, true, true, s => PREP.faz('solta|' + id + '|' + s.toFixed(2), 1, () => VOX.spriteG([id], { s: s * 1.15, giro: ehTopo ? 0 : VOX.GIRO, linha: s * .6, ...(an ? { incl: 46 } : {}) })), an ? 38 : 4, 0);
  }
  // raios, confete e toco; a peça pousa por cima
  async function pedestal(minha, onde, festa, entra, peca, sobe, torto) {
    const { W, H, d } = medidasTela(), cy = H * onde, s = min(W * d * .46 / 32, H * d * .2 / 26), pp = peca(s, d), tc = await PREP.toco(min(W * .3, H * .15), d, 1); if (minha !== vez) return;
    const c = q('.cenario'); c.width = W * d; c.height = H * d; c.style.cssText = 'left:0;top:0;width:100%;height:100%'; const f = c.getContext('2d');
    if (festa) { f.save(); f.translate(W * d / 2, (cy - 60) * d); f.fillStyle = 'rgba(255,184,31,.3)'; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; f.beginPath(); f.moveTo(0, 0); f.arc(0, 0, H * d * .42, a, a + .2); f.fill(); } f.restore();
      for (let i = 0; i < 46; i++) { const x = (i * 97) % W, y = 80 + (i * 53) % (H * .42); if (hypot(x - W / 2, (y - (cy - 45)) * 1.3) < W * .3) continue; f.fillStyle = ['#ffb81f', '#c23a26', '#1d66a8', '#2c6e2e', '#8d5cf0'][i % 5]; f.fillRect(x * d, y * d, 7 * d, (i % 2 ? 7 : 12) * d); } }
    PREP.poeToco(f, tc, W * d / 2, cy * d); c.classList.add('surge'); const sp = await pp; if (minha !== vez) return;
    const e = q('.peao'), w = sp.canvas.width, h = sp.canvas.height; e.width = w; e.height = h; e.getContext('2d').drawImage(sp.canvas, 0, 0); e.style.cssText = `width:${w / d}px;height:${h / d}px;left:${W / 2 - sp.cx / d}px;top:${cy - sobe - sp.cy / d}px;transform-origin:${sp.cx / d}px ${sp.cy / d}px;rotate:${torto}rad`; if (entra) e.classList.add('pousa'); e.dataset.ok = 1;
  }

  /* ----- toques ----- */
  const usa = (g, k) => { if (g === 'topo') S.topo = k; else S.piao[G.indexOf(g)] = k; }, usoDe = g => g === 'topo' ? S.topo : S.piao[G.indexOf(g)];
  const A = {
    inicio, oficina, copa, premio, abreAjustes, lutar: rapida, rever: () => guia(tela === 'oficina' ? 'oficina' : ''), treino: () => treino(''), testar: () => treino('oficina'), fechaJanela() { const c = q('.camada'); if (c) c.remove(); },
    denovo: () => lutar(ultima.modo === 'guia' ? { ...ultima, modo: 'rapida', volta: '' } : ultima), rival: b => contra(+b.dataset.v), nivel(b) { S.nivel = b.dataset.v; grava(); todos('[data-a=nivel]').forEach(x => { const s = x === b; x.classList.toggle('ativa', s); x.setAttribute('aria-pressed', s); }); },
    ajuste(b) { const c = b.dataset.c, v = b.dataset.v; S[c] = c === 'lado' ? v : v === 'true'; grava(); if (c === 'som' && !S.som) PiaoSom.desligar(); if (c === 'vibrar') PiaoSom.vibra(20); ajustes(b.closest('.ajustes')); const n = q(`[data-c="${c}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); },
    tudo() { S.tudo = !S.tudo; PiaoSave.sofecha(); foco = ['anel', S.piao[0]]; grava(); inicio(); }, vira() { aberta = !aberta; monta(420); }, aba(b) { const g = b.dataset.v; foco = [g, usoDe(g)]; gaveta(); },
    peca(b) { const k = b.dataset.v, g = foco[0]; foco = [g, k]; if (PiaoSave.abertas().has(k) && usoDe(g) !== k) { usa(g, k); trocou(); } else gaveta(); },
    usar(b) { const k = b.dataset.v, g = idTopo(k); usa(g, k); foco = [g, k]; grava(); oficina(); }, surpresa() { const ab = PiaoSave.abertas(); G.forEach((g, i) => { S.piao[i] = sorte(Object.keys(D.pecas[g]).filter(k => ab.has(k))); }); foco = [foco[0], usoDe(foco[0])]; trocou(); }
  };
  app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || !A[b.dataset.a]) return; PiaoSom.acordar(); PiaoSom.tocar('toque'); A[b.dataset.a](b); });
  // "Voltar" do aparelho ou Esc: fecha a janela; na luta pausa; nas outras telas volta. Devolve false quando já está no Início.
  function voltar() { if (q('.tela .camada')) { A.fechaJanela(); return true; } if (tela === 'luta') { const l = PiaoLuta.estado(); PiaoLuta.pausa(!l.pausado); return true; } if (tela === 'inicio') return false; if (tela === 'premio') resultado(); else inicio(); return true; }
  addEventListener('keydown', e => { if (e.key === 'Escape' && tela !== 'luta') voltar(); });
  document.addEventListener('gesturestart', e => e.preventDefault()); document.querySelector('#vire .aviso').textContent = t('vire');
  let w0 = app.clientWidth, h0 = app.clientHeight; addEventListener('resize', () => { if (app.clientWidth === w0 && app.clientHeight === h0) return; w0 = app.clientWidth; h0 = app.clientHeight; if (tela === 'premio' || tela === 'resultado') resultado(); else if (tela !== 'luta' && A[tela]) A[tela](); });
  window.PiaoApp = { ir: n => A[n](), lutar, ajustes, voltar, tela: () => tela };
  Promise.all([document.fonts.load('700 20px Jersey'), document.fonts.load('800 14px Nunito')]).catch(() => { }).then(() => { inicio(); });
})();

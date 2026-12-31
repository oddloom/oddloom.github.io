// Lost Relics Gameplay v3 — Itens 1, 2 e 3: Transicao de fase, Nova tela de vitoria e Cartao de item novo.
(function (root) {
  'use strict';

  const KAI_BODY = 'assets/santuario/mascote-2d/02-sprites-onca/corpo/corpo-em-pe-feliz.webp';
  const CONFETTI_LIST = Array.from({ length: 17 }, (_, i) => 'assets/v3/confete/confete_' + String(i + 1).padStart(2, '0') + '.png');
  const CONFETTI_SIZES = [28, 22, 24, 24, 23, 24, 28, 26, 22, 22, 24, 28, 24, 20, 26, 24, 23]; // nao ampliar demais sprites 26-37px
  const FIREWORKS = ['assets/v3/fogos_ouro.png', 'assets/v3/fogos_jade.png', 'assets/v3/fogos_vermelho.png'];

  const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('reduce-motion');

  // Pre-carregamento leve das artes de vitoria/transicao
  const preloaded = {};
  function preload(list) {
    for (const src of list) {
      if (preloaded[src]) continue;
      const im = new Image(); im.src = src; preloaded[src] = im;
    }
  }

  // Aulas automaticas: que mecanicas a fase usa. A chave e a mesma dos textos 'tut.*' (o que nao tem aula propria nao entra).
  function mechanicsOf(L) {
    const out = [], has = (re) => re.test((L.layout || []).join('')), add = (k, on) => { if (on && !out.includes(k)) out.push(k); };
    if (!L.noSquare) add('beetle', true); // o quadrado 2x2 so vale combinacao depois da abertura
    if (L.battle) add('battle', true);
    if (L.bossKind) add(L.bossKind, true); else if (L.scarab) add('boss', true);
    add('sand', has(/[sSwWG]/)); add('vine', has(/[vwW]/)); add('rock', has(/[rRT]/)); add('artifact', has(/a/));
    if (L.rk) { add('nest', has(/h/)); add('pillar', has(/[pP]/)); add('orb', has(/V/)); add('quartz', has(/[qQ]/)); add('fire', has(/f/)); }
    else add('gate', has(/[pgG]/));
    add('moss', has(/m/)); add('river', L.river); add('storm', L.storm); add('flood', L.flood); add('cavein', L.cavein);
    add('bomb', has(/b/) || L.bombSpawn); add('clock', L.clockSpawn); add('skull', has(/c/) || L.skullSpawn); add('keg', has(/k/));
    add('portal', L.portals && L.portals.length); add('dark', L.dark); add('mirror', L.mirror); add('spin', L.spin); add('cart', L.cart);
    add('thief', L.thief && !L.battle); add('puzzle', L.puzzle);
    for (const g of L.goals || []) { add('ritual', g.type === 'ritual'); add('nova', g.type === 'make' && g.special === 'nova'); }
    return out;
  }
  // { id da fase: [aulas que estreiam nela sem 'tut' proprio] }, lendo a trilha em ordem. Fases 1-3 tem aula guiada.
  function lessonTable(trail) {
    const taught = {}, table = {};
    for (const L of trail) {
      const novas = mechanicsOf(L).filter((k) => !taught[k] && k !== L.tut);
      if (L.id >= 4 && novas.length) table[L.id] = novas;
      novas.forEach((k) => { taught[k] = 1; });
      if (L.tut) taught[L.tut] = 1;
    }
    return table;
  }

  // Descobre se a fase >= 4 apresenta item/obstaculo/chefe novo para mostrar cartao no carregamento + pop-up curto.
  // opts.auto = aulas automaticas da fase (lessonTable). Devolve a 1a aula; as outras da mesma fase vao em .more
  function newItemInfo(L, opts) {
    if (!L || !Number.isInteger(L.id) || L.id < 4 || L.hard || L.weekly || L.rescue || L.run) return null;
    const save = opts.save || {};
    const seen = save.v3NewSeen || {};
    const main = L.tut || (L.battle ? 'battle' : null);
    // quem ja venceu a fase ja conhece a novidade dela: a aula automatica e so para a estreia
    const auto = save.stars && save.stars[L.id] ? [] : (opts.auto || []).filter((k) => k !== main && !(k === 'beetle' && save.beetleTut));
    // Fases de estreia ja tem tut definido; mostrar 1 vez por conta
    const keys = (main ? [main] : []).concat(auto).filter((k) => !seen[k]);
    if (!keys.length) return null;
    const list = keys.map((key) => itemInfo(L, key, opts));
    return Object.assign(list[0], { more: list.slice(1) });
  }
  function itemInfo(L, key, opts) {
    const T = opts.T;
    const titleKey = 'v3.item.' + key;
    const title = T(titleKey) !== titleKey ? T(titleKey) : T('v3.newItem');
    const tutKey = key === 'sand' && !/[SW]/.test((L.layout || []).join('')) ? 'tut.sand1' : 'tut.' + key; // sem areia escura na fase, nao fala dela
    const lines = (T(tutKey) !== tutKey ? T(tutKey) : T('v3.newItemTip')).split('|');
    if (L.weak && key === main4(L)) lines.unshift(T('weak.hint')); // a regra que mais muda o jogo vem primeiro
    const icon = (opts.iconOf && opts.iconOf(L, key)) || '';
    const formation = {
      line: { count: 4, special: 'lineH' },
      barrel: { count: 5, special: 'barrel' },
      idol: { count: 5, special: 'idol' },
      beetle: { count: 4, special: 'beetle', square: true },
    }[key] || null;
    return { key, title, desc: lines[0], lines, icon, formation };
  }
  const main4 = (L) => (L.battle ? null : L.tut);

  // Item 1: antes de cada fase da campanha (e da estreia de item nos outros modos), só uma arte do jogo
  // (o item novo aparece uma vez, no pop-up já no tabuleiro)
  // Só artes inéditas, feitas para esta tela: assets/prefase/, 9:16 (1080x1920 .webp). Lista vazia = sem tela antes da fase.
  // ARTE NOVA: pôr o arquivo em assets/prefase/ e o nome nesta lista (entra já no ciclo em andamento).
  // arte-02 (quetzal no templo) saiu da rotação a pedido do Moa; o arquivo continua na pasta.
  const ARTES = ['arte-01.webp', 'arte-03.webp', 'arte-04.webp', 'arte-05.webp', 'arte-06.webp', 'arte-07.webp', 'arte-08.webp', 'arte-09.webp'];
  // Sorteio em "saco": nenhuma se repete até saírem todas, e a primeira do ciclo novo não é a última que saiu.
  // Vale também depois de fechar o jogo (lr_arte_vistas, a última é a mais recente).
  let memoria = [], proxima = '';
  function vistas() {
    try { const v = JSON.parse(root.localStorage.getItem('lr_arte_vistas')); return Array.isArray(v) ? v : []; } catch (e) { return memoria; }
  }
  function sorteia() {
    if (ARTES.includes(proxima)) return proxima; // já escolhida e baixando
    const v = vistas();
    let livres = ARTES.filter((a) => !v.includes(a));
    if (!livres.length) livres = ARTES.filter((a) => ARTES.length < 2 || a !== v[v.length - 1]);
    return (proxima = livres[Math.floor(Math.random() * livres.length)]);
  }
  function marcaVista(nome) {
    let v = vistas().filter((a) => ARTES.includes(a));
    if (v.length >= ARTES.length) v = [];
    memoria = v.concat(nome);
    proxima = '';
    try { root.localStorage.setItem('lr_arte_vistas', JSON.stringify(memoria)); } catch (e) {}
  }
  // a arte é baixada e decodificada antes de a tela existir: sem isso aparecia um quadro preto só com o "toque para pular"
  const prontas = {};
  function carregaArte(nome) {
    if (typeof root.Image !== 'function' || !nome) return null;
    const src = 'assets/prefase/' + nome;
    let a = prontas[src];
    if (!a) {
      const im = new root.Image();
      im.src = src;
      a = prontas[src] = { im, ok: im.decode().then(() => true, () => { delete prontas[src]; return false; }) };
    }
    return a;
  }
  if (ARTES.length) carregaArte(sorteia()); // já deixa a primeira pronta
  // tentar de novo a mesma fase não repete a arte (vale também depois de fechar o jogo)
  function primeiraEntrada(id) {
    try {
      if (root.localStorage.getItem('lr_arte_fase') === String(id)) return false;
      root.localStorage.setItem('lr_arte_fase', String(id));
    } catch (e) {
      if (primeiraEntrada.id === id) return false;
    }
    primeiraEntrada.id = id;
    return true;
  }
  // opts.ready = carregamento da fase, que corre por trás da arte; opts.alive = a fase ainda é a mesma
  function showItemLoadingCard(info, opts) {
    if ((!info && !opts.campanha) || !ARTES.length || typeof document === 'undefined') return Promise.resolve();
    const T = opts.T;
    const alive = opts.alive || (() => true);
    let pronto = !opts.ready;
    const carga = Promise.resolve(opts.ready).then(() => { pronto = true; });
    const nome = sorteia();
    const arte = carregaArte(nome);
    if (!arte) return Promise.resolve();
    // rede ruim: se a arte não chegar logo, segue para a fase sem a tela, em vez de mostrar preto
    return Promise.race([arte.ok, new Promise((r) => setTimeout(r, opts.campanha ? 600 : 2500, false))]).then((ok) => ok && alive() && new Promise((resolve) => {
      marcaVista(nome);
      carregaArte(sorteia()); // e a da próxima vez
      const ovl = document.createElement('div');
      ovl.className = 'v3-load-ovl';
      ovl.setAttribute('role', 'status');
      ovl.innerHTML = '<img class="v3-load-logo" alt="Lost Relics" src="assets/ui-lr/carregamento/logo-branco.svg"><div class="v3-load-tap"></div>';
      arte.im.className = 'v3-load-arte';
      arte.im.alt = '';
      ovl.prepend(arte.im);
      document.body.appendChild(ovl);
      // enquanto carrega, mostra o andamento real; pronto, convida a tocar
      const tap = ovl.querySelector('.v3-load-tap');
      const legenda = () => { tap.textContent = pronto ? T('v3.tapSkip') : Math.round(Math.min(1, (opts.progresso && opts.progresso()) || 0) * 100) + '%'; };
      legenda();
      let done = false, tocou = false, passou = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(tMin); clearInterval(vigia);
        const seco = reduced() || document.documentElement.classList.contains('gfx-lite');
        ovl.classList.add('out');
        setTimeout(() => ovl.remove(), seco || !alive() ? 0 : 220);
        resolve(); // a fase monta por baixo enquanto a arte some
      };
      // sem espera obrigatória: toque pula assim que a fase está pronta; sem toque, segue sozinha após a passagem curta
      const segue = () => { if (pronto && (tocou || passou)) finish(); };
      const tMin = setTimeout(() => { passou = true; segue(); }, 1500);
      const vigia = setInterval(() => { if (!alive()) return finish(); legenda(); segue(); }, 100); // saiu da fase no meio
      const nasceu = Date.now();
      ovl.onclick = () => { if (Date.now() - nasceu < 250) return; tocou = true; segue(); }; // o toque do Jogar não conta
      carga.then(() => { if (!done) { legenda(); segue(); } });
    }));
  }

  // Arte em tela cheia toda vez que abre a Colheita ou o Mascote. Para trocar a arte, trocar o arquivo em assets/telas/.
  const TELAS = { colheita: 'assets/telas/colheita.webp', mascote: 'assets/telas/mascote.webp' };
  const telas = {};
  function carregaTela(qual) {
    if (typeof root.Image !== 'function') return null;
    let a = telas[qual];
    if (!a) {
      const im = new root.Image();
      im.src = TELAS[qual];
      a = telas[qual] = { im, ok: im.decode().then(() => true, () => { delete telas[qual]; return false; }) };
    }
    return a;
  }
  Object.keys(TELAS).forEach(carregaTela); // já deixa as duas prontas
  // a tela já abre por baixo; a arte cobre na hora e sai com toque ou sozinha
  function mostraTela(qual) {
    if (typeof document === 'undefined' || document.querySelector('.v3-load-ovl:not(.out)')) return;
    document.querySelectorAll('.v3-load-ovl.out').forEach(el => el.remove());
    const arte = carregaTela(qual);
    if (!arte) return;
    const ovl = document.createElement('div');
    ovl.className = 'v3-load-ovl v3-tela';
    ovl.dataset.tela = qual;
    ovl.setAttribute('role', 'status');
    ovl.innerHTML = '<img class="v3-load-logo" alt="Lost Relics" src="assets/ui-lr/carregamento/logo-branco.svg"><div class="v3-load-tap"></div>';
    document.body.appendChild(ovl);
    const nasceu = Date.now();
    let done = false, tSegue = 0;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(tFalha); clearTimeout(tSegue);
      const seco = reduced() || document.documentElement.classList.contains('gfx-lite');
      ovl.classList.add('out');
      // O WebView pode entregar o toque depois do último quadro, inclusive no modo Leve.
      if (seco) { ovl.style.animation = 'none'; ovl.style.opacity = '0'; }
      setTimeout(() => ovl.remove(), 450);
    };
    // se a arte não chegar ou falhar, a tela sai e o jogo segue
    const tFalha = setTimeout(finish, 2500);
    const consume = e => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
    for (const type of ['pointerdown','pointerup','pointercancel','pointermove','touchstart','touchcancel']) ovl.addEventListener(type, consume, { capture: true, passive: false });
    const skip = e => { consume(e); if (Date.now() - nasceu >= 250) finish(); };
    ovl.addEventListener('touchend', skip, { passive: false });
    ovl.onclick = skip; // o toque que abriu não conta
    arte.ok.then((ok) => {
      if (done) return;
      if (!ok) return finish();
      clearTimeout(tFalha);
      arte.im.className = 'v3-load-arte';
      arte.im.alt = '';
      ovl.prepend(arte.im);
      ovl.querySelector('.v3-load-tap').textContent = root.I18N ? root.I18N.t('v3.tapSkip') : '';
      tSegue = setTimeout(finish, 1500);
    });
  }

  // Item 3: Pop-up curto de item novo (da F4 em diante, fecha com 1 toque, nao trava jogada)
  function showNewItemPopup(info, opts) {
    if (!info || typeof document === 'undefined') return;
    const T = opts.T;
    const old = document.querySelector('.v3-new-pop'); if (old) old.remove();
    const pop = document.createElement('div');
    pop.className = 'v3-new-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', info.title);
    pop.innerHTML =
      '<div class="v3-new-pop-card">' +
        '<h3 class="lr-faixa lr-faixa-svg" aria-label="' + T('v3.newItem') + '"><svg viewBox="0 0 480 158" aria-hidden="true"><defs><path id="popFaixaArc" d="M52 111 Q240 41 428 111"/></defs><text class="lr-faixa-txt" font-size="52" text-anchor="middle"><textPath href="#popFaixaArc" startOffset="50%">' + T('v3.newItem') + '</textPath></text></svg></h3>' +
        (info.title === T('v3.newItem') ? '' : '<h4>' + info.title + '</h4>') +
        (info.icon ? '<img class="' + (/^(river|flood)$/.test(info.key) ? 'v3-agua' : '') + '" alt="" src="' + info.icon + '">' : '') +
        (info.lines && info.lines.length > 1 ? '<ul>' + info.lines.map((t) => '<li>' + t + '</li>').join('') + '</ul>' : '<p>' + info.desc + '</p>') +
        '<small>' + T('v3.tapClose') + '</small>' +
      '</div>';
    document.body.appendChild(pop);
    if (root.LRFitFaixa) root.LRFitFaixa(pop.querySelector('.lr-faixa-svg'));
    const born = Date.now(); // toque duplo nao engole a aula seguinte
    const close = () => { if (!pop.isConnected || Date.now() - born < 250) return; pop.remove(); if (opts.onClose) opts.onClose(); };
    pop.onclick = close;
  }

  // Item 1: Sequencia visual de entrada da fase (cenario -> topo -> borda -> joias -> barra -> pulso metas)
  function runBoardEntrance(els) {
    if (reduced() || typeof document === 'undefined') return;
    const hud = els.hud, bar = els.bar, goals = els.goals;
    if (hud) {
      hud.classList.remove('v3-hud-enter');
      setTimeout(() => { if (hud && !hud.hidden) hud.classList.add('v3-hud-enter'); }, 150);
    }
    if (bar) {
      bar.classList.remove('v3-bar-enter');
      setTimeout(() => { if (bar && !bar.hidden) {
        bar.addEventListener('animationend', function finish(e) {
          if (e.animationName !== 'v3BarRise') return;
          bar.removeEventListener('animationend', finish);
          bar.classList.remove('v3-bar-enter');
        });
        bar.classList.add('v3-bar-enter');
      } }, 500);
    }
    if (goals) {
      goals.classList.remove('v3-goals-pulse');
      setTimeout(() => { if (goals) goals.classList.add('v3-goals-pulse'); }, 800);
    }
  }

  // Item 1: Pop-up curto de progresso da area ao voltar ao mapa
  function showAreaProgressPopup(opts) {
    if (!opts || typeof document === 'undefined') return;
    const old = document.querySelector('.v3-area-pop'); if (old) old.remove();
    const pct = Math.min(100, Math.round((opts.done / Math.max(1, opts.total)) * 100));
    const el = document.createElement('div');
    el.className = 'v3-area-pop';
    el.addEventListener('animationend', () => { el.style.animation = 'none'; }, { once:true });
    el.setAttribute('role', 'status');
    el.innerHTML =
      '<div class="v3-area-pop-row">' +
        '<img alt="" src="assets/v3/bau_fechado.png">' +
        '<div style="flex:1;text-align:left">' +
          '<b style="font-size:14px;color:#ffe38e;display:block">' + opts.title + '</b>' +
          '<span style="font-size:12px">' + opts.subtitle + ' (' + opts.done + '/' + opts.total + ')</span>' +
          '<div class="v3-area-bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    // item 7: nunca cobre a faixa do topo; com a Corrida do Sol na tela, desce para baixo dela, entre as colunas
    const strip = document.getElementById('v3EvBar'), sr = strip && !strip.hidden && strip.getBoundingClientRect();
    if (sr && sr.height > 0) { el.classList.add('sob-faixa'); el.style.setProperty('top', Math.round(sr.bottom + 8) + 'px', 'important'); }
    const rm = () => { if (!el.isConnected) return; el.remove(); if (opts.onClose) opts.onClose(); };
    el.onclick = rm;
    setTimeout(rm, 3200);
  }

  // Item 2: Nova tela de vitoria v3 (substitui vitoria do v1; derrota do v1 permanece)
  function playWinV3(o) {
    preload([
      'assets/v3/vitoria_parapeito.png',
      'assets/v3/vitoria_placa_logo.png',
      'assets/v3/vitoria_concha_esq.png',
      'assets/v3/vitoria_concha_dir.png',
      'assets/v3/vitoria_raios_sol.png',
      'assets/v3/vitoria_pedestal.png',
      'assets/v3/bau_fechado.png',
      'assets/v3/bau_aberto.png',
      'assets/v3/placa_recompensa.png',
      'assets/v3/botao_verde_largo.png',
      KAI_BODY,
      ...FIREWORKS,
    ]);
    const T = o.T;
    const fmt = o.fmt || ((n) => String(Math.round(+n || 0)));
    const quiet = reduced();
    const movesLeft = o.movesLeft | 0;
    const wordKey = movesLeft >= 10 ? 'v3.win.legendary' : movesLeft >= 6 ? 'v3.win.marvelous' : movesLeft >= 3 ? 'v3.win.incredible' : '';

    return new Promise((resolve) => {
      const old = document.getElementById('winV3'); if (old) old.remove();
      const el = document.createElement('div');
      el.id = 'winV3';
      el.innerHTML =
        '<div class="wv3-dim"></div>' +
        '<div class="wv3-fireworks" aria-hidden="true"></div>' +
        '<div class="wv3-confetti" aria-hidden="true"></div>' +
        '<div class="wv3-stage">' +
          (wordKey ? '<div class="wv3-word">' + T(wordKey) + '</div>' : '') +
          '<div class="wv3-banner-wrap">' +
            '<div class="wv3-plaque-box">' +
              '<img class="wv3-conch l" alt="" src="assets/v3/vitoria_concha_esq.png">' +
              '<img class="wv3-conch r" alt="" src="assets/v3/vitoria_concha_dir.png">' +
              '<img class="wv3-plaque" alt="" src="assets/v3/vitoria_placa_logo.png">' +
              '<svg class="wv3-logo-svg" viewBox="-2 -2 324 232" aria-label="Lost Relics"><use href="#lrcM"/><use href="#lrcF"/></svg>' +
            '</div>' +
          '</div>' +
          '<img class="wv3-parapet" alt="" src="assets/v3/vitoria_parapeito.png">' +
        '</div>';
      document.body.appendChild(el);
      window.LRMedicao?.mudou();

      const timers = [];
      const later = (fn, ms) => timers.push(setTimeout(fn, ms));
      const clearAll = () => { timers.forEach(clearTimeout); timers.length = 0; };
      let inReward = false, finished = false, canSkip = false;

      if (o.sound) later(() => o.sound('conch'), 220);

      // Fogos atras da placa (6 normal, 2 em reduzir movimento), variando rotacao e flip horizontal
      const fwBox = el.querySelector('.wv3-fireworks');
      const fwCount = quiet ? 2 : 6;
      const fwSpots = [
        [20, 26], [80, 24], [32, 18], [68, 20], [18, 42], [82, 40],
      ];
      for (let i = 0; i < fwCount; i++) {
        later(() => {
          if (inReward || !el.isConnected) return;
          const img = document.createElement('img');
          img.className = 'wv3-fw';
          img.alt = '';
          img.src = FIREWORKS[i % FIREWORKS.length];
          const [px, py] = fwSpots[i % fwSpots.length];
          const rot = ((i * 47 + 15) % 90) - 45;
          const flip = i % 2 === 0 ? 1 : -1;
          img.style.cssText = 'left:' + px + '%;top:' + py + '%;--r:' + rot + 'deg;--fx:' + flip;
          fwBox.appendChild(img);
          setTimeout(() => img.remove(), 950);
        }, 320 + i * 180);
      }

      // Confete (60 particulas, 0 em reduzir movimento; mantem sprites 26-37px sem ampliar demais)
      const cfBox = el.querySelector('.wv3-confetti');
      if (!quiet) {
        for (let i = 0; i < 60; i++) {
          const idx = i % CONFETTI_LIST.length;
          const img = document.createElement('img');
          img.className = 'wv3-cf';
          img.alt = '';
          img.src = CONFETTI_LIST[idx];
          const sz = Math.round(CONFETTI_SIZES[idx] * (0.72 + (i % 5) * 0.08));
          const left = (i * 1.65 + (i % 7) * 3) % 96 + 2;
          const dx = ((i % 9) - 4) * 18;
          const rot = (i % 2 ? 1 : -1) * (240 + (i % 5) * 90);
          const dur = (1.65 + (i % 6) * 0.14).toFixed(2);
          const dl = ((i % 12) * 0.09).toFixed(2);
          img.style.cssText = 'left:' + left + '%;width:' + sz + 'px;height:' + sz + 'px;--dx:' + dx + 'px;--rot:' + rot + 'deg;--dur:' + dur + 's;--dl:' + dl + 's';
          cfBox.appendChild(img);
        }
      }

      function openReward() {
        if (inReward || finished || !el.isConnected) return;
        inReward = true;
        clearAll();
        const rw = document.createElement('div');
        rw.className = 'wv3-reward';
        el.classList.add('no-premio'); // palavra, placa e "toque para pular" saem: não aparecem atrás do prêmio
        rw.innerHTML =
          '<h2 class="wv3-reward-title">' + T('gem.win') + '</h2>' +
          '<div class="wv3-hero">' +
            '<img class="wv3-rays" alt="" src="assets/v3/vitoria_raios_sol.png">' +
            '<img class="wv3-pedestal" alt="" src="assets/v3/vitoria_pedestal.png">' +
            '<img class="wv3-chest" id="wv3Chest" alt="" src="assets/v3/bau_fechado.png">' +
          '</div>' +
          (o.blueGot > 0
            ? '<div class="wv3-diamond-plaque" role="status" aria-label="' + T('blue.name') + ' +' + fmt(o.blueGot) + '"><b id="mBlueGot">+' + fmt(o.blueGot) + '</b></div>'
            : '') +
          (o.coinsGot > 0
            ? '<div class="wv3-coins-row"><img alt="" src="' + o.coinImg + '"><span>+' + fmt(o.coinsGot) + '</span></div>'
            : '') +
          '<button type="button" class="v3-btn-green wv3-continue" id="btnWinContinue">' + T('v3.continue') + '</button>';
        el.appendChild(rw);

        // Anima o bau abrindo + rosto v7 de vitoria do Kai
        const chest = rw.querySelector('#wv3Chest');
        setTimeout(() => {
          if (!chest.isConnected) return;
          chest.src = 'assets/v3/bau_aberto.png';
          chest.classList.add('open');
          if (o.sound) o.sound('chest');
        }, quiet ? 60 : 320);



        const btn = rw.querySelector('#btnWinContinue');
        btn.onclick = (ev) => {
          ev.stopPropagation();
          if (finished) return;
          finished = true;
          clearAll();
          if (o.sound) o.sound('click');
          el.remove();
          resolve();
          window.LRMedicao?.mudou();
        };
      }

      // Toque em qualquer lugar a partir de 1 s pula para a tela de recompensa
      later(() => {
        if (inReward || !el.isConnected) return;
        canSkip = true;
        const hint = document.createElement('div');
        hint.className = 'wv3-skip-hint';
        hint.textContent = T('v3.tapSkip');
        el.appendChild(hint);
      }, 1000);

      el.onclick = () => { if (canSkip && !inReward) openReward(); };

      // Auto-avanca para a tela de recompensa apos ~2.6s (sem jogadas) ou ~3.2s (com palavra)
      later(openReward, quiet ? 900 : (wordKey ? 3000 : 2500));
    });
  }

  function closeWinV3() {
    const el = document.getElementById('winV3');
    if (el) { el.remove(); window.LRMedicao?.mudou(); }
  }

  root.LRV3 = {
    KAI_BODY,
    mechanicsOf,
    lessonTable,
    newItemInfo,
    showItemLoadingCard,
    primeiraEntrada,
    mostraTela,
    showNewItemPopup,
    runBoardEntrance,
    showAreaProgressPopup,
    playWinV3,
    closeWinV3,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LRV3;
})(typeof window !== 'undefined' ? window : globalThis);

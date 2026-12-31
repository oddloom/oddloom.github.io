// Vitória v4 (pedido do Moa): fundo próprio 100% opaco, relíquia no pedestal e recompensas voando até o saldo.
// Carrega depois do v3-vitoria.js e troca só a playWinV3/closeWinV3. Mantém #winV3 e #btnWinContinue (botão voltar do Android).
(function (root) {
  'use strict';
  const LRV3 = root.LRV3;
  if (!LRV3 || typeof document === 'undefined') return;

  const V3 = 'assets/v3/', V4 = 'assets/v3/vitoria4/', LR = 'assets/ui-lr/', LIDDIR = 'assets/v3/bau-area/';
  // quadros da tampa (folha 6x5, passo de 4 graus): os mesmos do bau da area
  const LID = { w: 585, h: 345, cols: 6, count: 30, step: 4, open: 104 };
  const ART = {
    bg: 'assets/carregamento/carregamento-por-do-sol.webp',
    base: V4 + 'base-pedra.webp', plaque: V4 + 'placa-logo.webp',
    conchL: V3 + 'vitoria_concha_esq.png', conchR: V3 + 'vitoria_concha_dir.png',
    pedestal: V4 + 'pedestal.webp', lid: LIDDIR + 'tampa.webp', front: LIDDIR + 'base.webp',
    heap: V4 + 'tesouro.webp', heapCoins: V4 + 'tesouro-moedas.webp', light: V4 + 'luz.webp',
    rays: V3 + 'vitoria_raios_sol.png', btn: V3 + 'botao_verde_largo.png',
    ribbon: V4 + 'titulo.webp',
    torch: V4 + 'tocha.webp', garland: V4 + 'bandeirolas.webp',
    plate: LR + 'placa-ouro.webp', blue: 'assets/inicio/diamante-azul.webp', coin: LR + 'moeda.webp',
  };
  const FIREWORKS = [V3 + 'fogos_ouro.png', V3 + 'fogos_jade.png', V3 + 'fogos_vermelho.png'];
  const CONFETTI = [];
  for (let i = 1; i <= 17; i++) CONFETTI.push(V3 + 'confete/confete_' + String(i).padStart(2, '0') + '.png');

  const cache = new Map();
  const img = (src) => {
    let im = cache.get(src);
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; cache.set(src, im); }
    return im;
  };
  let preloaded = false;
  function preload() {
    if (preloaded) return;
    preloaded = true;
    Object.values(ART).concat(FIREWORKS, CONFETTI).forEach(img);
  }
  // As molduras também são usadas via CSS. Antecipar antes das partículas.
  const loaded = (im) => im.complete && im.naturalWidth > 0;
  function decode(im) {
    if (im.decode) return im.decode().catch(() => {});
    if (im.complete) return Promise.resolve();
    return new Promise((resolve) => {
      im.addEventListener('load', resolve, { once: true });
      im.addEventListener('error', resolve, { once: true });
    });
  }
  // A arte principal é pedida quando a fase abre (game.js), com prioridade alta, e não no boot:
  // em rede lenta os pedidos do boot ficavam na fila atrás do jogo e a vitória abria sem a arte.
  let lidBlob = null;
  function lidBytes(priority) {
    if (!lidBlob) {
      lidBlob = fetch(ART.lid, { priority: priority || 'high' }).then((r) => { if (!r.ok) throw 0; return r.blob(); });
      lidBlob.catch(() => { lidBlob = null; });
    }
    return lidBlob;
  }
  // a tampa é a maior peça (1 MB): continua sendo baixada no boot, sem prioridade, como antes
  if (typeof setTimeout === 'function' && typeof fetch === 'function' && typeof createImageBitmap === 'function') {
    setTimeout(() => lidBytes('low').catch(() => {}), 4000);
  }
  let early = false;
  function antecipar() {
    if (early) return;
    early = true;
    const ask = (src) => {
      let im = cache.get(src);
      if (!im) { im = new Image(); im.fetchPriority = 'high'; im.decoding = 'async'; im.src = src; cache.set(src, im); }
      return decode(im);
    };
    // a ordem é a da fila em rede lenta: cenário e baú primeiro, enfeites depois
    const waits = [ART.bg, ART.plaque, ART.ribbon, ART.btn, ART.plate, ART.front, ART.pedestal, ART.base,
      ART.heapCoins, ART.heap].map(ask);
    waits.push(typeof createImageBitmap === 'function' && typeof fetch === 'function' ? lidBytes().catch(() => {}) : ask(ART.lid));
    waits.push(...[ART.garland, ART.torch, ART.light, ART.rays, ART.conchL, ART.conchR, ART.blue, ART.coin].map(ask));
    Promise.all(waits).then(preload); // as partículas vêm depois
  }

  // O limite vale para o conjunto, mesmo se uma resposta nunca terminar.
  async function bounded(tasks, ms) {
    let timer;
    try {
      await Promise.race([Promise.all(tasks), new Promise((resolve) => { timer = setTimeout(resolve, ms); })]);
    } finally { clearTimeout(timer); }
  }

  async function prepareScene(el, lidReady) {
    const button = img(ART.btn), plate = img(ART.plate);
    const pictures = [...el.querySelectorAll('img'), button, plate];
    await bounded([...pictures.map(decode), lidReady], 2800);
    if (!el.isConnected) return;

    // Só a cena afetada usa as molduras alternativas já existentes no jogo.
    const backups = [];
    function replace(selector, src) {
      const node = el.querySelector(selector);
      if (loaded(node)) return;
      node.src = src;
      backups.push(decode(node));
    }
    function background(im, selector, src) {
      if (loaded(im)) return;
      el.querySelectorAll(selector).forEach((node) => { node.style.backgroundImage = 'url(' + src + ')'; });
      backups.push(decode(img(src)));
    }
    replace('.wv4-plaque', V3 + 'vitoria_placa_logo.png');
    replace('.wv4-ribbon', LR + 'placa-titulo.webp');
    background(button, '.wv4-btn', 'assets/santuario/ui/btn-jade.webp');
    background(plate, '.wv4-bal, .wv4-chip', LR + 'placa-prata.webp');
    if (backups.length) await bounded(backups, 800);
  }

  const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.classList.contains('reduce-motion');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const easeInOut = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  let cur = null;

  // a folha da tampa e grande: desenhar direto da <img> decodificava na hora e segurava a tela por ~0,25 s
  function lidSheet() {
    const comum = () => { const im = img(ART.lid); return decode(im).then(() => loaded(im) ? im : null); };
    if (typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return comum();
    return lidBytes().then((b) => createImageBitmap(b)).catch(comum);
  }

  const smalls = new Map();
  function small(im, size) {
    if (!im.complete || !im.naturalWidth) return im;
    let c = smalls.get(im);
    if (!c) {
      const k = Math.min(1, size / Math.max(im.naturalWidth, im.naturalHeight));
      c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      smalls.set(im, c);
    }
    return c;
  }
  // brilho desenhado uma vez so (antes era um gradiente novo a cada quadro)
  let glowSprite = null;
  function glowImage() {
    if (glowSprite) return glowSprite;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,244,196,.9)'); gr.addColorStop(.45, 'rgba(255,205,92,.45)'); gr.addColorStop(1, 'rgba(255,180,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (glowSprite = c);
  }

  /* ---------- partículas e voos: um canvas só, para ficar fluido no celular ---------- */
  function makeFx(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, parts = [], flights = [], raf = 0, last = 0, dead = false;
    function resize() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      dpr = Math.min(1.5, root.devicePixelRatio || 1); // particulas sao macias: 1.5x basta e custa bem menos
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    function kick() { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function sprite(im, x, y, w, h, rot, sx, alpha) {
      if (im.complete === false || (im.naturalWidth === 0)) return;
      // uma matriz so no lugar de save/translate/rotate/scale/restore: bem mais barato com ~100 pecas
      const c = rot ? Math.cos(rot) : 1, s = rot ? Math.sin(rot) : 0;
      ctx.globalAlpha = alpha;
      ctx.setTransform(dpr * c * sx, dpr * s * sx, -dpr * s, dpr * c, dpr * x, dpr * y);
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
    }
    function loop(now) {
      raf = 0;
      if (dead) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const keep = [];
      for (const p of parts) {
        p.age += dt;
        if (p.age < 0) { keep.push(p); continue; }
        const k = p.age / p.life;
        if (k >= 1) continue;
        if (p.kind === 'conf') {
          const drag = Math.pow(p.drag, dt * 60);
          p.vx *= drag; p.vy = p.vy * drag + p.g * dt;
          p.phase += p.spin * dt;
          p.x += (p.vx + Math.sin(p.phase * .7) * p.sway) * dt; p.y += p.vy * dt;
          p.rot += p.vr * dt;
          if (p.y > H + 40) continue;
          sprite(p.im, p.x, p.y, p.size, p.size, p.rot, Math.cos(p.phase), k > .8 ? (1 - k) * 5 : 1);
        } else if (p.kind === 'spark') {
          p.vx *= Math.pow(.93, dt * 60); p.vy = p.vy * Math.pow(.93, dt * 60) + p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 1 - k * k;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * .6), 0, 6.2832); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        } else if (p.kind === 'loot') {
          p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.phase += p.spin * dt;
          sprite(p.im, p.x, p.y, p.size, p.size * p.ratio, p.rot, p.spin ? Math.max(.3, Math.abs(Math.cos(p.phase))) : 1, k > .7 ? (1 - k) / .3 : 1);
        } else if (p.kind === 'fw') {
          const s = p.size * (.35 + .75 * (1 - Math.pow(1 - k, 3)));
          sprite(p.im, p.x, p.y + k * k * 14, s, s * 1.23, p.rot, p.flip, k < .12 ? k / .12 : 1 - Math.pow((k - .12) / .88, 2));
        } else if (p.kind === 'glow') {
          const r = p.r * (.5 + .5 * Math.min(1, k * 3));
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (p.a || 1) * (1 - k);
          ctx.drawImage(glowImage(), p.x - r, p.y - r, r * 2, r * 2);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        keep.push(p);
      }
      parts = keep;
      const flying = [];
      for (const f of flights) {
        const t = (now - f.t0) / f.dur;
        if (t < 0) { flying.push(f); continue; }
        if (t >= 1) { f.done(); continue; }
        const k = easeInOut(t), u = 1 - k;
        const x = u * u * f.x0 + 2 * u * k * f.cx + k * k * f.x1;
        const y = u * u * f.y0 + 2 * u * k * f.cy + k * k * f.y1;
        const s = t < .25 ? f.s0 + (f.peak - f.s0) * (t / .25) : f.peak + (f.s1 - f.peak) * ((t - .25) / .75);
        sprite(f.im, x, y, s, s * f.ratio, 0, f.spin ? Math.max(.25, Math.abs(Math.cos(t * f.spin))) : 1, 1);
        f.trail -= dt;
        if (f.trail <= 0) {
          f.trail = .035;
          parts.push({ kind: 'spark', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(-20, 20), g: 40, age: 0, life: .35, size: rnd(1.2, 2.6), color: f.color });
        }
        flying.push(f);
      }
      // um voo que termina pode criar faíscas: entram em parts, que seguem no próximo quadro
      flights = flying;
      if (parts.length || flights.length) raf = requestAnimationFrame(loop);
      else ctx.clearRect(0, 0, W, H);
    }
    resize();
    return {
      resize,
      add(p) { p.age = -(p.delay || 0); parts.push(p); kick(); },
      fly(f) { f.t0 = performance.now() + (f.delay || 0); f.trail = 0; flights.push(f); kick(); },
      sparks(x, y, n, colors, speed, size, g) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.2832, v = rnd(speed * .35, speed);
          this.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: g == null ? 160 : g, life: rnd(.45, .9), size: rnd(size * .5, size), color: colors[i % colors.length] });
        }
      },
      clear() { parts = []; flights = []; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); },
      destroy() { dead = true; parts = []; flights = []; if (raf) cancelAnimationFrame(raf); raf = 0; },
    };
  }

  function fitText(node, min) {
    if (!node) return;
    node.style.fontSize = '';
    const box = node.parentElement;
    let size = parseFloat(getComputedStyle(node).fontSize), guard = 24;
    const cs = getComputedStyle(box);
    const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    while (guard-- && node.scrollWidth > room && size > min) { size *= .93; node.style.fontSize = size + 'px'; }
  }

  // titulo no arco da faixa (arte 888x303): textos longos encolhem para caber no pergaminho
  const GARLAND_RATIO = 150 / 890; // altura/largura da arte das bandeirolas
  const ARC = 'M124 184Q444 104 764 184', ARC_FONT = 61, ARC_MAX = 450;
  function fitArc(el) {
    const texts = el.querySelectorAll('.wv4-title text');
    texts.forEach((n) => { n.style.fontSize = ''; });
    const len = texts.length ? texts[texts.length - 1].getComputedTextLength() : 0;
    if (len > ARC_MAX) texts.forEach((n) => { n.style.fontSize = (ARC_FONT * ARC_MAX / len) + 'px'; });
  }

  function playWinV3(o) {
    closeNow();
    // Tentar novamente os arquivos que falharam na cena anterior.
    for (const [src, im] of cache) if (im.complete && !im.naturalWidth) cache.delete(src);
    preload();
    const T = o.T;
    const fmt = o.fmt || ((n) => String(Math.round(+n || 0)));
    const quiet = reduced();
    const movesLeft = o.movesLeft | 0;
    const wordKey = movesLeft >= 10 ? 'v3.win.legendary' : movesLeft >= 6 ? 'v3.win.marvelous' : movesLeft >= 3 ? 'v3.win.incredible' : '';
    const coins = Math.max(0, Math.round(+o.coinsGot || 0));
    const blue = Math.max(0, Math.round(+o.blueGot || 0));
    const showCoinBal = o.coinTotal != null, showBlueBal = o.blueTotal != null;
    const coinSrc = o.coinImg || ART.coin;

    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.id = 'winV3';
      el.className = 'wv4';
      el.inert = true;
      el.style.visibility = 'hidden';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', T('gem.win'));
      const pic = (cls, src) => '<img class="' + cls + '" alt="" draggable="false" src="' + src + '">';
      const bal = (kind, src, label, val) =>
        '<div class="wv4-bal wv4-bal-' + kind + '" role="status" aria-label="' + label + '">' + pic('wv4-bal-ic', src) + '<b class="wv4-bal-n">' + fmt(val) + '</b></div>';
      const chip = (kind, src, label, val) =>
        '<div class="wv4-chip wv4-chip-' + kind + ' wv4-en" aria-label="' + label + ' +' + fmt(val) + '">' + pic('wv4-chip-ic', src) + '<b>+' + fmt(val) + '</b></div>';
      el.innerHTML =
        '<div class="wv4-bg" aria-hidden="true">' + pic('wv4-bgimg', ART.bg) + '<i class="wv4-shade"></i></div>' +
        pic('wv4-garland wv4-en', ART.garland) +
        '<div class="wv4-col">' +
          '<div class="wv4-hud wv4-en">' +
            (showCoinBal ? bal('coins', coinSrc, T('shop.coins'), o.coinTotal - coins) : '') +
            (showBlueBal ? bal('blue', ART.blue, T('blue.name'), o.blueTotal - blue) : '') +
          '</div>' +
          '<div class="wv4-title wv4-en">' + pic('wv4-ribbon', ART.ribbon) + '<h2><svg viewBox="0 0 888 303" aria-hidden="true" focusable="false"><path id="wv4arco" fill="none" d="' + ARC + '"/>' +
            '<text class="wv4-relevo" transform="translate(0 2)"><textPath href="#wv4arco" startOffset="50%"></textPath></text>' +
            '<text><textPath href="#wv4arco" startOffset="50%"></textPath></text></svg></h2></div>' +
          '<div class="wv4-hero">' +
            '<div class="wv4-rays wv4-en">' + pic('wv4-raio', ART.rays) + pic('wv4-flash', ART.rays) + '</div>' +
            '<div class="wv4-floor wv4-en">' + pic('wv4-basepedra', ART.base) + '</div>' +
            '<div class="wv4-torch l wv4-en"><i></i>' + pic('', ART.torch) + '</div>' +
            '<div class="wv4-torch r wv4-en"><i></i>' + pic('', ART.torch) + '</div>' +
            '<div class="wv4-relic wv4-en">' + pic('wv4-pedestal', ART.pedestal) +
              '<div class="wv4-chest"><i class="wv4-cshadow"></i><div class="wv4-cstage"><i class="wv4-contato"></i>' +
                '<canvas class="wv4-lid" width="' + LID.w + '" height="' + LID.h + '"></canvas>' +
                pic('wv4-luz', ART.light) + pic('wv4-tesouro', blue > 0 ? ART.heap : ART.heapCoins) + pic('wv4-front', ART.front) +
              '</div></div>' +
            '</div>' +
          '</div>' +
          '<div class="wv4-rewards">' +
            (blue > 0 ? chip('blue', ART.blue, T('blue.name'), blue) : '') +
            (coins > 0 ? chip('coins', coinSrc, T('shop.coins'), coins) : '') +
          '</div>' +
          '<div class="wv4-foot"><button type="button" class="wv4-btn wv4-en" id="btnWinContinue"><span>' + T('v3.continue') + '</span></button></div>' +
        '</div>' +
        '<div class="wv4-intro" aria-hidden="true">' +
          (wordKey ? '<div class="wv4-word wv4-en"><span>' + T(wordKey) + '</span></div>' : '') +
          '<div class="wv4-banner wv4-en">' +
            pic('wv4-conch l', ART.conchL) + pic('wv4-conch r', ART.conchR) + pic('wv4-plaque', ART.plaque) +
            '<svg class="wv4-logo" viewBox="-2 -2 324 232"><g class="wv4-logo-sombra" transform="translate(0 5)"><use href="#lrcM"/><use href="#lrcF"/></g><use href="#lrcM"/><use href="#lrcF"/></svg>' +
          '</div>' +
        '</div>' +
        '<canvas class="wv4-fx" aria-hidden="true"></canvas>' +
        '<div class="wv4-skip wv4-en" aria-hidden="true">' + T('v3.tapSkip') + '</div>';
      document.body.appendChild(el);
      root.LRMedicao?.mudou();
      el.querySelector('.wv4-title h2').setAttribute('aria-label', T('gem.win'));
      el.querySelectorAll('.wv4-title textPath').forEach((n) => { n.textContent = T('gem.win'); });

      const $ = (s) => el.querySelector(s);
      const fx = makeFx($('.wv4-fx'));
      const timers = [];
      const later = (fn, ms) => timers.push(setTimeout(() => { if (cur && cur.el === el) fn(); }, ms));
      const clearTimers = () => { timers.forEach(clearTimeout); timers.length = 0; };
      const sound = (k, a) => { if (o.sound) try { o.sound(k, a); } catch (e) {} };
      let done = false, finished = false, openedAt = Infinity, doneAt = 0, lastPing = 0;
      const on = (s) => { const n = typeof s === 'string' ? $(s) : s; if (n) n.classList.add('is-in'); };

      const counter = (kind, total, gain) => {
        const box = $('.wv4-bal-' + kind), num = box && box.querySelector('.wv4-bal-n');
        let v = total == null ? 0 : total - gain;
        return {
          box,
          target: () => { const r = box && box.querySelector('.wv4-bal-ic').getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } : null; },
          add(n) {
            if (!num) return;
            v = Math.min(total, v + n); num.textContent = fmt(v);
            box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
          },
          set() { if (num) { v = total; num.textContent = fmt(total); } },
        };
      };
      const coinCount = counter('coins', o.coinTotal, coins);
      const blueCount = counter('blue', o.blueTotal, blue);

      /* medidas: tudo se ajusta à largura e à altura do aparelho */
      function fit() {
        const vw = el.clientWidth, vh = el.clientHeight;
        const u = Math.min(vw, vh * 0.56) / 100;
        el.style.setProperty('--u', u + 'px');
        el.style.setProperty('--v', Math.min(u, vh / 216) + 'px');
        // a faixa fica sempre abaixo das bandeirolas (no tablet elas ficam mais altas)
        const title = $('.wv4-title'), garland = $('.wv4-garland'), v = Math.min(u, vh / 216);
        title.style.marginTop = '';
        const margem = parseFloat(getComputedStyle(title).marginTop);
        const gh = garland.offsetWidth * GARLAND_RATIO, falta = garland.offsetTop + gh * .9 - title.offsetTop;
        if (falta > 0) title.style.marginTop = (margem + falta) + 'px';
        const hero = $('.wv4-hero');
        const h = hero.clientHeight, floorW = Math.min(vw * 1.04, u * 112), parH = floorW * 261 / 1246;
        const avail = h - parH * 0.8;
        // o bau assenta a 84% do pedestal e a tampa aberta pede quase 1 bau de altura: sobra folga ate a faixa
        const chest = Math.max(60, Math.min(u * 54, avail / 1.68));
        const pedH = chest * 0.83; // topo do pedestal (458/371 da altura) um pouco mais largo que o bau
        hero.style.setProperty('--floor', floorW + 'px');
        hero.style.setProperty('--par', parH + 'px');
        hero.style.setProperty('--chest', chest + 'px');
        hero.style.setProperty('--ped', pedH + 'px');
        // sobra de altura (telas compridas): a faixa desce metade dela, para nao ficar um vao em cima do bau
        const sobra = hero.clientHeight - (parH * .72 + pedH * .77 + chest * .952);
        if (sobra > v * 8) title.style.marginTop = (parseFloat(getComputedStyle(title).marginTop) + (sobra - v * 8) / 2) + 'px';
        fitArc(el);
        fitText($('.wv4-btn span'), 11);
        fitText($('.wv4-word span'), 18);
        fx.resize();
      }

      const center = (node) => { const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
      const unit = () => Math.min(el.clientWidth, el.clientHeight * 0.56) / 100;

      /* ---------- festa ---------- */
      function confetti(n, fromX, fromY, angle, spread, speed, delaySpan) {
        const u = unit();
        for (let i = 0; i < n; i++) {
          const a = angle + rnd(-spread, spread), v = rnd(speed * .45, speed);
          fx.add({ kind: 'conf', im: img(CONFETTI[(Math.random() * CONFETTI.length) | 0]), x: fromX, y: fromY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 420, drag: .965, rot: rnd(0, 6.28), vr: rnd(-4, 4), phase: rnd(0, 6.28), spin: rnd(5, 11), sway: rnd(10, 45), size: rnd(4.6, 7.4) * u, life: rnd(2.6, 3.8), delay: rnd(0, delaySpan) });
        }
      }
      function rain(n) {
        const u = unit(), w = el.clientWidth;
        for (let i = 0; i < n; i++) {
          fx.add({ kind: 'conf', im: img(CONFETTI[(Math.random() * CONFETTI.length) | 0]), x: rnd(0, w), y: -20, vx: rnd(-20, 20), vy: rnd(40, 110), g: 60, drag: .99, rot: rnd(0, 6.28), vr: rnd(-3, 3), phase: rnd(0, 6.28), spin: rnd(4, 9), sway: rnd(20, 60), size: rnd(3.8, 6) * u, life: rnd(3, 4.6), delay: rnd(0, 2.2) });
        }
      }
      function firework(i, delay) {
        const w = el.clientWidth, h = el.clientHeight, u = unit();
        const spots = [[.17, .09], [.83, .08], [.36, .05], [.68, .1], [.09, .07], [.91, .06]]; // altos: nao lavam a palavra de elogio
        const colors = [['#ffe59a', '#ffc247'], ['#b7ffd9', '#4fd39a'], ['#ffc4ae', '#ff7457']];
        const [px, py] = spots[i % spots.length];
        later(() => {
          fx.add({ kind: 'fw', im: img(FIREWORKS[i % 3]), x: w * px, y: h * py, size: rnd(32, 42) * u, rot: rnd(-.7, .7), flip: i % 2 ? -1 : 1, life: 1 });
          fx.sparks(w * px, h * py, 22, colors[i % 3], 46 * u, 2.8);
        }, delay);
      }
      let sheet = null; // folha da tampa ja decodificada fora da linha principal
      const lidCtx = $('.wv4-lid').getContext('2d');
      let lidDeg = 0, lidFrame = -1, lidRaf = 0;
      function drawLid(deg) {
        lidDeg = deg;
        const i = clamp(Math.round(deg / LID.step), 0, LID.count - 1);
        if (i === lidFrame || !sheet) return;
        lidFrame = i;
        lidCtx.clearRect(0, 0, LID.w, LID.h);
        lidCtx.drawImage(sheet, (i % LID.cols) * LID.w, Math.floor(i / LID.cols) * LID.h, LID.w, LID.h, 0, 0, LID.w, LID.h);
      }
      const lidReady = lidSheet().then((b) => { if (!cur || cur.el !== el) { if (b && b.close) b.close(); return; } sheet = b; drawLid(lidDeg); });
      // o monte sobe de dentro do bau enquanto a tampa sai da frente
      function treasure(deg) {
        const k = clamp((deg - 36) / 68, 0, 1), e = 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
        const heap = $('.wv4-tesouro');
        heap.style.opacity = Math.min(1, k * 2.5);
        heap.style.transform = 'translate3d(0,' + ((1 - e) * 46) + '%,0)';
        $('.wv4-luz').style.opacity = clamp((deg - 8) / 60, 0, 1);
      }
      function lidAnim(ms, angle, end) {
        cancelAnimationFrame(lidRaf);
        const t0 = performance.now();
        const step = () => {
          if (!cur || cur.el !== el || done) return;
          const p = clamp((performance.now() - t0) / ms, 0, 1), deg = angle(p);
          drawLid(deg); treasure(deg);
          if (p < 1) lidRaf = requestAnimationFrame(step);
          else if (end) end();
        };
        lidRaf = requestAnimationFrame(step);
      }
      function chestOpened() {
        cancelAnimationFrame(lidRaf);
        drawLid(LID.open); treasure(LID.open);
        $('.wv4-chest').classList.add('aberto');
      }
      function shakeChest() {
        $('.wv4-chest').classList.add('shake');
        // a tampa da duas espiadas antes de abrir
        lidAnim(400, (p) => (p < .42 ? 9 * Math.sin(Math.PI * p / .42) : p > .5 && p < .96 ? 13 * Math.sin(Math.PI * (p - .5) / .46) : 0));
      }
      function openChest() {
        const chest = $('.wv4-chest');
        chest.classList.add('open');
        sound('chest');
        // 0 a 110 graus acelerando e freando, depois assenta em 104 (lento o bastante para se ver a tampa subir)
        lidAnim(1000, (p) => { const q = p / .82; return q < 1 ? 110 * (.4 * q + .6 * (.5 - .5 * Math.cos(Math.PI * q))) : LID.open + 6 * Math.pow(1 - (p - .82) / .18, 3); }, () => chest.classList.add('aberto'));
        later(() => {
          const c = center(chest), u = unit(), my = c.y - c.h * .1;
          // clarao curto e na boca do bau, sem lavar a cor do tesouro
          fx.add({ kind: 'glow', x: c.x, y: my, r: c.w * .5, life: .3, a: .5 });
          $('.wv4-flash').classList.add('go');
          for (let i = 0; i < 22; i++) {
            fx.add({ kind: 'spark', x: c.x + rnd(-c.w * .3, c.w * .3), y: my, vx: rnd(-22, 22) * u, vy: rnd(-58, -14) * u, g: 120, life: rnd(.5, 1.1), size: rnd(1.3, 2.8), color: i % 3 ? '#ffd257' : '#fff6cf', delay: rnd(0, .2) });
          }
          const coin = small(img(coinSrc), 96), gem = small(img(ART.blue), 96);
          for (let i = 0; i < 12; i++) {
            const isGem = blue > 0 && i % 4 === 3, side = i % 2 ? 1 : -1;
            fx.add({ kind: 'loot', im: isGem ? gem : coin, ratio: isGem ? .86 : 1, x: c.x + rnd(-c.w * .2, c.w * .2), y: my, vx: side * rnd(10, 36) * u, vy: rnd(-96, -62) * u, g: 210 * u, spin: isGem ? 0 : rnd(8, 12), phase: rnd(0, 6), rot: rnd(-.4, .4), size: rnd(6, 8.4) * u, life: rnd(.75, 1), delay: rnd(0, .18) });
          }
        }, 600); // o clarao e as moedas so saem com a tampa ja levantada
      }
      const ping = () => { const now = performance.now(); if (now - lastPing > 70) { lastPing = now; sound('spark'); } };
      function flyReward(kind, total, count, delay) {
        const target = count.target(), chest = center($('.wv4-chest'));
        if (!target) return 0;
        const u = unit(), isBlue = kind === 'blue';
        const n = isBlue ? Math.min(total, 5) : clamp(Math.round(total / 3), Math.min(total, 6), 14);
        const each = Math.floor(total / n);
        let sent = 0;
        for (let i = 0; i < n; i++) {
          const part = i === n - 1 ? total - sent : each;
          sent += part;
          const x0 = chest.x + rnd(-chest.w * .2, chest.w * .2), y0 = chest.y - chest.h * .15 + rnd(-8, 8);
          fx.fly({
            im: small(img(isBlue ? ART.blue : coinSrc), 96), ratio: 1, spin: isBlue ? 0 : 9, color: isBlue ? '#9fe8ff' : '#ffd86b',
            x0, y0, x1: target.x, y1: target.y,
            cx: x0 + (i % 2 ? 1 : -1) * rnd(12, 34) * u, cy: Math.min(y0, target.y + (y0 - target.y) * .55) + rnd(-18, 12) * u,
            s0: (isBlue ? 6 : 5) * u, peak: (isBlue ? 17 : 10) * u * rnd(.9, 1.1), s1: target.w * .82,
            dur: (isBlue ? 820 : 680) + rnd(-60, 90), delay: delay + i * (isBlue ? 110 : 55),
            done: () => { count.add(part); ping(); fx.sparks(target.x, target.y, 6, isBlue ? ['#d6f6ff', '#6fd2ff'] : ['#fff3c0', '#ffc93f'], 22 * u, 2.2, 60); },
          });
        }
        return delay + n * (isBlue ? 110 : 55) + 900;
      }

      /* ---------- estado final (fim natural, toque para pular ou movimento reduzido) ---------- */
      function settle() {
        if (done) return;
        done = true;
        doneAt = performance.now();
        const b = $('#btnWinContinue');
        b.classList.add('is-in');
        el.classList.add('wv4-ready');
        const s = $('.wv4-skip'); if (s) s.remove();
        // foco so com teclado/mouse: no celular o foco automatico desenha um quadro amarelo solto em volta do botao
        if (!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches)) try { b.focus({ preventScroll: true }); } catch (e) {}
      }
      function skip() {
        if (done) return;
        clearTimers();
        fx.clear();
        el.classList.add('wv4-done', 'wv4-stage2');
        LRV3.cobre = true;
        el.querySelectorAll('.wv4-en').forEach((n) => n.classList.add('is-in'));
        $('.wv4-intro').classList.add('is-out');
        $('.wv4-chest').classList.add('open');
        chestOpened();
        $('.wv4-floor').classList.add('is-floor');
        coinCount.set(); blueCount.set();
        settle();
        sound('chest');
        if (!quiet) {
          const c = center($('.wv4-chest'));
          fx.add({ kind: 'glow', x: c.x, y: c.y - c.h * .1, r: c.w * .5, life: .22, a: .5 });
          fx.sparks(c.x, c.y - c.h * .2, 24, ['#fff3c0', '#ffd257'], 46 * unit(), 2.8);
          rain(14);
        }
      }

      const btn = $('#btnWinContinue');
      let skipRequested = false;
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (finished) return;
        if (openedAt === Infinity) { skipRequested = true; return; }
        if (!done) { skip(); return; }
        // toque duplo em cima do "pular" não fecha a cena sem o jogador ver o prêmio
        if (performance.now() - doneAt < 250) return;
        finished = true;
        clearTimers();
        sound('click');
        btn.classList.add('pressed');
        if (cur && cur.el === el) cur.leaving = true;
        resolve();
      };
      el.onclick = () => { if (!done && performance.now() - openedAt > 450) skip(); };

      const onResize = () => fit();
      root.addEventListener('resize', onResize);
      cur = {
        el, leaving: false,
        stop() { LRV3.cobre = false; clearTimers(); if (sheet && sheet.close) sheet.close(); sheet = null; cancelAnimationFrame(lidRaf); fx.destroy(); root.removeEventListener('resize', onResize); },
      };
      function start() {
        if (!cur || cur.el !== el || !el.isConnected) return;
        el.inert = false;
        el.style.visibility = '';
        if (quiet) el.classList.add('wv4-quiet');
        openedAt = performance.now();
        fit();
        if (document.fonts) document.fonts.ready.then(() => { if (el.isConnected) fitArc(el); }); // mede de novo com a fonte carregada
        $('.wv4-floor').style.setProperty('--intro-y', (el.clientHeight * 0.53 - $('.wv4-floor').getBoundingClientRect().top) + 'px');

        if (quiet || skipRequested) {
          skip();
          return;
        }

        /* ---------- roteiro ---------- */
        requestAnimationFrame(() => { if (el.isConnected) el.classList.add('wv4-open'); });
        later(() => { LRV3.cobre = true; }, 520); // a cena ja cobre a tela inteira: o jogo para de desenhar o tabuleiro
        later(() => { sound('conch'); on('.wv4-floor'); }, 140);
        later(() => on('.wv4-banner'), 260);
        later(() => on('.wv4-word'), 520);
        later(() => {
          const w = el.clientWidth, h = el.clientHeight, u = unit();
          confetti(34, -10, h * .72, -1.12, .34, 300 * u, .15);
          confetti(34, w + 10, h * .72, -2.02, .34, 300 * u, .15);
          rain(26);
        }, 380);
        for (let i = 0; i < 6; i++) firework(i, 360 + i * 170);
        later(() => on('.wv4-skip'), 700);

        // prêmio: a placa sai, o terraço desce e a relíquia sobe
        const T2 = 1800;
        later(() => {
          $('.wv4-intro').classList.add('is-out');
          el.classList.add('wv4-stage2');
          $('.wv4-floor').classList.add('is-floor');
          on('.wv4-hud'); on('.wv4-garland');
        }, T2);
        later(() => on('.wv4-title'), T2 + 230);
        later(() => { on('.wv4-relic'); on('.wv4-rays'); el.querySelectorAll('.wv4-torch').forEach(on); }, T2 + 260);
        later(shakeChest, T2 + 720);
        later(openChest, T2 + 1120);
        const T3 = T2 + 2100; // as moedas saem do bau ja aberto
        later(() => {
          el.querySelectorAll('.wv4-chip').forEach(on);
          let end = 500;
          let delay = 160;
          if (blue > 0) { end = Math.max(end, flyReward('blue', blue, blueCount, delay)); delay += 420; }
          if (coins > 0) end = Math.max(end, flyReward('coins', coins, coinCount, delay));
          later(() => { coinCount.set(); blueCount.set(); settle(); }, end);
        }, T3);
      }
      prepareScene(el, lidReady).then(start, start);
    });
  }

  function closeNow() {
    const c = cur; cur = null;
    if (c) c.stop();
    const el = document.getElementById('winV3');
    if (el) { el.remove(); root.LRMedicao?.mudou(); }
  }

  // O jogo chama isto ao fechar janelas. Depois do "Continuar" a cena fica embaixo do véu de troca de tela (#wipe)
  // até ele cobrir tudo, para o tabuleiro nunca reaparecer.
  function closeWinV3() {
    const c = cur;
    if (c && c.leaving && !reduced()) {
      cur = null;
      const el = c.el;
      el.removeAttribute('id');
      root.LRMedicao?.mudou();
      el.classList.add('wv4-leaving');
      setTimeout(() => { c.stop(); el.remove(); }, 270);
      return;
    }
    closeNow();
  }

  LRV3.playWinV3 = playWinV3;
  LRV3.anteciparWin = antecipar;
  LRV3.closeWinV3 = closeWinV3;
  LRV3.winFliesRewards = true; // o jogo não repete o voo na Home
})(typeof window !== 'undefined' ? window : globalThis);

// Ticket Aventura: bilhete de PAPEL (7 dias; o número de dias vem de premios.length), com picote, canhoto destacável,
// numeração, carimbo de tinta e conjunto de joias exclusivo no último dia.
// Só desenha e anima. Regra (1x por dia, pausa, cartão novo), prêmios, gravação e idiomas ficam no jogo.
(function (root) {
  'use strict';
  const BASE = () => (API.base || 'assets/ticket/');
  const API = { velocidade: 1, base: '', abrir };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // cada carimbada sai torta do seu jeito: [desvio x %, desvio y %, giro, força da tinta, qual selo]
  const SORTE = [[-5, 3, -11, .9, 1], [4, -4, 8, .8, 2], [-2, -5, -4, .92, 3], [6, 2, 13, .82, 1], [-4, 5, -8, .88, 2], [3, 4, 6, .8, 3], [-6, -2, -14, .9, 1], [5, -3, 9, .84, 3], [-3, 4, -5, .82, 2], [2, 1, -9, .9, 2]];

  const artePremio = (x) => {
    const m = /skins-lr\/ticket(\d+)\//.exec(x.img || '');
    return m ? Object.assign({}, x, { img: BASE() + 'conjunto' + m[1] + '.webp', conjunto: true }) : x;
  };
  // Mantém a arte decodificada até a montagem, mesmo com cache HTTP desligado.
  let previa = new Map();
  function precarregar(premios = [], limite) {
    const nomes = ['papel-corpo', 'papel-canhoto', 'aviso', 'gravura', 'casa', 'casa-marco', 'carimbo', 'selo1', 'selo2', 'selo3', 'bau', 'btn-ticket'];
    const fontes = nomes.map((n) => BASE() + n + '.webp');
    for (const p of premios) for (const item of p.itens || []) fontes.push(artePremio(item).img);
    return root.UIART.imagensProntas(fontes.map((src) => previa.get(src) || src), limite);
  }
  API.precarregar = async (premios) => {
    const imagens = await precarregar(premios);
    previa = new Map(imagens.filter((i) => i.naturalWidth).map((i) => [i.getAttribute('src'), i]));
  };

  function abrir(op) {
    // o item cujo ícone vem de assets/skins-lr/ticketN/ é o conjunto exclusivo: aqui vira o leque com as 6 joias
    const premios = (op.premios || []).map((p) => ({ marco: p.marco, itens: (p.itens || []).map(artePremio) }));
    const N = premios.length > 1 ? premios.length : 7, dia = Math.max(1, Math.min(N, op.dia | 0 || 1)), tx = op.textos || {};
    const resgatado = !!op.resgatado;
    const carimbos = Math.max(0, Math.min(N, op.carimbos == null ? dia - 1 : op.carimbos | 0));
    const calmo = op.calmo != null ? !!op.calmo : !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const T = (k, d) => (tx[k] != null ? tx[k] : d);
    const nDia = (n) => String(T('dia', 'Dia {n}')).replace('{n}', n);
    const fitaFinal = String(T('premioFinal', 'Prêmio do dia {n}')).replace('{n}', N);
    let fechado = false;

    const ovl = el('div', 'tk-ovl');
    ovl.setAttribute('role', 'dialog'); ovl.setAttribute('aria-modal', 'true'); ovl.setAttribute('aria-label', T('titulo', 'Ticket Aventura'));
    const wrap = el('div', 'tk-wrap');
    const numero = '№ ' + (op.numero != null ? op.numero : '000001');
    const arte = (n, cls) => '<img class="' + cls + '" alt="" src="' + BASE() + n + '.webp">';
    const cartao = el('div', 'tk-cartao' + (N <= 7 ? ' curto' : ''));
    cartao.style.setProperty('--casa', 'url("' + new URL(BASE() + 'casa.webp', document.baseURI).href + '")');
    cartao.style.setProperty('--marco', 'url("' + new URL(BASE() + 'casa-marco.webp', document.baseURI).href + '")');
    const corpo = el('div', 'tk-corpo', arte('papel-corpo', 'tk-fundo') +
      '<h2 class="tk-titulo tk-fit">' + esc(T('titulo', 'Ticket Aventura')) + '</h2>' +
      '<p class="tk-sub tk-fit' + (op.pausado ? ' guardado' : '') + '">' + esc(op.pausado ? T('pausado', '') : T('sub', '')) + '</p>' +
      arte('gravura', 'tk-gravura') + '<span class="tk-serie esq">' + esc(numero) + '</span><span class="tk-serie dir">' + esc(numero) + '</span>');
    const canhoto = el('div', 'tk-canhoto', arte('papel-canhoto', 'tk-fundo') + '<span class="tk-serie dir">' + esc(numero) + '</span>');
    const grade = el('ol', 'tk-grade');
    grade.style.setProperty('--linhas', Math.ceil((N - 1) / 3));
    const casas = [];
    for (let d = 1; d <= N; d++) {
      const p = premios[d - 1] || { itens: [] }, it = p.itens || [], marcado = d <= carimbos;
      const li = el(d === N ? 'div' : 'li', 'tk-casa' + (d === N ? ' final' : '') + (p.marco && d !== N ? ' marco' : '') + (marcado ? ' marcado' : '') + (d === dia && (!resgatado || marcado) ? ' hoje' : ''));
      if (d === N) {
        const conj = it.find((x) => x.conjunto), outro = it.find((x) => !x.conjunto);
        if (!conj) li.classList.add('sem-conjunto');
        li.innerHTML = '<span class="tk-fita tk-fit">' + esc(fitaFinal) + '</span>' +
          '<span class="tk-grande"><img class="tk-bau" alt="" src="' + BASE() + 'bau.webp"><b>' + esc(outro && !marcado ? '×' + outro.qtd : '') + '</b></span>' +
          (conj ? '<span class="tk-grande joia"><i class="tk-raios"></i><img class="tk-joia" alt="' + esc(conj.nome) + '" src="' + conj.img + '"><em class="tk-fit">' + esc(T('exclusivo', 'Exclusivo')) + '</em></span>' : '') +
          '<span class="tk-num tk-fit">' + esc(nDia(N)) + '</span>';
      } else {
        li.innerHTML = '<span class="tk-disco"><span class="tk-premio n' + Math.min(3, it.length) + '">' + it.slice(0, 3).map((x) => '<img alt="' + esc(x.nome) + '" src="' + x.img + '">').join('') + '</span>' +
          (it[0] && !marcado ? '<b class="tk-qtd">' + esc(it.length > 1 ? '+' + it.length : '×' + it[0].qtd) + '</b>' : '') + '</span><span class="tk-num tk-fit">' + esc(nDia(d)) + '</span>';
      }
      const sorte = SORTE[(d - 1) % SORTE.length];
      const marca = Object.assign(el('img', 'tk-marca'), { src: BASE() + 'selo' + sorte[4] + '.webp', alt: marcado ? '✓' : '' });
      marca.style.cssText = '--x:' + sorte[0] + '%;--y:' + sorte[1] + '%;--g:' + sorte[2] + 'deg;--o:' + sorte[3];
      (d === N ? li : li.querySelector('.tk-disco')).appendChild(marca);
      (d === N ? canhoto : grade).appendChild(li); casas.push(li);
    }
    corpo.appendChild(grade);
    cartao.append(corpo, canhoto);
    const hoje = premios[dia - 1] || { itens: [] };
    const painel = el('section', 'tk-hoje' + (hoje.marco ? ' marco' : '') + (dia === N ? ' final' : ''),
      '<img class="tk-fundo" alt="" src="' + BASE() + 'aviso.webp">' +
      (resgatado ? '<h3 class="tk-fit">' + esc(T('resgatado', 'Prêmio de hoje já recebido')) + '</h3>'
        : '<h3 class="tk-fit">' + esc(T('hoje', 'Prêmio de hoje')) + ' · ' + esc(nDia(dia)) + '</h3><ul>' +
          (hoje.itens || []).map((x) => '<li' + (x.conjunto ? ' class="conj"' : '') + '><img alt="" src="' + x.img + '"><b>+' + esc(x.qtd) + '</b><span>' + esc(x.nome) + '</span></li>').join('') + '</ul>'));
    const botao = el('button', 'tk-btn', '<span class="tk-fit">' + esc(T('continuar', 'Continuar')) + '</span>');
    botao.type = 'button'; botao.disabled = true;
    wrap.append(cartao, painel, botao);
    ovl.appendChild(wrap);
    // A janela já reserva sua vez, mas só cobre a Home quando o papel estiver pronto.
    ovl.style.opacity = '0';
    document.body.appendChild(ovl);

    const anim = (alvo, quadros, op2) => {
      if (!alvo.animate) return { finished: Promise.resolve() };
      const a = alvo.animate(quadros, Object.assign({ fill: 'both', easing: 'ease-out' }, op2));
      a.playbackRate = API.velocidade || 1;
      return a;
    };
    // espera pela linha do tempo das animações (acompanha a velocidade; segue mesmo com o app em 2º plano)
    const espera = (ms) => new Promise((ok) => { const a = anim(ovl, [{}, {}], { duration: ms, fill: 'none' }); let f = false; const fim = () => { if (!f) { f = true; ok(); } }; if (a.finished) a.finished.then(fim, fim); setTimeout(fim, ms / (API.velocidade || 1) + 600); });

    // textos longos (alemão, francês...) encolhem até caber
    const ajustar = () => ovl.querySelectorAll('.tk-fit').forEach((e) => { e.style.fontSize = ''; if (!e.clientWidth) return; let f = parseFloat(getComputedStyle(e).fontSize); while (e.scrollWidth > e.clientWidth + 1 && f > 7) e.style.fontSize = (f -= .5) + 'px'; });
    const medir = () => {
      const baixo = innerHeight < 700, w = Math.min(384, innerWidth * .94, Math.max(220, (innerHeight - (baixo ? 188 : 232)) * 720 / 1060));
      ovl.style.setProperty('--w', Math.round(w) + 'px'); ajustar();
    };
    medir(); root.addEventListener('resize', medir);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => !fechado && ajustar());

    const fechar = () => {
      if (fechado) return; fechado = true; root.removeEventListener('resize', medir);
      const a = anim(ovl, [{ opacity: 1 }, { opacity: 0 }], { duration: calmo ? 1 : 220 });
      let foi = false;
      const sai = () => { if (foi) return; foi = true; ovl.remove(); if (op.aoFechar) op.aoFechar(); };
      if (a.finished) { a.finished.then(sai, sai); setTimeout(sai, 220 / (API.velocidade || 1) + 250); } else sai();
      ovl.style.pointerEvents = 'none';
    };
    botao.onclick = fechar;

    const pronto = precarregar(premios, 2500).then((imagens) => {
      previa.clear();
      if (fechado) return;
      // Se faltar papel, usa outra parte do bilhete ou a faixa clara da pedra embutida.
      const fundos = [...ovl.querySelectorAll('.tk-fundo')];
      const reserva = fundos.reverse().find((i) => i.naturalWidth);
      for (const i of fundos) if (!i.naturalWidth) {
        if (reserva) i.src = reserva.src;
        else {
          const pedra = el('i', 'tk-fundo');
          pedra.style.background = 'var(--ui-tile) center 82% / 138% 410% no-repeat';
          i.replaceWith(pedra);
        }
      }
      const imagem = (nome) => imagens.find((i) => i.getAttribute('src') === BASE() + nome + '.webp');
      if (!imagem('btn-ticket').naturalWidth) botao.style.backgroundImage = 'var(--ui-btn)';
      ajustar();
      ovl.style.opacity = '';
      return imagem('carimbo');
    });
    if (resgatado) {
      pronto.then(() => {
        if (fechado) return;
        botao.disabled = false;
        botao.focus({ preventScroll: true });
      });
      return { fechar, elemento: ovl };
    }

    // ---------- sequência ----------
    const casa = casas[dia - 1], marca = casa.querySelector('.tk-marca'), sorte = SORTE[(dia - 1) % SORTE.length], alvo = dia === N ? casa : casa.querySelector('.tk-disco');
    let entregue = false;
    const entregar = () => { if (entregue) return; entregue = true; if (op.aoCarimbar) op.aoCarimbar(painel.querySelector('ul').getBoundingClientRect()); };
    const liberar = () => { botao.disabled = false; anim(botao, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: calmo ? 1 : 320 }); botao.focus({ preventScroll: true }); };

    painel.style.opacity = 0; botao.style.opacity = 0;

    (async () => {
      const carimbo = await pronto; if (fechado) return;
      if (calmo) {
        casa.classList.add('marcado'); if (dia === N) canhoto.classList.add('solto'); painel.style.opacity = 1; entregar(); liberar(); return;
      }
      anim(ovl, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      anim(cartao, [{ opacity: 0, transform: 'translateY(70px) scale(.9) rotate(-3deg)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: 60, easing: 'cubic-bezier(.2,.9,.28,1.18)' });
      casas.forEach((c, i) => anim(c, [{ opacity: 0, scale: '.6' }, { opacity: 1, scale: '1' }], { duration: 280, delay: 300 + i * 38, easing: 'cubic-bezier(.3,1.5,.5,1)' }));
      await espera(900); if (fechado) return;

      // carimbo: desce, recua (antecipação), bate, achata, sobe
      const rc = cartao.getBoundingClientRect(), ra = alvo.getBoundingClientRect();
      const lado = dia === N ? ra.height * 1.02 : ra.width * 1.34, alt = lado * 516 / 300;
      const ax = (dia === N ? ra.left + ra.width * .5 : ra.left + ra.width / 2) - rc.left, ay = ra.top + ra.height / 2 - rc.top;
      const sombra = el('i', 'tk-sombra');
      carimbo.className = 'tk-carimbo'; carimbo.alt = '';
      sombra.style.cssText = 'left:' + (ax - lado * .55) + 'px;top:' + (ay - lado * .3) + 'px;width:' + lado * 1.1 + 'px;height:' + lado * .7 + 'px';
      carimbo.style.cssText = 'left:' + (ax - lado / 2) + 'px;top:' + (ay - alt * .84) + 'px;width:' + lado + 'px';
      cartao.append(sombra, carimbo);
      const P = (x, y, s, r) => 'translate(' + x + 'px,' + y + 'px) scale(' + s + ') rotate(' + r + 'deg)';
      anim(carimbo, [
        { transform: P(110, -190, 1.9, 24), opacity: 0, offset: 0, easing: 'cubic-bezier(.22,.8,.36,1)' },
        { transform: P(14, -86, 1.5, -6), opacity: 1, offset: .56, easing: 'ease-in-out' },
        { transform: P(18, -118, 1.58, -13), opacity: 1, offset: .76, easing: 'cubic-bezier(.7,0,.95,.5)' },
        { transform: P(0, 0, 1, 0), opacity: 1, offset: 1 },
      ], { duration: 760, easing: 'linear' });
      anim(sombra, [{ opacity: 0, transform: 'scale(1.9)' }, { opacity: .25, transform: 'scale(1.5)', offset: .6 }, { opacity: .1, transform: 'scale(1.7)', offset: .76 }, { opacity: .65, transform: 'scale(1)' }], { duration: 760, easing: 'linear' });
      await espera(760); if (fechado) return;

      // impacto
      if (op.aoImpacto) op.aoImpacto();
      casa.classList.add('marcado');
      anim(carimbo, [{ transform: P(0, 0, 1, 0), scale: '1 1' }, { transform: P(0, 2, 1, 0), scale: '1.09 .9', offset: .35 }, { transform: P(0, 0, 1, 0), scale: '1 1' }], { duration: 230 });
      anim(marca, [{ opacity: 0, scale: '1.22' }, { opacity: 1, scale: '.95', offset: .6 }, { opacity: sorte[3], scale: '1' }], { duration: 240, fill: 'none' });
      anim(cartao, [{ transform: 'none' }, { transform: 'translate(0,9px) scale(.985)' }, { transform: 'translate(-5px,-3px) rotate(-.7deg)' }, { transform: 'translate(4px,2px) rotate(.5deg)' }, { transform: 'translate(-2px,0)' }, { transform: 'none' }], { duration: 340, fill: 'none' });
      particulas(cartao, ax, ay, lado, anim, dia === N || hoje.marco);
      await espera(330); if (fechado) return;
      anim(carimbo, [{ transform: P(0, 0, 1, 0), opacity: 1 }, { transform: P(-26, -96, 1.34, -12), opacity: 1, offset: .55 }, { transform: P(-100, -230, 1.7, -26), opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.4,0,.7,.7)' });
      anim(sombra, [{ opacity: .65, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.8)' }], { duration: 380 });
      await espera(360); if (fechado) return;

      if (dia === N) {
        if (op.aoRasgar) op.aoRasgar();
        migalhas(cartao, anim);
        anim(canhoto, [
          { transform: 'none', easing: 'ease-in' },
          { transform: 'translate(0,-3px) rotate(.5deg)', offset: .22, easing: 'cubic-bezier(.4,0,.2,1)' },
          { transform: 'translate(-3px,17px) rotate(-3.6deg)', offset: .72, easing: 'ease-in-out' },
          { transform: 'translate(-2px,13px) rotate(-2.6deg)' },
        ], { duration: 620 });
        await espera(640); if (fechado) return;
      }

      // prêmio salta da casa para o painel
      anim(painel, [{ opacity: 0, transform: 'translateY(22px) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,1.45,.5,1)' });
      if (dia === N) festaFinal(ovl, cartao, casa, anim);
      const destinos = Array.from(painel.querySelectorAll('li img')), origem = (dia === N ? casa.querySelector('.tk-bau') : alvo).getBoundingClientRect();
      destinos.forEach((img, i) => {
        const rd = img.getBoundingClientRect(), voo = Object.assign(el('img', 'tk-voo'), { src: img.src, alt: '' });
        voo.style.cssText = 'left:' + rd.left + 'px;top:' + (rd.top - 0) + 'px;width:' + rd.width + 'px;height:' + rd.height + 'px';
        ovl.appendChild(voo); img.style.visibility = 'hidden';
        const dx = origem.left + origem.width / 2 - rd.left - rd.width / 2, dy = origem.top + origem.height / 2 - rd.top - rd.height / 2 - 22; // o painel ainda está subindo
        const a = anim(voo, [
          { transform: 'translate(' + dx + 'px,' + (dy + 22) + 'px) scale(.5)', opacity: 0 },
          { transform: 'translate(' + (dx * .8 + (i - (destinos.length - 1) / 2) * 34) + 'px,' + (dy - 48) + 'px) scale(1.7)', opacity: 1, offset: .38 },
          { transform: 'none', opacity: 1 },
        ], { duration: 640, delay: i * 90, easing: 'cubic-bezier(.45,.05,.35,1)' });
        const chega = () => { img.style.visibility = ''; voo.remove(); anim(img, [{ scale: '1.3' }, { scale: '1' }], { duration: 220, fill: 'none' }); };
        if (a.finished) a.finished.then(chega, chega); else chega();
      });
      await espera(660 + destinos.length * 90); if (fechado) return;
      carimbo.remove(); sombra.remove();
      entregar();
      await espera(250); if (fechado) return;
      liberar();
    })();

    return { fechar, elemento: ovl };
  }

  function particulas(cartao, x, y, lado, anim, forte) {
    const solta = (cls, i, n, alcance, dur, ouro) => {
      const p = el('i', cls + (ouro ? ' ouro' : ''));
      const a = (i / n) * Math.PI * 2 + (i % 3) * .21, r = alcance * (.75 + (i % 4) * .13);
      p.style.left = x + 'px'; p.style.top = y + 'px';
      cartao.appendChild(p);
      const fim = anim(p, [
        { transform: 'translate(-50%,-50%) translate(' + Math.cos(a) * lado * .34 + 'px,' + Math.sin(a) * lado * .24 + 'px) scale(1)', opacity: 1 },
        { transform: 'translate(-50%,-50%) translate(' + Math.cos(a) * r + 'px,' + (Math.sin(a) * r * .72 + 14) + 'px) scale(.2)', opacity: 0 },
      ], { duration: dur + (i % 3) * 70, easing: 'cubic-bezier(.12,.7,.3,1)' });
      if (fim.finished) fim.finished.then(() => p.remove(), () => p.remove());
    };
    for (let i = 0; i < 14; i++) solta('tk-tinta', i, 14, lado * .9, 480, false);
    for (let i = 0; i < 9; i++) solta('tk-poeira', i, 9, lado * .85, 620, false);
    if (forte) for (let i = 0; i < 18; i++) solta('tk-faisca', i, 18, lado * 1.6, 820, true);
    const onda = el('i', 'tk-onda'); onda.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + lado + 'px;height:' + lado + 'px';
    cartao.appendChild(onda);
    const o = anim(onda, [{ transform: 'translate(-50%,-50%) scale(.55)', opacity: .95 }, { transform: 'translate(-50%,-50%) scale(' + (forte ? 2.5 : 1.9) + ')', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.1,.7,.3,1)' });
    if (o.finished) o.finished.then(() => onda.remove(), () => onda.remove());
  }

  // fiapos de papel soltos quando o canhoto rasga
  function migalhas(cartao, anim) {
    const w = cartao.clientWidth, y = cartao.clientHeight * 760 / 1060;
    for (let i = 0; i < 16; i++) {
      const p = el('i', 'tk-fiapo'); p.style.left = (w * (.05 + i * .06)) + 'px'; p.style.top = y + 'px'; cartao.appendChild(p);
      const a = anim(p, [{ transform: 'translate(0,0) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + ((i % 5) - 2) * 9 + 'px,' + (24 + (i % 4) * 14) + 'px) rotate(' + (90 + i * 41) + 'deg)', opacity: 0 }], { duration: 480 + (i % 3) * 120, delay: i * 14, easing: 'cubic-bezier(.2,.6,.6,1)' });
      if (a.finished) a.finished.then(() => p.remove(), () => p.remove());
    }
  }

  // último dia: raios girando, o prêmio exclusivo cresce no meio do bilhete e chovem gemas
  function festaFinal(ovl, cartao, casa, anim) {
    const peca = casa.querySelector('.tk-joia') || casa.querySelector('.tk-bau');
    const palco = el('div', 'tk-palco', '<i class="tk-sol"></i><img alt="" src="' + peca.getAttribute('src') + '">');
    cartao.appendChild(palco);
    const j = peca.getBoundingClientRect(), p = palco.querySelector('img').getBoundingClientRect();
    const dx = j.left + j.width / 2 - p.left - p.width / 2, dy = j.top + j.height / 2 - p.top - p.height / 2, s = j.width / p.width;
    anim(palco.querySelector('img'), [
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ') rotate(0deg)' },
      { transform: 'translate(0,-14px) scale(1.14) rotate(7deg)', offset: .75 },
      { transform: 'none' },
    ], { duration: 820, easing: 'cubic-bezier(.35,.05,.25,1)' });
    const sol = palco.querySelector('.tk-sol');
    anim(sol, [{ opacity: 0, scale: '.3' }, { opacity: 1, scale: '1' }], { duration: 700, delay: 200 });
    anim(sol, [{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 14000, iterations: Infinity, easing: 'linear' });
    anim(palco.querySelector('img'), [{ translate: '0 0' }, { translate: '0 -8px' }, { translate: '0 0' }], { duration: 2200, delay: 820, iterations: Infinity, easing: 'ease-in-out' });
    for (let i = 0; i < 34; i++) {
      const g = el('i', 'tk-gema c' + (i % 5)); g.style.left = ((i * 37) % 100) + '%'; ovl.appendChild(g);
      const a = anim(g, [{ transform: 'translateY(-30px) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + ((i % 7) - 3) * 14 + 'px,' + innerHeight * 1.04 + 'px) rotate(' + (220 + i * 23) + 'deg)', opacity: .9 }], { duration: 1600 + (i % 6) * 190, delay: (i % 12) * 85, easing: 'cubic-bezier(.35,.1,.7,.9)' });
      if (a.finished) a.finished.then(() => g.remove(), () => g.remove());
    }
  }

  root.TicketAventura = API;
})(typeof window !== 'undefined' ? window : this);

/* Mesa: dois pop-ups raros, em momentos bons (logo depois de uma partida, de volta ao menu).
   1) Avaliar o app (Google Play, In-App Review nativo) + atalho para sugestão/bug (formulário "Sua opinião").
   2) Remover anúncios (💎 1200), só para quem ainda vê anúncio, depois de vários dias de uso.
   Nunca na abertura do app, no máximo um pop-up por sessão, com intervalos longos. Tudo fica no aparelho (localStorage). */
(function () {
  var BASE = ((document.currentScript && document.currentScript.src) || '').replace(/assets\/mesa-pops\.js.*$/, '') || '/';
  var CHAVE = 'mesa-pops-v1', DIA = 864e5, PLAY = 'https://play.google.com/store/apps/details?id=com.oddloom.mesa';
  var REGRAS = {
    aval: { dias: 3, idade: 2 * DIA, partidas: 5, intervalo: 21 * DIA, max: 3 },
    sa: { dias: 4, idade: 5 * DIA, anuncioMin: 20, intervalo: 10 * DIA, max: 4 },
    entrePops: 3 * DIA, esperaAbertura: 90e3, janelaPartida: 10 * 60e3
  };
  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } }
  function gravar(s) { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) {} }
  function hojeLocal() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  var cap = window.Capacitor;
  function nativo() { try { return !!(cap && cap.isNativePlatform && cap.isNativePlatform()); } catch (e) { return false; } }
  function plugin() { try { return cap && cap.Plugins && cap.Plugins.MesaAvaliacao; } catch (e) { return null; } }

  var s = ler(), agora0 = Date.now();
  if (!s.primeiro) s.primeiro = agora0;
  s.abertos = Math.max(+s.abertos || 0, (s.dias || []).length) + 1; /* 1o acesso nao mostra a Festa */
  gravar(s);
  s.dias = Array.isArray(s.dias) ? s.dias : [];
  if (s.dias.indexOf(hojeLocal()) < 0) { s.dias.push(hojeLocal()); s.dias = s.dias.slice(-40); }
  s.anuncioMin = +s.anuncioMin || 0;
  gravar(s);

  var base = null, pendente = 0, ganhou = false, mostrouNestaSessao = false, segAnuncio = 0;
  function conta() { return window.__mesaConta || null; }
  function estado() { var c = conta(); try { return c && c.estado ? c.estado() : null; } catch (e) { return null; } }
  function historico() { var e = estado(); return e && Array.isArray(e.historico) ? e.historico : null; }
  function maisNova(h) { var m = 0; for (var i = 0; i < h.length; i++) if ((+h[i].em || 0) > m) m = +h[i].em || 0; return m; }
  function telaLivre() {
    return document.visibilityState === 'visible' && !!document.querySelector('.barra') &&
      !document.querySelector('dialog[open], .pp-janela') && !emSala() && !document.querySelector('.mesa-anuncio-tela-cheia');
  }

  function naoHoje(t) { var n = window.__mesaNaoHoje; try { return !!(n && n.tem && n.tem(t)); } catch (e) { return false; } }
  function marcarNaoHoje(d, t) { var n = window.__mesaNaoHoje; if (n && n.por) n.por(d, t); return d; }
  function podeAvaliar(agora) {
    var r = REGRAS.aval, h = historico();
    if (naoHoje('aval')) return false;
    if (!(nativo() || /Android/i.test(navigator.userAgent)) || s.avaliouEm || (s.avalVezes || 0) >= r.max) return false;
    if (s.dias.length < r.dias || agora - s.primeiro < r.idade) return false;
    if (!h || h.length < r.partidas || !ganhou) return false;
    if (agora - (s.avalEm || 0) < r.intervalo || agora - (s.saEm || 0) < REGRAS.entrePops) return false;
    return true;
  }
  function podeSemAnuncios(agora) {
    var r = REGRAS.sa, c = conta();
    if (!c || !c.logado || !c.logado() || !c.semAnuncios || c.semAnuncios() || !c.comprarSemAnuncios) return false;
    if ((s.saVezes || 0) >= r.max || s.dias.length < r.dias || agora - s.primeiro < r.idade) return false;
    if (s.anuncioMin < r.anuncioMin) return false;
    if (agora - (s.saEm || 0) < r.intervalo || agora - (s.avalEm || 0) < REGRAS.entrePops) return false;
    return true;
  }

  var TX = {
    pt: { fechar: 'Fechar', avaliar: '⭐ Avaliar na Google Play', fb: '💬 Sugestão ou bug', depois: 'Agora não', avTit: 'Que partida!',
      avTxt: 'Sua nota na Google Play ajuda muita gente a encontrar a Mesa e leva só alguns segundos. Achou um bug ou tem uma ideia? Conta pra gente também.',
      saTit: 'Jogue sem anúncios', saTxt: 'Tire os banners de todas as abas e salas, pra sempre nesta conta. Pagamento único.', saBtn: 'Remover anúncios' },
    es: { fechar: 'Cerrar', avaliar: '⭐ Calificar en Google Play', fb: '💬 Sugerencia o error', depois: 'Ahora no', avTit: '¡Qué partida!',
      avTxt: 'Tu calificación en Google Play ayuda a mucha gente a encontrar Mesa y solo toma unos segundos. ¿Encontraste un error o tienes una idea? Cuéntanos también.',
      saTit: 'Juega sin anuncios', saTxt: 'Quita los banners de todas las pestañas y salas, para siempre en esta cuenta. Pago único.', saBtn: 'Quitar anuncios' },
    en: { fechar: 'Close', avaliar: '⭐ Rate on Google Play', fb: '💬 Suggestion or bug', depois: 'Not now', avTit: 'What a match!',
      avTxt: 'Your rating on Google Play helps lots of people find Mesa and takes just a few seconds. Found a bug or have an idea? Tell us too.',
      saTit: 'Play without ads', saTxt: 'Remove the banners from every tab and room, forever on this account. One-time payment.', saBtn: 'Remove ads' },
    ja: { fechar: '閉じる', avaliar: '⭐ Google Playで評価する', fb: '💬 ご意見・不具合の報告', depois: 'あとで', avTit: 'ナイスゲーム！',
      avTxt: 'Google Playでの評価は、多くの人がMesaを見つける助けになります。数秒で終わります。不具合やアイデアもぜひ教えてください。',
      saTit: '広告なしで遊ぼう', saTxt: 'このアカウントでは、すべてのタブとルームのバナー広告がずっと表示されなくなります。お支払いは1回だけです。', saBtn: '広告を消す' }
  };
  function tx() { var l = (document.documentElement.lang || 'pt').slice(0, 2); return TX[l] || TX.pt; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function janela(classe, arte, titulo, texto, extra, botoes) {
    var d = el('dialog', 'mpop ' + classe), c = el('div', 'mpop-corpo');
    var img = el('img', 'mpop-arte'); img.src = arte; img.alt = ''; img.decoding = 'async';
    var x = el('button', 'mpop-fechar', '×'); x.type = 'button'; x.setAttribute('aria-label', tx().fechar); x.onclick = function () { d.close(); };
    c.appendChild(img); c.appendChild(x); c.appendChild(el('h2', '', titulo));
    if (extra) c.appendChild(extra);
    c.appendChild(el('p', '', texto));
    var a = el('div', 'mpop-acoes');
    botoes.forEach(function (b) { var bt = el('button', b[0], b[1]); bt.type = 'button'; bt.onclick = function () { d.close(); b[2] && b[2](); }; a.appendChild(bt); });
    c.appendChild(a); d.appendChild(c);
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); d.showModal();
    var prim = a.querySelector('button'); if (prim) { try { prim.focus({ preventScroll: true }); } catch (e) {} }
    return d;
  }

  function abrirPlay() { try { if (nativo()) location.href = PLAY; else window.open(PLAY, '_blank', 'noopener'); } catch (e) {} }
  function avaliar() {
    s.avaliouEm = Date.now(); gravar(s);
    var p = plugin();
    if (!p || !p.pedir) return abrirPlay();
    var t0 = Date.now();
    p.pedir().then(function (r) {
      // Se a Play não mostrar a janela (cota do Google), ela volta na hora: abre a página do app na Play.
      if (!r || !r.ok || Date.now() - t0 < 700) abrirPlay();
    }).catch(abrirPlay);
  }
  function mostrarAvaliacao() {
    s.avalEm = Date.now(); s.avalVezes = (s.avalVezes || 0) + 1; gravar(s); mostrouNestaSessao = true;
    var fb = window.__mesaFeedback;
    var T = tx(), botoes = [['mpop-primario', T.avaliar, avaliar]];
    if (fb && fb.abrir) botoes.push(['mpop-secundario', T.fb, function () { fb.abrir('pop-avaliacao'); }]);
    botoes.push(['mpop-depois', T.depois, null]);
    return marcarNaoHoje(janela('aval', BASE + 'arte/nubo/lumi-campeoes.png', T.avTit, T.avTxt,
      el('div', 'mpop-estrelas', '★★★★★'), botoes), 'aval');
  }
  function mostrarSemAnuncios() {
    s.saEm = Date.now(); s.saVezes = (s.saVezes || 0) + 1; gravar(s); mostrouNestaSessao = true;
    var T = tx(), preco = el('div', 'mpop-preco', '💎 1200');
    return janela('sa', BASE + 'assets/mesa-sem-anuncios-3d.webp?v=2', T.saTit, T.saTxt, preco,
      [['botao mpop-comprar', T.saBtn, function () { var c = conta(); c && c.comprarSemAnuncios && c.comprarSemAnuncios(); }],
       ['mpop-depois', T.depois, null]]);
  }

  /* Presente de inauguracao: 1x por aparelho (popup) e 1x por conta Google (diamantes, o servidor garante). */
  var INAUG = 500, inaugT0 = Date.now(), inaugAberto = false;
  var TI = {
    pt: { tit: 'Presente de inauguração!', txt: 'Pra comemorar a inauguração do app, a Lumi está dando um presente para os primeiros usuários!',
      vip: '1 mês', btn: 'Receber presente', semConta: 'Entre com sua conta Google pra receber.', ok: 'Receber presente' },
    es: { tit: '¡Regalo de inauguración!', txt: 'Para celebrar la inauguración de la app, ¡Lumi está dando un regalo a los primeros usuarios!',
      vip: '1 mes', btn: 'Recibir regalo', semConta: 'Entra con tu cuenta de Google para recibirlo.', ok: 'Recibir regalo' },
    en: { tit: 'Grand opening gift!', txt: 'To celebrate the app’s grand opening, Lumi is giving a gift to the first players!',
      vip: '1 month', btn: 'Get gift', semConta: 'Sign in with Google to receive it.', ok: 'Get gift' },
    ja: { tit: 'オープン記念プレゼント！', txt: 'アプリのオープンを記念して、最初のプレイヤーのみなさんにLumiからプレゼント！',
      vip: '1か月', btn: 'プレゼントを受け取る', semConta: '受け取るにはGoogleアカウントでログインしてください。', ok: 'プレゼントを受け取る' }
  };
  function ti() { var l = (document.documentElement.lang || 'pt').slice(0, 2); return TI[l] || TI.pt; }
  function inaugInfo() { var e = estado(); return e && e.beneficios && e.beneficios.inauguracao || null; }
  function logadoGoogle() { var c = conta(); try { return !!(c && c.logado && c.logado()); } catch (e) { return false; } }
  function resgatar() { var c = conta(); return !!(c && c.resgatarInauguracao && c.resgatarInauguracao() !== false); }
  window.__mesaInaug = function (r) {
    if (!r) return;
    s.inaugPend = 0; s.inaugFeito = Date.now(); gravar(s); /* o presente aparece em Notificacoes (bundle) */
  };
  function mostrarInauguracao() {
    var T = ti(), logado = logadoGoogle(), info = inaugInfo();
    s.inaugVisto = Date.now(); gravar(s); inaugAberto = true;
    var preco = el('div', 'mpop-presentes');
    preco.appendChild(el('span', 'mpop-preco', '💎 ' + INAUG)); var pv = el('span', 'mpop-preco mpop-vip'); pv.appendChild(el('b', 'mpop-vip-selo', 'VIP')); pv.appendChild(document.createTextNode(T.vip)); preco.appendChild(pv);
    var d = janela('inaug', BASE + 'arte/nubo/lumi-inauguracao.webp?v=3', T.tit, T.txt, preco,
      [['botao mpop-comprar', logado ? T.btn : T.ok, function () {
        if (logado && info && info.disponivel) { if (!resgatar()) { s.inaugPend = 1; gravar(s); } }
        else { s.inaugPend = 1; gravar(s); }
      }]]);
    if (!logado) d.querySelector('.mpop-corpo').insertBefore(el('p', 'mpop-nota', T.semConta), d.querySelector('.mpop-acoes'));
    d.addEventListener('close', function () { inaugAberto = false; if (!logado) { s.inaugPend = 1; gravar(s); } });
    return d;
  }
  /* Quem ainda nao entrou com o Google so ve o presente depois da 1a partida (o presente pede a conta). */
  var TELAS_JOGO = '.domino-mesa, .tela-cartas, .tela-truco, .tela-botao, .damas-mesa, .tela-xadrez, .ludo-tela, .gartic-tela, .stop-tela, .bomb-tela, .art-tela, .tela-sinuca, .sinuca-tela, .sinuca-site';
  function esperaPartida() { var h = historico(); return !s.inaugVisto && !!conta() && !logadoGoogle() && !s.jogou && !(h && h.length); }
  window.__mesaInaugEsperando = function () { return !s.inaugVisto && !esperaPartida() && Date.now() - inaugT0 < 15000 || inaugAberto || festaEsperando(); };
  function passoInauguracao() {
    var agora = Date.now();
    if (!s.jogou && emSala() && document.querySelector(TELAS_JOGO)) { s.jogou = 1; gravar(s); }
    if (!s.inaugVisto) {
      if (!conta() && agora - inaugT0 < 12000) return true;
      if (esperaPartida()) return false;
      if (agora - inaugT0 < 2500 || !telaLivre()) return true;
      var logado = logadoGoogle(), info = inaugInfo();
      if (logado && !info && agora - inaugT0 < 12000) return true; /* espera o estado da conta */
      if (logado && info && !info.disponivel) { s.inaugVisto = agora; s.inaugPend = 0; gravar(s); return false; }
      if (logado && !info) { s.inaugVisto = agora; gravar(s); return false; } /* servidor antigo: nao promete presente */
      mostrarInauguracao(); return true;
    }
    if (s.inaugPend && !inaugAberto && logadoGoogle()) {
      var i = inaugInfo();
      if (i && !i.disponivel) { s.inaugPend = 0; gravar(s); }
      else if (i && i.disponivel && agora - (s.inaugTent || 0) > 15000) { s.inaugTent = agora; gravar(s); resgatar(); }
    }
    return false;
  }

  /* Aviso da Lumi (Festa de Inauguracao): em toda entrada no app enquanto a festa estiver ativa, depois do presente
     de 1o acesso e antes da fenix (a fila do bundle espera por __mesaInaugEsperando). Sem "Ocultar por hoje".
     Arte, texto ou "Juntar a festa" abrem a festa (window.__mesaEvento.abrir); o x so fecha o aviso. */
  var FESTA_FIM = 1798772399000, festaT0 = Date.now(), festaFeito = false, festaAberto = false, festaTimer = 0;
  var TF = {
    pt: { tit: 'Festa de Inauguração!', txt: 'A Lumi preparou missões especiais.', btn: 'Juntar a festa' },
    es: { tit: '¡Fiesta de Inauguración!', txt: 'Lumi preparó misiones especiales.', btn: 'Únete a la fiesta' },
    en: { tit: 'Grand Opening Party!', txt: 'Lumi prepared special missions.', btn: 'Join the party' },
    ja: { tit: 'オープン記念パーティー！', txt: 'Lumiが特別ミッションを用意しました。', btn: 'パーティーに参加' }
  };
  function tf() { var l = (document.documentElement.lang || 'pt').slice(0, 2); return TF[l] || TF.pt; }
  function emSala() { try { var p = new URLSearchParams(location.search); return p.has('mesa') || p.has('sala'); } catch (e) { return false; } }
  function festaEsperando() { return !festaFeito && Date.now() - festaT0 < 25000 || festaAberto; }
  function festaFim() { festaFeito = true; clearInterval(festaTimer); }
  function mostrarFesta() {
    var T = tf(), d = el('dialog', 'mfesta'), palco = el('div', 'mfesta-palco');
    festaFim(); festaAberto = true;
    var x = el('button', 'mfesta-fechar', '×'); x.type = 'button'; x.setAttribute('aria-label', tx().fechar);
    x.onclick = function (e) { e.stopPropagation(); d.close(); };
    var img = el('img', 'mfesta-arte'); img.src = BASE + 'arte/evento/lumi-aviso-festa.webp?v=3'; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    var bt = el('button', 'mfesta-btn', T.btn); bt.type = 'button';
    palco.appendChild(x); palco.appendChild(img); palco.appendChild(el('h2', '', T.tit)); palco.appendChild(el('p', '', T.txt)); palco.appendChild(bt);
    d.appendChild(palco);
    function abrirFesta() { d.close(); try { window.__mesaEvento && window.__mesaEvento.abrir && window.__mesaEvento.abrir(); } catch (e) {} }
    palco.addEventListener('click', function (e) { if (e.target !== x) abrirFesta(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { festaAberto = false; d.remove(); });
    document.body.appendChild(d); d.showModal();
    try { x.blur(); bt.blur(); } catch (e) {}
    return d;
  }
  function passoFesta() {
    if (festaFeito) return festaFim();
    var agora = Date.now();
    if (emSala()) return festaFim();
    if (!s.inaugVisto && !esperaPartida() || inaugAberto) { festaT0 = agora; return; } /* presente de 1o acesso primeiro */
    var hist = historico();
    if (!hist || !hist.length) { if (s.abertos < 2) return; } /* so apos 1a partida ou 2o acesso */
    if (agora - festaT0 >= 25000) return festaFim(); /* nao segura a fila pra sempre */
    if (agora - inaugT0 < 2500 || !telaLivre()) return;
    var e = estado(); if (!e || !e.beneficios) return; /* espera o estado da conta */
    var ev = e.beneficios.evento;
    if (ev ? !ev.ativo : agora > FESTA_FIM) return festaFim();
    mostrarFesta();
  }
  festaTimer = setInterval(passoFesta, 400);

  function passo() {
    var agora = Date.now();
    try { if (passoInauguracao()) return; } catch (e) {}
    if (document.visibilityState === 'visible' && (document.documentElement.classList.contains('mesa-admob-ativo') || document.querySelector('.mesa-anuncio:not([hidden])'))) {
      segAnuncio += 5; if (segAnuncio >= 60) { segAnuncio = 0; s.anuncioMin += 1; gravar(s); }
    }
    var h = historico();
    if (h && h.length) {
      var m = maisNova(h);
      if (base === null) base = m;
      else if (m > base) {
        base = m; pendente = agora;
        var ult = h.filter(function (x) { return +x.em === m; })[0];
        ganhou = !!ult && ult.resultado === 'ganhou';
      }
    }
    if (mostrouNestaSessao || !pendente) return;
    if (agora - pendente > REGRAS.janelaPartida) { pendente = 0; return; }
    if (agora - agora0 < REGRAS.esperaAbertura || !telaLivre()) return;
    if (podeAvaliar(agora)) { pendente = 0; mostrarAvaliacao(); }
    else if (podeSemAnuncios(agora)) { pendente = 0; mostrarSemAnuncios(); }
  }
  setInterval(passo, 5000); setTimeout(passo, 2600); setTimeout(passo, 4000);
  window.__mesaPops = { mostrar: function (t) { return t === 'sa' ? mostrarSemAnuncios() : t === 'inaug' ? mostrarInauguracao() : t === 'festa' ? mostrarFesta() : mostrarAvaliacao(); }, estado: function () { return JSON.parse(JSON.stringify(s)); } };
})();

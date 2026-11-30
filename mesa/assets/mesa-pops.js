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
      !document.querySelector('dialog[open]') && !document.querySelector('.mesa-anuncio-tela-cheia');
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
    if (naoHoje('sa')) return false;
    if (!c || !c.logado || !c.logado() || !c.semAnuncios || c.semAnuncios() || !c.comprarSemAnuncios) return false;
    if ((s.saVezes || 0) >= r.max || s.dias.length < r.dias || agora - s.primeiro < r.idade) return false;
    if (s.anuncioMin < r.anuncioMin) return false;
    if (agora - (s.saEm || 0) < r.intervalo || agora - (s.avalEm || 0) < REGRAS.entrePops) return false;
    return true;
  }

  var TX = {
    pt: { fechar: 'Fechar', avaliar: '⭐ Avaliar na Google Play', fb: '💬 Sugestão ou bug', depois: 'Agora não', avTit: 'Que partida! 🏆',
      avTxt: 'Sua nota na Google Play ajuda muita gente a encontrar a Mesa e leva só alguns segundos. Achou um bug ou tem uma ideia? Conta pra gente também.',
      saTit: 'Jogue sem anúncios', saTxt: 'Tire os banners de todas as abas e salas, pra sempre nesta conta. Pagamento único.', saBtn: 'Remover anúncios' },
    es: { fechar: 'Cerrar', avaliar: '⭐ Calificar en Google Play', fb: '💬 Sugerencia o error', depois: 'Ahora no', avTit: '¡Qué partida! 🏆',
      avTxt: 'Tu calificación en Google Play ayuda a mucha gente a encontrar Mesa y solo toma unos segundos. ¿Encontraste un error o tienes una idea? Cuéntanos también.',
      saTit: 'Juega sin anuncios', saTxt: 'Quita los banners de todas las pestañas y salas, para siempre en esta cuenta. Pago único.', saBtn: 'Quitar anuncios' },
    en: { fechar: 'Close', avaliar: '⭐ Rate on Google Play', fb: '💬 Suggestion or bug', depois: 'Not now', avTit: 'What a match! 🏆',
      avTxt: 'Your rating on Google Play helps lots of people find Mesa and takes just a few seconds. Found a bug or have an idea? Tell us too.',
      saTit: 'Play without ads', saTxt: 'Remove the banners from every tab and room, forever on this account. One-time payment.', saBtn: 'Remove ads' }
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
    return marcarNaoHoje(janela('sa', BASE + 'assets/mesa-sem-anuncios-3d.webp?v=2', T.saTit, T.saTxt, preco,
      [['botao mpop-comprar', T.saBtn, function () { var c = conta(); c && c.comprarSemAnuncios && c.comprarSemAnuncios(); }],
       ['mpop-depois', T.depois, null]]), 'sa');
  }

  /* Presente de inauguracao: 1x por aparelho (popup) e 1x por conta Google (diamantes, o servidor garante). */
  var INAUG = 500, inaugT0 = Date.now(), inaugAberto = false;
  var TI = {
    pt: { tit: 'A Mesa chegou no seu celular! 🎉', txt: 'Valeu por baixar o app! Pra comemorar a inauguração, a Lumi preparou um presente: 💎 ' + INAUG + ' diamantes. Dá pra levar um piloto do Gun Arena na Loja!',
      btn: 'Pegar meu presente 🎁', semConta: 'Entre com sua conta Google e o presente cai na hora.', ok: 'Bora jogar!',
      okTit: 'Presente entregue! 💎', okTxt: 'Os 💎 ' + INAUG + ' já estão na sua conta. Corre na Loja e escolhe seu piloto do Gun Arena!', jaTxt: 'Esta conta já recebeu o presente de inauguração. Divirta-se!' },
    es: { tit: '¡Mesa llegó a tu celular! 🎉', txt: '¡Gracias por descargar la app! Para celebrar la inauguración, Lumi preparó un regalo: 💎 ' + INAUG + ' diamantes. ¡Alcanza para un piloto de Gun Arena en la Tienda!',
      btn: 'Tomar mi regalo 🎁', semConta: 'Entra con tu cuenta de Google y el regalo llega al instante.', ok: '¡A jugar!',
      okTit: '¡Regalo entregado! 💎', okTxt: 'Los 💎 ' + INAUG + ' ya están en tu cuenta. ¡Ve a la Tienda y elige tu piloto de Gun Arena!', jaTxt: 'Esta cuenta ya recibió el regalo de inauguración. ¡Diviértete!' },
    en: { tit: 'Mesa is on your phone! 🎉', txt: 'Thanks for downloading the app! To celebrate the launch, Lumi has a gift for you: 💎 ' + INAUG + ' diamonds. Enough for a Gun Arena pilot in the Shop!',
      btn: 'Get my gift 🎁', semConta: 'Sign in with Google and the gift lands right away.', ok: "Let's play!",
      okTit: 'Gift delivered! 💎', okTxt: 'Your 💎 ' + INAUG + ' are in your account. Head to the Shop and pick your Gun Arena pilot!', jaTxt: 'This account already got the launch gift. Have fun!' }
  };
  function ti() { var l = (document.documentElement.lang || 'pt').slice(0, 2); return TI[l] || TI.pt; }
  function inaugInfo() { var e = estado(); return e && e.beneficios && e.beneficios.inauguracao || null; }
  function logadoGoogle() { var c = conta(); try { return !!(c && c.logado && c.logado()); } catch (e) { return false; } }
  function resgatar() { var c = conta(); return !!(c && c.resgatarInauguracao && c.resgatarInauguracao() !== false); }
  function mostrarInauguracaoOk(ja) {
    var T = ti();
    return janela('inaug inaug-ok', BASE + 'arte/beneficios-v2/diamantes.webp', ja ? T.tit : T.okTit, ja ? T.jaTxt : T.okTxt,
      ja ? null : el('div', 'mpop-preco', '💎 +' + INAUG), [['botao mpop-comprar', T.ok, null]]);
  }
  window.__mesaInaug = function (r) {
    if (!r) return;
    s.inaugPend = 0; s.inaugFeito = Date.now(); gravar(s);
    if (r.ganho > 0) setTimeout(function esperar() { if (!telaLivre()) return setTimeout(esperar, 800); mostrarInauguracaoOk(false); }, 300);
  };
  function mostrarInauguracao() {
    var T = ti(), logado = logadoGoogle(), info = inaugInfo();
    s.inaugVisto = Date.now(); gravar(s); inaugAberto = true;
    var preco = el('div', 'mpop-preco', '💎 ' + INAUG);
    var d = janela('inaug', BASE + 'arte/nubo/nubopresente.webp', T.tit, T.txt, preco,
      [['botao mpop-comprar', logado ? T.btn : T.ok, function () {
        if (logado && info && info.disponivel) { if (!resgatar()) { s.inaugPend = 1; gravar(s); } }
        else { s.inaugPend = 1; gravar(s); }
      }]]);
    if (!logado) d.querySelector('.mpop-corpo').insertBefore(el('p', 'mpop-nota', T.semConta), d.querySelector('.mpop-acoes'));
    d.addEventListener('close', function () { inaugAberto = false; if (!logado) { s.inaugPend = 1; gravar(s); } });
    return d;
  }
  window.__mesaInaugEsperando = function () { return !s.inaugVisto && Date.now() - inaugT0 < 15000 || inaugAberto; };
  function passoInauguracao() {
    var agora = Date.now();
    if (!s.inaugVisto) {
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
  window.__mesaPops = { mostrar: function (t) { return t === 'sa' ? mostrarSemAnuncios() : t === 'inaug' ? mostrarInauguracao() : t === 'inaug-ok' ? mostrarInauguracaoOk(false) : mostrarAvaliacao(); }, estado: function () { return JSON.parse(JSON.stringify(s)); } };
})();

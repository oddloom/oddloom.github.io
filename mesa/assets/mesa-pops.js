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

  function podeAvaliar(agora) {
    var r = REGRAS.aval, h = historico();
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
    return janela('aval', BASE + 'arte/nubo/lumi-campeoes.png', T.avTit, T.avTxt,
      el('div', 'mpop-estrelas', '★★★★★'), botoes);
  }
  function mostrarSemAnuncios() {
    s.saEm = Date.now(); s.saVezes = (s.saVezes || 0) + 1; gravar(s); mostrouNestaSessao = true;
    var T = tx(), preco = el('div', 'mpop-preco', '💎 1200');
    return janela('sa', BASE + 'assets/mesa-sem-anuncios-3d.webp?v=2', T.saTit, T.saTxt, preco,
      [['botao mpop-comprar', T.saBtn, function () { var c = conta(); c && c.comprarSemAnuncios && c.comprarSemAnuncios(); }],
       ['mpop-depois', T.depois, null]]);
  }

  function passo() {
    var agora = Date.now();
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
  setInterval(passo, 5000);
  window.__mesaPops = { mostrar: function (t) { return t === 'sa' ? mostrarSemAnuncios() : mostrarAvaliacao(); }, estado: function () { return JSON.parse(JSON.stringify(s)); } };
})();

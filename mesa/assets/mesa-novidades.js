/* Mesa — Tela ilustrada de atualização (app via /app-version) e novidades da versão (site e app).
   Mostra no máximo 1 vez por versão (localStorage) e nunca interrompe convite, mesa, sala ou pagamento. */
(function () {
  'use strict';

  var VERSAO_ATUAL = '1.0.22';
  var CODIGO_ATUAL = 24;
  var API_VERSAO = 'https://mesas-domino.officialoddloom.workers.dev/app-version';
  var PLAY_URL_PADRAO = 'https://play.google.com/store/apps/details?id=com.oddloom.mesa';
  var CHAVE_VISTO = 'mesa-novidades-visto';
  var CHAVE_ADIADO = 'mesa-atualizacao-adiada';
  var ADIA_MS = 24 * 60 * 60 * 1000;

  var TEXTOS = {
    pt: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: 'Novidades desta versão',
      btnContinuar: 'Continuar',
      badgeUpd: 'NOVA ATUALIZAÇÃO',
      tituloUpd: 'Atualização disponível',
      btnAtualizar: 'Atualizar na Play Store',
      btnDepois: 'Depois',
      fechar: 'Fechar',
      notas: [
        'Novos bichinhos no Bomb com capacetes animados e marcador de duplas.',
        'Navegação mais fluida entre abas com faixa de anúncio contínua.',
        'Dupla ranqueada no Gun Arena e resumo de cada rodada no Dominó.'
      ]
    },
    en: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: "What's new in this version",
      btnContinuar: 'Continue',
      badgeUpd: 'NEW UPDATE',
      tituloUpd: 'Update available',
      btnAtualizar: 'Update on Play Store',
      btnDepois: 'Later',
      fechar: 'Close',
      notas: [
        'New Bomb critters with animated helmets and team match markers.',
        'Smoother tab switching with a steady bottom banner.',
        'Ranked doubles in Gun Arena and a round summary in Dominoes.'
      ]
    },
    es: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: 'Novedades de esta versión',
      btnContinuar: 'Continuar',
      badgeUpd: 'NUEVA ACTUALIZACIÓN',
      tituloUpd: 'Actualización disponible',
      btnAtualizar: 'Actualizar en Play Store',
      btnDepois: 'Después',
      fechar: 'Cerrar',
      notas: [
        'Nuevos personajes en Bomb con cascos animados y marcador de parejas.',
        'Navegación más fluida entre pestañas con banner continuo.',
        'Parejas clasificatorias en Gun Arena y resumen de ronda en Dominó.'
      ]
    }
  };

  function idioma() {
    var raw = '';
    try { raw = localStorage.getItem('idioma') || ''; } catch (_) {}
    if (!raw) raw = document.documentElement.lang || navigator.language || 'pt';
    raw = String(raw).toLowerCase();
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('es')) return 'es';
    return 'pt';
  }

  function baseArte() {
    return location.pathname.indexOf('/mesa/') === 0 ? '/mesa/' : '/';
  }

  function ehNativo() {
    var c = window.Capacitor;
    return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform());
  }

  function contextoProtegido() {
    var p = new URLSearchParams(location.search);
    if (p.has('mesa') || p.has('sala') || p.has('pagamento') || p.has('convite')) return true;
    if (/\/(moderacao|termos)\b/.test(location.pathname)) return true;
    if (document.querySelector('.partida, .bomb-tela, .tela-sala, dialog[open], .mn-overlay')) return true;
    return false;
  }

  function pausarBanner(pausar) {
    window.__mesaPausaBanner = !!pausar;
    try { document.dispatchEvent(new Event('focusin')); } catch (_) {}
  }

  function iniciarParticulas(canvas) {
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return function () {};
    if (document.documentElement.dataset.grafico === 'leve') return function () {};
    var ctx = canvas.getContext('2d');
    if (!ctx) return function () {};
    var ativo = true;
    var raf = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    function ajustar() {
      var r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
    }
    ajustar();
    var pontos = Array.from({ length: 14 }, function (_, i) {
      return {
        x: Math.random(),
        y: Math.random() * 0.55,
        r: 1.3 + (i % 3) * 0.85,
        vy: 0.00018 + Math.random() * 0.00024,
        fase: Math.random() * Math.PI * 2,
        cor: i % 2 === 0 ? '255,224,130' : '125,244,255'
      };
    });
    function quadro(t) {
      if (!ativo) return;
      var w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < pontos.length; i++) {
        var pt = pontos[i];
        pt.y -= pt.vy;
        if (pt.y < -0.04) { pt.y = 0.58; pt.x = Math.random(); }
        var a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.002 + pt.fase));
        var px = (pt.x + Math.sin(t * 0.0008 + pt.fase) * 0.012) * w;
        var py = pt.y * h;
        ctx.beginPath();
        ctx.arc(px, py, pt.r * dpr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + pt.cor + ',' + a.toFixed(2) + ')';
        ctx.fill();
      }
      raf = requestAnimationFrame(quadro);
    }
    raf = requestAnimationFrame(quadro);
    return function () { ativo = false; cancelAnimationFrame(raf); };
  }

  function mostrar(modo, opts) {
    if (document.querySelector('.mn-overlay')) return;
    opts = opts || {};
    var lang = idioma();
    var tx = TEXTOS[lang] || TEXTOS.pt;
    var ehUpdate = modo === 'update';
    var notas = (Array.isArray(opts.notas) && opts.notas.length ? opts.notas : tx.notas).slice(0, 3);
    var versaoLabel = opts.versionName ? 'v' + opts.versionName : '';
    var badgeTxt = ehUpdate ? (tx.badgeUpd + (versaoLabel ? ' • ' + versaoLabel : '')) : tx.badgeNov;
    var tituloTxt = ehUpdate ? tx.tituloUpd : tx.tituloNov;
    var storeUrl = typeof opts.storeUrl === 'string' && /^https:\/\/play\.google\.com\//.test(opts.storeUrl)
      ? opts.storeUrl : PLAY_URL_PADRAO;

    var ov = document.createElement('div');
    ov.className = 'mn-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', tituloTxt);

    var card = document.createElement('div');
    card.className = 'mn-card';
    card.dataset.modo = ehUpdate ? 'update' : 'novidades';

    var img = document.createElement('img');
    img.className = 'mn-arte';
    img.src = baseArte() + 'arte/atualizacao-mesa.webp?v=1';
    img.alt = '';
    img.decoding = 'async';

    var canvas = document.createElement('canvas');
    canvas.className = 'mn-particulas';
    canvas.setAttribute('aria-hidden', 'true');

    var scrim = document.createElement('div');
    scrim.className = 'mn-scrim';

    var btnFechar = document.createElement('button');
    btnFechar.className = 'mn-fechar';
    btnFechar.type = 'button';
    btnFechar.setAttribute('aria-label', tx.fechar);
    btnFechar.textContent = '×';

    var topo = document.createElement('div');
    topo.className = 'mn-topo';
    var badge = document.createElement('span');
    badge.className = 'mn-badge';
    badge.textContent = badgeTxt;
    var titulo = document.createElement('h2');
    titulo.className = 'mn-titulo';
    titulo.textContent = tituloTxt;
    topo.append(badge, titulo);

    var rodape = document.createElement('div');
    rodape.className = 'mn-rodape';
    var painel = document.createElement('div');
    painel.className = 'mn-painel';

    var ul = document.createElement('ul');
    ul.className = 'mn-lista';
    notas.forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = String(item);
      ul.appendChild(li);
    });

    var acoes = document.createElement('div');
    acoes.className = 'mn-acoes';
    var pri = document.createElement('button');
    pri.type = 'button';
    pri.className = 'mn-btn mn-btn-pri';
    pri.textContent = ehUpdate ? tx.btnAtualizar : tx.btnContinuar;
    acoes.appendChild(pri);

    var pararParticulas = function () {};
    var fechado = false;

    function fechar(gravar) {
      if (fechado) return;
      fechado = true;
      document.removeEventListener('keydown', onKey);
      pararParticulas();
      if (gravar !== false) {
        try {
          if (ehUpdate && opts.versionCode) {
            localStorage.setItem(CHAVE_ADIADO, JSON.stringify({ code: opts.versionCode, em: Date.now() }));
          } else if (!ehUpdate) {
            localStorage.setItem(CHAVE_VISTO, VERSAO_ATUAL);
          }
        } catch (_) {}
      }
      ov.classList.add('mn-saindo');
      setTimeout(function () {
        ov.remove();
        pausarBanner(false);
      }, 220);
    }

    function onKey(e) {
      if (e.key === 'Escape') fechar(true);
    }

    if (ehUpdate) {
      pri.onclick = function () {
        try { window.open(storeUrl, '_blank', 'noopener'); } catch (_) { location.href = storeUrl; }
        fechar(true);
      };
      var sec = document.createElement('button');
      sec.type = 'button';
      sec.className = 'mn-btn mn-btn-sec';
      sec.textContent = tx.btnDepois;
      sec.onclick = function () { fechar(true); };
      acoes.appendChild(sec);
    } else {
      pri.onclick = function () { fechar(true); };
    }

    btnFechar.onclick = function () { fechar(true); };
    painel.append(ul, acoes);
    rodape.appendChild(painel);
    card.append(img, canvas, scrim, btnFechar, topo, rodape);
    ov.appendChild(card);

    pausarBanner(true);
    document.body.appendChild(ov);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(function () {
      ov.classList.add('mn-visivel');
      pararParticulas = iniciarParticulas(canvas);
      pri.focus();
    });
  }

  function foiAdiado(code) {
    try {
      var d = JSON.parse(localStorage.getItem(CHAVE_ADIADO) || 'null');
      return !!(d && d.code === code && Date.now() - Number(d.em || 0) < ADIA_MS);
    } catch (_) { return false; }
  }

  function tentarNovidades() {
    if (contextoProtegido()) return;
    try {
      if (localStorage.getItem(CHAVE_VISTO) === VERSAO_ATUAL) return;
    } catch (_) { return; }
    mostrar('novidades');
  }

  function iniciar() {
    if (contextoProtegido()) return;
    if (ehNativo()) {
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 5000);
      fetch(API_VERSAO, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (info) {
          clearTimeout(t);
          if (contextoProtegido()) return;
          if (info && Number(info.versionCode) > CODIGO_ATUAL && !foiAdiado(Number(info.versionCode))) {
            var lang = idioma();
            var notas = (info.notas && (info.notas[lang] || info.notas.pt)) || null;
            mostrar('update', {
              versionCode: Number(info.versionCode),
              versionName: info.versionName || '',
              storeUrl: info.storeUrl || PLAY_URL_PADRAO,
              notas: notas
            });
            return;
          }
          tentarNovidades();
        })
        .catch(function () {
          clearTimeout(t);
          tentarNovidades();
        });
    } else {
      tentarNovidades();
    }
  }

  window.__mesaNovidades = {
    versao: VERSAO_ATUAL,
    codigo: CODIGO_ATUAL,
    abrir: mostrar
  };

  function agendar() { setTimeout(iniciar, 600); }
  if (document.readyState === 'complete') agendar();
  else window.addEventListener('load', agendar, { once: true });
})();

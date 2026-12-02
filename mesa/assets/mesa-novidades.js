/* Mesa — Processo completo de atualização (obrigatória/opcional, carregando, erro, abrir Play) e novidades da versão.
   100% identidade visual da Mesa (ilustração, Lumi, moldura dourada, Nunito, partículas e sons respeitando mesa-audio.js). */
(function () {
  'use strict';

  var VERSAO_ATUAL = '1.0.23';
  var CODIGO_ATUAL = 26;
  var API_VERSAO = 'https://mesas-domino.officialoddloom.workers.dev/app-version';
  var PLAY_URL_PADRAO = 'https://play.google.com/store/apps/details?id=com.oddloom.mesa';
  var MARKET_URL = 'market://details?id=com.oddloom.mesa';
  var CHAVE_VISTO = 'mesa-novidades-visto';
  var CHAVE_ADIADO = 'mesa-atualizacao-adiada';
  var ADIA_MS = 24 * 60 * 60 * 1000;

  var TEXTOS = {
    pt: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: 'Novidades na Mesa!',
      subNov: 'Tudo pronto para sua próxima partida.',
      btnContinuar: 'Vamos jogar!',
      badgeUpd: 'NOVA VERSÃO',
      badgeObrig: 'ATUALIZAÇÃO OBRIGATÓRIA',
      tituloUpd: 'Atualize a Mesa!',
      subUpd: 'Tem novidades fresquinhas esperando você na Play Store.',
      subObrig: 'Esta versão antiga não é mais compatível. Atualize para continuar jogando.',
      btnAtualizar: 'Atualizar na Play Store',
      btnAbrindoPlay: 'Abrindo a Play Store…',
      btnTentarNovamente: 'Tentar de novo',
      btnDepois: 'Agora não',
      carregandoVer: 'Verificando se há atualização da Mesa…',
      erroRede: 'Sem conexão para conferir atualização. Verifique a internet e tente de novo.',
      erroPlay: 'Não foi possível abrir a Play Store automaticamente. Toque abaixo para tentar novamente.',
      fechar: 'Fechar',
      notas: [
        'Escolha seu personagem antes de jogar Gun Arena e Bomb.',
        'Gun Arena ranqueado balanceado por liga e salas de vídeo em sincronia (com BTS ARIRANG).',
        'Fluxo de atualização com visual da Mesa e banner leve nos chats e no Dominó.'
      ]
    },
    en: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: "What's new in Mesa!",
      subNov: 'All set for your next match.',
      btnContinuar: "Let's play!",
      badgeUpd: 'NEW VERSION',
      badgeObrig: 'REQUIRED UPDATE',
      tituloUpd: 'Update Mesa!',
      subUpd: 'Fresh improvements are waiting for you on Google Play.',
      subObrig: 'This older version is no longer supported. Update to keep playing.',
      btnAtualizar: 'Update on Play Store',
      btnAbrindoPlay: 'Opening Play Store…',
      btnTentarNovamente: 'Try again',
      btnDepois: 'Not now',
      carregandoVer: 'Checking for a Mesa update…',
      erroRede: 'No connection to check for updates. Check your internet and try again.',
      erroPlay: 'Could not open Play Store automatically. Tap below to try again.',
      fechar: 'Close',
      notas: [
        'Pick your character before starting Gun Arena and Bomb.',
        'Balanced Gun Arena ranked curve by league and synced watch rooms (with BTS ARIRANG).',
        'Mesa-styled update flow and a light banner in chats and Dominoes.'
      ]
    },
    es: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: '¡Novedades en Mesa!',
      subNov: 'Todo listo para tu próxima partida.',
      btnContinuar: '¡A jugar!',
      badgeUpd: 'NUEVA VERSIÓN',
      badgeObrig: 'ACTUALIZACIÓN OBLIGATORIA',
      tituloUpd: '¡Actualiza Mesa!',
      subUpd: 'Hay novedades esperándote en Google Play.',
      subObrig: 'Esta versión antigua ya no es compatible. Actualiza para seguir jugando.',
      btnAtualizar: 'Actualizar en Play Store',
      btnAbrindoPlay: 'Abriendo Play Store…',
      btnTentarNovamente: 'Intentar de nuevo',
      btnDepois: 'Ahora no',
      carregandoVer: 'Comprobando si hay actualización de Mesa…',
      erroRede: 'Sin conexión para comprobar actualizaciones. Revisa tu internet e intenta de nuevo.',
      erroPlay: 'No se pudo abrir Play Store automáticamente. Toca abajo para intentarlo de nuevo.',
      fechar: 'Cerrar',
      notas: [
        'Elige tu personaje antes de jugar Gun Arena y Bomb.',
        'Gun Arena clasificatorio equilibrado por liga y salas sincronizadas (con BTS ARIRANG).',
        'Flujo de actualización estilo Mesa y banner ligero en chats y Dominó.'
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

  // Som leve com Web Audio respeitando volume de efeitos de mesa-audio.js
  function tocarSom(tipo) {
    try {
      var vol = 0.5;
      if (window.__mesaAudio && typeof window.__mesaAudio.efeitos === 'function') {
        vol = Number(window.__mesaAudio.efeitos()) / 100;
      } else {
        var raw = localStorage.getItem('mesa-vol-efeitos');
        if (raw !== null) vol = Math.max(0, Math.min(1, Number(raw) / 100));
      }
      if (!(vol > 0.01)) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ac = new AC();
      var now = ac.currentTime;
      var notas = tipo === 'abrir' ? [523.25, 659.25, 783.99] : tipo === 'erro' ? [330, 246.94] : [659.25, 880];
      notas.forEach(function (freq, idx) {
        var osc = ac.createOscillator();
        var g = ac.createGain();
        osc.type = tipo === 'erro' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);
        g.gain.setValueAtTime(0.0001, now + idx * 0.065);
        g.gain.exponentialRampToValueAtTime(0.07 * vol, now + idx * 0.065 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.22);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.24);
      });
      setTimeout(function () { try { ac.close(); } catch (_) {} }, 600);
    } catch (_) {}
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
    var pontos = Array.from({ length: 16 }, function (_, i) {
      return {
        x: Math.random(),
        y: Math.random() * 0.58,
        r: 1.4 + (i % 3) * 0.9,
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
        if (pt.y < -0.04) { pt.y = 0.60; pt.x = Math.random(); }
        var a = 0.26 + 0.48 * (0.5 + 0.5 * Math.sin(t * 0.0022 + pt.fase));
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
    var anterior = document.querySelector('.mn-overlay');
    if (anterior) anterior.remove();
    opts = opts || {};
    var lang = idioma();
    var tx = TEXTOS[lang] || TEXTOS.pt;
    var ehUpdate = modo === 'update';
    var ehCarregando = modo === 'carregando';
    var ehErro = modo === 'erro';
    var obrigatoria = !!(ehUpdate && opts.obrigatoria);
    var notas = (Array.isArray(opts.notas) && opts.notas.length ? opts.notas : tx.notas).slice(0, 3);
    var versaoLabel = opts.versionName ? 'v' + opts.versionName : '';
    var badgeTxt = obrigatoria
      ? (tx.badgeObrig + (versaoLabel ? ' • ' + versaoLabel : ''))
      : ehUpdate
        ? (tx.badgeUpd + (versaoLabel ? ' • ' + versaoLabel : ''))
        : tx.badgeNov;
    var tituloTxt = (ehUpdate || ehCarregando || ehErro) ? tx.tituloUpd : tx.tituloNov;
    var subTxt = obrigatoria ? tx.subObrig : ehUpdate ? tx.subUpd : tx.subNov;
    var storeUrl = typeof opts.storeUrl === 'string' && /^https:\/\/play\.google\.com\//.test(opts.storeUrl)
      ? opts.storeUrl : PLAY_URL_PADRAO;

    var ov = document.createElement('dialog');
    ov.className = 'mn-overlay';
    ov.setAttribute('aria-label', tituloTxt);
    ov.addEventListener('cancel', function (e) {
      e.preventDefault();
      if (!obrigatoria) fechar(true);
    });

    var card = document.createElement('div');
    card.className = 'mn-card';
    card.dataset.modo = (ehUpdate || ehCarregando || ehErro) ? 'update' : 'novidades';
    if (obrigatoria) card.dataset.obrigatoria = '1';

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
    if (obrigatoria) btnFechar.hidden = true;

    var topo = document.createElement('div');
    topo.className = 'mn-topo';
    var marcaLinha = document.createElement('div');
    marcaLinha.className = 'mn-marca-linha';
    var selo = document.createElement('span');
    selo.className = 'mn-lumi-selo';
    var lumiImg = document.createElement('img');
    lumiImg.src = baseArte() + 'arte/nubo/lumi-inauguracao-avatar.webp';
    lumiImg.alt = 'Lumi';
    lumiImg.onerror = function () { lumiImg.src = baseArte() + 'arte/nubo/icone-mesa.png'; };
    selo.appendChild(lumiImg);
    var badge = document.createElement('span');
    badge.className = 'mn-badge';
    badge.textContent = badgeTxt;
    marcaLinha.append(selo, badge);

    var titulo = document.createElement('h2');
    titulo.className = 'mn-titulo';
    titulo.textContent = tituloTxt;
    var sub = document.createElement('p');
    sub.className = 'mn-subtitulo';
    sub.textContent = subTxt;
    topo.append(marcaLinha, titulo, sub);

    var rodape = document.createElement('div');
    rodape.className = 'mn-rodape';
    var painel = document.createElement('div');
    painel.className = 'mn-painel';

    var estadoEl = document.createElement('div');
    estadoEl.className = 'mn-estado';
    function setEstado(tipo, msg) {
      estadoEl.className = 'mn-estado' + (tipo ? ' ativo ' + tipo : '');
      estadoEl.replaceChildren();
      if (!tipo) return;
      var ic = document.createElement('span');
      ic.className = tipo === 'carregando' ? 'mn-dado-spin' : '';
      ic.textContent = tipo === 'carregando' ? '🎲' : '⚠️';
      var sp = document.createElement('span');
      sp.textContent = msg;
      estadoEl.append(ic, sp);
    }

    var ul = document.createElement('ul');
    ul.className = 'mn-lista';
    if (!ehCarregando && !ehErro) {
      notas.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = String(item);
        ul.appendChild(li);
      });
    } else {
      ul.style.display = 'none';
    }

    var acoes = document.createElement('div');
    acoes.className = 'mn-acoes';
    var pri = document.createElement('button');
    pri.type = 'button';
    pri.className = 'mn-btn mn-btn-pri';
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
          if (ehUpdate && !obrigatoria && opts.versionCode) {
            localStorage.setItem(CHAVE_ADIADO, JSON.stringify({ code: opts.versionCode, em: Date.now() }));
          } else if (modo === 'novidades') {
            localStorage.setItem(CHAVE_VISTO, VERSAO_ATUAL);
          }
        } catch (_) {}
      }
      ov.classList.add('mn-saindo');
      setTimeout(function () {
        try { if (ov.open) ov.close(); } catch (_) {}
        ov.remove();
        pausarBanner(false);
      }, 220);
    }

    function onKey(e) {
      if (e.key === 'Escape' && !obrigatoria) fechar(true);
    }

    if (ehCarregando) {
      setEstado('carregando', opts.mensagem || tx.carregandoVer);
      pri.textContent = tx.btnAbrindoPlay;
      pri.disabled = true;
    } else if (ehErro) {
      setEstado('erro', opts.mensagem || tx.erroRede);
      pri.textContent = tx.btnTentarNovamente;
      pri.onclick = function () {
        tocarSom('clique');
        if (typeof opts.aoTentar === 'function') opts.aoTentar();
        else verificarAgora(true);
      };
      var secE = document.createElement('button');
      secE.type = 'button';
      secE.className = 'mn-btn mn-btn-sec';
      secE.textContent = tx.btnDepois;
      secE.onclick = function () { tocarSom('clique'); fechar(false); };
      acoes.appendChild(secE);
    } else if (ehUpdate) {
      pri.textContent = tx.btnAtualizar;
      pri.onclick = function () {
        tocarSom('clique');
        if (navigator.onLine === false) {
          tocarSom('erro');
          setEstado('erro', tx.erroRede);
          return;
        }
        pri.disabled = true;
        pri.textContent = tx.btnAbrindoPlay;
        setEstado('carregando', tx.btnAbrindoPlay);
        var abriu = false;
        try {
          if (ehNativo()) {
            location.href = MARKET_URL;
            setTimeout(function () {
              if (!document.hidden) {
                try { window.open(storeUrl, '_blank', 'noopener'); } catch (_) { location.href = storeUrl; }
              }
            }, 900);
            abriu = true;
          } else {
            var w = window.open(storeUrl, '_blank', 'noopener');
            abriu = !!w;
            if (!abriu) location.href = storeUrl;
          }
        } catch (_) {
          abriu = false;
        }
        setTimeout(function () {
          if (fechado) return;
          pri.disabled = false;
          pri.textContent = tx.btnAtualizar;
          if (!abriu) {
            tocarSom('erro');
            setEstado('erro', tx.erroPlay);
          } else if (!obrigatoria) {
            fechar(true);
          } else {
            setEstado('', '');
          }
        }, 1600);
      };
      if (!obrigatoria) {
        var sec = document.createElement('button');
        sec.type = 'button';
        sec.className = 'mn-btn mn-btn-sec';
        sec.textContent = tx.btnDepois;
        sec.onclick = function () { tocarSom('clique'); fechar(true); };
        acoes.appendChild(sec);
      }
    } else {
      pri.textContent = tx.btnContinuar;
      pri.onclick = function () { tocarSom('clique'); fechar(true); };
    }

    btnFechar.onclick = function () { if (!obrigatoria) { tocarSom('clique'); fechar(true); } };
    painel.append(estadoEl, ul, acoes);
    rodape.appendChild(painel);
    card.append(img, canvas, scrim, btnFechar, topo, rodape);
    ov.appendChild(card);

    pausarBanner(true);
    document.body.appendChild(ov);
    try { ov.showModal(); } catch (_) { ov.setAttribute('open', ''); }
    document.addEventListener('keydown', onKey);
    tocarSom(ehErro ? 'erro' : 'abrir');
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

  function verificarAgora(mostrarEstados) {
    if (!mostrarEstados && contextoProtegido()) return;
    if (mostrarEstados) mostrar('carregando');
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 5500);
    fetch(API_VERSAO, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (info) {
        clearTimeout(t);
        if (!mostrarEstados && contextoProtegido()) return;
        if (info && Number(info.versionCode) > CODIGO_ATUAL) {
          var obrig = !!(info.obrigatoria || (Number(info.minVersionCode) > CODIGO_ATUAL));
          if (obrig || mostrarEstados || !foiAdiado(Number(info.versionCode))) {
            var lang = idioma();
            var notas = (info.notas && (info.notas[lang] || info.notas.pt)) || null;
            mostrar('update', {
              versionCode: Number(info.versionCode),
              versionName: info.versionName || '',
              obrigatoria: obrig,
              storeUrl: info.storeUrl || PLAY_URL_PADRAO,
              notas: notas
            });
            return;
          }
        }
        if (mostrarEstados) {
          mostrar('novidades');
        } else {
          tentarNovidades();
        }
      })
      .catch(function () {
        clearTimeout(t);
        if (mostrarEstados) {
          mostrar('erro', { aoTentar: function () { verificarAgora(true); } });
        } else {
          tentarNovidades();
        }
      });
  }

  function iniciar() {
    if (contextoProtegido()) return;
    if (ehNativo()) verificarAgora(false);
    else tentarNovidades();
  }

  window.__mesaNovidades = {
    versao: VERSAO_ATUAL,
    codigo: CODIGO_ATUAL,
    abrir: mostrar,
    verificar: function () { verificarAgora(true); }
  };

  function agendar() { setTimeout(iniciar, 600); }
  if (document.readyState === 'complete') agendar();
  else window.addEventListener('load', agendar, { once: true });
})();

/* Mesa Fase 2: medição local dos 4 marcos (abriu, comecou, terminou, revanche).
   Sem dados pessoais e sem envio externo; grava apenas no aparelho (localStorage). */
(function () {
  'use strict';
  var CHAVE = 'mesa-fase2-eventos';
  var MAX = 200;
  var t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  var toques = 0;
  var ultimoToqueTs = 0;
  var contexto = /\/mascotes(\/|$)/.test(location.pathname) ? 'mascotes'
    : /\/pioes(\/|$)/.test(location.pathname) ? 'pioes' : 'mesa';

  function agoraPerf() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  function ler() {
    try {
      var raw = localStorage.getItem(CHAVE);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function gravar(arr) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(arr.slice(-MAX)));
    } catch (e) {}
  }

  function limpar() {
    toques = 0;
    t0 = agoraPerf();
    try { localStorage.removeItem(CHAVE); } catch (e) {}
  }

  function registrar(tipo, info) {
    if (tipo !== 'abriu' && tipo !== 'comecou' && tipo !== 'terminou' && tipo !== 'revanche') return null;
    var d = info || {};
    var ev = {
      tipo: tipo,
      jogo: String(d.jogo || contexto).slice(0, 32),
      modo: String(d.modo || (contexto === 'mesa' ? 'app' : 'offline')).slice(0, 24),
      em: Date.now(),
      desdeAberturaMs: Math.max(0, Math.round(agoraPerf() - t0)),
      toques: toques
    };
    var lista = ler();
    lista.push(ev);
    gravar(lista);
    window.__mesaFase2Ultimo = ev;
    return ev;
  }

  function resumo() {
    var lista = ler();
    var c = { abriu: 0, comecou: 0, terminou: 0, revanche: 0 };
    for (var i = 0; i < lista.length; i++) {
      if (c[lista[i].tipo] != null) c[lista[i].tipo]++;
    }
    return { total: lista.length, contagem: c, eventos: lista };
  }

  document.addEventListener('pointerdown', function () {
    var now = agoraPerf();
    if (now - ultimoToqueTs > 60) {
      toques++;
      ultimoToqueTs = now;
    }
  }, true);

  document.addEventListener('click', function (ev) {
    var now = agoraPerf();
    if (now - ultimoToqueTs > 120) {
      toques++;
      ultimoToqueTs = now;
    }
    if (contexto === 'mascotes') {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-a]') : null;
      if (!btn) return;
      var a = btn.getAttribute('data-a');
      if (a === 'de-novo') registrar('revanche', { jogo: 'mascotes', modo: 'offline' });
      else if (a === 'lutar' || a === 'iniciar-luta' || a === 'ir' && btn.getAttribute('data-t') === 'luta') {
        registrar('comecou', { jogo: 'mascotes', modo: 'offline' });
      }
    } else if (contexto === 'pioes') {
      var pb = ev.target && ev.target.closest ? ev.target.closest('[data-a]') : null;
      if (!pb) return;
      var pa = pb.getAttribute('data-a');
      if (pa === 'lutar' || pa === 'lancar') registrar('comecou', { jogo: 'pioes', modo: 'offline' });
      else if (pa === 'revanche' || pa === 'de-novo' || pa === 'repetir') registrar('revanche', { jogo: 'pioes', modo: 'offline' });
    }
  }, true);

  // Observador leve para detectar fim de luta em Mascotes e Piões sem tocar no motor
  if (contexto === 'mascotes' || contexto === 'pioes') {
    var fimVisto = false;
    var obs = new MutationObserver(function () {
      var temFim = contexto === 'mascotes'
        ? !!document.querySelector('#app [data-a="de-novo"]')
        : !!document.querySelector('[data-a="revanche"], [data-a="de-novo"], .resultado-luta');
      if (temFim && !fimVisto) {
        fimVisto = true;
        registrar('terminou', { jogo: contexto, modo: 'offline' });
      } else if (!temFim && fimVisto) {
        fimVisto = false;
      }
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    else document.addEventListener('DOMContentLoaded', function () {
      if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    });
  }

  window.__mesaFase2 = {
    ler: ler,
    limpar: limpar,
    registrar: registrar,
    resumo: resumo,
    getToques: function () { return toques; },
    resetRelogio: function () { t0 = agoraPerf(); toques = 0; }
  };

  registrar('abriu', { jogo: contexto, modo: contexto === 'mesa' ? 'app' : 'offline' });
})();

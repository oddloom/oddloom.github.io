/* Mesa: campanhas e App Links. Os eventos ficam no aparelho; nada é enviado a terceiros. */
(function () {
  var CHAVE = 'mesa-campanha-origem', EVENTOS = 'mesa-campanha-eventos';
  var CAMPANHAS = /^(google|google[_-]?ads|adwords|ads|meta|facebook|instagram|tiktok|youtube|organic|direct)([_-].*)?$/i;
  var CODIGO = /^[A-Z0-9]{4,8}$/i;
  function lerUrl(s) {
    try { return new URL(s, location.href); } catch (e) { return null; }
  }
  function normalizar(u) {
    if (!u) return null;
    if (u.protocol === 'mesa:') {
      if (u.hostname.toLowerCase() !== 'room') return null;
      var codigo;
      try { codigo = decodeURIComponent(u.pathname.split('/')[1] || '').toUpperCase(); } catch (e) { return null; }
      if (!CODIGO.test(codigo)) return null;
      var destino = new URL(location.href);
      destino.searchParams.set('sala', codigo);
      u.searchParams.forEach(function (v, k) { destino.searchParams.set(k, v.slice(0, 120)); });
      destino.searchParams.set('sala', codigo);
      if (!destino.searchParams.has('origem')) destino.searchParams.set('origem', 'deeplink');
      return normalizar(destino);
    }
    var mesa = u.searchParams.get('mesa');
    if (mesa && (!CODIGO.test(mesa) || CAMPANHAS.test(mesa))) {
      if (!u.searchParams.has('campanha')) u.searchParams.set('campanha', mesa.slice(0, 120));
      u.searchParams.delete('mesa');
      if (location.search !== u.search) history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
    return u;
  }
  function params(u) {
    var r = {}, p = u && u.searchParams;
    if (!p) return r;
    ['convite', 'mesa', 'sala', 'origem', 'campanha', 'ref', 'utm_source', 'utm_campaign', 'utm_medium', 'utm_content', 'gclid', 'fbclid'].forEach(function (k) {
      var v = p.get(k);
      if (v) r[k] = v.slice(0, 120);
    });
    return r;
  }
  function registrarEvento(evento) {
    try {
      var lista = JSON.parse(localStorage.getItem(EVENTOS) || '[]');
      if (!Array.isArray(lista)) lista = [];
      lista.push(evento);
      localStorage.setItem(EVENTOS, JSON.stringify(lista.slice(-200)));
    } catch (e) {}
    window.__mesaCampanhaUltimoEvento = evento;
  }
  function registrarClique(p, u) {
    if (!Object.keys(p).some(function (k) { return /^(convite|mesa|sala|origem|campanha|utm_|gclid|fbclid)/.test(k); })) return;
    var identidade = JSON.stringify(Object.keys(p).sort().map(function (k) { return [k, p[k]]; }));
    try {
      if (sessionStorage.getItem('mesa-clique-visto') === identidade) return;
      sessionStorage.setItem('mesa-clique-visto', identidade);
    } catch (e) {}
    registrarEvento({ tipo: 'clique', em: Date.now(), origem: p.origem || p.utm_source || p.campanha || p.gclid || p.fbclid || '', convite: p.convite || '', sala: p.sala || '', url: u ? u.href.slice(0, 500) : location.href.slice(0, 500) });
  }
  function registrar(p, u) {
    var antigo = {};
    try { antigo = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) {}
    var registro = Object.assign({}, p, { url: u ? u.href.slice(0, 500) : location.href.slice(0, 500), em: Date.now() });
    if (antigo.primeiraOrigem) registro.primeiraOrigem = antigo.primeiraOrigem;
    else if (p.origem || p.utm_source || p.campanha || p.gclid || p.fbclid) registro.primeiraOrigem = p.origem || p.utm_source || p.campanha || p.gclid || p.fbclid;
    try { localStorage.setItem(CHAVE, JSON.stringify(registro)); } catch (e) {}
    window.__mesaCampanha = registro;
    registrarClique(p, u);
    return registro;
  }
  function observarEntradas() {
    var original = history.replaceState;
    history.replaceState = function () {
      var antes = lerUrl(location.href), resultado = original.apply(this, arguments), depois = lerUrl(location.href);
      var codigo = depois && depois.searchParams.get('sala');
      if (codigo && !(antes && antes.searchParams.get('sala'))) {
        codigo = codigo.toUpperCase();
        var chave = 'mesa-sala-entrada:' + codigo, registrar = true;
        try { registrar = sessionStorage.getItem(chave) !== '1'; if (registrar) sessionStorage.setItem(chave, '1'); } catch (e) {}
        if (registrar) registrarEvento({ tipo: 'entrada_sala', em: Date.now(), sala: codigo, origem: window.__mesaCampanha && (window.__mesaCampanha.primeiraOrigem || window.__mesaCampanha.origem || window.__mesaCampanha.utm_source || window.__mesaCampanha.campanha) || '', url: depois.href.slice(0, 500) });
      }
      return resultado;
    };
  }
  function abrirConvite(p) {
    if (!p.convite) return;
    try {
      if (sessionStorage.getItem('mesa-convite-lido') === p.convite) return;
    } catch (e) {}
    var tent = 0, abriuAmigos = false, iv = setInterval(function () {
      if (document.querySelector('dialog[open]')) {
        if (++tent > 120) clearInterval(iv);
        return;
      }
      var a = document.querySelector('.cv-atalho');
      if (!a && !abriuAmigos) {
        var aba = document.querySelector('[data-aba="amigos"]');
        if (aba) { abriuAmigos = true; aba.click(); }
      }
      a = document.querySelector('.cv-atalho');
      if (a) {
        clearInterval(iv);
        try { sessionStorage.setItem('mesa-convite-lido', p.convite); } catch (e) {}
        a.click();
      }
      else if (++tent > 120) clearInterval(iv);
    }, 250);
  }
  function aplicar(p, u, externo) {
    registrar(p, u);
    if (!externo) { abrirConvite(p); return; }
    var chave = u ? u.href : '';
    try {
      if (sessionStorage.getItem('mesa-link-visto') === chave) return;
      sessionStorage.setItem('mesa-link-visto', chave);
    } catch (e) {}
    var atual = new URL(location.href);
    Object.keys(p).forEach(function (k) { atual.searchParams.set(k, p[k]); });
    location.replace(atual.pathname + atual.search + atual.hash);
  }
  observarEntradas();
  var inicial = normalizar(lerUrl(location.href));
  aplicar(params(inicial), inicial, false);
  var cap = globalThis.Capacitor;
  var plugin = cap && (cap.Plugins && cap.Plugins.MesaLink || (cap.registerPlugin && cap.registerPlugin('MesaLink')));
  if (plugin && plugin.getPending) {
    Promise.resolve(plugin.getPending()).then(function (r) {
      var u = r && r.url && normalizar(lerUrl(r.url));
      if (u && u.searchParams && Array.from(u.searchParams.keys()).length) aplicar(params(u), u, true);
      if (plugin.consume) Promise.resolve(plugin.consume()).catch(function () {});
    }).catch(function () {});
  }
  if (plugin && plugin.addListener) {
    Promise.resolve(plugin.addListener('deepLink', function (e) {
      var u = e && e.url && normalizar(lerUrl(e.url));
      if (u) aplicar(params(u), u, true);
    })).catch(function () {});
  }
  window.__mesaCampanhaLerEventos = function () {
    try { return JSON.parse(localStorage.getItem(EVENTOS) || '[]'); } catch (e) { return []; }
  };
})();

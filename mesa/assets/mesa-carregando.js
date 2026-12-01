/* Mesa: tela "Preparando a mesa" com preenchimento pelo carregamento real.
   Etapas: conectado ao servidor (15%), mesa recebida (30%), depois cada arquivo da tela
   (imagens, fundos, modelos e fontes) até 95%. 100% só quando nada mais está pendente.
   Se algum arquivo falhar ou demorar demais, a mesa abre sem os dados ficarem cheios. */
(function () {
  'use strict';

  var QUIETO_MS = 400;    // tempo sem nada pendente para considerar pronto
  var CHEIO_MS = 380;     // tempo para ver os dados cheios antes de sair
  var AVISO_MS = 8000;    // aviso de demora e botão de voltar
  var LIMITE_MS = 20000;  // com a mesa já na tela, não segura além disso
  var ARQUIVO = /\.(webp|png|jpe?g|gif|svg|avif|glb|gltf|bin|json|woff2?)(\?|#|$)/i;

  var atual = null;
  var ImagemOriginal = window.Image;
  var fetchOriginal = window.fetch;

  // Imagens e arquivos pedidos pelo código enquanto a tela de carregamento está aberta.
  function ImagemVigiada(w, h) {
    var img = arguments.length > 1 ? new ImagemOriginal(w, h)
      : arguments.length ? new ImagemOriginal(w) : new ImagemOriginal();
    if (atual) atual.imagens.add(img);
    return img;
  }
  ImagemVigiada.prototype = ImagemOriginal.prototype;
  window.Image = ImagemVigiada;

  window.fetch = function (alvo) {
    var promessa = fetchOriginal.apply(this, arguments);
    var carga = atual;
    var url = typeof alvo === 'string' ? alvo : (alvo && alvo.url) || String(alvo || '');
    if (!carga || !ARQUIVO.test(url)) return promessa;
    var pedido = { feito: false, falhou: false };
    carga.pedidos.push(pedido);
    promessa.then(function (r) { pedido.feito = true; pedido.falhou = !r.ok; },
      function () { pedido.feito = true; pedido.falhou = true; });
    return promessa;
  };

  var TEXTOS = {
    pt: ['Está demorando mais que o normal…', 'Voltar ao início'],
    en: ['This is taking longer than usual…', 'Back to home'],
    es: ['Está tardando más de lo normal…', 'Volver al inicio'],
    ja: ['通常より時間がかかっています…', 'ホームに戻る']
  };

  function desenhar(carga, p) {
    if (p <= carga.p) return;
    carga.p = p;
    carga.tela.style.setProperty('--mc-p', p.toFixed(3));
    carga.tela.setAttribute('data-progresso', String(Math.round(p * 100)));
  }

  function encerrar(carga) {
    if (atual !== carga) return;
    atual = null;
    clearInterval(carga.relogio);
    carga.olho.disconnect();
    carga.tela.remove();
  }

  function visivel(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 &&
      r.top < innerHeight && r.left < innerWidth;
  }

  // Descobre o que a tela da mesa está usando: <img> e imagens de fundo.
  function procurar(carga) {
    var lista = carga.raiz.querySelectorAll('*');
    for (var i = 0; i < lista.length; i++) {
      var el = lista[i];
      if (el.tagName === 'IMG') {
        if (el.getAttribute('src') && !(el.loading === 'lazy' && !visivel(el))) carga.imagens.add(el);
      }
      var estilos = [getComputedStyle(el), getComputedStyle(el, '::before'), getComputedStyle(el, '::after')];
      for (var j = 0; j < estilos.length; j++) {
        var fundo = estilos[j].backgroundImage;
        if (!fundo || fundo.indexOf('url(') < 0 || estilos[j].display === 'none') continue;
        var re = /url\("([^"]+)"\)/g, m;
        while ((m = re.exec(fundo))) {
          if (m[1].indexOf('data:') === 0 || carga.fundos.has(m[1])) continue;
          carga.fundos.add(m[1]);
          var img = new ImagemOriginal();
          img.src = m[1];
          carga.imagens.add(img);
        }
      }
    }
  }

  function contar(carga) {
    var total = 0, feitos = 0, falhas = 0;
    carga.imagens.forEach(function (img) {
      var src = img.getAttribute('src');
      if (!src) return;
      total++;
      if (!img.complete) return;
      feitos++;
      if (!img.naturalWidth && !/\.svg(\?|#|$)|^data:image\/svg/i.test(src)) falhas++;
    });
    carga.pedidos.forEach(function (p) {
      total++;
      if (p.feito) feitos++;
      if (p.falhou) falhas++;
    });
    if (document.fonts) {
      total++;
      if (document.fonts.status !== 'loading') feitos++;
    }
    return { total: total, feitos: feitos, falhas: falhas };
  }

  function avisarDemora(carga) {
    if (carga.aviso) return;
    var t = TEXTOS[(document.documentElement.lang || 'pt').slice(0, 2)] || TEXTOS.pt;
    var caixa = document.createElement('div');
    caixa.className = 'mc-demora';
    var texto = document.createElement('p');
    texto.setAttribute('role', 'status');
    texto.textContent = t[0];
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = t[1];
    botao.onclick = function () { location.replace(location.pathname); };
    caixa.append(texto, botao);
    carga.tela.append(caixa);
    carga.aviso = true;
  }

  function passo() {
    var carga = atual;
    if (!carga || carga.terminando) return;
    var agora = Date.now();
    if (agora - carga.inicio > AVISO_MS) avisarDemora(carga);
    if (!carga.temMesa || !carga.naTela) return; // sem a mesa não há como estar pronto
    procurar(carga);
    var n = contar(carga);
    carga.contagem = n;
    if (n.total) desenhar(carga, 0.30 + 0.65 * (n.feitos / n.total));
    if (n.feitos < n.total) carga.quietoDesde = 0;
    else if (!carga.quietoDesde) carga.quietoDesde = agora;
    if (carga.quietoDesde && agora - carga.quietoDesde >= QUIETO_MS) {
      if (n.falhas) return encerrar(carga); // abre a mesa, mas não finge 100%
      carga.terminando = true;
      desenhar(carga, 1);
      setTimeout(function () { encerrar(carga); }, CHEIO_MS);
    } else if (agora - carga.naTela > LIMITE_MS) {
      encerrar(carga);
    }
  }

  window.__mesaCarga = {
    iniciar: function (raiz, tela) {
      if (atual && !atual.temMesa) { // nova tentativa de conexão: mantém a mesma tela
        atual.ignorar = true;
        raiz.replaceChildren();
        atual.olho.takeRecords();
        atual.ignorar = false;
        return;
      }
      if (atual) encerrar(atual);
      raiz.replaceChildren();
      tela.classList.add('mc-camada');
      tela.setAttribute('data-progresso', '0');
      document.body.append(tela);
      var carga = atual = {
        raiz: raiz, tela: tela, p: 0, inicio: Date.now(), temMesa: false, naTela: 0,
        quietoDesde: 0, imagens: new Set(), fundos: new Set(), pedidos: [], contagem: null
      };
      carga.olho = new MutationObserver(function () {
        if (carga.ignorar || !raiz.firstElementChild) return;
        // antes de a mesa chegar, outra tela no app quer dizer que o app saiu (erro ou voltar)
        if (!carga.temMesa) encerrar(carga);
        else if (!carga.naTela) carga.naTela = Date.now();
      });
      carga.olho.observe(raiz, { childList: true });
      carga.relogio = setInterval(passo, 100);
    },
    etapa: function (nome) {
      if (!atual) return;
      if (nome === 'conectado') desenhar(atual, 0.15);
      if (nome === 'mesa' && !atual.temMesa) {
        atual.temMesa = true;
        desenhar(atual, 0.30);
      }
    },
    estado: function () {
      return atual && { progresso: atual.p, temMesa: atual.temMesa, naTela: !!atual.naTela, contagem: atual.contagem };
    }
  };
})();

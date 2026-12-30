/* Mesa: minimizar a busca de partida (22/11/2026).
   Acrescenta, na janela "Procurando partida", o botão "Minimizar". Minimizar só esconde a janela: a busca continua
   rodando (o app não é avisado) e aparece um indicador discreto com o tempo e um X para cancelar.
   Não depende de nomes internos do app: só observa o <dialog class="pp-janela"> que o app cria e usa o botão
   Cancelar dele (.pp-cancelar) para cancelar de verdade. */
(function () {
  'use strict';
  var atual = null // janela da busca ativa
  var chip = null
  var minimizada = false
  var inicio = 0
  var relogio = 0
  var obsClasse = null

  function idiomaDa(d) {
    var titulo = (d.querySelector('.pp-titulo-txt') || {}).textContent || ''
    var cancelar = (d.querySelector('.pp-cancelar') || {}).textContent || ''
    if (/cancel$/i.test(cancelar.trim()) || /^cancel$/i.test(cancelar.trim())) return 'en'
    return /buscando/i.test(titulo) ? 'es' : 'pt'
  }
  var TEXTOS = {
    pt: { min: 'Minimizar', busca: 'Procurando partida', cancelar: 'Cancelar busca', abrir: 'Abrir busca' },
    es: { min: 'Minimizar', busca: 'Buscando partida', cancelar: 'Cancelar búsqueda', abrir: 'Abrir búsqueda' },
    en: { min: 'Minimize', busca: 'Finding match', cancelar: 'Cancel search', abrir: 'Open search' },
  }

  function formatar(ms) {
    var s = Math.max(0, Math.floor(ms / 1000))
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2)
  }

  function limparChip() {
    clearInterval(relogio)
    relogio = 0
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip)
    chip = null
    minimizada = false
    if (obsClasse) { obsClasse.disconnect(); obsClasse = null }
  }

  function restaurar() {
    var d = atual
    if (!d || !d.isConnected) { limparChip(); return }
    if (chip) chip.hidden = true
    minimizada = false
    if (!d.open) { try { d.showModal() } catch (e) { /* ja aberta */ } }
  }

  function minimizar() {
    var d = atual
    if (!d || !d.isConnected || !d.open || minimizada) return
    var tx = TEXTOS[idiomaDa(d)]
    minimizada = true
    try { d.close() } catch (e) { minimizada = false; return }
    if (!chip) {
      chip = document.createElement('div')
      chip.className = 'pp-chip'
      chip.setAttribute('role', 'status')
      var abrir = document.createElement('button')
      abrir.type = 'button'
      abrir.className = 'pp-chip-abrir'
      abrir.setAttribute('aria-label', tx.abrir)
      var ponto = document.createElement('i')
      ponto.className = 'pp-chip-ponto'
      var rotulo = document.createElement('span')
      rotulo.textContent = tx.busca
      var tempo = document.createElement('b')
      tempo.className = 'pp-chip-tempo'
      abrir.appendChild(ponto); abrir.appendChild(rotulo); abrir.appendChild(tempo)
      abrir.addEventListener('click', restaurar)
      var x = document.createElement('button')
      x.type = 'button'
      x.className = 'pp-chip-x'
      x.setAttribute('aria-label', tx.cancelar)
      x.textContent = '×'
      x.addEventListener('click', function () {
        var c = atual && atual.querySelector('.pp-cancelar')
        if (c) c.click(); else limparChip()
      })
      chip.appendChild(abrir); chip.appendChild(x)
      document.body.appendChild(chip)
    }
    chip.hidden = false
    var t = chip.querySelector('.pp-chip-tempo')
    var atualizar = function () { t.textContent = formatar(performance.now() - inicio) }
    atualizar()
    clearInterval(relogio)
    relogio = setInterval(atualizar, 1000)
  }

  function preparar(d) {
    // Outra busca nova substitui a anterior (cancela de verdade a antiga).
    if (atual && atual !== d && atual.isConnected) {
      var antigo = atual.querySelector('.pp-cancelar')
      limparChip()
      if (antigo) antigo.click()
    }
    limparChip()
    atual = d
    inicio = performance.now()
    var tx = TEXTOS[idiomaDa(d)]
    var cancelar = d.querySelector('.pp-cancelar')
    if (cancelar && !d.querySelector('.pp-minimizar')) {
      var b = document.createElement('button')
      b.type = 'button'
      b.className = 'pp-minimizar'
      b.textContent = tx.min
      b.addEventListener('click', minimizar)
      cancelar.parentNode.insertBefore(b, cancelar.nextSibling)
    }
    // "Partida encontrada!": volta a mostrar a janela para a pessoa ver o aviso antes de entrar.
    obsClasse = new MutationObserver(function () {
      if (d.classList.contains('achou') && minimizada) restaurar()
    })
    obsClasse.observe(d, { attributes: true, attributeFilter: ['class'] })
  }

  var observador = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i]
      for (var j = 0; j < m.addedNodes.length; j++) {
        var n = m.addedNodes[j]
        if (n.nodeType === 1 && n.matches && n.matches('dialog.pp-janela')) preparar(n)
      }
      for (var k = 0; k < m.removedNodes.length; k++) {
        if (m.removedNodes[k] === atual) { limparChip(); atual = null }
      }
    }
  })
  function iniciar() { observador.observe(document.body, { childList: true }) }
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar)
})()

;
/* Loja > Oferta da semana: cada card da oferta pega do card original da loja a raridade e as camadas animadas
   (brilho, feixe, estrelas). Só observa a tela da Loja; não mexe em mais nada. */
(function () {
  function achaOriginal(item) {
    var nome = (item.querySelector('strong') || {}).textContent
    var arte = item.querySelector('.oferta-arte')
    var html = arte && arte.firstElementChild ? arte.firstElementChild.innerHTML : ''
    var cards = document.querySelectorAll('.loja-cartao[data-raridade]'), ok = null
    for (var i = 0; i < cards.length; i++) {
      var n = cards[i].querySelector('.loja-item-nome')
      if (!n || n.textContent !== nome) continue
      var img = cards[i].querySelector('.loja-cartao-img')
      if (img && html && img.innerHTML === html) return cards[i]
      if (!ok) ok = cards[i]
    }
    return ok
  }
  function ajusta() {
    var itens = document.querySelectorAll('.oferta-item:not([data-oferta-ok])')
    for (var i = 0; i < itens.length; i++) {
      var it = itens[i], orig = achaOriginal(it)
      if (!orig) continue
      it.setAttribute('data-oferta-ok', '1')
      var r = orig.getAttribute('data-raridade'); if (r) it.setAttribute('data-raridade', r)
      var a = orig.style.getPropertyValue('--atraso'); if (a) it.style.setProperty('--atraso', a)
      var camadas = orig.querySelectorAll(':scope > .cartao-luz, :scope > .cartao-brilho, :scope > .cartao-feixe, :scope > .cartao-estrela')
      for (var k = camadas.length - 1; k >= 0; k--) it.insertBefore(camadas[k].cloneNode(true), it.firstChild)
      it.classList.add('na-tela')
    }
  }
  var FOLHAS = {"raposa":0.7393,"urso":0.7051,"tartaruga":0.7692,"coruja":0.7735,"porco":0.7521}
  function pilotos() {
    var imgs = document.querySelectorAll('img.loja-piloto-img:not([data-vivo])')
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i]; im.setAttribute('data-vivo', '1')
      var m = /(raposa|urso|tartaruga|coruja|porco)-azul-parado\.webp/.exec(im.getAttribute('src') || '')
      if (!m) continue
      var ar = FOLHAS[m[1]]; if (!ar) continue
      var env = document.createElement('span'); env.className = 'loja-piloto-vivo loja-piloto-folha'
      env.style.setProperty('--atraso', '-' + ((i * 1.3) % 5).toFixed(1) + 's')
      env.style.setProperty('--ar', ar)
      env.style.backgroundImage = 'url(/mesa/arte/artilharia/vitrine/' + m[1] + '-folha.webp)'
      env.setAttribute('role', 'img'); env.setAttribute('aria-label', im.getAttribute('alt') || m[1])
      im.parentNode.insertBefore(env, im); env.appendChild(im)
    }
  }
  new MutationObserver(function () { ajusta(); pilotos() }).observe(document.documentElement, { childList: true, subtree: true })
  ajusta(); pilotos()
})()

;
/* Mesa: "Sua opinião" — formulário de feedback (gostei, não gostei, ideia, bug).
   O app expõe window.__mesaConta = { perfil(), base() } (código/sessão do jogador e URL do servidor).
   Cada botão abre o mesmo <dialog>. Nada é enviado sem o jogador apertar "Enviar". */
(function () {
  var L = {
    pt: { botao: 'Enviar sugestão ou relatar problema', link: 'Como foi? Dê sua opinião', titulo: 'Sua opinião',
      sub: 'O time lê tudo. Não pedimos seu e-mail.', tipos: ['Gostei', 'Não gostei', 'Ideia', 'Bug'],
      ph: ['O que você mais gosta?', 'O que não gostou?', 'O que gostaria que tivesse?', 'O que deu errado? Onde e como aconteceu?'],
      nota: 'Sua nota (opcional)', enviar: 'Enviar', cancelar: 'Cancelar', enviando: 'Enviando…',
      ok: 'Obrigado! Recebemos sua opinião.', fechar: 'Fechar', aguarde: 'Espere um minuto para enviar outra.',
      limite: 'Você já enviou bastante hoje. Tente amanhã.', sessao: 'Entre na sua conta e tente de novo.',
      falha: 'Não foi possível enviar. Tente de novo.', espere: function (n) { return 'Espere ' + n + ' s para enviar outra.'; }, curto: 'Escreva pelo menos 3 letras.', cont: function (n) { return n + '/500'; } },
    es: { botao: 'Enviar sugerencia o reportar un problema', link: '¿Qué tal? Danos tu opinión', titulo: 'Tu opinión',
      sub: 'El equipo lo lee todo. No pedimos tu correo.', tipos: ['Me gustó', 'No me gustó', 'Idea', 'Error'],
      ph: ['¿Qué es lo que más te gusta?', '¿Qué no te gustó?', '¿Qué te gustaría que tuviera?', '¿Qué salió mal? ¿Dónde y cómo pasó?'],
      nota: 'Tu nota (opcional)', enviar: 'Enviar', cancelar: 'Cancelar', enviando: 'Enviando…',
      ok: '¡Gracias! Recibimos tu opinión.', fechar: 'Cerrar', aguarde: 'Espera un minuto para enviar otra.',
      limite: 'Ya enviaste bastante hoy. Prueba mañana.', sessao: 'Inicia sesión e inténtalo de nuevo.',
      falha: 'No se pudo enviar. Inténtalo de nuevo.', espere: function (n) { return 'Espera ' + n + ' s para enviar otra.'; }, curto: 'Escribe al menos 3 letras.', cont: function (n) { return n + '/500'; } },
    en: { botao: 'Send a suggestion or report a problem', link: 'How was it? Share your feedback', titulo: 'Your feedback',
      sub: 'The team reads everything. We do not ask for your email.', tipos: ['Liked', 'Disliked', 'Idea', 'Bug'],
      ph: ['What do you like most?', 'What did you not like?', 'What would you like to see?', 'What went wrong? Where and how?'],
      nota: 'Your rating (optional)', enviar: 'Send', cancelar: 'Cancel', enviando: 'Sending…',
      ok: 'Thank you! We got your feedback.', fechar: 'Close', aguarde: 'Wait a minute before sending another.',
      limite: 'You sent plenty today. Try tomorrow.', sessao: 'Sign in and try again.',
      falha: 'Could not send. Try again.', espere: function (n) { return 'Wait ' + n + ' s to send another.'; }, curto: 'Write at least 3 letters.', cont: function (n) { return n + '/500'; } },
    ja: { botao: 'ご意見・不具合を送る', link: 'いかがでしたか？ご意見をどうぞ', titulo: 'ご意見',
      sub: 'チームがすべて読みます。メールアドレスは不要です。', tipos: ['良かった', 'いまいち', 'アイデア', '不具合'],
      ph: ['いちばん好きなところは？', '気に入らなかったところは？', 'どんな機能がほしいですか？', '何が起きましたか？どこで、どのように？'],
      nota: '評価（任意）', enviar: '送信', cancelar: 'キャンセル', enviando: '送信中…',
      ok: 'ありがとうございます！ご意見を受け取りました。', fechar: '閉じる', aguarde: '次の送信まで1分お待ちください。',
      limite: '今日はもうたくさん送信しました。明日またお試しください。', sessao: 'ログインして、もう一度お試しください。',
      falha: '送信できませんでした。もう一度お試しください。', espere: function (n) { return 'あと' + n + '秒で送信できます。'; }, curto: '3文字以上入力してください。', cont: function (n) { return n + '/500'; } }
  };
  var ICONES = ['👍', '👎', '💡', '🐞'], CHAVES = ['gostei', 'naogostei', 'ideia', 'bug'];
  function t() { var l = (document.documentElement.lang || 'pt').slice(0, 2); return L[l] || L.en; }
  var css = document.createElement('style');
  css.textContent =
    '.fb-janela{border:0;border-radius:22px;padding:0;max-width:min(92vw,420px);width:100%;background:linear-gradient(#fff,#eef5ff);color:#15305c;box-shadow:0 18px 50px #0a1c4066;font-family:inherit}' +
    '.fb-janela::backdrop{background:rgba(10,24,52,.55)}' +
    '.fb-corpo{padding:18px 18px 16px;display:flex;flex-direction:column;gap:10px}' +
    '.fb-corpo h2{margin:0;font-size:22px}.fb-corpo p{margin:0;font-size:13px;opacity:.8}' +
    '.fb-tipos{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}' +
    '.fb-tipos button{border:2px solid #b9d0f5;background:#fff;border-radius:14px;padding:8px 2px;font:inherit;font-size:12px;font-weight:700;color:#15305c;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px}' +
    '.fb-tipos button span{font-size:20px;line-height:1}' +
    '.fb-tipos button[aria-pressed=true]{background:#2f7cf6;border-color:#1c5fd0;color:#fff}' +
    '.fb-janela textarea{width:100%;box-sizing:border-box;min-height:110px;border:2px solid #b9d0f5;border-radius:14px;padding:10px;font:inherit;font-size:15px;resize:vertical;color:#15305c;background:#fff}' +
    '.fb-linha{display:flex;justify-content:space-between;align-items:center;font-size:12px;opacity:.85}' +
    '.fb-estrelas{display:flex;gap:2px}.fb-estrelas button{border:0;background:none;font-size:26px;line-height:1;cursor:pointer;padding:0 2px;color:#c9d6ea}' +
    '.fb-estrelas button[aria-pressed=true]{color:#f5b301}' +
    '.fb-acoes{display:flex;gap:8px;justify-content:flex-end;margin-top:2px}' +
    '.fb-acoes button{border:0;border-radius:14px;padding:11px 18px;font:inherit;font-weight:800;cursor:pointer}' +
    '.fb-enviar{background:#2f7cf6;color:#fff}.fb-enviar[disabled]{opacity:.55}.fb-cancelar{background:#dde8fa;color:#15305c}' +
    '.fb-msg{min-height:18px;font-size:13px;font-weight:700}.fb-msg.erro{color:#c4271d}.fb-msg.ok{color:#14803c}' +
    '.fb-link{background:none;border:0;color:inherit;text-decoration:underline;opacity:.85;cursor:pointer;font:inherit;font-size:13px;margin-top:6px}' +
    '.fb-botao{margin-top:8px}' +
    '.fb-janela{max-height:94vh;max-height:94dvh;overflow-y:auto}' +
    '@media (max-height:520px){.fb-janela{max-width:min(94vw,560px)}.fb-corpo{padding:10px 14px 10px;gap:5px}.fb-corpo h2{font-size:17px}.fb-corpo p{font-size:12px}' +
    '.fb-tipos button{padding:3px 2px;flex-direction:row;justify-content:center;gap:5px}.fb-tipos button span{font-size:16px}' +
    '.fb-janela textarea{min-height:52px;font-size:14px;padding:6px 8px}.fb-estrelas button{font-size:22px}.fb-acoes button{padding:8px 16px}.fb-msg{min-height:14px}}';
  document.head.appendChild(css);

  var dlg = null, estado = { tipo: 0, nota: 0, origem: '' }, ultimoEnvio = 0, ESPERA = 60;
  try { ultimoEnvio = +localStorage.getItem('mesa-fb-ultimo') || 0; } catch (e) {}
  function restante() { return Math.max(0, Math.ceil(ESPERA - (Date.now() - ultimoEnvio) / 1000)); }

  function versao() {
    try {
      var r = performance.getEntriesByType('resource').map(function (e) { return e.name; })
        .filter(function (n) { return /index-[A-Za-z0-9_-]+\.js/.test(n); })[0];
      return r ? /index-([A-Za-z0-9_-]+)\.js/.exec(r)[1] : '';
    } catch (e) { return ''; }
  }
  function monta() {
    var s = t();
    dlg = document.createElement('dialog'); dlg.className = 'fb-janela';
    dlg.setAttribute('aria-label', s.titulo);
    var c = document.createElement('div'); c.className = 'fb-corpo';
    var h = document.createElement('h2'); h.textContent = s.titulo;
    var p = document.createElement('p'); p.textContent = s.sub;
    var tipos = document.createElement('div'); tipos.className = 'fb-tipos'; tipos.setAttribute('role', 'group');
    var bts = [];
    for (var i = 0; i < 4; i++) (function (k) {
      var b = document.createElement('button'); b.type = 'button';
      var ic = document.createElement('span'); ic.textContent = ICONES[k]; b.appendChild(ic); b.appendChild(document.createTextNode(s.tipos[k]));
      b.onclick = function () { estado.tipo = k; atualiza(); }; bts.push(b); tipos.appendChild(b);
    })(i);
    var ta = document.createElement('textarea'); ta.maxLength = 500; ta.rows = 4;
    var linha = document.createElement('div'); linha.className = 'fb-linha';
    var nl = document.createElement('span'); nl.textContent = s.nota;
    var est = document.createElement('div'); est.className = 'fb-estrelas';
    var sts = [];
    for (var j = 1; j <= 5; j++) (function (n) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '★'; b.setAttribute('aria-label', n + '/5');
      b.onclick = function () { estado.nota = estado.nota === n ? 0 : n; atualiza(); }; sts.push(b); est.appendChild(b);
    })(j);
    var cont = document.createElement('span');
    var linha2 = document.createElement('div'); linha2.className = 'fb-linha'; linha2.appendChild(nl); linha2.appendChild(est);
    var msg = document.createElement('div'); msg.className = 'fb-msg'; msg.setAttribute('role', 'status');
    var acoes = document.createElement('div'); acoes.className = 'fb-acoes';
    var cancelar = document.createElement('button'); cancelar.type = 'button'; cancelar.className = 'fb-cancelar'; cancelar.textContent = s.cancelar;
    var enviar = document.createElement('button'); enviar.type = 'button'; enviar.className = 'fb-enviar'; enviar.textContent = s.enviar;
    acoes.appendChild(cancelar); acoes.appendChild(enviar);
    linha.appendChild(cont);
    c.appendChild(h); c.appendChild(p); c.appendChild(tipos); c.appendChild(ta); c.appendChild(linha); c.appendChild(linha2); c.appendChild(msg); c.appendChild(acoes);
    dlg.appendChild(c); document.body.appendChild(dlg);
    function atualiza() {
      bts.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === estado.tipo)); });
      sts.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k < estado.nota)); });
      ta.placeholder = s.ph[estado.tipo]; cont.textContent = s.cont(ta.value.length);
    }
    ta.oninput = function () { if (msg.className.indexOf('erro') > -1) { msg.className = 'fb-msg'; msg.textContent = ''; } atualiza(); }; cancelar.onclick = function () { dlg.close(); };
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    enviar.onclick = function () {
      msg.className = 'fb-msg'; msg.textContent = '';
      var texto = ta.value.trim();
      if (texto.length < 3) { msg.className = 'fb-msg erro'; msg.textContent = s.curto; return; }
      if (restante() > 0) { corre(); return; }
      var conta = window.__mesaConta, perfil = conta && conta.perfil();
      enviar.disabled = true; msg.textContent = s.enviando;
      var corpo = {
        code: perfil && perfil.code ? perfil.code : undefined, sessao: perfil && perfil.code ? perfil.sessao : undefined, tipo: CHAVES[estado.tipo], texto: texto, nota: estado.nota,
        ctx: { origem: estado.origem, versao: versao(), ua: navigator.userAgent.slice(0, 160), tela: innerWidth + 'x' + innerHeight, lang: (document.documentElement.lang || '').slice(0, 8) }
      };
      fetch(conta.base() + '/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
          if (d && d.ok) {
            ultimoEnvio = Date.now(); try { localStorage.setItem('mesa-fb-ultimo', String(ultimoEnvio)); } catch (e) {} ta.value = ''; estado.nota = 0; atualiza();
            msg.className = 'fb-msg ok'; msg.textContent = s.ok; enviar.hidden = true; cancelar.textContent = s.fechar;
            setTimeout(function () { try { dlg.close(); } catch (e) {} }, 2200);
          } else {
            if (d && d.motivo === 'aguarde' && d.faltam > 0) { ultimoEnvio = Date.now() - (ESPERA - d.faltam) * 1000; corre(); }
            else { msg.className = 'fb-msg erro'; msg.textContent = (d && s[d.motivo]) || s.falha; enviar.disabled = false; }
          }
        })
        .catch(function () { msg.className = 'fb-msg erro'; msg.textContent = s.falha; enviar.disabled = false; });
    };
    var timer = 0;
    function corre() {
      clearInterval(timer); enviar.disabled = true; msg.className = 'fb-msg erro';
      var passo = function () { var n = restante(); if (n <= 0) { clearInterval(timer); msg.className = 'fb-msg'; msg.textContent = ''; enviar.disabled = false; return; } msg.textContent = s.espere(n); };
      passo(); timer = setInterval(passo, 250);
    }
    dlg.addEventListener('close', function () { clearInterval(timer); });
    dlg.__corre = corre;
    dlg.__reset = function () { estado.tipo = 0; estado.nota = 0; ta.value = ''; msg.textContent = ''; enviar.hidden = false; enviar.disabled = false; cancelar.textContent = s.cancelar; atualiza(); };
    dlg.__reset();
  }
  function abre(origem) {
    if (dlg && dlg.isConnected === false) dlg = null;
    if (!dlg) monta();
    estado.origem = origem || ''; dlg.__reset();
    if (!dlg.open) dlg.showModal();
    if (restante() > 0) dlg.__corre();
  }
  window.__mesaFeedback = {
    botao: function (origem) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'botao secundario fb-botao'; b.textContent = '💬 ' + t().botao;
      b.onclick = function (e) { e.stopPropagation(); abre(origem || 'perfil'); }; return b;
    },
    link: function () {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fb-link'; b.textContent = '💬 ' + t().link;
      b.onclick = function (e) { e.stopPropagation(); abre('fim-partida'); }; return b;
    },
    abrir: abre
  };
})();

;
/* Mesa 2026-11-24: atalho e página Campeões da Season. Ícones só na rolagem da home Jogos; dado inerte. Observer sem loop. */
(function(){
// Campeões da Season no bundle da MesaApp (www). Lê o ranking mensal real do servidor.
const CORES = ["#f4212e", "#1d9bf0", "#ff7a00", "#7856ff"]
const LUMI = "/mesa/arte/nubo/lumi-campeoes.png?v=5"
const SERVIDOR = "https://mesas-domino.officialoddloom.workers.dev"
const EXEMPLOS = [
  { code: "EXEMPLO1", nome: "Exemplo 1", avatar: null, moldura: null, pontos: 120, v: 18, p: 24, posicao: 1 },
  { code: "EXEMPLO2", nome: "Exemplo 2", avatar: null, moldura: null, pontos: 90, v: 14, p: 22, posicao: 2 },
  { code: "EXEMPLO3", nome: "Exemplo 3", avatar: null, moldura: null, pontos: 70, v: 11, p: 20, posicao: 3 },
  { code: "EXEMPLO4", nome: "Exemplo 4", avatar: null, moldura: null, pontos: 40, v: 8, p: 16, posicao: 4 },
  { code: "EXEMPLO5", nome: "Exemplo 5", avatar: null, moldura: null, pontos: 25, v: 5, p: 12, posicao: 5 },
]

let wsAtual = null, janela = null, timer = 0, dados = null, estado = null

function ehExemplo(code) { return String(code || "").startsWith("EXEMPLO") }
function temporadaAgora() { return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7) }
function nomeTemporada(ym) {
  const [ano, mes] = ym.split("-").map(Number)
  const nome = new Date(ano, mes - 1, 15).toLocaleDateString("pt-BR", { month: "long" })
  return `Temporada de ${nome}`
}
function fimDaTemporada(ym) {
  const [ano, mes] = ym.split("-").map(Number)
  return Date.UTC(ano, mes, 1, 3, 0, 0)
}
function textoContagem(fim) {
  const s = Math.max(0, Math.floor((fim - Date.now()) / 1000))
  if (s <= 0) return "A season acabou"
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 1) return `Acaba em ${d} dias e ${h} h`
  if (d === 1) return `Acaba em 1 dia e ${h} h`
  if (h >= 1) return `Acaba em ${h} h e ${m} min`
  return `Acaba em ${m} min`
}
function conta() {
  try { return JSON.parse(localStorage.getItem("mesa-conta") ?? "null") } catch { return null }
}
function servidorHttp() {
  const u = wsAtual?.url
  if (u) return u.replace(/^ws/, "http").replace(/\/jogador\/.*$/, "")
  return SERVIDOR
}

function el(tag, props, ...kids) {
  const n = document.createElement(tag)
  if (props) for (const [k, v] of Object.entries(props)) {
    if (k === "className") n.className = v
    else if (k === "text") n.textContent = v
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v)
    else if (k === "disabled") n.disabled = !!v
    else if (v === false || v == null) {}
    else if (v === true) n.setAttribute(k, "")
    else n.setAttribute(k, v)
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid)
  return n
}

function perfilAtualDe(p) {
  if (!p) return p
  if (estado?.eu && conta()?.code === p.code) {
    return { ...p, nome: estado.eu.nome || p.nome, avatar: estado.eu.avatar ?? p.avatar, moldura: estado.eu.moldura ?? p.moldura }
  }
  const amigo = (estado?.amigos || []).find((a) => a.code === p.code)
  if (amigo) {
    return { ...p, nome: amigo.nome || p.nome, avatar: amigo.avatar ?? p.avatar, moldura: amigo.moldura ?? p.moldura }
  }
  return p
}

function fotoDe(p) {
  const atual = perfilAtualDe(p)
  if (window.__mesaPerfil?.foto && atual?.code) {
    try { return window.__mesaPerfil.foto(atual) } catch { /* fallback */ }
  }
  const f = el("span", { className: "foto" }, (atual?.nome || "?")[0].toUpperCase())
  f.style.setProperty("--cor", CORES[(atual?.code || "A").charCodeAt(0) % CORES.length])
  return f
}

function abrirPerfilNativo(l) {
  if (!l || ehExemplo(l.code)) { pintarPerfil(l); return }
  if (window.__mesaPerfil?.abrir) {
    if (janela && janela.open) janela.close()
    window.__mesaPerfil.abrir(l.code)
    return
  }
  pintarPerfil(l)
}

function patchWs() {
  const Orig = window.WebSocket
  if (Orig.__mesaCampeoes) return
  function Wrap(url, proto) {
    const s = proto === undefined ? new Orig(url) : new Orig(url, proto)
    s.addEventListener("message", (ev) => {
      try {
        const m = JSON.parse(typeof ev.data === "string" ? ev.data : "")
        if (m && m.t === "estado") estado = m
      } catch { /* ignore */ }
    })
    if (String(url).includes("/jogador/")) wsAtual = s
    return s
  }
  Wrap.prototype = Orig.prototype
  Wrap.CONNECTING = Orig.CONNECTING
  Wrap.OPEN = Orig.OPEN
  Wrap.CLOSING = Orig.CLOSING
  Wrap.CLOSED = Orig.CLOSED
  Wrap.__mesaCampeoes = true
  window.WebSocket = Wrap
}


function aplicarSafeArea(j) {
  const d = document.createElement("div")
  d.setAttribute("aria-hidden", "true")
  d.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);visibility:hidden;pointer-events:none"
  document.body.append(d)
  const s = getComputedStyle(d)
  j.style.setProperty("--cp-sat", s.paddingTop)
  j.style.setProperty("--cp-sar", s.paddingRight)
  j.style.setProperty("--cp-sab", s.paddingBottom)
  j.style.setProperty("--cp-sal", s.paddingLeft)
  d.remove()
}


function travarDialog(j) {
  aplicarSafeArea(j)
  if (window.innerWidth < 720) {
    const s = ["position","fixed","top","0px","right","0px","bottom","0px","left","0px","width","100%","max-width","100%","min-width","0","height","100%","max-height","100%","margin","0","overflow-x","hidden","box-sizing","border-box","transform","none"]
    for (let i = 0; i < s.length; i += 2) j.style.setProperty(s[i], s[i+1], "important")
    document.documentElement.style.overflowX = "hidden"
  }
}

function abrirMissoes() {
  const m = document.querySelector(".tela.inicio .bn-menu-lista") || document.querySelector(".bn-menu-lista")
  const b = m && m.children[1]
  if (b) b.click()
}

function limparIconesDoCabecalho() {
  const nos = document.querySelectorAll(".mh-cabecalho .mh-trofeu, .mh-cabecalho .mh-dado, .mh-cabecalho .mh-missoes, .mh-sino-col > .mh-trofeu, .mh-sino-col > .mh-dado, .mh-sino-col > .mh-missoes, .mh-sino-col > .mh-roleta")
  nos.forEach((n) => n.remove())
}

function garantirAtalho() {
  limparIconesDoCabecalho()
  document.querySelectorAll(".mh-icones-jogos").forEach((n) => n.remove())
}

function abrir() {
  janela?.close()
  const j = el("dialog", { className: "cp-pagina" })
  janela = j
  j.addEventListener("close", () => {
    clearInterval(timer)
    j.remove()
    if (janela === j) janela = null
    document.documentElement.style.overflowX = ""
  })
  document.body.append(j)
  travarDialog(j)
  j.append(el("p", { className: "cp-vazio", text: "Carregando os campeões…" }))
  j.showModal()
  void carregar()
}

async function carregar() {
  const code = conta()?.code ?? ""
  const r = await fetch(`${servidorHttp()}/ranking?jogo=geral&code=${encodeURIComponent(code)}`)
    .then((x) => x.json())
    .catch(() => null)
  if (r && Array.isArray(r.top)) {
    dados = { temporada: r.temporada || temporadaAgora(), top: r.top, eu: r.eu, exemplo: r.top.length === 0 }
    if (dados.exemplo) dados.top = EXEMPLOS
  } else {
    dados = { temporada: temporadaAgora(), top: EXEMPLOS, eu: null, exemplo: true }
  }
  pintarLista()
}

function pintarLista() {
  const j = janela
  if (!j || !dados) return
  const fechar = el("button", { className: "cp-fechar", type: "button", "aria-label": "Fechar", text: "×" })
  fechar.onclick = () => j.close()
  const topo = el("div", { className: "cp-topo" }, el("span", { className: "cp-espaco" }), el("h2", { text: "Campeões da Season" }), fechar)
  const contaEl = el("p", { className: "cp-conta" })
  const atualizar = () => { contaEl.textContent = textoContagem(fimDaTemporada(dados.temporada)) }
  atualizar()
  clearInterval(timer)
  timer = setInterval(atualizar, 30000)
  const hero = el("div", { className: "cp-hero" },
    el("div", { className: "cp-hero-arte" }, el("img", { src: LUMI, alt: "Lumi comemorando os campeões", decoding: "async", draggable: "false", width: "168", height: "204" })),
    el("p", { className: "cp-temporada", text: nomeTemporada(dados.temporada) }),
    contaEl,
    el("p", { className: "cp-convite", text: "O pódio é de quem mais pontua nesta season. Entre para a lista e mostre do que você é capaz." }),
  )
  const corpo = el("div", { className: "cp-corpo" }, hero)
  if (dados.exemplo) corpo.append(el("p", { className: "cp-aviso", text: "Estes são exemplos. O ranking desta season ainda não carregou." }))

  const top = dados.top
  const primeiro = top.find((l) => l.posicao === 1)
  const segundo = top.find((l) => l.posicao === 2)
  const terceiro = top.find((l) => l.posicao === 3)
  if (primeiro || segundo || terceiro) {
    const podio = el("div", { className: "cp-podio" })
    for (const [linha, classe, simbolo] of [[segundo, "p2", "🥈"], [primeiro, "p1", "👑"], [terceiro, "p3", "🥉"]]) {
      if (!linha) { podio.append(el("div")); continue }
      podio.append(cartaoPodio(linha, classe, simbolo))
    }
    corpo.append(podio)
  }
  const resto = top.filter((l) => l.posicao > 3)
  if (resto.length) {
    const lista = el("div", { className: "cp-lista" })
    const meu = conta()?.code ?? ""
    for (const l of resto) lista.append(linhaLista(l, l.code === meu))
    corpo.append(lista)
  } else if (!top.length) {
    corpo.append(el("p", { className: "cp-vazio", text: "Ninguém pontuou ainda nesta season. Seja o primeiro!" }))
  }
  const meuCode = conta()?.code ?? ""
  const noTopo = top.some((l) => l.code === meuCode)
  if (dados.eu && meuCode && !noTopo) corpo.append(el("div", { className: "cp-eu" }, linhaLista(dados.eu, true)))
  j.replaceChildren(topo, corpo)
}

function cartaoPodio(l, classe, simbolo) {
  const b = el("button", { className: `cp-lugar ${classe}`, type: "button" },
    el("span", { className: "cp-medalha" }, simbolo),
    fotoDe(l),
    el("strong", { text: l.nome || "—" }),
    el("span", { className: "cp-pts", text: `${Number(l.pontos).toLocaleString("pt-BR")} pts` }),
  )
  b.setAttribute("aria-label", `${l.posicao}º lugar, ${l.nome}`)
  b.onclick = () => abrirPerfilNativo(l)
  return b
}

function linhaLista(l, eu) {
  const raridade = l.posicao <= 6 ? " r-epico" : l.posicao <= 10 ? " r-raro" : ""
  const b = el("button", { className: `cp-linha${eu ? " eu" : ""}${raridade}`, type: "button" },
    el("span", { className: "cp-pos", text: `${l.posicao}º` }),
    fotoDe(l),
    el("span", { className: "cp-nome" }, el("strong", { text: l.nome || "—" }), el("span", { text: `${l.v} ${l.v === 1 ? "vitória" : "vitórias"} · ${l.p} ${l.p === 1 ? "partida" : "partidas"}` })),
    el("strong", { className: "cp-pts", text: `${Number(l.pontos).toLocaleString("pt-BR")} pts` }),
  )
  b.onclick = () => abrirPerfilNativo(l)
  return b
}

function pintarPerfil(l) {
  const j = janela
  if (!j) return
  const voltar = el("button", { className: "cp-voltar", type: "button", "aria-label": "Voltar", text: "‹" })
  voltar.onclick = () => pintarLista()
  const fechar = el("button", { className: "cp-fechar", type: "button", "aria-label": "Fechar", text: "×" })
  fechar.onclick = () => j.close()
  const topo = el("div", { className: "cp-topo" }, voltar, el("h2", { text: "Perfil" }), fechar)
  const eu = conta()?.code === l.code
  const amigo = (estado?.amigos || []).some((a) => a.code === l.code)
  const status = el("p", { className: "cp-status", role: "status" })
  const acoes = el("div", { className: "cp-acoes" })
  if (!eu && !ehExemplo(l.code)) {
    if (amigo) acoes.append(el("button", { type: "button", disabled: true, text: "Já é seu amigo" }))
    else {
      const add = el("button", { type: "button", text: "Adicionar" })
      add.onclick = () => {
        if (!conta()) { status.textContent = "Entre na sua conta para adicionar esta pessoa."; return }
        if (!wsAtual || wsAtual.readyState !== 1) { status.textContent = "Não foi possível enviar o pedido. Tente de novo."; return }
        wsAtual.send(JSON.stringify({ t: "adicionar", code: l.code }))
        add.disabled = true
        add.textContent = "Pedido enviado"
        status.textContent = "Pedido de amizade enviado."
      }
      acoes.append(add)
    }
    const canal = el("button", { className: "secundario", type: "button", text: "Ver canal" })
    canal.onclick = () => {
      if (!wsAtual || wsAtual.readyState !== 1) {
        status.textContent = "Não foi possível abrir o canal. Tente de novo."
        return
      }
      wsAtual.send(JSON.stringify({ t: "canal-ver", code: l.code }))
      status.textContent = "Abrindo o canal…"
      j.close()
    }
    acoes.append(canal)
  } else if (ehExemplo(l.code)) {
    status.textContent = "Este é um perfil de exemplo."
  }
  const corpo = el("div", { className: "cp-corpo" },
    el("div", { className: "cp-perfil pagina-perfil" },
      el("div", { className: "foto-grande" }, fotoDe(l)),
      el("h1", { text: l.nome || "—" }),
      el("p", { className: "cp-posicao-grande", text: `${l.posicao}º lugar nesta season` }),
      el("p", { className: "cp-stats", text: `${Number(l.pontos).toLocaleString("pt-BR")} pontos · ${l.v} vitórias em ${l.p} partidas` }),
      acoes,
      status,
    ),
  )
  j.replaceChildren(topo, corpo)
}

patchWs()

function observarSeguro(fn) {
  const MAX_POR_SEGUNDO = 8
  const GREVES_PARA_PARAR = 3
  let obs = null
  let raf = 0
  let ocupado = false
  let stamps = []
  let greves = 0
  let parado = false
  let lento = 0

  function rodar() {
    raf = 0
    if (ocupado) return
    ocupado = true
    if (obs) obs.disconnect()
    try { fn() }
    catch (err) { console.error("mesa-atalho", err) }
    finally {
      ocupado = false
      if (obs && !parado) obs.observe(document.documentElement, { childList: true, subtree: true })
    }
  }

  function agendar() {
    if (ocupado || raf) return
    const agora = performance.now()
    stamps = stamps.filter((t) => agora - t < 1000)
    if (stamps.length >= MAX_POR_SEGUNDO) {
      greves += 1
      if (greves >= GREVES_PARA_PARAR && !parado) {
        parado = true
        if (obs) { obs.disconnect(); obs = null }
        if (!lento) lento = setInterval(() => { if (!ocupado) rodar() }, 1000)
      }
      return
    }
    if (parado) return
    stamps.push(agora)
    raf = requestAnimationFrame(rodar)
  }

  obs = new MutationObserver(agendar)
  obs.observe(document.documentElement, { childList: true, subtree: true })
  document.addEventListener("click", (ev) => {
    const alvo = ev.target
    if (alvo && alvo.closest && alvo.closest(".barra, .barra-moderna")) agendar()
  }, true)
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", agendar)
  else agendar()
}

window.__mesaCampeoesAbrir = abrir
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", garantirAtalho, { once: true })
else garantirAtalho()

})();

;
/* Mesa — Componente único de animação de Elo para partidas ranqueadas de todos os minigames.
   Reutilizado por todos os 11 minigames ranqueados (domino, truco, cartas, xadrez, botao,
   damas, ludo, gartic, stop, bomb, artilharia) via hook em bv()/Ov(). */
(function () {
  'use strict';

  var BASE_ARTE = location.pathname.indexOf('/mesa/') === 0 ? '/mesa/' : '/';

  var LIGAS = [
    { id: 'bronze', min: 0, max: 100, img: BASE_ARTE + 'arte/elo/liga-bronze.png?v=2' },
    { id: 'prata', min: 100, max: 250, img: BASE_ARTE + 'arte/elo/liga-prata.png?v=2' },
    { id: 'ouro', min: 250, max: 450, img: BASE_ARTE + 'arte/elo/liga-ouro.png?v=2' },
    { id: 'diamante', min: 450, max: 700, img: BASE_ARTE + 'arte/elo/liga-diamante.png?v=2' },
    { id: 'mestre', min: 700, max: 1000, img: BASE_ARTE + 'arte/elo/liga-mestre.png?v=2' },
  ];

  var JOGOS_ICONE = {
    domino: BASE_ARTE + 'arte/mesa-ui/jogo-domino.webp',
    truco: BASE_ARTE + 'arte/mesa-ui/jogo-truco.webp',
    cartas: BASE_ARTE + 'arte/mesa-ui/jogo-uni.webp',
    xadrez: BASE_ARTE + 'arte/mesa-ui/jogo-xadrez.webp',
    botao: BASE_ARTE + 'arte/mesa-ui/jogo-botao.webp',
    damas: BASE_ARTE + 'arte/mesa-ui/jogo-damas.webp',
    ludo: BASE_ARTE + 'arte/mesa-ui/jogo-ludo.webp',
    gartic: BASE_ARTE + 'arte/mesa-ui/jogo-gartic.webp',
    stop: BASE_ARTE + 'arte/mesa-ui/jogo-stop.webp',
    bomb: BASE_ARTE + 'arte/mesa-ui/jogo-bomb.webp',
    artilharia: BASE_ARTE + 'arte/mesa-ui/jogo-artilharia.webp',
    sinuca: BASE_ARTE + 'arte/mesa-ui/jogo-sinuca.webp',
  };

  var JOGOS_NOMES = {
    pt: {
      domino: 'Dominó', truco: 'Truco', cartas: 'UN', xadrez: 'Xadrez',
      botao: 'Botão', damas: 'Damas', ludo: 'Ludo',
      gartic: 'Desenho', stop: 'Stop', bomb: 'Bomb', artilharia: 'Gun Arena', sinuca: 'Sinuca',
    },
    es: {
      domino: 'Dominó', truco: 'Truco', cartas: 'UN', xadrez: 'Ajedrez',
      botao: 'Botón', damas: 'Damas', ludo: 'Ludo',
      gartic: 'Dibujo', stop: 'Stop', bomb: 'Bomb', artilharia: 'Gun Arena', sinuca: 'Billar',
    },
    en: {
      domino: 'Dominoes', truco: 'Truco', cartas: 'UN', xadrez: 'Chess',
      botao: 'Soccer', damas: 'Checkers', ludo: 'Ludo',
      gartic: 'Drawing', stop: 'Stop', bomb: 'Bomb', artilharia: 'Gun Arena', sinuca: 'Pool',
    },
  };

  var TEXTOS = {
    pt: {
      ranqueada: 'Ranqueada',
      subiu: 'Elo subiu!',
      caiu: 'Elo caiu',
      piso: 'Piso da liga',
      subiuLiga: 'Subiu de liga!',
      caiuLiga: 'Caiu de liga',
      antes: 'Antes',
      depois: 'Depois',
      pular: 'Pular',
      continuar: 'Continuar',
      pts: 'pts',
      ligas: { bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro', diamante: 'Diamante', mestre: 'Mestre' },
    },
    es: {
      ranqueada: 'Clasificatoria',
      subiu: '¡Subió tu Elo!',
      caiu: 'Bajó tu Elo',
      piso: 'Piso de liga',
      subiuLiga: '¡Subiste de liga!',
      caiuLiga: 'Bajaste de liga',
      antes: 'Antes',
      depois: 'Después',
      pular: 'Omitir',
      continuar: 'Continuar',
      pts: 'pts',
      ligas: { bronze: 'Bronce', prata: 'Plata', ouro: 'Oro', diamante: 'Diamante', mestre: 'Maestro' },
    },
    en: {
      ranqueada: 'Ranked',
      subiu: 'Elo up!',
      caiu: 'Elo down',
      piso: 'League floor',
      subiuLiga: 'League up!',
      caiuLiga: 'League down',
      antes: 'Before',
      depois: 'After',
      pular: 'Skip',
      continuar: 'Continue',
      pts: 'pts',
      ligas: { bronze: 'Bronze', prata: 'Silver', ouro: 'Gold', diamante: 'Diamond', mestre: 'Master' },
    },
  };

  function idiomaAtual() {
    var lang = (document.documentElement.lang || navigator.language || 'pt').toLowerCase();
    if (lang.indexOf('es') === 0) return 'es';
    if (lang.indexOf('en') === 0) return 'en';
    return 'pt';
  }

  function ligaDe(pontos) {
    var p = Math.max(0, Number(pontos) || 0);
    if (p >= 700) return LIGAS[4];
    if (p >= 450) return LIGAS[3];
    if (p >= 250) return LIGAS[2];
    if (p >= 100) return LIGAS[1];
    return LIGAS[0];
  }

  function progressoNaLiga(pontos) {
    var p = Math.max(0, Number(pontos) || 0);
    var l = ligaDe(p);
    if (l.id === 'mestre') return 100;
    var span = Math.max(1, l.max - l.min);
    return Math.max(0, Math.min(100, ((p - l.min) / span) * 100));
  }

  function tocarSomElo(subiu) {
    try {
      var volApi = window.__mesaAudio;
      var fator = volApi && typeof volApi.volEfeitos === 'function' ? volApi.volEfeitos() : 1;
      if (fator <= 0) return;
      var pref = localStorage.getItem('mesa-audio-global-efeitos');
      if (pref === 'desligado') return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      var dest = volApi && typeof volApi.destinoEfeitos === 'function' ? volApi.destinoEfeitos(ctx) : ctx.destination;
      var now = ctx.currentTime;
      var notas = subiu ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 293.66];
      var passo = subiu ? 0.075 : 0.11;
      for (var i = 0; i < notas.length; i++) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = subiu ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(notas[i], now + i * passo);
        gain.gain.setValueAtTime(0.0001, now + i * passo);
        gain.gain.exponentialRampToValueAtTime(subiu ? 0.11 : 0.085, now + i * passo + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * passo + (subiu ? 0.28 : 0.3));
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now + i * passo);
        osc.stop(now + i * passo + 0.34);
      }
      setTimeout(function () { ctx.close().catch(function () {}); }, 1300);
    } catch (_) {}
  }

  // ---- Motor leve de partículas em Canvas 2D (confetes 3D na subida, gotinhas/folhinhas na descida) ----
  function iniciarParticulasCanvas(canvas, subiu) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return function () {};
    }
    var ctx = canvas.getContext('2d');
    if (!ctx) return function () {};
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var coresSubida = ['#ffc93c', '#34d399', '#4aaeff', '#ff6b9d', '#a78bfa', '#fff0a8'];
    var coresDescida = ['#93c5fd', '#c4b5fd', '#fda4af', '#a5b4fc'];
    var itens = [];
    var cx = w / 2;
    var cy = h / 2 - 40;

    if (subiu) {
      for (var i = 0; i < 64; i++) {
        var lado = i % 2 === 0 ? -1 : 1;
        var ang = (lado < 0 ? -Math.PI * 0.72 : -Math.PI * 0.28) + (Math.random() - 0.5) * 0.75;
        var vel = 4.5 + Math.random() * 8.5;
        itens.push({
          x: cx + lado * (24 + Math.random() * 60),
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * vel,
          vy: Math.sin(ang) * vel - 2.2,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.24,
          cor: coresSubida[i % coresSubida.length],
          estrela: i % 5 === 0,
          vida: 1,
        });
      }
    } else {
      for (var j = 0; j < 26; j++) {
        itens.push({
          x: cx + (Math.random() - 0.5) * 320,
          y: cy - 160 - Math.random() * 140,
          vx: (Math.random() - 0.5) * 0.6,
          vy: 1.4 + Math.random() * 1.9,
          fase: Math.random() * Math.PI * 2,
          tam: 4 + Math.random() * 4.5,
          cor: coresDescida[j % coresDescida.length],
          vida: 1,
        });
      }
    }

    var ativo = true;
    var raf = 0;

    function desenharEstrela(r) {
      ctx.beginPath();
      for (var k = 0; k < 5; k++) {
        var a = (k * 4 * Math.PI) / 5 - Math.PI / 2;
        var px = Math.cos(a) * r;
        var py = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    function tick() {
      if (!ativo) return;
      ctx.clearRect(0, 0, w, h);
      var vivos = 0;
      for (var i = 0; i < itens.length; i++) {
        var p = itens[i];
        if (p.vida <= 0.02) continue;
        vivos++;
        if (subiu) {
          p.vy += 0.22;
          p.vx *= 0.985;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          p.vida -= 0.0085;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.vida));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.cor;
          if (p.estrela) {
            desenharEstrela(p.w * 0.7);
          } else {
            ctx.scale(1, Math.cos(p.rot * 2) * 0.6 + 0.4);
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          ctx.restore();
        } else {
          p.fase += 0.05;
          p.x += p.vx + Math.sin(p.fase) * 0.45;
          p.y += p.vy;
          p.vida -= 0.0065;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(0.78, p.vida));
          ctx.fillStyle = p.cor;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.tam * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      if (vivos > 0) raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return function () {
      ativo = false;
      if (raf) cancelAnimationFrame(raf);
    };
  }

  // ---- Estado do overlay ativo ----
  var overlayAtivo = null;
  var rafContador = 0;
  var timerAuto = 0;
  var timerGarantia = 0;
  var pararCanvas = null;
  var listenerTecla = null;

  function fechar() {
    if (rafContador) { cancelAnimationFrame(rafContador); rafContador = 0; }
    if (timerAuto) { clearTimeout(timerAuto); timerAuto = 0; }
    if (timerGarantia) { clearTimeout(timerGarantia); timerGarantia = 0; }
    if (pararCanvas) { pararCanvas(); pararCanvas = null; }
    if (listenerTecla) {
      window.removeEventListener('keydown', listenerTecla, true);
      listenerTecla = null;
    }
    var el = overlayAtivo;
    overlayAtivo = null;
    if (!el) return;
    el.classList.remove('visivel');
    el.classList.add('saindo');
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 220);
  }

  function mostrar(opts) {
    if (!opts) return;
    fechar();

    var antes = Math.max(0, Math.round(Number(opts.antes) || 0));
    var depois = Math.max(0, Math.round(Number(opts.depois) || 0));
    var delta = typeof opts.delta === 'number' ? Math.round(opts.delta) : (depois - antes);
    var subiu = delta > 0;
    var piso = Boolean(opts.piso) || (delta === 0 && !subiu);
    var lang = idiomaAtual();
    var tx = TEXTOS[lang] || TEXTOS.pt;
    var nomesJogos = JOGOS_NOMES[lang] || JOGOS_NOMES.pt;
    var jogoId = opts.jogo || '';
    var nomeJogo = jogoId && nomesJogos[jogoId] ? nomesJogos[jogoId] : '';

    var ligaAntes = ligaDe(antes);
    var ligaDepois = ligaDe(depois);
    var mudouLiga = ligaAntes.id !== ligaDepois.id;

    var backdrop = document.createElement('div');
    backdrop.className = 'mesa-elo-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', subiu ? tx.subiu : tx.caiu);

    var canvas = document.createElement('canvas');
    canvas.className = 'mesa-elo-canvas';
    backdrop.appendChild(canvas);

    var palco = document.createElement('div');
    palco.className = 'mesa-elo-palco ' + (subiu ? 'subiu' : 'caiu');

    if (subiu) {
      var halo = document.createElement('div');
      halo.className = 'mesa-elo-halo';
      palco.appendChild(halo);
    }

    // Mascote Lumi saltando do topo do cartão
    var lumiWrap = document.createElement('div');
    lumiWrap.className = 'mesa-elo-lumi-wrap';
    var lumiImg = document.createElement('img');
    lumiImg.className = 'mesa-elo-lumi';
    lumiImg.alt = 'Lumi';
    lumiImg.draggable = false;
    lumiImg.src = subiu ? BASE_ARTE + 'arte/elo/lumi-subiu.png?v=2' : BASE_ARTE + 'arte/elo/lumi-caiu.png?v=2';
    lumiWrap.appendChild(lumiImg);
    palco.appendChild(lumiWrap);

    var card = document.createElement('div');
    card.className = 'mesa-elo-card';

    // Pill com ícone 3D do minigame jogado
    var jogoPill = document.createElement('div');
    jogoPill.className = 'mesa-elo-jogo-pill';
    if (jogoId && JOGOS_ICONE[jogoId]) {
      var jImg = document.createElement('img');
      jImg.className = 'mesa-elo-jogo-icone';
      jImg.src = JOGOS_ICONE[jogoId];
      jImg.alt = '';
      jImg.draggable = false;
      jogoPill.appendChild(jImg);
    }
    var jTxt = document.createElement('span');
    jTxt.textContent = nomeJogo || tx.ranqueada;
    jogoPill.appendChild(jTxt);
    card.appendChild(jogoPill);

    // Botão Pular
    var btnPular = document.createElement('button');
    btnPular.type = 'button';
    btnPular.className = 'mesa-elo-pular';
    btnPular.textContent = '×';
    btnPular.setAttribute('aria-label', tx.fechar || 'Fechar');
    btnPular.title = tx.fechar || 'Fechar';
    btnPular.addEventListener('click', function (ev) {
      ev.stopPropagation();
      fechar();
    });
    card.appendChild(btnPular);

    // Faixa 3D do título (estilo Roleta da Mesa)
    var faixa = document.createElement('div');
    faixa.className = 'mesa-elo-faixa';
    faixa.textContent = mudouLiga
      ? (subiu ? tx.subiuLiga : tx.caiuLiga)
      : (subiu ? tx.subiu : (piso ? tx.piso : tx.caiu));
    card.appendChild(faixa);

    // Painel branco com emblema 3D da liga + Elo + barra
    var painel = document.createElement('div');
    painel.className = 'mesa-elo-painel';

    var embLinha = document.createElement('div');
    embLinha.className = 'mesa-elo-emblema-linha';

    var embBox = document.createElement('div');
    embBox.className = 'mesa-elo-emblema-box';
    var embImg = document.createElement('img');
    embImg.className = 'mesa-elo-emblema-img';
    embImg.alt = tx.ligas[ligaDepois.id] || ligaDepois.id;
    embImg.draggable = false;
    embImg.src = ligaDepois.img;
    embBox.appendChild(embImg);

    var ptsCol = document.createElement('div');
    ptsCol.className = 'mesa-elo-pontos-col';

    var ligaTxt = document.createElement('div');
    ligaTxt.className = 'mesa-elo-liga-txt';
    var ligaNome = document.createElement('span');
    ligaNome.textContent = tx.ligas[ligaDepois.id] || ligaDepois.id;
    ligaTxt.appendChild(ligaNome);
    if (mudouLiga) {
      var badgeLiga = document.createElement('span');
      badgeLiga.className = 'mesa-elo-liga-badge';
      badgeLiga.textContent = (tx.ligas[ligaAntes.id] || ligaAntes.id) + ' → ' + (tx.ligas[ligaDepois.id] || ligaDepois.id);
      ligaTxt.appendChild(badgeLiga);
    }

    var numLinha = document.createElement('div');
    numLinha.className = 'mesa-elo-numero-linha';
    var elValor = document.createElement('span');
    elValor.className = 'mesa-elo-valor';
    elValor.textContent = String(antes);
    var elDelta = document.createElement('span');
    elDelta.className = 'mesa-elo-delta';
    elDelta.textContent = delta > 0 ? '▲ +' + delta : delta < 0 ? '▼ ' + delta : '▼ 0';
    numLinha.appendChild(elValor);
    numLinha.appendChild(elDelta);

    ptsCol.appendChild(ligaTxt);
    ptsCol.appendChild(numLinha);

    embLinha.appendChild(embBox);
    embLinha.appendChild(ptsCol);
    painel.appendChild(embLinha);

    // Comparação Antes -> Depois
    var comp = document.createElement('div');
    comp.className = 'mesa-elo-comparacao';
    comp.innerHTML =
      '<span>' + tx.antes + ': <b>' + antes + '</b></span>' +
      '<span>→</span>' +
      '<span>' + tx.depois + ': <b>' + depois + '</b> ' + tx.pts + '</span>';
    painel.appendChild(comp);

    // Barra de progresso da liga
    var barraLabels = document.createElement('div');
    barraLabels.className = 'mesa-elo-barra-labels';
    barraLabels.innerHTML =
      '<span>' + (tx.ligas[ligaDepois.id] || ligaDepois.id) + '</span>' +
      '<span>' + (ligaDepois.id === 'mestre' ? depois + ' ' + tx.pts : depois + ' / ' + ligaDepois.max) + '</span>';
    var trilha = document.createElement('div');
    trilha.className = 'mesa-elo-barra-trilha';
    var fill = document.createElement('div');
    fill.className = 'mesa-elo-barra-fill';
    var pctInicial = mudouLiga ? (subiu ? 0 : 100) : progressoNaLiga(antes);
    var pctFinal = progressoNaLiga(depois);
    fill.style.width = pctInicial.toFixed(1) + '%';
    trilha.appendChild(fill);
    painel.appendChild(barraLabels);
    painel.appendChild(trilha);

    card.appendChild(painel);

    // Botão 3D Continuar
    var btnContinuar = document.createElement('button');
    btnContinuar.type = 'button';
    btnContinuar.className = 'mesa-elo-continuar';
    btnContinuar.textContent = tx.continuar;
    btnContinuar.addEventListener('click', function (ev) {
      ev.stopPropagation();
      fechar();
    });
    card.appendChild(btnContinuar);

    var durAuto = typeof opts.duracaoAutoMs === 'number' ? opts.duracaoAutoMs : 10000;
    if (durAuto > 0) {
      var timerBar = document.createElement('div');
      timerBar.className = 'mesa-elo-timer';
      timerBar.style.transition = 'transform ' + durAuto + 'ms linear';
      card.appendChild(timerBar);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (overlayAtivo !== backdrop) return;
          timerBar.style.transform = 'scaleX(0)';
          timerAuto = setTimeout(fechar, durAuto);
        });
      });
    }

    palco.appendChild(card);
    backdrop.appendChild(palco);

    var animacaoConcluida = false;
    function concluirContagem() {
      if (animacaoConcluida) return;
      if (rafContador) { cancelAnimationFrame(rafContador); rafContador = 0; }
      animacaoConcluida = true;
      elValor.textContent = String(depois);
      fill.style.width = pctFinal.toFixed(1) + '%';
      elValor.classList.add('pulso');
      setTimeout(function () { elValor.classList.remove('pulso'); }, 260);
    }

    // Fecha em ×, Continuar, Esc ou quando a barrinha acaba

    listenerTecla = function (ev) {
      if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        fechar();
      }
    };
    window.addEventListener('keydown', listenerTecla, true);

    document.body.appendChild(backdrop);
    overlayAtivo = backdrop;

    requestAnimationFrame(function () {
      backdrop.classList.add('visivel');
      pararCanvas = iniciarParticulasCanvas(canvas, subiu);
      setTimeout(function () {
        fill.style.width = pctFinal.toFixed(1) + '%';
      }, 220);
    });

    tocarSomElo(subiu);

    var inicio = performance.now();
    var durContagem = 920;
    function passo(agora) {
      var t = Math.min(1, (agora - inicio) / durContagem);
      var eased = 1 - Math.pow(1 - t, 3);
      var atual = Math.round(antes + (depois - antes) * eased);
      elValor.textContent = String(atual);
      if (t < 1) {
        rafContador = requestAnimationFrame(passo);
      } else {
        concluirContagem();
      }
    }
    rafContador = requestAnimationFrame(passo);
    timerGarantia = setTimeout(concluirContagem, durContagem + 120);
  }

  // ---- Integração automática com todos os 12 minigames ranqueados (incl. Sinuca e jogos com .estado aninhado) ----
  function detectarJogoAtivo(estado) {
    if (!estado) return null;
    if (estado.ludo) return 'ludo';
    if (estado.damas) return 'damas';
    if (estado.xadrez) return 'xadrez';
    if (estado.botao) return 'botao';
    if (estado.truco) return 'truco';
    if (estado.cartas) return 'cartas';
    if (estado.jogo) return 'domino';
    if (estado.gartic) return 'gartic';
    if (estado.bomb) return 'bomb';
    if (estado.artilharia) return 'artilharia';
    if (estado.stop) return 'stop';
    if (estado.sinucaSite || estado.sinuca) return 'sinuca';
    return null;
  }

  function faseDe(bloco) {
    if (!bloco) return null;
    return (bloco.estado && bloco.estado.fase) || bloco.fase || null;
  }

  function detectarFim(estado) {
    if (!estado) return null;
    if (estado.ludo && estado.ludo.vencedor !== null && estado.ludo.vencedor !== undefined) return 'ludo';
    if (faseDe(estado.damas) === 'fim') return 'damas';
    if (faseDe(estado.xadrez) === 'fim') return 'xadrez';
    if (faseDe(estado.botao) === 'fim') return 'botao';
    if (faseDe(estado.truco) === 'fim') return 'truco';
    if (faseDe(estado.cartas) === 'fim') return 'cartas';
    if (estado.jogo && estado.jogo.fase === 'fim-de-jogo') return 'domino';
    if (faseDe(estado.gartic) === 'fim') return 'gartic';
    if (faseDe(estado.bomb) === 'fim') return 'bomb';
    if (faseDe(estado.artilharia) === 'fim') return 'artilharia';
    if (faseDe(estado.stop) === 'fim') return 'stop';
    if (estado.sinucaSite && estado.sinucaSite.encerrada) return 'sinuca';
    return null;
  }

  function contaAtual() {
    try {
      var api = window.__mesaConta;
      if (!api) return null;
      var perfil = api.perfil && api.perfil();
      var base = api.base && api.base();
      if (!perfil || perfil.visitante || !perfil.code || !base) return null;
      return { code: perfil.code, base: base };
    } catch (_) {
      return null;
    }
  }

  function buscarSnapshotElo(jogo) {
    var c = contaAtual();
    if (!c) return Promise.resolve(null);
    var chaveJogo = jogo ? ('rankeado:' + jogo) : 'rankeado';
    return fetch(c.base + '/ranking?jogo=' + encodeURIComponent(chaveJogo) + '&code=' + encodeURIComponent(c.code))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return null;
        var eu = d.eu || (Array.isArray(d.top) ? d.top.find(function (x) { return x && x.code === c.code; }) : null);
        return {
          pontos: eu ? (Number(eu.pontos) || 0) : 0,
          v: eu ? (Number(eu.v) || 0) : 0,
          p: eu ? (Number(eu.p) || 0) : 0,
        };
      })
      .catch(function () { return null; });
  }

  function estaEmLobby(estado) {
    if (!estado) return false;
    return !estado.ludo && !estado.damas && !estado.xadrez && !estado.botao &&
      !estado.truco && !estado.cartas && !estado.jogo && !estado.gartic &&
      !estado.bomb && !estado.artilharia && !estado.stop && !estado.sinuca && !estado.sinucaSite;
  }

  var mesaAtual = '';
  var jogoSnapshot = '';
  var promessaAntes = null;
  var disparadoChave = '';
  var canceladorPoll = 0;
  var pendenteExibicao = null; // { codigo, jogo, promessaAntes, payload }

  function iniciarCapturaFim(codigo, jogoFim) {
    var chave = codigo + ':' + jogoFim;
    if (disparadoChave === chave) return;
    disparadoChave = chave;
    var snapAntes = (promessaAntes && jogoSnapshot === jogoFim) ? promessaAntes : buscarSnapshotElo(jogoFim);
    pendenteExibicao = { codigo: codigo, jogo: jogoFim, promessaAntes: snapAntes, payload: null };
    var tokenPoll = ++canceladorPoll;
    var atrasos = [350, 650, 1000, 1500];

    Promise.resolve(snapAntes).then(function (antes) {
      if (!antes || tokenPoll !== canceladorPoll) return;
      var tentativa = 0;

      function checar() {
        if (tokenPoll !== canceladorPoll) return;
        buscarSnapshotElo(jogoFim).then(function (depois) {
          if (tokenPoll !== canceladorPoll) return;
          if (depois && (depois.pontos !== antes.pontos || depois.p > antes.p)) {
            try { window.__mesaEloCacheReset && window.__mesaEloCacheReset(); } catch (_) {}
            var delta = depois.pontos - antes.pontos;
            var payload = {
              antes: antes.pontos,
              depois: depois.pontos,
              delta: delta,
              jogo: jogoFim,
              piso: delta === 0 && depois.p > antes.p,
            };
            if (pendenteExibicao && pendenteExibicao.codigo === codigo) {
              pendenteExibicao.payload = payload;
            }
            return;
          }
          if (tentativa < atrasos.length) {
            var espera = atrasos[tentativa++];
            setTimeout(checar, espera);
          }
        });
      }

      setTimeout(checar, atrasos[tentativa++]);
    });
  }

  function exibirQuandoSair() {
    var pend = pendenteExibicao;
    if (!pend) return;
    pendenteExibicao = null;
    disparadoChave = '';
    jogoSnapshot = '';
    promessaAntes = null;
    try { window.__mesaEloCacheReset && window.__mesaEloCacheReset(); } catch (_) {}

    if (pend.payload) {
      var dado = pend.payload;
      setTimeout(function () { mostrar(dado); }, 280);
      return;
    }

    // Jogador saiu antes do polling terminar: resolve rápido já na sala/home
    var tokenSaida = ++canceladorPoll;
    var atrasos = [260, 550, 950, 1400];
    Promise.resolve(pend.promessaAntes).then(function (antes) {
      if (!antes || tokenSaida !== canceladorPoll) return;
      var tentativa = 0;
      function checarSaida() {
        if (tokenSaida !== canceladorPoll) return;
        buscarSnapshotElo(pend.jogo).then(function (depois) {
          if (tokenSaida !== canceladorPoll) return;
          if (depois && (depois.pontos !== antes.pontos || depois.p > antes.p)) {
            try { window.__mesaEloCacheReset && window.__mesaEloCacheReset(); } catch (_) {}
            var delta = depois.pontos - antes.pontos;
            mostrar({
              antes: antes.pontos,
              depois: depois.pontos,
              delta: delta,
              jogo: pend.jogo,
              piso: delta === 0 && depois.p > antes.p,
            });
            return;
          }
          if (tentativa < atrasos.length) {
            setTimeout(checarSaida, atrasos[tentativa++]);
          }
        });
      }
      setTimeout(checarSaida, atrasos[tentativa++]);
    });
  }

  function aoSair() {
    mesaAtual = '';
    jogoSnapshot = '';
    promessaAntes = null;
    disparadoChave = '';
    if (pendenteExibicao) {
      exibirQuandoSair();
    } else {
      canceladorPoll++;
    }
  }

  function marcarFim(codigoMesa, jogoFim, ehRank) {
    if (ehRank === false) return;
    if (!contaAtual()) return;
    var codigo = String(codigoMesa || mesaAtual || '');
    if (!codigo || !jogoFim) return;
    iniciarCapturaFim(codigo, jogoFim);
  }

  function aoEstado(atual, anterior, codigoMesa, modoEntrada) {
    if (!atual || atual.espectador) return;

    // Se havia Elo pendente e o jogador voltou para a sala/lobby da mesa (ex.: "Voltar à mesa"), exibe agora
    if (pendenteExibicao && estaEmLobby(atual) && !estaEmLobby(anterior)) {
      exibirQuandoSair();
      return;
    }

    // Se voltou ao lobby sem pendência, libera para nova partida/revanche na mesma sala
    if (estaEmLobby(atual)) {
      disparadoChave = '';
    }

    var modo = modoEntrada || (atual.entrada && atual.entrada.modo) || (atual.sinucaSite && atual.sinucaSite.rankeado ? 'rankeado' : '');
    if (modo !== 'rankeado') return;
    if (!contaAtual()) return;

    var codigo = String(codigoMesa || '');
    if (!codigo) return;

    var jogoAtivo = detectarJogoAtivo(atual) || atual.jogoDaSala || '';
    if (jogoAtivo && (mesaAtual !== codigo || jogoSnapshot !== jogoAtivo || !promessaAntes)) {
      mesaAtual = codigo;
      jogoSnapshot = jogoAtivo;
      promessaAntes = buscarSnapshotElo(jogoAtivo);
      canceladorPoll++;
    }

    var jogoFim = detectarFim(atual);
    if (!jogoFim) return;
    var estavaFim = Boolean(detectarFim(anterior));
    if (estavaFim) return;

    // Guarda o resultado em segundo plano; NÃO exibe durante a partida (só ao sair para sala ou home)
    iniciarCapturaFim(codigo, jogoFim);
  }

  var api = {
    mostrar: mostrar,
    fechar: fechar,
    aoEstado: aoEstado,
    aoSair: aoSair,
    marcarFim: marcarFim,
    detectarFim: detectarFim,
    ligaDe: ligaDe,
    _pendente: function () { return pendenteExibicao; },
  };

  window.__mesaElo = api;
  window.MesaElo = api;
})();

;
/* Mesa — Processo completo de atualização (obrigatória/opcional, carregando, erro, abrir Play) e novidades da versão.
   100% identidade visual da Mesa (ilustração, Lumi, moldura dourada, Nunito, partículas e sons respeitando mesa-audio.js). */
(function () {
  'use strict';

  var VERSAO_ATUAL = '1.0.34';
  var CODIGO_ATUAL = 37;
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
      notas: ["Entrada direta contra a CPU sem fila de espera.","Arena de Mascotes v4 (Dado da Mesa e equilíbrio atualizado).","Correções no Gun Arena e no Desenhe (desistência, vagas, palavra e revanche)."]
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
      notas: ["Play directly against CPU with no waiting queue.","Pet Arena v4 (Mesa Die look and updated balance).","Gun Arena and Draw fixes (forfeit, open seats, revealed word and rematch)."]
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
      notas: ["Entrada directa contra la CPU sin cola de espera.","Arena de Mascotas v4 (aspecto Dado de Mesa y equilibrio actualizado).","Correcciones en Gun Arena y Dibuja (abandono, lugares, palabra y revancha)."]
    },
    ja: {
      badgeNov: 'MESA • v' + VERSAO_ATUAL,
      tituloNov: 'Mesaの新着情報！',
      subNov: '次の対局の準備はばっちりです。',
      btnContinuar: 'さあ、遊ぼう！',
      badgeUpd: '新バージョン',
      badgeObrig: '必須アップデート',
      tituloUpd: 'Mesaを更新しよう！',
      subUpd: 'Google Playで新しい機能が待っています。',
      subObrig: 'この古いバージョンは使えなくなりました。続けるには更新してください。',
      btnAtualizar: 'Google Playで更新',
      btnAbrindoPlay: 'Google Playを開いています…',
      btnTentarNovamente: 'もう一度試す',
      btnDepois: 'あとで',
      carregandoVer: 'Mesaの更新を確認しています…',
      erroRede: '接続できず、更新を確認できませんでした。インターネットを確認して、もう一度お試しください。',
      erroPlay: 'Google Playを自動で開けませんでした。下のボタンでもう一度お試しください。',
      fechar: '閉じる',
      notas: ["待ち時間なしでCPUとすぐ対戦できます。","ペットアリーナv4（新デザインとバランス調整）。","ガンアリーナとお絵かきの修正（降参、空席、正解表示、再戦）。"]
    }
  };

  function idioma() {
    var raw = '';
    try { raw = localStorage.getItem('idioma') || ''; } catch (_) {}
    if (!raw) raw = document.documentElement.lang || navigator.language || 'pt';
    raw = String(raw).toLowerCase();
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('es')) return 'es';
    if (raw.startsWith('ja')) return 'ja';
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
    if (document.querySelector('.partida, .bomb-tela, .tela-sala, dialog[open], .mn-overlay, .pp-janela')) return true;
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
            var notas = (info.notas && (info.notas[lang] || (lang === 'ja' && info.notas.en) || info.notas.pt)) || null;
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
    /* 1a visita (mesmo direto numa sala): nada e novidade para quem nunca abriu. Guarda a versao e espera a proxima. */
    try { if (localStorage.getItem(CHAVE_VISTO) === null && +(JSON.parse(localStorage.getItem('mesa-pops-v1') || '{}').abertos || 0) < 2) localStorage.setItem(CHAVE_VISTO, VERSAO_ATUAL); } catch (_) {}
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

;
/* Bomb: marca "VOCE" sobre o seu bichinho e explica o jogo na primeira partida. So visual. */
(()=>{
const T={pt:{voce:'VOCÊ',como:'Como jogar',titulo:'Seja o último de pé!',p:['Ande com as setas','Toque em BOMBA e saia da linha do fogo','Quebre caixotes e pegue os itens','Ficha roxa com borda vermelha é maldição'],ok:'Entendi, jogar'},
en:{voce:'YOU',como:'How to play',titulo:'Be the last one standing!',p:['Move with the arrows','Tap the bomb button and get out of the fire line','Break crates and grab the items','Purple tile with red border is a curse'],ok:'Got it, play'},
es:{voce:'TÚ',como:'Cómo jugar',titulo:'¡Sé el último en pie!',p:['Muévete con las flechas','Toca BOMBA y sal de la línea de fuego','Rompe cajas y recoge los objetos','La ficha morada con borde rojo es maldición'],ok:'Entendido, jugar'},
ja:{voce:'あなた',como:'遊び方',titulo:'最後まで生き残ろう！',p:['矢印で移動する','ボムを置いて、炎の列から逃げる','箱を壊してアイテムを取る','赤枠の紫アイテムは呪い'],ok:'OK'}};
const CHAVE='mesa-bomb-ajuda-v1';
const lingua=()=>T[(document.documentElement.lang||'pt').slice(0,2)]||T.en;
const lido=()=>{try{return localStorage.getItem(CHAVE)==='1'}catch{return false}};
const marca=()=>{try{localStorage.setItem(CHAVE,'1')}catch{}};
const el=(tag,props={},...filhos)=>{const e=Object.assign(document.createElement(tag),props);e.append(...filhos);return e};
let feita=null;
function ajuda(tela,t){
 const tab=tela.querySelector('.bomb-tabuleiro');if(!tab)return;
 const cartao=el('div',{className:'bomb-ajuda'});cartao.setAttribute('role','note');
 const fecha=()=>{clearTimeout(tempo);cartao.remove();marca();tela.removeEventListener('pointerdown',toque,true);window.removeEventListener('keydown',fecha)};
 const toque=e=>{if(e.target.closest('.bomb-direcao,.bomb-soltar'))fecha()};
 const botao=el('button',{type:'button',textContent:t.ok});botao.addEventListener('pointerdown',e=>e.stopPropagation());botao.addEventListener('click',fecha);
 cartao.append(el('h2',{textContent:t.titulo}),el('ol',{},...t.p.map((s,i)=>el('li',{},el('b',{textContent:['🎮','💣','📦','☠️'][i]}),el('span',{textContent:s})))),botao);
 tab.append(cartao);tela.addEventListener('pointerdown',toque,true);window.addEventListener('keydown',fecha);
 /* nunca fica na frente da partida por muito tempo */
 const tempo=setTimeout(fecha,9000);
}
function olha(){
 const tela=document.querySelector('.bomb-tela');if(!tela)return;
 const t=lingua();
 const resumo=tela.querySelector('.bomb-regras summary');if(resumo&&resumo.dataset.rotulo!==t.como)resumo.dataset.rotulo=t.como;
 const regras=tela.querySelector('.bomb-regras');if(resumo&&regras&&!regras.querySelector('.bomb-passos-curtos'))resumo.after(el('ul',{className:'bomb-passos-curtos'},...[t.titulo,...t.p].map(s=>el('li',{textContent:s}))));
 const barra=document.querySelector('.topo-espera');const b=barra?Math.round(barra.getBoundingClientRect().bottom):0;if(b>0&&b<200)tela.style.setProperty('--bm-topo',(b+6)+'px');else tela.style.removeProperty('--bm-topo');
 const eu=tela.querySelector('.bomb-jogador.eu');const n=eu&&/\bbomb-cor-(\d)\b/.exec(eu.className)?.[1];
 for(const p of tela.querySelectorAll('.bomb-pecas>.bomb-peao,.bomb-pecas>.bomb-fantasma')){
  const meu=n!=null&&p.classList.contains('bomb-cor-'+n);let m=p.querySelector(':scope>.bomb-voce');
  if(meu&&!m)p.append(el('span',{className:'bomb-voce',textContent:t.voce}));else if(!meu&&m)m.remove();
 }
 if(eu&&feita!==tela&&!lido()){feita=tela;ajuda(tela,t)}
}
let pendente=false;
new MutationObserver(()=>{if(pendente)return;pendente=true;requestAnimationFrame(()=>{pendente=false;olha()})}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
olha();
})();

;
(() => {
  if (window.__mesaRecompensaEfeitoAtivo) return;
  window.__mesaRecompensaEfeitoAtivo = true;

  const CORES_CONFETE = [
    '#FFD166', // ouro brilhante
    '#FF9F1C', // ambar quente
    '#4CC9F0', // azul-ceu Mesa
    '#52E5A8', // menta vibrante
    '#FF5D8F', // rosa coral
    '#B388FF', // lavanda Lumi
    '#FFFFFF', // brilho branco
  ];

  const CORES_BRILHO = [
    '#FFF5B8',
    '#FFD84D',
    '#FFFFFF',
    '#8CE9FF',
    '#E0B3FF',
  ];

  let rafId = 0;
  let canvasAtivo = null;
  let hostObserver = null;
  let fadeInicio = 0;
  let particulas = [];
  let ondas = [];
  let ultimoInicio = 0;

  function prefereMovimentoReduzido() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  function limparCanvas() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (hostObserver) {
      hostObserver.disconnect();
      hostObserver = null;
    }
    if (canvasAtivo) {
      try {
        if (typeof canvasAtivo.hidePopover === 'function' && canvasAtivo.matches(':popover-open')) {
          canvasAtivo.hidePopover();
        }
      } catch {}
      canvasAtivo.remove();
      canvasAtivo = null;
    }
    particulas = [];
    ondas = [];
    fadeInicio = 0;
  }

  function iniciarFadeSaida() {
    if (!canvasAtivo || fadeInicio) return;
    fadeInicio = performance.now();
  }

  function criarCanvasTopo(dialogEl) {
    limparCanvas();
    const canvas = document.createElement('canvas');
    canvas.className = 'mesa-recompensa-fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(window.innerWidth, 320);
    const h = Math.max(window.innerHeight, 320);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let usouPopover = false;
    if (typeof canvas.showPopover === 'function') {
      try {
        canvas.setAttribute('popover', 'manual');
        document.body.appendChild(canvas);
        canvas.showPopover();
        usouPopover = true;
      } catch {
        canvas.remove();
        canvas.removeAttribute('popover');
      }
    }

    if (!usouPopover) {
      const host = dialogEl && dialogEl.isConnected ? dialogEl : document.body;
      host.appendChild(canvas);
      // Se o modal atualizar via replaceChildren(), recoloca o canvas no topo
      if (host !== document.body && typeof MutationObserver === 'function') {
        hostObserver = new MutationObserver(() => {
          if (canvasAtivo === canvas && host.isConnected && !canvas.isConnected) {
            host.appendChild(canvas);
          }
        });
        hostObserver.observe(host, { childList: true });
      }
    }

    canvasAtivo = canvas;
    return { canvas, ctx, w, h };
  }

  function desenharEstrela4Pontas(ctx, raio) {
    const interno = raio * 0.34;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? raio : interno;
      const ang = (i * Math.PI) / 4;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function gerarParticulas(rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.42;
    const larguraUtil = Math.max(rect.width * 0.78, 120);
    const escalaTela = Math.min(Math.max(window.innerWidth / 420, 0.85), 1.25);

    const novasParticulas = [];

    // 1. Confetes coloridos saindo em leque para cima a partir do botao
    const qtdConfetes = 44;
    for (let i = 0; i < qtdConfetes; i++) {
      const t = (i + Math.random() * 0.8) / qtdConfetes;
      const ox = rect.left + rect.width * (0.1 + t * 0.8);
      const oy = rect.top + rect.height * (0.15 + Math.random() * 0.5);

      // Leque principal voltado para cima (-155 deg a -25 deg)
      const viesLateral = (t - 0.5) * 0.95;
      const ang = -Math.PI / 2 + viesLateral + (Math.random() - 0.5) * 0.75;
      const vel = (260 + Math.random() * 340) * escalaTela;
      const formaRand = Math.random();
      const forma = formaRand < 0.56 ? 'fita' : formaRand < 0.82 ? 'pilula' : 'circulo';

      novasParticulas.push({
        tipo: 'confete',
        forma,
        x: ox,
        y: oy,
        vx: Math.cos(ang) * vel,
        vy: Math.sin(ang) * vel - (60 + Math.random() * 90) * escalaTela,
        grav: (680 + Math.random() * 240) * escalaTela,
        arrasto: 0.968 + Math.random() * 0.014,
        largura: (forma === 'circulo' ? 5.5 + Math.random() * 3.5 : 6.5 + Math.random() * 5) * escalaTela,
        altura: (forma === 'fita' ? 11 + Math.random() * 6 : 6.5 + Math.random() * 3.5) * escalaTela,
        cor: CORES_CONFETE[i % CORES_CONFETE.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 11,
        tilt: Math.random() * Math.PI * 2,
        vTilt: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 8),
        balanco: Math.random() * Math.PI * 2,
        vBalanco: 4 + Math.random() * 4,
        atraso: Math.random() * 65,
        vida: 780 + Math.random() * 380,
      });
    }

    // 2. Brilhinhos (estrelas de 4 pontas cintilantes) ao redor e acima do botao
    const qtdBrilhos = 20;
    for (let i = 0; i < qtdBrilhos; i++) {
      const espalhar = (Math.random() - 0.5) * larguraUtil * 1.18;
      const ox = cx + espalhar;
      const oy = cy + (Math.random() - 0.5) * rect.height * 0.95;
      const ang = -Math.PI / 2 + (espalhar / larguraUtil) * 1.2 + (Math.random() - 0.5) * 0.9;
      const vel = (95 + Math.random() * 195) * escalaTela;

      novasParticulas.push({
        tipo: 'brilho',
        x: ox,
        y: oy,
        vx: Math.cos(ang) * vel,
        vy: Math.sin(ang) * vel - 40 * escalaTela,
        grav: 110 * escalaTela,
        arrasto: 0.94,
        raio: (5.5 + Math.random() * 7.5) * escalaTela,
        cor: CORES_BRILHO[i % CORES_BRILHO.length],
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 4.5,
        atraso: Math.random() * 120,
        vida: 520 + Math.random() * 420,
      });
    }

    // 3. Flash suave e anel de brilho expandindo a partir do botao
    const novasOndas = [
      {
        x: cx,
        y: cy,
        rx0: Math.max(rect.width * 0.32, 48),
        ry0: Math.max(rect.height * 0.45, 20),
        rx1: Math.max(rect.width * 0.72, 130),
        ry1: Math.max(rect.height * 2.1, 88),
        vida: 340,
      },
    ];

    return { novasParticulas, novasOndas };
  }

  function dispararEfeito(botao) {
    const agora = performance.now();
    if (agora - ultimoInicio < 180) return;
    ultimoInicio = agora;

    const dialog = botao.closest('dialog.bn-janela.bn-diaria');
    const rect = botao.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    // Feedback visual tátil no botão e no cartão do dia
    botao.classList.remove('mesa-coletar-pop');
    void botao.offsetWidth;
    botao.classList.add('mesa-coletar-pop');
    window.setTimeout(() => botao.classList.remove('mesa-coletar-pop'), 520);

    const cardHoje = dialog ? dialog.querySelector('.bn-dia.hoje') : null;
    if (cardHoje) {
      cardHoje.classList.remove('mesa-dia-brilho');
      void cardHoje.offsetWidth;
      cardHoje.classList.add('mesa-dia-brilho');
      window.setTimeout(() => cardHoje.classList.remove('mesa-dia-brilho'), 560);
    }

    if (prefereMovimentoReduzido()) return;

    const palco = criarCanvasTopo(dialog);
    if (!palco) return;
    const { ctx, w, h } = palco;

    const { novasParticulas, novasOndas } = gerarParticulas(rect);
    particulas = novasParticulas;
    ondas = novasOndas;
    fadeInicio = 0;

    const t0 = performance.now();
    let tAnterior = t0;

    function quadro(tAtual) {
      const dt = Math.min((tAtual - tAnterior) / 1000, 0.05);
      tAnterior = tAtual;
      const decorrido = tAtual - t0;

      let multFade = 1;
      if (fadeInicio) {
        multFade = Math.max(0, 1 - (tAtual - fadeInicio) / 180);
        if (multFade <= 0) {
          limparCanvas();
          return;
        }
      }

      ctx.clearRect(0, 0, w, h);

      let aindaVivo = false;

      // Ondas / flash de brilho
      for (const onda of ondas) {
        const p = decorrido / onda.vida;
        if (p >= 1) continue;
        aindaVivo = true;
        const ease = 1 - Math.pow(1 - p, 3);
        const rx = onda.rx0 + (onda.rx1 - onda.rx0) * ease;
        const ry = onda.ry0 + (onda.ry1 - onda.ry0) * ease;
        const alpha = (1 - p) * 0.55 * multFade;

        ctx.save();
        ctx.translate(onda.x, onda.y);
        ctx.scale(1, ry / Math.max(rx, 1));
        const grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
        grad.addColorStop(0, `rgba(255, 245, 190, ${alpha * 0.7})`);
        grad.addColorStop(0.65, `rgba(255, 214, 92, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(255, 214, 92, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particulas
      for (const p of particulas) {
        const tLocal = decorrido - p.atraso;
        if (tLocal < 0) {
          aindaVivo = true;
          continue;
        }
        const progresso = tLocal / p.vida;
        if (progresso >= 1) continue;
        aindaVivo = true;

        // Fisica
        const fatorArrasto = Math.pow(p.arrasto, dt * 60);
        p.vx *= fatorArrasto;
        p.vy = p.vy * fatorArrasto + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        if (p.tipo === 'confete') {
          p.tilt += p.vTilt * dt;
          p.balanco += p.vBalanco * dt;
          p.x += Math.sin(p.balanco) * 26 * dt;

          const alpha = (progresso < 0.68 ? 1 : Math.max(0, 1 - (progresso - 0.68) / 0.32)) * multFade;
          const escalaEntrada = progresso < 0.08 ? 0.45 + (progresso / 0.08) * 0.55 : 1;
          const flipY = 0.25 + Math.abs(Math.cos(p.tilt)) * 0.75;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(escalaEntrada, escalaEntrada * flipY);
          ctx.fillStyle = p.cor;

          if (p.forma === 'circulo') {
            ctx.beginPath();
            ctx.arc(0, 0, p.largura * 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.forma === 'pilula') {
            const rw = p.largura;
            const rh = p.altura;
            const rr = Math.min(rw, rh) * 0.48;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(-rw / 2, -rh / 2, rw, rh, rr);
            } else {
              ctx.rect(-rw / 2, -rh / 2, rw, rh);
            }
            ctx.fill();
          } else {
            ctx.fillRect(-p.largura / 2, -p.altura / 2, p.largura, p.altura);
          }
          ctx.restore();
        } else {
          // Brilhinho de 4 pontas com cintilacao suave
          const pico = Math.sin(progresso * Math.PI);
          const cintilar = 0.72 + 0.28 * Math.sin(tLocal * 0.035);
          const alpha = Math.max(0, pico * cintilar) * multFade;
          const raio = p.raio * (0.45 + 0.7 * pico);

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.cor;
          ctx.shadowColor = 'rgba(255, 232, 130, 0.85)';
          ctx.shadowBlur = 8;
          desenharEstrela4Pontas(ctx, raio);
          ctx.restore();
        }
      }

      if (aindaVivo) {
        rafId = requestAnimationFrame(quadro);
      } else {
        limparCanvas();
      }
    }

    rafId = requestAnimationFrame(quadro);
  }

  // Captura o clique ANTES do handler do bundle desabilitar o botao (vs -> disabled=true)
  document.addEventListener(
    'click',
    (ev) => {
      const alvo = ev.target;
      if (!(alvo instanceof Element)) return;
      const botao = alvo.closest('dialog.bn-janela.bn-diaria button.bn-acao');
      if (!botao || botao.disabled) return;
      dispararEfeito(botao);
    },
    true
  );

  // Encerra suavemente se o usuario apertar Escape ou fechar o modal
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape' && canvasAtivo) {
        iniciarFadeSaida();
      }
    },
    true
  );

  document.addEventListener(
    'close',
    (ev) => {
      const alvo = ev.target;
      if (alvo instanceof Element && alvo.matches('dialog.bn-janela.bn-diaria') && canvasAtivo) {
        iniciarFadeSaida();
      }
    },
    true
  );

  // Gancho opcional para teste local / debug
  window.__mesaDispararConfeteRecompensa = dispararEfeito;
})();


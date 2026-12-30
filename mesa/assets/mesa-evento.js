/* Mesa: Evento de lancamento (aberto pelo menu ... > Evento). Missoes e premios validados no servidor (resgatar-evento). */
(function () {
  var BASE = ((document.currentScript && document.currentScript.src) || '').replace(/assets\/mesa-evento\.js.*$/, '') || '/';
  var TX = {
    pt: { tit: 'Festa de Inauguração!', sub: 'Pra comemorar a inauguração do app, a Lumi preparou missões especiais! Complete e ganhe prêmios exclusivos.',
      ate: function (d) { return 'Até ' + d; }, fim: 'O evento terminou. Valeu por comemorar com a gente!', fechar: 'Fechar',
      coletar: 'Coletar', coletado: 'Coletado ✓', jogar: 'Jogar', entrar: 'Entre com sua conta Google para participar.',
      exclusivo: 'Presente exclusivo', limitado: 'LIMITADO', erro: 'Não deu certo agora. Tente de novo.', ok: 'Prêmio recebido! 🎉',
      m: { 'ev-jogar': 'Conclua 10 partidas', 'ev-vencer': 'Vença 5 partidas', 'ev-amigos': 'Jogue 3 partidas com amigos', 'ev-explorar': 'Jogue 5 jogos diferentes' } },
    es: { tit: '¡Fiesta de Inauguración!', sub: '¡Para celebrar la inauguración de la app, Lumi preparó misiones especiales! Complétalas y gana premios exclusivos.',
      ate: function (d) { return 'Hasta ' + d; }, fim: 'El evento terminó. ¡Gracias por celebrar con nosotros!', fechar: 'Cerrar',
      coletar: 'Reclamar', coletado: 'Reclamado ✓', jogar: 'Jugar', entrar: 'Entra con tu cuenta de Google para participar.',
      exclusivo: 'Regalo exclusivo', limitado: 'LIMITADO', erro: 'No funcionó ahora. Intenta de nuevo.', ok: '¡Premio recibido! 🎉',
      m: { 'ev-jogar': 'Completa 10 partidas', 'ev-vencer': 'Gana 5 partidas', 'ev-amigos': 'Juega 3 partidas con amigos', 'ev-explorar': 'Juega 5 juegos diferentes' } },
    en: { tit: 'Grand Opening Party!', sub: 'To celebrate the app’s grand opening, Lumi prepared special missions! Complete them and win exclusive prizes.',
      ate: function (d) { return 'Until ' + d; }, fim: 'The event is over. Thanks for celebrating with us!', fechar: 'Close',
      coletar: 'Claim', coletado: 'Claimed ✓', jogar: 'Play', entrar: 'Sign in with Google to join.',
      exclusivo: 'Exclusive gift', limitado: 'LIMITED', erro: 'That didn’t work. Try again.', ok: 'Prize received! 🎉',
      m: { 'ev-jogar': 'Finish 10 matches', 'ev-vencer': 'Win 5 matches', 'ev-amigos': 'Play 3 matches with friends', 'ev-explorar': 'Play 5 different games' } },
    ja: { tit: 'オープン記念パーティー！', sub: 'アプリのオープンを記念して、Lumiが特別ミッションを用意しました！達成して限定の賞品を手に入れよう。',
      ate: function (d) { return d.split('/').reverse().map(Number).join('/') + 'まで'; }, fim: 'イベントは終了しました。一緒にお祝いしてくれてありがとう！', fechar: '閉じる',
      coletar: '受け取る', coletado: '受取済み ✓', jogar: 'プレイ', entrar: '参加するにはGoogleアカウントでログインしてください。',
      exclusivo: '限定プレゼント', limitado: '限定', erro: 'うまくいきませんでした。もう一度お試しください。', ok: '賞品を受け取りました！🎉',
      m: { 'ev-jogar': '10回対局を終える', 'ev-vencer': '5回勝つ', 'ev-amigos': 'フレンドと3回対局する', 'ev-explorar': '5種類のゲームで遊ぶ' } }
  };
  function tx() { var l = (document.documentElement.lang || 'pt').slice(0, 2); return TX[l] || TX.pt; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function conta() { return window.__mesaConta || null; }
  function evento() { var c = conta(); try { var e = c && c.estado && c.estado(); return e && e.beneficios && e.beneficios.evento || null; } catch (x) { return null; } }
  function logado() { var c = conta(); try { return !!(c && c.logado && c.logado()); } catch (x) { return false; } }
  function dataFim(ms) { var d = new Date(ms); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }
  var dlg = null, lista = null, status = null, ultimo = '', timer = 0, pend = {};

  function confete(palco) {
    var cores = ['#ffd34d', '#ff6fa5', '#7ad8ff', '#a98bff', '#5fe3a1', '#ffffff'];
    for (var i = 0; i < 26; i++) {
      var c = el('i', 'mev-confete');
      c.style.left = (Math.random() * 100) + '%';
      c.style.background = cores[i % cores.length];
      c.style.animationDelay = (-Math.random() * 6) + 's';
      c.style.animationDuration = (4 + Math.random() * 4) + 's';
      c.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)';
      palco.appendChild(c);
    }
  }
  function premio(m) {
    var T = tx(), c = conta(), box = el('div', 'mev-premio');
    if (m.item && !m.temItem) {
      var ic = el('img', 'mev-presente'); ic.src = BASE + 'arte/evento/presente-evento.webp'; ic.alt = ''; box.appendChild(ic);
      var t = el('span', 'mev-premio-txt'); t.appendChild(el('b', 'mev-limitado', T.limitado));
      t.appendChild(el('span', '', T.exclusivo)); box.appendChild(t);
    } else box.appendChild(el('span', 'mev-diam', '💎 ' + m.diamantes));
    return box;
  }
  function render() {
    if (!dlg) return;
    var T = tx(), ev = evento(), chave = JSON.stringify(ev) + logado();
    if (chave === ultimo) return; ultimo = chave;
    lista.replaceChildren();
    if (!logado()) { status.textContent = T.entrar; }
    if (ev && !ev.ativo) { status.textContent = T.fim; }
    var missoes = ev ? ev.missoes : ['ev-jogar', 'ev-vencer', 'ev-amigos', 'ev-explorar'].map(function (id, i) {
      return { id: id, meta: [10, 5, 3, 5][i], progresso: 0, diamantes: [20, 30, 30, 50][i], item: id === 'ev-explorar' ? 'avatar:nubopresente' : null };
    });
    missoes.forEach(function (m) {
      var card = el('article', 'mev-missao' + (m.coletada ? ' feita' : '')), pronto = m.progresso >= m.meta;
      var dados = el('div', 'mev-dados'); dados.appendChild(el('h3', '', T.m[m.id] || m.id));
      var barra = el('div', 'mev-barra'), enc = el('i'); enc.style.width = Math.round(100 * Math.min(1, m.progresso / m.meta)) + '%'; barra.appendChild(enc);
      var prog = el('div', 'mev-prog'); prog.appendChild(barra); prog.appendChild(el('span', '', m.progresso + '/' + m.meta));
      dados.appendChild(prog); dados.appendChild(premio(m));
      var b = el('button', 'mev-botao' + (pronto && !m.coletada ? ' pronto' : ''), m.coletada ? T.coletado : pronto ? T.coletar : T.jogar);
      b.type = 'button'; b.disabled = !!m.coletada || !logado() || (ev && !ev.ativo) || !!pend[m.id];
      b.onclick = function () {
        if (pronto) { var c = conta(); if (c && c.resgatarEvento && c.resgatarEvento(m.id) !== false) { pend[m.id] = 1; b.disabled = true; } else status.textContent = T.erro; }
        else dlg.close();
      };
      card.appendChild(dados); card.appendChild(b); lista.appendChild(card);
    });
  }
  function abrir() {
    if (dlg) return;
    var T = tx(), ev = evento();
    dlg = el('dialog', 'mevento');
    var x = el('button', 'mev-fechar', '×'); x.type = 'button'; x.setAttribute('aria-label', T.fechar); x.onclick = function () { dlg.close(); };
    var topo = el('div', 'mev-topo'); confete(topo);
    var arte = el('img', 'mev-arte'); arte.src = BASE + 'arte/evento/lumi-lancamento.webp'; arte.alt = ''; arte.decoding = 'async';
    topo.appendChild(el('div', 'mev-raios')); topo.appendChild(arte);
    var corpo = el('div', 'mev-corpo');
    corpo.appendChild(el('h2', '', T.tit));
    corpo.appendChild(el('div', 'mev-data', '⏳ ' + T.ate(dataFim(ev ? ev.fim : 1798772399000))));
    corpo.appendChild(el('p', 'mev-sub', T.sub));
    lista = el('div', 'mev-lista'); status = el('p', 'mev-status'); status.setAttribute('role', 'status');
    corpo.appendChild(lista); corpo.appendChild(status);
    dlg.appendChild(topo); dlg.appendChild(x); dlg.appendChild(corpo);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { clearInterval(timer); dlg.remove(); dlg = null; ultimo = ''; pend = {}; });
    document.body.appendChild(dlg); dlg.showModal(); try { x.blur(); } catch (e) {}
    render(); timer = setInterval(render, 800);
  }
  window.__mesaEvento = {
    abrir: abrir,
    ok: function (r) { if (!r) return; delete pend[r.id]; if (status) status.textContent = r.ok ? tx().ok : tx().erro; ultimo = ''; render(); }
  };
})();

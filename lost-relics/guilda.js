/* Guilda: a aba das espadas. Abre dentro da Home, entre o HUD e a barra de baixo, que continuam os do jogo.
   Este arquivo só desenha e navega. Ele não guarda guilda nenhuma: tudo vem da CAMADA DE DADOS logo abaixo. */
(function (root) {
  'use strict';

  // ---------- chave da conversa ----------
  // false = estreia sem conversa entre jogadores: a aba vira "Vidas", e Pedir vidas e Ajudar continuam iguais.
  let conversa = true;
  // Na estreia ninguém digita: a conversa usa frases prontas e figuras, que cada um lê na própria língua.
  // true = mostra também o campo de texto livre (já pronto, com 160 letras). O servidor também liga, com chatMode: 'free' em /guild/me.
  let textoLivre = false;
  // a lista é só de ids: o texto de cada um está no i18n.js em gl.f.<id>. Para trocar, tirar ou somar uma frase, mude aqui e lá.
  const FRASES = ['p_ola', 'p_bemvindo', 'p_bomjogo', 'p_obrigado', 'p_enviei', 'p_preciso', 'p_vamos', 'p_quase', 'p_boa', 'p_parabens', 'p_forca', 'p_dificil', 'p_consegui', 'p_volto', 'p_ate'];
  const FIGURAS = { s_balam: 'avatar_balam', s_ek: 'avatar_ek', s_ixa: 'avatar_ixa', s_kinich: 'avatar_kinich', s_yaxun: 'avatar_yaxun', s_jaguar: 'brasao_7_jaguar', s_sol: 'brasao_5_calendario', s_bau: 'bau_guilda_aberto' };

  // ---------- CAMADA DE DADOS (único lugar que fala com o servidor) ----------
  // LRGuilda.ligar((metodo, rota, corpo) => Promise com o JSON). Em erro, a Promise rejeita com { error, retryMs }.
  // Sem fonte ligada a aba fica como era: "Em breve".
  let fonte = null;
  const ROTAS = {
    eu: () => ['GET', '/guild/me'],
    lista: (q) => ['GET', '/guild/list?q=' + encodeURIComponent(q || '') + '&limit=20'],
    criar: (g) => ['POST', '/guild/create', g],
    entrar: (guildId) => ['POST', '/guild/join', { guildId }],
    sair: () => ['POST', '/guild/leave', {}],
    membros: () => ['GET', '/guild/members'],
    membro: (targetPlayerId, action) => ['POST', '/guild/member/action', { targetPlayerId, action }],
    conversa: (sinceId, until) => ['GET', '/guild/chat?sinceId=' + encodeURIComponent(sinceId || 0) + '&limit=40&page=1&until=' + (until || 0)],
    escrever: (m) => ['POST', '/guild/chat/send', m], // { presetId }, { stickerId } ou { text }
    aceitar: () => ['POST', '/guild/terms/accept', {}],
    denunciar: (targetType, targetId, reason) => ['POST', '/guild/report', { targetType, targetId, reason }], // targetType: guild, player ou message
    bloquear: (targetPlayerId, blocked) => ['POST', '/guild/block', { targetPlayerId, blocked }],
    vidas: () => ['GET', '/guild/lives'], // só os pedidos: usada quando a conversa está desligada
    pedirVidas: () => ['POST', '/guild/lives/request', {}],
    ajudar: (requestId) => ['POST', '/guild/lives/help', { requestId }],
    pegarVidas: (requestId, claimId) => ['POST', '/guild/lives/claim', { requestId, claimId }],
    bau: () => ['GET', '/guild/chest'],
    pegarBau: (week, tier, claimId) => ['POST', '/guild/chest/claim', { week, tier, claimId }], // mesmo claimId = mesma resposta, sem creditar de novo
  };
  const dados = (nome, ...a) => new Promise((ok) => ok(fonte(...ROTAS[nome](...a)))).then((r) => r || {});

  // ---------- apoio ----------
  const ARTE = 'assets/guilda/';
  const BRASOES = ['1_mascara_jade', '3_cacau', '4_pena_quetzal', '5_calendario', '6_ceramica', '7_jaguar', '8_concha', '9_milho'].map((b) => 'brasao_' + b); // o servidor guarda o id inteiro
  const GENTE = ['balam', 'ek', 'ixa', 'kinich', 'yaxun'];
  const VIDAS = 5, TEXTO_MAX = 160, NOME_MAX = 20, NOME_MIN = 2, LETRA_MIN = 11, ABRE = 21;
  const $ = (id) => document.getElementById(id);
  let relogioBau = 0, api = null, raiz = null, corpo = null, fundo = null, S = null, vez = 0, relogio = 0, dlg = null, ocupado = false, foco = null;
  const T = (k, v) => api.T(k, v);
  const num = (n) => (root.I18N && root.I18N.num ? root.I18N.num(n) : String(n));
  // textos entram sempre como texto puro: nome e mensagem de jogador nunca viram HTML
  function el(tag, cls, ...filhos) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    for (const f of filhos.flat()) if (f != null && f !== false) e.append(f);
    return e;
  }
  const img = (src, cls) => { const i = el('img', cls); i.alt = ''; i.draggable = false; i.src = src; return i; };
  function botao(texto, cls, fn, rotulo) {
    const b = el('button', cls, texto && el('span', '', texto));
    b.type = 'button';
    if (rotulo) b.setAttribute('aria-label', rotulo);
    b.onclick = (e) => { if (b.getAttribute('aria-disabled') === 'true' && !b.dataset.diz) return; api.sound.play('click'); fn(e, b); };
    return b;
  }
  const verde = (t, fn, cls) => botao(t, 'gl-bt ' + (cls || ''), fn);
  const pedra = (t, fn, cls) => botao(t, 'gl-bt pedra ' + (cls || ''), fn);
  const CORACAO = '<svg viewBox="0 0 32 29" aria-hidden="true"><path d="M16 27.5C6 20.600 2 15.500 2 9.700 2 5.200 5.300 2 9.300 2c2.700 0 5.200 1.400 6.700 3.800C17.500 3.400 20 2 22.700 2 26.700 2 30 5.200 30 9.700c0 5.800-4 10.900-14 17.800z"/></svg>';
  const coracao = (cls) => { const s = el('i', 'gl-cor ' + (cls || '')); s.innerHTML = CORACAO; return s; };
  const brasao = (id) => el('span', 'gl-brasao', img(ARTE + 'brasao_moldura.webp'), BRASOES.includes(id) && img(ARTE + id + '.webp', 'gl-med'));
  // carregando: a moldura gira em volta do jaguar parado
  const roda = () => { const b = brasao('brasao_7_jaguar'); b.firstChild.className = 'gl-gira'; return b; };
  const rosto = (a) => el('span', 'gl-rosto', img(GENTE.includes(a) ? ARTE + 'avatar_' + a + '.webp' : api.avatarSrc(+a || 1)));
  // personagem vai na moldura redonda (a arte dele é cortada reta embaixo); brasão e baú vão soltos
  const figura = (id, cls) => (/^avatar_/.test(FIGURAS[id]) ? rosto(FIGURAS[id].slice(7)) : img(ARTE + FIGURAS[id] + '.webp', cls));
  const calmo = () => root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // encolhe só o texto que não cabe na própria caixa
  // scrollWidth arredonda: sobra de meio pixel já corta o texto com "...", por isso mede também a largura real
  let regua = null;
  function passa(e) {
    if (e.scrollWidth > e.clientWidth) return true;
    (regua = regua || document.createRange()).selectNodeContents(e);
    return regua.getBoundingClientRect().width > e.getBoundingClientRect().width + .05;
  }
  function ajusta(base) {
    // botões primeiro: o que alarga tira espaço do nome ao lado
    const nos = [...(base || raiz).querySelectorAll('.gl-bt > span, .gl-aba > span')].concat([...(base || raiz).querySelectorAll('.gl-1l, .gl-placa')]);
    for (const e of nos) { e.style.fontSize = ''; e.classList.remove('quebra'); e.parentElement.classList.remove('justo', 'duas-linhas'); }
    for (const e of nos) {
      if (e.dataset.cheio) e.textContent = e.dataset.cheio;
      if (!e.clientWidth || !passa(e)) continue;
      if (e.dataset.curto) { e.textContent = e.dataset.curto; if (!passa(e)) continue; }
      const cheio = parseFloat(getComputedStyle(e).fontSize);
      const b = e.parentElement, bt = b.matches('.gl-bt, .gl-aba');
      const encolhe = () => {
        let s = Math.max(LETRA_MIN, Math.floor(cheio * e.clientWidth / e.scrollWidth * 2) / 2);
        e.style.fontSize = s + 'px';
        while (s > LETRA_MIN && passa(e)) e.style.fontSize = (s = Math.max(LETRA_MIN, s - .5)) + 'px';
        return !passa(e);
      };
      // nunca abaixo de 11 px: antes disso o botão perde folga nos lados e, por fim, o texto quebra em duas linhas
      if (encolhe()) continue;
      if (!bt) e.classList.add('quebra');
      else { e.style.fontSize = ''; b.classList.add('justo'); if (passa(e) && !encolhe()) b.classList.add('duas-linhas'); }
    }
  }
  function tempo(ms) {
    const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60);
    return h ? h + 'h' + String(m % 60).padStart(2, '0') : m + ' min';
  }

  // ---------- erros ----------
  const codigo = (e) => (e && e.error) || (root.navigator && navigator.onLine === false || e instanceof TypeError ? 'offline' : 'unknown');
  const AVISO = { offline: 'offlineSub', guild_full: 'e.full', already_in_guild: 'e.already', already_helped: 'e.helped', already_claimed: 'e.claimed',
    not_eligible: 'e.elig', invalid_name: 'e.name', profanity_blocked: 'e.words', content_blocked: 'e.words', donor_not_eligible: 'e.donor', self_help_forbidden: 'e.elig', too_many_requests: 'e.rate', name_taken: 'e.taken', removed_recently: 'e.removed', join_refused: 'e.refused', rate_limited: 'e.rate',
    claim_expired: 'e.late', request_closed: 'e.gone', request_not_found: 'e.gone', not_in_guild: 'e.out' };
  // ação que falhou: aviso curto, e a tela continua onde estava
  function avisa(e, extra) {
    const c = codigo(e);
    if (c === 'unauthorized') return deNovo();
    if (c === 'removed_recently' && e.retryMs) return api.notify(T('gl.e.removed') + ' (' + (e.retryMs > 864e5 ? T('v3.col.daysLeft', { n: Math.ceil(e.retryMs / 864e5) }) : tempo(e.retryMs)) + ')');
    if (c === 'locked_level') return api.notify(T('gl.lock', { n: ABRE }));
    if (c === 'min_level_not_met') return api.notify(T('gl.e.min', { n: (extra && extra.minLevel) || ABRE }));
    if (c === 'cooldown') return api.notify(T('gl.e.wait', { t: tempo(e.retryMs || 0) }));
    api.notify(T('gl.' + (AVISO[c] || 'e.gen')));
    if (c === 'not_in_guild' && S.eu && S.eu.guild) inicio(); // saiu ou foi removido por outro aparelho: a tela se acerta
  }
  // 401 no meio do uso: janela por cima, e a tela (texto digitado, conversa, aba) fica como estava
  function deNovo(depois) {
    S.semConta = true; para();
    abre(T('gl.again'), el('p', '', T('gl.againSub')), el('div', 'gl-duas', pedra(T('gl.cancel'), fecha), verde(T('gl.contaBtn'), () => api.account(async () => {
      if (!raiz) return;
      fecha();
      const v = vez, antes = S.eu; let eu;
      try { eu = await dados('eu'); } catch (e) { if (v === vez && raiz) avisa(e); return; }
      if (v !== vez || !raiz) return;
      S.semConta = false;
      // outra conta, ou a guilda mudou: aí sim recomeça
      if (eu.playerId !== antes.playerId || (eu.guild && eu.guild.id) !== (antes.guild && antes.guild.id)) return inicio();
      S.eu = eu; if (depois) depois(); else atualiza();
    }))));
  }
  // uma ação por vez; o botão fica travado até a resposta
  async function acao(b, faz, extra) {
    if (ocupado) return null;
    ocupado = true; if (b) b.classList.add('espera');
    const v = vez;
    try { const r = await faz(); return v === vez && raiz ? r : null; }
    catch (e) { if (v === vez && raiz) avisa(e, extra); return null; }
    finally { ocupado = false; if (b) b.classList.remove('espera'); }
  }

  // ---------- estados de tela cheia: carregando, sem internet, erro, conta ----------
  function estado(tipo) {
    para(); fecha();
    S.tela = tipo;
    placa(T('gl.title'));
    const bloco = el('div', 'gl-estado ' + tipo);
    bloco.setAttribute('role', 'status');
    if (tipo === 'carregando') bloco.append(roda(), el('b', '', T('gl.loading')));
    else if (tipo === 'breve') {
      bloco.append(img(ARTE + 'brasao_1_mascara_jade.webp'), el('b', '', T('map.cc.soon')));
    }
    else {
      bloco.append(img(ARTE + (tipo === 'conta' ? 'brasao_1_mascara_jade' : tipo === 'offline' ? 'brasao_8_concha' : 'brasao_6_ceramica') + '.webp'),
        el('b', '', T(tipo === 'conta' && S.eu ? 'gl.again' : 'gl.' + tipo)), el('p', '', T(tipo === 'conta' && S.eu ? 'gl.againSub' : 'gl.' + tipo + 'Sub')),
        tipo === 'conta' ? verde(T('gl.contaBtn'), () => api.account(inicio), 'grande') : verde(T('gl.retry'), inicio, 'grande'));
    }
    corpo.replaceChildren(bloco);
    ajusta();
  }
  const falhou = (e, depois) => { const c = codigo(e); if (c === 'not_found') return estado('breve'); if (c === 'unauthorized' && S.eu && !corpo.querySelector('.gl-gira')) return deNovo(depois); estado(c === 'unauthorized' ? 'conta' : c === 'offline' ? 'offline' : 'erro'); };
  // carrega uma tela: resposta atrasada de uma tela já trocada é descartada
  async function carrega(busca, desenha) {
    const v = ++vez;
    try { const r = await busca(); if (v === vez && raiz) desenha(r); }
    catch (e) { if (v === vez && raiz) falhou(e); }
  }
  function placa(t) { const p = raiz.querySelector('.gl-placa'); p.textContent = t; p.classList.toggle('longa', t.length > 9); raiz.setAttribute('aria-label', t); }

  function inicio() {
    estado('carregando'); S.semConta = false;
    carrega(() => dados('eu').then(async (eu) => ({ eu, lista: eu.guild ? null : await dados('lista', '') })), ({ eu, lista }) => {
      S.eu = eu; S.conv = null; S.gente = null; S.bau = null;
      if (eu.chest) { recebeBau(eu.chest); creditaVindos(); }
      buscaPerdidos();
      if (eu.guild) return dentro(S.aba || 'conversa');
      S.q = ''; S.lista = lista.guilds || [];
      telaLista();
    });
  }

  // ---------- sem guilda: busca e lista ----------
  function telaLista() {
    S.tela = 'lista'; placa(T('gl.title'));
    const campo = el('input', ''); campo.type = 'search'; campo.maxLength = NOME_MAX; campo.placeholder = T('gl.search'); campo.value = S.q;
    campo.setAttribute('aria-label', T('gl.search')); campo.enterKeyHint = 'search'; campo.autocomplete = 'off';
    let espera = 0;
    const buscar = () => {
      clearTimeout(espera);
      const q = campo.value.trim();
      if (q === S.q) return;
      const era = S.q; S.q = q;
      const v = ++vez; rola.classList.add('espera');
      dados('lista', q).then((r) => { if (v === vez && raiz) { S.lista = r.guilds || []; linhas(); } }, (e) => { if (v !== vez || !raiz) return; rola.classList.remove('espera'); S.q = era; falhou(e, buscar); });
    };
    campo.oninput = () => { clearTimeout(espera); espera = setTimeout(buscar, 350); };
    campo.onkeydown = (e) => { if (e.key === 'Enter') { buscar(); campo.blur(); } };
    const rola = el('div', 'gl-rola gl-lista');
    const titulo = el('h3', '');
    function linhas() {
      rola.classList.remove('espera');
      titulo.textContent = T(S.q ? 'gl.results' : 'gl.rec');
      titulo.hidden = !S.lista.length;
      rola.replaceChildren(...(S.lista.length ? S.lista.map(linhaGuilda) : [el('div', 'gl-vazio', trio(), el('b', '', T('gl.none')), el('p', '', T('gl.noneSub')))]),
        el('div', 'gl-dica gl-caixa', T(conversa ? 'gl.tip' : 'gl.tipNoChat')));
      const antes = !S.q && cartaoAntes(); if (antes) rola.prepend(antes); // saiu da guilda, mas o baú da semana passada ainda é dele
      rola.scrollTop = 0;
      ajusta();
    }
    corpo.replaceChildren(el('div', 'gl-busca', el('label', 'gl-caixa gl-campo', campo), verde(T('gl.create'), telaCriar)), titulo, rola);
    linhas();
  }
  // três brasões do jogo no lugar da moldura vazia, que parecia imagem que não carregou
  const trio = () => el('div', 'gl-trio', brasao('brasao_4_pena_quetzal'), brasao('brasao_8_concha'), brasao('brasao_7_jaguar'));
  function linhaGuilda(g) {
    const cheia = g.membersCount >= g.maxMembers, falta = (g.minLevel || 0) > api.level();
    const sub = g.open ? T('gl.members', { a: g.membersCount, b: g.maxMembers }) + ' · ' + (g.minLevel > ABRE ? T('gl.level', { n: g.minLevel }) + '+' : T('gl.isOpen')) : g.membersCount + '/' + g.maxMembers + ' · ' + T('gl.invite');
    let b;
    if (g.pending) { b = pedra(T('gl.sent'), () => {}); b.setAttribute('aria-disabled', 'true'); }
    else if (g.open && cheia) { b = pedra(T('gl.full'), () => {}); b.setAttribute('aria-disabled', 'true'); }
    else if (falta) { b = pedra(T(g.open ? 'gl.join' : 'gl.ask'), () => api.notify(T('gl.e.min', { n: g.minLevel }))); b.dataset.diz = 1; b.setAttribute('aria-disabled', 'true'); }
    else b = verde(T(g.open ? 'gl.join' : 'gl.ask'), (e, bt) => entrar(g, bt));
    b.setAttribute('aria-label', b.textContent + ': ' + g.name);
    const info = botao('', 'gl-ver', () => menuGuilda(g), T('gl.reportGuild') + ': ' + g.name); info.append(brasao(g.crest));
    // tela estreita ou língua comprida: sai a palavra "membros" antes de a letra encolher
    const sm = el('small', 'gl-1l', sub);
    if (g.open) { sm.dataset.cheio = sub; sm.dataset.curto = g.membersCount + '/' + g.maxMembers + sub.slice(sub.indexOf(' · ')); }
    return el('div', 'gl-linha', info, el('div', 'gl-txt', el('b', 'gl-1l', g.name), sm), b);
  }
  // aceite das regras: antes de criar, de entrar e de escrever. Se o servidor ainda pedir, abre de novo e repete a ação
  async function comRegras(b, faz, extra) {
    if (S.eu.termsAccepted === false) return regras(() => comRegras(b, faz, extra));
    let pede = false;
    const r = await acao(b, async () => { try { return await faz(); } catch (e) { if (codigo(e) === 'terms_required') { pede = true; return null; } throw e; } }, extra);
    if (pede && raiz) { S.eu.termsAccepted = false; comRegras(b, faz, extra); return null; }
    return r;
  }
  async function entrar(g, b) {
    let r = null;
    await new Promise((ok) => { comRegras(b, () => dados('entrar', g.id).then((x) => { r = x; ok(); return x; }, (e) => { if (codigo(e) !== 'terms_required') ok(); throw e; }), g); });
    if (!r || !raiz) return;
    if (r.pending || r.status === 'pending' || (!g.open && r.status !== 'joined')) { g.pending = true; const l = b.closest('.gl-linha'); if (l) l.replaceWith(linhaGuilda(g)); ajusta(); return api.notify(T('gl.sentMsg')); }
    S.aba = 'conversa'; inicio();
  }

  // ---------- criar ----------
  function telaCriar() {
    S.tela = 'criar'; placa(T('gl.newTitle')); vez++;
    const g = S.nova = S.nova || { name: '', crest: BRASOES[0], open: true, minLevel: ABRE };
    const campo = el('input', ''); campo.type = 'text'; campo.maxLength = NOME_MAX; campo.placeholder = T('gl.name'); campo.value = g.name; campo.autocomplete = 'off';
    campo.setAttribute('aria-label', T('gl.name'));
    const pronto = () => fim.setAttribute('aria-disabled', String(g.name.trim().length < NOME_MIN));
    campo.oninput = () => { g.name = campo.value; pronto(); };
    campo.onkeydown = (e) => { if (e.key === 'Enter') campo.blur(); };
    const grade = el('div', 'gl-brasoes'); grade.setAttribute('role', 'radiogroup'); grade.setAttribute('aria-label', T('gl.crest'));
    BRASOES.forEach((id, i) => {
      const b = botao('', 'gl-esc', () => { g.crest = id; [...grade.children].forEach((c) => c.setAttribute('aria-checked', String(c === b))); }, T('gl.crest') + ' ' + (i + 1));
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === g.crest)); b.append(img(ARTE + id + '.webp')); grade.append(b);
    });
    const dica = el('p', 'gl-nota');
    const portas = el('div', 'gl-duas');
    const porta = () => { [...portas.children].forEach((b, i) => { b.classList.toggle('pedra', g.open !== !i); b.setAttribute('aria-pressed', String(g.open === !i)); }); dica.textContent = T(g.open ? 'gl.openHint' : 'gl.closedHint'); };
    portas.append(verde(T('gl.open'), () => { g.open = true; porta(); }), verde(T('gl.closed'), () => { g.open = false; porta(); }));
    // vai só até a fase do próprio jogador: não revela quantas fases existem
    const passos = [ABRE]; for (let n = 30; n <= api.level(); n += 10) passos.push(n);
    const valor = el('b', '', T('gl.level', { n: g.minLevel }));
    const muda = (d) => { const i = passos.indexOf(g.minLevel) + d; if (i < 0 || i >= passos.length) return; g.minLevel = passos[i]; valor.textContent = T('gl.level', { n: g.minLevel }); setas(); };
    const menos = pedra('−', () => muda(-1), 'quad'), mais = pedra('+', () => muda(1), 'quad');
    menos.setAttribute('aria-label', T('gl.minLevel') + ' −'); mais.setAttribute('aria-label', T('gl.minLevel') + ' +');
    const setas = () => { const i = passos.indexOf(g.minLevel); menos.setAttribute('aria-disabled', String(i <= 0)); mais.setAttribute('aria-disabled', String(i >= passos.length - 1)); };
    const fim = verde(T('gl.create'), (e, b) => comRegras(b, () => dados('criar', { name: g.name.trim(), crest: g.crest, open: g.open, minLevel: g.minLevel }).then((r) => {
      setTimeout(() => { if (raiz && S.tela === 'criar') { S.nova = null; S.aba = 'membros'; inicio(); } }); return r;
    })), 'grande');
    corpo.replaceChildren(el('div', 'gl-rola gl-form',
      el('label', 'gl-caixa gl-campo', campo),
      el('h3', '', T('gl.crest')), grade,
      el('h3', '', T('gl.access')), portas, dica,
      el('div', 'gl-passo', el('h3', '', T('gl.minLevel')), menos, valor, mais)),
      el('div', 'gl-pe', pedra(T('guide.back'), telaLista, 'volta'), fim));
    porta(); setas(); pronto(); ajusta();
  }

  // ---------- dentro da guilda ----------
  const livre = () => textoLivre || S.eu.chatMode === 'free';
  const chefia = () => S.eu.role === 'leader' || S.eu.role === 'vice';
  const souEu = (id) => id != null && id === S.eu.playerId;
  function dentro(aba) {
    S.tela = 'dentro'; S.aba = aba; S.semConta = false; para(); vez++; fecha();
    placa(T('home.guild'));
    const g = S.eu.guild;
    const abas = el('div', 'gl-abas'); abas.setAttribute('role', 'tablist');
    for (const [k, t] of [['conversa', conversa ? 'gl.tabChat' : 'gl.tabLives'], ['membros', 'gl.tabMembers'], ['bau', 'gl.tabChest']]) {
      const b = botao(T(t), 'gl-aba', () => { if (S.aba !== k) dentro(k); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === aba));
      if (k === 'membros' && chefia() && S.eu.pendingRequestsCount > 0) b.append(el('i', 'gl-conta', String(S.eu.pendingRequestsCount)));
      abas.append(b);
    }
    for (const n of [1, 2, 3]) img(ARTE + 'bau_guilda_' + n + '.webp'); img(ARTE + 'barra_bau_guilda.webp'); // a aba Baú já abre com a arte pronta
    if (S.bau && S.bau.myWinsWeek > 0) (S.bau.goals || []).forEach((m, i) => { if (S.bau.progress >= m && !pegosDe(S.bau).includes(i + 1)) folha(i + 1); });
    const area = el('div', 'gl-area gl-' + aba); area.setAttribute('role', 'tabpanel');
    corpo.replaceChildren(el('header', 'gl-cab', brasao(g.crest), el('div', '', el('b', 'gl-1l', g.name),
      el('small', 'gl-1l', T('gl.members', { a: S.eu.membersCount, b: g.maxMembers }) + ' · ' + T('gl.points', { n: num(S.eu.points) }))), botao('', 'gl-mais', () => menuGuilda(g), T('gl.reportGuild'))), abas, area);
    ({ conversa: abaConversa, membros: abaMembros, bau: abaBau })[aba](area);
    ajusta();
  }
  const girando = () => el('div', 'gl-mini', roda());
  const encheu = (n, max) => Math.max(0, Math.min(100, 100 * n / max));
  // as metas mudam com o tamanho da guilda: vêm sempre do servidor
  function barraBau(d) {
    const n = (d && d.progress) || 0, metas = (d && d.goals) || [], max = metas[metas.length - 1] || 0;
    const i = el('i', ''); i.style.width = (max ? encheu(n, max) : 0) + '%'; if (!n) i.hidden = true;
    const b = el('div', 'gl-barra', el('div', 'gl-trilho', i, ...metas.slice(0, -1).map((m) => { const r = el('u', n >= m ? 'foi' : ''); r.style.left = encheu(m, max) + '%'; return r; })), el('span', 'gl-sol'), el('b', '', max ? num(n) + '/' + num(max) : ''));
    b.setAttribute('role', 'img'); b.setAttribute('aria-label', T('gl.goal') + ': ' + num(n) + '/' + num(max));
    return b;
  }

  // ---------- aba Conversa (ou Vidas, com a chave desligada) ----------
  const para = () => { clearTimeout(relogio); relogio = 0; };
  const naConversa = () => !!raiz && S.tela === 'dentro' && S.aba === 'conversa' && !document.hidden;
  let fila = null, papo = null, busca = false;
  function abaConversa(area) {
    fila = el('div', 'gl-fila'); papo = el('div', 'gl-rola gl-papo'); papo.setAttribute('role', 'log');
    papo.onscroll = () => { noFinal = papo.scrollHeight - papo.scrollTop - papo.clientHeight < 60; };
    if (olho) olho.disconnect();
    if (root.ResizeObserver && conversa) { olho = new ResizeObserver(() => { if (papo && noFinal) fim(); }); olho.observe(papo); }
    const bar = barraBau(S.bau); bar.classList.add('some');
    const pedir = botao('', 'gl-bt gl-pedir', async (e, b) => {
      const r = await acao(b, async () => { try { return await dados('pedirVidas'); } catch (er) { if (codigo(er) === 'cooldown') S.pedirEm = Date.now() + (er.retryMs || 0); throw er; } });
      pintaPedir();
      if (!r) return;
      if (r.retryMs) S.pedirEm = Date.now() + r.retryMs;
      pintaPedir(); atualiza(true);
    });
    pedir.append(el('span', '', coracao(), el('em', '')));
    // no site a energia é infinita: não há o que pedir, mas dá para ajudar quem joga no celular
    const pe = el('div', 'gl-pe', !api.infinite() && pedir);
    const figs = livre() && botao('', 'gl-bt pedra quad gl-abrefig', escolher, T('gl.phrases'));
    if (figs) figs.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 4.500v2h10v-2zm0 4v2h7v-2z"/></svg>';
    if (conversa) pe.append(figs || botao(T('gl.phrases'), 'gl-bt ' + (api.infinite() ? '' : 'pedra '), escolher));
    pe.hidden = !pe.children.length;
    if (conversa && livre()) {
      const campo = el('input', ''); campo.type = 'text'; campo.maxLength = TEXTO_MAX; campo.placeholder = T('gl.write'); campo.value = S.rascunho || '';
      campo.setAttribute('aria-label', T('gl.write')); campo.enterKeyHint = 'send'; campo.autocomplete = 'off';
      const env = botao('', 'gl-env', () => envia(campo, env), T('gl.send'));
      env.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.500 21.500 12 3 3.500l2.600 7L14 12l-8.400 1.500z"/></svg>';
      env.onpointerdown = (e) => e.preventDefault(); // não derruba o teclado antes do toque valer
      env.hidden = !campo.value.trim();
      campo.oninput = () => { S.rascunho = campo.value; env.hidden = !campo.value.trim(); };
      campo.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); envia(campo, env); } };
      campo.onfocus = () => {
        if (matchMedia('(pointer: coarse)').matches) { raiz.classList.add('escreve'); layout(); fim(); }
      };
      campo.onblur = () => { raiz && raiz.classList.remove('escreve'); layout(); };
      pe.append(el('label', 'gl-caixa gl-campo', campo, env));
    }
    if (!conversa) area.classList.add('sem-papo');
    area.append(bar, fila, papo, pe);
    pintaPedir();
    if (S.conv) { pintaPedidos(); pintaPapo(true); } else papo.append(girando());
    atualiza();
  }
  // no fim da conversa, a primeira mensagem à vista começa inteira: a sobra vira respiro entre os balões
  function alinha() {
    papo.style.rowGap = papo.style.paddingBottom = '';
    for (const x of papo.querySelectorAll('[style*=margin]')) x.style.marginTop = '';
    const m = [...papo.querySelectorAll('.gl-msg')], cs = getComputedStyle(papo), g = parseFloat(cs.rowGap) || 0, pb = parseFloat(cs.paddingBottom), H = papo.clientHeight - parseFloat(cs.paddingTop) - pb;
    if (!m.length || papo.scrollHeight <= papo.clientHeight + 1) return;
    let n = 0, soma = 0;
    for (let i = m.length - 1; i >= 0; i--) { const h = m[i].getBoundingClientRect().height; if (soma + h + g * n > H) break; soma += h; n++; }
    if (!n) return;
    const sobra = H - soma - g * (n - 1), novo = n > 1 ? Math.min(g * 2.2, g + sobra / (n - 1)) : g;
    if (n < m.length) m[m.length - n].style.marginTop = Math.max(0, parseFloat(cs.paddingTop) - novo + 1) + 'px'; // nem a borda da mensagem anterior aparece
    papo.style.rowGap = novo + 'px'; papo.style.paddingBottom = pb + sobra - (novo - g) * (n - 1) + 'px';
  }
  let noFinal = true, olho = null;
  const fim = () => { if (papo) { noFinal = true; alinha(); papo.scrollTop = papo.scrollHeight; } };
  function pintaPedir() {
    const b = raiz && raiz.querySelector('.gl-pedir'); if (!b) return;
    const falta = (S.pedirEm || 0) - Date.now(), t = b.querySelector('em');
    t.textContent = falta > 0 ? tempo(falta) : T('gl.askLives');
    b.classList.toggle('pedra', falta > 0); b.setAttribute('aria-disabled', String(falta > 0));
    b.setAttribute('aria-label', falta > 0 ? T('gl.e.wait', { t: tempo(falta) }) : T('gl.askLives'));
    ajusta(b.parentElement);
  }
  // só com a aba aberta e o app na frente; ao sair, para. Quem marca o ritmo é o servidor (nextPollMs):
  // trocar de aba ou voltar ao app só busca na hora se esse prazo já passou
  async function paginas(cursor, ativa) {
    const msgs = new Map();
    let r, until = 0;
    for (let i = 0; i < 3 && ativa(); i++) {
      r = await dados('conversa', cursor, until);
      until = until || r.until;
      for (const m of r.messages || []) if (m.id > (+cursor || 0)) msgs.set(m.id, m);
      const next = msgs.size && Math.max(...msgs.keys());
      if (!r.more || !until || next <= (+cursor || 0) || next >= until) break;
      cursor = next;
    }
    return Object.assign({}, r, {messages: [...msgs.values()]});
  }
  async function atualiza(ja) {
    para();
    if (!naConversa() || busca || S.semConta) return;
    const falta = ja === true || !S.conv ? 0 : (S.buscaEm || 0) - Date.now();
    if (falta > 0) { relogio = setTimeout(atualiza, falta); return; }
    busca = true;
    const v = vez, C = S.conv; let espera = 13000;
    try {
      const r = await (conversa ? paginas(C ? C.ultimo : 0, () => v === vez && naConversa()) : dados('vidas'));
      if (v !== vez || !raiz) return;
      espera = Math.max(2000, r.nextPollMs || 13000);
      if (r.nextRequestMs != null) S.pedirEm = Date.now() + r.nextRequestMs;
      const c = S.conv = S.conv || { msgs: [], pedidos: [], bloq: [], ultimo: '' };
      const tem = new Map(c.msgs.map((m) => [m.id, m]));
      for (const m of r.messages || []) tem.set(m.id, m);
      const antes = JSON.stringify([c.msgs, c.bloq]);
      c.msgs = [...tem.values()].sort((a, b) => a.id - b.id || 0).slice(-100); c.bloq = r.blockedIds || [];
      if (r.messages && r.messages.length) c.ultimo = r.messages[r.messages.length - 1].id; // só o que veio do servidor: a mensagem recém-enviada não pode pular as dos outros
      c.pedidos = r.lifeRequests || [];
      pintaPedidos(); pintaPedir(); buscaPerdidos();
      if (!C || antes !== JSON.stringify([c.msgs, c.bloq])) pintaPapo(!C);
    } catch (e) {
      if (v !== vez || !raiz) return;
      if (!S.conv || codigo(e) === 'unauthorized') return falhou(e);
      espera = Math.max(13000, (e && e.retryMs) || 0); // já há conversa na tela: tenta de novo em silêncio
    } finally {
      busca = false;
      if (v === vez && S) S.buscaEm = Date.now() + espera;
      if (naConversa() && !S.semConta) { para(); relogio = setTimeout(atualiza, v === vez ? espera : 0); }
    }
  }
  const barraVidas = (n, de) => {
    const i = el('i', ''); i.style.width = encheu(de == null ? n : de, VIDAS) + '%';
    if (de != null && de !== n) requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = encheu(n, VIDAS) + '%'; }));
    const b = el('div', 'gl-vidas', el('div', '', i), el('b', '', n + '/' + VIDAS));
    b.classList.toggle('zero', !n && !de);
    return b;
  };
  const vistos = {};
  function pintaPedidos() {
    if (!fila || !fila.isConnected) return;
    const nota = (p) => (souEu(p.playerId) ? (p.received > (p.claimed || 0) ? 0 : 2) : p.helped ? 3 : 1);
    const L = S.conv.pedidos.filter((p) => !(souEu(p.playerId) && api.infinite())).filter((p) => (souEu(p.playerId) ? p.received < VIDAS || p.received > (p.claimed || 0) : p.received < VIDAS || p.sumindo))
      .filter((p) => !S.conv.bloq.includes(p.playerId)).sort((a, b) => nota(a) - nota(b));
    const um = conversa && !S.todos, mostra = um ? L.slice(0, 1) : L;
    const itens = mostra.map(cartao);
    // "Ver mais" mora na linha do primeiro pedido, ao lado da barra: não gasta altura da conversa
    if (conversa && L.length > 1) { const v = botao('', 'gl-link', () => { S.todos = !S.todos; pintaPedidos(); }); v.append(el('span', 'gl-1l', T(S.todos ? 'gl.less' : 'gl.more', { n: L.length - 1 }))); itens[0].querySelector('.gl-vidas').after(v); itens[0].classList.add('com-mais'); }
    fila.classList.toggle('todos', !um);
    fila.replaceChildren(...itens);
    if (!conversa) papo.replaceChildren(...(L.length ? [] : [el('div', 'gl-vazio', coracao('grande'), el('b', '', T('gl.emptyLives')))]));
    ajusta(fila);
  }
  function cartao(p) {
    const meu = souEu(p.playerId), livre = p.received - (p.claimed || 0);
    let b = null;
    if (meu) { if (livre > 0) b = verde(T('gl.take', { n: livre }), (e, bt) => pegarVidas(p, bt)); }
    else if (p.helped) { b = el('span', 'gl-feito', T('gl.helped')); }
    else b = verde(T('gl.help'), (e, bt) => ajudar(p, bt));
    const c = el('div', 'gl-caixa gl-cartao' + (p.sumindo ? ' some-ja' : ''), rosto(p.pf || p.avatar), el('div', 'gl-txt', el('b', 'gl-1l', meu ? T('gl.yours') : T('gl.asked', { name: p.name })), barraVidas(p.received, vistos[p.id])), b);
    vistos[p.id] = p.received;
    return c;
  }
  async function ajudar(p, b) {
    const r = await acao(b, async () => { try { return await dados('ajudar', p.id); } catch (e) { if (codigo(e) === 'already_helped') p.helped = true; if (['request_closed', 'request_not_found'].includes(codigo(e))) S.conv.pedidos = S.conv.pedidos.filter((x) => x !== p); throw e; } });
    if (r) { p.helped = true; p.received = Math.min(VIDAS, r.received || p.received + 1); }
    if (!raiz || !S.conv) return;
    if (p.received >= VIDAS) { p.sumindo = true; setTimeout(() => { p.sumindo = false; pintaPedidos(); }, 1100); }
    pintaPedidos();
  }
  // ---------- prêmios: o mesmo claimId, gravado antes do envio, vale até o servidor responder ----------
  // Se a rede cair no meio, repetir devolve a mesma resposta: nada se perde e nada entra duas vezes.
  // o servidor só aceita UUID; o segundo caminho é para WebView antigo, sem randomUUID
  const novoId = () => {
    if (root.crypto.randomUUID) return root.crypto.randomUUID();
    const b = root.crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.from(b, (x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  };
  const VALES = 'lostrelics.guildclaims', ACABOU = ['not_eligible', 'already_claimed', 'claim_expired', 'claim_id_reused', 'invalid_request', 'request_not_found'];
  const meuId = () => String((S && S.eu && S.eu.playerId) || '');
  const vales = () => { try { return JSON.parse(root.LRStorage.getItem(VALES)) || {}; } catch (e) { return {}; } };
  function guardaVale(chave, id) {
    const v = vales();
    if (id) v[chave] = id; else delete v[chave];
    try { if (Object.keys(v).length) root.LRStorage.setItem(VALES, JSON.stringify(v)); else root.LRStorage.removeItem(VALES); } catch (e) {}
  }
  function cobra(chave, manda, credita) {
    const id = vales()[chave] || novoId();
    guardaVale(chave, id);
    const chegou = (x) => { if (vales()[chave] === id) { if (meuId() !== chave.split("|")[0]) return x; credita({...x, localClaim:id}); guardaVale(chave); falhas.delete(chave); } return x; }; // duas respostas do mesmo claimId: só a primeira credita
    return manda(id).then(chegou, (er) => {
      if (codigo(er) === 'already_claimed' && er.reward) return chegou(er); // já constava como pego: quem decide se credita é a marca no save
      if (ACABOU.includes(codigo(er))) guardaVale(chave);
      throw er;
    });
  }
  const cobraVidas = (requestId, de) => cobra([meuId(), 'vidas', requestId].join('|'), (id) => dados('pegarVidas', requestId, id), (x) => {
    const n = x.livesGranted || 0;
    if (n > 0 && api.lives(n, x.localClaim) !== false) voaVidas(n, de);
  });
  const cobraBau = (week, tier, credita) => cobra([meuId(), week, tier].join('|'), (id) => dados('pegarBau', week, tier, id), (x) => credita(x.reward));
  // Marca no save: "semana:baú". Função pura (regra-do-premio.mjs do servidor); o jogo grava moedas, itens e marca juntos.
  // Devolve o prêmio a animar, ou null se este save já recebeu.
  function creditaBau(save, week, tier, reward) {
    const chave = week + ':' + tier, pago = Object.assign({}, save.guildPaid);
    if (!reward || pago[chave]) return null;
    save.coins = (save.coins || 0) + (reward.coins || 0);
    save.items = Object.assign({}, save.items);
    for (const [k, n] of Object.entries(reward.items || {})) save.items[k] = (save.items[k] || 0) + n;
    pago[chave] = 1;
    save.guildPaid = Object.fromEntries(Object.entries(pago).sort().slice(-12)); // as 4 últimas semanas bastam
    return reward;
  }
  // prêmio cuja resposta se perdeu: busca em silêncio. O baú da semana atual fica com a aba Baú, que mostra a abertura
  const falhas = new Map();
  let buscando = false;
  async function buscaPerdidos() {
    if (buscando) return;
    buscando = true;
    for (const chave of Object.keys(vales())) {
      const [quem, w, alvo] = chave.split('|');
      if ((falhas.get(chave) || 0) >= 3 || quem !== meuId() || (S.bau && w === String(S.bau.week))) continue;
      try { await (w === 'vidas' ? cobraVidas(alvo) : cobraBau(w, +alvo, (premio) => api.reward(w, +alvo, premio, null, 200))); } catch (e) { if (codigo(e) === 'offline') break; falhas.set(chave, (falhas.get(chave) || 0) + 1); }
    }
    buscando = false;
  }
  async function pegarVidas(p, b) {
    const r = await acao(b, () => cobraVidas(p.id, b.getBoundingClientRect()));
    if (!r || !S.conv) return;
    p = S.conv.pedidos.find((x) => x.id === p.id); if (p) p.claimed = p.received;
    pintaPedidos();
  }
  // as vidas também voam, do botão até o coração do HUD
  function voaVidas(n, de) {
    const alvo = $('hmEnergy').getBoundingClientRect(), t = 700;
    de = de || { left: root.innerWidth / 2, top: root.innerHeight / 2, width: 0, height: 0 };
    if (calmo() || !alvo.width) return;
    for (let i = 0; i < n; i++) {
      const h = coracao('voa'); document.body.append(h);
      const x0 = de.left + de.width / 2, y0 = de.top + de.height / 2, x1 = alvo.left + alvo.height * .4, y1 = alvo.top + alvo.height / 2;
      const a = h.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.6)', opacity: 0 }, { transform: 'translate(' + (x0 + (i - n / 2) * 18) + 'px,' + (y0 - 40) + 'px) scale(1.15)', opacity: 1, offset: .25 },
        { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.8)', opacity: 1 }], { duration: t, delay: i * 90, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'both' });
      a.onfinish = () => h.remove();
    }
  }

  // mensagens
  function pintaPapo(noFim) {
    if (!conversa || !papo || !papo.isConnected) return;
    const perto = noFim || noFinal;
    const L = S.conv.msgs.filter((m) => !S.conv.bloq.includes(m.playerId) && (m.hidden || m.text || FIGURAS[m.stickerId] || FRASES.includes(m.presetId)));
    papo.replaceChildren(...(L.length ? L.map(balao) : [el('div', 'gl-vazio', img(ARTE + 'brasao_7_jaguar.webp'), el('b', '', T('gl.emptyChat')))]));
    if (perto) fim();
  }
  const dito = (m) => (FRASES.includes(m.presetId) ? T('gl.f.' + m.presetId) : m.text || '');
  function escolher() {
    const manda = (m) => async (e, b) => { if (await mandar(m, b)) fecha(); };
    const figs = el('div', 'gl-figs', ...Object.keys(FIGURAS).map((k, i) => { const b = botao('', 'gl-esc', manda({ stickerId: k }), T('gl.figure') + ' ' + (i + 1)); b.append(figura(k)); return b; }));
    abre(T('gl.phrases'), figs, el('div', 'gl-frases', ...FRASES.map((k) => botao(T('gl.f.' + k), 'gl-caixa', manda({ presetId: k }))))).classList.add('alta');
  }
  async function mandar(m, b) {
    m.clientId = m.clientId || novoId();
    const r = await comRegras(b, () => dados('escrever', m).then((x) => { delete m.clientId; S.eu.termsAccepted = true; recebe(x); return x; }));
    return r;
  }
  function recebe(r) {
    if (!raiz) return;
    if (r.message && S.conv) { if (!S.conv.msgs.some((x) => x.id === r.message.id)) S.conv.msgs.push(r.message); S.conv.msgs = S.conv.msgs.slice(-100); pintaPapo(true); }
  }
  function balao(m) {
    const meu = souEu(m.playerId);
    const caixa = el('div', 'gl-caixa', el('b', '', meu ? T('gl.you') : m.name), m.hidden || !FIGURAS[m.stickerId] ? el('p', m.hidden ? 'oculta' : '', m.hidden ? T('gl.hidden') : dito(m)) : figura(m.stickerId, 'gl-fig'));
    if (!meu && !m.hidden) caixa.append(botao('', 'gl-mais', () => menuMensagem(m), T('gl.report') + ' / ' + T('gl.block') + ': ' + m.name));
    return el('div', 'gl-msg' + (meu ? ' minha' : ''), rosto(m.pf || m.avatar), caixa);
  }
  async function envia(campo, b) {
    const text = campo.value.trim();
    if (!text) return;
    await comRegras(b, () => dados('escrever', { text }).then((x) => { campo.value = S.rascunho = ''; b.hidden = true; recebe(x); return x; }));
  }

  // ---------- janelas pequenas dentro do painel ----------
  function abre(titulo, ...filhos) {
    const troca = !!dlg; fecha(true);
    foco = document.activeElement;
    const x = botao('', 'gl-x', fecha, T('gl.close'));
    const caixa = el('div', 'gl-janela', el('h3', '', titulo), ...filhos, x);
    caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true'); caixa.setAttribute('aria-label', titulo); caixa.tabIndex = -1;
    dlg = el('div', 'gl-veu' + (troca ? ' troca' : ''), caixa);
    dlg.onclick = (e) => { if (e.target === dlg) fecha(); };
    raiz.append(dlg); raiz.querySelector('.gl-painel').inert = true;
    ajusta(dlg); caixa.focus({ preventScroll: true });
    return caixa;
  }
  function fecha(ja) {
    if (!dlg) return;
    const d = dlg; dlg = null;
    if (ja === true || calmo()) d.remove(); else { d.inert = true; d.classList.add('sai'); setTimeout(() => d.remove(), 150); }
    raiz.querySelector('.gl-painel').inert = false;
    if (foco && foco.isConnected && foco.focus && foco.tagName !== 'INPUT') foco.focus({ preventScroll: true });
    foco = null;
  }
  function confirma(titulo, texto, sim, faz) {
    abre(titulo, texto && el('p', '', texto), el('div', 'gl-duas', pedra(T('gl.cancel'), fecha), verde(sim, (e, b) => faz(b), 'perigo')));
  }
  function regras(depois) {
    const lista = el('ul', 'gl-regras', ...[1, 2, 3].map((n) => el('li', '', T('gl.rules' + n))));
    abre(T('gl.rules'), lista, verde(T('gl.accept'), async (e, b) => {
      const r = await acao(b, () => dados('aceitar'));
      if (r) { S.eu.termsAccepted = true; fecha(); depois(); }
    }, 'grande'));
  }
  function menuMensagem(m) {
    abre(m.name, m.stickerId ? null : el('p', 'gl-cita', dito(m)), pedra(T('gl.report'), () => denunciar(m, m.text ? m.id : null), 'larga'), pedra(T('gl.block'), () => bloquear(m, true), 'larga'));
  }
  const motivos = (titulo, pergunta, faz) => abre(titulo, el('p', '', pergunta), ...['name', 'hate', 'spam', 'other'].map((k) => pedra(T('gl.r.' + k), async (e, b) => {
    if (await acao(b, () => faz(k))) { fecha(); api.notify(T('gl.reported')); if (S.aba === 'conversa') atualiza(); }
  }, 'larga')));
  // frase pronta não é texto do jogador: denuncia-se o jogador. Mensagem só com o texto livre
  const denunciar = (p, msg) => motivos(T('gl.report'), T('gl.reportAsk', { name: p.name }), (k) => (msg == null ? dados('denunciar', 'player', p.playerId, k) : dados('denunciar', 'message', msg, k)));
  const menuGuilda = (g) => motivos(T('gl.reportGuild'), T('gl.reportAsk', { name: g.name }), (k) => dados('denunciar', 'guild', g.id, k));
  function bloquear(p, sim) {
    const faz = async (b) => {
      const r = await acao(b, () => dados('bloquear', p.playerId, sim));
      if (!r) return;
      if (S.conv) { S.conv.bloq = S.conv.bloq.filter((i) => i !== p.playerId).concat(sim ? p.playerId : []); }
      S.bloq = (S.bloq || []).filter((i) => i !== p.playerId).concat(sim ? p.playerId : []);
      for (const m of (S.gente && S.gente.members) || []) if (m.playerId === p.playerId) m.blocked = sim;
      fecha(); api.notify(T(sim ? 'gl.blocked' : 'gl.unblocked'));
      if (S.aba === 'conversa') { pintaPedidos(); pintaPapo(); }
    };
    if (!sim) return faz();
    confirma(T('gl.block'), T('gl.blockAsk', { name: p.name }), T('gl.blockYes'), faz);
  }

  // ---------- aba Membros ----------
  function abaMembros(area) {
    const rola = el('div', 'gl-rola gl-lista'); area.append(rola);
    const desenha = (r) => {
      S.gente = r;
      const pos = rola.scrollTop, L = r.members || [], R = chefia() ? r.requests || [] : [];
      if (S.eu && S.eu.guild && L.length) {
        S.eu.membersCount = L.length;
        const sm = corpo.querySelector('.gl-cab small');
        if (sm) sm.textContent = T('gl.members', { a: S.eu.membersCount, b: S.eu.guild.maxMembers }) + ' · ' + T('gl.points', { n: num(S.eu.points) });
      }
      S.eu.pendingRequestsCount = R.length;
      const conta = corpo.querySelector('.gl-conta'); if (conta) { if (R.length) conta.textContent = R.length; else conta.remove(); }
      rola.replaceChildren(
        ...(R.length ? [el('h3', '', T('gl.requests')), ...R.map(linhaPedido), el('h3', '', T('gl.tabMembers'))] : []),
        ...L.map(linhaMembro), pedra(T('gl.leave'), () => confirma(T('gl.leave'), T('gl.leaveAsk', { name: S.eu.guild.name }), T('gl.leaveYes'), sair), 'larga gl-sair'));
      rola.scrollTop = pos; ajusta(rola);
    };
    abaMembros.desenha = desenha;
    if (S.gente) desenha(S.gente); else rola.append(girando());
    carrega(() => dados('membros'), desenha);
  }
  function linhaMembro(m) {
    const eu = souEu(m.playerId);
    const cargo = m.role === 'leader' || m.role === 'vice' ? el('i', 'gl-cargo ' + m.role, T('gl.' + m.role)) : null;
    const vidas = el('span', 'gl-deu', coracao(), el('b', '', num(m.livesSentWeek || 0))); vidas.setAttribute('role', 'img'); vidas.setAttribute('aria-label', T('gl.livesWeek') + ': ' + (m.livesSentWeek || 0));
    const mais = !eu ? botao('', 'gl-mais', () => menuMembro(m), m.name) : null;
    return el('div', 'gl-linha gl-membro' + (eu ? ' sua' : ''), rosto(m.pf || m.avatar), el('div', 'gl-txt', el('b', 'gl-1l', eu ? T('gl.you') : m.name), el('small', '', T('gl.level', { n: m.level }), cargo)), vidas, mais);
  }
  function linhaPedido(m) {
    const faz = (acaoNome) => async (e, b) => {
      const r = await acao(b, () => dados('membro', m.playerId, acaoNome));
      if (r) carrega(() => dados('membros'), (x) => { if (acaoNome === 'approve') conta(1); abaMembros.desenha(x); });
    };
    const nao = botao('', 'gl-x', faz('reject'), T('gl.reject') + ': ' + m.name);
    return el('div', 'gl-linha gl-membro gl-pede', rosto(m.pf || m.avatar), el('div', 'gl-txt', el('b', 'gl-1l', m.name), el('small', '', T('gl.level', { n: m.level }))), verde(T('gl.approve'), faz('approve')), nao);
  }
  function conta(d) {
    S.eu.membersCount += d;
    const s = corpo.querySelector('.gl-cab small'); if (s) s.textContent = T('gl.members', { a: S.eu.membersCount, b: S.eu.guild.maxMembers }) + ' · ' + T('gl.points', { n: num(S.eu.points) });
  }
  function menuMembro(m) {
    const muda = (nome, d) => async (b) => {
      const r = await acao(b, () => dados('membro', m.playerId, nome));
      if (r) { fecha(); if (d) conta(d); carrega(() => dados('membros'), abaMembros.desenha); }
    };
    const itens = [];
    if (S.eu.role === 'leader') {
      itens.push(m.role === 'vice' ? pedra(T('gl.demote'), (e, b) => muda('demote')(b), 'larga') : pedra(T('gl.promote'), (e, b) => muda('promote')(b), 'larga'),
        pedra(T('gl.kick'), () => confirma(T('gl.kick'), T('gl.kickAsk', { name: m.name }), T('gl.kickYes'), muda('kick', -1)), 'larga'));
    }
    itens.push(pedra(T('gl.report'), () => denunciar(m), 'larga'));
    {
      const ja = ((S.conv && S.conv.bloq) || S.bloq || []).includes(m.playerId) || !!m.blocked;
      itens.push(pedra(T(ja ? 'gl.unblock' : 'gl.block'), () => bloquear(m, !ja), 'larga'));
    }
    abre(m.name, ...itens);
  }
  async function sair(b) {
    const r = await acao(b, () => dados('sair'));
    if (r) { fecha(); S.aba = 'conversa'; S.todos = false; S.rascunho = ''; inicio(); }
  }

  // ---------- aba Baú ----------
  function recebeBau(r) { S.bau = r; S.bauEm = Date.now(); }
  const pegosDe = (r) => [...new Set((r.claimedTiers || []).concat((r.claimed || []).map((c) => c.tier)))];
  // o servidor diz o que já foi pego; o que ainda não tem marca neste save (reinstalou, resposta perdida) entra agora
  function creditaVindos() {
    for (const r of [S.bau, S.bau.previous]) for (const c of (r && r.claimed) || []) {
      const im = r === S.bau && raiz.querySelectorAll('.gl-baus > .gl-bau img')[c.tier - 1];
      api.reward(r.week, c.tier, c.reward, im ? im.getBoundingClientRect() : null, 400);
      guardaVale([meuId(), r.week, c.tier].join('|')); // resolvido: não há o que reenviar
    }
  }
  const prazo = (ms) => { const t = Math.max(0, S.bauEm + ms - Date.now()); return T('gl.ends', { t: t > 864e5 ? T('v3.col.daysLeft', { n: Math.ceil(t / 864e5) }) : tempo(t) }); };
  // o prêmio é gravado primeiro; a cena começa em seguida, e as moedas só voam com o baú já aberto
  async function abreBau(week, tier, im, b) {
    let cena = null;
    const r = await acao(b, () => cobraBau(week, tier, (premio) => {
      if (api.paid(week, tier)) return; // já creditado: só mostra o baú aberto
      cena = raiz && im.isConnected && !calmo() && folha(tier).pronta ? cenaBau(tier, im) : null;
      api.reward(week, tier, premio, cena ? cena.boca : im.isConnected ? im.getBoundingClientRect() : null, cena ? cena.moedas : 200);
    }));
    if (r) im.src = ARTE + 'bau_guilda_' + tier + '_aberto.webp';
    return r && { cena };
  }
  // baús da semana que fechou: um cartão só, que abre um de cada vez e some no fim
  function cartaoAntes(mexeu) {
    const p = S.bau && S.bau.previous;
    if (!p || !(p.myWinsWeek > 0) || (p.expiresInMs != null && S.bauEm + p.expiresInMs <= Date.now())) return null;
    const pegos = pegosDe(p), tier = (p.goals || []).findIndex((m, i) => p.progress >= m && !pegos.includes(i + 1)) + 1;
    if (!tier) return null;
    folha(tier);
    const im = img(ARTE + 'bau_guilda_' + tier + '.webp', 'gl-bauzinho');
    const c = el('div', 'gl-caixa gl-cartao gl-antes', im, el('div', 'gl-txt', el('b', 'gl-1l', T('gl.prev')), p.expiresInMs != null && el('small', 'gl-1l', prazo(p.expiresInMs))),
      verde(T('gl.openChest'), async (e, b) => {
        if (ocupado) return;
        if (mexeu) mexeu();
        const r = await abreBau(p.week, tier, im, b);
        if (!r) return;
        p.claimedTiers = pegos.concat(tier);
        b.style.visibility = 'hidden';
        if (r.cena) { im.style.visibility = 'hidden'; await r.cena.fim; im.style.visibility = ''; }
        await new Promise((ok) => setTimeout(ok, 500));
        if (!c.isConnected) return;
        const outro = cartaoAntes(mexeu); if (outro) c.replaceWith(outro); else c.remove();
        ajusta();
      }));
    return c;
  }
  function abaBau(area) {
    let pegou = false; // resposta que saiu antes de abrir um baú não pode fechar o baú de novo
    const desenha = () => {
      const r = S.bau, n = r.progress || 0, minhas = r.myWinsWeek || 0, pegos = pegosDe(r);
      const baus = (r.goals || []).map((meta, i) => {
        const tier = i + 1, pego = pegos.includes(tier), cheio = n >= meta, pronto = !pego && cheio && minhas > 0;
        const c = el('div', 'gl-bau ' + (pego ? 'pego' : pronto ? 'pronto' : 'fechado'), el('b', 'gl-meta', num(meta)), img(ARTE + 'bau_guilda_' + tier + (pego ? '_aberto' : '') + '.webp'));
        if (pronto) folha(tier); // a arte da abertura já fica pronta antes do toque
        if (pronto) c.append(verde(T('gl.openChest'), (e, b) => pegar(tier, c, b)));
        else c.append(el('small', 'gl-1l', pego ? T('gl.got') : cheio ? T('gl.locked') : T('gl.left', { n: num(meta - n) })));
        return c;
      });
      const falta = r.endsInMs != null && el('small', 'gl-prazo', prazo(r.endsInMs));
      area.replaceChildren(el('div', 'gl-rola', cartaoAntes(() => { pegou = true; }), el('h3', '', T('gl.goal')), falta, barraBau(r), el('div', 'gl-baus', ...baus),
        el('div', 'gl-caixa gl-dica' + (minhas ? '' : ' falta'), el('b', '', minhas ? T('gl.won', { n: num(minhas) }) : T('gl.mustWin')), el('p', '', T('gl.goalSub')))));
      ajusta(area);
      clearInterval(relogioBau);
      if (falta) relogioBau = setInterval(() => {
        if (!falta.isConnected) return clearInterval(relogioBau);
        if (S.bauEm + r.endsInMs > Date.now()) { falta.textContent = prazo(r.endsInMs); return; }
        if (!ocupado && !document.hidden) { clearInterval(relogioBau); busca(); } // a semana virou com a aba aberta
      }, 20000);
    };
    const busca = () => { pegou = false; carrega(() => dados('bau'), (r) => { if (pegou) return; recebeBau(r); desenha(); creditaVindos(); buscaPerdidos(); }); };
    if (S.bau) desenha(); else area.append(girando());
    busca();
    async function pegar(tier, c, b) {
      if (ocupado) return;
      const im = c.querySelector('img');
      pegou = true; c.classList.add('treme');
      const r = await abreBau(S.bau.week, tier, im, b);
      c.classList.remove('treme');
      if (!r) return;
      S.bau.claimedTiers = pegosDe(S.bau).concat(tier);
      c.className = 'gl-bau pego abriu';
      b.replaceWith(el('small', 'gl-1l', T('gl.got'))); ajusta(c);
      if (r.cena) { c.classList.add('na-cena'); r.cena.fim.then(() => c.classList.remove('na-cena')); }
    }
  }

  // ---------- cena do baú: treme, a tampa abre em quadros, luz e faíscas; no fim volta para o lugar ----------
  // bau_guilda_N_abre.webp: 15 quadros de 420x400 (5 por linha) feitos do próprio baú; medidas abaixo em px da arte (metade)
  const FW = 210, FH = 200, QUADROS = [0, 3, 6, 10, 15, 21, 28, 36, 45, 54, 63, 71, 78, 83, 75];
  const CENA = { cresce: 220, treme: [150, 470], agacha: 470, abre: 540, aberta: 860, moedas: 1000, volta: 1750, acaba: 1990 };
  const folhas = {};
  function folha(n) {
    if (folhas[n]) return folhas[n];
    const f = folhas[n] = { pronta: false, img: img(ARTE + 'bau_guilda_' + n + '_abre.webp'), luz: img('assets/v3/vitoria4/luz.webp') };
    Promise.all([f.img.decode(), f.luz.decode()]).then(() => { f.pronta = true; }, () => { delete folhas[n]; }); // sem a arte, abre do jeito simples
    return f;
  }
  function cenaBau(tier, im) {
    const f = folha(tier), tela = document.createElement('canvas'), raios = img('assets/v3/vitoria_raios_sol.png', 'gl-raios'), host = el('div', 'gl-cena', raios, tela);
    raiz.append(host);
    const R = host.getBoundingClientRect(), W = R.width, H = R.height, dpr = Math.min(2.5, root.devicePixelRatio || 1);
    tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
    const g = tela.getContext('2d');
    const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), sai = (p) => 1 - Math.pow(1 - p, 3), mix = (a, b, p) => a + (b - a) * p;
    // âncora = pé do baú (88, 190 no quadro)
    const a = im.getBoundingClientRect(), k0 = Math.min(a.width / 172, a.height / 150);
    const de = { x: a.left - R.left + a.width / 2, y: a.top - R.top + a.height / 2 + 67 * k0, k: k0 };
    const k1 = Math.min(W * .5 / 156, H * .42 / 190), la = { x: W / 2 - 8 * k1, y: Math.min(H * .5 + 85 * k1, H - 20), k: k1 };
    const boca = { x: la.x, y: la.y - 82 * k1 };
    Object.assign(raios.style, { left: boca.x + 'px', top: boca.y + 'px', width: W * 1.15 + 'px', height: W * 1.15 + 'px' });
    const faiscas = [], CORES = ['#fff6c8', '#ffd970', '#ffb73a', '#fffdf0'];
    const solta = (n, forca) => { for (let i = 0; i < n; i++) { const an = -Math.PI * (.12 + .76 * Math.random()), v = forca * (.45 + Math.random() * .75); faiscas.push({ x: boca.x + (Math.random() - .5) * 96 * k1, y: boca.y - Math.random() * 10 * k1, vx: Math.cos(an) * v * k1, vy: Math.sin(an) * v * k1, s: (1.8 + Math.random() * 3.4) * k1, vida: 420 + Math.random() * 520, t: 0, cor: CORES[i % 4] }); } };
    const angulo = (t) => {
      if (t < CENA.abre) { const p = seg(t, 290, 470); return p > 0 && p < 1 ? 7 * Math.abs(Math.sin(Math.PI * 2 * p)) : 0; } // a tampa bate antes de abrir
      const p = seg(t, CENA.abre, CENA.aberta); return p < .8 ? 83 * (.5 - .5 * Math.cos(Math.PI * p / .8)) : mix(83, 75, sai((p - .8) / .2));
    };
    let t = 0, antes = 0, feito = {}, pronto; const fim = new Promise((ok) => { pronto = ok; });
    const acaba = () => { host.remove(); pronto(); };
    function passo(agora) {
      if (!host.isConnected) return pronto();
      try {
        const dt = antes && !document.hidden ? Math.min(48, agora - antes) : 0; antes = agora; t += dt;
        const vai = sai(seg(t, 0, CENA.cresce)), v = seg(t, CENA.volta, CENA.acaba), volta = v * v * (3 - 2 * v);
        let p = { x: mix(de.x, la.x, vai), y: mix(de.y, la.y, vai) - Math.sin(Math.PI * vai) * 10 * k1, k: mix(de.k, la.k, vai) }, rot = 0, sx = 1, sy = 1;
        if (volta) { // o destino é medido de novo: a imagem do lugar já é a do baú aberto
          const d = im.getBoundingClientRect(), k = d.width / FW;
          p = { x: mix(la.x, d.left - R.left + 88 * k, volta), y: mix(la.y, d.top - R.top + 190 * k, volta), k: mix(la.k, k, volta) };
        }
        const tr = seg(t, ...CENA.treme), forca = tr > 0 && tr < 1 ? .35 + .65 * tr : 0;
        p.x += Math.sin(t * .085) * 3.4 * k1 * forca; rot = Math.sin(t * .067) * .05 * forca;
        if (t > CENA.agacha && t < CENA.abre) { const q = sai(seg(t, CENA.agacha, CENA.abre)); sx = 1 + .07 * q; sy = 1 - .1 * q; }
        else if (t >= CENA.abre && t < CENA.moedas) { const q = t - CENA.abre, w = q < 90 ? mix(-.1, .08, sai(q / 90)) : .08 * Math.cos((q - 90) / 60) * Math.exp(-(q - 90) / 120); sy = 1 + w; sx = 1 - w * .7; }
        const an = t >= CENA.aberta ? 75 : angulo(t), qd = t >= CENA.aberta ? 14 : QUADROS.slice(0, 14).reduce((m, x, i) => (Math.abs(x - an) < Math.abs(QUADROS[m] - an) ? i : m), 0);
        const luz = sai(seg(t, CENA.abre + 40, CENA.aberta)) * (1 - volta) * (1 - .3 * seg(t, CENA.aberta, CENA.volta));
        if (t >= CENA.abre && !feito.abre) { feito.abre = 1; api && api.sound.play('chest'); solta(30, .3); }
        if (t >= CENA.aberta && !feito.b) { feito.b = 1; solta(16, .2); }
        host.style.setProperty('--veu', vai * (1 - volta)); raios.style.opacity = .5 * luz; raios.style.transform = 'translate(-50%, -50%) rotate(' + t * .012 + 'deg) scale(' + (.7 + .3 * luz) + ')';
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        g.save(); g.translate(p.x, p.y); g.rotate(rot); g.scale(p.k * sx, p.k * sy); g.imageSmoothingQuality = 'high';
        const sombra = g.createRadialGradient(0, 0, 0, 0, 0, 92); sombra.addColorStop(0, '#0009'); sombra.addColorStop(1, '#0000');
        g.save(); g.globalAlpha = vai * (1 - volta); g.scale(1, .16); g.fillStyle = sombra; g.fillRect(-95, -95, 190, 190); g.restore();
        g.drawImage(f.img, qd % 5 * FW * 2, Math.floor(qd / 5) * FH * 2, FW * 2, FH * 2, -88, -190, FW, FH);
        if (luz > 0) { // raio de luz só acima da boca: a frente do baú fica na frente dele
          g.save(); g.beginPath(); [[-170, -260], [170, -260], [170, -81], [77, -81], [32, -63], [-77.5, -75], [-170, -75]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip();
          g.globalCompositeOperation = 'screen'; g.globalAlpha = luz * .95; const h = 150 * (.35 + .65 * luz); g.drawImage(f.luz, -122, -56 - h, 244, h);
          const br = seg(t, CENA.abre + 60, CENA.abre + 420), b1 = Math.sin(Math.PI * br); if (b1 > 0) { g.globalAlpha = .8 * b1; const c = g.createRadialGradient(0, -84, 0, 0, -84, 95); c.addColorStop(0, '#fff3c0'); c.addColorStop(.35, '#ffd46a99'); c.addColorStop(1, '#ffb84000'); g.fillStyle = c; g.fillRect(-110, -200, 220, 220); }
          g.restore();
        }
        g.restore();
        for (let i = faiscas.length - 1; i >= 0; i--) {
          const q = faiscas[i]; q.t += dt; if (q.t > q.vida) { faiscas.splice(i, 1); continue; }
          q.vy += .00042 * k1 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
          const m = q.t / q.vida, s = q.s * (1 - m * .6), n = s * .27; g.globalAlpha = (1 - m * m) * (1 - volta); g.fillStyle = q.cor;
          g.beginPath(); [[0, -s], [n, -n], [s, 0], [n, n], [0, s], [-n, n], [-s, 0], [-n, -n]].forEach(([x, y], j) => (j ? g.lineTo(q.x + x, q.y + y) : g.moveTo(q.x + x, q.y + y))); g.fill();
        }
        g.globalAlpha = 1;
        if (t >= CENA.acaba) return acaba();
      } catch (e) { return acaba(); } // erro de desenho nunca prende a tela: o prêmio já está gravado
      requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
    return { fim, moedas: CENA.moedas, boca: { left: R.left + boca.x - 10, top: R.top + boca.y - 20 * k1, width: 20, height: 20 } };
  }

  // ---------- abrir, fechar, posição ----------
  function layout() {
    if (!raiz) return;
    const sc = $('screen-menu').getBoundingClientRect(), a = $('hmTop').getBoundingClientRect(), b = $('hmBot').getBoundingClientRect();
    if (!a.width) return;
    const esc = raiz.classList.contains('escreve');
    const w = esc ? Math.min(sc.width, 580) : a.width, x = esc ? (sc.width - w) / 2 : a.left - sc.left, y = a.bottom - sc.top, h = (esc ? sc.height : b.top - sc.top) - y, u = w / 1080;
    Object.assign(raiz.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    raiz.style.setProperty('--u', u + 'px');
    raiz.classList.toggle('baixa', h / u < 1560);
    fundo.style.setProperty('--corte', y + 'px');
    ajusta();
    if (esc) fim();
  }
  const teclas = (e) => {
    if (e.key !== 'Escape' || !raiz || api.busy()) return;
    e.preventDefault(); e.stopPropagation(); handleBack();
  };
  const voltou = () => { if (document.hidden) para(); else atualiza(); };
  function open(a) {
    if (raiz || !fonte) return;
    api = a; S = { tela: '', aba: '' };
    const sc = $('screen-menu');
    fundo = el('div', 'gl-fundo'); fundo.style.backgroundImage = $('hmBg').style.backgroundImage;
    corpo = el('div', 'gl-corpo');
    raiz = el('section', 'gl', el('div', 'gl-painel', corpo), el('h2', 'gl-placa'));
    raiz.id = 'lr-guilda'; raiz.lang = (root.I18N && root.I18N.lang) || 'pt'; raiz.setAttribute('role', 'region');
    $('hmTop').before(fundo); $('hmBot').before(raiz);
    sc.classList.add('com-guilda');
    root.addEventListener('resize', layout); document.addEventListener('keydown', teclas); document.addEventListener('visibilitychange', voltou);
    layout(); inicio();
    if (root.LRHome) root.LRHome.paint();
  }
  function close() {
    if (!raiz) return;
    para(); clearInterval(relogioBau); vez++; dlg = null; ocupado = false; if (olho) olho.disconnect();
    root.removeEventListener('resize', layout); document.removeEventListener('keydown', teclas); document.removeEventListener('visibilitychange', voltou);
    raiz.remove(); fundo.remove(); raiz = fundo = corpo = fila = papo = null;
    $('screen-menu').classList.remove('com-guilda');
    if (root.LRHome) root.LRHome.paint();
    api.close();
  }
  function handleBack() {
    if (!raiz) return false;
    if (dlg) fecha(); else if (S.tela === 'criar') telaLista(); else close();
    return true;
  }

  root.LRGuilda = { ABRE, creditaBau, _cobraBau: cobraBau, _cobraVidas: cobraVidas, // com _ : só para os testes
    open, close, handleBack, layout, isOpen: () => !!raiz, pronta: () => !!fonte, ligar: (f) => { fonte = f; },
    FRASES, get textoLivre() { return textoLivre; }, set textoLivre(v) { textoLivre = !!v; },
    get conversa() { return conversa; }, set conversa(v) { conversa = !!v; } };
})(typeof window !== 'undefined' ? window : globalThis);

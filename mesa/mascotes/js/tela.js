/* Arena de Mascotes · interface local. */
(function () {
  'use strict';
  var M = window.ArenaMotor, J = M.Jogo, Lt = M.Luta, D = window.ARENA_DADOS;
  var raiz = document.getElementById('app');
  var DEV = false; // producao: painel de teste desligado
  var arte = window.ArenaArte;
  var HORA = 3600000;
  var som = window.ArenaSom;
  var textos = window.ArenaTextos, TX = textos.t, motor = textos.motor;

  // ---------- armazenamento (com reserva em memoria se o navegador bloquear) ----------
  var store = (function () {
    try { localStorage.setItem('__arena', '1'); localStorage.removeItem('__arena'); return localStorage; }
    catch (e) {
      var mem = {};
      return { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); }, removeItem: function (k) { delete mem[k]; } };
    }
  })();
  var carga = J.carregar(D, store, Date.now());
  var save = carga.save;
  var app = {
    tela: save.inicial ? 'casa' : 'inicio',
    aviso: motor(carga.aviso) || (carga.origem === 'migrado' ? TX('migrado') : ''),
    avisoOk: false,
    sel: save.atual,
    prep: { modo: '1x1', tipo: 'rapida', dif: 'normal', cenario: save.cenarioAtual, mascotes: [] },
    luta: null, ctx: null, alvoDe: null, rolVista: null, timer: null,
    resultado: null, confirmar: null, editar: null, reacao: null, reacaoTimer: null, escolherCenario: false, eventosVistos: 0,
    vista: null, cena: null, cenas: [], ultima: null, guia: null, trocando: false, historico: false, painelEm: 0
  };
  som.ligar(save.som !== false);
  function gravar() {
    try { J.salvar(store, save); } catch (e) { aviso(TX('erroSalvar', { msg: e.message })); }
  }
  // Grava a luta a cada passo do motor, antes de mostrar o resultado: recarregar volta ao mesmo turno, com o mesmo sorteio
  function gravarLuta() { if (app.luta && app.tela === 'luta') { J.guardarLuta(save, app.ctx, app.luta, app.guia); gravar(); } }
  function aviso(txt, ok) { app.aviso = txt || ''; app.avisoOk = !!ok; }

  // ---------- util ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function E(id) { return D.especies[id]; }
  function nomeEl(el) { return D.elementos.nomes[el]; }
  function num(x) { return String(Math.round(x * 100) / 100).replace('.', TX('dec')); }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function mascote(id) { return J.mascote(save, id); }
  function cuidado() { J.atualizarTudo(D, save, Date.now()); }

  const icones = {
    "comer": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M12 8c2.4-2 8.5-1.7 8.5 4.5 0 4.6-3 9.5-5.6 9.5-1.2 0-1.8-.8-2.9-.8s-1.7.8-2.9.8c-2.600 0-5.600-4.900-5.600-9.500C3.500 6.300 9.600 6 12 8Z\"/><path d=\"M11.800 6.500c0-3.200 2.200-4.900 5.500-4.900 0 3.200-2.200 4.900-5.500 4.900Z\"/><path class=\"h\" d=\"M6.500 11.500c.3-1.600 1.3-2.500 2.8-2.600-1.200.8-1.800 1.800-2 3.200Z\"/></svg>",
    "petisco": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M8 10 2 6.500v11L8 14ZM16 10l6-3.500v11L16 14Z\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><path class=\"hl\" d=\"M9.500 11a3 3 0 0 1 3-2.500\"/></svg>",
    "banho": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M12 2C9 7 4.500 11 4.500 15a7.500 7.200 0 0 0 15 0C19.500 11 15 7 12 2Z\"/><path class=\"hl\" d=\"M8 15c0 2 1.200 3.200 3 3.500\"/></svg>",
    "dormir": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M13 2.500a10 10 0 1 0 8.800 13.700A8.300 8.300 0 0 1 13 2.500Z\"/><path d=\"m18.500 3 1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1Z\"/></svg>",
    "brincar": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path class=\"hl\" d=\"M4.500 7.500c6 0 11 4.500 13 11.500M9 21c-1-7 4-13.500 11-13.500\"/></svg>",
    "bolhas": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><circle cx=\"8.500\" cy=\"14.500\" r=\"6.500\"/><circle cx=\"17\" cy=\"7.500\" r=\"4.800\"/><circle cx=\"18.500\" cy=\"18.500\" r=\"2.800\"/><path class=\"hl\" d=\"M5 13.500a3.500 3.500 0 0 1 3-2.500M14.700 6.500a2.500 2.500 0 0 1 2-1.800\"/></svg>",
    "dancar": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M8 5.500 21 2v13.500a3.800 3.200 0 1 1-2.800-3.100V7.800l-7.400 2V19a3.800 3.200 0 1 1-2.800-3.100Z\"/></svg>",
    "truque": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"m12 2 3 6.300 6.900.9-5 4.800 1.3 6.800L12 17.500l-6.200 3.300L7.100 14l-5-4.800 6.900-.9Z\"/><path class=\"hl\" d=\"m9.500 11 1-2\"/></svg>",
    "time": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M4 3.500 9.500 7h5L20 3.500 19.500 10c1.200 1.500 2 3 2 5 0 4.500-4 6.500-9.500 6.500S2.500 19.500 2.500 15c0-2 .8-3.500 2-5Z\"/><circle class=\"h\" cx=\"8.500\" cy=\"13.500\" r=\"1.700\"/><circle class=\"h\" cx=\"15.500\" cy=\"13.500\" r=\"1.700\"/><path class=\"hl\" d=\"m10 17 2 1 2-1\"/></svg>",
    "cenario": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"3.500\" width=\"20\" height=\"17\" rx=\"4\"/><path class=\"h\" d=\"m4.500 18 5.500-7 4 4.500 2.500-2.500 3.500 5Z\"/><circle class=\"h\" cx=\"16.500\" cy=\"8.500\" r=\"2\"/></svg>",
    "pingentes": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"4.500\" r=\"2.700\" fill=\"none\" stroke-width=\"2.400\"/><path d=\"M12 22c-4-2.500-9-6-9-10.500 0-5 6.500-6.500 9-2.500 2.500-4 9-2.500 9 2.500C21 16 16 19.500 12 22Z\"/><path class=\"hl\" d=\"M6.500 12c0-1.500 1-2.500 2.300-2.500\"/></svg>",
    "lutar": "<svg class=\"ic\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><g stroke-width=\"1\"><path d=\"M2 2h4.500L17 12.500 12.500 17 2 6.500Z\"/><path d=\"m18.500 11 2.200 2.200-7.500 7.500L11 18.500Z\"/><path fill=\"none\" stroke-width=\"3.200\" d=\"m16.500 16.500 4.500 4.500\"/></g><g transform=\"matrix(-1 0 0 1 24 0)\" stroke-width=\"1\"><path stroke=\"#f0481f\" d=\"M2 2h4.500L17 12.500 12.500 17 2 6.500Z\"/><path d=\"m18.500 11 2.200 2.200-7.500 7.500L11 18.500Z\"/><path fill=\"none\" stroke-width=\"3.200\" d=\"m16.500 16.500 4.500 4.500\"/></g></svg>"
};
  const nomesAcao = { dancar:TX('dancar'), time:TX('time'), cenario:TX('cenario'), pingentes:TX('pingentes'), lutar:TX('lutar') };
  function icone(nome) { return icones[nome]; }
  function desenho(m, tam, dorme, pose, espelha) {
    const e = E(m.especie);
    const cor = arte.validColor(m.cor) && m.cor !== e.cor ? m.cor : '';
    const padrao = ['liso','barriga','pintas','listras'].includes(m.padrao) ? m.padrao : 'liso';
    return '<span aria-hidden="true" class="masc' + (espelha ? ' espelha' : '') +
      '" data-sprite="' + m.especie + '" data-pose="' + (dorme ? 'sleep' : pose || 'idle') + '" data-cor="' + cor +
      '" data-destaque="' + (arte.validColor(m.destaque) ? m.destaque : '') + '" data-padrao="' + padrao +
      '" style="--tam:' + (tam || 44) + 'px"></span>';
  }
  function marca(rotulo, titulo) {
    return '<header class="marca"><div><small>' + esc(rotulo) + '</small><h1>' + esc(titulo) +
      '</h1></div><span class="luz-casa" aria-hidden="true"></span></header>';
  }
  function barra(valor, max, classe) {
    var p = Math.max(0, Math.min(100, 100 * valor / max));
    var c = classe || (p < 30 ? 'baixa' : p < 60 ? 'media' : '');
    return '<div class="barra ' + c + '"><i style="width:' + p + '%"></i></div>';
  }
  function descEspecial(id) {
    var x = D.especiais[id], t = x.nome + ' (' + x.custo + '⚡): ';
    if (x.tipo === 'cura') t += TX('espCura', { a: pct(x.curaPorFaixa.errou), b: pct(x.curaPorFaixa.critico) }) + (x.decaimento != null && x.decaimento < 1 ? TX('espDecai', { p: pct(1 - x.decaimento) }) : '') + (x.usosMax ? TX('espUsos', { n: x.usosMax }) : '');
    else if (x.tipo === 'muralha') t += TX('espMuralha', { p: pct(1 - x.mult), t: x.turnos });
    else {
      t += TX('espDano', { x: num(x.poder) }) + (x.alvo === 'todos' ? TX('espTodos') : '');
      var ef = x.efeito || {};
      if (ef.queimadura) t += TX('espQueima', { n: ef.queimadura });
      if (ef.enraizar) t += TX('espRaiz') + (D.luta.imuneRaizTurnos ? TX('espRaizImune', { n: D.luta.imuneRaizTurnos }) : '') + TX('espRaizFim');
      if (ef.roubarEnergia) t += TX('espRouba', { n: ef.roubarEnergia });
    }
    return t;
  }
  function statsHtml(m) {
    var cond = m.nec ? J.condicao(D, m) : null;
    var a = M.calcularAtributos(D, m.especie, m.nivel || 1, m.nec ? J.tiposEquipados(save, m) : [], cond);
    return '<div class="stats"><span title="' + TX('pvT') + '">' + TX('pv') + ' ' + a.pv + '</span><span title="' + TX('atqT') + '">' + TX('atq') + ' ' + Math.round(a.atq) + '</span><span title="' + TX('defT') + '">' + TX('def') + ' ' + Math.round(a.def) +
      '</span><span title="' + TX('velT') + '">' + TX('vel') + ' ' + Math.round(a.vel) + '</span><span title="' + TX('precT') + '">' + TX('prec') + ' ' + (a.prec >= 0 ? '+' : '') + a.prec + '</span></div>';
  }
  function txtAmizade(a) {
    if (!a) return '';
    if (a.recarga) return TX('amzRecarga', { min: D.progressao.amizade.recargaCuidadoMin });
    var t = TX('amzXp', { xp: a.xp });
    if (a.subiu && a.subiu.length) t += TX('amzSubiu', { n: a.subiu[a.subiu.length - 1], e: a.estrelas });
    if (a.novasEspecies && a.novasEspecies.length) t += TX('amzEspecie', { lista: a.novasEspecies.map(function (e) { return E(e).nome; }).join(', ') });
    if (a.pingentes && a.pingentes.length) t += TX('amzPingente', { lista: a.pingentes.map(function (p) { return D.pingentes[p.tipo].nome; }).join(', ') });
    return t;
  }

  // ---------- render ----------
  function render() {
    var h = '';
    raiz.dataset.tela = app.tela;
    if (app.tela !== 'casa' && app.aviso) h += '<div class="aviso' + (app.avisoOk ? ' ok' : '') + '">' + esc(app.aviso) + '</div>';
    if (app.tela === 'inicio') h += telaInicio();
    else if (app.tela === 'casa') h += topo() + telaCasa();
    else if (app.tela === 'time') h += topo() + telaTime();
    else if (app.tela === 'preparar') h += topo() + telaPreparar();
    else if (app.tela === 'luta') h += telaLuta();
    else if (app.tela === 'resultado') h += telaResultado();
    if (['time', 'preparar'].includes(app.tela)) {
      h += '<div class="nav">' + ['casa', 'time', 'preparar'].map(function (t) {
        return '<button data-a="ir" data-t="' + t + '" class="' + (app.tela === t ? 'on' : '') + '">' + { casa: TX('casa'), time: TX('time'), preparar: TX('lutar') }[t] + '</button>';
      }).join('') + '</div>';
    }
    raiz.innerHTML = h;
    arte.renderSprites(raiz);
    window.ArenaCenario.render(raiz);
    var log = raiz.querySelector('.log'); if (log) log.scrollTop = log.scrollHeight;
  }

  function topo() {
    var a = save.amizade, prox = M.xpAmizadeParaProximo(D, a.nivel);
    return '<div class="topo"><span><b>' + save.estrelas + '★</b> ' + TX('estrelas') + '</span><span><b>' + save.petiscos + '</b> ' + TX('petiscos') + '</span>' +
      '<span style="flex:1;max-width:150px">' + TX('amizade') + ' <b>' + a.nivel + '</b>' + barra(a.xp, prox, 'xp') + '</span></div>';
  }

  // ----- Inicio -----
  function telaInicio() {
    return '<h1>' + TX('arena') + '</h1><p class="sub">' + TX('inicioSub') + '</p>' +
      '<p class="sub legenda-stats">' + esc(TX('legendaStats')) + '</p>' +
      D.progressao.iniciais.map(function (e) {
        return '<div class="card">' + desenho({ especie: e }, 52) + '<div class="corpo"><b>' + esc(E(e).nome) + '</b> · ' + nomeEl(E(e).elemento) + ' · ' + esc(E(e).papel) +
          statsHtml({ especie: e, nivel: 1 }) + '<div class="sub">' + esc(descEspecial(E(e).especial)) + '</div></div>' +
          '<div class="acoes"><button class="prim" data-a="inicial" data-e="' + e + '">' + TX('escolher') + '</button></div></div>';
      }).join('');
  }

  // ----- Casa -----
  function botaoCasa(k, m) {
    const cuidado = D.cuidado.acoes[k];
    const nome = k === 'dormir' && m.dormindo ? TX('acordar') : nomesAcao[k] || cuidado.nome;
    const desabilitado = cuidado && ((m.dormindo && k !== 'dormir') || (k === 'petisco' && save.petiscos <= 0));
    const alvo = cuidado ? 'cuidar" data-k="' + k : k === 'cenario' ? 'cenarios-casa' : 'ir" data-t="' +
      (k === 'lutar' ? 'preparar' : 'time') + (k === 'pingentes' ? '" data-pingentes="1' : '');
    return '<button class="acao ' + k + '" data-a="' + alvo + '"' + (desabilitado ? ' disabled' : '') + '>' +
      icone(k) + '<span class="rot">' + esc(nome) + '</span></button>';
  }
  function telaCasa() {
    const m = mascote(app.sel) || save.mascotes[0];
    app.sel = m.id;
    const c = J.condicao(D,m), efeito = app.reacao;
    const cena = D.cenarios.find(x => x.id === save.cenarioAtual) || D.cenarios[0];
    const necessidades = { fome:TX('fome'), humor:TX('humor'), energia:TX('energia'), higiene:TX('higiene') };
    const medidores = J.NECESSIDADES.map(k => {
      const valor = Math.floor(m.nec[k]);
      return '<div class="medidor ' + k + (valor < 30 ? ' baixa' : '') + '"><div>' + necessidades[k] + '<b>' + valor + '</b></div>' + '<div class="casas">' + [0,20,40,60,80].map(n => '<u class="' + (valor > n ? 'on' : '') + '"></u>').join('') + '</div>' + '</div>';
    }).join('');
    let h = '<div class="maquina">' + '<div class="hud">' + medidores + '</div><div class="aro">' +
      '<section class="visor casa-visor' + (m.dormindo ? ' noite' : '') + '" data-cenario="' + cena.id + '">' +
      '<div class="legenda-visor"><span>' + esc(cena.nome) + '</span><span>' + TX('nv') + ' ' + m.nivel + '</span></div>';
    const poses = {comer:'eat',petisco:'eat',banho:'happy',brincar:'happy',bolhas:'happy',dancar:'happy',truque:'attack',dormir:'happy'};
    h += '<div class="morador' + (!efeito && !m.dormindo ? ' passeia' : '') + (efeito ? ' anim-' + efeito : '') +
      '"><span class="chao" aria-hidden="true"></span>' + desenho(m,128,m.dormindo,poses[efeito] || 'walk') +
      (m.dormindo ? '<span class="efeito-casa zz" aria-hidden="true">Z z</span>' :
      efeito ? '<span class="efeito-casa fx-' + efeito + '">' + icone(efeito) + '</span>' : '') +
      '</div><div class="nome-casa"><b>' + esc(m.nome) + '</b><span>' + esc(m.dormindo ? TX('dormindo') : motor(c.rotulo)) + '</span></div></section></div>';
    if (save.mascotes.length > 1) {
      h += '<div class="chips">' + save.mascotes.map(x => '<button class="chip' + (x.id === m.id ? ' on' : '') +
        '" data-a="sel" data-id="' + x.id + '">' + desenho(x,28,x.dormindo) + esc(x.nome) + '</button>').join('') + '</div>';
    }
    const grupos = [
      ['cuidados',TX('gCuidar'),['comer','petisco','banho','dormir']],
      ['jogos',TX('gBrincar'),['brincar','bolhas','dancar','truque']],
      ['atalhos',TX('gMenu'),['time','cenario','pingentes','lutar']]
    ];
    h += '<div class="controles-casa">' + grupos.map(([classe,nome,ks]) =>
      '<section class="grupo ' + classe + '"><h2>' + nome + '</h2><div>' + ks.map(k => botaoCasa(k,m)).join('') +
      '</div></section>').join('') + '</div>';
    if (app.escolherCenario) {
      h += '<section class="escolher-cena"><h2>' + TX('cenario') + '</h2><div class="linha">' + D.cenarios.map((x, i) => {
        const lib = J.cenarioLiberado(D, save, x.id);
        return '<button data-a="cena-casa" data-v="' + x.id + '" class="' + (x.id === cena.id ? 'on' : '') +
          (lib ? '' : ' cena-trava') + '"' + (!lib ? ' disabled' : '') + '>' +
          (lib ? esc(x.nome) : '🔒 ' + esc(x.nome) + '<small>' + esc(TX('cenarioTrava', { ant: D.cenarios[i - 1].nome, amizade: x.amizade })) + '</small>') +
          '</button>';
      }).join('') + '</div></section>';
    }
    h += '<div class="resposta-casa' + (app.avisoOk ? ' boa' : '') + '" role="status">' +
      esc(app.aviso || (!c.podeLutar ? (m.dormindo ? TX('dormindoCasa') : motor(c.motivo)) : '')) + '</div></div>';
    if (DEV) {
      h += '<h2>' + TX('dev') + '</h2><div class="linha cheia"><button data-a="dev-h" data-h="1">' + TX('devPassar', { h: 1 }) + '</button><button data-a="dev-h" data-h="12">' + TX('devPassar', { h: 12 }) + '</button>' +
        '<button data-a="dev-estrelas">+100★</button><button class="perigo" data-a="dev-apagar">' + (app.confirmar === 'apagar' ? TX('devConfirmar') : TX('devApagar')) + '</button></div>';
    }
    return h;
  }

  // ----- Time -----
  function telaTime() {
    var h = '<h1>' + TX('meuTime', { n: save.mascotes.length, max: D.progressao.timeMax }) + '</h1>' +
      '<p class="sub legenda-stats">' + esc(TX('legendaStats')) + '</p>';
    save.mascotes.forEach(function (m) {
      var c = J.condicao(D, m), prox = M.xpParaProximo(D, m.nivel), livres = J.slotsLiberados(D, m);
      h += '<div class="card">' + desenho(m, 48, m.dormindo) + '<div class="corpo"><b>' + esc(m.nome) + '</b> · ' + TX('nv') + ' ' + m.nivel + ' · ' + nomeEl(E(m.especie).elemento) +
        ' · <span class="sub">' + esc(motor(c.rotulo)) + '</span>' + barra(m.xp, prox, 'xp') + statsHtml(m) +
        '<div class="sub">' + esc(descEspecial(E(m.especie).especial)) + '</div><div class="slots">';
      D.progressao.slotsPingente.forEach(function (nv, i) {
        if (i >= livres) { h += '<span class="trava">' + TX('espacoTrava', { i: (i + 1), nv: nv }) + '</span>'; return; }
        h += '<select data-a="pingente" data-id="' + m.id + '" data-slot="' + i + '"><option value="">' + TX('vazio') + '</option>' +
          save.pingentes.map(function (p) {
            var onde = J.ondeEsta(save, p.id);
            var txt = D.pingentes[p.tipo].nome + (onde && onde.mascote.id !== m.id ? TX('comQuem', { nome: onde.mascote.nome }) : '');
            return '<option value="' + p.id + '"' + (m.pingentes[i] === p.id ? ' selected' : '') + '>' + esc(txt) + '</option>';
          }).join('') + '</select>';
      });
      h += '</div>';
      if (app.editar === m.id) {
        h += '<div class="linha" style="margin-top:6px"><select data-campo="cor">' + D.personalizacao.cores.map(function (cor) {
          return '<option value="' + cor + '"' + (cor === m.cor ? ' selected' : '') + ' style="background:' + cor + '">' + cor + '</option>';
        }).join('') + '</select><select data-campo="padrao">' + D.personalizacao.padroes.map(function (p) {
          return '<option value="' + p + '"' + (p === m.padrao ? ' selected' : '') + '>' + textos.padrao(p) + '</option>';
        }).join('') + '</select><label class="cor-destaque">' + TX('destaque') + ' <select data-campo="destaque">' + ['#ffffff'].concat(D.personalizacao.cores).map(function (cor) {
          return '<option value="' + cor + '"' + (cor === m.destaque ? ' selected' : '') + '>' + cor + '</option>';
        }).join('') + '</select></label><button class="prim" data-a="visual-ok" data-id="' + m.id + '">' + TX('aplicar', { c: D.progressao.loja.cosmetico }) + '</button></div>';
      }
      h += '</div><div class="acoes"><button data-a="sel" data-id="' + m.id + '">' + TX('casa') + '</button>' +
        (save.mascotes.length > 1 ? '<button class="perigo" data-a="despedir" data-id="' + m.id + '">' + (app.confirmar === 'despedir-' + m.id ? TX('confirmar') : TX('despedir')) + '</button>' : '') +
        '</div></div>';
    });
    h += '<h2 id="mochila">' + TX('mochila', { n: save.pingentes.length }) + '</h2>';
    h += save.pingentes.length ? '<div class="mochila">' + save.pingentes.map(function (p) {
      var P = D.pingentes[p.tipo];
      return '<div class="rar-' + P.raridade + '">' + esc(P.nome) + ' <span class="sub">(' + esc(TX('rar_' + P.raridade)) + ': ' + esc(P.texto) + ')</span></div>';
    }).join('') + '</div>' : '<p class="sub">' + TX('mochilaVazia') + '</p>';

    h += '<h2>' + TX('adotar') + '</h2>';
    var lib = J.especiesLiberadas(D, save), tem = save.mascotes.map(function (m) { return m.especie; });
    Object.keys(D.especies).forEach(function (e) {
      if (tem.indexOf(e) >= 0) return;
      var ok = lib.indexOf(e) >= 0;
      h += '<div class="card">' + desenho({ especie: e }, 36) + '<div class="corpo"><b>' + esc(E(e).nome) + '</b> · ' + nomeEl(E(e).elemento) + ' · ' + esc(E(e).papel) +
        '<div class="sub">' + esc(descEspecial(E(e).especial)) + '</div></div><div class="acoes">' +
        (ok ? '<button class="prim" data-a="adotar" data-e="' + e + '">' + TX('adotar') + '</button>' : '<span class="trava">' + TX('amizadeTrava', { n: J.nivelParaLiberar(D, save, e) }) + '</span>') + '</div></div>';
    });
    h += '<h2>' + TX('loja') + '</h2><div class="linha"><button data-a="comprar-petisco">' + TX('comprarPetisco', { c: D.progressao.loja.petisco }) + '</button></div>';
    return h;
  }

  // ----- Preparar -----
  function telaPreparar() {
    var p = app.prep, max = p.modo === '2x2' ? 2 : 1 + D.luta.reservasMax;
    p.mascotes = p.mascotes.filter(function (id) { return mascote(id); }).slice(0, max);
    function bt(a, v, atual, txt) { return '<button data-a="' + a + '" data-v="' + v + '" class="' + (atual === v ? 'on' : '') + '">' + txt + '</button>'; }
    var h = '<h1>' + TX('prepTitulo') + '</h1>';
    h += '<div class="linha cheia">' + bt('p-modo', '1x1', p.modo, TX('modo1x1', { n: D.luta.reservasMax })) + bt('p-modo', '2x2', p.modo, '2x2') + '</div>';
    h += '<div class="linha cheia" style="margin-top:6px">' + bt('p-tipo', 'rapida', p.tipo, TX('lutaRapida')) + bt('p-tipo', 'trilha', p.tipo, TX('trilha')) + '</div>';
    h += '<div class="linha cheia" style="margin-top:6px">' + bt('p-dif', 'facil', p.dif, TX('facil')) + bt('p-dif', 'normal', p.dif, TX('normal')) + bt('p-dif', 'dificil', p.dif, TX('dificil')) + '</div>';
    if (p.tipo === 'trilha') {
      h += '<h2>' + TX('cenario') + '</h2>';
      D.cenarios.forEach(function (c, i) {
        var st = save.cenarios[c.id], lib = J.cenarioLiberado(D, save, c.id);
        var prox = Math.min(D.trilha.lutas, st.progresso + 1);
        h += '<div class="card' + (p.cenario === c.id ? ' sel' : '') + '" style="border-left:6px solid ' + c.cor + '"><div class="corpo"><b>' + esc(c.nome) + '</b> · ' +
          (st.completo ? TX('completo') : TX('lutaN', { a: prox, b: D.trilha.lutas }) + (prox >= D.trilha.lutas ? TX('chefeMaius') : '')) +
          '<div class="sub">' + TX('inimigosNivel', { n: J.nivelTrilha(D, c, prox) }) + ' · ' + c.especies.map(function (e) { return E(e).nome; }).join(', ') + '</div></div><div class="acoes">' +
          (lib ? '<button data-a="p-cen" data-v="' + c.id + '">' + (p.cenario === c.id ? TX('escolhido') : TX('escolher')) + '</button>'
               : '<span class="trava">' + TX('cenTravaPrep', { ant: esc(D.cenarios[i - 1].nome), amizade: c.amizade }) + '</span>') + '</div></div>';
      });
    }
    h += '<h2>' + TX('quemLuta', { n: p.mascotes.length, max: max }) + '</h2><p class="sub">' + TX(p.modo === '1x1' ? 'ordem1x1' : 'ordem2x2') + '</p>';
    save.mascotes.forEach(function (m) {
      var c = J.condicao(D, m), i = p.mascotes.indexOf(m.id);
      var mot = m.dormindo ? TX('dormindoAcao') : motor(c.motivo);
      h += '<div class="card' + (i >= 0 ? ' sel' : '') + '">' + desenho(m, 40, m.dormindo) + '<div class="corpo"><b>' + (i >= 0 ? (i + 1) + '. ' : '') + esc(m.nome) + '</b> · ' + TX('nv') + ' ' + m.nivel +
        '<div class="sub">' + esc(motor(c.rotulo)) + ' · ' + TX('energia') + ' ' + Math.floor(m.nec.energia) + (c.podeLutar ? '' : ' · ' + esc(mot)) + '</div></div>' +
        '<div class="acoes"><button data-a="p-masc" data-id="' + m.id + '"' + (c.podeLutar ? '' : ' disabled') + '>' + (i >= 0 ? TX('tirar') : TX('por')) + '</button></div></div>';
    });
    var pode = p.mascotes.length >= (p.modo === '2x2' ? 2 : 1);
    var motivoLutar = '';
    if (!pode) {
      if (p.modo === '2x2' && save.mascotes.length < 2) motivoLutar = TX('precisaDois2x2', { amizade: D.progressao.liberarIniciaisAmizade[0] });
      else if (p.modo === '2x2') motivoLutar = TX('escolhaDois2x2');
      else motivoLutar = TX('escolhaUm1x1');
    }
    h += '<button class="prim grande" data-a="lutar"' + (pode ? '' : ' disabled') + '>' + TX('lutarBt') + '</button>';
    if (motivoLutar) h += '<p class="sub motivo-lutar">' + esc(motivoLutar) + '</p>';
    h += '<p class="sub">' + TX('custoLuta', { e: D.cuidado.custoLuta.energia, f: D.cuidado.custoLuta.fome }) + '</p>';
    return h;
  }

  // ----- Luta -----
  // O motor resolve a jogada na hora; a tela mostra em cenas curtas (dados -> golpe -> queda).
  // app.vista guarda o que o jogador já viu (PV e quem está em campo) até a cena certa.
  var REDUZ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var TEMPO = { dados: 440, golpe: 680, critico: 1000, aviso: 700, cura: 600, caiu: 620, entra: 420 };
  var NOTAS = { queimadura: TX('n_queimadura'), enraizado: TX('n_enraizado'), lento: TX('n_lento'), ofuscado: TX('n_ofuscado'), roubo: TX('n_roubo'), defBuff: TX('n_defBuff'), imune: TX('n_imune') };
  var SIMBOLOS = {
    fogo: 'M12 2c1 5 6 7 6 13a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 1-10Z',
    agua: 'M12 2c-3 5-7 9-7 13a7 7 0 0014 0c0-4-4-8-7-13Z',
    planta: 'M4 20C3 9 9 4 21 3c0 12-5 18-14 15l6-8-9 10Z',
    terra: 'M2 20 9 6l4 7 2-3 7 10Z',
    luz: 'M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z',
    sombra: 'M20 15A9 9 0 119 3a8 8 0 0011 12Z'
  };
  function simbolo(el) {
    return '<span class="simbolo el-' + el + '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + (SIMBOLOS[el] || 'M12 4a8 8 0 100 16 8 8 0 000-16Z') + '"/></svg></span>';
  }
  function daCpu(id) { return id.charAt(1) === '1'; }

  function novaVista(L) {
    var pv = {};
    L.lados.forEach(function (lado) { lado.unidades.forEach(function (u) { pv[u.id] = u.pv; }); });
    app.vista = { pv: pv, caiu: {}, campo: L.lados.map(function (lado) { return lado.ativos.slice(); }) };
    app.cena = null; app.cenas = []; app.ultima = null; app.eventosVistos = 0;
    app.rolaSo = null; app.semDados = false; app.rolVista = null; app.divergencias = 0;
  }
  function lerEventos(L) {
    var cenas = [], golpe = null, inicio = app.eventosVistos;
    L.eventos.slice(inicio).forEach(function (e, i) {
      var c = null;
      if (e.tipo === 'rolagem') {
        c = golpe = { tipo: 'golpe', ator: e.unidade, alvo: e.alvo, dano: e.dano, cura: e.cura, r: Object.assign({}, e.rolagem), notas: [], reacao: null, rolaSo: app.rolaSo, semDados: app.semDados };
        app.rolaSo = null; app.semDados = false;
      } else if (e.tipo === 'contra') c = golpe = { tipo: 'contra', ator: e.unidade, alvo: e.alvo, dano: e.dano, notas: [], reacao: null };
      else if (e.tipo === 'efeito') {
        if (e.efeito === 'reacao' && golpe) golpe.reacao = e.unidade;
        else if (golpe && NOTAS[e.efeito]) golpe.notas.push(NOTAS[e.efeito]);
      } else if (e.tipo === 'queimadura') c = { tipo: 'queimadura', alvo: e.unidade, dano: e.valor };
      else if (e.tipo === 'cura') { if (e.valor > 0) c = { tipo: 'cura', alvo: e.unidade, cura: e.valor }; }
      else if (e.tipo === 'defender') c = { tipo: 'defender', ator: e.unidade, dado: [].concat(e.dados)[0], contra: e.contra };
      else if (e.tipo === 'especial') { if (daCpu(e.unidade)) c = { tipo: 'aviso', ator: e.unidade, texto: D.especiais[Lt.unid(L, e.unidade).especial].nome + '!' }; }
      else if (e.tipo === 'muralha') c = { tipo: 'aviso', ator: e.unidade, texto: TX('muralhaAviso'), sub: TX('muralhaSub') };
      else if (e.tipo === 'enraizado') c = { tipo: 'aviso', ator: e.unidade, texto: TX('perdeuVez'), sub: TX('estavaRaiz') };
      else if (e.tipo === 'caiu') c = { tipo: 'caiu', alvo: e.unidade };
      else if (e.tipo === 'entrou') c = { tipo: 'entra', ator: e.unidade };
      else if (e.tipo === 'trocar') c = { tipo: 'entra', ator: e.entrou };
      if (c) { c.ate = inicio + i + 1; cenas.push(c); }
    });
    app.eventosVistos = L.eventos.length;
    return cenas;
  }
  function aplicarCena(c) {
    var v = app.vista;
    if (c.dano != null || c.cura != null) {
      c.antes = v.pv[c.alvo];
      v.pv[c.alvo] = Math.max(0, Math.min(Lt.unid(app.luta, c.alvo).pvMax, c.antes - (c.dano || 0) + (c.cura || 0)));
    }
    if (c.tipo === 'caiu') v.caiu[c.alvo] = true;
    if (c.tipo === 'entra') v.campo[daCpu(c.ator) ? 1 : 0] = [c.ator];
    if (['golpe', 'contra', 'defender', 'queimadura', 'aviso'].indexOf(c.tipo) >= 0) app.ultima = c;
  }
  function duracao(c) {
    var critico = c.r && c.r.faixa === 'critico' && c.dano;
    var t = c.fase === 'dados' ? TEMPO.dados : c.tipo === 'defender' ? TEMPO.aviso : critico ? TEMPO.critico : TEMPO[c.tipo] || TEMPO.golpe;
    return REDUZ.matches ? Math.max(t, 850) : t; // sem animação, sobra tempo para ler
  }
  // Fim da fila de cenas: confere se o que foi mostrado bate com o motor
  function sincronizar(L) {
    var v = app.vista;
    L.lados.forEach(function (lado, s) {
      lado.unidades.forEach(function (u) { if (v.pv[u.id] !== u.pv) { app.divergencias++; v.pv[u.id] = u.pv; } });
      if (L.modo === '1x1' && lado.ativos.length && v.campo[s][0] !== lado.ativos[0]) { app.divergencias++; v.campo[s] = lado.ativos.slice(); }
    });
  }

  function tagsHtml(L, u) {
    var t = '', ef = u.ef;
    if (u.chefe) t += '<span class="tag mur">' + TX('tChefe') + '</span>';
    var vez = !app.cena && Lt.vezDoJogador(L);
    if (vez && u.lado !== vez.lado && u.pv > 0) {
      var me = M.multElemento(D, vez.elemento, u.elemento), txm = String(me).replace('.', TX('dec'));
      t += me > 1 ? '<span class="tag elem-forte">' + TX('tForte', { m: txm }) + '</span>' : me < 1 ? '<span class="tag elem-fraco">' + TX('tFraco', { m: txm }) + '</span>' : app.alvoDe ? '<span class="tag elem-neutro">' + TX('tNeutro') + '</span>' : '';
    }
    if (ef.queimadura > 0) t += '<span class="tag queima">' + TX('tQueima', { n: ef.queimadura }) + '</span>';
    if (ef.enraizado) t += '<span class="tag preso">' + TX('tPreso') + '</span>';
    if (ef.lento > 0) t += '<span class="tag">' + TX('tLento') + '</span>';
    if (ef.defBuff > 0) t += '<span class="tag def">' + TX('tDef') + '</span>';
    if (ef.precMenos > 0) t += '<span class="tag">' + TX('tMira') + '</span>';
    if (ef.defendendo) t += '<span class="tag def">' + TX('tDefesa') + '</span>';
    if (ef.contra) t += '<span class="tag contra">' + TX('tContra') + '</span>';
    var m = L.lados[u.lado].muralha;
    if (m.turnos > 0) t += '<span class="tag mur">' + TX('tMuralha', { n: m.turnos }) + '</span>';
    return t;
  }
  // Número que sobe do mascote: dano, cura ou erro
  function numeroHtml(c, id) {
    if (!c || c.alvo !== id) return '';
    if (c.cura != null) return '<span class="num cura">+' + c.cura + '</span>';
    if (c.dano == null) return '';
    if (!c.dano) return '<span class="num erro">' + TX('errou') + '</span>';
    var f = c.r ? c.r.faixa : 'acerto';
    return '<span class="num dano ' + f + '">' + (f === 'critico' ? '<small>' + TX('critico') + '</small>' : '') + '−' + c.dano + '</span>';
  }
  function unidHtml(L, id, alvos) {
    var u = Lt.unid(L, id), v = app.vista, c = app.cena && app.cena.fase === 'golpe' ? app.cena : null;
    var pv = v.pv[id], ko = !!v.caiu[id];
    var ehAlvo = alvos && alvos.indexOf(id) >= 0, ehAtor = c && c.ator === id, apanha = c && c.alvo === id;
    var critico = c && c.dano && c.r && c.r.faixa === 'critico';
    var pose = 'idle', gesto = '';
    if (ko) { pose = 'faint'; gesto = apanha && c.tipo === 'caiu' ? 'cai' : 'caido'; }
    else if (apanha && c.cura != null) pose = 'happy';
    else if (apanha && c.dano) { pose = 'hit'; gesto = 'apanha' + (critico ? ' forte-golpe' : ''); }
    else if (apanha && c.tipo === 'golpe') gesto = 'desvia';
    else if (ehAtor && (c.tipo === 'golpe' || c.tipo === 'contra')) { pose = c.cura != null ? 'happy' : 'attack'; gesto = c.cura != null ? '' : 'bate' + (critico ? ' forte-golpe' : ''); }
    else if (ehAtor && c.tipo === 'entra') gesto = 'entra';
    else if (ehAtor) pose = 'happy';
    var emAcao = !ko && (app.cena ? app.cena.ator === id : L.vez === id);
    var p = 100 * pv / u.pvMax, de = apanha && c.antes != null ? 100 * c.antes / u.pvMax : p;
    var tag = ehAlvo ? 'button' : 'div';
    return '<' + tag + (ehAlvo ? ' type="button" data-a="alvo" data-id="' + id + '" aria-label="' + TX('ariaAlvo', { nome: esc(textos.nome(u.nome)), el: esc(nomeEl(u.elemento)), pv: pv, max: u.pvMax }) + '"' : '') +
      ' class="unid' + (emAcao ? ' vez' : '') + (ehAlvo ? ' alvo' : '') + (ko ? ' ko' : '') + '" data-unid="' + id + '">' +
      '<span class="placa"><span class="linha-nome">' + simbolo(u.elemento) + '<b class="nome">' + esc(textos.nome(u.nome)) + '</b><span class="nv">' + TX('nv') + ' ' + u.nivel + '</span></span>' +
      '<span class="vida"><span class="barra ' + (p < 30 ? 'baixa' : p < 60 ? 'media' : '') + '"><i style="--de:' + de + '%;width:' + p + '%"></i></span><em>' + pv + '<small>/' + u.pvMax + '</small></em></span>' +
      '<span class="recursos"><span class="nome-el">' + esc(nomeEl(u.elemento)) + '</span><span class="energia" role="img" aria-label="' + TX('ariaEnergia', { n: u.energia }) + '">⚡' + u.energia +
      '</span><span class="foco" role="img" aria-label="' + TX('ariaFoco', { n: u.foco }) + '">' + '◆'.repeat(u.foco) + '◇'.repeat(Math.max(0, u.focoMax - u.foco)) + '</span></span></span>' +
      '<span class="chao-luta"><span class="lutador ' + gesto + '"><span class="sombra" aria-hidden="true"></span>' +
      desenho({ especie: u.especie }, 72, false, pose, u.lado === 1) + '</span>' + numeroHtml(c, id) +
      '<span class="tags">' + (ko ? '<span class="tag">' + TX('tCaiu') + '</span>' : tagsHtml(L, u)) + '</span></span></' + tag + '>';
  }
  function ladoHtml(L, s, alvos) {
    // No 2x2 cada mascote fica sempre no mesmo lugar, mesmo depois de cair
    var campo = app.vista.campo[s], lado = L.lados[s];
    var h = '<div class="lado' + (L.modo === '1x1' ? ' um' : '') + '">' + campo.map(function (id) { return unidHtml(L, id, alvos); }).join('') + '</div>';
    if (L.modo === '1x1' && lado.unidades.length > 1) {
      h += '<div class="reservas" aria-label="' + TX('ariaReservas') + '">' + lado.unidades.filter(function (u) { return campo.indexOf(u.id) < 0; }).map(function (u) {
        var pv = app.vista.pv[u.id];
        return '<span class="reserva' + (pv <= 0 ? ' ko' : '') + '">' + desenho({ especie: u.especie }, 26) + '<span>' + pv + '/' + u.pvMax + '</span></span>';
      }).join('') + '</div>';
    }
    return h;
  }
  function dado(valor, novo) {
    const pontos = [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][valor] || [];
    return '<div class="dado' + (novo ? ' rola' : '') + '" role="img" aria-label="' + TX('ariaDado', { n: valor }) + '">' +
      Array.from({length:9},(_,i)=>'<i class="' + (pontos.includes(i) ? 'ponto' : '') + '"></i>').join('') + '</div>';
  }
  // Faixa estreita entre os dois times: nunca fica em cima de um mascote
  function mesaHtml(L) {
    function caixa(dados, titulo, meio, sub, classe) {
      return '<div class="mesa ' + (classe || '') + '">' + (dados ? '<div class="dados">' + dados + '</div>' : '') + '<div class="mesa-txt"><div class="sub">' + titulo + '</div><div class="faixa">' + meio + '</div>' + (sub ? '<div class="sub soma">' + sub + '</div>' : '') + '</div></div>';
    }
    function nome(id) { return esc(textos.nome(Lt.unid(L, id).nome)); }
    function conta(r) { return !r.mod ? TX('soma', { t: r.total }) : TX('dadosConta', { s: r.soma }) + (r.mod > 0 ? TX('bonus', { m: r.mod }) : ' − ' + -r.mod) + ' = ' + r.total; }
    if (!app.cena && L.fase === 'decidir') {
      var q = L.ultimaRolagem, chave = L.eventos.length + '|' + q.d1 + '|' + q.d2 + '|' + !!q.rerolou, nova = chave !== app.rolVista, so = app.rolaSo;
      app.rolVista = chave; app.rolaSo = null;
      return caixa(dado(q.d1, nova && so !== 1) + dado(q.d2, nova && so !== 0), nome(q.unidade) + ' → ' + nome(q.alvo), esc(textos.faixa(q)), conta(q), q.faixa);
    }
    // caiu / entra / cura não têm texto próprio: mantém o último golpe na faixa
    var c = app.cena && ['caiu', 'entra', 'cura'].indexOf(app.cena.tipo) < 0 ? app.cena : app.ultima;
    if (!c) return caixa(dado(3) + dado(5), TX('rodadaN', { n: Math.max(1, L.rodada) }), TX('comece'), '', 'espera');
    if (c.r) {
      var r = c.r, rolando = c === app.cena && c.fase === 'dados';
      var ds = dado(r.d1, rolando && c.rolaSo !== 1) + dado(r.d2, rolando && c.rolaSo !== 0);
      var quem = nome(c.ator) + ' → ' + nome(c.alvo);
      if (rolando) return caixa(ds, quem, TX('rolando'), '', 'rolando');
      var fim = c.reacao ? '<b class="selo-reacao">' + TX('reacaoDe', { nome: nome(c.reacao) }) + ' +' + D.luta.reacaoVantagem.energia + '⚡ +' + D.luta.reacaoVantagem.foco + '◆</b>' : conta(r) + (c.notas.length ? ' · ' + esc(c.notas[0]) : '');
      return caixa(ds, quem, esc(textos.faixa(r)) + (r.dupla ? TX('dupla') : '') + (c.cura != null ? ' +' + c.cura : c.dano ? ' −' + c.dano : ''), fim, r.faixa);
    }
    if (c.tipo === 'defender') return caixa(dado(c.dado, c === app.cena), nome(c.ator), c.contra ? TX('contraPronto') : TX('defendendo'), '', 'acerto');
    if (c.tipo === 'contra') return caixa('', nome(c.ator) + ' → ' + nome(c.alvo), TX('contraAtk', { d: c.dano }), '', 'forte');
    if (c.tipo === 'queimadura') return caixa('', nome(c.alvo), TX('queimaduraD', { d: c.dano }), '', 'raspao');
    return caixa('', nome(c.ator), esc(c.texto), c.sub ? esc(c.sub) : '', 'acerto');
  }

  // ----- Primeira luta guiada: uma dica por vez, só na primeira luta -----
  function precisaGuia() { return !save.guiaLuta && !(save.vitorias + save.derrotas); }
  function guiaVista() { if (!save.guiaLuta) { save.guiaLuta = true; gravar(); } }
  function chaveGuia(L, u) {
    if (L.fase === 'rolar' || L.fase === 'decidir') return L.fase;
    if (L.fase !== 'acao' || app.trocando) return '';
    if (app.alvoDe) return 'alvo';
    return app.guia.vistos.acao && Lt.opcoes(L, u).especial.pode ? 'especial' : 'acao';
  }
  function guiaHtml(L, u) {
    if (!app.guia) return '';
    var k = chaveGuia(L, u);
    app.guia.agora = k && !app.guia.vistos[k] ? k : '';
    if (!app.guia.agora) return '';
    var txt = TX('g_' + k);
    return '<div class="guia" role="status"><span>' + txt + '</span><button data-a="pular-guia">' + TX('pularGuia') + '</button></div>';
  }
  function guiaFeito(k) {
    if (!app.guia) return;
    var v = app.guia.vistos;
    v[k] = true;
    if (v.rolar) { app.guia.primeira = false; app.guia.volta = null; guiaVista(); }
    if (v.rolar && v.acao && v.especial) app.guia = null;
  }

  function painelHtml(L) {
    function painel(classe, conteudo) { return '<div class="painel painel-luta ' + classe + '">' + conteudo + '</div>'; }
    if (app.cena) {
      return '<button type="button" class="painel painel-luta pular" data-a="pular"><b>' + (app.cena.ator && daCpu(app.cena.ator) ? TX('vezCpu') : TX('lutando')) + '</b><span class="sub">' + TX('acelerar') + '</span></button>';
    }
    if (L.fim) {
      var txt = L.fim.vencedor === 0 ? '<span class="vit">' + TX('vitoria') + '</span>' : L.fim.vencedor === 1 ? '<span class="der">' + TX('derrota') + '</span>' : TX('empate');
      return painel('fim', '<div class="grande-txt">' + txt + '</div><button class="prim grande" data-a="ver-resultado">' + TX('continuar') + '</button>');
    }
    if (L.fase === 'substituir' && L.substituir === 0) {
      return painel('', '<b>' + TX('caiuQuem') + '</b><div class="botoes">' + Lt.reservas(L, 0).map(function (u) {
        return '<button data-a="substituir" data-id="' + u.id + '">' + TX('nomePv', { nome: esc(textos.nome(u.nome)), pv: u.pv }) + '</button>';
      }).join('') + '</div>');
    }
    var u = Lt.vezDoJogador(L);
    if (!u) return painel('', '');
    // a dica entra no lugar do título, para a cena não mudar de tamanho
    var dica = guiaHtml(L, u), k = dica ? 'dica-' + app.guia.agora : '';
    if (L.fase === 'acao') {
      if (app.alvoDe) {
        return painel(k, (dica || '<b>' + TX('tocaAlvo', { golpe: (app.alvoDe.tipo === 'atacar' ? TX('atacar') : esc(D.especiais[u.especial].nome)) }) + '</b>') + '<div class="botoes"><button class="largo" data-a="cancelar-alvo">' + TX('voltar') + '</button></div>');
      }
      var op = Lt.opcoes(L, u), es = op.especial;
      if (app.trocando) {
        return painel('', '<b>' + TX('quemEntra', { nome: esc(textos.nome(u.nome)) }) + '</b><div class="botoes">' + op.trocar.map(function (id) { return '<button data-a="trocar" data-id="' + id + '">' + esc(textos.nome(Lt.unid(L, id).nome)) + '</button>'; }).join('') +
          '<button data-a="acao" data-t="trocar">' + TX('voltar') + '</button></div>');
      }
      return painel(k, (dica || '<b>' + TX('vezDe', { nome: esc(textos.nome(u.nome)) }) + '</b>') + '<div class="botoes">' +
        '<button class="prim bt-atacar' + (op.trocar.length ? '' : ' largo') + '" data-a="acao" data-t="atacar">' + TX('atacar') + '<small>' + TX('rola2') + '</small></button>' +
        '<button class="bt-especial" data-a="acao" data-t="especial"' + (es.pode ? '' : ' disabled') + '>' + esc(es.nome) + '<small>' + esc(motor(es.motivo) || TX('custoEsp', { c: es.custo })) + '</small></button>' +
        '<button class="bt-defender" data-a="acao" data-t="defender">' + TX('defender') + '<small>' + TX('defenderSub', { p: pct(D.luta.defender) }) + '</small></button>' +
        (op.trocar.length ? '<button data-a="acao" data-t="trocar">' + TX('trocar') + '<small>' + TX('trocarSub') + '</small></button>' : '') + '</div>');
    }
    if (L.fase === 'rolar') {
      var p = L.pendente;
      return painel(k, (dica || '<b>' + TX('golpeEm', { golpe: esc(motor(p.nome)), alvo: esc(textos.nome(Lt.unid(L, p.alvos[p.i]).nome)) }) + '</b>') + '<button class="prim grande bt-rolar" data-a="rolar">' + TX('rolarDados') + '</button>');
    }
    if (L.fase === 'decidir') {
      var r = L.ultimaRolagem;
      return painel(k, (dica || '<b>' + TX('saiu', { nome: esc(textos.faixa(r)) }) + '</b>') + '<div class="botoes"><button class="prim largo" data-a="aceitar">' + TX('aceitar') + '</button>' +
        '<button data-a="foco" data-i="0">' + TX('trocarO', { d: r.d1 }) + '<small>' + TX('gasta1') + '</small></button><button data-a="foco" data-i="1">' + TX('trocarO', { d: r.d2 }) + '<small>' + TX('gasta1') + '</small></button></div>');
    }
    return painel('', '');
  }
  function telaLuta() {
    var L = app.luta, ctx = app.ctx, c = app.cena && app.cena.fase === 'golpe' ? app.cena : null;
    var cen = D.cenarios.find(function (x) { return x.id === ctx.cenario; });
    var alvos = !app.cena && L.fase === 'acao' && app.alvoDe ? app.alvoDe.alvos : null;
    var tremor = !c || !c.dano || c.tipo === 'queimadura' || (c.r && c.r.faixa === 'raspao') ? '' : c.r && c.r.faixa === 'critico' ? ' treme-critico' : ' treme';
    var h = '<div class="maquina batalha"><header class="topo-luta"><div><b>' + esc(cen.nome) + ' · ' + ctx.modo + (ctx.chefe ? TX('topoChefe') : '') + '</b><small>' +
      (ctx.tipo === 'trilha' ? TX('topoLuta', { a: ctx.lutaTrilha, b: D.trilha.lutas }) : '') + (app.retomada ? TX('lutaRetomada') : TX('cpuDif', { dif: { facil: TX('facil'), normal: TX('normal'), dificil: TX('dificil') }[ctx.dificuldade] })) + TX('topoRodada', { a: Math.max(1, L.rodada), b: L.limite }) + '</small></div>' +
      '<button class="discreto bt-som" data-a="som" aria-pressed="' + (save.som !== false) + '" aria-label="' + TX('som') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9Z' + (save.som === false ? 'M17 9l5 6m0-6l-5 6' : 'M17 9a4 4 0 010 6M19 6a8 8 0 010 12') + '"/></svg></button>' +
      (L.fim ? '' : '<button class="' + (app.confirmar === 'desistir' ? 'perigo' : 'discreto') + '" data-a="desistir">' + (app.confirmar === 'desistir' ? TX('desistirMesmo') : TX('desistir')) + '</button>') + '</header>';
    h += '<div class="arena visor' + tremor + '" data-modo="' + ctx.modo + '" data-cenario="' + cen.id + '">' +
      '<section class="equipe inimigos" aria-label="' + TX('rivais') + '">' + ladoHtml(L,1,alvos) + '</section>' +
      mesaHtml(L) + '<section class="equipe aliados" aria-label="' + TX('seuTime') + '">' + ladoHtml(L,0,alvos) + '</section></div>';
    h += painelHtml(L);
    var evs = L.eventos.slice(0, app.cena ? app.cena.ate - (app.cena.fase === 'dados' ? 1 : 0) : undefined).slice(-60);
    h += '<details class="historico"' + (app.historico ? ' open' : '') + '><summary>' + TX('historico') + '</summary><div class="log">' + evs.map(function (e) {
      return '<div class="' + (e.tipo === 'rodada' ? 'rod' : e.rodada === L.rodada ? 'novo' : '') + '">' + esc(motor(e.texto)) + '</div>';
    }).join('') + '</div></details></div>';
    return h;
  }

  // ----- Resultado -----
  function telaResultado() {
    var r = app.resultado, ctx = app.ctx, time = ctx.mascotes.map(function (id) { return mascote(id); }).filter(Boolean);
    var h = '<div class="maquina resultado-maquina">' + marca('ARENA',TX('resultado')) +
      '<div class="visor fim-visor resultado" data-cenario="' + ctx.cenario + '">' +
      time.map(m => desenho(m,84,false,r.venceu ? 'happy' : 'idle')).join('') +
      '<div class="grande-txt ' + (r.venceu ? 'vit">' + TX('vitoria') : 'der">' + (r.empate ? TX('empate') : TX('derrota'))) + '</div></div>';
    h += '<div class="painel">';
    r.mascotes.forEach(function (x) {
      h += '<p>' + TX('resXp', { nome: esc(x.nome), xp: x.xp }) + (x.subiu ? ' · <b>' + TX('resSubiu', { n: x.para }) + '</b>' : '') + '</p>';
    });
    h += '<p>' + TX('resEstrelas', { e: r.estrelas }) + '</p>';
    if (r.pingentes.length) h += '<p>' + TX('resPingentes') + r.pingentes.map(function (p) { return '<span class="rar-' + D.pingentes[p.tipo].raridade + '">' + esc(D.pingentes[p.tipo].nome) + '</span>'; }).join(', ') + '</p>';
    if (r.trilha) h += '<p>' + TX('resTrilha', { a: r.trilha.progresso, b: D.trilha.lutas }) + '</p>';
    if (r.cenarioLiberado) h += '<p><b>' + TX('resCenario', { nome: esc(D.cenarios.find(function (c) { return c.id === r.cenarioLiberado; }).nome) }) + '</b></p>';
    h += '<p class="sub">' + esc(txtAmizade(r.amizade)) + '</p></div>';
    // Lutar de novo: mesmo modo, tipo, dificuldade, cenário e time (na mesma ordem)
    var parado = time.length < ctx.mascotes.length ? TX('timeMudou') : '';
    time.forEach(function (m) { var c = J.condicao(D, m); if (!parado && !c.podeLutar) parado = m.nome + ' ' + (m.dormindo ? TX('dormindoAcao') : motor(c.motivo)); });
    h += '<button class="prim grande de-novo" data-a="de-novo"' + (parado ? ' disabled' : '') + '>' + TX('deNovo') + '<small>' +
      esc(parado || ctx.modo + ' · ' + time.map(function (m) { return m.nome; }).join(TX('e'))) + '</small></button>' +
      '<div class="linha cheia fim-botoes"><button data-a="ir" data-t="preparar">' + TX('mudarLuta') + '</button><button data-a="ir" data-t="casa">' + TX('casa') + '</button></div></div>';
    return h;
  }

  // ---------- luta: passo a passo ----------
  function pararTimer() { if (app.timer) { clearTimeout(app.timer); app.timer = null; } }
  function apresentar() {
    app.cenas = app.cenas.concat(lerEventos(app.luta));
    avancarCena();
  }
  function avancarCena() {
    pararTimer();
    var L = app.luta, c = app.cena, veioDeCena = !!c;
    if (!L) return;
    if (c && c.fase === 'dados') { c.fase = 'golpe'; aplicarCena(c); }
    else {
      c = app.cena = app.cenas.shift() || null;
      if (c) {
        c.fase = c.r && !c.semDados && !REDUZ.matches ? 'dados' : 'golpe';
        if (c.fase === 'golpe') aplicarCena(c);
      }
    }
    if (c) { sonorizar(c); render(); app.timer = setTimeout(function () { seguro(avancarCena); }, duracao(c)); return; }
    sincronizar(L);
    var u = Lt.vezDoJogador(L);
    if (!L.fim && !u && !(L.fase === 'substituir' && L.substituir === 0)) { Lt.avancar(L, { umaVez: true }); gravarLuta(); return apresentar(); }
    // primeira luta: o ataque já vem escolhido, para o primeiro toque ser nos dados
    if (app.guia && app.guia.primeira && u && L.fase === 'acao') {
      var op = Lt.opcoes(L, u).atacar;
      if (op.length === 1) { Lt.jogadorAcao(L, { tipo: 'atacar', alvo: op[0] }); gravarLuta(); }
    }
    if (veioDeCena) app.painelEm = Date.now();
    if (L.fim) som.tocar(L.fim.vencedor === 0 ? 'vitoria' : 'derrota');
    render();
  }
  // O som sai junto com o contato do golpe na tela
  function sonorizar(c) {
    var contato = REDUZ.matches ? 0 : 0.2;
    if (c.fase === 'dados') return som.tocar('dados');
    if (c.tipo === 'golpe' || c.tipo === 'contra') {
      if (c.cura != null) return som.tocar('cura');
      return som.tocar(!c.dano ? 'erro' : c.r ? c.r.faixa : 'acerto', contato);
    }
    var nomes = { queimadura: 'raspao', cura: 'cura', defender: 'defesa', caiu: 'caiu', entra: 'defesa', aviso: 'defesa' };
    som.tocar(nomes[c.tipo]);
  }
  // Monta e abre a luta. volta = save em texto, para desfazer se pular a primeira luta antes de rolar.
  function abrirLuta(cfg, volta) {
    var r = J.montarLuta(D, save, cfg, Date.now());
    if (r.erro) { aviso(r.erro.endsWith('está dormindo') ? r.erro.replace(/está dormindo$/, TX('dormindoAcao')) : motor(r.erro)); return false; }
    app.luta = r.luta; app.ctx = r.contexto; app.alvoDe = null; app.trocando = false; app.confirmar = null; app.historico = false; app.resultado = null;
    app.guia = precisaGuia() ? { vistos: {}, primeira: cfg.modo !== '2x2', agora: '', volta: volta || null } : null;
    novaVista(app.luta);
    // deixa as poses prontas para o primeiro golpe não piscar
    r.luta.lados.forEach(function (lado) { lado.unidades.forEach(function (u) { arte.preparar(u.especie, ['idle', 'attack', 'hit', 'happy', 'faint']); }); });
    app.tela = 'luta'; app.retomada = false; aviso(''); window.scrollTo(0,0);
    gravarLuta();
    apresentar();
    return true;
  }
  // Recarregou no meio da luta: volta ao mesmo turno. O golpe que estava na tela já conta como mostrado.
  function retomarLuta() {
    var r = J.retomarLuta(D, save);
    if (!r) return false;
    if (r.erro) { gravar(); app.tela = 'casa'; aviso(TX('lutaPerdida')); return false; }
    var L = app.luta = r.luta;
    app.ctx = r.contexto; app.guia = r.guia; app.retomada = true;
    novaVista(L);
    app.eventosVistos = L.eventos.length;
    L.lados.forEach(function (lado, s) {
      lado.unidades.forEach(function (u) { if (u.pv <= 0) app.vista.caiu[u.id] = true; });
      if (L.modo === '2x2') app.vista.campo[s] = lado.unidades.map(function (u) { return u.id; });
      else if (!lado.ativos.length) { // o mascote caiu e ninguém entrou ainda: continua mostrando quem caiu
        var q = L.eventos.filter(function (e) { return e.tipo === 'caiu' && +e.unidade.charAt(1) === s; }).pop();
        app.vista.campo[s] = [q ? q.unidade : lado.unidades[0].id];
      }
      lado.unidades.forEach(function (u) { arte.preparar(u.especie, ['idle', 'attack', 'hit', 'happy', 'faint']); });
    });
    app.tela = 'luta';
    return true;
  }
  // Primeira luta: CPU Fácil e um rival que não deixa a luta arrastada. Só escolhe a semente; as regras são as mesmas.
  var RIVAL_GUIA = { brasa: 'broto', gota: 'brasa', broto: 'broto' };
  function primeiraLuta(m) {
    var cfg = { modo: '1x1', tipo: 'rapida', dificuldade: 'facil', mascotes: [m.id], cenario: D.cenarios[0].id }, volta = JSON.stringify(save), base = Date.now() % 1000000;
    for (var i = 1; i <= 80; i++) {
      var r = J.montarLuta(D, JSON.parse(volta), Object.assign({}, cfg, { semente: base + i }), Date.now());
      if (r.erro) return false;
      if (r.luta.lados[1].unidades[0].especie === RIVAL_GUIA[m.especie]) { cfg.semente = base + i; break; }
    }
    app.prep.mascotes = [m.id]; app.prep.modo = '1x1';
    return abrirLuta(cfg, volta);
  }
  function seguro(f) {
    try { f(); } catch (e) { aviso(TX('erro', { msg: e.message })); render(); if (window.console) console.error(e); }
  }

  // ---------- acoes ----------
  var acoes = {
    ir: function (el) {
      pararTimer(); app.tela = el.dataset.t; app.confirmar = null; app.editar = null; app.escolherCenario = false; aviso('');
      if (app.tela === 'preparar') app.prep.cenario = save.cenarioAtual;
      cuidado(); gravar();
      if (el.dataset.pingentes) requestAnimationFrame(() => document.getElementById('mochila')?.scrollIntoView());
      else window.scrollTo(0,0);
    },
    'cenarios-casa': function () { app.escolherCenario = !app.escolherCenario; },
    'cena-casa': function (el) {
      const id = el.dataset.v;
      if (!J.cenarioLiberado(D,save,id)) return;
      save.cenarioAtual = id; app.prep.cenario = id; app.escolherCenario = false; gravar();
    },
    inicial: function (el) {
      var r = J.escolherInicial(D, save, el.dataset.e, Date.now());
      if (r.erro) return aviso(motor(r.erro));
      app.sel = r.mascote.id; app.tela = 'casa'; gravar();
      if (precisaGuia() && primeiraLuta(r.mascote)) return 'sem-render';
      aviso(TX('bemVindo', { nome: r.mascote.nome }), true);
    },
    sel: function (el) { if (app.tela !== 'casa') aviso(''); app.sel = el.dataset.id; save.atual = app.sel; app.tela = 'casa'; gravar(); },
    cuidar: function (el) {
      var r = J.cuidar(D, save, app.sel, el.dataset.k, Date.now());
      if (r.erro) return aviso(motor(r.erro));
      gravar();
      clearTimeout(app.reacaoTimer);
      app.reacao = el.dataset.k;
      app.reacaoTimer = setTimeout(() => { app.reacao = null; if (app.tela === 'casa') render(); }, 1450);
      aviso(D.cuidado.acoes[el.dataset.k].nome + (el.dataset.k === 'dormir' ? (r.dormindo ? TX('cuidarDormindo') : TX('cuidarAcordou')) : '') + '. ' + txtAmizade(r.amizade), true);
    },
    adotar: function (el) {
      var r = J.adotar(D, save, el.dataset.e, Date.now());
      if (r.erro) return aviso(motor(r.erro));
      gravar(); aviso(TX('entrouTime', { nome: r.mascote.nome }), true);
    },
    despedir: function (el) {
      var k = 'despedir-' + el.dataset.id;
      if (app.confirmar !== k) { app.confirmar = k; return aviso(TX('despedirConf')); }
      app.confirmar = null;
      var r = J.despedir(D, save, el.dataset.id);
      if (r.erro) return aviso(motor(r.erro));
      if (app.sel === el.dataset.id) app.sel = save.atual;
      gravar(); aviso(TX('despedida'), true);
    },
    visual: function (el) { app.editar = app.editar === el.dataset.id ? null : el.dataset.id; },
    'visual-ok': function (el) {
      var card = el.closest('.card');
      var r = J.personalizar(D, save, el.dataset.id, { cor: card.querySelector('[data-campo=cor]').value, padrao: card.querySelector('[data-campo=padrao]').value, destaque: card.querySelector('[data-campo=destaque]').value });
      if (r.erro) return aviso(motor(r.erro));
      app.editar = null; gravar(); aviso(TX('visualOk'), true);
    },
    'comprar-petisco': function () { var r = J.comprarPetisco(D, save); if (r.erro) return aviso(motor(r.erro)); gravar(); aviso(TX('maisPetisco'), true); },
    'p-modo': function (el) { app.prep.modo = el.dataset.v; },
    'p-tipo': function (el) { app.prep.tipo = el.dataset.v; },
    'p-dif': function (el) { app.prep.dif = el.dataset.v; },
    'p-cen': function (el) { app.prep.cenario = el.dataset.v; save.cenarioAtual = el.dataset.v; gravar(); },
    'p-masc': function (el) {
      var p = app.prep, id = el.dataset.id, i = p.mascotes.indexOf(id), max = p.modo === '2x2' ? 2 : 1 + D.luta.reservasMax;
      if (i >= 0) p.mascotes.splice(i, 1); else if (p.mascotes.length < max) p.mascotes.push(id); else aviso(TX('maximo', { n: max }));
    },
    lutar: function () {
      var p = app.prep;
      if (abrirLuta({ modo: p.modo, tipo: p.tipo, dificuldade: p.dif, mascotes: p.mascotes.slice(), cenario: p.cenario })) return 'sem-render';
    },
    'de-novo': function () {
      var c = app.ctx;
      cuidado();
      if (abrirLuta({ modo: c.modo, tipo: c.tipo, dificuldade: c.dificuldade, mascotes: c.mascotes.slice(), cenario: c.cenario })) return 'sem-render';
    },
    som: function () { save.som = save.som === false; som.ligar(save.som); gravar(); if (save.som) som.tocar('defesa'); },
    'pular-guia': function () {
      var volta = app.guia && app.guia.volta;
      app.guia = null;
      if (volta) { // ainda não rolou: sai da primeira luta sem gastar nada e sem derrota
        pararTimer(); save = JSON.parse(volta); app.luta = null; app.tela = 'casa'; aviso(TX('guiaPulado'), true);
      }
      guiaVista();
    },
    acao: function (el) {
      var L = app.luta, u = Lt.vezDoJogador(L), t = el.dataset.t, op = Lt.opcoes(L, u);
      app.confirmar = null;
      if (t !== 'trocar') { guiaFeito('acao'); if (t === 'especial') guiaFeito('especial'); }
      if (t === 'defender') { Lt.jogadorAcao(L, { tipo: 'defender' }); apresentar(); return 'sem-render'; }
      if (t === 'trocar') { app.trocando = !app.trocando; return; }
      var alvos = t === 'atacar' ? op.atacar : op.especial.alvos;
      if (t === 'especial' && (op.especial.alvo === 'todos' || op.especial.alvo === 'time')) { Lt.jogadorAcao(L, { tipo: 'especial' }); return depoisRolagem(); }
      if (alvos.length === 1) { Lt.jogadorAcao(L, { tipo: t, alvo: alvos[0] }); return depoisRolagem(); }
      app.alvoDe = { tipo: t, alvos: alvos };
    },
    alvo: function (el) {
      var L = app.luta, t = app.alvoDe.tipo;
      app.alvoDe = null; guiaFeito('alvo');
      Lt.jogadorAcao(L, { tipo: t, alvo: el.dataset.id });
      return depoisRolagem();
    },
    'cancelar-alvo': function () { app.alvoDe = null; },
    trocar: function (el) { app.trocando = false; Lt.jogadorAcao(app.luta, { tipo: 'trocar', troca: el.dataset.id }); apresentar(); return 'sem-render'; },
    rolar: function () { guiaFeito('rolar'); Lt.jogadorRolar(app.luta); return depoisRolagem(); },
    foco: function (el) { guiaFeito('decidir'); app.rolaSo = +el.dataset.i; Lt.jogadorRolarDeNovo(app.luta, +el.dataset.i); return depoisRolagem(); },
    aceitar: function () { guiaFeito('decidir'); app.rolaSo = null; app.semDados = true; Lt.jogadorConfirmar(app.luta); return depoisRolagem(); },
    substituir: function (el) { Lt.jogadorSubstituir(app.luta, el.dataset.id); apresentar(); return 'sem-render'; },
    pular: function () { avancarCena(); return 'sem-render'; },
    desistir: function () {
      if (app.confirmar !== 'desistir') { app.confirmar = 'desistir'; return; }
      app.confirmar = null; pararTimer(); app.cena = null; app.cenas = []; app.alvoDe = null;
      Lt.desistir(app.luta, 0);
      app.luta.lados.forEach(function (lado) { lado.unidades.forEach(function (u) { app.vista.pv[u.id] = u.pv; if (u.pv <= 0) app.vista.caiu[u.id] = true; }); });
      app.eventosVistos = app.luta.eventos.length; app.ultima = null;
    },
    'ver-resultado': function () {
      pararTimer();
      var r = J.concluirLuta(D, save, app.ctx, app.luta, Date.now());
      if (r.erro) return aviso(motor(r.erro));
      gravar();
      app.resultado = r; app.luta = null; app.guia = null;
      app.prep.modo = app.ctx.modo; app.prep.tipo = app.ctx.tipo; app.prep.dif = app.ctx.dificuldade; app.prep.mascotes = app.ctx.mascotes.slice();
      app.tela = 'resultado'; window.scrollTo(0,0);
    },
    // ---- dev ----
    'dev-h': function (el) {
      var h = +el.dataset.h;
      save.mascotes.forEach(function (m) {
        m.atualizadoEm -= h * HORA;
        for (var k in m.recarga) m.recarga[k] -= h * HORA;
      });
      cuidado(); gravar(); aviso(TX('devTempo', { h: h }), true);
    },
    'dev-estrelas': function () { save.estrelas += 100; gravar(); },
    'dev-apagar': function () {
      if (app.confirmar !== 'apagar') { app.confirmar = 'apagar'; return; }
      store.removeItem(J.CHAVE); save = J.novoJogo(D, Date.now()); app.confirmar = null; app.tela = 'inicio'; aviso(TX('devApagado'), true);
    }
  };
  // depois de rolar: mostra as cenas do golpe; se falta decidir o Foco, só redesenha
  function depoisRolagem() {
    if (app.luta.eventos.length > app.eventosVistos || !Lt.vezDoJogador(app.luta)) { apresentar(); return 'sem-render'; }
  }

  raiz.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]');
    if (!el || el.tagName === 'SELECT' || el.disabled) return;
    som.acordar();
    var f = acoes[el.dataset.a];
    if (!f) return;
    // quem estava tocando para acelerar não escolhe uma ação sem querer
    if (app.tela === 'luta' && Date.now() - app.painelEm < 220 && el.closest('.painel-luta:not(.pular)')) return;
    if (['cuidar', 'adotar', 'inicial', 'lutar', 'de-novo', 'ver-resultado'].indexOf(el.dataset.a) >= 0) aviso('');
    var semRender = false;
    app.retomada = false;
    seguro(function () { semRender = f(el) === 'sem-render'; });
    gravarLuta();
    if (!semRender) render();
  });
  raiz.addEventListener('toggle', function (ev) { if (ev.target.classList.contains('historico')) app.historico = ev.target.open; }, true);
  raiz.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.dataset.a !== 'pingente') return;
    seguro(function () {
      var r = el.value ? J.equipar(D, save, el.dataset.id, +el.dataset.slot, el.value) : J.desequipar(D, save, el.dataset.id, +el.dataset.slot);
      if (r.erro) aviso(motor(r.erro)); else { gravar(); aviso(TX('pingentesOk'), true); }
    });
    render();
  });

  // o tempo passa: atualiza as barras da Casa de vez em quando e ao voltar para a aba
  setInterval(function () { if (app.tela === 'casa') { cuidado(); gravar(); render(); } }, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && app.tela !== 'luta') { cuidado(); gravar(); render(); } });

  // gancho para testes automaticos no navegador (so leitura do estado)
  window.ArenaTela = { estado: function () { return { tela: app.tela, save: save, luta: app.luta, ctx: app.ctx, cena: app.cena, vista: app.vista, guia: app.guia, divergencias: app.divergencias }; } };
  if (retomarLuta()) seguro(avancarCena); else render();
})();

/* Arena de Mascotes · interface local. */
(function () {
  'use strict';
  var M = window.ArenaMotor, J = M.Jogo, Lt = M.Luta, D = window.ARENA_DADOS;
  var raiz = document.getElementById('app');
var DEV = false; // producao: painel de teste desligado
  var arte = window.ArenaArte;
  var HORA = 3600000;
  var VEL_CPU = 700; // ms entre as vezes da CPU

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
    aviso: carga.aviso || (carga.origem === 'migrado' ? 'Seu save do protótipo antigo foi convertido para a v1.' : ''),
    avisoOk: false,
    sel: save.atual,
    prep: { modo: '1x1', tipo: 'rapida', dif: 'normal', cenario: save.cenarioAtual, mascotes: [] },
    luta: null, ctx: null, alvoDe: null, rolVista: null, timer: null,
    resultado: null, confirmar: null, editar: null, reacao: null, reacaoTimer: null, escolherCenario: false, eventosVistos: 0, efeitoLuta: null
  };
  function gravar() {
    try { J.salvar(store, save); } catch (e) { aviso('Não deu para salvar: ' + e.message); }
  }
  function aviso(txt, ok) { app.aviso = txt || ''; app.avisoOk = !!ok; }

  // ---------- util ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function E(id) { return D.especies[id]; }
  function nomeEl(el) { return D.elementos.nomes[el]; }
  function num(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function mascote(id) { return J.mascote(save, id); }
  function cuidado() { J.atualizarTudo(D, save, Date.now()); }

  const icones = {
    comer:'M12 8c-6-4-11 1-7 9 2 5 5 4 7 3 2 1 5 2 7-3 4-8-1-13-7-9ZM12 8c0-4 3-6 6-6-1 3-3 5-6 6Z',
    petisco:'M8 8l-5-3v14l5-3m8-8 5-3v14l-5-3 M8 6h8v12H8z',
    banho:'M12 3c-2 4-7 8-7 12a7 7 0 0014 0c0-4-5-8-7-12Z M8 15c0 2 1 3 3 3',
    dormir:'M19 16A8 8 0 018 5a9 9 0 1011 11Z M17 4v6m-3-3h6',
    brincar:'M12 3a9 9 0 100 18 9 9 0 000-18ZM5 7c7 0 11 4 14 10M8 20c-1-6 6-13 12-13',
    bolhas:'M15 5a4 4 0 100 8 4 4 0 000-8ZM8 10a5 5 0 100 10 5 5 0 000-10ZM18 15a2 2 0 100 4 2 2 0 000-4Z',
    dancar:'M9 18V6l10-2v11M9 18a3 3 0 11-3-2c2-1 3 0 3 2ZM19 15a3 3 0 11-3-2c2-1 3 0 3 2Z',
    truque:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    time:'M6 9 5 4l5 3h4l5-3-1 5c5 7 0 11-6 11s-11-4-6-11ZM9 12h.1m5.9 0h.1M10 15l2 1 2-1',
    cenario:'M3 5h18v14H3z M3 17l6-6 4 4 3-3 5 5 M16 8h.1',
    pingentes:'M12 12c-3-5-8-1-6 3 1 2 4 4 6 6 2-2 5-4 6-6 2-4-3-8-6-3ZM12 4a2 2 0 100 4 2 2 0 000-4Z',
    lutar:'M5 20 19 6l1-3-3 1L3 18m1-4 6 6M14 12l6 6m-1-4-6 6M9 9 5 5 3 4l1 3 3 4'
  };
  const nomesAcao = { dancar:'Dançar', time:'Time', cenario:'Cenário', pingentes:'Pingentes', lutar:'Lutar' };
  function icone(nome) { return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icones[nome] + '"/></svg>'; }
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
    if (x.tipo === 'cura') t += 'cura um aliado de ' + pct(x.curaPorFaixa.errou) + ' a ' + pct(x.curaPorFaixa.critico) + ' do PV, conforme os dados' + (x.decaimento != null && x.decaimento < 1 ? '; cada novo uso na mesma luta cura ' + pct(1 - x.decaimento) + ' menos que o anterior' : '') + (x.usosMax ? '; até ' + x.usosMax + 'x por luta' : '');
    else if (x.tipo === 'muralha') t += 'o time leva ' + pct(1 - x.mult) + ' menos dano por ' + x.turnos + ' turnos';
    else {
      t += 'dano ' + num(x.poder) + 'x' + (x.alvo === 'todos' ? ' em todos os inimigos' : '');
      var ef = x.efeito || {};
      if (ef.queimadura) t += ' + Queimadura (' + ef.queimadura + ' vezes)';
      if (ef.enraizar) t += ' + Enraizado (perde a próxima vez' + (D.luta.imuneRaizTurnos ? '; depois fica imune por ' + D.luta.imuneRaizTurnos + ' vez' : '') + ')';
      if (ef.roubarEnergia) t += ' + rouba ' + ef.roubarEnergia + ' Energia';
    }
    return t;
  }
  function statsHtml(m) {
    var cond = m.nec ? J.condicao(D, m) : null;
    var a = M.calcularAtributos(D, m.especie, m.nivel || 1, m.nec ? J.tiposEquipados(save, m) : [], cond);
    return '<div class="stats"><span>PV ' + a.pv + '</span><span>ATQ ' + Math.round(a.atq) + '</span><span>DEF ' + Math.round(a.def) +
      '</span><span>VEL ' + Math.round(a.vel) + '</span><span>Prec ' + (a.prec >= 0 ? '+' : '') + a.prec + '</span></div>';
  }
  function txtAmizade(a) {
    if (!a) return '';
    if (a.recarga) return 'Amizade em recarga para essa ação (' + D.progressao.amizade.recargaCuidadoMin + ' min).';
    var t = '+' + a.xp + ' Amizade.';
    if (a.subiu && a.subiu.length) t += ' Amizade subiu para ' + a.subiu[a.subiu.length - 1] + '! +' + a.estrelas + '★.';
    if (a.novasEspecies && a.novasEspecies.length) t += ' Nova espécie liberada: ' + a.novasEspecies.map(function (e) { return E(e).nome; }).join(', ') + '!';
    if (a.pingentes && a.pingentes.length) t += ' Ganhou pingente: ' + a.pingentes.map(function (p) { return D.pingentes[p.tipo].nome; }).join(', ') + '.';
    return t;
  }

  // ---------- render ----------
  function render() {
    var h = '';
    raiz.dataset.tela = app.tela;
    if (app.tela === 'luta') atualizarEfeitoLuta();
    if (app.tela !== 'casa' && app.aviso) h += '<div class="aviso' + (app.avisoOk ? ' ok' : '') + '">' + esc(app.aviso) + '</div>';
    if (app.tela === 'inicio') h += telaInicio();
    else if (app.tela === 'casa') h += topo() + telaCasa();
    else if (app.tela === 'time') h += topo() + telaTime();
    else if (app.tela === 'preparar') h += topo() + telaPreparar();
    else if (app.tela === 'luta') h += telaLuta();
    else if (app.tela === 'resultado') h += telaResultado();
    if (['time', 'preparar'].includes(app.tela)) {
      h += '<div class="nav">' + ['casa', 'time', 'preparar'].map(function (t) {
        return '<button data-a="ir" data-t="' + t + '" class="' + (app.tela === t ? 'on' : '') + '">' + { casa: 'Casa', time: 'Time', preparar: 'Lutar' }[t] + '</button>';
      }).join('') + '</div>';
    }
    raiz.innerHTML = h;
    arte.renderSprites(raiz);
    window.ArenaCenario.render(raiz);
    var log = raiz.querySelector('.log'); if (log) log.scrollTop = log.scrollHeight;
  }

  function topo() {
    var a = save.amizade, prox = M.xpAmizadeParaProximo(D, a.nivel);
    return '<div class="topo"><span><b>' + save.estrelas + '★</b> Estrelas</span><span><b>' + save.petiscos + '</b> petiscos</span>' +
      '<span style="flex:1;max-width:150px">Amizade <b>' + a.nivel + '</b>' + barra(a.xp, prox, 'xp') + '</span></div>';
  }

  // ----- Inicio -----
  function telaInicio() {
    return '<h1>Arena de Mascotes</h1><p class="sub">Escolha o bichinho que vai morar no seu aparelho.</p>' +
      D.progressao.iniciais.map(function (e) {
        return '<div class="card">' + desenho({ especie: e }, 52) + '<div class="corpo"><b>' + esc(E(e).nome) + '</b> · ' + nomeEl(E(e).elemento) + ' · ' + esc(E(e).papel) +
          statsHtml({ especie: e, nivel: 1 }) + '<div class="sub">' + esc(descEspecial(E(e).especial)) + '</div></div>' +
          '<div class="acoes"><button class="prim" data-a="inicial" data-e="' + e + '">Escolher</button></div></div>';
      }).join('');
  }

  // ----- Casa -----
  function botaoCasa(k, m) {
    const cuidado = D.cuidado.acoes[k];
    const nome = k === 'dormir' && m.dormindo ? 'Acordar' : nomesAcao[k] || cuidado.nome;
    const desabilitado = cuidado && ((m.dormindo && k !== 'dormir') || (k === 'petisco' && save.petiscos <= 0));
    const alvo = cuidado ? 'cuidar" data-k="' + k : k === 'cenario' ? 'cenarios-casa' : 'ir" data-t="' +
      (k === 'lutar' ? 'preparar' : 'time') + (k === 'pingentes' ? '" data-pingentes="1' : '');
    return '<button data-a="' + alvo + '"' + (desabilitado ? ' disabled' : '') + '><span class="tecla">' +
      icone(k) + '</span><span>' + esc(nome) + '</span></button>';
  }
  function telaCasa() {
    const m = mascote(app.sel) || save.mascotes[0];
    app.sel = m.id;
    const c = J.condicao(D,m), efeito = app.reacao;
    const cena = D.cenarios.find(x => x.id === save.cenarioAtual) || D.cenarios[0];
    const necessidades = { fome:'Fome', humor:'Humor', energia:'Energia', higiene:'Higiene' };
    const medidores = J.NECESSIDADES.map(k => {
      const valor = Math.floor(m.nec[k]);
      return '<div class="medidor ' + k + '"><div>' + necessidades[k] + '<b>' + valor + '</b></div>' + barra(valor,100) + '</div>';
    }).join('');
    let h = '<div class="maquina">' + marca('MESA','Arena de Mascotes') +
      '<section class="visor casa-visor' + (m.dormindo ? ' noite' : '') + '" data-cenario="' + cena.id + '">' +
      '<div class="hud">' + medidores + '</div><div class="legenda-visor"><span>' + esc(cena.nome) + '</span><span>Nv ' + m.nivel + '</span></div>';
    const poses = {comer:'eat',petisco:'eat',banho:'happy',brincar:'happy',bolhas:'happy',dancar:'happy',truque:'attack',dormir:'happy'};
    h += '<div class="morador' + (!efeito && !m.dormindo ? ' passeia' : '') + (efeito ? ' anim-' + efeito : '') +
      '"><span class="chao" aria-hidden="true"></span>' + desenho(m,128,m.dormindo,poses[efeito] || 'walk') +
      (m.dormindo ? '<span class="efeito-casa zz" aria-hidden="true">Z z</span>' :
      efeito ? '<span class="efeito-casa fx-' + efeito + '">' + icone(efeito) + '</span>' : '') +
      '</div><div class="nome-casa"><b>' + esc(m.nome) + '</b><span>' + esc(m.dormindo ? 'Dormindo' : c.rotulo) + '</span></div></section>';
    if (save.mascotes.length > 1) {
      h += '<div class="chips">' + save.mascotes.map(x => '<button class="chip' + (x.id === m.id ? ' on' : '') +
        '" data-a="sel" data-id="' + x.id + '">' + desenho(x,28,x.dormindo) + esc(x.nome) + '</button>').join('') + '</div>';
    }
    const grupos = [
      ['cuidados','Cuidar',['comer','petisco','banho','dormir']],
      ['jogos','Brincar',['brincar','bolhas','dancar','truque']],
      ['atalhos','Menu',['time','cenario','pingentes','lutar']]
    ];
    h += '<div class="controles-casa">' + grupos.map(([classe,nome,ks]) =>
      '<section class="grupo ' + classe + '"><h2>' + nome + '</h2><div>' + ks.map(k => botaoCasa(k,m)).join('') +
      '</div></section>').join('') + '</div>';
    if (app.escolherCenario) {
      h += '<section class="escolher-cena"><h2>Cenário</h2><div class="linha">' + D.cenarios.map(x =>
        '<button data-a="cena-casa" data-v="' + x.id + '" class="' + (x.id === cena.id ? 'on' : '') +
        '"' + (!J.cenarioLiberado(D,save,x.id) ? ' disabled' : '') + '>' + esc(x.nome) + '</button>').join('') + '</div></section>';
    }
    h += '<div class="resposta-casa' + (app.avisoOk ? ' boa' : '') + '" role="status">' +
      esc(app.aviso || (!c.podeLutar ? c.motivo : '')) + '</div></div>';
    if (DEV) {
      h += '<h2>Teste (dev)</h2><div class="linha cheia"><button data-a="dev-h" data-h="1">Passar 1h</button><button data-a="dev-h" data-h="12">Passar 12h</button>' +
        '<button data-a="dev-estrelas">+100★</button><button class="perigo" data-a="dev-apagar">' + (app.confirmar === 'apagar' ? 'Confirmar apagar' : 'Apagar save') + '</button></div>';
    }
    return h;
  }

  // ----- Time -----
  function telaTime() {
    var h = '<h1>Meu Time (' + save.mascotes.length + '/' + D.progressao.timeMax + ')</h1>';
    save.mascotes.forEach(function (m) {
      var c = J.condicao(D, m), prox = M.xpParaProximo(D, m.nivel), livres = J.slotsLiberados(D, m);
      h += '<div class="card">' + desenho(m, 48, m.dormindo) + '<div class="corpo"><b>' + esc(m.nome) + '</b> · Nv ' + m.nivel + ' · ' + nomeEl(E(m.especie).elemento) +
        ' · <span class="sub">' + esc(c.rotulo) + '</span>' + barra(m.xp, prox, 'xp') + statsHtml(m) +
        '<div class="sub">' + esc(descEspecial(E(m.especie).especial)) + '</div><div class="slots">';
      D.progressao.slotsPingente.forEach(function (nv, i) {
        if (i >= livres) { h += '<span class="trava">🔒 espaço ' + (i + 1) + ' (nível ' + nv + ')</span>'; return; }
        h += '<select data-a="pingente" data-id="' + m.id + '" data-slot="' + i + '"><option value="">— vazio —</option>' +
          save.pingentes.map(function (p) {
            var onde = J.ondeEsta(save, p.id);
            var txt = D.pingentes[p.tipo].nome + (onde && onde.mascote.id !== m.id ? ' (com ' + onde.mascote.nome + ')' : '');
            return '<option value="' + p.id + '"' + (m.pingentes[i] === p.id ? ' selected' : '') + '>' + esc(txt) + '</option>';
          }).join('') + '</select>';
      });
      h += '</div>';
      if (app.editar === m.id) {
        h += '<div class="linha" style="margin-top:6px"><select data-campo="cor">' + D.personalizacao.cores.map(function (cor) {
          return '<option value="' + cor + '"' + (cor === m.cor ? ' selected' : '') + ' style="background:' + cor + '">' + cor + '</option>';
        }).join('') + '</select><select data-campo="padrao">' + D.personalizacao.padroes.map(function (p) {
          return '<option' + (p === m.padrao ? ' selected' : '') + '>' + p + '</option>';
        }).join('') + '</select><label class="cor-destaque">Destaque <select data-campo="destaque">' + ['#ffffff'].concat(D.personalizacao.cores).map(function (cor) {
          return '<option value="' + cor + '"' + (cor === m.destaque ? ' selected' : '') + '>' + cor + '</option>';
        }).join('') + '</select></label><button class="prim" data-a="visual-ok" data-id="' + m.id + '">Aplicar (' + D.progressao.loja.cosmetico + '★)</button></div>';
      }
      h += '</div><div class="acoes"><button data-a="sel" data-id="' + m.id + '">Casa</button><button data-a="visual" data-id="' + m.id + '">Visual</button>' +
        (save.mascotes.length > 1 ? '<button class="perigo" data-a="despedir" data-id="' + m.id + '">' + (app.confirmar === 'despedir-' + m.id ? 'Confirmar' : 'Despedir') + '</button>' : '') +
        '</div></div>';
    });
    h += '<h2 id="mochila">Mochila de pingentes (' + save.pingentes.length + ')</h2>';
    h += save.pingentes.length ? '<div class="mochila">' + save.pingentes.map(function (p) {
      var P = D.pingentes[p.tipo];
      return '<div class="rar-' + P.raridade + '">' + esc(P.nome) + ' <span class="sub">(' + P.raridade + ': ' + esc(P.texto) + ')</span></div>';
    }).join('') + '</div>' : '<p class="sub">Vazia. Pingentes vêm de vitórias, chefes e marcos de Amizade.</p>';

    h += '<h2>Adotar</h2>';
    var lib = J.especiesLiberadas(D, save), tem = save.mascotes.map(function (m) { return m.especie; });
    Object.keys(D.especies).forEach(function (e) {
      if (tem.indexOf(e) >= 0) return;
      var ok = lib.indexOf(e) >= 0;
      h += '<div class="card">' + desenho({ especie: e }, 36) + '<div class="corpo"><b>' + esc(E(e).nome) + '</b> · ' + nomeEl(E(e).elemento) + ' · ' + esc(E(e).papel) +
        '<div class="sub">' + esc(descEspecial(E(e).especial)) + '</div></div><div class="acoes">' +
        (ok ? '<button class="prim" data-a="adotar" data-e="' + e + '">Adotar</button>' : '<span class="trava">🔒 Amizade ' + J.nivelParaLiberar(D, save, e) + '</span>') + '</div></div>';
    });
    h += '<h2>Loja</h2><div class="linha"><button data-a="comprar-petisco">Comprar petisco (' + D.progressao.loja.petisco + '★)</button></div>';
    return h;
  }

  // ----- Preparar -----
  function telaPreparar() {
    var p = app.prep, max = p.modo === '2x2' ? 2 : 1 + D.luta.reservasMax;
    p.mascotes = p.mascotes.filter(function (id) { return mascote(id); }).slice(0, max);
    function bt(a, v, atual, txt) { return '<button data-a="' + a + '" data-v="' + v + '" class="' + (atual === v ? 'on' : '') + '">' + txt + '</button>'; }
    var h = '<h1>Preparar luta</h1>';
    h += '<div class="linha cheia">' + bt('p-modo', '1x1', p.modo, '1x1 (até ' + D.luta.reservasMax + ' reservas)') + bt('p-modo', '2x2', p.modo, '2x2') + '</div>';
    h += '<div class="linha cheia" style="margin-top:6px">' + bt('p-tipo', 'rapida', p.tipo, 'Luta rápida') + bt('p-tipo', 'trilha', p.tipo, 'Trilha') + '</div>';
    h += '<div class="linha cheia" style="margin-top:6px">' + bt('p-dif', 'facil', p.dif, 'Fácil') + bt('p-dif', 'normal', p.dif, 'Normal') + bt('p-dif', 'dificil', p.dif, 'Difícil') + '</div>';
    if (p.tipo === 'trilha') {
      h += '<h2>Cenário</h2>';
      D.cenarios.forEach(function (c, i) {
        var st = save.cenarios[c.id], lib = J.cenarioLiberado(D, save, c.id);
        var prox = Math.min(D.trilha.lutas, st.progresso + 1);
        h += '<div class="card' + (p.cenario === c.id ? ' sel' : '') + '" style="border-left:6px solid ' + c.cor + '"><div class="corpo"><b>' + esc(c.nome) + '</b> · ' +
          (st.completo ? 'completo ✓' : 'luta ' + prox + '/' + D.trilha.lutas + (prox >= D.trilha.lutas ? ' (CHEFE)' : '')) +
          '<div class="sub">Inimigos nível ' + J.nivelTrilha(D, c, prox) + ' · ' + c.especies.map(function (e) { return E(e).nome; }).join(', ') + '</div></div><div class="acoes">' +
          (lib ? '<button data-a="p-cen" data-v="' + c.id + '">' + (p.cenario === c.id ? 'Escolhido' : 'Escolher') + '</button>'
               : '<span class="trava">🔒 complete ' + esc(D.cenarios[i - 1].nome) + ' ou Amizade ' + c.amizade + '</span>') + '</div></div>';
      });
    }
    h += '<h2>Quem luta (' + p.mascotes.length + '/' + max + ')</h2><p class="sub">Toque na ordem: o primeiro começa' + (p.modo === '1x1' ? ', os outros ficam na reserva.' : '.') + '</p>';
    save.mascotes.forEach(function (m) {
      var c = J.condicao(D, m), i = p.mascotes.indexOf(m.id);
      h += '<div class="card' + (i >= 0 ? ' sel' : '') + '">' + desenho(m, 40, m.dormindo) + '<div class="corpo"><b>' + (i >= 0 ? (i + 1) + '. ' : '') + esc(m.nome) + '</b> · Nv ' + m.nivel +
        '<div class="sub">' + esc(c.rotulo) + ' · Energia ' + Math.floor(m.nec.energia) + (c.podeLutar ? '' : ' · ' + esc(c.motivo)) + '</div></div>' +
        '<div class="acoes"><button data-a="p-masc" data-id="' + m.id + '"' + (c.podeLutar ? '' : ' disabled') + '>' + (i >= 0 ? 'Tirar' : 'Pôr') + '</button></div></div>';
    });
    var pode = p.mascotes.length >= (p.modo === '2x2' ? 2 : 1);
    h += '<button class="prim grande" data-a="lutar"' + (pode ? '' : ' disabled') + '>Lutar!</button>';
    h += '<p class="sub">Cada mascote gasta ' + D.cuidado.custoLuta.energia + ' Energia e ' + D.cuidado.custoLuta.fome + ' Fome ao começar.</p>';
    return h;
  }

  // ----- Luta -----
  function tagsHtml(L, u) {
    var t = '', ef = u.ef;
    if (u.chefe) t += '<span class="tag mur">Chefe</span>';
    if (ef.queimadura > 0) t += '<span class="tag queima">Queimadura ' + ef.queimadura + '</span>';
    if (ef.enraizado) t += '<span class="tag preso">Enraizado</span>';
    if (ef.lento > 0) t += '<span class="tag">Lento</span>';
    if (ef.defBuff > 0) t += '<span class="tag def">+DEF</span>';
    if (ef.precMenos > 0) t += '<span class="tag">Ofuscado</span>';
    if (ef.defendendo) t += '<span class="tag def">Defendendo</span>';
    if (ef.contra) t += '<span class="tag contra">Contra pronto</span>';
    var rq = reacaoLuta(L);
    if (rq && rq.unidade === u.id && Date.now() <= rq.ate) t += '<span class="tag reacao">Reação!</span>';
    var vez = Lt.vezDoJogador(L);
    if (vez && u.lado !== vez.lado && u.pv > 0) {
      var me = M.multElemento(D, vez.elemento, u.elemento);
      var txm = String(me).replace('.', ',');
      if (me > 1) t += '<span class="tag elem-forte">▲ forte ×' + txm + '</span>'; else if (me < 1) t += '<span class="tag elem-fraco">▼ fraco ×' + txm + '</span>'; else t += '<span class="tag elem-neutro">= neutro</span>';
    }
    return t;
  }
  function unidHtml(L, id, alvos) {
    var u = Lt.unid(L, id);
    var ehAlvo = alvos && alvos.indexOf(id) >= 0;
    var visual = u.ref ? (mascote(u.ref) || u) : u;
    var fx = app.efeitoLuta;
    var pose = u.pv <= 0 ? 'faint' : fx && fx.atacante === id ? 'attack' : fx && fx.alvo === id ? (fx.cura ? 'happy' : 'hit') : 'idle';
    return '<' + (ehAlvo ? 'button type="button"' : 'div') + ' class="unid' + (L.vez === id ? ' vez' : '') + (ehAlvo ? ' alvo' : '') + (u.pv <= 0 ? ' ko' : '') + '"' + (ehAlvo ? ' data-a="alvo" data-id="' + id + '"' : '') + '>' +
      desenho({ especie: u.especie, cor: visual.cor, destaque: visual.destaque, padrao: visual.padrao }, L.modo === '2x2' ? 48 : 72, false, pose, u.lado === 1) +
      '<div class="info"><div class="nome">' + esc(u.nome) + ' <span class="sub">Nv ' + u.nivel + '</span></div>' + barra(u.pv, u.pvMax) +
      '<div class="recursos">' + u.pv + '/' + u.pvMax + ' PV · <span class="energia" title="Energia" aria-label="Energia ' + u.energia + '">' + '⚡'.repeat(u.energia) + '·'.repeat(Math.max(0, D.luta.energiaMax - u.energia)) +
      '</span> <span class="foco" title="Foco" aria-label="Foco ' + u.foco + '">' + '◆'.repeat(u.foco) + '◇'.repeat(Math.max(0, u.focoMax - u.foco)) + '</span></div>' + tagsHtml(L, u) + '</div></' + (ehAlvo ? 'button' : 'div') + '>';
  }
  function ladoHtml(L, s, alvos) {
    var lado = L.lados[s], h = '';
    if (lado.muralha.turnos > 0) h += '<span class="tag mur">Muralha (' + lado.muralha.turnos + ')</span>';
    const limite = L.modo === '2x2' ? 2 : 1;
    const caidos = lado.unidades.filter(u => u.caiu && !lado.ativos.includes(u.id));
    const exibidos = lado.ativos.concat(caidos.slice(-limite).reverse().map(u => u.id)).slice(0,limite);
    h += '<div class="lado' + (exibidos.length < 2 ? ' um' : '') + '">' + exibidos.map(id => unidHtml(L,id,alvos)).join('') + '</div>';
    if (L.modo === '1x1' && lado.unidades.length > 1) {
      h += '<div class="reservas">Reservas: ' + lado.unidades.filter(function (u) { return !exibidos.includes(u.id); }).map(function (u) {
        return '<span class="' + (u.pv <= 0 ? 'ko' : '') + '">' + desenho(u, 18) + '</span>' + esc(u.nome) + ' ' + u.pv + '/' + u.pvMax;
      }).join(' · ') + '</div>';
    }
    return h;
  }
  function atualizarEfeitoLuta() {
    const L = app.luta, novos = L.eventos.slice(app.eventosVistos);
    app.eventosVistos = L.eventos.length;
    const ultimo = novos.filter(e => e.tipo === 'rolagem' || e.tipo === 'contra').pop();
    app.efeitoLuta = ultimo ? { atacante:ultimo.unidade, alvo:ultimo.dano || ultimo.cura ? ultimo.alvo : null,
      cura:ultimo.cura, reacao:novos.some(e => e.efeito === 'reacao') } : null;
  }
  // v3: Reacao de elemento visivel na luta (selo na mesa + etiqueta no mascote por ~3,5 s)
  var SELO_MS = 3500;
  function reacaoLuta(L) {
    var n = L.eventos.length;
    if (app.reacaoLutaN !== n) {
      for (var i = (app.reacaoLutaN != null && app.reacaoLutaN <= n ? app.reacaoLutaN : 0); i < n; i++) {
        var e = L.eventos[i];
        if (e.efeito === 'reacao') { var rc = D.luta.reacaoVantagem || {}; app.reacaoLuta = { unidade: e.unidade, energia: rc.energia || 0, foco: rc.foco || 0, ate: Date.now() + SELO_MS, luta: L }; setTimeout(function () { if (app.tela === 'luta') render(); }, SELO_MS + 50); }
      }
      app.reacaoLutaN = n;
    }
    return app.reacaoLuta && app.reacaoLuta.luta === L ? app.reacaoLuta : null;
  }
  function seloReacao(L) {
    var rq = reacaoLuta(L);
    if (!rq || L.fim || Date.now() > rq.ate) return '';
    var novo = app.reacaoLutaPop !== rq; app.reacaoLutaPop = rq;
    return '<div class="selo-reacao' + (novo ? ' pop' : '') + '">' + esc(Lt.unid(L, rq.unidade).nome) + ': Reação! ' + (rq.energia ? '+' + rq.energia + ' Energia ' : '') + (rq.foco ? '+' + rq.foco + ' Foco' : '') + '</div>';
  }
  function dado(valor, novo) {
    const pontos = [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][valor] || [];
    return '<div class="dado' + (novo ? ' rola' : '') + '" role="img" aria-label="Dado ' + valor + '">' +
      Array.from({length:9},(_,i)=>'<i class="' + (pontos.includes(i) ? 'ponto' : '') + '"></i>').join('') + '</div>';
  }
  function mesaHtml(L) {
    const r = L.ultimaRolagem;
    if (!r) return '<div class="mesa espera" aria-hidden="true">' + dado(3,false) + '<span>×</span>' + dado(5,false) + '</div>';
    const nova = r !== app.rolVista;
    app.rolVista = r;
    const quem = Lt.unid(L,r.unidade);
    if (r.tipo === 'defender') {
      return '<div class="mesa"><div class="sub">' + esc(quem.nome) + ' defendeu</div><div class="dados">' +
        dado(r.dados[0],nova) + '</div><div class="faixa acerto">' +
        (r.dados[0] >= D.luta.contraFace ? 'Contra-ataque pronto!' : 'Defendendo') + '</div>' + seloReacao(L) + '</div>';
    }
    const alvo = Lt.unid(L,r.alvo), mod = r.mod ? (r.mod > 0 ? ' +' : ' ') + r.mod : '';
    return '<div class="mesa"><div class="sub">' + esc(quem.nome) + ' → ' + esc(alvo.nome) +
      '</div><div class="dados">' + dado(r.d1,nova) + dado(r.d2,nova) + '</div><div class="faixa ' + r.faixa +
      '">' + esc(r.nome) + (r.dupla ? ' · Dupla!' : '') + (app.efeitoLuta && app.efeitoLuta.reacao ? ' · Reação!' : '') +
      '</div><div class="sub soma">' + r.soma + mod + ' = ' + r.total +
      (r.dano != null ? ' · ' + r.dano + ' dano' : r.cura != null ? ' · +' + r.cura + ' PV' : '') + '</div>' + seloReacao(L) + '</div>';
  }

  function painelHtml(L) {
    if (L.fim) {
      var txt = L.fim.vencedor === 0 ? '<span class="vit">Vitória!</span>' : L.fim.vencedor === 1 ? '<span class="der">Derrota</span>' : 'Empate';
      return '<div class="painel" style="text-align:center"><div class="resultado"><div class="grande-txt">' + txt + '</div></div><button class="prim grande" data-a="ver-resultado">Continuar</button></div>';
    }
    if (L.fase === 'substituir' && L.substituir === 0) {
      return '<div class="painel"><b>Seu mascote caiu. Quem entra?</b><div class="botoes">' + Lt.reservas(L, 0).map(function (u) {
        return '<button data-a="substituir" data-id="' + u.id + '">' + esc(u.nome) + ' (' + u.pv + ' PV)</button>';
      }).join('') + '</div></div>';
    }
    var u = Lt.vezDoJogador(L);
    if (!u) return '<div class="painel sub" data-a="pular">Vez da CPU… (toque para acelerar)</div>';
    if (L.fase === 'acao') {
      if (app.alvoDe) {
        return '<div class="painel"><b>' + (app.alvoDe.tipo === 'atacar' ? 'Atacar' : D.especiais[u.especial].nome) + ':</b> toque no alvo piscando. <span class="sub">▲ forte = mais dano (o alvo ganha Reação) · ▼ fraco = menos dano</span><div class="botoes"><button data-a="cancelar-alvo">Voltar</button></div></div>';
      }
      var op = Lt.opcoes(L, u), es = op.especial;
      var h = '<div class="painel"><b>Vez de ' + esc(u.nome) + '</b><div class="botoes">' +
        '<button class="prim" data-a="acao" data-t="atacar">Atacar</button>' +
        '<button data-a="acao" data-t="especial"' + (es.pode ? '' : ' disabled title="' + esc(es.motivo || '') + '"') + '>' + esc(es.nome) + ' (' + es.custo + '⚡)</button>' +
        '<button data-a="acao" data-t="defender">Defender</button>';
      if (op.trocar.length) h += '<button data-a="acao" data-t="trocar">Trocar</button>';
      h += '</div>';
      if (!es.pode && es.motivo) h += '<div class="sub" style="margin-top:6px">' + esc(es.nome) + ': ' + esc(es.motivo) + '</div>';
      if (app.trocando) {
        h += '<div class="botoes">' + op.trocar.map(function (id) { var x = Lt.unid(L, id); return '<button data-a="trocar" data-id="' + id + '">Entra ' + esc(x.nome) + '</button>'; }).join('') + '</div>';
      }
      h += '<div class="sub" style="margin-top:8px">Defender: −' + pct(D.luta.defender) + ' de dano, +1 Foco e rola 1 dado (' + D.luta.contraFace + ' = contra-ataque).</div>';
      return h + '<div class="linha" style="margin-top:8px"><button class="perigo" data-a="desistir">' + (app.confirmar === 'desistir' ? 'Confirmar desistir' : 'Desistir') + '</button></div></div>';
    }
    if (L.fase === 'rolar') {
      var p = L.pendente, alvo = Lt.unid(L, p.alvos[p.i]);
      return '<div class="painel"><b>' + esc(p.nome) + ' em ' + esc(alvo.nome) + '</b><button class="prim grande" data-a="rolar">🎲 Rolar os dados</button></div>';
    }
    if (L.fase === 'decidir') {
      var r = L.ultimaRolagem;
      return '<div class="painel"><b>Saiu ' + esc(r.nome) + '.</b> Gastar 1 Foco para rolar de novo um dado? (Foco: ' + u.foco + ')' +
        '<div class="botoes"><button data-a="foco" data-i="0">Rolar de novo o ' + r.d1 + '</button><button data-a="foco" data-i="1">Rolar de novo o ' + r.d2 + '</button></div>' +
        '<button class="prim grande" data-a="aceitar">Aceitar ' + esc(r.nome) + '</button></div>';
    }
    return '';
  }
  function telaLuta() {
    var L = app.luta, ctx = app.ctx;
    var cen = D.cenarios.find(function (c) { return c.id === ctx.cenario; });
    var alvos = null;
    var u = Lt.vezDoJogador(L);
    if (u && L.fase === 'acao' && app.alvoDe) alvos = app.alvoDe.alvos;
    var h = '<div class="maquina batalha">' + marca(cen.nome,'Arena · ' + ctx.modo) + '<div class="meta-luta">' + (ctx.tipo === 'trilha' ? esc(cen.nome) + ' · luta ' + ctx.lutaTrilha + '/' + D.trilha.lutas + (ctx.chefe ? ' · CHEFE' : '') : 'Luta rápida') +
      ' · CPU ' + { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }[ctx.dificuldade] + ' · Rodada ' + L.rodada + '/' + L.limite + '</div>';
    h += '<div class="arena visor" data-modo="' + ctx.modo + '" data-cenario="' + cen.id + '">' +
      '<section class="equipe inimigos" aria-label="Rivais da CPU">' + ladoHtml(L,1,alvos) + '</section>' +
      mesaHtml(L) + '<section class="equipe aliados" aria-label="Seu time">' + ladoHtml(L,0,alvos) + '</section></div>';
    h += painelHtml(L);
    var evs = L.eventos.slice(-60);
    h += '<details class="historico"><summary>Histórico da luta</summary><div class="log">' + evs.map(function (e) {
      return '<div class="' + (e.tipo === 'rodada' ? 'rod' : e.rodada === L.rodada ? 'novo' : '') + '">' + esc(e.texto) + '</div>';
    }).join('') + '</div></details></div>';
    return h;
  }

  // ----- Resultado -----
  function telaResultado() {
    var r = app.resultado, h = '<div class="maquina resultado-maquina">' + marca('ARENA','Resultado') +
      '<div class="visor fim-visor resultado" data-cenario="' + app.ctx.cenario + '">' +
      app.ctx.mascotes.map(id => mascote(id)).filter(Boolean).map(m => desenho(m,84,false,r.venceu ? 'happy' : 'idle')).join('') +
      '<div class="grande-txt ' + (r.venceu ? 'vit">Vitória!' : 'der">' + (r.empate ? 'Empate' : 'Derrota')) + '</div></div>';
    h += '<div class="painel">';
    r.mascotes.forEach(function (x) {
      h += '<p>' + esc(x.nome) + ': +' + x.xp + ' XP' + (x.subiu ? ' · <b>subiu para o nível ' + x.para + '!</b>' : '') + '</p>';
    });
    h += '<p>+' + r.estrelas + '★ Estrelas</p>';
    if (r.pingentes.length) h += '<p>Pingentes: ' + r.pingentes.map(function (p) { return '<span class="rar-' + D.pingentes[p.tipo].raridade + '">' + esc(D.pingentes[p.tipo].nome) + '</span>'; }).join(', ') + '</p>';
    if (r.trilha) h += '<p>Trilha: ' + r.trilha.progresso + '/' + D.trilha.lutas + '</p>';
    if (r.cenarioLiberado) h += '<p><b>Novo cenário: ' + esc(D.cenarios.find(function (c) { return c.id === r.cenarioLiberado; }).nome) + '!</b></p>';
    h += '<p class="sub">' + esc(txtAmizade(r.amizade)) + '</p></div>';
    h += '<div class="linha cheia"><button class="prim grande" data-a="ir" data-t="preparar">Lutar de novo</button><button class="grande" data-a="ir" data-t="casa">Casa</button></div></div>';
    return h;
  }

  // ---------- luta: passo a passo ----------
  function pararTimer() { if (app.timer) { clearTimeout(app.timer); app.timer = null; } }
  function passo() {
    pararTimer();
    var L = app.luta;
    if (!L) return;
    if (!L.fim && L.fase !== 'substituir') Lt.avancar(L, { umaVez: true });
    render();
    if (!L.fim && !Lt.vezDoJogador(L) && !(L.fase === 'substituir' && L.substituir === 0)) app.timer = setTimeout(passo, VEL_CPU);
  }
  function seguro(f) {
    try { f(); } catch (e) { aviso('Erro: ' + e.message); render(); if (window.console) console.error(e); }
  }

  // ---------- acoes ----------
  var acoes = {
    ir: function (el) {
      pararTimer(); app.tela = el.dataset.t; app.confirmar = null; app.editar = null; app.escolherCenario = false;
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
      if (r.erro) return aviso(r.erro);
      app.sel = r.mascote.id; app.tela = 'casa'; gravar(); aviso('Bem-vindo, ' + r.mascote.nome + '!', true);
    },
    sel: function (el) { app.sel = el.dataset.id; save.atual = app.sel; app.tela = 'casa'; gravar(); },
    cuidar: function (el) {
      var r = J.cuidar(D, save, app.sel, el.dataset.k, Date.now());
      if (r.erro) return aviso(r.erro);
      gravar();
      clearTimeout(app.reacaoTimer);
      app.reacao = el.dataset.k;
      app.reacaoTimer = setTimeout(() => { app.reacao = null; if (app.tela === 'casa') render(); }, 1450);
      aviso(D.cuidado.acoes[el.dataset.k].nome + (el.dataset.k === 'dormir' ? (r.dormindo ? ': dormindo' : ': acordou') : '') + '. ' + txtAmizade(r.amizade), true);
    },
    adotar: function (el) {
      var r = J.adotar(D, save, el.dataset.e, Date.now());
      if (r.erro) return aviso(r.erro);
      gravar(); aviso(r.mascote.nome + ' entrou no time!', true);
    },
    despedir: function (el) {
      var k = 'despedir-' + el.dataset.id;
      if (app.confirmar !== k) { app.confirmar = k; return aviso('Toque em Confirmar para despedir. Os pingentes voltam para a mochila.'); }
      app.confirmar = null;
      var r = J.despedir(D, save, el.dataset.id);
      if (r.erro) return aviso(r.erro);
      if (app.sel === el.dataset.id) app.sel = save.atual;
      gravar(); aviso('Despedida feita.', true);
    },
    visual: function (el) { app.editar = app.editar === el.dataset.id ? null : el.dataset.id; },
    'visual-ok': function (el) {
      var card = el.closest('.card');
      var r = J.personalizar(D, save, el.dataset.id, { cor: card.querySelector('[data-campo=cor]').value, padrao: card.querySelector('[data-campo=padrao]').value, destaque: card.querySelector('[data-campo=destaque]').value });
      if (r.erro) return aviso(r.erro);
      app.editar = null; gravar(); aviso('Visual novo aplicado.', true);
    },
    'comprar-petisco': function () { var r = J.comprarPetisco(D, save); if (r.erro) return aviso(r.erro); gravar(); aviso('+1 petisco.', true); },
    'p-modo': function (el) { app.prep.modo = el.dataset.v; },
    'p-tipo': function (el) { app.prep.tipo = el.dataset.v; },
    'p-dif': function (el) { app.prep.dif = el.dataset.v; },
    'p-cen': function (el) { app.prep.cenario = el.dataset.v; save.cenarioAtual = el.dataset.v; gravar(); },
    'p-masc': function (el) {
      var p = app.prep, id = el.dataset.id, i = p.mascotes.indexOf(id), max = p.modo === '2x2' ? 2 : 1 + D.luta.reservasMax;
      if (i >= 0) p.mascotes.splice(i, 1); else if (p.mascotes.length < max) p.mascotes.push(id); else aviso('Máximo de ' + max + ' mascotes nesse modo.');
    },
    lutar: function () {
      var p = app.prep;
      var r = J.montarLuta(D, save, { modo: p.modo, tipo: p.tipo, dificuldade: p.dif, mascotes: p.mascotes, cenario: p.cenario }, Date.now());
      if (r.erro) return aviso(r.erro);
      gravar();
      app.luta = r.luta; app.ctx = r.contexto; app.alvoDe = null; app.trocando = false; app.rolVista = null; app.confirmar = null;
      app.eventosVistos = 0;
      app.tela = 'luta'; aviso(''); window.scrollTo(0,0);
      passo();
      return 'sem-render';
    },
    acao: function (el) {
      var L = app.luta, u = Lt.vezDoJogador(L), t = el.dataset.t, op = Lt.opcoes(L, u);
      app.confirmar = null;
      if (t === 'defender') { Lt.jogadorAcao(L, { tipo: 'defender' }); passo(); return 'sem-render'; }
      if (t === 'trocar') { app.trocando = !app.trocando; return; }
      var alvos = t === 'atacar' ? op.atacar : op.especial.alvos;
      if (t === 'especial' && (op.especial.alvo === 'todos' || op.especial.alvo === 'time')) { Lt.jogadorAcao(L, { tipo: 'especial' }); return depoisRolagem(); }
      if (alvos.length === 1) { Lt.jogadorAcao(L, { tipo: t, alvo: alvos[0] }); return depoisRolagem(); }
      app.alvoDe = { tipo: t, alvos: alvos };
    },
    alvo: function (el) {
      var L = app.luta, t = app.alvoDe.tipo;
      app.alvoDe = null;
      Lt.jogadorAcao(L, { tipo: t, alvo: el.dataset.id });
      return depoisRolagem();
    },
    'cancelar-alvo': function () { app.alvoDe = null; },
    trocar: function (el) { app.trocando = false; Lt.jogadorAcao(app.luta, { tipo: 'trocar', troca: el.dataset.id }); passo(); return 'sem-render'; },
    rolar: function () { Lt.jogadorRolar(app.luta); return depoisRolagem(); },
    foco: function (el) { Lt.jogadorRolarDeNovo(app.luta, +el.dataset.i); return depoisRolagem(); },
    aceitar: function () { Lt.jogadorConfirmar(app.luta); return depoisRolagem(); },
    substituir: function (el) { Lt.jogadorSubstituir(app.luta, el.dataset.id); passo(); return 'sem-render'; },
    pular: function () { passo(); return 'sem-render'; },
    desistir: function () {
      if (app.confirmar !== 'desistir') { app.confirmar = 'desistir'; return; }
      app.confirmar = null; pararTimer(); Lt.desistir(app.luta, 0);
    },
    'ver-resultado': function () {
      pararTimer();
      var r = J.concluirLuta(D, save, app.ctx, app.luta, Date.now());
      if (r.erro) return aviso(r.erro);
      gravar();
      app.resultado = r; app.luta = null; app.tela = 'resultado'; window.scrollTo(0,0);
    },
    // ---- dev ----
    'dev-h': function (el) {
      var h = +el.dataset.h;
      save.mascotes.forEach(function (m) {
        m.atualizadoEm -= h * HORA;
        for (var k in m.recarga) m.recarga[k] -= h * HORA;
      });
      cuidado(); gravar(); aviso('Passaram ' + h + 'h (teste).', true);
    },
    'dev-estrelas': function () { save.estrelas += 100; gravar(); },
    'dev-apagar': function () {
      if (app.confirmar !== 'apagar') { app.confirmar = 'apagar'; return; }
      store.removeItem(J.CHAVE); save = J.novoJogo(D, Date.now()); app.confirmar = null; app.tela = 'inicio'; aviso('Save apagado.', true);
    }
  };
  // depois de rolar: se a vez acabou, segue a luta; se ainda falta (Relampago tem 2 alvos, ou decidir Foco), so redesenha
  function depoisRolagem() {
    var L = app.luta;
    if (L.fase === 'proximo' || L.fim || L.fase === 'substituir') { passo(); return 'sem-render'; }
  }

  raiz.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]');
    if (!el || el.tagName === 'SELECT' || el.disabled) return;
    var f = acoes[el.dataset.a];
    if (!f) return;
    if (['cuidar', 'adotar', 'inicial', 'lutar', 'ver-resultado'].indexOf(el.dataset.a) >= 0) aviso('');
    var semRender = false;
    seguro(function () { semRender = f(el) === 'sem-render'; });
    if (!semRender) render();
  });
  raiz.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.dataset.a !== 'pingente') return;
    seguro(function () {
      var r = el.value ? J.equipar(D, save, el.dataset.id, +el.dataset.slot, el.value) : J.desequipar(D, save, el.dataset.id, +el.dataset.slot);
      if (r.erro) aviso(r.erro); else { gravar(); aviso('Pingentes atualizados.', true); }
    });
    render();
  });

  // o tempo passa: atualiza as barras da Casa de vez em quando e ao voltar para a aba
  setInterval(function () { if (app.tela === 'casa') { cuidado(); gravar(); render(); } }, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && app.tela !== 'luta') { cuidado(); gravar(); render(); } });

  // gancho para testes automaticos no navegador (so leitura do estado)
  window.ArenaTela = { estado: function () { return { tela: app.tela, save: save, luta: app.luta, ctx: app.ctx }; } };
  render();
})();

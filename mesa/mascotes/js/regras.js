/*
 * Arena de Mascotes - motor puro: regras basicas.
 * Sem tela, sem DOM. Roda em Node (require) e no navegador (window.ArenaMotor).
 * Todos os numeros vem do objeto de dados D (dados/dados.json).
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.ArenaMotor = Object.assign(raiz.ArenaMotor || {}, fabrica());
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- gerador aleatorio com semente (mulberry32) ----------
  // O estado fica num objeto simples, entao da para guardar/repetir uma luta.
  function criarRng(semente) {
    const st = { s: (semente >>> 0) || 1 };
    const rng = function () {
      st.s = (st.s + 0x6D2B79F5) >>> 0;
      let t = st.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.estado = st;
    rng.int = function (a, b) { return a + Math.floor(rng() * (b - a + 1)); };
    rng.dado = function (faces) { return 1 + Math.floor(rng() * (faces || 6)); };
    rng.escolher = function (lista) { return lista[Math.floor(rng() * lista.length)]; };
    rng.embaralhar = function (lista) {
      const a = lista.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
      return a;
    };
    rng.pesado = function (pesos) { // {chave: peso}
      const ks = Object.keys(pesos); let tot = 0;
      for (const k of ks) tot += pesos[k];
      let r = rng() * tot;
      for (const k of ks) { r -= pesos[k]; if (r < 0) return k; }
      return ks[ks.length - 1];
    };
    return rng;
  }

  function limitar(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- elementos ----------
  function multElemento(D, elAtaque, elAlvo) {
    const E = D.elementos;
    for (const par of E.mutua || []) {
      if ((par[0] === elAtaque && par[1] === elAlvo) || (par[1] === elAtaque && par[0] === elAlvo)) return E.mult.mutua;
    }
    if ((E.vantagem[elAtaque] || []).indexOf(elAlvo) >= 0) return E.mult.vantagem;
    if ((E.vantagem[elAlvo] || []).indexOf(elAtaque) >= 0) return E.mult.desvantagem;
    if ((E.resiste[elAlvo] || []).indexOf(elAtaque) >= 0) return E.mult.resistencia;
    return 1;
  }

  // Resumo para a tela de escolha: 'vantagem' | 'desvantagem' | 'neutro'
  function vantagemEntre(D, elA, elB) {
    const ida = multElemento(D, elA, elB), volta = multElemento(D, elB, elA);
    if (ida > volta) return 'vantagem';
    if (ida < volta) return 'desvantagem';
    return 'neutro';
  }

  // ---------- atributos ----------
  function fatorNivel(D, nivel) {
    const c = D.progressao.crescimento;
    const n = Math.max(1, nivel) - 1;
    if (c.tipo === 'composto') return Math.pow(1 + c.taxa, n);
    return 1 + c.taxa * n;
  }

  // condicao: {bemCuidado:bool, cansado:{atq,def,vel,prec}} (vem do modulo de cuidado)
  function calcularAtributos(D, especieId, nivel, pingentes, condicao) {
    const e = D.especies[especieId];
    if (!e) throw new Error('especie desconhecida: ' + especieId);
    const f = fatorNivel(D, nivel);
    const bonus = { pv: 0, atq: 0, def: 0, vel: 0 };
    let prec = e.prec, energiaInicial = 0, focoMaxExtra = 0, focoInicial = 0, curaVez = 0, critMult = null, bussola = false;
    for (const pid of pingentes || []) {
      const p = D.pingentes[pid];
      if (!p) continue;
      const ef = p.efeito;
      for (const k of ['pv', 'atq', 'def', 'vel']) if (ef[k]) bonus[k] += ef[k];
      if (ef.prec) prec += ef.prec;
      if (ef.energiaInicial) energiaInicial += ef.energiaInicial;
      if (ef.focoMax) focoMaxExtra += ef.focoMax;
      if (ef.focoInicial) focoInicial += ef.focoInicial;
      if (ef.curaVez) curaVez += ef.curaVez;
      if (ef.critMult) critMult = Math.max(critMult || 0, ef.critMult);
      if (ef.bussola) bussola = true;
    }
    const C = D.cuidado.condicao;
    const cond = condicao || {};
    const mult = { pv: 1, atq: 1, def: 1, vel: 1 };
    if (cond.bemCuidado) for (const k in mult) mult[k] *= 1 + C.bonusBem;
    const cans = cond.cansado || {};
    for (const k of ['atq', 'def', 'vel']) if (cans[k]) mult[k] *= 1 - C.penalCansado;
    if (cans.prec) prec -= C.precCansado;
    // limite do bonus de precisao (soma da especie + pingentes)
    prec = Math.min(prec, D.dados.precisaoBonusMax);
    return {
      pv: Math.max(1, Math.round(e.pv * f * (1 + bonus.pv) * mult.pv)),
      atq: e.atq * f * (1 + bonus.atq) * mult.atq,
      def: e.def * f * (1 + bonus.def) * mult.def,
      vel: e.vel * f * (1 + bonus.vel) * mult.vel,
      prec: prec,
      energiaInicial: energiaInicial,
      focoMax: D.luta.focoMax + focoMaxExtra,
      focoInicial: focoInicial + (cond.bemCuidado ? D.luta.focoBemCuidado : 0),
      curaVez: curaVez,
      critMult: critMult,
      bussola: bussola
    };
  }

  // ---------- dados ----------
  function faixaDoTotal(D, total) {
    for (const f of D.dados.faixas) if (total >= f.min && total <= f.max) return f;
    return total < D.dados.minimo ? D.dados.faixas[0] : D.dados.faixas[D.dados.faixas.length - 1];
  }
  function faixaPorId(D, id) {
    for (const f of D.dados.faixas) if (f.id === id) return f;
    return null;
  }

  // d1, d2: faces; mod: precisao - esquiva (ja somados); opc: {bussola, critMult}
  function avaliarRolagem(D, d1, d2, mod, opc) {
    opc = opc || {};
    const soma = d1 + d2;
    const total = limitar(soma + mod, D.dados.minimo, D.dados.maximo);
    let faixa;
    if (d1 === 1 && d2 === 1) faixa = D.dados.faixas[0];
    else if (d1 === D.dados.faces && d2 === D.dados.faces) faixa = D.dados.faixas[D.dados.faixas.length - 1];
    else faixa = faixaDoTotal(D, total);
    let mult = faixa.mult;
    if (faixa.id === 'critico' && opc.critMult) mult = opc.critMult;
    const acertou = faixa.mult > 0;
    const parIgual = d1 === d2 && d1 >= D.dados.duplaMin && d1 <= D.dados.duplaMax;
    const dupla = acertou && (parIgual || (!!opc.bussola && soma === 7));
    return { d1: d1, d2: d2, soma: soma, total: total, faixa: faixa.id, nome: faixa.nome, mult: mult, acertou: acertou, dupla: dupla };
  }

  // Valor esperado do multiplicador para uma precisao (usado em testes e pela CPU dificil)
  function multEsperado(D, mod, opc) {
    let s = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) s += avaliarRolagem(D, a, b, mod, opc).mult;
    return s / 36;
  }

  // ---------- dano ----------
  // mods: multiplicador ja combinado (defender, muralha...)
  function calcularDano(D, poder, atq, defAlvo, mElem, mDado, mods) {
    if (mDado <= 0) return 0;
    const v = Math.round(D.luta.K * poder * fatorAtaqueDefesa(D, atq, defAlvo) * mElem * mDado * (mods == null ? 1 : mods));
    return Math.max(D.luta.danoMinimo, v);
  }

  // Quanto ATQ x DEF pesa no dano. Todas as formas dao 1,0 quando ATQ = DEF.
  //  'razao' (espec):  ATQ / DEF                  -> 16 contra 26 = 0,62
  //  'soma':           2 x ATQ / (ATQ + DEF)      -> 16 contra 26 = 0,76 (menos sensivel)
  //  'potencia':       (ATQ / DEF) ^ expoente     -> expoente 0,5: 16 contra 26 = 0,78
  function fatorAtaqueDefesa(D, atq, def) {
    const f = D.luta.formula || { tipo: 'razao' };
    if (f.tipo === 'soma') return 2 * atq / (atq + def);
    if (f.tipo === 'potencia') return Math.pow(atq / def, f.expoente == null ? 1 : f.expoente);
    return atq / def;
  }

  // ---------- curvas de progressao ----------
  function xpParaProximo(D, nivel) {
    const x = D.progressao.xp;
    return Math.round(x.curvaBase * Math.pow(nivel, x.curvaExp));
  }
  function xpAmizadeParaProximo(D, nivel) {
    const a = D.progressao.amizade;
    return a.curvaBase + a.curvaPorNivel * nivel;
  }

  return {
    criarRng: criarRng,
    limitar: limitar,
    multElemento: multElemento,
    vantagemEntre: vantagemEntre,
    fatorNivel: fatorNivel,
    calcularAtributos: calcularAtributos,
    faixaDoTotal: faixaDoTotal,
    faixaPorId: faixaPorId,
    avaliarRolagem: avaliarRolagem,
    multEsperado: multEsperado,
    calcularDano: calcularDano,
    fatorAtaqueDefesa: fatorAtaqueDefesa,
    xpParaProximo: xpParaProximo,
    xpAmizadeParaProximo: xpAmizadeParaProximo
  };
});

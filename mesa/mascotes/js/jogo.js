/*
 * Arena de Mascotes - motor puro: cuidar, progressao, pingentes, trilha e save.
 * O tempo ("agora", em ms) sempre vem de fora, para dar para testar horas offline.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./regras.js'), require('./luta.js'));
  else { const M = raiz.ArenaMotor; raiz.ArenaMotor = Object.assign(M, { Jogo: fabrica(M, M.Luta) }); }
})(typeof self !== 'undefined' ? self : this, function (R, Luta) {
  'use strict';

  const VERSAO = 2;
  const CHAVE = 'mesa-arena-mascotes';
  const CHAVE_V0 = 'mesa-mascotes-v1'; // prototipo v0
  const NECESSIDADES = ['fome', 'humor', 'energia', 'higiene'];
  const HORA = 3600000;

  function dia(agora) {
    const d = new Date(agora);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function rngDoSave(save) {
    save.semente = ((save.semente || 1) * 1103515245 + 12345) >>> 0;
    return R.criarRng(save.semente);
  }

  // ---------------- criar ----------------
  function novoJogo(D, agora, semente) {
    const cen = {};
    for (const c of D.cenarios) cen[c.id] = { progresso: 0, completo: false };
    return {
      v: VERSAO, criadoEm: agora, semente: (semente >>> 0) || ((agora >>> 0) || 1),
      inicial: null, extras: [], mascotes: [], atual: null, seq: 1,
      amizade: { nivel: 1, xp: 0 },
      estrelas: D.progressao.estrelas.inicial, petiscos: D.cuidado.petiscosIniciais,
      pingentes: [], cenarios: cen, cenarioAtual: D.cenarios[0].id,
      vitorias: 0, derrotas: 0,
      luta: null // luta em andamento (guardarLuta), para continuar depois de recarregar
    };
  }

  function novoMascote(D, save, especie, agora) {
    const e = D.especies[especie];
    const nec = {};
    for (const k of NECESSIDADES) nec[k] = D.cuidado.inicial;
    return {
      id: 'm' + (save.seq++), especie: especie, nome: e.nome, nivel: 1, xp: 0,
      cor: e.cor, destaque: '#ffffff', padrao: 'liso',
      pingentes: D.progressao.slotsPingente.map(function () { return null; }),
      nec: nec, atualizadoEm: agora, dormindo: false,
      petiscosDia: { dia: dia(agora), n: 0 }, recarga: {}
    };
  }

  // ---------------- especies liberadas ----------------
  function especiesLiberadas(D, save) {
    const P = D.progressao;
    const lib = [];
    if (!save.inicial) return P.iniciais.slice(); // ainda vai escolher
    lib.push(save.inicial);
    const outras = P.iniciais.filter(function (e) { return e !== save.inicial; });
    outras.forEach(function (e, i) { if (save.amizade.nivel >= P.liberarIniciaisAmizade[i]) lib.push(e); });
    for (const e in P.liberacao) if (save.amizade.nivel >= P.liberacao[e]) lib.push(e);
    for (const e of save.extras || []) if (lib.indexOf(e) < 0) lib.push(e);
    return lib;
  }
  function nivelParaLiberar(D, save, especie) {
    const P = D.progressao;
    if (P.liberacao[especie]) return P.liberacao[especie];
    const outras = P.iniciais.filter(function (e) { return e !== save.inicial; });
    const i = outras.indexOf(especie);
    return i >= 0 ? P.liberarIniciaisAmizade[i] : 1;
  }

  function escolherInicial(D, save, especie, agora) {
    if (save.inicial) return { erro: 'já escolheu o primeiro mascote' };
    if (D.progressao.iniciais.indexOf(especie) < 0) return { erro: 'escolha entre ' + D.progressao.iniciais.join(', ') };
    save.inicial = especie;
    const m = novoMascote(D, save, especie, agora);
    save.mascotes.push(m);
    save.atual = m.id;
    return { ok: true, mascote: m };
  }

  function adotar(D, save, especie, agora) {
    if (!save.inicial) return escolherInicial(D, save, especie, agora);
    if (especiesLiberadas(D, save).indexOf(especie) < 0) return { erro: 'espécie ainda não liberada (Amizade ' + nivelParaLiberar(D, save, especie) + ')' };
    if (save.mascotes.some(function (m) { return m.especie === especie; })) return { erro: 'você já tem um ' + D.especies[especie].nome };
    if (save.mascotes.length >= D.progressao.timeMax) return { erro: 'time cheio (' + D.progressao.timeMax + '): despeça um para abrir espaço' };
    const m = novoMascote(D, save, especie, agora);
    save.mascotes.push(m);
    return { ok: true, mascote: m };
  }

  // A confirmacao fica na tela; aqui so executa. Pingentes voltam para a mochila.
  function despedir(D, save, id) {
    const i = save.mascotes.findIndex(function (m) { return m.id === id; });
    if (i < 0) return { erro: 'mascote não encontrado' };
    if (save.mascotes.length <= 1) return { erro: 'precisa ficar com pelo menos 1 mascote' };
    const m = save.mascotes[i];
    m.pingentes = m.pingentes.map(function () { return null; });
    save.mascotes.splice(i, 1);
    if (save.atual === id) save.atual = save.mascotes[0].id;
    return { ok: true };
  }

  function mascote(save, id) { return save.mascotes.find(function (m) { return m.id === id; }) || null; }

  // ---------------- cuidar ----------------
  function atualizarCuidado(D, m, agora) {
    let dtH = (agora - m.atualizadoEm) / HORA;
    if (!(dtH > 0)) { if (agora > m.atualizadoEm) m.atualizadoEm = agora; return; }
    dtH = Math.min(dtH, D.cuidado.offlineMaxHoras);
    const q = D.cuidado.queda;
    m.nec.fome -= q.fome * dtH;
    m.nec.humor -= q.humor * dtH;
    m.nec.higiene -= q.higiene * dtH;
    if (m.dormindo) {
      const ganhoH = D.cuidado.sono.ganho * 60 / D.cuidado.sono.cadaMin;
      const falta = (100 - m.nec.energia) / ganhoH;
      if (dtH >= falta) {
        m.nec.energia = 100 - q.energia * (dtH - falta);
        m.dormindo = false; // acorda sozinho quando enche
      } else m.nec.energia += ganhoH * dtH;
    } else m.nec.energia -= q.energia * dtH;
    // arredonda (3 casas) para a conta com fracao nao deixar 14,9999 no lugar de 15
    for (const k of NECESSIDADES) m.nec[k] = R.limitar(Math.round(m.nec[k] * 1000) / 1000, 0, 100);
    m.atualizadoEm = agora;
  }
  function atualizarTudo(D, save, agora) { for (const m of save.mascotes) atualizarCuidado(D, m, agora); }

  function cuidar(D, save, id, acao, agora) {
    const m = mascote(save, id);
    if (!m) return { erro: 'mascote não encontrado' };
    atualizarCuidado(D, m, agora);
    const A = D.cuidado.acoes[acao];
    if (!A) return { erro: 'ação desconhecida' };
    if (acao === 'dormir') {
      m.dormindo = !m.dormindo;
      return darAmizadeCuidado(D, save, m, acao, agora, { ok: true, dormindo: m.dormindo });
    }
    if (m.dormindo) return { erro: m.nome + ' está dormindo' };
    if (A.precisaEnergia && m.nec.energia < A.precisaEnergia) return { erro: m.nome + ' está sem energia para isso' };
    if (A.maxDia) {
      if (m.petiscosDia.dia !== dia(agora)) m.petiscosDia = { dia: dia(agora), n: 0 };
      if (m.petiscosDia.n >= A.maxDia) return { erro: 'máximo de ' + A.maxDia + ' petiscos por dia' };
    }
    if (A.gastaPetisco) {
      if (save.petiscos <= 0) return { erro: 'sem petiscos (compre com Estrelas)' };
      save.petiscos--;
    }
    if (A.maxDia) m.petiscosDia.n++;
    for (const k in A.muda) m.nec[k] = R.limitar(Math.round((m.nec[k] + A.muda[k]) * 1000) / 1000, 0, 100);
    return darAmizadeCuidado(D, save, m, acao, agora, { ok: true });
  }

  function darAmizadeCuidado(D, save, m, acao, agora, res) {
    const A = D.progressao.amizade;
    const ultimo = m.recarga[acao] || 0;
    if (agora - ultimo >= A.recargaCuidadoMin * 60000) {
      m.recarga[acao] = agora;
      res.amizade = ganharAmizade(D, save, A.xpCuidado);
    } else res.amizade = { xp: 0, recarga: true };
    return res;
  }

  function condicao(D, m) {
    const C = D.cuidado.condicao;
    const n = m.nec;
    const bem = NECESSIDADES.every(function (k) { return n[k] >= C.bem; });
    const cansado = {};
    const nomes = [];
    for (const k of NECESSIDADES) if (n[k] < C.cansado) { cansado[C.ligacao[k]] = true; nomes.push(k); }
    let podeLutar = true, motivo = null;
    if (m.dormindo) { podeLutar = false; motivo = 'está dormindo'; }
    else if (n.energia < C.energiaMinLuta) { podeLutar = false; motivo = 'sem energia: precisa dormir'; }
    return { bemCuidado: bem, cansado: cansado, cansadoEm: nomes, podeLutar: podeLutar, motivo: motivo,
      rotulo: bem ? 'Bem cuidado' : nomes.length ? 'Cansado' : 'Normal' };
  }

  // ---------------- amizade e estrelas ----------------
  function ganharAmizade(D, save, xp) {
    const antes = especiesLiberadas(D, save);
    const a = save.amizade;
    const r = { xp: xp, subiu: [], pingentes: [], novasEspecies: [], estrelas: 0 };
    a.xp += xp;
    while (a.xp >= R.xpAmizadeParaProximo(D, a.nivel)) {
      a.xp -= R.xpAmizadeParaProximo(D, a.nivel);
      a.nivel++;
      r.subiu.push(a.nivel);
      save.estrelas += D.progressao.estrelas.amizadeNivel;
      r.estrelas += D.progressao.estrelas.amizadeNivel;
      if (D.progressao.amizade.marcosPingente.indexOf(a.nivel) >= 0) r.pingentes.push(darPingente(D, save, D.progressao.drops.pesos));
    }
    const depois = especiesLiberadas(D, save);
    r.novasEspecies = depois.filter(function (e) { return antes.indexOf(e) < 0; });
    return r;
  }

  // ---------------- pingentes ----------------
  function darPingente(D, save, pesos) {
    const rng = rngDoSave(save);
    const rar = rng.pesado(pesos);
    const lista = Object.keys(D.pingentes).filter(function (k) { return D.pingentes[k].raridade === rar; });
    const tipo = rng.escolher(lista);
    const p = { id: 'p' + (save.seq++), tipo: tipo };
    save.pingentes.push(p);
    return p;
  }
  function slotsLiberados(D, m) { return D.progressao.slotsPingente.filter(function (n) { return m.nivel >= n; }).length; }
  function ondeEsta(save, pid) {
    for (const m of save.mascotes) { const i = m.pingentes.indexOf(pid); if (i >= 0) return { mascote: m, slot: i }; }
    return null;
  }
  function equipar(D, save, mid, slot, pid) {
    const m = mascote(save, mid);
    if (!m) return { erro: 'mascote não encontrado' };
    if (slot < 0 || slot >= slotsLiberados(D, m)) return { erro: 'espaço trancado (libera no nível ' + D.progressao.slotsPingente[slot] + ')' };
    const p = save.pingentes.find(function (x) { return x.id === pid; });
    if (!p) return { erro: 'pingente não encontrado' };
    const repetido = m.pingentes.some(function (q, i) {
      if (!q || i === slot) return false;
      const pq = save.pingentes.find(function (x) { return x.id === q; });
      return pq && pq.tipo === p.tipo;
    });
    if (repetido) return { erro: 'esse mascote já usa um ' + D.pingentes[p.tipo].nome };
    const atual = ondeEsta(save, pid);
    if (atual) atual.mascote.pingentes[atual.slot] = null;
    m.pingentes[slot] = pid;
    return { ok: true };
  }
  function desequipar(D, save, mid, slot) {
    const m = mascote(save, mid);
    if (!m) return { erro: 'mascote não encontrado' };
    m.pingentes[slot] = null;
    return { ok: true };
  }
  function tiposEquipados(save, m) {
    return m.pingentes.filter(Boolean).map(function (pid) {
      const p = save.pingentes.find(function (x) { return x.id === pid; });
      return p ? p.tipo : null;
    }).filter(Boolean);
  }

  // ---------------- loja e visual ----------------
  function comprarPetisco(D, save) {
    const c = D.progressao.loja.petisco;
    if (save.estrelas < c) return { erro: 'faltam Estrelas' };
    save.estrelas -= c; save.petiscos++;
    return { ok: true };
  }
  function personalizar(D, save, mid, mudanca) {
    const m = mascote(save, mid);
    if (!m) return { erro: 'mascote não encontrado' };
    const c = D.progressao.loja.cosmetico;
    if (save.estrelas < c) return { erro: 'faltam Estrelas (' + c + ')' };
    if (mudanca.padrao && D.personalizacao.padroes.indexOf(mudanca.padrao) < 0) return { erro: 'padrão inválido' };
    save.estrelas -= c;
    for (const k of ['cor', 'destaque', 'padrao', 'nome']) if (mudanca[k]) m[k] = String(mudanca[k]).slice(0, 20);
    return { ok: true };
  }

  // ---------------- cenarios e trilha ----------------
  function cenarioLiberado(D, save, cid) {
    const i = D.cenarios.findIndex(function (c) { return c.id === cid; });
    if (i < 0) return false;
    if (i === 0) return true;
    const ant = D.cenarios[i - 1];
    return save.cenarios[ant.id].completo || save.amizade.nivel >= D.cenarios[i].amizade;
  }
  function nivelTrilha(D, cen, luta) { // luta 1..10
    const T = D.trilha;
    if (luta >= T.lutas) return cen.nivelBase + Math.floor((T.lutas - 2) / T.subidaACada) + T.chefeNiveis;
    return cen.nivelBase + Math.floor((luta - 1) / T.subidaACada);
  }

  // ---------------- montar e concluir luta ----------------
  // cfg: {modo, tipo:'rapida'|'trilha', dificuldade, mascotes:[ids], cenario, semente}
  function montarLuta(D, save, cfg, agora) {
    atualizarTudo(D, save, agora);
    const modo = cfg.modo === '2x2' ? '2x2' : '1x1';
    const max = modo === '2x2' ? 2 : 1 + D.luta.reservasMax;
    const ms = (cfg.mascotes || []).map(function (id) { return mascote(save, id); }).filter(Boolean).slice(0, max);
    if (modo === '2x2' && ms.length < 2) return { erro: 'escolha 2 mascotes para o 2x2' };
    if (!ms.length) return { erro: 'escolha um mascote' };
    for (const m of ms) { const c = condicao(D, m); if (!c.podeLutar) return { erro: m.nome + ' ' + c.motivo }; }
    const rng = R.criarRng(cfg.semente != null ? cfg.semente : rngDoSave(save).int(1, 2e9));
    const tipo = cfg.tipo === 'trilha' ? 'trilha' : 'rapida';
    const cen = D.cenarios.find(function (c) { return c.id === (cfg.cenario || save.cenarioAtual); }) || D.cenarios[0];
    if (tipo === 'trilha' && !cenarioLiberado(D, save, cen.id)) return { erro: 'cenário trancado' };

    const meu = ms.map(function (m) {
      return { especie: m.especie, nivel: m.nivel, nome: m.nome, pingentes: tiposEquipados(save, m), condicao: condicao(D, m), ref: m.id };
    });
    // time da CPU
    const qtd = modo === '2x2' ? 2 : ms.length;
    let pool = tipo === 'trilha' ? cen.especies.slice() : Object.keys(D.especies);
    pool = rng.embaralhar(pool);
    const lutaTrilha = tipo === 'trilha' ? Math.min(D.trilha.lutas, save.cenarios[cen.id].progresso + 1) : 0;
    const chefe = tipo === 'trilha' && lutaTrilha >= D.trilha.lutas;
    const cpu = [];
    for (let i = 0; i < qtd; i++) {
      const esp = pool[i % pool.length];
      let nivel = tipo === 'trilha' ? nivelTrilha(D, cen, chefe && i > 0 ? D.trilha.lutas - 1 : lutaTrilha) : ms[Math.min(i, ms.length - 1)].nivel;
      nivel = R.limitar(nivel, 1, D.progressao.nivelMax);
      const u = { especie: esp, nivel: nivel, nome: D.especies[esp].nome + (chefe && i === 0 ? ' Chefe' : ' CPU') };
      if (chefe && i === 0) { u.pvMult = D.trilha.chefePv; u.chefe = true; }
      cpu.push(u);
    }
    // custo de lutar
    const custo = D.cuidado.custoLuta;
    for (const m of ms) {
      m.nec.energia = R.limitar(m.nec.energia - custo.energia, 0, 100);
      m.nec.fome = R.limitar(m.nec.fome - custo.fome, 0, 100);
    }
    const luta = Luta.criarLuta(D, {
      modo: modo, semente: rng.int(1, 2e9),
      lados: [{ nome: 'Você', humano: cfg.humano !== false, cpu: cfg.dificuldade || 'normal', unidades: meu },
              { nome: chefe ? 'Chefe' : 'CPU', humano: false, cpu: cfg.dificuldade || 'normal', unidades: cpu }]
    });
    const ctx = { modo: modo, tipo: tipo, cenario: cen.id, lutaTrilha: lutaTrilha, chefe: chefe, dificuldade: cfg.dificuldade || 'normal',
      mascotes: ms.map(function (m) { return m.id; }), nivelInimigo: Math.round(cpu.reduce(function (s, u) { return s + u.nivel; }, 0) / cpu.length) };
    return { ok: true, luta: luta, contexto: ctx };
  }

  // Luta em andamento dentro do save. Uma gravacao so: ou vale a luta, ou vale o resultado, nunca os dois.
  function guardarLuta(save, ctx, luta, guia) {
    save.luta = { ctx: JSON.parse(JSON.stringify(ctx)), luta: Luta.exportar(luta), guia: guia || null };
  }
  // null = nao ha luta. {erro} = luta estragada: devolve o custo de lutar, para ninguem perder por defeito.
  function retomarLuta(D, save) {
    const g = save.luta;
    if (!g) return null;
    try {
      const luta = Luta.importar(D, g.luta), ctx = g.ctx;
      if (ctx.concluida || !D.cenarios.some(function (c) { return c.id === ctx.cenario; }) || !ctx.mascotes.every(function (id) { return mascote(save, id); })) throw new Error('contexto inválido');
      return { ok: true, luta: luta, contexto: ctx, guia: g.guia || null };
    } catch (e) {
      save.luta = null;
      const ids = g.ctx && Array.isArray(g.ctx.mascotes) ? g.ctx.mascotes : [];
      for (const id of ids) {
        const m = mascote(save, id);
        if (!m) continue;
        m.nec.energia = R.limitar(m.nec.energia + D.cuidado.custoLuta.energia, 0, 100);
        m.nec.fome = R.limitar(m.nec.fome + D.cuidado.custoLuta.fome, 0, 100);
      }
      return { erro: e.message };
    }
  }

  function ganharXpMascote(D, m, xp) {
    const r = { xp: xp, de: m.nivel, para: m.nivel };
    if (m.nivel >= D.progressao.nivelMax) return r;
    m.xp += xp;
    while (m.nivel < D.progressao.nivelMax && m.xp >= R.xpParaProximo(D, m.nivel)) {
      m.xp -= R.xpParaProximo(D, m.nivel);
      m.nivel++;
    }
    if (m.nivel >= D.progressao.nivelMax) m.xp = 0;
    r.para = m.nivel;
    return r;
  }

  function concluirLuta(D, save, ctx, luta, agora) {
    if (!luta.fim) return { erro: 'luta não terminou' };
    if (ctx.concluida) return { erro: 'luta já registrada' };
    ctx.concluida = true;
    save.luta = null;
    const venceu = luta.fim.vencedor === 0;
    const P = D.progressao;
    const res = { venceu: venceu, empate: luta.fim.vencedor === -1, mascotes: [], pingentes: [], estrelas: 0, amizade: null, cenarioLiberado: null, trilha: null };
    const xp = venceu ? P.xp.vitoriaBase + P.xp.vitoriaPorNivel * ctx.nivelInimigo : P.xp.derrota;
    for (const id of ctx.mascotes) {
      const m = mascote(save, id);
      if (!m) continue;
      const r = ganharXpMascote(D, m, xp);
      r.id = id; r.nome = m.nome; r.subiu = r.para > r.de;
      res.mascotes.push(r);
    }
    if (venceu) { save.vitorias++; res.estrelas += P.estrelas.vitoria + P.estrelas.porNivelInimigo * ctx.nivelInimigo; }
    else { save.derrotas++; res.estrelas += P.estrelas.derrota; }
    if (venceu) {
      const rng = rngDoSave(save);
      if (ctx.chefe) {
        res.estrelas += P.estrelas.chefe;
        res.pingentes.push(darPingente(D, save, P.drops.pesosChefe));
      } else if (rng() < P.drops.chanceVitoria) res.pingentes.push(darPingente(D, save, P.drops.pesos));
      if (ctx.tipo === 'trilha') {
        const st = save.cenarios[ctx.cenario];
        st.progresso = Math.min(D.trilha.lutas, st.progresso + 1);
        res.trilha = { cenario: ctx.cenario, progresso: st.progresso };
        if (ctx.chefe && !st.completo) {
          st.completo = true;
          const i = D.cenarios.findIndex(function (c) { return c.id === ctx.cenario; });
          if (D.cenarios[i + 1]) res.cenarioLiberado = D.cenarios[i + 1].id;
        }
      }
    }
    save.estrelas += res.estrelas;
    res.amizade = ganharAmizade(D, save, venceu ? P.amizade.xpVitoria : P.amizade.xpDerrota);
    res.pingentes = res.pingentes.concat(res.amizade.pingentes);
    return res;
  }

  // ---------------- save ----------------
  const MIGRACOES = {
    // v1 = prototipo v0 (chave antiga) -> v2
    1: function (D, velho, agora) {
      const s = novoJogo(D, agora, velho.seq || 1);
      const lista = (velho.mascotes || []).filter(function (m) { return D.especies[m.especie]; });
      const vistos = {};
      for (const m of lista) {
        if (vistos[m.especie] || s.mascotes.length >= D.progressao.timeMax) continue;
        vistos[m.especie] = true;
        const n = novoMascote(D, s, m.especie, agora);
        n.nome = m.nome || n.nome;
        n.nivel = R.limitar(m.nivel || 1, 1, D.progressao.nivelMax);
        s.mascotes.push(n);
      }
      if (s.mascotes.length) {
        s.inicial = D.progressao.iniciais.indexOf(s.mascotes[0].especie) >= 0 ? s.mascotes[0].especie : D.progressao.iniciais[0];
        s.atual = s.mascotes[0].id;
        // quem ja tinha uma especie continua com ela, mesmo se a Amizade ainda nao liberou
        s.extras = s.mascotes.map(function (m) { return m.especie; });
      }
      s.vitorias = velho.vitorias || 0;
      s.derrotas = velho.derrotas || 0;
      s.v = 2;
      return s;
    }
  };

  function migrar(D, obj, agora) {
    let s = obj;
    let guarda = 0;
    while (s && s.v < VERSAO && guarda++ < 20) {
      const f = MIGRACOES[s.v];
      if (!f) throw new Error('save sem migração da versão ' + s.v);
      s = f(D, s, agora);
    }
    // campos novos que podem faltar (saves da mesma versao, mas antigos)
    const base = novoJogo(D, agora, s.semente);
    for (const k in base) if (s[k] === undefined) s[k] = base[k];
    for (const c of D.cenarios) if (!s.cenarios[c.id]) s.cenarios[c.id] = { progresso: 0, completo: false };
    return s;
  }

  function salvar(storage, save) {
    storage.setItem(CHAVE, JSON.stringify(save));
  }

  // Devolve {save, origem:'novo'|'v2'|'migrado', aviso}
  function carregar(D, storage, agora) {
    let txt = storage.getItem(CHAVE);
    if (txt) {
      try {
        const s = migrar(D, JSON.parse(txt), agora);
        atualizarTudo(D, s, agora);
        return { save: s, origem: 'v' + VERSAO };
      } catch (e) {
        storage.setItem(CHAVE + '-corrompido', txt);
        return { save: novoJogo(D, agora), origem: 'novo', aviso: 'save ilegível guardado como ' + CHAVE + '-corrompido' };
      }
    }
    txt = storage.getItem(CHAVE_V0);
    if (txt) {
      try {
        const velho = JSON.parse(txt);
        const s = migrar(D, Object.assign({}, velho, { v: 1 }), agora);
        salvar(storage, s);
        return { save: s, origem: 'migrado' };
      } catch (e) { /* ignora save v0 quebrado */ }
    }
    return { save: novoJogo(D, agora), origem: 'novo' };
  }

  return {
    VERSAO: VERSAO, CHAVE: CHAVE, CHAVE_V0: CHAVE_V0, NECESSIDADES: NECESSIDADES,
    novoJogo: novoJogo, especiesLiberadas: especiesLiberadas, nivelParaLiberar: nivelParaLiberar,
    escolherInicial: escolherInicial, adotar: adotar, despedir: despedir, mascote: mascote,
    atualizarCuidado: atualizarCuidado, atualizarTudo: atualizarTudo, cuidar: cuidar, condicao: condicao,
    ganharAmizade: ganharAmizade, darPingente: darPingente, slotsLiberados: slotsLiberados,
    equipar: equipar, desequipar: desequipar, tiposEquipados: tiposEquipados, ondeEsta: ondeEsta,
    comprarPetisco: comprarPetisco, personalizar: personalizar,
    cenarioLiberado: cenarioLiberado, nivelTrilha: nivelTrilha,
    guardarLuta: guardarLuta, retomarLuta: retomarLuta,
    montarLuta: montarLuta, concluirLuta: concluirLuta, ganharXpMascote: ganharXpMascote,
    migrar: migrar, salvar: salvar, carregar: carregar
  };
});

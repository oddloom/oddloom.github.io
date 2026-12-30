/*
 * Arena de Mascotes - motor puro: maquina de estados da luta.
 *
 * Fases:  'proximo'  -> o motor escolhe a proxima vez (avancar)
 *         'acao'     -> a unidade da vez escolhe a acao (jogador: jogadorAcao)
 *         'rolar'    -> falta rolar os 2 dados (jogador: jogadorRolar)
 *         'decidir'  -> dados na mesa; pode gastar Foco (jogadorRolarDeNovo) ou aceitar (jogadorConfirmar)
 *         'substituir' -> 1x1: o mascote caiu e o jogador escolhe quem entra (jogadorSubstituir)
 *         'fim'
 * A CPU passa pelas mesmas fases, mas decide sozinha dentro de avancar().
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./regras.js'), require('./cpu.js'));
  else { const M = raiz.ArenaMotor; raiz.ArenaMotor = Object.assign(M, { Luta: fabrica(M, M.CPU) }); }
})(typeof self !== 'undefined' ? self : this, function (R, CPU) {
  'use strict';

  // ---------------- criacao ----------------
  function criarUnidade(L, lado, idx, def) {
    const D = L.D;
    const esp = D.especies[def.especie];
    const a = R.calcularAtributos(D, def.especie, def.nivel || 1, def.pingentes || [], def.condicao || null);
    const pvMax = Math.round(a.pv * (def.pvMult || 1));
    return {
      id: 'L' + lado + 'U' + idx, lado: lado, idx: idx, ref: def.ref == null ? null : def.ref,
      especie: def.especie, nome: def.nome || esp.nome, nivel: def.nivel || 1, elemento: esp.elemento, especial: esp.especial,
      pvMax: pvMax, pv: pvMax, atq: a.atq, def: a.def, vel: a.vel, prec: a.prec,
      // fator de nivel guardado para o ajuste de dano (ver danoEm)
      fNivel: R.fatorNivel(D, def.nivel || 1),
      critMult: a.critMult, bussola: a.bussola, curaVez: a.curaVez,
      energia: Math.min(D.luta.energiaMax, D.luta.energiaInicial + a.energiaInicial),
      focoMax: a.focoMax, foco: Math.min(a.focoMax, a.focoInicial),
      ef: { queimadura: 0, enraizado: false, lento: 0, defBuff: 0, precMenos: 0, defendendo: false, contra: false, imuneRaiz: 0 },
      usos: {}, // quantas vezes usou cada especial nesta luta (limite e decaimento da cura)
      acoes: 0, ultimaAcao: null, caiu: false, chefe: !!def.chefe,
      pingentes: (def.pingentes || []).slice(), condicao: def.condicao || null
    };
  }

  // cfg: { modo:'1x1'|'2x2', semente, limiteRodadas?, lados:[{nome, humano, cpu, unidades:[{especie,nivel,nome,pingentes,condicao,pvMult,chefe,ref}]}, x2] }
  function criarLuta(D, cfg) {
    const modo = cfg.modo === '2x2' ? '2x2' : '1x1';
    const L = {
      D: D, rng: R.criarRng(cfg.semente == null ? Date.now() : cfg.semente), modo: modo,
      limite: cfg.limiteRodadas || D.luta.limiteRodadas,
      lados: [], rodada: 0, ordem: [], pos: 0,
      fase: 'proximo', vez: null, pendente: null, substituir: null,
      ultimaRolagem: null, log: [], eventos: [], fim: null
    };
    for (let s = 0; s < 2; s++) {
      const c = cfg.lados[s];
      const maxUn = modo === '2x2' ? 2 : 1 + D.luta.reservasMax;
      const defs = c.unidades.slice(0, maxUn);
      if (modo === '2x2' && defs.length < 2) throw new Error('2x2 precisa de 2 mascotes por lado');
      if (!defs.length) throw new Error('lado sem mascotes');
      const lado = { nome: c.nome || (s === 0 ? 'Você' : 'CPU'), humano: !!c.humano, cpu: c.cpu || 'normal', unidades: [], ativos: [], muralha: { turnos: 0, dono: null, mult: 1 } };
      L.lados.push(lado);
      defs.forEach(function (d, i) { lado.unidades.push(criarUnidade(L, s, i, d)); });
      lado.ativos = modo === '2x2' ? [lado.unidades[0].id, lado.unidades[1].id] : [lado.unidades[0].id];
    }
    registrar(L, 'Começa a luta ' + modo + ': ' + nomesLado(L, 0) + ' x ' + nomesLado(L, 1), { tipo: 'inicio' });
    return L;
  }

  // ---------------- ajudantes ----------------
  function unid(L, id) {
    const s = +id.charAt(1);
    return L.lados[s].unidades[+id.slice(3)];
  }
  function nomesLado(L, s) { return L.lados[s].ativos.map(function (id) { return unid(L, id).nome; }).join(' e '); }
  function estaAtivo(L, u) { return L.lados[u.lado].ativos.indexOf(u.id) >= 0; }
  function ativosVivos(L, s) { return L.lados[s].ativos.map(function (id) { return unid(L, id); }).filter(function (x) { return x.pv > 0; }); }
  function inimigos(L, u) { return ativosVivos(L, 1 - u.lado); }
  function aliados(L, u) { return ativosVivos(L, u.lado); }
  function reservas(L, s) {
    const lado = L.lados[s];
    return lado.unidades.filter(function (x) { return x.pv > 0 && lado.ativos.indexOf(x.id) < 0; });
  }
  function vivos(L, s) { return L.lados[s].unidades.filter(function (x) { return x.pv > 0; }); }
  function velEfetiva(L, u) { return u.vel * (u.ef.lento > 0 ? 1 - L.D.duplas.agua.lentoPct : 1); }
  function defEfetiva(L, u) { return u.def * (u.ef.defBuff > 0 ? 1 + L.D.duplas.terra.defPct : 1); }
  function modRolagem(L, u, alvo) {
    const esquiva = alvo && alvo.esquiva ? alvo.esquiva : 0; // reservado: nenhuma fonte de Esquiva na espec v1
    return u.prec - (u.ef.precMenos > 0 ? u.ef.precMenos : 0) - esquiva;
  }
  function danoEm(L, atk, alvo, poder, mDado) {
    const D = L.D;
    const mElem = R.multElemento(D, atk.elemento, alvo.elemento);
    let mods = 1;
    if (alvo.ef.defendendo) mods *= D.luta.defender;
    const m = L.lados[alvo.lado].muralha;
    if (m.turnos > 0) mods *= m.mult;
    return R.calcularDano(D, poder, atk.atq, defEfetiva(L, alvo), mElem, mDado, mods * fatorDanoNivel(D, atk, alvo));
  }
  // Na formula da espec, ATQ/DEF se cancelam entre niveis e so o PV cresce: no nivel 30 a luta duraria 3x mais.
  // Com "danoPorNivel": "media", o dano e multiplicado pela media geometrica dos fatores de nivel dos dois:
  // a duracao fica igual em qualquer nivel e a vantagem de quem tem nivel maior continua a mesma da espec.
  function fatorDanoNivel(D, atk, alvo) {
    if (D.luta.danoPorNivel === 'media') return Math.sqrt(atk.fNivel * alvo.fNivel);
    if (D.luta.danoPorNivel === 'atacante') return atk.fNivel;
    return 1;
  }
  function registrar(L, texto, ev) {
    L.log.push(texto);
    L.eventos.push(Object.assign({ texto: texto, rodada: L.rodada }, ev || {}));
  }
  function ganharFoco(u, n) { u.foco = Math.min(u.focoMax, u.foco + n); }
  function pvTxt(u) { return u.nome + ' ficou com ' + u.pv + ' PV'; }

  // Por que o especial nao pode ser usado agora (null = pode)
  function motivoEspecial(L, u) {
    const esp = L.D.especiais[u.especial];
    if (u.energia < esp.custo) return 'precisa ' + esp.custo + ' de Energia';
    if (esp.tipo === 'muralha' && L.lados[u.lado].muralha.turnos > 0) return 'Muralha já está ativa';
    if (esp.usosMax && (u.usos[u.especial] || 0) >= esp.usosMax) return 'já usou ' + esp.usosMax + 'x nesta luta';
    return null;
  }

  const H = { motivoEspecial: motivoEspecial, unid: unid, inimigos: inimigos, aliados: aliados, reservas: reservas, modRolagem: modRolagem, danoEm: danoEm };

  // ---------------- rodada e vez ----------------
  function novaRodada(L) {
    if (L.rodada > 0) {
      for (const lado of L.lados) {
        const m = lado.muralha;
        if (m.turnos > 0) {
          const dono = m.dono ? unid(L, m.dono) : null;
          if (!dono || dono.pv <= 0 || !estaAtivo(L, dono)) m.turnos--;
        }
      }
    }
    if (L.rodada >= L.limite) { terminarPorLimite(L); return; }
    L.rodada++;
    const lista = ativosVivos(L, 0).concat(ativosVivos(L, 1));
    const chave = {};
    for (const u of lista) chave[u.id] = L.rng();
    lista.sort(function (a, b) {
      const va = velEfetiva(L, a), vb = velEfetiva(L, b);
      if (va !== vb) return vb - va;
      return chave[a.id] - chave[b.id];
    });
    L.ordem = lista.map(function (u) { return u.id; });
    L.pos = 0;
    registrar(L, '— Rodada ' + L.rodada + ' —', { tipo: 'rodada' });
  }

  function iniciarVez(L, u) {
    const D = L.D;
    u.ef.defendendo = false;
    u.ef.contra = false;
    u.energia = Math.min(D.luta.energiaMax, u.energia + D.luta.energiaPorVez);
    if (u.curaVez && u.pv < u.pvMax) {
      const c = Math.min(u.pvMax - u.pv, Math.max(1, Math.round(u.pvMax * u.curaVez)));
      u.pv += c;
      registrar(L, u.nome + ' recuperou ' + c + ' PV (Coração)', { tipo: 'cura', unidade: u.id, valor: c });
    }
    if (u.ef.queimadura > 0) {
      const q = Math.max(1, Math.round(u.pvMax * D.luta.queimaduraPct));
      u.pv = Math.max(0, u.pv - q);
      u.ef.queimadura--;
      registrar(L, u.nome + ' sofreu ' + q + ' de Queimadura, ' + pvTxt(u), { tipo: 'queimadura', unidade: u.id, valor: q });
      if (u.pv <= 0) { terminarVez(L, u, true); return; }
    }
    if (u.ef.lento > 0) u.ef.lento--;
    if (u.ef.defBuff > 0) u.ef.defBuff--;
    const m = L.lados[u.lado].muralha;
    if (m.turnos > 0 && m.dono === u.id) m.turnos--;
    if (u.ef.imuneRaiz > 0) u.ef.imuneRaiz--;
    if (u.ef.enraizado) {
      u.ef.enraizado = false;
      // depois de perder a vez, fica imune a Raizes por N vezes proprias (0 = regra da espec)
      u.ef.imuneRaiz = D.luta.imuneRaizTurnos || 0;
      registrar(L, u.nome + ' está Enraizado e perdeu a vez', { tipo: 'enraizado', unidade: u.id });
      terminarVez(L, u, true);
      return;
    }
    L.vez = u.id;
    L.fase = 'acao';
  }

  function terminarVez(L, u, semAcao) {
    L.pendente = null;
    L.vez = null;
    L.pos++;
    L.fase = 'proximo';
    verificarSaidas(L);
  }

  function verificarSaidas(L) {
    if (L.fim) return;
    for (const lado of L.lados) {
      for (const id of lado.ativos.slice()) {
        const x = unid(L, id);
        if (x.pv <= 0 && !x.caiu) {
          x.caiu = true;
          registrar(L, x.nome + ' caiu e saiu da luta', { tipo: 'caiu', unidade: x.id });
        }
      }
      lado.ativos = lado.ativos.filter(function (id) { return unid(L, id).pv > 0; });
    }
    const v0 = vivos(L, 0).length, v1 = vivos(L, 1).length;
    if (!v0 || !v1) {
      encerrar(L, v0 ? 0 : v1 ? 1 : -1, 'nocaute');
      return;
    }
    if (L.modo === '1x1') {
      for (let s = 0; s < 2; s++) {
        if (L.lados[s].ativos.length === 0) {
          if (L.lados[s].humano) { L.fase = 'substituir'; L.substituir = s; return; }
          entrar(L, s, CPU.escolherSubstituto(L, H, s));
        }
      }
    }
  }

  function entrar(L, s, id) {
    const u = unid(L, id);
    L.lados[s].ativos = [id];
    registrar(L, u.nome + ' entrou na luta', { tipo: 'entrou', unidade: id });
  }

  function encerrar(L, vencedor, motivo) {
    L.fim = { vencedor: vencedor, motivo: motivo, rodadas: L.rodada };
    L.fase = 'fim';
    L.vez = null;
    L.pendente = null;
    const txt = vencedor === -1 ? 'Empate!' : (L.lados[vencedor].nome + ' venceu' + (motivo === 'limite' ? ' no limite de rodadas (mais PV)' : motivo === 'desistiu' ? ' (o outro lado desistiu)' : '') + '!');
    registrar(L, txt, { tipo: 'fim', vencedor: vencedor, motivo: motivo });
  }

  function pctLado(L, s) {
    let pv = 0, max = 0;
    for (const u of L.lados[s].unidades) { pv += Math.max(0, u.pv); max += u.pvMax; }
    return pv / max;
  }

  function terminarPorLimite(L) {
    const a = pctLado(L, 0), b = pctLado(L, 1);
    encerrar(L, a > b ? 0 : b > a ? 1 : -1, 'limite');
  }

  // ---------------- acoes ----------------
  // Lista o que a unidade pode fazer agora (para a tela e para validar)
  function opcoes(L, u) {
    const D = L.D;
    const esp = D.especiais[u.especial];
    const inim = inimigos(L, u).map(function (x) { return x.id; });
    const ali = aliados(L, u).map(function (x) { return x.id; });
    const motivo = motivoEspecial(L, u);
    return {
      atacar: inim,
      especial: { nome: esp.nome, custo: esp.custo, tipo: esp.tipo, alvo: esp.alvo, pode: !motivo, motivo: motivo,
        alvos: esp.alvo === 'aliado' ? ali : esp.alvo === 'inimigo' ? inim : [] },
      defender: true,
      trocar: L.modo === '1x1' ? reservas(L, u.lado).map(function (x) { return x.id; }) : []
    };
  }

  function validar(L, u, acao) {
    const op = opcoes(L, u);
    switch (acao && acao.tipo) {
      case 'atacar': return op.atacar.indexOf(acao.alvo) >= 0 ? null : 'alvo inválido';
      case 'defender': return null;
      case 'trocar': return op.trocar.indexOf(acao.troca) >= 0 ? null : 'troca inválida';
      case 'especial':
        if (!op.especial.pode) return op.especial.motivo;
        if (op.especial.alvo === 'inimigo' || op.especial.alvo === 'aliado') return op.especial.alvos.indexOf(acao.alvo) >= 0 ? null : 'alvo inválido';
        return null;
      default: return 'ação inválida';
    }
  }

  function executar(L, u, acao) {
    const D = L.D;
    const erro = validar(L, u, acao);
    if (erro) throw new Error(u.nome + ': ' + erro);
    u.acoes++;
    u.ultimaAcao = acao.tipo;
    if (acao.tipo === 'defender') {
      u.ef.defendendo = true;
      ganharFoco(u, 1);
      const d = L.rng.dado(D.dados.faces);
      u.ef.contra = d >= D.luta.contraFace;
      L.ultimaRolagem = { unidade: u.id, tipo: 'defender', dados: [d] };
      registrar(L, u.nome + ' defendeu e rolou ' + d + (u.ef.contra ? ': Contra-ataque pronto!' : ''), { tipo: 'defender', unidade: u.id, dados: [d], contra: u.ef.contra });
      terminarVez(L, u);
      return;
    }
    if (acao.tipo === 'trocar') {
      const novo = unid(L, acao.troca);
      const lado = L.lados[u.lado];
      lado.ativos[lado.ativos.indexOf(u.id)] = novo.id;
      // quem sai perde os efeitos temporarios (bons e ruins)
      u.ef = { queimadura: 0, enraizado: false, lento: 0, defBuff: 0, precMenos: 0, defendendo: false, contra: false, imuneRaiz: 0 };
      registrar(L, u.nome + ' voltou e ' + novo.nome + ' entrou', { tipo: 'trocar', unidade: u.id, entrou: novo.id });
      terminarVez(L, u);
      return;
    }
    if (acao.tipo === 'atacar') {
      L.pendente = { tipo: 'dano', nome: 'Ataque', poder: 1, alvos: [acao.alvo], i: 0, rolagem: null, efeito: null };
      L.fase = 'rolar';
      return;
    }
    // especial
    const esp = D.especiais[u.especial];
    const usosAntes = u.usos[u.especial] || 0;
    u.usos[u.especial] = usosAntes + 1;
    u.energia -= esp.custo;
    if (esp.tipo === 'muralha') {
      L.lados[u.lado].muralha = { turnos: esp.turnos, dono: u.id, mult: esp.mult };
      registrar(L, u.nome + ' usou ' + esp.nome + ': o time leva menos dano por ' + esp.turnos + ' turnos', { tipo: 'muralha', unidade: u.id });
      terminarVez(L, u);
      return;
    }
    if (esp.tipo === 'cura') {
      L.pendente = { tipo: 'cura', nome: esp.nome, alvos: [acao.alvo || u.id], i: 0, rolagem: null, tabela: esp.curaPorFaixa,
        // cura cai a cada uso na mesma luta (decaimento 1 = regra da espec)
        fator: Math.pow(esp.decaimento == null ? 1 : esp.decaimento, usosAntes) };
      L.fase = 'rolar';
      return;
    }
    const alvos = esp.alvo === 'todos' ? inimigos(L, u).map(function (x) { return x.id; }) : [acao.alvo];
    L.pendente = { tipo: 'dano', nome: esp.nome, poder: esp.poder, alvos: alvos, i: 0, rolagem: null, efeito: esp.efeito || null };
    registrar(L, u.nome + ' usou ' + esp.nome, { tipo: 'especial', unidade: u.id, especial: u.especial });
    L.fase = 'rolar';
  }

  function rolar(L) {
    const u = unid(L, L.vez);
    const p = L.pendente;
    const f = L.D.dados.faces;
    p.rolagem = { d1: L.rng.dado(f), d2: L.rng.dado(f), rerolou: false };
    p.rolagem.original = [p.rolagem.d1, p.rolagem.d2];
    L.fase = 'decidir';
    return previa(L, u);
  }

  function previa(L, u) {
    const p = L.pendente;
    const alvo = unid(L, p.alvos[p.i]);
    const r = R.avaliarRolagem(L.D, p.rolagem.d1, p.rolagem.d2, modRolagem(L, u, alvo), { bussola: u.bussola, critMult: u.critMult });
    r.unidade = u.id; r.alvo = alvo.id; r.rerolou = p.rolagem.rerolou; r.mod = modRolagem(L, u, alvo);
    L.ultimaRolagem = r;
    return r;
  }

  function rolarDeNovo(L, i) {
    const u = unid(L, L.vez);
    const p = L.pendente;
    if (u.foco <= 0 || p.rolagem.rerolou) throw new Error('sem Foco ou já rolou de novo');
    u.foco--;
    const antes = i === 0 ? p.rolagem.d1 : p.rolagem.d2;
    const novo = L.rng.dado(L.D.dados.faces);
    if (i === 0) p.rolagem.d1 = novo; else p.rolagem.d2 = novo;
    p.rolagem.rerolou = true;
    registrar(L, u.nome + ' gastou Foco e rolou de novo um dado: ' + antes + ' virou ' + novo, { tipo: 'foco', unidade: u.id, dado: i, antes: antes, depois: novo });
    return previa(L, u);
  }

  function aplicarEfeito(L, atk, alvo, ef, origem) {
    const D = L.D;
    const sufixo = origem === 'dupla' ? ' (dupla!)' : '';
    if (ef.queimadura && alvo.pv > 0) {
      alvo.ef.queimadura = Math.max(alvo.ef.queimadura, ef.queimadura);
      registrar(L, alvo.nome + ' pegou Queimadura' + sufixo, { tipo: 'efeito', efeito: 'queimadura', unidade: alvo.id });
    }
    if (ef.enraizar && alvo.pv > 0 && alvo.ef.imuneRaiz > 0) {
      registrar(L, alvo.nome + ' resistiu às Raízes' + sufixo, { tipo: 'efeito', efeito: 'imune', unidade: alvo.id });
    } else if (ef.enraizar && alvo.pv > 0) {
      if (!alvo.ef.enraizado) registrar(L, alvo.nome + ' ficou Enraizado' + sufixo, { tipo: 'efeito', efeito: 'enraizado', unidade: alvo.id });
      alvo.ef.enraizado = true;
    }
    if (ef.lento && alvo.pv > 0) {
      alvo.ef.lento = Math.max(alvo.ef.lento, ef.lento);
      registrar(L, alvo.nome + ' ficou mais lento' + sufixo, { tipo: 'efeito', efeito: 'lento', unidade: alvo.id });
    }
    if (ef.precMenos && alvo.pv > 0) {
      alvo.ef.precMenos = ef.precMenos;
      registrar(L, alvo.nome + ' ficou ofuscado (-1 Precisão)' + sufixo, { tipo: 'efeito', efeito: 'ofuscado', unidade: alvo.id });
    }
    if (ef.roubarEnergia && alvo.energia > 0) {
      const n = Math.min(ef.roubarEnergia, alvo.energia);
      alvo.energia -= n;
      atk.energia = Math.min(D.luta.energiaMax, atk.energia + n);
      registrar(L, atk.nome + ' roubou ' + n + ' Energia de ' + alvo.nome + sufixo, { tipo: 'efeito', efeito: 'roubo', unidade: atk.id, alvo: alvo.id });
    }
    if (ef.curaPct && atk.pv > 0) {
      const c = Math.min(atk.pvMax - atk.pv, Math.round(atk.pvMax * ef.curaPct));
      atk.pv += c;
      registrar(L, atk.nome + ' recuperou ' + c + ' PV' + sufixo, { tipo: 'cura', unidade: atk.id, valor: c });
    }
    if (ef.defBuff && atk.pv > 0) {
      atk.ef.defBuff = Math.max(atk.ef.defBuff, ef.defBuff);
      registrar(L, atk.nome + ' endureceu (+DEF)' + sufixo, { tipo: 'efeito', efeito: 'defBuff', unidade: atk.id });
    }
  }

  function aplicarRolagem(L) {
    const D = L.D;
    const u = unid(L, L.vez);
    const p = L.pendente;
    const alvo = unid(L, p.alvos[p.i]);
    const r = previa(L, u);
    if (u.ef.precMenos > 0) u.ef.precMenos = 0; // ofuscado vale so para uma rolagem
    const cabeca = u.nome + ' rolou ' + r.d1 + '+' + r.d2 + (r.mod ? (r.mod > 0 ? '+' : '') + r.mod : '') + ' = ' + r.total + ', ' + r.nome;
    if (p.tipo === 'cura') {
      const c = Math.min(alvo.pvMax - alvo.pv, Math.round(alvo.pvMax * p.tabela[r.faixa] * (p.fator == null ? 1 : p.fator)));
      alvo.pv += c;
      r.cura = c;
      registrar(L, cabeca + ', ' + p.nome + ' curou ' + c + ' PV, ' + pvTxt(alvo), { tipo: 'rolagem', rolagem: r, unidade: u.id, alvo: alvo.id, cura: c });
    } else if (!r.acertou || alvo.pv <= 0) {
      r.dano = 0;
      registrar(L, cabeca + ', ' + alvo.nome + ' não levou dano', { tipo: 'rolagem', rolagem: r, unidade: u.id, alvo: alvo.id, dano: 0 });
    } else {
      // variacao extra por golpe (0 = regra da espec): o dano sorteia entre (1-v) e (1+v)
      const v = L.D.dados.variacao || 0;
      const mDado = v ? r.mult * (1 + v * (2 * L.rng() - 1)) : r.mult;
      const dano = danoEm(L, u, alvo, p.poder, mDado);
      alvo.pv = Math.max(0, alvo.pv - dano);
      r.dano = dano;
      registrar(L, cabeca + ', ' + dano + ' de dano, ' + pvTxt(alvo), { tipo: 'rolagem', rolagem: r, unidade: u.id, alvo: alvo.id, dano: dano });
      if (r.faixa === 'critico' && alvo.pv > 0) ganharFoco(alvo, 1);
      // Reacao (regra nova, 0 = espec): quem leva golpe com vantagem de elemento ganha Energia e/ou Foco
      const reacao = D.luta.reacaoVantagem;
      if (reacao && alvo.pv > 0 && R.multElemento(D, u.elemento, alvo.elemento) > R.multElemento(D, alvo.elemento, u.elemento)) {
        if (reacao.energia) alvo.energia = Math.min(D.luta.energiaMax, alvo.energia + reacao.energia);
        if (reacao.foco) ganharFoco(alvo, reacao.foco);
        registrar(L, alvo.nome + ' reagiu ao golpe de elemento' + (reacao.energia ? ' (+' + reacao.energia + ' Energia)' : '') + (reacao.foco ? ' (+' + reacao.foco + ' Foco)' : ''), { tipo: 'efeito', efeito: 'reacao', unidade: alvo.id });
      }
      if (p.efeito) aplicarEfeito(L, u, alvo, p.efeito, 'especial');
      if (r.dupla) aplicarEfeito(L, u, alvo, D.duplas[u.elemento].efeito, 'dupla');
      if (alvo.ef.contra && alvo.pv > 0) {
        alvo.ef.contra = false;
        const c = danoEm(L, alvo, u, D.luta.contraPoder, 1);
        u.pv = Math.max(0, u.pv - c);
        registrar(L, alvo.nome + ' contra-atacou: ' + c + ' de dano, ' + pvTxt(u), { tipo: 'contra', unidade: alvo.id, alvo: u.id, dano: c });
      }
    }
    p.i++;
    if (p.i < p.alvos.length && u.pv > 0) { p.rolagem = null; L.fase = 'rolar'; }
    else terminarVez(L, u);
    return r;
  }

  // ---------------- laco principal ----------------
  function turnoCPU(L, u) {
    executar(L, u, CPU.decidir(L, H, u));
    while (L.vez === u.id && (L.fase === 'rolar' || L.fase === 'decidir')) {
      if (L.fase === 'rolar') rolar(L);
      const i = CPU.decidirFoco(L, H, u);
      if (i != null) rolarDeNovo(L, i);
      aplicarRolagem(L);
    }
  }

  // Avanca ate precisar do jogador ou acabar. opc.umaVez: para depois de uma vez da CPU (para a tela animar).
  function avancar(L, opc) {
    let vezes = 0;
    while (!L.fim) {
      if (L.fase === 'substituir') return L;
      if (L.fase === 'acao' || L.fase === 'rolar' || L.fase === 'decidir') {
        const u = unid(L, L.vez);
        if (L.lados[u.lado].humano) return L;
        if (opc && opc.umaVez && vezes >= 1) return L;
        turnoCPU(L, u);
        vezes++;
        continue;
      }
      if (L.pos >= L.ordem.length) { novaRodada(L); continue; }
      const u = unid(L, L.ordem[L.pos]);
      if (u.pv <= 0 || !estaAtivo(L, u)) { L.pos++; continue; }
      iniciarVez(L, u);
    }
    return L;
  }

  // ---------------- API do jogador ----------------
  function vezDoJogador(L) {
    if (!L.vez) return null;
    const u = unid(L, L.vez);
    return L.lados[u.lado].humano ? u : null;
  }
  function jogadorAcao(L, acao) {
    const u = vezDoJogador(L);
    if (!u || L.fase !== 'acao') throw new Error('não é a vez do jogador');
    executar(L, u, acao);
    return L;
  }
  function jogadorRolar(L) {
    const u = vezDoJogador(L);
    if (!u || L.fase !== 'rolar') throw new Error('não é hora de rolar');
    const r = rolar(L);
    if (u.foco <= 0) aplicarRolagem(L); // sem Foco nao ha decisao
    return r;
  }
  function jogadorRolarDeNovo(L, i) {
    const u = vezDoJogador(L);
    if (!u || L.fase !== 'decidir') throw new Error('não há dados na mesa');
    rolarDeNovo(L, i);
    return aplicarRolagem(L);
  }
  function jogadorConfirmar(L) {
    const u = vezDoJogador(L);
    if (!u || L.fase !== 'decidir') throw new Error('não há dados na mesa');
    return aplicarRolagem(L);
  }
  function jogadorSubstituir(L, id) {
    if (L.fase !== 'substituir') throw new Error('ninguém para substituir');
    const s = L.substituir;
    if (reservas(L, s).map(function (x) { return x.id; }).indexOf(id) < 0) throw new Error('reserva inválida');
    entrar(L, s, id);
    L.substituir = null;
    L.fase = 'proximo';
    verificarSaidas(L);
    return L;
  }

  // O lado s desiste: o outro vence.
  function desistir(L, s) {
    if (!L.fim) encerrar(L, 1 - s, 'desistiu');
    return L;
  }

  // ---------------- guardar e retomar ----------------
  // Copia tudo que decide o futuro da luta, inclusive onde o sorteio parou: recarregar nao da nova rolagem.
  const CAMPOS = ['modo', 'limite', 'lados', 'rodada', 'ordem', 'pos', 'fase', 'vez', 'pendente', 'substituir', 'ultimaRolagem', 'fim'];
  function exportar(L) {
    const g = { v: 1, sorteio: L.rng.estado.s, eventos: L.eventos.slice(-60) };
    for (const k of CAMPOS) g[k] = L[k];
    return JSON.parse(JSON.stringify(g));
  }
  function importar(D, guardada) {
    const g = JSON.parse(JSON.stringify(guardada));
    if (!g || g.v !== 1 || typeof g.sorteio !== 'number') throw new Error('luta guardada inválida');
    const L = { D: D, rng: R.criarRng(1), log: [], eventos: g.eventos };
    for (const k of CAMPOS) { if (g[k] === undefined) throw new Error('luta guardada sem ' + k); L[k] = g[k]; }
    L.rng.estado.s = g.sorteio;
    L.log = L.eventos.map(function (e) { return e.texto; });
    for (const lado of L.lados) for (const u of lado.unidades) if (!D.especies[u.especie] || !D.especiais[u.especial] || !Number.isFinite(u.pv) || !(u.pv >= 0 && u.pv <= u.pvMax)) throw new Error('mascote inválido na luta guardada');
    if (L.vez) unid(L, L.vez).id;
    return L;
  }

  // Luta inteira CPU x CPU (simulacao)
  function simularLuta(D, cfg) {
    const L = criarLuta(D, cfg);
    avancar(L);
    return L;
  }

  return {
    exportar: exportar, importar: importar,
    criarLuta: criarLuta, avancar: avancar, simularLuta: simularLuta,
    opcoes: opcoes, unid: unid, ativosVivos: ativosVivos, reservas: reservas, inimigos: inimigos, aliados: aliados,
    velEfetiva: velEfetiva, danoEm: danoEm, modRolagem: modRolagem, pctLado: pctLado, vezDoJogador: vezDoJogador,
    jogadorAcao: jogadorAcao, jogadorRolar: jogadorRolar, jogadorRolarDeNovo: jogadorRolarDeNovo,
    jogadorConfirmar: jogadorConfirmar, jogadorSubstituir: jogadorSubstituir, desistir: desistir,
    // internos expostos para testes
    _iniciarVez: iniciarVez, _aplicarEfeito: aplicarEfeito, _executar: executar, _rolar: rolar, _rolarDeNovo: rolarDeNovo, _aplicarRolagem: aplicarRolagem
  };
});

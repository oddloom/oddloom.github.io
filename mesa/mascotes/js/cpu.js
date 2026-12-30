/*
 * Arena de Mascotes - motor puro: CPU (Facil / Normal / Dificil).
 * Recebe o estado da luta (L), a unidade da vez (u) e um objeto H com ajudantes do modulo de luta.
 * Nao altera o estado: so devolve decisoes.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./regras.js'));
  else raiz.ArenaMotor = Object.assign(raiz.ArenaMotor || {}, { CPU: fabrica(raiz.ArenaMotor) });
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  function pct(x) { return x.pv / x.pvMax; }

  // Ordena alvos: vantagem de elemento primeiro, depois menos PV (%)
  function ordenarAlvos(L, u, lista) {
    const D = L.D;
    return lista.slice().sort(function (a, b) {
      const ma = R.multElemento(D, u.elemento, a.elemento), mb = R.multElemento(D, u.elemento, b.elemento);
      if (ma !== mb) return mb - ma;
      return pct(a) - pct(b);
    });
  }

  // Quanto o confronto favorece x contra y (>1 bom para x)
  function placarConfronto(L, x, y) {
    return R.multElemento(L.D, x.elemento, y.elemento) / R.multElemento(L.D, y.elemento, x.elemento);
  }

  function danoEsperado(L, H, u, alvo, poder) {
    const D = L.D;
    const mDado = R.multEsperado(D, H.modRolagem(L, u, alvo), { bussola: u.bussola, critMult: u.critMult });
    return H.danoEm(L, u, alvo, poder, mDado);
  }

  function especialPossivel(L, H, u) {
    if (H.motivoEspecial(L, u)) return null;
    return L.D.especiais[u.especial];
  }

  // ---------------- Pensar (Dificil) ----------------
  // Para cada jogada possivel, imagina varias lutas ate o fim e fica com a que mais vence.
  // Honesto: usa so o que esta na tela (vida, Energia, Foco, efeitos) e dados PROPRIOS. O sorteio da luta (L.rng)
  // nunca e lido nem gasto aqui, entao a CPU nao sabe que numero vai sair. Tambem nao ha bonus de dano, vida ou dados.
  const PENSAR = { lutas: 6, rodadas: 4 };
  let LutaMod = null;
  function luta() {
    if (!LutaMod) LutaMod = (typeof module === 'object' && module.exports) ? require('./luta.js') : (typeof self !== 'undefined' ? self : this).ArenaMotor.Luta;
    return LutaMod;
  }
  // Semente do pensamento: sai so do que esta visivel. Mesma situacao = mesma jogada (vale tambem apos recarregar a pagina).
  function sementeVisivel(L) {
    let h = 2166136261;
    const t = L.rodada + '|' + L.pos + '|' + L.lados.map(function (l) { return l.unidades.map(function (x) { return x.id + x.pv + ',' + x.energia + ',' + x.foco; }).join(';'); }).join('|');
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  // log e eventos que nao guardam nada: a luta imaginada nao aparece para ninguem
  const MUDO = { push: function () {} };
  function copiarUnidade(x) { return Object.assign({}, x, { ef: Object.assign({}, x.ef), usos: Object.assign({}, x.usos) }); }
  function imaginar(L, semente) {
    const p = L.pendente;
    return { D: L.D, rng: R.criarRng(semente), modo: L.modo, limite: Math.min(L.limite, L.rodada + PENSAR.rodadas), rodada: L.rodada, pos: L.pos, fase: L.fase, vez: L.vez,
      lados: L.lados.map(function (l) { return { nome: l.nome, humano: false, cpu: 'normal', unidades: l.unidades.map(copiarUnidade), ativos: l.ativos.slice(), muralha: Object.assign({}, l.muralha) }; }),
      ordem: L.ordem.slice(), pendente: p && Object.assign({}, p, { rolagem: p.rolagem && Object.assign({}, p.rolagem) }),
      substituir: null, ultimaRolagem: null, log: MUDO, eventos: MUDO, fim: null };
  }
  // Termina a vez que ja tem dados pendentes e segue a luta imaginada
  function completar(M, c, H, id, focoFixo) {
    while (!c.fim && c.vez === id && (c.fase === 'rolar' || c.fase === 'decidir')) {
      if (c.fase === 'rolar') M._rolar(c);
      const i = focoFixo !== undefined ? focoFixo : decidirFoco(c, H, H.unid(c, id));
      focoFixo = undefined;
      if (i != null) M._rolarDeNovo(c, i);
      M._aplicarRolagem(c);
    }
    M.avancar(c);
    const eu = +id.charAt(1);
    if (c.fim.motivo === 'nocaute') return c.fim.vencedor === eu ? 1 : c.fim.vencedor === -1 ? 0.5 : 0;
    return 0.5 + 0.5 * (M.pctLado(c, eu) - M.pctLado(c, 1 - eu));
  }
  function melhorDe(L, opcoes, jogar) {
    const base = sementeVisivel(L);
    let melhor = 0, mp = -1;
    opcoes.forEach(function (o, i) {
      let s = 0;
      for (let k = 0; k < PENSAR.lutas; k++) s += jogar(imaginar(L, (base + k * 7919) >>> 0), o);
      if (s > mp + 1e-9) { mp = s; melhor = i; }
    });
    return opcoes[melhor];
  }
  function pensarAcao(L, H, u) {
    const M = luta(), op = M.opcoes(L, u), lista = [];
    op.atacar.forEach(function (a) { lista.push({ tipo: 'atacar', alvo: a }); });
    if (op.especial.pode) {
      if (op.especial.alvos.length) op.especial.alvos.forEach(function (a) { lista.push({ tipo: 'especial', alvo: a }); });
      else lista.push({ tipo: 'especial' });
    }
    lista.push({ tipo: 'defender' });
    if (u.ultimaAcao !== 'trocar') op.trocar.forEach(function (r) { lista.push({ tipo: 'trocar', troca: r }); });
    return melhorDe(L, lista, function (c, a) { M._executar(c, H.unid(c, u.id), a); return completar(M, c, H, u.id); });
  }
  function pensarFoco(L, H, u) {
    const M = luta();
    return melhorDe(L, [null, 0, 1], function (c, i) { return completar(M, c, H, u.id, i); });
  }


  // ---------------- Facil ----------------
  // Joga ao acaso e hesita: guarda a vez com frequencia, mesmo sem precisar, e nao escolhe o melhor alvo.
  // "atacar" e a chance de atacar logo. No 1x1 so ha um alvo para errar, entao a hesitacao pesa mais.
  const FACIL = { '1x1': { atacar: 0.5 }, '2x2': { atacar: 0.8 } };
  function decidirFacil(L, H, u) {
    const C = FACIL[L.modo];
    const inim = H.inimigos(L, u);
    const alvo = L.rng.escolher(inim);
    if (L.rng() < C.atacar) return { tipo: 'atacar', alvo: alvo.id };
    const esp = especialPossivel(L, H, u);
    if (esp && L.rng() < 0.5) {
      if (esp.tipo === 'cura') return { tipo: 'especial', alvo: L.rng.escolher(H.aliados(L, u)).id };
      return { tipo: 'especial', alvo: alvo.id };
    }
    return { tipo: 'defender' };
  }

  // ---------------- Normal e Dificil ----------------
  function decidirNormal(L, H, u, dificil) {
    const D = L.D;
    const C = dificil ? D.cpu.dificil : D.cpu.normal;
    const inim = ordenarAlvos(L, u, H.inimigos(L, u));
    let alvo = inim[0];

    // Dificil: prefere o alvo que da para derrubar agora
    if (dificil) {
      for (const t of inim) if (danoEsperado(L, H, u, t, 1) >= t.pv) { alvo = t; break; }
    }

    // Dificil: troca no 1x1 quando esta em desvantagem de elemento
    if (dificil && C.trocaDesvantagem && L.modo === '1x1' && u.ultimaAcao !== 'trocar' && pct(u) > 0.25) {
      const e = inim[0];
      const atual = placarConfronto(L, u, e);
      if (atual < 1) {
        let melhor = null, mp = atual;
        for (const r of H.reservas(L, u.lado)) {
          const p = placarConfronto(L, r, e) * (0.5 + 0.5 * pct(r));
          if (p > mp && placarConfronto(L, r, e) >= 1) { melhor = r; mp = p; }
        }
        if (melhor) return { tipo: 'trocar', troca: melhor.id };
      }
    }

    // Defende com pouca vida (nao duas vezes seguidas, para nao travar a luta)
    if (pct(u) < C.defenderAbaixo && u.ultimaAcao !== 'defender') return { tipo: 'defender' };

    const esp = especialPossivel(L, H, u);
    if (esp) {
      const cheio = u.energia >= D.luta.energiaMax;
      if (esp.tipo === 'cura') {
        const aliados = H.aliados(L, u).sort(function (a, b) { return pct(a) - pct(b); });
        const fraco = aliados[0];
        const limiar = (dificil && cheio) ? Math.max(C.curarAbaixo, 0.7) : C.curarAbaixo;
        if (fraco && pct(fraco) < limiar) return { tipo: 'especial', alvo: fraco.id };
      } else if (esp.tipo === 'muralha') {
        return { tipo: 'especial' };
      } else if (esp.tipo === 'dano') {
        if (esp.alvo === 'todos') {
          // contra um alvo so, 0,7x e pior que um ataque normal: guarda
          if (inim.length >= 2) return { tipo: 'especial' };
        } else {
          let t = alvo;
          const ef = esp.efeito || {};
          let semAlvo = false;
          if (ef.enraizar) {
            const livre = inim.filter(function (x) { return !x.ef.enraizado && !(x.ef.imuneRaiz > 0); });
            if (livre.length) t = ordenarAlvos(L, u, livre)[0];
            // todos imunes as Raizes: so gasta Energia se nao houver regra de imunidade (comportamento da v1)
            else if (D.luta.imuneRaizTurnos) semAlvo = true;
          }
          if (semAlvo) return { tipo: 'atacar', alvo: alvo.id };
          if (!dificil) return { tipo: 'especial', alvo: t.id };
          // Dificil: guarda energia para o especial certo
          const mElem = R.multElemento(D, u.elemento, t.elemento);
          let bom = mElem >= 1;
          if (ef.queimadura && t.ef.queimadura >= ef.queimadura) bom = bom && cheio;
          if (ef.roubarEnergia && t.energia === 0) bom = bom && cheio;
          // se o ataque normal ja derruba, nao gasta
          if (danoEsperado(L, H, u, t, 1) >= t.pv) bom = false;
          if (bom || (cheio && mElem >= 1)) return { tipo: 'especial', alvo: t.id };
        }
      }
    }
    return { tipo: 'atacar', alvo: alvo.id };
  }

  function decidir(L, H, u) {
    const nivel = L.lados[u.lado].cpu || 'normal';
    if (nivel === 'facil') return decidirFacil(L, H, u);
    if (nivel === 'dificil') return pensarAcao(L, H, u) || decidirNormal(L, H, u, true);
    return decidirNormal(L, H, u, false);
  }

  // Foco: devolve o indice do dado (0 ou 1) para rolar de novo, ou null
  function decidirFoco(L, H, u) {
    const nivel = L.lados[u.lado].cpu || 'normal';
    const p = L.pendente;
    if (!p || !p.rolagem || p.rolagem.rerolou || u.foco <= 0) return null;
    if (nivel === 'dificil') return pensarFoco(L, H, u);
    const C = L.D.cpu[nivel];
    if (!C.usaFoco) return null;
    const D = L.D;
    const alvo = H.unid(L, p.alvos[p.i]);
    const mod = H.modRolagem(L, u, alvo);
    const opc = { bussola: u.bussola, critMult: u.critMult };
    const d = [p.rolagem.d1, p.rolagem.d2];
    const valor = function (a, b) {
      const r = R.avaliarRolagem(D, a, b, mod, opc);
      return p.tipo === 'cura' ? p.tabela[r.faixa] / p.tabela.acerto : r.mult;
    };
    if (C.usaFoco === 'errou-raspao') {
      const r = R.avaliarRolagem(D, d[0], d[1], mod, opc);
      if (r.faixa === 'errou' || r.faixa === 'raspao') return d[0] <= d[1] ? 0 : 1;
      return null;
    }
    // valor esperado
    const atual = valor(d[0], d[1]);
    let melhor = null, ganho = 0.12;
    for (let i = 0; i < 2; i++) {
      let s = 0;
      for (let f = 1; f <= 6; f++) s += i === 0 ? valor(f, d[1]) : valor(d[0], f);
      const g = s / 6 - atual;
      if (g > ganho) { ganho = g; melhor = i; }
    }
    return melhor;
  }

  // Quem entra quando o mascote em campo cai (1x1)
  function escolherSubstituto(L, H, lado) {
    const nivel = L.lados[lado].cpu || 'normal';
    const res = H.reservas(L, lado);
    if (!res.length) return null;
    if (nivel === 'facil') return L.rng.escolher(res).id;
    const outro = L.lados[1 - lado];
    const e = outro.ativos.map(function (id) { return H.unid(L, id); }).filter(function (x) { return x.pv > 0; })[0];
    if (!e) return res[0].id;
    let melhor = res[0], mp = -1;
    for (const r of res) {
      const p = placarConfronto(L, r, e) * (0.5 + 0.5 * pct(r));
      if (p > mp) { mp = p; melhor = r; }
    }
    return melhor.id;
  }

  return { decidir: decidir, decidirFoco: decidirFoco, escolherSubstituto: escolherSubstituto, ordenarAlvos: ordenarAlvos, PENSAR: PENSAR, FACIL: FACIL };
});

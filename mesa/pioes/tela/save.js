/* Save próprio, versionado. Não toca em nenhum outro save da Mesa. */
(() => {
  const CHAVE = 'mesa-arena-pioes', D = PIAO_DADOS;
  const novo = () => ({ v: 1, piao: ['estrela', 'mola', 'borracha'], topo: 'corte', nivel: 'facil', copa: 0, vitorias: 0, lutas: 0, guia: false, som: true, vibrar: true, lado: 'meio', tudo: false });
  // O que está liberado sai do progresso (1ª luta e Copa); não é guardado à parte, então não tem como ficar errado
  function abertas(s) {
    if (s.tudo) return new Set([...Object.values(D.pecas).flatMap(Object.keys), ...Object.keys(D.topos)]);
    return new Set([...D.inicio.pecas, ...D.inicio.topos, ...(s.lutas > 0 ? D.primeira : []), ...D.copa.slice(0, s.copa).map(r => r.libera.peca || r.libera.topo)]);
  }
  function comoAbre(k) { const r = D.copa.find(r => (r.libera.peca || r.libera.topo) === k); return r ? r.quem : null; } // rival que libera, ou null = 1ª luta
  function sofecha(s) { const a = abertas(s), n = novo(); s.piao.forEach((k, i) => { if (!a.has(k)) s.piao[i] = n.piao[i]; }); if (!a.has(s.topo)) s.topo = n.topo; return s; }
  // aceita só o que é válido; campo estragado volta ao padrão
  function limpa(x) {
    const s = novo(); if (!x || typeof x !== 'object') return s;
    const g = ['anel', 'corpo', 'ponta'], tem = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
    if (Array.isArray(x.piao) && g.every((k, i) => tem(D.pecas[k], x.piao[i]))) s.piao = x.piao.slice(0, 3);
    if (tem(D.topos, x.topo)) s.topo = x.topo; if (tem(D.cpu, x.nivel)) s.nivel = x.nivel; if (['esquerda', 'meio', 'direita'].includes(x.lado)) s.lado = x.lado;
    for (const k of ['copa', 'vitorias', 'lutas']) if (Number.isInteger(x[k]) && x[k] >= 0) s[k] = x[k]; s.copa = Math.min(s.copa, D.copa.length);
    for (const k of ['guia', 'som', 'vibrar', 'tudo']) if (typeof x[k] === 'boolean') s[k] = x[k];
    if (!D.prototipo) s.tudo = false;
    return sofecha(s);
  }
  let s; try { s = limpa(JSON.parse(localStorage.getItem(CHAVE))); } catch (e) { s = novo(); }
  window.PiaoSave = { CHAVE, s, limpa, abertas: () => abertas(s), comoAbre, sofecha: () => sofecha(s), grava() { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* sem espaço ou bloqueado: joga sem gravar */ } } };
})();

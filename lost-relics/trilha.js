// Lost Relics v1: trilha de vitorias com 5 vasos (abre na F21 para nao colidir com a batalha F20).
(function (root) {
  'use strict';
  const ESTAGIOS = [
    ['lineH'],
    ['lineH', 'barrel'],
    ['lineH', 'barrel', 'beetle'],
    ['lineH', 'barrel', 'barrel', 'beetle'],
    ['lineH', 'barrel', 'barrel', 'beetle', 'idol'],
  ];
  const ABRE_NA_FASE = 21;

  function especiaisDaTrilha(streak, faseId, modo) {
    if (faseId < ABRE_NA_FASE || modo !== 'normal') return [];
    const n = Math.min(5, streak | 0);
    return n ? ESTAGIOS[n - 1].slice() : [];
  }

  function diamantesEmDobro(streak, faseId, modo) {
    if (faseId != null && faseId < ABRE_NA_FASE) return false;
    if (modo && modo !== 'normal') return false;
    return (streak | 0) >= 5;
  }

  function colocar(state, lista, rand) {
    const livres = [];
    state.grid.forEach((row, r) => row.forEach((c, k) => {
      if (c && c.kind === 'gem' && !c.special && !c.vine) livres.push([r, k]);
    }));
    const placed = [];
    const rng = rand || Math.random;
    lista.forEach((esp) => {
      if (!livres.length) return;
      const [r, k] = livres.splice(Math.floor(rng() * livres.length), 1)[0];
      const cel = state.grid[r][k];
      cel.special = esp === 'lineH' ? (rng() < 0.5 ? 'lineH' : 'lineV') : esp;
      if (esp === 'idol') cel.color = null;
      placed.push({ x: k, y: r, special: cel.special, piece: cel });
    });
    return placed;
  }

  root.LRTrilha = { ESTAGIOS, ABRE_NA_FASE, especiaisDaTrilha, diamantesEmDobro, colocar };
  if (typeof module !== 'undefined') module.exports = root.LRTrilha;
})(typeof window !== 'undefined' ? window : globalThis);

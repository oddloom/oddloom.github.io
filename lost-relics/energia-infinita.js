// Relógio de energia: somente o servidor fornece a data; performance.now mede
// a passagem do tempo durante esta sessão. Não usa o relógio do dispositivo.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LREnergiaInfinita = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DURACOES = Object.freeze([15, 30, 60, 180, 1440]);
  function criar(opts) {
    const mono = opts.monotonic, parede = opts.parede, buscar = opts.buscar;
    let origem = null, t0 = 0, parede0 = 0, sequencia = 0;
    function invalidar() { origem = null; sequencia++; }
    function agora() {
      if (origem === null) return null;
      const elapsed = mono() - t0;
      // A hora local só detecta salto ou suspensão: nunca calcula o prêmio.
      const wallElapsed = parede() - parede0;
      if (!Number.isFinite(elapsed) || elapsed < 0 || !Number.isFinite(wallElapsed) || Math.abs(wallElapsed - elapsed) > 5000) { invalidar(); return null; }
      return origem + elapsed;
    }
    async function sincronizar() {
      const seq = ++sequencia;
      try {
        const resposta = await buscar();
        if (seq !== sequencia) return false;
        if (!Number.isFinite(resposta) || resposta < 1) { invalidar(); return false; }
        origem = resposta; t0 = mono(); parede0 = parede();
        return true;
      } catch (_) { if (seq === sequencia) invalidar(); return false; }
    }
    function restante(save) {
      const now = agora();
      if (now === null) return null;
      return Math.max(0, (+save.energiaInfinitaAte || 0) - now);
    }
    function conceder(save, minutos) {
      if (!DURACOES.includes(minutos)) return false;
      const now = agora();
      if (now === null) return false;
      save.energiaInfinitaAte = Math.max(now, +save.energiaInfinitaAte || 0) + minutos * 60000;
      return true;
    }
    // Cada origem entrega um identificador estável para não repetir um prêmio.
    // Sem hora confiável, conserva o prêmio pendente até haver conexão.
    function registrar(save, id, minutos) {
      if (typeof id !== 'string' || !/^[a-zA-Z0-9:_-]{1,120}$/.test(id) || !DURACOES.includes(minutos)) return false;
      const events = save.energiaInfinitaEventos || (save.energiaInfinitaEventos = {});
      if (Object.prototype.hasOwnProperty.call(events, id)) return false;
      events[id] = { minutos, ate: 0 };
      return true;
    }
    function ativarPendentes(save) {
      const now = agora();
      if (now === null) return false;
      const events = save.energiaInfinitaEventos || {};
      let mudou = false;
      for (const id of Object.keys(events).sort()) {
        const e = events[id];
        if (!e || e.ate || !DURACOES.includes(e.minutos)) continue;
        e.inicio = now;
        mudou = true;
      }
      if (mudou) {
        const ativos = Object.entries(events).filter(([, e]) => e && DURACOES.includes(e.minutos) && (+e.inicio > 0 || +e.ate > 0));
        ativos.sort((a, b) => ((+a[1].inicio || (+a[1].ate - a[1].minutos * 60000)) - (+b[1].inicio || (+b[1].ate - b[1].minutos * 60000))) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
        let ate = 0;
        for (const [, e] of ativos) {
          const inicio = +e.inicio || (+e.ate - e.minutos * 60000);
          e.inicio = inicio;
          e.ate = Math.max(ate, inicio) + e.minutos * 60000;
          ate = e.ate;
        }
        save.energiaInfinitaAte = Math.max(ate, +save.energiaInfinitaAte || 0);
      }
      return mudou;
    }
    return { sincronizar, invalidar, agora, restante, conceder, registrar, ativarPendentes };
  }
  return { DURACOES, criar };
});

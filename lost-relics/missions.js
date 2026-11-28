// Missões diárias e semanais (28/11). Só lógica: sem tela, sem rede, funciona offline.
// Poucas por vez (2 do dia + 2 da semana) e variando. Só a missão mais difícil da semana dá diamantes.
// Estado em save.missions = { d: período do dia, w: período da semana }, cada um:
//   { key, p: { id: contagem }, s: { id: { fase: 1 } } (fases diferentes), c: { id: 1 } (resgatadas) }
(function (root) {
  'use strict';
  const DEFS = {
    // do dia: moedas ou item
    win2: { goal: 2, reward: { coins: 40 } },
    stars5: { goal: 5, reward: { coins: 60 } },
    daily1: { goal: 1, reward: { coins: 30 } },
    special8: { goal: 8, reward: { item: 'hammer', qty: 1 } },
    // da semana
    wwin10: { goal: 10, reward: { coins: 200, item: 'moves', qty: 1 } },
    wthree5: { goal: 5, reward: { diamonds: 3 }, distinct: true, hardest: true },
    whard3: { goal: 3, reward: { diamonds: 3 }, distinct: true, hardest: true },
  };
  const DAILY_ALWAYS = 'win2';
  const DAILY_ROTATION = ['stars5', 'daily1', 'special8'];
  const WEEKLY_ALWAYS = 'wwin10';
  const WEEKLY_HARDEST = ['wthree5', 'whard3'];

  // número do período contado em dias, para o rodízio ser igual para todos e não repetir em sequência
  const dayNumber = (dayKey) => {
    const s = String(dayKey);
    return Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) / 864e5);
  };
  const weekNumber = (weekKey) => Math.floor(Math.floor(Date.parse(weekKey + 'T00:00:00Z') / 864e5) / 7);
  const dailyIds = (dayKey) => [DAILY_ALWAYS, DAILY_ROTATION[dayNumber(dayKey) % DAILY_ROTATION.length]];
  const weeklyIds = (weekKey) => [WEEKLY_ALWAYS, WEEKLY_HARDEST[weekNumber(weekKey) % WEEKLY_HARDEST.length]];

  const fresh = (key) => ({ key, p: {}, s: {}, c: {} });
  // Vira o dia ou a semana. Relógio atrasado não reabre período antigo: só anda para a frente.
  function sync(save, dayKey, weekKey) {
    const m = save.missions || (save.missions = {});
    if (!m.d || String(dayKey) > String(m.d.key)) m.d = fresh(String(dayKey));
    if (!m.w || String(weekKey) > String(m.w.key)) m.w = fresh(String(weekKey));
    for (const box of [m.d, m.w]) { box.p = box.p || {}; box.s = box.s || {}; box.c = box.c || {}; }
    return m;
  }
  const boxOf = (m, id) => (id === WEEKLY_ALWAYS || WEEKLY_HARDEST.includes(id) ? m.w : m.d);
  function progress(m, id) {
    const box = boxOf(m, id), def = DEFS[id];
    const n = def.distinct ? Object.keys(box.s[id] || {}).length : +box.p[id] || 0;
    return Math.min(def.goal, n);
  }
  function list(save, dayKey, weekKey) {
    const m = sync(save, dayKey, weekKey);
    const row = (period) => (id) => {
      const n = progress(m, id), def = DEFS[id], claimed = !!boxOf(m, id).c[id];
      return { id, period, goal: def.goal, n, claimed, ready: !claimed && n >= def.goal, reward: def.reward, hardest: !!def.hardest };
    };
    return dailyIds(m.d.key).map(row('day')).concat(weeklyIds(m.w.key).map(row('week')));
  }
  // ev: { type: 'win', stars, hard, level, specials } | { type: 'daily' }
  function record(save, ev, dayKey, weekKey) {
    const m = sync(save, dayKey, weekKey);
    for (const id of dailyIds(m.d.key).concat(weeklyIds(m.w.key))) {
      const box = boxOf(m, id);
      let add = 0, mark = false;
      if (ev.type === 'win') {
        if (id === 'win2' || id === 'wwin10') add = 1;
        else if (id === 'stars5') add = +ev.stars || 0;
        else if (id === 'special8') add = +ev.specials || 0;
        else if (id === 'wthree5') mark = ev.stars === 3;
        else if (id === 'whard3') mark = !!ev.hard;
      } else if (ev.type === 'daily' && id === 'daily1') add = 1;
      if (add) box.p[id] = Math.min(DEFS[id].goal, (+box.p[id] || 0) + add);
      if (mark) { box.s[id] = box.s[id] || {}; box.s[id][ev.level] = 1; }
    }
    return m;
  }
  // Entrega uma única vez. Quem chama soma a recompensa no save e grava.
  function claim(save, id, dayKey, weekKey) {
    const row = list(save, dayKey, weekKey).find((x) => x.id === id);
    if (!row || !row.ready) return null;
    boxOf(save.missions, id).c[id] = 1;
    return row.reward;
  }
  const pending = (save, dayKey, weekKey) => list(save, dayKey, weekKey).filter((x) => x.ready).length;

  const api = { DEFS, dailyIds, weeklyIds, sync, progress, list, record, claim, pending };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LRMissions = api;
})(typeof window !== 'undefined' ? window : globalThis);

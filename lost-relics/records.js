// Ranking semanal do Lost Relics.
// Sem LR_RECORDS_API funciona localmente; ao ligar o backend, a mesma interface passa a mostrar todos os jogadores.
(function (root) {
  'use strict';
  const KEY = 'lostrelics.records.v1';
  const API = String(root.LR_RECORDS_API || '').replace(/\/$/, '');
  let data = { name: '', playerId: '', token: '', scores: {}, levelScores: {} };
  try { data = Object.assign(data, JSON.parse(LRStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { LRStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };
  // mesma regra do Worker (backend/worker.js): letras, números, espaço e . _ -; mínimo 2; nomes bloqueados
  const cleanName = (v) => String(v || '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18);
  const BLOCKED_NAMES = ['nazi', 'hitler', 'racista', 'pedof', 'estupro'];
  const validName = (v) => {
    const n = cleanName(v), folded = n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    return n.length >= 2 && !BLOCKED_NAMES.some((x) => folded.includes(x));
  };

  // Semana começa na segunda, em UTC. O identificador é a data da segunda-feira: não precisa apagar dados antigos.
  function week(date) {
    const d = date ? new Date(date) : new Date(), u = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    u.setUTCDate(u.getUTCDate() - ((u.getUTCDay() + 6) % 7));
    return u.toISOString().slice(0, 10);
  }
  let sessionProvider = null;
  const getSession = () => (typeof sessionProvider === 'function' ? sessionProvider() : null) || '';
  function attachSession(fn) { sessionProvider = fn; }
  function setName(v) { data.name = cleanName(v); save(); return data.name; }
  async function rename(v) {
    const name = setName(v);
    if (!validName(name)) return name;
    for (const w in data.scores) if (data.scores[w] && data.scores[w].me) data.scores[w].me.name = name;
    for (const w in data.levelScores) for (const id in data.levelScores[w]) if (data.levelScores[w][id]) data.levelScores[w][id].name = name;
    save();
    if (API && ((data.playerId && data.token) || getSession())) {
      try {
        const r = await request('/rename', { method: 'POST', body: JSON.stringify({
          playerId: data.playerId, token: data.token, name, session: getSession() || undefined,
        }) });
        if (r && r.playerId && !data.playerId) { data.playerId = r.playerId; save(); }
      } catch (e) { /* mantém local e sincroniza na próxima jogada */ }
    }
    return name;
  }
  const getName = () => data.name || '';
  const localRows = (w) => Object.values(data.scores[w] || {}).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 50);
  const localLevelRows = (w, levelId) => {
    const row = data.levelScores[w] && data.levelScores[w][levelId];
    return row ? [Object.assign({ me: true }, row)] : [];
  };
  // Concentra a competição em poucas fases por semana sem apagar os demais rankings.
  function featured(levelIds, w, count) {
    const list = [...new Set((levelIds || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    let h = 2166136261; const key = 'featured:' + (w || week());
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    for (let i = list.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 16777619) >>> 0; const j = h % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    return list.slice(0, Math.max(1, Math.min(3, count || 3)));
  }

  async function request(path, options) {
    if (!API) throw new Error('offline');
    const r = await fetch(API + path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {}));
    if (!r.ok) throw new Error('records ' + r.status);
    return r.json();
  }
  async function register() {
    if (!API || (data.playerId && data.token)) return;
    const r = await request('/register', { method: 'POST', body: JSON.stringify({ name: data.name, session: getSession() || undefined }) });
    data.playerId = r.playerId; data.token = r.token; save();
  }
  // offline: lista só deste aparelho; a tela precisa saber que não é o ranking do servidor
  const offline = (rows) => Object.assign(rows, { offline: true });
  async function list(w) {
    const key = w || week();
    if (!API) return offline(localRows(key));
    try { const r = await request('/leaderboard?week=' + encodeURIComponent(key)); return r.rows || []; }
    catch (e) { return offline(localRows(key)); }
  }
  async function submit(score, meta) {
    const w = (meta && meta.week) || week(), name = cleanName(data.name);
    if (!name) throw new Error('name');
    data.scores[w] = data.scores[w] || {};
    const old = data.scores[w].me;
    if (!old || score > old.score) data.scores[w].me = { name, score: Math.max(0, Math.floor(score)), me: true };
    save();
    if (API) {
      try {
        await register();
        await request('/score', { method: 'POST', body: JSON.stringify({
          playerId: data.playerId, token: data.token, name, week: w, score: Math.max(0, Math.floor(score)),
          seed: meta && meta.seed, moves: meta && meta.moves, replay: meta && meta.replay, version: 1,
        }) });
      } catch (e) { /* mantém o recorde local e tenta novamente numa próxima partida */ }
    }
    return list(w);
  }
  async function listLevel(levelId, w) {
    const key = w || week(), id = Math.max(1, Math.floor(+levelId || 0));
    if (!API) return offline(localLevelRows(key, id));
    try {
      const r = await request('/level-leaderboard?week=' + encodeURIComponent(key) + '&level=' + id);
      return r.rows || [];
    } catch (e) { return offline(localLevelRows(key, id)); }
  }
  // Ranking total da fase: melhor placar de cada jogador somando todas as semanas.
  const localLevelAll = (levelId) => {
    let best = null;
    for (const w in data.levelScores) { const r = data.levelScores[w][levelId]; if (r && (!best || r.score > best.score)) best = r; }
    return best ? [Object.assign({ me: true }, best)] : [];
  };
  async function listLevelAll(levelId) {
    const id = Math.max(1, Math.floor(+levelId || 0));
    if (!API) return offline(localLevelAll(id));
    try { const r = await request('/level-alltime?level=' + id); return r.rows || []; }
    catch (e) { return offline(localLevelAll(id)); }
  }
  // Temporada de 3 meses (mesma regra do Worker): a semana conta na temporada da sua segunda-feira.
  const seasonKey = (w) => { const k = w || week(); return k.slice(0, 4) + '-T' + (Math.floor((+k.slice(5, 7) - 1) / 3) + 1); };
  function seasonRange(key) {
    const y = +key.slice(0, 4), q = +key.slice(6), m = (q - 1) * 3 + 1, pad = (n) => String(n).padStart(2, '0');
    return [y + '-' + pad(m) + '-01', (q === 4 ? y + 1 : y) + '-' + pad(q === 4 ? 1 : m + 3) + '-01'];
  }
  // sem servidor: só os pontos deste aparelho, sem liga (liga depende dos outros jogadores)
  function localSeason(key) {
    const [from, to] = seasonRange(key), best = {};
    for (const w in data.levelScores) if (w >= from && w < to) for (const id in data.levelScores[w]) best[id] = Math.max(best[id] || 0, data.levelScores[w][id].score);
    const ids = Object.keys(best), points = ids.reduce((n, id) => n + best[id], 0);
    const me = ids.length ? { points, levels: ids.length, pos: null, tier: null } : null;
    return { season: key, from, to, players: me ? 1 : 0, rows: me ? [{ name: data.name, points, levels: ids.length, tier: null, me: true }] : [], me, local: true };
  }
  async function season(key) {
    const k = key || seasonKey();
    if (!API) return localSeason(k);
    try { return await request('/season?season=' + k + (data.playerId ? '&player=' + encodeURIComponent(data.playerId) : '')); }
    catch (e) { return localSeason(k); }
  }
  // Campeões: GET /champions?player= -> { rows: [{ id (público), name, avatar, points, me }] }; 1º=5, 2º=4, 3º=3, 4º=2, 5º=1. null = não carregou.
  async function champions() {
    if (!API) return null;
    try {
      const r = await request('/champions' + (data.playerId ? '?player=' + encodeURIComponent(data.playerId) : ''));
      const rows = r.rows || [];
      if (Number.isInteger(r.players)) rows.players = r.players; // total de jogadores no ranking permanente
      return rows;
    }
    catch (e) { return null; }
  }
  // Perfil: GET /champion?id= -> { name, avatar, country, records: [{ level, pos (1 a 5), score }] }
  async function champion(id) {
    if (!API) return null;
    try { return await request('/champion?id=' + encodeURIComponent(id)); }
    catch (e) { return null; }
  }
  async function setAvatar(avatar) {
    const val = typeof avatar === 'string' ? avatar.trim() : '';
    if (val !== '' && !/^(classic|obsidian|gold|temple|solar):[0-5]$/.test(val)) return false;
    if (!API || ((!data.playerId || !data.token) && !getSession())) return false;
    try {
      await request('/avatar', { method: 'POST', body: JSON.stringify({
        playerId: data.playerId, token: data.token, avatar: val, session: getSession() || undefined,
      }) });
      return true;
    } catch (e) { return false; }
  }
  async function seasons() {
    if (!API) return [];
    try { return (await request('/seasons')).seasons || []; } catch (e) { return []; }
  }
  // meta.onStatus recebe o resultado do envio: 'ok' | 'fail' | 'name' (nome inválido/ausente) | 'local' (sem servidor)
  async function submitLevel(levelId, score, meta) {
    const w = (meta && meta.week) || week(), id = Math.max(1, Math.floor(+levelId || 0)), name = cleanName(data.name);
    const status = (s) => { if (meta && meta.onStatus) meta.onStatus(s); };
    if (!validName(name)) { status('name'); throw new Error('name'); }
    data.levelScores[w] = data.levelScores[w] || {};
    const old = data.levelScores[w][id];
    if (!old || score > old.score) data.levelScores[w][id] = { name, score: Math.max(0, Math.floor(score)), me: true };
    save();
    if (API) {
      try {
        await register();
        await request('/level-score', { method: 'POST', body: JSON.stringify({
          playerId: data.playerId, token: data.token, name, week: w, level: id,
          score: Math.max(0, Math.floor(score)), replay: meta && meta.replay, version: 1,
        }) });
        status('ok');
      } catch (e) { status('fail'); /* o melhor placar local continua disponível */ }
    } else status('local');
    return listLevel(id, w);
  }
  root.Records = { online: !!API, week, getName, setName, rename, attachSession, validName, list, submit, listLevel, listLevelAll, submitLevel, featured, seasonKey, seasonRange, season, seasons, champions, champion, setAvatar };
})(window);

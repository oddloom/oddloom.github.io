// Ranking semanal do Lost Relics.
// Sem LR_RECORDS_API funciona localmente; ao ligar o backend, a mesma interface passa a mostrar todos os jogadores.
(function (root) {
  'use strict';
  const KEY = 'lostrelics.records.v1';
  const REGRA = 2; // regra da bomba deste app (engine.js): o servidor confere a jogada com ela. Até a 1.90 ia 1.
  const API = String(root.LR_RECORDS_API || '').replace(/\/$/, '');
  let data = { name: '', playerId: '', token: '', scores: {}, levelScores: {}, nextChangeAt: 0 };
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
  // o nome no ranking é decidido pelo servidor (único; 1 troca a cada 30 dias)
  function applyName(name) {
    data.name = name;
    for (const w in data.scores) if (data.scores[w] && data.scores[w].me) data.scores[w].me.name = name;
    for (const w in data.levelScores) for (const id in data.levelScores[w]) if (data.levelScores[w][id]) data.levelScores[w][id].name = name;
    save();
  }
  function adopt(r) {
    if (r.playerId) data.playerId = r.playerId;
    if (r.token) data.token = r.token;
    if (r.nextChangeAt !== undefined) data.nextChangeAt = r.nextChangeAt;
    if (r.name) applyName(r.name); else save();
  }
  const nameInfo = () => ({ name: data.name || '', nextChangeAt: data.nextChangeAt || 0, locked: !!data.name && (data.nextChangeAt || 0) > Date.now() });
  const askRegister = (name, auto) => request('/register', { method: 'POST', body: JSON.stringify({ name, auto: auto || undefined, session: getSession() || undefined }) });
  // (14/12) registro automático: todo jogador entra no Ranking Mundial sem digitar nada.
  // Nome aleatório = bicho do ranking no idioma do jogador + número; a foto é o mesmo bicho.
  const ANIMALS5 = ['tucano', 'macaco', 'arara', 'preguica', 'sapo'];
  const ANIMAL_WORDS = {
    pt: ['Tucano', 'Macaco', 'Arara', 'Preguiça', 'Sapo'], en: ['Toucan', 'Monkey', 'Macaw', 'Sloth', 'Frog'],
    es: ['Tucán', 'Mono', 'Guacamayo', 'Perezoso', 'Rana'], fr: ['Toucan', 'Singe', 'Ara', 'Paresseux', 'Grenouille'],
    de: ['Tukan', 'Affe', 'Ara', 'Faultier', 'Frosch'], it: ['Tucano', 'Scimmia', 'Ara', 'Bradipo', 'Rana'],
    id: ['Tukan', 'Monyet', 'Makaw', 'Kungkang', 'Katak'], ja: ['オオハシ', 'サル', 'コンゴウインコ', 'ナマケモノ', 'カエル'],
    hi: ['टूकन', 'बंदर', 'मकाउ', 'स्लॉथ', 'मेंढक'],
  };
  function randomIdentity() {
    const lang = ANIMAL_WORDS[root.I18N && root.I18N.lang] ? root.I18N.lang : 'en';
    const i = Math.floor(Math.random() * ANIMALS5.length);
    return { animal: ANIMALS5[i], name: ANIMAL_WORDS[lang][i] + (10 + Math.floor(Math.random() * 990)) };
  }
  // Cria a identidade do jogador convidado. Silencioso: sem rede ou no limite, o próximo sync tenta de novo.
  async function ensureIdentity() {
    if (!API) return false;
    if (data.playerId && data.token) return true;
    if (getSession()) return false; // quem tem conta usa a entrada da conta no ranking
    if (!data.name) {
      const id = randomIdentity();
      data.name = id.name; data.animal = id.animal; data.autoName = true; data.animalSent = false; save();
    }
    for (let left = 3; left > 0; left--) {
      try {
        adopt(await askRegister(data.name, data.autoName));
        pushAvatar(); pushPf();
        return true;
      } catch (e) {
        if (e.body && e.body.error === 'name_taken' && data.autoName) { // nome sorteado repetido: sorteia outro
          const id = randomIdentity(); data.name = id.name;
          if (!data.animalSent) data.animal = id.animal;
          save();
          continue;
        }
        if (e.body && e.body.error === 'name_taken') { data.name = ''; save(); } // pede outro nome na próxima partida
        return false;
      }
    }
    if (data.autoName) { data.name = ''; save(); } // esgotou as tentativas: pede nome na próxima partida
    return false;
  }
  async function rename(v) {
    const name = cleanName(v);
    if (!validName(name)) return { ok: false, error: 'invalid_name' };
    if (!API) { applyName(name); return { ok: true, name }; }
    if (name === data.name && data.playerId) return { ok: true, name };
    try {
      let r;
      if ((data.playerId && data.token) || getSession()) {
        try {
          r = await request('/rename', { method: 'POST', body: JSON.stringify({ playerId: data.playerId, token: data.token, name, session: getSession() || undefined }) });
        } catch (e) {
          if (e.status !== 401) throw e;
          data.playerId = ''; data.token = ''; // identidade que o servidor não conhece: cadastra de novo
          r = await askRegister(name);
        }
      } else r = await askRegister(name);
      adopt(r);
      if (r.error) return { ok: false, error: r.error, name: r.name, nextChangeAt: r.nextChangeAt };
      if (!r.name) applyName(name);
      if (data.autoName) { data.autoName = false; save(); } // nome escolhido à mão: a trava de 30 dias passa a valer
      pushAvatar();
      return { ok: true, name: data.name, nextChangeAt: data.nextChangeAt };
    } catch (e) {
      const body = e.body || {};
      if (body.error && body.error !== 'rate_limited') {
        if (body.nextChangeAt !== undefined) { data.nextChangeAt = body.nextChangeAt; save(); }
        return { ok: false, error: body.error, name: body.name, nextChangeAt: body.nextChangeAt };
      }
      if (!data.name) { applyName(name); return { ok: true, name, pending: true }; } // sem rede: confere no 1º envio
      return { ok: false, error: 'offline' };
    }
  }
  async function identity() {
    if (!API || !getSession()) return;
    try {
      const r = await request('/identity', { method: 'POST', body: JSON.stringify({ session: getSession(), playerId: data.playerId || undefined, token: data.token || undefined }) });
      if (r.playerId) adopt(r);
    } catch (e) {}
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
    if (!r.ok) throw Object.assign(new Error('records ' + r.status), { status: r.status, body: await r.json().catch(() => ({})) });
    return r.json();
  }
  async function register() {
    if (!API || (data.playerId && data.token)) return;
    if (await ensureIdentity()) return;
    throw Object.assign(new Error('register'), { body: { error: 'offline' } });
  }
  // envio com a identidade; se o servidor não a reconhecer mais, cadastra de novo uma vez
  async function sendScore(route, body) {
    await register();
    const go = () => request(route, { method: 'POST', body: JSON.stringify(Object.assign({ playerId: data.playerId, token: data.token }, body)) });
    let r;
    try { r = await go(); }
    catch (e) {
      if (e.status !== 401) throw e;
      data.playerId = ''; data.token = ''; save();
      await register(); r = await go();
    }
    if (r && r.name && r.name !== data.name) applyName(r.name);
    return r;
  }
  async function list(w) {
    const key = w || week();
    if (!API) return localRows(key);
    try { const r = await request('/leaderboard?week=' + encodeURIComponent(key)); return r.rows || []; }
    catch (e) { return localRows(key); }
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
        await sendScore('/score', {
          name, week: w, score: Math.max(0, Math.floor(score)),
          seed: meta && meta.seed, moves: meta && meta.moves, replay: meta && meta.replay, version: REGRA,
        });
      } catch (e) { /* mantém o recorde local e tenta novamente numa próxima partida */ }
    }
    return list(w);
  }
  async function listLevel(levelId, w) {
    const key = w || week(), id = Math.max(1, Math.floor(+levelId || 0));
    if (!API) return localLevelRows(key, id);
    try {
      const r = await request('/level-leaderboard?week=' + encodeURIComponent(key) + '&level=' + id);
      const rows = r.rows || [];
      return rows;
    } catch (e) { return localLevelRows(key, id); }
  }
  // Ranking total da fase: melhor placar de cada jogador somando todas as semanas.
  const localLevelAll = (levelId) => {
    let best = null;
    for (const w in data.levelScores) { const r = data.levelScores[w][levelId]; if (r && (!best || r.score > best.score)) best = r; }
    return best ? [Object.assign({ me: true }, best)] : [];
  };
  async function listLevelAll(levelId) {
    const id = Math.max(1, Math.floor(+levelId || 0));
    if (!API) return localLevelAll(id);
    try { const r = await request('/level-alltime?level=' + id); return r.rows || []; }
    catch (e) { return localLevelAll(id); }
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
    try { return (await request('/champions' + (data.playerId ? '?player=' + encodeURIComponent(data.playerId) : ''))).rows || []; }
    catch (e) { return null; }
  }
  // Perfil: GET /champion?id= -> { name, avatar, country, records: [{ level, pos (1 a 5), score }] }
  async function champion(id) {
    if (!API) return null;
    try { return await request('/champion?id=' + encodeURIComponent(id)); }
    catch (e) { return null; }
  }
  // Campeões > Fases: onde ESTE jogador está em 1º, 2º ou 3º -> { weekly: { fase: posição }, all: {...} }. null = não carregou.
  async function levelMedals() {
    if (!API) return null;
    if (!data.playerId) return { week: {}, all: {} };
    try {
      const r = await request('/level-medals?player=' + encodeURIComponent(data.playerId));
      return { week: r.weekly || {}, all: r.all || {} };
    } catch (e) { return null; }
  }
  // ícone do ranking: guardado aqui até o servidor aceitar
  async function pushAvatar() {
    if (!data.avatarDirty) return true;
    if (!API || ((!data.playerId || !data.token) && !getSession())) return false;
    try {
      await request('/avatar', { method: 'POST', body: JSON.stringify({
        playerId: data.playerId, token: data.token, avatar: data.avatar, clear: data.avatar === '', session: getSession() || undefined,
      }) });
      data.avatarDirty = false; save();
      return true;
    } catch (e) { return e.status === 403 ? 'not_owned' : false; }
  }
  function setAvatar(avatar) {
    const val = typeof avatar === 'string' ? avatar.trim() : '';
    if (val !== '' && !/^(classic|obsidian|gold|temple|solar):[0-5]$/.test(val)) return Promise.resolve(false);
    data.avatar = val; data.avatarDirty = true; save();
    return pushAvatar();
  }
  // quem escolheu antes desta versão: envia a escolha guardada no progresso (nunca envia "sem ícone" sozinho)
  function syncAvatar(saved) {
    if (data.avatar === undefined && saved) return setAvatar(saved);
    return pushAvatar();
  }
  // avatar unificado do perfil e ranking (1 a 10): guardado aqui até o servidor aceitar; servidor antigo responde 400 e fica pendente
  const PF_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const PF_ANIMAL = { 2: 'arara', 3: 'macaco', 4: 'tucano', 9: 'preguica', 10: 'sapo' };
  const getAutoAnimal = () => (typeof data.animal === 'string' ? data.animal : '');
  const getPf = () => (PF_IDS.includes(+data.pf) ? +data.pf : 0);
  async function pushPf() {
    if (!data.pfDirty || !PF_IDS.includes(data.pf)) return true;
    if (!API || ((!data.playerId || !data.token) && !getSession())) return false;
    try {
      await request('/avatar', { method: 'POST', body: JSON.stringify({
        playerId: data.playerId, token: data.token, pf: data.pf, session: getSession() || undefined,
      }) });
      data.pfDirty = false; save();
      return true;
    } catch (e) { return false; }
  }
  function setPf(n) {
    n = +n;
    if (!PF_IDS.includes(n)) return Promise.resolve(false);
    if (data.pf !== n) { data.pf = n; data.pfDirty = true; save(); }
    return pushPf();
  }
  // envia a escolha guardada no perfil se o servidor ainda não tem (uma vez; depois só se mudar)
  function syncPf(n) { return setPf(n); }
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
        await sendScore('/level-score', {
          name, week: w, level: id,
          score: Math.max(0, Math.floor(score)), replay: meta && meta.replay, version: REGRA,
        });
        status('ok');
      } catch (e) { status(e.body && e.body.error === 'name_taken' ? 'name' : 'fail'); /* o melhor placar local continua disponível */ }
    } else status('local');
    return listLevel(id, w);
  }
  // 1.84: fila das fases vencidas, enviadas uma a uma e em ordem.
  let flushing = false, winTimer = 0;
  const flushLater = (ms) => { clearTimeout(winTimer); winTimer = setTimeout(flushWins, ms); };
  // Vitória aceita mas ainda sem o ponto da Guilda: a mesma prova (mesmo matchId) fica na fila. Devolve quanto esperar, ou 0 para seguir.
  function guildWait(win, body) {
    if (!body || !body.guildPointPending) return 0;
    if (body.guildReason === 'too_fast' && (win.guildTries || 0) < 2 && (win.guildTries = (win.guildTries || 0) + 1)) return Math.min(120000, Math.max(1000, +body.retryMs || 5000)) + 500;
    win.guildTries = (win.guildTries || 0) + 1; // server_error: 3 envios no total e desiste
    return win.guildTries < 3 ? 5000 * win.guildTries : 0;
  }
  async function flushWins() {
    if (flushing || !API) return;
    flushing = true;
    try {
      while (data.wins && data.wins.length) {
        const session = getSession();
        if (!session && !(await ensureIdentity())) break;
        const auth = session ? { session } : { playerId: data.playerId, token: data.token };
        const win = data.wins[0];
        let answer;
        try { answer = await request('/level-win', { method: 'POST', body: JSON.stringify(Object.assign(auth, win, { guildTries: undefined, throttles: undefined })) }); }
        catch (e) {
          if (e.status === 429) { win.throttles = (win.throttles || 0) + 1; save(); if (win.throttles < 3) flushLater(Math.min(120000, (e.body && e.body.retryMs) || 30000) + 500); break; }
          if (e.status !== 400 && e.status !== 409) break; // sem rede ou sessão: tenta depois
          answer = e.body; // o 409 not_next (fase repetida) também traz a resposta da Guilda
        }
        const wait = guildWait(win, answer);
        if (wait) { save(); flushLater(wait); break; }
        // a fila pode ter crescido (e cortado o começo) durante o envio: tira esta vitória, não a primeira
        data.wins = data.wins.filter((w) => w !== win); save();
      }
    } catch (e) {} finally { flushing = false; }
  }
  function newId() {
    if (root.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.from(b, (x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  }
  // Guilda: única porta entre a tela e o servidor. Em erro rejeita com { error, retryMs }, como a tela espera.
  async function guild(method, path, body) {
    const fail = (error, retryMs) => { throw { error, retryMs }; };
    const session = getSession();
    if (!API) fail('offline');
    if (!session && !(await ensureIdentity())) fail('offline');
    const own = data.playerId && data.token;
    const options = { method, headers: { 'Content-Type': 'application/json' } };
    if (method === 'GET') {
      if (session) options.headers.Authorization = 'Bearer ' + session;
      if (own) options.headers['X-LR-Player'] = data.playerId + ':' + data.token;
    } else options.body = JSON.stringify(Object.assign({}, body, session && { session }, own && { playerId: data.playerId, token: data.token }));
    try { return await request(path, options); }
    catch (e) {
      const b = e.body || {};
      if (e.status === 409 && b.error === "already_claimed" && b.reward) throw {error:b.error,reward:b.reward};
      return fail(b.error || (e.status === 401 ? 'unauthorized' : e.status === 404 ? 'not_found' : e.status ? 'server_error' : 'offline'), b.retryMs);
    }
  }
  function levelWin(proof) { // a regra vai junto na fila: vitória guardada antes de atualizar segue sem ela (= regra 1)
    data.wins = (data.wins || []).concat(Object.assign({ version: REGRA }, proof)).slice(-100);
    save();
    return flushWins();
  }
  // O Mundial não usa os placares do Difícil. Não põe credenciais na URL nem guarda a lista no aparelho.
  async function worldRanking(saveState, { progressOnly, animal, pf, signal } = {}) {
    const session = getSession();
    if (progressOnly && (!API || (!session && (!data.playerId || !data.token)))) {
      // (14/12) quem nunca se registrou entra com nome e bicho aleatórios em vez de ficar de fora
      if (!API || session || !await ensureIdentity()) return;
    }
    const build = () => {
      const body = { progressOnly, animal };
      if (PF_IDS.includes(+pf)) {
        body.pf = +pf;
        if (!body.animal && PF_ANIMAL[+pf]) body.animal = PF_ANIMAL[+pf];
      }
      if (session) body.session = session;
      else if (data.playerId && data.token) {
        body.playerId = data.playerId;
        body.token = data.token;
        body.era = saveState.era;
        if (Number.isInteger(saveState.unlocked) && saveState.unlocked >= 1 && saveState.unlocked <= root.LEVELS.length) {
          body.stars = Array.from({ length: saveState.unlocked - 1 }, (_, i) => saveState.stars?.[i + 1] || 0).join('');
        }
        // bicho aleatório do registro automático: vai uma vez só; a escolha no Ranking/Perfil nunca é sobrescrita
        if (!body.animal && !body.pf && data.autoName && !data.animalSent && data.animal) body.animal = data.animal;
      }
      return body;
    };
    let body = build();
    const call = () => request('/ranking/world', { method: 'POST', body: JSON.stringify(body), signal });
    let result;
    if (body.playerId && !session) {
      try { result = await call(); }
      catch (e) {
        if (e.status !== 401) throw e;
        data.playerId = ''; data.token = ''; data.animalSent = false; // o servidor esqueceu a identidade: a foto sorteada volta a ser enviada
        save();
        if (!await ensureIdentity()) throw e;
        body = build();
        result = await call();
      }
    } else result = await call();
    if ((body.animal || body.pf) && data.autoName && !data.animalSent) {
      // qualquer foto confirmada (a nossa ou a escolhida no seletor/perfil) encerra a foto automática
      data.animalSent = true; save();
    }
    if (result && result.me && result.me.animal && !data.animal) { data.animal = result.me.animal; save(); }
    return result;
  }
  root.Records = { guild, newId, levelWin, flushWins, online: !!API, week, getName, setName, rename, nameInfo, identity, syncAvatar, attachSession, validName, list, submit, listLevel, listLevelAll, submitLevel, featured, seasonKey, seasonRange, season, seasons, champions, champion, levelMedals, setAvatar, setPf, syncPf, getPf, getAutoAnimal, worldRanking };
})(window);

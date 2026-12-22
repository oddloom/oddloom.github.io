// Lost Relics Gameplay v3 — Item 4: Corrida do Sol (abre na fase 40, 1x/dia, 30 min, 5 jogadores, chamas, Elite)
(function (root) {
  'use strict';

  const ABRE_NA_FASE = 40;
  const DURACAO_MS = 30 * 60 * 1000;
  const KAI_BODY = 'assets/santuario/mascote-2d/02-sprites-onca/corpo/corpo-em-pe-feliz.webp';
  const SPECIAL_FLAMES = { lineH: 1, lineV: 1, barrel: 2, beetle: 2, idol: 3, nova: 3 };
  const DIFF_MULT = { normal: 1.0, easy: 1.0, hard: 1.5, superhard: 2.0, battle: 2.0 };
  const CHESTS = ['bau_ouro.png', 'bau_prata.png', 'bau_bronze.png', 'bau_madeira.png', 'bau_madeira.png'];
  const REWARDS = {
    1: { coins: 300, boosters: 3, blue: 2, pack: 1 },
    2: { coins: 150, boosters: 2, blue: 0, pack: 1 },
    3: { coins: 80, boosters: 1, blue: 0, pack: 0 },
    4: { coins: 40, boosters: 0, blue: 0, pack: 0 },
    5: { coins: 20, boosters: 0, blue: 0, pack: 0 },
    elite1: { coins: 600, boosters: 5, blue: 4, pack: 2 },
  };

  // Relogio persistente sincronizado com servidor (/energia/hora ou header HTTP Date)
  let serverOffset = 0;
  let serverSynced = false;
  let syncPromise = null;

  function nowMs() {
    return Date.now() + serverOffset;
  }

  function dayKey(ms) {
    const d = new Date(ms || nowMs());
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  async function syncClock(apiBase) {
    if (syncPromise) return syncPromise;
    syncPromise = (async () => {
      const base = String(apiBase || (typeof window !== 'undefined' && window.LR_RECORDS_API) || '').replace(/\/$/, '');
      if (typeof fetch !== 'function') return false;
      try {
        if (base) {
          const r = await fetch(base + '/energia/hora', { cache: 'no-store' });
          if (r.ok) {
            const j = await r.json().catch(() => null);
            if (j && Number.isFinite(j.now) && j.now > 0) {
              serverOffset = j.now - Date.now();
              serverSynced = true;
              return true;
            }
          }
          const dh = r.headers && r.headers.get('Date');
          if (r.ok && dh) {
            const t = Date.parse(dh);
            if (Number.isFinite(t)) { serverOffset = t - Date.now(); serverSynced = true; return true; }
          }
        }
      } catch (_) {}
      if (typeof window !== 'undefined' && (window.Capacitor?.isNativePlatform?.() || /^android-/.test(window.LR_BUILD || ''))) return false;
      try {
        const r2 = await fetch('./', { method: 'HEAD', cache: 'no-store' });
        const dh = r2.headers && r2.headers.get('Date');
        if (r2.ok && dh) {
          const t = Date.parse(dh);
          if (Number.isFinite(t)) { serverOffset = t - Date.now(); serverSynced = true; return true; }
        }
      } catch (_) {}
      return false;
    })().finally(() => { syncPromise = null; });
    return syncPromise;
  }

  function ensureData(save) {
    if (!save.corrida || typeof save.corrida !== 'object') {
      save.corrida = { day: '', startedAt: 0, endsAt: 0, stage: 'corrida', myFlames: 0, claimed: false, eliteUnlockedDay: '', seed: 0 };
    }
    return save.corrida;
  }

  function isUnlocked(save) {
    return Math.max(save.unlocked || 1, save.peak || 1) >= ABRE_NA_FASE;
  }

  function status(save, atMs) {
    const now = atMs || nowMs();
    const today = dayKey(now);
    const c = ensureData(save);
    if (!isUnlocked(save)) return { unlocked: false, state: 'locked', remaining: 0, stage: 'corrida' };

    // Se ha uma corrida iniciada que ainda nao foi resgatada (mesmo de ontem ou com app fechado)
    if (c.startedAt > 0 && !c.claimed) {
      const rem = Math.max(0, c.endsAt - now);
      if (rem > 0) return { unlocked: true, state: 'active', remaining: rem, stage: c.stage || 'corrida', myFlames: c.myFlames || 0, endsAt: c.endsAt };
      return { unlocked: true, state: 'ended', remaining: 0, stage: c.stage || 'corrida', myFlames: c.myFlames || 0, endsAt: c.endsAt };
    }

    // Ja completou a corrida normal hoje: se desbloqueou Elite hoje e nao rodou Elite, pode iniciar Elite!
    if (c.day === today && c.claimed) {
      if (c.eliteUnlockedDay === today && c.stage !== 'corridaElite') {
        return { unlocked: true, state: 'ready', remaining: 0, stage: 'corridaElite', myFlames: 0 };
      }
      // Tempo ate meia-noite UTC para a proxima corrida diaria
      const d = new Date(now);
      const nextDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
      return { unlocked: true, state: 'cooldown', remaining: Math.max(0, nextDay - now), stage: c.stage || 'corrida' };
    }

    return { unlocked: true, state: 'ready', remaining: 0, stage: 'corrida', myFlames: 0 };
  }

  function isInfiniteLivesActive(save, atMs) {
    return status(save, atMs).state === 'active';
  }

  function start(save, atMs) {
    if (typeof window !== 'undefined' && (!serverSynced || navigator.onLine === false)) return false;
    const now = atMs || nowMs();
    const st = status(save, now);
    if (!st.unlocked || st.state !== 'ready') return false;
    const c = ensureData(save);
    c.day = dayKey(now);
    c.stage = st.stage;
    c.startedAt = now;
    c.endsAt = now + DURACAO_MS;
    c.myFlames = 0;
    c.claimed = false;
    c.seed = ((now / 1000) | 0) ^ (c.stage === 'corridaElite' ? 0x51a7 : 0x1337);
    return true;
  }

  function flamesForSpecial(special) {
    return SPECIAL_FLAMES[special] || 0;
  }

  function calcWinFlames(rawSpecialFlames, movesLeft, level) {
    const kind = level && level.battle ? 'battle' : (level && level.diff) || 'normal';
    const mult = DIFF_MULT[kind] || 1.0;
    const base = Math.max(0, rawSpecialFlames | 0);
    const left = Math.max(0, movesLeft | 0);
    return Math.round(base * mult) + left;
  }

  function recordWin(save, rawSpecialFlames, movesLeft, level, atMs) {
    const st = status(save, atMs);
    if (st.state !== 'active') return 0;
    const got = calcWinFlames(rawSpecialFlames, movesLeft, level);
    const c = ensureData(save);
    c.myFlames = (c.myFlames || 0) + got;
    return got;
  }

  // Ranking de 5 jogadores: adversarios marcados internamente (bot:true), UI mostra so posicao e chamas
  function ranking(save, atMs) {
    const now = atMs || nowMs();
    const c = ensureData(save);
    const elapsed = c.startedAt ? Math.max(0, Math.min(DURACAO_MS, now - c.startedAt)) : 0;
    const frac = elapsed / DURACAO_MS;
    const elite = c.stage === 'corridaElite';
    const seed = c.seed || 42;
    const rates = elite ? [56, 44, 34, 24] : [36, 28, 20, 14];
    const entries = [{ me: true, bot: false, flames: c.myFlames || 0 }];
    for (let i = 0; i < 4; i++) {
      const jitter = 0.85 + (((seed * (i + 7) * 2654435761) >>> 0) % 31) / 100;
      const step = Math.floor(frac * 10);
      const val = Math.floor(rates[i] * jitter * (step / 10));
      entries.push({ me: false, bot: true, slot: i + 1, flames: val });
    }
    entries.sort((a, b) => (b.flames - a.flames) || (a.me ? -1 : b.me ? 1 : 0));
    return entries.map((e, idx) => ({
      pos: idx + 1,
      me: e.me,
      bot: e.bot,
      flames: e.flames,
      chest: CHESTS[idx],
    }));
  }

  function claim(save, atMs) {
    const now = atMs || nowMs();
    const st = status(save, now);
    if (st.state !== 'ended') return null;
    const c = ensureData(save);
    const board = ranking(save, now);
    const me = board.find((r) => r.me) || board[4];
    const isElite = c.stage === 'corridaElite';
    const reward = (isElite && me.pos === 1) ? REWARDS.elite1 : (REWARDS[me.pos] || REWARDS[5]);
    c.claimed = true;
    const openedElite = !isElite && me.pos === 1;
    if (openedElite) c.eliteUnlockedDay = dayKey(now);
    return { pos: me.pos, isElite, openedElite, reward: { ...reward }, board };
  }

  function fmtTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
    return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function openModalUI(opts) {
    const { save, T, openModal, closeModal, onStart, onClaim, sound } = opts;
    syncClock();
    const st = status(save);
    const isElite = st.stage === 'corridaElite';
    const title = T(isElite ? 'v3.corrida.eliteTitle' : 'v3.corrida.title');
    let body = '';

    if (st.state === 'ready' || st.state === 'cooldown') {
      body =
        '<div class="v3-corrida-stage">' +
          '<img class="v3-corrida-kai" alt="Kai" src="' + KAI_BODY + '">' +
          '<div class="v3-corrida-stage-label">' + title + '</div>' +
        '</div>' +
        '<div class="v3-corrida-pills">' +
          '<span class="v3-corrida-pill"><img alt="" src="assets/v3/corrida_coracao_infinito.png">' + T('v3.corrida.infLives') + '</span>' +
          '<span class="v3-corrida-pill"><img alt="" src="assets/v3/corrida_chama.png">' + T('v3.corrida.winOnly') + '</span>' +
        '</div>' +
        '<p class="v3-corrida-rules">' + T('v3.corrida.rules') + '</p>' +
        (st.state === 'ready'
          ? '<button type="button" class="v3-btn-green" id="v3CorridaGo">' + T('v3.corrida.start') + '</button>'
          : '<div class="v3-corrida-clock"><b>' + fmtTime(st.remaining) + '</b></div><p class="v3-corrida-rules">' + T('v3.corrida.nextIn') + '</p>');
    } else {
      const board = ranking(save);
      const rows = board.map((r) =>
        '<div class="v3-rank-row' + (r.me ? ' me' : '') + '">' +
          '<span class="v3-rank-pos">#' + r.pos + '</span>' +
          '<span class="v3-rank-who">' + (r.me ? T('v3.corrida.you') : T('v3.corrida.rankSlot', { n: r.pos })) + '</span>' +
          '<span class="v3-rank-flames"><img alt="" src="assets/v3/corrida_chama.png">' + r.flames + '</span>' +
          '<img class="v3-rank-chest" alt="" src="assets/v3/' + r.chest + '">' +
        '</div>'
      ).join('');
      body =
        '<div class="v3-corrida-stage" style="width:min(54vw,182px)">' +
          '<img class="v3-corrida-kai" alt="Kai" src="' + KAI_BODY + '">' +
          '<div class="v3-corrida-stage-label">' + title + '</div>' +
        '</div>' +
        '<div class="v3-corrida-clock"><b id="v3CorridaTimer">' + (st.state === 'active' ? fmtTime(st.remaining) : T('v3.event.ended')) + '</b></div>' +
        (st.state === 'active'
          ? '<div class="v3-corrida-pills"><span class="v3-corrida-pill"><img alt="" src="assets/v3/corrida_coracao_infinito.png">' + T('v3.corrida.infLives') + '</span></div>'
          : '') +
        '<div class="v3-corrida-rank">' + rows + '</div>' +
        (st.state === 'ended'
          ? '<button type="button" class="v3-btn-green" id="v3CorridaClaim">' + T('v3.event.open') + '</button>'
          : '<p class="v3-corrida-rules">' + T('v3.corrida.winOnly') + '</p>');
    }

    const card = openModal(
      '<button type="button" class="v3-btn-close" id="mBack" aria-label="' + T('close') + '"></button>' +
      body
    );
    card.classList.add('v3-corrida-card');

    let iv = 0;
    const stopIv = () => { if (iv) { clearInterval(iv); iv = 0; } };
    if (st.state === 'active') {
      iv = setInterval(() => {
        const el = card.querySelector('#v3CorridaTimer');
        if (!el || !el.isConnected) return stopIv();
        const cur = status(save);
        if (cur.state !== 'active') { stopIv(); openModalUI(opts); return; }
        el.textContent = fmtTime(cur.remaining);
      }, 1000);
    }

    card.querySelector('#mBack').onclick = () => { stopIv(); if (sound) sound('click'); closeModal(); };
    const go = card.querySelector('#v3CorridaGo');
    if (go) go.onclick = async () => {
      go.disabled = true;
      const synced = navigator.onLine !== false && await syncClock();
      if (!go.isConnected) return;
      if (!synced || !start(save)) {
        go.disabled = false;
        go.textContent = T('champ.offline');
        return;
      }
      stopIv();
      if (sound) sound('chest');
      if (onStart) onStart();
      openModalUI(opts);
    };
    const cl = card.querySelector('#v3CorridaClaim');
    if (cl) cl.onclick = () => {
      stopIv();
      const res = claim(save);
      if (sound) sound('win');
      closeModal();
      if (res && onClaim) onClaim(res);
    };
  }

  root.LRCorrida = {
    ABRE_NA_FASE,
    DURACAO_MS,
    SPECIAL_FLAMES,
    DIFF_MULT,
    REWARDS,
    syncClock,
    nowMs,
    isServerSynced: () => serverSynced,
    isUnlocked,
    status,
    isInfiniteLivesActive,
    start,
    flamesForSpecial,
    calcWinFlames,
    recordWin,
    ranking,
    claim,
    fmtTime,
    openModalUI,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LRCorrida;
})(typeof window !== 'undefined' ? window : globalThis);

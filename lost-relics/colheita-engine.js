// Colheita do Templo: motor (sem tela, sem rede). Lê a tabela colheita-data.js. Funciona no navegador e no Node.
// Tempo SEMPRE por timestamp (ms): com o app fechado o tempo continua; ao abrir, tudo é recalculado a partir de `now()`.
// Ligações com o jogo: wallet {get, add} (save.coins), storage {get, set}, getLang, hooks.onChange (persist/sync).
(function (root) {
  'use strict';
  const MIN = 60000;
  const DAY = 86400000;
  const KEY = 'lr.colheita.v1';

  const dayStr = (ts) => {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  // ---------- validação da tabela (rode depois de editar colheita-data.js) ----------
  function validate(D) {
    const err = [], ids = (arr, nm) => {
      const seen = new Set();
      (arr || []).forEach((x) => {
        if (!x || !x.id) err.push(nm + ': item sem id');
        else if (seen.has(x.id)) err.push(nm + ': id repetido ' + x.id);
        else seen.add(x.id);
      });
      return seen;
    };
    const foods = ids(D.foods, 'foods'), plants = ids(D.plants, 'plants'), supplies = ids(D.supplies, 'supplies');
    const pets = ids(D.pets, 'pets'), items = ids(D.items, 'items');
    if (D.dailyGoals) ids(D.dailyGoals, 'dailyGoals');
    const langs = Object.keys(D.texts || {});
    if (!D.texts || !D.texts.pt) err.push('texts: falta o idioma pt');
    const named = (o, nm) => { if (!o.name || !o.name.pt) err.push(nm + ' ' + o.id + ': falta name.pt'); };
    (D.foods || []).forEach((f) => named(f, 'food'));
    (D.plants || []).forEach((p) => {
      named(p, 'plant');
      if (!foods.has(p.food)) err.push('plant ' + p.id + ': comida inexistente ' + p.food);
      if (!(p.cost >= 0) || !(p.growMin > 0) || !(p.yield >= 1)) err.push('plant ' + p.id + ': cost>=0, growMin>0 e yield>=1');
    });
    (D.supplies || []).forEach((s) => {
      named(s, 'supply');
      if (!(s.speed >= 0 && s.speed < 1)) err.push('supply ' + s.id + ': speed entre 0 e 1');
      if (s.free && !(s.free.cap >= 1 && s.free.everyMin > 0)) err.push('supply ' + s.id + ': free.cap/everyMin');
    });
    (D.pets || []).forEach((p) => {
      named(p, 'pet');
      if (p.houseItem) {
        if (!items.has(p.houseItem)) err.push('pet ' + p.id + ': houseItem inexistente ' + p.houseItem);
        else if ((D.items.find((i) => i.id === p.houseItem) || {}).kind !== 'house') err.push('pet ' + p.id + ': houseItem precisa ser kind house');
      } else if (!(p.cost >= 0)) err.push('pet ' + p.id + ': cost>=0');
      Object.keys(p.eats || {}).forEach((f) => { if (!foods.has(f)) err.push('pet ' + p.id + ': come comida inexistente ' + f); });
      if (!p.levels || !p.levels.length || p.levels[0].xp !== 0) err.push('pet ' + p.id + ': levels precisa começar com xp 0');
      (p.levels || []).forEach((l, i, a) => { if (i && !(l.xp > a[i - 1].xp)) err.push('pet ' + p.id + ': levels fora de ordem no nível ' + (i + 1)); });
    });
    (D.items || []).forEach((it) => {
      named(it, 'item');
      if (!['plot', 'deco', 'house'].includes(it.kind)) err.push('item ' + it.id + ': kind precisa ser plot, deco ou house');
      if (!it.size || !(it.size[0] >= 1 && it.size[1] >= 1)) err.push('item ' + it.id + ': size [colunas, linhas]');
      if (!(it.cost >= 0)) err.push('item ' + it.id + ': cost');
      if (it.kind === 'house' && !pets.has(it.pet)) err.push('item ' + it.id + ': pet inexistente ' + it.pet);
    });
    (D.dailyGoals || []).forEach((g) => {
      named(g, 'dailyGoal');
      if (!(g.target >= 1) || !(g.rewardCoins >= 0)) err.push('dailyGoal ' + g.id + ': target>=1 e rewardCoins>=0');
    });
    const F = D.field || null;
    const A = F || D.area || {};
    if (!(A.cols >= 3 && A.rows >= 3)) err.push('area: cols e rows >= 3');
    let zoneCells = null;
    if (F) {
      const zs = F.zones || [];
      if (!zs.length) err.push('field: sem zonas');
      zoneCells = new Set();
      zs.forEach((z, i) => {
        if (i > 0 && !(z.cost >= 0)) err.push('field.zones[' + i + ']: cost');
        if (!(z.rects && z.rects.length)) err.push('field.zones[' + i + ']: sem retângulos');
        (z.rects || []).forEach((r) => {
          if (r[0] < 0 || r[1] < 0 || r[0] + r[2] > F.cols || r[1] + r[3] > F.rows) err.push('field.zones[' + i + ']: retângulo fora da grade');
        });
      });
      (zs[0] && zs[0].rects || []).forEach((r) => { for (let x = r[0]; x < r[0] + r[2]; x++) for (let y = r[1]; y < r[1] + r[3]; y++) zoneCells.add(x + ',' + y); });
    }
    const occ = new Set();
    (D.start || []).forEach((s) => {
      const it = (D.items || []).find((i) => i.id === s.id);
      if (!it) { err.push('start: item inexistente ' + s.id); return; }
      for (let dx = 0; dx < it.size[0]; dx++) for (let dy = 0; dy < it.size[1]; dy++) {
        const x = s.x + dx, y = s.y + dy, k = x + ',' + y;
        if (x < 0 || y < 0 || x >= A.cols || y >= A.rows) err.push('start: ' + s.id + ' fora da grade');
        else if (zoneCells && !zoneCells.has(k)) err.push('start: ' + s.id + ' fora da primeira zona em ' + k);
        else if (occ.has(k)) err.push('start: ' + s.id + ' sobreposto em ' + k);
        occ.add(k);
      }
    });
    const ptKeys = Object.keys((D.texts && D.texts.pt) || {});
    langs.forEach((l) => {
      if (l === 'pt') return;
      ptKeys.forEach((k) => { if (!(k in D.texts[l])) err.push('texts.' + l + ': falta a chave ' + k); });
    });
    return err;
  }

  // ---------- jogo ----------
  function create(opts) {
    const D = opts.data;
    const now = opts.now || (() => Date.now());
    let curLang = opts.lang || 'pt';
    const getLang = opts.getLang || (() => curLang);
    const storage = opts.storage || null;
    const hooks = opts.hooks || {};
    const listeners = [];
    const by = (arr) => { const m = {}; (arr || []).forEach((x) => { m[x.id] = x; }); return m; };
    const FOODS = by(D.foods), PLANTS = by(D.plants), SUP = by(D.supplies), PETS = by(D.pets), ITEMS = by(D.items);
    let S = null;

    const T = (key, params) => {
      const l = getLang();
      const tx = (D.texts[l] && D.texts[l][key]) || D.texts.pt[key] || key;
      return tx.replace(/\{(\w+)\}/g, (_, k) => (params && k in params ? params[k] : '{' + k + '}'));
    };
    const nm = (o) => {
      const l = getLang();
      return (o && o.name && (o.name[l] || o.name.pt)) || (o && o.id) || '';
    };
    const emit = (ev) => { listeners.forEach((f) => { try { f(ev); } catch (e) {} }); };

    const fresh = () => {
      const t = now();
      const s = {
        v: 1, rev: 0, updatedAt: t, coins: D.startCoins || 0, seq: 0,
        placed: [], crops: {}, food: {}, pets: {},
        water: { n: ((D.supplies.find((x) => x.free) || {}).free || {}).cap || 0, t },
        area: { cols: (D.field || D.area).cols, rows: (D.field || D.area).rows, done: 0, pending: null },
        templeXp: 0, kingdom: { built: 0 },
        daily: { day: dayStr(t), counts: {}, claimed: {}, streak: 0, lastActiveDay: '' },
      };
      (D.start || []).forEach((st) => { s.placed.push({ uid: 'o' + (++s.seq), id: st.id, x: st.x, y: st.y, readyAt: 0, paid: 0 }); });
      return s;
    };
    S = fresh();

    const wallet = opts.wallet || { get: () => S.coins, add: (n) => { S.coins += n; } };
    const coins = () => wallet.get();
    const addCoins = (n, why, ref) => { if (!n) return; wallet.add(n); emit({ type: 'coins', delta: n, why, ref }); };
    const spend = (n, why, ref) => { if (n > coins()) return false; if (n) addCoins(-n, why, ref); return true; };

    function ensureDaily() {
      const today = dayStr(now());
      if (!S.daily || typeof S.daily !== 'object') S.daily = { day: today, counts: {}, claimed: {}, streak: 0, lastActiveDay: '' };
      if (S.daily.day !== today) {
        S.daily.day = today;
        S.daily.counts = {};
        S.daily.claimed = {};
      }
      if (!S.daily.counts) S.daily.counts = {};
      if (!S.daily.claimed) S.daily.claimed = {};
      if (typeof S.templeXp !== 'number' || !Number.isFinite(S.templeXp)) S.templeXp = 0;
    }

    function noteDailyAction(evName) {
      ensureDaily();
      const today = S.daily.day;
      S.daily.counts[evName] = (S.daily.counts[evName] || 0) + 1;
      if (S.daily.lastActiveDay !== today) {
        const yest = dayStr(now() - DAY);
        S.daily.streak = S.daily.lastActiveDay === yest ? (S.daily.streak || 0) + 1 : 1;
        S.daily.lastActiveDay = today;
      }
    }

    function normalize() {
      ensureDaily();
      ensureKingdom();
      // 02/12: casinhas de pets saíram da Colheita; migra saves antigos desbloqueando o pet direto em Mascotes
      if (S.placed && S.placed.length) {
        const legacyMap = { 'casa-onca': 'onca', 'casa-macaco': 'macaco' };
        let hadLegacy = false;
        S.placed = S.placed.filter((o) => {
          const pid = legacyMap[o.id];
          if (!pid) return true;
          hadLegacy = true;
          S.pets[pid] = Object.assign({ xp: 0 }, S.pets[pid] || {}, { unlocked: true });
          return false;
        });
        if (hadLegacy) delete S.crops.__none__;
      }
      const p = S.area.pending;
      if (p && now() >= p.readyAt) {
        if (!FIELD) { S.area.cols += ((p.add || {}).cols || 0); S.area.rows += ((p.add || {}).rows || 0); }
        S.area.done += 1; S.area.pending = null;
        emit({ type: 'area', cols: S.area.cols, rows: S.area.rows, zone: S.area.done });
      }
      if (FIELD) settleExtra();
      if (FIELD) {
        S.area.cols = FIELD.cols; S.area.rows = FIELD.rows;
        const top = FIELD.zones.length - 1;
        if (!(S.area.done >= 0)) S.area.done = 0;
        if (S.area.done > top) { S.area.done = top; S.area.pending = null; }
        fitPlaced();
        if (D.iso) {
          const open = openCells();
          for (const k of open) {
            const [cx, cy] = k.split(',').map(Number);
            if (!S.placed.some((o) => o.x === cx && o.y === cy)) {
              S.placed.push({ uid: 'o' + (++S.seq), id: 'canteiro', x: cx, y: cy, readyAt: 0, paid: 0 });
            }
          }
        }
      }
      const w = SUP.agua && SUP.agua.free ? SUP.agua : D.supplies.find((x) => x.free);
      if (w) {
        const every = w.free.everyMin * MIN;
        if (S.water.n >= w.free.cap) S.water.t = now();
        else {
          const k = Math.floor((now() - S.water.t) / every);
          if (k > 0) {
            S.water.n = Math.min(w.free.cap, S.water.n + k);
            S.water.t = S.water.n >= w.free.cap ? now() : S.water.t + k * every;
          }
        }
      }
    }
    // ---------- Campo grande: células liberadas = zonas já abertas (D.field.zones[0..done]) ----------
    const FIELD = D.field && D.field.zones && D.field.zones.length ? D.field : null;
    let openKey = null, openSet = null;
    function openCells() {
      if (!FIELD) return null;
      const key = S.area.done + ':' + extraZones().join(',');
      if (openKey === key && openSet) return openSet;
      const set = new Set();
      FIELD.zones.forEach((z, i) => { if (isOpenZone(i)) zoneCellKeys(z).forEach((k) => set.add(k)); });
      openKey = key; openSet = set;
      return set;
    }
    // ---------- terreno sem ordem (05/12): qualquer zona fechada pode ser comprada ----------
    // area.done continua sendo o trecho em ordem (é o que as versões antigas entendem); o que foi comprado fora de ordem
    // fica em area.extra e a obra dele em area.xpending.
    function zoneCellKeys(z) {
      const out = [];
      z.rects.forEach((r) => { for (let x = r[0]; x < r[0] + r[2]; x++) for (let y = r[1]; y < r[1] + r[3]; y++) out.push(x + ',' + y); });
      return out;
    }
    function extraZones() { return Array.isArray(S.area.extra) ? S.area.extra : []; }
    const isOpenZone = (i) => i <= S.area.done || extraZones().includes(i);
    function pendingZone() {
      if (S.area.pending) return { id: S.area.done + 1, readyAt: S.area.pending.readyAt };
      const x = S.area.xpending;
      return x ? { id: x.zone, readyAt: x.readyAt } : null;
    }
    function settleExtra() {
      const top = FIELD.zones.length - 1;
      if (!(S.area.done >= 0)) S.area.done = 0;
      let extra = [...new Set(extraZones().filter((i) => Number.isInteger(i) && i > 0 && i <= top))];
      const x = S.area.xpending;
      if (x && !(Number.isInteger(x.zone) && x.zone > 0 && x.zone <= top)) delete S.area.xpending;
      else if (x && now() >= x.readyAt) {
        if (!extra.includes(x.zone)) extra.push(x.zone);
        delete S.area.xpending;
        S.area.extra = extra;
        emit({ type: 'area', cols: FIELD.cols, rows: FIELD.rows, zone: x.zone });
      }
      // uma versão antiga do jogo comprou de novo (em ordem) uma zona que já era do jogador: devolve o que ela cobrou
      const twice = extra.filter((i) => i <= S.area.done);
      extra = extra.filter((i) => i > S.area.done);
      while (!S.area.pending && extra.includes(S.area.done + 1)) { S.area.done += 1; extra = extra.filter((i) => i !== S.area.done); }
      extra.sort((a, b) => a - b);
      if (extra.length) S.area.extra = extra; else delete S.area.extra;
      twice.forEach((i) => addCoins(FIELD.zones[i].cost || 0, 'refund', 'area'));
      if (twice.length) { S.rev += 1; S.updatedAt = now(); save(); } // gravado na hora: o estorno não se repete
    }
    // preço, tempo e nível pedidos dependem de QUANTOS canteiros já foram comprados, nunca de qual quadrado é.
    // A fila abaixo é a tabela antiga canteiro a canteiro: comprando em ordem, os valores são exatamente os de antes.
    const SCHEDULE = [];
    if (D.field && D.field.zones) D.field.zones.forEach((z, i) => {
      if (!i) return;
      const n = z.rects.reduce((a, r) => a + r[2] * r[3], 0), base = Math.floor((z.cost || 0) / n);
      for (let k = 0; k < n; k++) SCHEDULE.push({ cost: base + (k < (z.cost || 0) - base * n ? 1 : 0), buildMin: z.buildMin || 0, reqKingdom: z.reqKingdom || 0 });
    });
    function quote(id) {
      const pend = pendingZone();
      let bought = 0;
      FIELD.zones.forEach((z, i) => { if (i && (isOpenZone(i) || (pend && pend.id === i))) bought += zoneCellKeys(z).length; });
      const n = zoneCellKeys(FIELD.zones[id]).length;
      const from = Math.max(0, Math.min(bought, SCHEDULE.length - n));
      const units = SCHEDULE.slice(from, from + n), last = units[units.length - 1];
      return { id, rects: FIELD.zones[id].rects, cost: units.reduce((a, u) => a + u.cost, 0), buildMin: last.buildMin, reqKingdom: last.reqKingdom };
    }
    function firstClosed() {
      const pend = pendingZone();
      for (let i = 1; i < FIELD.zones.length; i++) if (!isOpenZone(i) && !(pend && pend.id === i)) return i;
      return null;
    }
    function fitsAt(itemId, x, y, ignoreUid) {
      const it = ITEMS[itemId]; if (!it) return false;
      const [w, h] = it.size;
      if (x < 0 || y < 0 || x + w > S.area.cols || y + h > S.area.rows) return false;
      const open = openCells();
      if (open) for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) if (!open.has((x + dx) + ',' + (y + dy))) return false;
      return !S.placed.some((o) => {
        if (o.uid === ignoreUid) return false;
        const [ow, oh] = ITEMS[o.id].size;
        return x < o.x + ow && x + w > o.x && y < o.y + oh && y + h > o.y;
      });
    }
    // Saves antigos (grade 5x5): reposiciona o que ficou fora das zonas abertas; sem espaço, devolve o que foi pago.
    function fitPlaced() {
      const bad = S.placed.filter((o) => ITEMS[o.id] && !fitsAt(o.id, o.x, o.y, o.uid));
      if (!bad.length) return;
      const open = openCells();
      bad.forEach((o) => {
        let spot = null;
        for (const k of open) {
          const [x, y] = k.split(',').map(Number);
          if (fitsAt(o.id, x, y, o.uid)) { spot = [x, y]; break; }
        }
        if (spot) { o.x = spot[0]; o.y = spot[1]; return; }
        S.placed = S.placed.filter((x) => x.uid !== o.uid);
        delete S.crops[o.uid];
        if (o.paid) wallet.add(o.paid);
      });
    }

    // ---------- Reino: o templo começa em ruínas e é reerguido por etapas pagas com moedas ----------
    const KING = () => (D.kingdom && D.kingdom.parts) || [];
    function ensureKingdom() {
      const n = S.kingdom && Number.isFinite(S.kingdom.built) ? Math.floor(S.kingdom.built) : 0;
      S.kingdom = { built: Math.max(0, Math.min(KING().length, n)) };
    }
    function kingdomView() {
      const parts = KING(), built = S.kingdom.built;
      return {
        stage: built, total: parts.length, complete: built >= parts.length && parts.length > 0,
        stageArt: (D.kingdom && D.kingdom.stageArt) || [],
        parts: parts.map((p, i) => {
          const uk = 'ku_' + (i + 1), ut = T(uk);
          return {
            id: p.id, name: nm(p), cost: p.cost, icon: p.icon || '',
            unlock: ut !== uk ? ut : '',
            state: i < built ? 'done' : (i === built ? 'next' : 'locked'),
          };
        }),
        next: parts[built] ? { id: parts[built].id, name: nm(parts[built]), cost: parts[built].cost } : null,
      };
    }
    function buildKingdom() {
      normalize();
      const p = KING()[S.kingdom.built];
      if (!p) return fail('max');
      if (!spend(p.cost, 'kingdom', p.id)) return fail('coins');
      S.kingdom.built += 1;
      S.templeXp = (S.templeXp || 0) + (p.xp || 0);
      noteDailyAction('kingdom');
      touch();
      emit({ type: 'kingdom', part: p.id, stage: S.kingdom.built, complete: S.kingdom.built >= KING().length });
      return { ok: true, part: p.id, stage: S.kingdom.built, cost: p.cost };
    }
    const touch = () => { S.rev += 1; S.updatedAt = now(); save(); if (hooks.onChange) hooks.onChange(S); };
    const fail = (error, extra) => Object.assign({ ok: false, error }, extra || null);

    // ---------- grade ----------
    const find = (uid) => S.placed.find((o) => o.uid === uid);
    const built = (o) => now() >= o.readyAt;
    function canPlace(itemId, x, y, ignoreUid) {
      normalize();
      return fitsAt(itemId, x, y, ignoreUid);
    }
    const count = (id) => S.placed.filter((o) => o.id === id).length;
    const itemCost = (id) => { const it = ITEMS[id]; return it.cost + (it.costStep || 0) * count(id); };

    function place(itemId, x, y) {
      normalize();
      const it = ITEMS[itemId]; if (!it) return fail('other');
      if (it.reqKingdom && S.kingdom.built < it.reqKingdom) return fail('kingdom', { need: it.reqKingdom });
      if (it.max && count(itemId) >= it.max) return fail('max');
      if (!canPlace(itemId, x, y)) return fail('busy');
      const cost = itemCost(itemId);
      if (!spend(cost, 'place', itemId)) return fail('coins');
      const o = { uid: 'o' + (++S.seq), id: itemId, x, y, readyAt: now() + (it.buildMin || 0) * MIN, paid: cost };
      S.placed.push(o);
      S.templeXp += 4;
      touch(); emit({ type: 'place', uid: o.uid, id: itemId, cost });
      return { ok: true, uid: o.uid, cost };
    }
    function move(uid, x, y) {
      normalize();
      const o = find(uid); if (!o) return fail('other');
      if (!canPlace(o.id, x, y, uid)) return fail('busy');
      o.x = x; o.y = y; touch(); emit({ type: 'move', uid });
      return { ok: true };
    }
    function remove(uid) {
      normalize();
      const o = find(uid); if (!o) return fail('other');
      const it = ITEMS[o.id];
      if (it.removable === false) return fail('norem');
      if (S.crops[uid]) return fail('removeplot');
      const pct = it.refundPct != null ? it.refundPct : (D.refundPct || 0);
      const back = Math.floor((o.paid || 0) * pct / 100);
      S.placed = S.placed.filter((x) => x.uid !== uid);
      if (back) addCoins(back, 'refund', o.id);
      touch(); emit({ type: 'remove', uid, refund: back });
      return { ok: true, refund: back };
    }
    const nextExpansion = () => {
      if (!FIELD) return (D.area.expansions || [])[S.area.done] || null;
      const id = firstClosed();
      return id == null ? null : quote(id);
    };
    // zone: qual área comprar (sem argumento, a primeira fechada)
    function expandArea(zone) {
      normalize();
      if (S.area.pending || S.area.xpending) return fail('expand');
      let ex = null, id = null;
      if (FIELD) {
        id = zone == null ? firstClosed() : zone;
        if (Number.isInteger(id) && id > 0 && id < FIELD.zones.length && !isOpenZone(id)) ex = quote(id);
      } else ex = nextExpansion();
      if (!ex) return fail('expand');
      if (ex.reqKingdom && S.kingdom.built < ex.reqKingdom) return fail('kingdom', { need: ex.reqKingdom });
      if (!spend(ex.cost, 'expand', 'area')) return fail('coins');
      const readyAt = now() + (ex.buildMin || 0) * MIN;
      if (FIELD && id !== S.area.done + 1) S.area.xpending = { zone: id, readyAt };
      else S.area.pending = { add: ex.add || null, readyAt };
      S.templeXp += 10;
      // (03/12) guarda readyAt antes do emit: um ouvinte da tela chama view() e, com buildMin 0, a obra já fecha e pending vira null
      touch(); emit({ type: 'expandStart', cost: ex.cost, readyAt });
      return { ok: true, readyAt };
    }

    // ---------- plantio, rega, adubo e colheita ----------
    function cropState(uid) {
      const c = S.crops[uid]; if (!c) return null;
      const msLeft = Math.max(0, c.ready - now());
      const progress = Math.max(0, Math.min(1, 1 - msLeft / c.total));
      return { plant: c.plant, ready: msLeft === 0, msLeft, total: c.total, progress, water: c.water, fert: c.fert, yieldMult: c.yieldMult };
    }
    function plant(uid, plantId) {
      normalize();
      const o = find(uid); if (!o) return fail('other');
      const it = ITEMS[o.id]; if (!it || it.kind !== 'plot') return fail('other');
      if (!built(o)) return fail('notready');
      if (S.crops[uid]) return fail('busy');
      const p = PLANTS[plantId]; if (!p) return fail('other');
      if (p.reqKingdom && S.kingdom.built < p.reqKingdom) return fail('kingdom', { need: p.reqKingdom });
      if (!spend(p.cost, 'plant', plantId)) return fail('coins');
      const total = p.growMin * MIN, t = now();
      S.crops[uid] = { plant: plantId, planted: t, ready: t + total, total, water: 0, fert: 0, yieldMult: 1 };
      noteDailyAction('plant');
      touch(); emit({ type: 'plant', uid, plant: plantId });
      return { ok: true };
    }
    function apply(uid, supId) {
      normalize();
      const c = S.crops[uid]; if (!c) return fail('other');
      if (now() >= c.ready) return fail('notready');
      const s = SUP[supId]; if (!s) return fail('other');
      const isWater = !!s.free;
      const field = isWater ? 'water' : 'fert';
      if (s.maxPerPlant && c[field] >= s.maxPerPlant) return fail('max');
      if (isWater) {
        if (S.water.n < 1) return fail('water');
        if (S.water.n >= s.free.cap) S.water.t = now();
        S.water.n -= 1;
      } else if (!spend(s.cost || 0, 'supply', supId)) return fail('coins');
      c[field] += 1;
      if (s.speed) c.ready = Math.max(now(), c.ready - Math.round(c.total * s.speed));
      if (s.yieldMult) c.yieldMult = Math.max(c.yieldMult, s.yieldMult);
      if (isWater) noteDailyAction('water');
      touch(); emit({ type: isWater ? 'water' : 'fertilize', uid, supId });
      return { ok: true };
    }
    const water = (uid) => apply(uid, (D.supplies.find((s) => s.free) || {}).id);
    const fertilize = (uid) => apply(uid, (D.supplies.find((s) => s.yieldMult) || {}).id);
    function harvest(uid) {
      normalize();
      const c = S.crops[uid]; if (!c) return fail('other');
      if (now() < c.ready) return fail('notready');
      const p = PLANTS[c.plant], n = Math.ceil(p.yield * c.yieldMult);
      S.food[p.food] = (S.food[p.food] || 0) + n;
      delete S.crops[uid];
      S.templeXp += 8;
      noteDailyAction('harvest');
      touch(); emit({ type: 'harvest', uid, food: p.food, n });
      return { ok: true, food: p.food, n };
    }

    // ---------- metas diárias e nível do Templo ----------
    function dailyView() {
      ensureDaily();
      const goals = (D.dailyGoals || []).map((g) => {
        const cur = Math.min(g.target, S.daily.counts[g.event] || 0);
        const claimed = !!S.daily.claimed[g.id];
        return { id: g.id, name: nm(g), cur, target: g.target, rewardCoins: g.rewardCoins, xp: g.xp || 0, ready: cur >= g.target && !claimed, claimed };
      });
      return { day: S.daily.day, streak: S.daily.streak || 0, goals };
    }
    function claimDaily(goalId) {
      normalize();
      const g = (D.dailyGoals || []).find((x) => x.id === goalId);
      if (!g) return fail('other');
      if (S.daily.claimed[g.id]) return fail('other');
      const cur = S.daily.counts[g.event] || 0;
      if (cur < g.target) return fail('notready');
      S.daily.claimed[g.id] = 1;
      if (g.xp) S.templeXp += g.xp;
      if (g.rewardCoins) addCoins(g.rewardCoins, 'daily', g.id);
      touch(); emit({ type: 'dailyClaim', id: g.id, coins: g.rewardCoins, xp: g.xp || 0 });
      return { ok: true, coins: g.rewardCoins, xp: g.xp || 0 };
    }
    function templeLevelInfo() {
      const lvls = D.templeLevels || [0];
      const xp = S.templeXp || 0;
      let lv = 0;
      lvls.forEach((req, i) => { if (xp >= req) lv = i; });
      const nextXp = lvls[lv + 1] != null ? lvls[lv + 1] : null;
      return { level: lv + 1, xp, prevXp: lvls[lv] || 0, nextXp };
    }

    // ---------- mascotes (independentes da Colheita; adotados na própria tela Mascotes) ----------
    function petState(id) {
      const p = PETS[id]; if (!p) return null;
      const st = S.pets[id] || {};
      const unlocked = !!st.unlocked;
      const xp = st.xp || 0;
      let lv = 0; p.levels.forEach((l, i) => { if (xp >= l.xp) lv = i; });
      const next = p.levels[lv + 1];
      const reqK = p.reqKingdom || 0;
      return {
        id, hasHouse: unlocked, houseReady: unlocked, houseMsLeft: 0,
        cost: p.cost || 0, reqKingdom: reqK, kingdomLocked: !!(reqK && S.kingdom.built < reqK),
        xp, level: lv + 1, maxLevel: p.levels.length, nextXp: next ? next.xp : null,
        bonus: p.levels[lv].bonus || {},
      };
    }
    function unlockPet(petId) {
      normalize();
      const p = PETS[petId]; if (!p) return fail('other');
      if (S.pets[petId] && S.pets[petId].unlocked) return fail('other');
      if (p.reqKingdom && S.kingdom.built < p.reqKingdom) return fail('kingdom', { need: p.reqKingdom });
      if (!spend(p.cost || 0, 'pet', petId)) return fail('coins');
      S.pets[petId] = Object.assign({ xp: 0 }, S.pets[petId] || {}, { unlocked: true });
      S.templeXp += 8;
      touch(); emit({ type: 'petUnlock', pet: petId });
      return { ok: true };
    }
    function feed(petId, foodId, qty) {
      normalize(); qty = Math.max(1, Math.floor(qty || 1));
      const p = PETS[petId]; if (!p) return fail('other');
      const ps = petState(petId); if (!ps.houseReady) return fail('nohouse');
      const per = p.eats[foodId]; if (!per) return fail('other');
      if ((S.food[foodId] || 0) < qty) return fail('food');
      S.food[foodId] -= qty;
      const before = ps.level; S.pets[petId] = S.pets[petId] || { xp: 0 }; S.pets[petId].xp += per * qty;
      S.templeXp += 5 * qty;
      const after = petState(petId).level;
      touch(); emit({ type: 'feed', pet: petId, food: foodId, xp: per * qty });
      if (after > before) emit({ type: 'levelUp', pet: petId, level: after });
      return { ok: true, xp: per * qty, level: after, levelUp: after > before };
    }
    // ---------- ligação com o Santuário (santuario-engine.js): comida sai daqui; Oncinha/Macaquinho antigos migram ----------
    function useFood(foodId, qty) {
      normalize(); qty = Math.max(1, Math.floor(qty || 1));
      if (!FOODS[foodId] || (S.food[foodId] || 0) < qty) return false;
      S.food[foodId] -= qty; S.templeXp += 5 * qty; touch();
      return true;
    }
    // água de presente (Ticket Aventura): pode passar do limite do regador; a recarga só volta abaixo dele
    function giveWater(qty) { normalize(); S.water.n += Math.max(0, Math.floor(qty || 0)); touch(); }
    function giveFood(foodId, qty) { normalize(); if (!FOODS[foodId]) return; S.food[foodId] = (S.food[foodId] || 0) + Math.max(0, Math.floor(qty || 0)); touch(); }
    function legacyPet(petId) { normalize(); const st = S.pets[petId]; return st && st.unlocked ? { xp: st.xp || 0 } : null; }
    function syncPetXp(petId, xp) { const st = S.pets[petId]; if (st && st.unlocked && xp > (st.xp || 0)) { st.xp = xp; touch(); } }
    function bonuses() {
      normalize(); const sum = { winCoinsPct: 0, energyMax: 0 };
      D.pets.forEach((p) => {
        const ps = petState(p.id);
        if (ps.houseReady) Object.keys(ps.bonus).forEach((k) => { sum[k] = (sum[k] || 0) + ps.bonus[k]; });
      });
      return sum;
    }
    const winCoins = (base) => Math.round(base * (1 + bonuses().winCoinsPct / 100));
    function grantWin(base) { const n = winCoins(base); addCoins(n, 'win', 'win'); touch(); return n; }

    function hasAttention() {
      normalize();
      for (const uid in S.crops) {
        const c = S.crops[uid];
        if (c && now() >= c.ready) return true;
      }
      return dailyView().goals.some((g) => g.ready);
    }

    // ---------- leitura para a tela ----------
    // state: open (aberta), pending (em obra), next (primeira fechada, só como sugestão) ou locked; fechadas também são compráveis
    function zonesView() {
      const pend = pendingZone(), first = firstClosed();
      return FIELD.zones.map((z, i) => {
        const state = isOpenZone(i) ? 'open' : pend && pend.id === i ? 'pending' : i === first ? 'next' : 'locked';
        const q = i && (state === 'next' || state === 'locked') ? quote(i) : z;
        return {
          id: i, rects: z.rects, cost: q.cost || 0, buildMin: q.buildMin || 0,
          reqKingdom: q.reqKingdom || 0,
          needKingdom: state !== 'open' && !!(q.reqKingdom && S.kingdom.built < q.reqKingdom),
          state,
          msLeft: state === 'pending' ? Math.max(0, pend.readyAt - now()) : 0,
        };
      });
    }
    function view() {
      normalize();
      const placed = S.placed.map((o) => ({
        uid: o.uid, id: o.id, x: o.x, y: o.y, built: built(o),
        msLeft: Math.max(0, o.readyAt - now()), crop: cropState(o.uid),
      }));
      const readyCount = placed.filter((o) => o.crop && o.crop.ready).length;
      return {
        coins: coins(),
        area: {
          cols: S.area.cols, rows: S.area.rows, next: nextExpansion(),
          pending: S.area.pending || S.area.xpending ? { msLeft: Math.max(0, (S.area.pending || S.area.xpending).readyAt - now()) } : null,
          field: FIELD ? {
            art: FIELD.art, modules: FIELD.modules || [], baseRows: FIELD.baseRows || FIELD.rows, moduleHeight: FIELD.moduleHeight || 1376, zones: zonesView(),
          } : null,
        },
        placed, readyCount,
        food: Object.assign({}, S.food),
        pets: D.pets.map((p) => petState(p.id)),
        water: { n: S.water.n, cap: ((D.supplies.find((s) => s.free) || {}).free || {}).cap || 0, nextMs: nextWaterMs() },
        daily: dailyView(),
        temple: templeLevelInfo(),
        kingdom: kingdomView(),
        iso: D.iso || null,
      };
    }
    function nextWaterMs() {
      const w = D.supplies.find((s) => s.free);
      if (!w || S.water.n >= w.free.cap) return 0;
      return Math.max(0, S.water.t + w.free.everyMin * MIN - now());
    }

    // ---------- salvar / carregar / sincronizar ----------
    function save() { if (storage) storage.set(KEY, JSON.stringify(pack())); }
    // No arquivo salvo, o que está em terreno fora de ordem vai separado (area.xplaced/xcrops): uma versão antiga do jogo
    // não conhece esse terreno e apagaria o plantio se o encontrasse na lista comum.
    function pack() {
      const o = JSON.parse(JSON.stringify(S));
      delete o.area.xplaced; delete o.area.xcrops;
      if (!FIELD || !extraZones().length) return o;
      const cells = new Set();
      extraZones().forEach((i) => zoneCellKeys(FIELD.zones[i]).forEach((k) => cells.add(k)));
      const outside = (p) => itemCells(p).some((k) => cells.has(k));
      const moved = o.placed.filter(outside);
      if (!moved.length) return o;
      o.area.xplaced = moved; o.area.xcrops = {};
      o.placed = o.placed.filter((p) => !outside(p));
      moved.forEach((p) => { if (o.crops[p.uid]) { o.area.xcrops[p.uid] = o.crops[p.uid]; delete o.crops[p.uid]; } });
      return o;
    }
    function itemCells(p) {
      const size = (ITEMS[p.id] && ITEMS[p.id].size) || [1, 1], out = [];
      for (let dx = 0; dx < size[0]; dx++) for (let dy = 0; dy < size[1]; dy++) out.push((p.x + dx) + ',' + (p.y + dy));
      return out;
    }
    function unpack(saved) {
      const o = Object.assign(fresh(), JSON.parse(JSON.stringify(saved)));
      const list = o.area.xplaced, crops = o.area.xcrops || {};
      delete o.area.xplaced; delete o.area.xcrops;
      (list || []).forEach((p) => {
        if (o.placed.some((q) => q.uid === p.uid)) return;
        const mine = itemCells(p), under = o.placed.filter((q) => itemCells(q).some((k) => mine.includes(k)));
        const crop = crops[p.uid];
        const empty = under.every((q) => q.id === 'canteiro' && !o.crops[q.uid]);
        if (under.length && !empty && p.id === 'canteiro') {
          // dois canteiros no mesmo quadrado, os dois com plantio: o de fora vira colheita no celeiro
          const plant = crop && PLANTS[crop.plant];
          if (plant) o.food[plant.food] = (o.food[plant.food] || 0) + Math.ceil(plant.yield * (crop.yieldMult || 1));
          return;
        }
        if (under.length && empty) o.placed = o.placed.filter((q) => !under.includes(q));
        o.placed.push(p);
        if (crop) o.crops[p.uid] = crop;
      });
      return o;
    }
    function load() {
      if (!storage) return false;
      const raw = storage.get(KEY); if (!raw) return false;
      try {
        const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (o && o.v === 1) { S = unpack(o); normalize(); return true; }
      } catch (e) {}
      return false;
    }
    function hydrate(remote) {
      if (!remote || remote.v !== 1) return false;
      if (remote.rev > S.rev || (remote.rev === S.rev && remote.updatedAt > S.updatedAt)) {
        S = unpack(remote); normalize(); save(); emit({ type: 'hydrate' }); return true;
      }
      return false;
    }
    const reset = () => { S = fresh(); save(); emit({ type: 'reset' }); };

    return {
      data: D, T, nm, get lang() { return getLang(); }, setLang: (l) => { curLang = l; }, now,
      view, on: (f) => { listeners.push(f); }, coins, canPlace, itemCost, count, hasAttention,
      place, move, remove, expandArea, buildKingdom, plant, water, fertilize, harvest, feed, unlockPet, claimDaily,
      bonuses, winCoins, grantWin, save, load, hydrate, reset, useFood, giveFood, giveWater, legacyPet, syncPetXp,
      foodStock: () => { normalize(); return Object.assign({}, S.food); }, kingdomBuilt: () => { normalize(); return S.kingdom.built; },
      serialize: () => pack(), _state: () => S,
      grantCoins: (n) => { addCoins(n, 'gift', 'gift'); touch(); },
    };
  }

  const api = { create, validate, KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Colheita = api;
})(typeof window !== 'undefined' ? window : globalThis);

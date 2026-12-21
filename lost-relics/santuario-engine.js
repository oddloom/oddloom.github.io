// Lógica do Santuário (sem tela). O estado fica em save.santuario; moedas = save.coins; diamantes = save.diamonds.
// Comida só vem da Colheita (opts.colheita: instância do motor Colheita).
(function (root) {
  'use strict';
  const MIN = 60e3, HOUR = 3600e3;

  function create(opts) {
    const D = opts.data;
    const now = opts.now || (() => Date.now());
    const rng = opts.rng || Math.random;
    const C = opts.colheita;
    const getSave = opts.getSave;
    const persist = opts.persist || (() => {});
    const listeners = [];
    const emit = (e) => { listeners.forEach((f) => { try { f(e); } catch (x) {} }); };
    const SPEC = {}; D.species.forEach((s) => { SPEC[s.id] = s; });
    const SECT = {}; D.sectors.forEach((s) => { SECT[s.id] = s; });
    const fail = (error, extra) => Object.assign({ ok: false, error }, extra || {});
    const whole = (v) => Math.max(0, Math.floor(+v || 0));

    const fresh = () => ({ v: 1, rev: 0, updatedAt: now(), seq: 0, pets: {}, eggs: [], nest: null, bought: {}, stash: [], bosses: {}, album: {}, ftue: 0 });

    function state() {
      const sv = getSave(); if (!sv) return null;
      let s = sv.santuario;
      if (!s || s.v !== 1) { s = sv.santuario = fresh(); }
      ['pets', 'bought', 'bosses', 'album', 'seen', 'released', 'gone', 'rel'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
      ['eggs', 'stash'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
      migrate(s);
      return s;
    }
    // Oncinha e Macaquinho já adotados na tela antiga chegam como Adultos (nunca perdem XP). Pode rodar quantas vezes for.
    function migrate(s) {
      if (!C) return;
      let changed = false;
      D.species.forEach((sp) => {
        if (!sp.legacy) return;
        const old = C.legacyPet(sp.legacy);
        if (!old || s.pets[sp.id] || s.released[sp.id]) return;
        s.pets[sp.id] = born(s, sp.id, Math.max(old.xp, D.xp[sp.rarity][D.adultLevel - 1]), true);
        // quem já tinha o bicho não precisa do ovo de onça do começo
        changed = true;
      });
      // quem já tinha bicho antes das necessidades começa com tudo cheio (nunca perde nada)
      Object.keys(s.pets).forEach((id) => {
        const p = s.pets[id];
        if (!p) return;
        if (!p.nd) { p.nd = { h: 100, c: 100, f: 100, at: now() }; changed = true; }
        const maxEvo = (evoConfig(id) || D.evolution).maxStage;
        if (!p.evo || p.evo < 1) { p.evo = 1; changed = true; }
        else if (p.evo > maxEvo) { p.evo = maxEvo; changed = true; }
        if (!Array.isArray(p.careDays)) { p.careDays = []; changed = true; }
      });
      if (changed) touch(s);
    }
    function newPet(xp, legacy) {
      const t = now();
      return { xp, born: t, fedAt: 0, fedN: 0, playedAt: 0, giftAt: t, legacy: legacy ? 1 : 0, evo: 1, careDays: [], nd: { h: 100, c: 100, f: 100, at: t } };
    }
    // geração: 1 para o primeiro bicho da espécie; sobe a cada despedida (identifica qual bicho saiu ao juntar aparelhos)
    function born(s, id, xp, legacy) { return Object.assign(newPet(xp, legacy), { gen: whole(s.gone && s.gone[id]) + 1 }); }
    function touch(s) { s.rev = (+s.rev || 0) + 1; s.updatedAt = now(); persist(); }

    const coins = () => whole((getSave() || {}).coins);
    const diamonds = () => whole((getSave() || {}).diamonds);
    function addCoins(n, why) { if (!n) return; const sv = getSave(); sv.coins = Math.max(0, whole(sv.coins) + n); emit({ type: 'coins', delta: n, why }); }
    function addDiamonds(n, why) { if (!n) return; const sv = getSave(); sv.diamonds = Math.max(0, whole(sv.diamonds) + n); emit({ type: 'diamonds', delta: n, why }); }

    const kingdom = () => (C ? C.kingdomLevel() : 0);
    const sectorOpen = (id) => !!SECT[id] && kingdom() >= SECT[id].kingdom;

    function levelOf(sp, xp) { const t = D.xp[sp.rarity]; let lv = 0; t.forEach((req, i) => { if (xp >= req) lv = i; }); return lv + 1; }
    function foodXp(sp, food) { return sp.fav.indexOf(food) >= 0 ? D.feed.fav : sp.like.indexOf(food) >= 0 ? D.feed.like : D.feed.other; }

    function fedInfo(p) {
      const w = D.feed.windowH * HOUR;
      if (!p.fedAt || now() - p.fedAt >= w || p.fedAt > now() + w) return { left: D.feed.max, waitMs: 0 };
      const left = Math.max(0, D.feed.max - p.fedN);
      return { left, waitMs: left ? 0 : p.fedAt + w - now() };
    }
    function playWait(p) { const w = D.play.cooldownH * HOUR; return !p.playedAt || p.playedAt > now() + w ? 0 : Math.max(0, p.playedAt + w - now()); }
    function giftAmount(sp, p) {
      if (levelOf(sp, p.xp) < D.adultLevel) return 0;
      const h = Math.min(D.gift.capH, Math.max(0, now() - p.giftAt) / HOUR);
      return Math.floor(h * D.gift.perHour[sp.rarity] + 1e-9);
    }

    // necessidades: valor guardado + queda por hora desde `at`
    function needsOf(p) {
      const N = D.needs, nd = p.nd || { h: 100, c: 100, f: 100, at: now() };
      const hours = nd.at > now() ? 0 : (now() - nd.at) / HOUR, out = {};
      ['h', 'c', 'f'].forEach((k) => { out[k] = Math.max(0, Math.min(100, (+nd[k] >= 0 ? +nd[k] : 100) - N.perHour[k] * hours)); });
      return out;
    }
    function raise(p, patch) {
      const cur = needsOf(p); p.nd = { h: cur.h, c: cur.c, f: cur.f, at: now() };
      Object.keys(patch).forEach((k) => { p.nd[k] = Math.max(0, Math.min(100, p.nd[k] + patch[k])); });
    }
    const lowest = (n) => Math.min(n.h, n.c, n.f);

    // ---------- evolução em 3 fases de alta dificuldade ----------
    function dayKey(ts) {
      const d = new Date(ts);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function recordCareDay(p) {
      if (!Array.isArray(p.careDays)) p.careDays = [];
      const k = dayKey(now());
      if (p.careDays.indexOf(k) < 0) p.careDays.push(k);
    }
    function evoConfig(id) {
      const cr = D.creatures && D.creatures[id];
      return (cr && cr.evolution) || D.evolution;
    }
    function mainWins() {
      const sv = getSave() || {};
      const cleared = Object.keys(sv.stars || {}).filter((k) => +sv.stars[k] > 0).length;
      return Math.max(whole(sv.wins), cleared);
    }
    function mainRelics() {
      const sv = getSave() || {}, s = sv.santuario || {};
      const countTrue = (m) => Object.keys(m || {}).filter((k) => +m[k] > 0).length;
      return countTrue(sv.relicsPaid) + countTrue(sv.seals) + countTrue(s.bosses);
    }
    function evoViewOf(id, p) {
      const cfg = evoConfig(id);
      if (!cfg || !p) return null;
      const stage = Math.max(1, Math.min(cfg.maxStage, whole(p.evo) || 1));
      const curDef = cfg.stages.find((x) => x.stage === stage) || cfg.stages[0];
      const nextDef = cfg.stages.find((x) => x.stage === stage + 1) || null;
      const careDays = Array.isArray(p.careDays) ? p.careDays.length : 0;
      const wins = mainWins(), relics = mainRelics();
      if (!nextDef || !nextDef.req) {
        return { stage, maxStage: cfg.maxStage, nameKey: curDef.nameKey, nextNameKey: null, reqs: [], pct: 100, ready: false, reward: null, careDays, wins, relics };
      }
      const r = nextDef.req, reqs = [];
      if (r.xp > 0) reqs.push({ key: 'xp', cur: Math.min(p.xp, r.xp), raw: p.xp, req: r.xp, met: p.xp >= r.xp });
      if (r.careDays > 0) reqs.push({ key: 'days', cur: Math.min(careDays, r.careDays), raw: careDays, req: r.careDays, met: careDays >= r.careDays });
      if (r.wins > 0) reqs.push({ key: 'wins', cur: Math.min(wins, r.wins), raw: wins, req: r.wins, met: wins >= r.wins });
      if (r.relics > 0) reqs.push({ key: 'relics', cur: Math.min(relics, r.relics), raw: relics, req: r.relics, met: relics >= r.relics });
      const pct = reqs.length ? Math.round(reqs.reduce((acc, q) => acc + Math.min(1, q.raw / q.req), 0) / reqs.length * 100) : 100;
      const ready = reqs.every((q) => q.met);
      return {
        stage, maxStage: cfg.maxStage, nameKey: curDef.nameKey, nextStage: nextDef.stage, nextNameKey: nextDef.nameKey,
        reqs, pct, ready, reward: nextDef.reward || null, careDays, wins, relics,
      };
    }
    function evoView(id) {
      const s = state(), p = s && s.pets[id];
      return p ? evoViewOf(id, p) : null;
    }
    function evolve(petId) {
      const s = state(), sp = SPEC[petId], p = s && s.pets[petId];
      if (!sp || !p) return fail('other');
      const ev = evoViewOf(petId, p);
      if (!ev || !ev.nextStage) return fail('max');
      if (!ev.ready) return fail('notready', { evo: ev });
      const from = ev.stage, to = ev.nextStage;
      p.evo = to;
      p.evolvedAt = now();
      const rew = ev.reward || {}, c = whole(rew.coins), d = whole(rew.diamonds);
      if (c) addCoins(c, 'evolve');
      if (d) addDiamonds(d, 'evolve');
      touch(s);
      emit({ type: 'evolve', pet: petId, from, to, coins: c, diamonds: d });
      return { ok: true, pet: petId, from, to, coins: c, diamonds: d, evo: evoViewOf(petId, p) };
    }

    function petView(id) {
      const s = state(), sp = SPEC[id], p = s && s.pets[id]; if (!sp || !p) return null;
      const t = D.xp[sp.rarity], level = levelOf(sp, p.xp), next = t[level] != null ? t[level] : null, prev = t[level - 1];
      const f = fedInfo(p);
      return {
        id, sector: sp.sector, rarity: sp.rarity, xp: p.xp, level, nextXp: next,
        pct: next == null ? 100 : Math.round((p.xp - prev) / (next - prev) * 100),
        stage: level >= D.adultLevel ? 'adulto' : 'filhote',
        evo: evoViewOf(id, p),
        feedLeft: f.left, feedWaitMs: f.waitMs, playWaitMs: playWait(p), gift: giftAmount(sp, p),
        needs: { h: Math.round(needsOf(p).h), c: Math.round(needsOf(p).c), f: Math.round(needsOf(p).f) },
        mood: lowest(needsOf(p)) >= 60 ? 'happy' : lowest(needsOf(p)) >= D.needs.low ? 'ok' : 'sad', care: lowest(needsOf(p)) < D.needs.low,
      };
    }

    // ---------- ovos ----------
    // espécies que ainda podem sair de um ovo (setor + raridade), descontando os ovos já guardados ou no ninho
    function missing(sector, rarity) {
      const s = state();
      return D.species.filter((x) => x.sector === sector && x.rarity === rarity && !s.pets[x.id]);
    }
    function pending(sector, rarity) {
      const s = state();
      return s.eggs.concat(s.nest ? [s.nest] : []).filter((e) => e.sector === sector && e.rarity === rarity).length;
    }
    const canGetEgg = (sector, rarity) => missing(sector, rarity).length > pending(sector, rarity);
    function eggPrice(sector, rarity) {
      const s = state();
      return { coins: rarity === 'r' ? D.egg.rareCoins : D.egg.commonBase + D.egg.commonStep * whole(s.bought[sector]) };
    }
    function pushEgg(s, sector, rarity, extra) {
      const egg = Object.assign({ uid: 'e' + (++s.seq) + '-' + now().toString(36), sector, rarity }, extra || {});
      s.eggs.push(egg); return egg;
    }
    function buyEgg(sector, rarity) {
      const s = state();
      if (!sectorOpen(sector) || (rarity !== 'c' && rarity !== 'r')) return fail('other');
      if (!canGetEgg(sector, rarity)) return fail('soldout');
      const price = eggPrice(sector, rarity);
      if (coins() < price.coins) return fail('coins');
      addCoins(-price.coins, 'egg'); if (rarity === 'c') s.bought[sector] = whole(s.bought[sector]) + 1;
      const egg = pushEgg(s, sector, rarity);
      touch(s); emit({ type: 'egg', egg });
      return { ok: true, egg };
    }
    // ovo de presente (Ticket Aventura): só se ainda houver bicho dessa raridade para nascer
    // bicho dado direto, já nascido (prêmio da fase difícil do filhote)
    function grantPet(id) {
      const s = state();
      if (!s || !D.species.some((x) => x.id === id) || s.pets[id]) return fail('soldout');
      s.pets[id] = born(s, id, 0); touch(s);
      return { ok: true };
    }
    function claimJaguarRescue(level) {
      const sv = getSave();
      if (!sv || sv.oncaPrize || !SPEC.onca || !Number.isInteger(level)) return false;
      if (!(sv.stars?.[level] > 0 || sv.unlocked > level)) return false;
      const s = state();
      const alreadyHadJaguar = s.pets.onca || s.released.onca || s.gone.onca || s.seen.onca;
      sv.oncaPrize = 1;
      if (!alreadyHadJaguar) s.pets.onca = born(s, 'onca', 0);
      touch(s);
      return !alreadyHadJaguar;
    }
    function grantEgg(sector, rarity) {
      const s = state();
      if (!canGetEgg(sector, rarity)) return fail('soldout');
      const egg = pushEgg(s, sector, rarity);
      touch(s); emit({ type: 'egg', egg });
      return { ok: true, egg };
    }
    function toNest(uid) {
      const s = state();
      if (s.nest) return fail('busy');
      const i = s.eggs.findIndex((e) => e.uid === uid); if (i < 0) return fail('other');
      if (!sectorOpen(s.eggs[i].sector)) return fail('kingdom', { need: SECT[s.eggs[i].sector].kingdom });
      const e = s.eggs.splice(i, 1)[0];
      s.nest = Object.assign({}, e, { setAt: now(), readyAt: now() + (e.instant ? 0 : D.hatchMin[e.rarity] * MIN) });
      if (e.ftue && s.ftue === 1) s.ftue = 2;
      touch(s); emit({ type: 'nest' });
      return { ok: true };
    }
    function hatch() {
      const s = state(), e = s.nest; if (!e) return fail('other');
      if (now() < e.readyAt) return fail('notready');
      let pool = missing(e.sector, e.rarity);
      if (e.species) pool = pool.filter((x) => x.id === e.species);
      if (!pool.length) pool = missing(e.sector, e.rarity);
      s.nest = null;
      if (!pool.length) { // a conta já ganhou o bicho por outro caminho (ex.: migração): devolve o preço do ovo
        addCoins(e.rarity === 'r' ? D.egg.rareCoins : D.egg.commonBase, 'refund');
        touch(s); return fail('soldout');
      }
      const sp = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
      s.pets[sp.id] = born(s, sp.id, 0);
      if (e.ftue && s.ftue === 2) s.ftue = 3;
      touch(s); emit({ type: 'hatch', pet: sp.id, rarity: sp.rarity });
      return { ok: true, pet: sp.id };
    }

    // ---------- alimentar, brincar, presentes ----------
    function afterXp(sp, p, before) {
      const level = levelOf(sp, p.xp), grew = before < D.adultLevel && level >= D.adultLevel;
      if (grew) p.giftAt = now(); // presentes começam quando vira adulto
      if (p.legacy && C) C.syncPetXp(sp.legacy, p.xp); // bônus antigo da Oncinha/Macaquinho continua subindo
      return { level, levelUp: level > before, grew };
    }
    function feed(petId, food) {
      const s = state(), sp = SPEC[petId], p = s.pets[petId]; if (!sp || !p) return fail('other');
      const f = fedInfo(p); if (!f.left) return fail('full', { waitMs: f.waitMs });
      if (!C || !C.useFood(food, 1)) return fail('food');
      if (f.left === D.feed.max) { p.fedAt = now(); p.fedN = 0; }
      p.fedN++;
      const gain = foodXp(sp, food), before = levelOf(sp, p.xp);
      raise(p, { h: D.needs.feedGain[gain === D.feed.fav ? 'fav' : gain === D.feed.like ? 'like' : 'other'] });
      recordCareDay(p);
      // presente acumulado de adulto não se perde ao comer
      p.xp += gain;
      const r = afterXp(sp, p, before);
      let step = false;
      if (s.ftue === 3 && p.fedN >= D.ftueCorn) { s.ftue = 4; step = true; }
      if (s.ftue === 3 && !step && !(C.food()[food] > 0)) s.ftue = 4;
      touch(s); emit(Object.assign({ type: 'feed', pet: petId, food, xp: gain }, r));
      return Object.assign({ ok: true, xp: gain }, r);
    }
    const canPlay = (petId) => { const s = state(), p = s.pets[petId]; return !!p && (playWait(p) === 0 || s.ftue === 4); };
    // score de 0 a 1 (desempenho no minijogo)
    function finishPlay(petId, score) {
      const s = state(), sp = SPEC[petId], p = s.pets[petId]; if (!sp || !p) return fail('other');
      if (!canPlay(petId)) return fail('wait');
      const k = Math.max(0, Math.min(1, +score || 0));
      const won = Math.round(D.play.coinsMin + (D.play.coinsMax - D.play.coinsMin) * k);
      const before = levelOf(sp, p.xp);
      p.playedAt = now(); p.xp += D.play.xp; raise(p, { f: D.needs.playGain }); recordCareDay(p);
      const r = afterXp(sp, p, before);
      if (s.ftue === 4) s.ftue = 5;
      addCoins(won, 'play');
      touch(s); emit(Object.assign({ type: 'play', pet: petId, coins: won, xp: D.play.xp }, r));
      return Object.assign({ ok: true, coins: won, xp: D.play.xp }, r);
    }
    // brincadeira livre (sem prêmio): só devolve a diversão
    function playFun(petId) {
      const s = state(), p = s.pets[petId]; if (!p) return fail('other');
      raise(p, { f: D.needs.playGain }); recordCareDay(p); touch(s); emit({ type: 'fun', pet: petId });
      return { ok: true };
    }
    // banho: sempre limpa; só rende XP quando o bicho estava sujo (limite natural pelo tempo)
    function bath(petId) {
      const s = state(), sp = SPEC[petId], p = s.pets[petId]; if (!sp || !p) return fail('other');
      const dirty = needsOf(p).c <= D.needs.bathBelow, before = levelOf(sp, p.xp);
      raise(p, { c: 100 }); recordCareDay(p);
      let r = { level: before, levelUp: false, grew: false }, xp = 0;
      if (dirty) { xp = D.needs.bathXp; p.xp += xp; r = afterXp(sp, p, before); }
      touch(s); emit(Object.assign({ type: 'bath', pet: petId, xp }, r));
      return Object.assign({ ok: true, xp, dirty }, r);
    }
    // presente do tutorial: filhote ainda não deixa presentes, então vale 1 hora de um adulto comum
    const ftueGift = () => D.gift.perHour.c;
    function collectGift(petId) {
      const s = state(), sp = SPEC[petId], p = s.pets[petId]; if (!sp || !p) return fail('other');
      if (s.ftue === 5) {
        const n = giftAmount(sp, p) || ftueGift();
        p.giftAt = now(); s.ftue = 6; addCoins(n, 'gift'); touch(s); emit({ type: 'gift', pet: petId, coins: n });
        return { ok: true, coins: n };
      }
      const n = giftAmount(sp, p); if (!n) return fail('notready');
      const rate = D.gift.perHour[sp.rarity];
      // guarda a fração que ainda não virou moeda; no teto de 8 h recomeça do zero
      p.giftAt = now() - p.giftAt >= D.gift.capH * HOUR ? now() : p.giftAt + Math.round(n / rate * HOUR);
      addCoins(n, 'gift'); touch(s); emit({ type: 'gift', pet: petId, coins: n });
      return { ok: true, coins: n };
    }
    // A despedida ? opt-in, apenas de adultos, e preserva o hist?rico do ?lbum.
    function releasePreview(id) {
      const s = state(), sp = SPEC[id], p = s && s.pets[id];
      if (!sp || !p || s.ftue < 8 || levelOf(sp, p.xp) < D.adultLevel) return fail('other');
      const maximum = levelOf(sp, p.xp) >= D.xp[sp.rarity].length;
      const bonus = D.gift.perHour[sp.rarity] * D.gift.capH * (maximum ? 2 : 1);
      const pending = giftAmount(sp, p);
      return { ok: true, bonus, pending, total: bonus + pending, maximum };
    }
    function releasePet(id) {
      const preview = releasePreview(id); if (!preview.ok) return preview;
      const s = state();
      s.seen[id] = 1;
      s.released[id] = 1; // impede que a migra??o da Colheita recrie o animal legado
      const gen = Math.max(whole(s.pets[id].gen) || 1, whole(s.gone[id]) + 1);
      s.gone[id] = gen;
      s.rel[id + '#' + gen] = { c: preview.total, at: now() }; // lançamento permanente: ver mergeReleases no engine.js
      delete s.pets[id];
      addCoins(preview.total, 'pet_release'); touch(s);
      emit({ type: 'petRelease', pet: id, coins: preview.total, maximum: preview.maximum });
      return preview;
    }
    function giftTotal() { const s = state(); return Object.keys(s.pets).reduce((a, id) => a + (SPEC[id] ? giftAmount(SPEC[id], s.pets[id]) : 0), 0); }

    // ---------- álbum e chefes ----------
    function albumView() {
      const s = state();
      return D.sectors.map((sec) => {
        const list = D.species.filter((x) => x.sector === sec.id);
        const complete = list.every((x) => !!s.pets[x.id] || !!s.seen[x.id]);
        return { sector: sec.id, species: list.map((x) => ({ id: x.id, rarity: x.rarity, owned: !!s.pets[x.id], seen: !!s.pets[x.id] || !!s.seen[x.id] })), complete, claimed: !!s.album[sec.id] };
      });
    }
    function claimAlbum(sector) {
      const s = state(), page = albumView().find((a) => a.sector === sector);
      if (!page || !page.complete || page.claimed) return fail('other');
      const i = D.sectors.findIndex((x) => x.id === sector), next = D.sectors[i + 1];
      s.album[sector] = 1;
      // prêmio: ovo raro do próximo setor (o que ainda não abriu fica guardado)
      if (next && canGetEgg(next.id, 'r')) pushEgg(s, next.id, 'r');
      else s.stash.push({ sector: next ? next.id : 'cenote', rarity: 'r', from: 'album' });
      touch(s); emit({ type: 'albumClaim', sector });
      return { ok: true };
    }
    function bossWin(kind) {
      const sector = D.bossEgg[kind]; if (!sector) return fail('other');
      const s = state(); if (!s || s.bosses[kind]) return fail('other');
      s.bosses[kind] = 1; s.stash.push({ sector, rarity: 'r', from: 'boss:' + kind });
      touch(s); emit({ type: 'bossEgg', sector });
      return { ok: true, sector };
    }

    // ---------- primeira visita ----------
    function startFtue() {
      const s = state(); if (!s || s.ftue) return s ? s.ftue : 0;
      if (s.pets.onca) { // veterano: já tem a onça, vai direto à comida
        s.ftue = 3; s.pets.onca.fedAt = 0; s.pets.onca.fedN = 0;
      } else if (canGetEgg('felinos', 'c')) {
        s.eggs = s.eggs.filter((e) => !e.ftue);
        pushEgg(s, 'felinos', 'c', { ftue: 1, instant: 1, species: 'onca' }); s.ftue = 1;
      } else s.ftue = 8;
      if (s.ftue < 8 && C && !s.corn) { s.corn = 1; C.giveFood('milho', D.ftueCorn); }
      touch(s);
      return s.ftue;
    }
    function setFtue(n) { const s = state(); if (n > s.ftue) { s.ftue = n; touch(s); } }
    // o pet usado no tutorial
    function ftuePet() { const s = state(); return s.pets.onca ? 'onca' : Object.keys(s.pets)[0] || null; }

    function view() {
      const s = state();
      return {
        coins: coins(), diamonds: diamonds(), kingdom: kingdom(), ftue: s.ftue,
        eggs: s.eggs.slice(),
        nest: s.nest ? Object.assign({}, s.nest, { msLeft: Math.max(0, s.nest.readyAt - now()) }) : null,
        sectors: D.sectors.map((sec) => ({
          id: sec.id, open: sectorOpen(sec.id), reqKingdom: sec.kingdom,
          pets: D.species.filter((x) => x.sector === sec.id && s.pets[x.id]).map((x) => petView(x.id)),
          shop: ['c', 'r'].map((r) => ({ rarity: r, price: eggPrice(sec.id, r), available: canGetEgg(sec.id, r), complete: !missing(sec.id, r).filter((x) => x.rarity === r).length })),
        })),
        stash: s.stash.slice(), gifts: giftTotal(), album: albumView(),
        food: C ? C.food() : {},
      };
    }
    function hasAttention() {
      const sv = getSave(); if (!sv || !sv.santuario) return false;
      const s = state();
      if (s.nest && now() >= s.nest.readyAt) return true;
      return Object.keys(s.pets).some((id) => SPEC[id] && ((levelOf(SPEC[id], s.pets[id].xp) >= D.adultLevel && now() - s.pets[id].giftAt >= D.gift.capH * HOUR) || lowest(needsOf(s.pets[id])) < D.needs.low || (evoViewOf(id, s.pets[id]) || {}).ready));
    }

    return {
      data: D, now, state, view, petView, evoView, evolve, levelOf, foodXp, on: (f) => { listeners.push(f); },
      coins, diamonds, sectorOpen, eggPrice, canGetEgg, playFun, bath, buyEgg, grantEgg, grantPet, claimJaguarRescue, toNest, hatch, feed, canPlay, finishPlay,
      collectGift, giftTotal, releasePreview, releasePet, albumView, claimAlbum, bossWin, startFtue, setFtue, ftuePet, hasAttention,
    };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Santuario = api;
})(typeof window !== 'undefined' ? window : globalThis);

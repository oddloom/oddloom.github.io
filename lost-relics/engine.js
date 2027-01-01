// Lost Relics — regras do jogo, sem desenho nem som.
// Tudo aqui é determinístico (semente) pra poder testar e simular partidas no Node.
//
// Peças: gem (joia, pode ter especial), rock (rocha, não cai), artifact (baú que desce até a saída).
// Célula: mask (existe no tabuleiro), sand (0-2 camadas embaixo da peça).
// Especiais: lineH / lineV (foguete), barrel (bomba, explode 5x5), idol (bola de luz), nova (Sol Ardente),
// beetle (escaravelho: quadrado 2x2; limpa a cruz e voa até um alvo útil).
(function (root) {
  'use strict';

  const SCORE = { gem: 30, line: 120, beetle: 160, barrel: 200, idol: 300, nova: 400, rock: 40, sand: 60, vine: 40, artifact: 1000, treasure: 250, boss: 500 };
  // Regra da bomba. 2 (especiais v4): 5x5 de uma vez; bomba + bomba = 7x7. 1 (até a 1.90): 3x3 duas vezes; bomba + bomba = 5x5.
  // O jogo usa sempre a 2. O servidor põe regraBomba: 1 na fase para conferir a jogada de quem não atualizou.
  const BOMBAS = { 1: { raio: 1, duas: true, dupla: 2 }, 2: { raio: 2, duas: false, dupla: 3 } };
  const bombaDe = (s) => BOMBAS[s.level && s.level.regraBomba === 1 ? 1 : 2];
  // Vagoneta: é uma peça que ocupa a casa. regraVagoneta: 1 = regra antiga (a joia ficava na mesma casa); o servidor usa para
  // conferir a jogada de quem não atualizou.
  const vagonetaPeca = (s) => !!(s.level && s.level.cart) && s.level.regraVagoneta !== 1;
  const BEETLE_FLY = 5; // ondas de voo do Escaravelho Dourado até o alvo (5 x 0,085 s no jogo = ~0,4 s)
  const GEM_NAMES = ['ruby', 'emerald', 'sapphire', 'topaz', 'amethyst', 'diamond'];

  // ---------- sorteio com semente (estado copiável) ----------
  function rand(s) {
    let a = (s.seed = (s.seed + 0x6D2B79F5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const randInt = (s, n) => Math.floor(rand(s) * n);

  // ---------- criação ----------
  function newGem(s, color, special) {
    return { id: s.nextId++, kind: 'gem', color, special: special || null, armed: false, vine: false };
  }

  // Legenda do layout:
  //  .  joia      x  sem casa     s/S  areia 1/2 camadas
  //  r/R/T rocha 1/2/3            v  joia presa no cipó (w/W = cipó sobre areia 1/2)
  //  a  baú (artefato)
  //  m  Musgo Vivo (bloco que se espalha)   b  Ídolo Amaldiçoado (joia com contagem; zerou = derrota)
  //  o  pedrinhas (só com level.pebbles = { stock, min, max, hold }: escorrem pelas casas abertas e saem pela fileira de baixo)
  function createState(level, seed) {
    const rows = level.layout;
    const H = rows.length, W = rows[0].length;
    const s = {
      W, H, mask: [], grid: [], sand: [],
      colors: level.colors, seed: (level.fixedSeed != null ? level.fixedSeed : seed) >>> 0, nextId: 1,
      score: 0, moves: level.moves, cascade: 0, rescue: level.rescue ? { power: 0 } : null,
      goals: level.goals.map((g) => Object.assign({ count: 0 }, g)),
      artifactsLeft: level.artifacts || 0, artifactMax: level.artifactMax || 1,
      sandTotal: 0, level,
    };
    const vines = [], bombs = [], skulls = [];
    s.plates = [];
    for (let y = 0; y < H; y++) {
      s.mask.push([]); s.grid.push([]); s.sand.push([]);
      for (let x = 0; x < W; x++) {
        const ch = rows[y][x];
        s.mask[y].push(ch !== 'x');
        let sand = 0;
        if (ch === 's' || ch === 'w' || ch === 'G') sand = 1;
        if (ch === 'S' || ch === 'W') sand = 2;
        s.sand[y].push(sand);
        s.sandTotal += sand;
        let p = null;
        if (ch === 'r' || ch === 'R' || ch === 'T') p = { id: s.nextId++, kind: 'rock', hp: ch === 'r' ? 1 : ch === 'R' ? 2 : 3 };
        if (level.houses && p?.kind === "rock") p.house = true;
        if (level.cups && p?.kind === 'rock') p.cup = true;
        if (ch === 'a') { p = { id: s.nextId++, kind: 'artifact' }; s.artifactsLeft--; }
        if (ch === 'm') p = { id: s.nextId++, kind: 'moss', hp: 1 };
        if (ch === 'o') p = { id: s.nextId++, kind: 'pebble' };
        if (ch === 'g' || ch === 'G') p = { id: s.nextId++, kind: 'gate' }; // portão: nada passa nem quebra até pisar em todas as placas
        if (ch === 'k') p = { id: s.nextId++, kind: 'keg' }; // barril no chão: combinação encostada explode 3x3
        if (!level.rk && ch === 'p') s.plates.push({ x, y, on: false });
        if (ch === 'c') skulls.push(y * W + x);
        if (ch === 'b') bombs.push(y * W + x);
        if (ch === 'v' || ch === 'w' || ch === 'W') vines.push(y * W + x);
        if (level.rk && 'hPpVf'.includes(ch)) {
          p = { id: s.nextId++, kind: 'rock', hp: ch === 'f' ? 2 : 1, rk: ch, house: ch === 'h' };
          if (ch === 'V') {
            let prev = [s.grid[y][x - 1], s.grid[y - 1]?.[x]].find((a) => a?.rk === 'V' && x - a.ax < 2 && y - a.ay < 2);
            p.ax = prev?.ax ?? x; p.ay = prev?.ay ?? y; p.orb = -1;
          }
        }
        s.grid[y].push(p);
      }
    }
    if (level.rk) {
      s.floorRK = rows.map((row) => Array.from(row, (c) => (c === 'Q' || c === 'q' ? 2 : 0)));
      // pilar em pé: na coluna, de cima para baixo, p p p P (P = base, que não sai do lugar)
      for (let x = 0; x < W; x++) for (let y = 3; y < H; y++) {
        const c = [0, 1, 2, 3].map((i) => s.grid[y - i][x]);
        if (c[0]?.rk === 'P' && c.slice(1).every((p) => p?.rk === 'p')) c.forEach((p) => Object.assign(p, { ax: x, ay: y, pilar: true, len: 4 }));
      }
    }
    if (s.artifactsLeft < 0) s.artifactsLeft = 0;
    // vagoneta: ocupa a casa inteira no começo do trilho, no lugar da joia
    if (vagonetaPeca(s)) { const [cx, cy] = level.cart.path[0]; s.grid[cy][cx] = { id: s.nextId++, kind: 'cart' }; }
    // joias sem combinação pronta
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!s.mask[y][x] || s.grid[y][x]) continue;
      s.grid[y][x] = newGem(s, safeColor(s, x, y));
    }
    for (const k of vines) s.grid[Math.floor(k / W)][k % W].vine = true;
    for (const k of bombs) s.grid[Math.floor(k / W)][k % W].bomb = level.bombTimer || 10;
    for (const k of skulls) s.grid[Math.floor(k / W)][k % W].skull = true;
    // escuridão: só o que está perto de uma tocha aparece; o morcego apaga casas, então a fase dele também guarda a luz
    if (level.dark || level.bossKind === 'bat') {
      s.lit = s.mask.map((row) => row.map(() => !level.dark));
      for (const [tx, ty] of (level.dark && level.dark.torches) || []) lightAround(s, tx, ty, 1);
    }
    s.flood = 0; s.ritualI = 0; s.cartI = 0;
    for (const g of s.goals) {
      if (g.type === 'plate') g.target = s.plates.length;
      if (g.type === 'light') g.target = darkLeft(s);
      if (g.type === 'cart') g.target = level.cart.path.length - 1;
    }
    for (const g of s.goals) if (g.type === 'moss') g.target = countKind(s, 'moss');
    for (const g of s.goals) if (g.type === 'sand') g.target = s.sandTotal;
    if (level.pebbles) {
      s.pebbleStock = level.pebbles.stock || 0; s.pebbleDrained = 0; // no poço (ainda fora do tabuleiro) e já saídas
      s.well = 0; s.dry = 0; s.drowned = false; // água (pebbles.water): estágio atual, jogadas secas e derrota
      for (const g of s.goals) if (g.type === 'pebble') g.target = countKind(s, 'pebble') + s.pebbleStock;
    }
    if (level.monte) monteInit(s);
    if (level.celeiro) celeiroInit(s);
    s.bosses = [];
    const B = bossConfig(level);
    // Ídolo de Pedra: bloco 2x2 fixo (4 peças 'statue' que não caem nem trocam), entra antes de conferir jogada
    if (B && B.kind === 'statue') {
      const [sx, sy] = level.statueAt || [Math.floor(W / 2) - 1, Math.floor(H / 2) - 1];
      const cells = [[sx, sy], [sx + 1, sy], [sx, sy + 1], [sx + 1, sy + 1]];
      s.bosses.push({ kind: 'statue', hp: B.hp, max: B.hp, cells, shield: 0, idle: 0, hitThisMove: false });
      for (const [x, y] of cells) s.grid[y][x] = { id: s.nextId++, kind: 'statue', boss: 0 };
    }
    if (!findMove(s)) shuffle(s);
    // chefes que "montam" numa joia (escaravelho, onça, serpente): não ocupam casa e caem junto com ela (b.id = id da joia).
    // A serpente monta em duas joias vizinhas (b.id = cabeça, b.id2 = cauda). Começam espalhados.
    if (B && B.kind !== 'statue') {
      const spots = [[2, 2], [W - 3, Math.floor(H / 2)], [2, H - 3], [W - 3, 1], [Math.floor(W / 2), H - 2]];
      if (B.count === 1) spots.unshift([Math.floor(W / 2), Math.floor(H / 2) - 1]);
      for (let i = 0; i < B.count; i++) {
        const b = { kind: B.kind, hp: B.hp, max: B.hp, id: pickHost(s, spots[i % spots.length], 0), idle: 0, hitThisMove: false, claw: 0, weak: level.weak ? randInt(s, s.colors) : null };
        s.bosses.push(b);
        if (B.kind === 'serpent') placeSerpent(s, b, spots[i % spots.length], 0);
        if (level.thief) b.id = pickLowHost(s);
      }
    }
    if (level.secondTimer) { const [tx, ty] = level.secondAt || [5, 2]; s.grid[ty][tx].bomb = level.secondTimer; }
    if (level.starterSeal) s.grid[3][3].special = 'barrel';
    if (level.starterLines) {
      const row = s.grid.find(r => r.slice(3,5).every(p => p && p.kind === 'gem' && !p.boss));
      row[3].special = 'lineH';
      row[4].special = 'lineV';
    }
    if (level.battle && Array.isArray(level.battle.campos) && level.battle.campos.length) {
      s.battle = { fieldIdx: 0, fields: level.battle.campos.map((f) => f.slice()), enemies: [], done: false };
      initBattleField(s, 0);
      const totalEnemies = level.battle.campos.reduce((n, f) => n + f.length, 0);
      for (const g of s.goals) if (g.type === 'battle') g.target = totalEnemies;
    }
    return s;
  }
  const BATTLE_HP = { golem: 6, golemGigante: 20, templo: 5, totem: 3 };
  function battleRemaining(s) {
    if (!s || !s.battle) return 0;
    const alive = s.battle.enemies.filter((a) => a.hp > 0).length;
    let fut = 0;
    for (let i = s.battle.fieldIdx + 1; i < s.battle.fields.length; i++) fut += s.battle.fields[i].length;
    return alive + fut;
  }
  function syncBattleGoal(s) {
    if (!s || !s.battle) return;
    const rem = battleRemaining(s);
    for (const g of s.goals) if (g.type === 'battle') g.count = Math.max(0, g.target - rem);
  }
  function colunasPorAlvo(n) {
    if (n === 5) return [[0, 1], [2], [3, 4], [5], [6, 7]];
    if (n === 1) return [[0, 1, 2, 3, 4, 5, 6, 7]];
    if (n === 2) return [[0, 1, 2, 3], [4, 5, 6, 7]];
    return [[0, 1, 2], [3, 4], [5, 6, 7]];
  }
  function initBattleField(s, idx) {
    const field = s.battle.fields[idx] || [];
    const cols = colunasPorAlvo(field.length);
    s.battle.fieldIdx = idx;
    s.battle.turn = 0;
    s.battle.pending = false;
    s.battle.enemies = field.map((tipo, i) => {
      const hp = tipo === 'fortaleza' ? s.level.bossHp
        : tipo === 'torre' ? s.level.towerHp
        : BATTLE_HP[tipo] || 4;
      return { id: idx * 10 + i, tipo, hp, max: hp, colunas: cols[i], slot: i, slots: field.length };
    });
  }
  // A resposta só é consumida depois de todos os impactos da jogada.
  // O golpe bate na borda de pedra, sem consumir casas, jogadas ou sorteios.
  function battleResponse(s) {
    const b = s.battle;
    if (!b || !b.pending) return null;
    b.pending = false;
    if (b.done || s.moves <= 0) return null;
    const movers = b.enemies.filter(e => e.hp > 0 && (e.tipo === 'golem' || e.tipo === 'golemGigante'));
    if (!movers.length) return null;
    b.turn++;
    return { turn: b.turn, strike: b.turn % 3 === 0, ids: movers.map(e => e.id) };
  }
  function battleTarget(s, col) {
    if (!s.battle) return null;
    let back = null;
    for (const enemy of s.battle.enemies) {
      if (enemy.hp <= 0 || !enemy.colunas.includes(col)) continue;
      if (enemy.slots === 5 && (enemy.slot === 1 || enemy.slot === 3)) return enemy;
      if (!back) back = enemy;
    }
    return back;
  }
  // Um tiro já lançado só pode atingir o defensor original, inclusive na troca de campo.
  function battleHit(s, col, fonte, original) {
    const alvo = battleTarget(s, col);
    if (!alvo || (original !== undefined && original !== alvo)) return { alvo: null, quicou: false, dano: 0, morreu: false, fieldCleared: false };
    if (alvo.tipo === 'totem' && fonte === 'joia') return { alvo, quicou: true, dano: 0, morreu: false, fieldCleared: false };
    const dano = { joia: 1, especial: 3, combo: 5 }[fonte] || 1;
    alvo.hp = Math.max(0, alvo.hp - dano);
    const morreu = alvo.hp === 0;
    if (morreu) syncBattleGoal(s);
    const fieldCleared = s.battle.enemies.every((a) => a.hp <= 0);
    if (fieldCleared && s.battle.fieldIdx >= s.battle.fields.length - 1) s.battle.done = true;
    return { alvo, quicou: false, dano, morreu, fieldCleared };
  }
  function battleClearHits(s, ev, start, ctx) {
    const hits = [];
    if (!s || !s.battle || s.battle.done) return hits;
    const isCombo = !(ctx && ctx.comboDone) && !!(start && start.combo && start.combo.includes('+'));
    if (isCombo && start.at) {
      if (ctx) ctx.comboDone = true;
      hits.push({ x: start.at[0], y: start.at[1], fonte: 'combo', wave: 0 });
      return hits;
    }
    for (const bl of ev.blasts || []) hits.push({ x: bl.x, y: bl.y, fonte: 'especial', wave: bl.wave || 0 });
    const normalRem = (ev.removed || []).filter((r) => r.src === 'match' && r.piece && r.piece.kind === 'gem');
    if ((ev.cascade || 1) > 1) {
      if (normalRem.length && (!ctx || ctx.cascHits < 1)) {
        if (ctx) ctx.cascHits++;
        hits.push({ x: normalRem[0].x, y: normalRem[0].y, fonte: 'joia', wave: normalRem[0].wave || 0 });
      }
    } else {
      // Cada joia do primeiro encaixe dispara pela própria coluna, inclusive se estiver livre.
      for (const r of normalRem) hits.push({ x: r.x, y: r.y, fonte: 'joia', wave: r.wave || 0 });
    }
    return hits;
  }
  function battleAdvanceField(s) {
    if (!s.battle) return false;
    if (!s.battle.enemies.every((a) => a.hp <= 0)) return false;
    if (s.battle.fieldIdx + 1 < s.battle.fields.length) {
      initBattleField(s, s.battle.fieldIdx + 1);
      syncBattleGoal(s);
      return true;
    }
    s.battle.done = true;
    syncBattleGoal(s);
    return false;
  }
  // level.scarab/scarabHp (fase 5) ou level.bossKind/bossCount/bossHp (onça, ídolo, serpente)
  function bossConfig(level) {
    if (level.bossKind) return { kind: level.bossKind, count: level.bossCount || 1, hp: level.bossHp || 3 };
    if (level.scarab) return { kind: 'scarab', count: level.scarab, hp: level.scarabHp || 3 };
    return null;
  }

  function lightAround(s, x, y, r) {
    if (!s.lit) return;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inside(s, x + dx, y + dy)) s.lit[y + dy][x + dx] = true;
  }
  function darkLeft(s) {
    if (!s.lit) return 0;
    let n = 0;
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) if (s.mask[y][x] && !s.lit[y][x]) n++;
    return n;
  }
  // regra que entra na 2ª metade da vida do chefe: level.phase2 = { cavein, storm, river, spin }
  const rule = (s, k) => s.level[k] || (s.phase2 && s.level.phase2 && s.level.phase2[k]) || null;
  const flooded = (s, y) => s.flood > 0 && y >= s.H - s.flood;

  // ---------- chefes ----------
  // regras (14/10, depois do 1º teste dele: "fácil e rápido"): 1 golpe por jogada em cada escaravelho (cascata não
  // repete), e se ficar 3 jogadas seguidas sem apanhar ele foge pra outra joia
  const BOSS_FLEE = 3;
  // Onça de Jade (fase 10): a cada JAG_CLAW jogadas crava a garra e vira JAG_STONES joias perto dela em pedra
  const JAG_CLAW = 3, JAG_STONES = 2;
  // Jiboia (fase 12, ideia dele 15/10): a cada BOA_EAT jogadas sem apanhar engole 1 joia encostada
  const BOA_EAT = 2;
  // Macaco (fase 18, ideia dele 15/10): a cada MONKEY_SWAP jogadas sem apanhar troca 2 joias de lugar
  const MONKEY_SWAP = 3;
  // Sapo (17/10, no lugar do macaco): a cada FROG_SPIT jogadas sem apanhar cospe gosma em FROG_SLIME joias perto dele
  const FROG_SPIT = 2, FROG_SLIME = 2;
  // Aranha (18/10, mecânica própria): a cada SPIDER_WEB jogadas sem apanhar ela embrulha 1 joia perto dela num CASULO (rocha de 1 camada
  // com contagem). Casulo quebra com combinação encostada, como pedra; se a contagem zerar, eclode: perde COCOON_PENALTY movimentos
  // e vira joia. No máximo COCOON_MAX casulos de cada vez.
  const SPIDER_WEB = 2, COCOON_TIMER = 4, COCOON_MAX = 3, COCOON_PENALTY = 2;
  const aliveBosses = (s) => (s.bosses || []).filter((b) => b.hp > 0);
  function idPos(s, id) {
    if (id == null) return null;
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) { const p = s.grid[y][x]; if (p && p.id === id) return [x, y]; }
    return null;
  }
  // posição "principal" do chefe (a joia dele, a cabeça da serpente ou o canto do ídolo)
  function bossPos(s, b) {
    b = b || aliveBosses(s)[0];
    if (!b || b.hp <= 0) return null;
    if (b.kind === 'statue') return b.cells[0];
    return idPos(s, b.id);
  }
  // todas as casas que o chefe ocupa
  function bossCells(s, b) {
    if (!b || b.hp <= 0) return [];
    if (b.kind === 'statue') return b.cells.slice();
    const out = [], a = idPos(s, b.id);
    if (a) out.push(a);
    if (b.kind === 'serpent') { const t = idPos(s, b.id2); if (t) out.push(t); }
    return out;
  }
  const plainGem = (p) => !!p && p.kind === 'gem' && !p.special && !p.vine && !p.bomb && !p.skull;
  function takenIds(s) {
    const t = new Set();
    for (const b of s.bosses || []) if (b.hp > 0) { if (b.id != null) t.add(b.id); if (b.id2 != null) t.add(b.id2); }
    return t;
  }
  // cauda da serpente: joia comum encostada na cabeça, de preferência deitada (esquerda/direita)
  function pickTail(s, headId) {
    const h = idPos(s, headId);
    if (!h) return null;
    const taken = takenIds(s), opts = [];
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const x = h[0] + dx, y = h[1] + dy;
      if (!inside(s, x, y)) continue;
      const p = s.grid[y][x];
      if (plainGem(p) && !taken.has(p.id)) opts.push({ p, flat: dy === 0 });
    }
    const flat = opts.filter((o) => o.flat), pool = flat.length ? flat : opts;
    return pool.length ? pool[randInt(s, pool.length)].p.id : null;
  }
  // posiciona a serpente (cabeça + cauda) a pelo menos minDist casas de 'from'
  function placeSerpent(s, b, from, minDist) {
    for (let tries = 0; tries < 12; tries++) {
      b.id2 = null;
      b.id = pickHost(s, tries ? null : from, tries ? 0 : minDist);
      b.id2 = pickTail(s, b.id);
      if (b.id2 != null) return;
    }
  }
  // escolhe a joia onde o chefe pousa: joia comum (sem especial, sem cipó, sem outro chefe),
  // de preferência a pelo menos minDist casas de 'from'
  function pickHost(s, from, minDist) {
    const all = [], far = [], taken = takenIds(s);
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (!plainGem(p) || taken.has(p.id)) continue;
      all.push(p);
      if (!from || Math.abs(x - from[0]) + Math.abs(y - from[1]) >= minDist) far.push(p);
    }
    const pool = far.length ? far : all;
    if (!minDist && from) { // no começo: a joia mais perto do centro
      let best = null, bd = 1e9;
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) { const p = s.grid[y][x]; if (pool.includes(p)) { const d = Math.abs(x - from[0]) + Math.abs(y - from[1]); if (d < bd) { bd = d; best = p; } } }
      return best ? best.id : null;
    }
    return pool.length ? pool[randInt(s, pool.length)].id : null;
  }

  // Escaravelho Ladrão (02/11): sempre recomeça nas duas fileiras de baixo, longe da saída no topo
  function pickLowHost(s) {
    const taken = takenIds(s), pool = [];
    for (let y = s.H - 2; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!inside(s, x, y)) continue;
      const p = s.grid[y][x];
      if (plainGem(p) && !taken.has(p.id)) pool.push(p);
    }
    return pool.length ? pool[randInt(s, pool.length)].id : pickHost(s, null, 0);
  }
  // sobe 1 casa (reto ou na diagonal); chegou na fileira de cima = fugiu com a relíquia e a fase acaba
  function thiefClimb(s, b) {
    const h = idPos(s, b.id);
    if (!h) return null;
    const taken = takenIds(s);
    for (const [dx, dy] of [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]]) {
      const x = h[0] + dx, y = h[1] + dy;
      if (!inside(s, x, y)) continue;
      const p = s.grid[y][x];
      if (!plainGem(p) || taken.has(p.id)) continue;
      b.id = p.id;
      if (y === 0 && !s.cursed) { s.cursed = [x, y]; s.escaped = true; }
      return { from: h, to: [x, y] };
    }
    return null;
  }

  function safeColor(s, x, y) {
    for (let tries = 0; tries < 30; tries++) {
      const c = randInt(s, s.colors);
      if (x >= 2 && colorAt(s, x - 1, y) === c && colorAt(s, x - 2, y) === c) continue;
      if (y >= 2 && colorAt(s, x, y - 1) === c && colorAt(s, x, y - 2) === c) continue;
      if (squaresOn(s) && x >= 1 && y >= 1 && colorAt(s, x - 1, y) === c && colorAt(s, x, y - 1) === c && colorAt(s, x - 1, y - 1) === c) continue; // quadrado 2x2
      return c;
    }
    return randInt(s, s.colors);
  }

  function cloneState(s) {
    const c = Object.assign({}, s);
    c.mask = s.mask; // nunca muda
    c.grid = s.grid.map((row) => row.map((p) => (p ? Object.assign({}, p) : null)));
    if (s.floorRK) c.floorRK = s.floorRK.map((r) => r.slice());
    if (s.battle) c.battle = { ...s.battle, fields: s.battle.fields.map((f) => f.slice()), enemies: s.battle.enemies.map((e) => Object.assign({}, e, { colunas: e.colunas.slice() })), done: s.battle.done };
    c.sand = s.sand.map((row) => row.slice());
    c.goals = s.goals.map((g) => Object.assign({}, g));
    c.bosses = (s.bosses || []).map((b) => Object.assign({}, b));
    c.plates = (s.plates || []).map((q) => Object.assign({}, q));
    if (s.lit) c.lit = s.lit.map((row) => row.slice());
    if (s.rescue) c.rescue = Object.assign({}, s.rescue);
    if (s.monte) c.monte = Object.assign({}, s.monte);
    if (s.celeiro) c.celeiro = Object.assign({}, s.celeiro, { estoque: s.celeiro.estoque.slice(), certo: s.celeiro.certo.slice(), errado: s.celeiro.errado.slice() });
    return c;
  }

  // ---------- consultas ----------
  // quadrado 2x2 vale combinação (Escaravelho Dourado), menos onde a fase pede level.noSquare (abertura guiada de semente fixa)
  const squaresOn = (s) => !(s.level && s.level.noSquare);
  const inside = (s, x, y) => x >= 0 && y >= 0 && x < s.W && y < s.H && s.mask[y][x];
  function colorAt(s, x, y) {
    if (!inside(s, x, y)) return -1;
    const p = s.grid[y][x];
    return p && p.kind === 'gem' && p.special !== 'idol' && p.color != null ? p.color : -1;
  }
  const movable = (p) => !!p && p.kind !== 'rock' && p.kind !== 'moss' && p.kind !== 'statue' && p.kind !== 'gate' && p.kind !== 'keg' && p.kind !== 'cart' && !p.vine;
  const swappable = (p) => !!p && (p.kind === 'gem' || p.kind === 'artifact') && !p.vine;
  const isSpecial = (p) => !!p && p.kind === 'gem' && !!p.special;

  function isSpawn(s, x, y) {
    if (!s.mask[y][x]) return false;
    for (let yy = 0; yy < y; yy++) if (s.mask[yy][x]) return false;
    return true;
  }
  // Passagens secretas (02/11): level.portals = [[deX, deY, paraX, paraY], ...]. A peça do fim de uma coluna cortada
  // sai no começo de outra. A entrada não conta como saída de baú.
  const portalList = (s) => (s.level && s.level.portals) || [];
  function isExit(s, x, y) {
    if (portalList(s).some((q) => q[0] === x && q[1] === y)) return false;
    return y === s.H - 1 || !s.mask[y + 1][x];
  }

  // ---------- combinações ----------
  function findGroups(s) {
    const runs = [];
    for (let y = 0; y < s.H; y++) {
      let x = 0;
      while (x < s.W) {
        const c = colorAt(s, x, y);
        if (c < 0) { x++; continue; }
        let e = x + 1;
        while (e < s.W && colorAt(s, e, y) === c) e++;
        if (e - x >= 3) { const cells = []; for (let i = x; i < e; i++) cells.push([i, y]); runs.push({ dir: 'h', cells, color: c }); }
        x = e;
      }
    }
    for (let x = 0; x < s.W; x++) {
      let y = 0;
      while (y < s.H) {
        const c = colorAt(s, x, y);
        if (c < 0) { y++; continue; }
        let e = y + 1;
        while (e < s.H && colorAt(s, x, e) === c) e++;
        if (e - y >= 3) { const cells = []; for (let i = y; i < e; i++) cells.push([x, i]); runs.push({ dir: 'v', cells, color: c }); }
        y = e;
      }
    }
    // Escaravelho Dourado: quadrado 2x2 da mesma cor. Se encostar numa linha/L/T, entra no mesmo grupo (vale o especial mais forte).
    if (squaresOn(s)) for (let y = 0; y + 1 < s.H; y++) for (let x = 0; x + 1 < s.W; x++) {
      const c = colorAt(s, x, y);
      if (c < 0 || colorAt(s, x + 1, y) !== c || colorAt(s, x, y + 1) !== c || colorAt(s, x + 1, y + 1) !== c) continue;
      runs.push({ dir: 'sq', cells: [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]], color: c });
    }
    if (!runs.length) return [];
    // junta sequências que dividem uma casa (L e T)
    const parent = runs.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const owner = new Map();
    runs.forEach((r, i) => r.cells.forEach(([x, y]) => {
      const k = y * s.W + x;
      if (owner.has(k)) parent[find(i)] = find(owner.get(k)); else owner.set(k, i);
    }));
    const byRoot = new Map();
    runs.forEach((r, i) => {
      const k = find(i);
      if (!byRoot.has(k)) byRoot.set(k, { runs: [], squares: [], cells: [], keys: new Set(), color: r.color });
      const g = byRoot.get(k);
      (r.dir === 'sq' ? g.squares : g.runs).push(r);
      for (const [x, y] of r.cells) { const ck = y * s.W + x; if (!g.keys.has(ck)) { g.keys.add(ck); g.cells.push([x, y]); } }
    });
    return [...byRoot.values()];
  }

  function groupSpecial(g) {
    const sq = !!(g.squares && g.squares.length);
    if (!g.runs.length) return sq ? { type: 'beetle' } : null;
    let longest = g.runs[0], h = false, v = false;
    for (const r of g.runs) {
      if (r.cells.length > longest.cells.length) longest = r;
      if (r.dir === 'h') h = true; else v = true;
    }
    const n = longest.cells.length;
    if (n >= 6) return { type: 'nova', run: longest }; // Supernova (Bejeweled): 6 ou mais em linha
    if (n >= 5) return { type: 'idol', run: longest };
    if (h && v) return { type: 'barrel' };
    if (n === 4) return { type: longest.dir === 'h' ? 'lineV' : 'lineH', run: longest };
    if (sq) return { type: 'beetle' };
    return null;
  }

  function specialSpot(s, g, sp, prefer) {
    const ok = ([x, y]) => { const p = s.grid[y][x]; return p && !p.vine && !p.special; };
    if (prefer) for (const [px, py] of prefer) {
      const c = g.cells.find(([x, y]) => x === px && y === py);
      if (c && ok(c)) return c;
    }
    if (sp.type === 'barrel') {
      const hk = new Set(), both = [];
      for (const r of g.runs) if (r.dir === 'h') r.cells.forEach(([x, y]) => hk.add(y * s.W + x));
      for (const r of g.runs) if (r.dir === 'v') r.cells.forEach((c) => { if (hk.has(c[1] * s.W + c[0])) both.push(c); });
      const c = both.find(ok); if (c) return c;
    } else if (sp.type === 'beetle') {
      const sqCells = [].concat(...(g.squares || []).map((q) => q.cells)).filter(ok);
      sqCells.sort((p, q) => q[1] - p[1] || p[0] - q[0]);
      if (sqCells.length) return sqCells[0];
    } else if (sp.run) {
      const c = sp.run.cells[Math.floor(sp.run.cells.length / 2)];
      if (ok(c)) return c;
    }
    return g.cells.find(ok) || null;
  }

  // ---------- áreas dos especiais ----------
  function specialArea(s, p, x, y) {
    const out = [];
    if (p.special === 'lineH') for (let i = 0; i < s.W; i++) out.push([i, y]);
    else if (p.special === 'lineV') for (let i = 0; i < s.H; i++) out.push([x, i]);
    else if (p.special === 'barrel') { const R = bombaDe(s).raio; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) out.push([x + dx, y + dy]); }
    else if (p.special === 'beetle') for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) out.push([x + dx, y + dy]);
    else if (p.special === 'nova') { // Sol Ardente: 3x3 + linha + coluna
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push([x + dx, y + dy]);
      for (let i = 0; i < s.W; i++) out.push([i, y]);
      for (let i = 0; i < s.H; i++) out.push([x, i]);
    }
    else if (p.special === 'idol') {
      const c = p.target != null ? p.target : commonColor(s);
      for (let yy = 0; yy < s.H; yy++) for (let xx = 0; xx < s.W; xx++) if (colorAt(s, xx, yy) === c) out.push([xx, yy]);
    }
    return out;
  }
  function commonColor(s) {
    const n = new Array(s.colors).fill(0);
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) { const c = colorAt(s, x, y); if (c >= 0) n[c]++; }
    let best = 0; for (let i = 1; i < n.length; i++) if (n[i] > n[best]) best = i;
    return best;
  }

  // ---------- metas ----------
  function bump(s, type, color) {
    for (const g of s.goals) {
      if (g.type !== type) continue;
      if (type === 'collect' && g.color !== color) continue;
      if (type === 'make' && g.special !== color) continue; // Pedido do Sacerdote: 'line' | 'barrel' | 'idol' | 'nova' | 'beetle'
      g.count++;
    }
  }
  function litFires(s) { let n = 0; for (const row of s.grid) for (const p of row) if (p && p.rk === 'f' && p.hp === 1) n++; return n; }
  function sandLeft(s) { let n = 0; for (const row of s.sand) for (const v of row) n += v; return n; }
  // ---------- Resgate da Oncinha (01/12) ----------
  // Desafio fora das fases: cada limpeza do tabuleiro enche a barra da barreira da vez (areia, pedras, portão).
  // Combinação de 3 vale pouco; joia especial criada ou disparada e cascata valem bem mais. A lava sobe 1 nível a cada
  // `every` jogadas (previsível); chegou ao último nível sem abrir as três, perdeu. Não usa nada do save.
  // calibrado com tools/simular-resgate.js (01/12, 800 partidas por jogador): vitória 24% no palpite, 68% casual, 80% atento
  const RESCUE = { parts: [65, 85, 110], every: 4, levels: 5, colors: 6, help: 2 };
  const RESCUE_MADE = { lineH: 8, lineV: 8, beetle: 9, barrel: 10, idol: 16, nova: 22 }, RESCUE_BLAST = 6;
  function rescuePower(res, cascade) {
    let p = res.removed.length + RESCUE_BLAST * res.blasts.length;
    for (const c of res.created) p += RESCUE_MADE[c.piece && c.piece.special] || 0;
    return Math.round(p * Math.min(3, 1 + 0.5 * Math.max(0, (cascade || 1) - 1)));
  }
  function rescueLevel(tune) {
    const R = Object.assign({}, RESCUE, tune || {}), row = '........';
    return { id: 'resgate', rescue: R, moves: R.every * R.levels, colors: R.colors, stars: [1e9, 1e9 + 1, 1e9 + 2], layout: [row, row, row, row, row, row, row, row],
      goals: [{ type: 'rescue', target: R.parts[0] + R.parts[1] + R.parts[2] }] };
  }
  // tabuleiro do resgate: já começa com `help` joias de linha, para o azar não decidir sozinho
  function rescueState(level, seed) {
    const s = createState(level, seed), free = [];
    for (let y = 1; y < s.H - 1; y++) for (let x = 1; x < s.W - 1; x++) { const p = s.grid[y][x]; if (p && p.kind === 'gem' && !p.special) free.push(p); }
    for (let i = 0; i < level.rescue.help && free.length; i++) free.splice(Math.floor(rand(s) * free.length), 1)[0].special = i % 2 ? 'lineV' : 'lineH';
    return s;
  }
  function rescueInfo(s) {
    const R = s.level.rescue;
    let left = s.rescue.power;
    const bars = R.parts.map((t) => { const f = Math.max(0, Math.min(1, left / t)); left -= t; return f; });
    const current = bars.findIndex((f) => f < 1), used = Math.max(0, s.level.moves - s.moves), lava = Math.min(R.levels, Math.floor(used / R.every));
    return { bars, current, won: current < 0, lava, levels: R.levels, toRise: lava >= R.levels ? 0 : R.every - (used % R.every) };
  }

  function goalDone(s, g) {
    if (g.type === 'battle') return !!s.battle && (s.battle.done || (s.battle.fieldIdx >= s.battle.fields.length - 1 && s.battle.enemies.every((e) => e.hp <= 0)));
    if (g.type === 'rescue') return !!s.rescue && s.rescue.power >= g.target;
    if (g.type === 'score') return s.score >= g.target;
    if (g.type === 'sand') return sandLeft(s) === 0;
    if (g.type === 'moss') return countKind(s, 'moss') === 0;
    if (g.type === 'light') return darkLeft(s) === 0;
    return g.count >= g.target;
  }
  function isWon(s) { return (!s.level?.clearTimers || (!s.cursed && !countBombs(s))) && s.goals.every((g) => goalDone(s, g)); }

  // ---------- acertos (combinação, explosão) ----------
  // hits: [{x,y,src:'match'|'blast'}]. Cada casa leva no máximo 1 acerto por chamada.
  // Véu 2x2: a combinação encostada em QUALQUER lado do bloco quebra a esfera da mesma cor (não precisa ser do lado dela).
  // Explosão de especial em cima do véu ou encostada nele quebra 1 esfera de qualquer cor. Cada combinação de uma cor e
  // cada explosão (h.by) quebra no máximo 1 por onda; escolhe a mais perto do golpe. Véu fechado só abre.
  function hitVeils(s, cur, wave, opened, res) {
    const veils = new Map();
    const at = (x, y) => { const p = inside(s, x, y) ? s.grid[y][x] : null; return p?.rk === 'V' ? p : null; };
    const strike = (p, h, id, color) => {
      const key = p.ay * s.W + p.ax;
      if (opened.has(key)) return;
      if (!veils.has(key)) veils.set(key, new Map());
      const strikes = veils.get(key);
      if (!strikes.has(id)) strikes.set(id, { color, cells: [] });
      strikes.get(id).cells.push(h);
    };
    for (const h of cur) {
      const p = at(h.x, h.y);
      if (h.src === 'adj') { if (p) strike(p, h, 'cor' + h.nearColor, h.nearColor); continue; }
      if (h.src !== 'blast') { if (p) strike(p, h, 'golpe', null); continue; }
      const near = new Set([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => at(h.x + dx, h.y + dy)).filter(Boolean).map((q) => s.grid[q.ay][q.ax]));
      if (inside(s, h.x, h.y)) for (const q of near) strike(q, h, 'explosao' + (h.by ?? ''), null);
    }
    for (const [key, strikes] of veils) {
      const ax = key % s.W, ay = (key - ax) / s.W;
      const cells = [[ax, ay], [ax + 1, ay], [ax, ay + 1], [ax + 1, ay + 1]];
      if (s.grid[ay][ax].orb === -1) {
        opened.add(key);
        res.rocks.push({ x: ax, y: ay, p: s.grid[ay][ax], wave, dead: false, opening: true });
        for (const [x, y] of cells) s.grid[y][x].orb = randInt(s, Math.min(5, s.colors));
        continue;
      }
      for (const { color, cells: hits } of strikes.values()) {
        const dist = ([x, y]) => Math.min(...hits.map((h) => Math.abs(h.x - x) + Math.abs(h.y - y)));
        const c = cells.filter(([x, y]) => { const o = s.grid[y][x].orb; return o >= 0 && (color == null || o === color); })
          .sort((a, b) => dist(a) - dist(b))[0];
        if (!c) continue;
        const p = s.grid[c[1]][c[0]], colorRK = p.orb;
        p.orb = -2; bump(s, 'orb');
        if (cells.some(([x, y]) => s.grid[y][x].orb >= 0)) { res.rocks.push({ x: c[0], y: c[1], p, wave, dead: false, colorRK }); continue; }
        for (const [x, y] of cells) {
          res.rocks.push({ x, y, p: s.grid[y][x], wave, dead: true, colorRK: x === c[0] && y === c[1] ? colorRK : null });
          s.grid[y][x] = null;
        }
        break;
      }
    }
  }
  function applyHits(s, hits, creates) {
    const done = new Set();
    const res = { removed: [], sand: [], rocks: [], vines: [], blasts: [], created: [], clocks: [], score: 0 };
    const mult = Math.max(1, s.cascade);
    const bpos = aliveBosses(s).map((b) => [b, bossCells(s, b)]); // onde cada chefe estava antes deste acerto
    const blasted = new Set(); // ídolos atingidos por explosão de especial nesta chamada
    let cur = hits, wave = 0;
    const flights = [], claimed = new Set(); // Escaravelho Dourado: voos que pousam algumas ondas depois; alvos já escolhidos
    const opened = new Set();
    while (cur.length || flights.length) {
      const next = [];
      const landing = flights.filter((f) => f.wave <= wave);
      if (landing.length) {
        cur = cur.slice();
        const pending = new Set(cur.map((h) => h.y * s.W + h.x));
        for (const f of landing) {
          flights.splice(flights.indexOf(f), 1);
          const t = beetleTarget(s, (k) => done.has(k) || claimed.has(k) || pending.has(k), res);
          if (!t) continue;
          const [tx, ty] = t;
          claimed.add(ty * s.W + tx);
          f.blast.fly.push({ x: tx, y: ty, wave, carry: f.carry || null });
          const by = 'voo' + res.blasts.length + '.' + f.blast.fly.length; // uma explosão só, mesmo levando carga
          cur.push({ x: tx, y: ty, src: 'blast', by });
          if (f.carry) { // leva a linha / o barril até o alvo e dispara lá
            const area = specialArea(s, { special: f.carry, color: f.color }, tx, ty);
            res.blasts.push({ x: tx, y: ty, special: f.carry, color: f.color, wave, area, carried: true });
            res.score += SCORE[f.carry === 'lineH' || f.carry === 'lineV' ? 'line' : f.carry];
            for (const [ax, ay] of area) cur.push({ x: ax, y: ay, src: 'blast', by });
          }
        }
      }
      if (s.level.rk) {
        const strikes = new Set();
        for (const { x, y } of cur) {
          const p = s.grid[y]?.[x], k = y * s.W + x;
          if (!p?.pilar || done.has(k)) continue;
          done.add(k);
          const head = s.grid[p.ay][p.ax];
          if (head && (!s._pillarHit || !s._pillarHit.has(head.id))) strikes.add(head);
        }
        for (const head of strikes) { // cada rodada que acerta o pilar tira 1 pedaço do topo
          if (s._pillarHit) s._pillarHit.add(head.id);
          const x = head.ax, left = head.len - 1, y = head.ay - left;
          res.rocks.push({ x, y, p: s.grid[y][x], wave, dead: true }); s.grid[y][x] = null;
          for (let i = 0; i < left; i++) s.grid[head.ay - i][x].len = left;
          if (!left) bump(s, 'pillar');
        }
      }
      if (s.level.rk) hitVeils(s, cur, wave, opened, res);
      for (const h of cur) {
        const { x, y } = h;
        if (h.src === 'blast') s.bosses.forEach((b, i) => { if (b.kind === 'statue') blasted.add(i); });
        if (!inside(s, x, y)) continue;
        const k = y * s.W + x;
        if (done.has(k)) continue;
        if (s.grid[y][x]?.rk === 'V') continue; // já tratado em hitVeils
        done.add(k);
        const p = s.grid[y][x];
        if (p && (p.kind === 'rock' || p.kind === 'moss')) {
          if (p.house || p.rk === 'h') {
            const bird = s.goals.find(g => g.type === 'bird');
            if (bird && !goalDone(s, bird)) {
              bump(s, 'bird');
              res.rocks.push({x, y, p, wave, dead:false, release:'bird'});
              res.score += SCORE.rock;
            }
            continue;
          }
          if (p.rk === 'f') { // braseiro: um acerto acende (hp 1), outro apaga (hp 2). Fica no tabuleiro; vence quem deixa todos acesos
            if (p.hp === 1 && isWon(s)) continue; // fase já vencida: a sobra de explosões não apaga mais nada
            p.hp = 3 - p.hp;
            res.rocks.push({ x, y, p, dead: false, wave });
            const acesos = litFires(s);
            for (const g of s.goals) if (g.type === 'fire') g.count = acesos;
            if (p.hp === 1 && !p.pago) { p.pago = true; res.score += SCORE.rock; } // só a 1ª vez pontua: acender e apagar não rende
            continue;
          }
          p.hp--;
          const dead = p.hp <= 0;
          res.rocks.push({ x, y, p, dead, wave, ...(dead && p.cup ? {release:'cup'} : {}) });
          if (p.kind === 'moss') s.mossHit = true;
          if (dead) { s.grid[y][x] = null; bump(s, p.cup ? 'cup' : p.kind); res.score += SCORE.rock; }
          continue;
        }
        if (p && p.kind === 'artifact') continue;
        if (p && p.kind === 'pebble' && (s.monte || s.celeiro)) continue; // Resgate do Balam: a pedra não quebra, só escorre
        if (p && p.kind === 'pebble') { s.grid[y][x] = null; drainOne(s); res.removed.push({ piece: p, x, y, wave, src: h.src }); res.score += SCORE.gem; continue; }
        if (p && p.kind === 'gate') continue;
        if (p && p.kind === 'cart') continue; // vagoneta: nada quebra, só anda pelo trilho
        if (p && p.kind === 'keg') {
          s.grid[y][x] = null; res.score += SCORE.barrel;
          const area = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) area.push([x + dx, y + dy]);
          res.blasts.push({ x, y, special: 'barrel', color: null, wave, area, second: true });
          for (const [ax, ay] of area) next.push({ x: ax, y: ay, src: 'blast', by: res.blasts.length });
          continue;
        }
        // Ídolo de Pedra: combinação comum não faz nada; explosão de joia especial machuca mesmo longe dele (ver acima)
        if (p && p.kind === 'statue') continue;
        if (p && p.vine) {
          if (p.slime > 1) { p.slime--; res.vines.push({ x, y, wave, slime: true }); res.score += SCORE.vine; continue; } // gosma: 1ª combinação só afrouxa
          res.vines.push({ x, y, wave, era: p.slime || 0 });
          p.vine = false; p.slime = 0; bump(s, 'vine'); res.score += SCORE.vine;
          continue;
        }
        if (s.floorRK?.[y][x] > 0) {
          const left = --s.floorRK[y][x];
          if (!left) bump(s, 'quartz');
          res.sand.push({ x, y, left, wave, rk: true, covered: s.level.layout[y][x] === 'Q' });
        }
        if (s.sand[y][x] > 0) { s.sand[y][x]--; res.sand.push({ x, y, left: s.sand[y][x], wave }); res.score += SCORE.sand; }
        if (!p) continue;
        if (p.special) {
          const area = specialArea(s, p, x, y);
          const bl = { x, y, special: p.special, color: p.color, wave, area, second: p.armed };
          res.blasts.push(bl);
          res.score += SCORE[p.special === 'lineH' || p.special === 'lineV' ? 'line' : p.special];
          for (const [ax, ay] of area) next.push({ x: ax, y: ay, src: 'blast', by: res.blasts.length });
          if (p.special === 'beetle') { // depois da cruz, voa (1 ou 3 com o combo de dois escaravelhos)
            bl.fly = []; bl.carry = p.carry || null; bl.swarm = p.swarm || 1;
            for (let i = 0; i < bl.swarm; i++) flights.push({ wave: wave + BEETLE_FLY + i, blast: bl, carry: p.carry || null, color: p.color });
          }
          if (p.special === 'barrel' && bombaDe(s).duas && !p.armed) { p.armed = true; continue; } // regra antiga: fica e explode de novo depois
        }
        if (h.src === 'match') {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const q = inside(s, x + dx, y + dy) && s.grid[y + dy][x + dx];
            if (q && (q.kind === 'rock' || q.kind === 'moss' || q.kind === 'keg' || q.kind === 'pebble')) next.push({ x: x + dx, y: y + dy, src: 'adj', nearColor: p.color });
          }
        }
        s.grid[y][x] = null;
        if (p.clock) { s.moves += 2; res.clocks.push({ x, y }); } // Joia de Tempo: +2 movimentos
        if (p.skull) s.moves = Math.max(0, s.moves - 1); // Joia Maldita: quebrar custa 1 movimento
        res.removed.push({ piece: p, x, y, wave, src: h.src });
        if (p.color != null) bump(s, 'collect', p.color);
        res.score += SCORE.gem * mult;
      }
      cur = next; wave++;
    }
    // chefes: quebrou a joia dele ou uma encostada nele (cima/baixo/lados) = 1 golpe (no máximo 1 por jogada);
    // ele voa pra outra joia longe. Morreu = conta na meta.
    res.bosses = [];
    res.immune = []; // ídolo que levou combinação comum ou estava de escudo: o jogo mostra o escudo brilhando
    const near = (cells, r, reach) => cells.some((c) => Math.abs(r.x - c[0]) + Math.abs(r.y - c[1]) <= reach);
    for (const [b, cells] of bpos) {
      if (!cells.length) continue;
      const idx = s.bosses.indexOf(b);
      let hit;
      if (b.kind === 'statue') {
        const touched = blasted.has(idx) || res.removed.some((r) => near(cells, r, 1));
        hit = blasted.has(idx) && !b.shield && !b.hitThisMove;
        if (!hit) { if (touched) res.immune.push({ idx, shield: b.shield > 0 }); continue; }
      } else {
        if (b.hitThisMove) continue;
        // 1 = joia dele ou encostada; 0 = só a joia dele. A serpente já ocupa 2 casas: só acertando o corpo dela.
        const reach = s.level.scarabReach != null ? s.level.scarabReach : b.kind === 'serpent' ? 0 : 1;
        // ponto fraco (fases avançadas, level.weak): só pega se a joia quebrada for da cor que o chefe mostra
        hit = res.removed.some((r) => near(cells, r, reach) && (b.weak == null || (r.piece && r.piece.color === b.weak)));
        if (!hit) continue;
      }
      b.hp--; b.hitThisMove = true; b.idle = 0;
      if (b.kind === 'mummy' && b.hp <= 0 && !b.revived) { b.revived = true; b.hp = Math.ceil(b.max / 2); res.revived = true; } // o Rei Múmia levanta uma vez
      if (b.weak != null && b.hp > 0) b.weak = (b.weak + 1 + randInt(s, s.colors - 1)) % s.colors; // o ponto fraco muda de cor depois de cada golpe
      res.score += SCORE.boss;
      const ev = { idx, kind: b.kind || 'scarab', from: cells[0], cells, hp: b.hp, dead: b.hp <= 0, weak: b.weak };
      if (b.hp <= 0) {
        bump(s, 'boss');
        if (b.kind === 'statue') for (const [x, y] of b.cells) s.grid[y][x] = null; // desmorona: as joias de cima caem no lugar
      } else if (b.kind === 'statue') b.shield = 2; // escudo de runas na próxima jogada
      else if (b.kind === 'serpent') { placeSerpent(s, b, cells[0], 3); ev.toId = b.id; }
      else { b.id = s.level.thief ? pickLowHost(s) : pickHost(s, cells[0], 3); ev.toId = b.id; }
      res.bosses.push(ev);
    }
    afterHits(s, res);
    for (const c of creates || []) {
      if (!inside(s, c.x, c.y) || s.grid[c.y][c.x]) continue;
      const p = newGem(s, c.special === 'idol' ? null : c.color, c.special);
      s.grid[c.y][c.x] = p;
      res.created.push({ x: c.x, y: c.y, piece: p });
      bump(s, 'make', c.special === 'lineH' || c.special === 'lineV' ? 'line' : c.special);
    }
    res.waves = wave;
    s.score += res.score;
    return res;
  }

  // A vagoneta troca de lugar com o que está na próxima casa do trilho (joia, especial ou vazio): nada se perde e não sobra buraco.
  // Vem depois da quebra e das peças criadas nela (um especial que nasceu no trilho também passa para a casa de trás) e antes da queda.
  function moveCart(s) {
    const path = s.level.cart.path, from = path[s.cartI - 1], to = path[s.cartI];
    const piece = s.grid[from[1]][from[0]], swap = s.grid[to[1]][to[0]];
    s.grid[to[1]][to[0]] = piece; s.grid[from[1]][from[0]] = swap;
    return { i: s.cartI, from, to, id: piece.id, swap: swap ? swap.id : null, end: s.cartI === path.length - 1 };
  }

  // ---------- Escaravelho Dourado: onde pousar ----------
  // Ordem: Ídolo Amaldiçoado quase zerando > peças da meta que ainda falta > outros perigos (ídolo amaldiçoado, casulo) >
  // fileira alagada > joia comum qualquer. Nunca a Joia Maldita (quebrar custa 1 movimento). skip(k) = casa já usada.
  function beetleTarget(s, skip, res) {
    const cells = (fn) => {
      const out = [];
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
        if (!inside(s, x, y) || skip(y * s.W + x)) continue;
        const p = s.grid[y][x];
        if (p && p.skull) continue;
        if (fn(p, x, y)) out.push([x, y]);
      }
      return out;
    };
    const pick = (list) => (list.length ? list[randInt(s, list.length)] : null);
    const gem = (p) => !!p && p.kind === 'gem';
    return pick(cells((p) => gem(p) && p.bomb && p.bomb <= 3))
      || pick(beetleGoalCells(s, cells, res))
      || pick(cells((p) => (gem(p) && p.bomb) || (!!p && !!p.cocoon)))
      || (s.flood > 0 ? pick(cells((p, x, y) => gem(p) && flooded(s, y))) : null)
      || pick(cells((p) => gem(p) && !p.special && !p.vine))
      || pick(cells((p) => gem(p)));
  }
  function beetleGoalCells(s, cells, res) {
    const out = [], seen = new Set();
    const add = (list) => { for (const c of list) { const k = c[1] * s.W + c[0]; if (!seen.has(k)) { seen.add(k); out.push(c); } } };
    const gem = (p) => !!p && p.kind === 'gem';
    const breakable = (p) => !!p && (p.kind === 'gem' || p.kind === 'rock' || p.kind === 'moss' || p.kind === 'pebble' || p.kind === 'keg');
    for (const g of s.goals) {
      if (goalDone(s, g)) continue;
      if (['bird','cup','rock'].includes(g.type)) add(cells((p) => !!p && p.kind === 'rock' && p.rk !== 'f'));
      else if (g.type === 'fire') add(cells((p) => !!p && p.rk === 'f' && p.hp === 2)); // só os apagados
      else if (g.type === 'moss') add(cells((p) => !!p && p.kind === 'moss'));
      else if (g.type === 'vine') add(cells((p) => gem(p) && p.vine));
      else if (g.type === 'sand') add(cells((p, x, y) => s.sand[y][x] > 0 && (!p || (gem(p) && !p.vine))));
      else if (g.type === 'collect') add(cells((p) => gem(p) && p.color === g.color && !p.special));
      else if (g.type === 'pebble') add(cells((p) => !!p && p.kind === 'pebble'));
      else if (g.type === 'monte') { const w = new Set(monteRoute(s).cells.map(([x, y]) => y * s.W + x)); add(cells((p, x, y) => gem(p) && w.has(y * s.W + x))); }
      else if (g.type === 'celeiro') { const w = celeiroAlvo(s); add(cells((p, x) => gem(p) && w.has(x))); }
      else if (g.type === 'artifact') { // quebra o que está embaixo do baú para ele descer
        const below = new Set();
        for (let y = 0; y < s.H - 1; y++) for (let x = 0; x < s.W; x++) { const p = s.grid[y][x]; if (p && p.kind === 'artifact') below.add((y + 1) * s.W + x); }
        add(cells((p, x, y) => below.has(y * s.W + x) && breakable(p)));
      } else if (g.type === 'plate') {
        const open = new Set(s.plates.filter((q) => !q.on).map((q) => q.y * s.W + q.x));
        add(cells((p, x, y) => gem(p) && open.has(y * s.W + x)));
      } else if (g.type === 'light') add(cells((p, x, y) => gem(p) && s.lit && !s.lit[y][x]));
      else if (g.type === 'cart' && s.level.cart && s.cartI < s.level.cart.path.length - 1) {
        const [cx, cy] = s.level.cart.path[s.cartI];
        add(cells((p, x, y) => gem(p) && Math.abs(x - cx) + Math.abs(y - cy) <= 1));
      } else if (g.type === 'ritual' && g.order) {
        const c = g.order[s.ritualI % g.order.length];
        add(cells((p) => gem(p) && p.color === c && !p.special));
      } else if (g.type === 'boss') {
        for (const b of aliveBosses(s)) {
          if (b.kind === 'statue' || b.hitThisMove) continue; // o ídolo de pedra já apanha de qualquer explosão
          const bc = bossCells(s, b);
          if (!bc.length) continue;
          const reach = s.level.scarabReach != null ? s.level.scarabReach : b.kind === 'serpent' ? 0 : 1;
          const near = (x, y) => bc.some((c) => Math.abs(x - c[0]) + Math.abs(y - c[1]) <= reach);
          const okColor = (p) => b.weak == null || (!!p && p.color === b.weak);
          if (res && res.removed.some((r) => near(r.x, r.y) && okColor(r.piece))) continue; // já levou golpe nesta onda de quebra
          const host = cells((p, x, y) => gem(p) && bc.some((c) => c[0] === x && c[1] === y) && okColor(p));
          add(host.length ? host : cells((p, x, y) => gem(p) && near(x, y) && okColor(p)));
        }
      }
    }
    return out;
  }

  // o que depende do que acabou de quebrar: placas, luz, água, ritual, vagoneta e a virada do chefe
  function afterHits(s, res) {
    for (const r of res.removed) {
      const q = s.plates.find((c) => c.x === r.x && c.y === r.y && !c.on);
      if (q) { q.on = true; bump(s, 'plate'); res.pressed = true; }
      lightAround(s, r.x, r.y, 1);
    }
    if (s.plates.length && res.pressed && s.plates.every((c) => c.on) && countKind(s, 'gate')) {
      res.gates = [];
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) { const p = s.grid[y][x]; if (p && p.kind === 'gate') { s.grid[y][x] = null; res.gates.push([x, y]); } }
    }
    // a água baixa 1 fileira com combinação logo acima dela, ou com explosão dentro dela
    if (s.flood > 0 && !s.rush) {
      const line = s.H - s.flood - 1;
      if (res.removed.some((r) => (r.y === line && r.src === 'match') || (flooded(s, r.y) && r.src === 'blast'))) { s.flood--; res.drained = true; }
    }
    const rit = s.goals.find((g) => g.type === 'ritual');
    if (rit && rit.count < rit.target && res.removed.some((r) => r.piece && r.piece.color === rit.order[s.ritualI % rit.order.length])) { s.ritualI++; bump(s, 'ritual'); }
    // vagoneta: combinação encostada empurra 1 casa, no máximo uma por onda de quebra
    const cart = s.level.cart;
    if (cart && s.cartI < cart.path.length - 1) {
      const [cx, cy] = cart.path[s.cartI];
      if (res.removed.some((r) => Math.abs(r.x - cx) + Math.abs(r.y - cy) <= 1)) { s.cartI++; bump(s, 'cart'); res.cart = true; }
    }
    if (s.level.phase2 && !s.phase2 && (s.bosses || []).length) {
      const hp = s.bosses.reduce((a, b) => a + Math.max(0, b.hp), 0), max = s.bosses.reduce((a, b) => a + b.max, 0);
      if (hp > 0 && hp * 2 <= max) { s.phase2 = true; res.phase2 = true; }
    }
  }

  // ---------- gravidade (passo a passo, pra animar) ----------
  function spawnPiece(s, x) {
    if (x === 0 && s.pebbleStock > 0) { s.pebbleStock--; return { id: s.nextId++, kind: 'pebble' }; }
    const onBoard = s.artifactsLeft > 0 ? countKind(s, 'artifact') : 0;
    if (s.artifactsLeft > 0 && onBoard < s.artifactMax && rand(s) < (onBoard ? 0.12 : 0.35)) {
      s.artifactsLeft--;
      return { id: s.nextId++, kind: 'artifact' };
    }
    const g = newGem(s, randInt(s, s.colors)), L = s.level;
    if (L.skullSpawn && countFlag(s, 'skull') < (L.skullMax || 2) && rand(s) < L.skullSpawn) g.skull = true;
    else if (L.bombSpawn && countBombs(s) < (L.bombMax || 2) && rand(s) < L.bombSpawn) g.bomb = L.bombTimer || 10;
    else if (L.clockSpawn && countClocks(s) < (L.clockMax || 2) && rand(s) < L.clockSpawn) g.clock = true;
    return g;
  }
  function countFlag(s, k) { let n = 0; for (const row of s.grid) for (const p of row) if (p && p[k]) n++; return n; }
  function countClocks(s) { let n = 0; for (const row of s.grid) for (const p of row) if (p && p.clock) n++; return n; }
  function countBombs(s) { let n = 0; for (const row of s.grid) for (const p of row) if (p && p.bomb) n++; return n; }
  function countKind(s, kind) {
    let n = 0;
    for (const row of s.grid) for (const p of row) if (p && p.kind === kind) n++;
    return n;
  }
  function gravityStep(s) {
    const moves = [];
    const moved = new Set();
    const order = s.H & 1 ? [-1, 1] : [1, -1];
    for (let y = s.H - 1; y >= 0; y--) {
      for (let x = 0; x < s.W; x++) {
        if (!s.mask[y][x] || s.grid[y][x]) continue;
        const pt = portalList(s).find((q) => q[2] === x && q[3] === y);
        if (pt) {
          const q = s.grid[pt[1]][pt[0]];
          if (movable(q) && !moved.has(q.id)) {
            s.grid[y][x] = q; s.grid[pt[1]][pt[0]] = null; moved.add(q.id);
            moves.push({ p: q, fx: pt[0], fy: pt[1], tx: x, ty: y, portal: true });
            continue;
          }
        }
        if (s.level.pebbles && y > 0 && !(s.grid[y - 1][x] && s.grid[y - 1][x].kind === 'pebble')) {
          const dx = [-1, 1].find((d) => { const q = inside(s, x + d, y - 1) && s.grid[y - 1][x + d]; return q && q.kind === 'pebble' && !moved.has(q.id) && s.grid[y][x + d]; });
          if (dx) {
            const q = s.grid[y - 1][x + dx]; s.grid[y][x] = q; s.grid[y - 1][x + dx] = null; moved.add(q.id);
            moves.push({ p: q, fx: x + dx, fy: y - 1, tx: x, ty: y });
            continue;
          }
        }
        if (y > 0 && s.mask[y - 1][x]) {
          const p = s.grid[y - 1][x];
          if (!p) continue; // a de cima ainda vai encher
          if (movable(p)) {
            if (moved.has(p.id)) continue;
            s.grid[y][x] = p; s.grid[y - 1][x] = null; moved.add(p.id);
            moves.push({ p, fx: x, fy: y - 1, tx: x, ty: y });
            continue;
          }
        } else if (isSpawn(s, x, y)) {
          const p = spawnPiece(s, x);
          s.grid[y][x] = p; moved.add(p.id);
          moves.push({ p, fx: x, fy: y - 1, tx: x, ty: y, spawn: true });
          continue;
        }
        // em cima está bloqueado: escorrega na diagonal
        const roof = s.level.rk && s.level.id === 24 && y === 5 && (x === 3 || x === 4)
          && [x - 1, x, x + 1].every((i) => s.grid[y - 1][i]?.rk === 'h');
        const slide = roof ? [x === 3 ? -2 : 2] : order;
        for (const dx of slide) {
          const nx = x + dx, ny = y - 1;
          if (ny < 0 || !inside(s, nx, ny)) continue;
          const q = s.grid[ny][nx];
          if (!movable(q) || moved.has(q.id)) continue;
          if (s.mask[y][nx] && !s.grid[y][nx]) continue; // ela cai reto na própria coluna
          s.grid[y][x] = q; s.grid[ny][nx] = null; moved.add(q.id);
          moves.push({ p: q, fx: nx, fy: ny, tx: x, ty: y });
          break;
        }
      }
    }
    return moves;
  }
  function gravity(s) {
    const steps = [];
    for (let i = 0; i < 200; i++) {
      const m = gravityStep(s);
      if (!m.length) break;
      steps.push(m);
    }
    return steps;
  }
  function collectArtifacts(s) {
    const out = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (p && p.kind === 'artifact' && isExit(s, x, y)) {
        s.grid[y][x] = null; bump(s, 'artifact'); s.score += SCORE.artifact;
        out.push({ x, y, piece: p });
      }
    }
    return out;
  }

  // ---------- pedrinhas (fase 1) ----------
  function drainOne(s) { s.pebbleDrained++; bump(s, 'pebble'); }
  // chegou na fileira de baixo: escoa para fora do tabuleiro
  function collectPebbles(s) {
    const out = [];
    if (!s.level.pebbles) return out;
    const max = s.level.pebbles.max || 1e9; // vazão por jogada: sem isso um canal aberto esvazia o poço de uma vez
    for (let x = 0; x < s.W; x++) { const p = s.grid[s.H - 1][x]; if (p && p.kind === 'pebble' && s.pebbleDrained - (s.pebbleStart || 0) < max) { s.grid[s.H - 1][x] = null; drainOne(s); out.push({ x, y: s.H - 1, piece: p }); } }
    return out;
  }
  function pebbleCells(s) {
    const out = [];
    for (let y = s.H - 1; y >= 0; y--) for (let x = 0; x < s.W; x++) if (s.grid[y][x] && s.grid[y][x].kind === 'pebble') out.push([x, y]);
    return out;
  }
  // fim da jogada: toda jogada solta pelo menos `min` pedrinhas (a fase nunca empaca) e o poço repõe o tabuleiro até `hold`
  function* pebbleTurn(s, before) {
    const P = s.level.pebbles;
    const need = (P.min || 0) - (s.pebbleDrained - before);
    if (need > 0 && !isWon(s)) {
      const items = pebbleCells(s).slice(0, need).map(([x, y]) => { const p = s.grid[y][x]; s.grid[y][x] = null; drainOne(s); return { x, y, piece: p }; });
      while (items.length < need && s.pebbleStock > 0) { s.pebbleStock--; drainOne(s); items.push({ x: 0, y: 0, piece: { id: s.nextId++, kind: 'pebble' }, pit: true }); }
      if (items.length) {
        yield { type: 'drain', items, forced: true };
        yield* settle(s);
        yield* cascades(s, null, null);
      }
    }
    const poured = [];
    let n = pebbleCells(s).length;
    const spots = [[0, 0], [0, 1], [1, 0], [0, 2], [0, 3], [1, 1], [2, 0], [0, 4]];
    for (const [x, y] of spots) {
      if (s.pebbleStock <= 0 || n >= (P.hold || 0)) break;
      const p = s.grid[y][x];
      if (!p || p.kind !== 'gem' || p.special) continue;
      const q = { id: s.nextId++, kind: 'pebble' }; s.grid[y][x] = q; s.pebbleStock--; n++; poured.push({ x, y, piece: q, old: p });
    }
    if (poured.length) {
      yield { type: 'pour', items: poured };
      yield* settle(s);
      yield* cascades(s, null, null);
    }
    // jogada que não desceu pedra nenhuma enche a água; passou do último estágio, acabou
    if (P.water && !isWon(s) && s.pebbleDrained === before && ++s.dry >= P.water.every) {
      s.dry = 0; s.well++;
      s.drowned = s.well > P.water.max;
      yield { type: 'water', well: s.well, drowned: s.drowned };
    }
    if (!isWon(s) && !s.drowned && !findMove(s) && shuffle(s)) yield { type: 'shuffle' };
  }
  // gravidade + saídas (baús e pedrinhas) até parar
  function* settle(s) {
    for (let g = 0; g < 20; g++) {
      const steps = gravity(s);
      if (steps.length) yield { type: 'fall', steps };
      const col = collectArtifacts(s);
      if (col.length) yield { type: 'collect', items: col };
      const peb = collectPebbles(s);
      if (peb.length) yield { type: 'drain', items: peb };
      if (!col.length && !peb.length) break;
    }
  }

  // ---------- Resgate do Balam: monte de pedrinhas ----------
  // level.monte = { total, flow, last, mouth }. O poço entra no tabuleiro pelas casas `mouth` (sem joia, 'x' no layout).
  // As joias ficam paradas: a casa aberta aonde se chega do poço descendo ou indo de lado enche de pedra (1 casa = 1 pedra).
  // Pedra na fileira de baixo = saída aberta: sai tudo que está no tabuleiro e mais `flow` direto do poço. Então as joias
  // caem, novas entram e fecham a passagem. Vence quando a última pedra sai; poço vazio sozinho não vence.
  function monteInit(s) {
    const M = s.level.monte;
    s.monte = { total: M.total, stock: M.total, out: 0, waves: 0, seca: 0, falta: s.H };
    for (const g of s.goals) if (g.type === 'monte') g.target = M.total;
  }
  function monteSources(s) {
    const m = s.level.monte.mouth, out = [], seen = new Set();
    for (const [x, y] of m) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0]]) {
      const k = (y + dy) * s.W + x + dx;
      if (inside(s, x + dx, y + dy) && !seen.has(k)) { seen.add(k); out.push([x + dx, y + dy]); }
    }
    return out;
  }
  const montePedra = (p) => !!p && p.kind === 'pebble';
  // casas abertas ligadas ao poço, na ordem em que a pedra chega nelas
  function monteTap(s, c) {
    if (!s || !s.monte || !c || s.moves <= 0 || isWon(s)) return false;
    const [x, y] = c;
    if (!inside(s, x, y)) return false;
    const p = s.grid[y][x];
    if (!swappable(p) || p.kind !== 'gem' || isSpecial(p)) return false;
    return monteSources(s).some(([a,b]) => a === x && b === y) ||
      [[0,-1],[1,0],[-1,0],[0,1]].some(([dx,dy]) =>
        inside(s,x+dx,y+dy) && montePedra(s.grid[y+dy][x+dx]));
  }
  function monteRegion(s) {
    const open = (x, y) => inside(s, x, y) && (!s.grid[y][x] || montePedra(s.grid[y][x]));
    const list = monteSources(s).filter(([x, y]) => open(x, y)), seen = new Set(list.map(([x, y]) => y * s.W + x));
    for (let i = 0; i < list.length; i++) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0]]) {
      const x = list[i][0] + dx, y = list[i][1] + dy, k = y * s.W + x;
      if (open(x, y) && !seen.has(k)) { seen.add(k); list.push([x, y]); }
    }
    return list;
  }
  // caminho mais curto do poço até o fundo: quantas joias ainda faltam abrir e quais
  function monteRoute(s) {
    const cost = new Map(), from = new Map(), key = (x, y) => y * s.W + x;
    const price = (x, y) => { const p = s.grid[y][x]; return !p || montePedra(p) ? 0 : 1; };
    let q = monteSources(s).map(([x, y]) => ({ x, y, c: price(x, y), p: -1 }));
    while (q.length) {
      let b = 0;
      for (let i = 1; i < q.length; i++) if (q[i].c < q[b].c) b = i;
      const n = q.splice(b, 1)[0], k = key(n.x, n.y);
      if (cost.has(k)) continue;
      cost.set(k, n.c); from.set(k, n.p);
      if (n.y === s.H - 1) {
        const cells = [];
        for (let i = k; i !== -1; i = from.get(i)) { const x = i % s.W, y = (i - x) / s.W; if (price(x, y)) cells.unshift([x, y]); }
        return { cost: n.c, cells };
      }
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0]]) {
        const x = n.x + dx, y = n.y + dy;
        if (inside(s, x, y) && !cost.has(key(x, y))) q.push({ x, y, c: n.c + price(x, y), p: k });
      }
    }
    return { cost: Infinity, cells: [] };
  }
  const monteLeft = (s) => s.monte.total - s.monte.out;
  function* monteSettle(s) {
    const M = s.level.monte, m = s.monte;
    const region = monteRegion(s), had = countKind(s, 'pebble');
    // a pedra ocupa primeiro o que está mais fundo; se o poço secar, o que sobra em cima fica vazio
    const cells = region.map(([x, y], i) => ({ x, y, i })).sort((a, b) => b.y - a.y || a.i - b.i);
    const n = Math.min(cells.length, had + m.stock), add = [], del = [];
    cells.forEach((c, i) => {
      const p = s.grid[c.y][c.x];
      if (i < n && !p) { s.grid[c.y][c.x] = { id: s.nextId++, kind: 'pebble' }; add.push(c); }
      if (i >= n && p) { s.grid[c.y][c.x] = null; del.push(c); }
    });
    m.stock -= add.length - del.length;
    if (add.length) yield { type: 'monte', add: add.sort((a, b) => a.i - b.i), del, stock: m.stock, left: monteLeft(s) };
    if (!cells.some((c, i) => i < n && c.y === s.H - 1)) return;
    const items = [];
    for (const { x, y } of cells) if (s.grid[y][x]) { s.grid[y][x] = null; items.push({ x, y }); }
    let extra = Math.min(m.stock, M.flow);
    if (m.stock - extra <= (M.last || 0)) extra = m.stock; // sobra pequena sai junto: não fica uma abertura inteira por poucas pedras
    m.stock -= extra; m.out += items.length + extra; m.waves++; m.falta = s.H + 1;
    for (const g of s.goals) if (g.type === 'monte') g.count = m.out;
    s.score += (items.length + extra) * SCORE.gem;
    yield { type: 'monteOut', items, extra, stock: m.stock, left: monteLeft(s), wave: m.waves };
    if (isWon(s)) return;
    const steps = gravity(s);
    if (steps.length) yield { type: 'fall', steps };
  }
  // existe troca que encurta o caminho até o fundo? (joia especial no tabuleiro também conta)
  function monteUseful(s) {
    const falta = monteRoute(s).cost;
    for (const row of s.grid) for (const p of row) if (isSpecial(p)) return true;
    for (const [a, b] of allMoves(s)) {
      const pa = s.grid[a[1]][a[0]], pb = s.grid[b[1]][b[0]], off = [];
      s.grid[a[1]][a[0]] = pb; s.grid[b[1]][b[0]] = pa;
      for (const g of findGroups(s)) for (const [x, y] of g.cells) if (s.grid[y][x]) { off.push([x, y, s.grid[y][x]]); s.grid[y][x] = null; }
      const novo = monteRoute(s).cost;
      for (const [x, y, p] of off) s.grid[y][x] = p;
      s.grid[a[1]][a[0]] = pa; s.grid[b[1]][b[0]] = pb;
      if (novo < falta) return true;
    }
    return false;
  }
  // embaralha até aparecer uma troca que ajude (no máximo 8 sorteios)
  function monteShuffle(s) {
    for (let i = 0; i < 8; i++) { if (!shuffle(s)) return false; if (monteUseful(s)) break; }
    s.monte.seca = 0; return true;
  }
  // sempre deixa uma jogada, e nunca muitas seguidas sem uma que ajude: embaralha mantendo os buracos;
  // se restarem joias de menos, as casas vazias ganham joias novas
  function* monteMoves(s) {
    if (isWon(s)) return;
    const m = s.monte, falta = monteRoute(s).cost;
    m.seca = falta < m.falta ? 0 : m.seca + 1; m.falta = falta;
    if (findMove(s) && (m.seca < (s.level.monte.seca || 2) || monteUseful(s))) return;
    if (countKind(s, 'gem') >= 14 && monteShuffle(s)) { yield { type: 'shuffle' }; return; }
    if (findMove(s)) return;
    const cells = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) if (inside(s, x, y) && !s.grid[y][x]) { s.grid[y][x] = newGem(s, safeColor(s, x, y)); cells.push([x, y]); }
    if (cells.length) yield { type: 'monteGems', cells };
    if (!findMove(s) && monteShuffle(s)) yield { type: 'shuffle' };
    if (findMove(s)) return;
    const wall = monteRoute(s).cells; // ficou tão aberto que não há troca possível: a parede que falta cede e as pedras descem
    for (const [x, y] of wall) s.grid[y][x] = null;
    yield { type: 'monteCede', cells: wall };
    yield* monteSettle(s); yield* cascades(s, null, null);
    if (!isWon(s) && !findMove(s) && shuffle(s)) yield { type: 'shuffle' };
  }
  // melhor jogada para abrir caminho (dica do jogo e simulação). Joga numa cópia com outro sorteio: não espia o futuro.
  function monteBest(s, moves) {
    const before = monteRoute(s).cost, reg = monteRegion(s).length;
    let best = null, top = -1e9;
    for (const mv of moves || allMoves(s)) {
      const c = cloneState(s); c.seed = (s.seed ^ 0x5bd1e995) >>> 0;
      const start = doSwap(c, mv[0], mv[1]);
      if (!start) continue;
      const made = c.nextId;
      runAll(cascades(c, start.hits ? start : null, start.prefer || null));
      const out = c.monte.out - s.monte.out;
      let v = out ? 40 + out * 2 : (before - monteRoute(c).cost) * 8 + (monteRegion(c).length - reg) * 0.6;
      if (!out && c.nextId > made) for (const row of c.grid) for (const p of row) if (isSpecial(p) && p.id >= made) v += 5;
      if (isWon(c)) v += 1000;
      if (v > top) { top = v; best = mv; }
    }
    return best;
  }

  // ---------- Celeiro do Templo: dois produtos, duas caixas ----------
  // level.celeiro = { produtos: [a, b], total: [n, n], limite, divisoria, porVez, contador: 'jogadas' | 'tempo', segundos }.
  // Metade esquerda = produto 0 e caixa 0; metade direita = produto 1 e caixa 1. Uma porção de produto ocupa uma casa
  // (peça 'pebble' com `prod`). Não entram joias novas: as joias da coluna descem e o produto ocupa o vazio de cima.
  // A porção cai reto; se não dá, anda de lado até uma beirada, primeiro para a própria metade. Só quando não há descida
  // na própria metade ela transborda para a outra. Pela fileira de baixo ela cai na caixa da metade em que está.
  // `divisoria` = quantas fileiras, de cima para baixo, têm parede entre as metades: ali nada transborda.
  // `porVez` = quantas porções, no máximo, passam para a outra metade numa jogada: o aviso sempre vem antes da derrota.
  // `alturas` = desenho do tabuleiro: joias por coluna no começo (sem ele, tabuleiro cheio).
  // Caixa com mais de `limite` porções trocadas = derrota. Vence quando tudo saiu sem passar do limite.
  function celeiroInit(s) {
    const C = s.level.celeiro;
    s.celeiro = { estoque: C.total.slice(), certo: [0, 0], errado: [0, 0], limite: C.limite, divisoria: C.divisoria || 0, porVez: C.porVez || Infinity, vazou: 0, vez: s.moves, perdeu: null, cedeu: false,
      tempo: C.contador === 'tempo' ? C.segundos : null };
    if (C.alturas) { // desenho do tabuleiro: quantas joias cada coluna tem no começo; o vazio de cima já nasce com produto
      C.alturas.forEach((h, x) => { for (let y = 0; y < s.H - h; y++) s.grid[y][x] = null; });
      if (!findMove(s)) shuffle(s);
      celeiroEscorre(s); s.celeiro.vazou = 0;
    }
    for (const g of s.goals) if (g.type === 'celeiro') g.target = C.total[0] + C.total[1];
  }
  const celeiroLado = (s, x) => (x < s.W / 2 ? 0 : 1);
  // porções de cada produto que ainda não caíram em caixa nenhuma
  function celeiroFalta(s) {
    const n = s.celeiro.estoque.slice();
    for (const row of s.grid) for (const p of row) if (montePedra(p)) n[p.prod]++;
    return n;
  }
  const celeiroAlturas = (s) => { const h = new Array(s.W).fill(0); for (const row of s.grid) row.forEach((p, x) => { if (p && p.kind !== 'pebble') h[x]++; }); return h; };
  // colunas que mais ajudam (Escaravelho Dourado): a mais baixa de cada metade que ainda tem produto
  function celeiroAlvo(s) {
    const h = celeiroAlturas(s), falta = celeiroFalta(s), out = new Set();
    for (const b of [0, 1]) {
      const cols = h.map((v, x) => x).filter((x) => celeiroLado(s, x) === b && h[x] > 0);
      if (falta[b] && cols.length) out.add(cols.reduce((a, x) => (h[x] < h[a] ? x : a)));
    }
    return out;
  }
  // as joias descem dentro da coluna; nenhuma nova entra
  function celeiroGravidade(s) {
    const steps = [];
    for (;;) {
      const moves = [];
      for (let y = s.H - 1; y > 0; y--) for (let x = 0; x < s.W; x++) {
        const p = s.grid[y - 1][x];
        if (s.grid[y][x] || !p || p.kind === 'pebble') continue;
        s.grid[y][x] = p; s.grid[y - 1][x] = null; moves.push({ p, fx: x, fy: y - 1, tx: x, ty: y });
      }
      if (!moves.length) return steps;
      steps.push(moves);
    }
  }
  // direção da beirada mais próxima nesta fileira: -1, 1 ou 0 (não há). Outra porção no caminho não fecha a passagem.
  function celeiroRumo(s, x, y, prod) {
    let rumo = 0, custo = Infinity;
    for (const d of prod ? [1, -1] : [-1, 1]) for (let n = 1; ; n++) {
      const a = x + d * n;
      if (!inside(s, a, y) || (s.grid[y][a] && !montePedra(s.grid[y][a]))) break;
      if (y < s.celeiro.divisoria && celeiroLado(s, a) !== celeiroLado(s, a - d)) break; // a divisória separa as fileiras de cima
      if (s.celeiro.vazou >= s.celeiro.porVez && celeiroLado(s, a - d) === prod && celeiroLado(s, a) !== prod) break; // já passou o máximo desta jogada
      if (s.grid[y + 1][a]) continue;
      const c = n + (celeiroLado(s, a) === prod ? 0 : 100);
      if (c < custo) { custo = c; rumo = d; }
      break;
    }
    return rumo;
  }
  // escorre até parar. Devolve o caminho de cada porção: [instante, x, y]; `caixa` e `fim` quando ela sai.
  function celeiroEscorre(s) {
    const m = s.celeiro, unid = new Map();
    const anota = (p, t, x, y) => { let u = unid.get(p.id); if (!u) unid.set(p.id, u = { id: p.id, prod: p.prod, novo: false, caixa: null, fim: 0, via: [] }); u.via.push([t, x, y]); return u; };
    const vaza = (p, de, para) => { if (celeiroLado(s, de) === p.prod && celeiroLado(s, para) !== p.prod) m.vazou++; };
    if (m.vez !== s.moves) { m.vez = s.moves; m.vazou = 0; } // jogada nova
    let t = 0;
    for (; t < 3000; t++) {
      let mexeu = false; const andou = new Set();
      for (let y = s.H - 1; y >= 0; y--) for (let i = 0; i < s.W; i++) {
        const x = t & 1 ? s.W - 1 - i : i, p = s.grid[y][x];
        if (!montePedra(p) || andou.has(p.id)) continue;
        if (!unid.has(p.id)) anota(p, t, x, y);
        if (y === s.H - 1) {
          const u = unid.get(p.id), b = celeiroLado(s, x);
          s.grid[y][x] = null; u.caixa = b; u.fim = t; (b === p.prod ? m.certo : m.errado)[b]++; mexeu = true;
          continue;
        }
        let nx = x, ny = y + 1;
        if (s.grid[ny][x]) { 
          const d = celeiroRumo(s, x, y, p.prod), q = d && s.grid[y][x + d];
          if (!d) continue;
          if (q) { // duas porções querendo sentidos opostos se cruzam, senão uma prenderia a outra para sempre
            const rq = andou.has(q.id) || s.grid[y + 1][x + d] === null ? d : celeiroRumo(s, x + d, y, q.prod);
            // quem está em casa e já não pode passar (limite da jogada) abre caminho para quem volta para a própria metade
            if (rq !== -d && !(rq === 0 && q.prod !== p.prod && celeiroLado(s, x) === celeiroLado(s, x + d))) continue;
            if (!unid.has(q.id)) anota(q, t, x + d, y);
            s.grid[y][x] = q; s.grid[y][x + d] = p; andou.add(p.id); andou.add(q.id);
            anota(p, t + 1, x + d, y); anota(q, t + 1, x, y); vaza(p, x, x + d); vaza(q, x + d, x); mexeu = true;
            continue;
          }
          nx = x + d; ny = y;
        }
        s.grid[y][x] = null; s.grid[ny][nx] = p; andou.add(p.id); anota(p, t + 1, nx, ny); vaza(p, x, nx); mexeu = true;
      }
      for (let x = 0; x < s.W; x++) { // a entrada repõe a fileira de cima com o produto daquela metade
        const b = celeiroLado(s, x);
        if (s.grid[0][x] || !m.estoque[b]) continue;
        const p = { id: s.nextId++, kind: 'pebble', prod: b };
        s.grid[0][x] = p; m.estoque[b]--; anota(p, t + 1, x, 0).novo = true; mexeu = true;
      }
      if (!mexeu) break;
    }
    return { unidades: [...unid.values()].filter((u) => u.novo || u.caixa != null || u.via.length > 1), instantes: t };
  }
  function* celeiroSettle(s) {
    const m = s.celeiro, steps = celeiroGravidade(s);
    if (steps.length) yield { type: 'fall', steps };
    const antes = m.errado.slice(), ev = celeiroEscorre(s);
    if (!ev.unidades.length) return;
    const saiu = ev.unidades.filter((u) => u.caixa != null).length;
    for (const g of s.goals) if (g.type === 'celeiro') g.count += saiu;
    s.score += saiu * SCORE.gem;
    if (m.errado.some((n) => n > m.limite)) { m.perdeu = 'mistura'; for (const g of s.goals) if (g.type === 'celeiro') g.count = Math.min(g.count, g.target - 1); } // passou do limite: nunca conta como vitória
    yield Object.assign(ev, { type: 'celeiro', antes, certo: m.certo.slice(), errado: m.errado.slice(), estoque: m.estoque.slice(), perdeu: m.perdeu });
  }
  // sem troca possível: embaralha; se nem assim der, as joias que restam cedem e tudo desce
  function* celeiroMoves(s) {
    if (isWon(s) || s.celeiro.perdeu || findMove(s)) return;
    for (const row of s.grid) for (const p of row) if (isSpecial(p)) return; // tocar numa joia especial ainda é jogada
    if (countKind(s, 'gem') >= 4 && shuffle(s)) { yield { type: 'shuffle' }; return; }
    const cells = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) if (s.grid[y][x] && s.grid[y][x].kind !== 'pebble') { s.grid[y][x] = null; cells.push([x, y]); }
    s.celeiro.cedeu = true;
    yield { type: 'celeiroCede', cells };
    yield* celeiroSettle(s);
  }
  // só no modo por tempo: a tela informa os segundos que passaram
  function celeiroTempo(s, seg) {
    const m = s.celeiro;
    if (!m || m.tempo == null || m.perdeu || isWon(s)) return false;
    m.tempo = Math.max(0, m.tempo - seg);
    if (!m.tempo) m.perdeu = 'tempo';
    return !m.tempo;
  }
  // melhor jogada (dica e simulação): cópia com outro sorteio, não espia o futuro
  function celeiroNota(s) {
    const m = s.celeiro, h = celeiroAlturas(s), falta = celeiroFalta(s), meio = s.W / 2;
    let v = (m.certo[0] + m.certo[1]) * 3 - (m.errado[0] + m.errado[1]) * 14 - (m.perdeu ? 5000 : 0);
    for (const b of [0, 1]) {
      if (!falta[b]) continue;
      const lado = h.filter((_, x) => celeiroLado(s, x) === b).sort((a, c) => a - c);
      v -= lado[0] * 6 + lado[1] * 1.2;
      const junto = b ? meio : meio - 1, vizinha = b ? meio - 1 : meio; // a coluna do meio é a barragem
      if (lado[0] > 0 && h[junto] < s.H && h[vizinha] < h[junto]) v -= (h[junto] - h[vizinha]) * 2;
    }
    return v;
  }
  function celeiroBest(s, moves) {
    let best = null, top = -1e9;
    for (const mv of moves || allMoves(s)) {
      const c = cloneState(s); c.seed = (s.seed ^ 0x5bd1e995) >>> 0;
      const start = doSwap(c, mv[0], mv[1]);
      if (!start) continue;
      runAll(cascades(c, start.hits ? start : null, start.prefer || null));
      let v = celeiroNota(c) + (isWon(c) ? 1000 : 0);
      for (const row of c.grid) for (const p of row) if (isSpecial(p)) v += 2;
      if (v > top) { top = v; best = mv; }
    }
    return best;
  }

  // ---------- troca ----------
  function adjacent(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1; }

  // Faz a troca. Devolve null se não vale (e desfaz), ou o "início" pra resolve().
  function doSwap(s, a, b) {
    if (!adjacent(a, b) || !inside(s, a[0], a[1]) || !inside(s, b[0], b[1])) return null;
    const pa = s.grid[a[1]][a[0]], pb = s.grid[b[1]][b[0]];
    if (!swappable(pa) || !swappable(pb) || flooded(s, a[1]) || flooded(s, b[1])) return null;
    s.grid[a[1]][a[0]] = pb; s.grid[b[1]][b[0]] = pa;
    const start = comboStart(s, pa, pb, a, b);
    if (start) { s.moves--; return withMirror(s, start, a, b); }
    if (findGroups(s).length || isPush(pa, pb, a, b)) { s.moves--; return withMirror(s, { prefer: [b, a] }, a, b); }
    s.grid[a[1]][a[0]] = pa; s.grid[b[1]][b[0]] = pb;
    return null;
  }

  // Espelho: a troca se repete do outro lado do tabuleiro (menos quando as duas casas se cruzam no meio)
  function withMirror(s, start, a, b) {
    if (s.battle) s.battle.pending = true;
    if (!s.level.mirror) return start;
    const ma = [s.W - 1 - a[0], a[1]], mb = [s.W - 1 - b[0], b[1]], same = (p, q) => p[0] === q[0] && p[1] === q[1];
    if (!same(ma, a) && !same(ma, b) && !same(mb, a) && !same(mb, b)) start.mirror = [ma, mb];
    return start;
  }
  // Empurrar o baú uma casa pra baixo sempre vale (gasta movimento), pra ele não travar.
  function isPush(pa, pb, a, b) {
    if (pa.kind === 'artifact' && pb.kind === 'gem' && b[1] === a[1] + 1) return true;
    if (pb.kind === 'artifact' && pa.kind === 'gem' && a[1] === b[1] + 1) return true;
    return false;
  }

  // Dispara uma joia especial diretamente na casa c (toque simples ou arraste contra borda/obstáculo). Gasta 1 jogada.
  function activateSpecial(s, c) {
    if (!c || !inside(s, c[0], c[1])) return null;
    const p = s.grid[c[1]][c[0]];
    if ((!isSpecial(p) && !monteTap(s, c)) || !swappable(p) || flooded(s, c[1])) return null;
    if (p.special === 'beetle') { p.carry = null; p.swarm = 1; }
    s.moves--;
    if (s.battle) s.battle.pending = true;
    return { hits: [{ x: c[0], y: c[1], src: 'blast' }], tap: c, at: c };
  }

  // Combinação de especiais (ou qualquer especial trocada com vizinha). pa agora está em b, pb em a.
  function comboStart(s, pa, pb, a, b) {
    const legacy = !!(s.level && s.level.legacySwap);
    if (legacy && (pa.kind !== 'gem' || pb.kind !== 'gem')) return null;
    if (!isSpecial(pa) && !isSpecial(pb)) return null;
    const ia = pa.special === 'idol', ib = pb.special === 'idol';
    const [bx, by] = b;
    const all = (fn) => { const out = []; for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) if (fn(x, y)) out.push({ x, y, src: 'blast' }); return out; };
    const at = (cells) => cells.map(([x, y]) => ({ x, y, src: 'blast' }));
    if (ia && ib) {
      pa.special = pb.special = null;
      return { hits: all((x, y) => inside(s, x, y)), combo: 'idol+idol', at: b };
    }
    if (ia || ib) {
      const idol = ia ? pa : pb, other = ia ? pb : pa;
      const idolCell = ia ? b : a;
      idol.special = null;
      const c = other.kind === 'gem' && other.color != null ? other.color : commonColor(s);
      const kind = other.kind === 'gem' ? other.special : null;
      const cells = [];
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
        if (colorAt(s, x, y) !== c) continue;
        const q = s.grid[y][x];
        if (kind === 'lineH' || kind === 'lineV') { q.special = rand(s) < 0.5 ? 'lineH' : 'lineV'; }
        else if (kind === 'barrel') { q.special = 'barrel'; q.armed = false; }
        else if (kind === 'nova') { q.special = 'nova'; }
        else if (kind === 'beetle') { q.special = 'beetle'; q.carry = null; q.swarm = 1; } // todos viram escaravelhos e voam
        cells.push([x, y]);
      }
      return { hits: [{ x: idolCell[0], y: idolCell[1], src: 'blast' }].concat(at(cells)), combo: 'idol+' + (kind ? (kind === 'barrel' ? 'barrel' : kind === 'nova' ? 'nova' : kind === 'beetle' ? 'beetle' : 'line') : 'gem'), at: idolCell, color: c, converted: kind ? cells : null };
    }
    // Escaravelho Dourado trocado: com peça comum só dispara; com linha/barril leva o especial até o alvo; com outro escaravelho, 3 voam.
    // Com o Sol Ardente vale a regra do Sol (abaixo).
    const ea = pa.special === 'beetle', eb = pb.special === 'beetle';
    if ((ea || eb) && pa.special !== 'nova' && pb.special !== 'nova') {
      const bee = ea ? pa : pb, other = ea ? pb : pa;
      const beeCell = ea ? b : a, otherCell = ea ? a : b;
      let combo = 'beetle';
      bee.carry = null; bee.swarm = 1;
      if (other.special === 'beetle') { combo = 'beetle+beetle'; bee.swarm = 3; other.special = null; }
      else if (other.special) {
        combo = other.special === 'barrel' ? 'beetle+barrel' : 'beetle+line';
        bee.carry = other.special; other.special = null; other.armed = false;
      }
      const out = [{ x: beeCell[0], y: beeCell[1], src: 'blast' }];
      if (combo !== 'beetle') out.push({ x: otherCell[0], y: otherCell[1], src: 'blast' });
      return { hits: out, combo, at: beeCell };
    }
    // Especial solitária (flecha/raio, barril/dinamite, Sol Ardente) trocada com joia comum ou baú: dispara na nova casa sem exigir match.
    if (!isSpecial(pa) || !isSpecial(pb)) {
      if (legacy) return null;
      const spCell = isSpecial(pa) ? b : a;
      return { hits: [{ x: spCell[0], y: spCell[1], src: 'blast' }], at: spCell };
    }
    const lines = (p) => p.special === 'lineH' || p.special === 'lineV';
    const cells = [];
    let combo;
    if (pa.special === 'nova' || pb.special === 'nova') {
      combo = 'nova+x'; // Sol Ardente com outro especial: 3 linhas + 3 colunas + quadrado 5x5
      for (let d = -1; d <= 1; d++) {
        for (let i = 0; i < s.W; i++) cells.push([i, by + d]);
        for (let i = 0; i < s.H; i++) cells.push([bx + d, i]);
      }
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) cells.push([bx + dx, by + dy]);
    } else if (lines(pa) && lines(pb)) {
      combo = 'line+line';
      for (let i = 0; i < s.W; i++) cells.push([i, by]);
      for (let i = 0; i < s.H; i++) cells.push([bx, i]);
    } else if (pa.special === 'barrel' && pb.special === 'barrel') {
      combo = 'barrel+barrel';
      const R = bombaDe(s).dupla;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) cells.push([bx + dx, by + dy]);
    } else {
      combo = 'line+barrel';
      for (let d = -1; d <= 1; d++) {
        for (let i = 0; i < s.W; i++) cells.push([i, by + d]);
        for (let i = 0; i < s.H; i++) cells.push([bx + d, i]);
      }
    }
    pa.special = pb.special = null;
    cells.push(a, b);
    return { hits: at(cells), combo, at: b };
  }

  // ---------- resolução completa (gerador: o jogo anima cada passo) ----------
  function* resolve(s, start) {
    s._pillarHit = new Set();
    s.cascade = 0; s.mossHit = false;
    const drainedBefore = s.pebbleDrained; s.pebbleStart = drainedBefore;
    if (start && start.mirror) {
      const [ma, mb] = start.mirror;
      if (inside(s, ma[0], ma[1]) && inside(s, mb[0], mb[1])) {
        const qa = s.grid[ma[1]][ma[0]], qb = s.grid[mb[1]][mb[0]];
        if (swappable(qa) && swappable(qb)) {
          s.grid[ma[1]][ma[0]] = qb; s.grid[mb[1]][mb[0]] = qa;
          yield { type: 'fall', steps: [[{ p: qa, fx: ma[0], fy: ma[1], tx: mb[0], ty: mb[1] }, { p: qb, fx: mb[0], fy: mb[1], tx: ma[0], ty: ma[1] }]], mirror: true };
        }
      }
    }
    for (const b of s.bosses || []) {
      b.hitThisMove = false; // cada jogada nova pode dar 1 golpe em cada chefe
      if (b.shield > 0) b.shield--; // escudo do ídolo: dura a jogada seguinte ao golpe
    }
    yield* cascades(s, start && start.hits ? start : null, start && start.prefer ? start.prefer : null);
    // Rio subterrâneo (02/11): as fileiras andam 1 casa no fim da jogada; o que combinar por causa disso sai de graça
    if (rule(s, 'river') && !s.rush && !isWon(s)) {
      const moved = riverShift(s);
      if (moved.length) { yield { type: 'fall', steps: [moved], river: true }; yield* cascades(s, null, null); }
    }
    // Templo que gira: de tempos em tempos o tabuleiro inteiro roda 90 graus e a gravidade passa a puxar pro outro lado
    if (rule(s, 'spin') && !s.rush && !isWon(s)) {
      s.spinT = (s.spinT || 0) + 1;
      if (s.spinT >= rule(s, 'spin').every) {
        s.spinT = 0;
        const moved = spinBoard(s);
        if (moved.length) { yield { type: 'spin' }; yield { type: 'fall', steps: [moved], spin: true }; yield* cascades(s, null, null); }
      }
    }
    if (s.level.pebbles && !s.rush) yield* pebbleTurn(s, drainedBefore);
    yield* endOfMove(s);
  }
  function* cascades(s, first, prefer) {
    for (let guard = 0; guard < 60; guard++) {
      let hits, creates = [], kind = 'match';
      if (first) {
        hits = first.hits; kind = 'combo'; first = null;
      } else {
        const groups = findGroups(s);
        if (groups.length) {
          hits = [];
          for (const g of groups) {
            for (const [x, y] of g.cells) hits.push({ x, y, src: 'match' });
            const sp = groupSpecial(g);
            if (sp) {
              const spot = specialSpot(s, g, sp, prefer);
              const barred = s.level.noLine && (sp.type === 'lineH' || sp.type === 'lineV'); // Maldição da Semana: sem Flecha
              if (spot && !barred) creates.push({ x: spot[0], y: spot[1], special: sp.type, color: g.color });
            }
          }
          prefer = null;
        } else {
          const armed = [];
          for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
            const p = s.grid[y][x];
            if (p && p.special === 'barrel' && p.armed) armed.push({ x, y, src: 'blast' });
          }
          if (!armed.length) break;
          hits = armed; kind = 'armed';
        }
      }
      s.cascade++;
      const res = applyHits(s, hits, creates);
      res.kind = kind; res.cascade = s.cascade;
      if (s.rescue) { res.rescue = rescuePower(res, s.cascade); s.rescue.power += res.rescue; }
      yield Object.assign({ type: 'clear' }, res);
      if (res.cart && vagonetaPeca(s)) yield Object.assign({ type: 'cart' }, moveCart(s));
      if (res.gates) yield { type: 'gates', cells: res.gates };
      if (res.phase2) yield { type: 'phase2' };
      if (res.revived) yield { type: 'revived' };
      if (res.drained) yield { type: 'flood', drained: true };
      if (s.monte) { yield* monteSettle(s); continue; }
      if (s.celeiro) { yield* celeiroSettle(s); if (s.celeiro.perdeu || isWon(s)) return; continue; }
      yield* settle(s);
      // segurança: se um chefe ficou sem joia (ex.: a dele foi levada sem ser golpe), pousa em outra
      for (const b of aliveBosses(s)) {
        if (b.kind === 'statue') continue;
        if (!bossPos(s, b)) {
          if (b.kind === 'serpent') placeSerpent(s, b, null, 0); else b.id = pickHost(s, null, 0);
          yield { type: 'bossland', idx: s.bosses.indexOf(b), toId: b.id };
        } else if (b.kind === 'serpent' && !serpentTogether(s, b)) {
          b.id2 = pickTail(s, b.id); // a cauda se soltou na queda: encolhe de volta do lado da cabeça
          if (b.id2 == null) placeSerpent(s, b, null, 0);
          yield { type: 'bossland', idx: s.bosses.indexOf(b), toId: b.id };
        }
      }
    }
  }
  function* endOfMove(s) {
    // fim da jogada: regra de cada chefe
    for (const b of aliveBosses(s)) {
      const idx = s.bosses.indexOf(b);
      if (b.kind === 'statue') continue;
      if (b.kind === 'monkey') {
        // macaco: a cada MONKEY_SWAP jogadas sem apanhar troca 2 joias de lugar perto dele (nunca deixa combinação pronta)
        if (b.hitThisMove) { b.prank = 0; continue; }
        b.prank = (b.prank || 0) + 1;
        if (b.prank >= MONKEY_SWAP) {
          b.prank = 0;
          const from = bossPos(s, b), sw = prank(s, from);
          if (sw) yield { type: 'bossswap', idx, from, a: sw[0], b: sw[1] };
        }
        continue;
      }
      if (b.kind === 'frog') {
        if (b.hitThisMove) { b.spit = 0; continue; }
        b.spit = (b.spit || 0) + 1;
        if (b.spit >= FROG_SPIT) {
          b.spit = 0;
          const from = bossPos(s, b), cells = spit(s, from, FROG_SLIME);
          if (cells.length) yield { type: 'bossspit', idx, from, cells };
        }
        continue;
      }
      if (b.kind === 'bat') {
        // morcego: a cada 2 jogadas sem apanhar apaga 3 casas perto dele; combinar acende de novo
        if (b.hitThisMove) { b.web = 0; continue; }
        b.web = (b.web || 0) + 1;
        if (b.web >= 2) {
          b.web = 0;
          const from = bossPos(s, b), cells = batDark(s, from, 3);
          if (cells.length) yield { type: 'batdark', idx, from, cells };
        }
        continue;
      }
      if (b.kind === 'mummy') {
        // Rei Múmia: a cada 2 jogadas sem apanhar enfaixa 1 joia (presa por 2 combinações)
        if (b.hitThisMove) { b.spit = 0; continue; }
        b.spit = (b.spit || 0) + 1;
        if (b.spit >= 2) {
          b.spit = 0;
          const from = bossPos(s, b), cells = spit(s, from, 1);
          if (cells.length) yield { type: 'bossspit', idx, from, cells };
        }
        continue;
      }
      if (b.kind === 'spider') {
        // aranha: sem apanhar por SPIDER_WEB jogadas = embrulha uma joia em casulo; apanhou = o contador zera
        if (b.hitThisMove) { b.web = 0; continue; }
        b.web = (b.web || 0) + 1;
        if (b.web >= SPIDER_WEB) {
          b.web = 0;
          const from = bossPos(s, b), cells = spinCocoon(s, from);
          if (cells.length) yield { type: 'bossweb', idx, from, cells };
        }
        continue;
      }
      if (b.kind === 'boa') {
        // jiboia: a cada BOA_EAT jogadas sem apanhar engole uma joia encostada (vira bolo de pedra) e cresce;
        // apanhou = o contador zera
        if (b.hitThisMove) { b.eat = 0; continue; }
        b.eat = (b.eat || 0) + 1;
        if (b.eat >= BOA_EAT) {
          b.eat = 0;
          const from = bossPos(s, b), cells = swallow(s, from);
          if (cells.length) { b.meals = (b.meals || 0) + 1; yield { type: 'bosseat', idx, from, cells }; }
        }
        continue;
      }
      if (b.kind === 'jaguar' || b.kind === 'onca') {
        // garra a cada 3 jogadas, tenha apanhado ou não: o tabuleiro vai endurecendo
        b.claw = (b.claw || 0) + 1;
        if (b.claw >= JAG_CLAW) {
          b.claw = 0;
          const from = bossPos(s, b), cells = petrify(s, from, JAG_STONES, b.kind);
          if (cells.length) yield { type: 'bossclaw', idx, from, cells };
        }
        continue;
      }
      if (b.kind === 'serpent') {
        if (b.hitThisMove) continue;
        const from = bossCells(s, b);
        if (slither(s, b)) yield { type: 'bossmove', idx, from, to: bossCells(s, b) };
        continue;
      }
      // escaravelho: quem ficou 3 jogadas seguidas sem apanhar foge pra outra joia longe
      if (b.hitThisMove) continue;
      if (s.level.thief) { // ladrão: não foge pra longe, sobe rumo à saída a cada N jogadas sem apanhar
        b.idle++;
        if (b.idle >= s.level.thief) {
          b.idle = 0;
          const c = thiefClimb(s, b);
          if (c) yield { type: 'thiefclimb', idx, from: c.from, to: c.to, escaped: !!s.escaped };
        }
        continue;
      }
      b.idle++;
      if (b.idle >= BOSS_FLEE) {
        const from = bossPos(s, b);
        b.id = pickHost(s, from, 3); b.idle = 0;
        yield { type: 'bossflee', idx, from, toId: b.id };
      }
    }
    // fim da jogada (16/10, adaptado do Candy): musgo que ninguém tocou cresce; ídolos amaldiçoados contam 1 a menos
    if (!isWon(s) && !s.rush) {
      if (countCocoons(s)) { const c = cocoonTick(s); yield Object.assign({ type: 'cocoontick' }, c); }
      if (!s.mossHit) { const g = mossGrow(s); if (g) yield Object.assign({ type: 'mossgrow' }, g); }
      if (rule(s, 'storm')) { const c = stormTick(s); if (c.length) yield { type: 'storm', cells: c }; }
      if (rule(s, 'cavein')) { const c = caveinTick(s); if (c.length) yield { type: 'cavein', cells: c }; }
      if (s.level.flood) {
        s.floodT = (s.floodT || 0) + 1;
        if (s.floodT >= s.level.flood.every) { s.floodT = 0; if (s.flood < (s.level.flood.max || 4)) { s.flood++; yield { type: 'flood', rose: true }; } }
      }
      const ticks = [];
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
        const p = s.grid[y][x];
        if (p && p.bomb) { p.bomb--; ticks.push([x, y]); if (p.bomb <= 0 && !s.cursed) s.cursed = [x, y]; }
      }
      if (ticks.length) yield { type: 'bombtick', cells: ticks, cursed: s.cursed || null };
    }
    if (s.monte) { yield* monteMoves(s); return; }
    if (s.celeiro) { yield* celeiroMoves(s); return; }
    if (!findMove(s)) { shuffle(s); yield { type: 'shuffle' }; }
  }
  // Rio subterrâneo: { row, dir } gira as peças que podem andar nessa fileira; pedra e joia presa ficam onde estão
  function riverShift(s) {
    const out = [];
    for (const r of rule(s, 'river')) {
      const cols = [];
      for (let x = 0; x < s.W; x++) if (inside(s, x, r.row) && movable(s.grid[r.row][x])) cols.push(x);
      if (cols.length < 2) continue;
      const n = cols.length, pieces = cols.map((x) => s.grid[r.row][x]);
      cols.forEach((x, i) => {
        const j = (i + (r.dir > 0 ? 1 : n - 1)) % n, tx = cols[j];
        s.grid[r.row][tx] = pieces[i];
        const wrapped = r.dir > 0 ? j < i : j > i; // quem sai por um lado entra pelo outro
        out.push({ p: pieces[i], fx: wrapped ? (r.dir > 0 ? tx - 1 : tx + 1) : x, fy: r.row, tx, ty: r.row });
      });
    }
    return out;
  }
  // Giro: só em tabuleiro cheio (sem casa cortada); sentido horário. Areia gira junto, chefe segue a joia dele.
  function spinBoard(s) {
    if (s.W !== s.H || s.mask.some((row) => row.some((m) => !m)) || (s.bosses || []).some((b) => b.kind === 'statue')) return [];
    const n = s.W, grid = [], sand = [], moves = [];
    for (let y = 0; y < n; y++) { grid.push(new Array(n).fill(null)); sand.push(new Array(n).fill(0)); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const tx = n - 1 - y, ty = x, p = s.grid[y][x];
      grid[ty][tx] = p; sand[ty][tx] = s.sand[y][x];
      if (p) moves.push({ p, fx: x, fy: y, tx, ty });
    }
    s.grid = grid; s.sand = sand;
    return moves;
  }
  // morcego apaga casas acesas perto dele (nunca a casa do próprio chefe)
  function batDark(s, from, n) {
    if (!from || !s.lit) return [];
    const list = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const d = Math.abs(x - from[0]) + Math.abs(y - from[1]);
      if (inside(s, x, y) && s.lit[y][x] && d >= 1 && d <= 3) list.push([x, y]);
    }
    const cells = pickSome(s, list, n);
    for (const [x, y] of cells) s.lit[y][x] = false;
    return cells;
  }
  // Casas que cada evento pode atingir: só joia comum, nunca a joia de um chefe
  function plainCells(s, fn) {
    const taken = takenIds(s), out = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (plainGem(p) && !taken.has(p.id) && fn(x, y, p)) out.push([x, y]);
    }
    return out;
  }
  function pickSome(s, list, n) {
    const out = [], pool = list.slice();
    while (out.length < n && pool.length) out.push(pool.splice(randInt(s, pool.length), 1)[0]);
    return out;
  }
  // Tempestade de areia: { every, n, cap } a cada N jogadas cobre n casas limpas; para quando há cap de areia no chão
  function stormTick(s) {
    const c = rule(s, 'storm');
    s.stormT = (s.stormT || 0) + 1;
    if (s.stormT < c.every) return [];
    s.stormT = 0;
    if (sandLeft(s) >= (c.cap || 12)) return [];
    const cells = pickSome(s, plainCells(s, (x, y) => s.sand[y][x] === 0), c.n);
    for (const [x, y] of cells) s.sand[y][x] = 1;
    return cells;
  }
  // Templo desabando: { every, n, cap } a cada N jogadas n joias viram pedra; no máximo cap pedras no tabuleiro
  function caveinTick(s) {
    const c = rule(s, 'cavein');
    s.caveT = (s.caveT || 0) + 1;
    if (s.caveT < c.every) return [];
    s.caveT = 0;
    if (countKind(s, 'rock') >= (c.cap || 10)) return [];
    const cells = pickSome(s, plainCells(s, () => true), c.n);
    for (const [x, y] of cells) s.grid[y][x] = { id: s.nextId++, kind: 'rock', hp: 1 };
    return cells;
  }

  // Musgo Vivo: um musgo encostado numa joia comum engole essa joia (vira musgo também)
  function mossGrow(s) {
    const taken = takenIds(s), opts = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (!p || p.kind !== 'moss') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (inside(s, nx, ny) && plainGem(s.grid[ny][nx]) && !taken.has(s.grid[ny][nx].id)) opts.push([[x, y], [nx, ny]]);
      }
    }
    if (!opts.length) return null;
    const [from, to] = opts[randInt(s, opts.length)];
    s.grid[to[1]][to[0]] = { id: s.nextId++, kind: 'moss', hp: 1 };
    return { from, to };
  }

  function serpentTogether(s, b) {
    const a = idPos(s, b.id), t = idPos(s, b.id2);
    return !!a && !!t && Math.abs(a[0] - t[0]) + Math.abs(a[1] - t[1]) === 1;
  }
  // serpente rasteja 1 casa: a cabeça vai pra uma joia comum vizinha (de preferência seguindo em frente),
  // a cauda ocupa onde a cabeça estava. Sem saída, ela vira (cabeça e cauda trocam).
  function slither(s, b) {
    const h = idPos(s, b.id), t = idPos(s, b.id2);
    if (!h || !t) return false;
    const fwd = [h[0] - t[0], h[1] - t[1]], taken = takenIds(s), opts = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = h[0] + dx, y = h[1] + dy;
      if (!inside(s, x, y) || (x === t[0] && y === t[1])) continue;
      const p = s.grid[y][x];
      if (!plainGem(p) || taken.has(p.id)) continue;
      opts.push({ p, w: dx === fwd[0] && dy === fwd[1] ? 3 : 1 });
    }
    if (!opts.length) { const k = b.id; b.id = b.id2; b.id2 = k; return true; }
    let r = rand(s) * opts.reduce((a, o) => a + o.w, 0), pick = opts[0];
    for (const o of opts) { r -= o.w; if (r <= 0) { pick = o; break; } }
    b.id2 = b.id; b.id = pick.p.id;
    return true;
  }
  // macaco troca 2 joias comuns de cores diferentes a até 3 casas dele; desfaz e tenta outro par se a troca
  // deixar combinação pronta (o tabuleiro não pode ficar com match parado)
  function prank(s, from) {
    if (!from) return null;
    const taken = takenIds(s), cand = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (Math.abs(x - from[0]) + Math.abs(y - from[1]) > 3) continue;
      const p = s.grid[y][x];
      if (plainGem(p) && !taken.has(p.id)) cand.push([x, y]);
    }
    for (let tries = 0; tries < 40 && cand.length > 1; tries++) {
      const a = cand[randInt(s, cand.length)], b = cand[randInt(s, cand.length)];
      const pa = s.grid[a[1]][a[0]], pb = s.grid[b[1]][b[0]];
      if (pa === pb || pa.color === pb.color) continue;
      s.grid[a[1]][a[0]] = pb; s.grid[b[1]][b[0]] = pa;
      if (!matchThrough(s, a[0], a[1]) && !matchThrough(s, b[0], b[1])) return [a, b];
      s.grid[a[1]][a[0]] = pa; s.grid[b[1]][b[0]] = pb;
    }
    return null;
  }
  // sapo cospe gosma: as n joias comuns mais perto dele ficam presas (cipó) com 2 camadas
  function spit(s, from, n) {
    if (!from) return [];
    const taken = takenIds(s), cand = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (!plainGem(p) || taken.has(p.id)) continue;
      const d = Math.abs(x - from[0]) + Math.abs(y - from[1]);
      if (d >= 1 && d <= 3) cand.push({ x, y, d: d + rand(s) * 0.9 });
    }
    cand.sort((a, b) => a.d - b.d);
    const out = [];
    for (const c of cand.slice(0, n)) { const p = s.grid[c.y][c.x]; p.vine = true; p.slime = 2; out.push([c.x, c.y]); }
    return out;
  }
  // jiboia engole 1 joia comum encostada (cima/baixo/lados): vira um bolo de pedra (rocha de 1 camada, lump)
  function swallow(s, from) {
    if (!from) return [];
    const taken = takenIds(s), opts = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = from[0] + dx, y = from[1] + dy;
      if (inside(s, x, y) && plainGem(s.grid[y][x]) && !taken.has(s.grid[y][x].id)) opts.push([x, y]);
    }
    if (!opts.length) return [];
    const [x, y] = opts[randInt(s, opts.length)];
    s.grid[y][x] = { id: s.nextId++, kind: 'rock', hp: 1, lump: true };
    return [[x, y]];
  }
  // garra da onça: vira em pedra as n joias comuns mais perto dela (não a joia onde ela está)
  function petrify(s, from, n, kind) {
    if (!from) return [];
    const taken = takenIds(s), cand = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (!plainGem(p) || taken.has(p.id)) continue;
      const d = Math.abs(x - from[0]) + Math.abs(y - from[1]);
      if (d >= 1 && d <= 3) cand.push({ x, y, d: d + rand(s) * 0.9 });
    }
    cand.sort((a, b) => a.d - b.d);
    const out = [];
    for (const c of cand.slice(0, n)) {
      s.grid[c.y][c.x] = { id: s.nextId++, kind: 'rock', hp: 1, claw: kind === 'onca' ? 'onca' : true };
      out.push([c.x, c.y]);
    }
    return out;
  }

  // aranha: embrulha em casulo a joia comum mais perto dela (1 a 3 casas)
  function spinCocoon(s, from) {
    if (!from || countCocoons(s) >= COCOON_MAX) return [];
    const taken = takenIds(s), cand = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (!plainGem(p) || taken.has(p.id)) continue;
      const d = Math.abs(x - from[0]) + Math.abs(y - from[1]);
      if (d >= 1 && d <= 3) cand.push({ x, y, d: d + rand(s) * 1.5 });
    }
    cand.sort((a, b) => a.d - b.d);
    if (!cand.length) return [];
    const c = cand[0];
    s.grid[c.y][c.x] = { id: s.nextId++, kind: 'rock', hp: 1, cocoon: COCOON_TIMER };
    return [[c.x, c.y]];
  }
  function countCocoons(s) { let n = 0; for (const row of s.grid) for (const p of row) if (p && p.cocoon) n++; return n; }
  // fim da jogada: cada casulo conta 1; o que zerar eclode (vira joia e custa movimentos)
  function cocoonTick(s) {
    const ticks = [], hatched = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (!p || !p.cocoon) continue;
      p.cocoon--;
      if (p.cocoon <= 0) {
        // a joia que nasce não pode formar trio sozinha (testa as cores até achar uma que não combine)
        let g = null;
        for (let c = 0; c < s.colors && !g; c++) { const q = newGem(s, (c + randInt(s, s.colors)) % s.colors); s.grid[y][x] = q; if (!matchThrough(s, x, y)) g = q; }
        if (!g) { g = newGem(s, randInt(s, s.colors)); s.grid[y][x] = g; }
        hatched.push({ x, y, piece: g });
      }
      else ticks.push([x, y]);
    }
    const lost = hatched.length ? Math.min(s.moves, COCOON_PENALTY * hatched.length) : 0;
    s.moves -= lost;
    return { ticks, hatched, lost };
  }

  function runAll(gen) { const out = []; for (const e of gen) out.push(e); return out; }

  // ---------- jogadas possíveis ----------
  function matchThrough(s, x, y) {
    const c = colorAt(s, x, y);
    if (c < 0) return false;
    let n = 1;
    for (let i = x - 1; colorAt(s, i, y) === c; i--) n++;
    for (let i = x + 1; colorAt(s, i, y) === c; i++) n++;
    if (n >= 3) return true;
    n = 1;
    for (let i = y - 1; colorAt(s, x, i) === c; i--) n++;
    for (let i = y + 1; colorAt(s, x, i) === c; i++) n++;
    if (n >= 3) return true;
    if (squaresOn(s)) for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { // quadrado 2x2 (Escaravelho Dourado)
      const x0 = x + dx, y0 = y + dy;
      if (colorAt(s, x0, y0) === c && colorAt(s, x0 + 1, y0) === c && colorAt(s, x0, y0 + 1) === c && colorAt(s, x0 + 1, y0 + 1) === c) return true;
    }
    return false;
  }
  function swapIsValid(s, a, b) {
    const pa = s.grid[a[1]][a[0]], pb = s.grid[b[1]][b[0]];
    if (!swappable(pa) || !swappable(pb) || flooded(s, a[1]) || flooded(s, b[1])) return false;
    if (s.level && s.level.legacySwap) {
      if (pa.kind === 'gem' && pb.kind === 'gem') {
        if (pa.special === 'idol' || pb.special === 'idol') return true;
        if (pa.special === 'beetle' || pb.special === 'beetle') return true;
        if (pa.special && pb.special) return true;
      }
    } else if (isSpecial(pa) || isSpecial(pb)) return true;
    if (isPush(pa, pb, a, b)) return true;
    s.grid[a[1]][a[0]] = pb; s.grid[b[1]][b[0]] = pa;
    const ok = matchThrough(s, a[0], a[1]) || matchThrough(s, b[0], b[1]);
    s.grid[a[1]][a[0]] = pa; s.grid[b[1]][b[0]] = pb;
    return ok;
  }
  function allMoves(s) {
    const out = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!inside(s, x, y)) continue;
      if (inside(s, x + 1, y) && swapIsValid(s, [x, y], [x + 1, y])) out.push([[x, y], [x + 1, y]]);
      if (inside(s, x, y + 1) && swapIsValid(s, [x, y], [x, y + 1])) out.push([[x, y], [x, y + 1]]);
    }
    return out;
  }
  function findMove(s) {
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!inside(s, x, y)) continue;
      if (inside(s, x + 1, y) && swapIsValid(s, [x, y], [x + 1, y])) return [[x, y], [x + 1, y]];
      if (inside(s, x, y + 1) && swapIsValid(s, [x, y], [x, y + 1])) return [[x, y], [x, y + 1]];
    }
    return null;
  }
  // Dica das primeiras fases: a troca válida que mais aproxima das metas. Olha só a 1ª limpeza, a que o jogador consegue
  // enxergar: joga numa cópia e não conta cascata nem peça que ainda vai cair.
  function goalLeft(s, g) {
    if (g.type === 'score') return Math.max(0, g.target - s.score);
    if (g.type === 'sand') return sandLeft(s);
    if (g.type === 'moss') return countKind(s, 'moss');
    if (g.type === 'light') return darkLeft(s);
    return Math.max(0, g.target - g.count);
  }
  // plain: só combinação simples, sem criar especial (a 1ª aula ensina a juntar 3)
  // mid: a do meio entre as que avançam, para ajudar sem jogar pela pessoa
  function goalMove(s, plain, mid) { const g = goalSearch(s, plain, mid); let mv; while (mv === undefined) mv = g.next().value; return mv; }
  // a mesma conta, uma troca por vez: o jogo vai chamando a cada quadro e a tela não engasga quando a dica acende
  function* goalSearch(s, plain, mid) {
    const open = s.goals.map((g, i) => (goalDone(s, g) ? null : [i, Math.max(1, goalLeft(s, g))])).filter(Boolean);
    const hp = (q) => q.bosses.reduce((n, b) => n + Math.max(0, b.hp), 0), hp0 = hp(s);
    const chests = (q) => { // casas que os baús ainda têm de descer (vazio logo abaixo já conta; vazio sob rocha ou cipó preso, não: ali o baú não passa)
      let n = 0;
      for (let y = 0; y < q.H; y++) for (let x = 0; x < q.W; x++) if (q.grid[y][x]?.kind === 'artifact') for (let k = y + 1, stuck = false; k < q.H; k++) {
        const p = q.grid[k][x];
        if (p && !movable(p)) { stuck = true; n += 2; } // soltar a rocha ou o cipó também é avanço
        else if (p || stuck) n++;
      }
      return n;
    };
    const chest0 = open.some(([i]) => s.goals[i].type === 'artifact') ? chests(s) : 0;
    const list = [];
    for (const mv of allMoves(s)) {
      const c = cloneState(s), start = doSwap(c, mv[0], mv[1]);
      if (!start) continue;
      let made = 0, gain = 0, match = false;
      for (const e of resolve(c, start)) if (e.type === 'clear') { made = e.created.length; match = true; break; }
      if (plain && made) continue;
      for (const [i, left] of open) gain += (left - goalLeft(c, c.goals[i])) / left;
      if (hp0) gain += (hp0 - hp(c)) / hp0;
      if (chest0) gain += Math.max(0, chest0 - chests(c)) / chest0;
      list.push([gain + made * 0.02 + Math.max(mv[0][1], mv[1][1]) * 1e-4, gain, mv, match]); // empate: a mais baixa, que mexe mais no tabuleiro
      yield;
    }
    list.sort((a, b) => b[0] - a[0]);
    const good = mid ? list.filter((m) => m[1] > 0) : [];
    let pick = good[good.length >> 1] || list[0];
    // empurrar o baú 1 casa também avança; se uma combinação desce o mesmo tanto, ela ensina mais
    if (good.length && !pick[3]) { const same = good.filter((m) => m[3] && Math.abs(m[1] - pick[1]) < 1e-9); pick = same[same.length >> 1] || pick; }
    for (;;) yield pick ? pick[2] : null;
  }
  function shuffle(s) {
    const cells = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (p && p.kind === 'gem' && !p.vine) cells.push([x, y]);
    }
    const pieces = cells.map(([x, y]) => s.grid[y][x]);
    for (let tries = 0; tries < 200; tries++) {
      for (let i = pieces.length - 1; i > 0; i--) { const j = randInt(s, i + 1); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
      cells.forEach(([x, y], i) => { s.grid[y][x] = pieces[i]; });
      if (!findGroups(s).length && findMove(s)) return true;
      if (tries > 100) for (const p of pieces) if (!p.special) p.color = randInt(s, s.colors); // última saída: recolore
    }
    return false;
  }
  function tamborShuffle(s) {
    const cells = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const p = s.grid[y][x];
      if (p && p.kind === 'gem' && !p.vine) cells.push([x, y]);
    }
    if (cells.length < 3) return false;
    const count = {};
    for (const [x, y] of cells) {
      const p = s.grid[y][x];
      if (p.color != null && !p.special) count[p.color] = (count[p.color] || 0) + 1;
    }
    const sorted = Object.keys(count).map(Number).sort((a, b) => count[b] - count[a]);
    const [first, second] = sorted;
    const snap = cells.map(([x, y]) => Object.assign({}, s.grid[y][x]));
    const pieces = cells.map(([x, y]) => s.grid[y][x]);
    if (second != null && first != null) {
      for (const p of pieces) if (p.color === second && !p.special) p.color = first;
    }
    for (let tries = 0; tries < 50; tries++) {
      for (let i = pieces.length - 1; i > 0; i--) { const j = randInt(s, i + 1); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
      cells.forEach(([x, y], i) => { s.grid[y][x] = pieces[i]; });
      if (!findGroups(s).length && findMove(s)) return true;
    }
    cells.forEach(([x, y], i) => { s.grid[y][x] = snap[i]; });
    return shuffle(s);
  }
  function chuvaTargets(s) {
    const collectColors = new Set(s.goals.filter((g) => g.type === 'collect' && !goalDone(s, g)).map((g) => g.color));
    const battleCols = new Set();
    if (s.battle) for (const e of s.battle.enemies) if (e.hp > 0) for (const col of e.colunas) battleCols.add(col);
    const weight = (x, y) => {
      if (!inside(s, x, y)) return 0;
      const p = s.grid[y][x];
      let w = 0;
      if (battleCols.has(x)) w += 4;
      if (s.bosses && s.bosses.some((b) => b.hp > 0 && bossCells(s, b).some(([bx, by]) => bx === x && by === y))) w += 4;
      if (p && !(p.rk === 'f' && p.hp === 1) && (p.kind === 'rock' || p.kind === 'moss' || p.vine || p.bomb || p.rk)) w += 3;
      if (s.sand[y][x] > 0 || (s.floorRK && s.floorRK[y][x] > 0)) w += 3;
      if (p && p.kind === 'gem' && collectColors.has(p.color)) w += 1;
      return w;
    };
    const cand = [];
    for (let y = 1; y < s.H - 1; y++) for (let x = 1; x < s.W - 1; x++) {
      let p = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) p += weight(x + dx, y + dy);
      cand.push({ x, y, p });
    }
    cand.sort((a, b) => b.p - a.p || (a.y - b.y) || (a.x - b.x));
    const chosen = [];
    for (const k of cand) {
      if (chosen.every((e) => Math.abs(e.y - k.y) > 1 || Math.abs(e.x - k.x) > 1)) chosen.push(k);
      if (chosen.length === 3) break;
    }
    return chosen;
  }

  // ---------- fim de fase: Corrida do Tesouro ----------
  // Movimentos que sobraram viram dinamites, depois todo especial no tabuleiro explode.
  function* treasureRush(s) {
    s.rush = true;
    while (s.moves > 0) {
      const plain = [];
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
        const p = s.grid[y][x];
        if (p && p.kind === 'gem' && !p.special && !p.vine) plain.push([x, y]);
      }
      s.moves--;
      s.score += SCORE.treasure;
      if (!plain.length) continue;
      const [x, y] = plain[randInt(s, plain.length)];
      s.grid[y][x].special = rand(s) < 0.5 ? 'lineH' : 'lineV';
      yield { type: 'convert', x, y, piece: s.grid[y][x] };
    }
    for (let round = 0; round < 8; round++) {
      const hits = [];
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) if (isSpecial(s.grid[y][x])) hits.push({ x, y, src: 'blast' });
      if (!hits.length) break;
      yield* resolve(s, { hits });
    }
  }

  function stars(s) {
    const t = s.level.stars;
    return s.score >= t[2] ? 3 : s.score >= t[1] ? 2 : 1;
  }

  // Missões: período mais novo vence. No mesmo período o progresso soma o que há nos dois (nunca volta); o "resgatado"
  // acompanha o save mais recente, junto com as moedas e os diamantes dele: assim a recompensa não duplica nem some.
  function mergeMissions(a, b) {
    const pick = (x, y) => {
      if (!x) return y; if (!y) return x;
      if (String(x.key) !== String(y.key)) return String(x.key) > String(y.key) ? x : y;
      const p = Object.assign({}, x.p), s = Object.assign({}, x.s);
      for (const id in y.p || {}) p[id] = Math.max(+p[id] || 0, +y.p[id] || 0);
      for (const id in y.s || {}) s[id] = Object.assign({}, s[id], y.s[id]);
      return { key: y.key, p, s, c: Object.assign({}, y.c) };
    };
    return { d: pick(a && a.d, b && b.d), w: pick(a && a.w, b && b.w) };
  }

  // Carteira de diamantes. Cada compra fica em iapDone[chave] = { d, seen, r }:
  // seen = o servidor já viu um aparelho com essa compra na carteira; r = estornada.
  // Normalmente vale a carteira do save mais recente, somando a compra que ele ainda não conhecia.
  // Mas se ele não conhece uma compra que já foi entregue (aparelho novo ou atrasado), vale a carteira do outro:
  // senão o diamante já gasto voltaria a cada troca de aparelho.
  function mergeWallet(out, older, newer) {
    const od = older.iapDone || {}, nd = newer.iapDone || {};
    const value = (e) => Math.max(0, Math.floor(+(e || {}).d || 0));
    for (const k in od) {
      const a = od[k], b = nd[k];
      if (a && b && typeof a === 'object' && typeof b === 'object') {
        const m = Object.assign({}, a, b);
        if (a.seen || b.seen) m.seen = 1;
        if (a.r || b.r) m.r = 1;
        out.iapDone[k] = m;
      }
    }
    if (newer.diamonds == null && older.diamonds == null) return;
    // carteira já convertida em moedas não volta para a antiga: só os lançamentos que ela não conhece entram (e viram moedas)
    const stale = !newer.dconv && older.diamonds != null && Object.keys(od).some((k) => !nd[k] && od[k] && od[k].seen);
    const base = newer.diamonds == null || stale ? older : newer, other = base === newer ? older : newer;
    const bd = base.iapDone || {}, td = other.iapDone || {};
    let total = Math.max(0, Math.floor(+base.diamonds || 0));
    for (const k in td) {
      if (!bd[k]) { if (!(td[k] && td[k].r)) total += value(td[k]); }
      else if (td[k] && td[k].r && !bd[k].r) total -= value(bd[k]); // estorno que a carteira escolhida ainda não aplicou
    }
    out.diamonds = Math.max(0, total);
  }

  // Prêmio semanal que já está na carteira e o jogador ainda não viu ('wk:<semana>' em iapDone, creditado pelo servidor)
  function prizePending(save) {
    const seen = String((save && save.prizeSeen) || '');
    let diamonds = 0, week = seen;
    for (const k in (save && save.iapDone) || {}) {
      const e = save.iapDone[k], w = k.slice(3);
      if (k.slice(0, 3) !== 'wk:' || w <= seen || !e || e.r) continue;
      diamonds += Math.max(0, Math.floor(+e.d || 0));
      if (w > week) week = w;
    }
    return { diamonds, week };
  }

  // Sem anúncio de tela cheia: primeiras 24 h de um jogador novo (adSince = quando começou; 0 = já jogava antes)
  // e quem já fez alguma compra de verdade que não foi estornada. Prêmio semanal e saldo de teste não contam como compra.
  // Sem tela cheia: 1º dia de jogador novo, quem comprou "remover anúncios" e quem já tinha comprado antes dessa compra existir
  // (v29: comprar diamantes deixou de tirar o anúncio de tela cheia).
  const hasNoAds = (save) => Object.values((save && save.noAds) || {}).some((v) => v === 1);
  const boughtBefore = (save) => {
    const done = (save && save.iapDone) || {};
    return Object.keys(done).some((k) => k.slice(0, 3) !== 'wk:' && k.slice(0, 8) !== 'mp:teste' && done[k] && done[k] !== 'noads' && !done[k].r);
  };
  // save antigo (sem adsRule) ainda não passou pela mudança: se tem compra de verdade, é comprador antigo
  const legacyBuyer = (save) => (save && save.adsRule ? (save.adsLegacy ? 1 : 0) : boughtBefore(save) ? 1 : 0);
  function adsQuiet(save, now) {
    const since = +(save && save.adSince) || 0;
    if (since && now - since < 24 * 3600000) return true;
    return hasNoAds(save) || legacyBuyer(save) === 1;
  }

  // Presente de lançamento: uma vez por jogador/conta, até 31/12/2026. Sem diamantes.
  const WELCOME = { coins: 300, hammer: 2, until: '2026-12-31' };
  const welcomeDue = (save, today) => !!save && !save.welcome && today <= WELCOME.until;
  function addWelcomeGift(save) {
    save.coins = (+save.coins || 0) + WELCOME.coins;
    save.items = Object.assign({}, save.items);
    save.items.hammer = (+save.items.hammer || 0) + WELCOME.hammer;
  }
  function claimWelcome(save, now) {
    if (save.welcome) return false;
    addWelcomeGift(save);
    save.welcome = { at: now };
    return true;
  }

  // Despedida do Santuário: cada despedida é um lançamento permanente em santuario.rel ('onca#1' = { c: moedas, at }).
  // Regra: as moedas de um save já incluem todos os lançamentos do santuario dele. Ao juntar, quem não estava no save que
  // forneceu as moedas é somado uma vez, e o bicho daquela geração sai. Nunca paga duas vezes nem some sem pagar.
  function mergeReleases(out, older, newer) {
    const sa = older.santuario, sb = newer.santuario;
    const rel = Object.assign({}, sa && sa.rel, sb && sb.rel);
    const keys = Object.keys(rel);
    if (!keys.length) return;
    const wallet = newer.coins != null ? newer : older, paid = (wallet.santuario && wallet.santuario.rel) || {};
    for (const k of keys) if (!paid[k] && (older.coins != null || newer.coins != null)) out.coins = whole(out.coins) + whole(rel[k].c);
    const best = out.santuario, other = best === sa ? sb : sa;
    const san = Object.assign({}, best, { rel, pets: Object.assign({}, best.pets), seen: Object.assign({}, sa && sa.seen, sb && sb.seen),
      released: Object.assign({}, best.released), gone: Object.assign({}, best.gone) });
    const last = {};
    for (const k of keys) { const i = k.lastIndexOf('#'), id = k.slice(0, i), n = whole(k.slice(i + 1)); if (!last[id] || n > last[id].n) last[id] = { n, at: +rel[k].at || 0 }; }
    for (const id in last) {
      const { n, at } = last[id];
      // bicho sem geração: criado antes da despedida ou recriado pela migração de um app antigo = geração 1;
      // nascido depois da despedida num app antigo = bicho novo
      const gen = (p) => whole(p.gen) || (!p.legacy && +p.born > at ? n + 1 : 1);
      const alive = [best.pets, other && other.pets, san.pets].map((m) => m && m[id]).find((p) => p && gen(p) > n);
      if (alive) san.pets[id] = Object.assign({}, alive, { gen: gen(alive) }); else delete san.pets[id];
      san.released[id] = 1; san.gone[id] = n; san.seen[id] = 1;
    }
    const same = (x) => JSON.stringify([x.rel, x.pets, x.seen, x.gone, x.released]);
    if (same(san) !== same(best)) san.rev = Math.max(+(sa && sa.rev) || 0, +(sb && sb.rev) || 0) + 1;
    out.santuario = san;
  }

  // ---------- 12/2026: diamantes saíram do jogo ----------
  // Quem tem saldo recebe 20 moedas por diamante. Uma carteira nunca fica com os diamantes e as moedas deles ao mesmo tempo,
  // então chamar de novo não paga de novo. dconvN = quantos diamantes essa carteira já virou (usado no login).
  const DIAMOND_RATE = 20;
  function convertDiamonds(save) {
    const d = Math.max(0, Math.floor(+save.diamonds || 0));
    save.diamonds = 0;
    save.dconv = 1;
    if (!d) return 0;
    save.coins = Math.max(0, Math.floor(+save.coins || 0)) + d * DIAMOND_RATE;
    save.dconvN = Math.max(0, Math.floor(+save.dconvN || 0)) + d;
    return d * DIAMOND_RATE;
  }

  // ---------- diamante azul (Restaurar o templo): 1 por fase, só na primeira vitória ----------
  // blueWins é o livro de créditos: ao juntar dois aparelhos, a fase que só o outro venceu entra uma vez.
  function blueWin(save, id) {
    if (id <= save.blueFloor?.through || !Number.isInteger(id) || id < 1 || (save.blueWins || {})[id]) return 0;
    save.blueWins = Object.assign({}, save.blueWins, { [id]: 1 });
    save.blue = Math.max(0, Math.floor(+save.blue || 0)) + 1;
    return 1;
  }

  // Junta dois saves da mesma conta (celular + site): progresso nunca volta; o resto (moedas, itens, skins em uso) fica do mais recente
  // Colheita: vale o lado mais mexido, mas terreno comprado no outro aparelho não se perde (nem o plantio que estiver nele).
  function keepLand(win, lose) {
    const wa = win.area, la = lose.area;
    if (!wa || !la) return win;
    const ids = (a) => { const s = new Set(Array.isArray(a.extra) ? a.extra : []); for (let i = 1; i <= (a.done || 0); i++) s.add(i); return s; };
    const pend = (a) => (a.pending ? { zone: (a.done || 0) + 1, readyAt: a.pending.readyAt } : a.xpending || null);
    const have = ids(wa), other = ids(la), wp = pend(wa), lp = pend(la);
    const add = [...other].filter((i) => !have.has(i) && !(wp && wp.zone === i));
    let start = lp && !have.has(lp.zone) && !other.has(lp.zone) && !(wp && wp.zone === lp.zone) ? lp : null;
    if (start && wp) { add.push(start.zone); start = null; } // já há obra deste lado: a outra, paga, entra pronta
    if (!add.length && !start) return win;
    const out = JSON.parse(JSON.stringify(win)), a = out.area;
    if (add.length) {
      a.extra = [...new Set([...(a.extra || []), ...add])].filter((i) => i > (a.done || 0)).sort((x, y) => x - y);
      const mine = (out.placed || []).concat(a.xplaced || []), used = new Set(mine.map((p) => p.x + ',' + p.y)), uids = new Set(mine.map((p) => p.uid));
      const crops = Object.assign({}, lose.crops, la.xcrops);
      (lose.placed || []).concat(la.xplaced || []).forEach((p) => {
        if (used.has(p.x + ',' + p.y)) return;
        const copy = Object.assign({}, p);
        while (uids.has(copy.uid)) copy.uid = 'm' + copy.uid;
        used.add(p.x + ',' + p.y); uids.add(copy.uid);
        (a.xplaced = a.xplaced || []).push(copy);
        if (crops[p.uid]) (a.xcrops = a.xcrops || {})[copy.uid] = crops[p.uid];
      });
    }
    if (start) a.xpending = { zone: start.zone, readyAt: start.readyAt };
    out.seq = Math.max(+win.seq || 0, +lose.seq || 0);
    out.rev = (+win.rev || 0) + 1;
    out.updatedAt = Math.max(+win.updatedAt || 0, +lose.updatedAt || 0);
    return out;
  }

  // Restaurar o templo (restaurar.js): diamante azul. Ganhos = blueWins (uma chave por fase, nunca duas vezes); gastos = restaurar[mundo].g.
  // Junta os ganhos dos dois lados; em cada templo vale o lado com mais peças prontas (empate: o mais recente). O saldo é sempre recalculado.
  // Livro perdido: saldo + gastos ? um piso bruto, nunca um cr?dito som?vel.
  function blueFloor(s) {
    // Rebuild from the surviving net balance when the entire ledger vanished after M2.
    const lostRefund = s.areaProgress?.['refund:m2'] === 1 && !s.blueFloor?.refundM2 &&
      Number.isSafeInteger(s.blue) && !Object.values(s.blueWins || {}).some(v => +v > 0);
    if (!lostRefund && Number.isSafeInteger(s.blueFloor?.total) && s.blueFloor.total > 0) return s.blueFloor;
    if (Object.values(s.blueWins || {}).some(v => +v > 0)) return null;
    const cost = Object.values(s.restaurar || {}).reduce((n,t) => n + (Number.isSafeInteger(t?.g) && t.g > 0 ? t.g : 0), 0);
    const total = cost + (Number.isSafeInteger(s.blue) && s.blue > 0 ? s.blue : 0);
    if (!total || !Number.isSafeInteger(total)) return null;
    return { total, through: Object.keys(s.stars || {}).reduce((n,k) => Math.max(n,+k || 0), Math.max(0,(+s.unlocked || total + 1)-1)),
      refundM2: s.areaProgress?.['refund:m2'] === 1, chests: Object.keys(s.areaProgress || {}).filter(k => k.endsWith(':chest')) };
  }
  // Apenas vit?rias e ba?s posteriores ? lacuna aumentam o piso.
  function floorValue(base, wins) {
    let n = base.total;
    for (const k in wins) if ((k === "refund:m2:legacy" && !base.refundM2) || +k > base.through || (k.endsWith(':chest') && !base.chests?.includes?.(k)))
      n += Math.max(0, Math.floor(+wins[k] || 0));
    return n;
  }
  function mergeBlue(out, older, newer) {
    const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const int = (v) => Math.max(0, Math.floor(+v || 0));
    const wins = {};
    for (const s of [older.blueWins, newer.blueWins]) if (obj(s)) for (const k in s) { const v = int(s[k]); if (v) wins[k] = Math.max(wins[k] || 0, v); }
    const ready = (t) => (obj(t) && Array.isArray(t.p) ? t.p.filter((v) => +v >= 2).length : 0);
    const rest = {};
    const ra = obj(older.restaurar) ? older.restaurar : {}, rb = obj(newer.restaurar) ? newer.restaurar : {};
    for (const w of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
      const t = ready(ra[w]) > ready(rb[w]) ? ra[w] : obj(rb[w]) ? rb[w] : ra[w];
      if (obj(t)) rest[w] = { p: Array.isArray(t.p) ? t.p.slice() : [], g: Math.max(int(ra[w]?.g), int(rb[w]?.g)) };
    }
    let earned = 0, spent = 0;
    for (const k in wins) earned += wins[k];
    for (const w in rest) spent += rest[w].g;
    const bases = [blueFloor(older), blueFloor(newer)].filter(Boolean);
    if (bases.length) {
      out.blueFloor = bases.sort((a,b) => floorValue(b,wins) - floorValue(a,wins) || b.through - a.through)[0];
      earned = Math.max(earned, floorValue(out.blueFloor, wins));
    }
    out.blueWins = wins; out.restaurar = rest; out.blue = Math.max(0, earned - spent);
    return out;
  }

  // 12/12 (Moa): todas as contas voltam para a fase 1, templos 0/5 e zero diamantes azuis, uma única vez (marca `era`).
  // Moedas, itens, compras, skins e Santuário ficam. `peak` guarda até onde a pessoa já tinha chegado, para não
  // trancar de novo o que ela já tinha aberto nem tratá-la como jogadora nova.
  const ERA = 1;
  // O reset antigo deixou peak. Um marcador truncado n?o ordena novo reset.
  function damagedEra(s) {
    // Saldo sem historico nao comprova que o reset ja ocorreu.
    return !(+s.era >= ERA) && (
      (Number.isSafeInteger(s.peak) && s.peak >= 1) || s.resetSeen === 1 || s.relicSettled === 1 ||
      (Number.isSafeInteger(s.blueFloor?.total) && s.blueFloor.total > 0 &&
       Number.isSafeInteger(s.blueFloor.through) && s.blueFloor.through >= 0));
  }
  function resetProgress(save, intentional = false) {
    if (!save || typeof save !== 'object' || (+save.era || 0) >= ERA) return false;
    if (!intentional && damagedEra(save)) { save.era = ERA; return false; }
    delete save.blueFloor;
    save.peak = Math.max(1, Math.floor(+save.peak || 0), Math.floor(+save.unlocked || 0));
    Object.assign(save, { unlocked: 1, stars: {}, best: {}, hardBest: {}, blueWins: {}, restaurar: {}, blue: 0, streak: 0, v5: 1, era: ERA });
    delete save.fogShown; delete save.orbAt; delete save.areaProgress;
    if (save.peak > 1) save.resetNotice = 1; // quem já tinha avançado vê o aviso do recomeço uma vez
    return true;
  }
  // um lado ainda sem o reset (nuvem ou aparelho antigo) não pode trazer o progresso velho de volta
  function sameEra(a, b) {
    if (damagedEra(a)) a = { ...a, era: ERA };
    if (damagedEra(b)) b = { ...b, era: ERA };
    const ea = +a.era || 0, eb = +b.era || 0;
    if (ea === eb) return [a, b];
    const low = Object.assign({}, ea < eb ? a : b);
    resetProgress(low);
    return ea < eb ? [low, b] : [a, low];
  }

  // 18/12 (Moa: "pagar e devolver"): Desafios saiu do jogo. Paga uma vez o que estava pendente de relíquias/altar
  // e devolve o que foi gasto para desbloquear desafios. Devolve quantas moedas entraram.
  const SETTLE_UNTIL = Date.UTC(2027, 0, 1); // conta criada depois disso nunca teve relíquias para receber
  // 18/12 (Crítico): base congelada da carteira = chefes vencidos que ela ainda não resgatou + altares que ela já pagou.
  // relicsPaid e altarPaid são juntados pelo maior valor dos dois aparelhos, mas as moedas vêm de uma carteira só.
  function relicBasisOf(wallet) {
    const st = wallet.stars || {}, paid = wallet.relicsPaid || {};
    return { ids: Object.keys(st).filter((k) => st[k] && !paid[k]).map(Number), total: Object.values(st).reduce((a, n) => a + (+n || 0), 0), altarPaid: Math.max(0, Math.floor(+wallet.altarPaid || 0)), own: 1 };
  }
  function settleRemoved(save, rules) {
    let coins = 0;
    for (const k in rules.chal) {
      if (!save.chalBasis) save.chalBasis = Object.assign({}, save.chalBought); // congela o que foi comprado até o 1º acerto
      if (!save.chalBasis[k] || (save.chalRefunded || {})[k]) continue;
      coins += rules.chal[k];
      save.chalRefunded = Object.assign({}, save.chalRefunded, { [k]: 1 });
    }
    const firstCheck = !save.relicSettled;
    save.relicSettled = 1; // mesmo sem pendência, não pagar conquistas futuras
    if (firstCheck && (+save.adSince || 0) < SETTLE_UNTIL) {
      const paid = save.relicsPaid || {};
      const eligible = save.relicBasis || (save.relicBasis = relicBasisOf(save));
      // base "own": já leva o que ESTA carteira resgatou à mão (relicsPaid/altarPaid juntados do outro aparelho não contam)
      const ids = rules.bosses.filter(id => eligible.ids.includes(id) && (eligible.own || !paid[id]));
      const total = eligible.total;
      const altars = Math.max(0, Math.floor(total / rules.altarStars) - (eligible.own ? (+eligible.altarPaid || 0) : (save.altarPaid || 0)));
      const due = ids.length * rules.relic + altars * rules.altar;
      if (due) {
        // Só resgates manuais entram nos mapas globais. A quitação automática
        // acompanha a carteira em walletMarks, inclusive ao trocar de aparelho.
        coins += due;
      }
    }
    if (coins) save.coins = Math.max(0, +save.coins || 0) + coins;
    return coins;
  }
  // as marcas do acerto andam junto com as moedas: se o outro save ganhar a carteira, ela ainda recebe
  function walletMarks(out, wallet) {
    for (const k of ['chalRefunded', 'relicSettled', 'relicBasis', 'chalBasis', 'guildPaid']) { if (wallet[k] != null) out[k] = wallet[k]; else delete out[k]; }
    // carteira que ainda não acertou leva a própria base (não herda a do outro aparelho)
    if (!wallet.relicSettled && !wallet.relicBasis) out.relicBasis = relicBasisOf(wallet);
    if (!wallet.chalBasis) out.chalBasis = Object.assign({}, wallet.chalBought);
  }

  // ---------- ícones da Home conforme as fases ----------
  // ICON_SHOP_AT: fase em que a mochila da Loja aparece. Para mudar, basta trocar este número.
  const ICON_SHOP_AT = 6;
  // conta nova (iconsV 2): cada ícone aparece na fase que libera a função (guild acompanha LRGuilda.ABRE = 21).
  const ICON_AT = {
    missions: 2, ticket: 4, shop: ICON_SHOP_AT, starter_pack: 8, jewels: 9, santuario: 11, horta: 12,
    champions: 15, colecao: 20, guild: 21, corridaDoSol: 40,
  };
  // conta que já jogava antes desta regra (iconsV 1): continua com tudo o que tinha
  const ICON_AT_OLD = {
    missions: 0, shop: 0, jewels: 0, champions: 0, guild: 0, starter_pack: 8, horta: 11, santuario: 11,
    ticket: 14, colecao: 20, corridaDoSol: 40,
  };
  const ICON_IDS = [...new Set([...Object.keys(ICON_AT), ...Object.keys(ICON_AT_OLD)])];
  const iconPhase = (s) => Math.max(+(s && s.unlocked) || 1, +(s && s.peak) || 0);
  const iconPlayed = (s) => iconPhase(s) > 1 || (+s.wins || 0) > 0 || Object.keys(s.stars || {}).length > 0;
  // sem marca: quem já tem progresso é conta antiga; quem não tem é nova
  const iconVer = (s) => (+s.iconsV === 2 ? 2 : +s.iconsV === 1 ? 1 : iconPlayed(s) ? 1 : 2);
  function iconVisible(save, id) {
    if (id === 'missoes') return false; // atalho lateral aposentado, inclusive em saves antigos
    if (!save) return false;
    if (save.iconsOpen && save.iconsOpen[id]) return true;
    const at = (iconVer(save) === 2 ? ICON_AT : ICON_AT_OLD)[id];
    return at != null && iconPhase(save) >= at;
  }
  // liberação antes da fase: quem tem algo para usar ali não pode ficar sem a porta
  function iconException(save, id) {
    const owned = save.owned || [];
    if (id === 'shop') return !!save.iapPending || Object.keys(save.iapDone || {}).some((k) => !/^(mp|wk):/.test(k)) || Object.values(save.noAds || {}).some((v) => v === 1)
      || owned.some((o) => !/^gem\.(ticket|classic$|realista$|resgate$)/.test(o));
    if (id === 'ticket') return !!(save.ticket && (save.ticket.last || save.ticket.n));
    if (id === 'jewels') return owned.some((o) => /^gem\.(?!(classic|realista|resgate)$)/.test(o));
    if (id === 'champions') return prizePending(save).diamonds > 0;
    if (id === 'colecao') return !!(save.colecao && +save.colecao.packs > 0);
    return false;
  }
  // Acerta a marca da conta e grava as liberações. extra: {id: true} de quem só o jogo sabe conferir.
  // quiet: true = o que está visível não é novidade (login ou save da nuvem). Devolve true se mudou algo.
  function iconsSync(save, extra, quiet) {
    if (!save) return false;
    let changed = false;
    if (+save.iconsV === 1 && !save.iconsAnn) quiet = true;
    if (!save.iconsAnn || typeof save.iconsAnn !== 'object') { save.iconsAnn = {}; changed = true; }
    if (!save.iconsOpen || typeof save.iconsOpen !== 'object') { save.iconsOpen = {}; changed = true; }
    const v = +save.iconsV;
    if (v !== 1 && v !== 2) { save.iconsV = iconVer(save); if (save.iconsV === 1) quiet = true; changed = true; }
    for (const id of ICON_IDS) {
      if (!iconVisible(save, id) && ((extra && extra[id]) || iconException(save, id))) {
        save.iconsOpen[id] = 1; if (!save.iconsAnn[id]) save.iconsAnn[id] = 2; changed = true;
      }
      if (quiet && !save.iconsAnn[id] && iconVisible(save, id)) { save.iconsAnn[id] = 2; changed = true; }
    }
    return changed;
  }
  // Antes de juntar dois saves, cada lado diz sozinho o que já tinha. Lado sem progresso não opina.
  function iconSide(s) {
    const c = Object.assign({}, s, { iconsAnn: Object.assign({}, s.iconsAnn), iconsOpen: Object.assign({}, s.iconsOpen) });
    const blank = !iconPlayed(c); iconsSync(c); return { c, blank };
  }
  function mergeIcons(out, a, b) {
    // dois saves sem marca (app antigo): segue sem marca. Marcar aqui faria a conta vazia de um app antigo virar "nova"
    if (a.iconsV == null && b.iconsV == null) return;
    const A = iconSide(a), B = iconSide(b), sides = A.blank && !B.blank ? [B] : B.blank && !A.blank ? [A] : [A, B];
    out.iconsV = sides.some((s) => s.c.iconsV === 1) ? 1 : 2;
    out.iconsAnn = {}; out.iconsOpen = {};
    for (const { c } of [A, B]) for (const id in c.iconsOpen) if (c.iconsOpen[id]) out.iconsOpen[id] = 1;
    for (const { c } of sides) {
      for (const id in c.iconsAnn) out.iconsAnn[id] = Math.max(+out.iconsAnn[id] || 0, +c.iconsAnn[id] || 0);
      for (const id of ICON_IDS) if (iconVisible(c, id) && !iconVisible(out, id)) out.iconsOpen[id] = 1; // ninguém perde ícone
    }
  }

  // convite k do Celeiro só existe se a fase dele já foi vencida e está no jogo. ULTIMO_CELEIRO sobe junto quando entrarem fases novas
  const ULTIMO_CELEIRO = 10, faseCeleiro = (k) => (k ? Math.ceil(23 + 7.5 * (k - 2)) : 9);
  const celeiroExiste = (chave, save) => { const m = /^celeiro:(0|[1-9]\d?)$/.exec(chave); return !!m && +m[1] <= ULTIMO_CELEIRO && Math.floor(+save.unlocked || 0) > faseCeleiro(+m[1]); };
  function ofertasPagas(out, older, newer) {
    const a = older.areaProgress || {}, b = newer.areaProgress || {}; let n = 0;
    for (const k in a) if (celeiroExiste(k, out) && +a[k] >= 2 && !(+b[k] >= 2)) n += 50;
    if (older.balam && +older.balam.salvo > 0 && !(newer.balam && +newer.balam.salvo > 0)) n += 50; // Resgate do Balam: a mesma falha
    if (n) out.coins = Math.max(0, Math.floor(+out.coins || 0)) + n;
  }
  function limpaCeleiro(out) { // marca inventada não fica guardada
    for (const k in out.areaProgress || {}) if (/^celeiro/.test(k)) { if (celeiroExiste(k, out)) out.areaProgress[k] = Math.max(0, Math.min(2, Math.floor(+out.areaProgress[k] || 0))); else delete out.areaProgress[k]; }
  }
  function mergeSaves(a, b, semMoedas) {
    if (!a) return b; if (!b) return a;
    [a, b] = sameEra(a, b);
    const newer = (b.savedAt || 0) >= (a.savedAt || 0) ? b : a, older = newer === b ? a : b;
    const out = Object.assign({}, older, newer);
    if (a.homeTourStep || b.homeTourStep) out.homeTourStep = Math.max(+a.homeTourStep || 0, +b.homeTourStep || 0);
    if (a.homeLesson || b.homeLesson) out.homeLesson = Math.max(+a.homeLesson || 0, +b.homeLesson || 0);
    if (a.resetSeen || b.resetSeen) out.resetSeen = 1;
    if (a.resetNotice || b.resetNotice) out.resetNotice = 1;
    const maxMap = (k) => { const m = Object.assign({}, older[k]); for (const i in newer[k] || {}) m[i] = Math.max(+m[i] || 0, +newer[k][i] || 0); out[k] = m; };
    ['stars', 'best', 'hardBest', 'seals', 'relicsPaid', 'chalBought', 'areaProgress'].forEach((k) => { if (older[k] || newer[k]) maxMap(k); });
    walletMarks(out, newer);
    ['unlocked', 'peak', 'era', 'wins', 'altarPaid', 'expBest', 'rushBest', 'fogShown', 'tutorialDone', 'feedbackRewarded', 'beetleTut', 'introSeen', 'cena'].forEach((k) => { if (older[k] != null || newer[k] != null) out[k] = Math.max(+older[k] || 0, +newer[k] || 0); });
    out.owned = [...new Set([...(older.owned || []), ...(newer.owned || [])])];
    if (a.gemChoice || b.gemChoice) out.gemChoice = Math.max(+a.gemChoice || 0, +b.gemChoice || 0);
    if (older.skins || newer.skins) out.skins = Object.assign({}, older.skins, newer.skins);
    if (older.iapDone || newer.iapDone) out.iapDone = Object.assign({}, older.iapDone, newer.iapDone);
    mergeWallet(out, older, newer);
    if (older.dconv || newer.dconv) out.dconv = 1;
    if (older.missions || newer.missions) out.missions = mergeMissions(older.missions, newer.missions);
    if (older.curseWeek && (!newer.curseWeek || String(older.curseWeek) > String(newer.curseWeek))) out.curseWeek = older.curseWeek;
    if (older.noAds || newer.noAds) { // soma as compras dos dois lados; estorno (0) vale mais que 1
      const m = Object.assign({}, older.noAds);
      for (const k in newer.noAds || {}) m[k] = m[k] === 0 ? 0 : newer.noAds[k] === 0 ? 0 : 1;
      out.noAds = m;
    }
    if (older.adsRule || newer.adsRule) { out.adsRule = Math.max(+older.adsRule || 0, +newer.adsRule || 0); out.adsLegacy = Math.max(legacyBuyer(older), legacyBuyer(newer)); }
    // presente de boas-vindas: moedas e itens vêm do save mais recente; se ele não tinha recebido e o outro sim, o presente vai junto (nunca duas vezes)
    if (!semMoedas) ofertasPagas(out, older, newer);
    limpaCeleiro(out);
    if (older.welcome && !newer.welcome) { addWelcomeGift(out); out.welcome = older.welcome; }
    ['fbTip', 'fbPrompted', 'matches'].forEach((k) => { if (older[k] != null || newer[k] != null) out[k] = Math.max(+older[k] || 0, +newer[k] || 0); });
    if (older.adSince != null || newer.adSince != null) { // o começo mais antigo vale; 0 (veterano) ganha de qualquer data
      const all = [older.adSince, newer.adSince].filter((v) => v != null).map((v) => +v || 0);
      out.adSince = Math.min(...all);
    }
    if (older.adCoins && newer.adCoins) { // limite diário de anúncios por moedas vale para a conta, não por aparelho
      const a = older.adCoins, b = newer.adCoins;
      out.adCoins = String(a.day) === String(b.day) ? { day: b.day, n: Math.max(+a.n || 0, +b.n || 0) } : String(a.day) > String(b.day) ? a : b;
    } else if (older.adCoins && !newer.adCoins) out.adCoins = older.adCoins;
    if (older.prizeSeen && (!newer.prizeSeen || String(older.prizeSeen) > String(newer.prizeSeen))) out.prizeSeen = older.prizeSeen;
    if (older.daily && newer.daily) out.daily = (+older.daily.date || 0) > (+newer.daily.date || 0) ? older.daily : newer.daily;
    if (older.dailyReward && newer.dailyReward) out.dailyReward = (+older.dailyReward.last || 0) > (+newer.dailyReward.last || 0) ? older.dailyReward : newer.dailyReward;
    if (older.ticket || newer.ticket) out.ticket = mergeTicket(older.ticket, newer.ticket);
    if (older.energiaInfinitaEventos || newer.energiaInfinitaEventos || older.energiaInfinitaAte || newer.energiaInfinitaAte) {
      const events = {};
      for (const src of [older.energiaInfinitaEventos, newer.energiaInfinitaEventos]) {
        for (const [id, e] of Object.entries(src || {})) {
          if (!/^[a-zA-Z0-9:_-]{1,120}$/.test(id) || !e || ![15, 30, 60, 180, 1440].includes(e.minutos)) continue;
          const prev = events[id], inicio = Math.max(0, +e.inicio || (+e.ate ? +e.ate - e.minutos * 60000 : 0));
          if (!prev || (!prev.inicio && inicio) || (prev.inicio && inicio && inicio < prev.inicio)) events[id] = { minutos: e.minutos, inicio, ate: Math.max(0, +e.ate || 0) };
        }
      }
      const ativos = Object.entries(events).filter(([, e]) => e.inicio > 0);
      ativos.sort((a, b) => (a[1].inicio - b[1].inicio) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      let ate = 0;
      for (const [, e] of ativos) { e.ate = Math.max(ate, e.inicio) + e.minutos * 60000; ate = e.ate; }
      out.energiaInfinitaEventos = events;
      const legado = (s) => Object.keys(s.energiaInfinitaEventos || {}).length ? 0 : (+s.energiaInfinitaAte || 0);
      out.energiaInfinitaAte = Math.max(ate, legado(older), legado(newer));
    }
    if (older.oncaPrize || newer.oncaPrize) out.oncaPrize = 1;
    if (older.balam || newer.balam) { const a = older.balam || {}, b = newer.balam || {}; out.balam = { salvo: Math.max(+a.salvo || 0, +b.salvo || 0), visto: a.visto || b.visto ? 1 : 0 }; }
    if (older.colheita || newer.colheita) {
      const ca = older.colheita, cb = newer.colheita;
      if (ca && cb) out.colheita = ((+ca.rev || 0) > (+cb.rev || 0) || ((+ca.rev || 0) === (+cb.rev || 0) && (+ca.updatedAt || 0) > (+cb.updatedAt || 0))) ? ca : cb;
      else out.colheita = cb || ca;
      if (ca && cb) out.colheita = keepLand(out.colheita, out.colheita === ca ? cb : ca);
    }
    if (older.santuario || newer.santuario) { // Santuário (bichos e ovos): vale a versão mais mexida; ovos de chefe já ganhos nunca se perdem
      const sa = older.santuario, sb = newer.santuario;
      if (sa && sb) out.santuario = ((+sa.rev || 0) > (+sb.rev || 0) || ((+sa.rev || 0) === (+sb.rev || 0) && (+sa.updatedAt || 0) > (+sb.updatedAt || 0))) ? sa : sb;
      else out.santuario = sb || sa;
      if (out.oncaPrize) {
        // Quando dois aparelhos salvam a mesma geração, preserva o progresso da Onça.
        const current = out.santuario.pets?.onca;
        const other = (out.santuario === sa ? sb : sa)?.pets?.onca;
        const sameGeneration = current && other && (+current.gen || 1) === (+other.gen || 1);
        const otherGrewMore = sameGeneration && (
          (+other.evo || 1) > (+current.evo || 1) ||
          ((+other.evo || 1) === (+current.evo || 1) && (+other.xp || 0) > (+current.xp || 0))
        );
        if (other && (!current || otherGrewMore)) {
          out.santuario = { ...out.santuario, pets: { ...out.santuario.pets, onca: other } };
        }
      }
      mergeReleases(out, older, newer);
    }
    if (newer.avatar == null && older.avatar != null) out.avatar = older.avatar;
    if (out.avatar != null && out.avatar !== '' && !/^(classic|obsidian|gold|temple|solar):[0-5]$/.test(String(out.avatar))) out.avatar = '';
    const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const int = v => Math.max(0, Math.floor(+v || 0));
    out.v3NewSeen = Object.assign({}, older.v3NewSeen, newer.v3NewSeen);
    const races = [older.corrida, newer.corrida].filter(obj);
    if (races.length) {
      const latest = races.reduce((x,y) => y.startedAt >= x.startedAt ? y : x);
      const same = races.filter(r => r.day === latest.day && r.stage === latest.stage);
      out.corrida = Object.assign({}, latest, {
        claimed: same.some(r => r.claimed),
        myFlames: Math.max(...same.map(r => int(r.myFlames))),
        eliteUnlockedDay: same.map(r => r.eliteUnlockedDay || '').sort().pop()
      });
    }
    const albums = [older.colecao, newer.colecao].filter(obj);
    if (albums.length) {
      const col = albums.reduce((x,y) => y.season >= x.season ? y : x);
      const cards = {}, setClaimed = {};
      for (const a of albums) if (a.season === col.season) {
        for (const [k,n] of Object.entries(a.cards || {})) cards[k] = Math.max(cards[k] || 0,int(n));
        Object.assign(setClaimed,a.setClaimed);
      }
      out.colecao = Object.assign({}, col, { cards, setClaimed,
        grandClaimed: albums.some(a => a.season === col.season && a.grandClaimed),
        grandWins: Math.max(...albums.map(a => int(a.grandWins))) });
    }
    if (older.blueWins || newer.blueWins || older.restaurar || newer.restaurar || older.blue || newer.blue || older.blueFloor || newer.blueFloor) mergeBlue(out, older, newer);
    mergeIcons(out, a, b);
    return out;
  }

  // 30/11: LOGIN. Um aparelho zerado que gravava algo antes de entrar virava o "save mais recente" e trocava as moedas e os
  // itens da conta, também na nuvem. owner diz de quem é o save do aparelho: 'same' = já é desta conta; 'other' = de outra
  // conta; '' = convidado ou desconhecido. Quando não é desta conta e ela já tem progresso:
  //   - progresso, estrelas, skins compradas e compras com dinheiro somam como sempre;
  //   - moedas, itens, diamantes, skins em uso, recompensa diária e missões são os DA CONTA;
  //   - exceção: convidado que passou da fase 10 ou comprou com dinheiro, ou que está à frente da conta: moedas, itens,
  //     energia e diamantes ficam com o MAIOR dos dois lados (nunca a soma);
  //   - diamantes comprados sem conta e ainda não gastos entram junto.
  // O resultado sai marcado como o mais recente, para o servidor (que usa mergeSaves) guardar o mesmo.
  const GUEST_KEEP_UNLOCKED = 11; // passou da fase 10, a mesma do convite de login
  const whole = (v) => Math.max(0, Math.floor(+v || 0));
  const serverEntry = (k) => k.indexOf('mp:') === 0 || k.indexOf('wk:') === 0;
  const paidWithMoney = (s) => Object.keys(s.iapDone || {}).some((k) => !serverEntry(k)) || Object.values(s.noAds || {}).some((v) => v === 1);
  function celeiroMarcas(out, account, device) { // sem `device`: as moedas do aparelho foram descartadas, valem só as marcas da conta
    const m = out.areaProgress, a = account.areaProgress || {}, d = (device && device.areaProgress) || {}; if (!m) return;
    for (const k in m) if (/^celeiro:/.test(k)) { m[k] = Math.max(+a[k] || 0, +d[k] || 0); if (!m[k]) delete m[k]; }
    limpaCeleiro(out);
  }
  function loginMerge(device, account, owner, now) {
    if (!account) return device; // conta nova: o progresso do aparelho vai inteiro para ela
    if (!device || owner === 'same') return mergeSaves(device, account);
    [device, account] = sameEra(device, account);
    const at = Math.max(now || Date.now(), (+account.savedAt || 0) + 1, (+device.savedAt || 0) + 1);
    const guest = owner !== 'other';
    const real = guest && (Math.max(+device.unlocked || 1, +device.peak || 0) >= GUEST_KEEP_UNLOCKED || paidWithMoney(device));
    const keepAccount = !guest || (!real && (+account.unlocked || 1) >= (+device.unlocked || 1));
    let side = device;
    const mineRel = (device.santuario && device.santuario.rel) || {}, accRel = (account.santuario && account.santuario.rel) || {};
    if (keepAccount && Object.keys(mineRel).some((k) => !accRel[k])) { // moedas do aparelho descartadas: as despedidas dele também
      side = Object.assign({}, device);
      if (account.santuario) delete side.santuario; // vale o Santuário da conta, com os bichos dela
      else side.santuario = Object.assign({}, device.santuario, { rel: {}, released: {}, gone: {} });
    }
    const out = mergeSaves(side, Object.assign({}, account, { savedAt: at }), true); // a conta entra como o save mais recente

    // O guia pertence à conta. Uma troca de titular não deve importar as etapas do anterior.
    if (owner === 'other') {
      out.gemChoice = +account.gemChoice || 0;
      for (const k of ['introSeen', 'homeLesson', 'homeTourStep', 'tutorialDone', 'resetSeen']) out[k] = +account[k] || 0;
      const acc = iconSide(account).c; // os ícones também são os da conta que entrou
      out.iconsV = acc.iconsV; out.iconsAnn = acc.iconsAnn; out.iconsOpen = acc.iconsOpen;
    }

    // diamantes: o saldo da conta mais o que o aparelho comprou sem conta e não gastou (nunca o saldo de outra conta)
    const mine = whole(device.diamonds) + whole(device.dconvN), accIap = account.iapDone || {};
    let bought = 0, wasLinked = false;
    for (const [k, e] of Object.entries(device.iapDone || {})) {
      if (serverEntry(k) || (e && e.seen)) {
        wasLinked = true; // esse saldo já pertenceu a uma conta
        // registro de diamantes de outra conta não fica no aparelho: nas próximas junções ele somaria de novo nesta
        if (!accIap[k] && e && typeof e === 'object') delete out.iapDone[k];
      } else if (e && typeof e === 'object' && !e.r && !accIap[k]) bought += whole(e.d);
    }
    out.diamonds = whole(account.diamonds) + Math.min(bought, mine);

    if (keepAccount) {
      walletMarks(out, account);
      // o que foi resgatado no aparelho foi descartado junto com as moedas: vale o estado da conta (nada é pago duas vezes)
      out.dailyReward = Object.assign({}, account.dailyReward || { day: 0, last: 0, streak: 0 });
      out.missions = account.missions || null;
      if (account.ticket) out.ticket = Object.assign({}, account.ticket); else delete out.ticket;
      if (account.energiaInfinitaEventos) out.energiaInfinitaEventos = Object.assign({}, account.energiaInfinitaEventos); else delete out.energiaInfinitaEventos;
      if (account.energiaInfinitaAte) out.energiaInfinitaAte = account.energiaInfinitaAte; else delete out.energiaInfinitaAte;
      if (account.oncaPrize) out.oncaPrize = 1; else delete out.oncaPrize;
      if (account.balam) out.balam = Object.assign({}, account.balam); else delete out.balam;
      celeiroMarcas(out, account);
    } else {
      if (account.coins != null || device.coins != null) out.coins = Math.max(whole(out.coins), whole(device.coins));
      walletMarks(out, whole(device.coins) > whole(account.coins) ? device : account);
      if (out.balam) out.balam.salvo = Math.max(+((account.balam || {}).salvo) || 0, whole(device.coins) > whole(account.coins) ? +((device.balam || {}).salvo) || 0 : 0);
      if (whole(device.coins) > whole(account.coins)) celeiroMarcas(out, account, device); else { celeiroMarcas(out, account); for (const k in device.areaProgress || {}) if (/^celeiro:/.test(k) && +device.areaProgress[k] > 0 && celeiroExiste(k, out)) out.areaProgress[k] = Math.max(+out.areaProgress[k] || 0, 1); } // moedas da conta: o que o aparelho ganhou volta a valer prêmio
      const items = Object.assign({}, out.items);
      for (const k in device.items || {}) items[k] = Math.max(whole(items[k]), whole(device.items[k]));
      out.items = items;
      if (device.energy && (!out.energy || whole(device.energy.n) > whole(out.energy.n))) out.energy = Object.assign({}, device.energy);
      if (!wasLinked) out.diamonds = Math.max(out.diamonds, whole(device.diamonds));
      // missão já resgatada em qualquer um dos lados (no mesmo dia ou semana) continua resgatada
      for (const side of ['d', 'w']) {
        const kept = out.missions && out.missions[side];
        for (const m of [device.missions && device.missions[side], account.missions && account.missions[side]]) {
          if (kept && m && String(m.key) === String(kept.key)) out.missions = Object.assign({}, out.missions, { [side]: Object.assign({}, out.missions[side], { c: Object.assign({}, out.missions[side].c, m.c) }) });
        }
      }
    }
    out.savedAt = at;
    return out;
  }

  // ---------- Ticket Aventura: cartão de 7 carimbos; 1 por dia em que a pessoa entra. Perder dia só pausa ----------
  // Dois cartões se revezam. Dia 7: conjunto de joias exclusivo (quem já tem leva diamantes). Mesma tabela no app e no servidor.
  const TICKET_DAYS = 7;
  const TICKET_CARDS = [
    [{ coins: 60 }, { water: 5 }, { items: { dyn: 1, seal: 1, hammer: 1 }, mark: 1 }, { food: { abobora: 5 } },
      { diamonds: 5, food: { banana: 4, melancia: 4 }, mark: 1 }, { energy: 5, energyCoins: 100 }, { jewelSet: 'ticket1', diamonds: 25, dupeDiamonds: 60, mark: 1 }],
    [{ coins: 100 }, { food: { cenoura: 5, milho: 5 } }, { items: { orb: 1, moves: 1 }, mark: 1 }, { water: 8 },
      { egg: 'felinos', eggDiamonds: 30, mark: 1 }, { coins: 150 }, { jewelSet: 'ticket2', diamonds: 25, dupeDiamonds: 60, mark: 1 }],
  ];
  const ticketPrizes = (card) => TICKET_CARDS[Math.max(0, Math.floor(+card || 0)) % TICKET_CARDS.length];
  const ticketKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const ticketTotal = (t) => (t ? Math.max(0, Math.floor(+t.card || 0)) * TICKET_DAYS + Math.max(0, Math.min(TICKET_DAYS, Math.floor(+t.n || 0))) : 0);
  // o máximo de diamantes que aquele carimbo pode dar (é o que o servidor aceita)
  const ticketDiamonds = (day, card) => { const p = ticketPrizes(card)[day - 1] || {}; return Math.max(p.diamonds || 0, p.dupeDiamonds || 0) + (p.eggDiamonds || 0); };
  function ticketState(save, now) {
    const d = new Date(now), today = ticketKey(d);
    d.setDate(d.getDate() - 1);
    const yest = ticketKey(d), t = save.ticket || { card: 0, n: 0, last: 0 };
    // 05/12: só o próprio ticket diz se o carimbo de hoje já saiu. A data da recompensa diária antiga (que pode vir da nuvem,
    // de um app antigo) travava o primeiro carimbo com "já recebido" sem nada ter sido carimbado
    const due = today > (+t.last || 0); // relógio voltado não dá carimbo de novo
    const full = t.n >= TICKET_DAYS;
    const card = (+t.card || 0) + (due && full ? 1 : 0), n = due && full ? 0 : +t.n || 0;
    return { due, card, day: due ? n + 1 : n || 1, stamps: n, paused: due && n > 0 && t.last < yest, today };
  }
  function ticketStamp(save, now) {
    const st = ticketState(save, now);
    if (!st.due) return null;
    const prize = Object.assign({}, ticketPrizes(st.card)[st.day - 1]), coinsBefore = +save.coins || 0, diamondsBefore = +save.diamonds || 0;
    save.ticket = { card: st.card, n: st.day, last: st.today };
    if (prize.jewelSet) {
      const id = 'gem.' + prize.jewelSet, owned = save.owned || [];
      if (owned.includes(id)) { prize.dupe = 1; prize.diamonds = prize.dupeDiamonds; } else save.owned = owned.concat(id);
    }
    if (prize.coins) save.coins = coinsBefore + prize.coins;
    // diamantes viraram moedas (a tabela TICKET_CARDS continua igual por causa do app antigo)
    if (prize.diamonds) save.coins = (+save.coins || 0) + prize.diamonds * DIAMOND_RATE;
    if (prize.items) { save.items = Object.assign({}, save.items); for (const k in prize.items) save.items[k] = (+save.items[k] || 0) + prize.items[k]; }
    return { day: st.day, card: st.card, prize, coinsBefore, diamondsBefore };
  }
  // dois aparelhos: vale o cartão mais adiantado, com a data mais nova (nunca dois carimbos no mesmo dia)
  function mergeTicket(a, b) {
    if (!a || !b) return a || b;
    const hi = ticketTotal(a) >= ticketTotal(b) ? a : b;
    return { card: hi.card, n: hi.n, last: Math.max(+a.last || 0, +b.last || 0) };
  }

  const api = {
    ICON_SHOP_AT, ICON_AT, ICON_AT_OLD, ICON_IDS, iconPhase, iconVer, iconVisible, iconsSync,
    DIAMOND_RATE, convertDiamonds, blueWin, ERA, resetProgress, TICKET_DAYS, TICKET_CARDS, ticketPrizes, ticketState, ticketStamp, ticketTotal, ticketDiamonds, mergeTicket,
    mergeSaves, mergeBlue, blueFloor, floorValue, loginMerge, settleRemoved, rescueLevel, rescueState, rescueInfo, rescuePower, monteRoute, monteRegion, monteTap, monteBest, monteLeft, monteUseful, celeiroBest, celeiroLado, celeiroAlturas, celeiroFalta, celeiroTempo, prizePending,adsQuiet, hasNoAds, legacyBuyer, WELCOME, welcomeDue, claimWelcome, SCORE, GEM_NAMES, rand, createState, cloneState, findGroups, groupSpecial, applyHits, gravity, gravityStep,
    collectArtifacts, collectPebbles, doSwap, activateSpecial, swapIsValid, resolve, runAll, allMoves, findMove, goalMove, goalSearch, shuffle, tamborShuffle, chuvaTargets, treasureRush,
    BATTLE_HP, colunasPorAlvo, battleTarget, battleHit, battleResponse, battleAdvanceField, battleRemaining, battleClearHits,
    isWon, goalDone, sandLeft, darkLeft, stars, colorAt, inside, swappable, isSpecial, flooded, isExit, bossPos, bossCells, countKind, countCocoons,
    specialArea, matchThrough, beetleTarget, BEETLE_FLY,
  };
  root.LR = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

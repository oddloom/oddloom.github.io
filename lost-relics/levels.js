// Mundo 1 Amazônia (1-21) · 2 Selva Esmeralda (22-42) · 3 Cenote (43-57) · 4 Vale Dourado (58-86).
// Pra ajustar a dificuldade, mude só os números daqui (moves, target, stars).
// Joias: 0 rubi · 1 esmeralda · 2 safira · 3 topázio · 4 ametista · 5 diamante
// Layout: . joia  x sem casa  s/S areia 1/2  r/R/T rocha 1/2/3  v cipó  w/W cipó sobre areia 1/2  a baú
// tut: tutorial mostrado antes da fase (chave em i18n)
// 02/11: portals [[deX, deY, paraX, paraY]] · river [{ row, dir }] · storm { every, n, cap } · cavein { every, n, cap } · thief N (ladrão sobe a cada N jogadas) · puzzle + fixedSeed
  // layout novo: g/G portão (G com areia) · p placa · k barril · c joia maldita. Metas: ritual, plate, light, cart. Campos: flood, dark, mirror, spin, cart, skullSpawn, phase2
(function (root) {
  const FULL = ['........', '........', '........', '........', '........', '........', '........', '........'];
  const LEVELS = [
    // ---- Mundo 1 = AMAZÔNIA (18/10, pedido dele): fases 1-21, introdutórias, com todos os tutoriais e os bichos da floresta ----
    // (jiboia, sapo e aranha). As fases que eram 1-51 andaram +15 (save.v3 no game.js migra o progresso).
    { /*1*/ fundo: 'selva',  moves: 15, colors: 5, goals: [{ type: 'score', target: 1500 }], tut: 'swap', layout: FULL,
      // lote 1 (Moa, 18/12): só a TROCA, meta de juntar joias (sem meta de pontos). Difícil e Worker seguem a base.
      campaign: { noSquare: true, moves: 18, stars: [5500, 19000, 31000], goals: [{ type: 'collect', color: 0, target: 24 }] } },
    { /*2*/ fundo: 'selva',  moves: 18, colors: 5, goals: [{ type: 'collect', color: 0, target: 25 }], tut: 'collect', layout: FULL,
      // lote 1: a FLECHA logo depois da troca, num tabuleiro de cantos cortados
      campaign: { noSquare: true, moves: 16, stars: [4500, 14000, 19500], tut: 'line', goals: [{ type: 'collect', color: 3, target: 16 }], layout: [
        'xx....xx', 'x......x', '........', '........', '........', '........', 'x......x', 'xx....xx'] } },
    { /*3*/ fundo: 'cenote',  moves: 14, colors: 5, goals: [{ type: 'score', target: 5000 }], tut: 'line', layout: FULL,
      // lote 1: PRÁTICA sem dica (crítica 18/12): nada novo, treina troca + flecha antes da areia
      campaign: { noSquare: true, moves: 18, stars: [4500, 13000, 19500], tut: null, goals: [{ type: 'collect', color: 1, target: 24 }, { type: 'make', special: 'line', target: 2 }], layout: [
        '........', '........', '..x..x..', '........', '........', '..x..x..', '........', '........'] } },
    { /*4*/ fundo: 'selva',  moves: 15, colors: 5, goals: [{ type: 'sand' }], tut: 'sand', layout: [
      '........', '........', '........', '...ss...', '..ssss..', '...ss...', '........', '........'],
      // lote 1: AREIA de uma camada, faixa no meio
      campaign: { noSquare: true, moves: 16, stars: [4500, 18500, 30500], layout: [
        '........', '........', '.ssssss.', '.ssssss.', '.ssssss.', '........', '........', '........'] } },
    { /*5*/ fundo: 'cenote',  moves: 18, colors: 5, goals: [{ type: 'sand' }], tut: 'barrel', layout: [
      '........', '.ss..ss.', '.ss..ss.', '........', '........', '.ss..ss.', '.ss..ss.', '........'],
      // lote 1: PRÁTICA da areia sem dica (o Selo foi adiado pela crítica de 18/12)
      campaign: { noSquare: true, moves: 18, stars: [5500, 18000, 26500], tut: null, goals: [{ type: 'sand' }], layout: [
        '........', '.ss..ss.', '.ss..ss.', '..s..s..', '..s..s..', '.ss..ss.', '.ss..ss.', '........'] } },
    // fase 6: desafio introdutório de rubis (a onça foi removida)
    { /*6*/ fundo: 'floresta_nuvens',  moves: 16, colors: 5, goals: [{ type: 'collect', color: 0, target: 22 }], layout: FULL },
    { /*7*/ fundo: 'cenote',  moves: 16, colors: 5, goals: [{ type: 'artifact', target: 1 }], artifacts: 1, artifactMax: 1, tut: 'artifact', layout: [
      '....a...', '........', '........', '........', '........', '........', '........', '........'] },
    { /*8*/ fundo: 'templo_sol',  moves: 18, colors: 5, goals: [{ type: 'vine', target: 8 }], tut: 'vine', layout: [
      '........', '........', '..v..v..', '...vv...', '...vv...', '..v..v..', '........', '........'] },
    { /*9*/ fundo: 'floresta_nuvens',  moves: 14, colors: 5, goals: [{ type: 'rock', target: 7 }], tut: 'rock', layout: [
      '........', '........', '........', '........', '........', 'r.rr.rr.', '.r....r.', '........'] },
    // fase 10 = JIBOIA na margem do rio (areia)
    { /*10*/ fundo: 'templo_sol',  moves: 10, colors: 5, goals: [{ type: 'boss', target: 1 }, { type: 'sand' }], bossKind: 'boa', bossHp: 4, tut: 'boa', layout: [
      '........', '........', '........', '..ssss..', '..ssss..', '........', '........', '........'] },
    { /*11*/ fundo: 'selva',  moves: 16, colors: 5, goals: [{ type: 'score', target: 9000 }], tut: 'idol', layout: FULL },
    { /*12*/ fundo: 'lagoa_lua',  moves: 20, colors: 6, goals: [{ type: 'collect', color: 5, target: 20 }], tut: 'diamond', layout: FULL },
    // fase 13 = SAPO venenoso nas vitórias-régias
    { /*13*/ fundo: 'cenote',  moves: 12, colors: 6, goals: [{ type: 'boss', target: 1 }], bossKind: 'frog', bossHp: 3, tut: 'frog', layout: [
      'xx....xx', 'x......x', '........', '........', '........', '........', 'x......x', 'xx....xx'] },
    { /*14*/ fundo: 'floresta_nuvens',  moves: 28, colors: 6, goals: [{ type: 'sand' }, { type: 'vine', target: 4 }], layout: [
      '........', '........', '.vssssv.', '..s..s..', '..s..s..', '.vssssv.', '........', '........'] },
    // ---- fases 15-20 (18/10, pedido dele): 1 fase por tronco da trilha (a pintura tem 21). Só mecânicas que a Amazônia já ensinou. ----
    { /*15*/ fundo: 'templo_sol',  moves: 22, colors: 6, goals: [{ type: 'collect', color: 3, target: 28 }], layout: FULL },
    { /*16*/ fundo: 'selva',  moves: 14, colors: 5, goals: [{ type: 'rock', target: 9 }], layout: [
      '........', '........', '........', '........', 'r.rr.rr.', '.r.rr.r.', '........', '........'] },
    { /*17*/ fundo: 'lagoa_lua',  moves: 14, colors: 5, goals: [{ type: 'artifact', target: 2 }], artifacts: 2, artifactMax: 1, layout: [
      '....a...', '........', '........', '........', '........', '........', '........', '........'] },
    { /*18*/ fundo: 'floresta_nuvens',  moves: 32, colors: 6, goals: [{ type: 'vine', target: 10 }], layout: [
      '........', '........', '.v....v.', '..v..v..', '...vv...', '..v..v..', '.v....v.', '........'] },
    { /*19*/ fundo: 'templo_sol',  moves: 16, colors: 5, goals: [{ type: 'score', target: 12000 }], layout: FULL },
    // fase 20 = ARANHA-TECELÃ (18/10): casulos com contagem; quebrar o casulo antes de zerar ou perde 2 movimentos
    { /*20*/ fundo: 'lagoa_lua',  weak: true, moves: 29, colors: 6, goals: [{ type: 'boss', target: 1 }], bossKind: 'spider', bossHp: 4, tut: 'spider', layout: FULL },
    // fase 21 = chefe final da Amazônia: a aranha volta entre as pedras da trilha
    { /*21*/ fundo: 'templo_sol',  weak: true, moves: 24, colors: 5, goals: [{ type: 'boss', target: 1 }], bossKind: 'spider', bossHp: 5, boss: true, tut: 'spider', layout: [
      'r......r', '........', '........', '........', '........', '........', '........', 'r..rr..r'] },
    // ---- Mundo 2 = Selva Esmeralda (eram as fases 1-21) ----
    { /*22*/ fundo: 'cenote',  moves: 15, colors: 5, goals: [{ type: 'score', target: 2000 }], layout: FULL },
    { /*23*/ fundo: 'floresta_nuvens',  moves: 18, colors: 5, goals: [{ type: 'collect', color: 0, target: 30 }], layout: FULL },
    { /*24*/ fundo: 'selva',  moves: 10, colors: 5, goals: [{ type: 'moss' }], tut: 'moss', layout: ['........', '........', '........', '...mm...', '...mm...', '........', '........', '........'] },
    { /*25*/ fundo: 'templo_sol',  moves: 15, colors: 5, goals: [{ type: 'sand' }], layout: [
      '........', '........', '........', '..ssss..', '..ssss..', '........', '........', '........'] },
    // fase 5 = 1º chefe (14/10, ideia dele): Escaravelho Dourado, 3 golpes. Antes era "35 esmeraldas + 35 safiras".
    // 3 escaravelhos x 3 vidas, 24 movimentos (pedido dele 14/10: com 1 escaravelho de 3 vidas ficou fácil e rápido).
    // Simulação (120 sementes, jogador médio): vence ~61%, quem vence leva ~10 jogadas (antes: 77% em 5 jogadas).
    // Com 2 vidas cada ainda morria em ~7 jogadas; só a própria joia valer golpe ficou impossível (<20%).
    { /*26*/ fundo: 'lagoa_lua',  weak: true, moves: 14, colors: 5, goals: [{ type: 'boss', target: 3 }], scarab: 3, scarabHp: 3, boss: true, tut: 'boss', layout: FULL },
    { /*27*/ fundo: 'lagoa_lua',  moves: 15, colors: 5, goals: [{ type: 'sand' }], tut: 'portal', portals: [[1, 2, 6, 4], [6, 2, 1, 4]], layout: ['........', '........', '........', '.xx..xx.', '.ss..ss.', '.ss..ss.', '.ss..ss.', '........'] },
    { /*28*/ fundo: 'cenote',  moves: 12, colors: 5, goals: [{ type: 'score', target: 8000 }], tut: 'bomb', bombTimer: 10, layout: ['........', '........', '..b..b..', '........', '........', '........', '........', '........'] },
    // fase 8 (15/10, pedido dele: escaravelhos também em fase comum): ENXAME, 4 escaravelhos de 1 vida + a meta de pontos.
    { /*29*/ fundo: 'templo_sol',  weak: true, moves: 15, colors: 5, goals: [{ type: 'boss', target: 4 }, { type: 'score', target: 9000 }], scarab: 4, scarabHp: 3, layout: FULL },
    { /*30*/ fundo: 'templo_sol',  moves: 14, colors: 5, goals: [{ type: 'artifact', target: 2 }], artifacts: 2, artifactMax: 1, tut: 'cavein', cavein: { every: 4, n: 2, cap: 10 }, layout: ['...a....', '........', '........', '........', '........', '........', '........', '........'] },
    { /*31*/ fundo: 'cenote',  moves: 10, colors: 5, goals: [{ type: 'artifact', target: 2 }], artifacts: 2, artifactMax: 1, tut: 'clock', clockSpawn: 0.08, clockMax: 2, layout: ['....a...', '........', '........', '........', '........', '........', '........', '........'] },
    // fase 32 = enxame real no lugar da antiga onça de jade
    { /*32*/ fundo: 'lagoa_lua',  weak: true, moves: 22, colors: 5, goals: [{ type: 'boss', target: 3 }], scarab: 3, scarabHp: 2, boss: true, tut: 'boss', layout: FULL },
    { /*33*/ fundo: 'selva',  moves: 10, colors: 5, goals: [{ type: 'make', special: 'line', target: 3 }], tut: 'make', layout: FULL },
    // fase 12 (15/10, ideia dele): JIBOIA. Monta numa joia (golpe = joia dela ou encostada, ela foge pra longe);
    // a cada 2 jogadas sem apanhar engole 1 joia encostada, que vira bolo de pedra. Antes: areia + 8 rochas.
    { /*34*/ fundo: 'templo_sol',  weak: true, moves: 14, colors: 5, goals: [{ type: 'boss', target: 1 }, { type: 'sand' }], bossKind: 'boa', bossHp: 4, layout: [
      '........', '........', 'r......r', 'rr....rr', '.ssssss.', '.ssssss.', 'rr....rr', 'r......r'] },
    { /*35*/ fundo: 'templo_sol',  moves: 3, colors: 5, puzzle: true, fixedSeed: 108, goals: [{ type: 'score', target: 3000 }], tut: 'puzzle', layout: FULL },
    { /*36*/ fundo: 'lagoa_lua',  moves: 35, colors: 6, goals: [{ type: 'vine', target: 10 }], portals: [[1, 2, 6, 4], [6, 2, 1, 4]], layout: ['........', '.v....v.', '..v..v..', '.xx..xx.', '..v..v..', '.v....v.', '..v..v..', '........'] },
    // fase 15 = 3º chefe (14/10): ÍDOLO DE PEDRA. Bloco 2x2 fixo no meio; combinação comum não faz nada,
    // só explosão de joia especial (Flecha, Selo, Orbe) machuca. Depois de cada golpe, escudo de runas por 1 jogada.
    { /*37*/ fundo: 'lagoa_lua',  moves: 16, colors: 5, goals: [{ type: 'boss', target: 1 }], bossKind: 'statue', bossHp: 3, statueAt: [3, 3], boss: true, tut: 'statue', layout: FULL },
    { /*38*/ fundo: 'templo_sol',  moves: 14, colors: 6, goals: [{ type: 'boss', target: 1 }], scarab: 1, scarabHp: 3, thief: 2, boss: true, tut: 'thief', layout: FULL },
    { /*39*/ fundo: 'selva',  moves: 34, colors: 5, goals: [{ type: 'make', special: 'nova', target: 1 }], tut: 'nova', layout: FULL,
      // Normal da trilha (Moa, 18/12): o Sol Ardente travava a fase; Difícil e Worker seguem com a meta acima
      campaign: { moves: 13, goals: [{ type: 'make', special: 'line', target: 4 }], tut: 'make', stars: [7000, 20000, 36000] } }, // 13 + 3 do nível fácil = 16 (medido: robô casual vence perto de 9 em 10); estrelas só do Normal, ajustadas para 16 jogadas (3 estrelas em 36.000)
    // fase 18 (15/10, ideia dele): MACACO. Monta numa joia (golpe = joia dele ou encostada, ele pula pra longe);
    // a cada 3 jogadas sem apanhar troca 2 joias de lugar perto dele. Antes: só 7.500 pontos.
    { /*40*/ fundo: 'lagoa_lua',  weak: true, moves: 31, colors: 6, goals: [{ type: 'boss', target: 1 }, { type: 'score', target: 7500 }], bossKind: 'frog', bossHp: 3, layout: [
      'xx....xx', 'x......x', '........', '........', '........', '........', 'x......x', 'xx....xx'] },
    { /*41*/ fundo: 'floresta_nuvens',  moves: 19, colors: 6, goals: [{ type: 'artifact', target: 2 }, { type: 'rock', target: 8 }], artifacts: 2, artifactMax: 1, layout: [
      '...a....', '........', '........', 'r.r..r.r', '.r.rr.r.', '........', '........', '........'] },
    // fase 20 = chefe final (14/10): KUKULKÁN, a serpente emplumada. Ocupa 2 joias vizinhas e rasteja 1 casa
    // a cada jogada em que não apanha. Golpe = quebrar uma das 2 joias dela (encostada não vale: ela já é grande);
    // ao apanhar, mergulha e reaparece longe. 5 vidas.
    { /*42*/ fundo: 'templo_sol',  phase2: { cavein: { every: 4, n: 2, cap: 8 } }, weak: true, moves: 36, colors: 6, goals: [{ type: 'boss', target: 1 }], bossKind: 'serpent', bossHp: 5, boss: true, tut: 'serpent', layout: [
      'r......r', '........', '........', '........', '........', '........', '........', 'r..rr..r'] },
    // ---- fases 21-35 (16/10): mecânicas adaptadas do Candy Crush ----
    { /*43*/ fundo: 'cenote',  moves: 10, colors: 5, goals: [{ type: 'score', target: 8000 }], tut: 'river', river: [{ row: 3, dir: 1 }, { row: 4, dir: -1 }], layout: FULL },
    { /*44*/ fundo: 'floresta_nuvens',  moves: 10, colors: 5, goals: [{ type: 'make', special: 'line', target: 3 }], river: [{ row: 2, dir: 1 }], layout: FULL },
    { /*45*/ fundo: 'lagoa_lua',  moves: 10, colors: 5, goals: [{ type: 'score', target: 8000 }], bombTimer: 10, river: [{ row: 5, dir: -1 }], layout: ['........', '........', '..b..b..', '........', '........', '........', '........', '........'] },
    { /*46*/ fundo: 'cenote',  moves: 16, colors: 5, goals: [{ type: 'ritual', order: [0, 2, 1], target: 9 }], tut: 'ritual', layout: FULL },
    // fase 47 = jiboia do musgo no lugar da antiga onça de jade
    { /*47*/ fundo: 'lagoa_lua',  weak: true, moves: 27, colors: 5, goals: [{ type: 'boss', target: 1 }], bossKind: 'boa', bossHp: 6, boss: true, tut: 'boa', layout: [
      'mm....mm', 'm......m', '........', '........', '........', '........', 'm......m', 'mm....mm'] },
    { /*48*/ fundo: 'selva',  moves: 12, colors: 5, goals: [{ type: 'sand' }], river: [{ row: 3, dir: 1 }, { row: 4, dir: -1 }], layout: ['........', '........', '..ssss..', 'ssssssss', 'ssssssss', '..ssss..', '........', '........'] },
    { /*49*/ fundo: 'cenote',  moves: 12, colors: 5, goals: [{ type: 'artifact', target: 2 }], artifacts: 2, artifactMax: 1, bombSpawn: 0.05, bombMax: 2, bombTimer: 9, clockSpawn: 0.08, clockMax: 2, layout: [
      '...a....', '........', '........', '........', '........', '........', '........', '........'] },
    { /*50*/ fundo: 'templo_sol',  moves: 3, colors: 5, puzzle: true, fixedSeed: 104, goals: [{ type: 'score', target: 3500 }], tut: 'puzzle', layout: FULL },
    { /*51*/ fundo: 'selva',  moves: 16, colors: 5, goals: [{ type: 'plate' }, { type: 'sand' }], tut: 'gate', layout: ['........', '..p..p..', '........', '.GG..GG.', '.GG..GG.', '........', '........', '........'] },
    // fase 30 = chefe: Ídolo de Pedra com 4 vidas e musgo crescendo em volta
    { /*52*/ fundo: 'templo_sol',  moves: 18, colors: 5, goals: [{ type: 'boss', target: 1 }], bossKind: 'statue', bossHp: 5, statueAt: [3, 3], boss: true, layout: [
      'm......m', '........', '........', '........', '........', '........', '........', 'm......m'] },
    { /*53*/ fundo: 'floresta_nuvens',  moves: 12, colors: 6, goals: [{ type: 'moss' }], river: [{ row: 3, dir: 1 }, { row: 4, dir: -1 }], layout: ['........', '.mm..mm.', '........', '........', '........', '........', '.mm..mm.', '........'] },
    { /*54*/ fundo: 'lagoa_lua',  moves: 10, colors: 6, goals: [{ type: 'boss', target: 1 }], bossKind: 'bat', bossHp: 3, boss: true, tut: 'bat', layout: FULL },
    { /*55*/ fundo: 'templo_sol',  moves: 10, colors: 5, goals: [{ type: 'collect', color: 2, target: 25 }], tut: 'flood', flood: { every: 4, max: 4 }, layout: FULL },
    { /*56*/ fundo: 'templo_sol',  weak: true, moves: 14, colors: 5, goals: [{ type: 'boss', target: 1 }, { type: 'sand' }], bossKind: 'boa', bossHp: 4, layout: [
      '........', '........', 'm......m', '.ssssss.', '.ssssss.', 'm......m', '........', '........'] },
    // fase 35 = chefe final do trecho: Kukulkán desperto (6 vidas), ídolos amaldiçoados caindo e musgo nos cantos
    { /*57*/ fundo: 'lagoa_lua',  phase2: { river: [{ row: 3, dir: 1 }, { row: 4, dir: -1 }] }, weak: true, moves: 34, colors: 6, goals: [{ type: 'boss', target: 1 }], bossKind: 'serpent', bossHp: 3, boss: true, bombSpawn: 0.04, bombMax: 1, bombTimer: 12, layout: [
      'm......m', '........', '........', '........', '........', '........', '........', 'mr.rr.rm'] },
    // ---- Mundo 4 (18/10): Vale das Pirâmides, fases 58-72. Escaravelhos (Egito), cobra (jiboia), ídolo; musgo, ídolo amaldiçoado, relógios e Sol Ardente ----
    { /*58*/ fundo: 'cenote',  moves: 24, colors: 5, goals: [{ type: 'sand' }], tut: 'storm', storm: { every: 3, n: 2, cap: 26 }, layout: ['........', '........', '.ssssss.', '.ssssss.', '.ssssss.', '.ssssss.', '........', '........'] },
    { /*59*/ fundo: 'floresta_nuvens',  moves: 22, colors: 6, goals: [{ type: 'collect', color: 3, target: 30 }], layout: FULL },
    { /*60*/ fundo: 'templo_sol',  moves: 15, colors: 6, goals: [{ type: 'rock', target: 12 }], cavein: { every: 5, n: 2, cap: 14 }, layout: ['........', '..RR.RR.', '........', '.R....R.', '.R....R.', '........', '..RR.RR.', '........'] },
    // fase 40 = chefe: ESCARAVELHOS REAIS, 4 de 2 vidas (o Egito é a casa deles)
    { /*61*/ fundo: 'templo_sol',  phase2: { spin: { every: 4 } }, weak: true, moves: 20, colors: 6, goals: [{ type: 'boss', target: 4 }], scarab: 4, scarabHp: 2, boss: true, layout: FULL },
    { /*62*/ fundo: 'floresta_nuvens',  moves: 10, colors: 5, goals: [{ type: 'light' }], tut: 'dark', dark: { torches: [[1, 1], [6, 1], [1, 6], [6, 6]] }, layout: FULL },
    { /*63*/ fundo: 'lagoa_lua',  moves: 24, colors: 6, goals: [{ type: 'artifact', target: 3 }], artifacts: 3, artifactMax: 1, bombSpawn: 0.04, bombMax: 1, bombTimer: 10, clockSpawn: 0.06, clockMax: 2, layout: [
      '...a....', '........', '........', '........', '........', '........', '........', '........'] },
    { /*64*/ fundo: 'cenote',  moves: 46, colors: 6, goals: [{ type: 'vine', target: 12 }, { type: 'sand' }], storm: { every: 5, n: 1, cap: 16 }, layout: ['........', '.v.ss.v.', '.v.ss.v.', '..vssv..', '..vssv..', '.v.ss.v.', '.v.ss.v.', '........'] },
    { /*65*/ fundo: 'templo_sol',  moves: 16, colors: 5, goals: [{ type: 'make', special: 'line', target: 3 }], tut: 'skull', skullSpawn: 0.12, skullMax: 3, layout: ['........', '..c..c..', '........', '........', '........', '........', '..c..c..', '........'] },
    // fase 45 = a COBRA DO DESERTO (a jiboia) numa fase de areia
    { /*66*/ fundo: 'lagoa_lua',  weak: true, moves: 15, colors: 5, goals: [{ type: 'boss', target: 1 }, { type: 'sand' }], bossKind: 'boa', bossHp: 5, layout: [
      '........', '........', '.ssssss.', '.ssssss.', '.ssssss.', '.ssssss.', '........', '........'] },
    { /*67*/ fundo: 'cenote',  moves: 29, colors: 6, goals: [{ type: 'score', target: 20000 }], tut: 'keg', layout: ['........', '.k....k.', '........', '...k.k..', '........', '.k....k.', '........', '........'] },
    { /*68*/ fundo: 'floresta_nuvens',  moves: 32, colors: 6, goals: [{ type: 'score', target: 15000 }], tut: 'mirror', mirror: true, layout: FULL },
    { /*69*/ fundo: 'selva',  moves: 28, colors: 5, goals: [{ type: 'cart' }], tut: 'cart', cart: { path: [[0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [7, 6], [7, 5], [7, 4], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4], [0, 4]] }, layout: FULL },
    { /*70*/ fundo: 'templo_sol',  moves: 3, colors: 6, puzzle: true, fixedSeed: 209, goals: [{ type: 'score', target: 3500 }], tut: 'puzzle', layout: FULL },
    // fase 50 = chefe: o ÍDOLO DA ESFINGE (ídolo de pedra com 4 vidas e musgo nos cantos)
    { /*71*/ fundo: 'templo_sol',  moves: 20, colors: 5, goals: [{ type: 'boss', target: 1 }], bossKind: 'statue', bossHp: 6, statueAt: [3, 3], boss: true, layout: [
      'm......m', '........', '........', '........', '........', '........', '........', 'm......m'] },
    // ---- fases 72-85 (18/10): 1 fase por disco de areia do Egito (são 29), só com mecânicas já ensinadas ----
    { /*72*/ fundo: 'lagoa_lua',  moves: 22, colors: 6, goals: [{ type: 'collect', color: 0, target: 32 }], tut: 'spin', spin: { every: 4 }, layout: FULL },
    { /*73*/ fundo: 'cenote',  moves: 46, colors: 6, goals: [{ type: 'sand' }, { type: 'moss' }], storm: { every: 5, n: 1, cap: 26 }, layout: ['m......m', '........', '.ssssss.', '.ssssss.', '.ssssss.', '.ssssss.', '........', 'm......m'] },
    { /*74*/ fundo: 'floresta_nuvens',  moves: 23, colors: 6, goals: [{ type: 'ritual', order: [3, 0, 4, 2], target: 12 }], skullSpawn: 0.08, skullMax: 2, layout: FULL },
    { /*75*/ fundo: 'templo_sol',  moves: 30, colors: 6, goals: [{ type: 'rock', target: 12 }], portals: [[1, 2, 6, 4], [6, 2, 1, 4]], layout: ['........', '.RR..RR.', '........', '.xx..xx.', '........', '........', 'rr.rr.rr', '.r....r.'] },
    { /*76*/ fundo: 'cenote',  moves: 38, colors: 5, goals: [{ type: 'make', special: 'nova', target: 1 }], clockSpawn: 0.06, clockMax: 2, layout: FULL,
      campaign: { moves: 26, goals: [{ type: 'make', special: 'barrel', target: 4 }], tut: 'barrel', stars: [11500, 36500, 50500] } }, // só do Normal: 6 em linha não sai numa troca simples (máx. 5); medido: robô que não vê a queda vence 9 em 10; estrelas pela regra do calibrar.js
    { /*77*/ fundo: 'lagoa_lua',  moves: 30, colors: 5, goals: [{ type: 'boss', target: 1 }, { type: 'sand' }], bossKind: 'mummy', bossHp: 4, boss: true, tut: 'mummy', layout: ['m......m', '........', '.ssssss.', '.ssssss.', '.ssssss.', '.ssssss.', '........', 'm......m'] },
    { /*78*/ fundo: 'selva',  moves: 44, colors: 6, goals: [{ type: 'vine', target: 12 }, { type: 'moss' }], flood: { every: 5, max: 3 }, layout: ['........', '.v.mm.v.', '.v.mm.v.', '..v..v..', '..v..v..', '.v.mm.v.', '.v.mm.v.', '........'] },
    { /*79*/ fundo: 'cenote',  moves: 29, colors: 6, goals: [{ type: 'artifact', target: 3 }], artifacts: 3, artifactMax: 1, bombSpawn: 0.04, bombMax: 1, bombTimer: 10, clockSpawn: 0.06, clockMax: 2, portals: [[1, 2, 6, 4], [6, 2, 1, 4]], layout: ['...a....', '........', '........', '.xx..xx.', '........', '........', '........', '........'] },
    { /*80*/ fundo: 'templo_sol',  moves: 14, colors: 6, goals: [{ type: 'boss', target: 2 }], scarab: 2, scarabHp: 2, thief: 2, boss: true, layout: FULL },
    { /*81*/ fundo: 'lagoa_lua',  moves: 32, colors: 6, goals: [{ type: 'plate' }, { type: 'collect', color: 4, target: 25 }], layout: ['........', '.p....p.', '........', '.gg..gg.', '.gg..gg.', '........', '..p..p..', '........'] },
    { /*82*/ fundo: 'cenote',  moves: 36, colors: 6, goals: [{ type: 'sand' }], bombTimer: 16, clockSpawn: 0.08, clockMax: 2, storm: { every: 5, n: 1, cap: 26 }, layout: ['........', '..b..b..', 'SS....SS', 'SSssssSS', '.ssssss.', '..ssss..', '........', '........'] },
    { /*83*/ fundo: 'floresta_nuvens',  moves: 30, colors: 6, goals: [{ type: 'light' }, { type: 'make', special: 'barrel', target: 2 }], dark: { torches: [[3, 3], [4, 4]] }, layout: FULL },
    { /*84*/ fundo: 'lagoa_lua',  moves: 20, colors: 5, goals: [{ type: 'boss', target: 1 }], bossKind: 'statue', bossHp: 7, statueAt: [3, 3], boss: true, layout: [
      'm......m', '........', '........', '........', '........', '........', '........', 'm......m'] },
    { /*85*/ fundo: 'templo_sol',  moves: 20, colors: 6, goals: [{ type: 'score', target: 26000 }], clockSpawn: 0.08, clockMax: 3, river: [{ row: 3, dir: 1 }, { row: 5, dir: -1 }], layout: FULL },
    // fase 51 = chefe final do Mundo 3: enxame real de 5 escaravelhos + meta de pontos, ídolos amaldiçoados caindo e relógios
    { /*86*/ fundo: 'templo_sol',  phase2: { storm: { every: 3, n: 2, cap: 14 } }, weak: true, moves: 14, colors: 6, goals: [{ type: 'boss', target: 5 }, { type: 'score', target: 15000 }], scarab: 5, scarabHp: 2, boss: true, bombSpawn: 0.03, bombMax: 1, bombTimer: 12, clockSpawn: 0.05, clockMax: 2, layout: [
      'm......m', '........', '........', '........', '........', '........', '........', 'm......m'] },
  ];
  // estrelas: [1, 2, 3] em pontos — calibradas pelo tools/simular.js (13/10/2026, 60 partidas por fase)
  // ganhar já dá 1 estrela; 2 = pontuação mediana de quem ganha; 3 = os 20% melhores
  const STARS = [
    // Amazônia (18/10): calibradas com tools/calibrar.js
    /*1*/[4000, 12500, 16500], /*2*/[7500, 22500, 27000], /*3*/[5500, 15500, 21500], /*4*/[5000, 15500, 25500], /*5*/[6500, 22000, 31500], /*6*/[8500, 31000, 50500], /*7*/[4500, 14500, 23000], /*8*/[6000, 18000, 24000], /*9*/[4500, 14500, 21500], /*10*/[4500, 16500, 25500], /*11*/[9000, 19500, 26000], /*12*/[4500, 13000, 16500], /*13*/[3000, 8000, 10500], /*14*/[6000, 18000, 21500], /*15*/[4500, 16500, 20000], /*16*/[3000, 12000, 17000], /*17*/[6500, 20000, 25000], /*18*/[6500, 19500, 24000], /*19*/[7000, 17500, 26500], /*20*/[8500, 20000, 26000], /*21*/[8000, 26500, 35000],
    // Selva Esmeralda (eram 1-21)
    /*22*/[4500, 12500, 18500], /*23*/[7000, 21000, 27500], /*24*/[3000, 9000, 13500], /*25*/[4500, 13500, 24500], /*26*/[6500, 40500, 67500], // fase 5 recalibrada pros 3 escaravelhos (14/10)
    /*27*/[4000, 18000, 22500], /*28*/[6000, 17500, 26500], /*29*/[10000, 31500, 48000], /*30*/[5000, 18000, 30000], /*31*/[5500, 18500, 33000], /*32*/[15500, 47000, 73000], // fase 9 = onça normal (18/10, recalibrar); fase 11 = onça de jade
    /*33*/[3500, 13500, 21500], /*34*/[8500, 34000, 44500], /*35*/[3000, 6000, 10000], /*36*/[6000, 17000, 21000], /*37*/[6500, 21000, 26000], // fase 15 = ídolo (14/10)
    /*38*/[4000, 9500, 12500], /*39*/[9000, 45000, 70000], /*40*/[5000, 20000, 22000], /*41*/[3000, 12000, 15500], /*42*/[12500, 30500, 36000], // fase 20 = serpente (14/10)
    // fases 21-35 (16/10, simulador 60 partidas): robô vence 78-100%, sobrando ~7-12 jogadas
    /*43*/[6500, 16500, 25000], /*44*/[3500, 14000, 23000], /*45*/[6500, 16500, 26000], /*46*/[6500, 16000, 22500], /*47*/[17000, 61500, 84500], // fase 25 = onça forte
    /*48*/[8000, 31000, 40000], /*49*/[6000, 21500, 34500], /*50*/[3500, 8000, 20000], /*51*/[5000, 19500, 26500], /*52*/[8000, 31000, 36000], // fase 30 = ídolo forte
    /*53*/[3500, 11500, 15500], /*54*/[3500, 7500, 10500], /*55*/[5500, 14500, 23000], /*56*/[5500, 32000, 44500], /*57*/[9500, 22500, 39500], // fase 35 = Kukulkán desperto
    // fases 37-51 (18/10): calibradas com tools/calibrar.js (robô vence 80-95%) + folga de movimentos pra jogador humano nas curtas
    /*58*/[10500, 39500, 50000], /*59*/[5000, 16500, 21000], /*60*/[2500, 8500, 11500], /*61*/[8000, 20500, 25000], /*62*/[3500, 10000, 16500],
    /*63*/[5500, 16000, 19500], /*64*/[10000, 28000, 34000], /*65*/[4500, 13500, 18000], /*66*/[6500, 34000, 52000], /*67*/[11000, 25500, 29500],
    /*68*/[9000, 22500, 27000], /*69*/[11500, 33000, 40500], /*70*/[3500, 7000, 12000], /*71*/[9000, 32500, 47000], /*72*/[3000, 14500, 19000], /*73*/[11500, 27500, 31500], /*74*/[5000, 12500, 17000], /*75*/[5000, 15500, 19500], /*76*/[13500, 40000, 84000], /*77*/[15000, 49000, 56000], /*78*/[9500, 23500, 29000], /*79*/[6500, 16500, 19000], /*80*/[4000, 10000, 13000], /*81*/[6500, 16000, 23000], /*82*/[11500, 31500, 50000], /*83*/[8000, 20500, 25000], /*84*/[12000, 38000, 46500], /*85*/[18500, 41500, 45500], /*86*/[9000, 26000, 31000],
  ];
  // Chefes (14/10), simulador com robô que caça o chefe e enxerga as joias que vão cair (joga melhor que gente;
  // vale como comparação): fase 5 vence 100% sobrando 18 jogadas (ele testou e aprovou), 10 = 98%/12,
  // 15 = 92%/9, 20 = 88%/9. Cada chefe um pouco mais apertado que o anterior.
  LEVELS.forEach((l, i) => { l.id = i + 1; l.stars = STARS[i]; });
  // Trilha Normal. Cada linha parcial come?a na coordenada y indicada.
  function etapa(id, moves, goals, tut, rows = {}, extra = {}) {
    LEVELS[id-1].campaign = {
      moves, goals, tut, layout: Object.assign(FULL.slice(),rows), colors:5,
      boss:false, bossKind:null, scarab:0, artifacts:0, portals:[], cavein:null,
      campo:true, ...extra
    };
  }
  const alvo = (type,target=1) => ({type,target});
  const areia = [{type:'sand'}], chefe = [alvo('boss')];
  const bau = {artifacts:1,artifactMax:1};
  // 18/12 (Crítico): baú e chefe dão +3 diamantes na 1ª vitória (fora o 1 de toda fase), para sobrar margem no mapa
  // Margem ?nica de tr?s diamantes ao liberar o Templo.
  const criar = (special,target) => [{type:'make',special,target}];
  const coleta = (color,target) => [{type:'collect',color,target}];
  etapa(6,18,areia,null,[
    'xx....xx',
    'x......x',
    '..ssss..',
    '..ssss..',
    '..ssss..',
    '........',
    'x......x',
    'xx....xx'
  ]);
  etapa(7,18,[alvo('artifact')],'artifact',{0:'...a....'},bau);
  etapa(8,19,[alvo('vine',8)],'vine',{2:'v......v',3:'v......v',4:'v......v',5:'v......v'});
  etapa(9,18,[alvo('rock',6)],'rock',[
    '....xxxx',
    '......xx',
    '.rr.....',
    '...rr...',
    '.....rr.',
    '........',
    'xx......',
    'xxxx....'
  ]);
  etapa(10,23,[alvo('artifact')],null,[
    '...a....',
    '........',
    'x.v.v..x',
    'x.r.r..x',
    'x.v.v..x',
    'x.r.r..x',
    'x......x',
    'xx....xx'
  ],{...bau,blueBonus:3});
  // 18/12 (Chefe, revisão geral): 11, 12, 22-24, 26 e 27 venciam com folga ou repetiam meta
  etapa(11,14,chefe,'boa',{}, {bossKind:'boa',bossHp:5});
  etapa(12,15,[...criar('barrel',2),...coleta(3,24)],'barrel');
  // 18/12 (Chefe): 13, 21 e 29 venciam cedo e repetiam a meta; agora misturam obstáculos e metas
  etapa(13,12,[...criar('idol',3),alvo('vine',8),alvo('rock',4)],'idol',{2:'v......v',3:'v.r..r.v',5:'v.r..r.v',6:'v......v'}, {colors:4});
  etapa(14,18,coleta(5,16),'diamond',[
    '...xx...',
    '...xx...',
    '........',
    '........',
    '........',
    'x......x',
    'xx....xx',
    'xxx..xxx'
  ], {colors:6});
  etapa(15,13,chefe,'frog',{}, {bossKind:'frog',bossHp:8}); // difícil: robô fraco ~50%
  // 18/12 (Chefe): 16-18 e 28-29 venciam com 4-5 jogadas; metas maiores, robô fraco ~85-90%
  etapa(16,13,[alvo('bird',4),...coleta(2,32)],'nest',{4:'h......h',5:'h......h',6:'h......h',7:'h......h'},{rk:true});
  etapa(17,13,[{type:'moss'},...coleta(3,30)],'moss',{3:'...mm...',4:'...mm...'});
  etapa(18,14,[{type:'moss'},...coleta(4,30)],null,{2:'.mm.....',5:'.....mm.'});
  etapa(19,14,areia,'portal',[
    '........',
    '........',
    '........',
    '.xx..xx.',
    '........',
    '.ss..ss.',
    '.ss..ss.',
    '........'
  ],{portals:[[1,2,6,4],[6,2,1,4]]});
  etapa(20,20,areia,'doubleSand',[
    '...xx...',
    '.SSxxSS.',
    '...xx...',
    '.x.xx.x.',
    '...xx...',
    's.sxx.ss',
    's.sxx.ss',
    '...xx...'
  ],{portals:[[1,2,6,4],[6,2,1,4]]}); // difícil: areia dupla, robô fraco ~50%
  etapa(21,14,[alvo('cup',8),...coleta(2,24)],'cups',{3:'.RR..RR.',4:'.rr..rr.'},{starterSeal:true,cups:true});
  etapa(22,20,[...areia,...coleta(4,24)],'sand',[
    'xx....xx',
    'x......x',
    '..SSSS..',
    '........',
    '........',
    '..SSSS..',
    'x......x',
    'xx....xx'
  ]);
  etapa(23,15,[alvo('rock',6),alvo('vine',4)],'rock',{2:'..R..R..',3:'v......v',4:'..R..R..',5:'v......v',6:'..R..R..'});
  etapa(24,18,[...areia,alvo('rock',4),...coleta(0,20)],null,[
    'x......x',
    '........',
    '..RSSR..',
    '...xx...',
    '...xx...',
    '..RSSR..',
    '........',
    'x......x'
  ]);
  etapa(25,13,chefe,'spider',Array(8).fill('x......x'),{bossKind:'spider',bossHp:8}); // difícil: robô fraco ~50%
  etapa(26,17,chefe,'boss',{}, {scarab:1,scarabHp:6,starterLines:true});
  etapa(27,16,[...areia,...coleta(2,24)],'river',{2:'..wwww..',5:'..wwww..'},{river:[{row:3,dir:1}]});
  etapa(28,13,coleta(0,38),'timerIdol',{2:'..b.....'},{fixedSeed:1,bombTimer:10,clearTimers:true});
  etapa(29,15,[alvo('rock',4),...coleta(1,30)],null,{2:'..b.....',4:'.R....R.',5:'.R....R.'},{fixedSeed:3,bombTimer:10,secondTimer:14,secondAt:[5,6],clearTimers:true}); // 18/12: sem aula; dois ídolos longe um do outro, nenhuma troca apaga os dois — o jogador escolhe qual salvar primeiro
  etapa(30,13,[alvo('artifact',2)],'cavein',{0:'..a..a..',2:'..R..R..',4:'..R..R..',6:'..R..R..'},{artifacts:2,artifactMax:2,cavein:{every:4,n:2,cap:6}}); // difícil: pedras duplas sobre os baús, robô fraco ~55%
  // v1 item 3: obstaculos RK (reaproveitando validacao do item3, isolado do Modo Dificil/Worker)
  const item3 = {"12":{"rk":true,"campo":true,"layout":["xxx..xxx","xx....xx","xx....xx","x......x","x......x","h......h","h......h","h......h"],"goals":[{"type":"bird","target":10}],"colors":5,"moves":15,"artifacts":0,"artifactMax":1,"tut":"nest"},"17":{"rk":true,"campo":true,"layout":["xxx.axxx","xx....xx","xx....xx","xp....px",".p....p.",".p....p.",".P....P.","........"],"goals":[{"type":"pillar","target":2},{"type":"artifact","target":1}],"colors":5,"moves":13,"artifacts":1,"artifactMax":1,"tut":"pillar"},"21":{"rk":true,"campo":true,"layout":["xx....xx","xx....xx","h......h","h......h","h......h","h......h","xx....xx","xx....xx"],"goals":[{"type":"bird","target":12}],"colors":5,"moves":14,"artifacts":0,"artifactMax":1,"tut":null},"22":{"rk":true,"campo":true,"layout":["........","........","...VV...","...VV...","........","..xxxx..","..xxxx..","..xxxx.."],"goals":[{"type":"orb","target":4}],"colors":5,"moves":20,"artifacts":0,"artifactMax":1,"tut":"orb"},"23":{"rk":true,"campo":true,"layout":["xxx..xxx","xx....xx","x......x","VV....VV","VV....VV","x......x","xx....xx","xxx..xxx"],"goals":[{"type":"orb","target":8}],"colors":5,"moves":15,"artifacts":0,"artifactMax":1,"tut":null},"24":{"rk":true,"campo":true,"layout":["..xxxx..","..xxxx..","...xx...","........","..hhhh..","........","rr.VV.rr","rr.VV.rr"],"goals":[{"type":"bird","target":10},{"type":"orb","target":4},{"type":"rock","target":8}],"colors":5,"moves":18,"artifacts":0,"artifactMax":1,"tut":null},"26":{"rk":true,"campo":true,"layout":["xxxxx...","xxxx....","xxx.....","xx......","x......h","h......h","h......h","h......h"],"goals":[{"type":"bird","target":12}],"colors":5,"moves":17,"artifacts":0,"artifactMax":1,"tut":null},"27":{"rk":true,"campo":true,"layout":["........","..qqqq..","..qqqq..","x.qqqq.x","x......x","xx....xx","xx....xx","xxx..xxx"],"goals":[{"type":"quartz","target":12}],"colors":5,"moves":16,"artifacts":0,"artifactMax":1,"tut":"quartz"},"28":{"rk":true,"campo":true,"layout":["qq....qq","qq.VV.qq","qq.VV.qq","xx....xx","xx.qq.xx","xx.qq.xx","xx....xx","xx....xx"],"goals":[{"type":"orb","target":4},{"type":"quartz","target":16}],"colors":5,"moves":13,"artifacts":0,"artifactMax":1,"tut":null},"29":{"rk":true,"campo":true,"layout":["h......h","h.VV...h","h.VV...h","h......h","..p..p..","..p..p..","qqp..pqq","qqP..Pqq"],"goals":[{"type":"bird","target":16},{"type":"pillar","target":2},{"type":"orb","target":4},{"type":"quartz","target":8}],"colors":5,"moves":15,"artifacts":0,"artifactMax":1,"tut":null},"31":{"rk":true,"campo":true,"layout":["x......x","........","........","..hhhh..","........","........","........","x......x"],"goals":[{"type":"bird","target":10}],"colors":5,"moves":10,"artifacts":0,"artifactMax":1,"tut":null},"33":{"rk":true,"campo":true,"layout":["xx....xx","xx.VV.xx","...VV...","vv....vv","vv....vv","........","xx....xx","xx....xx"],"goals":[{"type":"orb","target":4},{"type":"vine","target":8}],"colors":5,"moves":10,"artifacts":0,"artifactMax":1,"tut":null},"34":{"rk":true,"campo":true,"layout":["...xxxxx","h...xxxx","h....xxx","h.....xx","h..qq..x","..rqqr..","..rqqr..","........"],"goals":[{"type":"bird","target":12},{"type":"quartz","target":6},{"type":"rock","target":4}],"colors":5,"moves":14,"artifacts":0,"artifactMax":1,"tut":null},"35":{"rk":true,"campo":true,"layout":["xxx..xxx","xx....xx","x.f..f.x","........","...ff...","x......x","xx....xx","xxx..xxx"],"goals":[{"type":"fire","target":4}],"colors":5,"moves":3,"artifacts":0,"artifactMax":1,"tut":"fire","fixedSeed":1},"36":{"rk":true,"campo":true,"layout":["..xxxx..","..xxxx..","...xx..h","f......h","f......h","f......h","........","........"],"goals":[{"type":"bird","target":8},{"type":"fire","target":3}],"colors":6,"moves":35,"artifacts":0,"artifactMax":1,"tut":null},"37":{"rk":true,"campo":true,"layout":["ss....ss","ss.VV.ss","...VV...","xf....fx","x......x","xx.ff.xx","xx....xx","xxx..xxx"],"goals":[{"type":"orb","target":4},{"type":"fire","target":4},{"type":"sand","target":8}],"colors":5,"moves":16,"artifacts":0,"artifactMax":1,"tut":null},"38":{"rk":true,"campo":true,"layout":["........","..p..p..","qqp..pqq","qqp..pqq","..P..P..","..xxxx..","..xxxx..","..xxxx.."],"goals":[{"type":"pillar","target":2},{"type":"quartz","target":8}],"colors":6,"moves":14,"artifacts":0,"artifactMax":1,"tut":null},"41":{"rk":true,"campo":true,"layout":["...h....","...h....","...h....","...h....","........","........","x......x","xx....xx"],"goals":[{"type":"bird","target":8}],"colors":6,"moves":19,"artifacts":0,"artifactMax":1,"tut":null},"42":{"rk":true,"campo":true,"layout":["x......x","xp....px","xp....px","xp....px","xP....Px","xx.mm.xx","xx.mm.xx","xx....xx"],"goals":[{"type":"pillar","target":2},{"type":"moss","target":4}],"colors":6,"moves":36,"artifacts":0,"artifactMax":1,"tut":null},"43":{"rk":true,"campo":true,"layout":["xxxxx...","xxxx....","xxx.VV..","xx..VV..","x......q","qq....qq","qq....qq","........"],"goals":[{"type":"orb","target":4},{"type":"quartz","target":9}],"colors":5,"moves":10,"artifacts":0,"artifactMax":1,"tut":null},"44":{"rk":true,"campo":true,"layout":["xxx..xxx","xx.ff.xx","x......x","..hhhh..","vv....vv","xv....vx","xx.ff.xx","xxx..xxx"],"goals":[{"type":"bird","target":12},{"type":"fire","target":4},{"type":"vine","target":6}],"colors":5,"moves":10,"artifacts":0,"artifactMax":1,"tut":null},"46":{"rk":true,"campo":true,"layout":["h......h","h......h","h..qq..h","...qq...","qq....qq","..xxxx..","..xxxx..","..xxxx.."],"goals":[{"type":"bird","target":12},{"type":"quartz","target":8}],"colors":5,"moves":16,"artifacts":0,"artifactMax":1,"tut":null},"48":{"rk":true,"campo":true,"layout":["...xxxxx","....xxxx",".....xxx",".......x","...p...p","ss.p...p","ss.p...p","...P...P"],"goals":[{"type":"pillar","target":2},{"type":"sand","target":4}],"colors":5,"moves":12,"artifacts":0,"artifactMax":1,"tut":null},"49":{"rk":true,"campo":true,"layout":["h......h","h.....fh","h......h","...VV..h","...VV..h","qq.....h","qqqq....","qqqq...."],"goals":[{"type":"bird","target":18},{"type":"orb","target":4},{"type":"quartz","target":10},{"type":"fire","target":1}],"colors":5,"moves":12,"artifacts":0,"artifactMax":1,"tut":null},"51":{"rk":true,"campo":true,"layout":["xxx..xxx","xx....xx","xVV..VVx",".VV..VV.","........","x......x","xx....xx","xxx..xxx"],"goals":[{"type":"orb","target":8}],"colors":5,"moves":16,"artifacts":0,"artifactMax":1,"tut":null},"52":{"rk":true,"campo":true,"layout":["........","p......p","p.hhhh.p","p......p","P......P","xx....xx","xx....xx","xxx..xxx"],"goals":[{"type":"bird","target":10},{"type":"pillar","target":2}],"colors":5,"moves":18,"artifacts":0,"artifactMax":1,"tut":null},"54":{"rk":true,"campo":true,"layout":["xx.qq.xx","xx.qq.xx","h......h","h..VV..h","h..VV..h","h......h","xx....xx","xx....xx"],"goals":[{"type":"bird","target":14},{"type":"orb","target":4},{"type":"quartz","target":4}],"colors":6,"moves":10,"artifacts":0,"artifactMax":1,"tut":null},"55":{"rk":true,"campo":true,"layout":["xxx..xxx","xxQQQQxx","xQQ..QQx","QQ....QQ","QQ....QQ","xQQ..QQx","xxQQQQxx","xxx..xxx"],"goals":[{"type":"quartz","target":24}],"colors":5,"moves":10,"artifacts":0,"artifactMax":1,"tut":null},"56":{"rk":true,"campo":true,"layout":["...xxxxx","....xxxx",".....xxx","QQ....xx","QQ.....x","QQ.....h","QQ.....h","QQ.....h"],"goals":[{"type":"bird","target":10},{"type":"quartz","target":10}],"colors":5,"moves":14,"artifacts":0,"artifactMax":1,"tut":null},"57":{"rk":true,"campo":true,"layout":["..xxxx..","..xxxx..","...xx...","........","..VVp...","..VVpQQQ","QQ..pQQQ","QQ..P..."],"goals":[{"type":"pillar","target":1},{"type":"orb","target":4},{"type":"quartz","target":10}],"colors":6,"moves":34,"artifacts":0,"artifactMax":1,"tut":null},"58":{"rk":true,"campo":true,"layout":["q......q","q......q","..f..f..","........","q......q","..xxxx..","..xxxx..","..xxxx.."],"goals":[{"type":"quartz","target":6},{"type":"fire","target":2}],"colors":5,"moves":24,"artifacts":0,"artifactMax":1,"tut":null}};
  for (const [id, c] of Object.entries(item3)) LEVELS[id - 1].rkCampaign = c;
  // braseiro que liga e desliga (37, 58) e pilar em pé (48, 52) pedem mais jogadas (simulado com 2 robôs, 120 partidas)
  for (const [id, moves] of [[37, 28], [48, 19], [52, 26], [58, 42]]) LEVELS[id - 1].campaign = Object.assign({}, LEVELS[id - 1].campaign, { moves });
  // v1 item 1: rotulos de dificuldade (somente campanha Normal)
  const v1Diff = {"14":{"diff":"hard","diamantes":2},"18":{"diff":"superhard","diamantes":3},"19":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"24":{"diff":"hard","diamantes":2},"28":{"diff":"superhard","diamantes":3},"29":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"34":{"diff":"hard","diamantes":2},"38":{"diff":"superhard","diamantes":3},"39":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"44":{"diff":"hard","diamantes":2},"48":{"diff":"superhard","diamantes":3},"49":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"54":{"diff":"hard","diamantes":2},"58":{"diff":"superhard","diamantes":3},"59":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"64":{"diff":"hard","diamantes":2},"68":{"diff":"superhard","diamantes":3},"69":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"74":{"diff":"hard","diamantes":2},"78":{"diff":"superhard","diamantes":3},"79":{"diff":"easy","diamantes":1,"jogadasExtras":3,"especiaisNoInicio":["lineH","barrel"]},"84":{"diff":"hard","diamantes":2}};
  for (const [id, d] of Object.entries(v1Diff)) LEVELS[id - 1].v1Diff = d;
  // v1 item 2 + zero metas de pontos na campanha Normal (base de LEVELS intacta para Dificil/Worker)
  const v1Metas = {"45":{"goals":[{"type":"collect","color":3,"target":18}],"moves":12},"50":{"goals":[{"type":"collect","color":0,"target":15}],"moves":3,"puzzle":true,"fixedSeed":104},"67":{"goals":[{"type":"make","special":"barrel","target":3},{"type":"collect","color":4,"target":40}],"moves":29},"68":{"goals":[{"type":"sand"}],"moves":28,"layout":["........","........",".ssssss.",".s....s.",".s....s.",".ssssss.","........","........"]},"70":{"goals":[{"type":"collect","color":2,"target":20}],"moves":3,"puzzle":true,"fixedSeed":209},"85":{"goals":[{"type":"artifact","target":2}],"moves":20,"artifacts":2,"artifactMax":1,"layout":["...a....","........","........","........","........","........","........","........"]},"86":{"goals":[{"type":"boss","target":5}]}};
  for (const [id, m] of Object.entries(v1Metas)) LEVELS[id - 1].campaign = Object.assign({}, LEVELS[id - 1].campaign || {}, m);
  // Apenas na campanha normal. Mantém os IDs, estrelas, bônus do templo e bases dos replays.
  const forte = (moves, bossHp, towerHp) => ({
    moves, colors: 5, tut: 'fortress', bossHp, towerHp,
    battle: { campos: [['torre', 'torre', 'fortaleza', 'torre', 'torre']] },
  });
  const v2Battles = {
    10: forte(20, 10, 4),
    20: forte(19, 14, 5),
    40: {"moves":22,"colors":5,"tut":"battleTotem","battle":{"campos":[["templo","golem","templo"],["templo","totem","templo"]]}},
    60: {"moves":18,"colors":5,"tut":null,"battle":{"campos":[["golem","templo","golem"],["templo","golem","templo"]]}},
    80: {"moves":30,"colors":5,"tut":null,"battle":{"campos":[["templo","golem","templo"],["templo","totem","templo"],["golemGigante"]]}},
  };
  // Pontos necessários para cada moeda na vitória. As demais fases seguem a regra geral.
  const battleCoinPoints = { 10: 370, 20: 420, 40: 325, 60: 270, 80: 275 };
  // Pontos para 1, 2 e 3 estrelas nas batalhas, só no Normal. Mantêm a divisão de estrelas que essas fases já davam.
  const battleStars = {
    10: [3690, 10500, 17700], 20: [6970, 14200, 17700], 40: [4100, 12800, 13900], 60: [2050, 4900, 6600], 80: [3280, 5800, 7900],
  };
  for (const [id, b] of Object.entries(v2Battles)) {
    const total = b.battle.campos.reduce((n, f) => n + f.length, 0);
    LEVELS[id - 1].battleCampaign = {
      moves: b.moves, colors: b.colors, tut: b.tut, layout: FULL.slice(0, 6),
      goals: [{ type: 'battle', target: total }], boss: false, bossKind: null, scarab: 0,
      artifacts: 0, portals: [], cavein: null, river: null, flood: null, storm: null,
      battle: b.battle, campo: true, coinPoints: battleCoinPoints[id], stars: battleStars[id],
      ...(b.bossHp ? { bossHp: b.bossHp, towerHp: b.towerHp, blueBonus: LEVELS[id - 1].campaign?.blueBonus || 0 } : {}),
    };
  }
  // Contornos e terceira estrela exclusivos do modo Normal.
  for (const [id, layout, third] of [
    [39, ["....xxxx","....xxxx","......xx","......xx","........","........","........","........"], 28760],
    [76, ["........","........","........","........","........","xx....xx","xx....xx","xx....xx"], 43920],
  ]) {
    const level = LEVELS[id - 1];
    const stars = level.campaign.stars.slice();
    stars[2] = third;
    level.campaign = Object.assign({}, level.campaign, { layout, stars });
  }
  root.LEVELS = LEVELS;
  if (typeof module !== 'undefined') module.exports = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);


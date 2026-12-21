// Colheita do Templo: TODOS os números, artes e textos nos 8 idiomas ficam aqui.
// Para expandir o jogo, edite só esta tabela e rode `node --test backend/colheita.test.js`.
(function (root) {
  'use strict';
  const DATA = {
    version: 1,
    startCoins: 500, // usado só fora do jogo principal; no Lost Relics o saldo vem de save.coins
    refundPct: 50,   // % do preço devolvido ao remover um item do terreno

    // Artes novas do Templo (geradas pelo Design em assets/templo/; sem texto na arte)
    assets: {
      bg: 'assets/templo/terreno-bg.webp',
      sprout: 'assets/templo/planta-broto.webp',
      building: 'assets/templo/obras.webp',
    },

    // Níveis do Templo (XP ganho colhendo, decorando, alimentando e cumprindo metas diárias)
    templeLevels: [0, 30, 80, 160, 280, 450, 700, 1000, 1400, 1900],

    // Metas diárias do Templo (motivo diário de retorno + sequência; recompensa em moedas anima até o saldo)
    dailyGoals: [
      {
        id: 'plant', event: 'plant', target: 2, rewardCoins: 25, xp: 10,
        name: {
          pt: 'Plantar 2 vezes', en: 'Plant 2 times', es: 'Plantar 2 veces', fr: 'Planter 2 fois',
          de: '2× pflanzen', it: 'Pianta 2 volte', id: 'Tanam 2 kali', ja: '2回植える', hi: '2 बार बोएँ',
        },
      },
      {
        id: 'water', event: 'water', target: 2, rewardCoins: 25, xp: 10,
        name: {
          pt: 'Regar 2 vezes', en: 'Water 2 times', es: 'Regar 2 veces', fr: 'Arroser 2 fois',
          de: '2× gießen', it: 'Annaffia 2 volte', id: 'Siram 2 kali', ja: '2回水やり', hi: '2 बार पानी दें',
        },
      },
      {
        id: 'harvest', event: 'harvest', target: 1, rewardCoins: 40, xp: 15,
        name: {
          pt: 'Colher 1 plantação', en: 'Harvest 1 crop', es: 'Cosechar 1 cultivo', fr: 'Récolter 1 culture',
          de: '1× ernten', it: 'Raccogli 1 coltura', id: 'Panen 1 tanaman', ja: '1回収穫する', hi: '1 बार फ़सल काटें',
        },
      },
    ],

    // Área do templo (grade). Cada expansão custa moedas e leva tempo (por timestamp).
    area: {
      cols: 5, rows: 5,
      expansions: [
        { cost: 150, buildMin: 5, add: { rows: 1 } },
        { cost: 300, buildMin: 15, add: { rows: 1 } },
        { cost: 600, buildMin: 30, add: { cols: 1 } },
        { cost: 1200, buildMin: 60, add: { rows: 1 } },
      ],
    },

    // CAMPO GRANDE (aba Colheita): arte do Design 768x1376 sobre uma grade de 16x29 células; cada zona é um conjunto de retângulos
    // [coluna, linha, largura, altura] sobre a terra livre da arte. A zona 0 é de graça; as outras são abertas em ordem com moedas + tempo.
    iso: {
      cols: 8, rows: 8, // grade máxima; a tela só mostra o quadrado que cobre as zonas já abertas (mínimo 5x5)
      bg: 'assets/templo/25d/iso-bg.jpg',
      grass: 'assets/templo/25d/iso-tile-grama.png',
      soil: 'assets/templo/25d/iso-tile-terra.png',
      wet: 'assets/templo/25d/iso-tile-terra-molhada.png',
      // 03/12 redesign (docs/design-system-colheita.md): mundo em tela cheia, blocos 2:1 PLANOS (rente ao chão), luz de cima-esquerda. Nenhuma arte tem texto.
      farm: {
        bg: 'assets/templo/fazenda/fazenda-fundo.jpg', bgLite: 'assets/templo/fazenda/fazenda-fundo-leve.jpg',
        soil: 'assets/templo/fazenda/bloco-terra-fofa.webp', wet: 'assets/templo/fazenda/bloco-terra-fofa-molhada.webp',
        grass: 'assets/templo/fazenda/bloco-grama.webp',
        stake: 'assets/templo/fazenda/obj-estaca.webp', totem: 'assets/templo/fazenda/obj-toten.webp', pillar: 'assets/templo/fazenda/obj-pilar.webp',
      },
      tools: {
        plant: 'assets/templo/25d/tool-semente.png',
        water: 'assets/templo/25d/tool-agua.png',
        fert: 'assets/templo/25d/tool-adubo.png',
        harvest: 'assets/templo/25d/tool-colher.png',
        expand: 'assets/templo/25d/tool-pa.png',
        shop: 'assets/templo/25d/tool-loja.png',
      },
    },
    field: {
      art: 'assets/templo/25d/iso-bg.jpg', cols: 8, rows: 8, baseRows: 5, moduleHeight: 760,
      modules: [],
      zones: [
        // 4 blocos iniciais gratis (2x2 no canto superior do losango)
        { rects: [[0, 0, 2, 2]] },
        // 21 expansoes bloco-a-bloco (total 25 blocos na grade 5x5)
        { cost: 100, buildMin: 0, rects: [[2, 0, 1, 1]] },
        { cost: 150, buildMin: 1, rects: [[2, 1, 1, 1]] },
        { cost: 200, buildMin: 2, rects: [[0, 2, 1, 1]] },
        { cost: 260, buildMin: 3, rects: [[1, 2, 1, 1]] },
        { cost: 350, buildMin: 5, reqKingdom: 2, rects: [[2, 2, 1, 1]] },
        { cost: 450, buildMin: 6, reqKingdom: 2, rects: [[3, 0, 1, 1]] },
        { cost: 550, buildMin: 8, reqKingdom: 2, rects: [[3, 1, 1, 1]] },
        { cost: 680, buildMin: 10, reqKingdom: 2, rects: [[3, 2, 1, 1]] },
        { cost: 820, buildMin: 12, reqKingdom: 3, rects: [[0, 3, 1, 1]] },
        { cost: 980, buildMin: 15, reqKingdom: 3, rects: [[1, 3, 1, 1]] },
        { cost: 1150, buildMin: 18, reqKingdom: 3, rects: [[2, 3, 1, 1]] },
        { cost: 1350, buildMin: 20, reqKingdom: 3, rects: [[3, 3, 1, 1]] },
        { cost: 1600, buildMin: 25, reqKingdom: 4, rects: [[4, 0, 1, 1]] },
        { cost: 1900, buildMin: 30, reqKingdom: 4, rects: [[4, 1, 1, 1]] },
        { cost: 2200, buildMin: 35, reqKingdom: 4, rects: [[4, 2, 1, 1]] },
        { cost: 2600, buildMin: 40, reqKingdom: 4, rects: [[4, 3, 1, 1]] },
        { cost: 3100, buildMin: 45, reqKingdom: 5, rects: [[0, 4, 1, 1]] },
        { cost: 3700, buildMin: 50, reqKingdom: 5, rects: [[1, 4, 1, 1]] },
        { cost: 4400, buildMin: 55, reqKingdom: 5, rects: [[2, 4, 1, 1]] },
        { cost: 5200, buildMin: 60, reqKingdom: 5, rects: [[3, 4, 1, 1]] },
        { cost: 6000, buildMin: 60, reqKingdom: 5, rects: [[4, 4, 1, 1]] },
        // ---- 03/12: expansões extras (grade 5x5 -> 8x8). Preço por canteiro = 4000 + 100*n (n = nº do canteiro novo, 1..39); zona = soma, arredondada a 100.
        //      Anel 6x6 (11 canteiros), 7x7 (13), 8x8 (15). Todas exigem Reino Nv. 5. NUNCA reordene/remova zonas acima: saves guardam só o índice (area.done).
        { cost: 8300, buildMin: 60, reqKingdom: 5, rects: [[3, 5, 2, 1]] },
        { cost: 13200, buildMin: 60, reqKingdom: 5, rects: [[5, 0, 1, 3]] },
        { cost: 14100, buildMin: 60, reqKingdom: 5, rects: [[5, 3, 1, 3]] },
        { cost: 15000, buildMin: 60, reqKingdom: 5, rects: [[0, 5, 3, 1]] },
        { cost: 15900, buildMin: 75, reqKingdom: 5, rects: [[0, 6, 3, 1]] },
        { cost: 16800, buildMin: 75, reqKingdom: 5, rects: [[3, 6, 3, 1]] },
        { cost: 17700, buildMin: 75, reqKingdom: 5, rects: [[6, 4, 1, 3]] },
        { cost: 25000, buildMin: 75, reqKingdom: 5, rects: [[6, 0, 1, 4]] },
        { cost: 19800, buildMin: 90, reqKingdom: 5, rects: [[4, 7, 3, 1]] },
        { cost: 27800, buildMin: 90, reqKingdom: 5, rects: [[7, 0, 1, 4]] },
        { cost: 29400, buildMin: 90, reqKingdom: 5, rects: [[7, 4, 1, 4]] },
        { cost: 31000, buildMin: 90, reqKingdom: 5, rects: [[0, 7, 4, 1]] },
      ],
    },

    // REINO: o templo começa em ruínas; cada etapa (paga em ordem com moedas) troca a cena inteira (arte do Design, retrato 576x1032).
    // stageArt[0] = ruínas, stageArt[n] = depois da compra n. Sem arquivo, a tela usa um visual provisório.
    kingdom: {
      stageArt: [0, 1, 2, 3, 4, 5].map((n) => 'assets/templo/reino-' + n + '.jpg'),
      parts: [
      { id: 'limpeza', cost: 150, xp: 10, icon: '🧹',
        name: { pt: 'Limpar o entulho', en: 'Clear the rubble', es: 'Despejar los escombros', fr: 'Dégager les décombres', de: 'Schutt beseitigen', it: 'Sgomberare le macerie', id: 'Bersihkan puing', ja: 'がれきを片づける', hi: 'मलबा हटाएँ' } },
      { id: 'piso', cost: 350, xp: 15, icon: '🟫',
        name: { pt: 'Reconstruir o piso', en: 'Rebuild the floor', es: 'Reconstruir el suelo', fr: 'Reconstruire le sol', de: 'Boden erneuern', it: 'Ricostruire il pavimento', id: 'Bangun ulang lantai', ja: '床を直す', hi: 'फ़र्श फिर बनाएँ' } },
      { id: 'escadaria', cost: 700, xp: 20, icon: '🪜',
        name: { pt: 'Erguer a escadaria', en: 'Raise the stairway', es: 'Levantar la escalinata', fr: 'Relever l’escalier', de: 'Treppe errichten', it: 'Rialzare la scalinata', id: 'Bangun tangga', ja: '階段を築く', hi: 'सीढ़ियाँ खड़ी करें' } },
      { id: 'jardim', cost: 1200, xp: 30, icon: '🌸',
        name: { pt: 'Plantar o jardim sagrado', en: 'Grow the sacred garden', es: 'Plantar el jardín sagrado', fr: 'Planter le jardin sacré', de: 'Heiligen Garten anlegen', it: 'Piantare il giardino sacro', id: 'Tanam taman suci', ja: '聖なる庭を育てる', hi: 'पवित्र बगीचा लगाएँ' } },
      { id: 'altar', cost: 2000, xp: 40, icon: '🏺',
        name: { pt: 'Acender o altar dourado', en: 'Light the golden altar', es: 'Encender el altar dorado', fr: 'Allumer l’autel doré', de: 'Goldenen Altar entzünden', it: 'Accendere l’altare dorato', id: 'Nyalakan altar emas', ja: '黄金の祭壇に火を灯す', hi: 'सुनहरे वेदी में दीया जलाएँ' } },
      ],
    },

    // ZOOLOGICO (aba Mascotes): fundo em retrato, sprites de 3 quadros 192x192 (parado, passo, passo) e moldura da pagina do pet.
    // path = pontos (x,y em fracao da cena) dentro do caminho de terra onde os mascotes andam.
    zoo: {
      bg: 'assets/templo/zoo-bg.jpg',
      frame: 'assets/templo/pet-pagina.jpg',
      walk: { onca: 'assets/templo/pet-onca-walk.png', macaco: 'assets/templo/pet-macaco-walk.png' },
      path: [[0.45, 0.48], [0.38, 0.57], [0.30, 0.64], [0.42, 0.70], [0.55, 0.75], [0.48, 0.81], [0.40, 0.86], [0.30, 0.91], [0.50, 0.88]],
    },

    // Layout inicial (ids do catálogo `items`; x,y = coluna,linha começando em 0)
    start: [{ id: 'canteiro', x: 0, y: 0 }, { id: 'canteiro', x: 1, y: 0 }, { id: 'canteiro', x: 0, y: 1 }, { id: 'canteiro', x: 1, y: 1 }],

    // COMIDA: recurso gerado pela colheita para alimentar os mascotes (não vira moeda direta)
    foods: [
      {
        id: 'milho', icon: '🌽', art: 'assets/templo/planta-milho.webp',
        name: { pt: 'Milho', en: 'Corn', es: 'Maíz', fr: 'Maïs', de: 'Mais', it: 'Mais', id: 'Jagung', ja: 'トウモロコシ', hi: 'मक्का' },
      },
      {
        id: 'trigo', icon: '🌾', art: 'assets/templo/fazenda/fruto-trigo.webp',
        name: { pt: 'Trigo', en: 'Wheat', es: 'Trigo', fr: 'Blé', de: 'Weizen', it: 'Grano', id: 'Gandum', ja: '小麦', hi: 'गेहूँ' },
      },
      {
        id: 'cenoura', icon: '🥕', art: 'assets/templo/fazenda/fruto-cenoura.webp',
        name: { pt: 'Cenoura', en: 'Carrot', es: 'Zanahoria', fr: 'Carotte', de: 'Karotte', it: 'Carota', id: 'Wortel', ja: 'ニンジン', hi: 'गाजर' },
      },
      {
        id: 'abobora', icon: '🎃', art: 'assets/templo/planta-abobora.webp',
        name: { pt: 'Abóbora', en: 'Pumpkin', es: 'Calabaza', fr: 'Citrouille', de: 'Kürbis', it: 'Zucca', id: 'Labu', ja: 'カボチャ', hi: 'कद्दू' },
      },
      {
        id: 'melancia', icon: '🍉', art: 'assets/templo/fazenda/fruto-melancia.webp',
        name: { pt: 'Melancia', en: 'Watermelon', es: 'Sandía', fr: 'Pastèque', de: 'Wassermelone', it: 'Anguria', id: 'Semangka', ja: 'スイカ', hi: 'तरबूज़' },
      },
      {
        id: 'banana', icon: '🍌', art: 'assets/templo/planta-banana.webp',
        name: { pt: 'Banana', en: 'Banana', es: 'Plátano', fr: 'Banane', de: 'Banane', it: 'Banana', id: 'Pisang', ja: 'バナナ', hi: 'केला' },
      },
    ],

    // PLANTAS: cost = moedas; growMin = minutos até colher; yield = comida gerada; food = id da comida
    plants: [
      {
        id: 'milho', icon: '🌽', art: 'assets/templo/planta-milho.webp',
        sprites: [1, 2, 3, 4, 5].map((n) => 'assets/templo/fazenda/cul-milho-' + n + '.webp'), // estágios 1..5 no campo (5 = pronto)
        ready: 'assets/templo/fazenda/pronto-milho.webp', // ícone flutuante "pronto para colher" (borda branca, sem texto)
        name: { pt: 'Milho', en: 'Corn', es: 'Maíz', fr: 'Maïs', de: 'Mais', it: 'Mais', id: 'Jagung', ja: 'トウモロコシ', hi: 'मक्का' },
        cost: 20, growMin: 10, yield: 3, food: 'milho',
      },
      {
        id: 'trigo', icon: '🌾', art: 'assets/templo/fazenda/fruto-trigo.webp',
        sprites: [1, 2, 3, 4, 5].map((n) => 'assets/templo/fazenda/cul-trigo-' + n + '.webp'),
        ready: 'assets/templo/fazenda/pronto-trigo.webp',
        name: { pt: 'Trigo', en: 'Wheat', es: 'Trigo', fr: 'Blé', de: 'Weizen', it: 'Grano', id: 'Gandum', ja: '小麦', hi: 'गेहूँ' },
        cost: 35, growMin: 30, yield: 4, food: 'trigo',
      },
      {
        id: 'cenoura', icon: '🥕', art: 'assets/templo/fazenda/fruto-cenoura.webp',
        sprites: [1, 2, 3, 4, 5].map((n) => 'assets/templo/fazenda/cul-cenoura-' + n + '.webp'),
        ready: 'assets/templo/fazenda/pronto-cenoura.webp',
        name: { pt: 'Cenoura', en: 'Carrot', es: 'Zanahoria', fr: 'Carotte', de: 'Karotte', it: 'Carota', id: 'Wortel', ja: 'ニンジン', hi: 'गाजर' },
        cost: 45, growMin: 45, yield: 5, food: 'cenoura', reqKingdom: 1,
      },
      {
        id: 'abobora', icon: '🎃', art: 'assets/templo/planta-abobora.webp',
        sprites: [1, 2, 3, 4, 5].map((n) => 'assets/templo/fazenda/cul-abobora-' + n + '.webp'), // estágios 1..5 no campo (5 = pronto)
        ready: 'assets/templo/fazenda/pronto-abobora.webp', // ícone flutuante "pronto para colher" (borda branca, sem texto)
        name: { pt: 'Abóbora', en: 'Pumpkin', es: 'Calabaza', fr: 'Citrouille', de: 'Kürbis', it: 'Zucca', id: 'Labu', ja: 'カボチャ', hi: 'कद्दू' },
        cost: 60, growMin: 60, yield: 4, food: 'abobora',
      },
      {
        id: 'melancia', icon: '🍉', art: 'assets/templo/fazenda/fruto-melancia.webp',
        sprites: [1, 2, 3, 4, 5].map((n) => 'assets/templo/fazenda/cul-melancia-' + n + '.webp'),
        ready: 'assets/templo/fazenda/pronto-melancia.webp',
        name: { pt: 'Melancia', en: 'Watermelon', es: 'Sandía', fr: 'Pastèque', de: 'Wassermelone', it: 'Anguria', id: 'Semangka', ja: 'スイカ', hi: 'तरबूज़' },
        cost: 110, growMin: 120, yield: 7, food: 'melancia', reqKingdom: 3,
      },
      {
        id: 'banana', icon: '🍌', art: 'assets/templo/planta-banana.webp',
        sprites: [1, 2, 3, 4, 5].map((n) => 'assets/templo/fazenda/cul-banana-' + n + '.webp'), // estágios 1..5 no campo (5 = pronto)
        ready: 'assets/templo/fazenda/pronto-banana.webp', // ícone flutuante "pronto para colher" (borda branca, sem texto)
        name: { pt: 'Bananeira', en: 'Banana tree', es: 'Platanero', fr: 'Bananier', de: 'Bananenbaum', it: 'Banano', id: 'Pohon pisang', ja: 'バナナの木', hi: 'केले का पेड़' },
        cost: 150, growMin: 240, yield: 6, food: 'banana', reqKingdom: 2,
      },
    ],

    // INSUMOS: água grátis (recarrega por tempo) e fertilizante (moedas)
    supplies: [
      {
        id: 'agua', icon: '💧', art: 'assets/templo/agua.webp',
        name: { pt: 'Água', en: 'Water', es: 'Agua', fr: 'Eau', de: 'Wasser', it: 'Acqua', id: 'Air', ja: '水', hi: 'पानी' },
        cost: 0, free: { cap: 5, everyMin: 15 }, speed: 0.25, maxPerPlant: 2,
      },
      {
        id: 'adubo', icon: '🧪', art: 'assets/templo/adubo.webp',
        name: { pt: 'Fertilizante', en: 'Fertilizer', es: 'Fertilizante', fr: 'Engrais', de: 'Dünger', it: 'Fertilizzante', id: 'Pupuk', ja: '肥料', hi: 'खाद' },
        cost: 30, speed: 0.1, yieldMult: 1.5, maxPerPlant: 1,
      },
    ],

    // MASCOTES: alimentados com comida da colheita; dão bônus reais no jogo
    pets: [
      {
        id: 'onca', icon: '🐆', art: 'assets/templo/mascote-onca.webp',
        name: { pt: 'Oncinha', en: 'Little Jaguar', es: 'Jaguarcito', fr: 'Petit Jaguar', de: 'Kleiner Jaguar', it: 'Piccolo Giaguaro', id: 'Jaguar Kecil', ja: '子ジャガー', hi: 'छोटा जगुआर' },
        cost: 300,
        eats: { abobora: 3, melancia: 3, banana: 2, cenoura: 2, milho: 1, trigo: 1 },
        levels: [
          { xp: 0, bonus: { winCoinsPct: 2 } },
          { xp: 10, bonus: { winCoinsPct: 4 } },
          { xp: 30, bonus: { winCoinsPct: 6 } },
          { xp: 70, bonus: { winCoinsPct: 8 } },
          { xp: 130, bonus: { winCoinsPct: 10 } },
        ],
      },
      {
        id: 'macaco', icon: '🐒', art: 'assets/templo/mascote-macaco.webp',
        name: { pt: 'Macaquinho', en: 'Little Monkey', es: 'Monito', fr: 'Petit Singe', de: 'Kleiner Affe', it: 'Scimmietta', id: 'Monyet Kecil', ja: '子ザル', hi: 'छोटा बंदर' },
        cost: 500, reqKingdom: 3,
        eats: { banana: 3, melancia: 2, abobora: 1, cenoura: 1, milho: 1, trigo: 1 },
        levels: [
          { xp: 0, bonus: { winCoinsPct: 1 } },
          { xp: 12, bonus: { winCoinsPct: 2, energyMax: 1 } },
          { xp: 36, bonus: { winCoinsPct: 3, energyMax: 1 } },
          { xp: 80, bonus: { winCoinsPct: 4, energyMax: 2 } },
        ],
      },
    ],

    // CATÁLOGO do terreno (canteiros, decorações, casinhas)
    items: [
      {
        id: 'canteiro', kind: 'plot', icon: '🟫', art: 'assets/templo/canteiro-vazio.webp',
        name: { pt: 'Canteiro', en: 'Garden bed', es: 'Huerto', fr: 'Carré de terre', de: 'Beet', it: 'Aiuola', id: 'Petak kebun', ja: '畑', hi: 'क्यारी' },
        size: [1, 1], cost: 60, costStep: 40, buildMin: 2, max: 40,
      },
      {
        id: 'cerca', kind: 'deco', icon: '🪵', art: 'assets/templo/deco-cerca.webp',
        name: { pt: 'Cerca de madeira', en: 'Wooden fence', es: 'Cerca de madera', fr: 'Clôture en bois', de: 'Holzzaun', it: 'Staccionata', id: 'Pagar kayu', ja: '木の柵', hi: 'लकड़ी का बाड़' },
        size: [1, 1], cost: 15, buildMin: 0,
      },
      {
        id: 'caminho', kind: 'deco', icon: '🟤', art: 'assets/templo/deco-caminho.webp',
        name: { pt: 'Caminho de pedra', en: 'Stone path', es: 'Camino de piedra', fr: 'Chemin de pierre', de: 'Steinpfad', it: 'Sentiero di pietra', id: 'Jalan batu', ja: '石の小道', hi: 'पत्थर का रास्ता' },
        size: [1, 1], cost: 10, buildMin: 0,
      },
      {
        id: 'flores', kind: 'deco', icon: '🌺', art: 'assets/templo/deco-flores.webp',
        name: { pt: 'Canteiro de flores', en: 'Flower patch', es: 'Flores del templo', fr: 'Parterre de fleurs', de: 'Blumenbeet', it: 'Aiuola fiorita', id: 'Taman bunga', ja: '花壇', hi: 'फूलों की क्यारी' },
        size: [1, 1], cost: 40, buildMin: 1,
      },
      {
        id: 'estatua', kind: 'deco', icon: '🗿', art: 'assets/templo/deco-estatua.webp',
        name: { pt: 'Estátua do templo', en: 'Temple statue', es: 'Estatua del templo', fr: 'Statue du temple', de: 'Tempelstatue', it: 'Statua del tempio', id: 'Patung kuil', ja: '神殿の石像', hi: 'मंदिर की मूर्ति' },
        size: [2, 1], cost: 250, buildMin: 20, max: 2,
      },

    ],

    // TEXTOS nos 8 idiomas do Lost Relics (pt, en, es, fr, de, it, id, ja)
    texts: {
      pt: {
        title: 'Templo', tabHarvest: 'Colheita', tabPets: 'Mascotes', coins: 'Moedas',
        edit: 'Editar', done: 'Pronto', cancel: 'Cancelar', close: 'Fechar', back: 'Voltar',
        plant: 'Plantar', water: 'Regar', fertilize: 'Adubar', harvest: 'Colher', remove: 'Remover', move: 'Mover', build: 'Construir',
        free: 'grátis', ready: 'Colher!', building: 'Em obras', growing: 'Crescendo', empty: 'Plantar', min: 'min', hour: 'h',
        foodTitle: 'Celeiro', petsTitle: 'Mascotes', shopTitle: 'Loja do Templo', waterStock: 'Água', nextIn: 'próxima em',
        feed: 'Alimentar', level: 'Nível', maxLevel: 'Nível máximo', bonusWin: '+{n}% moedas por vitória', bonusEnergy: '+{n} energia máx.',
        noHouse: 'Construa a casinha em Colheita → Editar', houseBuilding: 'Casinha em obras', goBuild: 'Ir construir',
        expand: 'Expandir terreno', expanding: 'Terreno em obras', addItem: '+ Item',
      zoomIn: 'Aproximar', zoomOut: 'Afastar', zoomFit: 'Centralizar',
      expandShort: 'Expandir', expandInfo: '+{n} canteiros · obra de {t}', expandInstant: '+{n} canteiros · na hora', expandConfirm: 'Abrir área', plotsLbl: 'Canteiros', expandPrev: "Abra a área anterior primeiro",
        pick: 'Toque num espaço livre para colocar', pickMove: 'Toque num espaço livre para mover',
        gotHarvest: 'Colheu +{n} {food}', fed: '{pet} comeu {food}! +{xp} XP', levelUp: '{pet} subiu de nível!',
        dailyTitle: 'Metas de hoje', claim: 'Resgatar', claimed: 'Feito', streak: '{n}d seguidos', templeLvl: 'Templo Nv. {n}',
        petHint: 'Colha comida na Colheita para alimentar e evoluir seus mascotes.',
        err_coins: 'Moedas insuficientes', err_busy: 'Esse espaço está ocupado', err_water: 'Sem água agora', err_max: 'Limite atingido',
        err_notready: 'Ainda não está pronto', err_food: 'Sem essa comida', err_nohouse: 'Construa a casinha primeiro', err_removeplot: 'Colha antes de remover',
        err_norem: 'Esse item não pode ser removido', err_expand: 'Terreno já no máximo ou em obras', err_other: 'Não foi possível',
        social: 'Visitar amigos (em breve)', socialNote: 'Em breve: visitar templos, regar plantações e presentear mascotes.',
        refund: 'devolve', sell: 'Vender',
      },
      en: {
        title: 'Temple', tabHarvest: 'Harvest', tabPets: 'Pets', coins: 'Coins',
        edit: 'Edit', done: 'Done', cancel: 'Cancel', close: 'Close', back: 'Back',
        plant: 'Plant', water: 'Water', fertilize: 'Fertilize', harvest: 'Harvest', remove: 'Remove', move: 'Move', build: 'Build',
        free: 'free', ready: 'Harvest!', building: 'Building', growing: 'Growing', empty: 'Plant', min: 'min', hour: 'h',
        foodTitle: 'Barn', petsTitle: 'Pets', shopTitle: 'Temple Shop', waterStock: 'Water', nextIn: 'next in',
        feed: 'Feed', level: 'Level', maxLevel: 'Max level', bonusWin: '+{n}% coins per win', bonusEnergy: '+{n} max energy',
        noHouse: 'Build the hut in Harvest → Edit', houseBuilding: 'Hut building', goBuild: 'Build now',
        expand: 'Expand land', expanding: 'Expanding', addItem: '+ Item',
      zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomFit: 'Fit view',
      expandShort: 'Expand', expandInfo: '+{n} plots · {t} to build', expandInstant: '+{n} plots · instant', expandConfirm: 'Open area', plotsLbl: 'Plots', expandPrev: "Open the previous area first",
        pick: 'Tap an open spot to place it', pickMove: 'Tap an open spot to move it',
        gotHarvest: 'Harvested +{n} {food}', fed: '{pet} ate {food}! +{xp} XP', levelUp: '{pet} leveled up!',
        dailyTitle: "Today's goals", claim: 'Claim', claimed: 'Done', streak: '{n}d streak', templeLvl: 'Temple Lv. {n}',
        petHint: 'Harvest food in Harvest to feed and level up your pets.',
        err_coins: 'Not enough coins', err_busy: 'That spot is taken', err_water: 'No water right now', err_max: 'Limit reached',
        err_notready: 'Not ready yet', err_food: 'No food left', err_nohouse: 'Build the hut first', err_removeplot: 'Harvest before removing',
        err_norem: 'This item cannot be removed', err_expand: 'Land maxed or expanding', err_other: 'Could not do that',
        social: 'Visit friends (soon)', socialNote: 'Coming soon: visit temples, water crops and gift food to pets.',
        refund: 'refunds', sell: 'Sell',
      },
      es: {
        title: 'Templo', tabHarvest: 'Cosecha', tabPets: 'Mascotas', coins: 'Monedas',
        edit: 'Editar', done: 'Listo', cancel: 'Cancelar', close: 'Cerrar', back: 'Volver',
        plant: 'Plantar', water: 'Regar', fertilize: 'Abonar', harvest: 'Cosechar', remove: 'Quitar', move: 'Mover', build: 'Construir',
        free: 'gratis', ready: '¡Cosechar!', building: 'En obras', growing: 'Creciendo', empty: 'Plantar', min: 'min', hour: 'h',
        foodTitle: 'Granero', petsTitle: 'Mascotas', shopTitle: 'Tienda del Templo', waterStock: 'Agua', nextIn: 'próxima en',
        feed: 'Alimentar', level: 'Nivel', maxLevel: 'Nivel máximo', bonusWin: '+{n}% monedas por victoria', bonusEnergy: '+{n} energía máx.',
        noHouse: 'Construye su casa en Cosecha → Editar', houseBuilding: 'Casa en obras', goBuild: 'Ir a construir',
        expand: 'Ampliar terreno', expanding: 'Ampliando', addItem: '+ Objeto',
      zoomIn: 'Acercar', zoomOut: 'Alejar', zoomFit: 'Centrar',
      expandShort: 'Ampliar', expandInfo: '+{n} parcelas · obra de {t}', expandInstant: '+{n} parcelas · al instante', expandConfirm: 'Abrir zona', plotsLbl: 'Parcelas', expandPrev: "Abre primero la zona anterior",
        pick: 'Toca un espacio libre para colocar', pickMove: 'Toca un espacio libre para mover',
        gotHarvest: 'Cosechaste +{n} {food}', fed: '¡{pet} comió {food}! +{xp} XP', levelUp: '¡{pet} subió de nivel!',
        dailyTitle: 'Metas de hoy', claim: 'Reclamar', claimed: 'Listo', streak: '{n}d seguidos', templeLvl: 'Templo Nv. {n}',
        petHint: 'Cosecha comida para alimentar y subir de nivel a tus mascotas.',
        err_coins: 'Monedas insuficientes', err_busy: 'Espacio ocupado', err_water: 'Sin agua ahora', err_max: 'Límite alcanzado',
        err_notready: 'Aún no está listo', err_food: 'Sin esa comida', err_nohouse: 'Construye la casa primero', err_removeplot: 'Cosecha antes de quitar',
        err_norem: 'No se puede quitar', err_expand: 'Terreno al máximo o en obras', err_other: 'No fue posible',
        social: 'Visitar amigos (pronto)', socialNote: 'Pronto: visitar templos, regar cultivos y regalar comida.',
        refund: 'devuelve', sell: 'Vender',
      },
      fr: {
        title: 'Temple', tabHarvest: 'Récolte', tabPets: 'Compagnons', coins: 'Pièces',
        edit: 'Éditer', done: 'Terminé', cancel: 'Annuler', close: 'Fermer', back: 'Retour',
        plant: 'Planter', water: 'Arroser', fertilize: 'Fertiliser', harvest: 'Récolter', remove: 'Retirer', move: 'Déplacer', build: 'Construire',
        free: 'gratuit', ready: 'Récolter !', building: 'En chantier', growing: 'Pousse', empty: 'Planter', min: 'min', hour: 'h',
        foodTitle: 'Grenier', petsTitle: 'Compagnons', shopTitle: 'Boutique du Temple', waterStock: 'Eau', nextIn: 'prochaine dans',
        feed: 'Nourrir', level: 'Niveau', maxLevel: 'Niveau max', bonusWin: '+{n}% pièces par victoire', bonusEnergy: '+{n} énergie max',
        noHouse: 'Construis l’abri dans Récolte → Éditer', houseBuilding: 'Abri en chantier', goBuild: 'Construire',
        expand: 'Agrandir le terrain', expanding: 'Agrandissement', addItem: '+ Objet',
      zoomIn: 'Zoom avant', zoomOut: 'Zoom arrière', zoomFit: 'Centrer',
      expandShort: 'Agrandir', expandInfo: '+{n} parcelles · chantier de {t}', expandInstant: '+{n} parcelles · immédiat', expandConfirm: 'Ouvrir la zone', plotsLbl: 'Parcelles', expandPrev: "Ouvrez d’abord la zone précédente",
        pick: 'Touche une case libre pour placer', pickMove: 'Touche une case libre pour déplacer',
        gotHarvest: 'Récolté +{n} {food}', fed: '{pet} a mangé {food} ! +{xp} XP', levelUp: '{pet} monte de niveau !',
        dailyTitle: 'Objectifs du jour', claim: 'Récupérer', claimed: 'Fait', streak: '{n}j de suite', templeLvl: 'Temple Nv. {n}',
        petHint: 'Récolte de la nourriture pour nourrir et faire évoluer tes compagnons.',
        err_coins: 'Pièces insuffisantes', err_busy: 'Case occupée', err_water: 'Plus d’eau', err_max: 'Limite atteinte',
        err_notready: 'Pas encore prêt', err_food: 'Plus de cette nourriture', err_nohouse: 'Construis l’abri d’abord', err_removeplot: 'Récolte avant de retirer',
        err_norem: 'Impossible de retirer', err_expand: 'Terrain au max ou en chantier', err_other: 'Action impossible',
        social: 'Visiter des amis (bientôt)', socialNote: 'Bientôt : visiter les temples, arroser et offrir de la nourriture.',
        refund: 'rend', sell: 'Vendre',
      },
      de: {
        title: 'Tempel', tabHarvest: 'Ernte', tabPets: 'Begleiter', coins: 'Münzen',
        edit: 'Bauen', done: 'Fertig', cancel: 'Abbrechen', close: 'Schließen', back: 'Zurück',
        plant: 'Pflanzen', water: 'Gießen', fertilize: 'Düngen', harvest: 'Ernten', remove: 'Entfernen', move: 'Bewegen', build: 'Bauen',
        free: 'gratis', ready: 'Ernten!', building: 'Im Bau', growing: 'Wächst', empty: 'Pflanzen', min: 'Min.', hour: 'Std.',
        foodTitle: 'Vorrat', petsTitle: 'Begleiter', shopTitle: 'Tempel-Shop', waterStock: 'Wasser', nextIn: 'nächstes in',
        feed: 'Füttern', level: 'Stufe', maxLevel: 'Max. Stufe', bonusWin: '+{n}% Münzen pro Sieg', bonusEnergy: '+{n} max. Energie',
        noHouse: 'Baue die Hütte unter Ernte → Bauen', houseBuilding: 'Hütte im Bau', goBuild: 'Jetzt bauen',
        expand: 'Fläche erweitern', expanding: 'Wird erweitert', addItem: '+ Objekt',
      zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', zoomFit: 'Zentrieren',
      expandShort: 'Erweitern', expandInfo: '+{n} Beete · Bauzeit {t}', expandInstant: '+{n} Beete · sofort', expandConfirm: 'Gebiet freischalten', plotsLbl: 'Beete', expandPrev: "Schalte zuerst das vorherige Gebiet frei",
        pick: 'Tippe auf ein freies Feld', pickMove: 'Tippe auf das neue Feld',
        gotHarvest: '+{n} {food} geerntet', fed: '{pet} fraß {food}! +{xp} XP', levelUp: '{pet} ist aufgestiegen!',
        dailyTitle: 'Tagesziele', claim: 'Abholen', claimed: 'Fertig', streak: '{n}T Serie', templeLvl: 'Tempel St. {n}',
        petHint: 'Ernte Futter, um deine Begleiter zu stärken.',
        err_coins: 'Nicht genug Münzen', err_busy: 'Feld belegt', err_water: 'Kein Wasser mehr', err_max: 'Limit erreicht',
        err_notready: 'Noch nicht fertig', err_food: 'Kein Futter da', err_nohouse: 'Erst Hütte bauen', err_removeplot: 'Erst ernten',
        err_norem: 'Kann nicht entfernt werden', err_expand: 'Bereits max. oder im Bau', err_other: 'Nicht möglich',
        social: 'Freunde besuchen (bald)', socialNote: 'Bald: Tempel besuchen, gießen und Futter schenken.',
        refund: 'erstattet', sell: 'Verkaufen',
      },
      it: {
        title: 'Tempio', tabHarvest: 'Raccolto', tabPets: 'Compagni', coins: 'Monete',
        edit: 'Modifica', done: 'Fatto', cancel: 'Annulla', close: 'Chiudi', back: 'Indietro',
        plant: 'Pianta', water: 'Annaffia', fertilize: 'Concima', harvest: 'Raccogli', remove: 'Rimuovi', move: 'Sposta', build: 'Costruisci',
        free: 'gratis', ready: 'Raccogli!', building: 'In costruzione', growing: 'Cresce', empty: 'Pianta', min: 'min', hour: 'h',
        foodTitle: 'Dispensa', petsTitle: 'Compagni', shopTitle: 'Negozio del Tempio', waterStock: 'Acqua', nextIn: 'prossima tra',
        feed: 'Nutri', level: 'Livello', maxLevel: 'Livello max', bonusWin: '+{n}% monete per vittoria', bonusEnergy: '+{n} energia max',
        noHouse: 'Costruisci la tana in Raccolto → Modifica', houseBuilding: 'Tana in costruzione', goBuild: 'Costruisci',
        expand: 'Espandi terreno', expanding: 'In espansione', addItem: '+ Oggetto',
      zoomIn: 'Ingrandisci', zoomOut: 'Riduci', zoomFit: 'Centra',
      expandShort: 'Espandi', expandInfo: '+{n} aiuole · lavori di {t}', expandInstant: '+{n} aiuole · subito', expandConfirm: 'Apri area', plotsLbl: 'Aiuole', expandPrev: "Sblocca prima l’area precedente",
        pick: 'Tocca uno spazio libero per posizionare', pickMove: 'Tocca uno spazio libero per spostare',
        gotHarvest: 'Raccolto +{n} {food}', fed: '{pet} ha mangiato {food}! +{xp} XP', levelUp: '{pet} è salito di livello!',
        dailyTitle: 'Obiettivi di oggi', claim: 'Riscatta', claimed: 'Fatto', streak: '{n}g di fila', templeLvl: 'Tempio Lv. {n}',
        petHint: 'Raccogli cibo per nutrire e potenziare i tuoi compagni.',
        err_coins: 'Monete insufficienti', err_busy: 'Spazio occupato', err_water: 'Senz’acqua ora', err_max: 'Limite raggiunto',
        err_notready: 'Non è ancora pronto', err_food: 'Cibo esaurito', err_nohouse: 'Costruisci prima la tana', err_removeplot: 'Raccogli prima di rimuovere',
        err_norem: 'Non rimovibile', err_expand: 'Terreno al massimo o in costruzione', err_other: 'Non possibile',
        social: 'Visita amici (presto)', socialNote: 'Presto: visita templi, annaffia e regala cibo ai compagni.',
        refund: 'rimborsa', sell: 'Vendi',
      },
      id: {
        title: 'Kuil', tabHarvest: 'Panen', tabPets: 'Hewan', coins: 'Koin',
        edit: 'Edit', done: 'Selesai', cancel: 'Batal', close: 'Tutup', back: 'Kembali',
        plant: 'Tanam', water: 'Siram', fertilize: 'Pupuk', harvest: 'Panen', remove: 'Hapus', move: 'Pindah', build: 'Bangun',
        free: 'gratis', ready: 'Panen!', building: 'Dibangun', growing: 'Tumbuh', empty: 'Tanam', min: 'mnt', hour: 'j',
        foodTitle: 'Lumbung', petsTitle: 'Hewan', shopTitle: 'Toko Kuil', waterStock: 'Air', nextIn: 'berikutnya',
        feed: 'Beri makan', level: 'Level', maxLevel: 'Level maks', bonusWin: '+{n}% koin per menang', bonusEnergy: '+{n} energi maks',
        noHouse: 'Bangun rumah di Panen → Edit', houseBuilding: 'Rumah dibangun', goBuild: 'Bangun sekarang',
        expand: 'Perluas lahan', expanding: 'Diperluas', addItem: '+ Item',
      zoomIn: 'Perbesar', zoomOut: 'Perkecil', zoomFit: 'Tengahkan',
      expandShort: 'Perluas', expandInfo: '+{n} petak · dibangun {t}', expandInstant: '+{n} petak · langsung', expandConfirm: 'Buka area', plotsLbl: 'Petak', expandPrev: "Buka area sebelumnya dulu",
        pick: 'Ketuk petak kosong untuk memasang', pickMove: 'Ketuk petak kosong untuk memindah',
        gotHarvest: 'Panen +{n} {food}', fed: '{pet} makan {food}! +{xp} XP', levelUp: '{pet} naik level!',
        dailyTitle: 'Target hari ini', claim: 'Ambil', claimed: 'Selesai', streak: '{n}h beruntun', templeLvl: 'Kuil Lv. {n}',
        petHint: 'Panen makanan untuk memberi makan dan menaikkan level hewanmu.',
        err_coins: 'Koin kurang', err_busy: 'Petak terisi', err_water: 'Air habis', err_max: 'Batas tercapai',
        err_notready: 'Belum siap', err_food: 'Makanan habis', err_nohouse: 'Bangun rumah dulu', err_removeplot: 'Panen dulu sebelum hapus',
        err_norem: 'Item ini tidak bisa dihapus', err_expand: 'Lahan maks atau sedang dibangun', err_other: 'Tidak bisa',
        social: 'Kunjungi teman (segera)', socialNote: 'Segera: kunjungi kuil, siram tanaman, dan beri hadiah makanan.',
        refund: 'kembali', sell: 'Jual',
      },
      ja: {
        title: '神殿', tabHarvest: '収穫', tabPets: 'ペット', coins: 'コイン',
        edit: '編集', done: '完了', cancel: 'キャンセル', close: '閉じる', back: '戻る',
        plant: '植える', water: '水やり', fertilize: '肥料', harvest: '収穫', remove: '撤去', move: '移動', build: '建設',
        free: '無料', ready: '収穫！', building: '建設中', growing: '育成中', empty: '植える', min: '分', hour: '時間',
        foodTitle: '倉庫', petsTitle: 'ペット', shopTitle: '神殿ショップ', waterStock: '水', nextIn: '次まで',
        feed: 'えさやり', level: 'Lv.', maxLevel: '最大レベル', bonusWin: '勝利コイン +{n}%', bonusEnergy: '最大エネルギー +{n}',
        noHouse: '収穫 → 編集 でおうちを建てよう', houseBuilding: 'おうち建設中', goBuild: '建てに行く',
        expand: '土地を広げる', expanding: '拡張中', addItem: '+ アイテム',
      zoomIn: '拡大', zoomOut: '縮小', zoomFit: '中央に戻す',
      expandShort: '拡張', expandInfo: '+{n}区画 · 工事 {t}', expandInstant: '+{n}区画 · すぐ完了', expandConfirm: 'エリアを開く', plotsLbl: '区画', expandPrev: "先に前のエリアを開放してください",
        pick: '空いているマスをタップして配置', pickMove: '移動先の空きマスをタップ',
        gotHarvest: '{food} +{n} を収穫！', fed: '{pet}が{food}を食べた！ +{xp} XP', levelUp: '{pet}がレベルアップ！',
        dailyTitle: '今日の目標', claim: '受け取る', claimed: '達成', streak: '{n}日連続', templeLvl: '神殿 Lv.{n}',
        petHint: '収穫で作った食べ物をあげてペットを育てよう。',
        err_coins: 'コインが足りません', err_busy: 'その場所は埋まっています', err_water: '水が足りません', err_max: '上限に達しました',
        err_notready: 'まだ準備できていません', err_food: '食べ物が足りません', err_nohouse: '先におうちを建ててね', err_removeplot: '先に収穫してね',
        err_norem: '撤去できません', err_expand: '最大サイズか拡張中です', err_other: '実行できませんでした',
        social: 'フレンド訪問（準備中）', socialNote: '近日公開：神殿を訪問して水やりやプレゼントができます。',
        refund: '返還', sell: '売る',
      },
      hi: {
        title: 'मंदिर', tabHarvest: 'फ़सल', tabPets: 'पालतू', coins: 'सिक्के',
        edit: 'बदलें', done: 'पूरा', cancel: 'रद्द', close: 'बंद', back: 'वापस',
        plant: 'बोएँ', water: 'पानी', fertilize: 'खाद', harvest: 'काटें', remove: 'हटाएँ', move: 'खिसकाएँ', build: 'बनाएँ',
        free: 'मुफ़्त', ready: 'तैयार!', building: 'बन रहा है', growing: 'बढ़ रहा है', empty: 'बोएँ', min: 'मिनट', hour: 'घंटा',
        foodTitle: 'भंडार', petsTitle: 'पालतू', shopTitle: 'मंदिर शॉप', waterStock: 'पानी', nextIn: 'अगला',
        feed: 'खिलाएँ', level: 'ले.', maxLevel: 'अधिकतम लेवल', bonusWin: 'जीत सिक्के +{n}%', bonusEnergy: 'अधिकतम ऊर्जा +{n}',
        noHouse: 'फ़सल → बदलें में घर बनाएँ', houseBuilding: 'घर बन रहा है', goBuild: 'बनाने जाएँ',
        expand: 'ज़मीन बढ़ाएँ', expanding: 'बढ़ रही है', addItem: '+ सामान',
        zoomIn: 'बड़ा', zoomOut: 'छोटा', zoomFit: 'बीच में',
        expandShort: 'विस्तार', expandInfo: '+{n} क्यारी · बनती है {t}', expandInstant: '+{n} क्यारी · तुरंत', expandConfirm: 'एरिया खोलें', plotsLbl: 'क्यारी', expandPrev: 'पहले पिछला एरिया खोलें',
        pick: 'रखने के लिए खाली क्यारी पर टैप करें', pickMove: 'खिसकाने के लिए खाली क्यारी पर टैप करें',
        gotHarvest: '{food} +{n} काटा!', fed: '{pet} ने {food} खाया! +{xp} XP', levelUp: '{pet} का लेवल बढ़ा!',
        dailyTitle: 'आज का लक्ष्य', claim: 'पाएँ', claimed: 'पूरा', streak: '{n} दिन लगातार', templeLvl: 'मंदिर ले. {n}',
        petHint: 'फ़सल से बना खाना देकर पालतू को बड़ा करें।',
        err_coins: 'सिक्के कम हैं', err_busy: 'जगह भरी है', err_water: 'पानी खत्म', err_max: 'सीमा पूरी',
        err_notready: 'अभी तैयार नहीं', err_food: 'खाना खत्म', err_nohouse: 'पहले घर बनाएँ', err_removeplot: 'हटाने से पहले फ़सल काटें',
        err_norem: 'यह सामान हट नहीं सकता', err_expand: 'अधिकतम आकार या निर्माण जारी', err_other: 'नहीं हो सका',
        social: 'मित्र भेंट (जल्द)', socialNote: 'जल्द: मंदिर भेंट कर पानी दें और खाने का तोहफ़ा दें।',
        refund: 'वापस', sell: 'बेचें',
      },
    },
  };
  // Textos do Reino (8 idiomas)
  const FT = {"ja":"ドラッグして畑を探索。コインで新しいエリアを開放しよう。","id":"Geser untuk menjelajahi ladang; buka area baru dengan koin.","es":"Arrastra para explorar el campo; abre áreas nuevas con monedas.","fr":"Fais glisser pour explorer le champ ; ouvre de nouvelles zones avec des pièces.","de":"Ziehen, um das Feld zu erkunden; neue Bereiche mit Münzen freischalten.","en":"Drag to explore the field; unlock new areas with coins.","it":"Trascina per esplorare il campo; sblocca nuove aree con le monete.","pt":"Arraste para explorar o campo; abra novas áreas com moedas.","hi":"खींचकर खेत देखें; सिक्कों से नए एरिया खोलें।"};
  const ZT = {"pt":"Toque num mascote para alimentar.","en":"Tap a pet to feed it.","es":"Toca una mascota para alimentarla.","fr":"Touche un compagnon pour le nourrir.","de":"Tippe auf einen Begleiter, um ihn zu füttern.","it":"Tocca un compagno per dargli da mangiare.","id":"Ketuk hewan untuk memberinya makan.","ja":"ペットをタップしてごはんをあげよう。","hi":"खिलाने के लिए किसी पालतू पर टैप करें।"};
  const KT = {"pt":["Reino","Gaste moedas para reerguer o templo, peça por peça.","Reformar","Pronto","Etapa {n} de {m}","Reino restaurado!","{part}: concluído!"],"en":["Kingdom","Spend coins to rebuild the temple, piece by piece.","Rebuild","Done","Stage {n} of {m}","Kingdom restored!","{part}: done!"],"es":["Reino","Gasta monedas para reconstruir el templo, pieza a pieza.","Reformar","Listo","Etapa {n} de {m}","¡Reino restaurado!","{part}: ¡listo!"],"fr":["Royaume","Dépense des pièces pour rebâtir le temple, pierre après pierre.","Rebâtir","Fait","Étape {n} sur {m}","Royaume restauré !","{part} : terminé !"],"de":["Reich","Gib Münzen aus, um den Tempel Stück für Stück aufzubauen.","Aufbauen","Fertig","Etappe {n} von {m}","Reich wiederhergestellt!","{part}: fertig!"],"it":["Regno","Spendi monete per ricostruire il tempio, pezzo dopo pezzo.","Ricostruisci","Fatto","Fase {n} di {m}","Regno restaurato!","{part}: completato!"],"id":["Kerajaan","Belanjakan koin untuk membangun kembali kuil, bagian demi bagian.","Bangun","Selesai","Tahap {n} dari {m}","Kerajaan pulih!","{part}: selesai!"],"ja":["王国","コインを使って神殿を少しずつ再建しよう。","再建","完了","ステージ {n}/{m}","王国が復活！","{part}：完了！"],"hi":["राज्य","सिक्के खर्च कर मंदिर को टुकड़ा-टुकड़ा फिर बनाएँ।","फिर बनाएँ","पूरा","चरण {n} / {m}","राज्य फिर बन गया!","{part}: पूरा!"]};
  const AT = { pt: 'Adotar', en: 'Adopt', es: 'Adoptar', fr: 'Adopter', de: 'Adoptieren', it: 'Adotta', id: 'Adopsi', ja: '迎える', hi: 'गोद लें' };
  const LT = {
    pt: ['Reino Nv. {n}', 'Requer Reino Nv. {n}', 'Libera: {txt}', 'Bananeira + novo lote na Colheita', 'Macaquinho + novo lote na Colheita', 'Novos lotes avançados na Colheita', 'Lotes do topo da Colheita'],
    en: ['Kingdom Lv. {n}', 'Requires Kingdom Lv. {n}', 'Unlocks: {txt}', 'Banana tree + new Harvest plot', 'Little Monkey + new Harvest plot', 'Advanced Harvest plots', 'Top Harvest plots'],
    es: ['Reino Nv. {n}', 'Requiere Reino Nv. {n}', 'Desbloquea: {txt}', 'Platanero + nuevo lote en Cosecha', 'Monito + nuevo lote en Cosecha', 'Lotes avanzados en Cosecha', 'Lotes superiores en Cosecha'],
    fr: ['Royaume Niv. {n}', 'Requiert Royaume Niv. {n}', 'Débloque : {txt}', 'Bananier + nouveau lot Récolte', 'Petit Singe + nouveau lot Récolte', 'Lots avancés de Récolte', 'Lots du sommet de Récolte'],
    de: ['Reich Lv. {n}', 'Erfordert Reich Lv. {n}', 'Schaltet frei: {txt}', 'Bananenbaum + neues Ernte-Feld', 'Kleiner Affe + neues Ernte-Feld', 'Erweiterte Ernte-Felder', 'Obere Ernte-Felder'],
    it: ['Regno Lv. {n}', 'Richiede Regno Lv. {n}', 'Sblocca: {txt}', 'Banano + nuovo lotto Raccolto', 'Scimmietta + nuovo lotto Raccolto', 'Lotti avanzati del Raccolto', 'Lotti in cima al Raccolto'],
    id: ['Kerajaan Lv. {n}', 'Perlu Kerajaan Lv. {n}', 'Buka: {txt}', 'Pohon pisang + petak Panen baru', 'Monyet Kecil + petak Panen baru', 'Petak Panen lanjutan', 'Petak Panen puncak'],
    ja: ['王国 Lv.{n}', '王国 Lv.{n} が必要', '解放：{txt}', 'バナナの木＋収穫の新しい区画', '子ザル＋収穫の新しい区画', '収穫の上級区画', '収穫の最上段区画'],
    hi: ['राज्य ले. {n}', 'ज़रूरी: राज्य ले. {n}', 'खोलता है: {txt}', 'केले का पेड़ + फ़सल की नई क्यारी', 'छोटा बंदर + फ़सल की नई क्यारी', 'फ़सल की उन्नत क्यारियाँ', 'फ़सल की सबसे ऊपरी क्यारियाँ'],
  };
  Object.keys(KT).forEach((l) => {
    const a = KT[l], b = LT[l];
    Object.assign(DATA.texts[l], {
      fieldHint: FT[l], zooHint: ZT[l],
      tabKingdom: a[0], kingdomHint: a[1], kingdomBuy: a[2], kingdomDone: a[3], kingdomStage: a[4], kingdomAll: a[5], kingdomBought: a[6],
      adoptPet: AT[l], needKingdom: b[0], err_kingdom: b[1], kingdomUnlockFmt: b[2],
      ku_2: b[3], ku_3: b[4], ku_4: b[5], ku_5: b[6],
    });
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  root.COLHEITA_DATA = DATA;
})(typeof window !== 'undefined' ? window : globalThis);

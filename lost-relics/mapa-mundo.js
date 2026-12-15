// Mundo e áreas. Configuração e progresso são independentes da câmera e do HUD.
(function (root) {
  'use strict';
  const keys = ['mundo_selva', 'area_templo_onca', 'area_ponte_cachoeira', 'area_mercado_pedra',
    'area_jogo_bola', 'area_observatorio', 'area_aldeia_araras', 'area_bosque_cacau',
    'area_portal_serpente', 'locked', 'soon', 'chest', 'claimed', 'retry'];
  const labels = {
    pt: ['Selva', 'Templo da Onça', 'Ponte da Cachoeira', 'Mercado de Pedra', 'Campo do Jogo de Bola',
      'Observatório das Estrelas', 'Aldeia das Araras', 'Bosque do Cacau', 'Portal da Serpente Emplumada',
      'Complete a área anterior', 'Em breve', 'Baú da área', 'Resgatado', 'Tentar de novo'],
    en: ['Jungle', 'Jaguar Temple', 'Waterfall Bridge', 'Stone Market', 'Ball Court',
      'Star Observatory', 'Macaw Village', 'Cacao Grove', 'Gate of the Feathered Serpent',
      'Complete the previous area', 'Coming soon', 'Area chest', 'Claimed', 'Retry'],
    es: ['Selva', 'Templo del Jaguar', 'Puente de la Cascada', 'Mercado de Piedra', 'Cancha de Pelota',
      'Observatorio de las Estrellas', 'Aldea de los Guacamayos', 'Bosque del Cacao', 'Portal de la Serpiente Emplumada',
      'Completa la zona anterior', 'Próximamente', 'Cofre de la zona', 'Recogido', 'Reintentar'],
    fr: ['Jungle', 'Temple du Jaguar', 'Pont de la Cascade', 'Marché de Pierre', 'Terrain de jeu de balle',
      'Observatoire des Étoiles', 'Village des Aras', 'Bois des Cacaoyers', 'Portail du Serpent à plumes',
      'Terminez la zone précédente', 'Bientôt', 'Coffre de la zone', 'Récupéré', 'Réessayer'],
    de: ['Dschungel', 'Jaguartempel', 'Wasserfallbrücke', 'Steinmarkt', 'Ballspielplatz',
      'Sternwarte', 'Aradorf', 'Kakaowald', 'Tor der gefiederten Schlange',
      'Schließe das vorherige Gebiet ab', 'Demnächst', 'Gebietstruhe', 'Abgeholt', 'Erneut versuchen'],
    it: ['Giungla', 'Tempio del Giaguaro', 'Ponte della Cascata', 'Mercato di Pietra', 'Campo da gioco della palla',
      'Osservatorio delle Stelle', 'Villaggio degli Ara', 'Bosco del Cacao', 'Portale del Serpente Piumato',
      'Completa la zona precedente', 'In arrivo', 'Forziere della zona', 'Riscattato', 'Riprova'],
    id: ['Rimba', 'Kuil Jaguar', 'Jembatan Air Terjun', 'Pasar Batu', 'Lapangan Bola',
      'Observatorium Bintang', 'Desa Makaw', 'Hutan Kakao', 'Gerbang Ular Berbulu',
      'Selesaikan area sebelumnya', 'Segera hadir', 'Peti area', 'Sudah diambil', 'Coba lagi'],
    ja: ['ジャングル', 'ジャガーの神殿', '滝の橋', '石の市場', '球戯場', '星の観測所', 'コンゴウインコの村',
      'カカオの森', '羽毛の蛇の門', '前のエリアを完成させてください', '近日公開', 'エリアの宝箱', '受取済み', '再試行'],
    hi: ['जंगल', 'जगुआर मंदिर', 'झरने का पुल', 'पत्थर का बाज़ार', 'गेंद के खेल का मैदान', 'तारों की वेधशाला',
      'मकाओ तोतों का गाँव', 'कोको का वन', 'पंखों वाले साँप का द्वार', 'पिछला क्षेत्र पूरा करें', 'जल्द आ रहा है',
      'क्षेत्र का खज़ाना', 'मिल चुका है', 'फिर कोशिश करें'],
  };
  // Área 1 (Templo da Onça): nomes das construções no Mapa Único, mesmas 9 línguas.
  const AREA1_KEYS = ['area1_fonte', 'area1_estatuas', 'area1_escadaria', 'area1_topo', 'area1_jardins'];
  const AREA1_LABELS = {
    pt: ['Fonte', 'Estátuas de Onça', 'Escadaria', 'Templo do Topo', 'Jardins'],
    en: ['Fountain', 'Jaguar Statues', 'Staircase', 'Temple Top', 'Gardens'],
    es: ['Fuente', 'Estatuas de Jaguar', 'Escalinata', 'Cima del Templo', 'Jardines'],
    fr: ['Fontaine', 'Statues de Jaguar', 'Escalier', 'Sommet du Temple', 'Jardins'],
    de: ['Brunnen', 'Jaguar-Statuen', 'Treppe', 'Tempelspitze', 'Gärten'],
    it: ['Fontana', 'Statue di Giaguaro', 'Scalinata', 'Cima del Tempio', 'Giardini'],
    id: ['Air Mancur', 'Patung Jaguar', 'Tangga', 'Puncak Kuil', 'Taman'],
    ja: ['泉', 'ジャガーの像', '階段', '神殿の頂', '庭園'],
    hi: ['फव्वारा', 'जगुआर मूर्तियाँ', 'सीढ़ियाँ', 'मंदिर का शिखर', 'बगीचे'],
  };
  // Área 2 (Ponte da Cachoeira): nomes das construções, mesmas 9 línguas (pt do config é a referência).
  const AREA2_KEYS = ['area2_portais', 'area2_lago_ninfeias', 'area2_mirante', 'area2_ponte_arco'];
  const AREA2_LABELS = {
    pt: ['Portais da Ponte', 'Lago das Ninfeias', 'Mirante da Cachoeira', 'Ponte em Arco'],
    en: ['Bridge Portals', 'Water Lily Lake', 'Waterfall Lookout', 'Arch Bridge'],
    es: ['Portales del Puente', 'Lago de Nenúfares', 'Mirador de la Cascada', 'Puente en Arco'],
    fr: ['Portails du Pont', 'Lac aux Nymphéas', 'Belvédère de la Cascade', 'Pont en Arc'],
    de: ['Pforten der Brücke', 'Seerosen-See', 'Wasserfall-Aussichtspunkt', 'Bogenbrücke'],
    it: ['Portali del Ponte', 'Lago delle Ninfee', 'Belvedere della Cascata', 'Ponte ad Arco'],
    id: ['Portal Jembatan', 'Danau Teratai', 'Menara Pandang Air Terjun', 'Jembatan Melengkung'],
    ja: ['橋のポータル', '睡蓮の湖', '滝の見晴らし台', 'アーチ橋'],
    hi: ['पुल के द्वार', 'नीलकमल झील', 'झरने की चौकी', 'मेहराबी पुल'],
  };
  // Mensagens de conclusão por área nos 9 idiomas (fallback genérico para áreas sem texto dedicado).
  const DONE_KEYS = ['done_area_templo_onca', 'done_area_ponte_cachoeira', 'done_area'];
  const DONE_LABELS = {
    pt: ['Templo restaurado!', 'Ponte restaurada!', 'Área restaurada!'],
    en: ['Temple restored!', 'Bridge restored!', 'Area restored!'],
    es: ['¡Templo restaurado!', '¡Puente restaurado!', '¡Zona restaurada!'],
    fr: ['Temple restauré !', 'Pont restauré !', 'Zone restaurée !'],
    de: ['Tempel restauriert!', 'Brücke restauriert!', 'Gebiet restauriert!'],
    it: ['Tempio restaurato!', 'Ponte restaurato!', 'Zona restaurata!'],
    id: ['Kuil dipulihkan!', 'Jembatan dipulihkan!', 'Area dipulihkan!'],
    ja: ['神殿が修復された！', '橋が修復された！', 'エリアが修復された！'],
    hi: ['मंदिर की मरम्मत पूरी!', 'पुल की मरम्मत पूरी!', 'क्षेत्र की मरम्मत पूरी!'],
  };
  function translate(key, lang) {
    const i = keys.indexOf(key);
    if (i >= 0) return (labels[lang] || labels.en)[i];
    const i1 = AREA1_KEYS.indexOf(key);
    if (i1 >= 0) return (AREA1_LABELS[lang] || AREA1_LABELS.en)[i1];
    const j = AREA2_KEYS.indexOf(key);
    if (j >= 0) return (AREA2_LABELS[lang] || AREA2_LABELS.en)[j];
    const d = DONE_KEYS.indexOf(key);
    if (d >= 0) return (DONE_LABELS[lang] || DONE_LABELS.en)[d];
    return key;
  }
  function doneText(area, lang) {
    const key = area && area.nome_chave ? 'done_' + area.nome_chave : '';
    if (key && DONE_KEYS.includes(key)) return translate(key, lang);
    return translate('done_area', lang);
  }
  function world(config, templeData) {
    const areas = config.areas.map((a, index) => {
      if (a.id !== index + 1 || !Number.isInteger(a.construcoes) || a.construcoes < 1) throw Error('área inválida');
      const key = config.mundo + ':' + a.id;
      // templo numérico (mundo do Restaurar) ou chave de área (ex.: '1:2') no mesmo motor
      const parts = a.templo && (templeData?.mundos?.[a.templo] || templeData?.areas?.[a.templo])?.pecas;
      if (a.templo && parts?.length !== a.construcoes) throw Error('templo incompatível');
      if (a.templo && a.mapa_unico) {
        const up = a.mapa_unico.pecas;
        if (!Array.isArray(up) || up.length !== a.construcoes) throw Error('mapa_unico incompatível');
        for (const p of up) {
          if (!p?.id || !p.nome_chave || !Array.isArray(p.etapas) || p.etapas.length !== 5 || !Array.isArray(p.caixa) || p.caixa.length !== 4) {
            throw Error('peça do mapa_unico inválida');
          }
        }
      }
      const buildings = Array.from({ length: a.construcoes }, (_, i) => ({
        key: key + ':' + (i + 1), data: parts?.[i] || a.pecas?.[i] || null,
      }));
      return { ...a, key, buildings };
    });
    return { ...config, areas };
  }
  // O templo continua sendo a única fonte das etapas pagas, inclusive as antigas (2 a 4).
  function count(save, area) {
    return area.buildings.filter((b, i) => area.templo
      ? +save.restaurar?.[area.templo]?.p?.[i] >= 2
      : save.areaProgress?.[b.key] === 1).length;
  }
  const complete = (save, area) => count(save, area) === area.buildings.length;
  function current(save, w) {
    return w.areas.find(a => !complete(save, a)) || w.areas[w.areas.length - 1];
  }
  function migrate(save, w) {
    if (!save.areaProgress || typeof save.areaProgress !== 'object' || Array.isArray(save.areaProgress)) save.areaProgress = {};
    const key = w.mundo + ':seen', p = save.areaProgress;
    if (Number.isInteger(p[key]) && p[key] > 0 && p[key] <= current(save, w).id) return false;
    // O primeiro acesso de um save antigo já mostra a área ganha.
    p[key] = current(save, w).id;
    return true;
  }
  function build(save, w, id, piece) {
    const a = w.areas[id - 1], b = a?.buildings[piece - 1];
    if (!b || a.templo || current(save, w) !== a || complete(save, a)) return false;
    migrate(save, w);
    if (save.areaProgress[b.key]) return false;
    save.areaProgress[b.key] = 1;
    return true;
  }
  function claim(save, w, id) {
    const a = w.areas[id - 1];
    if (!a || id > current(save, w).id || !complete(save, a)) return null;
    const coins = a.bau?.coins ?? 0, blue = a.bau?.blue ?? 0;
    if (![coins, blue].every(v => Number.isSafeInteger(v) && v >= 0) || !(coins || blue)) return null;
    migrate(save, w);
    const key = a.key + ':chest';
    if (save.areaProgress[key] || save.blueWins?.[key]) return null;
    save.areaProgress[key] = 1;
    if (coins) {
      save.coins = (+save.coins || 0) + coins;
    }
    if (blue) {
      save.blueWins = { ...save.blueWins, [key]: blue };
      save.blue = (+save.blue || 0) + blue;
    }
    return { coins, blue };
  }

  // Coordenadas em pixels CSS, exceto os dados do mapa, que usam a resolução do PNG.
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  function camera(w, vw, vh, safe = null) {
    // Cover em tela cheia: zoom mínimo (1) sempre cobre toda a viewport sem faixas de fundo nem deformação.
    const { largura: W, altura: H } = w.mapa, scale = Math.max(vw / W, vh / H);
    const { zoom_min: min, zoom_max: max, zoom_inicial: initial = min } = w.camera;
    const z0 = clamp(initial, min, max);
    const topPad = Math.max(0, safe?.top || 0), botPad = Math.max(0, safe?.bottom || 0);
    const usableH = Math.max(1, vh - topPad - botPad);
    const centerY = topPad + usableH / 2;
    const limit = (d, extent) => clamp(d, Math.min(0, extent), Math.max(0, extent));
    function frame(z, x, y) {
      const s = z * scale;
      return { z, s, x: limit(x, vw - W * s), y: limit(y, vh - H * s) };
    }
    function focus(a, zoom) {
      const [x1, y1, x2, y2] = a.caixa;
      const z = clamp(zoom ? .94 * Math.min(vw / (x2 - x1), usableH / (y2 - y1)) / scale : z0, min, max);
      const [x, y] = zoom ? [(x1 + x2) / 2, (y1 + y2) / 2] : a.centro;
      return frame(z, vw / 2 - x * z * scale, centerY - y * z * scale);
    }
    function focusBox(box, opts) {
      const [x1, y1, x2, y2] = box;
      const padBottom = Math.max(botPad, opts?.bottom || 0);
      const padTop = Math.max(topPad, opts?.top || 0);
      const availH = Math.max(1, vh - padTop - padBottom);
      const cy = padTop + availH / 2;
      const bw = Math.max(1, x2 - x1), bh = Math.max(1, y2 - y1);
      const fill = opts?.fill || 0.86;
      const wantZ = opts?.z != null ? opts.z : fill * Math.min(vw / bw, availH / bh) / scale;
      const z = clamp(wantZ, min, opts?.maxZ ? Math.min(max, opts.maxZ) : max);
      const cx = (x1 + x2) / 2, py = (y1 + y2) / 2;
      return frame(z, vw / 2 - cx * z * scale, cy - py * z * scale);
    }
    function move(c, from, to) {
      const z = clamp(c.z * to.distance / from.distance, min, max);
      return frame(z, to.x - (from.x - c.x) * z / c.z, to.y - (from.y - c.y) * z / c.z);
    }
    return { focus, focusBox, move };
  }
  function target(w, x, y) {
    // As áreas vêm em ordem de id. Nas interseções, a primeira fica na frente.
    return w.areas.find(({ caixa: [l, t, r, b] }) => x >= l && x <= r && y >= t && y <= b);
  }
  function gesture(points) {
    const [a, b = a] = points;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) };
  }
  const model = { world, count, complete, current, migrate, build, claim, camera, target, gesture, translate, doneText };
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
  root.LRMapa = model;
})(typeof window !== 'undefined' ? window : globalThis);

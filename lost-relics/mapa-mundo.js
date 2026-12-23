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
  const mapNames = {
 "area3_muralha": [
  "Muralha",
  "Rampart",
  "Muralla",
  "Muraglia",
  "Mauer",
  "Rempart",
  "Benteng",
  "城壁",
  "परकोटा"
 ],
 "area3_barraca1": [
  "Barraca",
  "Stall",
  "Puesto",
  "Banco",
  "Stand",
  "Étal",
  "Kios",
  "屋台",
  "दुकान"
 ],
 "area3_barraca2": [
  "Barraca 2",
  "Stall 2",
  "Puesto 2",
  "Banco 2",
  "Stand 2",
  "Étal 2",
  "Kios 2",
  "屋台 2",
  "दुकान 2"
 ],
 "area3_praca": [
  "Praça",
  "Plaza",
  "Plaza",
  "Piazza",
  "Platz",
  "Place",
  "Plaza",
  "広場",
  "चौक"
 ],
 "area4_muro_esq": [
  "Muro",
  "Wall",
  "Muro",
  "Muro",
  "Mauer",
  "Mur",
  "Dinding",
  "壁",
  "दीवार"
 ],
 "area4_muro_dir": [
  "Muro 2",
  "Wall 2",
  "Muro 2",
  "Muro 2",
  "Mauer 2",
  "Mur 2",
  "Dinding 2",
  "壁 2",
  "दीवार 2"
 ],
 "area4_campo": [
  "Campo",
  "Field",
  "Campo",
  "Campo",
  "Feld",
  "Terrain",
  "Lapangan",
  "競技場",
  "मैदान"
 ],
 "area5_base": [
  "Base",
  "Base",
  "Base",
  "Base",
  "Sockel",
  "Socle",
  "Dasar",
  "土台",
  "आधार"
 ],
 "area5_escada": [
  "Escada",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area5_cupula": [
  "Cúpula",
  "Dome",
  "Cúpula",
  "Cupola",
  "Kuppel",
  "Dôme",
  "Kubah",
  "ドーム",
  "गुंबद"
 ],
 "area6_arvore": [
  "Árvore",
  "Tree",
  "Árbol",
  "Albero",
  "Baum",
  "Arbre",
  "Pohon",
  "木",
  "पेड़"
 ],
 "area6_cabana1": [
  "Cabana",
  "Hut",
  "Cabaña",
  "Capanna",
  "Hütte",
  "Cabane",
  "Pondok",
  "小屋",
  "झोपड़ी"
 ],
 "area6_cabana2": [
  "Cabana 2",
  "Hut 2",
  "Cabaña 2",
  "Capanna 2",
  "Hütte 2",
  "Cabane 2",
  "Pondok 2",
  "小屋 2",
  "झोपड़ी 2"
 ],
 "area6_cabana3": [
  "Cabana 3",
  "Hut 3",
  "Cabaña 3",
  "Capanna 3",
  "Hütte 3",
  "Cabane 3",
  "Pondok 3",
  "小屋 3",
  "झोपड़ी 3"
 ],
 "area7_terraco": [
  "Terraço",
  "Terrace",
  "Terraza",
  "Terrazza",
  "Terrasse",
  "Terrasse",
  "Teras",
  "テラス",
  "छत"
 ],
 "area7_cacau1": [
  "Cacau",
  "Cocoa",
  "Cacao",
  "Cacao",
  "Kakao",
  "Cacao",
  "Kakao",
  "カカオ",
  "कोको"
 ],
 "area7_cacau2": [
  "Cacau 2",
  "Cocoa 2",
  "Cacao 2",
  "Cacao 2",
  "Kakao 2",
  "Cacao 2",
  "Kakao 2",
  "カカオ 2",
  "कोको 2"
 ],
 "area7_cacau3": [
  "Cacau 3",
  "Cocoa 3",
  "Cacao 3",
  "Cacao 3",
  "Kakao 3",
  "Cacao 3",
  "Kakao 3",
  "カカオ 3",
  "कोको 3"
 ],
 "area8_templo": [
  "Templo",
  "Temple",
  "Templo",
  "Tempio",
  "Tempel",
  "Temple",
  "Kuil",
  "神殿",
  "मंदिर"
 ],
 "area8_serpente_esq": [
  "Serpente",
  "Serpent",
  "Serpiente",
  "Serpente",
  "Schlange",
  "Serpent",
  "Ular",
  "蛇",
  "नाग"
 ],
 "area8_serpente_dir": [
  "Serpente 2",
  "Serpent 2",
  "Serpiente 2",
  "Serpente 2",
  "Schlange 2",
  "Serpent 2",
  "Ular 2",
  "蛇 2",
  "नाग 2"
 ],
 "area8_escadaria": [
  "Escadaria",
  "Stairway",
  "Escalinata",
  "Scalinata",
  "Treppe",
  "Escalier",
  "Tangga",
  "大階段",
  "सीढ़ियाँ"
 ],
 "area_cais_canoas": [
  "Cais das Canoas",
  "Canoe Dock",
  "Embarcadero",
  "Molo",
  "Kanuanleger",
  "Quai",
  "Dermaga",
  "カヌー乗り場",
  "नावघाट"
 ],
 "m2_area1_portal": [
  "Portal",
  "Gate",
  "Portal",
  "Portale",
  "Tor",
  "Portail",
  "Gerbang",
  "門",
  "द्वार"
 ],
 "m2_area1_praca": [
  "Praça",
  "Plaza",
  "Plaza",
  "Piazza",
  "Platz",
  "Place",
  "Plaza",
  "広場",
  "चौक"
 ],
 "m2_area1_casa_barcos": [
  "Casa",
  "House",
  "Casa",
  "Casa",
  "Haus",
  "Maison",
  "Rumah",
  "家",
  "घर"
 ],
 "m2_area1_pier": [
  "Píer",
  "Pier",
  "Muelle",
  "Pontile",
  "Steg",
  "Jetée",
  "Dermaga",
  "桟橋",
  "घाट"
 ],
 "m2_area1_canoas": [
  "Canoas",
  "Canoes",
  "Canoas",
  "Canoe",
  "Kanus",
  "Canoës",
  "Kano",
  "カヌー",
  "नावें"
 ],
 "area_poco_serpentes": [
  "Poço das Serpentes",
  "Serpent Well",
  "Pozo serpiente",
  "Pozzo dei serpenti",
  "Schlangenbrunnen",
  "Puits aux serpents",
  "Sumur ular",
  "蛇の井戸",
  "नागकूप"
 ],
 "m2_area2_poco": [
  "Poço",
  "Well",
  "Pozo",
  "Pozzo",
  "Brunnen",
  "Puits",
  "Sumur",
  "井戸",
  "कुआँ"
 ],
 "m2_area2_serpente_esq": [
  "Serpente",
  "Serpent",
  "Serpiente",
  "Serpente",
  "Schlange",
  "Serpent",
  "Ular",
  "蛇",
  "नाग"
 ],
 "m2_area2_serpente_dir": [
  "Serpente 2",
  "Serpent 2",
  "Serpiente 2",
  "Serpente 2",
  "Schlange 2",
  "Serpent 2",
  "Ular 2",
  "蛇 2",
  "नाग 2"
 ],
 "m2_area2_escada": [
  "Escada",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_jardim_aquatico": [
  "Jardim Aquático",
  "Water Garden",
  "Jardín acuático",
  "Giardino acquatico",
  "Wassergarten",
  "Jardin aquatique",
  "Taman air",
  "水庭園",
  "जलोद्यान"
 ],
 "m2_area3_lagoa_alta": [
  "Lagoa",
  "Pool",
  "Laguna",
  "Laguna",
  "Teich",
  "Bassin",
  "Kolam",
  "池",
  "तालाब"
 ],
 "m2_area3_lagoa_meio": [
  "Lagoa 2",
  "Pool 2",
  "Laguna 2",
  "Laguna 2",
  "Teich 2",
  "Bassin 2",
  "Kolam 2",
  "池 2",
  "तालाब 2"
 ],
 "m2_area3_lagoa_baixa": [
  "Lagoa 3",
  "Pool 3",
  "Laguna 3",
  "Laguna 3",
  "Teich 3",
  "Bassin 3",
  "Kolam 3",
  "池 3",
  "तालाब 3"
 ],
 "area_ponte_suspensa": [
  "Ponte Suspensa",
  "Hanging Bridge",
  "Puente colgante",
  "Ponte sospeso",
  "Hängebrücke",
  "Pont suspendu",
  "Jembatan gantung",
  "吊り橋",
  "झूलापुल"
 ],
 "m2_area4_torre_esq": [
  "Torre",
  "Tower",
  "Torre",
  "Torre",
  "Turm",
  "Tour",
  "Menara",
  "塔",
  "मीनार"
 ],
 "m2_area4_torre_dir": [
  "Torre 2",
  "Tower 2",
  "Torre 2",
  "Torre 2",
  "Turm 2",
  "Tour 2",
  "Menara 2",
  "塔 2",
  "मीनार 2"
 ],
 "m2_area4_arco": [
  "Arco",
  "Arch",
  "Arco",
  "Arco",
  "Bogen",
  "Arche",
  "Gapura",
  "アーチ",
  "मेहराब"
 ],
 "m2_area4_cachoeira": [
  "Cachoeira",
  "Waterfall",
  "Cascada",
  "Cascata",
  "Wasserfall",
  "Cascade",
  "Air-terjun",
  "滝",
  "झरना"
 ],
 "area_aldeia_palafitas": [
  "Aldeia das Palafitas",
  "Stilt Village",
  "Palafitos",
  "Palafitte",
  "Pfahldorf",
  "Village lacustre",
  "Desa panggung",
  "水上集落",
  "जलग्राम"
 ],
 "m2_area5_cabana1": [
  "Cabana",
  "Hut",
  "Cabaña",
  "Capanna",
  "Hütte",
  "Cabane",
  "Pondok",
  "小屋",
  "झोपड़ी"
 ],
 "m2_area5_cabana2": [
  "Cabana 2",
  "Hut 2",
  "Cabaña 2",
  "Capanna 2",
  "Hütte 2",
  "Cabane 2",
  "Pondok 2",
  "小屋 2",
  "झोपड़ी 2"
 ],
 "m2_area5_cabana3": [
  "Cabana 3",
  "Hut 3",
  "Cabaña 3",
  "Capanna 3",
  "Hütte 3",
  "Cabane 3",
  "Pondok 3",
  "小屋 3",
  "झोपड़ी 3"
 ],
 "m2_area5_passarela": [
  "Passarela",
  "Walkway",
  "Pasarela",
  "Passerella",
  "Steg",
  "Passerelle",
  "Titian",
  "歩道",
  "पथ"
 ],
 "area_banhos_vapor": [
  "Banhos de Vapor",
  "Steam Baths",
  "Baños de vapor",
  "Bagni di vapore",
  "Dampfbäder",
  "Bains de vapeur",
  "Pemandian uap",
  "蒸し風呂",
  "भाप स्नान"
 ],
 "m2_area6_cupula": [
  "Cúpula",
  "Dome",
  "Cúpula",
  "Cupola",
  "Kuppel",
  "Dôme",
  "Kubah",
  "ドーム",
  "गुंबद"
 ],
 "m2_area6_piscina1": [
  "Piscina",
  "Pool",
  "Piscina",
  "Piscina",
  "Becken",
  "Bassin",
  "Kolam",
  "水槽",
  "कुंड"
 ],
 "m2_area6_piscina2": [
  "Piscina 2",
  "Pool 2",
  "Piscina 2",
  "Piscina 2",
  "Becken 2",
  "Bassin 2",
  "Kolam 2",
  "水槽 2",
  "कुंड 2"
 ],
 "m2_area6_escada": [
  "Escada",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_altar_chuva": [
  "Altar da Chuva",
  "Rain Altar",
  "Altar de lluvia",
  "Altare della pioggia",
  "Regenaltar",
  "Autel de pluie",
  "Altar hujan",
  "雨の祭壇",
  "वर्षावेदी"
 ],
 "m2_area7_mascara": [
  "Máscara",
  "Mask",
  "Máscara",
  "Maschera",
  "Maske",
  "Masque",
  "Topeng",
  "仮面",
  "मुखौटा"
 ],
 "m2_area7_pilares": [
  "Pilares",
  "Pillars",
  "Pilares",
  "Pilastri",
  "Säulen",
  "Piliers",
  "Pilar",
  "柱",
  "स्तंभ"
 ],
 "m2_area7_canaletas": [
  "Canais",
  "Channels",
  "Canales",
  "Canali",
  "Kanäle",
  "Canaux",
  "Saluran",
  "水路",
  "नहरें"
 ],
 "m2_area7_escada": [
  "Escada",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_santuario_lua": [
  "Santuário da Lua",
  "Moon Shrine",
  "Santuario lunar",
  "Santuario lunare",
  "Mondheiligtum",
  "Sanctuaire lunaire",
  "Kuil bulan",
  "月の聖堂",
  "चंद्रमंदिर"
 ],
 "m2_area8_lua": [
  "Lua",
  "Moon",
  "Luna",
  "Luna",
  "Mond",
  "Lune",
  "Bulan",
  "月",
  "चाँद"
 ],
 "m2_area8_templo": [
  "Templo",
  "Temple",
  "Templo",
  "Tempio",
  "Tempel",
  "Temple",
  "Kuil",
  "神殿",
  "मंदिर"
 ],
 "m2_area8_espelhos": [
  "Espelhos",
  "Mirrors",
  "Espejos",
  "Specchi",
  "Spiegel",
  "Miroirs",
  "Cermin",
  "鏡",
  "दर्पण"
 ],
 "m2_area8_escadaria": [
  "Escadaria",
  "Stairway",
  "Escalinata",
  "Scalinata",
  "Treppe",
  "Escalier",
  "Tangga",
  "大階段",
  "सीढ़ियाँ"
 ],
 "area_salinas_aurora": [
  "Salinas da Aurora",
  "Dawn Saltworks",
  "Salinas del alba",
  "Saline dell’alba",
  "Morgensalinen",
  "Salines de l’aube",
  "Tambak fajar",
  "暁の塩田",
  "भोर की नमक झील"
 ],
 "m3_area1_estelas": [
  "Estelas da Aurora",
  "Stelae",
  "Estelas",
  "Stele",
  "Stelen",
  "Stèles",
  "Prasasti",
  "石碑",
  "शिलाएँ"
 ],
 "m3_area1_armazem": [
  "Armazém de Sal",
  "Warehouse",
  "Almacén",
  "Deposito",
  "Lager",
  "Entrepôt",
  "Gudang",
  "倉庫",
  "गोदाम"
 ],
 "m3_area1_salinas_alto": [
  "Salinas Altas",
  "Saltworks",
  "Salinas",
  "Saline",
  "Salinen",
  "Salines",
  "Tambak-garam",
  "塩田",
  "नमक-कुंड"
 ],
 "m3_area1_salinas_meio": [
  "Salinas do Meio",
  "Saltworks 2",
  "Salinas 2",
  "Saline 2",
  "Salinen 2",
  "Salines 2",
  "Tambak-garam 2",
  "塩田 2",
  "नमक-कुंड 2"
 ],
 "m3_area1_salinas_baixo": [
  "Salinas da Praia",
  "Saltworks 3",
  "Salinas 3",
  "Saline 3",
  "Salinen 3",
  "Salines 3",
  "Tambak-garam 3",
  "塩田 3",
  "नमक-कुंड 3"
 ],
 "m3_area1_praca_sol": [
  "Praça do Sol",
  "Plaza",
  "Plaza",
  "Piazza",
  "Platz",
  "Place",
  "Plaza",
  "広場",
  "चौक"
 ],
 "area_relogio_sol": [
  "Relógio de Sol",
  "Sundial",
  "Reloj solar",
  "Meridiana",
  "Sonnenuhr",
  "Cadran solaire",
  "Jam matahari",
  "日時計",
  "धूपघड़ी"
 ],
 "m3_area2_praca": [
  "Praça do Relógio",
  "Plaza",
  "Plaza",
  "Piazza",
  "Platz",
  "Place",
  "Plaza",
  "広場",
  "चौक"
 ],
 "m3_area2_gnomon": [
  "Gnômon",
  "Gnomon",
  "Gnomon",
  "Gnomone",
  "Schattenstab",
  "Gnomon",
  "Penunjuk",
  "日時計の針",
  "सूचक"
 ],
 "m3_area2_pilares": [
  "Pilares",
  "Pillars",
  "Pilares",
  "Pilastri",
  "Säulen",
  "Piliers",
  "Pilar",
  "柱",
  "स्तंभ"
 ],
 "m3_area2_escada": [
  "Escadaria",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_milharais_dourados": [
  "Milharais Dourados",
  "Golden Corn",
  "Maizales dorados",
  "Mais dorato",
  "Goldmais",
  "Maïs doré",
  "Jagung emas",
  "黄金の畑",
  "सुनहरा मक्का"
 ],
 "m3_area3_celeiro": [
  "Celeiro",
  "Barn",
  "Granero",
  "Granaio",
  "Scheune",
  "Grange",
  "Lumbung",
  "納屋",
  "खलिहान"
 ],
 "m3_area3_milho_alto": [
  "Milharal Alto",
  "Corn",
  "Maíz",
  "Mais",
  "Mais",
  "Maïs",
  "Jagung",
  "トウモロコシ",
  "मक्का"
 ],
 "m3_area3_milho_meio": [
  "Milharal do Meio",
  "Corn 2",
  "Maíz 2",
  "Mais 2",
  "Mais 2",
  "Maïs 2",
  "Jagung 2",
  "トウモロコシ 2",
  "मक्का 2"
 ],
 "m3_area3_milho_baixo": [
  "Milharal Baixo",
  "Corn 3",
  "Maíz 3",
  "Mais 3",
  "Mais 3",
  "Maïs 3",
  "Jagung 3",
  "トウモロコシ 3",
  "मक्का 3"
 ],
 "area_torre_fogo_novo": [
  "Torre do Fogo Novo",
  "Fire Tower",
  "Torre del fuego",
  "Torre del fuoco",
  "Feuerturm",
  "Tour du feu",
  "Menara api",
  "火の塔",
  "अग्निमीनार"
 ],
 "m3_area4_braseiro": [
  "Taça do Fogo Novo",
  "Brazier",
  "Brasero",
  "Braciere",
  "Feuerschale",
  "Brasier",
  "Anglo",
  "火鉢",
  "अंगीठी"
 ],
 "m3_area4_torre": [
  "Torre do Fogo",
  "Tower",
  "Torre",
  "Torre",
  "Turm",
  "Tour",
  "Menara",
  "塔",
  "मीनार"
 ],
 "m3_area4_base": [
  "Base da Torre",
  "Base",
  "Base",
  "Base",
  "Sockel",
  "Socle",
  "Dasar",
  "土台",
  "आधार"
 ],
 "area_campo_pelota": [
  "Campo de Pelota",
  "Ball Court",
  "Juego de pelota",
  "Campo di gioco",
  "Ballplatz",
  "Terrain de balle",
  "Lapangan bola",
  "球技場",
  "खेलमैदान"
 ],
 "m3_area5_muro_oeste": [
  "Muro Oeste",
  "Wall",
  "Muro",
  "Muro",
  "Mauer",
  "Mur",
  "Dinding",
  "壁",
  "दीवार"
 ],
 "m3_area5_muro_leste": [
  "Muro Leste",
  "Wall 2",
  "Muro 2",
  "Muro 2",
  "Mauer 2",
  "Mur 2",
  "Dinding 2",
  "壁 2",
  "दीवार 2"
 ],
 "m3_area5_quadra": [
  "Quadra",
  "Court",
  "Cancha",
  "Campo",
  "Spielfeld",
  "Terrain",
  "Lapangan",
  "球技場",
  "मैदान"
 ],
 "m3_area5_escada": [
  "Escadaria",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_oficina_ourives": [
  "Oficina dos Ourives",
  "Goldsmiths",
  "Orfebres",
  "Orafi",
  "Goldschmiede",
  "Orfèvres",
  "Pandai emas",
  "金細工工房",
  "स्वर्णकार"
 ],
 "m3_area6_oficina": [
  "Oficina",
  "Workshop",
  "Taller",
  "Officina",
  "Werkstatt",
  "Atelier",
  "Bengkel",
  "工房",
  "कार्यशाला"
 ],
 "m3_area6_forja": [
  "Forja",
  "Forge",
  "Forja",
  "Fucina",
  "Schmiede",
  "Forge",
  "Tempa",
  "鍛冶場",
  "भट्ठी"
 ],
 "m3_area6_toldo": [
  "Banca de Ouro",
  "Awning",
  "Toldo",
  "Tenda",
  "Markise",
  "Auvent",
  "Kanopi",
  "日よけ",
  "छज्जा"
 ],
 "m3_area6_escada": [
  "Escadaria",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_altar_araras": [
  "Altar das Araras de Fogo",
  "Macaw Altar",
  "Altar de guacamayos",
  "Altare degli ara",
  "Ara Altar",
  "Autel des aras",
  "Altar makaw",
  "インコの祭壇",
  "तोता वेदी"
 ],
 "m3_area7_altar": [
  "Altar do Fogo",
  "Altar",
  "Altar",
  "Altare",
  "Altar",
  "Autel",
  "Altar",
  "祭壇",
  "वेदी"
 ],
 "m3_area7_arara_oeste": [
  "Arara Oeste",
  "Macaw",
  "Guacamayo",
  "Ara",
  "Ara",
  "Ara",
  "Makaw",
  "コンゴウインコ",
  "तोता"
 ],
 "m3_area7_arara_leste": [
  "Arara Leste",
  "Macaw 2",
  "Guacamayo 2",
  "Ara 2",
  "Ara 2",
  "Ara 2",
  "Makaw 2",
  "コンゴウインコ 2",
  "तोता 2"
 ],
 "m3_area7_escada": [
  "Escadaria",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_obeliscos_solsticio": [
  "Obeliscos do Solstício",
  "Solstice Obelisks",
  "Obeliscos del solsticio",
  "Obelischi del solstizio",
  "Sonnenwende Obelisken",
  "Obélisques du solstice",
  "Obelisk solstis",
  "至点の方尖碑",
  "अयनांत स्मारक"
 ],
 "m3_area8_obelisco_oeste": [
  "Obelisco Oeste",
  "Obelisk",
  "Obelisco",
  "Obelisco",
  "Obelisk",
  "Obélisque",
  "Obelisk",
  "方尖碑",
  "स्मारक"
 ],
 "m3_area8_obelisco_leste": [
  "Obelisco Leste",
  "Obelisk 2",
  "Obelisco 2",
  "Obelisco 2",
  "Obelisk 2",
  "Obélisque 2",
  "Obelisk 2",
  "方尖碑 2",
  "स्मारक 2"
 ],
 "m3_area8_braseiros": [
  "Braseiros",
  "Brazier",
  "Brasero",
  "Braciere",
  "Feuerschale",
  "Brasier",
  "Anglo",
  "火鉢",
  "अंगीठी"
 ],
 "m3_area8_praca": [
  "Praça do Solstício",
  "Plaza",
  "Plaza",
  "Piazza",
  "Platz",
  "Place",
  "Plaza",
  "広場",
  "चौक"
 ],
 "area_portal_raizes": [
  "Portal das Raízes",
  "Root Gate",
  "Portal de raíces",
  "Portale delle radici",
  "Wurzeltor",
  "Porte des racines",
  "Gerbang akar",
  "根の門",
  "जड़ द्वार"
 ],
 "m4_area1_pilar_oeste": [
  "Pilar Oeste",
  "Pillar",
  "Pilar",
  "Pilastro",
  "Säule",
  "Pilier",
  "Pilar",
  "柱",
  "स्तंभ"
 ],
 "m4_area1_arco": [
  "Arco das Raízes",
  "Arch",
  "Arco",
  "Arco",
  "Bogen",
  "Arche",
  "Gapura",
  "アーチ",
  "मेहराब"
 ],
 "m4_area1_pilar_leste": [
  "Pilar Leste",
  "Pillar 2",
  "Pilar 2",
  "Pilastro 2",
  "Säule 2",
  "Pilier 2",
  "Pilar 2",
  "柱 2",
  "स्तंभ 2"
 ],
 "m4_area1_escadaria": [
  "Escadaria das Raízes",
  "Stairway",
  "Escalinata",
  "Scalinata",
  "Treppe",
  "Escalier",
  "Tangga",
  "大階段",
  "सीढ़ियाँ"
 ],
 "area_ninhal_quetzais": [
  "Ninhal dos Quetzais",
  "Quetzal Nests",
  "Nidos de quetzal",
  "Nidi di quetzal",
  "Quetzalnester",
  "Nids de quetzal",
  "Sarang quetzal",
  "ケツァールの巣",
  "पक्षी नीड़"
 ],
 "m4_area2_casinha_oeste": [
  "Casinha Oeste",
  "Nestbox",
  "Casita",
  "Casetta",
  "Nistkasten",
  "Nichoir",
  "Sarang",
  "巣箱",
  "घोंसला"
 ],
 "m4_area2_poleiro": [
  "Poleiro do Quetzal",
  "Perch",
  "Percha",
  "Posatoio",
  "Sitzstange",
  "Perchoir",
  "Tenggeran",
  "止まり木",
  "बसेरा"
 ],
 "m4_area2_casinha_leste": [
  "Casinha Leste",
  "Nestbox 2",
  "Casita 2",
  "Casetta 2",
  "Nistkasten 2",
  "Nichoir 2",
  "Sarang 2",
  "巣箱 2",
  "घोंसला 2"
 ],
 "m4_area2_flores": [
  "Canteiro de Flores",
  "Flowers",
  "Flores",
  "Fiori",
  "Blumen",
  "Fleurs",
  "Bunga",
  "花",
  "फूल"
 ],
 "area_jardim_bromelias": [
  "Jardim das Bromélias",
  "Bromeliad Garden",
  "Jardín de bromelias",
  "Giardino di bromelie",
  "Bromeliengarten",
  "Jardin de broméliacées",
  "Taman bromelia",
  "花の庭園",
  "पुष्पोद्यान"
 ],
 "m4_area3_canteiro_oeste": [
  "Canteiro Oeste",
  "Flowerbed",
  "Parterre",
  "Aiuola",
  "Beet",
  "Parterre",
  "Petak",
  "花壇",
  "क्यारी"
 ],
 "m4_area3_canteiro_norte": [
  "Canteiro Norte",
  "Flowerbed 2",
  "Parterre 2",
  "Aiuola 2",
  "Beet 2",
  "Parterre 2",
  "Petak 2",
  "花壇 2",
  "क्यारी 2"
 ],
 "m4_area3_canteiro_leste": [
  "Canteiro Leste",
  "Flowerbed 3",
  "Parterre 3",
  "Aiuola 3",
  "Beet 3",
  "Parterre 3",
  "Petak 3",
  "花壇 3",
  "क्यारी 3"
 ],
 "m4_area3_canteiro_sul": [
  "Canteiro da Máscara",
  "Flowerbed 4",
  "Parterre 4",
  "Aiuola 4",
  "Beet 4",
  "Parterre 4",
  "Petak 4",
  "花壇 4",
  "क्यारी 4"
 ],
 "area_colmeias_maias": [
  "Colmeias Maias",
  "Maya Hives",
  "Colmenas mayas",
  "Arnie maya",
  "Maya Bienenstöcke",
  "Ruches mayas",
  "Sarang Maya",
  "マヤの養蜂場",
  "माया छत्ते"
 ],
 "m4_area4_telhado": [
  "Telhado de Palha",
  "Roof",
  "Tejado",
  "Tetto",
  "Dach",
  "Toit",
  "Atap",
  "屋根",
  "छत"
 ],
 "m4_area4_colmeias": [
  "Colmeias",
  "Hives",
  "Colmenas",
  "Arnie",
  "Bienenstöcke",
  "Ruches",
  "Sarang",
  "巣箱",
  "छत्ते"
 ],
 "m4_area4_colmeia_pequena": [
  "Colmeia Pequena",
  "Hive",
  "Colmena",
  "Arnia",
  "Bienenstock",
  "Ruche",
  "Sarang",
  "巣箱",
  "छत्ता"
 ],
 "m4_area4_muro": [
  "Muro de Pedra",
  "Wall",
  "Muro",
  "Muro",
  "Mauer",
  "Mur",
  "Dinding",
  "壁",
  "दीवार"
 ],
 "area_teares_vento": [
  "Teares do Vento",
  "Wind Looms",
  "Telares del viento",
  "Telai del vento",
  "Windwebstühle",
  "Métiers du vent",
  "Tenun angin",
  "風の織機",
  "पवन करघे"
 ],
 "m4_area5_pavilhao": [
  "Pavilhão dos Teares",
  "Pavilion",
  "Pabellón",
  "Padiglione",
  "Pavillon",
  "Pavillon",
  "Paviliun",
  "東屋",
  "मंडप"
 ],
 "m4_area5_tear": [
  "Tear",
  "Loom",
  "Telar",
  "Telaio",
  "Webstuhl",
  "Métier",
  "Alat-tenun",
  "織機",
  "करघा"
 ],
 "m4_area5_varal": [
  "Varal de Tecidos",
  "Clothesline",
  "Tendedero",
  "Stendino",
  "Leine",
  "Étendoir",
  "Jemuran",
  "物干し",
  "रस्सी"
 ],
 "m4_area5_cestos": [
  "Cestos de Fio",
  "Baskets",
  "Cestas",
  "Cesti",
  "Körbe",
  "Paniers",
  "Keranjang",
  "かご",
  "टोकरियाँ"
 ],
 "area_santuario_vento": [
  "Santuário do Vento",
  "Wind Shrine",
  "Santuario del viento",
  "Santuario del vento",
  "Windheiligtum",
  "Sanctuaire du vent",
  "Kuil angin",
  "風の聖堂",
  "पवनमंदिर"
 ],
 "m4_area6_sinos": [
  "Sinos de Vento",
  "Bells",
  "Campanas",
  "Campane",
  "Glocken",
  "Cloches",
  "Lonceng",
  "鐘",
  "घंटियाँ"
 ],
 "m4_area6_pilares_oeste": [
  "Pilares Oeste",
  "Pillars",
  "Pilares",
  "Pilastri",
  "Säulen",
  "Piliers",
  "Pilar",
  "柱",
  "स्तंभ"
 ],
 "m4_area6_pilares_leste": [
  "Pilares Leste",
  "Pillars 2",
  "Pilares 2",
  "Pilastri 2",
  "Säulen 2",
  "Piliers 2",
  "Pilar 2",
  "柱 2",
  "स्तंभ 2"
 ],
 "m4_area6_piso": [
  "Piso do Vento",
  "Floor",
  "Suelo",
  "Pavimento",
  "Boden",
  "Sol",
  "Lantai",
  "床",
  "फर्श"
 ],
 "m4_area6_escada": [
  "Escadaria",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_aldeia_copas": [
  "Aldeia nas Copas",
  "Treetop Village",
  "Aldea de las copas",
  "Villaggio sugli alberi",
  "Baumdorf",
  "Village perché",
  "Desa pohon",
  "樹上の村",
  "वृक्षग्राम"
 ],
 "m4_area7_casa_frente": [
  "Casa da Frente",
  "House",
  "Casa",
  "Casa",
  "Haus",
  "Maison",
  "Rumah",
  "家",
  "घर"
 ],
 "m4_area7_casa_alta_oeste": [
  "Casa Alta Oeste",
  "House 2",
  "Casa 2",
  "Casa 2",
  "Haus 2",
  "Maison 2",
  "Rumah 2",
  "家 2",
  "घर 2"
 ],
 "m4_area7_casa_alta_leste": [
  "Casa Alta Leste",
  "House 3",
  "Casa 3",
  "Casa 3",
  "Haus 3",
  "Maison 3",
  "Rumah 3",
  "家 3",
  "घर 3"
 ],
 "m4_area7_casa_leste": [
  "Casa Leste",
  "House 4",
  "Casa 4",
  "Casa 4",
  "Haus 4",
  "Maison 4",
  "Rumah 4",
  "家 4",
  "घर 4"
 ],
 "m4_area7_passarela": [
  "Passarela",
  "Walkway",
  "Pasarela",
  "Passerella",
  "Steg",
  "Passerelle",
  "Titian",
  "歩道",
  "पथ"
 ],
 "m4_area8_cabeca": [
  "Cabeça de Chaac",
  "Head",
  "Cabeza",
  "Testa",
  "Kopf",
  "Tête",
  "Kepala",
  "頭",
  "सिर"
 ],
 "m4_area8_estela_oeste": [
  "Estela Oeste",
  "Stele",
  "Estela",
  "Stele",
  "Stele",
  "Stèle",
  "Prasasti",
  "石碑",
  "शिला"
 ],
 "m4_area8_estela_leste": [
  "Estela Leste",
  "Stele 2",
  "Estela 2",
  "Stele 2",
  "Stele 2",
  "Stèle 2",
  "Prasasti 2",
  "石碑 2",
  "शिला 2"
 ],
 "m4_area8_bacia": [
  "Bacia da Chuva",
  "Basin",
  "Cuenca",
  "Vasca",
  "Becken",
  "Bassin",
  "Bak",
  "水盤",
  "कुंड"
 ],
 "area_portal_coelho": [
  "Portal do Coelho",
  "Rabbit Gate",
  "Portal del conejo",
  "Portale del coniglio",
  "Kaninchentor",
  "Porte du lapin",
  "Gerbang kelinci",
  "ウサギの門",
  "खरगोश द्वार"
 ],
 "m5_area1_arco": [
  "Portal da Lua",
  "Arch",
  "Arco",
  "Arco",
  "Bogen",
  "Arche",
  "Gapura",
  "アーチ",
  "मेहराब"
 ],
 "m5_area1_coelho_oeste": [
  "Coelho Oeste",
  "Rabbit",
  "Conejo",
  "Coniglio",
  "Kaninchen",
  "Lapin",
  "Kelinci",
  "ウサギ",
  "खरगोश"
 ],
 "m5_area1_coelho_leste": [
  "Coelho Leste",
  "Rabbit 2",
  "Conejo 2",
  "Coniglio 2",
  "Kaninchen 2",
  "Lapin 2",
  "Kelinci 2",
  "ウサギ 2",
  "खरगोश 2"
 ],
 "m5_area1_lanternas": [
  "Lanternas do Portal",
  "Lanterns",
  "Faroles",
  "Lanterne",
  "Laternen",
  "Lanternes",
  "Lentera",
  "灯籠",
  "लालटेन"
 ],
 "area_santuario_tartarugas": [
  "Santuário das Tartarugas",
  "Turtle Shrine",
  "Santuario de tortugas",
  "Santuario delle tartarughe",
  "Schildkrötenheiligtum",
  "Sanctuaire des tortues",
  "Kuil penyu",
  "亀の聖堂",
  "कछुआ मंदिर"
 ],
 "m5_area2_santuario": [
  "Santuário da Tartaruga",
  "Shrine",
  "Santuario",
  "Santuario",
  "Heiligtum",
  "Sanctuaire",
  "Kuil",
  "聖堂",
  "देवालय"
 ],
 "m5_area2_tartaruga_oeste": [
  "Tartaruga Oeste",
  "Turtle",
  "Tortuga",
  "Tartaruga",
  "Schildkröte",
  "Tortue",
  "Kura-kura",
  "亀",
  "कछुआ"
 ],
 "m5_area2_tartaruga_leste": [
  "Tartaruga Leste",
  "Turtle 2",
  "Tortuga 2",
  "Tartaruga 2",
  "Schildkröte 2",
  "Tortue 2",
  "Kura-kura 2",
  "亀 2",
  "कछुआ 2"
 ],
 "m5_area2_lirios": [
  "Lírios da Piscina",
  "Lilies",
  "Lirios",
  "Gigli",
  "Lilien",
  "Lys",
  "Lili",
  "ユリ",
  "लिली"
 ],
 "area_oleiros_lua": [
  "Oleiros da Lua",
  "Moon Potters",
  "Alfareros lunares",
  "Vasai lunari",
  "Mondtöpfer",
  "Potiers lunaires",
  "Perajin bulan",
  "月の陶工",
  "चंद्र कुम्हार"
 ],
 "m5_area3_banca": [
  "Banca de Cerâmica",
  "Stand",
  "Puesto",
  "Banco",
  "Stand",
  "Étal",
  "Kios",
  "屋台",
  "दुकान"
 ],
 "m5_area3_forno_grande": [
  "Forno Grande",
  "Kiln",
  "Horno",
  "Forno",
  "Ofen",
  "Four",
  "Tungku",
  "窯",
  "भट्ठी"
 ],
 "m5_area3_forno_pequeno": [
  "Forno Pequeno",
  "Kiln 2",
  "Horno 2",
  "Forno 2",
  "Ofen 2",
  "Four 2",
  "Tungku 2",
  "窯 2",
  "भट्ठी 2"
 ],
 "m5_area3_potes": [
  "Potes de Barro",
  "Pots",
  "Vasijas",
  "Vasi",
  "Töpfe",
  "Pots",
  "Guci",
  "壺",
  "मटके"
 ],
 "area_biblioteca_coelho": [
  "Biblioteca do Coelho Escriba",
  "Scribe Library",
  "Biblioteca del escriba",
  "Biblioteca dello scriba",
  "Schreiberbibliothek",
  "Bibliothèque du scribe",
  "Pustaka juru tulis",
  "書記の図書館",
  "लिपिक पुस्तकालय"
 ],
 "m5_area4_arco": [
  "Arco da Biblioteca",
  "Arch",
  "Arco",
  "Arco",
  "Bogen",
  "Arche",
  "Gapura",
  "アーチ",
  "मेहराब"
 ],
 "m5_area4_estantes": [
  "Estantes de Códices",
  "Shelves",
  "Estantes",
  "Scaffali",
  "Regale",
  "Étagères",
  "Rak",
  "書棚",
  "अलमारियाँ"
 ],
 "m5_area4_coelho": [
  "Coelho Escriba",
  "Rabbit",
  "Conejo",
  "Coniglio",
  "Kaninchen",
  "Lapin",
  "Kelinci",
  "ウサギ",
  "खरगोश"
 ],
 "m5_area4_base": [
  "Terraço da Biblioteca",
  "Base",
  "Base",
  "Base",
  "Sockel",
  "Socle",
  "Dasar",
  "土台",
  "आधार"
 ],
 "area_gruta_cristais": [
  "Gruta dos Cristais",
  "Crystal Cave",
  "Cueva de cristal",
  "Grotta di cristallo",
  "Kristallhöhle",
  "Grotte de cristal",
  "Gua kristal",
  "水晶の洞窟",
  "स्फटिक गुफा"
 ],
 "m5_area5_mascara": [
  "Máscara da Gruta",
  "Mask",
  "Máscara",
  "Maschera",
  "Maske",
  "Masque",
  "Topeng",
  "仮面",
  "मुखौटा"
 ],
 "m5_area5_arco": [
  "Entrada da Gruta",
  "Arch",
  "Arco",
  "Arco",
  "Bogen",
  "Arche",
  "Gapura",
  "アーチ",
  "मेहराब"
 ],
 "m5_area5_cristais": [
  "Cristais Grandes",
  "Crystals",
  "Cristales",
  "Cristalli",
  "Kristalle",
  "Cristaux",
  "Kristal",
  "水晶",
  "क्रिस्टल"
 ],
 "m5_area5_cristais_pequenos": [
  "Cristais Pequenos",
  "Crystals 2",
  "Cristales 2",
  "Cristalli 2",
  "Kristalle 2",
  "Cristaux 2",
  "Kristal 2",
  "水晶 2",
  "क्रिस्टल 2"
 ],
 "area_torre_corujas": [
  "Torre das Corujas",
  "Owl Tower",
  "Torre de búhos",
  "Torre dei gufi",
  "Eulenturm",
  "Tour des hiboux",
  "Menara burung hantu",
  "フクロウの塔",
  "उल्लू मीनार"
 ],
 "m5_area6_telhado": [
  "Telhado da Coruja",
  "Roof",
  "Tejado",
  "Tetto",
  "Dach",
  "Toit",
  "Atap",
  "屋根",
  "छत"
 ],
 "m5_area6_torre": [
  "Torre",
  "Tower",
  "Torre",
  "Torre",
  "Turm",
  "Tour",
  "Menara",
  "塔",
  "मीनार"
 ],
 "m5_area6_ninho": [
  "Ninho das Corujas",
  "Nest",
  "Nido",
  "Nido",
  "Nest",
  "Nid",
  "Sarang",
  "巣",
  "घोंसला"
 ],
 "m5_area6_escada": [
  "Escadaria",
  "Stairs",
  "Escalera",
  "Scala",
  "Treppe",
  "Escalier",
  "Tangga",
  "階段",
  "सीढ़ी"
 ],
 "area_bacias_fases": [
  "Bacias das Fases da Lua",
  "Moon Basins",
  "Cuencas lunares",
  "Vasche lunari",
  "Mondbecken",
  "Bassins lunaires",
  "Kolam bulan",
  "月の水盤",
  "चंद्रकुंड"
 ],
 "m5_area7_praca": [
  "Praça das Fases",
  "Plaza",
  "Plaza",
  "Piazza",
  "Platz",
  "Place",
  "Plaza",
  "広場",
  "चौक"
 ],
 "m5_area7_bacias_oeste": [
  "Bacias Oeste",
  "Basins",
  "Cuencas",
  "Vasche",
  "Becken",
  "Bassins",
  "Bak",
  "水盤",
  "कुंड"
 ],
 "m5_area7_bacias_leste": [
  "Bacias Leste",
  "Basins 2",
  "Cuencas 2",
  "Vasche 2",
  "Becken 2",
  "Bassins 2",
  "Bak 2",
  "水盤 2",
  "कुंड 2"
 ],
 "m5_area7_bacias_centro": [
  "Bacias do Centro",
  "Basins 3",
  "Cuencas 3",
  "Vasche 3",
  "Becken 3",
  "Bassins 3",
  "Bak 3",
  "水盤 3",
  "कुंड 3"
 ],
 "area_jardim_flores_noite": [
  "Jardim das Flores da Noite",
  "Night Garden",
  "Jardín nocturno",
  "Giardino notturno",
  "Nachtgarten",
  "Jardin nocturne",
  "Taman malam",
  "夜の庭園",
  "रात्रि उद्यान"
 ],
 "m5_area8_pergola": [
  "Pérgola",
  "Pergola",
  "Pérgola",
  "Pergola",
  "Pergola",
  "Pergola",
  "Pergola",
  "藤棚",
  "मंडप"
 ],
 "m5_area8_flores_oeste": [
  "Flores da Noite Oeste",
  "Flowers",
  "Flores",
  "Fiori",
  "Blumen",
  "Fleurs",
  "Bunga",
  "花",
  "फूल"
 ],
 "m5_area8_flores_leste": [
  "Flores da Noite Leste",
  "Flowers 2",
  "Flores 2",
  "Fiori 2",
  "Blumen 2",
  "Fleurs 2",
  "Bunga 2",
  "花 2",
  "फूल 2"
 ],
 "m5_area8_lanternas": [
  "Lanternas do Jardim",
  "Lanterns",
  "Faroles",
  "Lanterne",
  "Laternen",
  "Lanternes",
  "Lentera",
  "灯籠",
  "लालटेन"
 ]
};
  function translate(key, lang) {
    if(Object.hasOwn(mapNames,key))return mapNames[key][["pt","en","es","it","de","fr","id","ja","hi"].indexOf(lang)] || mapNames[key][1];
    const i = keys.indexOf(key);
    if (i >= 0) return (labels[lang] || labels.en)[i];
    const i1 = AREA1_KEYS.indexOf(key);
    if (i1 >= 0) return (AREA1_LABELS[lang] || AREA1_LABELS.en)[i1];
    if(key==='area2_cachoeira')return ({pt:'Cachoeira',es:'Cascada',fr:'Cascade',it:'Cascata',de:'Wasserfall',ja:'\u6edd',hi:'\u091d\u0930\u0928\u093e',id:'Air terjun'})[lang]||'Waterfall';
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
      return { ...a, key, buildings, bau: { blue: 1 } };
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
    const { zoom_min: rawMin, zoom_max: max, zoom_inicial: initial = rawMin } = w.camera;
    const wid = Number(w.mundo || w.id || 1);
    const hasSea = (wid === 1 || wid === 2 || wid === 3);
    const topPad = Math.max(0, safe?.top || 0), botPad = Math.max(0, safe?.bottom || 0);
    const usableH = Math.max(1, vh - topPad - botPad);
    const centerY = topPad + usableH / 2;
    const coast = (hasSea && Array.isArray(w.mapa.costa?.caixa)) ? w.mapa.costa.caixa : [0, 0, W, H];
    const [cx1, cy1, cx2, cy2] = coast;
    const cW = Math.max(1, cx2 - cx1), cH = Math.max(1, cy2 - cy1);
    const seaMinScale = hasSea ? Math.min((vw * 0.95) / cW, (usableH * 0.96) / cH) : 0;
    const min = hasSea ? Math.min(rawMin, seaMinScale / scale) : rawMin;
    const z0 = clamp(initial, min, max);
    const limit = (d, extent) => clamp(d, Math.min(0, extent), Math.max(0, extent));
    function frame(z, x, y) {
      const cz = clamp(z, min, max), s = cz * scale;
      const sw = W * s, sh = H * s;
      const scw = cW * s, sch = cH * s;
      let fx, fy;
      if (hasSea && scw <= vw) {
        const centerFx = (vw - scw) / 2 - cx1 * s;
        const padX = Math.max(0, (vw - scw) / 2);
        fx = clamp(x, centerFx - padX, centerFx + padX);
      } else { fx = limit(x, vw - sw); }
      if (hasSea && sch <= usableH) {
        const centerFy = centerY - ((cy1 + cy2) / 2) * s;
        const minFy = topPad - cy1 * s;
        const maxFy = (vh - botPad) - cy2 * s;
        fy = (minFy <= maxFy) ? clamp(y, minFy, maxFy) : centerFy;
      } else if (hasSea) {
        // Ilha maior que a área livre: o arrasto vai até as duas costas saírem de trás do topo e do menu.
        fy = clamp(y, (vh - botPad) - cy2 * s, topPad - cy1 * s);
      } else { fy = limit(y, vh - sh); }
      return { z: cz, s, x: fx, y: fy };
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
    return { focus, focusBox, move, frame, min, max, scale, hasSea };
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

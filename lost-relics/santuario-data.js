// Santuário das Relíquias (minijogo Mascote): números do GDD, espécies, artes e textos nos 8 idiomas.
(function (root) {
  'use strict';
  const A = 'assets/santuario/';
  const LANGS = ['pt', 'en', 'es', 'fr', 'de', 'it', 'id', 'ja'];
  const L = (...v) => { const o = {}; LANGS.forEach((l, i) => { o[l] = v[i]; }); return o; };

  const DATA = {
    version: 1,
    art: A,
    // XP para chegar a cada nível (N1..N5) por raridade. N1-N2 = filhote; N3+ = adulto.
    xp: { c: [0, 10, 30, 70, 130], r: [0, 15, 45, 105, 195], l: [0, 25, 75, 175, 325] },
    adultLevel: 3,
    hatchMin: { c: 30, r: 120, l: 480 },
    egg: { commonBase: 300, commonStep: 100, rareDiamonds: 30 },
    feed: { fav: 3, like: 2, other: 1, max: 5, windowH: 4 },
    play: { xp: 5, coinsMin: 10, coinsMax: 25, cooldownH: 4, seconds: 20, ftueSeconds: 10 },
    gift: { perHour: { c: 6, r: 10, l: 16 }, capH: 8 },
    ftueCorn: 3,
    // 1ª vitória contra o chefe: ovo guardado do setor ligado (os setores abrem numa próxima etapa)
    bossEgg: { spider: 'toca', serpent: 'ruinas', frog: 'cenote' },
    sectors: [
      { id: 'felinos', kingdom: 0, game: 'novelo', bg: A + 'cena-felinos', eggs: { c: A + 'ovo-felinos-c.webp', r: A + 'ovo-felinos-r.webp' }, name: L('Felinos', 'Felines', 'Felinos', 'Félins', 'Raubkatzen', 'Felini', 'Kucing Hutan', 'ネコ科') },
      { id: 'aves', kingdom: 1, game: 'canto', bg: A + 'cena-aves', eggs: { c: A + 'ovo-aves-c.webp', r: A + 'ovo-aves-r.webp' }, name: L('Aves e Copa', 'Birds & Canopy', 'Aves y Copa', 'Oiseaux et Canopée', 'Vögel & Wipfel', 'Uccelli e Chioma', 'Burung & Tajuk', '鳥と樹冠') },
    ],
    species: [
      { id: 'onca', sector: 'felinos', rarity: 'c', fav: ['abobora', 'melancia'], like: ['banana', 'cenoura'], legacy: 'onca', name: L('Onça', 'Jaguar', 'Jaguar', 'Jaguar', 'Jaguar', 'Giaguaro', 'Jaguar', 'ジャガー') },
      { id: 'jaguatirica', sector: 'felinos', rarity: 'c', fav: ['trigo'], like: ['milho'], name: L('Jaguatirica', 'Ocelot', 'Ocelote', 'Ocelot', 'Ozelot', 'Ocelot', 'Oselot', 'オセロット') },
      { id: 'pantera', sector: 'felinos', rarity: 'r', fav: ['melancia'], like: ['abobora'], name: L('Pantera-negra', 'Black Panther', 'Pantera negra', 'Panthère noire', 'Schwarzer Panther', 'Pantera nera', 'Macan Kumbang', 'クロヒョウ') },
      { id: 'espirito', sector: 'felinos', rarity: 'l', fav: ['abobora'], like: ['melancia'], adultOnlyArt: true, name: L('Onça-espírito', 'Spirit Jaguar', 'Jaguar espíritu', 'Jaguar esprit', 'Geisterjaguar', 'Giaguaro spirito', 'Jaguar Roh', '精霊ジャガー') },
      { id: 'arara', sector: 'aves', rarity: 'c', fav: ['melancia'], like: ['milho'], name: L('Arara', 'Macaw', 'Guacamayo', 'Ara', 'Ara', 'Ara', 'Makaw', 'コンゴウインコ') },
      { id: 'tucano', sector: 'aves', rarity: 'c', fav: ['banana'], like: ['melancia'], name: L('Tucano', 'Toucan', 'Tucán', 'Toucan', 'Tukan', 'Tucano', 'Tukan', 'オオハシ') },
      { id: 'macaco', sector: 'aves', rarity: 'c', fav: ['banana'], like: ['melancia'], legacy: 'macaco', name: L('Macaquinho', 'Little Monkey', 'Monito', 'Petit Singe', 'Äffchen', 'Scimmietta', 'Monyet Kecil', '子ザル') },
      { id: 'beijaflor', sector: 'aves', rarity: 'r', fav: ['melancia'], like: ['banana'], name: L('Beija-flor', 'Hummingbird', 'Colibrí', 'Colibri', 'Kolibri', 'Colibrì', 'Kolibri', 'ハチドリ') },
      { id: 'quetzal', sector: 'aves', rarity: 'l', fav: ['abobora'], like: ['banana'], adultOnlyArt: true, name: L('Quetzal', 'Quetzal', 'Quetzal', 'Quetzal', 'Quetzal', 'Quetzal', 'Quetzal', 'ケツァール') },
    ],
    texts: {},
  };

  const TX = {
    freePlay: L('Brincar à vontade', 'Play for fun', 'Jugar por diversión', 'Jouer pour le plaisir', 'Zum Spaß spielen', 'Gioca per divertimento', 'Main santai', 'じゆうにあそぶ'),
    noPrize: L('Brincadeira livre · sem prêmio', 'Just for fun · no reward', 'Juego libre · sin premio', 'Jeu libre · sans récompense', 'Freies Spiel · ohne Belohnung', 'Gioco libero · senza premio', 'Main santai · tanpa hadiah', 'じゆうにあそぶ・ごほうびなし'),
    playAgain: L('Brincar de novo', 'Play again', 'Jugar de nuevo', 'Rejouer', 'Nochmal spielen', 'Gioca ancora', 'Main lagi', 'もういちど'),
    exploreHint: L('Toque no chão para chamar', 'Tap the ground to call', 'Toca el suelo para llamar', 'Touche le sol pour appeler', 'Tippe auf den Boden', 'Tocca il terreno per chiamare', 'Ketuk tanah untuk memanggil', '地面をタップして呼ぼう'),
    ft2bMonkey: L('Toque em Macacos.', 'Tap Monkeys.', 'Toca Monos.', 'Touche Singes.', 'Tippe auf Affen.', 'Tocca Scimmie.', 'Ketuk Monyet.', '「サル」をタップ。'),
    ft2bBird: L('Toque em Aves.', 'Tap Birds.', 'Toca Aves.', 'Touche Oiseaux.', 'Tippe auf Vögel.', 'Tocca Uccelli.', 'Ketuk Burung.', '「鳥」をタップ。'),
    birdsHabitat: L('Aves', 'Birds', 'Aves', 'Oiseaux', 'Vögel', 'Uccelli', 'Burung', '鳥'),
    monkeyHabitat: L('Macacos', 'Monkeys', 'Monos', 'Singes', 'Affen', 'Scimmie', 'Monyet', 'サル'),
    title: L('Santuário', 'Sanctuary', 'Santuario', 'Sanctuaire', 'Heiligtum', 'Santuario', 'Suaka', '聖域'),
    back: L('Voltar', 'Back', 'Volver', 'Retour', 'Zurück', 'Indietro', 'Kembali', '戻る'),
    close: L('Fechar', 'Close', 'Cerrar', 'Fermer', 'Schließen', 'Chiudi', 'Tutup', '閉じる'),
    nest: L('Ninho', 'Nest', 'Nido', 'Nid', 'Nest', 'Nido', 'Sarang', '巣'),
    nestEmpty: L('Arraste um ovo até o ninho', 'Drag an egg to the nest', 'Arrastra un huevo al nido', 'Glisse un œuf dans le nid', 'Zieh ein Ei ins Nest', 'Trascina un uovo nel nido', 'Seret telur ke sarang', '卵を巣へドラッグ'),
    hatch: L('Chocar!', 'Hatch!', '¡Eclosionar!', 'Éclore !', 'Schlüpfen!', 'Schiudi!', 'Tetaskan!', 'かえす！'),
    born: L('{pet} nasceu!', '{pet} hatched!', '¡Nació {pet}!', '{pet} est né !', '{pet} ist geschlüpft!', 'È nato: {pet}!', '{pet} menetas!', '{pet}が生まれた！'),
    eggs: L('Seus ovos', 'Your eggs', 'Tus huevos', 'Tes œufs', 'Deine Eier', 'Le tue uova', 'Telurmu', 'もっている卵'),
    shop: L('Ovos', 'Eggs', 'Huevos', 'Œufs', 'Eier', 'Uova', 'Telur', '卵'),
    common: L('Ovo comum', 'Common egg', 'Huevo común', 'Œuf commun', 'Normales Ei', 'Uovo comune', 'Telur biasa', 'ふつうの卵'),
    rare: L('Ovo raro', 'Rare egg', 'Huevo raro', 'Œuf rare', 'Seltenes Ei', 'Uovo raro', 'Telur langka', 'レアな卵'),
    soldOut: L('Todos a caminho', 'All on the way', 'Todos en camino', 'Tous en route', 'Alle unterwegs', 'Tutti in arrivo', 'Semua dalam perjalanan', 'ぜんぶそろう予定'),
    allHere: L('Já tem todos', 'You have them all', 'Ya los tienes', 'Tu les as tous', 'Alle schon da', 'Li hai tutti', 'Sudah lengkap', 'ぜんぶそろった'),
    gotEgg: L('Ovo novo!', 'New egg!', '¡Huevo nuevo!', 'Nouvel œuf !', 'Neues Ei!', 'Nuovo uovo!', 'Telur baru!', '新しい卵！'),
    album: L('Álbum', 'Album', 'Álbum', 'Album', 'Album', 'Album', 'Album', 'アルバム'),
    albumPrize: L('Prêmio da página: um ovo raro', 'Page prize: a rare egg', 'Premio de la página: un huevo raro', 'Prix de la page : un œuf rare', 'Seitenpreis: ein seltenes Ei', 'Premio della pagina: un uovo raro', 'Hadiah halaman: telur langka', 'ページのごほうび：レアな卵'),
    claim: L('Resgatar', 'Claim', 'Reclamar', 'Récupérer', 'Abholen', 'Riscatta', 'Ambil', '受け取る'),
    claimed: L('Resgatado', 'Claimed', 'Reclamado', 'Récupéré', 'Abgeholt', 'Riscattato', 'Sudah diambil', '受取済み'),
    saved: L('Ovos de chefe guardados', 'Boss eggs kept', 'Huevos de jefe guardados', 'Œufs de boss gardés', 'Boss-Eier verwahrt', 'Uova dei boss custodite', 'Telur bos disimpan', 'ボスの卵を保管中'),
    savedHint: L('Vão chocar quando o lugar deles abrir.', 'They will hatch when their home opens.', 'Eclosionarán cuando se abra su hogar.', 'Ils écloront à l’ouverture de leur habitat.', 'Sie schlüpfen, wenn ihr Zuhause öffnet.', 'Si schiuderanno quando aprirà la loro casa.', 'Menetas saat rumahnya dibuka.', 'すみかが開くとかえります。'),
    needKingdom: L('Requer Reino Nv. {n}', 'Requires Kingdom Lv. {n}', 'Requiere Reino Nv. {n}', 'Requiert Royaume Niv. {n}', 'Erfordert Reich Lv. {n}', 'Richiede Regno Lv. {n}', 'Perlu Kerajaan Lv. {n}', '王国 Lv.{n} が必要'),
    empty: L('Ainda ninguém por aqui.', 'Nobody here yet.', 'Aún no hay nadie aquí.', 'Personne ici pour l’instant.', 'Noch niemand hier.', 'Ancora nessuno qui.', 'Belum ada siapa pun.', 'まだだれもいません。'),
    baby: L('Filhote', 'Baby', 'Cría', 'Bébé', 'Baby', 'Cucciolo', 'Bayi', 'こども'),
    adult: L('Adulto', 'Adult', 'Adulto', 'Adulte', 'Ausgewachsen', 'Adulto', 'Dewasa', 'おとな'),
    level: L('Nível {n}', 'Level {n}', 'Nivel {n}', 'Niveau {n}', 'Stufe {n}', 'Livello {n}', 'Level {n}', 'Lv.{n}'),
    maxLevel: L('Nível máximo', 'Max level', 'Nivel máximo', 'Niveau max', 'Max. Stufe', 'Livello massimo', 'Level maks', '最大レベル'),
    feedHint: L('Arraste a comida até o bicho', 'Drag food to your pet', 'Arrastra comida a tu mascota', 'Glisse la nourriture vers l’animal', 'Zieh Futter zum Tier', 'Trascina il cibo sull’animale', 'Seret makanan ke peliharaan', 'ごはんをドラッグしてあげよう'),
    noFood: L('Colha comida na Colheita', 'Grow food in Harvest', 'Cultiva comida en Cosecha', 'Récolte de la nourriture', 'Ernte Futter', 'Coltiva cibo nel Raccolto', 'Panen makanan dulu', '収穫でごはんを集めよう'),
    goHarvest: L('Ir à Colheita', 'Go to Harvest', 'Ir a Cosecha', 'Aller à la Récolte', 'Zur Ernte', 'Vai al Raccolto', 'Ke Panen', '収穫へ'),
    full: L('Satisfeito! Volte em {t}', 'Full! Back in {t}', '¡Lleno! Vuelve en {t}', 'Rassasié ! Reviens dans {t}', 'Satt! Wieder in {t}', 'Sazio! Torna tra {t}', 'Kenyang! Kembali {t} lagi', 'おなかいっぱい！あと{t}'),
    play: L('Brincar', 'Play', 'Jugar', 'Jouer', 'Spielen', 'Gioca', 'Main', 'あそぶ'),
    playIn: L('Brincar em {t}', 'Play in {t}', 'Jugar en {t}', 'Jouer dans {t}', 'Spielen in {t}', 'Gioca tra {t}', 'Main {t} lagi', 'あと{t}であそべる'),
    grewUp: L('{pet} agora é adulto!', '{pet} is all grown up!', '¡{pet} ya es adulto!', '{pet} est adulte !', '{pet} ist ausgewachsen!', '{pet} ora è adulto!', '{pet} sudah dewasa!', '{pet}がおとなになった！'),
    levelUp: L('{pet} subiu de nível!', '{pet} leveled up!', '¡{pet} subió de nivel!', '{pet} monte de niveau !', '{pet} ist aufgestiegen!', '{pet} è salito di livello!', '{pet} naik level!', '{pet}がレベルアップ！'),
    gifts: L('Coletar presentes', 'Collect gifts', 'Recoger regalos', 'Ramasser les cadeaux', 'Geschenke sammeln', 'Raccogli i regali', 'Ambil hadiah', 'プレゼントを集める'),
    giftHint: L('Adultos deixam presentes', 'Adults leave gifts', 'Los adultos dejan regalos', 'Les adultes laissent des cadeaux', 'Erwachsene bringen Geschenke', 'Gli adulti lasciano regali', 'Hewan dewasa memberi hadiah', 'おとなはプレゼントをくれる'),
    again: L('Continuar', 'Continue', 'Continuar', 'Continuer', 'Weiter', 'Continua', 'Lanjut', 'つづける'),
    next: L('Próximo', 'Next', 'Siguiente', 'Suivant', 'Weiter', 'Avanti', 'Lanjut', '次へ'),
    skip: L('Pular', 'Skip', 'Saltar', 'Passer', 'Überspringen', 'Salta', 'Lewati', 'スキップ'),
    ft1: L('Um ovo está brilhando! Arraste até o ninho.', 'An egg is glowing! Drag it to the nest.', '¡Un huevo brilla! Arrástralo al nido.', 'Un œuf brille ! Glisse-le dans le nid.', 'Ein Ei leuchtet! Zieh es ins Nest.', 'Un uovo brilla! Trascinalo nel nido.', 'Ada telur bersinar! Seret ke sarang.', '卵が光ってる！巣へドラッグしよう。'),
    ft2: L('Já vai nascer! Toque em Chocar.', 'It’s ready! Tap Hatch.', '¡Ya nace! Toca Eclosionar.', 'Il est prêt ! Touche Éclore.', 'Es ist so weit! Tippe auf Schlüpfen.', 'È pronto! Tocca Schiudi.', 'Sudah siap! Ketuk Tetaskan.', 'もうすぐ！「かえす」をタップ。'),
    ft2b: L('Toque em Felinos.', 'Tap Felines.', 'Toca Felinos.', 'Touche Félins.', 'Tippe auf Raubkatzen.', 'Tocca Felini.', 'Ketuk Kucing Hutan.', '「ネコ科」をタップ。'),
    ft3: L('Arraste o milho até o filhote.', 'Drag the corn to your cub.', 'Arrastra el maíz a tu cachorro.', 'Glisse le maïs vers le petit.', 'Zieh den Mais zum Jungtier.', 'Trascina il mais al cucciolo.', 'Seret jagung ke anak hewan.', 'トウモロコシをあげよう。'),
    ft4: L('Agora vamos brincar!', 'Now let’s play!', '¡Ahora a jugar!', 'Jouons maintenant !', 'Jetzt wird gespielt!', 'Ora giochiamo!', 'Ayo main!', 'いっしょにあそぼう！'),
    ft5: L('Um presente! Toque no brilho.', 'A gift! Tap the sparkle.', '¡Un regalo! Toca el brillo.', 'Un cadeau ! Touche l’éclat.', 'Ein Geschenk! Tippe auf das Funkeln.', 'Un regalo! Tocca il luccichio.', 'Hadiah! Ketuk kilaunya.', 'プレゼント！光をタップ。'),
    ft6: L('Abra o álbum para ver quem falta.', 'Open the album to see who’s missing.', 'Abre el álbum para ver quién falta.', 'Ouvre l’album pour voir qui manque.', 'Öffne das Album: Wer fehlt noch?', 'Apri l’album per vedere chi manca.', 'Buka album untuk melihat yang belum ada.', 'アルバムでまだの子を見よう。'),
    ft7: L('Dica: chefes dão ovos!', 'Tip: bosses give eggs!', 'Consejo: ¡los jefes dan huevos!', 'Astuce : les boss donnent des œufs !', 'Tipp: Bosse geben Eier!', 'Consiglio: i boss danno uova!', 'Tips: bos memberi telur!', 'ヒント：ボスは卵をくれる！'),
    err_coins: L('Moedas insuficientes', 'Not enough coins', 'Monedas insuficientes', 'Pas assez de pièces', 'Nicht genug Münzen', 'Monete insufficienti', 'Koin tidak cukup', 'コインが足りません'),
    err_diamonds: L('Diamantes insuficientes', 'Not enough diamonds', 'Diamantes insuficientes', 'Pas assez de diamants', 'Nicht genug Diamanten', 'Diamanti insufficienti', 'Berlian tidak cukup', 'ダイヤが足りません'),
    err_busy: L('O ninho está ocupado', 'The nest is busy', 'El nido está ocupado', 'Le nid est occupé', 'Das Nest ist belegt', 'Il nido è occupato', 'Sarang sedang terisi', '巣は使用中です'),
    err_food: L('Sem essa comida', 'None of that food', 'No tienes esa comida', 'Plus de cette nourriture', 'Kein solches Futter', 'Cibo esaurito', 'Makanan itu habis', 'そのごはんがありません'),
    err_other: L('Agora não dá', 'Not right now', 'Ahora no se puede', 'Pas maintenant', 'Gerade nicht möglich', 'Ora non si può', 'Belum bisa sekarang', '今はできません'),
  };
  LANGS.forEach((l) => { DATA.texts[l] = {}; Object.keys(TX).forEach((k) => { DATA.texts[l][k] = TX[k][l]; }); });

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  root.SANTUARIO_DATA = DATA;
})(typeof window !== 'undefined' ? window : globalThis);

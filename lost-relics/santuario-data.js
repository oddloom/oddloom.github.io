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
    egg: { commonBase: 300, commonStep: 100, rareCoins: 600 },
    feed: { fav: 3, like: 2, other: 1, max: 5, windowH: 4 },
    play: { xp: 5, coinsMin: 10, coinsMax: 25, cooldownH: 4, seconds: 20, ftueSeconds: 10 },
    gift: { perHour: { c: 6, r: 10, l: 16 }, capH: 8 },
    // necessidades estilo bichinho virtual (0-100): caem com o tempo e voltam com cuidado
    needs: { perHour: { h: 7, c: 5, f: 6 }, feedGain: { fav: 45, like: 35, other: 25 }, playGain: 45, bathXp: 3, bathBelow: 70, low: 35 },
    // Evolução em 2 fases de alta dificuldade (padrão modular; cada criatura pode sobrescrever em DATA.creatures)
    evolution: {
      maxStage: 2,
      stages: [
        { stage: 1, key: 'f1', nameKey: 'evoStage1', req: null, reward: null },
        { stage: 2, key: 'f2', nameKey: 'evoStage2', req: { xp: 300, careDays: 10, wins: 25, relics: 1 }, reward: { coins: 800 } },
      ],
    },
    // Registro declarativo de criaturas 3D modulares.
    // Para adicionar uma nova criatura (ex.: passarinho, peixe, macaco):
    //   1. Adicione uma entrada aqui com id, active: true, basePath e (opcional) evolution/fallbackMedia.
    //   2. Coloque os arquivos em assets/santuario/criaturas/<id>/f1..f2-{close.mp4,close.webm,close.webp,corpo.webp,mini.webp}.
    //   Veja também assets/santuario/criaturas/README.md.
    creatures: {
      onca: {
        id: 'onca',
        active: true,
        basePath: A + 'criaturas/onca/',
        fallbackMedia: {
          closeVideoWebm: A + 'mascote-3d-clean/onca-close-loop.webm',
          closeVideo: A + 'mascote-3d-clean/onca-close-loop.mp4',
          closePoster: A + 'mascote-3d-clean/onca-close-fallback.webp',
          body: A + 'mascote-3d-clean/onca-corpo-inteiro.webp',
          floatingFace: A + 'mascote-3d-clean/onca-bolinha-rosto.webp',
        },
      },
    },
    creatureMedia(id, evoStage) {
      const cfg = DATA.creatures && DATA.creatures[id];
      if (!cfg || !cfg.active) return null;
      const st = Math.max(1, Math.min(DATA.evolution.maxStage, Math.floor(+evoStage || 1)));
      const p = (cfg.basePath || (A + 'criaturas/' + id + '/')) + 'f' + st + '-';
      const fb = (cfg.fallbackByStage && cfg.fallbackByStage[st]) || cfg.fallbackMedia || null;
      return {
        stage: st,
        closeVideoWebm: p + 'close.webm',
        closeVideo: p + 'close.mp4',
        closePoster: p + 'close.webp',
        body: p + 'corpo.webp',
        floatingFace: p + 'mini.webp',
        // Brincar V3: rosto novo só-cabeça (F1 sem colar, F2 com colar) +
        // vídeo animado com expressões + camada opcional de pupilas.
        playHead: p + 'play-head.webp',
        playHeadVideoWebm: p + 'play-head.webm',
        playHeadVideo: p + 'play-head.mp4',
        playEyes: p + 'play-eyes.webp',
        // Rosto em canvas (funciona no Safari). band = topo e base da cabeça no quadro de 400px.
        anim: id !== 'onca' ? null : st === 1
          ? { poster: p + 'anim-neutro.webp', clips: [p + 'anim-base', p + 'anim-repouso', p + 'anim-boca'], band: [63, 337] }
          : { poster: p + 'play-head.webp', clips: [p + 'anim-idle'], band: [52, 348] },
        fallback: fb,
      };
    },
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
    penHint: L('Toque num criadouro para cuidar dos bichos.', 'Tap a habitat to care for its animals.', 'Toca un hábitat para cuidar a sus animales.', 'Touche un habitat pour soigner ses animaux.', 'Tippe auf ein Gehege, um die Tiere zu pflegen.', 'Tocca un recinto per curare gli animali.', 'Ketuk kandang untuk merawat hewan.', '飼育場をタップしてお世話しよう。'),
    nursery: L('Berçário', 'Nursery', 'Guardería', 'Pouponnière', 'Kinderstube', 'Nursery', 'Penetasan', '育て場'),
    overview: L('Mapa', 'Map', 'Mapa', 'Carte', 'Karte', 'Mappa', 'Peta', 'マップ'),
    raise: L('+ Criar filhote', '+ Raise a baby', '+ Criar una cría', '+ Élever un bébé', '+ Baby aufziehen', '+ Alleva un cucciolo', '+ Rawat bayi', '＋こどもを育てる'),
    mystery: L('Mistério lendário', 'Legendary mystery', 'Misterio legendario', 'Mystère légendaire', 'Legendäres Rätsel', 'Mistero leggendario', 'Misteri legendaris', '伝説のひみつ'),
    growing: L('Filhotes crescendo', 'Growing babies', 'Crías creciendo', 'Bébés qui grandissent', 'Wachsende Babys', 'Cuccioli in crescita', 'Bayi yang tumbuh', '育ちざかり'),
    nestWait: L('O ovo está chocando.', 'The egg is incubating.', 'El huevo se está incubando.', 'L’œuf est en incubation.', 'Das Ei wird ausgebrütet.', 'L’uovo è in cova.', 'Telur sedang dierami.', '卵をあたためています。'),
    nestReady: L('O ovo está pronto!', 'The egg is ready!', '¡El huevo está listo!', 'L’œuf est prêt !', 'Das Ei ist bereit!', 'L’uovo è pronto!', 'Telur sudah siap!', '卵の準備ができた！'),
    releaseMax: L('Nível máximo: recompensa em dobro!', 'Max level: double reward!', 'Nivel máximo: ¡recompensa doble!', 'Niveau max : récompense doublée !', 'Max. Stufe: doppelte Belohnung!', 'Livello massimo: ricompensa doppia!', 'Level maks: hadiah dobel!', '最大レベル：ごほうび2倍！'),
    release: L('Despedir', 'Release', 'Liberar', 'Libérer', 'Freilassen', 'Libera', 'Lepaskan', 'お別れ'),
    releaseTitle: L('Despedir de {pet}?', 'Release {pet}?', '¿Liberar a {pet}?', 'Libérer {pet} ?', '{pet} freilassen?', 'Liberare {pet}?', 'Lepaskan {pet}?', '{pet}とお別れしますか？'),
    releaseExplain: L('O animal sai do criadouro. O registro fica no álbum e você poderá criar outro depois.', 'The animal leaves its habitat. Its album record stays, and you can raise another later.', 'El animal deja el hábitat. Su registro queda en el álbum y podrás criar otro después.', 'L’animal quitte son habitat. Son souvenir reste dans l’album et tu pourras en élever un autre.', 'Das Tier verlässt sein Gehege. Der Albumeintrag bleibt und du kannst später ein anderes aufziehen.', 'L’animale lascia il recinto. Il ricordo resta nell’album e potrai allevarne un altro.', 'Hewan meninggalkan kandang. Catatannya tetap di album dan kamu bisa merawat yang lain.', 'どうぶつは飼育場を出ます。アルバムには残り、また別の子を育てられます。'),
    releaseReward: L('Recompensa: {n} moedas', 'Reward: {n} coins', 'Recompensa: {n} monedas', 'Récompense : {n} pièces', 'Belohnung: {n} Münzen', 'Ricompensa: {n} monete', 'Hadiah: {n} koin', 'ごほうび：{n}コイン'),
    releasePending: L('Inclui {n} moedas de presentes acumulados.', 'Includes {n} coins in accumulated gifts.', 'Incluye {n} monedas de regalos acumulados.', 'Comprend {n} pièces de cadeaux accumulés.', 'Enthält {n} Münzen angesammelter Geschenke.', 'Include {n} monete di regali accumulati.', 'Termasuk {n} koin hadiah terkumpul.', 'たまったプレゼント{n}コインを含みます。'),
    releaseDone: L('{pet} partiu em segurança.', '{pet} has safely departed.', '{pet} partió a salvo.', '{pet} est parti en sécurité.', '{pet} ist sicher aufgebrochen.', '{pet} è partito al sicuro.', '{pet} pergi dengan selamat.', '{pet}は元気に旅立ちました。'),
    cancel: L('Cancelar', 'Cancel', 'Cancelar', 'Annuler', 'Abbrechen', 'Annulla', 'Batal', 'キャンセル'),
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
    needHunger: L('Fome', 'Hunger', 'Hambre', 'Faim', 'Hunger', 'Fame', 'Lapar', 'おなか'),
    needClean: L('Limpeza', 'Clean', 'Limpieza', 'Propreté', 'Sauber', 'Pulizia', 'Bersih', 'きれい'),
    needFun: L('Diversão', 'Fun', 'Diversión', 'Amusement', 'Spaß', 'Gioco', 'Seru', 'たのしさ'),
    actFeed: L('Alimentar', 'Feed', 'Alimentar', 'Nourrir', 'Füttern', 'Dai da mangiare', 'Beri makan', 'ごはん'),
    actBath: L('Dar banho', 'Bathe', 'Bañar', 'Baigner', 'Baden', 'Fai il bagno', 'Mandikan', 'おふろ'),
    bathHint: L('Toque e esfregue com o dedo para dar banho!', 'Tap and rub with your finger to bathe your pet!', '¡Toca y frota con el dedo para bañar a tu mascota!', 'Touche et frotte avec le doigt pour laver ton animal !', 'Tippe und reibe mit dem Finger, um dein Tier zu baden!', 'Tocca e strofina con il dito per fare il bagno al tuo animale!', 'Ketuk dan gosok dengan jari untuk memandikan hewanmu!', 'タップして指でこすって、おふろに入れてあげよう！'),
    bathDone: L('Banho completo!', 'Squeaky clean!', '¡Bien limpio!', 'Tout propre !', 'Blitzblank!', 'Pulitissimo!', 'Bersih kinclong!', 'ぴかぴか！'),
    careNeeded: L('Precisa de cuidado', 'Needs care', 'Necesita cuidados', 'A besoin de soins', 'Braucht Pflege', 'Ha bisogno di cure', 'Butuh perawatan', 'おせわが必要'),
    emptyHabitat: L('Ainda não há bichos aqui. Crie um filhote!', 'No animals here yet. Raise a baby!', 'Aún no hay animales aquí. ¡Cría uno!', 'Pas encore d’animal ici. Élève un bébé !', 'Noch keine Tiere hier. Zieh ein Baby auf!', 'Ancora nessun animale qui. Alleva un cucciolo!', 'Belum ada hewan di sini. Rawat satu bayi!', 'まだ動物がいません。こどもを育てよう！'),
    emptyNursery: L('Nenhum filhote crescendo agora.', 'No babies growing right now.', 'Ninguna cría creciendo ahora.', 'Aucun bébé en croissance.', 'Gerade wächst kein Baby.', 'Nessun cucciolo in crescita.', 'Belum ada bayi yang tumbuh.', '育てているこどもはいません。'),
    ft3b: L('Toque em Alimentar.', 'Tap Feed.', 'Toca Alimentar.', 'Touche Nourrir.', 'Tippe auf Füttern.', 'Tocca Dai da mangiare.', 'Ketuk Beri makan.', '「ごはん」をタップ。'),
    err_other: L('Agora não dá', 'Not right now', 'Ahora no se puede', 'Pas maintenant', 'Gerade nicht möglich', 'Ora non si può', 'Belum bisa sekarang', '今はできません'),
    switchPet: L('Trocar', 'Switch', 'Cambiar', 'Changer', 'Wechseln', 'Cambia', 'Ganti', 'きりかえ'),
    playTagNovelo: L('NOVELO DE CIPÓ', 'VINE BALL', 'OVILLO DE LIANA', 'PELOTE DE LIANE', 'LIANENBALL', 'GOMITOLO', 'BOLA LIANA', 'つるのまり'),
    playTagCanto: L('SIGA O CANTO', 'FOLLOW THE SONG', 'SIGUE EL CANTO', 'SUIS LE CHANT', 'FOLGE DEM LIED', 'SEGUI IL CANTO', 'IKUTI LAGU', 'うたをまねよう'),
    playTagFruta: L('PEGUE A FRUTA', 'CATCH THE FRUIT', 'ATRAPA LA FRUTA', 'ATTRAPE LE FRUIT', 'FANG DIE FRUCHT', 'PRENDI IL FRUTTO', 'TANGKAP BUAH', 'フルーツをとろう'),
    playHintNovelo: L('Toque no novelo no ar!', 'Tap the ball in the air!', '¡Toca el ovillo en el aire!', 'Touche la pelote en l’air !', 'Tippe den Ball in der Luft!', 'Tocca il gomitolo in aria!', 'Ketuk bola di udara!', 'まりをタップしよう！'),
    playHintCanto: L('Repita a sequência das flores', 'Repeat the flower sequence', 'Repite la secuencia de flores', 'Répète la séquence des fleurs', 'Wiederhole die Blumenfolge', 'Ripeti la sequenza dei fiori', 'Ulangi urutan bunga', 'はなのじゅんばんをまねよう'),
    playHintFruta: L('Toque na fruta para marcar!', 'Tap the fruit to score!', '¡Toca la fruta para sumar!', 'Touche le fruit pour marquer !', 'Tippe die Frucht an!', 'Tocca il frutto per fare punti!', 'Ketuk buah untuk skor!', 'フルーツをタップしよう！'),
    playNice: L('Muito bem!', 'Great!', '¡Muy bien!', 'Super !', 'Super!', 'Ottimo!', 'Hebat!', 'すごい！'),
    bathHintSoap: L('Toque no sabonete sempre que ele aparecer!', 'Tap the soap every time it pops up!', '¡Toca el jabón cada vez que aparezca!', 'Touche le savon chaque fois qu’il apparaît !', 'Tippe auf die Seife, wann immer sie auftaucht!', 'Tocca il sapone ogni volta che appare!', 'Ketuk sabun setiap kali muncul!', 'せっけんが出たらタップしよう！'),
    playHintBola: L('Toque na bola!', 'Tap the ball!', '¡Toca la pelota!', 'Touche la balle !', 'Tippe den Ball an!', 'Tocca la palla!', 'Ketuk bolanya!', 'ボールをタップしよう！'),
    bathTitle: L('Hora do banho', 'Bath time', 'Hora del baño', 'Heure du bain', 'Badezeit', 'Ora del bagnetto', 'Waktunya mandi', 'おふろタイム'),
    giftReady: L('Presente pronto', 'Gift ready', 'Regalo listo', 'Cadeau prêt', 'Geschenk bereit', 'Regalo pronto', 'Hadiah siap', 'プレゼントあり'),
    evoStage1: L('Bolinha Fofa', 'Fluffy Puff', 'Bolita Tierna', 'Boule Douce', 'Flauschkugel', 'Pallina Morbida', 'Bola Imut', 'ふわふわ丸'),
    evoStage2: L('Guardião Jovem', 'Young Guardian', 'Guardián Joven', 'Jeune Gardien', 'Junger Wächter', 'Giovane Guardiano', 'Penjaga Muda', '若き守護者'),
    evoPhase: L('Fase {n}', 'Stage {n}', 'Fase {n}', 'Stade {n}', 'Stufe {n}', 'Fase {n}', 'Tahap {n}', '形態{n}'),
    evoNext: L('Evolução: {name}', 'Next: {name}', 'Evolución: {name}', 'Évolution : {name}', 'Entwicklung: {name}', 'Evoluzione: {name}', 'Evolusi: {name}', '次の形態：{name}'),
    evoMax: L('Evolução máxima alcançada', 'Max evolution reached', 'Evolución máxima alcanzada', 'Évolution max atteinte', 'Max. Entwicklung erreicht', 'Evoluzione massima raggiunta', 'Evolusi maks tercapai', '最大形態に到達'),
    evoBtn: L('Evoluir para {name}', 'Evolve to {name}', 'Evolucionar a {name}', 'Évoluer en {name}', 'Entwickeln zu {name}', 'Evolvi in {name}', 'Evolusi ke {name}', '{name}へ進化'),
    evoDone: L('{pet} evoluiu para {name}!', '{pet} evolved into {name}!', '¡{pet} evolucionó a {name}!', '{pet} a évolué en {name} !', '{pet} ist jetzt {name}!', '{pet} è diventato {name}!', '{pet} berevolusi menjadi {name}!', '{pet}が{name}に進化した！'),
    evoReqXp: L('XP', 'XP', 'XP', 'XP', 'XP', 'XP', 'XP', 'XP'),
    evoReqDays: L('Dias', 'Days', 'Días', 'Jours', 'Tage', 'Giorni', 'Hari', '日数'),
    evoReqWins: L('Vitórias', 'Wins', 'Victorias', 'Victoires', 'Siege', 'Vittorie', 'Menang', '勝利'),
    evoReqRelics: L('Relíquias', 'Relics', 'Reliquias', 'Reliques', 'Relikte', 'Reliquie', 'Relik', '遺物'),
    evoReadyTag: L('Pronto para evoluir!', 'Ready to evolve!', '¡Listo para evolucionar!', 'Prêt à évoluer !', 'Bereit zur Entwicklung!', 'Pronto a evolversi!', 'Siap berevolusi!', '進化できるよ！'),
  };
  LANGS.forEach((l) => { DATA.texts[l] = {}; Object.keys(TX).forEach((k) => { DATA.texts[l][k] = TX[k][l]; }); });

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  root.SANTUARIO_DATA = DATA;
})(typeof window !== 'undefined' ? window : globalThis);

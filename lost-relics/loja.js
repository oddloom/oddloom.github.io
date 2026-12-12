/* Loja nova (12/12, pacote aprovado pelo Moa): abas Ofertas e Visual. A arte não tem texto; tudo é escrito aqui.
   Preço: sempre o da Google Play. Produto sem SKU, sem preço ou sem conteúdo definido aparece "em breve", travado. */
(function (root) {
  'use strict';
  const BASE = 'assets/loja-nova/';
  // conteúdo com null = o Moa ainda não definiu (o produto fica travado até preencher)
  const OFFERS = {
    starter: { sku: 'starter_pack', once: 'pack.starter', web: true, coins: 1500, items: { dyn: 3, hammer: 3, orb: 2, moves: 2 } },
    packs: [
      { sku: 'pack_1', icon: 'moedas_pequeno', coins: null, items: { dyn: null, hammer: null } },
      { sku: 'pack_2', icon: 'moedas_medio', coins: null, items: { dyn: null, hammer: null, orb: null }, seal: 'selo_vermelho', tag: 'popular' },
      { sku: 'pack_3', icon: 'moedas_bau', coins: null, items: { dyn: null, hammer: null, orb: null, moves: null }, seal: 'selo_dourado', tag: 'best' },
    ],
    coins: [
      { sku: 'coins_t1', icon: 'moedas_pequeno', coins: null },
      { sku: 'coins_t2', icon: 'moedas_medio', coins: null },
      { sku: 'coins_4000', icon: 'moedas_saco', coins: 4000, web: true }, // produto que já existe na Play
      { sku: 'coins_t4', icon: 'moedas_bau', coins: null },
    ],
  };
  // visual: own = id gravado em save.owned; value = skin aplicada (null = a de fábrica); free = já vem com o jogo
  const VISUAL = [
    { id: 'joias_classica', slot: 'gem', own: 'gem.classic', value: null, free: true, name: 'codex.gem.classic' },
    { id: 'joias_resgate', slot: 'gem', own: 'gem.resgate', value: 'resgate', free: true, name: 'codex.gem.resgate' },
    { id: 'joias_obsidiana_runica', slot: 'gem', own: 'gem.obsidian', value: 'obsidian', sku: 'skin_obsidian', name: 'codex.gem.obsidian' },
    { id: 'joias_reliquias_ouro', slot: 'gem', own: 'gem.gold', value: 'gold', sku: 'skin_gold', name: 'codex.gem.gold' },
    { id: 'joias_templo', slot: 'gem', own: 'gem.temple', value: 'temple', sku: 'skin_temple', name: 'codex.gem.temple' },
    { id: 'joias_solar', slot: 'gem', own: 'gem.solar', value: 'solar', sku: 'skin_solar', name: 'codex.gem.solar' },
    { id: 'palavra_pergaminho', slot: 'word', own: 'word.rare', value: 'rare', sku: 'skin_word_rare', name: 'codex.word.rare' },
  ];
  // fora de venda: só aparecem para quem já tem, para continuar podendo equipar
  const LEGACY = [
    // rastro e tabuleiro saíram da venda até terem arte própria; quem já comprou continua equipando
    { id: 'trail.fire', slot: 'trail', own: 'trail.fire', value: 'fire', art: 'skfire', name: 'codex.trail.fire' },
    { id: 'board.forest', slot: 'board', own: 'board.forest', value: 'forest', art: 'assets/skins-lr/floresta-casa.webp', name: 'codex.board.forest' },
    { id: 'trail.jade', slot: 'trail', own: 'trail.jade', value: 'jade', art: 'skjade', name: 'codex.trail.jade' },
    { id: 'gem.ticket1', slot: 'gem', own: 'gem.ticket1', value: 'ticket1', art: 'assets/skins-lr/ticket1/topaz.webp', name: 'codex.gem.ticket1' },
    { id: 'gem.ticket2', slot: 'gem', own: 'gem.ticket2', value: 'ticket2', art: 'assets/skins-lr/ticket2/topaz.webp', name: 'codex.gem.ticket2' },
  ];
  // Catálogo liberado na loja. Os demais bichos do Santuário não perdem a posse.
  const PREVIEW_PETS = ['onca'];
  const ONCA_PEDESTAL = 'assets/santuario/mascote-2d/02-sprites-onca/corpo/corpo-em-pe-feliz.webp';
  const ITEM_ART = { dyn: 'booster_dinamite', hammer: 'booster_martelo', orb: 'booster_orbe_sol', moves: 'booster_ampulheta' };
  const boostIcons = Object.fromEntries(Object.entries(ITEM_ART).map(([key, name]) => [key, BASE + name + '.webp']));
  const boostIcon = (key) => (key === 'dyn' && root.ART?.nodeImg('ixarrow')) || boostIcons[key];
  const K = ['offers', 'visual', 'packs', 'coins', 'jewels', 'effects', 'popular', 'best', 'soon', 'app', 'equip', 'equipped', 'buy', 'cancel'];
  const TXT = {
    pt: ['Ofertas', 'Visual', 'PACOTES', 'MOEDAS', 'JOIAS', 'EFEITOS', 'MAIS POPULAR', 'MELHOR VALOR', 'EM BREVE', 'NO APP', 'EQUIPAR', 'EQUIPADO', 'COMPRAR REFORÇO', 'CANCELAR'],
    en: ['Offers', 'Looks', 'BUNDLES', 'COINS', 'JEWELS', 'EFFECTS', 'MOST POPULAR', 'BEST VALUE', 'COMING SOON', 'IN THE APP', 'EQUIP', 'EQUIPPED', 'BUY BOOSTER', 'CANCEL'],
    es: ['Ofertas', 'Aspecto', 'PAQUETES', 'MONEDAS', 'JOYAS', 'EFECTOS', 'MÁS POPULAR', 'MEJOR PRECIO', 'PRONTO', 'EN LA APP', 'EQUIPAR', 'EQUIPADO', 'COMPRAR POTENCIADOR', 'CANCELAR'],
    fr: ['Offres', 'Apparence', 'PACKS', 'PIÈCES', 'JOYAUX', 'EFFETS', 'POPULAIRE', 'MEILLEUR PRIX', 'BIENTÔT', 'DANS L’APPLI', 'ÉQUIPER', 'ÉQUIPÉ', 'ACHETER LE BONUS', 'ANNULER'],
    de: ['Angebote', 'Aussehen', 'PAKETE', 'MÜNZEN', 'JUWELEN', 'EFFEKTE', 'BELIEBT', 'BESTER WERT', 'BALD', 'IN DER APP', 'ANLEGEN', 'ANGELEGT', 'BOOSTER KAUFEN', 'ABBRECHEN'],
    it: ['Offerte', 'Aspetto', 'PACCHETTI', 'MONETE', 'GIOIELLI', 'EFFETTI', 'PIÙ SCELTO', 'CONVIENE', 'IN ARRIVO', 'NELL’APP', 'EQUIPAGGIA', 'IN USO', 'COMPRA BOOSTER', 'ANNULLA'],
    id: ['Penawaran', 'Tampilan', 'PAKET', 'KOIN', 'PERMATA', 'EFEK', 'TERPOPULER', 'PALING HEMAT', 'SEGERA', 'DI APLIKASI', 'PAKAI', 'DIPAKAI', 'BELI BOOSTER', 'BATAL'],
    ja: ['お得', '見た目', 'セット', 'コイン', '宝石', 'エフェクト', '一番人気', '一番お得', '近日公開', 'アプリで', '装備する', '装備中', 'ブースターを購入', 'キャンセル'],
    hi: ['ऑफ़र', 'लुक', 'पैक', 'सिक्के', 'रत्न', 'प्रभाव', 'सबसे लोकप्रिय', 'सबसे फ़ायदेमंद', 'जल्द आ रहा है', 'ऐप में', 'लगाएँ', 'लगा हुआ', 'बूस्टर खरीदें', 'रद्द करें'],
  };
  const t = (lang, k) => (TXT[lang] || TXT.en)[K.indexOf(k)];
  const defined = (o) => (o.coins === undefined || o.coins > 0) && Object.values(o.items || {}).every((n) => n > 0);
  const all = () => [OFFERS.starter, ...OFFERS.packs, ...OFFERS.coins];
  // para a entrega da compra (game.js): o que cada SKU de moedas/pacote dá
  const product = (sku) => all().find((o) => o.sku === sku) || null;
  const hasStarter = (save) => (save.owned || []).includes(OFFERS.starter.once);
  // Após a validação do comprovante. A marca de compra única também vale em restaurações.
  function grantPack(save, sku) {
    const o = product(sku);
    if (!o || !defined(o) || (o.once && save.owned.includes(o.once))) return 0;
    save.coins = (save.coins || 0) + o.coins;
    for (const [key, n] of Object.entries(o.items || {})) save.items[key] = (save.items[key] || 0) + n;
    if (o.once) save.owned.push(o.once);
    return o.coins;
  }

  let state = { tab: 'offers' };
  const img = (name, cls) => '<img class="' + (cls || '') + '" alt="" src="' + BASE + name + '.webp">';

  // A curva usa as coordenadas da faixa. O texto continua traduzível e selecionável.
  function ribbon(name) {
    return '<div class="lj-ribbon">' + img('faixa_titulo') +
      '<svg viewBox="0 0 480 158" role="img" aria-label="' + name + '">' +
      '<defs><path id="ljArc" d="M52 111 Q240 41 428 111"/></defs>' +
      '<text id="ljName" font-size="65" text-anchor="middle"><textPath href="#ljArc" startOffset="50%">' +
      name + '</textPath></text></svg></div>';
  }

  function fitRibbon(card) {
    const text = card.querySelector('#ljName');
    if (!text) return;
    const fit = () => {
      if (!card.contains(text)) return;
      const width = text.getComputedTextLength();
      const size = Math.min(65, 65 * 328 / (width || 328));
      // Nomes curtos usam só o centro da faixa, onde a curva ficaria quase reta.
      card.querySelector('#ljArc').setAttribute('d', width < 230 ? 'M52 135 Q240 11 428 135' : 'M52 111 Q240 41 428 111');
      text.setAttribute('font-size', size);
      text.setAttribute('dy', (size - 65) * .34);
    };
    fit();
    if (document.fonts?.status === 'loading') document.fonts.ready.then(() => {
      text.setAttribute('font-size', 65);
      fit();
    });
  }

  // ctx: T, lang, save(), app, price(sku), buy(sku), equip(slot, value), sound(), openModal, open(dest), close(), art(key), isOpen()
  function render(ctx, opts) {
    const { T } = ctx, L = ctx.lang, save = ctx.save();
    const old = document.querySelector('#modalCard .lj-scroll');
    const keep = old && old.dataset.tab === state.tab ? old.scrollTop : 0;
    const nf = (n) => n.toLocaleString(L === 'pt' ? 'pt-BR' : L);
    const owns = (v) => v.free || save.owned.includes(v.own);
    const inUse = (v) => (save.skins[v.slot] || null) === v.value;
    const buyBtn = (o, label) => {
      const price = ctx.app && defined(o) ? ctx.price(o.sku) : '';
      if (price) return '<button type="button" class="lj-btn green" data-sku="' + o.sku + '" aria-label="' + label + ' ' + price + '"><span>' + price + '</span></button>';
      return '<button type="button" class="lj-btn green off" disabled aria-label="' + label + '"><span>' + t(L, !ctx.app && o.web ? 'app' : 'soon') + '</span></button>';
    };
    const section = (k) => {
      const label = t(L, k);
      return '<h3 class="lj-sec"><span>' + label[0] + label.slice(1).toLocaleLowerCase(L) + '</span></h3>';
    };
    const itemIcons = (items) => Object.entries(items).map(([k, n]) => '<figure title="' + T('item.' + k) + '">' + '<img alt="' + T('item.' + k) + '" src="' + boostIcon(k) + '">' + (n > 0 ? '<figcaption>×' + n + '</figcaption>' : '') + '</figure>').join('');

    function offers() {
      const s = OFFERS.starter;
      const starter = hasStarter(save) ? '' : '<div class="lj-starter">' + img('card_starter_pack', 'lj-bg') +
        ribbon(T('starter.title')) +
        img('icone_starter_pack', 'lj-chest') + (s.coins > 0 ? '<strong class="lj-starter-coins">' + nf(s.coins) + '</strong>' : '') +
        '<div class="lj-boosts">' + itemIcons(s.items) + '</div>' + buyBtn(s, T('starter.title')) + '</div>';
      const packs = OFFERS.packs.map((p) => '<div class="lj-pack">' + img('card_pacote', 'lj-bg') +
        '<div class="lj-pack-coins">' + img(p.icon) + (p.coins > 0 ? '<strong>' + nf(p.coins) + '</strong>' : '') + '</div>' +
        '<div class="lj-boosts">' + itemIcons(p.items) + '</div>' + buyBtn(p, t(L, 'packs')) +
        (p.seal ? '<div class="lj-seal">' + img(p.seal) + '<em>' + t(L, p.tag) + '</em></div>' : '') + '</div>').join('');
      const coins = OFFERS.coins.map((c) => '<div class="lj-coin">' + img('tile_moedas', 'lj-bg') + img(c.icon, 'lj-coin-ic') +
        (c.coins > 0 ? '<strong>' + nf(c.coins) + '</strong>' : '') + buyBtn(c, t(L, 'coins') + (c.coins > 0 ? ' ' + c.coins : '')) + '</div>').join('');
      return starter + section('packs') + packs + section('coins') + '<div class="lj-coins" id="ljCoins">' + coins + '</div>';
    }

    function visual() {
      const list = VISUAL.concat(LEGACY.filter(owns));
      const artOf = (v) => (v.art ? (v.art.startsWith('assets/') ? v.art : ctx.art(v.art)) : BASE + v.id + '.webp');
      const action = (v) => {
        if (inUse(v)) return '<button type="button" class="lj-btn plate" data-off="' + v.id + '" aria-label="' + t(L, 'equipped') + '">' + img('placa_equipado') + '</button>';
        if (owns(v)) return '<button type="button" class="lj-btn gold" data-equip="' + v.id + '"><span>' + t(L, 'equip') + '</span></button>';
        return buyBtn(v, T(v.name));
      };
      const tile = (v) => '<div class="lj-tile' + (inUse(v) ? ' on' : '') + '" data-id="' + v.id + '">' + img(inUse(v) ? 'tile_visual_equipado' : 'tile_visual', 'lj-bg') +
        '<div class="lj-pick" role="img" aria-label="' + T(v.name) + '"><img alt="" src="' + artOf(v) + '"></div>' + action(v) + '</div>';
      // destaque: pedestal com o bicho; as setas só mostram a prévia, quem equipa é o botão (Moa 12/12)
      const Home = root.LRHome, mine = Home.pets(), equipped = Home.equippedPet().id, id = PREVIEW_PETS.includes(state.pet) ? state.pet : PREVIEW_PETS.includes(equipped) ? equipped : PREVIEW_PETS[0];
      const owned = mine.find((p) => p.id === id);
      const petHTML = id === 'onca' ? '<i class="hm-shadow"></i><img class="hm-petimg onca" alt="" src="' + ONCA_PEDESTAL + '">' : Home.petHTML(owned || { id, adult: false });
      const sp = ((root.SANTUARIO_DATA || {}).species || []).find((x) => x.id === id);
      const petName = sp ? sp.name[L] || sp.name.en : '';
      const arrow = (dir, art, label) => PREVIEW_PETS.length < 2 ? '' : '<button type="button" class="lj-arrow ' + (dir < 0 ? 'prev' : 'next') + '" data-step="' + dir + '" aria-label="' + label + '">' + img(art) + '</button>';
      const label = t(L, id === equipped ? 'equipped' : owned ? 'equip' : 'soon');
      const petBtn = '<button type="button" class="lj-btn green lj-ped-btn"' + (owned && id !== equipped ? ' data-pet-equip="' + id + '"' : ' disabled') + '><span>' + label + '</span></button>';
      const hero = '<div class="lj-ped">' + img('card_pedestal_selva', 'lj-bg') + (petName ? ribbon(petName) : '') +
        '<div class="lj-pet" aria-hidden="true">' + petHTML + '</div>' + arrow(-1, 'seta_esquerda', '‹') + arrow(1, 'seta_direita', '›') + petBtn + '</div>';
      const gems = list.filter((v) => v.slot === 'gem'), rest = list.filter((v) => v.slot !== 'gem');
      return hero + section('jewels') + '<div class="lj-grid lj-jewels">' + gems.map(tile).join('') + '</div>' +
        section('effects') + '<div class="lj-grid">' + rest.map(tile).join('') + '</div>';
    }

    const NAV = [['btnShop', 'home.shop', 'shop', 20], ['btnMissions', 'home.missions', 'missions', 196], ['btnRestore', 'home.challenges', 'challenges', 384],
      ['btnWeekly', 'home.champions', 'champions', 574], ['btnChallenges', 'home.guild', 'guild', 750]];
    const tabBtn = (id, key, icon) => '<button type="button" role="tab" class="lj-tab' + (state.tab === id ? ' on' : '') + '" data-tab="' + id + '" aria-selected="' + (state.tab === id) + '" aria-label="' + t(L, key) + '">' +
      img(state.tab === id ? 'aba_selecionada' : 'aba_normal', 'lj-bg') + img(icon, 'lj-tab-ic') + '</button>';
    const card = ctx.openModal(
      '<header class="sp-wallet lj-head"><div class="sp-coins">' + img('contador_moedas', 'lj-bg') + '<b style="--digits:' + nf(save.coins).length + '">' + nf(save.coins) + '</b></div>' +
      '<button type="button" class="lj-x" id="mBack" aria-label="' + T('close') + '">' + img('botao_fechar') + '</button></header>' +
      '<nav class="lj-tabs" role="tablist">' + tabBtn('offers', 'offers', 'icone_aba_ofertas') + tabBtn('visual', 'visual', 'icone_aba_visual') + '</nav>' +
      (opts && opts.need ? '<p class="lj-need">' + T('shop.short.coins', { n: opts.need }) + '</p>' : '') +
      '<div class="lj-scroll" data-tab="' + state.tab + '">' + (state.tab === 'offers' ? offers() : visual()) + '</div>' +
      (ctx.nav ? '<nav class="lj-nav"><div>' + NAV.map(([id, key, dest, x]) => '<button type="button" data-nav="' + dest + '" style="left:' + (x / 9.41) + '%"' + (dest === 'shop' ? ' aria-current="page" class="on"' : dest === 'missions' && ctx.canRestore?.() ? ' class="ready"' : '') + '><span>' + ctx.navLabel(key) + '</span></button>').join('') + '</div></nav>' : ''));
    card.classList.add('shop-page', 'loja');
    fitRibbon(card);
    const scroll = card.querySelector('.lj-scroll');
    scroll.scrollTop = opts?.starter ? 0 : keep;
    if (opts && opts.toCoins) { const c = card.querySelector('#ljCoins'); if (c) requestAnimationFrame(() => c.scrollIntoView({ block: 'end' })); }
    card.querySelectorAll('.lj-tab').forEach((b) => { b.onclick = () => { if (state.tab === b.dataset.tab) return; ctx.sound(); state.tab = b.dataset.tab; render(ctx); }; });
    const byId = (id) => VISUAL.concat(LEGACY).find((v) => v.id === id);
    card.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => {
      const i = Math.max(0, PREVIEW_PETS.indexOf(state.pet || root.LRHome.equippedPet().id));
      ctx.sound(); state.pet = PREVIEW_PETS[(i + +b.dataset.step + PREVIEW_PETS.length) % PREVIEW_PETS.length]; render(ctx);
    }; });
    // equipar: anda pelos bichos que o jogador tem até chegar no escolhido
    card.querySelectorAll('[data-pet-equip]').forEach((b) => { b.onclick = () => {
      const Home = root.LRHome;
      ctx.sound();
      for (let n = Home.pets().length; n > 0 && Home.equippedPet().id !== b.dataset.petEquip; n--) Home.stepPet(1);
      render(ctx);
    }; });
    card.querySelectorAll('[data-equip]').forEach((b) => { b.onclick = () => { const v = byId(b.dataset.equip); ctx.equip(v.slot, v.value); render(ctx); }; });
    // tocar em "equipado" volta ao visual de fábrica (as joias voltam pela peça clássica)
    card.querySelectorAll('[data-off]').forEach((b) => { b.onclick = () => { const v = byId(b.dataset.off); if (v.value === null) return; ctx.equip(v.slot, null); render(ctx); }; });
    card.querySelectorAll('[data-sku]').forEach((b) => { b.onclick = async () => {
      b.disabled = true; ctx.sound();
      await ctx.buy(b.dataset.sku);
      if (ctx.isOpen()) render(ctx);
    }; });
    card.querySelector('#mBack').onclick = () => { ctx.sound(); ctx.close(); };
    card.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => { if (b.dataset.nav === 'shop') return; ctx.sound(); ctx.nav(b.dataset.nav); }; });
  }
  function open(ctx, tab, opts) {
    state.tab = tab;
    api.refresh = () => { if (ctx.isOpen()) render(ctx); };
    state.pet = null;
    render(ctx, opts);
  }

  const api = { OFFERS, VISUAL, LEGACY, TXT, K, t, product, defined, hasStarter, grantPack, boostIcon, open, render, refresh: null };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LRShop = api;
})(typeof window !== 'undefined' ? window : globalThis);

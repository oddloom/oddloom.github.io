/* Loja nova (12/12, pacote aprovado pelo Moa): página única desde 13/12 (Moa: sem abas; Joias/Efeitos no fim).
   A arte não tem texto; tudo é escrito aqui.
   Preço: sempre o da Google Play. Produto sem SKU, sem preço ou sem conteúdo definido aparece "em breve", travado. */
(function (root) {
  'use strict';
  const BASE = 'assets/loja-nova/';
  // valores de 17/12 (pedido do Moa); o preço em dinheiro é o cadastrado na Google Play
  const OFFERS = {
    starter: { sku: 'starter_pack', once: 'pack.starter', coins: 1500, items: { dyn: 3, hammer: 3, orb: 2, moves: 2 } },
    packs: [
      { sku: 'pack_1', icon: 'moedas_pequeno', coins: 1500, items: { dyn: 2, hammer: 2 } },
      { sku: 'pack_2', icon: 'moedas_medio', coins: 3500, items: { dyn: 3, hammer: 3, orb: 3 }, seal: 'selo_vermelho', tag: 'popular' },
      { sku: 'pack_3', icon: 'moedas_bau', coins: 8000, items: { dyn: 6, hammer: 6, orb: 6, moves: 6 }, seal: 'selo_dourado', tag: 'best' },
    ],
    coins: [
      { sku: 'coins_t1', icon: 'moedas_pequeno', coins: 1000 },
      { sku: 'coins_t2', icon: 'moedas_medio', coins: 2400 },
      { sku: 'coins_4000', icon: 'moedas_saco', coins: 4000 },
      { sku: 'coins_t4', icon: 'moedas_bau', coins: 12000 },
    ],
  };
  // visual: own = id gravado em save.owned; value = skin aplicada (null = a de fábrica); free = já vem com o jogo
  const VISUAL = [
    { id: 'joias_classica', slot: 'gem', own: 'gem.classic', value: null, free: true, name: 'codex.gem.classic' },
    { id: 'joias_realista', slot: 'gem', own: 'gem.realista', value: 'realista', free: true, name: 'gem.old' },
    { id: 'joias_resgate', slot: 'gem', own: 'gem.resgate', value: 'resgate', free: true, name: 'codex.gem.resgate' },
    { id: 'joias_obsidiana_runica', slot: 'gem', own: 'gem.obsidian', value: 'obsidian', sku: 'skin_obsidian', art: 'assets/tabuleiro_v2/skins/loja_obsidian.png', name: 'codex.gem.obsidian' },
    { id: 'joias_reliquias_ouro', slot: 'gem', own: 'gem.gold', value: 'gold', sku: 'skin_gold', art: 'assets/tabuleiro_v2/skins/loja_gold.png', name: 'codex.gem.gold' },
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
  const ONCE = {
    pt: 'Compra única', en: 'One-time buy', es: 'Compra única', fr: 'Achat unique',
    de: 'Nur einmal', it: 'Una sola volta', id: 'Sekali beli', ja: '一度限り', hi: 'सिर्फ़ एक बार',
  };
  // A sexta casa (coração) não faz parte do produto. A chave histórica dyn entrega Joias Flecha.
  function starterRewards(T, lang) {
    const { coins, items } = OFFERS.starter;
    const names = lang === 'hi' ? ['सिक्के', '+3 चालें', 'तीर रत्न', 'हथौड़ा', 'सौर गोला'] :
      [T('shop.coins'), T('item.moves'), lang === 'en' ? 'Arrow Gem' : T('item.dyn.one'), T('item.hammer'), T('item.orb')];
    return ['coins', 'moves', 'dyn', 'hammer', 'orb'].map((key, i) => ({
      key, name: names[i], amount: key === 'coins' ? coins : items[key],
      icon: key === 'coins' ? BASE + 'moedas_saco.webp' : key === 'dyn' ?
        (root.ART?.nodeImg('ixarrow') || 'assets/inicio/joia-flecha.webp') : boostIcon(key),
    }));
  }

  // Mede o texto num <text> reto dentro do mesmo SVG.
  // No Safari/iOS (WebKit), getComputedTextLength() dentro de <textPath> desconsidera letras que passam da curva
  // (cortando as pontas sem reduzir a fonte). O <text> reto herda o mesmo CSS e mede a largura inteira.
  function measureSvgText(svg, textEl, baseSize) {
    const str = (textEl.textContent || '').trim();
    let w = 0;
    if (svg && typeof document !== 'undefined' && typeof document.createElementNS === 'function') {
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      probe.setAttribute('x', '0');
      probe.setAttribute('y', '0');
      probe.setAttribute('visibility', 'hidden');
      probe.setAttribute('font-size', baseSize);
      probe.style.fontSize = baseSize + 'px';
      probe.textContent = str;
      svg.appendChild(probe);
      try {
        const ctl = typeof probe.getComputedTextLength === 'function' ? probe.getComputedTextLength() : 0;
        let box = 0;
        try { box = typeof probe.getBBox === 'function' ? (probe.getBBox().width || 0) : 0; } catch (e) {}
        w = Math.max(ctl || 0, box || 0);
      } finally {
        svg.removeChild(probe);
      }
    }
    if (!w && typeof textEl.getComputedTextLength === 'function') {
      textEl.setAttribute('font-size', baseSize);
      w = textEl.getComputedTextLength() || 0;
    }
    if (!w && str && typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof getComputedStyle === 'function') {
      try {
        const cs = getComputedStyle(textEl);
        const ctx2d = document.createElement('canvas').getContext('2d');
        if (ctx2d) {
          ctx2d.font = (cs.fontWeight || '700') + ' ' + baseSize + 'px ' + (cs.fontFamily || 'serif');
          w = (ctx2d.measureText(str).width || 0) * 1.08;
        }
      } catch (e) {}
    }
    return w;
  }

  function applySvgFontSize(textEl, size) {
    textEl.setAttribute('font-size', size);
    if (textEl.style) textEl.style.fontSize = size + 'px';
    const tp = textEl.querySelector ? textEl.querySelector('textPath') : null;
    if (tp) {
      tp.setAttribute('font-size', size);
      if (tp.style) tp.style.fontSize = size + 'px';
      tp.setAttribute('startOffset', '50%');
    }
  }

  function openStarter(ctx) {
    if (hasStarter(ctx.save())) return;
    const { T, lang } = ctx, offer = OFFERS.starter;
    const title = T('home.starter').replace('\n', '');
    const rewards = starterRewards(T, lang);
    const card = ctx.openModal('<div class="sk-art">' +
      '<svg class="sk-title" viewBox="0 0 941 340" role="img" aria-label="' + title + '">' +
        '<defs><path id="skArc" d="M180 304 Q470.5 204 761 304"/></defs>' +
        '<text text-anchor="middle"><textPath href="#skArc" startOffset="50%">' + title + '</textPath></text></svg>' +
      '<button class="sk-x" id="mBack" type="button" aria-label="' + T('close') + '">×</button>' +
      '<div class="sk-items">' + rewards.map(({ key, name, amount, icon }) =>
        '<button type="button" data-reward="' + key + '"><img src="' + icon + '" alt="' + name + '">' +
        (key === 'moves' ? '<b aria-hidden="true">+3</b>' : '') +
        '<span>' + (key === 'coins' ? '' : '×') + amount.toLocaleString(lang === 'pt' ? 'pt-BR' : lang) + '</span></button>'
      ).join('') + '</div>' +
      '<span class="sk-sub" aria-live="polite">' + T('starter.sub') + '</span>' +
      '<button type="button" class="sk-buy" disabled><span></span></button>' +
      '<span class="sk-once">' + ONCE[lang] + '</span></div>');
    card.classList.add('starter-card');
    const buy = card.querySelector('.sk-buy'), sub = card.querySelector('.sk-sub');
    const svg = card.querySelector('.sk-title'), label = card.querySelector('.sk-title text');
    const fit = () => {
      // Unidades da arte. Reserve espaço para acentos e mantenha o centro ao reduzir a letra.
      if (label) {
        const accents = lang === 'fr' || lang === 'hi';
        const max = accents ? 70 : title.length > 10 ? 74 : 77;
        const w = measureSvgText(svg, label, max);
        const size = max * Math.min(1, 400 / (w || 400));
        applySvgFontSize(label, size);
        label.setAttribute('dy', (size - 74) * .4 + (accents ? 6 : lang === 'ja' ? -5 : 0));
      }
      for (const el of card.querySelectorAll('.sk-sub, .sk-once, .sk-buy span')) {
        el.style.fontSize = '';
        if (el.clientWidth && el.scrollWidth > el.clientWidth) {
          const size = parseFloat(getComputedStyle(el).fontSize) * el.clientWidth / el.scrollWidth;
          el.style.fontSize = size * 100 / el.closest('.sk-art').clientWidth + 'cqw';
        }
      }
    };
    let busy = false;
    const refresh = () => {
      if (!ctx.isOpen() || !card.contains(buy)) return;
      if (hasStarter(ctx.save())) return ctx.close();
      const price = ctx.app && defined(offer) ? ctx.price(offer.sku) : '';
      buy.disabled = busy || !price;
      buy.firstChild.textContent = price || t(lang, ctx.app ? 'soon' : 'app');
      fit();
    };
    api.refresh = refresh;
    refresh();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(refresh);
    if (document.fonts?.ready) document.fonts.ready.then(refresh);
    card.querySelectorAll('[data-reward]').forEach((button, i) => {
      button.onclick = () => { sub.textContent = rewards[i].name; fit(); };
    });
    card.querySelector('#mBack').onclick = () => { ctx.sound(); ctx.close(); };
    buy.onclick = async () => {
      if (busy || buy.disabled || hasStarter(ctx.save())) return;
      busy = buy.disabled = true;
      ctx.sound();
      try { await ctx.buy(offer.sku); }
      finally { busy = false; refresh(); }
    };
  }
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
    const init = Math.min(65, Math.max(24, Math.round(314 / Math.max(4.8, (name || '').length * 0.68))));
    return '<div class="lj-ribbon">' + img('faixa_titulo') +
      '<svg viewBox="0 0 480 158" role="img" aria-label="' + name + '">' +
      '<defs><path id="ljArc" d="M52 111 Q240 41 428 111"/></defs>' +
      '<text id="ljName" font-size="' + init + '" text-anchor="middle"><textPath href="#ljArc" startOffset="50%">' +
      name + '</textPath></text></svg></div>';
  }

  function fitRibbon(card) {
    const text = card.querySelector('#ljName');
    const svg = card.querySelector('.lj-ribbon svg') || (text && text.ownerSVGElement);
    if (!text) return;
    const str = (text.textContent || '').trim();
    const fit = () => {
      if (!card.contains(text)) return;
      const width = measureSvgText(svg, text, 65);
      const size = Math.min(65, 65 * 314 / (width || 314));
      // Nomes curtos usam só o centro da faixa, onde a curva ficaria quase reta.
      const arc = card.querySelector('#ljArc');
      if (arc) arc.setAttribute('d', width && width < 230 ? 'M52 135 Q240 11 428 135' : 'M52 111 Q240 41 428 111');
      applySvgFontSize(text, size);
      text.setAttribute('dy', (size - 65) * .34);
    };
    fit();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fit);
    if (typeof document !== 'undefined' && document.fonts) {
      if (document.fonts.ready) document.fonts.ready.then(fit);
      if (typeof document.fonts.load === 'function') {
        document.fonts.load('400 65px "Uncial Antiqua"', str).then(fit, () => {});
        document.fonts.load('700 65px "Uncial Antiqua"', str).then(fit, () => {});
      }
      if (typeof document.fonts.addEventListener === 'function') {
        const onDone = () => {
          if (card.contains(text)) fit();
          else document.fonts.removeEventListener('loadingdone', onDone);
        };
        document.fonts.addEventListener('loadingdone', onDone);
      }
    }
  }

  // ctx: T, lang, save(), app, price(sku), buy(sku), equip(slot, value), sound(), openModal, close(), art(key), isOpen()
  function render(ctx, opts) {
    const { T } = ctx, L = ctx.lang, save = ctx.save();
    const old = document.querySelector('#modalCard .lj-scroll');
    const keep = old ? old.scrollTop : 0;
    const nf = (n) => n.toLocaleString(L === 'pt' ? 'pt-BR' : L);
    const owns = (v) => v.free || save.owned.includes(v.own);
    const inUse = (v) => (save.skins[v.slot] || null) === v.value;
    const buyBtn = (o, label) => {
      const price = ctx.app && defined(o) ? ctx.price(o.sku) : '';
      if (price) return '<button type="button" class="lj-btn green" data-sku="' + o.sku + '" aria-label="' + label + ' ' + price + '"><span>' + price + '</span></button>';
      return '<button type="button" class="lj-btn green off" disabled aria-label="' + label + '"><span>' + t(L, ctx.app ? 'soon' : 'app') + '</span></button>';
    };
    const section = (k, id) => {
      const label = t(L, k);
      return '<h3 class="lj-sec"' + (id ? ' id="' + id + '"' : '') + '><span>' + label[0] + label.slice(1).toLocaleLowerCase(L) + '</span></h3>';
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
      const artOf = (v) => v.value === 'realista' ? ART.skinGem(0, 'realista') : (v.art ? (v.art.startsWith('assets/') ? v.art : ctx.art(v.art)) : BASE + v.id + '.webp');
      const action = (v) => {
        if (inUse(v)) return '<button type="button" class="lj-btn plate" data-off="' + v.id + '" aria-label="' + t(L, 'equipped') + '">' + img('placa_equipado') + '</button>';
        if (owns(v)) return '<button type="button" class="lj-btn gold" data-equip="' + v.id + '"><span>' + t(L, 'equip') + '</span></button>';
        return buyBtn(v, T(v.name));
      };
      const tile = (v) => '<div class="lj-tile' + (inUse(v) ? ' on' : '') + '" data-id="' + v.id + '">' + img(inUse(v) ? 'tile_visual_equipado' : 'tile_visual', 'lj-bg') +
        '<div class="lj-pick" role="img" aria-label="' + T(v.name) + '"><img alt="" src="' + artOf(v) + '"></div>' + action(v) + '</div>';
      const gems = list.filter((v) => v.slot === 'gem'), rest = list.filter((v) => v.slot !== 'gem');
      // página única (Moa 13/12): joias e efeitos vêm depois das moedas; o atalho "visual" rola até #ljJewels
      return section('jewels', 'ljJewels') + '<div class="lj-grid lj-jewels">' + gems.map(tile).join('') + '</div>' +
        section('effects') + '<div class="lj-grid">' + rest.map(tile).join('') + '</div>';
    }

    const coins = ctx.coinsShown ? ctx.coinsShown() : save.coins;
    const card = ctx.openModal(
      '<header class="sp-wallet lj-head"><div class="sp-coins">' + img('contador_moedas', 'lj-bg') + '<b style="--digits:' + nf(coins).length + '">' + nf(coins) + '</b></div>' +
      '<button type="button" class="lj-x" id="mBack" aria-label="' + T('close') + '">' + img('botao_fechar') + '</button></header>' +
      (opts && opts.need ? '<p class="lj-need">' + T('shop.short.coins', { n: opts.need }) + '</p>' : '') +
      '<div class="lj-scroll">' + offers() + visual() + '</div>');
    card.classList.add('shop-page', 'loja');
    fitRibbon(card);
    const scroll = card.querySelector('.lj-scroll');
    scroll.scrollTop = keep;
    if (opts && opts.toCoins) { const c = card.querySelector('#ljCoins'); if (c) requestAnimationFrame(() => c.scrollIntoView({ block: 'end' })); }
    const byId = (id) => VISUAL.concat(LEGACY).find((v) => v.id === id);
    card.querySelectorAll('[data-equip]').forEach((b) => { b.onclick = () => { const v = byId(b.dataset.equip); ctx.equip(v.slot, v.value); render(ctx); }; });
    // tocar em "equipado" volta ao visual de fábrica (as joias voltam pela peça clássica)
    card.querySelectorAll('[data-off]').forEach((b) => { b.onclick = () => { const v = byId(b.dataset.off); if (v.value === null) return; ctx.equip(v.slot, null); render(ctx); }; });
    card.querySelectorAll('[data-sku]').forEach((b) => { b.onclick = async () => {
      b.disabled = true; ctx.sound();
      await ctx.buy(b.dataset.sku);
      if (ctx.isOpen()) render(ctx);
    }; });
    card.querySelector('#mBack').onclick = () => { ctx.sound(); ctx.close(); };
  }
  function open(ctx, tab, opts) {
    state.tab = tab;
    api.refresh = () => { if (ctx.isOpen()) render(ctx); };
    render(ctx, opts);
    // página única: o atalho de skins abre a loja já rolada até Joias
    if (tab === 'visual') { const j = document.querySelector('#modalCard #ljJewels'); if (j) requestAnimationFrame(() => j.scrollIntoView({ block: 'start' })); }
  }

  const api = { OFFERS, VISUAL, LEGACY, TXT, K, t, product, defined, hasStarter, grantPack, boostIcon, openStarter, starterRewards, fitRibbon, open, render, refresh: null };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LRShop = api;
})(typeof window !== 'undefined' ? window : globalThis);

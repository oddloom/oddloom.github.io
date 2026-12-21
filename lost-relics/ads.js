// Anúncios e eventos de plataforma. O mesmo jogo roda em três lugares, e o
// build escolhe qual em window.ADS_CONFIG.provider:
//   'adsense'          site próprio (AdSense para jogos / Ad Placement API)
//   'crazygames'       CrazyGames (SDK v3)
//   'gamedistribution' GameDistribution (SDK HTML5)
//   'admob'            app Android (Capacitor + @capacitor-community/admob)
// Sem provider (ou AdSense sem ID) roda em modo SIMULADO: tela "anúncio de teste".
// Com provider 'none' não mostra anúncio nenhum.
//
// Onde aparece (Lost Relics): nunca durante a fase.
//  - recompensado: +5 movimentos ao perder (campanha/corrida), +1 energia, 2x moedas na vitória normal e no baú 12h
//  - recompensado na loja (29/11): moedas, até 3 por dia
//  - intersticial e banner: DESLIGADOS em todas as plataformas (Etapa 1, Moa). Só ficam os recompensados, opcionais.
//    O código continua aqui; para religar, o build passa ADS_CONFIG.interstitials / ADS_CONFIG.banners = true.
//    (Regra antiga do intersticial: a partir da fase 4, em transições naturais, cooldown 90s, folga 45s após premiado,
//    nunca no 1º dia de um jogador novo nem para quem já fez uma compra.)
(function (root) {
  const cfg = root.ADS_CONFIG || {};
  const provider = cfg.provider || (cfg.client ? 'adsense' : 'mock');
  let hooks = { pause() {}, resume() {} };
  let mockCount = 0;
  const AD_STATE_KEY = 'lostrelics.ads.v1';
  const MIN_INTERSTITIAL_LEVEL = 4; // fases 1–3 livres como onboarding
  // Etapa 1 (12/2026, Moa): sem intersticial e sem banner em nenhuma plataforma (app, CrazyGames, site); só os recompensados
  // (+5 movimentos, +1 energia...). CrazyGames: midgame não é obrigatório (docs.crazygames.com/requirements/ads/).
  // cfg.interstitials / cfg.banners (true) do build religam.
  // 12/2026 (Moa): o jogo não tem mais anúncio nenhum, nem recompensado. cfg.enabled (true) religa (usado nos testes).
  const ADS_ON = cfg.enabled === true;
  const INTERSTITIALS_ON = ADS_ON && cfg.interstitials === true;
  const BANNERS_ON = ADS_ON && cfg.banners === true;
  const INTERSTITIAL_COOLDOWN_MS = 90 * 1000; // 90s entre intersticiais
  const REWARD_GRACE_MS = 45 * 1000; // evita empilhar intersticial logo após um premiado
  let adState = { lastInterstitialAt: 0, lastRewardedAt: 0 };
  try { adState = Object.assign(adState, JSON.parse(LRStorage.getItem(AD_STATE_KEY)) || {}); } catch (e) {}
  const saveAdState = () => { try { LRStorage.setItem(AD_STATE_KEY, JSON.stringify(adState)); } catch (e) {} };
  const track = (name, params) => { if (root.Telemetry) root.Telemetry.event(name, params || {}); };

  // ---------- simulação ----------
  function mock(kind, done) {
    const T = root.I18N.t;
    const box = document.createElement('div');
    box.className = 'mock-ad';
    box.innerHTML =
      '<div class="mock-card">' +
      '<div class="mock-tag">' + T('ad.tag') + '</div>' +
      '<div class="mock-slot">' + T('ad.slot') + '<br><small>(' +
      T(kind === 'reward' ? 'ad.reward' : 'ad.next') + ')</small></div>' +
      '<div class="mock-timer"></div>' +
      '<button type="button" class="mock-close"></button>' +
      '</div>';
    document.body.appendChild(box);
    const timer = box.querySelector('.mock-timer');
    const close = box.querySelector('.mock-close');
    let left = kind === 'reward' ? 5 : 3;
    const tick = () => {
      timer.textContent = left > 0
        ? T(kind === 'reward' ? 'ad.rewardIn' : 'ad.closeIn') + ' ' + left + 's'
        : (kind === 'reward' ? T('ad.rewardOk') : '');
      close.textContent = T(kind === 'reward' && left > 0 ? 'ad.skip' : 'ad.close');
    };
    tick();
    const iv = setInterval(() => { left--; tick(); if (left <= 0) clearInterval(iv); }, 1000);
    close.addEventListener('click', () => {
      if (kind !== 'reward' && left > 0) return; // intersticial: espera o tempo
      clearInterval(iv);
      box.remove();
      done(left <= 0);
    });
  }

  // ---------- AdSense (site próprio) ----------
  const adsense = {
    init() {
      if (typeof root.adConfig === 'function') {
        try { root.adConfig({ preloadAdBreaks: 'on', sound: 'on' }); } catch (e) {}
      }
    },
    interstitial(cb) {
      root.adBreak({
        type: 'next', name: 'restart',
        beforeAd: () => hooks.pause(), afterAd: () => hooks.resume(),
        adBreakDone: (info) => cb(!info || info.breakStatus === 'viewed' || info.breakStatus === 'dismissed'),
      });
    },
    offerReward({ onAvailable, onReward, onSkip }) {
      let granted = false;
      root.adBreak({
        type: 'reward', name: 'continue',
        beforeAd: () => hooks.pause(), afterAd: () => hooks.resume(),
        beforeReward: (showAdFn) => onAvailable(showAdFn),
        adViewed: () => { granted = true; },
        adDismissed: () => {},
        adBreakDone: () => { if (granted) onReward(); else if (onSkip) onSkip(); },
      });
    },
  };

  // ---------- CrazyGames ----------
  // O SDK precisa de init() assíncrono; tudo que chega antes espera o "ready".
  let cg = null;
  const cgReady = provider === 'crazygames' && root.CrazyGames
    ? root.CrazyGames.SDK.init().then(() => { cg = root.CrazyGames.SDK; try { cg.game.loadingStart(); } catch (e) {} }).catch(() => {})
    : Promise.resolve();
  const crazygames = {
    init() {
      cgReady.then(() => {
        if (!cg) return;
        try {
          const loc = cg.user && cg.user.systemInfo && cg.user.systemInfo.locale;
          if (loc) root.I18N.setDefault(loc);
        } catch (e) {}
      });
    },
    request(type, done) {
      if (!cg) { done(false); return; }
      let ended = false;
      const end = (ok) => { if (ended) return; ended = true; hooks.resume(); done(ok); };
      cg.ad.requestAd(type, {
        adStarted: () => hooks.pause(),
        adFinished: () => end(true),
        adError: () => end(false),
      });
    },
    interstitial(cb) { crazygames.request('midgame', (ok) => cb(ok)); },
    offerReward({ onAvailable, onReward, onSkip }) {
      if (!cg) return;
      onAvailable(() => crazygames.request('rewarded', (ok) => (ok ? onReward() : onSkip && onSkip())));
    },
    // passa pelo cgReady pra não perder o primeiro aviso nem trocar a ordem
    gameplay(on) {
      cgReady.then(() => {
        if (!cg) return;
        try { on ? cg.game.gameplayStart() : cg.game.gameplayStop(); } catch (e) {}
      });
    },
    loading(on) { cgReady.then(() => { if (cg) { try { on ? cg.game.loadingStart() : cg.game.loadingStop(); } catch (e) {} } }); },
  };

  // ---------- GameDistribution ----------
  // O SDK avisa por eventos: SDK_GAME_PAUSE / SDK_GAME_START (pausar e voltar
  // durante o anúncio) e SDK_REWARDED_WATCH_COMPLETE (recompensa liberada).
  let gdRewarded = false;
  // GD_OPTIONS tem que existir ANTES do main.min.js carregar (o build põe no
  // <head>, antes do script do SDK). Aqui só ligamos o tratamento dos eventos.
  if (provider === 'gamedistribution') {
    root.__gdOnEvent = function (ev) {
      if (ev.name === 'SDK_GAME_PAUSE') hooks.pause();
      else if (ev.name === 'SDK_GAME_START') hooks.resume();
      else if (ev.name === 'SDK_REWARDED_WATCH_COMPLETE') gdRewarded = true;
    };
  }
  const gd = () => (typeof root.gdsdk !== 'undefined' ? root.gdsdk : null);
  const gamedistribution = {
    init() {},
    interstitial(cb) {
      const sdk = gd();
      if (!sdk) { cb(false); return; }
      sdk.showAd().then(() => cb(true), () => cb(false));
    },
    offerReward({ onAvailable, onReward, onSkip }) {
      const sdk = gd();
      if (!sdk) return;
      onAvailable(() => {
        gdRewarded = false;
        sdk.showAd('rewarded').then(
          () => (gdRewarded ? onReward() : onSkip && onSkip()),
          () => { hooks.resume(); if (onSkip) onSkip(); });
      });
    },
  };

  // ---------- AdMob (app Android via Capacitor, 18/10) ----------
  // O build do app (tools/build-app.js) põe provider 'admob'. Sem IDs próprios usa os blocos de TESTE do Google.
  // Carrega um intersticial e um recompensado de reserva; depois de mostrar, já carrega o próximo.
  const AM = {
    inter: cfg.interstitialId || 'ca-app-pub-3940256099942544/1033173712',
    reward: cfg.rewardId || 'ca-app-pub-3940256099942544/5224354917',
    // testing true = anúncio de teste mesmo com os IDs reais (pra testar no próprio celular sem violar a política do AdMob)
    testing: cfg.testing != null ? !!cfg.testing : !cfg.interstitialId,
  };
  let am = null, amInter = false, amReward = false, amDone = null, amGranted = false;
  // sem anúncio disponível, espera cada vez mais (até 10 min). Antes pedia a cada 30 s sem parar, o que enchia o AdMob de pedidos sem resposta.
  const AM_RETRY_S = [30, 60, 120, 300, 600];
  const amQueue = { inter: { busy: false, fails: 0 }, reward: { busy: false, fails: 0 } };
  const amLoad = (kind) => {
    const q = amQueue[kind];
    if (!am || q.busy) return; // já tem um pedido em andamento ou esperando a vez
    q.busy = true;
    const p = kind === 'reward' ? am.prepareRewardVideoAd({ adId: AM.reward, isTesting: AM.testing }) : am.prepareInterstitial({ adId: AM.inter, isTesting: AM.testing });
    p.then(() => { q.busy = false; q.fails = 0; if (kind === 'reward') { amReward = true; amServeWaiting(); } else amInter = true; }, () => {
      const wait = AM_RETRY_S[Math.min(q.fails++, AM_RETRY_S.length - 1)];
      setTimeout(() => { q.busy = false; amLoad(kind); }, wait * 1000);
    });
  };
  // premiado que carrega depois da tela aberta: o botão aparece, desde que a mesma tela ainda esteja lá (anchor)
  let amWaiting = null;
  const amShowOffer = ({ onAvailable, onReward, onSkip }) => onAvailable(() => {
    if (!amReward) { if (onSkip) onSkip(); return; }
    amReward = false; amGranted = false; hooks.pause();
    amDone = (ok) => (ok ? onReward() : onSkip && onSkip());
    am.showRewardVideoAd().catch(() => amEnd('reward'));
  });
  const amServeWaiting = () => {
    const o = amWaiting; amWaiting = null;
    if (o && o.anchor && o.anchor.isConnected) amShowOffer(o);
  };
  // regra europeia: quem viu o aviso de consentimento precisa poder rever a escolha
  let amPrivacy = false;
  let amCanRequest = false; // o Google (consentimento) liberou pedir anúncio; sem essa resposta o banner não é pedido
  const amNotePrivacy = (i) => {
    if (i && typeof i.canRequestAds === 'boolean') {
      amCanRequest = i.canRequestAds;
      if (root.Telemetry && root.Telemetry.setAnalyticsConsent) root.Telemetry.setAnalyticsConsent(amCanRequest);
    }
    if (!i || !i.privacyOptionsRequirementStatus) return i;
    amPrivacy = i.privacyOptionsRequirementStatus === 'REQUIRED';
    try { root.dispatchEvent(new root.Event('lr:adprivacy')); } catch (e) {}
    return i;
  };
  const amEnd = (kind, ok) => { hooks.resume(); const d = amDone; amDone = null; if (d) d(kind === 'reward' ? amGranted : ok !== false); amLoad(kind); };

  // ---------- banner embaixo (v1.30, só no app) ----------
  // No menu inicial (desde 01/12), no mapa e nas telas de página inteira: Loja (e diamantes), Campeões, Missões e
  // Desafios. No menu, espera a fila de janelas do dia acabar (hooks.holdMenu) para não piscar. Desde 03/12 também na
  // partida (sem popup por cima). Nunca no tutorial, com popup, carregando ou digitando. Quem não vê anúncio de tela cheia (1º dia, "remover anúncios",
  // comprador antigo) também não vê banner.
  // Contrato com o visual: --ad-banner-h no :root = altura do banner em px CSS (0 sem banner ou se falhar) + 'resize'.
  // O banner é uma camada do Android por cima da página, logo acima da barra do sistema: o CSS reserva o espaço.
  // QUEM VÊ O BANNER (01/12: decisão do Moa pendente; vale a recomendada). Para trocar, mude só BANNER_RULE:
  //   'como-tela-cheia'  não vê: quem comprou "remover anúncios", comprador antigo e jogador no 1º dia (recomendada)
  //   'sem-pagantes'     além desses, não vê quem já pagou qualquer coisa com dinheiro
  //   'todos'            todos veem, menos no 1º dia
  const BANNER_RULE = cfg.bannerRule || 'como-tela-cheia';
  function bannerAllowed(rule) {
    if (!hooks.quiet) return false; // sem a resposta do jogo, não mostra
    if (rule !== 'sem-pagantes' && rule !== 'todos') return !hooks.quiet();
    let save = {};
    try { save = JSON.parse(LRStorage.getItem('lostrelics.save.v1')) || {}; } catch (e) {}
    if (rule === 'todos') return !root.LR.adsQuiet({ adSince: save.adSince }, Date.now());
    return !hooks.quiet() && !root.LR.legacyBuyer({ iapDone: save.iapDone }); // sem 'adsRule', legacyBuyer olha qualquer compra
  }
  const BANNER_TEST_ID = 'ca-app-pub-3940256099942544/6300978111'; // bloco de TESTE do Google
  const BANNER_DELAY_MS = 450; // só entra com a tela parada: não aparece debaixo do dedo no meio de uma troca
  const BANNER_RETRY_S = [60, 120, 300, 600];
  function bannerPlace(doc) {
    const el = (id) => doc.getElementById(id);
    const open = (id) => { const e = el(id); return !!e && !e.hidden; };
    // .tk-ovl = Ticket Aventura: cobre a tela inteira fora do #modal; sem isto o banner ficava em cima do botão Continuar (07/12)
    if (doc.hidden || el('loading') || open('screen-tutorial') || doc.querySelector('.mock-ad, .lr-wait, .tk-ovl')) return '';
    const focus = doc.activeElement;
    if (focus && /^(INPUT|TEXTAREA)$/.test(focus.tagName)) return '';
    // janela aberta: só vale se for uma página inteira (loja, campeões, desafios têm a classe shop-page)
    if (open('modal')) { const card = el('modalCard'); return card && card.classList.contains('shop-page') ? 'pagina' : ''; }
    // 03/12 (Moa): também durante as fases; o tabuleiro e a barra de baixo sobem para caber acima do banner
    if (open('hud')) return 'fase';
    return open('screen-map') ? 'mapa' : open('screen-menu') ? 'menu' : '';
  }
  function createBanner(o) {
    const doc = o.doc, win = o.win;
    let state = 'none'; // none (sem banner) | loading | shown | hidden (carregado, escondido)
    let height = 0, applied = -1, fails = 0, retryAt = 0, showTimer = 0, retryTimer = 0, queued = 0;
    const apply = (h) => {
      if (h === applied) return;
      applied = h;
      doc.documentElement.style.setProperty('--ad-banner-h', h + 'px');
      win.dispatchEvent(new win.Event('resize'));
    };
    const want = () => {
      const place = o.ready() ? bannerPlace(doc) : '';
      return !!place && !(place === 'menu' && o.hold && o.hold()) && !!o.allowed() && Date.now() >= retryAt;
    };
    const reset = () => {
      win.clearTimeout(showTimer); showTimer = 0;
      const had = state !== 'none'; state = 'none'; apply(0);
      return had ? Promise.resolve(o.plugin.removeBanner()).catch(() => {}) : Promise.resolve();
    };
    const fail = () => {
      state = 'none'; apply(0);
      const s = BANNER_RETRY_S[Math.min(fails++, BANNER_RETRY_S.length - 1)];
      retryAt = Date.now() + s * 1000;
      win.clearTimeout(retryTimer); retryTimer = win.setTimeout(sync, s * 1000 + 50);
    };
    const show = () => {
      showTimer = 0;
      if (!want() || state === 'loading' || state === 'shown') return;
      if (state === 'hidden') {
        state = 'shown';
        Promise.resolve(o.plugin.resumeBanner()).catch(() => { state = 'none'; apply(0); sync(); });
        return;
      }
      state = 'loading';
      Promise.resolve(o.plugin.showBanner({ adId: o.adId, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: o.testing }))
        .catch(() => { if (state !== 'none') fail(); });
    };
    function sync() {
      if (!want()) {
        win.clearTimeout(showTimer); showTimer = 0;
        if (state === 'shown' || state === 'loading') {
          state = 'hidden'; // esconder em vez de destruir: não faz um pedido novo a cada troca de tela
          Promise.resolve(o.plugin.hideBanner()).catch(() => { state = 'none'; });
        }
        apply(0);
        return;
      }
      if (height) apply(height); // altura já conhecida: reserva o lugar antes, para a tela não pular quando o banner entrar
      else if (applied < 0) apply(0);
      if ((state === 'none' || state === 'hidden') && !showTimer) showTimer = win.setTimeout(show, BANNER_DELAY_MS);
    }
    const later = () => { if (!queued) queued = win.setTimeout(() => { queued = 0; sync(); }, 40); };
    o.plugin.addListener('bannerAdSizeChanged', (e) => {
      const h = Math.max(0, Math.round(Number(e && e.height) || 0));
      if (!h || state === 'none') return; // 0 = escondido ou removido: quem decide o 0 é o sync
      height = h; fails = 0;
      if (state === 'loading') state = 'shown';
      if (state === 'shown' && want()) apply(h);
    });
    o.plugin.addListener('bannerAdFailedToLoad', () => { if (state !== 'none') fail(); });
    new win.MutationObserver(later).observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    ['visibilitychange', 'focusin', 'focusout'].forEach((n) => doc.addEventListener(n, later));
    apply(0);
    return { sync, reset, state: () => state };
  }
  let banner = null;

  const admob = {
    init() {
      const C = root.Capacitor;
      am = C && ((C.Plugins && C.Plugins.AdMob) || (C.registerPlugin && C.registerPlugin('AdMob')));
      if (!am) return;
      // nomes do plugin atual, sem "on" na frente; com o nome antigo o aviso nunca chegava e o jogo travava depois de fechar o anúncio (30/10)
      am.addListener('interstitialAdDismissed', () => amEnd('inter', true));
      am.addListener('interstitialAdFailedToShow', () => amEnd('inter', false));
      am.addListener('onRewardedVideoAdReward', () => { amGranted = true; });
      am.addListener('onRewardedVideoAdDismissed', () => amEnd('reward'));
      am.addListener('onRewardedVideoAdFailedToShow', () => amEnd('reward'));
      // banner: no app de verdade só com o bloco próprio; em teste, sempre o bloco de teste do Google
      const bannerId = AM.testing ? BANNER_TEST_ID : cfg.bannerId;
      if (BANNERS_ON && bannerId && root.document && root.MutationObserver) {
        banner = createBanner({
          plugin: am, doc: root.document, win: root, adId: bannerId, testing: AM.testing,
          ready: () => amCanRequest,
          allowed: () => bannerAllowed(BANNER_RULE),
          hold: () => !!(hooks.holdMenu && hooks.holdMenu()),
        });
      }
      // consentimento (Europa/LGPD): o próprio AdMob decide se precisa mostrar o formulário
      am.initialize({ initializeForTesting: AM.testing })
        .then(() => am.requestConsentInfo().then(amNotePrivacy).then((i) => (i.isConsentFormAvailable && i.status === 'REQUIRED' ? am.showConsentForm().then(amNotePrivacy) : null)).catch(() => {}))
        .then(() => { if (INTERSTITIALS_ON) amLoad('inter'); amLoad('reward'); if (banner) banner.sync(); }, () => {});
    },
    interstitial(cb) {
      if (!INTERSTITIALS_ON) { cb(false); return; }
      if (!am || !amInter) { if (am && !amInter) amLoad('inter'); cb(false); return; }
      amInter = false; amDone = (ok) => cb(ok !== false); hooks.pause();
      am.showInterstitial().catch(() => amEnd('inter', false));
    },
    offerReward(o) {
      if (!am) return;
      amWaiting = null; // só a oferta da tela mais recente pode esperar
      if (!amReward) { if (o.anchor) amWaiting = o; amLoad('reward'); return; }
      amShowOffer(o);
    },
    privacyRequired: () => amPrivacy,
    // ao rever a escolha de privacidade, o banner atual sai e o próximo pedido já segue a escolha nova
    showPrivacy() {
      if (!am) return Promise.resolve();
      const before = banner ? (amCanRequest = false, banner.reset()) : Promise.resolve();
      return before.then(() => am.showPrivacyOptionsForm()).catch(() => {})
        .then(() => am.requestConsentInfo().then(amNotePrivacy).then(() => { if (banner) banner.sync(); }).catch(() => {}));
    },
  };

  // ---------- simulação / desligado ----------
  const simulated = {
    init() {},
    // o jogo já chama só a cada 3 fases
    interstitial(cb) { mockCount++; mock('next', () => cb(true)); },
    offerReward({ onAvailable, onReward, onSkip }) {
      onAvailable(() => mock('reward', (ok) => (ok ? onReward() : onSkip && onSkip())));
    },
  };
  const none = { init() {}, interstitial(cb) { cb(false); }, offerReward() {} };

  const chosen = {
    adsense: typeof root.adBreak === 'function' ? adsense : simulated,
    crazygames, gamedistribution, admob, none,
  }[provider] || simulated;
  // desligado: nada é iniciado nem pedido; a CrazyGames segue só com os avisos de carregamento e de partida
  const impl = ADS_ON ? chosen : provider === 'crazygames' ? Object.assign({}, chosen, none, { init: chosen.init }) : none;
  impl.init();

  root.Ads = {
    provider,
    config: { interstitials: INTERSTITIALS_ON, banners: BANNERS_ON, minInterstitialLevel: MIN_INTERSTITIAL_LEVEL, interstitialCooldownMs: INTERSTITIAL_COOLDOWN_MS, rewardGraceMs: REWARD_GRACE_MS },
    // o jogo informa como pausar/voltar o som durante o anúncio
    setHooks(h) { hooks = Object.assign(hooks, h); },
    // Entre partidas. cb() roda depois do anúncio (ou na hora, se não houver).
    interstitial(cb, meta) {
      const level = Math.floor(+((meta && meta.level) || 0)), placement = (meta && meta.placement) || 'transition', now = Date.now();
      // Protege onboarding (fases 1–3), respeita cooldown de 90s e evita empilhar logo após premiado.
      if (
        provider === 'none' || !INTERSTITIALS_ON ||
        (level > 0 && level < MIN_INTERSTITIAL_LEVEL) ||
        (hooks.quiet && hooks.quiet()) || // 1º dia de jogador novo e quem já comprou
        now - adState.lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS ||
        now - (adState.lastRewardedAt || 0) < REWARD_GRACE_MS
      ) { cb(); return; }
      track('ad_offer', { mode: 'interstitial', level, placement });
      impl.interstitial((shown) => {
        if (shown !== false) {
          adState.lastInterstitialAt = Date.now(); saveAdState();
          track('ad_result', { mode: 'interstitial', level, placement, result: 'completed' });
        } else {
          track('ad_result', { mode: 'interstitial', level, placement, result: 'unavailable' });
        }
        cb();
      });
    },
    // Recompensado. onAvailable(show) só é chamado se existir anúncio;
    // aí o jogo mostra o botão e chama show() quando o jogador tocar.
    offerReward(o) {
      const level = Math.floor(+((o && o.level) || 0)), placement = (o && o.placement) || 'reward';
      impl.offerReward({
        anchor: o && o.anchor,
        onAvailable(show) {
          track('ad_offer', { mode: 'rewarded', level, placement });
          o.onAvailable(() => { track('ad_result', { mode: 'rewarded', level, placement, result: 'started' }); show(); });
        },
        onReward() { adState.lastRewardedAt = Date.now(); saveAdState(); track('ad_result', { mode: 'rewarded', level, placement, result: 'rewarded' }); o.onReward(); },
        onSkip() { track('ad_result', { mode: 'rewarded', level, placement, result: 'skipped' }); if (o.onSkip) o.onSkip(); },
      });
    },
    privacyRequired: () => !!(impl.privacyRequired && impl.privacyRequired()),
    showPrivacy() { return impl.showPrivacy ? impl.showPrivacy() : Promise.resolve(); },
    // partida rodando (true) ou parada (false): a CrazyGames usa nas métricas
    gameplay(on) { if (impl.gameplay) impl.gameplay(on); },
    loading(on) { if (impl.loading) impl.loading(on); },
  };
})(this);

// Telemetria anônima e leve do Lost Relics.
// Guarda a fila offline e envia em lotes ao mesmo Worker usado pelos recordes.
(function (root) {
  'use strict';
  const API = String(root.LR_TELEMETRY_API || root.LR_RECORDS_API || '').replace(/\/$/, '');
  const STATE_KEY = 'lostrelics.telemetry.v1';
  const CAMPAIGN_KEY = 'lostrelics.campaign.v1';
  const MAX_QUEUE = 120;
  const randomId = () => {
    if (root.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    if (root.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  };
  const clean = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n || 80);
  let stored = { anonId: randomId(), queue: [] };
  try { stored = Object.assign(stored, JSON.parse(LRStorage.getItem(STATE_KEY)) || {}); } catch (e) {}
  if (!stored.anonId) stored.anonId = randomId();
  if (!Array.isArray(stored.queue)) stored.queue = [];
  const sessionId = randomId();
  const native = !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform());
  const platform = root.LR_PLATFORM || (native ? 'android' : (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches ? 'pwa' : 'web'));
  // teste local (servidor em 127.0.0.1/localhost ou código-fonte sem build) não envia: a fila funciona, mas nada sai.
  // O app Android também roda em "localhost", por isso ele fica de fora da regra.
  // 04/12: aparelho do Test Lab da Google (o robô que testa cada versão enviada à Play) não é jogador: nada é enviado.
  // O aviso vem do MainActivity (window.LRTestLab).
  const testLab = !!(native && root.LRTestLab);
  const devRun = testLab || (!native && (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))) || (root.LR_BUILD || 'dev') === 'dev';

  const query = new URLSearchParams(location.search);
  let campaign = {};
  try { campaign = JSON.parse(LRStorage.getItem(CAMPAIGN_KEY)) || {}; } catch (e) {}
  const incoming = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((k) => {
    if (query.get(k)) incoming[k.slice(4)] = clean(query.get(k), 60);
  });
  if (query.get('ref')) incoming.ref = clean(query.get('ref'), 60);
  if (Object.keys(incoming).length) {
    campaign = Object.assign({ firstAt: new Date().toISOString() }, incoming, { lastAt: new Date().toISOString() });
    try { LRStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaign)); } catch (e) {}
  }

  let timer = 0, sending = false;
  const persist = () => {
    try { LRStorage.setItem(STATE_KEY, JSON.stringify({ anonId: stored.anonId, queue: stored.queue.slice(-MAX_QUEUE) })); } catch (e) {}
  };
  const compactParams = (params) => {
    const out = {};
    Object.keys(params || {}).slice(0, 16).forEach((k) => {
      const v = params[k];
      if (typeof v === 'number' && Number.isFinite(v)) out[clean(k, 32)] = v;
      else if (typeof v === 'boolean') out[clean(k, 32)] = v;
      else if (v != null) out[clean(k, 32)] = clean(v, 100);
    });
    return out;
  };
  async function flush(useBeacon) {
    if (!API || devRun || sending || !stored.queue.length) return false;
    const batch = stored.queue.slice(0, 20), body = JSON.stringify({ events: batch });
    if (useBeacon && navigator.sendBeacon) {
      // text/plain não precisa de pré-verificação (CORS). Com application/json o envio era barrado e o evento se perdia.
      const ok = navigator.sendBeacon(API + '/events', new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      if (ok) { stored.queue.splice(0, batch.length); persist(); }
      return ok;
    }
    sending = true;
    try {
      const res = await fetch(API + '/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true });
      if (!res.ok) throw new Error('telemetry_' + res.status);
      stored.queue.splice(0, batch.length); persist();
      if (stored.queue.length) setTimeout(() => flush(false), 250);
      return true;
    } catch (e) { return false; }
    finally { sending = false; }
  }
  // Espelho opcional para Firebase Analytics (somente app Android, somente após consentimento UMP).
  // Lista branca fechada: tutorial_begin, tutorial_complete, play_tap, pre_level_open, level_start, level_end, level_fail,
  // level_abandon, level_1_complete, level_5_complete, level_10_complete, map_unlock (04/12, aprovado pelo Moa; só números e palavras fixas).
  // level_end leva success 'true' | 'false'.
  // Nenhum dado pessoal (nome, apelido, e-mail, ID de conta, anonId ou texto livre) é enviado.
  const FB_ONCE_KEY = 'lostrelics.fb.once.v1';
  let fbOnce = {};
  try { fbOnce = JSON.parse(LRStorage.getItem(FB_ONCE_KEY)) || {}; } catch (e) { fbOnce = {}; }
  const saveFbOnce = () => { try { LRStorage.setItem(FB_ONCE_KEY, JSON.stringify(fbOnce)); } catch (e) {} };
  let fbConsent = null; // null = aguardando UMP | true = autorizado | false = recusado
  const fbPending = [];
  let fbPluginCache = null;
  const getFbPlugin = () => {
    if (!native) return null;
    if (fbPluginCache) return fbPluginCache;
    const C = root.Capacitor;
    const p = C && ((C.Plugins && C.Plugins.FirebaseAnalytics) || (C.registerPlugin && C.registerPlugin('FirebaseAnalytics')));
    if (p && typeof p.logEvent === 'function') fbPluginCache = p;
    return fbPluginCache;
  };
  const fbDeliver = (item) => {
    const fb = getFbPlugin();
    if (!fb || fbConsent !== true) return false;
    if (item.onceKey) {
      if (fbOnce[item.onceKey]) return false;
      fbOnce[item.onceKey] = 1;
      saveFbOnce();
    }
    try { Promise.resolve(fb.logEvent({ name: item.name, params: item.params || {} })).catch(() => {}); } catch (e) {}
    return true;
  };
  const fbEnqueue = (item) => {
    if (!native || testLab) return;
    if (item.onceKey && fbOnce[item.onceKey]) return;
    if (fbConsent === true) { fbDeliver(item); return; }
    if (fbConsent === false) return;
    if (item.onceKey && fbPending.some((x) => x.onceKey === item.onceKey)) return;
    if (fbPending.length < 12) fbPending.push(item);
  };
  const FB_MODES = ['normal', 'hard', 'weekly', 'rescue'];
  const FB_REASONS = ['map', 'restart', 'pagehide', 'leave'];
  const fbInt = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
  const fbMode = (m) => (FB_MODES.includes(m) ? m : 'normal');
  const fbSecs = (p) => fbInt((Number(p.duration_ms) || 0) / 1000, 86400);
  function mirrorToFirebase(name, params) {
    if (!native) return;
    const p = params || {};
    if (name === 'tutorial_begin') {
      fbEnqueue({ name: 'tutorial_begin', params: {}, onceKey: 'tutorial_begin' });
      return;
    }
    if (name === 'play_tap' || name === 'pre_level_open') {
      const lvl = Number(p.level);
      if (Number.isInteger(lvl) && lvl >= 1) {
        const q = { level: lvl };
        if (name === 'pre_level_open') q.mode = fbMode(p.mode);
        fbEnqueue({ name, params: q });
      }
      return;
    }
    if (name === 'level_abandon') {
      const lvl = Number(p.level);
      if (Number.isInteger(lvl) && lvl >= 1) {
        fbEnqueue({ name: 'level_abandon', params: { level_name: 'L' + lvl, level: lvl, mode: fbMode(p.mode),
          reason: FB_REASONS.includes(p.result) ? p.result : 'leave', moves_left: fbInt(p.moves_left, 999), duration_s: fbSecs(p) } });
      }
      return;
    }
    if (name === 'tutorial_complete') {
      fbEnqueue({ name: 'tutorial_complete', params: {}, onceKey: 'tutorial_complete' });
      return;
    }
    if (name === 'level_start') {
      const lvl = Number(p.level);
      if (Number.isInteger(lvl) && lvl >= 1) {
        fbEnqueue({ name: 'level_start', params: { level_name: 'L' + lvl, level: lvl } });
      }
      return;
    }
    if (name === 'level_end') {
      const lvl = Number(p.level);
      if (Number.isInteger(lvl) && lvl >= 1) {
        const win = p.result === 'win';
        const score = Math.max(0, Math.floor(Number(p.score) || 0));
        fbEnqueue({ name: 'level_end', params: { level_name: 'L' + lvl, level: lvl, success: String(win), score, moves_left: fbInt(p.moves_left, 999), duration_s: fbSecs(p) } });
        if (p.result === 'lose') fbEnqueue({ name: 'level_fail', params: { level_name: 'L' + lvl, level: lvl, mode: fbMode(p.mode), moves_left: fbInt(p.moves_left, 999), duration_s: fbSecs(p) } });
        if (win && lvl === 1) fbEnqueue({ name: 'level_1_complete', params: {}, onceKey: 'level_1_complete' });
        if (win && lvl === 5) fbEnqueue({ name: 'level_5_complete', params: {}, onceKey: 'level_5_complete' });
        if (win && lvl === 10) fbEnqueue({ name: 'level_10_complete', params: {}, onceKey: 'level_10_complete' });
      }
      return;
    }
    if (name === 'map_unlock') {
      const map = Number(p.map);
      if (Number.isInteger(map) && map >= 2) {
        fbEnqueue({ name: 'map_unlock', params: { map }, onceKey: 'map_unlock_' + map });
      }
    }
  }
  function setAnalyticsConsent(granted) {
    const allow = !!granted && !testLab; // no Test Lab o Firebase fica desligado
    fbConsent = allow;
    if (!native) return;
    const fb = getFbPlugin();
    const status = allow ? 'GRANTED' : 'DENIED';
    if (fb) {
      if (typeof fb.setConsent === 'function') {
        ['ANALYTICS_STORAGE', 'AD_STORAGE', 'AD_USER_DATA', 'AD_PERSONALIZATION'].forEach((type) => {
          try { Promise.resolve(fb.setConsent({ type, status })).catch(() => {}); } catch (e) {}
        });
      }
      if (typeof fb.setEnabled === 'function') {
        try { Promise.resolve(fb.setEnabled({ enabled: allow })).catch(() => {}); } catch (e) {}
      }
    }
    if (!allow) { fbPending.length = 0; return; }
    while (fbPending.length) fbDeliver(fbPending.shift());
  }

  function event(name, params) {
    if (!/^[a-z][a-z0-9_]{1,39}$/.test(name || '')) return;
    stored.queue.push({
      id: randomId(), name, ts: new Date().toISOString(), anonId: stored.anonId, sessionId,
      platform, lang: clean(root.I18N && I18N.lang || navigator.language || '', 12),
      build: clean(root.LR_BUILD || 'dev', 24), campaign, params: compactParams(params),
    });
    if (stored.queue.length > MAX_QUEUE) stored.queue.splice(0, stored.queue.length - MAX_QUEUE);
    persist();
    clearTimeout(timer); timer = setTimeout(() => flush(false), 1200);
    mirrorToFirebase(name, params);
  }

  let activeMs = 0, visibleSince = document.hidden ? 0 : Date.now(), metaProvider = null, lastEndedAt = 0;
  const currentDurationSec = () => {
    const extra = visibleSince ? Math.max(0, Date.now() - visibleSince) : 0;
    return Math.round((activeMs + extra) / 1000);
  };
  function recordSessionEnd(useBeacon) {
    const now = Date.now();
    if (now - lastEndedAt < 3000) return;
    lastEndedAt = now;
    const extra = typeof metaProvider === 'function' ? (metaProvider() || {}) : {};
    const params = Object.assign({ durationSec: currentDurationSec() }, extra);
    event('session_end', params);
    flush(useBeacon);
  }
  root.addEventListener('online', () => flush(false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (visibleSince) { activeMs += Math.max(0, Date.now() - visibleSince); visibleSince = 0; }
      recordSessionEnd(true);
    } else {
      visibleSince = Date.now();
    }
  });
  root.addEventListener('pagehide', () => {
    if (visibleSince) { activeMs += Math.max(0, Date.now() - visibleSince); visibleSince = 0; }
    recordSessionEnd(true);
  });
  root.addEventListener('error', (e) => event('client_error', { message: e.message, file: (e.filename || '').split('/').pop(), line: e.lineno || 0 }));
  root.addEventListener('unhandledrejection', (e) => event('client_error', { message: e.reason && (e.reason.message || String(e.reason)) }));
  root.Telemetry = {
    event, flush, getCampaign: () => Object.assign({}, campaign), getAnonId: () => stored.anonId,
    setMetaProvider: (fn) => { metaProvider = fn; },
    getDurationSec: currentDurationSec,
    setAnalyticsConsent,
  };
  event('session_start', { path: location.pathname, standalone: platform === 'pwa' });
})(window);

// 30/12: medição que fica SÓ no aparelho (tempo de carga, 1ª jogada e última tela). Não entra na fila da telemetria,
// não vai para a nuvem e não usa a rede. Para ler no depurador: LRMedicao.ler()
(function (root) {
  'use strict';
  const KEY = 'lostrelics.medicao.v1', MAX = 20;
  const agora = () => Math.round(root.performance ? performance.now() : 0);
  // diagnóstico local do aparelho: mostra por onde a tela passou, não diz por que parou (não é abandono)
  let dados = { sessoes: [], primeira: null };
  try { dados = Object.assign(dados, JSON.parse(LRStorage.getItem(KEY)) || {}); } catch (e) {}
  if (!Array.isArray(dados.sessoes)) dados.sessoes = [];
  dados.tipo = 'diagnostico-local';
  // robô: aparelho do Test Lab da Google, navegador automatizado ou sem tela. Sem sinal nenhum ainda pode ser robô.
  const robo = () => root.LRTestLab ? 'testlab' : navigator.webdriver ? 'automacao'
    : /HeadlessChrome|Lighthouse|bot\b|crawler|spider/i.test(navigator.userAgent || '') ? 'agente' : null;
  const sessao = { cargaMs: null, jogadaMs: null, jogadaNaFaseMs: null, jogadaFase: null, ultimaTela: 'carregando', telas: [], robo: robo() };
  const MAX_TELAS = 30;
  const passo = (nome) => { if (sessao.telas[sessao.telas.length - 1] !== nome) sessao.telas = sessao.telas.concat(nome).slice(-MAX_TELAS); };
  dados.sessoes = dados.sessoes.slice(-(MAX - 1)).concat(sessao);
  let tela = null, inicioFase = 0, faseAtual = null;
  let saindo = false, marcado = false;
  function gravar() {
    sessao.robo = robo(); // o aviso do Test Lab pode chegar depois da página
    if (tela) { try { sessao.ultimaTela = tela(); } catch (e) {} }
    // saida = página escondida ou fechada; a última tela continua a mesma
    const fora = document.hidden || saindo;
    if (tela && !(fora && sessao.telas[sessao.telas.length - 1] === 'saida')) passo(sessao.ultimaTela);
    if (fora) passo('saida');
    try { LRStorage.setItem(KEY, JSON.stringify(dados)); } catch (e) {}
  }
  // troca de tela: grava depois que o código atual terminar (janela já com a classe certa)
  function mudou() {
    if (marcado) return;
    marcado = true;
    Promise.resolve().then(() => { marcado = false; gravar(); });
  }
  root.LRMedicao = {
    mudou,
    tela(fn) { tela = fn; },
    carregou() { if (sessao.cargaMs == null) sessao.cargaMs = agora(); gravar(); },
    fase(id) { inicioFase = agora(); faseAtual = id; gravar(); },
    jogada() {
      if (sessao.jogadaMs != null) return;
      sessao.jogadaFase = faseAtual; sessao.jogadaMs = agora(); sessao.jogadaNaFaseMs = sessao.jogadaMs - inicioFase;
      // a primeira jogada da vida neste aparelho (só conta se for de gente até onde dá para saber)
      if (!dados.primeira && !robo()) dados.primeira = { fase: faseAtual, desdeAbrirMs: sessao.jogadaMs, naFaseMs: sessao.jogadaNaFaseMs };
      gravar();
    },
    gravar,
    ler: () => { gravar(); return JSON.parse(JSON.stringify(dados)); }, // sempre com a tela de agora
  };
  gravar();
  document.addEventListener('visibilitychange', () => { if (document.hidden) gravar(); });
  root.addEventListener('pagehide', () => { saindo = true; gravar(); });
  root.addEventListener('pageshow', () => { saindo = false; gravar(); });
})(window);

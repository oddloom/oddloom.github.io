// Compra de diamantes pela WEB (Mercado Pago, página de pagamento deles: Pix e cartão).
// SÓ NO SITE: este arquivo não entra no app Android (tools/build-app.js), onde a venda é só pela Google Play.
// Fica invisível enquanto o servidor não disser que está ligado. Preço e crédito são decididos no servidor.
(function (root) {
  'use strict';
  const TXT = {
    pt: { how: 'Pagamento pelo Mercado Pago: Pix ou cartão.', pay: 'Pagar {p}', login: 'ENTRAR COM GOOGLE PARA COMPRAR', why: 'Os diamantes ficam na sua conta Google.', opening: 'Abrindo o pagamento…', fail: 'Não deu pra abrir o pagamento. Tente de novo.', checking: 'Conferindo o pagamento…', done: 'Pagamento aprovado! Diamantes na sua conta.', pending: 'Pagamento em análise. Os diamantes entram quando for aprovado.', failed: 'Pagamento não concluído.', terms: 'Termos e privacidade', unit: 'diamantes' },
    en: { how: 'Paid through Mercado Pago: Pix or card, in Brazilian reais.', pay: 'Pay {p}', login: 'SIGN IN WITH GOOGLE TO BUY', why: 'Diamonds are kept on your Google account.', opening: 'Opening checkout…', fail: 'Could not open checkout. Please try again.', checking: 'Checking your payment…', done: 'Payment approved! Diamonds added to your account.', pending: 'Payment under review. Diamonds arrive once it is approved.', failed: 'Payment not completed.', terms: 'Terms and privacy', unit: 'diamonds' },
    es: { how: 'Pago con Mercado Pago: Pix o tarjeta, en reales brasileños.', pay: 'Pagar {p}', login: 'ENTRA CON GOOGLE PARA COMPRAR', why: 'Los diamantes quedan en tu cuenta de Google.', opening: 'Abriendo el pago…', fail: 'No se pudo abrir el pago. Inténtalo de nuevo.', checking: 'Comprobando el pago…', done: '¡Pago aprobado! Diamantes en tu cuenta.', pending: 'Pago en revisión. Los diamantes llegan cuando se apruebe.', failed: 'Pago no completado.', terms: 'Términos y privacidad', unit: 'diamantes' },
    fr: { how: 'Paiement via Mercado Pago : Pix ou carte, en réaux brésiliens.', pay: 'Payer {p}', login: 'CONNEXION GOOGLE POUR ACHETER', why: 'Les diamants restent sur votre compte Google.', opening: 'Ouverture du paiement…', fail: 'Impossible d’ouvrir le paiement. Réessayez.', checking: 'Vérification du paiement…', done: 'Paiement approuvé ! Diamants ajoutés à votre compte.', pending: 'Paiement en cours d’examen. Les diamants arrivent après approbation.', failed: 'Paiement non finalisé.', terms: 'Conditions et confidentialité', unit: 'diamants' },
    de: { how: 'Bezahlung über Mercado Pago: Pix oder Karte, in brasilianischen Real.', pay: '{p} zahlen', login: 'ZUM KAUFEN MIT GOOGLE ANMELDEN', why: 'Die Diamanten bleiben in deinem Google-Konto.', opening: 'Bezahlseite wird geöffnet…', fail: 'Bezahlseite ließ sich nicht öffnen. Bitte erneut versuchen.', checking: 'Zahlung wird geprüft…', done: 'Zahlung bestätigt! Diamanten sind in deinem Konto.', pending: 'Zahlung wird geprüft. Die Diamanten kommen nach der Bestätigung.', failed: 'Zahlung nicht abgeschlossen.', terms: 'Bedingungen und Datenschutz', unit: 'Diamanten' },
    it: { how: 'Pagamento con Mercado Pago: Pix o carta, in real brasiliani.', pay: 'Paga {p}', login: 'ACCEDI CON GOOGLE PER COMPRARE', why: 'I diamanti restano sul tuo account Google.', opening: 'Apertura del pagamento…', fail: 'Impossibile aprire il pagamento. Riprova.', checking: 'Controllo del pagamento…', done: 'Pagamento approvato! Diamanti sul tuo account.', pending: 'Pagamento in verifica. I diamanti arrivano dopo l’approvazione.', failed: 'Pagamento non completato.', terms: 'Termini e privacy', unit: 'diamanti' },
    id: { how: 'Pembayaran lewat Mercado Pago: Pix atau kartu, dalam real Brasil.', pay: 'Bayar {p}', login: 'MASUK DENGAN GOOGLE UNTUK MEMBELI', why: 'Berlian disimpan di akun Google-mu.', opening: 'Membuka pembayaran…', fail: 'Pembayaran tidak bisa dibuka. Coba lagi.', checking: 'Memeriksa pembayaran…', done: 'Pembayaran disetujui! Berlian masuk ke akunmu.', pending: 'Pembayaran sedang ditinjau. Berlian masuk setelah disetujui.', failed: 'Pembayaran tidak selesai.', terms: 'Ketentuan dan privasi', unit: 'berlian' },
    ja: { how: 'お支払いは Mercado Pago（Pix またはカード、ブラジルレアル）。', pay: '{p} を支払う', login: '購入するには Google でログイン', why: 'ダイヤは Google アカウントに保存されます。', opening: '決済ページを開いています…', fail: '決済ページを開けませんでした。もう一度お試しください。', checking: 'お支払いを確認しています…', done: 'お支払いが承認されました。ダイヤを追加しました。', pending: 'お支払いは審査中です。承認後にダイヤが届きます。', failed: 'お支払いは完了していません。', terms: '利用条件とプライバシー', unit: 'ダイヤ' },
    hi: { how: 'Mercado Pago से भुगतान: Pix या कार्ड, ब्राज़ीलियन रियल में।', pay: '{p} चुकाएँ', login: 'खरीदने के लिए गूगल से साइन इन करें', why: 'हीरे आपके गूगल खाते में सुरक्षित रहते हैं।', opening: 'चेकआउट खुल रहा है…', fail: 'चेकआउट नहीं खुल सका। फिर कोशिश करें।', checking: 'भुगतान जाँचा जा रहा है…', done: 'भुगतान मंज़ूर! हीरे आपके खाते में जुड़ गए।', pending: 'भुगतान जाँच में है। मंज़ूर होते ही हीरे मिल जाएँगे।', failed: 'भुगतान पूरा नहीं हुआ।', terms: 'शर्तें और गोपनीयता', unit: 'हीरे' },
  };
  const CHECKOUT = /^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.br)?\//;
  let hooks = null, status = null;
  const t = (k, v) => { const lang = (hooks && hooks.lang()) || 'pt', s = (TXT[lang] || TXT.en)[k] || k; return s.replace('{p}', (v && v.p) || ''); };
  const money = (n) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');
  const enabled = () => !!(hooks && status && status.enabled && Array.isArray(status.packs) && status.packs.length);
  const call = async (route, body) => {
    const r = await fetch(hooks.api + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('pay_' + r.status);
    return r.json();
  };

  function html(icon) {
    const logged = !!hooks.session();
    return '<ul class="sp-webpacks sp-mp">' + status.packs.map((p) => '<li><img alt="" src="' + icon + '"><b>' + (p.diamonds | 0) + '</b><small>' + t('unit') + '</small>' +
      (logged ? '<button type="button" class="sp-buy gems" data-mp="' + String(p.sku).replace(/[^a-z0-9_]/g, '') + '"><b>' + t('pay', { p: money(p.price) }) + '</b></button>' : '<small class="sp-mp-price">' + money(p.price) + '</small>') + '</li>').join('') + '</ul>' +
      (logged ? '' : '<button type="button" class="btn small sp-playbtn" data-mp-login="1">' + t('login') + '</button><p class="sp-earn sp-web">' + t('why') + '</p>') +
      '<p class="sp-earn sp-web">' + t('how') + ' <a href="https://oddloomgames.com/privacidade/#compras" target="_blank" rel="noopener">' + t('terms') + '</a></p>';
  }
  function bind(el) {
    if (!enabled()) return;
    const login = el.querySelector('[data-mp-login]');
    if (login) login.onclick = () => hooks.login();
    el.querySelectorAll('[data-mp]').forEach((b) => { b.onclick = async () => {
      el.querySelectorAll('[data-mp]').forEach((x) => { x.disabled = true; });
      hooks.notify(t('opening'));
      try {
        const r = await call('/mp/checkout', { session: hooks.session(), sku: b.dataset.mp });
        if (!CHECKOUT.test(r.url || '')) throw new Error('pay_url');
        root.location.href = r.url;
      } catch (e) {
        hooks.notify(t('fail'));
        el.querySelectorAll('[data-mp]').forEach((x) => { x.disabled = false; });
      }
    }; });
  }
  // voltou da página de pagamento: quem diz se foi pago é o servidor (nunca o endereço da volta)
  async function back(result) {
    if (result === 'falhou') { hooks.notify(t('failed')); return; }
    if (!hooks.session()) return;
    hooks.notify(t('checking'));
    try {
      const r = await call('/mp/sync', { session: hooks.session() });
      await hooks.sync();
      hooks.notify(t(r.paid ? 'done' : 'pending'));
    } catch (e) { hooks.notify(t('pending')); }
  }
  async function start(h) {
    hooks = h;
    if (!h.api) return;
    const url = new URL(root.location.href), result = url.searchParams.get('pagamento');
    if (result) { url.searchParams.delete('pagamento'); root.history.replaceState(null, '', url.pathname + url.search + url.hash); }
    try { const r = await fetch(h.api + '/mp/status', { cache: 'no-store' }); status = r.ok ? await r.json() : null; } catch (e) { status = null; }
    if (!enabled()) return;
    if (result) await back(result);
    h.refresh();
  }

  const api = { start, enabled, html, bind, TXT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LRPay = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* Portal de pedra: transicao unica entre areas.
 *   await LRTransicaoArea(() => { ...troca a camera/cena, escondida atras da porta... });
 *   // a Promise so termina com a porta aberta e removida: comece aqui a animacao da area.
 * Fecha 340 ms, gira o sol 420 ms (a troca acontece aqui), abre 460 ms. */
(() => {
  const FOLHA = 'assets/transicao/portal-folha.webp', ARO = 'assets/ui-lr/aro.webp';
  const SOL = 'assets/skins-lr/ticket1/topaz.webp';
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pronta = (src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); };
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  let artes = null, atual = null;
  const carregar = () => artes || (artes = Promise.all([FOLHA, ARO, SOL].map(pronta)));

  async function tocar(troca) {
    if (calmo() || !document.body.animate) { await troca?.(); return; }
    await Promise.race([carregar(), espera(600)]); // rede/disco lento nunca prende o jogo
    const el = document.createElement('div');
    el.className = 'lr-portal'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i class="pf e"></i><i class="pf d"></i><img class="ps" alt="" src="' + SOL + '">';
    document.body.append(el);
    const [e, d, s] = el.children;
    // toque pula: o que está andando termina na hora e o resto nem espera (a troca acontece do mesmo jeito)
    let pulou = false; const vivas = new Set();
    el.onclick = () => { pulou = true; for (const a of vivas) a.finish(); };
    const anda = (alvo, quadros, duration, easing) => {
      const a = alvo.animate(quadros, { duration, easing, fill: 'forwards' });
      vivas.add(a); if (pulou) a.finish();
      return a.finished.finally(() => vivas.delete(a));
    };
    const X = (n) => ({ transform: 'translateX(' + n + '%)' });
    try {
      await Promise.all([
        anda(e, [X(-125), X(0)], 340, 'cubic-bezier(.5,0,.75,.6)'),
        anda(d, [X(125), X(0)], 340, 'cubic-bezier(.5,0,.75,.6)'),
      ]);
      const giro = anda(s, [
        { opacity: 0, transform: 'scale(.6) rotate(-180deg)' },
        { opacity: 1, transform: 'scale(1.06) rotate(0deg)', offset: .7 },
        { opacity: 1, transform: 'scale(1) rotate(0deg)' },
      ], 420, 'ease-out');
      await Promise.all([giro, Promise.resolve().then(() => troca?.())]);
      await Promise.all([
        anda(s, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.35)' }], 200, 'ease-in'),
        anda(e, [X(0), X(-125)], 460, 'cubic-bezier(.55,0,.3,1)'),
        anda(d, [X(0), X(125)], 460, 'cubic-bezier(.55,0,.3,1)'),
      ]);
    } finally { el.remove(); }
  }
  // chamadas repetidas entram em fila: duas portas nunca aparecem juntas
  window.LRTransicaoArea = (troca) => { const p = (atual || Promise.resolve()).catch(() => {}).then(() => tocar(troca)); atual = p; return p; };
  window.LRTransicaoArea.carregar = carregar;
})();

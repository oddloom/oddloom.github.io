// Joia travada (cipó 'v'): correntes com cadeado dourado. Só visual; a regra continua no engine.js.
// Se a arte ainda não carregou, game.js desenha o selo antigo.
(function (root) {
  'use strict';
  const DIR = 'assets/trava/', modo = 'a';
  const nomes = ['corrente', 'elos', 'cadeado', 'elo', 'elo-partido', 'clarao'];
  // medidas em fração da casa (saem de arte-a.cjs): cadeado com 26% de largura e base em 92,5%
  const ESC = { cadeado: 0.6, elo: 0.3, 'elo-partido': 0.3 }, CAD = { l: 0.445, x: 0.001, y: 0.249 }, ELO = 1 / 4.1;
  const ELOS = [[-.338, -.312, .94], [-.169, -.079, .94], [-.253, -.195, .94, 1], [-.084, .038, .94, 1], [.338, -.312, 2.2], [.169, -.079, 2.2], [.253, -.195, 2.2, 1], [.084, .038, 2.2, 1], [-.314, .327, -.5], [-.157, .241, -.5, 1], [.314, .327, -2.64], [.157, .241, -2.64, 1], [0, .155, 0]];
  const im = {}, pronto = {}; let tam = 0;
  for (const n of nomes) { im[n] = new Image(); im[n].src = DIR + 'trava-' + n + '.webp'; }
  // cada arte é reduzida uma vez para o tamanho da casa; no jogo é só copiar
  function arte(n, S) {
    if (S !== tam) { for (const k in pronto) delete pronto[k]; tam = S; }
    if (pronto[n]) return pronto[n];
    const i = im[n]; if (!i || !i.complete || !i.naturalWidth) return null;
    const c = document.createElement('canvas'); c.width = c.height = Math.max(8, Math.round(S * (ESC[n] || 1)));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    return (pronto[n] = c);
  }
  function desenha(ctx, cx, cy, lado, S, alfa) {
    const a = arte('corrente', S); if (!a) return false;
    const w = lado;
    ctx.save(); ctx.globalAlpha = alfa; ctx.drawImage(a, cx - w / 2, cy - w / 2, w, w); ctx.restore();
    return true;
  }
  const DUR = 0.62, ESTALO = 0.07;
  // uma única partícula por casa: os pedaços são calculados pela idade dela
  const nova = (x, y, calmo, voa, leve) => ({ voa: !!voa, leve: !!leve, type: 'trava', x, y, life: 0, max: calmo ? 0.22 : DUR, calmo: !!calmo, giro: Math.random() * 2 - 1 });
  function parte(ctx, p, cs, S) {
    const t = p.life, q = Math.min(1, t / p.max);
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.calmo) { ctx.globalAlpha = 1 - q; const a = arte('corrente', S), w = cs; if (a) ctx.drawImage(a, -w / 2, -w / 2, w, w); ctx.restore(); return; }
    {
      const c = arte('cadeado', S), cl = arte('clarao', S), px = cs * CAD.x, py = cs * CAD.y;
      if (t < ESTALO) { // tranco: a corrente estica e treme antes de arrebentar
        const e = arte('elos', S), k = t / ESTALO, w = cs * (1 + 0.07 * k);
        if (e) ctx.drawImage(e, -w / 2 + cs * 0.025 * Math.sin(k * 14), -w / 2, w, w);
      } else { // cada elo voa para longe do cadeado, girando no ar, e cai
        const v = (t - ESTALO) / (p.max - ESTALO), sai = 1 - Math.pow(1 - v, 2.4), el = arte('elo', S), pt = arte('elo-partido', S);
        if (el && pt) ELOS.forEach(([x, y, a, lado], i) => {
          if (p.leve && lado) return;
          const n = ((i * 37 + 11) % 13) / 12, m = ((i * 23 + 5) % 13) / 12, dy = y - CAD.y, d = Math.hypot(x, dy) || 1, f = 0.42 + 0.4 * n, w = cs * ELO * (1.12 - 0.3 * v);
          ctx.save(); ctx.globalAlpha = v < 0.55 ? 1 : Math.max(0, 1 - (v - 0.55) / 0.45);
          ctx.translate(cs * (x + x / d * f * sai), cs * (y + (dy / d * f - 0.2 * m) * sai + (0.75 + 0.35 * m) * v * v));
          ctx.rotate(a + (n > 0.5 ? 1 : -1) * (2.2 + 3 * m) * sai);
          ctx.scale(1, lado ? 0.4 + 0.6 * Math.abs(Math.sin(v * 7 + n)) : 0.35 + 0.65 * Math.abs(Math.cos(v * 6 * (0.5 + n))));
          ctx.drawImage(i % 3 ? el : pt, -w / 2, -w / 2, w, w); ctx.restore();
        });
      }
      if (c && (!p.voa || t < 0.15)) { // o aro salta e abre; sem voo até a meta, o cadeado cai girando
        const k = p.voa ? Math.sin(t / 0.15 * Math.PI) : Math.min(1, t / ESTALO), w = cs * CAD.l * (1 + 0.3 * Math.sin(Math.min(1, t / 0.18) * Math.PI)), h = c.width, meio = 0.43, cai = Math.max(0, (t - 0.16) / (p.max - 0.16));
        ctx.save(); ctx.globalAlpha = cai < 0.55 ? 1 : Math.max(0, 1 - (cai - 0.55) / 0.45);
        ctx.translate(px + p.giro * cs * 0.3 * cai, py + cs * (-0.3 * cai + 1.2 * cai * cai)); ctx.rotate(p.giro * 1.4 * cai);
        ctx.save(); ctx.translate(w * 0.22, -w * 0.07 - w * 0.09 * k); ctx.rotate(0.42 * k); // gira pela perna direita do aro
        ctx.drawImage(c, 0, 0, h, h * meio, -w * 0.72, -w * 0.43, w, w * meio); ctx.restore();
        ctx.drawImage(c, 0, h * meio, h, h * (1 - meio), -w / 2, -w / 2 + w * meio, w, w * (1 - meio)); ctx.restore();
      }
      if (cl && t < 0.26) { // clarão no cadeado: abre de uma vez e some
        const k = t / 0.26, w = cs * (0.7 + 1.3 * Math.min(1, k / 0.3));
        ctx.save(); ctx.globalAlpha = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6; ctx.translate(px, py); ctx.rotate(0.25 * k + p.giro * 0.3);
        ctx.drawImage(cl, -w / 2, -w / 2, w, w); ctx.restore();
      }
    }
    ctx.restore();
  }
  root.LRTrava = { modo, dy: CAD.y, espera: 0.09, desenha, nova, parte, icone: DIR + 'trava-icone-a.webp', voo: DIR + 'trava-cadeado.webp', faisca: '#ffcf52', pronta: () => nomes.every((n) => im[n].complete && im[n].naturalWidth) };
})(window);

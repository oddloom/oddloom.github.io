// Lost Relics v1: queda com aceleracao, escalonamento, pouso com amassadinho e cascata.
(function (root) {
  'use strict';
  const Q = {
    // v2 item 11: parte parada e acelera (8 casas = 0,55 s, cerca de 0,07 s por casa); colunas com 0,02 s entre si;
    // no pouso achata até 0,9 da altura em 0,08 s e volta com um quique leve
    v0: 0, a: 150, vmax: 16,
    stagger: 0.02, diagWait: 0.02,
    squashH: 0.10, stretchW: 0.06, squashT: 0.08, backT: 0.10,
    maxLandSoundsPerFrame: 3,
  };

  function fallTime(n) {
    if (n <= 0) return 0;
    const tAccel = (Q.vmax - Q.v0) / Q.a;
    const dAccel = Q.v0 * tAccel + 0.5 * Q.a * tAccel * tAccel;
    if (n <= dAccel) return (-Q.v0 + Math.sqrt(Q.v0 * Q.v0 + 2 * Q.a * n)) / Q.a;
    return tAccel + (n - dAccel) / Q.vmax;
  }

  function fallProgress(n, t) {
    const T = fallTime(n);
    if (n <= 0 || t >= T) return 1;
    if (t <= 0) return 0;
    const tAccel = (Q.vmax - Q.v0) / Q.a;
    const d = t <= tAccel
      ? Q.v0 * t + 0.5 * Q.a * t * t
      : (Q.v0 * tAccel + 0.5 * Q.a * tAccel * tAccel) + Q.vmax * (t - tAccel);
    return Math.min(1, d / n);
  }

  function columnDelay(col, originCol) {
    return Math.abs(col - originCol) * Q.stagger;
  }

  function landScale(tSinceLand) {
    if (tSinceLand < 0) return { sx: 1, sy: 1 };
    if (tSinceLand < Q.squashT) {
      const k = Math.sin((Math.PI / 2) * tSinceLand / Q.squashT);
      return { sx: 1 + Q.stretchW * k, sy: 1 - Q.squashH * k };
    }
    const k = Math.min(1, (tSinceLand - Q.squashT) / Q.backT);
    const e = 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2); // passa um pouco do tamanho e assenta
    return { sx: 1 + Q.stretchW * (1 - e), sy: 1 - Q.squashH * (1 - e) };
  }

  function cascadeRate(wave) {
    return Math.pow(2, Math.min(Math.max((wave || 1) - 1, 0), 6) / 12);
  }

  root.LRQueda = { Q, fallTime, fallProgress, columnDelay, landScale, cascadeRate };
  if (typeof module !== 'undefined') module.exports = root.LRQueda;
})(typeof window !== 'undefined' ? window : globalThis);

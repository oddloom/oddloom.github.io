// Lost Relics v1: queda com aceleracao, escalonamento, pouso com amassadinho e cascata.
(function (root) {
  'use strict';
  const Q = {
    v0: 6, a: 60, vmax: 22,
    stagger: 0.03, diagWait: 0.02,
    squashH: 0.08, stretchW: 0.06, squashT: 0.06, backT: 0.10,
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
      const k = tSinceLand / Q.squashT;
      return { sx: 1 + Q.stretchW * k, sy: 1 - Q.squashH * k };
    }
    const k = Math.min(1, (tSinceLand - Q.squashT) / Q.backT);
    const e = 1 - Math.pow(1 - k, 3);
    return { sx: 1 + Q.stretchW * (1 - e), sy: 1 - Q.squashH * (1 - e) };
  }

  function cascadeRate(wave) {
    return Math.pow(2, Math.min(Math.max((wave || 1) - 1, 0), 6) / 12);
  }

  root.LRQueda = { Q, fallTime, fallProgress, columnDelay, landScale, cascadeRate };
  if (typeof module !== 'undefined') module.exports = root.LRQueda;
})(typeof window !== 'undefined' ? window : globalThis);

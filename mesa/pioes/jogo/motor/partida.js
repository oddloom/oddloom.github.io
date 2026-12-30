/* Melhor de 3. Empate repete a rodada. */
(function (r, f) { if (typeof module === 'object' && module.exports) module.exports = f(require('./piao.js')); else r.PiaoPartida = f(r.PiaoMotor); })(this, function (M) {
  'use strict';
  function nova(D, a, b) { return { pioes: [a, b], placar: [0, 0], rodadas: [], R: M.novaRodada(D, a, b), vence: -1 }; }
  function fechar(D, P) { // chama quando P.R.fim existe
    var f = P.R.fim; P.rodadas.push({ vence: f.vence, como: f.como, t: P.R.t });
    if (f.vence >= 0) { P.placar[f.vence]++; if (P.placar[f.vence] * 2 > D.rodada.melhorDe) { P.vence = f.vence; return; } }
    if (P.rodadas.length >= 9) { P.vence = P.placar[0] >= P.placar[1] ? 0 : 1; return; }
    P.R = M.novaRodada(D, P.pioes[0], P.pioes[1]);
  }
  function jogar(D, a, b, ca, cb) { var P = nova(D, a, b); while (P.vence < 0) { while (!P.R.fim) M.passo(D, P.R, [ca(P.R, 0), cb(P.R, 1)]); fechar(D, P); } return P; }
  return { nova: nova, fechar: fechar, jogar: jogar };
});

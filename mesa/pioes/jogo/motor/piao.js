/* Motor da Arena de Piões. Sem tela, sem Math.random, sem seno/cosseno: a mesma
   semente com os mesmos comandos dá sempre a mesma partida.
   Comandos por passo e por lado: { lanca: 0..1 } | { inv: [dx, dy, força 0..1] } | { def: true } | { mira: [dx, dy] } */
(function (r, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else r.PiaoMotor = f(); })(this, function () {
  'use strict';
  var DT = 1 / 60;

  function sorteador(semente) { // xorshift32
    var s = (semente | 0) || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }

  // Junta as três peças numa ficha só com números prontos para usar
  function ficha(D, pecas) {
    var a = D.pecas.anel[pecas[0]], c = D.pecas.corpo[pecas[1]], p = D.pecas.ponta[pecas[2]], I = D.investida, F = D.defesa;
    function m(k) { return (a[k] || 1) * (c[k] || 1) * (p[k] || 1); }
    return {
      pecas: pecas.slice(), empurra: m('empurra'), vel: m('vel'), racha: m('racha'), erro: I.erro * m('erro'),
      combo: a.combo || 1, comboT: a.comboT || 0,
      defDura: F.dura + (c.defDura || 0), defRecarga: F.recarga + (c.defRecarga || 0),
      ricochete: c.ricochete || I.ricochete, empurrado: m('empurrado'), ima: c.ima || 0, imaAlcance: c.imaAlcance || 0,
      queda: D.piao.queda * m('queda'), vira: I.vira * m('vira'), recarga: I.recarga + (p.recarga || 0),
      saida: m('saida'), custo: p.custo || 0, tiraGiro: m('tiraGiro'), perdeGiro: m('perdeGiro'),
      tonteia: a.tonteia || 0, tonteiaForca: a.tonteiaForca || 0, erroTonto: a.erroTonto || 0
    };
  }

  function novoPiao(D, lado, f) {
    return { lado: lado, f: f, x: lado ? D.piao.inicioX : -D.piao.inicioX, y: 0, vx: 0, vy: 0, giro: 100, rach: 0,
      recInv: 0, recDef: 0, def: 0, defIdade: 9, atordoa: 0, inv: 0, bateu: false, ricou: false, combo: 0, mira: null, lancou: false, fora: false };
  }

  function novaRodada(D, a, b) { return { t: 0, passo: 0, fase: 'lancar', p: [novoPiao(D, 0, ficha(D, a)), novoPiao(D, 1, ficha(D, b))], fim: null, ev: [], colado: false }; }

  function noGiro(p, perda) { p.giro -= perda; if (p.giro < 0) p.giro = 0; }

  function comando(D, R, p, c) {
    if (!c) return;
    var I = D.investida;
    if (R.fase === 'lancar') {
      if (c.lanca != null && !p.lancou) { var q = Math.max(0, Math.min(1, c.lanca)); p.lancou = true; p.giro = D.piao.giroMin + (D.piao.giroMax - D.piao.giroMin) * q; R.ev.push({ t: 'lancou', l: p.lado, q: q }); }
      return;
    }
    if (p.atordoa > 0) { p.mira = null; return; }
    if (c.mira !== undefined) p.mira = c.mira;
    if (c.duvida) R.ev.push({ t: 'duvida', l: p.lado }); // só para a tela: mirou e desistiu
    if (c.def && p.recDef <= 0) { p.def = p.f.defDura; p.defIdade = 0; p.recDef = p.f.defRecarga; R.ev.push({ t: 'defesa', l: p.lado }); }
    if (c.inv && p.recInv <= 0) {
      var dx = c.inv[0], dy = c.inv[1], n = Math.sqrt(dx * dx + dy * dy), f = Math.max(0, Math.min(1, c.inv[2])), custo = I.custoMin + (I.custoMax - I.custoMin) * f + p.f.custo;
      p.mira = null;
      if (!(n > 0) || p.giro <= custo) return;
      var v = (I.velMin + (I.velMax - I.velMin) * f) * p.f.vel, k = p.f.vira;
      noGiro(p, custo);
      p.vx = p.vx * (1 - k) + dx / n * v; p.vy = p.vy * (1 - k) + dy / n * v;
      n = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1; p.vx *= v / n; p.vy *= v / n; // virar mal desvia a direção, não muda a velocidade
      p.inv = I.dura; p.recInv = p.f.recarga; p.bateu = false; p.ricou = false; p.def = 0;
      R.ev.push({ t: 'investida', l: p.lado, f: f });
    }
  }

  // Estrela: golpe forte tonteia o rival; errar tonteia o dono
  function tonteia(R, p, seg, errou) { p.atordoa = Math.max(p.atordoa, seg); p.mira = null; R.ev.push({ t: 'tonto', l: p.lado, errou: !!errou }); }

  // Golpe de "a" em "b": tira Giro, racha e empurra. Devolve quanto "a" deve ser empurrado de volta.
  function golpe(D, R, a, b, forca, nx, ny, choque) {
    var G = D.golpe, F = D.defesa, emp = forca * G.empurra * a.f.empurra * b.f.empurrado, perda = forca * G.giro * a.f.tiraGiro * b.f.perdeGiro, combo = false;
    if (b.def > 0) {
      if (b.defIdade <= F.perfeita) {
        a.vx -= nx * emp * G.devolve; a.vy -= ny * emp * G.devolve; a.atordoa = D.piao.atordoa; a.inv = 0; a.mira = null;
        R.ev.push({ t: 'perfeita', l: b.lado, f: forca }); b.recDef = Math.min(b.recDef, 0.3); return;
      }
      emp *= F.empurra; perda *= F.giro;
    } else {
      if (a.f.comboT) { if (a.combo > 0) { perda *= a.f.combo; combo = true; a.combo = 0; } else a.combo = a.f.comboT; }
      if (forca > G.racha * a.f.racha) { b.rach++; R.ev.push({ t: 'racha', l: b.lado, n: b.rach }); }
      if (a.f.tonteia && a.inv > 0 && forca > a.f.tonteiaForca) tonteia(R, b, a.f.tonteia);
    }
    if (choque) emp *= G.choque;
    noGiro(b, perda);
    b.vx += nx * emp; b.vy += ny * emp;
    R.ev.push({ t: 'golpe', l: a.lado, f: forca, def: b.def > 0, combo: combo, giro: perda, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, inv: a.inv > 0 });
  }

  function choque(D, R) {
    var a = R.p[0], b = R.p[1], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy), min = D.piao.raio * 2;
    if (d >= min) { if (d > min + 1.5) R.colado = false; return; }
    if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
    var nx = dx / d, ny = dy / d, s = (min - d) / 2;
    a.x -= nx * s; a.y -= ny * s; b.x += nx * s; b.y += ny * s;
    var va = a.vx * nx + a.vy * ny, vb = -(b.vx * nx + b.vy * ny), rel = va + vb; // quanto cada um avança contra o outro
    if (rel <= 0) return;
    var ia = a.inv > 0, ib = b.inv > 0;
    // batida física: massas iguais trocam a velocidade do impacto, com perda
    var j = rel * 0.8;
    a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j;
    var fa = Math.max(0, va) * (ia ? 1 : D.golpe.solto), fb = Math.max(0, vb) * (ib ? 1 : D.golpe.solto);
    if (!R.colado) {
      var ga = fa > D.golpe.minimo, gb = fb > D.golpe.minimo, os2 = ia && ib;
      if (os2 && ga && gb) R.ev.push({ t: 'choque', x: a.x + nx * D.piao.raio, y: a.y + ny * D.piao.raio });
      // defesa perfeita: quem defendeu devolve, mas não soma um golpe próprio (vale igual para os dois lados)
      var pa = a.def > 0 && a.defIdade <= D.defesa.perfeita, pb = b.def > 0 && b.defIdade <= D.defesa.perfeita;
      var vaiA = ga && !(pa && gb && !pb), vaiB = gb && !(pb && ga && !pa);
      if (vaiA) golpe(D, R, a, b, fa, nx, ny, os2 && gb);
      if (vaiB) golpe(D, R, b, a, fb, -nx, -ny, os2 && ga);
      if (ia) a.bateu = true; if (ib) b.bateu = true;
      if (!ga && !gb) R.ev.push({ t: 'toque', x: a.x + nx * D.piao.raio, y: a.y + ny * D.piao.raio });
    }
    R.colado = true;
  }

  function borda(D, R, p) {
    var A = D.arena, r2 = p.x * p.x + p.y * p.y, lim = A.raio - D.piao.raio;
    if (r2 <= lim * lim) return;
    var r = Math.sqrt(r2), nx = p.x / r, ny = p.y / r, v = p.vx * nx + p.vy * ny, i;
    for (i = 0; i < 3; i++) if (nx * A.saidas[i][0] + ny * A.saidas[i][1] >= A.saidaCos) {
      if (v > A.saidaVel * p.f.saida * (1 - A.saidaGiro + A.saidaGiro * p.giro / 100)) p.fora = true; // quanto menos Giro, mais fácil sair
      if (p.fora) { R.ev.push({ t: 'saiu', l: p.lado, s: i }); return; }
    }
    p.x = nx * lim; p.y = ny * lim;
    if (v <= 0) return;
    var q = 1 + A.quique; p.vx -= nx * v * q; p.vy -= ny * v * q;
    if (p.inv > 0 && !p.ricou && !p.bateu) { // ricochete: uma vez por investida
      p.ricou = true; var g = 1 + p.f.ricochete, vel = Math.sqrt(p.vx * p.vx + p.vy * p.vy), antes = Math.sqrt(vel * vel + v * v * (1 - A.quique * A.quique));
      g = g * antes / (vel || 1); p.vx *= g; p.vy *= g; p.inv = D.investida.dura;
      R.ev.push({ t: 'ricochete', l: p.lado, x: nx * A.raio, y: ny * A.raio });
    } else if (v > 30) R.ev.push({ t: 'borda', l: p.lado, x: nx * A.raio, y: ny * A.raio, f: v });
  }

  function curva(p, o, forca, alcance) {
    var dx = o.x - p.x, dy = o.y - p.y, d = Math.sqrt(dx * dx + dy * dy); if (!forca || d >= alcance || d < 1) return;
    var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy), g = forca * DT / d; if (p.vx * dx + p.vy * dy <= 0) return; // já passou: não volta
    p.vx += dx * g; p.vy += dy * g; var n = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1; p.vx *= v / n; p.vy *= v / n;
  }

  // Um passo de 1/60 s. cs = [comando do lado 0, comando do lado 1]
  function passo(D, R, cs) {
    R.ev = [];
    if (R.fim) return R;
    comando(D, R, R.p[0], cs && cs[0]); comando(D, R, R.p[1], cs && cs[1]);
    if (R.fase === 'lancar') { if (R.p[0].lancou && R.p[1].lancou) R.fase = 'luta'; return R; }
    var tarde = R.t >= D.rodada.morteSubita, A = D.arena, puxo = A.puxo * (tarde ? D.rodada.puxoMult : 1), i, p, o, vmax = 0;
    for (i = 0; i < 2; i++) {
      p = R.p[i]; o = R.p[1 - i];
      var at = 1 - (p.inv > 0 ? A.atritoInvestida : A.atrito) * DT;
      p.vx = p.vx * at - puxo * p.x / A.raio * DT; p.vy = p.vy * at - puxo * p.y / A.raio * DT;
      // o giro faz o pião andar em curva quando está solto
      if (p.inv <= 0) { var w = 0.9 * DT * (p.giro / 100) * (i ? -1 : 1), vx = p.vx; p.vx -= p.vy * w; p.vy += vx * w; }
      noGiro(p, p.f.queda * (tarde ? D.rodada.quedaMult : 1) * DT);
      if (p.recInv > 0) p.recInv -= DT; if (p.recDef > 0) p.recDef -= DT; if (p.atordoa > 0) p.atordoa -= DT; if (p.combo > 0) p.combo -= DT;
      if (p.def > 0) { p.def -= DT; p.defIdade += DT; }
      if (p.inv > 0) { p.inv -= DT; if (p.inv <= 0 && !p.bateu) { noGiro(p, p.f.erro); R.ev.push({ t: 'errou', l: i }); if (p.f.erroTonto) tonteia(R, p, p.f.erroTonto, true); } }
    }
    // Ímã: a investida do dono faz curva até o rival; a do rival faz curva até o dono. A velocidade não muda.
    for (i = 0; i < 2; i++) { p = R.p[i]; o = R.p[1 - i]; if (p.inv > 0 && !p.bateu) curva(p, o, p.f.ima + o.f.ima, Math.max(p.f.imaAlcance, o.f.imaAlcance)); }
    for (i = 0; i < 2; i++) { p = R.p[i]; vmax = Math.max(vmax, p.vx * p.vx + p.vy * p.vy); }
    var n = Math.max(1, Math.ceil(Math.sqrt(vmax) * DT / 3)), h = DT / n; // divide o passo: ninguém atravessa ninguém
    for (var k = 0; k < n; k++) {
      for (i = 0; i < 2; i++) { p = R.p[i]; p.x += p.vx * h; p.y += p.vy * h; }
      choque(D, R); borda(D, R, R.p[0]); borda(D, R, R.p[1]);
      if (R.p[0].fora || R.p[1].fora) break;
    }
    R.t += DT; R.passo++;
    // fim da rodada
    var perde = R.p.map(function (q) { return q.fora ? 'saiu' : q.rach >= 3 ? 'quebrou' : q.giro <= 0 ? 'parou' : ''; });
    if (perde[0] || perde[1] || R.t >= D.rodada.limite) {
      var v = perde[0] && !perde[1] ? 1 : perde[1] && !perde[0] ? 0 : R.p[0].giro > R.p[1].giro ? 0 : R.p[1].giro > R.p[0].giro ? 1 : -1;
      R.fim = { vence: v, como: v < 0 ? 'empate' : perde[1 - v] || 'tempo' }; R.ev.push({ t: 'fim', vence: v, como: R.fim.como });
    }
    return R;
  }

  return { DT: DT, sorteador: sorteador, ficha: ficha, novaRodada: novaRodada, passo: passo };
});

/* Adversário da Arena de Piões. Joga com os mesmos comandos do jogador, vê o rival
   com atraso (tempo de reação) e erra a mira conforme o nível. Não lê comando nenhum.
   "hesita": mira, balança e desiste (a tela mostra "?"). "torto": investe bem fora da direção do rival.
   "afoba": chance de passar a rodada inteira afobado (ataca toda hora, forte e torto), com os números de "afobado". */
(function (r, f) { if (typeof module === 'object' && module.exports) module.exports = f(require('./piao.js')); else r.PiaoCPU = f(r.PiaoMotor); })(this, function (M) {
  'use strict';
  function nova(D, nivel, estilo, semente) {
    var B = D.cpu[nivel], N = B, E = D.estilos[estilo || 'padrao'], sorte = M.sorteador(semente), visto = [], atraso = Math.round(N.reacao * 60);
    var espera = 0, mirando = 0, defDec = 0, defOk = false, defFolga = 0, invVista = false, lancaEm = 20 + Math.floor(sorte() * 40), fase = 0, erroTan = N.erro * 0.0174533;
    var recDefRival = 0, defVista = false, duvida = 0, desvio = 0;
    function vira(x, y, a) { var n = Math.sqrt((x * x + y * y) * (1 + a * a)) || 1; return [(x - y * a) / n, (y + x * a) / n]; } // a = tangente do desvio
    function est() { if (!E.troca) return E; return [D.estilos.ataque, D.estilos.muralha, D.estilos.veloz][Math.floor(fase / 360) % 3]; }

    // Caminho com uma batida na borda até perto do rival: devolve a direção ou null
    function porTabela(eu, rx, ry, vel) {
      var melhor = null, nota = 1e9, lim = D.arena.raio - D.piao.raio;
      for (var i = 0; i < 12; i++) {
        var ax = sorte() * 2 - 1, ay = sorte() * 2 - 1, n = Math.sqrt(ax * ax + ay * ay); if (n < 0.1) continue; ax /= n; ay /= n;
        var b = eu.x * ax + eu.y * ay, c = eu.x * eu.x + eu.y * eu.y - lim * lim, s = -b + Math.sqrt(Math.max(0, b * b - c));
        var px = eu.x + ax * s, py = eu.y + ay * s, nx = px / lim, ny = py / lim, v = ax * nx + ay * ny, saida = false;
        for (var k = 0; k < 3; k++) if (nx * D.arena.saidas[k][0] + ny * D.arena.saidas[k][1] > 0.94) saida = true;
        if (saida || v > 0.96) continue;
        var q = 1 + D.arena.quique, ox = ax - nx * v * q, oy = ay - ny * v * q, m = Math.sqrt(ox * ox + oy * oy); ox /= m; oy /= m;
        var tx = rx - px, ty = ry - py, ao = tx * ox + ty * oy; if (ao < 25) continue;
        var fora = Math.abs(tx * oy - ty * ox), total = s + ao; if (total > vel * 0.85) continue;
        if (fora < D.piao.raio + 3 && total + fora * 6 < nota) { nota = total + fora * 6; melhor = [ax, ay]; }
      }
      return melhor;
    }
    function risco(x, y, nx, ny) { // o empurrão nesta direção leva para uma saída?
      var lim = D.arena.raio, b = x * nx + y * ny, c = x * x + y * y - lim * lim, s = -b + Math.sqrt(Math.max(0, b * b - c)), px = (x + nx * s) / lim, py = (y + ny * s) / lim;
      for (var k = 0; k < 3; k++) if (px * D.arena.saidas[k][0] + py * D.arena.saidas[k][1] > D.arena.saidaCos) return s;
      return 0;
    }

    return function (R, lado) {
      var eu = R.p[lado], r = R.p[1 - lado]; fase++;
      if (R.fase === 'lancar') { if (eu.lancou) return null; if (--lancaEm > 0) return null;
        if (B.afoba) N = sorte() < B.afoba ? Object.assign({}, B, B.afobado) : B; // sorteia uma vez por rodada
        return { lanca: Math.max(0, 1 - sorte() * (0.15 + N.erro / 25) - (N.lancaFraca || 0)) }; }
      visto.push([r.x, r.y, r.vx, r.vy, r.inv > 0, r.def > 0, r.atordoa > 0, r.giro, r.bateu]);
      if (visto.length > atraso + 1) visto.shift();
      if (visto.length <= atraso) return null;
      var v = visto[0], S = est(), reac = N.reacao, dx, dy, d;
      if (v[5] && !defVista) recDefRival = 1.2 - reac; defVista = v[5]; if (recDefRival > 0) recDefRival -= M.DT;
      if (eu.atordoa > 0) { mirando = 0; duvida = 0; return null; }
      // --- defesa: decide uma vez por investida vista, e aperta quando acha que vai bater
      if (v[4] && !v[8]) {
        if (!invVista) { invVista = true; defOk = sorte() < N.defende * S.defende; defFolga = 0.03 + (sorte() + sorte()) * (0.03 + N.reacao * 0.3); }
        if (defOk && eu.recDef <= 0) {
          var x = v[0] + v[2] * reac, y = v[1] + v[3] * reac; dx = eu.x - v[0]; dy = eu.y - v[1]; d = Math.sqrt(dx * dx + dy * dy) || 1;
          var ap = ((v[2] - eu.vx) * dx + (v[3] - eu.vy) * dy) / d, vai = ap > 0 && Math.abs(dx * v[3] - dy * v[2]) < (D.piao.raio * 2 + 8) * Math.sqrt(v[2] * v[2] + v[3] * v[3]);
          if (vai && (d - 2 * D.piao.raio) / ap - reac < defFolga) { defOk = false; mirando = 0; duvida = 0; return { def: true, mira: null }; }
        }
      } else invVista = false;
      // --- ataque
      if (eu.recInv > 0) { if (mirando) mirando = 0; if (espera <= 0) espera = Math.round((0.3 + sorte() * 1.3 * (1.4 - N.plano)) * 60 / (Math.max(0.1, S.ataca) * (N.pressa || 1))); return null; }
      if (espera > 0) {
        // rival exposto (defesa gasta ou tonto): quem planeja não espera
        if ((recDefRival > 0.2 || v[6]) && sorte() < N.plano * 0.12) espera = 0; else { espera--; return null; }
      }
      if (eu.giro < 12 + sorte() * 4) return null;
      dx = v[0] - eu.x; dy = v[1] - eu.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (!mirando) {
        if (v[4] && N.plano > 0.5 && sorte() < 0.8) return null; // rival vindo: espera passar
        if (v[5] && sorte() < N.plano) return null;               // rival defendendo: espera acabar
        mirando = Math.round(D.mira.telegrafo * 60); desvio = 0;
        if (N.hesita && sorte() < N.hesita) { duvida = 1; mirando = 48; }
        else if (N.torto && sorte() < N.torto) { desvio = (sorte() < 0.5 ? -1 : 1) * (0.7 + sorte() * 0.8); }
        return { mira: vira(dx, dy, desvio) };
      }
      if (duvida) { // a seta balança de um lado para o outro e ele desiste
        if (--mirando > 0) return mirando % 12 ? null : { mira: vira(dx, dy, mirando % 24 ? 0.6 : -0.6) };
        duvida = 0; mirando = 0; espera = 30 + Math.floor(sorte() * 40); return { mira: null, duvida: true };
      }
      if (--mirando > 0) return null;
      if (desvio) { var td = vira(dx, dy, desvio); mirando = 0; espera = 0; return { inv: [td[0], td[1], N.forte ? 1 : 0.4 + sorte() * 0.6], mira: null }; }
      if (v[5] && sorte() < N.plano) { mirando = 6; return null; }
      var esperto = sorte() < N.plano, forca, tx = v[0], ty = v[1], vel;
      if (esperto) {
        forca = 1; vel = D.investida.velMax * eu.f.vel;
        var t = Math.min(0.6, reac + Math.max(0, d - 2 * D.piao.raio) / vel); tx += v[2] * t * 0.8; ty += v[3] * t * 0.8;
        var tr = Math.sqrt(tx * tx + ty * ty); var lm = D.arena.raio - D.piao.raio; if (tr > lm) { tx *= lm / tr; ty *= lm / tr; }
      } else forca = 0.3 + sorte() * 0.7;
      dx = tx - eu.x; dy = ty - eu.y; d = Math.sqrt(dx * dx + dy * dy) || 1; dx /= d; dy /= d;
      if (esperto) {
        var sai = risco(tx, ty, dx, dy);
        if (!sai && sorte() < 0.45 * S.borda) { var tb = porTabela(eu, tx, ty, D.investida.velMax * eu.f.vel); if (tb) { dx = tb[0]; dy = tb[1]; } }
        if (!sai && eu.giro < 35 && v[7] < 30) forca = 0.5;
      }
      var e = (sorte() + sorte() - 1) * erroTan * 1.6; mirando = 0; espera = 0;
      return { inv: [dx - dy * e, dy + dx * e, forca], mira: null };
    };
  }
  // Jogador que só arrasta ao acaso (para medir se habilidade importa)
  function acaso(D, semente) {
    var s = M.sorteador(semente), n = 30;
    return function (R, lado) { var eu = R.p[lado]; if (R.fase === 'lancar') return eu.lancou ? null : { lanca: s() }; if (eu.recInv > 0 || --n > 0) return null; n = Math.floor(s() * 40); var x = s() * 2 - 1, y = s() * 2 - 1; return { inv: [x, y + 1e-6, s()] }; };
  }
  return { nova: nova, acaso: acaso };
});

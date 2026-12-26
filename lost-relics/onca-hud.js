/* Retrato vivo da onça no topo da partida.
   Camadas: fundo, peito, aro e cabeça (a cabeça passa por cima do aro). Todas as cabeças têm o mesmo encaixe,
   então a troca de expressão é um cruzamento curto, sem pulo. O movimento é uma mola só, contínua entre os humores.
   Uso: LROncaHud.montar(caixa); LROncaHud.reiniciar(); LROncaHud.quadro(agora, dt, humor, calmo)
   humor: 'normal' | 'feliz' | 'tensa' | 'vitoria' | 'derrota' */
(function (w, d) {
  'use strict';
  var PASTA = 'assets/level/onca-hud/';
  var ROSTOS = ['neutra', 'olha', 'baixo', 'meio', 'fechada', 'animada', 'riso', 'tensa', 'surpresa', 'triste'];
  var FADE = 0.15; // segundos do cruzamento entre expressões
  // alvo da mola por humor: y e x em % da caixa, giro em graus, escala
  var POSE = {
    normal: { x: 0, y: 0, r: -4, s: 1 },
    feliz: { x: 0, y: -1, r: -8, s: 1.035 },
    tensa: { x: 0, y: 2.6, r: 3, s: 0.97 },
    vitoria: { x: 0, y: 1, r: 0, s: 1.035 },
    derrota: { x: 0, y: 4.2, r: 5, s: 0.95 }
  };
  var caixa = null, cab = null, peito = null, el = {}, pronto = false, pedido = false;
  var humor = '', desde = 0, rosto = '', sai = '', fade = 1, piscaEm = 0, pisca = -1, olhaEm = 0, olhaAte = 0, qualOlhar = 'olha';
  var m = { x: 0, y: 0, r: -4, s: 1, vx: 0, vy: 0, vr: 0, vs: 0 };

  function img(nome, classe) {
    var i = new Image(); i.alt = ''; i.className = classe; i.decoding = 'async'; i.draggable = false; i.src = PASTA + nome + '.webp';
    return i;
  }
  function montar(c) {
    if (!c || pedido) return;
    pedido = true; caixa = c;
    var dentro = d.createElement('span'); dentro.className = 'oh-dentro';
    dentro.appendChild(img('fundo', 'oh-fundo')); peito = img('peito', 'oh-peito'); dentro.appendChild(peito);
    cab = d.createElement('span'); cab.className = 'oh-cab'; cab.appendChild(img('sombra', 'oh-sombra'));
    ROSTOS.forEach(function (n) { el[n] = img('cabeca-' + n, 'oh-rosto'); cab.appendChild(el[n]); });
    var partes = [dentro, img('aro', 'oh-aro'), cab];
    var todas = [];
    partes.forEach(function (p) { if (p.tagName === 'IMG') todas.push(p); else todas.push.apply(todas, p.querySelectorAll('img')); });
    // só troca o rosto antigo pelo novo com tudo decodificado; se algo faltar, o antigo continua no lugar
    Promise.all(todas.map(function (i) { return i.decode(); })).then(function () {
      partes.forEach(function (p) { caixa.appendChild(p); });
      caixa.classList.add('oh-on'); pronto = true; mostra('neutra', true);
    }).catch(function () { pedido = false; });
  }
  function reiniciar() {
    humor = ''; pisca = -1; piscaEm = 0; olhaEm = 0; olhaAte = 0;
    m = { x: 0, y: 0, r: -4, s: 1, vx: 0, vy: 0, vr: 0, vs: 0 };
    if (pronto) mostra('neutra', true);
  }
  // a cabeça que sai fica inteira por baixo e a nova aparece por cima: nunca fica transparente no meio da troca
  function mostra(n, seco) {
    if (n === rosto && !(seco && fade < 1)) return;
    if (sai && sai !== n) pinta(sai, 0, 0);
    sai = seco || rosto === n ? '' : rosto;
    if (seco && rosto && rosto !== n) pinta(rosto, 0, 0);
    rosto = n; fade = seco ? 1 : 0;
    if (sai) pinta(sai, 1, 1);
    pinta(n, fade, 2);
  }
  function pinta(n, o, z) { var s = el[n].style; s.opacity = o; s.zIndex = z; }
  function mola(k, alvo, dt, dureza, freio) {
    var v = 'v' + k; m[v] += ((alvo - m[k]) * dureza - m[v] * freio) * dt; m[k] += m[v] * dt;
  }
  function quadro(agora, dt, h, calmo) {
    if (!pronto) return;
    dt = Math.min(0.034, dt || 0.016);
    if (h !== humor) {
      var antes = humor; humor = h; desde = agora; olhaEm = agora + 2.5 + Math.random() * 2; olhaAte = 0;
      piscaEm = agora + 1.6 + Math.random() * 2; pisca = -1;
      if (antes && !calmo) { // impulso curto: a troca é sentida no corpo, não só no rosto
        if (h === 'feliz') { m.vy -= 30; m.vs += 0.8; } else if (h === 'vitoria') { m.vy -= 34; m.vs += 0.9; }
        else if (h === 'tensa') { m.vy += 20; m.vs -= 0.5; } else if (h === 'derrota') { m.vy += 34; m.vs -= 0.7; }
      }
    }
    var t = agora - desde, p = POSE[h] || POSE.normal, n, ax = p.x, ay = p.y, ar = p.r, seco = false;
    if (h === 'feliz') n = 'animada';
    else if (h === 'vitoria') {
      n = (t % 1.7) < 1.05 ? 'riso' : 'animada';
      if (!calmo && t < 1.5) ay -= Math.abs(Math.sin(t * Math.PI / 0.5)) * 5;
      ar = Math.sin(t * 5.2) * 5;
    } else if (h === 'derrota') n = 'triste';
    else {
      n = h === 'tensa' ? (t < 0.55 ? 'surpresa' : 'tensa') : 'neutra';
      if (h === 'normal') { // de vez em quando olha para os objetivos ou para o tabuleiro
        if (agora > olhaEm) { olhaAte = agora + 1.3; olhaEm = agora + 5 + Math.random() * 3; qualOlhar = qualOlhar === 'olha' ? 'baixo' : 'olha'; }
        if (agora < olhaAte) { n = qualOlhar; ar += n === 'olha' ? 5 : 1.5; ay += n === 'baixo' ? 1.4 : 0; ax += n === 'olha' ? 1.2 : 0.6; }
      }
      if (agora > piscaEm && n === 'neutra') { pisca = agora; piscaEm = agora + 2.8 + Math.random() * 2.2; }
      if (pisca >= 0) {
        var q = agora - pisca;
        if (q < 0.17 && n === 'neutra') { n = q < 0.045 || q > 0.125 ? 'meio' : 'fechada'; seco = true; } else { pisca = -1; seco = n === 'neutra'; }
      }
    }
    mostra(n, seco);
    if (fade < 1) { fade = Math.min(1, fade + dt / FADE); pinta(rosto, fade * fade * (3 - 2 * fade), 2); if (fade === 1 && sai) { pinta(sai, 0, 0); sai = ''; } }
    if (calmo) { m.x = p.x; m.y = 0; m.r = p.r * 0.6; m.s = 1; m.vx = m.vy = m.vr = m.vs = 0; escreve(0); return; }
    mola('x', ax, dt, 90, 15); mola('y', ay, dt, 170, 15); mola('r', ar, dt, 80, 13); mola('s', p.s, dt, 170, 15);
    escreve(Math.sin(agora * (h === 'tensa' ? 4.4 : 2.1)) * (h === 'tensa' ? 0.8 : 1));
  }
  function escreve(resp) {
    if (m.y < -4.5) m.y = -4.5; // o topo da cabeça nunca sai da tela
    cab.style.transform = 'translate(' + m.x.toFixed(2) + '%,' + (m.y - resp * 0.9).toFixed(2) + '%) rotate(' + (m.r + resp * 0.5).toFixed(2) + 'deg) scale(' + m.s.toFixed(4) + ')';
    peito.style.transform = 'translate(' + (m.x * 0.3).toFixed(2) + '%,' + (m.y * 0.3 - resp * 0.5).toFixed(2) + '%) scale(' + (1 + resp * 0.012).toFixed(4) + ')';
  }
  w.LROncaHud = { montar: montar, reiniciar: reiniciar, quadro: quadro, derrota: PASTA + 'derrota.webp', estado: function () { return { pronto: pronto, humor: humor, rosto: rosto, y: m.y, r: m.r, s: m.s, fade: fade }; } };
})(window, document);

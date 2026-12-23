/* Fundo vivo da Home (Mundos 1 e 2): um canvas WebGL sobre #hmBg, usando a própria arte + máscara RGB opaca.
   Máscara: R = cachoeiras, G = lagoa, B = folhagem do chão (parada; só evita sombra em cima dela)
   e, no cenário 2, cristais acima da linha do chão. Sem alfa: WebP com alfa 0 apaga o RGB e a água para. Ciclo exato de 12 s.
   Um só canvas e um só contexto WebGL: trocar de cenário só troca as duas texturas e solta as antigas.
   Opções: window.LR_FUNDO = { nivel: 'suave' | 'viva', mascara: 'assets/inicio/mascara-m1.webp' }.
   Sem WebGL, com "reduzir movimento" ou em aparelho lento demais, fica o fundo parado de sempre. */
(function (root) {
  'use strict';
  var cfg = root.LR_FUNDO || {};
  var NIVEIS = {
    suave: { agua: 0.55, lago: 0.6, raio: 0.20, sombra: 0.14, n: 22 },
    viva:  { agua: 0.90, lago: 1.0, raio: 0.38, sombra: 0.22, n: 40 }
  };
  var CICLO = 12, MAXN = 40;
  var CENAS = {
    '1': {
      arte: 'assets/inicio/fundo-1.webp',
      mascara: cfg.mascara || 'assets/inicio/mascara-m1.webp',
      w: 941, h: 1671,
      bruma: [[495, 812, 75, 48], [652, 835, 80, 46], [668, 655, 65, 34]],
      chaoY: [1015, 1090],
      raioOrig: [735, -30],
      raioPerto: [40, 170],
      raioLonge: [1150, 160],
      raioAng1: [0.55, -0.10],
      raioAng2: [-1.35, -0.80],
      brilhoAb: [720, 40, 230, 230],
      cristal: 0.0
    },
    '2': {
      arte: 'assets/inicio/fundo-2.webp',
      mascara: 'assets/inicio/mascara-m2.webp',
      w: 942, h: 1670,
      bruma: [
        [360, 735, 45, 26], [470, 738, 60, 26], [560, 738, 55, 26],
        [670, 735, 40, 24], [755, 745, 35, 20], [560, 645, 45, 20], [560, 565, 40, 18]
      ],
      chaoY: [1000, 1080],
      raioOrig: [560, 40],
      raioPerto: [40, 170],
      raioLonge: [950, 160],
      raioAng1: [0.65, 0.30],
      raioAng2: [-0.75, -0.40],
      brilhoAb: [560, 70, 200, 160],
      cristal: 1.0
    }
  };

  var VS = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform sampler2D uArt, uMask, uNoise;',
    'uniform vec2 uOff, uSize, uArtSize, uChaoY, uRaioOrig, uRaioPerto, uRaioLonge, uRaioAng1, uRaioAng2;',
    'uniform vec4 uBruma[7], uBrilhoAb;',
    'uniform int uBrumaN;',
    'uniform float uCanvasH, p, uCristal;',
    'uniform float kAgua, kLago, kRaio, kSombra;',
    'const float TAU = 6.2831853;',
    'float n(vec2 u){ return texture2D(uNoise, u).r; }',
    'float n2(vec2 u){ return texture2D(uNoise, u).g; }',
    'float bruma(vec2 px, vec2 c, vec2 r){ vec2 d = (px - c) / r; return max(0.0, 1.0 - dot(d, d)); }',
    'void main(){',
    '  vec2 frag = vec2(gl_FragCoord.x, uCanvasH - gl_FragCoord.y);',
    '  vec2 uv = (frag - uOff) / uSize; vec2 px = uv * uArtSize;',
    '  vec3 m = texture2D(uMask, uv).rgb;',
    /* folhas e cipós ficam parados (pedido do Moa) */
    '  vec2 d = vec2(0.0);',
    /* cachoeiras: fios de água descendo (duas velocidades) */
    '  float f1 = n(vec2(px.x / 190.0, px.y / 1100.0 - p * 2.0));',
    '  float f2 = n2(vec2(px.x / 120.0 + 0.37, px.y / 760.0 - p * 4.0));',
    '  d.y += (f1 - 0.5) * 16.0 * m.r;',
    /* lago: ondulação horizontal */
    '  float onda = sin(px.y * 0.21 - TAU * 8.0 * p + n(px / 900.0) * 6.0);',
    '  d.x += onda * 2.6 * kLago * m.g;',
    '  vec3 c = texture2D(uArt, uv + d / uArtSize).rgb;',
    '  float fio = smoothstep(0.52, 0.82, f1 * 0.55 + f2 * 0.45);',
    '  float vale = smoothstep(0.48, 0.18, f1 * 0.45 + f2 * 0.55);',
    '  c += vec3(0.75, 0.92, 1.0) * fio * m.r * kAgua * 0.75;',
    '  c -= vec3(0.30, 0.18, 0.08) * vale * m.r * kAgua * 0.7;',
    /* lago: brilhos curtos que correm em sentidos opostos */
    '  float g1 = n(vec2(px.x / 620.0 + p, px.y / 190.0));',
    '  float g2 = n2(vec2(px.x / 430.0 - p, px.y / 150.0 + 0.5));',
    '  c += vec3(0.85, 1.0, 0.92) * smoothstep(0.40, 0.62, g1 * g2) * m.g * kLago * 0.85;',
    /* bruma no pé das quedas */
    '  float nb = n(vec2(px.x / 500.0 + p, px.y / 500.0 - p * 2.0));',
    '  float br = 0.0;',
    '  for (int i = 0; i < 7; i++) { if (i < uBrumaN) br += bruma(px, uBruma[i].xy, uBruma[i].zw); }',
    '  c = mix(c, vec3(0.90, 0.98, 1.0), clamp(br * smoothstep(0.3, 0.75, nb) * kAgua * 0.75, 0.0, 0.8));',
    /* luz no chão de pedra: não desliza, só muda de intensidade bem devagar */
    '  float chao = smoothstep(uChaoY.x, uChaoY.y, px.y) * (1.0 - m.b);',
    '  float s = mix(n(px / 2100.0), n2(px / 1700.0 + 0.31), 0.5 + 0.5 * sin(TAU * p));',
    '  c *= 1.0 - vec3(0.85, 0.75, 0.95) * smoothstep(0.50, 0.70, s) * chao * kSombra;',
    '  c += vec3(1.0, 0.85, 0.45) * smoothstep(0.46, 0.28, s) * chao * kSombra * 0.35;',
    /* raios de sol */
    '  vec2 r = px - uRaioOrig; float dist = length(r); float ang = atan(r.x, r.y);',
    '  float a1 = smoothstep(0.50, 0.80, n(vec2(ang * 0.42, 0.13)));',
    '  float a2 = smoothstep(0.52, 0.82, n2(vec2(ang * 0.60 + 0.3, 0.71)));',
    '  float luz = a1 * (0.55 + 0.45 * sin(TAU * 2.0 * p)) + a2 * (0.55 + 0.45 * sin(TAU * 3.0 * p + 2.1));',
    '  luz *= smoothstep(uRaioLonge.x, uRaioLonge.y, dist) * smoothstep(uRaioPerto.x, uRaioPerto.y, dist) * smoothstep(uRaioAng1.x, uRaioAng1.y, ang) * smoothstep(uRaioAng2.x, uRaioAng2.y, ang);',
    '  luz += bruma(px, uBrilhoAb.xy, uBrilhoAb.zw) * (0.25 + 0.25 * sin(TAU * 2.0 * p));',
    '  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - vec3(1.0, 0.93, 0.62) * clamp(luz * kRaio, 0.0, 1.0));',
    /* cristais (cenário 2): canal B acima da linha do chão */
    '  float cr = m.b * (1.0 - step(uChaoY.x - 16.0, px.y)) * uCristal;',
    '  float ph = n(px / 260.0);',
    '  float tw = smoothstep(0.80, 1.0, 0.5 + 0.5 * sin(TAU * (p * 2.0 + ph * 3.0)));',
    '  c += vec3(0.55, 1.0, 1.0) * tw * cr * 0.45;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  /* partículas de luz: um ponto por partícula, custo quase zero */
  var VSP = [
    'attribute vec4 q; uniform float p, uS, uCanvasH; uniform vec2 uOff, uRes; varying float vA;',
    'void main(){',
    '  float t = fract(p * (1.0 + floor(q.w * 2.0)) + q.z);',
    '  vec2 px = q.xy + vec2(sin(6.2831853 * (t + q.w)) * 22.0, -t * 150.0);',
    '  vec2 s = uOff + px * uS;',
    '  gl_Position = vec4(s.x / uRes.x * 2.0 - 1.0, 1.0 - s.y / uRes.y * 2.0, 0.0, 1.0);',
    '  gl_PointSize = (11.0 + q.w * 17.0) * uS;',
    '  vA = sin(3.14159265 * t) * (0.65 + 0.35 * sin(6.2831853 * (p * 9.0 + q.w)));',
    '}'
  ].join('\n');
  var FSP = [
    'precision mediump float; varying float vA;',
    'void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float g = max(0.0, 1.0 - d);',
    '  float a = (g * g * 0.6 + smoothstep(0.4, 0.1, d)) * vA; gl_FragColor = vec4(vec3(1.0, 0.95, 0.62) * a, a); }'
  ].join('\n');

  function ruido() {
    var S = 256, C = 32, cel = S / C, semente = 1234567;
    function rnd() { semente = (semente * 16807) % 2147483647; return semente / 2147483647; }
    var grade = [0, 1].map(function () { var a = []; for (var i = 0; i < C * C; i++) a.push(rnd()); return a; });
    var out = new Uint8Array(S * S * 4);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var gx = x / cel, gy = y / cel, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      for (var k = 0; k < 2; k++) {
        var g = grade[k], x1 = (ix + 1) % C, y1 = (iy + 1) % C;
        var v = (g[iy * C + ix] * (1 - fx) + g[iy * C + x1] * fx) * (1 - fy) + (g[y1 * C + ix] * (1 - fx) + g[y1 * C + x1] * fx) * fy;
        out[(y * S + x) * 4 + k] = v * 255;
      }
      out[(y * S + x) * 4 + 3] = 255;
    }
    return out;
  }

  function imagem(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  function criar(alvo) {
    var cv = document.createElement('canvas');
    cv.className = 'hm-vivo'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
    var gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;
    function prog(v, f) {
      var pr = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
        var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(pr, sh);
      });
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      return pr;
    }
    var fundo = prog(VS, FS), pontos = prog(VSP, FSP);
    var texturas = [null, null, null], def = null, W = 1, H = 1, brumaArr = new Float32Array(28);
    function tex(unidade, fonte, repetir, rgba) {
      if (texturas[unidade]) gl.deleteTexture(texturas[unidade]);
      var t = texturas[unidade] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unidade); gl.bindTexture(gl.TEXTURE_2D, t);
      var w = repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (fonte.length) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
      else {
        var fmt = rgba ? gl.RGBA : gl.RGB;
        gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, fonte);
      }
    }
    // a máscara guarda dados, não cor: sem conversão
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    tex(2, ruido(), true, true);
    function trocar(arte, mascara, nova) {
      tex(0, arte, false, false); tex(1, mascara, false, false);
      def = nova; W = def.w; H = def.h;
      brumaArr.fill(0);
      for (var b = 0; b < def.bruma.length && b < 7; b++) brumaArr.set(def.bruma[b], b * 4);
      if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL');
    }
    var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var semente = 7; function rnd() { semente = (semente * 16807) % 2147483647; return semente / 2147483647; }
    var dados = new Float32Array(MAXN * 4);
    for (var i = 0; i < MAXN; i++) dados.set([90 + rnd() * 760, 220 + ((i * 0.618) % 1) * 1150, rnd(), rnd()], i * 4);
    var parts = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, parts); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW);
    var U = {}; function u(pr, nome) { var k = (pr === fundo ? 'f' : 'p') + nome; if (!(k in U)) U[k] = gl.getUniformLocation(pr, nome); return U[k]; }
    var aF = gl.getAttribLocation(fundo, 'a'), aP = gl.getAttribLocation(pontos, 'q');
    var escala = 1;

    function desenhar(seg) {
      var cw = alvo.clientWidth, ch = alvo.clientHeight;
      if (!cw || !ch) return false;
      var dpr = Math.min(root.devicePixelRatio || 1, 2);
      var k = Math.min(dpr, 760 / cw) * escala;
      var w = Math.round(cw * k), h = Math.round(ch * k);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var s = Math.max(w / W, h / H), ox = (w - W * s) / 2, oy = (h - H * s) / 2;
      var N = NIVEIS[api.nivel] || NIVEIS.suave, p = (seg % CICLO) / CICLO;
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
      gl.useProgram(fundo); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(aF); gl.vertexAttribPointer(aF, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(u(fundo, 'uArt'), 0); gl.uniform1i(u(fundo, 'uMask'), 1); gl.uniform1i(u(fundo, 'uNoise'), 2);
      gl.uniform2f(u(fundo, 'uOff'), ox, oy); gl.uniform2f(u(fundo, 'uSize'), W * s, H * s);
      gl.uniform2f(u(fundo, 'uArtSize'), W, H);
      gl.uniform2f(u(fundo, 'uChaoY'), def.chaoY[0], def.chaoY[1]);
      gl.uniform2f(u(fundo, 'uRaioOrig'), def.raioOrig[0], def.raioOrig[1]);
      gl.uniform2f(u(fundo, 'uRaioPerto'), def.raioPerto[0], def.raioPerto[1]);
      gl.uniform2f(u(fundo, 'uRaioLonge'), def.raioLonge[0], def.raioLonge[1]);
      gl.uniform2f(u(fundo, 'uRaioAng1'), def.raioAng1[0], def.raioAng1[1]);
      gl.uniform2f(u(fundo, 'uRaioAng2'), def.raioAng2[0], def.raioAng2[1]);
      gl.uniform4f(u(fundo, 'uBrilhoAb'), def.brilhoAb[0], def.brilhoAb[1], def.brilhoAb[2], def.brilhoAb[3]);
      gl.uniform4fv(u(fundo, 'uBruma'), brumaArr);
      gl.uniform1i(u(fundo, 'uBrumaN'), def.bruma.length);
      gl.uniform1f(u(fundo, 'uCanvasH'), h); gl.uniform1f(u(fundo, 'p'), p);
      gl.uniform1f(u(fundo, 'uCristal'), def.cristal);
      gl.uniform1f(u(fundo, 'kAgua'), N.agua); gl.uniform1f(u(fundo, 'kLago'), N.lago);
      gl.uniform1f(u(fundo, 'kRaio'), N.raio); gl.uniform1f(u(fundo, 'kSombra'), N.sombra);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pontos); gl.bindBuffer(gl.ARRAY_BUFFER, parts);
      gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(u(pontos, 'p'), p); gl.uniform1f(u(pontos, 'uS'), s);
      gl.uniform2f(u(pontos, 'uOff'), ox, oy); gl.uniform2f(u(pontos, 'uRes'), w, h);
      gl.drawArrays(gl.POINTS, 0, N.n);
      return true;
    }
    return { cv: cv, gl: gl, trocar: trocar, desenhar: desenhar, reduzir: function () { escala *= 0.66; return escala > 0.4; } };
  }

  var api = { nivel: cfg.nivel || 'suave', ativo: false, manual: false, render: null, cenas: CENAS };
  var cena = null, cenaW = null, raf = 0, montandoW = null, falhou = false, semArte = {};
  function semImagem(w, e) { semArte[w] = 1; if (root.console) console.warn('Fundo vivo: cenário ' + w + ' ficou parado:', (e && e.message) || 'imagem'); }
  var quieto = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function parar() {
    cancelAnimationFrame(raf); raf = 0; api.ativo = false;
    if (cena) cena.cv.style.display = 'none';
  }
  function destruir() {
    parar();
    if (cena) {
      var velha = cena; cena = null; cenaW = null;
      velha.cv.remove();
      var solta = !velha.gl.isContextLost() && velha.gl.getExtension('WEBGL_lose_context'); if (solta) solta.loseContext(); api.canvas = null; api.render = null; }
  }
  function falha(e) {
    falhou = true;
    destruir();
    if (e && root.console) console.warn('Fundo vivo desligado:', e.message);
  }
  function quadro(seg, verificar) {
    try {
      if (!cena || cena.gl.isContextLost() || !cena.desenhar(seg)) return false;
      if (verificar && cena.gl.getError() !== cena.gl.NO_ERROR) throw new Error('WebGL');
      return true;
    } catch (e) { falha(e); return false; }
  }
  function laco() {
    var ultimo = 0, soma = 0, q = 0;
    function passo(t) {
      raf = requestAnimationFrame(passo);
      var dt = ultimo ? t - ultimo : 0;
      if (ultimo && dt < 30) return;
      ultimo = t;
      if (api.manual) return;
      if (dt) { soma += Math.min(dt, 500); q++; }
      if (q === 90) {
        if (cena && soma / q > 55 && !cena.reduzir()) { falhou = true; parar(); return; }
        soma = 0; q = 0;
      }
      if (!cena) return parar();
      if (!quadro(t / 1000, q === 0)) falha();
    }
    raf = requestAnimationFrame(passo);
  }

  function permitido(bg) {
    return bg && !!CENAS[bg.dataset.w] && !quieto.matches && !document.hidden && !falhou && !semArte[bg.dataset.w] &&
      !document.querySelector('#loading, #screen-menu[hidden], #intro:not([hidden]), #modal:not([hidden]), .tk-ovl, #lr-ranking, #lrRestaurar');
  }
  function avaliar() {
    var tela = document.getElementById('screen-menu'), bg = document.getElementById('hmBg');
    if (!tela || !permitido(bg)) return parar();
    var w = bg.dataset.w;
    if (cena && cenaW !== w) parar();
    if (cena && cenaW === w) {
      if (api.ativo) return;
      if (!quadro(performance.now() / 1000, true)) return falha();
      cena.cv.style.display = '';
      if (!cena.cv.isConnected) bg.appendChild(cena.cv);
      api.ativo = true;
      laco();
      return;
    }
    if (montandoW === w) return;
    montandoW = w;
    var def = CENAS[w];
    var url = (/url\(["']?([^"')]+)/.exec(bg.style.backgroundImage) || [])[1] || def.arte;
    Promise.all([imagem(url), imagem(def.mascara)]).catch(function (e) { if (montandoW === w) montandoW = null; semImagem(w, e); }).then(function (im) {
      if (!im || montandoW !== w) return;
      montandoW = null;
      if (!permitido(bg) || bg.dataset.w !== w) return;
      if (!cena) {
        cena = criar(bg);
        if (!cena) return falha();
        var minha = cena;
        cena.cv.addEventListener('webglcontextlost', function () { if (cena === minha) falha(); });
      }
      cena.trocar(im[0], im[1], def);
      cenaW = w;
      api.render = function (seg) { return api.ativo && quadro(seg, true); };
      api.canvas = cena.cv;
      avaliar();
    }).catch(falha);
  }

  function iniciar() {
    var tela = document.getElementById('screen-menu'), bg = document.getElementById('hmBg');
    if (!tela || !bg) return;
    var obs = new MutationObserver(avaliar);
    [tela, document.getElementById('intro'), document.getElementById('modal')].forEach(function (el) {
      if (el) obs.observe(el, { attributes: true, attributeFilter: ['hidden'] });
    });
    obs.observe(document.body, { childList: true });
    new MutationObserver(avaliar).observe(bg, { attributes: true, attributeFilter: ['data-w'] });
    document.addEventListener('visibilitychange', avaliar);
    if (quieto.addEventListener) quieto.addEventListener('change', avaliar);
    else if (quieto.addListener) quieto.addListener(avaliar);
    avaliar();
  }

  root.LRFundoVivo = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window);

/* Fundo vivo da Home (Mundos 1 a 5): um canvas WebGL sobre #hmBg, usando a própria arte + máscara RGB opaca.
   Máscara: R = cachoeiras, G = lagoa, B = folhagem do chão (parada; só evita sombra em cima dela)
   e, no cenário 2, cristais acima da linha do chão. Sem alfa: WebP com alfa 0 apaga o RGB e a água para. Ciclo exato de 12 s.
   Cenário 3: B acima do chão = fogo das piras. Cenário 4: G = mar de nuvens e B acima do chão = onde a névoa passa.
   Cenário 5 (noite): G acima do templo = céu; B acima do chão = estrelas, glifos, portal e luzes; R abaixo das quedas = cogumelos e vaga-lumes.
   Fogo, nuvens e noite são variantes do shader (tipo), compiladas só quando o cenário aparece; 1 e 2 não pagam por elas.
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
    },
    '3': {
      arte: 'assets/inicio/fundo-3.webp',
      mascara: 'assets/inicio/mascara-m3.webp',
      w: 941, h: 1671, tipo: 'FOGO',
      bruma: [[543, 722, 105, 46], [366, 690, 50, 26], [338, 764, 34, 14], [680, 757, 52, 16], [676, 636, 42, 26], [481, 552, 44, 20], [650, 486, 24, 12]],
      chaoY: [1024, 1095],
      raioOrig: [568, 235],
      raioPerto: [120, 260],
      raioLonge: [900, 260],
      raioAng1: [0.62, 1.05],
      raioAng2: [2.60, 2.05],
      brilhoAb: [568, 225, 210, 170],
      cristal: 0.0,
      corLago: [1.0, 0.86, 0.52],
      extra: 'assets/inicio/piras-m3.webp',
      brasas: [[113, 575], [786, 370]]
    },
    '4': {
      arte: 'assets/inicio/fundo-4.webp',
      mascara: 'assets/inicio/mascara-m4.webp',
      w: 942, h: 1670, tipo: 'NUVEM',
      bruma: [[316, 738, 48, 34], [765, 698, 46, 32], [632, 764, 54, 28], [660, 888, 40, 24], [675, 454, 56, 22], [515, 336, 28, 14], [463, 304, 18, 10]],
      chaoY: [1024, 1095],
      extra: 'assets/inicio/nuvens-m4.webp',
      raioOrig: [735, 10],
      raioPerto: [40, 170],
      raioLonge: [980, 180],
      raioAng1: [0.35, 0.05],
      raioAng2: [-1.25, -0.80],
      brilhoAb: [735, 60, 190, 170],
      cristal: 0.0
    },
    '5': {
      arte: 'assets/inicio/fundo-5.webp',
      mascara: 'assets/inicio/mascara-m5.webp',
      w: 942, h: 1670, tipo: 'NOITE',
      bruma: [[256, 592, 62, 36], [345, 640, 30, 18], [324, 694, 32, 14], [452, 700, 34, 15], [710, 703, 38, 16]],
      chaoY: [1024, 1095],
      raioOrig: [568, 221],
      raioPerto: [118, 250],
      raioLonge: [860, 260],
      raioAng1: [1.05, 0.45],
      raioAng2: [-1.20, -0.60],
      brilhoAb: [568, 221, 215, 215],
      cristal: 0.0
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
    'uniform sampler2D uExtra;', '#ifdef FOGO', 'uniform vec3 uCorLago;', '#endif',
    'const float TAU = 6.2831853;',
    'float n(vec2 u){ return texture2D(uNoise, u).r; }',
    'float n2(vec2 u){ return texture2D(uNoise, u).g; }',
    'float bruma(vec2 px, vec2 c, vec2 r){ vec2 d = (px - c) / r; return max(0.0, 1.0 - dot(d, d)); }',
    '#ifdef FOGO',
    /* pira: centro x, base y, meia largura, altura; devolve o desvio da chama e soma o clarão em volta */
    'vec2 chama(vec2 px, vec4 f, float fase, inout float clarao){',
    '  float h = clamp((f.y - px.y) / f.w, 0.0, 1.2);',
    '  float a = n(vec2(px.x / 420.0 + fase, px.y / 330.0 + p * 9.0)) - 0.5;',
    '  float b = n2(vec2(px.x / 210.0 + fase, px.y / 170.0 + p * 15.0)) - 0.5;',
    '  float vai = sin(TAU * (p * 7.0 + fase) + h * 4.2) * 0.6 + sin(TAU * (p * 11.0 + fase * 3.0) + h * 7.0) * 0.4;',
    '  float puxa = 0.5 + 0.5 * sin(TAU * (p * 10.0 + fase));',
    '  float bate = 0.55 + 0.25 * sin(TAU * (p * 9.0 + fase)) + 0.20 * sin(TAU * (p * 16.0 + fase * 2.0));',
    '  vec2 e = (px - vec2(f.x, f.y - f.w * 0.42)) / vec2(f.w * 1.7, f.w * 1.75);',
    '  float q = max(0.0, 1.0 - dot(e, e));',
    '  clarao += q * q * bate;',
    '  float perto = step(abs(px.x - f.x), f.z * 1.3) * step(px.y, f.y + 4.0) * step(f.y - f.w * 1.35, px.y);',
    '  return vec2(vai * 9.0 * h + a * 26.0 * h + b * 10.0 * sqrt(h), (puxa * 0.22 - 0.06) * (f.y - px.y) + b * 16.0 * h) * perto;',
    '}', '#endif',
    'void main(){',
    '  vec2 frag = vec2(gl_FragCoord.x, uCanvasH - gl_FragCoord.y);',
    '  vec2 uv = (frag - uOff) / uSize; vec2 px = uv * uArtSize;',
    '  vec3 m = texture2D(uMask, uv).rgb;',
    /* folhas e cipós ficam parados (pedido do Moa) */
    '  vec2 d = vec2(0.0);',
    '#ifdef NOITE',
    /* cada canal tem dois usos, separados pela altura; o resto do shader só vê quedas e lago */
    '  float ceu = m.g * step(px.y, 560.0), cog = m.r * step(760.0, px.y), luzes = m.b * step(px.y, uChaoY.x - 16.0);',
    '  m.g -= ceu; m.r -= cog;',
    '#endif',
    /* cachoeiras: fios de água descendo (duas velocidades) */
    '  float f1 = n(vec2(px.x / 190.0, px.y / 1100.0 - p * 2.0));',
    '  float f2 = n2(vec2(px.x / 120.0 + 0.37, px.y / 760.0 - p * 4.0));',
    '  d.y += (f1 - 0.5) * 16.0 * m.r;',
    /* lago: ondulação horizontal */
    '  float onda = sin(px.y * 0.21 - TAU * 8.0 * p + n(px / 900.0) * 6.0);',
    '  d.x += onda * 2.6 * kLago * m.g;',
    '#ifdef FOGO',
    '  float acima = 1.0 - step(uChaoY.x - 16.0, px.y), clarao = 0.0;',
    '  vec2 df = chama(px, vec4(113.0, 590.0, 52.0, 112.0), 0.0, clarao) + chama(px, vec4(786.0, 384.0, 37.0, 89.0), 0.37, clarao);',
    '#endif',
    '#ifdef NUVEM',
    /* mar de nuvens: a própria arte corre em duas fases que se revezam, sem salto no ciclo */
    '  d.x = 0.0;',
    '  vec3 c = texture2D(uArt, uv + d / uArtSize).rgb;',
    '  if (m.g > 0.01) {',
    '    float lado = 1.0 - 2.0 * smoothstep(470.0, 640.0, px.y);',
    '    vec2 vento = vec2(-lado * 58.0, 9.0 * sin(px.x / 90.0));',
    '    float f = n(px / 1300.0) * 0.6, t1 = fract(p * 2.0 + f), t2 = fract(p * 2.0 + f + 0.5);',
    '    vec2 rola = vec2(n(px / 520.0 + vec2(p, 0.0)), n2(px / 520.0 - vec2(p, 0.0))) - 0.5;',
    '    vec2 q0 = (px - vec2(0.0, 232.0)) + rola * 22.0, qs = vec2(942.0, 800.0);',
    '    vec3 a1 = texture2D(uExtra, (q0 + vento * (t1 - 0.5)) / qs).rgb, a2 = texture2D(uExtra, (q0 + vento * (t2 - 0.5)) / qs).rgb;',
    '    c = mix(c, mix(a2, a1, 1.0 - abs(2.0 * t1 - 1.0)), m.g);',
    '  }',
    '#else',
    '  vec3 c = texture2D(uArt, uv + d / uArtSize).rgb;',
    '#endif',
    '#ifdef FOGO',
    /* parede limpa por baixo (recorte pequeno) e só a chama se mexe por cima */
    '  vec2 b1 = (px - vec2(33.0, 440.0)) / 160.0, b2 = (px - vec2(694.0, 276.0)) / 160.0;',
    '  bool e1 = b1.x > 0.0 && b1.x < 1.0 && b1.y > 0.0 && b1.y < 1.0, e2 = b2.x > 0.0 && b2.x < 1.0 && b2.y > 0.0 && b2.y < 1.0;',
    '  vec3 limpo = texture2D(uExtra, e1 ? vec2(b1.x * 0.5, b1.y) : vec2(0.5 + b2.x * 0.5, b2.y)).rgb;',
    '  if (e1 || e2) {',
    '    vec2 vb = e1 ? b1 : b2, borda = smoothstep(vec2(0.0), vec2(0.08), vb) * smoothstep(vec2(1.0), vec2(0.92), vb);',
    '    c = mix(c, limpo, borda.x * borda.y);',
    '    vec2 uf = uv + df / uArtSize;',
    '    float ch = texture2D(uMask, uf).b;',
    '    c = mix(c, texture2D(uArt, uf).rgb, smoothstep(0.08, 0.6, ch));',
    '  }',
    '#endif',
    '  float fio = smoothstep(0.52, 0.82, f1 * 0.55 + f2 * 0.45);',
    '  float vale = smoothstep(0.48, 0.18, f1 * 0.45 + f2 * 0.55);',
    '  c += vec3(0.75, 0.92, 1.0) * fio * m.r * kAgua * 0.75;',
    '  c -= vec3(0.30, 0.18, 0.08) * vale * m.r * kAgua * 0.7;',
    /* lago: brilhos curtos que correm em sentidos opostos */
    '#ifndef NUVEM',
    '  float g1 = n(vec2(px.x / 620.0 + p, px.y / 190.0));',
    '  float g2 = n2(vec2(px.x / 430.0 - p, px.y / 150.0 + 0.5));',
    '#ifdef FOGO',
    /* pôr do sol: brilho dourado, mais forte na trilha de luz do meio */
    '  float trilha = 1.0 - smoothstep(30.0, 170.0, abs(px.x - 540.0));',
    '  float corre = smoothstep(0.35, 1.0, sin(px.y * 0.26 - TAU * 6.0 * p + n(vec2(px.x / 300.0, px.y / 500.0)) * 3.0));',
    '  c += uCorLago * (smoothstep(0.40, 0.62, g1 * g2) * (0.45 + 0.35 * trilha) + corre * trilha * 0.16) * m.g * kLago;',
    '#elif defined(NOITE)',
    /* luar na água: faixa prateada que cintila, mais forte embaixo da lua */
    '  float trilha = 1.0 - smoothstep(20.0, 120.0, abs(px.x - 575.0));',
    '  float corre = smoothstep(0.30, 1.0, sin(px.y * 0.24 - TAU * 6.0 * p + n(vec2(px.x / 260.0, px.y / 480.0)) * 4.0));',
    '  c += vec3(0.62, 0.88, 1.0) * (smoothstep(0.40, 0.62, g1 * g2) * (0.42 + 0.40 * trilha) + corre * trilha * 0.20) * m.g * kLago;',
    '#else',
    '  c += vec3(0.85, 1.0, 0.92) * smoothstep(0.40, 0.62, g1 * g2) * m.g * kLago * 0.85;',
    '#endif', '#endif',
    '#ifdef NUVEM',
    /* névoa que passa na frente das ilhas distantes */
    '  float nv = n(vec2(px.x / 1500.0 - p, px.y / 620.0)) * 0.6 + n2(vec2(px.x / 900.0 - p * 2.0, px.y / 420.0 + 0.3)) * 0.4;',
    '  float veu = m.b * (1.0 - step(uChaoY.x - 16.0, px.y));',
    '  c = mix(c, vec3(0.93, 0.96, 0.99), smoothstep(0.50, 0.78, nv) * veu * 0.55 * kAgua);',
    '  c *= 1.0 - vec3(0.20, 0.14, 0.09) * smoothstep(0.46, 0.24, nv) * veu * m.g * kAgua;',
    '#endif',
    /* bruma no pé das quedas */
    '  float nb = n(vec2(px.x / 500.0 + p, px.y / 500.0 - p * 2.0));',
    '  float br = 0.0;',
    '  for (int i = 0; i < 7; i++) { if (i < uBrumaN) br += bruma(px, uBruma[i].xy, uBruma[i].zw); }',
    '#ifdef NOITE',
    '  c = mix(c, vec3(0.55, 0.80, 0.98), clamp(br * smoothstep(0.3, 0.75, nb) * kAgua * 0.75, 0.0, 0.8));',
    /* nuvem fina que passa pelo céu e pela lua */
    '  float fina = n(vec2(px.x / 1500.0 - p, px.y / 520.0)) * 0.6 + n2(vec2(px.x / 800.0 - p * 2.0, px.y / 300.0 + 0.3)) * 0.4;',
    '  c = mix(c, vec3(0.36, 0.53, 0.84), smoothstep(0.46, 0.74, fina) * ceu * smoothstep(40.0, 260.0, px.y) * 0.62 * kAgua);',
    /* estrelas: cada uma pisca no seu tempo */
    '  float ph5 = px.x / 430.0 + px.y / 610.0, phe = n(px / 1300.0) * 4.0;',
    '  float estrela = luzes * step(px.y, 305.0) * smoothstep(0.02, 0.2, ceu + step(c.r, c.b) * 0.2);',
    '  c *= 1.0 + estrela * (1.1 * pow(0.5 + 0.5 * sin(TAU * (p * 4.0 + phe)), 3.0) - 0.45);',
    /* estrela cadente: uma por ciclo, sempre atrás das folhas */
    '  float voo = (p - 0.40) / 0.07;',
    '  vec2 ec = px - mix(vec2(492.0, 62.0), vec2(205.0, 262.0), voo), ed = vec2(-0.820, 0.572);',
    '  float atras = -dot(ec, ed), fora = abs(ec.x * ed.y - ec.y * ed.x);',
    '  c += vec3(0.75, 0.92, 1.0) * ceu * step(0.0, voo) * step(voo, 1.0) * sin(3.14159 * clamp(voo, 0.0, 1.0)) * step(0.0, atras) * smoothstep(95.0, 0.0, atras) * smoothstep(3.2 - atras * 0.022, 0.0, fora);',
    /* glifos: a luz sai do portal e corre pelo templo; luzes quentes e vaga-lumes tremem por conta própria */
    '  float acesa = clamp(luzes * 1.5, 0.0, 1.0) * step(305.0, px.y) + luzes * step(px.y, 305.0) * smoothstep(0.0, 0.2, c.r - c.b);',
    '  float onda5 = 0.5 + 0.5 * sin(TAU * (p * 3.0 - length(px - vec2(635.0, 540.0)) / 620.0));',
    '  float treme = 0.55 + 0.30 * sin(TAU * (p * 5.0 + ph5)) + 0.15 * sin(TAU * (p * 13.0 + ph5 * 2.0));',
    '  float quente = smoothstep(-0.14, 0.04, c.r - c.b);',
    '  c *= 1.0 + acesa * mix(onda5 * 0.72 - 0.42, treme * 0.62 - 0.34, quente);',
    '  c += vec3(0.02, 0.20, 0.22) * acesa * onda5 * onda5 * (1.0 - quente);',
    /* portal: véu de luz subindo */
    '  float porta = smoothstep(598.0, 612.0, px.x) * smoothstep(670.0, 658.0, px.x) * smoothstep(505.0, 520.0, px.y) * smoothstep(580.0, 566.0, px.y);',
    '  c += vec3(0.30, 0.42, 0.40) * porta * luzes * (n(vec2(px.x / 300.0, px.y / 640.0 + p * 6.0)) - 0.42);',
    /* cogumelos e vaga-lumes do chão */
    '  float qc = smoothstep(-0.14, 0.04, c.r - c.b);',
    '  c *= 1.0 + cog * mix(0.60 * (0.5 + 0.5 * sin(TAU * (p * 2.0 + ph5 * 0.35))) - 0.30, treme * 0.62 - 0.34, qc);',
    '#else',
    '  c = mix(c, vec3(0.90, 0.98, 1.0), clamp(br * smoothstep(0.3, 0.75, nb) * kAgua * 0.75, 0.0, 0.8));',
    '#endif',
    '#ifdef FOGO',
    '  c += c * vec3(1.0, 0.62, 0.26) * clarao * 0.42 + vec3(0.10, 0.045, 0.01) * clarao;',
    '#endif',
    /* luz no chão de pedra: não desliza, só muda de intensidade bem devagar */
    '  float chao = smoothstep(uChaoY.x, uChaoY.y, px.y) * (1.0 - m.b);',
    '  float s = mix(n(px / 2100.0), n2(px / 1700.0 + 0.31), 0.5 + 0.5 * sin(TAU * p));',
    '  c *= 1.0 - vec3(0.85, 0.75, 0.95) * smoothstep(0.50, 0.70, s) * chao * kSombra;',
    '#ifdef NOITE',
    '  c += vec3(0.50, 0.72, 1.0) * smoothstep(0.46, 0.28, s) * chao * kSombra * 0.35;',
    '#else',
    '  c += vec3(1.0, 0.85, 0.45) * smoothstep(0.46, 0.28, s) * chao * kSombra * 0.35;',
    '#endif',
    /* raios de sol */
    '  vec2 r = px - uRaioOrig; float dist = length(r); float ang = atan(r.x, r.y);',
    '  float a1 = smoothstep(0.50, 0.80, n(vec2(ang * 0.42, 0.13)));',
    '  float a2 = smoothstep(0.52, 0.82, n2(vec2(ang * 0.60 + 0.3, 0.71)));',
    '  float luz = a1 * (0.55 + 0.45 * sin(TAU * 2.0 * p)) + a2 * (0.55 + 0.45 * sin(TAU * 3.0 * p + 2.1));',
    '  luz *= smoothstep(uRaioLonge.x, uRaioLonge.y, dist) * smoothstep(uRaioPerto.x, uRaioPerto.y, dist) * smoothstep(uRaioAng1.x, uRaioAng1.y, ang) * smoothstep(uRaioAng2.x, uRaioAng2.y, ang);',
    '  luz += bruma(px, uBrilhoAb.xy, uBrilhoAb.zw) * (0.25 + 0.25 * sin(TAU * 2.0 * p));',
    '#ifdef NOITE',
    '  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - vec3(0.42, 0.68, 1.0) * clamp(luz * kRaio, 0.0, 1.0));',
    '#else',
    '  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - vec3(1.0, 0.93, 0.62) * clamp(luz * kRaio, 0.0, 1.0));',
    '#endif',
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
    'attribute vec4 q; uniform float p, uS, uCanvasH; uniform vec2 uOff, uRes; uniform vec4 uTipo; varying float vA;',
    'void main(){',
    '  float t = fract(p * (1.0 + floor(q.w * 2.0)) * uTipo.w + q.z);',
    '  vec2 px = q.xy + vec2(sin(6.2831853 * (t + q.w)) * uTipo.x, -t * uTipo.y);',
    '  vec2 s = uOff + px * uS;',
    '  gl_Position = vec4(s.x / uRes.x * 2.0 - 1.0, 1.0 - s.y / uRes.y * 2.0, 0.0, 1.0);',
    '  gl_PointSize = (11.0 + q.w * 17.0) * uTipo.z * uS;',
    '  vA = sin(3.14159265 * t) * (0.65 + 0.35 * sin(6.2831853 * (p * 9.0 + q.w)));',
    '}'
  ].join('\n');
  var FSP = [
    'precision mediump float; varying float vA; uniform vec3 uCor;',
    'void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float g = max(0.0, 1.0 - d);',
    '  float a = (g * g * 0.6 + smoothstep(0.4, 0.1, d)) * vA; gl_FragColor = vec4(uCor * a, a); }'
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
    var fundos = {}, fundo = null, pontos = prog(VSP, FSP);
    function usarFundo(tipo) {
      if (!fundos[tipo]) fundos[tipo] = { pr: prog(VS, (tipo ? '#define ' + tipo + '\n' : '') + FS), u: {} };
      fundo = fundos[tipo].pr;
    }
    var texturas = [null, null, null, null], def = null, W = 1, H = 1, brumaArr = new Float32Array(28);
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
    function trocar(arte, mascara, nova, extra) {
      usarFundo(nova.tipo || '');
      tex(0, arte, false, false); tex(1, mascara, false, false);
      if (nova.brasas) {
        var br = new Float32Array(NB * 4);
        for (var j = 0; j < NB; j++) { var o = nova.brasas[j % nova.brasas.length]; br.set([o[0] + (rnd() - 0.5) * 56, o[1] - rnd() * 40, rnd(), rnd()], j * 4); }
        gl.bindBuffer(gl.ARRAY_BUFFER, brasas); gl.bufferData(gl.ARRAY_BUFFER, br, gl.STATIC_DRAW);
      }
      if (extra) tex(3, extra, false, false);
      else if (texturas[3]) { gl.deleteTexture(texturas[3]); texturas[3] = null; }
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
    var NB = 22, brasas = gl.createBuffer(), UP = {};
    function u(pr, nome) { var U = pr === pontos ? UP : fundos[(def && def.tipo) || ''].u; if (!(nome in U)) U[nome] = gl.getUniformLocation(pr, nome); return U[nome]; }
    var aP = gl.getAttribLocation(pontos, 'q');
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
      var aF = gl.getAttribLocation(fundo, 'a');
      gl.useProgram(fundo); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(aF); gl.vertexAttribPointer(aF, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(u(fundo, 'uArt'), 0); gl.uniform1i(u(fundo, 'uMask'), 1); gl.uniform1i(u(fundo, 'uNoise'), 2);
      if (def.extra) gl.uniform1i(u(fundo, 'uExtra'), 3);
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
      if (def.corLago) gl.uniform3f(u(fundo, 'uCorLago'), def.corLago[0], def.corLago[1], def.corLago[2]);
      gl.uniform1f(u(fundo, 'kAgua'), N.agua); gl.uniform1f(u(fundo, 'kLago'), N.lago);
      gl.uniform1f(u(fundo, 'kRaio'), N.raio); gl.uniform1f(u(fundo, 'kSombra'), N.sombra);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pontos); gl.bindBuffer(gl.ARRAY_BUFFER, parts);
      gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(u(pontos, 'p'), p); gl.uniform1f(u(pontos, 'uS'), s);
      gl.uniform2f(u(pontos, 'uOff'), ox, oy); gl.uniform2f(u(pontos, 'uRes'), w, h);
      gl.uniform4f(u(pontos, 'uTipo'), 22, 150, 1, 1); gl.uniform3f(u(pontos, 'uCor'), 1, 0.95, 0.62);
      gl.drawArrays(gl.POINTS, 0, N.n);
      if (def.brasas) {
        gl.bindBuffer(gl.ARRAY_BUFFER, brasas); gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 0, 0);
        gl.uniform4f(u(pontos, 'uTipo'), 13, 190, 0.5, 4); gl.uniform3f(u(pontos, 'uCor'), 1, 0.62, 0.22);
        gl.drawArrays(gl.POINTS, 0, NB);
      }
      return true;
    }
    return { cv: cv, gl: gl, trocar: trocar, desenhar: desenhar, reduzir: function () { if (escala * 0.66 <= 0.4) return false; escala *= 0.66; return true; } };
  }

  var api = { nivel: cfg.nivel || 'suave', ativo: false, manual: false, render: null, cenas: CENAS };
  var cena = null, cenaW = null, raf = 0, montandoW = null, falhou = false, semArte = {};
  /* cenário com defeito fica com a arte parada; os outros seguem. Só a perda do WebGL desliga tudo */
  function semImagem(w, e) { semArte[w] = 1; if (root.console) console.warn('Fundo vivo: cenário ' + w + ' ficou parado:', (e && e.message) || 'imagem'); }
  function falhaCena(w, e) {
    if (!w || !cena || cena.gl.isContextLost()) return falha(e);
    destruir();   // canvas e contexto novos para o próximo cenário: nada do que falhou sobra
    semImagem(w, e);
  }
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
    } catch (e) { falhaCena(cenaW, e); return false; }
  }
  // sem quadro: contexto perdido desliga tudo; tela sem tamanho só espera a próxima avaliação
  function semQuadro() { if (cena && cena.gl.isContextLost()) falha(); else parar(); }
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
        if (cena && soma / q > 55 && !cena.reduzir()) { semImagem(cenaW, new Error('aparelho lento')); parar(); return; }
        soma = 0; q = 0;
      }
      if (!cena) return parar();
      if (!quadro(t / 1000, q === 0)) semQuadro();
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
      if (!quadro(performance.now() / 1000, true)) return semQuadro();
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
    Promise.all([imagem(url), imagem(def.mascara), def.extra ? imagem(def.extra) : null]).catch(function (e) { if (montandoW === w) montandoW = null; semImagem(w, e); }).then(function (im) {
      if (!im || montandoW !== w) return;
      montandoW = null;
      if (!permitido(bg) || bg.dataset.w !== w) return;
      if (!cena) {
        cena = criar(bg);
        if (!cena) return falha();
        var minha = cena;
        cena.cv.addEventListener('webglcontextlost', function () { if (cena === minha) falha(); });
      }
      try { cena.trocar(im[0], im[1], def, im[2]); } catch (e) { return falhaCena(w, e); }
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

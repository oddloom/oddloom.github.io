/* Rig adaptado do demo do mascote 2D. */
(function(root) {
  'use strict';
  const base = 'assets/santuario/mascote-2d/';
  const url = p => base + p.replace(/^\.\.\//, '');
  function mount(tela, opts) {
    opts = opts || {};
    const g = tela.getContext('2d');
    let parado = false, raf = 0, banhoProgresso = -1, comerAte = 0, spriteAnterior = null, spriteAtual = null, espelhoAnterior = false, espelhoAtual = false, trocouSprite = 0;
    const COMER_MS = 3300;
    const banhoSprites = ['banho-tina-surpresa', 'banho-espuma-chapeu', 'banho-escova-risada', 'banho-toalha', 'banho-limpa-brilho'];
    const comerSprites = ['cd-cheira-tigela', 'cd-mastiga', 'cd-lambe'];
const COLARES = ['colar-ouro-esmeralda','colar-ouro-rubi','colar-ouro-safira','colar-ouro-ametista','colar-jade-idolo','colar-couro-madeira','colar-prata-lua','colar-peitoral-real','nenhum'];
const CENAS = ['casa-arvore','ninho-noturno','templo-tesouro','gruta-cachoeira'];
const FX = ['chapeu-explorador','coroa-flores','laco','oculos','lama-grande','lama-gotas','folha-graveto','capim-gravetos','bola','espuma','moscas','fedor'];
let RIG, IMG = {}, CAIXA = new Map();
const carregar = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(src); i.src = src; });
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// caixa real (alfa > 40) de cada imagem, para encaixar pela largura visível
function caixa(img) {
  if (CAIXA.has(img)) return CAIXA.get(img);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let k = 0; k < c.width; k += 2) if (d[(y * c.width + k) * 4 + 3] > 40) { if (k < x0) x0 = k; if (k > x1) x1 = k; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const r = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; CAIXA.set(img, r); return r;
}
// desenha a parte visível de img com largura w, centro x = cx; ancora: 'centro', 'base' (cy = base) ou 'topo' (cy = topo)
function encaixar(img, cx, cy, w, ancora = 'centro', giro = 0, alfa = 1) {
  const b = caixa(img), s = w / b.w, h = b.h * s;
  g.save(); g.globalAlpha *= alfa; g.translate(cx, cy); g.rotate(giro * Math.PI / 180);
  const oy = ancora === 'base' ? -h : ancora === 'topo' ? 0 : -h / 2;
  g.drawImage(img, b.x, b.y, b.w, b.h, -w / 2, oy, w, h); g.restore();
}

// ---------- estado ----------
const E = { modo: 'idle', sujeira: 0, exprManual: '', poseManual: '', colar: 'colar-ouro-esmeralda', aces: 'nenhum', cena: 'casa-arvore',
  pose: 'sentado', poseAnt: 'sentado', k: 1, espelho: false, expr: 'neutra', pisca: 0, proxPisca: 2,
  pulo: 0, tremor: 0, espuma: 0, olharX: 0, olharY: 0, alvoX: 0, alvoY: 0, sono: 0, espirro: 0, pouso: 0 };
const bola = { x: 700, y: 820, vx: 0, vy: 0, r: opts.raioBola || 34, ativa: false, giro: 0 };
let LIM = [40, 500], festa = 0; // paredes da bola (centro, unidades da tela) e tempo de comemoração após um toque
let fase = { nome: '', t: 0 }, gotas = [], estrelas = [], zs = [], t0 = performance.now(), tAnt = t0, CAB = [270, 600];

// conversão unidade do rig -> tela (540x960). S = escala do personagem.
const S = 0.6, CHAO_Y = 880, CX = 270;
const U = (x, y) => [(x - 416) * S + CX, (y - 786) * S + CHAO_Y];

// geometria de uma pose em unidades do rig
function geo(nome) {
  const P = RIG.poses[nome], e = P.escala, dx = 416 - P.pes[0] * e, dy = 786 - P.pes[1] * e;
  return { nome, P, e, dx, dy, tx: dx + P.toco[0] * e, ty: dy + P.toco[1] * e };
}
function mudarPose(p, dur = 0.28) {
  E.destino = null; // uma troca direta cancela a ponte pendente
  if (p === E.pose) return;
  E.poseAnt = E.pose; E.pose = p; E.k = 0; E.durTrans = dur;
}
// irPara: igual a mudarPose, mas passa pelo quadro-ponte desenhado (RIG.pontes) quando existe
function irPara(p, dur = 0.28) {
  if (p === E.destino) return;
  if (p === E.pose) { E.destino = null; return; }
  const ponte = (RIG.pontes || {})[E.pose + '>' + p];
  if (ponte && RIG.poses[ponte]) { mudarPose(ponte, dur * 0.5); E.destino = p; E.durDestino = dur * 0.6; }
  else mudarPose(p, dur);
}

function desenharCena() {
  const img = IMG['cena-' + E.cena]; const r = Math.max(tela.width / img.width, tela.height / img.height);
  const w = img.width * r, h = img.height * r; g.drawImage(img, (tela.width - w) / 2, (tela.height - h) / 2, w, h);
}

function desenharCorpo(G, alfa, t, espelho) {
  if (alfa <= 0.01) return;
  const P = G.P;
  g.save(); g.globalAlpha = alfa;
  if (espelho) { g.translate(2 * G.tx, 0); g.scale(-1, 1); }
  // cauda: gira em torno da base, por trás do corpo
  if (P.cauda) { // poses de frente (g19) já trazem a cauda desenhada no corpo
    const C = RIG.caudas[P.cauda.arquivo], ci = IMG['cauda-' + P.cauda.arquivo];
    const rapida = E.modo === 'brincar', dorme = E.sono > 0.5;
    const balanco = (rapida ? 14 : dorme ? 3 : 7) * Math.sin(t * (rapida ? 5 : dorme ? 0.8 : 1.7));
    g.save(); g.translate(G.dx + P.cauda.em[0] * G.e, G.dy + P.cauda.em[1] * G.e);
    g.rotate((balanco + (P.cauda.giro || 0)) * Math.PI / 180);
    const ce = P.cauda.escala * G.e; g.scale(ce, ce); g.drawImage(ci, -C.base[0], -C.base[1]); g.restore();
  }
  const im = IMG['corpo-' + G.nome];
  g.drawImage(im, G.dx, G.dy, im.width * G.e, im.height * G.e);
  // sujeira do corpo: posições do corpo sentado, levadas para o toco da pose (só poses de frente)
  if (P.sujeiraNoCorpo !== false) {
    const ref = geo('sentado');
    for (const s of RIG.sujeira[E.sujeira] || []) if (s.onde === 'corpo')
      encaixar(IMG[s.img], G.tx + (s.cx - ref.tx) * G.e, G.ty + (s.cy - ref.ty) * G.e, s.largura * G.e, 'centro', s.giro || 0, 0.92);
  }
  g.restore();
}

function desenharOnca(t) {
  const A = geo(E.poseAnt), B = geo(E.pose), k = suave(0, 1, E.k);
  const resp = Math.sin(t * Math.PI * 2 / (E.sono > 0.5 ? 4 : 2.6));   // respiração (mais lenta dormindo)
  const amassa = Math.sin(clamp(E.k, 0, 1) * Math.PI) * 0.05 + E.pouso * 0.08; // transição/pouso: achata pelos pés
  const sy = 1 + 0.012 * resp - amassa, sx = 1 - 0.004 * resp + amassa * 0.6;
  const pul = E.pulo > 0 ? Math.sin(Math.min(1, E.pulo) * Math.PI) : 0;
  g.save();
  const [fx, fy] = U(416, 786);
  g.translate(fx + pul * 60 * Math.sign(bola.x - CX || 1), fy - pul * 170);
  g.rotate((E.tremor ? Math.sin(t * 70) * 5 * E.tremor : 0) * Math.PI / 180);
  g.scale(S * sx, S * sy); g.translate(-416, -786);
  // sombra
  g.save(); g.globalAlpha = 0.28 * (1 - pul * 0.6); g.fillStyle = '#000';
  g.beginPath(); g.ellipse(416, 786, 210 * (1 - pul * 0.3), 26, 0, 0, Math.PI * 2); g.fill(); g.restore();
  // corpos: o anterior some na segunda metade, o novo entra na primeira (sem "buraco" no meio)
  if (k < 1) desenharCorpo(A, 1 - suave(0.45, 1, k), t, E.espelhoAnt);
  desenharCorpo(B, suave(0, 0.55, k), t, E.espelho);
  // pescoço interpolado entre as poses: a cabeça desliza em vez de pular
  const H = RIG.cabeca, tx = lerp(A.tx, B.tx, k), ty = lerp(A.ty, B.ty, k);
  const larg = lerp(A.P.colarLargura, B.P.colarLargura, k);
  if (E.colar !== 'nenhum') encaixar(IMG[E.colar], tx, ty + 13, larg, 'topo');
  // cabeça
  g.save(); g.translate(tx, ty + H.acimaDoToco);
  g.scale(1 / sx, 1 / sy); // a cabeça não estica com a respiração, só acompanha
  const incl = Math.sin(t * 0.9) * 2.2 * (1 - E.sono) + E.olharX * 6 + lerp(A.P.inclinar, B.P.inclinar, k)
    + E.sono * 8 + Math.sin(E.espirro * Math.PI) * -10;
  g.rotate(incl * Math.PI / 180);
  g.translate(E.olharX * 8, -2 * resp + E.olharY * 10 + E.sono * 14 + Math.sin(E.espirro * Math.PI) * 18);
  g.scale(H.escala, H.escala); g.translate(-H.pescoco[0], -H.pescoco[1]);
  desenharRosto();
  for (const s of RIG.sujeira[E.sujeira] || []) if (s.onde === 'cabeca') encaixar(IMG[s.img], s.cx, s.cy, s.largura, 'centro', s.giro || 0, 0.92);
  const Ac = RIG.acessoriosCabeca[E.aces];
  if (Ac) encaixar(IMG[E.aces], Ac.cx, Ac.base, Ac.largura, 'base', Ac.giro);
  const m = g.getTransform(); CAB = [m.e + 256 * m.a, m.f + 230 * m.d]; // centro da cabeça na tela (moscas, Zzz)
  g.restore();
  // espuma do banho
  if (E.espuma > 0) {
    encaixar(IMG['espuma'], tx, ty - 150, 360, 'centro', 0, Math.min(1, E.espuma));
    encaixar(IMG['espuma'], 330, 620, 260, 'centro', 0, Math.min(1, E.espuma * 1.4 - 0.2));
    encaixar(IMG['espuma'], 520, 700, 220, 'centro', 0, Math.min(1, E.espuma * 1.4 - 0.4));
  }
  g.restore();
}

// rosto = expressão base + camadas de olhar (esq/dir, cima/baixo) misturadas pelo peso + piscar por cima
const OLHAVEL = ['neutra', 'surpresa', 'animada'];
function desenharRosto() {
  const cab = n => IMG['cab-' + n];
  if (E.exprManual) { g.drawImage(cab(E.exprManual), 0, 0); return; }
  g.drawImage(cab(E.expr), 0, 0);
  if (OLHAVEL.includes(E.expr)) {
    // pesos com curva: passa rápido pelo meio, evita "olho duplo"
    const wx = suave(0.15, 0.6, Math.abs(E.olharX)), wy = suave(0.15, 0.6, Math.abs(E.olharY)) * (1 - wx * 0.7);
    if (wx > 0.01) { g.globalAlpha = wx; g.drawImage(cab(E.olharX < 0 ? 'olha-esq' : 'olha-dir'), 0, 0); }
    if (wy > 0.01) { g.globalAlpha = wy; g.drawImage(cab(E.olharY < 0 ? 'olha-cima' : 'olha-baixo'), 0, 0); }
    g.globalAlpha = 1;
  }
  // piscar (só rostos de olho aberto); dormindo: meio-fechada -> fechada pelo sono
  const aberto = !['fechada', 'meio-fechada', 'riso', 'espirro', 'cheirando', 'desanimada', 'pre-espirro', 'espirro-atchim'].includes(E.expr);
  if (E.sono > 0.05) { g.globalAlpha = suave(0, 0.5, E.sono); g.drawImage(cab('meio-fechada'), 0, 0); g.globalAlpha = suave(0.5, 1, E.sono); g.drawImage(cab('fechada'), 0, 0); g.globalAlpha = 1; }
  else if (aberto && E.pisca > 0) g.drawImage(cab(E.pisca > 0.06 && E.pisca < 0.15 ? 'fechada' : 'meio-fechada'), 0, 0);
}

function moscasEFedor(t) {
  if (E.sujeira < 2) return;
  const [hx, hy] = CAB;
  g.save(); g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 2);
  encaixar(IMG['fedor'], hx + 110, hy + 220 - 20 * Math.sin(t), 120); g.restore();
  for (let i = 0; i < 3; i++) { // moscas em órbita: recorta 1 mosca do sprite e gira em volta da cabeça
    const a = t * (1.6 + i * 0.4) + i * 2.1, x = hx + Math.cos(a) * (150 + i * 12), y = hy + Math.sin(a * 1.3) * 70 - 40;
    const m = IMG['moscas'], b = caixa(m); const q = b.w * 0.36;
    g.drawImage(m, b.x + b.w * 0.05, b.y + b.h * 0.05, q, q, x - 14, y - 14 + Math.sin(t * 30 + i) * 2, 28, 28);
  }
}
function zzz(dt) {
  if (E.sono > 0.8 && Math.random() < dt * 0.9) zs.push({ x: CAB[0] + 60, y: CAB[1] - 40, v: 2.2 });
  for (const z of zs) { z.v -= dt; z.y -= 30 * dt; z.x += Math.sin(z.v * 3) * 12 * dt; }
  zs = zs.filter(z => z.v > 0);
  g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#3a2a55'; g.lineWidth = 5; g.font = 'bold 34px system-ui';
  for (const z of zs) { g.globalAlpha = Math.min(1, z.v); g.strokeText('z', z.x, z.y); g.fillText('z', z.x, z.y); }
  g.restore();
}

function desenharBola() {
  if (!bola.ativa) return;
  g.save(); g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath();
  g.ellipse(bola.x, CHAO_Y, bola.r * (0.6 + 0.4 * (bola.y / CHAO_Y)), 8, 0, 0, Math.PI * 2); g.fill(); g.restore();
  g.save(); g.translate(bola.x, bola.y - bola.r); g.rotate(bola.giro);
  const b = caixa(IMG['bola']); g.drawImage(IMG['bola'], b.x, b.y, b.w, b.h, -bola.r, -bola.r, bola.r * 2, bola.r * 2); g.restore();
}

function particulas(dt) {
  for (const p of gotas) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.v -= dt; }
  gotas = gotas.filter(p => p.v > 0);
  g.fillStyle = '#bfe9ff'; for (const p of gotas) { g.globalAlpha = Math.min(1, p.v * 2); g.beginPath(); g.ellipse(p.x, p.y, 5, 7, 0, 0, 7); g.fill(); }
  for (const s of estrelas) s.v -= dt; estrelas = estrelas.filter(s => s.v > 0);
  for (const s of estrelas) { // brilho de "limpinha"
    const k = Math.sin(Math.min(1, s.v) * Math.PI); g.globalAlpha = k; g.fillStyle = '#fff6c8';
    g.save(); g.translate(s.x, s.y); g.rotate(s.v * 3); g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 16 * k; g.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } g.fill(); g.restore();
  }
  g.globalAlpha = 1;
}

// ---------- comportamento ----------
function iniciarModo(m) {
  E.modo = m; fase = { nome: '', t: 0 }; E.pulo = 0; E.tremor = 0; E.espuma = 0; E.sono = 0; E.espelho = false;
  mudarPose(E.poseManual || 'sentado');
  bola.ativa = m === 'brincar'; if (bola.ativa) Object.assign(bola, { x: LIM[1] - 10, y: 600, vx: -260, vy: -200 });

}
function definirSujeira(n) { E.sujeira = Math.max(0, Math.min(2, n | 0)); }

// expressão de cada nível de sujeira: alterna entre as caras da lista a cada ~2,4 s
function exprSujeira(t) {
  const L = RIG.expressoesPorSujeira[E.sujeira] || ['neutra'];
  return L[Math.floor(t / 2.4) % L.length];
}

function atualizar(t, dt) {
  E.proxPisca -= dt; if (E.proxPisca <= 0) { E.pisca = 0.2; E.proxPisca = 2 + Math.random() * 3; }
  if (E.pisca > 0) E.pisca = Math.max(0, E.pisca - dt);
  if (E.k < 1) { E.k = Math.min(1, E.k + dt / (E.durTrans || 0.28)); if (E.k >= 1) E.espelhoAnt = E.espelho; }
  else if (E.destino) { const d = E.destino; E.destino = null; mudarPose(d, E.durDestino || 0.2); } // sai do quadro-ponte
  E.pouso = Math.max(0, E.pouso - dt * 4);
  fase.t += dt;
  E.alvoX = 0; E.alvoY = 0;
  if (E.modo === 'idle') idle(t, dt);
  if (E.modo === 'brincar') brincar(dt);
  if (E.modo === 'descanso') descanso(dt);
  if (E.modo === 'banho') banho(dt);
  // olhar amortecido: segue o alvo com suavidade (≈ 0,12 s)
  const a = 1 - Math.exp(-dt * 9);
  E.olharX += (E.alvoX - E.olharX) * a; E.olharY += (E.alvoY - E.olharY) * a;
}

function idle(t, dt) {
  E.expr = exprSujeira(t);
  // espirro em 4 quadros (prepara, atchim com tranco, atordoada, funga) dentro da janela de 2,4 s
  if (E.expr === 'espirro' && RIG.sequenciaEspirro) {
    let u = t % 2.4; E.espirro = 0;
    for (const [nome, d] of RIG.sequenciaEspirro) { if (u < d) { E.expr = nome; if (nome === 'espirro-atchim') E.espirro = u / d; break; } u -= d; }
    if (u >= 0 && E.expr === 'espirro') E.expr = 'fungando';
  } else E.espirro = 0;
  if (E.sujeira === 0) { // olha em volta de vez em quando
    const o = Math.sin(t * 0.35), v = Math.sin(t * 0.23 + 1);
    E.alvoX = o > 0.8 ? 0.9 : o < -0.8 ? -0.9 : 0; E.alvoY = v > 0.85 ? -0.8 : v < -0.9 ? 0.7 : 0;
  } else if (E.sujeira === 2) E.alvoY = 0.25; // cabeça baixa
}

function brincar(dt) {
  if (bola.ativa) {
    bola.vy += 1300 * dt; bola.x += bola.vx * dt; bola.y += bola.vy * dt; bola.giro += bola.vx * dt / bola.r;
    if (bola.y > CHAO_Y) { bola.y = CHAO_Y; bola.vy *= -0.55; bola.vx *= 0.92; if (Math.abs(bola.vy) < 60) bola.vy = 0; }
    if (bola.x < LIM[0] || bola.x > LIM[1]) { bola.vx *= -0.8; bola.x = clamp(bola.x, LIM[0], LIM[1]); }
    if (bola.y < 140 + bola.r && bola.vy < 0) { bola.y = 140 + bola.r; bola.vy *= -0.4; } // teto
    if (bola.y >= CHAO_Y) bola.vx *= 0.985;
  }
  festa = Math.max(0, festa - dt);
  // olhos e cabeça seguem a bola o tempo todo (horizontal e vertical)
  const dxb = bola.x - CX, dyb = (bola.y - bola.r) - CAB[1];
  E.alvoX = clamp(dxb / 170, -1, 1); E.alvoY = clamp(dyb / 220, -1, 1);
  const lenta = Math.abs(bola.vx) < 40 && bola.vy === 0;
  if (fase.nome === '') {
    irPara('sentado'); E.expr = festa > 0 ? 'riso' : Math.abs(bola.vy) > 500 ? 'surpresa' : Math.abs(dxb) < 150 ? 'animada' : 'neutra';
    if (lenta && fase.t > 0.6) fase = { nome: 'agacha', t: 0 };
  } else if (fase.nome === 'agacha') {
    if (fase.t < 0.45) mudarPose('agachado', 0.22); else mudarPose('impulso', 0.16); // quadro-ponte: comprime antes do salto
    E.expr = 'animada';
    if (fase.t > 0.8) { fase = { nome: 'pulo', t: 0 }; mudarPose('pulo', 0.12); }
  } else if (fase.nome === 'pulo') {
    E.expr = 'animada'; E.pulo = fase.t / 0.55;
    if (fase.t > 0.55) { E.pulo = 0; E.pouso = 1; fase = { nome: 'pousa', t: 0 }; mudarPose('pouso', 0.08); }
  } else if (fase.nome === 'pousa') { // quadro-ponte: aterrissa de frente antes da patada
    E.expr = 'surpresa';
    if (fase.t > 0.2) { E.espelho = dxb > 0; fase = { nome: 'patada', t: 0 }; mudarPose('pata', 0.12); }
  } else if (fase.nome === 'patada') {
    E.expr = 'riso';
    if (fase.t > 0.12 && bola.vy === 0) { bola.vx = (dxb < 0 ? 1 : -1) * (300 + Math.random() * 120); bola.vy = -700; } // patada
    if (fase.t > 0.45) { fase = { nome: 'comemora', t: 0 }; E.espelho = false; irPara('sentado', 0.36); }
  } else if (fase.nome === 'comemora') {
    E.expr = 'riso'; if (fase.t > 0.6) fase = { nome: '', t: 0 };
  }
}

// deitar, cochilar com Zzz, acordar, se espreguiçar em pé e sentar de novo
function descanso(dt) {
  const T = fase.t;
  E.expr = T < 1 ? 'neutra' : 'neutra';
  if (T < 0.9) irPara('sentado');
  else if (T < 8.2) irPara('deitado-frente', 0.8);   // passa por 'abaixando'
  else if (T < 10) irPara('em-pe-frente', 0.6);     // passa por 'levantando'
  else irPara('sentado', 0.55);
  const alvoSono = T > 2 && T < 7.4 ? 1 : 0;
  E.sono += (alvoSono - E.sono) * (1 - Math.exp(-dt * (alvoSono ? 1.2 : 4)));
  if (T > 7.4 && T < 8.2) E.expr = 'surpresa';      // acorda
  if (T > 8.2 && T < 10) { E.expr = 'animada'; E.alvoX = -0.6; }
  if (T > 11.5) { E.sono = 0; iniciarModo('idle'); }
}

function banho(dt) {
  irPara('sentado');
  if (fase.nome === '') fase = { nome: 'espuma', t: 0 };
  if (fase.nome === 'espuma') {
    E.espuma = Math.min(1.3, fase.t / 1.2); E.expr = fase.t < 0.8 ? 'surpresa' : 'fechada';
    if (fase.t > 2.4) { fase = { nome: 'sacode', t: 0 }; definirSujeira(0); }
  } else if (fase.nome === 'sacode') {
    E.espuma = Math.max(0, 1 - fase.t * 2); E.tremor = 1; E.expr = 'fechada';
    for (let i = 0; i < 4; i++) gotas.push({ x: CX + (Math.random() - 0.5) * 200, y: 600 + Math.random() * 200, vx: (Math.random() - 0.5) * 700, vy: -300 - Math.random() * 300, v: 0.9 });
    if (fase.t > 1.1) { E.tremor = 0; fase = { nome: 'brilha', t: 0 }; for (let i = 0; i < 10; i++) estrelas.push({ x: CX + (Math.random() - 0.5) * 320, y: 560 + Math.random() * 320, v: 0.8 + Math.random() * 0.7 }); }
  } else if (fase.nome === 'brilha') {
    E.expr = 'riso'; if (fase.t > 1.6) iniciarModo('idle');
  }
}


    let ultima = performance.now(), proximoDescanso = ultima + 30000;
    function frame(now) {
      if (parado || !tela.isConnected) return;
      const t = (now - t0) / 1000, dt = Math.min(.05, (now - ultima) / 1000); ultima = now;
      if (E.modo === 'idle' && banhoProgresso < 0 && now > comerAte && now > proximoDescanso) { iniciarModo('descanso'); proximoDescanso = now + 60000; }
      atualizar(t, dt);
      g.clearRect(0, 0, tela.width, tela.height);
      // cenas híbridas: rig -> crossfade para o sprite inteiro -> volta ao rig (pés do sprite em y=495)
      let nome = null, espelhar = false, mastiga = false;
      if (banhoProgresso >= 0) {
        if (banhoProgresso < .1) { E.exprManual = 'fechada'; E.espuma = Math.max(E.espuma, .9); }
        else nome = banhoSprites[Math.min(banhoSprites.length - 1, Math.floor((banhoProgresso - .1) / .9 * banhoSprites.length))];
      } else if (comerAte > now) {
        const e = COMER_MS - (comerAte - now);
        if (e < 450) E.exprManual = e < 220 ? 'olha-baixo' : 'cheirando';
        else if (e < 1250) { nome = 'cd-cheira-tigela'; espelhar = true; }
        else if (e < 2650) { nome = 'cd-mastiga'; mastiga = true; }
        else nome = 'cd-lambe';
        if (comerAte - now < 60) { E.exprManual = 'riso'; setTimeout(() => { if (E.exprManual === 'riso') E.exprManual = ''; }, 900); }
        else if (e >= 450) E.exprManual = '';
      }
      const sprite = nome ? IMG['sprite-' + nome] : null;
      if (sprite !== spriteAtual) { spriteAnterior = spriteAtual; espelhoAnterior = espelhoAtual; spriteAtual = sprite; trocouSprite = now; }
      espelhoAtual = espelhar;
      const k = Math.min(1, (now - trocouSprite) / 180);
      const desenharSprite = (img, a, esp, bob) => {
        if (!img || a <= 0) return;
        const s = .9, sy = bob ? 1 + .02 * Math.sin(t * 9) : 1, dy = bob ? 4 * Math.sin(t * 9) : 0;
        g.save(); g.globalAlpha = a; g.translate(270, 880 + dy); g.scale(esp ? -s : s, s * sy); g.drawImage(img, -256, -495); g.restore();
      };
      const rigAlfa = sprite ? 1 - k : (spriteAnterior ? k : 1);
      if (rigAlfa > 0) { g.save(); g.globalAlpha = rigAlfa; desenharOnca(t); moscasEFedor(t); zzz(dt); if (!opts.bolaExterna) desenharBola(); particulas(dt); g.restore(); }
      if (k < 1) desenharSprite(spriteAnterior, 1 - k, espelhoAnterior, false);
      desenharSprite(sprite, sprite ? (spriteAnterior ? 1 : k) : 0, espelhar, mastiga);
      if (k >= 1) spriteAnterior = null;
      raf = requestAnimationFrame(frame);
    }
    async function iniciar() {
      RIG = await (await fetch(base + '09-demo/rig-onca.json')).json();
      const tarefas = [], add = (k, p) => tarefas.push(carregar(url(p)).then(i => IMG[k] = i));
      for (const [p, P] of Object.entries(RIG.poses)) add('corpo-' + p, P.corpo);
      for (const [c, C] of Object.entries(RIG.caudas)) add('cauda-' + c, C.arquivo);
      for (const c of RIG.cabecas) add('cab-' + c, '../07-rig-onca/cabeca/cabeca-' + c + '.webp');
      add('colar-ouro-esmeralda', '../03-colares/colar-ouro-esmeralda.webp');
      for (const f of FX) add(f, '../08-acessorios-fx/ac-' + f + '.webp');
      for (const f of banhoSprites) add('sprite-' + f, '../02-sprites-onca/banho/' + f + '.webp');
      for (const f of comerSprites) add('sprite-' + f, '../02-sprites-onca/comer-dormir/' + f + '.webp');
      await Promise.all(tarefas);
      if (parado || !tela.isConnected) return;
      definirSujeira(opts.sujeira || 0); iniciarModo(opts.modo || 'idle');
      ultima = performance.now(); raf = requestAnimationFrame(frame);
    }
    iniciar().catch(e => { console.error('Rig do Santuário:', e); tela.dataset.erro = '1'; });
    return {
      stop() { parado = true; cancelAnimationFrame(raf); },
      modo(m) { if (RIG) iniciarModo(m); },
      sujeira(n) { definirSujeira(n); },
      banho(p) { banhoProgresso = Math.max(0, Math.min(1, p)); },
      comer() { banhoProgresso = -1; comerAte = performance.now() + COMER_MS; },
      reagir(nome, ms) { E.exprManual = nome; setTimeout(() => { E.exprManual = ''; }, ms || 900); },
      bola(x, y) { bola.x = clamp(x * 540, 40, 500); bola.y = clamp(y * 960, 50, 880); bola.vx = bola.vy = 0; },
      // paredes visíveis da bola em fração da largura da tela (a cena cheia corta as laterais em telas estreitas)
      limites(x0, x1) { LIM = [clamp(x0 * 540 + bola.r, 40, 270), clamp(x1 * 540 - bola.r, 270, 500)]; bola.x = clamp(bola.x, LIM[0], LIM[1]); },
      // toque do jogador (fração da tela): acertou a bola? então ela sobe e a onça comemora
      toque(x, y) {
        if (!bola.ativa || E.modo !== 'brincar') return false;
        const tx = x * 540, ty = y * 960, cy = bola.y - bola.r;
        if (Math.hypot(tx - bola.x, ty - cy) > bola.r * 1.9) return false;
        bola.vy = -(950 + Math.random() * 150);
        bola.vx = clamp((bola.x - tx) / bola.r, -1.2, 1.2) * 320 + (Math.random() - 0.5) * 140;
        festa = 0.7; E.pouso = Math.max(E.pouso, 0.6);
        return true;
      },
      bolaPos() { return { x: bola.x / 540, y: (bola.y - bola.r) / 960 }; }, // centro da bola (fração da tela), para testes
      comemorar() { if (E.modo === 'brincar') { festa = 2; fase = { nome: 'pulo', t: 0 }; mudarPose('pulo', 0.12); } }
    };
  }
  root.LRSantuarioRig = { mount };
})(window);

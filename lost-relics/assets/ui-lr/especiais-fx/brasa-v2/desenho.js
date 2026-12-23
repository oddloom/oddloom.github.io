// Pacote FX-Brasa-v2 (Design): cópia fiel de Motor/impactos.mjs em script comum. Trocar o efeito = trocar esta pasta.
(function (root) {
'use strict';
// Funções de desenho puras. Coordenadas em pixels no centro de cada casa.
// Não disparam regra de jogo: alvos, tempos e trajetos vêm do motor.
function desenhar(ctx, atlas, imagens, evento) {
  const {par, ms, casa, alvos, origem, queda = false} = evento;
  const row = atlas.rows[par];
  if (!row || queda || ms >= 1500) return;
  const t = Math.floor(ms * atlas.fps / 1000);
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'source-over';
    for (const {x,y,tempoMs} of alvos) {
      const n = t - Math.ceil(tempoMs * atlas.fps / 1000 - 1e-7);
      if (!(n >= 0 && n < atlas.frames)) continue;
      const u = (row.row % atlas.stripsPerRow * atlas.frames + n) * atlas.size;
      const v = Math.floor(row.row / atlas.stripsPerRow) * atlas.size;
      ctx.drawImage(imagens.impactos,u,v,atlas.size,atlas.size,x-casa/2,y-casa/2,casa,casa);
    }
    if (par !== 'v7_dinamite' || !origem) return;
    const a=atlas.urn, n=t+a.charge;
    if (n<0 || n>=a.frames) return;
    ctx.beginPath();
    for (const {x,y} of alvos) ctx.rect(x-casa/2,y-casa/2,casa,casa);
    ctx.clip();
    ctx.drawImage(imagens.urna,n%a.columns*a.size,Math.floor(n/a.columns)*a.size,a.size,a.size,
      origem.x-casa*1.5,origem.y-casa*1.5,casa*3,casa*3);
  } finally {ctx.restore();}
}

// Voo do Escaravelho. evento: {par, de:{x,y}, para:{x,y}, q (0..1 do voo), casa, lado (+1/-1)}
// O motor decide origem, alvo e duração; aqui só se desenha.
function desenharVoo(ctx, atlas, imagens, evento) {
  const {par, de, para, q, casa, lado = 1} = evento;
  const st = atlas.voo && atlas.voo.estilos[par];
  if (!st || !(q >= 0 && q <= 1)) return;
  const dx = para.x-de.x, dy = para.y-de.y, l = Math.max(1, Math.hypot(dx,dy));
  const pos = u => {
    if (st.estilo === 'urna') {
      const h = Math.min(st.arcoMax*casa, l*Math.abs(st.arco)) * Math.sin(Math.PI*u);
      return [de.x+dx*u, de.y+dy*u-h];
    }
    const a = lado*Math.min(.77*casa, l*st.arco)*Math.sin(Math.PI*u);
    return [de.x+dx*u-dy/l*a, de.y+dy*u+dx/l*a];
  };
  const traço = (desloc) => {
    const n = 14;
    for (let k = 0; k < st.cores.length; k++) {
      ctx.strokeStyle = st.cores[k]; ctx.lineCap = 'round';
      for (let j = 0; j < n; j++) {
        const u0 = Math.max(0, q-st.rastro*(1-j/n)), u1 = Math.max(0, q-st.rastro*(1-(j+1)/n));
        const [x0,y0] = pos(u0), [x1,y1] = pos(u1);
        ctx.lineWidth = Math.max(1, st.larguras[k]*casa*(.08+.92*(j+1)/n));
        ctx.beginPath(); ctx.moveTo(x0+desloc[0],y0+desloc[1]); ctx.lineTo(x1+desloc[0],y1+desloc[1]); ctx.stroke();
      }
    }
  };
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'source-over';
    const ux = dx/l, uy = dy/l, nx = -uy, ny = ux;
    if (st.estilo === 'flecha') {
      for (const s of [-1,1]) traço([nx*s*st.paralelas*casa, ny*s*st.paralelas*casa]);
    } else traço([0,0]);
    const [x,y] = pos(q), [rx,ry] = pos(Math.min(1,q+.01));
    const ang = Math.atan2(ry-y, rx-x) + Math.PI/2; // sprite aponta para cima
    const v = atlas.voo, fr = Math.floor(q*32/(2*Math.PI)*v.frames) % v.frames;
    const spr = (linha, cx, cy, tam, gira) => {
      const s = tam*casa*v.escala;
      ctx.save(); ctx.translate(cx,cy); if (gira) ctx.rotate(ang);
      ctx.drawImage(imagens.voo, fr*v.size, v.linhas[linha]*v.size, v.size, v.size, -s/2, -s/2, s, s);
      ctx.restore();
    };
    // arte v4 (18/12): a carga é o sprite novo inteiro (urna A pendurada; pedra preta da flecha sob o besouro)
    const cg = imagens['carga:' + st.estilo];
    const inteiro = (im, cx, cy, tam, gira) => { const s = tam*casa*v.escala; ctx.save(); ctx.translate(cx,cy); if (gira) ctx.rotate(ang); ctx.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, -s/2, -s/2, s, s); ctx.restore(); };
    if (cg && st.estilo === 'urna') inteiro(cg, x, y+st.cargaDy*casa, st.cargaTamanho*.8, false);
    else if (st.carga) spr(st.carga, x, y+st.cargaDy*casa, st.cargaTamanho, false);
    if (cg && st.estilo === 'flecha') { inteiro(cg, x, y, st.tamanho*.95, true); spr('besouro', x, y, st.tamanho*.62, true); }
    else spr(st.sprite, x, y, st.tamanho, true);
  } finally {ctx.restore();}
}
const desenho = { desenhar, desenharVoo };
if (typeof module !== 'undefined' && module.exports) module.exports = desenho;
root.LRPacoteEspeciais = desenho;
})(globalThis);

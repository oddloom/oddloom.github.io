// Player da serpente emplumada (booster da coluna). Canvas 2D, sem dependências.
// Uso:
//   const fx = await SerpenteFX.load('fx/serpente/');          // pasta com serpente.json e quadros/
//   fx.play({ col, boardX, boardY, cellSize,                   // posição do tabuleiro na tela (px)
//             gemImage: row => img,                           // imagem da joia daquela linha
//             onHideGem: row => {}, onEaten: row => {},       // tira a joia da grade / conta a meta
//             onShake: (px, dur) => {}, onRefill: () => {}, onDone: () => {} });
//   // no loop de desenho, DEPOIS de desenhar o tabuleiro:
//   fx.draw(ctx, performance.now());
(function (g) {
  const ease = q => q * q * q;
  async function load(base) {
    const J = await (await fetch(base + 'serpente.json')).json();
    const frames = await Promise.all(Array.from({ length: J.quadros }, (_, i) => new Promise((ok, err) => {
      const im = new Image(); im.onload = () => ok(im); im.onerror = err;
      im.src = base + J.arquivo.replace('%03d', String(i).padStart(3, '0'));
    })));
    let run = null;
    function play(o) {
      const rows = Math.max(J.linhas_tabuleiro, o.rows || J.linhas_tabuleiro);
      const linhas = J.joias.linhas.slice();
      const tremores = J.tremor_tela.slice();
      for (let r = J.linhas_tabuleiro; r < rows; r++) {
        // Opção A: a boca fecha em 0.872 s; puxa a 8ª joia junto com a 7ª enquanto a boca ainda está aberta (0.78-0.86 s)
        linhas.push({ linha: r, sumir_da_grade: 0.78, engolida: 0.86 });
      }
      run = Object.assign({ t0: performance.now(), fired: {}, linhas, tremores }, o);
    }
    function fire(key, fn) { if (!run.fired[key]) { run.fired[key] = 1; fn && fn(); } }
    function draw(ctx, now) {
      if (!run) return;
      const t = (now - run.t0) / 1000, cs = run.cellSize, k = cs / J.tamanho_casa_px_na_arte;
      const cx = run.boardX + (run.col + 0.5) * cs;
      // eventos
      for (const L of run.linhas) {
        if (t >= L.sumir_da_grade) fire('h' + L.linha, () => run.onHideGem && run.onHideGem(L.linha));
        if (t >= L.engolida) fire('e' + L.linha, () => run.onEaten && run.onEaten(L.linha));
      }
      for (const s of run.tremores) if (t >= s.inicio) fire('s' + s.inicio, () => run.onShake && run.onShake(s.px * k, s.dur));
      if (J.reabastecer_coluna != null && t >= J.reabastecer_coluna) fire('r', run.onRefill);
      const fi = Math.min(J.quadros - 1, Math.floor(t * J.fps));
      // joias sendo sugadas (por trás da cabeça): da casa até a boca, esticando e encolhendo
      const mouthY = run.boardY + J.boca_y_por_quadro_em_casas_do_topo_do_tabuleiro[fi] * cs;
      for (const L of run.linhas) {
        if (t < L.sumir_da_grade || t >= L.engolida + 0.09) continue;
        const img = run.gemImage && run.gemImage(L.linha); if (!img) continue;
        const gy = run.boardY + (L.linha + 0.5) * cs;
        let y, sx, sy, a = 1;
        if (t < L.engolida) {
          const q = ease(Math.min(1, (t - L.sumir_da_grade) / 0.16));
          y = Math.max(gy + (mouthY - gy) * q * 0.55, mouthY + cs * (0.42 * (1 - q) + 0.06));
          sx = 0.84 * (1 - 0.5 * q); sy = 0.84 * (1 - 0.4 * q);
        } else {
          const q = ease((t - L.engolida) / 0.09);
          y = mouthY + 4 * k; sx = 0.42 * (1 - 0.9 * q); sy = 0.5 * (1 - 0.9 * q); a = 1 - 0.4 * q;
        }
        ctx.save(); ctx.globalAlpha = a;
        ctx.drawImage(img, cx - sx * cs / 2, y - sy * cs / 2, sx * cs, sy * cs); ctx.restore();
      }
      // quadro pronto da serpente
      const im = frames[fi], w = im.width * k, h = im.height * k;
      ctx.drawImage(im, cx - w / 2, run.boardY - J.ancora.y_topo_em_casas_acima_do_tabuleiro * cs, w, h);
      if (t >= J.duracao) { const d = run.onDone; run = null; d && d(); }
    }
    return { json: J, play, draw, get playing() { return !!run; } };
  }
  g.SerpenteFX = { load };
})(typeof window !== 'undefined' ? window : globalThis);

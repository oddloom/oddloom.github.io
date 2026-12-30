/* Sons curtos da luta, gerados no aparelho (sem arquivo de audio e sem biblioteca). */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, ligado = true, tocados = 0;
  // o navegador so libera audio depois de um toque
  function acordar() {
    if (!ligado || !AC) return null;
    try { ctx = ctx || new AC(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; }
    return ctx;
  }
  function tom(quando, de, para, dura, vol, tipo) {
    const t = ctx.currentTime + quando, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo || 'triangle'; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, para), t + dura);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dura);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dura + .02);
  }
  function chiado(quando, dura, vol, freq) {
    const n = Math.ceil(ctx.sampleRate * dura), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + quando);
  }
  const SONS = {
    dados(a) { [0, .09, .2, .33].forEach((q, i) => chiado(a + q, .04, .5, 1500 + i * 350)); },
    raspao(a) { chiado(a, .08, .4, 900); },
    acerto(a) { tom(a, 190, 70, .14, .32); chiado(a, .07, .5, 700); },
    forte(a) { tom(a, 220, 55, .2, .42); chiado(a, .11, .75, 600); },
    critico(a) { tom(a, 260, 40, .34, .5); chiado(a, .18, .9, 480); tom(a + .06, 660, 990, .2, .14, 'square'); tom(a + .16, 990, 1320, .22, .12, 'square'); },
    erro(a) { chiado(a, .16, .22, 2600); tom(a + .05, 330, 210, .16, .08, 'sine'); },
    cura(a) { tom(a, 520, 660, .14, .16, 'sine'); tom(a + .11, 780, 1040, .2, .15, 'sine'); },
    defesa(a) { tom(a, 420, 380, .12, .16, 'square'); chiado(a, .05, .3, 2000); },
    caiu(a) { tom(a, 300, 60, .42, .28); },
    vitoria(a) { [523, 659, 784, 1047].forEach((f, i) => tom(a + i * .11, f, f, .22, .16)); },
    derrota(a) { [392, 330, 262].forEach((f, i) => tom(a + i * .16, f, f * .97, .28, .15)); }
  };
  window.ArenaSom = {
    acordar,
    ligar(v) { ligado = !!v; if (!ligado && ctx) ctx.suspend(); },
    tocar(nome, atraso) { if (!ligado || !SONS[nome] || !acordar()) return; tocados++; try { SONS[nome](atraso || 0); } catch (e) { /* sem audio, o jogo segue */ } },
    tocados: () => tocados
  };
})();

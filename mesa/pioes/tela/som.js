/* Sons gerados no aparelho (Web Audio), sem arquivo. Mesmos nomes de funções da v1.1.
   Zumbido: sobe e desce com o Giro e falha quando o pião perde giro.
   Limite: no máximo 10 sons ao mesmo tempo; o mesmo som não repete em menos de 30 ms.
   Volume geral baixo com compressor, para não estourar. Pausa ao sair da aba. */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext, S = PiaoSave.s;
  const MAX_VOZES = 10, VOL_GERAL = 0.5, INTERVALO_MIN = 0.03, VIBRA_MIN = 25, VIBRA_MAX = 60;
  let ctx, saida, zum, ruido, vozes = 0, ultimo = {}, giroAnt = null, tocados = {};

  function acordar() {
    if (!S.som || !AC || (typeof document !== 'undefined' && document.hidden)) return null;
    try {
      if (!ctx) {
        ctx = new AC(); const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
        saida = ctx.createGain(); saida.gain.value = VOL_GERAL; saida.connect(comp); setTimeout(chia);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
    return ctx;
  }
  // variação leve de tom: nunca soa exatamente igual duas vezes
  const var4 = () => 1 + (Math.random() * 2 - 1) * 0.04;
  function tom(em, de, para, dura, vol, tipo) {
    const q = ctx.currentTime + em, o = ctx.createOscillator(), g = ctx.createGain(), v = var4();
    o.type = tipo || 'triangle';
    o.frequency.setValueAtTime(de * v, q); o.frequency.exponentialRampToValueAtTime(Math.max(30, para * v), q + dura);
    g.gain.setValueAtTime(vol, q); g.gain.exponentialRampToValueAtTime(.001, q + dura);
    o.connect(g).connect(saida); o.start(q); o.stop(q + dura + .02);
  }
  const chia = () => { ruido = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };
  function chiado(em, dura, vol, f) {
    if (!ruido) chia();
    const q = ctx.currentTime + em, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido; b.type = 'bandpass'; b.frequency.value = f * var4();
    g.gain.setValueAtTime(vol, q); g.gain.exponentialRampToValueAtTime(.001, q + dura);
    s.connect(b).connect(g).connect(saida); s.start(q); s.stop(q + dura);
  }
  // batidas: leve = estalo curto e agudo; média = corpo médio; forte = pancada grave com ruído
  const SONS = {
    toque() { tom(0, 520, 480, .05, .1); }, lancou() { chiado(0, .3, .4, 1400); tom(0, 160, 520, .3, .2); }, investida() { chiado(0, .18, .3, 900); tom(0, 240, 420, .14, .1); },
    leve() { tom(0, 900, 500, .07, .2, 'square'); chiado(0, .05, .3, 2400); },
    media() { tom(0, 470, 190, .13, .34); chiado(0, .08, .4, 1100); },
    forte() { tom(0, 320, 70, .2, .45); chiado(0, .12, .7, 1500); tom(0, 1300, 700, .12, .14, 'square'); },
    ricochete() { tom(0, 500, 1300, .14, .22); tom(.05, 800, 1700, .12, .12); }, borda() { tom(0, 210, 120, .08, .16); }, defesa() { tom(0, 380, 460, .1, .12, 'square'); },
    perfeita() { tom(0, 880, 880, .3, .22, 'sine'); tom(.04, 1320, 1320, .35, .2, 'sine'); chiado(0, .06, .5, 3000); },
    racha() { [0, .04, .09].forEach((q, i) => chiado(q, .06, .8, 2600 - i * 700)); tom(0, 180, 50, .25, .4); },
    tonto() { [0, .07, .14].forEach((q, i) => tom(q, 1250 - i * 230, 1500 - i * 230, .13, .2, 'sine')); }, duvida() { tom(0, 420, 640, .16, .12, 'sine'); },
    errou() { chiado(0, .14, .15, 600); }, saiu() { tom(0, 700, 90, .5, .3); }, parou() { tom(0, 220, 60, .7, .25); chiado(.3, .2, .3, 500); },
    quebrou() { [0, .05, .11, .18].forEach((q, i) => chiado(q, .1, .9, 3000 - i * 600)); tom(0, 260, 40, .4, .5); },
    vitoria() { [523, 659, 784, 1047].forEach((f, i) => tom(i * .11, f, f, .24, .18)); }, derrota() { [392, 330, 262].forEach((f, i) => tom(i * .16, f, f * .97, .28, .16)); }
  };

  // zumbido: frequência segue o Giro; quando o giro cai, a 'falha' corta o som em pedaços
  function parar() { if (zum) { clearInterval(zum.falha); zum.g.gain.value = 0; zum.giro = -1; } }
  function zumbe(giro) { // giro 0 a 110; 0 cala. Só mexe no som quando o Giro muda
    giro = Math.ceil(giro);
    const caindo = giroAnt !== null && giro < giroAnt; giroAnt = giro;
    if (zum && S.som && ctx && zum.giro === giro && zum.caindo === caindo) return;
    if (!S.som || !ctx) { parar(); return; }
    if (!zum) {
      zum = { o: ctx.createOscillator(), g: ctx.createGain(), alvo: 0 }; zum.o.type = 'triangle'; zum.g.gain.value = 0;
      zum.o.connect(zum.g).connect(saida); zum.o.start();
      zum.falha = setInterval(() => { // falha: com giro baixo e caindo, o zumbido some e volta aos trancos
        if (!zum || !ctx) return;
        const falhando = zum.caindo && zum.giro > 0 && zum.giro < 30 && Math.random() < .6;
        zum.g.gain.setTargetAtTime(falhando ? .002 : zum.alvo, ctx.currentTime, .02);
      }, 90);
    }
    zum.giro = giro; zum.caindo = caindo; zum.alvo = giro > 0 ? .035 : 0;
    zum.o.frequency.setTargetAtTime(60 + giro * 1.3, ctx.currentTime, .08);
    zum.g.gain.setTargetAtTime(zum.alvo, ctx.currentTime, .06);
  }

  window.PiaoSom = {
    acordar, tocados,
    tocar(n) { // no máximo 10 ao mesmo tempo; mesmo som só a cada 30 ms
      if (!S.som || !SONS[n] || !acordar()) return;
      const agora = ctx.currentTime;
      if (ultimo[n] !== undefined && agora - ultimo[n] < INTERVALO_MIN) return;
      if (vozes >= MAX_VOZES) return;
      ultimo[n] = agora; vozes++; setTimeout(() => { vozes--; }, 500);
      tocados[n] = (tocados[n] || 0) + 1;
      try { SONS[n](); } catch (e) { /* sem áudio, o jogo segue */ }
    },
    zumbe,
    desligar() { parar(); if (ctx) ctx.suspend(); },
    vibra(ms) { // só pancada forte, queda e fim: ignora pulsos curtos (menos de 25 ms); corta em 60 ms
      if (!S.vibrar || !navigator.vibrate) return;
      const total = [].concat(ms).reduce((a, b) => a + b, 0);
      if (total < VIBRA_MIN) return;
      try { navigator.vibrate(total > VIBRA_MAX ? VIBRA_MAX : ms); } catch (e) { /* sem vibração */ }
    }
  };

  // pausa ao sair da aba e volta certo ao voltar
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { parar(); if (ctx) ctx.suspend(); giroAnt = null; }
      else if (ctx && S.som) { ctx.resume(); giroAnt = null; }
    });
  }
})();

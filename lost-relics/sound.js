// Sons sintetizados na hora (sem arquivo de áudio, sem direito autoral).
// Música: marimba e tambor da selva, gerados em escala pentatônica.
(function (root) {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let sfxOn = true, musicOn = true, musicTimer = null, beat = 0, musicIntensity = 0;
  try { sfxOn = LRStorage.getItem('lostrelics.sfx') !== '0'; musicOn = LRStorage.getItem('lostrelics.music') !== '0'; } catch (e) {}

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.78;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 12; comp.ratio.value = 8; comp.attack.value = 0.001; comp.release.value = 0.14;
    const lim = ctx.createWaveShaper(), n = 2048, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i * 2) / (n - 1) - 1; curve[i] = 0.94 * Math.tanh(x * 1.15); }
    lim.curve = curve; lim.oversample = '2x';
    master.connect(comp); comp.connect(lim); lim.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 1 : 0; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.32 : 0; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startMusic();
  }

  const hz = (semi) => 261.63 * Math.pow(2, semi / 12); // C4 + semitons
  function tone(freq, t0, dur, type, vol, bus, attack) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    g.gain.value = 0.0001;
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
    return o;
  }
  function marimba(freq, t0, vol, bus) {
    tone(freq, t0, 0.5, 'sine', vol, bus);
    tone(freq * 4, t0, 0.08, 'sine', vol * 0.35, bus);
    tone(freq * 2.01, t0, 0.2, 'triangle', vol * 0.25, bus);
  }
  function noise(t0, dur, vol, filter, f0, f1, bus) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = filter || 'lowpass';
    f.frequency.setValueAtTime(f0 || 1000, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  function sweep(f0, f1, t0, dur, type, vol, bus, attack) {
    const o = tone(f0, t0, dur, type, vol, bus, attack);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    return o;
  }
  function bandNoise(t0, dur, vol, filter, f0, f1, q, bus, attack) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = filter || 'bandpass';
    if (q) f.Q.value = q;
    f.frequency.setValueAtTime(f0 || 1000, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = ctx.createGain(), a = attack || 0.004;
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const lastSfx = {};
  function canPlay(key, minGap) {
    const now = ctx ? ctx.currentTime : 0;
    if (lastSfx[key] != null && now - lastSfx[key] < minGap) return false;
    lastSfx[key] = now;
    return true;
  }

  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
  const S = {
    swap() { const t = ctx.currentTime; noise(t, 0.12, 0.25, 'bandpass', 600, 2400); },
    bad() { const t = ctx.currentTime; tone(160, t, 0.18, 'triangle', 0.3); tone(120, t + 0.06, 0.2, 'triangle', 0.25); },
    // vidro estilhaçando: estalo + cacos tilintando (notas altas aleatórias) + chiado de rachadura. n = intensidade (1 a 3)
    glass(n) {
      const t = ctx.currentTime, k = Math.max(0.2, Math.min(3, n == null ? 1 : n));
      const sc = k < 1 ? k * 0.72 : Math.min(2.2, k);
      noise(t, 0.045, 0.24 * sc, 'highpass', 3500);                          // estalo
      noise(t + 0.01, 0.22 + 0.07 * k, 0.18 * sc, 'bandpass', 6500, 2500);   // chiado da rachadura
      const shards = Math.max(3, Math.round(5 + k * 4));
      for (let i = 0; i < shards; i++) {                                     // cacos caindo e tilintando
        const dt = 0.02 + Math.random() * (0.16 + 0.08 * k), f = 2400 + Math.random() * 5200;
        tone(f, t + dt, 0.05 + Math.random() * 0.10, 'sine', (0.045 + Math.random() * 0.05) * (k < 1 ? sc : k * 0.55 + 0.4));
        if (Math.random() < 0.35) tone(f * 1.5, t + dt, 0.04, 'triangle', 0.022 * (k < 1 ? sc : 1));
      }
      tone(1800 + Math.random() * 400, t, 0.15, 'sine', 0.07 * (k < 1 ? sc : 1)); // ping do vidro
    },
    match(cascade) {
      const t = ctx.currentTime;
      const semi = Math.min(6, Math.max(0, (cascade || 1) - 1));
      const rate = Math.pow(2, semi / 12);
      marimba(523.25 * rate, t, 0.35); marimba(659.25 * rate, t + 0.04, 0.22);
    },
    land() { const t = ctx.currentTime; tone(190, t, 0.045, 'triangle', 0.08); },
    drum() { const t = ctx.currentTime; noise(t, 0.22, 0.55, 'lowpass', 240, 70); const o = tone(92, t, 0.26, 'sine', 0.65); o.frequency.exponentialRampToValueAtTime(44, t + 0.24); },
    spear() { const t = ctx.currentTime; noise(t, 0.28, 0.4, 'bandpass', 2200, 700); const o = tone(980, t, 0.22, 'sawtooth', 0.1); o.frequency.exponentialRampToValueAtTime(220, t + 0.22); },
    root() { const t = ctx.currentTime; noise(t, 0.3, 0.38, 'bandpass', 900, 320); tone(210, t, 0.16, 'triangle', 0.22); tone(320, t + 0.08, 0.16, 'triangle', 0.16); },
    meteor() { const t = ctx.currentTime; noise(t, 0.45, 0.65, 'lowpass', 750, 90); const o = tone(140, t, 0.35, 'sine', 0.55); o.frequency.exponentialRampToValueAtTime(42, t + 0.35); },
    spark() { const t = ctx.currentTime; tone(1100, t, 0.08, 'sine', 0.12); tone(1650, t + 0.03, 0.07, 'triangle', 0.08); },
    shield() { const t = ctx.currentTime; tone(620, t, 0.12, 'triangle', 0.2); tone(460, t + 0.04, 0.14, 'sine', 0.16); },
    // Foguete (fase 1: ignicao crescente em t=0; fase 2: disparo via later() respeitando hitPause)
    lineCharge(opt) {
      if (!canPlay('lineCharge', 0.04)) return;
      const dur = typeof opt === 'object' && opt && opt.dur ? opt.dur : 0.21;
      const t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.8;
      f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(3600, t + dur);
      const g = ctx.createGain(); g.gain.value = 0.0001;
      g.gain.setValueAtTime(0.015, t); g.gain.exponentialRampToValueAtTime(0.24, t + dur - 0.01); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur + 0.03);
      const o = ctx.createOscillator(), go = ctx.createGain(); go.gain.value = 0.0001;
      o.type = 'triangle'; o.frequency.setValueAtTime(360, t); o.frequency.exponentialRampToValueAtTime(1080, t + dur);
      go.gain.setValueAtTime(0.012, t); go.gain.exponentialRampToValueAtTime(0.18, t + dur - 0.01); go.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(go); go.connect(sfxBus); o.start(t); o.stop(t + dur + 0.03);
    },
    lineFire(mode) {
      if (!canPlay('lineFire', 0.04)) return;
      const t = ctx.currentTime, cross = mode === 'cross';
      tone(1360, t, 0.06, 'sine', 0.22);
      bandNoise(t, 0.36, 0.46, 'bandpass', 3400, 620, 1.0, sfxBus, 0.008);
      sweep(1260, 320, t + 0.006, 0.28, 'sawtooth', 0.14, sfxBus, 0.006);
      if (cross) {
        const d2 = t + 0.045;
        tone(1620, d2, 0.06, 'sine', 0.20);
        bandNoise(d2, 0.38, 0.40, 'bandpass', 4000, 720, 1.0, sfxBus, 0.008);
        sweep(1480, 360, d2 + 0.006, 0.30, 'sawtooth', 0.12, sfxBus, 0.006);
      }
    },
    // Fallback completo (modo calmo / tutorial)
    line(mode) {
      if (!canPlay('line', 0.04)) return;
      S.lineCharge();
      const t = ctx.currentTime + 0.21, cross = mode === 'cross';
      tone(1360, t, 0.06, 'sine', 0.22);
      bandNoise(t, 0.36, 0.46, 'bandpass', 3400, 620, 1.0, sfxBus, 0.008);
      sweep(1260, 320, t + 0.006, 0.28, 'sawtooth', 0.14, sfxBus, 0.006);
      if (cross) {
        bandNoise(t + 0.045, 0.38, 0.40, 'bandpass', 4000, 720, 1.0, sfxBus, 0.008);
      }
    },
    // Dinamite (pavio crescente continuo ate a detonacao, com corte limpo no estouro)
    barrelFuse(opt) {
      if (!canPlay('barrelFuse', 0.04)) return;
      const scale = typeof opt === 'object' && opt ? (opt.scale || 1) : (opt || 1);
      const dur = typeof opt === 'object' && opt && opt.dur ? opt.dur : 0.32;
      const t = ctx.currentTime, big = scale > 1.1, peakT = t + Math.max(0.08, dur - 0.012);
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.9;
      f.frequency.setValueAtTime(2800, t); f.frequency.exponentialRampToValueAtTime(6600, peakT);
      const g = ctx.createGain(); g.gain.value = 0.0001;
      g.gain.setValueAtTime(0.010, t);
      g.gain.exponentialRampToValueAtTime(big ? 0.14 : 0.11, peakT);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur + 0.03);
      const o = ctx.createOscillator(), go = ctx.createGain(); go.gain.value = 0.0001;
      o.type = 'triangle'; o.frequency.setValueAtTime(big ? 190 : 210, t); o.frequency.exponentialRampToValueAtTime(big ? 520 : 480, peakT);
      go.gain.setValueAtTime(0.008, t);
      go.gain.exponentialRampToValueAtTime(big ? 0.085 : 0.065, peakT);
      go.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(go); go.connect(sfxBus); o.start(t); o.stop(t + dur + 0.03);
      [0.26, 0.56, 0.82].forEach((p, i) => bandNoise(t + dur * p, 0.024, 0.045 + i * 0.025, 'highpass', 3800 + i * 800, null, 1, sfxBus, 0.003));
    },
    // Dinamite (detonacao): tapa medio-agudo forte (>300 Hz p/ celular) + sub-boom profundo + cauda
    barrel(scale) {
      if (!canPlay('barrel', 0.035)) return;
      const t = ctx.currentTime, big = (scale || 1) > 1.1;
      bandNoise(t, 0.14, big ? 0.62 : 0.54, 'bandpass', 1750, 480, 0.85, sfxBus, 0.002);
      noise(t, 0.038, big ? 0.38 : 0.30, 'highpass', 2200);
      sweep(big ? 132 : 148, big ? 32 : 40, t, big ? 0.56 : 0.42, 'sine', big ? 0.60 : 0.52, sfxBus, 0.003);
      sweep(big ? 360 : 400, 88, t, 0.20, 'sawtooth', big ? 0.20 : 0.16, sfxBus, 0.003);
      bandNoise(t + 0.006, big ? 0.68 : 0.52, big ? 0.52 : 0.44, 'lowpass', big ? 1550 : 1300, 85, 0.7, sfxBus, 0.004);
      if (big) {
        sweep(102, 28, t + 0.055, 0.48, 'sine', 0.36, sfxBus, 0.006);
        bandNoise(t + 0.055, 0.34, 0.32, 'bandpass', 1200, 260, 0.85, sfxBus, 0.008);
      }
    },
    // Escaravelho: asas vibrantes + estalo organico da cruz + voo + impacto cristalino no alvo
    beetleTakeoff(count) {
      if (!canPlay('beetleTakeoff', 0.05)) return;
      const t = ctx.currentTime, swarm = (count || 1) > 1;
      tone(720, t + 0.08, 0.08, 'triangle', 0.22);
      tone(1120, t + 0.11, 0.10, 'sine', 0.20);
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lfoG = ctx.createGain(), g = ctx.createGain();
      g.gain.value = 0.0001;
      o.type = 'triangle'; o.frequency.setValueAtTime(380, t + 0.03); o.frequency.exponentialRampToValueAtTime(swarm ? 780 : 680, t + 0.27);
      lfo.frequency.value = 26; lfoG.gain.value = 0.065; lfo.connect(lfoG); lfoG.connect(g.gain);
      g.gain.setValueAtTime(0.0001, t + 0.03); g.gain.linearRampToValueAtTime(0.17, t + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.29);
      o.connect(g); g.connect(sfxBus); o.start(t + 0.03); o.stop(t + 0.32); lfo.start(t + 0.03); lfo.stop(t + 0.32);
      bandNoise(t + 0.04, 0.22, 0.18, 'bandpass', 1800, 3400, 2.2, sfxBus, 0.015);
    },
    beetleFly(i) {
      if (!canPlay('beetleFly', 0.045)) return;
      const t = ctx.currentTime, vol = (i || 0) > 0 ? 0.07 : 0.11;
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lfoG = ctx.createGain(), g = ctx.createGain();
      g.gain.value = 0.0001;
      o.type = 'sine'; o.frequency.setValueAtTime(520 + (i || 0) * 55, t); o.frequency.linearRampToValueAtTime(760 + (i || 0) * 55, t + 0.28); o.frequency.exponentialRampToValueAtTime(450, t + 0.56);
      lfo.frequency.value = 30; lfoG.gain.value = vol * 0.45; lfo.connect(lfoG); lfoG.connect(g.gain);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.6); lfo.start(t); lfo.stop(t + 0.6);
    },
    beetleImpact() {
      if (!canPlay('beetleImpact', 0.035)) return;
      const t = ctx.currentTime;
      sweep(740, 340, t, 0.065, 'sine', 0.19, sfxBus, 0.004);
      tone(1380, t + 0.075, 0.15, 'sine', 0.24);
      tone(2070, t + 0.08, 0.11, 'triangle', 0.16);
      bandNoise(t + 0.075, 0.08, 0.28, 'bandpass', 2800, 1200, 1.3, sfxBus, 0.004);
    },
    // Bola de Luz (fase 1: carga crescente; fase 2: clarao via later() respeitando hitPause)
    idolCharge(opt) {
      if (!canPlay('idolCharge', 0.05)) return;
      const dur = typeof opt === 'object' && opt && opt.dur ? opt.dur : 0.30;
      const t = ctx.currentTime, peakT = t + Math.max(0.06, dur - 0.012), longo = dur > 0.6;
      const o1 = ctx.createOscillator(), g1 = ctx.createGain(); g1.gain.value = 0.0001;
      o1.type = 'sine'; o1.frequency.setValueAtTime(longo ? 310 : 340, t); o1.frequency.exponentialRampToValueAtTime(longo ? 1120 : 1020, peakT);
      g1.gain.setValueAtTime(0.012, t);
      if (longo) g1.gain.exponentialRampToValueAtTime(0.085, t + dur * 0.72);
      g1.gain.exponentialRampToValueAtTime(longo ? 0.17 : 0.24, peakT); g1.gain.linearRampToValueAtTime(0.0001, t + dur);
      o1.connect(g1); g1.connect(sfxBus); o1.start(t); o1.stop(t + dur + 0.03);
      const o2 = ctx.createOscillator(), g2 = ctx.createGain(); g2.gain.value = 0.0001;
      o2.type = 'triangle'; o2.frequency.setValueAtTime(longo ? 465 : 510, t); o2.frequency.exponentialRampToValueAtTime(longo ? 1680 : 1530, peakT);
      g2.gain.setValueAtTime(0.008, t);
      if (longo) g2.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.72);
      g2.gain.exponentialRampToValueAtTime(longo ? 0.10 : 0.14, peakT); g2.gain.linearRampToValueAtTime(0.0001, t + dur);
      o2.connect(g2); g2.connect(sfxBus); o2.start(t); o2.stop(t + dur + 0.03);
    },
    idolBurst(mode) {
      if (!canPlay('idolBurst', 0.05)) return;
      const t = ctx.currentTime, big = mode === 'combo';
      const notas = big ? [12, 16, 19, 24, 28, 31] : [12, 16, 19, 24];
      notas.forEach((s, k) => marimba(hz(s + 12), t + k * 0.03, big ? 0.25 : 0.22));
      sweep(240, 105, t, 0.24, 'sine', big ? 0.28 : 0.22, sfxBus, 0.006);
      bandNoise(t, 0.24, 0.18, 'bandpass', 4200, 1600, 1.3, sfxBus, 0.006);
    },
    idol(mode) {
      if (!canPlay('idol', 0.06)) return;
      S.idolCharge({ dur: 0.30 });
      const t = ctx.currentTime + 0.29, big = mode === 'combo';
      const notas = big ? [12, 16, 19, 24, 28, 31] : [12, 16, 19, 24];
      notas.forEach((s, k) => marimba(hz(s + 12), t + k * 0.03, big ? 0.25 : 0.22));
      sweep(240, 105, t, 0.24, 'sine', big ? 0.28 : 0.22, sfxBus, 0.006);
    },
    // Raio individual da Bola de Luz (intervalo 0,038 s para tocar todos os raios de 0,05 s)
    idolRay(idx) {
      if (!canPlay('idolRay', 0.038)) return;
      const t = ctx.currentTime, semi = PENTA[(idx || 0) % PENTA.length];
      tone(hz(semi + 19), t, 0.09, 'sine', 0.14);
      bandNoise(t, 0.045, 0.13, 'bandpass', 4600, 2200, 1.8, sfxBus, 0.003);
    },
    // Sol Ardente: onda solar dourada + feixe em cruz bem audivel >300 Hz
    nova(mode) {
      if (!canPlay('nova', 0.05)) return;
      const t = ctx.currentTime, big = mode === 'combo';
      sweep(175, 46, t, big ? 0.54 : 0.42, 'sine', big ? 0.48 : 0.40, sfxBus, 0.004);
      bandNoise(t, big ? 0.48 : 0.38, big ? 0.44 : 0.38, 'bandpass', 2600, 720, 1.0, sfxBus, 0.008);
      sweep(920, 340, t, 0.30, 'sawtooth', big ? 0.15 : 0.12, sfxBus, 0.006);
      [12, 16, 19, 24].forEach((s, k) => tone(hz(s + 12), t + k * 0.028, 0.28, 'triangle', 0.16));
    },
    // Combos entre especiais com coreografia sincronizada via later()
    combo(kind) {
      if (!canPlay('combo', 0.04)) return;
      const t = ctx.currentTime;
      if (kind === 'line+barrel-fire') {
        sweep(152, 38, t, 0.46, 'sine', 0.54, sfxBus, 0.003);
        bandNoise(t, 0.16, 0.56, 'bandpass', 1850, 520, 0.85, sfxBus, 0.002);
        bandNoise(t + 0.008, 0.40, 0.44, 'bandpass', 3600, 580, 1.0, sfxBus, 0.008);
        sweep(1320, 280, t + 0.012, 0.28, 'sawtooth', 0.13, sfxBus, 0.006);
        bandNoise(t + 0.055, 0.36, 0.34, 'bandpass', 4200, 660, 1.0, sfxBus, 0.008);
      } else if (kind === 'idol+idol-burst') {
        sweep(138, 32, t, 0.72, 'sine', 0.58, sfxBus, 0.004);
        bandNoise(t, 0.75, 0.44, 'bandpass', 3400, 420, 0.85, sfxBus, 0.01);
        [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, k) => marimba(hz(s + 12), t + k * 0.052, 0.24));
      } else if (kind === 'beetle') {
        sweep(420, 980, t, 0.16, 'triangle', 0.20, sfxBus, 0.012);
        [19, 24, 31].forEach((s, k) => tone(hz(s), t + 0.02 + k * 0.03, 0.15, 'sine', 0.16));
      } else {
        S.create();
      }
    },
    rock() { const t = ctx.currentTime; noise(t, 0.18, 0.5, 'bandpass', 1800, 400); tone(90, t, 0.12, 'square', 0.12); },
    sand() { const t = ctx.currentTime; noise(t, 0.2, 0.18, 'lowpass', 2500, 500); },
    // pedrinhas escorrendo: chiado grave + muitos estalinhos secos. n = quanta pedra (0,3 a 1,6)
    // vagoneta: ronco curto no trilho e duas batidas das rodas
    cart() {
      if (!canPlay('cart', 0.12)) return;
      const t = ctx.currentTime;
      noise(t, 0.32, 0.22, 'lowpass', 500, 160); tone(70, t, 0.26, 'triangle', 0.12);
      for (const d of [0.05, 0.19]) { noise(t + d, 0.05, 0.3, 'bandpass', 2600, 1200); tone(320, t + d, 0.05, 'square', 0.04); }
    },
    cartEnd() {
      const t = ctx.currentTime;
      noise(t, 0.12, 0.35, 'bandpass', 1500, 500); tone(98, t, 0.2, 'triangle', 0.2);
      [0, 4, 7, 12, 16].forEach((n, i) => marimba(hz(n + 12), t + 0.05 + i * 0.075, 0.32));
      tone(hz(28), t + 0.4, 0.6, 'sine', 0.07);
    },
    pebbles(n) {
      const t = ctx.currentTime, k = Math.max(0.3, Math.min(1.6, n || 1)), d = 0.3 + k * 0.7;
      noise(t, d, 0.2 * Math.min(1, k), 'lowpass', 900, 260); noise(t + 0.03, d * 0.9, 0.09 * Math.min(1, k), 'bandpass', 2600, 1300);
      for (let i = 0, m = Math.round(6 + k * 13); i < m; i++) { const q = t + Math.pow(Math.random(), 0.8) * d; noise(q, 0.018 + Math.random() * 0.02, 0.1 + Math.random() * 0.12, 'bandpass', 1500 + Math.random() * 2600, 1100); }
    },
    vine() { const t = ctx.currentTime; noise(t, 0.06, 0.4, 'highpass', 3000); tone(520, t, 0.1, 'triangle', 0.15); },
    chest() { const t = ctx.currentTime; [0, 7, 12, 19].forEach((s, k) => tone(hz(s + 24), t + k * 0.07, 0.25, 'square', 0.08)); },
    create(kind) {
      const t = ctx.currentTime;
      if (kind === 'lineH' || kind === 'lineV') {
        sweep(520, 1560, t, 0.16, 'triangle', 0.15, sfxBus, 0.01);
        tone(2100, t + 0.11, 0.09, 'sine', 0.13);
        bandNoise(t + 0.02, 0.12, 0.08, 'bandpass', 2400, 4800, 2.2, sfxBus, 0.01);
      } else if (kind === 'barrel') {
        sweep(175, 72, t, 0.14, 'sine', 0.26, sfxBus, 0.005);
        bandNoise(t + 0.04, 0.16, 0.11, 'bandpass', 3200, 5600, 2.4, sfxBus, 0.01);
        tone(880, t + 0.05, 0.13, 'triangle', 0.09);
      } else if (kind === 'beetle') {
        tone(hz(24), t, 0.11, 'sine', 0.13); tone(hz(31), t + 0.055, 0.16, 'sine', 0.14);
        bandNoise(t, 0.12, 0.07, 'bandpass', 1800, 2900, 2.8, sfxBus, 0.01);
      } else if (kind === 'idol') {
        [12, 19, 24, 31].forEach((s, k) => marimba(hz(s + 12), t + k * 0.032, 0.15));
      } else if (kind === 'nova') {
        sweep(240, 480, t, 0.22, 'triangle', 0.13, sfxBus, 0.02);
        [12, 16, 24].forEach((s, k) => tone(hz(s + 12), t + k * 0.035, 0.2, 'sine', 0.11));
      } else {
        tone(hz(31), t, 0.25, 'sine', 0.18); tone(hz(36), t + 0.06, 0.3, 'sine', 0.14);
      }
    },
    click() { const t = ctx.currentTime; tone(900, t, 0.05, 'triangle', 0.15); },
    rush() { const t = ctx.currentTime; const o = tone(200, t, 1, 'sawtooth', 0.08); o.frequency.exponentialRampToValueAtTime(1600, t + 0.9); },
    convert() { const t = ctx.currentTime; tone(hz(24 + Math.floor(Math.random() * 5) * 2), t, 0.12, 'square', 0.06); },
    win() { const t = ctx.currentTime; [0, 4, 7, 12, 7, 12, 16].forEach((s, k) => marimba(hz(s + 12), t + k * 0.11, 0.3)); },
    conch() {
      const t = ctx.currentTime;
      const o1 = tone(233.08, t, 0.95, 'sawtooth', 0.11, sfxBus, 0.09);
      const o2 = tone(349.23, t + 0.04, 0.9, 'triangle', 0.14, sfxBus, 0.1);
      o1.frequency.linearRampToValueAtTime(261.63, t + 0.38);
      o2.frequency.linearRampToValueAtTime(392.0, t + 0.42);
      noise(t, 0.7, 0.12, 'bandpass', 680, 420);
    },
    lose() { const t = ctx.currentTime; [7, 3, 0, -5].forEach((s, k) => marimba(hz(s + 12), t + k * 0.18, 0.28)); },
    announce() { const t = ctx.currentTime; noise(t, 1.2, 0.9, 'lowpass', 400, 40); const o = tone(65, t, 1.4, 'sine', 0.8); o.frequency.exponentialRampToValueAtTime(32, t + 1.2); [0, 7, 12].forEach((s, k) => tone(hz(s - 12), t + 0.05, 2.2, 'triangle', 0.16 - k * 0.04)); tone(hz(-5) * 2.76, t + 0.05, 2.4, 'sine', 0.1); },
    // rugido da onça: 3 serras graves desafinadas que sobem e caem, abafadas, com sopro rouco por cima
    roar() {
      const t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1300, t + 0.3); f.frequency.exponentialRampToValueAtTime(260, t + 1.2);
      g.gain.value = 1; f.connect(g); g.connect(sfxBus);
      [0, 6, 13].forEach((d) => {
        const o = tone(70 + d, t, 1.25, 'sawtooth', 0.22, f, 0.12);
        o.frequency.linearRampToValueAtTime(150 + d * 1.4, t + 0.32); o.frequency.exponentialRampToValueAtTime(52 + d, t + 1.2);
      });
      noise(t, 1.1, 0.55, 'bandpass', 700, 200);
      noise(t, 0.5, 0.5, 'lowpass', 220, 60);
    },
    star(i) { const t = ctx.currentTime; marimba(hz([12, 16, 19][i] + 12), t, 0.35); tone(hz([12, 16, 19][i] + 36), t, 0.4, 'sine', 0.08); },
  };

  // música generativa: marimba + tambor, 104 bpm
  const MELODY = [0, 4, 7, 9, 7, 4, 2, 4, 0, 2, 4, 7, 12, 9, 7, 4];
  function startMusic() {
    if (musicTimer || !ctx) return;
    let next = ctx.currentTime + 0.1;
    const step = 60 / 104 / 2;
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      while (next < ctx.currentTime + 0.3) {
        const b = beat % 32;
        if (b % 4 === 0) { noise(next, 0.18, 0.5, 'lowpass', 180, 60, musicBus); tone(70, next, 0.2, 'sine', 0.5, musicBus); }
        if (musicIntensity >= 1 && (b % 4 === 2 || (musicIntensity >= 2 && b % 2 === 1))) {
          noise(next, 0.11, musicIntensity >= 2 ? 0.38 : 0.26, 'lowpass', 260, 80, musicBus);
          tone(musicIntensity >= 2 ? 92 : 82, next, 0.12, 'sine', musicIntensity >= 2 ? 0.36 : 0.24, musicBus);
        }
        if (b % 4 === 2) noise(next, 0.05, 0.15, 'highpass', 6000, null, musicBus);
        if (b % 2 === 0 && Math.random() < 0.8) {
          const n = MELODY[(beat / 2) % 16 | 0] + (beat % 64 >= 32 ? 2 : 0);
          marimba(hz(n), next, 0.18, musicBus);
        }
        if (b === 0 || b === 16) marimba(hz(-12 + (beat % 64 >= 32 ? 5 : 0)), next, 0.25, musicBus);
        beat++; next += step;
      }
    }, 100);
  }

  // locutor: voz do próprio aparelho, grave e lenta (estilo anúncio de luta)
  let voices = [];
  function loadVoices() { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } }
  if (root.speechSynthesis) { loadVoices(); try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {} }
  function speak(text, lang) {
    if (!sfxOn || !root.speechSynthesis || !root.SpeechSynthesisUtterance) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const pref = lang === 'pt' ? /^pt/i : /^en/i;
      const male = /(daniel|felipe|ricardo|reed|eddy|rocko|grandpa|fred|ralph|male|masculin|google uk english male|antonio|thiago|jorge)/i;
      const pool = voices.filter((v) => pref.test(v.lang));
      u.voice = pool.find((v) => male.test(v.name)) || pool[0] || null;
      u.lang = lang === 'pt' ? 'pt-BR' : 'en-US';
      u.pitch = 0.2; u.rate = 0.78; u.volume = 1;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  // locutor gravado (audio-data.js): decodifica uma vez e toca pelo canal de efeitos; a música abaixa enquanto ele fala
  const voiceBufs = {};
  // 14/10: locutor desligado a pedido dele (voz do Windows soava robótica mesmo tratada). Pra religar, apague esta linha.
  const VOICE_OFF = true;
  function voice(id, lang) {
    if (VOICE_OFF || !ctx || !sfxOn) return;
    const L = root.VOICE_DATA && (root.VOICE_DATA[lang] || root.VOICE_DATA.pt);
    const src = L && L[id];
    if (!src) return;
    const play = (buf) => {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf; g.gain.value = 1.15; s.connect(g); g.connect(sfxBus); s.start();
      if (musicOn && musicBus) {
        const t = ctx.currentTime;
        musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(musicBus.gain.value, t);
        musicBus.gain.linearRampToValueAtTime(0.1, t + 0.15); musicBus.gain.linearRampToValueAtTime(0.32, t + buf.duration + 0.4);
      }
    };
    const key = lang + id;
    if (voiceBufs[key]) return play(voiceBufs[key]);
    try {
      const bin = atob(src.split(',')[1]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      ctx.decodeAudioData(arr.buffer, (b) => { voiceBufs[key] = b; play(b); }, () => {});
    } catch (e) {}
  }

  root.Sound = {
    voice,
    speak,    init,
    play(name, arg) { if (!ctx || !sfxOn) return; try { S[name](arg); } catch (e) {} },
    get sfx() { return sfxOn; }, get music() { return musicOn; },
    setSfx(v) { sfxOn = v; if (sfxBus) sfxBus.gain.value = v ? 1 : 0; try { LRStorage.setItem('lostrelics.sfx', v ? '1' : '0'); } catch (e) {} },
    setMusic(v) { musicOn = v; if (musicBus) musicBus.gain.value = v ? 0.32 : 0; try { LRStorage.setItem('lostrelics.music', v ? '1' : '0'); } catch (e) {} },
    setIntensity(lv) { musicIntensity = Math.max(0, Math.min(2, lv | 0)); },
    pause() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
  };
})(window);

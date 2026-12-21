// Rosto animado da Onça (banho, Brincar e evolução), desenhado num canvas.
// Safari/iOS não respeita a transparência do WebM (vira quadrado preto): lá usamos um MP4
// 400x800 (cor em cima, transparência em cinza embaixo) e remontamos o quadro aqui.
// Chrome/Android continuam no WebM. Todos os clipes começam e terminam na mesma pose,
// e o canvas segura o último quadro até o próximo clipe desenhar (sem salto).
(function (root) {
  'use strict';
  const SIZE = 400;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function needsStackedAlpha(nav) {
    const ua = (nav && nav.userAgent) || '';
    if (/iP(hone|ad|od)/.test(ua)) return true; // no iOS todo navegador é WebKit
    if (nav && nav.platform === 'MacIntel' && nav.maxTouchPoints > 1) return true; // iPad "desktop"
    return /Safari/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua);
  }
  // próximo clipe: sorteado entre os OUTROS (nunca repete em seguida)
  function pickNext(count, current, random) {
    if (count < 2) return 0;
    if (current < 0) return Math.floor((random || Math.random)() * count) % count;
    const n = Math.floor((random || Math.random)() * (count - 1)) % (count - 1);
    return n >= current ? n + 1 : n;
  }
  function html(anim) {
    return '<div class="st-onca-player" data-clips="' + esc(anim.clips.join('|')) + '" data-poster="' + esc(anim.poster) + '">' +
      '<canvas class="st-onca-canvas" width="' + SIZE + '" height="' + SIZE + '" aria-hidden="true"></canvas></div>';
  }
  const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // opts.still: só o quadro parado (movimento reduzido / modo leve)
  // opts.dirt(): endereço da sujeira atual ou '' (limpo); opts.dirtAlpha(): opacidade
  function mount(box, opts) {
    opts = opts || {};
    const canvas = box.querySelector('canvas');
    const ctx = canvas && canvas.getContext('2d');
    if (!ctx) return null;
    const names = box.dataset.clips.split('|');
    let stacked = needsStackedAlpha(root.navigator);
    const frame = makeCanvas(SIZE, SIZE), fctx = frame.getContext('2d');
    let sa = null, sctx = null;
    let videos = [], blobs = [], active = -1, forced = -1, raf = 0, stopped = false, dirty = true, lastTime = -1, hasFrame = false;
    // sujeira: desenho + buracos esfregados, recortada pela transparência da própria onça
    const dirtLayer = makeCanvas(SIZE, SIZE), dctx = dirtLayer.getContext('2d');
    const holes = makeCanvas(SIZE, SIZE), hctx = holes.getContext('2d');
    let dirtImg = null, dirtSrc = '', dirtShown = 0;

    const poster = new Image();
    poster.onload = () => {
      if (stopped || hasFrame) return;
      fctx.clearRect(0, 0, SIZE, SIZE); fctx.drawImage(poster, 0, 0, SIZE, SIZE); hasFrame = true; dirty = true;
    };
    poster.src = box.dataset.poster;

    function grab(video) {
      if (!stacked) {
        fctx.clearRect(0, 0, SIZE, SIZE); fctx.drawImage(video, 0, 0, SIZE, SIZE);
        return;
      }
      if (!sa) { sa = makeCanvas(SIZE, SIZE * 2); sctx = sa.getContext('2d', { willReadFrequently: true }); }
      sctx.drawImage(video, 0, 0, SIZE, SIZE * 2);
      const data = sctx.getImageData(0, 0, SIZE, SIZE * 2).data;
      const half = SIZE * SIZE * 4, out = data.subarray(0, half);
      for (let i = 0; i < half; i += 4) {
        const a = data[half + i];
        out[i + 3] = a < 6 ? 0 : a > 249 ? 255 : a;
      }
      fctx.putImageData(new ImageData(out, SIZE, SIZE), 0, 0);
    }
    function updateDirt() {
      const src = opts.dirt ? opts.dirt() : '';
      if (src && src !== dirtSrc) {
        dirtSrc = src;
        const img = new Image();
        img.onload = () => { if (dirtSrc === src) { dirtImg = img; dirty = true; } };
        img.src = src;
      }
      const target = src ? (opts.dirtAlpha ? opts.dirtAlpha() : 1) : 0;
      if (dirtShown !== target) {
        dirtShown = target > dirtShown ? target : Math.max(target, dirtShown - .06); // some suave ao limpar
        dirty = true;
      }
    }
    function paint() {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, SIZE, SIZE);
      if (!hasFrame) return;
      ctx.drawImage(frame, 0, 0);
      if (!dirtImg || dirtShown <= 0) return;
      dctx.globalCompositeOperation = 'source-over';
      dctx.clearRect(0, 0, SIZE, SIZE);
      dctx.drawImage(dirtImg, 0, 0, SIZE, SIZE);
      dctx.globalCompositeOperation = 'destination-out';
      dctx.drawImage(holes, 0, 0);
      dctx.globalCompositeOperation = 'destination-in';
      dctx.drawImage(frame, 0, 0);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = dirtShown;
      ctx.drawImage(dirtLayer, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    function tick() {
      if (stopped) return;
      if (!box.isConnected) { stop(); return; }
      const v = videos[active];
      // currentTime > 0: antes do primeiro quadro o iOS desenharia vazio
      if (v && v.readyState >= 2 && !v.seeking && v.currentTime > 0 && v.currentTime !== lastTime) {
        lastTime = v.currentTime; grab(v); hasFrame = true; dirty = true;
        box.classList.add('is-playing');
      }
      updateDirt();
      if (dirty) { dirty = false; paint(); }
      raf = root.requestAnimationFrame(tick);
    }

    function start(index) {
      const v = videos[index];
      if (!v) return;
      active = index; lastTime = -1;
      box.dataset.clip = names[index];
      if (v.currentTime > 0) { try { v.currentTime = 0; } catch (e) { /* ainda sem dados */ } }
      const p = v.play();
      if (p && p.catch) p.catch(() => { box.classList.add('needs-touch'); }); // modo pouca energia: fica o quadro parado
    }
    function onEnded(index) {
      if (stopped || index !== active) return;
      const next = forced >= 0 ? forced : pickNext(videos.length, index);
      forced = -1;
      box.dataset.switches = String((+box.dataset.switches || 0) + 1);
      start(next);
      const done = videos[index];
      if (next !== index) { try { done.currentTime = 0; } catch (e) { /* ok */ } }
    }
    const srcFor = (name) => name + (stacked ? '-sa.mp4' : '.webm');
    // Carrega o arquivo inteiro antes de tocar: o cache offline não responde a pedidos em pedaços,
    // que o Safari exige de um <video>.
    function setSource(v, url, then) {
      const direct = () => { if (!stopped) { v.src = url; then(); } };
      if (!root.fetch) { direct(); return; }
      root.fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('http ' + r.status)))).then((b) => {
        if (stopped) return;
        const u = root.URL.createObjectURL(b); blobs.push(u); v.src = u; then();
      }).catch(direct);
    }
    function load() {
      videos = names.map((name, i) => {
        const v = document.createElement('video');
        v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
        v.className = 'st-onca-source';
        v.addEventListener('ended', () => onEnded(i));
        v.addEventListener('error', () => {
          if (stopped || stacked) return; // fica o quadro parado
          stacked = true; // navegador sem WebM: troca tudo para o MP4
          videos.forEach((o, j) => { setSource(o, srcFor(names[j]), () => { if (j === active) start(j); }); });
        });
        box.appendChild(v);
        return v;
      });
      const first = pickNext(names.length, -1);
      active = first; box.dataset.clip = names[first];
      videos.forEach((v, i) => setSource(v, srcFor(names[i]), () => { if (i === active) start(i); }));
    }
    const resume = () => {
      const v = videos[active];
      if (!stopped && v && v.paused && !document.hidden) {
        box.classList.remove('needs-touch');
        const p = v.ended ? null : v.play();
        if (p && p.catch) p.catch(() => {});
        if (v.ended) onEnded(active);
      }
    };
    function stop() {
      if (stopped) return;
      stopped = true;
      root.cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', resume);
      document.removeEventListener('pointerdown', resume, true);
      videos.forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); });
      videos = [];
      blobs.forEach((u) => root.URL.revokeObjectURL(u));
    }

    if (!opts.still) {
      load();
      document.addEventListener('visibilitychange', resume);
      document.addEventListener('pointerdown', resume, true);
    }
    raf = root.requestAnimationFrame(tick);

    const api = {
      stop,
      // x e y em % do rosto
      erase(x, y) {
        // pincel de borda macia: não deixa recortes redondos na sujeira
        const cx = x / 100 * SIZE, cy = y / 100 * SIZE, r = SIZE * .09;
        const g = hctx.createRadialGradient(cx, cy, r * .2, cx, cy, r);
        g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        hctx.fillStyle = g;
        hctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        dirty = true;
      },
      // usado nos testes para forçar a ordem
      queue(index) { forced = index; },
      clips: names,
    };
    box._onca = api;
    return api;
  }

  const api = { html, mount, pickNext, needsStackedAlpha };
  root.LROncaPlayer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

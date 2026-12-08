(() => {
  if (window.__mesaRecompensaEfeitoAtivo) return;
  window.__mesaRecompensaEfeitoAtivo = true;

  const CORES_CONFETE = [
    '#FFD166', // ouro brilhante
    '#FF9F1C', // ambar quente
    '#4CC9F0', // azul-ceu Mesa
    '#52E5A8', // menta vibrante
    '#FF5D8F', // rosa coral
    '#B388FF', // lavanda Lumi
    '#FFFFFF', // brilho branco
  ];

  const CORES_BRILHO = [
    '#FFF5B8',
    '#FFD84D',
    '#FFFFFF',
    '#8CE9FF',
    '#E0B3FF',
  ];

  let rafId = 0;
  let canvasAtivo = null;
  let hostObserver = null;
  let fadeInicio = 0;
  let particulas = [];
  let ondas = [];
  let ultimoInicio = 0;

  function prefereMovimentoReduzido() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  function limparCanvas() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (hostObserver) {
      hostObserver.disconnect();
      hostObserver = null;
    }
    if (canvasAtivo) {
      try {
        if (typeof canvasAtivo.hidePopover === 'function' && canvasAtivo.matches(':popover-open')) {
          canvasAtivo.hidePopover();
        }
      } catch {}
      canvasAtivo.remove();
      canvasAtivo = null;
    }
    particulas = [];
    ondas = [];
    fadeInicio = 0;
  }

  function iniciarFadeSaida() {
    if (!canvasAtivo || fadeInicio) return;
    fadeInicio = performance.now();
  }

  function criarCanvasTopo(dialogEl) {
    limparCanvas();
    const canvas = document.createElement('canvas');
    canvas.className = 'mesa-recompensa-fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(window.innerWidth, 320);
    const h = Math.max(window.innerHeight, 320);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let usouPopover = false;
    if (typeof canvas.showPopover === 'function') {
      try {
        canvas.setAttribute('popover', 'manual');
        document.body.appendChild(canvas);
        canvas.showPopover();
        usouPopover = true;
      } catch {
        canvas.remove();
        canvas.removeAttribute('popover');
      }
    }

    if (!usouPopover) {
      const host = dialogEl && dialogEl.isConnected ? dialogEl : document.body;
      host.appendChild(canvas);
      // Se o modal atualizar via replaceChildren(), recoloca o canvas no topo
      if (host !== document.body && typeof MutationObserver === 'function') {
        hostObserver = new MutationObserver(() => {
          if (canvasAtivo === canvas && host.isConnected && !canvas.isConnected) {
            host.appendChild(canvas);
          }
        });
        hostObserver.observe(host, { childList: true });
      }
    }

    canvasAtivo = canvas;
    return { canvas, ctx, w, h };
  }

  function desenharEstrela4Pontas(ctx, raio) {
    const interno = raio * 0.34;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? raio : interno;
      const ang = (i * Math.PI) / 4;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function gerarParticulas(rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.42;
    const larguraUtil = Math.max(rect.width * 0.78, 120);
    const escalaTela = Math.min(Math.max(window.innerWidth / 420, 0.85), 1.25);

    const novasParticulas = [];

    // 1. Confetes coloridos saindo em leque para cima a partir do botao
    const qtdConfetes = 44;
    for (let i = 0; i < qtdConfetes; i++) {
      const t = (i + Math.random() * 0.8) / qtdConfetes;
      const ox = rect.left + rect.width * (0.1 + t * 0.8);
      const oy = rect.top + rect.height * (0.15 + Math.random() * 0.5);

      // Leque principal voltado para cima (-155 deg a -25 deg)
      const viesLateral = (t - 0.5) * 0.95;
      const ang = -Math.PI / 2 + viesLateral + (Math.random() - 0.5) * 0.75;
      const vel = (260 + Math.random() * 340) * escalaTela;
      const formaRand = Math.random();
      const forma = formaRand < 0.56 ? 'fita' : formaRand < 0.82 ? 'pilula' : 'circulo';

      novasParticulas.push({
        tipo: 'confete',
        forma,
        x: ox,
        y: oy,
        vx: Math.cos(ang) * vel,
        vy: Math.sin(ang) * vel - (60 + Math.random() * 90) * escalaTela,
        grav: (680 + Math.random() * 240) * escalaTela,
        arrasto: 0.968 + Math.random() * 0.014,
        largura: (forma === 'circulo' ? 5.5 + Math.random() * 3.5 : 6.5 + Math.random() * 5) * escalaTela,
        altura: (forma === 'fita' ? 11 + Math.random() * 6 : 6.5 + Math.random() * 3.5) * escalaTela,
        cor: CORES_CONFETE[i % CORES_CONFETE.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 11,
        tilt: Math.random() * Math.PI * 2,
        vTilt: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 8),
        balanco: Math.random() * Math.PI * 2,
        vBalanco: 4 + Math.random() * 4,
        atraso: Math.random() * 65,
        vida: 780 + Math.random() * 380,
      });
    }

    // 2. Brilhinhos (estrelas de 4 pontas cintilantes) ao redor e acima do botao
    const qtdBrilhos = 20;
    for (let i = 0; i < qtdBrilhos; i++) {
      const espalhar = (Math.random() - 0.5) * larguraUtil * 1.18;
      const ox = cx + espalhar;
      const oy = cy + (Math.random() - 0.5) * rect.height * 0.95;
      const ang = -Math.PI / 2 + (espalhar / larguraUtil) * 1.2 + (Math.random() - 0.5) * 0.9;
      const vel = (95 + Math.random() * 195) * escalaTela;

      novasParticulas.push({
        tipo: 'brilho',
        x: ox,
        y: oy,
        vx: Math.cos(ang) * vel,
        vy: Math.sin(ang) * vel - 40 * escalaTela,
        grav: 110 * escalaTela,
        arrasto: 0.94,
        raio: (5.5 + Math.random() * 7.5) * escalaTela,
        cor: CORES_BRILHO[i % CORES_BRILHO.length],
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 4.5,
        atraso: Math.random() * 120,
        vida: 520 + Math.random() * 420,
      });
    }

    // 3. Flash suave e anel de brilho expandindo a partir do botao
    const novasOndas = [
      {
        x: cx,
        y: cy,
        rx0: Math.max(rect.width * 0.32, 48),
        ry0: Math.max(rect.height * 0.45, 20),
        rx1: Math.max(rect.width * 0.72, 130),
        ry1: Math.max(rect.height * 2.1, 88),
        vida: 340,
      },
    ];

    return { novasParticulas, novasOndas };
  }

  function dispararEfeito(botao) {
    const agora = performance.now();
    if (agora - ultimoInicio < 180) return;
    ultimoInicio = agora;

    const dialog = botao.closest('dialog.bn-janela.bn-diaria');
    const rect = botao.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    // Feedback visual tátil no botão e no cartão do dia
    botao.classList.remove('mesa-coletar-pop');
    void botao.offsetWidth;
    botao.classList.add('mesa-coletar-pop');
    window.setTimeout(() => botao.classList.remove('mesa-coletar-pop'), 520);

    const cardHoje = dialog ? dialog.querySelector('.bn-dia.hoje') : null;
    if (cardHoje) {
      cardHoje.classList.remove('mesa-dia-brilho');
      void cardHoje.offsetWidth;
      cardHoje.classList.add('mesa-dia-brilho');
      window.setTimeout(() => cardHoje.classList.remove('mesa-dia-brilho'), 560);
    }

    if (prefereMovimentoReduzido()) return;

    const palco = criarCanvasTopo(dialog);
    if (!palco) return;
    const { ctx, w, h } = palco;

    const { novasParticulas, novasOndas } = gerarParticulas(rect);
    particulas = novasParticulas;
    ondas = novasOndas;
    fadeInicio = 0;

    const t0 = performance.now();
    let tAnterior = t0;

    function quadro(tAtual) {
      const dt = Math.min((tAtual - tAnterior) / 1000, 0.05);
      tAnterior = tAtual;
      const decorrido = tAtual - t0;

      let multFade = 1;
      if (fadeInicio) {
        multFade = Math.max(0, 1 - (tAtual - fadeInicio) / 180);
        if (multFade <= 0) {
          limparCanvas();
          return;
        }
      }

      ctx.clearRect(0, 0, w, h);

      let aindaVivo = false;

      // Ondas / flash de brilho
      for (const onda of ondas) {
        const p = decorrido / onda.vida;
        if (p >= 1) continue;
        aindaVivo = true;
        const ease = 1 - Math.pow(1 - p, 3);
        const rx = onda.rx0 + (onda.rx1 - onda.rx0) * ease;
        const ry = onda.ry0 + (onda.ry1 - onda.ry0) * ease;
        const alpha = (1 - p) * 0.55 * multFade;

        ctx.save();
        ctx.translate(onda.x, onda.y);
        ctx.scale(1, ry / Math.max(rx, 1));
        const grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
        grad.addColorStop(0, `rgba(255, 245, 190, ${alpha * 0.7})`);
        grad.addColorStop(0.65, `rgba(255, 214, 92, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(255, 214, 92, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particulas
      for (const p of particulas) {
        const tLocal = decorrido - p.atraso;
        if (tLocal < 0) {
          aindaVivo = true;
          continue;
        }
        const progresso = tLocal / p.vida;
        if (progresso >= 1) continue;
        aindaVivo = true;

        // Fisica
        const fatorArrasto = Math.pow(p.arrasto, dt * 60);
        p.vx *= fatorArrasto;
        p.vy = p.vy * fatorArrasto + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        if (p.tipo === 'confete') {
          p.tilt += p.vTilt * dt;
          p.balanco += p.vBalanco * dt;
          p.x += Math.sin(p.balanco) * 26 * dt;

          const alpha = (progresso < 0.68 ? 1 : Math.max(0, 1 - (progresso - 0.68) / 0.32)) * multFade;
          const escalaEntrada = progresso < 0.08 ? 0.45 + (progresso / 0.08) * 0.55 : 1;
          const flipY = 0.25 + Math.abs(Math.cos(p.tilt)) * 0.75;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(escalaEntrada, escalaEntrada * flipY);
          ctx.fillStyle = p.cor;

          if (p.forma === 'circulo') {
            ctx.beginPath();
            ctx.arc(0, 0, p.largura * 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.forma === 'pilula') {
            const rw = p.largura;
            const rh = p.altura;
            const rr = Math.min(rw, rh) * 0.48;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(-rw / 2, -rh / 2, rw, rh, rr);
            } else {
              ctx.rect(-rw / 2, -rh / 2, rw, rh);
            }
            ctx.fill();
          } else {
            ctx.fillRect(-p.largura / 2, -p.altura / 2, p.largura, p.altura);
          }
          ctx.restore();
        } else {
          // Brilhinho de 4 pontas com cintilacao suave
          const pico = Math.sin(progresso * Math.PI);
          const cintilar = 0.72 + 0.28 * Math.sin(tLocal * 0.035);
          const alpha = Math.max(0, pico * cintilar) * multFade;
          const raio = p.raio * (0.45 + 0.7 * pico);

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.cor;
          ctx.shadowColor = 'rgba(255, 232, 130, 0.85)';
          ctx.shadowBlur = 8;
          desenharEstrela4Pontas(ctx, raio);
          ctx.restore();
        }
      }

      if (aindaVivo) {
        rafId = requestAnimationFrame(quadro);
      } else {
        limparCanvas();
      }
    }

    rafId = requestAnimationFrame(quadro);
  }

  // Captura o clique ANTES do handler do bundle desabilitar o botao (vs -> disabled=true)
  document.addEventListener(
    'click',
    (ev) => {
      const alvo = ev.target;
      if (!(alvo instanceof Element)) return;
      const botao = alvo.closest('dialog.bn-janela.bn-diaria button.bn-acao');
      if (!botao || botao.disabled) return;
      dispararEfeito(botao);
    },
    true
  );

  // Encerra suavemente se o usuario apertar Escape ou fechar o modal
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape' && canvasAtivo) {
        iniciarFadeSaida();
      }
    },
    true
  );

  document.addEventListener(
    'close',
    (ev) => {
      const alvo = ev.target;
      if (alvo instanceof Element && alvo.matches('dialog.bn-janela.bn-diaria') && canvasAtivo) {
        iniciarFadeSaida();
      }
    },
    true
  );

  // Gancho opcional para teste local / debug
  window.__mesaDispararConfeteRecompensa = dispararEfeito;
})();

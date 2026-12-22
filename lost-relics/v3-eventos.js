// Lost Relics Gameplay v3 — Item 5a: Colunas laterais de eventos na tela inicial + Barra destaque + Botao Colecao
(function (root) {
  'use strict';

  const MAX_COL = 4;

  function fmtShortTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
    return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function msUntilEndOfDay(now) {
    const d = new Date(now || Date.now());
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    return Math.max(1000, end - d.getTime());
  }

  function msUntilEndOfWeek(now) {
    const d = new Date(now || Date.now());
    const day = (d.getUTCDay() + 6) % 7; // Seg=0..Dom=6
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (7 - day));
    return Math.max(1000, end - d.getTime());
  }

  // Monta os itens das duas colunas laterais conforme eventos_colecao.json (max 4 por coluna, mais perto de acabar no topo)
  function buildEvents(ctx) {
    const { save, T, now, templeOpen, ticketUnlocked, ticketDue, canRestore, hasRescue, corridaStatus, colUnlocked, colProgress } = ctx;
    const t = now || Date.now();
    const dayRem = msUntilEndOfDay(t);
    const weekRem = msUntilEndOfWeek(t);

    const left = [];
    // 1. Corrida do Sol (abre na F40)
    if (corridaStatus && corridaStatus.unlocked) {
      const st = corridaStatus.state;
      const sealType = st === 'ended' ? 'terminou' : st === 'ready' ? 'pronto' : 'tempo';
      const sealText = st === 'ended' ? T('v3.event.ended') : st === 'ready' ? T('v3.event.open') : fmtShortTime(corridaStatus.remaining);
      const urgency = st === 'ended' ? 0 : st === 'active' ? corridaStatus.remaining : st === 'ready' ? 1000 : corridaStatus.remaining;
      left.push({
        id: 'corridaDoSol',
        icon: 'assets/v3/corrida_icone_evento.png',
        label: T('v3.corrida.title'),
        sealType,
        sealText,
        urgency,
        progress: st === 'active' ? Math.min(100, Math.round(((corridaStatus.myFlames || 0) / 30) * 100)) : (st === 'ended' ? 100 : 20),
        featuredText: st === 'active' ? (T('v3.corrida.title') + ' · ' + (corridaStatus.myFlames || 0)) : T('v3.corrida.title'),
        featuredTime: sealText,
      });
    }
    // 2. Jogada do Dia
    left.push({
      id: 'jogadaDoDia',
      icon: 'assets/v3/corrida_chama.png',
      label: T('v3.ev.daily'),
      sealType: 'tempo',
      sealText: fmtShortTime(dayRem),
      urgency: dayRem,
      progress: 40,
      featuredText: T('v3.ev.daily'),
      featuredTime: fmtShortTime(dayRem),
    });
    // 3. Dificil Semanal
    left.push({
      id: 'dificilSemanal',
      icon: 'assets/v1/selo_dificil.png',
      label: T('v3.ev.hardWeekly'),
      sealType: 'tempo',
      sealText: fmtShortTime(weekRem),
      urgency: weekRem,
      progress: 50,
      featuredText: T('v3.ev.hardWeekly'),
      featuredTime: fmtShortTime(weekRem),
    });
    // 4. Ticket Aventura
    if (ticketUnlocked) {
      left.push({
        id: 'ticket',
        icon: 'assets/inicio/icone_ticket_aventura.webp?v=84',
        label: T('home.ticket'),
        sealType: ticketDue ? 'pronto' : 'tempo',
        sealText: ticketDue ? T('v3.event.open') : fmtShortTime(dayRem),
        urgency: ticketDue ? 500 : dayRem + 1000,
      });
    }

    const right = [];
    // 1. Missoes / Restauracao
    right.push({
      id: 'missoes',
      icon: 'assets/v3/bau_ouro.png',
      label: T('home.missions'),
      sealType: canRestore ? 'pronto' : 'tempo',
      sealText: canRestore ? T('v3.event.open') : fmtShortTime(dayRem),
      urgency: canRestore ? 200 : dayRem + 2000,
    });
    // 2. Resgate do Filhote
    if (hasRescue || templeOpen) {
      right.push({
        id: 'resgateDoFilhote',
        icon: 'assets/santuario/mascote-2d/02-sprites-onca/corpo/corpo-em-pe-feliz.webp',
        label: T('v3.ev.rescue'),
        sealType: 'tempo',
        sealText: fmtShortTime(weekRem),
        urgency: weekRem - 1000,
      });
    }
    // 3. Horta
    right.push({
      id: 'horta',
      icon: 'assets/v3/colecao_medalhao_3_cacau.png',
      label: T('home.harvest'),
      locked: !templeOpen,
      sealType: templeOpen ? 'tempo' : 'tempo',
      sealText: templeOpen ? fmtShortTime(dayRem) : T('dock.at', { n: 10 }),
      urgency: templeOpen ? dayRem + 5000 : 9e12,
    });
    // 4. Santuario
    right.push({
      id: 'santuario',
      icon: 'assets/v3/colecao_medalhao_7_jaguar.png',
      label: T('home.sanctuary'),
      locked: !templeOpen,
      sealType: 'tempo',
      sealText: templeOpen ? fmtShortTime(weekRem) : T('dock.at', { n: 10 }),
      urgency: templeOpen ? weekRem + 5000 : 9.1e12,
    });

    left.sort((a, b) => a.urgency - b.urgency);
    right.sort((a, b) => a.urgency - b.urgency);

    const leftSlice = left.slice(0, MAX_COL);
    const rightSlice = right.slice(0, MAX_COL);
    const featured = leftSlice[0] || rightSlice[0] || null;

    return {
      left: leftSlice,
      right: rightSlice,
      featured,
      collection: { unlocked: !!colUnlocked, progress: colProgress || { owned: 0, total: 81 } },
    };
  }

  function ensureDom() {
    const mid = document.getElementById('hmMid');
    const sc = document.getElementById('screen-menu');
    if (!mid || !sc) return null;
    sc.classList.add('v3-events-on');
    let bar = document.getElementById('v3EvBar');
    if (!bar) {
      bar = document.createElement('button');
      bar.id = 'v3EvBar';
      bar.type = 'button';
      bar.className = 'v3-ev-bar';
      bar.innerHTML = '<div class="v3-ev-bar-track"><i class="v3-ev-bar-fill"></i></div><div class="v3-ev-bar-txt"></div><div class="v3-ev-bar-time"></div>';
      mid.appendChild(bar);
    }
    let colL = document.getElementById('v3EvLeft');
    if (!colL) {
      colL = document.createElement('div');
      colL.id = 'v3EvLeft';
      colL.className = 'v3-ev-col left';
      mid.appendChild(colL);
    }
    let colR = document.getElementById('v3EvRight');
    if (!colR) {
      colR = document.createElement('div');
      colR.id = 'v3EvRight';
      colR.className = 'v3-ev-col right';
      mid.appendChild(colR);
    }
    let colBtn = document.getElementById('v3ColBtn');
    if (!colBtn) {
      colBtn = document.createElement('button');
      colBtn.id = 'v3ColBtn';
      colBtn.type = 'button';
      colBtn.className = 'v3-col-btn';
      colBtn.hidden = true;
      colBtn.innerHTML = '<span class="v3-col-badge">0/81</span><i class="v3-col-dot" hidden>!</i>';
      mid.appendChild(colBtn);
    }
    return { bar, colL, colR, colBtn };
  }

  function renderCol(container, items, onOpen) {
    const key = JSON.stringify(items.map(i => [i.id,i.icon,i.locked,i.sealType,i.label]));
    if (container.dataset.list === key && container.children.length === items.length) {
      items.forEach((it,n) => {
        const b = container.children[n], seal = b.querySelector('.v3-ev-seal');
        if (seal.textContent === it.sealText) return;
        seal.textContent = it.sealText;
        b.setAttribute('aria-label', it.label + ' - ' + it.sealText);
      });
      return;
    }
    container.dataset.list = key;
    container.replaceChildren();
    for (const it of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'v3-ev-btn' + (it.locked ? ' locked' : '');
      b.dataset.ev = it.id;
      b.setAttribute('aria-label', it.label + ' — ' + it.sealText);
      b.innerHTML =
        '<img class="v3-ev-ic" alt="" src="' + it.icon + '">' +
        (it.locked ? '<img class="v3-ev-lock" alt="" src="assets/ui-lr/cadeado.webp">' : '') +
        '<span class="v3-ev-seal ' + it.sealType + '">' + it.sealText + '</span>';
      b.onclick = () => onOpen(it.id);
      container.appendChild(b);
    }
  }

  function paint(ctx, onOpen) {
    const dom = ensureDom();
    if (!dom) return;
    const data = buildEvents(ctx);
    renderCol(dom.colL, data.left, onOpen);
    renderCol(dom.colR, data.right, onOpen);

    if (data.featured) {
      dom.bar.hidden = false;
      dom.bar.setAttribute('aria-label', data.featured.label);
      dom.bar.querySelector('.v3-ev-bar-fill').style.width = (data.featured.progress || 30) + '%';
      dom.bar.querySelector('.v3-ev-bar-txt').textContent = data.featured.featuredText || data.featured.label;
      dom.bar.querySelector('.v3-ev-bar-time').textContent = data.featured.featuredTime || data.featured.sealText;
      dom.bar.onclick = () => onOpen(data.featured.id);
    } else {
      dom.bar.hidden = true;
    }

    dom.colBtn.hidden = !data.collection.unlocked;
    if (data.collection.unlocked) {
      dom.colBtn.setAttribute('aria-label', ctx.T('v3.col.title'));
      dom.colBtn.querySelector('.v3-col-badge').textContent = data.collection.progress.owned + '/81';
      dom.colBtn.querySelector('.v3-col-dot').hidden = !ctx.colAttention;
      dom.colBtn.onclick = () => onOpen('colecao');
    }
  }

  root.LREventos = { MAX_COL, fmtShortTime, buildEvents, paint };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LREventos;
})(typeof window !== 'undefined' ? window : globalThis);

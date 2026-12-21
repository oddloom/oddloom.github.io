// Ranking Mundial. O servidor ordena e identifica a linha pessoal, inclusive fora da lista.
(function (root) {
  'use strict';
  const copy = {
    pt: ['Ranking', 'Mundial', 'Local', 'Ainda não há jogadores no ranking.', 'Não foi possível carregar o ranking.', 'Tentar de novo', 'Escolha seu bicho', 'Ver perfil', 'Posição', 'Tucano', 'Macaco', 'Arara', 'Preguiça', 'Sapo'],
    en: ['Ranking', 'Global', 'Local', 'No players yet.', 'Could not load the ranking.', 'Try again', 'Pick your animal', 'View profile', 'Rank', 'Toucan', 'Monkey', 'Macaw', 'Sloth', 'Frog'],
    es: ['Ranking', 'Mundial', 'Local', 'Aún no hay jugadores.', 'No se pudo cargar el ranking.', 'Reintentar', 'Elige tu animal', 'Ver perfil', 'Puesto', 'Tucán', 'Mono', 'Guacamayo', 'Perezoso', 'Rana'],
    fr: ['Classement', 'Mondial', 'Local', 'Aucun joueur pour le moment.', 'Classement indisponible.', 'Réessayer', 'Choisis ton animal', 'Voir le profil', 'Rang', 'Toucan', 'Singe', 'Ara', 'Paresseux', 'Grenouille'],
    de: ['Rangliste', 'Weltweit', 'Lokal', 'Noch keine Einträge.', 'Rangliste nicht verfügbar.', 'Nochmal', 'Wähle dein Tier', 'Profil ansehen', 'Platz', 'Tukan', 'Affe', 'Ara', 'Faultier', 'Frosch'],
    it: ['Classifica', 'Mondiale', 'Locale', 'Ancora nessun giocatore.', 'Classifica non disponibile.', 'Riprova', 'Scegli il tuo animale', 'Vedi profilo', 'Posizione', 'Tucano', 'Scimmia', 'Ara', 'Bradipo', 'Rana'],
    id: ['Peringkat', 'Dunia', 'Lokal', 'Belum ada pemain.', 'Gagal memuat peringkat.', 'Coba lagi', 'Pilih hewanmu', 'Lihat profil', 'Posisi', 'Tukan', 'Monyet', 'Makaw', 'Kungkang', 'Katak'],
    ja: ['ランキング', '世界', '国内', 'まだ参加者がいません。', 'ランキングを読み込めませんでした。', '再試行', '動物を選ぼう', 'プロフィールを見る', '順位', 'オオハシ', 'サル', 'コンゴウインコ', 'ナマケモノ', 'カエル'],
    hi: ['रैंकिंग', 'विश्व', 'स्थानीय', 'अभी कोई खिलाड़ी नहीं है।', 'रैंकिंग लोड नहीं हो सकी।', 'फिर कोशिश करें', 'अपना जानवर चुनें', 'प्रोफ़ाइल देखें', 'स्थान', 'टूकन', 'बंदर', 'मकाउ', 'स्लॉथ', 'मेंढक'],
  };
  const strings = () => copy[root.I18N?.lang] || copy.en;
  const animals = ['tucano', 'macaco', 'arara', 'preguica', 'sapo'];
  // Catálogo unificado (1..10): 1..8 do Perfil (inclui 2=arara, 3=macaco, 4=tucano) + 9=preguiça, 10=sapo.
  const avatars = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const pfToAnimal = { 2: 'arara', 3: 'macaco', 4: 'tucano', 9: 'preguica', 10: 'sapo' };
  const animalToPf = { arara: 2, macaco: 3, tucano: 4, preguica: 9, sapo: 10 };
  const medals = ['ouro','prata','bronze'];
  const picture = (id, srcOf) => {
    const n = avatars.includes(+id) ? +id : (animalToPf[id] || 4);
    if (typeof srcOf === 'function') return srcOf(n);
    if (n === 9) return 'assets/ranking/preguica.webp';
    if (n === 10) return 'assets/ranking/sapo.webp';
    return 'assets/ui-lr/perfil/avatar-0' + n + '-128.webp';
  };
  const avatarOf = (p) => {
    if (p && avatars.includes(+p.pf)) return +p.pf;
    if (p && animalToPf[p.animal]) return animalToPf[p.animal];
    return 4;
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  function button(cls, label, action) {
    const b = el('button',cls);
    b.type = 'button';
    b.setAttribute('aria-label',label);
    b.onclick = action;
    return b;
  }
  function portrait(id, srcOf) {
    const frame = el('span','lrw-portrait'), face = el('img','');
    face.src = picture(id, srcOf);
    face.alt = '';
    frame.append(face);
    return frame;
  }
  function flag(code) {
    const e = el('span','lrw-flag');
    if (!/^[A-Z]{2}$/.test(code || '') || code === 'XX') return e;
    e.setAttribute('aria-label',code);
    e.dataset.cc = code;
    e.textContent = String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));
    return e;
  }

  let back;
  function open(api) {
    if (back) return;
    const s = strings(), state = api.state(), rootEl = el('section','lrw');
    rootEl.id = 'lr-ranking';
    rootEl.setAttribute('role','dialog');
    rootEl.setAttribute('aria-modal','true');
    rootEl.setAttribute('aria-label',s[0]);
    rootEl.innerHTML =
      '<div class="lrw-stage"><div class="lrw-head"><div class="lrw-coins"><b></b></div>' +
      '<div class="lrw-banner"><svg viewBox="0 0 865 325" aria-hidden="true">' +
      '<defs><path id="lrw-curve" d="M 145 77 Q 432 25 720 77"/></defs>' +
      '<text text-anchor="middle"><textPath href="#lrw-curve" startOffset="50%"></textPath></text></svg></div>' +
      '<div class="lrw-tabs"><button type="button" aria-pressed="true"><i></i><b></b></button>' +
      '<button type="button" disabled><i></i><b></b></button></div></div>' +
      '<div class="lrw-list" tabindex="0" role="list"></div><div class="lrw-mine"></div><nav class="lrw-nav"></nav></div>';
    const q = sel => rootEl.querySelector(sel);
    const stage = q('.lrw-stage'), list = q('.lrw-list'), mine = q('.lrw-mine');
    const click = () => api.sound?.play('click');
    const prevFocus = document.activeElement;
    let picker, pending, rows = [], mineData, raf = 0;
    const escape = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); } };
    function exit(key) {
      click();
      cancelAnimationFrame(raf);
      pending?.abort();
      observer.disconnect();
      document.removeEventListener('keydown',escape,true);
      rootEl.remove();
      back = null;
      if (key) api.navigate(key);
      else { api.close(); prevFocus?.focus({preventScroll:true}); }
    }
    back = () => {
      if (picker) { picker.remove(); picker = null; mine.querySelector('button')?.focus(); }
      else exit();
      return true;
    };
    const close = button('lrw-close', api.T('close'), () => exit());
    q('.lrw-head').append(close);
    const counter = q('.lrw-coins b');
    counter.textContent = root.I18N?.num ? root.I18N.num(state.coins) : Number(state.coins || 0).toLocaleString(root.I18N?.locale || 'en-US');
    if (counter.textContent.length > 7) counter.style.fontSize = (27 / counter.textContent.length) + 'cqw';
    q('textPath').textContent = s[0];
    q('.lrw-tabs button b').textContent = s[1];
    q('.lrw-tabs button:disabled b').textContent = s[2];
    q('.lrw-tabs button').onclick = () => { click(); list.scrollTop = 0; };
    root.LRHome.screenNav(q('.lrw-nav'), { ...state.labels, champions: s[0] }, 'champions', (key) => {
      if (key === 'champions') { click(); list.scrollTop = 0; }
      else if (!api.blocked?.(key)) exit(key);
    });
    const avatarLabel = (n) => {
      const a = pfToAnimal[n];
      const idx = a ? animals.indexOf(a) : -1;
      return idx >= 0 ? s[9 + idx] : api.T('pf.av', { n });
    };
    const myCurrentAv = () => {
      const local = api.avatar();
      if (api.avatarSet?.() && avatars.includes(+local)) return +local;
      if (mineData) return avatarOf(mineData);
      return avatars.includes(+local) ? +local : 4;
    };
    function pick() {
      if (!mineData) return exit('profile');
      click();
      picker = el('div','lrw-picker');
      const card = el('div','lrw-pick-card');
      card.append(el('strong','',api.T('pf.avatar') || s[6]));
      const choices = el('div','lrw-choices');
      const cur = myCurrentAv();
      avatars.forEach((av) => {
        const b = button('', avatarLabel(av), () => {
          back();
          if (av !== cur) {
            api.setAvatar?.(av);
            if (mineData) { mineData.pf = av; if (pfToAnimal[av]) mineData.animal = pfToAnimal[av]; }
            pin();
            load(av);
          }
        });
        b.setAttribute('aria-pressed', String(av === cur));
        b.append(portrait(av, api.avatarSrc));
        choices.append(b);
      });
      const cancel = button('lrw-small',api.T('close'),back);
      cancel.textContent = api.T('close');
      card.append(choices,cancel);
      picker.append(card);
      picker.onclick = e => { if (e.target === picker) back(); };
      stage.append(picker);
      cancel.focus();
    }
    function row(p, self = false) {
      const rank = p.rank, metal = !self && medals[rank-1];
      const item = el('div','lrw-row ' + (self ? 'lrw-self' : metal ? 'lrw-podium lrw-' + metal : 'lrw-normal'));
      if (!self) item.setAttribute('role','listitem');
      const position = !rank ? '–' : rank > 1000 ? '1000+' : String(rank);
      const number = el('b','lrw-place',position);
      if (position.length >= 4) number.classList.add('lrw-long');
      number.setAttribute('aria-label',s[8]+' '+position);
      const face = portrait(self ? myCurrentAv() : avatarOf(p), api.avatarSrc);
      const name = el('b','lrw-name',p.name);
      name.dir = 'auto';
      name.title = p.name;
      // "Fase N" é sempre a fase atual (a do botão da Home); a ordem do ranking é pela fase vencida
      const atual = self ? state.level : Math.min((p.won || 0) + 1, root.LEVELS?.length || Infinity);
      const level = el('b','lrw-level', api.T('level') + ' ' + atual);
      item.append(number, face, name, flag(p.country), level);
      if (self) {
        item.append(button('lrw-animal',mineData ? (api.T('pf.avatar') || s[6]) : s[7],pick), button('lrw-profile',s[7],()=>exit('profile')));
      }
      return item;
    }
    function pin() {
      const av = myCurrentAv();
      const fallback = {name:api.name() || api.T('rank.you'),level:state.level, pf: av, animal: pfToAnimal[av] || 'tucano'};
      mine.replaceChildren(row(mineData || fallback,true));
    }
    // Só monta a janela visível e uma pequena margem. As três medalhas têm altura própria.
    const lead = el('div','lrw-lead'), pad = el('div','lrw-pad');
    let first = -1, last = -1, step = 0;
    function draw() {
      raf = 0;
      if (!rows.length || !step) return;
      const h = step;
      const offset = list.scrollTop - lead.offsetHeight;
      const a = Math.max(0, Math.floor(offset / h) - 4);
      const b = Math.min(rows.length - 3, Math.ceil((offset + list.clientHeight) / h) + 5);
      if (a === first && b === last) return;
      first = a; last = b;
      const visible = document.createDocumentFragment();
      for (let i=a;i<b;i++) {
        const item = row(rows[i+3]);
        item.style.top = i*h+'px';
        item.setAttribute('aria-posinset',i+4);
        item.setAttribute('aria-setsize',rows.length);
        visible.append(item);
      }
      pad.replaceChildren(visible);
    }
    function layout() {
      if (!rows.length) return;
      // Com o painel maior, reduza só os intervalos se isso fizer a 10ª linha caber inteira.
      const bounds = list.getBoundingClientRect(), width = bounds.width;
      const height = bounds.height - parseFloat(getComputedStyle(list).paddingBottom);
      const rowHeight = width * 152 / 1399;
      let gap = width * 6 / 861;
      if (rows.length >= 10) {
        const podium = Array.from(lead.children).reduce((sum, r) => sum + r.getBoundingClientRect().height, 0);
        const room = (height - podium - 7 * rowHeight - .4) / 9;
        if (room >= .5) gap = Math.min(gap, room);
      }
      lead.style.setProperty('--lrw-gap', gap + 'px');
      step = rowHeight + gap;
      pad.style.height = Math.max(0,rows.length-3) * step + 'px';
      first = -1;
      draw();
    }
    const observer = new ResizeObserver(layout);
    list.onscroll = () => { if (!raf) raf = requestAnimationFrame(draw); };
    function message(error) {
      const box = el('div','lrw-status');
      if (!error && !pending) box.append(el('p','',s[3]));
      else if (error) {
        const retry = button('lrw-small',s[5],()=>load());
        retry.textContent = s[5];
        box.append(el('p','',s[4]),retry);
      } else {
        const logo = el('img','lrw-loading');
        logo.src = 'assets/ui-lr/carregamento/logo-branco.svg';
        logo.alt = api.T('weekly.loading');
        box.append(logo);
      }
      list.replaceChildren(box);
    }
    async function load(pickedAv) {
      const controller = new AbortController(), pos = pickedAv ? list.scrollTop : 0;
      pending?.abort();
      pending = controller;
      const timeout = setTimeout(()=>controller.abort(),10000);
      rows = [];
      message(false);
      try {
        const opts = { signal: controller.signal };
        if (avatars.includes(+pickedAv)) {
          opts.pf = +pickedAv;
          if (pfToAnimal[+pickedAv]) opts.animal = pfToAnimal[+pickedAv];
        } else if (animals.includes(pickedAv)) {
          opts.animal = pickedAv;
        }
        const result = await api.fetchBoard(opts);
        if (!rootEl.isConnected || pending !== controller) return;
        if (!Array.isArray(result?.rows)) throw Error('ranking');
        rows = result.rows.slice(0,1000);
        mineData = result.me || null;
        if (mineData) api.onMe?.(mineData);
        pin();
        pending = null;
        if (!rows.length) return message(false);
        lead.replaceChildren(...rows.slice(0,3).map(p => row(p)));
        list.replaceChildren(lead,pad);
        layout();
        list.scrollTop = pos;
        draw();
      } catch (err) {
        if (rootEl.isConnected && pending === controller) { pending = null; message(true); }
      } finally { clearTimeout(timeout); }
    }
    document.body.append(rootEl);
    document.addEventListener('keydown',escape,true);
    observer.observe(list);
    pin();
    rootEl.tabIndex = -1;
    rootEl.focus({preventScroll:true});
    load();
  }
  root.LRRanking = { open, title:()=>strings()[0], handleBack:()=>back ? back() : false };
})(window);

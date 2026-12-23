/* Restaurar o templo (Mundo 1 e 2): regra do diamante azul + tela + animação do teste aprovado pelo Moa (teste.html).
 * Arquivo isolado (não mexe em game.js). Arte e posições vêm de restaurar-data.js (tools/gerar-restaurar.js).
 *
 * Contrato com o game.js:
 *   LRRestaurar.open({ getSave, persist, T, sound, close, world })  abre a tela (botão do templo / do diamante azul)
 *   LRRestaurar.reward(save, levelId, bonus) -> 0|1|4   Diamantes azuis só na 1ª vitória da fase. Só mexe no save (não grava nem anima).
 *   LRRestaurar.fly(n, from, { save, delay })   ganho voando até o saldo: elemento com [data-lr-blue] na tela (ou uma plaquinha no topo).
 *                                               Toda vez que reward() devolver n > 0, chame fly(n, <onde nasceu>, { save }).
 *   LRRestaurar.sync(save)                      arruma o save e recalcula save.blue (ex.: depois de carregar ou juntar saves)
 *   LRRestaurar.refresh()                       redesenha a tela aberta (ex.: depois de juntar com a nuvem)
 *   LRRestaurar.isOpen() / handleBack() / close()
 *   LRRestaurar.world(levelId)                  mundo da fase: 1–10, 11–20, 21–30, depois de 20 em 20
 *
 * Save:
 *   save.blue       saldo (inteiro). Sempre = soma de blueWins − soma dos gastos; nunca some direto nele.
 *   save.blueWins   { "<fase>": 1 } o que já pagou (outra fonte no futuro: chave própria, ex. "evt:natal": 3)
 *   save.restaurar  { "<mundo>": { p: [etapa 1..5 de cada peça], g: diamantes gastos neste templo } }
 * A peça é paga e gravada como pronta ANTES da animação: fechar o jogo no meio não cobra de novo nem desfaz.
 */
(function (root) {
  'use strict';
  const D = () => root.LR_RESTAURAR_DATA;
  const ETAPAS = 5;
  // Quem já jogava antes do templo ganha 1 por fase já vencida, uma vez, ao abrir a tela (com a animação).
  // Usa a mesma chave da fase, então nunca soma duas vezes. Para desligar: false.
  const RETRO = false; // 12/12: sem retroativo até o Moa pedir
  const whole = (v) => Math.max(0, Math.floor(+v || 0));
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  // ---------- regra (sem tela; testada em tools/testes-restaurar.js) ----------
  function world(level) {
    const l = Math.max(1, Math.floor(+level || 1));
    return l <= 30 ? Math.ceil(l / 10) : 3 + Math.ceil((l - 30) / 20);
  }
  const templeWorlds = () => Object.keys((D() && D().mundos) || {}).map(Number).sort((a, b) => a - b);
  const hasTemple = (w) => !!(D() && D().mundos[w]);
  // Áreas do mapa (ex.: '1:2' = mundo 1, área 2): mesma tela e mesma regra dos templos,
  // mas sem páginas irmãs, sem "em breve" e sem trava de mundo (o mapa controla o acesso).
  const areaKeys = () => Object.keys((D() && D().areas) || {});
  const hasArea = (k) => !!(D() && D().areas && D().areas[k]);
  const worldData = (w) => (hasArea(w) ? D().areas[w] : (D() && D().mundos && D().mundos[w]));
  const curWorld = (save) => world(Math.max(1, whole(save && save.unlocked)));
  const templeDone = (save, w) => { const m = worldData(w); return !!m && restoredCount(temple(save, w)) >= m.pecas.length; };
  // Trava na regra de negócio (não só na tela): Área 2 ('1:2') e Mundo 2+ exigem a área/templo anterior 100% concluído.
  function lockReason(save, w) {
    if (typeof w === 'string' && hasArea(w)) {
      const m = /^(\d+):(\d+)$/.exec(w);
      if (m) {
        const mw = +m[1], ai = +m[2];
        if(ai===1 && mw>1 && !templeDone(save,(mw-1)+':8')) return 'prev';
        if (ai > 1) {
          const prev = ai === 2 && mw === 1 ? mw : mw + ':' + (ai - 1);
          if (worldData(prev) && !templeDone(save, prev)) return 'prev';
        }
      }
      return '';
    }
    if (typeof w === 'number') {
      if (w > 1 && hasTemple(w - 1) && !templeDone(save, w - 1)) return 'prev';
      if (w > curWorld(save)) return 'world';
    }
    return '';
  }
  const isLocked = (save, w) => !!lockReason(save, w);

  function temple(save, w) {
    const m = worldData(w);
    if (!obj(save.restaurar)) save.restaurar = {};
    let t = save.restaurar[w];
    if (!obj(t)) t = save.restaurar[w] = { p: [], g: 0 };
    // O registro numerico conserva gastos e obras sem correspondente. Somente o poco
    // e a serpente esquerda representam obras antigas.
    if(w==='2:2' && Array.isArray(save.restaurar[2]?.p)){
      if(!Array.isArray(t.p)) t.p=[];
      const source=D().mundos[2].pecas;
      const ids={poco:'poco',serpente_esq:'serpentes'};
      m.pecas.forEach(({id},i)=>{
        const j=source.findIndex(p=>p.id===ids[id]);
        if(j>=0 && save.restaurar[2].p[j]>=2)t.p[i]=ETAPAS;
      });
    }
    if (typeof w === 'string' && save.areaProgress) {
      if (!Array.isArray(t.p)) t.p=[];
      m.pecas.forEach((_,i)=>{if(save.areaProgress[w+':'+(i+1)]===1)t.p[i]=ETAPAS;});
    }
    const p = Array.isArray(t.p) ? t.p : [];
    // etapa 2–4 gravada = já pago: fica pronta (a animação é só visual)
    t.p = m.pecas.map((_, i) => (Math.floor(+p[i] || 1) >= 2 ? ETAPAS : 1));
    t.g = whole(t.g);
    return t;
  }
  const restoredCount = (t) => t.p.filter((v) => v >= ETAPAS).length;
  const nextPiece = (t) => t.p.findIndex((v) => v < ETAPAS);
  function earned(save) { let n = 0; for (const k in save.blueWins) n += whole(save.blueWins[k]); return n; }
  function spent(save) { let n = 0; for (const k in save.restaurar) n += whole(obj(save.restaurar[k]) && save.restaurar[k].g); return n; }

  function sync(save) {
    if (!obj(save)) return 0;
    if (!obj(save.blueWins)) save.blueWins = {};
    if (!obj(save.restaurar)) save.restaurar = {};
    for (const w of templeWorlds()) temple(save, w);
    for (const k of areaKeys()) temple(save, k);
    const base = root.LR?.blueFloor?.(save);
    if (base) save.blueFloor = base;
    const gross = base ? Math.max(earned(save), root.LR.floorValue(base, save.blueWins)) : earned(save);
    save.blue = Math.max(0, gross - spent(save));
    return save.blue;
  }

  function retro(save) {
    if (!RETRO || !obj(save)) return 0;
    sync(save);
    let n = 0;
    const add = (id) => { const k = String(id); if (!save.blueWins[k]) { save.blueWins[k] = 1; n++; } };
    for (let i = 1; i < whole(save.unlocked); i++) add(i);
    if (obj(save.stars)) for (const k in save.stars) if (/^[1-9]\d*$/.test(k) && +save.stars[k] > 0) add(+k);
    if (n) sync(save);
    return n;
  }

  function reward(save, levelId, bonus) {
    if (!obj(save)) return 0;
    const id = Number(levelId);
    if (!Number.isInteger(id) || id < 1) return 0;
    if (save.unlocked != null && id > Math.max(1, whole(save.unlocked))) return 0; // fase que ainda nem abriu
    sync(save);
    const k = String(id);
    if (save.blueWins[k] || id <= save.blueFloor?.through) return 0;
    let amount = 1;
    if (bonus && typeof bonus === 'object') {
      const base = bonus.amount != null ? whole(bonus.amount)
        : (bonus.diff === 'superhard' ? 3 : bonus.diff === 'hard' ? 2 : 1) + whole(bonus.extra);
      amount = Math.max(1, Math.min(6, bonus.double ? base * 2 : base));
    } else if (bonus === 3) {
      amount = 4;
    } else if (typeof bonus === 'number' && bonus >= 1) {
      amount = Math.max(1, Math.min(6, whole(bonus)));
    }
    save.blueWins[k] = amount;
    sync(save);
    return save.blueWins[k];
  }

  // paga e grava a peça i do mundo w (só a próxima da ordem; sem saldo não debita nada)
  // Opcao M2: somente gastos comprovados e sem equivalente. Uma chave por conta/era.
  function refundLegacyM2(save) {
    const old=save.restaurar?.[2],key='refund:m2:legacy';
    const credited=save.blueWins?.[key] || 0;
    if(!Number.isSafeInteger(credited)||credited<0)return 0;
    if(credited) save.areaProgress={...save.areaProgress,'refund:m2':1};
    else if(save.areaProgress?.['refund:m2']===1)return 0;
    if (!Array.isArray(old?.p)||!Number.isSafeInteger(old.g)) return 0;
    const pieces=D().mundos[2].pecas;
    if(old.p.length>pieces.length)return 0;
    const paid=pieces.filter((p,i)=>old.p[i]>=2);
    const sum=list=>list.reduce((n,p)=>n+p.custo,0);
    if(sum(paid)!==old.g)return 0;
    const value=sum(paid.filter(p=>['ponte','santuario','jardim'].includes(p.id)));
    if(value<=credited)return 0;
    sync(save); // capture legacy balance before the first receipt
    save.areaProgress={...save.areaProgress,'refund:m2':1};
    save.blueWins={...save.blueWins,[key]:value};
    sync(save);
    return value-credited;
  }
  function restore(save, w, i) {
    if (!obj(save) || !worldData(w)) return { ok: false, why: 'mundo' };
    sync(save);
    if (isLocked(save, w)) return { ok: false, why: 'bloqueado' };
    const t = temple(save, w), nx = nextPiece(t);
    if (nx < 0 || i !== nx) return { ok: false, why: 'ordem' };
    const cost = whole(worldData(w).pecas[i].custo);
    if (save.blue < cost) return { ok: false, why: 'falta', falta: cost - save.blue };
    t.p[i] = ETAPAS;
    t.g += cost;
    sync(save);
    return { ok: true, custo: cost };
  }

  function status(save, w) {
    if (!worldData(w)) return { soon: true, world: w };
    sync(save);
    const t = temple(save, w), nx = nextPiece(t), pecas = worldData(w).pecas;
    const cost = nx < 0 ? 0 : whole(pecas[nx].custo);
    const whyLock = lockReason(save, w);
    return { world: w, total: pecas.length, done: restoredCount(t), next: nx, cost, falta: Math.max(0, cost - save.blue), locked: !!whyLock, lockReason: whyLock || null, stages: t.p.slice() };
  }

  // ---------- textos (9 idiomas; nada de texto na arte) ----------
  const STR = {
    pt: { t1: 'Templo da Onça', t2: 'Santuário da Água', w: 'Mundo {n}', go: 'Restaurar', falta: 'Faltam {n}', falta1: 'Falta {n}', hint: 'Vença fases para ganhar diamantes azuis', soon: 'Em breve', soonSub: 'Novos templos estão a caminho. Seus diamantes azuis ficam guardados.', lock: 'Chegue ao Mundo {n} para restaurar este templo', lockPrev: 'Conclua a área anterior para liberar esta reforma', done: 'Templo restaurado!', blue: 'Diamantes azuis', prev: 'Anterior', next: 'Próximo', cost: 'Restaurar por {n} diamantes azuis', cost1: 'Restaurar por {n} diamante azul' },
    en: { t1: 'Jaguar Temple', t2: 'Water Sanctuary', w: 'World {n}', go: 'Restore', falta: 'Need {n} more', falta1: 'Need {n} more', hint: 'Win levels to earn blue diamonds', soon: 'Coming soon', soonSub: 'New temples are on the way. Your blue diamonds are kept safe.', lock: 'Reach World {n} to restore this temple', lockPrev: 'Complete the previous area to unlock this restoration', done: 'Temple restored!', blue: 'Blue diamonds', prev: 'Previous', next: 'Next', cost: 'Restore for {n} blue diamonds', cost1: 'Restore for {n} blue diamond' },
    es: { t1: 'Templo del Jaguar', t2: 'Santuario del Agua', w: 'Mundo {n}', go: 'Restaurar', falta: 'Faltan {n}', falta1: 'Falta {n}', hint: 'Gana niveles para conseguir diamantes azules', soon: 'Próximamente', soonSub: 'Nuevos templos en camino. Tus diamantes azules quedan guardados.', lock: 'Llega al Mundo {n} para restaurar este templo', lockPrev: 'Completa la zona anterior para desbloquear esta reforma', done: '¡Templo restaurado!', blue: 'Diamantes azules', prev: 'Anterior', next: 'Siguiente', cost: 'Restaurar por {n} diamantes azules', cost1: 'Restaurar por {n} diamante azul' },
    fr: { t1: 'Temple du Jaguar', t2: "Sanctuaire de l'Eau", w: 'Monde {n}', go: 'Restaurer', falta: 'Encore {n}', falta1: 'Encore {n}', hint: 'Gagne des niveaux pour obtenir des diamants bleus', soon: 'Bientôt', soonSub: 'De nouveaux temples arrivent. Tes diamants bleus restent gardés.', lock: 'Atteins le Monde {n} pour restaurer ce temple', lockPrev: 'Termine la zone précédente pour débloquer cette restauration', done: 'Temple restauré !', blue: 'Diamants bleus', prev: 'Précédent', next: 'Suivant', cost: 'Restaurer pour {n} diamants bleus', cost1: 'Restaurer pour {n} diamant bleu' },
    de: { t1: 'Jaguartempel', t2: 'Wasserheiligtum', w: 'Welt {n}', go: 'Restaurieren', falta: 'Noch {n}', falta1: 'Noch {n}', hint: 'Gewinne Level, um blaue Diamanten zu bekommen', soon: 'Demnächst', soonSub: 'Neue Tempel sind unterwegs. Deine blauen Diamanten bleiben gespeichert.', lock: 'Erreiche Welt {n}, um diesen Tempel zu restaurieren', lockPrev: 'Schließe das vorherige Gebiet ab, um diese Restaurierung freizuschalten', done: 'Tempel restauriert!', blue: 'Blaue Diamanten', prev: 'Zurück', next: 'Weiter', cost: 'Für {n} blaue Diamanten restaurieren', cost1: 'Für {n} blauen Diamanten restaurieren' },
    it: { t1: 'Tempio del Giaguaro', t2: "Santuario dell'Acqua", w: 'Mondo {n}', go: 'Restaura', falta: 'Mancano {n}', falta1: 'Manca {n}', hint: 'Vinci livelli per ottenere diamanti blu', soon: 'Prossimamente', soonSub: 'Nuovi templi in arrivo. I tuoi diamanti blu restano al sicuro.', lock: 'Raggiungi il Mondo {n} per restaurare questo tempio', lockPrev: 'Completa la zona precedente per sbloccare questo restauro', done: 'Tempio restaurato!', blue: 'Diamanti blu', prev: 'Precedente', next: 'Successivo', cost: 'Restaura per {n} diamanti blu', cost1: 'Restaura per {n} diamante blu' },
    id: { t1: 'Kuil Jaguar', t2: 'Tempat Suci Air', w: 'Dunia {n}', go: 'Pulihkan', falta: 'Kurang {n}', falta1: 'Kurang {n}', hint: 'Menangkan level untuk dapat berlian biru', soon: 'Segera hadir', soonSub: 'Kuil baru segera hadir. Berlian birumu tetap tersimpan.', lock: 'Capai Dunia {n} untuk memulihkan kuil ini', lockPrev: 'Selesaikan area sebelumnya untuk membuka pemulihan ini', done: 'Kuil dipulihkan!', blue: 'Berlian biru', prev: 'Sebelumnya', next: 'Berikutnya', cost: 'Pulihkan dengan {n} berlian biru', cost1: 'Pulihkan dengan {n} berlian biru' },
    ja: { t1: 'ジャガーの神殿', t2: '水の聖域', w: 'ワールド{n}', go: '修復する', falta: 'あと{n}個', falta1: 'あと{n}個', hint: 'ステージをクリアして青いダイヤを集めよう', soon: '近日公開', soonSub: '新しい神殿を準備中。青いダイヤはそのまま貯まります。', lock: 'ワールド{n}に着くとこの神殿を修復できます', lockPrev: '前のエリアを完成させるとこの修復が解放されます', done: '神殿が修復された！', blue: '青いダイヤ', prev: '前へ', next: '次へ', cost: '青いダイヤ{n}個で修復', cost1: '青いダイヤ{n}個で修復' },
    hi: { t1: 'जगुआर मंदिर', t2: 'जल मंदिर', w: 'दुनिया {n}', go: 'मरम्मत करें', falta: '{n} और चाहिए', falta1: '{n} और चाहिए', hint: 'नीले हीरे पाने के लिए लेवल जीतें', soon: 'जल्द आ रहा है', soonSub: 'नए मंदिर आ रहे हैं। आपके नीले हीरे सुरक्षित रहेंगे।', lock: 'इस मंदिर की मरम्मत के लिए दुनिया {n} तक पहुँचें', lockPrev: 'इस मरम्मत को खोलने के लिए पिछला क्षेत्र पूरा करें', done: 'मंदिर की मरम्मत पूरी!', blue: 'नीले हीरे', prev: 'पिछला', next: 'अगला', cost: '{n} नीले हीरों में मरम्मत करें', cost1: '{n} नीले हीरे में मरम्मत करें' },
  };
  function lang() { return (root.I18N && root.I18N.lang) || 'pt'; }
  function tr(k, vars) {
    const L = lang();
    let s = (STR[L] && STR[L][k]) || STR.en[k] || k;
    for (const v in vars || {}) s = s.split('{' + v + '}').join(vars[v]);
    return s;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Áreas do mapa: nome pela chave de tradução do mapa-mundo.js (pt do config é a referência).
  const areaName = (k) => {
    const a = D().areas[k], t = root.LRMapa && root.LRMapa.translate;
    return (t && a.nome_chave ? t(a.nome_chave, lang()) : a.nome) || '';
  };
  const partName = (cfg) => {
    const t = root.LRMapa && root.LRMapa.translate;
    return (t && cfg.nome_chave ? t(cfg.nome_chave, lang()) : cfg.nome) || '';
  };
  const titleOf = (w) => hasArea(w) ? areaName(w) : (hasTemple(w) && STR.pt['t' + w] ? tr('t' + w) : tr('w', { n: w }));

  // ---------- sons do teste (sintetizados; respeitam o "efeitos" desligado do jogo) ----------
  let AC = null, master = null;
  function ac() {
    try {
      if (!AC) { AC = new (root.AudioContext || root.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.6; master.connect(AC.destination); }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { AC = null; }
    return AC;
  }
  function sfxOn() {
    const s = (S && S.opts.sound) || root.Sound;
    if (s && s.sfx === false) return false;
    try { return !(root.LRStorage && root.LRStorage.getItem('lostrelics.sfx') === '0'); } catch (e) { return true; }
  }
  const R = (a, b) => a + Math.random() * (b - a);
  function noiseBuf(a, secs, shape) { const len = Math.max(1, Math.floor(a.sampleRate * secs)), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * shape(i, len); return buf; }
  const SND = {
    thud(v = 1) {
      const a = ac(); if (!a || !sfxOn()) return; const t = a.currentTime;
      const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
      g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); o.connect(g).connect(master); o.start(t); o.stop(t + 0.45);
      const n = a.createBufferSource(); n.buffer = noiseBuf(a, 0.35, (i, l) => Math.pow(1 - i / l, 3)); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const ng = a.createGain(); ng.gain.value = 0.6 * v; n.connect(f).connect(ng).connect(master); n.start(t);
    },
    plim(notes = [1318.5, 1975.5, 2637]) {
      const a = ac(); if (!a || !sfxOn()) return; const t = a.currentTime;
      notes.forEach((fr, i) => { const dl = i * 0.09, o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = fr; g.gain.setValueAtTime(0, t + dl); g.gain.linearRampToValueAtTime(0.22, t + dl + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dl + 0.9); o.connect(g).connect(master); o.start(t + dl); o.stop(t + dl + 1); });
    },
    clack() {
      const a = ac(); if (!a || !sfxOn()) return; const t = a.currentTime;
      const n = a.createBufferSource(); n.buffer = noiseBuf(a, 0.12, (i, l) => Math.pow(1 - i / l, 6)); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = R(700, 1300); f.Q.value = 2;
      const g = a.createGain(); g.gain.value = 0.9; n.connect(f).connect(g).connect(master); n.start(t);
      const o = a.createOscillator(), og = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(R(180, 260), t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
      og.gain.setValueAtTime(0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(og).connect(master); o.start(t); o.stop(t + 0.16);
    },
    splash() {
      const a = ac(); if (!a || !sfxOn()) return; const t = a.currentTime, sr = a.sampleRate;
      const n = a.createBufferSource(); n.buffer = noiseBuf(a, 0.9, (i, l) => Math.min(1, i / (sr * 0.05)) * Math.pow(1 - i / l, 2)); const f = a.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.setValueAtTime(1800, t); f.frequency.linearRampToValueAtTime(900, t + 0.9); f.Q.value = 0.8; const g = a.createGain(); g.gain.value = 0.5; n.connect(f).connect(g).connect(master); n.start(t);
    },
    rustle() {
      const a = ac(); if (!a || !sfxOn()) return; const t = a.currentTime;
      const n = a.createBufferSource(); n.buffer = noiseBuf(a, 0.4, (i, l) => Math.sin(Math.PI * i / l) * 0.5); const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
      const g = a.createGain(); g.gain.value = 0.35; n.connect(f).connect(g).connect(master); n.start(t);
    },
  };

  // ---------- ganho de diamante azul voando até o saldo (mesmo visual do ganho de moedas/diamantes do jogo) ----------
  const blueImg = () => (D() && D().hud.diamante.src) || 'assets/ui-lr/diamante.webp';
  const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rectOf = (el) => { if (!el || !el.isConnected) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
  let G = null; // ganho em andamento: { save, hidden, shown, pill, iv, doneAt }
  function gainLayer() {
    let l = document.getElementById('gainLayer');
    if (!l) { l = document.createElement('div'); l.id = 'gainLayer'; l.setAttribute('aria-hidden', 'true'); l.innerHTML = '<div class="gain-pills"></div>'; document.body.appendChild(l); }
    if (!l.querySelector('.gain-pills')) l.insertAdjacentHTML('afterbegin', '<div class="gain-pills"></div>');
    return l;
  }
  function blueTarget() {
    const open = S && S.root && S.root.isConnected;
    const list = open ? S.root.querySelectorAll('[data-lr-blue]') : document.querySelectorAll('[data-lr-blue]');
    for (const el of list) { const r = rectOf(el); if (r && r.top >= 0 && r.bottom <= root.innerHeight) return el; }
    return null;
  }
  function blueSpot() {
    const el = blueTarget();
    if (el) { if (G.pill) { G.pill.remove(); G.pill = null; } const box = el.closest('[data-lr-blue-box]') || el.parentElement || el; return { num: el, icon: box.querySelector('img') || el, box }; }
    if (!G.pill) {
      G.pill = document.createElement('span'); G.pill.className = 'gain-pill blue';
      G.pill.innerHTML = '<img alt="" src="' + blueImg() + '"><b></b>';
      gainLayer().querySelector('.gain-pills').appendChild(G.pill);
    }
    return { num: G.pill.lastChild, icon: G.pill.firstChild, box: G.pill };
  }
  const fmtNum = (n) => (root.I18N && root.I18N.num ? root.I18N.num(n) : Number(n || 0).toLocaleString());
  function paintBlue(v) {
    const els = document.querySelectorAll('[data-lr-blue]');
    els.forEach((el) => { el.textContent = fmtNum(Math.max(0, v)); });
    if (G && G.pill) G.pill.lastChild.textContent = fmtNum(Math.max(0, v));
  }
  function blueChip(cls, n, x, y, sign) {
    const c = document.createElement('span');
    c.className = cls + ' blue' + (sign < 0 ? ' minus' : '');
    c.innerHTML = '<img alt="" src="' + blueImg() + '"><b>' + (sign < 0 ? '−' : '+') + fmtNum(n) + '</b>';
    c.style.left = Math.max(48, Math.min(root.innerWidth - 48, x)) + 'px'; c.style.top = y + 'px';
    gainLayer().appendChild(c);
    setTimeout(() => c.remove(), 1600);
  }
  function blueTick() {
    if (!G) return;
    const want = whole(G.save && G.save.blue) - G.hidden, d = want - G.shown;
    G.shown = Math.abs(d) <= 1 ? want : G.shown + Math.sign(d) * Math.max(1, Math.round(Math.abs(d) * 0.28));
    blueSpot();
    paintBlue(G.shown);
    if (S && S.scene) S.scene.plaqueState();
    if (G.hidden <= 0 && G.shown === want) {
      if (!G.doneAt) G.doneAt = Date.now();
      if (Date.now() - G.doneAt > 1100) { clearInterval(G.iv); if (G.pill) { const p = G.pill; p.classList.add('out'); setTimeout(() => p.remove(), 260); } G = null; }
    } else G.doneAt = 0;
  }
  // n diamantes azuis que JÁ estão no save.blue voam de "from" (elemento, DOMRect ou {x,y}) até o saldo
  function fly(n, from, o) {
    n = whole(n);
    if (!n || typeof document === 'undefined') return;
    o = o || {};
    const save = o.save || (S && get());
    if (G) { G.hidden += n; if (save) G.save = save; } else { G = { save, hidden: n, shown: whole(save && save.blue) - n, pill: null, doneAt: 0 }; G.iv = setInterval(blueTick, 40); }
    blueTick();
    const src = from && from.width != null ? from : from && from.x != null ? { left: from.x, top: from.y, width: 0, height: 0 } : rectOf(from);
    let left = n;
    const arrive = (part) => {
      const take = Math.min(left, part);
      if (take <= 0 || !G) return;
      left -= take; G.hidden = Math.max(0, G.hidden - take);
      const box = blueSpot().box;
      if (box.animate && !calm()) box.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.34,1.35,.64,1)' });
      if (!left) { const r = rectOf(blueSpot().box); if (r) blueChip('gain-delta', n, r.left + r.width / 2, r.bottom + 4, 1); }
    };
    setTimeout(() => {
      if (calm()) return arrive(n);
      const sx = src ? src.left + src.width / 2 : root.innerWidth / 2, sy = src ? src.top + src.height / 2 : root.innerHeight * 0.55;
      blueChip('gain-pop', n, sx, Math.max(40, sy), 1);
      const k = Math.max(1, Math.min(6, n)), part = Math.ceil(n / k);
      for (let i = 0; i < k; i++) {
        const dst = rectOf(blueSpot().icon);
        const f = document.createElement('img');
        f.className = 'gain-fly blue'; f.alt = ''; f.src = blueImg();
        gainLayer().appendChild(f);
        const tx = dst ? dst.left + dst.width / 2 : sx, ty = dst ? dst.top + dst.height / 2 : 24;
        const a = (i / k) * Math.PI * 2 + 0.6, bx = sx + Math.cos(a) * (26 + (i % 3) * 12), by = sy + Math.sin(a) * (18 + (i % 3) * 8);
        const at = (x, y, s) => 'translate(' + (x - 16).toFixed(1) + 'px,' + (y - 16).toFixed(1) + 'px) scale(' + s + ')';
        const end = () => { if (!f.isConnected) return; f.remove(); arrive(part); };
        if (!f.animate) { end(); continue; }
        const an = f.animate([
          { transform: at(sx, sy, 0.4), opacity: 0 },
          { transform: at(bx, by, 1.15), opacity: 1, offset: 0.28 },
          { transform: at(tx, ty, 0.62), opacity: 1 },
        ], { duration: 780, delay: i * 75, easing: 'cubic-bezier(.5,.05,.35,1)', fill: 'both' });
        an.onfinish = end;
        setTimeout(end, 1100 + i * 75); // app em segundo plano pode não avisar o fim da animação
      }
    }, o.delay || 0);
    setTimeout(() => arrive(left), (o.delay || 0) + 2400);
  }

  // ---------- tela ----------
  let S = null; // tela aberta: { opts, root, area, head, page, pages, scene }
  const get = () => (S && S.opts.getSave ? S.opts.getSave() : null) || {};
  const persist = () => { try { if (S && S.opts.persist) S.opts.persist(); } catch (e) {} };
  const el = (tag, cls, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; };
  const BACK_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7 1.6-1.6L8.7 10l5.4-5.4z"/></svg>';
  const NEXT_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 3 14.5 10l-7 7-1.6-1.6L11.3 10 5.9 4.6z"/></svg>';

  function pagesFor(save) {
    if (S?.opts.mountChest) return [S.opts.world];
    const ws = templeWorlds(), cur = curWorld(save), last = ws[ws.length - 1] || 0;
    return ws.concat([Math.max(last + 1, cur)]);
  }
  function focusWorld(save) {
    const cur = curWorld(save);
    for (const w of templeWorlds()) if (!isLocked(save, w) && restoredCount(temple(save, w)) < D().mundos[w].pecas.length) return w;
    const ws = templeWorlds().filter((w) => !isLocked(save, w));
    if (!ws.length) return templeWorlds()[0] || 1;
    const lastOpen = ws[ws.length - 1];
    return cur > templeWorlds()[templeWorlds().length - 1] && templeDone(save, lastOpen) ? cur : lastOpen;
  }

  function open(opts) {
    if (typeof document === 'undefined' || !D()) return false;
    if (S) close(true);
    S = { opts: opts || {} };
    const save = get();
    sync(save);
    // Área do mapa (ex.: '1:2'): só abre se a área anterior estiver 100% concluída.
    if (typeof S.opts.world === 'string' && hasArea(S.opts.world)) {
      if (isLocked(save, S.opts.world)) {
        const openMap = S.opts.mapForJungle;
        S = null;
        if (openMap) { openMap(); return true; }
        return false;
      }
      S.pages = [S.opts.world];
      S.page = S.opts.world;
    } else {
      S.pages = pagesFor(save);
      const req = S.opts.world && S.pages.includes(+S.opts.world) ? +S.opts.world : focusWorld(save);
      S.page = isLocked(save, req) && !S.opts.allowLocked ? focusWorld(save) : req;
      if (!S.pages.includes(S.page)) S.page = S.pages[S.pages.length - 1];
      if (S.page === 1 && S.opts.mapForJungle) {
        const openMap = S.opts.mapForJungle;
        S = null;
        openMap();
        return true;
      }
    }
    const novos = retro(save);
    if (novos) persist();
    const Tg = S.opts.T || ((k) => k);
    const r = el('div', 'lrr');
    r.id = 'lrRestaurar'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true');
    r.innerHTML =
      '<div class="lrr-area"></div>' +
      '<header class="lrr-head">' +
        '<button type="button" class="sp-back lrr-back" aria-label="' + esc(Tg('close')) + '">' + BACK_SVG + '</button>' +
        '<div class="lrr-title"><button type="button" class="lrr-nav prev" aria-label="' + esc(tr('prev')) + '">' + BACK_SVG + '</button>' +
          '<h2><span></span><small></small></h2>' +
          '<button type="button" class="lrr-nav next" aria-label="' + esc(tr('next')) + '">' + NEXT_SVG + '</button></div>' +
        '<div class="lrr-purse" data-lr-blue-box role="img" aria-label="' + esc(tr('blue')) + '"><img alt="" draggable="false" src="' + blueImg() + '"><b data-lr-blue>' + fmtNum(whole(save.blue)) + '</b></div>' +
      '</header>' + (S.opts.nav && root.LRHome ? '<nav class="lrw-nav lrr-navbar" aria-label="' + esc(S.opts.nav.labels.home) + '"></nav>' : '');
    if (S.opts.nav && root.LRHome) { r.classList.add('com-nav'); root.LRHome.screenNav(r.querySelector('.lrr-navbar'), S.opts.nav.labels, S.opts.nav.current, (key) => { if (S && S.scene && S.scene.busy) return; S.opts.nav.onSelect(key); }); }
    document.body.appendChild(r);
    S.root = r; S.area = r.querySelector('.lrr-area'); S.head = r.querySelector('.lrr-head');
    r.querySelector('.lrr-back').onclick = () => { click(); close(); };
    r.querySelector('.lrr-nav.prev').onclick = () => go(-1);
    r.querySelector('.lrr-nav.next').onclick = () => go(1);
    S.onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    S.onResize = () => { clearTimeout(S.rt); S.rt = setTimeout(() => { if (S && S.scene && !S.scene.busy) render(); else if (S) S.dirty = true; }, 180); };
    document.addEventListener('keydown', S.onKey);
    root.addEventListener('resize', S.onResize);
    render();
    if (novos) fly(novos, null, { save, delay: 450 });
    return true;
  }
  function click() { try { const s = (S && S.opts.sound) || root.Sound; if (s && s.play) s.play('click'); } catch (e) {} }
  function go(d) {
    if (!S || (S.scene && S.scene.busy)) return;
    const i = S.pages.indexOf(S.page) + d;
    if (i < 0 || i >= S.pages.length) return;
    click();
    // Missões continua dando acesso à Selva após a mudança de mundo.
    if (S.pages[i] === 1 && S.opts.mapForJungle) {
      const openMap = S.opts.mapForJungle;
      close(true);
      openMap();
      return;
    }
    S.page = S.pages[i];
    render();
  }
  function render() {
    if (!S) return;
    S.dirty = false;
    if (S.scene) S.scene.destroy();
    const w = S.page, save = get();
    const t = S.root.querySelector('.lrr-title');
    t.querySelector('span').textContent = titleOf(w);
    t.querySelector('small').textContent = hasArea(w)
      ? ((root.LRMapa && root.LRMapa.translate) ? root.LRMapa.translate('mundo_selva', lang()) : '')
      : (hasTemple(w) ? tr('w', { n: w }) : '');
    const i = S.pages.indexOf(w);
    t.querySelector('.prev').disabled = i <= 0;
    t.querySelector('.next').disabled = i >= S.pages.length - 1;
    const sp = t.querySelector('span'), big = lang() === 'hi' ? 15 : 19;
    fitText(sp, big);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (S && sp.isConnected) fitText(sp, big); });
    S.scene = worldData(w) ? templeScene(w, save) : soonScene(w);
    paintBlue(G ? G.shown : whole(save.blue));
  }
  function soonBg(w) {
    const f = D().fundos || {}, ks = Object.keys(f).map(Number).sort((a, b) => a - b);
    if (f[w]) return f[w];
    if (!ks.length) return D().mundos[templeWorlds()[0]].base;
    return f[ks[(w - ks[0]) % ks.length]] || f[ks[ks.length - 1]];
  }
  function fitText(e, max) {
    if (!e) return;
    let s = max; e.style.fontSize = s + 'px';
    for (let n = 0; n < 14 && e.scrollWidth > e.clientWidth + 1 && s > 7; n++) { s *= 0.92; e.style.fontSize = s.toFixed(1) + 'px'; }
  }
  function close(silent) {
    if (!S) return;
    const s = S, cb = s.opts.close;
    S = null;
    if (s.scene) s.scene.destroy();
    clearTimeout(s.rt);
    document.removeEventListener('keydown', s.onKey);
    root.removeEventListener('resize', s.onResize);
    if (AC && AC.state === 'running') { try { AC.suspend(); } catch (e) {} }
    const r = s.root;
    if (r) { r.classList.add('out'); setTimeout(() => r.remove(), 220); }
    if (!silent && cb) { try { cb(); } catch (e) {} }
  }

  // página "em breve" (mundo 3 em diante): fundo do mundo, cadeado e aviso; os diamantes continuam juntando
  function soonScene(w) {
    const stage = el('div', 'lrr-stage soon');
    stage.innerHTML = '<img class="lrr-full" alt="" draggable="false" src="' + soonBg(w) + '"><div class="lrr-dim"></div>' +
      '<div class="lrr-panel"><img alt="" draggable="false" src="assets/ui-lr/cadeado.webp"><b>' + esc(tr('soon')) + '</b><p>' + esc(tr('soonSub')) + '</p></div>';
    S.area.appendChild(stage);
    return { busy: false, destroy() { stage.remove(); }, plaqueState() {} };
  }

  // página de um templo: port direto do teste.html aprovado (mesmos tempos, partículas e sons)
  function templeScene(w, save) {
    const M = worldData(w), HUD = D().hud, FX = M.efeitos || null;
    const st = status(save, w);
    // Cover: base, peças, efeitos e câmera usam a mesma escala. Só o HUD mede a tela visível.
    const { width: vw, height: vh } = S.area.getBoundingClientRect(), [aw, ah] = M.tela || D().tela;
    const ks = Math.max(vw / aw, vh / ah), W = aw * ks, H = ah * ks;
    const SX = (x) => x * ks, SY = (y) => y * ks;
    const timers = new Set(), ivs = new Set();
    let dead = false, raf = 0, PS = [], waterIv = 0;
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, ms); timers.add(id); return id; };
    const wait = (ms) => new Promise((res) => later(res, ms)); // tela fechada: a promessa nunca termina e a animação para
    const every = (fn, ms) => { const id = setInterval(() => { if (!dead) fn(); }, ms); ivs.add(id); return id; };

    const stage = el('div', 'lrr-stage');
    const cam = el('div', 'lrr-cam', 'width:' + W + 'px;height:' + H + 'px');
    const shake = el('div', 'lrr-shake');
    const img = (src, css) => { const i = new Image(); i.alt = ''; i.draggable = false; i.decoding = 'async'; if (src) i.src = src; i.style.cssText = 'position:absolute;max-width:none;max-height:none;' + (css || ''); return i; };
    const base = img(M.base, 'inset:0;width:100%;height:100%');
    const freshL = el('div', '', 'position:absolute;inset:0');
    const cv = el('canvas', '', 'position:absolute;inset:0;width:' + W + 'px;height:' + H + 'px;pointer-events:none');
    cv.width = Math.round(W * 2); cv.height = Math.round(H * 2);
    shake.append(base, freshL, cv); cam.append(shake);
    const ui = el('div', 'lrr-ui');
    stage.append(ui);
    S.area.appendChild(stage);
    const c = cv.getContext('2d'); c.scale(cv.width / W, cv.height / H);

    // partículas
    let lastT = 0;
    function loop() {
      raf = 0;
      if (dead) return;
      c.clearRect(0, 0, W, H);
      const now = performance.now();
      // física do teste é por quadro a 60 Hz: em tela de 90/120 Hz (ou 30) o passo é escalado para dar o mesmo movimento
      const f = lastT ? Math.max(0.25, Math.min(3, (now - lastT) / 16.667)) : 1;
      lastT = now;
      PS = PS.filter((p) => now - p.t0 < p.life);
      for (const p of PS) {
        if (now < p.t0) continue;
        const k = (now - p.t0) / p.life; p.vy += p.g * f; p.x += p.vx * f; p.y += p.vy * f; const a = 1 - k;
        if (p.kind === 'dust') { const r = p.r * (1 + k * 2.2); const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, 'rgba(205,175,130,' + 0.6 * a + ')'); gr.addColorStop(1, 'rgba(205,175,130,0)'); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); }
        else if (p.kind === 'leaf') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot += p.vr * f); c.fillStyle = 'rgba(' + p.col + ',' + a + ')'; c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.45, 0, 0, 7); c.fill(); c.restore(); }
        else if (p.kind === 'spark') { c.save(); c.globalCompositeOperation = 'lighter'; const s = p.r * (1 - k * 0.5); c.fillStyle = 'rgba(255,215,90,' + a + ')'; c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-s, -s * 0.18, s * 2, s * 0.36); c.fillRect(-s * 0.18, -s, s * 0.36, s * 2); c.restore(); }
        else if (p.kind === 'glow') { const r = p.r * (0.6 + k * 0.8); const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); const al = k < 0.3 ? k / 0.3 : (1 - k) / 0.7; gr.addColorStop(0, 'rgba(255,225,120,' + 0.8 * al + ')'); gr.addColorStop(0.4, 'rgba(255,200,60,' + 0.35 * al + ')'); gr.addColorStop(1, 'rgba(255,200,60,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); c.restore(); }
        else if (p.kind === 'stone') { if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; } c.save(); c.translate(p.x, p.y); c.rotate(p.rot += p.vr * 0.5 * f); c.fillStyle = 'rgba(' + p.sh + ',' + (p.sh - 8) + ',' + (p.sh - 25) + ',' + Math.min(1, a * 1.6) + ')'; c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.8); c.restore(); }
        else if (p.kind === 'drop') { c.fillStyle = 'rgba(140,225,255,' + a + ')'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); if (p.y > p.floor) { p.vy *= -0.2; p.y = p.floor; } }
        else if (p.kind === 'ring') { const r = p.r * (1 + k * 2.6); c.strokeStyle = 'rgba(225,255,255,' + 0.75 * a + ')'; c.lineWidth = 1.4 * (1 - k) + 0.4; c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.32, 0, 0, 7); c.stroke(); }
        else if (p.kind === 'puff') { const r = p.r * (0.5 + Math.pow(k, 0.45) * 1.1); const al = k < 0.15 ? k / 0.15 : Math.pow(1 - (k - 0.15) / 0.85, 1.4); const gr = c.createRadialGradient(p.x - r * 0.25, p.y - r * 0.3, 0, p.x, p.y, r); gr.addColorStop(0, 'rgba(250,238,215,' + 0.95 * al + ')'); gr.addColorStop(0.55, 'rgba(222,200,165,' + 0.8 * al + ')'); gr.addColorStop(1, 'rgba(200,175,135,0)'); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); }
        else if (p.kind === 'plank') { if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vr *= 0.5; } c.save(); c.translate(p.x, p.y); c.rotate(p.rot += p.vr * 0.4 * f); c.fillStyle = 'rgba(196,128,52,' + Math.min(1, a * 1.6) + ')'; c.fillRect(-p.r, -p.r * 0.18, p.r * 2, p.r * 0.36); c.strokeStyle = 'rgba(120,70,25,' + Math.min(1, a * 1.6) + ')'; c.lineWidth = 0.6; c.strokeRect(-p.r, -p.r * 0.18, p.r * 2, p.r * 0.36); c.restore(); }
        else if (p.kind === 'paint') { c.fillStyle = 'hsla(' + p.h + ',85%,55%,' + a + ')'; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - k * 0.4), 0, 7); c.fill(); }
      }
      if (PS.length || waterIv) raf = requestAnimationFrame(loop); else lastT = 0;
    }
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };
    const push = (p) => { PS.push(p); kick(); };
    const burst = (kind, n, o) => {
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        const ang = R(o.a0 ?? 0, o.a1 ?? 6.28), sp = R(o.s0, o.s1);
        PS.push({ kind, t0, life: R(o.l0, o.l1), x: o.x + R(-o.dx, o.dx), y: o.y + R(-(o.dy || 0), o.dy || 0), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: o.g || 0, r: R(o.r0, o.r1), rot: R(0, 6), vr: R(-0.2, 0.2), h: R(0, 360), floor: o.floor || 1e9, sh: Math.round(R(150, 200)), col: ['70,150,50', '110,180,60', '60,120,40'][i % 3] });
      }
      kick();
    };

    // peças: cada recorte fica no quadro 1254x1254 do teste (tx,ty,s) para o quique e as partículas saírem do mesmo lugar
    const pct = (x) => x / 12.54 + '%';
    const parts = M.pecas.map((cfg, pi) => {
      const part = { cfg, pi, insts: [], k: st.stages[pi] >= ETAPAS ? 4 : 0, loaded: false };
      cfg.inst.forEach((I, ii) => {
        const [tx, ty, s, flip] = I.anc, fs = s * ks;
        const fb = cfg.frame_box || null; // peça full-frame (áreas do mapa): partículas e quique dentro da caixa da peça
        const P = fb
          ? (x, y) => [(fb[0] + x / 1254 * (fb[2] - fb[0])) * ks, (fb[1] + y / 1254 * (fb[3] - fb[1])) * ks]
          : (x, y) => [(tx + (flip ? 1254 - x : x) * s) * ks, (ty + y * s) * ks];
        const L = el('div', '', 'position:absolute;z-index:' + (cfg.camada || 2) + ';left:' + SX(tx) + 'px;top:' + SY(ty) + 'px;width:' + 1254 * fs + 'px;height:' + 1254 * fs + 'px');
        freshL.append(L);
        if (!cfg.cheio) L.append(el('div', '', 'position:absolute;left:' + pct(150) + ';top:' + pct(1060) + ';width:' + pct(960) + ';height:' + pct(230) + ';border-radius:50%;background:radial-gradient(closest-side,rgba(20,12,0,.45),rgba(20,12,0,.2) 60%,rgba(20,12,0,0))'));
        const at = (bx) => { const [x, y, bw, bh] = bx; return { l: (x - tx) * ks, t: (y - ty) * ks, w: bw * ks, h: bh * ks }; };
        const rc = at(I.box), ox = fb ? (fb[0] + fb[2]) / 2 * ks - rc.l : 627 * fs - rc.l, oy = fb ? fb[3] * ks - rc.t : 1153.68 * fs - rc.t; // pé do quadro do teste (50% 92%)
        const box = (r, extra) => 'left:' + r.l + 'px;top:' + r.t + 'px;width:' + r.w + 'px;height:' + r.h + 'px;' + (extra || '');
        const inst = { fs, P, L, rc, ST: [], shine: null, bounceOK: (cfg.quique || 0) > 0 };
        const isFx = FX && FX.peca === cfg.id && ii === 0;
        if (isFx && FX.moitas) inst.bushes = FX.moitas.map((m) => { const r = at(m.box); return L.appendChild(img('', box(r, 'opacity:0;transform-origin:50% 90%'))); });
        inst.ST = cfg.inst[ii].st.map((u, i) => L.appendChild(img('', box(rc, 'opacity:' + (i === part.k ? 1 : 0) + ';transform-origin:' + ox + 'px ' + oy + 'px'))));
        if (isFx) {
          if (FX.bacia) { const r = at(FX.bacia.box); inst.pool = L.appendChild(img('', box(r, 'opacity:0;transform-origin:50% 50%'))); inst.poolHi = L.appendChild(el('div', '', box(r, 'border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.35),rgba(255,255,255,0));opacity:0;mix-blend-mode:screen'))); }
          if (FX.jato) { const r = at(FX.jato.box); inst.jet = L.appendChild(img('', box(r, 'opacity:0;clip-path:inset(0 0 100% 0);transform-origin:50% 0'))); }
        }
        part.insts.push(inst);
      });
      return part;
    });
    const fxSrc = (inst) => {
      if (inst.bushes) inst.bushes.forEach((e, i) => { if (!e.src) e.src = FX.moitas[i].src; });
      if (inst.pool && !inst.pool.src) inst.pool.src = FX.bacia.src;
      if (inst.jet && !inst.jet.src) inst.jet.src = FX.jato.src;
    };
    // só baixa a etapa que aparece; a próxima peça baixa as 5 (vai animar)
    function load(part, all) {
      part.insts.forEach((inst, ii) => inst.ST.forEach((e, i) => { if ((all || i === part.k) && !e.getAttribute('src')) e.src = part.cfg.inst[ii].st[i]; }));
      if (all) part.loaded = true;
    }
    const wob = (j) => j.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.035,.99)' }, { transform: 'scale(.98,1.005)' }, { transform: 'scale(1,1)' }], { duration: 700, iterations: Infinity, easing: 'ease-in-out' });
    function waterLoop() {
      const f = parts.find((p) => p.insts[0].jet);
      if (!f || waterIv) return;
      const { P, fs } = f.insts[0];
      waterIv = every(() => {
        const [sx, sy] = P(628, 975);
        for (let k = 0; k < 2; k++) PS.push({ kind: 'drop', t0: performance.now(), life: R(350, 600), x: sx + R(-4, 4), y: sy, vx: R(-1.1, 1.1), vy: R(-1.8, -0.6), g: 0.12, r: R(0.8, 1.8), rot: 0, vr: 0, floor: sy + R(1, 4) });
        const [mx, my] = P(625 + R(-25, 25), 610);
        PS.push({ kind: 'drop', t0: performance.now(), life: 520, x: mx, y: my, vx: R(-0.15, 0.15), vy: R(0.3, 0.7), g: 0.11, r: R(1, 1.9), rot: 0, vr: 0, floor: sy });
        if (Math.random() < 0.35) PS.push({ kind: 'ring', t0: performance.now(), life: 900, x: sx, y: sy + 2, vx: 0, vy: 0, g: 0, r: R(4, 6) * fs / 0.32 * 0.32 });
        kick();
      }, 110);
      kick();
    }
    function finalFx(inst) {
      if (!inst.jet) return;
      fxSrc(inst);
      inst.jet.style.opacity = 1; inst.jet.style.clipPath = 'inset(0 0 0 0)'; wob(inst.jet);
      if (inst.pool) { inst.pool.style.opacity = 1; inst.pool.style.transform = 'none'; inst.poolHi.style.opacity = 0.45; }
      (inst.bushes || []).forEach((e) => { e.style.opacity = 1; e.style.transform = 'none'; });
      waterLoop();
    }
    parts.forEach((p) => { load(p, false); if (p.k === 4) p.insts.forEach(finalFx); });

    // pontinhos das 5 etapas (na câmera, como no teste)
    function dotsOf(part) {
      if (part.dots) return part.dots;
      const d = el('div', 'lrr-dots', 'left:' + SX(part.cfg.dots[0]) + 'px;top:' + SY(part.cfg.dots[1]) + 'px;gap:' + Math.max(4, W * 0.015) + 'px');
      part.dotEls = [0, 1, 2, 3, 4].map((i) => { const e = el('div', '', 'width:' + W * 0.022 + 'px;height:' + W * 0.022 + 'px;border-radius:50%;background:' + (i ? '#3b2412' : '#4fe07a') + ';border:2px solid #d9a63a;transition:background .3s'); d.append(e); return e; });
      cam.append(d);
      return (part.dots = d);
    }

    // HUD: placa Restaurar + barra de pedra (texto e números são do jogo)
    const hudW = Math.min(vw, vh * 0.8, 540);
    const bw = hudW * 0.4, bh = bw * HUD.placa.size[1] / HUD.placa.size[0];
    const plaque = el('button', 'lrr-plaque', 'width:' + bw + 'px;height:' + bh + 'px');
    plaque.type = 'button';
    plaque.innerHTML = '<img class="lrr-plaque-bg" alt="" draggable="false" src="' + HUD.placa.src + '">' +
      '<span class="lrr-go" style="top:' + 264 / 10.24 + '%;height:' + 257 / 10.24 + '%;font-size:' + bw * 0.11 + 'px">' + esc(tr('go')) + '</span>' +
      '<span class="lrr-cost" style="left:' + 310 / 15.36 + '%;width:' + 900 / 15.36 + '%;top:' + 547 / 10.24 + '%;height:' + 188 / 10.24 + '%;gap:' + bw * 0.02 + 'px">' +
        '<img alt="" draggable="false" src="' + HUD.diamante.src + '" style="height:' + bh * 0.2 + 'px"><b style="font-size:' + bw * 0.11 + 'px">0</b></span>' +
      '<span class="lrr-falta"><img alt="" draggable="false" src="' + HUD.diamante.src + '"><i></i></span>';
    const plaqueWrap = el('div', 'lrr-plaque-wrap');
    plaqueWrap.style.setProperty('--lrr-plaque-h', bh + 'px');
    plaqueWrap.append(plaque);
    // Áreas do mapa: nome da construção num letreiro pequeno acima da placa (templos não têm nome por peça).
    const partTag = el('span', 'lrr-part-name');
    plaqueWrap.append(partTag);
    ui.append(plaqueWrap);
    const Wc = hudW * 0.94, Ic = hudW * 0.21, Fw = Wc - Ic * 0.72, Fh = Fw * HUD.barra.size[1] / HUD.barra.size[0];
    const cx0 = Fw * 292 / 2172, cy0 = Fh * 290 / 724, cw = Fw * (1913 - 292) / 2172, ch = Fh * 131 / 724, pad = ch * 0.14;
    ui.style.setProperty('--lrr-bar-h', Fh + 'px');
    const bar = el('div', 'lrr-bar', 'width:' + Wc + 'px');
    bar.innerHTML = '<img alt="" draggable="false" src="' + HUD.barra.src + '" style="position:absolute;left:0;top:0;width:' + Fw + 'px;height:' + Fh + 'px;max-width:none">' +
      '<div style="position:absolute;left:' + (cx0 + pad) + 'px;top:' + (cy0 + pad) + 'px;width:' + (cw - pad * 2) + 'px;height:' + (ch - pad * 2) + 'px;border-radius:999px;overflow:hidden"><div class="lrr-fill"></div></div>' +
      '<div class="lrr-txt" style="left:' + cx0 + 'px;top:' + cy0 + 'px;width:' + cw + 'px;height:' + ch + 'px;font-size:' + ch * 0.62 + 'px">0/5</div>' +
      '<div class="lrr-chest" style="top:' + (cy0 + ch / 2) + 'px;width:' + Ic + 'px;height:' + Ic + 'px"><img alt="" draggable="false" src="' + HUD.icone.src + '"></div>';
    ui.append(bar);
    const fill = bar.querySelector('.lrr-fill'), txt = bar.querySelector('.lrr-txt'), chest = bar.querySelector('.lrr-chest');
    const doneTag = el('div', 'lrr-done', 'bottom:' + (Fh * 0.92) + 'px');
    doneTag.textContent = (hasArea(w) && root.LRMapa && root.LRMapa.doneText) ? root.LRMapa.doneText(D().areas[w], lang()) : tr('done');
    ui.append(doneTag);
    const toast = el('div', 'lrr-toast', 'bottom:' + (Fh * 0.95) + 'px');
    ui.append(toast);
    let shown = st.done; // peças prontas na tela (a do meio da animação entra no fim dela)
    const TOTAL = parts.length;
    function paintBar(anim) {
      fill.style.transition = anim ? 'width .6s' : 'none';
      fill.style.width = (shown / TOTAL * 100) + '%';
      txt.textContent = shown + '/' + TOTAL;
      doneTag.classList.toggle('on', shown >= TOTAL);
    }
    paintBar(false);
    if (st.locked) {
      const lk = el('div', 'lrr-panel lock');
      const msg = st.lockReason === 'prev' ? tr('lockPrev') : tr('lock', { n: w });
      lk.innerHTML = '<img alt="" draggable="false" src="assets/ui-lr/cadeado.webp"><p>' + esc(msg) + '</p>';
      ui.append(lk);
    }

    const sc = { busy: false };
    S.opts.mountChest?.(chest, () => ({ done: shown, busy: sc.busy }), showToast);
    const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
    const top = S.head.offsetHeight, bottom = ui.clientHeight - Fh;
    const margin = bw / 2 + 6, minY = top + bh * 1.08 + 4, maxY = bottom - 26;
    function look(part, zoom) {
      let x = (vw - W) / 2, y = (vh - H) / 2, s = 1;
      if (zoom) {
        const [cx, cy, z] = part.cfg.camera;
        s = z;
        x = vw / 2 - SX(cx) * s;
        y = Math.min(vh / 2 - SY(cy) * s, bottom - (SY(part.cfg.dots[1]) + W * 0.022) * s);
      } else if (part) {
        // Desloca o recorte só quando a placa sairia da área útil (laterais e topo no tablet).
        const [px, py] = part.cfg.balao;
        x = clamp(x, margin - SX(px), vw - margin - SX(px));
        y = clamp(y, minY - SY(py), maxY - SY(py));
      }
      x = clamp(x, vw - W * s, 0);
      y = clamp(y, vh - H * s, 0);
      cam.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
      return { x, y };
    }
    function plaqueState() {
      const s = status(get(), w), part = parts[s.next];
      if (sc.busy || s.locked || !part) return;
      // saldo real (não o número que ainda está subindo na animação): não mostra "falta" com diamantes a caminho
      const falta = Math.max(0, s.cost - whole(get().blue));
      plaque.querySelector('.lrr-cost b').textContent = s.cost;
      plaque.classList.toggle('short', falta > 0);
      plaque.querySelector('.lrr-falta i').textContent = tr(falta === 1 ? 'falta1' : 'falta', { n: falta });
      plaque.setAttribute('aria-label', tr(s.cost === 1 ? 'cost1' : 'cost', { n: s.cost }) + (falta ? ' · ' + tr(falta === 1 ? 'falta1' : 'falta', { n: falta }) : ''));
    }
    function placePlaque() {
      const s = status(get(), w), part = parts[s.next];
      const offset = look(s.locked ? null : part);
      if (s.locked || !part || s.next !== shown) { plaqueWrap.classList.remove('on'); return; }
      if (!part.loaded) load(part, true);
      const x = clamp(offset.x + SX(part.cfg.balao[0]), margin, vw - margin);
      const y = clamp(offset.y + SY(part.cfg.balao[1]), minY, maxY);
      const label = part.cfg.nome_chave ? partName(part.cfg) : '';
      if (partTag.textContent !== label) partTag.textContent = label;
      plaqueWrap.style.left = x + 'px'; plaqueWrap.style.top = y + 'px';
      plaqueWrap.classList.add('on');
      plaqueState();
      fitText(plaque.querySelector('.lrr-go'), bw * 0.11);
    }
    sc.plaqueState = plaqueState;

    // ---------- animação (teste.html) ----------
    const HITS = [[300, 560], [950, 560], [420, 900], [830, 900], [625, 300], [625, 760], [240, 820], [1010, 820]];
    function hammer(inst, n, gap, kind) {
      const { P, fs } = inst;
      for (let i = 0; i < n; i++) later(() => {
        const [hx, hy] = HITS[Math.floor(R(0, HITS.length))]; const [x, y] = P(hx + R(-40, 40), hy + R(-40, 40)); SND.clack();
        burst('spark', 7, { x, y, dx: 2, dy: 2, s0: 0.6, s1: 2.2, a0: 0, a1: 6.28, g: 0.05, l0: 300, l1: 550, r0: 2, r1: 4 });
        burst('dust', 4, { x, y, dx: fs * 40, dy: fs * 20, s0: 0.2, s1: 0.9, a0: 3.3, a1: 6.1, g: -0.01, l0: 500, l1: 800, r0: 4, r1: 8 });
        if (kind) burst(kind, kind === 'leaf' ? 5 : 2, { x, y, dx: fs * 30, dy: fs * 20, s0: 1, s1: 3, a0: 3.4, a1: 5.9, g: kind === 'leaf' ? 0.1 : 0.3, l0: 600, l1: 900, r0: kind === 'leaf' ? 3 : 2, r1: kind === 'leaf' ? 5 : 4, floor: P(0, 1150)[1] });
        inst.ST.forEach((e) => { if (+e.style.opacity > 0 && inst.bounceOK) e.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.012,0.988)' }, { transform: 'scale(1,1)' }], { duration: 140 }); });
      }, i * gap + R(0, 40));
    }
    function cloud(inst) {
      const { P, fs } = inst, t0 = performance.now();
      [[625, 1050], [330, 980], [920, 980], [450, 700], [800, 700], [625, 450], [625, 800], [250, 700], [1000, 700]].forEach(([x0, y0], i) => {
        const [x, y] = P(x0, y0);
        for (let k = 0; k < 3; k++) PS.push({ kind: 'puff', t0: t0 + i * 12, life: R(1100, 1500), x: x + R(-15, 15) * fs * 3, y: y + R(-10, 10) * fs * 3, vx: R(-0.35, 0.35), vy: R(-0.45, -0.05), g: -0.002, r: Math.min(fs, 0.36 * ks) * R(170, 240), rot: 0, vr: 0 });
      });
      const [bx, by] = P(625, 1120);
      burst('dust', 22, { x: bx, y: by, dx: fs * 420, dy: fs * 30, s0: 0.8, s1: 2.6, a0: 3.1, a1: 6.3, g: -0.01, l0: 700, l1: 1200, r0: 6, r1: 13 });
    }
    const paintH = (n) => PS.slice(-n).forEach((p, i) => { p.h = i % 2 ? 45 : 176; });
    async function morph(part, a, b, extra) {
      const K = part.cfg.quique ?? 1, bs = (v) => +(1 + (v - 1) * K).toFixed(4);
      for (const inst of part.insts) {
        if (K > 0) inst.ST[a].animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-1.5px,.5px)' }, { transform: 'translate(1.5px,-.5px)' }, { transform: 'translate(-1px,0)' }, { transform: 'translate(0,0)' }], { duration: 180, iterations: 2 });
        hammer(inst, 4, 120, extra.kind);
      }
      await wait(380);
      SND.thud(0.8);
      for (const inst of part.insts) { cloud(inst); if (extra.burst) extra.burst(inst); }
      await wait(230);
      for (const inst of part.insts) {
        const A = inst.ST[a], B = inst.ST[b];
        A.animate([{ opacity: 1, transform: 'scale(1,1)' }, { opacity: 0, transform: 'scale(' + bs(0.97) + ',' + bs(1.02) + ')' }], { duration: 260, fill: 'forwards' });
        B.style.opacity = 1;
        B.animate([
          { opacity: 0, transform: 'translateY(0) scale(' + bs(0.9) + ',' + bs(1.12) + ')', easing: 'cubic-bezier(.3,0,.7,.4)' },
          { opacity: 1, transform: 'translateY(' + -H * 0.012 * K + 'px) scale(' + bs(0.96) + ',' + bs(1.06) + ')', offset: 0.3, easing: 'cubic-bezier(.5,0,.9,.5)' },
          { transform: 'translateY(0) scale(' + bs(1.07) + ',' + bs(0.92) + ')', offset: 0.55, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { transform: 'translateY(0) scale(' + bs(0.98) + ',' + bs(1.03) + ')', offset: 0.78, easing: 'ease-in-out' },
          { opacity: 1, transform: 'translateY(0) scale(1,1)' },
        ], { duration: 700, fill: 'forwards' });
      }
      later(() => { SND.clack(); for (const inst of part.insts) { const [x, y] = inst.P(625, 1100); burst('dust', 14, { x, y, dx: inst.fs * 380, dy: inst.fs * 20, s0: 0.6, s1: 2, a0: 3.2, a1: 6.2, g: -0.012, l0: 600, l1: 1000, r0: 5, r1: 10 }); } }, 385);
      part.dotEls[b].style.background = '#4fe07a';
      part.dotEls[b].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 400 });
      await wait(720);
      for (const inst of part.insts) { const A = inst.ST[a]; A.getAnimations().forEach((x) => x.cancel()); A.style.opacity = 0; }
      if (extra.after) await extra.after();
      await wait(extra.pause ?? 350);
    }
    function mkShine(inst, part, ii) {
      const mask = part.cfg.inst[ii].st[4], r = inst.rc;
      const mk = (bg, blend) => { const d = el('div', '', 'position:absolute;left:' + r.l + 'px;top:' + r.t + 'px;width:' + r.w + 'px;height:' + r.h + 'px;opacity:0;pointer-events:none;background:' + bg + ';background-size:300% 100%;background-position:100% 0;-webkit-mask-image:url(' + mask + ');mask-image:url(' + mask + ');-webkit-mask-size:100% 100%;mask-size:100% 100%;mix-blend-mode:' + blend); inst.ST[4].after(d); return d; };
      inst.shine = [mk('linear-gradient(110deg,rgba(255,255,255,0) 42%,rgba(255,250,210,.85) 50%,rgba(255,255,255,0) 58%)', 'soft-light'), mk('linear-gradient(110deg,rgba(255,255,255,0) 46%,rgba(255,250,220,.45) 50%,rgba(255,255,255,0) 54%)', 'normal')];
    }
    async function finishShine(part) {
      SND.plim([1568, 2093]);
      for (const inst of part.insts) {
        for (const s of inst.shine) { s.style.opacity = 1; s.animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }); }
        const [x, y] = inst.P(625, 620);
        burst('spark', 24, { x, y, dx: inst.fs * 420, dy: inst.fs * 420, s0: 0.2, s1: 0.9, a0: 0, a1: 6.28, g: -0.01, l0: 700, l1: 1200, r0: 2.5, r1: 5.5 });
      }
      await wait(950);
      for (const inst of part.insts) inst.shine.forEach((s) => { s.style.opacity = 0; });
    }
    async function fonteWater(inst) {
      const { P, fs, jet, pool, poolHi } = inst;
      fxSrc(inst);
      if (jet) { jet.style.opacity = 1; jet.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 380, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }); wob(jet); }
      await wait(330);
      SND.splash();
      const [sx, sy] = P(628, 975);
      for (let k = 0; k < 26; k++) PS.push({ kind: 'drop', t0: performance.now(), life: R(500, 900), x: sx + R(-5, 5), y: sy, vx: R(-2, 2), vy: R(-3, -1), g: 0.15, r: R(1.2, 2.6), rot: 0, vr: 0, floor: sy + R(2, 8) });
      kick();
      if (pool) {
        pool.style.opacity = 1;
        pool.animate([{ transform: 'scale(.15,.15)', opacity: 0 }, { transform: 'scale(1.04,1.04)', opacity: 1, offset: 0.75 }, { transform: 'scale(1,1)', opacity: 1 }], { duration: 750, easing: 'cubic-bezier(.25,.8,.4,1)', fill: 'forwards' });
        poolHi.style.opacity = 1;
        poolHi.animate([{ opacity: 0.2 }, { opacity: 0.7 }, { opacity: 0.2 }], { duration: 2200, iterations: Infinity, easing: 'ease-in-out' });
      }
      for (let k = 0; k < 4; k++) later(() => push({ kind: 'ring', t0: performance.now(), life: 1100, x: sx, y: sy, vx: 0, vy: 0, g: 0, r: fs * 60 }), k * 180);
      waterLoop();
      await wait(650);
      for (const [i, bsh] of (inst.bushes || []).entries()) {
        bsh.style.opacity = 1; SND.rustle();
        bsh.animate([{ transform: 'scale(0,0)', opacity: 0 }, { transform: 'scale(1.18,1.18)', opacity: 1, offset: 0.6 }, { transform: 'scale(.94,.94)', offset: 0.82 }, { transform: 'scale(1,1)' }], { duration: 520, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
        const [bx, by] = P(i === 0 ? 130 : 1124, 900);
        burst('leaf', 14, { x: bx, y: by, dx: fs * 120, dy: fs * 60, s0: 1, s1: 3, a0: 3.3, a1: 6.1, g: 0.1, l0: 700, l1: 1100, r0: 2.5, r1: 5 });
        await wait(170);
      }
      await wait(300);
    }
    const STEPS = [
      { kind: 'leaf', burst: (inst) => { SND.rustle(); const [x, y] = inst.P(625, 620), fs = inst.fs; burst('leaf', 40, { x, y, dx: fs * 420, dy: fs * 380, s0: 1.5, s1: 4.5, a0: 3.3, a1: 6.1, g: 0.1, l0: 900, l1: 1500, r0: 3, r1: 6 }); burst('stone', 14, { x, y: inst.P(0, 1000)[1], dx: fs * 380, dy: fs * 60, s0: 1.5, s1: 4, a0: 3.5, a1: 5.9, g: 0.32, l0: 700, l1: 1100, r0: 2.5, r1: 5, floor: inst.P(0, 1150)[1] }); } },
      { kind: 'stone', burst: (inst) => { const [x] = inst.P(625, 0), fs = inst.fs; burst('stone', 18, { x, y: inst.P(0, 400)[1], dx: fs * 380, dy: fs * 120, s0: 0.5, s1: 2.5, a0: 4.2, a1: 5.2, g: 0.3, l0: 700, l1: 1100, r0: 3, r1: 6, floor: inst.P(0, 1150)[1] }); } },
      { kind: 'stone', burst: (inst) => { const fs = inst.fs, [px, py] = inst.P(900, 350); burst('plank', 10, { x: px, y: py, dx: fs * 200, dy: fs * 120, s0: 1.5, s1: 4, a0: 3.6, a1: 5.8, g: 0.3, l0: 900, l1: 1300, r0: 5, r1: 9, floor: inst.P(0, 1180)[1] }); const [qx, qy] = inst.P(500, 500); burst('paint', 16, { x: qx, y: qy, dx: fs * 260, dy: fs * 200, s0: 0.5, s1: 2.2, a0: 0, a1: 6.28, g: 0.08, l0: 600, l1: 1000, r0: 1.6, r1: 3 }); paintH(16); } },
      { kind: null, pause: 200, burst: (inst) => { const fs = inst.fs, [x, y] = inst.P(625, 600); burst('paint', 22, { x, y, dx: fs * 380, dy: fs * 360, s0: 0.5, s1: 2, a0: 0, a1: 6.28, g: 0.06, l0: 600, l1: 1000, r0: 1.6, r1: 3 }); paintH(22); } },
    ];
    async function build(part) {
      sc.busy = true;
      plaqueWrap.classList.remove('on');
      load(part, true);
      const ready = Promise.all(part.insts.flatMap((i) => i.ST.map((e) => (e.decode ? e.decode().catch(() => {}) : null))));
      part.insts.forEach((inst, ii) => mkShine(inst, part, ii));
      look(part, true);
      const dots = dotsOf(part);
      part.dotEls.forEach((d, i) => { d.style.background = i ? '#3b2412' : '#4fe07a'; });
      dots.style.opacity = 1;
      await Promise.all([wait(800), ready]);
      for (let i = 0; i < 4; i++) { const ex = Object.assign({}, STEPS[i]); if (i === 3) ex.after = () => finishShine(part); await morph(part, i, i + 1, ex); }
      part.k = 4;
      if (part.insts[0].jet) await fonteWater(part.insts[0]);
      await wait(250);
      const fx = SX(part.cfg.camera[0]), fy = SY(part.cfg.camera[1]);
      SND.plim();
      push({ kind: 'glow', t0: performance.now(), life: 1100, x: fx, y: fy, vx: 0, vy: 0, g: 0, r: W * 0.35 });
      burst('spark', 36, { x: fx, y: fy, dx: W * 0.15, dy: W * 0.15, s0: 0.4, s1: 1.6, a0: 3.4, a1: 6.0, g: -0.02, l0: 900, l1: 1500, r0: 3, r1: 7 });
      shown++;
      paintBar(true);
      dots.style.opacity = 0;
      chest.animate([{ transform: 'translateY(-50%) scale(1)' }, { transform: 'translateY(-50%) scale(1.25) rotate(-8deg)' }, { transform: 'translateY(-50%) scale(1)' }], { duration: 500 });
      if (shown >= TOTAL) { SND.plim([1046.5, 1318.5, 1568, 2093]); burst('spark', 60, { x: W / 2, y: H * 0.45, dx: W * 0.45, dy: H * 0.3, s0: 0.3, s1: 1.4, a0: 0, a1: 6.28, g: -0.01, l0: 1000, l1: 1700, r0: 3, r1: 7 }); }
      await wait(1100);
      look(parts[shown]);
      await wait(750);
      sc.busy = false;
      if (S && S.dirty) { render(); return; }
      placePlaque();
    }
    let toastT = 0;
    function showToast(msg) {
      toast.textContent = msg; toast.classList.add('on');
      clearTimeout(toastT); toastT = later(() => toast.classList.remove('on'), 2600);
    }
    plaque.onclick = () => {
      if (sc.busy || dead) return;
      const save = get(), s = status(save, w), part = parts[s.next];
      if (!part || s.locked) return;
      ac(); // som liberado no toque (celular)
      const r = restore(save, w, s.next);
      if (!r.ok) {
        if (r.why === 'falta') {
          if (plaqueWrap.animate && !calm()) plaqueWrap.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 320 });
          try { const snd = S.opts.sound || root.Sound; if (snd && snd.play) snd.play('bad'); } catch (e) {}
          showToast(tr('hint'));
          plaqueState();
        }
        return;
      }
      persist(); // pago e gravado antes da animação: fechar no meio não cobra de novo
      const purse = S.root.querySelector('.lrr-purse'), pr = rectOf(purse);
      if (G) G.shown = Math.max(0, G.shown - r.custo); else paintBlue(whole(save.blue));
      if (pr) blueChip('gain-delta', r.custo, pr.left + pr.width / 2, pr.bottom + 4, -1);
      click();
      build(part);
    };
    // Monta a câmera já no recorte inicial, sem animar desde a origem ao abrir ou trocar de mundo.
    placePlaque();
    stage.prepend(cam);
    return {
      get busy() { return sc.busy; },
      plaqueState,
      destroy() {
        dead = true;
        timers.forEach(clearTimeout); timers.clear();
        ivs.forEach(clearInterval); ivs.clear();
        if (raf) cancelAnimationFrame(raf);
        stage.remove();
      },
      // ganchos de teste (gravação do vídeo / smoke test)
      _build: () => { plaque.onclick(); },
      _parts: parts,
    };
  }

  function isOpen() { return !!S; }
  function handleBack() { if (!S) return false; close(); return true; }
  function refresh() { if (!S) return; const save = get(); sync(save); S.pages = pagesFor(save); if (!S.pages.includes(S.page)) S.page = S.pages[0]; if (S.scene && S.scene.busy) S.dirty = true; else render(); }

  const api = { refundLegacyM2, open, close: (silent) => close(silent), isOpen, handleBack, refresh, reward, fly, sync, world, status, restore, retro, RETRO, STR, sfx: SND, unlockAudio: ac, _scene: () => S && S.scene };
  root.LRRestaurar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

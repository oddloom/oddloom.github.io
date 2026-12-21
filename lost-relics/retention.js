// Retenção (29/11): horários do lembrete da Expedição Diária e a cadência do aviso de recorde.
// Só contas: sem tela, rede ou save próprio, para dar para testar. Uso: node backend/retention.test.js
(function (root) {
  'use strict';
  const NOTE_HOUR = 19; // começo da noite, horário do aparelho
  const key = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const at = (base, days, hour) => { const d = new Date(base); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };

  // dr = save.dailyReward { day, last }. Devolve até 2 avisos: o próximo e um de volta, 2 dias depois.
  // cycle = tamanho do ciclo; keep = perder um dia não zera (Ticket Aventura)
  function dailyNotes(now, dr, cycle = 7, keep = false) {
    const today = new Date(now), claimedToday = !!dr && dr.last === key(today);
    let first;
    if (claimedToday) first = at(today, 1, NOTE_HOUR);
    else if (today.getHours() < NOTE_HOUR - 1) first = at(today, 0, NOTE_HOUR);
    else if (today.getHours() < 20) first = at(today, 0, 21); // saiu sem resgatar perto do horário: ainda dá tempo hoje
    else first = at(today, 1, NOTE_HOUR);
    // a sequência só está de pé no dia do aviso se o último resgate foi na véspera dele
    const alive = !!dr && dr.day >= 1 && (keep || dr.last === key(at(first, -1, 12)));
    return [
      alive ? { id: 102, at: first, text: 'note.daily', n: (dr.day % cycle) + 1 } : { id: 102, at: first, text: 'note.back' },
      { id: 103, at: at(first, 2, NOTE_HOUR), text: 'note.back' },
    ];
  }

  // ---------- aviso de recorde ----------
  const REC_EVERY = 3, REC_AFTER_YES = 6, REC_AFTER_NO = [12, 30], REC_MAX_NO = 3, REC_MIN_UNLOCKED = 6;
  const recState = (save) => save.recNudge || (save.recNudge = { n: 0, no: 0, yes: 0 });
  function recTick(save) { recState(save).n++; }
  function recWait(st) { return st.no ? REC_AFTER_NO[Math.min(st.no, REC_AFTER_NO.length) - 1] : st.yes ? REC_AFTER_YES : REC_EVERY; }
  // fase já vencida no Normal e ainda sem recorde no Difícil (a mais fácil primeiro; nunca a que acabou de jogar)
  function recCandidate(save, levels, justPlayed) {
    const stars = save.stars || {}, hard = save.hardBest || {};
    const L = levels.find((l) => l.id !== justPlayed && !l.puzzle && stars[l.id] && !hard[l.id]);
    return L ? L.id : 0;
  }
  function recDue(save, levels, justPlayed) {
    const st = recState(save);
    if (st.no >= REC_MAX_NO || (save.unlocked || 1) < REC_MIN_UNLOCKED || st.n < recWait(st)) return 0;
    return recCandidate(save, levels, justPlayed);
  }
  const recShown = (save) => { recState(save).n = 0; }; // fechar o app com o aviso aberto não faz ele voltar logo
  // fechou: espera bem mais; na 3ª vez não aparece nunca mais. Aceitou: zera as recusas.
  function recAnswer(save, yes) {
    const st = recState(save);
    st.n = 0;
    if (yes) { st.yes++; st.no = 0; } else st.no++;
  }

  const api = { NOTE_HOUR, dailyNotes, recTick, recDue, recShown, recAnswer, recCandidate, recWait };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LRRetention = api;
})(typeof window !== 'undefined' ? window : globalThis);

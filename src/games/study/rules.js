// 📖 공부 시간 규칙 (docs/dev/study.md) — 화면·연습용 서버가 같이 씀. ⚠️ 진짜 규칙은 supabase/175_study.sql, 바꾸면 같이
export const KINDS = { task: '과제', cert: '자격증', review: '복습', etc: '그 밖의 공부' };
export const ASK = 3600e3, EARLY = 3300e3, LIMIT = 5400e3, MIN = 60e3, LABEL = 30; // 확인을 묻는 때 · 확인을 받는 때 · 이만큼 확인이 없으면 일어남 · 이보다 짧으면 안 쌓음
const DAY = 864e5, KST = 9 * 3600e3, dayOf = (ms) => Math.floor((ms + KST) / DAY); // 한국 날짜 (번호)

/* 연습용 서버(src/localServer.js) 쪽 규칙. p = 회원 → 대답 */
export function studyLocal(fn, a, p, now) {
  if (!p) return { status: 'no_session' };
  const S = (p.study ||= { now: null, log: [] }), today = dayOf(now), mon = today - ((today + 3) % 7), sum = (L) => L.reduce((s, q) => s + q.secs, 0); let extra = {};
  const add = (r, to) => {
    if (to - r.ok < MIN) return 0; const mid = dayOf(to) * DAY - KST; let from = r.ok, got = 0;
    for (const end of from < mid ? [mid, to] : [to]) { const secs = Math.floor((end - from) / 1000); if (secs > 0) { S.log.push({ day: dayOf(from), kind: r.kind, label: r.label, from, to: end, secs }); got += secs; } from = end; } return got;
  };
  if (S.now && now > S.now.ok + LIMIT) { S.now = null; if (fn !== 'pingpong_study_start') extra.lost = true; }
  if (fn === 'pingpong_study_start') {
    const label = String(a.p_label || '').replace(/\p{Cc}/gu, ' ').trim(); if (!Object.hasOwn(KINDS, a.p_kind) || label.length > LABEL) return { status: 'bad' };
    if (!S.now) S.now = { kind: a.p_kind, label, start: now, ok: now, secs: 0 };
    else if (S.now.kind !== a.p_kind || S.now.label !== label) { const got = add(S.now, now); Object.assign(S.now, { kind: a.p_kind, label, ok: now, secs: S.now.secs + got }); }
  } else if (fn === 'pingpong_study_check') { if (S.now && now >= S.now.ok + EARLY) { S.now.secs += add(S.now, now); S.now.ok = now; } }
  else if (fn === 'pingpong_study_stop') { extra.got = S.now ? S.now.secs + add(S.now, now) : 0; S.now = null; }
  const wk = S.log.filter((q) => q.day >= mon), has = (d) => S.log.some((q) => q.day === d), last = S.log.at(-1); let d = has(today) ? today : today - 1, days = 0; while (has(d)) { days++; d--; }
  return { status: 'ok', now, run: S.now ? { ...S.now } : null, today: sum(wk.filter((q) => q.day === today)), week: Array.from({ length: 7 }, (_, i) => sum(wk.filter((q) => q.day === mon + i))), kinds: wk.reduce((o, q) => ({ ...o, [q.kind]: (o[q.kind] || 0) + q.secs }), {}), total: sum(S.log), days, last: last ? { kind: last.kind, label: last.label } : null, ...extra };
}

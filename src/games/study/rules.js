// 📖 공부 시간 규칙 (docs/dev/study.md) — 화면·연습용 서버가 같이 씀. ⚠️ 진짜 규칙은 supabase/175_study.sql·176_study_room.sql, 바꾸면 같이
// 🚧 독서실 열기 스위치 (12/29 사용자: 이번 본 서비스 업데이트에서는 뺌). 테스트 버전·개발·게임 켜기.bat(서버 주소 없음) = 늘 열림 · 본 서비스 = STUDY_SWITCH가 true일 때만 (간판·입구·지도·이어서 앉기)
// 열 때: SQL 175 → 176을 먼저 실행하고 false → true 한 줄
const STUDY_SWITCH = false;
export const STUDY_OPEN = STUDY_SWITCH || (() => { try { const env = import.meta.env || {}; return !!(env.DEV || !env.VITE_SUPABASE_URL || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production')); } catch { return false; } })();
export const KINDS = { task: '과제', cert: '자격증', review: '복습', etc: '그 밖의 공부' };
export const ASK = 3600e3, EARLY = 3300e3, LIMIT = 5400e3, MIN = 60e3, LABEL = 30; // 확인을 묻는 때 · 확인을 받는 때 · 이만큼 확인이 없으면 일어남 · 이보다 짧으면 안 쌓음
export const SEATS = 24, FLOORS = 3, STAMPS = ['화이팅', '잘하고 있어요', '같이 끝내요', '쉬엄쉬엄']; // 한 층 자리 · 층 · 쪽지 도장(서버는 번호만 앎, 순서 바꾸지 않기)
const DAY = 864e5, KST = 9 * 3600e3, dayOf = (ms) => Math.floor((ms + KST) / DAY); // 한국 날짜 (번호)

/* 지금 방의 모습 (176 pingpong__study_room과 같은 규칙) */
const live = (q, now) => q.study?.now && now <= q.study.now.ok + LIMIT && !((q.bannedUntil || 0) > now) ? q.study.now : null;
function roomLocal(p, all, now) {
  const today = dayOf(now), mon = today - ((today + 3) % 7), from = (d) => d * DAY - KST, sums = all.filter((q) => q.study && !((q.bannedUntil || 0) > now)).map((q) => {
    const r = live(q, now), log = q.study.log, add = (d) => (r ? Math.floor((now - Math.max(r.ok, from(d))) / 1000) : 0), sum = (d) => log.reduce((s, x) => s + (x.day >= d ? x.secs : 0), 0) + add(d); return { q, r, day: sum(today), week: sum(mon) };
  });
  const rank = sums.filter((x) => x.week >= 60).sort((a, b) => b.week - a.week || (a.q.nick < b.q.nick ? -1 : 1)).map((x, _, L) => ({ q: x.q, nick: x.q.nick, secs: x.week, r: 1 + L.filter((y) => y.week > x.week).length })), my = p && rank.find((x) => x.q === p), nickOf = (id) => all.find((q) => q.id === id)?.nick;
  return { status: 'ok', now, seats: sums.filter((x) => x.r && x.r.seat != null).sort((a, b) => a.r.seat - b.r.seat).map(({ q, r, day }) => ({ nick: q.nick, seat: r.seat, kind: r.kind, today: day, look: q.equip || {}, gifts: (q.study.gifts || []).filter((g) => g.at >= r.start && nickOf(g.from)).sort((a, b) => a.at - b.at).map((g) => ({ kind: g.kind, stamp: g.stamp, from: nickOf(g.from) })) })),
    top: rank.slice(0, 3).map(({ nick, secs, r }) => ({ nick, secs, r })), mine: my ? { r: my.r, secs: my.secs } : null };
}

/* 연습용 서버(src/localServer.js) 쪽 규칙. p = 회원, all = 모든 회원 → 대답 */
export function studyLocal(fn, a, p, now, all = []) {
  if (fn === 'pingpong_study_room') return roomLocal(p, all, now);
  if (!p) return { status: 'no_session' };
  const S = (p.study ||= { now: null, log: [] }), today = dayOf(now), mon = today - ((today + 3) % 7), sum = (L) => L.reduce((s, q) => s + q.secs, 0); let extra = {};
  const add = (r, to) => {
    if (to - r.ok < MIN) return 0; const mid = dayOf(to) * DAY - KST; let from = r.ok, got = 0;
    for (const end of from < mid ? [mid, to] : [to]) { const secs = Math.floor((end - from) / 1000); if (secs > 0) { S.log.push({ day: dayOf(from), kind: r.kind, label: r.label, from, to: end, secs }); got += secs; } from = end; } return got;
  };
  if (fn === 'pingpong_study_gift') {
    if (!['coffee', 'note'].includes(a.p_kind) || !STAMPS[a.p_stamp]) return { status: 'bad' }; const q = all.find((x) => x.nick === a.p_nick), r = q && live(q, now); if (!r || r.seat == null) return { status: 'gone' }; if (q === p) return { status: 'own' };
    const G = (q.study.gifts ||= []), old = G.findIndex((g) => g.from === p.id && g.kind === a.p_kind); if (old >= 0 && a.p_kind === 'coffee' && G[old].at >= r.start) return { status: 'already' }; if (old >= 0) G.splice(old, 1); G.push({ from: p.id, kind: a.p_kind, stamp: a.p_kind === 'note' ? a.p_stamp : 0, at: now }); return roomLocal(p, all, now);
  }
  const sit = fn === 'pingpong_study_sit'; if (sit) {
    if (!Number.isInteger(a.p_seat) || a.p_seat < 0 || a.p_seat >= SEATS * FLOORS) return { status: 'bad' };
    for (const q of all) if (q !== p && q.study?.now?.seat === a.p_seat) { if (now > q.study.now.ok + LIMIT) q.study.now.seat = null; else return { status: 'taken' }; } fn = 'pingpong_study_start';
  }
  if (S.now && now > S.now.ok + LIMIT) { S.now = null; if (fn !== 'pingpong_study_start') extra.lost = true; }
  if (fn === 'pingpong_study_start') {
    const label = String(a.p_label || '').replace(/\p{Cc}/gu, ' ').trim(); if (!Object.hasOwn(KINDS, a.p_kind) || label.length > LABEL) return { status: 'bad' };
    if (!S.now) S.now = { kind: a.p_kind, label, start: now, ok: now, secs: 0 };
    else if (S.now.kind !== a.p_kind || S.now.label !== label) { const got = add(S.now, now); Object.assign(S.now, { kind: a.p_kind, label, ok: now, secs: S.now.secs + got }); }
    if (sit) S.now.seat = a.p_seat;
  } else if (fn === 'pingpong_study_check') { if (S.now && now >= S.now.ok + EARLY) { S.now.secs += add(S.now, now); S.now.ok = now; } }
  else if (fn === 'pingpong_study_stop') { extra.got = S.now ? S.now.secs + add(S.now, now) : 0; S.now = null; }
  const wk = S.log.filter((q) => q.day >= mon), has = (d) => S.log.some((q) => q.day === d), last = S.log.at(-1); let d = has(today) ? today : today - 1, days = 0; while (has(d)) { days++; d--; }
  return { status: 'ok', now, run: S.now ? { ...S.now } : null, today: sum(wk.filter((q) => q.day === today)), week: Array.from({ length: 7 }, (_, i) => sum(wk.filter((q) => q.day === mon + i))), kinds: wk.reduce((o, q) => ({ ...o, [q.kind]: (o[q.kind] || 0) + q.secs }), {}), total: sum(S.log), days, last: last ? { kind: last.kind, label: last.label } : null, ...extra };
}

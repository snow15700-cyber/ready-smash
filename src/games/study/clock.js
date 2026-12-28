// ⏱️ 공부 시간 화면 쪽 (docs/dev/study.md) — 세는 것은 서버(175_study.sql). 여기는 서버 시각에 맞춰 보여 주고, 1시간마다 확인을 물음
//  · 창이 뒤에 있어도 셈(시각의 차이로 계산) · 손님은 같은 규칙을 이 화면에서만(안 남음)
import { account, studyCall } from '../../account.js';
import { ASK, LIMIT, studyLocal } from './rules.js';

export const hm = (s) => { const m = Math.floor(s / 60), h = Math.floor(m / 60); return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
export const clockText = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
export const RUN_KEY = 'smash-study-run'; // 이 기기에서 재는 중 = 계정 번호 (다시 켰을 때 광장에서 알려 줌, plazaStudy.js)
const guestP = {}, title0 = () => document.title.replace(/^계속하고 있나요\? · /, '');

export function createClock({ onChange, onLost }) {
  const guest = !account.loggedIn; let d = null, skew = 0, dead = false, lost = false, asking = false, checking = false;
  const now = () => Date.now() + skew, flag = () => { try { if (d?.run && !guest) localStorage.setItem(RUN_KEY, String(account.player?.id ?? '')); else localStorage.removeItem(RUN_KEY); } catch { /* 저장 못 해도 됨 */ } };
  async function ask(what, kind, label, seat) {
    const t0 = Date.now(), r = guest ? studyLocal(`pingpong_study_${what}`, { p_kind: kind, p_label: label, p_seat: seat }, guestP, t0) : await studyCall(what, kind, label, seat);
    if (dead || r.status !== 'ok') return r; skew = r.now - (t0 + Date.now()) / 2; const had = !!d?.run; d = r; lost = !!r.lost; flag(); beat(); onChange?.(); if (r.lost && had) onLost?.(); return r;
  }
  function beat() { // 1초마다: 확인할 때가 됐나 · 놓쳤나
    const was = asking, r = d?.run; asking = !!r && now() - r.ok >= ASK; const t = title0(), blink = asking && Math.floor(Date.now() / 1000) % 2 === 0; document.title = blink ? `계속하고 있나요? · ${t}` : t; if (was !== asking) onChange?.();
    if (r && now() - r.ok > LIMIT + 1500 && !checking) { checking = true; ask('me').finally(() => { setTimeout(() => { checking = false; }, 15e3); }); }
  }
  const timer = setInterval(beat, 1000);
  return {
    guest, load: () => ask('me'), sit: (k, l, seat) => ask('sit', k, l, seat), start: (k, l) => ask('start', k, l), check: () => ask('check'), stop: () => ask('stop'),
    get data() { return d; }, get run() { return d?.run || null; }, get asking() { return asking; }, get lost() { return lost; }, left: () => (d?.run ? d.run.ok + LIMIT - now() : 0),
    sitting: () => (d?.run ? d.run.secs + Math.max(0, Math.floor((now() - d.run.ok) / 1000)) : 0),
    sum() { // 아직 안 쌓인 지금 구간까지 더해서 보여 줌
      const live = d?.run ? Math.max(0, Math.floor((now() - d.run.ok) / 1000)) : 0, day = (new Date(now() + 9 * 3600e3).getUTCDay() + 6) % 7, week = (d?.week || [0, 0, 0, 0, 0, 0, 0]).slice(); week[day] += live; return { today: (d?.today || 0) + live, week, day, total: (d?.total || 0) + live, days: (d?.days || 0) + (live >= 60 && !d?.today ? 1 : 0) };
    },
    dispose() { dead = true; clearInterval(timer); document.title = title0(); },
  };
}

// 💛 나를 알아보는 주민 (docs/dev/residents.md 7-7) — 먼저 반기기·이름 부르기·내 기록 아는 척·배웅. 글과 규칙만(three·광장 없음)
//  대사는 사용자 확인(2027-01-02, 상황별 목록). 새로 넣거나 바꿀 때는 먼저 보여 줄 것. {이름} = 닉네임 자리 — 화면에 그릴 때만 채움(AI 회사로는 안 보냄)
//  들은 이야기(메모)와 아직 안 꺼낸 소식은 이 브라우저에만 — 서버에 없어서 운영자도 못 봄(사용자 1/2). 만난 날 수·별명은 서버(SQL 201, 로그인한 사람만) — 서버가 안 되면 이 기기에 적힌 마지막 날로만 인사
import { account, resFriend } from '../../account.js';
import { MEMOS, tierOf } from './ai/rules.js';

export const FRIEND = {
  caster: {
    first: '아~ 처음 보는 선수입니다! 반가워요, 저는 마이크 박이에요!',
    hi: ['{이름} 선수, 아침 일찍 입장! 잘 잤어요?', '아~ {이름} 선수 왔습니다! 오늘 안 오나 했어요!', '{이름} 선수, 오늘 하루도 완주했습니다! 고생했어요!'], // 아침(5~11시) · 낮(11~18시) · 저녁과 밤
    rain: '{이름} 선수, 비를 뚫고 왔습니다! 안 젖었어요?',
    back: (d) => `{이름} 선수, ${d} 만의 복귀전입니다! 반가워요!`, // 이틀~엿새 만
    long: '이게 누굽니까! {이름} 선수가 돌아왔습니다! 잘 지냈어요?', // 이레부터
    // 소식 [오늘, 어제, 그 전] — 한 번씩만 꺼냄
    win: ['아까 그 승리, 제가 다 봤습니다! 목이 다 쉬었어요!', '어제 그 승리, 제가 다 봤습니다! 목이 다 쉬었어요!', '지난번 그 승리, 제가 다 봤습니다! 목이 다 쉬었어요!'],
    lose: ['졌어도 그 랠리는 명장면이었어요. 저는 봤습니다.'],
    fish: ['아까 그 월척! 아직도 그 얘기만 하고 다닙니다!', '어제 그 월척! 아직도 그 얘기만 하고 다닙니다!', '지난번 그 월척! 아직도 그 얘기만 하고 다닙니다!'],
    look: '잠깐, 옷 바뀌었죠? 오늘의 패션 금메달입니다!',
    ask: ['속보가 필요합니다! {이름} 선수, 점심 뭐 먹었어요?', '오늘 컨디션은 몇 점입니까? 저는 {이름} 선수 봐서 9점!', '요즘 제일 재밌는 거 뭐예요? 저도 좀 끼워 주세요!'], // AI 대화를 열 때만 (대답할 칸이 있으니까)
    // 친해지면 (만난 날 3일 = 아는 사이, 10일 = 단짝). 그 사이가 된 날 첫 줄을 한 번 꺼내고, 그다음엔 가끔
    tier: [[], ['{이름} 선수 자리는 늘 비워 둡니다. 중계석 바로 옆자리요!'], ['사실 저, 관중 없을 땐 좀 떨려요. 그래서 혼자서도 떠드는 거예요.', '이건 방송에 안 나가는 얘긴데요, {이름} 선수 올 때가 제일 신나요.']],
    pet: "이제 '에이스'라고 불러도 됩니까?", yes: '이건 방송에 안 나가는 얘긴데요, {이름} 선수 올 때가 제일 신나요.', no: '{이름} 선수 자리는 늘 비워 둡니다. 중계석 바로 옆자리요!',
    bye: ['{이름} 선수, 퇴장합니다! 기립 박수! 또 봐요!', '후반전도 힘내요! 여기서 응원할게요!'], // 둘째는 평일 낮(9~18시)에만 번갈아
  },
};
const AGO = ['', '', '이틀', '사흘', '나흘', '닷새', '엿새'], KEEP = 3; // 소식은 사흘까지만 아는 척
const nick = () => account.nick || '선수', dayOf = (ms) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 6e4) / 864e5);
export const fill = (s, n = nick()) => String(s ?? '').replace(/\{\s*이름\s*\}/g, () => n).replace(/\{[^}]*(?:\}|$)/g, '').replace(/ {2,}/g, ' ').trim(); // 모르는 칸·잘린 칸은 지움

let memo = null, of = ''; // 지금 사람의 기억 { at: { 주민: 마지막 만난 날 }, news: { win·lose·fish: 시각 }, look, n: { 차례 } }
const key = () => `smash-res-friend:${account.loggedIn ? account.player?.id : 'guest'}`;
// ── 서버에 있는 사이 (SQL 201). srv = { 주민: { days, gap, pet } } · null = 아직 모름
let srv = null, who = '', busyTill = 0, chain = Promise.resolve();
const me = () => (account.loggedIn ? String(account.player?.id) : '');
const fr = (id) => (who === me() && srv?.[id]) || null;
function call(act, id, val) { // 차례대로 하나씩 (늦게 온 옛 답이 새 것을 덮지 않게)
  const p = me(); return (chain = chain.then(async () => { if (!p || p !== me()) return { status: 'guest' }; const r = await resFriend(act, id, val).catch(() => null); if (p === me() && r?.status === 'ok') { srv = r.friends || {}; who = p; } return r || { status: 'error' }; }));
}
// 사이를 읽었나 (처음 인사하기 전에). 손님이거나 서버가 안 되면 4초 뒤 그냥 true
export function ready(now = performance.now()) {
  const p = me(); if (!p || (who === p && srv)) return true; if (ready.p !== p) { ready.p = p; busyTill = now + 4000; call('me').then((r) => { if (r.status !== 'ok') busyTill = 0; }); } return now > busyTill;
}
export const reload = () => call('me');
export const petOf = (id) => fr(id)?.pet || '', callOf = (id) => petOf(id) || nick();
export const petDue = (id) => !!fr(id) && !!FRIEND[id]?.pet && fr(id).pet == null && tierOf(fr(id).days) === 2;
export const setPet = (id, yes) => call('pet', id, yes ? 'yes' : 'no');
const today = () => dayOf(Date.now());
// 들은 이야기: { id, memo, line, day, told } 다섯 줄까지, 마지막으로 이야기한 지 60일이면 지움. 로그인한 사람 것만
export function memosOf(id) { const m = mine(), L = me() && m.memos[id]; if (!L) return []; if (today() - (m.talk[id] ?? today()) > 60) { delete m.memos[id]; save(); return []; } return L; }
export function talked(id, note) { // 이야기를 나눔 → 새로 적었나
  const m = mine(); m.talk[id] = today(); const L = memosOf(id), ok = !!note && !L.some((x) => x.memo === note.memo); if (ok) m.memos[id] = [...L, { id: Math.max(0, ...L.map((x) => x.id)) + 1, memo: note.memo, line: note.line, day: today(), told: false }].slice(-MEMOS); save(); return ok;
}
export function dropMemo(id, n) { const m = mine(); m.memos[id] = memosOf(id).filter((x) => x.id !== +n); save(); return { status: 'ok' }; }
export async function forgetMe(id) { const r = await call('forget', id); if (r.status === 'ok') { // 서버의 만난 날·별명이 지워졌을 때만 이 브라우저 것도
    const m = mine(); delete m.at[id]; delete m.memos[id]; delete m.talk[id]; for (const k of Object.keys(m.n)) if (k.endsWith(`-${id}`)) delete m.n[k]; save(); } return r; }
export function newDay(id) { const m = mine(); if (m.at[id]) m.at[id]--; for (const x of memosOf(id)) x.day--; save(); return reload(); } // 시험용

function mine() {
  const k = key(); if (memo && of === k) return memo; of = k; let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch { /* 못 읽으면 처음부터 */ }
  const o = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}); return (memo = { at: o(v?.at), news: o(v?.news), talk: o(v?.talk), memos: Object.fromEntries(Object.entries(o(v?.memos)).map(([q, L]) => [q, (Array.isArray(L) ? L : []).filter((x) => typeof x?.memo === 'string' && typeof x.line === 'string').slice(-MEMOS)])), look: typeof v?.look === 'string' ? v.look : null, n: o(v?.n) });
}
const save = () => { try { localStorage.setItem(key(), JSON.stringify(memo)); } catch { /* 저장 안 됨 */ } };
const turn = (k, list) => { const m = mine(), i = (Number.isInteger(m.n[k]) ? m.n[k] : 0) % list.length; m.n[k] = i + 1; save(); return list[i]; };
const wear = () => { const e = account.player?.equip || {}; return ['hair', 'head', 'face', 'acc', 'body'].map((c) => e[c] || '').join(); };

// 경기·낚시에서 부름 (ui/plazaChat.js): kind = 'win' | 'lose' | 'fish'. 이긴 소식과 진 소식은 마지막 것만
export function note(kind, now = Date.now()) { const m = mine(); if (kind !== 'fish') { delete m.news.win; delete m.news.lose; } m.news[kind] = now; save(); }
export const met = (id, now) => mine().at[id] === dayOf(now); // 오늘 이미 인사했나
// 오늘 첫인사. 아는 주민이 아니거나 오늘 이미 했으면 ''
export function greet(id, now, rain = false) {
  const F = FRIEND[id]; if (!F || met(id, now)) return ''; const m = mine(), g = fr(id)?.gap, gap = Math.min(dayOf(now) - (m.at[id] ?? -Infinity), g ?? Infinity), h = new Date(now).getHours(); m.at[id] = dayOf(now); m.look ??= wear(); save();
  if (me()) call('meet', id); if (g === 0) return ''; // 다른 PC에서 오늘 이미 인사함
  return !Number.isFinite(gap) ? F.first : gap > 6 ? F.long : gap > 1 ? F.back(AGO[gap]) : rain ? F.rain : F.hi[h >= 5 && h < 11 ? 0 : h >= 11 && h < 18 ? 1 : 2];
}
// 아직 안 꺼낸 내 소식 하나 (없으면 '')
export function news(id, now) {
  const F = FRIEND[id]; if (!F) return ''; const m = mine();
  for (const k of ['fish', 'win', 'lose']) { const t = m.news[k]; if (!t) continue; delete m.news[k]; save(); const d = dayOf(now) - dayOf(t); if (d >= 0 && d <= KEEP) return F[k][Math.min(d, F[k].length - 1)]; }
  const w = wear(), old = m.look; if (w !== old) { m.look = w; save(); if (old !== null) return F.look; } return '';
}
// 지난번에 들은 이야기를 먼저 꺼냄 (다른 날, 한 번씩)
function recall(id) { const x = memosOf(id).find((q) => q.day < today() && !q.told); if (!x) return ''; x.told = true; save(); return x.line; }
// 인사 다음에 할 말: 기억 → 소식 → 막 친해졌으면 그 말 (없으면 '')
export function more(id, now) {
  const F = FRIEND[id]; if (!F) return ''; const s = recall(id) || news(id, now); if (s) return s;
  const t = tierOf(fr(id)?.days || 0), m = mine(), k = `tier-${id}`; if (t > (m.n[k] || 0)) { m.n[k] = t; save(); return F.tier[t][0]; } return '';
}
// 그래도 없으면 돌아가며: base(묻기 또는 늘 하는 말) + 친해진 뒤의 말
export const chat = (id, base) => turn(`say-${id}`, [...base, ...FRIEND[id].tier.slice(0, tierOf(fr(id)?.days || 0) + 1).flat()]);
export function byeOf(id, now) { const d = new Date(now), h = d.getHours(), work = d.getDay() % 6 && h >= 9 && h < 18, B = FRIEND[id].bye; return work ? turn(`bye-${id}`, B) : B[0]; }

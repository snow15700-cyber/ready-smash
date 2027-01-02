// 💛 나를 알아보는 주민 (docs/dev/residents.md 7-7) — 먼저 반기기·이름 부르기·내 기록 아는 척·배웅. 글과 규칙만(three·광장 없음)
//  대사는 사용자 확인(2027-01-02, 상황별 목록). 새로 넣거나 바꿀 때는 먼저 보여 줄 것. {이름} = 닉네임 자리 — 화면에 그릴 때만 채움(AI 회사로는 안 보냄)
//  마지막으로 만난 날·아직 안 꺼낸 소식은 이 기기에만, 닉네임마다 (서버 기억은 다음 단계)
import { account } from '../../account.js';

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
    bye: ['{이름} 선수, 퇴장합니다! 기립 박수! 또 봐요!', '후반전도 힘내요! 여기서 응원할게요!'], // 둘째는 평일 낮(9~18시)에만 번갈아
  },
};
const AGO = ['', '', '이틀', '사흘', '나흘', '닷새', '엿새'], KEEP = 3; // 소식은 사흘까지만 아는 척
const nick = () => account.nick || '선수', dayOf = (ms) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 6e4) / 864e5);
export const fill = (s, n = nick()) => String(s ?? '').replace(/\{\s*이름\s*\}/g, () => n).replace(/\{[^}]*(?:\}|$)/g, '').replace(/ {2,}/g, ' ').trim(); // 모르는 칸·잘린 칸은 지움

let memo = null, of = ''; // 지금 사람의 기억 { at: { 주민: 마지막 만난 날 }, news: { win·lose·fish: 시각 }, look, n: { 차례 } }
const key = () => `smash-res-friend:${account.loggedIn ? account.player?.id : 'guest'}`;
function mine() {
  const k = key(); if (memo && of === k) return memo; of = k; let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch { /* 못 읽으면 처음부터 */ }
  const o = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}); return (memo = { at: o(v?.at), news: o(v?.news), look: typeof v?.look === 'string' ? v.look : null, n: o(v?.n) });
}
const save = () => { try { localStorage.setItem(key(), JSON.stringify(memo)); } catch { /* 저장 안 됨 */ } };
const turn = (k, list) => { const m = mine(), i = (Number.isInteger(m.n[k]) ? m.n[k] : 0) % list.length; m.n[k] = i + 1; save(); return list[i]; };
const wear = () => { const e = account.player?.equip || {}; return ['hair', 'head', 'face', 'acc', 'body'].map((c) => e[c] || '').join(); };

// 경기·낚시에서 부름 (ui/plazaChat.js): kind = 'win' | 'lose' | 'fish'. 이긴 소식과 진 소식은 마지막 것만
export function note(kind, now = Date.now()) { const m = mine(); if (kind !== 'fish') { delete m.news.win; delete m.news.lose; } m.news[kind] = now; save(); }
export const met = (id, now) => mine().at[id] === dayOf(now); // 오늘 이미 인사했나
// 오늘 첫인사. 아는 주민이 아니거나 오늘 이미 했으면 ''
export function greet(id, now, rain = false) {
  const F = FRIEND[id]; if (!F || met(id, now)) return ''; const m = mine(), was = m.at[id], gap = dayOf(now) - was, h = new Date(now).getHours(); m.at[id] = dayOf(now); m.look ??= wear(); save();
  return !Number.isFinite(was) ? F.first : gap > 6 ? F.long : gap > 1 ? F.back(AGO[gap]) : rain ? F.rain : F.hi[h >= 5 && h < 11 ? 0 : h >= 11 && h < 18 ? 1 : 2];
}
// 아직 안 꺼낸 내 소식 하나 (없으면 '')
export function news(id, now) {
  const F = FRIEND[id]; if (!F) return ''; const m = mine();
  for (const k of ['fish', 'win', 'lose']) { const t = m.news[k]; if (!t) continue; delete m.news[k]; save(); const d = dayOf(now) - dayOf(t); if (d >= 0 && d <= KEEP) return F[k][Math.min(d, F[k].length - 1)]; }
  const w = wear(), old = m.look; if (w !== old) { m.look = w; save(); if (old !== null) return F.look; } return '';
}
export const askOf = (id) => turn(`ask-${id}`, FRIEND[id].ask);
export function byeOf(id, now) { const d = new Date(now), h = d.getHours(), work = d.getDay() % 6 && h >= 9 && h < 18, B = FRIEND[id].bye; return work ? turn(`bye-${id}`, B) : B[0]; }

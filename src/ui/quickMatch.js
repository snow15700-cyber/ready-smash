// ⚡ 빠른 매치 (docs/dev/modes.md 6-0, 12/8 사용자 확정) — 🔀 랜덤 매칭을 대신할 '가상 로비'
// 2단계: 진짜 모집·참가·철회 (광장 상태 메시지 칸 'qm', 서버 없음).
// 3단계: 다 차면 방장 PC가 자리를 정해 {k:'qmm'} 한 번 → 모두 옛 랜덤 매칭의 '매칭 성공 → 3·2·1 → GO 순간이동'(ui/randomMatch.js rmQuick)
//   복식·대어잡이 2명이 10초 그대로면 방장에게 '단식으로 그냥 진행할까요?' / '2명이서 출항할까요?' · 복식 3명 = '계속 기다리고 있어요..'
//   빈 탁구대·빈 배가 없으면 '빈 탁구대를 기다리는 중…' → 생기면 바로
// 4단계: 옛 '🔀 랜덤 매칭' 줄서기를 없애고 모두에게 · 경기 끝 자리 판에 '⚡ 다시 빠른 매치'(같은 종류로 내가 방장인 모집).
//  · 모양 = 시안 B(로비 판 한 장) + C의 자리 동그라미 (사용자 12/8). 왼쪽 위 상태 알약(.pz-top) 바로 아래, 폭을 똑같이 맞춤.
//  · 맨 윗줄: '⚡ 빠른 매치' → 누르면 그 자리에 [탁구 단식] [탁구 복식] [🐋 대어잡이] [📝 빈 문서 열기] [✕]
//    📝 빈 문서 열기(12/16 사용자: 이름 바꿈) = 🕵️ 라이어 게임 — 모집 없이 새 탭으로 📝 필기 노트 라이어 게임 방(`/memo.html?liar=1` → 채팅 목록(로비)을 펼친 채로, 방은 [열기]로 직접 — docs/dev/memo.md 3-3·9·12장)
//  · 📱 휴대폰(1/2 사용자): 탁구는 1대1만이라 고르는 줄 = 단식·대어잡이, 남의 복식 모집은 보이기만. 모양은 styles/quietMobileQm.css
//  · 내 모집: 시간 · 자리 동그라미 · N/정원 · 모집 취소 · 재밌는 문구
//  · 다른 사람 모집(최대 3개): 'OO · 탁구 복식' · 시간 · 자리 동그라미 · N/정원 · [참가] ↔ [참가 철회하기]
// 상태 칸 qm (⚠️ 이름 바꾸지 않기): 방장 { k: 'single'|'double'|'bf', at: 모집 시작(서버 시계) } · 참가자 { j: 방장 id, at: 참가한 때(서버 시계) }
//  · 모집 순서·사람 순서는 모두 at(같으면 id) — 모든 PC가 같은 규칙으로 줄을 세움 (방장 PC가 기준 — 3단계에서 짝 메시지)
//  · 4번째 모집·두 번째 대어잡이 모집이 겹쳐 생기면 늦은 쪽 PC가 스스로 닫음 · 정원보다 늦게 참가한 사람은 스스로 빠짐
import { account, myEquip, rmSkill, srvNow, syncServerClock } from '../account.js';
import { playUI } from '../audio.js';
import { joinMemo, makeCode } from '../net.js';
import { SOLO } from '../solo/flag.js';
import { duoOn } from './duo.js';
import { quickMsg, quickPeople, quickSend, quickSync } from './quickNet.js';
import { room } from './room.js';
import { curScreen } from './screen.js';
import { hud } from './hud.js';
import { addon, plazaApi, registerAddon } from './plazaAddons.js';
import { funLine } from './funLines.js';
import { rmBusy, rmQuick } from './randomMatch.js';
import { QUIET } from '../quietTag.js';
import { IS_MOBILE, QUIET_M, game, myNick } from './state.js';

export const QM_ON = !IS_MOBILE || QUIET_M; // 휴대폰 옛 모양(?hud=old)에는 놓을 자리가 없어 숨김
const KINDS = {
  single: { t: '탁구 단식', ico: '🏓', max: 2 },
  double: { t: '탁구 복식', ico: '🏓', max: 4 },
  bf: { t: '대어잡이', ico: '🐋', max: 3 },
};
const MAX_REC = 3; // 한 번에 모집 최대 3개 (사용자 12/8 — 화면이 난잡하지 않게)
const AFK_MS = 120000; // 2분 동안 클릭·키보드가 없으면 모집 닫힘 / 참가 빠짐
const crewAd = () => addon('bigfishCrew');
const ASK_MS = 10000; // 복식·대어잡이 2명이 이만큼 그대로면 방장에게 '단식으로?' / '2명이서?' (사용자 12/8)
let funKey = '', funTxt = ''; // 모집 중 재밌는 문구 (funLines.js), 5초마다 다음 것

// mine: 내 모집 { k, at } · join: 참가 { h: 방장 id, at, nick, k } · menu: 세 종류 펼침
// prompt: 방장 안내 'ask' | 'wait3' | null · sig/sigAt: 지금 사람들·그때부터 · declined: '더 기다릴게요' · spot: 'boat' = 배를 기다림
// sentAt: 짝 메시지 보낸 때 (겹쳐 보내지 않게) · snap: 매칭 직전 모집/참가 (겹쳐서 깨지면 되살림) · missAt: 참가한 모집이 안 보이기 시작한 때
export const qm = { mine: null, join: null, menu: false, lastAct: Date.now(), fake: [], prompt: null, sig: '', sigAt: 0, declined: false, spot: null, sentAt: 0, snap: null, missAt: 0 };

const css = document.createElement('style');
css.textContent = `
#qm { position: fixed; z-index: 11; top: var(--qm-top, 74px); left: var(--qm-left, clamp(16px, 2.2vw, 28px)); width: var(--qm-w, 380px);
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; pointer-events: none; }
#qm.hidden { display: none; }
body:not(.fishing-on):not(.cover-on):not(.home-on):has(#lobby .howto-pop:not(.hidden), #pz-who:not(.hidden)) #qm { visibility: hidden; } /* 광장 안내 창·사람 목록이 뜨면 비켜 줌 */
#qm button { font-family: inherit; color: #fff; border: 0; cursor: pointer; }
/* 판 한 장 — 왼쪽 위 상태 알약과 같은 유리 */
#qm .qm-board { pointer-events: auto; box-sizing: border-box; width: 100%; display: flex; flex-direction: column; gap: 5px; padding: 5px; border-radius: 20px;
  background: rgba(28,38,66,.62); border: 1px solid var(--glass-line, rgba(255,255,255,.22)); box-shadow: 0 8px 22px rgba(0,0,0,.2); backdrop-filter: blur(8px); }
#qm .qm-head { display: flex; align-items: center; gap: 8px; min-height: 34px; }
#qm .qm-go { height: 34px; padding: 0 15px; border-radius: 999px; font-weight: 800; font-size: 14.5px; white-space: nowrap;
  background: linear-gradient(180deg, #ff9a3c, #f26b1d); box-shadow: 0 4px 12px rgba(242,107,29,.35), inset 0 1px 0 rgba(255,255,255,.35); }
#qm .qm-go:hover { filter: brightness(1.07); }
#qm .qm-hd { font-size: 12px; font-weight: 600; opacity: .7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#qm .qm-hd b { opacity: 1; font-weight: 800; }
/* 세 종류 */
#qm .qm-menu { display: flex; gap: 5px; }
#qm .qm-k { position: relative; flex: 1; min-width: 0; height: 46px; padding: 0 4px; border-radius: 15px; display: flex; align-items: center; justify-content: center; gap: 6px;
  font-weight: 800; font-size: 13.5px; background: rgba(255,255,255,.1); white-space: nowrap; }
#qm .qm-k b { font-size: 19px; }
#qm .qm-k span { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.15; }
#qm .qm-k small { font-size: 10.5px; font-weight: 600; opacity: .65; }
#qm .qm-k:hover:not(.dis) { background: #f26b1d; }
#qm .qm-k.dis { cursor: not-allowed; color: rgba(255,255,255,.38); background: rgba(255,255,255,.05); }
#qm .qm-k.dis b { filter: grayscale(1); opacity: .45; }
#qm .qm-close { width: 40px; height: 46px; border-radius: 15px; font-size: 16px; background: rgba(255,255,255,.1); }
#qm .qm-close:hover { background: rgba(224,51,60,.85); }
#qm .qm-k .qm-beta { position: absolute; top: -5px; right: -3px; font-style: normal; font-size: 8.5px; font-weight: 900; letter-spacing: .4px; padding: 1px 4px; border-radius: 6px;
  background: #7c4dff; color: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.3); line-height: 1.3; }
#qm .qm-k.liar small { opacity: .85; }
#qm .qm-full { padding: 0 6px 2px; font-size: 12px; font-weight: 700; color: #ffd9ae; }
/* 마우스 안내 */
#qm [data-tip]:hover { z-index: 5; }
#qm [data-tip]:hover::after { content: attr(data-tip); position: absolute; left: 0; top: calc(100% + 6px); white-space: nowrap; z-index: 2; padding: 7px 11px; border-radius: 10px;
  font-size: 12.5px; font-weight: 700; color: #fff; background: rgba(12,18,34,.96); border: 1px solid rgba(255,255,255,.25); pointer-events: none; }
#qm .qm-li [data-tip]:hover::after { left: auto; right: 0; }
#qm [data-tip=" "]:hover::after { display: none; }
/* 모집 한 줄 */
#qm .qm-li { display: flex; align-items: center; gap: 8px; padding: 7px 8px 7px 10px; border-radius: 15px; background: rgba(255,255,255,.07); }
#qm .qm-li.joined { background: rgba(242,107,29,.22); box-shadow: inset 0 0 0 1px rgba(255,154,60,.75); }
#qm .qm-li.mine { flex-wrap: wrap; background: rgba(242,107,29,.16); box-shadow: inset 0 0 0 1px rgba(255,154,60,.55); }
#qm .qm-li .ico { font-size: 19px; width: 24px; text-align: center; flex: none; }
#qm .qm-li .who { display: flex; flex-direction: column; min-width: 70px; flex: 1; }
#qm .qm-li .who b { font-size: 13.5px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#qm .qm-li .who span { font-size: 11.5px; font-weight: 600; opacity: .75; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#qm .qm-li .who i { font-style: normal; color: #ffd9ae; }
#qm .qm-spin { width: 15px; height: 15px; border-radius: 50%; border: 3px solid rgba(255,255,255,.25); border-top-color: #ff9a3c; animation: qmSpin .9s linear infinite; flex: none; margin: 0 4px; }
#qm .qm-time { font-weight: 800; font-size: 18px; font-variant-numeric: tabular-nums; }
#qm .qm-seats { display: flex; gap: 4px; align-items: center; flex: none; }
#qm .qm-seats i { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 11px; font-weight: 800; box-sizing: border-box;
  background: #f26b1d; box-shadow: inset 0 -2px 0 rgba(0,0,0,.18); }
#qm .qm-seats i.host { box-shadow: 0 0 0 2px #ffd36b; }
#qm .qm-seats i.me { background: #fff; color: #f26b1d; }
#qm .qm-seats i.empty { background: transparent; box-shadow: none; border: 2px dashed rgba(255,255,255,.35); }
#qm .qm-cnt { flex: none; font-weight: 900; font-size: 13px; font-variant-numeric: tabular-nums; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,.14); }
#qm .qm-btn { position: relative; flex: none; height: 30px; padding: 0 14px; border-radius: 999px; font-weight: 800; font-size: 13px; white-space: nowrap;
  background: linear-gradient(180deg, #ff9a3c, #f26b1d); box-shadow: 0 4px 12px rgba(242,107,29,.3); }
#qm .qm-btn:hover { filter: brightness(1.08); }
#qm .qm-btn.out { background: rgba(255,255,255,.16); box-shadow: none; font-weight: 700; padding: 0 11px; }
#qm .qm-btn.out:hover { background: rgba(224,51,60,.85); filter: none; }
#qm .qm-btn.dis { cursor: not-allowed; opacity: .45; filter: grayscale(.5); }
#qm .qm-done { flex: none; font-size: 12px; font-weight: 800; color: #9df0b0; }
#qm .qm-sub2 { flex-basis: 100%; display: flex; flex-direction: column; gap: 3px; padding-left: 32px; }
#qm .qm-line { flex-basis: 100%; display: flex; align-items: center; gap: 8px; padding-left: 32px; }
#qm .qm-li.joined { flex-wrap: wrap; }
#qm .qm-kind { font-size: 13px; font-weight: 700; white-space: nowrap; flex: 1; }
#qm .qm-names { font-size: 12px; font-weight: 700; color: #ffd9ae; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
#qm .qm-fun { font-size: 11.5px; font-weight: 600; font-style: italic; color: #ffd9ae; opacity: .75; }
#qm .qm-li.new { animation: qmIn .4s ease-out; }
@keyframes qmSpin { to { transform: rotate(360deg); } }
@keyframes qmIn { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: none; } }
/* 낚시 중·09시 덮개 위 (옛 랜덤 매칭과 같은 자리) */
body.fishing-on #qm { --qm-top: 12px; --qm-left: 16px; }
body.cover-on #qm { --qm-top: 12px; --qm-left: 12px; z-index: 260; }
body.home-on #qm { z-index: 16; } /* 🏘️ 겨울 마을 (내 집 화면 z 15 위) */
body:has(#rm.hit) #qm { visibility: hidden; }
#qm .qm-li.anniv-flash { animation: qmAnniv .55s ease-in-out 6 alternate; } /* 🎂 도장판에서 눌러 온 모집 줄 (ui/anniv.js) */
@keyframes qmAnniv { from { box-shadow: 0 0 0 0 rgba(255,138,31,0); background: rgba(255,138,31,.08); } to { box-shadow: 0 0 0 3px rgba(255,138,31,.95); background: rgba(255,138,31,.38); } }
#qm .qm-ask { flex-basis: 100%; margin: 2px 0 0 32px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 8px 10px; border-radius: 12px;
  background: rgba(242,107,29,.2); border: 1px solid rgba(255,154,60,.6); }
#qm .qm-ask b { font-size: 13px; font-weight: 800; flex-basis: 100%; }
#qm .qm-ask button { height: 28px; padding: 0 12px; border-radius: 999px; font-weight: 800; font-size: 12.5px; background: #f26b1d; }
#qm .qm-ask button.no { background: rgba(255,255,255,.14); font-weight: 700; }
#qm .qm-wait { font-size: 12px; font-weight: 700; color: #ffd9ae; }
body.fishing-on[data-qm-fish]:not([data-qm-fish="0"]) .fish-genre { top: calc(12px + var(--qm-fish, 0px)); } /* 휴대폰 자리(72px)는 그대로 */
/* 왼쪽 위 상태 알약을 판과 같은 폭으로 늘릴 때: 항목이 고르게 벌어지고 구분선은 항목 사이 그대로 (사용자 12/8 '폭 통일' 1번) */
.lobby.plaza-on .pz-top.qm-wide { box-sizing: border-box; }
.lobby.plaza-on .pz-top.qm-wide .pz-pill:not(.hidden) { position: relative; flex: 1 1 auto; justify-content: center; }
.lobby.plaza-on .pz-top.qm-wide .pz-pill:not(:first-child):not(.hidden)::before { position: absolute; left: 0; top: 50%; transform: translateY(-50%); margin: 0; }
`;
document.head.appendChild(css);

const el = Object.assign(document.createElement('div'), { id: 'qm', className: 'hidden' });
document.body.appendChild(el);

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const byAt = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
const ago = (at) => Math.max(0, (srvNow() - at) / 1000);
const tm = (at) => `<span data-at="${at}">${mmss(ago(at))}</span>`; // 1초마다 이 글자만 바꿈 (전체를 다시 그리면 마우스 안내가 깜박여서)

// ── 지금 광장의 모집들 (모든 PC가 같은 규칙) ──
// 돌려줌: [{ id: 방장 id, nick, k, at, me, people: [{ id, nick, at, me }] (방장 먼저, 참가 순, 정원까지), over: [정원 넘은 사람 id] }]
function recruits() {
  const myId = plazaApi.myId?.() || 'me';
  const ppl = [...quickPeople(), ...qm.fake];
  const hosts = [], joins = [];
  const myPid = account.loggedIn ? account.player?.id ?? null : null;
  if (qm.mine) hosts.push({ id: myId, nick: myNick(), k: qm.mine.k, at: qm.mine.at, me: true, pid: myPid, mob: IS_MOBILE, solo: SOLO, look: myEquip() });
  if (qm.join) joins.push({ id: myId, nick: myNick(), h: qm.join.h, at: qm.join.at, me: true, pid: myPid, mob: IS_MOBILE, solo: SOLO, look: myEquip() });
  for (const p of ppl) {
    const v = p.qm;
    if (!v || (p.mob && v.k === 'double')) continue; // 휴대폰은 1대1만
    if (v.k) hosts.push({ id: p.id, nick: p.nick, k: v.k, at: v.at, pid: p.pid, solo: p.solo, look: p.look });
    else if (v.j) joins.push({ id: p.id, nick: p.nick, h: v.j, at: v.at, pid: p.pid, mob: p.mob, solo: p.solo, look: p.look });
  }
  hosts.sort(byAt);
  return hosts.map((h) => {
    const js = joins.filter((j) => j.h === h.id && !(j.mob && h.k === 'double')).sort(byAt), max = KINDS[h.k].max;
    return { ...h, people: [{ id: h.id, nick: h.nick, at: h.at, me: h.me, pid: h.pid, solo: h.solo, look: h.look }, ...js.slice(0, max - 1)], over: js.slice(max - 1).map((j) => j.id) };
  });
}
// 보이는 모집 = 먼저 생긴 3개, 대어잡이는 하나만 (배가 한 척) · 🏓 탁구 입구 사람의 모집은 3개에 안 넣음 (거기선 광장 모집이 꽉 찬 것을 모름)
function shown(all = recruits()) {
  let bf = false, n = 0;
  return all.filter((r) => (r.k === 'bf' ? !bf && (bf = true) : true)).filter((r) => r.solo || n++ < MAX_REC);
}
const isFull = (list) => list.filter((r) => !r.solo).length >= MAX_REC;
const boatBusy = () => { const b = crewAd()?.rmBoat?.(); return !!b && (b.n > 0 || !b.open); }; // 누가 배에 타 있음·출항 준비·바다
const atTable = () => !!plazaApi.seat?.();
const aboard = () => !!crewAd()?.aboard?.();

// 참가를 못 하는 이유 (없으면 '')
function cantJoin(r) {
  if (IS_MOBILE && r.k === 'double') return '복식은 PC에서만 할 수 있어요';
  if (qm.mine) return '모집 중에는 다른 모집에 참가할 수 없어요';
  if (r.people.length >= KINDS[r.k].max) return '자리가 다 찼어요';
  if (atTable()) return '탁구대에서 내려와야 참가할 수 있어요';
  if (aboard()) return '배에서 내려야 참가할 수 있어요';
  if (r.k === 'bf' && boatBusy()) return '누군가 배에 타고 있어요';
  return '';
}

// ── 그리기 ──
function seats(r, named) {
  const max = KINDS[r.k].max;
  let h = '';
  for (let i = 0; i < max; i++) {
    const p = r.people[i];
    if (!p) { h += '<i class="empty"></i>'; continue; }
    const cls = [i === 0 ? 'host' : '', p.me ? 'me' : ''].join(' ').trim();
    h += `<i class="${cls}"${named ? ` title="${esc(p.nick)}"` : ''}>${!named ? '' : p.me ? '나' : esc([...p.nick][0] || '?')}</i>`;
  }
  return `<span class="qm-seats">${h}</span>`;
}
const cnt = (r) => `<span class="qm-cnt">${r.people.length}/${KINDS[r.k].max}</span>`;
const names = (r) => r.people.map((p, i) => (i === 0 ? '👑 ' : '') + (p.me ? '나' : esc(p.nick))).join(' · ');
function funAt(at) { const k = `${at}:${Math.floor(ago(at) / 5)}`; if (k !== funKey) { funKey = k; funTxt = funLine('match'); } return funTxt; }

function menuHtml(list) {
  const full = isFull(list);
  const b = (key) => {
    const k = KINDS[key];
    let tip = '';
    if (full) tip = ' '; // 꽉 참: 아래 한 줄로 알림
    else if (key === 'bf' && boatBusy()) tip = '누군가 배에 타고 있어요';
    else if (key === 'bf' && list.some((r) => r.k === 'bf')) tip = '이미 대어잡이 선원을 모으는 중이에요';
    return `<button class="qm-k${tip ? ' dis' : ''}" data-k="${key}" type="button"${tip ? ` data-tip="${tip}"` : ''}><b>${k.ico}</b><span>${k.t}<small>${k.max}명</small></span></button>`;
  };
  const reading = `그림·라이어 게임${memoN > 0 ? ` · ${memoN}명` : ''}`;
  const liar = `<button class="qm-k liar" data-a="liar" type="button" data-tip="새 탭에서 필기 노트가 열려요 · 💬 채팅방 목록에서 방을 골라 모두 ☐ 레디하면 🕵️ 라이어 게임 · 🎨 텔레스트레이션 (3~8명)"><i class="qm-beta">BETA</i><b>📝</b><span>빈 문서<small>${reading}</small></span></button>`;
  return `<div class="qm-menu">${b('single')}${IS_MOBILE ? '' : b('double')}${b('bf')}${IS_MOBILE ? '' : liar}<button class="qm-close" data-a="close" type="button" title="닫기">✕</button></div>`
    + (full ? '<div class="qm-full">지금은 모집이 3개라 꽉 찼어요 · 아래 모집에 참가해 보세요</div>' : '');
}
function headHtml(list) {
  const others = list.filter((r) => !r.me).length;
  const hd = qm.join ? '참가했어요 · 시작되기 전까지 하던 일을 계속 할 수 있어요'
    : qm.mine ? '모집 중 · 하던 일을 계속 해도 돼요'
      : others ? `<b>${others}개</b> 모집 중 · 참가해도 하던 일 계속 OK` : '같이 할 사람을 모아 보세요';
  return `<div class="qm-head">${qm.mine ? '' : '<button class="qm-go" data-a="open" type="button">' + (QUIET() ? '' : '⚡ ') + '빠른 매치</button>'}<span class="qm-hd">${hd}</span></div>`;
}
function mineHtml(r) {
  const k = KINDS[r.k], full = r.people.length >= k.max;
  return `<div class="qm-li mine" data-r="${esc(r.id)}"><i class="qm-spin"></i><b class="qm-time">${tm(r.at)}</b><span class="qm-kind">${k.ico} ${k.t} 모집 중</span>`
    + '<button class="qm-btn out" data-a="stop" type="button">모집 취소</button>'
    + `<div class="qm-line">${seats(r, true)}${cnt(r)}${full ? `<span class="qm-done">${spotTxt(r) || '✅ 다 모였어요'}</span>` : ''}<span class="qm-names">${names(r)}</span></div>`
    + askHtml(r)
    + `<div class="qm-sub2"><div class="qm-fun">${funAt(r.at)}</div></div></div>`;
}
function askHtml(r) {
  if (qm.spot && r.people.length < KINDS[r.k].max) return `<div class="qm-ask"><span class="qm-wait">🐋 배가 돌아오길 기다리는 중…</span></div>`;
  if (qm.prompt === 'ask') {
    const bf = r.k === 'bf';
    return `<div class="qm-ask"><b>${bf ? '2명이서 출항할까요?' : '단식으로 그냥 진행할까요?'}</b>`
      + `<button data-a="now" type="button">${bf ? '2명이서 출항' : '단식으로 진행'}</button><button class="no" data-a="later" type="button">더 기다릴게요</button></div>`;
  }
  if (qm.prompt === 'wait3') return '<div class="qm-ask"><span class="qm-wait">복식할 플레이어를 계속 기다리고 있어요..</span></div>';
  return '';
}
// 다 찼는데 갈 곳이 없을 때 글 (모두 같은 규칙으로 봄)
function spotTxt(r) {
  if (r.people.length < KINDS[r.k].max) return '';
  return r.k !== 'bf' || boatFree() ? '' : '🐋 배가 돌아오길 기다리는 중…'; // 탁구대가 꽉 차면 🏓 가상 탁구대에서 바로
}
function rowHtml(r) {
  const k = KINDS[r.k], me = qm.join?.h === r.id && r.people.some((p) => p.me);
  const why = me ? '' : cantJoin(r);
  const btn = me ? '<button class="qm-btn out" data-a="leave" type="button">참가 철회하기</button>'
    : `<button class="qm-btn${why ? ' dis' : ''}" data-a="join" data-id="${esc(r.id)}" type="button"${why ? ` data-tip="${why}"` : ''}>참가</button>`;
  const full = r.people.length >= k.max;
  if (me) { // 참가함: 이름은 둘째 줄에 (잘리지 않게)
    return `<div class="qm-li joined" data-r="${esc(r.id)}"><span class="ico">${k.ico}</span><div class="who"><b>${esc(r.nick)} · ${k.t}</b><span>⏱ ${tm(r.at)}</span></div>`
      + `${seats(r, true)}${cnt(r)}${full ? '<span class="qm-done">✅</span>' : ''}<div class="qm-line"><span class="qm-names" style="flex:1">${spotTxt(r) || names(r)}</span>${btn}</div></div>`;
  }
  return `<div class="qm-li" data-r="${esc(r.id)}"><span class="ico">${k.ico}</span><div class="who"><b>${esc(r.nick)} · ${k.t}</b>`
    + `<span>${full && spotTxt(r) ? spotTxt(r) : `⏱ ${tm(r.at)}`}</span></div>${seats(r, false)}${cnt(r)}${full ? '<span class="qm-done">✅</span>' : ''}${btn}</div>`;
}

// 📝 빈 문서(라이어 방)에 지금 몇 명 있는지 — 메뉴를 펼친 동안만 그 방 명단을 엿봄(내 이름은 안 올림, 12/16 사용자)
let memoLink = null, memoN = 0;
function syncMemo() {
  if (qm.menu && !memoLink) {
    // 12/17: 필기 노트를 연 사람 모두(온라인 채널)
    memoLink = joinMemo('ONLINE', (list) => { const n = new Set(list.map((p) => p?.id).filter(Boolean)).size; if (n !== memoN) { memoN = n; render(); } });
  } else if (!qm.menu && memoLink) { memoLink.leave(); memoLink = null; memoN = 0; }
}
let lastHtml = '', seen = null;
function render() {
  if (!QM_ON || SOLO) return; // 🏓 탁구 입구는 첫 화면 단추로 (solo/home.js)
  syncMemo();
  const list = shown();
  const mine = list.find((r) => r.me);
  const rows = list.filter((r) => !r.me);
  let html = `<div class="qm-board">${qm.menu ? menuHtml(list) : headHtml(list)}${mine ? mineHtml(mine) : ''}${rows.map(rowHtml).join('')}</div>`;
  const quiet = QUIET(); // 🌙 조용한 HUD: 그림 글자 없이 글만
  if (quiet) html = html.replace(/(?:🏓|🐋|👑|✅|⏱)\s?/gu, '');
  // 시간·문구를 뺀 모양이 같으면 다시 그리지 않음 (버튼 위 마우스 안내가 안 깜박이게)
  const key = quiet + html.replace(/<span data-at="[^"]*">[^<]*<\/span>/g, '').replace(/<div class="qm-fun">[^<]*<\/div>/, '');
  if (key !== lastHtml) {
    lastHtml = key;
    el.innerHTML = html;
    if (seen) for (const r of rows) if (!seen.has(r.id + r.at)) el.querySelector(`[data-r="${CSS.escape(r.id)}"]`)?.classList.add('new');
  }
  tickText();
}
function tickText() {
  el.querySelectorAll('[data-at]').forEach((s) => { const t = mmss(ago(+s.dataset.at)); if (s.textContent !== t) s.textContent = t; });
  const f = el.querySelector('.qm-fun');
  if (f && qm.mine) { const t = funAt(qm.mine.at); if (f.textContent !== t) f.textContent = t; }
}

// ── 새 모집 알림: 작은 '톡-토독' + 탭이 뒤에 있으면 탭 제목 깜박 (사용자 12/8) ──
let blinkT = 0, title0 = '';
function blinkTitle(txt) {
  if (!document.hidden || blinkT) return;
  title0 = document.title;
  let on = false;
  blinkT = setInterval(() => {
    if (!document.hidden) { clearInterval(blinkT); blinkT = 0; document.title = title0; return; }
    on = !on; document.title = on ? txt : title0;
  }, 800);
}
function noticeNew(list) {
  const ids = new Set(list.map((r) => r.id + r.at));
  if (seen && visible()) {
    for (const r of list) {
      if (r.me || seen.has(r.id + r.at)) continue;
      playUI('qm');
      blinkTitle(`⚡ ${r.nick}님이 ${KINDS[r.k].t} 모집!`);
      break;
    }
  }
  seen = ids;
}

// ── 하기 ──
function send() { net(); render(); }
// 모집 채널(quickNet.js): 광장에선 광장 채널에 있는 동안, 탁구 입구에선 사람 대결 중이 아닐 때
const LISTEN = 90000;
const BUSY = /gacha-on|pz-gacha|myth-cut/; // 탁구 입구에서 뽑기 연출을 보는 동안은 모집을 잠깐 가림
function net() {
  // 탁구 입구: 첫 화면을 보고 있거나 기다리는 중일 때만 (가만히 둔 화면·혼자 연습하는 사람이 서버 자리를 안 차지하게)
  const on = SOLO ? !!curScreen && !room && !duoOn() && (!!(qm.mine || qm.join) || rmBusy() || (curScreen === 'lobby' && !game && Date.now() - qm.lastAct < LISTEN)) : !!plazaApi.connected?.();
  const q = qm.mine ? { k: qm.mine.k, at: qm.mine.at } : qm.join ? { j: qm.join.h, at: qm.join.at } : null;
  quickSync(on, q && !(SOLO && BUSY.test(document.body.className)) ? { nick: myNick(), pid: account.loggedIn ? account.player?.id ?? null : null, mob: IS_MOBILE, solo: SOLO, look: myEquip(), q } : null);
}
function startRecruit(k) {
  const list = shown();
  if ((!SOLO && isFull(list)) || (k === 'bf' && (boatBusy() || list.some((r) => r.k === 'bf')))) return;
  if (qm.join) qm.join = null;
  if (aboard()) crewAd()?.leave?.(); // 배 위에서 누르면 내려서 모집
  if (atTable()) plazaApi.stepOff?.(); // 탁구대에 서서 누르면 2.5m 걸어 나와서 모집 (옛 랜덤 매칭과 같음)
  addon('home')?.needPlaza?.(); // 🏠 집에서 시작해 광장을 아직 안 지었으면 지금 (경기가 잡힌 뒤에 멈칫하지 않게)
  qm.mine = { k, at: Math.round(srvNow()) };
  qm.sig = ''; qm.prompt = null; qm.declined = false; qm.spot = null;
  qm.menu = false; qm.lastAct = Date.now();
  playUI('click');
  send();
}
function stopRecruit(msg = '') {
  if (!qm.mine) return;
  qm.mine = null; qm.prompt = null; qm.spot = null;
  if (msg.trim()) hud.toast(msg, 2800); else if (!msg) playUI('click');
  send();
}
function join(id) {
  const r = shown().find((x) => x.id === id);
  if (!r || cantJoin(r)) return;
  addon('home')?.needPlaza?.();
  qm.join = { h: r.id, at: Math.round(srvNow()), nick: r.nick, k: r.k, hostAt: r.at }; // 다른 모집에 있었으면 저절로 옮김 (한 번에 하나만)
  qm.lastAct = Date.now();
  playUI('click');
  send();
}
function leave(msg = '') {
  if (!qm.join) return;
  qm.join = null; qm.missAt = 0;
  if (msg.trim()) hud.toast(msg, 2800); else if (!msg) playUI('click');
  send();
}

// ── 🏓 탁구 입구의 [빠른 매치] (solo/home.js): 단추 하나 — 기다리는 단식 모집이 있으면 참가, 없으면 모집 ──
// 혼자 모집 중일 때 다른 단식 모집이 보이면 그리로 옮김 (탁구 입구 사람끼리는 늦게 시작한 쪽만 → 서로 엇갈리지 않게)
const openSingle = (list) => list.find((r) => !r.me && r.k === 'single' && r.people.length < 2 && (!r.solo || !qm.mine || r.at < qm.mine.at || (r.at === qm.mine.at && r.id < plazaApi.myId()))) || null;
function soloPick(list = shown()) {
  const r = openSingle(list); if (!r) return false;
  const since = qm.mine?.at ?? Math.round(srvNow());
  qm.mine = null; qm.prompt = null; qm.spot = null; qm.missAt = 0;
  qm.join = { h: r.id, at: Math.round(srvNow()), nick: r.nick, k: r.k, hostAt: r.at, since };
  send();
  return true;
}
function rewait() { const at = qm.join.since; qm.join = null; qm.missAt = 0; qm.sig = ''; qm.mine = { k: 'single', at }; send(); } // 참가하려던 모집이 없어짐 → 기다리던 시각 그대로 다시 모집
export const soloQm = {
  state: () => { const w = qm.mine || qm.join; return { on: !!w, sec: w ? Math.floor(ago(w.since ?? w.at)) : 0, who: w ? '' : openSingle(shown())?.nick || '' }; },
  start: () => { qm.lastAct = Date.now(); if (!qm.mine && !qm.join && !rmBusy() && !soloPick()) startRecruit('single'); },
  stop: () => { if (qm.mine) stopRecruit(); else leave(); },
};

// ── 저절로 닫힘·빠짐 (0.5초마다) ──
function check() {
  if (!QM_ON) return;
  net();
  const all = recruits(), list = shown(all), playing = game && !(SOLO && !room); // 🏓 탁구 입구: 김제빵과 치면서 기다릴 수 있음 (1/2 사용자)
  if (document.body.classList.contains('cover-on')) qm.lastAct = Date.now(); // 09시 덮개 안 입력은 안 잡혀서 (옛 랜덤 매칭과 같음)
  const afk = Date.now() - qm.lastAct > AFK_MS;
  if (qm.mine) {
    const r = all.find((x) => x.me);
    if (playing) stopRecruit('경기를 시작해서 빠른 매치 모집을 닫았어요');
    else if (atTable()) stopRecruit('탁구대에 직접 서서 빠른 매치 모집을 닫았어요');
    else if (aboard()) stopRecruit('배에 타서 빠른 매치 모집을 닫았어요');
    else if (afk) stopRecruit('2분 동안 움직임이 없어서 빠른 매치 모집을 닫았어요');
    else if (r && !list.includes(r)) stopRecruit(r.k === 'bf' && list.some((x) => x.k === 'bf') ? '이미 대어잡이 선원을 모으는 중이라 모집을 닫았어요' : '지금은 모집이 3개라 꽉 찼어요'); // 동시에 눌러 겹침 → 늦은 쪽이 물러남
  }
  if (qm.join) {
    const r = list.find((x) => x.id === qm.join.h && x.at === qm.join.hostAt);
    if (playing) leave('경기를 시작해서 빠른 매치 참가를 철회했어요');
    else if (atTable()) leave('탁구대에 직접 서서 빠른 매치 참가를 철회했어요');
    else if (aboard()) leave('배에 타서 빠른 매치 참가를 철회했어요');
    else if (afk) leave('2분 동안 움직임이 없어서 빠른 매치 참가를 철회했어요');
    else if (!r) { // 방장이 취소·광장을 떠남 (사용자 12/8) — 1.5초 기다려 봄 (짝 메시지보다 상태가 먼저 오는 때)
      if (!qm.missAt) qm.missAt = Date.now();
      else if (Date.now() - qm.missAt > 1500) SOLO ? rewait() : leave(`${qm.join.nick}님이 ${KINDS[qm.join.k].t} 모집을 닫았어요`);
    }
    else if (r.over.includes(plazaApi.myId?.() || 'me')) SOLO ? rewait() : leave('아쉽게도 한발 늦어서 자리가 다 찼어요'); // 동시에 눌러 정원을 넘음 → 늦은 쪽이 빠짐
    if (r) qm.missAt = 0;
  }
  if (qm.mine) { const r = list.find((x) => x.me); if (r && !(SOLO && r.people.length < 2 && soloPick(list))) hostDecide(r); }
  noticeNew(list);
  render();
}

// ── 보이기 (광장·낚시·09시 덮개 위, 경기 중은 안 보임 · 휴대폰은 낚시·09시·집 안에서 모집·참가 중일 때만) ──
const plazaOn = (lobby) => lobby && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden') && !document.body.classList.contains('intro');
const visible = () => !el.classList.contains('hidden');
function vis() {
  const lobby = document.getElementById('lobby');
  // 🏘️ 내 집 화면: 마을에 나와 있으면 늘 · 집 안에선 모집·참가 중일 때만 (열쇠 화면·꾸미기·수조 창 중엔 숨김) — village.md 21장
  const home = document.body.classList.contains('home-on') ? document.getElementById('home-cover') : null;
  const homeOk = home && !['key-shut', 'editing', 'tanking', 'picking'].some((c) => home.classList.contains(c)) && (home.classList.contains('outside') || qm.mine || qm.join);
  // ❄️ 09시 '마지막 퇴근길'(이야기)을 보는 동안엔 모집·참가 중일 때만 (commute/lastride.md 11장)
  const quietly = document.body.classList.contains('story-on') || (QUIET_M && ['fishing-on', 'cover-on'].some((c) => document.body.classList.contains(c)));
  const on = QM_ON && !SOLO && !duoOn() && !(quietly && !qm.mine && !qm.join) && (home ? !!homeOk : document.body.classList.contains('cover-on') || plazaOn(lobby));
  el.classList.toggle('hidden', !on);
  if (QUIET_M) { if (!on && qm.menu) { qm.menu = false; render(); } return; } // 자리는 styles/quietMobileQm.css
  fishOffset(on);
  if (on && document.documentElement.classList.contains('qh-on')) { // 🌙 조용한 HUD(광장·마을): 자리는 styles/quietHud.css, 매칭 성공은 styles/quietEtc.css (같은 오른쪽 아래)
    ['--qm-left', '--qm-top', '--qm-w'].forEach((v) => el.style.removeProperty(v));
    return;
  }
  if (!on) { widen(document.querySelector('.pz-top'), 0); if (qm.menu) { qm.menu = false; render(); } return; }
  // 왼쪽 위 상태 알약(.pz-top) 바로 아래, 둘 다 '더 넓은 쪽' 폭으로 (사용자 12/8 — 설치 버튼이 있든 없든 저절로 맞음)
  // 낚시·09시 덮개 위에선 알약이 없어서 CSS 자리
  const top = document.querySelector('#lobby.plaza-on .pz-top');
  if (home) { // 마을: 왼쪽 위 알약 줄 바로 아래
    widen(top, 0);
    const b = home.querySelector('.hm-top').getBoundingClientRect(), z = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1, rmEl = document.getElementById('rm');
    el.style.setProperty('--qm-left', `${b.left / z}px`); el.style.setProperty('--qm-top', `${(b.bottom + 8) / z}px`); el.style.setProperty('--qm-w', `${QM_MIN}px`);
    rmEl?.style.setProperty('--rm-left', `${b.left / z}px`); rmEl?.style.setProperty('--rm-top', `${(b.bottom + 8) / z}px`);
    return;
  }
  const useTop = top && !document.body.classList.contains('fishing-on') && !document.body.classList.contains('cover-on');
  if (!useTop) { widen(top, 0); ['--rm-left', '--rm-top'].forEach((v) => document.getElementById('rm')?.style.removeProperty(v)); el.style.removeProperty('--qm-left'); el.style.removeProperty('--qm-top'); el.style.setProperty('--qm-w', `${QM_MIN}px`); return; }
  const z = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1; // #qm에 걸린 화면 크기 다이얼(zoom)
  widen(top, 0); // 알약 본래 폭을 재려고 잠깐 풂
  const nat = top.getBoundingClientRect().width, w = Math.max(nat, QM_MIN * z); // 화면 픽셀
  widen(top, w > nat + 1 ? w : 0);
  const b = top.getBoundingClientRect();
  el.style.setProperty('--qm-left', `${b.left / z}px`);
  el.style.setProperty('--qm-top', `${(b.bottom + 8) / z}px`);
  el.style.setProperty('--qm-w', `${b.width / z}px`);
  const rmEl = document.getElementById('rm'); // 매칭 성공 알림(옛 랜덤 매칭 카드)을 판 자리에
  rmEl?.style.setProperty('--rm-left', `${b.left / z}px`); rmEl?.style.setProperty('--rm-top', `${(b.bottom + 8) / z}px`);
}
// 낚시 중엔 판이 왼쪽 위 맨 위에 있어서, 낚시 장르·채팅·'잡은 물고기'를 판 높이만큼 아래로 (fishing/hud.js도 이 숫자를 봄)
function fishOffset(on) {
  const h = on && document.body.classList.contains('fishing-on') ? el.offsetHeight + 8 : 0; // #qm 안 단위 = 낚시 글자와 같은 크기 다이얼
  if (String(h) === document.body.dataset.qmFish) return;
  document.body.dataset.qmFish = String(h);
  document.body.style.setProperty('--qm-fish', `${h}px`);
}
const QM_MIN = 360; // 판이 이보다 좁으면 한 줄(이름·동그라미·N/정원·참가)이 너무 빽빽해서
function widen(top, w) { // w = 화면 픽셀 폭 (0 = 본래대로)
  if (!top) return;
  if (!w) { if (top.classList.contains('qm-wide')) { top.classList.remove('qm-wide'); top.style.minWidth = ''; } return; }
  const zt = top.offsetWidth ? top.getBoundingClientRect().width / top.offsetWidth : 1;
  top.classList.add('qm-wide'); top.style.minWidth = `${w / zt}px`;
}
if (QM_ON) {
  syncServerClock();
  setInterval(vis, 300); vis();
  setInterval(check, 500);
  setInterval(tickText, 250);
  for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { qm.lastAct = Date.now(); }, { capture: true, passive: true });
  render();
}

// 📱 휴대폰은 다른 앱으로 가면 시계·연결이 멈춤 → 모집·참가를 잠깐 거두고, 2분 안에 돌아오면 되살림 (없는 사람과 매칭되지 않게)
let away = null;
if (IS_MOBILE && QM_ON) document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!qm.mine && !qm.join) return;
    away = { mine: qm.mine, join: qm.join, t: Date.now() };
    qm.mine = null; qm.join = null; qm.prompt = null; qm.spot = null; qm.missAt = 0;
    send();
  } else if (away) {
    const a = away; away = null;
    if (Date.now() - a.t > AFK_MS) { hud.toast(`자리를 비워서 빠른 매치 ${a.mine ? '모집을 닫았어요' : '참가를 철회했어요'}`, 2800); return; }
    if (rmBusy() || (game && !(SOLO && !room)) || atTable() || aboard()) return;
    qm.lastAct = Date.now(); qm.sig = ''; qm.declined = false;
    if (a.mine) qm.mine = a.mine; else qm.join = { ...a.join, at: Math.round(srvNow()) }; // 참가는 맨 뒤에 다시 줄 섬
    send();
  }
});

// 🌙 조용한 HUD의 오른쪽 아래 동그라미 (ui/quietHud.js): 종류 고르기 열고 닫기
export function toggleQm(on = !qm.menu) {
  if (!QM_ON || qm.menu === on || (on && qm.mine)) return;
  qm.menu = on; playUI('click'); render();
}

el.addEventListener('click', (e) => {
  e.stopPropagation();
  const b = e.target.closest('button');
  if (b?.classList.contains('dis') && IS_MOBILE && b.dataset.tip?.trim()) hud.toast(b.dataset.tip, 2400); // 휴대폰엔 마우스 안내가 없어서
  if (!b || b.classList.contains('dis')) return;
  const a = b.dataset.a, k = b.dataset.k;
  if (k) startRecruit(k);
  else if (a === 'open') { qm.menu = true; playUI('click'); render(); }
  else if (a === 'close') { qm.menu = false; playUI('click'); render(); }
  else if (a === 'liar') { // 🕵️ 라이어 게임: 새 탭 (게임 탭은 그대로, 로그인 열쇠는 같은 주소라 함께 씀)
    playUI('click'); qm.menu = false; render();
    const acct = new URLSearchParams(location.search).get('acct');
    window.open(`/memo.html?liar=1${acct ? `&acct=${encodeURIComponent(acct)}` : ''}`, '_blank');
  }
  else if (a === 'stop') stopRecruit();
  else if (a === 'join') join(b.dataset.id);
  else if (a === 'leave') leave();
  else if (a === 'later') { qm.declined = true; qm.prompt = null; playUI('click'); render(); }
  else if (a === 'now') { const r = shown().find((x) => x.me); if (r && r.people.length === 2) go(r, true); }
});
el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 바닥 클릭(걷기)으로 새지 않게

// ── 3단계: 다 차면 방장 PC가 자리를 정해 보냄 ──
function freeTable() { // 빈 탁구대 (번호 작은 것부터) — 사람·예약·김제빵·경기 없음
  const ts = plazaApi.tables?.() || [];
  for (let t = 0; t < ts.length; t++) { const st = ts[t]; if (!st.busy && !st.soon && !st.kim && !st.rsv && !st.n) return t; }
  return null;
}
function boatFree() { // 빈 배 (누가 타 있음·예약·출항 준비·바다면 아님)
  const b = crewAd()?.rmBoat?.();
  if (!b || !b.open || b.n > 0) return false;
  for (const p of plazaApi.people?.().values() ?? []) if (p.rq?.r?.b) return false;
  return true;
}
const skill = new Map(); // pid → { v, t } (SQL 62 pingpong_rm_skill, 3분 기억 — 옛 랜덤 매칭과 같음)
let skillAsk = 0;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function askSkill(people) {
  const now = Date.now();
  if (now - skillAsk < 3000) return;
  const ids = people.map((p) => p.pid && String(p.pid)).filter((id) => id && UUID.test(id) && !(now - (skill.get(id)?.t || 0) < 180000)).slice(0, 8);
  if (!ids.length) return;
  skillAsk = now;
  rmSkill(ids).then((r) => { const t = Date.now(); for (const id of ids) { const v = r?.[id]; skill.set(id, { v: typeof v === 'number' && v >= 0 && v <= 1 ? v : 0.5, t }); } });
}
const skillOf = (p) => (p.pid && skill.get(String(p.pid))?.v) ?? 0.5;
function hostDecide(r) {
  const n = r.people.length, max = KINDS[r.k].max;
  const sig = r.people.map((p) => p.id).join();
  if (sig !== qm.sig) { qm.sig = sig; qm.sigAt = Date.now(); qm.declined = false; } // 인원이 바뀌면 10초를 다시 셈 · '더 기다릴게요'도 풂
  if (r.k === 'double' && n >= 3) askSkill(r.people); // 팀 나누기용 실력은 미리 물어 둠
  if (n >= max) { qm.prompt = null; go(r, false); return; }
  qm.spot = null;
  if (r.k !== 'single' && n === 2 && !qm.declined && Date.now() - qm.sigAt >= ASK_MS) qm.prompt = 'ask';
  else if (r.k === 'double' && n === 3) qm.prompt = 'wait3';
  else qm.prompt = null;
}
// two = 2명이서 바로 (복식 → 단식 · 대어잡이 2명 출항)
function go(r, two) {
  if (Date.now() - qm.sentAt < 8000 || rmBusy()) return; // 방금 보냄 (이동 전 확인이 깨지면 되살린 뒤 다시)
  const ps = r.people, at = Date.now();
  let m;
  if (r.k === 'bf') {
    if (!boatFree()) { qm.spot = 'boat'; return; }
    m = { k: 'qmm', b: 1, p: [ps[1]?.id ?? null, ps[0].id, ps[2]?.id ?? null], at }; // 방장 = 👑 선장(1칸) → 0칸 → 2칸
  } else {
    const t = ps.some((p) => p.solo) ? null : freeTable(); // 🏓 탁구 입구 사람이 끼었거나 탁구대가 꽉 참 = 가상 탁구대 (ui/duo.js)
    if (r.k === 'single' || two) m = { k: 'qmm', t, p: [ps[0].id, null, ps[1].id, null], at }; // 1대1 = 0칸 vs 2칸
    else { // 복식: (가장 센 + 가장 약한) vs (중간 둘), 가장 약한 사람이 0칸 = 방장 (옛 랜덤 매칭과 같음)
      const s = [...ps].sort((a, b) => skillOf(a) - skillOf(b) || (a.at - b.at));
      m = { k: 'qmm', t, p: [s[0].id, s[3].id, s[1].id, s[2].id], at };
    }
  }
  if (!m.b && m.t == null) { delete m.t; m.v = 1; m.c = makeCode(); }
  qm.spot = null; qm.prompt = null; qm.sentAt = at;
  quickSend(m);
  matched(m);
}
function matched(m) {
  const who = m.v && new Map([...recruits().flatMap((r) => r.people), ...quickPeople()].map((p) => [p.id, p]));
  qm.snap = { mine: qm.mine, join: qm.join };
  qm.lastKind = qm.mine?.k || qm.join?.k || qm.lastKind; // 경기 뒤 '⚡ 다시 빠른 매치'
  qm.mine = null; qm.join = null; qm.menu = false; qm.prompt = null; qm.spot = null; qm.missAt = 0;
  const ok = rmQuick(m.b ? { b: 1, p: m.p, at: m.at } : m.v ? { v: 1, c: m.c, p: m.p, at: m.at, who } : { t: m.t, p: m.p, at: m.at });
  if (!ok) { qm.mine = qm.snap.mine; qm.join = qm.snap.join; qm.snap = null; }
  send();
}
function matchFail(msg) { // 이동 전 확인이 깨짐 (다른 매칭과 같은 탁구대·배) → 모집/참가를 원래 시각 그대로 되살림
  const sn = qm.snap;
  qm.snap = null;
  if (sn?.mine) { qm.mine = sn.mine; qm.sentAt = 0; qm.sig = ''; }
  else if (sn?.join) qm.join = sn.join;
  hud.toast(msg, 2800);
  send();
}
quickMsg((m) => { if (m.k === 'qmm') onMatchMsg(m, m); });
function onMatchMsg(m, from) {
  const me = plazaApi.myId?.();
  if (!qm.join || from?.id !== qm.join.h || !Array.isArray(m.p) || !m.p.includes(me) || !fin(m.at)) return;
  if (!m.p.every((id) => id === null || (typeof id === 'string' && id.length <= 16))) return;
  const ids = m.p.filter(Boolean);
  if (ids.length < 2 || new Set(ids).size !== ids.length) return;
  if (m.b === 1) { if (m.p.length !== 3 || m.p[1] !== from.id) return; }
  else if (m.p.length !== 4 || (m.v === 1 ? !/^[A-Z0-9]{4}$/.test(m.c) : SOLO || !Number.isInteger(m.t) || m.t < 0 || m.t >= (plazaApi.tables?.().length ?? 0)) || (ids.length !== 2 && ids.length !== 4) || !ids.includes(from.id)) return;
  matched(m);
}

registerAddon({
  id: 'quickMatch',
  matchFail, // 이동 쪽(ui/randomMatch.js)에서 이동 전 확인이 깨지면
  // 경기 끝 자리 판: '🔁 한 판 더' 옆에 '⚡ 다시 빠른 매치' → 탁구대에서 내려와 같은 종류로 내가 방장인 모집 (사용자 12/8)
  afterBtn: (st, after) => (after && QM_ON && qm.lastKind && KINDS[qm.lastKind] && !qm.mine && !qm.join && !rmBusy() ? '<button class="big rm-again" data-pzt="ad:quickMatch:again">⚡ 다시 빠른 매치</button>' : ''),
  panelClick: (k) => { if (k === 'again' && qm.lastKind) again(qm.lastKind); },
  again, // 🏓 가상 탁구대의 [다시 빠른 매치] (ui/duo.js)
});
function again(k2) {
    if (SOLO) { soloQm.start(); return; }
    const list = shown(); if (qm.mine) return;
    if (isFull(list)) { hud.toast('지금은 모집이 3개라 꽉 찼어요 · 떠 있는 모집에 참가해 보세요', 2800); return; }
    if (k2 === 'bf' && (boatBusy() || list.some((r) => r.k === 'bf'))) { hud.toast(boatBusy() ? '누군가 배에 타고 있어요' : '이미 대어잡이 선원을 모으는 중이에요', 2600); return; }
    startRecruit(k2);
}

// 🎂 한 달 도장판 (ui/anniv.js, docs/dev/anniversary.md 6-1) — 빠른 매치 규칙은 그대로, '여는 쪽'만
// kinds = 이 칸에 맞는 모집 종류(앞쪽 = 새로 만들 종류). 돌려줌: { mine, joined: 내가 참가한 모집, rec: 참가할 수 있는 남의 모집(먼저 생긴 것), full, bfBusy }
export function qmFor(kinds) {
  const list = shown();
  const mine = list.find((r) => r.me && kinds.includes(r.k)) || null;
  const joined = qm.join && kinds.includes(qm.join.k) ? list.find((r) => r.id === qm.join.h) || null : null;
  const rec = list.find((r) => !r.me && kinds.includes(r.k) && r !== joined && !cantJoin(r)) || null;
  const view = (r) => r && { id: r.id, nick: r.nick, k: r.k, t: KINDS[r.k].t, n: r.people.length, max: KINDS[r.k].max };
  return { on: QM_ON, mine: view(mine), joined: view(joined), rec: view(rec), full: isFull(list), bfBusy: boatBusy() || list.some((r) => r.k === 'bf' && !r.me), kindName: KINDS[kinds[0]].t };
}
// 누르면: 이미 모집·참가 중 → 그 줄 깜박 · 남의 모집 → 참가 · 없으면 내가 방장인 모집. 돌려줌 = 안 된 이유('' = 됨)
export function qmGo(kinds) {
  const f = qmFor(kinds);
  let id = f.mine?.id || f.joined?.id || '';
  if (!id && f.rec) { join(f.rec.id); id = f.rec.id; }
  if (!id) {
    const k = kinds[0];
    if (qm.mine) return '이미 다른 종류를 모집 중이에요 · 빠른 매치에서 취소하고 다시 눌러 주세요';
    if (f.full) return '지금은 모집이 3개라 꽉 찼어요 · 떠 있는 모집에 참가해 보세요';
    if (k === 'bf' && f.bfBusy) return boatBusy() ? '누군가 배에 타고 있어요' : '이미 대어잡이 선원을 모으는 중이에요';
    startRecruit(k);
    if (!qm.mine) return '지금은 모집을 시작할 수 없어요';
    id = plazaApi.myId?.() || 'me';
  }
  render();
  requestAnimationFrame(() => {
    const row = el.querySelector(`[data-r="${CSS.escape(id)}"]`);
    if (row) { row.classList.remove('anniv-flash'); void row.offsetWidth; row.classList.add('anniv-flash'); }
  });
  return '';
}

// 점검용: __smash.qm.fake([{ id, nick, qm: {k|j, at} }]) — 가짜 사람을 광장에 있는 것처럼 (스크린샷·혼자 시험)
export const qmDebug = {
  qm, recruits, shown, check,
  fake(list = []) { const now = srvNow(); qm.fake = list.map((p) => ({ ...p, qm: { ...p.qm, at: now - (p.ago ?? 0) * 1000 } })); render(); },
};

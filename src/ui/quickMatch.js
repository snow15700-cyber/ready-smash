// ⚡ 빠른 매치 (docs/dev/modes.md 6-0, 12/8 사용자 확정) — 🔀 랜덤 매칭을 대신할 '가상 로비'
// 2단계: 진짜 모집·참가·철회 (광장 상태 메시지 칸 'qm', 서버 없음). 이동(매칭 성공 → 카운트다운 → 순간이동)은 3단계.
// 아직은 주소 끝 ?qm 이 있을 때만 보이고, 그동안 옛 랜덤 매칭(#rm)은 숨김 (4단계에서 옛것을 없앰).
//  · 모양 = 시안 B(로비 판 한 장) + C의 자리 동그라미 (사용자 12/8). 왼쪽 위 상태 알약(.pz-top) 바로 아래, 폭을 똑같이 맞춤.
//  · 맨 윗줄: '⚡ 빠른 매치' → 누르면 그 자리에 [탁구 단식] [탁구 복식] [🐋 대어잡이] [✕]
//  · 내 모집: 시간 · 자리 동그라미 · N/정원 · 모집 취소 · 재밌는 문구
//  · 다른 사람 모집(최대 3개): 'OO · 탁구 복식' · 시간 · 자리 동그라미 · N/정원 · [참가] ↔ [참가 철회하기]
// 상태 칸 qm (⚠️ 이름 바꾸지 않기): 방장 { k: 'single'|'double'|'bf', at: 모집 시작(서버 시계) } · 참가자 { j: 방장 id, at: 참가한 때(서버 시계) }
//  · 모집 순서·사람 순서는 모두 at(같으면 id) — 모든 PC가 같은 규칙으로 줄을 세움 (방장 PC가 기준 — 3단계에서 짝 메시지)
//  · 4번째 모집·두 번째 대어잡이 모집이 겹쳐 생기면 늦은 쪽 PC가 스스로 닫음 · 정원보다 늦게 참가한 사람은 스스로 빠짐
import { srvNow, syncServerClock } from '../account.js';
import { playUI } from '../audio.js';
import { hud } from './hud.js';
import { addon, plazaApi, registerAddon } from './plazaAddons.js';
import { IS_MOBILE, game, myNick } from './state.js';

export const QM_ON = new URLSearchParams(location.search).has('qm') && !IS_MOBILE; // 휴대폰은 아예 안 보임 (사용자 12/8)
const KINDS = {
  single: { t: '탁구 단식', ico: '🏓', max: 2 },
  double: { t: '탁구 복식', ico: '🏓', max: 4 },
  bf: { t: '대어잡이', ico: '🐋', max: 3 },
};
const MAX_REC = 3; // 한 번에 모집 최대 3개 (사용자 12/8 — 화면이 난잡하지 않게)
const AFK_MS = 120000; // 2분 동안 클릭·키보드가 없으면 모집 닫힘 / 참가 빠짐
const crewAd = () => addon('bigfishCrew');
const FUN = [ // 옛 랜덤 매칭 문구 중 몇 개 (3단계에서 randomMatch.js FUN을 옮겨 씀)
  '서버 햄스터에게 해바라기씨 주는 중...', '팁: 상대보다 한 점 더 내면 이깁니다.', '김제빵이 반죽 치대면서 손목 푸는 중...',
  '탁구대 위에서 낮잠 자는 고양이 깨우는 중...', '버그가 아니길 기도하는 중...', '팁: 물고기는 물에 삽니다.',
];

// mine: 내 모집 { k, at } · join: 참가 { h: 방장 id, at, nick, k } · menu: 세 종류 펼침
export const qm = { mine: null, join: null, menu: false, lastAct: Date.now(), fake: [] };

const css = document.createElement('style');
css.textContent = `
#qm { position: fixed; z-index: 11; top: var(--qm-top, 74px); left: var(--qm-left, clamp(16px, 2.2vw, 28px)); width: var(--qm-w, 380px);
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; pointer-events: none; }
#qm.hidden { display: none; }
body:not(.fishing-on):not(.cover-on):has(#lobby .howto-pop:not(.hidden), #pz-who:not(.hidden)) #qm { visibility: hidden; } /* 광장 안내 창·사람 목록이 뜨면 비켜 줌 */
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
body.qm-on #rm { display: none !important; }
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
  const ppl = [...(plazaApi.people?.().values() ?? []), ...qm.fake];
  const hosts = [], joins = [];
  if (qm.mine) hosts.push({ id: myId, nick: myNick(), k: qm.mine.k, at: qm.mine.at, me: true });
  if (qm.join) joins.push({ id: myId, nick: myNick(), h: qm.join.h, at: qm.join.at, me: true });
  for (const p of ppl) {
    const v = p.qm;
    if (!v || p.mob) continue;
    if (v.k) hosts.push({ id: p.id, nick: p.nick, k: v.k, at: v.at });
    else if (v.j) joins.push({ id: p.id, nick: p.nick, h: v.j, at: v.at });
  }
  hosts.sort(byAt);
  return hosts.map((h) => {
    const js = joins.filter((j) => j.h === h.id).sort(byAt), max = KINDS[h.k].max;
    return { ...h, people: [{ id: h.id, nick: h.nick, at: h.at, me: h.me }, ...js.slice(0, max - 1)], over: js.slice(max - 1).map((j) => j.id) };
  });
}
// 보이는 모집 = 먼저 생긴 3개, 대어잡이는 하나만 (배가 한 척)
function shown(all = recruits()) {
  let bf = false;
  return all.filter((r) => (r.k === 'bf' ? !bf && (bf = true) : true)).slice(0, MAX_REC);
}
const boatBusy = () => { const b = crewAd()?.rmBoat?.(); return !!b && (b.n > 0 || !b.open); }; // 누가 배에 타 있음·출항 준비·바다
const atTable = () => !!plazaApi.seat?.();
const aboard = () => !!crewAd()?.aboard?.();

// 참가를 못 하는 이유 (없으면 '')
function cantJoin(r) {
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
const funAt = (at) => FUN[Math.floor(ago(at) / 5) % FUN.length];

function menuHtml(list) {
  const full = list.length >= MAX_REC;
  const b = (key) => {
    const k = KINDS[key];
    let tip = '';
    if (full) tip = ' '; // 꽉 참: 아래 한 줄로 알림
    else if (key === 'bf' && boatBusy()) tip = '누군가 배에 타고 있어요';
    else if (key === 'bf' && list.some((r) => r.k === 'bf')) tip = '이미 대어잡이 선원을 모으는 중이에요';
    return `<button class="qm-k${tip ? ' dis' : ''}" data-k="${key}" type="button"${tip ? ` data-tip="${tip}"` : ''}><b>${k.ico}</b><span>${k.t}<small>${k.max}명</small></span></button>`;
  };
  return `<div class="qm-menu">${b('single')}${b('double')}${b('bf')}<button class="qm-close" data-a="close" type="button" title="닫기">✕</button></div>`
    + (full ? '<div class="qm-full">지금은 모집이 3개라 꽉 찼어요 · 아래 모집에 참가해 보세요</div>' : '');
}
function headHtml(list) {
  const others = list.filter((r) => !r.me).length;
  const hd = qm.join ? '참가했어요 · 시작되기 전까지 하던 일을 계속 할 수 있어요'
    : qm.mine ? '모집 중 · 하던 일을 계속 해도 돼요'
      : others ? `<b>${others}개</b> 모집 중 · 참가해도 하던 일 계속 OK` : '같이 할 사람을 모아 보세요';
  return `<div class="qm-head">${qm.mine ? '' : '<button class="qm-go" data-a="open" type="button">⚡ 빠른 매치</button>'}<span class="qm-hd">${hd}</span></div>`;
}
function mineHtml(r) {
  const k = KINDS[r.k], full = r.people.length >= k.max;
  return `<div class="qm-li mine" data-r="${esc(r.id)}"><i class="qm-spin"></i><b class="qm-time">${tm(r.at)}</b><span class="qm-kind">${k.ico} ${k.t} 모집 중</span>`
    + '<button class="qm-btn out" data-a="stop" type="button">모집 취소</button>'
    + `<div class="qm-line">${seats(r, true)}${cnt(r)}${full ? '<span class="qm-done">✅ 다 모였어요</span>' : ''}<span class="qm-names">${names(r)}</span></div>`
    + `<div class="qm-sub2"><div class="qm-fun">${funAt(r.at)}</div></div></div>`;
}
function rowHtml(r) {
  const k = KINDS[r.k], me = qm.join?.h === r.id && r.people.some((p) => p.me);
  const why = me ? '' : cantJoin(r);
  const btn = me ? '<button class="qm-btn out" data-a="leave" type="button">참가 철회하기</button>'
    : `<button class="qm-btn${why ? ' dis' : ''}" data-a="join" data-id="${esc(r.id)}" type="button"${why ? ` data-tip="${why}"` : ''}>참가</button>`;
  const full = r.people.length >= k.max;
  if (me) { // 참가함: 이름은 둘째 줄에 (잘리지 않게)
    return `<div class="qm-li joined" data-r="${esc(r.id)}"><span class="ico">${k.ico}</span><div class="who"><b>${esc(r.nick)} · ${k.t}</b><span>⏱ ${tm(r.at)}</span></div>`
      + `${seats(r, true)}${cnt(r)}${full ? '<span class="qm-done">✅</span>' : ''}<div class="qm-line"><span class="qm-names" style="flex:1">${names(r)}</span>${btn}</div></div>`;
  }
  return `<div class="qm-li" data-r="${esc(r.id)}"><span class="ico">${k.ico}</span><div class="who"><b>${esc(r.nick)} · ${k.t}</b>`
    + `<span>⏱ ${tm(r.at)}</span></div>${seats(r, false)}${cnt(r)}${full ? '<span class="qm-done">✅</span>' : ''}${btn}</div>`;
}

let lastHtml = '', seen = null;
function render() {
  if (!QM_ON) return;
  const list = shown();
  const mine = list.find((r) => r.me);
  const rows = list.filter((r) => !r.me);
  const html = `<div class="qm-board">${qm.menu ? menuHtml(list) : headHtml(list)}${mine ? mineHtml(mine) : ''}${rows.map(rowHtml).join('')}</div>`;
  // 시간·문구를 뺀 모양이 같으면 다시 그리지 않음 (버튼 위 마우스 안내가 안 깜박이게)
  const key = html.replace(/<span data-at="[^"]*">[^<]*<\/span>/g, '').replace(/<div class="qm-fun">[^<]*<\/div>/, '');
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
function send() { plazaApi.sendInfo?.(); render(); }
function startRecruit(k) {
  const list = shown();
  if (list.length >= MAX_REC || (k === 'bf' && (boatBusy() || list.some((r) => r.k === 'bf')))) return;
  if (qm.join) qm.join = null;
  if (aboard()) crewAd()?.leave?.(); // 배 위에서 누르면 내려서 모집
  if (atTable()) plazaApi.stepOff?.(); // 탁구대에 서서 누르면 2.5m 걸어 나와서 모집 (옛 랜덤 매칭과 같음)
  qm.mine = { k, at: Math.round(srvNow()) };
  qm.menu = false; qm.lastAct = Date.now();
  playUI('click');
  send();
}
function stopRecruit(msg = '') {
  if (!qm.mine) return;
  qm.mine = null;
  if (msg.trim()) hud.toast(msg, 2800); else if (!msg) playUI('click');
  send();
}
function join(id) {
  const r = shown().find((x) => x.id === id);
  if (!r || cantJoin(r)) return;
  qm.join = { h: r.id, at: Math.round(srvNow()), nick: r.nick, k: r.k, hostAt: r.at }; // 다른 모집에 있었으면 저절로 옮김 (한 번에 하나만)
  qm.lastAct = Date.now();
  playUI('click');
  send();
}
function leave(msg = '') {
  if (!qm.join) return;
  qm.join = null;
  if (msg.trim()) hud.toast(msg, 2800); else if (!msg) playUI('click');
  send();
}

// ── 저절로 닫힘·빠짐 (0.5초마다) ──
function check() {
  if (!QM_ON) return;
  const all = recruits(), list = shown(all);
  if (document.body.classList.contains('cover-on')) qm.lastAct = Date.now(); // 09시 덮개 안 입력은 안 잡혀서 (옛 랜덤 매칭과 같음)
  const afk = Date.now() - qm.lastAct > AFK_MS;
  if (qm.mine) {
    const r = all.find((x) => x.me);
    if (game) stopRecruit('경기를 시작해서 빠른 매치 모집을 닫았어요');
    else if (atTable()) stopRecruit('탁구대에 직접 서서 빠른 매치 모집을 닫았어요');
    else if (aboard()) stopRecruit('배에 타서 빠른 매치 모집을 닫았어요');
    else if (afk) stopRecruit('2분 동안 움직임이 없어서 빠른 매치 모집을 닫았어요');
    else if (r && !list.includes(r)) stopRecruit(r.k === 'bf' && list.some((x) => x.k === 'bf') ? '이미 대어잡이 선원을 모으는 중이라 모집을 닫았어요' : '지금은 모집이 3개라 꽉 찼어요'); // 동시에 눌러 겹침 → 늦은 쪽이 물러남
  }
  if (qm.join) {
    const r = list.find((x) => x.id === qm.join.h && x.at === qm.join.hostAt);
    if (game) leave('경기를 시작해서 빠른 매치 참가를 철회했어요');
    else if (atTable()) leave('탁구대에 직접 서서 빠른 매치 참가를 철회했어요');
    else if (aboard()) leave('배에 타서 빠른 매치 참가를 철회했어요');
    else if (afk) leave('2분 동안 움직임이 없어서 빠른 매치 참가를 철회했어요');
    else if (!r) leave(`${qm.join.nick}님이 ${KINDS[qm.join.k].t} 모집을 닫았어요`); // 방장이 취소·광장을 떠남 (사용자 12/8)
    else if (r.over.includes(plazaApi.myId?.() || 'me')) leave('아쉽게도 한발 늦어서 자리가 다 찼어요'); // 동시에 눌러 정원을 넘음 → 늦은 쪽이 빠짐
  }
  noticeNew(list);
  render();
}

// ── 보이기 (광장·낚시·09시 덮개 위, 경기 중·휴대폰은 안 보임) ──
const plazaOn = (lobby) => lobby && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden') && !document.body.classList.contains('intro');
const visible = () => !el.classList.contains('hidden');
function vis() {
  const lobby = document.getElementById('lobby');
  const on = QM_ON && (document.body.classList.contains('cover-on') || plazaOn(lobby));
  el.classList.toggle('hidden', !on);
  document.body.classList.toggle('qm-on', QM_ON);
  if (!on) { widen(document.querySelector('.pz-top'), 0); if (qm.menu) { qm.menu = false; render(); } return; }
  // 왼쪽 위 상태 알약(.pz-top) 바로 아래, 둘 다 '더 넓은 쪽' 폭으로 (사용자 12/8 — 설치 버튼이 있든 없든 저절로 맞음)
  // 낚시·09시 덮개 위에선 알약이 없어서 CSS 자리
  const top = document.querySelector('#lobby.plaza-on .pz-top');
  const useTop = top && !document.body.classList.contains('fishing-on') && !document.body.classList.contains('cover-on');
  if (!useTop) { widen(top, 0); el.style.removeProperty('--qm-left'); el.style.removeProperty('--qm-top'); el.style.setProperty('--qm-w', `${QM_MIN}px`); return; }
  const z = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1; // #qm에 걸린 화면 크기 다이얼(zoom)
  widen(top, 0); // 알약 본래 폭을 재려고 잠깐 풂
  const nat = top.getBoundingClientRect().width, w = Math.max(nat, QM_MIN * z); // 화면 픽셀
  widen(top, w > nat + 1 ? w : 0);
  const b = top.getBoundingClientRect();
  el.style.setProperty('--qm-left', `${b.left / z}px`);
  el.style.setProperty('--qm-top', `${(b.bottom + 8) / z}px`);
  el.style.setProperty('--qm-w', `${b.width / z}px`);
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

el.addEventListener('click', (e) => {
  e.stopPropagation();
  const b = e.target.closest('button');
  if (!b || b.classList.contains('dis')) return;
  const a = b.dataset.a, k = b.dataset.k;
  if (k) startRecruit(k);
  else if (a === 'open') { qm.menu = true; playUI('click'); render(); }
  else if (a === 'close') { qm.menu = false; playUI('click'); render(); }
  else if (a === 'stop') stopRecruit();
  else if (a === 'join') join(b.dataset.id);
  else if (a === 'leave') leave();
});
el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 바닥 클릭(걷기)으로 새지 않게

function cleanQm(v) {
  if (!v || typeof v !== 'object' || !fin(v.at)) return null;
  if (typeof v.k === 'string' && KINDS[v.k]) return { k: v.k, at: v.at };
  if (typeof v.j === 'string' && v.j.length <= 16) return { j: v.j, at: v.at };
  return null;
}
registerAddon({
  id: 'quickMatch',
  key: 'qm', // 광장 상태 메시지의 칸 이름 (바꾸지 않기)
  state: () => (!QM_ON ? null : qm.mine ? { k: qm.mine.k, at: qm.mine.at } : qm.join ? { j: qm.join.h, at: qm.join.at } : null),
  clean: cleanQm,
});

// 점검용: __smash.qm.fake([{ id, nick, qm: {k|j, at} }]) — 가짜 사람을 광장에 있는 것처럼 (스크린샷·혼자 시험)
export const qmDebug = {
  qm, recruits, shown, check,
  fake(list = []) { const now = srvNow(); qm.fake = list.map((p) => ({ ...p, qm: { ...p.qm, at: now - (p.ago ?? 0) * 1000 } })); render(); },
};

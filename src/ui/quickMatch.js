// ⚡ 빠른 매치 (docs/dev/modes.md 6-0, 12/8 사용자 확정) — 🔀 랜덤 매칭을 대신할 '가상 로비'
// 1단계 = 시안(모습만, 진짜 모집·참가는 아직 없음). 주소 끝 ?qm=A | B | C 일 때만 보이고, 그동안 옛 랜덤 매칭 알약(#rm)은 숨김.
//  · 쉼: '⚡ 빠른 매치' → 누르면 그 자리에 [탁구 단식] [탁구 복식] [🐋 대어잡이]
//  · 모집(방장): 시간 · N/정원 · 이름 · 재밌는 문구 · 모집 취소 · (복식/대어잡이 2명 10초 뒤) '단식으로 그냥 진행할까요?' / '2명이서 출항할까요?'
//  · 다른 사람 모집(최대 3칸): 'OO님이 탁구 복식할 사람을 찾고 있어요…' + 2/4 · 0:42 + [참가] ↔ [참가 철회하기]
// 시안 훅: __smash.qm.demo('idle' | 'menu' | 'host' | 'list' | 'full' | 'join', {...}) · 시안 고르기 __smash.qm.look('A'|'B'|'C')
import { playUI } from '../audio.js';
import { IS_MOBILE } from './state.js';

const Q = new URLSearchParams(location.search).get('qm');
export const QM_ON = !!Q && !IS_MOBILE; // 1단계: ?qm= 일 때만
const KINDS = {
  single: { t: '탁구 단식', ico: '🏓', max: 2 },
  double: { t: '탁구 복식', ico: '🏓', max: 4 },
  bf: { t: '대어잡이', ico: '🐋', max: 3 },
};
const ME = '나';
// 시안용 가짜 모집들 (2단계부터 광장 상태 메시지로 바뀜)
const FAKE = [
  { id: 'a', host: '김철수', kind: 'double', names: ['김철수', '이영희'], sec: 42 },
  { id: 'b', host: '박민수', kind: 'single', names: ['박민수'], sec: 8 },
  { id: 'c', host: '최지우', kind: 'bf', names: ['최지우', '정하늘'], sec: 75 },
];
const FUN = ['서버 햄스터에게 해바라기씨 주는 중...', '팁: 상대보다 한 점 더 내면 이깁니다.', '김제빵이 반죽 치대면서 손목 푸는 중...'];

export const qm = {
  look: ['A', 'B', 'C'].includes(String(Q).toUpperCase()) ? String(Q).toUpperCase() : 'A',
  st: 'idle', // idle | menu | host
  mine: null, // 내 모집 { kind, names, since, prompt: 'ask' | 'wait3' | null }
  list: [], // 다른 사람 모집
  joined: null, // 참가한 모집 id
  bfBusy: false, // 누군가 배에 타 있음/바다
};

const css = document.createElement('style');
css.textContent = `
#qm { position: fixed; z-index: 11; top: var(--qm-top, 74px); left: var(--qm-left, clamp(16px, 2.2vw, 28px)); display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; pointer-events: none; width: 360px; }
#qm.hidden { display: none; }
#qm > * { pointer-events: auto; }
#qm button { font-family: inherit; color: #fff; border: 0; cursor: pointer; }
#qm .qm-go { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; border-radius: 999px; font-weight: 800; font-size: 16px;
  background: linear-gradient(180deg, #ff9a3c, #f26b1d); box-shadow: 0 8px 22px rgba(242,107,29,.35), inset 0 1px 0 rgba(255,255,255,.35); }
#qm .qm-go:hover { filter: brightness(1.06); }
#qm .qm-go.off { background: rgba(28,38,66,.7); box-shadow: none; border: 1px solid rgba(255,255,255,.22); }
/* 세 종류 */
#qm .qm-menu { display: flex; gap: 6px; align-items: stretch; }
#qm .qm-k { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 92px; height: 64px; border-radius: 16px;
  font-weight: 800; font-size: 14px; background: rgba(28,38,66,.82); border: 1px solid rgba(255,255,255,.22); backdrop-filter: blur(8px); box-shadow: 0 8px 20px rgba(0,0,0,.25); }
#qm .qm-k b { font-size: 22px; line-height: 1; }
#qm .qm-k small { font-size: 11px; font-weight: 600; opacity: .7; }
#qm .qm-k:hover:not(.dis) { background: #f26b1d; border-color: #ffb070; }
#qm .qm-k.dis { cursor: not-allowed; color: rgba(255,255,255,.4); background: rgba(28,38,66,.9); }
#qm .qm-k.dis b { filter: grayscale(1); opacity: .45; }
#qm .qm-close { width: 34px; height: 64px; border-radius: 14px; font-size: 18px; background: rgba(255,255,255,.12); }
#qm .qm-close:hover { background: rgba(224,51,60,.85); }
#qm [data-tip] { position: relative; }
#qm [data-tip=" "]:hover::after { display: none; }
#qm [data-tip]:hover::after { content: attr(data-tip); position: absolute; left: 0; top: calc(100% + 8px); white-space: nowrap; z-index: 2; padding: 7px 11px; border-radius: 10px;
  font-size: 12.5px; font-weight: 700; opacity: 1; filter: none; color: #fff; background: rgba(12,18,34,.95); border: 1px solid rgba(255,255,255,.25); pointer-events: none; }
#qm .qm-menu-wrap { display: flex; flex-direction: column; gap: 6px; }
#qm .qm-full { align-self: flex-start; padding: 5px 11px; border-radius: 999px; font-size: 12.5px; font-weight: 700; color: #ffd9ae; background: rgba(28,38,66,.9); }
/* 공통 카드 */
#qm .qm-card { width: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 7px; padding: 11px 13px; border-radius: 18px;
  background: rgba(28,38,66,.84); border: 1px solid rgba(255,255,255,.22); box-shadow: 0 10px 26px rgba(0,0,0,.28); backdrop-filter: blur(8px); }
#qm .qm-row { display: flex; align-items: center; gap: 9px; }
#qm .qm-spin { width: 16px; height: 16px; border-radius: 50%; border: 3px solid rgba(255,255,255,.25); border-top-color: #ff9a3c; animation: qmSpin .9s linear infinite; flex: none; }
#qm .qm-time { font-weight: 800; font-size: 20px; font-variant-numeric: tabular-nums; }
#qm .qm-ttl { font-weight: 800; font-size: 14.5px; }
#qm .qm-sub { font-size: 12px; font-weight: 600; opacity: .75; }
#qm .qm-names { font-size: 12.5px; font-weight: 700; color: #ffd9ae; }
#qm .qm-cnt { font-weight: 900; font-size: 15px; font-variant-numeric: tabular-nums; padding: 2px 9px; border-radius: 999px; background: rgba(255,255,255,.14); }
#qm .qm-cnt.hot { background: #f26b1d; }
#qm .qm-x { margin-left: auto; height: 30px; padding: 0 12px; border-radius: 999px; font-weight: 700; font-size: 13px; background: rgba(255,255,255,.14); white-space: nowrap; }
#qm .qm-x:hover { background: rgba(224,51,60,.85); }
#qm .qm-join { margin-left: auto; height: 32px; padding: 0 16px; border-radius: 999px; font-weight: 800; font-size: 13.5px; white-space: nowrap;
  background: linear-gradient(180deg, #ff9a3c, #f26b1d); box-shadow: 0 4px 12px rgba(242,107,29,.35); }
#qm .qm-join:hover { filter: brightness(1.08); }
#qm .qm-join.out { background: rgba(255,255,255,.16); box-shadow: none; font-weight: 700; }
#qm .qm-join.out:hover { background: rgba(224,51,60,.85); }
#qm .qm-join.dis { opacity: .4; cursor: not-allowed; }
#qm .qm-fun { font-size: 12px; font-weight: 600; font-style: italic; color: #ffd9ae; opacity: .8; }
#qm .qm-ask { display: flex; flex-direction: column; gap: 7px; padding: 9px 10px; border-radius: 12px; background: rgba(242,107,29,.18); border: 1px solid rgba(255,154,60,.55); }
#qm .qm-ask .qm-ttl { font-size: 13.5px; }
#qm .qm-ask .btns { display: flex; gap: 6px; }
#qm .qm-ask button { height: 30px; padding: 0 12px; border-radius: 999px; font-weight: 800; font-size: 12.5px; background: #f26b1d; }
#qm .qm-ask button.no { background: rgba(255,255,255,.14); font-weight: 700; }
#qm .qm-wait3 { font-size: 12.5px; font-weight: 700; color: #ffd9ae; }
#qm .qm-msg { font-size: 13px; font-weight: 600; line-height: 1.45; }
#qm .qm-msg b { color: #ffc27a; }
#qm .qm-msg small { display: block; font-size: 11.5px; opacity: .65; margin-top: 2px; }
#qm .qm-card.joined { border-color: #ff9a3c; box-shadow: 0 0 0 2px rgba(255,138,42,.35), 0 10px 26px rgba(0,0,0,.28); }
@keyframes qmSpin { to { transform: rotate(360deg); } }
@keyframes qmIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
#qm .qm-card.new { animation: qmIn .35s ease-out; }

/* ── B: 로비 판 한 장 (모집이 한 줄씩) ── */
#qm.B .qm-board { width: 100%; box-sizing: border-box; padding: 9px 10px 10px; border-radius: 18px; background: rgba(28,38,66,.84); border: 1px solid rgba(255,255,255,.22);
  box-shadow: 0 10px 26px rgba(0,0,0,.28); backdrop-filter: blur(8px); display: flex; flex-direction: column; gap: 6px; }
#qm.B .qm-bh { display: flex; align-items: baseline; gap: 8px; padding: 0 3px; }
#qm.B .qm-bh b { font-size: 13.5px; font-weight: 800; }
#qm.B .qm-bh span { font-size: 11.5px; font-weight: 600; opacity: .6; }
#qm.B .qm-li { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: 12px; background: rgba(255,255,255,.07); }
#qm.B .qm-li.joined { background: rgba(242,107,29,.22); box-shadow: inset 0 0 0 1px rgba(255,154,60,.7); }
#qm.B .qm-li .ico { font-size: 20px; width: 26px; text-align: center; }
#qm.B .qm-li .who { display: flex; flex-direction: column; min-width: 0; }
#qm.B .qm-li .who b { font-size: 13px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#qm.B .qm-li .who span { font-size: 11.5px; font-weight: 600; opacity: .7; font-variant-numeric: tabular-nums; }
#qm.B .qm-li .who i { font-style: normal; color: #ffd9ae; }
#qm.B .qm-li .qm-cnt { margin-left: auto; }
#qm.B .qm-li .qm-join { margin-left: 0; height: 30px; padding: 0 13px; }

/* ── C: 자리 동그라미 (사람 수를 동그라미로) ── */
#qm .qm-seats { display: flex; gap: 5px; align-items: center; }
#qm .qm-seats i { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 12px; font-weight: 800;
  background: #f26b1d; box-shadow: inset 0 -2px 0 rgba(0,0,0,.18); }
#qm .qm-seats i.me { background: #fff; color: #f26b1d; }
#qm .qm-seats i.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-sizing: border-box; }
#qm.C .qm-card { padding: 10px 12px; gap: 8px; }
#qm.C .qm-head { display: flex; align-items: center; gap: 8px; }
#qm.C .qm-head .ico { font-size: 18px; }
#qm.C .qm-head .qm-ttl { font-size: 13.5px; }
#qm.C .qm-head .qm-sub { margin-left: auto; font-variant-numeric: tabular-nums; }

/* 낚시 중·09시 덮개 위 (옛 랜덤 매칭과 같은 자리) */
body.fishing-on #qm { --qm-top: 12px; --qm-left: 16px; }
body.cover-on #qm { --qm-top: 12px; --qm-left: 12px; z-index: 260; }
body.qm-on #rm { display: none !important; }
`;
document.head.appendChild(css);

const el = Object.assign(document.createElement('div'), { id: 'qm', className: 'hidden' });
document.body.appendChild(el);

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const secOf = (r) => (performance.now() - r.since) / 1000;
const tm = (r) => `<span data-since="${r.since}">${mmss(secOf(r))}</span>`; // 1초마다 이 글자만 바꿈 (다시 그리면 마우스 안내가 깜박여서)
const seats = (r, anon = false) => {
  const k = KINDS[r.kind];
  let h = '';
  for (let i = 0; i < k.max; i++) {
    const n = r.names[i];
    h += n ? `<i class="${n === ME ? 'me' : ''}"${anon ? '' : ` title="${esc(n)}"`}>${anon ? '' : esc(n === ME ? '나' : n[1] || n[0])}</i>` : '<i class="empty"></i>';
  }
  return `<div class="qm-seats">${h}</div>`;
};
const cnt = (r) => { const k = KINDS[r.kind]; return `<span class="qm-cnt${r.names.length >= k.max - 1 ? ' hot' : ''}">${r.names.length}/${k.max}</span>`; };
const nameLine = (r) => r.names.map((n, i) => (i === 0 ? '👑 ' : '') + esc(n)).join(' · ');
const full = () => qm.list.length + (qm.mine ? 1 : 0) >= 3;
const bfTaken = () => qm.bfBusy || qm.list.some((r) => r.kind === 'bf');

function menuHtml() {
  const f = full();
  const b = (key) => {
    const k = KINDS[key];
    let tip = '';
    if (f) tip = ' '; // 꽉 참: 안내는 아래 한 줄로 (마우스 안내와 겹치지 않게)
    else if (key === 'bf' && qm.bfBusy) tip = '누군가 배에 타고 있어요';
    else if (key === 'bf' && bfTaken()) tip = '이미 대어잡이 선원을 모으는 중이에요';
    return `<button class="qm-k${tip ? ' dis' : ''}" data-k="${key}" type="button"${tip ? ` data-tip="${tip}"` : ''}><b>${k.ico}</b>${k.t}<small>${k.max}명</small></button>`;
  };
  return `<div class="qm-menu-wrap"><div class="qm-menu">${b('single')}${b('double')}${b('bf')}<button class="qm-close" data-a="close" type="button" title="닫기">✕</button></div>`
    + (f ? '<div class="qm-full">모집이 3개라 꽉 찼어요 · 아래 모집에 참가해 보세요</div>' : '') + '</div>';
}

function askHtml(r) {
  if (r.prompt === 'ask') {
    const bf = r.kind === 'bf';
    return `<div class="qm-ask"><div class="qm-ttl">${bf ? '2명이서 출항할까요?' : '단식으로 그냥 진행할까요?'}</div>`
      + `<div class="btns"><button data-a="now" type="button">${bf ? '2명이서 출항' : '단식으로 진행'}</button><button class="no" data-a="later" type="button">더 기다릴게요</button></div></div>`;
  }
  if (r.prompt === 'wait3') return '<div class="qm-wait3">복식할 플레이어를 계속 기다리고 있어요..</div>';
  return '';
}

// 내 모집 카드 (세 시안 공통 틀, C는 자리 동그라미)
function hostHtml() {
  const r = qm.mine, k = KINDS[r.kind];
  const people = qm.look === 'C' ? seats(r) : `<div class="qm-names">${nameLine(r)}</div>`;
  return `<div class="qm-card"><div class="qm-row"><i class="qm-spin"></i><div><div class="qm-time">${tm(r)}</div>`
    + `<div class="qm-sub">${k.ico} ${k.t} 모집 중</div></div>${cnt(r)}<button class="qm-x" data-a="stop" type="button">모집 취소</button></div>`
    + people + askHtml(r) + `<div class="qm-fun">${FUN[Math.floor(secOf(r) / 5) % FUN.length]}</div></div>`;
}

function joinBtn(r) {
  if (qm.joined === r.id) return `<button class="qm-join out" data-a="leave" data-id="${r.id}" type="button">참가 철회하기</button>`;
  if (qm.mine) return `<button class="qm-join dis" type="button" data-tip="모집 중에는 다른 모집에 참가할 수 없어요">참가</button>`;
  return `<button class="qm-join" data-a="join" data-id="${r.id}" type="button">참가</button>`;
}

// A: 카드 쌓기 — 사용자가 적은 문장 그대로
function listA() {
  return qm.list.map((r) => {
    const k = KINDS[r.kind], me = qm.joined === r.id;
    return `<div class="qm-card${me ? ' joined' : ''}"><div class="qm-msg"><b>${esc(r.host)}</b>님이 <b>${k.t}</b>${r.kind === 'bf' ? ' 선원을' : '할 사람을'} 찾고 있어요. 얼른 참가해 봐요.`
      + '<small>시작되기 전까지 하던 일을 계속 할 수 있어요</small></div>'
      + (me ? `<div class="qm-names">${nameLine(r)}</div>` : '')
      + `<div class="qm-row">${cnt(r)}<span class="qm-sub">⏱ ${tm(r)}</span>${joinBtn(r)}</div></div>`;
  }).join('');
}
// B: 로비 판 한 장
function listB() {
  if (!qm.list.length) return '';
  return '<div class="qm-board"><div class="qm-bh"><b>⚡ 같이 할 사람 찾는 중</b><span>참가해도 하던 일 계속 OK</span></div>'
    + qm.list.map((r) => {
      const k = KINDS[r.kind], me = qm.joined === r.id;
      return `<div class="qm-li${me ? ' joined' : ''}"><span class="ico">${k.ico}</span><div class="who"><b>${esc(r.host)} · ${k.t}</b>`
        + `<span>${me ? `<i>${nameLine(r)}</i>` : `⏱ ${tm(r)}`}</span></div>${cnt(r)}${joinBtn(r)}</div>`;
    }).join('') + '</div>';
}
// C: 자리 동그라미
function listC() {
  return qm.list.map((r) => {
    const k = KINDS[r.kind], me = qm.joined === r.id;
    return `<div class="qm-card${me ? ' joined' : ''}"><div class="qm-head"><span class="ico">${k.ico}</span><span class="qm-ttl">${esc(r.host)}님 · ${k.t}</span><span class="qm-sub">⏱ ${tm(r)}</span></div>`
      + `<div class="qm-msg" style="font-size:12.5px">얼른 참가해 봐요 <small style="display:inline;margin:0">· 시작 전까지 하던 일 계속 OK</small></div>`
      + `<div class="qm-row">${seats(r, !me)}${cnt(r)}${joinBtn(r)}</div></div>`;
  }).join('');
}

let lastKey = '';
function render() {
  if (!QM_ON) return;
  el.className = qm.look;
  const top = qm.st === 'menu' ? menuHtml() : qm.mine ? hostHtml() : '<button class="qm-go" data-a="open" type="button">⚡ 빠른 매치</button>';
  const list = qm.look === 'B' ? listB() : qm.look === 'C' ? listC() : listA();
  el.innerHTML = top + list;
}

el.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.classList.contains('dis')) return;
  const a = b.dataset.a, k = b.dataset.k;
  playUI?.('click');
  if (a === 'open') qm.st = 'menu';
  else if (a === 'close') qm.st = 'idle';
  else if (k) { qm.st = 'host'; qm.joined = null; qm.mine = { kind: k, names: [ME], since: performance.now(), prompt: null }; }
  else if (a === 'stop') { qm.st = 'idle'; qm.mine = null; }
  else if (a === 'join') { const r = qm.list.find((x) => x.id === b.dataset.id); if (qm.joined) leaveFake(); qm.joined = r.id; r.names.push(ME); }
  else if (a === 'leave') leaveFake();
  else if (a === 'now' || a === 'later') { if (qm.mine) qm.mine.prompt = null; }
  render();
});
function leaveFake() { const r = qm.list.find((x) => x.id === qm.joined); if (r) r.names = r.names.filter((n) => n !== ME); qm.joined = null; }

// 1초마다 시간 글자만 바꿈 · 재밌는 문구는 5초마다
setInterval(() => {
  if (!QM_ON) return;
  el.querySelectorAll('[data-since]').forEach((s) => { const t = mmss((performance.now() - +s.dataset.since) / 1000); if (s.textContent !== t) s.textContent = t; });
  const f = el.querySelector('.qm-fun');
  if (f && qm.mine) { const t = FUN[Math.floor(secOf(qm.mine) / 5) % FUN.length]; if (f.textContent !== t) f.textContent = t; }
}, 250);

function vis() {
  if (!QM_ON) return;
  const lobby = document.getElementById('lobby');
  const on = document.body.classList.contains('cover-on') || !!lobby?.classList.contains('plaza-on');
  el.classList.toggle('hidden', !on);
  document.body.classList.toggle('qm-on', true);
}
if (QM_ON) { setInterval(vis, 300); vis(); qmDemo('list'); }

function qmDemo(st = 'idle', o = {}) {
  const now = performance.now();
  qm.list = (o.list ?? (st === 'idle' || st === 'menu' ? 0 : st === 'full' ? 3 : 2)) ? FAKE.slice(0, o.list ?? (st === 'full' ? 3 : 2)).map((r) => ({ ...r, names: [...r.names], since: now - r.sec * 1000 })) : [];
  qm.joined = null; qm.mine = null; qm.bfBusy = !!o.bfBusy;
  qm.st = st === 'menu' || (st === 'full' && !o.closed) ? 'menu' : 'idle';
  if (st === 'host') {
    const kind = o.kind ?? 'double';
    const names = [ME, '이영희', '박민수', '최지우'].slice(0, o.n ?? 2);
    qm.mine = { kind, names, since: now - (o.sec ?? 23) * 1000, prompt: o.prompt ?? (names.length === 2 && kind !== 'single' ? 'ask' : names.length === 3 && kind === 'double' ? 'wait3' : null) };
    qm.st = 'host';
  }
  if (st === 'join') { const r = qm.list[0]; qm.joined = r.id; r.names.push(ME); }
  render();
}
export const qmDebug = {
  qm, demo: qmDemo,
  look(v) { qm.look = v; render(); },
};

// 🐋 대어잡이 ② 광장 배에 타기 → 선장 '⛵ 출항' → 덮개로 대어잡이 (docs/dev/bigfish.md 8-7, 사용자 확정 12/6)
//  · 부두의 배를 누르면 부두로 걸어가 배 위 빈자리(1 → 0 → 2, 선장 = 먼저 탄 사람)에 섬. 내 걷기 자리는 부두(배 옆)에 두고,
//    캐릭터만 배 위 자리에 그림(다른 사람 화면도 같게 — 상태 칸 'bf' { s: 자리, t: 탄 시각(서버 시계) })
//  · 걸어가면(다른 곳을 누르면) 내림. 배 위 2명 이상이면 선장이 '⛵ 출항' → 광장 소식(방 코드 + 선원) → 선원마다 덮개(iframe bigfish.html?plaza=…)
//  · 덮개 안 대어잡이가 장면을 알려 줌(postMessage 'bf'): 출항 장면 = 광장에서 배가 떠남 → 하얗게 → 대어잡이 / 귀항 장면 = 광장에서 배가 들어옴 → 하얗게 → 기념사진·결과
//    → 결과 창 '🏠 광장으로' = 덮개 걷고 배 옆 부두에 섬
//  · ③ 다른 사람 화면: 선장이 '나감'(a 'out')·선원 한 명이 '들어옴'(a 'home') 두 순간만 광장에 알림 → 모든 PC가 같은 배 애니메이션(선원이 배에 탐)
//    나가 있는 동안 부두에 표지판('🐋 바다에 N팀 · 누구누구 · 약 N분 뒤') · 들어오면 광장 알림 한 줄
//  · 🚤 여러 팀 출항(A안, 사용자 확정 12/13): 팀 = 방 코드(bf.c). 한 팀이 떠나면 부두엔 새 배가 들어와 다음 팀이 탈 수 있음(plazaBoat.js) — 바다엔 최대 MAX_SEA팀
//    못 타는 때: 어느 팀이 출항 준비 중(부두 배에 앉아 있음) · 새 배가 들어오는 중 · 바다에 MAX_SEA팀
//    상태 칸 bf.o: 0 = 배 위(부두) · 1 = 출항 준비(덮개, 아직 부두) · 2 = 바다 · 3 = 돌아와 사진·결과 보는 중(부두에 섬) · bf.d = 출항한 때(서버 시계) · bf.c = 방 코드(o 1~3)
import * as THREE from 'three';
import { BF_BOAT, BF_DOCK, PIER, SEA_Y } from '../../campusLayout.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { berthOf, boatDocked, boatGo, boatOf, boatRemove, boatReset, boatTrip, dockReady, hasBoat, seatAt, tripKeys } from './plazaBoat.js';
import { makeCode } from '../../net.js';
import { srvNow, account, myEquip, refreshMe } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { IS_MOBILE, esc, myNick, world } from '../../ui/state.js';
import { playUI } from '../../audio.js';
import { BIG_FISH } from './fish.js';
import { logNews } from '../../ui/plazaLog.js';
import { makeCharacter } from '../../scene.js';
import { makeFace } from '../../faces.js';
import { applyLook, snap } from '../../items.js';
import { dressBoss } from './boss.js';
import { makeSign, drawSign as drawPlate } from '../../plazaSigns.js';
import { guardFrame } from '../../ui/frameGuard.js'; // 🚪 덮개가 안 열릴 때 빠져나오기 (HANDOVER E-06)

const SEAT_ORDER = [1, 0, 2]; // 먼저 탄 사람 = 1(가운데·선장), 다음 0 → 2 (대어잡이 online.js와 같음)
const DOCK_AT = [BF_DOCK[1].x0 + 0.7, BF_BOAT.z]; // 배 옆 부두 (탄 사람의 걷기 자리 · 내린 자리)
const me = { s: null, t: 0, o: 0, d: 0, c: null, auto: null }; // 내 자리 · 탄 시각 · 0 배 위 / 1 출항 준비 / 2 바다 / 3 돌아옴(덮개) · 출항한 때 · 우리 팀 방 코드
const MAX_SEA = 3; // 🚤 바다에 같이 나갈 수 있는 팀 수 (12/13 제안)
const CODE_RE = /^[A-Z0-9]{4}$/;
// ⚡ 빠른 매치 (ui/quickMatch.js → ui/randomMatch.js 이동): auto = 빠른 매치로 배에 옴 { ids: 같이 올 선원, t0 } (모두 오면 저절로 출항)
const rmAd = () => addon('randomMatch');
const AUTO_WAIT = 12000; // 랜덤으로 배에 왔는데 선원이 이만큼 안 오면: 2명 이상이면 출항 · 혼자면 내려서 다시 줄 섬
let unguard = null; // guardFrame 멈추기
let panel = null, cover = null, white = null, frameEl = null, launchT = 0, scene = null, sceneT = 0;
// 출항 ~ 귀항 동안 광장 클릭 막기 (12/7 사용자 — 출항 때 길가를 누르면 걸어 내려가던 문제, 🔀 랜덤 매칭 #rm-block과 같은 방식)
//  덮개(z 200)보다 아래에 깔린 투명 막: 덮개가 숨어 광장 장면이 보일 때(출항 준비·출항·귀항)만 클릭을 먹음
const BLOCK_TXT = { wait: '⛵ 출항 준비 중 · 선원이 모이면 떠나요', out: '⛵ 출항!', home: '🐋 귀항 중 · 곧 기념사진' };
const blockEl = Object.assign(document.createElement('div'), { id: 'bf-block', innerHTML: '<span></span>' });
blockEl.style.cssText = 'position:fixed;inset:0;z-index:199;cursor:progress;display:none';
blockEl.firstChild.style.cssText = "position:absolute;left:50%;top:18px;transform:translateX(-50%);padding:8px 16px;border-radius:999px;white-space:nowrap;font:700 14px var(--font-ui,'Pretendard Variable',system-ui,sans-serif);color:#fff;background:rgba(28,38,66,.82);border:1px solid rgba(255,255,255,.22)";
for (const ev of ['pointerdown', 'pointerup', 'click', 'contextmenu', 'wheel']) blockEl.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
document.body.appendChild(blockEl);
function block(on, s) { blockEl.style.display = on ? 'block' : 'none'; if (on) blockEl.firstChild.textContent = BLOCK_TXT[s] || BLOCK_TXT.wait; }
let amHost = false, outCrew = [], sceneLeft = 6, homeFish = null; // 내가 선장인지 · 같이 나간 선원 id (맨 앞 = 선장) · 귀항 시 잡은 물고기
let film = null, creditEl = null, creditKey = ''; // 🎬 광장 출항·귀항 장면 동안 위아래 검은 띠 + 영화 자막 (1단계)
// on = 띠 보이기 / 걷기 · ratio = 21(21:9) · 16(16:9) · 0(얇게)
function filmBars(on, ratio = 21) {
  if (!on) filmCredit(null);
  if (!film && !on) return;
  if (!film) {
    film = [0, 1].map((i) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:0;right:0;${i ? 'bottom' : 'top'}:0;height:0;z-index:198;background:#000;pointer-events:none;transition:height .6s cubic-bezier(.2,.8,.3,1)`; document.body.append(d); return d; });
    film[0].getBoundingClientRect(); // 0에서부터 스르륵
  }
  const H = innerHeight, W = innerWidth;
  const h = !on ? 0 : !ratio ? H * 0.09 : Math.max(H * 0.06, Math.min(H * 0.2, (H - W * 9 / ratio) / 2));
  for (const d of film) d.style.height = h + 'px';
  if (!on) { const f = film; film = null; setTimeout(() => f.forEach((d) => d.remove()), 700); }
}
// 🎬 영화 오프닝 크레딧 · 귀항 반전 자막 (1단계): 진지한 블록버스터 자막
function crewNames() {
  const my = plazaApi.myId?.(), ppl = plazaApi.people?.();
  const ids = (outCrew.length ? outCrew : seaCrew()).filter(Boolean);
  const nameOf = (id) => (id === my ? myNick() : ppl?.get(id)?.nick) || '선원';
  const names = ids.length ? ids.map(nameOf) : [myNick() || '선원'];
  return { names, cap: names[0] || myNick() || '선장' };
}
function filmCredit(label, main, big = false, serif = false) {
  if (!main) {
    creditKey = '';
    if (creditEl) { const e = creditEl; creditEl = null; e.style.opacity = '0'; setTimeout(() => e.remove(), 450); }
    return;
  }
  const key = `${label}|${main}|${big}|${serif}`;
  if (key === creditKey) return;
  creditKey = key;
  if (!creditEl) {
    creditEl = document.createElement('div');
    creditEl.id = 'bf-credit';
    creditEl.style.cssText = 'position:fixed;left:50%;bottom:calc(min(20vh,max(6vh,(100vh - 100vw*9/21)/2)) + 26px);transform:translateX(-50%);z-index:199;pointer-events:none;text-align:center;color:#fff;width:min(92vw,760px);opacity:0;transition:opacity .45s ease;text-shadow:0 3px 18px rgba(0,0,0,.78),0 1px 4px rgba(0,0,0,.9)';
    document.body.append(creditEl);
  }
  creditEl.style.opacity = '0';
  const font = serif ? "'Noto Serif KR', Georgia, 'Pretendard Variable', serif" : big ? "Jua, 'Pretendard Variable', system-ui, sans-serif" : "var(--font-ui,'Pretendard Variable',system-ui,sans-serif)";
  creditEl.innerHTML = (label ? `<div style="font:700 13px var(--font-ui,'Pretendard Variable',system-ui,sans-serif);letter-spacing:6px;color:rgba(255,224,140,.92);margin-bottom:6px">${esc(label)}</div>` : '')
    + `<div style="font:${big ? '400 clamp(32px,5.6vw,60px)' : serif ? '700 clamp(22px,3.6vw,38px)' : '800 clamp(22px,3.6vw,40px)'}/1.25 ${font};letter-spacing:${big ? '2px' : '3px'};color:${big ? '#fff8df' : '#ffffff'}">${esc(main)}</div>`;
  creditEl.getBoundingClientRect();
  creditEl.style.opacity = '1';
}
const riders = new Map(); // 다른 사람 화면: 방 코드 → 지금 오가는 배에 탄 선원 { kind 'out'|'home', ids }
const TRIP_GUESS = 3 * 60e3; // 표지판 '약 N분 뒤' — 한 판 약 3분으로 어림 (Claude 제안)
// 🚤 다른 팀들: 방 코드 → { wait: 출항 준비 중인 사람 수, sea: 바다 사람 수, names, d: 가장 이른 출항 시각 } (우리 팀은 빼고)
function teams() {
  const out = new Map(), my = plazaApi.myId?.();
  for (const [id, p] of plazaApi.people?.() || []) {
    const b = p.bf; if (id === my || !b?.o || !b.c || (me.o && b.c === me.c)) continue;
    const t = out.get(b.c) || { wait: 0, sea: 0, back: 0, names: [], d: Infinity };
    if (b.o === 1) t.wait++; else if (b.o === 2) { t.sea++; t.names.push(p.nick || '선원'); if (b.d) t.d = Math.min(t.d, b.d); } else t.back++;
    out.set(b.c, t);
  }
  return out;
}
const anyWait = () => [...teams().values()].some((t) => t.wait);
const seaCount = () => [...teams().values()].filter((t) => t.wait || t.sea).length;

// ── 배 위 사람들 (나 포함): [{ id, nick, s, t, me, look }] — 자리가 겹치면 먼저 탄 사람
function crew() {
  const out = [], my = plazaApi.myId?.();
  for (const [id, p] of plazaApi.people?.() || []) if (id !== my && p.bf && !p.bf.o) out.push({ id, nick: p.nick || '선원', s: p.bf.s, t: p.bf.t, look: p.look || null });
  if (me.s != null && !me.o) out.push({ id: my, nick: myNick(), s: me.s, t: me.t, me: true, look: myEquip() });
  out.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
  const used = new Set(), list = [];
  for (const c of out) if (!used.has(c.s)) { used.add(c.s); list.push(c); }
  return list;
}
const captain = (list = crew()) => list[0] || null;

// 🔀 랜덤 매칭으로 예약된 배 자리 (곧 순간이동해 올 사람)
function rsvSeats() {
  const out = new Set(), my = plazaApi.myId?.(), ad = rmAd();
  for (const [id, p] of plazaApi.people?.() || []) { if (id === my) continue; const r = ad?.boatRsv?.(p); if (r) out.add(r.s); }
  return out;
}
let aboardOn = false;
function syncAboard() {
  const on = me.s != null || !!cover;
  if (on === aboardOn) return;
  aboardOn = on;
  document.body.classList.toggle('bf-aboard', on);
}
function board() {
  if (me.s != null) return;
  const block = rmAd()?.beforeBoard?.()?.no; // ⚡ 매칭 성공 뒤엔 못 탐
  if (block) return hud.toast(block, 2000);
  if (anyWait()) return hud.toast('⛵ 앞 팀이 곧 출항해요 · 새 배가 오면 탈 수 있어요', 2400);
  if (!dockReady()) return hud.toast('🚤 새 배가 들어오는 중이에요 · 잠깐만요', 2000);
  if (seaCount() >= MAX_SEA) return hud.toast(`🐋 배 ${MAX_SEA}척이 모두 바다에 나가 있어요 · 돌아오면 탈 수 있어요`, 2600);
  if (plazaApi.busy?.()) return;
  const taken = new Set([...crew().map((c) => c.s), ...rsvSeats()]), s = SEAT_ORDER.find((x) => !taken.has(x));
  if (s == null) return hud.toast('🐋 배가 꽉 찼어요 (3명)', 2000);
  me.s = s; me.t = srvNow(); me.o = 0;
  syncAboard();
  playUI('click');
  plazaApi.sendInfo?.();
  hud.toast(taken.size ? '🐋 배에 탔어요!' : '🐋 배에 탔어요! 먼저 탄 사람이 👑 선장이에요', 2000);
}
function leaveBoat(msg) {
  if (me.s == null) return;
  me.s = null; me.o = 0; me.auto = null;
  syncAboard();
  plazaApi.sendInfo?.();
  if (msg) hud.toast(msg, 1600);
}

// ── 🎬 캐스팅 카드용 3D 초상화 (선원 실제 꾸밈 / 빈자리 횟집 사장님 — 한 번 찍어 캐시)
const portraitCache = new Map();
function lookKey(lk) { return `${lk?.body || ''}|${lk?.head || ''}|${lk?.face || ''}|${lk?.acc || ''}`; }
function crewPortrait(look, bossId) {
  const key = bossId ? `boss:${bossId}` : `p:${lookKey(look)}`;
  if (portraitCache.has(key)) return portraitCache.get(key);
  let url = '';
  try {
    const ch = makeCharacter('#FF8A1F');
    if (bossId) {
      dressBoss(ch, bossId);
    } else {
      applyLook(ch, { body: look?.body, head: look?.head, face: look?.face, acc: look?.acc });
      if (!look?.face || look.face === 'face_none') ch.setFace(makeFace('dots'));
    }
    if (ch.handle) ch.handle.visible = false;
    if (ch.blade) ch.blade.visible = false;
    if (ch.paddleModel) ch.paddleModel.visible = false;
    if (ch.hands?.gripPaddleIn) ch.hands.gripPaddleIn(ch.body, 0.27, 0.78, -0.08);
    if (ch.hands?.off) ch.hands.off.position.set(-0.27, 0.78, -0.08);
    ch.group.traverse((o) => { if (o.isSprite || o.userData?.fx) o.visible = false; });
    if (!bossId && look?.head === 'head_flame') ch.group.traverse((o) => { if (o.isMesh && o.userData?.fx) o.visible = true; });
    ch.group.rotation.y = Math.PI + (bossId === 'c' ? -0.22 : 0.24);
    url = snap(ch.group, 160, 0.90, 1.30);
  } catch { url = ''; }
  portraitCache.set(key, url);
  return url;
}

// ── 🎬 배 앞 영화 캐스팅 보드 (배에 탄 동안)
{
  const st = document.createElement('style');
  st.textContent = `
body.bf-on #rm, body.bf-on #rm-wave, body.bf-on #qm { display: none !important; }
body.bf-aboard #break-banner { display: none !important; }
#bf-panel {
  position: fixed; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%); z-index: 60;
  width: min(448px, 94vw); padding: 0; border-radius: 18px; overflow: hidden;
  background: linear-gradient(180deg, rgba(14, 26, 56, .93), rgba(9, 17, 38, .96));
  border: 1.5px solid rgba(255, 214, 76, .42);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 14px 36px rgba(6, 12, 28, .48), inset 0 1px 0 rgba(255, 255, 255, .14);
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif);
  color: #fff; text-align: center; user-select: none;
}
#bf-panel .bf-perf {
  height: 7px;
  background: repeating-linear-gradient(90deg, transparent 0 7px, rgba(255, 216, 92, .26) 7px 14px, transparent 14px 22px);
  background-color: rgba(0, 0, 0, .28);
}
#bf-panel .bf-body { padding: 9px 12px 10px; }
#bf-panel .bf-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  margin-bottom: 8px; text-align: left;
}
#bf-panel .bf-eyebrow {
  font-size: 9.5px; font-weight: 800; letter-spacing: 2.2px;
  color: #ffd65c; line-height: 1.1; margin-bottom: 1px;
}
#bf-panel .bf-title {
  font: 400 18px/1.15 Jua, var(--font-ui, 'Pretendard Variable', system-ui, sans-serif);
  color: #fff; letter-spacing: .3px; text-shadow: 0 2px 8px rgba(0, 0, 0, .4);
}
#bf-panel .bf-stat {
  flex: none; padding: 4px 10px; border-radius: 999px;
  font-size: 11.5px; font-weight: 800; letter-spacing: .2px;
  background: rgba(255, 255, 255, .11); border: 1px solid rgba(255, 255, 255, .18); color: #d8e8ff;
}
#bf-panel .bf-stat.ready {
  background: linear-gradient(135deg, rgba(255, 198, 54, .26), rgba(255, 138, 31, .3));
  border-color: rgba(255, 214, 76, .68); color: #ffe78a;
}
#bf-panel .bf-stat.full {
  background: linear-gradient(135deg, rgba(64, 218, 152, .28), rgba(34, 178, 128, .32));
  border-color: rgba(110, 245, 186, .7); color: #b8ffe0;
}
#bf-panel .bf-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#bf-panel .bf-card {
  position: relative; border-radius: 13px; overflow: hidden;
  background: rgba(255, 255, 255, .07);
  border: 1.5px solid rgba(255, 255, 255, .14);
  display: flex; flex-direction: column;
  transition: transform .18s ease, border-color .18s ease;
}
#bf-panel .bf-card.cap {
  border-color: rgba(255, 214, 76, .78);
  box-shadow: 0 0 0 1px rgba(255, 214, 76, .22), 0 6px 16px rgba(0, 0, 0, .28);
}
#bf-panel .bf-card.crew {
  border-color: rgba(116, 206, 255, .66);
  box-shadow: 0 6px 14px rgba(0, 0, 0, .24);
}
#bf-panel .bf-card.empty {
  border-style: dashed; border-color: rgba(255, 255, 255, .24);
  background: rgba(255, 255, 255, .04);
}
#bf-panel .bf-role {
  padding: 3px 6px; font-size: 10.5px; font-weight: 800; letter-spacing: .4px;
  display: flex; align-items: center; justify-content: center; gap: 3px;
}
#bf-panel .bf-card.cap .bf-role { background: linear-gradient(90deg, #ffba2c, #ffd95e); color: #2b1a00; }
#bf-panel .bf-card.crew .bf-role { background: linear-gradient(90deg, #3da7f5, #6cc6ff); color: #04213a; }
#bf-panel .bf-card.empty .bf-role { background: rgba(255, 255, 255, .09); color: rgba(220, 236, 255, .82); }
#bf-panel .bf-card.empty.seek .bf-role { background: rgba(94, 186, 255, .24); color: #9de0ff; animation: bfPulse 1.3s ease-in-out infinite; }
#bf-panel .bf-stage {
  position: relative; height: 80px; overflow: hidden;
  display: flex; align-items: flex-end; justify-content: center;
  background: linear-gradient(180deg, #74cbff 0%, #cff0ff 64%, #4ba4e3 100%);
}
#bf-panel .bf-card.cap .bf-stage {
  background: radial-gradient(circle at 50% 34%, rgba(255, 248, 200, .82), transparent 62%),
    linear-gradient(180deg, #6ac5ff 0%, #d2f1ff 64%, #489fe0 100%);
}
#bf-panel .bf-card.empty .bf-stage {
  background: linear-gradient(180deg, rgba(114, 182, 238, .36) 0%, rgba(188, 226, 252, .30) 64%, rgba(68, 134, 194, .32) 100%);
}
#bf-panel .bf-stage img {
  width: 86px; height: 86px; object-fit: contain; display: block;
  transform: translateY(4px);
  filter: drop-shadow(0 3px 6px rgba(10, 26, 54, .34));
  pointer-events: none;
}
#bf-panel .bf-card.empty .bf-stage img {
  opacity: .72; filter: saturate(.85) drop-shadow(0 2px 5px rgba(10, 26, 54, .24));
}
#bf-panel .bf-me {
  position: absolute; top: 5px; right: 5px;
  padding: 1px 6px; border-radius: 999px;
  font-size: 9.5px; font-weight: 800; color: #fff;
  background: #ff7a14; box-shadow: 0 2px 5px rgba(0, 0, 0, .28);
}
#bf-panel .bf-boss-tag {
  position: absolute; bottom: 3px; left: 50%; transform: translateX(-50%);
  padding: 1px 6px; border-radius: 999px; white-space: nowrap;
  font-size: 9px; font-weight: 700; color: #fff;
  background: rgba(14, 28, 56, .74); border: 1px solid rgba(255, 255, 255, .2);
}
#bf-panel .bf-name {
  padding: 5px 6px; font-size: 12px; font-weight: 800; color: #fff;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  background: rgba(8, 15, 32, .72);
}
#bf-panel .bf-card.empty .bf-name { color: rgba(215, 232, 255, .78); font-weight: 600; font-size: 11px; }
#bf-panel .bf-tip {
  margin-top: 7px; font-size: 12px; line-height: 1.4; color: rgba(226, 238, 255, .86);
}
#bf-panel .bf-guest {
  display: inline-block; margin-top: 3px; padding: 1px 8px; border-radius: 999px;
  font-size: 10.5px; color: #ffd98a; background: rgba(255, 196, 66, .14);
}
#bf-panel .bf-acts {
  display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 7px;
  margin-top: 8px;
}
#bf-panel .bf-btn {
  padding: 8px 15px; border: 0; border-radius: 999px;
  font: 800 13.5px var(--font-ui, 'Pretendard Variable', system-ui, sans-serif);
  cursor: pointer; transition: transform .12s ease, filter .12s ease;
}
#bf-panel .bf-btn:active:not(:disabled) { transform: translateY(1px) scale(.98); }
#bf-panel .bf-btn:disabled { cursor: default; opacity: .72; }
#bf-panel .bf-btn.go {
  background: linear-gradient(180deg, #ffad33, #ff7b14); color: #fff;
  box-shadow: 0 3px 0 #b84c00, 0 6px 16px rgba(255, 136, 28, .42);
  padding: 8px 20px;
}
#bf-panel .bf-btn.go.glow { animation: bfGlow 1.7s ease-in-out infinite; }
#bf-panel .bf-btn.go:disabled {
  background: rgba(255, 165, 76, .2); color: rgba(255, 230, 196, .88);
  box-shadow: inset 0 0 0 1px rgba(255, 196, 122, .34);
}
#bf-panel .bf-btn.off {
  background: rgba(255, 255, 255, .12); color: rgba(236, 244, 255, .92);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .22);
}
#bf-panel .bf-wait {
  padding: 7px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 700;
  color: #ffe394; background: rgba(255, 206, 74, .14);
  border: 1px solid rgba(255, 210, 76, .34);
}
@keyframes bfGlow {
  0%, 100% { box-shadow: 0 3px 0 #b84c00, 0 0 12px rgba(255, 178, 56, .42); }
  50% { box-shadow: 0 3px 0 #b84c00, 0 0 22px rgba(255, 210, 86, .82); }
}
@keyframes bfPulse {
  0%, 100% { opacity: .68; }
  50% { opacity: 1; }
}
@media (max-width: 480px) {
  #bf-panel .bf-body { padding: 8px 9px 9px; }
  #bf-panel .bf-stage { height: 68px; }
  #bf-panel .bf-stage img { width: 72px; height: 72px; }
  #bf-panel .bf-title { font-size: 16px; }
  #bf-panel .bf-btn { padding: 7px 13px; font-size: 12.5px; }
}
`;
  document.head.appendChild(st);
}
function ensurePanel() {
  if (panel) return panel;
  panel = document.createElement('div');
  panel.id = 'bf-panel';
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'go') depart();
    if (b.dataset.k === 'off') { playUI('click'); leaveBoat('⬇️ 배에서 내렸어요'); }
  });
  document.body.appendChild(panel);
  return panel;
}
let panelKey = '';
function drawPanel(list) {
  const on = me.s != null && !me.o;
  if (!on) { if (panel) panel.style.display = 'none'; panelKey = ''; return; }
  const p = ensurePanel(), cap = captain(list), amCap = cap?.me, n = list.length;
  const key = JSON.stringify([list.map((c) => [c.nick, c.s, c.me, lookKey(c.look)]), amCap, !!account.loggedIn]);
  p.style.display = '';
  if (key === panelKey) return;
  panelKey = key;
  const statCls = n >= 3 ? 'full' : n >= 2 ? 'ready' : '';
  const statTxt = n >= 3 ? '3/3 · 전원 탑승!' : n >= 2 ? '2/3 · 출항 가능!' : '1/3 · 1명 더';
  const card = (s) => {
    const c = list.find((x) => x.s === s);
    if (c) {
      const isCap = c === cap;
      const src = crewPortrait(c.look, null);
      return `<div class="bf-card ${isCap ? 'cap' : 'crew'}">`
        + `<div class="bf-role">${isCap ? '👑 선장' : '⚓ 선원'}</div>`
        + `<div class="bf-stage">${src ? `<img src="${src}" alt="" />` : '<span style="font-size:34px;margin-bottom:14px">🧑</span>'}${c.me ? '<span class="bf-me">나</span>' : ''}</div>`
        + `<div class="bf-name">${esc(c.nick)}</div>`
        + `</div>`;
    }
    const seek = false;
    const bossSrc = crewPortrait(null, s === 0 ? 'a' : 'c');
    const tag = seek ? '랜덤 매칭 중' : n >= 2 ? '출항 시 합류' : '';
    return `<div class="bf-card empty${seek ? ' seek' : ''}">`
      + `<div class="bf-role">${seek ? '🔍 찾는 중…' : '🍣 빈자리'}</div>`
      + `<div class="bf-stage">${bossSrc ? `<img src="${bossSrc}" alt="" />` : '<span style="font-size:30px;opacity:.6;margin-bottom:14px">🍣</span>'}${tag ? `<span class="bf-boss-tag">${tag}</span>` : ''}</div>`
      + `<div class="bf-name">${seek ? '선원 기다리는 중' : n >= 2 ? '🍣 횟집 사장님' : '친구 탑승 대기'}</div>`
      + `</div>`;
  };
  const tip = amCap
    ? (n < 2 ? '2명 이상 모이면 출항! 친구를 부르거나 ⚡ 빠른 매치로 선원을 모아 보세요' : '지금 바로 출항할 수 있어요 · 빈자리는 횟집 사장님이 함께해요')
    : `선장(👑 ${esc(cap?.nick || '선장')})이 출항 버튼을 누르면 다 같이 떠나요`;
  const acts = amCap
    ? `<button type="button" class="bf-btn go${n >= 2 ? ' glow' : ''}" data-k="go" ${n < 2 ? 'disabled' : ''}>${n >= 2 ? '⛵ 지금 출항!' : '⛵ 출항 (1명 더)'}</button>`
      + `<button type="button" class="bf-btn off" data-k="off">⬇️ 내리기</button>`
    : `<span class="bf-wait">🎬 출항 대기 중…</span>`
      + `<button type="button" class="bf-btn off" data-k="off">⬇️ 내리기</button>`;
  p.innerHTML = `<div class="bf-perf"></div><div class="bf-body">`
    + `<div class="bf-head">`
      + `<div><div class="bf-eyebrow">🎬 CASTING · 선원 탑승</div><div class="bf-title">🐋 다 같이 대어잡이</div></div>`
      + `<div class="bf-stat ${statCls}">${statTxt}</div>`
    + `</div>`
    + `<div class="bf-cards">${[0, 1, 2].map(card).join('')}</div>`
    + `<div class="bf-tip">${tip}${account.loggedIn ? '' : '<div><span class="bf-guest">손님은 업적을 못 받아요</span></div>'}</div>`
    + `<div class="bf-acts">${acts}</div>`
    + `</div><div class="bf-perf"></div>`;
}

// ── ⛵ 출항: 선장 → 광장 소식 (방 코드 + 선원 id) → 선원마다 launch
function depart() {
  const list = crew(), cap = captain(list);
  if (!cap?.me || list.length < 2 || me.o) return;
  playUI('click');
  const m = { k: 'bf', a: 'go', c: makeCode(), crew: list.map((c) => c.id) }; // 맨 앞 = 선장
  plazaApi.send?.(m);
  outCrew = m.crew;
  launch(m.c, true, list.length);
}
const idList = (a) => (Array.isArray(a) && a.length >= 1 && a.length <= 3 && a.every((x) => typeof x === 'string' && x && x.length <= 16) ? a : null);
function onMsg(m, p) {
  if (m.a === 'out' || m.a === 'home') return onTrip(m, p);
  if (m.a !== 'go' || typeof m.c !== 'string' || !CODE_RE.test(m.c) || !Array.isArray(m.crew)) return;
  if (me.s == null || me.o || !m.crew.includes(plazaApi.myId?.())) return;
  if (!p?.bf || m.crew[0] !== m.id) return; // 선장(먼저 탄 사람 = 선원 목록 맨 앞)이 보낸 것만
  outCrew = m.crew.slice(0, 3);
  launch(m.c, false, m.crew.length);
}
// ③ 다른 사람 화면: 배가 나감 / 들어옴 (탄 선원은 자기 덮개 장면으로 따로 봄)
function onTrip(m, p) {
  const ids = idList(m.crew), my = plazaApi.myId?.(), key = typeof m.c === 'string' && CODE_RE.test(m.c) ? m.c : p?.bf?.c;
  if (!ids || !ids.includes(m.id) || !p?.bf || ids.includes(my) || !key || (me.o && key === me.c)) return;
  const tr = boatTrip(key);
  if (m.a === 'out') {
    if (tr && !tr.quick) return; // (상태가 먼저 와서 배를 바로 바다로 보냈으면 다시 떠나는 모습으로)
    const left = Math.max(1, Math.min(30, +m.left || 6));
    boatGo(key, 'out', null, { len: Math.max(left + 3, 9) });
    riders.set(key, { kind: 'out', ids });
    return;
  }
  if (tr?.kind === 'home' || boatDocked(key)) return; // 같은 소식이 두 번
  const fish = BIG_FISH.find((f) => f.id === m.fish) || null;
  const cm = fish && Number.isInteger(m.cm) && m.cm > 0 && m.cm < 100000 ? m.cm : null;
  boatGo(key, 'home', fish?.id || null, { cm }); // 바다 끝부터 천천히 들어와 부두 옆 칸에 돌아 묶임 (물고기는 세로 거치)
  riders.set(key, { kind: 'home', ids });
  const ppl = plazaApi.people?.(), names = ids.map((id) => ppl?.get(id)?.nick).filter(Boolean);
  const who = names.length > 1 ? `${names.join('·')} 팀이` : `${names[0] || '선원'}님이`;
  const t = fish ? `🐋 ${who} ${fish.title}${cm ? ` ${cm}cm` : ''}를 들고 돌아왔어요!` : `🐋 ${who} 빈 배로 돌아왔어요`;
  logNews(t);
  hud.toast(t, 3200);
}

// ── 🔁 광장 배에서 다시 타기 (2단계, bigfish.md 8-5): 출항 때 배 코드·내 id·자리 기억 → 광장 새로고침·창 닫음 뒤 '다시 타기' 창
const VOYAGE_MAX = 10 * 60 * 1000;
const VOYAGE_ACCT = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('acct') : '';
const plazaVoyage = {
  KEY: 'bf-plaza-voyage' + (VOYAGE_ACCT ? '-' + VOYAGE_ACCT : ''),
  // 탭(sessionStorage, 새로고침에도 남음) + 컴퓨터(localStorage, 창 닫아도 남음) 두 곳에 — 같은 브라우저 탭끼리 시험할 때 탭마다 제 것을 먼저
  save(v) { const s = JSON.stringify(v); for (const st of [sessionStorage, localStorage]) try { st.setItem(this.KEY, s); } catch { /* 안 됨 */ } },
  load() { for (const st of [sessionStorage, localStorage]) try { const v = JSON.parse(st.getItem(this.KEY) || 'null'); if (v) return v; } catch { /* 안 됨 */ } return null; },
  clear() { for (const st of [sessionStorage, localStorage]) try { st.removeItem(this.KEY); } catch { /* 안 됨 */ } },
};
let curVoyage = null, rejoining = false, rejoinInfo = null, rejoinPop = null, rejoinChecked = false;
setInterval(() => { if (cover && me.o === 2 && curVoyage) plazaVoyage.save({ ...curVoyage, d: me.d || curVoyage.d, t: Date.now() }); }, 5000);
function seaCrew() {
  const my = plazaApi.myId?.(), out = [];
  if (me.o === 1 || me.o === 2) out.push({ id: my, t: me.t });
  for (const [id, q] of plazaApi.people?.() || []) if (id !== my && (q.bf?.o === 1 || q.bf?.o === 2) && q.bf.c === me.c) out.push({ id, t: q.bf.t });
  out.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
  return out.slice(0, 3).map((x) => x.id);
}
function closeRejoinPop() { if (rejoinPop) { rejoinPop.remove(); rejoinPop = null; } }
function showRejoinPop(v) {
  closeRejoinPop();
  rejoinPop = document.createElement('div');
  rejoinPop.id = 'bf-rejoin';
  rejoinPop.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,16,32,.42);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)';
  rejoinPop.innerHTML = `<div style="width:min(380px,calc(100vw - 32px));padding:22px 20px 18px;border-radius:24px;color:#fff;text-align:center;background:rgba(15,25,50,.88);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22),0 18px 40px rgba(0,0,0,.38);font-family:var(--font-ui,'Pretendard Variable',system-ui,sans-serif)">`
    + `<h3 style="margin:0 0 8px;font:700 22px var(--font-ui,'Pretendard Variable',system-ui,sans-serif)">🐋 진행 중인 배가 있어요</h3>`
    + `<p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:rgba(255,255,255,.82)">아직 바다에 있으면 <b>다음 막부터</b> 다시 같이 해요<br><small style="opacity:.76">(그동안은 횟집 사장님이 대신 낚고 있어요)</small></p>`
    + `<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">`
    + `<button type="button" data-k="go" style="padding:11px 24px;border:0;border-radius:999px;font:700 16px var(--font-ui,'Pretendard Variable',system-ui,sans-serif);color:#fff;background:#FF8A1F;box-shadow:0 4px 0 #c45f0a;cursor:pointer">⛵ 다시 타기</button>`
    + `<button type="button" data-k="no" style="padding:11px 20px;border:0;border-radius:999px;font:700 15px var(--font-ui,'Pretendard Variable',system-ui,sans-serif);color:#fff;background:rgba(255,255,255,.16);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);cursor:pointer">안 탈래요</button>`
    + `</div></div>`;
  rejoinPop.addEventListener('pointerdown', (e) => e.stopPropagation());
  rejoinPop.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'no') { playUI('click'); plazaVoyage.clear(); closeRejoinPop(); return; }
    if (b.dataset.k === 'go') {
      if (plazaApi.busy?.()) return hud.toast('경기 중에는 배에 탈 수 없어요', 2000);
      playUI('click');
      closeRejoinPop();
      launchRejoin(v);
    }
  });
  document.body.appendChild(rejoinPop);
}
function applyRejoinBoat() {
  if (!rejoinInfo || me.o === 2) return;
  me.s = [0, 1, 2].includes(rejoinInfo.seat) ? rejoinInfo.seat : 1;
  me.t = rejoinInfo.t0 || rejoinInfo.d || srvNow();
  me.o = 2;
  me.d = rejoinInfo.d || srvNow();
  me.c = rejoinInfo.code || me.c;
  plazaApi.sendInfo?.();
  drawSign(null);
  if (!hasBoat(me.c)) boatGo(me.c, 'out', null, { quick: true });
}
function mountCover(src) {
  plazaApi.view?.setInput?.(false); // 장면 동안 광장 클릭 막기
  cover = document.createElement('div');
  cover.id = 'bf-cover';
  cover.style.cssText = 'position:fixed;inset:0;z-index:200;background:#0b1020;opacity:0;pointer-events:none;transition:opacity .5s';
  frameEl = document.createElement('iframe');
  frameEl.src = src;
  frameEl.title = '다 같이 대어잡이';
  frameEl.allow = 'autoplay; fullscreen';
  frameEl.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#0b1020';
  cover.appendChild(frameEl);
  white = document.createElement('div');
  white.style.cssText = 'position:fixed;inset:0;z-index:201;background:#fff;opacity:0;pointer-events:none;transition:opacity .7s';
  document.body.append(cover, white);
  syncAboard();
  launchT = performance.now();
  const giveUp = (msg) => { curVoyage = null; plazaVoyage.clear(); if (!rejoining) boatReset(me.c); closeCover(msg); }; // 'abort'와 같은 길
  unguard = guardFrame(frameEl, cover, { label: '🐋 대어잡이를 불러오는 중…', marker: '#hud', onBack: () => giveUp('🏠 선착장으로 돌아왔어요'), onFail: () => giveUp('🐋 대어잡이를 열지 못했어요 · 잠시 뒤 다시 타 주세요') });
}

// ── 덮개 (09시와 같은 방식, games/commute/plazaCommute.js): 처음엔 투명 — 광장 장면이 끝나면 하얗게 번지며 보임
function launch(code, host, n) {
  if (cover) return;
  closeRejoinPop(); drawSign(null);
  amHost = host; me.auto = null; rejoining = false; rejoinInfo = null;
  me.o = 1; me.d = 0; me.c = code; plazaApi.sendInfo?.();
  drawPanel([]);
  hud.toast('⛵ 출항 준비! 선원들이 자리를 잡아요', 2200);
  const q = new URLSearchParams({ plaza: '1', room: code, host: host ? '1' : '0', n: String(n), nick: myNick() });
  mountCover('/bigfish.html?' + withUi(q));
  scene = 'wait';
  block(true, 'wait');
}
// 🔍 광장 주소의 ?ui= (화면 크기 비교)를 대어잡이 화면에도 넘김
const withUi = (q) => { const u = new URLSearchParams(location.search).get('ui'); if (u) q.set('ui', u); return q; };
function launchRejoin(v) {
  if (cover) return;
  closeRejoinPop(); drawSign(null);
  amHost = false; me.auto = null; rejoining = true; rejoinInfo = v; me.c = v.code;
  drawPanel([]);
  const q = new URLSearchParams({ plaza: '1', room: v.code, rejoin: v.id, nick: myNick() || v.nick || '선원' });
  mountCover('/bigfish.html?' + withUi(q));
  scene = 'rejoin';
  showGame(true);
  block(false);
}
function showGame(on) {
  if (!cover) return;
  cover.style.opacity = on ? '1' : '0';
  cover.style.pointerEvents = on ? 'auto' : 'none';
  document.body.classList.toggle('cover-on', on); // main.js: 덮개가 보이는 동안 광장 3D는 쉼
  document.body.classList.toggle('bf-on', on); // 🔀 랜덤 매칭 알약은 숨김 (09시와 달리 대어잡이 도중엔 기다리지 않음 — ④에서 다시)
  if (on) { try { frameEl.contentWindow.focus(); } catch { /* 안 됨 */ } }
}
const flash = (on) => { if (white) white.style.opacity = on ? '1' : '0'; };
// 12/13 버그: 창 크기를 바꾸면(최대화 단추·창 제목줄) 키보드가 광장 쪽으로 돌아와 스페이스가 대어잡이에 안 갔음 → 덮개가 보이면 다시 대어잡이로
const refocusGame = () => { if (cover && cover.style.opacity === '1') { try { frameEl.contentWindow.focus(); } catch { /* 안 됨 */ } } };
addEventListener('resize', refocusGame);
addEventListener('focus', refocusGame);
addEventListener('keydown', (e) => { if (e.code === 'Space' && cover && cover.style.opacity === '1' && document.activeElement !== frameEl) { e.preventDefault(); refocusGame(); } });

// ── 🎬 탄 사람 카메라 (B안, 사용자 확정 12/7 — 전엔 카메라가 부두에 남아 배가 화면 밖으로 사라졌음)
//  출항: ① 배 뒤를 따라감(선원들 손 흔듦) → ② 서쪽 등대 옆에 선 카메라 앞을 배가 지나감 → ③ 높이 뒤에서 수평선으로 멀어짐 → 하얗게
//  귀항: ① 앞바다에서 배가 카메라 쪽으로 다가옴 → ② 부두에 붙을 때 바다 쪽 옆에서 봄 → 하얗게(기념사진)
//  좌표는 광장 바닥(root) 기준 → root.localToWorld. 컷마다 바로 바뀌고, 컷 안에서는 부드럽게 따라감
const CAM_OUT = [0.36, 0.7]; // 출항 컷이 바뀌는 때 (출항 장면 길이의 몫)
const camS = { on: false, cut: '', pos: new THREE.Vector3(), look: new THREE.Vector3(), t: 0 };
const cv = new THREE.Vector3(), lv = new THREE.Vector3();
function shotOf(now) {
  const b = boatOf(me.c); if (!b || (!b.visible && scene !== 'home')) return null;
  const p = b.position, yaw = b.rotation.y, fx = Math.cos(yaw), fz = -Math.sin(yaw); // 뱃머리 쪽 (배 앞 = +x)
  if (scene === 'out') {
    const k = (now - sceneT) / 1000 / Math.max(1, sceneLeft);
    if (k < CAM_OUT[0]) return { cut: 'o1', pos: [p.x - fx * 12, p.y + 5.2, p.z - fz * 12], look: [p.x + fx * 6, p.y + 1.2, p.z + fz * 6], follow: 4 };
    if (k < CAM_OUT[1]) return { cut: 'o2', pos: [4, SEA_Y + 3.4, 64.5], look: [p.x, p.y + 1.4, p.z], follow: 3, fix: true }; // 서쪽 등대(-4, 58.7) 옆 물 위 (등대가 화면 오른쪽에)
    return { cut: 'o3', pos: [p.x - fx * 20, p.y + 9 + (k - CAM_OUT[1]) * 8, p.z - fz * 20], look: [p.x + fx * 14, p.y, p.z + fz * 14], follow: 2 };
  }
  if (scene === 'home') {
    const tr = boatTrip(me.c), docking = !tr || tr.kind !== 'home' || performance.now() / 1000 - tr.t0 >= tr.len;
    if (!docking) return { cut: 'h1', pos: [-40, SEA_Y + 4.2, 69.5], look: [p.x, p.y + 1.6, p.z], follow: 3, fix: true }; // 배가 이쪽으로 다가옴
    const bx = berthOf(me.c).x;
    return { cut: 'h2', pos: [bx - 15, SEA_Y + 4.4, BF_BOAT.z - 4], look: [bx + 1, SEA_Y + 1.6, BF_BOAT.z], follow: 2, fix: true }; // 바다 쪽 옆 (부두·부두 배가 배 뒤로 보임)
  }
  return null;
}
function boatCam(now, dt) {
  const v = plazaApi.view, sh = cover && cover.style.opacity !== '1' ? shotOf(now) : null;
  if (!sh) { if (camS.on) camOff(); return; }
  const root = v.root, cam = world.camera;
  if (!camS.on) { camS.on = true; v.setCamOff(true); camS.fov = cam.fov; }
  cv.set(...sh.pos); lv.set(...sh.look);
  if (sh.cut !== camS.cut) { // 새 컷: 바로
    camS.cut = sh.cut; camS.pos.copy(cv); camS.look.copy(lv);
    if (sh.cut === 'o1' || sh.cut === 'h2') for (const id of (sh.cut === 'h2' ? seaCrew() : outCrew)) v.emote?.(id, 'hello'); // 👋 선원들 손 흔들기 (귀항 때도 정상 복귀 + 물고기 세로 거치!)
    const { names, cap } = crewNames();
    if (sh.cut === 'o1') filmCredit('주 연', names.join(' · '));
    else if (sh.cut === 'o2') filmCredit('선 장', cap);
    else if (sh.cut === 'o3') filmCredit('', '🐋 다 같이 대어잡이', true);
    else if (sh.cut === 'h1' || sh.cut === 'h2') filmCredit('', homeFish ? '그리고… 전설은 돌아왔다' : '…빈 배로 돌아왔다', false, true);
  } else {
    const k = 1 - Math.exp(-dt * sh.follow);
    if (!sh.fix) camS.pos.lerp(cv, k); else camS.pos.copy(cv);
    camS.look.lerp(lv, Math.min(1, k * 1.6));
  }
  cam.position.copy(camS.pos); root.localToWorld(cam.position);
  if (Math.abs(cam.fov - 50) > 0.01) { cam.fov = 50; cam.updateProjectionMatrix(); }
  cam.lookAt(root.localToWorld(lv.copy(camS.look)));
}
function camOff() {
  const v = plazaApi.view, cam = world.camera;
  camS.on = false; camS.cut = '';
  filmCredit(null);
  v.setCamOff(false);
  v.blendFrom(cam.position.clone(), root2w(camS.look), cam.fov, 0.8);
}
const root2w = (p) => plazaApi.view.root.localToWorld(p.clone());
function closeCover(msg) {
  if (!cover) return;
  const c = cover, w = white, wasOut = me.o !== 0 || !rejoining;
  unguard?.(); unguard = null;
  cover = white = frameEl = null; scene = null; homeFish = null;
  rejoining = false; rejoinInfo = null; curVoyage = null;
  document.body.classList.remove('cover-on', 'bf-on');
  c.style.opacity = '0'; w.style.opacity = '0'; filmBars(false);
  for (const [, f] of plazaApi.view?.figs || []) if (f.c.group.scale.y !== 1) f.c.group.scale.set(1, 1, 1);
  setTimeout(() => { c.remove(); w.remove(); }, 600);
  plazaApi.view?.setInput?.(true);
  block(false);
  // 💰 대어잡이 코인·업적 코인은 덮개(iframe) 안에서 받음 → 광장 위 코인 숫자 다시 불러오기 (supabase/105)
  if (account.loggedIn) {
    refreshMe().then((ok) => ok && import('../../ui/login.js').then((l) => l.renderMe())).catch(() => {});
    import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
  }
  me.s = null; me.o = 0; me.d = 0; me.c = null; me.auto = null; amHost = false; outCrew = [];
  syncAboard();
  if (wasOut) plazaApi.walkTo?.(DOCK_AT); // 배 옆 부두에 섬 (다시 타기 실패로 바로 닫힌 경우는 원래 자리에)
  plazaApi.sendInfo?.();
  if (msg) hud.toast(msg, 2600);
}
// 덮개 안 대어잡이 → { smash: 'bf', ev, ... }
//  ev 'scene': s = 'out'(출항 장면, left초 뒤 끝) · 'home'(귀항 장면, fish = 물고기 id | null) · null(대어잡이 화면)
//  ev 'voyage': 배 코드·내 id 기억(다시 타기) · ev 'rejoined': 선장이 다시 타기 받아 줌 · ev 'done': 판 끝(기억 지움)
//  ev 'back' = 결과 창 '🏠 광장으로' · ev 'abort' = 사람이 모자라 출항 못 함 / 다시 타기 실패
addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.smash !== 'bf' || !cover || e.source !== frameEl?.contentWindow) return;
  onFrame(e.data);
});
function onFrame(d) {
  if (d.ev === 'rejoined') { applyRejoinBoat(); return; }
  if (d.ev === 'voyage') {
    if (rejoining) applyRejoinBoat();
    if (d.code && d.id) { curVoyage = { code: d.code, id: d.id, seat: me.s ?? 1, nick: myNick(), d: me.d || srvNow(), t0: me.t || srvNow(), t: Date.now() }; plazaVoyage.save(curVoyage); }
    return;
  }
  if (d.ev === 'done') { curVoyage = null; plazaVoyage.clear(); return; }
  if (d.ev === 'abort') {
    curVoyage = null; plazaVoyage.clear();
    if (!rejoining) boatReset(me.c);
    return closeCover(d.why || '⛵ 선원이 모이지 않아 출항을 못 했어요');
  }
  if (d.ev === 'back') { curVoyage = null; plazaVoyage.clear(); return closeCover('🏠 선착장으로 돌아왔어요'); }
  if (d.ev !== 'scene' || d.s === scene) return;
  const prev = scene; scene = d.s; sceneT = performance.now();
  if (d.s === 'out' || d.s === 'home') block(true, d.s); else block(false);
  const left = Math.max(1, Math.min(30, +d.left || 6)); sceneLeft = left;
  if (prev === 'home' && me.o === 2) { me.o = 3; plazaApi.sendInfo?.(); } // 배가 부두에 묶임 → 다른 사람 화면에선 부두에 섬
  const ratio = [0, 16, 21].includes(d.bar) ? d.bar : 21;
  if (d.s === 'out' || d.s === 'home') filmBars(true, ratio);
  if (d.s === 'out') { // 광장에서 배가 떠남 → 끝나기 조금 전에 하얗게
    homeFish = null;
    showGame(false);
    if (amHost) plazaApi.send?.({ k: 'bf', a: 'out', c: me.c, crew: outCrew, left: Math.round(left * 10) / 10 }); // ③ 다른 사람 화면에도 배가 떠남 (상태보다 먼저)
    if (me.o === 1) { me.o = 2; me.d = srvNow(); plazaApi.sendInfo?.(); }
    boatGo(me.c, 'out', null, { len: Math.max(left + 3, 9), near: true });
    setTimeout(() => scene === 'out' && flash(true), (left - 1.1) * 1000);
  } else if (d.s === 'home') { // 하얗게 → 광장(배가 들어옴) → 하얗게 → 기념사진
    curVoyage = null; plazaVoyage.clear();
    flash(true);
    const fish = BIG_FISH.some((f) => f.id === d.fish) ? d.fish : null;
    homeFish = fish;
    // ③ 다른 사람 화면에도 배가 들어옴 — 지금 바다에 있는 선원 중 맨 앞 한 명만 알림 (새로고침해 다시 탄 선원 포함)
    const live = seaCrew();
    const cm = fish && Number.isInteger(d.cm) ? d.cm : null;
    if (live[0] === plazaApi.myId?.()) plazaApi.send?.({ k: 'bf', a: 'home', c: me.c, crew: live, fish, cm });
    setTimeout(() => {
      if (scene !== 'home') return;
      showGame(false); flash(false);
      boatGo(me.c, 'home', fish, { u0: 0.42, len: Math.max(4, left - 4 - 0.8 - 1.2), near: true, cm }); // 항구 앞바다부터 · 끝에 4초 돌아 묶임 (plazaBoat SPIN)
      setTimeout(() => scene === 'home' && flash(true), (left - 0.8 - 1.1) * 1000);
    }, 800);
  } else { // 대어잡이 화면 (막·투표·사진·결과)
    homeFish = null;
    if (prev === 'wait') flash(true);
    setTimeout(() => { if (scene === d.s) { showGame(true); flash(false); filmBars(false); } }, prev === 'out' || prev === 'home' || prev === 'wait' ? 500 : 0);
  }
}

// ── 매 프레임: 배 위 사람 캐릭터를 배 자리에 (배가 움직이면 같이) · 내가 걸어가면 내림 · 창
let camLast = 0;
function frame(now, p, walking) {
  if (!rejoinChecked) {
    rejoinChecked = true;
    const v = !cover && me.s == null && plazaVoyage.load();
    if (v && v.code && v.id && Date.now() - v.t < VOYAGE_MAX) showRejoinPop(v);
    else if (v) plazaVoyage.clear();
  }
  if (rejoinPop && !cover) rejoinPop.style.display = 'flex';
  { const t = performance.now(), dt = camLast ? Math.min(0.1, (t - camLast) / 1000) : 0; camLast = t; boatCam(t, dt); }
  if (me.s != null && !me.o && walking) leaveBoat('⬇️ 배에서 내렸어요');
  if (me.s != null && !me.o && plazaApi.busy?.()) leaveBoat();
  const list = crew();
  // 자리가 겹쳤는데 내가 늦게 탔으면 빈자리로 · 없으면 내림
  if (me.s != null && !me.o && !list.some((c) => c.me)) {
    const taken = new Set(list.map((c) => c.s)), s = SEAT_ORDER.find((x) => !taken.has(x));
    if (s == null) leaveBoat('🐋 배가 꽉 찼어요 (3명)'); else { me.s = s; plazaApi.sendInfo?.(); }
  }
  syncAboard();
  drawPanel(list);
  autoDepart(list);
  const figs = plazaApi.view?.figs; if (!figs) return;
  const my = plazaApi.myId?.();
  const put = (id, s, key = null) => {
    const f = figs.get(id); if (!f) return;
    const at = seatAt(s, key);
    if (!at) { if (key) f.c.group.visible = false; return; } // 그 팀 배가 아직 없음 (늦게 들어옴 — 곧 바다에)
    f.c.group.position.set(at.x, at.y, at.z);
    f.c.group.rotation.y = f.yaw = at.yaw;
    f.c.group.visible = at.shown;
    if (f.c.group.scale.y !== 1) f.c.group.scale.set(1, 1, 1);
  };
  for (const c of list) put(c.id, c.s);
  const ppl = plazaApi.people?.() || new Map();
  if (me.o && me.s != null) { // 나간 동안(광장 출항·귀항 장면): 나와 같이 나간 선원은 우리 배와 같이 (떠나기 전엔 부두 배)
    const key = hasBoat(me.c) ? me.c : null;
    put(my, me.s, key);
    for (const [id, q] of ppl) if (id !== my && (q.bf?.o === 1 || q.bf?.o === 2) && q.bf.c === me.c) put(id, q.bf.s, key);
  }
  others(ppl, figs, put, list.length);
  // 출항 소식을 받고도 대어잡이가 너무 오래 시작 안 하면 (덮개 안이 멈춤) 접기
  if (cover && scene === 'wait' && now && performance.now() - launchT > 25000) { boatReset(me.c); closeCover('⛵ 출항을 못 했어요 (연결 확인)'); }
}

// ── ⚡ 빠른 매치로 온 선원이 모두 타면 선장이 저절로 출항 (12초 안에 다 안 오면 2명 이상이면 출항, 혼자면 내림)
function autoDepart(list) {
  if (me.s == null || me.o || cover) return;
  const cap = captain(list);
  if (!cap?.me) return;
  if (!me.auto) return;
  const all = me.auto.ids.every((id) => list.some((c) => c.id === id));
  if (all && list.length >= 2) { depart(); return; }
  if (performance.now() - me.auto.t0 < AUTO_WAIT) return;
  if (list.length >= 2) depart();
  else leaveBoat('⚡ 선원이 오지 않아서 배에서 내렸어요 · 다시 빠른 매치를 눌러 주세요');
}
// ⚡ 빠른 매치·이동이 부르는 것 (ui/quickMatch.js·ui/randomMatch.js crewAd)
function rmBoat() {
  const list = crew(), cap = captain(list), seats = [null, null, null];
  for (const c of list) seats[c.s] = c.id;
  return { open: dockReady() && !anyWait() && seaCount() < MAX_SEA && !me.o && !cover, seats, n: list.length, capId: cap?.id || null, me: me.s != null, cap: !!cap?.me };
}
function rmPlace(r, ids) {
  if (me.s != null && !me.o) return true;
  if (cover) return false;
  const old = { ...me };
  me.s = r.s; me.t = r.at; me.o = 0; me.d = 0; // 자리 먼저 (순간이동 때 보내는 상태에 배 자리가 실리게 — 다른 PC의 이동 전 확인)
  me.auto = { ids: Array.isArray(ids) ? ids.slice(0, 3) : [], t0: performance.now() };
  if (!plazaApi.jump?.(DOCK_AT, '⚡ 빠른 매치로 대어잡이 배에 탔어요')) { Object.assign(me, old); return false; }
  syncAboard();
  return true;
}

// ③ 다른 팀 (내 화면): 출항 준비 = 부두 배 자리 · 바다 = 그 팀 배 자리(배가 멀리 가면 안 보임) · 돌아옴 = 부두에 나란히 · 오가는 배엔 그 선원들
//  🚤 팀(방 코드)마다 배 한 척 — 늦게 들어온 사람: 바다 선원이 있는데 배가 없으면 3초 뒤 바다로 · 선원이 다 사라진 배는 5초 뒤 치움
const seaSince = new Map(), emptySince = new Map();
function others(ppl, figs, put, aboardN = 0) {
  const my = plazaApi.myId?.(), mine = me.o ? me.c : null, t = performance.now();
  for (const [key, r] of riders) { const tr = boatTrip(key); if (!(tr && tr.kind === r.kind && !tr.done)) riders.delete(key); }
  const tm = new Map(); // 방 코드 → 남은 사람 수 (우리 팀 포함 — 배 치우기용)
  if (mine) tm.set(mine, { n: 1, sea: 0 });
  for (const [id, q] of ppl) {
    const b = q.bf, o = b?.o;
    if (!o || id === my) continue;
    if (b.c) { const x = tm.get(b.c) || { n: 0, sea: 0 }; x.n++; if (o === 2) x.sea++; tm.set(b.c, x); }
    if (mine && b.c === mine) continue; // 우리 팀은 frame에서
    if (o === 1) put(id, b.s); // 출항 준비: 부두 배 위
    else if (o === 2) put(id, b.s, b.c && hasBoat(b.c) ? b.c : '-'); // 바다: 그 팀 배 (아직 없으면 숨김)
    else { const f = figs.get(id); if (f) { f.c.group.visible = true; f.c.group.position.x = DOCK_AT[0] + 0.5; f.c.group.position.z = BF_BOAT.z + (b.s - 1) * 0.95; } } // 돌아옴: 부두에 나란히
  }
  for (const [key, r] of riders) for (const id of r.ids) { const q = ppl.get(id); if (q?.bf) put(id, q.bf.s, key); } // 벌써 광장으로 내린 사람은 빼고
  // 늦게 들어온 사람: 바다 선원이 있는 팀인데 배가 없으면 → 3초 기다려도 '나감' 소식이 없으면 그 배를 바로 바다로
  for (const [key, x] of tm) {
    if (key === mine || !x.sea || hasBoat(key) || cover) { seaSince.delete(key); continue; }
    if (!seaSince.has(key)) seaSince.set(key, t);
    else if (t - seaSince.get(key) > 3000) { seaSince.delete(key); boatGo(key, 'out', null, { quick: true }); }
  }
  // 선원이 다 사라진 배(창 닫음·결과 보고 광장으로)는 5초 뒤 치움 — 돌아와 묶였으면 스르륵 사라짐, 바다 끝이면 바로
  for (const key of tripKeys()) {
    const tr = boatTrip(key);
    if ((tm.get(key)?.n || 0) > 0 || (tr && !tr.done) || riders.has(key)) { emptySince.delete(key); continue; }
    if (!emptySince.has(key)) emptySince.set(key, t);
    else if (t - emptySince.get(key) > 5000) { emptySince.delete(key); boatRemove(key); }
  }
  const tl = [...teams().values()];
  drawSign(cover || me.o ? null : { sea: tl.filter((x) => x.sea), wait: tl.reduce((a, x) => a + x.wait, 0), n: aboardN, ready: dockReady() }); // 내 출항·귀항 장면엔 판 숨김
}

// 🪧 배 위 인포 판 (탁구대 위 판과 같은 모양·겨울 색, plazaSigns.js — 12/13 사용자 요청). 상태마다 글자·테두리 색:
//  빈 배 = 초록 · 타는 중·출항 준비·새 배 들어오는 중 = 노랑 · 바다에 MAX_SEA팀(못 탐) = 빨강
//  🚤 여러 팀(12/13): 부두 배는 늘 있으니 '출항 중'은 빈 배 판 아랫줄에 '바다에 N팀'으로
let sign = null;
function drawSign(info) {
  if (!info) { if (sign) sign.sp.visible = false; return; }
  if (!sign) {
    if (!plazaApi.view?.root) return;
    sign = makeSign(3.1);
    sign.sp.position.set(BF_BOAT.x + 0.3, PIER.y + 3.3, BF_BOAT.z);
    sign.sp.userData.noBake = true;
    sign.sp.name = 'bfSign';
    plazaApi.view.root.add(sign.sp);
  }
  sign.sp.visible = true;
  const { sea, wait, n, ready } = info, k = sea.length;
  let lines, color;
  if (wait) { lines = ['⛵ 출항 준비 중', `${wait}명 · 곧 떠나요`]; color = '#ffd23f'; }
  else if (!ready) { lines = ['🚤 새 배가 들어오는 중', '잠깐만 기다려 주세요']; color = '#ffd23f'; }
  else if (k >= MAX_SEA) {
    const d = Math.min(...sea.map((x) => x.d)), mins = Number.isFinite(d) ? Math.ceil((d + TRIP_GUESS - srvNow()) / 60e3) : null;
    lines = [`🐋 배 ${MAX_SEA}척 모두 바다에`, mins >= 1 ? `약 ${mins}분 뒤 귀항` : '곧 귀항']; color = '#ff5a5f';
  } else if (n) { lines = [`🐋 대어잡이 배 · ${n}/3명`, n >= 3 ? '꽉 찼어요 · 곧 출항!' : '배를 눌러 같이 타기!']; color = '#ffd23f'; }
  else { lines = ['🐋 다 같이 대어잡이', k ? `바다에 ${k}팀 · 배를 눌러 타기` : '배를 눌러 타기 · 2~3명']; color = '#7ad35a'; }
  drawPlate(sign, lines, color);
}

registerAddon({
  id: 'bigfishCrew',
  order: 51, // 배(plazaBoat, 50)가 움직인 뒤에 사람을 얹음
  beat: true,
  key: 'bf', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 배 위 자리
  whoRow: (p) => (p.bf?.o === 1 || p.bf?.o === 2 ? { where: '🐋 대어잡이 중', btn: '🚶 선착장 가기', go: () => plazaApi.walkTo?.(DOCK_AT) } : null), // 👥 사람 목록 (plaza/basics.md 5장)
  state: () => (me.s != null ? { s: me.s, t: Math.round(me.t), o: me.o, ...(me.d ? { d: Math.round(me.d) } : {}), ...(me.o && me.c ? { c: me.c } : {}) } : null),
  clean: (v) => (v && typeof v === 'object' && [0, 1, 2].includes(v.s) && Number.isFinite(v.t) ? { s: v.s, t: v.t, o: [1, 2, 3].includes(v.o) ? v.o : 0, d: Number.isFinite(v.d) ? v.d : 0, c: typeof v.c === 'string' && CODE_RE.test(v.c) ? v.c : null } : null),
  msgKind: 'bf',
  onMsg,
  spots: { bfboat: () => plazaApi.walkNear(DOCK_AT, board) },
  rmBoat, rmPlace, aboard: () => me.s != null && !me.o, leave: () => leaveBoat('⬇️ 배에서 내렸어요'),
  noEmote: (q) => ((q ? q.bf : me.s != null) ? '배 위에서는 감정표현을 할 수 없어요' : null),
  noWalk: () => !!cover || blockEl.style.display === 'block', // ⌨️ 출항 ~ 귀항(덮개가 닫힐 때까지) WASD도 막음 (클릭 막기 #bf-block과 같은 동안)
  frame,
  hidden: () => { if (me.s != null && !me.o) leaveBoat(); drawPanel([]); if (rejoinPop) rejoinPop.style.display = 'none'; },
});

export const bfAtSea = () => me.o === 1 || me.o === 2; // 🪑 출항 준비·바다 위 (중복 접속이면 돌아온 뒤에 멈춤, ui/seat.js)
export const bfCrewDebug = { me, crew, board, depart, launch, launchRejoin, closeCover, onTrip, sim: onFrame, camS, voyage: plazaVoyage, get scene() { return scene; }, riders, teams, get sign() { return sign?.sp; } };

// 🚗 광장 주차장 → '09시까지 출근하세요' (docs/dev/commute.md 3장, 사용자 확정 11/29)
// 2층 주차 빌딩(src/games/commute/parkingLot.js)을 누르면 정산소 앞까지 걸어가서, 같은 화면에 09시 게임(public/until09/)을 '덮개'(iframe)로 띄운다.
//  · 광장 페이지는 떠나지 않음 → 광장 채널에 남아 내 상태 칸 'cm'(1 = 출근 중)을 알리고, 다른 사람 화면엔 주차 빌딩 위 '🚗 n명 출근 중' 말풍선
//  · 덮개가 있는 동안 광장 3D는 그리지 않음(main.js: body.cover-on) · 09시 로비 '🏓 광장으로 돌아가기'가 postMessage → 덮개 걷기 → 주차장 앞 그 자리
//  · 09시 게임 코드는 탁구 코드와 안 섞음(three r128 그대로, /until09/ 주소로 따로 열어도 됨)
//  · 2-1(commute.md 6장): 덮개 안의 09시 게임이 window.parent.smashCommute로 탁구 계정·코인 서버를 부름 (같은 주소라 바로 닿음)
import { cmLinkDone } from '../../ui/cmLink.js';
import { watchIcons } from '../../emojiIcons.js';
import * as THREE from 'three';
import { IS_TEST } from '../../net.js';
import { account, commuteMe, commuteStart, commuteFinish, commuteBuyCar, commuteAdopt, commutePet, commuteFriendRank, commuteRank, friendAnswer, friendAsk, friendCode, friendDrop, friendList, sendFeedback, commuteGhostSave, commuteGhostGet, commuteMove, storyMe, storyStart, storyFinish } from '../../account.js';
import { renderMe } from '../../ui/login.js';
import { gotAch } from '../../ui/titles.js';
import { ACH } from '../../achievements.js';
import { CM_COURSES, CM_COURSE_NAME, cmDevOk } from './rules.js';
import { PARKING, toWorld } from '../../campusLayout.js';
import { PLATE_INK, QUIET, UI, plate, wide } from '../../quietTag.js';
import { fillBg, flakes, holly, quietSigns, roofTheme, snowCap } from '../../plazaSigns.js';
import { quietRoof } from '../../plazaSignsQuiet.js';
import { hud } from '../../ui/hud.js';
import { esc, myNick } from '../../ui/state.js';
import { logNews } from '../../ui/plazaLog.js';
import { playUI } from '../../audio.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { driverShape } from './driverShape.js';
import { myLook, readyLook } from '../carup/carLook.js';
import { tunable } from '../carup/levels.js';
import { carupMe, myEquip } from '../../account.js';
import { SEASON_XMAS } from '../../xmas/flag.js';
import { guardFrame } from '../../ui/frameGuard.js';

export const UNTIL09_URL = '/until09/';
let cover = null; // 덮개 (iframe을 담은 div) — 있으면 '출근 중'
let unguard = null; // 🚪 안 열릴 때 빠져나오기 (ui/frameGuard.js, HANDOVER E-06)

// 🎬 '지각이다!' (lateCut.js, cutscene.md 4-4장): late = 지금 연출 { frame, cut, dispose } — 09시는 연출의 줄무늬가 화면을 다 덮은 뒤 그 뒤에서 불러옴
let late = null, lateLib = null, lateMod = null, reveal = null, fetched = false;
const loadLate = () => (lateLib ||= import('./lateCut.js').then((m) => (lateMod = m)).catch((e) => { lateLib = null; throw e; }));

function open(hide = false) { // hide = 연출의 줄무늬 뒤에서 불러옴 → 다 그려지면 reveal()
  if (cover) return;
  cover = document.createElement('div');
  cover.id = 'commute-cover';
  cover.style.cssText = 'position:fixed;inset:0;z-index:200;background:#0b1020;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0);opacity:0;transition:opacity .35s ease-out';
  const f = document.createElement('iframe');
  const q = new URLSearchParams();
  // 버전 꼬리표: 12/10 잠깐 나간 '겹쳐 띄우기 금지'(DENY) 응답을 폰이 저장해 두고, 서버의 304(바뀐 것 없음)에는 보안 헤더가 안 실려
  // 옛 금지가 계속 쓰이던 것(12/11 갤럭시 검은 화면) → 주소를 바꿔 새로 받게. 보안 헤더(vercel.json)를 바꾸면 이 숫자도 올리기
  q.set('v', '1211');
  if (SEASON_XMAS) q.set('xmas', '1');
  if (new URLSearchParams(location.search).get('sleigh') === '1') q.set('sleigh', '1');
  const url = q.toString() ? `${UNTIL09_URL}?${q}` : UNTIL09_URL;
  f.src = url;
  f.title = '09시까지 출근하세요';
  f.allow = 'autoplay; fullscreen';
  f.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#0b1020';
  f.addEventListener('load', () => { if (reveal) return; try { f.contentWindow.focus(); } catch { f.focus(); } }); // 연출 중엔 글쇠가 09시로 안 가게
  cover.appendChild(f);
  document.body.appendChild(cover);
  plazaApi.sendInfo?.(); // 다른 사람에게 '출근 중'
  if (account.loggedIn) commuteMe(); // 09시가 뜨기 전에 차·반려동물·오늘 코인을 미리 (2-2)
  const show = () => {
    reveal = null; cover.style.pointerEvents = ''; try { f.contentWindow.focus(); } catch { f.focus(); }
    unguard = guardFrame(f, cover, { label: '🚗 출근길을 불러오는 중…', marker: '.lk-back, .lb-back', onBack: () => close(), onFail: () => close('🚗 출근길을 열지 못했어요 · 잠시 뒤 다시 눌러 주세요'),
      // 덮개가 안 열리는 브라우저(12/11 삼성 인터넷): 새 탭으로 — 09시가 window.opener.smashCommute로 계정을 이어 씀(smash-link.js)
      alt: { label: '🔗 새 탭에서 열기', go: () => { const w = window.open(url, '_blank'); close(w ? '🚗 새 탭에서 출근길이 열렸어요' : '🚗 새 탭을 열지 못했어요 · 팝업 차단을 꺼 주세요'); } } });
    requestAnimationFrame(() => { if (cover) cover.style.opacity = '1'; });
    document.body.classList.add('cover-on'); // main.js: 덮개가 있는 동안 광장 3D를 쉬게
  };
  if (hide) { Object.assign(cover.style, { pointerEvents: 'none', transition: 'none', opacity: '1' }); document.body.classList.add('cover-on'); reveal = show; } else show();
}
function close(msg = '🏓 광장으로 돌아왔어요') {
  if (late) { lateOff(true); msg = ''; } // 09시를 불러오는 동안 빠른 매치가 잡힘
  if (!cover) return;
  const c = cover;
  cover = null; reveal = null;
  unguard?.(); unguard = null;
  document.body.classList.remove('cover-on', 'story-on');
  c.style.transition = 'opacity .35s ease-out'; c.style.opacity = '0';
  setTimeout(() => c.remove(), 350);
  plazaApi.sendInfo?.();
  if (msg) hud.toast(msg, msg.length > 14 ? 2600 : 1400);
  if (achLater.length) { const n = achLater.splice(0); setTimeout(() => gotAch({ status: 'ok', new: n }), 900); } // 덮개 동안 깬 업적은 광장에서 '🏅 업적 달성!'
}
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.smash === 'until09-back') close(e.data.why === 'rm' ? '⚡ 빠른 매치로 탁구대에 왔어요 · 출근길은 기록 없이 끝났어요' : undefined); // why 'rm' = 랜덤 매칭 GO (ui/plaza.js rmPlace)
});
const lateOff = (now) => { late?.dispose(now); late = null; if (!cover) plazaApi.sendInfo?.(); setTimeout(() => { if (!late) document.body.classList.remove('trip-on'); }, cover ? 620 : 0); }; // 줄무늬가 다 걷힌 뒤에 광장 단추를 되돌림
const myCar = () => { const own = account.cmSave?.cars, mine = account.home?.car; return mine && (!own || own.includes(mine)) ? mine : 'roadster'; };
// 걸어가는 동안 미리: 연출 코드·차·캐릭터 + 09시 파일 받아 두기 (받기만 하고 실행은 안 함 = 화면이 안 멈춤)
function prepGo() {
  Promise.all([loadLate(), readyLook()]).then(([m]) => m.prepLate({ car: myCar(), lk: myLook(myCar()), look: myEquip() })).catch((e) => console.warn('[출근길] 준비', e));
  if (fetched) return; fetched = true;
  fetch(UNTIL09_URL).then((r) => r.text()).then((t) => { const at = new URL(UNTIL09_URL, location.href); for (const [, u] of t.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^":]+\.(?:js|css)[^"]*)"/g)) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: new URL(u, at).href })); }).catch(() => { fetched = false; });
}
const click = () => { prepGo(); plazaApi.walkNear(PARKING.gate, go); };
async function go() {
  if (cover || late) return;
  const view = plazaApi.view, was = plazaApi.pos?.();
  let lib = lateMod; if (!view) lib = null; else if (!lib) try { lib = await Promise.race([loadLate(), new Promise((r) => setTimeout(r, 1200))]); } catch (e) { console.warn('[출근길] 연출', e); }
  if (cover || late || plazaApi.busy?.() || document.body.classList.contains('home-on')) return;
  const p = plazaApi.pos?.(); if (was && p && Math.hypot(p[0] - was[0], p[1] - was[1]) > 1.5) return; // 기다리는 사이 다른 데로 감
  if (!lib || document.hidden) { hud.toast('🚗 출근길로 출발! 09시까지 출근하세요', 1200); open(); return; }
  if (plazaApi.seat?.()) plazaApi.unseat?.();
  try {
    document.body.classList.add('trip-on'); // 광장 단추 숨김 (home.css)
    late = lib.lateCut({ car: myCar(), lk: myLook(myCar()), look: myEquip(), load: () => open(true), ready: () => { try { return !!cover.querySelector('iframe').contentWindow.Smash?.warm; } catch { return false; } },
      onEnd: (why) => { if (why === 'cut') { lateOff(true); return; } reveal?.(); lateOff(); } });
    plazaApi.sendInfo?.(); // 다른 사람에게 '출근 중'
  } catch (e) { console.error(e); lateOff(); if (cover) reveal?.(); else open(); } // 연출을 못 만들면 바로 09시
}

// 주차 빌딩 위 말풍선 '🚗 n명 출근 중' (다른 사람이 덮개를 띄운 동안) — 멀리서도 같은 크기로 보임
let sign = null, signN = -1;
function makeSign() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  sp.renderOrder = 22;
  sp.scale.set(0.26, 0.08125, 1);
  sp.center.set(0.5, 0);
  sp.position.set(PARKING.x + 4.6, 3.3, PARKING.z); // 입구 위 (가까이서도 화면 안에, 건물에 안 가리게 depthTest 끔)
  sp.visible = false;
  sp.draw = (n) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    if (QUIET()) { const s = `${n}명 출근 중`, f = `600 52px ${UI}`, w = wide(f, s) + 60; g.textAlign = 'center'; g.textBaseline = 'middle'; plate(g, (c.width - w) / 2, 34, w, 88, 18, 12); g.font = f; g.fillStyle = PLATE_INK; g.fillText(s, c.width / 2, 80); tex.needsUpdate = true; return; } // 🌙 PC 새 모양
    const text = `🚗 ${n}명 출근 중!`;
    g.font = 'bold 56px Jua, sans-serif';
    const w = Math.min(490, g.measureText(text).width + 70), h = 96, x = (c.width - w) / 2, y = 20;
    g.fillStyle = 'rgba(255,243,220,.97)'; g.strokeStyle = '#ff8a3d'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(x, y, w, h, 34); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(c.width / 2 - 16, y + h - 2); g.lineTo(c.width / 2, c.height - 6); g.lineTo(c.width / 2 + 16, y + h - 2); g.fillStyle = '#ff8a3d'; g.fill();
    g.fillStyle = '#2b2a33'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, y + h / 2 + 3);
    tex.needsUpdate = true;
  };
  return sp;
}
// 🚗 옥상 간판 '09시까지 출근하세요 · ▶ 누르면 바로 출발!' (12/1 사용자: 주차 빌딩을 누르면 게임이 열린다는 걸 더 알기 쉽게)
//  · 옥상 앞쪽(광장 쪽)에 광장을 보고 서 있는 큰 판 — 광장 어디서든 보이게, 밤에도 밝게(MeshBasic). '▶' 알약은 살짝 숨쉬기
//  · 간판을 눌러도 주차 빌딩을 누른 것과 같음 (PLAZA.spots parking 상자가 옥상 위 9.5m까지)
let roof = null;
function makeRoofSign() {
  if (quietSigns()) { const q = quietRoof(), [x, z] = toWorld(PARKING, 0.3, 3.8); q.position.set(x, 5.95, z); q.rotation.y = PARKING.yaw; return q; }
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 300;
  const g = c.getContext('2d');
  const R = roofTheme(), top = R.cap ? 26 : 8; // 🎄 겨울 색 (plazaSigns.js, 12/13 사용자 요청)
  fillBg(g, R.bg, top, 292); g.beginPath(); g.roundRect(8, top, 1008, 292 - top, 46); g.fill();
  g.strokeStyle = R.border; g.lineWidth = 12; g.stroke();
  if (R.inner) { g.strokeStyle = R.inner; g.lineWidth = 4; g.beginPath(); g.roundRect(26, top + 18, 972, 292 - top - 36, 34); g.stroke(); }
  if (R.flakes) flakes(g, 8, top, 1016, 292, 40);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 96px Jua, sans-serif'; g.fillStyle = R.title;
  g.fillText('🚗 09시까지 출근하세요', 512, 112, R.holly ? 860 : 960);
  if (R.cap) snowCap(g, 30, 994, top + 2, 20);
  if (R.holly) holly(g, 64, top + 14, 1.4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group();
  const [wx, wz] = toWorld(PARKING, 0.3, 3.8); // 앞 기둥보다 조금 앞 (기둥에 안 가리게)
  grp.position.set(wx, 5.95, wz); grp.rotation.y = PARKING.yaw; // 옥상 바닥(5.9) 바로 위 — 광장 카메라에서 안 잘리게 낮게
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.17), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  board.position.y = 1.15; grp.add(board);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.17), new THREE.MeshLambertMaterial({ color: 0x2b2a33 }));
  back.position.set(0, 1.15, -0.02); back.rotation.y = Math.PI; grp.add(back);
  // '▶ 누르면 바로 출발!' 알약 (따로 그려서 숨쉬기)
  const pc = document.createElement('canvas');
  pc.width = 640; pc.height = 120;
  const pg = pc.getContext('2d');
  pg.fillStyle = R.pill; pg.beginPath(); pg.roundRect(6, 6, 628, 108, 54); pg.fill();
  pg.strokeStyle = R.pillEdge; pg.lineWidth = 6; pg.stroke();
  pg.fillStyle = '#fff'; pg.font = 'bold 62px Jua, sans-serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle';
  pg.fillText('▶ 누르면 바로 출발!', 320, 63, 600);
  const ptex = new THREE.CanvasTexture(pc);
  ptex.colorSpace = THREE.SRGBColorSpace;
  const pill = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 0.77), new THREE.MeshBasicMaterial({ map: ptex, transparent: true }));
  pill.position.set(0, 0.67, 0.03); grp.add(pill);
  grp.userData.tick = (t) => { pill.scale.setScalar(1 + Math.sin(t * 4) * 0.05); };
  return grp;
}
// 55 📦 이사 링크 (commute.md 6장 2-5 · 7장 ①): 옛 09시 사이트 '📦 이사하기' → /?cm_move=<옛 저장 데이터(JSON → UTF-8 → base64url)>
//  · 주소에서 꺼내 이 탭에 보관(sessionStorage)하고 주소창에서는 지움 → 로그인한 채 광장이 보이면 **광장에서** 확인 창(아래 moveShow)
//    '09시 닉네임#태그 → 탁구 닉네임' + 옮길 것 + 주의 → [이사 완료!] → 코인·차 도착 + '🚗 주차장으로 가기'(누르면 걸어감, 09시는 안 엶)
//  · 옮기기는 서버가 다듬고 합침(supabase/55·56) — 여기서는 넘겨 주기만. 닉네임 n·t는 보여 주기만(서버는 안 씀)
const MOVE_KEY = 'smash-cm-move';
let moveData; // undefined = 아직 안 읽음 · null = 없음
let moveBroken = false; // 링크가 깨졌으면 광장이 보일 때 한 번 알림
function readMoveLink() {
  try {
    const u = new URL(location.href), raw = u.searchParams.get('cm_move');
    if (!raw) return;
    u.searchParams.delete('cm_move');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    const b = atob(raw.replace(/-/g, '+').replace(/_/g, '/'));
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
    if (d && cmDevOk(d.d)) { moveData = d; try { sessionStorage.setItem(MOVE_KEY, JSON.stringify(d)); } catch {} }
    else moveBroken = true;
  } catch { moveBroken = true; }
}
readMoveLink();
// 🚗 09시를 바로 연 창의 [주차타워 구경 가기] → /?start=plaza&cm_go=1 : 광장이 보이면 주차 빌딩 앞에 서 있게 (commute/launch.md)
let goPark = false;
try {
  const u = new URL(location.href);
  if (u.searchParams.has('cm_go')) { goPark = true; u.searchParams.delete('cm_go'); u.searchParams.delete('start'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
} catch {}
const movePending = () => { if (moveData === undefined) { try { moveData = JSON.parse(sessionStorage.getItem(MOVE_KEY) || 'null'); } catch { moveData = null; } } return moveData; };
const moveDrop = () => { moveData = null; try { sessionStorage.removeItem(MOVE_KEY); } catch {} };
let moveBusy = false, moveWait = 0, moveGuestSaid = false, moveSeen = 0, moveBox = null;
function moveFrame() {
  if (moveBroken) { moveBroken = false; hud.toast('📦 이사 링크가 깨졌어요. 옛 09시에서 다시 눌러 주세요', 3200); }
  if (moveBusy || moveBox || cover || !movePending()) { moveSeen = 0; return; }
  if (!account.loggedIn) {
    if (!moveGuestSaid) { moveGuestSaid = true; hud.toast('📦 로그인하면 09시 계정을 연동할 수 있어요', 3600); }
    return;
  }
  const now = performance.now();
  if (now < moveWait || document.querySelector('.howto-pop:not(.hidden)')) { moveSeen = 0; return; } // '치는 방법'·업데이트 창이 닫힌 뒤에
  if (!moveSeen) moveSeen = now;
  if (now - moveSeen < 900) return; // 광장이 보이고 잠깐 뒤에 (카메라가 내려앉은 뒤)
  moveAsk();
}
// 옛 09시 닉네임 (링크에 담겨 옴 · 보여 주기만) — 없으면(옛 버전 링크) '옛 09시'
const oldNick = (d) => {
  const n = String(d?.n ?? '').replace(/\s+/g, ' ').trim().slice(0, 12), t = String(d?.t ?? '').replace(/[^0-9A-Za-z]/g, '').slice(0, 6);
  return n ? esc(n) + (t ? `<small>#${esc(t)}</small>` : '') : '옛 09시 기록';
};
function creditLine(c, again) {
  if (!c || !(c.link > 0)) return '';
  if (c.srv == null) return '<li>크레딧은 옛 기록을 찾는 중이라 나중에 다시 연동하면 받아요</li>';
  if (c.give > 0) return `<li>크레딧 → <b>${c.give.toLocaleString()}코인</b> <small>(반값, 계정마다 ${c.max.toLocaleString()}코인까지)</small></li>`;
  return `<li>${c.paid >= c.max ? `크레딧은 이미 ${c.max.toLocaleString()}코인을 다 받았어요` : again ? '크레딧은 이미 받았어요' : '바꿀 크레딧이 없어요'}</li>`;
}
function moveShow(html) {
  moveBox?.remove();
  moveBox = document.createElement('div');
  moveBox.className = 'howto-pop gx cm-move';
  moveBox.innerHTML = `<div class="howto">${html}</div>`;
  document.body.appendChild(moveBox); watchIcons(moveBox);
  return moveBox;
}
const moveHide = () => { moveBox?.remove(); moveBox = null; };
async function moveAsk() {
  moveBusy = true;
  let r = null;
  try { r = await commuteMove('peek', movePending()); } catch {}
  moveBusy = false;
  const st = r?.status;
  if (st === 'used' || st === 'full' || st === 'bad') {
    moveDrop();
    hud.toast(st === 'used' ? '📦 이 기기 데이터는 이미 다른 탁구 계정으로 옮겼어요'
      : st === 'full' ? '📦 이 계정에는 이미 기기 3대를 옮겼어요 (옮긴 기기는 다시 옮길 수 있어요)'
        : '📦 이사 데이터가 깨졌어요. 옛 09시에서 다시 눌러 주세요', 3600);
    return;
  }
  if (st !== 'ok') { moveWait = performance.now() + 15000; hud.toast('📦 서버에 닿지 않아요. 잠시 뒤 다시 물어볼게요', 2600); return; }
  const d = r.data || {}, cars = (d.cars || []).filter((c) => c !== 'roadster'), pets = (d.pets || []).filter((p) => p !== 'corgi');
  const got = [cars.length ? `차 ${cars.length}대` : '', pets.length ? `반려동물 ${pets.length}마리` : ''].filter(Boolean).join(', ');
  const items = `${got ? `<li>${got}</li>` : ''}${creditLine(r.credit, r.again)}<li>최고 기록과 순위 <small>(더 좋은 쪽으로 합쳐요)</small></li>`;
  const box = moveShow(`
    <b class="howto-title">09시 계정 연동</b>
    <div class="cm-move-who"><span><i>옛 09시</i>${oldNick(movePending())}</span><em>→</em><span><i>지금 계정</i>${esc(account.nick || '')}</span></div>
    <ul class="cm-move-list">${items}</ul>
    <p class="cm-move-warn">한 번 연동하면 다른 계정으로는 옮길 수 없어요</p>
    <button class="big cm-move-go">연동하기</button>
    <button class="cm-move-later">나중에</button>`);
  const go = box.querySelector('.cm-move-go');
  box.querySelector('.cm-move-later').onclick = () => {
    playUI('click'); moveHide(); moveDrop();
    hud.toast('📦 메뉴의 09시 계정 연동에서 언제든 다시 할 수 있어요', 3000);
  };
  go.onclick = async () => {
    playUI('click');
    go.disabled = true; go.textContent = '옮기는 중…';
    let x = null;
    try { x = await commuteMove('go', movePending()); } catch {}
    if (!x || !['ok', 'used', 'full', 'bad'].includes(x.status)) { go.disabled = false; go.textContent = '다시 시도'; hud.toast('📦 옮기지 못했어요 (연결 확인)', 2400); return; }
    moveDrop();
    if (x.status !== 'ok') {
      moveHide();
      hud.toast(x.status === 'used' ? '📦 이미 다른 탁구 계정으로 옮긴 데이터예요' : x.status === 'full' ? '📦 이 계정에는 이미 기기 3대를 옮겼어요' : '📦 이사 데이터가 깨졌어요', 3200);
      return;
    }
    cmLinkDone();
    coinsChanged(x);
    moveDone(x, cars.length, pets.length);
  };
}
// 이사 끝 → 도착한 것 + '🚗 주차장으로 가기'(걸어감 · 09시는 주차 빌딩을 누르면)
function moveDone(x, carN, petN) {
  playUI('coin');
  const give = x.credit?.give > 0 ? x.credit.give : 0;
  const got = [give ? `+${give.toLocaleString()}코인` : '', carN ? `차 ${carN}대` : '', petN ? `반려동물 ${petN}마리` : ''].filter(Boolean);
  const box = moveShow(`
    <b class="howto-title">연동이 끝났어요</b>
    <p class="cm-move-sub">${x.again ? '새 기록까지 다시 합쳤어요' : '옛 09시에서 모은 것이 모두 왔어요'}</p>
    ${got.length ? `<div class="cm-move-got">${got.map((g) => `<span>${g}</span>`).join('')}</div>` : ''}
    <p class="cm-move-sub">차와 반려동물은 광장 <b>주차 빌딩</b>에 있어요. 누르면 바로 출근길로 달려요</p>
    <button class="big cm-move-park">주차장으로 가기</button>
    <button class="cm-move-later">광장에 있을게요</button>`);
  const ach = () => setTimeout(() => withAch(x.ach), 500); // 이사 창을 닫은 뒤 '🏅 업적 달성!'
  box.querySelector('.cm-move-later').onclick = () => { playUI('click'); moveHide(); ach(); };
  box.querySelector('.cm-move-park').onclick = () => {
    playUI('click'); moveHide(); ach();
    plazaApi.walkNear(PARKING.gate, () => hud.toast('🚗 주차 빌딩에 도착! 건물을 누르면 출근길로 출발해요', 3200));
  };
}

function frame() {
  late?.frame();
  if (!late) moveFrame();
  const view = plazaApi.view;
  if (!view) return;
  if (goPark && plazaApi.jump?.(PARKING.gate)) { goPark = false; hud.toast('주차타워에 왔어요. 건물을 누르면 여기서도 출근길을 달릴 수 있어요', 3600); }
  if (!sign) { sign = makeSign(); view.root.add(sign); }
  if (!roof) { roof = makeRoofSign(); view.root.add(roof); }
  roof.userData.tick(performance.now() / 1000);
  let n = 0;
  const me = plazaApi.myId?.();
  for (const [id, p] of plazaApi.people?.() || []) if (id !== me && p.cm === 1) n++;
  if (n !== signN) { signN = n; if (n) sign.draw(n); sign.visible = n > 0; }
  if (n) sign.scale.y = 0.08125 * (1 + Math.sin(performance.now() / 260) * 0.03); // 살짝 숨쉬기
}

registerAddon({
  id: 'commute',
  key: 'cm', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 09시 게임 하는 중
  state: () => (cover || late ? 1 : null),
  clean: (v) => (v === 1 ? 1 : null),
  msgKind: 'cm', // 53: 광장 소식 (처음 클리어 · 무한 신기록)
  onMsg: onNews,
  spots: { parking: click },
  takesOver: () => !!late, noWalk: () => !!late,
  yieldTo: () => { if (!late) return; late.cut(); close(''); }, // ⚡ 연출 중에 빠른 매치가 잡힘 → 09시를 안 열고 경기로
  frame,
  hidden: () => { if (late) { late.cut(); close(''); } }, // 광장이 다른 화면으로 바뀜
});
// 🏓 덮개 안 09시 게임 → 탁구 계정 (public/until09/js/smash-link.js가 부름). 결과는 JSON으로 복사해서 넘김(창끼리 안전하게)
const plain = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)));
const who = () => (account.loggedIn ? plain({ id: account.player?.id, nick: account.nick, coins: account.player?.coins || 0, day: account.cmDay, save: account.cmSave }) : null);
// 53: 새 업적 — 09시 안에서는 이름·칭호를 붙여 넘겨 토스트로, 광장 '🏅 업적 달성!' 알림은 덮개를 걷은 뒤에
const achLater = [];
const withAch = (list) => {
  const l = (list || []).filter((n) => ACH[n.id]);
  if (l.length) { achLater.push(...l); if (!cover) { const n = achLater.splice(0); gotAch({ status: 'ok', new: n }); } }
  return l.map((n) => ({ ...n, name: ACH[n.id].name, title: ACH[n.id].title, grade: ACH[n.id].grade }));
};
const coinsChanged = (r) => { try { renderMe(); } catch {} return plain(r); }; // 광장 오른쪽 위 코인 카드
// 53: 광장 모두에게 알림 (처음 클리어 · 무한모드 내 최고 기록) — 받는 쪽은 onNews
function shareNews(r) {
  if (r?.status !== 'ok' || !CM_COURSES.includes(r.course)) return;
  if (!r.first_clear && !r.rec) return;
  const m = { k: 'cm', a: 'run', c: r.course, clear: r.first_clear ? 1 : 0, ...(r.rec ? { s: r.secs } : {}) };
  plazaApi.send?.(m);
  const t = newsText(myNick(), m); if (t) logNews(t); // 📜 내 소식도 광장 기록 창에 (토스트는 다른 사람 화면에만)
}
let shapeKey = '', shapeP = null; // 🧑‍✈️ 차에 태울 내 캐릭터 모양 (commute/driver.md) — 꾸미기가 같으면 다시 안 뽑음
// 🚗 강화한 차 모양 (carup.md 5-4): 차마다 한 번만 뽑음 → 순정이면 null
const carShapes = {};
async function carShapeOf(id) {
  if (!tunable(id)) return null;
  await readyLook();
  const lk = myLook(id); if (!lk) return null;
  if (carShapes[id]?.lk !== lk) { const { carShape } = await import('../carup/carShape.js'); carShapes[id] = carShape(id, lk); }
  return carShapes[id];
}
// ⚙️ 이번 판에 받은 부품 (서버가 정함) → 09시 결과 창 + 광장 강화 창 숫자도 같이
async function gotParts(r) {
  if (r?.status !== 'ok' || !Number.isFinite(r.car_parts)) return null;
  const w = await Promise.race([carupMe(), new Promise((f) => { setTimeout(f, 1500); })]).catch(() => null); // 오늘 받은 부품·하루 한도 (늦으면 이번 판 것만)
  return { n: r.car_parts, pct: r.car_bonus_pct || 0, ...(w?.status === 'ok' && w.wallet ? { day: w.wallet.day_parts, max: w.wallet.day_parts_max } : null) };
}
window.smashCommute = {
  who,
  xmas: SEASON_XMAS,
  driverShape() {
    const eq = myEquip(), k = JSON.stringify([eq.body, eq.head, eq.face, eq.acc]);
    if (k !== shapeKey || !shapeP) { shapeKey = k; shapeP = driverShape(eq); }
    return shapeP;
  },
  carShape: carShapeOf,
  async me() { if (account.loggedIn) await commuteMe(); return who(); },
  async start(course, mode, car, pet) { return plain(await commuteStart(course, mode, car, pet)); },
  async finish(run, secs, stat) {
    const r = await commuteFinish(run, secs, stat);
    shareNews(r);
    if (r?.status === 'ok') import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
    return { ...coinsChanged(r), parts: await gotParts(r), new: withAch(r.new) };
  },
  // 152 ❄️ 마지막 퇴근길 (public/until09/lastride-look.html이 부름)
  storyOn(on) { document.body.classList.toggle('story-on', !!on && !!cover); }, // 이야기 중엔 빠른 매치 판을 숨김 (ui/quickMatch.js)
  async storyMe() { return plain(await storyMe()); },
  async storyStart() { return plain(await storyStart()); },
  async storyFinish(run, ending, hits) { const r = await storyFinish(run, ending, hits); return { ...coinsChanged(r), new: withAch(r.new) }; },
  async buyCar(car) { const r = await commuteBuyCar(car); return { ...coinsChanged(r), ach: withAch(r.ach) }; },
  async adopt(pet) { const r = await commuteAdopt(pet); return { ...coinsChanged(r), ach: withAch(r.ach) }; },
  async pet(what, pet, name) { return plain(await commutePet(what, pet, name)); },
  // 180: 순위 (손님도 보기는 됨)
  async rank(course, week) { return plain(await commuteRank(course, week)); },
  // 187: 👥 친구 · 친구 순위
  async friendRank(course) { return plain(await commuteFriendRank(course)); },
  async friends() { return plain(await friendList()); },
  async friendAsk(nick) { return plain(await friendAsk(nick)); },
  async friendAnswer(nick, yes) { return plain(await friendAnswer(nick, yes)); },
  async friendDrop(nick) { return plain(await friendDrop(nick)); },
  async feedback(kind, text, info) { return plain(await sendFeedback(kind, text, info ? { ...info, ver: IS_TEST ? 'test' : 'main' } : null)); },
  async friendCode(code, add) { return plain(await friendCode(code, add)); },
  // 179: 유령 차 1대1
  async ghostSave(run, seed, trail, name) { return plain(await commuteGhostSave(run, seed, trail, name)); },
  async ghostGet(code) { return plain(await commuteGhostGet(code)); },
};
// 다른 사람이 보낸 소식 → '🚗 ○○님이 출근길에서 98.3초까지 갔어요!' (12/29부터 끝없는 길 하나)
const lastNews = new Map();
function onNews(m, p) {
  if (!p || !CM_COURSES.includes(m.c)) return;
  const now = performance.now();
  if (now - (lastNews.get(p.id ?? p.nick) ?? -1e9) < 5000) return; // 너무 자주 오면 무시
  lastNews.set(p.id ?? p.nick, now);
  if (m.a !== 'run') return;
  const t = newsText(p.nick, m);
  if (t) { hud.toast(t, m.clear === 1 && m.s ? 3600 : 3200); logNews(t); } // + 📜 광장 기록 창 (plaza/basics.md 2-2)
}
function newsText(nick, m) {
  const name = CM_COURSE_NAME[m.c], rec = Number.isFinite(m.s) && m.s >= 60 && m.s < 3600 ? (Math.floor(m.s * 10) / 10).toFixed(1) : null;
  if (rec) return `🚗 ${nick}님이 ${name}에서 ${rec}초까지 갔어요!`;
  if (m.clear === 1) return `🚗 ${nick}님이 ${name}에서 처음 60초를 넘겼어요!`;
  return null;
}

export const commuteDebug = { get late() { return late; }, get roof() { return roof; }, click, go, open, close, get playing() { return !!cover; }, get signN() { return signN; }, get sign() { return sign; } };

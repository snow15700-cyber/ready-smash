// 🚗 광장 주차장 → '09시까지 출근하세요' (docs/dev/commute.md 3장, 사용자 확정 11/29)
// 2층 주차 빌딩(src/games/commute/parkingLot.js)을 누르면 정산소 앞까지 걸어가서, 같은 화면에 09시 게임(public/until09/)을 '덮개'(iframe)로 띄운다.
//  · 광장 페이지는 떠나지 않음 → 광장 채널에 남아 내 상태 칸 'cm'(1 = 출근 중)을 알리고, 다른 사람 화면엔 주차 빌딩 위 '🚗 n명 출근 중' 말풍선
//  · 덮개가 있는 동안 광장 3D는 그리지 않음(main.js: body.cover-on) · 09시 로비 '🏓 광장으로 돌아가기'가 postMessage → 덮개 걷기 → 주차장 앞 그 자리
//  · 09시 게임 코드는 탁구 코드와 안 섞음(three r128 그대로, /until09/ 주소로 따로 열어도 됨)
//  · 2-1(commute.md 6장): 덮개 안의 09시 게임이 window.parent.smashCommute로 탁구 계정·코인 서버를 부름 (같은 주소라 바로 닿음)
import * as THREE from 'three';
import { account, commuteMe, commuteStart, commuteFinish, commuteGacha, commuteAdopt, commutePet, commuteBoard, commuteFameJoin, commuteFameRename, commuteMove } from '../../account.js';
import { renderMe } from '../../ui/login.js';
import { gotAch } from '../../ui/titles.js';
import { ACH } from '../../achievements.js';
import { CM_COURSES, CM_COURSE_NAME, cmDevOk } from './rules.js';
import { PARKING } from '../../campusLayout.js';
import { hud } from '../../ui/hud.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';

export const UNTIL09_URL = '/until09/';
let cover = null; // 덮개 (iframe을 담은 div) — 있으면 '출근 중'

function open() {
  if (cover) return;
  cover = document.createElement('div');
  cover.id = 'commute-cover';
  cover.style.cssText = 'position:fixed;inset:0;z-index:200;background:#0b1020;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0);opacity:0;transition:opacity .35s ease-out';
  const f = document.createElement('iframe');
  f.src = UNTIL09_URL;
  f.title = '09시까지 출근하세요';
  f.allow = 'autoplay; fullscreen';
  f.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#0b1020';
  f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch { f.focus(); } });
  cover.appendChild(f);
  document.body.appendChild(cover);
  requestAnimationFrame(() => { if (cover) cover.style.opacity = '1'; });
  document.body.classList.add('cover-on'); // main.js: 덮개가 있는 동안 광장 3D를 쉬게
  plazaApi.sendInfo?.(); // 다른 사람에게 '출근 중'
  if (account.loggedIn) commuteMe(); // 09시가 뜨기 전에 차·반려동물·오늘 코인을 미리 (2-2)
}
function close() {
  if (!cover) return;
  const c = cover;
  cover = null;
  document.body.classList.remove('cover-on');
  c.style.opacity = '0';
  setTimeout(() => c.remove(), 350);
  plazaApi.sendInfo?.();
  hud.toast('🏓 광장으로 돌아왔어요', 1400);
  if (achLater.length) { const n = achLater.splice(0); setTimeout(() => gotAch({ status: 'ok', new: n }), 900); } // 덮개 동안 깬 업적은 광장에서 '🏅 업적 달성!'
}
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.smash === 'until09-back') close();
});
function go() {
  if (cover) return;
  hud.toast('🚗 출근길로 출발! 09시까지 출근하세요', 1200);
  open();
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
// 55 📦 이사 링크 (commute.md 6장 2-5): 옛 09시 사이트 '📦 이사하기' → /?cm_move=<옛 저장 데이터(JSON → UTF-8 → base64url)>
//  · 주소에서 꺼내 이 탭에 보관(sessionStorage)하고 주소창에서는 지움 → 광장에서 로그인돼 있으면 09시 덮개를 저절로 열고, 09시 안 확인 창(smash-link.js)
//  · 옮기기는 서버가 다듬고 합침(supabase/55) — 여기서는 넘겨 주기만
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
const movePending = () => { if (moveData === undefined) { try { moveData = JSON.parse(sessionStorage.getItem(MOVE_KEY) || 'null'); } catch { moveData = null; } } return moveData; };
const moveDrop = () => { moveData = null; try { sessionStorage.removeItem(MOVE_KEY); } catch {} };
let moveOpened = false, moveGuestSaid = false;
function moveFrame() {
  if (moveBroken) { moveBroken = false; hud.toast('📦 이사 링크가 깨졌어요. 옛 09시에서 다시 눌러 주세요', 3200); }
  if (moveOpened || cover || !movePending()) return;
  if (!account.loggedIn) {
    if (!moveGuestSaid) { moveGuestSaid = true; hud.toast('📦 옛 09시 데이터가 왔어요! 로그인하면 옮길 수 있어요', 3600); }
    return;
  }
  moveOpened = true;
  hud.toast('📦 옛 09시 데이터를 옮기러 출근길로!', 1400);
  open();
}

function frame() {
  moveFrame();
  const view = plazaApi.view;
  if (!view) return;
  if (!sign) { sign = makeSign(); view.root.add(sign); }
  let n = 0;
  const me = plazaApi.myId?.();
  for (const [id, p] of plazaApi.people?.() || []) if (id !== me && p.cm === 1) n++;
  if (n !== signN) { signN = n; if (n) sign.draw(n); sign.visible = n > 0; }
  if (n) sign.scale.y = 0.08125 * (1 + Math.sin(performance.now() / 260) * 0.03); // 살짝 숨쉬기
}

registerAddon({
  id: 'commute',
  key: 'cm', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 09시 게임 하는 중
  state: () => (cover ? 1 : null),
  clean: (v) => (v === 1 ? 1 : null),
  msgKind: 'cm', // 53: 광장 소식 (처음 클리어 · 무한 신기록)
  onMsg: onNews,
  spots: { parking: () => plazaApi.walkNear(PARKING.gate, go) },
  frame,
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
  if (r.first_clear || r.rec) plazaApi.send?.({ k: 'cm', a: 'run', c: r.course, clear: r.first_clear ? 1 : 0, ...(r.rec ? { s: r.secs } : {}) });
}
window.smashCommute = {
  who,
  async me() { if (account.loggedIn) await commuteMe(); return who(); },
  async start(course, mode, car, pet) { return plain(await commuteStart(course, mode, car, pet)); },
  async finish(run, secs, stat) {
    const r = await commuteFinish(run, secs, stat);
    shareNews(r);
    return { ...coinsChanged(r), new: withAch(r.new) };
  },
  async gacha() { const r = await commuteGacha(); return { ...coinsChanged(r), ach: withAch(r.ach) }; },
  async adopt(pet) { const r = await commuteAdopt(pet); return { ...coinsChanged(r), ach: withAch(r.ach) }; },
  async pet(what, pet, name) { return plain(await commutePet(what, pet, name)); },
  // 54: 🏆 랭킹·명예의 전당 (탁구 서버) — 손님도 보기는 됨
  async board(course) { return plain(await commuteBoard(course)); },
  async fameJoin(course, name) { return plain(await commuteFameJoin(course, name)); },
  async fameRename(course, name) { return plain(await commuteFameRename(course, name)); },
  // 55 📦 이사 링크: 기다리는 데이터가 있나 · 미리 보기 · 옮기기 · 나중에(이 탭에서 다시 안 물음) / 끝났으면 버림
  movePending: () => (account.loggedIn && movePending() ? true : false),
  async movePeek() { const d = movePending(); return d ? plain(await commuteMove('peek', d)) : { status: 'none' }; },
  async moveGo() {
    const d = movePending();
    if (!d) return { status: 'none' };
    const r = await commuteMove('go', d);
    if (['ok', 'done', 'used', 'already', 'bad'].includes(r.status)) moveDrop();
    return { ...coinsChanged(r), ach: withAch(r.ach) };
  },
  moveLater() { moveDrop(); },
};
// 다른 사람이 보낸 소식 → '🚗 ○○님이 퇴근길을 처음 클리어했어요!' · '⏰ ○○님 출근길 무한모드 98.3초 신기록!'
const lastNews = new Map();
function onNews(m, p) {
  if (!p || !CM_COURSES.includes(m.c)) return;
  const now = performance.now();
  if (now - (lastNews.get(p.id ?? p.nick) ?? -1e9) < 5000) return; // 너무 자주 오면 무시
  lastNews.set(p.id ?? p.nick, now);
  if (m.a !== 'run') return;
  const name = CM_COURSE_NAME[m.c], rec = Number.isFinite(m.s) && m.s >= 60 && m.s < 3600 ? (Math.floor(m.s * 10) / 10).toFixed(1) : null;
  if (m.clear === 1 && rec) hud.toast(`🚗 ${p.nick}님이 ${name}을 처음 클리어! ⏰ 무한모드 ${rec}초 신기록`, 3600);
  else if (m.clear === 1) hud.toast(`🚗 ${p.nick}님이 ${name}을 처음 클리어했어요!`, 3200);
  else if (rec) hud.toast(`⏰ ${p.nick}님 ${name} 무한모드 ${rec}초 신기록!`, 3200);
}

export const commuteDebug = { go, open, close, get playing() { return !!cover; }, get signN() { return signN; }, get sign() { return sign; } };

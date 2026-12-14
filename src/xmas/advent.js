// 🎁 트리 아래 매일 선물 상자 (출석) — docs/dev/xmas.md 6단계
// - 트리 정면(남쪽, 처음 들어오는 쪽) 바닥에 큰 선물 상자 1개. 오늘 아직 안 열었으면 통통 튀고 금빛이 은은하게.
// - 누르면 상자 앞까지 걸어가서 유리 창: 오늘 열기 + 출석 도장판(1~10칸, 5·10번째는 특별 칸).
// - 규칙(서버 84_xmas_advent.sql · localServer.js): 한국 날짜 하루 1번 · N번째 = N×100코인 · 10번까지.
//   5번째 = 산타 흰 수염 · 10번째 = 산타 선물 뿌리기(사용자 확정 12/12, rewards.js·SQL 100) · 이미 가졌으면 대신 코인(고급 300 · 전설 1,000).
// - SEASON_XMAS=false면 아무것도 등록하지 않음 (DOM·네트워크·3D 0).
import * as THREE from 'three';
import { SEASON_XMAS } from './flag.js';
import { XMAS_GIFTS, giftName, giftKind } from './rewards.js';
import { canvasTex } from '../arena-kit.js';
import { account, xmasGiftOpen, xmasGiftSkipDay, xmasGiftStatus } from '../account.js';
import { playUI } from '../audio.js';
import { FOUNTAIN } from '../campusLayout.js';
import { hud } from '../ui/hud.js';
import { renderMe } from '../ui/login.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { IS_MOBILE, world } from '../ui/state.js';
import { watchIcons } from '../emojiIcons.js';

const MAX = 10;
const SPECIAL = [5, 10];
const coinOf = (n) => n * 100;
// 상자 자리: 트리 중심에서 남쪽(+z, 광장 입구 쪽)으로 3.45m — 트리 충돌 원(4.05m) 안이라 따로 막을 필요 없음
const BOX_R = 3.45;
const BOX = { x: FOUNTAIN[0], z: FOUNTAIN[1] + BOX_R };
const STAND = [BOX.x - 1.7, BOX.z + 1.1]; // 상자 왼쪽 앞 (캐릭터가 상자를 가리지 않게)

// 연말 포춘쿠키 (열 때 하나)
const FORTUNES = [
  '올해 제일 잘한 일은 여기까지 온 거예요. 수고했어요!',
  '오늘은 스매시가 잘 들어가는 날! 탁구대로 가 보세요.',
  '따뜻한 핫초코 한 잔 같은 하루가 될 거예요.',
  '누군가 당신 덕분에 웃고 있어요. 진짜로요.',
  '내년에는 랠리처럼 좋은 일이 길게 이어질 거예요.',
  '오늘 낚시를 하면 뜻밖의 손님이 올지도…?',
  '쉬는 시간은 짧아도 추억은 길어요.',
  '산타가 착한 아이 명단에 이름을 적었대요.',
  '눈싸움에서 이기는 비결: 먼저 던지기!',
  '작은 출석이 모여 큰 선물이 됩니다.',
  '오늘 처음 인사하는 사람이 좋은 친구가 될 거예요.',
  '힘든 날엔 트리 불빛을 잠깐 보고 가요.',
  '공이 네트에 걸려도 넘어갈 때가 있어요. 오늘이 그날!',
  '당신의 소원, 트리 꼭대기 별이 듣고 있어요.',
  '내일 상자는 오늘보다 100코인 더 무거워요.',
];

let status = null; // 서버 상태 { on, count, opened_today, days, max }
let loading = false;
let lastLoad = 0;
let loadedFor = null; // 누구 기준으로 불렀는지 (로그인 바뀌면 다시)
let loadAgain = false; // 불러오는 중에 다시 불러 달라고 했는지
let opening = false;
let justOpened = null; // 방금 연 결과 { n, coins, special, fortune }

// ───── 3D 상자 ─────
let box3d = null; // { group, body, lid, halo, badge, hit: Box3, lidOpen: 0~1, pop: 0 }

let SOFT = null;
const softTex = () => (SOFT ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,236,170,1)');
  gr.addColorStop(0.35, 'rgba(250,185,91,.55)');
  gr.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
}));
let BADGE = null;
const badgeTex = () => (BADGE ||= canvasTex(128, 128, (g) => {
  // 크림색 동그라미 + 빨간 선물 그림 (이모지 글꼴에 기대지 않음)
  g.fillStyle = '#FAFAFA';
  g.beginPath(); g.arc(64, 60, 50, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(52, 104); g.lineTo(76, 104); g.lineTo(64, 122); g.closePath(); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#BD4444';
  g.beginPath(); g.arc(64, 60, 50, 0, Math.PI * 2); g.stroke();
  // 12/13 사용자 지정 선물 색 (BD4444 677E61 FF9C4C FAFAFA 6E1A37)
  g.fillStyle = '#BD4444'; g.fillRect(38, 52, 52, 34); // 상자
  g.fillStyle = '#6E1A37'; g.fillRect(34, 42, 60, 13); // 뚜껑
  g.fillStyle = '#FAFAFA'; g.fillRect(59, 42, 10, 44); // 세로 리본
  g.fillStyle = '#BD4444'; g.beginPath(); g.ellipse(54, 36, 10, 7, -0.5, 0, Math.PI * 2); g.ellipse(74, 36, 10, 7, 0.5, 0, Math.PI * 2); g.fill(); // 매듭
}));

function buildBox() {
  const tree = world.plaza?.xmasTree;
  if (!tree?.group) return null;
  const g = new THREE.Group();
  g.position.set(0, 0, BOX_R); // 트리 그룹 안쪽 좌표 (트리 그룹 = FOUNTAIN 위치, 돌림 없음)
  g.rotation.y = 0.12;
  const W = 1.05, H = 0.78, LID = 0.2;
  // 12/13 사용자 지정 선물 색: 상자 BD4444 · 뚜껑 6E1A37 · 리본 FAFAFA
  const red = new THREE.MeshLambertMaterial({ color: 0xBD4444 });
  const lidM = new THREE.MeshLambertMaterial({ color: 0x6E1A37 });
  const rib = new THREE.MeshLambertMaterial({ color: 0xFAFAFA, emissive: 0x5a4a40, emissiveIntensity: 0.25 });
  const body = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(W, H, W), red);
  b.position.y = H / 2;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(W * 1.01, H * 1.005, 0.16), rib); r1.position.y = H / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, H * 1.005, W * 1.01), rib); r2.position.y = H / 2;
  body.add(b, r1, r2);
  // 뚜껑: 뒤쪽 모서리를 축으로 열림
  const lid = new THREE.Group();
  lid.position.set(0, H, -W / 2 - 0.03);
  const lidIn = new THREE.Group();
  lidIn.position.z = W / 2 + 0.03;
  const lb = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, LID, W + 0.1), lidM); lb.position.y = LID / 2;
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(W + 0.11, LID * 1.02, 0.16), rib); l1.position.y = LID / 2;
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, LID * 1.02, W + 0.11), rib); l2.position.y = LID / 2;
  // 리본 매듭 (고리 2개)
  const loopG = new THREE.TorusGeometry(0.17, 0.055, 6, 12);
  const k1 = new THREE.Mesh(loopG, rib); k1.position.set(-0.15, LID + 0.13, 0); k1.rotation.set(0, Math.PI / 2, 0.55);
  const k2 = new THREE.Mesh(loopG, rib); k2.position.set(0.15, LID + 0.13, 0); k2.rotation.set(0, Math.PI / 2, -0.55);
  lidIn.add(lb, l1, l2, k1, k2);
  lid.add(lidIn);
  body.add(lid);
  g.add(body);
  // 금빛 은은한 빛 (안 열었을 때만)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  halo.scale.set(2.6, 2.0, 1);
  halo.position.y = 0.55;
  // 머리 위 선물 표시
  const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(), transparent: true, depthWrite: false }));
  badge.scale.set(0.75, 0.75, 1);
  badge.position.y = 1.85;
  g.add(halo, badge);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.noCast = true; o.userData.noBake = true; } });
  tree.group.add(g);
  const hit = new THREE.Box3(
    new THREE.Vector3(BOX.x - 0.8, 0, BOX.z - 0.8),
    new THREE.Vector3(BOX.x + 0.8, 2.3, BOX.z + 0.8),
  );
  return { group: g, body, lid, halo, badge, hit, lidOpen: 0, pop: 0 };
}

const who = () => (account.loggedIn ? account.nick : '');
// 12/14: 지금 로그인한 사람의 상태일 때만 '열 수 있음' (로그인 전 상태가 남아 빨간 점이 뜨던 것)
const ready = () => !!status?.on && account.loggedIn && loadedFor === who() && !status.opened_today && (status.count || 0) < MAX;

const hitP = new THREE.Vector3();
let pickerAdded = false;
function addPicker() {
  if (pickerAdded || !plazaApi.view?.addPicker || !box3d) return;
  pickerAdded = true;
  plazaApi.view.addPicker((ray) => {
    if (!box3d?.group.visible) return null;
    if (!ray.intersectBox(box3d.hit, hitP)) return null;
    return { d: hitP.distanceTo(ray.origin), click: onBoxClick };
  });
}

function frame3d(dt, t) {
  if (!box3d) return;
  const want = ready();
  // 뚜껑: 오늘 열었으면 열린 채로, 아니면 닫힘
  const target = status?.opened_today ? 1 : 0;
  box3d.lidOpen += (target - box3d.lidOpen) * Math.min(1, dt * 5);
  box3d.pop = Math.max(0, box3d.pop - dt * 1.6);
  const popUp = Math.sin(Math.min(1, box3d.pop) * Math.PI) * 0.35;
  box3d.lid.rotation.x = -box3d.lidOpen * 1.95 - popUp;
  // 통통 튀기 (안 열었을 때)
  const bounce = want ? Math.abs(Math.sin(t * 3.2)) * 0.16 : 0;
  box3d.body.position.y = bounce;
  box3d.body.scale.set(1 + (want ? (0.16 - bounce) * 0.12 : 0), 1 - (want ? (0.16 - bounce) * 0.1 : 0), 1 + (want ? (0.16 - bounce) * 0.12 : 0));
  box3d.halo.visible = want || box3d.pop > 0;
  box3d.halo.material.opacity = want ? 0.42 + Math.sin(t * 2.4) * 0.14 : box3d.pop * 0.8;
  box3d.badge.visible = want;
  box3d.badge.position.y = 1.85 + Math.sin(t * 2.2) * 0.08;
}

// ───── 서버 ─────
async function load(force = false) {
  if (loading) { if (force) loadAgain = true; return; }
  if (!force && performance.now() - lastLoad < 60e3 && loadedFor === who()) return;
  loading = true;
  const asked = who(); // 물어본 때의 사람 — 답이 오는 사이 로그인하면 그 답은 '로그인 전' 것
  try {
    const r = await xmasGiftStatus();
    if (r) {
      status = r;
      loadedFor = asked;
      lastLoad = performance.now();
      render();
    }
  } finally {
    loading = false;
  }
  // 답이 오는 사이 로그인이 바뀌었거나, 기다리는 동안 새로 불러 달라고 했으면 한 번 더
  if (loadAgain || asked !== who()) { loadAgain = false; load(true); }
}

async function openGift() {
  if (opening) return;
  if (!account.loggedIn) { hud.toast('🔒 로그인하면 매일 선물 상자를 열 수 있어요!', 2400); return; }
  opening = true;
  render();
  try {
    const r = await xmasGiftOpen();
    if (r.status === 'ok') {
      const fortune = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      justOpened = { n: r.n, coins: r.coins, special: r.special, owned: !!r.already_owned, bonus: r.bonus || 0, fortune };
      playUI(SPECIAL.includes(r.n) ? 'legend' : 'coin');
      if (box3d) box3d.pop = 1;
      renderMe(); // 오른쪽 위 코인
      await load(true);
      import('../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
    } else if (r.status === 'already') { hud.toast('🎁 오늘 선물은 이미 열었어요. 내일 또 만나요!', 2200); await load(true); }
    else if (r.status === 'done') { hud.toast('🎉 10번 출석을 모두 마쳤어요!', 2200); await load(true); }
    else if (r.status === 'closed') hud.toast('🎁 선물 상자는 아직 준비 중이에요', 2200);
    else if (r.status === 'no_session') hud.toast('🔒 다시 로그인해 주세요', 2200);
    else hud.toast('선물 상자를 여는 중 문제가 생겼어요. 잠시 뒤 다시 눌러 주세요', 2400);
  } finally {
    opening = false;
    render();
  }
}

// ───── 🎁 오늘의 선물 창 (12/13 사용자 확정: 트리 소원 창에서 빼고 화면 위 🎁 버튼 + 따로 창) ─────
// 창 모양은 트리 소원 창과 같은 유리(#xmas-gift-pop, 같은 xw-* 칸). 화면 위 버튼·큰 상자 둘 다 여기로.
let pop = null;
let popOpen = false;
let topBtn = null;
let popFocus = false; // 상자를 눌러 열었으면 카메라를 상자 쪽으로 (위 버튼은 카메라 그대로)
const render = () => { if (popOpen) renderPop(); paintBtn(); };
// 상자가 왼쪽 아래, 창이 오른쪽에 오도록 하는 카메라 (상자를 눌러 열 때)
export function giftFocus() {
  const shift = IS_MOBILE ? 0 : 1.6;
  return { pos: [BOX.x - shift * 0.4, 3.1, BOX.z + 6.2], look: [BOX.x + shift, 1.0, BOX.z], rate: 4.5, dur: 0.45 };
}

function ensurePop() {
  if (pop) return pop;
  pop = document.createElement('div');
  pop.id = 'xmas-gift-pop';
  pop.className = 'xw-backdrop hidden';
  pop.innerHTML = '<div class="xw-card" role="dialog" aria-label="오늘의 선물"></div>';
  pop.addEventListener('click', (e) => { if (e.target === pop) closeGift(); });
  document.body.appendChild(pop);
  watchIcons(pop);
  return pop;
}
function renderPop() {
  const card = ensurePop().querySelector('.xw-card');
  card.innerHTML = `
    <div class="xw-head">
      <div class="xw-title"><span data-emoji>🎁</span> 오늘의 선물 <span class="xw-badge">출석 ${giftTab.badge()}</span></div>
      <button type="button" class="xw-close" aria-label="닫기" data-emoji>✕</button>
    </div>
    <div class="xw-body">${giftTab.html()}</div>`;
  card.querySelector('.xw-close').addEventListener('click', () => { playUI('click'); closeGift(); });
  giftTab.bind(card);
}
export function openGiftPop(focus = null) {
  ensurePop();
  popOpen = true;
  popFocus = !!focus;
  giftTab.enter();
  if (focus) {
    plazaApi.view?.setInput(false);
    plazaApi.view?.setFocus(focus);
  }
  pop.classList.remove('hidden');
  renderPop();
}
function closeGift() {
  if (!popOpen) return;
  popOpen = false;
  pop?.classList.add('hidden');
  if (popFocus) {
    plazaApi.view?.setFocus(null);
    plazaApi.view?.setInput(true);
    popFocus = false;
  }
}

// 화면 위 가운데 🎁 알약 (12/13 사용자: '이번 주 코인 +150%' 알림 자리 — 그 알림은 12/13에 끝남)
// 평일 쉬는 시간 '코인 +50%' 알림(#break-banner)이 같은 자리에 뜨면 그 오른쪽에 나란히 (좁은 화면은 아래)
function mountBtn() {
  if (topBtn) return;
  const banner = document.getElementById('break-banner');
  if (!banner) return;
  const btn = document.createElement('button');
  btn.id = 'pz-xmas-gift';
  btn.type = 'button';
  btn.className = 'pz-xmas-gift';
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    playUI('click');
    btn.blur();
    if (popOpen) closeGift(); else openGiftPop();
  });
  banner.insertAdjacentElement('afterend', btn);
  topBtn = btn;
  paintBtn();
}
let btnKey = '';
function paintBtn() {
  if (!topBtn) return;
  const on = ready();
  const n = status?.count || 0;
  const key = `${on}|${n}|${account.loggedIn}`;
  if (key !== btnKey) {
    btnKey = key;
    topBtn.classList.toggle('ready', on);
    topBtn.innerHTML = on
      ? '<span class="g-ico" data-emoji>🎁</span><b>오늘의 선물</b><span class="g-go">열기</span><i class="g-dot"></i>'
      : `<span class="g-ico" data-emoji>🎁</span><b>오늘의 선물</b><span class="g-n">${account.loggedIn ? `출석 ${n} / ${MAX}` : '로그인하면 받아요'}</span>`;
    watchIcons(topBtn);
  }
}
// 쉬는 시간 알림과 겹치지 않게 (매 프레임, 알림이 보일 때만 자리 계산)
function placeBtn() {
  if (!topBtn) return;
  const banner = document.getElementById('break-banner');
  const shown = banner && !banner.classList.contains('hidden') && banner.offsetParent;
  if (!shown) { if (topBtn.style.left) topBtn.removeAttribute('style'); return; }
  const r = banner.getBoundingClientRect(), pr = topBtn.offsetParent?.getBoundingClientRect() || { left: 0, top: 0 };
  // 화면 글자 80%(uiScale.css zoom)면 화면 좌표와 style px가 달라서 비율로 나눔
  const k = (topBtn.getBoundingClientRect().width / (topBtn.offsetWidth || 1)) || 1;
  const w = topBtn.offsetWidth * k, h = topBtn.offsetHeight * k;
  const me = document.querySelector('#lobby .lb-me')?.getBoundingClientRect();
  const limit = Math.min(innerWidth - 8, me && me.width ? me.left - 10 : innerWidth);
  if (r.right + 10 + w < limit) { // 오른쪽에 자리 있으면 나란히 (내 정보 창은 피해서)
    topBtn.style.left = `${(r.right + 10 - pr.left) / k}px`;
    topBtn.style.top = `${(r.top + (r.height - h) / 2 - pr.top) / k}px`;
  } else { // 좁으면 알림 아래
    topBtn.style.left = `${(r.left + r.width / 2 - w / 2 - pr.left) / k}px`;
    topBtn.style.top = `${(r.bottom + 6 - pr.top) / k}px`;
  }
  topBtn.style.transform = 'none';
}

const mmdd = (d) => { const s = String(d || ''); return s.length >= 10 ? `${+s.slice(5, 7)}/${+s.slice(8, 10)}` : ''; };

export const giftTab = {
  // 탭을 열 때마다: 지난 결과 지우고 서버 상태 다시
  enter() { justOpened = null; load(true); },
  badge: () => `${status?.count || 0} / ${MAX}`,
  dot: () => ready(),
  html() {
    const st = status;
    const count = st?.count || 0;
    const days = new Map((st?.days || []).map((d) => [d.n, d]));
    const nextN = Math.min(MAX, count + 1);
    const cells = Array.from({ length: MAX }, (_, i) => {
      const n = i + 1, d = days.get(n), sp = SPECIAL.includes(n);
      const isNext = !d && n === nextN && ready();
      const cls = ['xa-cell', d ? 'done' : '', sp ? 'sp' : '', isNext ? 'next' : '', justOpened?.n === n ? 'fresh' : ''].filter(Boolean).join(' ');
      return `<div class="${cls}">
      <div class="xa-n">${n}번째</div>
      <div class="xa-c">${coinOf(n).toLocaleString()}</div>
      ${sp ? `<div class="xa-sp">+ ${giftName(XMAS_GIFTS[n])}</div>` : ''}
      ${d ? `<div class="xa-stamp"><span data-emoji>🎄</span><b>${mmdd(d.day)}</b></div>` : ''}
    </div>`;
    }).join('');

    let main;
    if (justOpened) {
      const sp = SPECIAL.includes(justOpened.n);
      main = `<div class="xa-result">
      <div class="xa-got">+${(justOpened.coins + justOpened.bonus).toLocaleString()} <span>코인</span></div>
      <div class="xa-sub">${justOpened.n}번째 출석 도장 쾅!${sp ? ' · 특별 칸 달성' : ''}</div>
      ${justOpened.special ? (justOpened.owned
        ? `<div class="xa-gift">🎁 ${giftName(justOpened.special)}<small>이미 가지고 있어서 대신 <b>${justOpened.bonus.toLocaleString()}코인</b>을 더 넣었어요</small></div>`
        : `<div class="xa-gift">🎁 ${giftName(justOpened.special)} 받았어요!<small>${justOpened.special === 'sleigh' ? '09시 차고에서 고를 수 있어요' : `꾸미기 → ${giftKind(justOpened.special)}에서 낄 수 있어요`}</small></div>`) : ''}
      <div class="xa-fortune"><span class="xa-cookie" data-emoji>🥠</span><span>${justOpened.fortune}</span></div>
    </div>`;
    } else if (!st) {
      main = '<div class="xa-msg">불러오는 중…</div>';
    } else if (!account.loggedIn) {
      main = '<div class="xa-msg">🔒 로그인하면 매일 선물 상자를 열 수 있어요</div>';
    } else if (!st.on) {
      main = '<div class="xa-msg">선물 상자는 아직 준비 중이에요. 조금만 기다려 주세요!</div>';
    } else if (count >= MAX) {
      main = '<div class="xa-msg">10번 출석을 모두 마쳤어요. 메리 크리스마스!</div>';
    } else if (st.opened_today) {
      main = `<div class="xa-msg">오늘 선물은 받았어요. 내일은 <b>${coinOf(nextN).toLocaleString()}코인</b> 상자가 기다려요!</div>`;
    } else {
      main = `<button type="button" class="xa-open"${opening ? ' disabled' : ''}>🎁 ${opening ? '여는 중…' : `오늘의 선물 열기 · ${coinOf(nextN).toLocaleString()}코인`}</button>`;
    }
    return `<div class="xa-wrap">
    <div class="xa-desc">트리 아래 선물 상자는 하루 한 번 열 수 있어요. 열 때마다 100코인씩 더 커지고, 5번째엔 ${giftName(XMAS_GIFTS[5])}, 10번째엔 ${giftName(XMAS_GIFTS[10])}도 들어 있어요.</div>
    <div class="xa-main">${main}</div>
    <div class="xa-board">${cells}</div></div>`;
  },
  bind(card) {
    card.querySelector('.xa-open')?.addEventListener('click', () => openGift());
  },
};

function onBoxClick() {
  plazaApi.walkNear(STAND, () => openGiftPop(giftFocus()));
}

if (SEASON_XMAS) {
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && popOpen) closeGift(); });
  let lastT = 0;
  registerAddon({
    id: 'xmas_advent',
    frame() {
      if (!topBtn) mountBtn();
      placeBtn();
      if (!box3d && world.plaza?.xmasTree) box3d = buildBox();
      addPicker();
      const t = performance.now() / 1000;
      const dt = Math.min(0.1, lastT ? t - lastT : 0.016);
      lastT = t;
      if (box3d) {
        box3d.group.visible = true;
        frame3d(dt, t);
      }
      if (loadedFor !== who() || performance.now() - lastLoad > 5 * 60e3) load();
    },
  });
}

export const xmasAdventDebug = SEASON_XMAS ? {
  open: () => openGiftPop(giftFocus()),
  openTop: () => openGiftPop(),
  close: () => closeGift(),
  reload: () => load(true),
  skipDay: async () => { const r = await xmasGiftSkipDay(); await load(true); return r; },
  get status() { return status; },
} : null;

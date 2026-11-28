// 광장 물건 상호작용 ④ (docs/dev/plaza.md 10장): ⛲ 분수 동전 · 🔭 망원경 — 둘 다 1코인 (서버 supabase/50_plaza_fountain.sql)
//  · ⛲ 분수를 누르면 가장자리까지 걸어가서 탁구공(동전)을 던져 '퐁당' → 오늘의 한마디. 5%로 🍀 행운(10분 모든 코인 +30%, 하루 3번까지 — 서버가 정함)
//  · 🔭 전망대 망원경을 누르면 앞에 서서 30초 동안 바다를 크게 봄(끌어서 둘러보기 · 휠로 확대) + 🐬 돌고래 찾기
//    + 다음 쉬는 시간 🔥 대박 물고기 미리 보기 (시세는 회차 씨앗으로 정해져 있어 화면이 계산 — market.js nextPeriod·prices)
//  · 내 화면에서만 (던진 공·돌고래는 남에게 안 보임, 네트워크 0). 로그인해야 씀
import * as THREE from 'three';
import { account, plazaBuy, srvNow } from '../../account.js';
import { playUI } from '../../audio.js';
import { DECK, FOUNTAIN, SEA_Y, SPOTS } from '../../campusLayout.js';
import { DECK_TELE_Z } from '../../campusProps.js';
import { hud } from '../../ui/hud.js';
import { $, world } from '../../ui/state.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { CATCH, GENRE_LABEL } from '../fishing/rules.js';
import { nextPeriod, periodLabel, prices } from '../fishing/market.js';
import { PLAZA_USE } from './rules.js';
import { bought } from './plazaProps.js';

// ── ⛲ 분수 ──
export const WISHES = [
  '오늘은 스매시가 잘 들어가는 날!', '쉬는 시간 10분이 1시간처럼 알차게 ⏳', '옆 사람에게 먼저 인사하면 좋은 일이 생겨요 👋',
  '오늘 첫 랠리는 길게 이어질 거예요 🏓', '모르는 건 물어보면 반은 배운 거예요', '물 한 잔 마시고 하면 더 잘 맞아요 💧',
  '오늘의 행운 숫자: 11 (탁구 한 게임 점수!)', '실수해도 괜찮아요, 다음 공이 또 와요', '점심 메뉴 고르기가 오늘의 최대 난관 🍱',
  '퍼펙트 3연속, 오늘이라면 할 수 있어요 ✨', '김제빵 빵집에 들르면 좋은 일이 생길지도 🥖', '어깨 한 번 쭉 펴고! 🙆',
  '오늘 배운 것 하나만 기억해도 성공이에요', '물고기가 오늘따라 잘 물 것 같은 예감 🎣', '함께 치면 두 배로 재밌어요',
  '공이 빠르면 한 박자 늦게, 느리면 한 박자 빨리', '지금 이 순간도 연습이에요 💪', '오늘은 뽑기 운이 좋을지도…? 🎁',
  '꾸준함이 최고의 기술!', '웃으면서 치면 공도 웃으며 돌아와요 😊', '집중력 +10 버프를 받았어요 🧠', '오늘 수업, 생각보다 금방 끝나요 🕔',
];
const F = { x: FOUNTAIN[0], z: FOUNTAIN[1], stand: 4.35, water: 0.6 }; // 서는 거리(걷기 막는 원 4.05 바로 밖) · 물 높이
let throwing = null; // { ball, from, to, t0, r, plopped, ring, drops }
const ballM = new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.35 });
const ringM = new THREE.MeshBasicMaterial({ color: 0xe8f7ff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
const dropM = new THREE.MeshBasicMaterial({ color: 0xd9f2ff, transparent: true, opacity: 0.9 });
function onFountain() {
  if (!account.loggedIn) { hud.toast(`🔒 로그인하면 동전을 던질 수 있어요 (⛲ ${PLAZA_USE.coin.price}코인 · 가끔 🍀 행운)`, 2400); return; }
  const p = plazaApi.pos(), dx = p[0] - F.x, dz = p[1] - F.z, L = Math.hypot(dx, dz) || 1;
  const u = [dx / L, dz / L], stand = [F.x + u[0] * F.stand, F.z + u[1] * F.stand];
  plazaApi.walkNear(stand, async () => {
    if (throwing) return;
    playUI('click');
    const r = await plazaBuy('coin');
    if (!bought(r)) return;
    const me = plazaApi.view.figs.get(plazaApi.myId());
    const from = new THREE.Vector3(0.3, 1.1, -0.3);
    if (me) { me.c.body.localToWorld(from); plazaApi.view.root.worldToLocal(from); }
    const side = (Math.random() - 0.5) * 1.2, rr = 1.9 + Math.random() * 0.8; // 바깥 연못 (둥근 돌 단 2.02 ~ 테두리 3.0 사이)
    const to = new THREE.Vector3(F.x + u[0] * rr - u[1] * side * 0.5, F.water, F.z + u[1] * rr + u[0] * side * 0.5);
    if (Math.hypot(to.x - F.x, to.z - F.z) < 2.15) { const k = 2.3 / Math.hypot(to.x - F.x, to.z - F.z); to.x = F.x + (to.x - F.x) * k; to.z = F.z + (to.z - F.z) * k; }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), ballM);
    ball.position.copy(from); plazaApi.view.root.add(ball);
    throwing = { ball, from, to, t0: performance.now() / 1000, r, plopped: false, ring: null, drops: [] };
  });
}
const THROW = { fly: 0.85, apex: 1.3, after: 2.2 };
function throwFrame(rt) {
  const T = throwing;
  if (!T) return;
  const a = rt - T.t0, root = plazaApi.view.root;
  if (a < THROW.fly) {
    const k = a / THROW.fly;
    T.ball.position.lerpVectors(T.from, T.to, k); T.ball.position.y += Math.sin(k * Math.PI) * THROW.apex;
    T.ball.rotation.x += 0.3;
    return;
  }
  if (!T.plopped) {
    T.plopped = true;
    playUI('plop');
    T.ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 32), ringM.clone()); T.ring.rotation.x = -Math.PI / 2; T.ring.position.copy(T.to).setY(F.water + 0.02); root.add(T.ring);
    for (let i = 0; i < 7; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), dropM); d.position.copy(T.to);
      const an = (i / 7) * Math.PI * 2; d.userData.v = [Math.cos(an) * 0.7, 1.6 + Math.random() * 0.8, Math.sin(an) * 0.7]; root.add(d); T.drops.push(d);
    }
    const wish = WISHES[(Math.random() * WISHES.length) | 0];
    plazaApi.view.spotSay({ id: 'fountain', x: F.x, z: F.z }, T.r.luck ? '🍀 행운이 퐁당! 10분 동안 모든 코인 +30%' : '⛲ ' + wish, 4.3);
    if (T.r.luck) { playUI('legend'); hud.toast('🍀 행운! 10분 동안 대결·혼자 하기·낚시 판매 코인 +30% (먹던 간식 효과는 바뀌어요)', 3600); }
  }
  const b = a - THROW.fly;
  T.ball.position.y = F.water - Math.min(0.3, b * 0.25); // 천천히 가라앉음
  T.ball.visible = b < 1.2;
  const k = Math.min(1, b / 1.1);
  T.ring.scale.setScalar(1 + k * 7); T.ring.material.opacity = 0.8 * (1 - k);
  for (const d of T.drops) { const v = d.userData.v; d.position.set(T.to.x + v[0] * b, T.to.y + v[1] * b - 4.9 * b * b, T.to.z + v[2] * b); d.visible = d.position.y > F.water - 0.05; }
  if (b > THROW.after) {
    for (const o of [T.ball, T.ring, ...T.drops]) { root.remove(o); o.geometry.dispose(); }
    T.ring.material.dispose();
    throwing = null;
  }
}

// ── 🔭 망원경 ──
const TZ = SPOTS.deck.z + DECK_TELE_Z(DECK.z1 - DECK.z0), EYE_Y = DECK.h + 1.45;
export const SCOPE = { life: 30, fov: [16, 6, 26], yaw: 1.0, pitch: [-0.3, 0.08] }; // 초 · 화각 [처음, 가장 크게, 가장 작게] · 둘러보는 폭(라디안)
let scope = null; // { x, t0, yaw, pitch, fov, found, el, dol }
const css = document.createElement('style');
css.textContent = `
#scope-view { position: fixed; inset: 0; z-index: 1000; pointer-events: none; transition: opacity .4s; opacity: 0; }
#scope-view.on { opacity: 1; }
body.scope-on #lobby { visibility: hidden; } /* 내 정보·미션 카드 등은 망원경 보는 동안 숨김 */
#scope-view svg { position: absolute; inset: 0; width: 100%; height: 100%; }
#scope-view .top { position: absolute; left: 50%; top: 16px; transform: translateX(-50%); display: flex; gap: 8px; align-items: center; pointer-events: auto;
  background: rgba(43,42,51,.6); color: #fff; border-radius: 999px; padding: 6px 8px 6px 14px; font: 700 14px/1.2 'Pretendard Variable', system-ui, sans-serif; backdrop-filter: blur(8px); white-space: nowrap; }
#scope-view .top button { border: 0; border-radius: 999px; background: #e0333c; color: #fff; font: inherit; padding: 4px 12px; cursor: pointer; }
#scope-view .card { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); width: min(380px, calc(100vw - 32px)); text-align: center;
  background: rgba(255,255,255,.22); border: 1px solid rgba(255,255,255,.55); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-radius: 18px; color: #fff; padding: 10px 12px;
  font: 600 14px/1.45 'Pretendard Variable', system-ui, sans-serif; text-shadow: 0 1px 2px rgba(0,0,0,.35); }
#scope-view .card b { font-family: Jua, sans-serif; font-weight: normal; font-size: 19px; }
#scope-view .found { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%) scale(.6); font: 30px Jua, sans-serif; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.5); opacity: 0; transition: .25s; }
#scope-view .found.pop { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;
document.head.appendChild(css);
function jackpotNote() {
  const np = nextPeriod(srvNow()), id = prices(np).jackpot, f = CATCH[id];
  const where = { jazz: '가운데 앞 판', ballad: '서쪽 팔', rock: '동쪽 팔' }[f.genre];
  const today = Math.floor((srvNow() + 9 * 3600e3) / 86400e3);
  const when = np.day === today ? `오늘 ${periodLabel(np)}` : np.day === today + 1 ? `내일 ${periodLabel(np)}` : `다음 평일 ${periodLabel(np)}`;
  return `🔭 저 멀리 보이는 다음 시세 (${when})<br><b>🔥 대박 = ${f.emoji} ${f.name}</b><br>${GENRE_LABEL[f.genre]} 자리(${where})에서 잘 나와요`;
}
function onScope(sp) {
  if (scope) return;
  if (!account.loggedIn) { hud.toast(`🔒 로그인하면 망원경을 볼 수 있어요 (🔭 ${PLAZA_USE.scope.price}코인 · 다음 대박 물고기 미리 보기)`, 2400); return; }
  const stand = [sp.x, sp.z - 0.8];
  plazaApi.walkNear(stand, async () => {
    if (scope) return;
    playUI('click');
    const r = await plazaBuy('scope');
    if (!bought(r)) return;
    startScope(sp.x);
  });
}
function startScope(x) {
  const el = document.createElement('div'); el.id = 'scope-view';
  el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><defs><mask id="scope-holes"><rect x="-200" y="-200" width="500" height="500" fill="#fff"/><circle cx="35" cy="50" r="24"/><circle cx="65" cy="50" r="24"/></mask></defs><rect x="-200" y="-200" width="500" height="500" fill="#0b1420" fill-opacity=".95" mask="url(#scope-holes)"/></svg><div class="top"><span class="t">🔭 ${SCOPE.life}초</span><span class="n">🐬 0마리</span><span>· 끌어서 둘러보기</span><button>그만 보기</button></div><div class="card">${jackpotNote()}</div><div class="found">🐬 찾았다!</div>`;
  el.querySelector('button').onclick = () => stopScope();
  el.querySelector('.top').addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  document.body.classList.add('scope-on');
  scope = { x, t0: performance.now() / 1000, yaw: 0, pitch: -0.12, fov: 40, found: 0, el, dol: [], nextDol: 1.2, drag: null, leftShown: -1 };
  plazaApi.view.setCamOff(true);
  plazaApi.sendInfo();
}
function stopScope() {
  if (!scope) return;
  const s = scope;
  scope = null;
  s.el.classList.remove('on'); setTimeout(() => s.el.remove(), 450);
  document.body.classList.remove('scope-on');
  for (const d of s.dol) plazaApi.view.root.remove(d.g);
  const look = new THREE.Vector3(0, 0, -1).applyQuaternion(world.camera.quaternion).multiplyScalar(30).add(world.camera.position);
  plazaApi.view.blendFrom(world.camera.position, look, world.camera.fov, 0.9);
  plazaApi.view.setCamOff(false);
  if (s.found) hud.toast(`🐬 돌고래 ${s.found}마리를 찾았어요!`, 2200);
}
// 끌어서 둘러보기 · 휠/두 손가락으로 확대
const cv = $('c');
cv.addEventListener('pointerdown', (e) => { if (!scope) return; scope.drag = [e.clientX, e.clientY]; });
addEventListener('pointermove', (e) => {
  if (!scope?.drag) return;
  const k = (scope.fov / 40) * 0.006;
  scope.yaw = Math.max(-SCOPE.yaw, Math.min(SCOPE.yaw, scope.yaw - (e.clientX - scope.drag[0]) * k));
  scope.pitch = Math.max(SCOPE.pitch[0], Math.min(SCOPE.pitch[1], scope.pitch + (e.clientY - scope.drag[1]) * k));
  scope.drag = [e.clientX, e.clientY];
});
addEventListener('pointerup', () => { if (scope) scope.drag = null; });
cv.addEventListener('wheel', (e) => { if (!scope) return; scope.zoom = Math.max(SCOPE.fov[1], Math.min(SCOPE.fov[2], (scope.zoom ?? SCOPE.fov[0]) * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: true });

// 돌고래 (회색빛 파랑 몸 + 흰 배 + 등지느러미 + 꼬리) — 멀리 있어서 2배 크기
function dolphin() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x6f8fae, roughness: 0.5 }), w = new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.5, 6, 12), m); body.rotation.x = Math.PI / 2; g.add(body);
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2, 6, 10), w); belly.rotation.x = Math.PI / 2; belly.position.y = -0.1; g.add(belly);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 10), m); nose.rotation.x = Math.PI / 2; nose.position.z = 1.2; g.add(nose);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), m); fin.position.set(0, 0.42, -0.1); fin.rotation.x = -0.5; g.add(fin);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), m); tail.position.z = -1.15; g.add(tail);
  g.scale.setScalar(2);
  return g;
}
const DOL = { dur: 1.6, high: 7 };
const tmpV = new THREE.Vector3(), fwd = new THREE.Vector3();
function scopeFrame(rt, dt) {
  const s = scope;
  if (!s) return;
  const a = rt - s.t0, left = Math.max(0, Math.ceil(SCOPE.life - a));
  if (left !== s.leftShown) { s.leftShown = left; s.el.querySelector('.t').textContent = `🔭 ${left}초`; }
  if (a > SCOPE.life) { stopScope(); return; }
  // 카메라: 망원경 눈 대는 곳 → 바다(+z). 처음 0.6초 동안 확대
  const want = s.zoom ?? SCOPE.fov[0];
  s.fov += (Math.min(40, want) - s.fov) * (1 - Math.exp(-dt * (a < 0.6 ? 6 : 10)));
  const cam = world.camera;
  cam.position.set(s.x, EYE_Y, TZ + 0.45); // 렌즈 바로 앞 (망원경 머리가 시야를 가리지 않게)
  cam.rotation.set(0, 0, 0, 'YXZ');
  cam.rotation.order = 'YXZ'; cam.rotation.y = Math.PI + s.yaw; cam.rotation.x = s.pitch; // 카메라 앞 = −z → 반 바퀴 돌려 +z(바다)
  if (Math.abs(cam.fov - s.fov) > 0.01) { cam.fov = s.fov; cam.updateProjectionMatrix(); }
  // 🐬 돌고래: 2~4초마다 시야 근처 어딘가(30~80m — 더 멀면 광장 안개에 가려짐)에서 한 번 점프
  s.nextDol -= dt;
  if (s.nextDol <= 0) {
    s.nextDol = 2 + Math.random() * 2;
    const g = dolphin(), an = s.yaw + (Math.random() - 0.5) * 1.1, dist = 30 + Math.random() * 50, dir = Math.random() < 0.5 ? 1 : -1;
    const x = s.x - Math.sin(an) * dist, z = TZ + Math.cos(an) * dist;
    plazaApi.view.root.add(g);
    s.dol.push({ g, x, z, t0: a, dir, seen: false });
  }
  cam.getWorldDirection(fwd);
  for (let i = s.dol.length - 1; i >= 0; i--) {
    const d = s.dol[i], k = (a - d.t0) / DOL.dur;
    if (k > 1) { plazaApi.view.root.remove(d.g); s.dol.splice(i, 1); continue; }
    const span = 9;
    d.g.position.set(d.x + d.dir * (k - 0.5) * span, SEA_Y - 1 + Math.sin(k * Math.PI) * DOL.high, d.z);
    d.g.rotation.set(0, d.dir * Math.PI / 2, 0); d.g.rotateX(-Math.cos(k * Math.PI) * 0.9);
    // 찾기: 화면 가운데쯤(시야의 40% 안)에서 물 위로 뛰어오른 돌고래
    if (!d.seen && d.g.position.y > SEA_Y + 0.5) {
      tmpV.copy(d.g.position).sub(cam.position).normalize();
      if (tmpV.angleTo(fwd) < THREE.MathUtils.degToRad(cam.fov) * 0.4) {
        d.seen = true; s.found++;
        s.el.querySelector('.n').textContent = `🐬 ${s.found}마리`;
        const f = s.el.querySelector('.found'); f.classList.add('pop'); setTimeout(() => f.classList.remove('pop'), 900);
        playUI('coin');
      }
    }
  }
}

// ── 매 프레임 ──
let lastRt = 0;
function frame() {
  const rt = performance.now() / 1000, dt = Math.min(0.1, rt - (lastRt || rt));
  lastRt = rt;
  throwFrame(rt);
  scopeFrame(rt, dt);
}
function hidden() { if (scope) stopScope(); }

registerAddon({
  id: 'sights',
  spots: { fountain: onFountain, scope: onScope },
  takesOver: () => !!scope, // 망원경 보는 동안: 광장 걷기 멈춤 · 내 캐릭터 숨김(눈 대고 있음)
  frame,
  hidden,
});
export const sightsDebug = { onFountain, onScope, startScope, stopScope, jackpotNote, get scope() { return scope; }, WISHES, SCOPE };

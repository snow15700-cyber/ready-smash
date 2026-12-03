// 😎 감정표현 (docs/dev/emotes.md, 목록 = docs/dev/emotes.xlsx). 1단계: 일반 9개(멈춘 포즈) — 보기만 다름(판정·네트워크 그대로)
// 캐릭터 앞 = -z, 캐릭터 오른쪽 = +x(탁구채 손). 모든 자리는 char.body 기준(몸이 기울면 손도 같이 기울어짐)
// 떠 있는 손(hands.md)은 감정표현 동안 손가락이 돋은 손(브이·엄지·쫙 …)으로 바뀌고, 탁구채는 잠깐 숨김(사용자 12/3) — 끝나면 원래대로
// 얼굴은 비워 둠: 각자 낀 얼굴 아이템 그대로(사용자 12/3)
import * as THREE from 'three';
import { HAND_R } from './hands.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const easeOutBack = (k) => { const c = 1.6; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

// ── 손가락이 돋은 손. 반지름 HAND_R(4.5cm) 동그란 손 + 작은 손가락(캡슐)
// 손 기준: 손가락 = +y, 손바닥 = -z(앞), side = +1 오른손 / -1 왼손 (엄지는 몸 안쪽)
// kind: ball 공(지금 손) · fist 주먹 · v 브이 · thumb 엄지 · open 쫙 · point 가리키기 · heart 손 하트 반쪽
const R = HAND_R, FR = R * 0.3; // 손가락 굵기
const capGeo = new Map();
const cap = (len) => { const k = len.toFixed(4); if (!capGeo.has(k)) capGeo.set(k, new THREE.CapsuleGeometry(FR, len, 4, 8)); return capGeo.get(k); };
const palmGeo = new THREE.SphereGeometry(1, 20, 14);
const rollGeo = new THREE.CapsuleGeometry(R * 0.2, R * 0.75, 4, 8); // 주먹의 접은 손가락 한 줄
const thumbGeo = new THREE.CapsuleGeometry(R * 0.42, R * 0.95, 4, 10); // 굵은 엄지
export function makeHand(kind, side = 1, color = '#f6f5f1') {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color });
  const palm = new THREE.Mesh(palmGeo, m); palm.scale.setScalar(R); g.add(palm);
  const fingers = new THREE.Group(); g.add(fingers); // 감정표현이 시작되면 쑥 돋아남 (scale 0 → 1)
  // 손가락 하나: 뿌리 (x, y, z)에서 각도 a(z축, + = 바깥/-x쪽)로 len만큼
  const f = (x, y, z, a, len, rx = 0) => {
    const o = new THREE.Group(); o.position.set(x * side, y, z); o.rotation.set(rx, 0, a * side);
    const c = new THREE.Mesh(cap(len), m); c.position.y = len / 2; o.add(c); fingers.add(o); return o;
  };
  const thumbIn = (a = 0.9, len = R * 0.55) => f(-R * 0.75, R * 0.05, -R * 0.15, a, len); // 몸 안쪽으로 접은 엄지
  // 주먹: 살짝 네모난 손 + 앞쪽에 접은 손가락 4줄(가로 둥근 막대) — 앞에서 보면 '주먹'으로 읽힘
  const fist = () => {
    palm.scale.set(R * 1.0, R * 1.08, R * 0.9);
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(rollGeo, m); o.rotation.z = Math.PI / 2;
      o.position.set(R * 0.12 * side, R * (0.5 - i * 0.33), -R * 0.62); fingers.add(o);
    }
  };
  // 굵은 엄지 (굵기 = 손가락의 1.4배) — 뿌리 (x, y)에서 방향 a(z축)로
  const bigThumb = (x, y, a) => {
    const o = new THREE.Group(); o.position.set(x * side, y, -R * 0.15); o.rotation.z = a * side;
    const c = new THREE.Mesh(thumbGeo, m); c.position.y = R * 0.65; o.add(c); fingers.add(o); return o;
  };
  if (kind === 'fist') { fist(); bigThumb(-R * 0.55, R * 0.1, 1.9).position.z = -R * 0.75; }
  else if (kind === 'v') { f(-R * 0.25, R * 0.7, 0, 0.22, R * 1.35); f(R * 0.25, R * 0.7, 0, -0.22, R * 1.35); thumbIn(1.6, R * 0.4); }
  else if (kind === 'thumb') { fist(); bigThumb(-R * 0.35, R * 0.75, 0.12); } // 따봉: 주먹 위로 굵은 엄지가 곧게
  else if (kind === 'open') { [-0.75, -0.25, 0.25, 0.75].forEach((x, i) => f(x * R, R * 0.7, 0, -0.18 + i * 0.12, R * (i === 1 || i === 2 ? 1.15 : 0.95))); thumbIn(1.0, R * 0.8); }
  else if (kind === 'point') { f(-R * 0.15, R * 0.7, 0, 0, R * 1.4); thumbIn(1.4, R * 0.45); }
  else if (kind === 'heart') { // 하트 반쪽: 손가락 묶음이 위로 둥글게 말려 하트 윗부분 · 엄지가 아래 뾰족한 끝으로 (양손을 맞대면 하트 한 개)
    const P = (x, y) => new THREE.Vector3(x * side, y, 0);
    const tube = (pts, rad) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, rad, 8), m); fingers.add(o); const cap = (v) => { const e = new THREE.Mesh(palmGeo, m); e.scale.setScalar(rad); e.position.copy(v); fingers.add(e); }; cap(pts.at(-1)); return o; };
    // 손 = 하트 바깥 옆. 하트 가운데는 손에서 안쪽(-x)으로 8.5cm
    tube([P(0, 0), P(0.004, 0.045), P(-0.025, 0.08), P(-0.06, 0.078), P(-0.082, 0.045)], R * 0.38);
    tube([P(-0.004, -0.02), P(-0.04, -0.05), P(-0.082, -0.075)], R * 0.32);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { kind, fingers, palm, mat: m };
  fingers.scale.setScalar(0.001);
  return g;
}

// ── 막대기 팔 (1번 자세만, 사용자 12/3): 어깨 → 팔꿈치 → 손. 매 프레임 두 점 사이로 늘임
const segGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
segGeo.translate(0, 0.5, 0);
const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
function makeStickArm(parent, color) {
  const m = new THREE.MeshLambertMaterial({ color });
  const a = new THREE.Mesh(segGeo, m), b = new THREE.Mesh(segGeo, m), knee = new THREE.Mesh(palmGeo, m);
  for (const o of [a, b, knee]) { o.castShadow = true; parent.add(o); }
  const seg = (o, p, q, r) => { tmp.subVectors(q, p); const len = tmp.length(); o.position.copy(p); o.quaternion.setFromUnitVectors(UP, tmp.normalize()); o.scale.set(r, Math.max(len, 0.001), r); };
  return {
    set(sh, el, ha, r) { seg(a, sh, el, r); seg(b, el, ha, r); knee.position.copy(el); knee.scale.setScalar(r); },
    remove() { for (const o of [a, b, knee]) parent.remove(o); m.dispose(); },
  };
}

// ── 몸 기울이기: 허리쯤(pivotY)을 축으로 돌림 (발 기준으로 돌리면 통째로 넘어지는 것처럼 보임)
const eul = new THREE.Euler(), piv = new THREE.Vector3();
function tilt(body, rx = 0, rz = 0, ry = 0, pivotY = 0.4) {
  body.rotation.set(rx, ry, rz);
  eul.set(rx, ry, rz);
  piv.set(0, pivotY, 0).applyEuler(eul);
  body.position.set(-piv.x, pivotY - piv.y, -piv.z);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 자신만만: 손 자리와 '엄지 끝이 등 한가운데를 향하는' 회전 (엄지 = 손 +y, 주먹 앞면 -z는 보는 사람(등 뒤 +z) 쪽으로)
const BACK_HAND = V(0.22, 1.02, 0.3), BACK_MID = V(0, 0.74, 0.19);
const BACK_ROT = (() => {
  const y = BACK_MID.clone().sub(BACK_HAND).normalize();
  const z = V(0, 0, -1).addScaledVector(y, y.z).normalize(); // 손 +z = 몸 쪽(-z) → 주먹 앞면이 등 뒤를 봄
  const x = new THREE.Vector3().crossVectors(y, z);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return [e.x, e.y, e.z];
})();

// ── 감정표현 목록. no = 엑셀 번호
// hands: [왼손, 오른손] 모양 (null = 그 손은 안 바꿈 — 탁구채 번쩍의 오른손처럼 탁구채를 쥠)
// paddle: 'hide' 숨김 · 'raise' 탁구채 쥐고 움직임 · go: 포즈로 가는 시간(초)
// pose(c, k, t): k = 0(서 있기) → 1(포즈). c.L·c.R = 손 { to(pos, rot) }, c.body, c.char
export const EMOTES = {
  v: { no: 1, name: '브이', emo: '✌️', grade: 'common', hands: ['ball', 'v'],
    pose(c, k, t) {
      tilt(c.body, 0, -0.09 * k);
      c.R.to(V(0.21, 1.16, -0.15), [0, 0, -0.25 + Math.sin(t * 5) * 0.05 * k]);
      c.L.rest();
    } },
  thumb: { no: 2, name: '엄지 척', emo: '👍', grade: 'common', hands: ['ball', 'thumb'],
    pose(c, k, t) {
      tilt(c.body, 0.08 * k);
      c.R.to(V(0.09, 0.95, -0.34), [0, 0, 0.08]);
      c.L.rest(); // 반대 손은 기본 손 (12/3 사용자)
    } },
  heart: { no: 3, name: '머리 위 손 하트', emo: '🫶', grade: 'common', hands: ['heart', 'heart'],
    pose(c, k, t) {
      tilt(c.body, 0, Math.sin(t * 2.6) * 0.05 * k, 0, 0.2);
      c.L.to(V(-0.083, 1.5, -0.03)); c.R.to(V(0.083, 1.5, -0.03)); // 두 반쪽이 머리 위 가운데서 만나 하트
    } },
  bow: { no: 4, name: '꾸벅 인사', emo: '🙇', grade: 'common', hands: ['ball', 'ball'], go: 0.5, back: true,
    pose(c, k) {
      tilt(c.body, -0.785 * k, 0, 0, 0.35);
      c.L.to(V(-0.06, 0.5, -0.25)); c.R.to(V(0.06, 0.5, -0.25));
    } },
  flex: { no: 5, name: '1번 자세', emo: '💪', grade: 'common', hands: ['ball', 'ball'], arms: 'stick',
    pose(c, k, t) {
      tilt(c.body, 0.07 * k);
      const shake = Math.sin(t * 38) * 0.003 * k; // 힘줘서 부들부들
      c.L.to(V(-0.4, 1.12 + shake, -0.03), [0, 0, -0.35]);
      c.R.to(V(0.4, 1.12 - shake, -0.03), [0, 0, 0.35]);
      c.elbow = [V(-0.4, 0.84, 0), V(0.4, 0.84, 0)];
    } },
  paddleUp: { no: 6, name: '탁구채 번쩍', emo: '🏓', grade: 'common', hands: ['ball', null], paddle: 'raise',
    pose(c, k, t) {
      tilt(c.body, 0.05 * k, 0.07 * k);
      c.paddle(V(0.15, 1.44, 0), [0, Math.PI, 0.12 + Math.sin(t * 4) * 0.03 * k]);
      c.L.rest();
    } },
  hello: { no: 7, name: '안녕', emo: '👋', grade: 'common', hands: ['ball', 'open'],
    pose(c, k, t) {
      tilt(c.body, 0, -0.04 * k);
      c.R.to(V(0.25, 1.17, -0.1), [0, 0, -0.15 + Math.sin(t * 9) * 0.4 * Math.min(1, k)]);
      c.L.rest();
    } },
  backThumb: { no: 8, name: '자신만만', emo: '😎', grade: 'common', hands: ['fist', 'thumb'], go: 0.5,
    pose(c, k) {
      tilt(c.body, 0.05 * k, 0, Math.PI * k);
      c.look(-2.0 * clamp01(k * 1.4 - 0.4), 0); // 얼굴만 오른쪽 어깨 너머로
      c.R.to(BACK_HAND, BACK_ROT); // 등 오른쪽 위에서 엄지 끝이 등 한가운데(등번호 자리)를 향함
      c.L.to(V(-0.22, 0.6, -0.02), [0, 0, 0.3]);
    } },
  gyaru: { no: 24, name: '갸루피스', emo: '✌️', grade: 'common', hands: ['ball', 'v'],
    pose(c, k, t) {
      tilt(c.body, -0.17 * k);
      c.look(0, 0.17 * k); // 고개 갸웃
      c.R.to(V(0.08, 1.05, -0.44), [-Math.PI * 0.75, 0, Math.sin(t * 4) * 0.04 * k]); // 거꾸로 브이 — 손끝이 우리 쪽 아래(45°)를 향함, 손등이 위·앞
      c.L.rest();
    } },
};
export const EMOTE_IDS = Object.keys(EMOTES);

// ── 시간표 (대원칙 3장: 준비 → 맞는 순간 잠깐 멈춤 → 돌아오기)
// 준비 0.25초(살짝 움츠림) → 포즈로 0.35초(살짝 넘쳤다 돌아옴) → 유지 → 돌아오기 0.4초
export const TIME = { ready: 0.25, go: 0.35, back: 0.4 };
// age = 시작부터 지난 초, hold = 유지 시간(일반은 원하는 만큼). 돌려줌 { k(0~1, 넘칠 수 있음), dip(준비 움츠림 0~1), done }
export function emoteCurve(id, age, hold) {
  const go = EMOTES[id].go ?? TIME.go, { ready, back } = TIME;
  if (age < 0) return { k: 0, dip: 0, done: false };
  if (age < ready) return { k: 0, dip: Math.sin((age / ready) * Math.PI), done: false };
  if (age < ready + go) return { k: easeOutBack((age - ready) / go), dip: 0, done: false };
  if (age < ready + go + hold) return { k: 1, dip: 0, done: false };
  const b = (age - ready - go - hold) / back;
  return { k: 1 - easeInOut(clamp01(b)), dip: 0, done: b >= 1 };
}

// ── 캐릭터에 감정표현 걸기. handScale = 감정표현 동안 손 크기 배수(시안에서 비교). 돌려줌 { tick(t, k, dip), clear() }
export function playEmote(char, id, { handScale = 1 } = {}) {
  const def = EMOTES[id], body = char.body, h = char.hands;
  char.group.updateMatrixWorld(true);
  // 시작 자리: 지금 손 자리(몸 기준)
  const L0 = h.off.parent === body ? h.off.position.clone() : V(-0.27, 0.8, -0.1);
  const R0 = body.worldToLocal(h.paddle.getWorldPosition(new THREE.Vector3()));
  const color = '#' + h.off.material.color.getHexString();
  const save = { off: h.off.visible, pad: h.paddle.visible, arm: char.arm.visible, armPos: char.arm.position.clone(), armRot: char.arm.rotation.clone() };
  const mk = (kind, side, from) => {
    if (!kind) return null;
    const g = makeHand(kind, side, color); body.add(g); g.position.copy(from); g.visible = false;
    return {
      g, from,
      to(pos, rot = [0, 0, 0]) { g.position.lerpVectors(from, pos, c.k); g.rotation.set(rot[0] * c.k, rot[1] * c.k, rot[2] * c.k); },
      rest() { g.position.set(from.x, from.y + Math.sin(c.t * 2.2) * 0.01, from.z); g.rotation.set(0, 0, 0); },
    };
  };
  const c = {
    char, body, k: 0, t: 0, elbow: null,
    L: mk(def.hands[0], -1, L0), R: mk(def.hands[1], 1, R0),
    look(ry, rz) { for (const o of [char.faceAt, char.hatAt]) if (o) o.rotation.set(0, ry, rz); },
    paddle(pos, rot) { // 탁구채 쥔 손이 pos로 (돌린 arm 안의 손 자리만큼 빼서) · 반 바퀴 돌려 빨간 면이 앞으로
      const e = new THREE.Euler(lerp(save.armRot.x, rot[0], c.k), lerp(save.armRot.y, rot[1], c.k), lerp(save.armRot.z, rot[2], c.k));
      const hand = h.paddle.position.clone().applyEuler(e);
      char.arm.rotation.copy(e);
      char.arm.position.lerpVectors(save.armPos, V(pos.x - hand.x, pos.y - hand.y, pos.z - hand.z), c.k);
    },
  };
  const arms = def.arms === 'stick' ? [makeStickArm(body, color), makeStickArm(body, color)] : null;
  const reset = () => { body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.scale.set(1, 1, 1); c.look(0, 0); };
  const tick = (t, k, dip = 0) => {
    c.t = t; c.k = k;
    reset();
    const on = k > 0.02;
    // 손: 감정표현 손이 원래 손 자리에서 나와 손가락이 쑥 돋음 · 탁구채는 처음 15%에서 쏙 숨김
    h.off.visible = save.off && !(on && c.L);
    for (const s of [c.L, c.R]) if (s) { s.g.visible = on; /* 팔 있는 옷(곰 등)도 감정표현 손은 보임 — 정할 것(emotes.md) */ s.g.userData.fingers.scale.setScalar(Math.max(0.001, clamp01((k - 0.25) / 0.5))); s.g.scale.setScalar(lerp(1, handScale, clamp01(k))); }
    if (def.paddle !== 'raise') char.arm.visible = save.arm && !(on && k > 0.15);
    if (dip) { body.scale.set(1 + 0.03 * dip, 1 - 0.05 * dip, 1 + 0.03 * dip); }
    def.pose(c, k, t);
    if (arms && c.elbow) {
      const r = 0.018 * clamp01(k * 1.5); // 막대기 팔 굵기 1.8cm (12/3 사용자: 조금 더 두껍게)
      [c.L, c.R].forEach((s, i) => {
        const sh = V(i ? 0.15 : -0.15, 0.84, 0);
        arms[i].set(sh, sh.clone().lerp(c.elbow[i], clamp01(k)), s.g.position, Math.max(r, 0.0001));
      });
    }
  };
  const clear = () => {
    reset();
    for (const s of [c.L, c.R]) if (s) { body.remove(s.g); s.g.userData.mat.dispose(); }
    arms?.forEach((a) => a.remove());
    h.off.visible = save.off; h.paddle.visible = save.pad; char.arm.visible = save.arm;
    char.arm.position.copy(save.armPos); char.arm.rotation.copy(save.armRot);
  };
  return { tick, clear, id, def };
}

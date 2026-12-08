// 🐋 대어잡이 보상 물고기 3마리 (docs/dev/bigfish.md 2a, 사용자 12/5: 참치 · 개복치 · 핑퐁 고래)
// 그림체 = 혼자 낚시 물고기와 같음(fishing/models.js KIT — 젤리 장난감: 굵은 테두리 + 3단 그림자 + 큰 눈 + 볼터치).
// 머리 = +x. userData.anim(t) · userData.size = 게임에서 키울 배율(초대어답게 크게)
import * as THREE from 'three';
import { KIT } from '../fishing/models.js';
import { BIG_FISH } from './fish.js';

const { toon, basic, mesh, sph, noOl, makeEye, fish, backBelly, dot, onBack, surf, topY, finGeo, addAura } = KIT;

// 초승달 꼬리 (참치) — 끝이 위아래로 길게 뻗고 안쪽이 오목
function crescent(w = 1, h = 1) {
  const s = new THREE.Shape(); s.moveTo(0.03, 0);
  s.quadraticCurveTo(-0.05 * w, 0.1 * h, -0.2 * w, 0.27 * h); s.quadraticCurveTo(-0.13 * w, 0.08 * h, -0.11 * w, 0);
  s.quadraticCurveTo(-0.13 * w, -0.08 * h, -0.2 * w, -0.27 * h); s.quadraticCurveTo(-0.05 * w, -0.1 * h, 0.03, 0);
  return s;
}
// 꼬리 묶음을 만들어 parts.tail로 (fish()의 꼬리 흔들기를 그대로 씀)
function addTail(g, o, parts, geo, mat) {
  const tail = new THREE.Group(); tail.position.x = -o.a + 0.03; g.add(tail);
  tail.add(new THREE.Mesh(geo, mat));
  parts.tail = tail;
  return tail;
}

export { BIG_FISH }; // 이름 목록은 fish.js (광장 랭킹 창도 그림 없이 씀)

const MODELS = {
  // 🐟 참치: 굵은 어뢰 몸, 남색 등 + 은빛 배, 은파랑 옆줄, 노란 토막지느러미, 초승달 꼬리, 긴 낫 가슴지느러미
  tuna: () => fish({
    a: 0.46, b: 0.25, c: 0.21, taper: 0.62, hump: 0.08, fin: 0x26437e,
    paint: (x, W, H) => {
      backBelly(x, W, H, '#1f3f86', '#eef2f8', 0.27);
      x.fillStyle = 'rgba(110,170,235,.6)'; x.fillRect(W * 0.27 - 7, 0, 14, H); x.fillRect(W * 0.73 - 7, 0, 14, H); // 옆줄
      x.fillStyle = 'rgba(160,178,210,.55)'; // 배 쪽 흐린 점선 무늬
      for (let i = 0; i < 9; i++) for (const u of [W * 0.36, W * 0.64]) dot(x, u + (i % 2 ? 9 : -9), H * (0.3 + i * 0.075), 6, 3);
    },
    dorsal: { type: 'round', l: 0.13, h: 0.13, x: 0.1 }, anal: { l: 0.08, h: 0.08, x: -0.1 },
    pec: { rx: 0.15, ry: 0.035, y: -0.02 }, eye: { s: 1.1, y: 0.04 }, blush: { s: 1.1 },
    extra(g, o, parts) {
      addTail(g, o, parts, finGeo(crescent(1.1, 1.1)), toon(0x26437e));
      // 두 번째 등지느러미(노랑) + 토막지느러미(노랑 작은 가시) 위아래
      const yel = toon(0xffcf2e);
      const d2 = mesh(finGeo(KIT.SH.round(0.08, 0.1)), yel, -0.08, topY(o, -0.1) - 0.02, 0); g.add(d2);
      for (const x of [-0.2, -0.25, -0.3, -0.35]) for (const up of [1, -1]) {
        const yy = up > 0 ? topY(o, x) : -topY({ ...o, hump: 0 }, x);
        const c = mesh(new THREE.ConeGeometry(0.018, 0.05, 6), yel, x, yy + up * 0.012, 0);
        c.rotation.z = up > 0 ? 0.9 : Math.PI - 0.9; g.add(c);
      }
      return null;
    },
  }),

  // 🐡 개복치: 키 큰 납작 원판, 꼬리 대신 물결 주름(키지느러미), 위아래 긴 지느러미로 파닥, 멍한 반쯤 감긴 눈
  sunfish: () => fish({
    a: 0.32, b: 0.33, c: 0.12, taper: 0.12, fin: 0x8696ad, tailWag: 3,
    paint: (x, W, H) => {
      backBelly(x, W, H, '#7f90a8', '#eef2f6', 0.32);
      x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 26; i++) dot(x, onBack(W, 0.3), H * (0.1 + Math.random() * 0.8), 5 + Math.random() * 6);
    },
    pec: { rx: 0.06, ry: 0.035, x: 0.05, y: 0 }, eye: { s: 1.05, x: 0.2, y: 0.06 },
    mouth: { kind: 'o', s: 0.9, x: 0.3, y: -0.02 }, blush: { x: 0.17, y: -0.09, s: 1.25 },
    extra(g, o, parts, eyes) {
      const finM = toon(0x8696ad);
      // 위아래 긴 지느러미 (개복치는 이걸로 헤엄)
      const tall = () => { const s = new THREE.Shape(); s.moveTo(0.08, 0); s.quadraticCurveTo(0.05, 0.18, -0.05, 0.3); s.quadraticCurveTo(-0.1, 0.16, -0.1, 0); s.lineTo(0.08, 0); return s; };
      const top = new THREE.Group(); top.position.set(-0.13, topY(o, -0.13) - 0.04, 0); top.add(new THREE.Mesh(finGeo(tall()), finM)); g.add(top);
      const bot = new THREE.Group(); bot.position.set(-0.13, -topY({ ...o, hump: 0 }, -0.13) + 0.04, 0); bot.scale.y = -1; bot.add(new THREE.Mesh(finGeo(tall()), finM)); g.add(bot);
      // 꼬리 자리: 물결 주름 (반원 + 둥근 톱니)
      const frill = new THREE.Shape(), N = 7, R = 0.27;
      frill.moveTo(0.04, R);
      for (let i = 0; i < N; i++) {
        const a0 = Math.PI / 2 + (Math.PI * i) / N, a1 = Math.PI / 2 + (Math.PI * (i + 1)) / N, am = (a0 + a1) / 2;
        frill.quadraticCurveTo(Math.cos(am) * R * 0.5 - 0.02, Math.sin(am) * R * 1.12, Math.cos(a1) * R * 0.38, Math.sin(a1) * R);
      }
      frill.lineTo(0.04, -R); frill.lineTo(0.04, R);
      addTail(g, o, parts, finGeo(frill, 0.03), toon(0x9aa9bd));
      parts.tail.position.x = -o.a * 0.82;
      // 멍한 눈: 위 꺼풀이 반쯤 덮음 (깜빡임도 같이)
      for (const e of eyes) {
        const lid = noOl(mesh(new THREE.CircleGeometry(0.112, 20, 0, Math.PI), basic(0x7f90a8), 0, -0.004, 0.058)); e.add(lid);
        lid.position.y = 0.0; lid.scale.y = 0.95;
      }
      return (t) => { const k = Math.sin(t * 3.2) * 0.45; top.rotation.y = k; bot.rotation.y = -k; };
    },
  }),

  // 🏓 핑퐁 고래: 흰 고래 + 등에 주황 탁구공 점무늬 · 탁구공 이음매 · 배 주름 · 가슴지느러미 = 탁구채 · 숨구멍 물기둥 위에서 탁구공이 통통 · 전설 별
  pingwhale: () => fish({
    a: 0.45, b: 0.31, c: 0.29, taper: 0.55, hump: 0.04, fin: 0xeef2f8, tailWag: 3.5,
    bodyMat: { emissive: 0x334466, emissiveIntensity: 0.12 },
    paint: (x, W, H) => {
      backBelly(x, W, H, '#f4f6fb', '#dfeefc', 0.3);
      x.strokeStyle = 'rgba(120,170,220,.55)'; x.lineWidth = 4; // 배 주름
      for (let i = -3; i <= 3; i++) { const u = W / 2 + i * 13; x.beginPath(); x.moveTo(u, H * 0.05); x.lineTo(u, H * 0.55); x.stroke(); }
      x.fillStyle = '#ff8a2a'; for (let i = 0; i < 14; i++) { const r = 9 + Math.random() * 4; dot(x, onBack(W, 0.2), H * (0.12 + Math.random() * 0.55), r); } // 둥근 점 // 주황 탁구공 점
      x.fillStyle = 'rgba(200,210,225,.9)'; x.fillRect(W * 0.25 - 2, 0, 4, H); x.fillRect(W * 0.75 - 2, 0, 4, H); // 탁구공 이음매
    },
    pec: { none: true }, eye: { s: 1.25, x: 0.33, y: -0.02 }, mouth: { s: 1.3, x: 0.44, y: -0.12 }, blush: { x: 0.3, y: -0.14, s: 1.3 },
    extra(g, o, parts) {
      // 꼬리: 누운 두 갈래 (위아래로 침)
      // 꼬리: 만화 고래처럼 위로 들린 두 갈래 (옆에서 잘 보이게) — 위아래로 까딱
      const fluke = new THREE.Group(); fluke.position.set(-o.a + 0.05, 0.02, 0); g.add(fluke);
      fluke.add(mesh(finGeo(KIT.SH.fork(1.35), 0.035), toon(0xeef2f8)));
      // 가슴지느러미 = 탁구채 (빨강 고무 + 나무 손잡이)
      const paddles = [1, -1].map((sz) => {
        const p = new THREE.Group(), at = surf(o, 0.12, -0.12); p.position.copy(at.p).addScaledVector(at.n, 0.02); p.position.z *= sz;
        const head = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 24), toon(0xe0333c), -0.02, -0.12, 0); head.rotation.x = Math.PI / 2; head.scale.set(1, 1, 1); p.add(head);
        const back = mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.012, 24), toon(0x222222), -0.02, -0.12, -0.016 * sz); back.rotation.x = Math.PI / 2; p.add(back);
        p.add(mesh(new THREE.BoxGeometry(0.03, 0.08, 0.026), toon(0xc8955a), 0, -0.02, 0));
        p.rotation.set(sz * 0.5, 0, -0.5); g.add(p); return { p, sz };
      });
      // 숨구멍 물기둥 + 위에서 통통 튀는 탁구공
      const top = topY(o, 0.2), spout = new THREE.Group(); spout.position.set(0.2, top, 0); g.add(spout);
      const water = toon(0x9fd8ff, { transparent: true, opacity: 0.85 });
      const drops = [[0, 0.05, 0.05], [0.03, 0.11, 0.045], [-0.03, 0.12, 0.042], [0, 0.17, 0.05], [0.04, 0.2, 0.035], [-0.04, 0.21, 0.035]].map(([dx, dy, r]) => { const m = mesh(sph(r, 12, 10), water, dx, dy, 0); spout.add(m); return m; });
      const ball = mesh(sph(0.055, 18, 14), toon(0xff8a2a), 0, 0.3, 0); spout.add(ball);
      const aura = addAura(g, 0xffe27a, 8, 0.62);
      return (t) => {
        const k = Math.abs(Math.sin(t * 4.5));
        ball.position.y = 0.27 + k * 0.1; ball.rotation.z = t * 4;
        drops.forEach((d, i) => d.scale.setScalar(0.85 + Math.sin(t * 9 + i) * 0.15));
        for (const p of paddles) p.p.rotation.z = -0.5 + Math.sin(t * 3 + (p.sz > 0 ? 0 : 1.2)) * 0.3;
        fluke.rotation.z = -0.6 + Math.sin(t * 3.5) * 0.22;
        aura(t);
      };
    },
  }),
};

export function makeBigFish(id) {
  const g = MODELS[id]();
  g.userData.size = { tuna: 2.2, sunfish: 2.3, pingwhale: 2.6 }[id]; // 막이 오를수록 크게
  return g;
}

// 🏆 귀항·기념사진용 세로 거치 (사용자 확정 12/7): 배 앞·중앙 갑판 뒤쪽(선원 등 뒤)에 세로로 세워 거치 → 커져도 선원과 안 겹침
export const MOUNT_POS = { x: 0.65, z: -0.5 };
const MOUNT_H = { tuna: 3.5, sunfish: 3.4, pingwhale: 4.0 };
// 물고기 모형을 배 로컬 좌표계 기준으로 세로 거치 자세·크기·높이 맞춤 (deckY = 갑판 높이, vis = 크기 배율 0.85~1.22)
export function mountFishPose(f, id, deckY, vis = 1) {
  const clampV = Math.max(0.85, Math.min(1.22, vis));
  const hWant = (MOUNT_H[id] || 3.5) * clampV;
  f.scale.setScalar(1);
  f.position.set(0, 0, 0);
  // 개복치는 원래 세로로 키가 커서 살짝만 기울이고, 참치·고래는 머리가 하늘을 향하게 세로로 세움
  if (id === 'sunfish') f.rotation.set(0, 0.14, 0.18);
  else if (id === 'pingwhale') f.rotation.set(0, 0.18, Math.PI / 2 - 0.22);
  else f.rotation.set(0, 0.18, Math.PI / 2 - 0.14);
  f.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(f), sz = bb.getSize(new THREE.Vector3());
  const k = hWant / Math.max(sz.y, sz.x * 0.72, 0.1);
  f.scale.setScalar(k);
  const y = deckY - bb.min.y * k + 0.14;
  f.position.set(MOUNT_POS.x, y, MOUNT_POS.z);
  return { x: MOUNT_POS.x, y, z: MOUNT_POS.z, scale: k, rot: f.rotation.clone(), h: sz.y * k };
}
// 거치대(나무 받침 + 밧줄 테): 물고기를 배에 세워 거치할 때만 보임
export function makeMountRack(deckY) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c6b3b, flatShading: true, roughness: 0.78 });
  const rope = new THREE.MeshStandardMaterial({ color: 0xdcc78e, flatShading: true, roughness: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.16, 10), wood);
  base.position.y = 0.08; base.castShadow = true; base.receiveShadow = true; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.085, 6, 14), rope);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; ring.castShadow = true; g.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.11), wood);
    post.position.set(Math.cos(a) * 0.56, 0.34, Math.sin(a) * 0.56);
    post.rotation.z = -Math.cos(a) * 0.18; post.rotation.x = Math.sin(a) * 0.18;
    post.castShadow = true; g.add(post);
  }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 6, 14), rope);
  strap.rotation.x = Math.PI / 2; strap.position.y = 0.55; g.add(strap);
  g.position.set(MOUNT_POS.x, deckY, MOUNT_POS.z);
  g.visible = false;
  return g;
}


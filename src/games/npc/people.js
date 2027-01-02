// 🧭 숨은 단골들 — 한 사람 세우기: 우리 캐릭터 + 새 옷·머리 + 든 물건 + 평소 몸짓 (docs/dev/npc.md 3·7장). 내 화면에만 있음(네트워크 0건)
import * as THREE from 'three';
import { beard } from './looks.js';
import { makeCharacter } from '../../scene.js';
import { makeOutfit } from '../../outfits.js';
import { makeHat } from '../../hats.js';
import { makeFace } from '../../faces.js';
import { applyLook } from '../../items.js';
import { hidePaddle, makeRod } from '../fishing/world.js';
import { NPC } from './data.js';
import { bakeChar } from '../../charBake.js';
import { FINE, FINE_HOLD, fineBeard } from './fine/index.js';
import { weld } from './fine/parts.js';

const { sin, cos, PI, max, min } = Math, TALL = { baker: 1.8, angler: 1.53, late: 1.5, butler: 1.52, penguin: 1.5, snowkid: 1.58, star: 1.62 }; // 모자까지 키 (말풍선 자리)
const lam = (color) => new THREE.MeshLambertMaterial({ color });
const add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };

// 손에 든 물건
const HOLD = {
  baker(c) { applyLook(c, { paddle: 'paddle_pan' }); },
  angler(c) { hidePaddle(c); const r = makeRod(); r.place(0); c.group.add(r.root); r.grip(c.hands); c.npcProp = [[r.root]]; return (t) => r.pose(-0.95 + sin(t * 0.8) * 0.03, 0.12 + sin(t * 1.3) * 0.05); },
  late(c) { // 서류 가방
    hidePaddle(c); const b = new THREE.Group(); c.group.add(b); c.bag = b; c.npcProp = [[b]]; b.position.set(0.42, 0, 0.02); b.rotation.y = 0.35;
    add(b, new THREE.BoxGeometry(0.3, 0.22, 0.09), lam('#7b4e30'), 0, 0.11, 0); add(b, new THREE.BoxGeometry(0.31, 0.02, 0.1), lam('#5d3921'), 0, 0.145, 0); add(b, new THREE.BoxGeometry(0.03, 0.035, 0.1), lam('#f0c24a'), 0, 0.14, -0.004); add(b, new THREE.TorusGeometry(0.045, 0.01, 6, 14, PI), lam('#5d3921'), 0, 0.22, 0);
  },
  butler(c) { // 방울 막대
    hidePaddle(c); const s = new THREE.Group(); c.arm.add(s); s.position.z = c.handle.position.z; add(s, new THREE.CylinderGeometry(0.008, 0.01, 0.42, 8), lam('#caa36a'), 0, 0.2, 0);
    const tip = new THREE.Group(); tip.position.y = 0.41; s.add(tip); c.npcProp = [[s, tip], [tip]]; add(tip, new THREE.CylinderGeometry(0.003, 0.003, 0.17, 5), lam('#f3ead8'), 0, -0.085, -0.02); add(tip, new THREE.SphereGeometry(0.028, 14, 10), lam('#f3c23a'), 0, -0.18, -0.02);
    for (const q of [-1, 1]) { const f = add(tip, new THREE.SphereGeometry(0.03, 10, 8), lam(q < 0 ? '#ef6f7c' : '#6fb7ef'), q * 0.022, -0.14, -0.02); f.scale.set(0.4, 1.25, 0.25); f.rotation.z = q * 0.4; }
    return (t) => { const k = max(0, sin(t * 0.9)); tip.rotation.z = sin(t * 7) * 0.5 * k; };
  },
  penguin: hidePaddle, snowkid: hidePaddle,
  star(c) { // 공책
    hidePaddle(c); const b = new THREE.Group(); c.body.add(b); b.position.set(-0.17, 0.66, -0.36); b.rotation.set(0.75, 0.25, 0); c.npcProp = [[b]];
    for (const s of [-1, 1]) { const p = add(b, new THREE.BoxGeometry(0.115, 0.012, 0.16), lam('#fbf3df'), s * 0.056, 0, 0); p.rotation.z = s * 0.14; const q = add(b, new THREE.BoxGeometry(0.122, 0.008, 0.17), lam('#4f5a94'), s * 0.058, -0.01, 0); q.rotation.z = s * 0.14; }
    c.hands.holdIn(b, 0, -0.03, 0.06);
  },
};
// 평소 몸짓: b = 몸(body) · G = 온몸 · k = 말하는 중(0~1) · sp = 말하는 박자
const ACT = {
  baker: (t, b, k) => { b.rotation.z = sin(t * 1.4) * 0.03; b.position.y = Math.abs(sin(t * 2.1)) * 0.012 * (1 - k); },
  angler: (t, b, k) => { b.rotation.set(-0.05 + k * 0.05, 0, sin(t * 0.8) * 0.045); },
  late: (t, b, k) => { const z = 1 - k; b.rotation.set(0.2 * z + sin(t * 1.1) * 0.05 * z, 0, 0.17 * z); b.position.y = sin(t * 1.1) * 0.006; },
  butler: (t, b, k) => { b.rotation.set((0.1 + sin(t * 0.7) * 0.03) * k, 0, sin(t * 0.7) * 0.012); },
  penguin: (t, b, k) => { const s = sin(t * 6.05), z = 1 - k * 0.8; b.rotation.set(0, 0, s * 0.17 * z); b.position.set(s * 0.05 * z, (0.5 - 0.5 * cos(t * 12.1)) * 0.045 * z, 0); },
  snowkid: (t, b, k) => { const u = t % 7, e = k ? 0 : u > 6 && u < 6.35 ? sin(((u - 6) / 0.35) * PI) : 0; b.rotation.set(e * 0.5, 0, k * sin(t * 5) * 0.07); b.position.y = k * Math.abs(sin(t * 5)) * 0.05; }, // 가만히 → 가끔 재채기
  star: (t, b, k) => { b.rotation.set(-0.16 * (1 - k) + 0.04 * k, sin(t * 0.35) * 0.2 * (1 - k), 0); },
};

// 새 옷일 때: 안 움직이는 조각(든 물건 등) 합치기 + 얼굴의 지나치게 촘촘한 공을 성기게
function light(c) {
  c.faceAt.traverse((o) => { const q = o.geometry?.parameters; if (o.geometry?.type !== 'SphereGeometry' || q.widthSegments <= 24) return; o.geometry.dispose(); o.geometry = new THREE.SphereGeometry(q.radius, 24, 16, q.phiStart, q.phiLength, q.thetaStart, q.thetaLength); });
  bakeChar(c);
}
export function createNpc(id, bare = false, fine = false) { // fine = 새 옷 시안(npc-fine.md, 게임에는 아직 안 씀) · bare = 빈손 (잔치의 낚시 영감: 낚싯대가 화면을 가로질러서)
  const d = NPC[id], c = makeCharacter('#e0333c'), root = new THREE.Group(); root.add(c.group); c.group.rotation.y = PI; root.scale.setScalar(d.size || 1); // root의 앞 = +z
  const face = (f) => { if (c.npcFace !== f) { c.npcFace = f; c.setFace(makeFace(f)); } };
  const F = fine && FINE[id], hold = bare ? hidePaddle(c) : (F && FINE_HOLD[id] || HOLD[id])?.(c), act = ACT[id]; // 물건 먼저 (applyLook이 옷을 벗김)
  c.setOutfit(makeOutfit(F || d.look.outfit, c)); c.setHat(makeHat(F || d.look.hat, c)); face(d.look.face); if (d.look.beard) (F ? fineBeard : beard)(c.body); if (F) { if (c.npcProp) { hold?.(0); for (const [g, k] of c.npcProp) weld(g, k); } light(c); }
  let k = 0;
  return {
    id, root, char: c, h: TALL[id] * (d.size || 1),
    tick(t, dt, talking = false) {
      k += ((talking ? 1 : 0) - k) * min(1, dt * 9); if (id === 'late') face(talking ? 'sweat' : 'sleepy');
      c.body.position.set(0, 0, 0); act(t, c.body, k); c.body.position.y += k * Math.abs(sin(t * 6)) * 0.008;
      c.tickOutfit(t, dt); hold?.(t, dt); if (id !== 'angler' || bare) c.hands?.sway(t);
    },
  };
}

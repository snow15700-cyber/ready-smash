// 🎁 가구를 사면 미리보기에 상자가 '쿵' → 리본이 풀리고 → 새 가구가 폴짝 (docs/dev/cutscene.md 4-5장) — 부르는 곳: furnShop.js
// 창은 하나도 안 막음: 도는 동안에도 고르기·또 사기 됨(또 사면 처음부터 다시). 상자는 한 번 만들어 크기만 바꿔 계속 씀.
import * as THREE from 'three';
import { toon } from './homeBuild.js';

const LAND = 0.17, UNTIE = 0.27, OPEN = 0.42, END = 1.15; // 초: 바닥에 닿음 · 리본 풀림 · 뚜껑 열림 · 끝
const BLUE = 0x3f6fb5, LID = 0x4d80c9, RIB = 0xffb02e, BITS = [0xe0333c, 0xffb02e, 0xffffff, 0x7fd0c0, 0x8fb8f0];
const cl = (v) => Math.max(0, Math.min(1, v)), back = (k) => { k = cl(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; }; // 살짝 넘쳤다 제자리

export function createGift() {
  const g = new THREE.Group(), cube = new THREE.BoxGeometry(1, 1, 1), M = (c, p, s = [1, 1, 1], at = [0, 0, 0]) => { const m = new THREE.Mesh(cube, toon(c)); m.scale.set(...s); m.position.set(...at); p.add(m); return m; };
  // 옆면 넷: 밑변에서 바깥으로 넘어짐 (크기 1 상자, 아래에서 넓이에 맞춰 늘림)
  const walls = [0, 1, 2, 3].map((i) => { const turn = new THREE.Group(), h = new THREE.Group(); turn.rotation.y = i * Math.PI / 2; h.position.z = 0.5; turn.add(h); M(BLUE, h, [1, 1, 0.03], [0, 0.5, -0.015]); M(RIB, h, [0.14, 1, 0.02], [0, 0.5, 0.008]); g.add(turn); return h; });
  const lid = new THREE.Group(); M(LID, lid, [1.08, 0.14, 1.08], [0, 0, 0]); M(RIB, lid, [0.15, 0.15, 1.1]); M(RIB, lid, [1.1, 0.15, 0.15]); g.add(lid);
  const bow = new THREE.Group(), loop = new THREE.TorusGeometry(0.12, 0.045, 8, 18), knot = new THREE.SphereGeometry(0.07, 12, 8), tails = [];
  for (const s of [-1, 1]) { const l = new THREE.Mesh(loop, toon(RIB)); l.position.set(s * 0.13, 0.09, 0); l.rotation.z = s * 0.5; l.scale.set(1.15, 0.75, 1); bow.add(l); tails.push(M(RIB, bow, [0.07, 0.2, 0.03], [s * 0.1, -0.02, 0.09])); tails.at(-1).rotation.z = s * 0.6; }
  const kn = new THREE.Mesh(knot, toon(RIB)); kn.position.y = 0.05; bow.add(kn); g.add(bow);
  const bits = Array.from({ length: 16 }, (_, i) => { const m = M(BITS[i % 5], g, [0.05, 0.05, 0.012]), a = i * 2.4; m.userData = { x: Math.sin(a) * (0.5 + (i % 4) * 0.16), z: Math.cos(a) * (0.5 + (i % 3) * 0.18), up: 1.5 + (i % 5) * 0.22, r: a }; return m; });
  let on = null, t = 0, W = 1, H = 1, D = 1, y0 = 0;
  const pop = (k) => { const s = Math.max(0.001, k); on.item.scale.setScalar(s); on.item.position.y = on.y + on.pivot * (1 - s); };
  function end() { if (!on) return; pop(1); g.removeFromParent(); on = null; }
  return {
    // o = furnStage.buildFor 결과 (item = 튀어나올 것 · size = [너비, 높이, 깊이] · base = 상자 바닥 높이)
    start(scene, o) { end(); on = { item: o.item, y: o.item.position.y, pivot: o.pivot || 0 }; [W, H, D] = o.size; y0 = o.base || 0; t = 0; scene.add(g); this.tick(0); },
    tick(dt, yaw = 0) {
      if (!on) return; t += dt; if (t >= END) { end(); return; }
      const u = Math.min(W, H, D, 1.2), land = cl(t / LAND), sq = t < LAND ? 0 : Math.sin(cl((t - LAND) / 0.13) * Math.PI) * 0.16, op = cl((t - OPEN) / 0.24), gone = 1 - cl((t - OPEN - 0.3) / 0.22);
      g.position.y = y0 + (1 - land * land) * (H + 1.2); g.rotation.y = yaw; g.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
      walls.forEach((h, i) => { const w = i % 2 ? D : W, d = i % 2 ? W : D; h.position.z = d / 2; h.scale.set(w * gone + 0.001, H * gone + 0.001, 1); h.rotation.x = op * op * 1.62; h.visible = gone > 0; });
      const lk = cl((t - OPEN) / 0.5); lid.visible = lk < 1; lid.position.set(-lk * W * 0.55, H + Math.sin(lk * 2.4) * H * 0.75, -lk * D * 0.3); lid.rotation.set(-lk * 1.6, 0, lk * 2.2); lid.scale.set(W * (1 - lk * lk) + 0.001, u * (1 - lk * lk) + 0.001, D * (1 - lk * lk) + 0.001);
      const un = cl((t - UNTIE) / 0.15), bs = u * 1.5 * (1 + Math.sin(un * Math.PI) * 0.35) * (1 - un * un * un); bow.visible = un < 1; bow.position.set(0, H + u * 0.07, 0); bow.scale.set(bs * (1 + un), bs, bs); bow.rotation.y = un * 2.5;
      const p = t - OPEN; for (const m of bits) { const q = m.userData; m.visible = p > 0; if (p > 0) { m.position.set(q.x * W * back(p * 1.8) * 0.9, H * 0.45 + (q.up * p - 2.6 * p * p) * (0.5 + H * 0.6), q.z * D * back(p * 1.8) * 0.9); m.rotation.set(q.r + p * 9, q.r * 2 + p * 7, 0); m.scale.set(0.055 * u * 1.3, 0.055 * u * 1.3, 0.012).multiplyScalar(1 - cl((p - 0.42) / 0.3) + 0.001); } }
      pop(t < OPEN ? 0 : 0.35 + 0.65 * back((t - OPEN) / 0.36)); on.item.visible = t >= OPEN - 0.02;
    },
    end() { if (on) on.item.visible = true; end(); }, get on() { return !!on; },
  };
}

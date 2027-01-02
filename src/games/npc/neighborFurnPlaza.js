// 🏠 이웃의 가구 — 낚시 영감·고양이 집사 (docs/dev/npc.md 12장). 규칙은 neighborFurn.js와 같음: 원점 = 바닥 칸 가운데 · 앞 = +z · 누르면 g.userData.tap()
//  가구점·내 집(neighborFurn.js NPC_FURNITURE) · 그 단골의 집(resident.js) · 시안(home-mock.html ?v=K-8·K-9)
import * as THREE from 'three';
import { rbox, toon } from '../home/homeBuild.js';
import { C, cyl, ball, lathe } from '../home/furnKit.js';
import { act } from './neighborFurnVillage.js';

const { PI, sin, min, max, abs, exp, hypot } = Math, grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }, ease = (k) => k * k * (3 - 2 * k);
// 두 점을 잇는 막대
function bar(p, a, b, r, m) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), c = cyl(p, r, r, l, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 8); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0] / l, d[1] / l, d[2] / l)); return c; }
// 늘어진 천: 네 귀퉁이 a b(뒤·왼→오) c d(앞·왼→오) 사이를 sag만큼 처지게. n = 처지는 쪽
function cloth(p, a, b, c, d, sag, n, m) {
  const g = new THREE.PlaneGeometry(1, 1, 10, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = 0.5 - P.getY(i), s = sag * 16 * u * (1 - u) * (0.25 + v * (1 - v)) * 0.5; P.setXYZ(i, ...[0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v + n[k] * s)); }
  g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; p.add(q); return q;
}

export const ANGLER_FURN = {
  // A 캠핑용 낚시 의자: 접이식 X자 다리 · 짙은 초록 천 · 컵 꽂이 · 낚싯대 꽂이. 앉는 면 0.42m. 누르면(앉으면) 찌가 쑥 — 입질
  A(g) {
    const st = toon(0x59616e), gr = toon(0x3f6b4c, { side: THREE.DoubleSide }), dk = toon(0x2f5139, { side: THREE.DoubleSide }), W = 0.29, B = -0.3, F = 0.14, S = 0.44;
    for (const z of [B, F]) { bar(g, [-W, 0.02, z], [W, S, z], 0.012, st); bar(g, [W, 0.02, z], [-W, S, z], 0.012, st); } for (const s of [-1, 1]) { bar(g, [s * W, 0.02, B], [s * W, S, F], 0.012, st); bar(g, [s * W, 0.02, F], [s * W, S, B], 0.012, st); bar(g, [s * W, S - 0.02, B], [s * W, 1.0, B - 0.14], 0.013, st); bar(g, [s * W, S, F], [s * W, 0.66, F], 0.013, st); for (const z of [B, F]) ball(g, 0.022, toon(0x2b2f38), s * W, 0.018, z, 10); }
    cloth(g, [-W, S, B], [W, S, B], [-W, S, F], [W, S, F], 0.05, [0, -1, 0], gr); cloth(g, [-W, 1.0, B - 0.14], [W, 1.0, B - 0.14], [-W, S + 0.1, B - 0.03], [W, S + 0.1, B - 0.03], 0.045, [0, -0.2, -1], gr); rbox(g, W * 2 + 0.02, 0.05, 0.025, dk, 0, 0.985, B - 0.136, 0.01).rotation.x = -0.25;
    for (const s of [-1, 1]) cloth(g, [s * W - 0.045, 0.68, B - 0.05], [s * W + 0.045, 0.68, B - 0.05], [s * W - 0.045, 0.665, F + 0.03], [s * W + 0.045, 0.665, F + 0.03], 0.012, [0, -1, 0], dk);
    // 왼팔(−x): 그물 컵 꽂이 + 머그잔 · 오른팔: 낚싯대 꽂이
    cyl(g, 0.05, 0.043, 0.09, dk, -W - 0.01, 0.625, F + 0.06, 16); cyl(g, 0.036, 0.034, 0.1, toon(C.cream), -W - 0.01, 0.67, F + 0.06, 16); cyl(g, 0.03, 0.03, 0.005, toon(0x6b4226), -W - 0.01, 0.717, F + 0.06, 14);
    cyl(g, 0.022, 0.022, 0.2, toon(0x2b2f38), W + 0.035, 0.57, F, 12).rotation.x = 0.55;
    const rod = grp(g, W + 0.035, 0.5, F - 0.04), blank = toon(0x2f5d9c), segs = []; rod.rotation.x = 0.62; cyl(rod, 0.014, 0.014, 0.2, toon(0xc9a06a), 0, 0.06, 0, 10); const reel = cyl(rod, 0.03, 0.03, 0.03, toon(0xc9ced6), 0, 0.17, -0.035, 14); reel.rotation.z = PI / 2;
    let p = rod; for (let i = 0; i < 5; i++) { const s = grp(p, 0, i ? 0.17 : 0.1, 0); cyl(s, 0.009 - i * 0.0014, 0.0104 - i * 0.0014, 0.17, i === 4 ? toon(C.ball) : blank, 0, 0.085, 0, 7); segs.push(s); p = s; } const tip = grp(p, 0, 0.17, 0);
    const line = cyl(g, 0.0022, 0.0022, 1, toon(0xe9edf5), 0, 0, 0, 4), bob = grp(g); line.castShadow = false; ball(bob, 0.03, toon(C.red), 0, 0.01, 0, 14); ball(bob, 0.0285, toon(0xffffff), 0, -0.006, 0, 14); cyl(bob, 0.004, 0.004, 0.05, toon(C.red), 0, 0.05, 0, 6);
    cyl(g, 0.13, 0.15, 0.09, toon(0x6c7a8c), W + 0.02, 0.045, 0.37, 24); const wat = cyl(g, 0.118, 0.118, 0.004, toon(0x6fb7e0), W + 0.02, 0.089, 0.37, 24); wat.castShadow = false; // 작은 대야에 드리움
    const V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
    act(g, 1.8, (k, t) => {
      const u = (t + 2) % 9, n = u > 8.2 ? sin((u - 8.2) * 24) * 0.35 * (9 - u) : 0, a = k < 0 ? n : (0.55 + 0.45 * sin(k * 21)) * min(1, k * 8) * min(1, (1.8 - k) / 0.5); // 가끔 저절로 움찔
      segs.forEach((s, i) => { s.rotation.x = 0.05 + i * 0.022 + a * (0.035 + i * 0.03) + sin(t * 1.1) * 0.004; }); g.updateWorldMatrix(true, true); g.worldToLocal(tip.getWorldPosition(V));
      bob.position.set(W + 0.02, 0.1 - a * 0.045 + sin(t * 1.8) * 0.004, 0.37); bob.rotation.z = sin(t * 1.3) * 0.08 + a * 0.2; D.set(bob.position.x - V.x, bob.position.y + 0.07 - V.y, bob.position.z - V.z); const l = D.length(); line.position.copy(V).addScaledVector(D, 0.5); line.scale.y = l; line.quaternion.setFromUnitVectors(Y, D.divideScalar(l));
    });
  },
  // B 물고기 양동이 (높이 약 0.35m): 누르면 물고기가 퐁 튀어 올랐다 들어감
  B(g) {
    const tin = toon(0x8fa3b5), rim = toon(0xb9c6d2); lathe(g, [[0.02, 0.005], [0.145, 0.01], [0.15, 0.03], [0.19, 0.29], [0.196, 0.3]], tin, 0, 0, 0, 32); for (const [y, r] of [[0.3, 0.195], [0.09, 0.163]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 8, 36), rim); m.rotation.x = PI / 2; m.position.y = y; g.add(m); }
    const in2 = cyl(g, 0.185, 0.185, 0.01, toon(0x5aaedd), 0, 0.262, 0, 32); in2.castShadow = false; const ring = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.085, 28).rotateX(-PI / 2), toon(0xd9f0ff)); ring.position.y = 0.269; g.add(ring);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.007, 6, 28, PI), rim); h.position.y = 0.29; h.rotation.x = 1.2; g.add(h); cyl(g, 0.014, 0.014, 0.09, toon(C.wood), 0, 0.29 + 0.19 * 0.362, 0.19 * 0.932, 8).rotation.z = PI / 2;
    const fish = (col, s) => { const f = grp(g), m = toon(col); f.scale.setScalar(s); ball(f, 0.075, m, 0, 0, 0, 18).scale.set(1.55, 0.95, 0.55); ball(f, 0.066, toon(0xfff3e0), 0.005, -0.018, 0, 16).scale.set(1.5, 0.75, 0.56); const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.085, 4), m); tail.rotation.z = -PI / 2; tail.scale.z = 0.25; tail.position.x = -0.145; f.add(tail); const fin = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.06, 4), m); fin.position.y = 0.083; fin.scale.z = 0.3; f.add(fin); for (const q of [-1, 1]) { ball(f, 0.015, toon(0xffffff), 0.075, 0.015, q * 0.031, 10); ball(f, 0.008, toon(0x1b2030), 0.081, 0.016, q * 0.041, 8); } return { f, tail }; };
    const a = fish(C.ball, 0.8), b = fish(0x4f86c6, 0.6); b.f.rotation.y = 2.4;
    const drops = Array.from({ length: 9 }, (_, i) => { const d = ball(g, 0.011 + (i % 3) * 0.003, toon(0xbfe6fb), 0, 0, 0, 8); d.castShadow = false; return d; });
    act(g, 1.9, (k, t) => {
      const fly = k >= 0 && k < 0.95, u = k / 0.95; a.f.rotation.set(0, 0.4, 0); if (fly) { a.f.position.set(-0.06 + u * 0.12, 0.24 + 0.62 * 4 * u * (1 - u), 0.02); a.f.rotation.z = 1.2 - u * 2.4; } else a.f.position.set(0.02 + sin(t * 0.9) * 0.015, 0.246 + sin(t * 1.7) * 0.006, 0.05); a.tail.rotation.y = sin(t * (fly ? 38 : 5)) * 0.5;
      b.f.position.set(-0.05 + sin(t * 0.7 + 2) * 0.02, 0.243 + sin(t * 1.4) * 0.005, -0.07); b.tail.rotation.y = sin(t * 4.4) * 0.4;
      const s = k < 0 ? -1 : k < 0.6 ? k : k > 0.92 ? k - 0.92 : -1; drops.forEach((d, i) => { const q = i * 0.7; d.visible = s >= 0 && s < 0.62; if (d.visible) d.position.set(sin(q) * (0.06 + s * 0.28), max(0.01, 0.28 + s * (1.5 + (i % 3) * 0.25) - 3.1 * s * s), Math.cos(q) * (0.06 + s * 0.28)); });
      const w = s >= 0 ? s / 0.62 : (t * 0.35) % 1; ring.scale.setScalar(0.5 + min(1, w) * 1.5); ring.visible = s >= 0 && s < 0.62;
    });
  },
};

export const TOWER_TOP = 1.0;
export const BUTLER_FURN = {
  // A 캣타워 (높이 약 1m): 기둥에 나비넥타이. 맨 위 방석(TOWER_TOP)에 집 고양이가 올라가 잠(homeCat.js). 누르면 매달린 방울이 흔들림
  A(g) {
    const pl = toon(0xf3ead8), nv = toon(0x39415f), rope = toon(0xd2b07c), rd = toon(C.red);
    rbox(g, 0.5, 0.06, 0.5, nv, 0, 0.03, 0, 0.025); rbox(g, 0.46, 0.015, 0.46, pl, 0, 0.066, 0, 0.006);
    cyl(g, 0.05, 0.05, 0.9, rope, 0.1, 0.5, -0.1, 18); for (let y = 0.1; y < 0.94; y += 0.042) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.0075, 6, 20), rope); m.rotation.x = PI / 2; m.position.set(0.1, y, -0.1); g.add(m); }
    cyl(g, 0.17, 0.17, 0.04, nv, -0.06, 0.46, 0.06, 32); cyl(g, 0.16, 0.165, 0.03, pl, -0.06, 0.492, 0.06, 32); cyl(g, 0.035, 0.035, 0.4, rope, -0.12, 0.26, 0.1, 14); // 가운데 발판
    cyl(g, 0.225, 0.225, 0.045, nv, 0, TOWER_TOP - 0.055, 0, 36); cyl(g, 0.2, 0.2, 0.02, pl, 0, TOWER_TOP - 0.022, 0, 32); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.028, 10, 36), pl); rim.rotation.x = PI / 2; rim.position.y = TOWER_TOP - 0.012; rim.castShadow = true; g.add(rim);
    const bow = grp(g, 0.1, 0.8, -0.03); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.075, 4), rd); w.rotation.z = s * PI / 2; w.position.x = s * 0.042; w.scale.z = 0.45; w.castShadow = true; bow.add(w); } ball(bow, 0.017, rd, 0, 0, 0.006, 10);
    const pom = grp(g, -0.16, TOWER_TOP - 0.07, 0.12); cyl(pom, 0.003, 0.003, 0.2, nv, 0, -0.1, 0, 5); ball(pom, 0.032, toon(0xf3c23a), 0, -0.22, 0, 14); ball(pom, 0.008, nv, 0, -0.245, 0.016, 8);
    act(g, 3, (k, t) => { const a = k < 0 ? 0 : exp(-k * 1.3) * min(1, (3 - k) / 0.4); pom.rotation.set(sin(t * 1.1) * 0.04 + a * sin(k * 7) * 0.55, 0, a * sin(k * 7 + 0.7) * 0.75); });
  },
  // B 은쟁반 밥상 (폭 약 0.44m): 누르면 은뚜껑이 열리고 고양이 만찬이 나옴
  B(g) {
    const sv = new THREE.MeshPhongMaterial({ color: 0xcfd6e0, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide }), hi = toon(0xeef2f7), or = toon(C.ball);
    lathe(g, [[0.02, 0.008], [0.15, 0.008], [0.2, 0.02], [0.222, 0.036], [0.216, 0.04], [0.19, 0.026], [0.02, 0.018]], sv, 0, 0, 0, 40); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 16, PI), sv); h.position.set(s * 0.215, 0.036, 0); h.rotation.set(PI / 2, 0, -s * PI / 2); h.castShadow = true; g.add(h); }
    cyl(g, 0.13, 0.1, 0.022, toon(0xffffff), 0, 0.034, 0, 32); const food = grp(g, 0, 0.066, 0); ball(food, 0.05, or, 0, 0, 0, 16).scale.set(1.7, 0.5, 0.95); const tail = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.055, 4), or); tail.rotation.z = -PI / 2; tail.scale.z = 0.9; tail.scale.x = 0.9; tail.position.x = -0.098; tail.castShadow = true; food.add(tail); ball(food, 0.007, toon(0x1b2030), 0.055, 0.018, 0.02, 8); for (let i = 0; i < 3; i++) rbox(food, 0.008, 0.006, 0.05, toon(0xffd9a8), 0.02 - i * 0.03, 0.025, 0, 0.002); for (const [x, z] of [[0.06, 0.055], [0.08, 0.04], [-0.02, -0.065]]) ball(food, 0.017, toon(C.leaf), x, -0.006, z, 8).scale.y = 0.6;
    const hinge = grp(g, 0, 0.034, -0.165), dome = grp(hinge, 0, 0, 0.165); const d = new THREE.Mesh(new THREE.SphereGeometry(0.165, 36, 16, 0, PI * 2, 0, PI / 2), sv); d.castShadow = true; dome.add(d); const r = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.007, 8, 40), hi); r.rotation.x = PI / 2; dome.add(r); cyl(dome, 0.008, 0.012, 0.025, hi, 0, 0.172, 0, 10); ball(dome, 0.02, hi, 0, 0.196, 0, 14);
    const paw = grp(dome, 0, 0.1, 0.132); paw.rotation.x = -0.65; for (const [x, y, q] of [[0, -0.008, 0.019], [-0.025, 0.018, 0.009], [-0.009, 0.029, 0.009], [0.009, 0.029, 0.009], [0.025, 0.018, 0.009]]) ball(paw, q, toon(0x9aa5b5), x, y, 0, 10).scale.z = 0.25; // 발자국 무늬
    const star = new THREE.Shape(); for (let i = 0; i < 8; i++) { const q = (i * PI) / 4, R = i % 2 ? 0.006 : 0.026; star[i ? 'lineTo' : 'moveTo'](sin(q) * R, Math.cos(q) * R); } const sg = new THREE.ShapeGeometry(star), sm = new THREE.MeshBasicMaterial({ color: 0xffd76a, side: THREE.DoubleSide }); const stars = [[-0.13, 0.12, 0.06], [0.13, 0.16, 0.04], [0.02, 0.21, 0.08], [0.08, 0.1, 0.12]].map((p) => { const m = new THREE.Mesh(sg, sm); m.position.set(...p); g.add(m); return m; });
    act(g, 4, (k, t) => { const u = k < 0 ? 0 : ease(min(1, k / 0.45)) * (1 - ease(min(1, max(0, (k - 3.3) / 0.5)))); hinge.rotation.x = -u * 1.25; hinge.position.y = 0.034 + u * 0.02; food.visible = u > 0.01; food.scale.setScalar(1 + (k > 0.3 && k < 1 ? abs(sin((k - 0.3) * 9)) * 0.12 : 0)); stars.forEach((m, i) => { const q = k < 0 ? 0 : max(0, sin(k * 5 + i * 1.6)) * u; m.visible = q > 0.02; m.scale.setScalar(q); m.rotation.z = t * 1.5 + i; }); });
  },
};

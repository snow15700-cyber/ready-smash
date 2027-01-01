// 🏠 이웃의 가구 — 김제빵·별 보는 사람 (docs/dev/npc.md 12장) + 김제빵 빵집 안의 진열대. 규칙은 neighborFurn.js와 같음: 원점 = 바닥 칸 가운데 · 앞 = +z · 누르면 g.userData.tap()
//  지금은 그 단골의 집(resident.js)과 시안(home-mock.html ?v=K-10·K-11)만 씀 — 가구점에는 사용자가 고른 뒤에
import * as THREE from 'three';
import { canvasTex } from '../../arena-kit.js';
import { rbox, toon } from '../home/homeBuild.js';
import { C, cyl, ball, lathe } from '../home/furnKit.js';
import { act } from './neighborFurnVillage.js';

const { PI, sin, cos, min, max, abs, exp } = Math, grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }, clamp = (k) => max(0, min(1, k)), ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const CRUST = 0xd9924a, CRUMB = 0xf0c27c, DARK = 0xb56f33;
const ring = (p, r, t, m, x, y, z, rx = PI / 2) => { const q = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 36), m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; p.add(q); return q; };

/* ── 빵 (바닥이 y = 0) ── */
const BREAD = {
  soboro(g, s = 1) { const m = toon(CRUMB); ball(g, 0.06 * s, toon(CRUST), 0, 0.022 * s, 0, 16).scale.y = 0.62; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.046 * s * Math.sqrt((i + 0.5) / 12); ball(g, 0.014 * s, m, cos(a) * r, (0.055 - (r / s) * 0.35) * s, sin(a) * r, 6); } },
  baguette(g) { const b = ball(g, 0.035, toon(CRUST), 0, 0.03, 0, 14); b.scale.set(0.95, 0.8, 4.2); for (let i = -2; i < 3; i++) rbox(g, 0.045, 0.006, 0.014, toon(0xf6dcae), 0, 0.055 - abs(i) * 0.0045, i * 0.045, 0.002).rotation.y = 0.6; },
  loaf(g) { rbox(g, 0.1, 0.07, 0.17, toon(CRUST), 0, 0.035, 0, 0.018); for (const z of [-0.05, 0, 0.05]) ball(g, 0.056, toon(DARK), 0, 0.07, z, 14).scale.set(1, 0.6, 0.62); },
  croissant(g) { const m = toon(CRUST), d = toon(DARK); for (let i = -3; i <= 3; i++) { const a = i * 0.42, q = ball(g, 0.03 - abs(i) * 0.005, i % 2 ? d : m, sin(a) * 0.065, 0.026 - abs(i) * 0.003, -cos(a) * 0.065 + 0.04, 10); q.scale.y = 0.95; } },
};
const put = (p, kind, x, y, z, yaw = 0, s = 1) => { const q = grp(p, x, y, z); q.rotation.y = yaw; q.scale.setScalar(s); BREAD[kind](q); return q; };

export const BAKER_FURN = {
  // A 작은 빵 오븐 (폭 0.48m, 책상 위에도): 누르면 불이 켜지고 빵이 부풀다가 → 문이 열리며 갓 구운 빵이 쑥
  A(g) {
    const cr = toon(0xfff3dc), rd = toon(0xd9533f), br = toon(0xc79a4e), dk = toon(0x3a2a26);
    rbox(g, 0.48, 0.04, 0.4, rd, 0, 0.035, 0, 0.015); for (const x of [-0.19, 0.19]) for (const z of [-0.14, 0.14]) cyl(g, 0.02, 0.024, 0.02, dk, x, 0.01, z, 12);
    rbox(g, 0.46, 0.3, 0.03, cr, 0, 0.2, -0.175, 0.012); for (const s of [-1, 1]) rbox(g, 0.05, 0.3, 0.37, cr, s * 0.205, 0.2, 0, 0.018); rbox(g, 0.48, 0.05, 0.4, rd, 0, 0.365, 0, 0.022); rbox(g, 0.37, 0.05, 0.03, cr, 0, 0.318, 0.172, 0.008);
    for (const [x, r] of [[-0.12, 0.3], [0, -0.4], [0.12, 0.9]]) { const k = cyl(g, 0.016, 0.016, 0.02, br, x, 0.318, 0.196, 14); k.rotation.x = PI / 2; rbox(g, 0.004, 0.022, 0.006, dk, x, 0.318, 0.208, 0.001).rotation.z = r; }
    const inn = new THREE.MeshBasicMaterial({ color: 0x4a2c20 }), back = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), inn); back.position.set(0, 0.175, -0.155); g.add(back);
    const coil = [0.08, 0.27].map((y) => { const m = new THREE.MeshBasicMaterial({ color: 0x5b3a2c }); const q = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.008, 0.01), m); q.position.set(0, y, -0.145); g.add(q); return m; });
    const tray = grp(g, 0, 0.115, 0); rbox(tray, 0.33, 0.012, 0.27, toon(0x9aa3ad), 0, 0, 0, 0.005); const buns = [[-0.1, 0.02], [0, -0.03], [0.1, 0.02]].map(([x, z]) => { const b = grp(tray, x, 0.008, z); BREAD.soboro(b, 0.95); return b; });
    const door = grp(g, 0, 0.062, 0.178); for (const [w, h, x, y] of [[0.36, 0.035, 0, 0.018], [0.36, 0.035, 0, 0.213], [0.035, 0.23, -0.163, 0.115], [0.035, 0.23, 0.163, 0.115]]) rbox(door, w, h, 0.022, rd, x, y, 0, 0.008); const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.17), new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); glass.position.set(0, 0.115, 0.004); door.add(glass); const h = cyl(door, 0.008, 0.008, 0.24, br, 0, 0.213, 0.03, 10); h.rotation.z = PI / 2;
    const puff = Array.from({ length: 7 }, () => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), q = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), m); g.add(q); return q; });
    const cold = new THREE.Color(0x4a2c20), hot = new THREE.Color(0xff8a2e), c0 = new THREE.Color(0x5b3a2c), c1 = new THREE.Color(0xff5a1f);
    act(g, 6.4, (k, t) => {
      const on = k < 0 ? 0 : ease(k / 0.3) * ease((6.4 - k) / 0.6), open = k < 0 ? 0 : ease((k - 2.2) / 0.35) * ease((5.8 - k) / 0.4), fl = 0.85 + 0.15 * sin(t * 17);
      inn.color.copy(cold).lerp(hot, on * 0.75 * fl); for (const m of coil) m.color.copy(c0).lerp(c1, on * fl); glass.material.opacity = 0.16 + on * 0.25;
      const s = k < 0 ? 1 : 0.55 + 0.45 * ease((k - 0.3) / 1.7); buns.forEach((b, i) => { const j = k > 2.3 && k < 3.2 ? abs(sin((k - 2.3) * 9 + i)) * 0.035 * (3.2 - k) : 0; b.scale.set(0.85 + s * 0.15, s, 0.85 + s * 0.15); b.position.y = 0.008 + j; });
      door.rotation.x = open * 1.45; tray.position.z = open * 0.16; g.rotation.z = k > 0.4 && k < 2.2 ? sin(t * 38) * 0.004 : 0;
      puff.forEach((q, i) => { const u = (k - 2.35 - i * 0.16) / 1.5; q.visible = k >= 0 && u > 0 && u < 1; if (q.visible) { q.position.set((i - 3) * 0.045 + sin(u * 5 + i) * 0.02, 0.2 + u * 0.5, 0.2 + u * 0.06); q.scale.setScalar(0.6 + u * 1.5); q.material.opacity = 0.55 * (1 - u); } });
    });
  },
  // B 소보로빵 빈백 (지름 약 0.9m, 앉는 면 0.4m): 누르면(앉으면) 푹신하게 눌렸다 부풀고 부스러기가 톡톡
  B(g) {
    const b = grp(g), top = (r) => 0.2 + 0.235 * Math.sqrt(max(0, 1 - (r / 0.45) ** 2)); ball(b, 0.45, toon(CRUST), 0, 0.2, 0, 36).scale.set(1, 0.5, 0.97); ball(b, 0.43, toon(0xf3dcae), 0, 0.1, 0, 30).scale.set(1, 0.24, 0.97);
    const N = 90, cm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.052, 1), toon(0xffffff), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); cm.castShadow = true; for (let i = 0; i < N; i++) { const r = 0.415 * Math.sqrt((i + 0.5) / N), a = i * 2.39996, s = 0.7 + ((i * 37) % 11) / 18; M.compose(new THREE.Vector3(cos(a) * r, top(r) - 0.008, sin(a) * r * 0.97), q.setFromEuler(e.set(i, i * 2, 0)), new THREE.Vector3(s, s * 0.72, s)); cm.setMatrixAt(i, M); cm.setColorAt(i, c.set([0xf0c27c, 0xe8b268, 0xf7d497][i % 3])); } b.add(cm);
    const bits = Array.from({ length: 10 }, (_, i) => ball(g, 0.012 + (i % 3) * 0.004, toon(CRUMB), 0, 0, 0, 6));
    act(g, 1.6, (k) => {
      const w = k < 0 ? 0 : exp(-k * 3.2) * cos(k * 13) * min(1, k * 14); b.scale.set(1 + w * 0.1, 1 - w * 0.26, 1 + w * 0.1);
      bits.forEach((m, i) => { const u = k - 0.05, a = i * 0.63, y = 0.36 + u * (1.5 + (i % 4) * 0.2) - 4.4 * u * u; m.visible = k > 0.05 && k < 1.5; if (m.visible) { const l = 0.3 + min(u, 0.6) * (0.45 + (i % 3) * 0.1); m.position.set(cos(a) * l, max(0.012, y), sin(a) * l); m.scale.setScalar(min(1, (1.5 - k) / 0.3)); } });
    });
  },
};

// 별자리 (그 안의 자리 −1~1 · 잇는 순서)
const SKY = [[[-1, 0.35], [-0.45, 0.5], [0, 0.25], [0.35, 0], [0.45, -0.55], [1, -0.6], [0.95, -0.02], [0.35, 0]], [[-1, 0.5], [-0.5, -0.45], [0, 0.25], [0.5, -0.5], [1, 0.4]], [[0, 1], [0.1, 0.35], [0, -0.9], [0.1, 0.35], [-0.75, 0.15], [0.1, 0.35], [0.85, 0.5]], [[-0.6, 0.9], [0.55, 0.8], [0.2, 0], [0.6, -0.9], [-0.5, -0.8], [-0.15, 0.05], [-0.6, 0.9]], [[-0.9, -0.3], [0, -0.7], [0.9, -0.3], [0.55, 0.5], [0, 0.15], [-0.55, 0.5], [-0.9, -0.3]]];
export const STAR_FURN = {
  // A 별자리 무드등 (높이 0.38m, 책상 위에도): 누르면 12초 동안 밤하늘이 둥글게 떠올라 별자리가 천천히 돎
  A(g) {
    const br = toon(0xc99a45), nv = toon(0x2c3566), Y0 = 0.25; cyl(g, 0.1, 0.13, 0.04, nv, 0, 0.02, 0, 28); cyl(g, 0.016, 0.026, 0.06, br, 0, 0.065, 0, 14); const arc = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.009, 8, 36, PI * 1.1), br); arc.position.y = Y0; arc.rotation.z = -PI * 1.05; arc.castShadow = true; g.add(arc);
    const orb = grp(g, 0, Y0, 0); orb.rotation.z = 0.35; const core = new THREE.MeshLambertMaterial({ color: 0x2c3566, emissive: 0x4a5cc0, emissiveIntensity: 0.15 }); ball(orb, 0.125, core, 0, 0, 0, 32); ring(orb, 0.126, 0.005, br, 0, 0, 0);
    const gold = new THREE.MeshBasicMaterial({ color: 0xffdf8a }); for (let i = 0; i < 26; i++) { const y = 1 - ((i + 0.5) / 26) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, s = new THREE.Mesh(new THREE.SphereGeometry(i % 4 ? 0.005 : 0.009, 6, 5), gold); s.position.set(cos(a) * r, y, sin(a) * r).multiplyScalar(0.125); orb.add(s); }
    // 떠오르는 밤하늘
    const sky = grp(g, 0, Y0, 0), R = 0.98, at = (az, el) => new THREE.Vector3(cos(el) * sin(az), sin(el), cos(el) * cos(az)).multiplyScalar(R), dome = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 40, 22, 0, PI * 2, 0, PI / 2 + 0.206), new THREE.MeshBasicMaterial({ color: 0x141c4a, transparent: true, side: THREE.BackSide, depthWrite: false })); sky.add(dome); const pool = new THREE.Mesh(new THREE.CircleGeometry(R * 0.998, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x141c4a, transparent: true, depthWrite: false })); pool.position.y = 0.045 - Y0; sky.add(pool); // 바닥까지 밤하늘 (위에서 내려다볼 때)
    const pts = [], seg = []; for (let n = 0; n < 9; n++) { const S = SKY[n % 5], az = (n * PI * 2) / (n < 6 ? 6 : 3) + (n < 6 ? 0 : 0.5), el = n < 6 ? 0.42 : 1.0, w = n < 6 ? 0.36 : 0.3, P = S.map(([x, y]) => at(az + (x * w) / cos(el), el + y * w * 0.75)); P.forEach((p, i) => { if (!pts.some((q) => q.distanceTo(p) < 0.01)) pts.push(p); if (i) seg.push(P[i - 1], p); }); } const big = pts.length; for (let i = 0; i < 70; i++) pts.push(at(i * 2.39996, Math.asin(0.05 + (0.93 * (i + 0.5)) / 70)));
    const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.03, 0), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, depthWrite: false, toneMapped: false }), pts.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(); stars.frustumCulled = false; sky.add(stars);
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.007, 0.007, 1), new THREE.MeshBasicMaterial({ color: 0x9db4ff, transparent: true, depthWrite: false, toneMapped: false }), seg.length / 2), Z = new THREE.Vector3(0, 0, 1); bars.frustumCulled = false; for (let i = 0; i < seg.length; i += 2) { const a = seg[i], b = seg[i + 1], d = b.clone().sub(a), l = d.length(); M.compose(a.clone().add(b).multiplyScalar(0.5), Q.setFromUnitVectors(Z, d.divideScalar(l)), V.set(1, 1, l)); bars.setMatrixAt(i / 2, M); } sky.add(bars); for (const m of [dome, pool, stars, bars]) m.raycast = () => {}; dome.renderOrder = pool.renderOrder = 2; bars.renderOrder = 3; stars.renderOrder = 4; Q.identity();
    act(g, 12, (k, t) => {
      const on = k < 0 ? 0 : ease(k / 1.1) * ease((12 - k) / 1.2); orb.rotation.y = t * (0.15 + on * 0.5); core.emissiveIntensity = 0.15 + on * 1.1; sky.visible = on > 0; if (!on) return;
      sky.scale.setScalar(0.15 + on * 0.85); pool.position.y = (0.045 - Y0) / sky.scale.y; sky.rotation.y = k * 0.16; dome.material.opacity = on * 0.62; pool.material.opacity = on * 0.55; bars.material.opacity = ease((k - 1.2) / 1.2) * on * 0.9; stars.material.opacity = on;
      pts.forEach((p, i) => { const s = (i < big ? 1.15 : 0.45) * (0.8 + 0.3 * sin(t * 3 + i * 1.9)); M.compose(p, Q, V.setScalar(s)); stars.setMatrixAt(i, M); }); stars.instanceMatrix.needsUpdate = true;
    });
  },
  // B 별똥별 망원경 (높이 약 1.3m): 누르면 경통이 하늘을 훑고 별똥별이 하나 지나감
  B(g) {
    const wd = toon(C.woodDark), br = toon(0xd0a04a), nv = toon(0x2f3b70), dk = toon(0x23283d), H = 0.86; for (let i = 0; i < 3; i++) { const l = grp(g, 0, H, 0); l.rotation.y = (i * PI * 2) / 3 + PI / 3; const q = grp(l); q.rotation.x = -0.25; cyl(q, 0.014, 0.017, 0.88, wd, 0, -0.44, 0, 10); cyl(q, 0.018, 0.018, 0.05, br, 0, -0.42, 0, 12); ball(q, 0.02, dk, 0, -0.875, 0, 10); } cyl(g, 0.045, 0.05, 0.05, br, 0, H, 0, 20); cyl(g, 0.02, 0.02, 0.08, br, 0, H + 0.06, 0, 14);
    const head = grp(g, 0, H + 0.11, 0), tube = grp(head); ball(head, 0.035, br, 0, 0, 0, 16); const part = (r1, r2, l, m, z) => { const c = cyl(tube, r1, r2, l, m, 0, 0.03, z, 28); c.rotation.x = PI / 2; return c; };
    part(0.062, 0.05, 0.4, nv, 0.1); part(0.072, 0.07, 0.09, br, 0.32); part(0.053, 0.053, 0.02, br, -0.07); part(0.036, 0.036, 0.14, br, -0.15); part(0.026, 0.03, 0.06, dk, -0.24); const len = cyl(tube, 0.06, 0.06, 0.004, new THREE.MeshPhongMaterial({ color: 0x9fd0ff, shininess: 120, specular: 0xffffff }), 0, 0.03, 0.364, 28); len.rotation.x = PI / 2; const f = cyl(tube, 0.013, 0.013, 0.16, br, 0.035, 0.1, -0.02, 12); f.rotation.x = PI / 2;
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), new THREE.MeshBasicMaterial({ color: 0xffdf8a })); s.position.set(-0.052 + i * 0.004, 0.05 + (i % 2) * 0.014, 0.02 + i * 0.08); tube.add(s); }
    const shot = grp(g), sm = new THREE.MeshBasicMaterial({ color: 0xffe9a0, toneMapped: false }), st = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), sm); shot.add(st); const tails = Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.034 * (1 - i / 13), 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd36b : 0x9fc0ff, transparent: true, opacity: 0.85 * (1 - i / 12), depthWrite: false, toneMapped: false })); shot.add(m); return m; });
    const path = (u, o) => o.set(-0.95 + u * 1.9, 1.75 + sin(u * PI) * 0.3 - u * 0.2, 0.3);
    act(g, 4, (k, t) => {
      const on = k < 0 ? 0 : ease(k / 0.5) * ease((4 - k) / 0.8), u = clamp((k - 1.1) / 1.3); tube.rotation.x = -0.5 - on * 0.28; head.rotation.y = 0.45 + sin(t * 0.3) * 0.06 + on * (-0.75 + ease(u) * 1.4);
      shot.visible = k > 1.1 && k < 2.9; if (!shot.visible) return; path(u, st.position); st.rotation.set(t * 5, t * 7, 0); st.scale.setScalar(u < 1 ? 1 : max(0.01, 1 - (k - 2.4) / 0.3)); tails.forEach((m, i) => { const q = clamp((k - 1.1 - (i + 1) * 0.035) / 1.3); path(q, m.position); m.visible = q < 1; });
    });
  },
};

// 🥖 김제빵 빵집 안: 계산대 + 벽 선반 + 오븐 받침 (보기만)
export function bakeryRoom(g) {
  const wd = toon(C.wood), dk = toon(C.woodDark), cr = toon(0xfff1d8), br = toon(0xb9694a); g.userData.tick = () => {}; g.userData.tap = () => {};
  const S = grp(g, 0.75, 0, -2.3); for (const x of [-1.15, 1.15]) rbox(S, 0.06, 1.95, 0.32, dk, x, 0.975, 0, 0.015); rbox(S, 2.3, 1.9, 0.03, cr, 0, 0.97, -0.145, 0.01); rbox(S, 2.44, 0.08, 0.38, dk, 0, 1.97, 0, 0.02);
  ['loaf', 'baguette', 'soboro', 'croissant'].forEach((kind, r) => { const y = 0.38 + r * 0.42; rbox(S, 2.26, 0.04, 0.32, wd, 0, y, 0, 0.01); for (let i = 0; i < 9; i++) put(S, kind, -0.98 + i * 0.245, y + 0.02, 0.02, kind === 'baguette' ? 0 : ((i * 7) % 5) * 0.12 - 0.25, kind === 'loaf' ? 1.3 : 1.45); });
  const K = grp(g, 0.75, 0, -0.75); rbox(K, 2.1, 0.82, 0.5, wd, 0, 0.41, 0, 0.03); for (let i = 0; i < 7; i++) rbox(K, 0.26, 0.6, 0.02, cr, -0.87 + i * 0.29, 0.42, 0.252, 0.008); rbox(K, 2.22, 0.06, 0.6, dk, 0, 0.85, 0, 0.02);
  for (const [x, kind] of [[-0.7, 'croissant'], [0.72, 'soboro']]) { cyl(K, 0.22, 0.2, 0.025, cr, x, 0.893, 0, 28); for (let i = 0; i < 5; i++) put(K, kind, x + cos(i * 1.257) * 0.12, 0.905, sin(i * 1.257) * 0.12, i, 1.1); } rbox(K, 0.26, 0.17, 0.2, toon(0xd9533f), 0.02, 0.965, -0.08, 0.03); rbox(K, 0.2, 0.08, 0.02, toon(0xcfe8d8), 0.02, 1.08, -0.02, 0.01).rotation.x = -0.35;
  const O = grp(g, -1.55, 0, -2.0); rbox(O, 1.0, 0.75, 0.8, br, 0, 0.375, 0, 0.03); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) rbox(O, 0.2, 0.12, 0.02, toon([0xc97b58, 0xa95c40, 0xd08a66][(x + y * 2) % 3]), -0.36 + x * 0.24 + (y % 2 ? 0.03 : -0.03), 0.12 + y * 0.17, 0.4, 0.01); rbox(O, 1.08, 0.06, 0.88, dk, 0, 0.77, 0, 0.02); cyl(O, 0.13, 0.16, 0.95, toon(0x8d98a5), 0, 2.02, -0.14, 20); 
  // 창밖: 불 켜진 눈 골목 그림 (방 쪽에서만 보임)
  const view = canvasTex(512, 400, (q, w, h) => { const s = q.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#26345f'); s.addColorStop(0.62, '#6d7fb4'); s.addColorStop(1, '#dfe8f8'); q.fillStyle = s; q.fillRect(0, 0, w, h);
    for (const [x, b, c] of [[20, 150, '#3b4a78'], [190, 190, '#44538a'], [360, 135, '#394874']]) { q.fillStyle = c; q.fillRect(x, 300 - b, 130, b); q.fillStyle = '#f4f8ff'; q.beginPath(); q.moveTo(x - 16, 302 - b); q.lineTo(x + 65, 250 - b); q.lineTo(x + 146, 302 - b); q.fill(); q.fillStyle = '#ffd98a'; for (let i = 0; i < 4; i++) q.fillRect(x + 24 + (i % 2) * 52, 322 - b + ((i / 2) | 0) * 46, 28, 30); }
    q.fillStyle = '#f2f6ff'; q.beginPath(); q.moveTo(0, 305); q.quadraticCurveTo(w / 2, 280, w, 308); q.lineTo(w, h); q.lineTo(0, h); q.fill(); for (let i = 0; i < 80; i++) { q.globalAlpha = 0.5 + (i % 5) / 10; q.beginPath(); q.arc((i * 137) % w, (i * 89) % h, 1.5 + (i % 3), 0, 7); q.fill(); } q.globalAlpha = 1; });
  const out = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.1), new THREE.MeshBasicMaterial({ map: view })); out.position.set(-2.75, 1.35, -0.5); out.rotation.y = PI / 2; g.add(out);
  const B = grp(g, 2.15, 0, 0.35); lathe(B, [[0.02, 0.01], [0.15, 0.01], [0.19, 0.32], [0.2, 0.33], [0.18, 0.33]], wd, 0, 0, 0, 20); for (let i = 0; i < 6; i++) { const q = put(B, 'baguette', cos(i) * 0.08, 0.36, sin(i) * 0.08, 0, 1.5); q.rotation.set(PI / 2 - 0.2 * sin(i), 0, 0.2 * cos(i)); }
}

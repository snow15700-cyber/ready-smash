// 🏠 이웃의 가구 — 가짜 펭귄·눈사람 아이 (docs/dev/npc.md 12장). 규칙은 neighborFurn.js와 같음: 원점 = 바닥 칸 가운데 · 앞 = +z · 누르면 g.userData.tap()
//  지금은 그 단골의 집(resident.js)과 시안(home-mock.html ?v=K-6…)만 씀 — 가구점에는 사용자가 고른 뒤에
import * as THREE from 'three';
import { canvasTex } from '../../arena-kit.js';
import { rbox, toon } from '../home/homeBuild.js';
import { C, cyl, ball, lathe } from '../home/furnKit.js';

const { PI, sin, cos, min, max, abs, exp, sqrt } = Math, grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const NAVY = 0x35436b, ORANGE = 0xff9a3c, SNOW = 0xf8fbff, ease = (k) => k * k * (3 - 2 * k);
// 누른 뒤 지난 시간(초)을 세어 주는 시계: play(지난 시간 | -1, 지금) · len = 한 번에 몇 초
function act(g, len, play) { let t0 = -1e9, now = 0; g.userData.tick = (t) => { now = t; const k = t - t0; play(k < len ? k : -1, t); }; g.userData.tap = () => { t0 = now; }; play(-1, 0); }
// 작은 펭귄 (높이 약 0.2m, 앞 = +z)
function tinyPenguin(p, x, y, z, s = 1) {
  const g = grp(p, x, y, z), nv = toon(NAVY), wh = toon(0xffffff); g.scale.setScalar(s);
  ball(g, 0.075, nv, 0, 0.085, 0, 16).scale.set(1, 1.15, 0.92); ball(g, 0.062, wh, 0, 0.08, 0.022, 16).scale.set(0.9, 1.1, 0.9); ball(g, 0.055, nv, 0, 0.18, 0, 16);
  for (const q of [-1, 1]) { ball(g, 0.008, toon(0x1b2030), q * 0.02, 0.19, 0.05, 8); ball(g, 0.024, toon(ORANGE), q * 0.032, 0.008, 0.03, 10).scale.set(1, 0.4, 1.5); const w = ball(g, 0.04, nv, q * 0.078, 0.1, 0, 10); w.scale.set(0.3, 1.2, 0.7); w.rotation.z = q * 0.35; }
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.035, 8), toon(ORANGE)); b.rotation.x = PI / 2; b.position.set(0, 0.176, 0.062); g.add(b); return g;
}

const PARTY = [0xff6f91, 0xffc145, 0x4fc3a1, 0x5aa9e6, 0xa78bfa], BALL_Y = 2.12, DOTS = 64;
export const PENGUIN_FURN = {
  // A 미러볼: 천장에 매달림. 누르면 12초 동안 돌며 색 빛 점이 바닥(벽을 알면 벽에도)을 훑음. g.userData.box = { x0, x1, z0, z1, h, cam } (가구 기준 벽 자리)
  A(g) {
    const top = 2.6, dark = toon(0x4a4f66); cyl(g, 0.08, 0.1, 0.06, dark, 0, top - 0.03, 0, 20); cyl(g, 0.007, 0.007, top - BALL_Y - 0.2, dark, 0, (top + BALL_Y + 0.2) / 2, 0, 6); cyl(g, 0.045, 0.06, 0.05, toon(0xe0b04a), 0, BALL_Y + 0.205, 0, 16);
    const tiles = (f) => canvasTex(512, 256, (q, w, h) => { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); q.fillStyle = '#5d6685'; q.fillRect(0, 0, w, h); for (let y = 0; y < 14; y++) for (let x = 0; x < 28; x++) { q.fillStyle = f(r(), r()); q.fillRect((x * w) / 28 + 1.5, (y * h) / 14 + 1.5, w / 28 - 3, h / 14 - 3); } });
    const map = tiles((a, b) => (a > 0.86 ? ['#ffd0dd', '#ffe8a8', '#c6f0e0', '#cfe6ff'][(b * 4) | 0] : `hsl(222 ${20 + b * 20}% ${58 + a * 38}%)`)), mat = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25, flatShading: true });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 14), mat); orb.position.y = BALL_Y; orb.castShadow = true; g.add(orb);
    const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.085, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), DOTS); dots.raycast = () => {}; dots.frustumCulled = false; dots.renderOrder = 3; g.add(dots);
    for (let i = 0; i < DOTS; i++) dots.setColorAt(i, new THREE.Color(PARTY[i % 5]));
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), N = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), W = new THREE.Vector3();
    act(g, 12, (k, t) => {
      const on = k < 0 ? 0 : ease(min(1, k / 0.6)) * ease(min(1, (12 - k) / 1)); orb.rotation.y = k < 0 ? orb.rotation.y : k * 1.1; mat.emissiveIntensity = 0.25 + on * 0.5; dots.visible = on > 0; dots.material.opacity = on * 0.62; if (!on) return;
      const B = g.userData.box, cam = B?.cam && g.worldToLocal(W.copy(B.cam.position));
      for (let i = 0; i < DOTS; i++) {
        const u = (i + 0.5) / DOTS, el = -0.16 - u * 1.25, az = i * 2.39996 + k * 0.55, dx = cos(el) * sin(az), dy = sin(el), dz = cos(el) * cos(az); let l = (0.03 - BALL_Y) / dy, ok = true; N.set(0, 1, 0);
        if (B) for (const [d, a, nx, nz] of [[dx, B.x0, 1, 0], [dx, B.x1, -1, 0], [dz, B.z0, 0, 1], [dz, B.z1, 0, -1]]) { const q = a / d; if (q > 0 && q < l) { l = q; N.set(nx, 0, nz); ok = !cam || cam.x * nx + cam.z * nz > a * (nx + nz) ; } }
        P.set(dx * l, BALL_Y + dy * l, dz * l); if (!B && P.x * P.x + P.z * P.z > 1.7) ok = false; if (N.y === 0 && (P.y > (B.h || 2.3))) ok = false;
        P.addScaledVector(N, 0.012); S.setScalar(ok ? 0.75 + 0.45 * sin(i * 5.1 + t * 2) * 0.5 : 0); M.compose(P, Q.setFromUnitVectors(Z, N), S); dots.setMatrixAt(i, M);
      }
      dots.instanceMatrix.needsUpdate = true;
    });
  },
  // B 펭귄 옷걸이: 걸어 둔 펭귄 옷. 누르면 아무도 없는데 날개를 파닥이고 지퍼가 오르내림
  B(g) {
    const wd = toon(C.wood), nv = toon(NAVY), cr = toon(0xfbf8ef), or = toon(ORANGE);
    cyl(g, 0.2, 0.22, 0.04, wd, 0, 0.02, 0, 24); cyl(g, 0.02, 0.025, 1.6, wd, 0, 0.82, -0.16, 10); ball(g, 0.035, wd, 0, 1.63, -0.16, 12);  rbox(g, 0.03, 0.03, 0.17, wd, 0, 1.52, -0.08, 0.01);
    const s = grp(g, 0, 1.36, 0.02);
    const body = lathe(s, [[0.02, -1.12], [0.2, -1.1], [0.25, -0.95], [0.24, -0.6], [0.2, -0.32], [0.12, -0.16], [0.03, -0.12]], nv, 0, 0, 0); body.scale.z = 0.62;
    const belly = ball(s, 0.2, cr, 0, -0.68, 0.062, 28); belly.scale.set(0.94, 2.0, 0.64);
    const zip = rbox(s, 0.014, 0.52, 0.012, toon(0x9aa3b8), 0, -0.64, 0.176, 0.004); zip.rotation.x = 0.02; const pull = grp(s, 0, -0.44, 0.19); ball(pull, 0.02, toon(0xf0b93a), 0, 0, 0, 10); rbox(pull, 0.018, 0.05, 0.01, toon(0xf0b93a), 0, -0.035, 0, 0.004);
    const hd = grp(s, 0, -0.03, 0.02); ball(hd, 0.185, nv, 0, 0, 0, 28).scale.set(1, 1, 0.86); const hole = grp(hd, 0, -0.035, 0.1); hole.rotation.x = 0.12; ball(hole, 0.112, toon(0x1f2640), 0, 0, 0.004, 24).scale.z = 0.62; const rim = new THREE.Mesh(new THREE.TorusGeometry(0.113, 0.016, 10, 36), cr); rim.position.z = 0.03; rim.castShadow = true; hole.add(rim); // 얼굴이 나오는 빈 구멍
    for (const q of [-1, 1]) { ball(hd, 0.04, toon(0xffffff), q * 0.064, 0.165, 0.062, 14); ball(hd, 0.02, toon(0x1b2030), q * 0.062, 0.172, 0.094, 10); ball(hd, 0.022, toon(0xf59ab0), q * 0.124, 0.112, 0.082, 10).scale.z = 0.5; }
    const beak = ball(hd, 0.056, or, 0, 0.118, 0.155, 14); beak.scale.set(1.15, 0.36, 1.2);
    const wings = [-1, 1].map((q) => { const w = grp(s, q * 0.19, -0.3, 0); const m = ball(w, 0.1, nv, q * 0.03, -0.2, 0, 16); m.scale.set(0.34, 2.1, 0.7); return w; });
    for (const q of [-1, 1]) { const f = ball(g, 0.085, or, q * 0.12, 0.07, 0.13, 14); f.scale.set(0.9, 0.42, 1.4); } // 아래에 나란히 벗어 둔 발
    act(g, 2.2, (k, t) => { const a = k < 0 ? 0 : ease(min(1, k / 0.15)) * ease(min(1, (2.2 - k) / 0.5)); s.rotation.z = a * sin(t * 13) * 0.05; s.position.y = 1.36; wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.13 + a * (0.75 + 0.45 * sin(t * 26))); }); pull.position.y = -0.44 - a * 0.36 * abs(sin(k * 2.9)); });
  },
  // C 책상 위 얼음 하키: 누르면 작은 펭귄이 퍽을 쳐서 골 → 빨간 불
  C(g) {
    const ice = toon(0xdff1fb), wd = toon(0x5b7fb8), red = toon(C.red);
    rbox(g, 0.92, 0.07, 0.46, wd, 0, 0.035, 0, 0.03); rbox(g, 0.84, 0.012, 0.38, ice, 0, 0.073, 0, 0.005);
    for (const z of [-0.21, 0.21]) rbox(g, 0.92, 0.05, 0.03, toon(0xffffff), 0, 0.095, z, 0.012); for (const x of [-0.445, 0.445]) rbox(g, 0.03, 0.05, 0.43, toon(0xffffff), x, 0.095, 0, 0.012);
    rbox(g, 0.014, 0.003, 0.37, red, 0, 0.08, 0, 0); const ring = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.084, 32).rotateX(-PI / 2), toon(C.blue)); ring.position.y = 0.0815; g.add(ring);
    const goal = grp(g, 0.36, 0.08, 0); for (const z of [-0.09, 0.09]) cyl(goal, 0.008, 0.008, 0.13, red, 0, 0.065, z, 8); const bar = cyl(goal, 0.008, 0.008, 0.196, red, 0, 0.13, 0, 8); bar.rotation.x = PI / 2;
    const net = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.18), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); net.position.set(0.03, 0.06, 0); goal.add(net);
    const lampM = new THREE.MeshLambertMaterial({ color: 0xd8434b, emissive: 0xff2a2a, emissiveIntensity: 0 }), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 8, 0, PI * 2, 0, PI / 2), lampM); lamp.position.set(0.445, 0.12, -0.14); g.add(lamp);
    const bird = tinyPenguin(g, -0.24, 0.08, 0.03, 0.95); bird.rotation.y = PI / 2; const stick = grp(bird, 0.085, 0.1, 0.03); const st = cyl(stick, 0.006, 0.006, 0.15, toon(C.woodDark), 0, -0.03, 0.02, 6); st.rotation.x = -0.35; rbox(stick, 0.014, 0.022, 0.06, toon(C.woodDark), 0, -0.092, 0.07, 0.004);
    const keeper = tinyPenguin(g, 0.29, 0.08, 0, 0.72); keeper.rotation.y = -PI / 2; const puck = cyl(g, 0.024, 0.024, 0.014, toon(0x2b2a3c), -0.13, 0.087, -0.045, 18);
    act(g, 3.2, (k) => { // 0.35초 치기 → 1초 안에 골 → 불 깜빡 → 제자리
      const q = k < 0 ? 0 : k, hit = q < 0.35 ? -sin((q / 0.35) * PI) * 0.8 : q < 0.6 ? sin(((q - 0.35) / 0.25) * PI) * 0.9 : 0, go = k < 0 ? 0 : min(1, max(0, (q - 0.38) / 0.5)); stick.rotation.x = -hit; const back = k < 0 ? 0 : ease(min(1, max(0, (q - 2.5) / 0.6)));
      puck.position.x = -0.13 + 0.51 * go * (1 - back); puck.position.z = -0.045 - 0.02 * go * (1 - back); keeper.position.z = k < 0 ? 0 : 0.065 * ease(min(1, max(0, (q - 0.45) / 0.3))) * (1 - back); keeper.rotation.x = 0;
      const win = q > 0.88 && q < 2.5; lampM.emissiveIntensity = win && q % 0.3 < 0.18 ? 1.5 : 0; bird.position.y = 0.08 + (win ? abs(sin((q - 0.88) * 9)) * 0.05 : 0);
    });
  },
};

// 얼굴 다섯: 웃음 · 윙크 · 깜짝 · 졸림 · 재채기 (그림 한 장, 누를 때마다 다음)
export const FACES = 5;
let faceT = null;
const faceTex = () => (faceT ||= canvasTex(256 * FACES, 256, (q, w, h) => {
  q.clearRect(0, 0, w, h); q.strokeStyle = q.fillStyle = '#2c2f38'; q.lineCap = 'round'; q.lineWidth = 13;
  const dot = (x, y, r = 15) => { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); }, arc = (x, y, r, a, b) => { q.beginPath(); q.arc(x, y, r, a, b); q.stroke(); }, line = (...p) => { q.beginPath(); p.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](x, y)); q.stroke(); }, blush = (X) => { q.save(); q.fillStyle = 'rgba(245,150,165,.75)'; for (const s of [-1, 1]) { q.beginPath(); q.ellipse(X + 128 + s * 84, 148, 21, 13, 0, 0, 7); q.fill(); } q.restore(); };
  for (let i = 0; i < FACES; i++) { const X = i * 256, a = X + 76, b = X + 180; blush(X);
    if (i === 0) { dot(a, 96); dot(b, 96); arc(X + 128, 150, 34, 0.25, PI - 0.25); }
    if (i === 1) { dot(a, 96); line([b + 20, 78], [b - 16, 96], [b + 20, 114]); arc(X + 128, 148, 38, 0.1, PI - 0.1); }
    if (i === 2) { arc(a, 92, 17, 0, 7); arc(b, 92, 17, 0, 7); q.beginPath(); q.ellipse(X + 128, 190, 17, 22, 0, 0, 7); q.fill(); }
    if (i === 3) { arc(a, 88, 20, 0.2, PI - 0.2); arc(b, 88, 20, 0.2, PI - 0.2); line([X + 112, 186], [X + 144, 186]); }
    if (i === 4) { line([a - 18, 78], [a + 16, 96], [a - 18, 114]); line([b + 18, 78], [b - 16, 96], [b + 18, 114]); q.beginPath(); q.ellipse(X + 128, 188, 32, 17, 0, 0, 7); q.fill(); }
  }
}));
export const KID_FURN = {
  // A 안 녹는 미니 눈사람 (높이 약 0.5m): 누르면 표정이 바뀜. face = 처음 표정
  A(g, face = 0) {
    const sn = toon(SNOW), tw = toon(0x7a5638), rd = toon(0xe0413c), b = grp(g);
    ball(b, 0.155, sn, 0, 0.135, 0, 24).scale.y = 0.9; const h = grp(b, 0, 0.335, 0); ball(h, 0.115, sn, 0, 0, 0, 24);
    for (const y of [0.12, 0.19]) ball(b, 0.014, toon(0x2c2f38), 0, y, sqrt(max(0, 1 - ((y - 0.135) / 0.14) ** 2)) * 0.153, 8);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.026, 10, 28), rd); scarf.rotation.x = PI / 2; scarf.position.y = 0.243; scarf.castShadow = true; b.add(scarf); const end = rbox(b, 0.05, 0.11, 0.02, rd, 0.06, 0.2, 0.132, 0.008); end.rotation.set(-0.2, 0.3, 0.12);
    const arms = [-1, 1].map((s) => { const a = grp(b, s * 0.135, 0.18, 0); const m = cyl(a, 0.006, 0.009, 0.17, tw, 0, 0.085, 0, 6); m.rotation.z = 0; const q = cyl(a, 0.004, 0.006, 0.055, tw, s * 0.018, 0.13, 0, 5); q.rotation.z = -s * 0.8; a.rotation.z = -s * 1.05; return a; });
    const map = faceTex().clone(); map.repeat.set(1 / FACES, 1); map.needsUpdate = true; const A = 0.95, f = new THREE.Mesh(new THREE.SphereGeometry(0.1175, 20, 16, PI / 2 - A, A * 2, PI / 2 - 0.85, 1.7), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })); h.add(f);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.085, 10), toon(0xff8a2b)); nose.rotation.x = PI / 2; nose.position.set(0, -0.005, 0.15); nose.castShadow = true; h.add(nose);
    const bk = grp(h, 0.02, 0.085, -0.01); bk.rotation.set(-0.12, 0, -0.18); cyl(bk, 0.052, 0.076, 0.095, rd, 0, 0.045, 0, 24); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.006, 6, 28), toon(0xf2ece2)); rim.rotation.x = PI / 2; bk.add(rim); ball(bk, 0.048, sn, 0, 0.092, 0, 16).scale.y = 0.4;
    let n = face; const set = () => { map.offset.x = (n % FACES) / FACES; }; set(); g.userData.face = (v) => { n = v; set(); };
    act(g, 0.7, (k, t) => { const a = k < 0 ? 0 : exp(-k * 5) * min(1, (0.7 - k) / 0.2); b.scale.set(1 + a * 0.1 * sin(k * 22), 1 - a * 0.14 * sin(k * 22), 1 + a * 0.1 * sin(k * 22)); arms.forEach((m, i) => { m.rotation.z = (i ? -1 : 1) * (1.05 - a * 0.9) ; }); h.rotation.z = sin(t * 0.9) * 0.03 + a * sin(k * 18) * 0.16; });
    const tap = g.userData.tap; g.userData.tap = () => { tap(); n++; set(); };
  },
  // B 숨바꼭질 양동이 (높이 약 0.45m): 누르면 들리면서 안에 숨은 눈덩이가 빼꼼
  B(g) {
    const rd = toon(0xe0413c), cr = toon(0xf2ece2), sn = toon(SNOW);
    for (const [x, z, r] of [[0.19, 0.1, 0.05], [-0.2, 0.06, 0.04], [0.02, 0.2, 0.035]]) ball(g, r, sn, x, r * 0.35, z, 14).scale.y = 0.6;
    const kid = grp(g); ball(kid, 0.13, sn, 0, 0.115, 0, 20).scale.y = 0.9; for (const q of [-1, 1]) { ball(kid, 0.014, toon(0x2c2f38), q * 0.045, 0.145, 0.118, 10); ball(kid, 0.02, toon(0xf59aa8), q * 0.08, 0.11, 0.1, 10).scale.z = 0.45; } const ns = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.05, 8), toon(0xff8a2b)); ns.rotation.x = PI / 2; ns.position.set(0, 0.12, 0.148); kid.add(ns);
    const b = grp(g, 0, 0, -0.17), q = grp(b, 0, 0, 0.17); cyl(q, 0.135, 0.195, 0.33, rd, 0, 0.17, 0, 32); for (const [y, r] of [[0.012, 0.198], [0.33, 0.138]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 36), cr); m.rotation.x = PI / 2; m.position.y = y; q.add(m); }
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.006, 6, 28, PI), toon(0xcdd4dc)); hd.position.set(0, 0.04, 0); hd.rotation.x = 1.25; q.add(hd); ball(q, 0.115, sn, 0, 0.335, 0, 20).scale.y = 0.5; ball(q, 0.045, sn, 0.06, 0.37, 0.03, 12);
    act(g, 2.6, (k) => { const u = k < 0 ? 0 : ease(min(1, k / 0.35)) * (1 - ease(min(1, max(0, (k - 1.9) / 0.25)))), w = k > 0.5 && k < 1.9 ? sin(k * 9) : 0; b.rotation.x = -u * 0.95; b.position.y = u * 0.05; kid.position.y = u * 0.02 + abs(w) * 0.02; kid.rotation.y = w * 0.25; kid.visible = u > 0.01; });
  },
  // C 눈썰매 언덕 모형: 누르면 꼬마 썰매가 미끄러져 내려갔다가 다시 올라옴
  C(g) {
    const L = 0.92, D = 0.44, top = (x) => 0.05 + 0.27 / (1 + exp((x + 0.02) * 13)); // x = −0.46(꼭대기) ~ 0.46
    const s = new THREE.Shape(); s.moveTo(-L / 2, 0.02); for (let i = 0; i <= 36; i++) { const x = -L / 2 + (i / 36) * L; s.lineTo(x, top(x)); } s.lineTo(L / 2, 0.02);
    const hill = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D - 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -D / 2 + 0.02), toon(SNOW)); hill.castShadow = hill.receiveShadow = true; g.add(hill); rbox(g, L + 0.06, 0.035, D + 0.04, toon(C.wood), 0, 0.0175, 0, 0.012);
    const tree = (x, z, k) => { const t = grp(g, x, top(x), z); t.scale.setScalar(k); cyl(t, 0.012, 0.014, 0.04, toon(0x7a5638), 0, 0.02, 0, 6); for (const [y, r] of [[0.06, 0.06], [0.1, 0.046], [0.135, 0.032]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, 0.065, 10), toon(0x4f8f6b)); c.position.y = y; c.castShadow = true; t.add(c); } ball(t, 0.016, toon(SNOW), 0, 0.168, 0, 8); };
    tree(-0.4, -0.15, 1); tree(-0.27, -0.17, 0.75); tree(0.3, -0.15, 1.15); tree(0.4, -0.06, 0.8); tree(-0.41, 0.16, 0.7);
    for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const x = -0.33 + i * 0.075, m = ball(g, 0.007, toon(0xc3d8ee), x, top(x) + 0.013, 0.05 + q * 0.035, 6); m.castShadow = false; } // 썰매 자국
    const sl = grp(g), rd = toon(0xe0413c); rbox(sl, 0.13, 0.014, 0.07, rd, 0, 0.022, 0, 0.006); const nose = rbox(sl, 0.03, 0.014, 0.07, rd, 0.072, 0.032, 0, 0.006); nose.rotation.z = 0.7; for (const z of [-0.026, 0.026]) rbox(sl, 0.13, 0.008, 0.008, toon(C.wood), 0, 0.008, z, 0.003);
    ball(sl, 0.03, toon(SNOW), -0.012, 0.055, 0, 14); ball(sl, 0.022, toon(SNOW), -0.012, 0.097, 0, 14); cyl(sl, 0.012, 0.017, 0.024, rd, -0.012, 0.125, 0, 14); const ns = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.02, 6), toon(0xff8a2b)); ns.rotation.z = -PI / 2; ns.position.set(0.018, 0.098, 0); sl.add(ns); // 눈사람 손님 (앞 = +x)
    const put = (x) => { const e = 0.03, a = Math.atan2(top(x + e) - top(x - e), e * 2); sl.position.set(x, top(x) + 0.013, 0.05); sl.rotation.z = a; };
    act(g, 4.4, (k) => { const d = k < 0 ? 0 : k < 1.1 ? ease(k / 1.1) ** 1.3 : k < 2 ? 1 : 1 - ease(min(1, (k - 2) / 2.3)); put(-0.33 + 0.64 * d); sl.rotation.y = k > 1.05 && k < 2 ? sin((k - 1.05) * 20) * exp(-(k - 1.05) * 5) * 0.3 : 0; });
  },
};

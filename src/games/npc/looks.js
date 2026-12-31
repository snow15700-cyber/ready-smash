// 🧭 숨은 단골들 — 일곱 사람의 옷·머리 (docs/dev/npc.md 6장: NPC가 입은 것 = 보상 아이템)
// 만드는 방식은 게임 아이템과 똑같음(outfits.js·hats.js 도우미). 불러오면 makeOutfit('npc_…')·makeHat('npc_…')로 씀. 아직 상점·SQL엔 없음.
import * as THREE from 'three';
import { OUTFIT_KIT as K, TOON, addOutfit, canvasTex, envCube, rng } from '../../outfits.js';
import { HAT_KIT as H, addHat } from '../../hats.js';

const { band, circle, FX, M, py, BY0, BY1, TW, lam, phong, mesh } = K;
const { sin, cos, PI } = Math;
const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: TOON, ...o });
const gold = () => phong('#f0b93a', { shininess: 120, specular: '#fff3c0', emissive: '#4a2c00', envMap: envCube('studio'), combine: THREE.MixOperation, reflectivity: 0.2 });
const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const at = (a, r, y) => [sin(a) * r, y, -cos(a) * r]; // 몸 둘레 자리: a = 앞에서 벌어진 각(+ = 오른쪽)
const poly = (g, color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(FX + M(x), py(y)) : g.moveTo(FX + M(x), py(y)))); g.closePath(); g.fill(); };
const stroke = (g, color, w, pts) => { g.strokeStyle = color; g.lineWidth = M(w); g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(FX + M(x), py(y)) : g.moveTo(FX + M(x), py(y)))); g.stroke(); };
// 몸 앞을 감싸는 천 한 장 (원통 일부)
const front = (root, tex, y0, y1, r0, r1, half, side = THREE.DoubleSide) => mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true, PI - half, half * 2), lam('#fff', { map: tex, side }), 0, (y0 + y1) / 2, 0, root);
const ring = (root, r, tube, y, m, tilt = 0) => { const o = mesh(new THREE.TorusGeometry(r, tube, 10, 44), m, 0, y, 0, root); o.rotation.x = PI / 2 + tilt; return o; };

/* ── 🍞 김제빵 '제빵 명장': 금단추 두 줄 흰 조리복 + 빨간 목수건 + 포도주색 앞치마 ── */
addOutfit('npc_baker', (root) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, '#fdfbf6'); K.grain(g, 0.4, BY1, 1500, 3, 'rgba(90,70,40,.05)');
    band(g, BY0, 0.42, '#4a4550'); // 바지: 잔체크
    for (let y = 0.02, r = 0; y < 0.42; y += 0.018, r++) for (let x = (r % 2) * M(0.018); x < TW; x += M(0.036)) { g.fillStyle = '#e8e2da'; g.fillRect(x, py(y + 0.018), M(0.018), M(0.018)); }
    stroke(g, '#c99326', 0.007, [[-0.1, 0.93], [-0.075, 0.42]]); stroke(g, '#c99326', 0.007, [[0.1, 0.93], [0.075, 0.42]]); // 두 겹 앞섶 테두리
    poly(g, '#f1ebe0', [[-0.11, BY1], [0.11, BY1], [0.05, 0.9], [-0.05, 0.9]]);
    K.atSides((x) => { g.fillStyle = 'rgba(120,100,80,.08)'; g.fillRect(x - M(0.02), 0, M(0.04), py(0.42)); });
    K.shoes(g, '#2b2622', '#6b5a48', 0.06);
  });
  const G = gold();
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const b = mesh(ball(0.0125, 14, 10), G, ...at(s * 0.33, 0.183, 0.86 - i * 0.075), root); b.scale.z = 0.7; }
  const red = lam('#d8343c'); ring(root, 0.105, 0.024, 0.955, red, -0.08); // 목수건
  mesh(ball(0.027), red, 0, 0.93, -0.135, root).scale.set(1.15, 0.9, 0.8);
  for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.03, 0.085, 4), red, s * 0.028, 0.885, -0.168, root); t.rotation.set(0.35, 0, s * 0.35); t.scale.z = 0.35; }
  const apron = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#7c2436'; g.fillRect(0, 0, w, h); const r = rng(9); g.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < 900; i++) g.fillRect(r() * w, r() * h, 2, 2);
    g.fillStyle = '#e4b04a'; g.fillRect(0, h - 30, w, 8); g.fillRect(0, h - 16, w, 4);
    g.strokeStyle = '#e4b04a'; g.lineWidth = 7; g.lineCap = 'round'; // 밀 이삭 자수
    for (const s of [-1, 1]) { g.save(); g.translate(w / 2 + s * 10, 176); g.rotate(s * 0.42); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -112); g.stroke(); g.fillStyle = '#e4b04a'; for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { g.beginPath(); g.ellipse(q * 10, -40 - i * 17, 6, 12, q * 0.6, 0, 7); g.fill(); } g.restore(); }
  });
  front(root, apron, 0.19, 0.5, 0.207, 0.191, 1.15); ring(root, 0.19, 0.012, 0.5, lam('#5d1826'));
});
addHat('npc_baker', (g) => {
  const hat = H.grp(g, 0, 0, 0.01); hat.rotation.x = 0.3;
  const pleat = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { const q = c.createLinearGradient(x, 0, x + 32, 0); q.addColorStop(0, 'rgba(130,110,90,.3)'); q.addColorStop(0.5, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(130,110,90,.3)'); c.fillStyle = q; c.fillRect(x, 0, 32, h); } });
  mesh(H.bandGeo(0.03, 0.1, 0.01), lam('#f7f2e8', { side: THREE.DoubleSide }), 0, 0, 0, hat); const G = gold();
  for (const [y, t] of [[0.036, 0.006], [0.095, 0.006]]) ring(hat, Math.sqrt(H.HR ** 2 - y * y) + 0.012, t, y, G);
  mesh(new THREE.LatheGeometry([[0.137, 0.095], [0.138, 0.17], [0.146, 0.25], [0.165, 0.31]].map((p) => new THREE.Vector2(...p)), 64), lam('#fff', { map: pleat, side: THREE.DoubleSide }), 0, 0, 0, hat); // 보통 요리사 모자보다 높은 기둥
  const puff = lam('#fff'); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; mesh(ball(0.062), puff, cos(a) * 0.125, 0.335 + (i % 2) * 0.012, sin(a) * 0.125, hat).scale.y = 0.86; } mesh(ball(0.135, 28, 18), puff, 0, 0.345, 0, hat).scale.y = 0.55;
  const cr = H.grp(hat, 0, 0.068, -0.166), crust = [lam('#c9782c'), lam('#e09a45')]; // 앞에 단 작은 크루아상
  for (let i = -3; i <= 3; i++) { const a = i * 0.34, b = mesh(ball(0.021 - Math.abs(i) * 0.0032, 12, 9), crust[Math.abs(i) % 2], sin(a) * 0.043, cos(a) * 0.03 - 0.022, -0.008, cr); b.scale.set(0.75, 1.15, 0.8); b.rotation.z = -a; }
});

/* ── 🎣 낚시 영감: 체크 남방 + 주머니 조끼 + 가슴 장화 · 미끼 달린 벙거지 ── */
addOutfit('npc_angler', (root) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, '#c9553f'); // 체크 남방
    for (let y = 0.4; y < 1; y += 0.075) { g.fillStyle = 'rgba(70,20,20,.42)'; g.fillRect(0, py(y + 0.03), TW, M(0.03)); g.fillStyle = 'rgba(255,235,200,.55)'; g.fillRect(0, py(y + 0.055), TW, M(0.005)); }
    const n = 14; for (let i = 0; i < n; i++) { const x = (i + 0.25) * (TW / n); g.fillStyle = 'rgba(70,20,20,.42)'; g.fillRect(x, 0, M(0.03), py(0.4)); g.fillStyle = 'rgba(255,235,200,.55)'; g.fillRect(x + M(0.05), 0, M(0.005), py(0.4)); }
    poly(g, '#f2e6d2', [[-0.05, BY1], [0.05, BY1], [0, 0.89]]);
    band(g, BY0, 0.45, '#3f6350'); K.grain(g, BY0, 0.45, 1600, 6, 'rgba(255,255,255,.06)'); band(g, 0.43, 0.45, '#2c4839'); // 가슴 장화(고무 바지)
    band(g, BY0, 0.13, '#2f4a3c'); band(g, BY0, 0.035, '#20332a'); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(FX - M(0.1), py(0.4), M(0.012), M(0.26));
  });
  const khaki = lam('#b79a62', { side: THREE.DoubleSide }), dark = lam('#8f7543'), half = 0.36;
  const vest = mesh(new THREE.CylinderGeometry(0.188, 0.197, 0.45, 40, 1, true, PI + half, PI * 2 - half * 2), khaki, 0, 0.6, 0, root); vest.name = 'vest';
  const sh = mesh(new THREE.SphereGeometry(0.189, 40, 10, -PI / 2 + half, PI * 2 - half * 2, 0.62, PI / 2 - 0.62), khaki, 0, 0.822, 0, root); sh.scale.y = 0.93; // 어깨
  for (const s of [-1, 1]) { // 앞섶 테두리 · 주머니 두 칸씩
    const e = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.45, 8), dark, ...at(s * half, 0.194, 0.6), root); e.rotation.x = 0.02;
    for (const [a, y, w, h] of [[s * 0.78, 0.735, 0.085, 0.075], [s * 0.82, 0.5, 0.105, 0.1]]) {
      const p = H.grp(root, ...at(a, 0.2, y)); p.rotation.y = -a; mesh(new THREE.BoxGeometry(w, h, 0.026), khaki, 0, 0, 0, p); mesh(new THREE.BoxGeometry(w + 0.008, 0.026, 0.032), dark, 0, h / 2 - 0.006, 0, p); mesh(ball(0.0065, 8, 6), lam('#f3e3b8'), 0, h / 2 - 0.01, -0.018, p);
    }
  }
  const tin = phong('#cfd6dc', { shininess: 90 }); const r0 = mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 18), tin, ...at(0.5, 0.207, 0.655), root); r0.rotation.y = -0.5;
  const fish = H.grp(root, ...at(0.5, 0.212, 0.6)); fish.rotation.y = -0.5; mesh(ball(0.022, 12, 8), lam('#4f9ed8'), 0, 0, 0, fish).scale.set(0.55, 1.2, 0.35); mesh(new THREE.ConeGeometry(0.016, 0.02, 3), lam('#f4c33a'), 0, -0.032, 0, fish);
  return (t) => { fish.rotation.z = sin(t * 2.1) * 0.16; };
});
addHat('npc_angler', (g) => {
  const hat = H.grp(g, 0, 0.05, 0.008); hat.rotation.set(0.24, 0, -0.05);
  const cloth = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#7f8b52'; c.fillRect(0, 0, w, h); H.grain(c, w, h, 3200, 0.13, 21); c.strokeStyle = 'rgba(40,45,20,.35)'; c.setLineDash([9, 6]); c.lineWidth = 3; for (const y of [20, 34, 48]) { c.beginPath(); c.moveTo(0, h - y); c.lineTo(w, h - y); c.stroke(); } });
  mesh(new THREE.LatheGeometry([[0.0001, 0.152], [0.08, 0.15], [0.122, 0.136], [0.14, 0.1], [0.158, 0.03], [0.165, 0.012], [0.205, -0.018], [0.247, -0.06]].map((p) => new THREE.Vector2(...p)), 60), lam('#fff', { map: cloth, side: THREE.DoubleSide }), 0, 0, 0, hat);
  ring(hat, 0.247, 0.006, -0.06, lam('#5f6a3a')); mesh(new THREE.CylinderGeometry(0.153, 0.162, 0.034, 48, 1, true), lam('#4d3b28', { side: THREE.DoubleSide }), 0, 0.034, 0, hat);
  const bob = []; // 띠에 꽂은 미끼들
  [[-0.75, '#e4483f', '#fff3dc'], [0.55, '#f2b632', '#3b7fc4'], [1.35, '#49a86a', '#f7e08a']].forEach(([a, c1, c2]) => {
    const p = H.grp(hat, ...at(a, 0.168, 0.04)); p.rotation.y = -a; mesh(ball(0.017, 12, 9), lam(c1), 0, 0, -0.004, p); mesh(ball(0.0095, 10, 8), lam(c2), 0, 0.004, -0.019, p);
    for (const s of [-1, 0, 1]) { const f = mesh(new THREE.ConeGeometry(0.0075, 0.05, 5), lam(s ? c2 : c1), s * 0.012, -0.03, 0, p); f.rotation.z = PI + s * 0.35; } bob.push(p);
  });
  return (t) => bob.forEach((p, i) => { p.rotation.z = sin(t * 2.4 + i * 2) * 0.09; });
});

/* ── 🚗 지각 대리: 위는 와이셔츠 + 삐뚤어진 넥타이, 아래는 잠옷 바지 · 까치집 머리 + 안대 ── */
addOutfit('npc_late', (root) => {
  const moon = (g, x, y, s) => { circle(g, x, y, s, '#ffe48c'); circle(g, x + s * 0.42, y - s * 0.2, s * 0.84, '#7fb2e5'); };
  K.skin(root, (g) => {
    band(g, BY0, BY1, '#fbfcff'); K.grain(g, 0.4, BY1, 900, 8, 'rgba(70,90,140,.05)');
    band(g, BY0, 0.42, '#7fb2e5'); // 잠옷 바지: 달·구름
    K.scatter(g, 0.1, 0.36, 24, 12, (x, y, r) => { if (r() < 0.5) moon(g, x, y, M(0.02)); else { g.fillStyle = '#fff'; for (const [dx, dy, s] of [[-0.018, 0, 0.013], [0, -0.007, 0.018], [0.019, 0, 0.013]]) { g.beginPath(); g.arc(x + M(dx), y + M(dy), M(s), 0, 7); g.fill(); } } });
    // 한쪽만 삐져나온 셔츠 자락 + 구김
    g.fillStyle = '#fbfcff'; g.beginPath(); g.moveTo(0, py(0.44)); g.lineTo(0, py(0.4)); g.bezierCurveTo(FX - M(0.3), py(0.4), FX - M(0.16), py(0.27), FX - M(0.03), py(0.29)); g.lineTo(FX, py(0.41)); g.bezierCurveTo(FX + M(0.1), py(0.39), FX + M(0.2), py(0.42), TW, py(0.4)); g.lineTo(TW, py(0.44)); g.fill();
    g.strokeStyle = 'rgba(90,110,160,.35)'; g.lineWidth = M(0.004); g.beginPath(); g.moveTo(FX - M(0.26), py(0.36)); g.quadraticCurveTo(FX - M(0.13), py(0.26), FX - M(0.02), py(0.285)); g.stroke();
    for (const [x, y, d] of [[-0.12, 0.62, 1], [0.1, 0.55, -1], [-0.09, 0.48, 1], [0.13, 0.7, -1], [-0.14, 0.76, 1]]) stroke(g, 'rgba(90,110,160,.22)', 0.005, [[x, y], [x + d * 0.03, y - 0.012], [x + d * 0.055, y + 0.004]]);
    stroke(g, 'rgba(90,110,160,.35)', 0.004, [[0.012, 0.95], [0.006, 0.42]]); K.buttons(g, 0.44, 0.88, 5, '#cfd6e6', 0.007, FX + M(0.008));
    g.strokeStyle = 'rgba(90,110,160,.4)'; g.lineWidth = M(0.004); g.strokeRect(FX + M(0.055), py(0.8), M(0.075), M(0.075)); // 가슴 주머니
    band(g, BY0, 0.055, '#f6f5f1');
  });
  const white = lam('#fdfdff', { side: THREE.DoubleSide }); // 깃: 한쪽은 접히고 한쪽은 섬
  const col = (s, up) => { const c = new THREE.Shape(); c.moveTo(0, 0); c.lineTo(0.07, 0.012); c.lineTo(0.052, -0.062); c.closePath(); const m = mesh(new THREE.ExtrudeGeometry(c, { depth: 0.006, bevelEnabled: false }), white, s * 0.008, up ? 0.965 : 0.957, -0.135, root); m.rotation.set(up ? -0.5 : 0.62, s * 0.42, up ? s * 0.55 : 0); m.scale.x = s; };
  col(1, false); col(-1, true);
  const tieTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#e2513f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd9a0'; g.lineWidth = 7; for (let y = -64; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 44); g.stroke(); } }); tieTex.repeat.set(12, 3.4); tieTex.offset.set(0.5, 1);
  const tie = H.grp(root, 0.014, 0.905, -0.176); tie.rotation.set(0.12, 0, 0.3); const T = lam('#fff', { map: tieTex });
  const shp = new THREE.Shape(); shp.moveTo(-0.014, 0); shp.lineTo(0.014, 0); shp.lineTo(0.034, -0.24); shp.lineTo(0, -0.28); shp.lineTo(-0.034, -0.24); shp.closePath();
  mesh(new THREE.ExtrudeGeometry(shp, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2 }), T, 0, 0, -0.006, tie); mesh(ball(0.021), lam('#c93f2f'), 0, 0.006, -0.002, tie).scale.set(1, 0.85, 0.7);
  ring(root, 0.1, 0.0085, 0.93, lam('#c93f2f'), 0.3);
  for (const s of [-1, 1]) { mesh(ball(0.064, 16, 10), lam('#8a90a0'), s * 0.075, 0.022, -0.085, root).scale.set(0.92, 0.55, 1.5); mesh(ball(0.05, 14, 8), lam('#f6f5f1'), s * 0.075, 0.04, -0.02, root).scale.set(0.9, 0.6, 1); } // 슬리퍼
  return (t) => { tie.rotation.z = 0.3 + sin(t * 1.5) * 0.03; };
});
addHat('npc_late', (g) => {
  const hair = toon('#43322c'), b = H.grp(g, 0, 0, 0); // 까치집
  const cap = mesh(H.capGeo(0.171, PI * 0.5), hair, 0, 0.012, 0.012, b); cap.rotation.x = 0.44; cap.scale.set(1.02, 1.04, 1.03);
  const tuft = []; const spike = (a, up, len, r, tilt) => { const p = H.grp(b, sin(a) * 0.15 * cos(up), sin(up) * 0.165 + 0.01, -cos(a) * 0.15 * cos(up) + 0.01), m = mesh(new THREE.ConeGeometry(r, len, 7), hair, 0, len * 0.36, 0, p); p.lookAt(p.position.clone().multiplyScalar(3)); m.rotation.x = PI / 2 + tilt; m.position.set(0, 0, len * 0.32); tuft.push(p); };
  for (const [a, u, l, r, k] of [[0.9, 0.95, 0.14, 0.046, 0.3], [-0.2, 1.4, 0.16, 0.044, -0.3], [2.2, 1.15, 0.17, 0.05, 0.5], [-2.4, 1.05, 0.16, 0.052, -0.4], [3.1, 0.65, 0.12, 0.05, 0.6], [1.75, 0.5, 0.11, 0.045, 0.7], [-1.75, 0.45, 0.13, 0.045, 0.7], [0.4, 1.28, 0.1, 0.036, 0.4], [-0.9, 1.15, 0.1, 0.038, -0.5]]) spike(a, u, l, r, k);
  const mk = H.grp(g, 0, 0, 0); mk.rotation.x = 0.5; // 이마로 올린 안대
  const face = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#7b6bb5'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; for (const s of [-1, 1]) { const x = w / 2 + s * 92; c.beginPath(); c.arc(x, 62, 36, 0.35, PI - 0.35); c.stroke(); for (const q of [-1, 0, 1]) { c.beginPath(); c.moveTo(x + q * 24, 98 - Math.abs(q) * 7); c.lineTo(x + q * 33, 116 - Math.abs(q) * 9); c.stroke(); } } });
  const r = 0.187; mesh(new THREE.CylinderGeometry(r - 0.016, r, 0.088, 40, 1, true, PI - 0.98, 1.96), lam('#fff', { map: face, side: THREE.DoubleSide }), 0, 0.052, 0, mk);
  for (const y of [0.01, 0.094]) { const q = mesh(new THREE.TorusGeometry(y > 0.05 ? r - 0.015 : r, 0.0065, 8, 30, 1.96), lam('#5d4f95'), 0, y, 0, mk); q.rotation.set(PI / 2, 0, -PI / 2 - 0.98); }
  const st = mesh(new THREE.TorusGeometry(0.181, 0.0075, 8, 44, PI * 2 - 1.96), lam('#5d4f95'), 0, 0.052, 0, mk); st.rotation.set(PI / 2, 0, -PI / 2 + 0.98);
  return (t) => tuft.forEach((p, i) => { p.children[0].rotation.z = sin(t * 1.7 + i) * 0.05; });
});

/* ── 🐱 고양이 집사: 진짜 집사 연미복 + 발바닥 자수 + 반창고 · 머리 위에 자는 고양이 ── */
const paw = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y + s * 0.35, s * 0.62, s * 0.5, 0, 0, 7); g.fill(); for (const [dx, dy] of [[-0.72, -0.2], [-0.26, -0.62], [0.26, -0.62], [0.72, -0.2]]) { g.beginPath(); g.ellipse(x + dx * s, y + dy * s, s * 0.21, s * 0.28, dx * 0.5, 0, 7); g.fill(); } };
addOutfit('npc_butler', (root) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, '#2a2c3a'); K.grain(g, BY0, BY1, 1800, 4, 'rgba(255,255,255,.05)');
    poly(g, '#ffffff', [[-0.085, BY1], [0.085, BY1], [0.05, 0.72], [-0.05, 0.72]]); poly(g, '#8d94a8', [[-0.052, 0.76], [0, 0.7], [0.052, 0.76], [0.085, 0.42], [0.03, 0.4], [0, 0.435], [-0.03, 0.4], [-0.085, 0.42]]); // 셔츠 · 회색 조끼
    for (const s of [-1, 1]) { poly(g, '#171925', [[s * 0.085, BY1], [s * 0.135, 0.9], [s * 0.125, 0.82], [s * 0.09, 0.6], [s * 0.05, 0.74]]); stroke(g, 'rgba(255,255,255,.12)', 0.003, [[s * 0.135, 0.9], [s * 0.09, 0.6]]); }
    band(g, BY0, 0.4, '#3b3d4d'); for (let x = 0; x < TW; x += M(0.026)) { g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, py(0.4), 2, M(0.36)); } // 줄무늬 바지
    paw(g, FX - M(0.128), py(0.72), M(0.019), '#f3c76a'); // 가슴 발바닥 자수
    const r = rng(33); g.strokeStyle = 'rgba(255,170,90,.75)'; g.lineWidth = 2.5; for (let i = 0; i < 70; i++) { const x = r() * TW, y = py(0.06 + r() * 0.62), a = r() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * 9, y + sin(a) * 9 + 5, x + cos(a) * 19, y + sin(a) * 19); g.stroke(); } // 붙은 고양이 털
    K.shoes(g, '#15151c', '#3a3a46', 0.06);
  });
  const G = gold(); for (let i = 0; i < 3; i++) mesh(ball(0.0095, 12, 8), G, 0, 0.66 - i * 0.075, -0.184, root).scale.z = 0.6;
  const black = lam('#171925'); for (const s of [-1, 1]) { const b = mesh(new THREE.ConeGeometry(0.03, 0.058, 12), black, s * 0.031, 0.935, -0.152, root); b.rotation.z = s * PI / 2; b.scale.z = 0.6; } mesh(ball(0.0135, 12, 8), black, 0, 0.935, -0.157, root);
  const chain = mesh(new THREE.TorusGeometry(0.045, 0.0035, 6, 24, PI), G, ...at(-0.27, 0.19, 0.6), root); chain.rotation.set(0, 0.27, PI); // 회중시계 줄
  const coat = lam('#20222f', { side: THREE.DoubleSide }), tails = []; // 제비 꼬리
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-0.085, 0); sh.lineTo(0.085, 0); sh.quadraticCurveTo(0.08, -0.2, s * 0.028 + 0.02, -0.4); sh.lineTo(s * 0.028 - 0.03, -0.38); sh.quadraticCurveTo(-0.085, -0.2, -0.085, 0); const p = H.grp(root, s * 0.082, 0.5, 0.172); p.rotation.y = s * 0.38; mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }), coat, 0, 0, 0, p); tails.push(p); }
  return (t) => tails.forEach((p, i) => { p.rotation.x = -0.13 + sin(t * 1.6 + i * 0.7) * 0.03; });
});
addHat('npc_butler', (g) => {
  const fur = toon('#f5a94c'), lite = toon('#fff1d8'), mark = toon('#d9822b'), pink = toon('#f79ab0'), b = H.grp(g, 0, 0.158, 0.018); b.rotation.x = 0.14;
  const body = mesh(ball(0.1, 28, 18), fur, 0.012, 0.042, 0.012, b); body.scale.set(1.24, 0.64, 1.02); // 동그랗게 만 몸
  for (const [x, z] of [[0.05, 0.02], [0.012, 0.035], [-0.028, 0.045]]) { const s = mesh(new THREE.TorusGeometry(0.062, 0.0085, 8, 20, PI * 0.72), mark, x, 0.044, z, b); s.rotation.set(0.12, PI / 2 + 0.25, 0.42); s.scale.set(0.94, 1.0, 1); }
  const hd = H.grp(b, -0.082, 0.05, -0.062); hd.rotation.set(0.12, 0.3, 0.16); mesh(ball(0.06, 24, 16), fur, 0, 0, 0, hd).scale.set(1.14, 0.92, 0.96); mesh(ball(0.03, 16, 10), lite, 0, -0.017, -0.041, hd).scale.set(1.15, 0.72, 0.75); mesh(ball(0.007, 8, 6), pink, 0, -0.006, -0.065, hd);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.024, 0.042, 4), fur, s * 0.041, 0.053, 0.004, hd); e.rotation.z = -s * 0.3; const i = mesh(new THREE.ConeGeometry(0.013, 0.026, 4), pink, s * 0.041, 0.05, -0.0115, hd); i.rotation.z = -s * 0.3; i.scale.z = 0.4; const y = mesh(new THREE.TorusGeometry(0.012, 0.0026, 6, 14, PI), toon('#4a2c1c'), s * 0.026, 0.009, -0.0545, hd); y.rotation.set(0, -s * 0.42, PI); }
  for (let i = -1; i < 2; i++) mesh(ball(0.011, 8, 6), mark, i * 0.017, 0.05, -0.022, hd).scale.set(0.45, 0.5, 1.4);
  for (const s of [0, 1]) mesh(ball(0.021, 12, 8), lite, -0.02 + s * 0.045, 0.012, -0.095, b).scale.set(0.95, 0.75, 1.25);
  const tail = H.grp(b, 0.122, 0.03, 0.012), cur = new THREE.CatmullRomCurve3([[0, 0, 0], [0.045, 0.002, -0.006], [0.07, -0.05, -0.008], [0.066, -0.12, -0.004], [0.085, -0.165, 0]].map((p) => new THREE.Vector3(...p))); mesh(new THREE.TubeGeometry(cur, 26, 0.0185, 10), fur, 0, 0, 0, tail); mesh(ball(0.0215, 12, 9), lite, 0.085, -0.165, 0, tail);
  return (t) => { const k = 1 + sin(t * 1.9) * 0.035; body.scale.set(1.24, 0.64 * k, 1.02); hd.position.y = 0.05 + sin(t * 1.9 - 0.5) * 0.0025; tail.rotation.set(sin(t * 0.9) * 0.16, 0, Math.max(0, sin(t * 0.9 + 1)) * 0.1); };
});

/* ── 🐧 가짜 펭귄: 지퍼 달린 펭귄 잠옷 + 물갈퀴 슬리퍼 · 얼굴이 보이는 펭귄 두건 ── */
const NAVY = '#2f3a5c';
addOutfit('npc_penguin', (root, char) => {
  const L = K.lathe([[0.09, 0.045], [0.165, 0.05], [0.212, 0.1], [0.226, 0.22], [0.222, 0.4], [0.204, 0.62], [0.184, 0.8], [0.15, 0.92], [0.11, 0.985]], 48);
  const tex = canvasTex(1024, 768, (g, w, h) => { // 돌림체 그림: 앞(−z) = u 0.5
    g.fillStyle = NAVY; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 5); }
    const x = w / 2; g.fillStyle = '#fbf8ef'; g.beginPath(); g.ellipse(x, h * 0.55, 152, 312, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(80,90,130,.5)'; g.lineWidth = 3; g.setLineDash([12, 9]); g.beginPath(); g.ellipse(x, h * 0.55, 141, 300, 0, 0, 7); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#8c95ab'; g.lineWidth = 13; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.8); g.stroke(); g.strokeStyle = '#e9edf5'; g.lineWidth = 3; for (let y = 4; y < h * 0.8; y += 11) { g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.stroke(); } // 지퍼
  }); tex.wrapS = THREE.RepeatWrapping; tex.offset.x = 0; const m = mesh(L, lam('#fff', { map: tex }), 0, 0, 0, root); m.name = 'suit';
  const pull = H.grp(root, 0, 0.8, -0.19); mesh(new THREE.TorusGeometry(0.012, 0.0032, 6, 14), phong('#d9dfe8', { shininess: 110 }), 0, -0.012, -0.004, pull); mesh(new THREE.BoxGeometry(0.013, 0.034, 0.005), phong('#f0b93a', { shininess: 90 }), 0, -0.036, -0.004, pull);
  const wings = []; for (const s of [-1, 1]) { const p = H.grp(root, s * 0.168, 0.76, 0); const w = mesh(ball(0.1, 18, 14), lam(NAVY), s * 0.034, -0.155, 0, p); w.scale.set(0.3, 1.72, 0.68); w.rotation.z = s * 0.2; const c = mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 18), lam('#465480'), s * 0.052, -0.238, 0, p); c.rotation.x = PI / 2; c.scale.y = 1.9; mesh(ball(0.036, 14, 10), lam('#f6f5f1'), s * 0.07, -0.315, -0.004, p); wings.push(p); } // 소매 끝에 진짜 손
  const tail = mesh(new THREE.ConeGeometry(0.06, 0.13, 10), lam(NAVY), 0, 0.17, 0.235, root); tail.rotation.x = 2.1;
  for (const s of [-1, 1]) { mesh(ball(0.07, 18, 10), lam('#ff9a3c'), s * 0.093, 0.028, -0.115, root).scale.set(1, 0.42, 1.45); for (const q of [-1, 0, 1]) mesh(ball(0.026, 10, 8), lam('#ff9a3c'), s * 0.093 + q * 0.04, 0.018, -0.205 + Math.abs(q) * 0.012, root).scale.set(0.9, 0.6, 1.2); }
  const cheer = K.cheerWatch(char); let f = 0;
  return (t, dt) => { if (cheer()) f = 1; f = Math.max(0, f - dt); const w = char.userData?.wing ?? 0; wings.forEach((p, i) => { p.rotation.z = (i ? 1 : -1) * (0.08 + w + f * (0.8 + Math.abs(sin(t * 20)) * 0.4)); }); pull.rotation.z = sin(t * 3) * 0.16; };
}, { ownArms: true });
addHat('npc_penguin', (g) => {
  const b = H.grp(g, 0, 0.004, 0.012), open = 0.98, R = 0.192, down = 0.2, fleece = lam(NAVY, { side: THREE.DoubleSide }); // 구의 극을 얼굴 쪽(−z, 조금 아래)으로 돌려 동그란 구멍
  const hood = H.grp(b); hood.rotation.x = -PI / 2 - down; mesh(new THREE.SphereGeometry(R, 48, 26, 0, PI * 2, open, PI - open), fleece, 0, 0, 0, hood); const rim = mesh(new THREE.TorusGeometry(sin(open) * R, 0.0125, 10, 48), lam('#fbf8ef'), 0, cos(open) * R, 0, hood); rim.rotation.x = PI / 2;
  const orange = lam('#ff9a3c'), top = H.grp(b); top.rotation.x = -0.08; // 이마 위 부리 챙·눈
  const beak = mesh(ball(0.056, 20, 12), orange, 0, 0.127, -0.172, top); beak.scale.set(1.12, 0.36, 1.2); beak.rotation.x = 0.1;
  for (const s of [-1, 1]) { mesh(ball(0.035, 18, 12), lam('#fff'), s * 0.062, 0.166, -0.096, top).scale.set(0.9, 1.05, 0.7); mesh(ball(0.0175, 14, 10), lam('#1b2030'), s * 0.058, 0.17, -0.118, top).scale.set(0.9, 1.1, 0.6); mesh(ball(0.0055, 8, 6), lam('#fff'), s * 0.058 + 0.006, 0.178, -0.128, top); mesh(ball(0.02, 12, 8), lam('#f59ab0'), s * 0.112, 0.128, -0.1, top).scale.set(1, 0.6, 0.45); }
  for (const s of [-1, 0, 1]) { const q = mesh(new THREE.ConeGeometry(0.013, 0.062, 7), lam(NAVY), s * 0.015, 0.218, 0.01, b); q.rotation.set(0.35, 0, -s * 0.45); }
});

/* ── ⛄ 눈사람인 척하는 아이: 퐁신한 흰 누빔 옷 + 숯 단추 + 나뭇가지 · 빨간 양동이 + 고무줄 당근 코 ── */
addOutfit('npc_snowkid', (root) => {
  const tex = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#fbfdff'; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(150,180,220,.13)' : 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); } });
  const cloth = lam('#fff', { map: tex }); // 누빔 세 덩이
  for (const [y, r, k] of [[0.2, 0.232, 0.86], [0.49, 0.216, 0.82], [0.745, 0.19, 0.84]]) mesh(ball(r, 40, 26), cloth, 0, y, 0, root).scale.y = k;
  const seam = lam('#c9d8ec'); ring(root, 0.196, 0.006, 0.352, seam); ring(root, 0.176, 0.006, 0.628, seam);
  for (const [y, r] of [[0.53, 0.211], [0.42, 0.205], [0.24, 0.231]]) mesh(ball(0.0235, 9, 7), lam('#2c2f38', { flatShading: true }), 0, y, -r, root).scale.z = 0.6;
  const twig = lam('#7a5638'); for (const s of [-1, 1]) { const p = H.grp(root, s * 0.17, 0.62, 0.05); p.rotation.z = s * -0.75; mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.3, 6), twig, 0, 0.15, 0, p); for (const [y, a] of [[0.19, 0.7], [0.24, -0.6]]) { const q = mesh(new THREE.CylinderGeometry(0.0045, 0.0075, 0.09, 5), twig, sin(-a) * 0.04, y + 0.035, 0, p); q.rotation.z = a; } }
  const knit = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#e2443f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff2d8'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 20, h); }); knit.wrapS = THREE.RepeatWrapping; knit.repeat.set(4, 1); const S = lam('#fff', { map: knit });
  ring(root, 0.142, 0.043, 0.905, S); const end = H.grp(root, -0.075, 0.885, -0.168); const e = mesh(new THREE.BoxGeometry(0.075, 0.22, 0.026, 1, 4), S, 0, -0.1, -0.012, end); e.rotation.x = 0.13; for (let i = -1; i < 2; i++) mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.035, 5), lam('#fff2d8'), i * 0.024, -0.226, 0.005, end);
  for (const s of [-1, 1]) mesh(ball(0.066, 16, 10), lam('#4f78b8'), s * 0.085, 0.026, -0.1, root).scale.set(0.95, 0.55, 1.4);
  return (t) => { end.rotation.z = 0.06 + sin(t * 1.4) * 0.05; };
});
addHat('npc_snowkid', (g) => {
  const b = H.grp(g, 0.018, 0.092, 0.018); b.rotation.set(0.2, 0, -0.16); const red = phong('#e0413c', { shininess: 45, side: THREE.DoubleSide }), rim = phong('#f2ece2', { shininess: 60 });
  mesh(new THREE.CylinderGeometry(0.108, 0.158, 0.205, 40, 1), red, 0, 0.1, 0, b); ring(b, 0.159, 0.0095, 0, rim); ring(b, 0.109, 0.006, 0.202, rim); ring(b, 0.1405, 0.0045, 0.075, phong('#b92f2f'));
  const h = mesh(new THREE.TorusGeometry(0.155, 0.0055, 6, 30, PI), phong('#cdd4dc', { shininess: 100 }), 0, 0.02, 0, b); h.rotation.set(-2.25, 0, 0); for (const s of [-1, 1]) mesh(ball(0.0135, 10, 8), rim, s * 0.157, 0.02, 0, b);
  const snow = lam('#fff'); mesh(ball(0.098, 24, 12), snow, 0, 0.202, 0, b).scale.y = 0.34; mesh(ball(0.036, 14, 10), snow, 0.055, 0.222, -0.03, b).scale.y = 0.7;
  const n = H.grp(g, 0, -0.012, -0.156); const c = mesh(new THREE.ConeGeometry(0.0235, 0.115, 10), lam('#ff8a2b'), 0, 0, -0.05, n); c.rotation.x = -PI / 2; for (const z of [-0.03, -0.055, -0.078]) { const q = mesh(new THREE.TorusGeometry(0.0235 * (1 + (z - 0.0075) / 0.115) + 0.0008, 0.0014, 5, 16, PI), lam('#d9681a'), 0, 0, z, n); q.rotation.z = 0.5; }
  const cord = mesh(new THREE.TorusGeometry(0.163, 0.0028, 6, 50), lam('#8d97a8'), 0, -0.012, 0, g); cord.rotation.x = PI / 2; // 고무줄 (가짜 코 티)
});

/* ── 🔭 별 보는 사람: 별자리 망토 · 돌아가는 작은 천문대 모자 ── */
addOutfit('npc_star', (root) => {
  const W = 1024, Hh = 768, r0 = rng(77), P = [];
  for (let i = 0; i < 170; i++) P.push([r0() * W, r0() * Hh, 0.8 + r0() * r0() * 3.2, r0()]);
  const CON = [[[120, 250], [190, 210], [262, 232], [330, 196], [352, 290], [440, 310], [456, 214]], [[610, 420], [672, 350], [742, 372], [716, 470], [800, 520]], [[846, 180], [905, 250], [962, 205]], [[200, 560], [276, 610], [250, 690]], [[470, 560], [540, 612], [520, 690]]]; // 북두칠성부터
  const sky = (glow) => canvasTex(W, Hh, (g) => {
    if (glow) { g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh); } else { const q = g.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#1c2350'); q.addColorStop(0.6, '#2c3a7c'); q.addColorStop(1, '#5a55a8'); g.fillStyle = q; g.fillRect(0, 0, W, Hh); }
    for (const [x, y, s, c] of P) circle(g, x, y, s, c < 0.25 ? '#ffe2a0' : '#dfe8ff');
    g.strokeStyle = glow ? 'rgba(150,170,255,.55)' : 'rgba(200,212,255,.6)'; g.lineWidth = 2.6; for (const L of CON) { g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); for (const [x, y] of L) K.star(g, x, y, 11, 4.4, '#ffe08a', 4, 0); }
    if (!glow) { g.fillStyle = '#e8bb55'; g.fillRect(0, Hh - 22, W, 9); g.fillRect(0, Hh - 8, W, 8); }
  });
  const mat = new THREE.MeshLambertMaterial({ map: sky(false), emissiveMap: sky(true), emissive: '#ffffff', emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const cape = mesh(K.lathe([[0.296, 0.07], [0.276, 0.2], [0.245, 0.42], [0.216, 0.64], [0.192, 0.8], [0.155, 0.91], [0.115, 0.965]], 56), mat, 0, 0, 0, root); { const p = cape.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + sin(Math.atan2(p.getX(i), p.getZ(i)) * 9) * 0.045 * Math.max(0, 1 - y / 0.75); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } cape.geometry.computeVertexNormals(); }
  K.skin(root, (g) => { band(g, BY0, BY1, '#3b3560'); K.shoes(g, '#6b4a34', '#3f2b1e', 0.075); }, undefined, 0.97);
  const fur = lam('#f3ecff'); for (let i = 0; i < 15; i++) { const a = (i / 15) * PI * 2; mesh(H.fuzzGeo(0.041, 0.13, 9, 12), fur, sin(a) * 0.128, 0.935 + cos(a) * 0.012, -cos(a) * 0.128, root); } // 폭신한 깃
  const G = gold(), br = H.grp(root, 0, 0.862, -0.193); br.rotation.x = 0.3; const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, r = i % 2 ? 0.0165 : 0.037; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } mesh(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }), G, 0, 0, -0.008, br);
  return (t) => { mat.emissiveIntensity = 0.5 + sin(t * 1.6) * 0.16 + sin(t * 3.7) * 0.07; br.rotation.y = sin(t * 0.9) * 0.1; };
});
addHat('npc_star', (g) => {
  const b = H.grp(g, 0, 0.082, 0.012); b.rotation.x = 0.17; const G = gold(), wall = lam('#efe9dc'), R = 0.142;
  mesh(new THREE.CylinderGeometry(R, R + 0.014, 0.062, 40), wall, 0, 0.03, 0, b); ring(b, R + 0.015, 0.0085, 0, G); const d = H.grp(b, 0, 0.064, 0); ring(d, R + 0.003, 0.0095, 0, lam('#4f5a94'));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.26; const w = mesh(new THREE.BoxGeometry(0.026, 0.032, 0.008), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), ...at(a, R + 0.0055, 0.03), b); w.rotation.y = -a; } // 불 켜진 창
  const slit = 0.23, skinM = phong('#7f8fd0', { shininess: 50, side: THREE.DoubleSide }); mesh(new THREE.SphereGeometry(R, 40, 18, -PI / 2 + slit, PI * 2 - slit * 2, 0, PI / 2), skinM, 0, 0, 0, d).rotation.y = 0; // 앞이 갈라진 둥근 지붕
  mesh(new THREE.SphereGeometry(R - 0.012, 24, 12, 0, PI * 2, 0, PI / 2), new THREE.MeshBasicMaterial({ color: '#1c2146' }), 0, 0, 0, d);
  for (const s of [-1, 1]) { const m = mesh(new THREE.TorusGeometry(R + 0.002, 0.006, 6, 24, PI / 2), lam('#4f5a94'), 0, 0, 0, d); m.rotation.y = PI / 2 + s * slit; }
  const tube = H.grp(d, 0, 0.05, -0.03); tube.rotation.x = -0.86; mesh(new THREE.CylinderGeometry(0.025, 0.021, 0.2, 18), G, 0, 0.075, 0, tube); mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.024, 18), lam('#4f5a94'), 0, 0.176, 0, tube); const lens = mesh(new THREE.CircleGeometry(0.0245, 20), new THREE.MeshBasicMaterial({ color: '#c9e6ff' }), 0, 0.1885, 0, tube); lens.rotation.x = -PI / 2;
  return (t) => { d.rotation.y = sin(t * 0.42) * 0.62; tube.rotation.x = -0.86 + sin(t * 0.7) * 0.08; };
});

const hair = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
export function beard(body) { // 낚시 영감 수염 (얼굴의 일부 — 보상 아이템엔 안 들어감)
  const g = new THREE.Group(), w = new THREE.MeshLambertMaterial({ color: '#eceae4' }), w2 = new THREE.MeshLambertMaterial({ color: '#d9d6cd' }); g.position.set(0, 1.17, 0); body.add(g);
  for (const [x, y, z, r] of [[0, -0.115, -0.122, 0.062], [-0.06, -0.098, -0.108, 0.048], [0.06, -0.098, -0.108, 0.048], [-0.105, -0.062, -0.09, 0.036], [0.105, -0.062, -0.09, 0.036], [0, -0.16, -0.122, 0.04]]) hair(g, new THREE.SphereGeometry(r, 14, 10), w, x, y, z);
  for (const s of [-1, 1]) { const m = hair(g, new THREE.SphereGeometry(0.036, 14, 9), w2, s * 0.032, -0.052, -0.158); m.scale.set(1.25, 0.55, 0.6); m.rotation.z = -s * 0.25; hair(g, new THREE.SphereGeometry(0.018, 10, 7), w2, s * 0.058, 0.043, -0.15).scale.set(1.5, 0.5, 0.6); }
  return g;
}

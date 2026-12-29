// 사이버펑크 옥상(1단계: 기본 화면) — 비 오는 보랏빛 밤, 네온 도시 한가운데 빌딩 옥상의 헬기장 위 탁구대.
// 바닥: 젖은 콘크리트 + 헬기장 원 + 네온이 비친 물웅덩이(빗방울 파문), 왼쪽(-x) 김 나는 환풍기·배관,
// 탁구대 옆 로봇 강아지(공을 눈으로 따라감), 둘레 낮은 난간 + 네온 띠.
// 도시: 네온 간판('24시 김제빵'·'스매시 반점'·'NEON PONG'·'준비하시고, 스매시!'·세로 간판), 광고 전광판(마스코트),
// 하늘을 헤엄치는 홀로그램 고래(옥상 둘레를 천천히 돎 → 양 팀 모두 보임), 모노레일(B팀 쪽), 빛 꼬리 나는 차.
// 참고 그림: 사용자가 준 AI 그림 3장(12/2) 중 '기본 화면'. 정전·득점 연출은 다음 단계 (docs/dev/arenas.md)
// 좌표: 탁구대 가운데 = 원점, 탁구대 긴 쪽 = z, A팀은 +z에서 -z를 본다. 옥상 바닥 = y 0
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded, canvasTex, glowSprite, std, addBox, petYaw, dotTex } from './arena-kit.js';

const RX = 9, RZ = 13;          // 옥상 반폭·반길이
const GROUND = -70;             // 빌딩 밑동 (안개에 묻혀 안 보임)
const PINK = '#ff4fd8', CYAN = '#4ff3ff', ORANGE = '#ffb15a', VIOLET = '#b18cff';

// 색 안 (1단계 시안: 주소 ?pal=1|2|3 으로 바꿔 보고 사용자가 고름. 기본 1)
const PALETTES = {
  1: { name: '보라 밤', sky: [[0, '#9a6ae0'], [0.08, '#7c58d4'], [0.3, '#4c3aa8'], [0.65, '#2d2580'], [1, '#1d1a62']], fog: '#4f3fa6',
    floor: '#5b5a8e', wallA: ['#43478f', '#23265e'], wallB: ['#55408f', '#2a2060'], par: 0x6d6aae, cap: 0x6a6ac0, hemi: ['#c2b4ff', '#4a3a8a', 1.55] },
  2: { name: '남색 밤', sky: [[0, '#5a7ae0'], [0.08, '#4462c8'], [0.3, '#2c3a98'], [0.65, '#1c2470'], [1, '#121a52']], fog: '#34479e',
    floor: '#4f5a8e', wallA: ['#384c8f', '#1d2a5e'], wallB: ['#3e4096', '#20235e'], par: 0x5f6eae, cap: 0x5a6ec0, hemi: ['#a9c2ff', '#33407a', 1.6] },
  3: { name: '분홍 노을 밤', sky: [[0, '#ff8ac8'], [0.08, '#d86ad0'], [0.3, '#7a44b8'], [0.65, '#3a2888'], [1, '#221a66']], fog: '#7a4cb0',
    floor: '#6a5a92', wallA: ['#4e478f', '#2a245e'], wallB: ['#6a3f8f', '#33205e'], par: 0x7a6aae, cap: 0x7a6ac0, hemi: ['#e0b8ff', '#5a3a8a', 1.55] },
};
const palOf = () => { try { return PALETTES[new URLSearchParams(location.search).get('pal')] || PALETTES[1]; } catch { return PALETTES[1]; } };

/* ================= 네온 글자 그림 ================= */
// parts = [['24시', PINK], [' 김제빵', CYAN]] — 글자마다 빛 번짐 + 하얀 심
function neonTex(parts, { w = 1024, h = 256, size = 150, border = PINK, panel = 'rgba(28,20,70,0.88)', vertical = false } = {}) {
  return canvasTex(w, h, (g) => {
    const r = Math.min(w, h) * 0.12;
    g.fillStyle = panel;
    g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, r); g.fill();
    // 테두리 네온관
    g.lineWidth = 10; g.strokeStyle = border; g.shadowColor = border; g.shadowBlur = 26;
    g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, r * 0.8); g.stroke(); g.stroke();
    g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.stroke();
    g.font = `900 ${size}px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    g.textBaseline = 'middle'; g.textAlign = 'center';
    const draw = (s, x, y, col) => {
      g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 34;
      g.fillText(s, x, y); g.fillText(s, x, y);
      g.shadowBlur = 0; g.globalAlpha = 0.55; g.fillStyle = '#ffffff'; g.fillText(s, x, y); g.globalAlpha = 1;
    };
    if (vertical) {
      const chars = parts.flatMap(([s, c]) => [...s].map((ch) => [ch, c]));
      const step = (h - 70) / chars.length;
      chars.forEach(([ch, c], i) => draw(ch, w / 2, 35 + step * (i + 0.5), c));
      return;
    }
    const widths = parts.map(([s]) => g.measureText(s).width), total = widths.reduce((a, b) => a + b, 0);
    let x = w / 2 - total / 2;
    parts.forEach(([s, c], i) => { draw(s, x + widths[i] / 2, h / 2 + 6, c); x += widths[i]; });
  });
}

// 간판 하나: 글자판 + 뒤 어두운 상자 + 은은한 빛 번짐. 얼굴이 (fx, fz) 쪽을 보게
function neonSign(root, tex, W, H, x, y, z, glowCol, { face = [0, 0], depth = 0.35 } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat); plate.position.z = depth / 2 + 0.01; g.add(plate);
  addBox(g, W * 0.96, H * 0.9, depth, std(0x1a1538, { roughness: 0.6 }), 0, 0, 0);
  const gl = glowSprite(glowCol, Math.max(W, H) * 1.5, 0.28); gl.position.z = depth / 2 + 0.4; g.add(gl);
  g.position.set(x, y, z);
  g.rotation.y = Math.atan2(face[0] - x, face[1] - z);
  g.traverse((o) => { o.userData.noFocus = true; });
  plate.userData.dyn = true; // 깜빡임(재질 색이 바뀜) — 합치지 않음 (뒤 상자는 합침)
  root.add(g);
  return { g, mat, base: 1 };
}

/* ================= 빌딩 ================= */
const TW = 6, TH = 7.2; // 창문 무늬 한 칸 크기(m): 창 4 × 2층
function facadeMat(seed, wall, win, lit) {
  const rnd = seeded(seed);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const e = document.createElement('canvas'); e.width = e.height = 64;
  const g = c.getContext('2d'), ge = e.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, 64, 64);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
    const x = 3 + col * 16, y = 9 + row * 32;
    g.fillStyle = win; g.fillRect(x, y, 10, 15);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x, y, 10, 3);
    if (rnd() < 0.28) { ge.fillStyle = lit[Math.floor(rnd() * lit.length)]; ge.fillRect(x, y, 10, 15); }
  }
  g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, 30, 64, 3); g.fillRect(0, 62, 64, 2); // 층 띠
  const map = new THREE.CanvasTexture(c), emap = new THREE.CanvasTexture(e);
  for (const t of [map, emap]) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.55, metalness: 0.1 });
}
// 상자 면마다 실제 크기로 창문 무늬를 반복 (모든 빌딩이 재질 하나를 같이 씀 → 합치기 좋음). 위·아래 면은 벽 색만
function facadeBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], null, null, [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (!dims[f]) { uv.setXY(i, 0.01, 0.01); continue; }
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / TW, (uv.getY(i) * dims[f][1]) / TH);
  }
  return geo;
}

/* ================= 로봇 강아지 (얼굴 = +z) ================= */
function buildRoboDog() {
  const g = new THREE.Group();
  const white = std(0xf1f2ff, { roughness: 0.35, metalness: 0.05 });
  const dark = std(0x191b33, { roughness: 0.25, metalness: 0.3 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x5ff4ff, toneMapped: false });
  const S = new THREE.SphereGeometry(1, 24, 16);
  const ball = (p, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const s = new THREE.Mesh(S, m); s.scale.set(r * sx, r * sy, r * sz); s.position.set(x, y, z); s.castShadow = true; p.add(s); return s; };
  // 몸 (앉은 자세)
  const body = ball(g, 0.27, white, 0, 0.36, -0.06, 1, 1.05, 1.15); body.rotation.x = -0.45;
  ball(g, 0.07, glow, 0, 0.46, 0.2, 1, 1, 0.4); // 가슴 불빛
  for (const sd of [-1, 1]) {
    ball(g, 0.15, white, sd * 0.2, 0.17, -0.12, 0.8, 0.9, 1.25);                 // 뒷다리
    ball(g, 0.075, dark, sd * 0.2, 0.05, 0.06, 1, 0.6, 1.4);                     // 뒷발
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.32, 12), white); leg.position.set(sd * 0.12, 0.18, 0.17); g.add(leg);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.014, 6, 16), glow); ring.rotation.x = Math.PI / 2; ring.position.set(sd * 0.12, 0.2, 0.17); g.add(ring);
    ball(g, 0.075, dark, sd * 0.12, 0.04, 0.22, 1, 0.65, 1.3);                   // 앞발
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.22, -0.32); g.add(tail);
  const tstick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 8), dark); tstick.position.y = 0.1; tail.add(tstick);
  ball(tail, 0.035, glow, 0, 0.21, 0);
  tail.rotation.x = -0.5;
  // 머리: 하얀 공 + 까만 얼굴창 + 하늘색 눈
  const head = new THREE.Group(); head.position.set(0, 0.78, 0.1); g.add(head);
  ball(head, 0.25, white, 0, 0, 0, 1.12, 0.95, 1);
  ball(head, 0.2, dark, 0, -0.01, 0.12, 1.08, 0.78, 0.62);
  const eyes = [-1, 1].map((sd) => ball(head, 0.048, glow, sd * 0.085, 0.0, 0.245, 0.9, 1.25, 0.35));
  const ears = [-1, 1].map((sd) => {
    const pv = new THREE.Group(); pv.position.set(sd * 0.17, 0.15, -0.02); pv.rotation.z = -sd * 0.5; head.add(pv);
    ball(pv, 0.11, dark, 0, 0.08, 0, 0.75, 1.15, 0.45);
    ball(pv, 0.03, glow, 0, 0.16, 0.035, 1, 1, 0.5);
    return pv;
  });
  // 발밑 빛 고리
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 32), new THREE.MeshBasicMaterial({ color: 0x5ff4ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.012; g.add(halo);
  g.traverse((o) => { o.userData.noFocus = o.material === glow || o === halo; });
  let look = 0, perk = 0, blink = 3;
  return {
    group: g,
    update(t, dt, yaw, j) {
      look += (Math.max(-1.2, Math.min(1.2, yaw)) - look) * (1 - Math.exp(-dt * 8));
      perk = Math.max(j, perk - dt * 2.5);
      head.rotation.y = look;
      head.rotation.z = Math.sin(t * 1.4) * 0.06 + perk * 0.15;
      head.rotation.x = Math.sin(t * 1.1) * 0.03 - perk * 0.1;
      ears.forEach((e, i) => { const sd = i ? 1 : -1; e.rotation.z = -sd * (0.5 - perk * 0.35 + Math.sin(t * 3 + i) * 0.04); });
      tail.rotation.z = Math.sin(t * (6 + perk * 14)) * (0.25 + perk * 0.4);
      // 눈: 가끔 깜빡, 공이 튀면 웃는 눈(납작)
      blink -= dt;
      const sy = blink < 0 ? 0.15 : perk > 0.3 ? 0.55 : 1.25;
      if (blink < -0.12) blink = 2.5 + Math.random() * 3;
      for (const e of eyes) e.scale.y = 0.048 * sy;
      halo.material.opacity = 0.25 + Math.sin(t * 2.4) * 0.1 + perk * 0.3;
    },
  };
}

/* ================= 홀로그램 고래 (얼굴 = +z, 길이 약 13m) ================= */
function buildWhale() {
  const g = new THREE.Group();
  const skin = new THREE.MeshBasicMaterial({ color: 0x7fe2ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const wire = new THREE.LineBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const add = (geo, parent = g) => {
    const m = new THREE.Mesh(geo, skin); parent.add(m);
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), wire); parent.add(l);
    return m;
  };
  // 몸통: 옆에서 본 윤곽(머리 쪽이 두툼)을 돌려 만들고 z축으로 눕힘
  const prof = [[0.02, -6.4], [0.45, -5.6], [0.95, -4], [1.55, -2], [1.95, 0], [2.1, 1.8], [1.95, 3.4], [1.5, 4.8], [0.85, 5.8], [0.05, 6.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const bodyGeo = new THREE.LatheGeometry(prof, 14);
  bodyGeo.rotateX(Math.PI / 2); bodyGeo.scale(1.05, 0.82, 1);
  add(bodyGeo);
  // 배 주름 줄
  for (let i = -2; i <= 2; i++) {
    const pts = []; for (let k = 0; k <= 10; k++) { const z = 5.4 - k * 0.75, r = 1.6; pts.push(new THREE.Vector3(i * 0.32, -r * 0.82 * Math.cos(i * 0.16) * (1 - (k / 10) ** 2 * 0.4) + 0.1, z)); }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
  }
  // 가슴지느러미
  const fins = [-1, 1].map((sd) => {
    const pv = new THREE.Group(); pv.position.set(sd * 1.7, -0.7, 2.4); g.add(pv);
    const fg = new THREE.SphereGeometry(1, 10, 6); fg.scale(1.6, 0.12, 0.55); fg.translate(sd * 1.5, 0, -0.3);
    add(fg, pv); pv.rotation.z = sd * -0.35;
    return pv;
  });
  // 꼬리 (위아래로 흔듦)
  const tail = new THREE.Group(); tail.position.set(0, 0, -6); g.add(tail);
  const fl = new THREE.Shape();
  fl.moveTo(0, 0.4); fl.bezierCurveTo(1.2, 0.2, 2.4, -0.2, 3.1, -1.5); fl.bezierCurveTo(2.0, -1.0, 1.0, -1.0, 0, -0.5);
  fl.bezierCurveTo(-1.0, -1.0, -2.0, -1.0, -3.1, -1.5); fl.bezierCurveTo(-2.4, -0.2, -1.2, 0.2, 0, 0.4);
  const flGeo = new THREE.ShapeGeometry(fl, 8); flGeo.rotateX(-Math.PI / 2); flGeo.translate(0, 0, -0.2);
  add(flGeo, tail);
  // 눈
  for (const sd of [-1, 1]) { const e = glowSprite(0xffffff, 0.5, 0.9); e.position.set(sd * 1.6, 0.35, 4.3); g.add(e); }
  // 몸 속 빛 + 주변 반짝이
  const core = glowSprite(0x7fe2ff, 9, 0.22); g.add(core);
  const N = 60, sp = new Float32Array(N * 3), rnd = seeded(77);
  for (let i = 0; i < N; i++) sp.set([(rnd() - 0.5) * 5, (rnd() - 0.5) * 4, (rnd() - 0.5) * 14], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcff8ff, size: 0.22, map: dotTex(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(sparks);
  g.traverse((o) => { o.userData.noFocus = true; o.frustumCulled = false; });
  return {
    group: g,
    update(t) {
      tail.rotation.x = Math.sin(t * 1.3) * 0.35;
      g.children[0].rotation.x = Math.sin(t * 1.3 + 1) * 0.03;
      fins.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.3 + i) * 0.15; });
      skin.opacity = 0.28 + Math.sin(t * 2.1) * 0.05;
      sparks.rotation.z = t * 0.2;
    },
  };
}

/* ================= 나는 차 (얼굴 = +x, 빛 꼬리) ================= */
let TRAIL_TEX = null;
function trailTex() {
  return TRAIL_TEX || (TRAIL_TEX = canvasTex(128, 16, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 3, w, h - 6);
  }));
}
function buildHoverCar(color, trail) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.6, 1.7, 3, 0.25), std(color, { roughness: 0.3, metalness: 0.4 })); g.add(body);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), std(0x9fdcff, { roughness: 0.1, metalness: 0.3, emissive: 0x2a5a8a, emissiveIntensity: 0.6 }));
  cab.scale.set(1.0, 0.45, 0.7); cab.position.set(0.2, 0.3, 0); g.add(cab);
  const strip = new THREE.MeshBasicMaterial({ color: trail, toneMapped: false });
  addBox(g, 3.4, 0.06, 1.72, strip, 0, -0.18, 0);
  const tm = new THREE.MeshBasicMaterial({ map: trailTex(), color: trail, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  for (const sz of [-0.55, 0.55]) {
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.22), tm); tr.position.set(-6.3, -0.05, sz); g.add(tr);
    const tr2 = tr.clone(); tr2.rotation.x = Math.PI / 2; g.add(tr2);
  }
  const head = glowSprite(0xfff3d0, 1.6, 0.95); head.position.set(1.9, 0, 0); g.add(head);
  const under = glowSprite(trail, 3.2, 0.5); under.position.set(0, -0.45, 0); g.add(under);
  g.traverse((o) => { o.userData.noFocus = true; });
  return g;
}

/* ================= 광고 전광판 (마스코트 + 광고 3개가 돌아가며) ================= */
function makeBillboard() {
  const W = 320, H = 480;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const font = (px) => `900 ${px}px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  const text = (s, x, y, px, col, glowC = col) => { g.font = font(px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = glowC; g.shadowBlur = 14; g.fillStyle = col; g.fillText(s, x, y); g.shadowBlur = 0; };
  const bg = (a, b) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  const ads = [
    // 1) 로봇 강아지 마스코트가 손 흔들기
    (t) => {
      bg('#5fd6ff', '#2a4fd0');
      text('준비하시고,', W / 2, 52, 40, '#ffffff', '#ffffff');
      text('스매시!', W / 2, 100, 52, '#fff36b', '#ffb15a');
      const cx = W / 2, cy = 270;
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(cx, cy + 30, 120, 0, 7); g.fill();
      g.fillStyle = '#f4f6ff'; g.beginPath(); g.ellipse(cx, cy + 105, 72, 60, 0, 0, 7); g.fill();      // 몸
      const wave = Math.sin(t * 7) * 0.5;
      g.save(); g.translate(cx + 62, cy + 80); g.rotate(-0.9 + wave); g.fillStyle = '#f4f6ff'; g.beginPath(); g.ellipse(0, -38, 18, 40, 0, 0, 7); g.fill(); g.restore(); // 흔드는 팔
      g.fillStyle = '#1b1d38';
      for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * 62, cy - 50, 22, 36, sd * 0.5, 0, 7); g.fill(); } // 귀
      g.fillStyle = '#f4f6ff'; g.beginPath(); g.ellipse(cx, cy, 92, 80, 0, 0, 7); g.fill();           // 머리
      g.fillStyle = '#1b1d38'; g.beginPath(); g.ellipse(cx, cy + 6, 70, 52, 0, 0, 7); g.fill();          // 얼굴창
      g.strokeStyle = '#5ff4ff'; g.lineWidth = 9; g.lineCap = 'round'; g.shadowColor = '#5ff4ff'; g.shadowBlur = 12;
      for (const sd of [-1, 1]) { g.beginPath(); g.arc(cx + sd * 28, cy + 12, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } // 웃는 눈
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,120,170,0.6)'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * 50, cy + 34, 10, 6, 0, 0, 7); g.fill(); }
      text('NEON PONG 리그 개막', W / 2, 438, 30, '#ffffff', '#5ff4ff');
    },
    // 2) 24시 김제빵
    (t) => {
      bg('#ff8fd8', '#7a3cd0');
      text('24시', W / 2, 60, 46, '#ffffff', PINK);
      text('김제빵', W / 2, 115, 60, '#fff36b', ORANGE);
      const cy = 280 + Math.sin(t * 3) * 6;
      g.fillStyle = '#e8a25a'; g.beginPath(); g.ellipse(W / 2, cy, 105, 62, 0, 0, 7); g.fill();          // 소금빵
      g.fillStyle = '#c97a3a'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(W / 2 + i * 34, cy - 10, 10, 46, 0.5, 0, 7); g.fill(); }
      g.fillStyle = '#ffffff'; for (let i = 0; i < 14; i++) g.fillRect(W / 2 - 80 + ((i * 37) % 160), cy - 40 + ((i * 23) % 50), 6, 6);
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 5;
      for (let k = 0; k < 3; k++) { const x = W / 2 - 40 + k * 40, ph = t * 2 + k; g.beginPath(); g.moveTo(x, cy - 80); g.bezierCurveTo(x + 14 * Math.sin(ph), cy - 110, x - 14 * Math.sin(ph), cy - 130, x, cy - 160); g.stroke(); }
      text('갓 구운 소금빵', W / 2, 400, 34, '#ffffff', '#ffffff');
      text('밤새 열려 있어요', W / 2, 444, 26, '#ffe6ff', PINK);
    },
    // 3) 스매시 반점
    (t) => {
      bg('#ffb15a', '#d0305a');
      text('스매시 반점', W / 2, 70, 50, '#ffffff', '#ff4f6a');
      const cy = 270;
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(W / 2, cy + 30, 120, 42, 0, 0, 7); g.fill();    // 그릇
      g.fillStyle = '#3a2210'; g.beginPath(); g.ellipse(W / 2, cy + 18, 96, 30, 0, 0, 7); g.fill();     // 짜장
      g.strokeStyle = '#f2d27a'; g.lineWidth = 6;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(W / 2 - 50 + i * 20, cy + 20, 24, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      g.fillStyle = '#7ad04a'; g.fillRect(W / 2 - 8, cy - 6, 16, 10);
      // 젓가락이 집었다 놓았다
      const lift = (Math.sin(t * 4) + 1) * 20;
      g.strokeStyle = '#6a3a1a'; g.lineWidth = 7; g.beginPath(); g.moveTo(W / 2 + 30, cy - 120 - lift); g.lineTo(W / 2 + 6, cy - lift * 0.4); g.moveTo(W / 2 + 50, cy - 120 - lift); g.lineTo(W / 2 + 20, cy - lift * 0.4); g.stroke();
      text('짜장 한 그릇', W / 2, 390, 36, '#ffffff', '#ffffff');
      text('탁구 이기면 곱빼기!', W / 2, 440, 28, '#fff36b', ORANGE);
    },
  ];
  let cur = -1, last = -1;
  const draw = (t) => {
    const k = Math.floor(t / 7) % ads.length;
    const sw = (t % 7) < 0.35; // 바뀌는 순간 지지직
    g.save(); ads[k](t); g.restore();
    // 주사선
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = (t * 40) % 6; y < H; y += 6) g.fillRect(0, y, W, 2);
    if (sw) for (let i = 0; i < 10; i++) { const y = Math.random() * H, hh = 4 + Math.random() * 20; g.drawImage(c, 0, y, W, hh, (Math.random() - 0.5) * 40, y, W, hh); }
    tex.needsUpdate = true; cur = k;
  };
  draw(0);
  return {
    tex,
    tick(t) {
      const f = Math.floor(t * 8); // 초당 8번만 다시 그림
      if (f !== last) { last = f; draw(t); }
    },
    get ad() { return cur; },
  };
}

/* ================= 배경 짓기 ================= */
export function buildCyber() {
  const root = new THREE.Group();
  const rnd = seeded(2077);
  const P = palOf();

  // ---------- 하늘 (보랏빛 밤 — 어둡지 않게) ----------
  const skyTex = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    for (const [k, c] of P.sky) gr.addColorStop(k, c);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const skyGeo = new THREE.SphereGeometry(330, 32, 16);
  { const uv = skyGeo.attributes.uv, p = skyGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, Math.max(0, p.getY(i) / 330)); }
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10; root.add(sky);

  // ---------- 옥상 바닥 (젖은 콘크리트 + 헬기장 원) ----------
  const PX = 48;
  const floorTex = canvasTex(RX * 2 * PX, RZ * 2 * PX, (g, w, h) => {
    g.fillStyle = P.floor; g.fillRect(0, 0, w, h);
    const r2 = seeded(5);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r2() < 0.5 ? 'rgba(20,18,60,0.10)' : 'rgba(200,190,255,0.07)'; g.fillRect(r2() * w, r2() * h, 2 + r2() * 5, 2 + r2() * 4); }
    for (let i = 0; i < 26; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(30,26,80,0.22)'); gr.addColorStop(1, 'rgba(30,26,80,0)'); g.save(); g.translate(r2() * w, r2() * h); g.scale(60 + r2() * 140, 40 + r2() * 100); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } // 젖은 얼룩
    g.strokeStyle = 'rgba(20,18,55,0.35)'; g.lineWidth = 2;  // 바닥판 이음매
    for (let x = 0; x <= w; x += 3 * PX) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 3 * PX) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const cx = w / 2, cy = h / 2;
    g.strokeStyle = 'rgba(232,228,255,0.78)'; g.lineWidth = 0.38 * PX; g.beginPath(); g.arc(cx, cy, 5.6 * PX, 0, 7); g.stroke();
    g.lineWidth = 0.12 * PX; g.beginPath(); g.arc(cx, cy, 4.6 * PX, 0, 7); g.stroke();
    g.fillStyle = 'rgba(232,228,255,0.5)';                                 // 큰 H (탁구대 밑)
    g.fillRect(cx - 1.6 * PX, cy - 2.6 * PX, 0.55 * PX, 5.2 * PX); g.fillRect(cx + 1.05 * PX, cy - 2.6 * PX, 0.55 * PX, 5.2 * PX); g.fillRect(cx - 1.6 * PX, cy - 0.28 * PX, 3.2 * PX, 0.56 * PX);
    g.strokeStyle = 'rgba(255,214,90,0.55)'; g.lineWidth = 0.14 * PX; g.setLineDash([0.6 * PX, 0.4 * PX]); // 가장자리 안전선
    g.strokeRect(0.6 * PX, 0.6 * PX, w - 1.2 * PX, h - 1.2 * PX); g.setLineDash([]);
  });
  const floorM = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.05 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2), floorM);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  // 옥상 아래 빌딩 몸통
  const wallA = facadeMat(11, ...P.wallA, ['#7ff0ff', '#c9b6ff', '#ffd59a', '#9fb4ff', '#ff9ae6']);
  const wallB = facadeMat(12, ...P.wallB, ['#ff9ae6', '#7ff0ff', '#ffe08a', '#c9b6ff', '#9fb4ff']);
  { const b = new THREE.Mesh(facadeBox(RX * 2 + 0.6, -GROUND, RZ * 2 + 0.6), wallA); b.position.y = GROUND / 2 - 0.02; root.add(b); }
  // 난간 + 네온 띠
  const parM = std(P.par, { roughness: 0.6 });
  const neonC = new THREE.MeshBasicMaterial({ color: 0x5ff4ff, toneMapped: false }), neonP = new THREE.MeshBasicMaterial({ color: 0xff5fd8, toneMapped: false });
  for (const sd of [-1, 1]) {
    addBox(root, 0.5, 0.9, RZ * 2 + 0.5, parM, sd * (RX + 0.05), 0.45, 0);
    addBox(root, RX * 2 + 0.6, 0.9, 0.5, parM, 0, 0.45, sd * (RZ + 0.05));
    addBox(root, 0.08, 0.06, RZ * 2, neonC, sd * (RX - 0.22), 0.88, 0).userData.noFocus = true;
    addBox(root, RX * 2, 0.06, 0.08, neonP, 0, 0.88, sd * (RZ - 0.22)).userData.noFocus = true;
    addBox(root, 0.04, 0.04, RZ * 2, neonC, sd * (RX - 0.22), 0.03, 0).userData.noFocus = true; // 바닥 가장자리 빛 줄
  }

  // ---------- 물웅덩이 (네온이 비친 듯한 색 줄) ----------
  // 웅덩이 모양은 그림 안에서 (가장자리를 부드럽게 흐려서 종이 조각처럼 안 보이게)
  const puddleTex = (seed) => canvasTex(256, 256, (g, w, h) => {
    const r2 = seeded(seed);
    const n = 16, rs = Array.from({ length: n }, () => 0.68 + r2() * 0.32);
    const blob = () => {
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2, r = (rs[i % n] + rs[(i + 1) % n]) / 2 * 100;
        const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r * 0.75;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
    };
    g.filter = 'blur(5px)';
    const bgr = g.createLinearGradient(0, 0, 0, h); bgr.addColorStop(0, '#7070e0'); bgr.addColorStop(1, '#3c3ca6');
    g.fillStyle = bgr; blob(); g.fill();
    g.filter = 'none';
    g.save(); blob(); g.clip();
    const cols = [PINK, CYAN, VIOLET, CYAN];
    for (let i = 0; i < 3; i++) { // 간판 불빛이 비친 세로 번짐
      const x = 50 + r2() * (w - 100), cw = 12 + r2() * 22, c = cols[Math.floor(r2() * cols.length)];
      g.save(); g.translate(x, h / 2); g.scale(cw, h * 0.42);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.8 + r2() * 0.2; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    }
    g.restore();
  });
  const puddles = [[-5.6, 7.2, 2.0, 1], [4.6, -7.4, 1.9, 2], [-3.4, -9.8, 1.3, 3], [6.2, 5.4, 1.5, 4], [-6.6, -6.5, 1.2, 5], [2.8, 10.6, 1.2, 6], [-1.6, 5.3, 0.8, 7], [3.4, -3.6, 0.7, 8]];
  const puddleSpots = [];
  for (const [x, z, s, seed] of puddles) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s * 2.6, s * 2.6), new THREE.MeshBasicMaterial({ map: puddleTex(seed), transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = seeded(seed * 13)() * 3; m.position.set(x, 0.008, z); m.renderOrder = 1; root.add(m);
    puddleSpots.push([x, z, s]);
  }
  // 빗방울 파문 (바닥 여기저기 퍼지는 동그라미)
  const rippleM = new THREE.MeshBasicMaterial({ color: 0xe6e0ff, transparent: true, opacity: 0.5, depthWrite: false });
  const rippleGeo = new THREE.RingGeometry(0.9, 1, 24);
  const ripples = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(rippleGeo, rippleM.clone()); m.rotation.x = -Math.PI / 2; m.position.y = 0.015;
    m.userData.noFocus = true; root.add(m);
    ripples.push({ m, age: rnd() * 0.8 });
  }

  // ---------- 왼쪽(-x): 김 나는 환풍기 + 배관 ----------
  const metal = std(0xc9c6e8, { roughness: 0.4, metalness: 0.35 }), pipeM = std(0x8a7fc0, { roughness: 0.35, metalness: 0.4 });
  const steamSrc = [];
  for (const [vx, vz] of [[-6.6, -3.2], [-6.9, 1.4]]) {
    const v = new THREE.Group();
    const box = new THREE.Mesh(new RoundedBoxGeometry(2.0, 1.1, 1.7, 3, 0.25), metal); box.position.y = 0.55; box.castShadow = true; v.add(box);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.35, 20), metal); neck.position.set(0.15, 1.25, 0); v.add(neck);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), std(0x2a2650)); hole.rotation.x = -Math.PI / 2; hole.position.set(0.15, 1.43, 0); v.add(hole);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.25), new THREE.MeshBasicMaterial({ color: 0xffd07a, toneMapped: false })); led.position.set(1.01, 0.75, 0.4); led.userData.noFocus = true; v.add(led);
    for (let k = 0; k < 4; k++) addBox(v, 0.03, 0.5, 1.2, std(0x8f8cc0), 1.0, 0.5, 0); // 통풍 살
    // 배관: 환풍기 → 난간 쪽으로 굽어 들어감
    for (const pz of [-0.4, 0.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.8, 14), pipeM); p.rotation.z = Math.PI / 2; p.position.set(-1.8, 0.35, pz); v.add(p);
      const el = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.17, 10, 16, Math.PI / 2), pipeM); el.position.set(-2.7, 0.65, pz); el.rotation.z = Math.PI / 2; v.add(el);
      for (const rx of [-1.2, -2.3]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), metal); ring.rotation.z = Math.PI / 2; ring.position.set(rx, 0.35, pz); v.add(ring); }
    }
    v.position.set(vx, 0, vz); root.add(v);
    steamSrc.push(new THREE.Vector3(vx + 0.15, 1.45, vz));
  }
  const steamMat = new THREE.SpriteMaterial({ map: dotTex(), color: 0xeae6ff, transparent: true, opacity: 0.5, depthWrite: false });
  const steam = [];
  for (const s of steamSrc) for (let k = 0; k < 7; k++) {
    const sp = new THREE.Sprite(steamMat.clone()); sp.userData = { base: s, age: k * 0.5, sway: rnd() * 6, noFocus: true }; root.add(sp); steam.push(sp);
  }

  // ---------- 오른쪽 뒤(+x, +z): 계단실 + 위성 안테나 ----------
  const hut = new THREE.Group();
  const hutM = std(0x7471b4, { roughness: 0.6 });
  const hb = new THREE.Mesh(new RoundedBoxGeometry(3.0, 2.8, 3.2, 3, 0.18), hutM); hb.position.y = 1.4; hb.castShadow = true; hut.add(hb);
  addBox(hut, 3.3, 0.2, 3.5, std(0x5d5a9a), 0, 2.85, 0);
  addBox(hut, 0.06, 2.0, 1.0, std(0x3a3870, { metalness: 0.3 }), -1.52, 1.0, 0);
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshBasicMaterial({ map: neonTex([['EXIT', '#7dff9a']], { w: 256, h: 96, size: 60, border: '#7dff9a' }), transparent: true, toneMapped: false }));
  exit.rotation.y = -Math.PI / 2; exit.position.set(-1.55, 2.3, 0); exit.userData.noFocus = true; hut.add(exit);
  const hutLamp = glowSprite(0x7dff9a, 1.2, 0.45); hutLamp.position.set(-1.7, 2.3, 0); hut.add(hutLamp);
  hut.position.set(6.8, 0, 9.4); root.add(hut);
  const dish = new THREE.Group();
  const dm = new THREE.Mesh(new THREE.SphereGeometry(0.8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), std(0xe8e6ff, { side: THREE.DoubleSide, roughness: 0.4 }));
  dm.rotation.x = -Math.PI / 2 + 0.5; dm.position.y = 1.4; dish.add(dm);
  const dp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.4, 8), metal); dp.position.y = 0.7; dish.add(dp);
  const dt0 = glowSprite(0xff4f6a, 0.5, 0.9); dt0.position.set(0, 1.55, 0.55); dish.add(dt0);
  dish.position.set(7.2, 0, -9.8); dish.rotation.y = -0.6; root.add(dish);

  // ---------- 로봇 강아지 (탁구대 옆, 공을 본다) ----------
  const dog = buildRoboDog();
  dog.group.scale.setScalar(0.72); dog.group.position.set(2.25, 0, -0.3); dog.group.rotation.y = -Math.PI / 2 + 0.3; root.add(dog.group);

  // ---------- 도시 빌딩 ----------
  const capM = std(P.cap, { roughness: 0.6 });
  const bandMats = [neonC, neonP, new THREE.MeshBasicMaterial({ color: 0xb18cff, toneMapped: false })];
  const beacons = [];
  const building = (x, z, w, d, top, { mat = wallA, tier = rnd() < 0.5, band = rnd() < 0.45, antenna = top > 25 } = {}) => {
    const h = top - GROUND;
    const tierH = tier ? Math.min(8, h * 0.18) : 0;
    const b = new THREE.Mesh(facadeBox(w, h - tierH, d), mat); b.position.set(x, GROUND + (h - tierH) / 2, z); root.add(b);
    let y = top - tierH;
    addBox(root, w + 0.5, 0.5, d + 0.5, capM, x, y + 0.25, z);
    if (tier) {
      const tw = w * 0.7, td = d * 0.7;
      const t2 = new THREE.Mesh(facadeBox(tw, tierH, td), mat); t2.position.set(x, y + 0.5 + tierH / 2, z); root.add(t2);
      addBox(root, tw + 0.4, 0.4, td + 0.4, capM, x, y + 0.5 + tierH + 0.2, z);
      y += tierH + 0.5;
    }
    if (band) {
      const bm = bandMats[Math.floor(rnd() * bandMats.length)];
      for (let k = 0; k < 2; k++) { const by = top - tierH - 3 - k * 6.4; if (by > GROUND + 10) { const s = addBox(root, w + 0.12, 0.18, d + 0.12, bm, x, by, z); s.userData.noFocus = true; } }
    }
    // 옥상 실외기
    if (w > 7) for (let k = 0; k < 2; k++) addBox(root, 1.6, 1.0, 1.2, std(0x8e8bc8), x + (rnd() - 0.5) * (w - 3), y + 0.5 + 0.5, z + (rnd() - 0.5) * (d - 3));
    if (antenna) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 9, 6), std(0x4a4880)); a.position.set(x + w * 0.2, y + 4.5, z); root.add(a);
      const bc = glowSprite(0xff3a8a, 2.2, 0.9); bc.material = bc.material.clone(); bc.position.set(x + w * 0.2, y + 9.2, z); root.add(bc); beacons.push(bc);
    }
  };
  // 가까운 빌딩: 간판을 달 자리 (A팀 쪽 -z / B팀 쪽 +z / 양옆)
  const near = [
    [-20, -20, 10, 10, 12], [20, -21, 10, 10, 11], [-8, -30, 9, 8, 22], [6, -27, 9, 8, 4], [14, -44, 10, 10, 40], [-22, -40, 12, 10, 30], [0, -62, 12, 10, 52],
    [-36, -22, 10, 10, 18], [36, -26, 10, 10, 24],
    [-20, 21, 10, 10, 10], [20, 20, 10, 10, 13], [-6, 33, 9, 8, 18], [9, 35, 9, 9, 26], [-20, 44, 12, 10, 36], [18, 48, 10, 10, 44], [0, 64, 12, 10, 54],
    [-36, 22, 10, 10, 20], [36, 22, 10, 10, 16],
    [-24, 1, 8, 14, 8], [24, 0, 8, 14, 9],
  ];
  near.forEach(([x, z, w, d, top], i) => building(x, z, w, d, top, { mat: i % 3 ? wallA : wallB }));
  // 먼 빌딩 숲 (나는 차 길·모노레일 길은 비움)
  for (let i = 0; i < 80; i++) {
    const a = rnd() * Math.PI * 2, r = 72 + rnd() * 80;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z - 24) < 9 || Math.abs(z + 22.5) < 8 || Math.abs(z + 36) < 8 || Math.abs(z - 40) < 8 || Math.abs(z - 27) < 6 || Math.abs(Math.abs(x) - 29) < 8) continue;
    building(x, z, 8 + rnd() * 10, 8 + rnd() * 10, 20 + rnd() * 75, { mat: rnd() < 0.6 ? wallA : wallB });
  }

  // ---------- 네온 간판 ----------
  const signs = [];
  // A팀 쪽(-z)
  signs.push(neonSign(root, neonTex([['24시 ', PINK], ['김제빵', CYAN]], { border: CYAN }), 8.4, 2.1, -17.6, 7.8, -14.7, PINK, { face: [-17.6, 10] }));
  signs.push(neonSign(root, neonTex([['스매시 반점', '#ff7a5a']], { border: PINK }), 8.4, 2.1, 17.6, 7.4, -15.7, '#ff7a5a', { face: [17.6, 10] }));
  signs.push(neonSign(root, neonTex([['NEON PONG', PINK]], { border: PINK, size: 140 }), 6.4, 1.6, 6, 6.0, -24, PINK, { face: [6, 10] }));
  signs.push(neonSign(root, neonTex([['NEON', CYAN], ['PONG', CYAN]], { w: 512, h: 768, size: 150, border: CYAN, vertical: true }), 3.2, 4.8, 14, 34, -38.8, CYAN, { face: [0, 0] }));
  // B팀 쪽(+z)
  signs.push(neonSign(root, neonTex([['NEON PONG', CYAN]], { border: CYAN, size: 140 }), 8.0, 2.0, -18.6, 6.8, 15.7, CYAN, { face: [-18.6, -10] }));
  signs.push(neonSign(root, neonTex([['준비하시고, ', '#fff36b'], ['스매시!', PINK]], { border: '#fff36b', size: 112 }), 9.0, 2.25, 18.6, 8.6, 14.7, '#fff36b', { face: [18.6, -10] }));
  signs.push(neonSign(root, neonTex([['㈜정시상사 ', '#e8f0ff'], ['CYBER', CYAN], [' 지사', '#e8f0ff']], { w: 1280, border: CYAN, size: 120 }), 11, 2.2, 9, 13, 30.2, CYAN, { face: [9, 0] })); // 09시 게임의 회사
  // 세로 간판 (양옆 빌딩 모서리)
  const vert = [[['탁구장', CYAN], CYAN, -19.6, 5.5, -6.2], [['오락실', PINK], PINK, 19.6, 5.4, 6.2], [['김제빵', PINK], PINK, -14.6, 5.8, 15.6], [['야식', ORANGE], ORANGE, 14.6, 5.0, -16.4], [['PC방', VIOLET], VIOLET, -19.6, 4.8, 7.6], [['반점', '#ff7a5a'], '#ff7a5a', 14.6, 4.8, 22]];
  for (const [part, col, x, y, z] of vert) signs.push(neonSign(root, neonTex([part], { w: 256, h: 768, size: 150, border: col, vertical: true }), 1.1, 3.3, x, y, z, col, { face: [0, 0], depth: 0.25 }));

  // ---------- 광고 전광판 (A팀 쪽 빌딩 앞면) ----------
  const bill = makeBillboard();
  const billG = new THREE.Group();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(6, 9), new THREE.MeshBasicMaterial({ map: bill.tex, toneMapped: false }));
  screen.position.z = 0.22; screen.userData.noBake = true; billG.add(screen);
  addBox(billG, 6.5, 9.5, 0.4, std(0x22204a, { metalness: 0.4, roughness: 0.4 }), 0, 0, 0);
  const bglow = glowSprite(0x6fd8ff, 14, 0.22); bglow.position.z = 0.8; billG.add(bglow);
  billG.position.set(-8, 9.5, -25.8); billG.traverse((o) => { o.userData.noFocus = true; }); root.add(billG);

  // ---------- 모노레일 (B팀 쪽, x 방향) ----------
  const MONO_Z = 24, MONO_Y = 7.5;
  addBox(root, 260, 0.6, 1.0, std(0x4c4a8a, { metalness: 0.4, roughness: 0.4 }), 0, MONO_Y - 0.3, MONO_Z);
  addBox(root, 260, 0.08, 0.1, neonP, 0, MONO_Y - 0.62, MONO_Z).userData.noFocus = true;
  for (let x = -120; x <= 120; x += 24) addBox(root, 1.0, MONO_Y - GROUND, 1.0, std(0x3f3d78), x, (MONO_Y + GROUND) / 2 - 0.6, MONO_Z);
  const train = new THREE.Group();
  const trainM = std(0xeeeaff, { roughness: 0.3, metalness: 0.2 });
  const winM = new THREE.MeshBasicMaterial({ color: 0x9ff4ff, toneMapped: false });
  for (let k = 0; k < 3; k++) {
    const car = new THREE.Mesh(new RoundedBoxGeometry(7.4, 2.1, 2.3, 3, 0.5), trainM); car.position.set(k * 7.7, 1.05, 0); train.add(car);
    addBox(train, 6.6, 0.5, 2.34, winM, k * 7.7, 1.35, 0);
    addBox(train, 7.0, 0.1, 2.35, neonP, k * 7.7, 0.45, 0);
  }
  const tl = glowSprite(0xfff3d0, 2.5, 0.9); tl.position.set(19.2, 1.2, 0); train.add(tl);
  train.position.set(-140, MONO_Y, MONO_Z); train.traverse((o) => { o.userData.noFocus = true; }); root.add(train);

  // ---------- 나는 차 (빛 꼬리) ----------
  const LANES = [
    { ax: 'x', c: -22.5, y: 19, dir: 1 }, { ax: 'x', c: -36, y: 14, dir: -1 }, { ax: 'x', c: 40, y: 14, dir: -1 }, { ax: 'x', c: 28, y: 12, dir: 1 },
    { ax: 'z', c: -29, y: 12, dir: 1 }, { ax: 'z', c: 29, y: 10.5, dir: -1 },
  ];
  const carCols = [[0xeeeaff, 0xff4fd8], [0x2a2850, 0x4ff3ff], [0xffd27a, 0xff7a5a], [0xd8d4ff, 0x4ff3ff], [0x2a2850, 0xff4fd8], [0xeeeaff, 0xb18cff]];
  const cars = [];
  LANES.forEach((L, li) => {
    for (let k = 0; k < 2; k++) {
      const [bc, tc] = carCols[(li + k * 3) % carCols.length];
      const m = buildHoverCar(bc, tc);
      if (L.ax === 'x') m.rotation.y = L.dir > 0 ? 0 : Math.PI;
      else m.rotation.y = L.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(m);
      cars.push({ m, L, s: -90 + k * 90 + rnd() * 30, v: 14 + rnd() * 6, ph: rnd() * 6 });
    }
  });

  // ---------- 홀로그램 고래 ----------
  const whale = buildWhale();
  root.add(whale.group);
  const WR = 18.5, WY = 8.5, WT = 90; // 반지름·높이·한 바퀴(초)

  // ---------- 비 ----------
  const NR = 1500, rpos = new Float32Array(NR * 6), RY = 16;
  for (let i = 0; i < NR; i++) {
    const x = (rnd() * 2 - 1) * 20, y = rnd() * RY, z = (rnd() * 2 - 1) * 24;
    rpos.set([x, y, z, x + 0.05, y - 0.6, z + 0.03], i * 6);
  }
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: 0xd8d2ff, transparent: true, opacity: 0.36, depthWrite: false }));
  rain.frustumCulled = false; rain.userData.noFocus = true; root.add(rain);

  // ---------- 색 빛 (분홍·하늘 — 탁구대·사람에 네온 빛이 비치게) ----------
  const pl1 = new THREE.PointLight(0xff5fd8, 10, 16, 1.5); pl1.position.set(-6, 3.6, -4); root.add(pl1);
  const pl2 = new THREE.PointLight(0x4ff3ff, 10, 16, 1.5); pl2.position.set(6, 3.6, 4); root.add(pl2);

  return {
    root,
    crowd: [2.2, 3.0], // 관중 앞줄·뒷줄 (탁구대 옆 가장자리에서 m): 환풍기·로봇 강아지와 안 겹치게 (crowd.js)
    sky: P.fog,
    fog: [38, 200],
    far: 360,
    light: { hemi: P.hemi, sun: ['#d6dcff', 0.95, [-4, 10, 3]] },
    tick(t, dt, ball, bounce) {
      // 비
      const a = rgeo.attributes.position, p = a.array, fall = 15 * dt;
      for (let i = 0; i < p.length; i += 6) { p[i + 1] -= fall; p[i + 4] -= fall; if (p[i + 4] < 0) { p[i + 1] += RY; p[i + 4] += RY; } }
      a.needsUpdate = true;
      // 빗방울 파문: 3분의 1은 물웅덩이 안에서
      for (const r of ripples) {
        r.age += dt;
        if (r.age > 0.8) {
          r.age = 0;
          if (Math.random() < 0.35) { const [px, pz, s] = puddleSpots[Math.floor(Math.random() * puddleSpots.length)]; r.m.position.x = px + (Math.random() - 0.5) * s * 1.6; r.m.position.z = pz + (Math.random() - 0.5) * s * 1.2; }
          else { r.m.position.x = (Math.random() * 2 - 1) * (RX - 0.6); r.m.position.z = (Math.random() * 2 - 1) * (RZ - 0.6); }
        }
        const k = r.age / 0.8;
        r.m.scale.setScalar(0.04 + k * 0.22);
        r.m.material.opacity = 0.5 * (1 - k);
      }
      // 환풍기 김
      for (const s of steam) {
        const u = s.userData; u.age = (u.age + dt) % 3.5;
        const k = u.age / 3.5;
        s.position.set(u.base.x + Math.sin(t * 0.8 + u.sway) * 0.25 * k + k * 0.4, u.base.y + k * 3.2, u.base.z + Math.cos(t * 0.6 + u.sway) * 0.2 * k);
        s.scale.setScalar(0.5 + k * 2.2);
        s.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.15));
      }
      // 네온 간판: 가끔 지지직 (간판마다 박자가 다름)
      signs.forEach((sg, i) => {
        const ph = (t + i * 2.3) % (9 + i * 1.7);
        const on = ph > 0.4 || Math.sin(t * 70 + i) > 0.1;
        sg.mat.color.setScalar(on ? 1 : 0.25);
      });
      // 안테나 불빛
      for (let i = 0; i < beacons.length; i++) beacons[i].material.opacity = 0.25 + 0.7 * Math.max(0, Math.sin(t * 2.2 + i * 1.3));
      bill.tick(t);
      // 나는 차
      for (const c of cars) {
        c.s += c.v * dt;
        if (c.s > 100) { c.s = -100; c.v = 14 + Math.random() * 6; }
        const pos = c.L.dir * c.s, bob = Math.sin(t * 1.5 + c.ph) * 0.25;
        if (c.L.ax === 'x') c.m.position.set(pos, c.L.y + bob, c.L.c); else c.m.position.set(c.L.c, c.L.y + bob, pos);
      }
      // 모노레일: 40초마다 한 번 지나감
      const mt = t % 40;
      train.position.x = -140 + mt * 9;
      train.visible = mt < 32;
      // 고래: 옥상 둘레를 천천히 (시계 반대 방향)
      const wa = (t / WT) * Math.PI * 2;
      whale.group.position.set(Math.cos(wa) * WR, WY + Math.sin(t * 0.5) * 0.8, Math.sin(wa) * WR);
      whale.group.rotation.y = Math.atan2(-Math.sin(wa), Math.cos(wa)); // 진행 방향
      whale.group.rotation.z = -0.12;
      whale.update(t);
      // 로봇 강아지
      dog.update(t, dt, petYaw(root, dog, ball), bounce);
    },
  };
}

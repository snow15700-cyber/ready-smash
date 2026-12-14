import * as THREE from 'three';
import { rng, canvasTex, envCube, TOON } from './outfits.js';
import { shared } from './util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lite } from './plazaLook.js';

/* ───────────── 머리 꾸미기 (한 개씩) ─────────────
   좌표 = 캐릭터 머리 중심(scene.js makeCharacter의 head: y 1.17, 반지름 0.16). 앞 = -z, 오른쪽(탁구채 쪽) = +x.
   캐릭터는 몸 위의 hatAt 그룹에 붙인다(병아리처럼 머리 모양이 다른 옷은 outfits.js의 hatAt으로 자리·크기를 바꿈).
   - 일반: 머리에 살짝 얹는 것 / 고급: 모양이 크고 웃긴 것 (+ 세트용) / 전설(2단계): 움직이는 효과
   ★ 얼굴 자리(사용자 요청): 앞(-z)쪽 가장자리는 눈썹 위(머리 중심에서 y 0.06 이상)까지만 — 나중에 얼굴 아이템(눈)이 보이게.
     그래서 모자·띠는 대부분 '앞은 높게, 뒤는 낮게'(rotation.x > 0) 기울인다.
   update(t, dt): 매 프레임(흔들림·불빛 등). hideFace: 얼굴 아이템을 가리는 머리(투구·가면). */

const HR = 0.16;
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const phong = (color, o = {}) => new THREE.MeshPhongMaterial({ color, shininess: 30, ...o });
function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  if (parent) parent.add(o);
  return o;
}
function grp(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
const now = () => performance.now() / 1000;
// 스윙한 지 얼마나 됐나 (0 = 막 침, 큰 값 = 오래됨)
const sinceSwing = (char) => (char && char.swingT > 0 ? now() - char.swingT : 99);

// 보송한 공 (방울·털뭉치): 방향에 따라 반지름이 달라 울퉁불퉁 (같은 자리 꼭짓점은 같이 움직여 이음매가 안 벌어짐)
function fuzzGeo(r, amp = 0.12, f = 9, seg = 20) {
  const geo = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(v.x * f + 1.3) * Math.sin(v.y * f * 1.13 + 0.7) * Math.sin(v.z * f * 0.91 + 2.1) + 0.5 * Math.sin(v.x * f * 2.3 + v.z * f * 1.7);
    v.multiplyScalar(r * (1 + amp * n));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// 머리 덮개 (위에서부터 theta만큼). UV: 가로 = 한 바퀴(앞 = u 0.75), 세로 = 위(0) → 아래(1) — 캔버스 y와 같은 방향
const capGeo = (r, theta, ws = 48, hs = 20) => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, theta);
// 천 느낌 잡티
function grain(g, w, h, n, alpha, seed, dark = true) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = dark ? `rgba(0,0,0,${r() * alpha})` : `rgba(255,255,255,${r() * alpha})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}
function dot(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function starPath(g, x, y, R, r, color, rot = -Math.PI / 2) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5, rr = i % 2 ? r : R;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}
// 가로로 이어지는 그림 (이음매 근처는 반대편에도)
const wrapX = (w, x, fn, pad = 40) => { fn(x); if (x < pad) fn(x + w); else if (x > w - pad) fn(x - w); };
// 머리 표면을 따라가는 줄 (점들을 반지름 r 구 위로 붙인 뒤 이음)
function surfTube(pts, r, tube, mat, parent, closed = false) {
  const v = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z).setLength(r));
  const curve = new THREE.CatmullRomCurve3(v, closed);
  return mesh(new THREE.TubeGeometry(curve, Math.max(24, pts.length * 10), tube, 6, closed), mat, 0, 0, 0, parent);
}
// 평면 모양(Shape)에 그림을 붙일 때: UV가 모양 좌표 그대로라 0~1로 맞춘다
function fitUV(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x || 1), (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1));
  uv.needsUpdate = true;
  return geo;
}
// 머리 앞 표면에 붙는 띠 (헤어밴드·머리띠·가면 끈): 반지름이 높이마다 머리에 맞는 열린 원통
function bandGeo(y0, y1, pad = 0.006, seg = 64) {
  const rAt = (y) => Math.sqrt(Math.max(0.0001, HR * HR - y * y)) + pad;
  const geo = new THREE.CylinderGeometry(rAt(y1), rAt(y0), y1 - y0, seg, 1, true);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}
// 돌림체 겉면을 따라 앞→정수리→뒤로 지나는 능선 (안전모·투구). prof = 아래→위 [반지름, 높이]. back=false면 앞쪽만
function profileTube(prof, lift, tube, mat, parent, back = true) {
  const up = prof.map(([r, y]) => new THREE.Vector3(0, y, -(r + lift)));
  const pts = back ? up.concat(prof.slice(0, -1).reverse().map(([r, y]) => new THREE.Vector3(0, y, r + lift))) : up;
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, tube, 8), mat, 0, 0, 0, parent);
}
// 원통 UV: 앞(-z) = u 0.5
const FRONT_U = 0.5;

const BUILD = {};

/* ═════════════ 일반 ═════════════ */

// 빨간 헤어밴드: 이마에 두른 운동용 밴드 (앞은 이마, 뒤는 조금 높게). 흰 줄 두 개 + 작은 탁구채 로고
BUILD.band = (g) => {
  const b = grp(g);
  b.rotation.x = 0.4; // 앞(이마 위)은 높게, 뒤는 낮게
  const tex = canvasTex(1024, 64, (c, w, h) => {
    c.fillStyle = '#e5323b'; c.fillRect(0, 0, w, h);
    // 수건 같은 결
    for (let x = 0; x < w; x += 3) { c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(x, 0, 1, h); }
    grain(c, w, h, 2500, 0.14, 3);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 7, w, 5); c.fillRect(0, h - 12, w, 5);
    // 앞 로고: 작은 흰 탁구채
    const x = w * FRONT_U, y = h / 2;
    c.save(); c.translate(x, y); c.rotate(-0.5);
    dot(c, 0, -3, 11, '#ffffff'); c.fillStyle = '#ffffff'; c.fillRect(-3, 6, 6, 12);
    c.restore();
  });
  mesh(bandGeo(0.02, 0.072, 0.007), lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0, 0, b);
  // 두께감: 위아래 가장자리 말림
  for (const [y, pad] of [[0.02, 0.007], [0.072, 0.007]]) {
    const r = Math.sqrt(HR * HR - y * y) + pad;
    const t = mesh(new THREE.TorusGeometry(r, 0.004, 6, 64), lam('#d42a33'), 0, y, 0, b);
    t.rotation.x = Math.PI / 2;
  }
};

// 야구 모자: 남색 6쪽 모자 + 앞 흰 로고 + 챙(살짝 휘고 앞으로 숙임) + 꼭지 단추
BUILD.cap = (g) => {
  const cap = grp(g);
  cap.rotation.x = 0.5; // 살짝 뒤로 젖혀 쓴 모자 (챙이 눈을 안 가림)
  const NAVY = '#24407a';
  const tex = canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = NAVY; c.fillRect(0, 0, w, h);
    grain(c, w, h, 3000, 0.12, 5);
    // 6쪽 바느질 선
    for (let i = 0; i < 6; i++) {
      const x = (i / 6) * w + w / 12;
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1; c.setLineDash([5, 5]);
      for (const d of [-6, 6]) { c.beginPath(); c.moveTo(x + d, 10); c.lineTo(x + d, h); c.stroke(); }
      c.setLineDash([]);
    }
    // 앞 로고 (흰 동그라미 + 빨간 S)
    const fx = w * 0.75, fy = h * 0.6;
    dot(c, fx, fy, 46, '#ffffff');
    dot(c, fx, fy, 40, '#e5323b');
    c.fillStyle = '#ffffff'; c.font = 'bold 60px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('S', fx, fy + 3);
    // 숨구멍 (각 쪽 위)
    for (let i = 0; i < 6; i++) dot(c, (i / 6) * w, h * 0.32, 5, 'rgba(0,0,0,0.5)');
  });
  const crown = mesh(capGeo(0.168, Math.PI * 0.5), lam('#ffffff', { map: tex }), 0, 0.008, 0, cap);
  crown.scale.y = 0.96;
  // 아래 테 (안쪽 땀받이가 살짝)
  const rim = mesh(new THREE.TorusGeometry(0.168, 0.005, 6, 64), lam('#1b3264'), 0, 0.01, 0, cap);
  rim.rotation.x = Math.PI / 2;
  // 꼭지 단추
  mesh(new THREE.SphereGeometry(0.014, 12, 8), lam(NAVY), 0, 0.168 * 0.96 + 0.006, 0, cap).scale.y = 0.55;
  // 챙: 앞 반달 모양 (모양 y = 앞으로 나온 거리)
  const s = new THREE.Shape();
  const N = 24;
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; s.lineTo(Math.cos(a) * 0.13, Math.sin(a) * 0.175 + 0.1); }
  for (let i = N; i >= 0; i--) { const a = (i / N) * Math.PI; const x = Math.cos(a) * 0.122; s.lineTo(x, Math.sqrt(Math.max(0, 0.165 * 0.165 - x * x)) - 0.05); } // 안쪽 끝은 모자 속으로 깊이 (틈이 안 보이게)
  const brimGeo = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 4 });
  brimGeo.rotateX(Math.PI / 2); // 모양 (x, y, 두께) → (x, -두께, y)
  const p = brimGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), f = p.getZ(i), y = p.getY(i); // f = 앞으로 나온 거리
    // 앞으로 나온 만큼 아래로 숙이고, 양옆은 아래로 휜다
    p.setXYZ(i, x, y - x * x * 2.4 - Math.max(0, f - 0.16) * 0.1, -f); // 양옆이 아래로 휜 둥근 챙
  }
  brimGeo.computeVertexNormals();
  // 챙은 모자 앞 가장자리를 축으로 아래로 돌려 거의 수평 (모자를 뒤로 젖혀도 챙이 하늘을 안 보게)
  const PIV = 0.15;
  brimGeo.translate(0, 0, PIV);
  const brimAt = grp(cap, 0, 0.03, -PIV);
  brimAt.rotation.x = -0.36;
  mesh(brimGeo, [lam(NAVY), lam('#1b3264')], 0, 0, 0, brimAt);
  // 챙 아래 초록 (옛날 야구 모자처럼)
};

// 털 비니: 겨자색 골지 + 접힌 단 + 보송한 방울
BUILD.beanie = (g) => {
  const b = grp(g);
  b.rotation.x = 0.45;
  const knit = (base, rib) => canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      c.fillStyle = rib; c.fillRect(x, 0, 6, h);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + 9, 0, 3, h);
    }
    // 뜨개 코 (V 모양)
    c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 2;
    for (let y = 4; y < h; y += 10) for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x + 2, y); c.lineTo(x + 8, y + 6); c.lineTo(x + 14, y); c.stroke(); }
    grain(c, w, h, 2500, 0.1, 8);
  });
  const crown = mesh(capGeo(0.172, Math.PI * 0.5), lam('#ffffff', { map: knit('#e9a63a', '#d18f28') }), 0, 0, 0, b);
  crown.scale.y = 1.12;
  // 접힌 단
  const cuffTex = knit('#d8942c', '#bf7d1f');
  cuffTex.repeat.set(1, 0.4);
  mesh(new THREE.CylinderGeometry(0.176, 0.18, 0.055, 64, 1, true), lam('#ffffff', { map: cuffTex, side: THREE.DoubleSide }), 0, 0.022, 0, b);
  const top = mesh(new THREE.TorusGeometry(0.176, 0.007, 6, 64), lam('#d8942c'), 0, 0.05, 0, b);
  top.rotation.x = Math.PI / 2;
  // 작은 가죽 이름표
  const tag = mesh(new THREE.BoxGeometry(0.04, 0.022, 0.004), lam('#7a4b2a'), 0, 0.022, -0.181, b);
  // 방울
  mesh(fuzzGeo(0.048, 0.14, 11), lam('#fff4dc'), 0, 0.172 * 1.12 + 0.035, 0, b);
};

// 새싹: 머리 위 떡잎 두 장 (살랑살랑)
BUILD.sprout = (g) => {
  const root = grp(g, 0, HR - 0.006, 0.01);
  const stem = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.006, 0.04, 0), new THREE.Vector3(-0.004, 0.08, 0)]);
  mesh(new THREE.TubeGeometry(stem, 16, 0.006, 8), lam('#5fb245'), 0, 0, 0, root);
  const top = grp(root, -0.004, 0.08, 0);
  const leafTex = canvasTex(256, 192, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#4fae3c'); gr.addColorStop(1, '#8fe06a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(40,110,30,0.7)'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, h / 2); c.quadraticCurveTo(w * 0.5, h * 0.46, w, h / 2); c.stroke();
    c.lineWidth = 2;
    for (let i = 1; i < 5; i++) { const x = (i / 5) * w; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x - 20, h / 2); c.lineTo(x + 6, h / 2 + d * h * 0.28); c.stroke(); } }
  });
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.02, 0.036, 0.062, 0.034, 0.085, 0);
  leafShape.bezierCurveTo(0.062, -0.034, 0.02, -0.036, 0, 0);
  for (const d of [-1, 1]) {
    const geo = fitUV(new THREE.ShapeGeometry(leafShape, 12));
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -x * x * 2.2 + y * y * 5); }
    geo.computeVertexNormals();
    const side = grp(top);
    side.rotation.y = d > 0 ? 0.25 : Math.PI + 0.25;
    const leaf = mesh(geo, lam('#ffffff', { map: leafTex, side: THREE.DoubleSide }), 0, 0, 0, side);
    leaf.rotation.set(1.05, 0, 0.55); // 잎끝을 위로 든 뒤, 잎 면이 위·앞을 보게 눕힌다
    leaf.scale.setScalar(d > 0 ? 1.65 : 1.45);
  }
  mesh(new THREE.SphereGeometry(0.008, 8, 6), lam('#8fe06a'), 0, 0.004, 0, top);
  return (t) => {
    root.rotation.z = Math.sin(t * 2.1) * 0.12;
    root.rotation.x = Math.sin(t * 1.6 + 1) * 0.08;
    top.rotation.y = Math.sin(t * 1.3) * 0.25;
  };
};

// 고양이 귀: 치즈냥 줄무늬 귀 + 분홍 속 + 흰 털 (가끔 쫑긋)
BUILD.cat = (g, char) => {
  const outer = new THREE.Shape();
  outer.moveTo(-0.048, 0);
  outer.quadraticCurveTo(-0.034, 0.07, -0.007, 0.104);
  outer.quadraticCurveTo(0, 0.111, 0.007, 0.104);
  outer.quadraticCurveTo(0.034, 0.07, 0.048, 0);
  outer.quadraticCurveTo(0, -0.012, -0.048, 0);
  const furTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f3a648'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d77f22';
    for (let i = 0; i < 4; i++) { const y = h * (0.15 + i * 0.22); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(w / 2, y + 16, w, y); c.lineTo(w, y + 14); c.quadraticCurveTo(w / 2, y + 30, 0, y + 14); c.fill(); }
    grain(c, w, h, 1200, 0.12, 4);
  });
  const ears = [];
  for (const d of [-1, 1]) {
    const ear = grp(g, d * 0.088, 0.118, 0.012);
    ear.rotation.set(0.05, 0, -d * 0.55);
    const geo = fitUV(new THREE.ExtrudeGeometry(outer, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 10 }));
    geo.translate(0, 0, -0.008);
    const m = lam('#ffffff', { map: furTex });
    mesh(geo, [m, m], 0, 0, 0, ear);
    const inner = mesh(new THREE.ShapeGeometry(outer, 10), lam('#ffb0bd', { side: THREE.DoubleSide }), 0, 0.012, -0.0145, ear);
    inner.scale.set(0.58, 0.62, 1);
    inner.rotation.y = Math.PI;
    // 귓속 흰 털
    for (let i = 0; i < 3; i++) {
      const f = mesh(new THREE.ConeGeometry(0.006, 0.04, 5), lam('#fff8ee'), (i - 1) * 0.008, 0.03, -0.017, ear);
      f.rotation.z = (i - 1) * 0.35;
    }
    ears.push(ear);
  }
  let next = 2.5, flick = -1, side = 0;
  return (t, dt) => {
    next -= dt;
    if (next <= 0) { flick = 0; side = rng(Math.floor(t * 10))() < 0.5 ? 0 : 1; next = 2.5 + (Math.sin(t * 7) + 1) * 1.5; }
    const hit = sinceSwing(char);
    for (let i = 0; i < 2; i++) {
      let a = 0;
      if (flick >= 0 && i === side) a = Math.sin(Math.min(1, flick / 0.25) * Math.PI) * 0.35;
      if (hit < 0.3) a += Math.sin((hit / 0.3) * Math.PI) * 0.25;
      ears[i].rotation.x = 0.05 + a;
    }
    if (flick >= 0) { flick += dt; if (flick > 0.25) flick = -1; }
  };
};

// 파티 고깔: 보라 줄무늬 + 색종이 점 + 방울 + 반짝 술 + 턱끈
BUILD.party = (g) => {
  const tex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#7a5cff'; c.fillRect(0, 0, w, h);
    c.save();
    for (let i = -8; i < 16; i++) {
      c.fillStyle = i % 2 ? '#ff6fa8' : '#5fe0c8';
      c.beginPath(); c.moveTo(i * 64, h); c.lineTo(i * 64 + 26, h); c.lineTo(i * 64 + 26 + 256, 0); c.lineTo(i * 64 + 256, 0); c.fill();
    }
    c.restore();
    const r = rng(12), cols = ['#ffd23d', '#ffffff', '#ff9a40'];
    for (let i = 0; i < 60; i++) wrapX(w, r() * w, (x) => dot(c, x, r() * h, 6 + r() * 5, cols[i % 3]), 12);
  });
  const hat = grp(g, 0.035, HR - 0.03, 0.005);
  hat.rotation.set(0.05, 0, -0.24);
  mesh(new THREE.ConeGeometry(0.078, 0.21, 40, 1, true), lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0.105, 0, hat);
  // 아래 금색 술 테
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    mesh(new THREE.SphereGeometry(0.012, 8, 6), lam('#ffd23d', { emissive: '#5a3c00', emissiveIntensity: 0.3 }), Math.sin(a) * 0.079, 0.004, Math.cos(a) * 0.079, hat);
  }
  // 꼭대기 방울 + 반짝 술
  mesh(fuzzGeo(0.026, 0.18, 12), lam('#ffd23d'), 0, 0.215, 0, hat);
  const tinsel = lam('#ffe27a', { emissive: '#a07000', emissiveIntensity: 0.35 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = mesh(new THREE.BoxGeometry(0.004, 0.04, 0.002), tinsel, Math.sin(a) * 0.012, 0.235, Math.cos(a) * 0.012, hat);
    s.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9);
  }
  // 턱끈: 고깔 양쪽에서 볼을 지나 턱 밑으로
  const strap = lam('#f6f0ff');
  surfTube([[-0.05, 0.12, 0.0], [-0.13, 0.06, -0.04], [-0.14, -0.05, -0.06], [-0.07, -0.13, -0.06], [0, -0.15, -0.045], [0.07, -0.13, -0.06], [0.14, -0.05, -0.06], [0.14, 0.06, -0.03], [0.1, 0.12, 0.0]], 0.164, 0.0022, strap, g);
};

// 수건 양머리: 분홍 수건이 머리 위를 덮고, 양옆을 돌돌 말아 양 귀처럼
BUILD.towel = (g) => {
  const terry = (base) => canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    const r = rng(21);
    for (let i = 0; i < 5000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(150,40,70,0.13)'; dot(c, r() * w, r() * h, 1 + r() * 1.5, c.fillStyle); }
    // 끝단 줄무늬
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(0, h - 30, w, 6); c.fillRect(0, h - 18, w, 3);
  });
  const PINK = '#f7a3b6';
  const t1 = terry(PINK);
  const cover = mesh(capGeo(0.176, Math.PI * 0.45), lam('#ffffff', { map: t1 }), 0, 0, 0.005, g);
  cover.scale.set(1.02, 0.98, 1.02);
  // 이마 두른 부분 (두툼한 접힘)
  const fold = mesh(new THREE.TorusGeometry(0.17, 0.016, 10, 64), lam('#ffffff', { map: terry('#f497ac') }), 0, 0.03, 0.005, g);
  fold.rotation.x = Math.PI / 2;
  g.rotation.x = 0.42; // 앞은 높게 (얼굴 자리)
  // 돌돌 말린 양쪽 (말린 끝에 소용돌이)
  const spiral = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = PINK; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c95a76'; c.lineWidth = 10;
    c.beginPath();
    for (let a = 0; a < Math.PI * 7; a += 0.1) { const rr = 4 + a * 5.5; c.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); }
    c.stroke();
    grain(c, w, h, 1500, 0.15, 9, false);
  });
  const side = lam('#ffffff', { map: terry(PINK) }), end = lam('#ffffff', { map: spiral });
  for (const d of [-1, 1]) {
    const roll = mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.17, 32, 1, false), [side, end, end], d * 0.098, 0.13, 0.0, g);
    roll.rotation.set(Math.PI / 2, 0, 0); // 앞뒤로 누운 돌돌이 → 앞에서 보면 소용돌이 두 개
  }
};

// 리본 머리띠: 가는 분홍 머리띠 + 왼쪽 위에 큰 땡땡이 리본
BUILD.ribbon = (g) => {
  const band = mesh(new THREE.TorusGeometry(0.168, 0.008, 8, 48, Math.PI), lam('#ff5f97'), 0, 0, 0.03, g);
  band.rotation.x = 0.25;
  band.scale.z = 1.6;
  const dots = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#ff6fa3'; c.fillRect(0, 0, w, h);
    for (let y = 16; y < h; y += 42) for (let x = (y / 42) % 2 ? 22 : 0; x < w; x += 44) dot(c, x, y, 8, '#ffffff');
    // 가운데 접힌 그림자
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.1)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const m = lam('#ffffff', { map: dots });
  const bow = grp(g, -0.095, 0.135, -0.03);
  bow.rotation.set(-0.35, 0.25, 0.55);
  bow.scale.setScalar(1.45);
  for (const d of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(0.034, 0.016, 12, 28), m, d * 0.04, 0.004, 0, bow);
    loop.scale.set(1.15, 0.78, 0.6);
    loop.rotation.z = d * 0.18;
    // 끈 꼬리
    const tail = new THREE.Shape();
    tail.moveTo(-0.01, 0); tail.lineTo(0.01, 0); tail.lineTo(0.016, -0.06); tail.lineTo(0.004, -0.05); tail.lineTo(-0.006, -0.062); tail.closePath();
    const tg = fitUV(new THREE.ExtrudeGeometry(tail, { depth: 0.004, bevelEnabled: false }));
    const tm = mesh(tg, m, d * 0.012, -0.006, 0.006, bow);
    tm.rotation.z = d * 0.45;
  }
  mesh(new THREE.SphereGeometry(0.018, 12, 10), m, 0, 0, 0, bow).scale.set(1, 1.1, 0.8);
};

/* ═════════════ 고급 ═════════════ */

// 토끼 귀: 길쭉하고 매끈한 귀 두 개 (가운데가 넓은 잎 모양, 앞면 분홍). 오른쪽 귀는 끝이 바깥으로 부드럽게 처짐
// 칠 때 두 귀가 뒤로 휘청했다 돌아온다
// 휜 귀 모양: 중심선(곡선)을 따라 납작한 타원 단면을 이어 붙인다. w = 너비, bend = 끝이 옆으로 처지는 정도
function earGeo(len, w, depth, bend, front = 0) {
  const R = 18, S = 14;
  const pos = [], idx = [];
  const center = (s) => new THREE.Vector3(bend * Math.pow(Math.max(0, s - 0.35) / 0.65, 2) * len * 0.55, s * len - bend * Math.pow(Math.max(0, s - 0.55) / 0.45, 2) * len * 0.25, 0);
  for (let i = 0; i <= R; i++) {
    const s = i / R;
    const c = center(s), c2 = center(Math.min(1, s + 0.01)), c1 = center(Math.max(0, s - 0.01));
    const tan = c2.clone().sub(c1).normalize();
    const side = new THREE.Vector3(tan.y, -tan.x, 0); // 곡선 옆 방향 (xy 평면)
    const half = w * Math.pow(Math.sin(Math.min(1, s * 1.05 + 0.06) * Math.PI), 0.7) * (s < 0.1 ? 0.7 + s * 3 : 1);
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2;
      const p = c.clone().addScaledVector(side, Math.cos(a) * half);
      p.z = Math.sin(a) * half * depth + front;
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) {
    const a = i * S + j, b = i * S + ((j + 1) % S), c = a + S, d = b + S;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
BUILD.bunny = (g, char) => {
  const fur = lam('#fbf8f2', { side: THREE.DoubleSide }), pink = lam('#ffb6c4');
  const ears = [];
  for (const d of [-1, 1]) {
    const base = grp(g, d * 0.062, 0.118, 0.025);
    base.rotation.set(0.05, 0, -d * 0.2);
    const bend = d > 0 ? 0.95 : 0.05; // 오른쪽 귀만 끝이 바깥으로 처짐
    mesh(earGeo(0.2, 0.038, 0.42, bend), fur, 0, 0, 0, base);
    const inner = mesh(earGeo(0.17, 0.022, 0.25, bend * 1.18), pink, 0, 0.016, -0.011, base);
    inner.scale.set(1, 1, 1);
    ears.push(base);
  }
  return (t) => {
    const h = sinceSwing(char);
    const flop = h < 0.6 ? Math.sin((h / 0.6) * Math.PI) * (1 - h / 0.6) : 0;
    ears.forEach((e, i) => {
      e.rotation.x = 0.05 + flop * 0.35 + Math.sin(t * 1.6 + i * 1.7) * 0.025;
      e.rotation.z = (i ? -1 : 1) * 0.2 + Math.sin(t * 1.3 + i) * 0.02;
    });
  };
};

// 요리사 모자: 주름진 높은 기둥 + 몽실한 위 + 이마 띠
BUILD.chef = (g) => {
  const pleat = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      const gr = c.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, 'rgba(120,110,100,0.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(120,110,100,0.22)');
      c.fillStyle = gr; c.fillRect(x, 0, 32, h);
    }
  });
  const hat = grp(g, 0, 0, 0.01);
  hat.rotation.x = 0.32;
  const cream = lam('#ffffff');
  // 이마 띠
  mesh(bandGeo(0.03, 0.085, 0.008), lam('#f4f1ec', { side: THREE.DoubleSide }), 0, 0, 0, hat);
  // 기둥 (살짝 퍼짐)
  const pts = [[0.148, 0.082], [0.146, 0.13], [0.152, 0.19], [0.168, 0.235]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(new THREE.LatheGeometry(pts, 64), lam('#ffffff', { map: pleat, side: THREE.DoubleSide }), 0, 0, 0, hat);
  // 몽실한 위: 가장자리 볼록 8개 + 가운데 큰 것
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const puff = mesh(new THREE.SphereGeometry(0.07, 18, 12), cream, Math.sin(a) * 0.115, 0.258, Math.cos(a) * 0.115, hat);
    puff.scale.set(1, 0.72, 1);
  }
  const top = mesh(new THREE.SphereGeometry(0.135, 28, 16), cream, 0, 0.27, 0, hat);
  top.scale.set(1, 0.5, 1);
};

// 바가지 머리: 눈썹 위에서 일자로 자른 동글 단발 (윤기 띠)
BUILD.bowl = (g) => {
  const tex = canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#231b18'; c.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let i = 0; i < 900; i++) { const x = r() * w; c.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '120,90,70'},${0.2 + r() * 0.3})`; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 10, h); c.stroke(); }
    // 윤기 띠
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,240,220,0.35)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const hair = phong('#ffffff', { map: tex, shininess: 60, specular: '#444444', side: THREE.DoubleSide });
  const cap = grp(g, 0, 0, 0.005);
  cap.rotation.x = 0.52; // 앞머리는 눈썹 위에서 일자, 뒤는 목덜미까지
  const th = Math.PI * 0.56;
  mesh(capGeo(0.178, th), hair, 0, 0, 0, cap);
  // 자른 끝 (두께)
  const er = 0.178 * Math.sin(th), ey = 0.178 * Math.cos(th);
  const edge = mesh(new THREE.TorusGeometry(er - 0.004, 0.008, 8, 64), phong('#1c1513', { shininess: 40 }), 0, ey, 0, cap);
  edge.rotation.x = Math.PI / 2;
  // 정수리 가마
  mesh(new THREE.SphereGeometry(0.02, 10, 8), phong('#231b18', { shininess: 50 }), 0.02, 0.175, 0.03, cap).scale.y = 0.4;
};

// 갓: 비치는 검은 갓 (넓은 챙 + 높은 대우) + 망건 + 상투 + 구슬 갓끈
BUILD.gat = (g) => {
  const mesh2 = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#4a4a50'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#121214'; c.lineWidth = 2;
    for (let x = 0; x < w; x += 6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  });
  const see = (o = {}) => {
    const m = lam('#ffffff', { map: mesh2, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, ...o });
    m.userData.baseOp = 0.8;
    return m;
  };
  // 망건 (이마 검은 띠) + 상투
  mesh(bandGeo(0.075, 0.11, 0.004), lam('#1a1a1c', { side: THREE.DoubleSide }), 0, 0, 0, g);
  mesh(new THREE.CapsuleGeometry(0.026, 0.03, 6, 12), lam('#1a1412'), 0, HR + 0.03, 0.0, g);
  mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), lam('#d9c070'), 0, HR + 0.04, 0, g).rotation.z = Math.PI / 2; // 동곳
  const hat = grp(g, 0, 0.12, 0);
  // 챙: 살짝 아래로 처짐
  const brimGeo = new THREE.RingGeometry(0.075, 0.3, 64, 4);
  brimGeo.rotateX(-Math.PI / 2);
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i), rr = Math.hypot(x, z); bp.setY(i, -Math.pow(Math.max(0, rr - 0.12), 2) * 0.9); }
  brimGeo.computeVertexNormals();
  const brim = mesh(brimGeo, see(), 0, 0, 0, hat);
  brim.renderOrder = 2;
  // 대우 (윗부분)
  const crown = mesh(new THREE.CylinderGeometry(0.07, 0.078, 0.135, 40, 1, false), see(), 0, 0.068, 0, hat);
  crown.renderOrder = 2;
  const rim = mesh(new THREE.TorusGeometry(0.3, 0.003, 4, 80), lam('#111113'), 0, -0.029, 0, hat);
  rim.rotation.x = Math.PI / 2;
  // 갓끈: 호박색 구슬 줄 (챙 아래에서 볼을 지나 가슴께로)
  const bead = phong('#d9893a', { shininess: 80, specular: '#ffe0b0' });
  const bead2 = phong('#2a1e18', { shininess: 80 });
  for (const d of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(d * 0.075, 0.115, -0.02), new THREE.Vector3(d * 0.15, 0.03, -0.07), new THREE.Vector3(d * 0.12, -0.1, -0.12), new THREE.Vector3(d * 0.06, -0.24, -0.16), new THREE.Vector3(d * 0.03, -0.33, -0.17)]);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const p = curve.getPoint(i / (n - 1));
      mesh(new THREE.SphereGeometry(i % 3 === 0 ? 0.0085 : 0.007, 8, 6), i % 3 === 0 ? bead2 : bead, p.x, p.y, p.z, g);
    }
  }
};

// 안전모: 노란 플라스틱 (가운데 능선 + 앞 챙) + 초록 십자 '안전제일' 스티커
BUILD.hardhat = (g) => {
  const Y = '#ffc61e';
  const plastic = phong(Y, { shininess: 90, specular: '#fff4c0' });
  const hat = grp(g, 0, 0.0, 0.005);
  hat.rotation.x = 0.36;
  const prof = [[0.186, 0.0], [0.186, 0.02], [0.178, 0.075], [0.155, 0.135], [0.115, 0.178], [0.06, 0.2], [0.0001, 0.205]];
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y)); // 돌림체 점은 아래→위 (겉면이 밖을 보게)
  mesh(new THREE.LatheGeometry(pts, 64), plastic, 0, 0, 0, hat);
  // 챙: 앞이 더 나옴
  const brimGeo = new THREE.RingGeometry(0.184, 0.225, 64, 1);
  brimGeo.rotateX(-Math.PI / 2);
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), z = bp.getZ(i), rr = Math.hypot(x, z);
    const front = Math.max(0, -z / rr);
    const k = rr > 0.2 ? 1 + front * front * 0.3 : 1;
    bp.setZ(i, z * k);
    bp.setY(i, -(rr - 0.184) * 0.25 - (k - 1) * 0.03);
  }
  brimGeo.computeVertexNormals();
  mesh(brimGeo, phong(Y, { shininess: 90, specular: '#fff4c0', side: THREE.DoubleSide }), 0, 0.002, 0, hat);
  const lip = mesh(new THREE.TorusGeometry(0.186, 0.005, 6, 64), plastic, 0, 0.001, 0, hat);
  lip.rotation.x = Math.PI / 2;
  // 가운데 능선 (앞→뒤)
  profileTube(prof.slice(4), 0.006, 0.011, plastic, hat); // 가운데 능선: 스티커 위에서 시작 (글자를 안 가리게)
  // 스티커 (앞)
  const st = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 18); c.fill();
    c.fillStyle = '#1f9d4a'; c.fillRect(w * 0.12, h * 0.3, 52, 16); c.fillRect(w * 0.12 + 18, h * 0.3 - 18, 16, 52);
    c.fillStyle = '#1f9d4a'; c.font = 'bold 44px Jua, sans-serif'; c.textBaseline = 'middle';
    c.fillText('안전', w * 0.45, h * 0.32); c.fillText('제일', w * 0.45, h * 0.72);
  });
  // 겉면 모양 그대로 조금 띄운 조각 (돌림체 일부, 앞 = phi π). 점은 아래→위라 글자가 바로 선다
  const rAt = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * ((y - y0) / (y1 - y0)); } return 0; };
  const sp = [];
  for (let k = 0; k <= 8; k++) { const y = 0.045 + k * 0.009; sp.push(new THREE.Vector2(rAt(y) + 0.006, y)); }
  const sticker = mesh(new THREE.LatheGeometry(sp, 16, Math.PI - 0.42, 0.84), lam('#ffffff', { map: st, transparent: true, side: THREE.DoubleSide }), 0, 0, 0, hat);
  sticker.material.userData.baseOp = 1;
  // 스티커 테두리 (살짝 두께)
  sticker.renderOrder = 1;
  // 턱끈
  surfTube([[-0.17, 0.0, 0.0], [-0.15, -0.07, -0.04], [-0.07, -0.15, -0.05], [0, -0.165, -0.03], [0.07, -0.15, -0.05], [0.15, -0.07, -0.04], [0.17, 0.0, 0.0]], 0.166, 0.004, lam('#3b3b40'), g);
};

// 개구리 모자: 초록 털모자 위에 큰 눈 두 개 + 웃는 입 + 볼 터치
BUILD.frog = (g) => {
  const G = '#69c24a';
  const knit = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = G; c.fillRect(0, 0, w, h);
    grain(c, w, h, 4000, 0.12, 14);
    grain(c, w, h, 2000, 0.15, 15, false);
  });
  const green = lam('#ffffff', { map: knit });
  const hat = grp(g, 0, 0, 0.005);
  hat.rotation.x = 0.42;
  const cap = mesh(capGeo(0.176, Math.PI * 0.52), green, 0, 0, 0, hat);
  cap.scale.y = 1.05;
  const cuff = mesh(new THREE.TorusGeometry(0.176, 0.014, 10, 64), lam('#57ad3a'), 0, -0.012, 0, hat);
  cuff.rotation.x = Math.PI / 2;
  // 눈 두 개
  for (const d of [-1, 1]) {
    const eye = grp(hat, d * 0.072, 0.165, -0.04);
    mesh(new THREE.SphereGeometry(0.052, 20, 14), green, 0, 0, 0, eye);
    mesh(new THREE.SphereGeometry(0.044, 20, 14), lam('#ffffff'), 0, 0.006, -0.018, eye);
    mesh(new THREE.SphereGeometry(0.024, 16, 12), phong('#1d1d20', { shininess: 80 }), d * 0.004, 0.008, -0.052, eye);
    mesh(new THREE.SphereGeometry(0.008, 8, 6), lam('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), d * 0.004 + 0.008, 0.018, -0.072, eye);
    // 볼 터치
    const ch = mesh(new THREE.CircleGeometry(0.018, 16), lam('#ff9fb0'), d * 0.115, 0.105, -0.125, hat);
    ch.lookAt(d * 0.115 * 3, 0.105 * 2, -0.4);
  }
  // 웃는 입 (모자 앞)
  surfTube([[-0.07, 0.1, -0.16], [-0.035, 0.085, -0.172], [0, 0.08, -0.176], [0.035, 0.085, -0.172], [0.07, 0.1, -0.16]], 0.181, 0.004, lam('#2e6a1f'), hat);
};

// 밀짚모자: 넓은 챙 밀짚 (엮은 무늬) + 빨간 띠 + 히비스커스 꽃
BUILD.straw = (g) => {
  const weave = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#e6c477'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) {
      for (let x = (y / 12) % 2 ? 0 : 10; x < w; x += 20) {
        c.fillStyle = 'rgba(160,110,40,0.35)'; c.fillRect(x, y, 10, 12);
        c.fillStyle = 'rgba(255,240,200,0.35)'; c.fillRect(x + 1, y + 1, 8, 3);
      }
    }
    grain(c, w, h, 3000, 0.15, 16);
  });
  const hat = grp(g, 0, 0.1, 0.005);
  hat.rotation.set(0.18, 0, 0.06);
  const pts = [[0.0001, 0.135], [0.08, 0.132], [0.115, 0.112], [0.126, 0.06], [0.128, 0.02], [0.14, 0.012], [0.22, 0.0], [0.29, -0.015], [0.305, -0.022]].map(([r, y]) => new THREE.Vector2(r, y));
  weave.repeat.set(1, 1);
  mesh(new THREE.LatheGeometry(pts, 72), lam('#ffffff', { map: weave, side: THREE.DoubleSide }), 0, 0, 0, hat);
  const edge = mesh(new THREE.TorusGeometry(0.305, 0.006, 6, 80), lam('#d1ab5c'), 0, -0.022, 0, hat);
  edge.rotation.x = Math.PI / 2;
  // 빨간 띠
  mesh(new THREE.CylinderGeometry(0.128, 0.13, 0.035, 64, 1, true), lam('#e0393f', { side: THREE.DoubleSide }), 0, 0.04, 0, hat);
  // 히비스커스 (오른쪽 옆)
  const fl = grp(hat, 0.13, 0.045, -0.02);
  fl.rotation.set(0, Math.PI / 2 + 0.3, 0);
  const petal = lam('#ff4f7b');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = mesh(new THREE.SphereGeometry(0.026, 14, 10), petal, Math.cos(a) * 0.024, Math.sin(a) * 0.024, 0, fl);
    p.scale.set(1.1, 0.9, 0.35);
    p.rotation.z = a;
  }
  mesh(new THREE.SphereGeometry(0.012, 10, 8), lam('#c21f4f'), 0, 0, 0.004, fl);
  const pistil = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 6), lam('#ffd23d'), 0, 0, 0.02, fl);
  pistil.rotation.x = Math.PI / 2 - 0.4;
  mesh(new THREE.SphereGeometry(0.007, 8, 6), lam('#ffd23d'), 0, 0.008, 0.038, fl);
};

// 머리 위 귤: 오렌지 껍질 (오톨도톨) + 꼭지 + 잎 하나. 살짝 흔들
BUILD.tangerine = (g) => {
  const peel = canvasTex(512, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ff9a1c'); gr.addColorStop(1, '#f07c0c');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const r = rng(17);
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h; dot(c, x, y, 1.5 + r() * 1.5, r() < 0.5 ? 'rgba(200,80,0,0.35)' : 'rgba(255,200,120,0.4)'); }
  });
  const bump = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    const r = rng(18);
    for (let i = 0; i < 3000; i++) dot(c, r() * w, r() * h, 1.5 + r() * 2, 'rgba(30,30,30,0.6)');
  });
  bump.colorSpace = THREE.NoColorSpace;
  const root = grp(g, 0, HR - 0.012, 0.005);
  const fruit = grp(root);
  const o = mesh(new THREE.SphereGeometry(0.098, 36, 24), phong('#ffffff', { map: peel, bumpMap: bump, bumpScale: 1.2, shininess: 40, specular: '#664422' }), 0, 0.075, 0, fruit);
  o.scale.y = 0.8;
  // 꼭지 (초록 별) + 잎
  const calyx = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.006, 6), lam('#4e8a2a'), 0, 0.153, 0, fruit);
  calyx.rotation.y = 0.3;
  mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.016, 6), lam('#5a7a2a'), 0, 0.161, 0, fruit);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0); leafShape.bezierCurveTo(0.015, 0.025, 0.05, 0.025, 0.07, 0); leafShape.bezierCurveTo(0.05, -0.025, 0.015, -0.025, 0, 0);
  const lg = new THREE.ShapeGeometry(leafShape, 10);
  const lp = lg.attributes.position;
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i); lp.setZ(i, -x * x * 3); }
  lg.computeVertexNormals();
  const leaf = mesh(lg, phong('#3f9a2e', { side: THREE.DoubleSide, shininess: 60 }), 0.002, 0.163, 0, fruit);
  leaf.rotation.set(-Math.PI / 2 + 0.5, 0, 0.6);
  return (t) => {
    fruit.rotation.z = Math.sin(t * 2.3) * 0.05;
    fruit.rotation.x = Math.sin(t * 1.9 + 1) * 0.04;
  };
};

// 게이밍 헤드셋: 검은 머리띠 + 귀 덮개(무지개 불빛 고리) + 마이크
BUILD.headset = (g) => {
  const black = phong('#2a2a30', { shininess: 60, specular: '#555560' });
  const soft = lam('#3a3a42');
  const band = mesh(new THREE.TorusGeometry(0.18, 0.012, 10, 48, Math.PI), black, 0, 0.0, 0.005, g);
  band.scale.z = 1.8;
  const pad = mesh(new THREE.TorusGeometry(0.168, 0.012, 10, 40, Math.PI * 0.5), soft, 0, 0, 0.005, g);
  pad.rotation.z = Math.PI * 0.25;
  pad.scale.z = 2.0;
  const glows = [];
  for (const d of [-1, 1]) {
    const cup = grp(g, d * 0.172, -0.005, 0.0);
    cup.rotation.z = (-d * Math.PI) / 2; // 덮개 local +y = 바깥쪽 (양쪽 모두)
    mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.04, 32), black, 0, 0, 0, cup);
    const cush = mesh(new THREE.TorusGeometry(0.052, 0.014, 10, 32), soft, 0, -0.018, 0, cup);
    cush.rotation.x = Math.PI / 2;
    const glow = new THREE.MeshLambertMaterial({ color: '#000000', emissive: '#ff3d7f', emissiveIntensity: 1 });
    const ring = mesh(new THREE.TorusGeometry(0.05, 0.005, 6, 40), glow, 0, 0.021, 0, cup);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = false;
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24), phong('#1a1a1e', { shininess: 90 }), 0, 0.022, 0, cup);
    glows.push(glow);
    // 머리띠와 이음
    mesh(new THREE.BoxGeometry(0.012, 0.05, 0.018), black, 0, d * 0.0, 0, grp(g, d * 0.178, 0.06, 0.005));
  }
  // 마이크 (왼쪽에서 입 앞으로)
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.19, -0.02, -0.01), new THREE.Vector3(-0.17, -0.08, -0.08), new THREE.Vector3(-0.1, -0.11, -0.15), new THREE.Vector3(-0.04, -0.105, -0.175)]);
  mesh(new THREE.TubeGeometry(curve, 24, 0.005, 8), black, 0, 0, 0, g);
  mesh(new THREE.SphereGeometry(0.015, 12, 10), lam('#1c1c20'), -0.035, -0.105, -0.177, g).scale.set(1.3, 1, 1);
  const c = new THREE.Color();
  return (t) => { glows.forEach((m, i) => { c.setHSL((t * 0.18 + i * 0.5) % 1, 1, 0.55); m.emissive.copy(c); }); };
};

// 합격 머리띠: 흰 띠 + 빨간 '합격' + 뒤 매듭과 펄럭이는 끈
BUILD.pass = (g) => {
  const b = grp(g);
  b.rotation.x = 0.4;
  const tex = canvasTex(1024, 64, (c, w, h) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    grain(c, w, h, 1500, 0.08, 23);
    c.fillStyle = '#d81e2c'; c.fillRect(0, 2, w, 4); c.fillRect(0, h - 6, w, 4);
    c.font = 'bold 50px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('합 격', w * FRONT_U, h / 2 + 3);
    dot(c, w * FRONT_U - 82, h / 2, 9, '#d81e2c'); dot(c, w * FRONT_U + 82, h / 2, 9, '#d81e2c');
  });
  mesh(bandGeo(0.015, 0.075, 0.007), lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0, 0, b);
  // 뒤 매듭 + 끈 두 가닥
  const cloth = lam('#fbfaf6', { side: THREE.DoubleSide });
  const knotY = 0.045, knotZ = Math.sqrt(HR * HR - knotY * knotY) + 0.012;
  mesh(new THREE.SphereGeometry(0.018, 12, 10), cloth, 0, knotY, knotZ, b).scale.set(1.2, 0.9, 0.8);
  const tails = [];
  for (const d of [-1, 1]) {
    const tail = grp(b, d * 0.008, knotY, knotZ + 0.004);
    const geo = new THREE.PlaneGeometry(0.03, 0.17, 1, 8);
    geo.translate(0, -0.085, 0);
    mesh(geo, cloth, 0, 0, 0, tail);
    tail.rotation.set(0.25, 0, d * 0.3);
    tails.push(tail);
  }
  return (t) => { tails.forEach((tl, i) => { tl.rotation.x = 0.3 + Math.sin(t * 5 + i) * 0.12; tl.rotation.y = Math.sin(t * 3.7 + i * 2) * 0.25; }); };
};

// 등산 모자: 카키 사파리 모자 (그물 숨구멍 + 박음질 챙) + 턱끈과 조임 알
BUILD.hiking = (g) => {
  const khaki = '#a89a6a';
  const tex = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = khaki; c.fillRect(0, 0, w, h);
    grain(c, w, h, 5000, 0.1, 26);
    // 위(대우) 옆 그물
    for (let y = h * 0.28; y < h * 0.4; y += 6) for (let x = 0; x < w; x += 6) dot(c, x, y, 1.6, 'rgba(40,36,20,0.6)');
    // 챙 박음질 (가로 줄)
    c.strokeStyle = 'rgba(70,60,30,0.5)'; c.setLineDash([8, 6]); c.lineWidth = 2;
    for (let y = h * 0.62; y < h; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.setLineDash([]);
  });
  const hat = grp(g, 0, 0.055, 0.005);
  hat.rotation.x = 0.32;
  const pts = [[0.0001, 0.125], [0.1, 0.12], [0.138, 0.09], [0.15, 0.03], [0.152, 0.005], [0.18, -0.008], [0.235, -0.03], [0.248, -0.04]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(new THREE.LatheGeometry(pts, 64), lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0, 0, hat);
  mesh(new THREE.CylinderGeometry(0.151, 0.153, 0.028, 64, 1, true), lam('#6b5f3a', { side: THREE.DoubleSide }), 0, 0.02, 0, hat);
  // 작은 상표
  const lb = mesh(new THREE.BoxGeometry(0.035, 0.016, 0.003), lam('#d9452f'), 0, 0.02, -0.153, hat);
  lb.lookAt(0, 0.02, -1);
  // 턱끈 + 조임 알
  const cord = lam('#3a3426');
  surfTube([[-0.15, 0.04, 0.0], [-0.15, -0.05, -0.04], [-0.08, -0.14, -0.06], [0, -0.165, -0.045], [0.08, -0.14, -0.06], [0.15, -0.05, -0.04], [0.15, 0.04, 0.0]], 0.168, 0.0025, cord, g);
  mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.018, 10), lam('#222'), 0, -0.168, -0.05, g);
};

// 꽃무늬 두건 (할머니): 보라 꽃무늬 천이 얼굴 둘레를 감싸고 턱 밑에서 묶음
BUILD.scarf = (g) => {
  const tex = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#7a45b4'; c.fillRect(0, 0, w, h);
    const r = rng(41), cols = ['#ff5f86', '#ffd23d', '#ff9a40', '#ffffff'];
    for (let i = 0; i < 110; i++) {
      const x = r() * w, y = r() * h, s = 14 + r() * 10, col = cols[Math.floor(r() * 4)];
      wrapX(w, x, (xx) => {
        c.fillStyle = '#3fb06a';
        c.beginPath(); c.ellipse(xx + s, y + s * 0.6, s * 0.7, s * 0.3, 0.6, 0, Math.PI * 2); c.fill();
        c.fillStyle = col;
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; c.beginPath(); c.ellipse(xx + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.5, s * 0.36, a, 0, Math.PI * 2); c.fill(); }
        dot(c, xx, y, s * 0.3, '#7a45b4');
      }, 40);
    }
    grain(c, w, h, 3000, 0.1, 42);
  });
  // 구 껍질에서 얼굴 자리(앞 동그란 구멍)와 목 아래를 뺀다
  const R = 0.176, OPEN = 0.92, BOTTOM = -0.72;
  const full = new THREE.SphereGeometry(R, 64, 40);
  const pos = full.attributes.position, idx = full.index.array, keep = [];
  const v = new THREE.Vector3();
  const isOpen = (i) => { v.fromBufferAttribute(pos, i).normalize(); return Math.acos(Math.min(1, -v.z)) < OPEN || v.y < BOTTOM; };
  for (let i = 0; i < idx.length; i += 3) if (!(isOpen(idx[i]) || isOpen(idx[i + 1]) || isOpen(idx[i + 2]))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  full.setIndex(keep);
  const cloth = lam('#ffffff', { map: tex, side: THREE.DoubleSide });
  const shell = mesh(full, cloth, 0, 0.012, 0.004, g);
  shell.scale.set(1.02, 1.04, 1.02);
  // 얼굴 둘레 단 (말린 끝)
  const hem = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const d = new THREE.Vector3(Math.sin(OPEN) * Math.cos(a), Math.sin(OPEN) * Math.sin(a), -Math.cos(OPEN));
    if (d.y < -0.6) continue;
    hem.push(d);
  }
  // 아래쪽이 빈 고리 → 오른쪽 아래부터 위를 돌아 왼쪽 아래까지
  const start = hem.findIndex((d, i) => i > 0 && hem[i - 1].y < -0.55);
  const ordered = start > 0 ? hem.slice(start).concat(hem.slice(0, start)) : hem;
  const curve = new THREE.CatmullRomCurve3(ordered.map((d) => d.clone().multiplyScalar(R * 1.03).add(new THREE.Vector3(0, 0.012, 0.004))));
  mesh(new THREE.TubeGeometry(curve, 80, 0.008, 6, false), lam('#ffffff', { map: tex }), 0, 0, 0, g);
  // 턱 밑 매듭 + 짧은 끝 두 개
  const knot = grp(g, 0, -0.158, -0.085);
  mesh(new THREE.SphereGeometry(0.024, 14, 10), cloth, 0, 0, 0, knot).scale.set(1.3, 0.9, 1);
  for (const d of [-1, 1]) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0.03, -0.012); s.lineTo(0.05, -0.05); s.lineTo(0.008, -0.03); s.closePath();
    const t = mesh(fitUV(new THREE.ShapeGeometry(s)), cloth, 0, -0.005, -0.012, knot);
    t.scale.x = d;
    t.rotation.x = -0.4;
  }
};

// 나이트캡: 별 잠옷과 같은 하늘색 별무늬 고깔이 옆으로 축 늘어짐 + 흰 털 단 + 방울 (살랑)
BUILD.nightcap = (g) => {
  const tex = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#a9c8f2'; c.fillRect(0, 0, w, h);
    const r = rng(52);
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = r() * h;
      wrapX(w, x, (xx) => {
        if (i % 4 === 0) { dot(c, xx, y, 14, '#fff2a8'); dot(c, xx + 7, y - 4, 12, '#a9c8f2'); }
        else starPath(c, xx, y, 13, 5.5, '#ffe14a', -Math.PI / 2 + r() * 0.6);
      }, 20);
    }
    for (let i = 0; i < 160; i++) dot(c, r() * w, r() * h, 2, '#ffffff');
  });
  const root = grp(g, 0, 0.045, 0.01);
  root.rotation.x = 0.35;
  // 고깔을 만들고 위로 갈수록 오른쪽 아래로 휘게
  const H = 0.36;
  const geo = new THREE.ConeGeometry(0.172, H, 40, 30, true);
  geo.translate(0, H / 2, 0);
  const bend = (h) => ({ x: 0.2 * h * h, y: -0.05 * h * h * h });
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) / H;
    const b = bend(h);
    p.setXYZ(i, p.getX(i) + b.x, p.getY(i) * (1 - 0.12 * h * h) + b.y, p.getZ(i));
  }
  geo.computeVertexNormals();
  const cap = grp(root);
  mesh(geo, lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0, 0, cap);
  const tip = bend(1);
  const pom = mesh(fuzzGeo(0.034, 0.16, 12), lam('#fffaf0'), tip.x, H * 0.88 + tip.y, 0, cap);
  const cuff = mesh(fuzzTorus(0.172, 0.022), lam('#ffffff'), 0, 0.0, 0, root);
  cuff.rotation.x = Math.PI / 2;
  return (t) => {
    cap.rotation.z = Math.sin(t * 1.4) * 0.05;
    cap.rotation.x = Math.sin(t * 1.1 + 1) * 0.04;
    pom.rotation.y = t * 0.5;
  };
};
// 보송한 고리 (털 단)
function fuzzTorus(R, r) {
  const geo = new THREE.TorusGeometry(R, r, 12, 64);
  const p = geo.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.y, v.x);
    c.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    const d = v.clone().sub(c);
    const n = Math.sin(a * 37) * Math.sin(Math.atan2(d.z, d.length()) * 5 + a * 11);
    d.multiplyScalar(1 + 0.18 * n);
    p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 기사 투구: 머리 전체를 덮는 은색 통투구 (눈 틈 + 숨구멍 + 금 십자 장식) + 빨간 깃털
BUILD.helm = (g) => {
  const env = envCube('steel');
  const brushed = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#c9ced8'; c.fillRect(0, 0, w, h);
    const r = rng(61);
    for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,66,80'},${r() * 0.12})`; c.fillRect(0, r() * h, w, 1); }
  });
  const steel = phong('#ffffff', { map: brushed, shininess: 120, specular: '#ffffff', envMap: env, combine: THREE.MixOperation, reflectivity: 0.5 });
  const gold = phong('#f2c230', { shininess: 100, specular: '#fff0b0', envMap: envCube('studio'), combine: THREE.MixOperation, reflectivity: 0.25 });
  const dark = lam('#141418');
  const prof = [[0.176, -0.21], [0.18, -0.2], [0.188, -0.15], [0.193, -0.06], [0.192, 0.04], [0.178, 0.12], [0.135, 0.18], [0.07, 0.207], [0.0001, 0.212]];
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
  const helm = grp(g);
  mesh(new THREE.LatheGeometry(pts, 64), steel, 0, 0, 0, helm);
  // 눈 틈 (가로) — 위아래 능선 사이 어두운 틈
  const slit = mesh(new THREE.CylinderGeometry(0.191, 0.191, 0.02, 32, 1, true, Math.PI - 0.85, 1.7), lam('#08080a', { side: THREE.DoubleSide }), 0, 0.03, 0, helm);
  slit.scale.set(1.01, 1, 1.01);
  for (const y of [0.048, 0.012]) {
    const ridge = mesh(new THREE.TorusGeometry(0.195, 0.006, 6, 40, 1.8), steel, 0, y, 0, helm);
    ridge.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.6);
  }
  // 숨구멍 (오른쪽 아래)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const a = Math.PI + 0.2 + i * 0.11, y = -0.04 - j * 0.035;
    const r = 0.19;
    const h = mesh(new THREE.CircleGeometry(0.0065, 10), dark, Math.sin(a) * r * -1, y, Math.cos(a) * r, helm);
    h.lookAt(Math.sin(a) * -2, y, Math.cos(a) * 2);
  }
  // 아래 테
  const rim = mesh(new THREE.TorusGeometry(0.177, 0.008, 6, 64), gold, 0, -0.205, 0, helm);
  rim.rotation.x = Math.PI / 2;
  // 빨간 깃털 (정수리에서 뒤로)
  const plume = grp(helm, 0, 0.2, 0.02);
  mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.03, 12), gold, 0, 0.012, 0, plume);
  const feather = [lam('#d8333a'), lam('#e8564a'), lam('#b8202c')];
  const feathers = [];
  for (let i = 0; i < 9; i++) {
    const f = grp(plume, 0, 0.02, 0);
    const k = (i - 4) / 4;
    f.rotation.set(-0.5 - i * 0.16, 0, k * 0.25);
    const m = mesh(new THREE.SphereGeometry(0.03, 12, 8), feather[i % 3], 0, 0.08, 0, f);
    m.scale.set(0.7, 3.0, 0.35);
    feathers.push(f);
  }
  return (t) => { feathers.forEach((f, i) => { f.rotation.z = ((i - 4) / 4) * 0.25 + Math.sin(t * 2.5 + i * 0.6) * 0.04; }); };
};

// 영웅 가면: 빨간 눈 가면 (흰 눈구멍) + 뒤로 묶은 끈 (펄럭). 12/12부터 악세사리 칸 아이템 — accs.js가 buildMask로 불러 씀(머리 중심 좌표 같음)
BUILD.mask = (g) => {
  const RED = '#d8333a';
  const s = new THREE.Shape();
  // 가면 모양 (x: 좌우, y: 위아래), 가운데 콧등이 살짝 내려옴
  s.moveTo(-0.15, 0.03);
  s.bezierCurveTo(-0.13, 0.072, -0.05, 0.078, 0, 0.05);
  s.bezierCurveTo(0.05, 0.078, 0.13, 0.072, 0.15, 0.03);
  s.bezierCurveTo(0.155, -0.02, 0.12, -0.06, 0.07, -0.055);
  s.bezierCurveTo(0.03, -0.05, 0.015, -0.025, 0, -0.03);
  s.bezierCurveTo(-0.015, -0.025, -0.03, -0.05, -0.07, -0.055);
  s.bezierCurveTo(-0.12, -0.06, -0.155, -0.02, -0.15, 0.03);
  const eyeShape = (d) => {
    const e = new THREE.Path();
    e.moveTo(d * 0.03, 0.012);
    e.bezierCurveTo(d * 0.042, 0.036, d * 0.092, 0.036, d * 0.104, 0.014);
    e.bezierCurveTo(d * 0.1, -0.018, d * 0.044, -0.022, d * 0.03, 0.012);
    return e;
  };
  // 머리 앞면에 감기게: (x, y) → 반지름 R 구 위로. 큰 삼각형은 구 안으로 파묻히므로 촘촘한 판에서 모양 안쪽만 남긴다
  const outerPts = s.getPoints(24), holes = [eyeShape(-1).getPoints(16), eyeShape(1).getPoints(16)];
  const inside = (pts, x, y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };
  const toSphere = (x, y, r) => { const ax = x / r, ay = (y + 0.03) / r; return new THREE.Vector3(Math.sin(ax) * Math.cos(ay) * r, Math.sin(ay) * r, -Math.cos(ax) * Math.cos(ay) * r); };
  const sheet = (keep, r) => {
    const geo = new THREE.PlaneGeometry(0.34, 0.16, 85, 40);
    const p = geo.attributes.position, idx = geo.index.array, kept = [];
    for (let i = 0; i < idx.length; i += 3) {
      const cx = (p.getX(idx[i]) + p.getX(idx[i + 1]) + p.getX(idx[i + 2])) / 3, cy = (p.getY(idx[i]) + p.getY(idx[i + 1]) + p.getY(idx[i + 2])) / 3;
      if (keep(cx, cy)) kept.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    geo.setIndex(kept);
    for (let i = 0; i < p.count; i++) { const v = toSphere(p.getX(i), p.getY(i), r); p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    return geo;
  };
  const red = phong(RED, { shininess: 70, specular: '#ffb0a0', side: THREE.DoubleSide });
  mesh(sheet((x, y) => inside(outerPts, x, y) && !holes.some((h) => inside(h, x, y)), 0.169), red, 0, 0, 0, g);
  // 가장자리 두께 (바깥 테 + 눈 테)
  const rimM = phong('#b8222b', { shininess: 70 });
  for (const pts of [outerPts, ...holes]) {
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => toSphere(q.x, q.y, 0.169)), true);
    mesh(new THREE.TubeGeometry(curve, 120, 0.0035, 6, true), rimM, 0, 0, 0, g);
  }
  // 흰 눈 (렌즈)
  const lensM = phong('#ffffff', { shininess: 90, emissive: '#ffffff', emissiveIntensity: 0.15, side: THREE.DoubleSide });
  mesh(sheet((x, y) => holes.some((h) => inside(h, x, y)), 0.1665), lensM, 0, 0, 0, g);
  // 끈 (가면 양끝에서 뒤로)
  const strapY = 0.035;
  const band = mesh(bandGeo(strapY - 0.012, strapY + 0.012, 0.004), lam(RED, { side: THREE.DoubleSide }), 0, 0, 0, g);
  band.rotation.x = -0.05;
  const kz = Math.sqrt(HR * HR - strapY * strapY) + 0.01;
  const knot = grp(g, 0, strapY, kz);
  mesh(new THREE.SphereGeometry(0.016, 10, 8), lam(RED), 0, 0, 0, knot).scale.set(1.3, 0.9, 0.8);
  const tails = [];
  for (const d of [-1, 1]) {
    const tail = grp(knot, d * 0.008, 0, 0.004);
    const geo = new THREE.PlaneGeometry(0.022, 0.16, 1, 8);
    geo.translate(0, -0.08, 0);
    mesh(geo, lam(RED, { side: THREE.DoubleSide }), 0, 0, 0, tail);
    tails.push(tail);
  }
  return (t) => { tails.forEach((tl, i) => { tl.rotation.x = 0.7 + Math.sin(t * 6 + i * 1.3) * 0.2; tl.rotation.z = (i ? 1 : -1) * 0.35 + Math.sin(t * 4.2 + i) * 0.1; }); };
};


/* ═════════════ 전설 (움직이는 효과 + 경기 반응) ═════════════
   react(kind, n): 'perfect' 퍼펙트 · 'score' 내 득점 · 'miss' 실점 · 'smash' 스매시 · 'rally' 랠리 n번째 · 'end' 랠리 끝
   효과용 그림(Sprite)·빛(userData.fx)은 캐릭터 반투명 설정을 받지 않는다 */
const fxTex = {};
export function fxSprite(kind, color = '#ffffff', size = 0.05) {
  if (!fxTex[kind]) {
    fxTex[kind] = shared(canvasTex(128, 128, (c, w, h) => {
      if (kind === 'glow') {
        const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
      } else if (kind === 'spark') {
        // 네 갈래 반짝이
        c.translate(64, 64);
        for (const [l, wd] of [[62, 7], [34, 5]]) for (let i = 0; i < 4; i++) {
          c.save(); c.rotate((i * Math.PI) / 2 + (l < 40 ? Math.PI / 4 : 0));
          const gr = c.createLinearGradient(0, 0, 0, -l); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gr; c.beginPath(); c.moveTo(-wd, 0); c.lineTo(0, -l); c.lineTo(wd, 0); c.fill(); c.restore();
        }
        const gr = c.createRadialGradient(0, 0, 0, 0, 0, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(-16, -16, 32, 32);
      } else if (kind === 'ring') {
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 52, 0, Math.PI * 2); c.stroke();
      } else if (kind === 'heart') {
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(64, 108); c.bezierCurveTo(-10, 60, 20, 6, 64, 38); c.bezierCurveTo(108, 6, 138, 60, 64, 108); c.fill();
      } else if (kind === 'drop') {
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(64, 8); c.quadraticCurveTo(28, 76, 64, 112); c.quadraticCurveTo(100, 76, 64, 8); c.fill();
      } else if (kind === 'ember') {
        const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(255,170,40,0.9)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
      }
    }));
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex[kind], color, transparent: true, depthWrite: false, blending: kind === 'heart' || kind === 'drop' ? THREE.NormalBlending : THREE.AdditiveBlending }));
  sp.scale.setScalar(size);
  sp.userData.fx = true;
  return sp;
}
// 잠깐 터졌다 사라지는 효과 모음: add(sprite, {vel, life, grow, spin, gravity})
export function bursts(parent) {
  const list = [];
  return {
    add(sp, o = {}) {
      sp.userData.b = { vel: o.vel || new THREE.Vector3(), life: o.life || 0.8, t: 0, s0: sp.scale.x, grow: o.grow ?? 0, op: sp.material.opacity, gravity: o.gravity || 0 };
      parent.add(sp); list.push(sp);
      return sp;
    },
    tick(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const sp = list[i], b = sp.userData.b;
        b.t += dt;
        const k = b.t / b.life;
        if (k >= 1) { parent.remove(sp); sp.material.dispose(); list.splice(i, 1); continue; }
        b.vel.y -= b.gravity * dt;
        sp.position.addScaledVector(b.vel, dt);
        sp.scale.setScalar(b.s0 * (1 + b.grow * k));
        sp.material.opacity = b.op * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      }
    },
  };
}
const rnd = (a, b) => a + Math.random() * (b - a);

// 👑 왕관: 금 테 + 다섯 뾰족(진주) + 보석 + 빨간 벨벳. 보석이 반짝이고 은은한 후광. 퍼펙트 때 빛줄기와 별이 솟음
BUILD.crown = (g, char) => {
  const gold = phong('#f5c443', { shininess: 110, specular: '#fff2b0', envMap: envCube('studio'), combine: THREE.MixOperation, reflectivity: 0.35 });
  const crown = grp(g, 0, 0.1, 0.01);
  crown.rotation.x = 0.18;
  const R = 0.118;
  mesh(new THREE.CylinderGeometry(R, R * 1.04, 0.045, 48, 1, true), new THREE.MeshPhongMaterial({ color: '#f5c443', shininess: 110, specular: '#fff2b0', envMap: envCube('studio'), combine: THREE.MixOperation, reflectivity: 0.35, side: THREE.DoubleSide }), 0, 0.022, 0, crown);
  for (const y of [0.002, 0.044]) { const t = mesh(new THREE.TorusGeometry(R + (y < 0.01 ? 0.004 : 0), 0.006, 8, 48), gold, 0, y, 0, crown); t.rotation.x = Math.PI / 2; }
  // 빨간 벨벳 (안쪽 위로 볼록)
  const vel = mesh(new THREE.SphereGeometry(R * 0.96, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lam('#c3203a'), 0, 0.03, 0, crown);
  vel.scale.y = 0.75;
  mesh(new THREE.SphereGeometry(0.018, 12, 10), gold, 0, 0.03 + R * 0.96 * 0.75 + 0.01, 0, crown);
  const crossTop = mesh(new THREE.BoxGeometry(0.008, 0.035, 0.008), gold, 0, 0.03 + R * 0.72 + 0.035, 0, crown);
  mesh(new THREE.BoxGeometry(0.024, 0.008, 0.008), gold, 0, 0.012, 0, crossTop);
  const gemCols = ['#e0213b', '#2f6fe0', '#21b36a', '#9b3fe0', '#e0213b'];
  const gems = [];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i / 5) * Math.PI * 2;
    const x = Math.sin(a) * R, z = Math.cos(a) * R;
    const sp = mesh(new THREE.ConeGeometry(0.022, 0.07, 4), gold, x, 0.08, z, crown);
    sp.rotation.y = a;
    mesh(new THREE.SphereGeometry(0.011, 12, 10), phong('#fffaf0', { shininess: 120, specular: '#ffffff' }), x, 0.118, z, crown);
    // 테의 보석 (뾰족 사이)
    const a2 = a + Math.PI / 5;
    const gem = mesh(new THREE.OctahedronGeometry(0.014, 0), phong(gemCols[i], { shininess: 150, specular: '#ffffff', emissive: gemCols[i], emissiveIntensity: 0.25, flatShading: true }), Math.sin(a2) * (R + 0.006), 0.022, Math.cos(a2) * (R + 0.006), crown);
    gem.scale.set(1, 1.3, 0.6);
    gem.lookAt(Math.sin(a2) * 2, 0.022, Math.cos(a2) * 2);
    gems.push(gem);
  }
  const aura = fxSprite('glow', '#ffd76a', 0.42);
  aura.material.opacity = 0.35;
  aura.position.set(0, 0.07, 0);
  crown.add(aura);
  const twinkles = gems.map((gm) => { const sp = fxSprite('spark', '#ffffff', 0.05); sp.position.copy(gm.position).multiplyScalar(1.08); crown.add(sp); return sp; });
  const fx = bursts(g);
  let beam = 0;
  const beams = fxSprite('spark', '#fff3b0', 0.5);
  beams.material.opacity = 0; beams.position.set(0, 0.2, 0);
  g.add(beams);
  return {
    update(t, dt) {
      twinkles.forEach((sp, i) => { const k = Math.max(0, Math.sin(t * 3 + i * 1.9)); sp.material.opacity = Math.pow(k, 6); sp.material.rotation = t + i; });
      aura.material.opacity = 0.28 + Math.sin(t * 2) * 0.08;
      if (beam > 0) { beam -= dt; const k = beam / 0.7; beams.material.opacity = k; beams.scale.setScalar(0.3 + (1 - k) * 0.6); beams.material.rotation += dt * 2; }
      fx.tick(dt);
    },
    react(kind) {
      if (kind !== 'perfect' && kind !== 'score' && kind !== 'smash') return;
      beam = 0.7;
      for (let i = 0; i < (kind === 'perfect' ? 10 : 5); i++) {
        const sp = fxSprite('spark', i % 2 ? '#fff3b0' : '#ffffff', rnd(0.04, 0.08));
        sp.position.set(rnd(-0.1, 0.1), 0.2, rnd(-0.1, 0.1));
        fx.add(sp, { vel: new THREE.Vector3(rnd(-0.15, 0.15), rnd(0.3, 0.55), rnd(-0.15, 0.15)), life: rnd(0.6, 1), grow: -0.5 });
      }
    },
  };
};

// 😇 천사 고리: 머리 위에 떠서 천천히 도는 빛 고리 + 작은 날개 두 쪽 (파닥). 퍼펙트 때 고리가 번쩍하며 빛 물결
BUILD.halo = (g) => {
  const root = grp(g, 0, 0.255, 0.01);
  root.rotation.x = 0.25;
  const haloM = new THREE.MeshBasicMaterial({ color: '#fff3b8' });
  const halo = mesh(new THREE.TorusGeometry(0.105, 0.014, 14, 64), haloM, 0, 0, 0, root);
  halo.rotation.x = Math.PI / 2;
  halo.castShadow = false;
  const rimGlow = mesh(new THREE.TorusGeometry(0.105, 0.03, 10, 64), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, root);
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.userData.fx = true; rimGlow.castShadow = false;
  const glow = fxSprite('glow', '#fff0a0', 0.34);
  glow.material.opacity = 0.35;
  root.add(glow);
  // 날개 (머리 뒤 양옆): 깃털 세 장씩
  const featherM = lam('#ffffff', { side: THREE.DoubleSide });
  const wings = [];
  for (const d of [-1, 1]) {
    const w = grp(g, d * 0.1, 0.02, 0.12);
    w.rotation.set(0, d * 0.5, d * 0.25);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Shape();
      f.moveTo(0, 0); f.quadraticCurveTo(0.03, 0.02 + i * 0.004, 0.09 - i * 0.015, 0.035 - i * 0.012); f.quadraticCurveTo(0.04, -0.012, 0, 0);
      const m = mesh(new THREE.ShapeGeometry(f, 10), featherM, 0, -i * 0.018, 0, w);
      m.scale.x = d;
      m.rotation.z = d * (0.25 - i * 0.22);
    }
    wings.push(w);
  }
  const fx = bursts(root);
  let flash = 0;
  return {
    update(t, dt) {
      root.position.y = 0.255 + Math.sin(t * 2) * 0.01;
      halo.rotation.z = t * 0.6;
      wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.5 + Math.sin(t * 6) * 0.25); });
      if (flash > 0) { flash -= dt; haloM.color.setRGB(1, 1, 1); glow.material.opacity = 0.35 + flash * 1.2; glow.scale.setScalar(0.34 + flash * 0.4); }
      else { haloM.color.set('#fff3b8'); glow.material.opacity = 0.3 + Math.sin(t * 2.5) * 0.08; glow.scale.setScalar(0.34); }
      fx.tick(dt);
    },
    react(kind) {
      if (kind !== 'perfect' && kind !== 'score' && kind !== 'smash') return;
      flash = 0.5;
      const ring = fxSprite('ring', '#fff3b8', 0.2);
      ring.material.rotation = 0;
      fx.add(ring, { life: 0.7, grow: 3 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sp = fxSprite('spark', '#ffffff', 0.05);
        sp.position.set(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
        fx.add(sp, { vel: new THREE.Vector3(Math.cos(a) * 0.25, 0.15, Math.sin(a) * 0.25), life: 0.7 });
      }
    },
  };
};

// ☁️ 작은 구름: 머리 위에 둥실. 가끔 보슬비(머리에 떨어짐), 가끔 무지개. 퍼펙트 때 번개 '찌릿'
BUILD.cloud = (g) => {
  const root = grp(g, 0, 0.27, 0.02);
  const cloudM = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: TOON });
  const puffs = [[0, 0, 0, 0.075], [0.07, -0.012, 0.01, 0.055], [-0.07, -0.01, 0, 0.058], [0.03, 0.035, -0.01, 0.055], [-0.035, 0.03, 0.02, 0.05], [0, -0.01, 0.05, 0.05], [0, -0.01, -0.05, 0.05]];
  const body = grp(root);
  for (const [x, y, z, r] of puffs) mesh(new THREE.SphereGeometry(r, 20, 14), cloudM, x, y, z, body);
  // 볼 터치 + 웃는 눈 (구름 얼굴, 앞)
  const ink = new THREE.MeshBasicMaterial({ color: '#4a5a78' });
  for (const d of [-1, 1]) {
    const e = mesh(new THREE.TorusGeometry(0.012, 0.0035, 6, 12, Math.PI), ink, d * 0.03, 0.005, -0.072, body);
    e.castShadow = false;
    const ch = mesh(new THREE.CircleGeometry(0.01, 12), new THREE.MeshBasicMaterial({ color: '#ffb3c6' }), d * 0.05, -0.012, -0.068, body);
    ch.castShadow = false;
  }
  // 무지개 (구름 뒤 반원 7색)
  const rainbow = grp(root, 0, -0.02, 0.02);
  const cols = ['#ff4d4d', '#ff9a3d', '#ffd93d', '#5fd35f', '#4da6ff', '#5f5fff', '#b45fff'];
  const rbMats = cols.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false }));
  cols.forEach((c, i) => { const m = mesh(new THREE.TorusGeometry(0.13 - i * 0.008, 0.0045, 6, 40, Math.PI), rbMats[i], 0, 0, 0, rainbow); m.userData.fx = true; m.castShadow = false; });
  const fx = bursts(root);
  // 번개: 지그재그 노란 판
  const bolt = new THREE.Shape();
  bolt.moveTo(0.012, 0); bolt.lineTo(-0.018, -0.05); bolt.lineTo(0.004, -0.05); bolt.lineTo(-0.012, -0.1); bolt.lineTo(0.026, -0.04); bolt.lineTo(0.004, -0.04); bolt.lineTo(0.022, 0); bolt.closePath();
  const boltM = new THREE.MeshBasicMaterial({ color: '#ffe23d', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const boltMesh = mesh(new THREE.ShapeGeometry(bolt), boltM, -0.015, -0.05, -0.08, root);
  boltMesh.scale.setScalar(1.8);
  boltMesh.userData.fx = true; boltMesh.castShadow = false;
  const boltGlow = fxSprite('glow', '#fff27a', 0.25); boltGlow.material.opacity = 0; boltGlow.position.set(0, -0.08, -0.06); root.add(boltGlow);
  let mode = 'rain', modeT = 4, zap = 0, rainAcc = 0;
  return {
    update(t, dt) {
      root.position.y = 0.27 + Math.sin(t * 1.6) * 0.012;
      body.scale.set(1 + Math.sin(t * 2.2) * 0.02, 1 - Math.sin(t * 2.2) * 0.02, 1);
      modeT -= dt;
      if (modeT <= 0) { mode = mode === 'rain' ? 'bow' : mode === 'bow' ? 'calm' : 'rain'; modeT = mode === 'calm' ? 2.5 : 4; }
      const bowOn = mode === 'bow' ? Math.min(1, (4 - modeT) * 2, modeT * 2) : 0;
      rbMats.forEach((m) => { m.opacity = bowOn * 0.85; });
      if (mode === 'rain') {
        rainAcc += dt * 9;
        while (rainAcc > 1) {
          rainAcc -= 1;
          const sp = fxSprite('drop', '#7cc6ff', 0.025);
          sp.position.set(rnd(-0.07, 0.07), -0.05, rnd(-0.05, 0.05));
          fx.add(sp, { vel: new THREE.Vector3(0, -0.5, 0), life: 0.32 });
        }
      }
      if (zap > 0) {
        zap -= dt;
        const on = Math.floor(zap * 20) % 2 ? 1 : 0.4;
        boltM.opacity = on; boltGlow.material.opacity = on * 0.8;
        cloudM.color.set(zap > 0 ? '#9aa3b8' : '#ffffff');
      } else { boltM.opacity = 0; boltGlow.material.opacity = 0; cloudM.color.set('#ffffff'); }
      fx.tick(dt);
    },
    react(kind) { if (kind === 'perfect' || kind === 'smash') zap = 0.6; },
  };
};

// 🔥 불꽃 머리: 머리카락이 불꽃처럼 일렁. 랠리가 길어질수록 불이 커지고, 스매시·퍼펙트 때 확 타오름
function flameTex() {
  return canvasTex(64, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, '#e8300c'); gr.addColorStop(0.4, '#ff7a12'); gr.addColorStop(0.75, '#ffb21e'); gr.addColorStop(1, '#ffd84a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
}
BUILD.flame = (g) => {
  const root = grp(g);
  // 불꽃 한 가닥: 물방울 돌림체 (아래 둥글고 위 뾰족)
  const prof = [[0.0001, 0], [0.03, 0.01], [0.04, 0.035], [0.034, 0.07], [0.018, 0.11], [0.0001, 0.15]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 14);
  const tex = flameTex();
  // 겉불(주황, 반투명) 안에 속불(노랑)과 가장 밝은 심지(연노랑). 속불을 먼저 그려 겉불 너머로 비쳐 보이게
  const outer = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false });
  // transparent: true여도 opacity 1이면 불투명처럼 보인다 (경기 중 내 캐릭터에서 흐리게 할 수 있게 처음부터 켜 둠)
  const core = new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true });
  const heart = new THREE.MeshBasicMaterial({ color: '#fff6b8', transparent: true });
  const flames = [];
  // 머리 표면 위에 둥글게: [정수리에서 기운 각도, 둘레 각도(0 = 앞), 크기]. 앞은 이마 위까지만 (얼굴 자리)
  const spots = [[0, 0, 1.45]];
  for (let i = 0; i < 6; i++) spots.push([0.55, (i / 6) * Math.PI * 2 + 0.3, 1.2]);
  for (let i = 0; i < 9; i++) { const ph = Math.PI * 0.35 + (i / 8) * Math.PI * 1.3; spots.push([1.05, ph, 1.0]); } // 옆·뒤 (앞쪽 ±63°는 비움)
  for (let i = 0; i < 5; i++) { const ph = Math.PI * 0.6 + (i / 4) * Math.PI * 0.8; spots.push([1.45, ph, 0.8]); } // 뒤통수 아래
  for (const [th, ph, k] of spots) {
    const dir = new THREE.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), -Math.sin(th) * Math.cos(ph));
    const f = grp(root);
    f.position.copy(dir).multiplyScalar(0.15);
    // 바깥쪽 + 위쪽 사이로 기울여 위로 타오르게
    f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.75, 0)).normalize());
    const ci = mesh(geo, core, 0, 0.004, 0, f); ci.scale.set(0.6, 0.72, 0.6); ci.renderOrder = 1;
    const hi = mesh(geo, heart, 0, 0.002, 0, f); hi.scale.set(0.32, 0.42, 0.32); hi.renderOrder = 1;
    const o = mesh(geo, outer, 0, 0, 0, f); o.renderOrder = 2;
    for (const m of [o, ci, hi]) { m.userData.fx = true; m.castShadow = false; }
    f.userData.k = k; f.userData.ph = Math.random() * 6;
    flames.push(f);
  }
  // 바탕 (머리 위·옆·뒤를 덮는 주황 머리, 앞은 이마 위까지)
  const base = mesh(capGeo(0.164, Math.PI * 0.6), lam('#ff7a1a', { emissive: '#ff4a00', emissiveIntensity: 0.6 }), 0, 0, 0, root);
  base.rotation.x = 0.68; // 앞 가장자리 y ≈ 0.06 (얼굴 자리)
  const glow = fxSprite('glow', '#ff9a3d', 0.5); glow.material.opacity = 0.35; glow.position.y = 0.08; root.add(glow);
  const fx = bursts(g);
  let size = 1, target = 1, boost = 0, emberAcc = 0;
  return {
    update(t, dt) {
      size += (target + boost - size) * Math.min(1, dt * 4);
      if (boost > 0) boost = Math.max(0, boost - dt * 1.2);
      flames.forEach((f) => {
        const k = f.userData.k, ph = f.userData.ph;
        const flick = 1 + Math.sin(t * 11 + ph) * 0.1 + Math.sin(t * 17.3 + ph * 2) * 0.06;
        f.scale.set(k * (1 - (flick - 1) * 0.5) * Math.sqrt(size), k * flick * size, k * (1 - (flick - 1) * 0.5) * Math.sqrt(size));
      });
      glow.material.opacity = 0.25 + (size - 1) * 0.25 + Math.sin(t * 9) * 0.05;
      glow.scale.setScalar(0.45 * size);
      emberAcc += dt * (3 + size * 4);
      while (emberAcc > 1) {
        emberAcc -= 1;
        const sp = fxSprite('ember', '#ffffff', rnd(0.015, 0.03));
        sp.position.set(rnd(-0.1, 0.1), 0.2, rnd(-0.08, 0.1));
        fx.add(sp, { vel: new THREE.Vector3(rnd(-0.05, 0.05), rnd(0.2, 0.4) * size, rnd(-0.05, 0.05)), life: rnd(0.5, 0.9), grow: -0.6 });
      }
      fx.tick(dt);
    },
    react(kind, n = 0) {
      if (kind === 'rally') target = 1 + Math.min(n, 20) * 0.035; // 20번이면 1.7배
      else if (kind === 'end' || kind === 'miss') target = 1;
      else if (kind === 'smash' || kind === 'perfect') boost = 0.6;
    },
  };
};

// 🐻 곰 인형 머리: 곰 인형탈과 짝. 복슬 갈색 머리 + 둥근 귀(분홍 속) + 크림색 주둥이 + 단추 눈 + 바느질. 귀 쫑긋, 칠 때 말랑, 퍼펙트 때 하트
BUILD.bear = (g, char) => {
  const FUR = '#a87244', CREAM = '#e8c49a', PINK = '#ff9fb5';
  const furTex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = FUR; c.fillRect(0, 0, w, h);
    const r = rng(71);
    for (let i = 0; i < 6000; i++) { const x = r() * w, y = r() * h; c.strokeStyle = r() < 0.5 ? 'rgba(80,40,15,0.25)' : 'rgba(255,220,170,0.18)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + 4 + r() * 4); c.stroke(); }
  });
  const fur = lam('#ffffff', { map: furTex });
  const head = grp(g, 0, 0.01, 0);
  mesh(fuzzGeo(0.19, 0.025, 24, 40), fur, 0, 0, 0, head);
  // 귀
  const ears = [];
  for (const d of [-1, 1]) {
    const e = grp(head, d * 0.13, 0.135, 0.01);
    const o = mesh(new THREE.SphereGeometry(0.06, 20, 14), fur, 0, 0, 0, e); o.scale.z = 0.6;
    const i = mesh(new THREE.SphereGeometry(0.036, 16, 12), lam(PINK), 0, -0.004, -0.026, e); i.scale.z = 0.4;
    ears.push(e);
  }
  // 주둥이 + 코 + 입
  const muzzle = mesh(new THREE.SphereGeometry(0.078, 24, 16), lam(CREAM), 0, -0.05, -0.15, head);
  muzzle.scale.set(1.15, 0.8, 0.7);
  const nose = mesh(new THREE.SphereGeometry(0.026, 16, 12), phong('#3a2418', { shininess: 90, specular: '#a08070' }), 0, -0.025, -0.205, head);
  nose.scale.set(1.3, 0.85, 0.8);
  const ink = lam('#3a2418');
  surfTube([[-0.035, -0.07, -0.2], [-0.015, -0.085, -0.205], [0, -0.07, -0.21]], 0.21, 0.0035, ink, grp(head, 0, 0, 0.01));
  surfTube([[0, -0.07, -0.21], [0.015, -0.085, -0.205], [0.035, -0.07, -0.2]], 0.21, 0.0035, ink, grp(head, 0, 0, 0.01));
  // 단추 눈 (반짝 + 실)
  for (const d of [-1, 1]) {
    const b = grp(head, d * 0.068, 0.035, -0.172);
    b.rotation.y = -d * 0.4;
    mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 20), phong('#1c1410', { shininess: 120, specular: '#ffffff' }), 0, 0, 0, b).rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.008, 0.008, -0.006, b); // 반짝
  }
  // 정수리 바느질 선
  const stitch = lam('#6b4426');
  for (let i = 0; i < 9; i++) {
    const a = -0.9 + i * 0.22;
    const st = mesh(new THREE.BoxGeometry(0.012, 0.003, 0.003), stitch, 0, Math.cos(a) * 0.192, Math.sin(a) * 0.192, head);
    st.rotation.set(-a, 0, Math.PI / 2);
  }
  const fx = bursts(g);
  let squish = 0;
  return {
    update(t, dt) {
      const h = sinceSwing(char);
      const s = h < 0.4 ? Math.sin((h / 0.4) * Math.PI) * 0.06 : 0;
      const q = squish > 0 ? Math.sin(squish * 18) * squish * 0.15 : 0;
      if (squish > 0) squish -= dt;
      head.scale.set(1 + s + q, 1 - s - q, 1 + s + q);
      ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (Math.max(0, Math.sin(t * 2.3 + i)) ** 8) * 0.4; });
      fx.tick(dt);
    },
    react(kind) {
      if (kind === 'perfect' || kind === 'score') {
        squish = 0.5;
        for (let i = 0; i < 6; i++) {
          const sp = fxSprite('heart', i % 2 ? '#ff7aa0' : '#ffb3c6', rnd(0.04, 0.07));
          sp.position.set(rnd(-0.12, 0.12), 0.18, rnd(-0.1, 0.05));
          fx.add(sp, { vel: new THREE.Vector3(rnd(-0.08, 0.08), rnd(0.25, 0.4), 0), life: rnd(0.8, 1.2) });
        }
      }
      if (kind === 'miss') squish = 0.35;
    },
  };
};

/* ═════════════ 🎄 크리스마스 한정 머리 5종 (docs/dev/ref/xmas/01_heads.png) ═════════════ */
const xFlat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

// 01-01 산타 모자: 빨간 각진 원뿔이 옆으로 꺾이고 흰 털 테두리 + 방울
BUILD.xmas_santa = (g) => {
  const hat = grp(g, 0, 0.055, 0.008);
  hat.rotation.x = 0.28;
  const red = xFlat('#d92c2c');
  const fur = xFlat('#f4f4f0');

  // 흰 털 테두리 (각진 토러스 + 볼륨감)
  const brim = mesh(new THREE.TorusGeometry(0.156, 0.036, 6, 12), fur, 0, 0.025, 0, hat);
  brim.rotation.x = Math.PI / 2;
  brim.scale.set(1.04, 1.04, 0.92);

  // 모자 본체 (아래 돔 → 위쪽 꺾인 원뿔)
  const base = mesh(new THREE.ConeGeometry(0.148, 0.19, 8), red, 0, 0.115, 0.005, hat);
  base.rotation.z = -0.22;
  const mid = mesh(new THREE.ConeGeometry(0.088, 0.16, 7), red, 0.08, 0.185, 0.015, hat);
  mid.rotation.set(0.15, 0, -1.15);
  const tip = mesh(new THREE.ConeGeometry(0.048, 0.11, 6), red, 0.165, 0.165, 0.025, hat);
  tip.rotation.set(0.22, 0, -2.05);

  // 끝 흰 방울 (살짝 흔들림)
  const pom = mesh(new THREE.IcosahedronGeometry(0.042, 1), fur, 0.205, 0.115, 0.032, hat);
  return (t) => { pom.position.y = 0.115 + Math.sin(t * 3.2) * 0.006; };
};

// 01-02 털 귀마개: 빨강·흰 줄무늬 밴드 + 양쪽 몽글 흰 털뭉치 + 호랑가시나무 포인트
BUILD.xmas_muff = (g) => {
  const b = grp(g, 0, 0.005, 0);
  const stripeTex = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#f8f8f5'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d62828';
    for (let x = -32; x < w + 32; x += 32) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 15, 0); c.lineTo(x + 27, h); c.lineTo(x + 12, h); c.fill();
    }
  });
  stripeTex.wrapS = THREE.RepeatWrapping; stripeTex.repeat.set(3, 1);
  const band = mesh(new THREE.TorusGeometry(0.17, 0.017, 7, 22, Math.PI), lam('#ffffff', { map: stripeTex }), 0, 0.015, 0, b);
  band.rotation.z = 0;

  const fur = xFlat('#f3f4f6');
  const leafM = xFlat('#2e7d32');
  const berryM = phong('#d92626', { shininess: 70, flatShading: true });
  for (const s of [-1, 1]) {
    const muff = mesh(new THREE.IcosahedronGeometry(0.068, 1), fur, s * 0.172, 0.0, 0.0, b);
    muff.scale.set(0.74, 1.04, 1.0);
    // 귀마개 위쪽 작은 호랑가시나무 잎 2장 + 빨간 열매 3알
    const deco = grp(b, s * 0.165, 0.056, -0.022);
    deco.rotation.y = s * 0.4;
    const l1 = mesh(new THREE.ConeGeometry(0.016, 0.044, 4), leafM, s * 0.01, 0.016, 0, deco);
    l1.rotation.z = -s * 0.45; l1.scale.set(1, 1, 0.35);
    const l2 = mesh(new THREE.ConeGeometry(0.014, 0.038, 4), leafM, -s * 0.008, 0.012, 0.006, deco);
    l2.rotation.z = s * 0.65; l2.scale.set(1, 1, 0.35);
    for (const [bx, by, bz] of [[0, 0.002, -0.01], [s * 0.012, -0.004, -0.008], [-s * 0.008, -0.006, -0.009]]) {
      mesh(new THREE.IcosahedronGeometry(0.009, 0), berryM, bx, by, bz, deco);
    }
  }
};

// 01-03 루돌프 뿔 머리띠: 갈색 머리띠 + 가지 친 사슴 뿔 + 양쪽 귀 + 작은 빨간 방울
BUILD.xmas_antler = (g) => {
  const b = grp(g, 0, 0.015, 0.005);
  b.rotation.x = 0.16;
  const bandM = xFlat('#6b4123');
  const hornM = xFlat('#7a4b29');
  const earInM = xFlat('#e2ba94');

  const band = mesh(new THREE.TorusGeometry(0.164, 0.014, 6, 20, Math.PI * 1.06), bandM, 0, 0.005, 0, b);
  band.rotation.z = -Math.PI * 0.03;

  for (const s of [-1, 1]) {
    // 뿔 줄기 + 2개 가지
    const ag = grp(b, s * 0.072, 0.145, -0.005);
    ag.rotation.set(-0.08, 0, -s * 0.28);
    mesh(new THREE.CylinderGeometry(0.012, 0.017, 0.13, 6), hornM, 0, 0.06, 0, ag);
    const tip = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.09, 5), hornM, s * 0.025, 0.145, 0, ag);
    tip.rotation.z = -s * 0.45;
    const br1 = mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.065, 5), hornM, -s * 0.024, 0.075, -0.006, ag);
    br1.rotation.z = s * 0.72;
    const br2 = mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.055, 5), hornM, s * 0.028, 0.095, 0.004, ag);
    br2.rotation.z = -s * 0.82;

    // 귀 (바깥 갈색 + 안쪽 밝은 살구색)
    const ear = grp(b, s * 0.145, 0.088, 0.002);
    ear.rotation.set(0.08, -s * 0.25, -s * 1.05);
    const eo = mesh(new THREE.ConeGeometry(0.034, 0.088, 5), hornM, 0, 0.042, 0, ear);
    eo.scale.set(1.0, 1.0, 0.42);
    const ei = mesh(new THREE.ConeGeometry(0.02, 0.058, 5), earInM, 0, 0.038, -0.008, ear);
    ei.scale.set(1.0, 1.0, 0.35);
  }
  // 시안 포인트: 한쪽 뿔 밑 작은 빨간 방울
  mesh(new THREE.IcosahedronGeometry(0.018, 1), phong('#d92626', { shininess: 80, flatShading: true }), -0.042, 0.165, -0.022, b);
};

// 01-04 트리 고깔: 4단 각진 초록 트리 + 알록달록 오너먼트 + 꼭대기 황금 별
BUILD.xmas_treecone = (g) => {
  const tr = grp(g, 0, 0.115, 0.01);
  tr.rotation.x = 0.14;
  const greens = ['#266b2e', '#2f7f37', '#389440', '#45a64d'];
  const tiers = [
    [0.145, 0.095, 0.03],
    [0.118, 0.09, 0.095],
    [0.09, 0.085, 0.155],
    [0.062, 0.08, 0.21],
  ];
  tiers.forEach(([r, h, y], i) => {
    const c = mesh(new THREE.ConeGeometry(r, h, 7), xFlat(greens[i]), 0, y, 0, tr);
    c.rotation.y = i * 0.45;
  });

  // 알록달록 오너먼트 방울
  const cols = ['#e02b2b', '#f5c43b', '#3898e8'];
  const spots = [
    [0.0, 0.105, -0.105, 0], [-0.082, 0.055, -0.072, 1], [0.082, 0.055, -0.072, 2],
    [0.055, 0.145, -0.065, 0], [-0.052, 0.15, -0.06, 2], [0.0, 0.195, -0.055, 1],
    [-0.08, 0.055, 0.075, 0], [0.075, 0.11, 0.068, 1], [0.0, 0.15, 0.078, 2],
  ];
  const bGeo = new THREE.IcosahedronGeometry(0.016, 1);
  for (const [x, y, z, ci] of spots) {
    mesh(bGeo, phong(cols[ci], { shininess: 90, flatShading: true }), x, y, z, tr);
  }

  // 꼭대기 황금 별 (5각 별 Shape → 입체)
  const st = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2, r = i % 2 ? 0.018 : 0.044;
    if (i === 0) st.moveTo(Math.cos(a) * r, Math.sin(a) * r); else st.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  st.closePath();
  const sGeo = new THREE.ExtrudeGeometry(st, { depth: 0.014, bevelEnabled: false });
  sGeo.translate(0, 0, -0.007);
  const star = mesh(sGeo, phong('#ffd54f', { shininess: 110, emissive: '#6a4d00', emissiveIntensity: 0.45, flatShading: true }), 0, 0.272, 0, tr);
  return (t) => { star.rotation.y = Math.sin(t * 1.8) * 0.35; };
};

// 01-05 눈송이 왕관 (전설): 얼음빛 결정 왕관 + 정면 큰 눈결정 + 반짝 눈결정 입자 + 경기 반응
BUILD.xmas_crown = (g) => {
  const cr = grp(g, 0, 0.105, 0.008);
  cr.rotation.x = 0.16;
  const ice = phong('#9ad6f7', { shininess: 140, specular: '#ffffff', emissive: '#2d6c94', emissiveIntensity: 0.38, flatShading: true, side: THREE.DoubleSide });
  const frost = phong('#e4f6ff', { shininess: 160, specular: '#ffffff', emissive: '#58a8d8', emissiveIntensity: 0.45, flatShading: true });
  const R = 0.122;

  // 결정 띠
  mesh(new THREE.CylinderGeometry(R * 1.03, R, 0.042, 12, 1, true), ice, 0, 0.022, 0, cr);
  const rimBot = mesh(new THREE.TorusGeometry(R, 0.008, 6, 12), frost, 0, 0.004, 0, cr);
  rimBot.rotation.x = Math.PI / 2;

  // 둘레 6개 눈송이 뾰족 기둥 (가지 달린 결정)
  const spPos = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI * 2;
    const x = Math.sin(a) * R, z = Math.cos(a) * R;
    const h = i === 0 ? 0.092 : 0.072;
    const sg = grp(cr, x, 0.036, z);
    sg.rotation.y = a;
    mesh(new THREE.ConeGeometry(0.016, h, 4), ice, 0, h * 0.5, 0, sg);
    for (const d of [-1, 1]) {
      const br = mesh(new THREE.BoxGeometry(0.008, 0.034, 0.008), frost, d * 0.016, h * 0.55, 0, sg);
      br.rotation.z = -d * 0.65;
    }
    spPos.push(new THREE.Vector3(x, 0.036 + h, z));
  }

  // 정면(-z) 큰 6각 눈결정 엠블럼
  const emb = grp(cr, 0, 0.045, -(R + 0.012));
  mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 6), ice, 0, 0, 0, emb).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const bar = mesh(new THREE.BoxGeometry(0.01, 0.068, 0.012), frost, 0, 0, -0.004, emb);
    bar.rotation.z = (i * Math.PI) / 3;
  }

  // 전설 연출: 얼음 오라 + 꼭대기 반짝이 + 스매시/득점 시 눈결정 폭죽
  const aura = fxSprite('glow', '#9be2ff', 0.44);
  aura.material.opacity = 0.34;
  aura.position.set(0, 0.075, 0);
  cr.add(aura);
  const twinkles = spPos.map((p) => { const sp = fxSprite('spark', '#ffffff', 0.052); sp.position.copy(p); cr.add(sp); return sp; });
  const fx = bursts(g);
  let accT = 0;
  return {
    update(t, dt) {
      twinkles.forEach((sp, i) => { const k = Math.max(0, Math.sin(t * 3.4 + i * 1.4)); sp.material.opacity = Math.pow(k, 5); sp.material.rotation = t * 1.2 + i; });
      aura.material.opacity = 0.26 + Math.sin(t * 2.2) * 0.09;
      accT += dt;
      if (accT > 0.28) {
        accT = 0;
        const sp = fxSprite('spark', '#d8f4ff', rnd(0.025, 0.045));
        sp.position.set(rnd(-0.14, 0.14), rnd(0.14, 0.24), rnd(-0.14, 0.14));
        fx.add(sp, { vel: new THREE.Vector3(rnd(-0.04, 0.04), rnd(0.04, 0.12), rnd(-0.04, 0.04)), life: rnd(0.7, 1.1), grow: -0.6 });
      }
      fx.tick(dt);
    },
    react(kind) {
      if (kind !== 'perfect' && kind !== 'score' && kind !== 'smash') return;
      for (let i = 0; i < (kind === 'perfect' ? 12 : 6); i++) {
        const sp = fxSprite('spark', i % 2 ? '#9be2ff' : '#ffffff', rnd(0.04, 0.08));
        sp.position.set(rnd(-0.12, 0.12), 0.2, rnd(-0.12, 0.12));
        fx.add(sp, { vel: new THREE.Vector3(rnd(-0.18, 0.18), rnd(0.25, 0.55), rnd(-0.18, 0.18)), life: rnd(0.6, 1.05), grow: -0.5 });
      }
    },
  };
};

/* ── 👑 눈송이 왕관 다시 만들기 (xmas-legend.md 2) — 그리기 2번: 얼음 왕관 한 덩어리 + 반짝이 한 번에 그리기 ──
   얼음 왕관: 조각을 처음부터 한 모양으로 합침(색은 꼭짓점 색) · 보는 각도에 따라 가장자리가 푸르게 빛남(그래픽 카드 계산)
   반짝이: 얼음 빛무리 1 + 꼭대기 반짝 6 + 떠오르는 반짝 6개 돌려 쓰기(0.28초마다 하나씩) + 터지는 반짝 12(+ B: 눈송이 궤도 3·얼음꽃 1)
   모두 판 하나를 여러 번 그리는 '한 번에 그리기'(InstancedBufferGeometry), 움직임은 셰이더 숫자(uT 등)만 바꿈 → 매 프레임 새 물체 0
   느린 PC(lite.step ≥ 1 = ?lite=1·자동 경량화): 상시 움직임 멈춤, 터지는 효과만 */
const CROWN_ICE = new THREE.Color('#9ad6f7'), CROWN_FROST = new THREE.Color('#e4f6ff');
function crownSolid(R) {
  const parts = [];
  const tmp = new THREE.Group();
  const put = (geo, col, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.userData.col = col; (parent || tmp).add(m); return m; };
  const g = (parent, x, y, z, ry = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o; };
  // 결정 띠 + 아래·위 테
  put(new THREE.CylinderGeometry(R * 1.03, R, 0.042, 12, 1, true), CROWN_ICE, 0, 0.022, 0);
  put(new THREE.TorusGeometry(R, 0.008, 6, 12), CROWN_FROST, 0, 0.004, 0, null, Math.PI / 2);
  put(new THREE.TorusGeometry(R * 1.03, 0.006, 6, 12), CROWN_FROST, 0, 0.043, 0, null, Math.PI / 2);
  // 진짜 눈꽃 가지 기둥 6개: 가운데 줄기 + 위로 벌어진 가지 2쌍 + 끝 육각 결정
  const shaft = new THREE.BoxGeometry(0.015, 1, 0.009), twig = new THREE.BoxGeometry(0.009, 1, 0.007);
  const tipG = new THREE.OctahedronGeometry(0.014, 0);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI * 2;
    const h = i === 0 ? 0.1 : 0.078;
    const sg = g(tmp, Math.sin(a) * R, 0.036, Math.cos(a) * R, a);
    put(shaft, CROWN_ICE, 0, h * 0.5, 0, sg).scale.y = h;
    for (const [hy, len] of [[0.4, 0.5], [0.66, 0.36]]) for (const d of [-1, 1]) {
      const L = h * len, ang = d * 0.95; // 60°쯤 위로 벌어짐
      const tw = put(twig, CROWN_FROST, -Math.sin(ang) * L * 0.5, h * hy + Math.cos(ang) * L * 0.5, 0, sg, 0, 0, ang);
      tw.scale.y = L;
    }
    put(tipG, CROWN_FROST, 0, h + 0.004, 0, sg).scale.set(0.8, 1.3, 0.5);
  }
  // 정면 큰 눈결정: 육각판 + 팔 6개(끝 가지)
  const emb = g(tmp, 0, 0.045, -(R + 0.012));
  put(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 6), CROWN_ICE, 0, 0, 0, emb, Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const an = (i * Math.PI) / 3, arm = g(emb, 0, 0, -0.004);
    arm.rotation.z = an;
    put(twig, CROWN_FROST, 0, 0.022, 0, arm).scale.set(1.3, 0.044, 1.6);
    for (const d of [-1, 1]) put(twig, CROWN_FROST, d * 0.006, 0.034, 0, arm, 0, 0, -d * 0.9).scale.set(1, 0.016, 1.4);
  }
  tmp.updateMatrixWorld(true);
  tmp.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const n of Object.keys(geo.attributes)) if (n !== 'position' && n !== 'normal') geo.deleteAttribute(n);
    geo = geo.index ? geo.toNonIndexed() : geo;
    const c = o.userData.col, arr = new Float32Array(geo.attributes.position.count * 3);
    for (let k = 0; k < arr.length; k += 3) { arr[k] = c.r; arr[k + 1] = c.g; arr[k + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    parts.push(geo);
  });
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose()); shaft.dispose(); twig.dispose(); tipG.dispose();
  return merged;
}
// 얼음 재질: 가장자리 빛(보는 각도) — onBeforeCompile로 퐁 재질에 한 줄
function crownIceMat(U) {
  const m = phong('#ffffff', { vertexColors: true, shininess: 140, specular: '#ffffff', emissive: '#2d6c94', emissiveIntensity: 0.3, flatShading: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = U.uT; sh.uniforms.uMove = U.uMove;
    sh.fragmentShader = 'uniform float uT;\nuniform float uMove;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
        float sh = 0.85 + 0.25 * sin(uT * 2.2 + vViewPosition.x * 30.0) * uMove;
        totalEmissiveRadiance += vec3(0.42, 0.82, 1.0) * fr * 1.3 * sh; }`);
  };
  m.customProgramCacheKey = () => 'xmas-crown-ice';
  return m;
}
const CROWN_VS = `
attribute float aK; attribute float aI; attribute vec3 aP;
uniform float uT, uB, uBN, uBy, uBl, uMove;
varying vec2 vUv; varying float vA; varying vec3 vC; varying float vS; varying float vN;
float h(float n) { return fract(sin(n) * 43758.5453); }
float fade(float k) { return k < 0.15 ? k / 0.15 : 1.0 - (k - 0.15) / 0.85; }
void main() {
  vec3 p = aP; float size = 0.05, a = 0.0, rot = 0.0, shape = 1.0; vec3 col = vec3(1.0);
  if (aK < 0.5) { // 얼음 빛무리
    shape = 0.0; size = 0.44; col = vec3(0.61, 0.89, 1.0); a = 0.3 + 0.09 * sin(uT * 2.2) * uMove;
  } else if (aK < 1.5) { // 꼭대기 반짝 6
    float k = max(0.0, sin(uT * 3.4 + aI * 1.4)); a = mix(0.45, pow(k, 5.0), uMove); size = 0.052; rot = uT * 1.2 * uMove + aI;
  } else if (aK < 2.5) { // 떠오르는 반짝: 6개를 0.28초 간격으로 돌려 씀 (한 바퀴 1.68초)
    float P = 1.68, tt = uT + aI * 0.28, n = floor(tt / P), age = mod(tt, P), s = n * 7.13 + aI * 3.7;
    float life = 0.7 + 0.4 * h(s + 1.0), k = age / life;
    p = vec3(h(s + 2.0) * 0.28 - 0.14, 0.14 + 0.1 * h(s + 3.0), h(s + 4.0) * 0.28 - 0.14) + vec3(h(s + 5.0) * 0.08 - 0.04, 0.04 + 0.08 * h(s + 6.0), h(s + 7.0) * 0.08 - 0.04) * age;
    size = (0.025 + 0.02 * h(s + 8.0)) * (1.0 - 0.6 * k); a = (k < 1.0 ? fade(k) : 0.0) * uMove; col = vec3(0.85, 0.96, 1.0); rot = aI;
  } else if (aK < 3.5) { // 터지는 반짝 (퍼펙트 12 · 득점·스매시 6)
    float age = uT - uB, s = aI * 5.31 + floor(uB * 10.0), life = 0.6 + 0.45 * h(s + 1.0), k = age / life;
    p = vec3(h(s + 2.0) * 0.24 - 0.12, uBy, h(s + 3.0) * 0.24 - 0.12) + vec3(h(s + 4.0) * 0.36 - 0.18, 0.25 + 0.3 * h(s + 5.0), h(s + 6.0) * 0.36 - 0.18) * age;
    size = (0.04 + 0.04 * h(s + 7.0)) * (1.0 - 0.5 * k); a = (age >= 0.0 && k < 1.0 && aI < uBN) ? fade(k) : 0.0;
    col = mod(aI, 2.0) > 0.5 ? vec3(0.61, 0.89, 1.0) : vec3(1.0); rot = age * 4.0 + aI;
  } else if (aK < 4.5) { // B: 머리 위 눈송이 3개 궤도
    float an = aI * 2.0944 + uT * 0.6 * uMove; shape = 2.0;
    p = vec3(cos(an) * 0.2, 0.31 + 0.025 * sin(uT * 1.5 * uMove + aI * 2.0), sin(an) * 0.2); size = 0.07; a = 0.8; rot = uT * 0.8 * uMove + aI; col = vec3(0.7, 0.9, 1.0);
  } else { // B: 득점·스매시 때 머리 위 얼음꽃이 활짝 → 반짝 부서짐(터지는 반짝)
    float age = uT - uBl, k = age / 0.75; shape = 2.0; p = vec3(0.0, 0.4, 0.0);
    size = 0.36 * smoothstep(0.0, 0.3, age) * (1.0 + 0.15 * k); a = (age >= 0.0 && k < 1.0) ? (k < 0.6 ? 1.0 : 1.0 - (k - 0.6) / 0.4) : 0.0; rot = age * 1.5; col = vec3(0.6, 0.86, 1.0);
  }
  vUv = position.xy * 2.0; vA = a; vC = col; vS = shape; vN = shape > 1.5 ? 0.75 : 0.0; // 눈송이는 반쯤 덮어 칠함(밝은 곳에서도 보이게), 빛은 더하기
  if (a <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float c = cos(rot), sn = sin(rot);
  mv.xy += mat2(c, sn, -sn, c) * position.xy * size * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * mv;
}`;
const CROWN_FS = `
uniform float uOp; varying vec2 vUv; varying float vA; varying vec3 vC; varying float vS; varying float vN;
void main() {
  float r = length(vUv), f;
  if (vS < 0.5) f = exp(-r * r * 4.5) * (1.0 - smoothstep(0.8, 1.0, r));
  else if (vS < 1.5) { // 네 갈래 반짝
    vec2 q = abs(vUv);
    f = exp(-r * r * 40.0) + max(0.0, 1.0 - q.x * 12.0) * max(0.0, 1.0 - q.y) + max(0.0, 1.0 - q.y * 12.0) * max(0.0, 1.0 - q.x);
    f *= 1.0 - smoothstep(0.85, 1.0, r);
  } else { // 6갈래 눈송이
    float an = mod(atan(vUv.y, vUv.x) + 0.5236, 1.0472) - 0.5236;
    vec2 d = vec2(cos(an), abs(sin(an))) * r;
    float arm = (1.0 - smoothstep(0.035, 0.06, d.y)) * (1.0 - smoothstep(0.82, 0.9, d.x));
    float br = 0.0;
    for (int i = 0; i < 2; i++) {
      float b = i == 0 ? 0.42 : 0.64, L = i == 0 ? 0.3 : 0.2;
      vec2 e = vec2(d.x - b, d.y); float al = dot(e, vec2(0.5, 0.866));
      br = max(br, (1.0 - smoothstep(0.035, 0.06, abs(e.x * 0.866 - e.y * 0.5))) * step(0.0, al) * (1.0 - smoothstep(L - 0.03, L, al)));
    }
    f = max(max(arm, br), 1.0 - smoothstep(0.12, 0.15, r)) * 0.95 + exp(-r * r * 5.0) * 0.2;
  }
  float A = clamp(f, 0.0, 1.0) * vA * uOp;
  gl_FragColor = vec4(vC * A, A * vN);
}`;
function crownCommon(g, orbit) {
  const cr = grp(g, 0, 0.105, 0.008);
  cr.rotation.x = 0.16;
  const R = 0.122;
  const U = { uT: { value: 0 }, uB: { value: -99 }, uBN: { value: 0 }, uBy: { value: 0.2 }, uBl: { value: -99 }, uMove: { value: 1 } };
  mesh(crownSolid(R), crownIceMat(U), 0, 0, 0, cr);
  // 반짝이 판: [종류, 번호, 자리]
  const tips = [];
  for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI * 2, h = i === 0 ? 0.1 : 0.078; tips.push([Math.sin(a) * R, 0.036 + h + 0.012, Math.cos(a) * R]); }
  const list = [[0, 0, [0, 0.075, 0]], ...tips.map((p, i) => [1, i, p]), ...[0, 1, 2, 3, 4, 5].map((i) => [2, i, [0, 0, 0]]), ...Array.from({ length: 12 }, (_, i) => [3, i, [0, 0, 0]])];
  if (orbit) list.push([4, 0, [0, 0, 0]], [4, 1, [0, 0, 0]], [4, 2, [0, 0, 0]], [5, 0, [0, 0, 0]]);
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(list.map((l) => l[0])), 1));
  geo.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(list.map((l) => l[1])), 1));
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[2])), 3));
  geo.instanceCount = list.length;
  const mat = new THREE.ShaderMaterial({ vertexShader: CROWN_VS, fragmentShader: CROWN_FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...U, uOp: { get value() { return mat.opacity; } } } });
  const sp = new THREE.Mesh(geo, mat);
  sp.frustumCulled = false; sp.renderOrder = 6; sp.userData.fx = true; // 몸이 반투명이면 같이 흐리게 (scene.js setHat)
  cr.add(sp);
  let T = 0;
  return {
    update(t) { T = t; U.uT.value = t; U.uMove.value = lite.step >= 1 ? 0 : 1; },
    react(kind) {
      if (kind !== 'perfect' && kind !== 'score' && kind !== 'smash') return;
      U.uBN.value = kind === 'perfect' ? 12 : 6;
      if (orbit && kind !== 'perfect') { U.uBl.value = T; U.uB.value = T + 0.45; U.uBy.value = 0.38; U.uBN.value = 12; } // 얼음꽃이 피었다가 0.45초에 부서짐
      else { U.uB.value = T; U.uBy.value = 0.2; }
    },
  };
}
BUILD.xmas_crown_a = (g) => crownCommon(g, false);
BUILD.xmas_crown_b = (g) => crownCommon(g, true);

// 01-06 ⭐ 별 모자 (고급, 12/13 사용자: 인간 트리를 머리·몸으로 나눔 — 몸 = 🎄 인간 트리, 같이 입으면 세트)
// 참고 사진: 노란 봉제 별 탈 — 얼굴이 별 가운데 동그란 구멍으로 보이고, 뒤통수는 노란 두건이 감쌈 + 턱 밑 찍찍이 끈
BUILD.xmas_star = (g, char) => {
  const plush = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#ffd83a'; c.fillRect(0, 0, w, h);
    const r = rng(33);
    for (let i = 0; i < 2600; i++) { // 보송한 털 결
      const x = r() * w, y = r() * h;
      c.strokeStyle = r() < 0.6 ? 'rgba(255,245,170,0.4)' : 'rgba(220,160,0,0.16)';
      c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 4, y + 2 + r() * 3); c.stroke();
    }
  });
  plush.wrapS = plush.wrapT = THREE.RepeatWrapping; plush.repeat.set(4, 4);
  const fab = lam('#ffffff', { map: plush });
  const st = grp(g, 0, 0.02, -0.045); // 얼굴을 감싸는 두건처럼 앞으로 · 통통 튈 때 같이 움직이는 별 전체
  // 끝이 둥근 통통한 별 (위 꼭짓점 하나) + 얼굴 구멍
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, R = i % 2 ? 0.207 : 0.32;
    pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R - (i % 2 ? 0 : 0.012 * Math.abs(Math.cos(a))), 0));
  }
  const outline = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.35).getPoints(160);
  const shp = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, p.y)));
  const hole = new THREE.Path(); hole.absarc(0, -0.022, 0.182, 0, Math.PI * 2, true);
  shp.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 5, curveSegments: 40 });
  geo.translate(0, 0, -0.035);
  geo.computeVertexNormals();
  mesh(geo, fab, 0, 0, 0, st);
  // 뒤통수 두건 (머리 뒤쪽 반구)
  const hood = mesh(new THREE.SphereGeometry(0.172, 32, 16, 0, Math.PI), fab, 0, -0.022, 0.045, st);
  hood.scale.set(1, 1.02, 1.05);
  // 턱 밑 찍찍이 끈
  const strap = mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 24, Math.PI * 0.62), fab, 0, -0.03, 0.01, st);
  strap.rotation.set(0.25, 0, Math.PI + Math.PI * 0.19);
  strap.scale.set(1, 1, 0.7);

  let hop = 0, hopV = 0, wob = 0;
  return {
    update(t, dt) {
      const h = sinceSwing(char);
      if (h < dt * 1.5) { hopV += 2.2; wob = 1; }
      hopV += (-hop * 110 - hopV * 9) * dt;
      hop += hopV * dt;
      wob = Math.max(0, wob - dt * 2);
      st.scale.set(1 - hop * 0.08, 1 + hop * 0.12, 1);
      st.rotation.z = Math.sin(t * 1.9) * 0.03 + Math.sin(t * 16) * wob * 0.07; // 평소 살랑 + 칠 때 흔들
    },
    react(kind) { if (kind === 'perfect' || kind === 'score') { hopV += 2.6; wob = 1; } },
  };
};

export const HATS = [
  ['band', '빨간 헤어밴드', 'common'],
  ['cap', '야구 모자', 'common'],
  ['beanie', '털 비니', 'common'],
  ['sprout', '새싹', 'common'],
  ['cat', '고양이 귀', 'common'],
  ['party', '파티 고깔', 'common'],
  ['towel', '수건 양머리', 'common'],
  ['ribbon', '리본 머리띠', 'common'],
  ['bunny', '토끼 귀', 'rare'],
  ['chef', '요리사 모자', 'rare'],
  ['bowl', '바가지 머리', 'rare'],
  ['gat', '갓', 'rare'],
  ['hardhat', '안전모', 'rare'],
  ['frog', '개구리 모자', 'rare'],
  ['straw', '밀짚모자', 'rare'],
  ['tangerine', '머리 위 귤', 'rare'],
  ['headset', '게이밍 헤드셋', 'rare'],
  ['pass', '합격 머리띠', 'rare'],
  ['hiking', '등산 모자', 'rare'],
  ['scarf', '꽃무늬 두건', 'rare'],
  ['nightcap', '나이트캡', 'rare'],
  ['helm', '기사 투구', 'rare'],
  ['crown', '왕관', 'legend'],
  ['halo', '천사 고리', 'legend'],
  ['cloud', '작은 구름', 'legend'],
  ['flame', '불꽃 머리', 'legend'],
  ['bear', '곰 인형 머리', 'legend'],
  // 🎄 크리스마스 한정 5종
  ['xmas_santa', '산타 모자', 'common', 'xmas'],
  ['xmas_muff', '털 귀마개', 'common', 'xmas'],
  ['xmas_antler', '루돌프 뿔 머리띠', 'rare', 'xmas'],
  ['xmas_treecone', '트리 고깔', 'rare', 'xmas'],
  ['xmas_crown', '눈송이 왕관', 'legend', 'xmas'],
  ['xmas_star', '별 모자', 'rare', 'xmas'],
].map(([id, name, grade, pool]) => ({ id, name, grade, ...(pool ? { pool } : {}) }));

// 얼굴 아이템을 가리는 머리 (투구·가면)
const HIDE_FACE = new Set(['helm', 'bear']); // 🦸 영웅 가면은 12/12 악세사리 칸으로 (accs.js, 모양은 여기 BUILD.mask)

// 머리 만들기: { group, update(t, dt) | null, react(kind, n) | null, hideFace }
export const buildMask = (g) => BUILD.mask(g); // 🦸 영웅 가면 (accs.js)
export function makeHat(id, char) {
  if (!BUILD[id]) return null;
  const group = new THREE.Group();
  const r = BUILD[id](group, char) || null;
  const update = typeof r === 'function' ? r : r?.update || null;
  return { group, update, react: r?.react || null, hideFace: HIDE_FACE.has(id) };
}

/* ═════════════ 🐋 대어잡이 횟집 사장님(CPU) 전용 — 상점 목록(HATS)엔 없음 (bigfish.md 2d) ═════════════ */
// A: 꼬아 묶은 하치마키(흰·남색 꽈배기) + 앞 옆 매듭
BUILD.boss_hachi = (g) => {
  const b = grp(g); b.rotation.x = 0.4;
  const tex = canvasTex(512, 64, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#24305a';
    for (let x = -64; x < w + 64; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x + 48, h); c.lineTo(x + 32, h); c.fill(); }
  });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(6, 1);
  const y = 0.045, r = Math.sqrt(HR * HR - y * y) + 0.012;
  const ring = mesh(new THREE.TorusGeometry(r, 0.017, 10, 64), lam('#ffffff', { map: tex }), 0, y, 0, b);
  ring.rotation.x = Math.PI / 2;
  // 매듭 (앞에서 오른쪽으로 비껴) + 위로 뻗은 끝 두 가닥
  const a = -Math.PI / 2 + 0.75, kx = Math.cos(a) * r, kz = Math.sin(a) * r;
  const cloth = lam('#ffffff', { map: tex });
  mesh(new THREE.SphereGeometry(0.026, 12, 10), cloth, kx, y, kz, b).scale.set(1.1, 0.9, 0.9);
  for (const d of [-1, 1]) {
    const tail = mesh(new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), cloth, kx + d * 0.022, y + 0.04, kz - 0.005, b);
    tail.rotation.z = -d * 0.7;
  }
};
// B: 흰 수건 머리띠(파란 줄) — 앞에서 묶어 끝이 토끼 귀처럼 쫑긋
BUILD.boss_towel = (g) => {
  const b = grp(g); b.rotation.x = 0.4;
  const tex = canvasTex(1024, 64, (c, w, h) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    grain(c, w, h, 2500, 0.1, 5);
    c.fillStyle = '#3d7fd6'; c.fillRect(0, 6, w, 5); c.fillRect(0, h - 11, w, 5);
  });
  mesh(bandGeo(0.012, 0.08, 0.009), lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0, 0, b);
  const y = 0.05, r = Math.sqrt(HR * HR - y * y) + 0.014;
  const cloth = lam('#fbfaf6');
  mesh(new THREE.SphereGeometry(0.024, 12, 10), cloth, 0, y + 0.01, -r, b).scale.set(1.2, 0.9, 0.8);
  for (const d of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.03, 12, 10), cloth, d * 0.035, y + 0.055, -r + 0.004, b);
    ear.scale.set(0.55, 1.25, 0.35); ear.rotation.z = -d * 0.55;
  }
};
// C: 남색 두건(흰 물결 무늬) — 뒤에서 묶고 끝 두 가닥
BUILD.boss_bandana = (g) => {
  const b = grp(g); b.rotation.x = 0.42;
  const tex = canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#24305a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 5;
    for (let y = 30; y < h; y += 56) for (let x = 0; x < w; x += 64) { c.beginPath(); c.arc(x + 32, y, 22, Math.PI, 0); c.stroke(); }
  });
  const cover = mesh(capGeo(0.174, Math.PI * 0.46), lam('#ffffff', { map: tex }), 0, 0, 0.004, b);
  cover.scale.set(1.02, 0.98, 1.02);
  const cloth = lam('#24305a', { side: THREE.DoubleSide });
  const ky = 0.02, kz = Math.sqrt(HR * HR - ky * ky) + 0.014;
  mesh(new THREE.SphereGeometry(0.022, 12, 10), cloth, 0, ky, kz, b).scale.set(1.2, 0.9, 0.8);
  const tails = [];
  for (const d of [-1, 1]) {
    const tail = grp(b, d * 0.01, ky, kz + 0.004);
    const geo = new THREE.PlaneGeometry(0.04, 0.13, 1, 6); geo.translate(0, -0.065, 0);
    mesh(geo, cloth, 0, 0, 0, tail);
    tail.rotation.set(0.3, 0, d * 0.35);
    tails.push(tail);
  }
  return (t) => { tails.forEach((tl, i) => { tl.rotation.x = 0.35 + Math.sin(t * 4 + i) * 0.1; }); };
};

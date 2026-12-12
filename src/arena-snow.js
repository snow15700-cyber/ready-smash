// 눈 오는 밤 (전설): 낮은 폴리곤 눈 마을의 크리스마스 밤.
// 12/12 전면 재디자인 시안 — 주소 ?bg=snow&sv=1|2|3 으로 바꿔 보고 사용자가 고름 (기본 1)
//   1 = 🏘️ 마을 큰길: 젖은 돌길(가로등 빛이 비침) 위 탁구대, 왼쪽 울타리 공원·오른쪽 상점 거리, 길 끝에 큰 트리
//   2 = ⛸️ 얼어붙은 호수: 어두운 얼음 위 탁구대, 호숫가 전구 나무·오두막, 하늘에 오로라·은하수
//   3 = 🎪 크리스마스 마켓: 돌 광장 양옆 나무 가게, 머리 위 전구 줄, 끝에 큰 트리와 회전목마
// 공통: 남색 밤하늘·초승달·별, 눈 덮인 둥근 나무(낮은 폴리곤) + 따뜻한 전구, 빅토리아풍 가로등, 펑펑 눈, 눈밭 반짝이
import * as THREE from 'three';
import { seeded, canvasTex, glowSprite, std, addBox, skyDome, makeDrift, dotTex, textTex } from './arena-kit.js';

const variant = () => {
  try { const v = +new URLSearchParams(location.search).get('sv'); return v >= 1 && v <= 3 ? v : 1; } catch { return 1; }
};

// 색 (시안마다)
const PAL = {
  1: { sky: [[0, '#5a4a8a'], [0.08, '#3a3f7a'], [0.3, '#1d2652'], [0.7, '#111a3c'], [1, '#0a1030']], fog: '#2a2f60', hemi: ['#b4c4f0', '#4a4a80', 1.45], warm: '#ffd27a' },
  2: { sky: [[0, '#2f5a7a'], [0.08, '#1f3a64'], [0.3, '#142650'], [0.7, '#0b1638'], [1, '#060c26']], fog: '#1c2c58', hemi: ['#a8c8f0', '#3a4a7a', 1.5], warm: '#ffd88a' },
  3: { sky: [[0, '#7a4a7a'], [0.08, '#4f3a74'], [0.3, '#2a2558'], [0.7, '#181a42'], [1, '#0e1032']], fog: '#3a2f62', hemi: ['#c8bce8', '#56406e', 1.45], warm: '#ffc870' },
};

// ---------- 재질 ----------
let SNOW = null;
const snowM = () => (SNOW ||= std(0xeef3fb, { flatShading: true, roughness: 0.95 }));
const flat = (c, o = {}) => std(c, { flatShading: true, ...o });

// 꼭짓점을 살짝 흔들어 낮은 폴리곤 덩어리처럼
function lumpy(geo, rnd, amt) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, key = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`, off = {};
  for (let i = 0; i < p.count; i++) {
    const k = key(p.getX(i), p.getY(i), p.getZ(i));
    const o = off[k] || (off[k] = [(rnd() - 0.5) * amt, (rnd() - 0.5) * amt, (rnd() - 0.5) * amt]);
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- 전구 (모든 전구를 Points 하나로: 반짝임은 색으로) ----------
function makeBulbs() {
  const pos = [], base = [], ph = [], wires = [];
  const api = {
    add(x, y, z, color, phase = Math.random() * 6.28) { pos.push(x, y, z); const c = new THREE.Color(color); base.push(c.r, c.g, c.b); ph.push(phase); },
    // a→b 사이를 처지게 이은 전구 줄
    line(a, b, sag, step, color, wire = true) {
      const L = a.distanceTo(b), n = Math.max(2, Math.round(L / step));
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const k = i / n, p = a.clone().lerp(b, k); p.y -= sag * 4 * k * (1 - k);
        if (i > 0 && i < n || !wire) api.add(p.x, p.y - 0.04, p.z, typeof color === 'function' ? color(i) : color, i * 0.7 + a.x);
        if (wire && prev) wires.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
      }
    },
    build(size = 0.2) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const col = new Float32Array(base);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // 심: 보통 섞기라 하얀 눈 위에서도 노랗게 보임 / 번짐: 더하기로 은은한 빛
      const core = new THREE.Points(geo, new THREE.PointsMaterial({ size: size * 0.9, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.05 }));
      const halo = new THREE.Points(geo, new THREE.PointsMaterial({ size: size * 2.6, map: dotTex(), vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
      const g = new THREE.Group();
      for (const pts of [halo, core]) { pts.userData.noFocus = true; pts.frustumCulled = false; g.add(pts); }
      if (wires.length) {
        const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
        g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1e2a })));
      }
      return {
        group: g,
        tick(t) {
          for (let i = 0; i < ph.length; i++) {
            const k = 0.62 + 0.38 * Math.sin(t * 2.1 + ph[i]);
            col[i * 3] = base[i * 3] * k; col[i * 3 + 1] = base[i * 3 + 1] * k; col[i * 3 + 2] = base[i * 3 + 2] * k;
          }
          geo.attributes.color.needsUpdate = true;
        },
      };
    },
  };
  return api;
}
const WARM = 0xffb840, MULTI = [0xff5a5a, 0xffd84a, 0x5ad2ff, 0x7dff8a, 0xff8ad8];

// ---------- 바닥에 비친 빛 (젖은 돌길·얼음) ----------
let REFL_TEX = null;
function floorGlow(root, x, z, color, w, l, op = 0.5, y = 0.045) {
  REFL_TEX ||= canvasTex(64, 128, (g) => {
    const gr = g.createRadialGradient(32, 64, 0, 32, 64, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(32, 64); g.scale(1, 2); g.translate(-32, -64); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); g.restore();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: REFL_TEX, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.userData.noFocus = true; m.renderOrder = 1;
  root.add(m);
  return m;
}

// ---------- 나무 ----------
// 눈 덮인 둥근 나무 (레퍼런스의 하얀 낮은 폴리곤 덩어리 나무) + 덩어리에 감긴 전구
function roundTree(rnd, bulbs, x, z, s = 1, lit = true) {
  const g = new THREE.Group();
  const bark = flat(0x5a3a2a);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.26 * s, 3 * s, 6), bark); trunk.position.y = 1.5 * s; g.add(trunk);
  const blobs = [];
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + rnd(), r = (0.9 + rnd() * 0.5) * s;
    const bx = Math.cos(a) * 0.9 * s * (i ? 1 : 0), bz = Math.sin(a) * 0.9 * s * (i ? 1 : 0), by = (3.4 + rnd() * 1.4 + (i ? 0 : 0.8)) * s;
    // 가지
    if (i) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.09 * s, 1.5 * s, 5), bark);
      br.position.set(bx * 0.5, by - 0.9 * s, bz * 0.5); br.lookAt(bx, by, bz); br.rotateX(Math.PI / 2); g.add(br);
    }
    const geo = lumpy(new THREE.IcosahedronGeometry(r, 1), rnd, r * 0.18);
    const col = new THREE.Color().setHSL(0.6, 0.18 + rnd() * 0.08, 0.86 + rnd() * 0.06);
    const b = new THREE.Mesh(geo, flat(col, { roughness: 0.95 })); b.position.set(bx, by, bz); b.castShadow = true; g.add(b);
    blobs.push([bx, by, bz, r]);
  }
  g.position.set(x, 0, z); g.rotation.y = rnd() * 6.28;
  if (lit) {
    g.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    for (const [bx, by, bz, r] of blobs) {
      // 덩어리를 비스듬히 두르는 전구 고리 2줄
      for (let ring = 0; ring < 2; ring++) {
        const tilt = (rnd() - 0.5) * 0.9, yo = (ring ? -0.25 : 0.2) * r, rr = r * (ring ? 1.08 : 1.05);
        const m = Math.round(rr * 9);
        for (let j = 0; j < m; j++) {
          const a = (j / m) * 6.28;
          v.set(bx + Math.cos(a) * rr, by + yo + Math.sin(a) * tilt * r * 0.6 - Math.abs(Math.sin(a * 2)) * 0.12 * r, bz + Math.sin(a) * rr);
          g.localToWorld(v);
          bulbs.add(v.x, v.y, v.z, WARM);
        }
      }
    }
  }
  return g;
}

// 소나무 겉면까지의 반지름 (높이 y에서) — 전구가 나무 속에 묻히지 않게
function pineR(y, s) {
  let best = 0.15 * s;
  for (let k = 0; k < 5; k++) {
    const r = (1.75 - k * 0.3) * s, h = 1.35 * s, yc = (1.3 + k * 0.82) * s, f = 0.5 - (y - yc) / h;
    if (f >= 0 && f <= 1) best = Math.max(best, r * f);
  }
  return best + 0.06 * s;
}

// 눈 덮인 소나무 (레퍼런스: 하얀 층 아래로 초록 테두리) + 나선 전구
function pineTree(rnd, bulbs, x, z, s = 1, lit = 0, colors = [WARM]) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 1.2 * s, 6), flat(0x5a3a2a)); trunk.position.y = 0.6 * s; g.add(trunk);
  const green = flat(0x245a3e);
  const tiers = 5;
  for (let k = 0; k < tiers; k++) {
    const r = (1.75 - k * 0.3) * s, h = 1.35 * s, y = (1.3 + k * 0.82) * s;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), green); c.position.y = y; c.rotation.y = k; c.castShadow = true; g.add(c);
    const sn = new THREE.Mesh(lumpy(new THREE.ConeGeometry(r * 0.93, h * 0.82, 7), rnd, 0.05 * s), snowM()); sn.position.y = y + h * 0.16; sn.rotation.y = k; g.add(sn);
  }
  g.position.set(x, 0, z);
  if (lit) {
    const N = Math.round(lit * s);
    for (let i = 0; i < N; i++) {
      const k = i / N, y = (0.9 + k * 4.2) * s, r = pineR(y, s), a = i * 0.55 * (12 / Math.max(6, lit));
      bulbs.add(x + Math.cos(a) * r, y - Math.abs(Math.sin(a * 1.5)) * 0.15 * s, z + Math.sin(a) * r, colors[i % colors.length], i * 0.8);
    }
  }
  return g;
}

// ---------- 빅토리아풍 가로등 ----------
function lampPost(root, x, z, h = 3.6, light = false) {
  const g = new THREE.Group(), iron = std(0x1c2230, { metalness: 0.6, roughness: 0.45 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 8), iron); base.position.y = 0.25; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, h, 8), iron); pole.position.y = h / 2; g.add(pole);
  for (const y of [0.6, h - 0.25]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 12), iron); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
  // 장식 받침 (작은 팔 4개)
  for (let i = 0; i < 4; i++) { const arm = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 4, 10, Math.PI), iron); arm.position.set(Math.cos(i * 1.57) * 0.12, h - 0.15, Math.sin(i * 1.57) * 0.12); arm.rotation.y = -i * 1.57; arm.rotation.z = Math.PI / 2; g.add(arm); }
  // 등불: 위가 넓은 유리 상자
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.5, 4), std(0xfff0c0, { emissive: 0xffc25a, emissiveIntensity: 1.6 })); glass.rotation.y = Math.PI / 4; glass.position.y = h + 0.3; g.add(glass);
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.52, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0x1c2230, wireframe: true })); frame.rotation.y = Math.PI / 4; frame.position.y = h + 0.3; g.add(frame);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.32, 4), iron); roof.rotation.y = Math.PI / 4; roof.position.y = h + 0.71; g.add(roof);
  const sn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.16, 4), snowM()); sn.rotation.y = Math.PI / 4; sn.position.y = h + 0.8; g.add(sn);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), iron); fin.position.y = h + 0.92; g.add(fin);
  const gl = glowSprite(0xffcf7a, 2.8, 0.85); gl.position.y = h + 0.3; g.add(gl);
  if (light) { const pl = new THREE.PointLight(0xffc27a, 10, 13, 1.5); pl.position.y = h + 0.2; g.add(pl); }
  g.position.set(x, 0, z); root.add(g);
  return new THREE.Vector3(x, h + 0.3, z);
}

// ---------- 집 · 가게 ----------
const stripeTex = (a, b) => canvasTex(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 64); } g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 54, 128, 10); });
let AWN = null;
function wreath(g, x, y, z, s = 1) {
  const w = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.1 * s, 6, 14), flat(0x2a6a3a)); w.position.set(x, y, z); g.add(w);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 6, 4), std(0xd83a3a)); bow.position.set(x, y - 0.26 * s, z + 0.06); g.add(bow);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; const b = new THREE.Mesh(new THREE.SphereGeometry(0.035 * s, 5, 4), std(0xd83a3a)); b.position.set(x + Math.cos(a) * 0.28 * s, y + Math.sin(a) * 0.28 * s, z + 0.09); g.add(b); }
}

// 상점 거리 집: 앞(+z)이 길 쪽. 1층 큰 진열창 + 줄무늬 차양 + 화환 + 지붕선 전구
function shopHouse(rnd, bulbs, w, h, d, { awning = true, shop = true } = {}) {
  const g = new THREE.Group();
  const cols = [0xa8584a, 0x8a5a48, 0xc9a07a, 0x7a8fae, 0x9a6a5a, 0xd6c2a0, 0x6a7a96];
  const wallM = flat(cols[Math.floor(rnd() * cols.length)]);
  addBox(g, w, h, d, wallM, 0, h / 2, 0);
  const trim = flat(0xf2ead8);
  addBox(g, w + 0.1, 0.18, d + 0.1, trim, 0, h, 0);
  // 지붕 (박공 또는 망사르)
  const roofH = Math.min(2.4, w * 0.4);
  const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.3, 0); sh.lineTo(0, roofH); sh.lineTo(d / 2 + 0.3, 0); sh.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: w + 0.4, bevelEnabled: false }), flat(0x4a3a40));
  roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 0.2, h + 0.08, 0); g.add(roof);
  const sroof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: w + 0.5, bevelEnabled: false }), snowM());
  sroof.rotation.y = Math.PI / 2; sroof.scale.set(1, 0.9, 1.02); sroof.position.set(-w / 2 - 0.25, h + 0.32, 0); g.add(sroof);
  // 지붕창 (앞)
  if (w > 5) {
    const dx = (rnd() - 0.5) * w * 0.3;
    addBox(g, 1.1, 1.0, 1.0, wallM, dx, h + 0.6, d / 2 - 0.35);
    addBox(g, 0.6, 0.6, 0.05, std(0xffd27a, { emissive: 0xffb84a, emissiveIntensity: 1.2 }), dx, h + 0.6, d / 2 + 0.17);
    const dr = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.6, 4), snowM()); dr.rotation.y = Math.PI / 4; dr.position.set(dx, h + 1.4, d / 2 - 0.35); g.add(dr);
  }
  // 굴뚝
  const cx = w * (rnd() < 0.5 ? -0.3 : 0.3);
  addBox(g, 0.55, 1.6, 0.55, flat(0x7a4a3a), cx, h + roofH * 0.6, -d * 0.15);
  addBox(g, 0.68, 0.16, 0.68, snowM(), cx, h + roofH * 0.6 + 0.85, -d * 0.15);
  g.userData.chimney = new THREE.Vector3(cx, h + roofH * 0.6 + 1.0, -d * 0.15);
  // 창문
  const winM = std(0xffd88a, { emissive: 0xffb04a, emissiveIntensity: 1.25 });
  const dark = std(0x2a3550, { emissive: 0x1a2440, emissiveIntensity: 0.4 });
  const nW = Math.max(2, Math.floor(w / 1.7)), fz = d / 2 + 0.03;
  for (let fl = 1; fl < Math.floor((h - 0.6) / 2.2) + (shop ? 0 : 1); fl++) {
    for (let i = 0; i < nW; i++) {
      const x = -w / 2 + (w / nW) * (i + 0.5), y = (shop ? 1.1 : 0) + fl * 2.2 - (shop ? 0 : 1.1);
      addBox(g, 0.8, 1.15, 0.06, rnd() < 0.72 ? winM : dark, x, y, fz);
      addBox(g, 0.95, 0.1, 0.12, trim, x, y + 0.62, fz);
      addBox(g, 1.0, 0.1, 0.22, snowM(), x, y - 0.62, fz + 0.06);
      addBox(g, 0.05, 1.15, 0.08, trim, x, y, fz + 0.01);
    }
  }
  if (shop) {
    // 1층 진열창 + 문
    addBox(g, w - 0.4, 2.3, 0.12, flat(0x3a2a24), 0, 1.25, fz);
    const sw = w - 2.2;
    addBox(g, sw, 1.5, 0.06, winM, 0.5, 1.3, fz + 0.06);
    for (let i = 1; i < 3; i++) addBox(g, 0.06, 1.5, 0.1, flat(0x3a2a24), 0.5 - sw / 2 + (sw / 3) * i, 1.3, fz + 0.08);
    addBox(g, 0.9, 1.9, 0.08, flat(0x6a3424), -w / 2 + 0.8, 0.95, fz + 0.07);
    wreath(g, -w / 2 + 0.8, 1.55, fz + 0.14, 0.7);
    wreath(g, 0.5, 2.3, fz + 0.12, 0.8);
    if (awning) {
      AWN ||= [stripeTex('#c8323a', '#f4ece0'), stripeTex('#2f7a4a', '#f4ece0'), stripeTex('#7a2a4a', '#f2d8a0')];
      const tex = AWN[Math.floor(rnd() * AWN.length)].clone(); tex.needsUpdate = true; tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(w / 2.5, 1);
      const am = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide });
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, 1.3), am); aw.position.set(0, 2.75, fz + 0.55); aw.rotation.x = -0.95; g.add(aw);
      const val = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, 0.3), am); val.position.set(0, 2.33, fz + 1.08); g.add(val);
      addBox(g, w - 0.3, 0.08, 1.0, snowM(), 0, 3.0, fz + 0.5).rotation.x = -0.95;
    }
    // 진열창 위 초록 장식 줄 + 전구
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, w - 0.6, 6), flat(0x2a6a3a)); gl.rotation.z = Math.PI / 2; gl.position.set(0, 3.25, fz + 0.12); g.add(gl);
  }
  g.userData.bulbs = (root) => {
    // 지붕선·진열창 위 전구 (집을 놓은 뒤 세계 좌표로)
    g.updateMatrixWorld(true);
    const a = new THREE.Vector3(-w / 2, h + 0.05, fz + 0.15), b = new THREE.Vector3(w / 2, h + 0.05, fz + 0.15);
    g.localToWorld(a); g.localToWorld(b); bulbs.line(a, b, 0.25, 0.32, WARM, false);
    if (shop) { const c = new THREE.Vector3(-w / 2 + 0.3, 3.32, fz + 0.2), e = new THREE.Vector3(w / 2 - 0.3, 3.32, fz + 0.2); g.localToWorld(c); g.localToWorld(e); bulbs.line(c, e, 0.12, 0.28, WARM, false); }
  };
  return g;
}

// 작은 오두막 (호숫가·멀리)
function cottage(rnd, w, d, h) {
  const g = new THREE.Group();
  const cols = [0xb5654a, 0x8f6a52, 0xd9c7a8, 0x6f8fae, 0xa86a5a];
  addBox(g, w, h, d, flat(cols[Math.floor(rnd() * cols.length)]), 0, h / 2, 0);
  const roofH = w * 0.5;
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.35, 0); sh.lineTo(0, roofH); sh.lineTo(w / 2 + 0.35, 0); sh.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d + 0.6, bevelEnabled: false }), snowM()); roof.position.set(0, h, -d / 2 - 0.3); g.add(roof);
  addBox(g, 0.5, 1.3, 0.5, flat(0x7a4a3a), w * 0.25, h + roofH * 0.65, -d * 0.2);
  g.userData.chimney = new THREE.Vector3(w * 0.25, h + roofH * 0.65 + 0.8, -d * 0.2);
  const winM = std(0xffd27a, { emissive: 0xffb84a, emissiveIntensity: 1.3 });
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) if (rnd() < 0.85) addBox(g, 0.7, 0.8, 0.06, winM, sx * w * 0.25, h * 0.5, sz * (d / 2 + 0.02));
  return g;
}

// ---------- 소품 ----------
function bench(root, x, z, ry) {
  const b = new THREE.Group(), wood = flat(0x8a5a32), iron = std(0x1c2230, { metalness: 0.5 });
  for (let i = 0; i < 3; i++) addBox(b, 1.6, 0.05, 0.11, wood, 0, 0.45, -0.13 + i * 0.13);
  for (let i = 0; i < 2; i++) addBox(b, 1.6, 0.1, 0.04, wood, 0, 0.66 + i * 0.16, -0.25);
  addBox(b, 1.5, 0.08, 0.36, snowM(), 0, 0.52, 0);
  for (const sx of [-0.7, 0.7]) { addBox(b, 0.06, 0.45, 0.34, iron, sx, 0.22, 0); addBox(b, 0.06, 0.5, 0.05, iron, sx, 0.7, -0.25); addBox(b, 0.06, 0.05, 0.32, iron, sx, 0.62, -0.05); }
  b.position.set(x, 0, z); b.rotation.y = ry; root.add(b);
}

// 돌기둥 + 쇠 울타리 + 기둥 사이 전구 (레퍼런스 왼쪽 앞)
function fenceRun(root, bulbs, pts) {
  const stone = flat(0x9aa0ae), iron = std(0x1c2230, { metalness: 0.5 });
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    addBox(root, 0.42, 1.25, 0.42, stone, x, 0.62, z);
    addBox(root, 0.52, 0.12, 0.52, stone, x, 1.3, z);
    const cap = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.3, 0), seeded(i), 0.06), snowM()); cap.position.set(x, 1.42, z); cap.scale.y = 0.55; root.add(cap);
    if (!i) continue;
    const [px, pz] = pts[i - 1], L = Math.hypot(x - px, z - pz), ry = -Math.atan2(z - pz, x - px);
    for (const y of [0.25, 0.95]) { const r = addBox(root, L, 0.05, 0.05, iron, (x + px) / 2, y, (z + pz) / 2); r.rotation.y = ry; }
    const n = Math.floor(L / 0.18);
    for (let k = 1; k < n; k++) {
      const t = k / n, bx = px + (x - px) * t, bz = pz + (z - pz) * t;
      addBox(root, 0.03, 0.82, 0.03, iron, bx, 0.6, bz);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 4), iron); tip.position.set(bx, 1.05, bz); root.add(tip);
    }
    // 눈 쌓인 덤불 (울타리 뒤)
    if (L > 1.5) { const bush = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.6, 1), seeded(i * 7), 0.15), snowM()); bush.position.set((x + px) / 2 + (z - pz) / L * -0.7, 0.35, (z + pz) / 2 + (x - px) / L * 0.7); bush.scale.set(1.3, 0.75, 1); root.add(bush); }
    bulbs.line(new THREE.Vector3(px, 1.32, pz), new THREE.Vector3(x, 1.32, z), 0.32, 0.22, WARM);
  }
}

function gift(root, rnd, x, z, s, c, rc) {
  const g = new THREE.Group();
  addBox(g, s, s * 0.8, s, std(c), 0, s * 0.4, 0);
  addBox(g, s * 1.02, s * 0.82, s * 0.16, std(rc), 0, s * 0.4, 0);
  addBox(g, s * 0.16, s * 0.82, s * 1.02, std(rc), 0, s * 0.4, 0);
  for (const sd of [-1, 1]) { const bow = new THREE.Mesh(new THREE.TorusGeometry(s * 0.12, s * 0.04, 5, 10), std(rc)); bow.position.set(sd * s * 0.1, s * 0.88, 0); bow.rotation.y = 1.57; bow.rotation.x = sd * 0.5; g.add(bow); }
  g.position.set(x, 0, z); g.rotation.y = rnd() * 1.5; root.add(g);
}

// 큰 크리스마스 트리 (색 전구 + 장식 공 + 꼭대기 별 + 선물)
function bigTree(root, rnd, bulbs, x, z, s) {
  root.add(pineTree(rnd, bulbs, x, z, s, 0));
  // 트리는 초록이 더 보이게: 위에 초록 층을 한 번 더
  const N = Math.round(46 * s);
  for (let i = 0; i < N; i++) {
    const k = i / N, y = (1.0 + k * 4.2) * s, r = pineR(y, s), a = i * 0.62;
    bulbs.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, MULTI[i % 5], i * 0.9);
  }
  const ornCols = [0xd83a3a, 0xf2c230, 0x3a6fd8, 0xd8d8e8];
  for (let i = 0; i < 18 * s; i++) { const k = rnd(), y = (1.2 + k * 3.6) * s, r = pineR(y, s) - 0.02 * s, a = rnd() * 6.28; const o = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 10, 8), std(ornCols[i % 4], { metalness: 0.6, roughness: 0.25 })); o.position.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r); root.add(o); }
  const starS = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.14 : 0.34, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? starS.lineTo(Math.cos(a) * r * s, Math.sin(a) * r * s) : starS.moveTo(Math.cos(a) * r * s, Math.sin(a) * r * s); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starS, { depth: 0.08 * s, bevelEnabled: false }), std(0xffd84a, { emissive: 0xffc21a, emissiveIntensity: 1.2 }));
  star.position.set(x, 5.75 * s, z); star.userData.dyn = true; root.add(star);
  const glow = glowSprite(0xffe08a, 2.4 * s, 0.9); glow.position.set(x, 5.8 * s, z); root.add(glow);
  const gc = [[0xd83a3a, 0xf2c230], [0x3a6fd8, 0xffffff], [0x2f9a49, 0xd83a3a], [0xf2c230, 0xd83a3a], [0xf4ece0, 0xc8323a]];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 1.6 * s * 0.75 + rnd() * 0.4; const c = gc[i % 5]; gift(root, rnd, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.35 + rnd() * 0.3, c[0], c[1]); }
  return { star, glow };
}

function snowman(root, x, z, ry) {
  const g = new THREE.Group(), sm = std(0xf8fbff, { roughness: 0.9, flatShading: true });
  [[0.72, 0.65], [0.52, 1.75], [0.38, 2.55]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), sm); b.position.y = y; b.castShadow = true; g.add(b); });
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(0x111111)); e.position.set(sd * 0.13, 2.66, 0.33); g.add(e); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.4, 8), std(0xff7a1a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.55, 0.52); g.add(nose);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(0x111111)); b.position.set(0, 1.55 + i * 0.25, 0.5 - i * 0.03); g.add(b); }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 8, 20), std(0xd83a3a)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 2.2; g.add(scarf);
  addBox(g, 0.16, 0.6, 0.06, std(0xd83a3a), 0.25, 1.9, 0.36);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 14), std(0x1b1b22)); hat.position.y = 3.08; g.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), std(0x1b1b22)); brim.position.y = 2.88; g.add(brim);
  for (const sd of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 5), std(0x5b3a2e)); arm.position.set(sd * 0.82, 2.0, 0); arm.rotation.z = sd * 1.0; g.add(arm); }
  g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
}

// 정자 (호숫가·마켓 끝): 팔각 지붕 + 기둥 + 처마 전구
function gazebo(root, bulbs, x, z, r = 2.4) {
  const g = new THREE.Group(), wood = flat(0xf0e6d4), red = flat(0x9a2a34);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.2, r + 0.3, 0.35, 8), flat(0x8a8f9c)); floor.position.y = 0.17; g.add(floor);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + 0.39; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), wood); p.position.set(Math.cos(a) * r, 1.65, Math.sin(a) * r); g.add(p); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(r + 0.6, 1.6, 8), red); roof.position.y = 3.75; roof.rotation.y = 0.39; g.add(roof);
  const sroof = new THREE.Mesh(lumpy(new THREE.ConeGeometry(r + 0.45, 1.3, 8), seeded(5), 0.08), snowM()); sroof.position.y = 3.98; sroof.rotation.y = 0.39; g.add(sroof);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.6, r + 0.6, 0.22, 8, 1, true), wood); rim.position.y = 2.95; rim.rotation.y = 0.39; g.add(rim);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), std(0xffd84a, { emissive: 0xffb02a, emissiveIntensity: 0.8 })); top.position.y = 4.7; g.add(top);
  g.position.set(x, 0, z); root.add(g);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * 6.28 + 0.39, a1 = ((i + 1) / 8) * 6.28 + 0.39, R = r + 0.6;
    bulbs.line(new THREE.Vector3(x + Math.cos(a0) * R, 2.85, z + Math.sin(a0) * R), new THREE.Vector3(x + Math.cos(a1) * R, 2.85, z + Math.sin(a1) * R), 0.22, 0.25, WARM, false);
  }
  const pl = new THREE.PointLight(0xffc27a, 4, 8, 1.6); pl.position.set(x, 2.4, z); root.add(pl);
}

// 마켓 나무 가게: 앞(+z)이 손님 쪽
function stall(rnd, bulbs, w = 3.2) {
  const g = new THREE.Group(), wood = flat(0x8a5a36), dark = flat(0x5a3a24);
  addBox(g, w, 2.4, 2.0, wood, 0, 1.2, -0.2);
  addBox(g, w + 0.2, 1.0, 0.5, dark, 0, 0.5, 0.95);
  addBox(g, w + 0.3, 0.08, 0.6, flat(0xc8a070), 0, 1.03, 0.95);
  addBox(g, w - 0.4, 1.2, 0.06, std(0xffd88a, { emissive: 0xffb04a, emissiveIntensity: 1.1 }), 0, 1.75, 0.82);
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.4, 0); sh.lineTo(0, 1.1); sh.lineTo(w / 2 + 0.4, 0); sh.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false }), flat(rnd() < 0.5 ? 0x9a2a34 : 0x2a6a4a)); roof.position.set(0, 2.4, -1.4); g.add(roof);
  const sroof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 3.05, bevelEnabled: false }), snowM()); sroof.scale.set(0.98, 0.85, 1); sroof.position.set(0, 2.62, -1.42); g.add(sroof);
  // 물건 (색 상자·병·빵)
  const goods = [0xd83a3a, 0xf2c230, 0x3a6fd8, 0xf4ece0, 0x2f9a49, 0xc87a3a];
  for (let i = 0; i < 6; i++) addBox(g, 0.32, 0.22 + rnd() * 0.15, 0.3, std(goods[Math.floor(rnd() * 6)]), -w / 2 + 0.4 + i * (w - 0.8) / 5, 1.18, 0.95);
  wreath(g, 0, 2.95, 1.62, 0.8);
  g.userData.bulbs = () => {
    g.updateMatrixWorld(true);
    const a = new THREE.Vector3(-w / 2 - 0.35, 2.42, 1.62), b = new THREE.Vector3(0, 3.48, 1.62), c = new THREE.Vector3(w / 2 + 0.35, 2.42, 1.62);
    for (const v of [a, b, c]) g.localToWorld(v);
    bulbs.line(a, b, 0.06, 0.2, WARM, false); bulbs.line(b, c, 0.06, 0.2, WARM, false);
  };
  return g;
}

// ---------- 하늘 ----------
function moonTex() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(172, 104, 96, 0, 7); g.fill();
  });
}
function addSky(root, rnd, P, { stars = 1100, milky = false, moonAt = [60, 120, -200] } = {}) {
  root.add(skyDome(P.sky, 320));
  // 별: 크기 3가지 (작은 별 많이, 큰 별 조금) + 은하수 띠
  const make = (n, size, op, band) => {
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let az = rnd() * 6.28, el = 0.08 + Math.asin(rnd()) * 1.2;
      if (band) { az = rnd() * 6.28; el = 0.25 + Math.abs(Math.sin(az * 0.5 + 0.6)) * 0.9 + (rnd() - 0.5) * 0.22 * (1 + rnd()); }
      const r = 300;
      a.set([Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size, map: dotTex(), transparent: true, opacity: op, depthWrite: false, fog: false }));
    pts.userData.noFocus = true; root.add(pts);
    return pts;
  };
  make(stars, 1.3, 0.75); const mid = make(Math.round(stars * 0.25), 2.2, 0.9); const big = make(40, 3.6, 1);
  if (milky) { make(2600, 1.0, 0.45, true); make(700, 1.8, 0.35, true); }
  // 반짝 별 (✦ 모양 큰 별 몇 개)
  const sparkT = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 10); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(32, 0); g.lineTo(35, 29); g.lineTo(64, 32); g.lineTo(35, 35); g.lineTo(32, 64); g.lineTo(29, 35); g.lineTo(0, 32); g.lineTo(29, 29); g.closePath(); g.fill();
  });
  const sparks = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkT, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const az = rnd() * 6.28, el = 0.25 + rnd() * 0.9;
    s.position.set(Math.cos(az) * Math.cos(el) * 290, Math.sin(el) * 290, Math.sin(az) * Math.cos(el) * 290);
    s.userData = { ph: rnd() * 6.28, sz: 7 + rnd() * 6, noFocus: true }; root.add(s); sparks.push(s);
  }
  // 초승달 + 달무리
  const mp = new THREE.Vector3(...moonAt);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), transparent: true, fog: false, depthWrite: false })); moon.scale.set(30, 30, 1); moon.position.copy(mp); moon.userData.noFocus = true; root.add(moon);
  const mg = glowSprite(0xcfdcff, 120, 0.35); mg.material = mg.material.clone(); mg.material.fog = false; mg.position.copy(mp); root.add(mg);
  return (t) => {
    for (const s of sparks) s.scale.setScalar(s.userData.sz * (0.55 + 0.45 * Math.sin(t * 1.6 + s.userData.ph)));
    mid.material.opacity = 0.78 + 0.12 * Math.sin(t * 1.3); big.material.opacity = 0.85 + 0.15 * Math.sin(t * 0.9 + 1);
  };
}

// 오로라: 하늘에 걸린 빛 커튼 (꼭짓점이 천천히 일렁임)
function aurora(root, rnd) {
  const tex = canvasTex(8, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(80,255,170,0)'); gr.addColorStop(0.12, 'rgba(90,255,180,0.9)'); gr.addColorStop(0.45, 'rgba(70,220,200,0.45)'); gr.addColorStop(0.8, 'rgba(150,90,255,0.25)'); gr.addColorStop(1, 'rgba(150,90,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
  });
  const bands = [];
  for (const [cz, cx, len, y0, op] of [[-150, -20, 260, 45, 0.55], [-120, 40, 200, 60, 0.4], [150, 10, 240, 50, 0.45]]) {
    const geo = new THREE.PlaneGeometry(len, 70, 60, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(cx, y0, cz); m.userData.noFocus = true; root.add(m);
    bands.push({ m, base: Float32Array.from(geo.attributes.position.array), ph: rnd() * 6.28, op });
  }
  return (t, focus = 0) => {
    for (const b of bands) {
      const p = b.m.geometry.attributes.position, a = p.array;
      for (let i = 0; i < p.count; i++) { const x = b.base[i * 3]; a[i * 3 + 2] = Math.sin(x * 0.03 + t * 0.35 + b.ph) * 16 + Math.sin(x * 0.07 - t * 0.5) * 6; }
      p.needsUpdate = true;
      b.m.material.opacity = b.op * (0.75 + 0.25 * Math.sin(t * 0.4 + b.ph));
    }
  };
}

// ---------- 땅 ----------
// 낮은 폴리곤 눈밭: keep(x,z)가 0이면 평평 (길·광장), 1이면 울퉁불퉁
function snowGround(rnd, keep, size = 320, seg = 110) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = keep(x, z);
    const far = Math.min(1, Math.max(0, (Math.hypot(x, z) - 30) / 60));
    p.setY(i, k * (rnd() * 0.35 + far * (Math.sin(x * 0.05) * Math.cos(z * 0.04) + 1) * 3) - 0.02);
    if (k > 0) { p.setX(i, x + (rnd() - 0.5) * 1.2 * k); p.setZ(i, z + (rnd() - 0.5) * 1.2 * k); }
  }
  const g = geo.toNonIndexed(); g.computeVertexNormals();
  const col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color();
  for (let i = 0; i < col.length / 9; i++) { c.setHSL(0.6, 0.25, 0.86 + rnd() * 0.08); for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (i * 3 + v) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  m.receiveShadow = true;
  return m;
}

// 눈밭 반짝이 (작은 별빛이 깜빡)
function snowSparkles(root, rnd, n, inside) {
  const pos = [], ph = [];
  while (pos.length < n * 3) { const x = (rnd() - 0.5) * 60, z = (rnd() - 0.5) * 70; if (inside(x, z)) { pos.push(x, 0.12, z); ph.push(rnd() * 6.28); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const col = new Float32Array(n * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.userData.noFocus = true; root.add(pts);
  return (t) => { for (let i = 0; i < n; i++) { const k = Math.max(0, Math.sin(t * 2.5 + ph[i] * 3)) ** 6; col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k * 1.1; } geo.attributes.color.needsUpdate = true; };
}

// 젖은 돌길 무늬 (불규칙 돌판: 가까운 점 찾기로)
function flagTex(seed, { base = [70, 78, 104], spread = 14, gap = '#353c54' } = {}) {
  const r = seeded(seed), S = 256, N = 60, P = [];
  for (let i = 0; i < N; i++) P.push([r() * S, r() * S, r()]);
  return canvasTex(S, S, (g) => {
    const img = g.createImageData(S, S), d = img.data;
    const gc = new THREE.Color(gap);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let b1 = 1e9, b2 = 1e9, bi = 0;
      for (let i = 0; i < N; i++) {
        let dx = Math.abs(x - P[i][0]), dy = Math.abs(y - P[i][1]); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy);
        const dd = dx * dx + dy * dy; if (dd < b1) { b2 = b1; b1 = dd; bi = i; } else if (dd < b2) b2 = dd;
      }
      const edge = Math.sqrt(b2) - Math.sqrt(b1), o = (y * S + x) * 4;
      if (edge < 1.4) { d[o] = gc.r * 255; d[o + 1] = gc.g * 255; d[o + 2] = gc.b * 255; }
      else { const v = (P[bi][2] - 0.5) * spread + Math.min(0, edge - 6) * 1.5; d[o] = base[0] + v; d[o + 1] = base[1] + v; d[o + 2] = base[2] + v * 1.2; }
      d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // 살얼음·눈 조금
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(225,235,255,${0.08 + r() * 0.18})`; g.beginPath(); g.ellipse(r() * S, r() * S, 2 + r() * 6, 1 + r() * 3, r() * 3, 0, 7); g.fill(); }
  });
}

// 길 리본: 가운데 선 x = cx(z), 너비 w. 바깥쪽 경계석까지
function roadRibbon(root, cx, w, z0, z1, mat, step = 1) {
  const pos = [], uv = [], idx = [];
  let n = 0;
  for (let z = z0; z <= z1; z += step) {
    const x = cx(z), dx = (cx(z + 0.5) - cx(z - 0.5)), L = Math.hypot(dx, 1), nx = 1 / L, nz = -dx / L;
    pos.push(x - nx * w / 2, 0.012, z - nz * w / 2, x + nx * w / 2, 0.012, z + nz * w / 2);
    uv.push(0, z / 4, w / 4, z / 4);
    if (n) idx.push((n - 1) * 2, n * 2, (n - 1) * 2 + 1, (n - 1) * 2 + 1, n * 2, n * 2 + 1);
    n++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; root.add(m);
  // 경계석
  const curb = flat(0x8a90a0);
  for (let z = z0; z < z1; z += 1.2) {
    const x = cx(z), dx = cx(z + 0.6) - cx(z - 0.6), ry = Math.atan2(dx, 1.2), L = Math.hypot(dx, 1.2);
    for (const sd of [-1, 1]) { const c = addBox(root, 0.32, 0.16, L * 0.96, curb, x + sd * (w / 2 + 0.16) / Math.cos(ry), 0.08, z + 0.6); c.rotation.y = ry; }
  }
  return m;
}

// =====================================================================
export function buildSnow() {
  const V = variant(), P = PAL[V];
  const root = new THREE.Group();
  const rnd = seeded(41 + V);
  const bulbs = makeBulbs();
  const tickers = [];
  const chimneys = [];
  const addHouse = (h, x, z, ry) => {
    h.position.set(x, 0, z); h.rotation.y = ry; root.add(h);
    h.updateMatrixWorld(true);
    if (h.userData.chimney) chimneys.push(h.localToWorld(h.userData.chimney.clone()));
    h.userData.bulbs?.();
    return h;
  };
  let near = []; // 탁구대 가까운 진짜 빛 위치
  let crowd = [4.0, 4.9];
  let starFx = null;
  let clearAt = () => true; // 먼 숲 소나무를 놓아도 되는 곳

  tickers.push(addSky(root, rnd, P, V === 2 ? { stars: 1600, milky: true, moonAt: [-90, 110, -220] } : { moonAt: [70, 115, -210] }));

  if (V === 1) {
    // ===== 🏘️ 마을 큰길 =====
    const cx = (z) => (z < -10 ? (z + 10) ** 2 * 0.045 : z > 10 ? -((z - 10) ** 2) * 0.045 : 0);
    const W = 12;
    root.add(snowGround(rnd, (x, z) => (Math.abs(x - cx(z)) < W / 2 + 1.5 ? 0 : 1)));
    const ft = flagTex(7); ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    roadRibbon(root, cx, W, -70, 70, new THREE.MeshStandardMaterial({ map: ft, roughness: 0.28, metalness: 0.15, color: 0xc8d0e8 }));
    // 왼쪽(-x) 공원: 돌기둥 울타리(길 따라)
    const fp = []; for (let z = -16; z <= 16; z += 3.2) fp.push([cx(z) - W / 2 - 1.3, z]);
    fenceRun(root, bulbs, fp);
    bench(root, -8.6, 2.5, Math.PI / 2);
    root.add(roundTree(rnd, bulbs, -10.5, -3, 1.15));
    root.add(roundTree(rnd, bulbs, -10, 8, 1.0));
    root.add(roundTree(rnd, bulbs, -11.5, -12, 1.25));
    root.add(roundTree(rnd, bulbs, -12, 17, 1.2));
    root.add(pineTree(rnd, bulbs, -15, 2, 1.5, 34));
    root.add(pineTree(rnd, bulbs, -14.5, -19, 1.7, 34));
    root.add(pineTree(rnd, bulbs, -17, 12, 1.4, 30));
    root.add(pineTree(rnd, bulbs, -18, -7, 1.6, 0));
    // 오른쪽(+x) 상점 거리 (길 따라 휘어짐)
    for (let z = -46, i = 0; z <= 46; i++) {
      const w = 5.5 + rnd() * 2.5;
      const zc = z + w / 2, x = cx(zc) + W / 2 + 4.6 + 3.2;
      const ry = -Math.PI / 2 + Math.atan2(cx(zc + 0.5) - cx(zc - 0.5), 1);
      addHouse(shopHouse(rnd, bulbs, w, 5 + rnd() * 3.5, 6.5, { shop: Math.abs(zc) < 34 }), x, zc, ry);
      z += w + 0.15;
    }
    // 인도 위 카페 탁자·입간판
    for (const z of [-6, 7]) {
      const t = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), std(0x1c2230, { metalness: 0.5 })); top.position.y = 0.75; t.add(top);
      addBox(t, 0.05, 0.75, 0.05, std(0x1c2230), 0, 0.37, 0);
      const sn = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.06, 12), snowM()); sn.position.y = 0.8; t.add(sn);
      for (const s of [-1, 1]) addBox(t, 0.4, 0.05, 0.4, std(0x1c2230), s * 0.6, 0.45, 0);
      t.position.set(8.6, 0, z); root.add(t);
    }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshBasicMaterial({ map: textTex(['HOT', '코코아', '☕'], { w: 128, h: 192, bg: '#1d2a24', color: '#f4ece0', font: 'bold 34px sans-serif', border: '#8a5a32' }) }));
    board.position.set(7.7, 0.55, -1.5); board.rotation.set(-0.15, -Math.PI / 2, 0); root.add(board);
    root.add(roundTree(rnd, bulbs, 9.2, 13, 1.3));
    root.add(roundTree(rnd, bulbs, 9.6, -14, 1.2));
    // 가로등 (길 양쪽, 젖은 길에 길게 비침)
    const lamps = [[-6.9, -4.5, 1], [6.9, 4.5, 1], [-6.9, 9.5], [6.9, -9.5], [cx(-20) - 7, -20], [cx(-20) + 7, -24], [cx(20) + 7, 20], [cx(22) - 7, 24]];
    for (const [x, z, l] of lamps) { const p = lampPost(root, x, z, 3.6, !!l); floorGlow(root, x * 0.8, z, 0xffb85a, 2.2, 10, 0.75); floorGlow(root, x * 0.9, z, 0xffc070, 4, 4, 0.4); }
    // 가게 불빛도 길에 번짐
    for (let z = -14; z <= 14; z += 4.5) floorGlow(root, 5.0, z + 1, 0xffa850, 2.2, 6, 0.4);
    // A팀 쪽 끝(-z): 길이 휘는 곳에 큰 트리 + 뒤로 집들
    starFx = bigTree(root, rnd, bulbs, -4.2, -23, 2.3);
    floorGlow(root, -2.5, -19, 0xffd080, 4, 9, 0.4);
    for (let x = -26; x <= 2; x += 7) addHouse(shopHouse(rnd, bulbs, 6, 5 + rnd() * 3, 6, { shop: false }), x, -38 - rnd() * 3, 0);
    // B팀 쪽 끝(+z): 눈사람 + 간판 + 트리
    snowman(root, 3.6, 19, Math.PI + 0.4);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: textTex('❄ 메리 크리스마스 ❄', { w: 640, h: 150, bg: '#1d3b2a', color: '#ffe08a', font: 'bold 66px sans-serif', border: '#c99a3a' }) }));
    sign.rotation.y = Math.PI; sign.position.set(cx(16) + 8, 2.7, 16.5); sign.userData.noFocus = true; root.add(sign);
    for (const dx of [-1.5, 1.5]) addBox(root, 0.1, 2.7, 0.1, flat(0x5b3a2e), cx(16) + 8 + dx, 1.35, 16.55);
    root.add(pineTree(rnd, bulbs, 5, 24, 1.8, 40, MULTI));
    for (let x = -4; x <= 26; x += 7) addHouse(shopHouse(rnd, bulbs, 6, 5 + rnd() * 3, 6, { shop: false }), x, 40 + rnd() * 3, Math.PI);
    near = lamps.slice(0, 2);
    crowd = [4.2, 5.0];
    clearAt = (x, z) => Math.abs(x - cx(z)) > 22;
  } else if (V === 2) {
    // ===== ⛸️ 얼어붙은 호수 =====
    const RX = 10, RZ = 15;
    const inIce = (x, z) => (x / RX) ** 2 + (z / RZ) ** 2;
    root.add(snowGround(rnd, (x, z) => Math.min(1, Math.max(0, (inIce(x, z) - 1.15) * 2))));
    const iceT = canvasTex(256, 256, (g) => {
      const r = seeded(3);
      g.fillStyle = '#2c3f62'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${60 + r() * 40},${100 + r() * 60},${150 + r() * 60},0.25)`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 10 + r() * 40, 5 + r() * 20, r() * 3, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(200,225,255,0.35)'; g.lineWidth = 1;
      for (let i = 0; i < 14; i++) { let x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
      // 스케이트 자국
      g.strokeStyle = 'rgba(220,235,255,0.25)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(r() * 256, r() * 256, 30 + r() * 60, r() * 6, r() * 6 + 2); g.stroke(); }
    });
    iceT.wrapS = iceT.wrapT = THREE.RepeatWrapping; iceT.repeat.set(3, 4);
    const ice = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ map: iceT, roughness: 0.12, metalness: 0.35, color: 0xd0e0ff }));
    ice.rotation.x = -Math.PI / 2; ice.scale.set(RX, RZ, 1); ice.position.y = 0.015; root.add(ice);
    // 가장자리 서리 (하얀 테두리)
    const frost = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.02, 64), new THREE.MeshBasicMaterial({ map: canvasTex(256, 8, (g) => { const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(230,240,255,0)'); gr.addColorStop(1, 'rgba(230,240,255,0.85)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 8); }), transparent: true, depthWrite: false }));
    // 링 UV는 각도 방향이라, 반지름 방향 흐림은 색 꼭짓점으로 대신
    frost.material = new THREE.MeshBasicMaterial({ color: 0xe6f0ff, transparent: true, opacity: 0.55, depthWrite: false });
    frost.rotation.x = -Math.PI / 2; frost.scale.set(RX, RZ, 1); frost.position.y = 0.02; root.add(frost);
    // 눈둑 (얼음 둘레 낮은 폴리곤 눈덩이)
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 6.28, x = Math.cos(a) * RX * 1.04, z = Math.sin(a) * RZ * 1.04;
      const b = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(1, 1), rnd, 0.25), snowM()); b.position.set(x, 0.05, z); b.scale.set(1.3 + rnd() * 0.6, 0.45 + rnd() * 0.25, 1.3 + rnd() * 0.6); root.add(b);
      if (i % 7 === 3) { const rk = new THREE.Mesh(lumpy(new THREE.DodecahedronGeometry(0.6, 0), rnd, 0.15), flat(0x6a7088)); rk.position.set(x * 1.05, 0.3, z * 1.05); root.add(rk); }
    }
    // 호숫가 나무·가로등 (얼음에 길게 비침)
    const trees = [[-13, -4, 1.2], [-12.5, 7, 1.1], [13, -6, 1.15], [12.5, 6, 1.25], [-9, -17, 1.0], [10, 17, 1.1]];
    for (const [x, z, s] of trees) { root.add(roundTree(rnd, bulbs, x, z, s)); floorGlow(root, x * 0.75, z * 0.88, 0xffc070, 2.4, 8, 0.6); }
    for (const [x, z, s, n] of [[-16, 0, 1.6, 36], [16, 1, 1.7, 36], [-15, 14, 1.5, 30], [15, -16, 1.6, 30], [-17, -13, 1.8, 0], [18, 12, 1.6, 0]]) root.add(pineTree(rnd, bulbs, x, z, s, n));
    const lamps = [[-10.8, 2, 1], [10.8, -1.5, 1], [-8, 11.5], [8, -11.8], [-7.5, -12], [7.8, 12]];
    for (const [x, z, l] of lamps) { lampPost(root, x, z, 3.4, !!l); floorGlow(root, x * 0.8, z * 0.9, 0xffb85a, 1.8, 12, 1); floorGlow(root, x * 0.85, z * 0.92, 0xffc070, 3.5, 3.5, 0.5); }
    bench(root, -11.6, -1.2, Math.PI / 2); bench(root, 11.6, 2.5, -Math.PI / 2);
    // A팀 끝: 큰 트리 (얼음에 비침)
    starFx = bigTree(root, rnd, bulbs, 0, -19.5, 2.4);
    floorGlow(root, 0, -12.5, 0xffd890, 4, 12, 0.9);
    floorGlow(root, -1.2, -10, 0xff7a7a, 1.5, 7, 0.3); floorGlow(root, 1.2, -10, 0x6ad2ff, 1.5, 7, 0.3);
    // B팀 끝: 정자 + 눈사람
    gazebo(root, bulbs, 0, 20);
    floorGlow(root, 0, 12, 0xffc070, 5, 8, 0.35);
    snowman(root, 4.5, 16.5, Math.PI - 0.5);
    // 언덕 위 오두막 (멀리, 굴뚝 연기)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + rnd() * 0.2, d = 30 + rnd() * 14;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 1.2;
      const h = addHouse(cottage(rnd, 3.5 + rnd() * 2, 3.5 + rnd(), 2.6 + rnd() * 1.4), x, z, -a + Math.PI / 2);
      h.position.y = Math.min(2.5, (d - 28) * 0.15);
    }
    // 먼 산 (낮은 폴리곤 원뿔)
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.28 + rnd() * 0.2, d = 150 + rnd() * 40, hgt = 30 + rnd() * 35;
      const mtn = new THREE.Mesh(lumpy(new THREE.ConeGeometry(30 + rnd() * 25, hgt, 6), rnd, 4), flat(0x3a4a78));
      mtn.position.set(Math.cos(a) * d, hgt / 2 - 2, Math.sin(a) * d); root.add(mtn);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(12, hgt * 0.3, 6), flat(0xd8e2f4)); cap.position.set(Math.cos(a) * d, hgt * 0.85 - 2, Math.sin(a) * d); root.add(cap);
    }
    tickers.push(aurora(root, rnd));
    near = lamps.slice(0, 2);
  } else {
    // ===== 🎪 크리스마스 마켓 =====
    const SX = 9.5, SZ = 22;
    root.add(snowGround(rnd, (x, z) => (Math.abs(x) < SX + 6 && Math.abs(z) < SZ + 4 ? 0 : 1)));
    const ft = flagTex(11, { base: [86, 80, 96], spread: 22, gap: '#2a2430' }); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set((SX * 2 + 12) / 4, (SZ * 2 + 8) / 4);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(SX * 2 + 12, SZ * 2 + 8), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.35, metalness: 0.1, color: 0xd8d0e0 }));
    sq.rotation.x = -Math.PI / 2; sq.position.y = 0.012; sq.receiveShadow = true; root.add(sq);
    // 눈 쌓인 가장자리 (군데군데 눈 더미)
    for (let i = 0; i < 30; i++) { const sd = i % 2 ? 1 : -1, z = -SZ + rnd() * SZ * 2; const b = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.7, 1), rnd, 0.2), snowM()); b.position.set(sd * (SX + 3.6 + rnd()), 0.1, z); b.scale.set(1.2, 0.45, 1.5); root.add(b); }
    // 양옆 가게 (안쪽을 봄)
    for (const sd of [-1, 1]) for (let z = -18; z <= 18; z += 4.2) {
      if (Math.abs(z) < 1) continue;
      addHouse(stall(rnd, bulbs, 3.2), sd * SX, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      floorGlow(root, sd * (SX - 2.4), z, 0xffa850, 2.4, 3.6, 0.3);
    }
    // 가게 뒤 높은 집들
    for (const sd of [-1, 1]) for (let z = -30, i = 0; z <= 30; i++) { const w = 6 + rnd() * 2; addHouse(shopHouse(rnd, bulbs, w, 7 + rnd() * 4, 6, { shop: false }), sd * (SX + 9), z + w / 2, sd > 0 ? -Math.PI / 2 : Math.PI / 2); z += w + 0.2; }
    // 머리 위 전구 줄 (지그재그, 높은 장대 사이)
    const poleM = std(0x1c2230, { metalness: 0.5 });
    const PZ = [-14, -9, -4.5, 4.5, 9, 14];
    for (const sd of [-1, 1]) for (const z of PZ) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.6, 6), poleM); p.position.set(sd * 6.6, 2.8, z); root.add(p); const sp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), poleM); sp.position.set(sd * 6.6, 5.65, z); root.add(sp); }
    for (let i = 0; i < PZ.length; i++) {
      bulbs.line(new THREE.Vector3(-6.6, 5.5, PZ[i]), new THREE.Vector3(6.6, 5.5, PZ[i]), 0.9, 0.3, (k) => (k % 4 ? WARM : MULTI[k % 5]));
      if (i < PZ.length - 1 && PZ[i + 1] - PZ[i] < 6) bulbs.line(new THREE.Vector3(-6.6, 5.5, PZ[i]), new THREE.Vector3(6.6, 5.5, PZ[i + 1]), 1.0, 0.35, WARM);
    }
    // 가운데 줄 (장대 사이를 따라)
    for (const sd of [-1, 1]) bulbs.line(new THREE.Vector3(sd * 6.6, 5.5, -4.5), new THREE.Vector3(sd * 6.6, 5.5, 4.5), 0.5, 0.3, WARM);
    // 등불 걸이 가로등
    const lamps = [[-5.6, -3, 1], [5.6, 3, 1], [-5.6, 8], [5.6, -8], [-5.6, -14], [5.6, 14]];
    for (const [x, z, l] of lamps) { lampPost(root, x, z, 3.3, !!l); floorGlow(root, x * 0.85, z, 0xffb85a, 2.2, 6, 0.45); }
    for (const [x, z] of [[-7.6, 1.2], [7.6, -1.2]]) root.add(roundTree(rnd, bulbs, x, z, 0.95));
    // A팀 끝: 큰 트리 (울타리로 둘러쌈)
    starFx = bigTree(root, rnd, bulbs, 0, -21, 2.7);
    const fp = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * 6.28; fp.push([Math.cos(a) * 5.2, -21 + Math.sin(a) * 5.2]); }
    fenceRun(root, bulbs, fp);
    floorGlow(root, 0, -15, 0xffd080, 6, 8, 0.4);
    // B팀 끝: 회전목마처럼 생긴 정자 + 눈사람
    gazebo(root, bulbs, 0, 21, 3);
    floorGlow(root, 0, 16, 0xffc070, 6, 6, 0.35);
    snowman(root, -4.2, 17.5, Math.PI + 0.5);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.0), new THREE.MeshBasicMaterial({ map: textTex('🎄 스매시 크리스마스 마켓 🎄', { w: 900, h: 200, bg: '#5a1e28', color: '#ffe08a', font: 'bold 74px sans-serif', border: '#d8a84a' }) }));
    sign.position.set(0, 5.6, -SZ + 1.2); sign.userData.noFocus = true; root.add(sign);
    const sign2 = sign.clone(); sign2.rotation.y = Math.PI; sign2.position.set(0, 5.6, SZ - 1.2); root.add(sign2);
    for (const z of [-SZ + 1.2, SZ - 1.2]) for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.1, 6), flat(0x5b3a2e)); p.position.set(sd * 2.4, 3.05, z); root.add(p); }
    near = lamps.slice(0, 2);
    crowd = [3.6, 4.4];
  }

  // 먼 소나무 숲 (공통)
  for (let i = 0; i < 60; i++) {
    const a = rnd() * Math.PI * 2, d = 48 + rnd() * 50;
    if (!clearAt(Math.cos(a) * d, Math.sin(a) * d * 1.2)) continue;
    root.add(pineTree(rnd, bulbs, Math.cos(a) * d, Math.sin(a) * d * 1.2, 1.8 + rnd() * 1.8, 0));
  }

  const bl = bulbs.build(V === 3 ? 0.24 : 0.2);
  root.add(bl.group);
  tickers.push((t) => bl.tick(t));

  // 눈밭 반짝이
  const sparkIn = V === 1 ? (x, z) => x < -8 || x > 7.2 : V === 2 ? (x, z) => (x / 10) ** 2 + (z / 15) ** 2 > 1.2 : (x, z) => Math.abs(x) > 13;
  tickers.push(snowSparkles(root, rnd, 320, sparkIn));

  // 눈송이 (작은 눈 많이 + 큰 눈 조금)
  const snow = makeDrift(rnd, 1500, [-24, 24, 0, 14, -32, 32], { px: 3.2, opacity: 0.9, fall: 1.0, sway: 0.5, colors: ['#ffffff', '#eef4ff'] });
  const snowBig = makeDrift(rnd, 160, [-20, 20, 0, 12, -28, 28], { px: 6, opacity: 0.7, fall: 0.7, sway: 0.7, colors: ['#ffffff'] });
  root.add(snow.pts, snowBig.pts);

  // 보케 (멀리 흐릿한 빛 동그라미, 아주 은은하게)
  const bokeh = [];
  for (let i = 0; i < 18; i++) {
    const s = glowSprite(rnd() < 0.7 ? 0xffd08a : 0xbcd4ff, 1.5 + rnd() * 2.5, 0.12 + rnd() * 0.1);
    const sd = rnd() < 0.5 ? -1 : 1;
    s.position.set(sd * (7 + rnd() * 10), 3 + rnd() * 7, (rnd() - 0.5) * 40); s.userData.base = s.position.clone(); s.userData.ph = rnd() * 6.28; s.userData.dyn = true;
    root.add(s); bokeh.push(s);
  }

  // 굴뚝 연기
  const smokeMat = new THREE.SpriteMaterial({ map: dotTex(), color: 0xaab4d0, transparent: true, opacity: 0.3, depthWrite: false });
  const smoke = [];
  for (const c of chimneys) for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(smokeMat.clone()); s.userData = { base: c, age: k * 1.6, noFocus: true }; root.add(s); smoke.push(s); }

  return {
    root,
    crowd, // 관중 앞줄·뒷줄 (탁구대 옆 가장자리에서 m) (crowd.js)
    sky: P.fog,
    fog: V === 2 ? [40, 210] : [34, 180],
    far: 340,
    light: { hemi: P.hemi, sun: ['#c8d8ff', 1.0, [-5, 9, -3]] },
    variant: V,
    tick(t, dt) {
      for (const f of tickers) f(t, dt);
      snow.tick(t, dt); snowBig.tick(t, dt);
      if (starFx) { starFx.glow.scale.setScalar(2.4 * 2.4 * (0.9 + Math.sin(t * 2) * 0.1)); starFx.star.rotation.y = Math.sin(t * 0.6) * 0.4; }
      for (const b of bokeh) { b.position.y = b.userData.base.y + Math.sin(t * 0.3 + b.userData.ph) * 0.6; b.position.x = b.userData.base.x + Math.cos(t * 0.2 + b.userData.ph) * 0.4; }
      for (const s of smoke) {
        s.userData.age = (s.userData.age + dt) % 4.8;
        const a = s.userData.age;
        s.position.set(s.userData.base.x + a * 0.25, s.userData.base.y + a * 0.7, s.userData.base.z);
        s.scale.setScalar(0.6 + a * 0.45);
        s.material.opacity = 0.3 * (1 - a / 4.8);
      }
    },
  };
}

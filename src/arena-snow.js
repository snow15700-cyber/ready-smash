// 눈 오는 밤 (전설): 낮은 폴리곤 눈 마을의 크리스마스 밤 — '마을 큰길' (12/12 사용자 확정, 시안 3개 중 ①)
// 휘어지는 젖은 돌길(가로등·가게 불빛이 비침) 위 탁구대, 왼쪽 돌기둥 울타리 공원·오른쪽 상점 거리, 길 끝(A팀 쪽) 큰 트리,
// B팀 쪽 끝 눈사람·간판. 하늘: 남색 밤하늘·초승달·별·은하수 + 오로라(호수 시안에서 가져옴)
// 눈 덮인 둥근 나무(낮은 폴리곤) + 따뜻한 전구, 빅토리아풍 가로등, 펑펑 눈, 눈밭 반짝이
import * as THREE from 'three';
import { want as wantMusic } from './music.js';
import { seeded, canvasTex, glowSprite, std, addBox, skyDome, makeDrift, dotTex, textTex } from './arena-kit.js';

// 색
const P = { sky: [[0, '#5a4a8a'], [0.08, '#3a3f7a'], [0.3, '#1d2652'], [0.7, '#111a3c'], [1, '#0a1030']], fog: '#2a2f60', hemi: ['#b4c4f0', '#4a4a80', 1.45] };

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
    count: () => ph.length,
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
        // lv(i, z): 이 전구의 밝기 배수 (스매시 득점 연출: 꺼짐·물결·트리 점등). 없으면 1
        tick(t, lv) {
          for (let i = 0; i < ph.length; i++) {
            const k = (0.62 + 0.38 * Math.sin(t * 2.1 + ph[i])) * (lv ? lv(i, pos[i * 3 + 2]) : 1);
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
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.5, 4), std(0xfff0c0, { emissive: 0xffc25a, emissiveIntensity: 1.6 })); glass.rotation.y = Math.PI / 4; glass.position.y = h + 0.3; glass.userData.noBake = true; g.add(glass);
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.52, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0x1c2230, wireframe: true })); frame.rotation.y = Math.PI / 4; frame.position.y = h + 0.3; g.add(frame);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.32, 4), iron); roof.rotation.y = Math.PI / 4; roof.position.y = h + 0.71; g.add(roof);
  const sn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.16, 4), snowM()); sn.rotation.y = Math.PI / 4; sn.position.y = h + 0.8; g.add(sn);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), iron); fin.position.y = h + 0.92; g.add(fin);
  const gl = glowSprite(0xffcf7a, 2.8, 0.85); gl.material = gl.material.clone(); gl.position.y = h + 0.3; g.add(gl);
  let pl = null;
  if (light) { pl = new THREE.PointLight(0xffc27a, 10, 13, 1.5); pl.position.y = h + 0.2; g.add(pl); }
  g.position.set(x, 0, z); root.add(g);
  // 스매시 득점 연출이 밝기를 바꿀 수 있게 (level 1 = 평소)
  return { z, set(level) { glass.material.emissiveIntensity = 1.6 * level; gl.material.opacity = Math.min(1, 0.85 * level); gl.scale.setScalar(2.8 * Math.max(0.3, Math.min(1.6, level))); if (pl) pl.intensity = 10 * level; } };
}

// ---------- 집 · 가게 ----------
// 창문 불빛 재질: 길 따라 6m 구간마다 하나 (스매시 득점 때 불이 물결처럼 켜지게). 합치기(bake)가 구간마다 따로 묶도록
// 밝기를 아주 조금씩 다르게 하고, 합친 뒤 재질이 복사되므로 userData.winBand로 다시 찾는다
const WIN = [];
const winMat = (z) => {
  const b = Math.max(0, Math.min(16, Math.round((z + 48) / 6)));
  if (!WIN[b]) { WIN[b] = std(0xffd88a, { emissive: 0xffb04a, emissiveIntensity: 1.25 + b * 0.001 }); WIN[b].userData = { winBand: b, base: 1.25 + b * 0.001, z: b * 6 - 48 }; }
  return WIN[b];
};
const stripeTex = (a, b) => canvasTex(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 64); } g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 54, 128, 10); });
let AWN = null;
function wreath(g, x, y, z, s = 1) {
  const w = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.1 * s, 6, 14), flat(0x2a6a3a)); w.position.set(x, y, z); g.add(w);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 6, 4), std(0xd83a3a)); bow.position.set(x, y - 0.26 * s, z + 0.06); g.add(bow);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; const b = new THREE.Mesh(new THREE.SphereGeometry(0.035 * s, 5, 4), std(0xd83a3a)); b.position.set(x + Math.cos(a) * 0.28 * s, y + Math.sin(a) * 0.28 * s, z + 0.09); g.add(b); }
}

// 상점 거리 집: 앞(+z)이 길 쪽. 1층 큰 진열창 + 줄무늬 차양 + 화환 + 지붕선 전구
function shopHouse(rnd, bulbs, w, h, d, { awning = true, shop = true, z = 0 } = {}) {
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
    addBox(g, 0.6, 0.6, 0.05, winMat(z), dx, h + 0.6, d / 2 + 0.17);
    const dr = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.6, 4), snowM()); dr.rotation.y = Math.PI / 4; dr.position.set(dx, h + 1.4, d / 2 - 0.35); g.add(dr);
  }
  // 굴뚝
  const cx = w * (rnd() < 0.5 ? -0.3 : 0.3);
  addBox(g, 0.55, 1.6, 0.55, flat(0x7a4a3a), cx, h + roofH * 0.6, -d * 0.15);
  addBox(g, 0.68, 0.16, 0.68, snowM(), cx, h + roofH * 0.6 + 0.85, -d * 0.15);
  g.userData.chimney = new THREE.Vector3(cx, h + roofH * 0.6 + 1.0, -d * 0.15);
  // 창문
  const winM = winMat(z);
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
  const i0 = bulbs.count();
  // 트리는 초록이 더 보이게: 위에 초록 층을 한 번 더
  const N = Math.round(80 * s);
  for (let i = 0; i < N; i++) {
    const k = i / N, y = (1.0 + k * 4.2) * s, r = pineR(y, s), a = i * 0.62;
    bulbs.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, MULTI[i % 5], i * 0.9);
  }
  const i1 = bulbs.count();
  const ornCols = [0xd83a3a, 0xf2c230, 0x3a6fd8, 0xd8d8e8];
  for (let i = 0; i < 18 * s; i++) { const k = rnd(), y = (1.2 + k * 3.6) * s, r = pineR(y, s) - 0.02 * s, a = rnd() * 6.28; const o = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 10, 8), std(ornCols[i % 4], { metalness: 0.6, roughness: 0.25 })); o.position.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r); root.add(o); }
  const starS = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.14 : 0.34, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? starS.lineTo(Math.cos(a) * r * s, Math.sin(a) * r * s) : starS.moveTo(Math.cos(a) * r * s, Math.sin(a) * r * s); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starS, { depth: 0.08 * s, bevelEnabled: false }), std(0xffd84a, { emissive: 0xffc21a, emissiveIntensity: 1.2 }));
  star.position.set(x, 5.75 * s, z); star.userData.dyn = true; root.add(star);
  const glow = glowSprite(0xffe08a, 2.4 * s, 0.9); glow.position.set(x, 5.8 * s, z); root.add(glow);
  const gc = [[0xd83a3a, 0xf2c230], [0x3a6fd8, 0xffffff], [0x2f9a49, 0xd83a3a], [0xf2c230, 0xd83a3a], [0xf4ece0, 0xc8323a]];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 1.6 * s * 0.75 + rnd() * 0.4; const c = gc[i % 5]; gift(root, rnd, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.35 + rnd() * 0.3, c[0], c[1]); }
  return { star, glow, i0, i1, z, top: new THREE.Vector3(x, 5.8 * s, z) };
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

// 오로라 움직임 (12/12 사용자 요청: 은은하게 — 천천히 일렁이고 밝기만 숨 쉬듯)
const AURORA = {
  speed: [0.06, 0.09], // 출렁임 속도 (라디안/초): 한 번 크게 일렁이는 데 약 1분 반
  wave: [10, 3], // 출렁임 크기 (m)
  breathe: 0.12, // 밝기가 숨 쉬는 속도 (한 번에 약 50초)
  pulseSpeed: 1.5, // 스매시 득점 때 출렁임 속도 배수 더하기 (잠깐 2.5배)
};
// 오로라: 하늘에 걸린 빛 커튼 (꼭짓점이 천천히 일렁임)
// pulse(color): 스매시 득점 — 득점 팀 색 커튼이 겹쳐 확 밝아지고 크게 출렁인 뒤 2초 동안 돌아옴
function aurora(root, rnd) {
  const fade = (g) => {
    g.globalCompositeOperation = 'destination-in';
    const fx = g.createLinearGradient(0, 0, 128, 0);
    fx.addColorStop(0, 'rgba(0,0,0,0)'); fx.addColorStop(0.3, 'rgba(0,0,0,1)'); fx.addColorStop(0.7, 'rgba(0,0,0,1)'); fx.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fx; g.fillRect(0, 0, 128, 128);
  };
  // 아래는 초록, 위는 보라 + 양 끝은 흐리게 사라짐 (커튼 끝이 칼로 자른 듯 안 보이게)
  const tex = canvasTex(128, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(80,255,170,0)'); gr.addColorStop(0.12, 'rgba(90,255,180,0.9)'); gr.addColorStop(0.45, 'rgba(70,220,200,0.45)'); gr.addColorStop(0.8, 'rgba(150,90,255,0.25)'); gr.addColorStop(1, 'rgba(150,90,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); fade(g);
  });
  // 득점 색 커튼 (흰색 그림 → 재질 색으로 물듦)
  const texW = canvasTex(128, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.15, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); fade(g);
  });
  const bands = [];
  for (const [cz, cx, len, y0, op] of [[-170, -30, 280, 66, 0.4], [-150, 60, 200, 80, 0.26], [170, 10, 260, 66, 0.38], [150, -60, 180, 80, 0.24]]) {
    const geo = new THREE.PlaneGeometry(len, 60, 60, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(cx, y0, cz); m.userData.noFocus = true; root.add(m);
    const hi = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texW, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    hi.position.copy(m.position); hi.userData.noFocus = true; hi.visible = false; root.add(hi);
    bands.push({ m, hi, base: Float32Array.from(geo.attributes.position.array), ph: rnd() * 6.28, op });
  }
  // 출렁임 위상은 시간을 곱하지 않고 조금씩 더해 간다 (속도가 바뀌어도 커튼이 튀지 않게)
  let p0 = -99, lastT = 0, w1 = 0, w2 = 0;
  return {
    tick(t) {
      const dt = Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      const age = t - p0, k = age >= 0 && age < 2.6 ? Math.sin(Math.min(1, age / 0.25) * Math.PI / 2) * Math.exp(-Math.max(0, age - 0.25) / 0.7) : 0;
      w1 += dt * AURORA.speed[0] * (1 + AURORA.pulseSpeed * k); w2 += dt * AURORA.speed[1] * (1 + AURORA.pulseSpeed * k);
      for (const b of bands) {
        const p = b.m.geometry.attributes.position, a = p.array;
        for (let i = 0; i < p.count; i++) { const x = b.base[i * 3]; a[i * 3 + 2] = Math.sin(x * 0.025 + w1 + b.ph) * (AURORA.wave[0] + 4 * k) + Math.sin(x * 0.06 - w2) * (AURORA.wave[1] + 2 * k); }
        p.needsUpdate = true;
        b.m.material.opacity = b.op * (0.82 + 0.18 * Math.sin(t * AURORA.breathe + b.ph)) * (1 + 0.8 * k);
        b.hi.visible = k > 0.01; b.hi.material.opacity = 0.9 * k;
      }
    },
    pulse(color) { p0 = lastT; for (const b of bands) b.hi.material.color.set(color); },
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
    uv.push(0, z / 2.6, w / 2.6, z / 2.6);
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
// 💥 스매시 득점 연출 (2단계, 12/12 사용자 확정 묶음): 보기만, 각자 화면에서 (새 네트워크 메시지 없음)
//  준비: 스매시 멈춤 동안 마을 불(가로등·전구·창문·길 반사)이 하나둘 꺼짐
//  멈춤: 공이 날아가는 동안 꺼진 채로 숨죽임
//  돌아오기: 스매시로 득점하면 득점한 쪽 끝에서 반대쪽으로 불이 물결처럼 '팍팍' 켜지며 번쩍
//           + 물결이 큰 트리에 닿으면 전구가 아래에서 위로 빙글 올라가 꼭대기 별 번쩍 + 반짝이 가루
//           + 오로라가 득점 팀 색으로 밝아지며 출렁 / 이긴 점수·경기 첫 스매시 득점이면 산타 썰매가 하늘을 지나감
//  스매시를 받아내면(득점 아님) 1.6초 뒤 불이 조용히 다시 켜짐
// 테스트 버전·개발 중에만: 주소 끝 &snowfx=1 이면 랠리가 끝날 때마다(스매시 아니어도) 득점 연출
const SNOW_TEST = (() => {
  try {
    const env = import.meta.env || {};
    if (!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'))) return false;
    return new URLSearchParams(location.search).get('snowfx') === '1';
  } catch { return false; }
})();
export const SNOW_FX = {
  out: 0.88, // 멈춤 때 불이 꺼지는 정도 (1 = 완전히 꺼짐)
  hold: 1.6, // 출발 뒤 득점 소식을 기다리는 시간(초), 지나면 조용히 다시 켜짐
  back: 0.6, // 조용히 다시 켜지는 시간(초)
  from: 30, speed: 52, // 물결: 득점한 쪽 끝 30m에서 출발, 초속 52m (탁구대까지 약 0.6초, 반대쪽 끝까지 약 1.15초)
  flash: 0.8, flashT: 0.28, // 켜지는 순간 번쩍 (평소보다 +80%, 0.28초에 걸쳐 사라짐)
  treeUp: 0.7, // 트리 전구가 아래에서 꼭대기까지 올라가는 시간(초)
  teamCol: ['#5ad2ff', '#ff7ad8'], // 오로라 득점 색: A팀(0) 하늘색 · B팀(1) 분홍
};

function makeSmashShow({ lampFx, glows, root, tree, aur, santa, burst }) {
  const F = SNOW_FX;
  // 트리를 나선으로 타고 올라가는 금빛 덩어리 (전구가 그 뒤로 켜짐)
  const comet = glowSprite(0xffe08a, 2.2, 1); comet.material = comet.material.clone(); comet.visible = false; comet.userData.dyn = true; root.add(comet);
  const cometCore = glowSprite(0xffffff, 0.9, 1); cometCore.material = cometCore.material.clone(); comet.add(cometCore); cometCore.scale.setScalar(0.45);
  let T = 0, dim = 0, holdTo = -1, wave = null, treeT0 = -99, flash = 0;
  let wins = null; // 합친 뒤의 창문 재질 [{ m, base, z }]
  const findWins = () => {
    wins = [];
    const seen = new Set();
    root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.userData?.winBand !== undefined && !seen.has(m)) { seen.add(m); wins.push({ m, base: m.userData.base, z: m.userData.z }); } });
  };
  // z 자리의 밝기 배수
  const level = (z) => {
    if (wave) {
      const age = T - wave.t0 - ((z - wave.zs) * wave.dir) / F.speed; // 물결이 이 자리를 지나고 몇 초
      if (age >= 0) return 1 + F.flash * Math.exp(-age / F.flashT);
    }
    return 1 - F.out * dim;
  };
  const api = {
    starFlash: 0, starSpin: 0,
    // 음악 숨죽이기 (0~1): 탁구대 자리의 불이 꺼진 만큼 — 불이 다시 켜질 때 음악도 같이 돌아옴
    duck: () => Math.max(0, Math.min(1, (1 - level(0)) / F.out)),
    fx(type, info = {}) {
      if (!wins) findWins();
      if (type === 'charge') { dim = Math.max(dim, Math.min(1, info.k || 0)); holdTo = -1; }
      else if (type === 'launch') holdTo = T + F.hold;
      else if (type === 'score') {
        if (!info.smash && !SNOW_TEST) return;
        const dir = -Math.sign(info.z || 1); // 득점한 쪽 끝(z 부호)에서 반대쪽으로
        wave = { t0: T, zs: -dir * F.from, dir };
        dim = Math.max(dim, 0.6); // 받아내는 줄 알고 켜지던 중이어도 물결로 다시 켜지게
        holdTo = -1;
        if (tree) treeT0 = T + Math.max(0, ((tree.z - wave.zs) * dir) / F.speed);
        aur.pulse(F.teamCol[info.side ? 1 : 0]);
        if (info.big || SNOW_TEST) santa.go(T + 0.4);
      }
    },
    // 전구 i(높이 z)의 밝기: 트리 전구는 점등(아래→위)이 따로
    bulbLevel(i, z) {
      if (tree && i >= tree.i0 && i < tree.i1) {
        const age = T - treeT0 - ((i - tree.i0) / (tree.i1 - tree.i0)) * F.treeUp;
        if (T >= treeT0 && T < treeT0 + 2.5) return age < 0 ? 1 - F.out * Math.max(dim, 0.7) : 1 + 2.4 * Math.exp(-age / 0.4);
      }
      return level(z);
    },
    tick(t) {
      const dt = Math.max(0, Math.min(0.1, t - T)); T = t;
      if (holdTo > 0 && T > holdTo && !wave) { dim = Math.max(0, dim - dt / F.back); if (dim <= 0) holdTo = -1; }
      if (wave && T - wave.t0 > (2 * F.from) / F.speed + 0.8) { wave = null; dim = 0; }
      // 트리 꼭대기 별: 전구가 꼭대기에 닿는 순간 번쩍 + 반짝이 가루
      const st = T - treeT0 - F.treeUp;
      if (tree && st >= 0 && st < dt + 1e-6) burst.go(tree.top, T);
      const cu = (T - treeT0) / F.treeUp;
      comet.visible = !!tree && cu >= 0 && cu <= 1;
      if (comet.visible) {
        const s = tree.top.y / 5.8, y = (1.0 + cu * 4.2) * s, r = pineR(y, s) + 0.15, a = cu * Math.PI * 7;
        comet.position.set(tree.top.x + Math.cos(a) * r, y, tree.z + Math.sin(a) * r);
      }
      api.starFlash = st >= 0 && st < 1.5 ? Math.exp(-st / 0.3) : 0;
      api.starSpin = st >= 0 && st < 1.2 ? (1 - Math.exp(-st * 4)) * Math.PI * 4 : 0;
      for (const l of lampFx) l.set(level(l.z));
      for (const g of glows) g.material.opacity = g.userData.op * Math.min(1.6, level(g.position.z));
      if (wins) for (const w of wins) w.m.emissiveIntensity = w.base * level(w.z);
      burst.tick(T); santa.tick(T);
    },
  };
  return api;
}

// 반짝이 가루 (트리 별에서 퍼져 떨어짐)
function makeBurst(root) {
  const N = 90, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.35, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.visible = false; pts.frustumCulled = false; pts.userData.noFocus = true; pts.userData.dyn = true; root.add(pts);
  const cols = [[1, 0.85, 0.4], [1, 1, 1], [1, 0.6, 0.3], [0.6, 0.9, 1]];
  let t0 = -99, last = 0;
  return {
    go(p, t) {
      t0 = t; last = t;
      for (let i = 0; i < N; i++) {
        pos.set([p.x, p.y, p.z], i * 3);
        const a = Math.random() * 6.28, e = (Math.random() - 0.3) * 1.4, v = 3 + Math.random() * 5;
        vel.set([Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 2, Math.sin(a) * Math.cos(e) * v], i * 3);
        col.set(cols[i % 4], i * 3);
      }
      pts.visible = true;
    },
    tick(t) {
      const age = t - t0;
      if (age > 2) { pts.visible = false; return; }
      const dt = Math.min(0.05, t - last); last = t;
      const f = Math.max(0, 1 - age / 2);
      for (let i = 0; i < N; i++) {
        vel[i * 3 + 1] -= 4 * dt; vel[i * 3] *= 0.985; vel[i * 3 + 2] *= 0.985;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
        const tw = f * (0.6 + 0.4 * Math.sin(age * 20 + i));
        col[i * 3] = cols[i % 4][0] * tw; col[i * 3 + 1] = cols[i % 4][1] * tw; col[i * 3 + 2] = cols[i % 4][2] * tw;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

// 🛷 산타 썰매: 루돌프 4마리 + 썰매 + 산타, 반짝이 꼬리. A팀 쪽 하늘(달 앞)에서 B팀 쪽 하늘로 크게 돌아 지나감 (양 팀 모두 보이게)
function makeSleigh(root) {
  const g = new THREE.Group();
  const brown = flat(0x8a5a36), red = flat(0xc8323a), gold = std(0xf2c230, { metalness: 0.6, roughness: 0.3 }), white = flat(0xf4f4f4), dark = flat(0x3a2418);
  // 썰매 (앞이 +x)
  addBox(g, 2.2, 0.8, 1.3, red, 0, 0.7, 0);
  addBox(g, 0.5, 1.3, 1.3, red, -1.0, 1.0, 0);
  for (const sd of [-1, 1]) {
    const run = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 4, 10, Math.PI), gold); run.position.set(1.1, 0.5, sd * 0.6); run.rotation.z = -Math.PI / 2; g.add(run);
    addBox(g, 2.4, 0.08, 0.1, gold, 0, 0.05, sd * 0.6);
  }
  // 산타
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), red); body.position.set(-0.2, 1.5, 0); g.add(body);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), flat(0xf2c8a8)); face.position.set(0, 2.15, 0); g.add(face);
  const beard = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), white); beard.position.set(0.12, 1.98, 0); g.add(beard);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 8), red); hat.position.set(-0.05, 2.55, 0); hat.rotation.z = 0.4; g.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), white); pom.position.set(-0.22, 2.8, 0); g.add(pom);
  const sack = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), flat(0x7a5a3a)); sack.position.set(-0.9, 1.6, 0); g.add(sack);
  // 루돌프 4마리 (맨 앞 빨간 코)
  const deer = [];
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Group(), x = 2.8 + i * 1.7, zz = i % 2 ? 0.45 : -0.45;
    addBox(d, 1.1, 0.45, 0.4, brown, 0, 0, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.3), brown); head.position.set(0.65, 0.35, 0); d.add(head);
    for (const sd of [-1, 1]) { const ant = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.4, 4), dark); ant.position.set(0.55, 0.7, sd * 0.12); ant.rotation.x = sd * 0.4; d.add(ant); }
    const legs = [];
    for (const lx of [-0.4, 0.4]) for (const lz of [-0.12, 0.12]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), dark); l.position.set(lx, -0.4, lz); d.add(l); legs.push(l); }
    if (i === 3) { const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); nose.position.set(0.88, 0.35, 0); d.add(nose); const ng = glowSprite(0xff4a4a, 1.2, 0.9); ng.position.copy(nose.position); d.add(ng); }
    d.position.set(x, 0.9, zz); g.add(d); deer.push({ d, legs, ph: i * 0.9 });
  }
  // 고삐 (금색 줄)
  addBox(g, 6.2, 0.04, 0.04, gold, 4.0, 1.0, 0);
  g.scale.setScalar(4.2);
  g.visible = false; g.userData.dyn = true; g.traverse((o) => { o.userData.noFocus = true; });
  root.add(g);
  // 반짝이 꼬리
  const N = 160, tp = new Float32Array(N * 3).fill(-999), tc = new Float32Array(N * 3), born = new Float32Array(N).fill(-99);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 2.4, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  trail.frustumCulled = false; trail.userData.noFocus = true; trail.userData.dyn = true; trail.visible = false; root.add(trail);
  // 길: A팀 쪽 하늘(-z, 달 앞)에서 시작해 옆으로 크게 돌아 B팀 쪽 하늘(+z)로
  const path = new THREE.CatmullRomCurve3([[-130, 34, -130], [30, 46, -140], [110, 42, -50], [110, 40, 55], [20, 36, 135], [-130, 42, 130]].map((a) => new THREE.Vector3(...a)));
  const DUR = 9;
  let t0 = -99, k = 0;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    go(t) { if (t - t0 > DUR) t0 = t; },
    tick(t) {
      const u = (t - t0) / DUR;
      const on = u >= 0 && u <= 1;
      g.visible = on;
      if (on) {
        path.getPointAt(u, p); path.getPointAt(Math.min(1, u + 0.01), q);
        g.position.copy(p); g.position.y += Math.sin(t * 2.2) * 1.2;
        g.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x);
        for (const r of deer) { r.d.position.y = 0.9 + Math.sin(t * 9 + r.ph) * 0.12; for (let j = 0; j < 4; j++) r.legs[j].rotation.z = Math.sin(t * 12 + r.ph + j * 1.6) * 0.6; }
        // 썰매 뒤에서 반짝이를 뿌림
        const i = k++ % N;
        tp.set([p.x - (q.x - p.x) * 40 + (Math.random() - 0.5) * 2, p.y + 2 + (Math.random() - 0.5) * 2, p.z - (q.z - p.z) * 40 + (Math.random() - 0.5) * 2], i * 3); born[i] = t;
      }
      let any = false;
      for (let i = 0; i < N; i++) {
        const a = t - born[i], f = a < 2.2 ? (1 - a / 2.2) * (0.6 + 0.4 * Math.sin(a * 18 + i)) : 0;
        if (f > 0) { any = true; tp[i * 3 + 1] -= 0.04; }
        tc[i * 3] = f; tc[i * 3 + 1] = f * 0.88; tc[i * 3 + 2] = f * 0.55;
      }
      trail.visible = any;
      if (any) { tg.attributes.position.needsUpdate = true; tg.attributes.color.needsUpdate = true; }
    },
  };
}

export function buildSnow() {
  const root = new THREE.Group();
  const rnd = seeded(42);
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
  const lampFx = [], glows = []; // 스매시 득점 연출이 밝기를 바꾸는 것들
  let focusK = 0;

  tickers.push(addSky(root, rnd, P, { stars: 1500, milky: true, moonAt: [62, 60, -205] }));
  const aur = aurora(root, rnd);
  tickers.push(aur.tick);

  {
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
      addHouse(shopHouse(rnd, bulbs, w, 5 + rnd() * 3.5, 6.5, { shop: Math.abs(zc) < 34, z: zc }), x, zc, ry);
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
    // 가게 앞 걸린 간판 (양면, 길 쪽으로 튀어나옴)
    const hang = (z, text, bg) => {
      const x = cx(z) + W / 2 + 4.2, tex = textTex(text, { w: 256, h: 128, bg, color: '#ffe8b0', font: 'bold 44px sans-serif', border: '#d8a84a' });
      const arm = addBox(root, 1.4, 0.06, 0.06, std(0x1c2230, { metalness: 0.5 }), x - 0.7, 3.9, z);
      for (const sd of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: tex })); pl.position.set(x - 0.85, 3.55, z + sd * 0.02); pl.rotation.y = sd > 0 ? 0 : Math.PI; pl.userData.noFocus = true; root.add(pl); }
      return arm;
    };
    hang(-3.5, '김제빵', '#6a3424'); hang(4.5, '스매시 카페', '#2a4a3a'); hang(-11, '장난감', '#5a1e3a');
    // 가로등 (길 양쪽, 젖은 길에 길게 비침)
    const lamps = [[-6.9, -4.5, 1], [6.9, 4.5, 1], [-6.9, 9.5], [6.9, -9.5], [-9, -20], [cx(-20) + 7, -24], [cx(20) + 7, 20], [cx(22) - 7, 24]];
    for (const [x, z, l] of lamps) { lampFx.push(lampPost(root, x, z, 3.6, !!l)); glows.push(floorGlow(root, x * 0.8, z, 0xffb85a, 2.2, 10, 0.75), floorGlow(root, x * 0.9, z, 0xffc070, 4, 4, 0.4)); }
    // 가게 불빛도 길에 번짐
    for (let z = -14; z <= 14; z += 4.5) glows.push(floorGlow(root, 5.0, z + 1, 0xffa850, 2.2, 6, 0.4));
    // A팀 쪽 끝(-z): 길이 휘는 곳에 큰 트리 + 뒤로 집들
    starFx = bigTree(root, rnd, bulbs, -3.8, -32, 2.05); // 꼭대기 별까지 경기 화면에 보이게 (스매시 득점 때 별이 번쩍)
    glows.push(floorGlow(root, -2.2, -26, 0xffd080, 4, 10, 0.4));
    for (let x = -26; x <= 2; x += 7) addHouse(shopHouse(rnd, bulbs, 6, 5 + rnd() * 3, 6, { shop: false, z: -44 }), x, -44 - rnd() * 3, 0);
    // B팀 쪽 끝(+z): 눈사람 + 간판 + 트리
    snowman(root, 3.6, 19, Math.PI + 0.4);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: textTex('❄ 메리 크리스마스 ❄', { w: 640, h: 150, bg: '#1d3b2a', color: '#ffe08a', font: 'bold 66px sans-serif', border: '#c99a3a' }) }));
    sign.rotation.y = Math.PI; sign.position.set(cx(16) + 8, 2.7, 16.5); sign.userData.noFocus = true; root.add(sign);
    for (const dx of [-1.5, 1.5]) addBox(root, 0.1, 2.7, 0.1, flat(0x5b3a2e), cx(16) + 8 + dx, 1.35, 16.55);
    root.add(pineTree(rnd, bulbs, 5, 24, 1.8, 40, MULTI));
    for (let x = -4; x <= 26; x += 7) addHouse(shopHouse(rnd, bulbs, 6, 5 + rnd() * 3, 6, { shop: false, z: 40 }), x, 40 + rnd() * 3, Math.PI);
    near = lamps.slice(0, 2);
    crowd = [4.2, 5.0];
    clearAt = (x, z) => Math.abs(x - cx(z)) > 22;
  }

  // 먼 소나무 숲 (공통)
  for (let i = 0; i < 60; i++) {
    const a = rnd() * Math.PI * 2, d = 48 + rnd() * 50;
    if (!clearAt(Math.cos(a) * d, Math.sin(a) * d * 1.2)) continue;
    root.add(pineTree(rnd, bulbs, Math.cos(a) * d, Math.sin(a) * d * 1.2, 1.8 + rnd() * 1.8, 0));
  }

  const bl = bulbs.build(0.2);
  root.add(bl.group);
  for (const g of glows) g.userData.op = g.material.opacity;
  const santa = makeSleigh(root);
  const burst = makeBurst(root);
  const show = makeSmashShow({ lampFx, glows, root, tree: starFx, aur, santa, burst });
  tickers.push((t) => { show.tick(t); bl.tick(t, show.bulbLevel); });

  // 눈밭 반짝이
  const sparkIn = (x, z) => x < -8 || x > 7.2;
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
    fog: [36, 200],
    far: 340,
    light: { hemi: P.hemi, sun: ['#c8d8ff', 1.0, [-5, 9, -3]] },
    // 스매시 득점 연출 신호 (scene.js arenaFx ← game.js): 'charge' {k} · 'launch' · 'score' {side, z, smash, big}
    fx: (type, info) => show.fx(type, info),
    // 몰입 정도 k (scene.js setFocus: 랠리가 길수록·스매시 멈춤) → 배경음악이 먹먹해지고 작아짐
    setFocus(k) { focusK = k; },
    tick(t, dt) {
      // 🎵 로비 음악과 같은 곡 (music.js). 장면에 올라가 보일 때만 (합치기 준비로 tick을 미리 돌릴 땐 안 틂)
      if (root.parent && root.visible) wantMusic('snow', { muffle: focusK, duck: show.duck() });
      for (const f of tickers) f(t, dt);
      snow.tick(t, dt); snowBig.tick(t, dt);
      if (starFx) { starFx.glow.scale.setScalar(2.4 * 2.4 * (0.9 + Math.sin(t * 2) * 0.1) * (1 + 2.2 * show.starFlash)); starFx.star.rotation.y = Math.sin(t * 0.6) * 0.4 + show.starSpin; }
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

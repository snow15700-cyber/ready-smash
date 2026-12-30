// 🏠 내 집 3-5단계 🛋️ 새 가구 시안 (docs/dev/home.md 3-5 · 참고 그림 docs/dev/ref/home/N-1·N-2·N-3)
// 생활 가구 8 + 🏓 탁구장 세트 5 + ❄️ 겨울 오두막 세트 5. 규칙은 furniture.js와 같음:
//   크기 = 0.5m 칸(w·d·h, m) · 원점 = 바닥 칸 가운데 · 앞 = +z · wall = 벽 가구(원점 = 벽면 위 가운데, 높이 1.55m)
//   hang = 천장에 매다는 가구(원점은 바닥, 바닥 칸은 차지하지 않음 — 놓는 규칙은 아직 안 정함)
// furniture.js FURNITURE 목록 끝에 붙음(가구점·꾸미기). set = 'pong' 🏓 탁구장 · 'winter' ❄️ 겨울 오두막 (세트 묶음은 rules.js SETS).
import * as THREE from 'three';
import { canvasTex, seeded } from '../../arena-kit.js';
import { rbox, toon, glassMat } from './homeBuild.js';
import { makeTvScreen } from './furnTv.js';
import { C, cyl, ball, lathe, archPanel } from './furnKit.js';

const K = { coral: 0xe9806e, coralDark: 0xcf6656, pillow: 0xf3e4c4, teal: 0x8ec9cf, tvBlue: 0x6fa6b8, stone: 0xb9b4ad, stone2: 0xa29d97, stone3: 0xcac5bd, knit: 0xd9645a, fur: 0xf7f3ea, log: 0x9a6a42, logEnd: 0xe8c99a, netTeal: 0x3f9a8f, board: 0x4f7fbf };

// 시계 바늘 (지금 시각을 따라감) — face = 바늘을 붙일 그룹(앞 = +z), r = 바늘 길이 기준
function clockHands(face, r, z, col = 0x2b2a33) {
  const m = toon(col);
  const mk = (len, w) => { const p = new THREE.Group(); p.userData.live = true; p.position.z = z; face.add(p); const h = rbox(p, w, len, 0.012, m, 0, len / 2 - w / 2, 0, 0.004); h.castShadow = false; return p; };
  const hh = mk(r * 0.5, r * 0.09), mm = mk(r * 0.75, r * 0.07);
  ball(face, r * 0.08, toon(C.red), 0, 0, z + 0.008, 8);
  return () => { const d = new Date(), mi = d.getMinutes() + d.getSeconds() / 60, ho = (d.getHours() % 12) + mi / 60; mm.rotation.z = -mi / 60 * Math.PI * 2; hh.rotation.z = -ho / 12 * Math.PI * 2; };
}
function ticks(face, r, z, m) {
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, big = i % 3 === 0; const t = rbox(face, big ? 0.016 : 0.01, big ? r * 0.18 : r * 0.12, 0.006, m, Math.sin(a) * r * 0.8, Math.cos(a) * r * 0.8, z, 0.002); t.rotation.z = -a; t.castShadow = false; }
}
// 둥근 쿠션 (위가 볼록한 상자)
const cushion = (p, w, h, d, m, x, y, z) => rbox(p, w, h, d, m, x, y, z, Math.min(h, d, w) * 0.45);
// 비스듬한 나무 다리
function legs(p, m, xs, zs, h, r = 0.028, splay = 0) {
  for (const x of xs) for (const z of zs) { const l = cyl(p, r, r * 0.8, h, m, x, h / 2, z, 8); l.rotation.z = -Math.sign(x) * splay; l.rotation.x = Math.sign(z) * splay; }
}
// 그물 무늬 (투명 바탕 + 격자)
function netTex(cols, rows, color) {
  const t = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256); g.strokeStyle = color; g.lineWidth = 7;
    for (let i = 0; i <= cols; i++) { const x = 4 + i * (248 / cols); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let i = 0; i <= rows; i++) { const y = 4 + i * (248 / rows); g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  });
  return t;
}
// 뜨개 무늬 (V자 줄)
function knitTex() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#d9645a'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#c24f47'; g.lineWidth = 4;
    for (let x = 0; x < 128; x += 16) for (let y = -8; y < 136; y += 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 8); g.lineTo(x + 16, y); g.stroke(); }
  });
}
// 돌 쌓은 면: 앞(+z) 면에 둥근 돌을 엇갈려 붙임. cut(x, y) = true면 그 자리는 비움(난로 입구)
function stoneFace(p, w, h, y0, z, cut, seed, side = 0) {
  const r = seeded(seed), cols = [K.stone, K.stone2, K.stone3];
  const sw = 0.19, sh = 0.13;
  for (let row = 0, y = y0 + sh / 2; y < y0 + h - 0.02; row++, y += sh + 0.012) {
    for (let x = -w / 2 + (row % 2 ? sw * 0.25 : sw * 0.75) - sw / 2; x < w / 2 - 0.02; x += sw + 0.012) {
      const x0 = Math.max(-w / 2 + 0.01, x - sw / 2), x1 = Math.min(w / 2 - 0.01, x + sw / 2), cx = (x0 + x1) / 2, cw = x1 - x0;
      if (cw < 0.05 || (cut && cut(cx, y))) continue;
      const hh = Math.min(sh, y0 + h - y + sh / 2 - 0.01);
      const s = rbox(p, cw - 0.006, hh - 0.006, 0.05, toon(cols[Math.floor(r() * 3)]), 0, y, 0, 0.022);
      if (side) { s.rotation.y = Math.PI / 2 * side; s.position.set(z * side, y, cx * side); } else s.position.set(cx, y, z);
    }
  }
}
// 불꽃 (위로 갈수록 가는 원뿔 몇 개, 일렁임)
function fire(p, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const flames = [];
  for (const [fx, fz, h, col, k] of [[0, 0, 0.26, 0xff8a2a, 0], [-0.07, 0.02, 0.18, 0xffb23e, 1], [0.07, 0.01, 0.2, 0xffb23e, 2], [0, 0.03, 0.14, 0xffe38a, 3]]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, h * s, 7), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 }));
    f.position.set(fx * s, h * s / 2, fz * s); g.add(f); flames.push([f, k, h * s]);
  }
  for (const a of [-0.5, 0.5]) { const l = cyl(g, 0.025, 0.025, 0.24 * s, toon(K.log), 0, 0.02, 0, 8); l.rotation.set(0, a, Math.PI / 2); }
  const light = new THREE.PointLight(0xffa04a, 0.6, 3, 2); light.position.y = 0.25 * s; g.add(light);
  p.userData.lamp = (v) => { for (const [f] of flames) { f.visible = v > 0.02; f.userData.v = v; } }; // 🔥 불 피우고 끄기 (homeLight.js)
  return (t) => { for (const [f, k, h] of flames) { const v = 1 + Math.sin(t * (7 + k) + k * 1.7) * 0.12 + Math.sin(t * 13 + k) * 0.06; const q = f.userData.v ?? 1; f.scale.set(0.4 + 0.6 * q, v * q || 1e-3, 0.4 + 0.6 * q); f.position.y = h * v * q / 2; } const i = 0.55 + Math.sin(t * 9) * 0.08; if (light.userData.run) light.userData.flick = i / 0.6; else light.intensity = i; }; // run = 집 화면(homeLight.js가 밝기를 정함)
}

export const NEW_BUILD = {
  // ── 생활 가구 8 ──────────────────────────────
  // 🛋️ 2인 소파 (1.5 × 1.0) — 산호색 · 둥근 팔걸이 · 크림 쿠션 2개
  sofa(g) {
    const m = toon(K.coral), md = toon(K.coralDark), w = toon(C.woodDark);
    legs(g, w, [-0.6, 0.6], [-0.3, 0.3], 0.1, 0.03);
    rbox(g, 1.42, 0.22, 0.8, md, 0, 0.21, 0, 0.06); // 받침
    for (const sx of [-1, 1]) cushion(g, 0.6, 0.14, 0.56, m, sx * 0.31, 0.38, 0.08); // 앉는 쿠션
    for (const sx of [-1, 1]) { const b = cushion(g, 0.62, 0.42, 0.18, m, sx * 0.31, 0.58, -0.3); b.rotation.x = -0.12; } // 등 쿠션
    for (const sx of [-1, 1]) { rbox(g, 0.18, 0.4, 0.82, m, sx * 0.66, 0.32, 0, 0.08); cyl(g, 0.1, 0.1, 0.82, m, sx * 0.66, 0.52, 0, 14).rotation.x = Math.PI / 2; } // 팔걸이(둥글게 말림)
    const pm = toon(K.pillow);
    for (const [x, rz] of [[-0.38, 0.35], [0.32, -0.25]]) { const p = cushion(g, 0.3, 0.28, 0.1, pm, x, 0.58, -0.14); p.rotation.set(-0.25, 0, rz); }
  },
  // ☕ 낮은 둥근 탁자 (1.0 × 1.0) — 다리 4개 · 머그잔과 받침
  coffeeTable(g) {
    const w = toon(C.wood);
    legs(g, w, [-0.26, 0.26], [-0.26, 0.26], 0.38, 0.035, 0.12);
    cyl(g, 0.44, 0.44, 0.06, w, 0, 0.41, 0, 32);
    rbox(g, 0.13, 0.012, 0.13, toon(C.ball), 0.16, 0.446, 0.08, 0.004);
    const mug = new THREE.Group(); g.add(mug); g.userData.mug = mug; // 누가 들고 마시는 동안 숨김 (furnPlay.js)
    lathe(mug, [[0.001, 0], [0.045, 0], [0.05, 0.02], [0.05, 0.09], [0.042, 0.09], [0.04, 0.02], [0.001, 0.02]], toon(C.cream), 0.16, 0.452, 0.08, 16);
    cyl(mug, 0.04, 0.04, 0.005, toon(0x6b4226), 0.16, 0.53, 0.08, 14);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 12, Math.PI), toon(C.cream)); h.position.set(0.21, 0.5, 0.08); h.rotation.z = -Math.PI / 2; mug.add(h);
  },
  // 📚 책장 (1.0 × 0.5, 높이 1.6) — 3칸 · 알록달록 책(세운 것·눕힌 것)
  // 📚 도감 책장 (6-2, 12/18 사용자: 책장을 도감 책장으로) — 3칸 나무 책장 · 낚시 도감을 채운 만큼 책이 아래 칸부터 꽂힘(물고기 띠)
  //   data.dex = { got, total } · 다 채우면 맨 위에 금빛 책 + 반짝 · 하나도 없으면 빈 칸에 작은 물고기 인형 하나 · 위에 작은 어항
  bookshelf(g, data) {
    const w = toon(C.wood), wd = toon(C.woodDark), W = 0.9, H = 1.6, D = 0.4;
    for (const sx of [-1, 1]) rbox(g, 0.05, H, D, w, sx * (W / 2 - 0.025), H / 2, 0, 0.02);
    rbox(g, W, 0.05, D, w, 0, H - 0.025, 0, 0.02); rbox(g, W, 0.08, D, w, 0, 0.04, 0, 0.02);
    rbox(g, W - 0.04, H - 0.06, 0.02, wd, 0, H / 2, -D / 2 + 0.01, 0.005);
    const shelves = [0.08, 0.58, 1.08];
    for (const y of shelves.slice(1)) rbox(g, W - 0.08, 0.04, D - 0.04, w, 0, y, 0, 0.01);
    const cols = [C.red, C.blue, 0xe8a23c, C.mint, 0x8fb8de, 0xf2b294, 0x5c8fd0, 0x3f9a8f];
    const dx = data?.dex || { got: 0, total: 1 }, full = dx.total > 0 && dx.got >= dx.total;
    const PER = 9, n = Math.round(Math.min(1, dx.got / Math.max(1, dx.total)) * PER * 3);
    const r = seeded(21), band = toon(0xfbf3e2), fishM = toon(0x2f3d5c);
    let left = n;
    shelves.forEach((y0) => {
      let x = -W / 2 + 0.07;
      const k = Math.min(PER, left); left -= k;
      for (let i = 0; i < k; i++) {
        const bw = 0.06 + r() * 0.025, bh = 0.27 + r() * 0.12, gold = full && y0 === shelves[2] && i === k - 1;
        const col = gold ? C.gold : cols[Math.floor(r() * cols.length)];
        rbox(g, bw, bh, 0.26, toon(col), x + bw / 2, y0 + 0.02 + bh / 2, 0.02, 0.01);
        rbox(g, bw + 0.002, 0.035, 0.262, band, x + bw / 2, y0 + 0.02 + bh * 0.62, 0.02, 0.004); // 등의 흰 띠
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 3), gold ? toon(0xb5781f) : fishM); f.rotation.z = Math.PI / 2; f.position.set(x + bw / 2, y0 + 0.02 + bh * 0.62, 0.152); f.userData.ns = true; g.add(f); // 띠 위 작은 물고기
        x += bw + 0.006;
      }
    });
    if (!n) { // 빈 책장: 물고기 인형 하나
      const fx = 0, fy = shelves[0] + 0.02;
      ball(g, 0.06, toon(0xff9a5a), fx, fy + 0.07, 0.02, 12).scale.set(1.4, 0.9, 0.6);
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 4), toon(0xff9a5a)); t.rotation.z = -Math.PI / 2; t.position.set(fx - 0.11, fy + 0.07, 0.02); g.add(t);
    }
    // 위: 작은 어항
    const bx = 0.22, by = H;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 12, 0, Math.PI * 2, 0.5, Math.PI - 0.5), glassMat()); bowl.position.set(bx, by + 0.09, 0.02); g.add(bowl);
    const water = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55 - 0.5), new THREE.MeshBasicMaterial({ color: 0x8fd3f0, transparent: true, opacity: 0.55 })); water.position.copy(bowl.position); g.add(water);
    const gf = ball(g, 0.025, toon(0xff8a3d), bx, by + 0.07, 0.02, 8); gf.scale.set(1.4, 0.9, 0.7); gf.userData.ns = true;
    const ticks = [(t) => { gf.position.x = bx + Math.sin(t * 0.9) * 0.04; gf.rotation.y = Math.cos(t * 0.9) > 0 ? 0 : Math.PI; }];
    if (full) { // 다 채움: 금빛 반짝
      const sp = new THREE.PointLight(0xffd25a, 0.25, 1.2, 2); sp.position.set(0.3, shelves[2] + 0.3, 0.3); g.add(sp);
      ticks.push((t) => { sp.intensity = 0.2 + Math.sin(t * 2) * 0.08; });
    }
    g.userData.tick = (t) => { for (const f of ticks) f(t); };
  },
  // 🧥 옷걸이 (0.5 × 0.5, 높이 1.7) — 둥근 받침 · 가지 4개 · 줄무늬 목도리 · 모자
  coatRack(g) {
    const w = toon(C.wood);
    lathe(g, [[0.001, 0], [0.2, 0], [0.21, 0.03], [0.18, 0.05], [0.05, 0.07], [0.001, 0.07]], w, 0, 0, 0);
    cyl(g, 0.03, 0.035, 1.6, w, 0, 0.85, 0, 10);
    ball(g, 0.055, w, 0, 1.68, 0);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4, arm = new THREE.Group(); arm.position.y = 1.5; arm.rotation.y = a; g.add(arm);
      const c = cyl(arm, 0.016, 0.02, 0.2, w, 0, 0.06, 0.08, 6); c.rotation.x = 0.9; ball(arm, 0.025, w, 0, 0.13, 0.16, 8);
    }
    // 목도리 (왼쪽 앞 가지에 걸림): 줄무늬 조각을 아래로
    const sc = new THREE.Group(); sc.position.set(-0.12, 1.55, 0.1); sc.rotation.y = -Math.PI / 4; g.add(sc);
    const sm = [toon(0x7fb2d6), toon(0xe9806e)];
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) rbox(sc, 0.1, 0.07, 0.03, sm[i % 2], sx * 0.055, -0.04 - i * 0.07, sx * 0.01, 0.01);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) cyl(sc, 0.004, 0.004, 0.06, sm[1], sx * 0.055 - 0.03 + i * 0.02, -0.7, 0, 4);
    // 모자 (오른쪽 가지)
    const cap = new THREE.Group(); cap.position.set(0.15, 1.56, 0.1); cap.rotation.set(0.3, Math.PI / 4, -0.5); g.add(cap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(C.cream)); dome.scale.y = 0.85; cap.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14, 1, false, -Math.PI / 2, Math.PI), toon(K.coral)); brim.position.set(0, 0.005, 0.06); brim.scale.z = 0.9; cap.add(brim);
    ball(cap, 0.015, toon(K.coral), 0, 0.085, 0, 8);
  },
  // 📺 TV장 (1.0 × 0.5) — 나무 장 · 가운데 열린 칸 · 위에 동그란 옛날 TV(안테나)
  tvStand(g) {
    const w = toon(C.wood), wd = toon(C.woodDark);
    legs(g, w, [-0.42, 0.42], [-0.16, 0.16], 0.08, 0.025);
    rbox(g, 0.98, 0.36, 0.44, w, 0, 0.26, 0, 0.03);
    rbox(g, 1.0, 0.04, 0.46, w, 0, 0.45, 0, 0.015);
    rbox(g, 0.28, 0.26, 0.04, toon(0x9b7148), 0, 0.26, 0.205, 0.01); // 열린 칸(안쪽 어둡게)
    rbox(g, 0.26, 0.02, 0.06, w, 0, 0.26, 0.2, 0.005);
    for (const sx of [-1, 1]) { rbox(g, 0.3, 0.28, 0.02, wd, sx * 0.32, 0.26, 0.225, 0.01); rbox(g, 0.015, 0.08, 0.02, toon(C.woodDark - 0x101010), sx * 0.2, 0.26, 0.24, 0.005); }
    // TV
    const tv = new THREE.Group(); tv.position.set(0, 0.47, 0.02); g.add(tv);
    rbox(tv, 0.56, 0.42, 0.36, toon(K.tvBlue), 0, 0.23, 0, 0.09);
    rbox(tv, 0.36, 0.3, 0.04, toon(0x4c5459), -0.06, 0.24, 0.17, 0.06);
    const scr = makeTvScreen(0.31, 0.25); scr.mesh.position.set(-0.06, 0.24, 0.1925); tv.add(scr.mesh); scr.light.position.set(-0.06, 0.3, 0.55); tv.add(scr.light); g.userData.lamp = (v) => { scr.lamp(v); gl.visible = v < 0.5; }; // 켜고 끄기 = homeLight.js (켜지면 유리 반사 조각은 숨김)
    const gl = rbox(tv, 0.12, 0.08, 0.01, new THREE.MeshBasicMaterial({ color: 0x7d878d }), -0.15, 0.32, 0.19, 0.03); gl.rotation.z = 0.4;
    for (const [y, col] of [[0.32, C.ball], [0.24, C.ball]]) ball(tv, 0.022, toon(col), 0.19, y, 0.18, 8);
    for (let i = 0; i < 3; i++) rbox(tv, 0.06, 0.008, 0.01, toon(0x4c7d8e), 0.19, 0.14 - i * 0.022, 0.18, 0.003);
    for (const sx of [-1, 1]) { const a = cyl(tv, 0.006, 0.006, 0.26, toon(0x7c8a92), sx * 0.06, 0.55, -0.02, 5); a.rotation.z = -sx * 0.45; ball(tv, 0.018, toon(0x7c8a92), sx * 0.115, 0.66, -0.02, 8); }
    ball(tv, 0.04, toon(0x7c8a92), 0, 0.44, -0.02, 10);
  },
  // 🗄️ 서랍장 (0.5 × 0.5, 높이 0.9) — 서랍 3칸 · 빨강·파랑·주황 손잡이
  drawers(g) {
    const w = toon(C.wood), wd = toon(C.woodDark);
    legs(g, wd, [-0.19, 0.19], [-0.17, 0.17], 0.07, 0.022);
    rbox(g, 0.48, 0.78, 0.44, w, 0, 0.46, 0, 0.03);
    rbox(g, 0.52, 0.05, 0.48, w, 0, 0.87, 0, 0.02);
    [[0.7, C.red], [0.46, C.blue], [0.22, C.ball]].forEach(([y, col]) => { rbox(g, 0.42, 0.21, 0.03, wd, 0, y, 0.215, 0.02); ball(g, 0.024, toon(col), 0, y, 0.24, 10); });
  },
  // 🍽️ 식탁 세트 (1.5 × 1.5) — 둥근 식탁 + 하늘색 방석 의자 3개
  dining(g) {
    const w = toon(C.wood);
    cyl(g, 0.045, 0.06, 0.66, w, 0, 0.33, 0, 10);
    for (let i = 0; i < 3; i++) { const f = cyl(g, 0.022, 0.022, 0.32, w, 0, 0.03, 0, 6); f.rotation.set(0, i / 3 * Math.PI * 2, Math.PI / 2); f.position.set(Math.cos(i / 3 * Math.PI * 2) * 0.13, 0.03, -Math.sin(i / 3 * Math.PI * 2) * 0.13); }
    cyl(g, 0.38, 0.38, 0.05, w, 0, 0.68, 0, 32);
    for (const a of [Math.PI * 0.95, Math.PI * 0.25, -Math.PI * 0.4]) {
      const c = new THREE.Group(); c.position.set(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55); c.rotation.y = a + Math.PI; g.add(c);
      legs(c, w, [-0.14, 0.14], [-0.14, 0.14], 0.38, 0.022);
      rbox(c, 0.36, 0.04, 0.36, w, 0, 0.4, 0, 0.015);
      cushion(c, 0.32, 0.05, 0.32, toon(0x86b6d4), 0, 0.44, 0.01);
      for (const sx of [-1, 1]) rbox(c, 0.035, 0.42, 0.035, w, sx * 0.15, 0.6, -0.16, 0.012);
      archPanel(c, 0.34, 0.14, 0.04, 0.04, w, 0, 0.66, -0.16);
    }
  },
  // 🕰️ 벽시계 (벽 가구, 폭 0.5) — 산호색 테 · 하늘색 바깥 · 지금 시각
  wallClock(g) {
    const R = 0.22;
    const rim = cyl(g, R, R, 0.07, toon(0x86b6d4), 0, 0, 0.035, 32); rim.rotation.x = Math.PI / 2;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(R - 0.01, 0.022, 8, 40), toon(K.coral)); r2.position.z = 0.07; g.add(r2);
    const face = cyl(g, R - 0.025, R - 0.025, 0.01, toon(C.cream), 0, 0, 0.07, 32); face.rotation.x = Math.PI / 2;
    const fg = new THREE.Group(); g.add(fg);
    ticks(fg, R - 0.03, 0.078, toon(0x2b2a33));
    g.userData.tick = clockHands(fg, R - 0.03, 0.082);
  },

  // ── 🏓 탁구장 세트 5 ──────────────────────────
  // 🏓 탁구대 낮은 탁자 (1.5 × 1.0) — 파란 윗면 · 흰 테두리·가운데 줄 · 작은 네트
  ppTable(g) {
    const w = toon(C.wood), top = toon(C.blue), wh = toon(C.white);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(g, 0.07, 0.36, 0.07, w, sx * 0.6, 0.18, sz * 0.36, 0.015);
    for (const sz of [-1, 1]) rbox(g, 1.18, 0.07, 0.04, w, 0, 0.28, sz * 0.36, 0.01);
    for (const sx of [-1, 1]) rbox(g, 0.04, 0.07, 0.7, w, sx * 0.6, 0.28, 0, 0.01);
    rbox(g, 1.42, 0.06, 0.9, top, 0, 0.39, 0, 0.015);
    for (const sz of [-1, 1]) rbox(g, 1.42, 0.004, 0.025, wh, 0, 0.422, sz * 0.437, 0.001);
    for (const sx of [-1, 1]) rbox(g, 0.025, 0.004, 0.9, wh, sx * 0.697, 0.422, 0, 0.001);
    rbox(g, 1.4, 0.004, 0.012, wh, 0, 0.422, 0, 0.001); // 가운데 줄 (긴 쪽)
    // 네트 (짧은 쪽 가운데를 가로지름)
    for (const sz of [-1, 1]) cyl(g, 0.012, 0.012, 0.13, toon(0x55595e), 0, 0.485, sz * 0.47, 6);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.1), new THREE.MeshToonMaterial({ map: netTex(16, 3, '#e8eef2'), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    net.position.set(0, 0.475, 0); net.rotation.y = Math.PI / 2; g.add(net);
    rbox(g, 0.012, 0.014, 0.94, wh, 0, 0.53, 0, 0.004);
  },
  // 🥅 네트 칸막이 (1.0 × 0.5, 높이 1.4) — 나무 기둥 2개 · 큰 그물 · 위 흰 띠
  netDivider(g) {
    const w = toon(C.wood), W = 0.92, H = 1.3;
    for (const sx of [-1, 1]) { rbox(g, 0.07, H, 0.07, w, sx * W / 2, H / 2 + 0.03, 0, 0.02); rbox(g, 0.1, 0.07, 0.42, w, sx * W / 2, 0.035, 0, 0.025); ball(g, 0.04, w, sx * W / 2, H + 0.06, 0, 10); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.07, H - 0.2), new THREE.MeshToonMaterial({ map: netTex(12, 15, '#3f9a8f'), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    net.position.set(0, (H - 0.2) / 2 + 0.12, 0); g.add(net);
    rbox(g, W - 0.07, 0.06, 0.03, toon(C.white), 0, H - 0.05, 0, 0.012);
    rbox(g, W - 0.07, 0.02, 0.02, toon(K.netTeal), 0, 0.12, 0, 0.006);
  },
  // 💡 탁구공 등 (천장에 매닮, 바닥 칸 없음) — 빛나는 주황 공 · 나무 꼭지 · 줄
  ballLamp(g) {
    const top = 2.6, cy = 1.95, R = 0.2;
    cyl(g, 0.07, 0.07, 0.03, toon(C.wood), 0, top - 0.015, 0, 14);
    cyl(g, 0.006, 0.006, top - cy - R, toon(0x8a8f96), 0, (top + cy + R) / 2, 0, 5);
    lathe(g, [[0.001, 0.07], [0.025, 0.07], [0.05, 0.03], [0.06, 0], [0.001, 0]], toon(C.wood), 0, cy + R - 0.015, 0, 16);
    const bm = new THREE.MeshToonMaterial({ color: 0xff9440, emissive: 0xff6a10, emissiveIntensity: 0.16 });
    const b = ball(g, R, bm, 0, cy, 0, 24); b.userData.ns = true;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,210,140,0.55)'); gr.addColorStop(1, 'rgba(255,210,140,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }));
    halo.scale.set(0.9, 0.9, 1); halo.position.y = cy; g.add(halo);
    const pl = new THREE.PointLight(0xffb066, 0.5, 2.8, 2); pl.position.y = cy - 0.1; g.add(pl);
    const c0 = new THREE.Color(0xd9803f), c1 = new THREE.Color(0xff9440); // 💡 켜고 끄기 (homeLight.js)
    g.userData.lamp = (v, k) => { bm.emissiveIntensity = v * (0.16 + 0.4 * k); bm.color.copy(c0).lerp(c1, v); halo.material.opacity = v; halo.visible = v > 0.01; };
  },
  // 🪑 탁구채 의자 (1.0 × 1.0) — 나무 팔걸이 의자 · 하늘색 방석 · 등받이 = 큰 빨간 탁구채
  paddleChair(g) {
    const w = toon(C.wood);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = rbox(g, 0.06, 0.62, 0.06, w, sx * 0.3, 0.31, sz * 0.26, 0.015); l.rotation.z = sx * 0.04; }
    rbox(g, 0.66, 0.06, 0.6, w, 0, 0.36, 0, 0.02);
    for (const sx of [-1, 1]) { rbox(g, 0.08, 0.05, 0.66, w, sx * 0.33, 0.64, 0, 0.02); rbox(g, 0.05, 0.25, 0.05, w, sx * 0.33, 0.5, 0.26, 0.015); }
    cushion(g, 0.58, 0.12, 0.54, toon(K.teal), 0, 0.45, 0.02);
    // 등받이 = 탁구채 (손잡이가 방석 뒤로 꽂힘)
    const pd = new THREE.Group(); pd.position.set(0, 0.42, -0.24); pd.rotation.x = -0.18; g.add(pd);
    rbox(pd, 0.1, 0.36, 0.06, w, 0, 0.16, 0, 0.025);
    const face = cyl(pd, 0.3, 0.3, 0.05, toon(C.red), 0, 0.6, 0, 36); face.rotation.x = Math.PI / 2; face.scale.z = 1.08;
    const back = cyl(pd, 0.302, 0.302, 0.025, toon(0x2b2a33), 0, 0.6, -0.03, 36); back.rotation.x = Math.PI / 2; back.scale.z = 1.08;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.012, 6, 48), toon(C.wood)); rim.position.set(0, 0.6, -0.012); rim.scale.y = 1.08; pd.add(rim);
    rbox(pd, 0.14, 0.12, 0.07, w, 0, 0.33, 0.005, 0.03);
  },
  // 🔢 넘기는 점수판 시계 (벽 가구, 폭 1.0) — 파란 판 · 흰 숫자 카드 2장(빈칸) · 위에 작은 시계
  scoreClock(g) {
    const w = toon(C.wood);
    rbox(g, 0.86, 0.56, 0.05, w, 0, -0.06, 0.025, 0.04);
    rbox(g, 0.76, 0.46, 0.02, toon(K.board), 0, -0.06, 0.055, 0.02);
    for (const sx of [-1, 1]) {
      const x = sx * 0.18;
      rbox(g, 0.26, 0.32, 0.03, toon(C.cream), x, -0.1, 0.08, 0.012);
      rbox(g, 0.25, 0.04, 0.025, toon(0xe8dcc4), x, -0.27, 0.085, 0.008);
      for (const rx of [-0.06, 0.06]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14), toon(0x9aa2aa)); r.position.set(x + rx, 0.07, 0.085); r.rotation.y = Math.PI / 2; g.add(r); }
    }
    // 위 시계
    const c = new THREE.Group(); c.position.set(0, 0.3, 0); g.add(c);
    const rim = cyl(c, 0.13, 0.13, 0.07, w, 0, 0, 0.04, 28); rim.rotation.x = Math.PI / 2;
    const face = cyl(c, 0.105, 0.105, 0.01, toon(C.cream), 0, 0, 0.078, 28); face.rotation.x = Math.PI / 2;
    ticks(c, 0.1, 0.085, toon(0x2b2a33));
    g.userData.tick = clockHands(c, 0.1, 0.089);
  },

  // ── ❄️ 겨울 오두막 세트 5 ─────────────────────
  // 🔥 돌 벽난로 (1.0 × 0.5, 높이 1.6) — 둥근 돌 · 아치 입구 · 일렁이는 불 · 나무 선반(초·오너먼트) · 굴뚝
  fireplace(g) {
    const W = 0.96, D = 0.46, H = 0.95;
    rbox(g, W - 0.04, H, D - 0.04, toon(K.stone2), 0, H / 2, 0, 0.04);
    const cut = (x, y) => Math.abs(x) < 0.27 && y < 0.6;
    stoneFace(g, W, H, 0, D / 2 - 0.01, cut, 3);
    for (const s of [-1, 1]) stoneFace(g, D, H, 0, W / 2 - 0.01, null, 4 + s, s);
    rbox(g, 0.46, 0.5, 0.02, toon(0x3b2b25), 0, 0.3, D / 2 - 0.005, 0.01); // 입구 안쪽(어두운 판)
    archPanel(g, 0.46, 0.01, 0.02, 0.06, toon(0x3b2b25), 0, 0.545, D / 2 - 0.005);
    rbox(g, 1.0, 0.06, 0.16, toon(K.stone3), 0, 0.03, D / 2 + 0.06, 0.03); // 앞 돌 턱
    g.userData.tick = fire(g, 0, 0.07, D / 2 + 0.05, 0.9);
    // 나무 선반
    rbox(g, 1.08, 0.08, 0.56, toon(C.woodDark), 0, H + 0.04, 0.02, 0.02);
    // 굴뚝 (위로 좁아짐)
    const CH = 0.55, CW = 0.5;
    rbox(g, CW - 0.04, CH, 0.3, toon(K.stone2), 0, H + 0.08 + CH / 2, -0.06, 0.04);
    stoneFace(g, CW, CH, H + 0.08, 0.09, null, 9);
    rbox(g, CW + 0.02, 0.06, 0.34, toon(K.stone3), 0, H + 0.08 + CH, -0.06, 0.02);
    rbox(g, CW - 0.16, 0.02, 0.16, toon(0x55504a), 0, H + 0.08 + CH + 0.03, -0.06, 0.005);
    // 초 · 오너먼트
    const cx = -0.36, cy = H + 0.08;
    cyl(g, 0.06, 0.065, 0.015, toon(C.cream), cx, cy + 0.008, 0.14, 14);
    cyl(g, 0.035, 0.035, 0.09, toon(0xf6dca0), cx, cy + 0.06, 0.14, 12);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 6), new THREE.MeshBasicMaterial({ color: 0xffc04a })); fl.position.set(cx, cy + 0.13, 0.14); g.add(fl); { const lamp = g.userData.lamp; g.userData.lamp = (v, k) => { lamp(v, k); fl.visible = v > 0.5; }; }
    ball(g, 0.055, toon(0x6fa6c8), 0.38, cy + 0.06, 0.1, 14); cyl(g, 0.015, 0.015, 0.02, toon(C.gold), 0.38, cy + 0.12, 0.1, 6);
  },
  // 🪑 흔들의자 (0.5 × 1.0) — 나무 살 등받이 · 빨간 뜨개 담요 · 앉으면 흔들림
  rockingChair(g) {
    const w = toon(C.wood), R = new THREE.Group(); g.add(R);
    const rc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.1, -0.44), new THREE.Vector3(0, -0.06, 0), new THREE.Vector3(0, 0.1, 0.44));
    for (const sx of [-1, 1]) { const rk = new THREE.Mesh(new THREE.TubeGeometry(rc, 24, 0.025, 6), w); rk.position.set(sx * 0.2, 0.04, 0); R.add(rk); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(R, 0.022, 0.022, 0.38, w, sx * 0.2, 0.25, sz * 0.18, 8);
    rbox(R, 0.48, 0.05, 0.46, w, 0, 0.44, 0, 0.02);
    // 등받이 (뒤로 살짝 누움)
    const bk = new THREE.Group(); bk.position.set(0, 0.46, -0.21); bk.rotation.x = -0.2; R.add(bk);
    for (const sx of [-1, 1]) cyl(bk, 0.025, 0.025, 0.66, w, sx * 0.21, 0.33, 0, 8);
    rbox(bk, 0.5, 0.08, 0.05, w, 0, 0.64, 0, 0.02);
    for (let i = -2; i <= 2; i++) cyl(bk, 0.012, 0.012, 0.52, w, i * 0.07, 0.34, 0, 6);
    // 팔걸이
    for (const sx of [-1, 1]) { rbox(R, 0.06, 0.04, 0.44, w, sx * 0.24, 0.68, 0.02, 0.015); cyl(R, 0.018, 0.018, 0.22, w, sx * 0.24, 0.56, 0.2, 6); }
    // 담요: 등받이 위로 넘겨 의자에 흘러내림
    const km = toon(0xffffff, { map: knitTex() });
    const bl = new THREE.Group(); bk.add(bl);
    rbox(bl, 0.34, 0.5, 0.04, km, -0.04, 0.42, 0.04, 0.015);
    const fold = rbox(bl, 0.34, 0.05, 0.12, km, -0.04, 0.68, 0.0, 0.02); fold.rotation.x = 0.2;
    const seat = rbox(R, 0.34, 0.035, 0.36, km, -0.04, 0.48, -0.02, 0.012);
    const drop = rbox(R, 0.34, 0.24, 0.035, km, -0.04, 0.37, 0.18, 0.012); drop.rotation.x = 0.05;
    for (let i = 0; i < 7; i++) cyl(R, 0.005, 0.005, 0.06, toon(K.knit), -0.19 + i * 0.05, 0.22, 0.19, 4);
    void seat;
    let k = 0; // 누가 앉아 있을 때만 흔들림 (userData.sat — furnUse.js, ✅ 12/30 사용자)
    g.userData.tick = (t) => { k += ((g.userData.sat ? 1 : 0) - k) * 0.03; R.rotation.x = k < 0.004 ? 0 : Math.sin(t * 1.9) * 0.085 * k; };
  },
  // ☁️ 구름 털 러그 (바닥, 1.5 × 1.0) — 하얗고 복슬복슬
  furRug(g) {
    const m = toon(K.fur), m2 = toon(0xeee8dc);
    const r = seeded(13);
    const shape = new THREE.Shape(), N = 40;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, k = 1 + Math.sin(a * 7) * 0.05 + Math.sin(a * 3 + 1) * 0.03; const x = Math.cos(a) * 0.66 * k, z = Math.sin(a) * 0.43 * k; i ? shape.lineTo(x, z) : shape.moveTo(x, z); }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.03, bevelSegments: 3, curveSegments: 4 });
    const base = new THREE.Mesh(geo, m); base.rotation.x = Math.PI / 2; base.position.y = 0.035; base.receiveShadow = true; g.add(base);
    // 가장자리 털 뭉치 + 위 털결
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, k = 1 + Math.sin(a * 7) * 0.05 + Math.sin(a * 3 + 1) * 0.03; const s = new THREE.Mesh(new THREE.SphereGeometry(0.06 + r() * 0.025, 8, 6), i % 3 ? m : m2); s.scale.y = 0.45; s.position.set(Math.cos(a) * 0.67 * k, 0.03, Math.sin(a) * 0.44 * k); s.receiveShadow = true; g.add(s); }
    for (let i = 0; i < 22; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.08 + r() * 0.05, 8, 6), r() < 0.5 ? m : m2); s.scale.y = 0.22; const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.75; s.position.set(Math.cos(a) * 0.5 * d, 0.045, Math.sin(a) * 0.3 * d); s.receiveShadow = true; g.add(s); }
  },
  // 🪵 장작 더미 (1.0 × 0.5, 높이 0.75) — 나무 틀 · 통나무(나이테 끝) · 주황 끈
  firewood(g) {
    const w = toon(C.woodDark), W = 0.8, H = 0.72, D = 0.36;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(g, 0.06, H, 0.06, w, sx * W / 2, H / 2, sz * D / 2, 0.015);
    for (const sz of [-1, 1]) { rbox(g, W + 0.06, 0.05, 0.05, w, 0, 0.08, sz * D / 2, 0.015); }
    for (const sx of [-1, 1]) rbox(g, 0.05, 0.05, D, w, sx * W / 2, 0.08, 0, 0.015);
    const lm = toon(K.log), em = toon(K.logEnd), r = seeded(31);
    const rows = [[0.16, 5], [0.31, 5], [0.46, 4], [0.6, 3]];
    rows.forEach(([y, n], ri) => {
      for (let i = 0; i < n; i++) {
        const rr = 0.07 + r() * 0.012, x = (i - (n - 1) / 2) * 0.152 + (ri % 2 ? 0.02 : 0);
        const lg = new THREE.Group(); lg.position.set(x, y, 0); lg.rotation.z = (r() - 0.5) * 0.3; g.add(lg);
        const c = cyl(lg, rr, rr, D + 0.04, lm, 0, 0, 0, 10); c.rotation.x = Math.PI / 2;
        const e = cyl(lg, rr * 0.88, rr * 0.88, 0.01, em, 0, 0, D / 2 + 0.022, 10); e.rotation.x = Math.PI / 2;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.45, 0.006, 4, 14), toon(0xc9a272)); ring.position.z = D / 2 + 0.028; lg.add(ring);
      }
    });
    for (const x of [-0.2, 0.22]) { const s = rbox(g, 0.014, 0.6, 0.012, toon(0xe0703a), x, 0.4, D / 2 + 0.1, 0.004); s.rotation.z = 0.12; }
  },
  // 🧸 벽 선반 (벽 가구, 폭 1.0) — 나무 판 · 받침 2개 · 스노볼(작은 트리·눈) · 머그잔 · 솔방울
  wallShelf(g) {
    const w = toon(C.wood), y = -0.15;
    rbox(g, 0.9, 0.05, 0.24, w, 0, y, 0.12, 0.015);
    for (const sx of [-1, 1]) {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.17, 0); s.quadraticCurveTo(0.06, -0.04, 0, -0.17); s.lineTo(0, 0);
      const b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), w); b.rotation.y = -Math.PI / 2; b.position.set(sx * 0.3 + 0.015, y - 0.025, 0.005); b.castShadow = true; g.add(b);
    }
    const top = y + 0.025;
    // 스노볼
    const sx = -0.22, globe = new THREE.Group(); g.add(globe);
    lathe(globe, [[0.001, 0], [0.075, 0], [0.08, 0.02], [0.065, 0.05], [0.001, 0.05]], toon(0xb98450), sx, top, 0.12, 18);
    cyl(globe, 0.055, 0.055, 0.015, toon(0xffffff), sx, top + 0.055, 0.12, 14);
    const tr = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 7), toon(0x3f8a55)); tr.position.set(sx, top + 0.1, 0.12); globe.add(tr);
    const gb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), glassMat()); gb.position.set(sx, top + 0.11, 0.12); globe.add(gb);
    const snow = []; const r = seeded(7);
    for (let i = 0; i < 10; i++) { const s = ball(globe, 0.006, new THREE.MeshBasicMaterial({ color: 0xffffff }), sx, top + 0.11, 0.12, 5); s.userData.ns = true; snow.push([s, r() * 6, r() * 0.05, r() * 6]); }
    // 머그잔 (줄무늬)
    const mx = 0.04;
    lathe(g, [[0.001, 0], [0.05, 0], [0.052, 0.1], [0.045, 0.1], [0.044, 0.01], [0.001, 0.01]], toon(0x86b6d4), mx, top, 0.13, 18);
    cyl(g, 0.0525, 0.0525, 0.035, toon(0xf2b294), mx, top + 0.045, 0.13, 18);
    cyl(g, 0.045, 0.045, 0.005, toon(0x6b4226), mx, top + 0.085, 0.13, 14);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12, Math.PI), toon(0x86b6d4)); h.position.set(mx + 0.05, top + 0.05, 0.13); h.rotation.z = -Math.PI / 2; g.add(h);
    // 솔방울 + 솔잎
    const px = 0.2, pm = toon(0x8a5a36);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.035 - i * 0.007, 0.03, 7), pm); c.position.set(px, top + 0.035 + i * 0.016, 0.14); c.rotation.x = Math.PI; g.add(c); }
    for (const a of [-0.6, -0.2, 0.3]) { const n = cyl(g, 0.004, 0.004, 0.08, toon(0x4f8a42), px - 0.06, top + 0.01, 0.15, 4); n.rotation.set(Math.PI / 2, 0, a); }
    // ❄️ 흔들면(furnPlay.js) 스노볼이 달그락, 안의 눈이 휘몰아치고 둘레로도 눈이 확 날림
    const fly = []; for (let i = 0; i < 26; i++) { const s = ball(g, 0.007 + (i % 3) * 0.003, snow[0][0].material, sx, top + 0.11, 0.12, 5); s.userData.ns = true; s.visible = false; fly.push([s, r() * Math.PI * 2, 0.12 + r() * 0.4, 0.15 + r() * 0.3, 0.6 + r() * 0.8]); }
    let last = -9, t0 = -99, busy = false;
    g.userData.shake = () => { const n = performance.now() / 1000; if (n - last < 1) return false; last = n; t0 = null; return true; };
    g.userData.tick = (t) => {
      t0 ??= t; const e = t - t0, w = Math.exp(-e * 0.6), sp = 9 * (1 - w); // w = 휘몰아치는 정도 1 → 0
      globe.position.x = Math.sin(e * 38) * 0.008 * Math.exp(-e * 4);
      for (const [s, a, rad, b] of snow) { const yy = (t * 0.08 + a + 2.4 * (1 - w)) % 1, R = 0.02 + rad + 0.02 * w; s.position.set(sx + Math.sin(t + b + sp) * R, top + 0.17 - yy * 0.1, 0.12 + Math.cos(t * 0.7 + b + sp) * (0.03 + 0.02 * w)); }
      if (e > 3 && !busy) return; busy = e <= 3;
      for (const [s, a, rad, up, dn] of fly) { const q = 1 - Math.exp(-e * 3), k = Math.min(1, Math.max(0, (3 - e) / 0.8)); s.visible = busy; s.scale.setScalar(Math.max(0.01, k)); s.position.set(sx + Math.cos(a) * rad * q + Math.sin(e * 3 + a) * 0.03 * q, top + 0.15 + up * q - e * e * 0.12 * dn, 0.14 + Math.abs(Math.sin(a)) * rad * q); }
    };
  },
};

// 목록 (시안). set = 세트 이름(🏓 = 탁구장 · ❄️ = 겨울 오두막), 없으면 생활 가구. 가격은 아직 안 정함.
export const NEW_FURNITURE = [
  { id: 'sofa', name: '2인 소파', icon: '🛋️', w: 1.5, d: 1.0, h: 0.82, note: '산호색 2인 소파 · 둥근 팔걸이 · 크림 쿠션 2개' },
  { id: 'coffeeTable', name: '낮은 둥근 탁자', icon: '☕', w: 1.0, d: 1.0, h: 0.53, note: '다리 넷 둥근 탁자 · 머그잔과 받침' },
  { id: 'bookshelf', name: '도감 책장', icon: '📚', w: 1.0, d: 0.5, h: 1.6, show: 'fish', note: '🎣 낚시 도감을 채운 만큼 책이 꽂혀요 · 집에서 누르면 내 도감이 열려요' },
  { id: 'coatRack', name: '옷걸이', icon: '🧥', w: 0.5, d: 0.5, h: 1.72, note: '둥근 받침 옷걸이 · 줄무늬 목도리와 모자' },
  { id: 'tvStand', name: 'TV장', icon: '📺', w: 1.0, d: 0.5, h: 1.15, note: '나무 TV장 + 안테나 달린 옛날 TV' },
  { id: 'drawers', name: '서랍장', icon: '🗄️', w: 0.5, d: 0.5, h: 0.9, note: '서랍 3칸 · 빨강·파랑·주황 손잡이' },
  { id: 'dining', name: '식탁 세트', icon: '🍽️', w: 1.5, d: 1.5, h: 0.92, note: '둥근 식탁 + 하늘색 방석 의자 3개' },
  { id: 'wallClock', name: '벽시계', icon: '🕰️', w: 0.5, d: 0, h: 0.46, wall: true, note: '지금 시각을 가리키는 벽시계 · 벽 칸에만 놓여요' },
  { id: 'ppTable', name: '탁구대 탁자', icon: '🏓', w: 1.5, d: 1.0, h: 0.54, set: 'pong', note: '파란 탁구대 모양 낮은 탁자 · 작은 네트' },
  { id: 'netDivider', name: '네트 칸막이', icon: '🥅', w: 1.0, d: 0.5, h: 1.4, set: 'pong', note: '커다란 탁구 네트 모양 칸막이' },
  { id: 'ballLamp', name: '탁구공 등', icon: '🟠', w: 0.5, d: 0.5, h: 2.6, hang: true, set: 'pong', note: '천장에 매다는 주황 탁구공 등 · 길을 막지 않고 밑에 탁자를 놓을 수 있어요' },
  { id: 'paddleChair', name: '탁구채 의자', icon: '🪑', w: 1.0, d: 1.0, h: 1.4, set: 'pong', note: '등받이가 큰 빨간 탁구채인 팔걸이 의자' },
  { id: 'scoreClock', name: '점수판 시계', icon: '🔢', w: 1.0, d: 0, h: 0.85, wall: true, set: 'pong', note: '넘기는 점수판 + 지금 시각 시계 · 벽 칸에만 놓여요' },
  { id: 'fireplace', name: '돌 벽난로', icon: '🔥', w: 1.0, d: 0.5, h: 1.6, set: 'winter', note: '둥근 돌 벽난로 · 불이 일렁여요' },
  { id: 'rockingChair', name: '흔들의자', icon: '🪑', w: 0.5, d: 1.0, h: 1.15, set: 'winter', note: '빨간 뜨개 담요 · 앉으면 천천히 흔들려요' },
  { id: 'furRug', name: '구름 털 러그', icon: '☁️', w: 1.5, d: 1.0, h: 0.06, flat: true, set: 'winter', note: '구름 모양 하얀 털 러그 · 위에 가구를 놓을 수 있어요' },
  { id: 'firewood', name: '장작 더미', icon: '🪵', w: 1.0, d: 0.5, h: 0.75, set: 'winter', note: '나무 틀에 쌓은 장작' },
  { id: 'wallShelf', name: '벽 선반', icon: '🧸', w: 1.0, d: 0, h: 0.4, wall: true, set: 'winter', note: '스노볼(눈이 내려요)·머그잔·솔방울 · 벽 칸에만 놓여요' },
];

export function makeNewFurniture(id, data) {
  const g = new THREE.Group(); g.userData.furn = id;
  NEW_BUILD[id](g, data);
  g.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.ns) o.castShadow = true; });
  return g;
}

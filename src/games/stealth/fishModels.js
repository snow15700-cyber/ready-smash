// 🐟 쉿, 낚시 금지에서만 나오는 물고기 10종 모형 (docs/dev/stealth-fishing.md 4장). 그림체 = 낚시와 같은 A 젤리 장난감(fishing/models.js의 KIT).
// 머리 = +x, 얼굴은 양쪽(±z). makeModel('st_…')로 씀
import * as THREE from 'three';

export function buildStealthFishModels(KIT) {
  const { toon, basic, finish, sph, mesh, noOl, makeMouth, makeBlush, blinker, makeEye, fish, bodyTex, backBelly, dot, SH, finGeo, addAura, surf, topY } = KIT;
  const { sin, cos, abs, sign, PI, max } = Math;
  const both = (g, make, x, y, z) => [1, -1].map((s) => { const o = make(); o.position.set(x, y, z * s); if (s < 0) o.rotation.y = PI; g.add(o); return o; }); // 옆면 양쪽에 붙이기 (앞 = ±z)
  const tube = (pts, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, r, 7), m);
  /* 졸린·새침한 눈꺼풀: 눈 위쪽을 몸 색으로 덮음 */
  const lids = (eyes, color, tilt = 0, k = 0.5) => { for (const [i, e] of eyes.entries()) { const r = 0.105 * (e.userData.s || 1), lid = mesh(new THREE.SphereGeometry(r, 18, 10, 0, PI * 2, 0, PI * k), toon(color), 0, 0, 0.006); lid.scale.z = 0.66; lid.rotation.z = (i ? -1 : 1) * tilt; e.add(lid); const line = mesh(new THREE.BoxGeometry(r * 2, 0.012, 0.012), basic(0x2a2340), 0, cos(PI * k) * r, r * 0.62); line.rotation.z = 0; lid.add(line); } };
  const koi = (gold) => fish({
    a: 0.37, b: 0.22, c: 0.19, taper: 0.5, hump: 0.06, fin: gold ? 0xffe28a : 0xfff0e4, tailWag: gold ? 5 : 3,
    paint: (x, W, H) => {
      backBelly(x, W, H, gold ? '#ffc02c' : '#fbf7f0', gold ? '#fff0b8' : '#ffffff', 0.3);
      if (gold) { x.strokeStyle = 'rgba(214,132,16,.5)'; x.lineWidth = 3; for (let v = H * 0.4, r = 0; v < H * 0.94; v += 17, r++) for (let u = (r % 2) * 13; u < W; u += 26) { const f = abs(u / W - 0.5); if (f < 0.17) continue; x.beginPath(); x.arc(u, v - 8, 12, 0.3, PI - 0.3); x.stroke(); } } // 비늘
      else { x.fillStyle = '#f2702c'; for (const [u, v, r, q] of [[0, 0.17, 66, 20], [0.1, 0.5, 44, 27], [0.93, 0.44, 48, 24], [0.06, 0.78, 40, 20], [0.9, 0.74, 52, 22], [0.27, 0.62, 22, 16], [0.72, 0.6, 26, 18]]) for (const s of [-W, 0, W]) { dot(x, u * W + s, v * H, r, q); dot(x, u * W + s + r * 0.6, v * H + q * 0.5, r * 0.5, q * 0.7); } }
    },
    tail: { type: 'flow', w: gold ? 1.05 : 0.88 }, dorsal: { type: gold ? 'round' : 'long', l: gold ? 0.26 : 0.3, h: gold ? 0.17 : 0.09, x: 0.12 }, anal: { l: 0.12, h: 0.09, x: -0.12 }, pec: { rx: 0.1, ry: 0.055, y: -0.1, x: 0.1 },
    eye: gold ? { s: 1.15, x: 0.215, y: 0.045 } : { s: 0.95, x: 0.225, y: 0.045 }, blush: { s: 1.15, x: 0.2, y: -0.085 }, mouth: { y: -0.05, s: 0.8 },
    extra(g, o, parts, eyes) {
      const w = toon(gold ? 0xffd968 : 0xffffff); // 잉어 수염
      for (const s of [1, -1]) g.add(tube(gold ? [[0.37, -0.06, s * 0.05], [0.41, -0.11, s * 0.09], [0.4, -0.16, s * 0.1]] : [[0.36, -0.07, s * 0.06], [0.41, -0.16, s * 0.1], [0.37, -0.27, s * 0.11], [0.39, -0.34, s * 0.1]], gold ? 0.009 : 0.014, w));
      if (gold) { // 순자: 속눈썹과 머리 위 빨간 리본
        for (const e of eyes) for (const [a, l] of [[0.5, 0.05], [0.95, 0.055], [1.4, 0.045]]) { const s = e.position.z > 0 ? 1 : -1, q = mesh(new THREE.BoxGeometry(l, 0.011, 0.011), basic(0x2a2340), s * cos(a) * 0.135, sin(a) * 0.135, 0.01); q.rotation.z = s > 0 ? a : PI - a; e.add(q); }
        const bow = new THREE.Group(), red = toon(0xe0394a); bow.position.set(0.16, topY(o, 0.16) + 0.02, 0); bow.rotation.z = -0.35; g.add(bow); for (const s of [1, -1]) { const l = mesh(sph(0.06, 14, 10), red, 0, 0.025, s * 0.065); l.scale.set(0.5, 0.75, 1.1); l.rotation.x = -s * 0.45; bow.add(l); } bow.add(mesh(sph(0.03, 12, 8), red, 0, 0.018, 0));
        const aura = addAura(g, 0xffe08a, 7, 0.5); return (t) => { aura(t); bow.rotation.x = sin(t * 3) * 0.08; };
      }
      lids(eyes, 0xfbf7f0, 0, 0.52); for (const e of eyes) { const q = mesh(new THREE.CapsuleGeometry(0.019, 0.09, 5, 10), toon(0xffffff), 0, 0.125, 0.03); q.rotation.z = PI / 2 + (e.position.z > 0 ? -0.25 : 0.25); e.add(q); } // 반쯤 감은 눈 + 흰 눈썹
      return null;
    },
  });

  return {
    // ── 일반
    st_box() { // 상자복: 종이 상자처럼 네모난 몸, 테이프와 손잡이 구멍
      const g = new THREE.Group(), [A, B, C] = [0.27, 0.235, 0.22], geo = new THREE.SphereGeometry(1, 48, 32), pos = geo.attributes.position, q = (v) => sign(v) * abs(v) ** 0.34;
      for (let i = 0; i < pos.count; i++) { const v = [q(pos.getX(i)), q(pos.getY(i)), q(pos.getZ(i))], m = 1 / max(...v.map(abs)) ** 0.25; pos.setXYZ(i, v[0] * A * m, v[1] * B * m, v[2] * C * m); } geo.computeVertexNormals();
      const body = mesh(geo, toon(0xd29a5c)); g.add(body); const tape = toon(0xf0dcae), fin = toon(0xf0bd72), hole = basic(0x5b3a24);
      g.add(noOl(mesh(new THREE.BoxGeometry(0.085, 0.016, C * 1.94), tape, -0.045, B + 0.006, 0))); both(g, () => noOl(mesh(new THREE.BoxGeometry(0.085, 0.12, 0.014), tape)), -0.045, B - 0.052, C + 0.003); // 위를 지나 옆으로 내려온 테이프
      both(g, () => noOl(mesh(finGeo(SH.oval(0.055, 0.02), 0.004), hole)), -0.17, 0.07, C + 0.004); // 손잡이 구멍
      both(g, () => { const a = new THREE.Group(); for (const x of [-0.03, 0.03]) { a.add(mesh(new THREE.BoxGeometry(0.01, 0.07, 0.008), hole, x, 0, 0)); const h = mesh(new THREE.ConeGeometry(0.021, 0.026, 3), hole, x, 0.04, 0); h.scale.z = 0.3; a.add(h); } return noOl(a); }, -0.19, -0.13, C + 0.012); // ↑↑ 표시
      const tail = new THREE.Group(); tail.position.x = -A - 0.01; tail.add(new THREE.Mesh(finGeo(SH.fan(0.85)), fin)); g.add(tail); const d = mesh(finGeo(SH.round(0.13, 0.1)), fin, 0.0, B - 0.005, 0); g.add(d);
      const pecs = both(g, () => { const p = new THREE.Group(), f = mesh(finGeo(SH.oval(0.06, 0.042), 0.012), fin, -0.05, 0, 0.012); p.add(f); return p; }, 0.035, -0.1, C + 0.006), eyes = both(g, () => makeEye(1.15), 0.13, 0.055, C + 0.006);
      both(g, () => makeBlush(1.1), 0.13, -0.08, C + 0.012); both(g, () => makeMouth('o', 1.1), 0.215, -0.06, C + 0.01); finish(g); const blink = blinker(eyes);
      g.userData.anim = (t) => { tail.rotation.y = sin(t * 6) * 0.4; pecs.forEach((p, i) => { p.rotation.y = (i ? PI : 0) + (i ? -1 : 1) * (0.25 + sin(t * 10) * 0.3); }); const k = sin(t * 2.2) * 0.025; body.scale.set(1 + k, 1 - k, 1 + k); blink(t); }; return g;
    },
    st_mask: () => fish({ // 복면 멸치: 날씬한 은빛 몸, 검은 도둑 복면과 뒤로 나부끼는 매듭
      a: 0.42, b: 0.165, c: 0.13, taper: 0.5, fin: 0x9fb6c9, tailWag: 11,
      paint: (x, W, H) => { backBelly(x, W, H, '#5f86a6', '#f1f6fa', 0.24); x.fillStyle = 'rgba(255,255,255,.55)'; for (const u of [0.24, 0.72]) x.fillRect(W * u, H * 0.42, W * 0.035, H * 0.5); x.fillStyle = '#26242f'; x.fillRect(0, H * 0.19, W, H * 0.2); },
      tail: { type: 'fork', w: 0.95 }, dorsal: { type: 'round', l: 0.1, h: 0.075, x: -0.02 }, pec: { rx: 0.055, ry: 0.03, x: 0.08 }, eye: { s: 0.98, x: 0.255, y: 0.02 }, mouth: { s: 0.65, x: 0.375, y: -0.035 }, blush: { s: 0.7, x: 0.32, y: -0.055 },
      extra(g, o) { const m = toon(0x26242f), k = new THREE.Group(); k.position.set(0.13, topY(o, 0.13) * 0.8, 0.07); g.add(k); k.add(mesh(sph(0.032, 12, 10), m)); const r = [0.25, -0.3].map((a) => { const q = mesh(finGeo(SH.leaf(-0.19, 0.035), 0.008), m); q.rotation.z = a; k.add(q); return q; }); return (t) => { r[0].rotation.z = -0.15 + sin(t * 7) * 0.13; r[1].rotation.z = -0.55 + sin(t * 7 + 1) * 0.13; }; },
    }),
    st_hush: () => fish({ // 쉿 망둥어: 지느러미를 손가락처럼 입에 댐
      a: 0.38, b: 0.215, c: 0.2, taper: 0.55, fin: 0x8fae5c,
      paint: (x, W, H) => { backBelly(x, W, H, '#8a9a58', '#f0eccb', 0.3); x.fillStyle = 'rgba(74,88,40,.55)'; for (let i = 0; i < 26; i++) dot(x, (i % 2 ? 0.02 + ((i * 37) % 24) / 100 : 0.98 - ((i * 53) % 24) / 100) * W, H * (0.2 + ((i * 29) % 70) / 100), 11, 7); },
      tail: { type: 'fan', w: 0.95 }, dorsal: { type: 'spiky', l: 0.3, h: 0.13, n: 5, x: 0.06 }, pec: { none: true }, eye: { s: 1.2, x: 0.17, y: 0.1 }, mouth: { kind: 'o', s: 0.95, x: 0.3, y: -0.055 }, blush: { x: 0.15, y: -0.055 },
      extra(g, o) { const m = toon(0xa9c873), at = surf(o, 0.3, -0.055), arms = [1, -1].map((s) => { const h = new THREE.Group(); h.position.set(0.25, -0.19, s * (at.p.z + 0.025)); g.add(h); const palm = mesh(sph(0.055, 14, 10), m); palm.scale.set(1.15, 0.8, 0.55); h.add(palm); const f = mesh(new THREE.CapsuleGeometry(0.019, 0.1, 5, 10), m, 0.045, 0.085, 0.0); f.rotation.z = -0.1; h.add(f); return h; }); return (t) => { const k = max(0, sin(t * 2.4)) * 0.014; for (const a of arms) { a.position.y = -0.19 + k; a.rotation.z = k * 4; } }; },
    }),
    st_gold: () => { // 뻐끔 금붕어: 빵빵한 볼, 늘 뻐끔
      let mouths = []; return fish({
        a: 0.33, b: 0.27, c: 0.25, taper: 0.42, hump: 0.08, fin: 0xffb36b, tailWag: 5,
        paint: (x, W, H) => { backBelly(x, W, H, '#ff6a33', '#ffe3bd', 0.33); x.fillStyle = 'rgba(255,196,110,.45)'; for (let v = H * 0.42, r = 0; v < H * 0.92; v += 18, r++) for (let u = (r % 2) * 14; u < W; u += 28) if (abs(u / W - 0.5) > 0.14) dot(x, u, v, 7, 5); },
        tail: { type: 'flow', w: 1.0 }, dorsal: { type: 'round', l: 0.2, h: 0.16, x: 0.04 }, anal: { l: 0.1, h: 0.08, x: -0.1 }, eye: { s: 1.25, x: 0.14, y: 0.085 }, mouth: { kind: 'smile', s: 0.01 }, blush: { s: 0.01 },
        extra(g) { const ch = [1, -1].map((s) => { const c = mesh(sph(0.1, 18, 14), toon(0xff9a5c), 0.19, -0.065, s * 0.15); g.add(c); const b = makeBlush(1.3); b.position.set(0.2, -0.065, s * 0.254); if (s < 0) b.rotation.y = PI; g.add(b); return c; }); const o2 = noOl(mesh(new THREE.TorusGeometry(0.045, 0.022, 10, 20), basic(0xe2475a), 0.335, -0.03, 0)), in2 = noOl(mesh(new THREE.CircleGeometry(0.04, 16), basic(0x5a1f2e), 0.338, -0.03, 0)); for (const q of [o2, in2]) { q.rotation.y = PI / 2; g.add(q); } mouths = [o2, in2]; return (t) => { const k = 0.5 + 0.5 * sin(t * 5); for (const m of mouths) m.scale.set(0.75 + k * 0.35, 0.45 + k * 0.75, 1); for (const c of ch) c.scale.setScalar(1.08 - k * 0.12); }; },
      });
    },
    st_guppy: () => fish({ // 꼬리 구피: 작은 몸, 몸보다 큰 무지개 꼬리
      a: 0.23, b: 0.15, c: 0.125, taper: 0.5, fin: 0x7ad0ff,
      paint: (x, W, H) => { const q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#dff1f8'); q.addColorStop(0.45, '#7cc8ee'); q.addColorStop(1, '#4a6fe0'); x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(W * 0.36, 0, W * 0.28, H); x.fillStyle = '#ff8a3c'; dot(x, W * 0.23, H * 0.68, 20, 11); dot(x, W * 0.77, H * 0.68, 20, 11); },
      dorsal: { type: 'round', l: 0.13, h: 0.13, x: 0.02, color: 0xffc94d }, pec: { rx: 0.045, ry: 0.025 }, eye: { s: 0.95, x: 0.125, y: 0.025 }, mouth: { s: 0.6, x: 0.2, y: -0.03 }, blush: { s: 0.75, x: 0.12, y: -0.06 },
      extra(g) {
        g.children.forEach((c) => { c.position.x += 0.2; }); const tail = new THREE.Group(); tail.position.x = 0.01; g.add(tail);
        const fan = (w) => { const s = new THREE.Shape(), n = 7; s.moveTo(0.03, 0); s.quadraticCurveTo(-0.1 * w, 0.12 * w, -0.3 * w, 0.4 * w); for (let i = 0; i < n; i++) { const a0 = 0.93 - (i / n) * 1.86, a1 = 0.93 - ((i + 1) / n) * 1.86, am = (a0 + a1) / 2; s.quadraticCurveTo(-cos(am) * 0.58 * w, sin(am) * 0.58 * w, -cos(a1) * 0.5 * w, sin(a1) * 0.5 * w); } s.quadraticCurveTo(-0.1 * w, -0.12 * w, 0.03, 0); return s; };
        [0xff5b6e, 0xff9d3c, 0xffdc4a, 0x6fd36a, 0x4cb8f5, 0x8d6bea].forEach((c, i) => { const m = new THREE.Mesh(finGeo(fan(1.02 - i * 0.145), 0.012 + i * 0.01), toon(c)); tail.add(i ? noOl(m) : m); });
        return (t) => { tail.rotation.y = sin(t * 4) * 0.28; tail.rotation.z = sin(t * 2.6) * 0.05; };
      },
    }),
    // ── 희귀
    st_eel: () => { // 그림자 장어: 새까만 몸이 구불구불, 눈만 반짝
      const wv = (x) => (x < 0.24 ? sin((0.24 - x) * 9.5) * 0.085 * Math.min(1, (0.24 - x) * 4) : 0), bend = (geo, dx = 0) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + wv(p.getX(i) + dx)); geo.computeVertexNormals(); };
      return fish({
        a: 0.47, b: 0.105, c: 0.1, taper: 0.35, fin: 0x2c2a4a, paint: (x, W, H) => { backBelly(x, W, H, '#14131f', '#2b2942', 0.34); }, pec: { rx: 0.05, ry: 0.03, x: 0.22, y: -0.03 }, eye: { s: 0.01, x: 0.35, y: 0.03 }, mouth: { s: 0.01 }, blush: { s: 0.01 },
        extra(g, o, parts, eyes) {
          bend(parts.body.geometry); const rib = new THREE.BoxGeometry(0.62, 0.09, 0.02, 30, 1, 1), rp = rib.attributes.position; for (let i = 0; i < rp.count; i++) { const k = rp.getX(i) / 0.62 + 0.5, top = rp.getY(i) > 0; rp.setXYZ(i, rp.getX(i) - 0.13, top ? 0.075 + max(0, sin(k * PI)) ** 0.5 * 0.075 - (1 - k) * 0.02 : 0.04, rp.getZ(i)); } bend(rib); // 몸과 같이 휘는 등지느러미
           g.add(new THREE.Mesh(rib, toon(0x3b3766)));
          const tail = mesh(finGeo(SH.leaf(-0.2, 0.06), 0.012), toon(0x3b3766), -0.43, wv(-0.44), 0); tail.rotation.z = 0.5; g.add(tail);
          const glow = [1, -1].map((s) => { const e = new THREE.Group(), at = surf(o, 0.345, 0.025); e.position.copy(at.p).addScaledVector(at.n, 0.004); e.position.z *= s; if (s < 0) e.rotation.y = PI; const w = mesh(sph(0.056), basic(0xffe95c)); w.scale.z = 0.45; e.add(w); const p = mesh(sph(0.026), basic(0x1a1626), 0.006 * s, 0, 0.02); p.scale.set(0.55, 1.25, 0.4); e.add(p); e.add(mesh(sph(0.012, 8, 6), basic(0xffffff), 0.018 * s, 0.022, 0.03)); g.add(noOl(e)); return e; });
          const smile = both(g, () => { const m = noOl(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14, PI), basic(0x8d88c9))); return m; }, 0.4, -0.02, 0.058); for (const m of smile) m.rotation.z = PI; for (const e of eyes) e.visible = false; const bl = blinker(glow); // 진짜 눈은 숨기고 노란 눈
          return (t) => { bl(t); tail.rotation.y = sin(t * 5) * 0.5; };
        },
      });
    },
    st_cat: () => fish({ // 수염 메기: 경비 아저씨와 똑같은 콧수염
      a: 0.41, b: 0.215, c: 0.25, taper: 0.62, fin: 0x54607a, tailWag: 4,
      paint: (x, W, H) => { backBelly(x, W, H, '#56637e', '#dfe3ea', 0.31); x.fillStyle = 'rgba(40,48,68,.5)'; for (let i = 0; i < 22; i++) dot(x, (i % 2 ? ((i * 41) % 26) / 100 : 1 - ((i * 31) % 26) / 100) * W, H * (0.25 + ((i * 23) % 65) / 100), 12, 8); },
      tail: { type: 'fan', w: 1.05 }, dorsal: { type: 'round', l: 0.13, h: 0.13, x: 0.02 }, anal: { l: 0.24, h: 0.05, x: -0.02 }, pec: { rx: 0.08, ry: 0.045, y: -0.09 }, eye: { s: 1.0, x: 0.25, y: 0.075 }, mouth: { s: 0.9, x: 0.345, y: -0.095 }, blush: { s: 1, x: 0.22, y: -0.055 },
      extra(g) {
        const m = toon(0x3a2a22), st = [1, -1].map((s) => { const q = new THREE.Group(); q.position.set(0.385, -0.03, s * 0.015); g.add(q); for (const [x, y, z, r] of [[0.015, 0, 0.05, 0.062], [-0.02, -0.005, 0.125, 0.055], [-0.065, 0.015, 0.185, 0.043], [-0.105, 0.05, 0.215, 0.031], [-0.125, 0.088, 0.225, 0.021]]) { const b = mesh(sph(r, 14, 10), m, x, y, s * z); b.scale.set(0.8, 0.75, 1.05); q.add(b); } return q; }); // 팔자 콧수염 (끝이 살짝 말려 올라감)
        const w = toon(0x54607a); for (const s of [1, -1]) g.add(tube([[0.33, -0.11, s * 0.11], [0.39, -0.19, s * 0.17], [0.34, -0.27, s * 0.19]], 0.011, w));
        for (const s of [1, -1]) { const b = mesh(new THREE.CapsuleGeometry(0.017, 0.075, 5, 10), m, 0.255, 0.19, s * 0.165); b.rotation.set(s * 0.5, 0, PI / 2 + 0.2); g.add(b); } return (t) => { st.forEach((q, i) => { q.rotation.x = (i ? 1 : -1) * max(0, sin(t * 3)) * 0.12; }); };
      },
    }),
    st_betta: () => fish({ // 새침 베타: 드레스 같은 지느러미, 눈길을 딴 데로
      a: 0.31, b: 0.16, c: 0.135, taper: 0.45, fin: 0xa34be0, tailWag: 3,
      paint: (x, W, H) => { const q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#4a2a9a'); q.addColorStop(0.5, '#6c35c9'); q.addColorStop(1, '#c04fd8'); x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(160,220,255,.45)'; for (let v = H * 0.42, r = 0; v < H * 0.9; v += 16, r++) for (let u = (r % 2) * 13; u < W; u += 26) dot(x, u, v, 5, 4); },
      pec: { rx: 0.05, ry: 0.03 }, eye: { s: 1.05, x: 0.19, y: 0.03 }, mouth: { s: 0.55, x: 0.275, y: -0.03 }, blush: { s: 0.85, x: 0.17, y: -0.075 },
      extra(g, o, parts, eyes) {
        for (const e of eyes) { const s = e.position.z > 0 ? 1 : -1; e.children.slice(1).forEach((c) => { c.position.x -= s * 0.045; c.position.y += 0.012; }); } lids(eyes, 0x8a4fe0, 0.22, 0.4); // 눈동자는 뒤쪽, 살짝 내리깐 눈
        for (const e of eyes) for (const a of [0.55, 0.95]) { const s = e.position.z > 0 ? 1 : -1, q = mesh(new THREE.BoxGeometry(0.05, 0.011, 0.011), basic(0x2a2340), -s * cos(a) * 0.12, sin(a) * 0.12, 0.02); q.rotation.z = s > 0 ? PI - a : a; e.add(q); }
        const frill = (L, w, n, a0, a1) => { const s = new THREE.Shape(); s.moveTo(0.02, 0.03); for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, am = a - (a1 - a0) / n / 2; if (i) s.quadraticCurveTo(-cos(am) * L * 1.13, sin(am) * w * 1.13, -cos(a) * L, sin(a) * w); else s.quadraticCurveTo(-cos(a) * L * 0.4, sin(a) * w * 0.75, -cos(a) * L, sin(a) * w); } s.quadraticCurveTo(-L * 0.3, sin(a1) * w * 0.3, 0.02, -0.03); return s; };
        const veil = (L, w, n, a0, a1, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); [[1, 0xa34be0], [0.78, 0xd25fd8], [0.52, 0xff8fc8]].forEach(([k, c], i) => { const m = new THREE.Mesh(finGeo(frill(L * k, w * k, n, a0, a1), 0.008 + i * 0.01), toon(c)); p.add(i ? noOl(m) : m); }); return p; };
        const A = veil(0.42, 0.4, 7, 1.0, -1.15, -0.25, 0), T = veil(0.3, 0.27, 4, 1.5, 0.25, 0.06, 0.1), D = veil(0.36, 0.36, 5, -0.5, -1.75, 0.06, -0.09);
        return (t) => { A.rotation.y = sin(t * 2.4) * 0.3; T.rotation.x = sin(t * 2 + 1) * 0.16; D.rotation.x = sin(t * 2 + 2) * 0.18; };
      },
    }),
    st_koi: () => koi(false),
    // ── 전설
    st_sunja: () => koi(true),
  };
}

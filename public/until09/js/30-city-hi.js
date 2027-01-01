/* 30-city-hi.js — 출근길(비 오는 아침)·퇴근길(노을) '높음' 그래픽 (12/27, docs/dev/commute/hi-look.md)
   - 건물·가로등·가로수·횡단보도 자리는 지금 배경(buildings·streetTrees)에서 그대로 읽어 옴. 신호등은 지금 것을 그대로 씀
   - 두 코스는 모양을 같이 쓰고, 빛·젖은 길·가로수 색만 다름 (MOOD) */
(function () {
if (!window.HiKit) return;
const { U, split, SHADE, rnd, R, clamp, mix, V3, Pile, M4, lump, shadeTex, propsMat, skyMesh, envOf, TONE, f, v3 } = HiKit;
const TOP = -400, Z0 = ROAD_Z0;                   // TOP = 75m 칸(신호등)을 세는 기준 · 물건을 놓는 자리는 Z0 ~ 50 (900m)
const WALL = 17, WALK = 0.3, LAMP_X = 15.1;       // 건물 앞면 · 인도 높이 · 가로등 머리
const lin = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => Math.pow(v / 255, 2.2));

const MOOD = {
    morning: {
        fog: [0.690, 0.735, 0.775], amb: 0.42, light: 0xe6ecf4, wet: 1, lit: 0.13, shop: 1.0,
        S: new V3(-50, 40, 24).normalize(), SUNC: v3([0.62, 0.66, 0.72]), SKYC: v3([0.66, 0.76, 0.90]), BOUNCE: 'vec3(0.16, 0.18, 0.20)', lamp: 1.15,
        glow: [1.0, 0.74, 0.42, 0.62],
    },
    evening: {
        fog: [0.955, 0.665, 0.385], amb: 0.40, light: 0xffb060, wet: 0, lit: 0.55, shop: 1.25,
        S: new V3(-60, 22, -36).normalize(), SUNC: v3([3.30, 1.62, 0.62]), SKYC: v3([0.66, 0.50, 0.56]), BOUNCE: 'vec3(0.36, 0.20, 0.12)', lamp: 1.25,
        glow: [1.0, 0.70, 0.34, 0.80],
    },
};
Object.values(MOOD).forEach(m => { m.Sv = v3(m.S.toArray()); });

/* ---------- 자리 읽기 ---------- */
function places() {
    const P = { blocks: [], trees: [] };
    buildings.forEach(o => { if (o.isMesh && Array.isArray(o.material)) { const g = o.geometry.parameters; P.blocks.push({ x: o.position.x, z: o.position.z, w: g.width, h: g.height, d: g.depth, c: o.material[0].color.getHex(), front: Math.abs(o.position.x) - g.width / 2 < WALL + 0.5 }); } });
    streetTrees.forEach(t => P.trees.push({ x: t.position.x, z: t.position.z }));
    return P;
}

/* ---------- 건물 ----------
   면마다 aU(가로 m, 높이 m) · aB(종류, 난수, 건물 높이) · aO(건물 z) → 창·벽 무늬는 셰이더가 그림 (창은 안으로 파여 보임) */
function blocksMesh(P) {
    const pos = [], nor = [], uv = [], ab = [], col = [], idx = [];
    const quad = (o, n, u, W, H, b, c, y0 = 0) => {   // o 왼쪽 아래, u 가로 방향
        const k = pos.length / 3; [[0, y0], [W, y0], [W, H], [0, H]].forEach(([s, y]) => { pos.push(o[0] + u[0] * s, y, o[1] + u[1] * s); nor.push(...n); uv.push(s, y); ab.push(...b); col.push(...c); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    P.blocks.forEach((q, i) => {
        const type = q.front ? i % 4 : (i % 2 ? 1 : 0), sd = Math.sign(q.x), b = [type + (q.front ? 0 : 10), rnd(), q.h, q.z], dim = R(0.55, 0.92), warm = R(-0.06, 0.08), c = lin(q.c).map((v, k) => v * dim * (1 + warm * (1 - k)));
        const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = -q.d / 2, z1 = q.d / 2;
        if (sd < 0) quad([x1, z1], [1, 0, 0], [0, -1], q.d, q.h, b, c); else quad([x0, z0], [-1, 0, 0], [0, 1], q.d, q.h, b, c);
        quad([x0, z1], [0, 0, 1], [1, 0], q.w, q.h, b, c); quad([x1, z0], [0, 0, -1], [-1, 0], q.w, q.h, b, c);
    });
    const g = new THREE.BufferGeometry();
    [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aB', ab, 4], ['aC', col, 3]].forEach(([k, a, n]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n))); g.setIndex(idx);
    const m = new THREE.Mesh(g); m.frustumCulled = false; return m;
}
function blocksMat(m) {
    return new THREE.ShaderMaterial({
        fog: true, uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), U),
        vertexShader: `attribute vec4 aB; attribute vec3 aC; varying vec3 vN, vP, vC; varying vec2 vU; varying vec4 vB;
#include <fog_pars_vertex>
void main() {
  vec3 q = position; q.z += aB.w + modelMatrix[3].z; vN = normal; vP = q; vU = uv; vB = aB;
  float v = modelMatrix[3].y; vec3 h = fract(sin(vec3(1.0, 2.0, 3.0) * (aB.y * 91.7 + v * 12.9)) * 4375.85);   // 같은 토막이 다시 와도 창 모양·벽 색·불 켜진 방이 다름
  vC = aC * (0.80 + 0.40 * h.x) * vec3(1.0 + 0.16 * (h.y - 0.5), 1.0, 1.0 - 0.16 * (h.y - 0.5)); vB.y = h.z; if (aB.x < 9.5) vB.x = mod(aB.x + v, 4.0);
  vec4 mvPosition = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `varying vec3 vN, vP, vC; varying vec2 vU; varying vec4 vB; uniform sampler2D uN; uniform float uS;
#include <fog_pars_fragment>
${TONE}
float h2(vec2 p) { p = fract(p * vec2(0.1231, 0.4562) + 0.17); p += dot(p, p + 4.532); return fract(p.x * p.y * 7.13); }
vec3 sky(vec3 r) { return ${m.wet ? 'mix(vec3(0.36, 0.42, 0.48), vec3(0.62, 0.69, 0.76), smoothstep(0.0, 0.6, r.y))' : 'mix(vec3(1.05, 0.50, 0.20), vec3(0.42, 0.26, 0.34), smoothstep(0.0, 0.7, r.y)) + vec3(1.3, 0.6, 0.15) * pow(max(dot(r, normalize(vec3(0.0, 0.08, -1.0))), 0.0), 10.0)'}; }
float box(vec2 q, vec2 lo, vec2 hi, vec2 a) { vec2 k = smoothstep(lo - a, lo + a, q) * (1.0 - smoothstep(hi - a, hi + a, q)); return k.x * k.y; }
void main() {
  vec3 n = normalize(vN), V = normalize(cameraPosition - vP), T = vec3(n.z, 0.0, -n.x);
  float back = step(9.5, vB.x), type = vB.x - back * 10.0, seed = floor(vB.y * 97.0), H = vB.z; vec2 Vt = vec2(dot(V, T), V.y) / max(dot(V, n), 0.06);
  bool shop = back < 0.5 && vU.y < 4.3;
  vec2 cell = shop ? vec2(4.4, 4.3) : type < 0.5 ? vec2(3.5, 3.5) : type < 1.5 ? vec2(1.75, 3.6) : type < 2.5 ? vec2(3.0, 3.3) : vec2(2.4, 3.6);
  vec2 lo = shop ? vec2(0.05, 0.10) : type < 0.5 ? vec2(0.17, 0.20) : type < 1.5 ? vec2(0.04, 0.26) : type < 2.5 ? vec2(0.24, 0.20) : vec2(0.13, 0.08), hi = shop ? vec2(0.95, 0.74) : type < 0.5 ? vec2(0.83, 0.82) : type < 1.5 ? vec2(0.96, 0.86) : type < 2.5 ? vec2(0.76, 0.84) : vec2(0.87, 0.92);
  vec2 g = vec2(vU.x, vU.y - (shop ? 0.0 : 4.3 * (1.0 - back))) / cell, id = floor(g), q = g - id, aa = fwidth(vU) / cell + 0.0005;
  float blur = smoothstep(0.22, 0.75, max(aa.x, aa.y)), cov = (hi.x - lo.x) * (hi.y - lo.y);
  if (!shop && vU.y > H - 1.6) blur = 1.0, cov = 0.0;                                                    // 옥상 난간 벽
  float win = mix(box(q, lo, hi, aa * 0.7), cov, blur);
  float n1 = texture2D(uN, vU / 22.5 + vB.y).g, n2 = texture2D(uN, vU / 5.0 + vB.y).b, n3 = texture2D(uN, vec2(vU.x / 3.0, vU.y / 30.0) + vB.y).r;
  // 벽: 칠·빗물 자국·층 줄눈·벽돌
  vec3 wall = vC * (0.74 + 0.34 * n1 + 0.20 * n2) * (0.84 + 0.26 * n3);
  float joint = (1.0 - smoothstep(0.0, 0.015 + aa.y, abs(q.y - 0.03))) * (1.0 - blur); wall *= 1.0 - 0.30 * joint;
  if (type > 1.5 && type < 2.5 && !shop) { vec2 bq = vU / vec2(0.5, 0.2); bq.x += 0.5 * mod(floor(bq.y), 2.0); vec2 bf = abs(fract(bq) - 0.5), ba = fwidth(vU) / vec2(0.5, 0.2); float br = max(smoothstep(0.44 - ba.x, 0.48, bf.x), smoothstep(0.38 - ba.y, 0.46, bf.y)) * (1.0 - smoothstep(0.3, 0.9, max(ba.x, ba.y))); wall = mix(wall * vec3(1.30, 0.86, 0.68) * (0.86 + 0.28 * h2(floor(bq))), wall * 1.25, br * 0.55); }
  if (type > 2.5 && !shop) wall *= 0.86 + 0.24 * smoothstep(0.02, 0.10, q.x) * smoothstep(0.98, 0.90, q.x);
  float sill = (smoothstep(lo.y - 0.075, lo.y - 0.055, q.y) * (1.0 - smoothstep(lo.y - 0.01, lo.y, q.y))) * step(lo.x - 0.05, q.x) * step(q.x, hi.x + 0.05) * (1.0 - blur);
  wall = mix(wall, vC * 1.35 + 0.02, sill * 0.7);
  float under = smoothstep(lo.y - 0.32, lo.y - 0.07, q.y) * step(q.y, lo.y - 0.07) * step(lo.x, q.x) * step(q.x, hi.x) * (1.0 - blur); wall *= 1.0 - 0.22 * under;
  // 빛: 골목 아래는 어둡고 위는 밝음. 노을은 위쪽 층에 금빛으로 닿음
  float up = clamp(vU.y / 34.0, 0.0, 1.0), sunUp = ${m.wet ? '1.0' : 'mix(0.30, 1.0, smoothstep(6.0, 26.0, vU.y + (n1 - 0.5) * 10.0))'};
  vec3 light = ${m.SUNC} * max(dot(n, ${m.Sv}), 0.0) * sunUp + ${m.SKYC} * mix(0.55, 1.05, up) * (0.80 + 0.20 * n.z);
  light *= 1.0 - 0.35 * smoothstep(3.0, 0.0, vU.y);
  vec3 c = wall * light;
  // 창: 안으로 파인 턱 + 유리에 비친 하늘·맞은편 건물 + 불 켜진 방
  if (win > 0.003) {
    vec2 dp = Vt * (shop ? 0.18 : 0.26) / cell, gq = q - dp; float ins = mix(box(gq, lo, hi, aa * 0.7), 1.0, blur);
    vec3 r = reflect(-V, n); float ndv = clamp(dot(V, n), 0.0, 1.0), fr = 0.06 + 0.80 * pow(1.0 - ndv, 3.5);
    float opp = smoothstep(0.75, 0.35, r.y * 1.3 + (texture2D(uN, vec2(vP.z - uS, vP.y) / 90.0).r - 0.5) * 0.5) * step(0.3, abs(n.x));
    vec3 refl = mix(sky(r), vC * 0.0 + ${m.wet ? 'vec3(0.10, 0.12, 0.145)' : 'vec3(0.30, 0.17, 0.12)'}, opp * 0.78);
    vec3 dark = ${m.wet ? 'vec3(0.012, 0.018, 0.027)' : 'vec3(0.030, 0.022, 0.026)'}, room = dark;
    float hh = h2(id + seed), lit = shop ? step(hh, 0.80) : step(hh, ${f(m.lit)} * (0.6 + 0.8 * h2(vec2(id.y, seed))));
    if (shop) lit = mix(lit, 0.8, blur); else lit = mix(lit, ${f(m.lit)}, blur);
    if (lit > 0.0) {
      vec2 in2 = q - Vt * 1.6 / cell; float hy = clamp((q.y - lo.y) / (hi.y - lo.y), 0.0, 1.0), tone1 = h2(id * 1.7 + seed + 3.0);
      vec3 warm = mix(vec3(1.0, 0.56, 0.20), vec3(1.0, 0.78, 0.48), tone1); if (tone1 > 0.86) warm = vec3(0.72, 0.88, 1.0);
      float stuff = smoothstep(0.42, 0.50, texture2D(uN, vec2(in2.x * 0.13 + hh, hh * 3.0 + tone1)).b * 0.6 + 0.62 - hy * 0.9 + 0.12), blind = shop ? 0.0 : step(0.62, h2(id + 9.0 + seed)) * smoothstep(0.02, 0.0, 0.62 - hy);
      room = warm * (${m.wet ? '0.42' : '0.62'} + 0.62 * hy) * mix(1.0, 0.42, stuff * (1.0 - blur)) * mix(1.0, 0.62, blind); room *= ${f(m.shop)} * (shop ? 1.05 : 0.90);
      room = mix(dark, room, lit);
    }
    vec3 gl = mix(room, refl, fr * (1.0 - 0.62 * lit));
    float bar = 0.0; if (shop) bar = max(1.0 - smoothstep(0.008, 0.012 + aa.x, abs(gq.x - 0.36)), 1.0 - smoothstep(0.008, 0.012 + aa.x, abs(gq.x - 0.66))); else if (type < 0.5 || type > 1.5) bar = max(1.0 - smoothstep(0.012, 0.016 + aa.x, abs(gq.x - 0.5)), type < 0.5 ? 1.0 - smoothstep(0.010, 0.014 + aa.y, abs(gq.y - 0.62)) : 0.0);
    vec3 frame = vec3(0.045, 0.048, 0.054) * light * 1.6; gl = mix(gl, frame, bar * (1.0 - blur));
    float edge = 1.0 - box(gq, lo + vec2(0.018, 0.022), hi - vec2(0.018, 0.022), aa * 0.7); gl = mix(gl, frame, edge * (1.0 - blur));
    vec3 jamb = wall * light * mix(0.42, 0.85, step(gq.y, lo.y));                                           // 파인 턱 안쪽 (아래 턱은 하늘빛을 받아 밝음)
    c = mix(c, mix(jamb, gl, ins), win);
  }
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`,
    });
}

/* ---------- 간판 (글자 그림 한 장을 같이 씀) ---------- */
const SHOPS = [['커피 볶는 집', '#5b3a26', '#fff3dc'], ['김밥 · 분식', '#c8432b', '#fff6e6'], ['동네 문구점', '#2c6e8f', '#ffffff'], ['새벽 빵집', '#e2b061', '#4a2b14'], ['바른 약국', '#1f7a4d', '#ffffff'], ['세탁소', '#3a5fa8', '#ffffff'], ['꽃집', '#e9dfe6', '#a13c63'], ['24시 편의점', '#2f8f8a', '#ffffff'],
    ['작은 책방', '#2d3a34', '#f0dca8'], ['안경', '#f1efe8', '#24406b'], ['미용실', '#7c4a78', '#ffffff'], ['국밥', '#7a2a1e', '#ffe9bf'], ['탁구장', '#1f4fa0', '#ffffff'], ['칼퇴 호프', '#d98a1f', '#3a1f0a'], ['아침 토스트', '#f0c64a', '#5a3312'], ['정시 부동산', '#46505c', '#ffffff']];
const BLADES = [['커피', '#4a2f20', '#ffe9c8'], ['약국', '#1f7a4d', '#ffffff'], ['책방', '#2d3a34', '#f0dca8'], ['헤어', '#7c4a78', '#ffffff'], ['분식', '#c8432b', '#fff6e6'], ['탁구', '#1f4fa0', '#ffffff'], ['호프', '#d98a1f', '#3a1f0a'], ['학원', '#33507a', '#ffffff']];
function signTexture() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    const font = s => `800 ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    SHOPS.forEach(([t, bg, fg], i) => { const x = i % 2 * 512, y = (i >> 1) * 96; g.fillStyle = bg; g.fillRect(x, y, 512, 96); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + 86, 512, 10); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y, 512, 6); g.fillStyle = fg; g.font = font(56); g.fillText(t, x + 256, y + 50); });
    BLADES.forEach(([t, bg, fg], i) => { const x = i * 128, y = 768; g.fillStyle = bg; g.fillRect(x, y, 128, 256); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, 110, 238); g.fillStyle = fg; g.font = font(82); [...t].forEach((ch, k) => g.fillText(ch, x + 64, y + 76 + k * 104)); });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function signsMesh(P, pile, dots) {
    const pos = [], uv = [], o = [], idx = [];
    const quad = (pts, u0, v0, u1, v1, z) => { const k = pos.length / 3; pts.forEach(p => { pos.push(...p); o.push(z); }); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const shopUV = i => [i % 2 / 2 + 0.002, 1 - ((i >> 1) + 1) * 96 / 1024 + 0.001, i % 2 / 2 + 0.498, 1 - (i >> 1) * 96 / 1024 - 0.001];
    P.blocks.filter(b => b.front).forEach((b, i) => {
        const sd = Math.sign(b.x), n = b.d > 11.5 ? 2 : 1, W = b.d / n;
        for (let k = 0; k < n; k++) {
            const s = Math.floor(rnd() * 16), zc = -b.d / 2 + W * (k + 0.5), hw = Math.min(W / 2 - 0.25, 2.9), x = sd * (WALL - 0.22), y0 = 3.32, y1 = y0 + hw * 2 * 96 / 512, L = [x, y0, zc + sd * -hw], Rr = [x, y0, zc + sd * hw];
            quad([L, Rr, [x, y1, Rr[2]], [x, y1, L[2]]], ...shopUV(s), b.z);
            const back = lin(parseInt(SHOPS[s][1].slice(1), 16)); pile.add(new THREE.BoxGeometry(0.2, y1 - y0 + 0.08, hw * 2 + 0.1), M4(sd * (WALL - 0.1), (y0 + y1) / 2, zc), b.z, back.map(v => v * 0.6), 0);
            if (rnd() < 0.55) {                                                                             // 줄무늬 차양
                const N = Math.round(hw * 2 / 0.55), st = hw * 2 / N, cc = rnd() < 0.5 ? back : [0.42, 0.05, 0.04];
                for (let j = 0; j < N; j++) { const col = j % 2 ? [0.72, 0.69, 0.62] : cc, zz = zc - hw + st * (j + 0.5); pile.add(new THREE.BoxGeometry(1.25, 0.05, st), M4(sd * (WALL - 0.62), 3.02, zz, 0, 0, sd * 0.32), b.z, col, 2); pile.add(new THREE.BoxGeometry(0.03, 0.2, st), M4(sd * (WALL - 1.21), 2.73, zz), b.z, col.map(v => v * 0.85), 2); }
            }
        }
        if (rnd() < 0.42) {                                                                                 // 튀어나온 세로 간판
            const s = Math.floor(rnd() * 8), y0 = 5.0 + rnd() * 2, w = 1.05, h = 2.1, z = b.d / 2 - 1.2, xa = sd * (WALL - 0.18), xb = sd * (WALL - 0.18 - w), l = Math.min(xa, xb), r = Math.max(xa, xb), u0 = s / 8 + 0.002, u1 = (s + 1) / 8 - 0.002;
            quad([[l, y0, z], [r, y0, z], [r, y0 + h, z], [l, y0 + h, z]], u0, 0.001, u1, 0.249, b.z); quad([[r, y0, z - 0.22], [l, y0, z - 0.22], [l, y0 + h, z - 0.22], [r, y0 + h, z - 0.22]], u0, 0.001, u1, 0.249, b.z);
            pile.add(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.2), M4((l + r) / 2, y0 + h / 2, z - 0.11), b.z, [0.05, 0.05, 0.055], 0);
        }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aO', new THREE.Float32BufferAttribute(o, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { tMap: { value: signTexture() }, uTint: { value: new V3(1, 1, 1) } }, {}),
        vertexShader: `attribute float aO; varying vec2 vU;
#include <fog_pars_vertex>
void main() { vU = uv; vec3 q = position; q.z += aO + modelMatrix[3].z; vec4 mvPosition = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; uniform sampler2D tMap; uniform vec3 uTint;
#include <fog_pars_fragment>
void main() { gl_FragColor = vec4(texture2D(tMap, vU).rgb * uTint, 1.0);
#include <fog_fragment>
}` }));
    m.frustumCulled = false; return m;
}

/* ---------- 거리 물건 ---------- */
const crossNear = (z, m) => { const k = ((z - TOP) % 75 + 75) % 75; return k < m || k > 75 - m - 6; };          // 횡단보도·신호등 둘레
function street(P, pile, drop, glows) {
    const IRON = [0.030, 0.033, 0.038], CONC = [0.30, 0.30, 0.29], WOOD = [0.27, 0.13, 0.055];
    // 건물 갓: 1층 위 띠 + 옥상 난간 + 옥상 물건
    P.blocks.forEach((b, i) => {
        const c = lin(b.c).map(v => v * 0.95), sd = Math.sign(b.x);
        if (b.front) pile.add(new THREE.BoxGeometry(b.w + 0.5, 0.35, b.d + 0.1), M4(b.x, 4.45, 0), b.z, c, 0);
        pile.add(new THREE.BoxGeometry(b.w + 0.5, 0.55, b.d + 0.2), M4(b.x, b.h - 0.1, 0), b.z, c, 0);
        if (b.front && b.h < 45) { pile.add(new THREE.BoxGeometry(2.6, 2.2, 2.6), M4(b.x - sd * 2, b.h + 1.1, R(-2, 2)), b.z, c.map(v => v * 0.8), 0); pile.add(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 10), M4(b.x - sd * 2, b.h + 1.2, 3.2), b.z, [0.16, 0.24, 0.30], 0); }
        if (b.front) for (let k = 0; k < 3; k++) { const y = 7.2 + Math.floor(rnd() * 5) * 3.5; if (y < b.h - 4) { pile.add(new THREE.BoxGeometry(0.42, 0.62, 0.9), M4(sd * (WALL - 0.2), y, R(-b.d / 2 + 1, b.d / 2 - 1)), b.z, [0.42, 0.42, 0.40], 0); } }   // 실외기
    });
    // 가로등: 기둥 자리 그대로, 목이 굽은 등
    for (let z = Z0; z < 50; z += 30) [-1, 1].forEach(sd => {
        const Z = z + (sd === 1 ? 15 : 0), x = sd * 15.8;
        pile.add(new THREE.CylinderGeometry(0.20, 0.27, 0.8, 10), M4(x, WALK + 0.4, 0), Z, IRON, 0); pile.add(new THREE.CylinderGeometry(0.075, 0.12, 5.4, 8), M4(x, WALK + 3.2, 0), Z, IRON, 0);
        for (let k = 0; k < 4; k++) { const a = k / 4 * 1.57, a2 = (k + 1) / 4 * 1.57, p = t => [x - sd * (0.75 - 0.75 * Math.cos(t)), 6.05 + 0.42 * Math.sin(t)], q = p(a), w = p(a2); pile.add(new THREE.CylinderGeometry(0.06, 0.06, Math.hypot(w[0] - q[0], w[1] - q[1]) + 0.03, 6), M4((q[0] + w[0]) / 2, (q[1] + w[1]) / 2, 0, 0, 0, -Math.atan2(w[0] - q[0], w[1] - q[1])), Z, IRON, 0); }
        pile.add(new THREE.CylinderGeometry(0.16, 0.46, 0.26, 12), M4(sd * LAMP_X, 6.32, 0), Z, IRON, 0); pile.add(new THREE.SphereGeometry(0.30, 10, 6), M4(sd * LAMP_X, 6.16, 0, 0, 0, 0, 1, 0.6, 1), Z, [1.0, 0.86, 0.60], 3);
        drop(x, Z, 0.1, 0.55, 0.6); glows.push([sd * LAMP_X, 6.1, Z, 3.4]);
    });
    // 긴 의자·쓰레기통·우체통·화단·정류장 (횡단보도 둘레는 비움)
    const at = (sd, z, fn) => { if (!crossNear(z, 7)) fn(sd, z); };
    const bench = (sd, z) => { const x = sd * 16.2; for (let k = 0; k < 3; k++) pile.add(new THREE.BoxGeometry(0.15, 0.06, 1.9), M4(x - sd * (0.02 + k * 0.18), WALK + 0.47, 0), z, WOOD, 0); [0.68, 0.86].forEach(y => pile.add(new THREE.BoxGeometry(0.05, 0.13, 1.9), M4(x + sd * 0.16, WALK + y, 0), z, WOOD, 0)); [-0.75, 0.75].forEach(q => { pile.add(new THREE.BoxGeometry(0.5, 0.06, 0.07), M4(x - sd * 0.12, WALK + 0.41, q), z, IRON, 0); [-0.34, 0.12].forEach(d => pile.add(new THREE.BoxGeometry(0.06, d > 0 ? 0.95 : 0.42, 0.07), M4(x + sd * d, WALK + (d > 0 ? 0.47 : 0.21), q), z, IRON, 0)); }); drop(x, z, 0.1, 0.9, 0.55); drop(x, z + 0.6, 0.1, 0.8, 0.4); drop(x, z - 0.6, 0.1, 0.8, 0.4); };
    const bin = (sd, z) => { const x = sd * 16.3; pile.add(new THREE.CylinderGeometry(0.30, 0.26, 0.85, 12), M4(x, WALK + 0.43, 0), z, [0.05, 0.13, 0.10], 0); pile.add(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 12), M4(x, WALK + 0.88, 0), z, IRON, 0); drop(x, z, 0.1, 0.6, 0.6); };
    const post = (sd, z) => { const x = sd * 13.2; pile.add(new THREE.BoxGeometry(0.55, 0.95, 0.5), M4(x, WALK + 0.65, 0), z, [0.50, 0.035, 0.028], 0); pile.add(new THREE.CylinderGeometry(0.275, 0.275, 0.5, 14, 1, false), M4(x, WALK + 1.12, 0, Math.PI / 2), z, [0.50, 0.035, 0.028], 0); pile.add(new THREE.BoxGeometry(0.34, 0.05, 0.02), M4(x, WALK + 0.98, 0.26), z, [0.02, 0.01, 0.01], 0); drop(x, z, 0.1, 0.65, 0.6); };
    const green = [[0.040, 0.120, 0.030], [0.060, 0.160, 0.036]], tuft = [1, 2].map(k => lump(1, 0.14, k * 2.1));
    const bed = (sd, z) => { const x = sd * 16.0; pile.add(new THREE.BoxGeometry(0.9, 0.5, 3.4), M4(x, WALK + 0.25, 0), z, CONC, 0); for (let k = 0; k < 6; k++) pile.add(tuft[k % 2], M4(x + R(-0.12, 0.12), WALK + 0.62, -1.3 + k * 0.52, 0, R(0, 6), 0, 0.40, 0.34, 0.42), z, v => green[k % 2].map(c => c * (0.45 + 0.9 * clamp((v.y - 0.7) / 0.5))), 1); [-1.2, -0.4, 0.4, 1.2].forEach(q => drop(x, z + q, 0.1, 0.9, 0.5)); };
    const stop = (sd, z) => {
        const x = sd * 14.8; pile.add(new THREE.BoxGeometry(2.3, 0.12, 5.4), M4(x, WALK + 2.62, 0), z, [0.10, 0.12, 0.14], 0); pile.add(new THREE.BoxGeometry(2.36, 0.2, 5.46), M4(x, WALK + 2.5, 0), z, IRON, 0);
        [-2.5, 2.5].forEach(q => [-0.95, 0.95].forEach(d => pile.add(new THREE.BoxGeometry(0.09, 2.5, 0.09), M4(x + d, WALK + 1.25, q), z, IRON, 0)));
        pile.add(new THREE.BoxGeometry(0.06, 1.9, 1.5), M4(x + sd * 0.95, WALK + 1.35, -1.6), z, [0.85, 0.88, 0.92], 3); pile.add(new THREE.BoxGeometry(0.1, 2.05, 1.65), M4(x + sd * 1.0, WALK + 1.35, -1.6), z, IRON, 0);
        for (let k = 0; k < 2; k++) pile.add(new THREE.BoxGeometry(0.2, 0.06, 2.6), M4(x + sd * (0.45 - k * 0.24), WALK + 0.5, 0.8), z, WOOD, 0); [-0.2, 1.8].forEach(q => pile.add(new THREE.BoxGeometry(0.4, 0.48, 0.07), M4(x + sd * 0.33, WALK + 0.24, q), z, IRON, 0));
        for (let q = -2.4; q <= 2.4; q += 0.8) { drop(x, z + q, 0.1, 1.5, 0.30); drop(x + sd * 0.7, z + q, 0.1, 0.9, 0.25); } glows.push([x, WALK + 2.0, z, 2.6]);
    };
    const STOPS = [[-1, 52], [1, 128], [1, 278], [-1, 352], [-1, 502], [1, 578], [-1, 655], [1, 728], [-1, 802], [1, 875]]; STOPS.forEach(([sd, q]) => stop(sd, Z0 + q));
    for (let i = 0; i < 80; i++) { const sd = i % 2 ? 1 : -1, z = Z0 + 5 + i * 11.2; if (STOPS.some(([, q]) => Math.abs(Z0 + q - z) < 6)) continue; at(sd, z, [bench, bed, bin, bed, post][i % 5]); }
}
/* 가로수: 자리는 퇴근길 은행나무 자리. 출근길 = 화분에 심은 초록 나무, 퇴근길 = 은행나무 + 떨어진 잎 */
function trees(P, pile, drop, gold) {
    const set = [1, 2, 3].map(k => lump(2, 0.24, k * 1.9)), tones = gold ? [[0.66, 0.335, 0.020], [0.56, 0.265, 0.016], [0.74, 0.42, 0.030]] : [[0.045, 0.150, 0.034], [0.065, 0.185, 0.040], [0.038, 0.125, 0.040]];
    const bark = gold ? [0.085, 0.048, 0.026] : [0.070, 0.045, 0.028], leaf = new THREE.PlaneGeometry(0.17, 0.13);
    P.trees.forEach((t, i) => {
        const x = t.x, s = R(0.92, 1.12), y0 = gold ? WALK : WALK + 0.55, yaw = R(0, 6);
        if (!gold) { pile.add(new THREE.BoxGeometry(1.5, 0.6, 1.5), M4(x, WALK + 0.3, 0), t.z, [0.24, 0.24, 0.235], 0); pile.add(new THREE.BoxGeometry(1.3, 0.05, 1.3), M4(x, WALK + 0.6, 0), t.z, [0.035, 0.022, 0.014], 0); drop(x, t.z, 0.1, 1.5, 0.6); }
        else pile.add(new THREE.BoxGeometry(1.2, 0.04, 1.2), M4(x, WALK + 0.01, 0), t.z, [0.045, 0.030, 0.020], 0);
        pile.add(new THREE.CylinderGeometry(0.11 * s, 0.20 * s, 3.4 * s, 9, 3, true), M4(x, y0 + 1.7 * s, 0), t.z, v => bark.map(c => c * (1.1 - 0.5 * clamp((v.y - 2) / 2))), 0);
        for (let k = 0; k < 3; k++) { const a = yaw + k * 2.1; pile.add(new THREE.CylinderGeometry(0.04, 0.08, 1.5 * s, 5), M4(x + Math.cos(a) * 0.38, y0 + 3.4 * s, Math.sin(a) * 0.38, Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55), t.z, bark, 0); }
        const cy = y0 + 4.5 * s, base = tones[i % 3], n = 10;
        for (let k = 0; k < n; k++) {
            const a = yaw + k * 2.4, top = k === 0, d = top ? 0 : R(0.55, 0.85) * s, r = (top ? 1.0 : R(0.60, 0.95)) * s, Y = cy + (top ? (gold ? 1.75 : 1.0) : (gold ? -0.9 + k * 0.26 : -0.55 + (k % 3) * 0.55)) * s;
            const tn = tones[(i + (k % 3 === 0)) % 3];
            pile.add(set[k % 3], M4(x + Math.cos(a) * d, Y, Math.sin(a) * d, 0, R(0, 6), 0, r, r * 0.92, r), t.z, v => { const h = clamp((v.y - cy + 1.8 * s) / (4 * s)), o = clamp(Math.hypot(v.x - x, v.y - cy, v.z) / (2 * s)); return tn.map(c => c * (0.36 + 0.40 * h + 0.36 * o * o)); }, 1, v => clamp((v.y - 2) / 6) * 0.10, (v, nn) => { nn.multiplyScalar(0.62).add(new V3(v.x - x, v.y - cy, v.z).multiplyScalar(0.38 / (1.8 * s))).normalize(); });
        }
        drop(x, t.z, 0.1, 0.55, 0.6); for (let k = 0; k < 6; k++) drop(x + R(-0.9, 0.9), t.z + R(-0.9, 0.9), 0.6, R(0.8, 1.3), 0.26);
        if (gold) for (let k = 0; k < 70; k++) {
            const a = R(0, 6.28), rr = Math.sqrt(rnd()) * 3.4, lx = x + Math.cos(a) * rr * 0.8, lz = t.z + Math.sin(a) * rr * 1.5, ax = Math.abs(lx); if (ax > 16.8) continue;
            pile.add(leaf, M4(lx, ax < 12 ? 0.03 : ax < 12.45 ? 0.45 : WALK + 0.03, 0, -1.57 + R(-0.25, 0.25), R(-0.2, 0.2), R(0, 6), R(0.8, 1.4)), lz, tones[k % 3].map(c => c * R(0.6, 1)), 2);
        }
        if (gold) for (let k = 0; k < 14; k++) pile.add(leaf, M4(Math.sign(x) * R(11.2, 11.95), 0.03, 0, -1.57 + R(-0.2, 0.2), 0, R(0, 6), R(0.9, 1.5)), t.z + R(-7, 7), tones[k % 3].map(c => c * R(0.6, 0.95)), 2);
    });
}
function glowMesh(list) {
    const pos = [], co = [], o = [], idx = [];
    list.forEach(([x, y, z, s]) => { const k = o.length; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { pos.push(x, y, 0); co.push(a, b, s); o.push(z); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(co, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(o, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: U.uS, uC: { value: new THREE.Vector4() } },
        vertexShader: `attribute vec3 aQ; attribute float aO; varying vec2 vQ; varying float vF; void main() { vec3 q = position; q.z += aO + modelMatrix[3].z; vec4 v = viewMatrix * vec4(q, 1.0); v.xy += aQ.xy * aQ.z * 0.5; v.z += 0.4; vQ = aQ.xy; vF = 1.0 - smoothstep(60.0, 260.0, -v.z); gl_Position = projectionMatrix * v; }`,
        fragmentShader: 'varying vec2 vQ; varying float vF; uniform vec4 uC; void main() { float r = length(vQ); float a = max(0.0, 1.0 - r); gl_FragColor = vec4(uC.rgb, uC.a * vF * (a * a * 0.55 + pow(a, 6.0))); }' }));
    m.frustumCulled = false; m.renderOrder = 6; return m;
}
/* 젖은 길에 비친 차 불빛 (출근길): 뒤 = 빨강, 앞 = 노란빛 흰색 */
function carStreaks() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), im = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = Math.min(Math.abs(x - 13), Math.abs(x - 50)) / 13, v = y / 127, w = clamp(1 - u); im.data.set([255, 255, 255, 255 * w * w * Math.pow(1 - v, 1.6) * Math.min(1, v * 9 + 0.4)], (y * 64 + x) * 4); }
    g.putImageData(im, 0, 0); const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);   // 위(v=0 쪽) = -z
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 48);
    m.frustumCulled = false; m.renderOrder = 6; const d = new THREE.Object3D(), col = new THREE.Color(); m.setColorAt(0, col.set(1, 1, 1));
    m.userData.tick = () => {
        let n = 0; const put = (o, w, l) => {
            if (!o || !o.parent || o.position.y > 1 || o.position.z > 25 || o.position.z < -170 || n > 46) return; const far = 1 - clamp((-o.position.z - 40) / 130);
            [[1, 5.2, 0.85, 0.07, 0.05, 0.50], [-1, 7.5, 0.80, 0.70, 0.50, 0.26]].forEach(([s, L, r, gg, b, k]) => { d.position.set(o.position.x, 0.055, o.position.z + s * (l / 2 + L / 2 - 0.3)); d.rotation.set(0, s > 0 ? 0 : Math.PI, 0); d.scale.set(w * 1.15, 1, L); d.updateMatrix(); m.setMatrixAt(n, d.matrix); m.setColorAt(n++, col.setRGB(r * k * far, gg * k * far, b * k * far)); });
        };
        put(player.meshGroup, player.width, player.length); enemies.forEach(e => put(e.meshGroup, e.width, e.length));
        m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    };
    return m;
}

/* ---------- 땅: 길 + 연석 + 인도 ---------- */
const SHX = -20, SHW = 40;
function groundGeo() {
    const g = new THREE.BufferGeometry(), pos = [], nor = [], idx = [], Z0 = -610, Z1 = 50;
    const q = (a, b, n) => { const k = pos.length / 3; pos.push(a[0], a[1], Z1, b[0], b[1], Z1, b[0], b[1], Z0, a[0], a[1], Z0); for (let i = 0; i < 4; i++) nor.push(...n); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    q([-12, 0], [12, 0], [0, 1, 0]); [-1, 1].forEach(s => { const I = [s * 12, 0], J = [s * 12, 0.4], K = [s * 12.4, 0.4], L = [s * 12.4, WALK], M = [s * 170, WALK]; const o = (a, b, n) => s > 0 ? q(a, b, n) : q(b, a, n); o(I, J, [-s, 0, 0]); o(J, K, [0, 1, 0]); o(K, L, [s, 0, 0]); o(L, M, [0, 1, 0]); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
function groundMat(m, key) {
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', 'varying vec3 vW, vGn;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvW = position; vGn = normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `varying vec3 vW, vGn; uniform sampler2D uN, uSh; uniform float uS, uT, uR; uniform vec3 uCam; uniform float uEdge, uMix[8];
${TONE}
${SHADE(SHX, SHW, cityMix.Z0)}
float gh(vec2 p) { p = fract(p * vec2(0.1231, 0.4562) + 0.17); p += dot(p, p + 4.532); return fract(p.x * p.y * 7.13); }
// 비친 거리: 양옆 건물(불 켜진 창·가게) + 하늘. 그림을 찍지 않고 식으로 셈
vec3 street(vec3 P, vec3 r, float rough) {
  float t = (17.0 * (r.x < 0.0 ? -1.0 : 1.0) - P.x) / (abs(r.x) < 0.001 ? 0.001 : r.x), y = P.y + r.y * t, z = P.z + r.z * t - uS, far = smoothstep(30.0, 190.0, t);
  float H = 26.0 + 44.0 * texture2D(uN, vec2(z / 225.0, 0.3 + step(0.0, r.x) * 0.31)).r, w = (1.0 - smoothstep(H - 8.0, H + 8.0, y)) * (1.0 - far * 0.85);
  vec3 b = vec3(0.050, 0.060, 0.074) + vec3(0.62, 0.36, 0.14) * smoothstep(0.60, 0.78, texture2D(uN, vec2(z / 45.0, y / 42.0)).g) * 0.20 + vec3(0.90, 0.52, 0.22) * (1.0 - smoothstep(2.4, 4.6 + rough * 2.0, y)) * (0.20 + 0.50 * texture2D(uN, vec2(z / 45.0, 0.5)).r) * (0.35 + 0.65 * far);
  return mix(vec3(0.42, 0.485, 0.55), b, w);
}
#include <common>`).replace(/vec3 outgoingLight = [^;]+;/, `
vec2 p = vec2(vW.x, vW.z - uS); vec3 Vd = uCam - vW; float dist = length(Vd); Vd /= dist;
vec2 aa = fwidth(vW.xz) + 0.0001; float px = max(aa.x, aa.y), farK = smoothstep(20.0, 110.0, dist), ax = abs(p.x), road = 12.0 - ax, wall = step(0.5, abs(vGn.x));
vec4 nA = texture2D(uN, p / 90.0), nB = texture2D(uN, p / 22.5), nC = texture2D(uN, p / 6.25); float g1 = texture2D(uN, p / 1.5).b;
float bake = shade(vW.xz); bake *= mix(0.45, 1.0, smoothstep(17.2, 15.4, ax));
float sun = getShadowMask(); vec3 alb; float gloss = 0.0, pud = 0.0;
float dz = mod(p.y - ${f(TOP)} - (p.x > 0.0 ? 15.0 : 0.0) + 15.0, 30.0) - 15.0, lx = ax - ${f(LAMP_X)}, pool = exp(-(lx * lx + dz * dz) / 15.0);
if (road > 0.0 && wall < 0.5) {
  float lane = abs(fract(p.x / 6.0) - 0.5) * 6.0, tr = smoothstep(0.75, 0.0, abs(lane - 0.95));
  alb = ${m.wet ? 'vec3(0.050, 0.054, 0.064)' : 'vec3(0.060, 0.058, 0.062)'} * (0.76 + 0.30 * nB.r + 0.22 * nA.a) * (0.74 + 0.52 * mix(g1 * (nC.b * 0.5 + 0.25) * 2.0, 0.5, farK)) * (1.0 - 0.12 * tr);
  float wear = 0.76 + 0.24 * smoothstep(0.30, 0.55, g1 * 0.6 + nC.g * 0.5);
  // 차선·횡단보도: 자리·크기는 지금과 같음
  float zz = mod(vW.z - uR + 7.5, 15.0) - 7.5, xx = abs(abs(ax - 3.0) - 3.0);
  float dash = clamp((0.15 - xx) / aa.x + 0.5, 0.0, 1.0) * min(1.0, 0.3 / aa.x) * clamp((2.5 - abs(zz)) / aa.y + 0.5, 0.0, 1.0);
  float cz = mod(p.y - ${f(TOP)}, 75.0) - 71.0, cx = abs(fract(p.x / 3.0) - 0.5) * 3.0, zebra = clamp((0.8 - cx) / aa.x + 0.5, 0.0, 1.0) * clamp((2.0 - abs(cz)) / aa.y + 0.5, 0.0, 1.0);
  float edge = clamp((0.08 - abs(ax - 11.45)) / aa.x + 0.5, 0.0, 1.0) * min(1.0, 0.16 / aa.x);
  alb = mix(alb, ${m.wet ? 'vec3(0.78, 0.80, 0.82)' : 'vec3(0.86, 0.80, 0.72)'} * wear, max(max(dash, zebra), edge * 0.8));
  gloss = 1.0; ${m.wet ? 'pud = smoothstep(0.50, 0.60, nB.r * 0.62 + nA.g * 0.42 + tr * 0.05 + smoothstep(1.6, 0.2, road) * 0.10);' : ''}
  bake = mix(1.0, bake, 0.7);
} else if (wall > 0.5 || ax < 12.4) {
  alb = vec3(0.36, 0.36, 0.35) * (0.70 + 0.30 * nC.g + 0.25 * g1); float jt = abs(fract(p.y) - 0.5); alb *= 1.0 - 0.28 * smoothstep(0.485 - aa.y, 0.495, jt) * (1.0 - smoothstep(0.2, 0.6, aa.y)); alb *= mix(1.0, 0.35 + 1.6 * vW.y, wall); gloss = 0.5;
} else {
  // 인도 돌판
  vec2 tq = p / vec2(0.90, 0.60); tq.x += 0.5 * mod(floor(tq.y), 2.0); vec2 id = floor(tq), tf = abs(fract(tq) - 0.5), ta = aa / vec2(0.90, 0.60); float tk = gh(mod(id, vec2(300.0, 750.0))), fd = 1.0 - smoothstep(0.25, 0.8, max(ta.x, ta.y));
  alb = ${m.wet ? 'mix(vec3(0.100, 0.108, 0.118), vec3(0.185, 0.190, 0.195), mix(0.5, tk, fd))' : 'mix(vec3(0.27, 0.235, 0.205), vec3(0.42, 0.365, 0.31), mix(0.5, tk, fd))'} * (0.76 + 0.26 * nC.g + 0.24 * g1);
  alb *= 1.0 - 0.45 * max(smoothstep(0.478 - ta.x, 0.494, tf.x), smoothstep(0.468 - ta.y, 0.490, tf.y)) * fd;
  float guide = step(abs(ax - 13.05), 0.0); alb *= 1.0 - 0.3 * smoothstep(0.35, 0.0, ax - 12.4); gloss = 0.8; ${m.wet ? 'pud = smoothstep(0.56, 0.66, nB.r * 0.6 + nC.r * 0.42) * 0.8;' : ''}
}
vec3 amb = ${m.SKYC} * (0.35 + 0.65 * bake), sunl = ${m.SUNC} * ${f(m.S.y)} * mix(${m.wet ? '0.62' : '0.40'}, 1.0, sun) * mix(1.0, bake, 0.8) * ${m.wet ? '1.0' : '(0.62 + 0.55 * smoothstep(0.42, 0.62, texture2D(uN, vec2(p.x / 120.0 + 0.2, p.y / 150.0)).r))'};
vec3 extra = vec3(${m.glow.slice(0, 3).map(f).join(',')}) * pool * (alb * 2.6 + ${m.wet ? '0.030' : '0.0'}), col = alb * (sunl + amb) + extra;
${m.wet ? `
{ // 젖은 표면
  vec2 wn = (nC.rg - 0.5) * 0.050 + (texture2D(uN, p / 1.5 + 0.3).rg - 0.5) * 0.060; wn = mix(wn, wn * 0.12, pud);
  if (dist < 48.0) { // 빗방울 동그라미
    for (int k = 0; k < 2; k++) { vec2 c0 = p * (k == 0 ? 0.80 : 1.30) + float(k) * 7.3, ci = floor(c0), cf = fract(c0) - 0.5; float rh = gh(mod(ci, 360.0)), tt = fract(uT * 1.15 + rh * 7.0); cf -= (vec2(gh(ci + 3.0), gh(ci + 8.0)) - 0.5) * 0.5; float rr = length(cf), w = sin((rr - tt * 0.42) * 60.0) * smoothstep(0.07, 0.0, abs(rr - tt * 0.42)) * (1.0 - tt); wn += cf / (rr + 0.01) * w * 0.10 * (0.35 + 0.65 * pud) * (1.0 - smoothstep(26.0, 48.0, dist)); }
  }
  vec3 n = normalize(vec3(wn.x, 1.0, wn.y)); if (wall > 0.5) n = vGn; vec3 r = reflect(-Vd, n); r.y = abs(r.y) + 0.002;
  float fr = (0.05 + 0.75 * pow(1.0 - clamp(dot(Vd, n), 0.0, 1.0), 3.4)) * mix(0.62, 1.0, pud) * gloss, occ = 0.45 + 0.55 * min(sun, bake);
  col = mix(col * (1.0 - 0.35 * pud), street(vW, r, 1.0 - pud) * occ, clamp(fr, 0.0, 0.85));
  // 가로등이 길게 비침
  for (int k = 0; k < 2; k++) { float sd = k == 0 ? -1.0 : 1.0, o = ${f(TOP)} + uS + (k == 0 ? 0.0 : 15.0), zl = vW.z + (vW.z - uCam.z) * 6.0 / max(uCam.y, 1.0); float zk = (zl - o) / 30.0, ze = abs(fract(zk) - 0.5) * 2.0; zl = floor(zk + 0.5) * 30.0 + o; vec3 d = vec3(sd * ${f(LAMP_X)}, 6.1, zl) - vW; float dl = length(d); d /= dl; vec3 r2 = reflect(-Vd, normalize(vec3(wn.x * 0.7, 1.0, wn.y * 0.7))); float az = d.x * r2.z - d.z * r2.x, el = d.y - r2.y; col += vec3(1.0, 0.66, 0.32) * smoothstep(0.0, 0.55, ze) * exp(-az * az * 800.0 - el * el * mix(16.0, 60.0, pud)) * 0.62 * gloss * (1.0 - smoothstep(60.0, 190.0, dist)); }
}` : `
{ // 노을이 길에 번짐
  vec3 r = reflect(-Vd, normalize(vec3((nC.r - 0.5) * 0.10, 1.0, (g1 - 0.5) * 0.10))); float k = pow(max(dot(r, normalize(vec3(0.0, 0.075, -1.0))), 0.0), 26.0); col += vec3(1.0, 0.46, 0.13) * k * 0.40 * gloss * mix(0.35, 1.0, sun) * (0.65 + 0.35 * g1);
}`}
vec3 outgoingLight = tone(col);`);
    };
    mat.customProgramCacheKey = () => 'city-hi-ground-' + key;
    return mat;
}

const SKY = {
    morning: `vec2 q = d.xz / (y + 0.22) * 0.10 + vec2(uT * 0.0016, uT * 0.0008); float a = texture2D(uN, q).r * 0.6 + texture2D(uN, q * 2.3 + 0.4).g * 0.4;
  c = mix(vec3(0.690, 0.735, 0.775), mix(vec3(0.565, 0.62, 0.67), vec3(0.735, 0.78, 0.82), smoothstep(0.35, 0.68, a)), smoothstep(0.08, 0.50, y));`,
    evening: `c = mix(vec3(0.955, 0.665, 0.385), mix(vec3(0.930, 0.575, 0.400), vec3(0.47, 0.39, 0.56), smoothstep(0.34, 0.90, y)), smoothstep(0.08, 0.52, y));
  vec2 q = d.xz / (y + 0.14) * 0.070 + vec2(uT * 0.0010, 0.0); float a = texture2D(uN, vec2(q.x, q.y * 1.8)).r * 0.62 + texture2D(uN, vec2(q.x * 2.4, q.y * 4.4)).g * 0.38, b = texture2D(uN, vec2(q.x, q.y * 1.8) + vec2(0.0, 0.016)).r * 0.62 + texture2D(uN, vec2(q.x * 2.4, q.y * 4.4 + 0.016)).g * 0.38;
  float cl = smoothstep(0.48, 0.70, a) * smoothstep(0.05, 0.24, y); c = mix(c, mix(vec3(0.62, 0.36, 0.42), vec3(1.0, 0.74, 0.46), clamp(0.55 + (a - b) * 6.0, 0.0, 1.0)), cl * 0.80);
  float s = dot(d, normalize(vec3(0.0, 0.0606, -1.0))); c += vec3(1.0, 0.55, 0.20) * (pow(max(s, 0.0), 60.0) * 0.30 + pow(max(s, 0.0), 420.0) * 0.45); c = mix(c, vec3(1.0, 0.86, 0.55), smoothstep(0.99870, 0.99885, s));`,
};
const ENV = {
    morning: d => { const y = d.y, side = Math.abs(d.x); return y < 0 ? [0.12, 0.13, 0.15] : y < 0.25 + 0.75 * side * side ? mix([0.24, 0.27, 0.31], [0.16, 0.18, 0.21], y) : [0.66, 0.71, 0.76]; },
    evening: d => { const y = d.y, side = Math.abs(d.x), s = Math.pow(Math.max(0, -d.z), 10) * clamp(1 - Math.abs(y - 0.1) * 2); return (y < 0 ? [0.17, 0.12, 0.10] : y < 0.25 + 0.7 * side * side ? [0.36, 0.22, 0.15] : mix([0.85, 0.52, 0.32], [0.45, 0.34, 0.44], y)).map((v, i) => v + s * [0.7, 0.4, 0.15][i]); },
};

HiKit.carStreaks = carStreaks;
function build() {
    const root = new THREE.Group(), P = places(), common = Pile(), dots = [[], []], glows = [];
    const sw = th => (x, z, y, r, a) => { const s = MOOD[th].S, k = th === 'evening' ? 0.8 : 0.35; dots[th === 'evening' ? 1 : 0].push([x - s.x / s.y * y * k, z - s.z / s.y * y * k, r, a]); };
    const both = (...a) => { sw('morning')(...a); sw('evening')(...a); };
    const signs = signsMesh(P, common); street(P, common, both, glows);
    const props = split(common.build(null), 'aE', 0, cityMix), blocks = split(blocksMesh(P), 'aB', 3, cityMix, true), ground = new THREE.Mesh(groundGeo()), glow = glowMesh(glows), glowM = glow.material, signM = signs.material, streaks = carStreaks();
    ground.receiveShadow = true; ground.renderOrder = 4; ground.frustumCulled = false;
    const kits = {};
    ['morning', 'evening'].forEach(t => {
        const m = MOOD[t], pile = Pile(), pm = propsMat({ S: m.Sv, SUNC: m.SUNC, SKYC: m.SKYC, BOUNCE: m.BOUNCE, wet: m.wet, lamp: m.lamp }); trees(P, pile, sw(t), t === 'evening');
        const tr = split(pile.build(pm), 'aE', 0, cityMix), sky = skyMesh(SKY[t]); root.add(tr, sky);
        kits[t] = { tr, sky, pm, bm: blocksMat(m), gm: groundMat(m, t), shade: shadeTex(dots[t === 'evening' ? 1 : 0], SHX, SHW, cityMix.Z0), env: envOf(ENV[t]) };
    });
    root.add(blocks, props, split(signs, 'aO', 0, cityMix), ground, split(glow, 'aO', 0, cityMix), streaks);
    // 새 것이 대신하는 예전 배경: 신호등(crossings)만 남기고, 횡단보도 줄무늬는 땅 셰이더가 그림
    const old = cityGroup.children.filter(o => !crossings.includes(o) && o !== ginkgoGroup); crossings.forEach(c => c.children.forEach(o => { if (o.material === zebraMat) old.push(o); }));
    return {
        root, old, mats: Object.values(kits).flatMap(k => [k.pm, k.bm, k.gm]), tick() { if (streaks.visible) streaks.userData.tick(); },
        mood(t) {
            const k = kits[t], m = MOOD[t]; Object.entries(kits).forEach(([q, v]) => { v.tr.visible = v.sky.visible = q === t; });
            blocks.paint(k.bm); props.paint(k.pm); ground.material = k.gm; streaks.visible = !!m.wet; glowM.uniforms.uC.value.set(...m.glow);
            signM.uniforms.uTint.value.set(...(m.wet ? [0.80, 0.84, 0.88] : [1.0, 0.84, 0.70])); ginkgoGroup.visible = false; sunMesh.visible = false;
            return { fog: m.fog, amb: m.amb, light: m.light, shade: k.shade, env: k.env };
        },
    };
}
HiKit.course({ themes: ['morning', 'evening'], mix: cityMix, build });
})();

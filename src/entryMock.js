// 🚪 접속 화면 새 디자인 시안 (entry-mock.html, docs/dev/entry.md) — 게임과 연결 없음. 준비(로딩)는 흉내
//  1안 '공이 깨우는 곳': 어두운 광장·집에 공이 튀고, 닿은 곳부터 색과 불이 돌아옴. 그림 = 실제 게임 장면, 깨어나는 순서 = map(점마다 3D 거리로 잰 것)
//  2안 '공 하나, 선 하나': 튈 때마다 선이 늘어 탁구대(광장) / 집 모양(집)이 되고, 그 틈이 열리며 들어감
import SPOT from '../scripts/entry-spots.json';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const O = { v: '1', at: 'plaza', t: 'evening', load: 'mid', mode: 'full', font: 'batang', ...Object.fromEntries(Q) };
const LOAD = { fast: 2, mid: 5, slow: 10 }; // 준비에 걸리는 시간 흉내(초)
const LEAP = 0.5, DRIB = 0.44, WAVE = 0.75; // 다음 곳으로 뛰기 · 제자리 튀기 · 빛이 퍼지는 시간(초)
const MSG = {
  plaza: ['탁구대를 펴는 중', '빵 굽는 중', '트리에 불 켜는 중', '모닥불 피우는 중', '거의 다 왔어요'],
  home: ['전등 켜는 중', '물고기 깨우는 중', '벽난로 피우는 중', '고양이 깨우는 중', '거의 다 왔어요'],
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const out3 = (k) => 1 - (1 - k) ** 3, in3 = (k) => k ** 3, io = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);

// ───────── 3D 장면 그림 (WebGL) ─────────
const glc = $('gl'), gl = glc.getContext('webgl', { antialias: false }), cv = $('cv'), x = cv.getContext('2d');
const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
const fail = (t) => { $('msg').textContent = t; };
if (!gl) { fail('이 브라우저에서는 3D 그림을 못 써요. 브라우저의 그래픽 가속을 켜 주세요'); throw new Error('WebGL 없음'); }
const pr = gl.createProgram();
gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }'));
gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float; varying vec2 v;
uniform sampler2D pic, map, inn; uniform vec2 fit, foc; uniform float cur, zoom, go;
vec3 pick(vec2 u) { // 잠든 색 ↔ 깨어난 색
  vec3 c = texture2D(pic, u).rgb; vec4 m = texture2D(map, u);
  float l = dot(c, vec3(.3, .59, .11)); l = l / (l + .55) * 1.4;
  vec3 dark = mix(vec3(.066, .05, .115), vec3(.285, .235, .43), l);
  float sky = max(m.g, step(.993, m.r)), n = min(floor(m.r * 5. + .01), 4.), f = m.r * 5. - n, d = cur - m.r;
  float full = smoothstep(.8, 1., cur); // 둥근 불빛 웅덩이로 있다가 마지막에 전부 이어짐
  float a = mix(smoothstep(0., .05, d) * mix(1. - smoothstep(.5, .98, f), 1., full), smoothstep(.45, 1., cur), sky);
  a = max(a, smoothstep(.96, 1., cur));
  float edge = (1. - sky) * smoothstep(0., .02, d) * (1. - smoothstep(.02, .11, d)) * (1. - smoothstep(.9, 1., cur)) * (1. - smoothstep(.6, .98, f) * (1. - full));
  return mix(dark, c, a) + vec3(1., .83, .54) * edge * .3;
}
void main() {
  vec2 u = (v - .5) * fit + .5, a = (u - foc) / zoom + foc;
  if (go <= 0.) { gl_FragColor = vec4(pick(a), 1.); return; }
  float b = sin(go * 3.1416) * .1, k = smoothstep(.35, .8, go), j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5); vec3 s = vec3(0.); // 앞으로 달려가는 번짐
  for (int i = 0; i < 12; i++) { float f = 1. - b * (float(i) + j) / 12.;
    s += mix(pick((a - foc) * f + foc), texture2D(inn, (u - .5) / mix(1.08, 1., go) * f + .5).rgb, k); }
  gl_FragColor = vec4(s / 12., 1.);
}`));
gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const U = (n) => gl.getUniformLocation(pr, n), UN = Object.fromEntries(['pic', 'map', 'inn', 'fit', 'foc', 'cur', 'zoom', 'go'].map((n) => [n, U(n)]));
const tex = ['pic', 'map', 'inn'].map((n, i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, w); gl.uniform1i(UN[n], i); return t; });
gl.activeTexture(gl.TEXTURE1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); // 순서 그림은 섞지 않음 (경계에 가는 줄이 생김)
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
const imgs = new Map();
const load = (n) => imgs.get(n) || (imgs.set(n, (async () => { const i = new Image(); i.src = `/mock/entry/${n}`; await i.decode(); return i; })()), imgs.get(n));
async function setPics() {
  const h = O.at === 'home', L = await Promise.all((h ? ['home.webp', 'home-map.webp', 'home-in.webp'] : [`plaza-${O.t}.webp`, 'plaza-map.webp', `plaza-in-${O.t}.webp`]).map(load));
  L.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); });
}

// ───────── 화면 크기 · 3D 점 → 화면 점 ─────────
let W = 1, H = 1, S = 1, D = 1;
function size() { W = innerWidth; H = innerHeight; D = Math.min(2, devicePixelRatio || 1); S = clamp(Math.min(W / 1600, H / 900), 0.5, 1.25); for (const c of [glc, cv]) { c.width = W * D; c.height = H * D; } gl.viewport(0, 0, glc.width, glc.height); $('ui').style.zoom = S; }
addEventListener('resize', size); size();
const fit = () => (W / H > 16 / 9 ? [1, (16 / 9) / (W / H)] : [(W / H) / (16 / 9), 1]);
const nrm = (a) => { const l = Math.hypot(...a); return a.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function proj(q) { // → [그림 안 x, y (아래가 0), 가까운 만큼 크기]
  const c = SPOT[O.at].cam, f = nrm(c.l.map((k, i) => k - c.p[i])), r = nrm(cross(f, [0, 1, 0])), u = cross(r, f), d = q.map((k, i) => k - c.p[i]), z = dot(d, f), t = Math.tan(c.fov * Math.PI / 360);
  return [0.5 + dot(d, r) / z / t / (16 / 9) / 2, 0.5 + dot(d, u) / z / t / 2, 1 / z / t / 2];
}
const toScr = ([u, v, k], zoom, foc) => { const F = fit(), a = (u - foc[0]) * zoom + foc[0], b = (v - foc[1]) * zoom + foc[1]; return [((a - 0.5) / F[0] + 0.5) * W, (1 - ((b - 0.5) / F[1] + 0.5)) * H, k * zoom / F[1] * H]; };

// ───────── 공 (두 안이 같이 씀): 준비가 덜 됐으면 제자리에서 톡톡, 됐으면 다음 곳으로 ─────────
let T = null, last = 0;
const N = 5;
function start() {
  const short = O.mode === 'short', first = short ? N - 1 : 0;
  T = { t: 0, i: first - 1, seg: { from: short ? N - 2 : -1, to: first, t0: 0.15, dur: 0.6 }, landT: -9, cur: short ? (N - 1) / N : 0, curFrom: short ? (N - 1) / N : 0, ready: false, go: -1, done: false, sq: 0, lines: Array(N).fill(0).map((_, i) => (i < first ? 1 : 0)), short, need: short ? 0.5 : LOAD[O.load] };
  $('title').classList.remove('off'); $('msg').className = ''; $('msg').textContent = MSG[O.at][Math.max(0, first)];
  for (const n of ['place', 'placeR', 'hud']) $(n).classList.remove('on');
  $('other').classList.toggle('off', O.at !== 'home' || short); $('shade').style.opacity = 1;
  document.body.classList.toggle('jua', O.font === 'jua'); document.body.classList.toggle('mid', O.v === '2');
}
const loaded = () => (T.short ? N : clamp(Math.floor((T.t / T.need) * N) + 1, 1, N)); // 지금 갈 수 있는 곳 수 (흉내)
function step(dt) {
  T.t += dt; const g = T.seg;
  if (g && T.t >= g.t0 + g.dur) {
    const t1 = g.t0 + g.dur; T.sq = t1;
    if (g.to !== T.i) { T.i = g.to; T.landT = t1; T.curFrom = T.cur; if (!T.ready) $('msg').textContent = MSG[O.at][Math.min(N - 1, T.i + 1)]; }
    if (T.i < N - 1 && loaded() > T.i + 1) T.seg = { from: T.i, to: T.i + 1, t0: t1, dur: LEAP };
    else if (T.i < N - 1) T.seg = { from: T.i, to: T.i, t0: t1, dur: DRIB, h: 0.32 };
    else { const h = (g.from === g.to ? g.h : 0.55) * 0.5; T.seg = h > 0.03 ? { from: T.i, to: T.i, t0: t1, dur: DRIB * Math.sqrt(h / 0.32), h } : null; }
  }
  T.cur = Math.max(T.cur, mix(T.curFrom, (T.i + 1) / N, out3(clamp((T.t - T.landT) / WAVE))));
  if (T.i >= 0) T.lines[T.i] = out3(clamp((T.t - T.landT) / 0.4));
  if (!T.ready && T.i === N - 1 && T.t > T.landT + (T.short ? 0.4 : WAVE)) {
    T.ready = true; $('msg').textContent = T.short ? '' : '아무 곳이나 눌러 들어가기'; $('msg').className = 'go';
    if (T.short || Q.get('auto')) setTimeout(enter, T.short ? 60 : 900);
  }
}
// 지금 공 자리: pts = 곳들, up(k) = 가운데서 솟는 높이
function ballK() { const g = T.seg; if (!g) return { a: T.i, b: T.i, k: 0, h: 0 }; return { a: g.from, b: g.to, k: clamp((T.t - g.t0) / g.dur), h: g.h }; }

function enter() { if (!T.ready || T.go >= 0) return; T.go = 0; $('title').classList.add('off'); $('other').classList.add('off'); }
function arrived() {
  T.done = true; $('shade').style.opacity = O.at === 'home' ? 1 : 0;
  if (O.at === 'home') { $('place').querySelector('b').textContent = '바닷가 오두막'; $('place').querySelector('span').textContent = '저녁, 나 혼자'; $('placeR').textContent = '꾸미기 손님 설정'; $('place').classList.add('on'); $('placeR').classList.add('on'); } else { $('hud').style.backgroundImage = 'url(/mock/entry/plaza-hud.webp)'; $('hud').classList.add('on'); }
}

function drawBall(px, py, r, sq = 0) {
  x.save(); x.translate(px, py); x.scale(1 + sq * 0.3, 1 - sq * 0.3);
  const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, '#f6e6c8'); g.addColorStop(1, '#c9a67c');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore();
}
const squash = () => { const q = T.t - T.sq; return T.sq && q < 0.09 ? 1 - q / 0.09 : 0; };

function paint(cur, zoom, foc, go) {
  gl.uniform2fv(UN.fit, fit()); gl.uniform2fv(UN.foc, foc); gl.uniform1f(UN.cur, cur); gl.uniform1f(UN.zoom, zoom); gl.uniform1f(UN.go, go); gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// ───────── 1안 ─────────
function frame1(dt) {
  const P = SPOT[O.at].spots, home = O.at === 'home', mePt = proj(SPOT[O.at].focus), foc = [mePt[0], mePt[1] + 0.05];
  if (T.go >= 0 && T.go < 1) { T.go = Math.min(1, T.go + dt / 1.05); if (T.go === 1) arrived(); }
  const g = Math.max(0, T.go), drift = calm ? 1 : 1.05 - 0.05 * out3(clamp(T.t / 6)), zoom = drift * (1 + 1.1 * in3(clamp(g / 0.8)));
  paint(T.cur, zoom, foc, g);
  if (g > 0.45 || T.t < 0.1) return;
  const { a, b, k, h } = ballK(), big = home ? 0.62 : 4.6; // 솟는 높이(m)
  const A = a < 0 ? [P[0].at[0] + (home ? 0.5 : 6), P[0].at[1] + (home ? 2.4 : 16), P[0].at[2]] : P[a].at, B = P[b].at;
  const lift = a < 0 ? 0 : (h !== undefined ? h * big : big) * 4 * k * (1 - k), kk = a < 0 ? k * k : k;
  const at = [mix(A[0], B[0], a < 0 ? k : k), mix(A[1], B[1], kk) + lift, mix(A[2], B[2], k)], R = home ? 0.075 : 0.36;
  const [px, py, m] = toScr(proj(at), zoom, foc), r = Math.max(R * m, 8 * S);
  if (b === N - 1 || a === N - 1) { const [sx, sy] = toScr(proj([at[0], P[N - 1].at[1], at[2]]), zoom, foc), n = clamp(1 - (at[1] - P[N - 1].at[1]) / big); x.fillStyle = `rgba(18,14,32,${0.45 * n})`; x.beginPath(); x.ellipse(sx, sy, r * 1.1, r * 0.4, 0, 0, 7); x.fill(); }
  if (!calm && T.seg && a !== b) for (let i = 1; i < 7; i++) { // 꼬리
    const q = clamp(k - i * 0.035), l2 = a < 0 ? 0 : big * 4 * q * (1 - q), w = [mix(A[0], B[0], q), mix(A[1], B[1], a < 0 ? q * q : q) + l2, mix(A[2], B[2], q)], [tx, ty] = toScr(proj(w), zoom, foc);
    x.fillStyle = `rgba(239,224,194,${0.16 * (1 - i / 7)})`; x.beginPath(); x.arc(tx, ty - r, r * (1 - i * 0.1), 0, 7); x.fill();
  }
  x.globalAlpha = 1 - clamp(g / 0.4); drawBall(px, py - r, r, squash()); x.globalAlpha = 1;
}

// ───────── 2안 ─────────
const BG = '#1e182d', INK = '#efe0c2', GOLD = '#ffd48a';
function line(p, w = 4) { x.lineWidth = w * S; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = INK; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); }
const part = (a, b, k) => [a, [mix(a[0], b[0], k), mix(a[1], b[1], k)]];
function ball2(pts, up, r) {
  const { a, b, k, h } = ballK(), A = a < 0 ? [pts[0][0] - 40 * S, -40 * S] : pts[a], B = pts[b], l = a < 0 ? 0 : (h !== undefined ? h : 1) * up * 4 * k * (1 - k);
  return [mix(A[0], B[0], k), mix(A[1], B[1], a < 0 ? k * k : k) - l - r];
}
function frame2(dt) {
  if (T.go >= 0 && T.go < 1) { T.go = Math.min(1, T.go + dt / 1.35); if (T.go === 1) arrived(); }
  const g = Math.max(0, T.go), cx = W / 2, L = T.lines, r = 13 * S, home = O.at === 'home';
  if (g > 0) paint(1, 1, [0.5, 0.5], 0.999); // 뒤에 있는 진짜 화면 (들어간 뒤 모습)
  if (g >= 1) return;
  const up = clamp(g / 0.26), hit = clamp((g - 0.36) / 0.07), open = io(clamp((g - 0.45) / 0.5)); // 준비(떠오름) → 잠깐 멈춤 → 내리꽂기 → 열림
  if (!home) {
    const y = H * 0.56, hw = 330 * S, side = [0, 1, 0, 1, 0], ext = [0.42, 0.42, 0.72, 0.72, 1]; let lw = 0.12, rw = 0.12;
    for (let i = 0; i < N; i++) { if (side[i] === 0 || i === 4) lw = mix(lw, Math.max(lw, ext[i]), L[i]); if (side[i] === 1 || i === 4) rw = mix(rw, Math.max(rw, ext[i]), L[i]); }
    lw = mix(lw * hw, cx + 20, open > 0 ? 1 : hit); rw = mix(rw * hw, cx + 20, open > 0 ? 1 : hit);
    const dy = open * H * 0.62;
    x.fillStyle = BG; x.fillRect(0, 0, W, y - dy); x.fillRect(0, y + dy, W, H);
    if (open > 0) { line([[0, y - dy], [W, y - dy]]); line([[0, y + dy], [W, y + dy]]); return; }
    const fade = 1 - hit; line([[cx - lw, y], [cx + rw, y]], 5);
    x.globalAlpha = fade; line(part([cx, y], [cx, y - 40 * S], L[1])); // 네트
    line(part([cx - hw * 0.72, y], [cx - hw * 0.72, y + 118 * S], L[4])); line(part([cx + hw * 0.72, y], [cx + hw * 0.72, y + 118 * S], L[4])); x.globalAlpha = 1;
    const pts = [-0.36, 0.36, -0.62, 0.62, -0.5].map((q) => [cx + q * hw, y]); let [bx, by] = ball2(pts, 130 * S, r);
    if (g > 0) { bx = mix(bx, cx, out3(up)); by = mix(y - r, y - 210 * S, out3(up)); by = mix(by, y - r, in3(hit)); }
    drawBall(bx, by, r, g > 0 ? 0 : squash()); return;
  }
  const y = H * 0.6, w = 150 * S, h = 130 * S, top = y - h - 96 * S, dw = 62 * S, dh = 92 * S, dx = cx, sc = 1 + 34 * in3(open); // 집 모양 → 문으로 들어가기
  const zx = (p) => [(p[0] - dx) * sc + dx, (p[1] - (y - dh / 2)) * sc + mix(y - dh / 2, H / 2, out3(open))];
  const dopen = clamp((g - 0.4) / 0.14), d0 = zx([dx - dw / 2, y - dh]), d1 = zx([dx + dw / 2, y]);
  x.fillStyle = BG; x.beginPath(); x.rect(0, 0, W, H); if (dopen > 0) { const q = (d1[0] - d0[0]) * dopen; x.rect(d1[0], d0[1], -q, d1[1] - d0[1]); } x.fill('evenodd');
  x.globalAlpha = 1 - clamp(open * 2.2); const l = (a, b, k) => k > 0 && line(part(zx(a), zx(b), k), 4);
  l([cx, y], [cx - mix(40, 200, L[0]) * S, y], 1); l([cx, y], [cx + mix(40, 200, L[0]) * S, y], 1);
  l([cx - w, y], [cx - w, y - h], L[1]); l([cx + w, y], [cx + w, y - h], L[2]);
  l([cx - w - 26 * S, y - h + 16 * S], [cx, top], L[3]); l([cx + w + 26 * S, y - h + 16 * S], [cx, top], L[3]);
  if (L[4] > 0) { x.globalAlpha *= L[4]; const [a, b] = [zx([cx + 66 * S, y - 108 * S]), zx([cx + 114 * S, y - 60 * S])]; x.fillStyle = GOLD; x.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); if (dopen <= 0) x.fillRect(d0[0], d0[1], d1[0] - d0[0], d1[1] - d0[1]); }
  x.globalAlpha = 1 - clamp(open * 3);
  const pts = [[cx, y], [cx - w, y - h], [cx + w, y - h], [cx, top], [cx - 92 * S, y]]; let [bx, by] = ball2(pts, 105 * S, r);
  if (g > 0) { bx = mix(bx, cx, up); by = y - r - Math.sin(clamp(g / 0.4) * Math.PI) * 60 * S; } // 문으로 톡
  drawBall(bx, by, r, g > 0 ? 0 : squash()); x.globalAlpha = 1;
}

function loop(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  if (T) { step(window.__entryStep ?? dt); x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); if (T.done && O.v === '1') paint(1, 1, [0.5, 0.5], 1); else (O.v === '1' ? frame1 : frame2)(window.__entryStep ?? dt); }
  if (!window.__entryHold) requestAnimationFrame(loop);
}

// ───────── 시안 단추 ─────────
const LAB = [['v', [['1', '1 공이 깨우는 곳'], ['2', '2 공 하나, 선 하나']]], ['at', [['plaza', '광장에서 시작'], ['home', '집에서 시작']]], ['t', [['evening', '저녁'], ['noon', '한낮']]], ['mode', [['full', '처음 접속'], ['short', '새로고침']]], ['load', [['fast', '준비 2초'], ['mid', '5초'], ['slow', '10초']]], ['font', [['batang', '고운바탕'], ['jua', '둥근 글꼴']]]];
function lab() {
  $('lab').classList.toggle('hide', O.lab === '0');
  $('lab').innerHTML = LAB.filter(([k]) => !(k === 't' && O.at === 'home')).map(([k, l]) => `<div>${l.map(([v, n]) => `<button data-k="${k}" data-v="${v}" class="${O[k] === v ? 'on' : ''}">${n}</button>`).join('')}</div>`).join('') + '<button class="re">다시 보기</button>';
}
async function run() { lab(); T = null; try { await setPics(); } catch (e) { console.error(e); fail('그림을 불러오지 못했어요. 새로고침해 주세요'); return; } start(); }
$('lab').addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) O[b.dataset.k] = b.dataset.v; run(); });
$('other').addEventListener('click', (e) => { e.stopPropagation(); O.at = 'plaza'; run(); });
addEventListener('click', enter); addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') enter(); });
window.__entry = { O, run, enter, get T() { return T; }, loop };
run().then(() => requestAnimationFrame(loop));

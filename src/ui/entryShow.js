// 🚪 접속 화면 그림 (docs/dev/entry.md) — 화면(document)·three는 안 씀 → 일꾼(entryWorker.js)이 그대로 불러 그림. 일꾼을 못 쓰면 entrySplash.js가 직접 부름
//  1안 '공이 깨우는 곳': 어두운 광장·집 그림에 공이 튀고, 닿은 곳부터 색과 불이 돌아옴. 깨어나는 순서 = map 그림(점마다 3D 거리로 잰 것, R = 순서 · G = 하늘)
//  2안 '공 하나, 선 하나': 튈 때마다 선이 늘어 탁구대(광장) / 집 모양(집)이 되고, 그 틈이 열리며 진짜 화면이 보임
//  준비 5단계 = 공이 닿는 5곳. 준비가 덜 됐으면 그 자리에서 톡톡 튀며 기다림 (prog(n) = 지금 갈 수 있는 곳 수, 5 = 다 됨)
const LEAP = 0.5, DRIB = 0.44, WAVE = 0.75; // 다음 곳으로 뛰기 · 제자리 튀기 · 빛이 퍼지는 시간(초)
const PIC_WAIT = 1800; // 1안 그림을 이만큼 기다려도 안 오면 2안 (ms)
export const N = 5, GO = { 1: 1.05, 2: 1.35 }; // 곳 수 · 들어가는 연출 길이(초)
const BG = '#1e182d', INK = '#efe0c2', GOLD = '#ffd48a';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const out3 = (k) => 1 - (1 - k) ** 3, in3 = (k) => k ** 3, io = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
const nrm = (a) => { const l = Math.hypot(...a); return a.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const FS = `precision highp float; varying vec2 v;
uniform sampler2D pic, map; uniform vec2 fit, foc; uniform float cur, zoom, go, vis;
vec3 pick(vec2 u) { // 잠든 색 ↔ 깨어난 색
  vec3 c = texture2D(pic, u).rgb; vec4 m = texture2D(map, u);
  float l = dot(c, vec3(.3, .59, .11)); l = l / (l + .55) * 1.4;
  vec3 dark = mix(vec3(.066, .05, .115), vec3(.285, .235, .43), l);
  float sky = max(m.g, step(.993, m.r)), n = min(floor(m.r * 5. + .01), 4.), f = m.b > 0. ? m.b : m.r * 5. - n, d = cur - (m.b > 0. ? (n + f) / 5. : m.r);
  float full = smoothstep(.8, 1., cur); // 둥근 불빛 웅덩이로 있다가 마지막에 전부 이어짐
  float a = mix(smoothstep(0., .05, d) * mix(1. - smoothstep(.5, .98, f), 1., full), smoothstep(.45, 1., cur), sky);
  a = max(a, smoothstep(.96, 1., cur));
  float edge = (1. - sky) * smoothstep(0., .02, d) * (1. - smoothstep(.02, .11, d)) * (1. - smoothstep(.9, 1., cur)) * (1. - smoothstep(.6, .98, f) * (1. - full));
  return mix(dark, c, a) + vec3(1., .83, .54) * edge * .3;
}
void main() {
  vec2 u = (v - .5) * fit + .5, a = (u - foc) / zoom + foc; vec3 bg = vec3(.118, .094, .176);
  if (go <= 0.) { gl_FragColor = vec4(mix(bg, pick(a), vis), 1.); return; }
  float b = sin(go * 3.1416) * .1, k = 1. - smoothstep(.35, .92, go), j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5); vec3 s = vec3(0.); // 앞으로 달려가는 번짐 → 투명해지며 진짜 화면
  for (int i = 0; i < 12; i++) s += pick((a - foc) * (1. - b * (float(i) + j) / 12.) + foc);
  gl_FragColor = vec4(s / 12. * k, k);
}`;

/* glc·cv = 그림판 두 장(뒤 = 1안 그림, 앞 = 공·선) · o = { v 1|2, at 'plaza'|'home', short, calm, pics { pic, map } 주소, scene { cam, spots, focus, asp(그림 가로÷세로, 없으면 16:9) }, m 휴대폰 } · say(말) = { msg } | { ready } | { v } */
export function createShow(glc, cv, o, say) {
  const x = cv.getContext('2d');
  let W = 1, H = 1, S = 1, D = 1, gl = null, UN = null, v = o.v, at = o.at, T = null, n = 0, picAt = 0, goT = -1, last = 0, first = 0;
  const calm = !!o.calm;

  function initGl(imgs) {
    gl = glc.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL 없음');
    const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); return q; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    UN = Object.fromEntries(['pic', 'map', 'fit', 'foc', 'cur', 'zoom', 'go', 'vis'].map((k) => [k, gl.getUniformLocation(pr, k)]));
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    imgs.forEach((im, i) => { // 순서 그림(1)은 섞지 않음 (경계에 가는 줄이 생김)
      const f = i ? gl.NEAREST : gl.LINEAR;
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.uniform1i(UN[i ? 'map' : 'pic'], i);
    });
    gl.viewport(0, 0, glc.width, glc.height);
  }
  // 그림 받기: 주소 또는 이 브라우저에 둔 내 집 사진(cache: 'smash-entry', entryPics.js). 위아래를 뒤집어 받아 둠 (WebGL은 아래가 0)
  async function getPic(u) {
    const r = u.startsWith('cache:') ? await (await caches.open('smash-entry')).match(u.slice(6)) : await fetch(u);
    if (!r?.ok) throw new Error('그림 없음 ' + u);
    return createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  }
  async function loadPics() {
    const no = ++picAt;
    try {
      const L = await Promise.race([Promise.all([o.pics.pic, o.pics.map].map(getPic)), new Promise((r) => setTimeout(r, PIC_WAIT, null))]);
      if (no !== picAt) return;
      if (!L) throw new Error('그림이 늦음');
      initGl(L);
    } catch (e) { if (no !== picAt) return; console.warn('[접속 화면] 2안으로:', e.message || e); gl = null; v = 2; say({ v }); }
    begin();
  }
  function begin() {
    const s = o.short, f = s ? N - 1 : 0;
    first = f; goT = -1;
    T = { t: 0, i: f - 1, seg: { from: s ? N - 2 : -1, to: f, t0: 0.15, dur: 0.6 }, landT: -9, cur: s ? (N - 1) / N : 0, curFrom: s ? (N - 1) / N : 0, ready: false, sq: 0, lines: Array(N).fill(0).map((_, i) => (i < f ? 1 : 0)) };
    say({ msg: f });
  }

  // ───────── 화면 크기 · 3D 점 → 화면 점 ─────────
  const asp = () => o.scene?.asp || 16 / 9, fit = () => (W / H > asp() ? [1, asp() / (W / H)] : [(W / H) / asp(), 1]);
  function proj(q) { // → [그림 안 x, y (아래가 0), 가까운 만큼 크기]
    const c = o.scene.cam, f = nrm(c.l.map((k, i) => k - c.p[i])), r = nrm(cross(f, [0, 1, 0])), u = cross(r, f), d = q.map((k, i) => k - c.p[i]), z = dot(d, f), t = Math.tan(c.fov * Math.PI / 360);
    return [0.5 + dot(d, r) / z / t / asp() / 2, 0.5 + dot(d, u) / z / t / 2, 1 / z / t / 2];
  }
  const toScr = ([u, w, k], zoom, foc) => { const F = fit(), a = (u - foc[0]) * zoom + foc[0], b = (w - foc[1]) * zoom + foc[1]; return [((a - 0.5) / F[0] + 0.5) * W, (1 - ((b - 0.5) / F[1] + 0.5)) * H, k * zoom / F[1] * H]; };

  // ───────── 공 (두 안이 같이 씀) ─────────
  function step(dt) {
    T.t += dt; const g = T.seg;
    if (g && T.t >= g.t0 + g.dur) {
      const t1 = T.t - (g.t0 + g.dur) > 0.25 ? T.t : g.t0 + g.dur; T.sq = t1;
      if (g.to !== T.i) { T.i = g.to; T.landT = t1; T.curFrom = T.cur; if (T.i < N - 1) say({ msg: T.i + 1 }); }
      if (T.i < N - 1 && n > T.i + 1) T.seg = { from: T.i, to: T.i + 1, t0: t1, dur: LEAP };
      else if (T.i < N - 1 || n < N) T.seg = { from: T.i, to: T.i, t0: t1, dur: DRIB, h: 0.32 };
      else { const h = (g.from === g.to ? g.h : 0.55) * 0.5; T.seg = h > 0.03 ? { from: T.i, to: T.i, t0: t1, dur: DRIB * Math.sqrt(h / 0.32), h } : null; }
    }
    T.cur = Math.max(T.cur, mix(T.curFrom, (T.i + 1) / N, out3(clamp((T.t - T.landT) / WAVE))));
    if (T.i >= 0) T.lines[T.i] = out3(clamp((T.t - T.landT) / 0.4));
    if (!T.ready && n >= N && T.i === N - 1 && T.t > T.landT + (o.short ? 0.4 : WAVE)) { T.ready = true; say({ ready: 1 }); }
  }
  // 지금 공 자리: a → b 사이 k, h = 솟는 높이
  function ballK() { const g = T.seg; if (!g) return { a: T.i, b: T.i, k: 0, h: 0 }; return { a: g.from, b: g.to, k: clamp((T.t - g.t0) / g.dur), h: g.h }; }
  function drawBall(px, py, r, sq = 0) {
    x.save(); x.translate(px, py); x.scale(1 + sq * 0.3, 1 - sq * 0.3);
    const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, '#f6e6c8'); g.addColorStop(1, '#c9a67c');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore();
  }
  const squash = () => { const q = T.t - T.sq; return T.sq && q < 0.09 ? 1 - q / 0.09 : 0; };

  // ───────── 1안 ─────────
  function frame1(g) {
    const P = o.scene.spots, home = at === 'home', mePt = proj(o.scene.focus), foc = [mePt[0], mePt[1] + 0.05];
    const zoom = (calm ? 1 : 1.05 - 0.05 * out3(clamp(T.t / 6))) * (1 + (calm ? 0 : 1.1) * in3(clamp(g / 0.8)));
    gl.uniform2fv(UN.fit, fit()); gl.uniform2fv(UN.foc, foc); gl.uniform1f(UN.cur, T.cur); gl.uniform1f(UN.zoom, zoom); gl.uniform1f(UN.go, g); gl.uniform1f(UN.vis, clamp(T.t / 0.35)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (g > 0.45 || T.t < 0.1) return;
    const { a, b, k, h } = ballK(), big = home ? 0.62 : 4.6; // 솟는 높이(m)
    const A = a < 0 ? [P[0].at[0] + (home ? 0.5 : 6), P[0].at[1] + (home ? 2.4 : 16), P[0].at[2]] : P[a].at, B = P[b].at;
    const where = (q) => { const l = a < 0 ? 0 : (h !== undefined ? h * big : big) * 4 * q * (1 - q); return [mix(A[0], B[0], q), mix(A[1], B[1], a < 0 ? q * q : q) + l, mix(A[2], B[2], q)]; };
    const p = where(k), R = home ? 0.075 : 0.36, [px, py, m] = toScr(proj(p), zoom, foc), r = Math.max(R * m, 8 * S), ground = P[N - 1].at[1];
    if (b === N - 1 || a === N - 1) { const [sx, sy] = toScr(proj([p[0], ground, p[2]]), zoom, foc), q = clamp(1 - (p[1] - ground) / big); x.fillStyle = `rgba(18,14,32,${0.45 * q * (1 - clamp(g / 0.4))})`; x.beginPath(); x.ellipse(sx, sy, r * 1.1, r * 0.4, 0, 0, 7); x.fill(); }
    if (!calm && T.seg && a !== b) for (let i = 1; i < 7; i++) { // 꼬리
      const [tx, ty] = toScr(proj(where(clamp(k - i * 0.035))), zoom, foc);
      x.fillStyle = `rgba(239,224,194,${0.16 * (1 - i / 7)})`; x.beginPath(); x.arc(tx, ty - r, r * (1 - i * 0.1), 0, 7); x.fill();
    }
    x.globalAlpha = 1 - clamp(g / 0.4); drawBall(px, py - r, r, squash()); x.globalAlpha = 1;
  }

  // ───────── 2안 ─────────
  function line(p, w = 4) { x.lineWidth = w * S; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = INK; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); }
  const part = (a, b, k) => [a, [mix(a[0], b[0], k), mix(a[1], b[1], k)]];
  function ball2(pts, up, r) {
    const { a, b, k, h } = ballK(), A = a < 0 ? [pts[0][0] - 40 * S, -40 * S] : pts[a], B = pts[b], l = a < 0 ? 0 : (h !== undefined ? h : 1) * up * 4 * k * (1 - k);
    return [mix(A[0], B[0], k), mix(A[1], B[1], a < 0 ? k * k : k) - l - r];
  }
  function frame2(g) {
    if (g >= 1) return;
    const cx = W / 2, L = T.lines, r = 13 * S;
    const up = clamp(g / 0.26), hit = clamp((g - 0.36) / 0.07), open = io(clamp((g - 0.45) / 0.5)); // 준비(떠오름) → 잠깐 멈춤 → 내리꽂기 → 열림
    if (at !== 'home') {
      const y = H * 0.56, hw = Math.min(330 * S, W * 0.42), side = [0, 1, 0, 1, 0], ext = [0.42, 0.42, 0.72, 0.72, 1]; let lw = 0.12, rw = 0.12;
      for (let i = 0; i < N; i++) { if (side[i] === 0 || i === 4) lw = mix(lw, Math.max(lw, ext[i]), L[i]); if (side[i] === 1 || i === 4) rw = mix(rw, Math.max(rw, ext[i]), L[i]); }
      lw = mix(lw * hw, cx + 20, open > 0 ? 1 : hit); rw = mix(rw * hw, cx + 20, open > 0 ? 1 : hit);
      const dy = open * H * 0.62;
      x.fillStyle = BG; x.fillRect(0, 0, W, y - dy); x.fillRect(0, y + dy, W, H);
      if (open > 0) { line([[0, y - dy], [W, y - dy]]); line([[0, y + dy], [W, y + dy]]); return; }
      line([[cx - lw, y], [cx + rw, y]], 5);
      x.globalAlpha = 1 - hit; line(part([cx, y], [cx, y - 40 * S], L[1])); // 네트
      line(part([cx - hw * 0.72, y], [cx - hw * 0.72, y + 118 * S], L[4])); line(part([cx + hw * 0.72, y], [cx + hw * 0.72, y + 118 * S], L[4])); x.globalAlpha = 1;
      let [bx, by] = ball2([-0.36, 0.36, -0.62, 0.62, -0.5].map((q) => [cx + q * hw, y]), 130 * S, r);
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
    let [bx, by] = ball2([[cx, y], [cx - w, y - h], [cx + w, y - h], [cx, top], [cx - 92 * S, y]], 105 * S, r);
    if (g > 0) { bx = mix(bx, cx, up); by = y - r - Math.sin(clamp(g / 0.4) * Math.PI) * 60 * S; } // 문으로 톡
    drawBall(bx, by, r, g > 0 ? 0 : squash()); x.globalAlpha = 1;
  }

  const me = {
    size(w, h, dpr) { W = w; H = h; D = dpr; S = o.m ? clamp(Math.min(W / 560, H / (W > H ? 480 : 760)), 0.55, 1) : clamp(Math.min(W / 1600, H / 900), 0.5, 1.25); for (const c of [glc, cv]) { c.width = Math.round(W * D); c.height = Math.round(H * D); } gl?.viewport(0, 0, glc.width, glc.height); },
    start(p = {}) { // 처음 · 곳이 바뀜(집 ↔ 광장)이면 새로
      Object.assign(o, p); v = o.v; at = o.at; n = p.n ?? n; T = null; gl = null; picAt++; say({ v });
      if (v === 1 && o.pics) loadPics(); else { v = 2; begin(); }
    },
    prog(k) { n = Math.max(n, k); },
    reset() { n = 0; },
    go() { if (goT < 0 && T) goT = 0; },
    frame(now) { // now = 초
      const dt = Math.min(0.05, Math.max(0, now - (last || now))); last = now;
      x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
      if (!T) { x.fillStyle = BG; x.fillRect(0, 0, W, H); return; }
      if (goT >= 0) goT = Math.min(1, goT + dt / GO[v]);
      step(dt);
      if (v === 1) frame1(Math.max(0, goT)); else frame2(Math.max(0, goT));
    },
    get state() { return { v, at, t: T?.t || 0, i: T?.i ?? -1, n, ready: !!T?.ready, go: goT, first }; },
  };
  return me;
}

// 바닥 무늬 (GLSL 조각). 쓰는 값: vGp 자리 · uGrain 결(r 나무 · g 천 · b 흙벽) → 채우는 값: alb 색 · gr 결 · tilt 반사 기울기 · spec.x 틈(0이면 반사 약함)
// 새 바닥은 여기에 더하고 room.floor에 이름을 적음 (⚠️ 여러 방이 같이 쓰는 파일: 있는 것은 바꾸지 말고 더하기만)
const n = (x) => x.toFixed(4), v = (c) => `vec3(${c.map(n).join(', ')})`;
// 널빤지 마루: W 폭 · L 길이 · a 어두운 판 색 · b 밝은 판 색 (빛 계산용 색, 0~1)
export const planks = ({ W, L, a, b }) => { W = n(W); L = n(L); return `
// 널빤지: 폭 W, 길이는 제각각. 틈은 멀어지면 저절로 흐려짐
  const float W = ${W}; float bx = vGp.x / W, ix = floor(bx), L = ${L};
  float by = vGp.z / L + h21(vec2(ix, 3.0)) * 7.0, iy = floor(by); vec2 id = vec2(ix, iy);
  float r1 = h21(id), r2 = h21(id + 17.0), r3 = h21(id + 41.0);
  if (uTex > 0.5) gr = texture2D(uGrain, vec2(vGp.x * 1.5 + r1 * 7.0, vGp.z * 0.36 + r2 * 5.0)).r;
  alb = mix(${v(a)}, ${v(b)}, 0.10 + 0.80 * r1); alb = mix(alb, alb * vec3(1.05, 0.93, 0.82), r3);
  alb *= 0.60 + 0.80 * gr;
  vec2 fr = vec2(fract(bx), fract(by)), fw = vec2(fwidth(bx), fwidth(by)), e = min(fr, 1.0 - fr) * vec2(W, L), px = fw * vec2(W, L);
  vec2 g2 = smoothstep(vec2(0.0), vec2(0.0035) + px, e); float fade = 0.0035 / (0.0035 + max(px.x, 0.0));
  float gap = 1.0 - (1.0 - g2.x * g2.y) * clamp(fade * 2.2, 0.0, 1.0); alb *= mix(0.38, 1.0, gap);
  tilt = (r2 - 0.5) * 0.022; spec.x = gap;`; };
// 타일 바둑판: size 한 칸 · a·b 두 색 · bump 유약이 울퉁불퉁한 정도
export const tiles = ({ size, a, b, grout = [0.42, 0.33, 0.24], bump = 0.02 }) => `
  const float T = ${n(size)}; vec2 q = vGp.xz / T, id = floor(q), f = fract(q); float r1 = h21(id + 0.5), r2 = h21(id + 21.5), r3 = h21(id + 47.5);
  float big = 0.5; if (uTex > 0.5) { gr = texture2D(uGrain, vGp.xz * 1.1 + r1 * 5.0).b; big = texture2D(uGrain, vGp.xz * 0.45 + r2 * 3.0).b; }
  alb = mix(${v(a)}, ${v(b)}, mod(id.x + id.y, 2.0)); alb *= (0.84 + 0.30 * r1) * mix(vec3(1.0), vec3(1.06, 0.95, 0.86), r3) * (0.78 + 0.26 * gr + 0.18 * big);
  vec2 px = fwidth(q) * T, e = min(f, 1.0 - f) * T; vec2 g2 = smoothstep(vec2(0.004), vec2(0.008) + px, e); float fade = 0.008 / (0.008 + max(px.x, px.y) * 0.6), gap = 1.0 - (1.0 - g2.x * g2.y) * fade;
  alb = mix(${v(grout)}, alb, gap); tilt = (r2 - 0.5) * ${n(bump)} + (big - 0.5) * ${n(bump * 2)}; spec.x = gap;`;
// 눈 온 밤의 젖은 돌길: 제각각인 판돌(가까운 점 찾기 3×3칸) + 길 가장자리에 밀려온 눈. 길 가운데 선은 rooms/snow/parts.js의 cx와 같게
const snowRoad = `
  const float S = 0.54; vec2 q = vGp.xz / S, c = floor(q), f = q - c; q = vec2(0.0); float d1 = 9.0, d2 = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), id = c + g, o = g + 0.5 + 0.44 * (vec2(h21(id), h21(id + 31.7)) * 2.0 - 1.0) - f; float d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; q = id; } else if (d < d2) d2 = d; }
  float e = (sqrt(d2) - sqrt(d1)) * S, px = fwidth(vGp.x) + fwidth(vGp.z), r1 = h21(q + 5.5), r2 = h21(q + 19.5), r3 = h21(q + 47.5), big = 0.5;
  if (uTex > 0.5) { gr = texture2D(uGrain, vGp.xz * 0.95 + r1 * 5.0).b * 0.55 + texture2D(uGrain, vGp.xz * 3.1 + r2 * 5.0).b * 0.45; big = texture2D(uGrain, vGp.xz * 0.17).b; }
  float gap = mix(smoothstep(0.012, 0.034 + px, e), 0.88, clamp(px * 5.0, 0.0, 1.0));
  alb = mix(vec3(0.050, 0.039, 0.032), vec3(0.128, 0.094, 0.070), r1) * mix(vec3(1.0), vec3(0.88, 0.97, 1.10), r3) * (0.45 + 1.10 * gr) * mix(0.8, 1.0, smoothstep(0.02, 0.10, e));
  alb = mix(vec3(0.010, 0.009, 0.010), alb, gap);
  float z = vGp.z, m = z < -10.0 ? (z + 10.0) * (z + 10.0) * 0.045 : z > 10.0 ? -(z - 10.0) * (z - 10.0) * 0.045 : 0.0, sl = abs(2.0 * 0.045 * max(0.0, abs(z) - 10.0));
  float w = (6.0 - abs(vGp.x - m) / 1.0) / sqrt(1.0 + sl * sl), sn = smoothstep(0.0, 0.16, 0.10 + 1.15 * big * big + 0.22 * sin(z * 0.9 + 1.0) * sin(z * 0.37) + (gr - 0.5) * 0.22 - (1.0 - gap) * 0.12 - w);
  alb = mix(alb, vec3(0.80, 0.85, 0.94) * (0.90 + 0.18 * gr), sn); tilt = (r2 - 0.5) * 0.05 * (1.0 - sn) + (big - 0.5) * 0.03; spec.x = mix(gap, -0.54, sn);`;
// 비 오는 거리 (출근길): 인도 돌판 + 아스팔트 도로(y가 낮은 쪽) + 차선·횡단보도 + 물웅덩이. 자리는 vLp(경기장 기준)
// 반사 = 양쪽 빌딩 벽과 흐린 하늘을 식으로 비춤 (그림을 안 찍음) → 구운 밝기로 나눠 alb에 섞어 넣음. 가볍게 3단계↑는 옅은 하늘빛만
const street = ({ x0, x1, wallL, wallR, zebra }) => `
  vec2 p = vLp.xz; vec3 E = vLc - vLp; float d = length(E); E /= d; bool road = vLp.y < -0.05;
  float n1 = 0.5, n2 = 0.5, g2 = 0.5, far = 1.0 / (1.0 + d * 0.12);
  if (uTex > 0.5) { n1 = texture2D(uGrain, p * 0.052 + 0.13, 3.5).b; n2 = texture2D(uGrain, p * 0.19, 2.5).b; gr = texture2D(uGrain, p * 0.9).b; g2 = texture2D(uGrain, p * 3.7).g; }
  float wet = n1 * 0.62 + n2 * 0.38, pud = uTex > 0.5 ? smoothstep(road ? 0.535 : 0.572, road ? 0.60 : 0.600, wet + (gr - 0.5) * 0.012) : 0.0, rough = 1.0; vec2 px = fwidth(p); vec3 base;
  if (road) {
    base = vec3(0.036, 0.039, 0.045) * (0.62 + 0.5 * n1 + 0.5 * gr) * (0.62 + 0.76 * g2);
    float lx = (p.x - ${n(x0)}) / 3.2, k = floor(lx + 0.5), off = abs(lx - k) * 3.2, wear = 0.72 + 0.5 * (gr - 0.2), soft = 0.02 + px.x;
    float dash = (abs(k - 1.0) < 0.1 || abs(k - 3.0) < 0.1) ? (1.0 - smoothstep(0.075, 0.075 + soft, off)) * (1.0 - smoothstep(1.5, 1.52 + px.y, abs(mod(p.y, 9.0) - 1.5))) : 0.0;
    float yel = abs(k - 2.0) < 0.1 ? (1.0 - smoothstep(0.055, 0.055 + soft, abs(off - 0.13))) : 0.0;
    float edge = 1.0 - smoothstep(0.05, 0.05 + soft, min(abs(p.x - ${n(x0 + 0.55)}), abs(p.x - ${n(x1 - 0.55)})));
    float az = abs(abs(p.y) - ${n(zebra)}), zb = (1.0 - smoothstep(1.6, 1.62 + px.y, az)); float bar = 1.0 - smoothstep(0.45, 0.45 + soft, abs(mod(p.x - ${n(x0 + 0.9)} + 0.8, 1.6) - 0.8));
    if (zb > 0.0 && az < 2.4) { dash = 0.0; yel *= 1.0 - zb; edge *= 1.0 - zb; }
    base = mix(base, vec3(0.62, 0.64, 0.66) * wear, max(max(dash, edge * 0.8), zb * bar) * 0.92); base = mix(base, vec3(0.70, 0.42, 0.06) * wear, yel * 0.95);
  } else {
    vec2 T = vec2(0.6, 0.6), q = p / T, id = floor(q), f = fract(q); float r1 = h21(id + 0.5), r2 = h21(id + 21.5), r3 = h21(id + 47.5);
    base = mix(vec3(0.092, 0.097, 0.093), vec3(0.176, 0.179, 0.171), r1) * mix(mix(vec3(1.0), vec3(1.12, 1.0, 0.88), r3), vec3(0.95, 1.0, 0.97), step(0.72, r2));
    base *= (0.68 + 0.36 * gr + 0.28 * n2) * (0.70 + 0.60 * mix(0.5, g2, clamp(far * 2.0, 0.0, 1.0)));
    vec2 e = min(f, 1.0 - f) * T, g3 = smoothstep(vec2(0.003), vec2(0.010) + px, e); float fade = 0.010 / (0.010 + max(px.x, px.y) * 0.7), gap = 1.0 - (1.0 - g3.x * g3.y) * fade;
    base *= mix(0.34, 1.0, gap); rough = mix(0.6, 1.0, gap); tilt = (r2 - 0.5) * 0.030 * far;
  }
  base *= mix(1.0, 0.72, pud); // 물이 고인 곳은 더 짙게
  vec2 rip = vec2(0.0);
  if (uTex > 0.5 && d < 16.0) for (int i = 0; i < 2; i++) { // 빗방울 동그라미
    float s = i == 0 ? 0.42 : 0.61; vec2 q = p / s + float(i) * 7.3, id = floor(q); float ph = h21(id + 3.0), t = fract(uTime * 0.9 + ph), a = floor(uTime * 0.9 + ph);
    vec2 c = (vec2(h21(id + a), h21(id + a + 9.0)) - 0.5) * 0.45, o = (fract(q) - 0.5 - c) * s; float l = length(o) + 1e-4, w = l - t * 0.13;
    rip += o / l * sin(w * 150.0) * exp(-w * w * 5200.0) * (1.0 - t) * (1.0 - smoothstep(9.0, 16.0, d));
  }
  float cs = clamp(E.y, 0.0, 1.0), fr = 0.035 + 0.05 * pud + 0.915 * pow(1.0 - cs, 5.0), F; vec3 e;
  if (uTex > 0.5) {
    float bump = mix(0.16, 0.012, pud) * far; vec3 N1 = normalize(vec3(tilt * (1.0 - pud) + (gr - 0.5) * bump + rip.x * (0.05 + 0.22 * pud), 1.0, (g2 - 0.5) * bump + rip.y * (0.05 + 0.22 * pud)));
    vec3 r = reflect(-E, N1); r.y = max(r.y, 0.004); float sd = r.x > 0.0 ? 1.0 : 0.0, t = (mix(${n(wallL)}, ${n(wallR)}, sd) - p.x) / (abs(r.x) < 1e-3 ? 1e-3 * (sd * 2.0 - 1.0) : r.x);
    float hy = r.y * t, hz = p.y + r.z * t, H = 20.0 + 34.0 * h21(vec2(floor(hz / 12.0), sd + 4.0)), sf = 1.0 + t * mix(0.16, 0.02, pud);
    float b = (1.0 - smoothstep(H - sf, H + sf, hy)) * (1.0 - smoothstep(20.0, 120.0, t)); vec2 wc = vec2(hz, hy) / 3.0, wf = abs(fract(wc) - 0.5); float lit = step(0.90, h21(floor(wc) + sd * 31.0)) * (1.0 - smoothstep(0.12, 0.46, max(wf.x, wf.y))) * step(hy, H);
    e = mix(mix(vec3(0.34, 0.385, 0.42), vec3(0.50, 0.55, 0.59), r.y), vec3(0.110, 0.122, 0.136) + lit * vec3(0.75, 0.40, 0.14) * mix(0.25, 1.0, pud), b);
    F = fr * mix(0.62 * rough, 1.0, pud) * (road ? 0.92 : 1.0); spec.x = pud;
  } else { e = vec3(0.38, 0.43, 0.47); F = fr * 0.45; }
  float oc = clamp(dot(lm, vec3(0.333)) * 1.25, 0.0, 1.0);
  alb = base * (1.0 - F) + e * F * oc / max(lm * shade, vec3(0.03));`;
// 해변 물가선 x = f(z). 바다(src/arena-beach.js)와 모래가 같은 식을 씀
export const BEACH_SHORE = (z) => `(-7.35 + 0.42 * sin(${z} * 0.23 + 0.6) + 0.17 * sin(${z} * 0.63 + 2.0))`;
// 모래밭 (해변): 바람 물결·발자국·젖은 모래. 해 = 해 쪽 [x, z] ÷ 높이 · shore(z) = 물가선 GLSL · trails = 발자국 줄 [시작 x, z, 방향(라디안), 길이]
// 젖은 곳만 하늘이 비침 (spec.x를 마른 곳에서 음수로 → 반사 0)
export const sand = ({ sun, shore, trails, a, b }) => `
  vec2 p = vGp.xz, g = vec2(0.0), L = vec2(${sun.map(n).join(', ')}); float hg = 0.0, h0 = 0.5, dist = length(cameraPosition - vGp), fine = 0.5, big = 0.5;
  if (uTex > 0.5) {
    for (int i = 0; i < 3; i++) { // 울퉁불퉁한 높낮이와 기울기 (큰 것 → 작은 것)
      float k = i == 0 ? 0.62 : i == 1 ? 1.45 : 3.3, am = i == 0 ? 0.24 : i == 1 ? 0.105 : 0.036 * clamp(1.6 - dist * 0.06, 0.0, 1.0);
      mat2 R = i == 1 ? mat2(0.8, 0.6, -0.6, 0.8) : mat2(0.96, -0.28, 0.28, 0.96); vec2 q = R * p * k + float(i) * 13.7, c = floor(q), w = q - c, s = w * w * (3.0 - 2.0 * w), ds = 6.0 * w * (1.0 - w);
      float A = h21(c), B = h21(c + vec2(1.0, 0.0)), C = h21(c + vec2(0.0, 1.0)), D = h21(c + 1.0), k2 = A - B - C + D;
      float nv = A + (B - A) * s.x + (C - A) * s.y + k2 * s.x * s.y; vec2 ng = ds * vec2(B - A + k2 * s.y, C - A + k2 * s.x);
      if (i > 0) { float t = 2.0 * nv - 1.0, e = sqrt(t * t + 0.012); ng *= -2.0 * t / e; nv = 1.0 - e; } else h0 = nv; // 작은 것은 등성이가 뾰족하게
      hg += am * nv; g += am * k * ng * R;
    }
    float rp = dot(p, vec2(9.0, -13.0)) + h0 * 9.0 + hg * 5.0, rf = clamp(1.3 - fwidth(rp) * 0.7, 0.0, 1.0) * smoothstep(0.30, 0.75, h0); // 바람 물결
    g += vec2(0.55, -0.83) * (cos(rp) + 0.35 * cos(rp * 2.0)) * 0.20 * rf;
    fine = texture2D(uGrain, p * 1.9).b; big = texture2D(uGrain, p * 0.31 + 0.3).b;
    if (dist < 18.0) { // 발자국: 해 쪽으로 조금 옮겨 한 번 더 봐서 파인 그늘을 만듦
      float dt = 0.0, d2 = 0.0; vec2 off = normalize(L) * 0.035;
      for (int i = 0; i < ${trails.length}; i++) {
        vec4 T = ${trails.map((t, i) => (i < trails.length - 1 ? `i == ${i} ? ` : '') + `vec4(${t.map(n).join(', ')})`).join(' : ')};
        vec2 dr = vec2(cos(T.z), sin(T.z));
        for (int j = 0; j < 2; j++) {
          vec2 q = p - T.xy + (j == 0 ? vec2(0.0) : off); float s = dot(q, dr), l = dot(q, vec2(-dr.y, dr.x)) - 0.14 * sin(s * 1.1), id = floor(s / 0.42), sd = mod(id, 2.0) * 2.0 - 1.0;
          if (s < 0.0 || s > T.w) continue;
          vec2 e = vec2(s - (id + 0.5) * 0.42, l - sd * 0.12); e.y *= e.x > 0.0 ? 1.0 : 1.35; float f = 1.0 - smoothstep(0.55, 1.15, length(e / vec2(0.135, 0.058)));
          if (j == 0) dt = max(dt, f); else d2 = max(d2, f);
        }
      }
      hg -= dt * 0.03; shade *= 1.0 + clamp((d2 - dt) * 0.55, -0.42, 0.16); alb = vec3(1.0 - dt * 0.10);
    } else alb = vec3(1.0);
  } else alb = vec3(1.0);
  float lit0 = smoothstep(0.45, 0.95, dot(lm, vec3(0.333))), rel = clamp(1.0 - dot(g, L) * 1.15 * lit0, 0.55, 1.20);
  gr = fine; alb *= mix(${v(a)}, ${v(b)}, clamp(0.15 + hg * 1.7 + (big - 0.5) * 0.35, 0.0, 1.0)) * (0.93 + 0.14 * fine) * rel;
  alb *= 1.0 + (h21(floor(p * 130.0)) - 0.5) * 0.22 * clamp(1.0 - dist * 0.12, 0.0, 1.0) * uTex; // 가까운 모래알
  float out2 = p.x - (${shore('p.y')}), wetK = 1.0 - smoothstep(1.0, 2.3, out2 + (big - 0.5) * 1.2);
  alb *= mix(vec3(1.0), vec3(0.56, 0.52, 0.49), wetK); tilt = -g.x * 0.25; spec.x = mix(-0.5385, 1.0, wetK * wetK);`;
export const FLOORS = {
  snow: snowRoad, // 눈 오는 밤 돌길
  plank: planks({ W: 0.23, L: 2.6, a: [0.47, 0.215, 0.080], b: [0.72, 0.385, 0.165] }), // 체육관 마루
  classroom: planks({ W: 0.17, L: 1.7, a: [0.42, 0.185, 0.068], b: [0.68, 0.345, 0.140] }), // 교실 마루
  bakery: tiles({ size: 0.5, a: [0.60, 0.285, 0.145], b: [0.84, 0.68, 0.46] }), // 빵집 타일
  commute: street({ x0: 4.6, x1: 17.4, wallL: -12.6, wallR: 24, zebra: 36.2 }), // 출근길 젖은 거리
  beach: sand({ sun: [-0.5, 0.3], shore: BEACH_SHORE, trails: [[1.7, 4.6, -2.75, 6.5], [4.4, 1.6, -1.95, 6.5], [-1.0, 8.6, -1.2, 5.0], [3.3, 7.6, 2.5, 5.0]], a: [0.66, 0.440, 0.205], b: [0.82, 0.590, 0.315] }), // 해변 모래
  evening: planks({ W: 0.21, L: 2.2, a: [0.50, 0.215, 0.075], b: [0.76, 0.395, 0.140] }), // 퇴근길 마루 (노을에 물든 주황 나무)
};
// 카펫 타일: 50cm 칸마다 골이 가로·세로로 번갈아. 폭신해서 반사 없음 (교육장)
const carpet = ({ size, a, b }) => `
  const float T = ${n(size)}; vec2 q = vGp.xz / T, id = floor(q), f = fract(q); float r1 = h21(id + 0.5), r2 = h21(id + 21.5), chk = mod(id.x + id.y, 2.0);
  float big = 0.5; if (uTex > 0.5) { gr = texture2D(uGrain, vGp.xz * 1.6 + r1 * 5.0).g; big = texture2D(uGrain, vGp.xz * 0.4).b; }
  float line = chk > 0.5 ? vGp.x : vGp.z, rw = fwidth(line * 42.0), rib = mix(0.5 + 0.5 * sin(line * 264.0 + (gr - 0.5) * 3.0), 0.5, clamp(rw * 1.6, 0.0, 1.0));
  alb = mix(${v(a)}, ${v(b)}, chk) * (0.86 + 0.28 * r2) * (0.62 + 0.40 * rib + 0.36 * (gr - 0.5) + 0.32 * big + (uTex > 0.5 ? 0.7 * (texture2D(uGrain, vGp.xz * 4.7).g - 0.5) : 0.0));
  vec2 px = fwidth(q) * T, e = min(f, 1.0 - f) * T; vec2 g2 = smoothstep(vec2(0.0), vec2(0.005) + px, e); float fade = 0.005 / (0.005 + max(px.x, px.y));
  alb *= 1.0 - (1.0 - g2.x * g2.y) * 0.45 * fade; spec.x = -0.53; tilt = 0.0;`;
FLOORS.training = carpet({ size: 0.5, a: [0.088, 0.110, 0.140], b: [0.134, 0.163, 0.200] });
// 초록 에폭시 + 노란 주차선: 살짝 울퉁불퉁하게 반짝이고, 선은 군데군데 닳음 (지하 주차장)
FLOORS.parking = `
  float big = 0.5, mid = 0.5; if (uTex > 0.5) { gr = texture2D(uGrain, vGp.xz * 0.9).b; mid = texture2D(uGrain, vGp.zx * 0.31 + 0.3).b; big = texture2D(uGrain, vGp.xz * 0.11).b; }
  alb = vec3(0.098, 0.186, 0.104) * (0.62 + 0.30 * gr + 0.24 * mid + 0.24 * big);
  float ax = abs(vGp.x), tr = min(abs(ax - 0.3), abs(ax - 1.1)); alb *= 1.0 - 0.13 * (1.0 - smoothstep(0.05, 0.15, tr)) * (0.5 + mid); // 바퀴 자국
  vec2 px = fwidth(vGp.xz) + 0.004; float hw = 0.06;
  float edge = 1.0 - smoothstep(hw - px.x, hw + px.x, abs(ax - 2.4)); edge *= step(-8.6, vGp.z);
  float zz = abs(fract(vGp.z / 2.5 + 0.5) - 0.5) * 2.5, bay = (1.0 - smoothstep(hw - px.y, hw + px.y, zz)) * smoothstep(3.6 - px.x, 3.6 + px.x, ax) * (1.0 - smoothstep(8.8 - px.x, 8.8 + px.x, ax));
  float line = max(edge, bay) * mix(1.0, smoothstep(0.28, 0.46, gr * 0.6 + mid * 0.5), 0.75);
  alb = mix(alb, vec3(0.80, 0.52, 0.055) * (0.72 + 0.5 * gr), line);
  tilt = (mid - 0.5) * 0.05 + (gr - 0.5) * 0.03; spec.x = 1.0 - 0.4 * line;
  // 젖은 듯 번지는 형광등 빛: 시선이 바닥에 튕겨 천장(3m)에 닿는 자리가 형광등(rooms/parking/parts.js의 LIGHTS)에 가까울수록 밝게
  vec3 R = reflect(-V, normalize(vec3((mid - 0.5) * 0.10 + (gr - 0.5) * 0.035, 1.0, (mid - 0.5) * 0.08 + (gr - 0.5) * 0.035)));
  vec2 h = vGp.xz + R.xz * (3.0 / max(R.y, 0.08)); float az = abs(h.y), mz = min(az, min(abs(az - 3.75), min(abs(az - 6.25), abs(az - 8.75)))), sz = abs(fract(h.y / 5.0 + 0.5) - 0.5) * 5.0;
  vec2 g0 = vec2(h.x / 0.62, mz / 1.0), g1 = vec2((abs(h.x) - 6.2) / 0.62, sz / 1.0);
  if (uGloss > 0.0) alb += vec3(0.90, 1.0, 0.96) * (exp(-dot(g0, g0)) + exp(-dot(g1, g1))) * (0.16 + 0.10 * gr) * (1.0 - 0.5 * line) * smoothstep(0.08, 0.3, R.y);`;

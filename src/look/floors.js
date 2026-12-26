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
  beach: sand({ sun: [-0.5, 0.3], shore: BEACH_SHORE, trails: [[1.7, 4.6, -2.75, 6.5], [4.4, 1.6, -1.95, 6.5], [-1.0, 8.6, -1.2, 5.0], [3.3, 7.6, 2.5, 5.0]], a: [0.66, 0.440, 0.205], b: [0.82, 0.590, 0.315] }), // 해변 모래
  evening: planks({ W: 0.21, L: 2.2, a: [0.50, 0.215, 0.075], b: [0.76, 0.395, 0.140] }), // 퇴근길 마루 (노을에 물든 주황 나무)
};

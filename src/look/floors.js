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
export const FLOORS = {
  snow: snowRoad, // 눈 오는 밤 돌길
  plank: planks({ W: 0.23, L: 2.6, a: [0.47, 0.215, 0.080], b: [0.72, 0.385, 0.165] }), // 체육관 마루
  classroom: planks({ W: 0.17, L: 1.7, a: [0.42, 0.185, 0.068], b: [0.68, 0.345, 0.140] }), // 교실 마루
  bakery: tiles({ size: 0.5, a: [0.60, 0.285, 0.145], b: [0.84, 0.68, 0.46] }), // 빵집 타일
  evening: planks({ W: 0.21, L: 2.2, a: [0.50, 0.215, 0.075], b: [0.76, 0.395, 0.140] }), // 퇴근길 마루 (노을에 물든 주황 나무)
};

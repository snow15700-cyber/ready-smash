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
export const FLOORS = {
  plank: planks({ W: 0.23, L: 2.6, a: [0.47, 0.215, 0.080], b: [0.72, 0.385, 0.165] }), // 체육관 마루
  classroom: planks({ W: 0.17, L: 1.7, a: [0.42, 0.185, 0.068], b: [0.68, 0.345, 0.140] }), // 교실 마루
  bakery: tiles({ size: 0.5, a: [0.60, 0.285, 0.145], b: [0.84, 0.68, 0.46] }), // 빵집 타일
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

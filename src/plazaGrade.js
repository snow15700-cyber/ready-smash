// 🎨 마무리 색보정을 재질 안에서 바로 (optimization.md 7-B 안 ①, 12/7 사용자 확정: 기본으로 켬 — 주소 ?grade=post 면 예전 마무리 그리기로 비교)
// 예전(plazaLook.js createPost): 광장을 큰 그릇(HalfFloat + 계단 줄이기 4배)에 한 번 그리고 화면에 마무리를 한 번 더 → 큰 화면 한 장이 더 듦.
// 여기: 같은 계산(ACES · 그늘 차갑게/밝은 곳 따뜻하게 · 가장자리 어둡게 · 띠 무늬 막기 · amt 섞기)을 three.js '사용자 톤 매핑'에 넣어
//       물체를 그리는 그 자리에서 바로 함. 그릇·마무리 한 번이 통째로 빠짐.
//  - 톤 매핑을 켰다 껐다 하면 셰이더를 새로 만들어 '툭' → 늘 켜 두고, 광장이 안 보이면 amt 0 = 예전과 똑같은 계산 길(안개 순서까지)
//  - 예전처럼 안개를 먼저 섞고 색보정 (three.js 기본은 색보정 뒤에 안개라 순서를 바꿈, amt > 0일 때만)
//  - 안개색은 화면용 밝기로 들어오므로 색보정 앞에서는 계산용 밝기로 바꿔 섞음 (안 바꾸면 밤바다 끝이 희뿌연 띠로 보임, 12/24 사용자 확정)
//  - 값(시간대마다 바뀜)은 모든 재질이 같은 물건을 가리키게 해서 한 번만 바꾸면 됨
// 보기만 다름 — 판정·네트워크와 상관없음.
import * as THREE from 'three';

export const GRADE_MAT = new URLSearchParams(location.search).get('grade') !== 'post';

// 더하기 빛(네온 하늘 격자)은 색보정 뒤에 더해져 예전보다 밝음 → 그만큼 옅게 (스크린샷 맞춤)
export const ADD_K = Number(new URLSearchParams(location.search).get('addk')) || 0.25;

// 👁️ 눈 편하게 (시안, 광장만 — plaza/sky.md): ?eye=1 절반 · ?eye=2 전부. 색감은 두고 명암만 부드럽게:
//   어두운 곳은 색보정 앞뒤 중 밝은 쪽, 밝은 곳은 어두운 쪽 밝기를 따름. 기본 0 = 지금 모습 그대로
export const EYE = { 1: 0.5, 2: 1 }[new URLSearchParams(location.search).get('eye')] || 0;

// 모든 재질이 같이 보는 값 (plain 객체 = three.js가 재질마다 복사하지 않음)
export const GU = {
  a: { x: 0, y: 1, z: 0.2, w: 0 }, // x amt(0 = 끔) · y 밝기(exposure) · z 가장자리 어둡게 · w 명암 부드럽게(EYE)
  s: { x: 1, y: 1, z: 1, w: 0 }, // 그늘 색
  h: { x: 1, y: 1, z: 1, w: 0 }, // 밝은 곳 색
  r: { x: 1, y: 1, z: 0, w: 0 }, // 그리는 화면 크기(픽셀)
};

let done = false;
export function installGrade(renderer) {
  if (!GRADE_MAT || done) return;
  done = true;
  for (const lib of Object.values(THREE.ShaderLib)) {
    lib.uniforms.gradeA = { value: GU.a }; lib.uniforms.gradeS = { value: GU.s };
    lib.uniforms.gradeH = { value: GU.h }; lib.uniforms.gradeR = { value: GU.r };
  }
  const C = THREE.ShaderChunk;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
uniform vec4 gradeA, gradeS, gradeH, gradeR;
vec3 gradeRRT(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 CustomToneMapping( vec3 c0 ) {
  const mat3 I = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
  const mat3 O = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
  vec3 c = c0 * gradeA.y / 0.6; c = I * c; c = gradeRRT(c); c = O * c; c = clamp(c, 0.0, 1.0);
  float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(gradeS.rgb, gradeH.rgb, smoothstep(0.05, 0.6, L));
  if (gradeA.w > 0.0) {
    float L0 = dot(clamp(c0, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722)), L1 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float Lt = mix(L1, mix(max(L0, L1), min(L0, L1), smoothstep(0.08, 0.40, L0)), gradeA.w);
    c = min(c * min(Lt / max(L1, 0.0005), 4.0), vec3(1.0));
  }
  vec2 d = (gl_FragCoord.xy / gradeR.xy - 0.5) * vec2(gradeR.x / gradeR.y, 1.0);
  c *= 1.0 - gradeA.z * smoothstep(0.45, 1.1, length(d) * 1.25);
  return mix(clamp(c0, 0.0, 1.0), c, gradeA.x);
}`);
  const FOG = C.fog_fragment;
  C.tonemapping_fragment = `
#if defined( TONE_MAPPING )
  if ( gradeA.x > 0.0 ) {
    ${FOG.replaceAll('fogColor', 'sRGBTransferEOTF( vec4( fogColor, 1.0 ) ).rgb')}
    gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
  }
#endif
`;
  C.fog_fragment = `
#if defined( TONE_MAPPING )
  if ( gradeA.x <= 0.0 ) {
    ${FOG}
  } else {
    gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
  }
#else
  ${FOG}
#endif
`;
  renderer.toneMapping = THREE.CustomToneMapping;
}

// 이번 프레임 광장 값 넣기 (plazaSky가 매 프레임). post = createPost와 같은 이름의 값
const tc = new THREE.Color(), sz = new THREE.Vector2();
export function setGrade(renderer, { amt, exposure, vig, shade, high, soft = 0 }) {
  GU.a.x = amt; GU.a.y = exposure; GU.a.z = vig; GU.a.w = soft;
  tc.set(shade); GU.s.x = tc.r; GU.s.y = tc.g; GU.s.z = tc.b;
  tc.set(high); GU.h.x = tc.r; GU.h.y = tc.g; GU.h.z = tc.b;
  renderer.getDrawingBufferSize(sz); GU.r.x = sz.x; GU.r.y = sz.y;
}
// 그린 뒤 끔 (광장이 안 보이는 프레임은 예전과 똑같이)
export function clearGrade() { GU.a.x = 0; }
// 물결 때 광장 색감 ↔ 경기 배경 색감을 k(0~1)만큼 섞기. from = keepGrade()로 기억한 광장 값, to = 배경의 grade
export const keepGrade = () => ({ a: { ...GU.a }, s: { ...GU.s }, h: { ...GU.h } });
export function mixGrade(renderer, from, to, k) {
  setGrade(renderer, to);
  if (!from) { GU.a.x *= k; return; }
  const on = from.a.x > 0.01; // 광장 색감이 꺼져 있었으면(느린 PC) 진하기만 올림
  GU.a.x = from.a.x + (GU.a.x - from.a.x) * k;
  if (on) for (const [g, f, ks] of [[GU.a, from.a, 'yzw'], [GU.s, from.s, 'xyz'], [GU.h, from.h, 'xyz']]) for (const c of ks) g[c] = f[c] + (g[c] - f[c]) * k;
}

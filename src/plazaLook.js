// 광장 분위기 (11/29 사용자 확정: 기본 C, 느리면 저절로 B — plaza.md 9장. 2단계부터 모든 시간대·날씨, 값은 plazaSky.js postFromSky가 계산)
// 주소 ?look=A|B|C|D 로 고정(시험용, 이때는 저절로 내려가지 않음).
//   A 지금 모습
//   B 빛만 다듬기: 낮고 따뜻한 해 + 차가운 하늘빛(그늘이 푸르게) + 땅에서 올라오는 따뜻한 빛 + 부드러운 그림자 + 해 쪽으로 따뜻한 안개 (부담 거의 없음)
//   C B + 마무리 한 번 그리기(영화 같은 색 보정 ACES · 밝은 곳 따뜻/그늘 차갑게 · 가장자리 살짝 어둡게) + 흉내 낸 구석 그늘(벽 밑동을 어둡게, 재질 안 계산이라 공짜)
//   D C + 가벼운 빛 번짐(블룸, 화면의 1/4 크기로만 계산)
// 진짜 구석 그늘(SSAO)은 노트북에 무거워서 안 씀 (사용자 확인 11/29).
// 보기만 다름 — 판정·네트워크와 상관없음. 광장이 보일 때만 켜짐 (경기 화면은 그대로).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { WX2, WXU } from './plazaWeather2.js';
import { ISLAND } from './campusLayout.js';
import { ISLE } from './games/island/flag.js';
import { PLZ } from './plazaFrame.js';
import { ISLE_SNOW, ISLE_SNOW_GLSL, ISLE_SNOW_PARS } from './games/island/snowMap.js';
import { SKIN, kindOf, skinShader } from './games/island/skin.js';
import { PIER } from './campusLayout.js';
import { PERF_ON, hold, pmark } from './perfProbe.js';

const q = (new URLSearchParams(location.search).get('look') || '').toUpperCase();
const FORCED = q.length === 1 && 'ABCD'.includes(q);
const LITE_KEY = 'smash-lite-look'; // (예전) 느려서 B로 내려간 브라우저 — 이제는 아래 smash-lite-step으로 (지우기만)
const STEP_KEY = 'smash-lite-step'; // 느려서 몇 단계까지 가볍게 했는지 (0~4, 지우면 다시 처음 모습부터)
const lq = new URLSearchParams(location.search).get('lite');
const LITE_FORCED = lq != null && /^[0-4]$/.test(lq); // ?lite=0~4 로 고정 (시험용, 이때는 저절로 안 내려감)
// 🖥️ 화질 5단계 (12/27 사용자 확정): 최상(0)~최하(4). 기본 중(2, 1/2 사용자 확정). 고르기 전에만 느리면 저절로 낮추고, ⚙️ 설정에서 직접 고르면 그대로 지킴
export const QUAL = ['최상', '상', '중', '하', '최하'];
const PICK_KEY = 'smash-qual', RESET_KEY = 'smash-qual-v2'; // 직접 고른 것 · 예전 기억(직접 고른 것도)을 지우고 모두 기본 '중'으로 한 번 맞췄는지
const GLASS_KEY = 'smash-lite-glass', HOME_KEY = 'smash-lite-home'; // 창 뒤 흐림(main.js) · 내 집·마을(homeLite.js)
try { if (!localStorage.getItem(RESET_KEY)) { for (const k of [STEP_KEY, LITE_KEY, PICK_KEY, GLASS_KEY, HOME_KEY]) localStorage.removeItem(k); localStorage.setItem(RESET_KEY, '1'); } } catch {}
export const QUAL_DEF = 2; // 기본 화질 '중'
let saved = QUAL_DEF, picked = false;
if (lq === '0' && !PERF_ON) try { for (const k of [STEP_KEY, LITE_KEY, PICK_KEY]) localStorage.removeItem(k); } catch {} // ?lite=0 = 기억 지우기 (다음부터 처음 모습에서 다시 잼). 렉 찾기 판(?fps=1)과 같이 쓰면 안 지움 — 고사양으로 재고 나서 원래 단계로 돌아가게
try { saved = Math.min(4, Math.max(QUAL_DEF, parseInt(localStorage.getItem(STEP_KEY), 10) || 0)); } catch {}
try { const p = localStorage.getItem(PICK_KEY); if (/^[0-4]$/.test(p || '')) { saved = +p; picked = true; } } catch {}
export const qualPicked = () => picked; // 직접 골랐으면 저절로 낮추는 것들(liteGuard·homeGuard·glassGuard)이 모두 쉼
// 가볍게 단계 (12/15 재설계): 0 처음(DPR≤1.5 · 그림자 2048 · C) · 1 그림자 1024 · 2 선명도 0.8배(≤1.2) · 3 분위기 B + 선명도 1 · 4 그림자 512 + 선명도 1
export const lite = { step: LITE_FORCED ? +lq : saved };
// 0=A 1=B 2=C 3=D. 3단계부터 분위기 B로 내려감 (GRADE_MAT 기본이라 0~2단계는 그릇 없이 색보정 유지)
export const LOOK = FORCED ? 'ABCD'.indexOf(q) : lite.step >= 3 ? 1 : 2;
export const look = { level: LOOK };
// 구석 그늘 세기 (모든 재질이 같이 씀). plazaSky가 시간대(pp)에 맞춰 바꿈
export const AO = { value: 0 };

// 화면 선명도(픽셀 비율): 내장 그래픽 노트북 고배율(2배+MSAA) 과부하 방지를 위해 기본 상한 1.5
// 2단계: 0.8배(1~1.2 사이) · 3~4단계: 1
export function pxRatio() {
  const base = Math.min(window.devicePixelRatio || 1, 1.5);
  if (base <= 1 || lite.step < 2) return base;
  return lite.step >= 3 ? 1 : Math.min(1.2, Math.max(1, base * 0.8));
}
// 해 그림자 그림 크기: 0단계 2048 · 1~3단계 1024 · 4단계 512
export const shadowSize = () => (lite.step >= 4 ? 512 : lite.step >= 1 ? 1024 : 2048);
// 지금 단계를 화면에 바로 적용 (선명도·그림자·분위기)
function applyLite(world) {
  if (!FORCED) {
    look.level = lite.step >= 3 ? 1 : 2;
    if (look.level < 2) AO.value = 0;
  }
  const r = world.renderer;
  if (r.getPixelRatio() !== pxRatio()) r.setPixelRatio(pxRatio());
  const sun = world.scene.children.find((o) => o.isDirectionalLight);
  const n = shadowSize();
  if (sun && sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.setScalar(n); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}

// ───── 느리면 저절로 가볍게 (12/15) ─────
// 광장(낚시 포함)이 보이는 동안 2초씩 프레임을 재서, 세 번 연달아(6초) 44fps 아래면 한 단계 내리고 이 브라우저에 기억.
// 자동 회복은 하지 않음 (가만히 있을 때 잘못 올라가는 것 방지). ⚙️ 설정에서 화질을 직접 골랐으면 재지 않음
const G = { t0: 0, n: 0, dts: [], last: 0, on0: 0, slow: 0 };
const SLOW_FPS = 44;
export function pickQual(step, world) {
  picked = true;
  lite.step = Math.min(4, Math.max(0, Math.round(step)));
  G.slow = 0; G.t0 = 0; G.on0 = 0;
  try {
    localStorage.setItem(PICK_KEY, String(lite.step));
    for (const k of [STEP_KEY, LITE_KEY, HOME_KEY]) localStorage.removeItem(k);
    if (lite.step >= 4) localStorage.setItem(GLASS_KEY, '1'); else localStorage.removeItem(GLASS_KEY);
  } catch {}
  document.documentElement.classList.toggle('lite-glass', lite.step >= 4); // 창 뒤 흐림은 최하에서만 끔
  if (world) applyLite(world);
  window.dispatchEvent(new Event('smash-lite-change'));
}
export function liteGuard(now, world) {
  if (LITE_FORCED || picked || lite.step >= 4) return;
  if (hold.on) { G.last = 0; return; } // 🔎 렉 찾기 판이 재는 중 — 끼어들지 않음 (끝나면 처음부터 다시 잼)
  if (now - G.last > 1.5) { G.t0 = 0; G.n = 0; G.on0 = now; G.slow = 0; } // 처음·탭 다녀옴·광장 밖에 있다 옴 → 다시
  const dt = now - G.last;
  G.last = now;
  if (now - G.on0 < 3) return; // 막 켜진 직후(셰이더 준비)는 빼고
  if (!G.t0) { G.t0 = now; G.n = 0; G.dts = []; return; }
  G.n++; G.dts.push(dt);
  if (now - G.t0 < 2) return;
  // 늘 느린지만 봄: 가장 오래 걸린 몇 장(5%, 적어도 2장)은 빼고 평균 — 무언가 준비하느라 툭 끊긴 것을 '느린 PC'로 잘못 보지 않게 (12/26)
  const d = G.dts.sort((a, b) => a - b).slice(0, Math.max(1, G.n - Math.max(2, Math.ceil(G.n * 0.05))));
  const fps = d.length / d.reduce((a, b) => a + b, 0);
  G.t0 = now; G.n = 0; G.dts = [];
  G.slow = fps < SLOW_FPS ? G.slow + 1 : 0;
  if (G.slow < 3) return;
  G.slow = 0; G.t0 = 0; G.on0 = now; // 내린 뒤 3초 쉬고 다시 잼
  while (lite.step < 4) {
    const before = [lite.step >= 3 ? 1 : 2, pxRatio(), shadowSize()].join();
    lite.step++;
    if ([lite.step >= 3 ? 1 : 2, pxRatio(), shadowSize()].join() !== before) break;
  }
  applyLite(world);
  try { localStorage.setItem(STEP_KEY, String(lite.step)); } catch {}
  window.dispatchEvent(new Event('smash-lite-change'));
  pmark(`화질을 ${lite.step}단계로 낮춤 (${fps.toFixed(0)}fps)`);
  console.info(`[가볍게] 느려서 ${lite.step}단계로 (fps ${fps.toFixed(0)})`);
}

// ───── 흉내 낸 구석 그늘 (C·D): 서 있는 면(벽·기둥·나무 밑동)의 땅에 가까운 부분을 조금 어둡게 ─────
// 땅 높이(0)~1.1m 사이를 서서히. 바닥처럼 누운 면은 그대로, 땅보다 많이 아래(절벽·바다)는 그대로.
// ?wx2=1 (비·눈 새 모습 시안, plazaWeather2.js): 같은 계산에 '위를 향한 면에 눈 쌓임(H)'·'젖은 바닥(C)'도 붙임 — B에서도 붙임
const FAR_Z = 2.4; // 마을로 가는 길 (farVillage.js FAR_ROAD.z — 서로 불러오지 않게 숫자로)
const BASE = THREE.Material.prototype.onBeforeCompile;
// 내 집과 같이 쓰는 재질(homeBuild.js toon)은 광장용 복사본으로: 안 그러면 광장 눈이 집 안 마루·가구 윗면까지 하얗게 덮음 (12/26 '마루 3색이 똑같음')
const own = new Map();
const ownOf = (m) => { if (!m?.userData?.common) return m; if (!own.has(m)) { const c = m.clone(); delete c.userData.common; own.set(m, c); } return own.get(m); };
export function ownMats(root) { root.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(ownOf) : ownOf(o.material); }); }
export function addGroundAO(mt) {
  if ((LOOK < 2 && !WX2) || !(mt.isMeshLambertMaterial || mt.isMeshPhongMaterial || (SKIN && mt.isMeshToonMaterial)) || mt.transparent || mt.userData.ao) return mt;
  if (mt.onBeforeCompile !== BASE) return mt; // 바다 물결처럼 이미 자기 셰이더가 있는 것은 그대로
  mt.userData.ao = true;
  const SK = SKIN ? kindOf(mt) : ''; // 🎨 새 섬 표면 (land 땅 · pave 길 · rock 절벽 · etc 나머지)
  const SW = WX2 && !mt.userData.noSnow; // 물에는 눈·젖음 안 붙임
  mt.onBeforeCompile = (sh) => {
    sh.uniforms.aoAmt = AO; Object.assign(sh.uniforms, PLZ);
    if (SW) Object.assign(sh.uniforms, WXU, ISLE ? ISLE_SNOW : null);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uPlz;\nvarying vec3 vAoW;\nvarying float vAoUp;' + (SW ? '\nvarying float vSnUp;' : ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 aoW = vec4(transformed, 1.0);
        vec3 aoN = objectNormal;
        #ifdef USE_INSTANCING
          aoW = instanceMatrix * aoW; aoN = mat3(instanceMatrix) * aoN;
        #endif
        vAoW = (uPlz * (modelMatrix * aoW)).xyz; // 광장 기준 자리 (plazaFrame.js)
        vAoUp = abs(normalize(mat3(modelMatrix) * aoN).y);${SW ? '\n        vSnUp = normalize(mat3(modelMatrix) * aoN).y;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uPlz;\nvarying vec3 vAoW;\nvarying float vAoUp;\nuniform float aoAmt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (aoAmt > 0.005) {
          float aoH = vAoW.y;
          float aoK = (1.0 - smoothstep(0.0, 1.4, aoH)) * step(-0.2, aoH) * (1.0 - vAoUp);
          diffuseColor.rgb *= 1.0 - aoAmt * aoK;
        }${SW ? SNOW_WET : ''}`)
      .replace('#include <common>', SW ? '#include <common>\nvarying float vSnUp;\nuniform float snowTop;\nuniform float west;\nuniform float wet;\nuniform vec3 wetCol;' + (ISLE ? ISLE_SNOW_PARS : WEST_SNOW) : '#include <common>');
    if (SK) skinShader(sh, SK);
  };
  mt.customProgramCacheKey = () => (SW ? 'groundAO2' : 'groundAO') + SK;
  mt.needsUpdate = true; // 소품 모델은 늦게 와서 이미 한 번 그려졌을 수 있음 → 다시 준비
  return mt;
}

// H 위를 향한 면(지붕·나뭇잎·벤치 윗면·잔디밭·선착장 판·먼 산)에 눈. 1m 칸마다 조금씩 덜 쌓여 얼룩덜룩
// C 젖은 바닥: 누운 면 + 땅 높이(광장 0 · 선착장 판 PIER.y, 0.6m 아래)만 살짝 진하게 + 하늘빛 (어둡게 만들지 않게 0.85배까지만)
// 맑은 날(snowTop == 0 && wet == 0)에는 uniform 분기로 전체 연산을 건너뜀
// 🏔️ 섬 서쪽 끝(마을 다리 쪽)으로 갈수록 눈이 얼룩얼룩 → 하얗게 (village.md 27장). 마을로 가는 길은 바퀴 자리 두 줄만 옅게 녹음
const WEST_SNOW = `
  float westSnow(vec3 w) {
    vec2 p = w.xz;
    float n = sin(p.x * 1.3 + sin(p.y * 0.9) * 1.4) * sin(p.y * 1.1 + sin(p.x * 0.7 + 2.0) * 1.6) + 0.45 * sin(p.x * 3.1 + p.y * 1.7) * sin(p.y * 2.9 - p.x * 1.3);
    float g = (${ISLAND.x0 + 9.5} - p.x) / 9.0; // 0 = 길가 ~ 1 = 서쪽 끝
    float k = smoothstep(0.34, 0.62, g + n * 0.17);
    float r = abs(p.y - ${FAR_Z}); // 마을로 가는 길 가운데에서
    float tr = (1.0 - smoothstep(0.22, 0.42, abs(r - 0.72))) * step(w.y, 0.12);
    return k * 0.92 * (1.0 - 0.72 * tr);
  }`;
const SNOW_WET = (ISLE ? ISLE_SNOW_GLSL : '') + `
        bool wsOn = ${ISLE ? 'false' : 'west > 0.5'} && vAoW.x < ${ISLAND.x0 + 11}.0 && vAoW.x > ${ISLAND.x0 - 3}.0 && abs(vAoW.z - ${(ISLAND.z0 + ISLAND.z1) / 2}.0) < ${(ISLAND.z1 - ISLAND.z0) / 2 + 3}.0;
        if (wsOn || snowTop > 0.005 || wet > 0.005) {
          float snK = smoothstep(0.55, 0.85, vSnUp);
          float snN = fract(sin(dot(floor(vAoW.xz * 1.5), vec2(12.9898, 78.233))) * 43758.5453);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.97, 1.0), max(snowTop * (0.7 + 0.3 * snN), ${ISLE ? '0.0' : 'wsOn ? westSnow(vAoW) : 0.0'}) * snK);
          float wH = vAoW.y, wP = vAoW.y - (${PIER.y.toFixed(2)});
          float wK = smoothstep(0.9, 0.98, vSnUp) * ((1.0 - smoothstep(0.1, 0.6, wH)) * step(-0.2, wH) + (1.0 - smoothstep(0.1, 0.6, wP)) * step(-0.2, wP));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.85 + wetCol * 0.1, wet * wK);
        }`;

// ───── 마무리 그리기 (C·D) ─────
// 장면을 한 번 그림(따로 그릇에, 계단 현상 줄이기 4배) → (D: 1/4 크기에서 밝은 곳만 뽑아 흐리게) → 한 번에 색 보정·번짐·가장자리 어둡게
const FINAL = {
  uniforms: {
    tScene: { value: null }, tBloom: { value: null }, bloom: { value: 0 }, amt: { value: 1 }, exposure: { value: 1 }, vig: { value: 0.2 },
    shade: { value: new THREE.Color('#ffffff') }, high: { value: new THREE.Color('#ffffff') }, aspect: { value: 1 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    uniform sampler2D tScene, tBloom; uniform float bloom, exposure, vig, aspect, amt; uniform vec3 shade, high; varying vec2 vUv;
    vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
    vec3 aces(vec3 c){
      const mat3 I = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
      const mat3 O = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
      c *= exposure / 0.6; c = I * c; c = RRTAndODTFit(c); c = O * c; return clamp(c, 0.0, 1.0);
    }
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }
    void main(){
      vec3 c0 = texture2D(tScene, vUv).rgb;
      vec3 c = aces(c0 + texture2D(tBloom, vUv).rgb * bloom);
      float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c *= mix(shade, high, smoothstep(0.05, 0.6, L)); // 그늘은 차갑게, 밝은 곳은 따뜻하게
      vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
      c *= 1.0 - vig * smoothstep(0.45, 1.1, length(d) * 1.25);
      c = toSRGB(mix(clamp(c0, 0.0, 1.0), c, amt)); // amt 0 = 예전과 같은 모습 (아직 안 맞춘 시간대)
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; // 띠 무늬 막기
      gl_FragColor = vec4(c, 1.0);
    }`,
  depthTest: false, depthWrite: false,
};
// 밝은 곳만 뽑기 (D)
const BRIGHT = {
  uniforms: { tScene: { value: null }, th: { value: 1 } },
  vertexShader: FINAL.vertexShader,
  fragmentShader: `uniform sampler2D tScene; uniform float th; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tScene, vUv).rgb; float L = max(c.r, max(c.g, c.b));
      float k = clamp((L - th) / 0.6, 0.0, 1.0); gl_FragColor = vec4(c * k * k, 1.0); }`,
  depthTest: false, depthWrite: false,
};
// 흐리게 (가로·세로 따로, 9칸을 5번 읽기)
const BLUR = {
  uniforms: { tSrc: { value: null }, dir: { value: new THREE.Vector2() } },
  vertexShader: FINAL.vertexShader,
  fragmentShader: `uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270;
      c += (texture2D(tSrc, vUv + dir * 1.3846154).rgb + texture2D(tSrc, vUv - dir * 1.3846154).rgb) * 0.3162162;
      c += (texture2D(tSrc, vUv + dir * 3.2307692).rgb + texture2D(tSrc, vUv - dir * 3.2307692).rgb) * 0.0702703;
      gl_FragColor = vec4(c, 1.0);
    }`,
  depthTest: false, depthWrite: false,
};

export function createPost(renderer) {
  const opt = { type: THREE.HalfFloatType, depthBuffer: true };
  const rt = new THREE.WebGLRenderTarget(1, 1, { ...opt, samples: 4 });
  const b1 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const b2 = b1.clone();
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const fin = new FullScreenQuad(new THREE.ShaderMaterial(FINAL));
  const bright = new FullScreenQuad(new THREE.ShaderMaterial(BRIGHT));
  const blur = new FullScreenQuad(new THREE.ShaderMaterial(BLUR));
  const size = new THREE.Vector2();
  const U = fin.material.uniforms;
  const post = {
    // 시간대 값 (plazaSky가 매 프레임 넣음)
    exposure: 1, vig: 0.2, bloom: 0, amt: 1, shade: '#ffffff', high: '#ffffff',
    render(scene, camera) {
      renderer.getDrawingBufferSize(size);
      if (rt.width !== size.x || rt.height !== size.y) {
        rt.setSize(size.x, size.y);
        const w = Math.max(1, size.x >> 2), h = Math.max(1, size.y >> 2);
        b1.setSize(w, h); b2.setSize(w, h);
      }
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      const useBloom = look.level >= 3 && post.bloom > 0.01;
      if (useBloom) {
        bright.material.uniforms.tScene.value = rt.texture;
        renderer.setRenderTarget(b1); bright.render(renderer);
        const u = blur.material.uniforms;
        for (let i = 0; i < 2; i++) { // 두 번 → 더 넓게 번짐
          u.tSrc.value = b1.texture; u.dir.value.set(1 / b1.width, 0); renderer.setRenderTarget(b2); blur.render(renderer);
          u.tSrc.value = b2.texture; u.dir.value.set(0, 1 / b1.height); renderer.setRenderTarget(b1); blur.render(renderer);
        }
      }
      renderer.setRenderTarget(null);
      U.tScene.value = rt.texture;
      U.tBloom.value = useBloom ? b1.texture : black;
      U.bloom.value = useBloom ? post.bloom : 0;
      U.exposure.value = post.exposure;
      U.amt.value = post.amt;
      U.vig.value = post.vig;
      U.shade.value.set(post.shade);
      U.high.value.set(post.high);
      U.aspect.value = size.x / Math.max(1, size.y);
      fin.render(renderer);
    },
  };
  return post;
}

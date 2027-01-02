// 광장의 시간·날씨 (사용자 확정 11/23: 광장만, 대구의 진짜 날씨, 해 뜨고 지는 시각 따라)
// 시간대: 아침 · 한낮 · 오후 · 일몰 · 저녁 · 밤 — 한국 시간 + 그날 대구의 일출·일몰 시각(계산)으로 정한다.
//   색·빛은 시간대 사이를 부드럽게 이어서(갑자기 바뀌지 않게) 정한다.
// 날씨: 맑음 · 흐림 · 비 · 눈 — Open-Meteo(무료, 가입·키 없음)에서 대구 지금 날씨를 15분마다 받는다. 못 받으면 맑음.
// 시험용 주소: ?sky=morning|noon|afternoon|sunset|evening|night  ?wx=clear|cloudy|rain|snow  (?clock=HH:MM 도 따름)
// 보기만 다름 — 경기·판정과 상관없음. 경기장 배경(배경 아이템)에는 적용하지 않는다.
import * as THREE from 'three';
import { createSkyStars } from './games/stars/skyStars.js';
import { dotTex, seeded } from './arena-kit.js';
import { ONLINE } from './net.js';
import { LOOK, look, AO, liteGuard, pxRatio, createPost } from './plazaLook.js';
import { GRADE_MAT, EYE, setGrade } from './plazaGrade.js';
import { createPlazaDust, DUST_WX } from './plazaDust.js';
import { CLIFF, SEA_Y } from './campusLayout.js';
import { SEA2, SEA_U } from './campusFx.js';
import { FAR_ON } from './games/village/farVillage.js';
import { WX2, WXU, createRain2, createSnow2 } from './plazaWeather2.js';
import { createNeonSky, NEON_SKY } from './plazaNeon.js';
import { SEASON_WINTER } from './xmas/flag.js';
import { createXmasSnow } from './xmas/plazaDecor.js';

export const PLACE = { name: '대구', lat: 35.8714, lon: 128.6014 };
const KST = 9 * 60; // 한국 시간 = UTC + 9시간 (분)
const Q = new URLSearchParams(location.search);

// ───── 해 뜨고 지는 시각 (NOAA 간단식, 분 단위 한국 시간) ─────
export function sunTimes(date, lat = PLACE.lat, lon = PLACE.lon) {
  const rad = Math.PI / 180;
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const doy = Math.floor((date.getTime() + KST * 60e3 - start) / 864e5);
  const g = ((2 * Math.PI) / 365) * (doy - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)) / rad;
  const noon = 720 - 4 * lon - eqt + KST;
  return { rise: noon - 4 * ha, set: noon + 4 * ha, noon };
}
// 지금 한국 시각 (자정부터 분). ?clock=HH:MM 이면 그 시각
export function kstMinutes(now = new Date()) {
  const c = Q.get('clock');
  if (c && /^\d{1,2}:\d{2}$/.test(c)) { const [h, m] = c.split(':').map(Number); return h * 60 + m; }
  return ((now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60 + KST) % 1440 + 1440) % 1440;
}

// ───── 시간대별 모습 ─────
// top·hor: 하늘 위·지평선 색, hs·hg·hi: 하늘빛(위·아래 색, 세기), sc·si: 햇빛 색·세기, el: 해 높이(도), az: 0 동쪽 ~ 1 서쪽,
// glow: 불빛(가로등·창문) 0~1, stars: 별 0~1
const P = {
  night: { top: '#0a1230', hor: '#1c2a52', hs: '#56689c', hg: '#1f2536', hi: 0.75, sc: '#9fb4ff', si: 0.35, el: 50, az: 0.5, glow: 1, stars: 1 },
  dawn: { top: '#41609e', hor: '#f6b48c', hs: '#ffd2b0', hg: '#6d6a7a', hi: 0.95, sc: '#ffb27a', si: 0.8, el: 4, az: 0, glow: 0.5, stars: 0.15 },
  morning: { top: '#6fb6ec', hor: '#e6f3ff', hs: '#fff3e0', hg: '#9fb08a', hi: 1.35, sc: '#ffe9c8', si: 1.45, el: 25, az: 0.2, glow: 0, stars: 0 },
  noon: { top: '#4f9fe6', hor: '#d2ebff', hs: '#fffaf0', hg: '#9fb08a', hi: 1.6, sc: '#fff4e2', si: 1.8, el: 55, az: 0.5, glow: 0, stars: 0 },
  afternoon: { top: '#5aa2e0', hor: '#f2e5c6', hs: '#fff2dc', hg: '#a8a07a', hi: 1.5, sc: '#ffe2b0', si: 1.6, el: 25, az: 0.8, glow: 0, stars: 0 },
  sunset: { top: '#4a5f9e', hor: '#ff9a5a', hs: '#ffc49a', hg: '#7a6060', hi: 1.05, sc: '#ff8a4a', si: 1.15, el: 4, az: 1, glow: 0.45, stars: 0 },
  evening: { top: '#1f2c66', hor: '#875a8c', hs: '#9a8ac0', hg: '#3a3550', hi: 0.75, sc: '#b0a8ff', si: 0.35, el: 40, az: 0.6, glow: 0.9, stars: 0.5 },
};
// 분위기(src/plazaLook.js, 기본 C · 느리면 B — plaza.md 9장)
// 2단계(11/29): 마무리 값(밝은 곳 색·그늘 색·노출·빛 번짐)은 시간대마다 손으로 적지 않고, 위 하늘 값에서 매 프레임 계산한다(postFromSky).
// 새 값: pp 마무리 그리기·구석 그늘 세기(0이면 예전 모습) · vg 가장자리 어둡게 · fw 해 쪽 안개를 햇빛 색으로 · fn 안개 가까이(배) · sr 그림자 흐림
//   이상한 시간대만 손으로 덮어쓰기: exk 노출 배 · blk 번짐 배 · hlw 밝은 곳 물들이기 세기 · shw 그늘 물들이기 세기 (기본 1)
const LOOK_DEF = { pp: 1, vg: 0.22, fw: 0, fn: 1, sr: 1, exk: 1, blk: 1, hlw: 1, shw: 1, ops: 0 };
for (const k of Object.keys(P)) P[k] = { ...LOOK_DEF, ...P[k] };
// 떠다니는 입자(plazaDust.js, plaza.md 9장): du 낮 먼지 양 · bu 밤 가로등 빛 점 양 (0~1)
//   사용자 확정 11/29: 은은하게, 한낮은 아주 옅게, 밤은 가로등 둘레에만
const DUST = { night: [0, 1], dawn: [0.5, 0.4], morning: [0.8, 0], noon: [0.3, 0], afternoon: [1, 0], sunset: [1, 0], evening: [0.6, 0.6] };
for (const k of Object.keys(P)) Object.assign(P[k], { du: DUST[k][0], bu: DUST[k][1] });
// 기본으로 켬 (사용자 확정 11/29 '좋아'), ?dust=0 이면 끔
const DUST_ON = Q.get('dust') !== '0';
// B 빛 (분위기 B 이상): 시간대마다 성격이 또렷하게 (1단계 오후 11/29 확정 → 3단계 다른 시간대 11/29)
//   아침 맑고 상쾌(동쪽 낮은 금빛 해 + 옅은 아침 안개 + 풀빛 땅빛) · 한낮 쨍함(높은 흰 해 + 짙은 파란 하늘 + 또렷한 그림자)
//   오후 따뜻한 황금빛 · 일몰 진한 주황(아주 낮은 해 + 긴 그림자 + 보랏빛 그늘) · 저녁 보랏빛 푸른 시간 · 밤 푸른 달빛(+ 따뜻한 가로등은 불빛이)
const LIGHT_B = {
  morning: { top: '#6db4f0', hor: '#f6e2c8', hs: '#d4e4f6', hg: '#b4c492', hi: 1.35, sc: '#ffd49a', si: 2.6, el: 16, az: 0.12, fw: 0.25, fn: 0.6, sr: 3, vg: 0.2, exk: 1.16 },
  noon: { top: '#3a8ae0', hor: '#cfe8ff', hs: '#cddff8', hg: '#c8bc98', hi: 1.2, sc: '#fffaf0', si: 2.9, el: 62, az: 0.5, fw: 0, fn: 1.15, sr: 1.8, vg: 0.18 },
  afternoon: { top: '#4b8fd8', hor: '#f6d9ac', hs: '#dde4f2', hg: '#d4ac7c', hi: 1.15, sc: '#ffb870', si: 2.8, el: 21, az: 0.82, fw: 0.3, fn: 0.75, sr: 3.5, vg: 0.24 },
  sunset: { top: '#3c4c96', hor: '#ff8448', hs: '#e0a8c0', hg: '#d08a5a', hi: 1.15, sc: '#ff7a38', si: 2.8, el: 11, az: 0.96, fw: 0.55, fn: 0.6, sr: 4, vg: 0.26, exk: 1.15 },
  evening: { top: '#1a2468', hor: '#b45e8e', hs: '#8c84d4', hg: '#4c3a5e', hi: 0.95, sc: '#d0a4ff', si: 0.55, el: 30, az: 0.7, fw: 0.2, fn: 0.8, sr: 4, vg: 0.24 },
  night: { top: '#081032', hor: '#1a2a5a', hs: '#5a74bc', hg: '#262a40', hi: 0.85, sc: '#a8c4ff', si: 0.75, el: 50, az: 0.4, fw: 0, fn: 0.9, sr: 4, vg: 0.24 },
};
if (LOOK >= 1) for (const k of Object.keys(LIGHT_B)) Object.assign(P[k], LIGHT_B[k]);
P.party = { ...P.evening, top: '#232a66', hor: '#d9806c', hs: '#ffe2cc', hg: '#a8785c', hi: 1.35, sc: '#ffc27a', si: 1.5, el: 38, az: 0.62 }; // 🎉 겨울 잔치(npc/party.js skyHold)만: 해 질 녘 하늘 + 전구 빛 같은 따뜻한 빛

// ───── 마무리 값 자동 계산 (모든 시간대·날씨) ─────
// L: 지금 섞인 시간대 값, W: 날씨 값, glowK: 불빛 정도(밤·흐림 1에 가까움)
//   밝은 곳 색 ← 햇빛 색 sc (불빛이 켜질수록 전구 색 쪽으로) · 그늘 색 ← 하늘빛 hs (조금 차갑게)
//   노출 ← 실제로 닿는 빛(햇빛·하늘빛 세기 × 날씨). 빛이 약할수록 올려서 밤·비도 어둡지 않게
//   번짐 ← 불빛 정도 · 날씨 덮개(cov)가 클수록 물들이기·번짐을 줄임
const LAMP = new THREE.Color('#ffc884'), COOL = new THREE.Color('#e4ebff'), WHITE = new THREE.Color('#ffffff');
const tc = new THREE.Color(), tn = new THREE.Color();
const norm = (c) => c.multiplyScalar(1 / Math.max(1e-3, c.r, c.g, c.b)); // 가장 밝은 칸을 1로 (색만 남김)
const E_REF = 3.67, EX_REF = 1.15; // 1단계 오후(사용자 확정 C)에서 맞춘 기준: 닿는 빛 3.67 → 노출 1.15
const gradeVals = {};
export function postFromSky(L, W, glowK, cov, out = {}) {
  const E = L.si * W.si * 0.9 + L.hi * W.hi; // 해를 비스듬히 받는 면 기준 대략 밝기
  out.ex = Math.min(3.2, Math.max(1.05, EX_REF * Math.sqrt(E_REF / Math.max(0.3, E)))) * L.exk; // 영화 색 보정(ACES)은 어두운 곳을 더 누르므로 넉넉히
  const fade = 1 - cov * 0.6;
  tc.set(L.sc); norm(tc).lerp(LAMP, glowK * 0.8);
  out.high = '#' + tn.copy(WHITE).lerp(tc, 0.32 * L.hlw * fade).getHexString();
  tc.set(L.hs); norm(tc).lerp(COOL, 0.55);
  out.shade = '#' + tn.copy(WHITE).lerp(tc, 0.55 * L.shw * (1 - cov * 0.4)).getHexString();
  out.bloom = (0.2 + 0.6 * glowK) * L.blk * (1 - cov * 0.6);
  return out;
}
export const PHASE_NAME = { morning: '아침', noon: '한낮', afternoon: '오후', sunset: '일몰', evening: '저녁', night: '밤' };
const PHASE_ICON = { morning: '🌅', noon: '☀️', afternoon: '🌤️', sunset: '🌇', evening: '🌆', night: '🌙' };

// 그날의 열쇠 시각들 (분). 사이는 색을 섞는다
function keys() {
  const { rise, set, noon } = sunTimes(new Date());
  return [
    [rise - 60, P.night], [rise - 15, P.dawn], [rise + 90, P.morning], [noon, P.noon],
    [set - 120, P.afternoon], [set - 10, P.sunset], [set + 40, P.evening], [set + 90, P.night],
    [rise - 60 + 1440, P.night],
  ];
}
// 시간대 이름 (화면 표시용)
export function phaseAt(m) {
  const { rise, set, noon } = sunTimes(new Date());
  if (m < rise - 30 || m >= set + 75) return 'night';
  if (m < rise + 150) return 'morning';
  if (m < noon + 90) return 'noon';
  if (m < set - 60) return 'afternoon';
  if (m < set + 20) return 'sunset';
  return 'evening';
}
// 📦 쉿, 낚시 금지의 밤 (하는 사람 화면만, games/stealth/night.js): 어두운 달빛 + 창문·간판·줄전구도 어둡게. 가로등 절반 끄기는 island/ops.js
//   달빛을 줄여야 어두워짐(노출 exk만 낮추면 '눈 편하게'가 어두운 곳을 되살림)
P.ops = { ...P.night, top: '#01030c', hor: '#050a1a', hs: '#4a62a4', hi: 0.12, si: 0.11, exk: 0.5, glow: 0.9, vg: 0.4, ops: 1 };
// 🌅 잠입 놀이를 해낸 뒤 동트는 하늘 (games/stealth/leave.js dawn): 잠깐 머물렀다가 진짜 시각으로
P.sunup = { ...P.dawn, top: '#4a6bb4', hor: '#ffb27c', hs: '#ffd8c0', hg: '#b08a78', hi: 1.15, sc: '#ffa860', si: 2.4, el: 9, az: 0, fw: 0.45, fn: 0.7, glow: 0.2, stars: 0, vg: 0.24 };
// 🎉 잠깐 다른 시간대로 (겨울 잔치 npc/party.js: 해 질 녘 + 맑음, null = 원래대로). 섞지 않고 바로 바뀜 → 까만 화면일 때 부르기
let held = null, jump = false, recheck = false, rush = null;
// soft = 바로 안 바뀌고 스르르 (true 약 4초 · 숫자 = 그 초 동안)
export function skyHold(phase, soft = false) { if (held === phase) return; held = phase; if (soft) { recheck = true; rush = { sec: soft === true ? 4 : soft, from: null, t0: 0 }; } else jump = true; }
// 시간대 모습 (섞인 값). ?sky= 이면 그 시간대 그대로
function lookAt(m) {
  const forced = held || Q.get('sky');
  if (forced && P[forced]) return { ...P[forced] };
  const ks = keys();
  const mm = m < ks[0][0] ? m + 1440 : m;
  for (let i = 0; i < ks.length - 1; i++) {
    const [t0, a] = ks[i], [t1, b] = ks[i + 1];
    if (mm >= t0 && mm < t1) return mix(a, b, (mm - t0) / (t1 - t0));
  }
  return { ...P.night };
}
const ca = new THREE.Color(), cb = new THREE.Color();
function mix(a, b, k) {
  k = k * k * (3 - 2 * k);
  const out = {};
  for (const key of Object.keys(a)) {
    if (typeof a[key] === 'number') out[key] = a[key] + (b[key] - a[key]) * k;
    else out[key] = '#' + ca.set(a[key]).lerp(cb.set(b[key]), k).getHexString();
  }
  return out;
}

// ───── 날씨 ─────
// WMO 날씨 번호 → 맑음·흐림·비·눈
export function wxOf(code) {
  if (code == null) return 'clear';
  if (code <= 1) return 'clear';
  if (code <= 3 || code === 45 || code === 48) return 'cloudy';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain'; // 이슬비·비·소나기·뇌우
}
export const WX_NAME = { clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' };
const WX_ICON = { cloudy: '☁️', rain: '🌧️', snow: '❄️' };
// 날씨가 하늘을 얼마나 덮나 (0 맑음 ~ 1)
const WX = {
  clear: { cover: 0, fog: [60, 220], si: 1, hi: 1, clouds: 4, cloudGray: 0 },
  cloudy: { cover: 0.6, fog: [45, 170], si: 0.35, hi: 0.92, clouds: 12, cloudGray: 0.35 },
  rain: { cover: 0.85, fog: [25, 110], si: 0.15, hi: 0.78, clouds: 12, cloudGray: 0.65 },
  snow: { cover: 0.7, fog: [22, 100], si: 0.25, hi: 0.98, clouds: 12, cloudGray: 0.3 },
};
const weather = { wx: 'clear', temp: null, at: 0, busy: false, ok: false };
async function fetchWeather() {
  // 서버 설정이 없는 로컬 테스트(점검 포함)에서는 바깥에 묻지 않고 맑음 (?wxlive=1 이면 받아 봄)
  if (weather.busy || !navigator.onLine || (!ONLINE && !Q.has('wxlive'))) { weather.at = Date.now(); return; }
  weather.busy = true;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${PLACE.lat}&longitude=${PLACE.lon}&current=weather_code,temperature_2m&timezone=Asia%2FSeoul`;
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(to);
    const j = await r.json();
    const code = Number(j?.current?.weather_code);
    weather.wx = wxOf(Number.isFinite(code) ? code : null);
    const t = Number(j?.current?.temperature_2m);
    weather.temp = Number.isFinite(t) ? Math.round(t) : null;
    weather.ok = Number.isFinite(code);
  } catch { /* 못 받으면 지난 날씨 그대로 (처음이면 맑음) */ }
  weather.at = Date.now();
  weather.busy = false;
}
// ❄️ 겨울 스위치가 켜진 동안 비 대신 눈 (12/13 사용자 요청) — 맑음·흐림이어도 연말 눈(xmasSnow)이 계속 내림
const xmasWx = (w) => (SEASON_WINTER && w === 'rain' ? 'snow' : w);
const currentWx = () => (WX[Q.get('wx')] ? xmasWx(Q.get('wx')) : xmasWx(weather.wx));
// 📰 시세 소식용(fishing.md 13-1 ④): 진짜로 받은 대구 날씨(또는 ?wx= 시험), 아직 못 받았으면 null — 맑음으로 잘못 알리지 않게
export const liveWx = () => (WX[Q.get('wx')] ? xmasWx(Q.get('wx')) : weather.ok ? xmasWx(weather.wx) : null);

// ───── 장면 ─────
function skyMesh() {
  const geo = new THREE.SphereGeometry(90, 24, 16);
  let mat;
  const uSkyTop = { value: new THREE.Color('#4b8fd8') }, uSkyHor = { value: new THREE.Color('#cfe8ff') };
  if (NEON_SKY) {
    const n = geo.attributes.position.count;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  } else {
    mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSkyTop = uSkyTop;
      sh.uniforms.uSkyHor = uSkyHor;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uSkyTop, uSkyHor;\nvarying vec3 vSkyCol;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat skyY = max(0.0, position.y / 90.0);\nfloat skyT = skyY > 0.0 ? pow(skyY, 0.55) : 0.0;\nvSkyCol = mix(uSkyHor, uSkyTop, skyT);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSkyCol;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vSkyCol;');
    };
    mat.customProgramCacheKey = () => 'plazaSkyGrad';
  }
  const m = new THREE.Mesh(geo, mat);
  m.userData.skyU = { top: uSkyTop, hor: uSkyHor };
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}
function stars() {
  const rnd = seeded(91), n = 320, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, y = 0.15 + rnd() * 0.85, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 85, y * 85, Math.sin(a) * r * 85], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.5, sizeAttenuation: false, map: dotTex(), transparent: true, depthWrite: false, fog: false, color: '#ffffff' }));
  p.frustumCulled = false;
  p.renderOrder = -9;
  return p;
}
function clouds() {
  const root = new THREE.Group(), rnd = seeded(5), mat = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, fog: false, transparent: true, opacity: 0.95 });
  const list = [];
  for (let i = 0; i < 12; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4 + rnd() * 1.8, 1), mat);
      b.position.set((k - 1.5) * 2.6 + rnd(), rnd() * 1.2, rnd() * 1.6);
      b.scale.y = 0.6;
      c.add(b);
    }
    const a = (i / 12) * Math.PI * 2 + rnd() * 0.4, r = 38 + rnd() * 22;
    c.position.set(Math.cos(a) * r, 22 + rnd() * 10, Math.sin(a) * r);
    c.rotation.y = rnd() * 3;
    root.add(c);
    list.push(c);
  }
  return { root, mat, list };
}
// 비 (선분) · 눈 (알갱이): 카메라 둘레 상자 안에서만 떨어진다
function precip(n, kind) {
  const rnd = seeded(kind === 'rain' ? 3 : 4), B = 14, H = 14;
  const base = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) base.set([(rnd() - 0.5) * 2 * B, rnd() * H, (rnd() - 0.5) * 2 * B], i * 3);
  const g = new THREE.BufferGeometry();
  let obj;
  if (kind === 'rain') {
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe0f5', transparent: true, opacity: 0.5, depthWrite: false }));
  } else {
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    obj = new THREE.Points(g, new THREE.PointsMaterial({ size: 5 * pxRatio(), sizeAttenuation: false, map: dotTex(), transparent: true, opacity: 0.95, depthWrite: false, color: '#ffffff' }));
  }
  obj.frustumCulled = false;
  obj.visible = false;
  const speed = kind === 'rain' ? 13 : 1.1;
  let fallen = 0;
  return {
    obj,
    update(t, dt, cam, amount, gy = 0) {
      obj.visible = amount > 0.02;
      if (!obj.visible) return;
      obj.material.opacity = (kind === 'rain' ? 0.5 : 0.95) * Math.min(1, amount);
      fallen += speed * dt;
      const a = g.attributes.position.array, cx = cam.x, cz = cam.z;
      const shown = Math.floor(n * Math.min(1, amount));
      for (let i = 0; i < n; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
        // 상자를 카메라에 맞춰 감싸 돌린다 (카메라가 움직여도 빗줄기가 끊기지 않게)
        let x = ((bx - cx) % (2 * B) + 3 * B) % (2 * B) - B + cx;
        let z = ((bz - cz) % (2 * B) + 3 * B) % (2 * B) - B + cz;
        let y = gy + (((by - fallen * (0.8 + (i % 5) * 0.08)) % H) + H) % H;
        if (kind === 'snow') { x += Math.sin(t * 0.8 + i) * 0.4; z += Math.cos(t * 0.6 + i * 1.3) * 0.3; }
        if (i >= shown) y = -50; // 약한 비·눈은 일부만
        if (kind === 'rain') { a.set([x, y, z, x + 0.03, y + 0.45, z], i * 6); }
        else a.set([x, y, z], i * 3);
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}

// world: scene.js의 world (광장이 켜졌을 때 world.plaza가 있음)
export function createPlazaSky(world) {
  const plaza = world.plaza;
  const root = new THREE.Group();
  plaza.root.add(root);
  const sky = skyMesh(), st = stars(), cl = clouds();
  const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: '#fff4cc', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sunSp.renderOrder = -8;
  root.add(sky, st, cl.root, sunSp);
  const wish = createSkyStars(84); root.add(wish.root); // 🌟 소원 별자리 (stars.md)
  const neon = createNeonSky(root, sunSp, cl.mat); // 🌃 네온 하늘 (그림만 덧입힘, plazaNeon.js — 끄면 null)
  // 비·눈: ?wx2=1 이면 새 모습 시안(plazaWeather2.js — 짧은 빗방울·파문·웅덩이 / 크기 다른 눈송이·지붕 눈), 아니면 예전 모습
  const rain = WX2 ? createRain2(plaza) : precip(1400, 'rain'), snow = WX2 ? createSnow2() : precip(1800, 'snow');
  root.add(WX2 ? rain.root : rain.obj, WX2 ? snow.root : snow.obj);
  const xmasSnow = SEASON_WINTER ? createXmasSnow() : null;
  if (xmasSnow) root.add(xmasSnow.root);
  const dust = DUST_ON ? createPlazaDust(plaza) : null;
  if (dust) root.add(dust.root);
  WXU.west.value = FAR_ON && !/[?&]snowedge=0/.test(location.search) ? 1 : 0; // 🏔️ 섬 서쪽 끝 눈 (끄고 비교 ?snowedge=0)
  const grass0 = plaza.grass.material.color.clone(), snowGrass = new THREE.Color('#eef3f7');
  // 지금 보이는 값 (목표로 천천히 다가감)
  const cur = { look: null, wx: { ...WX.clear }, rain: 0, snow: 0, snowCover: 0, xmasSnow: 0 };
  const hemi = world.scene.children.find((o) => o.isHemisphereLight);
  const sun = world.scene.children.find((o) => o.isDirectionalLight);
  const c1 = new THREE.Color(), c2 = new THREE.Color(), c3 = new THREE.Color(), gray = new THREE.Color();
  const fwd = new THREE.Vector3();
  let lookT = -9, last = 0, target = null, tw = WX.clear;
  const state = { phase: 'noon', wx: 'clear' };

  // 날씨가 하늘색을 회색으로 덮는다
  const cover = (c, k, wx) => {
    const L = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    gray.setRGB(L, L, L);
    if (wx === 'rain') gray.multiplyScalar(0.8).lerp(c3.set('#5a6a80'), 0.25 * L);
    if (wx === 'snow') gray.setScalar(Math.min(1, L * 1.05 + 0.06));
    return c.lerp(gray, k);
  };
  const lerpN = (a, b, k) => a + (b - a) * k;

  return {
    state,
    snap() { jump = true; }, // 다음 update에서 지금 시각·날씨로 바로 (📖 독서실 창밖 사진 games/study/plazaShot.js)
    get look() { return cur.look; },
    falls: [WX2 ? rain.root : rain.obj, WX2 ? snow.root : snow.obj, xmasSnow?.root, dust?.root].filter(Boolean), // 내리는 것·먼지 (사진에는 안 넣음)
    update(now) {
      const dt = Math.min(0.1, now - (last || now));
      last = now;
      // 날씨: 15분마다 받기
      if (!Q.get('wx') && Date.now() - weather.at > 15 * 60e3) fetchWeather();
      // 시간대 목표: 1초마다 다시 계산
      if (now - lookT > 1 || !target || jump || recheck) {
        lookT = now; recheck = false; if (jump) { jump = false; cur.look = null; rush = null; }
        const m = kstMinutes();
        target = lookAt(m);
        state.phase = Q.get('sky') && P[Q.get('sky')] && Q.get('sky') !== 'dawn' ? Q.get('sky') : phaseAt(m);
        state.wx = held ? 'clear' : currentWx();
        tw = WX[state.wx];
      }
      const first = !cur.look;
      const k = first ? 1 : 1 - Math.exp(-dt * 0.8);
      if (first) cur.look = { ...target };
      else if (rush) { // 정해진 시간에 걸쳐 처음 모습 → 목표 (조금씩 쌓아 섞으면 색이 반올림돼 중간에서 멈춤)
        if (!rush.from) { rush.from = cur.look; rush.t0 = now; }
        const q = Math.min(1, (now - rush.t0) / rush.sec); cur.look = q < 1 ? mix(rush.from, target, q) : { ...target }; if (q >= 1) rush = null;
      } else cur.look = mix(cur.look, target, k);
      for (const key of ['cover', 'si', 'hi', 'clouds', 'cloudGray']) cur.wx[key] = lerpN(cur.wx[key], tw[key], k);
      cur.wx.fog = [lerpN(cur.wx.fog[0], tw.fog[0], k), lerpN(cur.wx.fog[1], tw.fog[1], k)];
      cur.rain = lerpN(cur.rain, state.wx === 'rain' ? 1 : 0, first ? 1 : 1 - Math.exp(-dt * 0.6));
      cur.snow = lerpN(cur.snow, state.wx === 'snow' ? 1 : 0, first ? 1 : 1 - Math.exp(-dt * 0.6));
      cur.snowCover = lerpN(cur.snowCover, state.wx === 'snow' ? 0.75 : 0, first ? 1 : 1 - Math.exp(-dt * 0.05)); // 눈은 천천히 쌓임
      const L = cur.look, W = cur.wx, cov = W.cover;

      // 하늘 (아래 = 지평선 색, 위 = 하늘 위 색)
      let top = cover(c1.set(L.top), cov, state.wx), hor = cover(c2.set(L.hor), cov * 0.9, state.wx);
      if (neon) { const n = neon.paint(sky, 1 - L.glow, world.camera); top = c1.copy(n.top); hor = c2.copy(n.hor); } // 🌃 네온 하늘: 하늘·안개 색만 (빛·시간대·날씨 값은 그대로)
      else {
        sky.userData.skyU.top.value.copy(top);
        sky.userData.skyU.hor.value.copy(hor);
      }
      if (SEA2) { SEA_U.uSkyTop.value.copy(top); SEA_U.uSkyHor.value.copy(hor); } // 바다 2단계: 하늘 비춤
      world.scene.background.copy(hor);
      world.scene.fog.color.copy(hor);
      world.scene.fog.near = W.fog[0] * L.fn; world.scene.fog.far = W.fog[1] * (0.5 + 0.5 * L.fn);
      if (L.ops > 0) { world.scene.fog.near = lerpN(world.scene.fog.near, 7, L.ops); world.scene.fog.far = lerpN(world.scene.fog.far, 62, L.ops); } // 📦 멀리는 짙은 밤안개로
      if (L.fw > 0) world.scene.fog.color.lerp(c3.set(L.sc), L.fw * (1 - cov)); // 해 쪽 하늘처럼 따뜻한 안개 (맑을수록)
      if (LOOK >= 1) sun.shadow.radius = L.sr * (1 - cov * 0.5) + cov * 2; // 그림자 테두리 흐리게 (흐리면 더 흐리게)
      // 빛
      hemi.color.copy(cover(c3.set(L.hs), cov * 0.7, state.wx));
      hemi.groundColor.set(L.hg);
      hemi.intensity = L.hi * W.hi;
      sun.color.set(L.sc);
      sun.intensity = L.si * W.si;
      const el = (L.el * Math.PI) / 180, az = L.az * Math.PI;
      const dir = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * 0.6 + 0.35];
      // 그림자 칸(±22m)을 카메라가 보는 땅 쪽으로 옮김 — 광장이 넓어서 가운데만 그리면 다른 곳엔 그림자가 없음 (11/29)
      const cam = world.camera;
      cam.getWorldDirection(fwd);
      const reach = fwd.y < -0.05 ? Math.min(14, cam.position.y / -fwd.y) : 14;
      const step = (2 * sun.shadow.camera.right) / sun.shadow.mapSize.x * 4; // 칸 단위로 움직여 그림자 테두리가 떨리지 않게
      const tx = Math.round((cam.position.x + fwd.x * reach) / step) * step, tz = Math.round((cam.position.z + fwd.z * reach) / step) * step;
      sun.target.position.set(tx, 0, tz); sun.target.updateMatrixWorld();
      sun.position.set(tx + dir[0] * 40, Math.max(3, dir[1] * 40), tz + dir[2] * 40);
      // 해·달 그림 (맑을수록 잘 보임)
      sunSp.position.set(dir[0] * 80, Math.max(3, dir[1] * 80), dir[2] * 80);
      if (SEA2) { // 바다 2단계 윤슬: 해(밤엔 달) 쪽, 흐릴수록 약하게
        SEA_U.uSeaDark.value = L.ops; // 📦 잠입 놀이의 밤엔 얕은 옥색·거품도 어둡게
        SEA_U.uSunDir.value.set(dir[0], Math.max(0.05, dir[1]), dir[2]).normalize();
        SEA_U.uSunCol.value.set(L.stars > 0.4 ? '#dfe6ff' : L.sc);
        SEA_U.uSunK.value = (1 - cov) * (L.stars > 0.4 ? 0.55 : Math.min(1, L.si / 2.6));
      }
      const night = L.stars > 0.4;
      sunSp.material.color.set(night ? '#dfe6ff' : L.sc);
      sunSp.scale.setScalar(night ? 6 : 14);
      sunSp.material.opacity = (1 - cov) * (night ? 0.8 : 0.9);
      neon?.sun(dir, world.camera, 1 - L.glow, cov);
      // 별·구름
      st.material.opacity = L.stars * (1 - cov);
      st.visible = st.material.opacity > 0.02; wish.set(st.material.opacity * 0.9);
      const bright = Math.min(1, L.hi / 1.4);
      cl.mat.color.copy(c1.set('#ffffff').lerp(c2.set('#6b7380'), W.cloudGray)).multiplyScalar(0.35 + 0.65 * bright);
      if (L.stars < 0.5) cl.mat.color.lerp(c3.set(L.hor), 0.15);
      neon?.clouds(1 - L.glow);
      cl.list.forEach((c, i) => { c.visible = i < Math.round(W.clouds); });
      cl.root.rotation.y = now * 0.004;
      // 불빛: 가로등·창문·전구 (밤·흐린 날 켜짐)
      const glowK = Math.min(1, L.glow + (state.wx === 'rain' ? 0.35 : state.wx === 'cloudy' || state.wx === 'snow' ? 0.15 : 0));
      // 불빛 재질: 광장 20장 건물은 userData.glow = [낮, 밤] (창문·간판·가로등 모델), 예전 것은 glowBase
      const dim = 1 - 0.75 * (L.ops || 0); // 📦 잠입 놀이의 밤엔 창문·간판·줄전구가 어두움
      for (const m of plaza.glow) m.emissiveIntensity = m.userData.glow ? m.userData.glow[0] * dim + (m.userData.glow[1] - m.userData.glow[0]) * glowK * dim : m.userData.glowBase + glowK * 1.1 * dim;
      for (const f of plaza.nightFx || []) f(glowK); // 가로등 바닥 빛 웅덩이·빛 번짐
      for (const h of plaza.halos) { h.visible = glowK > 0.3; h.material.opacity = Math.min(0.9, (glowK - 0.3) * 1.6); }
      // 눈이 쌓이면 잔디가 하얗게
      plaza.grass.material.color.copy(grass0).lerp(snowGrass, cur.snowCover);
      plaza.snowLayer.material.opacity = cur.snowCover * 0.8;
      plaza.snowLayer.visible = cur.snowCover > 0.01;
      // 뽑기 기계 손잡이: 천천히 돈다
      if (plaza.knob) plaza.knob.rotation.z = now * 0.5;
      plaza.tick?.(now, world.camera); // 분수·바다 물결·돌고래·시계 초침·굴뚝 연기·박자 친구들 (광장 20장)
      // 서쪽 섬 거리·시야 숨김: 동쪽 끝이나 절벽 아래 선착장에선 안 보이므로 그리기 생략 (망원경·사진 줌 중엔 유지)
      const isl = plaza.island !== undefined ? plaza.island : (plaza.island = plaza.root.getObjectByName('island') || null);
      if (isl) {
        const cp = world.camera.position;
        isl.visible = world.camera.fov < 35 || !(cp.x > 18 || (cp.y < -2 && cp.z > 42));
      }
      // 분위기 C·D: 마무리 그리기 (scene.js render가 이번 프레임만 씀). 값은 하늘 값에서 자동 계산(postFromSky)
      const pp = look.level >= 2 ? L.pp : 0;
      AO.value = 0.45 * pp;
      if (pp > 0.01 && GRADE_MAT && look.level === 2) { // 기본: 그릇 없이 재질 안에서 (?grade=post = 예전 그릇) (plazaGrade.js, optimization.md 7-B 시안)
        const po = postFromSky(L, W, glowK, cov, gradeVals);
        po.amt = pp; po.exposure = po.ex; po.vig = L.vg; po.soft = EYE;
        setGrade(world.renderer, po);
      } else if (pp > 0.01) {
        const po = (world.post ||= createPost(world.renderer));
        postFromSky(L, W, glowK, cov, po);
        po.amt = pp; po.exposure = po.ex; po.vig = L.vg;
        world.postOn = true;
      }
      liteGuard(now, world); // 느리면 저절로 가볍게 (분위기 B → 화면 선명도 → 그림자)
      // 비·눈
      const cp = world.camera.position;
      // 3단계: 비·눈 상자 바닥 = 카메라가 보는 곳(앞 8.5m, 광장 카메라 거리)의 땅 높이 — 선착장(광장보다 4.35m 아래)과 바다까지 내림
      const fl = Math.hypot(fwd.x, fwd.z) || 1, lookZ = cp.z + (fwd.z / fl) * 8.5;
      const gyT = lookZ > CLIFF.face - 0.5 ? SEA_Y - 0.5 : -0.5;
      cur.gy = first || cur.gy == null ? gyT : lerpN(cur.gy, gyT, 1 - Math.exp(-dt * 3));
      if (WX2) {
        // 젖은 바닥: 비가 오면 15초쯤에 걸쳐 젖고, 그치면 1분쯤에 걸쳐 마름
        cur.wet = lerpN(cur.wet ?? 0, state.wx === 'rain' ? 1 : 0, first ? 1 : 1 - Math.exp(-dt * (state.wx === 'rain' ? 0.15 : 0.04)));
        WXU.wet.value = cur.wet;
        WXU.snowTop.value = cur.snowCover / 0.75;
        c3.copy(world.scene.background).lerp(hemi.color, 0.5); WXU.wetCol.value.copy(c3); // 웅덩이·젖은 바닥에 비치는 하늘빛
        rain.update(now, dt, world.camera, cur.rain, cur.wet, c3.lerp(c1.set('#ffffff'), 0.25), glowK, cur.gy);
        snow.update(now, dt, world.camera, cur.snow, cur.gy);
      } else {
        rain.update(now, dt, cp, cur.rain, cur.gy);
        snow.update(now, dt, cp, cur.snow, cur.gy);
      }
      if (xmasSnow) {
        const want = state.wx !== 'rain' && state.wx !== 'snow' ? 1 : 0;
        cur.xmasSnow = lerpN(cur.xmasSnow, want, first ? 1 : 1 - Math.exp(-dt * 0.8));
        xmasSnow.update(now, dt, world.camera, cur.xmasSnow, cur.gy);
      }
      // 떠다니는 먼지 (?dust=0 이면 끔)
      if (dust) { cur.dustWx = lerpN(cur.dustWx ?? DUST_WX[state.wx], DUST_WX[state.wx], first ? 1 : 1 - Math.exp(-dt * 0.6)); dust.update(now, dt, world.camera, L, cur.dustWx, glowK); }
    },
    dust: () => dust?.amount,
    // 화면 표시용 글자: '☀️ 한낮 · 맑음 · 대구 3°'
    label() {
      const icon = state.wx === 'clear' ? PHASE_ICON[state.phase] : WX_ICON[state.wx];
      const t = weather.temp != null && !Q.get('wx') ? ` ${weather.temp}°` : '';
      return `${icon} ${PHASE_NAME[state.phase]} · ${WX_NAME[state.wx]} · ${PLACE.name}${t}`;
    },
  };
}

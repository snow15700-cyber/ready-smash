// ❄️ 광장 눈싸움 (docs/dev/xmas.md 3단계)
// - 광장 하단 '❄️ 눈싸움' 토글 버튼 → 바닥이나 다른 사람 클릭 시 눈덩이 포물선 투척
// - 광장 채널로 { k: 'snow', from, to, t } 1회만 전송 (경기 중 미전송 · 쿨타임 1.5초)
// - 닿으면 작은 눈가루 파티클 + 맞은 캐릭터 잠깐 움찔(0.35초)
// - 노트북 저사양: 공유 SphereGeometry 1개 · 단일 Points 눈가루 풀 · castShadow = false
// - 12/13 '더 재밌게' 1단계 (test-fps FPS 시안의 차지 샷·차지 줌을 옮김, xmas.md 3단계 ①-2):
//   꾹 눌러 모으기(최대 CHARGE_S초) → 손의 눈덩이가 커지고 '웅—' 모이는 소리, 꽉 차면 '딩' → 떼면 던짐.
//   모을수록 크고·멀리·넓게 맞음. 누른 채 움직이면 바닥 조준 원이 따라감(PC는 오른쪽 버튼 끌기로 화면 돌리기).
//   모으는 동안 화면이 살짝 당겨지고(view.setZoom) 가장자리가 어두워짐. 보내는 메시지는 던질 때 1번 그대로 + 세기 p(0~1)
// - 12/13 2단계 (FPS 시안의 맞은 적 리액션·반동·맞힘 표시를 옮김) — 모두 보기만(메시지 추가 없음, 맞음 판정은 각자 화면에서 그대로):
//   맞은 사람: 하얗게 번쩍 · 맞은 쪽으로 젖혀짐·밀림 · 찌그러졌다 통(스프링) · 큰 눈덩이(p ≥ RING_P)는 퍼지는 고리 · 거의 꽉 찬 것(p ≥ DOWN_P)은 넘어졌다 일어남.
//   내가 맞으면 화면 가장자리가 하얗게 번쩍. 던진 나: 던질 때 화면 살짝 튐 · 맞히면 그 사람 위에 ✕ + '퍽'(세기만큼 낮고 크게, 넘어뜨리면 '쿵') · 연속으로 맞히면 'N연속!'
// - 12/24 🏘️ 마을에서도 같은 눈싸움(village.md 28장): 그릴 곳·사람들·보내는 길을 '무대' S 하나로 묶음. 평소 = 광장, 마을에 나가 있는 동안 = village/snowFight.js가 넘긴 무대 (한 번에 한 곳만)
import * as THREE from 'three';
import { SEASON_WINTER } from './flag.js';
import { PLAZA } from '../arena-plaza.js';
import { playUI } from '../audio.js';
import { dotTex } from '../arena-kit.js';
import { watchIcons } from '../emojiIcons.js';
import { hud } from '../ui/hud.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { world } from '../ui/state.js';
import { volume } from '../volume.js';
import { photoDebug } from '../ui/photoCam.js'; // 📸 사진 망원 줌 중엔 눈싸움 줌을 건드리지 않음
import { account, xmasSnowAch } from '../account.js';
import { gotAch } from '../ui/titles.js';
import { shieldAt, shieldCut, shieldHit, shieldFrame, shieldDebug } from './snowShield.js'; // 🛡️ 경기 중인 탁구대 보호막

// 무대: 광장(PLAZA_S) 또는 마을. 없어도 되는 것 = ahead(id, 초) 그 사람이 갈 자리(lead초까지) · ground(광선) 누른 땅 · live 커서를 늘 다시 겨눔 · back(id, 초) 그만큼 전에 있던 자리 · slack(id) 맞는 반경 더하기 · pad 사람 누르는 칸 더하기 · loud(x, z) 거리별 소리 · meHidden() 1인칭이라 내 몸이 안 보임 · owner 던진 사람 화면만 맞음을 정함 + sendHits(맞은 id들) · onHits(맞은 id들, p, 던진 사람) 눈덩이 하나에 한 번 · onCharge(모은 정도 | null, 커서 x, y) · onMode(켬) · cool(쿨타임 중)
const PLAZA_S = {
  shield: true, bound: [55, 75],
  get view() { return plazaApi.view; }, get camera() { return world.camera; }, get canvas() { return world.renderer?.domElement; },
  drawH: () => world.renderer.getDrawingBufferSize(_dbs).y,
  pos: () => plazaApi.pos?.(), myId: () => plazaApi.myId?.(), people: () => plazaApi.people?.(), send: (m) => plazaApi.send?.(m), sendInfo: () => plazaApi.sendInfo?.(),
  y: (x, z) => PLAZA.heightAt?.(x, z) || 0, layer: () => document.body,
};
let S = PLAZA_S;
// 🏘️ 광장 주민(games/residents/plazaResidents.js)도 맞으면 움찔함: id → { c: { group }, yaw, npc: true, onHit(세기, dx, dz) }. 보기만 — 업적·미션·연속에는 안 셈
export const snowNpcs = new Map();
const npcs = () => S.npcs || (S === PLAZA_S ? snowNpcs : null); // 주민 (광장 · 마을 stage.npcs)
const figOf = (id) => S.view?.figs?.get(id) || npcs()?.get(id);
function* everyone() { if (S.view?.figs) yield* S.view.figs; const N = npcs(); if (N) yield* N; }
const inShield = (x, z) => (S.shield ? shieldAt(x, z) : null);

const COOLDOWN_MS = 1500;
const MAX_RANGE = 16; // 최대 투척 거리(m) — 안 모았을 때
const HIT_RADIUS = 0.88; // 피격 판정 반경(m) — 안 모았을 때
// ⭐ 모아 던지기 숫자 (여기만 바꾸면 됨). p = 모은 정도 0~1
const CHARGE_S = 4; // 꽉 차는 데 걸리는 시간(초) — 12/14 큰 눈덩이 1.5 → 4
const TAP_S = 0.12; // 이보다 짧게 누르면 안 모은 작은 눈덩이 (p = 0)
const FULL = { size: 5, range: 24, hit: 1.7, slow: 1.8, walk: 0.15 }; // 꽉 찼을 때: 눈덩이 크기 배수(12/14 3.2 → 5) · 거리(m) · 맞는 반경(m) · 날아가는 시간 배수(24m = 약 2.3초, 12/24 3.2 → 1.8 — 마을과 같게) · 걷는 빠르기(원래의 15%, 12/14 40 → 15)
const ZOOM_MAX = 0.32; // 모으는 동안 당겨지는 정도 (화각 1 → 1.32배 좁게)
const VIGNETTE = 0.6; // 모으는 동안 가장자리 어둡게 (꽉 찼을 때 진하기)
const rangeOf = (p) => MAX_RANGE + (FULL.range - MAX_RANGE) * p;
const hitOf = (p) => HIT_RADIUS + (FULL.hit - HIT_RADIUS) * p;
const sizeOf = (p) => 1 + (FULL.size - 1) * p;
// 🙌 커지면 머리 위로 번쩍 (12/14 사용자 확정): 0 = 오른손 앞 · 1 = 머리 위. 날아가는 출발 높이도 같은 식(모두의 화면이 p로 같게 계산)
const liftOf = (p) => { const x = Math.max(0, Math.min(1, (p - 0.15) / 0.4)); return x * x * (3 - 2 * x); };
const HEAD_TOP = 1.3; // 몸 기준 머리 꼭대기 높이(m) — 머리 가운데(hatAt) 1.17 + 머리 반지름
const BALL_R = 0.115; // ballGeo 반지름
const arcOf = (dist, p) => (0.55 + dist * 0.12) * (1 + 0.25 * p); // 포물선 높이(m)
// ⭐ 맞은 사람 리액션 숫자 (FPS 시안 tune.js react에서 눈싸움에 맞게). 앞 숫자 = 안 모았을 때, 뒤 숫자 = 꽉 찼을 때
const REACT = {
  flash: [0.55, 1], flashTime: 0.16, // 하얗게 번쩍 진하기 · 사라지는 시간(초)
  lean: [0.22, 0.6], push: [0.12, 0.55], squash: [0.08, 0.2], spring: 11, // 젖혀짐(rad) · 밀림(m) · 찌그러짐 · 돌아오는 빠르기
};
const RING_P = 0.3; // 이 세기 이상이면 퍼지는 고리
const DOWN_P = 0.9; // 이 세기 이상이면 넘어졌다 일어남
const DOWN = { fall: 0.22, lie: 0.55, up: 0.4, fly: 1.4 }; // 넘어지기·누워 있기·일어나기(초) · 날아가 보이는 거리(m, 일어나며 돌아옴)
const LEAD_S = 1.25; // 🏘️ 마을: 사람을 누르면 그 사람이 이만큼(초) 뒤까지 갈 자리로 던짐 (스케이트가 빨라서 — 방향을 틀면 피할 수 있음)
const COMBO_S = 4; // 이 시간(초) 안에 또 맞히면 연속
const lerpR = (a, p) => a[0] + (a[1] - a[0]) * p;
// 스프링 (출렁이지 않고 딱 멈춤 — 정확한 식이라 느린 PC도 같음, FPS gun.js springStep). kick = 최대로 벌어질 양
function springStep(sp, w, dt) { const e = Math.exp(-w * dt), x = sp.x, v = sp.v, c = v + w * x; sp.x = (x + c * dt) * e; sp.v = (v - c * w * dt) * e; }
const kick = (sp, amt, w) => { sp.v += amt * w * Math.E; };
// 🏅 업적 (snowball.md 2-2, SQL 104): 맞힘·맞음은 각자 화면 판정 그대로 → 모았다가 ACH_SEND_MS마다 한 번 묶어 보냄 (서버가 상한)
const ACH_SEND_MS = 6000;
const C3_S = 10; // '스트라이크아웃' = 빗나감 없이 이 시간(초) 안에 연달아 3번 맞히기 (사용자 확정 12/13)
const achQ = { hit: 0, got: 0, down: 0, c3: false, t: 0, busy: false };
let hitTimes = []; // 빗나가면 비움
function achNote(kind, now, p = 0) {
  if (!account.loggedIn || !SEASON_WINTER) return;
  if (kind === 'miss') { hitTimes = []; return; }
  if (kind === 'got') { achQ.got++; return; }
  achQ.hit++;
  if (p >= DOWN_P) achQ.down++;
  hitTimes.push(now);
  if (hitTimes.length > 3) hitTimes.shift();
  if (hitTimes.length === 3 && hitTimes[2] - hitTimes[0] <= C3_S) achQ.c3 = true;
}
function achFlush(nowMs) {
  if (achQ.busy || nowMs - achQ.t < ACH_SEND_MS || !(achQ.hit || achQ.got || achQ.c3)) return;
  const s = { hit: achQ.hit, got: achQ.got, down: achQ.down, c3: achQ.c3 };
  Object.assign(achQ, { hit: 0, got: 0, down: 0, c3: false, t: nowMs, busy: true });
  xmasSnowAch(s).then(gotAch).catch(() => {}).finally(() => { achQ.busy = false; });
}
const MAX_BALLS = 24;
const MAX_PUFFS = 120;

let mode = false;
let lastThrow = 0;
let btnEl = null;
let pickerAdded = false;
let grp = null;
let ballGeo = null;
let ballMat = null;
let puffPts = null;
let puffPos = null;
const balls = []; // { mesh, from: Vec3, to: Vec3, arc, t0, dur, sender }
const puffs = []; // { x, y, z, vx, vy, vz, t0, dur }
const react = new Map(); // id → { dx, dz: 맞은 방향, flash, lean, push, squash: 스프링, down: { t0 } | null, s0: 원래 크기, glow: 번쩍 스프라이트 }
let combo = { n: 0, t: 0 }, hurtEl = null, fxLayer = null;
const rings = []; // 퍼지는 고리 { mesh, t0, dur, r }
const remoteCd = new Map(); // senderId → lastMs
// 모으기: { t0: 누른 때(초), cx, cy: 지금 커서, full: '딩' 울렸나 } | null
let charge = null;
let aimPt = null; // 조준 원이 가리키는 { xz, id } (마우스 위치)
let aimRing = null, handBall = null, vigEl = null, zoomNow = 1, vigO = 0;
// 〰️ 날아가는 눈덩이 뒤 흔적(잔상) — 모두의 화면, 메시지 없음(이미 받은 눈덩이 길에서 계산) · 점 풀 하나 = 그리기 1번
const TRAIL_N = 10; // 눈덩이 하나 뒤 점 개수
const TRAIL = { len: 0.16, lenFull: 0.32, alpha: 0.55 }; // 흔적 길이(초, 안 모음 → 꽉 참) · 맨 앞 진하기
const trails = []; // { from, to, arc, t0, dur, p } — 땅에 닿은 뒤에도 꼬리가 다 들어갈 때까지 남음
let trailPts = null;
const pElapsed = (now) => Math.max(0, now - Math.max(charge.t0, (lastThrow + COOLDOWN_MS) / 1000)); // 쿨타임 중에 누르면 끝난 뒤부터 모임
const pOf = (now) => { const e = pElapsed(now); return e < TAP_S ? 0 : Math.min(1, (e - TAP_S) / (CHARGE_S - TAP_S)); };

// 가벼운 눈덩이 '퍽/휙' 합성음 (volume.js 연동)
let sfxCtx = null;
function playSnowSfx(kind, p = 0, loud = 1) {
  const v = volume() * loud;
  if (v <= 0) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!sfxCtx) sfxCtx = new AC();
    if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
    if (sfxCtx.state !== 'running' || kind === 'none') return; // 'none' = 소리 준비만
    const t = sfxCtx.currentTime;
    const g = sfxCtx.createGain();
    g.connect(sfxCtx.destination);
    if (kind === 'throw') {
      const o = sfxCtx.createOscillator();
      o.type = 'sine';
      // 모을수록 낮고 길고 크게 '휘익—'
      const len = 0.09 + 0.22 * p;
      o.frequency.setValueAtTime(320 - 170 * p, t);
      o.frequency.exponentialRampToValueAtTime(640 - 280 * p, t + len * 0.85);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime((0.09 + 0.09 * p) * v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g);
      o.start(t);
      o.stop(t + len + 0.02);
    } else if (kind === 'puk' || kind === 'thud') {
      // 던진 나에게 '퍽' (맞힘 확인, 세기만큼 낮고 크게) · 'thud' = 넘어뜨림 '쿵'
      const o = sfxCtx.createOscillator();
      const f0 = kind === 'thud' ? 120 : 520 - 300 * p, len = kind === 'thud' ? 0.35 : 0.1 + 0.1 * p;
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + len);
      g.gain.setValueAtTime(((kind === 'thud' ? 0.22 : 0.12) + 0.1 * p) * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g); o.start(t); o.stop(t + len + 0.02);
    } else if (kind === 'shield') {
      // 🛡️ 보호막에 막힘: 맑게 울리는 '지잉' (조금 어긋난 두 음이 떨림) + 아래 폭신한 '퍽'은 따로
      for (const [f, a] of [[880 - 220 * p, 0.07], [1326 - 330 * p, 0.05], [1760 - 440 * p, 0.025]]) {
        const o = sfxCtx.createOscillator(), gg = sfxCtx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f * 1.25, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
        gg.gain.setValueAtTime(0.001, t);
        gg.gain.linearRampToValueAtTime(a * (1 + 0.6 * p) * v, t + 0.01);
        gg.gain.exponentialRampToValueAtTime(0.001, t + 0.45 + 0.3 * p);
        o.connect(gg).connect(g); o.start(t); o.stop(t + 0.8 + 0.3 * p);
      }
      g.gain.value = 1;
      setTimeout(() => playSnowSfx('land', p * 0.6), 0);
    } else if (kind === 'ding') {
      // 꽉 참 '딩' (맑은 종 두 겹)
      for (const [f, a] of [[1320, 0.11], [1980, 0.05]]) {
        const o = sfxCtx.createOscillator(), gg = sfxCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        gg.gain.setValueAtTime(a * v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        o.connect(gg).connect(g); o.start(t); o.stop(t + 0.52);
      }
      g.gain.value = 1;
    } else {
      // 눈덩이 닿는 폭신한 '퍽' (짧은 노이즈 버스트 + 부드러운 저음)
      const len = Math.floor(sfxCtx.sampleRate * 0.12);
      const buf = sfxCtx.createBuffer(1, len, sfxCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = sfxCtx.createBufferSource();
      src.buffer = buf;
      const flt = sfxCtx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = (kind === 'hit' ? 1100 : 850) * (1 - 0.45 * p); // 큰 눈덩이는 낮게
      flt.Q.value = 0.9;
      g.gain.setValueAtTime((kind === 'hit' ? 0.24 : 0.14) * (1 + 0.6 * p) * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(flt).connect(g);
      src.start(t);
    }
  } catch { /* 무시 */ }
}
// 모이는 소리 '웅—' (누르는 동안 음이 올라감): start → set(p) → stop
let hum = null;
function humStart() {
  const v = volume();
  if (v <= 0 || !sfxCtx || sfxCtx.state !== 'running' || hum) return;
  try {
    const t = sfxCtx.currentTime;
    const o = sfxCtx.createOscillator(), o2 = sfxCtx.createOscillator(), g = sfxCtx.createGain();
    o.type = 'triangle'; o2.type = 'sine';
    o.frequency.value = 200; o2.frequency.value = 300;
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.035 * v, t + 0.12);
    o.connect(g); o2.connect(g); g.connect(sfxCtx.destination);
    o.start(t); o2.start(t);
    hum = { o, o2, g };
  } catch { hum = null; }
}
function humSet(p, now) {
  if (!hum) return;
  const t = sfxCtx.currentTime, f = 200 + 330 * p + (p >= 1 ? Math.sin(now * 18) * 6 : 0); // 꽉 차면 살짝 떨림
  hum.o.frequency.setTargetAtTime(f, t, 0.05);
  hum.o2.frequency.setTargetAtTime(f * 1.5, t, 0.05);
}
function humStop() {
  if (!hum) return;
  const { o, o2, g } = hum, t = sfxCtx.currentTime;
  hum = null;
  try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.03); o.stop(t + 0.15); o2.stop(t + 0.15); } catch { /* 무시 */ }
}

function ensureScene() {
  if (grp || !S.view?.root) return;
  grp = new THREE.Group();
  grp.name = 'xmas-snowballs';
  grp.userData.noCast = true;
  ballGeo = new THREE.SphereGeometry(BALL_R, 10, 8);
  ballMat = new THREE.MeshLambertMaterial({ color: 0xf7fbff, emissive: 0xcbe0f5, emissiveIntensity: 0.12 });
  goldMat = new THREE.MeshLambertMaterial({ color: 0xffe7a3, emissive: 0xffb63d, emissiveIntensity: 0.45 }); // 꽉 찬 눈덩이 (B안)

  // 눈가루 파티클 풀 (단일 Points, 드로우콜 1회)
  puffPos = new Float32Array(MAX_PUFFS * 3);
  puffPos.fill(-999);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  puffPts = new THREE.Points(pg, new THREE.PointsMaterial({
    size: 0.18,
    sizeAttenuation: true,
    map: dotTex(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }));
  puffPts.frustumCulled = false;
  puffPts.visible = false;
  puffPts.userData.noCast = true;
  puffPts.userData.noFocus = true;
  grp.add(puffPts);
  // 조준 원 (바닥에 눕힌 고리) · 손에 든 눈덩이 (모으는 동안 커짐)
  aimRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  aimRing.rotation.x = -Math.PI / 2;
  aimRing.visible = false;
  aimRing.renderOrder = 5;
  aimRing.userData.noCast = true;
  handBall = new THREE.Mesh(ballGeo, ballMat);
  handBall.visible = false;
  handBall.userData.noCast = true;
  grp.add(aimRing, handBall);
  // 흔적 점: 점마다 크기·진하기가 달라서 작은 셰이더 (PointsMaterial은 한 크기·한 진하기뿐)
  const NT = MAX_BALLS * TRAIL_N, tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NT * 3), 3));
  tg.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(NT), 1));
  tg.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(NT), 1));
  tg.setDrawRange(0, 0);
  trailPts = new THREE.Points(tg, new THREE.ShaderMaterial({
    uniforms: { map: { value: dotTex() }, uScale: { value: 500 }, color: { value: new THREE.Color(0xeef6ff) } },
    vertexShader: 'attribute float aSize; attribute float aAlpha; uniform float uScale; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; vA = aAlpha; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 color; varying float vA; void main(){ float a = texture2D(map, gl_PointCoord).a * vA; if (a < 0.01) discard; gl_FragColor = vec4(color, a); }',
    transparent: true, depthWrite: false,
  }));
  trailPts.frustumCulled = false;
  trailPts.visible = false;
  trailPts.userData.noCast = true;
  trailPts.userData.noFocus = true;
  grp.add(trailPts);
  S.view.root.add(grp);
  if (vigEl) return;
  vigEl = document.createElement('div');
  vigEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;display:none;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 38%, rgba(8,18,40,0.95) 100%);';
  S.layer().appendChild(vigEl);
}

function spawnPuff(x, y, z, count = 12) {
  const now = performance.now() / 1000;
  for (let i = 0; i < count; i++) {
    if (puffs.length >= MAX_PUFFS) puffs.shift();
    const a = Math.random() * Math.PI * 2;
    const sp = 0.8 + Math.random() * 2.1;
    puffs.push({
      x, y, z,
      vx: Math.cos(a) * sp,
      vy: 1.0 + Math.random() * 2.2,
      vz: Math.sin(a) * sp,
      t0: now,
      dur: 0.36 + Math.random() * 0.22,
    });
  }
}

const durOf = (dist, p) => Math.max(0.26, Math.min(1.25, dist / 13.5)) * (1 + (FULL.slow - 1) * p); // 날아가는 시간(초) — 큰 눈덩이는 느리게 (피할 틈)
// late = 이미 날아온 시간(초, 마을: 소식이 늦게 온 만큼 앞에서 시작 → 모두의 화면에서 같은 때 떨어짐)
function spawnSnowball(fromXZ, toXZ, senderId, targetY = null, p = 0, late = 0) {
  ensureScene();
  if (!grp) return;
  if (balls.length >= MAX_BALLS) {
    const old = balls.shift();
    grp.remove(old.mesh);
  }
  const fy = S.y(fromXZ[0], fromXZ[1]) + 1.05 + (HEAD_TOP + BALL_R * sizeOf(p) - 1.05) * liftOf(p); // 머리 위로 든 큰 눈덩이는 거기서 출발
  const ty = targetY != null ? targetY : S.y(toXZ[0], toXZ[1]) + 0.15;
  const dist = Math.hypot(toXZ[0] - fromXZ[0], toXZ[1] - fromXZ[1]);
  const dur = durOf(dist, p);
  const arc = arcOf(dist, p);
  const mesh = new THREE.Mesh(ballGeo, p >= 1 ? goldMat : ballMat); // 꽉 찬 것은 날아가는 동안도 금빛
  mesh.scale.setScalar(sizeOf(p));
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.noCast = true;
  mesh.position.set(fromXZ[0], fy, fromXZ[1]);
  grp.add(mesh);

  // 던지는 사람 방향 잠깐 돌리기
  const f = S.view?.figs?.get(senderId);
  if (f && dist > 0.2) {
    f.yaw = Math.atan2(-(toXZ[0] - fromXZ[0]), -(toXZ[1] - fromXZ[1]));
  }
  const from = new THREE.Vector3(fromXZ[0], fy, fromXZ[1]), to = new THREE.Vector3(toXZ[0], ty, toXZ[1]);
  if (trails.length >= MAX_BALLS) trails.shift();
  balls.push({
    mesh,
    from,
    to,
    cut: S.shield ? shieldCut(from, to, arc) : null, // 🛡️ 보호막에 막히는 곳 { k, i, x, y, z } 또는 null — 던진 곳·목표·세기로 정해져 모든 화면이 같음
    arc,
    t0: performance.now() / 1000 - late,
    dur,
    sender: senderId,
    p,
  });
  const b = balls[balls.length - 1];
  trails.push({ from: b.from, to: b.to, arc, t0: b.t0, dur, p, end: b.cut ? b.cut.k : 1 }); // 🛡️ 보호막에 막히면 흔적도 거기까지
}

function throwAt(targetXZ, targetId = null, p = 0) {
  const nowMs = performance.now();
  if (nowMs - lastThrow < COOLDOWN_MS) return;
  p = Math.round(Math.max(0, Math.min(1, p)) * 100) / 100;
  const MAX = rangeOf(p);
  const myPos = S.pos();
  if (!myPos) return;
  if (inShield(myPos[0], myPos[1])) { shieldToast(); return; } // 🛡️ 보호막 안에서는 못 던짐
  lastThrow = nowMs;

  let tx = targetXZ[0], tz = targetXZ[1];
  if (targetId && S.ahead) for (let i = 0; i < 2; i++) { // 🏘️ 달리는 사람: 떨어질 때 있을 자리로
    const q = S.ahead(targetId, Math.min(S.lead || LEAD_S, durOf(Math.hypot(tx - myPos[0], tz - myPos[1]), p)));
    if (q) [tx, tz] = q;
  }
  const dx = tx - myPos[0], dz = tz - myPos[1];
  const dist = Math.hypot(dx, dz);
  if (dist > MAX) {
    tx = myPos[0] + (dx / dist) * MAX;
    tz = myPos[1] + (dz / dist) * MAX;
    targetId = null;
  }
  const ty = targetId
    ? S.y(tx, tz) + 0.95
    : S.y(tx, tz) + 0.15;

  const from = [+myPos[0].toFixed(2), +myPos[1].toFixed(2)];
  const to = [+tx.toFixed(2), +tz.toFixed(2)];
  spawnSnowball(from, to, S.myId(), ty, p);
  if (balls.length) balls[balls.length - 1].aim = targetId;
  playSnowSfx('throw', p);
  throwKick(p);
  S.send({ k: 'snow', from, to, t: Date.now(), ...(p ? { p } : {}), ...(targetId && S.ahead ? { h: 1 } : {}) }); // h = 사람을 겨눔(가슴 높이로, 마을)
  return true;
}

let shieldToastT = 0;
function shieldToast() {
  const now = performance.now();
  if (now - shieldToastT < 2500) return;
  shieldToastT = now;
  hud.toast('🛡️ 경기 중인 탁구대 보호막 안에서는 눈을 던질 수 없어요', 2200);
}

function setMode(on) {
  mode = !!on;
  if (!mode) cancelCharge();
  if (btnEl && S === PLAZA_S) {
    btnEl.classList.toggle('on', mode);
    btnEl.innerHTML = mode
      ? `<span data-emoji>❄️</span> 던질 곳 클릭!`
      : `<span data-emoji>❄️</span> 눈싸움`;
  }
  document.documentElement.classList.toggle('xmas-snow-aim', mode);
  S.onMode?.(mode);
}

// ⌨️ 광장에서도 Q = 눈싸움 (마을과 같은 키, 12/25)
const NO_Q = '.fishing-on, .isle-ride, .home-on, .cover-on, .bf-on, .bf-aboard, .photo-on, .trip-on, .pz-seated, .pz-bubble, .scope-on, .tt-watch, .tt-back, .intro';
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyQ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !btnEl || document.body.matches(NO_Q)) return;
  const lobby = document.getElementById('lobby');
  if (!lobby.classList.contains('plaza-on') || lobby.classList.contains('hidden') || lobby.querySelector('.howto-pop:not(.hidden)')) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName) || e.target?.isContentEditable) return;
  btnEl.click();
});

function mountButton() {
  if (btnEl) return;
  const say = document.getElementById('btn-say');
  const chat = say?.parentElement;
  if (!say || !chat) return;
  // 💬 채팅 옆에 나란히 배치
  let row = chat.querySelector('.pz-chat-row');
  if (!row) {
    row = document.createElement('div');
    row.className = 'pz-chat-row';
    chat.insertBefore(row, say);
    row.appendChild(say);
  }
  const btn = document.createElement('button');
  btn.id = 'btn-xmas-snow';
  btn.type = 'button';
  btn.className = 'pz-xmas-snow';
  btn.innerHTML = `<span data-emoji>❄️</span> 눈싸움`;
  btn.title = '눈싸움 모드 켜기/끄기 (켜고 바닥이나 친구를 클릭!)';
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    playUI('click');
    setMode(!mode);
    if (mode) hud.toast('❄️ 바닥이나 친구를 눌러 던져요 · 꾹 누르면 크게 모아서 멀리!' + (document.body.classList.contains('mobile') ? '' : ' (ESC 종료)'), 2600);
    btn.blur();
  });
  row.appendChild(btn);
  btnEl = btn;
  watchIcons(btn);
}

// 눈싸움 모드: 왼쪽 버튼(손가락) 누르기 = 모으기 시작 · 떼기 = 던지기 (view.setGrab — 그동안 클릭 걷기 안 함, PC는 오른쪽 버튼 끌기로 화면 돌리기)
const pBox = new THREE.Box3();
const hitP = new THREE.Vector3();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), invRoot = new THREE.Matrix4();

// 화면 좌표 → 던질 곳 { xz, id } (사람 먼저, 아니면 내 바닥 높이 평면)
function pickTarget(cx, cy) {
  const view = S.view, cv = S.canvas, pad = 0.45 + (S.pad || 0);
  if (!view?.root || !cv) return null;
  const r = cv.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  rc.setFromCamera(ndc, S.camera);
  const ray = rc.ray.clone().applyMatrix4(invRoot.copy(view.root.matrixWorld).invert()); // 경기장 거품에서 광장이 돌아가 있어도
  let bestId = null, bestPos = null, bestD = Infinity;
  for (const [id, f] of everyone()) {
    if (f.me || !f.c.group.visible) continue;
    const gp = f.c.group.position;
    pBox.min.set(gp.x - pad, gp.y, gp.z - pad);
    pBox.max.set(gp.x + pad, gp.y + 1.9, gp.z + pad);
    if (ray.intersectBox(pBox, hitP)) {
      const d = S.pad ? ray.distanceToPoint(hitP.set(gp.x, gp.y + 0.9, gp.z)) : hitP.distanceTo(ray.origin); // 🚂 마을은 칸이 넓어 겹침 → 누른 곳에 가장 가까운 사람
      if (d < bestD) { bestD = d; bestId = id; bestPos = [gp.x, gp.z]; }
    }
  }
  if (bestPos) return { xz: bestPos, id: bestId };
  const myP = S.pos() || [0, 0];
  if (S.ground) return { xz: S.ground(ray, FULL.range), id: null };
  groundPlane.constant = -S.y(myP[0], myP[1]);
  if (ray.intersectPlane(groundPlane, hitP)) return { xz: [hitP.x, hitP.z], id: null };
  return null;
}
// thrown = 던져서 끝남 (친구 화면은 'snow' 메시지로 알아서 끝냄 → 상태를 다시 안 보냄)
function cancelCharge(thrown = false) {
  if (!charge) return;
  const sent = charge.sent;
  charge = null; S.onCharge?.(null);
  letGo(myIdOf());
  humStop();
  if (sent && !thrown) S.sendInfo(); // 👀 친구 화면의 '모으는 중'을 끝냄 (취소할 때만 1번)
}
const myIdOf = () => S.myId();
// 누르기·떼기 (광장 = view.setGrab, 마을 = homeView.js가 직접 부름)
const GRAB = {
  down(e) {
    if (!mode) return false;
    ensureScene();
    const me = S.pos();
    if (me && inShield(me[0], me[1])) { shieldToast(); return true; } // 🛡️ 누른 것만 받고 안 모음
    charge = { t0: performance.now() / 1000, cx: e.clientX, cy: e.clientY, full: false, sent: false, id: (chargeNo = (chargeNo % 99) + 1) };
    aimPt = pickTarget(e.clientX, e.clientY);
    playSnowSfx('none'); // 소리 준비 (첫 누름에 AudioContext 깨우기)
    humStart();
    return true;
  },
  up(e) {
    if (!charge) return;
    const p = pOf(performance.now() / 1000);
    const tg = pickTarget(e.clientX, e.clientY) || aimPt;
    const sent = charge.sent;
    cancelCharge(true);
    if (!(tg && throwAt(tg.xz, tg.id, p)) && sent) S.sendInfo(); // 못 던졌으면 '모으는 중'을 끝냄
  },
  cancel: () => cancelCharge(),
};
// 커서 따라 조준 원 (누르고 있을 때도 — 그때는 화면이 안 돎)
let hover = null; // 마우스 자리 (S.live: 내가 달리는 동안에도 매 프레임 다시 겨눔)
function aimMove(e) {
  if (!mode) return;
  if (charge) { charge.cx = e.clientX; charge.cy = e.clientY; }
  hover = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null;
  aimPt = pickTarget(e.clientX, e.clientY);
}
function addGrab() {
  if (pickerAdded || !plazaApi.view?.setGrab) return;
  pickerAdded = true;
  plazaApi.view.setGrab(GRAB);
  world.renderer.domElement.addEventListener('pointermove', (e) => { if (S === PLAZA_S) aimMove(e); });
}

function cleanPt(v) {
  if (!Array.isArray(v) || v.length < 2) return null;
  const x = Number(v[0]), z = Number(v[1]);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (Math.abs(x) > S.bound[0] || Math.abs(z) > S.bound[1]) return null;
  return [x, z];
}

function onMsg(m, who, late = 0) {
  if (!who?.id) return;
  friendThrew(who.id); // 👀 들고 있던 눈덩이는 손을 떠남
  const now = performance.now();
  if (now - (remoteCd.get(who.id) || 0) < 900) return; // 과도한 연속 전송 방지
  const from = cleanPt(m.from), to = cleanPt(m.to);
  if (!from || !to) return;
  const p = Math.max(0, Math.min(1, Number(m.p) || 0)); // 모은 정도 (믿지 않고 0~1로)
  if (Math.hypot(to[0] - from[0], to[1] - from[1]) > rangeOf(p) + 2) return;
  if (inShield(from[0], from[1])) return; // 🛡️ 보호막 안에서 던진 것은 없던 일 (옛 버전 화면)
  remoteCd.set(who.id, now);
  // 목표 근처에 사람이 있으면 가슴 높이로, 아니면 바닥으로
  let ty = m.h === 1 && S.ahead ? S.y(to[0], to[1]) + 0.95 : null;
  if (ty == null) for (const [id, f] of everyone()) {
    if (id === who.id || !f.c.group.visible) continue;
    const gp = f.c.group.position;
    if (Math.hypot(gp.x - to[0], gp.z - to[1]) < 1.0) { ty = gp.y + 0.95; break; }
  }
  spawnSnowball(from, to, who.id, ty, p, late);
  if (S.owner && balls.length) shots.set(who.id, balls[balls.length - 1]);
}

// ───── 2단계: 맞은 사람 리액션 · 던진 나에게 손맛 ─────
const glowPool = [];
function glowSprite() {
  let g = glowPool.find((s) => !s.visible);
  if (!g) {
    g = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.userData.noCast = true; g.renderOrder = 6;
    grp.add(g); glowPool.push(g);
  }
  g.visible = true;
  return g;
}
function hitReact(id, f, dx, dz, p, now) {
  ensureScene();
  let r = react.get(id);
  if (!r) {
    r = { flash: 0, lean: { x: 0, v: 0 }, push: { x: 0, v: 0 }, squash: { x: 0, v: 0 }, down: null, s0: f.c.group.scale.clone(), glow: grp ? glowSprite() : null };
    react.set(id, r);
  }
  r.dx = dx; r.dz = dz;
  const w = REACT.spring;
  r.flash = Math.max(r.flash, lerpR(REACT.flash, p));
  kick(r.lean, lerpR(REACT.lean, p), w); kick(r.push, lerpR(REACT.push, p), w); kick(r.squash, lerpR(REACT.squash, p), w * 1.5);
  if (p >= DOWN_P && !r.down) r.down = { t0: now };
}
const _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _ax = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function reactFrame(now) {
  const figs = S.view?.figs;
  if (!figs || !react.size) return;
  const dt = Math.min(0.05, now - (reactFrame.t || now)); reactFrame.t = now;
  const w = REACT.spring;
  for (const [id, r] of react) {
    const f = figOf(id);
    springStep(r.lean, w, dt); springStep(r.push, w, dt); springStep(r.squash, w * 1.5, dt);
    r.flash = Math.max(0, r.flash - dt * (r.flash / REACT.flashTime + 1));
    // 넘어졌다 일어남: 기울기 0 → 90° (넘어지기) → 누워 있기 → 일어나기, 그동안 맞은 쪽으로 밀려 보임
    let downA = 0, downX = 0; const fly = r.down?.fly ?? DOWN.fly;
    if (r.down) {
      const e = now - r.down.t0, T = DOWN;
      if (e < T.fall) { const k = e / T.fall; downA = k * k; downX = k; }
      else if (e < T.fall + T.lie) { downA = 1; downX = 1; if (!r.down.bump) { r.down.bump = true; if (f) spawnPuff(f.c.group.position.x + r.dx * fly, f.c.group.position.y + 0.2, f.c.group.position.z + r.dz * fly, 16); } }
      else if (e < T.fall + T.lie + T.up) { const k = (e - T.fall - T.lie) / T.up, s = 1 - k * k * (3 - 2 * k); downA = s; downX = s; }
      else r.down = null;
    }
    const done = !r.down && r.flash < 0.01 && Math.abs(r.lean.x) + Math.abs(r.push.x) + Math.abs(r.squash.x) < 0.002 && Math.abs(r.lean.v) + Math.abs(r.push.v) < 0.01;
    if (!f || done) {
      if (f) { f.c.group.rotation.set(0, f.yaw, 0); f.c.group.scale.copy(r.s0); }
      if (r.glow) r.glow.visible = false;
      react.delete(id);
      continue;
    }
    const g = f.c.group;
    // 밀림 (맞은 쪽으로)
    const push = r.push.x + downX * fly;
    g.position.x += r.dx * push; g.position.z += r.dz * push;
    // 젖혀짐·넘어짐: 발을 축으로 머리가 맞은 쪽으로 (yaw는 그대로)
    const ang = Math.min(Math.PI / 2, r.lean.x + downA * (Math.PI / 2 - 0.08));
    _ax.set(r.dz, 0, -r.dx).normalize();
    _qy.setFromAxisAngle(_up, f.yaw);
    g.quaternion.copy(_q.setFromAxisAngle(_ax, ang).multiply(_qy));
    // 찌그러짐 (옆으로 퍼지고 납작)
    const q = r.squash.x;
    g.scale.set(r.s0.x * (1 + q * 0.5), r.s0.y * (1 - q), r.s0.z * (1 + q * 0.5));
    // 하얗게 번쩍 (몸 앞에 빛)
    if (r.glow) {
      r.glow.visible = g.visible && r.flash > 0.01;
      r.glow.position.set(g.position.x, g.position.y + 0.8, g.position.z);
      r.glow.scale.setScalar(1.5 + r.flash * 0.6);
      r.glow.material.opacity = Math.min(1, r.flash) * 0.85;
    }
  }
}
function spawnRing(x, y, z, p, now) {
  let m = grp.children.find((c) => c.userData.snowRing && !c.visible);
  if (!m) {
    m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xdff1ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.userData.snowRing = true; m.userData.noCast = true; m.renderOrder = 6;
    grp.add(m);
  }
  m.visible = true;
  m.position.set(x, y, z);
  rings.push({ mesh: m, t0: now, dur: 0.32 + 0.15 * p, r: 1.2 + 2.3 * p });
}
// 화면 위 손맛 표시 (✕ · N연속!) — 3D 자리를 화면 좌표로
const _v = new THREE.Vector3();
function screenOf(gp, y) {
  const view = S.view, cv = S.canvas;
  if (!view?.root || !cv) return null;
  _v.set(gp.x, gp.y + y, gp.z).applyMatrix4(view.root.matrixWorld).project(S.camera);
  if (_v.z > 1) return null;
  const r = cv.getBoundingClientRect();
  return [r.left + (_v.x + 1) / 2 * r.width, r.top + (1 - _v.y) / 2 * r.height];
}
function fxDiv(css, html) {
  if (!fxLayer) { fxLayer = document.createElement('div'); fxLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;'; S.layer().appendChild(fxLayer); }
  const d = document.createElement('div');
  d.style.cssText = 'position:absolute;transform:translate(-50%,-50%);font-family:Jua,sans-serif;white-space:nowrap;' + css;
  d.innerHTML = html;
  fxLayer.appendChild(d);
  return d;
}
function hitMark(gp, p, now) {
  combo = now - combo.t < COMBO_S ? { n: combo.n + 1, t: now } : { n: 1, t: now };
  const big = p >= DOWN_P;
  playSnowSfx('puk', p);
  if (big) setTimeout(() => playSnowSfx('thud', 1), DOWN.fall * 1000);
  const at = screenOf(gp, 1.0);
  if (!at) return;
  const sz = 30 + 26 * p;
  const x = fxDiv(`left:${at[0]}px;top:${at[1]}px;font-size:${sz}px;font-weight:900;color:#fff;text-shadow:0 0 6px #6cc7ff,0 2px 0 #1b3a5c;`, '✕');
  x.animate([{ transform: 'translate(-50%,-50%) scale(1.8) rotate(-20deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(0.8)', opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => x.remove();
  const label = big ? (combo.n >= 2 ? `💥 ${combo.n}연속! 쓰러뜨림!` : '💥 쓰러뜨림!') : combo.n >= 2 ? `${combo.n}연속!` : '';
  if (label) {
    const c = fxDiv(`left:${at[0]}px;top:${at[1] - sz * 0.9}px;font-size:${18 + Math.min(combo.n, 6) * 2}px;color:${combo.n >= 3 || big ? '#ffd23f' : '#fff'};text-shadow:0 2px 0 #1b3a5c,0 0 8px rgba(0,0,0,.35);`, label);
    c.animate([{ transform: 'translate(-50%,-30%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-80%) scale(1)', opacity: 1, offset: 0.75 }, { transform: 'translate(-50%,-110%)', opacity: 0 }], { duration: 1000, easing: 'ease-out' }).onfinish = () => c.remove();
  }
}
// 한 사람이 맞음 (b = 그 눈덩이 { from, to, p, sender })
function hitOne(id, f, b, now) {
  const gp = f.c.group.position, dx = b.to.x - b.from.x, dz = b.to.z - b.from.z, L = Math.hypot(dx, dz) || 1;
  hitReact(id, f, dx / L, dz / L, b.p, now); f.onHit?.(b.p, dx / L, dz / L);
  spawnPuff(gp.x, gp.y + 0.95, gp.z, 14 + Math.round(26 * b.p));
  if (b.p >= RING_P) spawnRing(gp.x, gp.y + 0.9, gp.z, b.p, now);
  if (b.sender === S.myId() && !f.npc) hitMark(gp, b.p, now); // 던진 나에게 손맛
  if (f.me) { hurtFlash(b.p); achNote('got', now); } // 내가 맞음
}
// 🚗 마을에서 차에 치임 (village/carBump.js): 눈덩이 맞은 동작 그대로, 업적·연속·✕ 표시는 없음. (dx, dz) = 날아가는 쪽 · fly = 넘어질 때 날아가 보이는 거리 m · vol = 거리별 소리
function knock(id, dx, dz, p, fly, vol = 1) {
  const f = S.view?.figs?.get(id), now = performance.now() / 1000; if (!f) return false;
  const gp = f.c.group.position; hitReact(id, f, dx, dz, p, now); const r = react.get(id); if (r.down) r.down.fly = fly;
  spawnPuff(gp.x, gp.y + 0.6, gp.z, 14 + Math.round(20 * p)); if (p >= RING_P) spawnRing(gp.x, gp.y + 0.5, gp.z, p, now);
  if (f.me) hurtFlash(p); if (p >= DOWN_P && vol > 0.02) setTimeout(() => playSnowSfx('thud', 1, vol), DOWN.fall * 1000);
  return true;
}
const tellHits = (ids, b) => { if (ids.length) S.onHits?.(ids, b.p, b.sender); };
// 🏘️ 던진 사람이 알려 준 '맞은 사람들' — 그 사람이 방금 던진 눈덩이 하나에 한 번만, 떨어진 곳에서 너무 멀면 안 믿음
const shots = new Map(); // 던진 사람 → 마지막 눈덩이
function onHits(ids, who) {
  const b = shots.get(who.id), now = performance.now() / 1000;
  if (!b || !Array.isArray(ids) || now - b.t0 > b.dur + 3) return;
  shots.delete(who.id);
  const i = balls.indexOf(b); if (i >= 0) { grp?.remove(b.mesh); balls.splice(i, 1); } // 내 화면에선 아직 날아오던 중
  const got = [];
  for (const id of new Set(ids.slice(0, 8))) {
    const f = id !== who.id && S.view?.figs?.get(id); if (!f) continue;
    const gp = f.c.group.position; if (Math.hypot(gp.x - b.to.x, gp.z - b.to.z) > hitOf(b.p) + 6) continue;
    hitOne(id, f, b, now); got.push(id);
  }
  tellHits(got, b);
  if (got.length) playSnowSfx('hit', b.p, S.loud?.(b.to.x, b.to.z) ?? 1);
}
// 던질 때 화면 살짝 튐 (FPS 반동, 보기만 — 겨누는 곳 그대로)
function throwKick(p) {
  const cv = S.canvas;
  if (!cv?.animate) return;
  const y = 2 + 7 * p, s = 1.006 + 0.012 * p;
  cv.animate([{ transform: 'none' }, { transform: `translateY(${-y}px) scale(${s})`, offset: 0.25 }, { transform: 'none' }], { duration: 160 + 140 * p, easing: 'ease-out' });
}
// 내가 맞으면 화면 가장자리 하얗게 번쩍 (눈 맞은 느낌)
function hurtFlash(p) {
  if (!hurtEl) { hurtEl = document.createElement('div'); hurtEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;background:radial-gradient(ellipse at center, rgba(255,255,255,0) 45%, rgba(235,246,255,0.95) 100%);'; S.layer().appendChild(hurtEl); }
  hurtEl.animate([{ opacity: 0.55 + 0.45 * p }, { opacity: 0 }], { duration: 380 + 400 * p, easing: 'ease-out' });
}

// 🙌 모으는 동안 손의 눈덩이 (나·친구 같은 모습): 작을 땐 오른손 앞 → 커지면 두 손으로 머리 위 (몸 기준 자리, 손은 눈덩이 아래 양옆을 받침)
// 손 붙이기는 photoPhone.js와 같은 길(gripPaddleIn·holdIn) — 그동안 탁구채는 숨김. 폰·음식을 들고 있으면 그 손은 건드리지 않음
// 꽉 차면 금빛 + 떨림 (12/14 B안) — 재질 2개(하양·금빛)를 바꿔 끼우기만
const holds = new Map(); // 사람 id → { f, holder, two, ball }
let goldMat = null;
const _L = new THREE.Vector3();
function holdFrame(id, f, p, now, ball) {
  const c = f.c, sc = sizeOf(p), r = BALL_R * sc, k = liftOf(p), sh = p >= 1 ? Math.sin(now * 40) * 0.012 * sc : 0;
  // 몸 기준(앞 = −z, 오른쪽 = +x): 오른손 앞 (0.32, 1.0+, −0.18) → 머리 위 (0, 머리 꼭대기 + 반지름, −0.05)
  _L.set(0.32 * (1 - k) + sh, (1.0 + 0.11 * (sc - 1)) * (1 - k) + (HEAD_TOP + r) * k, -0.18 * (1 - k) - 0.05 * k);
  let o = holds.get(id);
  if (o && o.f !== f) { letGo(id); o = null; } // 다시 만들어진 캐릭터 (옷 바꿈 등)
  if (!o) {
    if (!ball) { ball = new THREE.Mesh(ballGeo, ballMat); ball.userData.noCast = true; grp.add(ball); }
    o = { f, holder: null, two: false, ball, own: ball !== handBall };
    holds.set(id, o);
  }
  ball = o.ball;
  ball.visible = c.group.visible;
  ball.scale.setScalar(sc);
  ball.material = p >= 1 ? goldMat : ballMat;
  grp.worldToLocal(c.body.localToWorld(ball.position.copy(_L)));
  const h = c.hands;
  if (!h) return;
  if (!o.holder) {
    if (h.paddleHeld) return; // 📱 폰을 들고 있음
    o.holder = new THREE.Group();
    c.body.add(o.holder);
    h.gripPaddleIn(o.holder, 0, 0, 0);
  }
  o.holder.position.copy(_L);
  h.paddle.position.set(r * (0.3 + 0.65 * k), -r * 0.5, r * 0.45 * (1 - k)); // 작을 땐 뒤쪽 아래를 쥠 → 커지면 오른쪽 아래를 받침 (표면 바로 바깥)
  const two = k > 0.05 && (!h.holding || h.holding === o.holder);
  if (two && !o.two) { h.holdIn(o.holder, 0, 0, 0); o.two = true; }
  if (!two && o.two) { h.release(); o.two = false; }
  if (o.two) h.off.position.set(-r * (0.3 + 0.65 * k), -r * 0.5, r * 0.2 * (1 - k)); // 눈덩이 표면 바로 바깥 (안에 묻히지 않게)
  if (c.handle) c.handle.visible = false;
  if (c.blade) c.blade.visible = false;
  if (c.paddleModel) c.paddleModel.visible = false;
}
function letGo(id) {
  const o = holds.get(id);
  if (!o) return;
  holds.delete(id);
  if (o.own) grp?.remove(o.ball); else o.ball.visible = false;
  if (!o.holder) return;
  const c = o.f.c, h = c.hands;
  if (h?.paddleHeld === o.holder) h.releasePaddle();
  if (h?.holding === o.holder) h.release();
  o.holder.removeFromParent();
  const model = c.paddleModel; // 탁구채 다시 보이기 (photoPhone.js showPaddle과 같음)
  if (model) model.visible = true;
  if (c.handle) c.handle.visible = !model;
  if (c.blade) c.blade.visible = !model;
}

// 👀 친구가 모으는 것 (12/14 A+B, snowball.md 2-2-1): 친구가 0.12초 넘게 누르면 광장 상태 칸 'sc'에 [모으기 번호·그때까지 모은 시간]이 1번 옴.
// 모으는 정도는 시간만으로 정해지므로 받은 화면이 각자 시계로 키움 (계속 보내지 않음). 끝 = 'snow' 메시지(던짐) 또는 sc가 비워짐(취소)
const SC_KEY = 'sc'; // ⚠️ 바꾸지 않기 (다른 버전 화면과 메시지 모양이 같아야 함)
let chargeNo = 0;
const friends = new Map(); // 친구 id → { no, t0: 모으기 시작(초, 내 시계), done: 던져서 끝남 }
const pFromElapsed = (e) => (e < TAP_S ? 0 : Math.min(1, (e - TAP_S) / (CHARGE_S - TAP_S)));
function myChargeState() {
  if (!charge?.sent) return null;
  const cs = Math.min(999, Math.round(pElapsed(performance.now() / 1000) * 100));
  return charge.id * 1000 + cs; // 한 숫자: 번호(1~99) × 1000 + 모은 시간(1/100초)
}
function cleanCharge(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1000 && n < 100000 ? n : null;
}
function friendsFrame(now) {
  const view = S.view, people = S.people();
  if (!view || !people) return;
  const me = myIdOf();
  for (const [id, f] of view.figs) {
    if (id === me) continue;
    const v = people.get(id)?.[SC_KEY];
    let fr = friends.get(id);
    if (!v) { if (fr) { friends.delete(id); letGo(id); } continue; }
    const no = Math.floor(v / 1000);
    if (!fr || fr.no !== no) { fr = { no, t0: now - (v % 1000) / 100, done: false }; friends.set(id, fr); } // 새 모으기 (같은 번호를 또 받으면 처음 시각 그대로)
    if (fr.done) continue;
    if (!grp) ensureScene(); // 나는 눈싸움을 안 했어도 친구 눈덩이는 보이게
    if (!grp) continue;
    holdFrame(id, f, pFromElapsed(now - fr.t0), now, null);
  }
  for (const id of [...friends.keys()]) if (!view.figs.has(id)) { friends.delete(id); letGo(id); } // 나감
  for (const id of [...holds.keys()]) if (id !== me && !friends.has(id)) letGo(id);
}
function friendThrew(id) {
  const fr = friends.get(id);
  if (fr) fr.done = true; // 같은 번호의 상태가 또 와도 안 그림
  letGo(id);
}

// 모으는 동안: 손의 눈덩이·조준 원·줌·가장자리·소리 (매 프레임, view.update 뒤)
const ease = (x) => 1 - (1 - x) * (1 - x);
function chargeFrame() {
  const view = S.view;
  if (!view || !grp) return;
  const now = performance.now() / 1000;
  if (charge && (!mode || !view.canInput?.())) cancelCharge();
  // 눈싸움을 안 하고 있으면 아무것도 안 함 (줌·가장자리가 다 돌아온 뒤)
  if (!mode && !charge && zoomNow === 1 && vigO === 0) { if (aimRing.visible || handBall.visible) { aimRing.visible = false; handBall.visible = false; } return; }
  const p = charge ? pOf(now) : 0;
  if (charge && !charge.sent && pElapsed(now) >= TAP_S) { charge.sent = true; S.sendInfo(); } // 👀 친구에게 '모으는 중' 1번 (톡 치기는 안 보냄)
  if (!charge && S.live && hover && mode) aimPt = pickTarget(hover[0], hover[1]);
  if (charge) aimPt = pickTarget(charge.cx, charge.cy) || aimPt; // 화면을 돌리거나 걸어도 커서 아래가 조준점 (모으는 동안만, 가벼운 상자·평면 검사)
  if (charge) {
    humSet(p, now); if (charge.sent) S.onCharge?.(p, charge.cx, charge.cy);
    if (p >= 1 && !charge.full) { charge.full = true; playSnowSfx('ding'); }
  }
  // 조준 원: 눈싸움 모드면 커서 자리(던질 수 있는 거리까지만), 모을수록 커지고 하늘색 → 금색
  const myP = S.pos();
  if (mode && aimPt && myP) {
    let [tx, tz] = aimPt.xz;
    const dx = tx - myP[0], dz = tz - myP[1], d = Math.hypot(dx, dz), MAX = rangeOf(p);
    if (d > MAX) { tx = myP[0] + (dx / d) * MAX; tz = myP[1] + (dz / d) * MAX; }
    const r = hitOf(p) * (charge ? 1 : 0.7);
    aimRing.visible = true;
    aimRing.position.set(tx, S.y(tx, tz) + 0.04 + (S.lift || 0), tz);
    aimRing.scale.setScalar(r * (p >= 1 ? 1 + Math.sin(now * 10) * 0.05 : 1));
    aimRing.material.color.setHSL(0.56 - 0.44 * p, charge ? 0.9 : 0.2, charge ? 0.62 : 0.95);
    aimRing.material.opacity = charge ? 0.85 : 0.45;
    // 모으는 동안 내 캐릭터가 조준 쪽을 봄 + 손에 눈덩이
    const me = view.figs.get(S.myId());
    if (charge && me && d > 0.2) {
      me.yaw = Math.atan2(-dx, -dz);
      me.c.group.rotation.y = me.yaw;
    }
    if (charge && me) holdFrame(S.myId(), me, p, now, handBall);
    else { handBall.visible = false; letGo(S.myId()); }
  } else { aimRing.visible = false; handBall.visible = false; letGo(S.myId()); }
  // 줌인 + 가장자리 어둡게: 누를 때 빨리 당겨지고, 떼면 확 풀림 (사진 찍기 줌과 겹치지 않게)
  const want = charge ? 1 + ZOOM_MAX * ease(p) + (p >= 1 ? Math.sin(now * 3) * 0.006 : 0) : 1;
  const prev = zoomNow;
  zoomNow += (want - zoomNow) * (charge ? 0.12 : 0.35);
  if (Math.abs(zoomNow - 1) < 0.002 && !charge) zoomNow = 1;
  if (!photoDebug?.on && (zoomNow !== 1 || prev !== 1)) view.setZoom?.(zoomNow);
  if (vigEl) {
    const o = charge ? VIGNETTE * ease(p) : 0;
    let n = +(vigO + (o - vigO) * 0.25).toFixed(3);
    if (!charge && n < 0.005) n = 0;
    if (n !== vigO) { vigO = n; vigEl.style.opacity = String(n); vigEl.style.display = n ? '' : 'none'; } // 바뀔 때만 · 0이면 아예 숨김(겹친 판 그리기 안 함)
  }
}

let lastFrameS = 0;
function frame() {
  if (S === PLAZA_S) {
    if (!btnEl) mountButton();
    if (!pickerAdded) addGrab();
  }
  chargeFrame();
  friendsFrame(performance.now() / 1000);

  const now = performance.now() / 1000;
  if (S.shield) shieldFrame(Math.min(0.1, Math.max(0, now - (lastFrameS || now))));
  lastFrameS = now;
  // 1) 날아가는 눈덩이 갱신
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    const k = (now - b.t0) / b.dur;
    if (b.cut && k >= b.cut.k) { // 🛡️ 보호막에 막힘: 그 자리에서 부서짐 + 막 빛남
      grp?.remove(b.mesh);
      balls.splice(i, 1);
      const c = b.cut;
      shieldHit(c.i, c.x, c.y, c.z, b.p);
      spawnPuff(c.x, c.y, c.z, 10 + Math.round(22 * b.p));
      playSnowSfx('shield', b.p);
      if (b.sender === S.myId()) { achNote('miss', now, b.p); combo.n = 0; }
      continue;
    }
    if (k >= 1) {
      grp?.remove(b.mesh);
      balls.splice(i, 1);
      // 착탄 눈가루 + 맞은 캐릭터 움찔 판정 (마을 = S.owner: 던진 사람 화면만 정해서 알려 줌 → 늦은 인터넷에서도 '맞혔는데 안 맞음'이 없게)
      const figs = S.view?.figs, loud = S.loud?.(b.to.x, b.to.z) ?? 1, mineB = b.sender === S.myId();
      let hits = [];
      if (figs) {
        for (const [id, f] of everyone()) {
          if (S.owner && !mineB && !f.npc) continue; // 주민은 누가 던졌든 저마다 정함 (자리가 모두에게 같음)
          if (id === b.sender || !(f.c.group.visible || (f.me && S.meHidden?.()))) continue;
          const gp = f.c.group.position;
          if (inShield(gp.x, gp.z)) continue; // 🛡️ 보호막 안 사람은 안 맞음
          const at = S.back?.(id, now - b.t0 - b.dur) || gp; // 🏘️ 화면이 느려 늦게 본 만큼 되감아, 떨어진 바로 그때 자리로 잼
          const d = Math.hypot(at.x - b.to.x, at.z - b.to.z);
          if (d < hitOf(b.p) + (S.slack?.(id) || 0)) hits.push([id, f, d]);
        }
        if (S.owner && b.p < RING_P && hits.length > 1) hits = [hits.find((h) => h[0] === b.aim) || hits.sort((q, r) => q[2] - r[2])[0]]; // 작은 눈은 한 명만 (🚂 다닥다닥 붙은 기차)
        for (const [id, f] of hits) hitOne(id, f, b, now);
        if (S.owner && mineB && hits.some((h) => !h[1].npc)) { const ids = hits.filter((h) => !h[1].npc).sort((q, r) => (r[0] === b.aim) - (q[0] === b.aim) || q[2] - r[2]).map((h) => h[0]); S.sendHits(ids); tellHits(ids, b); } // 겨눈 사람 → 가까운 사람 차례
      }
      const hitSomeone = hits.length > 0, hitCount = hits.filter((h) => !h[1].npc).length;
      if (b.sender === S.myId() && (hitCount || !hitSomeone)) { // 주민만 맞혔으면 세지 않음
        achNote(hitSomeone ? 'hit' : 'miss', now, b.p); // 업적: 한 번 던져 여러 명 맞혀도 1번
        if (hitCount > 0 && SEASON_WINTER) {
          import('../ui/missions.js').then((m) => {
            m.reportMissionEvent('xm_snow5');
            if (hitCount >= 2) m.reportMissionEvent('xm_snow2');
            if (hitCount >= 3) m.reportMissionEvent('xm_snow3');
            if (b.p >= DOWN_P) m.reportMissionEvent('xm_snowdown');
          }).catch(() => {});
        }
      }
      if (!hitSomeone) spawnPuff(b.to.x, b.to.y + 0.08, b.to.z, 10 + Math.round(24 * b.p));
      if (!hitSomeone && b.sender === S.myId()) combo.n = 0; // 빗나가면 연속 끊김
      playSnowSfx(hitSomeone ? 'hit' : 'land', b.p, loud);
      continue;
    }
    b.mesh.position.lerpVectors(b.from, b.to, k);
    b.mesh.position.y += 4 * b.arc * k * (1 - k);
  }

  trailFrame(now);
  achFlush(performance.now());
  // 2) 눈가루 파티클 갱신
  if (puffPts) {
    let alive = 0;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      const e = now - p.t0;
      if (e >= p.dur) { puffs.splice(i, 1); continue; }
      const x = p.x + p.vx * e;
      const y = p.y + p.vy * e - 3.6 * e * e;
      const z = p.z + p.vz * e;
      puffPos[alive * 3] = x;
      puffPos[alive * 3 + 1] = y;
      puffPos[alive * 3 + 2] = z;
      alive++;
    }
    puffPts.visible = alive > 0;
    if (alive > 0) {
      for (let i = alive; i < MAX_PUFFS; i++) puffPos[i * 3 + 1] = -999;
      puffPts.geometry.attributes.position.needsUpdate = true;
    }
  }

  // 3) 맞은 사람 리액션 (view.update 뒤에 덧입힘 — 위치·판정은 그대로, 보기만)
  reactFrame(now);
  // 퍼지는 고리
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i], k = (now - r.t0) / r.dur;
    if (k >= 1) { r.mesh.visible = false; rings.splice(i, 1); continue; }
    r.mesh.scale.setScalar(0.3 + r.r * (1 - (1 - k) * (1 - k)));
    r.mesh.material.opacity = 0.75 * (1 - k);
  }

  // 4) 쿨타임 시각 표시
  if (mode) {
    const cooling = COOLDOWN_MS - (performance.now() - lastThrow) > 50;
    if (S === PLAZA_S) btnEl?.classList.toggle('cooling', cooling); else S.cool?.(cooling);
  }
}

// 흔적: 눈덩이가 지나온 길(같은 포물선 식)을 거슬러 점 TRAIL_N개, 뒤로 갈수록 작고 옅게. 땅에 닿으면 꼬리가 착지점으로 빨려 들어가며 사라짐
function trailFrame(now) {
  if (!trailPts) return;
  if (!trails.length) { if (trailPts.visible) trailPts.visible = false; return; }
  const g = trailPts.geometry, pos = g.attributes.position.array, sz = g.attributes.aSize.array, al = g.attributes.aAlpha.array;
  let n = 0;
  for (let i = trails.length - 1; i >= 0; i--) {
    const t = trails[i], len = (TRAIL.len + (TRAIL.lenFull - TRAIL.len) * t.p) / t.dur, k0 = (now - t.t0) / t.dur;
    const end = t.end ?? 1;
    if (k0 - len > end) { trails.splice(i, 1); continue; }
    const d0 = 0.23 * sizeOf(t.p); // 눈덩이 지름(ballGeo 반지름 0.115)
    for (let j = 1; j <= TRAIL_N; j++) {
      const f = j / TRAIL_N, k = k0 - len * f;
      if (k < 0.03 || k > end) continue;
      pos[n * 3] = t.from.x + (t.to.x - t.from.x) * k;
      pos[n * 3 + 1] = t.from.y + (t.to.y - t.from.y) * k + 4 * t.arc * k * (1 - k);
      pos[n * 3 + 2] = t.from.z + (t.to.z - t.from.z) * k;
      sz[n] = d0 * (1 - 0.65 * f);
      al[n] = TRAIL.alpha * (1 - f) * (1 - f * 0.3);
      n++;
    }
  }
  g.setDrawRange(0, n);
  trailPts.visible = n > 0;
  if (!n) return;
  g.attributes.position.needsUpdate = true; g.attributes.aSize.needsUpdate = true; g.attributes.aAlpha.needsUpdate = true;
  const cam = S.camera, h = S.drawH();
  trailPts.material.uniforms.uScale.value = (h / 2) / Math.tan((cam.fov * Math.PI) / 360); // 점 크기 = 월드 지름(m)
}
const _dbs = new THREE.Vector2();

function hidden() {
  if (mode) setMode(false);
  for (const id of [...holds.keys()]) letGo(id);
  friends.clear();
  trails.length = 0;
  for (const [id, r] of react) { const f = plazaApi.view?.figs?.get(id) || snowNpcs.get(id); if (f) { f.c.group.rotation.set(0, f.yaw, 0); f.c.group.scale.copy(r.s0); } if (r.glow) r.glow.visible = false; }
  react.clear();
  if (vigEl) { vigO = 0; vigEl.style.opacity = '0'; vigEl.style.display = 'none'; }
  if (zoomNow !== 1) { zoomNow = 1; if (!photoDebug?.on) S.view?.setZoom?.(1); }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && charge) { cancelCharge(); return; } // 모으던 것만 취소
  if (e.key === 'Escape' && mode) setMode(false);
});

// 무대 바꾸기: 하던 것을 모두 치우고(그림·글자 층까지) 새 무대에서 처음부터 — 그림은 다음에 쓸 때 ensureScene이 다시 만듦
function setStage(next) {
  if (mode) setMode(false);
  cancelCharge();
  for (const [id, r] of react) { const f = figOf(id); if (f) { f.c.group.rotation.set(0, f.yaw, 0); f.c.group.scale.copy(r.s0); } }
  for (const id of [...holds.keys()]) letGo(id);
  for (const L of [balls, trails, puffs, rings, glowPool]) L.length = 0;
  for (const M of [react, friends, remoteCd, shots]) M.clear();
  if (zoomNow !== 1) { zoomNow = 1; S.view?.setZoom?.(1); }
  for (const el of [vigEl, hurtEl, fxLayer]) el?.remove();
  vigEl = hurtEl = fxLayer = null; vigO = 0;
  aimPt = hover = null; combo = { n: 0, t: 0 };
  if (grp) { grp.removeFromParent(); grp.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); goldMat.dispose(); ballMat.dispose(); }
  grp = puffPts = trailPts = aimRing = handBall = null;
  S = next;
}
// 🏘️ 마을 쪽에서 쓰는 것 (village/snowFight.js)
export const snowFight = {
  enter: (stage) => setStage(stage),
  leave(stage) { if (S === stage) setStage(PLAZA_S); }, // 다른 무대로 이미 바뀌었으면 그대로
  frame, onMsg, onHits, knock, puff: (x, y, z, n) => spawnPuff(x, y, z, n), setMode, grab: GRAB, aim: aimMove, chargeState: myChargeState, cleanCharge,
  get mode() { return mode; }, get charging() { return !!charge; }, throwAt, balls, holds,
};

if (SEASON_WINTER) {
  registerAddon({
    id: 'xmas_snowball',
    order: 53, // 낚싯대 들고 다니기(fishing, 0)가 탁구채를 다시 보여도 그 뒤에 숨김
    msgKind: 'snow',
    onMsg: (m, who) => { if (S === PLAZA_S) onMsg(m, who); },
    key: SC_KEY, // 👀 '모으는 중' (번호 × 1000 + 모은 시간) — 시작·취소 때만 보냄
    state: () => (S === PLAZA_S ? myChargeState() : null),
    clean: cleanCharge,
    noRun: () => mode, // 🏃 눈싸움을 켠 동안은 못 달림 (1/1 사용자)
    walkMul: () => (charge && S === PLAZA_S ? 1 - (1 - FULL.walk) * pOf(performance.now() / 1000) : null), // 🐢 모을수록 느리게 걷기 (광장이 0.2 단위로 끊어 보냄)
    frame: () => { if (S === PLAZA_S) frame(); },
    hidden: () => { if (S === PLAZA_S) hidden(); },
  });
}

export const xmasSnowDebug = SEASON_WINTER ? {
  get mode() { return mode; },
  setMode,
  throwAt,
  get charge() { return charge && { ...charge, p: pOf(performance.now() / 1000) }; },
  pickTarget,
  get activeBalls() { return balls.length; },
  get flinching() { return [...react.keys()]; },
  get combo() { return combo.n; },
  friends, holds,
  achQ, achNote, achFlush,
  shield: shieldDebug,
} : null;

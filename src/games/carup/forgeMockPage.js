// 🏝️ '강화하시고, 출발!' 2단계 시안 (/carup-forge-mock.html) — 광장 섬 전시대 + 3박자 타격감 강화 연출
//  - 서버·SQL 없음 · 모든 결과는 rules.js로 브라우저에서 계산 · 건너뛰기 없음
//  - AMD 내장 그래픽/Iris Xe 최적화: backdrop-filter 0 · CSS saturate 0 · InstancedMesh 1회 그리기 · 결과 차 미리 조립
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CARUP_CARS, CARUP_LEVELS, MAX_LEVEL, tierOfLevel } from './levels.js';
import { buildTunedCar } from './carTuner.js';
import {
  PART_COST, PITY_MAX, TICKET_PRICES, PROTECT_MIN_LV, DENT_DROP,
  ANNOUNCE_START_LV, NOTIFY_SUCCESS_LV, NOTIFY_FAIL_MIN_LV,
  ENHANCE_TABLE, bonusPctForCar, failSummary, rollEnhance, computeTop3,
} from './rules.js';
import { createShowroomStage } from './showroomStage.js';
import { createForgeFx, getAnimPlan, applyForgeFrame } from './forgeAnim.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('ko-KR');

// ── 기본 시안 상태
const INIT_NPCS = [
  { owner: '김제빵', carId: 'drift', lv: 11, dented: false, achievedAt: 10 },
  { owner: '눈송이', carId: 'suv', lv: 9, dented: false, achievedAt: 20 },
  { owner: '민트', carId: 'light', lv: 8, dented: false, achievedAt: 30 },
];
const freshState = () => ({
  parts: 300,
  coins: 2000,
  tickets: 5,
  boughtToday: 0,
  pity: 0,
  selectedCar: 'roadster',
  useTicket: false,
  guest: false,
  spectator: false,
  time: 'dusk',
  force: null, // null | 'ok' | 'mild_fail' | 'dent_fail'
  cars: Object.fromEntries(
    CARUP_CARS.map((c) => [
      c.id,
      c.id === 'roadster'
        ? { lv: 7, dented: false, achievedAt: 50 }
        : c.id === 'time'
        ? { lv: 5, dented: false, achievedAt: 60 }
        : { lv: 1, dented: false, achievedAt: 100 },
    ]),
  ),
  seq: 100,
  logs: [],
});

let st = freshState();
let animating = null; // { plan, t, carId, isNpc, toastDone }
let toastTimer = 0;

// ── URL 파라미터
const q = new URLSearchParams(location.search);
if (q.get('shot') === '1') document.body.classList.add('shot');
if (['day', 'dusk', 'night'].includes(q.get('time'))) st.time = q.get('time');

// ── Three.js 렌더러 · 장면 · 카메라 (내장 그래픽 최적화)
const canvas = $('cv');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: q.get('shot') === '1',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.2, 260);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 5;
controls.maxDistance = 42;

const stage = createShowroomStage(scene, renderer);
const fx = createForgeFx(scene, stage.padCenter);
stage.applyTime(st.time);

const CAMS = {
  owner: { pos: [-2.4, 6.0, 17.6], target: [2.5, 1.35, -1.0] },
  spectator: { pos: [-10.8, 5.2, 16.2], target: [0, 1.35, -1.6] },
  wide: { pos: [-1.2, 8.6, 20.5], target: [0, 1.1, -1.8] },
};
let curCamPreset = CAMS.owner;

function applyCameraPreset(name, instant = false) {
  curCamPreset = CAMS[name] || CAMS.owner;
  camera.position.set(...curCamPreset.pos);
  controls.target.set(...curCamPreset.target);
  controls.update();
  if (instant) renderer.render(scene, camera);
}
applyCameraPreset('owner', false);

// ── 중앙 자동차 & 결과 차 미리 조립 캐시 (교체 시 1프레임 멈칫 제거)
let centerCar = null;
let centerCarKey = '';
let pendingCar = null; // { key, obj }
let prevCar = null;    // { key, obj }

function disposeCache(entry) {
  if (!entry) return;
  entry.obj.root.removeFromParent();
  entry.obj.dispose();
}
function clearCarCaches() {
  disposeCache(pendingCar); pendingCar = null;
  disposeCache(prevCar); prevCar = null;
}

function mountCenterCar(carId, lv, dented) {
  const key = `${carId}:${lv}:${dented ? 1 : 0}`;
  if (key === centerCarKey && centerCar) {
    centerCar.root.visible = true;
    return;
  }
  const oldEntry = centerCar ? { key: centerCarKey, obj: centerCar } : null;
  if (oldEntry) oldEntry.obj.root.visible = false;

  if (pendingCar && pendingCar.key === key) {
    centerCar = pendingCar.obj;
    pendingCar = null;
  } else if (prevCar && prevCar.key === key) {
    centerCar = prevCar.obj;
    prevCar = null;
  } else {
    centerCar = buildTunedCar(carId, { level: lv, dented });
    centerCar.root.position.set(stage.padCenter.x, stage.padCenter.y, stage.padCenter.z);
    centerCar.root.rotation.y = Math.PI - 0.34;
    scene.add(centerCar.root);
  }
  centerCar.root.visible = true;
  centerCar.root.scale.set(1, 1, 1);
  centerCarKey = key;

  if (oldEntry) {
    if (animating) {
      if (!pendingCar) pendingCar = oldEntry;
      else if (!prevCar) prevCar = oldEntry;
      else disposeCache(oldEntry);
    } else {
      disposeCache(oldEntry);
    }
  }
}

function refreshTop3() {
  const playerCars = CARUP_CARS.map((c) => ({
    owner: '나',
    carId: c.id,
    lv: st.cars[c.id].lv,
    dented: st.cars[c.id].dented,
    achievedAt: st.cars[c.id].achievedAt,
  }));
  stage.setTop3(computeTop3(playerCars, INIT_NPCS));
}

function refreshCenterIdle() {
  const cs = st.cars[st.selectedCar];
  mountCenterCar(st.selectedCar, cs.lv, cs.dented);
  if (centerCar) {
    centerCar.root.position.set(stage.padCenter.x, stage.padCenter.y, stage.padCenter.z);
    centerCar.root.rotation.set(0, Math.PI - 0.34, 0);
    centerCar.root.scale.set(1, 1, 1);
  }
}

refreshTop3();
refreshCenterIdle();

// ── 오버레이 DOM 캐시
const elVignette = $('stage-vignette');
const elDesat = $('desat-veil');
const elFlash = $('white-flash');
const elStrip = $('hud-strip');
const elRoulette = $('roulette-bar');
const elRCells = $('r-cells');
const elRCap = $('r-cap');
const elImpact = $('impact-tag');
const elImpTitle = $('imp-title');
const elImpSub = $('imp-sub');

let lastRouletteKey = '';
let rCellNodes = [];
let lastImpactKey = '';

function resetOverlays() {
  elVignette.style.opacity = '0';
  elDesat.style.opacity = '0';
  elFlash.style.opacity = '0';
  elStrip.hidden = true;
  elRoulette.hidden = true;
  elImpact.hidden = true;
  elImpact.classList.remove('pop');
  lastRouletteKey = '';
  rCellNodes = [];
  lastImpactKey = '';
}

// ── 상단 광장 알림 토스트
function showToast(text, kind = 'warn', durMs = 4500) {
  const el = $('plaza-toast');
  el.textContent = text;
  el.className = kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  if (durMs > 0) toastTimer = setTimeout(() => { el.hidden = true; }, durMs);
}

function addLog(text, cls = '') {
  st.logs.unshift({ text, cls });
  if (st.logs.length > 5) st.logs.pop();
}

// ── UI 렌더링
const SHORT_NAME = { roadster: '로드스터', suv: 'SUV', light: '해치백', drift: '드리프트', time: '타임' };
function renderTimeBar() {
  const bar = $('time-bar');
  bar.innerHTML = '';
  for (const [id, lbl] of [['day', '☀️ 낮'], ['dusk', '🌇 저녁'], ['night', '🌙 밤']]) {
    const b = document.createElement('button');
    b.textContent = lbl;
    b.className = st.time === id ? 'on' : '';
    b.onclick = () => { st.time = id; stage.applyTime(id); renderTimeBar(); };
    bar.append(b);
  }
}

function renderDevControls() {
  const lvs = $('dev-lvs'); lvs.innerHTML = '';
  const curLv = st.cars[st.selectedCar].lv;
  for (let i = 1; i <= MAX_LEVEL; i++) {
    const b = document.createElement('button');
    b.textContent = `${i}`;
    if (curLv === i) b.className = 'on';
    b.disabled = Boolean(animating);
    b.onclick = () => {
      st.cars[st.selectedCar].lv = i;
      st.cars[st.selectedCar].achievedAt = ++st.seq;
      refreshTop3(); refreshCenterIdle(); renderUI();
    };
    lvs.append(b);
  }
  const fBar = $('dev-force'); fBar.innerHTML = '';
  for (const [id, lbl] of [[null, '확률대로'], ['ok', '성공'], ['mild_fail', '약한 실패'], ['dent_fail', '찌그러짐 하락']]) {
    const b = document.createElement('button');
    b.textContent = lbl;
    if (st.force === id) b.className = 'on';
    b.onclick = () => { st.force = id; renderDevControls(); };
    fBar.append(b);
  }
  $('dev-dent').classList.toggle('on', st.cars[st.selectedCar].dented);
  $('dev-guest').classList.toggle('on', st.guest);
}

function renderUI() {
  $('res-parts').textContent = fmt(st.parts);
  $('res-coins').textContent = fmt(st.coins);
  $('res-tickets').textContent = fmt(st.tickets);
  $('btn-spectator').classList.toggle('on', st.spectator);
  $('panel').classList.toggle('animating', Boolean(animating));
  renderTimeBar();
  renderDevControls();

  // 차 5종 탭
  const tabs = $('car-tabs'); tabs.innerHTML = '';
  for (const c of CARUP_CARS) {
    const cs = st.cars[c.id];
    const t = tierOfLevel(cs.lv);
    const b = document.createElement('button');
    b.className = `car-tab${st.selectedCar === c.id ? ' on' : ''}${cs.dented ? ' dent' : ''}`;
    b.disabled = Boolean(animating);
    b.innerHTML = `<span>${SHORT_NAME[c.id]}</span><span class="lv" style="color:${cs.dented ? '#fca5a5' : t.color}">${cs.lv}강${cs.dented ? '💥' : ''}</span>`;
    b.onclick = () => {
      st.selectedCar = c.id;
      if (st.cars[c.id].lv < PROTECT_MIN_LV) st.useTicket = false;
      refreshCenterIdle();
      renderUI();
    };
    tabs.append(b);
  }

  const cs = st.cars[st.selectedCar];
  const curMeta = CARUP_LEVELS[cs.lv];
  const curTier = tierOfLevel(cs.lv);
  const bonus = bonusPctForCar(cs.lv, cs.dented);
  const nextLv = cs.lv < MAX_LEVEL ? cs.lv + 1 : null;
  const nextMeta = nextLv ? CARUP_LEVELS[nextLv] : null;

  $('status-card').innerHTML = `
    <div class="cur-line">
      <div style="display:flex;align-items:center;gap:6px">
        <span class="badge" style="background:${curTier.color}">${curTier.name}</span>
        <b style="font-size:15px">${cs.lv}강 · ${curMeta.label}</b>
      </div>
      <span class="bonus${cs.dented ? ' zero' : ''}">09시 +${bonus}%</span>
    </div>
    ${nextMeta ? `<div class="unlock-line">다음 <b>${nextLv}강</b>: ${nextMeta.label} <span style="opacity:.7">(${nextMeta.desc})</span></div>` : `<div class="unlock-line">👑 최고 단계(13강)에 도달했어요!</div>`}
    ${cs.dented ? `<div class="dent-warn">💥 찌그러진 상태! 다음 강화에 성공하면 복구돼요.</div>` : ''}
  `;

  if (nextLv) {
    const row = ENHANCE_TABLE[cs.lv];
    const okPct = Math.round(row.rate * 100);
    const failPct = 100 - okPct;
    const fSum = failSummary(cs.lv);
    const canProt = cs.lv >= PROTECT_MIN_LV && st.tickets > 0;
    const activeProt = canProt && st.useTicket;
    $('prob-card').innerHTML = `
      <div class="prob-grid">
        <div class="prob-box ok"><div class="k">성공</div><div class="v">${okPct}%</div></div>
        <div class="prob-box fail"><div class="k">실패</div><div class="v">${failPct}%</div></div>
      </div>
      <div class="prob-sub">${
        failPct === 0
          ? '1→2강은 무조건 성공해요! (보호권 카운트 +1)'
          : activeProt
          ? `🛡️ <b>보호권 사용 중</b>: 실패해도 ${cs.lv}강 그대로 유지!`
          : `실패 시 <b>${fSum.minLv}~${fSum.maxLv}강</b>으로 하락${fSum.dentChancePct > 0 ? ` · <span style="color:#fca5a5">💥 찌그러짐 위험 ${fSum.dentChancePct}%</span>` : ''}`
      }</div>
    `;
  } else {
    $('prob-card').innerHTML = `<div class="prob-sub" style="text-align:center">더 이상 강화할 단계가 없어요. 다른 차를 골라 보세요!</div>`;
  }

  // 보호권 토글 & 코인 구매 & 공용 5칸
  const canUseTkt = Boolean(nextLv && cs.lv >= PROTECT_MIN_LV && st.tickets > 0 && !st.guest && !animating);
  const protBtn = $('btn-protect');
  protBtn.disabled = !canUseTkt;
  protBtn.classList.toggle('on', canUseTkt && st.useTicket);
  protBtn.textContent = cs.lv < PROTECT_MIN_LV
    ? `🎟️ 보호권 (5강~)`
    : (canUseTkt && st.useTicket ? '🛡️ 보호권 사용 ON' : `🎟️ 보호권 쓰기 (${st.tickets})`);

  const buyBtn = $('btn-buy');
  const nextPrice = TICKET_PRICES[st.boughtToday];
  buyBtn.disabled = st.guest || Boolean(animating) || nextPrice == null || st.coins < nextPrice;
  buyBtn.textContent = nextPrice == null
    ? '오늘 구매 끝 (3/3)'
    : `🪙 사기 (${nextPrice} · ${st.boughtToday}/3)`;

  $('pity-text').textContent = `보호권 없이 ${st.pity}/${PITY_MAX} (공용)`;
  const pips = $('pity-pips'); pips.innerHTML = '';
  for (let i = 0; i < PITY_MAX; i++) {
    const d = document.createElement('div');
    d.className = `pip${i < st.pity ? ' on' : ''}`;
    pips.append(d);
  }

  // 강화하기 버튼 (연출 중 비활성화로 연타 방지)
  const goBtn = $('btn-go');
  const estPlan = nextLv ? getAnimPlan(cs.lv, { ok: true, toLv: nextLv }) : null;
  const estSec = estPlan ? estPlan.totalDur.toFixed(1) : '0';
  const noParts = nextLv && st.parts < PART_COST;
  goBtn.disabled = Boolean(animating) || st.guest || !nextLv || noParts;
  goBtn.innerHTML = animating
    ? `강화 중…`
    : !nextLv
    ? `최고 단계 달성`
    : noParts
    ? `부품이 모자라요 (⚙️ ${PART_COST} 필요)`
    : `🔧 강화하기 (⚙️ ${PART_COST})<small>${cs.lv}→${nextLv}강 · 약 ${estSec}초 · 건너뛰기 없음</small>`;
  $('guest-note').hidden = !st.guest;

  const logEl = $('log');
  logEl.innerHTML = st.logs.length
    ? st.logs.map((l) => `<div class="row"><span>${l.text}</span><span class="${l.cls}">●</span></div>`).join('')
    : `<div style="opacity:.6">아직 기록이 없어요.</div>`;
}

// ── 연출 HUD 갱신 (짧은 인디케이터 + DOM 재사용 룰렛)
function renderAnimHud(plan, frame) {
  if (!frame || !frame.hud.active) {
    resetOverlays();
    return;
  }
  const h = frame.hud;
  elVignette.style.opacity = String(frame.dimAmt.toFixed(3));
  elDesat.style.opacity = String(frame.desatAmt.toFixed(3));
  elFlash.style.opacity = String(Math.min(0.85, frame.flashAmt * 0.85).toFixed(3));

  // 하단 1줄 진행 스트립
  elStrip.hidden = false;
  const tier = tierOfLevel(h.targetLv);
  $('hud-badge').textContent = `${h.fromLv}→${h.targetLv}강`;
  $('hud-badge').style.background = tier.color;
  const fill = $('hud-fill');
  fill.style.width = `${Math.round(h.progress * 100)}%`;
  fill.style.background = tier.color;
  $('hud-shield').hidden = !h.shieldOn;
  $('hud-shield').textContent = h.shieldState === 'block' ? '🛡️ 방어' : '🛡️ 보호';
  $('hud-clock').textContent = `${Math.min(plan.totalDur, animating.t).toFixed(1)} / ${plan.totalDur.toFixed(1)}s`;

  // 짧은 숫자 하락 룰렛 (노드 1회 생성 후 classList만 토글)
  if (h.roulette) {
    elRoulette.hidden = false;
    const { minLv, maxLv, dentThresholdLv, curLvFloat } = h.roulette;
    const rKey = `${minLv}:${maxLv}:${dentThresholdLv}`;
    if (rKey !== lastRouletteKey) {
      lastRouletteKey = rKey;
      elRCells.innerHTML = '';
      rCellNodes = [];
      for (let lv = minLv; lv <= maxLv; lv++) {
        const div = document.createElement('div');
        div.className = `r-cell${lv <= dentThresholdLv ? ' dent' : ''}`;
        div.textContent = `${lv}`;
        elRCells.append(div);
        rCellNodes.push({ lv, el: div });
      }
      if (dentThresholdLv >= minLv) {
        elRCap.textContent = `💥 ${minLv}~${dentThresholdLv}강`;
        elRCap.hidden = false;
      } else {
        elRCap.hidden = true;
      }
    }
    const hi = Math.round(curLvFloat);
    for (const item of rCellNodes) item.el.classList.toggle('hit', item.lv === hi);
  } else {
    elRoulette.hidden = true;
  }

  // 짧은 결과 인디케이터 (+1 강화! / 🛡️ 방어! / 실패 / 💥 찌그러짐)
  if (h.impact) {
    const iKey = `${h.impact.kind}:${h.impact.text}:${h.impact.sub}`;
    elImpact.hidden = false;
    elImpact.className = h.impact.kind;
    if (iKey !== lastImpactKey) {
      lastImpactKey = iKey;
      elImpTitle.textContent = h.impact.text;
      elImpSub.textContent = h.impact.sub || '';
      elImpSub.hidden = !h.impact.sub;
      void elImpact.offsetWidth;
      elImpact.classList.add('pop');
    }
  } else {
    elImpact.hidden = true;
    lastImpactKey = '';
  }
}

// ── 강화 실행 (건너뛰기 없음)
function startEnhance({ carId = st.selectedCar, isNpc = false, forceLv = null, forceRes = null, useTicket = null } = {}) {
  if (animating) return;
  const cs = isNpc ? { lv: forceLv ?? 11, dented: false } : st.cars[carId];
  if (cs.lv >= MAX_LEVEL) return;

  const actualUseTicket = isNpc
    ? false
    : Boolean((useTicket ?? st.useTicket) && cs.lv >= PROTECT_MIN_LV && st.tickets > 0);

  if (!isNpc) {
    if (st.guest || st.parts < PART_COST) return;
    st.parts -= PART_COST;
    if (actualUseTicket) st.tickets -= 1;
  }

  const res = rollEnhance({
    lv: cs.lv,
    dented: cs.dented,
    useTicket: actualUseTicket,
    force: isNpc ? (forceRes ?? 'ok') : (forceRes ?? st.force),
  });
  const plan = getAnimPlan(cs.lv, res);

  // 11강 이상 도전 예고 (광장 위 한 줄 알림)
  if (plan.targetLv >= ANNOUNCE_START_LV) {
    const who = isNpc ? '김제빵' : '나';
    showToast(`📣 ${who} · ${SHORT_NAME[carId]} ${plan.fromLv}→${plan.targetLv}강 도전`, 'warn', 6500);
  }

  // 시작 차 고정 + 결과 차 미리 조립 (흰 플래시 교체 순간 멈칫 0)
  clearCarCaches();
  mountCenterCar(carId, cs.lv, cs.dented);
  const resKey = `${carId}:${res.toLv}:${res.dented ? 1 : 0}`;
  if (resKey !== centerCarKey) {
    const obj = buildTunedCar(carId, { level: res.toLv, dented: res.dented });
    obj.root.visible = false;
    obj.root.position.set(stage.padCenter.x, stage.padCenter.y, stage.padCenter.z);
    obj.root.rotation.y = Math.PI - 0.34;
    scene.add(obj.root);
    pendingCar = { key: resKey, obj };
  }

  controls.enabled = false;
  resetOverlays();
  animating = { plan, t: 0, carId, isNpc, toastDone: false };
  renderUI();
}

function finalizeAnimation(anim) {
  const { plan, carId, isNpc } = anim;
  const r = plan.res;
  if (!isNpc) {
    const cs = st.cars[carId];
    cs.lv = r.toLv;
    cs.dented = r.dented;
    if (r.ok) cs.achievedAt = ++st.seq;
    // 보호권 없이 5번 누를 때마다 공용 보호권 +1 (1→2 포함)
    if (!r.usedProtection) {
      st.pity += 1;
      if (st.pity >= PITY_MAX) {
        st.pity = 0;
        st.tickets += 1;
        addLog('🎟️ 5회 보너스 · 보호권 +1', 'prot');
      }
    }
    if (st.tickets <= 0 || cs.lv < PROTECT_MIN_LV) st.useTicket = false;
    const tag = `${SHORT_NAME[carId]} ${r.fromLv}→${r.toLv}강`;
    if (r.ok) addLog(`+1 강화! ${tag}${r.recovered ? ' (복구)' : ''}`, 'ok');
    else if (r.protected) addLog(`방어! ${SHORT_NAME[carId]} ${r.fromLv}강 유지`, 'prot');
    else addLog(`실패 ${tag}${r.becameDented ? ' 💥' : ''}`, 'bad');
    refreshTop3();
  }
  animating = null;
  controls.enabled = true;
  fx.reset();
  stage.applyStageMood(0, 0, null);
  clearCarCaches();
  applyCameraPreset(st.spectator ? 'spectator' : 'owner', false);
  refreshCenterIdle();
  resetOverlays();
  renderUI();
}

function maybeTriggerResultToast(anim) {
  if (anim.toastDone) return;
  const { plan, t, carId, isNpc } = anim;
  const r = plan.res;
  const who = isNpc ? '김제빵' : '나';
  if (r.ok && t >= plan.revealStart && r.toLv >= NOTIFY_SUCCESS_LV) {
    anim.toastDone = true;
    showToast(`🎉 ${who} · ${SHORT_NAME[carId]} ${r.toLv}강 성공!`, 'good', 4500);
  } else if (!r.ok && !r.protected && r.fromLv >= NOTIFY_FAIL_MIN_LV && r.drop >= DENT_DROP && t >= plan.dropLandAt) {
    anim.toastDone = true;
    showToast(`💥 ${who} · ${SHORT_NAME[carId]} ${r.fromLv}→${r.toLv}강 찌그러짐`, 'bad', 4500);
  }
}

// ── UI 이벤트 연결
$('btn-dev').onclick = () => {
  const b = $('dev-box');
  b.hidden = !b.hidden;
  $('btn-dev').classList.toggle('on', !b.hidden);
};
$('btn-spectator').onclick = () => {
  st.spectator = !st.spectator;
  if (!animating) applyCameraPreset(st.spectator ? 'spectator' : 'owner', false);
  renderUI();
};
$('btn-choice').onclick = () => { $('choice-bg').hidden = false; };
$('ch-close').onclick = () => { $('choice-bg').hidden = true; };
$('ch-enhance').onclick = () => { $('choice-bg').hidden = true; };
$('ch-village').onclick = () => {
  $('choice-bg').hidden = true;
  showToast('🚗 진짜 게임에서는 여기서 겨울 마을로 출발해요!', 'warn', 3200);
};
$('btn-protect').onclick = () => {
  if (st.cars[st.selectedCar].lv < PROTECT_MIN_LV || st.tickets <= 0) return;
  st.useTicket = !st.useTicket;
  renderUI();
};
$('btn-buy').onclick = () => {
  const price = TICKET_PRICES[st.boughtToday];
  if (price == null || st.coins < price || st.guest) return;
  st.coins -= price;
  st.tickets += 1;
  st.boughtToday += 1;
  addLog(`🪙 보호권 구매 (${price}코인)`, 'prot');
  renderUI();
};
$('btn-go').onclick = () => startEnhance();

$('dev-dent').onclick = () => {
  if (animating) return;
  st.cars[st.selectedCar].dented = !st.cars[st.selectedCar].dented;
  refreshTop3(); refreshCenterIdle(); renderUI();
};
$('dev-guest').onclick = () => { st.guest = !st.guest; renderUI(); };
$('dev-npc').onclick = () => startEnhance({ carId: 'drift', isNpc: true, forceLv: 11, forceRes: 'ok' });
$('dev-parts').onclick = () => { st.parts += 300; renderUI(); };
$('dev-coins').onclick = () => { st.coins += 2000; renderUI(); };
$('dev-tkt').onclick = () => { st.tickets += 5; renderUI(); };
$('dev-reset').onclick = () => {
  if (animating) return;
  st = freshState();
  stage.applyTime(st.time);
  refreshTop3(); refreshCenterIdle(); renderUI();
  showToast('초기화 완료', 'warn', 2000);
};

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
renderer.setSize(innerWidth, innerHeight);

renderUI();

// ── 프레임 루프 (매 프레임 applyForgeFrame 1회만 호출)
let tNow = 0;
let last = performance.now();
function applyFrameAt(anim, dt) {
  const baseCam = st.spectator ? CAMS.spectator : CAMS.owner;
  const frame = applyForgeFrame({
    fx, carObj: centerCar, padCenter: stage.padCenter,
    camera, baseCam, spectatorView: st.spectator,
    plan: anim.plan, t: anim.t,
  });
  mountCenterCar(anim.carId, frame.swapLv, frame.swapDented);
  if (centerCar) {
    const tf = frame.carTransform;
    centerCar.root.position.set(tf.x, tf.y, tf.z);
    centerCar.root.rotation.set(tf.rx, tf.ry, tf.rz);
    centerCar.root.scale.set(tf.sx, tf.sy, tf.sz);
    centerCar.update(dt, tNow, {
      drive: frame.drive, boost: frame.boost, doors: false, night: stage.getNight(),
    });
  }
  stage.applyStageMood(frame.dimAmt, frame.desatAmt, frame.rimHex);
  stage.updateCrowd(dt, tNow, frame.crowdMood, frame.crowdCount);
  renderAnimHud(anim.plan, frame);
  maybeTriggerResultToast(anim);
  return frame;
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  tNow += dt;

  if (animating) {
    animating.t += dt;
    const frame = applyFrameAt(animating, dt);
    if (frame.done) finalizeAnimation(animating);
  } else {
    if (centerCar) {
      centerCar.update(dt, tNow, { drive: false, boost: false, doors: false, night: stage.getNight() });
    }
    stage.updateCrowd(dt, tNow, 'idle', 0);
    controls.update();
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

// Playwright / 디버그 훅
window.__carupForge = {
  setView(name) {
    st.spectator = name === 'spectator';
    applyCameraPreset(name, true);
    renderUI();
  },
  setTime(tKey) {
    st.time = tKey;
    stage.applyTime(tKey);
    renderUI();
    renderer.render(scene, camera);
  },
  setCar(carId) {
    st.selectedCar = carId;
    refreshCenterIdle();
    renderUI();
    renderer.render(scene, camera);
  },
  setCarState(carId, patch) {
    Object.assign(st.cars[carId], patch);
    refreshTop3();
    refreshCenterIdle();
    renderUI();
    renderer.render(scene, camera);
  },
  startDemo({ carId = st.selectedCar, fromLv = st.cars[carId].lv, forceRes = 'ok', useTicket = false, isNpc = false } = {}) {
    if (animating) finalizeAnimation(animating);
    clearTimeout(toastTimer);
    $('plaza-toast').hidden = true;
    if (!isNpc) {
      st.selectedCar = carId;
      st.cars[carId].lv = fromLv;
      st.cars[carId].dented = false;
      st.useTicket = useTicket;
      if (useTicket && st.tickets < 1) st.tickets = 1;
      refreshTop3();
    }
    startEnhance({ carId, isNpc, forceLv: fromLv, forceRes, useTicket });
  },
  seek(sec) {
    if (!animating) return;
    animating.t = Math.max(0, Math.min(animating.plan.totalDur - 0.02, sec));
    for (let i = 0; i < 16; i++) {
      tNow += 0.08;
      applyFrameAt(animating, 0.08);
    }
    renderer.render(scene, camera);
  },
  openChoice(open = true) {
    $('choice-bg').hidden = !open;
  },
  setShot(on) {
    document.body.classList.toggle('shot', Boolean(on));
    renderer.render(scene, camera);
  },
  getState: () => ({ ...st, animating: animating ? { t: animating.t, plan: animating.plan } : null }),
};

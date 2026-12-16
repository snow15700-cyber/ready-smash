// 🎣 전설 스매시 '고양이 토스 !' 컷신 (선착장 고양이 + 아기 고등어 떼 모티브). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_F (D = 3.2초, 공 출발 = D, audio.js fishing 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 스냅 줌(반짝 기대 눈빛 + 오른쪽 위 빨강·하양 낚시 찌 톡톡)
//   → 0.48 파스텔 선착장 & 바다 무대(/smash-bg/fishing.webp): 플레이어 앞쪽 열린 공간에 선착장 치즈 고양이(makeCat) + 아기 고등어 3마리(makeModel) 대기
//   → 0.85 · 1.15 · 1.45 아기 고등어 3마리가 박자에 맞춰 '톡! 톡! 톡!' 폴짝 튀어 오르며 공을 릴레이 토스! · 필살기 띠 '🎣 고양이 토스 !'
//   → 1.78 치즈 고양이가 폴짝 뛰어오르며 앞발로 '🐱 냥!!' 하이 토스 → 공이 스매시 자리로 높게 뿅!
//   → 2.18 '💦 팡!!' 시원한 물보라 스매시 (청량 아쿠아 임팩트 + 물보라 고리·별)
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 고양이·고등어·소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/fishing.webp) 우선
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';
import { makeCat } from './games/cats/models.js';
import { makeModel } from './games/fishing/models.js';

export const WT_F = { zoom: 0.15, stage: 0.48, toss1: 0.85, toss2: 1.15, toss3: 1.45, cat: 1.78, hit: 2.18 };
const BUBBLES = 60;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

export function createFishingCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥: 반짝이는 에메랄드 바다 물결 원판
  const floorTex = canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(62,202,235,0.92)');
    gr.addColorStop(0.55, 'rgba(34,158,210,0.82)');
    gr.addColorStop(0.86, 'rgba(20,115,175,0.38)');
    gr.addColorStop(1, 'rgba(20,115,175,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(235,252,255,0.45)'; g.lineWidth = 4;
    for (let r = 55; r < 235; r += 44) {
      g.beginPath(); g.arc(m, m, r, 0.2, Math.PI * 1.45); g.stroke();
    }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.0, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  // 🐱 실제 선착장 치즈 고양이 (src/games/cats/models.js)
  const cat = makeCat('cheese');
  grp.add(cat);

  // 🐟 실제 아기 고등어 3마리 (src/games/fishing/models.js)
  const fishes = [0, 1, 2].map(() => {
    const m = makeModel('mackerel');
    grp.add(m);
    return m;
  });

  // 3D 물보라·기포 알갱이 (점 하나 = 그리기 1번)
  const bubPos = new Float32Array(BUBBLES * 3);
  const bubGeo = new THREE.BufferGeometry();
  bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
  const bubPts = new THREE.Points(bubGeo, new THREE.PointsMaterial({ map: fxTex('glow'), color: '#d8fbff', size: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.78 }));
  bubPts.frustumCulled = false;
  grp.add(bubPts);
  const bubs = [];
  for (let i = 0; i < BUBBLES; i++) bubs.push({ x: rnd(-3.0, 3.0), y: rnd(0.05, 2.2), z: rnd(-2.4, 2.4), vy: rnd(0.28, 0.72), ph: rnd(0, 6.28) });

  // 공 아쿠아 반짝 오라
  const aquaCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#5ce8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(aquaCore);

  // 스냅 줌 동안 반짝이는 기대 눈빛
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#fff2e2'; g.fillRect(0, 0, 512, 512);
    for (const bx of [118, 394]) {
      const bl = g.createRadialGradient(bx, 295, 4, bx, 295, 44);
      bl.addColorStop(0, 'rgba(255,140,150,0.62)'); bl.addColorStop(1, 'rgba(255,140,150,0)');
      g.fillStyle = bl; g.fillRect(bx - 48, 245, 96, 96);
    }
    g.translate(0, 46);
    for (const x of [162, 350]) {
      g.fillStyle = '#1b3554';
      g.beginPath(); g.ellipse(x, 210, 34, 42, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x - 10, 194, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7ef2ff';
      g.beginPath(); g.arc(x + 12, 224, 8, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#254263'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath();
    g.arc(240, 266, 16, 0.15 * Math.PI, 0.9 * Math.PI);
    g.arc(272, 266, 16, 0.1 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/fishing.webp) 우선 로드 ──
  let bgTex = null;
  let extTried = false;
  function tryLoadExtBg() {
    if (extTried || typeof Image === 'undefined') return;
    extTried = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      bgTex = tex;
      onTex?.(tex);
    };
    img.src = '/smash-bg/fishing.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#58b8ff'); sky.addColorStop(0.55, '#aee8ff'); sky.addColorStop(0.62, '#2bb8d6'); sky.addColorStop(1, '#1a7fb0');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#42b8e0');

  // ── 화면 위 2D: 오션 영화 띠 · 낚시 찌 아이콘 · 필살기 띠 '🎣 고양이 토스 !' (하단) · '🐱 냥!!' 팝업 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-fishing';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:8.5vh;background:#0d2a42;transform-origin:top;box-shadow:0 2px 18px rgba(6,24,44,.55)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:8.5vh;background:#0d2a42;transform-origin:bottom;box-shadow:0 -2px 18px rgba(6,24,44,.55)"></div>
      </div>
      <!-- 오른쪽 위 귀여운 빨강·하양 낚시 찌 (스냅 줌 동안 톡톡!) -->
      <svg class="bobber" viewBox="0 0 100 100" style="position:absolute;right:7vw;top:12vh;width:14vh;height:14vh;opacity:0;filter:drop-shadow(0 6px 14px rgba(8,40,70,.45))">
        <line x1="50" y1="8" x2="50" y2="24" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
        <circle cx="50" cy="54" r="28" fill="#ffffff" stroke="#103452" stroke-width="4.5"/>
        <path d="M22 54 A28 28 0 0 1 78 54 Z" fill="#ff4842" stroke="#103452" stroke-width="4.5"/>
        <ellipse cx="40" cy="40" rx="7" ry="4" transform="rotate(-25 40 40)" fill="rgba(255,255,255,.78)"/>
        <path d="M16 74 Q33 66 50 74 T84 74" fill="none" stroke="#8ff2ff" stroke-width="5" stroke-linecap="round"/>
      </svg>
      <!-- 사선 필살기 띠: 화면 아래쪽(72%)에 배치해 중앙 고양이·고등어를 가리지 않음 -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:72%;height:15vh;transform:rotate(-3.5deg);display:flex;align-items:center;justify-content:center;gap:2vh;background:linear-gradient(90deg,transparent 4%,#0a3052 15%,#1687c9 42%,#38d2e8 56%,#0a3052 85%,transparent 96%);border-top:.5vh solid #e6fbff;border-bottom:.4vh solid #ffe37a;box-shadow:0 12px 36px rgba(6,34,64,.55);opacity:0">
        <div style="width:7vh;height:7vh;border-radius:50%;border:.4vh solid #ffffff;background:radial-gradient(circle,#fff6d6 20%,#ffae42 95%);display:flex;align-items:center;justify-content:center;font-size:4.1vh;box-shadow:0 0 20px rgba(120,235,255,.95);flex-shrink:0">🐱</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(6.4vh,9vw);color:#ffffff;letter-spacing:.08em;line-height:1;text-shadow:0 .45vh 0 #0a3458,0 0 2vh rgba(120,235,255,.95);white-space:nowrap">고양이 토스 !</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.4vh,3.6vw);color:#dffaff;margin-top:.35vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(6,28,54,.85)"></div>
        </div>
      </div>
      <!-- '🐱 냥!!' / '💦 월척!!' 팝업 -->
      <div class="sfx" style="position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(0.5);opacity:0;padding:.9vh 3.2vh;border-radius:999px;background:linear-gradient(135deg,#fffef8,#a6f4ff);border:.5vh solid #104068;box-shadow:0 8px 26px rgba(8,42,78,.48),0 0 32px rgba(90,230,255,.88)">
        <span class="sfxt" style="font-size:min(5.4vh,8vw);color:#104068;text-shadow:0 2px 0 #ffffff;white-space:nowrap">🐱 냥!!</span>
      </div>
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 22vh rgba(50,205,245,.58);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#e8fcff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.bobber = ui.querySelector('.bobber');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.sfx = ui.querySelector('.sfx');
    ui.sfxt = ui.querySelector('.sfxt');
    ui.vig = ui.querySelector('.vig');
    ui.flash = ui.querySelector('.flash');
    return ui;
  }

  function eyesOn(c, on) {
    const at = c?.char?.faceAt;
    if (on && at && eyes.parent !== at) at.add(eyes);
    else if (!on && eyes.parent) eyes.parent.remove(eyes);
  }
  function resetCanvas(c) {
    const cv = getCanvas?.();
    if (cv && (c?.shifted || c?.filtered)) {
      cv.style.transform = '';
      cv.style.filter = '';
      c.shifted = false;
      c.filtered = false;
    }
  }
  function hide(c) {
    grp.visible = false;
    eyesOn(c, false);
    camera.up.set(0, 1, 0);
    if (ui) ui.style.display = 'none';
    resetCanvas(c);
    if (c?.char) c.char.group.visible = c.charVis ?? true;
    if (c?.ballRef) {
      c.ballRef.position.set(c.p[0], c.p[1], c.p[2]);
      c.ballRef.scale.setScalar(1);
      c.ballRef.visible = true;
    }
  }

  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);
  // 낚시 무대 기준점: 플레이어 앞쪽 열린 바다(+f 1.1m) → 플레이어와 겹치지 않음!
  const pierPos = (c) => {
    const ch = c.char.group.position;
    return [ch.x - c.sx * 0.22, 0.0, ch.z + c.f * 1.12];
  };
  // 아기 고등어 3마리 & 고양이 자리 (좌→중→우→고양이 순서로 릴레이! 플레이어 옆 앞쪽에서 둘 다 한 화면에!)
  const relayPts = (c) => {
    const [cx, , cz] = pierPos(c);
    const { sx, f } = c;
    return [
      [cx - sx * 0.92, 0.52, cz + f * 0.22], // 고등어 1
      [cx - sx * 0.34, 0.62, cz + f * 0.1],  // 고등어 2
      [cx + sx * 0.22, 0.72, cz - f * 0.02], // 고등어 3
      [cx + sx * 0.68, 0.48, cz - f * 0.28], // 치즈 고양이 (플레이어 대각선 앞, 카메라 정면!)
    ];
  };

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const [cx, , cz] = pierPos(c);
    const cp = relayPts(c)[3];
    if (e < WT_F.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_F.stage) { // 기대 가득 스냅 줌
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.85; tA.x += sx * 0.04; tA.y += 0.03;
      const fov = 38 - 19 * easeOut(lin(e, WT_F.zoom, WT_F.zoom + 0.08)) - 1.5 * lin(e, WT_F.zoom + 0.08, WT_F.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_F.cat) { // 아기 고등어 3마리 릴레이 토스 → 고양이 정면 쪽으로 패닝!
      const k = ease(lin(e, WT_F.stage, WT_F.cat));
      camera.up.set(0, 1, 0);
      tA.set(cx + sx * (-0.25 + 0.85 * k), 0.92 + 0.08 * k, cz + f * (1.88 - 0.16 * k));
      tB.set(cx + sx * (-0.2 + 0.68 * k), 0.56 + 0.06 * k, cz - f * (0.05 + 0.18 * k));
      setCam(tA, tB, 42 - 3 * k, 1);
    } else if (e < ret) { // '🐱 냥!!' 고양이 정면 하이 토스 → 공을 따라 플레이어 스매시까지 한눈에!
      const k = ease(lin(e, WT_F.cat, ret));
      const bump = spike(e, WT_F.hit, 0.015, 0.26, 1);
      camera.up.set(0, 1, 0);
      // 고양이와 플레이어 중간을 넓게 잡아, 고양이 앞모습 토스 + 플레이어 점프 스매시가 동시에 또렷이 보임
      const mx = cp[0] * (1 - 0.65 * k) + p[0] * (0.65 * k);
      const my = 0.68 * (1 - 0.55 * k) + (p[1] + 0.12) * (0.55 * k);
      const mz = cp[2] * (1 - 0.65 * k) + p[2] * (0.65 * k);
      tA.set(mx + sx * (1.05 - 0.25 * k), my + 0.24 + 0.12 * bump, mz + f * (2.05 - 0.25 * k + 0.22 * bump));
      setCam(tA, tB.set(mx, my + 0.1 * bump, mz), 45 - 5 * k - 5 * bump, 1);
    } else { // 탁구대로 복귀 (D-0.3 완전 원복)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.075;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.075;
    }
    c.shake *= 0.83;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); }, // light = 그림 파일만 받기 (🎒 matchPrep 카운트다운 중) · 아니면 그림까지 준비해서 돌려줌
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.t1 = false; c.t2 = false; c.t3 = false; c.catted = false; c.smashed = false;
      c.shake = 0; c.shifted = false; c.filtered = false;
      for (const m of fishes) m.scale.setScalar(1.45);
      cat.scale.setScalar(1.35);
      for (const q of bubs) { q.x = rnd(-3.0, 3.0); q.y = rnd(0.05, 2.2); q.z = rnd(-2.4, 2.4); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const [cx, , cz] = pierPos(c);
      const pts = relayPts(c);
      const ret = D - 0.62;
      const onStage = e >= WT_F.stage && e < ret;
      c.ballRef = ball;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        stageShow.add(topOf(c.char.group));
        stageShow.add(topOf(ball));
        stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.04 + 0.1 * lin(e, WT_F.stage, ret), 0.06 * Math.sin(e * 0.7), -0.02);
        stageLight.sky.set('#dff8ff'); stageLight.ground.set('#38a8cc'); stageLight.hi = 1.75;
        stageLight.sun.set('#fff5d0'); stageLight.si = 2.6;
        stageLight.sunPos.set(ch.x - sx * 1.4, 3.8, ch.z + f * 3.0); stageLight.sunAt.set(cx, 0.6, cz);
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;

      floor.visible = bubPts.visible = cat.visible = onStage;
      floor.position.set(cx, 0.002, cz);

      // 🐟 아기 고등어 3마리: 각각 toss1 / toss2 / toss3 타이밍에 물속에서 포물선으로 폴짝 점프!
      const times = [WT_F.toss1, WT_F.toss2, WT_F.toss3];
      fishes.forEach((m, i) => {
        const tMid = times[i];
        const u = lin(e, tMid - 0.24, tMid + 0.34);
        m.visible = onStage && u > 0.01 && u < 0.99;
        if (m.visible) {
          const fp = pts[i];
          const jump = Math.sin(u * Math.PI);
          m.position.set(fp[0] + sx * (u - 0.5) * 0.28, -0.08 + jump * (fp[1] + 0.14), fp[2]);
          m.scale.setScalar(1.45);
          m.rotation.set(0, sx > 0 ? 0 : Math.PI, (0.5 - u) * 1.35 * sx);
        }
      });

      // 🐱 선착장 치즈 고양이: 얼굴(+Z)이 카메라 쪽을 바라보게 정면 3/4 구도! → 1.78 '냥!!' 폴짝 하이 토스!
      if (cat.visible) {
        const cp = pts[3];
        const hop = spike(e, WT_F.cat, 0.08, 0.34, 1);
        const popIn = back(lin(e, WT_F.stage, WT_F.stage + 0.22));
        cat.position.set(cp[0], 0.02 + hop * 0.48, cp[2]);
        cat.scale.setScalar(Math.max(0.01, 1.42 * popIn));
        // makeCat 얼굴은 +Z 방향: f > 0이면 카메라가 +Z 쪽에 있으므로 0 근처, f < 0이면 Math.PI 근처로 정면!
        cat.rotation.y = f > 0 ? -sx * 0.32 : Math.PI + sx * 0.32;
        cat.userData.fx.tailUp = e >= WT_F.toss2 ? 1 : 0.4;
        cat.userData.anim?.(e * 1.6, e >= WT_F.cat - 0.1 ? 'happy' : 'sit');
      }

      // 🏓 공 릴레이 경로: 고등어1(0.85) → 고등어2(1.15) → 고등어3(1.45) → 치즈고양이(1.78) → 스매시 자리 p(2.18)!
      if (onStage) {
        ball.visible = true;
        if (e < WT_F.toss1) {
          const k = lin(e, WT_F.stage, WT_F.toss1);
          ball.position.set(pts[0][0], pts[0][1] + 0.45 * (1 - k) + Math.sin(k * Math.PI) * 0.25, pts[0][2]);
        } else if (e < WT_F.toss2) {
          const k = lin(e, WT_F.toss1, WT_F.toss2);
          ball.position.set(
            pts[0][0] + (pts[1][0] - pts[0][0]) * k,
            pts[0][1] + (pts[1][1] - pts[0][1]) * k + Math.sin(k * Math.PI) * 0.42,
            pts[0][2] + (pts[1][2] - pts[0][2]) * k,
          );
        } else if (e < WT_F.toss3) {
          const k = lin(e, WT_F.toss2, WT_F.toss3);
          ball.position.set(
            pts[1][0] + (pts[2][0] - pts[1][0]) * k,
            pts[1][1] + (pts[2][1] - pts[1][1]) * k + Math.sin(k * Math.PI) * 0.44,
            pts[1][2] + (pts[2][2] - pts[1][2]) * k,
          );
        } else if (e < WT_F.cat) {
          const k = lin(e, WT_F.toss3, WT_F.cat);
          ball.position.set(
            pts[2][0] + (pts[3][0] - pts[2][0]) * k,
            pts[2][1] + (pts[3][1] + 0.22 - pts[2][1]) * k + Math.sin(k * Math.PI) * 0.46,
            pts[2][2] + (pts[3][2] - pts[2][2]) * k,
          );
        } else if (e < WT_F.hit) {
          // 고양이 앞발 '냥!!' → 하늘로 높게 포물선 그리며 스매시 자리(p)로!
          const k = lin(e, WT_F.cat, WT_F.hit);
          ball.position.set(
            pts[3][0] + (p[0] - pts[3][0]) * k,
            pts[3][1] + 0.22 + (p[1] - (pts[3][1] + 0.22)) * k + Math.sin(k * Math.PI) * 0.65,
            pts[3][2] + (p[2] - pts[3][2]) * k,
          );
        } else {
          ball.position.set(p[0], p[1], p[2]);
        }
        ball.scale.setScalar(1.18);
      } else {
        ball.position.set(p[0], p[1], p[2]);
        ball.scale.setScalar(1);
      }

      // 친 사람 모션: 리듬 타며 기대 → 고양이 토스에 맞춰 점프 준비 → '팡!!' 스매시
      if (onStage) {
        if (e < WT_F.cat) {
          c.char.arm.rotation.y = -0.35 + Math.sin(e * 11) * 0.14;
          c.char.body.position.y = Math.abs(Math.sin(e * 11)) * 0.04;
        } else if (e < WT_F.hit) {
          const rk = ease(lin(e, WT_F.cat, WT_F.hit));
          c.char.arm.rotation.y = -0.35 - 0.78 * rk;
          c.char.body.position.y = 0.14 * Math.sin(rk * Math.PI);
        } else {
          const sw = easeOut(lin(e, WT_F.hit, WT_F.hit + 0.16));
          c.char.arm.rotation.y = -1.13 + 1.8 * sw;
          c.char.body.position.y = 0;
        }
      }

      // 반짝 기포 알갱이
      if (bubPts.visible) {
        const gust = 1 + 2.8 * spike(e, WT_F.hit, 0.02, 0.35, 1);
        for (let i = 0; i < BUBBLES; i++) {
          const q = bubs[i];
          q.y += q.vy * dt * gust; q.ph += dt * 2.5;
          if (q.y > 2.3) { q.y = 0.05; q.x = rnd(-3.0, 3.0); q.z = rnd(-2.4, 2.4); }
          bubPos[i * 3] = cx + q.x + Math.sin(q.ph) * 0.12;
          bubPos[i * 3 + 1] = q.y;
          bubPos[i * 3 + 2] = cz + q.z;
        }
        bubGeo.attributes.position.needsUpdate = true;
      }

      // 공 아쿠아 오라
      const hitGlow = spike(e, WT_F.hit, 0.015, 0.3, 1);
      aquaCore.visible = onStage;
      if (aquaCore.visible) {
        aquaCore.position.copy(ball.position);
        aquaCore.scale.setScalar(0.32 + 0.24 * lin(e, WT_F.cat, WT_F.hit) + 0.65 * hitGlow);
        aquaCore.material.opacity = 0.75 + 0.25 * hitGlow;
      }

      // 물보라·토스 이벤트!
      const splash = (pt) => fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#bdf8ff', size: 0.08, grow: 5.2, life: 0.34, speed: 0, up: 0, add: true });
        emit({ tex: 'dot', n: 10, color: ['#ffffff', '#7ef2ff', '#38c8ff'], size: 0.018, life: 0.48, speed: 2.1, up: 1.4, g: 5, add: true });
      }, pt, 2);

      if (e >= WT_F.toss1 && !c.t1) { c.t1 = true; c.shake = 0.25; splash(pts[0]); }
      if (e >= WT_F.toss2 && !c.t2) { c.t2 = true; c.shake = 0.32; splash(pts[1]); }
      if (e >= WT_F.toss3 && !c.t3) { c.t3 = true; c.shake = 0.4; splash(pts[2]); }
      if (e >= WT_F.cat && !c.catted) {
        c.catted = true; c.shake = 0.65;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff3b8', size: 0.09, grow: 6.5, life: 0.36, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#ffe570', '#ff9ec2', '#7ef2ff'], size: 0.055, grow: 0.5, life: 0.52, speed: 2.5, up: 1.5, g: 3, add: true, spin: 9 });
        }, [pts[3][0], pts[3][1] + 0.24, pts[3][2]], 2);
      }
      if (e >= WT_F.hit && !c.smashed) {
        c.smashed = true; c.shake = 1.6;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.4, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#38e0ff', size: 0.085, grow: 7.4, life: 0.46, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#8ff4ff', '#ffe570'], size: 0.065, grow: 0.55, life: 0.48, speed: 3.6, up: 0.5, drag: 2.4, add: true, spin: 10 });
          emit({ tex: 'puff', n: 10, color: '#e6fcff', size: 0.1, grow: 2.4, life: 0.7, speed: 1.8, up: 0.5, drag: 2.6, alpha: 0.75 });
        }, p, 2, f);
      }

      eyesOn(c, e >= WT_F.zoom - 0.02 && e < WT_F.stage);
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_F.zoom, WT_F.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      // 오른쪽 위 빨강·하양 낚시 찌 (스냅 줌 동안 톡톡!)
      if (e >= WT_F.zoom && e < WT_F.stage + 0.18) {
        const inB = back(lin(e, WT_F.zoom, WT_F.zoom + 0.14));
        const outB = 1 - lin(e, WT_F.stage, WT_F.stage + 0.18);
        const bob = Math.sin(e * 38) * 1.4;
        o.bobber.style.opacity = (Math.min(1, inB) * outB).toFixed(2);
        o.bobber.style.transform = `translateY(${bob.toFixed(1)}vh) scale(${inB.toFixed(3)}) rotate(${(bob * 5).toFixed(1)}deg)`;
      } else {
        o.bobber.style.opacity = '0';
      }

      // 사선 필살기 띠 '🎣 고양이 토스 !' (화면 아래 72%)
      const b0 = WT_F.stage + 0.06, b1 = WT_F.cat - 0.02;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-3.5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // 팝업: 1.78 '🐱 냥!!' → 2.18 '🎣 월척!!'
      if (e >= WT_F.cat && e < WT_F.hit - 0.04) {
        o.sfxt.textContent = '🐱 냥!!';
        const dk = back(lin(e, WT_F.cat, WT_F.cat + 0.14));
        const fade = 1 - lin(e, WT_F.hit - 0.14, WT_F.hit - 0.04);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.52 * dk).toFixed(3)}) rotate(-4deg)`;
      } else if (e >= WT_F.hit && e < ret) {
        o.sfxt.textContent = '🎣 월척!!';
        const dk = back(lin(e, WT_F.hit, WT_F.hit + 0.12));
        const fade = 1 - lin(e, ret - 0.16, ret);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.65 + 0.55 * dk).toFixed(3)}) rotate(3deg)`;
      } else {
        o.sfx.style.opacity = '0';
      }

      const hitK = spike(e, WT_F.hit, 0.015, 0.24, 1);
      o.vig.style.opacity = (0.48 * lin(e, WT_F.toss1, WT_F.hit) * (1 - lin(e, ret - 0.1, ret)) + 0.5 * hitK).toFixed(2);

      o.flash.style.opacity = Math.max(
        spike(e, WT_F.zoom, 0.01, 0.1, 0.45),
        spike(e, WT_F.stage, 0.04, 0.16, 0.78),
        spike(e, WT_F.cat, 0.015, 0.14, 0.55),
        spike(e, WT_F.hit, 0.015, 0.22, 0.88),
        spike(e, ret, 0.05, 0.2, 0.72),
      ).toFixed(2);

      // '월척!!' 청량 아쿠아 임팩트 프레임
      const cv = getCanvas?.();
      if (cv) {
        let filt = '', sh = '';
        if (e >= WT_F.hit && e < WT_F.hit + 0.055) {
          filt = 'brightness(1.28) contrast(1.48) saturate(1.55)';
          sh = 'scale(1.065) translateY(-1.5vh)';
        } else if (e >= WT_F.hit + 0.055 && e < WT_F.hit + 0.11) {
          filt = 'brightness(1.1) saturate(1.25)';
          sh = 'scale(1.02) translateY(-0.5vh)';
        }
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
        if (sh) { cv.style.transform = sh; c.shifted = true; }
        else if (c.shifted) { cv.style.transform = ''; c.shifted = false; }
      }
    },
  };
}

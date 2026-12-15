// 🎬 전설 스매시 컷신 (smash.md 4단계 · smash-legend.md, 사용자 확정 12/12): 전설 스매시는 한 포인트에 한 번, 멈춤 동안(약 3.2초) 짧은 영화 장면.
// 모든 화면(친 사람·받는 사람·관전)이 같은 장면을 보고, 공이 출발하기 0.3초 전에 카메라가 원래 자리로 돌아온다(받는 사람이 대비할 수 있게).
// 보기만 다름: 판정·궤적은 그대로, 멈춤 시간만 match.js SMASH_CUT.
// 🖥️ 노트북 대비: 컷신 동안 '전용 무대'(탁구대·관중·배경을 안 그리고 친 사람·공·무대 소품만) — scene.js renderStage.
//   소품은 처음에 한 번 만들어 두고 보였다 숨겼다만 함 · 조명 수·안개는 안 바꿈(바꾸면 재질을 다시 준비해 멈칫) · 배경 그림은 코드로 한 장.
//   samurai ⚔️ 무사 일섬 — smashCutSamurai.js (얼굴 스냅 줌 → 노을 무대 → 슉슉슉 → 찰칵)
//   winter ❄️ 영원한 겨울 — 얼음 길이 친 사람 발밑까지 깔리며 양옆에 얼음 가시가 솟음 → 공 둘레에 얼음 결정·눈보라 → 쨍! → 얼음 혜성
import * as THREE from 'three';
import { sideSign } from './physics.js';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';
import { createSamuraiCut } from './smashCutSamurai.js';

export const CUT_INFO = {
  winter: { name: '❄️ 영원한 겨울', band: ['#0b2a4a', '#3aa0e8', '#e8f8ff'] },
  samurai: { name: '⚔️ 무사 일섬', band: ['#2a0a0a', '#b3122a', '#ffe9e0'] }, // 장면은 smashCutSamurai.js
};

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); }; // 살짝 넘쳤다 돌아옴
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
// 번쩍: at에 가장 밝고(앞에서 up초 동안 밝아짐) down초 동안 사라짐
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// ❄️ 시간표 (D = 3.2초, 공 출발 = D): 0.15 '컷!' → 얼음 길(카메라가 길을 타고 친 사람에게 미끄러져 옴)
//   → 1.15 얼음 결정·눈보라가 공에 모임(필살기 띠) → 2.05 '쨍!'(임팩트 프레임) → 얼음 혜성 → D-0.62 탁구대로 → D-0.3 카메라 원래 자리
const WT = { cut: 0.15, form: 1.15, imp: 2.05, comet: 2.15 };
const PATH_L = 5.2; // 얼음 길 길이(m, 친 사람 뒤쪽으로)
const SPIKES = 7; // 한쪽 얼음 가시 수
const SNOW = 70; // 눈보라 알갱이 수

export function createSmashCut(scene, camera, fx, sfx) {
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noFocus = true;
  scene.add(root);
  let cur = null;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), camLook = new THREE.Vector3();

  // ── ❄️ 무대 소품 (한 번만 만듦) ──
  const iceMat = new THREE.MeshStandardMaterial({ color: '#cdeeff', emissive: '#3d9be0', emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.9 });
  // 바닥: 둥근 얼음판 (친 사람 둘레)
  const floorTex = canvasTex(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(235,248,255,1)'); gr.addColorStop(0.55, 'rgba(150,205,245,0.85)'); gr.addColorStop(1, 'rgba(60,120,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
    for (let i = 0; i < 18; i++) { // 얼음 금
      let x = w / 2, y = w / 2; const a0 = (i / 18) * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { const a = a0 + rnd(-0.35, 0.35); x += Math.cos(a) * rnd(14, 26); y += Math.sin(a) * rnd(14, 26); g.lineTo(x, y); }
      g.stroke();
    }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);
  // 얼음 길: 친 사람 뒤에서 발밑까지 (가운데 밝은 줄 + 반짝 테두리)
  const pathTex = canvasTex(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.12, 'rgba(160,215,255,0.8)'); gr.addColorStop(0.5, 'rgba(225,245,255,0.95)'); gr.addColorStop(0.88, 'rgba(160,215,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 26; i++) g.fillRect(rnd(8, w - 10), rnd(0, h), 2, rnd(6, 18));
  });
  const pathGeo = new THREE.PlaneGeometry(0.8, 1);
  pathGeo.translate(0, 0.5, 0); // 한쪽 끝(친 사람 발밑)에서 뒤로 자람
  const path = new THREE.Mesh(pathGeo, new THREE.MeshBasicMaterial({ map: pathTex, transparent: true, depthWrite: false }));
  root.add(path);
  // 얼음 가시 (길 양옆, 먼 곳부터 차례로 솟음)
  const spikeGeo = new THREE.ConeGeometry(0.13, 1, 5);
  spikeGeo.translate(0, 0.5, 0);
  const spikes = [];
  for (let i = 0; i < SPIKES * 2; i++) {
    const m = new THREE.Mesh(spikeGeo, iceMat);
    root.add(m);
    spikes.push({ m, h: rnd(0.55, 1.15), tilt: rnd(0.15, 0.35), tw: rnd(-0.4, 0.4) });
  }
  // 공 둘레 얼음 결정 6개 (위아래·앞뒤·양옆으로 자람)
  const shardGeo = new THREE.OctahedronGeometry(0.03, 0);
  shardGeo.scale(1, 3.6, 1); shardGeo.translate(0, 0.1, 0);
  const crystal = new THREE.Group();
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const d of DIRS) {
    const m = new THREE.Mesh(shardGeo, iceMat);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d));
    crystal.add(m);
  }
  root.add(crystal);
  // 공 뒤 커다란 눈 결정 · 공 빛 · 얼음 껍질(혜성)
  const flake = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('flake'), color: '#d8f2ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(flake);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#9fdcff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(core);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 1), new THREE.MeshStandardMaterial({ color: '#e6f7ff', emissive: '#59b8ff', emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.75 }));
  root.add(shell);
  // 눈보라: 공 둘레를 돌며 빨려 들어가는 눈송이 (점 하나 = 그리기 한 번)
  const snowPos = new Float32Array(SNOW * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: fxTex('flake'), color: '#ffffff', size: 0.035, transparent: true, depthWrite: false, opacity: 0.9 }));
  snow.frustumCulled = false;
  root.add(snow);
  const flakes = [];
  for (let i = 0; i < SNOW; i++) flakes.push({ a: rnd(0, Math.PI * 2), r: rnd(0.3, 1.2), y: rnd(-0.4, 0.6), w: rnd(2, 4.5) });

  // ── 배경: AI 그림(/smash-bg/winter.webp) 우선 로드, 없으면 밤하늘 + 오로라 코드 배경 ──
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
      api.onTex?.(tex);
    };
    img.src = '/smash-bg/winter.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#050d26'); sky.addColorStop(0.55, '#0f2c5c'); sky.addColorStop(0.8, '#2f6aa8'); sky.addColorStop(1, '#bfe4ff');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.95)})`; const s = rnd(0.6, 2.2); g.fillRect(rnd(0, w), rnd(0, h * 0.6), s, s); }
      g.globalCompositeOperation = 'lighter';
      for (const [y0, col, amp] of [[150, '60,255,190', 60], [200, '80,200,255', 45], [120, '170,120,255', 35]]) { // 오로라 띠 3개
        for (let x = 0; x < w; x += 3) {
          const y = y0 + Math.sin(x * 0.006 + y0) * amp + Math.sin(x * 0.017) * 14;
          const gr = g.createLinearGradient(0, y - 110, 0, y + 20);
          gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.75, `rgba(${col},0.22)`); gr.addColorStop(1, `rgba(${col},0)`);
          g.fillStyle = gr; g.fillRect(x, y - 110, 3, 130);
        }
      }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#e6f5ff'; // 먼 눈 덮인 산
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.86 - Math.abs(Math.sin(x * 0.011)) * 70 - Math.sin(x * 0.037) * 14);
      g.lineTo(w, h); g.fill();
    });
    api.onTex?.(bgTex);
    return bgTex;
  }
  // 배경 그림을 화면에 꽉 차게(잘라서) + 천천히 당기기
  function fitBg(tex, zoom, px = 0, py = 0) {
    const ia = tex.image ? tex.image.width / tex.image.height : 16 / 9, sa = camera.aspect || 16 / 9;
    let rx = 1, ry = 1;
    if (sa > ia) ry = ia / sa; else rx = sa / ia;
    rx /= zoom; ry /= zoom;
    tex.repeat.set(rx, ry);
    tex.offset.set((1 - rx) / 2 + px * (1 - rx) / 2, (1 - ry) / 2 + py * (1 - ry) / 2);
  }

  // ── 🌌 전용 무대: scene.js render가 stage가 있으면 그 프레임만 다른 것을 숨기고 그림 ──
  const stageShow = new Set();
  const stageLight = { sky: new THREE.Color(), ground: new THREE.Color(), hi: 1, sun: new THREE.Color(), si: 1, sunPos: new THREE.Vector3(), sunAt: new THREE.Vector3() };
  const topOf = (o) => { while (o && o.parent && o.parent !== scene) o = o.parent; return o; };
  const fallbackBg = new THREE.Color('#0f2c5c');
  function preload(kind) { if (kind === 'winter') getBg(); else if (kind === 'samurai') sam.preload(); }
  // ⚔️ 무사 일섬 장면 (같은 무대·카메라 도우미를 씀)
  const sam = createSamuraiCut({ camera, fx, root, setCam: (...a) => setCam(...a), fitBg: (...a) => fitBg(...a), stageShow, stageLight, topOf, onTex: (t) => api.onTex?.(t), getCanvas: () => api.canvas });

  // ── 화면 위 2D: 영화 띠 · 필살기 띠 · 번쩍 · 서리 테두리 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:Jua,sans-serif;';
    ui.innerHTML = `
      <div class="frost" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0) 52%, rgba(200,235,255,.35) 72%, rgba(235,248,255,.85) 100%)"></div>
      <div class="bars" style="position:absolute;inset:0;"><div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#0b0b12;transform-origin:top"></div><div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#0b0b12;transform-origin:bottom"></div></div>
      <div class="band" style="position:absolute;left:-20%;right:-20%;top:66%;height:18vh;transform:rotate(-8deg);display:flex;align-items:center;justify-content:center;flex-direction:column;box-shadow:0 0 40px rgba(0,0,0,.35)">
        <div class="nm" style="font-size:min(7.2vh,10vw);color:#fff;letter-spacing:.06em;text-shadow:0 4px 0 rgba(0,40,90,.45),0 0 24px rgba(180,230,255,.9);white-space:nowrap"></div>
        <div class="who" style="font-size:min(2.8vh,4.2vw);color:rgba(255,255,255,.92);margin-top:.6vh;white-space:nowrap"></div>
      </div>
      <div class="flash" style="position:absolute;inset:0;background:#eaf7ff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children; ui.band = ui.querySelector('.band'); ui.nm = ui.querySelector('.nm'); ui.who = ui.querySelector('.who');
    ui.flash = ui.querySelector('.flash'); ui.frost = ui.querySelector('.frost');
    return ui;
  }
  function drawUI(c, e, D) {
    const o = overlay();
    if (!o) return;
    o.style.display = 'block';
    const ret = D - 0.62;
    // 위아래 검은 띠(영화 느낌): 들어올 때 내려오고 끝나기 전에 빠짐
    const bk = ease(lin(e, 0, 0.3)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
    o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;
    // 필살기 띠: 얼음 결정이 모이는 동안 옆에서 쑥 들어와 머물렀다 빠짐
    const b0 = WT.form + 0.05, b1 = WT.imp - 0.02;
    const inK = ease(lin(e, b0, b0 + 0.22)), outK = ease(lin(e, b1 - 0.2, b1));
    o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
    o.band.style.transform = `rotate(-8deg) translateX(${(1 - inK) * -120 + outK * 120 + (e - b0) * 6}%)`;
    // 번쩍: '컷!' · 쨍! · 탁구대로 돌아옴
    o.flash.style.opacity = Math.max(spike(e, WT.cut, 0.08, 0.2, 0.9), spike(e, WT.comet, 0.02, 0.25, 0.75), spike(e, ret, 0.06, 0.22, 0.75)).toFixed(2);
    // 서리 테두리: 얼음이 모일수록 화면 가장자리가 얼어붙음
    o.frost.style.opacity = (0.35 * lin(e, WT.cut, WT.form) + 0.65 * lin(e, WT.form, WT.imp)) * (1 - lin(e, ret, D - 0.3)) + '';
    // 임팩트 프레임 (쨍! 순간 두 장): 화면 색 뒤집기 → 흑백 강하게 (3D를 다시 그리지 않고 캔버스에 필터만)
    const cv = api.canvas;
    if (cv) {
      const imp = e >= WT.imp && e < WT.imp + 0.1 ? (e < WT.imp + 0.05 ? 1 : 2) : 0;
      if (imp !== c.imp) { c.imp = imp; cv.style.filter = imp === 1 ? 'grayscale(1) invert(1) contrast(3)' : imp === 2 ? 'grayscale(1) contrast(4) brightness(.7)' : ''; }
    }
  }
  function hideUI() { if (ui) ui.style.display = 'none'; if (api.canvas) api.canvas.style.filter = ''; }

  // 겨울 소품만 (무사 일섬 소품은 sam이 따로)
  const winterParts = [floor, path, crystal, flake, core, shell, snow, ...spikes.map((q) => q.m)];
  function hideAll(c = null) {
    root.visible = false;
    hideUI();
    sam.hide(c);
  }

  // ── 카메라 (원래 카메라 위치에서 섞어 들어갔다 나옴) ──
  function setCam(pos, look, fov, k) {
    if (k <= 0) return;
    if (camera.aspect < 1) fov = Math.min(80, fov * (1 + 0.6 * (1 - camera.aspect))); // 세로 화면(휴대폰)은 넓게
    camera.getWorldDirection(tmpC);
    camLook.copy(camera.position).addScaledVector(tmpC, 2);
    camera.position.lerp(pos, k);
    camLook.lerp(look, k);
    camera.lookAt(camLook);
    const tf = camera.fov + (fov - camera.fov) * k;
    if (Math.abs(camera.fov - tf) > 0.01) { camera.fov = tf; camera.updateProjectionMatrix(); }
  }
  // 얼음 길 장면에서 카메라가 친 사람 뒤 몇 m에 있나 (길을 타고 미끄러져 옴)
  const camDist = (e) => PATH_L + 0.3 - (PATH_L - 1.6) * ease(lin(e, WT.cut, WT.form));
  // f = 공이 날아갈 쪽(z 부호), sx = 탁구대 안쪽(x 부호), ch = 친 사람 발 자리, p = 공
  function camWinter(c, e, D) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    const ret = D - 0.62;
    if (e < WT.cut) { // '컷!' 직전: 공 쪽으로 확 당김
      setCam(tmpA.set(p[0] + sx * 0.5, p[1] + 0.25, p[2] + f * 0.7), tmpB.set(p[0], p[1], p[2]), 40, ease(e / WT.cut) * 0.6);
    } else if (e < WT.form) { // 얼음 길을 타고 친 사람 뒤에서 미끄러져 옴 (낮게, 길 끝을 보며)
      const k = ease(lin(e, WT.cut, WT.form));
      tmpA.set(ch.x + sx * 0.12 * k, 0.45 + 0.2 * k, ch.z - f * camDist(e));
      tmpB.set(ch.x * 0.5 + p[0] * 0.5, 0.5 + 0.4 * k, ch.z * 0.5 + p[2] * 0.5);
      setCam(tmpA, tmpB, 58 - 12 * k, 1);
    } else if (e < ret) { // 앞 아래에서 친 사람과 공을 올려다보며 천천히 돌아 들어감
      const k = ease(lin(e, WT.form, ret));
      const lx = ch.x * 0.4 + p[0] * 0.6, ly = 0.92 * 0.4 + p[1] * 0.6 + 0.06, lz = ch.z * 0.4 + p[2] * 0.6;
      const an = 1.05 - 0.45 * k, dist = 1.9 - 0.4 * k;
      tmpA.set(lx + sx * Math.sin(an) * dist, ly - 0.22 + 0.1 * k, lz + f * Math.cos(an) * dist);
      setCam(tmpA, tmpB.set(lx, ly, lz), 44 - 8 * k, 1);
    } else { // 탁구대로 돌아옴: 공 가까이에서 원래 카메라로
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tmpA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tmpB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * c.shake * 0.05; camera.position.y += (Math.random() - 0.5) * c.shake * 0.05; camera.lookAt(camLook); }
    c.shake *= 0.85;
  }

  // ── ❄️ 장면 움직임 ──
  function winter(c, e, D, dt, ball) {
    const { f, p } = c;
    const ch = c.char.group.position;
    const ret = D - 0.62;
    const onStage = e >= WT.cut && e < ret;
    // 무대: 친 사람 · 공 · 소품만, 밤하늘 오로라 배경, 차가운 빛
    if (onStage && c.cam) {
      stageShow.clear();
      stageShow.add(topOf(c.char.group)); stageShow.add(topOf(ball)); stageShow.add(root);
      const bg = getBg();
      if (bg) fitBg(bg, 1.04 + 0.12 * lin(e, WT.cut, ret), 0.12 * Math.sin(e * 0.6), -0.2);
      stageLight.sky.set('#cfe8ff'); stageLight.ground.set('#6fb0ff'); stageLight.hi = 1.7 + 0.5 * lin(e, WT.form, WT.imp);
      stageLight.sun.set('#f2faff'); stageLight.si = 2.4;
      stageLight.sunPos.set(ch.x + 0.8, 3, ch.z - f * 3); stageLight.sunAt.set(ch.x, 0.8, ch.z);
      c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
    } else c.stage = null;
    // 바닥 얼음판 · 얼음 길 (무대에서만)
    floor.visible = path.visible = onStage;
    floor.position.set(ch.x, 0.002, ch.z);
    floor.scale.setScalar(0.3 + 0.7 * ease(lin(e, WT.cut, WT.cut + 0.4)));
    // 얼음 길: 카메라 앞에서 친 사람 발밑 쪽으로 쭉 깔려 나감 (깔리는 끝 = 카메라보다 FRONT m 앞)
    const dCam = camDist(e), front = Math.max(0, dCam - 2.2 - 1.2 * lin(e, WT.cut, WT.cut + 0.3));
    path.position.set(ch.x, 0.004, ch.z - f * front);
    path.rotation.set(-Math.PI / 2, 0, f > 0 ? Math.PI : 0);
    path.scale.set(1, Math.max(0.001, PATH_L + 1 - front), 1);
    // 얼음 가시: 깔리는 끝이 지나가면 양옆에서 쑥 (카메라 앞에서 차례로)
    for (let i = 0; i < spikes.length; i++) {
      const s = spikes[i], j = i % SPIKES, side = i < SPIKES ? 1 : -1;
      const along = PATH_L * (1 - (j + 0.5) / SPIKES) - 0.4; // 친 사람 뒤 거리
      const k = back((along + 0.35 - front) / 0.45);
      s.m.visible = onStage && k > 0.01;
      s.m.position.set(ch.x + side * (0.78 + 0.1 * (j % 2)), 0, ch.z - f * along);
      s.m.rotation.set(0, s.tw, side * s.tilt);
      s.m.scale.set(1, s.h * k, 1);
    }
    // 공 둘레: 얼음 결정이 자라고(무대) → 쨍! → 얼음 혜성(껍질 + 빛)
    const form = ease(lin(e, WT.form - 0.1, WT.imp));
    const comet = e >= WT.comet;
    crystal.visible = onStage && form > 0.01 && !comet;
    crystal.position.set(p[0], p[1], p[2]);
    crystal.scale.setScalar(Math.max(0.001, 0.7 * form * (1 + 0.06 * Math.sin(e * 40) * form)));
    crystal.rotation.y += dt * (0.6 + 2.5 * form); crystal.rotation.x += dt * 0.4;
    flake.visible = onStage && form > 0.01;
    flake.position.set(p[0], p[1], p[2]);
    flake.scale.setScalar((comet ? 0.5 * (1 - lin(e, WT.comet, WT.comet + 0.3)) + 0.001 : 0.08 + 0.26 * form));
    flake.material.rotation = e * 0.8;
    flake.material.opacity = comet ? 0.8 * (1 - lin(e, WT.comet, WT.comet + 0.3)) : 0.3 + 0.35 * form;
    shell.visible = comet && e < D;
    shell.position.set(p[0], p[1], p[2]);
    shell.rotation.y += dt * 3; shell.rotation.z += dt * 2;
    shell.scale.setScalar(back(lin(e, WT.comet, WT.comet + 0.2)) * (1 + 0.05 * Math.sin(e * 30)));
    core.visible = e > WT.cut;
    core.position.set(p[0], p[1], p[2]);
    core.scale.setScalar((comet ? 0.4 : 0.1 + 0.25 * form) * (1 + 0.12 * Math.sin(e * 26)));
    // 눈보라: 길이 깔리는 동안 시작해 결정이 모일 때 공 쪽으로 빨려 듦
    const sk = onStage ? lin(e, WT.cut + 0.2, WT.form) : 0;
    snow.visible = sk > 0;
    if (snow.visible) {
      const pull = lin(e, WT.form, WT.imp);
      for (let i = 0; i < SNOW; i++) {
        const q = flakes[i];
        q.a += q.w * dt * (1 + 2 * pull);
        q.r -= dt * (0.25 + 1.6 * pull) * q.r;
        q.y *= 1 - dt * 1.5 * pull;
        if (q.r < 0.08) { q.r = rnd(0.7, 1.2); q.y = rnd(-0.4, 0.6); }
        snowPos[i * 3] = p[0] + Math.cos(q.a) * q.r; snowPos[i * 3 + 1] = p[1] + q.y; snowPos[i * 3 + 2] = p[2] + Math.sin(q.a) * q.r;
      }
      snowGeo.attributes.position.needsUpdate = true;
      snow.material.opacity = 0.9 * sk * (comet ? 1 - lin(e, WT.comet, WT.comet + 0.2) : 1);
    }
    // 쨍! 순간: 흔들림 + 얼음 조각·눈 결정이 터짐
    if (e >= WT.imp && !c.burst) {
      c.burst = true; c.shake = 1.1;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.06, grow: 5, life: 0.35, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#7fd4ff', size: 0.05, grow: 4, life: 0.45, speed: 0, up: 0, add: true, wait: 0.05 });
        emit({ tex: 'flake', n: 12, color: ['#ffffff', '#cdeeff', '#8fd6ff'], size: 0.04, grow: 0.8, life: 0.7, speed: 2.4, up: 0.4, g: 1, drag: 2.2, add: true, spin: 4 });
        emit({ tex: 'star4', n: 10, color: ['#ffffff', '#bfe8ff'], size: 0.05, grow: 0.5, life: 0.4, speed: 3, up: 0.3, drag: 3, add: true, spin: 8 });
      }, p, 2, f);
    }
  }

  const api = {
    canvas: null, // 임팩트 프레임용 (scene.js가 renderer.domElement를 넣음)
    get active() { return !!cur; },
    // 🌌 전용 무대 (있으면 scene.js render가 이것만 그림) { bg: 배경 텍스처|색, show: 보일 scene 바로 아래 물체들, light }
    get stage() { return cur?.stage || null; },
    preload, // 경기 시작 때 장착한 전설 연출의 그림을 미리 준비 (game.js)
    // kind: 'winter', t·t0: 친 시각·출발 시각(경기 시계), char: 친 사람 캐릭터, label: '닉네임 · 칭호'
    start(kind, { t, t0, from, side, char, label, now }) {
      if (!CUT_INFO[kind]) return;
      preload(kind);
      if (cur) this.stop();
      cur = { kind, t, t0, D: t0 - t, from, side, char, f: -sideSign(side), sx: from[0] >= 0 ? -1 : 1, p: from, shake: 0, burst: false, imp: 0, stage: null, cam: true };
      root.visible = true;
      for (const m of winterParts) m.visible = false;
      if (kind === 'samurai') { sam.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      for (const q of flakes) { q.r = rnd(0.3, 1.2); q.y = rnd(-0.4, 0.6); }
      const o = overlay();
      if (o) {
        const [a, b, cc] = CUT_INFO[kind].band;
        o.band.style.background = `linear-gradient(90deg, transparent, ${a} 12%, ${b} 50%, ${a} 88%, transparent)`;
        o.band.style.borderTop = o.band.style.borderBottom = `0.5vh solid ${cc}`;
        o.nm.textContent = CUT_INFO[kind].name;
        o.who.textContent = label || '';
      }
      sfx?.(kind, from, now - t, t0 - t); // 장면 소리 예약 (지난 부분은 건너뜀)
    },
    // 매 프레임 (game.update, 카메라 다음). 컷신 카메라는 cam = true일 때만 (관전 '자유 시점'은 안 건드림)
    frame(now, dt, ball, cam = true) {
      if (!cur) return;
      const c = cur;
      const e = now - c.t, D = c.D;
      if (e >= D + 0.05 || e < -0.5) { this.stop(); return; }
      c.cam = cam;
      if (c.kind === 'samurai') { sam.frame(c, e, D, dt, ball); return; }
      winter(c, e, D, dt, ball);
      if (cam) camWinter(c, e, D);
      drawUI(c, e, D);
    },
    stop() { const c = cur; cur = null; hideAll(c); },
  };
  hideAll();
  return api;
}


// ⚔️ 전설 스매시 '무사 일섬' 컷신 (smash-legend.md 3-1, 12/14 사용자: 이것부터). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 ST (D = 3.2초, 공 출발 = D):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 얼굴 앞으로 컷 → 0.2 스냅 줌(화각 40° → 14°, 눈만) → 0.32 눈이 번뜩
//   → 0.5 '컷' 노을 무대: 붉은 해 앞 웅크린 자세(탁구채를 허리에), 바람·잎, 필살기 띠 → 1.45 잎이 땅에 닿음
//   → 슉·슉·슉(친 사람이 사라지고 화면을 가르는 베기 선 3개, 공에 벤 자국) → 1.8 공 너머에서 등을 보인 채 천천히 채를 거둠
//   → 2.42 '찰칵' 벤 자국이 번쩍 → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(짧은 버전 꼬리 smashLook.js)
// 🖥️ 노트북: 소품은 처음에 한 번만(땅 1 · 잎 점 1 · 큰 잎 1 · 벤 자국 3 · 번뜩 1), 배경 그림 한 장, 베기 선은 CSS
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const ST = { zoom: 0.15, snap: 0.2, glint: 0.32, stage: 0.5, land: 1.45, slash: [1.45, 1.57, 1.69], back: 1.8, click: 2.42 };
const LEAVES = 46;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 잎 그림 (붉은 단풍잎 비슷한 뾰족 잎)
function leafTex() {
  return canvasTex(64, 64, (g, w) => {
    g.translate(w / 2, w / 2);
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 12 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  });
}

export function createSamuraiCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 땅: 노을빛 흙바닥 + 풀 결 (친 사람 둘레)
  const floorTex = canvasTex(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(120,52,40,1)'); gr.addColorStop(0.6, 'rgba(70,26,34,0.9)'); gr.addColorStop(1, 'rgba(40,14,28,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(30,8,14,0.55)'; g.lineWidth = 2;
    for (let i = 0; i < 140; i++) { const x = rnd(20, w - 20), y = rnd(20, w - 20); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-4, 4), y - rnd(6, 14)); g.stroke(); }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);
  // 바람에 날리는 잎 (점 하나 = 그리기 한 번)
  const lt = leafTex();
  const leafPos = new Float32Array(LEAVES * 3);
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leafPts = new THREE.Points(leafGeo, new THREE.PointsMaterial({ map: lt, color: '#ff5a3a', size: 0.06, transparent: true, depthWrite: false, opacity: 0.95 }));
  leafPts.frustumCulled = false;
  grp.add(leafPts);
  const leaves = [];
  for (let i = 0; i < LEAVES; i++) leaves.push({ x: rnd(-3, 3), y: rnd(0.1, 2.4), z: rnd(-2.5, 2.5), v: rnd(0.6, 1.4), w: rnd(1, 3), ph: rnd(0, 6) });
  // 큰 잎 하나: 카메라 앞에서 천천히 떨어져 땅에 닿는 순간 베기
  const hero = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt, color: '#ff4a2a', transparent: true, depthWrite: false }));
  grp.add(hero);
  // 공에 남는 벤 자국 3개 (얇고 밝은 판, 서로 다른 각도)
  const cutMat = new THREE.MeshBasicMaterial({ color: '#fff4f0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cutGeo = new THREE.PlaneGeometry(0.3, 0.01);
  const cuts = new THREE.Group();
  const cutRot = [0.55, -0.7, 0.1];
  const cutMs = cutRot.map((r) => { const m = new THREE.Mesh(cutGeo, cutMat); m.rotation.z = r; cuts.add(m); return m; });
  grp.add(cuts);
  // 눈 번뜩 · 공 빛
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('star4'), color: '#ffffff', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  glint.renderOrder = 21;
  root.add(glint);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ff6a5a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(core);

  // 🔍 스냅 줌 동안 얼굴에 '날카로운 눈'을 잠깐 덧그림 (기본 얼굴은 비어 있어서. faces.js와 같은 머리 앞 조각, 얼굴 꾸미기를 덮음)
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, 512, 512);
    g.translate(0, 45);
    for (const [x, d] of [[158, 1], [354, -1]]) { // 정면에서 본 왼쪽·오른쪽 눈 (가운데 쪽 끝이 내려간 날카로운 눈)
      g.fillStyle = '#1b1416';
      g.beginPath(); g.moveTo(x - 48 * d, 200); g.quadraticCurveTo(x, 186, x + 46 * d, 222); g.quadraticCurveTo(x, 236, x - 48 * d, 200); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 6 * d, 210, 6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1b1416'; g.lineWidth = 13; g.lineCap = 'round'; // 눈썹
      g.beginPath(); g.moveTo(x - 50 * d, 160); g.lineTo(x + 42 * d, 186); g.stroke();
    }
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // 배경: 노을 하늘 + 큰 붉은 해 + 겹겹 산 + 풀 그림자 (코드로 그린 그림 한 장)
  let bgTex = null;
  function getBg() {
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#2a0f3a'); sky.addColorStop(0.35, '#7a1f3d'); sky.addColorStop(0.62, '#e2533a'); sky.addColorStop(0.8, '#ffb35c'); sky.addColorStop(1, '#ffd89a');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      const sun = g.createRadialGradient(w * 0.5, h * 0.6, 0, w * 0.5, h * 0.6, 260); // 해 둘레 빛
      sun.addColorStop(0, 'rgba(255,230,190,0.9)'); sun.addColorStop(0.35, 'rgba(255,140,90,0.45)'); sun.addColorStop(1, 'rgba(255,90,60,0)');
      g.fillStyle = sun; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8262e'; g.beginPath(); g.arc(w * 0.5, h * 0.6, 120, 0, Math.PI * 2); g.fill(); // 큰 붉은 해
      g.fillStyle = 'rgba(255,200,170,0.22)'; for (let i = 0; i < 2; i++) g.fillRect(w * 0.3, h * 0.5 + i * 30, w * 0.4, 2); // 해를 가르는 옅은 구름 줄
      for (const [y0, col, amp, fr] of [[0.72, '#6b2238', 60, 0.006], [0.8, '#4a1630', 45, 0.011], [0.88, '#2c0d22', 30, 0.019]]) { // 겹겹 산
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) g.lineTo(x, h * y0 - Math.abs(Math.sin(x * fr + y0 * 9)) * amp - Math.sin(x * fr * 3.3) * amp * 0.2);
        g.lineTo(w, h); g.fill();
      }
      g.strokeStyle = '#1a0614'; g.lineWidth = 3; // 앞쪽 풀 그림자
      for (let x = 0; x < w; x += 5) { const hh = rnd(20, 70); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + rnd(-6, 6), h - hh * 0.6, x + rnd(-14, 14), h - hh); g.stroke(); }
      g.fillStyle = '#1a0614'; // 나는 새 몇 마리
      for (let i = 0; i < 5; i++) { const x = w * 0.3 + i * 38 + rnd(-10, 10), y = h * 0.3 + rnd(-30, 30); g.beginPath(); g.moveTo(x - 10, y); g.quadraticCurveTo(x - 4, y - 6, x, y); g.quadraticCurveTo(x + 4, y - 6, x + 10, y); g.lineTo(x, y + 2); g.fill(); }
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#7a1f3d');

  // 화면 위 2D: 영화 띠 · 필살기 띠 · 번쩍 · 눈 칼빛 · 베기 선 3개
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-samurai';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:Jua,sans-serif;';
    const lines = [[-5, 18, 105, 70], [-5, 78, 105, 30], [10, -5, 85, 105]].map(([x1, y1, x2, y2]) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`).join('');
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;"><div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#0b0508;transform-origin:top"></div><div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#0b0508;transform-origin:bottom"></div></div>
      <div class="eye" style="position:absolute;left:0;right:0;top:50%;height:.5vh;margin-top:-.25vh;background:linear-gradient(90deg,transparent,#fff 45%,#fff 55%,transparent);box-shadow:0 0 2vh #ff6a5a;opacity:0;transform:scaleX(0)"></div>
      <div class="band" style="position:absolute;left:-20%;right:-20%;top:64%;height:17vh;transform:rotate(-6deg);display:flex;align-items:center;justify-content:center;flex-direction:column;background:linear-gradient(90deg,transparent,#2a0a0a 12%,#b3122a 50%,#2a0a0a 88%,transparent);border-top:.5vh solid #ffe9e0;border-bottom:.5vh solid #ffe9e0;box-shadow:0 0 40px rgba(0,0,0,.35)">
        <div class="nm" style="font-size:min(7.2vh,10vw);color:#fff;letter-spacing:.12em;text-shadow:0 4px 0 rgba(60,0,10,.5),0 0 24px rgba(255,120,100,.8);white-space:nowrap">⚔️ 무사 일섬</div>
        <div class="who" style="font-size:min(2.8vh,4.2vw);color:rgba(255,255,255,.92);margin-top:.6vh;white-space:nowrap"></div>
      </div>
      <svg class="sl" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:#fff;stroke-width:.9;stroke-linecap:round;filter:drop-shadow(0 0 .8px #ff3b3b) drop-shadow(0 0 .3px #fff)">${lines}</svg>
      <div class="flash" style="position:absolute;inset:0;background:#fff3ee;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children; ui.band = ui.querySelector('.band'); ui.who = ui.querySelector('.who');
    ui.eye = ui.querySelector('.eye'); ui.flash = ui.querySelector('.flash'); ui.sl = [...ui.querySelectorAll('.sl line')];
    return ui;
  }

  function eyesOn(c, on) {
    const at = c?.char?.faceAt;
    if (on && at && eyes.parent !== at) at.add(eyes);
    else if (!on && eyes.parent) eyes.parent.remove(eyes);
  }
  function hide(c) {
    grp.visible = false; glint.visible = false;
    eyesOn(c, false);
    if (ui) ui.style.display = 'none';
    const cv = getCanvas?.(); if (cv && c?.shifted) { cv.style.transform = ''; c.shifted = false; }
    if (c?.char) c.char.group.visible = c.charVis ?? true;
  }

  // 머리(눈) 자리: 캐릭터 머리 가운데 y 1.17, 반지름 0.16 · 얼굴은 공이 날아갈 쪽(f)
  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < ST.zoom) return; // ❗ 히트스톱: 카메라 그대로
    if (e < ST.stage) { // 얼굴 앞으로 컷 → 스냅 줌(눈만)
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.85; tA.x += sx * 0.05; tA.y += 0.02;
      const fov = e < ST.snap ? 40 : 40 - 22 * ease(lin(e, ST.snap, ST.snap + 0.06)) - 1.5 * lin(e, ST.snap + 0.06, ST.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < ST.land) { // 노을 앞 실루엣: 옆 아래에서, 천천히 다가감
      const k = ease(lin(e, ST.stage, ST.land));
      tA.set(ch.x + sx * (2.6 - 0.7 * k), 0.38 + 0.1 * k, ch.z - f * (1.2 - 0.5 * k));
      tB.set(ch.x + sx * 0.2, 0.8, ch.z + f * 0.4);
      setCam(tA, tB, 42 - 6 * k, 1);
    } else if (e < ST.back) { // 슉슉슉: 공 쪽을 넓게
      tA.set(p[0] + sx * 1.6, p[1] + 0.25, p[2] - f * 0.9);
      tB.set(p[0], p[1], p[2] + f * 0.3);
      setCam(tA, tB, 50, 1);
    } else if (e < ret) { // 공 바로 뒤(앞에 공) · 너머에 등을 보인 친 사람
      const k = ease(lin(e, ST.back, ret));
      tA.set(p[0] + sx * (0.45 - 0.1 * k), p[1] + 0.1, p[2] - f * (0.85 - 0.15 * k));
      tB.set(p[0] + sx * 0.05, p[1] + 0.12, p[2] + f * 1);
      setCam(tA, tB, 46 - 4 * k, 1);
    } else { // 탁구대로 돌아옴
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] - f * 1.0), tB.set(p[0], p[1], p[2] + f * 0.4), 46, k);
    }
    if (c.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * c.shake * 0.05; camera.position.y += (Math.random() - 0.5) * c.shake * 0.05; }
    c.shake *= 0.85;
  }

  return {
    preload() { getBg(); },
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.slashed = 0; c.clicked = false; c.shake = 0; c.shifted = false; c.glinted = false;
      for (const q of leaves) { q.x = rnd(-3, 3); q.y = rnd(0.1, 2.4); q.z = rnd(-2.5, 2.5); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    // 매 프레임 (카메라 계산 다음). c.cam = 카메라를 써도 되나
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= ST.stage && e < ret;
      grp.visible = true;
      // 무대: 친 사람 · 공 · 소품만, 노을 배경
      const gone = onStage && e >= ST.land && e < ST.back; // 슉슉슉 동안 친 사람이 사라짐
      if (onStage && c.cam) {
        stageShow.clear();
        if (!gone) stageShow.add(topOf(c.char.group)); // 무대는 show에 넣은 것을 보이게 하므로, 사라질 땐 빼야 함
        stageShow.add(topOf(ball)); stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.03 + 0.1 * lin(e, ST.stage, ret), 0.1 * Math.sin(e * 0.5), -0.1);
        stageLight.sky.set('#ffb08a'); stageLight.ground.set('#5a1830'); stageLight.hi = 1.5;
        stageLight.sun.set('#ff7a4a'); stageLight.si = 2.6;
        stageLight.sunPos.set(ch.x, 1.2, ch.z + f * 4); stageLight.sunAt.set(ch.x, 0.8, ch.z); // 해를 등진 역광
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;
      floor.visible = leafPts.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);
      // 친 사람: 웅크린 자세(채를 허리에) → 슉슉슉 동안 사라짐 → 공 너머에서 등을 보이며 천천히 채를 거둠
      c.char.group.visible = c.charVis && !gone;
      if (onStage && e < ST.land) c.char.body.position.y = -0.09 * ease(lin(e, ST.stage, ST.stage + 0.3));
      if (onStage && e >= ST.back) {
        ch.set(p[0] - sx * 0.12, 0, p[2] + f * 0.85); // 게임이 다음 프레임에 원래 자리로 되돌림
        const k = ease(lin(e, ST.back, ST.click));
        c.char.arm.rotation.y = 0.95 - 2.3 * k; // 휘두른 끝 → 허리(칼집)로
        c.char.body.position.y = -0.03 * (1 - k);
      }
      // 바람에 날리는 잎
      if (leafPts.visible) {
        const gust = 1 + 2.5 * spike(e, ST.land, 0.02, 0.5, 1);
        for (let i = 0; i < LEAVES; i++) {
          const q = leaves[i];
          q.x += sx * -q.v * dt * gust; q.y -= dt * 0.25; q.ph += q.w * dt;
          if (q.y < 0.02 || Math.abs(q.x) > 3.2) { q.x = sx * rnd(2.4, 3.2); q.y = rnd(0.4, 2.4); q.z = rnd(-2.5, 2.5); }
          leafPos[i * 3] = ch.x + q.x + Math.sin(q.ph) * 0.1; leafPos[i * 3 + 1] = q.y + Math.cos(q.ph) * 0.05; leafPos[i * 3 + 2] = ch.z + q.z;
        }
        leafGeo.attributes.position.needsUpdate = true;
      }
      // 큰 잎: 카메라와 친 사람 사이에서 천천히 떨어져 ST.land에 땅
      hero.visible = onStage && e < ST.land + 0.4;
      if (hero.visible) {
        const k = lin(e, ST.stage, ST.land);
        hero.position.set(ch.x + sx * (1.05 + 0.12 * Math.sin(e * 5)), 1.35 * (1 - k) + 0.02, ch.z - f * 0.35 + 0.06 * Math.cos(e * 4));
        hero.scale.setScalar(0.09);
        hero.material.rotation = Math.sin(e * 4) * 0.8;
        hero.material.opacity = 1 - lin(e, ST.land + 0.1, ST.land + 0.4);
      }
      // 공 빛 · 벤 자국
      core.visible = onStage;
      core.position.set(p[0], p[1], p[2]);
      core.scale.setScalar((c.slashed ? 0.22 : 0.12) * (1 + 0.1 * Math.sin(e * 30)) + 0.25 * spike(e, ST.click, 0.02, 0.3, 1));
      cuts.visible = onStage && c.slashed > 0;
      cuts.position.set(p[0], p[1], p[2]);
      cuts.lookAt(camera.position);
      cutMs.forEach((m, i) => { m.visible = i < c.slashed; m.scale.x = 0.6 + 0.4 * lin(e, ST.slash[i], ST.slash[i] + 0.05) + 0.5 * spike(e, ST.click, 0.02, 0.25, 1); });
      cutMat.color.set(e >= ST.click ? '#ff6a5a' : '#fff4f0');
      cutMat.opacity = 1 - 0.4 * lin(e, ST.click + 0.05, ret);
      // 슉·슉·슉
      while (c.slashed < 3 && e >= ST.slash[c.slashed]) {
        const i = c.slashed++;
        c.shake = 0.9;
        if (i === 0) fx.hit((emit) => emit({ tex: 'puff', n: 6, color: '#2a0a14', size: 0.12, grow: 2.2, life: 0.5, speed: 1, up: 0.4, drag: 3, alpha: 0.6 }), [ch.x, 0.7, ch.z], 2);
        fx.hit((emit) => {
          emit({ tex: 'star4', n: 6, color: ['#ffffff', '#ffd0c8'], size: 0.05, grow: 0.4, life: 0.3, speed: 2.4, up: 0.2, drag: 3, add: true, spin: 9 });
          emit({ tex: 'dot', n: 10, color: ['#ffffff', '#ff8a7a'], size: 0.012, life: 0.35, speed: 3, up: 0.3, g: 3, add: true });
        }, p, 2, f);
      }
      if (e >= ST.click && !c.clicked) { // 찰칵: 벤 자국이 번쩍 + 꽃잎처럼 잎이 터짐
        c.clicked = true; c.shake = 1.2;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff6a5a', size: 0.06, grow: 6, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.05, grow: 4.5, life: 0.3, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#ff8a7a'], size: 0.05, grow: 0.5, life: 0.45, speed: 2.6, up: 0.4, drag: 2.5, add: true, spin: 6 });
        }, p, 2, f);
      }
      eyesOn(c, e >= ST.zoom - 0.02 && e < ST.stage); // 날카로운 눈 (스냅 줌 동안만)
      // 눈 번뜩 (얼굴 클로즈업)
      glint.visible = e >= ST.glint - 0.03 && e < ST.stage;
      if (glint.visible) {
        head(c, tA);
        glint.position.set(tA.x - 0.06 * sx, tA.y + 0.01, tA.z + f * 0.17);
        const s = 0.07 * spike(e, ST.glint, 0.03, 0.15, 1);
        glint.scale.setScalar(Math.max(0.001, s));
        glint.material.rotation = e * 3;
      }
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, ST.zoom, ST.zoom + 0.2)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;
      // 눈 칼빛: 번뜩 순간 화면을 가로지르는 가는 빛
      const ek = spike(e, ST.glint, 0.04, 0.16, 1);
      o.eye.style.opacity = ek.toFixed(2); o.eye.style.transform = `scaleX(${(0.2 + 0.8 * lin(e, ST.glint - 0.04, ST.glint + 0.03)).toFixed(2)})`;
      // 필살기 띠: 웅크린 동안
      const b0 = ST.stage + 0.12, b1 = ST.land - 0.08;
      const inK = ease(lin(e, b0, b0 + 0.22)), outK = ease(lin(e, b1 - 0.2, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-6deg) translateX(${(1 - inK) * 120 - outK * 120 - (e - b0) * 5}%)`;
      // 베기 선: 0.06초에 그어지고 0.35초 동안 사라짐
      o.sl.forEach((l, i) => {
        const s0 = ST.slash[i];
        l.style.strokeDashoffset = (100 * (1 - lin(e, s0, s0 + 0.06))).toFixed(1);
        l.style.opacity = (e < s0 ? 0 : 1 - lin(e, s0 + 0.1, s0 + 0.45)).toFixed(2);
      });
      // 번쩍: 무대로 컷 · 찰칵 · 탁구대로 돌아옴
      o.flash.style.opacity = Math.max(spike(e, ST.zoom, 0.01, 0.12, 0.6), spike(e, ST.stage, 0.05, 0.2, 0.85), spike(e, ST.click, 0.02, 0.2, 0.6), spike(e, ret, 0.06, 0.22, 0.75)).toFixed(2);
      // 슉! 순간 화면이 베인 듯 살짝 어긋났다 붙음 (캔버스만 옮김, 다시 그리지 않음)
      const cv = getCanvas?.();
      if (cv) {
        let sh = 0;
        ST.slash.forEach((s0, i) => { if (e >= s0 && e < s0 + 0.07) sh = (i % 2 ? -1 : 1) * 1.2; });
        if (sh) { cv.style.transform = `translate(${sh}vh, ${-sh * 0.5}vh)`; c.shifted = true; } else if (c.shifted) { cv.style.transform = ''; c.shifted = false; }
      }
    },
  };
}

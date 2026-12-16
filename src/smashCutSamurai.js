// ⚔️ 전설 스매시 '천뢰일섬(天雷一閃)' 컷신 (리뉴얼 — 수묵·핏빛 보름달·사선 컷인·흑백 임팩트 프레임).
// smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 ST (D = 3.2초, 공 출발 = D, audio.js 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 얼굴 앞으로 컷(사선 컷인 프레임) → 0.2 스냅 줌(화각 40° → 14°, 붉은 안광) → 0.32 눈 번뜩
//   → 0.5 '컷' 핏빛 보름달 & 검은 대나무 무대: 로우·더치 앵글 웅크림 + 수묵 낙관 '一閃' 컷인 띠 + 먹물 파동 → 1.45 단풍잎 착지
//   → 1.45/1.57/1.69 흑백 임팩트 프레임 + 붓터치 검기 3연베기(화면 대각선 절단 어긋남) + 3D 검기 호 → 1.8 공 너머 등 돌린 납도 실루엣
//   → 2.42 '찰칵' 붉은 임팩트 + 검기 폭발 → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/samurai.webp) 우선, 없으면 고밀도 코드 수묵 배경 · 검기/컷인은 CSS+SVG
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const ST = { zoom: 0.15, snap: 0.2, glint: 0.32, stage: 0.5, land: 1.45, slash: [1.45, 1.57, 1.69], back: 1.8, click: 2.42 };
const LEAVES = 56;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 단풍잎 그림 (5갈래 뾰족 단풍잎)
function leafTex() {
  return canvasTex(64, 64, (g, w) => {
    g.translate(w / 2, w / 2 + 4);
    g.fillStyle = '#ffffff';
    g.beginPath();
    const pts = [
      [0, -28], [6, -12], [22, -16], [13, -3], [26, 5], [10, 9],
      [14, 19], [2, 13], [0, 22], [-2, 13], [-14, 19], [-10, 9],
      [-26, 5], [-13, -3], [-22, -16], [-6, -12],
    ];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  });
}

// 3D 붓터치 검기 호 텍스처 (양 끝이 날카롭게 찢어지는 초승달 검기)
function slashArcTex() {
  return canvasTex(512, 128, (g, w, h) => {
    const cy = h * 0.5;
    // 붉은 외곽 광채
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,30,45,0)');
    gr.addColorStop(0.2, 'rgba(255,40,55,0.85)');
    gr.addColorStop(0.5, 'rgba(255,140,120,1)');
    gr.addColorStop(0.8, 'rgba(255,40,55,0.85)');
    gr.addColorStop(1, 'rgba(255,30,45,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(10, cy + 16);
    g.quadraticCurveTo(w * 0.5, cy - 42, w - 10, cy + 12);
    g.quadraticCurveTo(w * 0.5, cy - 8, 10, cy + 16);
    g.fill();
    // 하얀 날카로운 심지
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(36, cy + 8);
    g.quadraticCurveTo(w * 0.5, cy - 28, w - 36, cy + 6);
    g.quadraticCurveTo(w * 0.5, cy - 12, 36, cy + 8);
    g.fill();
    // 붓 갈필 스플래터
    g.fillStyle = 'rgba(255,220,210,0.8)';
    for (let i = 0; i < 18; i++) {
      const x = rnd(50, w - 50);
      const t = (x - w * 0.5) / (w * 0.5);
      const y = cy - 18 * (1 - t * t) + rnd(-10, 12);
      g.fillRect(x, y, rnd(4, 14), rnd(1.2, 2.8));
    }
  });
}

export function createSamuraiCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 땅: 수묵 먹물 바닥 + 붉은 기운 원형 파동 (친 사람 둘레)
  const floorTex = canvasTex(512, 512, (g, w) => {
    const cx = w / 2, cy = w / 2;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, cx);
    gr.addColorStop(0, 'rgba(90,18,28,0.95)');
    gr.addColorStop(0.45, 'rgba(34,8,16,0.92)');
    gr.addColorStop(0.82, 'rgba(14,4,10,0.65)');
    gr.addColorStop(1, 'rgba(10,3,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 수묵 원형 붓터치(엔소)
    g.strokeStyle = 'rgba(220,45,55,0.45)';
    g.lineWidth = 10;
    g.beginPath(); g.arc(cx, cy, w * 0.28, 0.2, Math.PI * 1.88); g.stroke();
    g.strokeStyle = 'rgba(255,190,170,0.28)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, w * 0.34, 0.9, Math.PI * 2.5); g.stroke();
    // 억새/풀 결
    g.strokeStyle = 'rgba(8,2,6,0.65)'; g.lineWidth = 3;
    for (let i = 0; i < 160; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(30, w * 0.44);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-8, 8), y - rnd(8, 22)); g.stroke();
    }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.8, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  // 발밑 먹물·붉은 기운 파동 고리 (웅크림~발도 때 회전하며 퍼짐)
  const auraTex = canvasTex(256, 256, (g, w) => {
    const cx = w / 2;
    g.strokeStyle = 'rgba(255,70,70,0.9)'; g.lineWidth = 8;
    g.beginPath(); g.arc(cx, cx, cx * 0.78, 0.1, Math.PI * 1.45); g.stroke();
    g.strokeStyle = 'rgba(255,235,220,0.85)'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cx, cx * 0.62, Math.PI * 0.6, Math.PI * 1.9); g.stroke();
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: auraTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  aura.rotation.x = -Math.PI / 2;
  grp.add(aura);

  // 바람에 날리는 단풍잎 (점 하나 = 그리기 한 번)
  const lt = leafTex();
  const leafPos = new Float32Array(LEAVES * 3);
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leafPts = new THREE.Points(leafGeo, new THREE.PointsMaterial({ map: lt, color: '#ff3b2f', size: 0.072, transparent: true, depthWrite: false, opacity: 0.96 }));
  leafPts.frustumCulled = false;
  grp.add(leafPts);
  const leaves = [];
  for (let i = 0; i < LEAVES; i++) leaves.push({ x: rnd(-3.4, 3.4), y: rnd(0.1, 2.5), z: rnd(-2.8, 2.8), v: rnd(0.7, 1.7), w: rnd(1.2, 3.4), ph: rnd(0, 6) });

  // 큰 단풍잎 하나: 카메라 앞을 슬로모션으로 떨어져 땅에 닿는 순간 일섬!
  const hero = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt, color: '#ff2b2b', transparent: true, depthWrite: false }));
  grp.add(hero);

  // 공에 남는 3D 붓터치 검기 호 3개 (얇은 직선 대신 초승달 곡선 검기)
  const arcTex = slashArcTex();
  const cutMat = new THREE.MeshBasicMaterial({ map: arcTex, color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cutGeo = new THREE.PlaneGeometry(0.68, 0.19);
  const cuts = new THREE.Group();
  const cutRot = [0.52, -0.68, 0.08];
  const cutMs = cutRot.map((r) => { const m = new THREE.Mesh(cutGeo, cutMat); m.rotation.z = r; cuts.add(m); return m; });
  grp.add(cuts);

  // 눈 번뜩(이중 안광) · 공 붉은 핵
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('star4'), color: '#fff2f0', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  glint.renderOrder = 21;
  root.add(glint);
  const glintRed = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ff2438', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  glintRed.renderOrder = 20;
  root.add(glintRed);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ff4248', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(core);

  // 🔍 스냅 줌 동안 얼굴에 '날카로운 눈 + 붉은 안광' 덧그림
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f6f2ee'; g.fillRect(0, 0, 512, 512);
    // 위쪽 드리운 그림자(결연한 인상)
    const sh = g.createLinearGradient(0, 120, 0, 240);
    sh.addColorStop(0, 'rgba(20,8,16,0.38)'); sh.addColorStop(1, 'rgba(20,8,16,0)');
    g.fillStyle = sh; g.fillRect(0, 120, 512, 120);
    g.translate(0, 46);
    for (const [x, d] of [[156, 1], [356, -1]]) {
      // 날카로운 눈매
      g.fillStyle = '#140c10';
      g.beginPath();
      g.moveTo(x - 56 * d, 194);
      g.quadraticCurveTo(x - 4 * d, 180, x + 52 * d, 224);
      g.quadraticCurveTo(x - 4 * d, 238, x - 56 * d, 194);
      g.fill();
      // 붉은 동공
      g.fillStyle = '#e81e32';
      g.beginPath(); g.arc(x + 2 * d, 210, 13, 0, Math.PI * 2); g.fill();
      // 하얀 안광 점
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x + 6 * d, 207, 5.5, 0, Math.PI * 2); g.fill();
      // 강렬한 붓 눈썹
      g.strokeStyle = '#140c10'; g.lineWidth = 15; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 58 * d, 152); g.lineTo(x + 48 * d, 188); g.stroke();
    }
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/samurai.webp) 우선 로드, 없으면 고밀도 수묵·핏빛 보름달·대나무 숲 코드 배경 ──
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
    img.src = '/smash-bg/samurai.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      // 1) 깊은 남보라 → 핏빛 자주 → 주홍 노을 하늘
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0b0416');
      sky.addColorStop(0.28, '#2b0922');
      sky.addColorStop(0.56, '#7a1228');
      sky.addColorStop(0.78, '#c92d2c');
      sky.addColorStop(1, '#f48e48');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);

      // 2) 거대한 핏빛 보름달 & 이중 광채
      const mx = w * 0.5, my = h * 0.56, mr = 165;
      const halo = g.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.5);
      halo.addColorStop(0, 'rgba(255,210,160,0.85)');
      halo.addColorStop(0.32, 'rgba(235,55,48,0.52)');
      halo.addColorStop(0.7, 'rgba(130,15,30,0.18)');
      halo.addColorStop(1, 'rgba(40,5,15,0)');
      g.fillStyle = halo; g.fillRect(0, 0, w, h);

      const moon = g.createRadialGradient(mx - 20, my - 25, 10, mx, my, mr);
      moon.addColorStop(0, '#fff0c8');
      moon.addColorStop(0.35, '#ff5938');
      moon.addColorStop(0.85, '#c41422');
      moon.addColorStop(1, '#8c0a18');
      g.fillStyle = moon;
      g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();

      // 달 표면 먹물 크레이터 음영
      g.save();
      g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.clip();
      g.fillStyle = 'rgba(65,6,18,0.22)';
      for (const [dx, dy, r] of [[-45, -30, 52], [38, 12, 64], [-10, 58, 44], [58, -50, 36]]) {
        g.beginPath(); g.arc(mx + dx, my + dy, r, 0, Math.PI * 2); g.fill();
      }
      g.restore();

      // 달을 가르는 수묵 구름 띠
      for (const [y, hh, a] of [[my - 48, 14, 0.32], [my + 18, 22, 0.42], [my + 76, 18, 0.28]]) {
        const cg = g.createLinearGradient(w * 0.12, y, w * 0.88, y);
        cg.addColorStop(0, 'rgba(24,4,14,0)');
        cg.addColorStop(0.25, `rgba(24,4,14,${a})`);
        cg.addColorStop(0.75, `rgba(38,8,20,${a})`);
        cg.addColorStop(1, 'rgba(24,4,14,0)');
        g.fillStyle = cg;
        g.beginPath(); g.roundRect(w * 0.12, y, w * 0.76, hh, hh / 2); g.fill();
      }

      // 3) 겹겹이 쌓인 수묵 산맥
      for (const [y0, col, amp, fr] of [[0.73, '#4c1124', 58, 0.0055], [0.81, '#2a0818', 44, 0.011], [0.89, '#12030c', 28, 0.018]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 14) {
          g.lineTo(x, h * y0 - Math.abs(Math.sin(x * fr + y0 * 11)) * amp - Math.sin(x * fr * 3.1) * amp * 0.22);
        }
        g.lineTo(w, h); g.fill();
      }

      // 4) 좌우 가장자리 검은 대나무 숲 실루엣 (가운데는 비워 둠)
      const drawBamboo = (bx, lean, thick, col) => {
        g.strokeStyle = col; g.lineWidth = thick; g.lineCap = 'butt';
        let x = bx, y = h;
        for (let seg = 0; seg < 7; seg++) {
          const nx = x + lean * (seg + 1) * 1.6, ny = y - h * 0.155;
          g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
          // 대나무 마디
          g.strokeStyle = 'rgba(255,140,110,0.22)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(nx - thick * 0.6, ny); g.lineTo(nx + thick * 0.6, ny); g.stroke();
          g.strokeStyle = col; g.lineWidth = thick;
          // 잎 클러스터
          if (seg >= 2 && seg % 2 === 0) {
            g.fillStyle = col;
            for (let k = 0; k < 4; k++) {
              const ang = (lean >= 0 ? -0.4 : Math.PI + 0.4) + (k - 1.5) * 0.34;
              g.save(); g.translate(nx, ny); g.rotate(ang);
              g.beginPath(); g.ellipse(24, 0, 26, 4.2, 0, 0, Math.PI * 2); g.fill();
              g.restore();
            }
          }
          x = nx; y = ny;
        }
      };
      for (const [bx, lean, thick, col] of [
        [36, 1.4, 15, '#090208'], [96, 2.2, 11, '#12040e'], [152, 0.8, 8, '#1d0714'], [205, 2.5, 6, '#2a0919'],
        [w - 38, -1.5, 16, '#090208'], [w - 102, -2.1, 11, '#12040e'], [w - 158, -1.0, 8, '#1d0714'], [w - 210, -2.4, 6, '#2a0919'],
      ]) drawBamboo(bx, lean, thick, col);

      // 5) 바닥 붉은 안개 & 억새 실루엣
      const mist = g.createLinearGradient(0, h * 0.78, 0, h);
      mist.addColorStop(0, 'rgba(220,50,45,0)');
      mist.addColorStop(0.6, 'rgba(180,30,40,0.22)');
      mist.addColorStop(1, 'rgba(12,3,10,0.92)');
      g.fillStyle = mist; g.fillRect(0, h * 0.78, w, h * 0.22);

      g.strokeStyle = '#090208'; g.lineWidth = 2.6;
      for (let x = 0; x < w; x += 6) {
        const edge = Math.abs(x - w / 2) / (w / 2);
        const hh = rnd(18, 52 + edge * 55);
        g.beginPath(); g.moveTo(x, h);
        g.quadraticCurveTo(x + rnd(-10, 14), h - hh * 0.55, x + rnd(6, 28), h - hh);
        g.stroke();
      }
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#4c1124');

  // ── 화면 위 2D: 영화 띠 · 페르소나5 사선 눈 컷인 프레임 · 수묵 낙관 타이틀 띠 · 붓터치 검기 3개 · 임팩트 번쩍 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-samurai';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    // 양 끝이 날카롭게 찢어지는 붓터치 검기 곡선 3개 (단순 직선 대신 볼륨감 있는 곡선 패스)
    const slashPaths = [
      'M -6 22 Q 48 40 106 72 Q 48 47 -6 24 Z',
      'M -6 80 Q 52 54 106 24 Q 52 62 -6 83 Z',
      'M 12 -6 Q 54 48 86 106 Q 46 52 9 -6 Z',
    ];
    const slashSvg = slashPaths.map((d, i) => `
      <g class="sg" data-i="${i}" style="opacity:0">
        <path d="${d}" fill="#ff1e32" style="filter:drop-shadow(0 0 1.4px #ff1e32) drop-shadow(0 0 3px #900014)"/>
        <path d="${d}" fill="#ffffff" transform="scale(0.96 0.96) translate(2 2)"/>
      </g>`).join('');

    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#070205;transform-origin:top;box-shadow:0 2px 18px rgba(0,0,0,.6)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#070205;transform-origin:bottom;box-shadow:0 -2px 18px rgba(0,0,0,.6)"></div>
      </div>
      <!-- 페르소나 5 스타일 사선 눈 컷인 프레임 (0.15~0.50) -->
      <div class="diag" style="position:absolute;inset:0;opacity:0;">
        <div style="position:absolute;left:-15%;right:-15%;top:-8vh;height:28vh;background:linear-gradient(180deg,#080206 78%,rgba(195,18,38,.95) 95%,#fff 100%);transform:rotate(-5.5deg);transform-origin:center;box-shadow:0 8px 32px rgba(0,0,0,.75)"></div>
        <div style="position:absolute;left:-15%;right:-15%;bottom:-8vh;height:28vh;background:linear-gradient(0deg,#080206 78%,rgba(195,18,38,.95) 95%,#fff 100%);transform:rotate(-5.5deg);transform-origin:center;box-shadow:0 -8px 32px rgba(0,0,0,.75)"></div>
        <div style="position:absolute;inset:0;background:repeating-linear-gradient(-5.5deg,transparent 0,transparent 14px,rgba(255,40,60,.09) 14px,rgba(255,40,60,.09) 16px)"></div>
      </div>
      <!-- 눈 안광 칼빛 -->
      <div class="eye" style="position:absolute;left:-10%;right:-10%;top:50%;height:1vh;margin-top:-.5vh;background:linear-gradient(90deg,transparent,#ff2438 25%,#ffffff 50%,#ff2438 75%,transparent);box-shadow:0 0 2.6vh #ff2438,0 0 .8vh #fff;opacity:0;transform:rotate(-5.5deg) scaleX(0)"></div>
      <!-- 수묵 낙관 + 사선 필살기 띠 -->
      <div class="band" style="position:absolute;left:-12%;right:-12%;top:62%;height:18vh;transform:rotate(-5.5deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#0c0308 16%,#7a0c1d 44%,#b81228 54%,#0c0308 84%,transparent 96%);border-top:.55vh solid #ffdfd6;border-bottom:.35vh solid #ff4050;box-shadow:0 12px 44px rgba(0,0,0,.65);opacity:0">
        <div style="width:7.6vh;height:7.6vh;border:.45vh solid #ff2a3a;background:rgba(160,10,24,.92);color:#fff5f0;display:flex;align-items:center;justify-content:center;font-size:3.2vh;line-height:1;letter-spacing:-.04em;transform:rotate(5deg);box-shadow:0 0 18px rgba(255,40,60,.75),inset 0 0 8px rgba(0,0,0,.4);flex-shrink:0">一閃</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(6.6vh,8.4vw);color:#ffffff;letter-spacing:.1em;line-height:1;text-shadow:0 .5vh 0 #2b040a,0 0 2.4vh rgba(255,70,80,.95);white-space:nowrap">천뢰일섬(天雷一閃)</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#ffd8ce;margin-top:.4vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.8)"></div>
        </div>
      </div>
      <!-- 붓터치 3연 검기 SVG -->
      <svg class="sl" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">${slashSvg}</svg>
      <!-- 화면 붉은 비네트(납도 긴장감) -->
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(160,8,24,.75);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff4f0;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.diag = ui.querySelector('.diag');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.eye = ui.querySelector('.eye');
    ui.vig = ui.querySelector('.vig');
    ui.flash = ui.querySelector('.flash');
    ui.sg = [...ui.querySelectorAll('.sg')];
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
    grp.visible = false; glint.visible = false; glintRed.visible = false;
    eyesOn(c, false);
    camera.up.set(0, 1, 0);
    if (ui) ui.style.display = 'none';
    resetCanvas(c);
    if (c?.char) c.char.group.visible = c.charVis ?? true;
  }

  // 머리(눈) 자리: 캐릭터 머리 가운데 y 1.17, 반지름 0.16 · 얼굴은 공이 날아갈 쪽(f)
  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < ST.zoom) { camera.up.set(0, 1, 0); return; } // ❗ 히트스톱: 카메라 그대로
    if (e < ST.stage) { // 얼굴 앞으로 컷 → 초근접 스냅 줌(더치 앵글)
      camera.up.set(sx * -0.09, 1, 0).normalize();
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.82; tA.x += sx * 0.04; tA.y += 0.015;
      const fov = e < ST.snap ? 38 : 38 - 24 * easeOut(lin(e, ST.snap, ST.snap + 0.055)) - 1.5 * lin(e, ST.snap + 0.055, ST.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < ST.land) { // 핏빛 보름달 앞 로우·더치 앵글: 극적인 올려다보기 + 천천히 궤도 이동
      const k = ease(lin(e, ST.stage, ST.land));
      camera.up.set(sx * (0.11 - 0.04 * k), 1, 0).normalize();
      tA.set(ch.x + sx * (2.55 - 0.85 * k), 0.28 + 0.12 * k, ch.z - f * (1.25 - 0.55 * k));
      tB.set(ch.x + sx * 0.15, 0.86, ch.z + f * 0.45);
      setCam(tA, tB, 40 - 7 * k, 1);
    } else if (e < ST.back) { // 슉슉슉: 공을 중심으로 넓고 날카롭게
      camera.up.set(sx * -0.06, 1, 0).normalize();
      tA.set(p[0] + sx * 1.55, p[1] + 0.2, p[2] - f * 0.92);
      tB.set(p[0], p[1], p[2] + f * 0.3);
      setCam(tA, tB, 52, 1);
    } else if (e < ret) { // 공 바로 뒤(앞에 공) · 너머에 등을 보인 납도 실루엣
      camera.up.set(0, 1, 0);
      const k = ease(lin(e, ST.back, ret));
      const cl = spike(e, ST.click, 0.02, 0.18, 1);
      tA.set(p[0] + sx * (0.44 - 0.12 * k), p[1] + 0.08, p[2] - f * (0.86 - 0.18 * k));
      tB.set(p[0] + sx * 0.04, p[1] + 0.12, p[2] + f * 1.05);
      setCam(tA, tB, 45 - 5 * k - 3.5 * cl, 1);
    } else { // 탁구대로 돌아옴 (출발 0.3초 전 완전 복구)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] - f * 1.0), tB.set(p[0], p[1], p[2] + f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.06;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.06;
    }
    c.shake *= 0.84;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); }, // light = 그림 파일만 받기 (🎒 matchPrep 카운트다운 중) · 아니면 그림까지 준비해서 돌려줌
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.slashed = 0; c.clicked = false; c.shake = 0; c.shifted = false; c.filtered = false; c.glinted = false;
      for (const q of leaves) { q.x = rnd(-3.4, 3.4); q.y = rnd(0.1, 2.5); q.z = rnd(-2.8, 2.8); }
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
      const gone = onStage && e >= ST.land && e < ST.back; // 슉슉슉 동안 친 사람이 사라짐

      if (onStage && c.cam) {
        stageShow.clear();
        if (!gone) stageShow.add(topOf(c.char.group));
        stageShow.add(topOf(ball)); stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.04 + 0.12 * lin(e, ST.stage, ret), 0.08 * Math.sin(e * 0.6), -0.08);
        stageLight.sky.set('#ff9b7a'); stageLight.ground.set('#3d0d1c'); stageLight.hi = 1.45;
        stageLight.sun.set('#ff5538'); stageLight.si = 2.8;
        stageLight.sunPos.set(ch.x, 1.3, ch.z + f * 4.2); stageLight.sunAt.set(ch.x, 0.8, ch.z); // 핏빛 달 역광
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;

      floor.visible = leafPts.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);

      // 발밑 수묵·붉은 파동 고리
      aura.visible = onStage && e < ST.land + 0.15;
      if (aura.visible) {
        const ak = lin(e, ST.stage, ST.land);
        aura.position.set(ch.x, 0.008, ch.z);
        aura.rotation.z = e * 1.8;
        aura.scale.setScalar(0.55 + 0.75 * easeOut(ak));
        aura.material.opacity = (0.75 * Math.sin(ak * Math.PI * 0.9) + 0.15) * (1 - lin(e, ST.land - 0.05, ST.land + 0.15));
      }

      // 친 사람: 웅크린 발도 자세 → 슉슉슉 동안 사라짐 → 공 너머에서 등을 보이며 천천히 채를 거둠
      c.char.group.visible = c.charVis && !gone;
      if (onStage && e < ST.land) c.char.body.position.y = -0.11 * ease(lin(e, ST.stage, ST.stage + 0.25));
      if (onStage && e >= ST.back) {
        ch.set(p[0] - sx * 0.12, 0, p[2] + f * 0.85);
        const k = ease(lin(e, ST.back, ST.click));
        c.char.arm.rotation.y = 0.98 - 2.35 * k; // 휘두른 끝 → 허리(칼집)로
        c.char.body.position.y = -0.04 * (1 - k);
      }

      // 바람에 날리는 단풍잎
      if (leafPts.visible) {
        const gust = 1 + 3.2 * spike(e, ST.land, 0.02, 0.55, 1) + 2.2 * spike(e, ST.click, 0.02, 0.35, 1);
        for (let i = 0; i < LEAVES; i++) {
          const q = leaves[i];
          q.x += sx * -q.v * dt * gust; q.y -= dt * 0.26; q.ph += q.w * dt;
          if (q.y < 0.02 || Math.abs(q.x) > 3.5) { q.x = sx * rnd(2.5, 3.4); q.y = rnd(0.4, 2.5); q.z = rnd(-2.8, 2.8); }
          leafPos[i * 3] = ch.x + q.x + Math.sin(q.ph) * 0.12;
          leafPos[i * 3 + 1] = q.y + Math.cos(q.ph) * 0.06;
          leafPos[i * 3 + 2] = ch.z + q.z;
        }
        leafGeo.attributes.position.needsUpdate = true;
      }

      // 히어로 단풍잎: 카메라 앞을 슬로모션으로 떨어져 ST.land에 닿음
      hero.visible = onStage && e < ST.land + 0.35;
      if (hero.visible) {
        const k = lin(e, ST.stage, ST.land);
        hero.position.set(ch.x + sx * (1.02 + 0.14 * Math.sin(e * 4.5)), 1.38 * (1 - k) + 0.03, ch.z - f * 0.36 + 0.07 * Math.cos(e * 3.8));
        hero.scale.setScalar(0.115);
        hero.material.rotation = Math.sin(e * 3.8) * 0.95;
        hero.material.opacity = 1 - lin(e, ST.land + 0.08, ST.land + 0.35);
      }

      // 공 빛 · 3D 붓터치 검기 호 3개
      core.visible = onStage;
      core.position.set(p[0], p[1], p[2]);
      core.scale.setScalar((c.slashed ? 0.26 : 0.13) * (1 + 0.12 * Math.sin(e * 34)) + 0.36 * spike(e, ST.click, 0.02, 0.32, 1));
      cuts.visible = onStage && c.slashed > 0;
      cuts.position.set(p[0], p[1], p[2]);
      cuts.lookAt(camera.position);
      cutMs.forEach((m, i) => {
        m.visible = i < c.slashed;
        const sk = easeOut(lin(e, ST.slash[i], ST.slash[i] + 0.06));
        const cl = spike(e, ST.click, 0.02, 0.28, 1);
        m.scale.set(0.55 + 0.65 * sk + 0.65 * cl, 0.7 + 0.45 * sk + 0.5 * cl, 1);
      });
      cutMat.color.set(e >= ST.click ? '#ff3a44' : '#fff2ee');
      cutMat.opacity = 1 - 0.35 * lin(e, ST.click + 0.08, ret);

      // 슉·슉·슉
      while (c.slashed < 3 && e >= ST.slash[c.slashed]) {
        const i = c.slashed++;
        c.shake = 1.25;
        if (i === 0) fx.hit((emit) => emit({ tex: 'puff', n: 8, color: '#1a040c', size: 0.14, grow: 2.5, life: 0.55, speed: 1.2, up: 0.45, drag: 3, alpha: 0.75 }), [ch.x, 0.7, ch.z], 2);
        fx.hit((emit) => {
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#ffbfc0'], size: 0.06, grow: 0.45, life: 0.32, speed: 2.8, up: 0.25, drag: 3, add: true, spin: 10 });
          emit({ tex: 'dot', n: 14, color: ['#ffffff', '#ff4048', '#ff9a8a'], size: 0.014, life: 0.4, speed: 3.4, up: 0.35, g: 3, add: true });
        }, p, 2, f);
      }

      if (e >= ST.click && !c.clicked) { // 찰칵: 검기 폭발 + 붉은 고리 파열
        c.clicked = true; c.shake = 1.5;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff2838', size: 0.07, grow: 7.5, life: 0.42, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.055, grow: 5.5, life: 0.32, speed: 0, up: 0, add: true, wait: 0.035 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ff5a5a', '#ffd0c8'], size: 0.06, grow: 0.55, life: 0.48, speed: 3.0, up: 0.45, drag: 2.4, add: true, spin: 7 });
        }, p, 2, f);
      }

      eyesOn(c, e >= ST.zoom - 0.02 && e < ST.stage);

      // 눈 번뜩 (이중 안광)
      const gOn = e >= ST.glint - 0.03 && e < ST.stage;
      glint.visible = glintRed.visible = gOn;
      if (gOn) {
        head(c, tA);
        const gx = tA.x - 0.055 * sx, gy = tA.y + 0.012, gz = tA.z + f * 0.175;
        const s = 0.095 * spike(e, ST.glint, 0.025, 0.16, 1);
        glint.position.set(gx, gy, gz);
        glint.scale.setScalar(Math.max(0.001, s));
        glint.material.rotation = e * 4;
        glintRed.position.set(gx, gy, gz - f * 0.005);
        glintRed.scale.setScalar(Math.max(0.001, s * 1.9));
      }

      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, ST.zoom, ST.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      // 페르소나 5 스타일 사선 눈 컷인 프레임 (0.15~0.50)
      const dk = easeOut(lin(e, ST.zoom, ST.zoom + 0.07)) * (1 - lin(e, ST.stage - 0.04, ST.stage));
      o.diag.style.opacity = (e >= ST.zoom && e < ST.stage ? dk : 0).toFixed(2);

      // 눈 칼빛: 번뜩 순간 화면을 사선으로 가르는 강렬한 빛
      const ek = spike(e, ST.glint, 0.03, 0.16, 1);
      o.eye.style.opacity = ek.toFixed(2);
      o.eye.style.transform = `rotate(-5.5deg) scaleX(${(0.15 + 0.95 * easeOut(lin(e, ST.glint - 0.03, ST.glint + 0.03))).toFixed(2)})`;

      // 수묵 낙관 필살기 띠: 웅크린 동안 빠르고 날카롭게 꽂혔다 빠짐
      const b0 = ST.stage + 0.08, b1 = ST.land - 0.06;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-5.5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // 붓터치 검기 3개: 0.05초 만에 찢어지듯 등장 → 0.38초 동안 잔상
      o.sg.forEach((g, i) => {
        const s0 = ST.slash[i];
        if (e < s0 || e > s0 + 0.45) { g.style.opacity = '0'; return; }
        const inS = easeOut(lin(e, s0, s0 + 0.055));
        const op = 1 - lin(e, s0 + 0.09, s0 + 0.45);
        g.style.opacity = op.toFixed(2);
        g.style.transformOrigin = '50% 50%';
        g.style.transform = `scaleX(${(0.3 + 0.78 * inS).toFixed(2)}) scaleY(${(1.25 - 0.25 * inS).toFixed(2)})`;
      });

      // 납도 긴장감 붉은 비네트
      const vk = lin(e, ST.back, ST.click) * (1 - lin(e, ret - 0.1, ret));
      o.vig.style.opacity = (0.75 * vk + 0.55 * spike(e, ST.click, 0.02, 0.22, 1)).toFixed(2);

      // 번쩍: 컷 전환 · 첫 베기 · 찰칵 · 탁구대 복귀
      o.flash.style.opacity = Math.max(
        spike(e, ST.zoom, 0.01, 0.1, 0.55),
        spike(e, ST.stage, 0.04, 0.18, 0.9),
        spike(e, ST.click, 0.015, 0.22, 0.72),
        spike(e, ret, 0.05, 0.2, 0.8),
      ).toFixed(2);

      // 슉! 흑백 먹물 임팩트 프레임 + 화면 대각선 절단 어긋남 (CSS만 건드려 GPU 부하 0)
      const cv = getCanvas?.();
      if (cv) {
        let sh = 0;
        let filt = '';
        if (e >= ST.slash[0] && e < ST.slash[0] + 0.055) filt = 'contrast(2.6) grayscale(1) invert(1)';
        else if (e >= ST.slash[2] && e < ST.slash[2] + 0.045) filt = 'contrast(2.4) grayscale(1)';
        else if (e >= ST.click && e < ST.click + 0.05) filt = 'contrast(2.1) saturate(2.4)';
        ST.slash.forEach((s0, i) => { if (e >= s0 && e < s0 + 0.075) sh = (i % 2 ? -1 : 1) * 1.6; });
        if (sh) {
          cv.style.transform = `translate(${sh}vh, ${-sh * 0.55}vh) skewX(${(-sh * 1.4).toFixed(2)}deg)`;
          c.shifted = true;
        } else if (c.shifted) {
          cv.style.transform = '';
          c.shifted = false;
        }
        if (filt) {
          cv.style.filter = filt;
          c.filtered = true;
        } else if (c.filtered) {
          cv.style.filter = '';
          c.filtered = false;
        }
      }
    },
  };
}

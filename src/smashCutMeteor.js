// ☄️ 전설 스매시 '별의 심판' 컷신 (인피니티 워 타이탄 행성 분쇄·운석 투척 오마주). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_M (D = 3.2초, 공 출발 = D, audio.js meteor 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 얼굴 스냅 줌(보라빛 광채 눈동자 + 손/채 보라 보석 에너지 점화)
//   → 0.48 붉은 황무지 행성 무대(/smash-bg/meteor.webp 우선, 없으면 코드 배경): 로우 앵글 · 하늘을 채운 거대 3D 위성 · 팔을 뻗어 보라 에너지 광선 조사 → 행성 표면 보라빛 균열 + 하단 사선 띠 '☄️ 별의 심판'
//   → 1.38 💥 행성 겉면 산산조각(흑백/보라 임팩트 프레임 + 3D 거대 암석 파편 18개 뜯겨 나와 중력장 부유)
//   → 1.88 ☄️ 끌어내려 투척(팔을 아래로 묵직하게 내리꽂음 → 암석 파편들이 대기권 화염 운석우로 변해 쇄도)
//   → 2.18 '☄️ 심판!!' 화염·보라 임팩트 프레임 + 핵심 운석(= 탁구공) 폭발 점화
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 운석처럼 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/meteor.webp) 우선 · 띠/섬광/임팩트는 CSS
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_M = { zoom: 0.15, snap: 0.22, stage: 0.48, beam: 0.62, shatter: 1.38, throwAt: 1.88, hit: 2.18 };
const DUST = 70;
const CHUNKS = 18;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 행성 표면을 가르는 보라빛 힘의 균열 텍스처
function crackShellTex() {
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      let x = rnd(20, w - 20), y = rnd(20, h - 20);
      const pts = [[x, y]];
      for (let k = 0; k < 6; k++) { x += rnd(-46, 46); y += rnd(-34, 34); pts.push([x, y]); }
      // 바깥 보라 글로우
      g.strokeStyle = 'rgba(186,62,255,0.85)'; g.lineWidth = rnd(7, 13);
      g.beginPath(); pts.forEach(([px, py], idx) => g[idx ? 'lineTo' : 'moveTo'](px, py)); g.stroke();
      // 안쪽 하얀 보라 코어
      g.strokeStyle = 'rgba(255,225,255,0.98)'; g.lineWidth = rnd(2.2, 4.2);
      g.beginPath(); pts.forEach(([px, py], idx) => g[idx ? 'lineTo' : 'moveTo'](px, py)); g.stroke();
    }
  });
}

// 붉은 황무지 갈라진 암반 바닥 텍스처
function titanFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(116,44,38,0.95)');
    gr.addColorStop(0.5, 'rgba(72,26,38,0.86)');
    gr.addColorStop(0.84, 'rgba(38,14,34,0.42)');
    gr.addColorStop(1, 'rgba(22,8,26,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 바닥 바위 균열 + 은은한 보라 에너지 반사
    for (let i = 0; i < 20; i++) {
      let x = rnd(75, w - 75), y = rnd(75, w - 75);
      g.strokeStyle = i % 3 === 0 ? 'rgba(195,90,255,0.45)' : 'rgba(28,8,18,0.55)';
      g.lineWidth = i % 3 === 0 ? 2.5 : 3;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rnd(-38, 38); y += rnd(-38, 38); g.lineTo(x, y); }
      g.stroke();
    }
  });
}

export function createMeteorCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥: 붉은 황무지 암반
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 40),
    new THREE.MeshBasicMaterial({ map: titanFloorTex(), transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  // 🪐 하늘을 통째로 짓누르는 초거대 3D 위성(달) 그룹: 질감이 또렷한 어두운 흑요석 암반 + 용암/보라 코어 + 식(Eclipse) 중력 고리 + 핏빛·보라 균열
  const moonGrp = new THREE.Group();
  grp.add(moonGrp);
  const moonCoreMat = new THREE.MeshStandardMaterial({
    color: '#ff3412', emissive: '#9412ff', emissiveIntensity: 1.25,
    roughness: 0.35, metalness: 0.12, flatShading: true,
  });
  const moonCore = new THREE.Mesh(new THREE.IcosahedronGeometry(2.15, 2), moonCoreMat);
  moonGrp.add(moonCore);

  // 어두운 흑요석 암반 표면 텍스처 (크레이터 테두리·화산암 결·은은한 보라/은빛 광물 반사)
  const rockTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#4e3c4c'; g.fillRect(0, 0, w, h);
    // 암반 명암 얼룩
    for (let i = 0; i < 48; i++) {
      const x = rnd(0, w), y = rnd(0, h), r = rnd(18, 64);
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0, i % 2 === 0 ? 'rgba(116,92,118,0.45)' : 'rgba(26,14,28,0.55)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 크레이터 (어두운 안쪽 + 밝게 깎인 테두리 하이라이트)
    for (let i = 0; i < 18; i++) {
      const x = rnd(20, w - 20), y = rnd(20, h - 20), r = rnd(10, 32);
      g.fillStyle = 'rgba(24,14,26,0.58)';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(154,126,162,0.55)'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(x - 1.5, y - 1.5, r, -Math.PI * 0.85, Math.PI * 0.25); g.stroke();
    }
    // 흑요석 유리질 절단면 결선
    g.strokeStyle = 'rgba(182,148,204,0.28)'; g.lineWidth = 1.6;
    for (let i = 0; i < 24; i++) {
      let x = rnd(0, w), y = rnd(0, h);
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { x += rnd(-40, 40); y += rnd(-28, 28); g.lineTo(x, y); }
      g.stroke();
    }
  });
  const moonCrustMat = new THREE.MeshStandardMaterial({
    map: rockTex, color: '#8f7a90', emissive: '#2e1834', emissiveIntensity: 0.42,
    roughness: 0.58, metalness: 0.22, flatShading: true, transparent: true, opacity: 1,
  });
  const moonCrustGeo = new THREE.IcosahedronGeometry(2.45, 2);
  {
    // 깊고 거친 크레이터·절벽 지형감
    const p = moonCrustGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const bump = 1 + 0.095 * Math.sin(v.x * 3.4 + v.y * 2.9) * Math.cos(v.z * 3.2);
      v.multiplyScalar(bump);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    moonCrustGeo.computeVertexNormals();
  }
  const moonCrust = new THREE.Mesh(moonCrustGeo, moonCrustMat);
  moonGrp.add(moonCrust);

  const moonCrackMat = new THREE.MeshBasicMaterial({
    map: crackShellTex(), transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const moonCrack = new THREE.Mesh(new THREE.SphereGeometry(2.58, 24, 18), moonCrackMat);
  moonGrp.add(moonCrack);

  // 행성을 감싸며 일그러지는 어두운 보라 식(Eclipse) 중력 고리
  const eclipseRingMat = new THREE.MeshBasicMaterial({
    color: '#a826ff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const eclipseRing = new THREE.Mesh(new THREE.RingGeometry(2.65, 3.25, 40), eclipseRingMat);
  moonGrp.add(eclipseRing);

  const moonAura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#9e1eff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  moonAura.scale.setScalar(8.4);
  moonGrp.add(moonAura);

  // 💜 친 사람 손/탁구채에서 점화되는 힘의 보석(Power Gem) + 행성으로 뻗는 굵고 압도적인 보라빛 에너지 광선
  const gemMat = new THREE.MeshStandardMaterial({
    color: '#f4c6ff', emissive: '#b832ff', emissiveIntensity: 2.4,
    roughness: 0.1, metalness: 0.25, flatShading: true,
  });
  const gemMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), gemMat);
  grp.add(gemMesh);
  const gemGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#d45cff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  grp.add(gemGlow);

  const beamGeo = new THREE.CylinderGeometry(0.14, 0.065, 1, 8, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#b828ff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  grp.add(beam);

  const beamCoreGeo = new THREE.CylinderGeometry(0.045, 0.024, 1, 8, 1, true);
  beamCoreGeo.rotateX(Math.PI / 2);
  const beamCoreMat = new THREE.MeshBasicMaterial({
    color: '#fff2ff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  grp.add(beamCore);

  // ☄️ 행성에서 뜯겨 나와 시야를 짓누르며 쏟아지는 초거대 3D 암석 파편 18개
  const chunkGeo = new THREE.DodecahedronGeometry(0.38, 0);
  const flameGeo = new THREE.ConeGeometry(0.46, 1.75, 7, 1, true);
  flameGeo.rotateX(-Math.PI / 2); // 뒤쪽(-Z)으로 거대한 대기권 화염 꼬리
  const chunkRockMat = new THREE.MeshStandardMaterial({
    map: rockTex, color: '#7a6276', emissive: '#6e1ec4', emissiveIntensity: 0.55,
    roughness: 0.62, metalness: 0.2, flatShading: true,
  });
  const chunkFireMat = new THREE.MeshBasicMaterial({
    color: '#ff4210', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const chunks = [];
  for (let i = 0; i < CHUNKS; i++) {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(chunkGeo, chunkRockMat);
    const sc = rnd(0.95, 2.05);
    rock.scale.set(sc * rnd(0.85, 1.3), sc * rnd(0.65, 1.15), sc * rnd(0.85, 1.3));
    const fl = new THREE.Mesh(flameGeo, chunkFireMat);
    fl.position.z = -0.82 * sc;
    fl.scale.setScalar(sc);
    g.add(rock, fl);
    g.visible = false;
    grp.add(g);
    const th = (i / CHUNKS) * Math.PI * 2 + rnd(-0.2, 0.2);
    const ph = rnd(-0.55, 0.72);
    chunks.push({
      g, rock, fl,
      dx: Math.cos(th) * Math.cos(ph),
      dy: Math.sin(ph),
      dz: Math.sin(th) * Math.cos(ph),
      spread: rnd(1.8, 3.3),
      delay: rnd(0, 0.24),
      rx: rnd(-1.8, 1.8), ry: rnd(-1.8, 1.8), // 무거울수록 천천히 회전!
      tx: rnd(-2.5, 2.5), ty: rnd(-0.3, 1.5), tz: rnd(0.6, 2.8),
    });
  }

  // 핵심 운석(= 탁구공을 감싸는 불타는 암석 껍질 + 중심 화염 광채)
  const ballShellMat = new THREE.MeshStandardMaterial({
    color: '#3a1a22', emissive: '#ff4a12', emissiveIntensity: 1.5,
    roughness: 0.7, flatShading: true, transparent: true, opacity: 0.92,
  });
  const ballShell = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), ballShellMat);
  grp.add(ballShell);
  const meteorCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#ff6a22', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  grp.add(meteorCore);

  // 우주 먼지·보라/화염 불티 알갱이 (점 하나 = 그리기 한 번)
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: fxTex('star4'), color: '#d870ff', size: 0.14,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85,
  });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  dustPts.frustumCulled = false;
  grp.add(dustPts);
  const dusts = [];
  for (let i = 0; i < DUST; i++) dusts.push({ x: rnd(-3.4, 3.4), y: rnd(0.2, 3.4), z: rnd(-3.6, 2.6), v: rnd(1.2, 2.8), a: rnd(0, 6.28) });

  // 스냅 줌 동안 얼굴에 보라빛 힘의 광채 눈동자 + 날카로운 눈썹 덧그림
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f5e4ec'; g.fillRect(0, 0, 512, 512);
    g.translate(0, 48);
    for (const [x, d] of [[156, 1], [356, -1]]) {
      // 날카로운 눈매 외곽
      g.fillStyle = '#180822';
      g.beginPath();
      g.moveTo(x - 56 * d, 192);
      g.quadraticCurveTo(x - 2 * d, 178, x + 52 * d, 222);
      g.quadraticCurveTo(x - 4 * d, 238, x - 56 * d, 192);
      g.fill();
      // 보라빛 파워스톤 광채 동공
      const eg = g.createRadialGradient(x + 2 * d, 210, 2, x + 2 * d, 210, 22);
      eg.addColorStop(0, '#ffffff');
      eg.addColorStop(0.35, '#e87aff');
      eg.addColorStop(0.75, '#9d24ff');
      eg.addColorStop(1, 'rgba(120,20,220,0)');
      g.fillStyle = eg;
      g.beginPath(); g.arc(x + 2 * d, 210, 22, 0, Math.PI * 2); g.fill();
      // 십자 안광
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 16 * d, 210); g.lineTo(x + 20 * d, 210); g.stroke();
      g.beginPath(); g.moveTo(x + 2 * d, 194); g.lineTo(x + 2 * d, 226); g.stroke();
      // 강렬한 눈썹
      g.strokeStyle = '#1a0a24'; g.lineWidth = 14;
      g.beginPath(); g.moveTo(x - 58 * d, 150); g.lineTo(x + 48 * d, 186); g.stroke();
    }
  });
  const eyes = new THREE.Mesh(
    new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS),
    new THREE.MeshLambertMaterial({ map: eyeTex }),
  );
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/meteor.webp) 우선 로드, 없으면 타이탄 붉은 황무지·우주 성운 코드 배경 ──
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
    img.src = '/smash-bg/meteor.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      // 1) 깊은 우주 남보라 → 보라 성운 → 붉은 황무지 지평선 그라데이션
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#090316');
      sky.addColorStop(0.32, '#220b38');
      sky.addColorStop(0.62, '#6c2440');
      sky.addColorStop(0.84, '#b84b2c');
      sky.addColorStop(1, '#36131c');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);

      // 2) 보라·주황 우주 성운 구름
      for (const [cx, cy, r, c0, c1] of [
        [w * 0.25, h * 0.28, 260, 'rgba(166,56,255,0.34)', 'rgba(80,20,160,0)'],
        [w * 0.74, h * 0.24, 240, 'rgba(255,102,48,0.28)', 'rgba(140,30,40,0)'],
        [w * 0.5, h * 0.52, 320, 'rgba(180,68,255,0.22)', 'rgba(60,12,90,0)'],
      ]) {
        const ng = g.createRadialGradient(cx, cy, 10, cx, cy, r);
        ng.addColorStop(0, c0); ng.addColorStop(1, c1);
        g.fillStyle = ng; g.fillRect(0, 0, w, h);
      }

      // 3) 별빛 알갱이
      for (let i = 0; i < 90; i++) {
        g.fillStyle = i % 4 === 0 ? 'rgba(235,175,255,0.85)' : 'rgba(255,244,230,0.75)';
        const sz = (i % 5 === 0) ? 2.6 : 1.4;
        g.beginPath(); g.arc((i * 197.3) % w, (i * 113.7) % (h * 0.68), sz, 0, Math.PI * 2); g.fill();
      }

      // 4) 좌우 황무지 폐허 기둥/절벽 실루엣 (가운데는 3D 행성·캐릭터용으로 비움)
      g.fillStyle = '#1b0916';
      g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.48); g.lineTo(w * 0.14, h * 0.62); g.lineTo(w * 0.26, h * 0.78); g.lineTo(w * 0.42, h * 0.88);
      g.lineTo(w * 0.58, h * 0.88); g.lineTo(w * 0.74, h * 0.76); g.lineTo(w * 0.86, h * 0.58); g.lineTo(w, h * 0.44); g.lineTo(w, h); g.closePath(); g.fill();

      // 기울어진 폐허 거석 실루엣 (타이탄 행성 분위기)
      g.fillStyle = '#120512';
      for (const [bx, by, bw, bh, rot] of [[w * 0.09, h * 0.72, 34, 175, 0.22], [w * 0.91, h * 0.7, 38, 190, -0.26]]) {
        g.save(); g.translate(bx, by); g.rotate(rot);
        g.fillRect(-bw / 2, -bh / 2, bw, bh);
        g.restore();
      }
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#1a0826');

  // ── 화면 위 2D: 우주 영화 띠 · 스냅 줌 보라 안광 · 하단 사선 띠 '☄️ 별의 심판' · '☄️ 심판!!' 팝업 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-meteor';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:8.5vh;background:#0a0314;border-bottom:.3vh solid #c84cff;transform-origin:top;box-shadow:0 2px 24px rgba(196,66,255,.55)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:8.5vh;background:#0a0314;border-top:.3vh solid #ff6a22;transform-origin:bottom;box-shadow:0 -2px 24px rgba(255,106,34,.5)"></div>
      </div>
      <!-- 스냅 줌 순간 보라빛 힘의 보석 안광 플레어 (0.15~0.48) -->
      <div class="glint" style="position:absolute;left:50%;top:48%;width:72vh;height:14vh;transform:translate(-50%,-50%) scale(0.3);background:radial-gradient(ellipse,#ffffff 0%,#e580ff 28%,rgba(162,38,255,0) 70%);opacity:0;mix-blend-mode:screen"></div>
      <!-- 하단 사선 필살기 띠 '☄️ 별의 심판' -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:72%;height:15vh;transform:rotate(-4deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#160528 15%,#6a18a8 40%,#d9441e 64%,#160528 86%,transparent 96%);border-top:.48vh solid #df8cff;border-bottom:.45vh solid #ff8c3a;box-shadow:0 12px 42px rgba(12,2,26,.78),0 0 30px rgba(186,58,255,.52);opacity:0">
        <div style="width:7.2vh;height:7.2vh;border-radius:50%;border:.4vh solid #f3c8ff;background:radial-gradient(circle,#ff9a3c 10%,#a428ff 65%,#240644 100%);display:flex;align-items:center;justify-content:center;font-size:4.1vh;box-shadow:0 0 24px rgba(210,88,255,.95);flex-shrink:0">☄️</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(6.6vh,9.2vw);color:#ffffff;letter-spacing:.1em;line-height:1;text-shadow:0 .42vh 0 #26063e,0 0 2.2vh #c842ff,0 0 3.6vh #ff6a22;white-space:nowrap">별의 심판</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.4vh,3.6vw);color:#ffdcb8;margin-top:.35vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 8px rgba(12,2,24,.92)"></div>
        </div>
      </div>
      <!-- '☄️ 심판!!' 화염·보라 임팩트 팝업 -->
      <div class="sfx" style="position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(0.5);opacity:0;padding:.9vh 3.6vh;border-radius:999px;background:linear-gradient(135deg,#2a0846,#a82040,#e65618);border:.45vh solid #ffcf7a;box-shadow:0 0 32px rgba(255,102,34,.88),0 0 46px rgba(186,52,255,.72)">
        <span style="font-size:min(5.4vh,8vw);color:#ffffff;text-shadow:0 0 14px #ff9a3c;white-space:nowrap">☄️ 심판!!</span>
      </div>
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 24vh rgba(168,38,255,.55);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#f4d4ff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.glint = ui.querySelector('.glint');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.sfx = ui.querySelector('.sfx');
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
    if (c?.char) {
      c.char.group.visible = c.charVis ?? true;
      c.char.body.position.y = 0;
      c.char.arm.rotation.set(0, 0, 0);
    }
    if (c?.ballRef) {
      c.ballRef.position.set(c.p[0], c.p[1], c.p[2]);
      c.ballRef.scale.setScalar(1);
      c.ballRef.visible = true;
    }
  }

  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < WT_M.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_M.stage) {
      // 얼굴 스냅 줌 (화각 40° → 17°로 0.07초 만에 확 당기며 보라 광채 눈 포착)
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.84; tA.x += sx * 0.04; tA.y += 0.01;
      const fov = 40 - 23 * easeOut(lin(e, WT_M.zoom, WT_M.snap)) - 1.5 * lin(e, WT_M.snap, WT_M.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_M.throwAt) {
      // 극단적 바닥 로우 앵글: 땅바닥에서 올려다보며 하늘을 통째로 짓누르는 초거대 행성의 위압감 극대화!
      const k = ease(lin(e, WT_M.stage, WT_M.throwAt));
      const shPunch = spike(e, WT_M.shatter, 0.02, 0.34, 1);
      camera.up.set(sx * (-0.09 + 0.03 * k), 1, 0).normalize();
      tA.set(ch.x + sx * (1.32 - 0.16 * k), 0.28 - 0.04 * k, ch.z + f * (2.25 - 0.15 * k));
      tB.set(ch.x - sx * (0.25 + 0.22 * k), 1.95 + 0.65 * k, ch.z - f * (1.4 + 0.6 * k));
      setCam(tA, tB, 58 - 6 * k - 6 * shPunch, 1);
    } else if (e < ret) {
      // 끌어내려 투척 → 시야를 덮는 불타는 암석우 쇄도 → 핵심 운석 폭발!
      const k = ease(lin(e, WT_M.throwAt, ret));
      const hitPunch = spike(e, WT_M.hit, 0.018, 0.28, 1);
      camera.up.set(sx * (0.08 * (1 - k)), 1, 0).normalize();
      const lx = ch.x * 0.35 + p[0] * 0.65, ly = 0.92 * 0.35 + p[1] * 0.65 + 0.1, lz = ch.z * 0.35 + p[2] * 0.65;
      tA.set(lx + sx * (1.38 - 0.42 * k), ly - 0.32 + 0.24 * k + 0.14 * hitPunch, lz + f * (1.82 - 0.28 * k + 0.22 * hitPunch));
      setCam(tA, tB.set(lx, ly + 0.06, lz), 49 - 8 * k - 7 * hitPunch, 1);
    } else {
      // 탁구대로 복귀 (D-0.3 완전 원복)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    // 땅이 울리는 지속 저주파 지진 진동 (광선 조사·파쇄·운석우 쇄도 동안 멈추지 않는 공포감)
    const rumble = e >= WT_M.beam && e < ret ? (e >= WT_M.throwAt ? 0.36 : 0.14 + 0.22 * lin(e, WT_M.beam, WT_M.shatter)) : 0;
    const sh = Math.max(c.shake, rumble);
    if (sh > 0.001) {
      camera.position.x += (Math.random() - 0.5) * sh * 0.095;
      camera.position.y += (Math.random() - 0.5) * sh * 0.095;
    }
    c.shake *= 0.84;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); }, // light = 그림 파일만 받기 (🎒 matchPrep 카운트다운 중) · 아니면 그림까지 준비해서 돌려줌
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.beamed = false; c.shattered = false; c.threw = false; c.smashed = false;
      c.shake = 0; c.shifted = false; c.filtered = false;
      for (const q of dusts) { q.x = rnd(-3.4, 3.4); q.y = rnd(0.2, 3.4); q.z = rnd(-3.6, 2.6); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= WT_M.stage && e < ret;
      c.ballRef = ball;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        stageShow.add(topOf(c.char.group));
        stageShow.add(topOf(ball));
        stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.05 + 0.16 * lin(e, WT_M.stage, ret), 0.02 * Math.sin(e * 0.8), -0.05);
        const firePhase = lin(e, WT_M.throwAt, WT_M.hit);
        // 어두운 흑요석 암반의 각진 면이 또렷이 드러나도록 앞쪽 사선에서 비추는 고대비 조명
        stageLight.sky.set('#b468f0').lerp(new THREE.Color('#f06830'), firePhase);
        stageLight.ground.set('#301638').lerp(new THREE.Color('#4a1c12'), firePhase);
        stageLight.hi = 1.42 + 0.24 * firePhase;
        stageLight.sun.set('#e6b8ff').lerp(new THREE.Color('#ffa252'), firePhase);
        stageLight.si = 2.75 + 0.5 * firePhase;
        stageLight.sunPos.set(ch.x + sx * 2.6, 5.2, ch.z + f * 3.4);
        stageLight.sunAt.set(ch.x - sx * 0.9, 3.6, ch.z - f * 3.8);
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;

      floor.visible = dustPts.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);

      // 🪐 초거대 위성 자리: 하늘 전체를 짓누르듯 가까이·묵직하게! (매우 느린 자전 = 압도적 질량감)
      const moonX = ch.x - sx * 0.9, moonY = 3.85, moonZ = ch.z - f * 3.85;
      moonGrp.visible = onStage;
      if (onStage) {
        moonGrp.position.set(moonX, moonY, moonZ);
        moonGrp.rotation.y = e * 0.055; // 무거울수록 천천히!
        const crackK = lin(e, WT_M.beam, WT_M.shatter);
        const shK = lin(e, WT_M.shatter, WT_M.shatter + 0.36);
        moonCrust.visible = shK < 0.95;
        moonCrust.scale.setScalar(1 + 0.04 * crackK + 0.24 * shK);
        moonCrustMat.opacity = Math.max(0, 1 - shK);
        moonCrack.visible = crackK > 0.02 && shK < 0.85;
        moonCrackMat.opacity = Math.min(1, crackK * 1.25) * (1 - shK);
        moonCrack.scale.setScalar(1 + 0.05 * crackK + 0.18 * shK);
        moonCore.scale.setScalar(0.95 + 0.1 * Math.sin(e * 14) * crackK + 0.1 * shK);
        moonCoreMat.emissive.set('#9412ff').lerp(new THREE.Color('#ff3410'), lin(e, WT_M.throwAt, WT_M.hit));
        eclipseRing.lookAt(camera.position);
        eclipseRing.rotateZ(e * 0.45);
        eclipseRing.scale.setScalar(0.92 + 0.18 * crackK + 0.45 * shK);
        eclipseRingMat.opacity = (0.28 + 0.55 * crackK) * (1 - 0.6 * lin(e, WT_M.throwAt, ret));
        eclipseRingMat.color.set(e >= WT_M.throwAt ? '#ff4614' : '#a826ff');
        moonAura.material.opacity = 0.32 + 0.68 * crackK + 0.4 * spike(e, WT_M.shatter, 0.02, 0.38, 1);
        moonAura.material.color.set(e >= WT_M.throwAt ? '#ff4a18' : '#9e1eff');
      }

      // 친 사람 자세: 하늘로 팔을 높이 들어 힘의 보석 조사 → 1.88 아래(상대 방향)로 묵직하게 끌어내려 투척!
      const handX = ch.x + sx * 0.18, handY = e < WT_M.throwAt ? 1.38 : 1.38 - 0.56 * easeOut(lin(e, WT_M.throwAt, WT_M.hit)), handZ = ch.z + f * 0.28;
      if (onStage) {
        if (e < WT_M.throwAt) {
          const raise = easeOut(lin(e, WT_M.stage, WT_M.beam + 0.12));
          const tremor = lin(e, WT_M.beam, WT_M.shatter) * Math.sin(e * 48) * 0.03;
          c.char.body.position.y = 0.04 * raise;
          c.char.arm.rotation.set(-1.35 * raise + tremor, -0.25 * sx, 0.3 * sx * raise);
          ball.visible = false; // 공은 아직 운석으로 빚어지기 전
        } else if (e < WT_M.hit) {
          const pull = ease(lin(e, WT_M.throwAt, WT_M.hit));
          c.char.body.position.y = 0.12 * Math.sin(pull * Math.PI);
          c.char.arm.rotation.set(-1.35 + 2.05 * pull, -0.25 * sx - 0.7 * pull, 0.3 * sx * (1 - pull));
          ball.visible = true;
          // 핵심 운석(= 탁구공)이 하늘 행성 쪽에서 플레이어 앞 타점 p로 꽂혀 들어옴!
          const bk = ease(lin(e, WT_M.throwAt + 0.05, WT_M.hit));
          ball.position.set(
            moonX * 0.35 + ch.x * 0.65 + (p[0] - (moonX * 0.35 + ch.x * 0.65)) * bk,
            2.3 + (p[1] - 2.3) * bk,
            moonZ * 0.3 + ch.z * 0.7 + (p[2] - (moonZ * 0.3 + ch.z * 0.7)) * bk,
          );
        } else {
          const sw = easeOut(lin(e, WT_M.hit, WT_M.hit + 0.15));
          c.char.body.position.y = 0;
          c.char.arm.rotation.set(0.7 - 0.35 * sw, -0.95 + 1.65 * sw, 0);
          ball.visible = true;
          ball.position.set(p[0], p[1], p[2]);
        }
      } else {
        ball.visible = true;
        ball.position.set(p[0], p[1], p[2]);
      }

      // 💜 힘의 보석 + 보라빛 에너지 광선 (스냅 줌에서 점화 → 무대에서 행성으로 쏘아 올림)
      const gemShow = e >= WT_M.zoom + 0.04 && e < WT_M.hit + 0.12;
      gemMesh.visible = gemGlow.visible = gemShow;
      if (gemShow) {
        gemMesh.position.set(handX, handY, handZ);
        gemMesh.rotation.y += dt * 4.5; gemMesh.rotation.x += dt * 3.0;
        const gPulse = 0.9 + 0.25 * Math.sin(e * 32);
        gemMesh.scale.setScalar((e < WT_M.stage ? 0.7 : 1.15) * gPulse);
        gemGlow.position.copy(gemMesh.position);
        gemGlow.scale.setScalar((e < WT_M.stage ? 0.42 : 0.78) * gPulse);
        gemGlow.material.opacity = e < WT_M.throwAt ? 0.9 : 0.9 * (1 - lin(e, WT_M.throwAt, WT_M.hit));
      }

      const beamOn = onStage && e >= WT_M.beam && e < WT_M.shatter + 0.12;
      beam.visible = beamCore.visible = beamOn;
      if (beamOn) {
        const bGrow = easeOut(lin(e, WT_M.beam, WT_M.beam + 0.16));
        const bFade = 1 - lin(e, WT_M.shatter, WT_M.shatter + 0.12);
        tA.set(handX, handY, handZ);
        tB.set(moonX, moonY - 0.3, moonZ);
        tC.copy(tA).lerp(tB, bGrow);
        const len = Math.max(0.05, tA.distanceTo(tC));
        beam.position.copy(tA).lerp(tC, 0.5);
        beam.lookAt(tC);
        const wPulse = 1 + 0.28 * Math.sin(e * 45);
        beam.scale.set(wPulse, wPulse, len);
        beamMat.opacity = 0.82 * bFade;
        beamCore.position.copy(beam.position);
        beamCore.lookAt(tC);
        beamCore.scale.set(wPulse, wPulse, len);
        beamCoreMat.opacity = 0.95 * bFade;
      }

      // ☄️ 행성 파편 18개: 1.38 산산조각 뜯겨 부유 → 1.88 화염 꼬리 점화하며 대기권 돌입 쇄도!
      const chunksOn = onStage && e >= WT_M.shatter;
      if (chunksOn) {
        const fireK = lin(e, WT_M.throwAt, WT_M.throwAt + 0.2);
        chunkRockMat.emissive.set('#b430ff').lerp(new THREE.Color('#ff4810'), fireK);
        chunkRockMat.emissiveIntensity = 0.75 + 0.85 * fireK;
        chunkFireMat.opacity = 0.82 * fireK;
        for (let i = 0; i < CHUNKS; i++) {
          const q = chunks[i];
          q.g.visible = true;
          const burst = easeOut(lin(e, WT_M.shatter, WT_M.throwAt));
          const mx = moonX + q.dx * (1.2 + q.spread * burst);
          const my = moonY + q.dy * (1.2 + q.spread * burst) - 0.2 * burst;
          const mz = moonZ + q.dz * (1.2 + q.spread * burst);
          if (e < WT_M.throwAt) {
            q.g.position.set(mx, my, mz);
            q.rock.rotation.x += q.rx * dt;
            q.rock.rotation.y += q.ry * dt;
            q.fl.visible = false;
          } else {
            const drop = ease(lin(e, WT_M.throwAt + q.delay * 0.5, ret - 0.02));
            const tx = ch.x + q.tx, ty = q.ty, tz = ch.z + f * q.tz;
            q.g.position.set(mx + (tx - mx) * drop, my + (ty - my) * drop, mz + (tz - mz) * drop);
            tC.set(tx, ty, tz);
            q.g.lookAt(tC);
            q.rock.rotation.z += q.rx * dt * 2.2;
            q.fl.visible = drop > 0.02;
          }
        }
      } else {
        for (let i = 0; i < CHUNKS; i++) chunks[i].g.visible = false;
      }

      // 핵심 운석(= 탁구공 불타는 암석 껍질 + 광채)
      const shellOn = onStage && e >= WT_M.throwAt + 0.05;
      ballShell.visible = meteorCore.visible = shellOn;
      if (shellOn) {
        const hitGlow = spike(e, WT_M.hit, 0.018, 0.28, 1);
        ballShell.position.copy(ball.position);
        ballShell.rotation.y += dt * 5.2; ballShell.rotation.x += dt * 3.8;
        ballShell.scale.setScalar(0.85 + 0.35 * lin(e, WT_M.throwAt, WT_M.hit) + 0.45 * hitGlow);
        meteorCore.position.copy(ball.position);
        meteorCore.scale.setScalar(0.45 + 0.35 * lin(e, WT_M.throwAt, WT_M.hit) + 0.95 * hitGlow);
        meteorCore.material.opacity = 0.85 + 0.15 * hitGlow;
      }

      // 우주 먼지·불티 흐름
      if (dustPts.visible) {
        const isFire = e >= WT_M.throwAt;
        dustMat.color.set(isFire ? '#ff7c32' : '#d870ff');
        for (let i = 0; i < DUST; i++) {
          const q = dusts[i];
          if (!isFire) {
            q.y += q.v * 0.55 * dt; // 중력장에 끌려 올라감
            if (q.y > 3.8) q.y = 0.15;
          } else {
            q.y -= q.v * 2.2 * dt; // 운석우와 함께 쏟아짐
            q.z += f * q.v * 1.4 * dt;
            if (q.y < 0.05) { q.y = 3.5; q.z = -f * rnd(1.5, 3.6); }
          }
          dustPos[i * 3] = ch.x + q.x; dustPos[i * 3 + 1] = q.y; dustPos[i * 3 + 2] = ch.z + q.z;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }

      // 이벤트 폭발 (광선 조사 → 행성 파쇄 → 끌어내림 → 심판 스매시!)
      if (e >= WT_M.beam && !c.beamed) {
        c.beamed = true; c.shake = 0.55;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#d45cff', size: 0.12, grow: 7.5, life: 0.4, speed: 0, up: 0, add: true });
        }, [handX, handY, handZ], 2);
      }
      if (e >= WT_M.shatter && !c.shattered) {
        c.shattered = true; c.shake = 1.65;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.35, grow: 14.0, life: 0.42, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#c43cff', size: 0.28, grow: 11.5, life: 0.54, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 18, color: ['#ffffff', '#e48aff', '#ff7432'], size: 0.14, grow: 0.8, life: 0.62, speed: 4.5, up: 0.4, drag: 1.8, add: true, spin: 8 });
        }, [moonX, moonY, moonZ], 2);
      }
      if (e >= WT_M.throwAt && !c.threw) {
        c.threw = true; c.shake = 0.8;
      }
      if (e >= WT_M.hit && !c.smashed) {
        c.smashed = true; c.shake = 1.85;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.12, grow: 9.8, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff5a18', size: 0.09, grow: 8.2, life: 0.48, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#c842ff', size: 0.08, grow: 7.0, life: 0.54, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 18, color: ['#ffffff', '#ffbe48', '#ff4a12', '#d45cff'], size: 0.072, grow: 0.6, life: 0.5, speed: 4.0, up: 0.5, drag: 2.2, add: true, spin: 10 });
        }, p, 2, f);
      }

      eyesOn(c, e >= WT_M.zoom - 0.02 && e < WT_M.stage);
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_M.zoom, WT_M.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      // 스냅 줌 보라 안광 플레어
      const gl = spike(e, WT_M.snap + 0.06, 0.05, 0.18, 0.92);
      o.glint.style.opacity = gl.toFixed(2);
      if (gl > 0.01) {
        const sc = 0.55 + 0.65 * easeOut(lin(e, WT_M.snap, WT_M.snap + 0.12));
        o.glint.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)})`;
      }

      // 하단 사선 필살기 띠 '☄️ 별의 심판'
      const b0 = WT_M.stage + 0.06, b1 = WT_M.throwAt - 0.02;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4deg) translateX(${(1 - inK) * -115 + outK * 125 + (e - b0) * 4}%)`;

      // '☄️ 심판!!' 팝업
      if (e >= WT_M.hit && e < ret) {
        const dk = back(lin(e, WT_M.hit, WT_M.hit + 0.12));
        const fade = 1 - lin(e, ret - 0.16, ret);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.55 * dk).toFixed(3)}) rotate(-3deg)`;
      } else {
        o.sfx.style.opacity = '0';
      }

      // 압도적 어둠·화염 비네트: 행성 그림자에 짓눌리는 무력감 → 투척 후 핏빛 대기권 화염
      const vigOp = (0.58 + 0.38 * lin(e, WT_M.beam, WT_M.hit)) * (1 - lin(e, ret, D - 0.3));
      o.vig.style.opacity = (e >= WT_M.stage ? vigOp : 0).toFixed(2);
      o.vig.style.boxShadow = e >= WT_M.throwAt
        ? 'inset 0 0 34vh rgba(18,2,8,.88), inset 0 0 18vh rgba(255,66,18,.72)'
        : 'inset 0 0 36vh rgba(8,2,16,.92), inset 0 0 16vh rgba(154,28,255,.55)';

      // 번쩍: 스냅 줌 · 행성 파쇄 · 심판 스매시 · 탁구대 복귀
      o.flash.style.background = e >= WT_M.throwAt ? '#ffd8b0' : '#ebd0ff';
      o.flash.style.opacity = Math.max(
        spike(e, WT_M.stage, 0.03, 0.12, 0.72),
        spike(e, WT_M.shatter, 0.012, 0.18, 0.94),
        spike(e, WT_M.hit, 0.012, 0.2, 0.94),
        spike(e, ret, 0.04, 0.18, 0.7),
      ).toFixed(2);

      // 임팩트 프레임: 파쇄 직전 0.05초 숨 멎는 암전 → 흑백 반전 파쇄 & 심판 스매시!
      const cv = getCanvas?.();
      if (cv) {
        const preDread = e >= WT_M.shatter - 0.055 && e < WT_M.shatter ? 5 : 0;
        const shImp = e >= WT_M.shatter && e < WT_M.shatter + 0.12 ? (e < WT_M.shatter + 0.06 ? 1 : 2) : 0;
        const hitImp = e >= WT_M.hit && e < WT_M.hit + 0.12 ? (e < WT_M.hit + 0.06 ? 3 : 4) : 0;
        const imp = hitImp || shImp || preDread;
        if (imp) {
          cv.style.filter = imp === 5
            ? 'brightness(0.32) contrast(2.2) saturate(0.4)'
            : imp === 1 || imp === 3
              ? 'grayscale(1) invert(1) contrast(3.6)'
              : imp === 2 ? 'contrast(2.6) saturate(2.4) hue-rotate(-18deg)' : 'contrast(2.8) saturate(2.6) brightness(1.1)';
          cv.style.transform = imp === 5 ? 'scale(1.015)' : imp === 1 || imp === 3 ? 'scale(1.055)' : 'scale(1.025)';
          c.filtered = true; c.shifted = true;
        } else if (c.filtered || c.shifted) {
          resetCanvas(c);
        }
      }
    },
  };
}

// 🏝️ 광장 섬 열린 전시대 무대 (docs/dev/ref/carup/3-showroom.jpg 톤)
//  - 진짜 빛(PointLight) 0개 · RoomEnvironment 반사 + Hemisphere/Directional + 가산 글로우 판
//  - 가운데 강화 원형 턴테이블 + 공구함/타이어 + 뒤 상위 3대 전시대 + 구경꾼 12명 + 낮/저녁/밤
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildTunedCar } from './carTuner.js';
import { tierOfLevel } from './levels.js';

export const LIGHT_CFG = {
  day: {
    top: '#5ea4e0', mid: '#a8d3f3', low: '#e6f1fa', fog: 0xdcebf7,
    snow: 0xeef3fa, brick: 0xffffff, sea: 0x62a4cc,
    hemiUp: 0xf0f7ff, hemiDown: 0xd4dfe8, hemiI: 1.45,
    sunCol: 0xfff5e0, sunI: 1.9, sunPos: [-18, 28, 24], envI: 0.78,
    night: 0, lampGlow: 0, stars: 0,
  },
  dusk: {
    top: '#445285', mid: '#927fa6', low: '#f2bd98', fog: 0xd2b7c4,
    snow: 0xe2e8f3, brick: 0xeee4e2, sea: 0x4b749c,
    hemiUp: 0xd6d9f5, hemiDown: 0x8e86a2, hemiI: 1.35,
    sunCol: 0xffcfa0, sunI: 1.85, sunPos: [-18, 24, 24], envI: 0.66,
    night: 0.62, lampGlow: 0.56, stars: 0.15,
  },
  night: {
    top: '#0c1538', mid: '#1f2f66', low: '#3d518f', fog: 0x22305c,
    snow: 0x7c8db8, brick: 0x6f7ea8, sea: 0x16294a,
    hemiUp: 0x7a96e0, hemiDown: 0x354370, hemiI: 0.78,
    sunCol: 0xc8d8ff, sunI: 0.85, sunPos: [16, 24, 22], envI: 0.44,
    night: 1, lampGlow: 0.90, stars: 1,
  },
};

function makeBrickTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c8c0b4';
  g.fillRect(0, 0, 256, 256);
  const tones = ['#dfd7ca', '#d6cdc0', '#e4dcd0', '#cfc5b8'];
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      g.fillStyle = tones[(row * 3 + col + 4) % tones.length];
      g.beginPath();
      g.roundRect(col * 64 + off + 3, row * 32 + 3, 58, 26, 4);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 5);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function drawRankPlaque(canvas, rank, entry) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  if (!entry) return;
  const borders = ['#ffd48a', 'rgba(239,224,194,0.42)', 'rgba(239,224,194,0.42)'];

  g.fillStyle = 'rgba(30, 24, 45, 0.94)';
  g.beginPath();
  g.roundRect(8, 8, w - 16, h - 16, 10);
  g.fill();
  g.lineWidth = rank === 1 || entry.dented ? 4 : 2.5;
  g.strokeStyle = entry.dented ? '#ff8a84' : borders[rank - 1];
  g.stroke();

  g.font = '700 32px Pretendard, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#efe0c2';
  g.fillText(`${rank}위 · ${entry.owner}`, w / 2, h * 0.37);

  g.font = '700 28px Pretendard, system-ui, sans-serif';
  g.fillStyle = entry.dented ? '#ff8a84' : '#ffd48a';
  g.fillText(`${entry.lv}강${entry.dented ? ' · 찌그러짐' : ''}`, w / 2, h * 0.71);
}

function drawBubbleTex(text, border = '#ef4444') {
  const c = document.createElement('canvas'); c.width = 96; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath(); g.arc(48, 48, 36, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6; g.strokeStyle = border; g.stroke();
  g.font = 'bold 46px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = border;
  g.fillText(text, 48, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createShowroomStage(scene, renderer) {
  const ownGeos = [];
  const ownMats = [];
  const ownTexs = [];
  const geo = (g) => { ownGeos.push(g); return g; };
  const mat = (m) => { ownMats.push(m); return m; };
  const tex = (t) => { ownTexs.push(t); return t; };

  const padCenter = { x: 0, y: 0.34, z: 2.4 };

  // 스튜디오 반사 환경
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.66;
  pmrem.dispose();

  // 하늘 (실시간 3색 셰이더, 매 프레임 텍스처 업로드 0) + 오로라 커튼 (11~13강 전용) + 별
  const skyGeo = geo(new THREE.SphereGeometry(150, 24, 16));
  const skyUniforms = {
    uTop: { value: new THREE.Color(LIGHT_CFG.dusk.top) },
    uMid: { value: new THREE.Color(LIGHT_CFG.dusk.mid) },
    uHor: { value: new THREE.Color(LIGHT_CFG.dusk.low) },
  };
  const skyMat = mat(new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    vertexShader: `
      varying float vH;
      void main() {
        vH = max(0.0, position.y / 150.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHor;
      varying float vH;
      void main() {
        float t = clamp(vH, 0.0, 1.0);
        vec3 col = t < 0.45
          ? mix(uHor, uMid, smoothstep(0.0, 0.45, t))
          : mix(uMid, uTop, smoothstep(0.45, 1.0, t));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  function makeAuroraTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    for (let x = 0; x < 256; x += 2) {
      const a = Math.sin((x / 256) * Math.PI * 2);
      const b = Math.sin((x / 256) * Math.PI * 6 + 1.2);
      const k = Math.max(0.18, 0.55 + a * 0.32 + b * 0.25);
      const gr = g.createLinearGradient(0, 64, 0, 0);
      gr.addColorStop(0.0, 'rgba(45, 212, 191, 0)');
      gr.addColorStop(0.24, `rgba(103, 232, 249, ${(Math.min(1, k * 0.92)).toFixed(3)})`);
      gr.addColorStop(0.55, `rgba(110, 231, 183, ${(Math.min(1, k * 0.68)).toFixed(3)})`);
      gr.addColorStop(0.82, `rgba(255, 212, 138, ${(Math.min(1, k * 0.26)).toFixed(3)})`);
      gr.addColorStop(1.0, 'rgba(239, 224, 194, 0)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 2, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const auroraTex = tex(makeAuroraTex());
  const auroraMat = mat(new THREE.MeshBasicMaterial({
    map: auroraTex, transparent: true, opacity: 0,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  const auroraMesh = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(88, 92, 22, 32, 1, true, Math.PI * 0.65, Math.PI * 0.70)),
    auroraMat,
  );
  auroraMesh.position.set(0, 16.5, 0);
  auroraMesh.frustumCulled = false;
  auroraMesh.visible = false;
  scene.add(auroraMesh);

  const starGeo = geo(new THREE.BufferGeometry());
  const starPts = [];
  for (let i = 0; i < 240; i++) {
    const th = Math.random() * Math.PI * 2;
    const phi = 0.08 + Math.random() * 1.1;
    const r = 135;
    starPts.push(Math.cos(th) * Math.cos(phi) * r, Math.sin(phi) * r, Math.sin(th) * Math.cos(phi) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  const starMat = mat(new THREE.PointsMaterial({ color: 0xfff8e6, size: 0.9, transparent: true, opacity: 0, fog: false }));
  scene.add(new THREE.Points(starGeo, starMat));

  // 빛 (진짜 PointLight 0개)
  const hemi = new THREE.HemisphereLight(0xd6d9f5, 0x8e86a2, 1.35);
  const sun = new THREE.DirectionalLight(0xffcfa0, 1.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 4, far: 95 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun);
  scene.fog = new THREE.Fog(0xd2b7c4, 38, 125);

  const glowTex = tex(makeGlowTex());
  const brickTex = tex(makeBrickTex());

  // 눈 바닥 + 따뜻한 벽돌 테라스 바닥
  const snowMat = mat(new THREE.MeshStandardMaterial({ color: 0xe2e8f3, roughness: 0.94, flatShading: true }));
  const snowGround = new THREE.Mesh(geo(new THREE.PlaneGeometry(180, 90)), snowMat);
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.set(0, -0.01, 22);
  snowGround.receiveShadow = true;
  scene.add(snowGround);

  const brickMat = mat(new THREE.MeshStandardMaterial({ map: brickTex, color: 0xeee4e2, roughness: 0.88 }));
  const terrace = new THREE.Mesh(geo(new THREE.PlaneGeometry(34, 26)), brickMat);
  terrace.rotation.x = -Math.PI / 2;
  terrace.position.set(0, 0.01, -0.2);
  terrace.receiveShadow = true;
  scene.add(terrace);

  // 테라스 테두리 낮은 연석
  const curbMat = mat(new THREE.MeshStandardMaterial({ color: 0xb9b4ac, roughness: 0.85, flatShading: true }));
  for (const sx of [-1, 1]) {
    const curb = new THREE.Mesh(geo(new THREE.BoxGeometry(0.45, 0.16, 26)), curbMat);
    curb.position.set(sx * 17.1, 0.08, -0.2);
    curb.receiveShadow = true;
    scene.add(curb);
    // 눈 언덕 더미 (양옆 프레임)
    const bank = new THREE.Mesh(geo(new THREE.CylinderGeometry(4.5, 6.2, 1.1, 8)), snowMat);
    bank.scale.set(1.2, 0.65, 2.5);
    bank.position.set(sx * 21.2, 0.12, 1.5);
    scene.add(bank);
  }

  // 바다 + 유빙 + 먼 언덕
  const seaMat = mat(new THREE.MeshStandardMaterial({ color: 0x4b749c, roughness: 0.34, metalness: 0.15, flatShading: true }));
  const sea = new THREE.Mesh(geo(new THREE.PlaneGeometry(280, 140)), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -1.6, -82);
  scene.add(sea);

  const iceMat = mat(new THREE.MeshStandardMaterial({ color: 0xe6f2ff, roughness: 0.8, flatShading: true }));
  for (const [x, z, sx, sz] of [[-18, -28, 3.6, 2.2], [7, -34, 4.4, 2.7], [22, -26, 3.2, 2.0], [-28, -42, 5.2, 3.1], [14, -44, 3.8, 2.3]]) {
    const fl = new THREE.Mesh(geo(new THREE.CylinderGeometry(1, 1.15, 0.45, 6)), iceMat);
    fl.scale.set(sx, 1, sz);
    fl.position.set(x, -1.42, z);
    scene.add(fl);
  }
  const snowCapMat = mat(new THREE.MeshStandardMaterial({ color: 0xf4f7fc, roughness: 0.95, flatShading: true }));
  for (const [x, z, r, h] of [[-46, -68, 26, 10], [-18, -76, 22, 8], [50, -72, 28, 11]]) {
    const hill = new THREE.Mesh(geo(new THREE.ConeGeometry(r, h, 8)), snowCapMat);
    hill.scale.set(1.4, 0.78, 1.0);
    hill.position.set(x, h * 0.22 - 1.8, z);
    scene.add(hill);
  }

  // 북쪽 해안 나무+돌 난간 (z = -12.5)
  const railMat = mat(new THREE.MeshStandardMaterial({ color: 0x8f7a68, roughness: 0.88, flatShading: true }));
  const stoneMat = mat(new THREE.MeshStandardMaterial({ color: 0xc2bcb4, roughness: 0.86, flatShading: true }));
  const railTop = new THREE.Mesh(geo(new THREE.BoxGeometry(36, 0.16, 0.26)), railMat);
  railTop.position.set(0, 1.18, -12.5); railTop.castShadow = true; scene.add(railTop);
  const railMid = new THREE.Mesh(geo(new THREE.BoxGeometry(36, 0.12, 0.20)), railMat);
  railMid.position.set(0, 0.72, -12.5); scene.add(railMid);
  for (let x = -16; x <= 16; x += 2) {
    const bal = new THREE.Mesh(geo(new THREE.BoxGeometry(0.18, 1.05, 0.18)), stoneMat);
    bal.position.set(x, 0.56, -12.5); bal.castShadow = true; scene.add(bal);
  }

  // 눈 덮인 로우폴리 소나무 10그루 (테라스 양옆·뒤 액자 구성)
  const trunkMat = mat(new THREE.MeshStandardMaterial({ color: 0x5d4430, roughness: 0.9, flatShading: true }));
  const leafMat = mat(new THREE.MeshStandardMaterial({ color: 0x4b7059, roughness: 0.9, flatShading: true }));
  const addPine = (x, z, s = 1) => {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6)), trunkMat);
    tr.position.y = 0.8; tr.castShadow = true; g.add(tr);
    for (let i = 0; i < 3; i++) {
      const r = 1.85 - i * 0.42;
      const h = 2.0 - i * 0.25;
      const y = 1.8 + i * 1.15;
      const c = new THREE.Mesh(geo(new THREE.ConeGeometry(r, h, 7)), leafMat);
      c.position.y = y; c.castShadow = true; g.add(c);
      const sn = new THREE.Mesh(geo(new THREE.ConeGeometry(r * 0.95, h * 0.56, 7)), snowCapMat);
      sn.position.y = y + h * 0.28; g.add(sn);
    }
    g.scale.setScalar(s);
    g.position.set(x, 0, z);
    scene.add(g);
  };
  for (const [x, z, s] of [
    [-19.5, -10.5, 1.15], [-17.8, -4.0, 0.92], [-18.4, 3.2, 1.05], [-19.2, 9.5, 0.98], [-15.2, -13.8, 0.85],
    [19.5, -10.5, 1.10], [17.8, -4.0, 0.96], [18.6, 3.0, 1.08], [19.0, 9.4, 0.94], [15.4, -13.8, 0.88],
  ]) addPine(x, z, s);

  // 따뜻한 가로등 6개 (PointLight 없이 스프라이트 글로우 + 바닥 빛 웅덩이)
  const lampPostMat = mat(new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.6 }));
  const lampBulbMat = mat(new THREE.MeshBasicMaterial({ color: 0xffe29c }));
  const lampHalos = [];
  const lampPools = [];
  for (const [x, z] of [[-12.5, -11.4], [-4.5, -11.4], [4.5, -11.4], [12.5, -11.4], [-14.2, 2.0], [14.2, 2.0]]) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.08, 0.13, 4.3, 6)), lampPostMat);
    p.position.y = 2.15; p.castShadow = true; g.add(p);
    const head = new THREE.Mesh(geo(new THREE.BoxGeometry(0.46, 0.52, 0.46)), lampBulbMat);
    head.position.y = 4.52; g.add(head);
    const cap = new THREE.Mesh(geo(new THREE.ConeGeometry(0.46, 0.3, 4)), lampPostMat);
    cap.rotation.y = Math.PI / 4; cap.position.y = 4.88; g.add(cap);
    const halo = new THREE.Sprite(mat(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd07a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
    })));
    halo.scale.setScalar(2.6); halo.position.y = 4.52; g.add(halo);
    const pool = new THREE.Mesh(
      geo(new THREE.PlaneGeometry(5.8, 5.8)),
      mat(new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffc66e, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.03; g.add(pool);
    g.position.set(x, 0, z);
    scene.add(g);
    lampHalos.push(halo);
    lampPools.push(pool);
  }

  // ── 가운데 강화 원형 턴테이블 (2단 돌 단 + 빛나는 링 + 빨간 공구함 + 타이어 3개)
  const padMat1 = mat(new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.80, flatShading: true }));
  const padMat2 = mat(new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.62, flatShading: true }));
  const pad1 = new THREE.Mesh(geo(new THREE.CylinderGeometry(3.85, 4.15, 0.16, 40)), padMat1);
  pad1.position.set(padCenter.x, 0.08, padCenter.z);
  pad1.receiveShadow = true; pad1.castShadow = true;
  scene.add(pad1);
  const pad2 = new THREE.Mesh(geo(new THREE.CylinderGeometry(3.45, 3.65, 0.18, 40)), padMat2);
  pad2.position.set(padCenter.x, 0.25, padCenter.z);
  pad2.receiveShadow = true; pad2.castShadow = true;
  scene.add(pad2);

  const rimMat = mat(new THREE.MeshBasicMaterial({ color: 0xffdf99 }));
  const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(3.26, 0.085, 10, 48)), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(padCenter.x, padCenter.y + 0.015, padCenter.z);
  scene.add(rim);

  // 빨간 공구함 + 은빛 서랍 손잡이 + 렌치
  const toolChest = new THREE.Group();
  const redMat = mat(new THREE.MeshStandardMaterial({ color: 0xd63939, roughness: 0.42, metalness: 0.2 }));
  const darkMat = mat(new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.72 }));
  const chromeMat = mat(new THREE.MeshStandardMaterial({ color: 0xe8eef6, roughness: 0.25, metalness: 0.65 }));
  const chestBody = new THREE.Mesh(geo(new THREE.BoxGeometry(1.18, 0.96, 0.66)), redMat);
  chestBody.position.y = 0.56; chestBody.castShadow = true; chestBody.receiveShadow = true; toolChest.add(chestBody);
  for (let i = 0; i < 4; i++) {
    const dr = new THREE.Mesh(geo(new THREE.BoxGeometry(1.02, 0.15, 0.05)), redMat);
    dr.position.set(0, 0.24 + i * 0.21, 0.34); toolChest.add(dr);
    const bar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.68, 0.032, 0.04)), chromeMat);
    bar.position.set(0, 0.24 + i * 0.21, 0.37); toolChest.add(bar);
  }
  for (const [wx, wz] of [[-0.44, -0.22], [0.44, -0.22], [-0.44, 0.22], [0.44, 0.22]]) {
    const wh = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.10, 0.10, 0.08, 12)), darkMat);
    wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.10, wz); toolChest.add(wh);
  }
  const wrench = new THREE.Mesh(geo(new THREE.BoxGeometry(0.46, 0.04, 0.07)), chromeMat);
  wrench.position.set(-0.18, 1.06, 0.04); wrench.rotation.y = 0.42; toolChest.add(wrench);
  toolChest.position.set(4.15, 0, 3.65);
  toolChest.rotation.y = -0.35;
  scene.add(toolChest);

  // 쌓은 타이어 3개 + 기대 둔 타이어 1개
  const tireMat = mat(new THREE.MeshStandardMaterial({ color: 0x1a1e25, roughness: 0.90 }));
  for (let i = 0; i < 3; i++) {
    const tr = new THREE.Mesh(geo(new THREE.TorusGeometry(0.42, 0.18, 10, 20)), tireMat);
    tr.rotation.x = Math.PI / 2;
    tr.position.set(5.22, 0.18 + i * 0.34, 2.75);
    tr.castShadow = true;
    scene.add(tr);
  }
  const leanTire = new THREE.Mesh(geo(new THREE.TorusGeometry(0.42, 0.18, 10, 20)), tireMat);
  leanTire.position.set(5.68, 0.56, 3.45);
  leanTire.rotation.set(-0.34, -0.45, 0);
  leanTire.castShadow = true;
  scene.add(leanTire);

  // ── 뒤 상위 3대 전시대 (#1 금 가운데 · #2 은 왼쪽 · #3 동 오른쪽)
  const podiumSpecs = [
    { rank: 1, x: 0, z: -6.2, h: 0.34, col: 0xf5c542, rot: Math.PI },
    { rank: 2, x: -7.2, z: -5.6, h: 0.24, col: 0xdbeafe, rot: Math.PI + 0.22 },
    { rank: 3, x: 7.2, z: -5.6, h: 0.24, col: 0xd98a4e, rot: Math.PI - 0.22 },
  ];
  const podiumSlots = podiumSpecs.map((sp) => {
    const base = new THREE.Mesh(geo(new THREE.BoxGeometry(5.0, sp.h, 6.2)), padMat2);
    base.position.set(sp.x, sp.h / 2, sp.z);
    base.receiveShadow = true; base.castShadow = true;
    scene.add(base);
    const frameMat = mat(new THREE.MeshBasicMaterial({ color: sp.col }));
    for (const sx of [-1, 1]) {
      const sBar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.14, 0.06, 6.22)), frameMat);
      sBar.position.set(sp.x + sx * 2.48, sp.h + 0.01, sp.z); scene.add(sBar);
    }
    for (const sz of [-1, 1]) {
      const fBar = new THREE.Mesh(geo(new THREE.BoxGeometry(5.10, 0.06, 0.14)), frameMat);
      fBar.position.set(sp.x, sp.h + 0.01, sp.z + sz * 3.08); scene.add(fBar);
    }
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 420; pCanvas.height = 128;
    const pTex = tex(new THREE.CanvasTexture(pCanvas));
    pTex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: pTex, transparent: true, depthTest: false })));
    plaque.scale.set(4.1, 1.25, 1);
    plaque.position.set(sp.x, sp.h + 3.55, sp.z);
    plaque.renderOrder = 6;
    scene.add(plaque);
    return { ...sp, pCanvas, pTex, plaque, carObj: null };
  });

  function setTop3(entries = []) {
    for (let i = 0; i < podiumSlots.length; i++) {
      const slot = podiumSlots[i];
      if (slot.carObj) {
        slot.carObj.root.removeFromParent();
        slot.carObj.dispose();
        slot.carObj = null;
      }
      const e = entries[i] || null;
      drawRankPlaque(slot.pCanvas, slot.rank, e);
      slot.pTex.needsUpdate = true;
      slot.plaque.visible = Boolean(e);
      if (e) {
        const car = buildTunedCar(e.carId, { level: e.lv, dented: Boolean(e.dented) });
        car.root.position.set(slot.x, slot.h, slot.z);
        car.root.rotation.y = slot.rot;
        scene.add(car.root);
        slot.carObj = car;
      }
    }
  }

  // ── 귀여운 로우폴리 구경꾼 아바타 12명 (3-showroom.jpg 색감!)
  const crowdColors = [0xf59e0b, 0x2563eb, 0xef4444, 0x22c55e, 0xf8fafc, 0x8b5cf6];
  const shockTex = tex(drawBubbleTex('!', '#ef4444'));
  const cheerTex = tex(drawBubbleTex('★', '#f5c542'));
  const spectators = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const cm = mat(new THREE.MeshStandardMaterial({ color: crowdColors[i % crowdColors.length], roughness: 0.65, flatShading: true }));
    const body = new THREE.Mesh(geo(new THREE.ConeGeometry(0.32, 0.88, 8)), cm);
    body.position.y = 0.44; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(geo(new THREE.SphereGeometry(0.24, 10, 8)), cm);
    head.position.y = 1.02; head.castShadow = true; g.add(head);
    const armGeo = geo(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 6));
    const armL = new THREE.Mesh(armGeo, cm); armL.position.set(-0.28, 0.66, 0); armL.rotation.z = 0.45; g.add(armL);
    const armR = new THREE.Mesh(armGeo, cm); armR.position.set(0.28, 0.66, 0); armR.rotation.z = -0.45; g.add(armR);
    const bub = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: shockTex, transparent: true, depthTest: false })));
    bub.scale.set(0.55, 0.55, 1); bub.position.y = 1.62; bub.visible = false; g.add(bub);

    const idleAng = (i / 12) * Math.PI * 2;
    const idleR = i < 6 ? 7.6 + (i % 2) * 1.4 : 10.6;
    const idlePos = {
      x: i < 6 ? Math.cos(idleAng) * idleR * 0.95 : (i - 8.5) * 4.2,
      z: i < 6 ? -2.2 + Math.sin(idleAng) * 2.2 : -1.5 + (i % 2) * 2.4,
    };
    const watchAng = Math.PI * 0.14 + (i / 11) * Math.PI * 0.72;
    const watchR = 5.15 + (i % 3) * 0.72;
    const watchPos = {
      x: padCenter.x + Math.cos(watchAng) * (watchR * 1.08),
      z: padCenter.z - Math.sin(watchAng) * (watchR * 0.88) + 0.6,
    };
    g.position.set(idlePos.x, 0, idlePos.z);
    scene.add(g);
    spectators.push({ g, armL, armR, bub, idlePos, watchPos, ph: i * 0.73 });
  }

  let curEffectiveNight = LIGHT_CFG.dusk.night;

  function updateCrowd(dt, t, mood = 'idle', gatherCount = 6, waveRadius = -1) {
    const gathering = mood !== 'idle';
    const kMove = Math.min(1, dt * 2.8);
    for (let i = 0; i < spectators.length; i++) {
      const s = spectators[i];
      const useWatch = gathering && i < gatherCount;
      const dst = useWatch ? s.watchPos : s.idlePos;
      s.g.position.x += (dst.x - s.g.position.x) * kMove;
      s.g.position.z += (dst.z - s.g.position.z) * kMove;
      s.g.lookAt(padCenter.x, 0.5, padCenter.z);
      const dist = Math.hypot(s.g.position.x - padCenter.x, s.g.position.z - padCenter.z);

      let y = 0;
      s.armL.rotation.z = 0.45;
      s.armR.rotation.z = -0.45;
      s.bub.visible = false;
      if (mood === 'cheer' && i < gatherCount) {
        if (waveRadius >= 0 && waveRadius < dist) {
          // 에너지 파장이 아직 안 닿은 구경꾼은 긴장 상태로 대기
          y = Math.sin(t * 4.2 + s.ph) * 0.04;
        } else {
          const crest = waveRadius >= 0
            ? Math.sin(Math.max(0, Math.min(1, (waveRadius - dist) / 5.5)) * Math.PI) * 0.55
            : 0;
          y = Math.abs(Math.sin(t * 9.5 + s.ph)) * 0.46 + crest;
          s.armL.rotation.z = 2.4;
          s.armR.rotation.z = -2.4;
          if (i % 3 === 0) { s.bub.material.map = cheerTex; s.bub.visible = true; }
        }
      } else if (mood === 'shock' && i < gatherCount) {
        y = Math.abs(Math.sin(t * 14 + s.ph)) * 0.14;
        s.armL.rotation.z = 2.1;
        s.armR.rotation.z = -2.1;
        s.g.position.x += Math.sin(t * 28 + s.ph) * 0.008;
        if (i % 2 === 0) { s.bub.material.map = shockTex; s.bub.visible = true; }
      } else if (mood === 'tense' && i < gatherCount) {
        y = Math.sin(t * 4.2 + s.ph) * 0.04;
      } else {
        y = Math.abs(Math.sin(t * 2.1 + s.ph)) * 0.08;
      }
      s.g.position.y = y;
    }

    // 뒤 전시대 차도 살짝 살아 있게 유지 (암전 중 전조등·네온도 함께 점등)
    for (const slot of podiumSlots) {
      if (slot.carObj) {
        slot.carObj.update(dt, t, { drive: false, boost: false, doors: false, night: curEffectiveNight });
      }
    }
  }

  const SKY_THEMES = {
    silver: { top: 0x060b20, mid: 0x101c42, hor: 0x1f3060, fog: 0x121b38, stars: 0.60, aurora: 0, hemiCol: 0x5c72ad, sunCol: 0x9db8ff },
    gold: { top: 0x0a0922, mid: 0x26183d, hor: 0xc27b2b, fog: 0x2c1d34, stars: 0.78, aurora: 0, hemiCol: 0x9b79b8, sunCol: 0xffc870 },
    platinum: { top: 0x04091b, mid: 0x0b1d3d, hor: 0x1a5473, fog: 0x0b1c36, stars: 1.0, aurora: 1.0, hemiCol: 0x6ba6c8, sunCol: 0xcffafe },
    gloom: { top: 0x28303e, mid: 0x454f60, hor: 0x6a7486, fog: 0x586274, stars: 0, aurora: 0, hemiCol: 0x8792a3, sunCol: 0xaab4c4 },
  };

  let curLight = LIGHT_CFG.dusk;
  let curTimeKey = 'dusk';
  const baseTop = new THREE.Color(LIGHT_CFG.dusk.top);
  const baseMid = new THREE.Color(LIGHT_CFG.dusk.mid);
  const baseHor = new THREE.Color(LIGHT_CFG.dusk.low);
  const _cTmp = new THREE.Color();
  const _cGray = new THREE.Color();
  const _cPulse = new THREE.Color(0xffd48a);

  const applyDesatInPlace = (col, amt) => {
    if (amt <= 0.001) return;
    const lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
    _cGray.setRGB(lum, lum, lum);
    col.lerp(_cGray, amt);
  };

  function blendColor(baseHex, themeHex, blk, des, out, pulseAmt = 0) {
    out.setHex(baseHex);
    if (themeHex != null && blk > 0.001) {
      _cTmp.setHex(themeHex);
      if (pulseAmt > 0.001) _cTmp.lerp(_cPulse, pulseAmt);
      out.lerp(_cTmp, blk);
    }
    applyDesatInPlace(out, des);
  }

  function applyTime(timeKey) {
    curTimeKey = LIGHT_CFG[timeKey] ? timeKey : 'dusk';
    curLight = LIGHT_CFG[curTimeKey];
    const c = curLight;
    baseTop.set(c.top);
    baseMid.set(c.mid);
    baseHor.set(c.low);
    skyUniforms.uTop.value.copy(baseTop);
    skyUniforms.uMid.value.copy(baseMid);
    skyUniforms.uHor.value.copy(baseHor);

    scene.fog.color.setHex(c.fog);
    scene.environmentIntensity = c.envI;
    snowMat.color.setHex(c.snow);
    brickMat.color.setHex(c.brick);
    seaMat.color.setHex(c.sea);
    hemi.color.setHex(c.hemiUp);
    hemi.groundColor.setHex(c.hemiDown);
    hemi.intensity = c.hemiI;
    sun.color.setHex(c.sunCol);
    sun.intensity = c.sunI;
    sun.position.set(...c.sunPos);
    starMat.opacity = c.stars;
    auroraMesh.visible = false;
    auroraMat.opacity = 0;
    curEffectiveNight = c.night;
    for (const h of lampHalos) h.material.opacity = c.lampGlow * 0.65;
    for (const p of lampPools) p.material.opacity = c.lampGlow * 0.34;
  }

  function getEffectiveNight(blackout = 0) {
    return Math.max(curLight.night, blackout >= 0.25 ? 1 : 0);
  }

  // 연출 중 급암전·하늘 변화·오로라·가로등 점등·채도 감소 (모두 3D 값만 바꿔 CSS 필터/렉 0)
  function applyStageDrama({ dimAmt = 0, blackout = 0, skyTheme = 'none', skyPulse = 0, desatAmt = 0, rimHex = null, t = 0 } = {}) {
    const dim = Math.max(0, Math.min(0.65, dimAmt));
    const blk = Math.max(0, Math.min(1, blackout));
    const des = Math.max(0, Math.min(1, desatAmt));
    const pulse = Math.max(0, Math.min(1, skyPulse));
    const c = curLight;
    const theme = SKY_THEMES[skyTheme] || null;
    const effBlk = theme ? blk : 0;

    // 하늘 그라데이션 보간 + 금빛 맥동
    skyUniforms.uTop.value.copy(baseTop);
    skyUniforms.uMid.value.copy(baseMid);
    skyUniforms.uHor.value.copy(baseHor);
    if (theme && effBlk > 0.001) {
      skyUniforms.uTop.value.lerp(_cTmp.setHex(theme.top), effBlk);
      skyUniforms.uMid.value.lerp(_cTmp.setHex(theme.mid), effBlk);
      _cTmp.setHex(theme.hor);
      if (skyTheme === 'gold' && pulse > 0.001) _cTmp.lerp(_cPulse, pulse * 0.35);
      skyUniforms.uHor.value.lerp(_cTmp, effBlk);
    }
    applyDesatInPlace(skyUniforms.uTop.value, des);
    applyDesatInPlace(skyUniforms.uMid.value, des);
    applyDesatInPlace(skyUniforms.uHor.value, des);

    // 조명 세기 (스포트라이트 암전)
    hemi.intensity = c.hemiI * (1 - Math.max(dim * 0.52, effBlk * 0.76));
    sun.intensity = c.sunI * (1 - Math.max(dim * 0.58, effBlk * 0.80));
    scene.environmentIntensity = c.envI * (1 - Math.max(dim * 0.30, effBlk * 0.42));

    // 조명·안개·지형 색
    blendColor(c.hemiUp, theme?.hemiCol, effBlk, des, hemi.color);
    _cTmp.setHex(c.hemiDown);
    if (theme && effBlk > 0.001) _cTmp.multiplyScalar(1 - effBlk * 0.45);
    applyDesatInPlace(_cTmp, des);
    hemi.groundColor.copy(_cTmp);
    blendColor(c.sunCol, theme?.sunCol, effBlk, des, sun.color);
    blendColor(c.fog, theme?.fog, effBlk, des, scene.fog.color);
    blendColor(c.snow, null, 0, des, snowMat.color);
    blendColor(c.brick, null, 0, des, brickMat.color);
    blendColor(c.sea, null, 0, des, seaMat.color);

    // 별·가로등·전조등 밤 상태
    starMat.opacity = theme ? Math.max(c.stars, effBlk * theme.stars) : c.stars;
    const lampK = Math.max(c.lampGlow, effBlk * 0.85);
    for (const h of lampHalos) h.material.opacity = lampK * 0.65;
    for (const p of lampPools) p.material.opacity = lampK * 0.34;
    curEffectiveNight = getEffectiveNight(effBlk);

    // 오로라 커튼 (11~13강 전용)
    const au = theme && theme.aurora > 0 && effBlk > 0.02;
    auroraMesh.visible = au;
    if (au) {
      auroraMat.opacity = effBlk * theme.aurora * (0.88 + pulse * 0.18);
      auroraTex.offset.x = (t * 0.03) % 1;
    }

    rimMat.color.setHex(rimHex != null ? rimHex : (effBlk > 0.15 || dim > 0.12 ? 0xffd48a : 0xffdf99));
  }

  function applyStageMood(dimAmt = 0, desatAmt = 0, rimHex = null) {
    applyStageDrama({ dimAmt, desatAmt, rimHex });
  }

  function applyDramaDim(dimAmt = 0) {
    applyStageDrama({ dimAmt });
  }

  applyTime('dusk');

  return {
    padCenter,
    applyTime,
    applyStageDrama,
    applyStageMood,
    applyDramaDim,
    getEffectiveNight,
    setTop3,
    updateCrowd,
    getNight: () => curLight.night,
    getTimeKey: () => curTimeKey,
    dispose() {
      for (const slot of podiumSlots) {
        if (slot.carObj) slot.carObj.dispose();
      }
      for (const g of ownGeos) g.dispose();
      for (const m of ownMats) m.dispose();
      for (const t of ownTexs) t.dispose();
      envRT.dispose();
    },
  };
}

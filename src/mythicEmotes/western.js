// 🤠 신화 감정표현 3: 하이눈 보안관 (myth_western)
// 하이눈 매그넘 연장선 — 세피아 석양 사막의 정오 결투 에필로그 (유연한 총잡이 S커브 모션 · 스튜디오 FM/신스 웨스턴 오디오 · WANTED 포스터 프리즈 프레임)
import * as THREE from 'three';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import { GUN_GRIP, gunVictory } from '../mythGun.js';
import { plazaPair } from './plazaPair.js';
import { playGunshot } from '../audio.js';
import { bladeAt } from '../motion/poses.js';
import {
  clamp,
  lerp,
  lin,
  smoothstep,
  easeOut,
  easeOutBack,
  spike,
  spring,
  bump,
  evalKeys,
  fovKick,
} from './stage.js';

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

function hash01(i, salt = 1) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// 3D 총구 십자 섬광(Muzzle Flash) 텍스처
function makeMuzzleTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,245,1)');
    gr.addColorStop(0.24, 'rgba(255,220,95,0.96)');
    gr.addColorStop(0.58, 'rgba(255,95,28,0.52)');
    gr.addColorStop(1, 'rgba(255,50,15,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
    g.fillStyle = '#fffbe0';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? 120 : 82;
      const th = i % 2 === 0 ? 18 : 10;
      g.save();
      g.translate(m, m);
      g.rotate(a);
      g.beginPath();
      g.moveTo(0, -th);
      g.lineTo(len, 0);
      g.lineTo(0, th);
      g.closePath();
      g.fill();
      g.restore();
    }
  });
}

// 사막 협곡 + 살룬 나무 마루 바닥 텍스처
function makeWesternFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 10, m, m, m);
    gr.addColorStop(0, 'rgba(198,132,70,0.97)');
    gr.addColorStop(0.52, 'rgba(154,90,44,0.9)');
    gr.addColorStop(0.84, 'rgba(104,52,26,0.48)');
    gr.addColorStop(1, 'rgba(72,34,16,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);

    g.strokeStyle = 'rgba(66,30,12,0.42)';
    g.lineWidth = 2.4;
    for (let i = 0; i < 22; i++) {
      let x = 80 + hash01(i, 1) * (w - 160);
      let y = 80 + hash01(i, 2) * (w - 160);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (hash01(i * 7 + k, 3) - 0.5) * 62;
        y += (hash01(i * 7 + k, 4) - 0.5) * 62;
        g.lineTo(x, y);
      }
      g.stroke();
    }

    g.save();
    g.globalAlpha = 0.42;
    g.fillStyle = '#7a4520';
    g.fillRect(88, 286, 336, 130);
    g.strokeStyle = '#3b1c0a';
    g.lineWidth = 3;
    for (let y = 290; y <= 414; y += 26) {
      g.beginPath();
      g.moveTo(88, y);
      g.lineTo(424, y);
      g.stroke();
    }
    g.restore();
  });
}

// 3D 회전초 (Tumbleweed)
function makeTumbleweed(scale = 1) {
  const g = new THREE.Group();
  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.22 * scale, 1),
    new THREE.MeshStandardMaterial({ color: '#8f6034', wireframe: true, roughness: 0.92 }),
  );
  const inner = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.15 * scale, 0),
    new THREE.MeshStandardMaterial({ color: '#a87542', roughness: 0.95, flatShading: true }),
  );
  inner.scale.set(1.12, 0.86, 0.94);
  g.add(wire, inner);
  return g;
}

// 3D 황금 보안관 6각 별 배지 (Sheriff Star)
function makeSheriffStar(scale = 1) {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd452',
    emissive: '#b86810',
    emissiveIntensity: 0.35,
    metalness: 0.78,
    roughness: 0.24,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#fff1b8',
    emissive: '#d68a1e',
    emissiveIntensity: 0.4,
    metalness: 0.85,
    roughness: 0.18,
  });

  const shape = new THREE.Shape();
  const spikes = 6;
  const outerR = 0.42 * scale;
  const innerR = 0.19 * scale;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const starMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.05 * scale, bevelEnabled: true, bevelThickness: 0.015 * scale, bevelSize: 0.012 * scale, bevelSegments: 2 }),
    goldMat,
  );
  starMesh.position.z = -0.025 * scale;
  g.add(starMesh);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 * scale, 0.024 * scale, 8, 32), rimMat);
  g.add(ring);
  const ballGeo = new THREE.SphereGeometry(0.036 * scale, 8, 8);
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2 - Math.PI / 2;
    const b = new THREE.Mesh(ballGeo, rimMat);
    b.position.set(Math.cos(a) * outerR, Math.sin(a) * outerR, 0);
    g.add(b);
  }
  return g;
}

// 3D 살룬 나무 울타리(말뚝) 소품
function makeSaloonPost(side = 1) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#6b3b1e', roughness: 0.9 });
  const darkWood = new THREE.MeshStandardMaterial({ color: '#472512', roughness: 0.92 });
  const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), wood);
  post1.position.set(0, 0.52, 0);
  const post2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.11), wood);
  post2.position.set(side * 0.95, 0.48, -0.35);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.075, 0.075), darkWood);
  rail.position.set(side * 0.48, 0.78, -0.17);
  rail.rotation.y = side * 0.34;
  g.add(post1, post2, rail);
  return g;
}

// 3D 패자용 카우보이/무법자 모자 (총알 스치면 뿅! 날아감)
function makeBanditHat(color = '#4a2918') {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  const bandMat = new THREE.MeshStandardMaterial({ color: '#c43624', roughness: 0.65 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.032, 18), mat);
  brim.scale.set(1.12, 1, 0.92);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.19, 16), mat);
  crown.position.y = 0.1;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.194, 0.045, 16), bandMat);
  band.position.y = 0.035;
  g.add(brim, crown, band);
  return g;
}

// 승자 유연 바디 키프레임 (총잡이 S커브 → 연기 불기 틸트 → 힙샷 코일/반동 → WANTED 히어로 포즈)
const WINNER_KEYS = [
  { t: 0.0, fwd: 0.08, side: -0.26, twist: 0.35, squash: 0.96, gaze: 0.9, hipRoll: 0.15, hRx: -0.05, hRy: -0.12, hRz: -0.06, rotY: Math.PI },
  { t: 1.2, how: 'io', fwd: 0.04, side: -0.28, twist: 0.38, squash: 1.0, gaze: 0.9, hipRoll: 0.16, hRx: -0.04, hRy: -0.15, hRz: -0.08, rotY: Math.PI + 0.05 },
  { t: 1.55, how: 'out', fwd: -0.12, side: 0.22, twist: 0.26, squash: 1.03, gaze: 0.85, hipRoll: -0.13, hRx: 0.12, hRy: -0.24, hRz: 0.15, rotY: Math.PI + 0.08 },
  { t: 2.15, how: 'io', fwd: -0.08, side: 0.18, twist: 0.22, squash: 1.01, gaze: 0.9, hipRoll: -0.1, hRx: 0.08, hRy: -0.2, hRz: 0.12, rotY: Math.PI + 0.06 },
  { t: 2.38, how: 'in', fwd: 0.26, side: -0.14, twist: -0.24, squash: 0.86, gaze: 0.95, hipRoll: 0.08, hRx: -0.14, hRy: 0.16, hRz: -0.06, rotY: Math.PI - 0.18 },
  { t: 2.48, how: 'out', fwd: -0.26, side: -0.22, twist: -0.44, squash: 1.12, gaze: 0.9, hipRoll: 0.14, hRx: -0.16, hRy: 0.22, hRz: -0.1, rotY: Math.PI - 0.24 },
  { t: 3.1, how: 'io', fwd: -0.06, side: -0.2, twist: -0.12, squash: 0.98, gaze: 0.92, hipRoll: 0.12, hRx: -0.04, hRy: 0.05, hRz: -0.04, rotY: Math.PI - 0.05 },
  { t: 3.85, how: 'back', fwd: -0.1, side: -0.28, twist: 0.36, squash: 1.02, gaze: 0.95, hipRoll: 0.16, hRx: -0.06, hRy: -0.14, hRz: -0.08, rotY: Math.PI + 0.12 },
  { t: 6.0, how: 'io', fwd: -0.1, side: -0.26, twist: 0.35, squash: 1.0, gaze: 0.95, hipRoll: 0.15, hRx: -0.05, hRy: -0.14, hRz: -0.07, rotY: Math.PI + 0.12 },
];

// 시네마틱 카메라 키프레임 (로우 더치앵글 → 연기 클로즈업 → 힙샷 와이드 → WANTED 포스터 스냅)
const WESTERN_CAM_KEYS = [
  { t: 0.0, pos: [1.48, 0.76, 3.88], look: [0, 0.92, 0.1], fov: 46, roll: -0.14 },
  { t: 1.25, how: 'inout', pos: [0.56, 1.02, 2.74], look: [-0.08, 1.06, 0.2], fov: 39, roll: -0.07 },
  { t: 2.22, how: 'io', pos: [-0.26, 1.12, 2.26], look: [-0.08, 1.08, 0.2], fov: 35, roll: -0.04 },
  { t: 2.48, how: 'out', pos: [-0.15, 1.18, 2.62], look: [-0.04, 1.02, -0.15], fov: 40, roll: 0.04 },
  { t: 3.62, how: 'io', pos: [0.36, 1.38, 3.76], look: [0, 0.95, -0.68], fov: 44, roll: 0.05 },
  { t: 4.12, how: 'back', pos: [0.18, 1.22, 3.26], look: [0.12, 0.95, -0.24], fov: 40, roll: -0.038 },
  { t: 6.0, how: 'io', pos: [0.14, 1.23, 3.22], look: [0.12, 0.95, -0.24], fov: 39.5, roll: -0.032 },
];

export const western = {
  id: 'myth_western',
  name: '하이눈 보안관',
  emo: '🤠',
  theme: 'western',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#220e05', '#c96a1c', '#ffe9a8'],

  playVictory(ctx) {
    // 1. 석양 정오 세피아-골드 조명
    ctx.setLight({
      sky: new THREE.Color('#ffe2b0'),
      ground: new THREE.Color('#9c4a1e'),
      hi: 1.65,
      sun: new THREE.Color('#ffcb6b'),
      si: 2.95,
      sunPos: new THREE.Vector3(-2.6, 3.5, 4.0),
      sunAt: new THREE.Vector3(0, 0.85, 0),
    });

    // 2. 무대 소품: 사막+살룬 마루 바닥, 양옆 나무 울타리, 회전초, 황금 보안관 배지
    const floor = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 40),
      new THREE.MeshBasicMaterial({ map: makeWesternFloorTex(), transparent: true, depthWrite: false }),
    ));
    floor.rotation.x = -Math.PI / 2;

    const postL = ctx.add(makeSaloonPost(-1));
    postL.position.set(-2.35, 0, -1.2);
    const postR = ctx.add(makeSaloonPost(1));
    postR.position.set(2.35, 0, -1.2);

    const tumble = ctx.add(makeTumbleweed(1.0));
    const sheriffStar = ctx.add(makeSheriffStar(1.15));
    sheriffStar.position.set(-1.05, 1.55, -0.35);

    // 모래바람 파티클 (56개, 1 draw call)
    const DUST = 56;
    const dustPos = new Float32Array(DUST * 3);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustPts = ctx.add(new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: fxTex('puff'),
        color: '#f4ca88',
        size: 0.16,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      }),
    ));
    dustPts.frustumCulled = false;
    const dusts = [];
    for (let i = 0; i < DUST; i++) {
      dusts.push({
        x0: (hash01(i, 11) - 0.5) * 7.6,
        y0: 0.08 + hash01(i, 12) * 1.9,
        z0: -2.8 + hash01(i, 13) * 5.0,
        v: 1.1 + hash01(i, 14) * 1.5,
        ph: hash01(i, 15) * Math.PI * 2,
      });
    }

    // 패들 끝에서 모락모락 피어오르는 3D 연기 구름
    const SMOKE_N = 8;
    const smokeGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const smokes = [];
    for (let i = 0; i < SMOKE_N; i++) {
      const m = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({ color: '#f5efe4', transparent: true, opacity: 0, depthWrite: false }),
      );
      ctx.add(m);
      smokes.push(m);
    }

    // 사격 이펙트: 총구 십자 섬광 + 코믹 탄환 광선 + 황동 탄피
    const muzzle = ctx.add(new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeMuzzleTex(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ));

    const tracerGeo = new THREE.CylinderGeometry(0.022, 0.01, 1, 6, 1, true);
    tracerGeo.rotateX(Math.PI / 2);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: '#fff4be',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const tracer = ctx.add(new THREE.Mesh(tracerGeo, tracerMat));

    const casing = ctx.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.055, 8),
      new THREE.MeshStandardMaterial({
        color: '#ffd254',
        metalness: 0.78,
        roughness: 0.24,
        emissive: '#a86410',
        emissiveIntensity: 0.35,
      }),
    ));
    casing.visible = false;

    // 패자별 모자 & 연기 퍼프 (1v1 = 1명, 2v2 = 2명 모두 대응)
    const loserProps = ctx.losers.map((_, i) => {
      const hat = ctx.add(makeBanditHat(i === 0 ? '#4a2918' : '#332422'));
      const puff = ctx.add(new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: fxTex('puff'),
          color: '#fff2d8',
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ));
      return { hat, puff };
    });

    // 3. 2D 오버레이: 서부 영화 레터박스 → 양피지 WANTED / SHERIFF OF THE TABLE 포스터 프레임
    const safeName = escHtml(ctx.winnerName);
    const s0 = ctx.score?.[0] ?? 11;
    const s1 = ctx.score?.[1] ?? 5;
    const deputyLine = ctx.teammate && ctx.teammateName
      ? `<div style="font-size:12px;letter-spacing:.14em;color:#f5d59c;margin-top:2px;opacity:.92">DEPUTY · ${escHtml(ctx.teammateName)}</div>`
      : '';

    ctx.overlayEl.innerHTML = `
      <div class="w-root" style="position:absolute;inset:0;font-family:'Black Han Sans',Pretendard,sans-serif;overflow:hidden;">
        <div class="w-vig" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(38,14,4,.78);opacity:.72;"></div>
        <div class="w-bar-top" style="position:absolute;left:0;right:0;top:0;height:10vh;background:#120804;box-shadow:0 4px 20px rgba(0,0,0,.65);transform-origin:top;"></div>
        <div class="w-bar-bot" style="position:absolute;left:0;right:0;bottom:0;height:10vh;background:#120804;box-shadow:0 -4px 20px rgba(0,0,0,.65);transform-origin:bottom;"></div>
        <div class="w-flash" style="position:absolute;inset:0;background:radial-gradient(circle,#fff9e2 0%,#ffbe55 48%,rgba(190,65,15,.4) 100%);opacity:0;"></div>
        <div class="w-sfx" style="position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(.5);opacity:0;padding:.7vh 2.8vh;border-radius:10px;background:linear-gradient(135deg,#fff6d6,#f5b952);border:4px solid #3a1707;box-shadow:0 8px 24px rgba(28,8,0,.65);color:#3a1707;font-size:min(5.2vh,7.6vw);letter-spacing:.08em;white-space:nowrap;">탕!!</div>
        <div class="w-poster" style="position:absolute;inset:2.8vh 4vw;border:5px double #e8c482;border-radius:8px;box-shadow:inset 0 0 0 3px rgba(56,24,8,.85),inset 0 0 60px rgba(82,38,10,.55),0 0 0 12vh rgba(26,11,4,.52);opacity:0;transform:scale(1.06);">
          <div style="position:absolute;left:50%;top:2.2vh;transform:translateX(-50%);padding:.9vh 3.8vh;background:linear-gradient(180deg,#f5deb0,#dcb36d);border:3px solid #4a210a;box-shadow:0 6px 20px rgba(24,9,2,.65);text-align:center;">
            <div style="font-size:min(1.6vh,2.5vw);letter-spacing:.34em;color:#6e2f0e;font-weight:800;">★ WANTED · HIGH NOON CHAMPION ★</div>
            <div style="font-size:min(3.8vh,5.8vw);color:#2b1104;letter-spacing:.12em;line-height:1.08;text-shadow:0 2px 0 rgba(255,244,210,.75);white-space:nowrap;">SHERIFF OF THE TABLE</div>
          </div>
          <div style="position:absolute;left:50%;bottom:2.4vh;transform:translateX(-50%);min-width:min(340px,78vw);padding:1.2vh 3.4vh;background:linear-gradient(180deg,rgba(48,21,8,.92),rgba(28,11,4,.95));border:2.5px solid #e6be74;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,.6);text-align:center;">
            <div style="font-size:min(3.2vh,5vw);color:#ffe9a8;letter-spacing:.09em;text-shadow:0 2px 10px rgba(255,165,40,.45);white-space:nowrap;">★ ${safeName} ★</div>
            ${deputyLine}
            <div style="margin-top:.45vh;font-size:min(2vh,3.1vw);color:#f3c26b;letter-spacing:.22em;font-weight:800;">BOUNTY &nbsp; ${s0} - ${s1} &nbsp; ★</div>
          </div>
        </div>
      </div>
    `;

    const barTop = ctx.overlayEl.querySelector('.w-bar-top');
    const barBot = ctx.overlayEl.querySelector('.w-bar-bot');
    const flashEl = ctx.overlayEl.querySelector('.w-flash');
    const sfxEl = ctx.overlayEl.querySelector('.w-sfx');
    const posterEl = ctx.overlayEl.querySelector('.w-poster');

    const vStart = new THREE.Vector3();
    const vEnd = new THREE.Vector3();
    const vDir = new THREE.Vector3();

    return {
      tick(t) {
        // --- A. 스튜디오 웨스턴 사운드 타임라인 (FM 종 · 실린더 틱 · 비브라토 휘파람 & 트왕 기타 · 총성 임팩트 & 스테레오 도탄) ---
        ctx.audio.once('w_bell', () => {
          // 공명감 깊은 정오의 교회 종 (FM + 리버브 0.8)
          ctx.audio.fm({ carrier: 220, modRatio: 2.756, modIndex: 2.8, dur: 2.2, gain: 0.2, attack: 0.004, pan: -0.2, wet: 0.8 });
          ctx.audio.fm({ carrier: 440, modRatio: 2.0, modIndex: 1.6, dur: 1.7, gain: 0.11, attack: 0.005, pan: 0.2, wet: 0.85 });
          ctx.audio.mode({ freq: 110, amp: 0.16, decay: 0.9, wet: 0.7 });
        });
        if (t >= 0.18) {
          ctx.audio.once('w_spin', () => {
            // 리볼버 실린더 금속 회전 "차르르르륵!"
            for (let i = 0; i < 7; i++) {
              ctx.audio.tick({
                freq: 3600 + i * 240,
                q: 5.5,
                dur: 0.009,
                gain: 0.22,
                start: i * 0.065,
                pan: lerp(-0.35, 0.35, i / 6),
                wet: 0.25,
              });
            }
          });
        }
        if (t >= 0.44) {
          ctx.audio.once('w_whistle', () => {
            // 비브라토 스파게티 웨스턴 휘파람 멜로디
            ctx.audio.melody(
              [
                [0.0, 880, 0.2, 0.1],
                [0.2, 1174.66, 0.18, 0.11],
                [0.38, 1046.5, 0.16, 0.1],
                [0.56, 880, 0.26, 0.1],
                [0.84, 698.46, 0.2, 0.095],
                [1.06, 880, 0.36, 0.11],
              ],
              {
                voice: 'synth',
                type: 'sine',
                detuneCents: 4,
                filterStart: 3200,
                filterEnd: 2200,
                vibratoHz: 5.8,
                vibratoCents: 26,
                attack: 0.035,
                wet: 0.65,
              },
            );
            // 트왕 스파게티 기타 플럭
            ctx.audio.melody(
              [
                [0.04, 146.83, 0.45, 0.13],
                [0.09, 220.0, 0.42, 0.11],
                [0.14, 293.66, 0.45, 0.11],
                [0.82, 174.61, 0.45, 0.12],
                [0.87, 220.0, 0.42, 0.1],
                [0.92, 349.23, 0.48, 0.11],
              ],
              {
                voice: 'synth',
                type: 'sawtooth',
                detuneCents: 7,
                filterStart: 2500,
                filterEnd: 380,
                q: 2.6,
                attack: 0.006,
                pan: -0.35,
                wet: 0.48,
              },
            );
          });
        }
        if (t >= 1.32) {
          ctx.audio.once('w_blow', () => {
            // 패들 끝 연기 불기 "후~" (부드러운 필터 스윕 버스트)
            ctx.audio.burst({ f0: 2700, f1: 1150, q: 2.8, type: 'bandpass', dur: 0.52, gain: 0.18, attack: 0.09, pan: 0.1, wet: 0.35 });
          });
        }
        if (t >= 2.40) {
          ctx.audio.once('w_shot', () => {
            // 탕!! 묵직한 복합 총성 임팩트 + 화약 크랙 버스트 + 스테레오 도탄 "피융!" + 모자 "뿅!"
            if (!playGunshot()) { // 리볼버를 든 사람이 있으면 총소리 파일로
              ctx.audio.impact({ subFreq: 52, punch: 0.72, crackleCount: 14, filterFreq: 2200, pan: -0.05, wet: 0.55 });
              ctx.audio.burst({ f0: 3400, f1: 380, q: 0.9, type: 'bandpass', dur: 0.22, gain: 0.42, attack: 0.002, wet: 0.5 });
            }
            // 스테레오 리코셰 "피융~" (좌 → 우)
            ctx.audio.synth({
              freq: 2250,
              freqEnd: 520,
              type: 'sine',
              detuneCents: 6,
              filterStart: 4200,
              filterEnd: 1200,
              dur: 0.26,
              gain: 0.13,
              attack: 0.008,
              start: 0.07,
              pan: -0.68,
              wet: 0.62,
            });
            ctx.audio.synth({
              freq: 560,
              freqEnd: 1640,
              type: 'sine',
              detuneCents: 6,
              filterStart: 3600,
              filterEnd: 1800,
              dur: 0.2,
              gain: 0.1,
              attack: 0.01,
              start: 0.32,
              pan: 0.7,
              wet: 0.65,
            });
            // 모자 팝업 "뿅!"
            ctx.audio.mode({ freq: 520, amp: 0.18, decay: 0.14, glide: -0.45, start: 0.12, pan: 0.15, wet: 0.35 });
          });
        }
        if (t >= 3.80) {
          ctx.audio.once('w_poster', () => {
            // WANTED 포스터 스탬프 임팩트 + 웨스턴 피날레 코드 + 보안관 배지 FM 차임
            ctx.audio.impact({ subFreq: 64, punch: 0.52, crackleCount: 6, filterFreq: 1100, wet: 0.45 });
            ctx.audio.melody(
              [
                [0.04, 146.83, 1.2, 0.14],
                [0.08, 220.0, 1.15, 0.12],
                [0.12, 293.66, 1.15, 0.12],
                [0.16, 369.99, 1.1, 0.11],
                [0.2, 440.0, 1.15, 0.12],
              ],
              { voice: 'synth', type: 'sawtooth', detuneCents: 10, filterStart: 2200, filterEnd: 520, attack: 0.012, wet: 0.62 },
            );
            ctx.audio.fm({ carrier: 880, modRatio: 2.0, modIndex: 1.4, dur: 0.9, gain: 0.1, start: 0.18, pan: -0.3, wet: 0.75 });
          });
        }

        // --- B. 모래바람 & 회전초 & 보안관 별 배지 ---
        for (let i = 0; i < DUST; i++) {
          const d = dusts[i];
          const x = ((d.x0 + t * d.v + 4.0) % 8.0) - 4.0;
          const y = d.y0 + Math.sin(t * 2.2 + d.ph) * 0.09;
          dustPos[i * 3] = x;
          dustPos[i * 3 + 1] = y;
          dustPos[i * 3 + 2] = d.z0;
        }
        dustGeo.attributes.position.needsUpdate = true;

        const twX = lerp(-3.4, 3.6, clamp(t / 5.4));
        tumble.position.set(twX, 0.22 + Math.abs(Math.sin(t * 5.2)) * 0.16, 1.35 + Math.sin(t * 1.4) * 0.22);
        tumble.rotation.set(t * 2.4, t * 1.1, -t * 4.5);

        const starIn = easeOutBack(lin(t, 3.55, 4.15));
        sheriffStar.scale.setScalar(0.65 + 0.45 * starIn);
        sheriffStar.position.set(-1.12, 1.48 + Math.sin(t * 2.2) * 0.05, -0.35);
        sheriffStar.rotation.y = Math.sin(t * 1.6) * 0.28 + (1 - starIn) * 1.4;

        // --- C. 승자 유연 바디 모션 (evalKeys + bump 예비동작 + spring 탄성 반동) ---
        const wk = evalKeys(WINNER_KEYS, t);
        const drawCoil = bump(t, 2.18, 0.22);
        const shotSpring = spring(t, 2.40, 22, 7);
        const freezeSpring = spring(t, 3.80, 14, 6);
        const spinK = lin(t, 0.15, 1.25);
        const recoilK = spike(t, 2.43, 0.04, 0.28, 1);
        const poseK = smoothstep(lin(t, 3.1, 3.85));

        let armRx = -0.3;
        let armRy = 0.15;
        let armRz = 0;
        if (t < 1.25) {
          armRx = -0.75 + spinK * Math.PI * 6;
          armRy = 0.2;
          armRz = 0.25;
        } else if (t < 2.15) {
          const b = smoothstep(lin(t, 1.25, 1.55));
          armRx = lerp(-0.75, -1.58, b);
          armRy = lerp(0.2, -0.36, b);
          armRz = lerp(0.25, -0.34, b);
        } else if (t < 3.1) {
          const d = easeOut(lin(t, 2.15, 2.40));
          armRx = lerp(-1.58, -1.32, d) - recoilK * 0.58;
          armRy = lerp(-0.36, 0.44, d);
          armRz = lerp(-0.34, 0.18, d);
        } else {
          armRx = lerp(-1.32, -0.62, poseK);
          armRy = lerp(0.44, 0.28, poseK);
          armRz = lerp(0.18, 0.22, poseK);
        }

        // 🤠 짝 탁구채(리볼버)면 진짜 총으로, 불꽃·탄환·탄피도 진짜 총구에서 (docs/dev/paddle-myth.md)
        const gun = ctx.winner.paddleModel?.userData.pair === 'western' ? gunVictory(ctx.winner, t) : null;
        if (gun) ctx.winner.arm.rotation.order = 'YXZ';
        ctx.poseChar(ctx.winner, {
          pos: [0, Math.max(0, shotSpring * 0.04), 0.25],
          rotY: wk.rotY,
          bend: {
            fwd: wk.fwd + drawCoil * 0.12 - shotSpring * 0.18 + freezeSpring * 0.05,
            side: wk.side + freezeSpring * 0.06,
            twist: wk.twist - shotSpring * 0.22,
            squash: clamp(wk.squash - drawCoil * 0.08 + shotSpring * 0.08, 0.72, 1.24),
            gaze: wk.gaze,
          },
          hipRoll: wk.hipRoll - freezeSpring * 0.04,
          headRot: [wk.hRx - shotSpring * 0.1, wk.hRy, wk.hRz],
          ...(gun || { armRot: [armRx, armRy, armRz] }),
          leftHand: [-0.34, 0.76 + 0.08 * poseK, 0.12],
        });
        if (gun && (t < 2.42 || !ctx.muzzleAt)) ctx.muzzleAt = bladeAt(ctx.winner, ctx.muzzleAt || new THREE.Vector3());
        const mz = gun ? ctx.muzzleAt.toArray() : [-0.34, 0.98, 0.02];

        // 2v2 팀원: t >= 4.0 부보안관(Deputy) 스웨거 S커브 합류
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.62));
          const jSpr = spring(t, 4.48, 16, 6);
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [lerp(1.58, 0.92, jk), Math.sin(jk * Math.PI) * 0.15, lerp(0.65, 0.42, jk)],
            rotY: Math.PI - 0.18 * jk,
            bend: {
              fwd: -0.08 * jk + jSpr * 0.06,
              side: 0.26 * jk,
              twist: -0.28 * jk,
              squash: clamp(1 - Math.sin(jk * Math.PI) * 0.08 + jSpr * 0.05, 0.8, 1.15),
              gaze: 0.92,
            },
            hipRoll: -0.15 * jk,
            headRot: [-0.04 * jk, 0.16 * jk, 0.08 * jk],
            armRot: [-0.95 * jk, -0.25, -0.2],
          });
        }

        // --- D. 패들 끝 3D 연기 구름 ("후~" & 사격 후) ---
        const smokeWin1 = t >= 1.32 && t <= 2.28;
        const smokeWin2 = t >= 2.52 && t <= 3.78;
        for (let i = 0; i < SMOKE_N; i++) {
          const sm = smokes[i];
          let active = false;
          let age = 0;
          if (smokeWin1) {
            age = (t - 1.32 - i * 0.075) / 0.75;
            active = age > 0 && age < 1;
          } else if (smokeWin2) {
            age = (t - 2.52 - i * 0.09) / 0.9;
            active = age > 0 && age < 1;
          }
          if (!active) {
            sm.visible = false;
          } else {
            sm.visible = true;
            const ox = smokeWin1 ? -0.18 : -0.32;
            const oy = smokeWin1 ? 1.15 : 0.96;
            const oz = smokeWin1 ? 0.52 : 0.45;
            sm.position.set(
              ox + Math.sin(age * 5 + i) * 0.1 + age * 0.24,
              oy + age * 0.72,
              oz + Math.cos(age * 4 + i) * 0.08,
            );
            sm.scale.setScalar(0.55 + age * 1.45);
            sm.material.opacity = Math.sin(age * Math.PI) * 0.58;
          }
        }

        // --- E. "탕!" 총구 섬광, 코믹 탄환 광선, 황동 탄피 ---
        const flashAmp = spike(t, 2.42, 0.03, 0.18, 1);
        muzzle.visible = flashAmp > 0.02;
        if (muzzle.visible) {
          muzzle.position.set(...mz);
          muzzle.scale.setScalar((0.55 + flashAmp * 0.95) * (ctx.reducedMotion ? 0.65 : 1));
          muzzle.material.opacity = flashAmp * (ctx.reducedMotion ? 0.55 : 0.95);
        }

        const bulletK = lin(t, 2.40, 2.66);
        const bulletVis = t >= 2.40 && t <= 2.72;
        tracer.visible = bulletVis;
        if (bulletVis) {
          const targetX = ctx.losers.length > 1 ? 0 : 0.05;
          vStart.set(mz[0], mz[1], mz[2] + 0.03);
          vEnd.set(targetX, 1.42, -2.25);
          vDir.subVectors(vEnd, vStart);
          const dist = vDir.length();
          tracer.position.copy(vStart).addScaledVector(vDir, clamp(bulletK, 0, 1) * 0.55 + 0.22);
          tracer.lookAt(vEnd);
          tracer.scale.set(1, 1, dist * 0.65);
          tracerMat.opacity = (1 - lin(t, 2.52, 2.72)) * 0.95;
        }

        const casK = lin(t, 2.42, 3.35);
        casing.visible = t >= 2.42 && t <= 3.35;
        if (casing.visible) {
          casing.position.set(
            mz[0] - casK * 0.85,
            mz[1] + casK * 1.15 - casK * casK * 1.95,
            mz[2] + 0.1 + casK * 0.35,
          );
          casing.rotation.set(casK * 18, casK * 11, casK * 14);
        }

        // --- F. 패자 전원 유연 반응 (긴장 떨림 → t=2.40 격렬한 뒤로 젖힘 fwd:-0.55, squash:1.15 → 찌부러진 만세 항복 squash:0.78, fwd:0.25 + 날아간 모자 올려다보기!) ---
        const hitK = lin(t, 2.44, 3.45);
        const hatFly = lin(t, 2.44, 4.4);
        const snapBack = spike(t, 2.46, 0.04, 0.34, 1);
        const surrender = easeOut(lin(t, 2.72, 3.18));
        const landSpring = spring(t, 2.76, 18, 6);

        ctx.losers.forEach((l, i) => {
          const sx = ctx.losers.length > 1 ? (i === 0 ? -0.88 : 0.88) : 0;
          const sz = -2.18;
          const dir = i === 0 ? -1 : 1;
          const nervous = t < 2.40 ? Math.sin(t * 28 + i * 2) * 0.05 : 0;
          const postTremble = t >= 2.72 ? Math.sin(t * 22 + i) * 0.045 * (1 - lin(t, 3.8, 5.4)) : 0;
          const recoilBack = easeOut(lin(t, 2.42, 2.88)) * 0.38;
          const hop = spike(t, 2.55, 0.09, 0.22, 0.25);

          // 유연 허리 굽힘: 긴장 → 격렬한 뒤로 젖힘 → 찌부러진 만세 항복
          const lFwd = t < 2.40
            ? 0.14
            : lerp(-0.55 * snapBack, 0.25, surrender) + landSpring * 0.08;
          const lSquash = t < 2.40
            ? 0.94 + Math.sin(t * 14 + i) * 0.02
            : lerp(1 + 0.15 * snapBack, 0.78, surrender) - landSpring * 0.06;
          const lSide = nervous + postTremble + dir * 0.12 * snapBack;
          // 모자가 날아가는 하늘을 올려다보는 고개 회전!
          const lookUpPitch = t < 2.42 ? 0.06 : lerp(-0.22, -0.44, surrender) * (1 - lin(t, 4.4, 5.5) * 0.35);
          const lookUpYaw = t < 2.42 ? nervous * 2.4 : dir * 0.24 * surrender;

          ctx.poseChar(l, {
            pos: [sx + nervous * 0.4, hop, sz - recoilBack],
            rotY: Math.PI + (i === 0 ? 0.08 : -0.08),
            bend: {
              fwd: lFwd,
              side: lSide,
              twist: dir * 0.18 * snapBack,
              squash: clamp(lSquash, 0.68, 1.24),
              gaze: 0.7,
            },
            hipRoll: -lSide * 0.5,
            headRot: [lookUpPitch, lookUpYaw, postTremble * 2.2],
            armRot: [lerp(-0.2, -2.72, easeOut(lin(t, 2.44, 2.9))), 0, lerp(0, 0.38, surrender)],
            leftHand: [-0.34, lerp(0.75, 1.5, easeOut(lin(t, 2.44, 2.9))), 0.15],
          });

          const lp = loserProps[i];
          if (lp) {
            if (t < 2.44) {
              lp.hat.position.set(sx + nervous * 0.5, 1.38, sz);
              lp.hat.rotation.set(0, 0.15 * (i === 0 ? 1 : -1), nervous * 1.4);
            } else {
              const hx = sx + dir * hatFly * 0.85;
              const hy = Math.max(0.06, 1.38 + hatFly * 3.1 - hatFly * hatFly * 3.9);
              const hz = sz - hatFly * 0.7;
              lp.hat.position.set(hx, hy, hz);
              lp.hat.rotation.set(hatFly * 9.5, hatFly * 6.2 * dir, hatFly * 7.8 * dir);
            }

            const puffA = spike(t, 2.52, 0.06, 0.42, 1);
            lp.puff.visible = puffA > 0.02;
            if (lp.puff.visible) {
              lp.puff.position.set(sx, 1.45 + hitK * 0.45, sz + 0.1);
              lp.puff.scale.setScalar(0.35 + (1 - puffA) * 0.55);
              lp.puff.material.opacity = puffA * 0.75;
            }
          }
        });

        // --- G. 시네마틱 카메라 (camKeys + 총성/포스터 fovKick + 모래바람 핸드헬드 drift) ---
        const shotFov = fovKick(t, 2.40, -8.5, 0.34, ctx.reducedMotion);
        const posterFov = fovKick(t, 3.80, -4.8, 0.28, ctx.reducedMotion);
        ctx.camKeys(WESTERN_CAM_KEYS, t, {
          drift: 0.032,
          fovOffset: shotFov + posterFov,
        });

        const shakeAmp = spike(t, 2.43, 0.02, 0.24, 0.14);
        if (shakeAmp > 0.005) ctx.shake(shakeAmp, t);

        // --- H. 2D 오버레이 업데이트 ---
        const posterK = easeOut(lin(t, 3.65, 4.15));
        const barScale = 1 - posterK;
        barTop.style.transform = `scaleY(${barScale.toFixed(3)})`;
        barBot.style.transform = `scaleY(${barScale.toFixed(3)})`;
        posterEl.style.opacity = posterK.toFixed(3);
        posterEl.style.transform = `scale(${lerp(1.08, 1.0, posterK).toFixed(3)})`;

        flashEl.style.opacity = (spike(t, 2.42, 0.02, 0.22, ctx.reducedMotion ? 0.25 : 0.72)).toFixed(3);

        let sfxText = '';
        let sfxA = 0;
        let sfxTop = '22%';
        let sfxLeft = '50%';
        if (t >= 1.35 && t < 2.15) {
          sfxText = '후~ 💨';
          sfxA = spike(t, 1.55, 0.15, 0.55, 1);
          sfxTop = '24%';
          sfxLeft = '56%';
        } else if (t >= 2.40 && t < 3.05) {
          sfxText = '탕!! 💥';
          sfxA = spike(t, 2.48, 0.05, 0.5, 1);
          sfxTop = '20%';
          sfxLeft = '48%';
        } else if (t >= 3.05 && t < 3.68) {
          sfxText = '헉!! 🤠';
          sfxA = spike(t, 3.18, 0.1, 0.45, 1);
          sfxTop = '24%';
          sfxLeft = '50%';
        }
        sfxEl.textContent = sfxText;
        sfxEl.style.opacity = sfxA.toFixed(3);
        sfxEl.style.top = sfxTop;
        sfxEl.style.left = sfxLeft;
        sfxEl.style.transform = `translate(-50%,-50%) scale(${(0.75 + 0.35 * sfxA).toFixed(3)}) rotate(${sfxText.includes('탕') ? -6 : 4}deg)`;
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 (카메라/배경/2D 점유 금지, 유연 S커브 스웨거 & 스튜디오 사운드 업그레이드)
    const hold = plazaPair(ctx, 'western', GUN_GRIP), SHOT = 2.4, tipAt = new THREE.Vector3(); // 🤠 손에 든 탁구채로 승리 포즈와 같은 총솜씨(돌리기 → 후~ → 등 뒤로 탕 → 어깨에 척)
    const tumble = ctx.add(makeTumbleweed(0.78));
    const starHalo = ctx.add(makeSheriffStar(0.65));
    starHalo.position.set(0, 1.78, -0.18);

    const ring = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.028, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.78 }),
    ));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;

    const smokeGeo = new THREE.SphereGeometry(0.05, 8, 6);
    const smokes = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({ color: '#f5efe4', transparent: true, opacity: 0, depthWrite: false }),
      );
      ctx.add(m);
      smokes.push(m);
    }

    return {
      tick(t) {
        ctx.audio.once('wp_bell', () => {
          ctx.audio.fm({ carrier: 220, modRatio: 2.756, modIndex: 2.4, dur: 1.4, gain: 0.14, wet: 0.7 });
          for (let i = 0; i < 5; i++) {
            ctx.audio.tick({ freq: 3800 + i * 200, q: 5, dur: 0.008, gain: 0.16, start: 0.1 + i * 0.07, pan: lerp(-0.3, 0.3, i / 4) });
          }
          ctx.audio.melody(
            [
              [0.32, 880, 0.2, 0.085],
              [0.54, 1174.66, 0.22, 0.09],
              [0.78, 880, 0.28, 0.085],
            ],
            { voice: 'synth', type: 'sine', vibratoHz: 5.5, vibratoCents: 22, wet: 0.55 },
          );
        });
        if (t >= 1.55) {
          ctx.audio.once('wp_blow', () => {
            ctx.audio.burst({ f0: 2500, f1: 1100, q: 2.6, type: 'bandpass', dur: 0.42, gain: 0.14, attack: 0.08, wet: 0.3 });
          });
        }

        const ang = t * 2.1;
        tumble.position.set(Math.cos(ang) * 0.92, 0.17 + Math.abs(Math.sin(t * 5.8)) * 0.1, Math.sin(ang) * 0.92);
        tumble.rotation.set(t * 3.2, -ang, t * 4.5);

        const haloIn = easeOutBack(lin(t, 0, 0.45));
        const haloOut = 1 - lin(t, ctx.len - 0.4, ctx.len);
        starHalo.scale.setScalar(haloIn * haloOut);
        starHalo.position.y = 1.8 + Math.sin(t * 3.2) * 0.05;
        starHalo.rotation.y = t * 2.0;

        ring.rotation.z = t * 1.6;
        ring.scale.setScalar(0.85 + 0.15 * haloIn * haloOut);

        // 유연한 건스핀 → "후~" 쿨한 고개 틸트 → 탄성 스웨거 마무리
        let armRx = -0.5;
        let armRy = 0.2;
        let side = -0.24;
        let fwd = 0.04;
        let twist = 0.32;
        let hRx = -0.04;
        let hRy = -0.1;
        let hRz = -0.06;
        const kick = spring(t, hold ? SHOT : 1.48, 16, 6);

        if (t < 1.45) {
          armRx = -0.6 + lin(t, 0, 1.45) * Math.PI * 6;
          side = -0.25 + Math.sin(t * 4) * 0.05;
        } else if (t < 2.65) {
          const b = smoothstep(lin(t, 1.45, 1.8));
          armRx = lerp(-0.6, -1.52, b);
          armRy = lerp(0.2, -0.35, b);
          side = lerp(-0.25, 0.2, b);
          fwd = -0.1 * b;
          twist = lerp(0.32, 0.2, b);
          hRx = 0.1 * b;
          hRy = -0.22 * b;
          hRz = 0.14 * b;
        } else {
          const p = smoothstep(lin(t, 2.65, 3.1));
          armRx = lerp(-1.52, -0.75, p);
          armRy = lerp(-0.35, 0.3, p);
          side = lerp(0.2, -0.24, p);
          fwd = lerp(-0.1, -0.06, p);
          twist = lerp(0.2, 0.34, p);
          hRx = lerp(0.1, -0.05, p);
          hRy = lerp(-0.22, -0.12, p);
          hRz = lerp(0.14, -0.08, p);
        }

        ctx.poseChar(ctx.char, {
          bend: {
            fwd: fwd - kick * 0.06,
            side,
            twist,
            squash: clamp(1 + kick * 0.05, 0.85, 1.15),
            gaze: 0.9,
          },
          hipRoll: -side * 0.55,
          headRot: [hRx, hRy, hRz],
          armRot: [armRx, armRy, 0.15],
        });
        if (hold) {
          const g = gunVictory(hold.c, t, true); hold.at(t, { ...g, left: null });
          if (!hold.pair && t < SHOT + 0.06) hold.tip(tipAt); // 연기가 피어날 자리
          if (t >= SHOT) ctx.audio.once('wp_shot', () => { if (!hold.pair || !playGunshot()) ctx.audio.impact({ subFreq: 52, punch: 0.8, crackleCount: 8, filterFreq: 1800, wet: 0.5 }); });
        }

        for (let i = 0; i < smokes.length && !hold?.pair; i++) { // 진짜 총이면 연기는 진짜 총구에서 나옴
          const sm = smokes[i];
          const age = (t - (hold && t >= SHOT ? SHOT : 1.55) - i * (hold ? 0.06 : 0.1)) / (hold ? 0.55 : 0.85);
          if (age > 0 && age < 1) {
            sm.visible = true;
            sm.position.set(0.22 + Math.sin(age * 5 + i) * 0.06, 1.12 + age * 0.52, 0.28 + age * 0.12);
            if (hold) sm.position.set(tipAt.x + Math.sin(age * 5 + i) * 0.05, tipAt.y + 0.06 + age * 0.3, tipAt.z);
            sm.scale.setScalar(0.5 + age * 1.2);
            sm.material.opacity = Math.sin(age * Math.PI) * 0.55;
          } else {
            sm.visible = false;
          }
        }
      },
      clear() { hold?.off(); },
    };
  },
};

export default western;

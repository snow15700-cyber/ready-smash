// 🤠 신화 감정표현 3: 하이눈 보안관 (myth_western)
// 하이눈 매그넘 연장선 — 세피아 석양 사막의 정오 결투 에필로그 (리볼버 패들 건스핀 → "후~" 연기 불기 → "탕!" 패자 모자 날리기 → WANTED 보안관 포스터 프리즈 프레임)
import * as THREE from 'three';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import {
  clamp,
  lerp,
  lin,
  smoothstep,
  easeOut,
  easeInOut,
  easeOutBack,
  spike,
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

// 결정론적 해시(스크럽 안전 난수 대용)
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

    // 갈라진 사막 흙 균열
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

    // 앞쪽 살룬 나무 데크 판자 느낌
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

  // 6각 별 모양 ExtrudeGeometry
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

  // 외곽 원형 테두리 + 꼭짓점 구슬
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

    // 패들 끝에서 모락모락 피어오르는 3D 연기 구름 ("후~" & 사격 후)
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

    // 사격 이펙트: 총구 십자 섬광 + 코믹 탄환 광선 + 황동 탄피 + 충격 연기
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

    // 패자별 모자 & 모자 날아갈 때 연기 퍼프 (1v1 = 1명, 2v2 = 2명 모두 대응)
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
        <!-- 세피아 석양 비네트 -->
        <div class="w-vig" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(38,14,4,.78);opacity:.72;"></div>
        <!-- 서부 영화 상하 레터박스 -->
        <div class="w-bar-top" style="position:absolute;left:0;right:0;top:0;height:10vh;background:#120804;box-shadow:0 4px 20px rgba(0,0,0,.65);transform-origin:top;"></div>
        <div class="w-bar-bot" style="position:absolute;left:0;right:0;bottom:0;height:10vh;background:#120804;box-shadow:0 -4px 20px rgba(0,0,0,.65);transform-origin:bottom;"></div>
        <!-- 탕! 세피아 섬광 -->
        <div class="w-flash" style="position:absolute;inset:0;background:radial-gradient(circle,#fff9e2 0%,#ffbe55 48%,rgba(190,65,15,.4) 100%);opacity:0;"></div>
        <!-- 코믹 의성어 팝업 ("후~", "탕!!", "헉!") -->
        <div class="w-sfx" style="position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(.5);opacity:0;padding:.7vh 2.8vh;border-radius:10px;background:linear-gradient(135deg,#fff6d6,#f5b952);border:4px solid #3a1707;box-shadow:0 8px 24px rgba(28,8,0,.65);color:#3a1707;font-size:min(5.2vh,7.6vw);letter-spacing:.08em;white-space:nowrap;">탕!!</div>
        <!-- 양피지 WANTED / SHERIFF OF THE TABLE 포스터 프레임 (t >= 3.65) -->
        <div class="w-poster" style="position:absolute;inset:2.8vh 4vw;border:5px double #e8c482;border-radius:8px;box-shadow:inset 0 0 0 3px rgba(56,24,8,.85),inset 0 0 60px rgba(82,38,10,.55),0 0 0 12vh rgba(26,11,4,.52);opacity:0;transform:scale(1.06);">
          <!-- 상단 배너 -->
          <div style="position:absolute;left:50%;top:2.2vh;transform:translateX(-50%);padding:.9vh 3.8vh;background:linear-gradient(180deg,#f5deb0,#dcb36d);border:3px solid #4a210a;box-shadow:0 6px 20px rgba(24,9,2,.65);text-align:center;">
            <div style="font-size:min(1.6vh,2.5vw);letter-spacing:.34em;color:#6e2f0e;font-weight:800;">★ WANTED · HIGH NOON CHAMPION ★</div>
            <div style="font-size:min(3.8vh,5.8vw);color:#2b1104;letter-spacing:.12em;line-height:1.08;text-shadow:0 2px 0 rgba(255,244,210,.75);white-space:nowrap;">SHERIFF OF THE TABLE</div>
          </div>
          <!-- 하단 현상금 & 승자 명패 -->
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
        // --- A. 사운드 타임라인 (스크럽 안전 once) ---
        ctx.audio.once('w_bell', () => {
          // 정오의 교회 종 "뎅~"
          ctx.audio.chord([220, 440, 528, 660, 880], { type: 'sine', dur: 1.5, gain: 0.16, attack: 0.008 });
          ctx.audio.tone({ freq: 110, type: 'triangle', dur: 1.4, gain: 0.1 });
        });
        if (t >= 0.42) {
          ctx.audio.once('w_whistle', () => {
            // 스파게티 웨스턴 휘파람 멜로디 + 트왕 기타 코드
            const notes = [
              [880, 0.0, 0.18],
              [1174.66, 0.18, 0.18],
              [1046.5, 0.36, 0.16],
              [880, 0.54, 0.24],
              [698.46, 0.82, 0.18],
              [880, 1.02, 0.32],
            ];
            for (const [f, st, dur] of notes) {
              ctx.audio.tone({ freq: f * 0.97, freqEnd: f, type: 'sine', start: st, dur, gain: 0.085, attack: 0.03 });
            }
            ctx.audio.chord([146.83, 220, 293.66], { type: 'triangle', start: 0.05, dur: 0.55, stagger: 0.04, gain: 0.12 });
            ctx.audio.chord([174.61, 220, 349.23], { type: 'triangle', start: 0.82, dur: 0.55, stagger: 0.04, gain: 0.11 });
          });
        }
        if (t >= 1.32) {
          ctx.audio.once('w_blow', () => {
            // 패들 끝 연기 불기 "후~"
            ctx.audio.noise({ dur: 0.48, gain: 0.11, filterFreq: 2300, filterType: 'bandpass', q: 2.6, attack: 0.08 });
          });
        }
        if (t >= 2.40) {
          ctx.audio.once('w_shot', () => {
            // 탕! 총성 크랙 + 도탄 "피융!" + 모자 "뿅!"
            ctx.audio.tone({ freq: 185, freqEnd: 42, type: 'sawtooth', dur: 0.22, gain: 0.24, attack: 0.004 });
            ctx.audio.noise({ dur: 0.24, gain: 0.24, filterFreq: 1600, filterType: 'bandpass', q: 0.9, attack: 0.003 });
            ctx.audio.tone({ freq: 1920, freqEnd: 560, type: 'sine', start: 0.08, dur: 0.26, gain: 0.11, attack: 0.01 });
            ctx.audio.tone({ freq: 560, freqEnd: 1480, type: 'sine', start: 0.34, dur: 0.18, gain: 0.08, attack: 0.01 });
            ctx.audio.tone({ freq: 320, freqEnd: 880, type: 'triangle', start: 0.12, dur: 0.16, gain: 0.12, attack: 0.008 });
          });
        }
        if (t >= 3.80) {
          ctx.audio.once('w_poster', () => {
            // 포스터 프리즈 프레임 웨스턴 피날레 코드 + 스탬프 쿵!
            ctx.audio.tone({ freq: 130, freqEnd: 55, type: 'triangle', dur: 0.24, gain: 0.2, attack: 0.005 });
            ctx.audio.chord([146.83, 220, 293.66, 369.99, 440], { type: 'triangle', start: 0.04, dur: 1.15, stagger: 0.035, gain: 0.17 });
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

        // 3D 회전초가 앞쪽 바닥을 통통 튀며 굴러감
        const twX = lerp(-3.4, 3.6, clamp(t / 5.4));
        tumble.position.set(twX, 0.22 + Math.abs(Math.sin(t * 5.2)) * 0.16, 1.35 + Math.sin(t * 1.4) * 0.22);
        tumble.rotation.set(t * 2.4, t * 1.1, -t * 4.5);

        // 황금 보안관 별 배지 (포스터 컷에서 돋보이게 천천히 빛남)
        const starIn = easeOutBack(lin(t, 3.55, 4.15));
        const starScale = 0.65 + 0.45 * starIn;
        sheriffStar.scale.setScalar(starScale);
        sheriffStar.position.set(-1.12, 1.48 + Math.sin(t * 2.2) * 0.05, -0.35);
        sheriffStar.rotation.y = Math.sin(t * 1.6) * 0.28 + (1 - starIn) * 1.4;

        // --- C. 승자 포즈 (리볼버 패들 건스핀 → "후~" 연기 불기 → 힙샷 "탕!" → 보안관 포즈) ---
        const spinK = lin(t, 0.15, 1.25);
        const blowK = lin(t, 1.25, 2.15);
        const drawK = lin(t, 2.15, 2.40);
        const recoilK = spike(t, 2.43, 0.04, 0.28, 1);
        const poseK = smoothstep(lin(t, 3.1, 3.85));

        let armRx = -0.3;
        let armRy = 0.15;
        let armRz = 0;
        let bodyRx = 0;
        let bodyRy = 0;
        let winRotY = Math.PI;

        if (t < 1.25) {
          // 리볼버처럼 패들 고속 건스핀!
          armRx = -0.75 + spinK * Math.PI * 6;
          armRy = 0.2;
          armRz = 0.25;
          bodyRy = Math.sin(spinK * Math.PI) * 0.14;
        } else if (t < 2.15) {
          // 패들 끝을 입 가까이로 올려 "후~" 연기 불기
          const b = smoothstep(lin(t, 1.25, 1.55));
          armRx = lerp(-0.75, -1.55, b);
          armRy = lerp(0.2, -0.35, b);
          armRz = lerp(0.25, -0.32, b);
          bodyRx = -0.08 * b + Math.sin(blowK * Math.PI) * -0.06;
          bodyRy = 0.18 * b;
        } else if (t < 3.1) {
          // 힙샷 / 핑거건 윙크 "탕!" (뒤쪽 패자를 향해 살짝 몸을 틀어 쏘는 연출)
          const d = easeOut(drawK);
          armRx = lerp(-1.55, -1.32, d) - recoilK * 0.55;
          armRy = lerp(-0.35, 0.42, d);
          armRz = lerp(-0.32, 0.18, d);
          bodyRx = -recoilK * 0.16;
          bodyRy = lerp(0.18, -0.35, d);
          winRotY = Math.PI + lerp(0, -0.22, d) * (1 - smoothstep(lin(t, 2.75, 3.1)));
        } else {
          // 보안관 히어로 프리즈 프레임 자세
          armRx = lerp(-1.32, -0.62, poseK);
          armRy = lerp(0.42, 0.28, poseK);
          armRz = lerp(0.18, 0.22, poseK);
          bodyRx = lerp(0, -0.05, poseK);
          bodyRy = lerp(-0.35, 0.16, poseK);
          winRotY = Math.PI + 0.12 * poseK;
        }

        ctx.poseChar(ctx.winner, {
          pos: [0, 0, 0.25],
          rotY: winRotY,
          bodyRot: [bodyRx, bodyRy, 0],
          armRot: [armRx, armRy, armRz],
          leftHand: [-0.34, 0.76 + 0.08 * poseK, 0.12],
        });

        // 2v2 팀원: t >= 4.0 부보안관(Deputy)으로 쿨하게 기대며 합류
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.65));
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [lerp(1.55, 0.92, jk), Math.sin(jk * Math.PI) * 0.14, lerp(0.65, 0.42, jk)],
            rotY: Math.PI - 0.18 * jk,
            bodyRot: [-0.04 * jk, -0.18 * jk, 0.08 * jk],
            armRot: [-0.95 * jk, -0.25, -0.2],
          });
        }

        // --- D. 패들 끝 3D 연기 구름 ("후~" t=1.35~2.25, 사격 후 t=2.55~3.75) ---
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
          muzzle.position.set(-0.34, 0.98, 0.02);
          muzzle.scale.setScalar((0.55 + flashAmp * 0.95) * (ctx.reducedMotion ? 0.65 : 1));
          muzzle.material.opacity = flashAmp * (ctx.reducedMotion ? 0.55 : 0.95);
        }

        const bulletK = lin(t, 2.40, 2.66);
        const bulletVis = t >= 2.40 && t <= 2.72;
        tracer.visible = bulletVis;
        if (bulletVis) {
          const targetX = ctx.losers.length > 1 ? 0 : 0.05;
          vStart.set(-0.34, 0.98, 0.05);
          vEnd.set(targetX, 1.42, -2.25);
          vDir.subVectors(vEnd, vStart);
          const dist = vDir.length();
          tracer.position.copy(vStart).addScaledVector(vDir, clamp(bulletK, 0, 1) * 0.55 + 0.22);
          tracer.lookAt(vEnd);
          tracer.scale.set(1, 1, dist * 0.65);
          tracerMat.opacity = (1 - lin(t, 2.52, 2.72)) * 0.95;
        }

        // 황동 탄피 핑- 튀어오름
        const casK = lin(t, 2.42, 3.35);
        casing.visible = t >= 2.42 && t <= 3.35;
        if (casing.visible) {
          casing.position.set(
            -0.34 - casK * 0.85,
            0.98 + casK * 1.15 - casK * casK * 1.95,
            0.12 + casK * 0.35,
          );
          casing.rotation.set(casK * 18, casK * 11, casK * 14);
        }

        // --- F. 패자 전원 반응 (ALL ctx.losers: 긴장 → "탕!" 순간 모자 날아가며 연기 펑! + 두 손 들고 "헉!" 항복) ---
        const hitK = lin(t, 2.44, 3.45);
        const hatFly = lin(t, 2.44, 4.4);
        const surrender = easeOut(lin(t, 2.46, 2.95));

        ctx.losers.forEach((l, i) => {
          const sx = ctx.losers.length > 1 ? (i === 0 ? -0.88 : 0.88) : 0;
          const sz = -2.18;
          const tremble = t < 2.44 ? Math.sin(t * 26 + i * 2) * 0.025 : Math.sin(t * 22 + i) * 0.04 * (1 - lin(t, 3.6, 5.2));
          const recoilBack = surrender * 0.36;
          const hop = spike(t, 2.56, 0.1, 0.22, 0.22);

          // 패자 얼굴이 카메라(+Z) 쪽을 향하게 rotY = Math.PI
          ctx.poseChar(l, {
            pos: [sx + tremble, hop, sz - recoilBack],
            rotY: Math.PI + (i === 0 ? 0.08 : -0.08),
            bodyRot: [-0.26 * surrender, tremble * 2.5, (i === 0 ? -1 : 1) * 0.08 * surrender],
            armRot: [lerp(-0.2, -2.65, surrender), 0, lerp(0, 0.35, surrender)],
            leftHand: [-0.34, lerp(0.75, 1.48, surrender), 0.15],
          });

          // 패자 모자: t < 2.44 머리 위 → t >= 2.44 하늘로 빙글빙글 뿅!
          const lp = loserProps[i];
          if (lp) {
            if (t < 2.44) {
              lp.hat.position.set(sx + tremble, 1.38, sz);
              lp.hat.rotation.set(0, 0.15 * (i === 0 ? 1 : -1), tremble * 1.4);
            } else {
              const dir = i === 0 ? -1 : 1;
              const hx = sx + dir * hatFly * 0.85;
              const hy = Math.max(0.06, 1.38 + hatFly * 3.1 - hatFly * hatFly * 3.9);
              const hz = sz - hatFly * 0.7;
              lp.hat.position.set(hx, hy, hz);
              lp.hat.rotation.set(hatFly * 9.5, hatFly * 6.2 * dir, hatFly * 7.8 * dir);
            }

            // 모자 팝업 연기 퍼프
            const puffA = spike(t, 2.52, 0.06, 0.42, 1);
            lp.puff.visible = puffA > 0.02;
            if (lp.puff.visible) {
              lp.puff.position.set(sx, 1.45 + hitK * 0.45, sz + 0.1);
              lp.puff.scale.setScalar(0.35 + (1 - puffA) * 0.55);
              lp.puff.material.opacity = puffA * 0.75;
            }
          }
        });

        // --- G. 카메라 연출 (로우 더치앵글 → 연기 클로즈업 → 힙샷 반동 → WANTED 포스터 프리즈 프레임) ---
        if (t < 1.25) {
          const k = easeInOut(lin(t, 0, 1.25));
          ctx.lerpCam([1.45, 0.78, 3.85], [0, 0.92, 0.1], [0.55, 1.02, 2.75], [-0.08, 1.05, 0.2], k, 46, 39, lerp(-0.14, -0.07, k));
        } else if (t < 2.25) {
          const k = smoothstep(lin(t, 1.25, 2.25));
          ctx.lerpCam([0.55, 1.02, 2.75], [-0.08, 1.05, 0.2], [-0.28, 1.12, 2.28], [-0.08, 1.08, 0.2], k, 39, 35, lerp(-0.07, -0.04, k));
        } else if (t < 3.65) {
          const k = easeOut(lin(t, 2.25, 3.65));
          ctx.lerpCam([-0.28, 1.12, 2.28], [-0.08, 1.08, 0.2], [0.35, 1.38, 3.75], [0, 0.95, -0.65], k, 35, 44, lerp(-0.04, 0.05, k));
        } else {
          // WANTED / SHERIFF 프리즈 프레임 앵글
          const k = easeOut(lin(t, 3.65, 4.25));
          ctx.lerpCam([0.35, 1.38, 3.75], [0, 0.95, -0.65], [0.18, 1.22, 3.28], [0.12, 0.95, -0.25], k, 44, 40, lerp(0.05, -0.035, k));
        }

        // 사격 순간 카메라 쉐이크 (reducedMotion 자동 준수)
        const shakeAmp = spike(t, 2.43, 0.02, 0.24, 0.14);
        if (shakeAmp > 0.005) ctx.shake(shakeAmp, t);

        // --- H. 2D 오버레이 업데이트 (레터박스 → 양피지 WANTED 포스터 + 코믹 의성어) ---
        const posterK = easeOut(lin(t, 3.65, 4.15));
        const barScale = 1 - posterK;
        barTop.style.transform = `scaleY(${barScale.toFixed(3)})`;
        barBot.style.transform = `scaleY(${barScale.toFixed(3)})`;
        posterEl.style.opacity = posterK.toFixed(3);
        posterEl.style.transform = `scale(${lerp(1.08, 1.0, posterK).toFixed(3)})`;

        flashEl.style.opacity = (spike(t, 2.42, 0.02, 0.22, ctx.reducedMotion ? 0.25 : 0.72)).toFixed(3);

        // 의성어 팝업 ("후~" / "탕!!" / "헉!")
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
    // 광장 제자리 3D 연출 (카메라/배경/2D 점유 금지)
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
          ctx.audio.chord([220, 440, 660], { type: 'sine', dur: 1.0, gain: 0.12 });
          ctx.audio.tone({ freq: 880, freqEnd: 1174.66, type: 'sine', start: 0.28, dur: 0.22, gain: 0.07 });
          ctx.audio.tone({ freq: 1046.5, freqEnd: 880, type: 'sine', start: 0.52, dur: 0.26, gain: 0.07 });
        });
        if (t >= 1.55) {
          ctx.audio.once('wp_blow', () => {
            ctx.audio.noise({ dur: 0.4, gain: 0.09, filterFreq: 2300, filterType: 'bandpass', q: 2.5 });
          });
        }

        // 발밑을 도는 회전초
        const ang = t * 2.1;
        tumble.position.set(Math.cos(ang) * 0.92, 0.17 + Math.abs(Math.sin(t * 5.8)) * 0.1, Math.sin(ang) * 0.92);
        tumble.rotation.set(t * 3.2, -ang, t * 4.5);

        // 머리 위 황금 보안관 별 헤일로
        const haloIn = easeOutBack(lin(t, 0, 0.45));
        const haloOut = 1 - lin(t, ctx.len - 0.4, ctx.len);
        starHalo.scale.setScalar(haloIn * haloOut);
        starHalo.position.y = 1.8 + Math.sin(t * 3.2) * 0.05;
        starHalo.rotation.y = t * 2.0;

        ring.rotation.z = t * 1.6;
        ring.scale.setScalar(0.85 + 0.15 * haloIn * haloOut);

        // 건스핀 → "후~" 연기 불기 → 쿨한 마무리 자세
        let armRx = -0.5;
        let armRy = 0.2;
        let bodyRx = 0;
        if (t < 1.45) {
          armRx = -0.6 + lin(t, 0, 1.45) * Math.PI * 6;
        } else if (t < 2.65) {
          const b = smoothstep(lin(t, 1.45, 1.8));
          armRx = lerp(-0.6, -1.5, b);
          armRy = lerp(0.2, -0.35, b);
          bodyRx = -0.08 * b;
        } else {
          const p = smoothstep(lin(t, 2.65, 3.1));
          armRx = lerp(-1.5, -0.75, p);
          armRy = lerp(-0.35, 0.3, p);
          bodyRx = lerp(-0.08, -0.03, p);
        }
        ctx.poseChar(ctx.char, {
          bodyRot: [bodyRx, Math.sin(t * 1.5) * 0.1, 0],
          armRot: [armRx, armRy, 0.15],
        });

        // 연기 구름 ("후~")
        for (let i = 0; i < smokes.length; i++) {
          const sm = smokes[i];
          const age = (t - 1.55 - i * 0.1) / 0.85;
          if (age > 0 && age < 1) {
            sm.visible = true;
            sm.position.set(0.22 + Math.sin(age * 5 + i) * 0.06, 1.12 + age * 0.52, 0.28 + age * 0.12);
            sm.scale.setScalar(0.5 + age * 1.2);
            sm.material.opacity = Math.sin(age * Math.PI) * 0.55;
          } else {
            sm.visible = false;
          }
        }
      },
      clear() {},
    };
  },
};

export default western;

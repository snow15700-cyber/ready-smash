// 🎣 신화 감정표현 5: 고양이 떼 앙코르! (myth_fishing)
// '고양이 토스 !'의 사랑스러운 승리 에필로그 — 햇살 가득한 파스텔 항구 부두에서
// 황금 생선 간식을 든 승자 주위로 치즈·삼색·고등어 고양이와 아기 고등어 떼가 몰려드는 앙코르 퍼레이드!
import * as THREE from 'three';
import {
  clamp, lerp, lin, smoothstep, ease, easeOut, easeIn, easeInOut, easeOutBack, spike,
} from './stage.js';
import { fxTex } from '../fx.js';
import { canvasTex, shared } from '../util.js';
import { makeCat, setCatWear } from '../games/cats/models.js';
import { makeModel, OUTLINE } from '../games/fishing/models.js';

// 공용 OUTLINE 셰이더가 컷신 종료 시 disposeObject에 의해 해제되지 않도록 보호
shared(OUTLINE);

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 절차적 텍스처 & 소품 빌더 ──
function makeOceanTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 18, m, m, m);
    gr.addColorStop(0, 'rgba(96,232,250,0.96)');
    gr.addColorStop(0.45, 'rgba(46,188,230,0.9)');
    gr.addColorStop(0.78, 'rgba(22,132,192,0.58)');
    gr.addColorStop(1, 'rgba(18,96,156,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);

    // 반짝이는 파스텔 물결 고리
    g.lineCap = 'round';
    for (let r = 46; r < 238; r += 34) {
      g.strokeStyle = r % 68 === 12 ? 'rgba(255,255,255,0.55)' : 'rgba(210,252,255,0.36)';
      g.lineWidth = r % 68 === 12 ? 4.5 : 3;
      g.beginPath();
      g.arc(m, m, r, (r * 0.03) % 6.28, ((r * 0.03) % 6.28) + Math.PI * 1.15);
      g.stroke();
    }
    // 수면 반짝임 점
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 42; i++) {
      const a = i * 2.399;
      const rad = 40 + ((i * 37) % 185);
      const sx = m + Math.cos(a) * rad;
      const sy = m + Math.sin(a) * rad;
      const sz = 2 + (i % 4);
      g.beginPath();
      g.arc(sx, sy, sz, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeWoodTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9a166';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = y % 16 === 0 ? 'rgba(150,92,42,0.16)' : 'rgba(255,232,196,0.14)';
      g.fillRect(0, y, w, 4);
    }
    g.strokeStyle = 'rgba(115,68,30,0.28)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const yy = (i + 0.5) * (h / 9);
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(w * 0.3, yy + 4, w * 0.7, yy - 4, w, yy);
      g.stroke();
    }
  });
}

function makeHeartTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createRadialGradient(64, 58, 6, 64, 64, 56);
    gr.addColorStop(0, '#fff5f8');
    gr.addColorStop(0.45, '#ff8eb8');
    gr.addColorStop(1, '#ff5294');
    g.fillStyle = gr;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(64, 106);
    g.bezierCurveTo(18, 76, 12, 34, 38, 22);
    g.bezierCurveTo(54, 15, 64, 28, 64, 38);
    g.bezierCurveTo(64, 28, 74, 15, 90, 22);
    g.bezierCurveTo(116, 34, 110, 76, 64, 106);
    g.closePath();
    g.fill();
    g.stroke();
  });
}

function makeSighCloudTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#9cc4e8';
    g.strokeStyle = '#3b648f';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(42, 62, 22, 0, Math.PI * 2);
    g.arc(66, 52, 26, 0, Math.PI * 2);
    g.arc(90, 64, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 빗방울/한숨 줄기
    g.strokeStyle = '#5da4e8';
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (const [rx, ry] of [[42, 90], [64, 94], [86, 88]]) {
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx - 4, ry + 14);
      g.stroke();
    }
  });
}

// 🪵 나무 부두 무대 (널빤지 + 기둥 + 밧줄 + 물 위 낚시 찌)
function buildHarborPier() {
  const g = new THREE.Group();
  const woodTex = makeWoodTex();
  const plankMat = new THREE.MeshLambertMaterial({ map: woodTex, color: '#f3c794' });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: '#8f5b34' });
  const ropeMat = new THREE.MeshLambertMaterial({ color: '#f4e3be' });

  // 부두 받침대(가로 들보 2개)
  const beamGeo = new THREE.BoxGeometry(5.6, 0.12, 0.2);
  for (const bz of [-1.2, 1.15]) {
    const beam = new THREE.Mesh(beamGeo, darkWoodMat);
    beam.position.set(0.35, -0.07, bz);
    g.add(beam);
  }

  // 나무 널빤지 11장 (재사용 지오메트리)
  const plankGeo = new THREE.BoxGeometry(0.46, 0.08, 3.1);
  for (let i = 0; i < 11; i++) {
    const px = -2.2 + i * 0.51;
    const p = new THREE.Mesh(plankGeo, plankMat);
    p.position.set(px, -0.04 + ((i % 3) - 1) * 0.004, -0.02);
    g.add(p);
  }

  // 항구 나무 말뚝(볼라드) 4개 + 밧줄 고리
  const postGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.92, 12);
  const capGeo = new THREE.CylinderGeometry(0.15, 0.14, 0.08, 12);
  const ropeGeo = new THREE.TorusGeometry(0.16, 0.032, 8, 18);
  ropeGeo.rotateX(Math.PI / 2);
  for (const [bx, bz] of [[-2.35, 1.32], [-2.35, -1.35], [2.95, 1.32], [2.95, -1.35]]) {
    const post = new THREE.Mesh(postGeo, darkWoodMat);
    post.position.set(bx, 0.22, bz);
    g.add(post);
    const cap = new THREE.Mesh(capGeo, plankMat);
    cap.position.set(bx, 0.7, bz);
    g.add(cap);
    for (let k = 0; k < 2; k++) {
      const rp = new THREE.Mesh(ropeGeo, ropeMat);
      rp.position.set(bx, 0.44 + k * 0.065, bz);
      g.add(rp);
    }
  }

  // 부두 앞 물 위에 동동 떠 있는 빨강·하양 낚시 찌
  const bobber = new THREE.Group();
  const bTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#ff4e46' }),
  );
  const bBot = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#ffffff' }),
  );
  const bPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8),
    new THREE.MeshLambertMaterial({ color: '#fff8d0' }),
  );
  bPin.position.y = 0.18;
  bobber.add(bTop, bBot, bPin);
  bobber.position.set(-1.55, -0.02, 2.05);
  g.add(bobber);

  return { group: g, bobber };
}

// 🐟 반짝이는 황금 생선 간식 (승자가 높이 들어 올림!)
function buildGoldenTreat() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd94a',
    emissive: '#ff9d1c',
    emissiveIntensity: 0.48,
    roughness: 0.22,
    metalness: 0.55,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), goldMat);
  body.scale.set(1.55, 0.72, 0.52);
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 4), goldMat);
  tail.rotation.z = -Math.PI / 2;
  tail.position.set(-0.24, 0, 0);
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 4), goldMat);
  fin.position.set(0.02, 0.11, 0);
  fin.rotation.z = 0.3;
  g.add(fin);
  // 귀여운 까만 눈
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#24182a' });
  const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  for (const sz of [-0.068, 0.068]) {
    const e = new THREE.Mesh(eyeGeo, eyeMat);
    e.position.set(0.11, 0.025, sz);
    g.add(e);
  }
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'),
    color: '#fff4a8',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  aura.scale.setScalar(0.65);
  g.add(aura);
  return { group: g, aura };
}

// ── 절차적 Web Audio: 귀여운 "냐옹~" 울음 & 물방울 팝 ──
function playMeow(audio, pitch = 1.0, vol = 0.15) {
  const base = 540 * pitch;
  // 2단 포르만트 냐옹~: 올라갔다 살짝 내려오는 귀여운 멜로디
  audio.tone({ freq: base * 0.86, freqEnd: base * 1.48, type: 'triangle', start: 0, dur: 0.14, gain: vol, attack: 0.02 });
  audio.tone({ freq: base * 1.46, freqEnd: base * 1.02, type: 'sine', start: 0.12, dur: 0.22, gain: vol * 0.9, attack: 0.015 });
  audio.tone({ freq: base * 2.1, freqEnd: base * 1.55, type: 'sine', start: 0.05, dur: 0.18, gain: vol * 0.28, attack: 0.02 });
}

function playBubblePop(audio, pitch = 1.0, vol = 0.12) {
  audio.tone({ freq: 320 * pitch, freqEnd: 880 * pitch, type: 'sine', start: 0, dur: 0.09, gain: vol, attack: 0.006 });
}

export const fishing = {
  id: 'myth_fishing',
  name: '고양이 떼 앙코르!',
  emo: '🎣',
  theme: 'fishing',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#0a3052', '#38d2e8', '#e6fbff'],

  playVictory(ctx) {
    // 1) 화사한 파스텔 항구 햇살 조명
    ctx.setLight({
      sky: new THREE.Color('#e2faff'),
      ground: new THREE.Color('#3ab8d8'),
      hi: 1.85,
      sun: new THREE.Color('#fff4cc'),
      si: 2.5,
      sunPos: new THREE.Vector3(-2.6, 5.2, 4.4),
      sunAt: new THREE.Vector3(0.2, 0.7, 0),
    });

    // 2) 반짝이는 아쿠아 바다 원판
    const oceanTex = makeOceanTex();
    const ocean = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(6.2, 44),
      new THREE.MeshBasicMaterial({ map: oceanTex, transparent: true, depthWrite: false }),
    ));
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0.2, -0.09, 0.2);

    // 3) 나무 부두 + 볼라드 + 낚시 찌
    const pier = buildHarborPier();
    ctx.add(pier.group);

    // 4) 귀여운 고양이 떼 3마리 (치즈 + 삼색이 + 고등어)
    const cheeseCat = ctx.add(makeCat('cheese'));
    setCatWear(cheeseCat, { bell: true });
    const calicoCat = ctx.add(makeCat('calico'));
    setCatWear(calicoCat, { ribbon: true });
    const tabbyCat = ctx.add(makeCat('mackerel'));
    setCatWear(tabbyCat, { bell: true });

    // 5) 폴짝 뛰노는 아기 고등어 4마리
    const fishes = [0, 1, 2, 3].map(() => ctx.add(makeModel('mackerel')));

    // 6) 황금 생선 간식
    const treat = buildGoldenTreat();
    ctx.add(treat.group);

    // 7) 반짝 물방울 알갱이 (48개, t 기반 완전 결정적)
    const BUB_N = 48;
    const bubSeeds = Array.from({ length: BUB_N }, (_, i) => ({
      x: Math.sin(i * 12.9898) * 3.4,
      z: Math.cos(i * 78.233) * 2.8,
      y0: (i * 0.37) % 2.4,
      vy: 0.35 + (i % 7) * 0.08,
      ph: i * 1.13,
    }));
    const bubPos = new Float32Array(BUB_N * 3);
    const bubGeo = new THREE.BufferGeometry();
    bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
    const bubPts = ctx.add(new THREE.Points(
      bubGeo,
      new THREE.PointsMaterial({
        map: fxTex('glow'),
        color: '#dffcff',
        size: 0.16,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ));
    bubPts.frustumCulled = false;

    // 8) 파스텔 하트 & 반짝 별 스프라이트 (16개)
    const heartTex = makeHeartTex();
    const heartMat = new THREE.SpriteMaterial({ map: heartTex, transparent: true, opacity: 0, depthWrite: false });
    const starMat = new THREE.SpriteMaterial({ map: fxTex('star4'), color: '#fff3a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const charms = Array.from({ length: 16 }, (_, i) => {
      const sp = ctx.add(new THREE.Sprite(i % 2 === 0 ? heartMat.clone() : starMat.clone()));
      sp.scale.setScalar(0.24 + (i % 3) * 0.05);
      return {
        sp,
        ang: (i / 16) * Math.PI * 2,
        rad: 0.65 + (i % 4) * 0.38,
        yBase: 0.45 + (i % 5) * 0.24,
        speed: 0.7 + (i % 3) * 0.35,
        phase: i * 0.83,
      };
    });

    // 9) 패자 위 부러움/한숨 구름 스프라이트 (모든 ctx.losers 각각 1개)
    const sighTex = makeSighCloudTex();
    const sighClouds = ctx.losers.map(() => {
      const sp = ctx.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: sighTex, transparent: true, opacity: 0, depthWrite: false })));
      sp.scale.setScalar(0.46);
      return sp;
    });

    // 10) 2D 파스텔 아쿠아 폴라로이드 / 리본 프레임 오버레이
    const safeWinner = escHtml(ctx.winnerName);
    const safeTeam = ctx.teammateName ? ` &amp; ${escHtml(ctx.teammateName)}` : '';
    ctx.overlayEl.innerHTML = `
      <div class="mf-root" style="position:absolute;inset:0;font-family:'Jua','Black Han Sans',Pretendard,sans-serif;pointer-events:none;">
        <!-- 파스텔 폴라로이드 테두리 -->
        <div class="mf-frame" style="position:absolute;inset:2.2vh 2.8vw;border:.55vh solid rgba(255,255,255,.88);border-radius:2.4vh;box-shadow:inset 0 0 4vh rgba(72,222,245,.42),0 0 0 100vmax rgba(10,56,88,.14);opacity:0;transition:none;">
          <!-- 좌상단 발바닥 스티커 -->
          <div style="position:absolute;left:2.2vh;top:1.8vh;font-size:3.6vh;filter:drop-shadow(0 3px 6px rgba(10,52,84,.35));transform:rotate(-14deg)">🐾</div>
          <!-- 우상단 생선 스티커 -->
          <div style="position:absolute;right:2.2vh;top:1.8vh;font-size:3.6vh;filter:drop-shadow(0 3px 6px rgba(10,52,84,.35));transform:rotate(12deg)">🐟</div>
          <!-- 좌하단 물방울 스티커 -->
          <div style="position:absolute;left:2.4vh;bottom:1.8vh;font-size:3vh;opacity:.9">🫧✨</div>
          <!-- 우하단 치즈 고양이 스티커 -->
          <div style="position:absolute;right:2.4vh;bottom:1.8vh;font-size:3.2vh;opacity:.92">🐱💛</div>
        </div>
        <!-- 상단 리본 타이틀 배너 -->
        <div class="mf-banner" style="position:absolute;left:50%;top:5.2vh;transform:translate(-50%,-18px) scale(0.9);opacity:0;display:flex;flex-direction:column;align-items:center;gap:.7vh;">
          <div style="padding:.85vh 3.2vh;border-radius:999px;background:linear-gradient(135deg,#fffef6 0%,#d8fbff 55%,#92eeff 100%);border:.42vh solid #1a6c96;box-shadow:0 .7vh 2.2vh rgba(8,52,84,.34),inset 0 2px 0 #ffffff;display:flex;align-items:center;gap:1.1vh;">
            <span style="font-size:min(3.8vh,5.5vw)">🎣</span>
            <span style="font-size:min(4.2vh,6.2vw);font-weight:900;color:#0e4c73;letter-spacing:.05em;text-shadow:0 2px 0 #ffffff;white-space:nowrap;">고양이 떼 앙코르!</span>
          </div>
          <div style="padding:.4vh 2.2vh;border-radius:999px;background:rgba(14,76,115,.82);border:2px solid #b4f6ff;color:#fff9d6;font-size:min(2.2vh,3.4vw);letter-spacing:.06em;box-shadow:0 4px 12px rgba(8,40,68,.35);white-space:nowrap;">
            ★ ${safeWinner}${safeTeam} ★
          </div>
        </div>
        <!-- 4.35초 기념 사진 찰칵 스탬프 -->
        <div class="mf-snap" style="position:absolute;right:6vw;bottom:11vh;padding:.7vh 2vh;border-radius:1.4vh;background:linear-gradient(135deg,#fff6c8,#ffd6e8);border:.35vh solid #ff7ba9;color:#8a224d;font-size:min(2.7vh,4vw);font-weight:900;box-shadow:0 6px 18px rgba(138,34,77,.28);transform:rotate(-6deg) scale(0.5);opacity:0;">
          📸 ENCORE SNAP!
        </div>
        <!-- 셔터 플래시 -->
        <div class="mf-flash" style="position:absolute;inset:0;background:#ffffff;opacity:0;"></div>
      </div>
    `;
    const elFrame = ctx.overlayEl.querySelector('.mf-frame');
    const elBanner = ctx.overlayEl.querySelector('.mf-banner');
    const elSnap = ctx.overlayEl.querySelector('.mf-snap');
    const elFlash = ctx.overlayEl.querySelector('.mf-flash');

    return {
      tick(t) {
        // ── 1. 바다 & 부두 낚시 찌 ──
        ocean.rotation.z = t * 0.14;
        pier.bobber.position.y = -0.02 + Math.sin(t * 4.2) * 0.045;
        pier.bobber.rotation.z = Math.sin(t * 2.8) * 0.14;

        // ── 2. 승자 모션 (0~0.6 점프 착지 → 0.6~3.6 황금 생선 높이 들기 & 댄스 → 3.6~6.0 앙코르 포즈) ──
        const landK = easeOut(lin(t, 0, 0.55));
        const landJump = Math.sin(landK * Math.PI) * 0.58;
        const winHop = t < 0.55
          ? landJump
          : t < 3.6
            ? Math.abs(Math.sin((t - 0.55) * 4.4)) * 0.085
            : Math.abs(Math.sin((t - 3.6) * 5.2)) * 0.11;
        const winX = lerp(-0.55, -0.15, landK) + (ctx.teammate ? 0.25 * easeOut(lin(t, 3.8, 4.4)) : 0);
        const winRotY = Math.PI + Math.sin(t * 2.4) * 0.12;
        const raiseArm = easeOutBack(lin(t, 0.5, 1.05));
        const wave = t >= 3.6 ? Math.sin(t * 9.5) * 0.26 : Math.sin(t * 5.0) * 0.12;

        ctx.poseChar(ctx.winner, {
          pos: [winX, winHop, 0.05],
          rotY: winRotY,
          bodyRot: [0.04 * Math.sin(t * 4.4), 0, Math.sin(t * 3.1) * 0.06],
          armRot: [-1.45 * raiseArm + wave * 0.4, 0, -0.35 * raiseArm + wave],
          hidePaddle: true,
        });

        // 황금 생선 간식 위치 (승자 오른손 위에서 반짝반짝)
        const treatShow = easeOutBack(lin(t, 0.55, 0.95));
        const treatBounce = Math.sin(t * 5.8) * 0.06;
        treat.group.visible = treatShow > 0.02;
        treat.group.position.set(
          winX + 0.34,
          1.34 + winHop + treatBounce,
          0.32,
        );
        treat.group.rotation.set(0.15, t * 2.4, Math.sin(t * 6.0) * 0.2);
        treat.group.scale.setScalar(Math.max(0.001, treatShow * (t >= 3.8 ? 0.85 : 1.05)));
        treat.aura.material.rotation = t * 1.8;
        treat.aura.scale.setScalar(0.55 + Math.sin(t * 8.0) * 0.14);

        // ── 3. 2v2 팀원 합류 (t >= 4.0) ──
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.65));
          const jHop = Math.sin(jk * Math.PI) * 0.45 + (t > 4.65 ? Math.abs(Math.sin((t - 4.65) * 4.8)) * 0.08 : 0);
          ctx.poseChar(ctx.teammate, {
            visible: t >= 4.0,
            pos: [lerp(-2.2, -0.95, jk), jHop, lerp(0.55, 0.22, jk)],
            rotY: Math.PI + 0.22,
            bodyRot: [0.05, 0, Math.sin(t * 4.5) * 0.07],
            armRot: [-1.15 + Math.sin(t * 8.5) * 0.25, 0, 0.35],
            hidePaddle: true,
          });
        }

        // ── 4. 고양이 떼 3마리 앙코르 퍼레이드! ──
        // (a) 치즈 고양이: 0~1.1 부두 앞 기대 → 1.1~3.5 승자 주위 점프·빙글빙글 애교 → 3.5~6.0 승자 앞 정면 포즈
        const cPop = easeOutBack(lin(t, 0.1, 0.55));
        if (t < 1.15) {
          const k = easeOut(lin(t, 0.35, 1.15));
          cheeseCat.position.set(lerp(0.95, 0.58, k), Math.abs(Math.sin(t * 6.5)) * 0.12, lerp(0.95, 0.72, k));
          cheeseCat.rotation.y = -0.55;
          cheeseCat.userData.fx.tailUp = 1;
          cheeseCat.userData.anim(t * 1.8, 'nod');
        } else if (t < 3.55) {
          const u = lin(t, 1.15, 3.55);
          const ang = u * Math.PI * 2.2 - 0.5;
          const r = 0.85 - 0.18 * Math.sin(u * Math.PI);
          const hop = Math.abs(Math.sin(u * Math.PI * 5)) * 0.42;
          cheeseCat.position.set(winX + Math.cos(ang) * r, hop, 0.15 + Math.sin(ang) * r * 0.8);
          cheeseCat.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
          cheeseCat.userData.fx.tailUp = 1;
          cheeseCat.userData.anim(t * 2.4, hop > 0.15 ? 'walk' : 'nod');
        } else {
          const pk = easeOut(lin(t, 3.55, 4.15));
          const happyHop = Math.abs(Math.sin((t - 3.55) * 5.0)) * 0.16;
          const endAng = Math.PI * 2.2 - 0.5;
          const startX = -0.15 + Math.cos(endAng) * 0.85;
          const startZ = 0.15 + Math.sin(endAng) * 0.85 * 0.8;
          cheeseCat.position.set(lerp(startX, winX - 0.48, pk), happyHop, lerp(startZ, 0.75, pk));
          cheeseCat.rotation.y = lerp(Math.atan2(-Math.sin(endAng), Math.cos(endAng)), 0.22, pk);
          cheeseCat.userData.fx.tailUp = 1;
          cheeseCat.userData.anim(t * 2.0, t >= 4.4 ? 'pet' : 'nod');
        }
        cheeseCat.scale.setScalar(Math.max(0.001, 1.18 * cPop));

        // (b) 삼색이: 1.0초부터 왼쪽에서 통통 뛰어와 승자 오른쪽에 애교 부리기!
        const calIn = easeOutBack(lin(t, 1.0, 1.55));
        calicoCat.visible = calIn > 0.01;
        if (calicoCat.visible) {
          const u = lin(t, 1.2, 3.7);
          const hop = Math.abs(Math.sin(t * 5.6 + 1.1)) * (t < 3.7 ? 0.28 : 0.1);
          const cx = t < 3.7 ? lerp(-1.85, winX + 0.68, easeInOut(u)) : winX + 0.68;
          const cz = t < 3.7 ? lerp(0.55, 0.68, easeOut(u)) + Math.sin(u * Math.PI * 2) * 0.35 : 0.68;
          calicoCat.position.set(cx, hop, cz);
          calicoCat.rotation.y = t < 3.7 ? 0.85 * (1 - u) - 0.25 * u : -0.25;
          calicoCat.scale.setScalar(Math.max(0.001, 1.02 * calIn));
          calicoCat.userData.fx.tailUp = 1;
          calicoCat.userData.anim(t * 2.1, t >= 3.9 ? 'pet' : 'walk');
        }

        // (c) 고등어 태비 고양이: 1.4초부터 뒤쪽에서 합류 → 그룹 사진 중앙 앞/옆에서 꼬리 흔들기!
        const tabIn = easeOutBack(lin(t, 1.35, 1.9));
        tabbyCat.visible = tabIn > 0.01;
        if (tabbyCat.visible) {
          const u = lin(t, 1.4, 3.85);
          const hop = Math.abs(Math.sin(t * 6.2 + 2.2)) * (t < 3.85 ? 0.26 : 0.12);
          const tx = ctx.teammate ? lerp(-1.6, -1.22, easeOut(u)) : lerp(-1.55, -0.95, easeOut(u));
          const tz = lerp(-0.95, 0.32, easeOut(u));
          tabbyCat.position.set(tx, hop, tz);
          tabbyCat.rotation.y = 0.38;
          tabbyCat.scale.setScalar(Math.max(0.001, 0.96 * tabIn));
          tabbyCat.userData.fx.tailUp = 1;
          tabbyCat.userData.anim(t * 2.0, t >= 4.0 ? 'tap' : 'nod');
        }

        // ── 5. 아기 고등어 4마리: 바다에서 포물선 점프 앙코르! ──
        const fishDefs = [
          { t0: 1.25, period: 1.55, x0: -1.45, x1: -0.45, z: -0.85, h: 1.25, s: 1.05 },
          { t0: 1.65, period: 1.6, x0: 1.05, x1: 0.15, z: -0.95, h: 1.35, s: 0.98 },
          { t0: 2.05, period: 1.5, x0: -0.95, x1: 0.45, z: 1.25, h: 1.05, s: 0.92 },
          { t0: 2.45, period: 1.65, x0: 0.85, x1: -0.35, z: -1.2, h: 1.42, s: 1.1 },
        ];
        fishes.forEach((fm, i) => {
          const d = fishDefs[i];
          if (t < d.t0) {
            fm.visible = false;
            return;
          }
          const cyc = ((t - d.t0) % d.period) / d.period;
          const active = cyc < 0.72;
          fm.visible = active;
          if (active) {
            const u = cyc / 0.72;
            const arc = Math.sin(u * Math.PI);
            const fx = lerp(d.x0, d.x1, u);
            const fy = -0.15 + arc * d.h;
            fm.position.set(fx, fy, d.z);
            const dir = d.x1 >= d.x0 ? 1 : -1;
            fm.rotation.set(0, dir > 0 ? 0 : Math.PI, (0.5 - u) * 1.35 * dir);
            fm.scale.setScalar(d.s);
            fm.userData.anim?.(t * 2.5);
          }
        });

        // ── 6. 패자 반응 (ALL ctx.losers): 부두 오른쪽 끝에서 빈손으로 고양이 떼를 부럽게 쳐다보며 시무룩! ──
        ctx.losers.forEach((loser, i) => {
          const lx = ctx.losers.length > 1 ? (i === 0 ? 1.85 : 2.35) : 1.95;
          const lz = ctx.losers.length > 1 ? (i === 0 ? 0.05 : -0.65) : -0.15;
          // 고양이 퍼레이드를 따라 몸을 앞으로 쭉 내밀었다가 시무룩 어깨 처짐
          const envyLean = 0.22 + 0.1 * Math.sin(t * 2.2 + i * 1.1);
          const slump = easeOut(lin(t, 2.2, 3.6));
          const sighBob = Math.sin(t * 3.0 + i) * 0.03;
          // 왼쪽(승자 쪽)을 애절하게 바라봄 (rotY ≈ Math.PI / 2 + 0.35)
          const lookCat = Math.PI * 0.56 + Math.sin(t * 1.9 + i) * 0.18;
          ctx.poseChar(loser, {
            pos: [lx, 0, lz],
            rotY: lookCat,
            bodyPos: [0, -0.05 * slump + sighBob, 0],
            bodyRot: [envyLean + 0.14 * slump, 0, -0.08 * slump],
            // 빈손으로 간절히 뻗었다가 축 늘어뜨림
            armRot: [lerp(-0.65, 0.22, slump) + Math.sin(t * 3.5 + i) * 0.08, 0, 0.15],
            hidePaddle: true,
          });

          const cl = sighClouds[i];
          if (cl) {
            const clOp = smoothstep(lin(t, 1.5, 2.3)) * (0.78 + 0.18 * Math.sin(t * 4.0 + i));
            cl.material.opacity = clOp;
            cl.position.set(lx, 1.58 + Math.sin(t * 2.6 + i) * 0.07, lz);
          }
        });

        // ── 7. 반짝 물방울 & 파스텔 하트/별 파티클 (완전 결정적) ──
        for (let i = 0; i < BUB_N; i++) {
          const s = bubSeeds[i];
          const yy = ((s.y0 + t * s.vy) % 2.5) + 0.02;
          bubPos[i * 3] = s.x + Math.sin(t * 2.1 + s.ph) * 0.15;
          bubPos[i * 3 + 1] = yy;
          bubPos[i * 3 + 2] = s.z + Math.cos(t * 1.7 + s.ph) * 0.12;
        }
        bubGeo.attributes.position.needsUpdate = true;

        const charmVis = smoothstep(lin(t, 1.3, 2.0));
        const photoBoost = 1 + 0.35 * easeOut(lin(t, 3.8, 4.4));
        charms.forEach((ch) => {
          const a = ch.ang + t * ch.speed * 0.55;
          const r = ch.rad * (0.9 + 0.15 * Math.sin(t * 2.0 + ch.phase));
          const y = ch.yBase + ((t * 0.35 + ch.phase) % 1.35);
          ch.sp.position.set(winX + Math.cos(a) * r, y, 0.1 + Math.sin(a) * r * 0.75);
          const fade = Math.sin(((t * 0.35 + ch.phase) % 1.35) / 1.35 * Math.PI);
          ch.sp.material.opacity = clamp(charmVis * fade * 0.92, 0, 1);
          ch.sp.scale.setScalar((0.22 + 0.05 * Math.sin(t * 5 + ch.phase)) * photoBoost);
        });

        // ── 8. 카메라 연출 (항구 스위프 → 고양이 퍼레이드 오빗 → 훈훈한 단체 사진 구도) ──
        if (t < 1.25) {
          const k = easeInOut(lin(t, 0, 1.25));
          ctx.lerpCam([2.6, 2.05, 3.85], [0.2, 0.8, 0], [0.45, 1.38, 3.15], [0.05, 0.85, 0.1], k, 48, 43);
        } else if (t < 3.6) {
          const k = easeInOut(lin(t, 1.25, 3.6));
          const orbitAng = lerp(0.14, -0.34, k) + Math.sin(k * Math.PI) * 0.22;
          const camR = lerp(3.15, 2.95, Math.sin(k * Math.PI));
          ctx.setCam(
            [Math.sin(orbitAng) * camR + 0.25, 1.32 - 0.12 * Math.sin(k * Math.PI), Math.cos(orbitAng) * camR],
            [lerp(0.05, 0.35, Math.sin(k * Math.PI)), 0.82, 0.05],
            43 - 2 * Math.sin(k * Math.PI),
          );
        } else {
          // 단체 사진 풀 샷: 승자(+팀원)+고양이 3마리+부두 끝 부러운 패자까지 한눈에!
          const k = easeOut(lin(t, 3.6, 4.35));
          const breathe = Math.sin((t - 4.35) * 1.4) * 0.06 * smoothstep(lin(t, 4.35, 5.0));
          ctx.lerpCam(
            [-0.7, 1.3, 2.95], [0.15, 0.82, 0.05],
            [0.32 + breathe, 1.34, 3.72], [0.35, 0.84, 0.0],
            k, 42, 42,
          );
        }

        // ── 9. 2D 오버레이 애니메이션 ──
        const frameK = easeOut(lin(t, 0.15, 0.65));
        elFrame.style.opacity = frameK.toFixed(3);

        const banIn = easeOutBack(lin(t, 0.35, 0.9));
        elBanner.style.opacity = clamp(banIn, 0, 1).toFixed(3);
        elBanner.style.transform = `translate(-50%, ${(1 - banIn) * -18}px) scale(${(0.86 + 0.14 * banIn).toFixed(3)})`;

        const snapIn = easeOutBack(lin(t, 4.35, 4.72));
        elSnap.style.opacity = t >= 4.35 ? clamp(snapIn, 0, 1).toFixed(3) : '0';
        elSnap.style.transform = `rotate(-6deg) scale(${(0.5 + 0.5 * snapIn).toFixed(3)})`;

        const flashAmp = ctx.reducedMotion ? 0.18 : 0.65;
        elFlash.style.opacity = spike(t, 4.35, 0.03, 0.22, flashAmp).toFixed(3);

        // ── 10. Web Audio: 항구 물방울 + 냐옹~ 앙코르 + 경쾌한 항구 팡파르 ──
        ctx.audio.once('harbor_open', () => {
          ctx.audio.noise({ dur: 0.35, gain: 0.09, filterFreq: 1400, filterType: 'bandpass', q: 1.5 });
          ctx.audio.chord([523.25, 659.25, 783.99, 1046.5], { type: 'triangle', dur: 0.55, stagger: 0.055, gain: 0.15 });
        });
        if (t >= 0.85) ctx.audio.once('meow_1', () => playMeow(ctx.audio, 1.0, 0.14));
        if (t >= 1.25) ctx.audio.once('pop_1', () => playBubblePop(ctx.audio, 0.95, 0.12));
        if (t >= 1.5) ctx.audio.once('meow_2', () => playMeow(ctx.audio, 1.18, 0.13));
        if (t >= 1.65) ctx.audio.once('pop_2', () => playBubblePop(ctx.audio, 1.15, 0.12));
        if (t >= 2.05) {
          ctx.audio.once('harbor_melody', () => {
            const notes = [587.33, 659.25, 783.99, 1046.5, 987.77, 1174.66];
            notes.forEach((f, idx) => {
              ctx.audio.tone({ freq: f, type: 'triangle', start: idx * 0.13, dur: 0.24, gain: 0.11, attack: 0.01 });
            });
          });
        }
        if (t >= 2.45) ctx.audio.once('pop_3', () => playBubblePop(ctx.audio, 1.32, 0.12));
        if (t >= 2.85) ctx.audio.once('meow_3', () => playMeow(ctx.audio, 0.92, 0.14));
        if (t >= 3.95) {
          ctx.audio.once('encore_chime', () => {
            ctx.audio.chord([523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'sine', dur: 0.9, stagger: 0.045, gain: 0.16 });
            playMeow(ctx.audio, 1.08, 0.13);
          });
        }
        if (t >= 4.35) {
          ctx.audio.once('photo_shutter', () => {
            ctx.audio.noise({ dur: 0.06, gain: 0.14, filterFreq: 3400, filterType: 'highpass', q: 1.0 });
            ctx.audio.tone({ freq: 1480, freqEnd: 1760, type: 'sine', start: 0.04, dur: 0.25, gain: 0.1 });
          });
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 연출: 발밑 아쿠아 물결 고리 + 치즈 고양이 + 아기 고등어 3마리 서클 점프 + 물방울
    const waterRing = ctx.add(new THREE.Mesh(
      new THREE.RingGeometry(0.45, 1.18, 36),
      new THREE.MeshBasicMaterial({ color: '#6beeff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    ));
    waterRing.rotation.x = -Math.PI / 2;
    waterRing.position.y = 0.04;

    const cat = ctx.add(makeCat('cheese'));
    setCatWear(cat, { bell: true });
    cat.scale.setScalar(0.92);

    const fishes = [0, 1, 2].map(() => {
      const m = ctx.add(makeModel('mackerel'));
      m.scale.setScalar(0.75);
      return m;
    });

    const BUB_N = 24;
    const bubPos = new Float32Array(BUB_N * 3);
    const bubGeo = new THREE.BufferGeometry();
    bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
    const bubPts = ctx.add(new THREE.Points(
      bubGeo,
      new THREE.PointsMaterial({
        map: fxTex('glow'),
        color: '#d8fbff',
        size: 0.12,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ));
    bubPts.frustumCulled = false;

    return {
      tick(t) {
        const env = smoothstep(lin(t, 0, 0.35)) * (1 - smoothstep(lin(t, ctx.len - 0.4, ctx.len)));
        waterRing.material.opacity = 0.55 * env;
        waterRing.scale.setScalar(0.85 + 0.18 * Math.sin(t * 3.5));

        // 플레이어 발밑을 도는 치즈 고양이
        const ca = t * 2.1;
        cat.position.set(Math.cos(ca) * 0.85, Math.abs(Math.sin(t * 6.0)) * 0.22, Math.sin(ca) * 0.85);
        cat.rotation.y = -ca;
        cat.scale.setScalar(Math.max(0.001, 0.92 * env));
        cat.userData.fx.tailUp = 1;
        cat.userData.anim(t * 2.2, 'walk');

        // 아기 고등어 3마리 통통 점프 오빗
        fishes.forEach((fm, i) => {
          const fa = -t * 2.6 + (i / 3) * Math.PI * 2;
          const jump = Math.abs(Math.sin(t * 4.2 + i * 2.1)) * 0.48;
          fm.position.set(Math.cos(fa) * 1.05, 0.1 + jump, Math.sin(fa) * 1.05);
          fm.rotation.set(0, -fa + Math.PI / 2, Math.cos(t * 4.2 + i * 2.1) * 0.55);
          fm.scale.setScalar(Math.max(0.001, 0.72 * env));
          fm.userData.anim?.(t * 2.4);
        });

        // 물방울 파티클
        for (let i = 0; i < BUB_N; i++) {
          const a = (i / BUB_N) * Math.PI * 2 + t * 0.9;
          const r = 0.5 + (i % 5) * 0.16;
          const y = ((t * 0.65 + i * 0.23) % 1.45) + 0.05;
          bubPos[i * 3] = Math.cos(a) * r;
          bubPos[i * 3 + 1] = y;
          bubPos[i * 3 + 2] = Math.sin(a) * r;
        }
        bubGeo.attributes.position.needsUpdate = true;
        bubPts.material.opacity = 0.85 * env;

        // 제자리 기쁜 바운스 & 손 흔들기 (group.position / rotY 건드리지 않음)
        ctx.poseChar(ctx.char, {
          bodyPos: [0, Math.abs(Math.sin(t * 5.2)) * 0.07 * env, 0],
          bodyRot: [0, 0, Math.sin(t * 4.0) * 0.06 * env],
          armRot: [-1.1 * env, 0, Math.sin(t * 9.0) * 0.28 * env],
          hidePaddle: true,
        });

        ctx.audio.once('plaza_meow1', () => {
          playMeow(ctx.audio, 1.05, 0.13);
          playBubblePop(ctx.audio, 1.0, 0.1);
        });
        if (t >= 1.4) ctx.audio.once('plaza_pop', () => playBubblePop(ctx.audio, 1.25, 0.11));
        if (t >= 2.2) ctx.audio.once('plaza_meow2', () => playMeow(ctx.audio, 1.16, 0.12));
      },
      clear() {},
    };
  },
};

export default fishing;

// ☄️ 신화 감정표현 7: 별의 심판 : 낙하 후 (myth_meteor)
// - 전설 스매시 '별의 심판' 승리 에필로그: 용암 크레이터 충격파 → 천체 강림 & 히어로 착지 →
//   패자들이 하늘 끝까지 날아가 '띵!' 별이 되는 코믹 아크 → 미니 운석 궤도 + 웅장한 우주 풀백
import * as THREE from 'three';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import {
  clamp,
  lerp,
  lin,
  smoothstep,
  easeOut,
  easeIn,
  easeInOut,
  easeOutBack,
  spike,
} from './stage.js';

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 결정론적 의사난수 (스크럽/재재생 일관성 유지)
function seeded(i, salt = 1) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// 용암 크레이터 + 보라 우주 균열 바닥 텍스처
function makeCraterFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    // 외곽으로 투명해지는 화산암 + 용암 그라데이션
    const bg = g.createRadialGradient(m, m, 10, m, m, m);
    bg.addColorStop(0, 'rgba(255,146,56,0.96)');
    bg.addColorStop(0.18, 'rgba(232,68,24,0.9)');
    bg.addColorStop(0.4, 'rgba(78,20,58,0.92)');
    bg.addColorStop(0.72, 'rgba(34,10,44,0.82)');
    bg.addColorStop(0.92, 'rgba(22,5,40,0.28)');
    bg.addColorStop(1, 'rgba(22,5,40,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, w);

    // 크레이터 내부 어두운 현무암 링
    g.strokeStyle = 'rgba(18,5,28,0.75)';
    g.lineWidth = 22;
    g.beginPath();
    g.arc(m, m, m * 0.44, 0, Math.PI * 2);
    g.stroke();

    // 크레이터 테두리 주황/금빛 용암 하이라이트
    g.strokeStyle = 'rgba(255,134,54,0.7)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(m, m, m * 0.49, 0, Math.PI * 2);
    g.stroke();

    // 방사형 균열선 (용암 주황 + 우주 보라 교차)
    g.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const baseA = (i / 18) * Math.PI * 2 + seeded(i, 3) * 0.22;
      const isViolet = i % 3 === 0;
      g.strokeStyle = isViolet ? 'rgba(186,86,255,0.75)' : 'rgba(255,126,48,0.85)';
      g.lineWidth = isViolet ? 3.2 : 4.2;
      g.beginPath();
      let r = 24 + seeded(i, 7) * 18;
      g.moveTo(m + Math.cos(baseA) * r, m + Math.sin(baseA) * r);
      for (let s = 1; s <= 5; s++) {
        r += 34 + seeded(i * 7 + s, 11) * 16;
        const a = baseA + (seeded(i * 11 + s, 13) - 0.5) * 0.24;
        g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
      }
      g.stroke();
    }

    // 중심 백열 코어
    const core = g.createRadialGradient(m, m, 2, m, m, 64);
    core.addColorStop(0, 'rgba(255,244,210,0.95)');
    core.addColorStop(0.5, 'rgba(255,124,42,0.55)');
    core.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(m, m, 64, 0, Math.PI * 2);
    g.fill();
  });
}

// 미니 운석 구체 그룹 생성 (승리 + 광장 공용)
function makeMiniMeteor(scale = 1) {
  const grp = new THREE.Group();
  const rockGeo = new THREE.IcosahedronGeometry(0.18 * scale, 1);
  const posAttr = rockGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const bump = 1 + 0.16 * Math.sin(v.x * 19 + v.y * 13) * Math.cos(v.z * 17);
    v.multiplyScalar(bump);
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#4b1a36',
    emissive: '#ff5a18',
    emissiveIntensity: 1.45,
    roughness: 0.45,
    metalness: 0.2,
    flatShading: true,
  });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  grp.add(rock);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.28 * scale, 0.016 * scale, 8, 28),
    new THREE.MeshBasicMaterial({
      color: '#c45cff',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  ring.rotation.x = Math.PI * 0.38;
  grp.add(ring);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'),
    color: '#ff7d2e',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  glow.scale.setScalar(0.85 * scale);
  grp.add(glow);

  grp.userData = { rock, ring, glow };
  return grp;
}

export const meteor = {
  id: 'myth_meteor',
  name: '별의 심판 : 낙하 후',
  emo: '☄️',
  theme: 'meteor',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#160528', '#a428ff', '#ff6a22'],

  playVictory(ctx) {
    // ── 1. 성운 보라 + 화염 주황 조명 ──
    const lightCfg = {
      sky: new THREE.Color('#c878ff'),
      ground: new THREE.Color('#3b1224'),
      hi: 1.45,
      sun: new THREE.Color('#ff9d52'),
      si: 2.5,
      sunPos: new THREE.Vector3(2.8, 5.2, 3.4),
      sunAt: new THREE.Vector3(0, 0.7, 0),
    };
    ctx.setLight(lightCfg);

    // ── 2. 3D 무대: 용암 크레이터 + 부유 암반 + 충격파 + 별조각 + 성간 먼지 ──
    const floorMat = new THREE.MeshBasicMaterial({
      map: makeCraterFloorTex(),
      transparent: true,
      depthWrite: false,
    });
    const floor = ctx.add(new THREE.Mesh(new THREE.CircleGeometry(4.6, 44), floorMat));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;

    // 크레이터 외곽 솟은 화산암 림
    const rimGeo = new THREE.TorusGeometry(2.15, 0.19, 8, 28);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#2b1236',
      emissive: '#6e1c38',
      emissiveIntensity: 0.65,
      roughness: 0.72,
      flatShading: true,
    });
    const craterRim = ctx.add(new THREE.Mesh(rimGeo, rimMat));
    craterRim.rotation.x = Math.PI / 2;
    craterRim.scale.set(1, 1, 0.45);
    craterRim.position.y = 0.04;

    // 크레이터 주변 부유·균열 암반 10개 (지오메트리/재질 공유)
    const slabGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const slabMat = new THREE.MeshStandardMaterial({
      color: '#341540',
      emissive: '#8f2448',
      emissiveIntensity: 0.55,
      roughness: 0.65,
      metalness: 0.15,
      flatShading: true,
    });
    const slabs = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.18;
      const dist = 2.05 + seeded(i, 2) * 0.85;
      const mesh = ctx.add(new THREE.Mesh(slabGeo, slabMat));
      mesh.scale.set(
        0.95 + seeded(i, 4) * 0.75,
        0.28 + seeded(i, 5) * 0.22,
        0.8 + seeded(i, 6) * 0.65,
      );
      slabs.push({
        mesh,
        a,
        dist,
        baseY: 0.12 + seeded(i, 8) * 0.35,
        tiltX: (seeded(i, 9) - 0.5) * 0.7,
        tiltZ: (seeded(i, 10) - 0.5) * 0.7,
        phase: seeded(i, 12) * Math.PI * 2,
      });
    }

    // 2겹 충격파 링 (화염 주황 + 보라 플라즈마)
    const waveOrangeMat = new THREE.MeshBasicMaterial({
      color: '#ff7b33',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const waveOrange = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 36), waveOrangeMat));
    waveOrange.rotation.x = -Math.PI / 2;
    waveOrange.position.y = 0.06;

    const waveVioletMat = new THREE.MeshBasicMaterial({
      color: '#b84dff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const waveViolet = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.84, 1.02, 36), waveVioletMat));
    waveViolet.rotation.x = -Math.PI / 2;
    waveViolet.position.y = 0.09;

    // 승자 발밑 천체 강림 오라 + 미니 운석
    const landingGlowMat = new THREE.SpriteMaterial({
      map: fxTex('glow'),
      color: '#ff8238',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const landingGlow = ctx.add(new THREE.Sprite(landingGlowMat));
    landingGlow.position.set(0, 0.35, 0);
    landingGlow.scale.setScalar(2.8);

    const miniMeteor = ctx.add(makeMiniMeteor(1.0));

    // 성간 먼지 고리 (우주 후광)
    const dustRingMat = new THREE.MeshBasicMaterial({
      color: '#c978ff',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const dustRing = ctx.add(new THREE.Mesh(new THREE.RingGeometry(2.85, 3.18, 48), dustRingMat));
    dustRing.rotation.x = -Math.PI / 2 + 0.24;
    dustRing.position.set(0, 1.65, -0.35);

    // 부유 미니 별조각 12개
    const shardGeo = new THREE.OctahedronGeometry(0.065, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: '#ffd996',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const shards = [];
    for (let i = 0; i < 12; i++) {
      const m = ctx.add(new THREE.Mesh(shardGeo, shardMat));
      shards.push({
        mesh: m,
        a: (i / 12) * Math.PI * 2,
        r: 1.55 + seeded(i, 21) * 1.65,
        y0: 0.4 + seeded(i, 22) * 2.4,
        spd: 0.35 + seeded(i, 23) * 0.55,
      });
    }

    // 상승 불씨 파티클 56개 (Iris Xe 경량화, 단일 Points draw call)
    const EMBER_N = 56;
    const emberPos = new Float32Array(EMBER_N * 3);
    const emberMeta = [];
    for (let i = 0; i < EMBER_N; i++) {
      emberMeta.push({
        a: seeded(i, 31) * Math.PI * 2,
        r: 0.35 + seeded(i, 32) * 3.1,
        phase: seeded(i, 33),
        spd: 0.22 + seeded(i, 34) * 0.35,
        swirl: (seeded(i, 35) - 0.5) * 1.4,
      });
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberPts = ctx.add(new THREE.Points(emberGeo, new THREE.PointsMaterial({
      map: fxTex('glow'),
      color: '#ff9642',
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })));
    emberPts.frustumCulled = false;

    // 패자 '별이 됨 (띵!)' 하늘 반짝임 스타 스프라이트 (패자 수만큼 생성)
    const loserCount = Math.max(1, ctx.losers.length);
    const starGlints = [];
    for (let i = 0; i < loserCount; i++) {
      const gx = loserCount > 1 ? (i === 0 ? -1.45 : 1.45) : 0.95;
      const gy = loserCount > 1 ? (i === 0 ? 4.05 : 4.35) : 4.25;
      const gz = -5.6;
      const star = ctx.add(new THREE.Sprite(new THREE.SpriteMaterial({
        map: fxTex('star4'),
        color: '#fff6cc',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })));
      star.position.set(gx, gy, gz);
      const halo = ctx.add(new THREE.Sprite(new THREE.SpriteMaterial({
        map: fxTex('glow'),
        color: '#d48cff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })));
      halo.position.set(gx, gy, gz);
      starGlints.push({
        star,
        halo,
        gx,
        gy,
        gz,
        launchAt: 1.62 + i * 0.08,
        twinkleAt: 3.12 + i * 0.14,
      });
    }

    // 2v2 팀원 착지 보조 링
    const mateRingMat = new THREE.MeshBasicMaterial({
      color: '#d678ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mateRing = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.4, 0.56, 24), mateRingMat));
    mateRing.rotation.x = -Math.PI / 2;
    mateRing.position.set(1.18, 0.06, 0.42);

    // ── 3. 2D 오버레이: 성운 골드/바이올렛 별자리 프레임 + 타이틀 + '별이 됨' 띵! 큐 ──
    const scoreStr = Array.isArray(ctx.score) ? `${ctx.score[0]} : ${ctx.score[1]}` : '';
    const crestName = ctx.is2v2 && ctx.teammateName
      ? `${escHtml(ctx.winnerName)} & ${escHtml(ctx.teammateName)}`
      : escHtml(ctx.winnerName);

    ctx.overlayEl.innerHTML = `
      <div class="mm-flash" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 58%,rgba(255,214,158,0.85),rgba(164,40,255,0.45) 55%,rgba(22,5,40,0) 80%);opacity:0;"></div>
      <div class="mm-frame" style="position:absolute;inset:14px;border:1.5px solid rgba(255,205,138,0.42);box-shadow:inset 0 0 42px rgba(132,36,210,0.28);border-radius:10px;opacity:0;">
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.75;">
          <g stroke="rgba(255,214,148,0.55)" stroke-width="1.2" fill="none">
            <polyline points="22,88 64,44 132,54 176,24" />
            <polyline points="978,88 936,44 868,54 824,24" />
            <polyline points="22,512 68,554 148,544" />
            <polyline points="978,512 932,554 852,544" />
          </g>
          <g fill="#ffe8b0">
            <circle cx="22" cy="88" r="2.6" /><circle cx="64" cy="44" r="3.4" /><circle cx="132" cy="54" r="2.2" /><circle cx="176" cy="24" r="3" />
            <circle cx="978" cy="88" r="2.6" /><circle cx="936" cy="44" r="3.4" /><circle cx="868" cy="54" r="2.2" /><circle cx="824" cy="24" r="3" />
            <circle cx="22" cy="512" r="2.6" /><circle cx="68" cy="554" r="3.2" /><circle cx="148" cy="544" r="2.2" />
            <circle cx="978" cy="512" r="2.6" /><circle cx="932" cy="554" r="3.2" /><circle cx="852" cy="544" r="2.2" />
          </g>
        </svg>
      </div>
      <div class="mm-header" style="position:absolute;left:50%;top:7.5%;transform:translateX(-50%) translateY(-10px);text-align:center;opacity:0;white-space:nowrap;">
        <div style="font:800 12px/1 Pretendard,sans-serif;letter-spacing:.34em;color:#d9a6ff;text-shadow:0 0 12px rgba(164,40,255,0.9);margin-bottom:6px;">✦ CELESTIAL JUDGMENT · AFTERMATH ✦</div>
        <div style="font:900 clamp(22px,3.4vw,34px)/1.15 Pretendard,sans-serif;background:linear-gradient(180deg,#fff6d6 0%,#ffb76b 55%,#d27aff 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 3px 16px rgba(164,40,255,0.88));letter-spacing:.06em;">☄️ 별의 심판 : 낙하 후</div>
        <div style="display:inline-flex;align-items:center;gap:10px;margin-top:8px;padding:4px 16px;border-radius:999px;background:rgba(22,5,40,0.68);border:1px solid rgba(255,196,120,0.52);box-shadow:0 0 18px rgba(255,106,34,0.32);">
          <span style="font:800 13px/1.2 Pretendard,sans-serif;color:#ffe6bd;letter-spacing:.08em;">★ ${crestName}</span>
          ${scoreStr ? `<span style="font:800 12px/1.2 Pretendard,sans-serif;color:#ff9b54;border-left:1px solid rgba(255,205,138,0.35);padding-left:10px;">${scoreStr}</span>` : ''}
        </div>
      </div>
      <div class="mm-ding" style="position:absolute;right:18%;top:22%;font:900 18px/1.1 Pretendard,sans-serif;color:#fff6c8;text-shadow:0 0 14px #ffb347,0 0 28px #a428ff;letter-spacing:.08em;opacity:0;transform:scale(0.6);">✦ 띵!</div>
    `;

    const flashEl = ctx.overlayEl.querySelector('.mm-flash');
    const frameEl = ctx.overlayEl.querySelector('.mm-frame');
    const headerEl = ctx.overlayEl.querySelector('.mm-header');
    const dingEl = ctx.overlayEl.querySelector('.mm-ding');

    // ── 4. 프레임 업데이트 (100% t 기반 결정론적) ──
    return {
      tick(t) {
        const landImpact = spike(t, 1.6, 0.04, 0.55, 1);
        const openWave = lin(t, 0.0, 1.15);
        const landWave = lin(t, 1.6, 2.75);

        // 동적 조명 맥동 (착지 순간 화염 강렬)
        lightCfg.hi = 1.4 + 0.55 * landImpact;
        lightCfg.si = 2.4 + 1.1 * landImpact;

        // 충격파 링 2종
        if (t < 1.35) {
          const r = 0.6 + easeOut(openWave) * 3.8;
          waveOrange.scale.setScalar(r);
          waveOrangeMat.opacity = (1 - openWave) * 0.55;
          waveViolet.scale.setScalar(0.5 + easeOut(openWave) * 3.2);
          waveVioletMat.opacity = (1 - openWave) * 0.45;
        } else {
          const r1 = 0.45 + easeOut(landWave) * 4.8;
          const r2 = 0.45 + easeOut(lin(t, 1.66, 2.95)) * 4.3;
          waveOrange.scale.setScalar(r1);
          waveOrangeMat.opacity = t >= 1.6 ? (1 - landWave) * 0.92 : 0;
          waveViolet.scale.setScalar(r2);
          waveVioletMat.opacity = t >= 1.66 ? (1 - lin(t, 1.66, 2.95)) * 0.85 : 0;
        }

        // 바닥 용암 & 성간 먼지 고리 회전
        floor.rotation.z = t * 0.09;
        dustRing.rotation.z = -t * 0.42;
        dustRingMat.opacity = 0.22 + 0.22 * smoothstep(lin(t, 3.4, 4.6));
        landingGlow.scale.setScalar(2.4 + 1.8 * landImpact + Math.sin(t * 4.2) * 0.2);
        landingGlowMat.opacity = 0.42 + 0.45 * landImpact;

        // 크레이터 주변 부유 암반 (착지 순간 들썩 + 저중력 부유)
        for (const s of slabs) {
          const jolt = landImpact * (0.45 + 0.35 * Math.sin(s.phase));
          const hover = Math.sin(t * 1.9 + s.phase) * 0.09;
          const rOut = s.dist + landImpact * 0.28;
          s.mesh.position.set(
            Math.cos(s.a + t * 0.06) * rOut,
            s.baseY + jolt + hover,
            Math.sin(s.a + t * 0.06) * rOut,
          );
          s.mesh.rotation.set(s.tiltX + Math.sin(t * 1.1 + s.phase) * 0.14, s.a + t * 0.2, s.tiltZ);
        }

        // 부유 미니 별조각
        for (const sh of shards) {
          const ang = sh.a + t * sh.spd;
          sh.mesh.position.set(
            Math.cos(ang) * sh.r,
            sh.y0 + Math.sin(t * 2.1 + sh.a) * 0.24,
            Math.sin(ang) * sh.r,
          );
          sh.mesh.rotation.set(t * 1.8 + sh.a, t * 2.3, 0);
        }

        // 상승 불씨 파티클 (결정론적 루프)
        for (let i = 0; i < EMBER_N; i++) {
          const em = emberMeta[i];
          const p = (em.phase + t * em.spd) % 1;
          const ang = em.a + t * em.swirl;
          const rad = em.r * (0.85 + 0.35 * p);
          emberPos[i * 3] = Math.cos(ang) * rad;
          emberPos[i * 3 + 1] = 0.08 + p * 4.4;
          emberPos[i * 3 + 2] = Math.sin(ang) * rad;
        }
        emberGeo.attributes.position.needsUpdate = true;

        // ── 승자 연기: 0~1.6 천체 강림 → 1.6 히어로 착지 → 2.35~3.05 어깨 툭툭 → 3.05~6.0 미니 운석 소환 포즈 ──
        let wY = 0;
        let wBodyY = 0;
        let wPitch = 0;
        let wYaw = Math.PI;
        let armRot = [0, 0, 0];
        let leftHand = [-0.28, 0.72, 0.08];

        if (t < 1.6) {
          const dk = easeInOut(lin(t, 0.0, 1.6));
          wY = lerp(3.6, 0.0, dk);
          wPitch = lerp(-0.18, 0.08, dk);
          armRot = [-0.35, 0, -0.55 + 0.2 * dk];
          leftHand = [-0.42, 0.88, 0.14];
        } else if (t < 2.25) {
          // 히어로 착지 크라우치 → 서서히 기립
          const ck = lin(t, 1.6, 2.25);
          const crouch = Math.sin(clamp(ck * 1.15) * Math.PI);
          wBodyY = -0.24 * (1 - smoothstep(lin(t, 1.82, 2.25)));
          wPitch = 0.32 * (1 - smoothstep(lin(t, 1.82, 2.25)));
          armRot = [0.65 * (1 - ck), 0, -0.42 * (1 - ck)];
          leftHand = [-0.32, 0.42 + 0.32 * ck, 0.26 - 0.12 * crouch];
        } else if (t < 3.1) {
          // 어깨 먼지 툭툭 털기 (여유 만만)
          const brushK = lin(t, 2.3, 3.05);
          const sw = Math.sin(brushK * Math.PI * 4);
          wBodyY = Math.sin(t * 2.2) * 0.02;
          wYaw = Math.PI + Math.sin(brushK * Math.PI) * 0.18;
          armRot = [-0.15, 0, -0.18];
          leftHand = [0.06 + sw * 0.09, 0.92 + Math.abs(sw) * 0.04, 0.24];
        } else {
          // 오른손 높이 들고 미니 운석 공전 지휘
          const rk = easeOut(lin(t, 3.1, 3.7));
          wBodyY = Math.sin(t * 2.1) * 0.035;
          wYaw = Math.PI - 0.12 * rk;
          armRot = [-1.18 * rk, 0.15 * rk, -0.28 * rk];
          leftHand = [-0.34, 0.68 + Math.sin(t * 2.1) * 0.03, 0.12];
        }

        ctx.poseChar(ctx.winner, {
          visible: true,
          pos: [0, wY, 0],
          rotY: wYaw,
          bodyPos: [0, wBodyY, 0],
          bodyRot: [wPitch, 0, 0],
          armRot,
          leftHand,
          hidePaddle: true,
        });

        // 미니 운석 궤도: 강림 시 뒤따르다가 t>=2.2 승자 올린 손 주변 공전
        const orbitK = smoothstep(lin(t, 2.15, 3.15));
        const orbAng = t * 2.8;
        const mPosX = lerp(0.85 * Math.cos(t * 1.4), 0.36 + Math.cos(orbAng) * 0.42, orbitK);
        const mPosY = lerp(wY + 1.35, 1.48 + Math.sin(orbAng * 1.2) * 0.12, orbitK);
        const mPosZ = lerp(-0.65, 0.28 + Math.sin(orbAng) * 0.42, orbitK);
        miniMeteor.position.set(mPosX, mPosY, mPosZ);
        miniMeteor.scale.setScalar(lerp(0.55, 0.92, orbitK));
        miniMeteor.userData.rock.rotation.set(t * 2.1, t * 2.8, t * 1.3);
        miniMeteor.userData.ring.rotation.z = -t * 3.5;

        // ── 2v2 팀원: t >= 4.0 크레이터 옆으로 깔끔하게 강하 합류 ──
        if (ctx.teammate) {
          const jk = lin(t, 4.0, 4.55);
          const jEase = easeOut(jk);
          const mVis = t >= 4.0;
          const mY = lerp(2.8, 0.0, jEase);
          const mDip = spike(t, 4.55, 0.06, 0.28, 0.16);
          ctx.poseChar(ctx.teammate, {
            visible: mVis,
            pos: [1.18, mY, 0.42],
            rotY: Math.PI - 0.22,
            bodyPos: [0, -mDip, 0],
            bodyRot: [mDip * 0.9, 0, 0],
            armRot: [-0.75 * easeOut(lin(t, 4.55, 5.1)), 0, -0.35],
            hidePaddle: true,
          });
          const mrk = lin(t, 4.52, 5.25);
          mateRing.scale.setScalar(0.5 + easeOut(mrk) * 2.1);
          mateRingMat.opacity = t >= 4.52 ? (1 - mrk) * 0.72 : 0;
        } else {
          mateRingMat.opacity = 0;
        }

        // ── 패자 연기 (ALL ctx.losers): 크레이터 가장자리에서 떨다가 t=1.62 충격파로 하늘 끝까지 날아가 '별이 됨'! ──
        ctx.losers.forEach((loser, i) => {
          const sg = starGlints[i] || starGlints[0];
          const startX = ctx.losers.length > 1 ? (i === 0 ? -1.05 : 1.05) : 0.35;
          const startZ = -1.78;

          if (t < sg.launchAt) {
            // 강림 올려다보며 부들부들 떨기
            const shiver = ctx.reducedMotion ? 0 : Math.sin(t * 36 + i * 2) * 0.035;
            ctx.poseChar(loser, {
              visible: true,
              pos: [startX + shiver, 0, startZ],
              rotY: Math.PI + (startX > 0 ? -0.25 : 0.25),
              bodyPos: [0, 0, 0],
              bodyRot: [-0.22 * smoothstep(lin(t, 0.3, 1.4)), 0, shiver * 1.4],
              armRot: [-0.85, 0, 0.45],
              leftHand: [-0.36, 0.95, 0.2],
              scale: 1,
              hidePaddle: true,
            });
          } else if (t < sg.twinkleAt) {
            // 로켓단식 포물선 발사! 빙글빙글 회전하며 점점 작아짐
            const fk = lin(t, sg.launchAt, sg.twinkleAt);
            const posK = easeIn(fk) * 0.35 + fk * 0.65;
            const lx = lerp(startX, sg.gx, posK);
            const ly = lerp(0.1, sg.gy, easeOut(fk)) + Math.sin(fk * Math.PI) * 1.15;
            const lz = lerp(startZ, sg.gz, posK);
            const sc = Math.max(0.02, 1 - Math.pow(fk, 0.72));
            const spin = ctx.reducedMotion ? fk * 2.5 : fk * 18.0;
            ctx.poseChar(loser, {
              visible: true,
              pos: [lx, ly, lz],
              rot: [spin * 0.9, spin * 1.25 + i, spin * 1.1],
              bodyPos: [0, 0, 0],
              bodyRot: [0, 0, 0],
              armRot: [-1.4, 0, 0.9],
              scale: sc,
              hidePaddle: true,
            });
          } else {
            // 완전히 사라져 별이 됨!
            ctx.poseChar(loser, { visible: false });
          }
        });

        // 하늘 '띵!' 별 반짝임 스프라이트 업데이트
        let maxDing = 0;
        for (const sg of starGlints) {
          const dk = spike(t, sg.twinkleAt + 0.08, 0.08, 0.55, 1);
          const pulse = dk > 0 ? dk : 0;
          maxDing = Math.max(maxDing, pulse);
          const sc = pulse * (1.85 + 0.45 * Math.sin((t - sg.twinkleAt) * 28));
          sg.star.scale.setScalar(Math.max(0.001, sc));
          sg.star.material.opacity = pulse;
          sg.star.material.rotation = (t - sg.twinkleAt) * 2.4;
          sg.halo.scale.setScalar(Math.max(0.001, sc * 1.45));
          sg.halo.material.opacity = pulse * 0.65;
        }

        // ── 카메라 연출 (4막 시네마틱) ──
        if (t < 1.6) {
          // 1막: 로우 앵글로 강림 올려다보기
          const k = easeInOut(lin(t, 0, 1.6));
          ctx.lerpCam([-1.45, 0.78, 4.35], [0, 2.35, -0.2], [0.35, 1.25, 3.65], [0, 0.85, -0.2], k, 52, 46);
        } else if (t < 2.35) {
          // 2막: 히어로 착지 임팩트 + 패자 발사 포착
          const k = easeOut(lin(t, 1.6, 2.35));
          ctx.lerpCam([0.35, 1.25, 3.65], [0, 0.85, -0.2], [0.52, 1.32, 3.05], [0.1, 1.28, -0.5], k, 46, 44);
        } else if (t < 3.95) {
          // 3막: 어깨 먼지 털기 & 미니 운석 + 뒤편 하늘 '띵!' 별 프레임
          const k = easeInOut(lin(t, 2.35, 3.95));
          ctx.lerpCam([0.52, 1.32, 3.05], [0.1, 1.28, -0.5], [-0.38, 1.32, 3.1], [0.12, 1.18, -0.3], k, 44, 42);
        } else {
          // 4막: 그랜드 우주 풀백 (2v2 팀원 + 용암 크레이터 + 우주 고리 전경)
          const k = easeInOut(lin(t, 3.95, 5.7));
          const focusX = ctx.teammate ? 0.42 : 0.0;
          ctx.lerpCam([-0.38, 1.32, 3.1], [0.12, 1.18, -0.3], [focusX, 2.1, 5.15], [focusX * 0.7, 0.95, 0], k, 42, 48);
        }

        // 착지 카메라 흔들림 (reducedMotion 자동 준수)
        if (landImpact > 0.01) ctx.shake(0.22 * landImpact, t);

        // ── 2D 오버레이 업데이트 ──
        if (flashEl) {
          flashEl.style.opacity = ctx.reducedMotion ? '0' : String((landImpact * 0.65).toFixed(3));
        }
        if (frameEl) {
          frameEl.style.opacity = String(smoothstep(lin(t, 0.15, 0.85)).toFixed(3));
        }
        if (headerEl) {
          const hk = easeOut(lin(t, 0.25, 1.0));
          headerEl.style.opacity = String((hk * 0.96).toFixed(3));
          headerEl.style.transform = `translateX(-50%) translateY(${((1 - hk) * -14).toFixed(1)}px)`;
        }
        if (dingEl) {
          const dk = spike(t, 3.22, 0.08, 1.15, 1);
          dingEl.style.opacity = String((dk * 0.95).toFixed(3));
          dingEl.style.transform = `scale(${(0.65 + 0.45 * easeOutBack(lin(t, 3.12, 3.35))).toFixed(3)})`;
        }

        // ── Web Audio 절차적 사운드 (once로 스크럽 안전) ──
        if (t >= 0.04) {
          ctx.audio.once('cosmic_open', () => {
            ctx.audio.noise({ dur: 1.5, gain: 0.11, filterFreq: 260, filterType: 'lowpass', q: 0.9, attack: 0.12 });
            ctx.audio.tone({ freq: 62, freqEnd: 44, type: 'sine', dur: 1.55, gain: 0.18, attack: 0.08 });
            ctx.audio.chord([146.83, 220, 329.63], { type: 'sine', dur: 1.3, gain: 0.08, attack: 0.25 });
          });
        }
        if (t >= 1.58) {
          ctx.audio.once('meteor_land', () => {
            ctx.audio.tone({ freq: 145, freqEnd: 34, type: 'sine', dur: 0.72, gain: 0.34, attack: 0.008 });
            ctx.audio.noise({ dur: 0.58, gain: 0.24, filterFreq: 520, filterType: 'lowpass', q: 1.1, attack: 0.006 });
            ctx.audio.tone({ freq: 520, freqEnd: 160, type: 'sawtooth', dur: 0.32, gain: 0.08, attack: 0.005 });
          });
        }
        if (t >= 1.66) {
          ctx.audio.once('loser_launch', () => {
            // 만화 로켓단 발사 휘파람 스윕!
            ctx.audio.tone({ freq: 340, freqEnd: 1920, type: 'sine', dur: 1.15, gain: 0.15, attack: 0.02 });
            if (ctx.losers.length > 1) {
              ctx.audio.tone({ start: 0.09, freq: 390, freqEnd: 2150, type: 'sine', dur: 1.1, gain: 0.12, attack: 0.02 });
            }
          });
        }
        if (t >= 3.12) {
          ctx.audio.once('star_ding_0', () => {
            // 청명한 '띵!' 별 반짝임 벨
            ctx.audio.tone({ freq: 2093, type: 'sine', dur: 0.55, gain: 0.18, attack: 0.004 });
            ctx.audio.tone({ freq: 3136, type: 'sine', dur: 0.42, gain: 0.11, attack: 0.004 });
            ctx.audio.tone({ freq: 4186, type: 'triangle', dur: 0.3, gain: 0.06, attack: 0.004 });
          });
        }
        if (ctx.losers.length > 1 && t >= 3.26) {
          ctx.audio.once('star_ding_1', () => {
            ctx.audio.tone({ freq: 2349.32, type: 'sine', dur: 0.5, gain: 0.15, attack: 0.004 });
            ctx.audio.tone({ freq: 3520, type: 'sine', dur: 0.38, gain: 0.09, attack: 0.004 });
          });
        }
        if (t >= 4.0) {
          ctx.audio.once('cosmic_choir', () => {
            ctx.audio.chord([146.83, 220, 293.66, 349.23, 440, 523.25], {
              type: 'sine',
              dur: 1.9,
              gain: 0.16,
              attack: 0.28,
              stagger: 0.05,
            });
            ctx.audio.chord([293.66, 440, 659.25], {
              type: 'triangle',
              start: 0.15,
              dur: 1.6,
              gain: 0.07,
              attack: 0.3,
            });
          });
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 ONLY (카메라·배경·2D 오버레이 점유 없음)
    const craterRing = ctx.add(new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.88, 32),
      new THREE.MeshBasicMaterial({
        color: '#ff6a22',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    ));
    craterRing.rotation.x = -Math.PI / 2;
    craterRing.position.y = 0.04;

    const outerRing = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.025, 8, 32),
      new THREE.MeshBasicMaterial({
        color: '#b44dff',
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ));
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.07;

    const miniMeteor = ctx.add(makeMiniMeteor(0.68));

    // 소형 부유 암석 파편 6개
    const rockGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#3c164a',
      emissive: '#ff5e1a',
      emissiveIntensity: 0.9,
      flatShading: true,
    });
    const rocks = [];
    for (let i = 0; i < 6; i++) {
      const m = ctx.add(new THREE.Mesh(rockGeo, rockMat));
      rocks.push({ mesh: m, a: (i / 6) * Math.PI * 2 });
    }

    // 상승 불씨 24개
    const N = 24;
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const embers = ctx.add(new THREE.Points(geo, new THREE.PointsMaterial({
      map: fxTex('glow'),
      color: '#ff9642',
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })));
    embers.frustumCulled = false;

    return {
      tick(t) {
        const len = ctx.len || 4.0;
        const env = Math.sin(clamp(t / len) * Math.PI);
        const hover = easeOut(lin(t, 0.2, 1.0)) * (1 - easeIn(lin(t, len - 0.8, len)));

        craterRing.rotation.z = -t * 1.4;
        craterRing.scale.setScalar(0.65 + 0.45 * env);
        outerRing.rotation.z = t * 2.1;
        outerRing.position.y = 0.07 + hover * 0.22;

        // 캐릭터 천체 부양 히어로 포즈
        ctx.poseChar(ctx.char, {
          bodyPos: [0, hover * 0.36, 0],
          bodyRot: [-0.08 * hover, 0, 0],
          armRot: [-1.1 * hover, 0, -0.35 * hover],
          leftHand: [-0.34, 0.72 + hover * 0.22, 0.14],
          hidePaddle: true,
        });

        // 미니 운석 공전
        const a = t * 3.4;
        miniMeteor.position.set(Math.cos(a) * 0.62, 1.25 + hover * 0.36 + Math.sin(a * 1.5) * 0.1, Math.sin(a) * 0.62);
        miniMeteor.scale.setScalar(0.85 * Math.max(0.01, env));
        miniMeteor.userData.rock.rotation.set(t * 2.6, t * 3.2, 0);

        for (const r of rocks) {
          const ra = r.a + t * 1.6;
          r.mesh.position.set(Math.cos(ra) * 0.85, 0.2 + hover * 0.55 + Math.sin(t * 3 + r.a) * 0.1, Math.sin(ra) * 0.85);
          r.mesh.rotation.set(t * 2, t * 2.5, 0);
          r.mesh.scale.setScalar(Math.max(0.01, env));
        }

        for (let i = 0; i < N; i++) {
          const p = (seeded(i, 41) + t * 0.55) % 1;
          const ea = seeded(i, 42) * Math.PI * 2 + t * 1.4;
          pos[i * 3] = Math.cos(ea) * (0.35 + p * 0.55);
          pos[i * 3 + 1] = 0.08 + p * 1.9;
          pos[i * 3 + 2] = Math.sin(ea) * (0.35 + p * 0.55);
        }
        geo.attributes.position.needsUpdate = true;

        if (t >= 0.05) {
          ctx.audio.once('plaza_meteor_open', () => {
            ctx.audio.tone({ freq: 88, freqEnd: 52, type: 'sine', dur: 0.75, gain: 0.14, attack: 0.04 });
            ctx.audio.noise({ dur: 0.65, gain: 0.08, filterFreq: 340, filterType: 'lowpass', q: 1.0 });
          });
        }
        if (t >= 1.1) {
          ctx.audio.once('plaza_meteor_chime', () => {
            ctx.audio.tone({ freq: 1760, type: 'sine', dur: 0.4, gain: 0.11, attack: 0.005 });
            ctx.audio.tone({ freq: 2637, type: 'sine', start: 0.06, dur: 0.36, gain: 0.08, attack: 0.005 });
          });
        }
      },
      clear() {},
    };
  },
};

export default meteor;

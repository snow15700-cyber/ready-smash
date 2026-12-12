// 💥 스매시 연출 (smash.md 3단계 아이템). 보기만 다름 — 판정·궤적은 그대로, 멈춤 시간만 연출마다 조금 다름(match.js SMASH_PAUSE).
// basic 기본(모두 가짐, 하양·금빛) · 고급 fire 🔥 불꽃 · bolt ⚡ 번개 · comic 💢 만화 (items.js smash_* 의 fx).
// 친 사람이 장착한 것이 모두에게 보임. 테스트 주소 `&smashfx=basic|fire|bolt|comic`(미리보기·개발에서만)이면 모든 스매시를 그것으로(두 창 모두 같은 주소로).
// 한 연출 = 멈춤(공 빛 + 모으기 장식) · 출발(터짐) · 날아가기(꼬리, 기본은 없음) · 튈 때(탁구대 위 충격) · 소리(audio.js look 인자)
import * as THREE from 'three';
import { canvasTex } from './util.js';
import { ballPos, TY } from './physics.js';

export const SMASH_LOOKS = {
  basic: {
    name: '기본',
    glow: [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,250,225,0.85)'], [0.65, 'rgba(255,215,110,0.35)'], [1, 'rgba(255,200,80,0)']],
    trail: null, // 보통 공 잔상 그대로
  },
  fire: {
    name: '🔥 불꽃',
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,236,170,0.85)'], [0.6, 'rgba(255,150,60,0.35)'], [1, 'rgba(255,120,40,0)']],
    trail: { head: '#fff2c0', tail: '#ff4a12', w: 0.09, len: 0.22, alpha: 0.95, add: true, zig: 0 },
  },
  bolt: {
    name: '⚡ 번개',
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(200,240,255,0.9)'], [0.6, 'rgba(80,170,255,0.4)'], [1, 'rgba(60,120,255,0)']],
    trail: { head: '#ffffff', tail: '#3d8bff', w: 0.03, len: 0.26, alpha: 1, add: true, zig: 0.025 },
  },
  // 🎬 전설 (smash.md 4단계 시안): 한 포인트 첫 전설 스매시는 컷신(smashCut.js), 그 뒤엔 아래 모습만
  meteor: {
    name: '☄️ 운석',
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(230,190,255,0.9)'], [0.6, 'rgba(180,80,255,0.4)'], [1, 'rgba(255,120,40,0)']],
    trail: { head: '#ffe0a0', tail: '#6a1a8a', w: 0.12, len: 0.26, alpha: 1, add: true, zig: 0 },
  },
  slash: {
    name: '⚔️ 일격',
    glow: [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(225,245,255,0.9)'], [0.65, 'rgba(130,200,255,0.35)'], [1, 'rgba(130,200,255,0)']],
    trail: { head: '#ffffff', tail: '#7fc4ff', w: 0.022, len: 0.32, alpha: 1, add: true, zig: 0 },
  },
  bread: {
    name: '🍞 갓 구운 빵',
    glow: [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,236,190,0.9)'], [0.65, 'rgba(230,150,60,0.35)'], [1, 'rgba(230,150,60,0)']],
    trail: { head: '#ffe1a0', tail: '#c97a2a', w: 0.05, len: 0.18, alpha: 0.9, add: false, zig: 0 },
  },
  comic: {
    name: '💢 만화',
    glow: [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.8)'], [0.7, 'rgba(255,240,120,0.3)'], [1, 'rgba(255,240,120,0)']],
    trail: { head: '#ffffff', tail: '#ffffff', w: 0.065, len: 0.16, alpha: 0.85, add: false, zig: 0 },
  },
};
export const SMASH_LOOK_IDS = Object.keys(SMASH_LOOKS);

// 테스트 주소로 정한 연출 (없으면 null)
const TEST = import.meta.env.DEV || import.meta.env.VITE_VERCEL_ENV !== 'production';
let urlLook = null;
try { const q = new URLSearchParams(location.search).get('smashfx'); if (TEST && SMASH_LOOKS[q]) urlLook = q; } catch { /* 주소 없음 */ }
// 친 사람 연출 키 fx(items.js smashFx) → 실제로 쓸 키 (테스트 주소가 있으면 그것). match.js 멈춤 시간도 같은 값으로
export function smashLookId(fx) { return urlLook || (SMASH_LOOKS[fx] ? fx : 'basic'); }

const rnd = (a, b) => a + Math.random() * (b - a);

// 글자 그림 (만화 '쾅!' · 출발 '퍽')
function wordTex(text, fill, stroke) {
  return canvasTex(256, 160, (g, w, h) => {
    g.font = '900 104px "Black Han Sans", "Jua", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 22; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 6);
    g.fillStyle = fill; g.fillText(text, w / 2, h / 2 + 6);
  });
}
// 만화 터짐 (뾰족한 별 + 검은 테두리)
function boomTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const n = 14, cx = w / 2, cy = h / 2;
    g.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 58 : 118 - (i % 4 === 0 ? 0 : 18);
      g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#1b1b1b'; g.stroke();
    g.fillStyle = '#ffe14d'; g.fill();
    g.beginPath(); g.arc(cx, cy, 46, 0, Math.PI * 2); g.fillStyle = '#fff8d0'; g.fill();
  });
}
// 빵 버터 자국
function butterTex() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = 'rgba(255,240,170,0.95)'; g.strokeStyle = 'rgba(230,190,80,0.9)'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(28, 34, 72, 60, 14); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.roundRect(38, 42, 26, 10, 5); g.fill();
  });
}
// 탁구대에 남는 그을음 (불꽃)
function scorchTex() {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,170,60,0.95)'); gr.addColorStop(0.25, 'rgba(120,40,10,0.8)'); gr.addColorStop(0.6, 'rgba(30,15,10,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

export function createSmashLook(scene, camera, fx) {
  const glowTex = {};
  const getGlow = (id) => glowTex[id] || (glowTex[id] = canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [k, c] of SMASH_LOOKS[id].glow) gr.addColorStop(k, c);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));

  // ── 꼬리 (날아가는 동안 공이 지나온 길, 카메라를 보는 띠) ──
  const N = 40;
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  tg.setAttribute('u', new THREE.BufferAttribute(new Float32Array(N * 2), 1));
  const idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tg.setIndex(idx);
  const tmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { cHead: { value: new THREE.Color() }, cTail: { value: new THREE.Color() }, alpha: { value: 1 } },
    vertexShader: 'attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 cHead; uniform vec3 cTail; uniform float alpha; varying float vU; void main(){ float a = alpha * pow(1.0 - vU, 1.4) * smoothstep(0.0, 0.08, vU + 0.02); gl_FragColor = vec4(mix(cHead, cTail, smoothstep(0.0, 0.6, vU)), a); }',
  });
  const tmesh = new THREE.Mesh(tg, tmat);
  tmesh.frustumCulled = false; tmesh.visible = false; tmesh.renderOrder = 5; tmesh.userData.noFocus = true;
  scene.add(tmesh);
  // 만화 꼬리 검은 테두리 (조금 굵은 띠를 먼저 그림)
  const omat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { alpha: { value: 1 } },
    vertexShader: 'attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float alpha; varying float vU; void main(){ gl_FragColor = vec4(0.07, 0.07, 0.07, alpha * pow(1.0 - vU, 1.4)); }',
  });
  const og = tg.clone();
  const omesh = new THREE.Mesh(og, omat);
  omesh.frustumCulled = false; omesh.visible = false; omesh.renderOrder = 4; omesh.userData.noFocus = true;
  scene.add(omesh);
  const P = [], tA = new THREE.Vector3(), tN = new THREE.Vector3(), tV = new THREE.Vector3(), tQ = new THREE.Vector3();
  for (let i = 0; i < N; i++) P.push(new THREE.Vector3());
  function fillStrip(geo, n, width, zig, seed) {
    const pos = geo.attributes.position.array, uu = geo.attributes.u.array;
    for (let i = 0; i < N; i++) {
      const k = Math.min(i, n - 1);
      const p = P[k];
      tA.subVectors(P[Math.max(k - 1, 0)], P[Math.min(k + 1, n - 1)]).normalize();
      tV.subVectors(camera.position, p).normalize();
      tN.crossVectors(tA, tV).normalize();
      const u = n > 1 ? k / (n - 1) : 0;
      tQ.copy(p);
      if (zig && k > 0) tQ.addScaledVector(tN, Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453 % 1 * zig);
      const hw = width * 0.5 * (1 - u * 0.75);
      pos[i * 6] = tQ.x + tN.x * hw; pos[i * 6 + 1] = tQ.y + tN.y * hw; pos[i * 6 + 2] = tQ.z + tN.z * hw;
      pos[i * 6 + 3] = tQ.x - tN.x * hw; pos[i * 6 + 4] = tQ.y - tN.y * hw; pos[i * 6 + 5] = tQ.z - tN.z * hw;
      uu[i * 2] = uu[i * 2 + 1] = i < n ? u : 1;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.u.needsUpdate = true;
  }

  // ── 번개 모으기: 공 둘레에서 튀는 작은 전기 줄기 ──
  const ARCS = 4, AP = 7;
  const arcs = [];
  for (let i = 0; i < ARCS; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(AP * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: i % 2 ? '#bfe8ff' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.frustumCulled = false; l.visible = false; l.renderOrder = 7; l.userData.noFocus = true;
    scene.add(l); arcs.push(l);
  }
  let arcT = 0;
  function drawArcs(center, r0, r1, on, t) {
    if (!on) { for (const l of arcs) l.visible = false; return; }
    if (t - arcT < 0.045) return; // 0.045초마다 새 모양 (번쩍번쩍)
    arcT = t;
    for (const l of arcs) {
      l.visible = Math.random() < 0.8;
      const a = l.geometry.attributes.position.array;
      const th = rnd(0, Math.PI * 2), ph = rnd(-1, 1);
      const d = new THREE.Vector3(Math.cos(th) * Math.sqrt(1 - ph * ph), ph, Math.sin(th) * Math.sqrt(1 - ph * ph));
      for (let j = 0; j < AP; j++) {
        const q = j / (AP - 1), r = r0 + (r1 - r0) * q;
        a[j * 3] = center.x + d.x * r + rnd(-1, 1) * 0.018 * q;
        a[j * 3 + 1] = center.y + d.y * r + rnd(-1, 1) * 0.018 * q;
        a[j * 3 + 2] = center.z + d.z * r + rnd(-1, 1) * 0.018 * q;
      }
      l.geometry.attributes.position.needsUpdate = true;
      l.material.opacity = rnd(0.6, 1);
    }
  }

  // ── 글자·터짐·그을음 (잠깐 보였다 사라지는 그림 몇 개) ──
  const pops = [];
  const texs = {};
  const tex = (k) => texs[k] || (texs[k] = k === 'boom' ? boomTex() : k === 'scorch' ? scorchTex() : k === 'butter' ? butterTex() : k === 'kwang' ? wordTex('쾅!', '#ffffff', '#e8243c') : wordTex('퍽', '#ffe14d', '#1b1b1b'));
  function pop(kind, p, o) {
    let m;
    if (o.flat) {
      m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(kind), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2;
    } else {
      m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(kind), transparent: true, depthWrite: false, depthTest: false }));
      m.renderOrder = 9;
    }
    m.userData.noFocus = true;
    m.position.set(p[0], p[1], p[2]);
    scene.add(m);
    pops.push({ m, t: 0, ...o });
  }
  function tickPops(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i];
      q.t += dt;
      const k = q.t / q.life;
      if (k >= 1) { scene.remove(q.m); q.m.geometry?.dispose?.(); q.m.material.dispose(); pops.splice(i, 1); continue; }
      const grow = k < 0.18 ? 0.4 + 0.75 * (k / 0.18) : 1.15 - 0.15 * Math.min(1, (k - 0.18) / 0.3);
      const s = q.size * (q.flat ? 1 : grow);
      q.m.scale.set(s * (q.ar || 1), s, 1);
      if (q.rise) q.m.position.y += q.rise * dt;
      q.m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (q.rot != null && !q.flat) q.m.material.rotation = q.rot;
    }
  }

  // ── 화면 겹: 만화 집중선 · 번개 번쩍 ──
  let ovl = null;
  function overlay() {
    if (ovl || typeof document === 'undefined') return ovl;
    ovl = document.createElement('div');
    ovl.id = 'smash-ovl';
    ovl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;';
    const lines = document.createElement('div');
    lines.style.cssText = 'position:absolute;inset:-10%;';
    const flash = document.createElement('div');
    flash.style.cssText = 'position:absolute;inset:0;opacity:0;';
    ovl.append(lines, flash);
    ovl.lines = lines; ovl.flash = flash;
    document.body.appendChild(ovl);
    return ovl;
  }
  let flashT = -1, flashCol = '#fff', linesK = 0, linesOut = -1;
  const sv = new THREE.Vector3();
  function drawOverlay(ballP, t, dt) {
    const o = overlay();
    if (!o) return;
    if (linesOut >= 0) { linesOut += dt; linesK = Math.max(0, 1 - linesOut / 0.3); if (linesK <= 0) linesOut = -1; }
    const fk = flashT >= 0 ? Math.max(0, 1 - flashT / 0.16) : 0;
    if (flashT >= 0) { flashT += dt; if (fk <= 0) flashT = -1; }
    if (linesK <= 0.01 && fk <= 0.01) { o.style.opacity = '0'; return; }
    o.style.opacity = '1';
    if (linesK > 0.01 && ballP) {
      sv.copy(ballP).project(camera);
      const x = ((sv.x + 1) / 2) * 100, y = ((1 - sv.y) / 2) * 100;
      const X = (10 + x * 0.8333).toFixed(1), Y = (10 + y * 0.8333).toFixed(1); // inset -10% 보정
      const rot = (t * 40) % 6;
      o.lines.style.background = `repeating-conic-gradient(from ${rot}deg at ${X}% ${Y}%, rgba(255,255,255,0) 0deg 2.2deg, rgba(255,255,255,0.75) 2.4deg 2.9deg, rgba(255,255,255,0) 3.1deg 6deg)`;
      const m = `radial-gradient(circle at ${X}% ${Y}%, transparent ${(30 - 12 * linesK).toFixed(0)}%, #000 ${(62 - 14 * linesK).toFixed(0)}%)`;
      o.lines.style.webkitMaskImage = m; o.lines.style.maskImage = m;
      o.lines.style.opacity = linesK.toFixed(2);
    } else o.lines.style.opacity = '0';
    o.flash.style.background = flashCol;
    o.flash.style.opacity = (fk * 0.75).toFixed(2);
  }

  let look = 'basic', embT = 0, fly = null, prevFly = null;
  const ballV = new THREE.Vector3();
  const api = {
    get look() { return look; },
    glowMap(id) { return getGlow(id || look); },
    start(id) { look = SMASH_LOOKS[id] ? id : 'basic'; fly = null; },
    // 멈춤 동안 매 프레임 (c = 0~1 모으기, ball = 공 Object3D)
    charge(c, ball, t, dt) {
      ballV.copy(ball.position);
      drawArcs(ballV, 0.035, 0.07 + 0.08 * c, look === 'bolt' && c > 0.02 && ball.visible, t);
      if (look === 'comic' && c > 0.02) { linesK = Math.min(1, c * 2.5); linesOut = -1; }
      if (look === 'fire' && c > 0.05 && ball.visible && t - embT > 0.05) { // 불씨가 위로 피어오름
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'glow', n: 2, color: ['#ff7b1c', '#ffb02e', '#ff4d1c'], size: 0.05 + 0.04 * c, grow: 0.2, life: 0.45, speed: 0.25, up: 0.45, g: -0.8, add: true, spread: 0.03 });
        }, ballV.toArray(), 2);
      }
    },
    chargeOff() { drawArcs(null, 0, 0, false, 0); if (linesK > 0 && linesOut < 0) linesOut = 0; },
    // 출발 순간 (fz = 공이 날아가는 쪽 z 부호)
    launch(p, fz) {
      api.chargeOff();
      if (look === 'meteor') { // 보라 충격파 + 불덩이
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.1, grow: 8, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#c46bff', size: 0.08, grow: 6.5, life: 0.5, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'glow', n: 8, color: ['#ff7b1c', '#ffb02e', '#c46bff'], size: 0.13, grow: 0.4, life: 0.45, speed: 1.8, up: 0.4, g: -1, drag: 3, add: true });
        }, p, 2, fz);
        return;
      }
      if (look === 'slash') {
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 9, life: 0.25, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#bfe6ff'], size: 0.06, grow: 0.4, life: 0.3, speed: 3, up: 0.2, drag: 3, add: true, spin: 4 });
        }, p, 2, fz);
        return;
      }
      if (look === 'bread') {
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffe1a0', size: 0.08, grow: 6, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'dot', n: 16, color: ['#d8923a', '#f2c27a', '#8a4b1a'], size: 0.013, life: 0.5, speed: 2.6, up: 0.6, g: 5 });
          emit({ tex: 'star4', n: 6, color: ['#fff3b0', '#ffffff'], size: 0.05, grow: 0.6, life: 0.4, speed: 2, up: 0.5, drag: 2.5, add: true, spin: 6 });
        }, p, 2, fz);
        return;
      }
      if (look === 'basic') { // 하얀·금빛 고리 + 반짝 불꽃 (1단계 기본 효과를 하양·금빛으로)
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 7, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffd77a', size: 0.06, grow: 5, life: 0.5, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#fff3b0', '#ffd77a'], size: 0.05, grow: 0.6, life: 0.45, speed: 2.6, up: 0.6, g: 3, drag: 2.5, add: true, spin: 8 });
          emit({ tex: 'dot', n: 14, color: ['#ffffff', '#fff3b0', '#ffe08a'], size: 0.014, life: 0.4, speed: 3.2, up: 0.4, g: 5, add: true });
        }, p, 2, fz);
      } else if (look === 'fire') {
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 7, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff8a2a', size: 0.06, grow: 5.5, life: 0.5, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'glow', n: 8, color: ['#ff7b1c', '#ffb02e', '#ff4d1c'], size: 0.12, grow: 0.4, life: 0.45, speed: 1.6, up: 0.5, g: -1, drag: 3, add: true });
          emit({ tex: 'dot', n: 16, color: ['#fff3b0', '#ffd43b', '#ff8a2a'], size: 0.014, life: 0.5, speed: 3.4, up: 0.5, g: 5, add: true });
        }, p, 2, fz);
      } else if (look === 'bolt') {
        flashT = 0; flashCol = 'radial-gradient(circle, rgba(220,245,255,1) 0%, rgba(120,190,255,0.6) 60%, rgba(60,120,255,0.3) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 8, life: 0.28, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#5aa8ff', size: 0.06, grow: 6, life: 0.4, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#bfe8ff', '#5aa8ff'], size: 0.05, grow: 0.5, life: 0.35, speed: 3.2, up: 0.4, g: 1, drag: 3, add: true, spin: 10 });
        }, p, 2, fz);
      } else {
        linesOut = linesOut < 0 && linesK > 0 ? 0 : linesOut;
        pop('boom', p, { size: 0.34, life: 0.4, rot: rnd(-0.3, 0.3) });
        pop('pak', [p[0], p[1] + 0.1, p[2]], { size: 0.18, ar: 1.6, life: 0.45, rise: 0.15, rot: rnd(-0.2, 0.2) });
        fx.hit((emit) => {
          emit({ tex: 'puff', n: 5, color: '#ffffff', size: 0.06, grow: 2, life: 0.45, speed: 1.4, up: 0.2, drag: 4, alpha: 0.85 });
        }, p, 2, fz);
      }
    },
    // 날아가기 시작 (segs = 스매시 공 길, t0 = 출발 시각, 경기 시계)
    fly(segs, t0) { fly = { segs, t0, now: t0, fade: 0 }; },
    // 공 길이 바뀜(받아침·점수): 꼬리는 그 자리에서 사라짐
    flyEnd() { if (fly) { prevFly = fly; prevFly.fade = 0.001; fly = null; } },
    // 매 프레임 꼬리 (now = 경기 시계, 날아가는 중일 때만)
    flyNow(now) { if (fly) fly.now = now; },
    bounce(p) { // 첫 바운드 (탁구대)
      const q = [p[0], TY + 0.01, p[2]];
      if (look === 'basic') return; // 기본: '쿵' 소리만
      if (look === 'meteor') { // 크레이터 + 돌 부스러기 + 먼지
        pop('scorch', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.4, life: 1.6 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffb347', size: 0.1, grow: 7, life: 0.45, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#c46bff', size: 0.08, grow: 9, life: 0.6, speed: 0, up: 0, add: true, wait: 0.06 });
          emit({ tex: 'dot', n: 16, color: ['#6a4a36', '#8a6a52', '#ffb347'], size: 0.018, life: 0.7, speed: 2.4, up: 2, g: 8 });
          emit({ tex: 'puff', n: 5, color: '#9a8a80', size: 0.08, grow: 2.6, life: 1.0, speed: 0.6, up: 0.4, g: -0.1, alpha: 0.5 });
        }, q, 2);
        return;
      }
      if (look === 'slash') {
        api.onSlash?.(p);
        fx.hit((emit) => emit({ tex: 'ring', n: 1, color: '#dff3ff', size: 0.08, grow: 6, life: 0.3, speed: 0, up: 0, add: true }), q, 2);
        return;
      }
      if (look === 'bread') { // 밀가루 '퍽' + 버터 자국
        pop('butter', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.16, life: 1.3 });
        fx.hit((emit) => emit({ tex: 'puff', n: 7, color: '#ffffff', size: 0.06, grow: 2.6, life: 0.9, speed: 1.0, up: 0.5, drag: 3, alpha: 0.85 }), q, 2);
        return;
      }
      if (look === 'fire') {
        pop('scorch', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.26, life: 1.3 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff8a2a', size: 0.08, grow: 6, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'dot', n: 14, color: ['#fff3b0', '#ffb02e', '#ff6a1c'], size: 0.013, life: 0.5, speed: 2.4, up: 1.6, g: 7, add: true });
          emit({ tex: 'puff', n: 3, color: '#7a6a62', size: 0.06, grow: 2.4, life: 0.9, speed: 0.2, up: 0.5, g: -0.2, alpha: 0.45 });
        }, q, 2);
      } else if (look === 'bolt') {
        flashT = 0.06; flashCol = 'rgba(200,235,255,0.5)';
        arcT = 0; drawArcs(new THREE.Vector3(...q), 0.01, 0.16, true, 1e9); boltHold = 0.14;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#9fd4ff', size: 0.08, grow: 6.5, life: 0.32, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#9fd4ff'], size: 0.045, grow: 0.5, life: 0.3, speed: 2, up: 1.2, g: 3, add: true, spin: 8 });
        }, q, 2);
      } else {
        pop('kwang', [p[0], TY + 0.2, p[2]], { size: 0.24, ar: 1.6, life: 0.6, rise: 0.15, rot: rnd(-0.25, 0.25) });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 5.5, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'puff', n: 5, color: '#ffffff', size: 0.05, grow: 2.2, life: 0.55, speed: 1.1, up: 0.3, drag: 3.5, alpha: 0.8 });
        }, q, 2);
      }
    },
    // 매 프레임 (scene render)
    frame(t, dt, ballObj) {
      tickPops(dt);
      if (boltHold > 0) { boltHold -= dt; if (boltHold <= 0) drawArcs(null, 0, 0, false, 0); }
      const f = fly || prevFly;
      let shown = false;
      if (f) {
        const L = SMASH_LOOKS[look].trail;
        if (!L) { fly = prevFly = null; tmesh.visible = omesh.visible = false; drawOverlay(ballObj?.visible ? ballObj.position : null, t, dt); return false; }
        if (f === prevFly) { f.fade += dt; if (f.fade > 0.15) prevFly = null; }
        const a = f === prevFly ? Math.max(0, 1 - f.fade / 0.15) : 1;
        const end = f.now, start = Math.max(f.t0, end - L.len);
        if (prevFly !== null || fly) {
          let n = 0;
          if (end > f.t0 + 0.005) for (let i = 0; i < N; i++) { const tt = end - ((end - start) * i) / (N - 1); P[n++].fromArray(ballPos(f.segs, tt)); }
          if (n > 1 && a > 0) {
            fillStrip(tg, n, L.w, L.zig, Math.floor(t * 30));
            tmat.uniforms.cHead.value.set(L.head); tmat.uniforms.cTail.value.set(L.tail);
            tmat.uniforms.alpha.value = L.alpha * a;
            tmat.blending = L.add ? THREE.AdditiveBlending : THREE.NormalBlending;
            if (look === 'comic') { fillStrip(og, n, L.w * 1.35, 0, 0); omat.uniforms.alpha.value = 0.9 * a; omesh.visible = true; } else omesh.visible = false;
            shown = true;
          }
        }
      }
      tmesh.visible = shown;
      if (!shown) omesh.visible = false;
      drawOverlay(ballObj?.visible ? ballObj.position : null, t, dt);
      return shown;
    },
    clear() { fly = prevFly = null; drawArcs(null, 0, 0, false, 0); linesK = 0; linesOut = -1; flashT = -1; for (const q of pops) q.t = q.life; },
  };
  let boltHold = 0;
  return api;
}

// 옷장 목록 그림 (2D, npm run thumbs가 src/thumbs/smash_*.webp로 저장 — 없으면 그 자리에서 그림)
const thumbCache = {};
export function smashImage(it, px = 128) {
  const id = it?.fx || 'basic';
  if (thumbCache[id + px]) return thumbCache[id + px];
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), m = px / 2, k = px / 128;
  const bg = { basic: ['#fff7d6', '#e7b84a'], fire: ['#ffe2a8', '#ff5a1c'], bolt: ['#e2f4ff', '#3d7dff'], comic: ['#ffffff', '#ffd23d'] }[id];
  const gr = g.createRadialGradient(m, m, 4 * k, m, m, 62 * k);
  gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
  g.fillStyle = gr; g.beginPath(); g.arc(m, m, 60 * k, 0, Math.PI * 2); g.fill();
  g.lineJoin = 'round'; g.lineCap = 'round';
  const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); };
  if (id === 'fire') { // 불꽃
    path([[64, 16], [84, 48], [92, 40], [100, 72], [90, 100], [64, 112], [38, 100], [28, 72], [38, 46], [46, 58]]);
    g.fillStyle = '#ff3b12'; g.fill();
    path([[64, 46], [78, 70], [80, 92], [64, 104], [48, 92], [50, 70]]);
    g.fillStyle = '#ffd23d'; g.fill();
  } else if (id === 'bolt') { // 번개
    path([[74, 12], [36, 70], [60, 70], [48, 116], [92, 52], [66, 52]]);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1d4fd8'; g.lineWidth = 6 * k; g.stroke(); g.fill();
  } else if (id === 'comic') { // 만화 터짐 + '쾅'
    const n = 12; g.beginPath();
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = (i % 2 ? 30 : 56) * k; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ffe14d'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 5 * k; g.stroke(); g.fill();
    g.font = `900 ${34 * k}px "Black Han Sans", "Jua", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7 * k; g.strokeStyle = '#e8243c'; g.strokeText('쾅', m, m + 2 * k); g.fillStyle = '#fff'; g.fillText('쾅', m, m + 2 * k);
  } else { // 기본: 반짝이는 공 + 고리
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 6 * k; g.beginPath(); g.arc(m, m, 40 * k, 0, Math.PI * 2); g.stroke();
    const st = 10; g.beginPath();
    for (let i = 0; i <= st * 2; i++) { const a = (i / (st * 2)) * Math.PI * 2, r = (i % 2 ? 12 : 30) * k; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#fff3b0'; g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m, 12 * k, 0, Math.PI * 2); g.fill();
  }
  return (thumbCache[id + px] = c.toDataURL());
}

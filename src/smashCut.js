// 🎬 전설 스매시 컷신 (smash.md 4단계, 사용자 확정 12/12): 전설 스매시는 한 포인트에 한 번, 멈춤 동안(약 3~3.4초) 짧은 영화 장면.
// 모든 화면(친 사람·받는 사람·관전)이 같은 장면을 보고, 공이 출발하기 0.3초 전에 카메라가 원래 자리로 돌아온다(받는 사람이 대비할 수 있게).
// 보기만 다름: 판정·궤적은 그대로, 멈춤 시간만 match.js SMASH_CUT.
// 저사양: 장면마다 작은 3D 소품 몇 개 + 화면 위 2D 띠(CSS)만. 미리 만들어 두고 보였다 숨겼다만 함.
//   meteor ☄️ 운석 — 친 사람 손에서 자라난 보라빛 거인의 손(우리 디자인)이 힘의 돌로 운석 겉면을 부수고 던짐
//   slash  ⚔️ 일격 — 채가 칼날처럼 빛나고, 고요 → 화면을 가르는 한 줄 '챙!'
//   bread  🍞 갓 구운 빵 — 큰 토스터가 솟아 공을 굽고 '띵!' 튀어 오름
import * as THREE from 'three';
import { sideSign, TY } from './physics.js';

export const CUT_INFO = {
  meteor: { name: '☄️ 운석 스매시', band: ['#2a1250', '#7b2cff', '#ff7a1c'] },
  slash: { name: '⚔️ 일격', band: ['#0d1b2a', '#3a7bd5', '#e8f4ff'] },
  bread: { name: '🍞 갓 구운 스매시', band: ['#5a2e0e', '#e08a2e', '#ffe1a0'] },
};

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, flatShading: true, ...o });

export function createSmashCut(scene, camera, fx, sfx) {
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noFocus = true;
  scene.add(root);
  let cur = null; // { kind, t, t0, D, from, side, char, label, sounds }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), camLook = new THREE.Vector3();

  // ── ☄️ 거인의 손 + 운석 ──
  const hand = new THREE.Group();
  const stone = std('#5b4a86', { emissive: '#2a1050', emissiveIntensity: 0.6 });
  const gold = std('#e3b341', { metalness: 0.6, roughness: 0.35, emissive: '#5a3a00', emissiveIntensity: 0.4 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.34), stone);
  hand.add(palm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 8), gold);
  cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.22;
  hand.add(cuff);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), new THREE.MeshBasicMaterial({ color: '#c46bff' }));
  gem.position.set(0, 0.075, 0.02);
  hand.add(gem);
  const gemGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#b04dff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  gemGlow.scale.setScalar(0.3); gemGlow.position.copy(gem.position);
  hand.add(gemGlow);
  const fingers = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4;
    const f = new THREE.Group();
    f.position.set(thumb ? 0.2 : -0.135 + i * 0.09, -0.01, thumb ? 0.02 : -0.17);
    if (thumb) f.rotation.y = -1.1;
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.15), stone); a.position.z = -0.075; f.add(a);
    const j = new THREE.Group(); j.position.z = -0.15; f.add(j);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, 0.13), stone); b.position.z = -0.065; j.add(b);
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.04), gold); k.position.set(0, 0.045, -0.02); f.add(k); // 금빛 마디
    hand.add(f);
    fingers.push({ f, j, thumb });
  }
  root.add(hand);
  const rockMat = std('#6a4a36', { emissive: '#ff5a12', emissiveIntensity: 0 });
  const rockGeo = new THREE.IcosahedronGeometry(0.1, 1);
  { const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { tmpA.fromBufferAttribute(p, i); tmpA.multiplyScalar(1 + Math.sin(tmpA.x * 61 + tmpA.y * 37) * 0.12 + Math.sin(tmpA.z * 47) * 0.08); p.setXYZ(i, tmpA.x, tmpA.y, tmpA.z); } rockGeo.computeVertexNormals(); }
  const rock = new THREE.Mesh(rockGeo, rockMat);
  root.add(rock);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffb347', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(core);
  const shards = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(rnd(0.02, 0.04)), rockMat);
    root.add(m); shards.push({ m, v: new THREE.Vector3(), r: new THREE.Vector3() });
  }

  // ── ⚔️ 칼날 빛 ──
  const blade = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#bfe6ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(blade);
  const xMat = new THREE.MeshBasicMaterial({ color: '#dff3ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
  const xMarks = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.025), xMat); m.rotation.x = -Math.PI / 2; m.rotation.z = i ? 0.7 : -0.7; m.visible = false; scene.add(m); return m; });
  let xT = -1;

  // ── 🍞 토스터 ──
  const toaster = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.26), std('#9fe0d0', { roughness: 0.35, metalness: 0.2 }));
  toaster.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.24), std('#e9f2f0', { metalness: 0.6, roughness: 0.25 }));
  top.position.y = 0.16; toaster.add(top);
  const slotMat = new THREE.MeshBasicMaterial({ color: '#2b1a10' });
  for (const x of [-0.08, 0.08]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.18), slotMat); s.position.set(x, 0.165, 0); toaster.add(s); }
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), std('#3b3b44'));
  lever.position.set(0.225, 0.08, 0); toaster.add(lever);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), std('#ffffff'));
  dial.rotation.z = Math.PI / 2; dial.position.set(0.22, -0.05, 0.06); toaster.add(dial);
  for (const x of [-0.17, 0.17]) for (const z of [-0.09, 0.09]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), std('#3b3b44')); f.position.set(x, -0.165, z); toaster.add(f); }
  const heat = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ff6a1c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  heat.position.y = 0.2; toaster.add(heat);
  root.add(toaster);
  const toast = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), std('#d8923a', { flatShading: false, emissive: '#5a2a00', emissiveIntensity: 0.3 }));
  root.add(toast);

  // ── 화면 위 2D: 필살기 띠 · 베기 줄 · 번쩍 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;"><div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#0b0b12;transform-origin:top"></div><div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#0b0b12;transform-origin:bottom"></div></div>
      <div class="band" style="position:absolute;left:-20%;right:-20%;top:58%;height:21vh;transform:rotate(-8deg);display:flex;align-items:center;justify-content:center;flex-direction:column;box-shadow:0 0 40px rgba(0,0,0,.35)">
        <div class="nm" style="font-size:7.2vh;color:#fff;letter-spacing:.06em;text-shadow:0 4px 0 rgba(0,0,0,.35),0 0 24px rgba(255,255,255,.6);white-space:nowrap"></div>
        <div class="who" style="font-size:2.8vh;color:rgba(255,255,255,.92);margin-top:.6vh;white-space:nowrap"></div>
      </div>
      <div class="lines" style="position:absolute;inset:-10%;opacity:0;background:repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0) 0deg 3.4deg, rgba(220,240,255,.55) 3.6deg 4deg, rgba(255,255,255,0) 4.2deg 7deg);-webkit-mask-image:radial-gradient(circle at 50% 50%, transparent 28%, #000 62%);mask-image:radial-gradient(circle at 50% 50%, transparent 28%, #000 62%)"></div>
      <div class="cut" style="position:absolute;left:-10%;right:-10%;top:47%;height:1.1vh;background:linear-gradient(90deg,transparent,#fff 15%,#fff 85%,transparent);box-shadow:0 0 30px #bfe6ff,0 0 80px #7fc4ff;transform:rotate(-24deg) scaleX(0);"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children; ui.band = ui.querySelector('.band'); ui.nm = ui.querySelector('.nm'); ui.who = ui.querySelector('.who');
    ui.cut = ui.querySelector('.cut'); ui.lines = ui.querySelector('.lines'); ui.flash = ui.querySelector('.flash');
    return ui;
  }
  function drawUI(e, D, kind) {
    const o = overlay();
    if (!o) return;
    o.style.display = 'block';
    // 위아래 검은 띠(영화 느낌): 들어올 때 내려오고 끝나기 전에 빠짐
    const bk = ease(lin(e, 0, 0.3)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
    o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;
    // 필살기 띠: 옆에서 쑥 들어와 잠깐 멈췄다가 반대로 빠짐
    const b0 = kind === 'slash' ? 0.5 : 0.45, b1 = b0 + 1.15;
    const inK = ease(lin(e, b0, b0 + 0.22)), outK = ease(lin(e, b1 - 0.2, b1));
    const x = (1 - inK) * -120 + outK * 120 + (e - b0) * 6; // 머무는 동안에도 살짝 흘러감
    o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
    o.band.style.transform = `rotate(-8deg) translateX(${x}%)`;
    // 베기 줄 (일격)
    if (kind === 'slash') {
      const c0 = D - 0.85;
      const ck = lin(e, c0, c0 + 0.08), cf = 1 - lin(e, c0 + 0.12, c0 + 0.4);
      o.cut.style.transform = `rotate(-24deg) scaleX(${ck})`;
      o.cut.style.opacity = e >= c0 ? cf.toFixed(2) : '0';
      o.flash.style.opacity = e >= c0 ? (0.7 * (1 - lin(e, c0, c0 + 0.18))).toFixed(2) : '0';
      // 바람이 모이는 선: 고요(베기 0.45초 전) 동안엔 멈춤
      const lk = lin(e, 0.8, 1.3) * (1 - lin(e, c0 - 0.5, c0 - 0.4)) + (e >= c0 ? 1 - lin(e, c0, c0 + 0.3) : 0);
      o.lines.style.opacity = lk.toFixed(2);
      o.lines.style.transform = `rotate(${(e * 25) % 7}deg)`;
    } else {
      o.cut.style.opacity = '0';
      o.lines.style.opacity = '0';
      const f0 = kind === 'meteor' ? 1.85 : 2.15; // 운석이 깨지는 순간 · 토스터 '띵'
      o.flash.style.opacity = e >= f0 ? (0.55 * (1 - lin(e, f0, f0 + 0.2))).toFixed(2) : '0';
      o.flash.style.background = kind === 'meteor' ? '#e7c4ff' : '#fff3d0';
    }
  }
  function hideUI() { if (ui) ui.style.display = 'none'; }

  function hideAll() {
    root.visible = false;
    hand.visible = rock.visible = core.visible = blade.visible = toaster.visible = toast.visible = false;
    for (const s of shards) s.m.visible = false;
    hideUI();
  }
  hideAll();

  // 친 사람 기준 방향: fwd = 공이 날아갈 쪽(z), side = 탁구채 쪽(x)
  const basis = (c) => ({ f: -sideSign(c.side), r: sideSign(c.side) * -1 });

  // ── 카메라 (원래 카메라 위치에서 섞어 들어갔다 나옴) ──
  function camShot(c, e, D, now) {
    const { f } = basis(c);
    const p = c.from;
    const sx = p[0] >= 0 ? -1 : 1; // 탁구대 안쪽에서 바라봄
    let pos, look, fov = 50;
    if (c.kind === 'meteor') {
      const orbit = lin(e, 0, D) * 0.5;
      pos = tmpA.set(p[0] + sx * (1.1 - orbit * 0.3), p[1] + 0.35 + orbit * 0.25, p[2] + f * (1.3 - orbit * 0.6));
      look = tmpB.set(p[0], p[1] + 0.15, p[2] - f * 0.05);
      fov = 48;
    } else if (c.kind === 'slash') {
      const push = ease(lin(e, 0, D - 0.9));
      const ch = c.char.group.position;
      // 탁구대 옆(밖)의 낮은 자리에서 친 사람을 올려다봄 → 천천히 다가감
      pos = tmpA.set(ch.x + sx * (1.6 - push * 0.3), 0.8 + push * 0.1, ch.z + f * (1.15 - push * 0.2));
      look = tmpB.set(ch.x, 0.98, ch.z);
      fov = 46 - push * 8;
    } else {
      pos = tmpA.set(p[0] + sx * 0.75, p[1] + 0.22, p[2] + f * 0.9);
      look = tmpB.set(p[0], p[1] - 0.05, p[2]);
      fov = 44;
    }
    // 섞기: 0~0.35초 들어감, D-0.6 ~ D-0.3 나옴
    const k = ease(lin(e, 0, 0.35)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
    if (k <= 0) return;
    camera.getWorldDirection(tmpC);
    camLook.copy(camera.position).addScaledVector(tmpC, 2);
    camera.position.lerp(pos, k);
    camLook.lerp(look, k);
    if (c.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * c.shake * 0.06; camera.position.y += (Math.random() - 0.5) * c.shake * 0.06; }
    c.shake *= 0.85;
    camera.lookAt(camLook);
    const tf = camera.fov + (fov - camera.fov) * k;
    if (Math.abs(camera.fov - tf) > 0.01) { camera.fov = tf; camera.updateProjectionMatrix(); }
  }

  // ── 장면별 움직임 ──
  function meteor(c, e, D, dt, ball) {
    const { f } = basis(c);
    const p = c.from;
    // 손: 친 사람 쪽 위에서 자라나 공을 쥠 → 돌이 번쩍 → 겉면이 깨짐 → 뒤로 젖혔다 던짐 → 빛으로 흩어짐
    const grow = ease(lin(e, 0.25, 0.85)), fade = 1 - ease(lin(e, D - 0.75, D - 0.4));
    const sc = 0.9 * grow * fade;
    hand.visible = sc > 0.01;
    hand.scale.setScalar(Math.max(0.001, sc));
    const wind = ease(lin(e, 2.25, 2.7)), throwK = ease(lin(e, 2.7, 2.85));
    hand.position.set(p[0], p[1] + 0.2 + wind * 0.15 - throwK * 0.12, p[2] + f * (-0.12 - wind * 0.28 + throwK * 0.4));
    hand.rotation.set(-0.35 - wind * 0.6 + throwK * 1.0, f > 0 ? Math.PI : 0, 0);
    const curl = 0.25 + ease(lin(e, 0.85, 1.35)) * 1.05 - throwK * 1.0;
    for (const g of fingers) { g.f.rotation.x = -curl * (g.thumb ? 0.6 : 1); g.j.rotation.x = -curl * 0.9; }
    const glow = lin(e, 1.2, 1.85);
    const pulse = 0.5 + 0.5 * Math.sin(e * 30);
    gemGlow.scale.setScalar(0.25 + glow * (0.35 + 0.15 * pulse));
    gemGlow.material.opacity = 0.5 + glow * 0.5;
    // 운석 겉면: 공을 감싸고 금이 가며 빛나다 1.85초에 깨짐
    const broke = e >= 1.85;
    rock.visible = !broke && e > 0.15;
    rock.position.set(p[0], p[1], p[2]);
    rock.scale.setScalar(ease(lin(e, 0.15, 0.5)) * (1 + 0.05 * Math.sin(e * 50) * glow));
    rock.rotation.y += dt * 0.8;
    rockMat.emissiveIntensity = glow * (0.6 + 0.6 * pulse);
    if (broke && !c.broke) {
      c.broke = true; c.shake = 1;
      for (const s of shards) {
        s.m.visible = true; s.m.position.set(p[0], p[1], p[2]);
        s.v.set(rnd(-1, 1), rnd(-0.2, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(1.2, 2.4));
        s.r.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9));
      }
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#d79bff', size: 0.1, grow: 8, life: 0.45, speed: 0, up: 0, add: true });
        emit({ tex: 'star4', n: 14, color: ['#ffffff', '#d79bff', '#ffb347'], size: 0.05, grow: 0.6, life: 0.5, speed: 2.6, up: 0.6, g: 2, drag: 2.5, add: true, spin: 8 });
      }, p, 2);
    }
    for (const s of shards) {
      if (!s.m.visible) continue;
      s.v.y -= 6 * dt; s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.r.x * dt; s.m.rotation.y += s.r.y * dt;
      if (s.m.position.y < TY - 0.8 || e > D - 0.2) s.m.visible = false;
    }
    // 깨진 뒤 안에서 달아오른 불덩이 공
    core.visible = e > 1.2;
    core.position.set(p[0], p[1], p[2]);
    core.scale.setScalar((broke ? 0.32 : 0.15 * glow) * (1 + 0.1 * pulse));
    core.material.color.set(broke ? '#ffb347' : '#c46bff');
  }

  function slash(c, e, D) {
    // 채 가운데에 칼날 빛: 점점 길고 밝게, 베기 순간 가장 밝음
    const bl = c.char.blade || c.char.paddleModel;
    const k = ease(lin(e, 0.3, 1.6));
    blade.visible = !!bl && k > 0.01 && e < D - 0.45;
    if (bl) bl.getWorldPosition(tmpA);
    blade.position.copy(tmpA);
    const cut = e >= D - 0.85;
    blade.scale.set(0.25 + k * 0.35 + (cut ? 0.6 : 0), 0.25 + k * 0.35, 1);
    blade.material.opacity = (0.4 + 0.5 * k) * (0.85 + 0.15 * Math.sin(e * 40));
    if (cut && !c.cutDone) { c.cutDone = true; c.shake = 1.2; }
  }

  function bread(c, e, D, dt, ball) {
    const p = c.from;
    // 토스터가 공 아래에서 솟음 → 공이 슬롯으로 쏙 → 달아오름·김 → '띵!' 노릇한 공이 튀어 오름 → 토스터는 가라앉음
    const up = ease(lin(e, 0.15, 0.6)), down = ease(lin(e, 2.4, 2.9));
    toaster.visible = up > 0.01 && down < 0.99;
    toaster.position.set(p[0], p[1] - 0.35 - 0.25 * (1 - up) - 0.45 * down, p[2]);
    toaster.rotation.y = p[0] >= 0 ? 0.5 : -0.5;
    toaster.scale.setScalar(Math.max(0.001, up * (1 - down)));
    const inK = ease(lin(e, 0.65, 0.95)), pop = e >= 2.15;
    lever.position.y = 0.08 - inK * 0.12 + (pop ? 0.12 : 0);
    dial.rotation.x = -lin(e, 0.95, 2.15) * Math.PI * 2;
    const hot = lin(e, 0.95, 2.1) * (pop ? Math.max(0, 1 - (e - 2.15) * 4) : 1);
    heat.material.opacity = hot * (0.7 + 0.3 * Math.sin(e * 25));
    heat.scale.set(0.5, 0.25 + hot * 0.2, 1);
    if (hot > 0.2 && e - (c.steam || 0) > 0.12) {
      c.steam = e;
      fx.hit((emit) => emit({ tex: 'puff', n: 1, color: '#ffffff', size: 0.05, grow: 2.4, life: 0.8, speed: 0.1, up: 0.5, g: -0.3, alpha: 0.5 }), [p[0], p[1] - 0.15, p[2]], 1);
    }
    // 공 대신 소품 공: 슬롯 속으로 → '띵' 하고 튀어 올라 원래 자리
    toast.visible = true;
    const sink = inK * 0.2;
    const popY = pop ? Math.sin(Math.min(1, (e - 2.15) / 0.5) * Math.PI) * 0.22 * (1 - lin(e, 2.4, 2.65)) : 0;
    toast.position.set(p[0], p[1] - sink + (pop ? sink * ease(lin(e, 2.15, 2.3)) : 0) + popY, p[2]);
    toast.material.color.set(pop ? '#c97a2a' : e > 1.2 ? '#e8b070' : '#ffffff');
    if (pop && !c.popped) {
      c.popped = true; c.shake = 0.6;
      fx.hit((emit) => {
        emit({ tex: 'star4', n: 10, color: ['#fff3b0', '#ffd77a', '#ffffff'], size: 0.05, grow: 0.6, life: 0.5, speed: 2, up: 1.2, g: 3, drag: 2.5, add: true, spin: 6 });
        emit({ tex: 'dot', n: 12, color: ['#d8923a', '#f2c27a', '#8a4b1a'], size: 0.012, life: 0.6, speed: 1.8, up: 1.6, g: 6 });
      }, p, 2);
    }
    if (ball) ball.visible = false;
  }

  return {
    get active() { return !!cur; },
    // kind: 'meteor' | 'slash' | 'bread', t·t0: 친 시각·출발 시각(경기 시계), char: 친 사람 캐릭터, label: '닉네임 · 칭호'
    start(kind, { t, t0, from, side, char, label, now }) {
      if (!CUT_INFO[kind]) return;
      cur = { kind, t, t0, D: t0 - t, from, side, char, shake: 0, broke: false, cutDone: false, popped: false };
      root.visible = true;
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
      hand.visible = rock.visible = core.visible = blade.visible = toaster.visible = toast.visible = false;
      if (c.kind === 'meteor') meteor(c, e, D, dt, ball);
      else if (c.kind === 'slash') slash(c, e, D);
      else bread(c, e, D, dt, ball);
      if (cam) camShot(c, e, D, now);
      drawUI(e, D, c.kind);
    },
    stop() { cur = null; hideAll(); },
    // 공이 꽂힌 자리에 남는 X자 베기 자국 (일격)
    slashMark(p) { for (const m of xMarks) { m.visible = true; m.position.set(p[0], TY + 0.004, p[2]); } xT = 0; },
    tick(dt) {
      if (xT < 0) return;
      xT += dt;
      const k = xT < 0.08 ? xT / 0.08 : Math.max(0, 1 - (xT - 0.6) / 0.5);
      xMat.opacity = k;
      for (const m of xMarks) m.scale.set(0.3 + 0.7 * Math.min(1, xT / 0.08), 1, 1);
      if (xT > 1.1) { xT = -1; for (const m of xMarks) m.visible = false; }
    },
  };
}

let gt = null;
function glowTex() {
  if (gt) return gt;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  gt = new THREE.CanvasTexture(c);
  return gt;
}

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

  // ── ☄️ 운석 (3D 소품: 공을 감싼 바위 · 안쪽 빛 · 조각). 거인의 손은 2D 그림(아래 ART)
  const rockMat = std('#4a3a3a', { emissive: '#ff5a12', emissiveIntensity: 0, roughness: 0.9 });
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

  // ── 🌌 전용 무대 (smash.md 4단계 v2, 12/12): 컷신 동안 탁구장 대신 그림 배경 + 친 사람·공만, 무대 조명.
  // scene.js render가 stage가 있으면 그 프레임만 다른 것을 숨기고 그림(가벼움: 탁구대·관중·배경을 안 그림).
  // 조명은 새로 만들지 않고 원래 하늘빛·해의 색·세기·자리만 그 프레임 동안 바꿈 (조명 수가 바뀌면 모든 재질을 다시 준비해 멈칫함)
  const stageShow = new Set();
  const stageLight = { sky: new THREE.Color(), ground: new THREE.Color(), hi: 1, sun: new THREE.Color(), si: 1, sunPos: new THREE.Vector3(), sunAt: new THREE.Vector3() };
  const topOf = (o) => { while (o && o.parent && o.parent !== scene) o = o.parent; return o; };
  const stageBg = new THREE.Color('#14082a');
  // 배경 그림을 화면에 꽉 차게(잘라서) + 천천히 당기기
  function fitBg(tex, zoom, px = 0, py = 0) {
    const ia = tex.image ? tex.image.width / tex.image.height : 16 / 9, sa = camera.aspect || 16 / 9;
    let rx = 1, ry = 1;
    if (sa > ia) ry = ia / sa; else rx = sa / ia;
    rx /= zoom; ry /= zoom;
    tex.repeat.set(rx, ry);
    tex.offset.set((1 - rx) / 2 + px * (1 - rx) / 2, (1 - ry) / 2 + py * (1 - ry) / 2);
  }

  // 그림 파일 (public/smash/, AI 일러스트 — 사용자 제공 12/12). 경기 시작 때 preload(kind)로 미리 받음
  const ART = { meteor: { bg: 'smash/meteor-bg.webp', art: 'smash/meteor-hand.webp' } };
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const art = {};
  function preload(kind) {
    const a = ART[kind];
    if (!a || art[kind] || typeof document === 'undefined') return;
    const L = (art[kind] = { tex: null, img: null });
    new THREE.TextureLoader().load(base + a.bg, (t) => { t.colorSpace = THREE.SRGBColorSpace; L.tex = t; api.onTex?.(t); });
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { L.img = im; im.decode?.().catch(() => {}); };
    im.src = base + a.art;
  }

  // ── 화면 위 2D: 필살기 띠 · 베기 줄 · 번쩍 · 결정적 한 장면(그림) ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:Jua,sans-serif;';
    ui.innerHTML = `
      <div class="art" style="position:absolute;inset:0;display:none;overflow:hidden">
        <div class="abg" style="position:absolute;inset:0;background:radial-gradient(ellipse at 58% 48%, rgba(150,60,255,.28), rgba(10,3,26,.78) 72%)"></div>
        <div class="alines" style="position:absolute;inset:-25%;background:repeating-conic-gradient(from 0deg at 58% 48%, rgba(255,255,255,0) 0deg 3.2deg, rgba(214,170,255,.5) 3.5deg 3.9deg, rgba(255,255,255,0) 4.2deg 8deg);-webkit-mask-image:radial-gradient(circle at 58% 48%, transparent 30%, #000 70%);mask-image:radial-gradient(circle at 58% 48%, transparent 30%, #000 70%)"></div>
        <div class="hw" style="position:absolute;left:58%;top:50%;height:min(112vh,150vw);aspect-ratio:3/4;transform-origin:50% 62%;will-change:transform,filter">
          <img class="pic" alt="" style="position:absolute;inset:0;width:100%;height:100%;display:block">
          <div class="heat" style="position:absolute;left:52%;top:70%;width:80%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle, rgba(255,240,200,.95), rgba(255,140,40,.65) 28%, rgba(255,80,20,0) 66%);mix-blend-mode:screen;opacity:0"></div>
          <div class="gem" style="position:absolute;left:46%;top:27%;width:46%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle, rgba(255,255,255,1), rgba(222,150,255,.75) 20%, rgba(150,60,255,0) 62%);mix-blend-mode:screen;opacity:0"></div>
          <div class="shards"></div>
        </div>
      </div>
      <div class="bars" style="position:absolute;inset:0;"><div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#0b0b12;transform-origin:top"></div><div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#0b0b12;transform-origin:bottom"></div></div>
      <div class="band" style="position:absolute;left:-20%;right:-20%;top:58%;height:21vh;transform:rotate(-8deg);display:flex;align-items:center;justify-content:center;flex-direction:column;box-shadow:0 0 40px rgba(0,0,0,.35)">
        <div class="nm" style="font-size:min(7.2vh,10vw);color:#fff;letter-spacing:.06em;text-shadow:0 4px 0 rgba(0,0,0,.35),0 0 24px rgba(255,255,255,.6);white-space:nowrap"></div>
        <div class="who" style="font-size:min(2.8vh,4.2vw);color:rgba(255,255,255,.92);margin-top:.6vh;white-space:nowrap"></div>
      </div>
      <div class="lines" style="position:absolute;inset:-10%;opacity:0;background:repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0) 0deg 3.4deg, rgba(220,240,255,.55) 3.6deg 4deg, rgba(255,255,255,0) 4.2deg 7deg);-webkit-mask-image:radial-gradient(circle at 50% 50%, transparent 28%, #000 62%);mask-image:radial-gradient(circle at 50% 50%, transparent 28%, #000 62%)"></div>
      <div class="cut" style="position:absolute;left:-10%;right:-10%;top:47%;height:1.1vh;background:linear-gradient(90deg,transparent,#fff 15%,#fff 85%,transparent);box-shadow:0 0 30px #bfe6ff,0 0 80px #7fc4ff;transform:rotate(-24deg) scaleX(0);"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children; ui.band = ui.querySelector('.band'); ui.nm = ui.querySelector('.nm'); ui.who = ui.querySelector('.who');
    ui.cut = ui.querySelector('.cut'); ui.lines = ui.querySelector('.lines'); ui.flash = ui.querySelector('.flash');
    ui.art = ui.querySelector('.art'); ui.abg = ui.querySelector('.abg'); ui.alines = ui.querySelector('.alines');
    ui.hw = ui.querySelector('.hw'); ui.pic = ui.querySelector('.pic'); ui.heat = ui.querySelector('.heat'); ui.gem = ui.querySelector('.gem');
    ui.sh = [];
    const shBox = ui.querySelector('.shards');
    for (let i = 0; i < 16; i++) {
      const d = document.createElement('div');
      const w = 2 + Math.random() * 3.5;
      d.style.cssText = `position:absolute;left:50%;top:68%;width:${w}%;aspect-ratio:1;background:${i % 3 ? '#4a3a34' : '#7a4a2a'};box-shadow:0 0 1.2vh rgba(255,140,40,.9);clip-path:polygon(${[0, 1, 2, 3, 4].map((k) => { const an = k / 5 * Math.PI * 2 + Math.random() * 0.6, r = 35 + Math.random() * 15; return `${50 + Math.cos(an) * r}% ${50 + Math.sin(an) * r}%`; }).join(',')});opacity:0`;
      shBox.appendChild(d);
      ui.sh.push({ d, a: Math.random() * Math.PI * 2, v: 60 + Math.random() * 110, r: (Math.random() - 0.5) * 900 });
    }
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
    const b0 = kind === 'slash' ? 0.5 : kind === 'meteor' ? 0.4 : 0.45, b1 = kind === 'meteor' ? 1.22 : b0 + 1.15;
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
    } else if (kind === 'meteor') {
      o.cut.style.opacity = '0';
      o.lines.style.opacity = '0';
      drawMeteorArt(o, e, D);
    } else {
      o.cut.style.opacity = '0';
      o.lines.style.opacity = '0';
      const f0 = 2.15; // 토스터 '띵'
      o.flash.style.opacity = e >= f0 ? (0.55 * (1 - lin(e, f0, f0 + 0.2))).toFixed(2) : '0';
      o.flash.style.background = '#fff3d0';
    }
    if (kind !== 'meteor' && o.art.style.display !== 'none') o.art.style.display = 'none';
  }
  function hideUI() { if (ui) { ui.style.display = 'none'; ui.art.style.display = 'none'; } }

  // ☄️ 운석 시간표 (D = 3.4초, 공 출발 = D). 0.15 '컷!' → 무대 A(친 사람·운석) → 1.25 그림(거인의 손) → 1.85 깨짐(임팩트 프레임)
  //   → 2.05 젖혀 던짐 → 2.3 무대 B(불덩이) → D-0.62 탁구대로 돌아옴(번쩍) → D-0.3 카메라 원래 자리
  const MT = { cut: 0.15, art: 1.25, brk: 1.85, thr: 2.05, back: 2.3 };
  // 번쩍: at에 가장 밝고(앞에서 up초 동안 밝아짐) down초 동안 사라짐
  const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));
  function drawMeteorArt(o, e, D) {
    const ret = D - 0.62;
    o.flash.style.background = e > MT.brk - 0.01 && e < MT.brk + 0.4 ? '#ffe3b0' : '#f2e4ff';
    o.flash.style.opacity = Math.max(spike(e, MT.cut, 0.08, 0.2, 0.95), spike(e, MT.art, 0.05, 0.14, 0.7), spike(e, MT.brk + 0.1, 0.01, 0.15, 0.3), spike(e, MT.back, 0.06, 0.2, 0.85), spike(e, ret, 0.06, 0.22, 0.8)).toFixed(2);
    const L = art.meteor;
    const on = e >= MT.art && e < MT.back && L?.img;
    o.art.style.display = on ? 'block' : 'none';
    if (!on) return;
    if (o.pic.src !== L.img.src) o.pic.src = L.img.src;
    // 들어옴: 오른쪽 위에서 쾅 내려와 박힘 → 흔들림
    const inK = ease(lin(e, MT.art, MT.art + 0.16));
    let x = (1 - inK) * 30, y = (1 - inK) * -45, r = (1 - inK) * 16, s = 1.3 - 0.3 * inK;
    // 모으는 동안 천천히 다가옴(살짝 커짐)
    s *= 1 + 0.05 * lin(e, MT.art + 0.16, MT.brk);
    // 깨짐: 펀치
    if (e >= MT.brk) s *= 1 + 0.07 * (1 - lin(e, MT.brk, MT.brk + 0.18));
    // 젖혔다 던짐: 뒤로 살짝 → 화면 앞으로 크게 다가오며 흐려짐
    const wind = ease(lin(e, MT.thr, MT.thr + 0.12)), thr = ease(lin(e, MT.thr + 0.12, MT.back));
    r += -9 * wind + 14 * thr; x += 6 * wind - 26 * thr; y += -4 * wind + 10 * thr; s *= 1 + 0.08 * wind + 0.9 * thr;
    // 흔들림 (내려 박힘 · 깨짐)
    const sh = 1.6 * (1 - lin(e, MT.art + 0.16, MT.art + 0.45)) * (e > MT.art + 0.16 ? 1 : 0) + 2.4 * (e >= MT.brk ? 1 - lin(e, MT.brk, MT.brk + 0.35) : 0) + 0.35 * lin(e, MT.art + 0.4, MT.brk);
    x += (Math.random() - 0.5) * sh; y += (Math.random() - 0.5) * sh;
    o.hw.style.transform = `translate(calc(-50% + ${x.toFixed(2)}vw), calc(-50% + ${y.toFixed(2)}vh)) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    // 임팩트 프레임 (깨지는 순간 두 장): 검은 바탕에 하얀 손 → 하얀 바탕에 검은 손
    const imp = e >= MT.brk && e < MT.brk + 0.1 ? (e < MT.brk + 0.05 ? 1 : 2) : 0;
    o.hw.style.filter = imp === 1 ? 'grayscale(1) invert(1) contrast(4)' : imp === 2 ? 'grayscale(1) contrast(6) brightness(.55)' : thr > 0.05 ? `blur(${(thr * 6).toFixed(1)}px)` : '';
    o.abg.style.background = imp === 1 ? '#05010c' : imp === 2 ? '#fff' : '';
    o.alines.style.opacity = imp ? '0' : (0.35 + 0.65 * lin(e, MT.art + 0.3, MT.brk) + (e >= MT.brk ? 0.4 : 0)).toFixed(2);
    o.alines.style.transform = `rotate(${((e * 40) % 8).toFixed(2)}deg)`;
    o.art.style.opacity = (1 - lin(e, MT.back - 0.08, MT.back)).toFixed(2);
    // 손등의 힘의 돌: 점점 세게 맥박 → 깨지는 순간 가장 밝음
    const pulse = 0.5 + 0.5 * Math.sin(e * 34);
    const g = lin(e, MT.art + 0.15, MT.brk);
    o.gem.style.opacity = imp ? '0' : (g * (0.55 + 0.45 * pulse) * (e >= MT.brk ? 1 - lin(e, MT.brk + 0.1, MT.thr + 0.2) * 0.6 : 1)).toFixed(2);
    o.gem.style.transform = `translate(-50%,-50%) scale(${(0.6 + g * 0.6 + (e >= MT.brk ? 0.5 : 0)).toFixed(2)})`;
    // 쥔 운석 속 불빛: 달아오르다 깨지면 크게
    const ht = lin(e, MT.art + 0.3, MT.brk) * 0.55 + (e >= MT.brk ? 0.25 + 0.3 * (1 - lin(e, MT.brk + 0.1, MT.brk + 0.35)) : 0);
    o.heat.style.opacity = imp ? '0' : (ht * (0.85 + 0.15 * pulse)).toFixed(2);
    o.heat.style.transform = `translate(-50%,-50%) scale(${(0.7 + ht * 0.5).toFixed(2)})`;
    // 바위 조각: 깨지는 순간 튐
    const k = e - MT.brk;
    for (const p of o.sh) {
      if (k < 0 || imp) { p.d.style.opacity = '0'; continue; }
      const dx = Math.cos(p.a) * p.v * k, dy = Math.sin(p.a) * p.v * k + 160 * k * k;
      p.d.style.opacity = (1 - lin(k, 0.25, 0.45)).toFixed(2);
      p.d.style.transform = `translate(${dx.toFixed(1)}%, ${dy.toFixed(1)}%) rotate(${(p.r * k).toFixed(0)}deg)`;
    }
  }

  function hideAll() {
    root.visible = false;
    rock.visible = core.visible = blade.visible = toaster.visible = toast.visible = false;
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
    if (c.kind === 'meteor') return camMeteor(c, e, D, f, sx, p);
    if (c.kind === 'slash') {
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

  function setCam(pos, look, fov, k) {
    if (k <= 0) return;
    if (camera.aspect < 1) fov = Math.min(80, fov * (1 + 0.6 * (1 - camera.aspect))); // 세로 화면(휴대폰)은 넓게
    camera.getWorldDirection(tmpC);
    camLook.copy(camera.position).addScaledVector(tmpC, 2);
    camera.position.lerp(pos, k);
    camLook.lerp(look, k);
    camera.lookAt(camLook);
    const tf = camera.fov + (fov - camera.fov) * k;
    if (Math.abs(camera.fov - tf) > 0.01) { camera.fov = tf; camera.updateProjectionMatrix(); }
  }
  // ☄️ 운석 카메라: 무대 A(앞 아래에서 친 사람과 운석을 올려다보며 다가감) · 무대 B(옆에서 불덩이) · 돌아와서 공 가까이 → 원래 자리
  function camMeteor(c, e, D, f, sx, p) {
    const ch = c.char.group.position;
    const ret = D - 0.62;
    if (e < MT.cut) { // '컷!' 직전: 공 쪽으로 확 당김
      setCam(tmpA.set(p[0] + sx * 0.5, p[1] + 0.25, p[2] + f * 0.7), tmpB.set(p[0], p[1], p[2]), 40, ease(e / MT.cut) * 0.6);
      return;
    }
    if (e < MT.back) { // 무대 A (그림 동안에도 그대로 — 배경만 보임)
      const k = ease(lin(e, MT.cut, MT.art));
      const lx = ch.x * 0.45 + p[0] * 0.55, ly = 0.92 * 0.45 + p[1] * 0.55 + 0.12, lz = ch.z * 0.45 + p[2] * 0.55;
      const d = 1.7 - 0.45 * k;
      const orb = 1.5 - 0.35 * k; // 옆으로 비켜서 공 빛이 얼굴을 가리지 않게
      tmpA.set(lx + sx * orb, ly - 0.42 + 0.1 * k, lz + f * d);
      setCam(tmpA, tmpB.set(lx, ly + 0.02, lz), 44 - 6 * k, 1);
    } else if (e < ret) { // 무대 B: 옆에서 불덩이와 친 사람
      const k = ease(lin(e, MT.back, ret));
      tmpA.set(p[0] + sx * (1.05 - 0.2 * k), p[1] + 0.08, p[2] + f * (0.75 - 0.25 * k));
      setCam(tmpA, tmpB.set(p[0] * 0.6 + ch.x * 0.4, p[1] * 0.7 + 0.9 * 0.3, p[2] * 0.6 + ch.z * 0.4), 50, 1);
    } else { // 탁구대로 돌아옴: 공 가까이에서 원래 카메라로
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tmpA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tmpB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * c.shake * 0.05; camera.position.y += (Math.random() - 0.5) * c.shake * 0.05; camera.lookAt(camLook); }
    c.shake *= 0.85;
  }

  // ── 장면별 움직임 ──
  function meteor(c, e, D, dt, ball) {
    const { f } = basis(c);
    const p = c.from;
    const ret = D - 0.62;
    // 무대: '컷!'부터 돌아올 때까지. 그림(거인의 손) 동안엔 배경만
    const L = art.meteor;
    if (e >= MT.cut && e < ret && c.cam) {
      stageShow.clear();
      const artOn = e >= MT.art && e < MT.back && L?.img;
      if (!artOn) { stageShow.add(topOf(c.char.group)); stageShow.add(topOf(ball)); stageShow.add(root); }
      let bg = stageBg;
      if (L?.tex) { fitBg(L.tex, 1.06 + 0.1 * lin(e, MT.cut, ret), 0.15 * Math.sin(e * 0.7), 0); bg = L.tex; }
      // 무대 조명: 하늘빛 보라 · 땅빛(아래에서) 운석 불빛 · 해 = 뒤 위에서 보라 테두리 빛
      const ch = c.char.group.position;
      const hot = e >= MT.back ? 1 : lin(e, MT.cut, MT.art) * 0.6;
      stageLight.sky.set('#a58cff'); stageLight.ground.set(e >= MT.back ? '#ff9a3c' : '#c070ff');
      stageLight.hi = 1.5 + 0.8 * hot;
      stageLight.sun.set('#d9a2ff'); stageLight.si = 2.6;
      stageLight.sunPos.set(ch.x + 0.8, 3, ch.z - f * 3); stageLight.sunAt.set(ch.x, 0.8, ch.z);
      c.stage = { bg, show: stageShow, light: stageLight };
    } else c.stage = null;
    // 운석 겉면: 공을 감싸고 달아오름 → (그림에서 깨짐) → 무대 B에선 조각이 튀고 불덩이 공
    const broke = e >= MT.back;
    const glow = lin(e, 0.4, MT.art);
    const pulse = 0.5 + 0.5 * Math.sin(e * 30);
    rock.visible = !broke && e > 0.1 && e < MT.cut; // 무대에선 바위 대신 빛만 (바위 모습은 그림이 맡음)
    rock.position.set(p[0], p[1], p[2]);
    rock.scale.setScalar(ease(lin(e, 0.1, 0.5)) * 1.15 * (1 + 0.05 * Math.sin(e * 50) * glow));
    rock.rotation.y += dt * 0.8;
    rockMat.emissiveIntensity = 0.05 + glow * (0.3 + 0.35 * pulse);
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
    // 안쪽 빛: 보라로 달아오르다 깨진 뒤 주황 불덩이
    core.visible = e > 0.3;
    core.position.set(p[0], p[1], p[2]);
    core.scale.setScalar((broke ? 0.42 * (1 - 0.4 * lin(e, ret, D)) : 0.14 + 0.22 * glow) * (1 + 0.15 * pulse));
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

  const api = {
    get active() { return !!cur; },
    // 🌌 전용 무대 (있으면 scene.js render가 이것만 그림) { bg: 배경 텍스처|색, show: 보일 scene 바로 아래 물체들 }
    get stage() { return cur?.stage || null; },
    preload, // 경기 시작 때 장착한 전설 연출의 그림을 미리 받음 (game.js)
    // kind: 'meteor' | 'slash' | 'bread', t·t0: 친 시각·출발 시각(경기 시계), char: 친 사람 캐릭터, label: '닉네임 · 칭호'
    start(kind, { t, t0, from, side, char, label, now }) {
      if (!CUT_INFO[kind]) return;
      preload(kind);
      cur = { kind, t, t0, D: t0 - t, from, side, char, shake: 0, broke: false, cutDone: false, popped: false, stage: null, cam: true };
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
      c.cam = cam; // 관전 '자유 시점'이면 카메라·무대를 안 건드림
      rock.visible = core.visible = blade.visible = toaster.visible = toast.visible = false;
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
  return api;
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

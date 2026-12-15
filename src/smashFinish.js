// 💫 전설 스매시 '마무리 장면' (smash-legend.md 2·5장 ③): 전설 스매시를 받는 사람이 못 받으면(놓침 = 'miss')
// 점수가 난 뒤 다음 서브까지 남는 시간(혼자 하기 약 1.9초 · 경기 약 2.3초) 안에서 그 사람에게 짧은 장면. 보기만 다름(시간·판정 그대로).
//   winter ❄️ 영원한 겨울 — 발밑부터 얼음 덩어리가 솟아 꽁꽁 갇힘 → 부르르 → 쩍쩍 금 → 와장창 깨지고 덜덜 떪
//   samurai ⚔️ 무사 일섬 — 가만히 '…' → 몸 위로 베기 선 3개가 늦게 번쩍 → 모자가 스르륵 떨어짐 → 털썩 주저앉음
// 🖥️ 노트북 대비: 소품은 처음에 한 번만 만들고 보였다 숨겼다만 함 (얼음 덩어리 1 + 금 1 + 조각 10 + 바닥 서리 1)
import * as THREE from 'three';
import { canvasTex } from './util.js';

export const FINISH = { winter: 1.9, samurai: 1.9, western: 1.9, bakery: 1.9 }; // 연출 id → 길이(초). 다음 서브 전에 끝나게 1.9초 이하

const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const rnd = (a, b) => a + Math.random() * (b - a);
// ❄️ 시간표: 0~0.28 얼어붙음 → 0.9 부르르 → 1.15 금 → 1.38 와장창 → 덜덜
const FT = { freeze: 0.28, shiver: 0.9, crack: 1.15, smash: 1.38 };
const BW = 0.74, BH = 1.62; // 얼음 덩어리 크기 (캐릭터: 머리 꼭대기 약 1.33m)

// ⚔️ 무사 일섬 시간표: 0~0.5 가만히 '…'(잎만 날림) → 0.5·0.58·0.66 몸 위로 베기 선 3개가 늦게 번쩍 → 0.8 모자(머리 꾸밈)가 스르륵 미끄러져 떨어짐 → 1.0 털썩 주저앉음
const SAM = { still: 0.5, slash: [0.5, 0.58, 0.66], hat: 0.8, sit: 1.0 };
// 🤠 황야의 한 발 시간표: 0.05 총알 구멍 '탕!' + 연기 → 0.25~0.85 빙글 한 바퀴 → 0.85 털썩 → 0.65~1.9 회전초 데굴데굴
const WST = { hit: 0.05, spin0: 0.25, sit: 0.85, tumble0: 0.6 };
// 🥖 갓 구운 스매시 시간표: 0.06 밀가루 와르르 → 0.55 하얗게 뒤집어씀 → 0.78~1.12 고개 젖히며 '흐읍...' → 1.12 '에취!!' 밀가루 펑!
const BAK = { pour: 0.06, covered: 0.52, inhale: 0.76, sneeze: 1.12 };
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createSmashFinish(scene, camera, fx, sfx) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tD = new THREE.Vector3();
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noFocus = true;
  scene.add(root);

  // 다각 수정 빙하 기둥: 7각 깎인 수정 기둥 + 발밑 서브 수정 4개 + 빛나는 모서리
  const geo = new THREE.CylinderGeometry(BW * 0.44, BW * 0.62, BH, 7, 3);
  {
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.045;
      v.x += Math.sin(v.y * 8 + v.z * 5) * k;
      v.z += Math.sin(v.y * 6 + v.x * 7) * k;
      if (v.y > BH * 0.4) { v.x *= 0.82; v.z *= 0.82; }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
  }
  geo.translate(0, BH / 2, 0); // 바닥에서 위로 자람
  const iceMat = new THREE.MeshStandardMaterial({ color: '#c4f0ff', emissive: '#22a6e8', emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.58, depthWrite: false });
  const block = new THREE.Mesh(geo, iceMat);
  block.renderOrder = 6;
  root.add(block);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 18), new THREE.LineBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.82 }));
  block.add(edges);
  // 발밑 서브 수정 4개 (바깥으로 비스듬히 솟아오름)
  const subGeo = new THREE.ConeGeometry(0.16, 0.72, 5);
  subGeo.translate(0, 0.36, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const sub = new THREE.Mesh(subGeo, iceMat);
    sub.position.set(Math.cos(a) * BW * 0.48, 0, Math.sin(a) * BW * 0.48);
    sub.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
    sub.renderOrder = 6;
    block.add(sub);
  }
  // 금: 수정 기둥보다 살짝 큰 껍질에 선명한 빙결 금
  const crackTex = canvasTex(256, 512, (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,0.98)'; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      let x = rnd(w * 0.2, w * 0.8), y = rnd(h * 0.15, h * 0.85);
      g.lineWidth = rnd(3, 6.5); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += rnd(-45, 45); y += rnd(-58, 58); g.lineTo(x, y); }
      g.stroke();
    }
  });
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const crack = new THREE.Mesh(new THREE.CylinderGeometry(BW * 0.47, BW * 0.65, BH * 1.01, 7, 1).translate(0, BH / 2, 0), crackMat);
  crack.renderOrder = 7;
  block.add(crack);
  // 바닥 6각 얼음 마법진 서리
  const frostTex = canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(235,252,255,0.95)'); gr.addColorStop(0.55, 'rgba(110,220,255,0.55)'); gr.addColorStop(1, 'rgba(60,180,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3;
    g.beginPath(); g.arc(m, m, m * 0.78, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath(); g.moveTo(m, m); g.lineTo(m + Math.cos(a) * m * 0.78, m + Math.sin(a) * m * 0.78); g.stroke();
    }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);
  // 수정 파편 14개
  const shardGeo = new THREE.OctahedronGeometry(0.075, 0);
  shardGeo.scale(0.8, 1.8, 0.8);
  const shards = [];
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(shardGeo, iceMat); m.visible = false; root.add(m); shards.push({ m, v: new THREE.Vector3(), r: new THREE.Vector3() }); }

  // ⚔️ 소품: 몸을 가르는 붓터치 검기 3개 · '…' 말풍선 · 붉은 잎은 공용 fx
  const samRoot = new THREE.Group();
  samRoot.visible = false;
  root.add(samRoot);
  const samSlashTex = canvasTex(512, 128, (g, w, h) => {
    const cy = h * 0.5;
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,30,45,0)'); gr.addColorStop(0.2, 'rgba(255,35,50,0.9)'); gr.addColorStop(0.5, 'rgba(255,170,150,1)'); gr.addColorStop(0.8, 'rgba(255,35,50,0.9)'); gr.addColorStop(1, 'rgba(255,30,45,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(8, cy + 16); g.quadraticCurveTo(w * 0.5, cy - 38, w - 8, cy + 12); g.quadraticCurveTo(w * 0.5, cy - 6, 8, cy + 16); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(34, cy + 8); g.quadraticCurveTo(w * 0.5, cy - 26, w - 34, cy + 6); g.quadraticCurveTo(w * 0.5, cy - 12, 34, cy + 8); g.fill();
  });
  const cutMat = new THREE.MeshBasicMaterial({ map: samSlashTex, color: '#ffffff', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cutGeo = new THREE.PlaneGeometry(1.85, 0.34);
  const cuts = [0.58, -0.54, 0.06].map((r, i) => { const m = new THREE.Mesh(cutGeo, cutMat.clone()); m.rotation.z = r; m.position.y = 0.55 + i * 0.24; m.renderOrder = 12; samRoot.add(m); return m; });
  const dotsTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.strokeStyle = '#2a1a1e'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(10, 14, w - 20, h - 40, 40); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(w * 0.42, h - 28); g.lineTo(w * 0.36, h - 6); g.lineTo(w * 0.52, h - 28); g.fill();
    g.fillStyle = '#2a1a1e'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w * 0.32 + i * w * 0.18, h * 0.4, 11, 0, Math.PI * 2); g.fill(); }
  });
  const dots = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotsTex, transparent: true, depthWrite: false, depthTest: false }));
  dots.renderOrder = 13;
  samRoot.add(dots);

  // 내가 갇혔을 때: 화면이 얼어붙음(서리) → 금 → 깨짐
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-finish';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;display:none;';
    const lines = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3; let x = 50, y = 50, d = `M50 50`;
      for (let k = 0; k < 6; k++) { x += Math.cos(a + (k % 2 ? 0.4 : -0.4)) * 9; y += Math.sin(a + (k % 2 ? 0.4 : -0.4)) * 9; d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; }
      return `<path d="${d}"/>`;
    }).join('');
    ui.innerHTML = `
      <div class="fr" style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%, rgba(220,242,255,.18) 30%, rgba(200,235,255,.55) 70%, rgba(240,250,255,.92) 100%)"></div>
      <svg class="cr" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;fill:none;stroke:#fff;stroke-width:.5;stroke-linecap:round;filter:drop-shadow(0 0 .6px #7fc4ff)">${lines}</svg>`;
    document.body.appendChild(ui);
    ui.fr = ui.querySelector('.fr'); ui.cr = ui.querySelector('.cr');
    // ⚔️ 내가 베였을 때: 화면을 가르는 붓터치 검기 3개 + 붉은 테두리
    const sam = document.createElement('div');
    sam.style.cssText = 'position:absolute;inset:0;display:none;';
    const sPaths = ['M -6 24 Q 48 42 106 76 Q 48 49 -6 27 Z', 'M -6 82 Q 52 54 106 20 Q 52 62 -6 85 Z', 'M 14 -6 Q 54 48 84 106 Q 46 52 11 -6 Z'];
    sam.innerHTML = `<div class="rv" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(190,12,32,.82);opacity:0"></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">${sPaths.map((d) => `<g class="slg" style="opacity:0"><path d="${d}" fill="#ff1e32" style="filter:drop-shadow(0 0 1.4px #ff1e32)"/><path d="${d}" fill="#ffffff" transform="scale(0.96 0.96) translate(2 2)"/></g>`).join('')}</svg>`;
    ui.appendChild(sam);
    ui.sam = sam; ui.rv = sam.querySelector('.rv'); ui.sl = [...sam.querySelectorAll('.slg')];
    // 🤠 내가 총알을 맞았을 때: 화면에 유리창 총알 구멍 + 방사형 금 + 황금 비네트
    const west = document.createElement('div');
    west.style.cssText = 'position:absolute;inset:0;display:none;';
    const hole = (cx, cy) => `<g class="bh" style="opacity:0">
      <circle cx="${cx}" cy="${cy}" r="2.2" fill="#0d0705" stroke="#ffd880" stroke-width=".45"/>
      <g stroke="rgba(255,248,235,.92)" stroke-width=".4" stroke-linecap="round" fill="none" style="filter:drop-shadow(0 0 .8px rgba(0,0,0,.7))">
        <path d="M ${cx} ${cy} L ${cx - 12} ${cy - 9} L ${cx - 20} ${cy - 12}"/>
        <path d="M ${cx} ${cy} L ${cx + 14} ${cy - 7} L ${cx + 24} ${cy - 14}"/>
        <path d="M ${cx} ${cy} L ${cx + 11} ${cy + 13} L ${cx + 18} ${cy + 22}"/>
        <path d="M ${cx} ${cy} L ${cx - 10} ${cy + 11} L ${cx - 19} ${cy + 17}"/>
        <path d="M ${cx} ${cy} L ${cx + 2} ${cy - 16}"/>
        <path d="M ${cx} ${cy} L ${cx - 3} ${cy + 15}"/>
      </g></g>`;
    west.innerHTML = `<div class="wv" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(175,85,15,.72);opacity:0"></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">${hole(48, 46)}${hole(58, 56)}</svg>`;
    ui.appendChild(west);
    ui.west = west; ui.wv = west.querySelector('.wv'); ui.bh = [...west.querySelectorAll('.bh')];
    // 🥖 내가 밀가루를 뒤집어썼을 때: 화면 가장자리에 하얀 밀가루가 퍽! 묻고 '에취!!' 순간 후— 날아감
    const bak = document.createElement('div');
    bak.style.cssText = 'position:absolute;inset:0;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    bak.innerHTML = `
      <div class="bf" style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%, rgba(255,252,244,.16) 24%, rgba(255,250,238,.68) 66%, rgba(255,253,246,.96) 100%);opacity:0"></div>
      <div class="bsn" style="position:absolute;left:50%;top:36%;transform:translate(-50%,-50%) scale(0.5);opacity:0;padding:1.2vh 3.4vh;border-radius:999px;background:#fffdf7;border:.5vh solid #6b3d20;color:#5c2e12;font-size:min(6vh,8.5vw);box-shadow:0 8px 26px rgba(60,30,10,.38);white-space:nowrap">🤧 에취!!</div>`;
    ui.appendChild(bak);
    ui.bak = bak; ui.bf = bak.querySelector('.bf'); ui.bsn = bak.querySelector('.bsn');
    return ui;
  }

  // 🤠 소품: 몸 위 총알 구멍 + 데굴데굴 3D 회전초
  const westRoot = new THREE.Group();
  westRoot.visible = false;
  root.add(westRoot);
  const bhTex = canvasTex(128, 128, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 6, m, m, m * 0.85);
    gr.addColorStop(0, 'rgba(12,6,4,0.98)'); gr.addColorStop(0.45, 'rgba(40,18,8,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = '#0a0503'; g.beginPath(); g.arc(m, m, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffd27a'; g.lineWidth = 4; g.stroke();
  });
  const bhMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: bhTex, transparent: true, depthWrite: false, depthTest: false }));
  bhMark.renderOrder = 13;
  westRoot.add(bhMark);
  const tumble = new THREE.Group();
  tumble.add(
    new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshStandardMaterial({ color: '#8f6236', wireframe: true })),
    new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: '#a87846', roughness: 0.95, flatShading: true })),
  );
  westRoot.add(tumble);

  // 🥖 소품: 하얀 밀가루 바닥 웅덩이 · 몸 위 밀가루 코팅 · '에취!!' 말풍선
  const bakRoot = new THREE.Group();
  bakRoot.visible = false;
  root.add(bakRoot);
  const flourFloorTex = canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 8, m, m, m);
    gr.addColorStop(0, 'rgba(255,253,246,0.95)'); gr.addColorStop(0.6, 'rgba(255,250,238,0.68)'); gr.addColorStop(1, 'rgba(255,250,238,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const flourFloor = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), new THREE.MeshBasicMaterial({ map: flourFloorTex, transparent: true, depthWrite: false }));
  flourFloor.rotation.x = -Math.PI / 2;
  flourFloor.position.y = 0.005;
  bakRoot.add(flourFloor);
  const flourCoatMat = new THREE.MeshStandardMaterial({ color: '#fffdf7', roughness: 0.98, transparent: true, opacity: 0.72, depthWrite: false });
  const flourCoat = new THREE.Group();
  const fcBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), flourCoatMat);
  fcBody.scale.set(1, 1.4, 0.95); fcBody.position.y = 0.65;
  const fcHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), flourCoatMat);
  fcHead.position.y = 1.18;
  flourCoat.add(fcBody, fcHead);
  bakRoot.add(flourCoat);
  const sneezeTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#fffdf7'; g.strokeStyle = '#6b3d20'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(12, 14, w - 24, h - 42, 34); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(w * 0.44, h - 30); g.lineTo(w * 0.38, h - 6); g.lineTo(w * 0.54, h - 30); g.fill();
    g.font = '900 46px "Black Han Sans", Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#5c2e12'; g.fillText('에취!!', w / 2, h * 0.42);
  });
  const sneezeSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: sneezeTex, transparent: true, depthWrite: false, depthTest: false }));
  sneezeSign.renderOrder = 13;
  bakRoot.add(sneezeSign);

  let cur = null;
  function hide() {
    root.visible = false;
    for (const s of shards) s.m.visible = false;
    if (ui) ui.style.display = 'none';
    const c = cur;
    if (c?.hat) { c.hat.o.position.copy(c.hat.p); c.hat.o.rotation.copy(c.hat.r); c.hat = null; } // 떨어진 모자 제자리로
    if (c?.char) { c.char.body.rotation.x = 0; c.char.body.rotation.y = 0; }
  }
  // 카메라: 남이 당하면 그 사람 쪽으로 살짝 당김 (점수가 난 뒤라 경기에 영향 없음, 끝나기 전에 원래대로)
  function pullCam(c, e, p) {
    const k = ease(lin(e, 0, 0.3)) * (1 - ease(lin(e, c.D - 0.5, c.D - 0.1)));
    if (k <= 0) return;
    tB.set(p.x, 0.85, p.z);
    camera.getWorldDirection(tD);
    tA.copy(camera.position).addScaledVector(tD, camera.position.distanceTo(tB)); // 지금 보는 곳
    camera.position.lerp(tB, 0.4 * k);
    camera.lookAt(tA.lerp(tB, k));
    camera.fov -= 6 * k; camera.updateProjectionMatrix(); // scene.js가 매 프레임 화각을 다시 정함
  }
  // ⚔️ 무사 일섬 마무리
  function samurai(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    samRoot.position.set(p.x, 0, p.z);
    samRoot.quaternion.copy(camera.quaternion); // 베기 선은 늘 화면을 보게
    if (cam && !c.me) pullCam(c, e, p);
    // '…': 가만히 있는 동안 머리 위에
    dots.visible = !c.me && e < SAM.still + 0.1;
    dots.position.set(0, 1.62, 0);
    dots.scale.set(0.34, 0.17, 1);
    dots.material.opacity = Math.min(lin(e, 0.05, 0.15), 1 - lin(e, SAM.still - 0.05, SAM.still + 0.1));
    // 늦게 번쩍하는 베기 선 3개 (그어짐 → 사라짐)
    cuts.forEach((m, i) => {
      const s0 = SAM.slash[i];
      m.visible = !c.me && e >= s0 && e < s0 + 0.45;
      m.scale.x = Math.max(0.001, lin(e, s0, s0 + 0.05));
      m.material.opacity = 1 - lin(e, s0 + 0.12, s0 + 0.45);
      m.material.color.set(e < s0 + 0.08 ? '#ffffff' : '#ff5a5a');
    });
    while (c.cut < 3 && e >= SAM.slash[c.cut]) {
      c.cut++;
      fx.hit((emit) => {
        emit({ tex: 'star4', n: 4, color: ['#ffffff', '#ffd0c8'], size: 0.05, grow: 0.4, life: 0.3, speed: 1.8, up: 0.3, drag: 3, add: true, spin: 9 });
        emit({ tex: 'dot', n: 8, color: ['#ff4a3a', '#ff8a6a', '#ffd0c8'], size: 0.018, life: 0.9, speed: 1.2, up: 0.8, g: 1.2, drag: 1.4, add: true });
      }, [p.x, 0.6 + c.cut * 0.2, p.z], 2);
    }
    // 모자가 스르륵 미끄러져 떨어짐 (모자가 없으면 건너뜀)
    if (c.hat) {
      const k = lin(e, SAM.hat, SAM.hat + 0.5), o = c.hat.o;
      o.position.set(c.hat.p.x + 0.12 * k + 0.04 * Math.sin(e * 3), c.hat.p.y - 1.05 * k * k, c.hat.p.z);
      o.rotation.set(c.hat.r.x, c.hat.r.y, c.hat.r.z - 1.3 * k);
    }
    // 털썩 주저앉음 (몸이 쑥 내려가 살짝 튀고 앞으로 숙임). 몸 높이는 게임이 다음 프레임에 다시 정함
    const sk = lin(e, SAM.sit, SAM.sit + 0.12);
    const bounce = e > SAM.sit + 0.12 ? 0.03 * Math.sin(lin(e, SAM.sit + 0.12, SAM.sit + 0.4) * Math.PI) : 0;
    ch.body.position.y += -0.22 * sk * sk + bounce;
    ch.body.rotation.x = -0.25 * ease(lin(e, SAM.sit, SAM.sit + 0.3)) * (1 - lin(e, c.D - 0.25, c.D));
    if (e >= SAM.sit && !c.sat) {
      c.sat = true;
      fx.hit((emit) => emit({ tex: 'puff', n: 6, color: '#e9dccf', size: 0.08, grow: 2.2, life: 0.6, speed: 0.9, up: 0.15, drag: 3, alpha: 0.6 }), [p.x, 0.05, p.z], 2);
    }
    // 내 화면: 붓터치 검기 3개가 화면을 가르고 가장자리가 붉게
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'block'; o.west.style.display = 'none';
        o.sl.forEach((g, i) => {
          const s0 = SAM.slash[i];
          if (e < s0 || e > s0 + 0.6) { g.style.opacity = '0'; return; }
          const inS = lin(e, s0, s0 + 0.055);
          g.style.opacity = (1 - lin(e, s0 + 0.14, s0 + 0.6)).toFixed(2);
          g.style.transformOrigin = '50% 50%';
          g.style.transform = `scaleX(${(0.35 + 0.72 * inS).toFixed(2)})`;
        });
        o.rv.style.opacity = (lin(e, SAM.slash[0], SAM.slash[2]) * (1 - lin(e, c.D - 0.5, c.D))).toFixed(2);
      }
    }
  }
  // 🤠 황야의 한 발 마무리: 총알 구멍+연기 → 빙글 한 바퀴 돌고 털썩 → 회전초 데굴데굴
  function western(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    westRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);
    // 총알 구멍 '탕!' + 모락모락 연기
    if (e >= WST.hit && !c.cut) {
      c.cut = 1;
      fx.hit((emit) => {
        emit({ tex: 'star4', n: 8, color: ['#ffffff', '#ffd452', '#ff8c24'], size: 0.055, grow: 0.45, life: 0.35, speed: 2.2, up: 0.5, drag: 2.5, add: true, spin: 9 });
        emit({ tex: 'puff', n: 5, color: '#cfc7bc', size: 0.06, grow: 2.2, life: 0.9, speed: 0.3, up: 0.75, g: -0.25, alpha: 0.65 });
      }, [p.x, 0.85, p.z], 2);
    }
    if (e > WST.hit && e < WST.sit && e - c.flk > 0.14) {
      c.flk = e;
      fx.hit((emit) => emit({ tex: 'puff', n: 1, color: '#d8d0c5', size: 0.045, grow: 2.2, life: 0.75, speed: 0.12, up: 0.65, g: -0.2, alpha: 0.5 }), [p.x, 0.85, p.z], 2);
    }
    bhMark.visible = !c.me && e >= WST.hit && e < c.D - 0.15;
    bhMark.position.set(0, 0.86, 0);
    bhMark.scale.setScalar(0.24 * back(lin(e, WST.hit, WST.hit + 0.12)));
    bhMark.material.opacity = 1 - lin(e, c.D - 0.4, c.D - 0.15);
    // 빙글 한 바퀴 돌고 털썩 주저앉음
    const sp = ease(lin(e, WST.spin0, WST.sit));
    ch.body.rotation.y = sp * Math.PI * 2 * (1 - lin(e, c.D - 0.15, c.D));
    const sk = lin(e, WST.sit, WST.sit + 0.12);
    const bounce = e > WST.sit + 0.12 ? 0.03 * Math.sin(lin(e, WST.sit + 0.12, WST.sit + 0.4) * Math.PI) : 0;
    ch.body.position.y += -0.22 * sk * sk + bounce;
    ch.body.rotation.x = -0.26 * ease(lin(e, WST.sit, WST.sit + 0.28)) * (1 - lin(e, c.D - 0.25, c.D));
    if (e >= WST.sit && !c.sat) {
      c.sat = true;
      fx.hit((emit) => emit({ tex: 'puff', n: 7, color: '#e2c499', size: 0.08, grow: 2.3, life: 0.65, speed: 1.0, up: 0.18, drag: 3, alpha: 0.65 }), [p.x, 0.05, p.z], 2);
    }
    // 3D 회전초가 앞을 데굴데굴 지나감
    tumble.visible = !c.me && e >= WST.tumble0;
    if (tumble.visible) {
      const tk = lin(e, WST.tumble0, c.D);
      tumble.position.set(-1.35 + 2.7 * tk, 0.16 + Math.abs(Math.sin(e * 8)) * 0.11, 0.45);
      tumble.rotation.z = -e * 8;
      tumble.rotation.x = e * 2.5;
    }
    // 내 화면: 유리창 총알 구멍 2개 + 방사형 금 + 황금 비네트
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'block'; o.bak.style.display = 'none';
        o.bh.forEach((g, i) => {
          const t0 = WST.hit + i * 0.14;
          g.style.opacity = (e < t0 ? 0 : 1 - lin(e, c.D - 0.45, c.D)).toFixed(2);
        });
        o.wv.style.opacity = (lin(e, WST.hit, WST.hit + 0.15) * (1 - lin(e, c.D - 0.5, c.D))).toFixed(2);
      }
    }
  }
  // 🥖 갓 구운 스매시 마무리: 밀가루 와르르 뒤집어씀 → 고개 젖히며 '흐읍...' → '에취!!' 밀가루 구름 펑!
  function bakery(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    bakRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);
    // 0.06~0.52: 위에서 하얀 밀가루가 와르르 쏟아짐!
    if (e >= BAK.pour && e < BAK.covered && e - c.flk > 0.065) {
      c.flk = e;
      fx.hit((emit) => {
        emit({ tex: 'puff', n: 5, color: '#fffdf7', size: 0.11, grow: 1.9, life: 0.65, speed: 0.55, up: -1.4, g: 3.5, alpha: 0.85, spread: 0.25 });
        emit({ tex: 'dot', n: 6, color: ['#ffffff', '#fff6dc'], size: 0.018, life: 0.55, speed: 0.7, up: -1.6, g: 4.5, spread: 0.28 });
      }, [p.x, 1.85, p.z], 2);
    }
    // 바닥 밀가루 웅덩이
    flourFloor.visible = e >= BAK.pour;
    flourFloor.scale.setScalar(0.25 + 0.85 * ease(lin(e, BAK.pour, BAK.covered)));
    flourFloor.material.opacity = 1 - lin(e, c.D - 0.38, c.D);
    // 몸 위 하얀 밀가루 코팅 (0.12~1.12 쌓였다가 '에취!!' 순간 펑 날아감)
    flourCoat.visible = !c.me && e >= BAK.pour + 0.06 && e < BAK.sneeze + 0.18;
    if (flourCoat.visible) {
      const ck = ease(lin(e, BAK.pour + 0.06, BAK.covered));
      const blow = lin(e, BAK.sneeze, BAK.sneeze + 0.18);
      flourCoat.scale.setScalar(0.85 + 0.18 * ck + 0.45 * blow);
      flourCoatMat.opacity = (0.72 * ck) * (1 - blow);
    }
    // 캐릭터 움직임: 0.55~1.12 부르르 + 고개 뒤로 젖힘('흐읍...') → 1.12 '에취!!' 앞으로 팍 숙였다 뒤로 톡!
    if (e < BAK.sneeze) {
      const inh = ease(lin(e, BAK.inhale, BAK.sneeze));
      const shiv = Math.sin(e * 52) * 0.014 * inh;
      p.x += shiv;
      ch.body.rotation.x = -0.34 * inh;
      ch.body.position.y += 0.04 * inh;
    } else {
      const sn = ease(lin(e, BAK.sneeze, BAK.sneeze + 0.11));
      const rec = 1 - ease(lin(e, BAK.sneeze + 0.28, c.D - 0.1));
      ch.body.rotation.x = 0.52 * sn * rec;
      ch.body.position.y += -0.1 * sn * rec;
    }
    // '에취!!' 순간: 거대한 밀가루 구름 + 빵 부스러기 펑!
    if (e >= BAK.sneeze && !c.sat) {
      c.sat = true;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#fffdf7', size: 0.1, grow: 7.5, life: 0.4, speed: 0, up: 0, alpha: 0.8 });
        emit({ tex: 'puff', n: 14, color: '#fffdf7', size: 0.11, grow: 2.5, life: 0.78, speed: 2.2, up: 0.65, drag: 2.5, alpha: 0.86 });
        emit({ tex: 'star4', n: 8, color: ['#ffffff', '#ffe566'], size: 0.045, grow: 0.4, life: 0.45, speed: 2.4, up: 0.9, g: 3, add: true, spin: 9 });
      }, [p.x, 1.05, p.z], 2);
    }
    // '에취!!' 말풍선
    sneezeSign.visible = !c.me && e >= BAK.sneeze && e < c.D - 0.08;
    if (sneezeSign.visible) {
      const sk = back(lin(e, BAK.sneeze, BAK.sneeze + 0.16));
      sneezeSign.position.set(0, 1.66 + 0.08 * sk, 0);
      sneezeSign.scale.set(0.46 * sk, 0.23 * sk, 1);
      sneezeSign.material.opacity = 1 - lin(e, c.D - 0.35, c.D - 0.08);
    }
    // 내 화면: 밀가루가 가장자리에 퍽! 덮였다 '에취!!' 순간 팍 날아감
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'block';
        const cov = e < BAK.sneeze ? 0.92 * lin(e, BAK.pour, BAK.covered) : 0.92 * (1 - lin(e, BAK.sneeze, BAK.sneeze + 0.45));
        o.bf.style.opacity = cov.toFixed(2);
        if (e >= BAK.sneeze && e < c.D - 0.1) {
          const sk = back(lin(e, BAK.sneeze, BAK.sneeze + 0.15));
          const fd = 1 - lin(e, c.D - 0.4, c.D - 0.1);
          o.bsn.style.opacity = (Math.min(1, sk) * fd).toFixed(2);
          o.bsn.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.52 * sk).toFixed(3)})`;
        } else {
          o.bsn.style.opacity = '0';
        }
      }
    }
  }

  return {
    get active() { return !!cur; },
    // kind: 연출 id, char: 못 받은 사람 캐릭터, me: 내 캐릭터인가, now: 지금(초, 어떤 시계든 frame과 같게)
    start(kind, { char, me, now }) {
      if (!FINISH[kind] || !char) return;
      if (cur) this.stop();
      cur = { kind, char, me, t: now, D: FINISH[kind], smashed: false, flk: 0, cut: 0, sat: false, hat: null };
      root.visible = true;
      if (ui) { ui.sam.style.display = 'none'; ui.west.style.display = 'none'; ui.bak.style.display = 'none'; }
      if (kind === 'samurai') {
        samRoot.visible = true; westRoot.visible = bakRoot.visible = block.visible = floor.visible = false;
        const h = char.hatAt;
        if (h && h.children.some((o) => o.visible)) cur.hat = { o: h, p: h.position.clone(), r: h.rotation.clone() };
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'western') {
        westRoot.visible = true; samRoot.visible = bakRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'bakery') {
        bakRoot.visible = true; samRoot.visible = westRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      samRoot.visible = westRoot.visible = bakRoot.visible = false;
      block.visible = true; floor.visible = true;
      edges.visible = !me; // 내 캐릭터는 카메라 바로 앞이라 모서리 줄이 화면을 가로지름 → 내 화면은 서리·금(2D)이 맡음
      iceMat.opacity = me ? 0.35 : 0.55;
      crackMat.opacity = 0;
      const p = char.group.position;
      sfx?.(kind, [p.x, 0.8, p.z]);
      fx.hit((emit) => emit({ tex: 'puff', n: 6, color: '#f2faff', size: 0.08, grow: 2.4, life: 0.7, speed: 0.9, up: 0.3, drag: 3, alpha: 0.7 }), [p.x, 0.05, p.z], 2);
    },
    // 매 프레임 (game.update 끝에서, 캐릭터 자리·카메라가 정해진 다음). cam = 카메라를 살짝 당겨도 되나(관전 자유 시점·승리 장면이면 false)
    frame(now, dt, cam = true) {
      if (!cur) return;
      const c = cur, e = now - c.t;
      if (e >= c.D || e < -0.5) { this.stop(); return; }
      if (c.kind === 'samurai') { samurai(c, e, dt, cam); return; }
      if (c.kind === 'western') { western(c, e, dt, cam); return; }
      if (c.kind === 'bakery') { bakery(c, e, dt, cam); return; }
      const p = c.char.group.position;
      // 떨림: 갇혀서 부르르(조금씩 세게) · 깨진 뒤엔 덜덜(크게 → 잦아듦). 캐릭터 자리는 다음 프레임에 게임이 다시 정함
      const shiver = e < FT.smash ? 0.004 + 0.01 * lin(e, FT.shiver, FT.smash) : 0.025 * (1 - lin(e, FT.smash, c.D));
      const sx = Math.sin(e * 70) * shiver * (e > FT.freeze ? 1 : 0);
      p.x += sx;
      root.position.set(p.x, 0, p.z);
      // 남이 갇히면: 카메라를 그 사람 쪽으로 살짝 당김 (점수가 난 뒤라 경기에 영향 없음, 끝나기 전에 원래대로)
      if (cam && !c.me) pullCam(c, e, p);
      // 얼어붙음: 바닥에서 위로 쑥 (살짝 넘쳤다 돌아옴)
      const fk = back(lin(e, 0, FT.freeze));
      block.visible = e < FT.smash;
      block.scale.set(0.85 + 0.15 * fk, Math.max(0.001, fk), 0.85 + 0.15 * fk);
      floor.scale.setScalar(0.3 + 0.7 * lin(e, 0, FT.freeze));
      floor.material.opacity = 1 - lin(e, c.D - 0.4, c.D);
      // 금: 세 번에 나눠 쩍쩍
      crackMat.opacity = e < FT.crack ? 0 : e < FT.crack + 0.1 ? 0.35 : e < FT.crack + 0.17 ? 0.65 : 1;
      // 반짝이는 눈송이가 덩어리 둘레에서 피어오름
      if (block.visible && e > FT.freeze && e - c.flk > 0.12) {
        c.flk = e;
        fx.hit((emit) => emit({ tex: 'flake', n: 1, color: ['#ffffff', '#cdeeff'], size: 0.04, grow: 0.6, life: 0.7, speed: 0.15, up: 0.35, g: -0.2, add: true, spin: 2, spread: 0.3 }), [p.x, rnd(0.3, 1.4), p.z], 2);
      }
      // 와장창
      if (e >= FT.smash && !c.smashed) {
        c.smashed = true;
        for (const s of shards) {
          s.m.visible = true;
          s.m.position.set(rnd(-BW / 2, BW / 2), rnd(0.2, BH), rnd(-BW / 2, BW / 2));
          s.v.set(s.m.position.x, rnd(0.6, 1.6), s.m.position.z).normalize().multiplyScalar(rnd(1.6, 3));
          s.r.set(rnd(-10, 10), rnd(-10, 10), rnd(-10, 10));
        }
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#bfe8ff', size: 0.1, grow: 9, life: 0.45, speed: 0, up: 0, add: true });
          emit({ tex: 'flake', n: 12, color: ['#ffffff', '#cdeeff', '#8fd6ff'], size: 0.05, grow: 0.7, life: 0.8, speed: 2.2, up: 1.2, g: 2.5, drag: 1.6, add: true, spin: 5 });
          emit({ tex: 'dot', n: 18, color: ['#ffffff', '#bfe8ff'], size: 0.014, life: 0.6, speed: 2.6, up: 1.4, g: 6, add: true });
        }, [p.x, 0.8, p.z], 2);
      }
      for (const s of shards) {
        if (!s.m.visible) continue;
        s.v.y -= 7 * dt; s.m.position.addScaledVector(s.v, dt);
        s.m.rotation.x += s.r.x * dt; s.m.rotation.y += s.r.y * dt;
        if (s.m.position.y < 0.03) { s.m.position.y = 0.03; s.v.multiplyScalar(0.3); s.v.y = Math.abs(s.v.y) * 0.4; }
        s.m.scale.setScalar(1 - lin(e, c.D - 0.35, c.D));
      }
      // 내 화면: 얼어붙음 → 금 → 깨짐
      if (c.me) {
        const o = overlay();
        if (o) {
          o.style.display = 'block';
          o.fr.style.opacity = (e < FT.smash ? 0.9 * lin(e, 0, FT.freeze) : 0.9 * (1 - lin(e, FT.smash, FT.smash + 0.3))).toFixed(2);
          o.cr.style.opacity = (e < FT.crack ? 0 : e < FT.smash ? 0.5 + 0.5 * lin(e, FT.crack, FT.crack + 0.17) : 1 - lin(e, FT.smash, FT.smash + 0.15)).toFixed(2);
          o.cr.style.transform = `scale(${(1 + 0.2 * lin(e, FT.smash, FT.smash + 0.15)).toFixed(2)})`;
        }
      }
    },
    stop() { hide(); cur = null; },
  };
}

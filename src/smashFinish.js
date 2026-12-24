// 💫 전설 스매시 '마무리 장면' (smash-legend.md 2·5장 ③): 전설 스매시를 받는 사람이 못 받으면(놓침 = 'miss')
// 점수가 난 뒤 다음 서브까지 남는 시간(혼자 하기 약 1.9초 · 경기 약 2.3초) 안에서 그 사람에게 짧은 장면. 보기만 다름(시간·판정 그대로).
//   winter ❄️ 이터널 블리자드 — 발밑부터 얼음 덩어리가 솟아 꽁꽁 갇힘 → 부르르 → 쩍쩍 금 → 와장창 깨지고 덜덜 떪
//   samurai ⚔️ 천뢰일섬(天雷一閃) — 가만히 '…' → 몸 위로 베기 선 3개가 늦게 번쩍 → 모자가 스르륵 떨어짐 → 털썩 주저앉음
// 🖥️ 노트북 대비: 소품은 처음에 한 번만 만들고 보였다 숨겼다만 함 (얼음 덩어리 1 + 금 1 + 조각 10 + 바닥 서리 1)
import * as THREE from 'three';
import { canvasTex } from './util.js';
import { makeModel } from './games/fishing/models.js';
import { makeNeonBike } from './smashCutNeon.js';
import { triSealTex } from './smashCutTriangle.js';

export const FINISH = { winter: 1.9, samurai: 1.9, western: 1.9, bakery: 1.9, fishing: 1.9, neon: 1.9, meteor: 1.9, triangle: 1.9, blackout: 1.9, incursion: 1.9, prism: 1.9 }; // 연출 id → 길이(초). 다음 서브 전에 끝나게 1.9초 이하

const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const rnd = (a, b) => a + Math.random() * (b - a);
// ❄️ 시간표: 0~0.28 얼어붙음 → 0.9 부르르 → 1.15 금 → 1.38 와장창 → 덜덜
const FT = { freeze: 0.28, shiver: 0.9, crack: 1.15, smash: 1.38 };
const BW = 0.74, BH = 1.62; // 얼음 덩어리 크기 (캐릭터: 머리 꼭대기 약 1.33m)

// ⚔️ 천뢰일섬(天雷一閃) 시간표: 0~0.5 가만히 '…'(잎만 날림) → 0.5·0.58·0.66 몸 위로 베기 선 3개가 늦게 번쩍 → 0.8 모자(머리 꾸밈)가 스르륵 미끄러져 떨어짐 → 1.0 털썩 주저앉음
const SAM = { still: 0.5, slash: [0.5, 0.58, 0.66], hat: 0.8, sit: 1.0 };
// 🤠 하이눈 매그넘 시간표: 0.05 총알 구멍 '탕!' + 연기 → 0.25~0.85 빙글 한 바퀴 → 0.85 털썩 → 0.65~1.9 회전초 데굴데굴
const WST = { hit: 0.05, spin0: 0.25, sit: 0.85, tumble0: 0.6 };
// 🍳 반숙 후라이 스매시 시간표: 0.05 달걀 낙하 → 0.28 머리 위 '탁! 철썩!' 계란 후라이 얹힘 → 0.92 어이없어 털썩
const BAK = { drop: 0.05, splat: 0.28, sit: 0.92 };
// 🎣 고양이 토스 시간표: 0.06 고등어 돌진 → 0.30 뺨에 '철썩!' + 바닥 파닥파닥 → 0.85 털썩
const FSH = { fly: 0.06, slap: 0.3, sit: 0.85 };
// 🌃 네온 러시 시간표(안 B): 0.08~0.68 네온 오토바이 2대가 양옆 칼회피 통과 → 바람에 팽이처럼 빙글 → 0.88 털썩
const NEO = { pass0: 0.08, spin0: 0.22, sit: 0.88 };
// ☄️ 별의 심판 시간표(안 A): 0.06 그림자 확대 + 하늘에서 거대 운석 급강하 → 0.44 '콰과광!!' 직격·크레이터 → 그을린 채 뻗음
const MET = { drop: 0.06, impact: 0.44 };
// △ 결계 : 삼위일체 시간표(안 A): 0.06 삼각 결계 빛 기둥 봉인 → 0.48 찌릿 충격 → 0.92 결계 파열 + 머리 위 별 빙빙(기절) + 털썩
const TRI = { seal: 0.06, shock: 0.48, burst: 0.92 };
// 🤫 블랙아웃 시간표: 0.06·0.18·0.30 스포트라이트 '탁! 탁! 탁!' 꺼짐 → 어둠 속 눈 깜빡임 + 땀방울 → 1.18 점등(이미 털썩!)
const BO = { off: [0.06, 0.18, 0.3], blink: [0.56, 0.86], on: 1.18, sit: 1.16 };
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
    // 🍳 내가 계란 후라이를 맞았을 때: 화면 한가운데에 계란 후라이가 '철썩!' 부딪혔다 아래로 스르륵 미끄러져 내림
    const bak = document.createElement('div');
    bak.style.cssText = 'position:absolute;inset:0;display:none;';
    bak.innerHTML = `
      <div class="bv" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(255,175,30,.65);opacity:0"></div>
      <svg class="begg" viewBox="0 0 220 220" style="position:absolute;left:50%;top:44%;width:48vh;height:48vh;margin:-24vh 0 0 -24vh;opacity:0;filter:drop-shadow(0 12px 24px rgba(80,40,5,.38))">
        <path d="M110 24 C150 18 190 48 196 86 C204 128 186 178 144 192 C108 204 54 196 34 160 C14 124 22 68 54 42 C72 28 88 26 110 24 Z" fill="#fffef7" stroke="#e2a854" stroke-width="5"/>
        <circle cx="112" cy="112" r="42" fill="url(#yolkG)"/>
        <ellipse cx="96" cy="96" rx="12" ry="6.5" transform="rotate(-28 96 96)" fill="rgba(255,255,248,.88)"/>
        <defs><radialGradient id="yolkG" cx="38%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffe254"/><stop offset="60%" stop-color="#ff9b18"/><stop offset="100%" stop-color="#d86408"/></radialGradient></defs>
      </svg>`;
    ui.appendChild(bak);
    ui.bak = bak; ui.bv = bak.querySelector('.bv'); ui.begg = bak.querySelector('.begg');
    // 🎣 내가 고등어에 뺨을 맞았을 때: 화면에 물방울이 촤악 튀고 귀여운 고등어가 찰싹 붙었다 스르륵 미끄러짐
    const fish = document.createElement('div');
    fish.style.cssText = 'position:absolute;inset:0;display:none;';
    fish.innerHTML = `
      <div class="fv" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(42,195,240,.68);opacity:0"></div>
      <svg class="fmac" viewBox="0 0 260 160" style="position:absolute;left:50%;top:45%;width:52vh;height:32vh;margin:-16vh 0 0 -26vh;opacity:0;filter:drop-shadow(0 12px 22px rgba(6,40,70,.42))">
        <path d="M52 80 C82 32 162 28 214 68 L246 42 L236 80 L246 118 L214 92 C162 132 82 128 52 80 Z" fill="url(#macG)" stroke="#143252" stroke-width="5" stroke-linejoin="round"/>
        <path d="M98 46 Q106 64 96 76 M124 42 Q132 62 122 76 M150 44 Q158 64 148 76 M176 50 Q182 66 174 78" stroke="#1d446e" stroke-width="6" stroke-linecap="round" fill="none"/>
        <circle cx="84" cy="70" r="10" fill="#ffffff" stroke="#143252" stroke-width="3.5"/>
        <circle cx="82" cy="70" r="5" fill="#143252"/>
        <circle cx="80" cy="68" r="2" fill="#ffffff"/>
        <circle cx="42" cy="48" r="7" fill="#8ff4ff" opacity=".9"/><circle cx="222" cy="128" r="9" fill="#8ff4ff" opacity=".85"/><circle cx="136" cy="142" r="6" fill="#d8fbff" opacity=".9"/>
        <defs><linearGradient id="macG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3c7ab8"/><stop offset="52%" stop-color="#7eb8e6"/><stop offset="56%" stop-color="#eef7fc"/><stop offset="100%" stop-color="#cce6f5"/></linearGradient></defs>
      </svg>`;
    ui.appendChild(fish);
    ui.fish = fish; ui.fv = fish.querySelector('.fv'); ui.fmac = fish.querySelector('.fmac');
    // 🌃 내가 네온 오토바이 칼회피 바람을 맞았을 때: 화면 양옆 네온 속도선 + 분홍/하늘 보케 빛 망울 + '› › ›' 깜빡이!
    const neon = document.createElement('div');
    neon.style.cssText = 'position:absolute;inset:0;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    neon.innerHTML = `
      <div class="nv" style="position:absolute;inset:0;box-shadow:inset 0 0 22vh rgba(255,56,184,.72),inset 0 0 9vh rgba(66,240,255,.55);opacity:0"></div>
      <div class="nlines" style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 10%,rgba(66,240,255,.22) 10% 11%,transparent 11% 22%,rgba(255,56,184,.24) 22% 23%);opacity:0"></div>
      <div class="nbl" style="position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);font-size:min(9vh,13vw);color:#42f0ff;letter-spacing:.15em;text-shadow:0 0 22px #42f0ff,0 0 42px #ff38b8;opacity:0;white-space:nowrap">› › ›</div>`;
    ui.appendChild(neon);
    ui.neon = neon; ui.nv = neon.querySelector('.nv'); ui.nlines = neon.querySelector('.nlines'); ui.nbl = neon.querySelector('.nbl');
    // ☄️ 내가 거대 운석 직격을 당했을 때: 정면으로 운석 돌진 → 방사형 균열 + 화염·보라 비네트 + 섬광!
    const met = document.createElement('div');
    met.style.cssText = 'position:absolute;inset:0;display:none;';
    met.innerHTML = `
      <div class="mv" style="position:absolute;inset:0;box-shadow:inset 0 0 26vh rgba(255,82,22,.78),inset 0 0 12vh rgba(178,42,255,.56);opacity:0"></div>
      <svg class="mrock" viewBox="0 0 200 200" style="position:absolute;left:50%;top:42%;width:min(54vh,68vw);height:min(54vh,68vw);transform:translate(-50%,-50%) scale(0.15);opacity:0;filter:drop-shadow(0 0 28px #ff5414)">
        <circle cx="100" cy="100" r="88" fill="url(#metG)"/>
        <polygon points="100,26 154,48 172,102 146,158 92,172 42,148 28,94 54,42" fill="#3e1d2a" stroke="#ff6c24" stroke-width="6"/>
        <path d="M58 64 L98 98 L142 68 M98 98 L128 144 M98 98 L62 138" stroke="#e48aff" stroke-width="6" stroke-linecap="round" fill="none"/>
        <defs><radialGradient id="metG"><stop offset="40%" stop-color="#ff5a18" stop-opacity=".85"/><stop offset="100%" stop-color="#ff5a18" stop-opacity="0"/></radialGradient></defs>
      </svg>
      <svg class="mcr" viewBox="0 0 1000 1000" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0">
        <g stroke="#fff0dc" stroke-width="4.5" stroke-linecap="round" fill="none" filter="drop-shadow(0 0 8px #ff5a18)">
          <path d="M500 500 L180 120 M500 500 L520 40 M500 500 L860 140 M500 500 L960 480 M500 500 L840 880 M500 500 L480 960 M500 500 L140 840 M500 500 L40 460"/>
          <path d="M360 330 L420 220 M660 340 L740 280 M670 660 L760 720 M340 660 L240 720" stroke="#df8aff" stroke-width="3.2"/>
        </g>
      </svg>
      <div class="mfl" style="position:absolute;inset:0;background:#ffe0c2;opacity:0"></div>`;
    ui.appendChild(met);
    ui.met = met; ui.mv = met.querySelector('.mv'); ui.mrock = met.querySelector('.mrock'); ui.mcr = met.querySelector('.mcr'); ui.mfl = met.querySelector('.mfl');
    // △ 내가 삼각 결계에 봉인되었을 때: 화면에 보라 △ 결계 프레임 조여듦 → 파열 + 기절 별 빙빙!
    const tri = document.createElement('div');
    tri.style.cssText = 'position:absolute;inset:0;display:none;';
    tri.innerHTML = `
      <div class="tv" style="position:absolute;inset:0;box-shadow:inset 0 0 26vh rgba(168,52,255,.78),inset 0 0 10vh rgba(232,168,255,.55);opacity:0"></div>
      <svg class="tframe" viewBox="0 0 200 200" style="position:absolute;left:50%;top:50%;width:min(82vh,88vw);height:min(82vh,88vw);transform:translate(-50%,-50%) scale(1.4);opacity:0;filter:drop-shadow(0 0 20px #c026d3)">
        <polygon points="100,14 186,166 14,166" fill="none" stroke="#ffffff" stroke-width="5"/>
        <polygon points="100,32 170,156 30,156" fill="none" stroke="#d46bff" stroke-width="3"/>
      </svg>
      <div class="tfl" style="position:absolute;inset:0;background:#f4d8ff;opacity:0"></div>`;
    ui.appendChild(tri);
    ui.tri = tri; ui.tv = tri.querySelector('.tv'); ui.tframe = tri.querySelector('.tframe'); ui.tfl = tri.querySelector('.tfl');
    // 🤫 내가 블랙아웃을 당했을 때: 칠흑 암전 + 사선 일본 애니 컷인(blackout-cutin.webp) 번쩍 + '쉿'
    const bo = document.createElement('div');
    bo.style.cssText = 'position:absolute;inset:0;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    bo.innerHTML = `
      <div class="bov" style="position:absolute;inset:0;background:rgba(0,0,0,.86);box-shadow:inset 0 0 22vh rgba(228,0,43,.62);opacity:0"></div>
      <div class="bogl" style="position:absolute;left:-6%;right:-6%;top:22%;height:42vh;opacity:0;background:#e4002b;clip-path:polygon(0 16%,100% 0,100% 84%,0 100%)">
        <div style="position:absolute;inset:1.1vh 0;background:#000;clip-path:polygon(0 16%,100% 0,100% 84%,0 100%)">
          <img src="/smash-bg/blackout-cutin.webp" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 36%;filter:contrast(1.16) saturate(1.15)"/>
        </div>
      </div>
      <div class="bosh" style="position:absolute;left:50%;top:72%;transform:translate(-50%,-50%);font-size:min(7.2vh,10vw);color:#ffffff;letter-spacing:.2em;text-shadow:.4vh .4vh 0 #e4002b,-.2vh -.2vh 0 #000,0 0 24px #e4002b;opacity:0;white-space:nowrap">쉿</div>`;
    ui.appendChild(bo);
    ui.bo = bo; ui.bov = bo.querySelector('.bov'); ui.bogl = bo.querySelector('.bogl'); ui.bosh = bo.querySelector('.bosh');
    // 🌀 내가 종말의 인커전을 당했을 때: 차원 유리 균열 + 사선 애니 컷인(incursion-cutin.webp) + '종말'
    const inc = document.createElement('div');
    inc.style.cssText = 'position:absolute;inset:0;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    inc.innerHTML = `
      <div class="incv" style="position:absolute;inset:0;background:rgba(2,10,6,.82);box-shadow:inset 0 0 22vh rgba(0,255,127,.55);opacity:0"></div>
      <svg class="inccr" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0">
        <g fill="none" stroke="#ff2a4b" stroke-width="5" style="filter:drop-shadow(0 0 10px #ff2a4b)">
          <polyline points="0,90 190,170 310,150 480,275 680,190 840,220 1000,120"/>
          <polyline points="480,275 340,410 180,450 20,540"/>
          <polyline points="480,275 640,390 830,430 980,530"/>
        </g>
        <g fill="none" stroke="#00ff7f" stroke-width="2.5">
          <polyline points="0,90 190,170 310,150 480,275 680,190 840,220 1000,120"/>
          <polyline points="480,275 340,410 180,450 20,540"/>
        </g>
      </svg>
      <div class="incgl" style="position:absolute;left:-6%;right:-6%;top:22%;height:42vh;opacity:0;background:linear-gradient(90deg,#00ff7f,#10b981,#ff2a4b);clip-path:polygon(0 16%,100% 0,100% 84%,0 100%)">
        <div style="position:absolute;inset:1.1vh 0;background:#000;clip-path:polygon(0 16%,100% 0,100% 84%,0 100%)">
          <img src="/smash-bg/incursion-cutin.webp" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 38%;filter:contrast(1.16) saturate(1.16)"/>
        </div>
      </div>
      <div class="incsh" style="position:absolute;left:50%;top:73%;transform:translate(-50%,-50%);font-size:min(6.8vh,9.5vw);color:#ffffff;letter-spacing:.22em;text-shadow:.4vh .4vh 0 #00b85c,-.2vh -.2vh 0 #000,0 0 24px #00ff7f;opacity:0;white-space:nowrap">종말</div>`;
    ui.appendChild(inc);
    ui.inc = inc; ui.incv = inc.querySelector('.incv'); ui.inccr = inc.querySelector('.inccr'); ui.incgl = inc.querySelector('.incgl'); ui.incsh = inc.querySelector('.incsh');
    // 👁️ 내가 파이널 프리즘 버스터를 당했을 때: 정면 진홍 직선 예고선 → 황금·진홍·무지개 초거대 광선 화이트아웃 + 잔광
    const pri = document.createElement('div');
    pri.style.cssText = 'position:absolute;inset:0;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    pri.innerHTML = `
      <div class="priv" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,rgba(255,255,255,.98) 0%,rgba(255,224,102,.82) 34%,rgba(255,30,60,.62) 68%,rgba(20,4,10,.88) 100%);opacity:0"></div>
      <div class="prigl" style="position:absolute;left:0;right:0;top:50%;height:34vh;margin-top:-17vh;background:linear-gradient(180deg,transparent 0%,rgba(66,240,255,.65) 14%,rgba(255,216,77,.92) 30%,rgba(255,30,60,.98) 44%,#ffffff 50%,rgba(255,30,60,.98) 56%,rgba(255,216,77,.92) 70%,rgba(212,107,255,.65) 86%,transparent 100%);box-shadow:0 0 8vh #ffd84d;opacity:0;transform:scaleY(.04)"></div>
      <div class="prish" style="position:absolute;left:50%;top:50%;width:min(58vh,58vw);height:min(58vh,58vw);margin-left:calc(min(58vh,58vw) / -2);margin-top:calc(min(58vh,58vw) / -2);border-radius:50%;border:.5vh solid rgba(255,255,255,.9);box-shadow:0 0 4vh #ffd84d,inset 0 0 4vh #ff1e3c;opacity:0;transform:scale(.3)"></div>`;
    ui.appendChild(pri);
    ui.pri = pri; ui.priv = pri.querySelector('.priv'); ui.prigl = pri.querySelector('.prigl'); ui.prish = pri.querySelector('.prish');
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

  // 🍳 소품: 떨어지는 3D 달걀 · 머리 꼭대기에 '철썩!' 얹히는 3D 계란 후라이
  const bakRoot = new THREE.Group();
  bakRoot.visible = false;
  root.add(bakRoot);
  const dropEgg = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#f7e1c4', roughness: 0.42 }),
  );
  dropEgg.scale.set(1, 1.28, 1);
  bakRoot.add(dropEgg);
  const headEgg = new THREE.Group();
  const heWhite = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.27, 0.035, 18),
    new THREE.MeshStandardMaterial({ color: '#fffef6', roughness: 0.45 }),
  );
  heWhite.scale.set(1.12, 1, 0.95);
  const heYolk = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({ color: '#ff9d18', emissive: '#e86800', emissiveIntensity: 0.22, roughness: 0.16 }),
  );
  heYolk.position.y = 0.012;
  headEgg.add(heWhite, heYolk);
  bakRoot.add(headEgg);

  // 🎣 소품: 뺨에 '철썩!' 날아오는 통통한 3D 고등어
  const fishRoot = new THREE.Group();
  fishRoot.visible = false;
  root.add(fishRoot);
  const slapFish = makeModel('mackerel');
  fishRoot.add(slapFish);

  // 🌃 소품: 양옆으로 휙— 칼회피 스쳐 지나가는 분홍 꼬리 네온 오토바이 2대 (안 B)
  const neonRoot = new THREE.Group();
  neonRoot.visible = false;
  root.add(neonRoot);
  const passBikes = [makeNeonBike(), makeNeonBike()];
  for (const b of passBikes) neonRoot.add(b);

  // ☄️ 소품: 하늘에서 급강하하는 초거대 3D 흑요석 운석 + 상대를 집어삼키는 칠흑 그림자 + 거대 크레이터 + 흩어지는 암석 파편 6개
  const metRoot = new THREE.Group();
  metRoot.visible = false;
  root.add(metRoot);
  const metShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 32),
    new THREE.MeshBasicMaterial({ color: '#08020c', transparent: true, opacity: 0.85, depthWrite: false }),
  );
  metShadow.rotation.x = -Math.PI / 2;
  metShadow.position.y = 0.008;
  metRoot.add(metShadow);

  const metCraterTex = canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 8, m, m, m * 0.95);
    gr.addColorStop(0, 'rgba(255,90,22,0.96)');
    gr.addColorStop(0.32, 'rgba(34,8,18,0.95)');
    gr.addColorStop(0.7, 'rgba(14,4,12,0.78)');
    gr.addColorStop(1, 'rgba(8,2,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.strokeStyle = i % 3 === 0 ? 'rgba(196,68,255,0.92)' : 'rgba(255,92,24,0.94)';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(m, m); g.lineTo(m + Math.cos(a) * m * 0.9, m + Math.sin(a) * m * 0.9); g.stroke();
    }
  });
  const metCrater = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 32),
    new THREE.MeshBasicMaterial({ map: metCraterTex, transparent: true, depthWrite: false }),
  );
  metCrater.rotation.x = -Math.PI / 2;
  metCrater.position.y = 0.012;
  metRoot.add(metCrater);

  const metDrop = new THREE.Group();
  const metRockMat = new THREE.MeshStandardMaterial({
    color: '#5a4456', emissive: '#942812', emissiveIntensity: 0.72,
    roughness: 0.58, metalness: 0.22, flatShading: true,
  });
  const metRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), metRockMat);
  const metFlame = new THREE.Mesh(
    new THREE.ConeGeometry(1.28, 3.4, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff4e14', transparent: true, opacity: 0.86, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  metFlame.position.y = 1.75;
  metDrop.add(metRock, metFlame);
  metRoot.add(metDrop);

  const metDebGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const metDebris = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const m = new THREE.Mesh(metDebGeo, metRockMat);
    m.visible = false;
    metRoot.add(m);
    metDebris.push({ m, vx: Math.cos(a) * rnd(1.5, 2.6), vz: Math.sin(a) * rnd(1.5, 2.6), vy: rnd(1.9, 3.2) });
  }

  // △ 소품: 발밑 삼각 결계 마법진 + 3개의 보라 빛 기둥 + 머리 위 빙빙 도는 기절 별 3개
  const triRoot = new THREE.Group();
  triRoot.visible = false;
  root.add(triRoot);
  const triFloor = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 32),
    new THREE.MeshBasicMaterial({ map: triSealTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  triFloor.rotation.x = -Math.PI / 2;
  triFloor.position.y = 0.012;
  triRoot.add(triFloor);

  const triPilMat = new THREE.MeshBasicMaterial({
    color: '#c852ff', transparent: true, opacity: 0.72,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const triPilGeo = new THREE.CylinderGeometry(0.075, 0.12, 2.1, 8, 1, true);
  triPilGeo.translate(0, 1.05, 0);
  const triPillars = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    const m = new THREE.Mesh(triPilGeo, triPilMat);
    m.position.set(Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78);
    triRoot.add(m);
    return m;
  });

  const starMat = new THREE.MeshStandardMaterial({
    color: '#ffe84d', emissive: '#ffaa14', emissiveIntensity: 0.9, roughness: 0.2, flatShading: true,
  });
  const starGeo = new THREE.OctahedronGeometry(0.085, 0);
  const stunStars = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(starGeo, starMat);
    m.visible = false;
    triRoot.add(m);
    return m;
  });

  // 🤫 소품: 상대 위만 '탁! 탁! 탁!' 꺼지는 칠흑 원통 + 눈 없는 반사 동글이 안경 + 진홍 수평 균열
  const boRoot = new THREE.Group();
  boRoot.visible = false;
  root.add(boRoot);
  const boShadeMat = new THREE.MeshBasicMaterial({
    color: '#030003', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
  });
  const boShade = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 2.25, 24, 1, true).translate(0, 1.125, 0), boShadeMat);
  boShade.renderOrder = 10;
  boRoot.add(boShade);
  const boFloorMat = new THREE.MeshBasicMaterial({ color: '#030003', transparent: true, opacity: 0, depthWrite: false });
  const boFloor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), boFloorMat);
  boFloor.rotation.x = -Math.PI / 2;
  boFloor.position.y = 0.01;
  boRoot.add(boFloor);
  const boEyesTex = canvasTex(256, 112, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cy = h * 0.54, r = 34, lx = w * 0.5 - 48, rx = w * 0.5 + 48;
    for (const x of [lx, rx]) {
      const lg = g.createLinearGradient(x - r, cy - r, x + r, cy + r);
      lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.45, '#c6ced8'); lg.addColorStop(1, '#18030a');
      g.fillStyle = lg; g.beginPath(); g.arc(x, cy, r, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(x, cy, r - 2, 0, Math.PI * 2); g.clip();
      g.translate(x, cy); g.rotate(-0.56);
      g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(-14, -r * 1.2, 12, r * 2.4);
      g.restore();
      g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.arc(x, cy, r, 0, Math.PI * 2); g.stroke();
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(lx + r, cy - 2); g.quadraticCurveTo(w * 0.5, cy - 12, rx - r, cy - 2); g.stroke();
    // 진홍 십자 섬광
    g.fillStyle = '#ff2448';
    const sx = lx - 12, sy = cy - 14;
    g.beginPath();
    g.moveTo(sx, sy - 24); g.lineTo(sx + 4, sy - 4); g.lineTo(sx + 26, sy); g.lineTo(sx + 4, sy + 4);
    g.lineTo(sx, sy + 24); g.lineTo(sx - 4, sy + 4); g.lineTo(sx - 26, sy); g.lineTo(sx - 4, sy - 4);
    g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, 4.5, 0, Math.PI * 2); g.fill();
  });
  const boEyes = new THREE.Sprite(new THREE.SpriteMaterial({ map: boEyesTex, transparent: true, depthWrite: false, depthTest: false }));
  boEyes.renderOrder = 15;
  boRoot.add(boEyes);
  const boSweatTex = canvasTex(256, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(228,0,43,0)'); gr.addColorStop(0.22, 'rgba(228,0,43,0.95)');
    gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.78, 'rgba(228,0,43,0.95)'); gr.addColorStop(1, 'rgba(228,0,43,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, h * 0.24); g.lineTo(w, h / 2); g.lineTo(w / 2, h * 0.76); g.closePath(); g.fill();
  });
  const boSweat = new THREE.Sprite(new THREE.SpriteMaterial({ map: boSweatTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  boSweat.renderOrder = 14;
  boRoot.add(boSweat);

  // 🌀 소품: 종말의 인커전 마무리 (발밑 에메랄드 마법진 + 머리 위 차원 균열 + 에메랄드 광선 기둥)
  const incRoot = new THREE.Group();
  incRoot.visible = false;
  root.add(incRoot);
  const incFloorTex = canvasTex(256, 256, (g, w, h) => {
    const m = w / 2;
    g.strokeStyle = '#00ff7f'; g.lineWidth = 6; g.shadowColor = '#00ff7f'; g.shadowBlur = 12;
    g.beginPath(); g.arc(m, m, 108, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3.5;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i / 3) * Math.PI * 2 + (k * Math.PI) / 3;
        const x = m + Math.cos(a) * 98, y = m + Math.sin(a) * 98;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.beginPath(); g.arc(m, m, 56, 0, Math.PI * 2); g.stroke();
  });
  const incFloorMat = new THREE.MeshBasicMaterial({ map: incFloorTex, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const incFloor = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), incFloorMat);
  incFloor.rotation.x = -Math.PI / 2;
  incFloor.position.y = 0.025;
  incRoot.add(incFloor);

  const incRiftTex = canvasTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,42,75,0)'); gr.addColorStop(0.25, 'rgba(255,42,75,0.95)');
    gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.75, 'rgba(0,255,127,0.95)'); gr.addColorStop(1, 'rgba(0,255,127,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, h * 0.14); g.lineTo(w, h / 2); g.lineTo(w / 2, h * 0.86); g.closePath(); g.fill();
  });
  const incRift = new THREE.Sprite(new THREE.SpriteMaterial({ map: incRiftTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  incRift.position.set(0, 2.15, 0);
  incRift.renderOrder = 15;
  incRoot.add(incRift);

  const incBeamMat = new THREE.MeshBasicMaterial({ color: '#00ff7f', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const incBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 2.3, 12, 1, true), incBeamMat);
  incBeam.position.y = 1.15;
  incBeam.renderOrder = 14;
  incRoot.add(incBeam);

  // 👁️ 소품: 파이널 프리즘 버스터 마무리 (가는 직선 예고선 → 황금·진홍·순백 거대 일직선 광선 관통!)
  const priRoot = new THREE.Group();
  priRoot.visible = false;
  root.add(priRoot);
  const priAimMat = new THREE.MeshBasicMaterial({ color: '#ff1e3c', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const priAim = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 5.2, 8, 1, true), priAimMat);
  priAim.rotation.x = Math.PI / 2;
  priAim.position.y = 0.85;
  priAim.renderOrder = 14;
  priRoot.add(priAim);
  const priBeamOuterMat = new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const priBeamOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.4, 14, 1, true), priBeamOuterMat);
  priBeamOuter.rotation.x = Math.PI / 2;
  priBeamOuter.position.y = 0.85;
  priBeamOuter.renderOrder = 14;
  priRoot.add(priBeamOuter);
  const priBeamCoreMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const priBeamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.4, 12, 1, true), priBeamCoreMat);
  priBeamCore.rotation.x = Math.PI / 2;
  priBeamCore.position.y = 0.85;
  priBeamCore.renderOrder = 15;
  priRoot.add(priBeamCore);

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
  // ⚔️ 천뢰일섬(天雷一閃) 마무리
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
  // 🤠 하이눈 매그넘 마무리: 총알 구멍+연기 → 빙글 한 바퀴 돌고 털썩 → 회전초 데굴데굴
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
  // 🍳 반숙 후라이 스매시 마무리: 달걀이 머리 위로 '탁!' 깨지며 계란 후라이(🍳) 철썩! → 어이없어 털썩
  function bakery(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    bakRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);
    // 0.05~0.28: 커다란 달걀이 머리 위로 뚝! 낙하
    dropEgg.visible = !c.me && e >= BAK.drop && e < BAK.splat;
    if (dropEgg.visible) {
      const dk = lin(e, BAK.drop, BAK.splat);
      dropEgg.position.set(0, 2.45 - 1.08 * dk * dk, 0);
      dropEgg.rotation.set(dk * 4, 0, dk * 2.5);
    }
    // 0.28: '탁! 철썩!!' 껍질 조각 & 노른자 방울 팡!
    if (e >= BAK.splat && !c.cut) {
      c.cut = 1;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#fff4cc', size: 0.08, grow: 5.5, life: 0.34, speed: 0, up: 0, add: true });
        emit({ tex: 'dot', n: 14, color: ['#fffdf5', '#f7e1c4', '#ffae24', '#ff8c1a'], size: 0.018, life: 0.52, speed: 2.2, up: 1.1, g: 5.5 });
        emit({ tex: 'puff', n: 5, color: '#fffdf7', size: 0.07, grow: 2.1, life: 0.65, speed: 0.4, up: 0.7, g: -0.25, alpha: 0.68 });
      }, [p.x, 1.38, p.z], 2);
    }
    // 모락모락 김
    if (e > BAK.splat && e < c.D - 0.35 && e - c.flk > 0.16) {
      c.flk = e;
      fx.hit((emit) => emit({ tex: 'puff', n: 1, color: '#fffdf7', size: 0.05, grow: 2.0, life: 0.65, speed: 0.14, up: 0.65, g: -0.2, alpha: 0.52 }), [p.x, 1.42, p.z], 2);
    }
    // 0.92: 어안이 벙벙해 털썩 주저앉음
    const sk = lin(e, BAK.sit, BAK.sit + 0.14);
    const bounce = e > BAK.sit + 0.14 ? 0.028 * Math.sin(lin(e, BAK.sit + 0.14, BAK.sit + 0.42) * Math.PI) : 0;
    const dropY = -0.2 * sk * sk + bounce;
    ch.body.position.y += dropY;
    if (e >= BAK.splat && e < BAK.sit) {
      // 철썩! 맞은 직후 어이없어 좌우로 부르르
      const imp = Math.sin(e * 48) * 0.014 * (1 - lin(e, BAK.splat, BAK.sit));
      p.x += imp;
      ch.body.rotation.x = 0.12 * (1 - lin(e, BAK.splat, BAK.splat + 0.25));
    } else if (e >= BAK.sit) {
      ch.body.rotation.x = 0.24 * ease(lin(e, BAK.sit, BAK.sit + 0.28)) * (1 - lin(e, c.D - 0.25, c.D));
    }
    if (e >= BAK.sit && !c.sat) {
      c.sat = true;
      fx.hit((emit) => emit({ tex: 'puff', n: 6, color: '#fff2d8', size: 0.075, grow: 2.1, life: 0.58, speed: 0.9, up: 0.16, drag: 3, alpha: 0.62 }), [p.x, 0.05, p.z], 2);
    }
    // 머리 꼭대기 3D 계란 후라이(🍳): 철썩! 얹혀서 캐릭터와 함께 내려감
    headEgg.visible = !c.me && e >= BAK.splat && e < c.D - 0.08;
    if (headEgg.visible) {
      const ek = back(lin(e, BAK.splat, BAK.splat + 0.14));
      const fade = 1 - lin(e, c.D - 0.28, c.D - 0.08);
      headEgg.position.set(0, 1.35 + dropY, 0);
      headEgg.scale.set(ek * fade, Math.max(0.01, (1.3 - 0.3 * ek) * fade), ek * fade);
      headEgg.rotation.set(0.12 * Math.sin(e * 5), 0.3, 0.08);
    }
    // 내 화면: 화면 한가운데에 계란 후라이(🍳)가 '철썩!' 부딪혔다 아래로 스르륵 미끄러져 내림
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'block'; o.fish.style.display = 'none';
        o.bv.style.opacity = (lin(e, BAK.splat, BAK.splat + 0.14) * (1 - lin(e, c.D - 0.45, c.D))).toFixed(2);
        if (e >= BAK.splat) {
          const sp = back(lin(e, BAK.splat, BAK.splat + 0.12));
          const slide = ease(lin(e, BAK.splat + 0.22, c.D));
          const fade = 1 - lin(e, c.D - 0.35, c.D);
          o.begg.style.opacity = fade.toFixed(2);
          o.begg.style.transform = `translateY(${(slide * 34).toFixed(1)}vh) scale(${(0.55 + 0.52 * sp).toFixed(3)}, ${(0.55 + 0.45 * sp + 0.12 * slide).toFixed(3)})`;
        } else {
          o.begg.style.opacity = '0';
        }
      }
    }
  }
  // 🎣 고양이 토스 마무리: 통통한 고등어가 뺨에 '철썩!' → 바닥에서 파닥파닥 → 상대 어안이 벙벙해 털썩!
  function fishing(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    fishRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);
    // 0.06~0.30: 고등어가 옆에서 얼굴로 휙— 돌진! → 0.30 이후 바닥으로 떨어져 파닥파닥!
    slapFish.visible = !c.me && e >= FSH.fly && e < c.D - 0.08;
    if (slapFish.visible) {
      const fade = 1 - lin(e, c.D - 0.28, c.D - 0.08);
      slapFish.scale.setScalar(2.15 * fade);
      if (e < FSH.slap) {
        const fk = ease(lin(e, FSH.fly, FSH.slap));
        slapFish.position.set(1.15 * (1 - fk) + 0.18, 1.38 - 0.2 * fk, 0.25 * (1 - fk));
        slapFish.rotation.set(0, Math.PI, -0.45 + 0.85 * fk);
      } else {
        const ft = e - FSH.slap;
        const bounceY = Math.max(0.12, 1.18 - 4.8 * ft * ft);
        const flop = bounceY <= 0.14 ? Math.abs(Math.sin(ft * 26)) * 0.12 : 0;
        slapFish.position.set(0.18 + Math.min(0.45, ft * 0.65), bounceY + flop, 0.28);
        slapFish.rotation.set(Math.sin(ft * 22) * 0.45, Math.PI * 0.65, Math.sin(ft * 26) * 0.6);
      }
    }
    // 0.30: 뺨에 '철썩!!' 물보라 + 별 팡!
    if (e >= FSH.slap && !c.cut) {
      c.cut = 1;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#8ff4ff', size: 0.085, grow: 5.8, life: 0.36, speed: 0, up: 0, add: true });
        emit({ tex: 'dot', n: 15, color: ['#ffffff', '#7ef2ff', '#38c8ff'], size: 0.018, life: 0.52, speed: 2.4, up: 1.1, g: 5.5, add: true });
        emit({ tex: 'star4', n: 7, color: ['#ffffff', '#ffe570'], size: 0.045, grow: 0.4, life: 0.44, speed: 2.0, up: 0.8, add: true, spin: 9 });
      }, [p.x, 1.18, p.z], 2);
    }
    // 캐릭터: 0.30 뺨 맞고 고개 홱! → 0.85 어이없어 털썩!
    if (e >= FSH.slap && e < FSH.sit) {
      const k = lin(e, FSH.slap, FSH.sit);
      ch.body.rotation.y = -0.85 * (1 - k) + Math.sin(e * 42) * 0.08 * (1 - k);
      ch.body.rotation.x = -0.15 * (1 - k);
    } else if (e >= FSH.sit) {
      const sk = lin(e, FSH.sit, FSH.sit + 0.14);
      const bounce = e > FSH.sit + 0.14 ? 0.028 * Math.sin(lin(e, FSH.sit + 0.14, FSH.sit + 0.42) * Math.PI) : 0;
      ch.body.position.y += -0.2 * sk * sk + bounce;
      ch.body.rotation.x = 0.24 * ease(lin(e, FSH.sit, FSH.sit + 0.28)) * (1 - lin(e, c.D - 0.25, c.D));
      ch.body.rotation.y = 0;
    }
    if (e >= FSH.sit && !c.sat) {
      c.sat = true;
      fx.hit((emit) => emit({ tex: 'puff', n: 6, color: '#dffaff', size: 0.075, grow: 2.2, life: 0.58, speed: 0.9, up: 0.16, drag: 3, alpha: 0.65 }), [p.x, 0.05, p.z], 2);
    }
    // 내 화면: 화면에 물방울이 촤악 + 고등어(🐟)가 '철썩!!' 붙었다 아래로 스르륵!
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'block'; o.neon.style.display = 'none';
        o.fv.style.opacity = (lin(e, FSH.slap, FSH.slap + 0.14) * (1 - lin(e, c.D - 0.45, c.D))).toFixed(2);
        if (e >= FSH.slap) {
          const sp = back(lin(e, FSH.slap, FSH.slap + 0.12));
          const slide = ease(lin(e, FSH.slap + 0.24, c.D));
          const fade = 1 - lin(e, c.D - 0.35, c.D);
          o.fmac.style.opacity = fade.toFixed(2);
          o.fmac.style.transform = `translateY(${(slide * 34).toFixed(1)}vh) rotate(${(-14 + 22 * slide).toFixed(1)}deg) scale(${(0.55 + 0.52 * sp).toFixed(3)})`;
        } else {
          o.fmac.style.opacity = '0';
        }
      }
    }
  }
  // 🌃 네온 러시 마무리(안 B): 분홍 꼬리 네온 오토바이 2대가 양옆을 '휙—!' 칼회피 → 바람에 상대가 팽이처럼 빙글 돌고 털썩!
  function neon(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    neonRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);
    // 오토바이 2대가 좌·우 옆을 반대 방향으로 고속 칼회피!
    passBikes.forEach((b, i) => {
      const t0 = NEO.pass0 + i * 0.22;
      const u = lin(e, t0, t0 + 0.52);
      b.visible = !c.me && u > 0.01 && u < 0.99;
      if (b.visible) {
        const dir = i === 0 ? 1 : -1;
        b.position.set(dir * 0.68, 0.02, dir * (-3.6 + 7.2 * u));
        b.rotation.set(0, dir > 0 ? 0 : Math.PI, dir * 0.24);
        b.scale.setScalar(1.1);
      }
    });
    // 스쳐 지나가는 순간 네온 불티 팍!
    if (e >= NEO.spin0 && !c.cut) {
      c.cut = 1;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#42f0ff', size: 0.09, grow: 6.5, life: 0.36, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#ff38b8', size: 0.075, grow: 5.5, life: 0.44, speed: 0, up: 0, add: true, wait: 0.03 });
        emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ff38b8', '#42f0ff'], size: 0.055, grow: 0.48, life: 0.48, speed: 2.8, up: 0.8, drag: 2.2, add: true, spin: 10 });
      }, [p.x, 0.72, p.z], 2);
    }
    // 바람에 팽이처럼 두 바퀴 빙글 → 0.88 털썩!
    const sp = ease(lin(e, NEO.spin0, NEO.sit));
    ch.body.rotation.y = sp * Math.PI * 4 * (1 - lin(e, c.D - 0.16, c.D));
    const sk = lin(e, NEO.sit, NEO.sit + 0.14);
    const bounce = e > NEO.sit + 0.14 ? 0.03 * Math.sin(lin(e, NEO.sit + 0.14, NEO.sit + 0.42) * Math.PI) : 0;
    ch.body.position.y += -0.22 * sk * sk + bounce;
    ch.body.rotation.x = -0.26 * ease(lin(e, NEO.sit, NEO.sit + 0.28)) * (1 - lin(e, c.D - 0.25, c.D));
    if (e >= NEO.sit && !c.sat) {
      c.sat = true;
      fx.hit((emit) => emit({ tex: 'puff', n: 7, color: '#f2b8ff', size: 0.08, grow: 2.3, life: 0.62, speed: 1.0, up: 0.18, drag: 3, alpha: 0.68 }), [p.x, 0.05, p.z], 2);
    }
    // 내 화면: 양옆 네온 속도선 + 보케 비네트 + '› › ›' 깜빡이 촤악!
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'none'; o.neon.style.display = 'block'; o.met.style.display = 'none';
        const fk = lin(e, NEO.pass0, NEO.spin0) * (1 - lin(e, c.D - 0.45, c.D));
        o.nv.style.opacity = fk.toFixed(2);
        o.nlines.style.opacity = (fk * 0.85).toFixed(2);
        o.nlines.style.transform = `translateX(${((e * 180) % 24 - 12).toFixed(1)}vw)`;
        const bl = Math.floor(e * 14) % 2 === 0 ? 1 : 0.3;
        o.nbl.style.opacity = (fk * bl).toFixed(2);
      }
    }
  }
  // ☄️ 별의 심판 마무리(안 A): 발밑 그림자 급확대 → 하늘에서 불타는 거대 3D 운석 직격 '콰과광!!' → 크레이터 안에서 그을린 채 뻗음
  function meteor(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    metRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);

    const dropK = lin(e, MET.drop, MET.impact);
    const hit = e >= MET.impact;
    // 발밑 그림자: 상대를 통째로 집어삼키듯 칠흑같이 빠르게 커짐
    metShadow.visible = !c.me && e >= MET.drop && !hit;
    if (metShadow.visible) {
      const sc = 0.2 + 1.25 * dropK * dropK;
      metShadow.scale.setScalar(sc);
      metShadow.material.opacity = 0.35 + 0.55 * dropK;
    }
    // 하늘에서 초거대 흑요석 운석이 묵직하게 급강하 → 직격 후 크레이터에 잠시 꽂혀 짓누름!
    const embedFade = 1 - lin(e, MET.impact + 0.45, c.D - 0.35);
    metDrop.visible = !c.me && e >= MET.drop && embedFade > 0.02;
    if (metDrop.visible) {
      if (!hit) {
        metDrop.position.set(0, 7.2 * (1 - dropK * dropK) + 0.65, 0);
        metDrop.scale.setScalar(1);
        metRock.rotation.x += dt * 2.2; metRock.rotation.y += dt * 1.6; // 무거울수록 천천히!
        metFlame.visible = true;
      } else {
        metDrop.position.set(0, 0.35 * embedFade, 0);
        metDrop.scale.setScalar(Math.max(0.01, 0.92 * embedFade));
        metFlame.visible = false;
      }
    }
    // 직격 순간! 대폭발 + 크레이터 + 파편 비산
    if (hit && !c.smashed) {
      c.smashed = true;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.18, grow: 12.5, life: 0.38, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#ff4810', size: 0.14, grow: 10.2, life: 0.54, speed: 0, up: 0, add: true, wait: 0.025 });
        emit({ tex: 'ring', n: 1, color: '#a826ff', size: 0.11, grow: 8.4, life: 0.62, speed: 0, up: 0, add: true, wait: 0.05 });
        emit({ tex: 'star4', n: 24, color: ['#ffffff', '#ffbe48', '#ff380c', '#c842ff'], size: 0.082, grow: 0.72, life: 0.6, speed: 4.5, up: 1.8, g: 5, add: true, spin: 8 });
        emit({ tex: 'puff', n: 14, color: '#24141c', size: 0.18, grow: 3.2, life: 1.05, speed: 2.0, up: 1.0, drag: 2.2, alpha: 0.82 });
      }, [p.x, 0.55, p.z], 2);
    }
    metCrater.visible = hit;
    if (metCrater.visible) {
      const fade = 1 - lin(e, c.D - 0.45, c.D);
      metCrater.scale.setScalar(back(lin(e, MET.impact, MET.impact + 0.14)));
      metCrater.material.opacity = fade;
    }
    // 흩어지는 암석 파편 6개
    const dtHit = e - MET.impact;
    for (const d of metDebris) {
      d.m.visible = !c.me && hit && dtHit < 1.15;
      if (d.m.visible) {
        const y = Math.max(0.08, 0.45 + d.vy * dtHit - 4.8 * dtHit * dtHit);
        d.m.position.set(d.vx * dtHit, y, d.vz * dtHit);
        d.m.rotation.x += dt * 3; d.m.rotation.z += dt * 2.5;
        d.m.scale.setScalar(Math.max(0.01, 1 - lin(dtHit, 0.7, 1.15)));
      }
    }
    // 맞은 캐릭터: 크레이터 한가운데 납작 뻗고 검은 연기 모락모락!
    if (hit) {
      const sk = lin(e, MET.impact, MET.impact + 0.12);
      const recover = 1 - lin(e, c.D - 0.28, c.D);
      ch.body.position.y += -0.34 * sk * recover;
      ch.body.rotation.x = -0.42 * ease(sk) * recover;
      if (e - c.flk > 0.16 && e < c.D - 0.3) {
        c.flk = e;
        fx.hit((emit) => emit({ tex: 'puff', n: 1, color: '#2b1b24', size: 0.1, grow: 2.5, life: 0.72, speed: 0.2, up: 0.7, g: -0.2, alpha: 0.65 }), [p.x, 0.82, p.z], 2);
      }
    }
    // 내 화면: 그림자로 시야가 어두워지다 초거대 운석이 화면 100%를 덮으며 돌진 → 방사형 균열 + 핏빛·칠흑 비네트 + 섬광!
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'none'; o.neon.style.display = 'none'; o.met.style.display = 'block'; o.tri.style.display = 'none';
        const rockShow = e >= MET.drop && !hit;
        o.mrock.style.opacity = rockShow ? '1' : '0';
        if (rockShow) {
          const sc = 0.22 + 3.1 * dropK * dropK;
          o.mrock.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)}) rotate(${(dropK * 55).toFixed(1)}deg)`;
        }
        const fade = 1 - lin(e, c.D - 0.5, c.D);
        o.mcr.style.opacity = hit ? fade.toFixed(2) : '0';
        o.mv.style.boxShadow = hit
          ? 'inset 0 0 34vh rgba(12,2,8,.92), inset 0 0 18vh rgba(255,66,18,.82)'
          : 'inset 0 0 42vh rgba(6,2,12,.94)';
        o.mv.style.opacity = hit ? fade.toFixed(2) : (0.35 + dropK * 0.62).toFixed(2);
        o.mfl.style.opacity = hit ? (0.94 * (1 - lin(e, MET.impact, MET.impact + 0.26))).toFixed(2) : '0';
      }
    }
  }
  // △ 결계 : 삼위일체 마무리(안 A): 발밑 삼각 결계 + 보라 빛 기둥 3개 봉인 → 찌릿 충격 → 결계 파열 + 머리 위 별 빙빙(기절) + 털썩!
  function triangle(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    triRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);

    const sealed = e >= TRI.seal && e < TRI.burst;
    const bursted = e >= TRI.burst;
    // 발밑 삼각 결계 마법진
    triFloor.visible = e >= TRI.seal;
    if (triFloor.visible) {
      const sk = back(lin(e, TRI.seal, TRI.seal + 0.2));
      const fade = 1 - lin(e, TRI.burst, TRI.burst + 0.45);
      triFloor.scale.setScalar(Math.max(0.01, sk));
      triFloor.rotation.z = e * 2.2;
      triFloor.material.opacity = Math.max(0, fade);
    }
    // 3개의 보라 빛 기둥: 솟아올라 상대를 가둠 → 0.92 파열!
    const pilH = back(lin(e, TRI.seal, TRI.seal + 0.22));
    triPilMat.opacity = sealed ? 0.72 : 0;
    for (let i = 0; i < 3; i++) {
      triPillars[i].visible = !c.me && sealed;
      if (triPillars[i].visible) {
        const a = (i / 3) * Math.PI * 2 + e * 1.4;
        triPillars[i].position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
        triPillars[i].scale.set(1, Math.max(0.01, pilH), 1);
      }
    }
    // 0.48~0.92 결계 안에서 찌릿 떨림 + 보라 스파크
    if (e >= TRI.shock && e < TRI.burst) {
      p.x += Math.sin(e * 85) * 0.022;
      if (e - c.flk > 0.1) {
        c.flk = e;
        fx.hit((emit) => emit({ tex: 'star4', n: 3, color: ['#ffffff', '#e8a8ff', '#a855f7'], size: 0.045, grow: 0.4, life: 0.35, speed: 1.6, up: 0.5, add: true, spread: 0.35, spin: 10 }), [p.x, 0.85, p.z], 2);
      }
    }
    // 0.92 결계 파열!
    if (bursted && !c.smashed) {
      c.smashed = true;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.12, grow: 8.5, life: 0.34, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#d46bff', size: 0.09, grow: 6.8, life: 0.46, speed: 0, up: 0, add: true, wait: 0.03 });
        emit({ tex: 'star4', n: 14, color: ['#ffffff', '#e8a8ff', '#ffe84d'], size: 0.055, grow: 0.5, life: 0.48, speed: 3.0, up: 0.9, drag: 2.2, add: true, spin: 10 });
      }, [p.x, 0.85, p.z], 2);
    }
    // 0.92~1.9 머리 위 노란 별 3개 빙빙(기절) + 털썩 주저앉음!
    const recover = 1 - lin(e, c.D - 0.25, c.D);
    if (bursted) {
      const sk = lin(e, TRI.burst, TRI.burst + 0.16);
      ch.body.position.y += -0.24 * sk * sk * recover;
      ch.body.rotation.x = -0.26 * ease(sk) * recover;
    }
    for (let i = 0; i < 3; i++) {
      stunStars[i].visible = !c.me && bursted;
      if (stunStars[i].visible) {
        const a = (i / 3) * Math.PI * 2 + e * 6.5;
        stunStars[i].position.set(Math.cos(a) * 0.32, 1.38 + Math.sin(a * 2) * 0.04, Math.sin(a) * 0.32);
        stunStars[i].rotation.y += dt * 7;
        stunStars[i].scale.setScalar(Math.max(0.01, recover));
      }
    }
    // 내 화면: 보라 △ 결계 프레임이 조여들다 파열!
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0'; o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'none'; o.neon.style.display = 'none'; o.met.style.display = 'none'; o.tri.style.display = 'block';
        const fade = 1 - lin(e, c.D - 0.45, c.D);
        o.tv.style.opacity = (lin(e, TRI.seal, TRI.seal + 0.2) * fade).toFixed(2);
        const sc = sealed ? 1.35 - 0.42 * ease(lin(e, TRI.seal, TRI.burst)) : 0.93 + 0.65 * lin(e, TRI.burst, TRI.burst + 0.28);
        o.tframe.style.opacity = (sealed ? 0.92 : Math.max(0, 1 - lin(e, TRI.burst, TRI.burst + 0.3))).toFixed(2);
        o.tframe.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)}) rotate(${(e * 35).toFixed(1)}deg)`;
        o.tfl.style.opacity = bursted ? (0.8 * (1 - lin(e, TRI.burst, TRI.burst + 0.24))).toFixed(2) : '0';
      }
    }
  }
  // 🤫 블랙아웃 마무리: 상대 위 스포트라이트 '탁! 탁! 탁!' 꺼짐 → 어둠 속 눈 2개 깜빡 + 땀방울 → 점등(이미 털썩!)
  function blackout(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    boRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);

    const step = e < BO.off[0] ? 0 : e < BO.off[1] ? 0.34 : e < BO.off[2] ? 0.68 : e < BO.on ? 0.94 : 0;
    const onFade = e >= BO.on ? Math.max(0, 1 - lin(e, BO.on, BO.on + 0.18)) : 1;
    const shadeOp = e < BO.on ? step : 0.94 * onFade;
    boShade.visible = boFloor.visible = !c.me && shadeOp > 0.01;
    boShadeMat.opacity = shadeOp * 0.9;
    boFloorMat.opacity = shadeOp * 0.72;

    // 어둠 속 진홍 수평 균열 + 눈 없는 반사 동글이 안경 번쩍!
    const inDark = e >= BO.off[2] && e < BO.on;
    boEyes.visible = boSweat.visible = !c.me && inDark;
    if (inDark) {
      const k = ease(lin(e, BO.off[2], BO.off[2] + 0.16));
      boSweat.position.set(0, 1.12, 0);
      boSweat.scale.set(1.15 * k, 0.24 * k, 1);
      boSweat.material.opacity = 0.9 * k;
      boEyes.position.set(0, 1.14, 0);
      boEyes.scale.set(0.54 * k, 0.236 * k, 1);
      boEyes.material.opacity = k;
    }
    // 불 켜지면 이미 털썩 주저앉아 있음!
    const recover = 1 - lin(e, c.D - 0.25, c.D);
    if (e >= BO.sit) {
      const sk = lin(e, BO.sit, BO.sit + 0.08);
      ch.body.position.y += -0.24 * sk * sk * recover;
      ch.body.rotation.x = -0.24 * ease(sk) * recover;
    }
    if (e >= BO.on && !c.sat) {
      c.sat = true;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#ff2448', size: 0.1, grow: 7.2, life: 0.36, speed: 0, up: 0, add: true });
        emit({ tex: 'puff', n: 6, color: '#2a0810', size: 0.075, grow: 2.2, life: 0.55, speed: 0.85, up: 0.2, drag: 3, alpha: 0.6 });
      }, [p.x, 0.08, p.z], 2);
    }
    // 내 화면: 잠시 어두워지며 빛나는 동글이 안경 실루엣 + '쉿'
    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0';
        o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'none'; o.neon.style.display = 'none'; o.met.style.display = 'none'; o.tri.style.display = 'none'; o.inc.style.display = 'none';
        o.bo.style.display = 'block';
        const vOp = e < BO.on ? Math.min(1, step) : 1 - lin(e, BO.on, BO.on + 0.36);
        o.bov.style.opacity = vOp.toFixed(2);
        const gOp = e >= BO.off[1] && e < BO.on + 0.2 ? Math.min(lin(e, BO.off[1], BO.off[2] + 0.1), 1 - lin(e, BO.on, BO.on + 0.2)) : 0;
        o.bogl.style.opacity = gOp.toFixed(2);
        o.bosh.style.opacity = (e >= 0.42 && e < BO.on + 0.2 ? Math.min(lin(e, 0.42, 0.56), 1 - lin(e, BO.on, BO.on + 0.2)) : 0).toFixed(2);
      }
    }
  }

  // 🌀 종말의 인커전 마무리: 발밑 에메랄드 마법진 전개 → 머리 위 차원 균열 → 에메랄드 마력 광선 직격 → 차원 파편 + 털썩!
  function incursion(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    incRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);

    const fOut = 1 - lin(e, c.D - 0.38, c.D);
    incFloor.visible = !c.me;
    incFloor.scale.setScalar((0.2 + 0.9 * ease(lin(e, 0, 0.26))) * Math.max(0.01, fOut));
    incFloor.rotation.z = e * 2.6;
    incFloorMat.opacity = 0.9 * fOut;

    const rK = e < 0.2 ? 0 : e < 1.05 ? ease(lin(e, 0.2, 0.38)) : 1 - lin(e, 1.05, 1.25);
    incRift.visible = !c.me && rK > 0.01;
    incRift.scale.set(1.65 * rK, 0.48 * rK, 1);
    incRift.material.opacity = rK;

    const bK = e < 0.42 ? 0 : e < 0.92 ? Math.min(1, lin(e, 0.42, 0.5)) : 1 - lin(e, 0.92, 1.08);
    incBeam.visible = !c.me && bK > 0.01;
    incBeam.scale.set(0.75 + 0.35 * Math.sin(e * 48), 1, 0.75 + 0.35 * Math.sin(e * 48));
    incBeamMat.opacity = 0.84 * bK;

    if (e >= 0.42 && e < 0.92) {
      ch.body.position.x = Math.sin(e * 90) * 0.035;
    } else {
      ch.body.position.x = 0;
    }
    if (e >= 0.45 && !c.sat) {
      c.sat = true;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#00ff7f', size: 0.1, grow: 7.6, life: 0.4, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#ff2a4b', size: 0.08, grow: 6.2, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
        emit({ tex: 'star4', n: 14, color: ['#ffffff', '#00ff7f', '#ff2a4b'], size: 0.055, grow: 0.5, life: 0.55, speed: 3.1, up: 1.5, g: 3, add: true, spin: 10 });
      }, [p.x, 0.85, p.z], 2);
    }
    const recover = 1 - lin(e, c.D - 0.25, c.D);
    if (e >= 0.86) {
      const sk = lin(e, 0.86, 0.96);
      ch.body.position.y += -0.25 * sk * sk * recover;
      ch.body.rotation.x = -0.25 * ease(sk) * recover;
    }

    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0';
        o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'none'; o.neon.style.display = 'none'; o.met.style.display = 'none'; o.tri.style.display = 'none'; o.bo.style.display = 'none'; o.pri.style.display = 'none';
        o.inc.style.display = 'block';
        const fade = e < 1.25 ? Math.min(1, lin(e, 0, 0.16)) : 1 - lin(e, 1.25, 1.68);
        o.incv.style.opacity = fade.toFixed(2);
        o.inccr.style.opacity = (e >= 0.1 ? fade : 0).toFixed(2);
        const gOp = e >= 0.22 && e < 1.48 ? Math.min(lin(e, 0.22, 0.36), 1 - lin(e, 1.22, 1.48)) : 0;
        o.incgl.style.opacity = gOp.toFixed(2);
        o.incsh.style.opacity = (e >= 0.38 && e < 1.48 ? Math.min(lin(e, 0.38, 0.52), 1 - lin(e, 1.22, 1.48)) : 0).toFixed(2);
      }
    }
    void dt;
  }

  // 👁️ 파이널 프리즘 버스터 마무리: 가는 진홍 예고선 조준 → 거대 황금·진홍·순백 일직선 광선 관통 → 털썩!
  function prism(c, e, dt, cam) {
    const ch = c.char, p = ch.group.position;
    priRoot.position.set(p.x, 0, p.z);
    if (cam && !c.me) pullCam(c, e, p);

    const aK = e < 0.38 ? Math.min(1, lin(e, 0, 0.14)) : 0;
    priAim.visible = !c.me && aK > 0.01;
    priAimMat.opacity = aK * (0.7 + 0.3 * Math.sin(e * 48));

    const bK = e < 0.38 ? 0 : e < 0.94 ? Math.min(1, lin(e, 0.38, 0.46)) : 1 - lin(e, 0.94, 1.14);
    priBeamOuter.visible = priBeamCore.visible = !c.me && bK > 0.01;
    const pulse = 0.85 + 0.28 * Math.sin(e * 58);
    priBeamOuter.scale.set(pulse * bK, 1, pulse * bK);
    priBeamCore.scale.set(pulse * bK, 1, pulse * bK);
    priBeamOuterMat.opacity = 0.85 * bK;
    priBeamCoreMat.opacity = 0.98 * bK;

    if (e >= 0.38 && e < 0.94) {
      ch.body.position.x = Math.sin(e * 95) * 0.04;
    } else {
      ch.body.position.x = 0;
    }
    if (e >= 0.4 && !c.sat) {
      c.sat = true;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 8.2, life: 0.38, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#ffd84d', size: 0.085, grow: 6.6, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
        emit({ tex: 'star4', n: 16, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.058, grow: 0.52, life: 0.56, speed: 3.3, up: 1.5, g: 3, add: true, spin: 10 });
      }, [p.x, 0.85, p.z], 2);
    }
    const recover = 1 - lin(e, c.D - 0.25, c.D);
    if (e >= 0.86) {
      const sk = lin(e, 0.86, 0.96);
      ch.body.position.y += -0.25 * sk * sk * recover;
      ch.body.rotation.x = -0.25 * ease(sk) * recover;
    }

    if (c.me) {
      const o = overlay();
      if (o) {
        o.style.display = 'block'; o.fr.style.opacity = '0'; o.cr.style.opacity = '0';
        o.sam.style.display = 'none'; o.west.style.display = 'none'; o.bak.style.display = 'none'; o.fish.style.display = 'none'; o.neon.style.display = 'none'; o.met.style.display = 'none'; o.tri.style.display = 'none'; o.bo.style.display = 'none'; o.inc.style.display = 'none';
        o.pri.style.display = 'block';
        const hitK = e < 0.38 ? 0 : e < 1.18 ? Math.min(1, lin(e, 0.38, 0.48)) : 1 - lin(e, 1.18, 1.65);
        o.priv.style.opacity = (hitK * 0.92).toFixed(2);
        const beamOp = e < 0.38 ? Math.min(1, lin(e, 0.04, 0.16)) * 0.85 : hitK;
        const beamSy = e < 0.38 ? 0.035 + 0.02 * Math.sin(e * 48) : 0.08 + 1.25 * ease(lin(e, 0.38, 0.54));
        o.prigl.style.opacity = beamOp.toFixed(2);
        o.prigl.style.transform = `scaleY(${beamSy.toFixed(3)})`;
        const rk = lin(e, 0.38, 1.05);
        o.prish.style.opacity = (e >= 0.38 && rk < 1 ? (1 - rk) * 0.92 : 0).toFixed(2);
        o.prish.style.transform = `scale(${(0.3 + rk * 2.2).toFixed(3)})`;
      }
    }
    void dt;
  }

  return {
    get active() { return !!cur; },
    // kind: 연출 id, char: 못 받은 사람 캐릭터, me: 내 캐릭터인가, now: 지금(초, 어떤 시계든 frame과 같게)
    start(kind, { char, me, now }) {
      if (!FINISH[kind] || !char) return;
      if (cur) this.stop();
      cur = { kind, char, me, t: now, D: FINISH[kind], smashed: false, flk: 0, cut: 0, sat: false, hat: null };
      root.visible = true;
      if (ui) { ui.sam.style.display = 'none'; ui.west.style.display = 'none'; ui.bak.style.display = 'none'; ui.fish.style.display = 'none'; ui.neon.style.display = 'none'; ui.met.style.display = 'none'; ui.tri.style.display = 'none'; ui.bo.style.display = 'none'; ui.inc.style.display = 'none'; ui.pri.style.display = 'none'; }
      incRoot.visible = priRoot.visible = false;
      if (kind === 'samurai') {
        samRoot.visible = true; westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const h = char.hatAt;
        if (h && h.children.some((o) => o.visible)) cur.hat = { o: h, p: h.position.clone(), r: h.rotation.clone() };
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'western') {
        westRoot.visible = true; samRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'bakery') {
        bakRoot.visible = true; samRoot.visible = westRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'fishing') {
        fishRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'neon') {
        neonRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'meteor') {
        metRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'triangle') {
        triRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'blackout') {
        boRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'incursion') {
        incRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      if (kind === 'prism') {
        priRoot.visible = true; samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = block.visible = floor.visible = false;
        const p = char.group.position;
        sfx?.(kind, [p.x, 0.8, p.z]);
        return;
      }
      samRoot.visible = westRoot.visible = bakRoot.visible = fishRoot.visible = neonRoot.visible = metRoot.visible = triRoot.visible = boRoot.visible = false;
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
      if (c.kind === 'fishing') { fishing(c, e, dt, cam); return; }
      if (c.kind === 'neon') { neon(c, e, dt, cam); return; }
      if (c.kind === 'meteor') { meteor(c, e, dt, cam); return; }
      if (c.kind === 'triangle') { triangle(c, e, dt, cam); return; }
      if (c.kind === 'blackout') { blackout(c, e, dt, cam); return; }
      if (c.kind === 'incursion') { incursion(c, e, dt, cam); return; }
      if (c.kind === 'prism') { prism(c, e, dt, cam); return; }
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

// 🏠 '우리 집 고양이로'를 누른 순간 (docs/dev/cutscene.md 4-5장, 약 2.6초): 현관문이 열림 → 고양이가 종종 뛰어와 폴짝 → 화면에 볼을 비비고 하트
// 내 고양이 창(myCats.js) 안에서만 돎 · 그림판은 창의 사진용 렌더러를 잠깐 빌림(크기·바탕 되돌려 줌) · 아무 데나 누르면 넘김
import * as THREE from 'three';
import { KIT } from '../fishing/models.js';
import { COATS } from './models.js';
import { HOP_T, LEN, makeNewCat, mixPose, poseOf } from './newCat.js';
import { playDoor, playMeow } from '../../audio.js';
import { noIcon } from '../../ui/nearPin.js';

const RUN0 = 0.3, RUN1 = 1.15, HOP = 0.32, RUB = 1.4, END = 2.75, FADE = 0.22; // 초: 뛰기 시작 · 다 옴(마지막 HOP초는 폴짝) · 비비기 · 끝 · 걷히는 시간
const DOOR = { x: -0.42, z: -2.3, w: 0.98, h: 1.62 };
const cl = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), back = (k) => { k = cl(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
const css = document.createElement('style');
css.textContent = `
#mycats .hcut { position: absolute; inset: 0; z-index: 5; border-radius: inherit; overflow: hidden; background: #f6dfb8; opacity: 0; transition: opacity ${FADE}s; cursor: pointer; }
#mycats .hcut.on { opacity: 1; }
#mycats .hcut canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#mycats .hcut p { position: absolute; left: 50%; top: 7%; margin: 0; padding: 9px 20px 10px; border-radius: 99px; background: #fffaf0; color: #2b3350; font: 400 clamp(18px, 5vw, 23px) Jua, sans-serif; white-space: nowrap; box-shadow: 0 6px 18px rgba(90,50,20,.22); transform: translateX(-50%) scale(0); }
#mycats .hcut p.on { transform: translateX(-50%) scale(1); transition: transform .32s cubic-bezier(.3,1.6,.5,1); }
`;
document.head.appendChild(css);

const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const subj = (n) => n + ((n.charCodeAt(n.length - 1) - 0xac00) % 28 ? '이' : '가'); // 샴이 · 치즈가

function room() {
  const scene = new THREE.Scene(), T = KIT.toon, cam = new THREE.PerspectiveCamera(34, 1, 0.05, 30);
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0xd2ab86, 1.7)); const sun = new THREE.DirectionalLight(0xfff2dc, 1.8); sun.position.set(1.6, 3, 4); scene.add(sun);
  const box = (c, w, h, d, x, y, z, p = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), T(c)); m.position.set(x, y, z); p.add(m); return m; };
  const { x, z, w, h } = DOOR, L = x - w / 2, R = x + w / 2;
  for (let i = 0; i < 15; i++) box([0xcf9763, 0xc68d59, 0xd49f6c][i % 3], 0.395, 0.06, 6, (i - 7) * 0.4, -0.03, 0.6); // 마루
  box(0xf7e6c6, L + 4, 3.6, 0.1, (L - 4) / 2, 1.8, z); box(0xf7e6c6, 4 - R, 3.6, 0.1, (R + 4) / 2, 1.8, z); box(0xf7e6c6, w, 3.6 - h, 0.1, x, (h + 3.6) / 2, z); // 벽 (문 자리는 비움)
  box(0xfffaf0, L + 4, 0.16, 0.14, (L - 4) / 2, 0.08, z); box(0xfffaf0, 4 - R, 0.16, 0.14, (R + 4) / 2, 0.08, z);
  for (const s of [L - 0.05, R + 0.05]) box(0xfffaf0, 0.1, h + 0.1, 0.18, s, (h + 0.1) / 2, z); box(0xfffaf0, w + 0.2, 0.1, 0.18, x, h + 0.05, z);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9, h * 1.35), new THREE.MeshBasicMaterial({ map: tex(128, 160, (c, a, b) => { const g = c.createLinearGradient(0, 0, 0, b); g.addColorStop(0, '#6f8fcb'); g.addColorStop(0.7, '#cfdcf6'); c.fillStyle = g; c.fillRect(0, 0, a, b); c.fillStyle = '#f4f8ff'; c.beginPath(); c.ellipse(40, 150, 90, 38, 0, 0, 7); c.ellipse(118, 152, 60, 30, 0, 0, 7); c.fill(); for (let i = 0; i < 34; i++) { c.beginPath(); c.arc((i * 47) % a, (i * 83) % b, 1 + (i % 3) * 0.6, 0, 7); c.fill(); } }) })); out.position.set(x, h * 0.6, z - 0.7); scene.add(out);
  const leaf = new THREE.Group(); leaf.position.set(L, 0, z + 0.02); scene.add(leaf); box(0x9cc1b8, w, h, 0.07, w / 2, h / 2, 0, leaf); for (const y of [0.3, 0.72]) box(0x8ab3a9, w * 0.62, h * 0.3, 0.03, w / 2, h * y, 0.035, leaf); box(0xf2c14e, 0.08, 0.08, 0.1, w * 0.86, h * 0.5, 0.06, leaf);
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.03, 36), T(0xe2705c)); mat.position.set(0.05, 0.012, 0.35); mat.scale.z = 0.75; scene.add(mat); const in2 = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.034, 36), T(0xf7e6c6)); in2.position.copy(mat.position); in2.scale.z = 0.75; scene.add(in2);
  box(0xb07a4a, 0.34, 0.3, 0.3, 1.12, 0.15, z + 0.35); const leafy = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), T(0x6fb35a)); leafy.position.set(1.12, 0.55, z + 0.35); scene.add(leafy); // 화분
  const fr = box(0xb07a4a, 0.62, 0.5, 0.05, 1.1, 1.62, z + 0.07); box(0xfffaf0, 0.52, 0.4, 0.05, 1.1, 1.62, z + 0.085); const hm = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.13, 4), T(0xe0533c)); hm.rotation.y = Math.PI / 4; hm.scale.z = 0.2; hm.position.set(1.1, 1.72, z + 0.12); scene.add(hm); box(0x7fbfa8, 0.18, 0.15, 0.02, 1.1, 1.58, z + 0.12); fr.name = 'home-pic'; // 집 그림 액자
  const ht = tex(96, 96, (c) => { c.fillStyle = '#ff6f98'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); c.moveTo(48, 80); c.bezierCurveTo(-8, 42, 18, 6, 48, 32); c.bezierCurveTo(78, 6, 104, 42, 48, 80); c.stroke(); c.fill(); });
  const hearts = Array.from({ length: 9 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ht, transparent: true, depthTest: false })); s.visible = false; s.renderOrder = 5; scene.add(s); return s; });
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.26, 24), new THREE.MeshBasicMaterial({ color: 0x5a3416, transparent: true, opacity: 0.22, depthWrite: false })); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  return { scene, cam, leaf, hearts, sh };
}

export function createHomeCut(box, ren) {
  let R = null, live = null;
  function frame(L, t) {
    const { m } = L, u = m.userData, run = cl((t - RUN0) / (RUN1 - RUN0)), k = run < 1 ? run : 1, rub = cl((t - RUB) / 0.25);
    R.leaf.rotation.y = -1.9 * back(t / 0.42);
    // 문 → 러그: 살짝 휘어서 뛰어와 마지막에 폴짝 앞으로
    const s = k * (0.55 + 0.45 * k), x = DOOR.x * (1 - s) + Math.sin(s * Math.PI) * 0.26, z = DOOR.z - 0.25 + s * (1.12 - DOOR.z + 0.25), h = cl((t - (RUN1 - HOP)) / HOP), sway = Math.sin((t - RUB) * 5.6) * rub;
    const nx = DOOR.x * (1 - s - 0.02) + Math.sin((s + 0.02) * Math.PI) * 0.26;
    // 시간만으로 정하는 자세(처음 준비 그리기 때 시각을 되감으므로): 서기 → 꼬리 세우고 뛰기 → 폴짝 → 볼 비비기
    const hopU = HOP_T[0] + ((t - (RUN1 - HOP)) / HOP) * (HOP_T[1] - HOP_T[0]);
    let p = mixPose(poseOf('stand', t), poseOf('come', t * 1.9), cl((t - RUN0) / 0.12)); if (hopU > 0) p = mixPose(p, poseOf('hop', t, Math.min(hopU, LEN.hop - 0.001)), cl(hopU / 0.1)); p = mixPose(p, poseOf('pet', t), cl((t - RUB + 0.1) / 0.25));
    if (rub) { p = { ...p, head: [...p.head] }; p.head[0] += sway * 0.05; p.head[4] += sway * 0.28; p.head[5] -= sway * 0.34; }
    u.pose(p);
    m.visible = t > 0.12; m.position.set(x + sway * 0.055, Math.sin(h * Math.PI) * 0.34 + (h <= 0 && run > 0 ? Math.abs(Math.sin(t * 13)) * 0.05 : 0), z + rub * 0.12);
    m.rotation.set(0, run < 1 ? Math.atan2(nx - x, 0.09) * (1 - h) : -sway * 0.3, -sway * 0.05);
    const land = cl((t - RUN1) / 0.2), sq = land > 0 && land < 1 ? Math.sin(land * Math.PI) * 0.13 : 0; m.scale.set(1 + sq, 1 - sq, 1 + sq);
    R.sh.position.set(m.position.x, 0.034, m.position.z); R.sh.scale.setScalar(1 - Math.sin(h * Math.PI) * 0.35); R.sh.visible = m.visible;
    R.hearts.forEach((q, i) => { const p = (t - RUB - 0.1 - i * 0.11) / 0.95, on = p > 0 && p < 1; q.visible = on; if (!on) return; const a = (i % 2 ? 1 : -1) * (0.3 + (i % 3) * 0.13); q.position.set(x + a * (0.75 + p * 0.45) + Math.sin(p * 6 + i) * 0.03, 0.55 + (i % 4) * 0.08 + p * 0.62, z + 0.1); q.scale.setScalar((0.13 + (i % 3) * 0.035) * back(p * 4)); q.material.opacity = 1 - cl((p - 0.65) / 0.35); });
    const c = ease(cl(t / 1.5)), wide = Math.max(1, 0.82 / R.cam.aspect); R.cam.position.set(0.12 * (1 - c), 1.0 - 0.18 * c, 1.12 + (2.65 - 0.4 * c) * wide); R.cam.lookAt(0, 0.62 - 0.02 * c, 0.6); // 살짝 다가감
    ren.render(R.scene, R.cam);
  }
  function end() {
    const L = live; if (!L) return; live = null; cancelAnimationFrame(L.raf); L.el.classList.remove('on');
    setTimeout(() => { L.el.remove(); }, FADE * 1000 + 30); R.scene.remove(L.m);
    ren.setPixelRatio(L.keep[2]); L.img(); ren.setSize(L.keep[0], L.keep[1], false); L.done();
  }
  function play(id, wear, name) {
    end(); R ||= room();
    return new Promise((done) => {
      const el = document.createElement('div'), p = document.createElement('p'), v = new THREE.Vector2(), cv = ren.domElement, w = box.clientWidth, h = box.clientHeight; el.className = 'hcut'; p.textContent = noIcon(`🏠 ${subj(name)} 우리 집에 왔어요!`); el.append(cv, p); box.appendChild(el);
      ren.getSize(v); const m = makeNewCat(id); m.userData.wear(wear || {}); R.scene.add(m);
      const L = live = { el, m, done, raf: 0, keep: [v.x, v.y, ren.getPixelRatio()], img() { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); cv.replaceWith(c); } }; // img = 걷히는 동안 마지막 그림 (그림판은 바로 돌려줌)
      ren.setPixelRatio(Math.min(devicePixelRatio, 1.5)); ren.setSize(w, h, false); ren.setClearColor(0xf6dfb8, 1); R.cam.aspect = w / h; R.cam.updateProjectionMatrix();
      el.addEventListener('click', (e) => { e.stopPropagation(); end(); });
      m.visible = true; frame(L, 1.6); frame(L, 0); // 처음 그릴 준비를 먼저 (시계는 그다음부터)
      let t = 0, last = 0, cue = 0, from = 0; const C = COATS[id].meow; el.offsetWidth; el.classList.add('on'); playDoor(true);
      const tick = (now) => { if (live !== L) return; from ||= now; t += last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (cue < 1 && t > 0.35) { cue = 1; playMeow('hi', C); } if (cue < 2 && t > RUB) { cue = 2; playMeow('happy', C); p.classList.add('on'); } if (t >= END || now - from > 5000) { // 아주 느린 기기도 5초 넘게 안 붙잡음
        end(); return; } frame(L, t); L.raf = requestAnimationFrame(tick); };
      L.raf = requestAnimationFrame(tick);
    });
  }
  return { play, end, get on() { return !!live; }, debug: (t) => live && (cancelAnimationFrame(live.raf), frame(live, t)) };
}

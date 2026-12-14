// 💫 전설 스매시 '마무리 장면' (smash-legend.md 2·5장 ③): 전설 스매시를 받는 사람이 못 받으면(놓침 = 'miss')
// 점수가 난 뒤 다음 서브까지 남는 시간(혼자 하기 약 1.9초 · 경기 약 2.3초) 안에서 그 사람에게 짧은 장면. 보기만 다름(시간·판정 그대로).
//   winter ❄️ 영원한 겨울 — 발밑부터 얼음 덩어리가 솟아 꽁꽁 갇힘 → 부르르 → 쩍쩍 금 → 와장창 깨지고 덜덜 떪
// 🖥️ 노트북 대비: 소품은 처음에 한 번만 만들고 보였다 숨겼다만 함 (얼음 덩어리 1 + 금 1 + 조각 10 + 바닥 서리 1)
import * as THREE from 'three';
import { canvasTex } from './util.js';

export const FINISH = { winter: 1.9 }; // 연출 id → 길이(초). 다음 서브 전에 끝나게 1.9초 이하

const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const rnd = (a, b) => a + Math.random() * (b - a);
// ❄️ 시간표: 0~0.28 얼어붙음 → 0.9 부르르 → 1.15 금 → 1.38 와장창 → 덜덜
const FT = { freeze: 0.28, shiver: 0.9, crack: 1.15, smash: 1.38 };
const BW = 0.74, BH = 1.62; // 얼음 덩어리 크기 (캐릭터: 머리 꼭대기 약 1.33m)

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createSmashFinish(scene, camera, fx, sfx) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tD = new THREE.Vector3();
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noFocus = true;
  scene.add(root);

  // 얼음 덩어리: 꼭짓점을 조금씩 흔든 상자(울퉁불퉁) + 반투명 + 하얀 모서리
  const geo = new THREE.BoxGeometry(BW, BH, BW, 2, 3, 2);
  { const p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.035; v.x += Math.sin(v.y * 9 + v.z * 5) * k; v.z += Math.sin(v.y * 7 + v.x * 6) * k; v.y += Math.sin(v.x * 8) * k * 0.6; p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); }
  geo.translate(0, BH / 2, 0); // 바닥에서 위로 자람
  const iceMat = new THREE.MeshStandardMaterial({ color: '#a8dcff', emissive: '#3d8fd8', emissiveIntensity: 0.45, roughness: 0.06, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.55, depthWrite: false });
  const block = new THREE.Mesh(geo, iceMat);
  block.renderOrder = 6;
  root.add(block);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(BW, BH, BW).translate(0, BH / 2, 0)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
  block.add(edges);
  // 금: 같은 상자보다 살짝 큰 껍질에 금 그림
  const crackTex = canvasTex(256, 512, (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      let x = rnd(w * 0.3, w * 0.7), y = rnd(h * 0.2, h * 0.8);
      g.lineWidth = rnd(3, 6); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += rnd(-45, 45); y += rnd(-60, 60); g.lineTo(x, y); }
      g.stroke();
    }
  });
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false });
  const crack = new THREE.Mesh(new THREE.BoxGeometry(BW * 1.02, BH * 1.01, BW * 1.02).translate(0, BH / 2, 0), crackMat);
  crack.renderOrder = 7;
  block.add(crack);
  // 바닥 서리
  const frostTex = canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(240,250,255,0.95)'); gr.addColorStop(0.6, 'rgba(170,220,255,0.6)'); gr.addColorStop(1, 'rgba(170,220,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);
  // 조각
  const shardGeo = new THREE.TetrahedronGeometry(0.07);
  const shards = [];
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(shardGeo, iceMat); m.visible = false; root.add(m); shards.push({ m, v: new THREE.Vector3(), r: new THREE.Vector3() }); }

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
    return ui;
  }

  let cur = null;
  function hide() {
    root.visible = false;
    for (const s of shards) s.m.visible = false;
    if (ui) ui.style.display = 'none';
  }

  return {
    get active() { return !!cur; },
    // kind: 연출 id, char: 못 받은 사람 캐릭터, me: 내 캐릭터인가, now: 지금(초, 어떤 시계든 frame과 같게)
    start(kind, { char, me, now }) {
      if (!FINISH[kind] || !char) return;
      cur = { kind, char, me, t: now, D: FINISH[kind], smashed: false, flk: 0 };
      root.visible = true;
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
      const p = c.char.group.position;
      // 떨림: 갇혀서 부르르(조금씩 세게) · 깨진 뒤엔 덜덜(크게 → 잦아듦). 캐릭터 자리는 다음 프레임에 게임이 다시 정함
      const shiver = e < FT.smash ? 0.004 + 0.01 * lin(e, FT.shiver, FT.smash) : 0.025 * (1 - lin(e, FT.smash, c.D));
      const sx = Math.sin(e * 70) * shiver * (e > FT.freeze ? 1 : 0);
      p.x += sx;
      root.position.set(p.x, 0, p.z);
      // 남이 갇히면: 카메라를 그 사람 쪽으로 살짝 당김 (점수가 난 뒤라 경기에 영향 없음, 끝나기 전에 원래대로)
      if (cam && !c.me) {
        const k = ease(lin(e, 0, 0.3)) * (1 - ease(lin(e, c.D - 0.5, c.D - 0.1)));
        if (k > 0) {
          tB.set(p.x, 0.85, p.z);
          camera.getWorldDirection(tD);
          tA.copy(camera.position).addScaledVector(tD, camera.position.distanceTo(tB)); // 지금 보는 곳
          camera.position.lerp(tB, 0.4 * k);
          camera.lookAt(tA.lerp(tB, k));
          camera.fov -= 6 * k; camera.updateProjectionMatrix(); // scene.js가 매 프레임 화각을 다시 정함
        }
      }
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
    stop() { cur = null; hide(); },
  };
}

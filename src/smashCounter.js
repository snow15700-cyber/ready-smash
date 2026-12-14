// 🛡️ 전설 스매시 '반격 장면' (smash-legend.md 2·5장 ④, 사용자 확정 12/14): 컷신이 나온 전설 스매시를 PERFECT로 받아치면
// 받아친 공이 1.2~1.5초(match.js COUNTER_PAUSE) 라켓 앞에 머무는 동안, 받은 사람 등 뒤에서 거대한 빛의 탁구채가 솟아 스매시를 막아 냄
//   0~0.3 빛의 채가 솟음 · 맞부딪침(받은 스매시 색 불꽃 ↔ 금빛 불꽃) · 버팀(채가 부르르, 공이 덜덜) → 출발 0.25초 전 밀어냄 → 팡!(공 출발)
// 모든 화면이 같은 장면. 카메라는 받은 사람 쪽으로 살짝 당겼다가 공 출발 0.35초 전에 원래 자리(받는 쪽이 대비할 수 있게).
// 컷신 스매시에만 나오므로 한 포인트에 최대 한 번. 판정·궤적은 그대로(멈춤 시간만 match.js).
// 🖥️ 노트북 대비: 소품은 처음에 한 번만 만들고 보였다 숨겼다만 함 (채 얼굴 1 + 손잡이 1 + 테두리 1 + 빛 1), 불꽃은 공용 fx
import * as THREE from 'three';
import { sideSign } from './physics.js';
import { canvasTex } from './util.js';

// 받은 스매시 연출 → 부딪치는 불꽃 색 (없으면 하양)
const CLASH = { winter: ['#ffffff', '#bfe8ff', '#5cc8ff'] };
const GOLD = ['#fff6c8', '#ffd34d', '#ffb020'];

const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const rnd = (a, b) => a + Math.random() * (b - a);
const R = 0.95; // 빛의 채 얼굴 반지름(m)

export function createSmashCounter(scene, camera, fx, sfx) {
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noFocus = true;
  scene.add(root);
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tD = new THREE.Vector3();

  // 빛의 탁구채: 가운데가 밝은 원판 + 금빛 테두리 + 손잡이. 앞뒤 모두 보이게, 빛나게(더하기 섞기)
  const faceTex = canvasTex(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,250,220,0.85)'); gr.addColorStop(0.55, 'rgba(255,210,90,0.35)'); gr.addColorStop(0.9, 'rgba(255,190,60,0.55)'); gr.addColorStop(1, 'rgba(255,190,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; // 육각 무늬(방패 느낌)
    const s = 22;
    for (let y = -1; y < 13; y++) for (let x = -1; x < 13; x++) {
      const cx = x * s * 1.5, cy = y * s * 1.732 + (x % 2 ? s * 0.866 : 0);
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.lineTo(cx + Math.cos(a) * s * 0.92, cy + Math.sin(a) * s * 0.92); } g.closePath(); g.stroke();
    }
  });
  const addMat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
  const paddle = new THREE.Group();
  root.add(paddle);
  const faceMat = addMat({ map: faceTex, opacity: 0.9 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 40), faceMat);
  face.renderOrder = 8;
  paddle.add(face);
  const rimMat = addMat({ color: '#ffd34d', opacity: 1 });
  const rim = new THREE.Mesh(new THREE.RingGeometry(R * 0.96, R * 1.04, 48), rimMat);
  rim.renderOrder = 9;
  paddle.add(rim);
  const handleMat = addMat({ color: '#ffb020', opacity: 0.7 });
  const handle = new THREE.Mesh(new THREE.PlaneGeometry(R * 0.32, R * 0.9), handleMat);
  handle.position.y = -R * 1.4;
  handle.renderOrder = 8;
  paddle.add(handle);
  const light = new THREE.PointLight('#ffd34d', 0, 4); // 조명 수는 처음부터 고정(늘 있음, 세기만 바꿈)
  root.add(light);

  // 띠 글씨 '🛡️ 반격!'
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-counter';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;display:none;';
    ui.innerHTML = `
      <div class="gl" style="position:absolute;inset:0;box-shadow:inset 0 0 12vh rgba(255,200,70,.55)"></div>
      <div class="bd" style="position:absolute;left:-10%;right:-10%;top:18%;height:11vh;transform:rotate(4deg);display:flex;align-items:center;justify-content:center;gap:2vh;background:linear-gradient(90deg,transparent,#3a2600 12%,#c98a10 50%,#3a2600 88%,transparent);border-top:.5vh solid #fff1b0;border-bottom:.5vh solid #fff1b0">
        <span style="font:900 6.5vh/1 system-ui,sans-serif;color:#fff;letter-spacing:.3vh;text-shadow:0 0 1.5vh #ffb020,0 .4vh 0 #6b4500">🛡️ 반격!</span>
        <span class="who" style="font:700 2.6vh/1 system-ui,sans-serif;color:#fff6d0"></span>
      </div>`;
    document.body.appendChild(ui);
    ui.gl = ui.querySelector('.gl'); ui.bd = ui.querySelector('.bd'); ui.who = ui.querySelector('.who');
    return ui;
  }

  let cur = null;
  function hide() {
    root.visible = false;
    light.intensity = 0;
    if (ui) ui.style.display = 'none';
  }

  return {
    get active() { return !!cur; },
    // t = 받아친 시각, t0 = 공이 출발하는 시각(둘 다 방장 시계, frame의 now와 같은 시계), from = 공 자리, side = 받아친 사람 쪽
    // kind = 받은 스매시 연출 id (불꽃 색), char = 받아친 사람, me = 내 캐릭터인가, label = 이름
    start(kind, { t, t0, from, side, char, me, label = '', now }) {
      if (now > t0 - 0.1) return; // 너무 늦게 왔으면 연출 없이
      const dir = -sideSign(side); // 받아친 사람이 공을 보내는 쪽(z)
      cur = { kind, t, t0, from: [...from], dir, char, me, pushed: false, sp: 0, clashed: false };
      root.visible = true;
      // 받아친 사람 등 뒤에서, 공 쪽을 바라봄 (z축을 따라 섬)
      const p = char?.group?.position;
      const cx = p ? (p.x + from[0]) / 2 : from[0];
      // 남이 받아쳤으면 그 사람 뒤에 서서 사람이 채 앞에 보이게 · 내가 받아쳤으면 카메라가 내 뒤라서 공 앞(네트 쪽)에 조금 작게
      if (me) root.position.set(from[0], -0.25, from[2] + dir * 0.3);
      else root.position.set(cx, 0, (p ? p.z : from[2] - dir * 0.35) - dir * 0.4);
      cur.size = me ? 0.62 : 1;
      paddle.rotation.set(0, 0, 0);
      light.position.set(0, 1.2, dir * 0.4);
      sfx?.(from, cur.t0 - now);
      const o = overlay();
      if (o) o.who.textContent = label;
    },
    // 매 프레임 (game.update 끝, 공·캐릭터 자리가 정해진 다음). cam = 카메라를 당겨도 되나
    frame(now, dt, ball, cam = true) {
      const c = cur;
      if (!c) return;
      const e = now - c.t, D = c.t0 - c.t, left = c.t0 - now;
      if (left < -0.45 || e < -0.5) { this.stop(); return; }
      // 솟아오름 0~0.3 → 버팀(부르르) → 출발 0.25초 전 앞으로 밀어냄 → 출발 뒤 0.45초 동안 사라짐
      const up = back(lin(e, 0, 0.3));
      const push = ease(lin(left, 0.25, 0)); // 0 → 1
      const fade = 1 - lin(-left, 0, 0.45);
      const shake = left > 0.25 ? 0.012 * lin(e, 0.2, D - 0.25) : 0;
      paddle.position.set(Math.sin(e * 61) * shake, 0.25 + 0.95 * up + Math.cos(e * 53) * shake, c.dir * (0.1 + 0.55 * push - 0.15 * (1 - fade)));
      paddle.scale.setScalar(Math.max(0.001, c.size * up * (1 + 0.15 * push)));
      faceMat.opacity = 0.6 * fade * (0.85 + 0.15 * Math.sin(e * 18));
      rimMat.opacity = fade;
      handleMat.opacity = 0.7 * fade;
      light.intensity = 3 * up * fade * (1 + push);
      // 공이 맞부딪쳐 덜덜 (공은 매 프레임 게임이 다시 놓음)
      if (ball && left > 0) ball.position.x += Math.sin(e * 97) * 0.006 * lin(e, 0.1, 0.3);
      // 맞부딪침 불꽃: 받은 스매시 색(공 쪽에서 튐) + 금빛(채에서 튐)
      if (left > 0.25 && e - c.sp > 0.09) {
        c.sp = e;
        const col = CLASH[c.kind] || ['#ffffff'];
        fx.hit((emit) => {
          emit({ tex: 'dot', n: 5, color: col, size: 0.016, life: 0.4, speed: 2.4, up: 0.8, g: 5, add: true });
          emit({ tex: 'star4', n: 2, color: GOLD, size: 0.05, grow: 0.5, life: 0.35, speed: 1.6, up: 0.6, g: 3, add: true, spin: 4 });
        }, c.from, 2);
      }
      if (!c.clashed && e > 0.18) {
        c.clashed = true;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffe07a', size: 0.1, grow: 10, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 10, color: GOLD, size: 0.06, grow: 0.6, life: 0.5, speed: 3, up: 1, g: 3, drag: 1.5, add: true, spin: 6 });
        }, c.from, 2);
      }
      // 팡! 밀어냄 (공 출발 순간)
      if (!c.pushed && left <= 0) {
        c.pushed = true;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 2, color: ['#fff6c8', '#ffd34d'], size: 0.12, grow: 14, life: 0.45, speed: 0, up: 0, add: true });
          emit({ tex: 'glow', n: 1, color: '#fff1b0', size: 0.5, grow: 2, life: 0.25, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 16, color: GOLD, size: 0.06, grow: 0.5, life: 0.6, speed: 4, up: 0.6, g: 2, drag: 1.4, add: true, spin: 6 });
        }, c.from, 3);
      }
      // 카메라: 받아친 사람 쪽으로 살짝 당김 → 출발 0.35초 전에 원래 자리
      if (cam) {
        const k = 0.6 * ease(lin(e, 0, 0.3)) * (1 - ease(lin(left, 0.75, 0.35)));
        if (k > 0) {
          tB.set(c.from[0], c.from[1] + 0.25, c.from[2] - c.dir * 0.2);
          camera.getWorldDirection(tD);
          tA.copy(camera.position).addScaledVector(tD, camera.position.distanceTo(tB));
          camera.position.lerp(tB, (c.me ? 0.15 : 0.35) * k);
          camera.lookAt(tA.lerp(tB, k));
          camera.fov -= 5 * k; camera.updateProjectionMatrix(); // scene.js가 매 프레임 화각을 다시 정함
        }
      }
      // 띠 글씨·화면 가장자리 금빛
      const o = overlay();
      if (o) {
        o.style.display = 'block';
        const inK = ease(lin(e, 0.05, 0.25)), outK = ease(lin(left, 0.45, 0.2));
        o.bd.style.opacity = (inK * (1 - outK)).toFixed(2);
        o.bd.style.transform = `rotate(4deg) translateX(${((1 - inK) * 110 - outK * 110 + e * 3).toFixed(1)}%)`;
        o.gl.style.opacity = (c.me ? 1 : 0.5) * (up * (1 - lin(-left, 0, 0.3))).toFixed(2);
      }
    },
    stop() { cur = null; hide(); },
  };
}

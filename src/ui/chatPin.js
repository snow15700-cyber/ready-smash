// 📍 가리키기 (docs/dev/chat.md 4장 4단계) — '🫧 여기 기포!'·'📸 여기서 사진 찍어요!'·'🐱 여기 고양이 있어요!'를 말하면
// 그 자리 바닥에 노란 고리 + 핀 + 누가 찍었는지를 5초 동안. 화면 밖이면 가장자리에 화살표.
// 보기만 하는 것 (판정·서버와 상관없음). 한 사람에 핀 하나(새로 찍으면 옛 핀은 사라짐).
import * as THREE from 'three';
import { bubble } from '../crowd.js';

// 📍 자리 찾기 (모듈마다 채움): cat = 고양이(games/cats/plazaCats.js) · bubble = 기포(ui/fishing.js) — (x, z) → [x, z] | null
export const pinFind = { cat: null, bubble: null };

const LIFE = 5; // 초
const YEL = 0xffd23f;

export function createChatPins(root, camera, canvas) {
  const pins = new Map(); // 사람 id → { g, ring, label, arrow, t0 }
  const ringGeo = new THREE.RingGeometry(0.55, 0.75, 40).rotateX(-Math.PI / 2);
  const stickGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.3, 8).translate(0, 1.15, 0);
  const headGeo = new THREE.SphereGeometry(0.17, 16, 12);
  const _v = new THREE.Vector3();

  function drop(id) {
    const p = pins.get(id);
    if (!p) return;
    root.remove(p.g);
    p.g.traverse((o) => { o.material?.map?.dispose(); o.material?.dispose(); });
    p.arrow.remove();
    pins.delete(id);
  }
  function add(id, nick, x, z, mine, y = 0) {
    drop(id);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const mat = (o) => new THREE.MeshBasicMaterial({ color: YEL, transparent: true, depthWrite: false, ...o });
    const ring = new THREE.Mesh(ringGeo, mat({ opacity: 0.9, side: THREE.DoubleSide }));
    ring.position.y = 0.06;
    ring.renderOrder = 5;
    const stick = new THREE.Mesh(stickGeo, mat({ color: 0xffffff, opacity: 0.95 }));
    const head = new THREE.Mesh(headGeo, mat({ color: 0xff8a1f, opacity: 1 }));
    head.position.y = 2.4; // 캐릭터·이름표보다 높이 (내 자리에 꽂아도 보이게)
    const pin = new THREE.Group();
    pin.add(stick, head);
    const label = bubble();
    label.draw(`📍 ${mine ? '나' : nick}`);
    label.scale.set(0.12, 0.03, 1);
    label.center.set(0.5, 0);
    label.position.y = 2.65;
    label.visible = true;
    g.add(ring, pin, label);
    root.add(g);
    const arrow = document.createElement('div');
    arrow.className = 'pz-pinarrow hidden';
    arrow.innerHTML = '<i>➤</i><span></span>';
    arrow.querySelector('span').textContent = `📍 ${mine ? '나' : nick}`;
    document.body.appendChild(arrow);
    pins.set(id, { g, ring, pin, label, arrow, t0: performance.now() / 1000 });
  }
  function frame(shown) {
    if (!pins.size) return;
    const now = performance.now() / 1000;
    const r = canvas.getBoundingClientRect();
    for (const [id, p] of pins) {
      const t = now - p.t0;
      if (t > LIFE || !shown) { drop(id); continue; }
      const fade = Math.min(1, (LIFE - t) / 0.6, t / 0.15);
      const pulse = 1 + 0.25 * ((t * 1.6) % 1);
      p.ring.scale.setScalar(pulse);
      p.ring.material.opacity = 0.9 * fade * (1.15 - ((t * 1.6) % 1) * 0.6);
      p.pin.position.y = Math.max(0, 1.6 * (1 - t / 0.35)) + Math.sin(t * 4) * 0.06; // 위에서 콕 떨어진 뒤 살짝 둥실
      p.pin.children.forEach((m) => { m.material.opacity = fade; });
      p.label.material.opacity = fade;
      // 화면 밖이면 가장자리 화살표
      _v.set(0, 0.8, 0);
      p.g.localToWorld(_v);
      _v.project(camera);
      const behind = _v.z > 1;
      let nx = behind ? -_v.x : _v.x, ny = behind ? -_v.y : _v.y;
      const off = behind || Math.abs(nx) > 0.95 || Math.abs(ny) > 0.92;
      p.arrow.classList.toggle('hidden', !off);
      if (!off) continue;
      const m = Math.max(Math.abs(nx) / 0.88, Math.abs(ny) / (ny < 0 ? 0.62 : 0.72), 1e-6); // 아래 단추 줄·위 상태 줄 피해서
      nx /= m; ny /= m;
      const sx = r.left + ((nx + 1) / 2) * r.width, sy = r.top + ((1 - ny) / 2) * r.height;
      const zoom = p.arrow.currentCSSZoom || 1;
      p.arrow.style.left = `${sx / zoom}px`;
      p.arrow.style.top = `${sy / zoom}px`;
      p.arrow.style.opacity = fade;
      p.arrow.querySelector('i').style.transform = `rotate(${Math.atan2(-ny, nx)}rad)`;
    }
  }
  return { add, frame, drop, clear() { for (const id of [...pins.keys()]) drop(id); }, get count() { return pins.size; } };
}

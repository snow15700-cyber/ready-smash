// 🎬 문이 열리면서 창이 뜨는 가게 (docs/dev/cutscene.md 4-3장): 마을 부동산(homeView.js) · 섬 부동산·가구점(home/plazaShopDoor.js)
//  · 기다림 0: 문은 문대로 열리고 창은 같은 순간부터 문 안에서 커지며 나옴 (popFrom). 창을 닫으면 문이 닫힘
//  · 보기만: 내 자리·카메라는 그대로, 소식 0건 · 문짝은 여는 동안만 세움
import * as THREE from 'three';
import { playDoor } from '../../audio.js';
import { makeDoor, swing } from './doorLeaf.js';

const OPEN = 0.42, SHUT = 0.34;
export const POP_MS = 500; // 창이 다 커지는 시간 (home.css shop-pop과 같게) — 창 안의 무거운 3D 준비는 이 뒤에
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createShopDoor({ ren, camera }) {
  const doors = {}, v = new THREE.Vector3(); let cur = null, dir = 0, k = 0;
  // f = { kind(doorLeaf.js SPEC), scene 붙일 곳, x, y, z, rot }
  const prep = (f) => {
    const d = (doors[f.kind] ||= makeDoor(f.kind)); if (d.g.parent === f.scene) return d;
    d.g.position.set(f.x, f.y, f.z); d.g.rotation.y = f.rot; f.scene.add(d.g); let top = f.scene; while (top.parent) top = top.parent;
    ren.compileAsync?.(d.g, camera, top).catch(() => {}); return d;
  };
  const hide = () => { if (cur) cur.g.visible = false; cur = null; dir = 0; k = 0; };
  return {
    prep,
    // 열기 → 문이 화면 어디에 있나 [x, y](px). 화면 밖이면 null (창은 가운데서 나옴)
    open(f) {
      if (calm()) return null; const d = prep(f); if (cur !== d) hide(); cur = d; dir = 1; d.g.visible = true; d.fade(1); playDoor(true, !!d.S.bell);
      d.g.updateWorldMatrix(true, false); v.set(0, d.S.y + d.S.h * 0.55, d.S.wall).applyMatrix4(d.g.matrixWorld).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null; const r = ren.domElement.getBoundingClientRect(); return [r.left + (v.x * 0.5 + 0.5) * r.width, r.top + (0.5 - v.y * 0.5) * r.height];
    },
    close() { if (!cur || dir < 0) return; dir = -1; k = Math.min(1, k); playDoor(false); },
    tick(dt) {
      if (!cur) return; dt = Math.min(0.1, dt); k = dir > 0 ? Math.min(1, k + dt / OPEN) : k - dt / SHUT; if (k <= 0 && dir < 0) { hide(); return; }
      cur.set(dir > 0 ? swing(k) : k * k * (3 - 2 * k));
    },
    get on() { return !!cur; }, hide,
    dispose() { hide(); for (const d of Object.values(doors)) d.dispose(); },
  };
}

// 창(el = 화면을 덮는 막, .box = 창)이 그 점에서 커지며 나옴 · 처음부터 누를 수 있음
export function popFrom(el, at) {
  const box = el?.querySelector('.box'); if (!box || calm()) return; el.classList.remove('shop-pop'); const r = box.getBoundingClientRect(), [x, y] = at || [r.left + r.width / 2, r.top + r.height / 2];
  el.style.setProperty('--pop-x', `${(((x - r.left) / (r.width || 1)) * 100).toFixed(1)}%`); el.style.setProperty('--pop-y', `${(((y - r.top) / (r.height || 1)) * 100).toFixed(1)}%`); // 비율이라 창 zoom과 상관없음
  el.style.setProperty('--lit-x', `${((x / innerWidth) * 100).toFixed(1)}%`); el.style.setProperty('--lit-y', `${((y / innerHeight) * 100).toFixed(1)}%`);
  el.classList.add('shop-pop'); clearTimeout(el._pop); el._pop = setTimeout(() => el.classList.remove('shop-pop'), POP_MS + 60);
}

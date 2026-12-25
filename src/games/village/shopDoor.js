// 🎬 문이 열리면서 창이 뜨는 가게 (docs/dev/cutscene.md 4-3장): 마을 부동산(homeView.js) · 섬 부동산·가구점(home/plazaShopDoor.js)
//  · 기다림 0: 문이 열리는 것과 창이 뜨는 것이 같은 순간. 창을 닫으면 문이 닫힘
//  · 보기만: 내 자리·카메라는 그대로, 소식 0건 · 문짝은 여는 동안만 세움
import * as THREE from 'three';
import { playDoor } from '../../audio.js';
import { makeDoor, swing } from './doorLeaf.js';

const OPEN = 0.42, SHUT = 0.34;

export function createShopDoor({ ren, camera }) {
  const doors = {}; let cur = null, dir = 0, k = 0, hush = false;
  // f = { kind(doorLeaf.js SPEC), scene 붙일 곳, x, y, z, rot }
  const prep = (f) => {
    const d = (doors[f.kind] ||= makeDoor(f.kind)); if (d.g.parent === f.scene) return d;
    d.g.position.set(f.x, f.y, f.z); d.g.rotation.y = f.rot; f.scene.add(d.g); let top = f.scene; while (top.parent) top = top.parent;
    ren.compileAsync?.(d.g, camera, top).catch(() => {}); return d;
  };
  const hide = () => { if (cur) cur.g.visible = false; cur = null; dir = 0; k = 0; };
  return {
    prep,
    open(f, quiet = false) { // quiet = 소리 없이 (먼 문)
       const d = prep(f); if (cur !== d) hide(); cur = d; dir = 1; d.g.visible = true; d.fade(1); hush = quiet; if (!hush) playDoor(true, !!d.S.bell); },
    close() { if (!cur || dir < 0) return; dir = -1; k = Math.min(1, k); if (!hush) playDoor(false); },
    tick(dt) {
      if (!cur) return; dt = Math.min(0.1, dt); k = dir > 0 ? Math.min(1, k + dt / OPEN) : k - dt / SHUT; if (k <= 0 && dir < 0) { hide(); return; }
      cur.set(dir > 0 ? swing(k) : k * k * (3 - 2 * k));
    },
    get on() { return !!cur; }, hide,
    dispose() { hide(); for (const d of Object.values(doors)) d.dispose(); },
  };
}

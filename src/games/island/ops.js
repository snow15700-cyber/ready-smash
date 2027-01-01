// 📦 '쉿, 낚시 금지'의 밤 (내 화면만): 가로등을 하나 건너 하나 끄고 길가 랜턴도 끔 (docs/dev/stealth-fishing.md 9장)
//  · 바닥 빛은 그림 한 장이라(skin.js) 켜 둔 가로등만 그린 그림으로 바꿔 끼움. 새 조명·새로 그리는 것 0
import * as THREE from 'three';
import { skinLamps } from './skin.js';

const GAP = 16, OFF = new THREE.Color(0.16, 0.18, 0.26), ON = new THREE.Color(1, 1, 1); // 켜 둔 가로등끼리 이만큼(m)은 떨어짐
export function makeOps(w) {
  const lit = []; const off = w.lampsAt.map((l) => { if (lit.some((q) => Math.hypot(q[0] - l[0], q[2] - l[2]) < GAP)) return true; lit.push(l); return false; });
  w.dark = false;
  return (on) => {
    if (w.dark === on) return; w.dark = on;
    const p = w.halo.geometry.attributes.position; w.lampsAt.forEach((l, i) => { if (!off[i]) return; w.lampGlass.setColorAt(i, on ? OFF : ON); p.setY(i, on ? -999 : l[1] + 3.56); });
    w.lampGlass.instanceColor.needsUpdate = p.needsUpdate = true; skinLamps(on ? lit : null);
  };
}

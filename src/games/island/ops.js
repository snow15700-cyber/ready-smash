// 📦 '쉿, 낚시 금지'의 밤 (내 화면만): 가로등을 하나 건너 하나 끄고 길가 랜턴도 끔 (docs/dev/stealth-fishing.md 9장)
//  · 바닥 빛은 그림 한 장이라(skin.js) 켜 둔 가로등만 그린 그림으로 바꿔 끼움. 새 조명·새로 그리는 것 0
import * as THREE from 'three';
import { skinLamps } from './skin.js';

const GAP = 16, OFF = new THREE.Color(0.16, 0.18, 0.26), ON = new THREE.Color(1, 1, 1); // 켜 둔 가로등끼리 이만큼(m)은 떨어짐
export function makeOps(w) {
  const lit = [], dark = []; w.lampsAt.forEach((l, i) => { if (lit.some((q) => Math.hypot(q[0] - l[0], q[2] - l[2]) < GAP)) dark.push(i); else lit.push(l); });
  dark.sort((a, b) => w.lampsAt[a][2] - w.lampsAt[b][2]); // 먼 북쪽부터 횟집 쪽으로
  let n = 0, timer = 0; w.dark = false;
  const put = (i, off) => { const p = w.halo.geometry.attributes.position; w.lampGlass.setColorAt(i, off ? OFF : ON); p.setY(i, off ? -999 : w.lampsAt[i][1] + 3.56); w.lampGlass.instanceColor.needsUpdate = p.needsUpdate = true; };
  const upTo = (m, onOff) => { if (m > n) onOff?.(); while (n < m) put(dark[n++], true); };
  // sec 동안 하나씩 (0 = 남은 것을 바로)
  const ops = (on, sec = 0, onOff) => {
    clearInterval(timer); w.cars?.glare(on ? 1 : 0); // 차는 멀리서도 보이게 (보고 피해야 함)
    if (!on) { while (n) put(dark[--n], false); if (w.dark) { w.dark = false; skinLamps(null); } return; }
    if (!sec) { upTo(dark.length); if (!w.dark) { w.dark = true; skinLamps(lit); } return; }
    const t0 = performance.now(); timer = setInterval(() => { const k = (performance.now() - t0) / (sec * 1000); upTo(Math.min(dark.length, Math.floor(k * dark.length)), onOff); if (k > 0.6 && !w.dark) { w.dark = true; skinLamps(lit); } if (k >= 1) { clearInterval(timer); upTo(dark.length); } }, 60);
  };
  ops.warm = () => skinLamps(lit, true); // 불빛 지도를 미리 그려만 둠 (이야기를 읽는 동안, stealth/warm.js)
  return ops;
}

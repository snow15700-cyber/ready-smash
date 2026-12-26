// 🏔️ 진짜 집(부동산 창·모델 하우스·내 집 안에서 보는 바깥)에 마을과 같은 산장 겉옷 입히기 (docs/dev/village.md 32장)
// 겉옷 = 벽 바깥 면에 얇은 판 한 장 + 나무 뼈대·돌 밑단·덧문·문 위 지붕 (village/facade.js 그대로, 눈만 뺌). 방 안 벽지·창 안쪽·걷기 막기는 안 바뀜
// 벽마다 창틀 묶음(userData.trim)에 붙음 → 벽이 카메라를 가려 흐려질 때 같이 흐려짐
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { WALL_T as T } from './homeBuild.js';
import { Pile } from '../village/build.js';
import { LOOK, styleOf, dressWall, peakWall, flat } from '../village/facade.js';
import { garage, liteRoof } from '../village/liteHouse.js';

const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }); // 같이 씀 (지우지 않음 — 만화 재질은 disposeTree도 안 지움)
function meshOf(P, skip) {
  const gs = [...P.k].flatMap(([k, l]) => (skip ? l.filter((g, i) => !skip(k, i) || (g.dispose(), false)) : l)), m = new THREE.Mesh(mergeGeometries(gs), mat);
  gs.forEach((g) => g.dispose()); m.receiveShadow = true; return m;
}

/* 이 집의 산장 겉옷 (?skin=0 이면 null = 옛 모습) → houseKit({ lodge }) · addHomeGarage · buildRoof가 받음 */
export function lodgeOf(id) {
  if (!LOOK) return null;
  const S = { ...styleOf(id), snow: false, hoodKey: 'hood' };
  return {
    S, door: S.door,
    // 벽 한 장: mesh = homeBuild.wall, L = 길이, side = 바깥 방향(로컬 z ±1), ends = 바깥 모서리인지 [a쪽, b쪽]
    coat(mesh, L, h, o, side, ends) {
      const P = new Pile(false, true), K = 'm'; P.at.makeRotationY(side < 0 ? Math.PI : 0).setPosition(L / 2, 0, (side * T) / 2);
      const holes = (o.holes || []).map((q) => ({ ...q, u: (q.u - L / 2) * side })), e = side < 0 ? [ends[1], ends[0]] : ends, x0 = -L / 2 - (e[0] ? T / 2 : 0), x1 = L / 2 + (e[1] ? T / 2 : 0);
      const s = new THREE.Shape(); s.moveTo(x0, 0);
      for (const q of holes.filter((d) => d.k === 'door').sort((a, b) => a.u - b.u)) { s.lineTo(q.u - q.w / 2, 0); s.lineTo(q.u - q.w / 2, q.h); s.lineTo(q.u + q.w / 2, q.h); s.lineTo(q.u + q.w / 2, 0); }
      s.lineTo(x1, 0); s.lineTo(x1, h); if (o.peak) s.lineTo(0, o.peak); s.lineTo(x0, h); s.closePath();
      for (const q of holes) {
        if (q.k === 'door') continue; const p = new THREE.Path();
        if (q.k === 'round') p.absarc(q.u, q.y, q.r, 0, Math.PI * 2, true); else { const a = q.u - q.w / 2, b = q.u + q.w / 2; p.moveTo(a, q.y0); p.lineTo(a, q.y1); p.lineTo(b, q.y1); p.lineTo(b, q.y0); p.closePath(); }
        s.holes.push(p);
      }
      P.put(K, new THREE.ShapeGeometry(s, 20), S.wall, 0, 0, 0.008);
      dressWall(P, K, S, { x0, x1, h, holes, ends: e });
      if (o.peak) { const keep = P.at.clone(); P.at.multiply(new THREE.Matrix4().makeTranslation(0, h, 0)); peakWall(P, K, S, L / 2 + T, o.peak - h, 0); P.at.copy(keep); }
      for (const q of holes) { // 바깥쪽 창틀·살만 나무색 (안쪽 틀은 그대로)
        if (q.k === 'win') {
          const w = q.w, H = q.y1 - q.y0, y = (q.y0 + q.y1) / 2, f = (q.fw ?? 0.09) + 0.01, cols = q.cols ?? 2, rows = q.rows ?? 2, l = [];
          for (const d of [-1, 1]) { P.box(K, w + f * 2, f, 0.05, S.trim, q.u, y + d * (H / 2 + f / 2), 0.025); P.box(K, f, H, 0.05, S.trim, q.u + d * (w / 2 + f / 2), y, 0.025); }
          for (let i = 1; i < cols; i++) l.push([q.u - w / 2 + (w * i) / cols, y, f * 0.6, H, S.trim, 0.034 - T / 2]); for (let i = 1; i < rows; i++) l.push([q.u, q.y0 + (H * i) / rows, w, f * 0.6, S.trim, 0.034 - T / 2]); if (l.length) P.put(K, flat(l), null);
        } else if (q.k === 'round') { P.put(K, new THREE.TorusGeometry(q.r + 0.05, 0.1, 6, 28), S.trim, q.u, q.y, 0.03); P.put(K, flat([[q.u, q.y, q.r * 2, 0.06, S.trim, 0.034 - T / 2], [q.u, q.y, 0.06, q.r * 2, S.trim, 0.034 - T / 2]]), null); }
      }
      const hood = P.k.get('hood'); P.k.delete('hood'); mesh.userData.trim.add(meshOf(P));
      if (hood) { const m = meshOf({ k: new Map([['hood', hood]]) }); m.userData.hood = true; mesh.userData.trim.add(m); } // 문 위 지붕은 따로: 지붕과 같이 숨김 (벽 너머로 삐죽 보이지 않게)
    },
    // 밖에서 보는 지붕 (부동산 창) = 마을 집 지붕 그대로, 눈만 없이
    roof() { const P = new Pile(false, true), g = new THREE.Group(); g.name = 'roof'; liteRoof(P, 'm', id); g.add(meshOf(P)); return g; },
    // 셔터 열린 차고 겉 (틀 = plazaBuildings.js buildGarage). 'glow' 첫 덩어리 = 마을의 뒷벽 불빛 → 여기선 진짜 안이 보여서 뺌
    garage() { const P = new Pile(false, true); P.st = S; garage(P, 'm', new THREE.Matrix4(), false, true); return meshOf(P, (k, i) => k === 'glow' && i === 0); },
  };
}

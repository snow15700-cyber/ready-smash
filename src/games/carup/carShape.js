// 🚗 강화한 차 → 09시 엔진(three r128)이 다시 지을 수 있는 숫자 (docs/dev/carup.md 5-4). 내 캐릭터(commute/driverShape.js)와 같은 방법:
//  같은 주소의 덮개(iframe)라 숫자 배열·그림(canvas)을 그대로 넘김. 짓는 쪽 = public/until09/js/27-tuned-car.js
//  보기만 다름 — 부딪히는 크기·빠르기·능력은 09시가 순정 차 치수를 그대로 씀
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { freeParts, tunedParts } from './tunedMesh.js';

const c = new THREE.Color();
// 09시는 색 변환 없이 그림 → 꼭짓점 색을 화면에 보이는 값(sRGB)으로
function flat(g) {
  const A = g.attributes, col = A.color.array, out = new Float32Array(col.length);
  for (let i = 0; i < col.length; i += 3) { c.setRGB(col[i], col[i + 1], col[i + 2]).convertLinearToSRGB(); out[i] = c.r; out[i + 1] = c.g; out[i + 2] = c.b; }
  return { position: Float32Array.from(A.position.array), normal: Float32Array.from(A.normal.array), color: out, surf: Float32Array.from(A.surf.array) };
}
/* → { id, lk, lv, dented, body, glass, wings[{ …, at }], strips, neon[{ position, uv, img, color }], head{ x, y, z }, rearZ } (앞 = −z, 원래 크기) */
export function carShape(id, lk) {
  const P = tunedParts(id, lk), xyz = (v) => [v.x, v.y, v.z];
  const still = [P.body, ...[...P.wheels, ...P.doors].filter((q) => q.geo).map((q) => q.geo.clone().translate(q.p.x, q.p.y, q.p.z))], body = mergeGeometries(still);
  const out = {
    id, lk, lv: P.lv, dented: P.dented, body: flat(body), glass: P.glass && flat(P.glass), strips: P.strips && flat(P.strips), wings: P.wings.map((w) => ({ ...flat(w.geo), at: xyz(w.p) })),
    neon: P.neon.map((n) => { const g = n.geo.toNonIndexed(), q = { position: Float32Array.from(g.attributes.position.array), uv: Float32Array.from(g.attributes.uv.array), img: n.map.image, color: n.color.getHex() }; g.dispose(); return q; }),
    head: { ...P.anchors.head }, rearZ: P.anchors.rearZ,
  };
  still.slice(1).forEach((g) => g.dispose()); body.dispose(); freeParts(P); return out;
}

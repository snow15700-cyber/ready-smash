// 🧑‍✈️ 09시 차에 내 캐릭터 태우기 (docs/dev/commute/driver.md)
// 광장 엔진(three r187)으로 내 캐릭터를 만들고 → 09시 엔진(r128)이 다시 지을 수 있게 '모양 정보'(점·색·그림)만 뽑는다.
// 같은 주소의 덮개(iframe)라 숫자 배열·그림(canvas/img)을 그대로 넘긴다. 한 번만 뽑으니 움직이는 효과는 빠진 정지 모습.
// 보기만 다름 — 판정·코인·서버와 상관없음.
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';

const texOf = (t) => (t?.image ? { img: t.image, rep: t.repeat.toArray(), off: t.offset.toArray(), wrap: [t.wrapS === THREE.RepeatWrapping, t.wrapT === THREE.RepeatWrapping], flipY: t.flipY } : null);
function matOf(m) {
  if (!m || m.visible === false) return null;
  return {
    type: m.type, color: m.color ? m.color.getHex() : 0xffffff, emissive: m.emissive ? m.emissive.getHex() : 0, ei: m.emissiveIntensity ?? 1,
    rough: m.roughness ?? 0.6, metal: m.metalness ?? 0, opacity: m.opacity, transparent: m.transparent, side: m.side, flat: !!m.flatShading,
    vc: !!m.vertexColors, alphaTest: m.alphaTest || 0, map: texOf(m.map), emissiveMap: texOf(m.emissiveMap), alphaMap: texOf(m.alphaMap),
  };
}

// equip = 탁구 꾸미기({body, head, face}). 돌려주는 것: { parts: [{ attr, index, groups, mats }], h(키) }
export async function driverShape(equip) {
  const c = makeCharacter('#e0333c');
  applyLook(c, equip || {});
  c.arm.visible = false; // 운전 중엔 탁구채 안 듦
  if (c.hands?.off) c.hands.off.visible = false;
  c.tickOutfit?.(0, 0);
  await new Promise((r) => setTimeout(r, 300)); // 그림(텍스처) 불러오기 기다림
  c.group.updateMatrixWorld(true);
  const parts = [], box = new THREE.Box3(), bb = new THREE.Box3();
  c.group.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.fx) return;
    const mats = [].concat(o.material).map(matOf);
    if (!mats.some(Boolean)) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const attr = {};
    for (const k of ['position', 'normal', 'uv', 'color']) if (g.attributes[k]) attr[k] = { a: Float32Array.from(g.attributes[k].array), n: g.attributes[k].itemSize };
    parts.push({ attr, index: g.index ? Array.from(g.index.array) : null, groups: g.groups.map((x) => ({ ...x })), mats, multi: Array.isArray(o.material) });
    g.computeBoundingBox(); box.union(bb.copy(g.boundingBox)); g.dispose();
  });
  c.group.removeFromParent();
  return { parts, h: box.max.y - Math.max(0, box.min.y) };
}

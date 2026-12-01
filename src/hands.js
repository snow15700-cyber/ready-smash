// 떠 있는 손 (docs/dev/hands.md). 팔 없이 동그란 손 2개만 몸 옆에 둥둥 — 보기만 다름(판정·네트워크 그대로)
// 탁구채 손 = char.arm 그룹(손잡이 자리)에 붙어 휘두르기를 그대로 따라감 · 반대 손 = char.body에 붙고, 무언가 들면 그 물건 그룹으로 옮겨 붙음
import * as THREE from 'three';

// 크기(반지름 m)·색 후보 — 1단계 시안에서 사용자가 고름
export const HAND_SIZE = { S: 0.045, M: 0.058, L: 0.072 };
export const HAND_COLOR = { white: '#f6f5f1', gray: '#d9d5cc', outfit: null }; // outfit = 입은 옷의 가장 큰 부품 색
export const OFF_REST = new THREE.Vector3(-0.27, 0.8, -0.1); // 빈 반대 손 자리 (음식 드는 자리 HOLD.A 근처)

const geo = new THREE.SphereGeometry(1, 20, 14); // 모두 같이 쓰는 모양 (크기는 scale로)

// 그림(무늬) 재질은 그림의 평균 색 (옷은 대부분 흰 재질 + 그림)
const avgCache = new WeakMap();
function mapAverage(map) {
  const img = map.image;
  if (!img || !img.width) return new THREE.Color(1, 1, 1);
  if (avgCache.has(img)) return avgCache.get(img);
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data;
  let rr = 0, gg = 0, bb = 0;
  for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; }
  const n = d.length / 4, col = new THREE.Color().setRGB(rr / n / 255, gg / n / 255, bb / n / 255, THREE.SRGBColorSpace);
  avgCache.set(img, col);
  return col;
}
// 입은 옷의 대표 색: 보이는 부품 중 가장 큰 것 (머리·손·탁구채·들고 있는 것은 빼고)
export function outfitColor(char, skip = []) {
  let best = null, bestR = 0;
  const box = new THREE.Box3(), size = new THREE.Vector3();
  const skipSet = new Set([char.head, char.arm, char.hatAt, ...skip]);
  const walk = (o) => {
    if (skipSet.has(o) || !o.visible) return;
    if (o.isMesh && !o.userData.fx && o.material && !Array.isArray(o.material) && o.material.color) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox).getSize(size);
      const s = o.getWorldScale(new THREE.Vector3());
      const r = size.x * s.x * size.y * s.y * size.z * s.z;
      if (r > bestR) { bestR = r; best = o.material.color.clone(); if (o.material.map) best.multiply(mapAverage(o.material.map)); }
    }
    for (const c of o.children) walk(c);
  };
  char.group.updateMatrixWorld(true);
  walk(char.body);
  return best ? '#' + best.getHexString() : HAND_COLOR.white;
}

// char = makeCharacter(...) 결과. 돌려줌: { paddle, off, setStyle({size, color}), holdIn(group, x, y, z), release() }
export function addHands(char, { size = 'M', color = 'white' } = {}) {
  const mat = new THREE.MeshLambertMaterial({ color: '#f6f5f1' });
  const mk = () => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m; };
  const paddle = mk(), off = mk();
  char.arm.add(paddle); // 손잡이를 쥔 주먹: 손잡이(0~0.1) 아래쪽 가운데
  char.body.add(off);
  const syncPaddle = () => { const z = char.handle.position.z; paddle.position.set(0, 0.035, z); };
  let style = { size, color };
  const api = {
    paddle, off, mat,
    setStyle(s) {
      style = { ...style, ...s };
      const r = HAND_SIZE[style.size];
      paddle.scale.setScalar(r); off.scale.setScalar(r);
      mat.color.set(style.color === 'outfit' ? outfitColor(char, [paddle, off, ...(api.holding ? [api.holding] : [])]) : HAND_COLOR[style.color] || style.color);
      syncPaddle();
    },
    holding: null,
    // 반대 손을 물건 그룹에 붙이기 (물건 원점 기준 자리) — 먹으러 입으로 가면 손도 같이 감
    holdIn(group, x, y, z) { group.add(off); off.position.set(x, y, z); api.holding = group; },
    release() { char.body.add(off); off.position.copy(OFF_REST); api.holding = null; },
    // 빈손일 때 살랑살랑 (걷기·숨쉬기). walk 0~1
    tick(t, walk = 0) {
      syncPaddle();
      if (api.holding) return;
      off.position.set(OFF_REST.x, OFF_REST.y + Math.sin(t * 2.2) * 0.012, OFF_REST.z + Math.sin(t * 7) * 0.06 * walk);
    },
  };
  api.release();
  api.setStyle(style);
  return api;
}

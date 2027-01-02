import * as THREE from 'three';
import { buildMask } from './hats.js';

/* ───────────── 악세사리 꾸미기 (한 개씩, 모자·얼굴과 동시 착용) ─────────────
   좌표 = 캐릭터 머리 중심(scene.js makeCharacter의 head: y 1.17, 반지름 0.16). 앞 = -z, 오른쪽(탁구채 쪽) = +x.
   모자(head)와 표정(face)을 그대로 둔 채 얼굴 앞/볼에 얹는 3D 입체 파츠(코·수염·볼 장식·안경 등).
   얼굴을 덮는 몸(병아리 등)·머리(투구·가면·곰)를 착용하면 scene.js syncHat에서 얼굴과 함께 자동 숨김. */

const flat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
const glossy = (color, opts = {}) => new THREE.MeshPhongMaterial({ color, shininess: 65, flatShading: true, ...opts });

function addMesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// 호랑가시나무 톱니 잎 모양 (2D Shape → 얇은 입체)
function hollyLeafGeo(len = 0.062, wid = 0.032) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid * 0.55, len * 0.15, wid * 0.85, len * 0.28);
  s.quadraticCurveTo(wid * 0.45, len * 0.42, wid * 0.95, len * 0.62);
  s.quadraticCurveTo(wid * 0.45, len * 0.78, 0, len);
  s.quadraticCurveTo(-wid * 0.45, len * 0.78, -wid * 0.95, len * 0.62);
  s.quadraticCurveTo(-wid * 0.45, len * 0.42, -wid * 0.85, len * 0.28);
  s.quadraticCurveTo(-wid * 0.55, len * 0.15, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false, curveSegments: 3 });
  geo.translate(0, 0, -0.003);
  return geo;
}

const BUILD = {
  // 🦸 영웅 가면 (12/12 머리 칸 → 악세사리 칸, 사용자 확정): 모양은 hats.js 그대로. 아이템 id는 예전 그대로 head_mask (가진 사람·세트 그대로)
  mask: (g) => buildMask(g),
  // 02-01 루돌프 빨간 코: 정면 중앙 살짝 아래에 돌출된 반짝 저다면체 빨간 코
  xmas_nose(g) {
    const m = glossy('#e02828', { emissive: '#5a0a0a', emissiveIntensity: 0.45 });
    const nose = addMesh(new THREE.IcosahedronGeometry(0.034, 1), m, 0, -0.015, -0.165, g);
    nose.scale.set(1.06, 0.96, 0.98);
  },

  // 02-04 호랑가시나무: 정면에서 본 오른쪽 볼(-x) 위에 톱니 초록 잎 2장 + 빨간 열매 3알
  xmas_holly(g) {
    const p = new THREE.Group();
    p.position.set(-0.088, -0.044, -0.133);
    p.rotation.set(0.24, 0.56, -0.08);
    g.add(p);

    const leafA = addMesh(hollyLeafGeo(0.062, 0.028), flat('#2f8536'), 0.004, 0.004, 0.001, p);
    leafA.rotation.set(-0.06, 0, -0.45);
    const leafB = addMesh(hollyLeafGeo(0.056, 0.026), flat('#246b2c'), 0.002, -0.006, -0.001, p);
    leafB.rotation.set(0.04, 0, -1.75);

    const berry = glossy('#d92626', { emissive: '#3a0606', emissiveIntensity: 0.25 });
    const bGeo = new THREE.IcosahedronGeometry(0.0145, 1);
    addMesh(bGeo, berry, -0.006, 0.008, -0.009, p);
    addMesh(bGeo, berry, 0.012, 0.002, -0.01, p);
    addMesh(bGeo, berry, -0.002, -0.011, -0.009, p);
  },

  // 02-02 산타 흰 수염: 풍성한 입체 콧수염 2갈래 + 턱과 양 볼을 감싸는 로우폴리 흰 수염
  xmas_beard(g) {
    const white = flat('#f7f8fa');
    const cream = flat('#e7ebf0');

    // 콧수염 (좌우로 풍성하게 뻗고 끝이 살짝 올라감)
    for (const s of [-1, 1]) {
      const m1 = addMesh(new THREE.IcosahedronGeometry(0.036, 1), white, s * 0.026, -0.04, -0.168, g);
      m1.scale.set(1.25, 0.72, 0.72);
      m1.rotation.z = s * 0.22;
      const m2 = addMesh(new THREE.IcosahedronGeometry(0.026, 1), white, s * 0.064, -0.042, -0.156, g);
      m2.scale.set(1.2, 0.65, 0.68);
      m2.rotation.set(0, -s * 0.35, -s * 0.28);
    }

    // 메인 턱수염 (정면·아래로 풍성하게 떨어지는 다면체 덩어리)
    const chinMain = addMesh(new THREE.IcosahedronGeometry(0.088, 1), cream, 0, -0.105, -0.132, g);
    chinMain.scale.set(1.12, 0.96, 0.68);
    const chinTip = addMesh(new THREE.ConeGeometry(0.068, 0.095, 6), white, 0, -0.155, -0.145, g);
    chinTip.rotation.x = Math.PI - 0.25;
    chinTip.scale.set(1.08, 1, 0.62);

    // 양쪽 볼·구레나룻 수염 (머리 곡면을 따라 감싸기)
    for (const s of [-1, 1]) {
      const sideLow = addMesh(new THREE.IcosahedronGeometry(0.056, 1), white, s * 0.072, -0.096, -0.125, g);
      sideLow.scale.set(0.92, 1.05, 0.72);
      sideLow.rotation.y = -s * 0.48;

      const cheek = addMesh(new THREE.IcosahedronGeometry(0.044, 1), cream, s * 0.115, -0.062, -0.092, g);
      cheek.scale.set(0.75, 1.25, 0.68);
      cheek.rotation.y = -s * 0.85;

      const tuft = addMesh(new THREE.ConeGeometry(0.03, 0.06, 5), white, s * 0.058, -0.142, -0.132, g);
      tuft.rotation.set(Math.PI - 0.18, 0, s * 0.22);
    }
  },
};

export const ACCS = [
  ['mask', '영웅 가면', 'rare', null, 'head_mask'],
  ['xmas_nose', '루돌프 빨간 코', 'common', 'xmas'],
  ['xmas_holly', '호랑가시나무', 'common', 'xmas'],
  ['xmas_beard', '산타 흰 수염', 'rare', 'xmas'],
].map(([id, name, grade, pool, item]) => ({ id, name, grade, pool, ...(item ? { item } : {}) })); // item = 아이템 id가 acc_<id>가 아닐 때
const HIDE_FACE = new Set([]); // 얼굴 아이템을 가리는 악세사리 (12/16 사용자: 🦸 영웅 가면은 얼굴을 끄지 않고 위에 얹기만 — 눈은 가려도 되고 입·볼이 보이게)
const HIDE_HEAD = new Set();
const ATTACH = {}; // 부착 위치: 기본 'head'(머리 중심), 'body'(몸 루트 — 어깨·등 파츠)

export function makeAcc(id, char) {
  if (!BUILD[id]) return null;
  const group = new THREE.Group();
  const r = BUILD[id](group, char) || null;
  const update = typeof r === 'function' ? r : r?.update || null;
  return {
    group,
    update,
    react: r?.react || null,
    setRally: r?.setRally || null,
    setFirstPerson: r?.setFirstPerson || null,
    hideFace: HIDE_FACE.has(id),
    hideHead: HIDE_HEAD.has(id),
    attach: r?.attach || ATTACH[id] || 'head',
  };
}
// 다른 파일에서 악세사리 더하기 (games/kimch/darkLook.js · series/). hideFace: 얼굴 아이템을 가림 · hideHead: 흰 머리까지 숨김 · attach: 'head' | 'body'
export function addAcc(id, build, { hideFace = false, hideHead = false, attach = 'head' } = {}) {
  BUILD[id] = build;
  if (hideFace) HIDE_FACE.add(id);
  if (hideHead) HIDE_HEAD.add(id);
  if (attach && attach !== 'head') ATTACH[id] = attach;
}

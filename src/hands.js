// 떠 있는 손 (docs/dev/hands.md). 팔 없이 동그란 손 2개만 몸 옆에 둥둥 — 보기만 다름(판정·네트워크 그대로)
// 탁구채 손 = char.arm 그룹(손잡이 자리)에 붙어 휘두르기를 그대로 따라감 · 반대 손 = char.body에 붙고, 무언가 들면 그 물건 그룹으로 옮겨 붙음
import * as THREE from 'three';
import { shared } from './util.js';

// 크기(반지름 m)·색 후보 — 1단계 시안에서 사용자가 고름
export const HAND_SIZE = { S: 0.045, M: 0.058, L: 0.072 };
export const HAND_COLOR = { white: '#f6f5f1', gray: '#d9d5cc', outfit: null }; // outfit = 입은 옷의 가장 큰 부품 색
export const OFF_REST = new THREE.Vector3(-0.27, 0.8, -0.1); // 빈 반대 손 자리 (음식 드는 자리 HOLD.A 근처)

const geo = shared(new THREE.SphereGeometry(1, 20, 14)); // 모두 같이 쓰는 모양 (크기는 scale로, 사람을 지울 때 안 버림)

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

// ── 진짜 캐릭터의 손 (makeCharacter가 부름). 사용자 확정(12/1): 1번 = 작게(4.5cm) · 흰색(몸과 같은 색) · 팔 있는 옷은 숨기기
export const HAND_R = HAND_SIZE.S;
const MATCH_Z = -0.4; // 경기 자세에서 탁구채의 앞뒤 자리 (scene.js custom)
export const OFF_MATCH = new THREE.Vector3(-0.3, 0.86, -0.18); // 경기 자세의 반대 손 (몸 앞 조금 왼쪽)
// 돌려줌: { paddle, off, rest, holding, paddleHeld, syncPaddle(), gripPaddleIn(group, x, y, z), releasePaddle(), setShown(v), setOwnArms(v), holdIn(group, x, y, z), release(), sway(t, walk, phase) }
export function makeHands(char) {
  const mk = () => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: HAND_COLOR.white })); m.scale.setScalar(HAND_R); m.castShadow = true; return m; };
  const paddle = mk(), off = mk();
  char.arm.add(paddle); // 손잡이를 쥔 주먹 (손잡이 0~0.1의 아래쪽)
  char.body.add(off);
  let shown = true, own = false;
  const upd = () => { paddle.visible = off.visible = shown && !own; };
  const api = {
    paddle, off, rest: OFF_REST.clone(), holding: null, busy: false, // busy = 다른 곳(쓰다듬기 등)이 반대 손을 움직이는 중
    syncPaddle() { if (!api.paddleHeld) paddle.position.set(0, char.paddleModel?.userData.gripY ?? 0.035, (char.paddleModel?.userData.gripZ ?? MATCH_Z) + char.handle.position.z - MATCH_Z); }, // gripZ는 경기 자리 기준 (광장처럼 몸에 붙여 들면 그만큼 따라감) · gripY = 자루가 긴 신화 탁구채 (mythPaddles.js)
    // 탁구채 손을 다른 물건에 붙이기 (낚싯대 릴 손잡이 등) — 탁구채는 부르는 쪽이 숨김
    paddleHeld: null,
    gripPaddleIn(group, x, y, z) { group.add(paddle); paddle.position.set(x, y, z); api.paddleHeld = group; },
    releasePaddle() { if (api.paddleHeld) { char.arm.add(paddle); api.paddleHeld = null; } api.syncPaddle(); },
    // 낚시 중·김제빵 바게트 등 탁구채를 숨길 때 같이 숨김
    setShown(v) { shown = v; upd(); },
    // 팔·날개가 있는 옷(곰 인형탈·곰젤리·병아리·펭귄)이면 숨김 (사용자 확정 12/1)
    setOwnArms(v) { own = v; upd(); },
    get own() { return own; }, // 감정표현: 팔 있는 옷이면 손 없이 몸 동작 + 옷 반응(emotes.md)
    // 반대 손을 물건 그룹에 붙이기 (물건이 입으로 가면 손도 같이)
    holdIn(group, x, y, z) { group.add(off); off.position.set(x, y, z); api.holding = group; },
    release() { if (api.holding) { (char.chest || char.body).add(off); api.holding = null; } off.position.copy(api.rest); },
    // 빈손: 숨쉬듯 살랑 + 걸을 때 앞뒤로 (walk 0~1, phase = 걸음 박자)
    sway(t, walk = 0, phase = 0) {
      if (api.holding || api.busy) return;
      off.position.set(api.rest.x, api.rest.y + Math.sin(t * 2.2) * 0.01, api.rest.z + walk * Math.sin(phase) * 0.07);
    },
  };
  api.syncPaddle(); api.release();
  return api;
}

// ── 시안 페이지용: 캐릭터의 손 모양(크기·색)만 바꿔 보기
export function addHands(char, { size = 'S', color = 'white' } = {}) {
  const h = char.hands;
  let style = { size, color };
  const api = {
    paddle: h.paddle, off: h.off,
    get holding() { return h.holding; },
    setStyle(s) {
      style = { ...style, ...s };
      const r = HAND_SIZE[style.size];
      h.paddle.scale.setScalar(r); h.off.scale.setScalar(r);
      const col = style.color === 'outfit' ? outfitColor(char, [h.paddle, h.off, ...(h.holding ? [h.holding] : [])]) : HAND_COLOR[style.color] || style.color;
      h.paddle.material.color.set(col); h.off.material.color.set(col);
    },
    holdIn: h.holdIn, release: h.release,
    tick(t, walk = 0) { h.syncPaddle(); h.sway(t, walk, t * 7); },
  };
  api.setStyle(style);
  return api;
}

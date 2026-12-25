// 🐱 ♥5 탁구할 때 고양이 (docs/dev/cats.md 5단계 일부 · 사용자 12/4 A안): 내 쪽 탁구대 끝 옆 바닥에 앉아 공을 따라 고개를 돌림
//  · 내 득점 → 탁구대 내 쪽 모서리로 폴짝 올라와 '냥!' → 1.6초 뒤 내려감(다음 서브 전) · 상대 득점 → 귀 접힘
//  · 이기면 세 번 폴짝, 지면 귀 접힘
//  · **내 화면에서만**(네트워크 메시지·판정 그대로). 관전 땐 없음. 고양이 = 데리고 다니는 ♥5 고양이(없으면 선착장에 둔 ♥5 중 하트 가장 높은 · 우리 집에 둔 고양이는 안 옴)
//  · 시간은 performance.now 기준 — 보기만 하므로 결정론과 상관없음
import * as THREE from 'three';
import { account } from '../../account.js';
import { HALF_L, HALF_W, TY, sideSign } from '../../physics.js';
import { playMeow } from '../../audio.js';
import { COATS, makeCat, setCatWear } from './models.js';
import { CAT_IDS, heartOf } from './rules.js';
import { followList, placeOf } from './follow.js';

const SCALE = 0.75, JUMP = 0.45, STAY = 1.6;
let cat = null; // { id, m, g, s, floor, top, yaw, jump, earT, hopT, hops }

function pickCat() {
  if (!account.loggedIn || !account.cats) return null;
  const five = (id) => heartOf(account.cats[id]?.pts) >= 5;
  return followList().find(five) || CAT_IDS.filter((id) => five(id) && placeOf(id) !== 'home').sort((a, b) => account.cats[b].pts - account.cats[a].pts)[0] || null;
}
let nyaTex = null;
function nya(pos) {
  if (!nyaTex) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    const x = cv.getContext('2d'); x.font = 'bold 44px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = '#fff'; x.strokeText('냥!', 64, 34); x.fillStyle = '#ff7b54'; x.fillText('냥!', 64, 34);
    nyaTex = new THREE.CanvasTexture(cv);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nyaTex, depthWrite: false, transparent: true }));
  sp.scale.set(0.36, 0.18, 1); sp.position.copy(pos); sp.position.y += 0.55;
  cat.g.parent.add(sp);
  cat.floats.push({ sp, t0: performance.now() / 1000, y0: sp.position.y });
}
const meow = (kind) => { try { playMeow(kind, COATS[cat.id]?.meow || 1); } catch { /* 소리 꺼짐 */ } };

export function matchCatStart(world, mySide) {
  matchCatStop();
  const id = pickCat();
  if (!id) return;
  const s = sideSign(mySide), m = makeCat(id), g = new THREE.Group();
  m.scale.setScalar(SCALE); g.add(m); world.scene.add(g);
  setCatWear(m, account.cats[id].outfit || {});
  // 내가 보는 쪽 기준 오른쪽(카메라는 내 쪽 끝에서 -s 방향을 봄 → 오른쪽 = +s·x)
  const floor = new THREE.Vector3(s * (HALF_W + 0.3), 0, s * HALF_L * 0.4); // 내 쪽 반의 가운데쯤 옆 바닥 (카메라에 너무 가까우면 잘림)
  const top = new THREE.Vector3(s * (HALF_W - 0.16), TY, s * (HALF_L - 0.4));
  g.position.copy(floor);
  cat = { id, m, g, s, floor, top, yaw: s > 0 ? Math.PI : 0, jump: null, on: false, earT: -9, hopT: -9, hops: [], floats: [] };
}
export function matchCatStop() {
  if (!cat) return;
  for (const f of cat.floats) { f.sp.parent?.remove(f.sp); f.sp.material.dispose(); }
  cat.g.parent?.remove(cat.g);
  cat.g.traverse((o) => o.geometry?.dispose());
  cat = null;
}
function jumpTo(up, t) { cat.jump = { t0: t, up }; }

// game.js onEvent에서 (point · gameOver)
export function matchCatEvent(ev, mySide) {
  if (!cat) return;
  const t = performance.now() / 1000;
  if (ev.type === 'point') {
    if (ev.winner === mySide) { if (!cat.on && !cat.jump) jumpTo(true, t); meow('hi'); }
    else cat.earT = t;
  } else if (ev.type === 'gameOver') {
    if (ev.winner === mySide) { cat.hops = [t + 0.2, t + 0.75, t + 1.3]; setTimeout(() => cat && meow('happy'), 400); }
    else cat.earT = t + 0.3;
  }
}

// game.js update에서 매 프레임 (ball = 공 위치)
export function matchCatFrame(ball) {
  if (!cat) return;
  const t = performance.now() / 1000;
  let pose = 'sit';
  if (cat.jump) {
    const k = Math.min(1, (t - cat.jump.t0) / JUMP), a = cat.jump.up ? k : 1 - k;
    cat.g.position.lerpVectors(cat.floor, cat.top, a);
    cat.g.position.y += Math.sin(k * Math.PI) * 0.3;
    pose = 'stand';
    if (k >= 1) { cat.on = cat.jump.up; cat.onT = t; if (cat.on) nya(cat.g.position); cat.jump = null; }
  } else if (cat.on && t - cat.onT > STAY) jumpTo(false, t);
  // 공 쪽을 봄 (탁구대 위에선 상대 쪽으로 살짝)
  const want = Math.atan2(ball.x - cat.g.position.x, ball.z - cat.g.position.z);
  let dy = want - cat.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  cat.yaw += dy * 0.12;
  cat.g.rotation.y = cat.yaw;
  const fx = cat.m.userData.fx;
  const ek = t - cat.earT; fx.ear = ek >= 0 && ek < 1.4 ? Math.min(1, (1.4 - ek) * 2) : 0;
  while (cat.hops.length && t > cat.hops[0] + 0.45) cat.hops.shift();
  const hk = cat.hops.length ? t - cat.hops[0] : -1; fx.hop = hk >= 0 && hk < 0.45 ? Math.sin((hk / 0.45) * Math.PI) * 0.3 : 0;
  fx.tailUp = cat.on || !!cat.jump || cat.hops.length > 0;
  cat.m.userData.anim(t + cat.m.id, pose);
  for (let i = cat.floats.length - 1; i >= 0; i--) {
    const f = cat.floats[i], k = (t - f.t0) / 1.2;
    if (k >= 1) { f.sp.parent?.remove(f.sp); f.sp.material.dispose(); cat.floats.splice(i, 1); continue; }
    f.sp.position.y = f.y0 + 0.35 * k; f.sp.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  }
}
export const matchCatDebug = () => cat;

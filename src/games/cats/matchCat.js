// 🐱 ♥5 탁구할 때 고양이 (docs/dev/cats.md 5단계 일부 · 사용자 12/4 A안): 내 쪽 탁구대 끝 옆 바닥에 앉아 공을 따라 고개를 돌림
//  · 내 득점 → 탁구대 내 쪽 모서리로 폴짝 올라와 두 발로 응원 + '냥!' → 1.3초 뒤 내려감(다음 서브 전) · 상대 득점 → 시무룩
//  · 랠리가 10번 이어질 때마다 엉덩이 실룩 · 이기면 계속 응원, 지면 오래 시무룩
//  · 모형 = 새 고양이 한 마리(newCat.js). 한 번 만든 고양이는 다음 경기에도 씀
//  · **내 화면에서만**(네트워크 메시지·판정 그대로). 관전 땐 없음. 고양이 = 데리고 다니는 ♥5 고양이(없으면 선착장에 둔 ♥5 중 하트 가장 높은 · 우리 집에 둔 고양이는 안 옴)
//  · 시간은 performance.now 기준 — 보기만 하므로 결정론과 상관없음
import * as THREE from 'three';
import { QUIET, popInk } from '../../quietTag.js';
import { account } from '../../account.js';
import { HALF_L, HALF_W, TY, sideSign } from '../../physics.js';
import { playMeow } from '../../audio.js';
import { COATS } from './models.js';
import { LEN, hopAt, makeNewCat } from './newCat.js';
import { cheerCat } from './follow.js';

const SCALE = 0.75, STAY = 1.3, WIN = 3.4, LONG = 10; // 탁구대 위에 있는 시간 · 이겼을 때 응원(초) · 긴 랠리
const figs = {};
let cat = null; // { id, m, g, s, floor, top, yaw, jump, on, cheerT(이 시각까지 응원), sadT·sadS(시무룩), huntT, shots }

let nyaTex = null;
function nya(pos) {
  if (!nyaTex) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    const x = cv.getContext('2d'); x.font = 'bold 44px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (QUIET()) popInk(x, '냥!', 64, 34, '#ffe3b0');
    else { x.lineWidth = 8; x.strokeStyle = '#fff'; x.strokeText('냥!', 64, 34); x.fillStyle = '#ff7b54'; x.fillText('냥!', 64, 34); }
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
  const id = cheerCat();
  if (!id) return;
  const s = sideSign(mySide), m = (figs[id] ||= makeNewCat(id)), g = new THREE.Group();
  m.scale.setScalar(SCALE); g.add(m); world.scene.add(g);
  m.userData.wear(account.cats[id].outfit || {}); m.userData.look.fill(0); m.userData.anim(performance.now() / 1000, 'sit');
  // 내가 보는 쪽 기준 오른쪽(카메라는 내 쪽 끝에서 -s 방향을 봄 → 오른쪽 = +s·x)
  const floor = new THREE.Vector3(s * (HALF_W + 0.3), 0, s * HALF_L * 0.4); // 내 쪽 반의 가운데쯤 옆 바닥 (카메라에 너무 가까우면 잘림)
  const top = new THREE.Vector3(s * (HALF_W - 0.16), TY, s * (HALF_L - 0.4));
  g.position.copy(floor);
  cat = { id, m, g, s, floor, top, yaw: s > 0 ? Math.PI : 0, jump: null, on: false, last: 0, cheerT: -9, sadT: -9, sadS: 0, huntT: -9, shots: 0, floats: [] };
}
export function matchCatStop() {
  if (!cat) return;
  for (const f of cat.floats) { f.sp.parent?.remove(f.sp); f.sp.material.dispose(); }
  cat.g.parent?.remove(cat.g);
  cat = null;
}
function jumpTo(up, t) { cat.jump = { t0: t, up }; }

// game.js onEvent에서 (point · gameOver)
export function matchCatEvent(ev, mySide) {
  if (!cat) return;
  const t = performance.now() / 1000;
  if (ev.type === 'shot') { if (++cat.shots % LONG === 0) cat.huntT = t; }
  else if (ev.type === 'point') {
    cat.shots = 0; cat.huntT = -9;
    if (ev.winner === mySide) { if (!cat.on && !cat.jump) jumpTo(true, t); meow('hi'); }
    else { cat.sadT = t; cat.sadS = 1.6; }
  } else if (ev.type === 'gameOver') {
    if (ev.winner === mySide) { cat.cheerT = t + WIN; setTimeout(() => cat && meow('happy'), 400); }
    else { cat.sadT = t + 0.3; cat.sadS = 6; }
  }
}

// game.js update에서 매 프레임 (ball = 공 위치)
export function matchCatFrame(ball) {
  if (!cat) return;
  const t = performance.now() / 1000, dt = Math.min(0.1, t - (cat.last || t)); cat.last = t;
  const g = cat.g, u = cat.jump ? t - cat.jump.t0 : 0; let pose = 'sit';
  if (cat.jump) {
    const k = hopAt(u), [a, b] = cat.jump.up ? [cat.floor, cat.top] : [cat.top, cat.floor];
    g.position.lerpVectors(a, b, k); g.position.y += Math.sin(k * Math.PI) * 0.3;
    pose = 'hop';
    if (u >= LEN.hop) { cat.on = cat.jump.up; cat.onT = t; if (cat.on) nya(g.position); cat.jump = null; pose = cat.on ? 'cheer' : 'sit'; }
  } else if (cat.on) { pose = 'cheer'; if (t - cat.onT > STAY && t > cat.cheerT) { jumpTo(false, t); pose = 'hop'; } }
  else if (t < cat.cheerT && t > cat.cheerT - WIN) pose = 'cheer';
  else if (t > cat.sadT && t < cat.sadT + cat.sadS) pose = 'sulk';
  else if (t < cat.huntT + LEN.hunt) pose = 'hunt';
  // 공 쪽을 봄: 고개가 먼저, 많이 돌아가면 몸도 (앉은 채 몸이 빙빙 돌지 않게). 뛸 땐 뛰는 쪽, 응원은 나(화면) 쪽
  const turn = (to) => { const d = to - cat.yaw; return Math.atan2(Math.sin(d), Math.cos(d)); }, ease = 1 - Math.exp(-dt * 7);
  const ball1 = turn(Math.atan2(ball.x - g.position.x, ball.z - g.position.z)), L = cat.m.userData.look;
  if (pose === 'hop') { const q = cat.jump || { up: true }; cat.yaw += turn(Math.atan2((cat.top.x - cat.floor.x) * (q.up ? 1 : -1), (cat.top.z - cat.floor.z) * (q.up ? 1 : -1))) * (1 - Math.exp(-dt * 16)); }
  else if (pose === 'cheer') cat.yaw += turn(cat.s > 0 ? 0 : Math.PI) * ease;
  else cat.yaw += (Math.abs(ball1) > 0.75 ? ball1 - Math.sign(ball1) * 0.75 : 0) * ease;
  const look = pose === 'sit' ? Math.max(-0.75, Math.min(0.75, ball1)) : 0; L[1] += (look - L[1]) * (1 - Math.exp(-dt * 10));
  g.rotation.y = cat.yaw;
  cat.m.userData.anim(t, pose);
  for (let i = cat.floats.length - 1; i >= 0; i--) {
    const f = cat.floats[i], k = (t - f.t0) / 1.2;
    if (k >= 1) { f.sp.parent?.remove(f.sp); f.sp.material.dispose(); cat.floats.splice(i, 1); continue; }
    f.sp.position.y = f.y0 + 0.35 * k; f.sp.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  }
}
export const matchCatDebug = () => cat;

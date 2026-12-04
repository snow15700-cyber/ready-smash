// 🏆 경기 끝 승리 포즈 (docs/dev/emotes.md 4단계): 이긴 사람(2대2는 둘 다)이 옷장에서 고른 감정표현 4칸 중 하나를 함
// - 모든 화면(선수·관전 거품·관중석)에서 같은 포즈: '방 코드 + 점수 (+ 자리)'로 정한 랜덤 — 새 메시지 없음
// - 진 사람·김제빵은 안 함(김제빵 꾸미기엔 감정표현이 없음). 건너뛰기 없음
// - 구도(사용자 12/4): 이긴 팀 탁구대 뒤쪽 시점 — 이긴 사람은 그 자리에서 뒤돌아서(카메라 쪽) 포즈,
//   뒤로 탁구대, 그 너머 진 사람들이 작게. **모든 화면**(선수·관전 거품·관중석)이 같은 구도
// - 17 SIUUUUUU는 카메라 뒤쪽에서 달려옴: 원래 자리보다 뒤(카메라 뒤)에서 탁구대 쪽으로 달려와 반 바퀴 착지 → 카메라를 봄
// 보기만 다름 (판정·경기 메시지 그대로)
import * as THREE from 'three';
import { EMOTES, TIME, emoteCurve, emoteSfx, playEmote } from './emotes.js';
import { ITEM, emoteSlots } from './items.js';
import { playEmoteSfx } from './audio.js';
import { sideSign } from './physics.js';
import { CHAR_Z } from './scene.js';

const LEAD = 0.35; // 카메라가 옮겨 가는 동안 기다렸다가 포즈 시작
const HOLD = 1.4; // 일반(멈춘 포즈) 유지 시간
const NO_POSE = 2.8; // 아무도 포즈가 없을 때 결과 화면 길이 (예전 결과 띠와 같게)
const MIN = 3, MAX = 4.6; // 포즈가 있을 때 결과 화면 길이 범위 (초)
const SIU_BEHIND = 0.9; // SIUUUUUU는 카메라보다 이만큼 더 뒤에서 달려 나옴
// 카메라: r = 이긴 사람에게서 떨어진 거리, y = 높이, lookY = 보는 높이, side = 옆으로 비킴
const CAM = {
  one: { r: 2.6, y: 1.5, lookY: 0.72, side: 0.4 }, // 1대1: 이긴 사람 뒤쪽 2.6m (탁구대·진 사람이 그 너머로)
  two: { r: 3.3, y: 1.6, lookY: 0.72, side: 0.3 }, // 2대2 (두 명이 들어오게)
  angler: { r: 2.2, y: 1.45, lookY: 1.0, side: 0.35 }, // 23 강태공 1대1 클로즈업 (머리 위 물고기까지)
};

// 문자열 → 32비트 수 (모든 PC에서 같게)
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
// 그 사람이 고른 4칸 중 하나 (없으면 null)
export function pickPose(look, seed) {
  const ids = emoteSlots(look).filter((id) => id && EMOTES[ITEM[id]?.emote]);
  return ids.length ? ITEM[ids[hash(seed) % ids.length]].emote : null;
}
// 포즈 하나 길이 (준비 → 동작 → 유지, 돌아오기 전에 화면이 끝남)
const poseLen = (id) => TIME.ready + (EMOTES[id].len ?? (EMOTES[id].go ?? TIME.go) + HOLD);

// 경기 끝: 누가 무엇을 할지 정함. 돌려줌 { dur(결과 화면 길이), ... } — game.vic
export function startVictory(game, winner, score) {
  const two = game.mode === '2v2';
  const looks = game.looks || [[], []];
  const list = [];
  for (const slot of two ? [0, 1] : [0]) {
    const id = pickPose(looks[winner]?.[slot], `${game.code || ''}|${score[0]}:${score[1]}|${slot}`);
    if (id) list.push({ slot, id, c: game.charOf(winner, slot), play: null, a: 0 });
  }
  const len = list.reduce((m, p) => Math.max(m, poseLen(p.id)), 0);
  const cam = two ? CAM.two : list[0]?.id === 'angler' ? CAM.angler : CAM.one;
  return {
    winner, list, t0: null, cam, run: cam.r + SIU_BEHIND,
    dur: list.length ? Math.min(MAX, Math.max(MIN, LEAD + len + 0.35)) : NO_POSE,
  };
}

// 매 프레임 (game.update에서 캐릭터 움직임 다음에): 포즈를 덮어씀
export function tickVictory(game, v, now) {
  if (v.t0 == null) v.t0 = now;
  const m = sideSign(v.winner);
  for (const p of v.list) {
    const c = p.c;
    if (!p.play) {
      p.rotY = c.group.rotation.y;
      c.setOpacity(1, 1); // 내 캐릭터(반투명)도 또렷하게
      c.fade = null;
      if (p.id !== 'siu') c.group.rotation.y = p.rotY + Math.PI; // 그 자리에서 뒤돌아서 카메라를 보게
      p.play = playEmote(c, p.id, { run: v.run });
    }
    // SIUUUUUU: 원래 자리보다 달려올 거리만큼 뒤에서 시작 → 원래 자리에 착지
    if (p.id === 'siu') c.group.position.z = m * (game.charZ[v.winner][p.slot] + v.run);
    // 결과 화면 동안 돌아오지 않고 마지막 자세 그대로 (고급·전설은 len초 동작 끝에서 멈춤)
    const len = EMOTES[p.id].len;
    const age = Math.min(now - v.t0 - LEAD, len ? TIME.ready + len - 1e-3 : 1e9);
    const k = emoteCurve(p.id, age, 1e9);
    p.play.tick(now, k.k, k.dip, k.a);
    for (const s of emoteSfx(p.id, p.a, k.a)) playEmoteSfx(s);
    p.a = k.a;
  }
}

// 결과 화면 동안인지 (관전 거품은 경기 채널이 늦게 닫히면 그 뒤엔 원래 카메라로)
export const victoryCamOn = (v, now) => !!v && (v.t0 == null || now - v.t0 < v.dur);
// 카메라(모든 화면): 이긴 팀 탁구대 뒤쪽으로 부드럽게
const tp = new THREE.Vector3(), tl = new THREE.Vector3();
export function victoryCam(game, v, dt) {
  const w = game.w, cam = w.camera, m = sideSign(v.winner), C = v.cam;
  const slots = game.mode === '2v2' ? [0, 1] : [0];
  const x = slots.reduce((s, sl) => s + game.charX[v.winner][sl], 0) / slots.length;
  const z = m * CHAR_Z;
  // 뒤 = 탁구대에서 먼 쪽(+m). 옆으로 조금 비켜서 비스듬히
  tp.set(x + C.side * m, C.y, z + m * C.r);
  tl.set(x, C.lookY, z);
  if (!v.camFrom) { v.camFrom = cam.position.clone(); v.lookFrom = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(3).add(cam.position); v.camK = 0; }
  v.camK = Math.min(1, v.camK + dt / 0.6);
  const e = v.camK * v.camK * (3 - 2 * v.camK);
  cam.position.lerpVectors(v.camFrom, tp, e);
  cam.lookAt(tl.clone().sub(v.lookFrom).multiplyScalar(e).add(v.lookFrom));
}

// 끝 (경기 화면을 닫을 때): 손·탁구채·방향을 원래대로 (캐릭터는 다음 경기에 다시 씀)
export function endVictory(v) {
  for (const p of v?.list || []) {
    if (!p.play) continue;
    p.play.clear();
    p.c.group.rotation.y = p.rotY;
  }
}

// 🏆 경기 끝 승리 포즈 (docs/dev/emotes.md 4단계): 이긴 사람(2대2는 둘 다)이 옷장에서 고른 감정표현 4칸 중 하나를 함
// - 순서(사용자 12/4): ① 도열 2초 — 결과 띠가 가운데, 이긴 사람은 시작 연출처럼 자기 자리에 일자로 서서(카메라 쪽, 탁구채는 몸 옆)
//   머리 위 이름 + 칭호 → ② 포즈 4.5초 — 결과 띠는 위로 올라가 작고 살짝 투명하게(hud.js), 이름표는 숨김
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
import { holdPose } from './ui/stage.js';
import { smoothstep as ease } from './util.js';

const LINE = 2; // ① 도열 (결과 띠 가운데) 시간
const POSE = 4.5; // ② 포즈 시간 (결과 띠는 위로)
const NO_POSE = 2.8; // 아무도 포즈가 없을 때 결과 화면 길이 (도열만)
const MOVE = 0.5; // 경기 자리 → 도열 자리로 걸어가는 시간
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

// 경기 끝: 누가 무엇을 할지 정함. 돌려줌 { dur(결과 화면 길이), ... } — game.vic
export function startVictory(game, winner, score) {
  const two = game.mode === '2v2';
  const looks = game.looks || [[], []];
  const list = []; // 이긴 사람 모두 (포즈가 없으면 id = null — 도열·이름표만)
  for (const slot of two ? [0, 1] : [0]) {
    const id = pickPose(looks[winner]?.[slot], `${game.code || ''}|${score[0]}:${score[1]}|${slot}`);
    list.push({ slot, id, c: game.charOf(winner, slot), play: null, a: 0, from: null });
  }
  const any = list.some((p) => p.id);
  const cam = two ? CAM.two : list[0].id === 'angler' ? CAM.angler : CAM.one;
  return {
    winner, list, t0: null, cam, run: cam.r + SIU_BEHIND,
    line: any ? LINE : null, // 결과 띠가 위로 올라가는 시각 (포즈가 없으면 안 올라감)
    dur: any ? LINE + POSE : NO_POSE,
  };
}

// 이 캐릭터는 승리 화면이 움직임 (game.update의 경기 움직임에서 뺌)
export const victoryOwns = (v, c) => !!v && v.list.some((p) => p.c === c);

// 매 프레임 (game.update에서 캐릭터 움직임 다음에)
export function tickVictory(game, v, now) {
  if (v.t0 == null) v.t0 = now;
  const t = now - v.t0, m = sideSign(v.winner), two = game.mode === '2v2';
  const names = game.playerNames, titles = game.playerTitles;
  for (const [i, p] of v.list.entries()) {
    const c = p.c;
    if (!p.from) { // 처음: 경기 자리·방향 기억, 또렷하게, 탁구채는 몸 옆
      p.from = c.group.position.clone();
      p.rotY = c.group.rotation.y;
      c.setOpacity(1, 1);
      c.fade = null;
      c.setHold(true);
    }
    // ① 도열: 시작 연출과 같은 자리(1대1 가운데, 2대2 좌우 0.45m)로 걸어가며 카메라 쪽으로 돌아섬
    const k = ease(Math.min(1, t / MOVE));
    const x = two ? (p.slot === 0 ? -0.45 : 0.45) * m : 0;
    c.group.position.set(p.from.x + (x - p.from.x) * k, 0, p.from.z + (m * CHAR_Z - p.from.z) * k);
    c.group.rotation.y = p.rotY + Math.PI * k;
    const posing = p.id && t >= LINE;
    c.setTag(posing ? null : names?.[v.winner]?.[p.slot] || null, false, titles?.[v.winner]?.[p.slot] || '');
    if (!posing) { c.body.rotation.set(0, 0, 0); c.body.position.y = Math.sin(now * 2.6 + i) * 0.008; holdPose(c, now, i); continue; }
    // ② 포즈
    if (!p.play) {
      if (p.id === 'siu') c.group.rotation.y = p.rotY; // SIUUUUUU는 카메라 뒤로 빠졌다가 탁구대 쪽으로 달려옴
      p.play = playEmote(c, p.id, { run: v.run });
    }
    if (p.id === 'siu') { c.group.rotation.y = p.rotY; c.group.position.z = m * (CHAR_Z + v.run); }
    // 끝까지 돌아오지 않고 마지막 자세 그대로 (고급·전설은 len초 동작 끝에서 멈춤)
    const len = EMOTES[p.id].len;
    const age = Math.min(t - LINE, len ? TIME.ready + len - 1e-3 : 1e9);
    const e = emoteCurve(p.id, age, 1e9);
    p.play.tick(now, e.k, e.dip, e.a);
    for (const s of emoteSfx(p.id, p.a, e.a)) playEmoteSfx(s);
    p.a = e.a;
  }
}

// 결과 화면 동안인지 (관전 거품은 경기 채널이 늦게 닫히면 그 뒤엔 원래 카메라로)
export const victoryCamOn = (v, now) => !!v && (v.t0 == null || now - v.t0 < v.dur);
// 카메라(모든 화면): 이긴 팀 탁구대 뒤쪽으로 부드럽게
const tp = new THREE.Vector3(), tl = new THREE.Vector3();
export function victoryCam(game, v, dt) {
  const w = game.w, cam = w.camera, m = sideSign(v.winner), C = v.cam;
  const x = 0, z = m * CHAR_Z; // 도열 자리 가운데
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
    if (!p.from) continue;
    p.play?.clear();
    p.c.group.rotation.y = p.rotY;
    p.c.setHold(false);
    p.c.setTag(null);
  }
}

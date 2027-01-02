// 🏆 경기 끝 승리 포즈 (docs/dev/emotes.md 4단계): 이긴 사람(2대2는 둘 다)이 옷장에서 고른 감정표현 4칸 중 하나를 함
// - 순서(사용자 12/4): ① 도열 — 결과 띠가 가운데, 이긴 사람은 시작 연출처럼 자기 자리에 일자로 서서(카메라 쪽, 탁구채는 몸 옆)
//   머리 위 이름 + 칭호 → ② 포즈 4.5초 — 결과 띠는 위로 올라가 작고 살짝 투명하게(hud.js), 이름표는 숨김
// - 🙋 포즈 고르기(12/14 사용자 요청, 대어잡이 📸 기념사진과 같게): 도열 동안 이긴 사람 화면에 내 4칸 단추(ui/victoryPick.js) →
//   고르면 경기 채널로 { k: 'vpose', id } (선수·관전 거품 모두 받음). 포즈는 고른 뒤(빨라도 도열 2초 뒤)에 시작.
//   PICK초 안에 안 고르면 이긴 사람 PC가 대신 '방 코드 + 점수 (+ 자리)' 랜덤을 골라 보냄 · 소식이 WAIT초까지 안 오면(나갔음) 받는 쪽도 같은 랜덤
// - 진 사람·김제빵은 안 함(김제빵 꾸미기엔 감정표현이 없음). 앞에 🎬 오늘의 명장면이 있으면(ui/finale.js) 도열 없이 바로 포즈, 고르기는 명장면 동안
// - 구도(사용자 12/4): 이긴 팀 탁구대 뒤쪽 시점 — 이긴 사람은 그 자리에서 뒤돌아서(카메라 쪽) 포즈,
//   뒤로 탁구대, 그 너머 진 사람들이 작게. **모든 화면**(선수·관전 거품·관중석)이 같은 구도
// - 17 SIUUUUUU는 카메라 뒤쪽에서 달려옴: 원래 자리보다 뒤(카메라 뒤)에서 탁구대 쪽으로 달려와 반 바퀴 착지 → 카메라를 봄
// 보기만 다름 (판정·경기 메시지 그대로)
import * as THREE from 'three';
import { EMOTES, TIME, emoteCurve, emoteSfx, playEmote } from './emotes.js';
import { getMythicEmote, isMythicEmote, playMythicVictory } from './mythicEmotes/index.js';
import { ITEM, emoteSlots } from './items.js';
import { BENDY } from './motion/emotePoses.js';
import { playEmoteSfx } from './audio.js';
import { sideSign } from './physics.js';
import { CHAR_Z } from './scene.js';
import { holdPose } from './ui/stage.js';
import { smoothstep as ease } from './util.js';

const LINE_CUT = 0.4; // 🎬 명장면을 본 뒤(ui/finale.js): 이미 줄 서 있는 장면으로 바로 바뀜
const LINE = 2; // ① 도열 (결과 띠 가운데) 가장 짧은 시간
export const PICK = 4; // 🙋 이긴 사람이 포즈를 고를 수 있는 시간 (지나면 내 PC가 랜덤으로 골라 보냄)
const WAIT = 6; // 남의 포즈 소식을 기다리는 가장 긴 시간 (그 뒤엔 같은 랜덤)
const POSE = 4.5; // ② 포즈 시간 (결과 띠는 위로)
const NO_POSE = 2.8; // 아무도 포즈가 없을 때 결과 화면 길이 (도열만)
const NO_POSE_FIN = 3.4; // 〃 명장면을 본 뒤 (띠가 올라가고 한 줄 기록을 읽는 시간)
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
const hasPose = (k) => !!(EMOTES[k] || isMythicEmote(k));
// 그 사람이 고른 4칸 (동작 키, 빈칸 뺌)
export const poseKeys = (look) => emoteSlots(look).filter((id) => id && hasPose(ITEM[id]?.emote)).map((id) => ITEM[id].emote);
// 그 사람이 고른 4칸 중 하나 (없으면 null)
export function pickPose(look, seed) {
  const ks = poseKeys(look);
  return ks.length ? ks[hash(seed) % ks.length] : null;
}

// 경기 끝: 누가 무엇을 할지 정함 — game.vic
// p.id: undefined = 아직 고르는 중 · null = 포즈 없음(4칸이 비었음) · 동작 키. p.at = 포즈 시작 시각(결과 화면 시작부터 초)
// v.dur·v.line은 모두 정해지면 생김 (그 전엔 null — game.js가 hud.resultTime으로 알려 줌)
// held = 🎬 명장면이 끝날 때까지 기다림: 그동안 포즈만 고르고, releaseVictory가 시작시킴
export function startVictory(game, winner, score, held = false) {
  const two = game.mode === '2v2';
  const looks = game.looks || [[], []];
  const seed = `${game.code || ''}|${score[0]}:${score[1]}`;
  const list = []; // 이긴 사람 모두 (포즈가 없으면 id = null — 도열·이름표만)
  for (const slot of two ? [0, 1] : [0]) {
    const keys = poseKeys(looks[winner]?.[slot]);
    const mine = !game.spectator && game.mySide === winner && game.mySlot === slot;
    list.push({ slot, keys, mine, id: keys.length ? undefined : null, at: null, fallback: pickPose(looks[winner]?.[slot], `${seed}|${slot}`), c: game.charOf(winner, slot), play: null, a: 0, from: null, mythPlay: null });
  }
  const loserSide = 1 - winner;
  const losers = (two ? [0, 1] : [0]).map((slot) => game.charOf(loserSide, slot)).filter(Boolean);
  const v = { winner, loserSide, list, losers, seed, score: [score[0], score[1]], rallyMax: game.ach?.rallyMax || 0, t0: null, cam: two ? CAM.two : CAM.one, run: 0, line: null, dur: null, t: 0, mythMain: null, held, line0: held ? LINE_CUT : LINE, off: 0, hideResult: false, resultShowAt: null };
  settle(v);
  return v;
}

// 포즈 정하기 (내가 눌렀거나 · 경기 채널 소식 · 시간이 다 됨). 돌려줌: 정해졌으면 true
export function choosePose(v, slot, id) {
  const p = v?.list.find((x) => x.slot === slot);
  if (!p || p.id !== undefined || !p.keys.includes(id)) return false; // 그 사람 4칸에 있는 것만 (남이 보낸 값은 믿지 않음)
  p.id = id;
  p.at = Math.max(v.line0, v.t);
  settle(v);
  return true;
}
// 내가 고를 차례인지 (이긴 사람 화면, 아직 안 골랐으면 내 4칸) — ui/victoryPick.js
export const myPick = (v) => v?.list.find((p) => p.mine && p.id === undefined) || null;

// 🎬 명장면이 끝남 (off = 경기 끝부터 지난 초 — 결과 띠 시간 계산용)
export function releaseVictory(game, v, off) {
  if (!v?.held) return;
  autoPick(game, v);
  v.held = false; v.off = off;
}
function autoPick(game, v) { const p = myPick(v); if (p && choosePose(v, p.slot, p.fallback)) game.send.pose?.(p.id); }
// 포즈를 고를 수 있는 남은 시간(초)
export const pickLeft = (game) => (game.vic.held ? (game.fin?.left() ?? 0) : PICK - (game.vic.t || 0));

// 모두 정해졌으면 결과 화면 길이·띠 올라가는 시각·카메라를 정함
function settle(v) {
  if (v.dur != null || v.list.some((p) => p.id === undefined)) return;
  const posing = v.list.filter((p) => p.id);
  if (!posing.length) { v.dur = v.held ? NO_POSE_FIN : NO_POSE; v.line = v.held ? LINE_CUT : null; return; }
  // 2v2 신화 충돌 규칙: 1명 신화 → 단독 메인(+팀원 피니시 합류) / 2명 모두 신화 → 랜덤 1명 메인(+다른 1명 피니시 합류)
  const myths = posing.filter((p) => isMythicEmote(p.id));
  if (myths.length) {
    const main = myths.length > 1 ? myths[hash(`${v.seed}|myth`) % myths.length] : myths[0];
    const def = getMythicEmote(main.id);
    const len = def?.len ?? 6.0;
    v.mythMain = main;
    v.line = main.at;
    v.dur = main.at + len;
    v.hideResult = true;
    v.resultShowAt = main.at + Math.max(0, len - 2.0);
    return;
  }
  v.line = Math.min(...posing.map((p) => p.at)); // 결과 띠가 위로 올라가는 시각
  v.dur = Math.max(...posing.map((p) => p.at)) + POSE;
  if (v.list.length === 1 && v.list[0].id === 'angler') v.cam = CAM.angler;
}

// 이 캐릭터는 승리 화면이 움직임 (game.update의 경기 움직임에서 뺌)
export const victoryOwns = (v, c) => !!v && !v.held && (v.list.some((p) => p.c === c) || (!!v.mythMain && v.losers.includes(c)));

// 매 프레임 (game.update에서 캐릭터 움직임 다음에)
export function tickVictory(game, v, now) {
  if (v.held) return;
  if (v.t0 == null) v.t0 = now;
  const t = now - v.t0, m = sideSign(v.winner), two = game.mode === '2v2';
  v.t = t;
  for (const p of v.list) { // 🙋 시간이 다 됨: 내 것은 랜덤으로 골라 알림 · 남의 것은 소식이 안 오면 같은 랜덤
    if (p.id !== undefined) continue;
    if (p.mine && t >= PICK) { if (choosePose(v, p.slot, p.fallback)) game.send.pose?.(p.id); }
    else if (!p.mine && t >= (v.off ? 1.5 : WAIT)) choosePose(v, p.slot, p.fallback);
  }
  const names = game.playerNames, titles = game.playerTitles;
  const myth = v.mythMain;
  // 🔴 신화 감정표현 전용 컷신 진행 중에는 메인 컷신이 승자·팀원·패자(1~2명)와 카메라를 모두 제어
  if (myth && t >= myth.at) {
    for (const p of v.list) {
      if (!p.from) {
        p.from = p.c.group.position.clone();
        p.rotY = p.c.group.rotation.y;
        p.c.setOpacity(1, 1);
        p.c.fade = null;
        p.c.setHold(true);
      }
      p.c.setTag(null);
    }
    if (!myth.mythPlay) {
      const mate = v.list.find((x) => x !== myth) || null;
      const loserSlots = two ? [0, 1] : [0];
      myth.mythPlay = playMythicVictory(myth.id, {
        world: game.w,
        winner: myth.c,
        teammate: mate?.c || null,
        losers: v.losers,
        sound: true,
        mode: 'victory',
        meta: {
          winnerName: names?.[v.winner]?.[myth.slot] || game.names?.[v.winner] || 'WINNER',
          teammateName: mate ? (names?.[v.winner]?.[mate.slot] || '') : '',
          loserNames: loserSlots.map((sl) => names?.[v.loserSide]?.[sl] || game.names?.[v.loserSide] || ''),
          score: [v.score[v.winner], v.score[v.loserSide]],
          rallyMax: v.rallyMax,
          is2v2: two,
          isPreview: false,
        },
      });
    }
    myth.mythPlay?.tick(Math.max(0, t - myth.at));
    return;
  }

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
    const k = v.off ? 1 : ease(Math.min(1, t / MOVE));
    const x = two && !myth ? (p.slot === 0 ? -0.45 : 0.45) * m : 0;
    c.group.position.set(p.from.x + (x - p.from.x) * k, 0, p.from.z + (m * CHAR_Z - p.from.z) * k);
    c.group.rotation.y = p.rotY + Math.PI * k;
    const posing = p.id && t >= p.at;
    c.setTag(posing ? null : names?.[v.winner]?.[p.slot] || null, false, titles?.[v.winner]?.[p.slot] || '');
    if (!posing) { c.body.rotation.set(0, 0, 0); c.body.position.y = Math.sin(now * 2.6 + i) * 0.008; holdPose(c, now, i); continue; }
    // ② 기존 감정표현 (src/emotes.js)
    if (!p.play) {
      v.run = v.cam.r + SIU_BEHIND;
      if (p.id === 'siu') c.group.rotation.y = p.rotY; // SIUUUUUU는 카메라 뒤로 빠졌다가 탁구대 쪽으로 달려옴
      p.play = playEmote(c, p.id, { run: v.run, bendy: BENDY[p.id] }); // 🦴 새 몸이 있는 동작은 허리까지 (motion.md 7장)
    }
    if (p.id === 'siu') { c.group.rotation.y = p.rotY; c.group.position.z = m * (CHAR_Z + v.run); }
    // 끝까지 돌아오지 않고 마지막 자세 그대로 (고급·전설은 len초 동작 끝에서 멈춤)
    const len = EMOTES[p.id].len;
    const age = Math.min(t - p.at, len ? TIME.ready + len - 1e-3 : 1e9);
    const e = emoteCurve(p.id, age, 1e9);
    p.play.tick(now, e.k, e.dip, e.a);
    for (const s of emoteSfx(p.id, p.a, e.a)) playEmoteSfx(s);
    p.a = e.a;
  }
}

// 결과 화면 동안인지 (관전 거품은 경기 채널이 늦게 닫히면 그 뒤엔 원래 카메라로)
export const victoryCamOn = (v, now) => !!v && !v.held && (v.t0 == null || v.dur == null || now - v.t0 < v.dur);
// 카메라(모든 화면): 이긴 팀 탁구대 뒤쪽으로 부드럽게 (신화 감정표현 컷신 중엔 컷신이 직접 제어)
const tp = new THREE.Vector3(), tl = new THREE.Vector3();
export function victoryCam(game, v, dt) {
  if (v.mythMain?.mythPlay) return;
  const w = game.w, cam = w.camera, m = sideSign(v.winner), C = v.cam;
  const x = 0, z = m * CHAR_Z; // 도열 자리 가운데
  // 뒤 = 탁구대에서 먼 쪽(+m). 옆으로 조금 비켜서 비스듬히
  tp.set(x + C.side * m, C.y, z + m * C.r);
  tl.set(x, C.lookY, z);
  if (!v.camFrom) { v.camFrom = cam.position.clone(); v.lookFrom = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(3).add(cam.position); v.camK = v.off ? 1 : 0; v.look = new THREE.Vector3(); if (v.off) { cam.position.copy(tp); v.look.copy(tl); if (cam.fov !== 45) { cam.fov = 45; cam.updateProjectionMatrix(); } } }
  if (v.camK < 1) {
    v.camK = Math.min(1, v.camK + dt / 0.6);
    const e = v.camK * v.camK * (3 - 2 * v.camK);
    cam.position.lerpVectors(v.camFrom, tp, e);
    v.look.lerpVectors(v.lookFrom, tl, e);
  } else { // 다 옮긴 뒤: 포즈가 정해져 구도가 바뀌면(23 강태공 클로즈업) 부드럽게 따라감
    const k = 1 - Math.exp(-dt * 4);
    cam.position.lerp(tp, k);
    v.look.lerp(tl, k);
  }
  cam.lookAt(v.look);
}

// 끝 (경기 화면을 닫을 때): 손·탁구채·방향을 원래대로 (캐릭터는 다음 경기에 다시 씀)
export function endVictory(v) {
  for (const p of v?.list || []) {
    p.play?.clear();
    p.mythPlay?.clear();
    if (!p.from) continue;
    p.c.group.visible = true;
    p.c.group.rotation.y = p.rotY;
    p.c.setHold(false);
    p.c.setTag(null);
  }
}

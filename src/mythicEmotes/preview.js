// 🎬 옷장 · 상점 · 뽑기용 신화 감정표현 풀 컷신 프리뷰 컨트롤러 (src/mythicEmotes/preview.js)
// - 승자(내 꾸미기) + 더미/NPC 패자(losers[0])를 전용 무대에 올려 풀 승리 컷신을 재생하고,
//   끝나거나 다른 아이템/화면으로 전환되면 카메라·무대·캐릭터·오버레이·오디오를 깔끔하게 원복한다.
import { makeCharacter } from '../scene.js';
import { applyLook } from '../items.js';
import { makeFace } from '../faces.js';
import { dressMatchChar } from '../motion/bend.js';
import { playMythicVictory } from './index.js';

let active = null;
let cachedWinner = null;
let cachedDummy = null;

function ensureChars(look) {
  if (!cachedWinner) cachedWinner = makeCharacter('#e0333c');
  if (look) applyLook(cachedWinner, look);
  dressMatchChar(cachedWinner);
  cachedWinner.setHold(true);

  if (!cachedDummy) {
    cachedDummy = makeCharacter('#2f6fe0');
    cachedDummy.setFace(makeFace('surprised'));
    dressMatchChar(cachedDummy);
  }
  cachedDummy.setHold(true);
  return { winner: cachedWinner, dummy: cachedDummy };
}

export function stopMythicPreview() {
  if (!active) return;
  const cur = active;
  active = null;
  try { cur.play?.clear(); } catch { /* ignore */ }
  if (cur.winner?.group?.parent) cur.winner.group.parent.remove(cur.winner.group);
  if (cur.dummy?.group?.parent) cur.dummy.group.parent.remove(cur.dummy.group);
  cur.onEnd?.();
}

export function isMythicPreviewActive() {
  return !!active;
}

export function startMythicPreview(world, emoteId, { look = null, winnerName = '나', loserName = '연습 상대', sound = true, onEnd = null } = {}) {
  stopMythicPreview();
  if (!world?.scene || !world?.camera) {
    onEnd?.();
    return false;
  }
  const { winner, dummy } = ensureChars(look);
  world.scene.add(winner.group);
  world.scene.add(dummy.group);

  const play = playMythicVictory(emoteId, {
    world,
    winner,
    teammate: null,
    losers: [dummy],
    sound,
    mode: 'preview',
    meta: {
      winnerName,
      teammateName: '',
      loserNames: [loserName],
      score: [5, 3],
      rallyMax: 18,
      is2v2: false,
      isPreview: true,
    },
  });

  if (!play) {
    world.scene.remove(winner.group);
    world.scene.remove(dummy.group);
    onEnd?.();
    return false;
  }

  active = {
    world,
    winner,
    dummy,
    play,
    t0: null,
    onEnd,
  };
  return true;
}

export function tickMythicPreview(now, allowActive = true) {
  if (!active) return false;
  if (!allowActive) {
    stopMythicPreview();
    return false;
  }
  if (active.t0 == null) active.t0 = now;
  const elapsed = Math.max(0, now - active.t0);
  if (elapsed >= active.play.len) {
    stopMythicPreview();
    return false;
  }
  active.play.tick(elapsed);
  return true;
}

// 😀 감정표현 목록 그림 (옷장 카드·뽑기 결과): 웃는 얼굴 캐릭터가 그 포즈를 한 순간을 비스듬히 앞에서 찍음.
// npm run thumbs(scripts/make-thumbs.cjs)가 128px로 찍어 src/thumbs/emote_<키>.webp로 저장 → 게임은 그림 파일만 읽음(그림이 없으면 번호)
// 뽑기 전설 등장(gachaShow.js)은 그 자리에서 크게(512px) 찍음
import * as THREE from 'three';
import { makeCharacter } from './scene.js';
import { makeFace } from './faces.js';
import { EMOTES, playEmote } from './emotes.js';
import { isMythicEmote, mythicEmoteImage } from './mythicEmotes/index.js';
import { snap } from './items.js';

// 고급·전설: 동작 시작부터 몇 초째 모습을 찍을지 (가장 그 동작다운 순간)
const AT = { muscle: 0.9, dance: 0.6, clap: 1.05, spinPaddle: 1.4, shoulder: 0.45, doze: 0.75, twirl: 1.7, slump: 1.6,
  siu: 2.5, trophy: 1.7, stage: 1.5, t1: 1.6, charge: 1.7, mvp: 2.0, disco: 1.1, angler: 2.4, xmas_snowman: 2.0, xmas_santa: 1.75 };
// 얼굴: 기본은 웃는 눈, 동작에 어울리는 것만 따로
const FACE = { doze: 'sleepy', slump: 'teary', siu: 'glare', charge: 'glare', heart: 'heart', backThumb: 'wink', gyaru: 'wink', t1: 'dots' };
const FIT = 1.12; // 테두리 여백 (1 = 꽉 차게)

export async function emoteImage(it, px = 128) { // Promise (깃발 그림 등이 다 불러와진 뒤 찍음)
  if (isMythicEmote(it?.emote)) return mythicEmoteImage(it, px);
  const c = makeCharacter('#e0333c');
  c.setHold(true);
  c.setFace(makeFace(FACE[it.emote] || 'happy'));
  const e = playEmote(c, it.emote);
  const d = EMOTES[it.emote];
  const A = AT[it.emote] ?? 0, N = Math.max(1, Math.round(A * 30));
  for (let i = 0; i <= N; i++) e.tick(i / 30, 1, 0, A * i / N); // 전설 소품·입자는 시각표를 따라 (1/30초씩)
  c.group.rotation.y = Math.PI + 0.3; // 앞(-z)이 카메라 쪽, 살짝 비스듬히
  await new Promise((r) => setTimeout(r, 400)); // 그림(텍스처) 불러오기 기다림
  // 크기 맞추기: 몸·손·소품(반투명 빛기둥·바닥 링·입자는 빼고)이 다 들어오게. 일반·고급은 위쪽 1m만(손 모양이 크게 보이게)
  c.group.updateMatrixWorld(true);
  const box = new THREE.Box3(), bb = new THREE.Box3();
  c.group.traverseVisible((o) => {
    if (!o.isMesh || o.isSprite) return;
    if ([].concat(o.material).some((m) => m.transparent && m.opacity < 0.7)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  if (d.grade !== 'legend') box.min.y = Math.max(box.min.y, box.max.y - 1.0);
  else { // 바닥에 넓게 퍼지는 조명·충격파 때문에 캐릭터가 너무 작아지지 않게 (몸 둘레 0.9m·높이 2.4m까지만)
    const b = c.body.getWorldPosition(new THREE.Vector3()); // 17 SIUUUUUU처럼 달려 나가도 몸 둘레로
    box.min.x = Math.max(box.min.x, b.x - 0.9); box.max.x = Math.min(box.max.x, b.x + 0.9);
    box.min.z = Math.max(box.min.z, b.z - 0.9); box.max.z = Math.min(box.max.z, b.z + 0.9);
    box.min.y = Math.max(box.min.y, 0); box.max.y = Math.min(box.max.y, 2.2);
  }
  const ctr = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  c.group.position.x -= ctr.x; c.group.position.z -= ctr.z; // 가운데로
  const half = Math.max(size.y, Math.hypot(size.x, size.z) * 0.9) / 2 * FIT;
  const D = half / Math.tan(THREE.MathUtils.degToRad(15)) + Math.hypot(size.x, size.z) / 2; // 세로 30° 화면에 맞는 거리
  const url = snap(c.group, px, ctr.y, D / 1.9);
  c.group.removeFromParent();
  return url;
}

// 😀 '감정표현' 시안 (motion-mock.html ?view=emote): 지금 동작(emotes.js) ↔ 허리를 쓰는 새 동작(motion/emotePoses.js)을 같은 박자로 나란히
// 주소: &emo=disco(하나만 크게) · &t=1.2(그 순간에 멈춤, 준비 0.25초 포함) · &wear=bear
import { EMOTES, EMOTE_HOLD, TIME, emoteCurve, emoteSfx, playEmote } from '../emotes.js';
import { BENDY } from '../motion/emotePoses.js';

export const EMOTE_CELLS = [ // [동작 키, 이름, 새 몸 설명]
  ['bow', '꾸벅 인사', '등을 둥글게 말아 깊이'], ['muscle', '헬스 포징', '비틀어 팔 자랑 → 가슴 활짝'], ['disco', '디스코 킹', '엉덩이 따로, 손가락은 하늘과 바닥'],
  ['slump', '땅 치며 아쉬워하기', '일어났다 온몸으로 쾅'], ['siu', 'SIUUUUUU', '웅크려 감았다 활처럼 점프'], ['charge', '기 모으기', '몸을 말았다가 펑'],
];
const RUN = 1.4, REST = 0.5; // siu 달려오는 거리 · 끝나고 쉬는 시간
const lenOf = (id) => TIME.ready + (EMOTES[id].len ?? EMOTES[id].go + EMOTE_HOLD) + TIME.back + REST;

export function setupEmote(c, id, neo) {
  c.emo = id; c.neo = neo; c.a = 0;
  if (id === 'siu') { c.char.group.position.z = RUN; c.scene.traverse((o) => { if (o.isDirectionalLight) o.position.z *= -1; }); } // 카메라 쪽에서 달려가 가운데에 착지
  c.play = playEmote(c.char, id, { run: RUN, bendy: neo ? BENDY[id] : null });
}
export function stepEmote(c, clock, now, sfx) {
  const e = emoteCurve(c.emo, clock % lenOf(c.emo), EMOTE_HOLD);
  c.play.tick(clock, e.k, e.dip, e.a);
  if (sfx) for (const k of emoteSfx(c.emo, c.a, e.a)) sfx(k);
  c.a = e.a;
}
export function emoteCam(c, cam, yaw) {
  const siu = c.emo === 'siu', tall = siu || c.emo === 'disco' || c.emo === 'charge', far = (tall ? 5 : 3.5) * Math.max(1, 1.05 / cam.aspect), y = yaw + (siu ? Math.PI : 0); // SIU는 착지하며 돌아서 카메라를 봄
  cam.fov = 30; cam.position.set(Math.sin(y) * far, tall ? 1.45 : 1.25, Math.cos(y) * far); cam.lookAt(0, tall ? 1.05 : 0.72, 0); cam.updateProjectionMatrix();
}

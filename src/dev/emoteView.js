// 😀 '감정표현' 시안 (motion-mock.html ?view=emote): 지금 동작(emotes.js) ↔ 허리를 쓰는 새 동작(motion/emotePoses.js)을 같은 박자로 나란히
// 주소: &emo=disco(하나만 크게) · &t=1.2(그 순간에 멈춤, 준비 0.25초 포함) · &wear=bear
import { EMOTES, EMOTE_HOLD, TIME, emoteCurve, emoteSfx, playEmote } from '../emotes.js';
import { BENDY, BENDY_DRAFT } from '../motion/emotePoses.js';

const NOTE = { // 새 몸 설명
  bow: '등을 둥글게 말아 깊이', muscle: '비틀어 팔 자랑 → 가슴 활짝', disco: '엉덩이 따로, 손가락은 하늘과 바닥', slump: '일어났다 온몸으로 쾅', siu: '웅크려 감았다 활처럼 점프', charge: '몸을 말았다가 펑',
  v: '짝다리로 갸웃', thumb: '어깨까지 쑥 내밀기', heart: '허리로 살랑살랑', flex: '비스듬히 가슴 활짝', paddleUp: '옆구리를 쭉 늘이며', hello: '손 따라 허리도 흔들', backThumb: '등을 비틀어 어깨 너머로', gyaru: '허리 숙여 갸웃', xmas_gift: '허리 숙여 쏙',
  dance: '엉덩이와 가슴이 반대로', clap: '웅크렸다 활짝 깡총', spinPaddle: '탁구채 따라 상체도 빙글', shoulder: '어깨와 허리가 같이 들썩', doze: '등이 스르르 굽다 화들짝', twirl: '비틀며 돌고 활짝', xmas_snowman: '쪼그려 굴리고 만세',
  trophy: '바닥에서 들어 올려 쭉', stage: '온몸으로 좌우 점프', mvp: '웅크려 균형 → 벌떡', angler: '온몸으로 버티다 확', t1: '다가가며 쉿', xmas_santa: '허리 비틀며 뿌리기',
};
export const GROUPS = [['common', '일반'], ['rare', '고급'], ['legend', '전설'], ['done', '승리 포즈에 넣은 6개']];
export const emoteCells = (g) => Object.keys(NOTE).filter((k) => (g === 'done' ? BENDY[k] : BENDY_DRAFT[k] && EMOTES[k].grade === g)).map((k) => [k, EMOTES[k].name, NOTE[k]]); // [동작 키, 이름, 설명]
export const groupOf = (k) => (BENDY[k] ? 'done' : EMOTES[k]?.grade);
const RUN = 1.4, REST = 0.5; // siu 달려오는 거리 · 끝나고 쉬는 시간
const lenOf = (id) => TIME.ready + (EMOTES[id].len ?? (EMOTES[id].go ?? TIME.go) + EMOTE_HOLD) + TIME.back + REST;

export function setupEmote(c, id, neo) {
  c.emo = id; c.neo = neo; c.a = 0;
  if (id === 'siu') { c.char.group.position.z = RUN; c.scene.traverse((o) => { if (o.isDirectionalLight) o.position.z *= -1; }); } // 카메라 쪽에서 달려가 가운데에 착지
  c.play = playEmote(c.char, id, { run: RUN, bendy: neo ? BENDY[id] || BENDY_DRAFT[id] : null });
}
export function stepEmote(c, clock, now, sfx) {
  const e = emoteCurve(c.emo, clock % lenOf(c.emo), EMOTE_HOLD);
  c.play.tick(clock, e.k, e.dip, e.a);
  if (sfx) for (const k of emoteSfx(c.emo, c.a, e.a)) sfx(k);
  c.a = e.a;
}
export function emoteCam(c, cam, yaw) {
  const siu = c.emo === 'siu', tall = EMOTES[c.emo].grade === 'legend', far = (tall ? 5 : 3.5) * Math.max(1, 1.05 / cam.aspect), y = yaw + (siu ? Math.PI : 0); // SIU는 착지하며 돌아서 카메라를 봄
  cam.fov = 30; cam.position.set(Math.sin(y) * far, tall ? 1.45 : 1.25, Math.cos(y) * far); cam.lookAt(0, tall ? 1.05 : 0.72, 0); cam.updateProjectionMatrix();
}

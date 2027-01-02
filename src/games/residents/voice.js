// 🗣️ 말소리 틀기 (speech.js를 게임 소리에 이음): 주민·김제빵·숨은 단골이 같이 씀. 한 번에 한 사람, 게임 소리 크기를 따름. 내 화면에서만
import { audioBus, initAudio } from '../../audio.js';
import { createSpeaker } from './speech.js';

const VOL = 0.38, S = createSpeaker(audioBus); let who = ''; // who = 지금 말하는 자리 (남의 말을 안 끊게)
// where = 부르는 곳 이름 · far = 혼잣말 크기 0~1 · side = 왼쪽 −1 ~ 오른쪽 1
export function speak(where, id, text, { mood, far = 1, side = 0 } = {}) { if (far < 1) { if ((S.on && who !== where) || audioBus()?.ctx.state !== 'running') return; } /* 혼잣말은 나에게 하는 말을 안 끊음 */ else initAudio(); who = where; S.say(id, text, { mood, vol: VOL * far, side }); }
export const moveVoice = (where, far, side) => { if (who === where) S.at(VOL * far, side); };
export const hushVoice = (where) => { if (who === where) { S.stop(); who = ''; } };
export const voiceDebug = S;

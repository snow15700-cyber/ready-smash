// 🎼 꾸미기 [소리 듣기]: 전설·신화 낚싯대의 악기로 짧은 한 토막 (fishing/items.md 10장)
import { audioCtx, initSound, quietSound } from './sound.js';
import { makeSong, playBeat, playMelody } from './rhythm.js';
import { rodInst } from './rodSound.js';

const GENRE = { rod_guitar: ['rock', 124], rod_eq: ['rock', 124], rod_galaxy: ['ballad', 96], rod_coral: ['ballad', 96], rod_whale: ['ballad', 96] };
let busy = 0;
export function gearDemo(id) {
  const g = GENRE[id]; if (!g) return;
  initSound(); quietSound(); // 파도 소리는 없이
  const ac = audioCtx(); if (!ac || ac.currentTime < busy) return; // 겹쳐 틀지 않게
  const [genre, bpm] = g, inst = rodInst(id), song = Object.assign(makeSong({ genre, grade: 'rare', bpm }), { bpm, inst }), spb = 60 / bpm, t0 = ac.currentTime + 0.15;
  inst.warm?.();
  for (let b = 0; b < 8; b++) playBeat(song, b, t0 + b * spb, spb, 2);
  for (const b of [0, 1, 1.5, 2, 3, 4, 5, 5.5, 6]) playMelody(song, b, true, Math.random, b === 6 ? spb * 2 : 0, 0.15 + b * spb);
  busy = t0 + 8 * spb;
}

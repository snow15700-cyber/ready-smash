// ❄️·△·⚔️·🤠·🎣·🌃·☄️ 스매시·감정표현 시리즈 꾸미기 등록 (1차 2테마 6종 + 2차 5테마 15종 = 21종)
import { addOutfit } from '../outfits.js';
import { addHat } from '../hats.js';
import { addAcc } from '../accs.js';
import { WINTER_OUTFIT, WINTER_HAT, WINTER_ACC } from './winter.js';
import { TRIANGLE_OUTFIT, TRIANGLE_HAT, TRIANGLE_ACC } from './triangle.js';
import { SAMURAI_OUTFIT, SAMURAI_HAT, SAMURAI_ACC } from './samurai.js';
import { WESTERN_OUTFIT, WESTERN_HAT, WESTERN_ACC } from './western.js';
import { FISHING_OUTFIT, FISHING_HAT, FISHING_ACC } from './fishing.js';
import { NEON_OUTFIT, NEON_HAT, NEON_ACC } from './neon.js';
import { METEOR_OUTFIT, METEOR_HAT, METEOR_ACC } from './meteor.js';

function registerOutfit(def) {
  addOutfit(def.id, (root, char) => {
    const res = def.build(char);
    if (res?.group) root.add(res.group);
    return res;
  });
}

function registerHat(def) {
  addHat(def.id, (root, char) => {
    const res = def.build(char);
    if (res?.group) root.add(res.group);
    return res;
  });
}

function registerAcc(def) {
  addAcc(
    def.id,
    (root, char) => {
      const res = def.build(char);
      if (res?.group) root.add(res.group);
      return res;
    },
    { attach: def.attach || 'head' },
  );
}

const THEMES = [
  [WINTER_OUTFIT, WINTER_HAT, WINTER_ACC],
  [TRIANGLE_OUTFIT, TRIANGLE_HAT, TRIANGLE_ACC],
  [SAMURAI_OUTFIT, SAMURAI_HAT, SAMURAI_ACC],
  [WESTERN_OUTFIT, WESTERN_HAT, WESTERN_ACC],
  [FISHING_OUTFIT, FISHING_HAT, FISHING_ACC],
  [NEON_OUTFIT, NEON_HAT, NEON_ACC],
  [METEOR_OUTFIT, METEOR_HAT, METEOR_ACC],
];

for (const [outfit, hat, acc] of THEMES) {
  registerOutfit(outfit);
  registerHat(hat);
  registerAcc(acc);
}

export const SERIES_ITEMS = THEMES.flatMap(([outfit, hat, acc]) => [
  { id: 'body_' + outfit.id, cat: 'body', name: outfit.name, grade: outfit.grade, outfit: outfit.id, pool: 'char' },
  { id: 'head_' + hat.id, cat: 'head', name: hat.name, grade: hat.grade, hat: hat.id, pool: 'char' },
  { id: 'acc_' + acc.id, cat: 'acc', name: acc.name, grade: acc.grade, acc: acc.id, pool: 'char' },
]);

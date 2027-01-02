// ❄️·△ 스매시·감정표현 시리즈 꾸미기 등록 (1차: 이터널 블리자드 · 결계 : 삼위일체)
import { addOutfit } from '../outfits.js';
import { addHat } from '../hats.js';
import { addAcc } from '../accs.js';
import { WINTER_OUTFIT, WINTER_HAT, WINTER_ACC } from './winter.js';
import { TRIANGLE_OUTFIT, TRIANGLE_HAT, TRIANGLE_ACC } from './triangle.js';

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

for (const o of [WINTER_OUTFIT, TRIANGLE_OUTFIT]) registerOutfit(o);
for (const h of [WINTER_HAT, TRIANGLE_HAT]) registerHat(h);
for (const a of [WINTER_ACC, TRIANGLE_ACC]) registerAcc(a);

export const SERIES_ITEMS = [
  { id: 'body_' + WINTER_OUTFIT.id, cat: 'body', name: WINTER_OUTFIT.name, grade: WINTER_OUTFIT.grade, outfit: WINTER_OUTFIT.id, pool: 'char' },
  { id: 'head_' + WINTER_HAT.id, cat: 'head', name: WINTER_HAT.name, grade: WINTER_HAT.grade, hat: WINTER_HAT.id, pool: 'char' },
  { id: 'acc_' + WINTER_ACC.id, cat: 'acc', name: WINTER_ACC.name, grade: WINTER_ACC.grade, acc: WINTER_ACC.id, pool: 'char' },
  { id: 'body_' + TRIANGLE_OUTFIT.id, cat: 'body', name: TRIANGLE_OUTFIT.name, grade: TRIANGLE_OUTFIT.grade, outfit: TRIANGLE_OUTFIT.id, pool: 'char' },
  { id: 'head_' + TRIANGLE_HAT.id, cat: 'head', name: TRIANGLE_HAT.name, grade: TRIANGLE_HAT.grade, hat: TRIANGLE_HAT.id, pool: 'char' },
  { id: 'acc_' + TRIANGLE_ACC.id, cat: 'acc', name: TRIANGLE_ACC.name, grade: TRIANGLE_ACC.grade, acc: TRIANGLE_ACC.id, pool: 'char' },
];

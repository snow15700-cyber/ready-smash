// 🚗 내 차의 강화 모습 (docs/dev/carup.md 5-3) — 숫자 하나(levels.js lookCode)로
import { account, carupMe } from '../../account.js';
import { cleanLook, lookCode } from './lookCode.js';

const mine = () => (account.loggedIn && account.carup && account.carup.of === account.player?.id ? account.carup : null);
export const myLook = (id) => { const c = mine()?.cars.find((q) => q.car_id === id); return c ? cleanLook(lookCode(c.lv, c.dented)) : 0; };
// 내 단계를 아직 안 읽었으면 읽음 (늦으면 순정 모습으로 그냥 감)
export const readyLook = () => (!account.loggedIn || mine() ? Promise.resolve() : Promise.race([carupMe().catch(() => {}), new Promise((f) => { setTimeout(f, 1500); })]));

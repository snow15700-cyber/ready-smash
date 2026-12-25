// 🚗 내 차의 강화 모습 (docs/dev/carup.md 5-3) — 숫자 하나(levels.js lookCode)로
import { account, carupMe } from '../../account.js';
import { IS_TEST } from '../../net.js';
import { cleanLook, lookCode } from './lookCode.js';

// 🧪 미리보기에서만: ?carlv=9 = 내 차를 9강 모습으로 (9d = 찌그러진 모습). 마을·09시 모습만 바뀌고 진짜 단계·코인·부품은 그대로
const T = (IS_TEST || import.meta.env.DEV) && /^(\d{1,2})(d?)$/.exec(new URLSearchParams(location.search).get('carlv') || ''), TRY = T ? cleanLook(lookCode(+T[1], !!T[2])) : 0;

const mine = () => (account.loggedIn && account.carup && account.carup.of === account.player?.id ? account.carup : null);
export const myLook = (id) => { if (TRY) return TRY; const c = mine()?.cars.find((q) => q.car_id === id); return c ? cleanLook(lookCode(c.lv, c.dented)) : 0; };
// 내 단계를 아직 안 읽었으면 읽음 (늦으면 순정 모습으로 그냥 감)
export const readyLook = () => (!account.loggedIn || mine() ? Promise.resolve() : Promise.race([carupMe().catch(() => {}), new Promise((f) => { setTimeout(f, 1500); })]));

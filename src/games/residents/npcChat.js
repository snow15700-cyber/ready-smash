// 🧭 다섯 번째 부탁까지 끝낸 단골과 수다 (docs/dev/residents.md 7-9) — 말하기 창(npc/talk.js)의 [수다 떨기]. 카메라·말풍선·멈춰 서기는 그 창의 것을 그대로 쓰고,
//  대화 창·기억·하루 30마디는 주민과 같음(ai/chat.js). 정말 끝냈는지는 서버도 확인(SQL 203 pingpong__res_ok). 내 화면에만
import { account, srvNow } from '../../account.js';
import { chatting, closeChat, talkTo, tickChat } from './ai/chat.js';
import { TRY } from '../npc/neighbor.js';
import { AI_IDS } from './ai/rules.js';
import { RES } from './data.js';
import { callOf, chat, fill } from './friend.js';

const BYE = 2400; // 배웅 말이 떠 있는 시간(ms)
let cur = null; // 지금 말하기 창 { live(), say(글), menu(글), close() }
const AT = { pos: () => [0, 0], ok: () => !!cur?.live(), cam: null, rain: () => false, on() {} };
export const canChat = (id) => AI_IDS.includes(id) && !!account.loggedIn && !matchMedia('(pointer: coarse)').matches && (id === 'baker' || TRY || account.npc?.[id]?.step >= 5); // 휴대폰은 나중
export function startChat(id, o) {
  cur = o; let C = null, bye = false; const r = { id, x: 0, z: 0 }, say = (t, mood) => o.say(fill(t, callOf(id)), mood);
  return talkTo({
    get at() { return srvNow(); }, people: () => (o.live() ? [r] : []),
    chat() { if (!o.live()) return null; const c = (C = {}); return { r, get on() { return C === c && o.live(); }, say(t, _m, _s, mood) { if (C === c) say(t, mood); }, end() { if (C !== c) return; C = null; queueMicrotask(() => { if (!bye && o.live()) o.close(); }); } }; },
    tell(_, t) { bye = true; say(t); setTimeout(() => { if (o.live()) o.close(); }, BYE); }, // 배웅하고 창을 닫음 (그 전에 E·Esc로 닫아도 됨)
    talk() { o.menu(fill(chat(id, RES[id].lines), callOf(id))); },
  }, id, AT);
}
export const chatOpen = () => chatting(AT); // 대화 창이 떠 있는 동안 글쇠는 그 창의 것
export const stopChat = () => closeChat(AT), tickNpcChat = tickChat;

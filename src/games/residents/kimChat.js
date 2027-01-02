// 🍞 김제빵과 수다 (docs/dev/residents.md 7-8) — 김제빵 메뉴의 [수다 떨기]. 대화 창·기억·하루 30마디는 주민과 같음(ai/chat.js).
//  김제빵은 광장에 서 있는 그대로(plazaView.js의 kim): 이야기하는 동안 손을 멈추고 나를 봄. 여기서는 말풍선만 그림. 내 화면에만
import { account, srvNow } from '../../account.js';
import { PLAZA } from '../../arena-plaza.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
import { talkBubble } from '../village/kid.js';
import { PLAZA_AT, talkTo } from './ai/chat.js';
import { AI_IDS } from './ai/rules.js';
import { RES } from './data.js';
import { callOf, chat, fill, greet } from './friend.js';
import { hushVoice, speak } from './voice.js';

const ID = 'baker', K = PLAZA.kim.chef, SAY = 4.5, TOP = 1.72; // 말풍선 초 · 높이(m)
const AT = { ...PLAZA_AT, in: PLAZA_AT, ok: () => !plazaApi.busy?.() && !plazaApi.seat?.(), /* 메뉴를 막 닫은 순간에는 canWalk가 아직 거짓 */ cam: { pos: [K[0] - 2.35, 1.5, K[1] + 0.75], look: [K[0], 0.86, K[1]], rate: 5, dur: 0.6 } }; // 메뉴를 고를 때와 같은 카메라 (kimch/cutPlaza.js)
const LOOK = { kind: 'look' }, r = { id: ID, x: K[0], z: K[1] }; // LOOK = 손을 멈추고 나를 봄
let bub = null, now = null, left = 0 /* 배웅 말이 끝나는 때 */, last = 0, wait = false; // wait = 메뉴를 닫고 대화 창이 열리기 전 (카메라를 그대로 붙잡음)
const view = () => plazaApi.view;
const look = (on) => { const v = view(); if (!v) return; if (on) v.setKimDuel(LOOK); else if (v.kimDuel === LOOK) v.setKimDuel(null); }; // 챌린지 연출이 맡은 동안은 안 건드림
function show(text, mood) { text = fill(text, callOf(ID)); const v = view(); if (!v) return; bub ||= talkBubble(); if (bub.s.parent !== v.root) v.root.add(bub.s); bub.s.visible = true; bub.s.position.set(K[0], TOP, K[1]); bub.set(text); speak(ID, ID, text, { mood }); }
function hush() { hushVoice(ID); if (bub) bub.s.visible = false; left = 0; now = null; look(false); }
const cast = {
  get at() { return srvNow(); }, people: () => (view()?.kimWork ? [r] : []),
  chat() { if (!view()?.kimWork) return null; const C = (now = {}); left = 0; look(true); return { r, get on() { return now === C; }, say(t, _m, _s, mood) { if (now === C) show(t, mood); }, end() { if (now === C) hush(); } }; },
  tell(_, t) { if (!view()?.kimWork) return; look(true); show(t); left = performance.now() + SAY * 1000; },
  talk() { this.tell(ID, greet(ID, srvNow(), plazaApi.raining?.()) || chat(ID, RES[ID].lines)); },
};
export const canChat = () => AI_IDS.includes(ID) && !!account.loggedIn && !matchMedia('(pointer: coarse)').matches; // 휴대폰은 나중
export async function kimChat() { wait = true; look(true); try { await talkTo(cast, ID, AT); } finally { wait = false; if (!now && !bub?.s.visible) look(false); } }
registerAddon({ id: 'kimChat', order: 71, camera: () => (wait ? AT.cam : null), noWalk: () => wait, nearE: () => wait, hidden: () => { if (bub?.s.visible) hush(); },
  frame() { const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t; if (!bub?.s.visible) return; bub.fit(world.camera, dt); if (!now && t > left) hush(); } });

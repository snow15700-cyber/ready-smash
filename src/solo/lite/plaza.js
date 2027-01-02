// 🏓 탁구 입구 배포용 광장 대신 (docs/dev/pingpong-solo.md 9장): ui/plaza.js 자리에 들어감. 광장은 없고, 탁구가 광장에 묻는 것만 답함
// ⚠️ ui/plaza.js에서 탁구 입구도 쓰는 것(arenaPreview·경기 끝·빠른 채팅)을 고치면 여기도
import { myEquip } from '../../account.js';
import { playUI } from '../../audio.js';
import { chatMuted, matchChat, matchChatHooks, matchSay, setChatMuted } from '../../ui/matchChat.js';
import { addons, plazaApi } from '../../ui/plazaAddons.js';
import { initQuickChat } from '../../ui/quickChat.js';
import { myId, room, roomHooks } from '../../ui/room.js';
import { curScreen } from '../../ui/screen.js';
import { game, preview } from '../../ui/state.js';

const no = () => {}, none = new Map();
export const arenaPreview = () => curScreen === 'dress' && !!preview && (!!preview.arena || ['bg', 'table', 'ball'].some((c) => (preview.look?.[c] || null) !== (myEquip()[c] || null)));
export const plazaFrame = () => false;
export const plazaDebug = { lite: true };

roomHooks.onEnd = (r, why) => { for (const ad of addons()) ad.roomEnd?.(r, why); }; // 가상 탁구대(ui/duo.js)로
const qc = initQuickChat({ // 💬 경기 중 빠른 채팅 (숫자 두 번)
  say: no, ctx: () => ({}), canKey: () => false, emote: no, openCloset: no, click: () => playUI('click'), screenOf: () => null, accept: no,
  match: matchChat, matchSay, muted: chatMuted, setMuted: setChatMuted,
});
matchChatHooks.heard = (p, c, v) => qc.heard(p, c, v, 0);

Object.assign(plazaApi, {
  people: () => none, online: () => new Set(), who: () => [], tables: () => [], myId: () => myId, chat: qc,
  seat: () => null, room: () => room, busy: () => !!room || !!game, inGame: () => !!room?.inGame, connected: () => false, canWalk: () => false,
  send: no, sendInfo: no, say: no, unseat: no, stepOff: no, clear: () => false, place: () => false, jump: () => false, pulled: () => null,
  refresh: no, resetCam: no, sky: () => '', raining: () => false,
});

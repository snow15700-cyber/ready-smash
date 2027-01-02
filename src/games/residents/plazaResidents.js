// 🏘️ 광장 주민 넷: 마이크 박·공도사·명탐정 허당·오배송 (docs/dev/residents.md 7-2). 움직임·말하기 = cast.js, 하루 = routine.js
import { PLAZA } from '../../arena-plaza.js';
import { addon, addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
import { snowNpcs } from '../../xmas/snowball.js';
import { BAKERY_FRONT } from '../props/clockBakery.js';
import { inGame } from '../stealth/plazaStealth.js';
import { PLAZA_AT, chatCam, chatDebug, chatting, closeChat, otherDots, talkTo, tickChat } from './ai/chat.js';
import './kimChat.js'; // 🍞 김제빵과 수다
import { ON, createCast } from './cast.js';
import { PLAZA_IDS } from './routine.js';

const DOORS = [...PLAZA.shops.map((s) => s.door), BAKERY_FRONT, ...PLAZA.spots.filter((s) => s.id === 'museum').map((s) => s.door)]; // 사람이 많을 때 들어가는 가게 문
const cast = createCast({
  ids: ON ? PLAZA_IDS : [], plan: (a, b) => PLAZA.nav.plan(a, b), stand: (x, z) => !PLAZA.nav.solid(x, z), height: PLAZA.heightAt, doors: () => DOORS, figs: snowNpcs,
  root: () => plazaApi.view?.root, gl: () => ({ ren: world.renderer, camera: world.camera, scene: world.scene }), full: () => plazaApi.view.figs.size >= 6, rain: () => plazaApi.raining?.(),
});
let last = 0, since = 0;
function frame(_, me) {
  const view = plazaApi.view; if (!view?.root || !me) return; otherDots(performance.now());
  if (inGame() || plazaApi.inBubble?.()) { off(); return; } // 잠입 작전 · 경기장 거품 안
  cast.tick(addon('iride')?.at?.() || me, view.figs.size, addons().some((a) => a.takesOver?.())); tickChat();
  // 들어온 지 3초 뒤부터, 걸을 수 있을 때만 (창·경기·탈것 중에는 안 부름)
  const t = performance.now(); if (t - last > 1000) since = t; last = t; if (t - since > 3000 && !chatting() && plazaApi.canWalk() && !addon('iride')?.at?.()) cast.welcome(me);
}
function off() { cast.off(); closeChat(PLAZA_AT); } // 마을에서 하던 이야기는 그대로
if (ON) registerAddon({ id: 'residents', order: 52, frame, hidden: off, walkers: cast.walkers, /* 찻길을 건널 때 차가 서 줌 (island/plazaRide.js) */ // 눈싸움(53)보다 먼저: 자리를 잡은 뒤 맞은 동작이 더해짐
  things: () => (inGame() ? [] : cast.people().map((r) => ({ id: `res-${r.id}`, r: 2.1, txt: `${r.name}에게 말 걸기`, d: (p) => Math.hypot(p[0] - r.x, p[1] - r.z) + 0.3, go: () => talkTo(cast, r.id) }))),
  // 💬 AI 대화 중 (ai/chat.js): 카메라·걷기·글쇠를 잠깐 맡음. 옆 사람에게는 '대화 중'만 알림
  key: 'rt', state: () => (chatting(PLAZA_AT) ? 1 : null), clean: (v) => (v === 1 ? 1 : null), camera: () => chatCam(), noWalk: chatting, noKeys: chatting, noBubble: chatting, nearE: chatting, yieldTo: () => closeChat() });
export const residentsDebug = { all: cast.all, made: cast.made, snow: snowNpcs, frame, rt: cast.rt, dbg: cast.dbg, talk: cast.talk, cast, chat: chatDebug, go: (id) => talkTo(cast, id), get out() { return cast.out; }, get at() { return cast.at; } };

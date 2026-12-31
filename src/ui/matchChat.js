// 💬 경기 중 빠른 채팅 (docs/dev/chat.md 0-3, 사용자 확정 12/17: 점수 사이에만 · 탁구 관련 분류만)
// - 점수 사이(경기 전 VS 소개 · 점수 난 뒤 ~ 다음 토스 전 = game.chatGap)에만 보냄. 랠리 중엔 0개
// - 경기 채널에 { k: 'say', c, v } 하나 (판정·match.update와 따로). 받는 쪽은 선수 명단에 있는 사람 + 목록에 있는 번호만
// - 말풍선은 그 선수 머리 위 2.4초, 탁구대 건너편에서도 읽히게 크게 · 점수 사이 한 번에 2개까지 · 🔇 말 끄기(이 브라우저)
import { bubble } from '../crowd.js';
import { startSay } from '../motion/sayMotion.js';
import { myPhrase, phraseText, setLiveRally } from './plazaChat.js';
import { room } from './room.js';
import { game } from './state.js';

const SHOW_MS = 2400, PER_GAP = 2, GOT_GAP = 1.2;
const MUTE_KEY = 'smash-chat-mute';
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* 안 됨 */ }
let gapKey = null, sentInGap = 0;
const lastGot = new Map();
const bubs = new Map(); // 캐릭터 → { sp, timer }
export const matchChatHooks = { heard: null }; // (선수, 번호, 숫자) → 2번 대답 대상 (ui/plaza.js가 연결)

// 지금 경기 채팅 상태: null(경기 아님·관전·혼자) | { gap, pt, team, left(이번 점수 사이에 더 말할 수 있는 수) }
export function matchChat() {
  if (!room || !room.players || !game || game.spectator || game.mode === 'ai' || game.phase === 'over') return null;
  const k = game.chatPt?.n ?? -1;
  if (k !== gapKey) { gapKey = k; sentInGap = 0; setLiveRally(game.chatPt?.rally || 0); }
  return { gap: !!game.chatGap, pt: game.chatPt, team: game.mode === '2v2', left: PER_GAP - sentInGap };
}
export const chatMuted = () => muted;
export function setChatMuted(on) { muted = !!on; try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* 안 됨 */ } }

function show(side, slot, text, id) {
  const c = game?.charOf(side, slot);
  if (!c?.group) return;
  startSay(c, id); // 🦴 문구에 맞는 몸짓 (motion.md 8장)
  let b = bubs.get(c);
  if (!b || b.sp.parent !== c.group) {
    const sp = bubble();
    sp.scale.set(0.24, 0.06, 1); // 플레이 화면에서 멀리 있는 상대 머리 위도 읽히게 (관중석 말풍선의 1.5배)
    sp.center.set(0.5, -0.15); sp.position.y = 1.3; // 경기엔 머리 위 이름표가 없어서 머리 바로 위로
    c.group.add(sp);
    b = { sp, timer: 0 };
    bubs.set(c, b);
  }
  b.sp.draw(text);
  b.sp.visible = true;
  clearTimeout(b.timer);
  b.timer = setTimeout(() => { b.sp.visible = false; }, SHOW_MS);
}
// 경기가 끝나면 말풍선 정리 (캐릭터는 광장·다음 경기에서 다시 씀)
export function clearMatchChat() {
  for (const [c, b] of bubs) { clearTimeout(b.timer); b.sp.parent?.remove(b.sp); b.sp.material.map?.dispose(); b.sp.material.dispose(); bubs.delete(c); }
  gapKey = null; sentInGap = 0; setLiveRally(0); lastGot.clear();
}

// 내가 말하기 → true면 보냄
export function matchSay(c) {
  const st = matchChat();
  if (!st || !st.gap || st.left <= 0) return false;
  const p = myPhrase(String(c));
  if (!p) return false;
  sentInGap++;
  room.link.send(p.v ? { k: 'say', c: +c, v: p.v } : { k: 'say', c: +c });
  show(game.mySide, game.mySlot || 0, p.text, c);
  return true;
}
// 경기 채널로 받은 말 (ui/room.js onRoomMsg)
export function onMatchSay(m) {
  if (!game || game.spectator || !room?.players) return;
  const p = room.players.find((x) => x.id === m.from);
  if (!p) return;
  const c = String(m.c), text = phraseText(c, m.v);
  if (!text) return;
  const now = performance.now() / 1000;
  if (now - (lastGot.get(p.id) ?? -9) < GOT_GAP) return; // 너무 잦으면 무시
  lastGot.set(p.id, now);
  if (muted) return;
  show(p.side, p.slot || 0, text, c);
  const nick = room.members?.find((x) => x.id === p.id)?.nick || '상대';
  matchChatHooks.heard?.({ id: p.id, nick }, c, m.v);
}

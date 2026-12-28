// 😀 광장 감정표현 (docs/dev/emotes.md 3단계): 말하기 단추 → '감정표현' 칸 → 옷장에서 고른 4개 중 하나 → 내 캐릭터가 하고, 광장 사람들에게도 보임
// 광장 콘센트(ui/plazaAddons.js)로 붙음. 메시지 { k: 'emo', id, e: 동작 키 } — 받는 쪽은 그 사람이 고른 4칸에 있는 것만, 너무 잦으면 무시
// 못 쓸 때: 음식을 들었거나·앉아 있거나·🎣 물고기를 낚는 중(찌 던지기·줄다리기·들어 올리기) (각 콘텐츠의 noEmote가 알려 줌). 걸으면 멈춤(plaza.js)
// 보기만 다름 (판정·경기 메시지 그대로)
import { account, myEquip } from '../account.js';
import { ITEM, emoteSlots, swatch } from '../items.js';
import { posAt } from '../plazaView.js';
import { ic } from '../icons.js';
import { hud } from './hud.js';
import { addons, plazaApi, registerAddon } from './plazaAddons.js';
import { esc } from './state.js';
import { MYTH_PLAZA_COOLDOWN, MYTH_PLAZA_RADIUS } from '../emoteCinema.js';
import { EMOTES_NEW } from '../emotesNew.js';

const GAP = 1.5; // 한 사람 1.5초에 한 번 (보내는 쪽·받는 쪽 같이)
const SOUND_NEAR = 7; // 남의 일반·고급·전설 감정표현 효과음은 이 거리(m) 안에서만
let lastSend = -9;
let lastMythSend = -999;
const lastGot = new Map();
const lastMythGot = new Map();

// 못 쓰는 이유 (p = 다른 사람, 없으면 나). 콘텐츠마다 noEmote(p)가 글 또는 true를 줌
function blocked(p = null) {
  for (const a of addons()) { const r = a.noEmote?.(p); if (r) return r; }
  return null;
}

// 말하기 창의 '감정표현' 칸: 고른 4개 (빈칸은 흐리게) + 옷장으로
export function emotePanelHtml() {
  if (!account.loggedIn) return `<p class="pz-emo-msg">로그인하면 감정표현을 쓸 수 있어요</p>`;
  const slots = emoteSlots(myEquip());
  const btns = slots.map((id, i) => {
    const it = id && ITEM[id];
    return it
      ? `<button type="button" class="pz-emo g-${it.grade}" data-emo="${it.emote}">${swatch(it)}<span>${esc(it.name)}</span></button>`
      : `<button type="button" class="pz-emo empty" disabled><span>${i + 1}번 빈칸</span></button>`;
  }).join('');
  const none = slots.every((x) => !x);
  return btns + `<button type="button" class="pz-emo-go" data-emo-dress>${ic('hand')} ${none ? '옷장에서 감정표현 고르기' : '옷장에서 바꾸기'}</button>`;
}

// 내 감정표현 하기. 돌려줌: true = 했음
export function doEmote(key) {
  if (!emoteSlots(myEquip()).includes('emote_' + key)) return false; // 옷장에서 고른 4칸에 있는 것만 (📸 셀카 포즈 줄도 같음)
  const why = blocked();
  if (why) { hud.toast(why === true ? '지금은 감정표현을 할 수 없어요' : why, 2000); return false; }
  const now = performance.now() / 1000;
  if (now - lastSend < GAP) return false;
  const isMyth = !!EMOTES_NEW[key]?.hasCutscene || ITEM['emote_' + key]?.grade === 'myth';
  if (isMyth) {
    const wait = MYTH_PLAZA_COOLDOWN - (now - lastMythSend);
    if (wait > 0) { hud.toast(`신화 감정표현은 ${Math.ceil(wait)}초 뒤에 다시 쓸 수 있어요`, 2000); return false; }
    lastMythSend = now;
  }
  lastSend = now;
  if (!addons().some((a) => a.playMine?.(key))) plazaApi.view.emote(plazaApi.myId(), key, { sound: true, viewMode: 'plaza_self' });
  plazaApi.send({ k: 'emo', e: key });
  return true;
}

// 다른 사람 감정표현 받기 (광장에 있는 사람만 옴 — plaza.js onMsg)
function onEmo(m, p) {
  if (!p || typeof m.e !== 'string' || m.e.length > 20) return;
  if (!emoteSlots(p.look).includes('emote_' + m.e)) return; // 그 사람이 고른 4칸에 있는 것만
  if (blocked(p)) return; // 음식·의자·물고기를 들어 올리는 사람은 안 함 (그 사람 화면과 같게)
  const now = performance.now() / 1000;
  const isMyth = !!EMOTES_NEW[m.e]?.hasCutscene || ITEM['emote_' + m.e]?.grade === 'myth';
  if (isMyth) {
    if (now - (lastMythGot.get(p.id) ?? -999) < MYTH_PLAZA_COOLDOWN * 0.9) return;
    lastMythGot.set(p.id, now);
  }
  if (now - (lastGot.get(p.id) ?? -9) < GAP * 0.9) return;
  lastGot.set(p.id, now);
  const range = isMyth ? MYTH_PLAZA_RADIUS : SOUND_NEAR;
  let near = false;
  if (p.w) { const a = posAt(p.w, Date.now()), b = plazaApi.pos(); near = Math.hypot(a[0] - b[0], a[1] - b[1]) < range; }
  // 주변 12~15m 플레이어는 3D 거대 무대·조명·BGM만 공유 (카메라 강제 고정·2D 컷인 제외)
  plazaApi.view.emote(p.id, m.e, { sound: near, viewMode: isMyth ? 'plaza_near' : undefined });
}

registerAddon({ id: 'emote', msgKind: 'emo', onMsg: onEmo });

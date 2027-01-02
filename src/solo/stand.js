// 🏓 탁구 입구의 옷장·뽑기 카메라 (docs/dev/pingpong-solo.md 7장): 광장이 없으니 광장의 내 캐릭터 대신 탁구대 앞에 내가 서 있는 모습을 비춤.
//  👤 캐릭터·칭호·뽑기 탭 = 여기 · 🏓 탁구 탭 = main.js dressCam의 랠리 그대로. 카메라 거리는 광장 옷장과 같은 값(plazaWinCam.js WIN_CAM)
import { Vector3 } from 'three';
import { myEquip } from '../account.js';
import { playEmoteSfx, setEcho, setListener } from '../audio.js';
import { stopEmote, tickEmote } from '../emotes.js';
import { applyLook } from '../items.js';
import { makeCharacter } from '../scene.js';
import { toStage } from '../ui/mobileStage.js';
import { arenaPreview } from '../ui/plaza.js';
import { WIN_CAM } from '../ui/plazaWinCam.js';
import { curScreen } from '../ui/screen.js';
import { game, preview, world } from '../ui/state.js';

const AT = [0, 2.15], YAW = 0.5; // 서는 자리(x, z) · 카메라가 있는 쪽(0 = +z)
const RATE = 7; // 카메라가 다음 자리로 옮겨 가는 빠르기
export const standing = () => curScreen === 'dress' && !game && !arenaPreview();

let fig = null, emoAt = 0, last = 0, on = false;
const pos = new Vector3(), look = new Vector3(), p = new Vector3(), l = new Vector3();

// main.js 매 프레임. true = 여기서 그렸음(랠리 카메라는 쉼)
export function soloStand(now) {
  const want = standing();
  if (want !== on) {
    on = want;
    if (fig) { fig.c.group.visible = want; if (!want) stopEmote(fig); }
    emoAt = preview?.emote?.at || 0; last = 0;
    if (curScreen === 'dress') fade();
  }
  if (!want) return false;
  if (!fig) { fig = { c: makeCharacter('#e0333c'), emo: null }; fig.c.setHold(true); fig.c.group.position.set(AT[0], 0, AT[1]); fig.c.group.rotation.y = YAW + Math.PI; world.scene.add(fig.c.group); emoAt = 0; }
  const c = fig.c, dt = Math.min(0.1, now - last), fresh = !last; last = now;
  for (const s of world.team) for (const x of s) x.group.visible = false;
  world.setBall([0, -9, 0], false); world.ring.visible = false; world.aim.visible = false; world.setFocus(0); setEcho(0);
  applyLook(c, preview?.look || myEquip());
  // 가만히 서서 숨쉬기 · 감정표현을 고르면 한 번 해 봄
  c.body.position.y = Math.sin(now * 2.2) * 0.006;
  c.hands?.sway?.(now, 0, 0);
  c.tickOutfit(now, dt); c.paddleModel?.userData.tick?.(now, dt);
  const e = preview?.emote;
  if ((e?.at || 0) !== emoAt) { emoAt = e?.at || 0; stopEmote(fig); if (e) fig.emo = { id: e.id, sound: true, play: null, t0: now }; }
  if (fig.emo) tickEmote(fig, now, playEmoteSfx);
  // 카메라
  const C = WIN_CAM[preview?.cam] || (preview?.front ? WIN_CAM.face : WIN_CAM.dress), a = YAW - C.angle, ux = Math.sin(a), uz = Math.cos(a);
  const m = toStage([AT[0] + ux * C.r, C.y, AT[1] + uz * C.r], [AT[0], C.lookY, AT[1]]), side = innerWidth < 760 ? 0.1 : C.side; // 📱 판에 안 가린 자리에 · PC는 창을 피해 왼쪽으로
  if (m) { p.set(...m.pos); l.set(...m.look); }
  else { const x = AT[0] + uz * side, z = AT[1] - ux * side; p.set(x + ux * C.r, C.y, z + uz * C.r); l.set(x, C.lookY, z); }
  const k = fresh ? 1 : 1 - Math.exp(-dt * RATE);
  pos.lerp(p, k); look.lerp(l, k);
  world.camera.position.copy(pos); world.camera.lookAt(look);
  setListener([pos.x, pos.y, pos.z], [uz, 0, -ux]);
  return true;
}

// 장면이 바뀔 때(서 있기 ↔ 랠리, 배경이 바뀜) 툭 바뀌지 않게 살짝 밝아지며 (광장과 같게)
let bg = null;
export const fade = () => world.renderer.domElement.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
export function fadeArena() { if (world.arenaId === bg) return; const was = bg; bg = world.arenaId; if (was && !game) fade(); }

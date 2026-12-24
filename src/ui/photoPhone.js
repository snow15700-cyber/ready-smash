// 📱 사진 찍는 동안 손에 폰 들기 (docs/dev/xmas.md 7-4) — 나·친구들 모두에게 보임
// 사용자 확정(12/10): 셀카 = 한 손(탁구채 손) · 후면 = 두 손 · 둘 다 폰을 가로로 눕히고 화면이 내 얼굴 쪽.
// 폰 모양은 상점 '스마트폰' 탁구채(paddles.js phone()) 재활용 — 뒤쪽 카메라 렌즈가 앞(찍는 쪽)을 봄. 빛(전설 연출)은 끔.
// 친구 화면: 광장 상태 메시지(st)의 칸 'ph' 하나(1 = 셀카 · 2 = 후면), 사진 모드를 켜고 끄고 바꿀 때만 보냄(photoCam.js → plazaApi.sendInfo).
// 들고 있는 동안 탁구채는 숨김. 음식을 들고 있으면(반대 손이 바쁨) 후면도 한 손. 감정표현 하는 동안은 폰을 잠깐 숨김.
// 🏘️ 겨울 마을: 같은 폰을 createPhones로 (home/plazaHome.js) — 친구 폰은 이미 오는 광장 상태 칸 'ph'를 그대로 봄(마을 채널 소식 0건)
// 나는 후면(1인칭)에선 내 몸이 안 보이니 폰도 안 보임(몸에 붙어 있어서 같이 숨음).
import * as THREE from 'three';
import { makePaddle } from '../paddles.js';
import { photoHold } from './photoCam.js';
import { plazaApi, registerAddon } from './plazaAddons.js';

const SCALE = 1.3; // 진짜 폰 크기(17.8cm)보다 조금 크게 — 광장 거리에서도 보이게
const HALF = 0.089 * SCALE; // 폰 긴 쪽 절반
// 몸 기준 자리 (앞 = −z, 오른쪽 = +x, 얼굴 = 머리 가운데 y 1.17)
const FACE = new THREE.Vector3(0, 1.19, 0);
const POSE = {
  self: new THREE.Vector3(0.2, 1.36, -0.5), // 셀카: 탁구채 손을 앞 위로 뻗어 내려다보며
  back: new THREE.Vector3(0, 1.12, -0.4), // 후면: 두 손으로 얼굴 앞
};
const Z90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), tmp = new THREE.Vector3();

let tpl = null;
function model() {
  if (tpl) return tpl;
  tpl = makePaddle('phone');
  tpl.traverse((o) => { if (o.isSprite) o.visible = false; if (o.isMesh) o.castShadow = true; }); // 전설 빛·별은 끔
  tpl.scale.setScalar(SCALE);
  return tpl;
}

function build(f, mode) {
  const h = f.c.hands;
  const holder = new THREE.Group();
  const phone = model().clone(); // 모양·재질·그림은 모두 같이 씀 (한 번만 만듦)
  holder.add(phone);
  holder.position.copy(POSE[mode]);
  // 화면(+z)이 얼굴을 보게 → 가로로 눕힘
  m4.lookAt(FACE, POSE[mode], UP);
  holder.quaternion.setFromRotationMatrix(m4).multiply(Z90);
  f.c.body.add(holder);
  // 폰 양 끝(긴 쪽) 중 몸 오른쪽 끝 = 탁구채 손, 왼쪽 끝 = 반대 손. 손은 폰 가장자리 조금 뒤(찍는 쪽)
  const ends = [-1, 1].map((s) => ({ s, x: tmp.set(0, s * (HALF + 0.012), -0.018).applyQuaternion(holder.quaternion).x }));
  ends.sort((a, b) => b.x - a.x);
  const [R, L] = ends;
  h.gripPaddleIn(holder, 0, R.s * (HALF + 0.012), -0.018);
  const two = mode === 'back' && !h.holding; // 음식을 들고 있으면 한 손
  if (two) h.holdIn(holder, 0, L.s * (HALF + 0.012), -0.018);
  return { f, mode, holder, two };
}
function letGo(o) {
  const c = o.f.c, h = c.hands;
  if (h.paddleHeld === o.holder) h.releasePaddle();
  if (h.holding === o.holder) h.release();
  o.holder.removeFromParent();
  showPaddle(c);
}
function hidePaddle(c) {
  if (c.handle) c.handle.visible = false;
  if (c.blade) c.blade.visible = false;
  if (c.paddleModel) c.paddleModel.visible = false;
}
function showPaddle(c) {
  const model = c.paddleModel;
  if (model) model.visible = true;
  if (c.handle) c.handle.visible = !model;
  if (c.blade) c.blade.visible = !model;
}
// 다른 사람(광장 id)이 폰을 드는 방식: null · 'self' · 'back'
export function palHold(id) {
  const v = plazaApi.people?.().get(id)?.ph;
  return v === 1 ? 'self' : v === 2 ? 'back' : null;
}
// 한 장면의 폰들. wantOf(id, f) → null · 'self' · 'back' · figs = Map(id → { c, emo })
export function createPhones(wantOf) {
  const held = new Map(); // 사람 id → { f, mode, holder, two }
  const want = (id, f) => (f?.c ? wantOf(id, f) : null);
  const drop = (id) => { const o = held.get(id); if (o) { letGo(o); held.delete(id); } };
  return {
    held,
    tick(figs) {
      for (const [id, o] of held) {
        const f = figs.get(id);
        if (f !== o.f || want(id, f) !== o.mode) drop(id); // 나갔거나·바꿨거나·내려놓음
      }
      for (const [id, f] of figs) {
        const mode = want(id, f);
        if (!mode) continue;
        const o = held.get(id) || held.set(id, build(f, mode)).get(id);
        hidePaddle(f.c);
        o.holder.visible = !f.emo; // 감정표현 동안은 폰을 내려놓음 (손은 감정표현 손으로 바뀜)
      }
    },
    clear() { for (const id of [...held.keys()]) drop(id); },
  };
}
const phones = createPhones((id, f) => (f.me ? photoHold() : palHold(id))), held = phones.held;
function frame() {
  if (plazaApi.view && plazaApi.people?.()) phones.tick(plazaApi.view.figs);
}

registerAddon({
  id: 'photo',
  order: 52, // 낚싯대 들고 다니기(fishing, 0)가 탁구채를 다시 보이게 해도 그 뒤에 숨김
  key: 'ph', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 셀카(한 손) · 2 = 후면(두 손)
  state: () => ({ self: 1, back: 2 })[photoHold()] ?? null,
  clean: (v) => (v === 1 || v === 2 ? v : null),
  holds: (id) => held.has(id), // 낚싯대는 이 사람 건너뜀 (ui/fishing.js)
  frame,
  hidden: () => phones.clear(),
});

export const photoPhoneDebug = { held };

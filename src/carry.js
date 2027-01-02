// ✋ 평소 손에 드는 것 (docs/dev/hands.md): 탁구채(기본) · 내 낚싯대 · 맨손 — 광장·내 집·겨울 마을에서 걸어 다닐 때의 모습만. 경기·판정·메시지 모양은 그대로
//  고른 것은 이 기기에 저장(SQL 없음)하고, 남에게는 꾸미기 묶음(look)의 'carry' 칸으로 같이 감 (옛 화면은 모르는 칸이라 그냥 탁구채로 보임)
//  탁구채를 숨기고 다시 보이는 코드가 여럿(낚시·눈싸움·사진·차)이라 visible은 안 건드리고 그리는 층(layers)만 끔:
//  visible = '지금 탁구채를 들 때인가' → 낚싯대도 그때만 어깨에 보임
import * as THREE from 'three';
import { makeRod } from './games/fishing/world.js';
import { bakePart } from './charBake.js';

const KEY = 'smash-carry';
export const CARRY = { paddle: '탁구채', rod: '내 낚싯대', bare: '맨손' };
export const cleanCarry = (v) => (v === 'rod' || v === 'bare' ? v : null); // null = 탁구채
export const myCarry = () => { try { return cleanCarry(localStorage.getItem(KEY)); } catch { return null; } };
export const setMyCarry = (v) => { try { if (cleanCarry(v)) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* 저장이 막힌 브라우저 */ } };
export const withCarry = (look) => { const c = myCarry(); return c ? { ...look, carry: c } : look; };

const layer = (o, on) => o?.traverse((m) => { if (on) m.layers.set(0); else m.layers.disableAll(); });
function shoulderRod(c) {
  const r = makeRod(c.gear?.rod); r.pose(0, 0.12);
  const g = new THREE.Group(); g.add(r.root); r.root.position.set(0, 0, 0); r.root.rotation.set(0, 0, 0);
  bakePart(r.root);
  g.traverse((o) => { o.castShadow = false; });
  g.scale.setScalar(0.62); g.position.set(0.27, 0.62, -0.24); g.rotation.set(0.98, 0, -0.06); // 손잡이는 가슴 앞, 대는 어깨 위로 비스듬히 뒤로
  c.body.add(g); return g;
}
// 매 프레임 (hands.sway 다음, 감정표현 앞). seat = 탁구대 자리에 섬 → 탁구채 · emo = 감정표현 중 → 손은 감정표현이 움직임
export function tickCarry(c, { seat = false, emo = false, now = 0, walk = 0, phase = 0 } = {}) {
  const U = c.paddleModel?.userData; if (U?.pair && c.paddleModel.visible && !c.carryS?.sig) U.tick(now); // 신화 탁구채(paddle-myth.md): 불꽃·건반·주먹이 광장에서도 움직임
  const spin = emo && now - (c.spinAt ?? -9) < 0.3; // 탁구채 돌리기 감정표현은 탁구채가 있어야 함
  const kind = seat || spin ? null : c.carry || null;
  if (!kind && !c.carryS) return;
  const S = (c.carryS ||= { kind: null, sig: '', rod: null, id: '', bare: false }), h = c.hands;
  const sig = kind ? `${c.paddleModel?.uuid}|${c.paddleModel?.children.length}|${!!c.paddleModel?.userData.baked}` : '';
  if (sig !== S.sig) { S.sig = sig; for (const o of [c.handle, c.blade, c.paddleModel]) layer(o, !kind); }
  const id = kind === 'rod' ? c.gear?.rod || 'basic' : '';
  if (id !== S.id) { if (S.rod) { S.rod.removeFromParent(); S.rod.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); S.rod = null; } S.id = id; if (id) S.rod = shoulderRod(c); }
  const free = (c.handle.visible || !!c.paddleModel?.visible) && !h.paddleHeld; // 다른 물건(낚싯대·폰·눈덩이·운전대)을 안 든 때
  if (S.rod) S.rod.visible = free && !emo;
  if (kind && free && !emo && !h.busy) {
    S.bare = true;
    if (kind === 'rod') h.paddle.position.set(0, -0.06, -0.12); // 손잡이를 쥔 손 (arm 안)
    else h.paddle.position.set(0, Math.sin(now * 2.2 + 1) * 0.01, -0.1 - walk * Math.sin(phase) * 0.07); // 왼손과 엇갈려 살랑
  } else if (S.bare) { S.bare = false; if (!h.paddleHeld && !h.busy) h.syncPaddle(); }
}

// 광장 물건 상호작용 ③ (docs/dev/plaza.md 10장): 🕰️ 시계탑 · 🥖 빵집
//  · 🕰️ 정각마다 종이 시(1~12)만큼 '데엥~' (모든 PC가 한국 시각으로 같은 때 — 네트워크 0). 울리는 동안 시계탑 가까이(7m) 있는 사람 머리 위에 🔔
//    광장이 보일 때만 울림. 시계탑에서 멀수록 작게. 시험: ?clock=13:59 (breaks.js) 또는 __smash.props.chime(3)
//  · 🥖 빵집을 누르면 문 앞까지 걸어가서 김제빵이 말함(지금 대사 그대로). 가끔(35%, 손이 비었을 때, 90초에 한 번까지)
//    김제빵이 문에서 나와 빵(소보로빵)을 건네줌 → 손에 듦(무료 · 효과 없음 · 남들도 보임 = plazaProps의 손에 들기)
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { playBell, playUI } from '../../audio.js';
import { nowMs } from '../../breaks.js';
import { BREADS, breadLine, KIM_FUNNY } from '../../breads.js';
import { funLine } from '../../ui/funLines.js';
import { SPOTS, toWorld } from '../../campusLayout.js';
import { SHOP_D } from '../../campusShops.js';
import { applyLook } from '../../items.js';
import { AI_LOOK, AI_NAME } from '../../match.js';
import { makeCharacter } from '../../scene.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { isNeighbor } from '../npc/neighbor.js';
import { world } from '../../ui/state.js';
import { SEASON_XMAS } from '../../xmas/flag.js';
import { playCarolChime } from '../../xmas/carol.js';
import { giveFood, holding } from './plazaProps.js';

// ── 🕰️ 시계탑 종 ──
export const BELL = { gap: 2.2, near: 7, tail: 2.5 }; // 종 사이(초) · 🔔 뜨는 거리(m) · 마지막 종 뒤 🔔 남는 시간(초)
const C = SPOTS.clock;
let ring = null; // { start: 시작 ms(nowMs 기준), n: 몇 번, done: 이미 친 수, key }
function hourRing(ms) {
  const d = new Date(ms + 9 * 3600e3), h = d.getUTCHours();
  const start = ms - (d.getUTCMinutes() * 60 + d.getUTCSeconds()) * 1000 - d.getUTCMilliseconds();
  return { start, n: h % 12 || 12, key: `${d.getUTCDate()}-${h}` };
}
function bellFrame(p) {
  const ms = nowMs();
  const hr = hourRing(ms);
  if ((!ring || ring.key !== hr.key) && ms - hr.start < (hr.n * BELL.gap + BELL.tail) * 1000) {
    // 광장에 들어왔을 때 이미 지난 종은 안 침 (다른 PC와 같은 때에 울리게)
    ring = { ...hr, done: Math.floor((ms - hr.start) / 1000 / BELL.gap) };
    if (ms - hr.start < 300) ring.done = 0;
  }
  if (!ring) return false;
  const e = (ms - ring.start) / 1000;
  if (e > ring.n * BELL.gap + BELL.tail) return false;
  const idx = Math.floor(e / BELL.gap);
  if (idx >= ring.done && idx < ring.n) {
    ring.done = idx + 1;
    const dist = Math.hypot(p[0] - C.x, p[1] - C.z);
    const vol = Math.max(0.25, Math.min(1, 14 / (dist + 8)));
    if (SEASON_XMAS && idx === 0) {
      playCarolChime(vol);
      world.plaza?.xmasTree?.burstFirework?.(5.0);
    } else {
      playBell(SEASON_XMAS ? vol * 0.65 : vol);
    }
  }
  return e >= 0 && e < ring.n * BELL.gap + BELL.tail;
}
// 머리 위 🔔 (그림 하나를 같이 씀)
let bellTex = null;
function bellSprite() {
  if (!bellTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fill();
    x.font = '76px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🔔', 64, 70);
    bellTex = new THREE.CanvasTexture(c); bellTex.colorSpace = THREE.SRGBColorSpace;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bellTex, transparent: true, depthWrite: false }));
  sp.scale.set(0.34, 0.34, 1); sp.renderOrder = 21;
  return sp;
}
function bellHeads(on, rt) {
  for (const f of plazaApi.view.figs.values()) {
    const g = f.c.group;
    const near = on && g.visible && Math.hypot(g.position.x - C.x, g.position.z - C.z) < BELL.near;
    if (!near) { if (f.bell) f.bell.visible = false; continue; }
    if (!f.bell) { f.bell = bellSprite(); g.add(f.bell); }
    f.bell.visible = true;
    const k = ((Date.now() - ring.start) / 1000 / BELL.gap) % 1; // 종 칠 때마다 흔들
    f.bell.position.set(0, 1.95 + Math.abs(Math.sin(rt * 3)) * 0.03, 0);
    f.bell.material.rotation = Math.sin(k * Math.PI * 6) * 0.35 * (1 - k);
  }
}

// ── 🥖 빵집 ──
const FZ = SHOP_D / 2, B = SPOTS.bakery;
export const BAKERY_FRONT = toWorld(B, -1.55, FZ + 2.3); // 문(doorX −1.55) 앞 — 김제빵이 나와서 서는 곳(kimHome)보다 1.1m 앞
const DOOR_IN = toWorld(B, -1.55, FZ - 0.3);
const GIFT = { chance: 0.35, every: 90e3 }; // 빵 건네줄 확률 · 최소 간격(ms)
const canGift = () => !gift && !holding() && Date.now() - lastGift > GIFT.every && Math.random() < GIFT.chance;
let went = false, lastLine = '', lastGift = 0, gift = null; // gift = { c, t0(초), said }
const bakerySpot = { id: 'bakery', x: B.x, z: B.z };
const EERIE = 0.06; // 아주 가끔: 김제빵이 아닌 누군가의 섬뜩한 한마디 (그래서 앞에 👨‍🍳 없음)
function kimLine() {
  if (Math.random() < EERIE) { lastLine = ''; plazaApi.view.spotSay(bakerySpot, funLine('bakery'), 7.9); return; }
  let line;
  do line = Math.random() < 0.1 ? KIM_FUNNY[(Math.random() * KIM_FUNNY.length) | 0] : breadLine((Math.random() * BREADS.length) | 0);
  while (line === lastLine);
  lastLine = line;
  plazaApi.view.spotSay(bakerySpot, '👨‍🍳 ' + line, 7.9); // 지붕 바게트 위
}
function onBakery() {
  plazaApi.walkNear(BAKERY_FRONT, () => {
    if (isNeighbor('baker') && !gift) { addon('home')?.enterBakery?.(BAKERY_FRONT).then(() => { went = document.body.classList.contains('home-on'); }); return; } // 🏠 다섯 번째 부탁까지 끝낸 사람은 안으로 (npc.md 11장)
    if (canGift()) startGift();
    else kimLine();
  });
}
// 김제빵이 문에서 나와(0.7초) 빵을 건네고(0.9초) 잠깐 서 있다가(손 흔들기) 다시 들어감
const G = { out: 0.7, give: 0.9, back: 2.8, gone: 3.5 };
function startGift() {
  lastGift = Date.now();
  const c = makeCharacter('#2f8a4e');
  applyLook(c, AI_LOOK);
  c.setHold(true);
  c.setTag(AI_NAME, false, '');
  c.group.traverse((o) => { o.castShadow = false; });
  plazaApi.view.root.add(c.group);
  gift = { c, t0: performance.now() / 1000, gave: false };
  playUI('point');
}
const kimHand = new THREE.Vector3();
function giftFrame(p) {
  if (!gift) return;
  const a = performance.now() / 1000 - gift.t0, c = gift.c, g = c.group;
  const home = PLAZA.kimHome;
  const k = a < G.out ? a / G.out : a < G.back ? 1 : Math.max(0, 1 - (a - G.back) / (G.gone - G.back));
  const e = k * k * (3 - 2 * k);
  g.position.set(DOOR_IN[0] + (home[0] - DOOR_IN[0]) * e, 0, DOOR_IN[1] + (home[1] - DOOR_IN[1]) * e);
  const walking = a < G.out || a > G.back;
  const toMe = Math.atan2(-(p[0] - g.position.x), -(p[1] - g.position.z));
  const toDoor = Math.atan2(-(DOOR_IN[0] - g.position.x), -(DOOR_IN[1] - g.position.z));
  g.rotation.y = a > G.back ? toDoor : toMe;
  c.body.position.y = walking ? Math.abs(Math.sin(a * 14)) * 0.05 : 0;
  c.body.rotation.z = !walking && a > G.give + 0.6 ? Math.sin(a * 9) * 0.08 : 0; // 건넨 뒤 '맛있게 먹어~' 흔들흔들
  c.tickOutfit(a, 1 / 60);
  if (!gift.gave && a > G.give) {
    gift.gave = true;
    kimHand.set(-0.27, 0.8, -0.2); c.body.localToWorld(kimHand); plazaApi.view.root.worldToLocal(kimHand);
    giveFood('bread', kimHand.clone());
    plazaApi.view.spotSay({ id: 'kimGift', x: home[0], z: home[1] }, '👨‍🍳 갓 구운 소보로빵이야! 맛있게 먹어 🥖', 2.25);
  }
  if (a > G.gone) { plazaApi.view.root.remove(g); gift = null; }
}

// ── 매 프레임 ──
function frame(now, p) {
  const on = bellFrame(p);
  bellHeads(on, performance.now() / 1000);
  if (went && !document.body.classList.contains('home-on')) { went = false; if (Math.hypot(p[0] - BAKERY_FRONT[0], p[1] - BAKERY_FRONT[1]) < 1.5 && canGift()) startGift(); } // 안에 들어갔다 나오면 가끔 빵을 건네줌
  giftFrame(p);
}
function hidden() {
  if (gift) { plazaApi.view.root.remove(gift.c.group); gift = null; }
}

registerAddon({
  id: 'town',
  spots: { bakery: onBakery },
  frame,
  hidden,
});
// 시험: 지금 n번 울리기 · 빵 바로 받기
export const townDebug = {
  chime(n = 3) { ring = { start: nowMs(), n, done: 0, key: 'test' + Date.now() }; },
  gift() { lastGift = 0; plazaApi.walkNear(BAKERY_FRONT, startGift); },
  get ring() { return ring; },
  get kim() { return gift; },
  say: kimLine,
  BELL, GIFT, G,
};

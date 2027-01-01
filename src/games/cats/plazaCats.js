// 🐱 광장 선착장 고양이 6마리 (docs/dev/cats.md 3a): 배회(rules.js catAt — 서버 시각으로 모두 같은 자리) · 누르면 말풍선 창 · '🐟 주기'
//  · 하트는 사람마다 따로(서버 37_cats.sql). 배부른 고양이(1시간 안에 내가 준)는 내 화면에서만 쉴 때 벌러덩 zzz
//  · 3b (내 화면에서만, 하트는 내 것): ♥1 선착장에 오면 꼬리 세우고 달려와 다리에 비비기 · ♥2 낚시하면 옆에 앉아 리듬에 까딱,
//    Perfect '냥!' 폴짝 · 놓치면 귀 접힘 · 잡으면 앞발 툭툭. 한 번에 하트 높은 순 3마리까지. 끝나면 제자리(배회)로 돌아감
//  · 모형 = 새 고양이를 한꺼번에 그림(catHerd.js). g = 자리·누르기·zzz만 담는 빈 묶음, b = 그리는 고양이 한 마리
import { watchIcons } from '../../emojiIcons.js';
import * as THREE from 'three';
import { QUIET, popInk } from '../../quietTag.js';
import { account, catFeed, catList, catPet, marketNow, syncServerClock } from '../../account.js';
import { heightAt, onPier } from '../../campusLayout.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
const fishSpot = () => addon('fishing')?.spot?.() || null; // 낚시 중인 내 자리
import { hud } from '../../ui/hud.js';
import { QUIET_M, esc, world } from '../../ui/state.js';
import { SPECIES } from '../fishing/rules.js';
import { COATS, makeZzz } from './models.js';
import { LEN } from './newCat.js';
import { makeHerd } from './catHerd.js';
import { BEAT } from '../fishing/beat.js';
import { playMeow } from '../../audio.js';
import { does, followList, setPier } from './follow.js';
import { pinFind } from '../../ui/chatPin.js';
// '야옹' (고양이마다 음높이 COATS.meow) — 한 마리가 1초 안에 또 울지 않게
const meowT = {};
function meow(id, kind = 'hi', delay = 0) {
  const go = () => { const n = performance.now(); if (n - (meowT[id] || -1e9) < 1000) return; meowT[id] = n; playMeow(kind, COATS[id]?.meow || 1); };
  if (delay) setTimeout(go, delay); else go();
}
import { CAT_IDS, CAT_NAME, HOME_CAT_HEART, MAX_HEART, OUTFITS, catAt, catCanStand, catPath, heartOf, heartProgress, heartsText } from './rules.js';

const SCALE = 0.75;
const fishName = (id) => SPECIES.find((s) => s.id === id)?.name || '생선';
let cats = null, pop = null, loadedFor = null, herd = null;

// ── 모형 한 마리 (배회·따라다니기·남의 고양이 공통) ──
function makeBody(id, parent) {
  const g = new THREE.Group(), b = herd.add(id); b.scale = SCALE; b.visible = false; parent.add(g);
  return { id, g, b, fx: {}, n: Math.floor(b.seed * 1e6) };
}
const h01 = (a, b) => { let x = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
// 가만히 있을 때 이따금 딴짓 (14초마다 한 번 정함, 반은 그대로). n·sec가 같으면 어느 PC에서나 같은 동작
const IDLE_S = 14, ODD = ['groom', 'groom', 'scratch', 'stretch', 'shake'];
function idle(base, n, sec, now, soft) {
  const k = Math.floor(sec / IDLE_S), u = sec - k * IDLE_S, r = h01(n, k);
  if (soft && r < 0.3) return 'knead'; // 방석 위에선 꾹꾹이
  if (base === 'loaf') return r > 0.65 ? 'sleep' : 'loaf';
  if (r < 0.5) return base;
  const odd = ODD[Math.floor(h01(n, k + 7777) * ODD.length)];
  return u < LEN[odd] && (u < 0.5 || now === odd) ? odd : base; // 한 바퀴만, 늦게 도착했으면 안 함
}
// pose = 부르던 이름 그대로('walk' 'sit' 'nod' 'loaf' 'stand' 'belly' 'pet' 'tap' 'eat') → 새 동작 + 고개
function showBody(a, pose, t, rest) {
  const { b, g, fx } = a, L = b.look; let m = pose, zz = false;
  L[0] = L[1] = L[2] = 0;
  if (pose === 'walk') m = fx.tailUp ? (fx.love ? 'come' : 'trot') : 'walk';
  else if (pose === 'nod') {
    m = 'sit';
    if (BEAT.on && BEAT.fx.body) { const p = BEAT.pulse * (BEAT.accent ? 1.3 : 1); L[0] = p * 0.28; L[2] = BEAT.side * 0.1 * p; } // 진짜 박자에 까딱 (fishing.md 8장 'B')
    else { L[0] = Math.sin(t * 7.5) * 0.15; L[2] = Math.sin(t * 3.75) * 0.08; }
  } else if (pose === 'belly') { m = Math.floor(t / 15 + b.seed) % 2 ? 'sleep' : 'belly'; zz = true; } // 배부름: 뒹굴 ↔ 쿨쿨
  else if (rest) m = idle(pose, rest.n, rest.sec, b.now, rest.soft);
  if (m === 'sit' && pose === 'sit' && COATS[a.id].eat === 'turn') L[1] = Math.sin(t * 0.5) * 0.3; // 샴: 새침하게 고개 돌리기
  if (fx.sad) { m = 'sulk'; L[0] = L[2] = 0; } // 놓치면 귀 접고 시무룩
  b.visible = g.visible; b.x = g.position.x; b.y = g.position.y; b.z = g.position.z; b.yaw = g.rotation.y; b.lift = fx.hop || 0;
  if (!g.visible) return;
  b.play(m, t);
  if (zz && !a.zz) { a.zz = makeZzz(); a.zz.scale.multiplyScalar(SCALE); g.add(a.zz); }
  if (a.zz) { a.zz.visible = zz; a.zz.position.set(m === 'belly' ? -0.1 : 0.12, 0.5 + Math.sin(t * 1.6) * 0.025, 0.2); }
}
// 몸짓 효과: 놓치면 시무룩(1.4초) · 폴짝
function setFx(a, t, tailUp, love) {
  const ek = t - a.earT, hk = t - a.hopT, fx = a.fx; fx.sad = ek >= 0 && ek < 1.4; fx.hop = hk >= 0 && hk < 0.45 ? Math.sin((hk / 0.45) * Math.PI) * 0.22 : 0; fx.tailUp = tailUp; fx.love = love;
}

function build() {
  const root = new THREE.Group(); root.name = 'plazaCats';
  plazaApi.view.root.add(root);
  herd = makeHerd(300); herd.group.name = 'plazaCats'; plazaApi.view.root.add(herd.group); // 이름 = 렉 재기 판에서 끄고 켜는 것
  cats = CAT_IDS.map((id, i) => {
    return { ...makeBody(id, root), n: i + 1, yaw: null, eatT: -9, eatAt: null, ov: null, cur: null, comeT: -999, earT: -9, hopT: -9, tapT: -9 };
  });
  // 누르기: 고양이 둘레 상자 (작아서 조금 넉넉하게)
  const box = new THREE.Box3(), hit = new THREE.Vector3();
  plazaApi.view.addPicker((ray) => {
    let best = null;
    for (const c of [...cats, ...myFollows]) { // 데리고 다니는 내 고양이도 누를 수 있게
      if (!c.g.visible) continue;
      const p = c.g.position;
      box.min.set(p.x - 0.5, p.y, p.z - 0.5); box.max.set(p.x + 0.5, p.y + 0.85, p.z + 0.5);
      if (ray.intersectBox(box, hit)) { const d = hit.distanceTo(ray.origin); if (!best || d < best.d) best = { d, click: () => openPop(c) }; }
    }
    return best;
  });
  // ♥ 올라가는 그림
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'); x.font = '52px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('💗', 32, 36);
  heartTex = new THREE.CanvasTexture(cv);
  world.warmObjects?.(herd.group); // 가까이 갔을 때 멈칫하지 않게 셰이더 미리
  const cf = document.createElement('canvas'); cf.width = cf.height = 64;
  const y = cf.getContext('2d'); y.font = '50px sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('🐟', 32, 36);
  fishTex = new THREE.CanvasTexture(cf);
}
let heartTex = null, fishTex = null;
const floats = [];
function floatSprite(tex, pos, dur = 1.6, rise = 0.9, size = 0.38) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set(size, size, 1); sp.position.copy(pos);
  plazaApi.view.root.add(sp);
  floats.push({ sp, t0: performance.now() / 1000, dur, rise, y0: pos.y });
}

// ── 말풍선 창 ──
const css = document.createElement('style');
css.textContent = `
#cat-pop { position: fixed; z-index: 30; transform: translate(-50%, -100%); min-width: 220px; padding: 10px 12px 12px; border-radius: 16px;
  background: rgba(255,255,255,.92); backdrop-filter: blur(8px); box-shadow: 0 6px 20px rgba(0,0,0,.18); text-align: center; font-size: 14px; color: #33302c; pointer-events: auto; }
html.lite-glass #cat-pop { backdrop-filter: none; -webkit-backdrop-filter: none; background: rgba(255,255,255,.97); }
#cat-pop::after { content: ''; position: absolute; left: 50%; bottom: -8px; margin-left: -8px; border: 8px solid transparent; border-bottom: 0; border-top-color: rgba(255,255,255,.92); }
#cat-pop .nm { font-weight: 700; font-size: 16px; }
#cat-pop .ht { color: #ff5f8f; font-size: 17px; letter-spacing: 1px; margin: 2px 0; }
#cat-pop .ht small { font-size: 12px; letter-spacing: 0; }
#cat-pop .bar { height: 6px; border-radius: 3px; background: #f1e6ea; overflow: hidden; margin: 2px 6px 8px; }
#cat-pop .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff9db8, #ff5f8f); }
#cat-pop button { border: 0; border-radius: 12px; padding: 8px 14px; font: inherit; font-weight: 700; background: #ff7b54; color: #fff; cursor: pointer; }
#cat-pop button:disabled { background: #c9c3bd; cursor: default; }
#cat-pop .row { display: flex; gap: 6px; justify-content: center; }
#cat-pop .row button { white-space: nowrap; padding: 8px 11px; }
#cat-pop .pet { background: #ff9db8; }
#cat-pop .sm { font-size: 12px; color: #7a736b; margin-top: 6px; }
#cat-pop .my { display: block; margin: 8px auto 0; padding: 5px 10px; background: #f3ece6; color: #6b5d50; font-size: 12px; }
#cat-pop .x { position: absolute; right: 6px; top: 2px; background: none; color: #9a928a; padding: 2px 6px; font-size: 16px; }
`;
document.head.appendChild(css);

// ⌨️ E로 고양이 보기 (ui/plazaNearE.js): p에서 r(m) 안의 가장 가까운 광장 고양이 { d, go } 또는 null (데리고 다니는 고양이는 늘 옆에 있으니 뺌)
export function petAt(p, r) {
  let best = null, bd = r;
  for (const c of cats || []) { const q = c.g.position, d = Math.hypot(q.x - p[0], q.z - p[1]); if (c.g.visible && d < bd) { bd = d; best = c; } }
  return best && { d: bd, go: () => openPop(best) };
}
function openPop(c) {
  closePop();
  meow(c.id); // 누르면 '냥?'
  const el = document.createElement('div'); el.id = 'cat-pop';
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el); watchIcons(el);
  pop = { c, el, t0: performance.now(), busy: false };
  renderPop();
  if (account.loggedIn && !account.cats) catList().then(renderPop);
}
function closePop() { pop?.el.remove(); pop = null; }
const v3 = new THREE.Vector3();
function placePop() {
  if (!pop) return;
  v3.copy(pop.c.g.position); v3.y += 0.95;
  plazaApi.view.root.localToWorld(v3);
  v3.project(world.camera);
  if (v3.z > 1) { pop.el.style.display = 'none'; return; }
  const r = world.renderer.domElement.getBoundingClientRect();
  pop.el.style.display = '';
  const zk = pop.el.currentCSSZoom || 1; // 🔍 창이 80%로 줄어 있으면(styles/uiScale.css) 자리 숫자도 그만큼 나눔
  let x = r.left + ((v3.x + 1) / 2) * r.width, y = r.top + ((1 - v3.y) / 2) * r.height;
  if (QUIET_M) { const w = pop.el.offsetWidth / 2 + 12, h = pop.el.offsetHeight + 12; x = Math.max(w, Math.min(innerWidth - w, x)); y = Math.max(h, Math.min(innerHeight - 12, y)); } // 📱 큰 창이라 화면 안으로
  pop.el.style.left = `${x / zk}px`;
  pop.el.style.top = `${y / zk}px`;
}
const minsLeft = (c) => Math.max(1, Math.ceil(((account.cats?.[c.id]?.readyAt || 0) - Date.now()) / 60000));
function renderPop() {
  if (!pop) return;
  const { c, el } = pop, me = account.cats?.[c.id], pts = me?.pts || 0;
  const full = me && me.readyAt > Date.now();
  const [a, b] = heartProgress(pts);
  let btn, sm;
  if (!account.loggedIn) { btn = '<button disabled>🐟 주기</button>'; sm = '로그인하면 생선을 줄 수 있어요'; }
  else if (full) { btn = `<button disabled>😴 배불러요 · ${minsLeft(c)}분 뒤</button>`; sm = '밥은 1시간에 한 번이에요'; }
  else { btn = `<button class="feed"${pop.busy ? ' disabled' : ''}>🐟 주기</button>`; sm = '가방에서 지금 가장 싼 생선을 줘요'; }
  el.innerHTML = `<button class="x">×</button><div class="nm">${esc(CAT_NAME[c.id])}</div>
    <div class="ht">${heartsText(pts)}${me?.half ? '<small> +½</small>' : ''}</div>${account.loggedIn ? `<div class="bar"><i style="width:${(a / b) * 100}%"></i></div>` : ''}
    <div class="row">${btn}<button class="pet"${pop.busy || petting ? ' disabled' : ''}>✋ 쓰다듬기</button></div><div class="sm">${sm}${account.loggedIn ? `<br>✋ ${me?.petAt > Date.now() ? `쓰다듬기 친밀도는 ${Math.max(1, Math.ceil((me.petAt - Date.now()) / 60000))}분 뒤` : '쓰다듬어도 친해져요 (생선의 반)'}` : ''}</div>${account.loggedIn ? '<button class="my">🐱 내 고양이</button>' : ''}`;
  el.querySelector('.x').onclick = closePop;
  el.querySelector('.feed')?.addEventListener('click', () => feed(c));
  el.querySelector('.pet')?.addEventListener('click', () => pet(c));
  el.querySelector('.my')?.addEventListener('click', async () => { closePop(); (await import('./myCats.js')).openMyCats(); });
  placePop();
}
async function feed(c) {
  if (!pop || pop.busy) return;
  pop.busy = true; renderPop();
  // 멀면 고양이 옆까지 걸어가서 줌
  const p = plazaApi.pos(), q = c.g.position;
  const d = Math.hypot(p[0] - q.x, p[1] - q.z);
  if (d > 2.2) {
    const k = (d - 1.2) / d;
    await new Promise((res) => plazaApi.walkTo([p[0] + (q.x - p[0]) * k, p[1] + (q.z - p[1]) * k], { then: res }));
  }
  const before = account.cats?.[c.id]?.pts || 0;
  const r = await catFeed(c.id);
  if (r.status === 'ok') r.up = upTo(r, before);
  if (pop) pop.busy = false;
  if (r.status === 'ok') {
    c.eatT = performance.now() / 1000; c.eatAt = c.g.position.clone(); if (!c.ov) c.ov = { mode: 'hold' };
    floatSprite(fishTex, v3.copy(c.g.position).add(new THREE.Vector3(Math.sin(c.yaw || 0) * 0.42, 0.1, Math.cos(c.yaw || 0) * 0.42)), 2.2, 0, 0.3);
    setTimeout(() => floatSprite(heartTex, c.g.position.clone().add(new THREE.Vector3(0, 0.8, 0))), 900);
    meow(c.id, 'happy', 2700); // 다 먹고 '냐아앙~' (먹는 2.6초 뒤)
    const h = heartOf(r.pts);
    hud.toast(r.up ? `💗 ${CAT_NAME[c.id]}와(과) 더 친해졌어요! ${heartsText(r.pts)}` : `🐟 ${fishName(r.fish)}을(를) 줬어요 · ${CAT_NAME[c.id]} ${'♥'.repeat(h) || '♡'} (${heartProgress(r.pts)[0]}/10)`, 2600);
  } else if (r.status === 'no_fish') hud.toast('🎒 가방에 생선이 없어요 · 낚시해서 잡아 와요', 2400);
  else if (r.status === 'wait') hud.toast(`😴 ${CAT_NAME[c.id]}는 배불러요 · ${minsLeft(c)}분 뒤에 다시`, 2200);
  else if (r.status === 'guest') hud.toast('로그인하면 생선을 줄 수 있어요', 2000);
  else hud.toast('잠깐 연결이 안 돼요. 다시 눌러 주세요', 2000);
  renderPop();
}

// ── 쓰다듬기 (hands.md 5단계 · 내 화면만, 하트는 안 오름 — cats.md 14-3): 고양이 앞까지 걸어가서 → 손으로 머리를 쓱쓱 → 실눈 + 💗 + '냐아앙~'
// 반대 손으로 (음식을 들고 있으면 탁구채 손으로). 고양이는 그 자리에 앉아 나를 봄 → 끝나면 하던 대로(배회)
const PET = { reach: 0.4, end: 2.9, back: 3.3 }; // 초: 손 뻗기 · 쓰다듬기 끝 · 손 돌아옴
let petting = null; // { c, t0, hand, from, f }
const myFig = () => plazaApi.view.figs.get(plazaApi.myId());
async function pet(c) {
  if (!pop || pop.busy || petting) return;
  closePop();
  const f = myFig(); if (!f?.c?.hands) return;
  petting = { c, t0: null, f };
  c.ov = { mode: 'pet' }; // 기다리는 동안 그 자리에 앉아 있기
  const p = plazaApi.pos(), q = c.g.position;
  const d = Math.hypot(p[0] - q.x, p[1] - q.z);
  if (d > 0.95 || d < 0.5) { // 고양이 앞 0.75m
    const ux = d > 0.01 ? (p[0] - q.x) / d : 0, uz = d > 0.01 ? (p[1] - q.z) / d : 1;
    await new Promise((res) => plazaApi.walkTo([q.x + ux * 0.75, q.z + uz * 0.75], { then: res }));
  }
  if (petting?.c !== c) return;
  const me = plazaApi.pos();
  if (Math.hypot(me[0] - q.x, me[1] - q.z) > 1.3) { stopPet(); return; } // 못 갔으면 그만
  f.yaw = Math.atan2(-(q.x - me[0]), -(q.z - me[1])); // 고양이를 봄 (캐릭터 앞 = −z)
  const h = f.c.hands, hand = h.holding ? h.paddle : h.off;
  h.busy = true;
  Object.assign(petting, { t0: performance.now() / 1000, hand, from: hand.position.clone(), hearts: 0 });
  meow(c.id, 'hi');
  // 친밀도 ½점 (58_cat_pet.sql, 사용자 12/1 — 고양이마다 1시간에 한 번). 결과는 다 쓰다듬은 뒤 알림
  const before = account.cats?.[c.id]?.pts || 0;
  petting.res = account.loggedIn ? catPet(c.id).then((r) => { if (r?.status === 'ok') r.up = upTo(r, before); return r; }).catch(() => null) : null;
}
// ♥이 올랐나 — 서버(37·58)는 ♥5까지만 알려 줘서 ♥6(143)은 화면이 셈 · ♥6이 되면 '🏠 집에 데려갈 수 있어요' 덧붙임
function upTo(r, before) {
  const up = !!r.up || heartOf(r.pts) > heartOf(before);
  if (up && heartOf(r.pts) >= HOME_CAT_HEART) setTimeout(() => hud.toast('🏠 이제 내 고양이 창에서 우리 집에 둘 수 있어요!', 3200), 2800);
  return up;
}
async function petToast(c, res) {
  const nm = CAT_NAME[c.id];
  if (!res) { hud.toast(account.loggedIn ? `💕 ${nm}가 좋아해요` : `💕 ${nm}가 좋아해요 · 로그인하면 쓰다듬기로도 친해져요`, 2200); return; }
  const r = await res;
  if (r?.status === 'ok') hud.toast(r.up ? `💗 ${nm}와(과) 더 친해졌어요! ${heartsText(r.pts)}` : `💕 ${nm}가 좋아해요 · 친밀도 +½ (${(heartProgress(r.pts)[0] || '') + (r.half ? '½' : '') || 0}/10)`, 2600);
  else if (r?.status === 'wait') hud.toast(`💕 ${nm}가 좋아해요 · 친밀도는 ${Math.max(1, Math.ceil(r.wait / 60))}분 뒤에 또 올라요`, 2400);
  else hud.toast(`💕 ${nm}가 좋아해요`, 2000);
}
function stopPet() {
  if (!petting) return;
  const { c, f, hand } = petting;
  if (hand) { const h = f.c.hands; h.busy = false; if (hand === h.paddle) h.syncPaddle(); else if (!h.holding) hand.position.copy(h.rest); }
  if (c.ov?.mode === 'pet') c.ov = { mode: 'return' };
  petting = null;
}
const petV = new THREE.Vector3(), petD = new THREE.Vector3();
function petFrame(t) {
  const P = petting; if (!P || P.t0 == null) return;
  const { c, f, hand } = P, k = t - P.t0, me = plazaApi.pos();
  if (k > PET.back || !f.c.group.visible || Math.hypot(me[0] - c.cur.x, me[1] - c.cur.z) > 1.6) { stopPet(); return; } // 끝 · 걸어가 버림
  // 손이 갈 곳: 고양이 머리 꼭대기, 고양이 앞뒤로 쓱쓱
  plazaApi.view.root.localToWorld(herd.headOf(c.b, t, petV));
  petV.y += 0.26 * SCALE + hand.scale.x * 0.75; // 머리(반지름 약 0.26 × 크기) 꼭대기 + 손 반지름 조금
  const stroke = k > PET.reach && k < PET.end ? Math.sin((k - PET.reach) * 5.2) : 0;
  petD.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)).multiplyScalar(-0.07 * stroke); // 이마 → 뒤통수
  petV.add(petD); petV.y -= (1 - Math.abs(stroke)) * 0.012; // 쓱 지나갈 때 살짝 눌러 줌
  hand.parent.worldToLocal(petV);
  const e = k < PET.reach ? k / PET.reach : k < PET.end ? 1 : 1 - (k - PET.end) / (PET.back - PET.end);
  const s = e * e * (3 - 2 * e);
  hand.position.copy(P.from).lerp(petV, s);
  if (k > PET.reach + 0.3 + P.hearts * 0.7 && k < PET.end) { // 💗 몇 개
    P.hearts++;
    floatSprite(heartTex, c.g.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.7, 0)), 1.3, 0.5, 0.26);
  }
  if (k > PET.end && !P.done) { P.done = true; meow(c.id, 'happy'); petToast(c, P.res); }
}

// ── 3b: 다가오기 · 비비기 · 옆에 앉기 (내 화면만) ──
const myHeart = (c) => heartOf(account.cats?.[c.id]?.pts || 0);
let wasOnPier = false, wasFishing = false, lastT = 0;
const watches = (c) => myHeart(c) >= 2 && does(c.id, 'watch'); // 낚시 구경 (♥2, 끌 수 있음)
function callCats(me, force) {
  const now = performance.now() / 1000, fishing = !!fishSpot();
  const list = cats.filter((c) => !myFollows.some((f) => f.id === c.id) && myHeart(c) >= 1 && (does(c.id, 'rub') || (fishing && watches(c))) && (force || now - c.comeT > 90)).sort((a, b) => myHeart(b) - myHeart(a)).slice(0, 3);
  list.forEach((c, i) => {
    if (!c.cur || (c.ov && c.ov.mode !== 'return' && c.ov.mode !== 'hold')) return; // 이미 옆에
    c.comeT = now;
    c.ov = { mode: 'come', slot: i + myFollows.length, path: catPath([c.cur.x, c.cur.z], me), aim: me.slice() };
  });
}
// 낚시 옆 자리: 왼쪽·오른쪽·뒤 (판 위인 곳으로)
function besideSpot(sp, slot) {
  const cand = [[-0.95, -0.15], [0.95, -0.15], [-0.6, -0.9], [0.6, -0.9], [0, -1.1], [-1.35, -0.6], [1.35, -0.6], [-1.1, -1.3], [1.1, -1.3]];
  for (let k = 0; k < cand.length; k++) { const o = cand[(slot + k) % cand.length], x = sp.x + o[0], z = sp.z + o[1]; if (catCanStand(x, z)) return [x, z]; }
  return [sp.x, sp.z - 1];
}
// 길 따라 dist만큼 걷기 → 다 왔으면 true
function walkPath(c, path, d) {
  while (path.length > 1 && d > 0) {
    const [x1, z1] = path[1], dx = x1 - c.cur.x, dz = z1 - c.cur.z, L = Math.hypot(dx, dz);
    if (L > 1e-4) c.wantYaw = Math.atan2(dx, dz);
    if (L <= d) { c.cur.x = x1; c.cur.z = z1; path.shift(); d -= L; } else { c.cur.x += (dx / L) * d; c.cur.z += (dz / L) * d; d = 0; }
  }
  return path.length <= 1;
}
const textTex = (txt, color) => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const x = cv.getContext('2d'); x.font = 'bold 44px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (QUIET()) { const love = txt === '💕'; popInk(x, love ? '♥' : txt, 64, 34, love ? '#ff9db0' : '#ffe3b0'); return new THREE.CanvasTexture(cv); }
  x.lineWidth = 8; x.strokeStyle = '#fff'; x.strokeText(txt, 64, 34); x.fillStyle = color; x.fillText(txt, 64, 34);
  return new THREE.CanvasTexture(cv);
};
let nyaTex = null, loveTex = null;
function fishEvent(ev) { // 낚시 한 판의 일 (ui/fishing.js onEvent)
  if (!cats) return;
  const t = performance.now() / 1000;
  for (const c of [...cats, ...myFollows]) {
    if ((c.ov?.mode !== 'sit' && c.mode !== 'sit') || !does(c.id, 'watch')) continue;
    if ((ev.k === 'note' && ev.res === 'Perfect') || (ev.k === 'hook' && ev.g === 'Perfect')) {
      if (t - c.hopT > 0.5) { c.hopT = t; nyaTex ||= textTex('냥!', '#ff7b54'); floatSprite(nyaTex, c.g.position.clone().add(new THREE.Vector3(0, 0.75, 0)), 0.9, 0.35, 0.42); }
    } else if ((ev.k === 'note' && ev.res === 'Miss') || ev.k === 'miss') c.earT = t + (ev.k === 'miss' ? 1.2 : 0);
    else if (ev.k === 'catch') c.tapT = t;
  }
}

// ── 매 프레임 (ui/plaza.js plazaFrame) ──
function frame(now, p) {
  if (!cats) { build(); syncServerClock(); }
  // 로그인이 바뀌면 내 하트 다시 받기
  const who = account.loggedIn ? account.player?.id : null;
  if (who !== loadedFor) { loadedFor = who; account.cats = null; for (const c of cats) c.ov = null; if (who) catList(); }
  const ms = marketNow(), t = performance.now() / 1000, dt = Math.min(0.1, lastT ? t - lastT : 0); lastT = t;
  const camP = world.camera.position;
  // 선착장에 내려오면 / 낚시를 시작하면 ♥1 이상 고양이를 부름
  const sp = fishSpot() || null, me = sp ? [sp.x, sp.z] : [p[0], p[1]];
  const onP = onPier(p[0], p[1]) || !!sp;
  if (account.cats && ((onP && !wasOnPier) || (sp && !wasFishing))) callCats(me, !!sp && !wasFishing);
  wasOnPier = onP; wasFishing = !!sp;
  for (const c of cats) {
    const s = catAt(c.id, ms);
    c.cur ||= { x: s.x, z: s.z };
    let pose = s.pose, y = s.y, tailUp = false, love = false, rest = null;
    const eating = t - c.eatT < 2.6, ov = c.ov;
    c.wantYaw = s.yaw;
    if (eating) { pose = 'eat'; c.wantYaw = c.yaw; y = c.eatAt.y; }
    else if (!ov) {
      c.cur.x = s.x; c.cur.z = s.z;
      if (pose !== 'walk' && account.cats?.[c.id]?.readyAt > Date.now()) pose = 'belly'; // 배부르면 벌러덩 zzz
      else if (pose !== 'walk') rest = { n: c.n, sec: (ms / 1000) % 1e6, soft: y - heightAt(s.x, s.z) > 0.05 };
    } else {
      y = heightAt(c.cur.x, c.cur.z);
      const gone = !onP || Math.hypot(p[0] - me[0], p[1] - me[1]) > 30;
      if (ov.mode === 'come') {
        if (gone) { c.ov = { mode: 'return' }; }
        else {
          if (Math.hypot(me[0] - ov.aim[0], me[1] - ov.aim[1]) > 2.5) { ov.path = catPath([c.cur.x, c.cur.z], me); ov.aim = me.slice(); }
          ov.path[ov.path.length - 1] = [me[0], me[1] - 0.45];
          pose = 'walk'; tailUp = love = true;
          if (walkPath(c, ov.path, 2.0 * dt)) { if (!does(c.id, 'rub')) c.ov = { mode: 'sit', slot: ov.slot, path: null }; else { c.ov = { mode: 'rub', t0: t, a: Math.atan2(c.cur.x - me[0], c.cur.z - me[1]), slot: ov.slot }; meow(c.id, 'hi', ov.slot * 350); loveTex ||= textTex('💕', '#ff5f8f'); floatSprite(loveTex, new THREE.Vector3(c.cur.x, y + 0.7, c.cur.z), 1.4, 0.5, 0.4); } }
        }
      } else if (ov.mode === 'rub') { // 다리 둘레를 한 바퀴 반 비비며 돌기
        ov.a += dt * 1.6;
        const r = 0.42, nx = me[0] + Math.sin(ov.a) * r, nz = me[1] + Math.cos(ov.a) * r;
        c.cur.x += (nx - c.cur.x) * Math.min(1, dt * 6); c.cur.z += (nz - c.cur.z) * Math.min(1, dt * 6);
        c.wantYaw = ov.a + Math.PI / 2; pose = 'walk'; tailUp = love = true;
        if (gone) c.ov = { mode: 'return' };
        else if (t - ov.t0 > 4.5) {
          const fishing = fishSpot();
          c.ov = watches(c) && fishing ? { mode: 'sit', slot: ov.slot, path: null } : { mode: 'return' };
        }
      } else if (ov.mode === 'sit') { // ♥2: 낚시하는 내 옆에 앉아 구경
        const f = fishSpot();
        if (!f || gone || !watches(c)) c.ov = { mode: 'return' };
        else {
          const to = besideSpot(f, ov.slot);
          if (Math.hypot(to[0] - c.cur.x, to[1] - c.cur.z) > 0.08) { if (!ov.path || Math.hypot(ov.path.at(-1)[0] - to[0], ov.path.at(-1)[1] - to[1]) > 0.3) ov.path = catPath([c.cur.x, c.cur.z], to); pose = 'walk'; walkPath(c, ov.path, 1.4 * dt); }
          else {
            ov.path = null;
            c.wantYaw = Math.atan2(f.x - c.cur.x, (f.z - 0.8) - c.cur.z); // 낚시하는 나를 올려다봄 (얼굴이 화면 쪽으로)
            pose = t - c.tapT < 2.5 ? 'tap' : f.mode === 'fight' || f.mode === 'land' ? 'nod' : 'sit';
          }
        }
      } else if (ov.mode === 'pet') { // 쓰다듬기: 그 자리에 앉아 나를 봄 → 손이 닿으면 실눈
        c.wantYaw = Math.atan2(p[0] - c.cur.x, p[1] - c.cur.z);
        pose = petting?.c === c && petting.t0 != null && t - petting.t0 > PET.reach * 0.6 && t - petting.t0 < PET.end + 0.2 ? 'pet' : 'sit';
        if (petting?.c !== c) c.ov = { mode: 'return' };
      } else if (ov.mode === 'hold') { // 밥 먹고 난 직후: 잠깐 그 자리 → 돌아감
        c.ov = { mode: 'return' };
      } else if (ov.mode === 'return') {
        const tgt = [s.x, s.z];
        if (!ov.path || Math.hypot(ov.path.at(-1)[0] - tgt[0], ov.path.at(-1)[1] - tgt[1]) > 2) ov.path = catPath([c.cur.x, c.cur.z], tgt);
        ov.path[ov.path.length - 1] = tgt;
        pose = 'walk';
        if (walkPath(c, ov.path, 1.3 * dt)) { c.ov = null; c.cur.x = s.x; c.cur.z = s.z; y = s.y; }
      }
    }
    const wear = account.cats?.[c.id]?.outfit || {}, wk = Object.keys(wear).sort().join(); // 내가 입힌 옷 (내 화면)
    if (c.wearKey !== wk) { c.wearKey = wk; c.b.wear = { ...wear }; }
    if (c.ov && !eating) y = heightAt(c.cur.x, c.cur.z); // 계단·광장 풀밭까지 다니니 바닥 높이를 따라감
    c.g.position.set(c.cur.x, y, c.cur.z);
    if (c.yaw == null) c.yaw = c.wantYaw;
    let dy = c.wantYaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    c.yaw += dy * Math.min(1, dt * 7);
    c.g.rotation.y = c.yaw;
    setFx(c, t, tailUp, love);
    // 멀면(50m 밖) 숨기고 몸짓 계산도 생략 (선착장이 안 보이는 광장 위쪽 · 망원경/줌 중엔 보임)
    v3.set(c.cur.x, y, c.cur.z); plazaApi.view.root.localToWorld(v3);
    const near = world.camera.fov < 35 || v3.distanceTo(camP) < 50;
    c.g.visible = near;
    showBody(c, pose, t, rest);
  }
  petFrame(t);
  followFrame(t, dt, p, sp);
  herd.update(t, world.camera);
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i], k = (t - f.t0) / f.dur;
    if (k >= 1) { plazaApi.view.root.remove(f.sp); f.sp.material.dispose(); floats.splice(i, 1); continue; }
    f.sp.position.y = f.y0 + f.rise * k; f.sp.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  }
  if (pop) {
    placePop();
    const q = pop.c.g.position;
    if (!pop.busy && (performance.now() - pop.t0 > 15000 || Math.hypot(p[0] - q.x, p[1] - q.z) > 14)) closePop(); // 오래되거나 멀어지면 닫음
    else if (performance.now() - (pop.rt || 0) > 20000) { pop.rt = performance.now(); renderPop(); } // 'n분 뒤' 고치기
  }
}
// 점검·디버그: window.__smash.cats
// 💬 📍 '🐱 여기 고양이 있어요!' — 8m 안 가장 가까운 보이는 고양이 자리
pinFind.cat = (x, z) => {
  let best = null, bd = 8;
  for (const c of cats || []) { if (!c.g.visible) continue; const d = Math.hypot(c.cur.x - x, c.cur.z - z); if (d < bd) { bd = d; best = [c.cur.x, c.cur.z]; } }
  return best;
};
export const catsDebug = { get herd() { return herd; }, get cats() { return cats; }, get follow() { return myFollows[0] || null; }, get follows() { return myFollows; }, get others() { return others; }, call: () => callCats(fishSpot() ? [fishSpot().x, fishSpot().z] : plazaApi.pos(), true), pet: (id) => { openPop(cats.find((c) => c.id === id)); pet(cats.find((c) => c.id === id)); }, get petting() { return petting; }, PET, openPop: (id) => openPop(cats.find((c) => c.id === id)), feed: (id) => feed(cats.find((c) => c.id === id)), catAt };

// ── 4단계: 데리고 다니는 고양이 (♥3 따라옴 · ♥4 로그인하면 마중 · ♥5는 탁구할 때 matchCat.js) ──
// 배회하는 고양이와 따로 생기는 '내 고양이'(같은 종류가 광장에 여러 마리일 수 있음). 내 화면은 ♥3 이상 중 '광장'에 둔 것 모두(follow.js placeOf) 줄지어, 남에게도 똑같이 모두.
// 다른 사람에게는 내 상태(myState)의 ct = { c: 종류, h: 하트, o: 옷, m: 나머지 } 하나만. 움직임은 각 PC가 주인 위치로 계산
// 맨 앞 고양이 (내 고양이 창이 먼저 여는 쪽)
export function followChoice() { return followList()[0] || null; }
export function setFollowing(id, on) { setPier(id, !on); plazaApi.sendInfo(); }
const wearOf = (o) => Object.fromEntries(OUTFITS.filter((x) => o?.[x.slot]).map((x) => [x.slot, true]));
// 둘째부터는 m = 한 마리에 숫자 세 개(종류 번호 · 하트 · 옷) 글자 — 걸을 때마다 가는 상태라 짧게 (6마리여도 15글자).
// ⚠️ 종류 번호 = CAT_IDS 순서, 옷 = WB 순서 → 순서를 바꾸지 말고 뒤에만 더하기. 옛 화면은 m을 모르고 맨 앞 한 마리만 봄
const WB = ['bell', 'ribbon', 'hat'], packWear = (o) => WB.reduce((n, k, i) => n + (o?.[k] ? 1 << i : 0), 0);
function myCatState() {
  const ids = account.loggedIn && account.cats ? followList() : [], hOf = (id) => Math.min(5, heartOf(account.cats[id].pts)); // ♥6(143)은 광장에선 ♥5와 같음 — 옛 화면(clean ≤ 5)도 받게
  if (!ids.length) return null;
  const st = { c: ids[0], h: hOf(ids[0]), o: wearOf(account.cats[ids[0]].outfit) };
  if (ids.length > 1) st.m = ids.slice(1).map((id) => `${CAT_IDS.indexOf(id)}${hOf(id)}${packWear(account.cats[id].outfit)}`).join('');
  return st;
}
// 받은 것 → { list: [{ c, h, o }] } (맨 앞부터, 종류마다 한 마리까지) | null
const okHeart = (h) => Number.isInteger(h) && h >= 3 && h <= MAX_HEART;
function cleanCats(v) {
  if (!v || typeof v !== 'object' || !CAT_IDS.includes(v.c) || !okHeart(v.h)) return null;
  const list = [{ c: v.c, h: v.h, o: wearOf(v.o) }];
  if (typeof v.m === 'string' && /^(\d{3}){1,8}$/.test(v.m)) for (let i = 0; i < v.m.length; i += 3) {
    const c = CAT_IDS[+v.m[i]], h = +v.m[i + 1], w = +v.m[i + 2];
    if (c && okHeart(h) && w < 8 && !list.some((x) => x.c === c)) list.push({ c, h, o: Object.fromEntries(WB.filter((_, b) => w & (1 << b)).map((k) => [k, true])) });
  }
  return { list };
}

// ── 광장에 꽂기 (ui/plazaAddons.js, cleanup.md 12번). order -1 = 낚시보다 먼저 (낚시가 이번 프레임에 멈춰도 고양이는 앉은 자리 그대로 한 번 더)
registerAddon({
  id: 'cats',
  order: -1,
  key: 'ct', // 광장 상태 메시지의 칸 이름 (바꾸지 않기): 데리고 다니는 고양이 { c: 종류, h: 하트, o: 옷, m: 둘째부터 }
  state: myCatState,
  clean: cleanCats,
  frame,
  hidden: () => closePop(),
  fishEvent,
  // 🎂 도장판 '바로 가기' (ui/anniv.js): 가장 가까운 고양이 창 열기 (밥·쓰다듬기는 창에서 — 누르면 알아서 걸어감)
  goNear: () => {
    const p = plazaApi.pos(), c = (cats || []).filter((x) => x.g.visible).sort((a, b) => Math.hypot(a.g.position.x - p[0], a.g.position.z - p[1]) - Math.hypot(b.g.position.x - p[0], b.g.position.z - p[1]))[0];
    if (!c) return false;
    plazaApi.walkNear([c.g.position.x, c.g.position.z], () => openPop(c));
    return true;
  },
});

let myFollows = [], sentKey = '', greetFor = null;
const others = new Map(); // 사람 id → { cats: [따라다니는 고양이들], last }
function makeFollower(id) {
  return { ...makeBody(id, plazaApi.view.root), cur: null, yaw: 0, mode: 'follow', t0: 0, idleT: 0, walkT: 0, wearKey: null, hopT: -9, earT: -9, tapT: -9, last: null };
}
function dropFollower(f) { if (f) { plazaApi.view.root.remove(f.g); herd.remove(f.b); f.zz?.material.map.dispose(); f.zz?.material.dispose(); } }
const tmpV = new THREE.Vector3();
// 한 마리 움직이기. own = { x, z(따라갈 곳: 주인 또는 줄의 앞 고양이), moving, fish(낚시 자리|null), vis, slot(줄 순서) }
function stepFollower(f, own, h, t, dt) {
  const gy = (x, z) => heightAt(x, z) || 0;
  if (f.mode === 'greet' && !f.cur) { // ♥4 마중 시작: 화면 안쪽(카메라 반대편) 7m에서 달려옴 — 들어오자마자 보이게
    if (!own.vis) { f.g.visible = f.b.visible = false; return; } // 내 캐릭터가 아직 안 나타남 → 기다림
    tmpV.copy(world.camera.position); plazaApi.view.root.worldToLocal(tmpV);
    let ax = own.x - tmpV.x, az = own.z - tmpV.z; const L = Math.hypot(ax, az) || 1; ax /= L; az /= L;
    const sl = own.slot || 0; // 여러 마리면 옆으로 조금씩 비켜서 출발
    f.cur = { x: own.x + ax * (7 + sl * 0.5) - az * (sl % 2 ? 1 : -1) * Math.ceil(sl / 2) * 0.8, z: own.z + az * (7 + sl * 0.5) + ax * (sl % 2 ? 1 : -1) * Math.ceil(sl / 2) * 0.8 };
  }
  if (!f.cur || Math.hypot(f.cur.x - own.x, f.cur.z - own.z) > 25) f.cur = { x: own.x + 0.6, z: own.z + 0.6 };
  f.idleT = own.moving ? 0 : f.idleT + dt;
  f.walkT = own.moving ? f.walkT + dt : 0;
  let pose = 'sit', tailUp = false, love = false, rest = null, y = gy(f.cur.x, f.cur.z);
  const dx = own.x - f.cur.x, dz = own.z - f.cur.z, d = Math.hypot(dx, dz);
  // 낚시: 옆에 앉아 구경 (3b와 같은 반응)
  if (own.fish) {
    const to = besideSpot(own.fish, own.slot || 0), ex = to[0] - f.cur.x, ez = to[1] - f.cur.z, e = Math.hypot(ex, ez);
    if (e > 0.08) { const s = Math.min(e, 2.4 * dt); f.cur.x += (ex / e) * s; f.cur.z += (ez / e) * s; f.wantYaw = Math.atan2(ex, ez); pose = 'walk'; f.mode = 'come'; }
    else { f.mode = 'sit'; f.wantYaw = Math.atan2(own.fish.x - f.cur.x, own.fish.z - 0.8 - f.cur.z); pose = !does(f.id, 'watch') ? 'loaf' : t - f.tapT < 2.5 ? 'tap' : own.fish.mode === 'fight' || own.fish.mode === 'land' ? 'nod' : 'sit'; }
    y = gy(f.cur.x, f.cur.z);
  } else if (f.mode === 'greet') { // ♥4 로그인 마중: 꼬리 세우고 달려옴 → 💕 비비기
    pose = 'walk'; tailUp = love = true;
    if (d > 0.5 && !f.t0) { const s = Math.min(d - 0.45, 4 * dt); f.cur.x += (dx / d) * s; f.cur.z += (dz / d) * s; f.wantYaw = Math.atan2(dx, dz); }
    else { if (!f.t0) { f.t0 = t; f.a0 = Math.atan2(-dx, -dz); meow(f.id); loveTex ||= textTex('💕', '#ff5f8f'); floatSprite(loveTex, new THREE.Vector3(f.cur.x, y + 0.75, f.cur.z), 1.4, 0.5, 0.4); }
      const a = (t - f.t0) * 1.6 + f.a0 + (own.slot || 0) * 1.05, k = Math.min(1, dt * 5); // 여러 마리면 둘레에 고르게 퍼짐 · 처음 닿은 자리부터 천천히 (예전엔 매 프레임 각도가 더해져 아주 빠르게 돌았음)
      f.cur.x += (own.x + Math.sin(a) * 0.55 - f.cur.x) * k; f.cur.z += (own.z + Math.cos(a) * 0.55 - f.cur.z) * k; f.wantYaw = a + Math.PI / 2;
      if (t - f.t0 > 3) f.mode = 'follow'; }
    y = gy(f.cur.x, f.cur.z);
  } else { // 따라 걷기: 주인 0.8m 뒤
    const want = 0.8;
    if (d > want + 0.25) { const s = Math.min(d - want, Math.max(1.2, (d - want) * 3.2) * dt); f.cur.x += (dx / d) * s; f.cur.z += (dz / d) * s; f.wantYaw = Math.atan2(dx, dz); pose = 'walk'; tailUp = h >= 4; }
    else { f.wantYaw = Math.atan2(dx, dz); pose = Math.floor((f.idleT - 6) / 42) % 2 ? 'sit' : 'loaf'; if (f.idleT < 6) pose = 'sit'; else rest = { n: f.n, sec: f.idleT - 6 }; }
    y = gy(f.cur.x, f.cur.z);
  }
  v3.set(f.cur.x, y, f.cur.z); plazaApi.view.root.localToWorld(v3);
  const near = own.vis && (world.camera.fov < 35 || v3.distanceTo(world.camera.position) < 48);
  f.g.visible = near;
  f.g.position.set(f.cur.x, y, f.cur.z);
  let dy = (f.wantYaw ?? f.yaw) - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  f.yaw += dy * Math.min(1, dt * 8);
  f.g.rotation.y = f.yaw;
  setFx(f, t, tailUp, love);
  showBody(f, pose, t, rest);
}
// 말풍선에서 밥 주기·쓰다듬기 하는 동안 데리고 다니는 고양이는 그 자리에 앉아 나를 봄 (배회 고양이의 'pet'·먹기와 같은 몸짓)
function holdFollower(f, p, t) {
  const eating = t - (f.eatT ?? -9) < 2.6, pet = petting?.c === f;
  if ((!eating && !pet) || !f.cur) return false;
  const want = Math.atan2(p[0] - f.cur.x, p[1] - f.cur.z);
  let dy = want - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); f.yaw += dy * 0.15; f.g.rotation.y = f.yaw;
  const k = pet && petting.t0 != null ? t - petting.t0 : -1;
  f.g.visible = true; f.g.position.set(f.cur.x, heightAt(f.cur.x, f.cur.z) || 0, f.cur.z);
  setFx(f, t, false, false);
  showBody(f, eating ? 'eat' : k > PET.reach * 0.6 && k < PET.end + 0.2 ? 'pet' : 'sit', t);
  return true;
}
function syncWear(f, o) { const k = Object.keys(o || {}).sort().join(); if (f.wearKey !== k) { f.wearKey = k; f.b.wear = { ...o }; } }
// 한 줄 안에서 서로 겹치지 않게 살짝 밀어 냄 (마중 중인 고양이 빼고)
function spread(L, dt) {
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    if (!a.cur || !b.cur || a.mode === 'greet' || b.mode === 'greet') continue;
    const ex = b.cur.x - a.cur.x, ez = b.cur.z - a.cur.z, e = Math.hypot(ex, ez);
    if (e < 0.5) { const k = Math.min(0.5 - e, dt) / 2, ux = e > 1e-3 ? ex / e : 1, uz = e > 1e-3 ? ez / e : 0; a.cur.x -= ux * k; a.cur.z -= uz * k; b.cur.x += ux * k; b.cur.z += uz * k; }
  }
}
function followFrame(t, dt, p, sp) {
  const figs = plazaApi.view.figs, myId = plazaApi.myId();
  // 나
  const st = myCatState(), key = st ? JSON.stringify(st) : '';
  if (key !== sentKey) { sentKey = key; plazaApi.sendInfo(); } // 바뀔 때만 (하트·옷·고른 고양이)
  const ids = account.loggedIn && account.cats ? followList() : [];
  if (ids.join() !== myFollows.map((f) => f.id).join()) {
    const old = new Map(myFollows.map((f) => [f.id, f]));
    myFollows = ids.map((id) => {
      if (old.has(id)) { const f = old.get(id); old.delete(id); return f; }
      const f = makeFollower(id);
      // ♥4: 이번에 로그인해서 처음 나타나면 화면 안쪽에서 뛰어옴 (시작 자리는 stepFollower가, 내 캐릭터가 보일 때)
      if (heartOf(account.cats[id].pts) >= 4 && greetFor !== account.player?.id && does(id, 'greet')) f.mode = 'greet';
      return f;
    });
    for (const f of old.values()) dropFollower(f);
    if (myFollows.length) greetFor = account.player?.id;
  }
  if (myFollows.length) {
    const me = figs.get(myId);
    const moving = !!me && me.last && Math.hypot(me.disp[0] - me.last[0], me.disp[1] - me.last[1]) > 0.002;
    if (me?.disp) me.last = [me.disp[0], me.disp[1]];
    const vis = !!sp || !!me?.c.group.visible || (!!me && plazaApi.view.isFirstPerson()); // 1인칭(📷 후면 사진 포함)은 내 몸만 숨긴 것 → 고양이는 그대로 보임
    myFollows.forEach((f, i) => { // 줄지어: 맨 앞은 나를, 그 뒤는 앞 고양이를 따라감 (마중 중엔 모두 나에게)
      const c = account.cats[f.id];
      syncWear(f, wearOf(c.outfit));
      const lead = i && f.mode !== 'greet' && myFollows[i - 1].cur ? myFollows[i - 1].cur : { x: p[0], z: p[1] };
      if (!holdFollower(f, p, t)) stepFollower(f, { x: lead.x, z: lead.z, moving, fish: sp, vis, slot: i }, heartOf(c.pts), t, dt);
    });
    if (!sp) spread(myFollows, dt);
  }
  // 다른 사람들
  const seen = new Set();
  for (const [id, person] of plazaApi.people()) {
    const ct = person.ct, f = figs.get(id);
    if (!ct || !f?.disp || id === myId) continue;
    seen.add(id);
    let o = others.get(id);
    if (!o) others.set(id, (o = { cats: [], last: null }));
    const want = ct.list;
    if (o.cats.length !== want.length || want.some((w, i) => o.cats[i].id !== w.c)) { // 바뀐 것만 새로 (줄 순서가 바뀌어도 있던 고양이는 그 자리에서)
      const old = o.cats; o.cats = want.map((w) => { const i = old.findIndex((f) => f.id === w.c); return i < 0 ? makeFollower(w.c) : old.splice(i, 1)[0]; }); old.forEach(dropFollower);
    }
    const moving = o.last && Math.hypot(f.disp[0] - o.last[0], f.disp[1] - o.last[1]) > 0.002, vis = !!f.c.group.visible;
    o.last = [f.disp[0], f.disp[1]];
    o.cats.forEach((c, i) => {
      syncWear(c, want[i].o);
      const lead = i ? o.cats[i - 1].cur : { x: f.disp[0], z: f.disp[1] };
      stepFollower(c, { x: lead.x, z: lead.z, moving, fish: null, vis, slot: i }, want[i].h, t, dt);
    });
    if (vis) spread(o.cats, dt);
  }
  for (const [id, o] of others) if (!seen.has(id)) { o.cats.forEach(dropFollower); others.delete(id); }
}

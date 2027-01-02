// 📦 쉿, 낚시 금지 — 광장에 붙는 곳 + 한 판 진행 (docs/dev/stealth-fishing.md). 이야기 10편 · 자유 배송 · 물고기 10종 · 배달 · 신선도 · 자동차 · 한 마리 더 · 고양이 · 상자 씌우기
//  횟집 옆 빈 상자에서 E → 편 고르기 → 사장님 이야기(talk.js) → steal: 물가에서 꾹 눌러 감아 낚고 횟집으로 · give: 회를 가게 문 앞까지 · both: 낚아서 바로 가게로 → 상자를 벗고 내려놓으면 성공
//  · 걷기는 광장 WASD(ui/plazaKeys.js) 그대로라 남에게 내 자리는 보통처럼 보임. 경비는 내 화면에만, 상자 쓴 모습은 남에게도(boxes.js)
//  · 카메라는 plazaView.js setLock(등 뒤 고정)·lookBy(마우스). 마우스가 풀리면(Esc) 멈춤
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { MARKET } from '../../campusLayout.js';
import { audioBus, initAudio, playCarHorn, playMeow } from '../../audio.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { freeFig, keepFig } from '../../motion/figSay.js';
import { makeMover, myPose } from './moves.js';
import { hidePaddle, showPaddle } from '../fishing/world.js';
import { ISLE } from '../island/flag.js';
import { nearRoad } from '../island/roads.js';
import { HALF, NOSE } from '../island/traffic.js';
import { createCat, makeCatFig } from './cat.js';
import { makeCargo, makeShade, makeTackle, makeTails, makeWasabi, waterYaw } from './cargo.js';
import { seaHeight } from '../fishing/world.js';
import { blindNow, createGuard, hunting } from './guard.js';
import { makeSight } from './sightLight.js';
import { BOX, dispose, makeBox, makeFan, makeGoal, makeGuardFig, makeNoise } from './look.js';
import { ALERT, BOXED, CAR, CAT, COVER, EPISODES, FISH, FRESH, GREED, GUARD, ME, ORDERS, PAY, POST, REACH, REEL, SAY, SPOTS, START, START_YAW, STORY_COINS, TIERS, TOSS, WHEEL, payOf, rollRun, worthOf } from './rules.js';
import { beside, camBlocks } from './sight.js';
import { loadSays, loadSounds, loop, music, sayBusy, sayLine, sfx, silence, soundDebug, voice } from './sound.js';
import { shareBox } from './boxes.js';
import { PROP_YAW, makeEnter, makePeek } from './enter.js';
import { makeAway, makeDawn, makeGrab, makeLay, makeSpoil, STAND, layYaw } from './leave.js';
import { litBox, litFig, night, sunrise } from './night.js';
import { hideFar, showFar } from './farHide.js';
import { STEALTH } from './flag.js';
import { warmUp } from './warm.js';
import * as pool from './fishPool.js';
import { makeModel } from '../fishing/models.js';
import { begin, fishKinds, freeOpen, landed, open, prog, saw, sawAt, sync, won } from './progress.js';
import { makeWheel } from './wheel.js';
import { ACH } from '../../achievements.js';
import { floorAt, waterAt } from '../../field/floor.js';
import { air } from '../../field/sound.js';
import { FREE, MANY, RADIO, STORY, guardPic, hush, next, skip, talk, talking } from './talk.js';
import './stealth.css';

export const OPEN = STEALTH && ISLE && !IS_MOBILE; // 켜진 곳 = flag.js
const HOME = MARKET.door, EYE = { up: 1.45, box: 0.62 }, LOOKY = { up: 1.1, box: 0.72 };
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable), $ = (q) => ui.querySelector(q), { abs, hypot, atan2, sin, cos } = Math;

let wheel = null, runNo = 0; const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
let S = null, ui = null, prop = null, pin = null, near = false, picking = false, ep = 0, shift = false, hold = false, was = 0, moving = false; // S = 지금 판 · ep = 고른 편(0부터) · hold = 꾹 누르는 중(왼쪽 단추·E) · prop = 횟집 옆 빈 상자 · moving = 시작 자리로 옮기는 중
const V = () => plazaApi.view, fig = () => V()?.figs.get(plazaApi.myId?.()), v = new THREE.Vector3(), canvas = () => world.renderer.domElement;
const quiet = () => !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro, .isle-ride') && !document.querySelector('.howto-pop:not(.hidden)');
const free = () => !S && !picking && plazaApi.canWalk?.() && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && quiet() && !addons().some((a) => a.id !== 'stealth' && (a.takesOver?.() || a.seated?.()));

let dusk = false, snap = false; // dusk = 판은 끝났지만 밤은 그대로 ('다음 작전'·주문판을 고르는 동안) · snap = 카메라를 날리지 않고 바로 등 뒤로 (다시 하기)
let peek = null, lampAt = 0; // peek = 🎬 상자에 말 거는 장면 (작전 창이 떠 있는 동안도 카메라를 맡음)
let chatting = false, free1 = null, page = ''; // free1 = 지금 하는 자유 배송 주문 이름(이야기면 null) · page = 열린 창
const BEST = 'smash-stealth-best'; let best = {}; try { best = JSON.parse(localStorage.getItem(BEST) || '{}') || {}; } catch { best = {}; } // 편마다 가장 비싸게 가져간 값어치
const save = (k, v2) => { try { localStorage.setItem(k, JSON.stringify(v2)); } catch { /* 저장 못 해도 계속 */ } };
const E = () => ORDERS[free1] || EPISODES[ep], job = () => free1 || `s${ep + 1}`, pick1 = (i) => { free1 = ORDERS[i] ? i : null; if (!free1) ep = i; }, head = () => (free1 ? `자유 배송 · ${E().name}` : `작전 ${ep + 1} · ${E().name}`), rate = (f) => (f >= FRESH.star3 ? 3 : f >= FRESH.star2 ? 2 : 1), stopNow = () => E().stops?.[S?.leg || 0] || E(), most = () => (E().sunja ? 1 : GREED.max), carrying = () => !!S && (E().job === 'give' ? S.step === 0 : S.fish.length > 0);

/* 🎡 다음 물고기의 등급이 드러났나 (룰렛이 멈춘 뒤). 그 전에는 그림자·값·감는 빠르기로도 안 새게 bigNow()만 씀 */
const known = () => S.fish.length < S.shown || (!E().sunja && S.peek.includes(S.fish.length)), bigNow = () => (S && (E().sunja || known()) ? S.big : 0), place1 = () => (E().job === 'both' ? E().place : '횟집');
/* 든 물고기가 바뀌면 짐과 상자 꼬리를 새로 */
function load() { const L = S.bag.slice(0, S.fish.length); grip(false); S.cargo.userData.fill?.(L); S.tails.fill(E().job === 'give' ? [] : L); }

/* ───── 시작 · 끝 ───── */
function choose(kind) { if (!free()) return; initAudio(); loadSounds(); makeUi(); picking = true; ui.hidden = false; ui.classList.add('pick'); prog(); const k = kind === 'orders' && freeOpen() ? 'orders' : 'list'; win(k); sync().then(() => { if (picking && page === k && !talking()) win(k); }); } // 편·주문 고르기
function brief(i) { if (!ORDERS[i] && !open(i)) return; pick1(i); win(''); document.body.classList.add('stealth-on'); const F = FREE[E().job === 'give' ? 'give' : 'steal']; talk(ui, head(), free1 ? [F[(Math.random() * F.length) | 0]] : STORY[i][0], () => start(i)); prepare(i); } // 사장님이 맡기는 말 → 시작
function knockBox() { if (!free() || !prop) return; choose(); if (!picking) return; win(''); document.body.classList.add('stealth-on'); peek = makePeek(prop, fig()?.disp || START, hushText, () => { document.body.classList.remove('stealth-on'); if (picking) win('list'); }); } // 상자에 E: 인트로 → 작전 창
function hushText(t) { const q = $('.st-hush'); q.classList.toggle('on', !!t || (!!peek && !peek.over)); q.querySelector('p').textContent = t; q.querySelector('b').hidden = !t; }
function unpeek() { const q = peek; peek = null; q?.free(); ui?.querySelector('.st-hush').classList.remove('on'); }
/* 🕵️ 작전 밖에서 나누는 말 (lure.js 경비원) */
export const inGame = () => !!S;
export function chat(title, lines) { if (!free()) return; initAudio(); makeUi(); picking = chatting = true; ui.hidden = false; ui.classList.add('pick'); win(''); document.body.classList.add('stealth-on'); talk(ui, title, lines, unpick); }
function unpick(go) { if (!picking) return; if (!go) { dayBreak(); dropKit(); } picking = chatting = false; unpeek(); hush(); if (!S) document.body.classList.remove('stealth-on'); ui.hidden = true; ui.classList.remove('pick'); win(''); tune(); }
function dayBreak() { if (dusk) { dusk = false; sunrise(2); } } // 밤인 채로 고르다가 그만둠 → 동이 틈
const OLD_FAN = new URLSearchParams(location.search).get('sight') === 'old'; // 예전 단색 빛 (렉 비교용)
/* 경비 한 명 = 머릿속 + 모습 + 바닥 빛 + 말풍선 */
function recruit(post) {
  const root = V().root, L = E();
  const man = makeGuardFig(), m = { man, fan: OLD_FAN ? makeFan() : makeSight('best', man.torch), bub: makeBubble() }; litFig(m.man.group); m.man.group.add(m.bub); root.add(m.man.group, m.fan.mesh);
  m.guard = createGuard({ nav: PLAZA.nav, post, lv: L, say: (t) => { speak(m, t); cry(m, t); }, onState: (st) => onState(m, st) }); return m;
}
/* 🪜 물고기를 다 낚으면 횟집 앞 계단 위에 한 명 더 (E().stair). 다시 하면 없앰 */
function guardStairs() { const p = E().stair; if (!p || S.men.some((m) => m.late)) return false; const m = S.spare || recruit(p); S.spare = null; m.late = true; m.man.group.visible = m.fan.mesh.visible = true; m.guard.reset(HOME); S.men.push(m); return true; }
function sendHome() { S.men = S.men.filter((m) => { if (!m.late) return true; dropPet(m); if (m.hat) m.hat.visible = false; m.bub.visible = m.man.group.visible = m.fan.mesh.visible = false; S.spare = m; return false; }); } // 지우지 않고 넣어 둠 (새로 만들면 0.03초 멈칫)
/* 경비를 처음 그릴 때 툭 끊기지 않게: 시작 연출 동안 화면 밖이어도 몇 장면 그려 그래픽카드에 올려 둠 */
function warmMen() {
  const list = []; for (const m of [...S.men, S.spare]) m?.man.group.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; list.push(o); } });
  let n = 0; const s = S, end = () => { s.warming = false; for (const o of list) o.frustumCulled = true; if (s.spare) s.spare.man.group.visible = s.spare.fan.mesh.visible = false; }, go = () => { if (S !== s || ++n > 4) end(); else requestAnimationFrame(go); }; S.warming = true; if (S.spare) S.spare.man.group.position.y = -40; requestAnimationFrame(go);
}
/* ⚡ 놀이에 쓸 것을 이야기를 읽는 동안 미리 만들어 둠(kit): 이야기가 끝나고 밤이 되는 순간 멈칫하지 않게. 못 만든 채 건너뛰면 start()가 만듦 */
let kit = null;
function build() {
  const L = E(), gold = prog().gold, root = V().root;
  const cats = (L.cats || []).map((at, i) => { const q = { brain: createCat({ nav: PLAZA.nav, at }), fig: makeCatFig(i), bub: makeBubble() }; q.bub.position.y = 0.95; root.add(q.fig.group, q.bub); return q; });
  return { box: litBox(makeBox(gold)), up: makeBox(gold), gold, goal: makeGoal(), pond: makeGoal(), tails: makeTails(BOX.w, BOX.d), shade: makeShade(), noise: makeNoise(), men: L.posts.map(recruit), cats, cargo: makeCargo(L.job === 'give' ? 'dish' : 'fish') };
}
const kitShow = (k, on) => { for (const m of k.men) m.man.group.visible = m.fan.mesh.visible = on; for (const q of k.cats) { q.fig.group.visible = on; q.bub.visible = false; } };
function prepare(i) {
  dropKit(); const want = talking(); setTimeout(() => { // 첫 컷신 그림이 뜬 다음에
    if (S || kit || !want || !talking() || !picking || chatting || !V()) return; const k = kit = { ...build(), key: String(i) }; kitShow(k, false);
    warmUp([k.box, k.up, k.goal.group, k.pond.group, k.tails.group, k.shade.group, k.noise.mesh, k.cargo, ...(E().job === 'give' ? [] : [pool.sample()]), ...k.men.flatMap((m) => [m.man.group, m.fan.mesh]), ...k.cats.map((q) => q.fig.group)], V().root, () => kit === k).catch((e) => console.warn('[쉿, 낚시 금지] 미리 준비', e));
  }, 250);
}
function dropKit() { const k = kit; kit = null; if (!k) return; for (const m of k.men) m.man.free(); for (const q of k.cats) { q.fig.group.removeFromParent(); dispose(q.bub); } for (const g of [k.box, k.up, k.goal.group, k.pond.group, k.noise.mesh, k.shade.group, k.cargo, ...k.men.flatMap((m) => [m.man.group, m.fan.mesh])]) { g.removeFromParent(); dispose(g); } }
function start(i = free1 || ep, n = 0) {
  unpick(true); if (!free()) { const B = document.body.classList; if (n < 20 && !S) { B.add('stealth-on'); requestAnimationFrame(() => start(i, n + 1)); } else if (!S) { B.remove('stealth-on'); dayBreak(); dropKit(); } return; } // 상자 인트로 카메라가 풀리는 한두 장면을 기다림
  initAudio(); loadSounds(); makeUi(); pick1(i); const L = E(), root = V().root;
  const f0 = fig(), c = f0?.c; if (!c) { dayBreak(); dropKit(); return; } keepFig(f0); if (kit && (kit.key !== String(i) || kit.gold !== prog().gold)) dropKit(); const k0 = kit || build(), { box, up, gold, goal, pond, tails, shade, noise, men, cats, cargo } = k0; kit = null; kitShow(k0, true);
  let host = null; if (L.host) { const man = makeGuardFig(); litFig(man.group); const [x, z] = POST.at, s = sin(POST.yaw), k = cos(POST.yaw); root.add(man.group); host = { man, g: { x: x - s * 1.15 + k * 1.05, z: z - k * 1.15 - s * 1.05, yaw: POST.yaw, st: 'patrol', speed: 0, t: 9 } }; } // 🏠 초소(piles.js) 앞에서 기다리는 경비 아저씨
  S = { c, f: f0, mv: makeMover(c), up, gold, bag: rollRun(L.sunja), ticket: null, cargo, shade, fish: [], tackle: c && makeTackle(c, root), box, men, cats, host, save: null, goal, pond, tails, shown: 0, peek: [], noise, hid: [], drop: 0, boxYaw: 0, stillT: 9, at: null, paused: false, over: '', step: 0, time: 0, seen: 0, target: SPOTS[0], lockAt: 0, locked: false };
  box.add(tails.group);
  root.add(goal.group, pond.group, noise.mesh, shade.group); unpeek(); document.body.classList.add('stealth-on'); ui.hidden = false; again(); if (L.stair && !S.spare && !S.men.some((m) => m.late)) S.spare = recruit(L.stair); warmMen(); ticket(); goIn();
}
/* 🎬 밤이 되고 상자를 뒤집어쓰며 놀이로 (enter.js). 그동안 경비·시간은 멈춤 */
function goIn() {
  const s = S; ui.classList.add('enter');
  const lit = !dusk; dusk = false;
  S.enter = makeEnter({
    lit,
    dark: (sec) => night(true, sec, () => { const n = performance.now(); if (n - lampAt > 110) { lampAt = n; sfx('lamp'); } }), wear: (on, now) => { if (S === s && !S.on) wear(on, now); },
    slit: slitTo,
    done: () => { ui?.classList.remove('enter'); if (S === s) { S.enter = null; help(12); draw(true); } },
  });
}
function slitTo(k) { const sl = $('.st-slit'); sl.style.display = k < 0 ? '' : 'block'; sl.style.transform = k > 0 ? `scale(${(1 + k * k * 2.2).toFixed(3)})` : ''; sl.style.opacity = k > 0.6 ? ((1 - k) / 0.4).toFixed(2) : ''; } // 상자 구멍: 0 안에서 봄 ~ 1 다 빠져나옴 · -1 없음
function veilTo(k) { const q = $('.st-veil'); q.style.display = k > 0 ? 'block' : ''; q.style.opacity = k.toFixed(3); }
/* 손전등 빛: k 퍼진 만큼 0~1 · at = 손전등 자리(광장 [x, y, z]) · a = 진하기 */
function lightTo(k, at, a = 1) {
  const q = $('.st-light'); q.style.display = k > 0 && a > 0 ? 'block' : ''; if (!(k > 0 && a > 0)) return; q.style.opacity = a.toFixed(3); v.set(...at); V().root.localToWorld(v).project(world.camera); const x = v.z < 1 ? Math.max(0, Math.min(100, (v.x * 0.5 + 0.5) * 100)) : 50, y = v.z < 1 ? Math.max(0, Math.min(100, (0.5 - v.y * 0.5) * 100)) : 40, r = k * 130;
  q.style.background = `radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%, #fff4d6 ${(r * 0.3).toFixed(1)}%, #ffe6a8 ${r.toFixed(1)}%, #ffd98c00 ${(r * 1.7 + 4).toFixed(1)}%)`;
}
/* 🎬 그만하기 (leave.js): 성공 = 그 자리에서 동이 틈 · 그 밖 = 횟집 앞에서 상자를 벗고 밤이 걷힘 */
function leave() {
  const s = S; if (!s || s.leave) return; const won1 = s.over === 'win', root = V().root, hide = () => { s.gone = true; s.goal.group.visible = s.shade.group.visible = s.noise.mesh.visible = false; s.cargo.removeFromParent(); }, done = (sky) => () => { if (S === s) stop(sky); };
  s.enter?.skip(); win(''); hush(); callEnd(); s.paused = false; if (!won1) s.over = 'quit'; getUp(); unleap(); untoss(); hold = false; lightTo(0); ui.classList.add('ending');
  if (won1) { hide(); s.leave = makeDawn([...s.at], s.cine, { sun: sunrise, face: (y) => { V().cam.yaw = y; const f = fig(); if (f) f.yaw = y; }, done: done('sun') }); return; }
  s.leave = makeAway({ box: s.box, root, veil: veilTo, slit: slitTo, sky: (sec) => night(false, sec), done: done(), off: () => wear(false, true), move: () => { hide(); s.cine = null; lightTo(0); moving = true; plazaApi.jump(STAND); moving = false; if (S !== s) return; V().cam.yaw = START_YAW; s.noBox = 0; wear(true, true); } });
}
/* 서버에 시작을 알리고, 차례로 걸릴 물고기를 받음 (못 받으면 이 브라우저에서 정한 것) */
function ticket() { const s = S; if (!s) return; const t = s.ticket = begin(job(), !!E().sunja).then((run) => { if (run?.length && !s.fish.length && s.ticket === t) { s.bag = run; s.peek = sawAt(); } }); s.peek = sawAt(); }
function again() { if (S.cine) { S.cine = null; snap = true; lightTo(0); } ui.classList.remove('ending'); // 처음 자리에서 (다시 하기도). 저장한 곳(S.save: 9편 순자를 잡은 순간 · 10편 짐더미)이 있으면 거기서
  if (S.over === 'win') S.save = null; if (S.over === 'win' || (S.over && E().job !== 'give' && !S.save)) { S.bag = rollRun(E().sunja); ticket(); } S.shown = 0; S.peek = sawAt(); runNo++; const back = S.save, root = V().root; hold = false; getUp(); focus(false); S.tackle?.show(false); wear(false, true); S.laid = false; S.cargo.removeFromParent(); S.cargo.rotation.set(0, 0, 0); S.up.removeFromParent(); Object.assign(S, { throwT: -9, catchT: -9, endT: -9, tip: null }); moving = true; plazaApi.jump(back?.at || START); moving = false; if (!S) return;
  Object.assign(S, { paused: false, over: '', step: 0, time: 0, seen: 0, leg: 0, target: E().job === 'give' ? (E().stops?.[0] || E()).to : SPOTS[E().spots[(Math.random() * E().spots.length) | 0]], at: null, stillT: 9, left: E().cover || 0, noBox: 0, mark: null, prey: null, wasabi: E().wasabi || 0, fresh: 100, reel: 0, safeT: 0, hornT: 0, hits: 0, here: false, atSpot: false, fish: [], big: E().sunja ? 2 : 0 }); S.spot = E().job !== 'give' ? S.target : null; if (S.spot) S.spotYaw = waterYaw(S.spot); S.goal.at(S.target); S.goal.group.visible = true; if (S.goal.group.parent !== root) root.add(S.goal.group); if (S.spot) S.pond.at(S.spot); if (S.pond.group.parent !== root) root.add(S.pond.group); S.pond.group.visible = false;
  const f = fig(); if (f) f.yaw = START_YAW; V().setLock(null); V().setLock({ dist: 3.5, pitch: 0.24, minPitch: 0.02, maxPitch: 0.62, side: 0.42, eyeY: EYE.up, lookY: LOOKY.up, obs: camBlocks() }); V().cam.yaw = START_YAW;
  if (back) { Object.assign(S, { leg: back.leg, step: back.step, fish: [...back.fish], fresh: Math.max(60, back.fresh), time: back.time, hits: 0, target: back.target }); S.goal.at(S.target); } load();
  callEnd(); loadSays(Object.values(RADIO).flat()); S.calls = { n: {}, old: S.calls?.old || {}, next: null, on: null, free: 0, still: 0 };
  untoss(); sendHome(); S.alert = 0; for (const m of S.men) { dropPet(m); m.guard.reset(S.spot || S.target); m.bub.visible = false; if (m.hat) m.hat.visible = false; } for (const q of S.cats) { q.brain.reset(); q.bub.visible = false; } win(''); help(12); grabMouse(); if (back && E().sunja) { S.at = [...back.at]; for (const m of S.men) { m.guard.away(back.at); m.guard.alarm(back.at, SAY.sunja); } } if (back?.step) guardStairs(); draw(true);
}
function stop(sky = '') { // 광장으로 (벌 없음). sky = 'night' 밤인 채로(바로 다음 작전) · 'sun' 이미 동이 트는 중
  if (!S) return; S.leave = S.cine = null; lightTo(0); veilTo(0); slitTo(-1); S.enter?.skip(); shift = hold = false; unleap(); untoss(); for (const m of S.men) dropPet(m); const s = S; getUp(); wear(false, true); hush(); callEnd(); silence(); grip(false); s.tackle?.free(); s.cargo.userData.fill?.([]); s.tails.fill([]); pool.clear(); s.mv.free(); freeFig(s.f); for (const q of s.cats) { q.fig.group.removeFromParent(); dispose(q.bub); } s.cargo.removeFromParent(); dispose(s.cargo); const f = fig(); if (f) showPaddle(f.c); S = null; const T = PLAZA.isle?.cars; if (T) T.rush = 1; showFar(); const all = s.spare ? [...s.men, s.spare] : s.men; for (const m of all) m.man.free(); if (s.host) { s.host.man.free(); dispose(s.host.man.group); } for (const g of [s.box, s.up, s.goal.group, s.pond.group, s.noise.mesh, s.shade.group, ...all.flatMap((m) => [m.man.group, m.fan.mesh])]) dispose(g);
  ui.classList.remove('enter', 'ending'); if (sky === 'night') dusk = true; else if (sky !== 'sun') night(false); V()?.setLock(null); document.body.classList.remove('stealth-on'); ui.hidden = true; win(''); if (document.pointerLockElement === canvas()) document.exitPointerLock();
}
/* 두 손에 짐 들기 (낚싯대를 들거나 상자를 쓰거나 넘어지면 안 듦) */
function grip(on) {
  const { c, cargo } = S || {}; if (!c || S.laid || on === (cargo.parent != null)) return; if (on) { const u = cargo.userData, side = u.fill && !u.crate, w = u.crate ? 0.39 : 0.19; cargo.position.set(side ? 0.42 : 0, side ? 0.43 : u.crate ? 0.66 : 0.7, side ? -0.04 : -0.38 + (u.crate ? 0 : 0.04)); (c.chest || c.body).add(cargo); if (!side) c.hands.holdIn(cargo, -w, -0.03, 0); if (side) c.hands.gripPaddleIn(cargo, 0, 0.34, 0); else c.hands.gripPaddleIn(cargo, w, -0.03, 0); return; }
  cargo.removeFromParent(); if (c.hands.holding === cargo) c.hands.release(); if (c.hands.paddleHeld === cargo) c.hands.releasePaddle();
}
/* 물가에서 낚기·내려놓기 */
function act() { if (!S || S.paused || S.over || S.down ) return; if (S.mark) { throwBox(S.mark); return; } if (S.on || !S.here) return; if (E().job !== 'give' && S.step === 0) return; if (E().stops?.[S.leg + 1]) { nextStop(); return; } finish('win'); }
/* 다음 집으로. mid = 지나가기만 하는 곳: 여기서부터 다시 할 수 있게 저장 */
function nextStop() { const q = stopNow(); S.leg++; S.target = stopNow().to; S.here = false; S.goal.at(S.target); if (q.mid) keep(); S.tip = [q.mid ? '잡혀도 여기서부터 다시 해요' : `${q.place} 배달 완료! 다음은 ${stopNow().place}`, S.time + 4]; sfx('goal'); help(5); draw(true); }
function keep() { S.save = { at: [...S.at], leg: S.leg, step: S.step, fish: [...S.fish], fresh: S.fresh, time: S.time, target: S.target }; }
/* 📦 등 뒤에서 상자 씌우기: COVER.sec초 동안 그 경비는 허우적대고, 나는 상자가 없음. 다른 경비가 보면 바로 '!' */
function throwBox(m) {
  hold = false; if (S.on) wear(false, true); S.left--; S.noBox = COVER.sec; S.mark = null; const me = { x: S.at[0], z: S.at[1], box: false };
  if (!m.hat) { m.hat = makeBox(); m.hat.scale.setScalar(0.92); m.man.hat.add(m.hat); } m.hatAt = S.time; S.throwT = S.time; m.hat.visible = true; m.guard.cover(); sfx('box'); call('cover', 1.5); help(6);
  for (const o of S.men) if (o !== m && o.guard.sees(me)) o.guard.alarm(S.at); draw(true);
}
function catFrame(nowS, dt, who) { // 고양이: 울면 가까운 경비가 보러 옴
  for (const q of S.cats) {
    const c = q.brain.c, ev = who && q.brain.update(dt, who); q.fig.pose(c, nowS, S.men.some((m) => m.guard.g.st === 'chase' && hypot(m.guard.g.x - c.x, m.guard.g.z - c.z) < 7)); q.bub.position.set(c.x, PLAZA.heightAt(c.x, c.z) + 0.95, c.z); if (q.bub.visible && nowS > q.bub.userData.end) q.bub.visible = false; if (!ev) continue;
    if (ev === 'smell') { speak(q, '킁킁'); playMeow('hi'); } else if (ev === 'bored') speak(q, '흥'); else { speak(q, SAY.meow[(Math.random() * SAY.meow.length) | 0]); playMeow('happy'); S.noise.ping([c.x, c.z], CAT.loud); call('cat', 1); for (const m of S.men) if (hypot(m.guard.g.x - c.x, m.guard.g.z - c.z) < CAT.loud) m.guard.hear([c.x, c.z], SAY.cat); }
  }
}
/* 감는 동안: 화면을 못 돌리고 물만 크게 보임 (사용자 1/2: 경비가 오는지 알 수 없게). 손을 놓으면 바로 둘러볼 수 있음 */
function focus(on, dt = 0) { if (!S || !V()) return; const cam = V().cam; if (on) { if (!S.zoom) S.zoom = [cam.dist]; const y = S.spotYaw + 0.16, d = atan2(sin(y - cam.yaw), cos(y - cam.yaw)), k = 1 - Math.exp(-dt * 7); cam.yaw += d * k; cam.pitch += (0.55 - cam.pitch) * k; if (!cam.fp) cam.dist += (2.3 - cam.dist) * k; } else if (S.zoom) { if (!cam.fp) cam.dist = S.zoom[0]; S.zoom = null; } ui?.classList.toggle('reel', !!on); }
function reelFrame(nowS, dt, me) {
  const t = S.tackle; if (!t) return; S.atSpot = !!S.spot && !S.down && hypot(me[0] - S.spot[0], me[1] - S.spot[1]) < REACH && S.fish.length < most(); const at = S.atSpot && !S.on && !S.paused && !S.over;
  if (S.spot) S.shade.tick(nowS, dt, S.atSpot && !S.over, bigNow(), S.spot, S.spotYaw, hold && at); focus(at && hold, dt); spin(at && !S.down);
  if (!at || (S.step && !hold && !S.reel)) { t.show(false); if (S.reel && (!S.atSpot || (S.on && !S.paused && !S.over))) S.reel = Math.max(0, S.reel - dt * (S.atSpot ? REEL.box : REEL.slip)); return; } // 상자 안에서도 천천히 풀림 (1/2 사용자)
  grip(false); t.show(true, me); const pull = hold; S.reel = Math.max(0, Math.min(1, S.reel + (pull ? dt / (REEL.sec * (bigNow() && S.reel >= WHEEL.stop ? (GREED.bigSec - WHEEL.stop) / (1 - WHEEL.stop) : 1)) : -dt * REEL.slip))); S.c.group.rotation.y = t.yaw; t.tick(nowS, S.reel, pull ? 1 : 0, me); // 몸은 물을 보고, 고개(화면)만 돎
  if (!known() && S.reel >= WHEEL.stop) { S.shown = S.fish.length + 1; if (!E().sunja) { saw(S.fish.length); S.peek = sawAt(); } sfx('grade', S.big > 0); draw(true); }
  if (S.reel >= 1) caught1(t, me);
}
/* 🎡 룰렛: 물가에 상자를 벗고 서 있는 동안 (wheel.js) */
function spin(on) { if (wheel.tick({ on: on && S.fish.length < most(), sunja: !!E().sunja, n: S.fish.length, big: S.big, reel: S.reel, known: known(), pull: hold, id: runNo }) && hold) sfx('tick'); }

/* 🐟 Q: 쫓아오는 경비에게 물고기(마지막에 낚은 것) 또는 와사비 던지기 */
const ammo = () => (E().wasabi ? S.wasabi : S.fish.length);
function toss() {
  const m = S?.prey; if (!m || S.air || S.paused || S.over || S.down || S.on || !ammo()) return; hold = false; const fish = !E().wasabi, n = S.fish.length - 1, k = fish ? S.bag[n] : '', q = fish ? makeModel(k) : makeWasabi(); q.scale.setScalar(fish ? 0.6 : 1.2); V().root.add(q);
  S.air = { q, k, m, t: 0, from: [S.at[0], PLAZA.heightAt(...S.at) + 0.9, S.at[1]] }; S.throwT = S.time; sfx('toss');
  if (!fish) S.wasabi--; else { S.fish.pop(); S.reel = 0; S.big = FISH[S.bag[n]]?.big || 0; load(); if (S.step && n < (E().need || 1)) { S.step = 0; S.target = S.spot; S.here = false; S.goal.at(S.target); S.tip = ['물고기를 던졌어요. 물가에서 다시 낚아야 해요', S.time + 4]; } else S.tip = [`물고기를 던졌어요. ${n}마리 남았어요`, S.time + 3]; }
  help(4); draw(true);
}
function untoss() { if (!S?.air) return; S.air.q.removeFromParent(); dispose(S.air.q); S.air = null; }
function dropPet(m) { if (!m.pet) return; m.pet.removeFromParent(); dispose(m.pet); m.pet = null; }
function tossFrame(nowS, dt) {
  const a = S.air; if (a) { const g = a.m.guard.g, k = Math.min(1, (a.t += dt) / TOSS.fly), s = sin(g.yaw), c = cos(g.yaw), to = a.k ? [g.x - s * 0.9, 0.15, g.z - c * 0.9] : [g.x - s * 0.15, 1.15, g.z - c * 0.15]; to[1] += PLAZA.heightAt(to[0], to[2]); a.q.position.set(...a.from.map((v0, i) => v0 + (to[i] - v0) * k)); a.q.position.y += sin(k * Math.PI) * 0.9; a.q.rotation.set(k * 5, k * 3, 0);
    if (k >= 1) { const { m, k: kind, q } = a; S.air = null; if (kind) { m.guard.toss([to[0], to[2]]); dropPet(m); m.pet = q; m.petAt = to; sfx('splash'); } else { m.guard.toss(null); q.removeFromParent(); dispose(q); sfx('sting'); } } }
  for (const m of S.men) { const g = m.guard.g, p = m.pet; if (!p) continue; // 바닥에서 파닥 → 경비가 두 손에 안음 → 놓아줌
    if (g.carry) { if (p.parent !== m.man.chest) { m.man.chest.add(p); p.position.set(0, 0.8, -0.42); p.scale.setScalar(0.5); } p.rotation.set(0, sin(nowS * 9) * 0.25, 0); m.held = true; } else if (m.held || g.st !== 'fetch') { m.held = false; dropPet(m); if (g.st === 'fetch') S.noise.ping([g.x, g.z], 2); continue; } else { p.position.set(m.petAt[0], m.petAt[1] + abs(sin(nowS * 11)) * 0.14, m.petAt[2]); p.rotation.set(0, nowS * 2, sin(nowS * 14) * 0.5); }
    p.userData.anim?.(nowS * 2); }
}
/* 낚은 물고기가 물에서 튀어 올라 내 양동이로 */
function leap(k, me) { unleap(); const m = pool.take(k), y = S.spotYaw, from = [me[0] - sin(y) * 2.9, me[1] - cos(y) * 2.9]; V().root.add(m); S.leap = { m, t: 0, from, to: [me[0] - sin(y) * 0.45, me[1] - cos(y) * 0.45], y0: seaHeight(from[0], from[1], S.time), y1: PLAZA.heightAt(me[0], me[1]) + 0.55, yaw: y }; }
function unleap() { if (!S?.leap) return; pool.give(S.leap.m); S.leap = null; }
function leapFrame(dt) {
  const q = S.leap; if (!q) return; q.t += dt / 1.15; const k = Math.min(1, q.t), e = k * k * (3 - 2 * k); if (q.t >= 1) { unleap(); return; }
  q.m.position.set(q.from[0] + (q.to[0] - q.from[0]) * e, q.y0 + (q.y1 - q.y0) * e + sin(k * Math.PI) * 1.25, q.from[1] + (q.to[1] - q.from[1]) * e); q.m.rotation.set(0, q.yaw + 0.35 + sin(k * 9) * 0.25, 1.0 - k * 2.3); q.m.scale.setScalar(Math.min(1, k * 7) * (k > 0.82 ? 1 - (k - 0.82) * 4.4 : 1) * 0.85); q.m.userData.anim?.(q.t * 3);
}

function caught1(t, me) { // 한 마리 낚음 → 떠날지, 한 마리 더 낚을지
  hold = false; focus(false); t.show(false); S.reel = 0; S.catchT = S.time; S.fish.push(S.big); if (!E().sunja) { landed(S.fish.length); S.peek = sawAt(); } const got = S.big, n = S.fish.length, r = GREED.splash[n]; S.big = n < most() ? FISH[S.bag[n]]?.big || 0 : 0; const k = S.bag[n - 1]; if (!E().sunja) S.tip = [`${prog().fish[k] ? '이번에 낚은 것' : '처음 만난 물고기'}: ${FISH[k].name}${prog().fish[k] ? '' : `. ${place1()}까지 가져가면 도감에 남아요`}`, S.time + (prog().fish[k] ? 3 : 4.5)]; load(); leap(k, me);
  if (!S.step && n >= (E().need || 1)) { S.step = 1; S.target = E().job === 'both' ? E().to : HOME; S.here = false; S.goal.at(S.target); } sfx(r ? 'splash' : 'catch', got > 0); call(E().sunja ? 'sunja' : n > (E().need || 1) ? 'greed' : S.step ? E().job === 'both' ? 'go' : 'caught' : '', E().sunja ? 2.5 : 1.2); if (r) { S.noise.ping(me, r); for (const m of S.men) if (hypot(m.guard.g.x - me[0], m.guard.g.z - me[1]) < r) m.guard.hear(me, SAY.splash); } if (E().sunja) { keep(); S.tip = ['순자를 데려왔어요. 모두가 쫓아와요! 계단에도 경비가 있어요', S.time + 5]; for (const m of S.men) m.guard.alarm(me, SAY.sunja); } if (S.step && guardStairs() && !E().sunja) S.tip = ['횟집 앞 계단에 경비가 섰대요. 멀리 동쪽 계단은 비어 있어요', S.time + 5]; help(6); draw(true);
}

/* ───── 자동차 (광장 섬을 도는 차, 내 화면에서만. noBrake라 내 앞에서 안 멈춤) ───── */
function carFrame(me, dt) {
  const T = PLAZA.isle?.cars; if (!T) return; T.rush = E().rush; S.safeT = Math.max(0, S.safeT - dt); S.hornT = Math.max(0, S.hornT - dt); if (S.down || T.duo) return; const n = nearRoad(me[0], me[1], 'town'), road = n && n.d < 2.6;
  for (const c of T.list) {
    const fx = c.dx ?? -sin(c.yaw), fz = c.dz ?? -cos(c.yaw), x = me[0] - c.x, z = me[1] - c.z, a = x * fx + z * fz, b = x * fz - z * fx;
    if (road && !S.hornT && a > 2 && a < CAR.horn && Math.abs(b) < 1.6 && c.v > 1) { S.hornT = 2.5; playCarHorn(1 - a / CAR.horn / 2); }
    if (!S.safeT && c.v > 1 && Math.abs(a) < NOSE + 0.3 && Math.abs(b) < HALF + 0.28) { knock(me, [fx, fz], b >= 0 ? 1 : -1); return; }
  }
}
function knock(me, [fx, fz], side) {
  const was2 = [me[0], me[1]], nav = PLAZA.nav; let to = was2; // 찻길 밖으로 튕겨 나감 (막힌 곳이면 다른 쪽)
  for (const [s, k] of [[side, 1], [-side, 1], [side, 1.5], [-side, 1.5], [side, 0.5]]) { const p = [me[0] + fz * s * CAR.throw * k + fx * 1.3, me[1] - fx * s * CAR.throw * k + fz * 1.3]; if (!nav.solid(...p)) { to = p; break; } }
  wear(false, true); hold = false; focus(false); S.tackle?.show(false); grip(false); const cam = V().cam, y = cam.yaw, q = cam.pitch; moving = true; plazaApi.jump(to); moving = false; if (!S) return; cam.yaw = y; cam.pitch = cam.shownPitch = q;
  S.down = { t: 0, from: was2, to }; S.at = null; S.hits++; if (carrying()) S.fresh = Math.max(0, S.fresh - FRESH.car); sfx('car'); call('car', 1.8); ui.classList.remove('hit'); void ui.offsetWidth; ui.classList.add('hit'); draw(true);
  const near2 = S.men.map((m) => [hypot(m.guard.g.x - to[0], m.guard.g.z - to[1]), m]).sort((p, r) => p[0] - r[0])[0]; if (near2?.[0] < CAR.loud) near2[1].guard.hear(to, SAY.crash);
}
function downFrame(f, dt) { // 날아가서 눕고 → 일어남
  const d = S.down; if (!d) return; d.t += dt; const g = f.c.group, k = Math.min(1, d.t / 0.55), up = Math.max(0, Math.min(1, (d.t - CAR.down + 0.4) / 0.4)), lie = Math.min(1, d.t / 0.4) * (1 - up);
  g.position.x = d.from[0] + (d.to[0] - d.from[0]) * k; g.position.z = d.from[1] + (d.to[1] - d.from[1]) * k; g.position.y += sin(k * Math.PI) * 1.1 + lie * 0.16; g.rotation.x = -lie * 1.45 - (k < 1 ? sin(k * Math.PI) * 0.8 : 0); if (d.t >= CAR.down) { getUp(); S.safeT = CAR.safe; draw(true); }
}
function getUp() { if (!S) return; S.down = null; if (S.c) S.c.group.rotation.x = 0; }

/* 짐을 발 앞에 내려놓음 */
function layDown() { const f = fig(); grip(false); if (!f) return; const y = f.yaw ?? 0, x = S.at[0] - sin(y) * 0.55, z = S.at[1] - cos(y) * 0.55; S.laid = true; V().root.add(S.cargo); S.cargo.position.set(x, PLAZA.heightAt(x, z) + (E().job === 'give' ? 0.1 : S.cargo.userData.crate ? 0.12 : 0.17), z); S.cargo.rotation.set(0, y, 0); }
/* 🦴 내 몸동작 (moves.js) */
function bodyFrame(f, nowS, dt) {
  if (S.cargo.userData.tick && S.cargo.parent && !S.laid) { S.cargo.parent.getWorldQuaternion(q1).invert(); S.cargo.userData.tick(nowS, f.phase || 0, S.moving && !S.over, q1.multiply(S.c.group.getWorldQuaternion(q2))); } // 짐은 늘 똑바로
  const mark = !!S.mark && !S.on && !S.tackle?.on, n = V().root; if (mark && !S.up.parent) { S.c.group.add(S.up); S.up.scale.setScalar(0.72); } else if (!mark && S.up.parent) S.up.removeFromParent(); if (mark) S.up.position.set(0, 0.52 + abs(sin(nowS * 3)) * 0.02, -0.62); if (!n) return;
  S.mv.to(myPose({ go: S.moving && !S.over, run: S.run, ph: f.phase || 0, reel: S.tackle?.on && hold ? 1 : 0, big: bigNow(), crate: !!S.cargo.userData.crate && S.cargo.parent != null && !S.laid, mark, tired: S.fish.length, end: S.leave ? S.leave.pose : S.over, fly: S.down && S.down.t < 0.7, since: { throw: S.time - S.throwT, catch: S.time - S.catchT, end: (performance.now() - S.endT) / 1000 } }, nowS), dt, S.over || S.time - S.throwT < 0.5 ? 18 : 10);
}

function finish(kind) {
  S.over = kind; callEnd(); S.endT = performance.now(); hold = false; S.up.removeFromParent(); focus(false); S.stars = kind === 'win' ? rate(S.fresh) : 0; S.goal.group.visible = false; if (kind === 'win') { const f = fig(), y = layYaw(S.at, f?.yaw ?? 0); if (f) f.yaw = y; V().cam.yaw = y; layDown(); const s = S; S.fresh1 = [...new Set(S.bag.slice(0, S.fish.length))].filter((k) => !prog().fish[k]); S.got = null; won(job(), S.bag, S.fish.length, S.stars, S.ticket).then((r) => { s.got = r; if (S === s && page === 'win') reward(); }); S.worth = worthOf(S.fish); S.record = !free1 && S.worth > (best[ep + 1] || 0); if (S.record) { best[ep + 1] = S.worth; save(BEST, best); } }
  sfx(kind === 'win' ? 'win' : 'caught'); if (document.pointerLockElement) document.exitPointerLock(); ui.classList.add('ending'); if (kind === 'rot') { wear(false); if (!S.down) layDown(); } // 상자를 벗고 접시를 내려다봄
  const s = S, me = [...S.at], yaw = fig()?.yaw ?? 0, show = () => { if (S !== s || S.over !== kind || S.leave) return; if (kind === 'win' && !free1) talk(ui, head(), [...(S.fish.length > 2 ? MANY : []), ...STORY[ep][1]], () => win('win')); else win(kind); };
  S.cine = kind === 'win' ? makeLay(me, yaw, show) : kind === 'rot' ? makeSpoil(S.down ? [...S.down.to] : me, yaw, show) : makeGrab(me, S.by.guard.g, lightTo, show);
}

/* 마우스: 잡아 두고 움직임만 읽음. 풀리면(Esc·다른 창) 멈춤 */
function grabMouse() { S.lockAt = performance.now(); try { canvas().requestPointerLock()?.catch?.(() => {}); } catch { /* 못 잡아도 창 안 움직임으로 돎 */ } }
function pause(on) { if (!S || S.over || S.paused === on) return; S.enter?.skip(); S.paused = on; hold = false; if (on) callEnd(); win(on ? 'pause' : ''); tune(); if (!on) grabMouse(); else if (document.pointerLockElement) document.exitPointerLock(); }

/* ───── 상자 ───── */
function wear(on, now = false) {
  const f = fig(), c = f?.c.group; if (!S || (on && S.noBox > 0)) return;
  if (on && c) { S.boxYaw = f.yaw; S.drop = now ? 1 : 0; S.box.visible = true; c.add(S.box); if (!S.hid.length) for (const q of c.children) if (q !== S.box && q !== f.blob && q !== f.bub) { S.hid.push([q, q.visible]); q.visible = false; } sfx('box'); }
  if (!on) { S.box.removeFromParent(); for (const [q, was2] of S.hid) q.visible = was2; S.hid = []; if (S.on && !now) sfx('off'); }
  S.on = on; shareBox(on ? (S.gold ? 2 : 1) : null); const L = V()?.lock; if (L) { L.eyeY = on ? EYE.box : EYE.up; L.lookY = on ? LOOKY.box : LOOKY.up; } document.body.classList.toggle('stealth-box', on); draw(true);
}
function boxFrame(f, dt) {
  if (!S.on) return; if (S.box.parent !== f.c.group) wear(true, true); for (const [q] of S.hid) q.visible = false; // 옷·이름표가 다시 켜져도 숨김
  S.drop = Math.min(1, S.drop + dt / 0.2); const e = S.drop, fall = (1 - e * e) * 0.9, go = S.moving ? 1 : 0, b = S.box; S.ph = (S.ph || 0) + dt * 13 * go;
  if (go) S.boxYaw = f.yaw; b.rotation.y = S.boxYaw - f.yaw; b.position.y = fall + go * (0.07 + Math.abs(sin(S.ph)) * 0.05); b.rotation.z = go * sin(S.ph) * 0.05; // 가만히 있으면 둘러봐도 상자는 안 돌아감
}

/* ───── 한 장면 ───── */
function frame(nowS, p) {
  const n = performance.now(), dt = Math.min(0.05, (n - was) / 1000); was = n; if (!V()) return; V().setShopStay(!!S || picking); V().setAlone(!!S); propFrame(p); peek?.tick(); S?.enter?.tick(); S?.cine?.tick(); S?.leave?.tick(); if (picking && (!quiet() || plazaApi.seat?.() || plazaApi.busy?.())) unpick(); tune(); if (!S) return;
  if (plazaApi.seat?.() || plazaApi.busy?.() || !quiet()) { stop(); return; }
  hideFar(V().root.parent === world.scene ? V().root : null); if (S.at && !S.enter && !S.over && E().job !== 'give') pool.stock(S.fish.length < most() ? S.bag[S.fish.length] : '', dt, V().root, [S.at[0], PLAZA.heightAt(...S.at) + 0.05, S.at[1]]);
  const f = fig(); if (!f?.disp) return; if (S.box.parent == null && S.on) wear(true, true);
  const me = f.disp, d = S.at ? hypot(me[0] - S.at[0], me[1] - S.at[1]) / Math.max(dt, 0.001) : 0; S.at = [me[0], me[1]]; S.stillT = d > ME.still ? 0 : S.stillT + dt; S.moving = S.stillT < ME.settle;
  hidePaddle(f.c); if (S.c !== f.c) { stop(); return; } boxFrame(f, dt); downFrame(f, dt); S.goal.tick(nowS, S.here); S.pond.group.visible = !!S.spot && S.target !== S.spot && S.fish.length < most() && !S.over && !S.leave; S.pond.tick(nowS, S.atSpot); if (S.on) S.tails.tick(nowS, S.moving); S.odd = S.on && !S.moving && !beside(me[0], me[1], BOXED.beside);
  if (stopNow().mid && !S.over && !S.down && hypot(me[0] - S.target[0], me[1] - S.target[1]) < 2.4) nextStop(); S.here = !S.down && hypot(me[0] - S.target[0], me[1] - S.target[1]) < REACH; grip(carrying() && !(S.step && S.tackle?.on) && !S.on && !S.down && !S.over && !S.mark); reelFrame(nowS, dt, me);
  if (!S.paused && !S.over && !S.enter) {
    carFrame(me, dt); S.run = shift && S.moving && !S.on; if (S.noise.tick(dt, S.run, me)) sfx('step', floorAt(me[0], me[1]));
    if (S.men.some((m) => m.guard.g.st === 'chase')) S.alert = E().alert; else S.alert = E().siren ? ALERT.sec : Math.max(0, S.alert - dt);
    if (carrying()) { const hot = S.men.some((m) => m.guard.g.st === 'chase'); S.fresh = Math.max(0, S.fresh - dt * ((hot && S.moving ? FRESH.chase : 0) + (E().grace && S.time > E().grace ? FRESH.decay : 0))); }
    leapFrame(dt); tossFrame(nowS, dt); S.time += dt; callFrame(); if (S.noBox > 0 && (S.noBox -= dt) <= 0) { S.noBox = 0; draw(true); } const who = { food: carrying(), x: me[0], z: me[1], box: !!S.on, moving: S.moving, run: S.run, alert: S.alert > 0, smell: GREED.eye[S.fish.length] }; S.mark = S.left > 0 && !S.noBox && !S.down && !(hold && S.atSpot) && !(S.here && !S.on && (E().job === 'give' || S.step)) ? S.men.find((m) => m.guard.open(who)) || null : null; S.prey = S.down || S.on || S.air || !ammo() ? null : S.men.filter(({ guard: { g } }) => ['chase', 'search', 'ask'].includes(g.st)).map((m) => [hypot(m.guard.g.x - me[0], m.guard.g.z - me[1]), m]).filter(([a]) => a < TOSS.reach).sort((a, b) => a[0] - b[0])[0]?.[1] || null; catFrame(nowS, dt, who); const by = S.men.find((m) => m.guard.update(dt, who) === 'caught'); if (by) { S.by = by; S.how = by.guard.g.st === 'check' ? 'lift' : 'grab'; if (S.how === 'lift') wear(false); finish('caught'); } else if (S.fresh <= 0) finish('rot');
  } else { S.mark = S.prey = null; catFrame(nowS, 0, null); for (const m of S.men) m.guard.g.speed = 0; }
  bodyFrame(f, nowS, dt); if (S.host) S.host.man.pose(S.host.g, nowS, dt, S.over === 'win' ? 'eat' : ''); if (S.leave?.yaw != null && S.gone) S.c.group.rotation.y = S.leave.yaw;
  for (const m of S.men) { const { man, fan, bub, guard: { g } } = m, blind = g.st === 'covered', won = S.over === 'caught' && S.by === m ? S.how : ''; man.pose(g, nowS, dt, won); fan.mesh.visible = !blindNow(g) && inView(g); if (won === 'lift' && !m.hat) { m.hat = makeBox(); m.hat.scale.setScalar(0.92); man.hat.add(m.hat); }
    if (m.hat) { m.hat.visible = blind || won === 'lift'; const drop = blind ? Math.max(0, 1 - (S.time - m.hatAt) / 0.16) * 0.5 : 0; m.hat.position.set(0, won === 'lift' ? 1.5 : 0.72 + drop + abs(sin(nowS * 9)) * 0.04, won === 'lift' ? -0.12 : 0); m.hat.rotation.set(0, won === 'lift' ? 0 : sin(nowS * 2.9) * 0.35, 0); } man.mark.set(Math.max(g.sus, g.odd), g.st === 'chase'); if (fan.mesh.visible) fan.update(g, nowS, !!won); if (bub.visible && nowS > bub.userData.end) bub.visible = false; } if (S.gone) { for (const m of S.men) m.man.group.visible = m.fan.mesh.visible = false; for (const q of S.cats) q.fig.group.visible = q.bub.visible = false; if (S.host) S.host.man.group.visible = false; } draw();
}
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere();
/* 경비의 바닥 빛이 화면에 들어오나 (보기만: 들키는 판정은 guard.js가 따로) */
function inView(g) { if (S.warming) return true; const c = world.camera; fr.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); ball.center.set(g.x, PLAZA.heightAt(g.x, g.z), g.z); V().root.localToWorld(ball.center); ball.radius = g.range + 3; return fr.intersectsSphere(ball); }
/* 🎙️ 경비 목소리: 나와의 거리·화면에서의 방향대로. 여러 명이면 사람마다 높낮이가 조금 다름 */
function cry(m, text) {
  if (!S) return; const { g } = m.guard, me = S.at || START, dx = g.x - me[0], dz = g.z - me[1]; voice(text, { d: hypot(dx, dz), pan: sin(V().cam.yaw - atan2(-dx, -dz)), rate: [1, 1.07, 1.14][S.men.indexOf(m) % 3] });
}
/* 📻 이동하는 동안 사장님의 무전: call(종류, 몇 초 뒤). 종류마다 한 판에 한 번(들킴·따돌림은 두 번), 12초에 한 번까지. 들켰을 때는 바로 */
const CALL = { gap: 12, near: 16, box: 14 }; // ⚙️ near = 도착지에서 몇 m · box = 상자 안에 가만히 몇 초
function call(k, wait = 1) {
  const c = S?.calls; if (!c || !RADIO[k] || S.over || (c.n[k] || 0) >= (k === 'seen' || k === 'lost' ? 2 : 1)) return; const hot = k === 'seen' || k === 'sunja'; if (!hot && (c.next || S.time + wait < c.free)) return;
  c.n[k] = (c.n[k] || 0) + 1; const L = RADIO[k].filter((t) => t !== c.old[k]), from = L.length ? L : RADIO[k]; c.next = { text: (c.old[k] = from[(Math.random() * from.length) | 0]), at: S.time + wait };
}
function callFrame() {
  const c = S.calls; if (c.next && S.time >= c.next.at) { c.on = { text: c.next.text, end: S.time + 2.4 + c.next.text.length * 0.1 }; c.free = S.time + CALL.gap; c.next = null; sayLine(c.on.text); $('.st-radio span').textContent = c.on.text; $('.st-radio').classList.add('on'); }
  else if (c.on && S.time > c.on.end && !sayBusy()) { c.on = null; $('.st-radio').classList.remove('on'); }
  if (S.time > 3) call(E().job === 'give' ? 'give' : 'steal', 0); c.still = S.on && !S.moving ? c.still || S.time : 0; if (c.still && S.time - c.still > CALL.box) call('box', 0);
  if (carrying() && S.step === (E().job === 'give' ? 0 : 1) && !E().stops?.[S.leg + 1] && !S.here && S.time > 15 && hypot(S.at[0] - S.target[0], S.at[1] - S.target[1]) < CALL.near) call('near', 0);
}
function callEnd() { sayLine(''); ui?.querySelector('.st-radio').classList.remove('on'); }
/* 🎵 지금 나야 할 소리 (sound.js). 이야기·작전 고르기·성공 = 작전 지시 곡, 잡히면 조용히 */
function tune() {
  const go = S && !S.paused && !S.over && !S.down, hot = S?.men.some((m) => hunting(m.guard.g));
  music(chatting ? '' : talking() || picking || S?.over === 'win' ? 'brief' : !S || S.over ? '' : hot ? 'chase' : 'sneak', { alert: S?.alert > 0, low: !!S?.paused });
  const live = S && (!S.over || S.leave) && S.at && !talking() && !picking, k = !live ? 0 : S.paused ? 0.3 : hot ? 0.5 : S.on ? 0.6 : 1, wet = live ? waterAt(S.at[0], S.at[1]) : 0; if (S || (picking && !chatting)) air({ wave: k * wet ** 1.5, wind: k * (0.35 + 0.65 * (1 - wet)) }); // 상자 안·추격 중에는 작게
  loop('slide', !!(go && S.on && S.moving)); loop('reel', !!(go && hold && S.atSpot && !S.on && S.tackle?.on), bigNow() ? 0.85 : 1);
}
function onState(m, st) { if (!S) return; if (st === 'ask' || st === 'check') sfx('ask'); else if (st === 'chase') { S.seen++; if (S.seen === 1 && !E().sunja) { S.tip = ['벽 뒤로 돌아가 안 보일 때 상자를 쓰세요. 오래 뛰면 경비가 지쳐요', S.time + 5]; } const a = m.guard.g; for (const o of S.men) if (o !== m && hypot(o.guard.g.x - a.x, o.guard.g.z - a.z) < GUARD.shout) o.guard.hear(S.at); sfx('chase'); if (!E().sunja || !S.step) call('seen', 1.7); ui.classList.remove('hit'); void ui.offsetWidth; ui.classList.add('hit'); } else if (st === 'search') { sfx('lost'); if (S.men.every((o) => o.guard.g.st !== 'chase')) call('lost', 2.5); } }

/* 경비 말풍선 (글자만, 짙은 테두리) */
function makeBubble() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(2.9, 0.51, 1); sp.position.y = 2.42; sp.center.set(0.5, 0); sp.renderOrder = 24; sp.visible = false;
  sp.userData.draw = (text) => { const g = c.getContext('2d'); g.clearRect(0, 0, 640, 112); g.font = "700 58px 'Gowun Batang', serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = '#1e182d'; g.strokeText(text, 320, 58); g.fillStyle = '#fff3d8'; g.fillText(text, 320, 58); t.needsUpdate = true; }; return sp;
}
function speak({ bub }, text) { bub.userData.draw(text); bub.userData.end = performance.now() / 1000 + 2.2; bub.visible = true; }

/* ───── 화면 글자 (design.md 0장: 상자 없이 글자만) ───── */
function makeUi() {
  if (ui) return; ui = document.createElement('div'); ui.id = 'stealth'; ui.hidden = true;
  ui.innerHTML = `<div class="st-slit"></div><div class="st-hush"><b>사장님</b><p></p></div><div class="st-edge"></div><div class="st-dir"><i></i></div>
    <div class="st-top"><i class="st-arrow"></i><span></span><b></b></div><div class="st-fresh"><em class="st-haul"></em><span>신선도</span><b></b></div><div class="st-greed"><span></span><b></b></div><div class="st-bar"><i></i></div><div class="st-alert"><span>경계 중</span><b></b></div><p class="st-radio"><b>사장님</b><span></span></p><p class="st-note"></p><div class="st-side"></div>
    <div class="st-keys"><span class="st-do"><kbd>E</kbd><em class="st-act"></em></span><span class="st-q"><kbd>Q</kbd><em class="st-toss"></em></span><span class="st-run"><kbd>Shift</kbd>뛰기</span><span><kbd>Space</kbd><em class="st-wear"></em></span><span><kbd>휠</kbd><em class="st-pov"></em></span><span><kbd>Esc</kbd>멈춤</span></div>
    <div class="st-light"></div><div class="st-veil"></div><div class="st-win" hidden><img class="st-guard" alt="" hidden><div class="st-box"><h2></h2><div class="st-stars" hidden></div><p></p><p class="st-more" hidden></p><div class="st-lv">${EPISODES.map((L, i) => `<button type="button" data-lv="${i}"><i>${i + 1}</i><b>${L.name}</b><small>${L.note}</small><u></u></button>`).join('')}</div><div class="st-lv st-od" hidden></div><div class="st-acts"><button type="button" class="st-main"></button><button type="button" class="st-rim">그만하기</button></div></div></div>`;
  document.body.append(ui); wheel = makeWheel($('.st-side'));
  $('.st-main').onclick = async () => {
    if (picking) { win(page === 'list' ? 'orders' : 'list'); return; } if (!S) return; if (S.over !== 'win') { if (S.over) again(); else pause(false); return; }
    const s = S, n = ep + 1, kind = free1 || n >= EPISODES.length ? 'orders' : ''; for (let i = 0; i < 40 && !s.got; i++) await new Promise((f) => setTimeout(f, 100)); if (S !== s || s.over !== 'win' || s.leave) return; s.cine = null; for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); if (S !== s || s.leave) return; stop('night'); choose(kind); if (!picking) { dayBreak(); return; } if (!kind) brief(n); // 저장이 끝난 뒤 다음으로 (4초까지만 기다림)
  };
  $('.st-od').onclick = (e) => { const b = e.target.closest('[data-od]'); if (b) brief(b.dataset.od); }; $('.st-rim').onclick = () => { if (picking) unpick(); else leave(); };
  $('.st-hush').onclick = () => peek?.skip();
  for (const b of ui.querySelectorAll('[data-lv]')) b.onclick = () => brief(+b.dataset.lv);
}
const mmss = (s) => `${(s / 60) | 0}분 ${String((s % 60) | 0).padStart(2, '0')}초`;
function win(kind) {
  if (!ui) return; page = kind; const w = $('.st-win'); w.hidden = !kind; if (!kind) return;
  const [h, p, b, r = '그만하기'] = { list: ['쉿, 낚시 금지', prog().stars.length ? '어떤 작전을 맡을까요?' : '작전을 끝내면 다음 작전이 열려요.', freeOpen() ? '자유 배송' : '', '닫기'], orders: ['자유 배송', `주문 하나를 고르세요. 신선할수록 많이 받고, 끝내면 새 주문이 들어와요. 지금까지 만난 물고기는 ${fishKinds()}종이에요(모두 10종).`, '이야기 작전', '닫기'], pause: ['멈췄어요', '경비 아저씨도 기다리고 있어요.', '이어서 하기'], caught: ['잡혔어요', S?.how === 'lift' ? E().lift ? '이제는 벽 옆 상자도 코앞에서 오래 보면 들춰 봐요. 경비가 다가오기 전에 자리를 옮기세요.' : '트인 곳에 놓인 상자는 들춰 봐요. 벽이나 나무 옆에 숨어 보세요.' : E().job === 'give' ? S?.save ? '아깝네요! 짐더미에서부터 다시 할 수 있어요.' : '회는 경비 아저씨의 저녁이 됐어요.' : S?.step && E().sunja ? '순자는 물로 돌아갔어요. 순자를 안은 순간부터 다시 할 수 있어요.' : S?.step ? (S.fish.length > 1 ? `물고기 ${S.fish.length}마리가 모두 물로 돌아갔어요. 값어치 ${worthOf(S.fish)}이 사라졌네요.` : '물고기는 물로 돌아갔어요.') : '물고기를 만나기도 전에 들켰어요.', '다시 하기'],
    rot: ['회가 미지근해졌어요', S?.hits ? '차에 치이면 신선도가 크게 떨어져요. 찻길은 양쪽을 보고 건너세요.' : '조금 더 서둘러 보세요.', '다시 하기'], win: ['작전 성공', !S ? '' : S.seen ? `신선도 ${Math.round(S.fresh)}%, ${mmss(S.time)} 걸렸고 ${S.seen}번 쫓겼어요.` : `신선도 ${Math.round(S.fresh)}%, ${mmss(S.time)} 걸렸고 한 번도 안 들켰어요.`, free1 ? '주문판 보기' : EPISODES[ep + 1] ? '다음 작전' : '자유 배송'] }[kind];
  $('.st-more').hidden = kind !== 'win'; if (kind === 'win') reward(); const gp = $('.st-guard'), gs = kind === 'caught' ? guardPic(S?.how) : ''; gp.hidden = !gs; if (gs) gp.src = gs;
  const st = $('.st-stars'); st.hidden = kind !== 'win'; st.innerHTML = [1, 2, 3].map((n) => `<i class="${n <= (S?.stars || 0) ? 'on' : ''}"></i>`).join(''); for (const q of ui.querySelectorAll('[data-lv]')) q.querySelector('u').innerHTML = '<i></i>'.repeat(prog().stars[+q.dataset.lv] || 0);
  for (const q of ui.querySelectorAll('[data-lv]')) { const i = +q.dataset.lv, no = !open(i); q.disabled = no; q.querySelector('small').textContent = no ? '아직 잠겨 있어요' : prog().stars[i] ? EPISODES[i].note : `${EPISODES[i].note}, ${STORY_COINS[i]}코인`; }
  if (kind === 'orders') $('.st-od').innerHTML = prog().orders.map((k) => { const o = ORDERS[k]; return `<button type="button" data-od="${k}"><i>${TIERS[o.tier]}</i><b>${o.name}</b><small>${o.note}</small><u>${o.pay}코인${o.job === 'give' ? '' : ' +'}</u></button>`; }).join('');
  $('.st-win h2').textContent = h; $('.st-win p').textContent = p; $('.st-main').textContent = b; $('.st-main').hidden = !b; $('.st-lv').hidden = kind !== 'list'; $('.st-od').hidden = kind !== 'orders'; $('.st-rim').textContent = r; (kind === 'orders' ? $('[data-od]') : kind === 'list' ? $(`[data-lv="${open(ep) ? ep : 0}"]`) : $('.st-main')).focus({ preventScroll: true });
}
/* 결과 창: 가져온 물고기 그림 (도감과 같은 그림) */
function pics() { const s = S; import('../fishing/dex.js').then((D) => { const w = ui.querySelector('.st-more'); if (S !== s || page !== 'win' || w.querySelector('.st-fish')) return; const d = document.createElement('span'); d.className = 'st-fish'; for (const k of s.bag.slice(0, s.fish.length)) { const i = new Image(); i.src = D.modelImage(k).src; i.alt = i.title = FISH[k].name; d.append(i); } w.prepend(d); }).catch(() => {}); }
/* 결과 창의 보상 줄 */
function reward() {
  const g = S?.got, n = S.fish.length, a = []; if (n && !free1) a.push(`${n}마리, 값어치 ${S.worth}${S.record ? '. 새 기록이에요!' : `. 최고 기록은 ${best[ep + 1]}`}`); if (n && free1) a.push(S.bag.slice(0, n).map((k) => FISH[k].name).join(', ')); if (n) pics();
  if (!g) a.push('보상을 계산하고 있어요'); else if (g.coins) a.push(`${g.coins}코인을 받았어요${free1 && S.stars < 3 ? ` (신선도 별 ${S.stars}개라 ${Math.round(PAY[S.stars - 1] * 100)}%)` : ''}`); if (g?.guest) a.push(free1 ? `로그인하면 ${payOf(E(), S.fish, S.stars)}코인을 받을 수 있어요` : '로그인하면 기록이 남고 코인을 받아요'); else if (g?.fail) a.push('서버에 저장하지 못했어요. 이 기기에만 남겨 둘게요'); else if (g?.locked) a.push('아직 안 열린 작전이라 보상은 없어요');
  if (g && !g.fail && !g.locked && S.fresh1?.length) a.push(`도감에 새로 등록: ${S.fresh1.map((k) => FISH[k].name).join(', ')}`);
  if (g?.title) a.push(`새 칭호: ${ACH[g.title].title}`); if (g?.item) a.push('활어 상자 모자를 받았어요. 꾸미기에서 쓸 수 있어요'); $('.st-more').innerHTML = a.map((t) => `<span>${t}</span>`).join('');
}
let helpEnd = 0; function help(sec) { helpEnd = performance.now() + sec * 1000; }
let keyTxt = '';
/* 글자가 바뀔 때만, 글자 조각만 고침: textContent를 매 장면 새로 쓰면 같은 글이어도 화면 글자 전체를 다시 계산함(장면마다 1.5ms) */
const put1 = (q, t) => { if (!q.firstChild) q.append(''); if (q.firstChild.data !== t) q.firstChild.data = t; };
/* 매 장면 바뀌는 모양은 style 대신 멈춰 둔 애니메이션의 시각으로: style을 고치면 CSS의 :has·[style] 규칙 때문에 화면 전체를 다시 훑음 (장면마다 1~1.5ms → 0.1ms) */
const slide = (q, k, a, b) => { if (!q._an) { q._an = q.animate([{ transform: a }, { transform: b }], { duration: 1000, fill: 'both' }); q._an.pause(); } const t = Math.max(0, Math.min(999.9, k * 1000)); if (q._an.currentTime !== t) q._an.currentTime = t; };
const turnTo = (q, rad, pre = '') => { const u = rad / (2 * Math.PI); slide(q, Math.round((u - Math.floor(u)) * 2000) / 2000, `${pre}rotate(0turn)`, `${pre}rotate(1turn)`); };
const css1 = (q, k, t) => { if (q.style[k] !== t) q.style[k] = t; };
function draw(force) {
  if (!S || !ui) return; const heat = ({ guard: { g: a } }) => (a.st === 'chase' ? 2 : Math.max(a.sus, a.odd)), g = S.men.reduce((a, b) => (heat(b) > heat(a) ? b : a)).guard.g, sus = Math.max(g.sus, g.odd), cam = V().cam, me = S.at || START, dist = hypot(S.target[0] - me[0], S.target[1] - me[1]);
  const rel = (x, z) => { const a = cam.yaw - atan2(-(x - me[0]), -(z - me[1])); return atan2(sin(a), cos(a)); }; // + = 화면 오른쪽
  turnTo($('.st-arrow'), rel(...S.target)); put1($('.st-top b'), `${Math.round(dist)}m`);
  const hot = g.st === 'chase', alarm = !S.over && (hot || sus > 0.03), dir = $('.st-dir'); css1(dir, 'opacity', alarm ? (hot ? '1' : (0.35 + sus * 0.65).toFixed(1)) : '0'); dir.classList.toggle('hot', hot); if (alarm || !dir._an) turnTo(dir, rel(g.x, g.z), 'translate(-50%, -50%) ');
  ui.classList.toggle('chase', hot && !S.over); ui.classList.toggle('fp', cam.fpK > 0.6); ui.classList.toggle('help', S.on || S.run || S.down || performance.now() < helpEnd); ui.classList.toggle('odd', !!S.odd || !!S.run);
  const al = $('.st-alert'); al.classList.toggle('on', S.alert > 0 && !S.over); if (S.alert > 0) { put1(al.firstChild, E().siren ? '비상 경계' : '경계 중'); put1(al.lastChild, E().siren ? '' : `${Math.ceil(S.alert)}초`); }
  const bar = $('.st-bar'), wait = !S.over && !!S.spot && ((S.atSpot && !S.on && (!S.step || hold)) || S.reel > 0); bar.classList.toggle('on', wait); if (wait) slide(bar.firstChild, S.reel, 'scaleX(0)', 'scaleX(1)');
  const fr = $('.st-fresh'), carry = carrying() && !S.over; fr.classList.toggle('on', carry); if (carry) { put1(fr.lastChild, `${Math.ceil(S.fresh)}%`); fr.classList.toggle('low', S.fresh < FRESH.star2); }
  const gd = $('.st-greed'), ask = S.atSpot && S.step === 1 && !S.over && !E().sunja; gd.classList.toggle('on', ask); ui.classList.toggle('big', !!bigNow());
  const puff = !S.over && S.men.some((m) => m.guard.g.st === 'puff'); ui.classList.toggle('toss', !!S.prey && !S.over); ui.classList.toggle('tip', S.tip?.[1] > S.time || puff); const k = `${S.atSpot}|${S.fish.length}|${hold}|${!!S.down}|${S.on}|${S.step}|${!!S.mark}|${Math.ceil(S.noBox)}|${cam.fp}|${S.here}|${S.odd}|${S.moving}|${S.run}|${S.leg}|${S.tip?.[1] > S.time}|${!!S.prey}|${ammo()}|${puff}|${S.shown}`; if (k === keyTxt && !force) return; keyTxt = k;
  const give = E().job === 'give', more = S.atSpot && S.step === 1, fish = !give && !S.step || more, can = !!S.mark || (S.here || more || S.atSpot) && !S.on && !S.down; if (more) { gd.firstChild.textContent = `지금 돌아가면 ${worthOf(S.fish)}`; gd.lastChild.textContent = known() ? `한 마리 더면 ${worthOf([...S.fish, S.big])}` : `한 마리 더면 ${worthOf([...S.fish, 0])}~${worthOf([...S.fish, 1])}`; } $('.st-haul').textContent = S.fish.length ? E().sunja ? '순자' : `물고기 ${S.fish.length}마리` : ''; ui.classList.toggle('can', can); $('.st-act').textContent = S.mark ? `상자 씌우기 (${S.left}번 남음)` : more ? '꾹 눌러 한 마리 더' : fish ? '꾹 눌러 감기' : '내려놓기';
  $('.st-toss').textContent = E().wasabi ? `와사비 던지기 (${S.wasabi}개 남음)` : `물고기 던지기 (${S.fish.length}마리 있음)`;
  const place = stopNow().place, mid = stopNow().mid;
  ui.classList.toggle('seen', known()); $('.st-top span').textContent = S.atSpot && known() && !S.on && !hold && !S.mark && !E().sunja ? '아까 본 물고기예요. 낚아야 다음으로 바뀌어요' : S.mark ? '등 뒤예요. E로 상자를 씌우세요' : !give && S.step === 0 && S.fish.length && S.here && !S.on && !hold ? `${E().need - S.fish.length}마리 더 낚으세요` : S.step && E().job === 'both' && !S.here && !more ? `${E().place} 문 앞까지 배달하세요` : more && !S.on ? (hold ? '감는 중, 놓으면 풀려요' : bigNow() ? '커다란 그림자가 다가와요' : '물고기가 또 있어요') : S.here ? (S.on ? '상자를 벗으세요' : fish ? (hold ? '감는 중, 놓으면 풀려요' : 'E나 마우스 왼쪽을 꾹 누르세요') : 'E를 눌러 내려놓으세요') : give ? mid ? `${place}까지 숨어 가세요` : `${place}${E().host ? '까지' : ' 문 앞까지'} 배달하세요` : fish ? E().sunja ? '순자가 있는 물가로 숨어 가세요' : '빛나는 물가까지 숨어 가세요' : '횟집으로 돌아가세요'; $('.st-wear').textContent = S.noBox > 0 ? `상자 없음 ${Math.ceil(S.noBox)}초` : S.on ? '상자 벗기' : '상자 쓰기'; $('.st-pov').textContent = cam.fp ? '등 뒤에서 보기' : '눈으로 보기';
  $('.st-note').textContent = puff ? '경비가 숨을 고르고 있어요. 지금 벽 옆에 숨으세요!' : S.tip?.[1] > S.time ? S.tip[0] : S.down ? '차에 치였어요' : S.noBox > 0 ? '경비가 상자를 벗기 전에 멀리 가세요' : S.cats.some((q) => q.brain.c.st === 'follow') && !S.moving && S.on ? '가만히 있으면 고양이가 싫증을 내요' : S.run ? '뛰는 소리가 멀리까지 들려요' : !S.on ? '상자를 쓰고 벽이나 나무 옆에 가만히 있으면 짐인 줄 알아요.' : S.moving ? '움직이는 상자는 의심받아요' : S.odd ? '트인 곳이라 눈에 띄어요' : E().lift ? '벽 옆이지만 코앞에서 오래 보면 들춰요' : '벽 옆이라 자연스러워요';
}

/* 횟집 옆 빈 상자 + E 안내 */
function propFrame(p) {
  if (!prop) { prop = makeBox(); prop.rotation.y = PROP_YAW; prop.position.set(START[0], PLAZA.heightAt(...START), START[1]); prop.userData.noBake = true; } if (prop.parent !== V().root) V().root.add(prop); prop.visible = !S;
  near = !S && !picking && hypot(p[0] - START[0], p[1] - START[1]) < 1.7 && free(); if (!near) { pin?.classList.remove('on'); return; }
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: '<kbd>E</kbd><span>사장님 의뢰 받기</span>' }); pin.onclick = () => { pin.blur(); knockBox(); }; document.body.append(pin); }
  pin.classList.add('on'); const s = Math.max(0.62, Math.min(1.4, innerWidth / 1600, innerHeight / 900)); pin.style.setProperty('--s', s.toFixed(3)); v.set(START[0], PLAZA.heightAt(...START) + BOX.h + 0.35, START[1]); V().root.localToWorld(v).project(world.camera);
  const ok = v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95, x = ok ? (v.x * 0.5 + 0.5) * innerWidth - pin.offsetWidth / 2 : (innerWidth - pin.offsetWidth) / 2, y = ok ? (0.5 - v.y * 0.5) * innerHeight - 44 * s : innerHeight * 0.62;
  pin.style.transform = `translate(${Math.max(16, Math.min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(120 * s, Math.min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}

const ending = () => S?.leave || (S?.cine && !S.cine.over ? S.cine : null); // 🎬 지금 넘길 수 있는 끝 연출
function camNow() { // 🎬 지금 연출이 맡은 카메라
  const q = S?.enter || S?.leave; if (q) { snap = false; return q.cam() || (S.leave && S.cine?.cam()) || null; } if (S?.cine) return S.cine.cam();
  if (snap) { snap = false; const c = V().cam; return { pos: [c.pos.x, c.pos.y, c.pos.z], look: [START[0], PLAZA.heightAt(...START) + 1, START[1]], rate: 1e4, dur: 0.01 }; } return peek?.cam() || null;
}
if (OPEN) {
  const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', (e) => { // 하는 동안은 걷기 말고 다른 광장 글쇠(채팅·지도·눈싸움…)를 막음
    if (talking()) { if (/^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') next(); else if (e.code === 'Escape') skip(); return; }
    if (picking) { if (/^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; e.stopImmediatePropagation(); if (peek && !peek.over) { e.preventDefault(); if (!e.repeat) { if (e.code === 'Escape') unpick(); else peek.skip(); } return; } const n = +(/^(?:Digit|Numpad)([0-9])$/.exec(e.code)?.[1] ?? -1) || 10, k = page === 'orders' ? prog().orders[n - 1] : EPISODES[n - 1] && n - 1; if (k != null) brief(k); else if (e.code === 'Escape') unpick(); return; }
    if (S && e.key === 'Shift') shift = true;
    const end = ending(); if (end) { if (/^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; e.stopImmediatePropagation(); if (WALK.has(e.code) || e.key === 'Shift') return; e.preventDefault(); if (!e.repeat) end.skip(); return; }
    if (!S) { if (e.code === 'KeyE' && near && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && free()) { e.preventDefault(); e.stopImmediatePropagation(); knockBox(); } return; }
    if (/^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; if (S.enter && e.key !== 'Shift' && !WALK.has(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) S.enter.skip(); return; } const stopped = S.paused || S.over; if (WALK.has(e.code) && !stopped) return; e.stopImmediatePropagation();
    if (stopped) { if (e.code === 'Space') e.preventDefault(); return; } // 창의 단추는 Enter·누르기로 (Space를 누르고 있다가 바로 눌리지 않게)
    if (e.code === 'KeyE') { if (!e.repeat) { hold = true; act(); } return; }
    if (e.code === 'KeyQ') { if (!e.repeat) toss(); return; }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && !S.down) wear(!S.on); } else if (e.code === 'Escape') pause(true); else if (e.code === 'Tab') e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => { if (e.key === 'Shift') shift = false; if (e.code === 'KeyE') hold = false; }, true);
  addEventListener('mouseup', (e) => { if (e.button === 0) hold = false; });
  addEventListener('mousemove', (e) => { if (S && !S.paused && !S.over && !S.zoom && !S.enter) V().lookBy(Math.max(-160, Math.min(160, e.movementX)), Math.max(-160, Math.min(160, e.movementY))); });
  addEventListener('mousedown', (e) => { if (ending()) { ending().skip(); return; } if (!S || S.paused || S.over) return; if (S.enter) { S.enter.skip(); return; } if (document.pointerLockElement !== canvas() && performance.now() - S.lockAt > 300) grabMouse(); else if (e.button === 0) { hold = true; act(); } });
  document.addEventListener('pointerlockchange', () => { if (!S) return; const on = document.pointerLockElement === canvas(); if (S.locked && !on) pause(true); S.locked = on; if (on && (S.paused || S.over)) document.exitPointerLock(); });
  addEventListener('blur', () => { shift = hold = false; pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  registerAddon({
    id: 'stealth', order: 80, frame, hidden: () => { unpick(); stop(); silence(); pin?.classList.remove('on'); near = false; },
    nearE: () => !!S || picking || near, noBubble: () => !!S, noRun: () => !!S, /* 자기 달리기(Shift)가 따로 */ camera: camNow,
    noWalk: () => picking || (!!S && (!!S.enter || S.paused || !!S.over || !!S.down || !!S.tackle?.on && hold)), noKeys: () => picking || !!S, noBrake: () => !!S, noHold: () => !!S, walkFine: true, walkMul: () => (!S ? null : GREED[S.on ? 'box' : shift ? 'run' : 'walk'][S.fish.length]),
    noEmote: (p) => (!p && S ? '숨어드는 중에는 할 수 없어요' : null), yieldTo: () => { if (!moving) { unpick(); stop(); } },
  });
}
const put = (x, z) => { moving = true; plazaApi.jump([x, z]); moving = false; }; // 시험용 자리 옮기기
export const stealthDebug = { put, choose, brief, start, knockBox, act, toss, hold: (v) => { hold = v; }, knock: () => knock(S.at, [1, 0], 1), stop, again, wear, pause, get S() { return S; }, GUARD, audio: () => !!audioBus(), sound: soundDebug };

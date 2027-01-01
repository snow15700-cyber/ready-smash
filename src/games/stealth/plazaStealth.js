// 📦 쉿, 낚시 금지 — 광장에 붙는 곳 + 한 판 진행 (docs/dev/stealth-fishing.md). 지금 = 1단계: 상자·등 뒤 고정 시점·경비 1~3명·상자 들추기·추격 (배달·신선도·차는 2단계)
//  횟집 옆 빈 상자에서 E → 물가의 빛나는 곳까지 숨어감 → 거기서 상자를 벗고 6초 버팀(낚시 흉내) → 횟집으로 돌아오면 성공
//  · 걷기는 광장 WASD(ui/plazaKeys.js) 그대로라 남에게 내 자리는 보통처럼 보임. 상자·경비는 내 화면에만(소식 0건, 남에게 상자 보이기는 5단계)
//  · 카메라는 plazaView.js setLock(등 뒤 고정)·lookBy(마우스). 마우스가 풀리면(Esc) 멈춤
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { MARKET } from '../../campusLayout.js';
import { audioBus, initAudio } from '../../audio.js';
import { IS_TEST } from '../../net.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLE } from '../island/flag.js';
import { createGuard } from './guard.js';
import { BOX, dispose, makeBox, makeFan, makeGoal, makeGuardFig, makeNoise } from './look.js';
import { ALERT, BOXED, GOALS, GUARD, LEVELS, ME, REACH, START, START_YAW, WATCH } from './rules.js';
import { beside, camBlocks } from './sight.js';
import { sfx } from './sound.js';
import './stealth.css';

// 🧪 테스트할 때만: 테스트 링크 · 내 PC(localhost) · ?stealth=1 (끄기 ?stealth=0)
const Q = new URLSearchParams(location.search).get('stealth');
const OPEN = ISLE && !IS_MOBILE && Q !== '0' && (Q === '1' || IS_TEST || ['localhost', '127.0.0.1'].includes(location.hostname));
const HOME = MARKET.door, EYE = { up: 1.45, box: 0.62 }, LOOKY = { up: 1.1, box: 0.72 };
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable), $ = (q) => ui.querySelector(q), { hypot, atan2, sin, cos } = Math;

let S = null, ui = null, prop = null, pin = null, near = false, picking = false, level = 1, shift = false, was = 0, moving = false; // S = 지금 판 · prop = 횟집 옆 빈 상자 · moving = 시작 자리로 옮기는 중
const V = () => plazaApi.view, fig = () => V()?.figs.get(plazaApi.myId?.()), v = new THREE.Vector3(), canvas = () => world.renderer.domElement;
const quiet = () => !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro, .isle-ride') && !document.querySelector('.howto-pop:not(.hidden)');
const free = () => !S && !picking && plazaApi.canWalk?.() && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && quiet() && !addons().some((a) => a.id !== 'stealth' && (a.takesOver?.() || a.seated?.()));

/* ───── 시작 · 끝 ───── */
function choose() { if (!free()) return; initAudio(); makeUi(); picking = true; ui.hidden = false; ui.classList.add('pick'); win('level'); } // 난이도 고르기
function unpick() { if (!picking) return; picking = false; ui.hidden = true; ui.classList.remove('pick'); win(''); }
function start(lv = level) {
  unpick(); if (!free()) return; initAudio(); makeUi(); level = lv; const L = LEVELS[lv];
  const root = V().root, box = makeBox(), goal = makeGoal(), noise = makeNoise(), men = L.posts.map((post) => { // 경비 한 명 = 머릿속 + 모습 + 바닥 빛 + 말풍선
    const m = { man: makeGuardFig(), fan: makeFan(), bub: makeBubble() }; m.man.group.add(m.bub); root.add(m.man.group, m.fan.mesh);
    m.guard = createGuard({ nav: PLAZA.nav, post, lv: L, say: (t) => speak(m, t), onState: (st) => onState(m, st) }); return m;
  });
  S = { box, men, goal, noise, hid: [], drop: 0, boxYaw: 0, stillT: 9, at: null, paused: false, over: '', step: 0, time: 0, seen: 0, target: GOALS[0], lockAt: 0, locked: false };
  root.add(goal.group, noise.mesh); document.body.classList.add('stealth-on'); ui.hidden = false; again();
}
function again() { // 처음 자리에서 (다시 하기도)
  const root = V().root; wear(false, true); moving = true; plazaApi.jump(START); moving = false; if (!S) return;
  Object.assign(S, { paused: false, over: '', step: 0, time: 0, seen: 0, target: GOALS[(Math.random() * GOALS.length) | 0], at: null, stillT: 9 }); S.goal.at(S.target); if (S.goal.group.parent !== root) root.add(S.goal.group);
  const f = fig(); if (f) f.yaw = START_YAW; V().setLock(null); V().setLock({ dist: 3.5, pitch: 0.24, minPitch: 0.02, maxPitch: 0.62, side: 0.42, eyeY: EYE.up, lookY: LOOKY.up, obs: camBlocks() }); V().cam.yaw = START_YAW;
  S.look = 0; S.alert = 0; for (const m of S.men) { m.guard.reset(S.target); m.bub.visible = false; } win(''); help(12); grabMouse(); draw(true);
}
function stop() { // 광장으로 (벌 없음)
  if (!S) return; shift = false; const s = S; wear(false, true); S = null; for (const g of [s.box, s.goal.group, s.noise.mesh, ...s.men.flatMap((m) => [m.man.group, m.fan.mesh])]) dispose(g);
  V()?.setLock(null); document.body.classList.remove('stealth-on'); ui.hidden = true; win(''); if (document.pointerLockElement === canvas()) document.exitPointerLock();
}
function finish(kind) { S.over = kind; sfx(kind === 'win' ? 'win' : 'caught'); if (document.pointerLockElement) document.exitPointerLock(); setTimeout(() => { if (S?.over === kind) win(kind); }, kind === 'win' ? 250 : 750); }

/* 마우스: 잡아 두고 움직임만 읽음. 풀리면(Esc·다른 창) 멈춤 */
function grabMouse() { S.lockAt = performance.now(); try { canvas().requestPointerLock()?.catch?.(() => {}); } catch { /* 못 잡아도 창 안 움직임으로 돎 */ } }
function pause(on) { if (!S || S.over || S.paused === on) return; S.paused = on; win(on ? 'pause' : ''); if (!on) grabMouse(); else if (document.pointerLockElement) document.exitPointerLock(); }

/* ───── 상자 ───── */
function wear(on, now = false) {
  const f = fig(), c = f?.c.group; if (!S) return;
  if (on && c) { S.boxYaw = f.yaw; S.drop = now ? 1 : 0; S.box.visible = true; c.add(S.box); if (!S.hid.length) for (const q of c.children) if (q !== S.box && q !== f.blob && q !== f.bub) { S.hid.push([q, q.visible]); q.visible = false; } sfx('box'); }
  if (!on) { S.box.removeFromParent(); for (const [q, was2] of S.hid) q.visible = was2; S.hid = []; if (S.on && !now) sfx('off'); }
  S.on = on; const L = V()?.lock; if (L) { L.eyeY = on ? EYE.box : EYE.up; L.lookY = on ? LOOKY.box : LOOKY.up; } document.body.classList.toggle('stealth-box', on); draw(true);
}
function boxFrame(f, dt) {
  if (!S.on) return; if (S.box.parent !== f.c.group) wear(true, true); for (const [q] of S.hid) q.visible = false; // 옷·이름표가 다시 켜져도 숨김
  S.drop = Math.min(1, S.drop + dt / 0.2); const e = S.drop, fall = (1 - e * e) * 0.9, go = S.moving ? 1 : 0, b = S.box; S.ph = (S.ph || 0) + dt * 13 * go;
  if (go) S.boxYaw = f.yaw; b.rotation.y = S.boxYaw - f.yaw; b.position.y = fall + go * (0.07 + Math.abs(sin(S.ph)) * 0.05); b.rotation.z = go * sin(S.ph) * 0.05; // 가만히 있으면 둘러봐도 상자는 안 돌아감
}

/* ───── 한 장면 ───── */
function frame(nowS, p) {
  const n = performance.now(), dt = Math.min(0.05, (n - was) / 1000); was = n; if (!V()) return; propFrame(p); if (picking && (!quiet() || plazaApi.seat?.() || plazaApi.busy?.())) unpick(); if (!S) return;
  if (plazaApi.seat?.() || plazaApi.busy?.() || !quiet()) { stop(); return; }
  const f = fig(); if (!f?.disp) return; if (S.box.parent == null && S.on) wear(true, true);
  const me = f.disp, d = S.at ? hypot(me[0] - S.at[0], me[1] - S.at[1]) / Math.max(dt, 0.001) : 0; S.at = [me[0], me[1]]; S.stillT = d > ME.still ? 0 : S.stillT + dt; S.moving = S.stillT < ME.settle;
  boxFrame(f, dt); S.goal.tick(nowS); S.odd = S.on && !S.moving && !beside(me[0], me[1], BOXED.beside);
  if (!S.paused && !S.over) {
    S.run = shift && S.moving && !S.on; if (S.noise.tick(dt, S.run, me)) sfx('step');
    if (S.men.some((m) => m.guard.g.st === 'chase')) S.alert = ALERT.sec; else S.alert = Math.max(0, S.alert - dt);
    S.time += dt; const who = { x: me[0], z: me[1], box: !!S.on, moving: S.moving, run: S.run, alert: S.alert > 0 }, by = S.men.find((m) => m.guard.update(dt, who) === 'caught'); if (by) { S.how = by.guard.g.st === 'check' ? 'lift' : 'grab'; if (S.how === 'lift') wear(false); finish('caught'); }
    else if (hypot(me[0] - S.target[0], me[1] - S.target[1]) < REACH) { S.here = true; if (S.step === 0) { if (!S.on && (S.look += dt) >= WATCH) { S.step = 1; S.target = HOME; S.goal.at(HOME); sfx('goal'); draw(true); } } else finish('win'); } else S.here = false;
  } else for (const m of S.men) m.guard.g.speed = 0;
  for (const { man, fan, bub, guard: { g } } of S.men) { man.pose(g, nowS, dt); man.mark.set(Math.max(g.sus, g.odd), g.st === 'chase'); fan.update(g); if (bub.visible && nowS > bub.userData.end) bub.visible = false; } draw();
}
function onState(m, st) { if (!S) return; if (st === 'ask' || st === 'check') sfx('ask'); else if (st === 'chase') { S.seen++; const a = m.guard.g; for (const o of S.men) if (o !== m && hypot(o.guard.g.x - a.x, o.guard.g.z - a.z) < GUARD.shout) o.guard.hear(S.at); sfx('chase'); ui.classList.remove('hit'); void ui.offsetWidth; ui.classList.add('hit'); } else if (st === 'search') sfx('lost'); }

/* 경비 말풍선 (글자만, 짙은 테두리) */
function makeBubble() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(2.9, 0.51, 1); sp.position.y = 2.42; sp.center.set(0.5, 0); sp.renderOrder = 24; sp.visible = false;
  sp.userData.draw = (text) => { const g = c.getContext('2d'); g.clearRect(0, 0, 640, 112); g.font = "700 58px 'Gowun Batang', serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = '#1e182d'; g.strokeText(text, 320, 58); g.fillStyle = '#fff3d8'; g.fillText(text, 320, 58); t.needsUpdate = true; }; return sp;
}
function speak({ bub }, text) { bub.userData.draw(text); bub.userData.end = performance.now() / 1000 + 2.2; bub.visible = true; }

/* ───── 화면 글자 (design.md 0장: 상자 없이 글자만) ───── */
function makeUi() {
  if (ui) return; ui = document.createElement('div'); ui.id = 'stealth'; ui.hidden = true;
  ui.innerHTML = `<div class="st-slit"></div><div class="st-edge"></div><div class="st-dir"><i></i></div>
    <div class="st-top"><i class="st-arrow"></i><span></span><b></b></div><div class="st-bar"><i></i></div><div class="st-alert"><span>경계 중</span><b></b></div><p class="st-note"></p>
    <div class="st-keys"><span class="st-run"><kbd>Shift</kbd>뛰기</span><span><kbd>Space</kbd><em class="st-wear"></em></span><span><kbd>휠</kbd><em class="st-pov"></em></span><span><kbd>Esc</kbd>멈춤</span></div>
    <div class="st-win" hidden><div class="st-box"><h2></h2><p></p><div class="st-lv">${LEVELS.map((L, i) => `<button type="button" data-lv="${i}"><i>${i + 1}</i><b>${L.name}</b><small>${L.note}</small></button>`).join('')}</div><div class="st-acts"><button type="button" class="st-main"></button><button type="button" class="st-rim">그만하기</button></div></div></div>`;
  document.body.append(ui);
  $('.st-main').onclick = () => { if (!S) return; if (S.over) again(); else pause(false); }; $('.st-rim').onclick = () => { if (picking) unpick(); else if (S?.over) { stop(); choose(); } else stop(); };
  for (const b of ui.querySelectorAll('[data-lv]')) b.onclick = () => start(+b.dataset.lv);
}
const mmss = (s) => `${(s / 60) | 0}분 ${String((s % 60) | 0).padStart(2, '0')}초`;
function win(kind) {
  if (!ui) return; const w = $('.st-win'); w.hidden = !kind; if (!kind) return;
  const [h, p, b, r = '그만하기'] = { level: ['얼마나 어렵게 할까요?', '이야기 편마다 쓸 난이도를 미리 해 보는 중이에요.', '', '닫기'], pause: ['멈췄어요', '경비 아저씨도 기다리고 있어요.', '이어서 하기'], caught: ['잡혔어요', S?.how === 'lift' ? '트인 곳에 놓인 상자는 들춰 봐요. 벽이나 나무 옆에 숨어 보세요.' : S?.step ? '물가까지는 갔는데, 돌아오는 길에 들켰어요.' : '물가에서 일을 마치기 전에 들켰어요.', '다시 하기', '난이도 바꾸기'], win: ['무사히 돌아왔어요', !S ? '' : S.seen ? `${mmss(S.time)} 걸렸고, ${S.seen}번 쫓겼어요.` : `${mmss(S.time)} 걸렸고, 한 번도 안 들켰어요.`, '다시 하기', '난이도 바꾸기'] }[kind];
  $('.st-win h2').textContent = h; $('.st-win p').textContent = p; $('.st-main').textContent = b; $('.st-main').hidden = !b; $('.st-lv').hidden = !!b; $('.st-rim').textContent = r; (b ? $('.st-main') : $(`[data-lv="${level}"]`)).focus({ preventScroll: true });
}
let helpEnd = 0; function help(sec) { helpEnd = performance.now() + sec * 1000; }
let keyTxt = '';
function draw(force) {
  if (!S || !ui) return; const heat = ({ guard: { g: a } }) => (a.st === 'chase' ? 2 : Math.max(a.sus, a.odd)), g = S.men.reduce((a, b) => (heat(b) > heat(a) ? b : a)).guard.g, sus = Math.max(g.sus, g.odd), cam = V().cam, me = S.at || START, dist = hypot(S.target[0] - me[0], S.target[1] - me[1]);
  const rel = (x, z) => { const a = cam.yaw - atan2(-(x - me[0]), -(z - me[1])); return atan2(sin(a), cos(a)); }; // + = 화면 오른쪽
  $('.st-arrow').style.transform = `rotate(${rel(...S.target).toFixed(3)}rad)`; $('.st-top b').textContent = `${Math.round(dist)}m`;
  const hot = g.st === 'chase', alarm = !S.over && (hot || sus > 0.03), dir = $('.st-dir'); dir.style.opacity = alarm ? (hot ? 1 : 0.35 + sus * 0.65).toFixed(2) : 0; dir.classList.toggle('hot', hot); if (alarm) dir.style.transform = `translate(-50%, -50%) rotate(${rel(g.x, g.z).toFixed(3)}rad)`;
  ui.classList.toggle('chase', hot && !S.over); ui.classList.toggle('fp', cam.fpK > 0.6); ui.classList.toggle('help', S.on || S.run || performance.now() < helpEnd); ui.classList.toggle('odd', !!S.odd || !!S.run);
  const al = $('.st-alert'); al.classList.toggle('on', S.alert > 0 && !S.over); if (S.alert > 0) al.lastChild.textContent = `${Math.ceil(S.alert)}초`;
  const bar = $('.st-bar'), wait = !S.step && !S.over && (S.here || S.look > 0); bar.classList.toggle('on', wait); if (wait) bar.firstChild.style.transform = `scaleX(${(S.look / WATCH).toFixed(3)})`;
  const k = `${S.on}|${S.step}|${cam.fp}|${S.here}|${S.odd}|${S.moving}|${S.run}`; if (k === keyTxt && !force) return; keyTxt = k;
  $('.st-top span').textContent = S.step ? '횟집으로 돌아가세요' : S.here ? (S.on ? '상자를 벗고 물속을 살펴보세요' : '물속을 살펴보는 중') : '빛나는 물가까지 숨어 가세요'; $('.st-wear').textContent = S.on ? '상자 벗기' : '상자 쓰기'; $('.st-pov').textContent = cam.fp ? '등 뒤에서 보기' : '눈으로 보기';
  $('.st-note').textContent = S.run ? '뛰는 소리가 멀리까지 들려요' : !S.on ? '상자를 쓰고 벽이나 나무 옆에 가만히 있으면 짐인 줄 알아요.' : S.moving ? '움직이는 상자는 의심받아요' : S.odd ? '트인 곳이라 눈에 띄어요' : '벽 옆이라 자연스러워요';
}

/* 횟집 옆 빈 상자 + E 안내 */
function propFrame(p) {
  if (!prop) { prop = makeBox(); prop.rotation.y = 2.75; prop.position.set(START[0], PLAZA.heightAt(...START), START[1]); prop.userData.noBake = true; } if (prop.parent !== V().root) V().root.add(prop); prop.visible = !S;
  near = !S && !picking && hypot(p[0] - START[0], p[1] - START[1]) < 1.7 && free(); if (!near) { pin?.classList.remove('on'); return; }
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: '<kbd>E</kbd><span>상자 쓰고 숨어들기</span>' }); pin.onclick = () => { pin.blur(); choose(); }; document.body.append(pin); }
  pin.classList.add('on'); const s = Math.max(0.62, Math.min(1.4, innerWidth / 1600, innerHeight / 900)); pin.style.setProperty('--s', s.toFixed(3)); v.set(START[0], PLAZA.heightAt(...START) + BOX.h + 0.35, START[1]); V().root.localToWorld(v).project(world.camera);
  const ok = v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95, x = ok ? (v.x * 0.5 + 0.5) * innerWidth - pin.offsetWidth / 2 : (innerWidth - pin.offsetWidth) / 2, y = ok ? (0.5 - v.y * 0.5) * innerHeight - 44 * s : innerHeight * 0.62;
  pin.style.transform = `translate(${Math.max(16, Math.min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(120 * s, Math.min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}

if (OPEN) {
  const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', (e) => { // 하는 동안은 걷기 말고 다른 광장 글쇠(채팅·지도·눈싸움…)를 막음
    if (picking) { if (/^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; e.stopImmediatePropagation(); const n = +(/^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1] || 0); if (n) start(n - 1); else if (e.code === 'Escape') unpick(); return; }
    if (S && e.key === 'Shift') shift = true;
    if (!S) { if (e.code === 'KeyE' && near && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && free()) { e.preventDefault(); e.stopImmediatePropagation(); choose(); } return; }
    if (/^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; const stopped = S.paused || S.over; if (WALK.has(e.code) && !stopped) return; e.stopImmediatePropagation();
    if (stopped) { if (e.code === 'Space') e.preventDefault(); return; } // 창의 단추는 Enter·누르기로 (Space를 누르고 있다가 바로 눌리지 않게)
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) wear(!S.on); } else if (e.code === 'Escape') pause(true); else if (e.code === 'Tab') e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => { if (e.key === 'Shift') shift = false; }, true);
  addEventListener('mousemove', (e) => { if (S && !S.paused && !S.over) V().lookBy(Math.max(-160, Math.min(160, e.movementX)), Math.max(-160, Math.min(160, e.movementY))); });
  addEventListener('mousedown', () => { if (S && !S.paused && !S.over && document.pointerLockElement !== canvas() && performance.now() - S.lockAt > 300) grabMouse(); });
  document.addEventListener('pointerlockchange', () => { if (!S) return; const on = document.pointerLockElement === canvas(); if (S.locked && !on) pause(true); S.locked = on; if (on && (S.paused || S.over)) document.exitPointerLock(); });
  addEventListener('blur', () => { shift = false; pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  registerAddon({
    id: 'stealth', order: 80, frame, hidden: () => { unpick(); stop(); pin?.classList.remove('on'); near = false; },
    nearE: () => !!S || picking || near, noBubble: () => !!S, noWalk: () => picking || (!!S && (S.paused || !!S.over)), walkFine: true, walkMul: () => (!S ? null : S.on ? ME.box : shift ? ME.run : ME.walk),
    noEmote: (p) => (!p && S ? '숨어드는 중에는 할 수 없어요' : null), yieldTo: () => { if (!moving) { unpick(); stop(); } },
  });
}
const put = (x, z) => { moving = true; plazaApi.jump([x, z]); moving = false; }; // 시험용 자리 옮기기
export const stealthDebug = { put, choose, start, stop, again, wear, pause, get S() { return S; }, GUARD, audio: () => !!audioBus() };

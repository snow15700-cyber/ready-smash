// 📖 독서실·카페 안 (docs/dev/study.md) — 엘리베이터 → 걷기 → 빈자리에 앉기 → 할 일 고르기 → 서버가 시간 재기(clock.js)
// 광장과 같은 그림판(world.renderer)을 씀: 광장 3D는 쉬고(body.cover-on) 이 방만 그림. 공부 시간은 앉기·확인·일어나기 때만 서버에 물음
// 다른 사람(mates.js)은 앉은 자리만 보임: 광장 칸 'sd'가 바뀌거나 누가 책상에 무엇을 놓으면 그때 서버(176)에서 방의 모습을 한 번 받음
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { camInvert } from '../../camPrefs.js';
import { playUI } from '../../audio.js';
import { hidePaddle } from '../fishing/world.js';
import { sitPose } from '../props/models.js';
import { roomWalk } from '../museum/roomWalk.js';
import { buildRoom, lightAt, SIZE, DOOR } from './room.js';
import { makeOutside } from './outside.js';
import { moved, plazaShot, skyNow } from './plazaShot.js';
import { createLift, LIFT as CAB } from './lift.js';
import { FLOORS, KINDS, LABEL, SEATS, STAMPS } from './rules.js';
import { createClock, hm, clockText } from './clock.js';
import { account, studyGift, studyRoom } from '../../account.js';
import { createMates, deskPose, makePencil } from './mates.js';
import './study.css';

const SPEED = 3.3, KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }, SLOP = 8, SEAT_KEY = 'smash-study-seat', LIFT = [34.2, -7.4], MID = [SIZE.end / 2, -SIZE.deep / 2];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
const SUNS = [[-95, 130, 95], [-150, 78, 105], [105, 125, 75]].map((a) => { const l = Math.hypot(...a); return a.map((v) => v / l); });
const TINT = { day: ['#fff8ee', '#c9ab90', 2.7, '#fff2dc', 1.1], dusk: ['#ffe2c6', '#a8796a', 2.5, '#ffc48e', 1.0], night: ['#ffdcb4', '#8a6450', 2.3, '#ffc88e', 0.85] };
let kept = null; // 지은 방 (같은 그림판이라 다시 들어오면 바로 씀)
const getRoom = () => (kept ||= buildRoom(SUNS).then((room) => { room.root.updateMatrixWorld(true); return room; }).catch((e) => { kept = null; throw e; }));

/* o = { world, look 내 꾸미기, onOut(), light(켜기, ms), onState() 앉음이 바뀜, myId, others() 독서실에 있는 다른 사람 [{ id, sd, nick, look }], onGift() 책상에 놓음 } */
export function createStudy(o) {
  const { world } = o, ren = world.renderer, canvas = ren.domElement, touch = matchMedia('(pointer: coarse)').matches, el = document.createElement('div'); el.id = 'study-cover';
  el.innerHTML = `<div class="sd-pad"></div><div class="sd-top"><small>본관 위층</small><b></b></div><div class="sd-links"><button type="button" class="sd-quick">바로 앉기</button><button type="button" class="sd-out">광장으로</button></div>
    <button type="button" class="npc-pin sd-pin"><kbd>E</kbd><span></span></button><p class="sd-help" role="status"></p>
    <div class="sd-now" hidden><b></b><span></span></div>
    <div class="sd-tags" aria-hidden="true"></div>
    <div class="sd-more" hidden><div class="sd-rank"><h2>이번 주</h2><ol></ol><p class="sd-mine"></p><div class="sd-mydesk" hidden><h2>내 책상</h2><ul></ul></div></div><div class="sd-rec"><h2>내 기록</h2><p><span>오늘</span><b data-k="today"></b></p><p><span>이번 주</span><b data-k="week"></b></p><p><span>이어서 공부한 날</span><b data-k="days"></b></p><div class="sd-week"></div><small class="sd-guest" hidden>손님은 기록이 남지 않아요. 로그인하면 공부한 시간이 쌓여요</small></div><div class="sd-btns"><button type="button" class="sd-main sd-up">일어나기</button><button type="button" class="sd-line sd-change">할 일 바꾸기</button></div></div>
    <div class="sd-desk" hidden role="dialog" aria-label="책상에 놓기"><h2></h2><p class="sd-who"></p><div class="sd-give"><button type="button" class="sd-main sd-cup">커피 한 잔 놓기</button><h3>쪽지 도장</h3><div class="sd-stamps">${STAMPS.map((t, i) => `<button type="button" data-i="${i}">${t.replace(' ', '<br>')}</button>`).join('')}</div></div><p class="sd-note" role="status"></p><button type="button" class="sd-line sd-close">닫기</button></div>
    <div class="sd-ask" hidden role="alertdialog" aria-label="공부 확인"><b>계속하고 있나요?</b><p></p><button type="button" class="sd-main sd-yes">계속하고 있어요</button></div>
    <form class="sd-pick" hidden role="dialog" aria-label="할 일 고르기"><h2>무엇을 공부할까요?</h2><div class="sd-kinds">${Object.entries(KINDS).map(([k, t]) => `<label><input type="radio" name="sd-kind" value="${k}"><span>${t}</span></label>`).join('')}</div><input class="sd-label" type="text" maxlength="${LABEL}" autocomplete="off" placeholder="자세히 적기 (나만 봐요)" aria-label="자세히 적기"><p class="sd-note"></p><div class="sd-acts"><button type="button" class="sd-line sd-no">취소</button><button type="submit" class="sd-main">시작하기</button></div></form>`;
  const $ = (s) => el.querySelector(s), pad = $('.sd-pad'), pin = $('.sd-pin'), help = $('.sd-help'), pick = $('.sd-pick'), desk = $('.sd-desk'), pop = () => !pick.hidden || !desk.hidden, show = (s, on) => { $(s).hidden = !on; }; if (touch) $('.sd-pin kbd').remove();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, 0.08, 90), hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(); key.position.set(-2, 6, 3); scene.add(hemi, key); { const [a, b, i, c, j] = TINT.night; hemi.color.set(a); hemi.groundColor.set(b); hemi.intensity = i; key.color.set(c); key.intensity = j; }
  const me = makeCharacter('#e0333c'); applyLook(me, o.look); me.setTag?.(null); hidePaddle(me); const arm0 = me.arm.position.clone(), off0 = me.hands?.off?.position.clone(), pose = sitPose(me, 'A', 0.48);
  const pencil = makePencil(me); pencil.visible = false;
  const pr0 = ren.getPixelRatio(), sm0 = ren.shadowMap.autoUpdate, info0 = ren.info.autoReset; let pr = Math.min(pr0, 1.5);
  const barista = makeCharacter('#e0333c'); applyLook(barista, { body: 'body_apron', face: 'face_happy' }); barista.setTag?.(null); hidePaddle(barista); barista.group.position.set(22.35, 0.3, -5.0); barista.group.rotation.y = -Math.PI / 2;

  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){gl_FragColor=vec4(.07,.035,.02,.5*smoothstep(.5,.12,length(u)));}' })); blob.renderOrder = 1; scene.add(me.group, blob); // 발밑 그림자
  const paint = () => { const au = ren.autoClear; ren.autoClear = false; ren.clear(); if (out && room?.root.visible) out.back(cam); ren.render(scene, cam); ren.autoClear = au; };
  let lift = null, mates = null, fl = 0, data = null, syncT = 0, syncing = null, again = 0, sig = '', target = null, room = null, W = null, out = null, sky = null, light = { from: 'day', k: 1 }, dead = false, raf = 0, last = 0, ready = false, now = 0;
  let mode = 'lift', leaving = false, seat = -1, near = null, sitK = 0, wake = 0, noteT = 0, walked = 0, slow = 0, drawn = 0, ph = 0, busy = false, plan = null, skyT = 0, fresh = true, soft = 1, drawnOnce = false, shotSrc = null; // mode: lift · walk · sit
  const st = { x: LIFT[0], z: LIFT[1], yaw: Math.PI / 2, path: [], then: null, auto: true }, C = { yaw: Math.PI / 2, pitch: 0.24, dist: 4.4 }, down = new Set(), ptrs = new Map(), look = { a: 0, b: 0 };
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), ray = new THREE.Raycaster();
  const seats = () => room.seats, standAt = (s) => [s.x - s.dir * 0.56, s.z], poke = () => { wake = performance.now(); el.classList.add('touch'); if (wake - syncT > 60e3) sync(); };
  const note = (t, ms = 3200) => { help.textContent = t; help.classList.remove('off'); noteT = performance.now() + ms; };

  /* 공부 시간 */
  const clock = createClock({ onChange: () => { paintClock(); o.onState?.(); }, onLost: () => { if (mode === 'sit') { stand(); note('확인이 없어서 자리에서 일어났어요. 마지막 확인 뒤의 시간은 빠졌어요', 9000); } } });
  el.classList.toggle('guest', clock.guest);
  function paintClock() {
    const r = clock.run; show('.sd-now', mode === 'sit' && !!r); show('.sd-more', mode === 'sit' && !!r); show('.sd-ask', mode === 'sit' && clock.asking); if (!r || mode !== 'sit') return; $('.sd-now b').textContent = clockText(clock.sitting()); $('.sd-now span').textContent = r.label || KINDS[r.kind];
    if (clock.asking) { const m = Math.max(1, Math.ceil(clock.left() / 60e3)); const t = `한 시간이 지났어요. ${m}분 안에 누르지 않으면 이 시간은 빼고 자리에서 일어나요.`; if ($('.sd-ask p').textContent !== t) $('.sd-ask p').textContent = t; }
    if (!el.classList.contains('touch')) return; const d = clock.sum(); $('[data-k=today]').textContent = hm(d.today); $('[data-k=week]').textContent = hm(d.week.reduce((a, b) => a + b, 0)); $('[data-k=days]').textContent = `${Math.max(d.days, 0)}일`; show('.sd-guest', clock.guest);
    const top = Math.max(3600, ...d.week), html = d.week.map((s, i) => `<i class="${i === d.day ? 'on' : ''}" title="${'월화수목금토일'[i]} ${hm(s)}"><u style="height:${Math.round((s / top) * 100)}%"></u>${'월화수목금토일'[i]}</i>`).join(''); if ($('.sd-week').dataset.h !== html) { $('.sd-week').dataset.h = html; $('.sd-week').innerHTML = html; }
  }
  function openPick(i, change) {
    if (busy || leaving) return; if (!change && mates.of(i)) { openDesk(mates.of(i)); return; } closeDesk(); plan = { i, change }; down.clear(); const r = change ? clock.run : clock.data?.last, kind = r?.kind || 'task'; pick.querySelector(`[value=${kind}]`).checked = true; $('.sd-label').value = r?.label || ''; $('.sd-pick .sd-note').textContent = clock.guest ? '손님은 시간이 기록되지 않아요. 로그인하면 쌓여요.' : ''; pick.querySelector('[type=submit]').textContent = change ? '바꾸기' : '시작하기'; pick.hidden = false; if (!touch) $('.sd-label').focus({ preventScroll: true });
  }
  const closePick = () => { pick.hidden = true; plan = null; document.activeElement?.blur?.(); };
  pick.onsubmit = async (e) => {
    e.preventDefault(); if (busy || !plan) return; busy = true; const p = plan, kind = pick.querySelector(':checked').value, text = $('.sd-label').value.trim(), r = p.change ? await clock.start(kind, text) : mates.of(p.i) ? { status: 'taken' } : await clock.sit(kind, text, fl * SEATS + p.i); if (r.status === 'taken') await sync(); busy = false; if (dead) return;
    if (r.status === 'taken') { const j = nearFree(p.i); if (j < 0) { $('.sd-pick .sd-note').textContent = '이 층은 자리가 다 찼어요. 바로 앉기를 누르면 빈자리가 있는 층으로 가요.'; return; } p.i = j; $('.sd-pick .sd-note').textContent = '방금 다른 분이 앉은 자리예요. 시작하기를 누르면 가까운 빈자리에 앉아요.'; return; }
    if (r.status !== 'ok') { $('.sd-pick .sd-note').textContent = r.status === 'no_session' ? '로그인이 풀렸어요. 광장에서 다시 로그인해 주세요.' : '지금은 시간을 기록할 수 없어요. 잠시 뒤에 다시 눌러 주세요.'; return; }
    closePick(); if (!p.change) { const s = seats()[p.i], at = standAt(s); if (Math.hypot(st.x - at[0], st.z - at[1]) > 1.2) { [st.x, st.z] = at; fresh = true; } sit(p.i); } else paintClock(); sync();
  };
  $('.sd-no').onclick = closePick; $('.sd-change').onclick = () => openPick(seat, true); $('.sd-up').onclick = () => getUp(); $('.sd-yes').onclick = async () => { const b = $('.sd-yes'); if (b.disabled) return; b.disabled = true; const r = await clock.check(); b.disabled = false; if (!dead && r.status !== 'ok') $('.sd-ask p').textContent = '서버에 닿지 않았어요. 다시 눌러 주세요.'; };
  function sit(i, now0 = false) {
    const s = seats()[i]; seat = i; mode = 'sit'; st.path = []; st.then = null; st.auto = false; down.clear(); look.a = look.b = 0; el.classList.add('sitting'); try { localStorage.setItem(SEAT_KEY, i); } catch { /* 저장 못 해도 됨 */ }
    sitK = now0 ? 1 : 0; st.fx = st.x; st.fz = st.z; st.fyaw = st.yaw; [st.x, st.z] = standAt(s); pencil.visible = true; $('.sd-top b').textContent = '독서실'; poke(); note(touch ? '화면을 누르면 내 기록과 일어나기가 나와요' : '마우스를 움직이면 내 기록과 일어나기가 나와요', 4200); paintClock(); o.onState?.(); if (!now0) playUI('card');
  }
  function stand() { // 자리에서 일어남 (시간은 이미 정리됨)
    if (mode !== 'sit') return; const s = seats()[seat]; mode = 'walk'; seat = -1; closePick(); closeDesk(); pose.stand(); me.arm.position.copy(arm0); if (off0) me.hands.off.position.copy(off0); for (const q of [me.head, me.hatAt, me.faceAt]) if (q) q.rotation.x = 0; pencil.visible = false; [st.x, st.z] = standAt(s); st.yaw = s.dir > 0 ? -Math.PI / 2 : Math.PI / 2; C.yaw = st.yaw; C.pitch = 0.3; el.classList.remove('sitting', 'touch'); fresh = true; paintClock(); o.onState?.(); sync();
  }
  async function getUp() { if (busy || mode !== 'sit') return; busy = true; const r = await clock.stop(); busy = false; if (dead) return; if (r.status !== 'ok') { note('서버에 닿지 않았어요. 다시 눌러 주세요'); return; } stand(); if (!r.lost) note(r.got >= 60 ? `${hm(r.got)} 공부했어요${clock.guest ? '' : `. 오늘은 모두 ${hm(r.today)}`}` : '1분이 안 되면 기록에 남지 않아요', 6000); }

  /* 같이 앉은 사람 */
  const myNick = () => (clock.guest ? null : account.player?.nick), others = () => o.others?.() || [], sign = () => others().map((p) => `${p.id}:${p.sd}`).sort().join();
  const guests = () => others().filter((p) => p.sd >= 10).map((p) => ({ id: 'g' + p.id, nick: p.nick, seat: p.sd - 10, look: p.look || {}, gifts: [], guest: true, pid: p.id }));
  const sync = () => { if (syncing) { again = 1; return syncing; } return (syncing = pull().finally(() => { syncing = null; })); }; // 방의 모습을 서버에서 다시 받음 (받는 중에 또 부르면 끝나고 한 번 더, 다 받을 때까지 기다림)
  async function pull() { do { again = 0; syncT = performance.now(); sig = sign(); const r = await studyRoom().catch(() => null); if (dead) return; if (r?.status === 'ok') data = r; apply(); } while (again); }
  function people(f = fl) { const M = (data?.seats || []).filter((p) => p.nick !== myNick()).map((p) => ({ ...p, id: 'm' + p.nick })), used = new Set(M.map((p) => p.seat)); return [...M, ...guests().filter((p) => !used.has(p.seat) && used.add(p.seat))].filter((p) => Math.floor(p.seat / SEATS) === f).map((p) => ({ ...p, seat: p.seat % SEATS })); }
  const myDesk = () => (mode === 'sit' && !clock.guest ? (data?.seats || []).find((p) => p.nick === myNick() && p.seat === fl * SEATS + seat) : null);
  function apply() {
    if (!mates) return;
    if (clock.guest && mode === 'sit') { const mine = fl * SEATS + seat; if ((data?.seats || []).some((p) => p.seat === mine) || guests().some((p) => p.seat === mine && p.pid < o.myId)) { mates.set(people(), null); const j = nearFree(seat); if (j >= 0) { sit(j, true); note('다른 분이 앉은 자리라 옆 빈자리로 옮겼어요', 5000); } } } // 손님 자리는 맡아 두지 않음
    const d = myDesk(); mates.set(people(), d && { seat, gifts: d.gifts }); if (target) { const p = mates.list.find((q) => q.id === target.id); if (p) { target = p; paintDesk(); } } rank();
  }
  const nearFree = (i) => { const s = seats()[i]; let b = -1, bd = 1e9; seats().forEach((q, k) => { const d = (q.x - s.x) ** 2 + (q.z - s.z) ** 2; if (d < bd && !mates.of(k)) { bd = d; b = k; } }); return b; }; // 가까운 빈자리 (-1 = 다 참)
  const roomyFloor = () => { for (let f = 0; f < FLOORS; f++) if (people(f).length < SEATS) return f; return 0; }, setFloor = (f) => { fl = f; $('.sd-top small').textContent = f ? `본관 ${3 + f}층` : '본관 위층'; apply(); };
  const li = (tag, ...t) => { const e = document.createElement(tag); for (const [k, x] of t) { const q = document.createElement(k); q.textContent = x; e.append(q); } return e; };
  function rank() {
    const top = data?.top || [], m = data?.mine, me0 = myNick(); $('.sd-rank ol').replaceChildren(...top.map((p) => { const e = li('li', ['i', p.r], ['span', p.nick], ['b', hm(p.secs)]); e.classList.toggle('me', p.nick === me0); return e; }));
    $('.sd-mine').textContent = !top.length ? '아직 기록이 없어요' : clock.guest || top.some((p) => p.nick === me0) ? '' : m ? `나는 ${m.r}등, ${hm(m.secs)}` : '1분 넘게 공부하면 등수가 나와요';
    const G = myDesk()?.gifts || [], cups = G.filter((g) => g.kind === 'coffee'), rows = [...(cups.length ? [['커피', cups.map((g) => g.from).join(', ')]] : []), ...G.filter((g) => g.kind === 'note').map((g) => [STAMPS[g.stamp] || STAMPS[0], g.from])]; show('.sd-mydesk', rows.length > 0); $('.sd-mydesk ul').replaceChildren(...rows.map(([a, b]) => li('li', ['span', a], ['b', b])));
  }
  function paintDesk() {
    const p = target, me0 = myNick(), had = p.gifts.find((g) => g.kind === 'coffee' && g.from === me0), st0 = p.gifts.find((g) => g.kind === 'note' && g.from === me0), can = !clock.guest && !p.guest; $('.sd-desk h2').textContent = p.nick; $('.sd-who').textContent = p.guest ? '손님으로 앉아 있어요' : `${KINDS[p.kind] || KINDS.etc}, 오늘 ${hm(p.today)}`;
    show('.sd-give', can); const b = $('.sd-cup'); b.disabled = !!had; b.textContent = had ? '커피를 놓아두었어요' : '커피 한 잔 놓기'; for (const q of el.querySelectorAll('.sd-stamps button')) { const on = !!st0 && st0.stamp === +q.dataset.i; q.classList.toggle('on', on); q.setAttribute('aria-pressed', on); }
  }
  function openDesk(p) { if (busy || leaving || !p) return; closePick(); down.clear(); target = p; $('.sd-desk .sd-note').textContent = clock.guest ? '로그인하면 커피와 쪽지를 놓을 수 있어요' : p.guest ? '손님 책상에는 놓을 수 없어요' : ''; paintDesk(); desk.hidden = false; }
  const closeDesk = () => { desk.hidden = true; target = null; document.activeElement?.blur?.(); };
  async function give(kind, stamp) {
    if (busy || !target) return; const p = target; if (kind === 'note' && p.gifts.some((g) => g.kind === 'note' && g.from === myNick() && g.stamp === stamp)) return; busy = true; const r = await studyGift(p.nick, kind, stamp); busy = false; if (dead) return; const say = (t) => { if (target?.id === p.id) $('.sd-desk .sd-note').textContent = t; };
    if (r.status === 'ok') { data = r; syncT = performance.now(); apply(); o.onGift?.(); say('조용히 놓아두었어요. 알림은 가지 않아요'); playUI('card'); } else { say({ gone: '방금 자리를 비웠어요', already: '이미 커피를 놓아두었어요', no_session: '로그인이 풀렸어요. 광장에서 다시 로그인해 주세요' }[r.status] || '지금은 놓을 수 없어요. 잠시 뒤에 다시 눌러 주세요'); sync(); }
  }
  $('.sd-close').onclick = closeDesk; $('.sd-cup').onclick = () => give('coffee', 0); for (const b of el.querySelectorAll('.sd-stamps button')) b.onclick = () => give('note', +b.dataset.i);

  /* 걷기 */
  const goSeat = (i) => { if (mates.of(i)) { openDesk(mates.of(i)); return; } const s = seats()[i], at = standAt(s); if (Math.hypot(st.x - at[0], st.z - at[1]) < 1) { openPick(i); return; } walkTo(at, () => openPick(i)); };
  const walkTo = (p, then) => { st.path = W.path([st.x - MID[0], st.z - MID[1]], [p[0] - MID[0], p[1] - MID[1]]).map(([x, z]) => [x + MID[0], z + MID[1]]); st.then = then || null; };
  const free = (x, z) => W.free(x - MID[0], z - MID[1]);
  const lastSeat = () => { let i = 13; try { i = +(localStorage.getItem(SEAT_KEY) ?? 13); } catch { /* 기본 자리 */ } return seats()[i] ? i : 13; };
  async function quick() { // 바로 앉기: 지난번 자리로
    if (mode !== 'walk' || busy || leaving) return; closeDesk(); let i = lastSeat(), f = fl; if (mates.of(i)) i = nearFree(i); if (i < 0) { f = roomyFloor(); if (people(f).length >= SEATS) { note('지금은 자리가 모두 찼어요'); return; } } busy = true; o.light(true, 260); await wait(280); if (dead) return; if (i < 0) { setFloor(f); i = nearFree(lastSeat()); } const s = seats()[i]; [st.x, st.z] = standAt(s); st.yaw = s.dir > 0 ? -Math.PI / 2 : Math.PI / 2; C.yaw = st.yaw; C.pitch = 0.3; st.path = []; st.then = null; fresh = true; busy = false; openPick(i); await wait(60); o.light(false, 320);
  }
  async function leave() { if (leaving || busy || mode === 'lift') return; if (mode === 'sit') { await getUp(); if (dead || mode === 'sit') return; } leaving = true; closePick(); closeDesk(); down.clear(); el.classList.add('leaving'); if (Math.hypot(st.x - LIFT[0], st.z - LIFT[1]) < 3) { lift.want = 1; st.path = [LIFT, [CAB.stand, CAB.z]]; st.then = null; if (Math.sin(C.yaw) > -0.5) fresh = true; /* 벽 쪽에서 보고 있었으면 돌지 않고 바로 카페 쪽에서 봄 */ C.yaw = -Math.PI / 2; C.pitch = Math.min(C.pitch, 0.3); C.dist = Math.max(C.dist, 3.6); await wait(950); if (dead) return; } o.light(true, 300); await wait(330); if (!dead) o.onOut(); }
  const use = (n) => { if (busy || leaving) return; if (n.lift) leave(); else if (n.who) openDesk(n.who); else openPick(n.i); };

  /* 입력 */
  const keyOn = (e) => {
    const k = KEYS[e.code]; if (e.type === 'keyup') { if (k) { down.delete(k); e.stopImmediatePropagation(); } return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (!pick.hidden) closePick(); else if (!desk.hidden) closeDesk(); else if (mode === 'sit') poke(); else leave(); return; }
    if (typing(e.target)) { e.stopPropagation(); return; } if (pop()) { e.stopPropagation(); return; }
    if (mode === 'sit') { poke(); if (e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') { e.stopImmediatePropagation(); } return; }
    if (k) { e.preventDefault(); e.stopImmediatePropagation(); if (mode === 'walk' && !st.auto && !leaving) down.add(k); } else if (e.code === 'KeyE') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && near) use(near); } else if (!['Tab', 'Enter', 'Space', 'F5', 'F11', 'F12'].includes(e.code)) e.stopImmediatePropagation(); // 광장 단축키가 뒤에서 눌리지 않게
  };
  const blur = () => down.clear(), hit = (e, y) => { const r = pad.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam); const t = (y - ray.ray.origin.y) / ray.ray.direction.y; if (!(t > 0)) return null; v.copy(ray.ray.origin).addScaledVector(ray.ray.direction, t); return [v.x, v.z]; };
  const seatOf = (e) => { for (const y of [1.2, 0.95, 0.75, 0.45, 0]) { const p = hit(e, y); if (!p) continue; const i = seats().findIndex((s, k) => Math.hypot(s.x - p[0], s.z - p[1]) < 0.36 && (y < 0.9 || mates?.of(k))); if (i >= 0) return i; } return -1; };
  pad.addEventListener('pointerdown', (e) => { document.activeElement?.blur?.(); pad.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, drag: ptrs.size > 0 || e.button !== 0 }); if (mode === 'sit') poke(); });
  el.addEventListener('pointermove', () => { if (mode === 'sit') poke(); }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  pad.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) { if (!touch && mode === 'walk') pad.style.cursor = seatOf(e) >= 0 ? 'pointer' : ''; return; } if (mode === 'lift') return;
    if (ptrs.size === 2) { const q = [...ptrs.values()].find((k) => k !== p), a = Math.hypot(p.x - q.x, p.y - q.y), b = Math.hypot(e.clientX - q.x, e.clientY - q.y); C.dist = clamp((C.dist * a) / Math.max(20, b), 1.6, 7.5); p.drag = q.drag = true; }
    else { if (!p.drag && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > SLOP) p.drag = true; if (p.drag) { const inv = camInvert(), dx = (e.clientX - p.x) * (inv.x ? -1 : 1), dy = (e.clientY - p.y) * (inv.y ? -1 : 1); if (mode === 'sit') { look.a = clamp(look.a + dx * 0.003, -0.9, 0.9); look.b = clamp(look.b + dy * 0.003, -0.35, 0.45); } else { C.yaw += dx * 0.006; C.pitch = clamp(C.pitch - dy * 0.004, -0.12, 1.1); } } }
    p.x = e.clientX; p.y = e.clientY;
  });
  pad.addEventListener('pointerup', (e) => { const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (!p || p.drag || leaving || mode === 'lift' || st.auto) return; if (pop()) { closePick(); closeDesk(); return; } const i = seatOf(e); if (mode === 'sit') { if (i >= 0 && i !== seat && mates.of(i)) openDesk(mates.of(i)); return; } if (i >= 0) { goSeat(i); return; } const q = hit(e, 0); if (!q || q[0] < 0 || q[0] > SIZE.end + 0.5 || q[1] > 0.3 || q[1] < -SIZE.deep) return; if (q[0] > SIZE.end - 1.2 && Math.abs(q[1] - LIFT[1]) < 1.2) walkTo([LIFT[0] - 0.5, LIFT[1]], leave); else walkTo(q); });
  pad.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
  pad.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'walk') C.dist = clamp(C.dist * Math.exp(e.deltaY * 0.0011), 1.6, 7.5); }, { passive: false });
  addEventListener('keydown', keyOn, true); addEventListener('keyup', keyOn, true); addEventListener('blur', blur); pin.onclick = () => near && use(near); $('.sd-out').onclick = leave; $('.sd-quick').onclick = quick;

  function step(dt) {
    let mv = false, want = st.yaw; const s = SPEED * dt, fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), f = (down.has('f') ? 1 : 0) - (down.has('b') ? 1 : 0), r = (down.has('r') ? 1 : 0) - (down.has('l') ? 1 : 0);
    if ((f || r) && !st.auto) {
      st.path = []; st.then = null; const n = Math.hypot(f, r), a = Math.atan2((fx * f - fz * r) / n, (fz * f + fx * r) / n);
      for (const d of [0, 0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(d), nx = st.x + Math.sin(a + d) * s * c, nz = st.z + Math.cos(a + d) * s * c; if (free(nx, nz)) { st.x = nx; st.z = nz; mv = true; break; } } want = a + Math.PI;
    } else if (st.path.length) {
      let left = s; mv = true; while (left > 0 && st.path.length) { const [x, z] = st.path[0], dx = x - st.x, dz = z - st.z, d = Math.hypot(dx, dz); if (d > 0.01) want = Math.atan2(-dx, -dz); if (d <= left) { st.x = x; st.z = z; left -= d; st.path.shift(); } else { st.x += (dx / d) * left; st.z += (dz / d) * left; left = 0; } }
      if (!st.path.length) { if (!leaving) st.auto = false; const t = st.then; st.then = null; t?.(); }
      if (mv && !ptrs.size) C.yaw = turn(C.yaw, want, 1 - Math.exp(-dt * 1.3)); // 눌러서 걸을 때 카메라가 천천히 뒤로 따라옴
    }
    if (mv) walked += s; st.yaw = turn(st.yaw, want, 1 - Math.exp(-dt * 14)); ph += dt * 11 * (mv ? 1 : 0); const k = (step.k = (step.k || 0) + ((mv ? 1 : 0) - (step.k || 0)) * (1 - Math.exp(-dt * 12)));
    me.group.position.set(st.x, 0.01, st.z); me.group.rotation.y = st.yaw; me.body.position.y = k * Math.abs(Math.sin(ph)) * 0.07; me.body.rotation.set(-0.13 * k, 0, k * Math.sin(ph) * 0.05); me.hands?.sway?.(now, k, ph);
  }
  function sitting(dt) { // 앉아서 쓰는 모습
    const s = seats()[seat], yaw = s.dir > 0 ? -Math.PI / 2 : Math.PI / 2; sitK = Math.min(1, sitK + dt / 0.55); const k = ss(sitK); deskPose(me, pose, now); me.group.position.x = st.fx + (s.x - st.fx) * k; me.group.position.z = st.fz + (s.z - st.fz) * k; me.group.position.y *= k; me.group.rotation.y = turn(st.fyaw ?? yaw, yaw, k); if (sitK >= 1) { st.fx = s.x; st.fz = s.z; st.fyaw = yaw; }
  }
  function camera(dt) {
    const tall = cam.aspect < 0.8; let fov = 58, rate = 10;
    if (mode === 'sit') { const s = seats()[seat]; v.set(s.x + s.dir * (tall ? 2.72 : 2.47), tall ? 1.78 : 1.66, s.z + (tall ? 0.85 : 1.05)); w.set(s.x + s.dir * (tall ? -0.08 : -0.23), tall ? 0.9 : 0.98, s.z - (tall ? 0.05 : 0.27)); w.sub(v); const l = w.length(), a = Math.atan2(w.x, w.z) + look.a, b = Math.asin(w.y / l) + look.b; w.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(l).add(v); fov = tall ? 56 : 44; rate = 3.4; me.group.visible = true; }
    else { // 벽을 뚫지 않게 당김
      w.set(st.x, 1.25, st.z); v.set(Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), Math.cos(C.yaw) * Math.cos(C.pitch)); let d = C.dist; const cafe = st.x > 21; for (const [p, q, lo, hi] of [[w.x, v.x, cafe ? 21.25 : 0.75, st.x > 34.7 ? 38.6 : cafe ? 34.7 : 20.35], [w.y, v.y, 0.35, cafe ? 5.1 : 7], [w.z, v.z, -10.3, -0.3]]) { if (q > 1e-3) d = Math.min(d, (hi - p) / q); if (q < -1e-3) d = Math.min(d, (lo - p) / q); } d = Math.max(0.5, d); me.group.visible = d > 0.9; v.multiplyScalar(d).add(w); rate = 14;
    }
    if (soft < 1) { soft = Math.min(1, soft + dt / 2.2); rate *= 0.12 + 0.88 * soft * soft; } const a = 1 - Math.exp(-dt * rate); if (fresh) { eye.copy(v); aim.copy(w); cam.fov = tall && mode === 'walk' ? 66 : fov; fresh = false; } else { eye.lerp(v, a); aim.lerp(w, a); cam.fov += ((tall && mode === 'walk' ? 66 : fov) - cam.fov) * a; } cam.position.copy(eye); cam.lookAt(aim); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function ui(ms) {
    near = null; if (mode === 'walk' && !leaving && !st.auto && !pop() && !busy) { let bd = 1.0; seats().forEach((s, i) => { const at = standAt(s), d = Math.hypot(st.x - at[0], st.z - at[1]); if (d < bd) { const who = mates.of(i); if (who?.guest) return; bd = d; near = { i, who, at: [s.x, who ? 1.75 : 1.25, s.z], act: who ? `${who.nick} 책상에 놓기` : '앉아서 공부하기' }; } }); const d = Math.hypot(st.x - LIFT[0], st.z - LIFT[1]); if (d < 1.5 && walked > 1.5) near = { lift: true, at: [34.9, 1.7, LIFT[1]], act: '광장으로 내려가기' }; }
    const place = mode !== 'sit' && st.x > 21 ? '카페' : '독서실'; if ($('.sd-top b').textContent !== place) $('.sd-top b').textContent = place;
    pin.classList.toggle('on', !!near); if (near) { const t = pin.querySelector('span'); if (t.textContent !== near.act) t.textContent = near.act; v.fromArray(near.at).project(cam); const ok = v.z < 1, W0 = pin.offsetWidth; pin.style.transform = `translate(${clamp((ok ? v.x * 0.5 + 0.5 : 0.5) * innerWidth - W0 / 2, 16, Math.max(16, innerWidth - W0 - 16)).toFixed(1)}px, ${clamp((ok ? 0.5 - v.y * 0.5 : 0.6) * innerHeight, 110, innerHeight - 170).toFixed(1)}px)`; }
    if (mode !== 'sit' || el.classList.contains('touch')) mates.labels(cam, innerWidth, innerHeight, mode === 'sit' ? 7 : 8, mode === 'sit' && touch && cam.aspect < 0.8 ? [100, 200, 110, 90] : null);
    if (ms > noteT) help.classList.add('off'); if (mode === 'sit' && ms - wake > 3200 && !el.querySelector('.sd-more:hover, .sd-more:focus-within') && !pop()) el.classList.remove('touch');
  }
  function size() { const W0 = canvas.clientWidth || innerWidth, H0 = canvas.clientHeight || innerHeight, d = ren.getPixelRatio(); if (d !== pr) ren.setPixelRatio(pr); if (canvas.width !== Math.floor(W0 * pr) || canvas.height !== Math.floor(H0 * pr)) ren.setSize(W0, H0, false); const a = W0 / H0; if (cam.aspect !== a) { cam.aspect = a; } const s = clamp(Math.min(W0 / 1600, H0 / 900), 0.62, 1.4).toFixed(3); if (size.s !== s) { size.s = s; el.style.setProperty('--s', s); pin.style.setProperty('--s', Math.max(0.72, +s)); } return H0; }
  function checkSky() { const q = skyNow(world); if (!sky || moved(sky, q)) { sky = q; const was = light.to; out.change(q.time, q.wx, () => { light = { from: was, to: q.time, k: was === q.time ? 1 : 0 }; lit(); }); } } // 시각·날씨가 바뀌었을 때만 창밖을 다시 찍고, 다 찍히면 방 빛도 같이
  function lit() { lightAt(light.from, light.to, light.k, SUNS, sky.wx === 'cloudy' ? 'snow' : sky.wx); const [a, b, i, c, j] = TINT[light.to]; hemi.color.set(a); hemi.groundColor.set(b); hemi.intensity = i; key.color.set(c); key.intensity = j; }
  function draw(ms) {
    raf = requestAnimationFrame(draw); const gap = ms - last, idle = mode === 'sit' && sitK >= 1 && ms - wake > 4000 && !out?.busy && light.k >= 1; if (idle && gap < 45) return; last = ms; const dt = clamp(gap / 1000, 0, 0.1); now = ms / 1000; const h = size(); // 가만히 앉아 있을 때는 1초에 20번쯤만 그림
    if (!lift) return; blob.visible = me.group.visible && mode !== 'sit';
    if (lift.riding) { if (ready && lift.opening && !room.root.visible) reveal(true); const fov = lift.ride(dt, ready, now, cam.aspect); cam.fov += (fov - cam.fov) * (now ? 1 : 0); cam.position.copy(lift.cam); cam.lookAt(lift.aim); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); blob.position.set(me.group.position.x, 0.02, me.group.position.z); me.tickOutfit?.(now, dt); if (room?.root.visible) dress(ms, h, dt); paint(); drawnOnce = true; return; }
    if (lift.want === 1 && !leaving && cam.position.x < 34.7) lift.want = 0; lift.tick(dt); lift.look(cam.position.x);
    if (mode === 'sit') sitting(dt); else step(dt); if (dead || !room) return; blob.position.set(me.group.position.x, 0.02, me.group.position.z); camera(dt); ui(ms); if (ms - drawn > 250) { drawn = ms; paintClock(); if (!syncing && ready && (ms - syncT > 300e3 || (ms - syncT > 1500 && sign() !== sig))) sync(); }
    if (ms - skyT > 60e3 && !out.busy) { skyT = ms; checkSky(); } if (light.k < 1) { light.k = Math.min(1, light.k + dt / 2.4); lit(); }
    me.tickOutfit?.(now, dt); dress(ms, h, dt); paint();
    slow = !idle && gap > 28 && gap < 500 && !out.busy ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 50 && pr > 1) { slow = 0; pr = 1; }
  }
  const reveal = (on) => { room.root.visible = out.group.visible = barista.group.visible = on; mates.show(on); };
  function dress(ms, h, dt) { barista.body.position.y = Math.sin(now * 1.6) * 0.008; barista.group.visible = cam.position.x > 21; mates.tick(now, dt, cam, mode === 'sit'); out.tick(cam, now, dt, pr * (h / 700)); room.see(cam.position.x); for (const p of room.halos) p.material.uniforms.px.value = (h * pr) / (2 * Math.tan((cam.fov * Math.PI) / 360)); }
  async function warm() { // 문이 열리기 전에 보이는 것을 한 번씩 그려 봄 → 처음 걸을 때 안 버벅임
    await ren.compileAsync(scene, cam); const cull = []; scene.traverse((q) => { if (q.frustumCulled) { cull.push(q); q.frustumCulled = false; } }); const rt = new THREE.WebGLRenderTarget(64, 64, { colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); rt.isXRRenderTarget = true;
    for (const x of [30, 21, 15]) { if (dead) return; const back = [cam.position.clone(), cam.quaternion.clone()]; reveal(true); cam.position.set(x, 2, -6); cam.lookAt(x - 3, 1.5, 0); cam.updateMatrixWorld(); out.tick(cam, 0, 0, 1); room.see(x); for (const q of out.falls) q.visible = true; ren.setRenderTarget(rt); paint(); ren.setRenderTarget(null); reveal(false); cam.position.copy(back[0]); cam.quaternion.copy(back[1]); cam.updateMatrixWorld(); await wait(12); } cull.forEach((q) => { q.frustumCulled = true; }); out.falling(); rt.dispose();
  }
  // 엘리베이터가 올라가는 동안 할 일
  async function prepare() {
    const [r] = await Promise.all([getRoom(), clock.load(), sync()]); if (dead) return; room = r; mates = createMates({ scene, box: $('.sd-tags'), seats: r.seats }); mates.show(false); { const k = clock.run?.seat; setFloor(k != null ? Math.floor(k / SEATS) : roomyFloor()); } room.root.visible = barista.group.visible = false; scene.add(room.root, barista.group);
    const blocks = room.solids.filter((b) => b[1] < 1.3 && b[4] < 2).map((b) => ({ x0: b[0] - MID[0], x1: b[3] - MID[0], z0: b[2] - MID[1], z1: b[5] - MID[1] })); for (const s of [...room.seats, ...room.stools]) blocks.push({ x: s.x - MID[0], z: s.z - MID[1], r: 0.14 });
    const d = DOOR.w / 2 + 0.05; blocks.push({ x0: 20.55 - MID[0], x1: 21.1 - MID[0], z0: -MID[1] + DOOR.z + d, z1: 9 }, { x0: 20.55 - MID[0], x1: 21.1 - MID[0], z0: -9, z1: -MID[1] + DOOR.z - d }, { x0: -18, x1: 0.35 - MID[0], z0: -9, z1: 9 }); W = roomWalk({ half: MID.map(Math.abs), blocks });
    sky = skyNow(world); light = { from: sky.time, to: sky.time, k: 1 }; lit(); out = makeOutside(ren, (shotSrc = plazaShot(world)), touch); out.group.visible = false; scene.add(out.group); await out.first(sky.time, sky.wx); if (dead) return; await warm(); if (dead) return; skyT = performance.now(); ready = true;
  }
  return {
    el, st, C, clock, sit: (i) => sit(i), getUp, openPick, leave, quick, goSeat, get mode() { return mode; }, get painted() { return drawnOnce; }, get seat() { return seat; }, get spot() { return fl * SEATS + seat; }, get mates() { return mates; }, get data() { return data; }, sync, openDesk, setFloor, get room() { return room; }, get out() { return out; }, get cam() { return cam; }, get lift() { return lift; }, checkSky, near: () => ({ src: shotSrc, parts: shotSrc?.near.parts, tris: shotSrc?.near.tris }), info: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles }),
    async run() { // 엘리베이터 → 카페에 내림. 공부하던 중이면 바로 내 자리로
      ren.shadowMap.autoUpdate = false; lift = await createLift({ me, ding: () => playUI('point') }); if (dead) { lift.dispose(); return; } scene.add(lift.root); size(); last = performance.now(); raf = requestAnimationFrame(draw); const job = prepare(); await Promise.race([job.then(() => lift?.done), new Promise((_, no) => job.catch(no))]); if (dead) return;
      const back = !!clock.run; if (back) { o.light(true, 260); await wait(280); if (dead) return; } lift.off(); lift.want = back ? 0 : 1; mode = 'walk'; me.body.position.y = 0; el.classList.add('in');
      if (back) { const r = clock.run; let i = r.seat != null ? r.seat % SEATS : lastSeat(); if (r.seat == null) { if (mates.of(i)) i = Math.max(0, nearFree(i)); await clock.sit(r.kind, r.label, fl * SEATS + i); if (dead) return; } const s = seats()[i]; [st.x, st.z] = standAt(s); sit(i, true); st.fx = s.x; st.fz = s.z; st.fyaw = null; note('공부하던 자리로 돌아왔어요. 시간은 이어서 재고 있어요', 4500); fresh = true; sync(); await wait(60); o.light(false, 420); return; }
      st.x = CAB.stand; st.z = CAB.z + 0.08; st.yaw = Math.PI / 2; st.path = [[33.6, -7.42], [31.6, -7.6]]; eye.copy(cam.position); aim.copy(lift.aim); fresh = false; soft = 0; // 문을 지나 카페로 그대로 걸어 나감
      note(clock.lost ? '확인이 없어서 자리를 비웠어요. 마지막 확인 뒤의 시간은 빠졌어요' : touch ? '바닥을 누르면 걸어가요. 유리문 너머가 독서실이에요' : 'WASD로 걷기. 유리문 너머가 독서실이에요', clock.lost ? 8000 : 6000);
    },
    dispose() {
      if (dead) return; dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', keyOn, true); removeEventListener('keyup', keyOn, true); removeEventListener('blur', blur); clock.dispose(); mates?.dispose(); out?.dispose(); lift?.dispose(); room?.root.removeFromParent(); blob.geometry.dispose(); blob.material.dispose(); pencil.geometry.dispose(); pencil.material.dispose(); ren.setRenderTarget(null); ren.shadowMap.autoUpdate = sm0; ren.shadowMap.needsUpdate = true; ren.info.autoReset = info0; if (ren.getPixelRatio() !== pr0) { ren.setPixelRatio(pr0); } el.remove();
    },
  };
}

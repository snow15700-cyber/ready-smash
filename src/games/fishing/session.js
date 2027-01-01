// 낚시 한 판의 규칙·연출 (시안 fishing.html과 광장이 같이 씀) — docs/dev/fishing.md 8~12장
//   던지기(catch.md 4-1): 꾹 누르는 순간 박자 시작 → 오래 누를수록 멀리(6~18m, TUNE.chargeBeats박에 끝까지), 방향 = 누른 쪽(부채꼴 ±40°), 떼면 던짐
//     박자는 던지기·입질 기다리는 동안에도 드럼·베이스로 가볍게 계속(S.B). 기포(모두가 같은 곳) 가까이면 희귀·전설 ↑
//   입질: 톡(약한 떨림) · 가짜 풍덩(약한 떨림 2~3번)은 참고, 진짜는 찌가 쏙 + '!' + 강한 떨림 → 빨리 누르기
//   줄다리기: 화면 가운데 기본 원에 줄어드는 원이 닿을 때 누르기(박자에 맞춰 연속) → 거리 게이지
//   등급 숨기기: 누구나 일반 리듬으로 시작, 희귀·전설이면 마지막 큰 노트 뒤 "무겁다!" → 리듬이 한 단계씩 올라감. 잡을 때 공개
// createFishing(opt): 장면·카메라는 부르는 쪽 것. 화면 그리기·입력 연결도 부르는 쪽(page.js · ui/fishing.js)
//   opt = { gear: { rod, bob } 낚싯대·찌 아이템(items.md), scene, camera, isOnline(), rainNow(), clock() 서버 시각 ms, canWalk, onEvent(ev), viewH() }
//   onEvent: { k: 'cast', to: [x, z] } · { k: 'bite' } · { k: 'catch', c, cm, grade } · { k: 'miss' } · { k: 'ready' }
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { SEASON_XMAS } from '../../xmas/flag.js';
import { FISH, GRADE, STAGES, TUNE, biteSeq, pickCatch, stageOf, stageRhythm } from './data.js';
import { addPaddle, applyServerCatch, dexOpen, fishCount, modelImage, openDex, ownedPaddles, recordCatch, refreshDex } from './dex.js';
import { ALL_LEGEND_PADDLES, BIG_CM, CATCH, PADDLE_DUP_PIECES, SPECIES, STAND, activeBubbles, aimAngle, bubbleNear, castHeading, clampStand, standGenre, cmOfScore, fishSize, ineName, isNight, landingPoint, luckDice, modelScale, sizeTier, walkStand } from './rules.js';
import { aimFor } from './castPlan.js';
import { PIER, SEA_Y } from '../../campusLayout.js';
import { fishCast, fishFinish, fishSwap } from '../../account.js';
import { QUAL_X, qualityOf } from './market.js';
import { ACH } from '../../achievements.js';
import { makeModel } from './models.js';
import { ITEM, makePaddle, paddleImage } from '../../items.js';
import { breakAt } from '../../breaks.js';
import { audioCtx, audioLag, clockOff, initSound, quietSound, snd, tickSound } from './sound.js';
import { makePhrase, makeSong as newSong, playBeat, playFinish, playMelody, playRelease, rootAt } from './rhythm.js';
import { rodInst } from './rodSound.js';
import { GEAR_SLOT } from './gear.js';
import { makeRodFx } from './rodFx.js';
import { dropGeo, hidePaddle, makeBobber, makeBubbleFx, makeFishModel, makeLine, makeRod, seaHeight, showPaddle } from './world.js';
import { makeWaterSplash } from './splash.js';
import { makeWhaleCatch } from './pingWhale.js';
import { stopEmote, tickEmote } from '../../emotes.js';
import { playEmoteSfx } from '../../audio.js';
import { drawHud, zoomRect } from './hud.js';
import { BEAT } from './beat.js';
import { makeBeatFx } from './beatFx.js';

export { TUNE, openDex, dexOpen, initSound };

export const HOLD_MS = 200; // 이보다 오래 누르고 있으면 '꾹'(기 모으기), 짧으면 '톡'
export function createFishing(opt) {
  const { scene, camera } = opt;
  const isOn = () => !!opt.isOnline?.();
  const rainNow = () => (TUNE.cond === 'rain') || !!opt.rainNow?.();
  const clock = () => (opt.clock ? opt.clock() : Date.now());
  const emit = (ev) => { try { opt.onEvent?.(ev); } catch (e) { console.warn(e); } };
  const zoomCam = new THREE.PerspectiveCamera(30, 1, 0.05, 200); // 찌 확대 창
  const fx = (opt.splashes || makeWaterSplash)(scene); // 🌊 opt.splashes = 예전 물보라와 비교(fishing.html ?splash=old)
  const bubbleFx = makeBubbleFx(scene, fx);
  const beatFx = makeBeatFx(scene); // 주변이 박자를 탐 (시안, ⚙️)

  // 나 (탁구채 대신 낚싯대)
  const me = makeCharacter('#e0333c');
  me.handle.visible = false; me.blade.visible = false;
  me.group.rotation.y = Math.PI; // 바다(+z)를 봄
  scene.add(me.group);
  const line = makeLine(); scene.add(line.line);
  let rod = null, bobber = null, whaleFx = null, inst = null, rodFx = null, extra = [], gearKey = null; // 장착한 낚싯대·찌에 따라 바뀌는 것
  function setGear({ rod: rid = null, bob: bid = null } = {}) { // 옷장에서 바꾸면 다시 만듦 (ui/fishing.js prepare)
    const key = `${rid || ''}|${bid || ''}`; if (key === gearKey) return; gearKey = key;
    if (rod) { rod.ungrip(me.hands); me.group.remove(rod.root); dropGeo(rod.root); for (const o of extra) { scene.remove(o); dropGeo(o); } }
    rod = makeRod(rid); rod.place(0); me.group.add(rod.root);
    rod.root.traverse((o) => { if (o.isMesh) o.userData.keepOp = true; }); // 캐릭터가 반투명해도 낚싯대는 또렷하게
    rod.grip(me.hands); // 양손으로 쥐기 (hands.md 4단계)
    const had = new Set(scene.children);
    bobber = makeBobber(bid); bobber.visible = false; scene.add(bobber);
    whaleFx = rid === 'rod_whale' ? makeWhaleCatch(scene, camera) : null; // 🐋 신화 낚싯대: 잡는 순간 큰 고래 (보기만 — 잡기 연출 길이는 그대로)
    // 🎼 전설 낚싯대의 소리·효과 (items.md 10장): 노래는 자리 그대로, 화음·멜로디·낚시 소리만 낚싯대 악기로. 없으면 원래 소리
    inst = rodInst(rid); rodFx = makeRodFx(scene, rid, camera);
    extra = scene.children.filter((o) => !had.has(o)); // 다음에 바꿀 때 치울 것 (찌 · 효과)
  }
  setGear(opt.gear);
  const seaNow = (x, z) => seaHeight(x, z, S.now);
  const instOn = () => (inst && TUNE.rodSnd ? inst : null), gfx = () => (TUNE.rodFx ? rodFx : null);
  const makeSong = (...a) => Object.assign(newSong(...a), { inst: instOn() });
  const root = () => (S.R?.song ? rootAt(S.R.song, Math.floor((nowS() - S.R.base - S.R.t0) / S.R.spb)) : S.B ? rootAt(S.B.song, Math.floor((nowS() - S.B.base) / S.B.spb)) : 45); // 지금 화음의 근음
  const sfx = (k, ...a) => { const f = instOn()?.sfx[k]; if (f) f(...a, root()); else snd[k](...a); };

  // ── 상태
  const S = {
    mode: 'ready', camLook: new THREE.Vector3(), t: 0, now: 0, holding: false, standX: 13, standZ: STAND.z, walk: 0,
    charge: null, chargeV: 0, B: null, power: 0, hint: null, aim: 0, // charge = 기 모으는 중 { t0, key(스페이스로), full } · aim = 방향(던지기 전에도 남아 있음 — 스페이스는 이쪽으로)
    turn: 0, face: Math.PI, op: 1, follow: null, // turn = 찌 쪽으로 튼 각 · follow = 걸어가는 중(광장 캐릭터를 카메라가 따라감) { h: 바라볼 쪽 }
    cam: { h: 0, yaw: 0, pitch: 0 }, // 카메라가 보는 쪽(부드럽게 따라감) + 끌어서 둘러본 만큼
    cast: null, bob: new THREE.Vector3(), dip: 0, dipV: 0, bobLanded: false, near: 0,
    seq: [], evI: -1, ev: null, nextEv: 0, calm: 0, alertT: -1,
    fish: null, stage: 0, size: null, grade: '', R: null, land: null, result: null, model: null,
    rodPitch: -0.95, rodPitchV: 0, bend: 0, camK: 0, rodKick: 0, hitstop: 0, slow: 0, shake: 0, zshake: 0, flash: 0, cutin: null, stamp: null,
    texts: [], judge: null, bubbles: [], bubbleNote: null, seenBubbles: new Set(),
  };
  // 던지는 쪽 (13-3 🐞 고침): 앞 판 = 남쪽 · 서쪽 팔 = 서쪽 · 동쪽 팔 = 동쪽 바다. at(r, f) = 내 자리에서 오른쪽 r · 앞으로 f 만큼 간 곳
  const head = () => castHeading(S.standX, S.standZ);
  const dir = () => head() + S.turn; // 몸·카메라가 보는 쪽 = 던지는 쪽에서 찌 쪽으로 조금 튼 것
  const at = (r, f, h = dir()) => { const fx = Math.sin(h), fz = Math.cos(h); return [S.standX - fz * r + fx * f, S.standZ + fx * r + fz * f]; };
  const yawQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const turnToSea = (o) => { const h = dir(); if (h) o.quaternion.premultiply(yawQ.setFromAxisAngle(UP, h)); }; // 남쪽 기준으로 돌린 것을 던지는 쪽으로
  // 디버그: 리듬 없이 바로 잡기 연출 (점검·스크린샷용). 이름은 점검 스크립트가 씀
  const fakeRhythm = () => ({ perfects: 6, hits: 6, misses: 0, slack: 0, dist: 0, tilt: 0, bump: 0, reel: 0, notes: [], base: nowS(), t0: 0, spb: 0.6, side: 1 });
  const fakeCast = () => { // 준비 → 가운데로 바로 던진 것처럼 + 물고기·크기 정하기
    const p = landingPoint(S.standX, 0, 0.5, S.standZ);
    S.bob.set(p.x, 0, p.z); S.bobLanded = true;
    S.fish = pickCatch(0, catchCtx()); S.size = rollSize(); S.grade = 'Perfect';
    return p;
  };
  const dbg = {
    S, TUNE, openDex,
    // landNow = 던진 뒤(입질 기다리는 중) 바로 잡기 — 서버 연결 점검용
    landNow: () => { if (S.mode !== 'wait' || !S.fish) return false; S.size = S.srvSize || rollSize(); S.grade = 'Perfect'; S.R = fakeRhythm(); startLand(); return true; },
    online: () => isOn(),
    catchNow: () => { if (S.mode !== 'ready') return; fakeCast(); S.R = fakeRhythm(); startLand(); },
    fightNow: () => { if (S.mode !== 'ready') return; const p = fakeCast(); S.cast = { to: new THREE.Vector3(p.x, 0, p.z) }; startRhythm(); },
    // 시안 ⚙️ '단계 바로 시험': 그 등급 물고기로 그 단계 줄다리기를 바로 시작 (희귀·전설 리듬을 처음부터 해 보기)
    fightAt: (stage) => {
      if (S.mode !== 'ready') return false;
      initSound();
      const p = fakeCast(), list = SPECIES.filter((f) => f.grade === STAGES[stage]);
      if (list.length) S.fish = list[Math.floor(Math.random() * list.length)];
      S.cast = { to: new THREE.Vector3(p.x, 0, p.z) };
      startRhythm(stage);
      return true;
    },
    hit: () => pressNote(),
    stageUp: () => S.mode === 'fight' && S.stage < 2 && stageUp(),
    cast: (aim = 0, power = 0.5) => { initSound(); castTo(aim, power); },
    rt: () => (S.R ? nowS() - S.R.base : 0),
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const DECK = PIER.y + 0.04;
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* 진동 없음 */ } };

  // 기록은 도감(dex.js: 손님은 이 브라우저에, 로그인은 서버 도감만). 조건 물고기: 실제 쉬는 시간·밤(한국 시각 19~6시), 비는 ⚙️로만 시험
  // 로그인돼 있으면(같은 브라우저에서 게임에 로그인) 서버가 정함: 던질 때 fishCast → 잡거나 놓치면 fishFinish (28_fishing.sql)
  let castSeq = 0;
  function adoptServer() { // 던질 때 서버가 정한 것 → 이번 물고기
    const c = S.srv;
    if (!c) return false;
    if (c === 'fail') { S.fish = pickCatch(S.near, catchCtx()); S.srvSize = null; S.offCatch = true; return true; } // 서버가 안 되면 이번 한 번은 이 브라우저에서 (서버 도감·가방엔 안 남음 → 결과 카드에 알림)
    S.castId = c.id; S.near = c.near;
    S.fish = c.kind === 'paddle' ? { kind: 'paddle', id: c.item, name: ALL_LEGEND_PADDLES.find(([x]) => x === c.item)?.[1] || c.item, grade: 'rare', emoji: '🏓', dup: !!c.dup } : CATCH[c.item];
    const s = c.s != null ? +c.s : +c.cm; // s = 크기 점수(배율 × 50). 옛 서버(34 전)는 cm = 점수
    S.srvSize = c.kind === 'fish' ? { cm: +c.cm, s } : { cm: 0, s: 0 };
    return true;
  }
  // ⚙️ 크기 시험 (로그인 안 했을 때만): 'random' | 고정 점수(보통 50 = 1배). 서버 없을 때도 초보자 행운 주사위(이 브라우저 도감 기준)
  const rollSize = () => {
    const id = S.fish?.kind === 'fish' ? S.fish.id : null;
    if (TUNE.size !== 'random') { const s = +TUNE.size; return { cm: cmOfScore(id, s), s }; }
    return fishSize(id, luckDice({ caught: fishCount(), dayN: Infinity }));
  };
  function catchCtx() {
    const c = TUNE.cond;
    return { owned: ownedPaddles(), genre: TUNE.genre, cond: c === 'auto' ? { break: !!breakAt(), night: isNight(Date.now()), rain: false, xmas: SEASON_XMAS } : { [c]: true } };
  }

  // ── 글자·판정
  function say(txt, opt = {}) { S.texts.push({ txt, t: 0, life: opt.life ?? 0.9, size: opt.size ?? 34, color: opt.color ?? '#fff', at: opt.at ? opt.at.clone() : null, sx: opt.sx, sy: opt.sy, zoom: opt.zoom, shake: opt.shake ?? 0, rise: opt.rise ?? 40 }); }
  function judge(txt, color = '#fff', sub = '') { S.judge = { txt, color, sub, t: 0 }; }
  const bobAbove = (h = 0.6) => S.bob.clone().add(new THREE.Vector3(0, h, 0));

  // ── 조작: 꾹 누르기(기 모으기) → 떼면 던지기 · 입질·리듬은 누르는 순간 press · 톡·끌기를 가르는 것은 부르는 쪽(ui/fishing.js·page.js, HOLD_MS)
  const nowS = () => performance.now() / 1000;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function press(p = {}) {
    initSound();
    if (S.holding) return;
    S.holding = true;
    if (S.mode === 'wait') pressWait();
    else if (S.mode === 'fight') pressNote();
    else if (p.key) charge(null, null, true);
  }
  function release(key = false) {
    S.holding = false;
    if (S.mode === 'fight') releaseNote();
    if (S.charge && S.charge.key === key && S.mode === 'ready') { chargeNow(); S.charge = null; castTo(S.aim, S.power); }
  }
  // 누르다가 취소(휴대폰 제스처·창 밖으로): 던지지 않고 박자도 멈춤
  function cancel() { S.holding = false; if (S.mode === 'fight') releaseNote(); if (S.charge) { S.charge = null; S.power = 0; if (S.mode === 'ready') S.B = null; } }
  // 지금 던져도 되나: 던지기 전, 또는 결과 카드가 뜨고 0.7초 뒤(리듬을 두드리던 손에 바로 던져지지 않게 · 🎒 넣을지 물어보는 중엔 안 됨)
  const canCast = () => !S.follow && !S.charge && (S.mode === 'ready' || (S.mode === 'result' && S.t > 0.7 && !(S.result?.swap && S.result.swap.state !== 'done')));
  // 기 모으기 시작 (px, py = 누른 화면 점 → 그쪽으로 · 스페이스는 지금 방향 그대로, ←→로 바꿈)
  function charge(px, py, key = false) {
    if (!canCast()) return false;
    if (S.mode === 'result') toReady();
    S.charge = { t0: nowS(), key, full: false }; S.power = 0; S.hint = null;
    if (!key) S.aim = aimScreen(px, py);
    inst?.warm(); startBeatClock(); sfx('charge', 0);
    return true;
  }
  function chargeTo(px, py) { if (S.charge && !S.charge.key) S.aim = aimScreen(px, py); }
  // 화면의 그 점이 가리키는 쪽 → 부채꼴 −1 ~ 1 (바다면 그 점, 하늘·발밑이면 그 방향 먼 바다)
  const aimRay = new THREE.Raycaster(), aimNdc = new THREE.Vector2();
  function aimScreen(px, py) {
    camera.updateMatrixWorld();
    aimRay.setFromCamera(aimNdc.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera);
    const o = aimRay.ray.origin, d = aimRay.ray.direction, t = d.y < -0.02 ? (SEA_Y - o.y) / d.y : 60;
    let x = o.x + d.x * t, z = o.z + d.z * t;
    if (Math.hypot(x - S.standX, z - S.standZ) < 5) { x = S.standX + d.x * 60; z = S.standZ + d.z * 60; }
    return aimFor(S.standX, S.standZ, x, z).aim;
  }
  // 세기 = 누른 박 수 ÷ TUNE.chargeBeats (박자 시계로 셈 — 4박이면 4박째에 끝까지). 끝에 닿으면 '최대!'
  function chargeNow() {
    const C = S.charge; if (!C || !S.B) return;
    const beats = (nowS() - C.t0) / S.B.spb;
    S.power = clamp(beats / (TUNE.chargeBeats || 4), 0, 1);
    if (S.power >= 1 && !C.full) { C.full = true; sfx('chargeFull'); buzz(30); say('최대!', { sx: 0.5, sy: 0.44, size: 36, color: '#ff6a3a', life: 0.7, shake: 3 }); }
  }
  // 톡 누른 바다 (x, z) 쪽으로 돌아서기 (던지지는 않음)
  function turnTo(x, z) { S.aim = aimFor(S.standX, S.standZ, x, z).aim; S.turn = turnOf(S.aim); }
  const turnOf = (aim) => aimAngle(S.standX, S.standZ, aim) * (innerWidth < (opt.viewH?.() || innerHeight) ? 0.9 : 0.6); // 옆으로 던지면 몸·카메라도 그쪽으로 (세로 화면은 폭이 좁아서 거의 다)
  const hint = (txt) => { S.hint = { txt, t: 0 }; }; // 아래 안내 글을 잠깐 바꿈
  // 결과 카드 위를 눌렀나 (화면 좌표, hud.js가 자리를 적어 둠)
  const onCard = (x, y) => { const c = S.mode === 'result' && S.result?.card; return !!c && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h; };
  // 끌어서 둘러보기 (던지기 전·결과 카드·걷는 중, 광장처럼 화면을 잡아끄는 방향): 던지면 저절로 바다 쪽으로 돌아옴 (PC에서 오른쪽을 누르고 있는 동안 S.looking = 안 돌아옴)
  function look(dx, dy) { S.cam.yaw = wrap(S.cam.yaw + dx * 0.006); S.cam.pitch = clamp(S.cam.pitch - dy * 0.004, -0.3, 0.9); }

  // ── 던지기 전부터 흐르는 박자: 누르는 순간이 첫 박. 기 모으기·던지기·입질 기다리는 동안 드럼·베이스만 가볍게.
  //   곡은 일반 리듬(고등어 BPM) — 등급은 숨기니까 누구나 같게. 줄다리기가 시작되면 그쪽 음악이 이어받음(S.B = null)
  function startBeatClock() {
    const song = makeSong(stageRhythm(0)), ac = audioCtx(); // 장르가 있으면 그 장르 음악·빠르기 (13-3)
    S.B = { song, spb: 60 / song.bpm, base: nowS(), sched: 0, lastBeat: -1, pulse: 0, aOff: ac ? clockOff() : 0 };
  }
  function tickBeatClock(rdt) {
    const B = S.B, rt = nowS() - B.base, lag = audioLag();
    while (B.sched * B.spb < rt + 0.25 + lag) { playBeat(B.song, B.sched, B.aOff + B.base + B.sched * B.spb - lag, B.spb, 0, true); B.sched++; }
    const beat = Math.floor(rt / B.spb + 1e-6);
    if (beat !== B.lastBeat) {
      B.lastBeat = beat; B.pulse = 1;
      BEAT.n = beat + 90000; BEAT.pulse = 1; BEAT.accent = beat % 4 === 0; BEAT.side = -BEAT.side;
      S.rodKick = Math.max(S.rodKick, S.charge ? 0.25 : 0.12);
      if (S.charge && beat > 0 && !S.charge.full) sfx('charge', Math.min(1, beat / (TUNE.chargeBeats || 4))); // 기 모으는 동안 박마다 한 음씩 올라감
    }
    B.pulse = Math.max(0, B.pulse - rdt / (B.spb * 0.5));
    BEAT.on = true; BEAT.spb = B.spb; BEAT.phase = (rt / B.spb) % 1;
  }

  // ── 던지기
  function castTo(aim, power) {
    if (S.mode !== 'ready') return;
    S.charge = null; S.aim = aim; S.power = power;
    S.turn = turnOf(aim);
    if (!S.B) startBeatClock(); // 디버그로 바로 던져도 박자는 흐르게
    const p = landingPoint(S.standX, aim, power, S.standZ);
    const tier = power < 0.34 ? 0 : power < 0.72 ? 1 : 2; // 글자·소리용
    const to = new THREE.Vector3(p.x, 0, p.z);
    const from = rod.tip.getWorldPosition(new THREE.Vector3());
    S.cast = { from, to, dur: 0.55 + power * 0.3, aim, power };
    S.near = bubbleNear(p.x, p.z, S.bubbles); // 던지는 순간 기포 가까운지
    S.srv = null; S.castId = null; S.srvSize = null; S.offCatch = false;
    if (isOn()) { const id = ++castSeq; fishCast(S.standX, aim, power, rainNow(), S.standZ, () => id === castSeq && (S.mode === 'cast' || S.mode === 'wait')).then((c) => { if (id === castSeq) S.srv = c || 'fail'; }); }
    setMode('cast');
    emit({ k: 'cast', to: [p.x, p.z] });
    S.rodPitch = 0.35; S.rodPitchV = -9;
    sfx('swing'); gfx()?.cast(S.cast.dur); if (power > 0.6) S.shake = 4 + power * 4;
    say(['살짝', '휙!', '휘익—!'][tier], { sx: 0.5, sy: 0.62, size: 28 + tier * 6, life: 0.6 });
  }
  function setMode(m) { S.mode = m; S.t = 0; }

  function startWait() {
    setMode('wait');
    S.w0 = nowS(); // 입질 시계 = 진짜 시계 (17장: 박자와 맞아야 해서 — 느린 PC에서 프레임 dt가 잘려도 안 어긋나게)
    S.bobLanded = true; S.dip = 0; S.dipV = 0;
    S.fish = isOn() ? null : pickCatch(S.near, catchCtx()); // 로그인: 서버 답이 오면 정해짐 (tickWait)
    S.seq = biteSeq(S.fish); S.evI = -1; S.ev = null; S.calm = 0; S.alertT = -1;
    S.nextEv = onBeat(rnd(1.4, 2.4));
    const y = seaHeight(S.bob.x, S.bob.z, S.now);
    fx.burst(S.bob.x, y, S.bob.z, 8, 0.45); snd.land();
    say('퐁', { at: bobAbove(0.9), size: 26, life: 0.6 });
    if (S.near) say(S.near === 2 ? '🫧 기포 바로 위!' : '🫧 기포 근처', { sx: 0.5, sy: 0.3, size: 30, color: '#bff3ff', life: 1.4 });
  }

  // 17장(11/27 사용자 확정): 입질도 박자 위에 — 원하는 기다림(초) 뒤의 다음 박 시각을 S.t 기준으로 돌려줌
  //   입질 시각은 모두 wt() = 기다리기 시작부터 잰 진짜 시계. 박자 시계가 없으면 그냥 d초 뒤
  const wt = () => nowS() - S.w0;
  function onBeat(d) {
    const B = S.B; if (!B) return wt() + d;
    const k = Math.ceil((S.w0 + wt() + d - B.base) / B.spb - 1e-6);
    return B.base + k * B.spb - S.w0;
  }
  // 입질: 톡(약한 떨림 1번) · 가짜 풍덩(약한 떨림 2~3번, 반 박 간격) · 진짜(쏙 잠기고 '!' + 강한 떨림) — 모두 박 위에서 시작
  function nextEvent() {
    S.evI++;
    const kind = S.seq[S.evI], st = wt(), half = S.B ? S.B.spb / 2 : 0.17;
    if (kind === 'tok') S.ev = { kind, st, hits: [st], end: st + 0.45 };
    else if (kind === 'fake') { const n = Math.random() < 0.5 ? 2 : 3; S.ev = { kind, st, hits: Array.from({ length: n }, (_, i) => st + i * half), end: st + n * half + 0.4 }; }
    else S.ev = { kind, st, end: st + TUNE.good };
    S.ev.done = 0;
  }
  function tickWait() {
    if (dbg.hold) return; // 점검용: 입질 멈춤
    if (!S.fish && !adoptServer()) { S.nextEv = Math.max(S.nextEv, onBeat(0.3)); return; } // 서버 답 기다리는 동안 입질 안 함
    const t = wt(), E = S.ev;
    if (!E && t >= S.nextEv) return nextEvent();
    if (!E) return;
    if (E.kind === 'real') {
      if (!E.fired) {
        E.fired = true; S.alertT = 0;
        snd.alert(); buzz(220);
        S.shake = 9; S.zshake = 14;
        const y = seaHeight(S.bob.x, S.bob.z, S.now);
        fx.burst(S.bob.x, y, S.bob.z, 14, 0.7, true); // 낮게: 찌 확대 창에서 잠기는 찌를 안 가리게
      }
      if (t > E.end) fail('late');
      return;
    }
    while (E.done < E.hits.length && t >= E.hits[E.done]) { // 약한 떨림 하나
      E.done++;
      S.dipV += E.kind === 'tok' ? 2.2 : 3;
      S.zshake = Math.max(S.zshake, 4);
      if (E.kind === 'tok') { snd.tok(); buzz(15); say('톡', { zoom: true, size: 26, color: '#e8f6ff', life: 0.5 }); }
      else { snd.wiggle(); buzz(18); if (E.done === 1) say('꿈틀꿈틀', { zoom: true, size: 24, color: '#ffe9a8', life: 0.7 }); }
    }
    if (t >= E.end) { S.calm++; say('참기 ✨', { zoom: true, size: 20, color: '#ffe14a', life: 0.7, rise: 25 }); S.ev = null; S.nextEv = onBeat(rnd(0.9, 1.8)); }
  }
  function pressWait() {
    const E = S.ev;
    if (E && E.kind === 'real' && E.fired) {
      const rt = wt() - E.st;
      return hook(rt <= TUNE.perfect ? 'Perfect' : 'Good', rt);
    }
    if (!E && S.evI < 0 && S.t < 0.5) return; // 막 '퐁' 떨어진 순간의 누름(두 번 톡)은 봐줌 — 입질은 1.4초 뒤부터
    if (E || S.evI >= 0) return fail('fooled');
    fail('early');
  }

  // ── 챔질 → 리듬 줄다리기
  function hook(g, rt) {
    S.grade = g;
    S.size = S.srvSize || rollSize();
    S.hitstop = 0.06; S.shake = 12; S.flash = g === 'Perfect' ? 0.7 : 0.4; S.rodKick = 1; S.alertT = -1;
    sfx('hook', g); gfx()?.hook(S.bob); buzz(60);
    const col = g === 'Perfect' ? '#ffb02e' : '#7fe3a0';
    judge(g === 'Perfect' ? 'PERFECT!' : 'GOOD', col, `${rt.toFixed(2)}초`);
    say('탁!', { at: bobAbove(1), size: 52, color: col, life: 0.6, shake: 5 });
    fx.burst(S.bob.x, seaHeight(S.bob.x, S.bob.z, S.now), S.bob.z, 22, 1);
    startRhythm();
    emit({ k: 'hook', g });
  }

  // 리듬 (fishing.md 8장): 박자·패턴·음악은 rhythm.js가 한 마리마다·구절(4마디)마다 새로 조립 (반복 안 되게)
  // 시간은 진짜 시계(performance.now)로 잼 — 음악(오디오 시각)과 어긋나지 않고, 누른 순간을 정확히 잼.
  // 원은 2박 동안 줄어듦(마지막 큰 노트는 3박). 거리 게이지 0~100, 60에서 시작: Good·Perfect 똑같이 −g · Miss +m
  // (11/26 사용자 확정: 길이는 '시간'으로 — 단계마다 secs초 동안 나올 노트를 다 맞추면 마지막 큰 노트.
  //  Perfect는 빨리 끝내지 않고 연출만 더 좋게. m = 처음부터 missOut번 놓치면 도망). 0 = 잡음 · 100 = 도망
  const rtNow = () => nowS() - S.R.base;
  // stage: 0 일반 · 1 희귀 · 2 전설 단계. 단계마다 그 등급의 박자·노트 수·음악(새 조)으로 새로 시작.
  // 두 번째 단계부터는 거리 50에서 (처음 60보다 덜 가혹하게 — 사용자 확정 11/25)
  function startRhythm(stage = 0) {
    setMode('fight');
    const B = stage === 0 ? S.B : null; S.B = null; // 기다리는 동안의 가벼운 박자 → 줄다리기가 같은 곡·같은 박자로 이어받음 (17장)
    const prev = S.R;
    S.stage = stage;
    const f = stageRhythm(stage), song = B ? B.song : makeSong(f, Math.random, prev?.song.key);
    const spb = B ? B.spb : 60 / song.bpm;
    // 단계가 오를 때: 0.3초 + 새 단계 음악만 먼저 들려줌(17장, 11/27 사용자 확정: 일반→희귀 4박 · 희귀→전설 8박 — 예전 2박), "무겁다!"는 짧게 겹침
    const lead = stage === 0 ? 0.5 : 0.3, intro = stage === 2 ? 8 : 4;
    const dist = stage === 0 ? 60 : 50, secs = S.fish?.kind === 'junk' ? 3 : f.secs; // 잡동사니는 짧게 (3초쯤)
    S.R = {
      song, spb, base: nowS(), t0: lead + intro * spb, intro, // 첫 노트 구절의 첫 박 (그 전 intro박은 음악만 — 들어가는 마디)
      queue: [], phrases: 0, notes: [], dist, g: 1, m: (100 - dist) / f.missOut, lastBeat: -99, sched: -intro, pulse: 0, pulseAmp: 1, side: 1, pcombo: prev ? prev.pcombo : 0, pbest: prev ? prev.pbest : 0, // Perfect 연속은 한 마리 동안 이어짐 ('무겁다!'로 단계가 올라가도 — 일렉기타 해금 25연속, items.md 4장)
      heat: prev ? prev.heat : 0, heatV: prev ? prev.heatV : 0, heatL: prev ? prev.heatL : 0, // 음악 달아오름(16장 C): 계속 맞춘 정도 — 단계가 올라가도 이어짐
      hits: prev ? prev.hits : 0, perfects: prev ? prev.perfects : 0, misses: prev ? prev.misses : 0,
      fin: null, aOff: 0, bump: 0, tilt: 0, reel: 0, slack: 0, burst: null, shown: prev ? prev.shown : undefined,
    };
    const ac = audioCtx(); if (ac) S.R.aOff = clockOff();
    if (B) { // 같은 박자 그대로: 첫 노트 = 지금부터 2박 넘게 뒤의 반 마디(짝수 박) — 박이 끊기지 않고, 다음 박부터 음악이 꽉 참(화음·멜로디)
      const c = (nowS() - B.base) / spb, F = Math.ceil((c + 2) / 2) * 2;
      Object.assign(S.R, { base: B.base, aOff: B.aOff, t0: F * spb, intro: F, sched: B.sched - F, lastBeat: B.lastBeat - F });
    }
    // g: 이번 패턴에서 secs초 안에 나오는 노트 수(N)를 세어, N번 맞추면 거리가 g만큼 남게 → 다음이 마지막 큰 노트
    const R = S.R;
    while (!R.queue.length || R.queue[R.queue.length - 1].beat * spb < secs) pushPhrase(R);
    const N = Math.max(3, R.queue.filter((q) => q.beat * spb < secs).reduce((a, q) => a + (q.len ? 2 : 1), 0)); // 긴 노트는 시작·끝 두 번 판정
    R.g = dist / (N + 1);
    fillQueue();
    // 맞출 때 물 위로 살짝 튀는 물고기 = 아직 무슨 물고기인지 모르게 검은 그림자. 단계가 오를수록 크게
    if (S.model) scene.remove(S.model);
    S.model = shadowFish ||= makeShadowFish(); S.model.visible = false; S.model.scale.setScalar(Math.max(0.7 + stage * 0.4, S.fish?.kind === 'fish' && S.size ? modelScale(S.size.s) * 0.8 : 0)); scene.add(S.model); // 큰 놈은 그림자도 큼
  }
  // 모형은 한 번 만든 걸 다시 씀(잡을 때마다 새로 만들면 무늬·재료가 GPU 메모리에 쌓임). 위치·크기·회전은 쓸 때마다 다시 정함
  let shadowFish = null;
  const models = new Map(); // 'fish:<id>' · 'paddle:<id>' → 모형 (종류가 33개뿐)
  const cachedModel = (key, make) => { if (!models.has(key)) models.set(key, make()); return models.get(key); };
  function makeShadowFish() {
    const m = makeFishModel(FISH.mackerel), mat = new THREE.MeshStandardMaterial({ color: 0x1b2a3a, roughness: 0.6 });
    m.traverse((o) => { if (o.isMesh) o.material = mat; });
    return m;
  }
  // 마지막 큰 노트를 맞췄는데 아직 더 높은 등급: "끝인 줄 알았는데!" → 줄이 확 풀리며 다음 단계
  const HEAVY = [null, { txt: '❗ 무겁다!', sub: '아직 안 끝났어!' }, { txt: '‼ 엄청 무겁다!!', sub: '보통 놈이 아니야…' }];
  function stageUp() {
    const next = S.stage + 1;
    snd.runLine(); buzz([40, 30, 40, 30, 120]);
    S.shake = 16; S.rodKick = -1; S.rodPitchV -= 8; S.hop = null;
    S.cutin = { t: 0, ...HEAVY[next], color: GRADE[STAGES[next]].color, dur: 0.6, dim: 0.12 };
    startRhythm(next);
    S.R.reel = -1; S.R.slack = 1.2; S.R.tilt = 1;
  }
  const beatT = (b) => S.R.t0 + b * S.R.spb;
  // 음악 달아오름(16장 C 1단계): 맞춘 노트(Good 1 · Perfect 1.5)가 쌓일수록 악기가 한 겹씩 — 3 → 1겹, 7 → 2겹, 12 → 3겹.
  // 놓치면 한 겹 아래 문턱으로 내려감. 숫자는 화면에 안 보임(8장 '콤보 없음' 그대로) — 귀로만
  const HEAT_AT = [3, 7, 12];
  const heatLayers = (h) => HEAT_AT.filter((x) => h >= x).length;
  function heatAdd(R, p) { R.heat = Math.min(16, R.heat + (p ? 1.5 : 1)); }
  function heatMiss(R) { const l = heatLayers(R.heat); R.heat = l >= 2 ? HEAT_AT[l - 2] : 0; }
  function pushPhrase(R) { for (const x of makePhrase(R.song)) R.queue.push({ beat: R.phrases * 16 + x.b, len: x.len }); R.phrases++; }
  function fillQueue() { // 앞으로 2구절치 노트 시각을 늘 준비
    const R = S.R;
    while (R.queue.length < 12) pushPhrase(R);
  }
  // 아직 판정 안 된 횟수 (긴 노트 = 시작 + 끝)
  const pendingOf = (R) => R.notes.reduce((a, n) => a + (!n.res ? (n.len ? 2 : 1) : n.len && !n.tail ? 1 : 0), 0);
  function tickRhythm(rdt) {
    const R = S.R, rt = rtNow(), spb = R.spb;
    // 음악: 0.25초 앞까지 박마다 미리 걸어 둠 (오디오 시각). 소리가 늦게 들리는 만큼(lag) 먼저 틀어서 들리는 박 = 원이 닿는 순간
    const lag = audioLag();
    while (beatT(R.sched) < rt + 0.25 + lag) { playBeat(R.song, R.sched, R.aOff + R.base + beatT(R.sched) - lag, spb, TUNE.heat ? heatLayers(R.heat) : 0); R.sched++; }
    // 노트 내보내기 (마지막 큰 노트를 기다리는 동안은 멈춤)
    if (!R.fin) {
      fillQueue();
      while (R.queue.length) {
        const q = R.queue[0], t = beatT(q.beat);
        if (t < rt + 0.05) { R.queue.shift(); continue; } // 이미 지난 박(큰 노트를 놓친 뒤)
        const pending = pendingOf(R);
        const fin = R.dist - R.g * pending <= R.g * 1.02;
        const appr = (fin ? 3 : 2) * spb;
        if (t - appr > rt) break;
        R.queue.shift();
        const len = fin ? 0 : q.len || 0; // 마지막 큰 노트는 늘 '톡'
        const n = { t, beat: q.beat, appr, res: null, fin, len, tEnd: len ? beatT(q.beat + len) : 0, tail: null };
        R.notes.push(n);
        if (len && !R.holdTip) { R.holdTip = true; say('꾹 누르고 바깥 원에서 떼기!', { sx: 0.5, sy: 0.3, size: 26, color: '#d9c2ff', life: spb * 3, rise: 0 }); }
        if (fin) { R.fin = n; say('마지막!', { sx: 0.5, sy: 0.4, size: 40, color: '#ffd23a', life: spb * 2, rise: 0, shake: 2 }); break; }
      }
    }
    // 박자: 기본 원·낚싯대 '두근' (소리는 음악이 냄)
    const beat = Math.floor((rt - R.t0) / spb + 1e-6);
    if (rt >= R.t0 - R.intro * spb && beat !== R.lastBeat) {
      R.lastBeat = beat;
      R.pulse = 1; R.pulseAmp = ((beat % 4) + 4) % 4 === 0 ? 1.6 : 1; S.rodKick = Math.max(S.rodKick, 0.2); // 마디 첫 박은 더 세게
      BEAT.n = beat + S.stage * 10000; BEAT.pulse = 1; BEAT.accent = R.pulseAmp > 1; BEAT.side = -BEAT.side; // 주변 박자 (beat.js)
      if (beat === -2 && S.stage === 0) say('준비', { sx: 0.5, sy: 0.4, size: 34, life: spb * 0.9, rise: 0 });
      if (beat === -1 && S.stage === 0) say('시작!', { sx: 0.5, sy: 0.4, size: 34, life: spb * 0.9, rise: 0 });
    }
    R.pulse = Math.max(0, R.pulse - rdt / (spb * 0.5));
    BEAT.on = rt >= R.t0 - R.intro * spb; BEAT.spb = spb; BEAT.phase = (((rt - R.t0) / spb) % 1 + 1) % 1;
    R.press = Math.max(0, (R.press || 0) - rdt / 0.18);
    // 색 달아오름(16장 C 2단계): 겹 수(0~3)를 부드럽게 따라가는 값 R.heatV — hud.js가 원 둘레·화면 가장자리 빛으로 그림
    const hl = TUNE.heatC ? heatLayers(R.heat) : 0;
    if (hl > (R.heatL || 0)) R.heatFlash = 1; // 한 겹 올라가는 순간 원에서 빛 고리가 퍼짐
    R.heatL = hl; R.heatV = (R.heatV || 0) + (hl - (R.heatV || 0)) * Math.min(1, rdt * (hl > (R.heatV || 0) ? 6 : 2.5)); // 오를 땐 빨리, 식을 땐 천천히
    R.heatFlash = Math.max(0, (R.heatFlash || 0) - rdt / 0.6);
    for (const n of R.notes) if (!n.res && rt > n.t + TUNE.noteG) noteResult(n, 'Miss');
    if (R.hold && rt > R.hold.tEnd + TUNE.noteG) tailResult(R.hold, 'Good', TUNE.noteG); // 끝 원을 지나도 꾹 — 늦게 뗀 걸로 (Good)
    R.notes = R.notes.filter((n) => !n.res || (n.len && !n.tail) || rt - n.at < 0.5);
    // 손맛 연출 줄어들기
    R.bump = Math.max(0, R.bump - rdt * 8); R.tilt *= 1 - Math.min(1, rdt * 4); R.reel *= 1 - Math.min(1, rdt * 3); R.slack = Math.max(0, R.slack - rdt * 1.5);
    if (R.burst) { R.burst.t += rdt; if (R.burst.t > 0.5) R.burst = null; }
    if (R.dist >= 100) fail('far');
  }
  function pressNote() {
    const R = S.R; if (!R) return;
    const rt = rtNow();
    let near = null, bd = 1e9;
    for (const n of R.notes) if (!n.res) { const d = Math.abs(rt - n.t); if (d < bd) { bd = d; near = n; } }
    R.press = 1; // 판정과 상관없이 누른 순간 기본 원이 '꾹' (hud.js)
    if (!near || bd > 0.25) { snd.tap(); return; } // 노트가 멀면 무시 (마구 눌러도 손해·이득 없음) — 작은 '톡'만
    noteResult(near, bd <= TUNE.noteP ? 'Perfect' : bd <= TUNE.noteG ? 'Good' : 'Miss', rt - near.t);
  }
  // 발라드 긴 노트(13-3): 시작을 맞추면 꾹 누르는 중(R.hold) → 끝 원에서 떼면 한 번 더 판정. 너무 일찍 떼면 Miss
  function releaseNote() {
    const R = S.R; if (!R || !R.hold) return;
    const d = rtNow() - R.hold.tEnd, a = Math.abs(d);
    tailResult(R.hold, a <= TUNE.noteP ? 'Perfect' : a <= TUNE.noteG ? 'Good' : 'Miss', d);
  }
  function tailResult(n, res, d) {
    const R = S.R;
    R.hold = null; n.tail = res;
    const tn = { t: n.tEnd, beat: n.beat + n.len, appr: n.appr, res: null, fin: false, len: 0, tailOf: n };
    R.notes.push(tn);
    noteResult(tn, res, d);
  }
  // d = 누른 시각 − 노트 시각(초, 음수 = 빨리). Perfect가 아니면 '빨라요/늦어요'를 작게 알려 줌 (안 누르고 지나간 놓침은 없음)
  function noteResult(n, res, d = null) {
    const R = S.R;
    n.res = res; n.at = rtNow();
    if (d !== null && res !== 'Perfect') n.ea = d < 0 ? 'early' : 'late';
    emit({ k: 'note', res }); // 고양이(cats.md 3b)가 Perfect '냥!' · 놓치면 귀 접힘
    const y = seaHeight(S.bob.x, S.bob.z, S.now);
    if (n.fin) R.fin = null;
    if (res === 'Miss' && n.len) n.tail = 'skip'; // 긴 노트 시작을 놓치면 끝은 판정 안 함 (한 번만 놓침)
    if (res === 'Miss') {
      // 놓침: 릴이 '지이익' 거꾸로 · 줄이 늘어짐 · 화면이 살짝 기울었다 돌아옴
      R.dist = Math.min(100, R.dist + R.m); R.misses++; R.pcombo = 0; heatMiss(R);
      sfx('noteMiss'); rod.miss(); gfx()?.miss(); S.shake = Math.max(S.shake, 5); S.rodKick = -0.7;
      R.reel = -1; R.slack = 1; R.tilt = R.side;
      say('지이익…', { at: bobAbove(0.8), size: 28, color: '#c9d3e0', life: 0.7, shake: 2 });
      buzz(30);
      return;
    }
    const p = res === 'Perfect';
    rod.hit(p); bobber.userData.hit?.(p); gfx()?.hit(S.bob, p, R.pcombo);
    R.hits++; if (p) R.perfects++; heatAdd(R, p); BEAT.hit = 1; // 박자 친구들(13-3): 재즈 물개가 몸을 흔듦
    R.pcombo = p ? R.pcombo + 1 : 0; R.pbest = Math.max(R.pbest || 0, R.pcombo); if (p && R.pcombo >= 2) n.combo = R.pcombo; // Perfect 연속: '×3' 글자
    if (n.tailOf) playRelease(R.song, n.beat, p); // 긴 노트 끝
    else playMelody(R.song, n.beat, p, Math.random, n.len ? n.tEnd - n.t : 0); // 내가 누른 소리가 멜로디가 됨 (긴 노트는 음이 이어짐)
    if (n.len) R.hold = n;
    if (n.fin) { // 마지막 큰 노트: 크게 당겨 바로 잡음 (아직 더 높은 등급이면 "무겁다!" → 다음 단계)
      if (S.stage < stageOf(S.fish)) return stageUp();
      R.dist = 0; playFinish(R.song);
      S.hitstop = 0.08; S.flash = 0.8; S.shake = 14; S.rodPitchV += 10; R.bump = 2; R.burst = { t: 0, p: true, big: true };
      say(p ? '영차—!! ✨' : '영차—!!', { sx: 0.5, sy: 0.4, size: 56, color: '#ffd23a', life: 0.8, shake: 5 });
      buzz([60, 30, 120]);
      return startLand();
    }
    // 맞춤: 낚싯대를 '휙' 들어 올림 · 물고기가 살짝 튐 · 화면이 순간 확대 · Perfect는 원이 터지며 불꽃
    // Perfect도 거리는 Good과 같음(빨리 안 끝남) — 대신 연출이 더 큼: 더 크게 튐·번쩍·물보라, 연속이면 점점 더
    R.dist = Math.max(1, R.dist - R.g);
    const c = p ? Math.min(1, (R.pcombo - 1) / 4) : 0; // 연속 Perfect 0~1
    S.rodPitchV += p ? 8 : 5; S.rodKick = 1; S.shake = Math.max(S.shake, p ? 7 + c * 3 : 4);
    R.bump = p ? 1.4 + c * 0.4 : 0.8; R.reel = 1; R.burst = { t: 0, p };
    if (p) S.flash = Math.max(S.flash, 0.18 + c * 0.17);
    R.side = -R.side;
    S.hop = { t: 0, h: p ? 1 + c * 0.4 : 0.5 };
    fx.burst(S.bob.x, y, S.bob.z, p ? 16 + Math.round(c * 10) : 8, p ? 1 + c * 0.3 : 0.6, true);
    buzz(p ? 25 : 15);
  }

  // ── 잡기: 물 밖으로 들어 올림 (처음 0.2초 느린 동작 + 물방울) → 이름·cm 도장 '쾅'
  function startLand() {
    setMode('land');
    if (S.model) scene.remove(S.model); // 그림자 → 진짜 물고기 (여기서 처음 공개)
    const c = S.fish;
    if (c.kind === 'paddle') S.model = cachedModel('paddle:' + c.id, () => { const g = new THREE.Group(), p = makePaddle(ITEM[c.id]); p.scale.setScalar(3.4); g.add(p); return g; });
    else S.model = cachedModel('fish:' + c.id, () => makeModel(c.id));
    scene.add(S.model);
    const M = S.model; M.visible = true;
    if (c.kind === 'paddle') S.cutin = { t: 0, txt: '🏓 전설 탁구채!!', sub: c.dup ? `${c.name} — 이미 있어서 조각 ${PADDLE_DUP_PIECES}개` : c.name, color: '#ffc21a' };
    else if (c.kind === 'junk') S.cutin = { t: 0, txt: '에이…', sub: `${ineName(c.name)} ${c.emoji}`, color: '#9fd3c0', dur: 0.9, dim: 0.1 };
    else if (c.grade !== 'common') S.cutin = { t: 0, txt: c.grade === 'legend' ? '🌟 전설! 🌟' : '✨ 희귀!', sub: c.name, color: GRADE[c.grade].color };
    // 크기가 드라마틱하게 (fishing.md 11장): 모형 크기 = cm에 비례, 클수록 느린 동작·물보라·흔들림·카메라 물러남·늦게 도장
    const sc = c.kind === 'fish' ? modelScale(S.size.s) : 1.2, tier = c.kind === 'fish' ? sizeTier(S.size.s) : null;
    M.scale.setScalar(sc);
    const y = seaHeight(S.bob.x, S.bob.z, S.now);
    const T = { monster: { slow: 0.7, stamp: 1.9, end: 3.6, drops: 90, pow: 2.6, shake: 26 }, huge: { slow: 0.45, stamp: 1.4, end: 2.7, drops: 60, pow: 2, shake: 18 }, big: { slow: 0.3, stamp: 1.1, end: 2.1, drops: 40, pow: 1.6, shake: 10 } }[tier?.id] || { slow: 0.2, stamp: 1.0, end: 1.9, drops: 30, pow: 1.3, shake: 0 };
    S.land = { from: new THREE.Vector3(S.bob.x, y, S.bob.z), stamped: false, sc, tier, T, pull: clamp((sc - 2) * 0.55, 0, 1.8) };
    M.position.copy(S.land.from); // 다시 쓰는 모형이라 지난번 자리에 한 프레임 보이지 않게
    rod.caught(); gfx()?.land(S.land.from);
    if (whaleFx) { // 🐋 고래가 물고기를 태우고 솟음: 글자는 아래쪽·덜 어둡게 (고래를 안 가리게)
      whaleFx.start({ at: S.land.from, dur: T.stamp + T.slow * 0.7, fish: M, scale: sc });
      if (S.cutin) Object.assign(S.cutin, { dy: 0.26, dim: 0.08, thin: true });
    }
    S.slow = T.slow; S.hop = null; S.shake = Math.max(S.shake, T.shake);
    fx.burst(S.bob.x, y, S.bob.z, T.drops, T.pow, !!whaleFx); snd.splash(1.2 + (T.pow - 1.3)); buzz(tier ? [60, 40, 160, 40, 220] : [30, 40, 80]);
    say(tier?.id === 'monster' ? '콰아아아앙!!!' : tier?.id === 'huge' ? '촤아아악!!' : '촤아악!', { at: bobAbove(1.2 + sc * 0.4), size: 40 + (sc - 1) * 14, life: 0.9, shake: tier ? 6 : 0 });
  }
  function tickLand() {
    const L = S.land, M = S.model;
    const k = clamp(S.t / L.T.stamp, 0, 1), e = 1 - (1 - k) ** 3;
    const [tx, tz] = at(0.3, 1.6 + Math.max(0, L.sc - 1) * 0.6); // 큰 놈은 조금 멀리(화면에 다 들어오게)
    const to = new THREE.Vector3(tx, DECK + 1.9 + Math.max(0, L.sc - 1) * 0.25, tz);
    L.to = to; M.position.lerpVectors(L.from, to, e); M.position.y += Math.sin(k * Math.PI) * (2.2 + L.sc * 0.6);
    if (k >= 1 && L.tier) M.position.y += Math.sin(S.t * 9) * 0.04 * L.sc; // 큰 놈은 들고 있어도 퍼덕
    M.rotation.set(Math.sin(S.t * 25) * 0.25 * (1 - k), M.userData.faceZ || S.fish.kind !== 'fish' ? Math.PI + 0.3 : Math.PI / 2 + 0.5, Math.sin(S.t * 18) * 0.4 * (1 - k));
    turnToSea(M);
    M.userData.anim?.(S.now);
    if (!L.stamped && S.t > L.T.stamp) {
      L.stamped = true;
      snd.stamp(); S.shake = Math.max(8, L.T.shake);
      const c = S.fish;
      S.stamp = { t: 0, tier: L.tier, txt: c.kind === 'fish' ? `${c.name} ${S.size.cm}cm${L.tier ? ' ' + L.tier.icon : ''}` : c.name };
      if (L.tier && L.tier.id !== 'big') { S.cutin = { t: 0, thin: !!whaleFx, txt: `${L.tier.icon} ${L.tier.label}${L.tier.id === 'monster' ? '!!!' : '!!'}`, sub: `${S.size.cm}cm`, color: L.tier.color, dur: L.tier.id === 'monster' ? 1.6 : 1.2, dy: 0.28, dim: 0.12 }; /* 글자는 아래쪽(물고기를 안 가리게) */ S.flash = 1; buzz([80, 40, 200]); }
      if (c.kind !== 'junk') sfx('win', c.grade === 'legend' || c.kind === 'paddle');
    }
    if (S.t > L.T.end) finishCatch();
  }
  function finishCatch() {
    const c = S.fish, R = S.R;
    // ⭐ 품질 별(7장·13-1 ①): 줄다리기 정확도 → 별 0~3 → 횟집 값 배율. 물고기만 (잡동사니·탁구채는 별 없음)
    const goods = R.hits - R.perfects, notes = R.hits + R.misses;
    const q = c.kind === 'fish' ? qualityOf(R.perfects, goods, R.misses) : null;
    const acc = notes ? Math.round(((R.perfects + goods / 2) / notes) * 100) : 100;
    let r = {};
    if (c.kind === 'paddle') { if (!c.dup && !isOn()) addPaddle(c.id); } // 로그인 안 했으면 가진 척만 (로그인: 서버가 옷장에 넣거나 조각 30개)
    else r = recordCatch(c, S.size.cm);
    if (S.castId) { // 서버에 알림 → 코인·업적이 오면 결과 카드에 더함
      const id = S.castId; S.castId = null;
      fishFinish(id, true, S.grade === 'Perfect', q, R.pbest).then((x) => {
        // 화면 도감: 서버가 받아 준 것만 더함 · 받았는지 모르면 서버 도감을 다시 받아 옴 (결과 카드를 닫았어도)
        if (x.status === 'ok' && x.caught && c.kind !== 'paddle') applyServerCatch(c.id, x.best);
        else if (x.status === 'unsure') refreshDex();
        if (!S.result?.ok || S.result.c !== c) return;
        if (x.status === 'unsure') { S.result.srvNote = '연결이 끊겼어요 · 📖 도감에서 확인해 주세요'; emit({ k: 'bag' }); return; }
        if (x.status !== 'ok') { S.result.srvNote = x.status === 'too_fast' ? '너무 빨라서 인정 안 됨' : '서버 기록 실패'; return; }
        Object.assign(S.result, { first: x.first, rec: x.rec, best: x.best, coins: x.coins, bonus: x.bonus, capped: x.capped, pieces: x.pieces, bagged: x.bagged, sold: x.sold, ws: x.ws, bagN: Array.isArray(x.bag) ? x.bag.reduce((a, b) => a + b.n, 0) : null });
        if (x.bagged || x.sold) emit({ k: 'bag' });
        if (x.swap) S.result.swap = { ...x.swap, state: 'ask' }; // 61 🎒 물어보기 (hud.js drawSwap)
        if (x.pieces) S.result.c = { ...c, dup: true };
        (x.opened || []).forEach((g, i) => setTimeout(() => say(`새 ${GEAR_SLOT[g.slot]} 「${g.name}」 살 수 있어요`, { sx: 0.5, sy: 0.16, size: 25, color: '#efe0c2', life: 3, rise: 10 }), 600 + ((x.new || []).length + i) * 900)); // 🎣 해금 (items.md 5장)
        (x.new || []).forEach((n, i) => setTimeout(() => say(`🏅 업적 「${ACH[n.id]?.name || n.id}」 +${n.coins}`, { sx: 0.5, sy: 0.16, size: 26, color: '#ffe27a', life: 2.4, rise: 10 }), 600 + i * 900));
      });
    }
    const img = c.kind === 'paddle' ? Object.assign(new Image(), { src: paddleImage(ITEM[c.id], 180) }) : modelImage(c.id);
    S.model.visible = false; S.bobLanded = false;
    S.result = { ok: true, c, img, cm: S.size.cm, big: c.kind === 'fish' && S.size.s >= BIG_CM, tier: c.kind === 'fish' ? sizeTier(S.size.s) : null, times: c.kind === 'fish' ? Math.round(S.size.s / 5) / 10 : 0, grade: S.grade, calm: S.calm, ...r, perfects: R.perfects, hits: R.hits, misses: R.misses, near: S.near, q, qx: q == null ? null : QUAL_X[q] / 10, acc,
      srvNote: S.offCatch && isOn() ? '⚠️ 서버 연결이 안 돼서 기록 안 됐어요' : undefined };
    emit({ k: 'catch', c, cm: S.size.cm, grade: S.grade });
    setMode('result');
  }

  // 61 🎒 바꿔 넣기 대답: 물어보는 동안엔 단추만 받음(다른 곳을 눌러도 안 닫힘) → true = 이 누름을 썼음
  function swapPress(p) {
    const w = S.result?.swap;
    if (!w || w.state === 'done') return false;
    if (w.state === 'busy') return true;
    const b = p.x == null ? null : w.btns?.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (!b) return true;
    w.state = 'busy';
    const yes = b.k === 'yes', o = CATCH[w.id], R = S.result;
    fishSwap(yes).then((x) => {
      if (S.result !== R) return;
      w.state = 'done';
      w.msg = x.status !== 'ok' ? (x.status === 'not_cheaper' ? '그사이 시세가 바뀌어서 놓아줬어요' : '놓아줬어요')
        : !yes ? '🌊 놓아줬어요' : x.out ? `🎒 넣었어요! ${o?.name || w.id}는 놓아줬어요` : '🎒 넣었어요!';
      if (x.status === 'ok' && x.kept) emit({ k: 'bag' });
    });
    return true;
  }

  const FAIL = {
    early: ['너무 빨랐어요!', '입질이 오기 전에 눌렀어요'],
    fooled: ['가짜에 속았어요!', "톡·꿈틀은 참고, '!'가 뜨면 눌러요"],
    late: ['놓쳤어요…', "'!'가 뜨면 바로 눌러요"],
    far: ['도망갔어요…', '원이 기본 원에 닿을 때 눌러요'],
  };
  function fail(kind) {
    sfx('miss');
    if (S.castId) { fishFinish(S.castId, false, false); S.castId = null; }
    // 등급은 숨김. 단, 희귀·전설 단계까지 가서 도망가면 아쉬움 한 줄 (사용자 확정 11/25)
    const regret = kind === 'far' && S.stage >= 1 ? `…방금 그건 ${GRADE[S.fish.grade].label}급이었다` : '';
    S.result = { ok: false, title: FAIL[kind][0], sub: FAIL[kind][1], regret, grade: S.fish?.grade };
    emit({ k: 'miss' });
    setMode('result');
    S.ev = null; S.alertT = -1;
  }
  function toReady() {
    if (S.mode !== 'ready') emit({ k: 'ready' });
    setMode('ready');
    S.result = null; S.R = null; S.stage = 0; S.land = null; S.stamp = null; S.cutin = null; S.bobLanded = false; S.ev = null; S.power = 0; S.charge = null; S.B = null;
    if (S.model) { scene.remove(S.model); S.model = null; }
  }

  // ── 매 프레임
  const emo = { c: me, emo: null, held: true }; // 내 감정표현 (held = 낚싯대를 쥐고 있음)
  let rodDown = 0; // 0 쥠 ~ 1 발 옆에 세워 둠
  const tipW = new THREE.Vector3(), lineTo = new THREE.Vector3();
  function update(dt, rdt) {
    S.t += dt; S.now = performance.now() / 1000; // 바다 물결 시각(광장·시안 모두 performance.now 기준)
    if (S.mode === 'ready' && S.walk && opt.canWalk && !S.charge) S.standX = walkStand(S.standX, S.standZ, S.walk * 2.4 * dt);
    if (S.hint) { S.hint.t += rdt; if (S.hint.t > 2.4) S.hint = null; }
    if (S.charge?.key && S.walk) S.aim = clamp(S.aim + S.walk * rdt * 1.6, -1, 1); // 스페이스로 모으는 동안 ←→ = 방향
    if (S.B && S.mode !== 'cast' && S.mode !== 'wait' && !S.charge) S.B = null; // 결과·그만두기 → 박자 멈춤
    if (S.charge) chargeNow();
    S.chargeV += ((S.charge ? S.power : 0) - S.chargeV) * Math.min(1, rdt * (S.charge ? 10 : 6)); // 기 모으기 연출(확대·붉어짐) — 떼면 빨리 풀림
    if (S.B) tickBeatClock(rdt);
    me.group.position.set(S.standX, DECK, S.standZ);
    S.face += wrap(Math.PI + dir() - S.face) * (1 - Math.exp(-rdt * 9)); // 던지는 쪽으로 부드럽게 돌아섬
    me.group.rotation.y = S.face; // 감정표현도 바다를 본 채로 (사용자 확정 12/24)
    S.op += clamp((S.mode === 'ready' || emo.emo ? 1 : 0.4) - S.op, -rdt * 3, rdt * 3);
    me.setOpacity(Math.round(S.op * 10) / 10, 1); // 낚시하는 동안 내 캐릭터 반투명 (내 화면에서만, 사용자 요청) — 툭 바뀌지 않게 0.2초
    if (S.R) S.R.rt = rtNow();

    // 기포 (모두가 같은 곳 — 시각으로 정함)
    S.bubbles = activeBubbles(clock() / 1000, TUNE.bubbles); // 서버 시각에 맞춘 시계 (모든 PC가 같은 기포)
    for (const b of S.bubbles) if (!S.seenBubbles.has(b.id)) { S.seenBubbles.add(b.id); S.bubbleNote = { t: 0, genre: b.genre, mine: b.genre === standGenre(S.standX, S.standZ) }; }
    if (S.bubbleNote) { S.bubbleNote.t += rdt; if (S.bubbleNote.t > 3) S.bubbleNote = null; }
    bubbleFx.update(S.bubbles, S.now, rdt, seaHeight);

    if (S.mode === 'cast') {
      const C = S.cast, k = clamp(S.t / C.dur, 0, 1);
      S.bob.lerpVectors(C.from, C.to, k);
      const yTo = seaHeight(C.to.x, C.to.z, S.now);
      S.bob.y = C.from.y + (yTo - C.from.y) * k + Math.sin(k * Math.PI) * (2.4 + C.power * 2.4);
      if (k >= 1) startWait();
    } else if (S.mode === 'wait') tickWait();
    else if (S.mode === 'fight') tickRhythm(rdt);
    else if (S.mode === 'land') tickLand();

    // 줄다리기: 거리 게이지만큼 찌가 선착장 쪽으로, 노트마다 좌우로 휙
    if (S.mode === 'fight' && S.R) {
      const R = S.R, k = clamp(R.dist / 60, 0.06, 1.5);
      const L0 = S.cast.to;
      const [sx, sz] = at(0, 1.4), [ox, oz] = at(-R.side * 0.6 * k, 0); // 좌우로 휙 = 내 왼쪽·오른쪽
      const tx = sx + (L0.x - sx) * k + ox - S.standX, tz = sz + (L0.z - sz) * k + oz - S.standZ;
      S.bob.x += (tx - S.bob.x) * Math.min(1, rdt * 6); S.bob.z += (tz - S.bob.z) * Math.min(1, rdt * 6);
    }
    // 찌: 물결 + 떨림(스프링) + 진짜는 쏙 잠김
    if (S.bobLanded && S.mode !== 'cast') {
      if ((S.ev?.kind === 'real' && S.ev.fired) || S.mode === 'fight' || S.mode === 'land') S.dip += (1 - S.dip) * Math.min(1, dt * 14);
      else { S.dipV += (-S.dip * 300 - S.dipV * 14) * dt; S.dip += S.dipV * dt; }
      S.bob.y = seaHeight(S.bob.x, S.bob.z, S.now) - S.dip * 0.95; // 1 = 막대 끝까지 물속
    }
    bobber.visible = S.mode === 'cast' || (S.bobLanded && S.mode !== 'result');
    bobber.position.copy(S.bob);
    bobber.rotation.set(Math.sin(S.now * 1.3) * 0.08 + S.dipV * 0.01, bobber.userData.tick ? Math.PI + dir() - 0.35 : 0, /* 아이템 찌는 앞면(문어 얼굴 등)이 나를 봄 */ Math.cos(S.now * 1.1) * 0.08);
    bobber.userData.alert?.(S.mode === 'cast' || S.mode === 'fight' || (S.ev?.kind === 'real' && S.ev.fired)); // 🐙 날아갈 때·진짜 입질 뒤에만 눈을 뜸 (기다리는 동안엔 힌트가 되지 않게 잠)
    bobber.userData.glow.material.opacity = 0.6 + 0.4 * Math.sin(S.now * 5);

    // 낚싯대: 젖히기 스프링 + 휨(박자마다 '두근')
    rodDown += ((emo.emo ? 1 : 0) - rodDown) * Math.min(1, rdt * 12); rod.place(rodDown);
    const pitch0 = emo.emo ? -0.5 : S.mode === 'fight' ? -0.75 : S.mode === 'ready' ? -0.95 : -1.05;
    S.rodPitchV += ((pitch0 - S.rodPitch) * 140 - S.rodPitchV * 11) * rdt;
    S.rodPitch += S.rodPitchV * rdt;
    const wantBend = S.mode === 'fight' ? 0.45 + S.stage * 0.15 : S.mode === 'land' ? 0.7 * (1 - clamp(S.t, 0, 1)) : (S.ev?.kind === 'real' && S.ev.fired) ? 0.4 : 0.05;
    S.bend += (wantBend - S.bend) * Math.min(1, rdt * 10);
    S.rodKick *= 1 - Math.min(1, rdt * 7);
    rod.pose(S.rodPitch + S.rodKick * 0.25, clamp(S.bend + S.rodKick * 0.35, -0.3, 1.2), S.R ? S.R.side * 0.3 : 0, 0);
    rod.tick(S.now, rdt, S.R && S.mode === 'fight' ? { heat: S.R.heatV || 0, pulse: BEAT.pulse } : { charge: TUNE.rodFx ? S.chargeV : 0 }); bobber.userData.tick?.(S.now, rdt, S.mode === 'cast' ? 0 : S.dip * 0.95); // 아이템 효과 (기본은 없음)
    if (whaleFx?.on && whaleFx.tick(S.now, rdt, seaHeight(S.bob.x, S.bob.z, S.now), S.mode === 'land' && !S.land.stamped ? S.land.to : null)) { snd.splash(1.1); S.shake = Math.max(S.shake, 9); } // 🐋 풍덩
    if (S.mode === 'fight' && S.R) rod.reelHandle.rotation.x -= rdt * (6 + S.R.reel * 30); // 맞추면 빨리 감기 · 놓치면 거꾸로 '지이익'
    // 맞출 때 물고기가 물 위로 살짝 튐
    if (S.hop && S.model) {
      S.hop.t += rdt;
      const k = S.hop.t / 0.4;
      S.model.visible = k < 1;
      if (k < 1) {
        S.model.position.set(S.bob.x, seaHeight(S.bob.x, S.bob.z, S.now) - 0.2 + Math.sin(k * Math.PI) * S.hop.h, S.bob.z);
        S.model.rotation.set(0, Math.PI / 2 + (S.R ? S.R.side : 1) * 0.6, (0.5 - k) * 1.4);
        turnToSea(S.model);
      } else S.hop = null;
    }
    // 주변 박자 (시안 ⚙️ — 켠 것만)
    if (S.mode !== 'fight' && !S.B) BEAT.on = false;
    BEAT.pulse = Math.max(0, BEAT.pulse - rdt / (BEAT.spb * 0.5));
    BEAT.hit = Math.max(0, BEAT.hit - rdt / (BEAT.spb * 4)); // 맞추고 4박쯤 지나면 멈춤
    BEAT.genre = standGenre(S.standX, S.standZ); // 박자 친구들은 내 자리 장르 것만 춤 (13-3)
    Object.assign(BEAT.fx, { sea: !!TUNE.bSea, pier: !!TUNE.bPier, body: !!TUNE.bBody });
    beatFx.update(rdt, { bob: S.bob, now: S.now, me, mode: S.mode });
    if (emo.emo) { if (canEmote()) tickEmote(emo, S.now, playEmoteSfx); if (!emo.emo || !canEmote()) emoteEnd(); }
    me.group.updateMatrixWorld(true);
    rod.tip.getWorldPosition(tipW);

    // 줄 (찌 막대 위쪽 끝에 묶임)
    const showLine = S.mode !== 'ready' && !(S.mode === 'result' && !S.bobLanded);
    line.line.visible = showLine; let sag = 0;
    if (showLine) {
      const to = S.mode === 'land' ? S.model.position : S.bob.clone().add(new THREE.Vector3(0, 0.8, 0));
      const tight = S.mode === 'fight' ? 0.85 : S.mode === 'land' ? 0.8 : (S.ev?.kind === 'real' && S.ev.fired) ? 0.6 : 0;
      const slack = S.mode === 'fight' && S.R ? S.R.slack * 1.2 : 0; // 놓치면 줄이 늘어짐
      sag = (1 - tight) * Math.min(1.4, tipW.distanceTo(to) * 0.12) + slack; lineTo.copy(to);
      line.set(tipW, to, sag, S.mode === 'fight' ? S.rodKick * 0.04 : 0, S.now);
    }

    rodFx?.tick(S.now, rdt, { from: tipW, to: showLine ? lineTo : tipW, sag, fish: S.model?.position, yaw: dir(), landing: S.mode === 'land', sea: seaNow });
    fx.update(dt);
    S.camK += ((S.mode === 'fight' ? S.stage : 0) - S.camK) * Math.min(1, rdt * (S.mode === 'fight' ? 4 : 2.5)); // 단계 카메라(확대·기울기): 잡으면 천천히 돌아옴
    S.shake = Math.max(0, S.shake - rdt * 30);
    S.zshake = Math.max(0, S.zshake - rdt * 40);
    S.flash = Math.max(0, S.flash - rdt * 4);
    if (S.alertT >= 0) S.alertT += rdt;
    for (const x of S.texts) x.t += rdt;
    S.texts = S.texts.filter((x) => x.t < x.life);
    if (S.judge) { S.judge.t += rdt; if (S.judge.t > 1.1) S.judge = null; }
    if (S.cutin) S.cutin.t += rdt;
    if (S.stamp) S.stamp.t += rdt;
    tickSound(S.now);
  }

  // ── 카메라: 어깨 높이 (사용자 확정 11/25). 보는 쪽은 던지는 쪽·걸어가는 쪽을 부드럽게 따라가고, 끌면 내 둘레를 돌아 둘러봄
  function placeCamera(rdt) {
    const C = S.cam, still = S.mode === 'ready' || S.mode === 'result';
    C.h += wrap((S.follow ? S.follow.h : dir()) - C.h) * (1 - Math.exp(-rdt * (S.follow ? 3 : 5)));
    if (!still && !(S.looking && (S.mode === 'cast' || S.mode === 'wait'))) { const q = Math.exp(-rdt * 4); C.yaw *= q; C.pitch *= q; }
    const pull = S.mode === 'land' && S.land ? S.land.pull * clamp(S.t / 0.8, 0, 1) : 0; // 큰 놈을 낚으면 카메라가 물러남
    const h = C.h + C.yaw, far = (3.0 + pull) * Math.cos(C.pitch), [bx, back] = at(-(0.95 + pull * 0.3), -far, h), cz = Math.max(PIER.z0 + 0.4, back); // 판 뒤쪽에 서면 카메라가 절벽 안으로 안 가게 (대신 조금 높이)
    camera.position.set(bx, DECK + 2.15 + pull * 0.55 + (cz - back) * 0.7 + Math.sin(C.pitch) * 3, cz);
    if (S.shake > 0) { camera.position.x += (Math.random() - 0.5) * S.shake * 0.012; camera.position.y += (Math.random() - 0.5) * S.shake * 0.012; }
    // 단계 카메라 (11/26 사용자 확정): 희귀 단계 = 확대 + 오른쪽으로 약간 기울기, 전설 단계 = 더 확대 + 반대로 더 기울기. 확대할 때 찌 쪽을 봄
    const cs = [0, 0.6, 1, 1.5][TUNE.cam ?? 2], k = S.camK * cs;
    const [lx, lz] = at(0.4, S.mode === 'land' ? 7 + pull : 11 - Math.max(0, C.pitch) * 7, h), toBob = Math.min(1, k) * 0.35;
    S.camLook.set(lx + (S.bob.x - lx) * toBob, SEA_Y + 0.4 + pull * 1.3 + (whaleFx?.on ? whaleFx.look * 1.7 : 0) + Math.max(0, -C.pitch) * 14, lz + (S.bob.z - lz) * toBob); // 광장 카메라와 이어 붙일 때도 씀
    camera.lookAt(S.camLook);
    const roll = S.camK <= 1 ? 0.052 * S.camK : 0.052 - 0.157 * (S.camK - 1); // 0° → 3° → −6°
    // 맞추면 순간 확대(bump) · 놓치면 살짝 기울기(tilt) · 박자마다 살짝 다가가는 '두근'(11/28 멀미 때문에 약 40% 줄임)(마디 첫 박은 더 세게, 단계가 오를수록 조금 더)
    const R = S.mode === 'fight' ? S.R : null;
    camera.rotateZ((R ? R.tilt * 0.035 : 0) + roll * cs);
    const beat = R ? R.pulse * R.pulse * R.pulseAmp * (0.007 + S.stage * 0.0025) * cs : 0;
    // 기 모으기: 누를수록 확대(최대 약 8%) + 박마다 두근(모을수록 세게) · 기다리는 동안은 아주 살짝
    const pre = S.B ? S.B.pulse * S.B.pulse * (S.charge ? 0.005 + S.chargeV * 0.007 : 0.003) * cs : 0;
    const fov = (innerWidth < (opt.viewH?.() || innerHeight) ? 72 : 55) * (1 - (R ? R.bump : 0) * 0.025) * (1 - k * 0.045) * (1 - beat) * (1 - S.chargeV * 0.08) * (1 - pre);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  // 찌 확대 창 카메라: 찌 자리의 물 높이를 따라 오르내려서, 파도가 있어도 창 안에서 찌가 제자리 → 잠기는 게 또렷
  const zoomOn = () => S.bobLanded && S.mode === 'wait';
  function placeZoomCam() {
    const y = seaHeight(S.bob.x, S.bob.z, S.now);
    const dx = S.standX - S.bob.x, dz = S.standZ - S.bob.z, len = Math.hypot(dx, dz) || 1;
    const j = S.zshake * 0.004;
    zoomCam.position.set(S.bob.x + (dx / len) * 2.6 + (Math.random() - 0.5) * j, y + 0.55 + (Math.random() - 0.5) * j, S.bob.z + (dz / len) * 2.6);
    zoomCam.lookAt(S.bob.x, y + 0.3, S.bob.z);
  }


  // ── 😀 내 감정표현 (emotes.md): 던지기 전 · 입질을 기다리는 동안 · 결과 카드에서만. 낚싯대는 발 옆에 세워 두고, 진짜 입질이 오거나 기를 모으면 바로 다시 쥠
  function canEmote() { return ['ready', 'wait', 'result'].includes(S.mode) && !S.charge && !S.follow && !(S.ev?.kind === 'real' && S.ev.fired); }
  function emoteEnd() { if (emo.held) return; emo.held = true; stopEmote(emo); hidePaddle(me); rod.grip(me.hands); }
  function emote(id) {
    if (!canEmote()) return false;
    emoteEnd();
    emo.held = false;
    rod.ungrip(me.hands); showPaddle(me);
    S.op = 1; me.setOpacity(1, 1); // 반투명을 먼저 풀고 시작 (하는 도중에 바꾸면 소품 색이 틀어짐)
    emo.emo = { id, sound: true, play: null, t0: performance.now() / 1000 };
    return true;
  }

  // ── 부르는 쪽이 쓰는 것
  const keyDown = (e) => {
    if (e.repeat || dexOpen()) return;
    if (e.code === 'Space') { e.preventDefault(); press({ key: true }); } // 던지기 전·결과 카드에서는 꾹 눌러 기 모으기 (←→ 방향)
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') S.walk = -1;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') S.walk = 1;
  };
  const keyUp = (e) => {
    if (e.code === 'Space') release(true);
    if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(e.code)) S.walk = 0;
  };
  // 한 프레임: 챔질 멈춤(hitstop)·느린 동작 → 규칙·연출 → 카메라
  function frame(rdt) {
    let dt = rdt;
    if (S.hitstop > 0) { S.hitstop -= rdt; dt = 0; } // 챔질 순간 멈춤 '탁!'
    else if (S.slow > 0) { S.slow -= rdt; dt = rdt * 0.3; } // 잡는 순간 느린 동작
    update(dt, rdt);
    placeCamera(rdt);
  }
  // 3D를 그린 뒤: 오른쪽 아래 동그란 찌 확대 창 (동그란 테두리는 hud.js가 그림)
  function renderZoom(renderer, W, H) {
    if (!zoomOn()) return;
    const z = zoomRect(W, H);
    placeZoomCam();
    zoomCam.aspect = 1; zoomCam.updateProjectionMatrix();
    renderer.setScissorTest(true);
    renderer.setScissor(z.x, H - z.y - z.s, z.s, z.s); renderer.setViewport(z.x, H - z.y - z.s, z.s, z.s);
    renderer.render(scene, zoomCam);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }
  const hud = (g, W, H) => drawHud(g, W, H, { S, TUNE, camera, zoomCam, zoom: zoomOn(), caught: fishCount() });
  // 탭이 숨겨졌다 돌아오면 리듬 시계를 밀어 줌 (진짜 시계라서)
  function resumeAfter(d) {
    if (S.mode === 'wait' && d > 0) S.w0 += d;
    if (S.B && d > 0) { S.B.base += d; S.B.sched = Math.max(S.B.sched, Math.floor((nowS() - S.B.base) / S.B.spb) + 1); if (S.charge) S.charge.t0 += d; }
    if (S.R && d > 0) { S.R.base += d; S.R.sched = Math.max(S.R.sched, Math.floor((rtNow() - S.R.t0) / S.R.spb) + 1); } }
  // 그 자리에 서서 시작 / 그만
  function standAt(x, z) { [S.standX, S.standZ] = clampStand(x, z); S.turn = 0; S.aim = 0; } // ㄷ자 선착장: 가장 가까운 서는 곳 (rules.js)
  // 걸어서 자리 옮기기 (광장): 광장 캐릭터가 걷는 동안 카메라만 따라감 (낚시 캐릭터는 숨김). h = 가서 던질 쪽. cut = 카메라 방향을 바로 맞춤(처음 들어올 때)
  function follow(x, z, h, cut = false) { S.standX = x; S.standZ = z; S.turn = 0; S.follow = { h }; S.charge = null; if (cut) Object.assign(S.cam, { h, yaw: 0, pitch: 0 }); emoteEnd(); me.group.visible = false; }
  // 자리에 도착: 낚시 캐릭터가 이어받음. yaw = 광장 캐릭터가 보던 쪽 · cut = 카메라 방향을 바로 바다로 (처음 들어올 때)
  function arrive(x, z, yaw, cut = false) { S.follow = null; standAt(x, z); S.face = yaw; S.op = 1; if (cut) Object.assign(S.cam, { h: head(), yaw: 0, pitch: 0 }); me.group.visible = true; }
  // 광장: 낚시를 그만두면 숨겨 두고 다음에 다시 씀 (만들기 한 번)
  function setActive(on) {
    if (!on) {
      emoteEnd();
      if (S.castId) { fishFinish(S.castId, false, false); S.castId = null; }
      toReady();
      bubbleFx.update([], S.now, 0, seaHeight);
      quietSound(); // 파도 소리 끄기
      BEAT.on = false; beatFx.hide(); fx.clear?.();
      line.line.visible = false; bobber.visible = false; rodFx?.hide();
      S.follow = null; S.charge = null; S.chargeV = 0; S.power = 0; S.hint = null;
    }
    me.group.visible = on;
  }
  return { S, me, dbg, setGear, frame, renderZoom, hud, press, release, cancel, charge, chargeTo, turnTo, hint, canCast, onCard, swapPress, look, follow, arrive, toReady, keyDown, keyUp, resumeAfter, standAt, setActive, emote, canEmote, busy: () => S.mode !== 'ready' && S.mode !== 'result', zoomOn, camera, get inst() { return inst; } };
}

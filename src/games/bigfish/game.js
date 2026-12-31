// 🐋 대어잡이 한 판 (1단계 시안: 나 + CPU 2) — docs/dev/bigfish.md 3·3-1장
//  막 = 따로 한 판(사용자 확정 12/5): 1막 → (잡으면) 🎰 투표 '들고 돌아가기 / 더 깊이' → 2막 → 투표 → 3막. 막 시간 안에 못 잡으면 걸어 둔 보상 전부 잃음.
//  막 안: 시작 카운트 → 초대어가 순서표(schedule.js)대로 칸을 당김 → 그 칸에 타이밍 원 → 박자에 눌러 버티기
//  가끔 사람 칸에 '!' + 긴장 4박(하나·둘·셋·넷) → 5박째 한 방(Perfect만) → 수심 한 칸 위로, need번 = 그 막 물고기를 잡음
//  막 앞 연습(튜토리얼, 약 10초, 벌칙 없음): 같은 막 엔진에 짧은 순서표(schedule.js makeTutorial)만 바꿔 끼움 → 끝나거나 사람 모두 건너뛰면 진짜 막
//  2막부터 줄 풀림(reel): 시작 원에 누르고 꾹 → 점선 끝 원에서 떼기(두 번 판정, 혼자 낚시 발라드 긴 원과 같은 약속) · 쉬는 제약은 순서표가 지킴(schedule.js)
//  3막 반격(counter): '⚠️ 반격!' 예고 → counterLead박 뒤 세 칸 모두 동시 원 → 한 명이라도 놓치면 수심 한 칸 뒤로(사용자 확정)
//  버티기 실수는 그 칸만 휘청, 랠리는 안 멈춤. 시계·음악은 혼자 낚시와 같음(fishing/sound.js·rhythm.js)
//  🌐 온라인(여럿이, bigfish.md 6장 · 8-5): G.net이 있으면 — 모든 PC가 같은 씨앗으로 같은 순서표를 스스로 만들고, 각자 '내 칸 판정'만 보냄.
//   칸 번호: 게임 안 = '내 화면 칸'(나 = 1, 가운데) · 순서표·메시지 = '배 위 자리'(G.toG / G.toL로 바꿈).
//   장면 끝·건너뛰기·투표 결정·찰칵 같은 '다음으로'는 선장(방장)만 정해서 알림(시각 포함) → 모두 같은 때에.
import { TUNE, at } from './tune.js';
import { cheerEval, cpuCheerHit, earnBonus, groupBonus, makeTutorial, mashResult, ringBonus, rouletteStop, scheduler } from './schedule.js';
import { audioCtx, audioLag, clockOff, initSound, snd, tone } from '../fishing/sound.js';
import { makeSong, playBeat, playMelody as melodyOf, rootAt } from '../fishing/rhythm.js';
import { rodInst } from '../fishing/rodSound.js';
import { rng } from '../../util.js';
import { EMOTE_LIST } from '../../items.js';
import { BIG_FISH } from './models.js';
import { ANGLER_SAY } from './boss.js';
import { bfCmOfScore } from './fish.js';
import { cmOf, luckyU, round1, sizeTier } from '../fishing/rules.js';
import { mashEnd, mashStart, mashTap, cheerCharged, cheerSigh, cheerTap, distantThunder, encounterBoom, engine, failComic, friendshipPull, heaveClear, heaveTick, loadHorn, niceCoverSfx, rainBeat, realHorn, relayClear, shipHorn, shutter, bangHit, bangHold, buildUp, splat, hypeBeat, hypeUp, counterBlock, counterFail, counterTick, countTick, initVoice, lineSnap, reelOut, rouletteTick, sayCount, tenseBeat, votePick, votePulse } from './sound.js';

const nowS = () => performance.now() / 1000;
let clock = null; // 🌐 '다음으로'를 할 때의 시각(선장이 알린 때) — 없으면 지금
const now0 = () => clock ?? nowS();
const withClock = (t, f) => { const o = clock; clock = t; try { return f(); } finally { clock = o; } };
const GRADES = ['common', 'rare', 'legend']; // 막마다 음악 분위기 (혼자 낚시 일반·희귀·전설 음악)
// 막마다 잡는 물고기 = 보상 (models.js BIG_FISH — 대어 · 초대어 · 전설급)
export const REWARDS = BIG_FISH.map((f) => f.title); // 🐟 참치 · 🐡 개복치 · 🏓 핑퐁 고래 (2a, 사용자 12/5)
// 🎬 1단계 막별 챕터 타이틀
export const ACT_CHAPTERS = ['제 1 막 · 잔잔한 바다의 거인', '제 2 막 · 황혼의 표류자', '최종막 · 전설이 깨어난다'];
// 수심 글자: 한 방 need번 → need×100m부터 100m씩 → 수면
export const depthLabel = (d, need) => (d >= need ? '수면' : `${(need - d) * 100}m`);
// 순서표를 바꾸는 값 — ⚙️에서 바꾸면 그 막을 같은 씨앗으로 다시 (나머지 원 크기·판정 폭 등은 바로 적용)
export const SCHED_KEYS = ['bpm', 'actSec', 'pullEvery', 'burstMin', 'burstMax', 'burstHalf', 'relay', 'relayLen', 'heave', 'heaveLead', 'spikeMin', 'spikeMax', 'afterSpike', 'cpuMiss', 'countIn', 'tut', 'multi2', 'multi3', 'lastAll'];

export function createGame({ world, me = 1, names = ['사장님', '나', '사장님'], gear = [] }) {
  // mode: idle · cine(🎬 출항·방생·귀항 장면) · play(막 진행) · vote(투표) · roulette(룰렛 도는 중) · result(끝)
  const G = { mode: 'idle', solo: false /* 🎣 혼자 출항하기 (연습) */, R: null, run: null, vote: null, me, names, msgs: [], pressFx: 0, auto: false, preview: false, humans: [me], net: null, toG: (l) => l, toL: (g) => g };
  // 🌐 자리 상태 (배 위 자리 0·1·2마다, 사용자 확정 12/7): h 사람 · e 빈칸(탭 숨김 — 놓침) · b 사장님(나감·튕김)
  //  seat0 = 출항 때 · hist = 바뀐 기록 { k: 막 번호(연습 2a · 진짜 2a+1), b: 박, g: 자리, st } · cur = 지금 · pend = 다시 타기(그 막 k가 시작되면 h)
  G.cur = [0, 1, 2].map((g) => (g === me ? 'h' : 'b')); G.seat0 = G.cur.slice(); G.hist = []; G.pend = [];
  // 🎼 전설 낚싯대 소리 (fishing/items.md 10장): 반주는 셋이 같이, 칸마다 자기 멜로디·낚시 소리만 자기 낚싯대 악기로 — 남의 칸 것도 모두에게 들림
  const insts = [0, 1, 2].map((i) => rodInst(gear[i]?.rod));
  world.onGear = (i, id) => { insts[i] = rodInst(id); if (G.mode !== 'idle') insts[i]?.warm(); }; // 🎽 사람마다 장착한 낚싯대 (world.js dressLanes가 바뀔 때만 부름)
  const playMelody = (lane, song, ...a) => { song.inst = insts[lane]; melodyOf(song, ...a); song.inst = null; }; // 반주(playBeat)에는 악기를 안 줌
  const laneSfx = (lane, k, ...a) => { const f = insts[lane]?.sfx[k]; if (f) f(...a, rootAt(G.R.song, Math.max(0, Math.floor(rtNow() / G.R.sch.spb)))); else if (k !== 'hook') snd[k](...a); };
  const host = () => !G.net || G.net.host();
  const send = (m) => G.net?.send(m);
  const shared = (t) => (G.net ? G.net.shared(t) : t); // 내 시계 → 함께 쓰는 시계
  const humansG = () => G.humans.map(G.toG);
  const say = (lane, txt, o = {}) => (o.tag && (G.msgs = G.msgs.filter((m) => m.tag !== o.tag)), G.msgs.push({ tag: o.tag, lane, txt, t: 0, t0: nowS(), life: o.life ?? 0.7, size: o.size ?? 30, color: o.color ?? '#fff', y: o.y ?? 0.34, rise: o.rise ?? 24 }));
  const bubble = (lane, txt, col = '#ffffff', life = 1.6) => { if (!G.R) return; G.R.bubbles = G.R.bubbles.filter((x) => x.lane !== lane); G.R.bubbles.push({ lane, txt, col, t: 0, t0: nowS(), life }); };

  // 🎣 혼자 출항: 왼쪽 칸 낚시 영감의 한마디 (판정·순서표와 상관없는 말풍선)
  const old = (k, delay = 0) => {
    if (!G.solo) return;
    const L = ANGLER_SAY[k], R = G.R, go = () => { if (G.R === R && G.mode === 'play') bubble(0, L[Math.floor(Math.random() * L.length)], '#ffffff', 2.4); };
    if (delay) setTimeout(go, delay * 1000); else go();
  };

  const makeAward = () => ({ bangP: [0, 0, 0], covers: [0, 0, 0], boosts: [0, 0, 0], falls: [0, 0, 0], goVotes: [0, 0, 0], goStreak: [0, 0, 0], goMax: [0, 0, 0], cheers: [0, 0, 0], mash: [0, 0, 0] });

  // ── 한 판 시작 (from = 몇 막부터 — 시안 테스트용 막 고르기, 보통 0)
  function start(seed = (Math.random() * 1e9) >>> 0, from = 0, t = nowS()) {
    initSound(); initVoice(); loadHorn(); for (const x of insts) x?.warm();
    clock = t;
    G.run = { seed, from, caught: [], sizes: [], stats: { P: 0, G: 0, M: 0, chances: 0, bangP: 0, bangG: 0, bangM: 0 }, award: makeAward() };
    G.result = null; G.photo = null;
    G.hist = []; G.pend = []; G.seat0 = G.cur.slice(); G.fixes = 0; G.desync = 0;
    cine('out', () => startAct(from));
    clock = null;
  }
  // 🎬 이어지는 장면 (사용자 12/5, bigfish.md 2f + 1단계 영화 연출): 출항 · 대어 조우 · 방생+더 깊이 · 실패(줄 끊김) · 귀항 · 기념사진
  //  화면을 누르면 건너뜀(시안 — 온라인에선 사람 모두 누르면, 연습 건너뛰기와 같게)
  const CINE = { out: 4.4, encounter: 2.6, deeper: 5.4, fail: 2.6, home: 4.6, photo: 99 }; // photo = 📸 기념사진 (귀항 뒤, 잡은 게 있을 때만) — 길이는 포즈를 고른 뒤 정해짐
  world.onThunder = () => { if (G.mode === 'play' || G.cine?.kind === 'deeper') distantThunder(); };
  // 📸 시간표(초, 장면 시작부터): 선착장으로 폴짝(HOP) → 포즈 고르기(PICK초, 안 고르면 내 4칸 중 랜덤) → 고르면 하나·둘·찰칵(SNAP초 뒤) → 잠깐 보여 줌(AFTER)
  const PH = { hop: 1.5, pick: 5, snap: 1.6, after: 1.4 };
  const BOSS_POSES = EMOTE_LIST.filter((e) => e.grade === 'common' && e.key !== 'paddleUp').map((e) => e.key); // 사장님 = 일반 포즈 랜덤(사용자 12/5, 탁구채 번쩍은 뺌)
  function cine(kind, then, info = {}) {
    if (!(kind === 'photo' ? TUNE.photo : TUNE.cine)) return then();
    G.mode = 'cine'; G.msgs.length = 0; G.vote = null;
    G.cine = { kind, t0: now0(), dur: CINE[kind], then, skips: new Set(), ...info };
    world.cine(kind, CINE[kind], info); world.cineShift(nowS() - G.cine.t0);
    for (let i = 0; i < 3; i++) world.strain(i, false);
    if (kind === 'deeper') world.onRelease = () => { snd.splash(1); snd.win(false); };
    if (kind === 'encounter') { world.onEncounterHit = () => { encounterBoom(); snd.splash(1); }; return; }
    if (kind === 'fail') { failComic(0.5); return; }
    if (kind === 'photo') { G.cine.ph = { open: false, tp: null, mine: null, snapT: null, poses: {}, bossT: null }; return; }
    // 📯 출항·귀항 = 진짜 배 경적 녹음(사용자 12/7) · 더 깊이 = 합성 뱃고동. 광장 배(G.plaza)는 광장에서 배가 움직일 때 광장 쪽이 울림(plazaBoat.js)
    if (kind === 'deeper') shipHorn(2.7);
    else if (!G.plaza) G.cine.horn = realHorn(0.2);
    if (kind !== 'home') engine(kind === 'out' ? 0.9 : 2.6, CINE[kind]);
  }
  function endCine(t = nowS()) {
    const C = G.cine; if (!C) return;
    C.horn?.stop(0.8); // 장면이 끝나면(건너뛰어도) 경적을 부드럽게 줄임
    if (C.kind === 'photo' && !G.photo && !G.net) { // 건너뛰어도 사진은 찍음: 포즈를 (안 골랐으면 랜덤으로) 정하고 찰칵 순간으로 시간을 당김
      photoPick(null);
      const sh = Math.max(0, C.ph.tp + PH.snap - (nowS() - C.t0)); C.t0 -= sh; world.cineShift(sh);
      takePhoto();
    }
    if (C.kind === 'photo' && !G.photo) takePhoto(); // 🌐 찰칵 전에 끝나면(선장이 나감 등) 지금 모습으로
    G.cine = null;
    // 🐋 광장 배: 귀항·사진 다음은 바로 결과 창 → 선착장 모습 그대로 뒤에 남김 (12/23 — 전엔 결과 창 뒤가 다시 먼바다·낚시 화면으로 바뀌어 몰입이 끊김)
    if (G.plaza && (C.kind === 'photo' || C.kind === 'home')) world.cineHold(); else world.cine(null);
    withClock(t, C.then);
  }
  // 📸 찰칵 — 사진(정사각형 jpeg 주소)을 G.photo에 → 결과 창의 폴라로이드
  function takePhoto() { const C = G.cine; G.photo = world.snap(innerWidth, innerHeight); if (C) { C.snapped = true; C.ph.snapT = nowS() - C.t0; C.dur = C.ph.snapT + PH.after; } shutter(); }
  // 📸 포즈 고르기 (나): id = 감정표현 이름(emotes.js) · 안 고르면 내 4칸 중 랜덤. 사장님 둘은 일반 포즈 랜덤(서로 다르게, 씨앗으로)
  function photoPick(id) {
    const C = G.cine; if (!C || C.kind !== 'photo' || C.ph.mine || C.ph.tp != null) return;
    const t = Math.max(PH.hop, nowS() - C.t0), slots = G.mySlots.filter(Boolean);
    id ||= slots[Math.floor(Math.random() * slots.length)] || 'v';
    C.ph.mine = id; snd.tok(); G.onPose?.(id); // 140 집 폴라로이드용 포즈 기록
    posed(me, id, t, true);
    if (G.net) { send({ k: 'pose', g: G.toG(me), id }); if (host()) photoReady(); return; } // 🌐 다른 사람도 다 고르면 선장이 '찰칵' 시각을 알림
    C.ph.tp = t;
  }
  // 칸 lane(내 화면)이 포즈 id를 시작 — 처음 포즈가 나오면 사장님들도 (일반 포즈 랜덤, 배 위 자리 순서·씨앗으로 → 모든 PC에서 같은 포즈)
  function posed(lane, id, t, sfx = false) {
    const C = G.cine; C.ph.poses[lane] = id; world.photoEmote(lane, id, t, sfx);
    if (C.ph.bossT != null) return;
    C.ph.bossT = t;
    const r = rng((G.run.seed ^ 0xf070) >>> 0), pool = [...BOSS_POSES];
    for (let g = 0; g < 3; g++) { const k = pool.splice(Math.floor(r() * pool.length), 1)[0], l = G.toL(g); if (!G.humans.includes(l)) world.photoEmote(l, k, t + 0.1 + r() * 0.3); }
  }
  // 🌐 선장: 사람 모두 포즈를 골랐으면 '하나·둘·찰칵' 시작 시각을 알림 (찰칵 = 그 + snap초)
  function photoReady() {
    const C = G.cine; if (!C || C.kind !== 'photo' || C.ph.tp != null || !host()) return;
    if (!G.humans.every((h) => C.ph.poses[h])) return;
    const at = nowS() + 0.1; send({ k: 'snap', at: shared(at) }); setSnap(at);
  }
  function setSnap(at) { const C = G.cine; if (C?.kind === 'photo' && C.ph.tp == null) C.ph.tp = at - C.t0; }
  // 돌아가기(들고 돌아감 · 3막까지 다 잡음): 귀항 → 📸 기념사진 → 결과 · 🏠 서버에 '들고 돌아왔어요'(📏 명예의 전당, page.js — supabase/74)
  const goHome = (outcome) => (G.onHome?.(G.R.a, G.run.sizes[G.R.a]), cine('home', () => cine('photo', () => finish({ outcome }))));
  G.photoPick = photoPick; G.PH = PH;
  // 내 감정표현 4칸 (시안: 계정 연결 전이라 기본 4개 · 주소 ?emote=v,heart,dance,angler) — 온라인 연결 때 옷장 4칸으로
  G.mySlots = ['v', 'gyaru', 'dance', 'angler'];
  function skipCine() {
    if (G.mode !== 'cine') return;
    const C = G.cine;
    if (!G.net) { snd.tok(); endCine(); return; }
    if (C.kind === 'photo' && !C.snapped) return; // 🌐 사진은 다 같이 찍을 때까지
    if (C.skips.has(me)) return;
    snd.tok(); C.skips.add(me); send({ k: 'skip', what: 'cine', kind: C.kind, g: G.toG(me) }); cineSkipCheck();
  }
  // 🌐 선장: 사람 모두 건너뛰기를 눌렀으면 장면 끝을 알림
  function cineSkipCheck() { const C = G.cine; if (C && host() && G.humans.every((h) => C.skips.has(h))) cineEndNow(); }
  function cineEndNow() { const C = G.cine; if (!C) return; const t = nowS(); send({ k: 'cineEnd', kind: C.kind, at: shared(t) }); endCine(t); }
  // 🔥 열기 0 → 1: 물고기가 가까워질수록(한 방 성공마다) — 마지막 한 방 직전 = 1. 음악 겹·효과음·화면·3D 연출이 모두 이것을 따름 (TUNE.hype 0 = 끔)
  const hypeOf = (R) => (!TUNE.hype || R.tut ? 0 : R.need > 1 ? Math.min(1, R.depth / (R.need - 1)) : 1);
  // 막 a 시작 (같은 씨앗이면 같은 순서). practice = 그 막 앞 연습부터 (TUNE.tut 켬 + 그 막에 연습 내용이 있을 때)
  function startAct(a, practice = !!TUNE.tut) {
    const run = G.run, seed = run.seed, t0 = now0();
    // 🎬 1단계 대어 첫 조우 컷: 1막 연습 뒤 · 1막 본게임 직전 (2.6초, 건너뛰기 가능)
    if (a === 0 && !practice && !run.met && TUNE.cine) {
      run.met = true;
      world.setFish(BIG_FISH[0].id);
      return cine('encounter', () => startAct(0, false));
    }
    const back = takePend(2 * a + (practice ? 0 : 1)); // 🌐 다시 타는 사람: 이 막부터 사람
    // 순서표 = 배 위 자리 번호로 (모든 PC가 같게). 진짜 막의 사람 칸 = 기록에서 '이 막 전까지' 바뀐 것 (소식이 조금 늦게 와도 같게)
    const tsch = practice && makeTutorial(TUNE, { act: a, lanes: 3, humans: humansG() });
    const key = 2 * a + (tsch ? 0 : 1);
    if (!tsch) back.push(...takePend(key));
    // 진짜 막 = 순서표를 조금씩(지금 + ahead박 앞까지) 만듦 → 판정 점수로 '!'가 앞당겨질 수 있게 (⚡ earn) · 연습 = 고정 표
    const sch = tsch || scheduler(seed, TUNE, { act: a, lanes: 3, humans: humansAt(key, -1e9) });
    const tut = !!sch.tut;
    if (sch.step) for (const c of G.hist) if (c.k === key) sch.setHumans(humansAt(key, c.b), c.b);
    const C = Math.round(TUNE.countIn);
    const song = makeSong({ grade: GRADES[a], bpm: sch.bpm, genre: null }, rng((seed ^ 0x5eed) + a));
    const R = {
      a, key, sch, C, song, need: Math.max(1, Math.round(at('need', a))), base: 0, aOff: 0, sched: -C, lastBeat: -C - 1, pulse: 0, accent: false,
      depth: 0, done: false, caught: false, endAt: 0, hitstop: 0, flash: 0, said: new Set(), tut, skips: new Set(), hinted: new Set(),
      evs: [], evN: 0, gen: sch.step ? sch : null, ahead: Math.ceil(Math.max(1, at('shrink', a), at('counterLead', a))) + 3, // ahead = 원이 보이기 전에 미리 만들어 둘 박
      hold: null, // 내가 꾹 누르고 있는 줄 풀림
      hypeV: 0, // 열기 (부드럽게 따라감, 화면·3D용)
      focusV: 0, focusOpen: 0, focusLane: -1, finalSplat: null, // 🎬 2단계: '!' 집중 모드 · 마지막 한 방 풀스크린 철퍼덕
      dlog: [], chkT: 0, // 🌐 수심이 바뀐 박 기록 [박, 수심] · 선장 확인값 보낸 때
      marks: [], // 판정 글자 { lane, res, at, d, big }
      cheers: [], // 📣 '!' 응원하기 원 (둘·셋 박, '!' 안 받은 칸)
      bubbles: [], // 💬 머리 위 말풍선 ('에이…', 빈 박자 응원)
      crisis: null, lastFall: null, // 🛟 4단계 나이스 커버
      grpDone: new Set(), // 결과를 낸 반격·릴레이·영차
      rests: [],
      team: { s: 0, n: 0 }, // 📏 이 막 세 사람 판정 점수 합·수 (Perfect 1 · Good 0.6 · Miss 0) → 잡은 크기
      stats: tut ? { P: 0, G: 0, M: 0, chances: 0, bangP: 0, bangG: 0, bangM: 0 } : run.stats, // 연습은 기록에 안 셈
      laneFx: [0, 1, 2].map(() => ({ flash: 0, col: '255,210,60' })),
    };
    world.endFinalSplat?.();
    grow(R, -C);
    R.base = now0() + (tut ? 1.8 : 1.5) - sch.timeOf(-C); // 막 이름을 잠깐 보여 준 뒤 카운트
    if (audioCtx()) R.aOff = clockOff();
    G.R = R; G.mode = 'play'; G.vote = null; G.msgs.length = 0;
    if (tut) {
      say(-1, `📖 ${a + 1}막 연습`, { size: 54, color: '#8fe0ff', y: 0.3, life: 1.7, rise: 0, tag: 'banner' });
      say(-1, '실패해도 괜찮아요 · 다 같이 건너뛰기를 누르면 바로 시작', { size: 22, y: 0.39, life: 1.7, rise: 0, tag: 'banner2' });
    } else {
      say(-1, ACT_CHAPTERS[a] || `${a + 1}막 · ${BIG_FISH[a].grade} ${REWARDS[a]}`, { size: 48, color: '#ffd23a', y: 0.28, life: 1.45, rise: 0, tag: 'banner' });
      say(-1, `${BIG_FISH[a].grade} ${REWARDS[a]} · ${sch.bpm} BPM · ${Math.round(sch.timeOf(sch.total))}초 · 한 방 ${R.need}번`, { size: 22, y: 0.38, life: 1.45, rise: 0, tag: 'banner2' });
    }
    if (tut || !TUNE.tut) old(a ? 'deep' : 'start', 0.4);
    for (let i = 0; i < 3; i++) world.strain(i, false);
    world.fishTo(1); world.setFish(BIG_FISH[a].id);
    if (back.length && G.net && host()) G.onRejoinStart?.(back, { a, practice: tut, at: shared(t0) }); // 🌐 선장: 다시 탄 사람에게 판 상태를 보내 줌
  }
  // 🌐 다시 타기: 막 key까지 기다리던 자리 → 지금부터 사람 (돌려줌 = 그 자리들)
  function takePend(key) {
    const got = G.pend.filter((p) => p.k <= key).map((p) => p.g);
    if (!got.length) return got;
    G.pend = G.pend.filter((p) => p.k > key);
    for (const g of got) G.cur[g] = 'h';
    refresh();
    return got;
  }
  const rtNow = () => nowS() - G.R.base;
  // 🌐 막 key의 박 b에 자리마다 상태 (기록 = 그 박부터 바뀜) · humansAt = 그때 사람 자리(배 위 자리 번호 — 순서표용)
  function stAt(key, b) { const s = G.seat0.slice(); for (const c of G.hist) if (c.k < key || (c.k === key && c.b <= b)) s[c.g] = c.st; return s; }
  const humansAt = (key, b) => { const s = stAt(key, b); return [0, 1, 2].filter((g) => s[g] === 'h'); };
  // 원 e를 누가 맡나: 지금 빠진 칸은 바로(사장님 판정은 미리 정해져 모든 PC가 같음) · 아니면 그 박의 상태
  function stOf(e) { const g = G.toG(e.lane), now = G.cur[g]; return now !== 'h' ? now : stAt(G.R.key, e.beat)[g]; }
  const human = (e) => stOf(e) === 'h';
  const mineH = (e) => e.lane === me && human(e); // 내가 누를 원
  // 순서표를 박 b + ahead까지 만들고 새 원을 R.evs에 붙임
  function grow(R, b) {
    const S = R.sch;
    if (R.gen) R.gen.until(b + R.ahead);
    R.rests = (S.rests || []).map((o) => ({ ...o, lane: G.toL(o.lane) })); // 쉬는 중 (자리 → 내 화면 칸)
    const addedSpikes = [];
    for (; R.evN < S.events.length; R.evN++) {
      const e = S.events[R.evN];
      const wt = e.kind === 'spike' ? e.bang : (e.kind === 'counter' || e.kind === 'heave') ? e.warn : e.kind === 'relay' ? (e.ri ? e.beat - 1 : e.warn) : Math.floor(e.beat) - 1;
      const ev = { ...e, lane: G.toL(e.lane), t: S.timeOf(e.beat), tEnd: e.kind === 'reel' ? S.timeOf(e.end) : 0, warnT: S.timeOf(wt), res: null, tail: null, at: 0, d: 0, warned: false, boost: 0, boostShown: 0 };
      R.evs.push(ev);
      if (ev.kind === 'spike') addedSpikes.push(ev);
    }
    // 📣 '!' 응원하기 원 생성 (둘·셋 박, '!'를 안 받은 칸마다 2박 — 안 눌러도 벌칙 없음). 여러 명 '!'는 응원 원을 같이 씀 · 3명 '!'면 응원 없음
    if (TUNE.cheer && addedSpikes.length) {
      for (const sp of addedSpikes) {
        if (sp.cheers) continue;
        const sibs = R.evs.filter((x) => x.kind === 'spike' && x.bang === sp.bang), strikeLanes = new Set(sibs.map((x) => x.lane));
        sp.cheers = []; for (const x of sibs) x.cheers = sp.cheers;
        for (let l = 0; l < 3; l++) {
          if (strikeLanes.has(l)) continue;
          for (let ci = 0; ci < 2; ci++) {
            const bt = sp.bang + 1 + ci;
            const c = { bang: sp.bang, beat: bt, t: S.timeOf(bt), lane: l, ci, sp, hit: null, cpuHit: R.tut ? true : cpuCheerHit(S.seed, R.a, sp.bang, G.toG(l), ci, at('cpuCheer', R.a)) };
            sp.cheers.push(c); R.cheers.push(c);
          }
        }
      }
    }
  }
  // ⚡ 판정 점수 → 다음 '!'까지 남은 당김을 줄임 (k = 꾹 시작·끝 반씩, 반격·릴레이·영차 세 칸 평균)
  // 📏 잡은 크기(cm, 사용자 확정 12/7 — 혼자 낚시 cmOf·행운 주사위·월척/대물/괴물 재활용):
  //   기본 주사위 1개 + 팀 실력(판정 평균) 추가 주사위(0~sizeDiceMax) + 📣 응원 성공 보너스 주사위(막당 최대 +3)
  const tally = (res) => { const T = G.R.team; if (G.R.tut || G.R.done) return; T.n++; T.s += res === 'Perfect' ? 1 : res === 'Good' ? 0.6 : 0; };
  function fishSize(R, mashAdj = 0) { // mashAdj = 💪 연타 게이지 주사위(+1 ~ −2, 12/8)
    // 🌐 남의 판정이 늦게 올 수 있어 '마지막 한 방 1박 전까지 나온 판정'으로 셈 (모든 PC가 같은 값)
    const lim = (R.evs.filter((e) => e.kind === 'spike' && e.res === 'Perfect').pop()?.beat ?? 1e9) - 1, sc = (r) => (r === 'Perfect' ? 1 : r === 'Good' ? 0.6 : 0);
    let n = 0, sum = 0;
    for (const e of R.evs) {
      if (e.res && e.beat <= lim) { n++; sum += sc(e.res); if (e.covered) sum += 1; }
      if (e.kind === 'reel' && e.tail && e.tail !== 'skip' && e.end <= lim) { n++; sum += sc(e.tail); }
    }
    const avg = n ? sum / n : 0.5;
    const maxSkillDice = Math.max(0, Math.round(TUNE.sizeDiceMax ?? 3));
    const skillDice = Math.min(maxSkillDice, avg >= 0.93 ? 3 : avg >= 0.84 ? 2 : avg >= 0.72 ? 1 : 0);
    const cheerDice = Math.min(3, R.evs.filter((e, i, a) => e.kind === 'spike' && e.res === 'Perfect' && e.boost >= 1 && a.findIndex((x) => x.kind === 'spike' && x.bang === e.bang) === i).reduce((acc, e) => acc + Math.round((TUNE.cheerDice || 0) * (e.boost >= 2 ? 2 : 1)), 0));
    const dice = Math.max(1, 1 + skillDice + cheerDice + mashAdj);
    const u = luckyU(dice, rng((G.run.seed ^ 0x51e) + R.a));
    const s = round1(cmOf(u));
    const base = at('fishBase', R.a) || BIG_FISH[R.a]?.base || 350;
    const cm = bfCmOfScore(R.a, s, base);
    const tier = sizeTier(s);
    const vis = 1 + TUNE.sizeVis * Math.max(-0.8, Math.min(1.6, (s - 50) / 50));
    return { cm, s, tier, dice, vis };
  }
  // kind = pull·reel·tail(꾹 끝)·counter·heave·relay · rb = 판정이 나온 박 → 순서표엔 BONUS_LAG박 뒤에 들어감(모든 PC 같게) · ⚡ 앞당김 + 🎯 Miss 늦춤(12/8, schedule.js ringBonus)
  const earn = (kind, res, rb, n) => { const R = G.R; if (!R.gen || R.done) return; const x = ringBonus(TUNE, R.a, kind, res, { n }); if (x) R.gen.bonus(x, rb); };
  // 🕊️🌊🐳 3막 방해 단계 (2e): 한 방 성공 수 = 단계(최대 3) — 반격에 밀리면 같이 내려감 · 연습엔 없음
  const jamLvl = (R) => (R.tut ? 0 : Math.min(at('jam', R.a), 3, R.depth));
  const hashB = (b) => { let x = (G.run.seed ^ Math.imul(b + 7, 0x9e3779b1)) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; }; // 박마다 같은 판이면 같은 방해
  function jamBeat(R, b, rt) {
    const L = jamLvl(R), S = R.sch;
    if (L >= 1 && b % 8 === 4 && hashB(b) < 0.6) { // 갈매기: 칸 앞을 휙 / 가끔 찌에 내려앉음
      const lane = G.toL(Math.floor(hashB(b + 1000) * 3));
      world.gull(lane, hashB(b + 2000) < 0.35 ? 'perch' : 'cross', S.spb);
      if (!R.saidGull) { R.saidGull = true; say(lane, '🕊️ 갈매기다!', { size: 26, color: '#ffffff', y: 0.22, life: 1.2 }); }
    }
    if (L >= 2 && b % 16 === 12) { R.wave = { t: rt, life: S.spb * 2 }; world.wave(); say(-1, '🌊 물벼락!', { size: 40, color: '#e8f6ff', y: 0.24, life: S.spb * 2, rise: 0, tag: 'jam' }); }
    if (L < 3) { if (R.fogOn) R.fogOn.to = b; R.fogOn = null; } // 밀려서 단계가 내려가면 그 박에서 걷힘
    else if (!R.fogOn && b >= (R.fogNext || 0)) {
      const n = Math.round(TUNE.fogBeats); R.fogOn = { from: b, to: b + n }; (R.fogs ||= []).push(R.fogOn); R.fogNext = b + n * 2; // R.fogs = 물안개 구간들(hud.js가 원마다 '나타날 때 물안개였나'를 봄) world.spout();
      say(-1, '🐳 고래가 물을 뿜었다!', { size: 40, color: '#e8f6ff', y: 0.22, life: S.spb * 4, rise: 0, tag: 'jam' });
      say(-1, '원이 흐려져요… 박자를 믿어요!', { size: 22, color: '#ffffff', y: 0.29, life: S.spb * 4, rise: 0, tag: 'jam2' });
    }
    if (R.fogOn && b >= R.fogOn.to) R.fogOn = null;
  }
  // ⏱️ 추가시간 (사용자 12/5, 오버워치 느낌): 막 시간이 다 됐는데 '마지막 한 방'만 남았으면 '!' 한 번 더 — 성공하면 잡음, 놓치면 끝 · 글자 안내 없음(시간 막대만 깜빡임, 사용자 12/5)
  //  돌려주는 값 true = 아직 판정 안 난 '!'가 있어 기다림 (노래·막 끝을 잠깐 멈춤)
  function tryOT(R) {
    if (R.otUsed || R.tut || !TUNE.ot || R.caught || R.done || !R.gen?.overtime) return false;
    if (R.evs.some((e) => e.kind === 'spike' && !e.res)) return true;
    if (R.depth !== R.need - 1) return false;
    R.otUsed = true; R.ot = true; R.gen.overtime(); grow(R, rtNow() / R.sch.spb);
    return false;
  }
  const heatNow = (R) => Math.min(3, Math.round(TUNE.heat) + (TUNE.hype ? R.depth : 0));
  const spikeAt = (b) => G.R.evs.find((e) => e.kind === 'spike' && b >= e.bang && b < e.beat); // 긴장 4박 중인 '!'

  // 박 b의 소리 (when = 오디오 시각)
  function playAt(b, when) {
    const R = G.R, S = R.sch;
    if (b < 0) { const k = b + R.C; countTick(k >= R.C - 1 ? 3 : 0, when); return; }
    if (b >= S.total) return;
    if (R.a >= 2) rainBeat(when, S.spb); // 🌧️ 3막 폭풍전야 빗소리
    melodyAt(b, when);
    const sp = spikeAt(b);
    if (sp) { // '!' 하나·둘·셋·넷 (TUNE.tense: 0 노래 멈춤 · 1 빌드업 = 드럼·베이스만 + 스네어 굴림·쏴아 · 2 노래 그대로 + 똑)
      const k = b - sp.bang, m = Math.round(TUNE.tense);
      if (!m) { tenseBeat(k, when, S.spb); return; }
      playBeat(R.song, b, when, S.spb, m === 2 ? heatNow(R) : 0, m === 1);
      if (m === 2) hypeBeat(hypeOf(R), R.song, b, when, S.spb);
      buildUp(k, when, S.spb, m);
      return;
    }
    const ctr = R.evs.find((e) => e.kind === 'counter' && b >= e.warn && b <= e.beat);
    if (ctr) counterTick(b - ctr.warn, ctr.beat - ctr.warn, when, S.spb); // 반격 예고: 경보 '삐용' 올라감 + 반격 박 쾅 (음악 위에 겹침)
    const hv = R.evs.find((e) => e.kind === 'heave' && b >= e.warn && b <= e.beat);
    if (hv) heaveTick(b - hv.warn, hv.beat - hv.warn, when, S.spb); // 💪 다 같이 영차! 밝은 예고음
    if (R.evs.some((e) => e.kind === 'spike' && e.beat === b)) { tone(150, 40, 0.3, { gain: 0.5, at: Math.max(0, when - audioCtx().currentTime) }); return; } // 한 방 박: 쿵 하나 (결과 소리는 누른 뒤)
    // 음악 겹 = 기본 겹(TUNE.heat, 0이면 1막이 듬성해 박이 흐릿) + 한 방 성공 수 (최대 3) → 그 위에 열기 겹(hypeBeat)
    playBeat(R.song, b, when, S.spb, heatNow(R));
    hypeBeat(hypeOf(R), R.song, b, when, S.spb);
  }

  // 🌐 남의 칸(다른 사람·사장님) 멜로디 = 박에 맞춰 미리 걸어 둠 (메모 12/5: 결과가 도착할 때 울리면 박이 밀려서).
  //  사장님 = 미리 정해진 판정대로 · 다른 사람 = 맞혔다고 보고(놓쳤으면 나중에 휘청만) · 내 칸 = 누를 때
  function melodyAt(b, when) {
    const R = G.R, dt = Math.max(0, when - audioCtx().currentTime);
    for (const e of R.evs) {
      if (mineH(e) || e.kind === 'spike' || e.kind === 'counter' || e.kind === 'heave') continue;
      const cpu = !human(e), start = cpu ? (e.cpu ?? 'Perfect') : e.res || 'Good';
      if (Math.floor(e.beat) === b && start !== 'Miss') playMelody(e.lane, R.song, b, start === 'Perfect', Math.random, e.len, dt + (e.beat - b) * R.sch.spb); // 🥁 반 박 원은 반 박 늦게
      if (e.kind === 'reel' && e.end === b && start !== 'Miss') { const t = cpu ? (e.cpuTail ?? 'Perfect') : e.tail || 'Good'; if (t !== 'Miss' && t !== 'skip') playMelody(e.lane, R.song, b, t === 'Perfect', Math.random, 0, dt); }
    }
  }

  // 📣 '!' 응원하기 판정 평가 & 연출 (둘·셋 응원 결과 반영 → 넷 박까지 안정적으로 충전!)
  function evalSpikeBoost(R, sp, announce = false) {
    if (!sp?.cheers?.length || sp.res) return;
    const st = stAt(R.key, sp.bang), sibs = R.evs.filter((x) => x.kind === 'spike' && x.bang === sp.bang);
    let hits = 0, humHits = 0;
    for (const c of sp.cheers) if (c.hit === true) { hits++; if (st[G.toG(c.lane)] === 'h') humHits++; }
    const hCount = [0, 1, 2].filter((g) => st[g] === 'h').length;
    const lvl = cheerEval(hits, humHits, hCount, sp.cheers.length);
    if (lvl > sp.boost) for (const x of sibs) x.boost = Math.max(x.boost || 0, lvl);
    if (sp.boost >= 1 && (sp.boost > sp.boostShown || (announce && !sp.boostShown))) {
      sp.boostShown = sp.boost;
      cheerCharged(sp.boost >= 2);
      for (const x of sibs) { R.laneFx[x.lane].flash = 1.0; R.laneFx[x.lane].col = sp.boost >= 2 ? '255,140,40' : '255,215,70'; }
      say(sibs.length > 1 ? -1 : sp.lane, sp.boost >= 2 ? '🔥 초강력 응원!' : '📣 응원 성공!', { size: 32, color: sp.boost >= 2 ? '#ffb02e' : '#ffe875', y: 0.42, life: 1.35, tag: 'boost' });
    }
  }
  // 🛟 4단계 나이스 커버: 누군가 휘청이거나 바다에 빠졌을 때 바로 다음 차례 사람이 Perfect로 받아내면 발동
  const markCrisis = (R, lane, beat, isHuman) => { R.crisis = { lane, beat, human: isHuman }; };
  const canCover = (R, e) => !!(R.crisis && R.crisis.lane !== e.lane && e.beat > R.crisis.beat && e.beat - R.crisis.beat <= 6);
  function triggerCover(R, e, covLane, det = true) {
    if (covLane < 0 || covLane > 2) return;
    R.crisis = null;
    niceCoverSfx();
    world.rescue(covLane);
    bubble(covLane, '구해줬다!', '#a8f0ff', 1.6);
    say(e.lane, '🛟 나이스 커버!', { size: 34, color: '#7ce8ff', y: 0.25, life: 1.35, rise: 8, tag: 'cover' });
    R.laneFx[e.lane].flash = Math.max(R.laneFx[e.lane].flash, 0.85); R.laneFx[e.lane].col = '102,232,255';
    if (!R.tut) G.run.award.covers[G.toG(e.lane)]++;
    if (det) {
      e.covered = true;
      if (!R.tut && R.gen && TUNE.earn && !R.done) R.gen.bonus(earnBonus(TUNE, 'Perfect'), e.beat);
    }
  }

  function resolveCheer(c, ok, isMine) {
    if (c.hit !== null) return;
    c.hit = !!ok;
    const R = G.R;
    if (!ok) return; // 놓쳐도·안 눌러도 벌칙 없음!
    if (isMine && G.net) send({ k: 'cheer', act: R.a, tut: R.tut ? 1 : 0, bang: c.bang, g: G.toG(me), ci: c.ci });
    if (!R.tut) G.run.award.boosts[G.toG(c.lane)]++;
    world.cheerAnim(c.lane);
    if (isMine || !G.net) cheerTap(c.ci);
    R.laneFx[c.lane].flash = 0.55; R.laneFx[c.lane].col = '255,224,102';
    say(c.lane, '📣 응원!', { color: '#ffe875', size: 24, y: 0.44, life: 0.65, tag: `ch${c.lane}` });
    evalSpikeBoost(R, c.sp, false);
  }

  function press() {
    G.pressFx = 1;
    const R = G.R;
    if (R?.mash && G.mode === 'play') return mashPress(R); // 💪 끌어올려!! 연타 중
    if (!R || G.mode !== 'play' || R.hold) return; // 꾹 누르는 중엔 다른 손가락 눌러도 무시
    const rt = rtNow();
    let near = null, bd = 1e9;
    for (const e of R.evs) if (!e.res && mineH(e)) { const d = Math.abs(rt - e.t); if (d < bd) { bd = d; near = e; } }
    // 📣 '!' 응원하기(둘·셋 박, '!' 안 받은 칸의 응원 원): 판정 구간 안이면 응원 성공 (벌칙 없음)
    let nearCh = null, cd = 1e9;
    for (const c of R.cheers) if (c.lane === me && c.hit === null && !c.sp.res && human({ lane: me, beat: c.beat })) { const d = Math.abs(rt - c.t); if (d < cd) { cd = d; nearCh = c; } }
    const gd = at('goodMs', R.a) / 1000;
    if (nearCh && cd <= gd && (!near || cd < bd)) { resolveCheer(nearCh, true, true); return; }
    if (!near || bd > 0.25) { snd.tap(); return; } // 내 차례가 아닐 때 누르면 작은 '톡'만 (헛 낚시질 응원은 뺌, 사용자 12/8)
    const a = near.act, P = at(near.kind === 'spike' ? 'spikeMs' : 'perfectMs', a) / 1000, Gd = at('goodMs', a) / 1000;
    let res = bd <= P ? 'Perfect' : bd <= Gd ? 'Good' : 'Miss', up = false;
    // 📣 응원 성공 상태: 주자가 아슬아슬한 Good(cheerSpikeMs 이내)을 쳐도 Perfect로 승격!
    const chP = Math.max(P, (at('cheerSpikeMs', a) || 85) / 1000);
    if (near.kind === 'spike' && res === 'Good' && near.boost >= 1 && bd <= chP) { res = 'Perfect'; up = true; }
    resolve(near, res, rt - near.t, near.kind === 'spike' ? { boost: near.boost, up } : {});
  }

  // 손을 뗌 (꾹 누르던 줄 풀림의 끝 원 판정) — 너무 일찍 떼면 놓침
  function release() {
    const R = G.R; if (!R || G.mode !== 'play' || !R.hold) return;
    const e = R.hold, d = rtNow() - e.tEnd, ad = Math.abs(d), a = e.act;
    resolveTail(e, ad <= at('perfectMs', a) / 1000 ? 'Perfect' : ad <= at('goodMs', a) / 1000 ? 'Good' : 'Miss', d);
  }
  const mark = (e, res, d, big = false) => G.R.marks.push({ lane: e.lane, res, at: rtNow(), d, big });

  // 줄 풀림 끝 (떼기)
  function resolveTail(e, res, d = 0) {
    const R = G.R;
    const mine = mineH(e);
    if (mine && G.net) send({ k: 'res', g: G.toG(me), kind: e.kind, beat: e.beat, tail: 1, res, d, act: R.a, tut: R.tut ? 1 : 0 });
    e.tail = res; if (R.hold === e) R.hold = null;
    tally(res);
    earn('tail', res, e.end);
    world.strain(e.lane, false); mark(e, res, d);
    if (e.lane === me) R.stats[res[0]]++;
    if (res === 'Miss') {
      markCrisis(R, e.lane, e.end, human(e));
      world.wobble(e.lane); laneSfx(e.lane, 'noteMiss'); snd.splash(0.6);
      say(e.lane, d < 0 ? '너무 일찍 뗐다!' : '휘청!', { color: '#c9d3e0', size: 28, tag: `reel${e.lane}` });
      R.laneFx[e.lane].flash = 0.6; R.laneFx[e.lane].col = '120,150,190';
      return;
    }
    world.hold(e.lane, res === 'Perfect');
    if (mine) playMelody(e.lane, R.song, e.end, res === 'Perfect'); // 남의 칸 멜로디는 박에 맞춰 미리 (playAt)
    say(e.lane, res === 'Perfect' ? '탁! 감았다!' : '감았다', { color: res === 'Perfect' ? '#d9c2ff' : '#ffffff', size: res === 'Perfect' ? 32 : 26, tag: `reel${e.lane}` });
  }

  function resolve(e, res, d = 0, extra = {}) {
    const R = G.R, mine = mineH(e), isH = human(e);
    // 🛟 나이스 커버 결정: 사람 차례는 본인(발신자)이 확정해 res에 cov 플래그 전송 → 모든 PC 동일(desync 0)
    let covLane = -1, covDet = false;
    if (mine) {
      if (res === 'Perfect' && canCover(R, e)) { covLane = R.crisis.lane; covDet = true; }
    } else if (isH) {
      if (extra.cov) { covLane = extra.covG != null ? G.toL(extra.covG) : (R.crisis?.lane ?? -1); covDet = true; }
    } else if (res === 'Perfect' && canCover(R, e)) {
      covLane = R.crisis.lane; covDet = !G.net || !R.crisis.human;
    }
    if (mine && G.net) send({ k: 'res', g: G.toG(me), kind: e.kind, beat: e.beat, res, d, act: R.a, tut: R.tut ? 1 : 0, ...(extra.boost ? { boost: extra.boost } : {}), ...(extra.up ? { up: 1 } : {}), ...(covLane >= 0 ? { cov: 1, covG: G.toG(covLane) } : {}) });
    e.res = res; e.at = rtNow(); e.d = d;
    tally(res);
    mark(e, res, d, e.kind === 'spike');
    if (covLane >= 0) triggerCover(R, e, covLane, covDet);
    else if (R.crisis && R.crisis.lane !== e.lane && e.beat > R.crisis.beat) R.crisis = null;
    const fx = R.laneFx[e.lane];
    if (e.kind === 'reel') { // 줄 풀림 시작: 맞으면 꾹 (끝 원까지) · 놓치면 끝 판정 없이 휘청 (한 번만 놓침)
      if (mine) R.stats[res[0]]++;
      earn('reel', res, e.beat);
      if (res === 'Miss') {
        e.tail = 'skip';
        markCrisis(R, e.lane, e.beat, isH);
        world.wobble(e.lane); laneSfx(e.lane, 'noteMiss'); snd.splash(0.8);
        say(e.lane, '줄이 쭉 풀렸다…', { color: '#c9d3e0', size: 26 });
        fx.flash = 0.6; fx.col = '120,150,190';
        return;
      }
      if (mine) R.hold = e;
      world.strain(e.lane, true); reelOut(e.tEnd - e.t);
      if (mine) playMelody(e.lane, R.song, e.beat, res === 'Perfect', Math.random, e.len);
      say(e.lane, '꾹~ 버텨!', { color: '#d9c2ff', size: 30, life: Math.min(0.9, e.tEnd - e.t), tag: `reel${e.lane}` });
      fx.flash = 0.5; fx.col = '217,194,255';
      return;
    }
    if (e.kind === 'counter') { // 반격: 각자 칸 판정 → 세 칸 다 나오면 결과(counterResult)
      if (mine) R.stats[res[0]]++;
      earn('counter', res, e.beat);
      if (res === 'Miss') { markCrisis(R, e.lane, e.beat, isH); world.fail(e.lane, 'knock'); fx.flash = 0.7; fx.col = '255,90,74'; say(e.lane, '벌러덩!', { color: '#ffb3a0', size: 32 }); } // B급: 뒤로 벌러덩
      else { world.hold(e.lane, res === 'Perfect'); say(e.lane, res === 'Perfect' ? '막았다!' : '막음', { color: res === 'Perfect' ? '#ffd23a' : '#fff', size: res === 'Perfect' ? 30 : 24 }); }
      const grp = R.evs.filter((x) => x.kind === 'counter' && x.grp === e.grp);
      if (grp.every((x) => x.res) && !R.grpDone.has(e.grp)) { R.grpDone.add(e.grp); counterResult(grp); }
      return;
    }
    if (e.kind === 'relay') { // 🌊 1막·3막 릴레이 패스: 1박마다 아무 칸으로 바통(1막 6 · 3막 8번, 12/8)
      if (mine) R.stats[res[0]]++;
      earn('relay', res, e.beat, e.rn);
      if (res === 'Miss') {
        markCrisis(R, e.lane, e.beat, isH);
        world.wobble(e.lane); laneSfx(e.lane, 'noteMiss'); snd.splash(0.6);
        say(e.lane, '휘청!', { color: '#c9d3e0', size: 28, tag: `pull${e.lane}` });
        fx.flash = 0.6; fx.col = '120,150,190';
      } else {
        world.hold(e.lane, res === 'Perfect');
        if (mine) playMelody(e.lane, R.song, e.beat, res === 'Perfect');
        fx.flash = 0.55; fx.col = '56,217,255';
        say(e.lane, res === 'Perfect' ? '따! 패스!' : '패스!', { color: res === 'Perfect' ? '#7ce8ff' : '#ffffff', size: res === 'Perfect' ? 32 : 26, tag: `pull${e.lane}` });
      }
      const grp = R.evs.filter((x) => x.kind === 'relay' && x.grp === e.grp);
      if (grp.length === (e.rn || 3) && grp.every((x) => x.res) && !R.grpDone.has('r:' + e.grp)) { R.grpDone.add('r:' + e.grp); relayResult(grp); }
      return;
    }
    if (e.kind === 'heave') { // 💪 2막·3막 다 같이 영차!(공격형 동시 박자, 놓쳐도 수심 후퇴 없음)
      if (mine) R.stats[res[0]]++;
      earn('heave', res, e.beat);
      if (res === 'Miss') {
        markCrisis(R, e.lane, e.beat, isH);
        world.wobble(e.lane); laneSfx(e.lane, 'noteMiss'); snd.splash(0.6);
        say(e.lane, '아깝다!', { color: '#c9d3e0', size: 28, tag: `pull${e.lane}` });
        fx.flash = 0.5; fx.col = '120,150,190';
      } else {
        world.hold(e.lane, res === 'Perfect');
        fx.flash = 0.65; fx.col = '62,224,138';
        say(e.lane, res === 'Perfect' ? '영차!!' : '영차!', { color: res === 'Perfect' ? '#ffd23a' : '#7fe3a0', size: res === 'Perfect' ? 32 : 26, tag: `pull${e.lane}` });
      }
      const grp = R.evs.filter((x) => x.kind === 'heave' && x.grp === e.grp);
      if (grp.length === 3 && grp.every((x) => x.res) && !R.grpDone.has('h:' + e.grp)) { R.grpDone.add('h:' + e.grp); heaveResult(grp); }
      return;
    }
    if (e.kind === 'pull') {
      if (mine) R.stats[res[0]]++;
      earn('pull', res, e.beat);
      if (res === 'Miss') {
        markCrisis(R, e.lane, e.beat, isH);
        world.wobble(e.lane); laneSfx(e.lane, 'noteMiss'); snd.splash(0.6);
        say(e.lane, '휘청!', { color: '#c9d3e0', size: 30, tag: `pull${e.lane}` }); // 🥁 묶음 원마다 글자가 겹치지 않게 같은 칸은 새 글자로
        fx.flash = 0.6; fx.col = '120,150,190';
        return;
      }
      world.hold(e.lane, res === 'Perfect');
      if (mine) playMelody(e.lane, R.song, e.beat, res === 'Perfect'); // 누가 버티든 랠리가 멜로디가 됨 (남의 칸은 박에 맞춰 미리 — playAt)
      say(e.lane, res === 'Perfect' ? '영차!' : '영차', { color: res === 'Perfect' ? '#ffd23a' : '#ffffff', size: res === 'Perfect' ? 32 : 26, tag: `pull${e.lane}` });
      return;
    }
    // 한 방 (+ 📣 응원 성공 반영 — 온라인에선 주자(발신자)의 boost를 그대로 따라 모든 PC 크기(cm) 일치)
    if (res === 'Perfect') { laneSfx(e.lane, 'hook', res); world.zap(e.lane); }
    const boost = !mine && isH ? (extra.boost || 0) : Math.max(e.boost || 0, extra.boost || 0);
    e.boost = boost;
    R.stats.chances++;
    if (R.tut) { // 연습: 수심은 그대로, 말만
      if (res === 'Perfect') {
        world.jump(e.lane, false); bangHit(false);
        if (boost >= 1) { friendshipPull(boost >= 2); world.teamPull(); }
        R.hitstop = 0.14; R.flash = 1; R.focusV = 0; R.focusOpen = 1; fx.flash = 1; fx.col = '255,215,70';
        say(e.lane, boost >= 1 ? '📣 응원 받아 끌어올리기! 진짜에선 수심 ▲' : '좋아요! 진짜에선 수심 ▲', { size: 28, color: '#ffd23a', y: 0.46, life: 1.4 });
      } else {
        markCrisis(R, e.lane, e.beat, isH);
        world.fail(e.lane, res === 'Good' ? 'hang' : 'fall'); if (res === 'Miss') { snd.splash(1); R.lastFall = { lane: e.lane, t: rtNow() }; }
        (res === 'Good' ? bangHold : snd.miss)();
        if (res === 'Miss' && boost >= 1) { cheerSigh(); for (let l = 0; l < 3; l++) if (l !== e.lane) bubble(l, '에이…', '#dfe8f5', 1.8); }
        say(e.lane, res === 'Good' ? '아깝다! 다섯에 딱 (Perfect만)' : '다섯에 딱 눌러요!', { size: 22, color: '#c9d3e0', y: 0.46, life: 1.4 });
      }
      return;
    }
    const sibs = R.evs.filter((x) => x.kind === 'spike' && x.bang === e.bang);
    if (sibs.length > 1) { // 👥 여러 명 '!'(사용자 확정 12/8 B): 모두 Perfect여야 수심 한 칸 ▲ — 한 명이라도 놓치면 실패
      if (res === 'Perfect') { R.stats.bangP++; G.run.award.bangP[G.toG(e.lane)]++; world.hold(e.lane, true); cheerTap(1); fx.flash = 0.9; fx.col = '255,215,70'; say(e.lane, 'Perfect!', { size: 32, color: '#ffd23a', y: 0.46, life: 1.1 }); }
      else spikeFail(R, e, res, isH, boost);
      if (!sibs.every((x) => x.res)) return;
      if (sibs.every((x) => x.res === 'Perfect')) {
        say(-1, `👥 ${sibs.length}명 모두 Perfect!`, { size: 32, color: '#ffe875', y: 0.31, life: 1.4, rise: 0, tag: 'multi' });
        const w = sibs.find((x) => x.lane === me) || sibs[0];
        return spikeWin(R, w, Math.max(...sibs.map((x) => x.boost || 0)), R.laneFx[w.lane]);
      }
      say(-1, '😣 한 명이라도 놓치면 실패! (모두 Perfect)', { size: 30, color: '#ffb3a0', y: 0.31, life: 1.6, rise: 0, tag: 'multi' });
      return;
    }
    if (res === 'Perfect') { R.stats.bangP++; G.run.award.bangP[G.toG(e.lane)]++; return spikeWin(R, e, boost, fx); }
    spikeFail(R, e, res, isH, boost);
  }
  // 한 방 성공 → 수심 ▲ (마지막이면 💪 연타 → 철퍼덕). 수심 바뀜은 순서표에도 알림(3막 '마지막 !' = 사람 모두, BONUS_LAG박 뒤)
  function spikeWin(R, e, boost, fx) {
      R.depth++; R.dlog.push([e.beat, R.depth]);
      R.gen?.depth?.(1, e.beat);
      const last = R.depth >= R.need, mash = last && !!TUNE.mash; // 💪 마지막 한 방 → (연타 켬) 3초 '끌어올려!!' 뒤에 철퍼덕
      if (last && !mash) return bigSplat(R, e.lane, 0, boost, fx);
      world.jump(e.lane, false); bangHit(false);
      if (boost >= 1) { friendshipPull(boost >= 2); world.teamPull(); }
      R.hitstop = 0.14; R.flash = 1; R.focusV = 0; R.focusOpen = 1; fx.flash = 1; fx.col = '255,215,70';
      if (boost >= 1) say(-1, boost >= 2 ? '🔥 초강력 응원 받아 끌어올리기!' : '📣 응원 받아 끌어올리기!', { size: 42, color: '#ffe875', y: 0.22, life: 1.5, rise: 6, tag: 'boost' });
      else if (!last) say(e.lane, '헉!', { size: 44, color: '#ffffff', y: 0.2, life: 1.1, rise: 10 });
      if (!last) say(e.lane, `▲ ${depthLabel(R.depth, R.need)}`, { size: 34, color: '#ffd23a', y: 0.46, life: 1.3 });
      if (!last && e.lane === me) old('good', 0.5);
      if (last) startMash(R, e); // 💪 끌어올려!! (끝나면 bigSplat)
      else if (TUNE.hype) {
        hypeUp(hypeOf(R)); R.hypeFlash = 1;
        if (R.depth === R.need - 1) say(-1, '🔥 마지막 한 방!', { size: 46, color: '#ffb02e', y: 0.24, life: 1.6, rise: 0 });
        else say(-1, '🔥 열기 UP!', { size: 34, color: '#ffb02e', y: 0.24, life: 1.2, rise: 0 });
      }
  }
  // 실패 B급 (사용자 12/5 + 3단계 반전 개그): Good = 끌려가 난간에 대롱 · Miss = 바다에 풍덩 (응원 성공했는데 Miss면 옆 사람 '에이…')
  function spikeFail(R, e, res, isH, boost) {
    markCrisis(R, e.lane, e.beat, isH);
    if (res === 'Good') { R.stats.bangG++; bangHold(); world.fail(e.lane, 'hang'); say(e.lane, '끌려갈 뻔! Perfect만 끌어올려요', { size: 20, color: '#7fe3a0', y: 0.46, life: 1.3 }); }
    else {
      R.stats.bangM++; G.run.award.falls[G.toG(e.lane)]++; R.lastFall = { lane: e.lane, t: rtNow() };
      snd.miss(); snd.splash(1); world.fail(e.lane, 'fall');
      say(e.lane, e.lane === me ? '풍덩! 빠졌다…' : `${G.names[e.lane] || '사장님'} 풍덩!`, { size: 30, color: '#c9d3e0', y: 0.46, life: 1.6 });
      if (boost >= 1) { cheerSigh(); for (let l = 0; l < 3; l++) if (l !== e.lane) bubble(l, '에이…', '#dfe8f5', 1.9); }
      if (e.lane === me) old('miss', boost >= 1 ? 1.4 : 0.5);
    }
  }

  // 🌊💪 릴레이·영차 묶음 결과 → '!' 순서: 모두 성공 = 앞당김 · 한 명이라도 놓침 = 늦춤(2·3막, 사용자 확정 12/8). 박 = 묶음 마지막 원(모든 PC 같게)
  function groupDone(R, kind, grp) {
    if (R.tut || !R.gen || R.done) return;
    const x = groupBonus(TUNE, R.a, kind, grp.map((e) => e.res));
    if (x) R.gen.bonus(x, Math.max(...grp.map((e) => e.beat)));
  }
  // 🎬 마지막 철퍼덕 (2단계 풀스크린 — 세 사람을 다 같이 깜). adj = 💪 연타 게이지 주사위
  function bigSplat(R, lane, adj, boost = 0, fx = null) {
    const size = fishSize(R, adj); // 📏 혼자 낚시 cmOf·행운 주사위로 크기 정함 → 화면 크기도 살짝 따라감
    R.size = size.cm; R.sizeScore = size.s; R.sizeTier = size.tier; R.sizeVis = size.vis;
    world.jump(lane, true, at('splatLen', R.a) * size.vis, size.vis); bangHit(true);
    if (boost >= 1) { friendshipPull(boost >= 2); world.teamPull(); }
    R.hitstop = 0.14; R.flash = 1; R.focusV = 0; R.focusOpen = 1; if (fx) { fx.flash = 1; fx.col = '255,215,70'; }
    say(-1, '수면이다!!', { size: 46, color: '#ffd23a', y: 0.3, life: 1.3 });
    R.done = true; R.caught = true; R.finalSplat = { t0: rtNow() }; R.endAt = rtNow() + 2.95; snd.win(true);
    world.onSplat = () => {
      splat(); splat();
      const tier = R.sizeTier;
      say(-1, '다 같이 깔렸다!!', { size: 48, color: '#ffffff', y: 0.22, life: 2.2, rise: 10 });
      say(-1, `${BIG_FISH[R.a].title} ${R.size}cm${tier ? ` ${tier.icon} ${tier.label}!` : '!'}`, { size: 58, color: tier ? tier.color : '#ffd23a', y: 0.34, life: 2.4, rise: 0 });
    };
  }
  // 💪 '끌어올려!!' 연타 (사용자 확정 12/8): 마지막 한 방(추가시간 포함) 뒤 mashSec(3)초 다 같이 연타 → 게이지 → 철퍼덕.
  //  시간은 순서표 시각(한 방 박 + 0.35초)부터 → 모든 PC 같은 창. 사장님 칸 = 자동 mashCpu번 · 빈칸 = 0.
  //  🌐 온라인: 0.5초마다 내 누른 수만 보내고(k:'mash'), 끝나면 선장이 최종 수를 정해 알림(k:'mashEnd') → 모든 PC 같은 크기. 선장 소식이 3초 넘게 없으면 스스로
  function startMash(R, e) {
    R.done = true; R.caught = true; R.endAt = Infinity;
    const t0 = e.t + 0.35;
    R.mash = { lane: e.lane, t0, end: t0 + TUNE.mashSec, mine: 0, sentN: -1, sentT: -1, autoT: 0, fin: null, view: { gauge: 0, taps: [0, 0, 0], left: TUNE.mashSec } };
    world.strain(0, true); world.strain(1, true); world.strain(2, true);
    mashStart();
    say(-1, '💪 끌어올려!!', { size: 64, color: '#ffd23a', y: 0.22, life: TUNE.mashSec + 0.35, rise: 0, tag: 'mash' });
    say(-1, '다 같이 연타! (스페이스 · 클릭)', { size: 26, color: '#ffffff', y: 0.3, life: TUNE.mashSec + 0.35, rise: 0, tag: 'mash2' });
  }
  const mashSt = (g) => G.cur[g]; // 자리 상태: h 사람 · b 사장님 · e 빈칸
  function mashTaps(R, rt, final) { // 칸(자리)마다 지금까지 누른 수
    const M = R.mash, k = Math.max(0, Math.min(1, (rt - M.t0) / TUNE.mashSec));
    return [0, 1, 2].map((g) => { const st = mashSt(g); if (st === 'b') return final ? Math.round(TUNE.mashCpu) : Math.floor(TUNE.mashCpu * k); if (st !== 'h') return 0; return G.toL(g) === me ? M.mine : (R.mashIn?.[g] || 0); });
  }
  function mashPress(R) {
    const M = R.mash, rt = rtNow();
    if (M.fin || rt < M.t0 - 0.1 || rt > M.end) return;
    M.mine++; G.pressFx = 1;
    world.tug(me); R.laneFx[me].flash = 0.5; R.laneFx[me].col = '255,215,70';
    mashTap(M.view.gauge);
  }
  function mashTick(R, rt) {
    const M = R.mash; if (M.fin) return;
    if (G.auto && rt >= M.t0 && rt <= M.end && rt - M.autoT >= 1 / 6) { M.autoT = rt; mashPress(R); } // ?auto=1: 1초에 6번
    const taps = mashTaps(R, rt, false), v = mashResult(TUNE, taps);
    for (let g = 0; g < 3; g++) { const l = G.toL(g); if (l !== me && taps[g] > (M.view.taps[g] || 0)) { world.tug(l); R.laneFx[l].flash = 0.4; R.laneFx[l].col = '255,215,70'; } }
    M.view = { gauge: v.gauge, taps, left: Math.max(0, M.end - rt) };
    if (G.net) {
      if (rt >= M.t0 && rt <= M.end + 0.3 && (rt - M.sentT >= 0.5 || (rt > M.end && M.sentN !== M.mine)) && M.sentN !== M.mine) { M.sentT = rt; M.sentN = M.mine; send({ k: 'mash', g: G.toG(me), n: M.mine, act: R.a }); }
      if (R.mashFinMsg) return mashFinish(R, R.mashFinMsg);
      if (host() && rt >= M.end + 0.6) { const t = mashTaps(R, rt, true); send({ k: 'mashEnd', act: R.a, taps: t }); return mashFinish(R, t); }
      if (rt >= M.end + 3) return mashFinish(R, mashTaps(R, rt, true));
      return;
    }
    if (rt >= M.end) mashFinish(R, mashTaps(R, rt, true));
  }
  function mashFinish(R, taps) {
    const M = R.mash; if (M.fin) return;
    const v = mashResult(TUNE, taps);
    M.fin = v; M.view = { gauge: v.gauge, taps: taps.slice(), left: 0 };
    G.msgs = G.msgs.filter((m) => m.tag !== 'mash' && m.tag !== 'mash2');
    for (let i = 0; i < 3; i++) world.strain(i, false);
    mashEnd(v.gauge);
    const txt = v.adj > 0 ? '💪 게이지 가득!' : v.adj === 0 ? '💪 영차!' : v.adj === -1 ? '😅 조금 모자라요…' : '😵 힘이 빠졌다…'; // 주사위 글자는 안 보임(사용자 12/8) — 크기에만 들어감
    say(-1, txt, { size: 34, color: v.adj > 0 ? '#ffd23a' : v.adj === 0 ? '#ffffff' : '#ffb3a0', y: 0.42, life: 2.2, rise: 0, tag: 'mash3' });
    if (!R.tut) { const aw = G.run.award; aw.mash ||= [0, 0, 0]; for (let g = 0; g < 3; g++) aw.mash[g] += taps[g] || 0; } // 💪 판 전체 연타 수(자리마다)
    bigSplat(R, M.lane, v.adj);
  }
  // 🌊💪 결과를 크게 (12/8 '무슨 원인지 모르겠다'): 성공 '⚡ 다음 ! 빨리 와요' / 실패 '⏳ ! 늦어져요' — 1막은 벌칙이 없어 실패 글만 다르게 · 연습은 '진짜에선'
  function coopSay(R, kind, ok) {
    const name = kind === 'relay' ? '🌊 릴레이' : '💪 영차';
    if (ok) { if (TUNE.earn && !R.done) say(-1, R.tut ? "⚡ 진짜에선 다음 '!' 빨리 와요" : "⚡ 다음 '!' 빨리 와요", { size: 34, color: '#ffe875', y: 0.31, life: 1.6, rise: 0, tag: 'coop2' }); return; }
    const late = (at('coopMiss', R.a) || 0) > 0;
    say(-1, `${name} 실패…`, { size: 44, color: '#ffb3a0', y: 0.24, life: 1.5, rise: 0, tag: 'coop' });
    say(-1, late ? (R.tut ? "⏳ 진짜에선 '!'가 늦어져요" : "⏳ '!' 늦어져요") : '😅 아깝다! (1막은 괜찮아요)', { size: 34, color: late ? '#ff9f7a' : '#dfe8f5', y: 0.31, life: 1.6, rise: 0, tag: 'coop2' });
  }
  // 🌊 릴레이 패스 결과: 전원 성공 시 '✨ 완벽한 호흡!' + 대어 휘청 + '!' 크게 앞당김
  function relayResult(grp) {
    const R = G.R, miss = grp.filter((x) => x.res === 'Miss').length;
    groupDone(R, 'relay', grp);
    coopSay(R, 'relay', !miss);
    if (miss) return;
    relayClear(); world.stagger(); R.flash = Math.max(R.flash, 0.45);
    for (const f of R.laneFx) { f.flash = Math.max(f.flash, 0.7); f.col = '56,217,255'; }
    say(-1, '✨ 완벽한 호흡!', { size: 44, color: '#7ce8ff', y: 0.24, life: 1.25, rise: 8, tag: 'coop' });
  }
  // 💪 다 같이 영차! 결과: 전원 성공 시 세 낚싯줄 금빛 + '!' 크게 앞당김 (놓쳐도 수심 후퇴 없음)
  function heaveResult(grp) {
    const R = G.R, miss = grp.filter((x) => x.res === 'Miss').length;
    G.msgs = G.msgs.filter((m) => m.tag !== 'heave2');
    groupDone(R, 'heave', grp);
    coopSay(R, 'heave', !miss);
    if (miss) return;
    heaveClear(); playMelody(grp[0].lane, R.song, grp[0].beat, true); world.goldLines(2.4); R.flash = Math.max(R.flash, 0.55);
    for (const f of R.laneFx) { f.flash = Math.max(f.flash, 0.85); f.col = '255,215,70'; }
    say(-1, '💪 다 같이 영차!!', { size: 46, color: '#ffd23a', y: 0.24, life: 1.3, rise: 8, tag: 'coop' });
  }

  // 반격 결과: 한 명이라도 놓치면 수심 한 칸 뒤로 (연습은 말만) · 다 막으면 멜로디 + '🛡️ 다 막았다!'
  function counterResult(grp) {
    const R = G.R, miss = grp.filter((x) => x.res === 'Miss').length;
    G.msgs = G.msgs.filter((m) => m.tag !== 'counter2');
    world.swarmEnd(!miss);
    R.stats.counters = (R.stats.counters || 0) + 1;
    if (!miss) {
      counterBlock(); playMelody(grp[0].lane, R.song, grp[0].beat, true);
      say(-1, '🛡️ 다 막았다!', { size: 40, color: '#ffd23a', y: 0.24, life: 1.1, rise: 6, tag: 'counter' });
      return;
    }
    R.stats.counterLost = (R.stats.counterLost || 0) + 1;
    counterFail(); R.flash = 0.6;
    if (R.tut) return say(-1, '진짜에선 수심 ▼ 한 칸! (연습은 괜찮아요)', { size: 30, color: '#ffb3a0', y: 0.24, life: 1.4, rise: 0, tag: 'counter' });
    if (R.depth > 0) { R.depth--; R.dlog.push([grp[0].beat, R.depth]); R.gen?.depth?.(-1, grp[0].beat); say(-1, `😱 밀렸다! ▼ ${depthLabel(R.depth, R.need)}`, { size: 40, color: '#ff8a7a', y: 0.24, life: 1.4, rise: 0, tag: 'counter' }); }
    else say(-1, '😱 밀렸다! (더 내려갈 곳은 없어요)', { size: 32, color: '#ff8a7a', y: 0.24, life: 1.4, rise: 0, tag: 'counter' });
  }

  // ── 막이 끝남: 잡았으면 투표(3막이면 끝) / 못 잡았으면 걸어 둔 보상 전부 잃음
  function endAct() {
    const R = G.R, run = G.run;
    clock = G.net ? R.base + R.endAt : nowS(); // 🌐 온라인은 순서표 시각으로 모두 같게 · 혼자는 지금 시각(저프레임에 장면이 잘리지 않게)
    try { endAct_(R, run); } finally { clock = null; }
  }
  function endAct_(R, run) {
    if (R.tut) return startAct(R.a, false); // 연습 끝 → 진짜 막
    R.hold = null; for (let i = 0; i < 3; i++) world.strain(i, false);
    if (!R.caught) {
      lineSnap();
      const r = { outcome: 'lost', lostAt: R.a, lost: [...run.caught] };
      G.onLost?.(R.a); // 💰 줄 끊김 → 서버에 알림(출항 참여 코인, 온라인만, page.js — supabase/105)
      const after = () => (G.plaza ? cine('home', () => finish(r)) : finish(r)); // 🐋 광장 배(8-7 ②): 줄이 끊겨도 빈 배로 광장 선착장에 돌아옴
      return TUNE.cine ? cine('fail', after) : after(); // 💥 1단계 실패(줄 끊김) 컷 (2.6초, 건너뛰기 가능)
    }
    run.caught.push(R.a); run.sizes[R.a] = R.size; // 📏 막마다 잡은 크기(cm) — 기념사진·명예의 전당에서 씀
    G.onCatch?.(R.a, R.size); // 🏆 막 클리어 → 서버에 알림 (온라인만, page.js — supabase/73)
    if (R.a >= 2) return goHome('all');
    startVote();
  }
  function finish(r) {
    G.mode = 'result';
    if (G.pend.length && G.net && host()) G.onRejoinOver?.(G.pend.map((p) => p.g)); // 🌐 다시 타려던 사람: 판이 끝났어요
    G.pend = [];
    G.result = { ...r, caught: r.outcome === 'lost' ? [] : [...G.run.caught], stats: G.run.stats, award: G.run.award, sizes: [...G.run.sizes], photo: r.outcome === 'lost' ? null : G.photo, seed: G.run.seed, act: G.R.a };
  }

  // ── 🎰 투표 (3-1장, 사용자 확정): 표 = 확률, 룰렛이 멈춘 칸 사람의 의견대로. CPU·안 낸 사람은 뺌, 아무도 안 내면 돌아가기. 혼자면 룰렛 없이 바로
  function startVote() {
    // 🎬 21:9 풀스크린(배 위 대어에 깔린 선원들 B급 배경) 그대로 유지하며 시네마틱 투표 진입
    const t0 = now0();
    G.mode = 'vote'; G.msgs.length = 0;
    G.vote = { t0, end: t0 + TUNE.voteSec, votes: [null, null, null], fakeAt: [0, 0, 0], fakePick: [null, null, null], spin: null, decided: null, lastTick: null };
    // 룰렛 미리 보기(⚙️, 혼자 시안에서 룰렛을 보려고): 사장님들도 사람처럼 아무거나 냄 (씨앗으로)
    if (G.preview) {
      const r = rng((G.run.seed ^ 0xb0) + G.R.a);
      for (let i = 0; i < 3; i++) if (i !== me) { G.vote.fakeAt[i] = t0 + 0.6 + r() * 2.2; G.vote.fakePick[i] = r() < 0.6 ? 'go' : 'back'; }
    }
  }
  // 내 표 ('go' = 묻고 더블로 가 · 'back' = 안전하게 귀항하자). 낸 표는 바꿀 수 있음(시간 안에)
  function castVote(v) {
    const V = G.vote; if (G.mode !== 'vote' || !V || V.decided) return;
    V.votes[me] = v; votePick(v === 'go');
    if (G.net) { send({ k: 'vote', g: G.toG(me), v }); return; } // 🌐 선장이 모두 모이면(또는 시간 끝) 결정을 알림
    if (!G.preview && G.humans.length === 1) decide(); // 혼자 = 바로
  }
  // 🌐 선장: 결정 = 표(자리 순서) + 시각을 알림 → 모두 같은 룰렛
  function decideNow() { const V = G.vote, t = nowS(), votes = [0, 1, 2].map((g) => V.votes[G.toL(g)] || null); send({ k: 'decide', votes, at: shared(t) }); withClock(t, decide); }
  function decide() {
    const V = G.vote; if (!V || V.decided || V.spin) return;
    const voters = V.votes.filter(Boolean).length;
    const gVotes = [0, 1, 2].map((g) => V.votes[G.toL(g)] || null);
    const aw = G.run?.award;
    if (aw) for (let g = 0; g < 3; g++) {
      if (gVotes[g] === 'go') { aw.goVotes[g]++; aw.goStreak[g]++; aw.goMax[g] = Math.max(aw.goMax[g], aw.goStreak[g]); }
      else if (gVotes[g] === 'back') aw.goStreak[g] = 0;
    }
    const gs = rouletteStop(G.run.seed, G.R.a, gVotes); // 룰렛은 배 위 자리 순서로 (모든 PC 같게)
    const stop = { go: gs.go, lane: gs.lane < 0 ? -1 : G.toL(gs.lane), lanes: gs.lanes.map(G.toL) };
    if (voters <= 1) return apply(stop.go, stop.lane); // 한 명만 냈거나 아무도 안 냄 → 룰렛 없이
    // 룰렛: 낸 칸들을 돌다가 느려지며 stop.lane에 멈춤 (도는 순서·간격은 모두 같게)
    const lanes = stop.lanes, steps = [], times = [];
    let i = 0, t = 0, dt = 0.06;
    const n = lanes.length * 4 + ((lanes.indexOf(stop.lane) - 0 + lanes.length) % lanes.length); // 4바퀴 + 멈출 칸까지
    for (let k = 0; k <= n; k++) { steps.push(lanes[i]); times.push(t); i = (i + 1) % lanes.length; t += dt; if (k > n - 9) dt *= 1.32; }
    V.spin = { t0: now0(), steps, times, k: -1, stop };
    G.mode = 'roulette';
  }
  function apply(go, lane = -1) {
    const V = G.vote;
    V.decided = { go, lane, at: V.spin ? V.spin.t0 + V.spin.times[V.spin.times.length - 1] + 0.7 : now0() };
    if (go) snd.win(false); else snd.stamp();
  }

  // 매 프레임: rdt = 진짜 지난 시간 → 3D 연출에 쓸 시간을 돌려줌 (한 방 성공 때 잠깐 멈춤)
  function frame(rdt) {
    const now = nowS();
    G.pressFx = Math.max(0, G.pressFx - rdt / 0.18);
    for (const m of G.msgs) m.t = now - (m.t0 ?? now);
    G.msgs = G.msgs.filter((m) => m.t < m.life);
    if (G.mode === 'vote' || G.mode === 'roulette') { tickVote(); return rdt; }
    if (G.mode === 'cine') {
      const C = G.cine, ct = nowS() - C.t0;
      if (C.kind === 'photo' && !C.snapped) {
        if (!C.ph.open && ct >= PH.hop) C.ph.open = true;
        if (!C.ph.mine && (ct >= PH.hop + PH.pick || (G.auto && ct >= PH.hop + 0.5))) photoPick(null);
        if (C.ph.tp != null && ct >= C.ph.tp + PH.snap) takePhoto();
        if (G.net && host() && C.ph.tp == null && ct >= PH.hop + PH.pick + 2) { const t = nowS() + 0.1; send({ k: 'snap', at: shared(t) }); setSnap(t); } // 안 고른 사람이 있어도 (나갔거나 늦음) 찰칵
      }
      if (ct >= C.dur && (host() || ct >= C.dur + 3)) { if (G.net && host()) cineEndNow(); else endCine(); } // 🌐 장면 끝은 선장이 알림 (선장 소식이 안 오면 3초 뒤 스스로)
      return rdt;
    }
    const R = G.R;
    if (!R || G.mode !== 'play') return rdt;
    const S = R.sch, rt = rtNow();
    grow(R, rt / S.spb); // 순서표 조금씩 (음악·원보다 먼저)
    if (R.early?.length) { const q = R.early; R.early = []; for (const m of q) if (m.beat <= R.evs.at(-1)?.beat + 2) recv(m); else R.early.push(m); } // 🌐 먼저 온 남의 판정
    // 음악: 0.25초 앞까지 미리 (소리가 늦게 들리는 만큼 먼저 — 혼자 낚시와 같은 방식)
    const lag = audioLag();
    if (!R.done) while (R.sched <= S.total && S.timeOf(R.sched) < rt + 0.25 + lag) { if (R.sched >= S.total && tryOT(R)) break; if (R.sched >= S.total) break; if (audioCtx()) playAt(R.sched, R.aOff + R.base + S.timeOf(R.sched) - lag); R.sched++; }
    // 박이 바뀜: 원 두근 · 시작 카운트 글자 · 하나·둘·셋·넷
    const b = Math.floor(rt / S.spb + 1e-6);
    if (b !== R.lastBeat && b >= -R.C && b <= S.total) {
      R.lastBeat = b; R.pulse = 1;
      R.accent = b >= 0 && b % 4 === 0;
      if (b < 0) { const k = b + R.C, left = R.C - 1 - k; say(-1, left === 0 ? '시작!' : String(left), { size: left === 0 ? 64 : 72, y: 0.3, life: S.spb * 0.95, rise: 0, tag: 'count' }); }
      else if (b === 0) G.msgs = G.msgs.filter((m) => m.tag !== 'banner' && m.tag !== 'banner2');
      const sp = spikeAt(b);
      if (sp && !R.done) {
        G.msgs = G.msgs.filter((m) => !['banner', 'banner2', 'relay', 'relay2', 'heave', 'heave2'].includes(m.tag));
        world.brew(sp.lane, b - sp.bang); // 그 칸 찌 둘레 거품이 점점 (준비 동작)
        say(R.evs.filter((e) => e.kind === 'spike' && e.bang === sp.bang).length > 1 ? -1 : sp.lane, ['하나', '둘', '셋', '넷'][b - sp.bang], { size: 58, y: 0.31, life: S.spb * 0.9, rise: 0, color: '#ffd23a', tag: 'count' }); // 여러 칸 동시 '!'(연습)면 가운데 크게
      }
      if (sp && !R.done && b - sp.bang === 3) evalSpikeBoost(R, sp, true); // 넷 박: 둘·셋 응원 집계 → 충전 완료 연출!
      for (const h of S.hints || []) if (h.beat === b && !R.hinted.has(h)) { R.hinted.add(h); say(h.lane < 0 ? h.lane : G.toL(h.lane), h.txt, { size: 28, color: '#e6f8ff', y: 0.8, life: S.spb * (h.len || 5), rise: 0, tag: 'hint' }); }
      if (!R.done && b >= 0 && b < S.total) jamBeat(R, b, rt);
    }
    // 막 시간 끝 (프레임이 순간 튀어 S.total을 넘겨도 반드시 종료되도록 b <= S.total 바깥에서 확인)
    if (!R.done && b >= S.total && !tryOT(R) && b >= S.total) { R.done = true; R.endAt = rt + 0.4; }
    R.pulse = Math.max(0, R.pulse - rdt / (S.spb * 0.5));
    R.hypeV += ((R.caught ? 1 : hypeOf(R)) - R.hypeV) * Math.min(1, rdt * 2.5);
    R.hypeFlash = Math.max(0, (R.hypeFlash || 0) - rdt * 1.4);
    R.fogV = (R.fogV || 0) + ((R.fogOn && !R.done ? 1 : 0) - (R.fogV || 0)) * Math.min(1, rdt * 2); // 물안개 (부드럽게 끼고 걷힘)
    for (const bb of R.bubbles) bb.t = now - (bb.t0 ?? now);
    R.bubbles = R.bubbles.filter((bb) => bb.t < bb.life);
    // 🎬 2단계 '!' 4박 집중 모드: 검은 띠 살짝 좁혀 들어오고 주자 칸 카메라 줌인
    const activeSp = !R.done ? R.evs.find((e) => e.kind === 'spike' && !e.res && rt >= S.timeOf(e.bang) && rt <= e.t + 0.15) : null;
    R.focusLane = activeSp ? activeSp.lane : -1;
    R.focusV += ((activeSp ? 1 : 0) - R.focusV) * Math.min(1, rdt * 5.5);
    R.focusOpen = Math.max(0, (R.focusOpen || 0) - rdt * 3.0);
    // 🎶 주변 환경 박자 연출용: '!' 몇 박째(0~3) · ⚠️ 3막 반격 예고 중 (빨간 경광등)
    R.spikeStep = activeSp ? Math.max(0, Math.min(3, b - activeSp.bang)) : -1;
    R.counterWarn = !R.done && R.evs.some((e) => e.kind === 'counter' && !e.res && rt >= S.timeOf(e.warn) && rt <= e.t + 0.12);
    // 목소리: 소리가 늦게 나오는 만큼 조금 일찍
    if (TUNE.voice) for (const e of R.evs) {
      if (e.kind !== 'spike' || e.res) continue;
      for (let k = 0; k < 4; k++) { const key = e.beat * 10 + k; if (!R.said.has(key) && rt >= S.timeOf(e.bang + k) - lag - 0.12 && rt < S.timeOf(e.bang + k) + 0.2) { R.said.add(key); sayCount(k); } }
    }
    // 예고: 초대어가 그 칸으로 휙 + 줄을 당김 · '!' · 반격 · 릴레이 · 다 같이 영차!
    for (const e of R.evs) {
      if (e.warned || rt < e.warnT) continue;
      e.warned = true;
      if (R.done) continue;
      if (e.kind === 'counter') { // 반격 예고 (세 칸 모두 같은 때 — 한 번만 말함)
        R.laneFx[e.lane].flash = 0.8; R.laneFx[e.lane].col = '255,90,74'; world.tug(e.lane);
        if (e.lane === 0) { world.fishTo(1); snd.alert(); world.swarm(S.timeOf(e.beat) - S.timeOf(e.warn)); say(-1, '⚠️ 반격!', { size: 60, color: '#ff6a5a', y: 0.24, life: S.spb * (e.beat - e.warn), rise: 0, tag: 'counter' }); say(-1, '다 같이 막아요!', { size: 24, y: 0.31, life: S.spb * (e.beat - e.warn), rise: 0, tag: 'counter2' }); } // + 새끼 떼가 다가옴(world.swarm)
        continue;
      }
      if (e.kind === 'heave') { // 💪 다 같이 영차! 예고 (초록·금빛, 세 칸 동시)
        R.laneFx[e.lane].flash = 0.7; R.laneFx[e.lane].col = '62,224,138'; world.tug(e.lane);
        if (e.lane === 0) { world.fishTo(1); say(-1, '💪 다 같이 영차!', { size: 52, color: '#7fe3a0', y: 0.24, life: S.spb * (e.beat - e.warn), rise: 0, tag: 'heave' }); say(-1, '세 칸 동시에 눌러요!', { size: 22, color: '#fff4c2', y: 0.31, life: S.spb * (e.beat - e.warn), rise: 0, tag: 'heave2' }); }
        continue;
      }
      if (e.kind === 'relay') { // 🌊 릴레이 패스 예고 (1박씩 차례로 휙·톡!)
        R.laneFx[e.lane].flash = 0.55; R.laneFx[e.lane].col = '56,217,255';
        world.fishTo(e.lane); world.tug(e.lane); snd.tok();
        if (e.ri === 0) { const n = e.rn || 3; say(-1, '🌊 릴레이 패스!', { size: 48, color: '#7ce8ff', y: 0.24, life: S.spb * Math.min(n, 4), rise: 0, tag: 'relay' }); say(-1, `1박마다 바통 · ${n}번!`, { size: 22, color: '#ffffff', y: 0.31, life: S.spb * Math.min(n, 4), rise: 0, tag: 'relay2' }); }
        continue;
      }
      if (e.bi) continue; // 🥁 리듬 묶음: 예고(물고기가 휙·톡)는 첫 원에만
      world.fishTo(e.lane); world.tug(e.lane); snd.tok();
      if (e.kind === 'spike') {
        snd.alert(); R.laneFx[e.lane].flash = 1.2; R.laneFx[e.lane].col = '255,210,60';
        if ((e.sn || 1) > 1 && R.evs.find((x) => x.kind === 'spike' && x.bang === e.bang) === e) // 👥 여러 명 '!' 안내 (12/8)
          say(-1, e.all ? `🔥 마지막 '!' — ${e.sn}명 다 같이! 모두 Perfect!` : `👥 '!' ${e.sn}명 동시! 모두 Perfect!`, { size: 32, color: '#ffe875', y: 0.21, life: S.spb * 4.5, rise: 0, tag: 'multi' });
      }
    }
    if (!R.done) {
      // CPU (🎣 혼자 출항이면 반격은 안 놓침 — 내 잘못 없이 밀리지 않게, bigfish.md 9장): 순서표에 미리 정해진 대로 (사람 칸이 아니면)
      for (const e of R.evs) {
        const s = stOf(e); if (s === 'h') continue; // 🌐 사람이 아닌 칸: 사장님(b) = 미리 정해진 판정 · 빈칸(e, 탭 숨김) = 놓침
        const late = at('goodMs', e.act) / 1000;
        if (e.kind === 'spike' || s === 'e') {
          if (!e.res && rt > e.t + late) resolve(e, 'Miss', 0.3);
          if (e.kind === 'reel' && e.res && e.res !== 'Miss' && !e.tail && rt > e.tEnd + late) resolveTail(e, 'Miss', 0.3);
          continue;
        }
        if (!e.res && rt >= e.t + (e.cpuOff ?? 0)) resolve(e, G.solo && e.kind === 'counter' && e.cpu === 'Miss' ? 'Good' : e.cpu ?? 'Perfect', e.cpuOff ?? 0);
        if (e.kind === 'reel' && e.res && e.res !== 'Miss' && !e.tail && rt >= e.tEnd + (e.cpuTailOff ?? 0)) resolveTail(e, e.cpuTail ?? 'Perfect', e.cpuTailOff ?? 0);
      }
      // 자동 누르기 (?auto=1 — 시안 점검용: 저프레임 환경에서도 정확히 눌러 한 판이 끝까지 도는지)
      if (G.auto) {
        if (R.hold && rt >= R.hold.tEnd - 0.006) resolveTail(R.hold, 'Perfect', 0);
        for (const c of R.cheers) if (c.lane === me && c.hit === null && !c.sp.res && human({ lane: me, beat: c.beat }) && rt >= c.t - 0.006) resolveCheer(c, true, true);
        for (const e of R.evs) if (!e.res && mineH(e) && rt >= e.t - 0.006) resolve(e, 'Perfect', 0, e.kind === 'spike' ? { boost: e.boost, up: false } : {});
      }
      // 📣 '!' 응원하기: 사장님(CPU)은 cpuCheer 확률로 응원 · 지나간 응원 원은 벌칙 없이 조용히 끝
      const chLate = at('goodMs', R.a) / 1000;
      for (const c of R.cheers) {
        if (c.hit !== null || c.sp.res) continue;
        const st = stOf({ lane: c.lane, beat: c.beat });
        if (st === 'b' && rt >= c.t) resolveCheer(c, c.cpuHit, false);
        else if (rt > c.t + chLate) c.hit = false;
      }
      // 나: 지나간 원은 놓침 · 끝 원을 지나도 꾹 누르고 있으면 늦게 뗀 걸로(Good — 혼자 낚시 발라드와 같음)
      for (const e of R.evs) if (!e.res && mineH(e) && rt > e.t + at('goodMs', e.act) / 1000) resolve(e, 'Miss', 0.3);
      if (G.net) netTick(R, rt);
      if (R.hold && rt > R.hold.tEnd + at('goodMs', R.hold.act) / 1000) resolveTail(R.hold, 'Good', at('goodMs', R.hold.act) / 1000);
    }
    for (const f of R.laneFx) f.flash = Math.max(0, f.flash - rdt * 1.6);
    R.flash = Math.max(0, R.flash - rdt * 2.5);
    if (R.mash) mashTick(R, rt);
    if (R.done && rt >= R.endAt) endAct();
    if (R.hitstop > 0) { R.hitstop -= rdt; return rdt * 0.08; }
    return rdt;
  }
  // 🌐 반격·릴레이·영차 결과가 1초 안에 다 안 오면 선장이 정함(안 온 칸 = 놓침, 메모 12/5) · 선장 소식도 없으면 3초 뒤 스스로
  //   + 선장 확인값(2초마다): 4박 전까지의 수심·순서표 모양 → 다르면 수심은 선장 것으로 바로잡고, 순서표가 다르면 콘솔에 알림
  function netTick(R, rt) {
    const S = R.sch;
    if (R.gen && R.gen.late !== (R.lateSeen || 0)) { R.lateSeen = R.gen.late; G.desync++; console.warn('[대어잡이] 늦게 온 소식 — 순서표가 다른 PC와 어긋났을 수 있어요', R.a, R.gen.late); }
    for (const e of R.evs) {
      if (e.kind === 'counter' && !R.grpDone.has(e.grp) && rt >= e.t + 1) {
        const grp = R.evs.filter((x) => x.kind === 'counter' && x.grp === e.grp);
        if (host() || rt >= e.t + 3) {
          const res = [0, 1, 2].map((g) => grp.find((x) => x.lane === G.toL(g))?.res || 'Miss');
          if (host()) send({ k: 'ctr', act: R.a, tut: R.tut ? 1 : 0, grp: e.grp, res });
          applyCtr(R, grp, res);
        }
      }
      if ((e.kind === 'relay' || e.kind === 'heave')) {
        const gKey = (e.kind === 'relay' ? 'r:' : 'h:') + e.grp;
        if (R.grpDone.has(gKey)) continue;
        const grp = R.evs.filter((x) => x.kind === e.kind && x.grp === e.grp);
        if (grp.length < (e.kind === 'relay' ? e.rn || 3 : 3)) continue;
        const lastT = Math.max(...grp.map((x) => x.t));
        if (rt >= lastT + 1 && (host() || rt >= lastT + 3)) {
          const res = e.kind === 'relay' ? grp.map((x) => x.res || 'Miss') : [0, 1, 2].map((g) => grp.find((x) => x.lane === G.toL(g))?.res || 'Miss'); // 릴레이 = 원 순서(ri)대로 · 영차 = 자리대로
          if (host()) send({ k: 'grp', kind: e.kind, act: R.a, tut: R.tut ? 1 : 0, grp: e.grp, res });
          applyCtr(R, grp, res);
        }
      }
    }
    if (host() && rt - R.chkT >= 2) {
      R.chkT = rt; const b = Math.floor(rt / S.spb) - 4;
      if (b >= 0) send({ k: 'chk', act: R.a, tut: R.tut ? 1 : 0, b, d: depthAt(R, b), h: shape(R, b) });
    }
  }
  function applyCtr(R, grp, res) { for (const x of grp) if (!x.res) resolve(x, res[x.kind === 'relay' ? x.ri : G.toG(x.lane)] || 'Miss', 0.3); }
  const depthAt = (R, b) => { let d = 0; for (const [bb, v] of R.dlog) if (bb <= b) d = v; return d; };
  // 순서표 모양 = 박 b까지의 원(자리·종류·박)을 줄인 숫자 — 모든 PC가 같아야 함
  function shape(R, b) { let h = 2166136261; for (const e of R.evs) { if (e.beat > b) continue; for (const c of `${G.toG(e.lane)}${e.kind[0]}${e.beat},`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); } return h >>> 0; }
  function check(R, m) {
    const mine = depthAt(R, m.b);
    if (shape(R, m.b) !== m.h) { G.desync++; console.warn('[대어잡이] 순서표가 선장과 달라요', R.a, m.b); }
    if (mine === m.d || R.done) return;
    const diff = m.d - mine, nd = Math.max(0, Math.min(R.need - 1, R.depth + diff));
    G.fixes++; console.warn('[대어잡이] 수심을 선장 것으로 바로잡음', mine, '→', m.d);
    R.dlog = R.dlog.map(([bb, v]) => [bb, bb > m.b ? v + diff : v]); R.dlog.push([m.b, m.d]); R.dlog.sort((x, y) => x[0] - y[0]);
    R.depth = nd;
  }
  function tickVote() {
    const V = G.vote, now = nowS();
    if (V.decided) { // 결과를 1.4초 보여 준 뒤 다음 막 / 끝
      if (now - V.decided.at > 1.4) { const a = G.R.a; withClock(V.decided.at + 1.4, () => { if (V.decided.go) cine('deeper', () => startAct(a + 1), { next: a + 1 }); else goHome('kept'); }); }
      return;
    }
    if (G.mode === 'vote') {
      const left = Math.max(0, Math.ceil(V.end - now));
      if (left >= 1 && left <= 3 && left !== V.lastTick) { V.lastTick = left; votePulse(left); }
      for (let i = 0; i < 3; i++) if (V.fakePick[i] && !V.votes[i] && now >= V.fakeAt[i]) { V.votes[i] = V.fakePick[i]; snd.tok(); }
      if (G.auto && !V.votes[me] && now - V.t0 > 0.8) castVote('go');
      const all = G.humans.concat(G.preview ? [0, 1, 2].filter((i) => i !== me) : []).every((i) => V.votes[i]);
      if (G.net) { if ((host() && (now >= V.end || (all && now - V.t0 > 0.5))) || now >= V.end + 3) decideNow(); return; } // 🌐 선장이 결정 (선장 소식이 안 오면 3초 뒤 스스로)
      if (now >= V.end || (all && now - V.t0 > 0.5)) decide();
      return;
    }
    // 룰렛 도는 중
    const Sp = V.spin, t = now - Sp.t0;
    let k = Sp.k;
    while (k + 1 < Sp.times.length && t >= Sp.times[k + 1]) k++;
    if (k !== Sp.k) { Sp.k = k; rouletteTick(k === Sp.times.length - 1); }
    if (k === Sp.times.length - 1 && t - Sp.times[k] > 0.7) apply(Sp.stop.go, Sp.stop.lane);
  }

  // ⏭️ 연습 건너뛰기 (탁구 인트로와 같은 약속): 사람 모두 누르면 바로 진짜 막. CPU는 안 셈, 혼자면 바로
  function skip(who = me) {
    const R = G.R; if (G.mode !== 'play' || !R?.tut || R.skips.has(who) || !G.humans.includes(who)) return;
    R.skips.add(who); snd.tok();
    if (G.net) { if (who === me) send({ k: 'skip', what: 'tut', act: R.a, g: G.toG(me) }); if (host() && G.humans.every((h) => R.skips.has(h))) { const t = nowS(); send({ k: 'tutGo', act: R.a, at: shared(t) }); withClock(t, () => startAct(R.a, false)); } return; }
    if (G.humans.every((h) => R.skips.has(h))) startAct(R.a, false);
  }

  // ── 🌐 받은 소식 (online.js가 부름). m.g = 배 위 자리 → 내 화면 칸으로. at = 함께 쓰는 시계 → 내 시계(G.net.local)
  function recv(m) {
    const L = m.g != null ? G.toL(m.g) : -1, R = G.R, loc = (x) => G.net.local(x);
    if (m.k === 'res' && R && G.mode === 'play' && m.act === R.a && !!m.tut === !!R.tut && L !== me) {
      const e = R.evs.find((x) => x.lane === L && x.kind === m.kind && x.beat === m.beat); if (!e) { (R.early ||= []).push(m); return; } // 아직 안 만든 원(시계가 조금 다름) → 나중에 다시
      if (!human(e)) return; // 그 박엔 사장님 차례(돌아오기 전)
      if (m.tail) { if (e.res && !e.tail) resolveTail(e, m.res, m.d); } else if (!e.res) resolve(e, m.res, m.d, { boost: m.boost || 0, up: !!m.up, cov: !!m.cov, covG: m.covG });
    } else if (m.k === 'cheer' && R && G.mode === 'play' && m.act === R.a && !!m.tut === !!R.tut && L !== me) {
      const c = R.cheers.find((x) => x.lane === L && x.bang === m.bang && x.ci === m.ci);
      if (c && c.hit === null) resolveCheer(c, true, false);
    } else if (m.k === 'ctr' && R && G.mode === 'play' && m.act === R.a && !!m.tut === !!R.tut) {
      applyCtr(R, R.evs.filter((x) => x.kind === 'counter' && x.grp === m.grp), m.res);
    } else if (m.k === 'mash' && R && G.mode === 'play' && m.act === R.a && !R.tut && L !== me) {
      (R.mashIn ||= [0, 0, 0])[m.g] = Math.max(R.mashIn[m.g] || 0, +m.n || 0); // 💪 남의 연타 수 (화면용 — 최종은 선장)
    } else if (m.k === 'mashEnd' && R && G.mode === 'play' && m.act === R.a && !R.tut && !host()) {
      R.mashFinMsg = (m.taps || []).slice(0, 3).map((x) => +x || 0);
    } else if (m.k === 'grp' && R && G.mode === 'play' && m.act === R.a && !!m.tut === !!R.tut) {
      applyCtr(R, R.evs.filter((x) => x.kind === m.kind && x.grp === m.grp), m.res);
    } else if (m.k === 'chk' && R && G.mode === 'play' && m.act === R.a && !!m.tut === !!R.tut && !host()) {
      check(R, m);
    } else if (m.k === 'skip' && L !== me) {
      if (m.what === 'tut' && R?.tut && R.a === m.act) skip(L);
      if (m.what === 'cine' && G.cine?.kind === m.kind) { G.cine.skips.add(L); cineSkipCheck(); }
    } else if (m.k === 'tutGo' && R?.tut && R.a === m.act && G.mode === 'play') withClock(loc(m.at), () => startAct(R.a, false));
    else if (m.k === 'cineEnd' && G.cine?.kind === m.kind) endCine(loc(m.at));
    else if (m.k === 'vote' && G.vote && G.mode === 'vote' && L !== me) { G.vote.votes[L] = m.v; snd.tok(); }
    else if (m.k === 'decide' && G.vote && G.mode === 'vote') { m.votes.forEach((v, g) => { G.vote.votes[G.toL(g)] = v; }); withClock(loc(m.at), decide); }
    else if (m.k === 'pose' && G.cine?.kind === 'photo' && L !== me && !G.cine.ph.poses[L]) { posed(L, m.id, nowS() - G.cine.t0); photoReady(); }
    else if (m.k === 'snap') setSnap(loc(m.at));
  }
  // 🌐 출항 때 사람 자리(배 위 자리 번호) — 나머지는 사장님
  function initSeats(seatsG) { G.cur = [0, 1, 2].map((g) => (seatsG.includes(g) ? 'h' : 'b')); G.seat0 = G.cur.slice(); G.hist = []; G.pend = []; refresh(); }
  // 🌐 자리 g의 상태가 바뀜 (online.js가 부름): st = h 사람 · e 빈칸(놓침) · b 사장님 · from = { k: 막 번호, b: 박 } (모든 PC 같게)
  //  순서표엔 from 박부터 · 빠진 칸은 바로(사장님 판정은 미리 정해져 있어 같음) · h(다시 타기)는 막 k가 시작될 때부터 (takePend)
  function setSeat(g, st, from = null) {
    from ||= beatFor(g);
    G.hist.push({ k: from.k, b: from.b, g, st });
    G.hist.sort((x, y) => x.k - y.k || x.b - y.b); // 같은 박이면 먼저 온 것 먼저 (sort는 순서를 지킴)
    G.pend = G.pend.filter((p) => p.g !== g);
    if (st === 'h') G.pend.push({ g, k: from.k }); else G.cur[g] = st;
    const R = G.R;
    if (R?.gen && from.k === R.key) R.gen.setHumans(humansAt(R.key, from.b), from.b);
    else if (R?.gen && from.k < R.key && G.mode === 'play') { const b = beatNow().b; R.gen.setHumans(humansAt(R.key, b), b); } // 너무 늦게 온 소식 → 지금부터라도
    refresh();
  }
  // 사람 칸(내 화면) = 지금 h인 자리 → 이름표·꾸미기(page.js onHumans)
  function refresh() {
    G.humans = [0, 1, 2].filter((l) => G.cur[G.toG(l)] === 'h');
    const R = G.R;
    if (R?.hold && !mineH(R.hold)) R.hold = null;
    if (G.cine?.kind === 'photo') photoReady();
    G.onHumans?.();
  }
  // 자리 g를 바꿀 박: 다시 타려고 기다리는 자리면 그 막 처음(다시 타기를 취소) · 아니면 지금 + 몇 박 뒤
  function beatFor(g) { const p = G.pend.find((x) => x.g === g); return p ? { k: p.k, b: -1e9 } : beatNow(); }
  // 🌐 다시 타는 사람이 들어올 막 (선장이 정함, 사용자 확정 12/7 '다음 막부터'): 소식이 늦어도 모두 같게 시작까지 2~3초 넘게 남은 막 · 더 할 막이 없으면 null
  function rejoinKey() {
    const R = G.R, run = G.run; if (!run) return null;
    const next = (a) => (a >= 2 ? null : 2 * (a + 1));
    if (G.mode === 'play' && R) {
      if (R.done) return R.caught ? next(R.a) : null;
      if (R.tut) return R.sch.timeOf(R.sch.total) - rtNow() > 3 ? 2 * R.a + 1 : next(R.a);
      return next(R.a);
    }
    if (G.mode === 'vote' || G.mode === 'roulette') return G.vote?.decided && !G.vote.decided.go ? null : next(R.a);
    if (G.mode === 'cine') {
      const C = G.cine;
      if (C.kind === 'encounter') return 1; // 1막 본게임 직전
      const n = C.kind === 'deeper' ? C.next : C.kind === 'out' ? run.from : null;
      if (n == null) return null;
      return C.dur - (nowS() - C.t0) > 2 ? 2 * n : 2 * n + 1;
    }
    return null;
  }
  // 🌐 다시 탄 사람(나): 선장이 보내 준 판 상태로 그 막부터 (s.at = 내 시계)
  function resume(s) {
    initSound(); initVoice();
    const aw = makeAward();
    if (s.award) for (const k of Object.keys(aw)) if (Array.isArray(s.award[k])) aw[k] = s.award[k].slice(0, 3);
    G.run = { seed: s.seed, from: s.from, met: true, caught: s.caught.slice(), sizes: s.sizes.slice(), stats: { P: 0, G: 0, M: 0, chances: 0, bangP: 0, bangG: 0, bangM: 0 }, award: aw };
    G.result = null; G.photo = null; G.cine = null; world.cine(null);
    G.hist = s.hist.map((c) => ({ ...c })); G.seat0 = s.seat0.slice(); G.cur = s.cur.slice(); G.pend = []; G.fixes = 0; G.desync = 0;
    refresh();
    withClock(s.at, () => startAct(s.a, s.practice));
  }
  // 선장: 다시 타는 사람에게 보낼 판 상태
  const snapshot = (info) => ({ ...info, seed: G.run.seed, from: G.run.from, caught: G.run.caught, sizes: G.run.sizes, award: G.run.award, hist: G.hist, seat0: G.seat0, cur: G.cur });
  // 지금 사람 칸을 바꾸면 순서표에 넣을 때: 막 중 = 지금 + 몇 박 뒤 · 막 사이(장면·투표) = 다음 진짜 막의 8박부터
  function beatNow() {
    const R = G.R;
    if (R && G.mode === 'play') return { k: R.key, b: Math.ceil(rtNow() / R.sch.spb) + R.ahead + 6 }; // + 6박 = 소식이 2초쯤 늦어도 모두 같은 박
    const next = G.mode === 'vote' || G.mode === 'roulette' ? (R?.a ?? 0) + 1 : G.cine?.kind === 'deeper' ? G.cine.next : G.cine?.kind === 'encounter' ? 0 : G.cine?.kind === 'out' ? G.run?.from ?? 0 : 3;
    return { k: 2 * next + 1, b: 8 };
  }

  Object.assign(G, { CINE, recv, initSeats, setSeat, beatFor, rejoinKey, resume, snapshot, beatNow, isHost: host, start, startAct, skipCine, press, release, skip, castVote, frame, rtNow, stop() { G.mode = 'idle'; G.R = null; G.vote = null; G.cine = null; world.cine(null); world.endFinalSplat?.(); for (let i = 0; i < 3; i++) world.strain(i, false); } });
  return G;
}

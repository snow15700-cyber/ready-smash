// 🐋 대어잡이 한 판 (1단계 시안: 나 + CPU 2) — docs/dev/bigfish.md 3·3-1장
//  막 = 따로 한 판(사용자 확정 12/5): 1막 → (잡으면) 🎰 투표 '들고 돌아가기 / 더 깊이' → 2막 → 투표 → 3막. 막 시간 안에 못 잡으면 걸어 둔 보상 전부 잃음.
//  막 안: 시작 카운트 → 초대어가 순서표(schedule.js)대로 칸을 당김 → 그 칸에 타이밍 원 → 박자에 눌러 버티기
//  가끔 사람 칸에 '!' + 긴장 4박(하나·둘·셋·넷) → 5박째 한 방(Perfect만) → 수심 한 칸 위로, need번 = 그 막 물고기를 잡음
//  막 앞 연습(튜토리얼, 약 10초, 벌칙 없음): 같은 막 엔진에 짧은 순서표(schedule.js makeTutorial)만 바꿔 끼움 → 끝나거나 사람 모두 건너뛰면 진짜 막
//  2막부터 줄 풀림(reel): 시작 원에 누르고 꾹 → 점선 끝 원에서 떼기(두 번 판정, 혼자 낚시 발라드 긴 원과 같은 약속) · 쉬는 제약은 순서표가 지킴(schedule.js)
//  3막 반격(counter): '⚠️ 반격!' 예고 → counterLead박 뒤 세 칸 모두 동시 원 → 한 명이라도 놓치면 수심 한 칸 뒤로(사용자 확정)
//  버티기 실수는 그 칸만 휘청, 랠리는 안 멈춤. 시계·박자 맞추기·음악은 혼자 낚시와 같음(fishing/sound.js·rhythm.js·syncCal.js 값)
import { TUNE, at } from './tune.js';
import { earnBonus, makeTutorial, rouletteStop, scheduler } from './schedule.js';
import { audioCtx, audioLag, clockOff, initSound, snd, tone } from '../fishing/sound.js';
import { makeSong, playBeat, playMelody } from '../fishing/rhythm.js';
import { rng } from '../../util.js';
import { EMOTE_LIST } from '../../items.js';
import { BIG_FISH } from './models.js';
import { engine, shipHorn, shutter, bangHit, bangHold, buildUp, splat, hypeBeat, hypeUp, counterBlock, counterFail, counterTick, countTick, initVoice, lineSnap, reelOut, rouletteTick, sayCount, tenseBeat } from './sound.js';

const nowS = () => performance.now() / 1000;
const GRADES = ['common', 'rare', 'legend']; // 막마다 음악 분위기 (혼자 낚시 일반·희귀·전설 음악)
// 막마다 잡는 물고기 = 보상 (models.js BIG_FISH — 대어 · 초대어 · 전설급)
export const REWARDS = BIG_FISH.map((f) => f.title); // 🐟 참치 · 🐡 개복치 · 🏓 핑퐁 고래 (2a, 사용자 12/5)
// 수심 글자: 한 방 need번 → need×100m부터 100m씩 → 수면
export const depthLabel = (d, need) => (d >= need ? '수면' : `${(need - d) * 100}m`);
// 순서표를 바꾸는 값 — ⚙️에서 바꾸면 그 막을 같은 씨앗으로 다시 (나머지 원 크기·판정 폭 등은 바로 적용)
export const SCHED_KEYS = ['bpm', 'actSec', 'pullEvery', 'spikeMin', 'spikeMax', 'afterSpike', 'cpuMiss', 'countIn', 'tut'];

export function createGame({ world, me = 1, names = ['사장님', '나', '사장님'] }) {
  // mode: idle · cine(🎬 출항·방생·귀항 장면) · play(막 진행) · vote(투표) · roulette(룰렛 도는 중) · result(끝)
  const G = { mode: 'idle', R: null, run: null, vote: null, me, names, msgs: [], pressFx: 0, auto: false, preview: false, humans: [me] };
  const say = (lane, txt, o = {}) => (o.tag && (G.msgs = G.msgs.filter((m) => m.tag !== o.tag)), G.msgs.push({ tag: o.tag, lane, txt, t: 0, life: o.life ?? 0.7, size: o.size ?? 30, color: o.color ?? '#fff', y: o.y ?? 0.34, rise: o.rise ?? 24 }));

  // ── 한 판 시작 (from = 몇 막부터 — 시안 테스트용 막 고르기, 보통 0)
  function start(seed = (Math.random() * 1e9) >>> 0, from = 0) {
    initSound(); initVoice();
    G.run = { seed, from, caught: [], sizes: [], stats: { P: 0, G: 0, M: 0, chances: 0, bangP: 0, bangG: 0, bangM: 0 } };
    G.result = null; G.photo = null;
    cine('out', () => startAct(from));
  }
  // 🎬 이어지는 장면 (사용자 12/5, bigfish.md 2f): 출항 → (막) → 방생 + 더 깊이 → (막) … → 선착장으로 돌아감. TUNE.cine 0이면 바로
  //  화면을 누르면 건너뜀(시안 — 온라인에선 사람 모두 누르면, 연습 건너뛰기와 같게)
  const CINE = { out: 4.4, deeper: 5.4, home: 4.6, photo: 99 }; // photo = 📸 기념사진 (귀항 뒤, 잡은 게 있을 때만) — 길이는 포즈를 고른 뒤 정해짐
  // 📸 시간표(초, 장면 시작부터): 선착장으로 폴짝(HOP) → 포즈 고르기(PICK초, 안 고르면 내 4칸 중 랜덤) → 고르면 하나·둘·찰칵(SNAP초 뒤) → 잠깐 보여 줌(AFTER)
  const PH = { hop: 1.5, pick: 5, snap: 1.6, after: 1.4 };
  const BOSS_POSES = EMOTE_LIST.filter((e) => e.grade === 'common' && e.key !== 'paddleUp').map((e) => e.key); // 사장님 = 일반 포즈 랜덤(사용자 12/5, 탁구채 번쩍은 뺌)
  function cine(kind, then, info = {}) {
    if (!(kind === 'photo' ? TUNE.photo : TUNE.cine)) return then();
    G.mode = 'cine'; G.msgs.length = 0; G.vote = null;
    G.cine = { kind, t0: nowS(), dur: CINE[kind], then, ...info };
    world.cine(kind, CINE[kind]);
    for (let i = 0; i < 3; i++) world.strain(i, false);
    if (kind === 'deeper') world.onRelease = () => { snd.splash(1); snd.win(false); };
    if (kind === 'photo') { G.cine.ph = { open: false, tp: null, mine: null, snapT: null }; return; }
    shipHorn(kind === 'deeper' ? 2.7 : 0.4);
    if (kind !== 'home') engine(kind === 'out' ? 0.9 : 2.6, CINE[kind]);
  }
  function endCine() {
    const C = G.cine; if (!C) return;
    if (C.kind === 'photo' && !G.photo) { // 건너뛰어도 사진은 찍음: 포즈를 (안 골랐으면 랜덤으로) 정하고 찰칵 순간으로 시간을 당김
      photoPick(null);
      const sh = Math.max(0, C.ph.tp + PH.snap - (nowS() - C.t0)); C.t0 -= sh; world.cineShift(sh);
      takePhoto();
    }
    G.cine = null; world.cine(null); C.then();
  }
  // 📸 찰칵 — 사진(정사각형 jpeg 주소)을 G.photo에 → 결과 창의 폴라로이드
  function takePhoto() { const C = G.cine; G.photo = world.snap(innerWidth, innerHeight); if (C) { C.snapped = true; C.ph.snapT = nowS() - C.t0; C.dur = C.ph.snapT + PH.after; } shutter(); }
  // 📸 포즈 고르기 (나): id = 감정표현 이름(emotes.js) · 안 고르면 내 4칸 중 랜덤. 사장님 둘은 일반 포즈 랜덤(서로 다르게, 씨앗으로)
  function photoPick(id) {
    const C = G.cine; if (!C || C.kind !== 'photo' || C.ph.tp != null) return;
    const t = Math.max(PH.hop, nowS() - C.t0), slots = G.mySlots.filter(Boolean);
    const r = rng((G.run.seed ^ 0xf070) >>> 0);
    id ||= slots[Math.floor(r() * slots.length)] || 'v';
    C.ph.tp = t; C.ph.mine = id; snd.tok();
    world.photoEmote(me, id, t, true);
    const pool = [...BOSS_POSES];
    for (let i = 0; i < 3; i++) if (i !== me) { const k = pool.splice(Math.floor(r() * pool.length), 1)[0]; world.photoEmote(i, k, t + 0.1 + r() * 0.3); }
  }
  // 돌아가기(들고 돌아감 · 3막까지 다 잡음): 귀항 → 📸 기념사진 → 결과
  const goHome = (outcome) => cine('home', () => cine('photo', () => finish({ outcome })));
  G.photoPick = photoPick; G.PH = PH;
  // 내 감정표현 4칸 (시안: 계정 연결 전이라 기본 4개 · 주소 ?emote=v,heart,dance,angler) — 온라인 연결 때 옷장 4칸으로
  G.mySlots = ['v', 'gyaru', 'dance', 'angler'];
  function skipCine() { if (G.mode === 'cine') { snd.tok(); endCine(); } }
  // 🔥 열기 0 → 1: 물고기가 가까워질수록(한 방 성공마다) — 마지막 한 방 직전 = 1. 음악 겹·효과음·화면·3D 연출이 모두 이것을 따름 (TUNE.hype 0 = 끔)
  const hypeOf = (R) => (!TUNE.hype || R.tut ? 0 : R.need > 1 ? Math.min(1, R.depth / (R.need - 1)) : 1);
  // 막 a 시작 (같은 씨앗이면 같은 순서). practice = 그 막 앞 연습부터 (TUNE.tut 켬 + 그 막에 연습 내용이 있을 때)
  function startAct(a, practice = !!TUNE.tut) {
    const run = G.run, seed = run.seed;
    const opt = { act: a, lanes: 3, humans: G.humans };
    // 진짜 막 = 순서표를 조금씩(지금 + ahead박 앞까지) 만듦 → 판정 점수로 '!'가 앞당겨질 수 있게 (⚡ earn) · 연습 = 고정 표
    const sch = (practice && makeTutorial(TUNE, opt)) || scheduler(seed, TUNE, opt);
    const tut = !!sch.tut;
    const C = Math.round(TUNE.countIn);
    const song = makeSong({ grade: GRADES[a], bpm: sch.bpm, genre: null }, rng((seed ^ 0x5eed) + a));
    const R = {
      a, sch, C, song, need: Math.max(1, Math.round(at('need', a))), base: 0, aOff: 0, sched: -C, lastBeat: -C - 1, pulse: 0, accent: false,
      depth: 0, done: false, caught: false, endAt: 0, hitstop: 0, flash: 0, said: new Set(), tut, skips: new Set(), hinted: new Set(),
      evs: [], evN: 0, gen: sch.step ? sch : null, ahead: Math.ceil(Math.max(1, at('shrink', a), at('counterLead', a))) + 3, // ahead = 원이 보이기 전에 미리 만들어 둘 박
      hold: null, // 내가 꾹 누르고 있는 줄 풀림
      hypeV: 0, // 열기 (부드럽게 따라감, 화면·3D용)
      marks: [], // 판정 글자 { lane, res, at, d, big }
      grpDone: new Set(), // 결과를 낸 반격 (grp = 반격 박)
      rests: sch.rests || [],
      team: { s: 0, n: 0 }, // 📏 이 막 세 사람 판정 점수 합·수 (Perfect 1 · Good 0.6 · Miss 0) → 잡은 크기
      stats: tut ? { P: 0, G: 0, M: 0, chances: 0, bangP: 0, bangG: 0, bangM: 0 } : run.stats, // 연습은 기록에 안 셈
      laneFx: [0, 1, 2].map(() => ({ flash: 0, col: '255,210,60' })),
    };
    grow(R, -C);
    R.base = nowS() + (tut ? 1.8 : 1.4) - sch.timeOf(-C); // 막 이름을 잠깐 보여 준 뒤 카운트
    if (audioCtx()) R.aOff = clockOff();
    G.R = R; G.mode = 'play'; G.vote = null; G.msgs.length = 0;
    if (tut) {
      say(-1, `📖 ${a + 1}막 연습`, { size: 54, color: '#8fe0ff', y: 0.3, life: 1.7, rise: 0 });
      say(-1, '실패해도 괜찮아요 · 다 같이 건너뛰기 ▶▶ 하면 바로 시작', { size: 22, y: 0.39, life: 1.7, rise: 0 });
    } else {
      say(-1, `${a + 1}막 · ${BIG_FISH[a].grade} ${REWARDS[a]}`, { size: 54, color: '#ffd23a', y: 0.3, life: 1.3, rise: 0 });
      say(-1, `${sch.bpm} BPM · ${Math.round(sch.timeOf(sch.total))}초 · 한 방 ${R.need}번`, { size: 22, y: 0.39, life: 1.3, rise: 0 });
    }
    for (let i = 0; i < 3; i++) world.strain(i, false);
    world.fishTo(1); world.setFish(BIG_FISH[a].id);
  }
  const rtNow = () => nowS() - G.R.base;
  // 순서표를 박 b + ahead까지 만들고 새 원을 R.evs에 붙임
  function grow(R, b) {
    const S = R.sch;
    if (R.gen) R.gen.until(b + R.ahead);
    for (; R.evN < S.events.length; R.evN++) { const e = S.events[R.evN]; R.evs.push({ ...e, t: S.timeOf(e.beat), tEnd: e.kind === 'reel' ? S.timeOf(e.end) : 0, warnT: S.timeOf(e.kind === 'spike' ? e.bang : e.kind === 'counter' ? e.warn : e.beat - 1), res: null, tail: null, at: 0, d: 0, warned: false }); }
  }
  // ⚡ 판정 점수 → 다음 '!'까지 남은 당김을 줄임 (k = 꾹 시작·끝 반씩, 반격 세 칸 평균)
  // 📏 잡은 크기(cm, 3번 아이디어 · 사용자 확정 12/5 '실력 + 운'): 실력 = 이 막 세 사람 판정 평균(0.35 이하 = 0 · 0.95 이상 = 1), 운 = 씨앗(모두 같은 값)
  const tally = (res) => { const T = G.R.team; if (G.R.tut || G.R.done) return; T.n++; T.s += res === 'Perfect' ? 1 : res === 'Good' ? 0.6 : 0; };
  function fishSize(R) {
    const skill = Math.min(1, Math.max(0, ((R.team.n ? R.team.s / R.team.n : 0.5) - 0.35) / 0.6));
    const luck = rng((G.run.seed ^ 0x51e) + R.a)(), L = Math.min(1, Math.max(0, TUNE.sizeLuck));
    const f = (1 - L) * skill + L * luck, lo = at('sizeMin', R.a), hi = Math.max(lo, at('sizeMax', R.a));
    return { cm: Math.round(lo + (hi - lo) * f), f };
  }
  const earn = (res, k = 1) => { const R = G.R; if (R.gen && TUNE.earn && !R.done) R.gen.bonus(k * earnBonus(TUNE, res)); };
  // 🕊️🌊🐳 3막 방해 단계 (2e): 한 방 성공 수 = 단계(최대 3) — 반격에 밀리면 같이 내려감 · 연습엔 없음
  const jamLvl = (R) => (R.tut ? 0 : Math.min(at('jam', R.a), 3, R.depth));
  const hashB = (b) => { let x = (G.run.seed ^ Math.imul(b + 7, 0x9e3779b1)) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; }; // 박마다 같은 판이면 같은 방해
  function jamBeat(R, b, rt) {
    const L = jamLvl(R), S = R.sch;
    if (L >= 1 && b % 8 === 4 && hashB(b) < 0.6) { // 갈매기: 칸 앞을 휙 / 가끔 찌에 내려앉음
      const lane = Math.floor(hashB(b + 1000) * 3);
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
    if (R.evs.some((e) => e.kind === 'spike' && e.beat === b)) { tone(150, 40, 0.3, { gain: 0.5, at: Math.max(0, when - audioCtx().currentTime) }); return; } // 한 방 박: 쿵 하나 (결과 소리는 누른 뒤)
    // 음악 겹 = 기본 겹(TUNE.heat, 0이면 1막이 듬성해 박이 흐릿) + 한 방 성공 수 (최대 3) → 그 위에 열기 겹(hypeBeat)
    playBeat(R.song, b, when, S.spb, heatNow(R));
    hypeBeat(hypeOf(R), R.song, b, when, S.spb);
  }

  function press() {
    G.pressFx = 1;
    const R = G.R;
    if (!R || G.mode !== 'play' || R.hold) return; // 꾹 누르는 중엔 다른 손가락 눌러도 무시
    const rt = rtNow();
    let near = null, bd = 1e9;
    for (const e of R.evs) if (e.lane === me && !e.res) { const d = Math.abs(rt - e.t); if (d < bd) { bd = d; near = e; } }
    if (!near || bd > 0.25) { snd.tap(); return; } // 원이 멀면 무시 (마구 눌러도 손해·이득 없음)
    const a = near.act, P = at(near.kind === 'spike' ? 'spikeMs' : 'perfectMs', a) / 1000, Gd = at('goodMs', a) / 1000;
    resolve(near, bd <= P ? 'Perfect' : bd <= Gd ? 'Good' : 'Miss', rt - near.t);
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
    e.tail = res; if (R.hold === e) R.hold = null;
    tally(res);
    earn(res, 0.5);
    world.strain(e.lane, false); mark(e, res, d);
    if (e.lane === me) R.stats[res[0]]++;
    if (res === 'Miss') {
      world.wobble(e.lane); snd.noteMiss(); snd.splash(0.6);
      say(e.lane, d < 0 ? '너무 일찍 뗐다!' : '휘청!', { color: '#c9d3e0', size: 28, tag: `reel${e.lane}` });
      R.laneFx[e.lane].flash = 0.6; R.laneFx[e.lane].col = '120,150,190';
      return;
    }
    world.hold(e.lane, res === 'Perfect');
    playMelody(R.song, e.end, res === 'Perfect');
    say(e.lane, res === 'Perfect' ? '탁! 감았다!' : '감았다', { color: res === 'Perfect' ? '#d9c2ff' : '#ffffff', size: res === 'Perfect' ? 32 : 26, tag: `reel${e.lane}` });
  }

  function resolve(e, res, d = 0) {
    const R = G.R, mine = e.lane === me;
    e.res = res; e.at = rtNow(); e.d = d;
    tally(res);
    mark(e, res, d, e.kind === 'spike');
    const fx = R.laneFx[e.lane];
    if (e.kind === 'reel') { // 줄 풀림 시작: 맞으면 꾹 (끝 원까지) · 놓치면 끝 판정 없이 휘청 (한 번만 놓침)
      if (mine) R.stats[res[0]]++;
      earn(res, 0.5);
      if (res === 'Miss') {
        e.tail = 'skip';
        world.wobble(e.lane); snd.noteMiss(); snd.splash(0.8);
        say(e.lane, '줄이 쭉 풀렸다…', { color: '#c9d3e0', size: 26 });
        fx.flash = 0.6; fx.col = '120,150,190';
        return;
      }
      if (mine) R.hold = e;
      world.strain(e.lane, true); reelOut(e.tEnd - e.t);
      playMelody(R.song, e.beat, res === 'Perfect', Math.random, e.len);
      say(e.lane, '꾹~ 버텨!', { color: '#d9c2ff', size: 30, life: Math.min(0.9, e.tEnd - e.t), tag: `reel${e.lane}` });
      fx.flash = 0.5; fx.col = '217,194,255';
      return;
    }
    if (e.kind === 'counter') { // 반격: 각자 칸 판정 → 세 칸 다 나오면 결과(counterResult)
      if (mine) R.stats[res[0]]++;
      earn(res, 1 / 3);
      if (res === 'Miss') { world.fail(e.lane, 'knock'); fx.flash = 0.7; fx.col = '255,90,74'; say(e.lane, '벌러덩!', { color: '#ffb3a0', size: 32 }); } // B급: 뒤로 벌러덩
      else { world.hold(e.lane, res === 'Perfect'); say(e.lane, res === 'Perfect' ? '막았다!' : '막음', { color: res === 'Perfect' ? '#ffd23a' : '#fff', size: res === 'Perfect' ? 30 : 24 }); }
      const grp = R.evs.filter((x) => x.kind === 'counter' && x.grp === e.grp);
      if (grp.every((x) => x.res) && !R.grpDone.has(e.grp)) { R.grpDone.add(e.grp); counterResult(grp); }
      return;
    }
    if (e.kind === 'pull') {
      if (mine) R.stats[res[0]]++;
      earn(res);
      if (res === 'Miss') {
        world.wobble(e.lane); snd.noteMiss(); snd.splash(0.6);
        say(e.lane, '휘청!', { color: '#c9d3e0', size: 30 });
        fx.flash = 0.6; fx.col = '120,150,190';
        return;
      }
      world.hold(e.lane, res === 'Perfect');
      playMelody(R.song, e.beat, res === 'Perfect'); // 누가 버티든 랠리가 멜로디가 됨
      say(e.lane, res === 'Perfect' ? '영차!' : '영차', { color: res === 'Perfect' ? '#ffd23a' : '#ffffff', size: res === 'Perfect' ? 32 : 26 });
      return;
    }
    // 한 방
    R.stats.chances++;
    if (R.tut) { // 연습: 수심은 그대로, 말만
      if (res === 'Perfect') { world.jump(e.lane, false); bangHit(false); R.hitstop = 0.14; R.flash = 1; fx.flash = 1; fx.col = '255,215,70'; say(e.lane, '좋아요! 진짜에선 수심 ▲', { size: 30, color: '#ffd23a', y: 0.46, life: 1.4 }); }
      else { world.fail(e.lane, res === 'Good' ? 'hang' : 'fall'); if (res === 'Miss') snd.splash(1); (res === 'Good' ? bangHold : snd.miss)(); say(e.lane, res === 'Good' ? '아깝다! 다섯에 딱 (Perfect만)' : '다섯에 딱 눌러요!', { size: 22, color: '#c9d3e0', y: 0.46, life: 1.4 }); }
      return;
    }
    if (res === 'Perfect') {
      R.stats.bangP++;
      R.depth++;
      const last = R.depth >= R.need;
      const size = last ? fishSize(R) : null; // 📏 마지막 한 방 = 크기 정함 → 화면 크기도 조금(±sizeVis) 따라감
      if (size) R.size = size.cm;
      world.jump(e.lane, last, at('splatLen', R.a) * (size ? 1 + 2 * TUNE.sizeVis * (size.f - 0.5) : 1)); bangHit(last);
      R.hitstop = 0.14; R.flash = 1; fx.flash = 1; fx.col = '255,215,70';
      say(e.lane, '헉!', { size: 44, color: '#ffffff', y: 0.2, life: 1.1, rise: 10 });
      say(e.lane, last ? '수면이다!!' : `▲ ${depthLabel(R.depth, R.need)}`, { size: 34, color: '#ffd23a', y: 0.46, life: 1.3 });
      if (last) { R.done = true; R.caught = true; R.endAt = rtNow() + 2.6; snd.win(true); world.onSplat = () => { splat(); splat(); say(-1, '다 같이 깔렸다!!', { size: 46, color: '#ffffff', y: 0.2, life: 2.2, rise: 10 }); say(-1, `${BIG_FISH[R.a].title} ${R.size}cm!`, { size: 58, color: '#ffd23a', y: 0.32, life: 2.4, rise: 0 }); }; } // 배 위로 '철퍼덕' — 세 사람을 다 같이 깜 (사용자 12/5)
      else if (TUNE.hype) {
        hypeUp(hypeOf(R)); R.hypeFlash = 1;
        if (R.depth === R.need - 1) say(-1, '🔥 마지막 한 방!', { size: 46, color: '#ffb02e', y: 0.24, life: 1.6, rise: 0 });
        else say(-1, '🔥 열기 UP!', { size: 34, color: '#ffb02e', y: 0.24, life: 1.2, rise: 0 });
      }
      return;
    }
    // 실패 B급 (사용자 12/5): Good = 끌려가 난간에 대롱 · Miss = 바다에 풍덩
    if (res === 'Good') { R.stats.bangG++; bangHold(); world.fail(e.lane, 'hang'); say(e.lane, '끌려갈 뻔! Perfect만 끌어올려요', { size: 20, color: '#7fe3a0', y: 0.46, life: 1.3 }); }
    else { R.stats.bangM++; snd.miss(); snd.splash(1); world.fail(e.lane, 'fall'); say(e.lane, e.lane === me ? '풍덩! 빠졌다…' : '사장님 풍덩!', { size: 30, color: '#c9d3e0', y: 0.46, life: 1.6 }); }
  }

  // 반격 결과: 한 명이라도 놓치면 수심 한 칸 뒤로 (연습은 말만) · 다 막으면 멜로디 + '🛡️ 다 막았다!'
  function counterResult(grp) {
    const R = G.R, miss = grp.filter((x) => x.res === 'Miss').length;
    G.msgs = G.msgs.filter((m) => m.tag !== 'counter2');
    world.swarmEnd(!miss);
    R.stats.counters = (R.stats.counters || 0) + 1;
    if (!miss) {
      counterBlock(); playMelody(R.song, grp[0].beat, true);
      say(-1, '🛡️ 다 막았다!', { size: 40, color: '#ffd23a', y: 0.24, life: 1.1, rise: 6, tag: 'counter' });
      return;
    }
    R.stats.counterLost = (R.stats.counterLost || 0) + 1;
    counterFail(); R.flash = 0.6;
    if (R.tut) return say(-1, '진짜에선 수심 ▼ 한 칸! (연습은 괜찮아요)', { size: 30, color: '#ffb3a0', y: 0.24, life: 1.4, rise: 0, tag: 'counter' });
    if (R.depth > 0) { R.depth--; say(-1, `😱 밀렸다! ▼ ${depthLabel(R.depth, R.need)}`, { size: 40, color: '#ff8a7a', y: 0.24, life: 1.4, rise: 0, tag: 'counter' }); }
    else say(-1, '😱 밀렸다! (더 내려갈 곳은 없어요)', { size: 32, color: '#ff8a7a', y: 0.24, life: 1.4, rise: 0, tag: 'counter' });
  }

  // ── 막이 끝남: 잡았으면 투표(3막이면 끝) / 못 잡았으면 걸어 둔 보상 전부 잃음
  function endAct() {
    const R = G.R, run = G.run;
    if (R.tut) return startAct(R.a, false); // 연습 끝 → 진짜 막
    R.hold = null; for (let i = 0; i < 3; i++) world.strain(i, false);
    if (!R.caught) {
      lineSnap();
      return finish({ outcome: 'lost', lostAt: R.a, lost: [...run.caught] });
    }
    run.caught.push(R.a); run.sizes[R.a] = R.size; // 📏 막마다 잡은 크기(cm) — 기념사진·명예의 전당에서 씀
    if (R.a >= 2) return goHome('all');
    startVote();
  }
  function finish(r) {
    G.mode = 'result';
    G.result = { ...r, caught: r.outcome === 'lost' ? [] : [...G.run.caught], stats: G.run.stats, sizes: [...G.run.sizes], photo: r.outcome === 'lost' ? null : G.photo, seed: G.run.seed, act: G.R.a };
  }

  // ── 🎰 투표 (3-1장, 사용자 확정): 표 = 확률, 룰렛이 멈춘 칸 사람의 의견대로. CPU·안 낸 사람은 뺌, 아무도 안 내면 돌아가기. 혼자면 룰렛 없이 바로
  function startVote() {
    const t0 = nowS();
    G.mode = 'vote'; G.msgs.length = 0;
    G.vote = { t0, end: t0 + TUNE.voteSec, votes: [null, null, null], fakeAt: [0, 0, 0], fakePick: [null, null, null], spin: null, decided: null };
    // 룰렛 미리 보기(⚙️, 혼자 시안에서 룰렛을 보려고): 사장님들도 사람처럼 아무거나 냄 (씨앗으로)
    if (G.preview) {
      const r = rng((G.run.seed ^ 0xb0) + G.R.a);
      for (let i = 0; i < 3; i++) if (i !== me) { G.vote.fakeAt[i] = t0 + 0.6 + r() * 2.2; G.vote.fakePick[i] = r() < 0.6 ? 'go' : 'back'; }
    }
  }
  // 내 표 ('go' = 더 깊이 · 'back' = 들고 돌아가기). 낸 표는 바꿀 수 있음(시간 안에)
  function castVote(v) {
    const V = G.vote; if (G.mode !== 'vote' || !V) return;
    V.votes[me] = v; snd.tok();
    if (!G.preview && G.humans.length === 1) decide(); // 혼자 = 바로
  }
  function decide() {
    const V = G.vote, voters = V.votes.filter(Boolean).length;
    const stop = rouletteStop(G.run.seed, G.R.a, V.votes);
    if (voters <= 1) return apply(stop.go, stop.lane); // 한 명만 냈거나 아무도 안 냄 → 룰렛 없이
    // 룰렛: 낸 칸들을 돌다가 느려지며 stop.lane에 멈춤 (도는 순서·간격은 모두 같게)
    const lanes = stop.lanes, steps = [], times = [];
    let i = 0, t = 0, dt = 0.06;
    const n = lanes.length * 4 + ((lanes.indexOf(stop.lane) - 0 + lanes.length) % lanes.length); // 4바퀴 + 멈출 칸까지
    for (let k = 0; k <= n; k++) { steps.push(lanes[i]); times.push(t); i = (i + 1) % lanes.length; t += dt; if (k > n - 9) dt *= 1.32; }
    V.spin = { t0: nowS(), steps, times, k: -1, stop };
    G.mode = 'roulette';
  }
  function apply(go, lane = -1) {
    const V = G.vote;
    V.decided = { go, lane, at: nowS() };
    if (lane >= 0) say(lane, go ? '🌊 더 깊이!' : '🎣 돌아가자!', { size: 40, color: go ? '#8fd0ff' : '#ffd23a', y: 0.42, life: 1.4, rise: 0 });
    else say(-1, '아무도 안 골라서 🎣 들고 돌아가요', { size: 28, y: 0.42, life: 1.4, rise: 0 });
    if (go) snd.win(false); else snd.stamp();
  }

  // 매 프레임: rdt = 진짜 지난 시간 → 3D 연출에 쓸 시간을 돌려줌 (한 방 성공 때 잠깐 멈춤)
  function frame(rdt) {
    G.pressFx = Math.max(0, G.pressFx - rdt / 0.18);
    for (const m of G.msgs) m.t += rdt;
    G.msgs = G.msgs.filter((m) => m.t < m.life);
    if (G.mode === 'vote' || G.mode === 'roulette') { tickVote(); return rdt; }
    if (G.mode === 'cine') {
      const C = G.cine, ct = nowS() - C.t0;
      if (C.kind === 'photo' && !C.snapped) {
        if (!C.ph.open && ct >= PH.hop) C.ph.open = true;
        if (C.ph.tp == null && (ct >= PH.hop + PH.pick || (G.auto && ct >= PH.hop + 0.5))) photoPick(null);
        if (C.ph.tp != null && ct >= C.ph.tp + PH.snap) takePhoto();
      } if (nowS() - C.t0 >= C.dur) endCine(); return rdt; }
    const R = G.R;
    if (!R || G.mode !== 'play') return rdt;
    const S = R.sch, rt = rtNow();
    grow(R, rt / S.spb); // 순서표 조금씩 (음악·원보다 먼저)
    // 음악: 0.25초 앞까지 미리 (소리가 늦게 들리는 만큼 먼저 — 혼자 낚시와 같은 방식)
    const lag = audioLag();
    if (!R.done) while (R.sched <= S.total && S.timeOf(R.sched) < rt + 0.25 + lag) { if (R.sched >= S.total && tryOT(R)) break; if (R.sched >= S.total) break; if (audioCtx()) playAt(R.sched, R.aOff + R.base + S.timeOf(R.sched) - lag); R.sched++; }
    // 박이 바뀜: 원 두근 · 시작 카운트 글자 · 하나·둘·셋·넷
    const b = Math.floor(rt / S.spb + 1e-6);
    if (b !== R.lastBeat && b >= -R.C && b <= S.total) {
      R.lastBeat = b; R.pulse = 1;
      R.accent = b >= 0 && b % 4 === 0;
      if (b < 0) { const k = b + R.C, left = R.C - 1 - k; say(-1, left === 0 ? '시작!' : String(left), { size: left === 0 ? 64 : 72, y: 0.3, life: S.spb * 0.95, rise: 0, tag: 'count' }); }
      const sp = spikeAt(b);
      if (sp && !R.done) world.brew(sp.lane, b - sp.bang); // 그 칸 찌 둘레 거품이 점점 (준비 동작)
      if (sp && !R.done) say(R.evs.filter((e) => e.kind === 'spike' && e.bang === sp.bang).length > 1 ? -1 : sp.lane, ['하나', '둘', '셋', '넷'][b - sp.bang], { size: 58, y: 0.31, life: S.spb * 0.9, rise: 0, color: '#ffd23a', tag: 'count' }); // 여러 칸 동시 '!'(연습)면 가운데 크게
      for (const h of S.hints || []) if (h.beat === b && !R.hinted.has(h)) { R.hinted.add(h); say(h.lane, h.txt, { size: 26, color: '#8fe0ff', y: 0.77, life: S.spb * 4, rise: 0, tag: 'hint' }); }
      if (!R.done && b >= 0 && b < S.total) jamBeat(R, b, rt);
      if (!R.done && b >= S.total && !tryOT(R) && b >= S.total) { R.done = true; R.endAt = rt + 0.4; }
    }
    R.pulse = Math.max(0, R.pulse - rdt / (S.spb * 0.5));
    R.hypeV += ((R.caught ? 1 : hypeOf(R)) - R.hypeV) * Math.min(1, rdt * 2.5);
    R.hypeFlash = Math.max(0, (R.hypeFlash || 0) - rdt * 1.4);
    R.fogV = (R.fogV || 0) + ((R.fogOn && !R.done ? 1 : 0) - (R.fogV || 0)) * Math.min(1, rdt * 2); // 물안개 (부드럽게 끼고 걷힘)
    // 목소리: 소리가 늦게 나오는 만큼 조금 일찍
    if (TUNE.voice) for (const e of R.evs) {
      if (e.kind !== 'spike' || e.res) continue;
      for (let k = 0; k < 4; k++) { const key = e.beat * 10 + k; if (!R.said.has(key) && rt >= S.timeOf(e.bang + k) - lag - 0.12 && rt < S.timeOf(e.bang + k) + 0.2) { R.said.add(key); sayCount(k); } }
    }
    // 예고: 초대어가 그 칸으로 휙 + 줄을 당김 · '!'
    for (const e of R.evs) {
      if (e.warned || rt < e.warnT) continue;
      e.warned = true;
      if (R.done) continue;
      if (e.kind === 'counter') { // 반격 예고 (세 칸 모두 같은 때 — 한 번만 말함)
        R.laneFx[e.lane].flash = 0.8; R.laneFx[e.lane].col = '255,90,74'; world.tug(e.lane);
        if (e.lane === 0) { world.fishTo(1); snd.alert(); world.swarm(S.timeOf(e.beat) - S.timeOf(e.warn)); say(-1, '⚠️ 반격!', { size: 60, color: '#ff6a5a', y: 0.24, life: S.spb * (e.beat - e.warn), rise: 0, tag: 'counter' }); say(-1, '다 같이 막아요!', { size: 24, y: 0.31, life: S.spb * (e.beat - e.warn), rise: 0, tag: 'counter2' }); } // + 새끼 떼가 다가옴(world.swarm)
        continue;
      }
      world.fishTo(e.lane); world.tug(e.lane); snd.tok();
      if (e.kind === 'spike') { snd.alert(); R.laneFx[e.lane].flash = 1.2; R.laneFx[e.lane].col = '255,210,60'; }
    }
    if (!R.done) {
      // CPU: 순서표에 미리 정해진 대로 (사람 칸이 아니면)
      for (const e of R.evs) if (e.lane !== me && e.kind !== 'spike') {
        if (!e.res && rt >= e.t + e.cpuOff) resolve(e, e.cpu, e.cpuOff);
        if (e.kind === 'reel' && e.res && !e.tail && rt >= e.tEnd + e.cpuTailOff) resolveTail(e, e.cpuTail, e.cpuTailOff);
      }
      // 나: 지나간 원은 놓침 · 끝 원을 지나도 꾹 누르고 있으면 늦게 뗀 걸로(Good — 혼자 낚시 발라드와 같음)
      for (const e of R.evs) if (!e.res && e.lane === me && rt > e.t + at('goodMs', e.act) / 1000) resolve(e, 'Miss', 0.3);
      if (R.hold && rt > R.hold.tEnd + at('goodMs', R.hold.act) / 1000) resolveTail(R.hold, 'Good', at('goodMs', R.hold.act) / 1000);
      // 자동 누르기 (?auto=1 — 시안 점검용: 한 판이 끝까지 도는지)
      if (G.auto) {
        if (R.hold && rt >= R.hold.tEnd - 0.006) release();
        for (const e of R.evs) if (!e.res && e.lane === me && rt >= e.t - 0.006) press();
      }
    }
    for (const f of R.laneFx) f.flash = Math.max(0, f.flash - rdt * 1.6);
    R.flash = Math.max(0, R.flash - rdt * 2.5);
    if (R.done && rt >= R.endAt) endAct();
    if (R.hitstop > 0) { R.hitstop -= rdt; return rdt * 0.08; }
    return rdt;
  }
  function tickVote() {
    const V = G.vote, now = nowS();
    if (V.decided) { // 결과를 1.4초 보여 준 뒤 다음 막 / 끝
      if (now - V.decided.at > 1.4) { const a = G.R.a; if (V.decided.go) cine('deeper', () => startAct(a + 1), { next: a + 1 }); else goHome('kept'); }
      return;
    }
    if (G.mode === 'vote') {
      for (let i = 0; i < 3; i++) if (V.fakePick[i] && !V.votes[i] && now >= V.fakeAt[i]) { V.votes[i] = V.fakePick[i]; snd.tok(); }
      if (G.auto && !V.votes[me] && now - V.t0 > 0.8) castVote('go');
      const all = G.humans.concat(G.preview ? [0, 1, 2].filter((i) => i !== me) : []).every((i) => V.votes[i]);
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
    if (G.humans.every((h) => R.skips.has(h))) startAct(R.a, false);
  }

  Object.assign(G, { start, startAct, skipCine, press, release, skip, castVote, frame, rtNow, stop() { G.mode = 'idle'; G.R = null; G.vote = null; G.cine = null; world.cine(null); for (let i = 0; i < 3; i++) world.strain(i, false); } });
  return G;
}

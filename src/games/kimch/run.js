// 🍞 김제빵을 이겨라 — 시작·진행·연출 (docs/dev/kimch.md). 경기 자체는 보통 1대1(match.js)이고, 김제빵 자리를 brain.js가 친다
// 네트워크를 안 쓴다(혼자). 진 횟수·연출은 이 화면에서만, 코인·칭호는 서버(progress.js)
import { SOLO } from '../../solo/flag.js';
import { account, aiStart, kimchRally, myEquip } from '../../account.js';
import { audioBus, initAudio, playUI } from '../../audio.js';
import { Game } from '../../game.js';
import { applyLook } from '../../items.js';
import { dressMatchChar } from '../../motion/bend.js';
import { AI_LOOK, AI_NAME, Match } from '../../match.js';
import { WIN } from '../../physics.js';
import { botCharge } from '../../serveCharge.js';
import { hud } from '../../ui/hud.js';
import { waveMoving } from '../../ui/plazaBubble.js';
import { curScreen, show, stopGame } from '../../ui/screen.js';
import { game, match, myNick, setGame, setMatch, world } from '../../ui/state.js';
import { runAchCheck } from '../../ui/titles.js';
import { markStep } from '../../ui/firstSteps.js';
import { npcDoneToast } from '../npc/done.js';
import { LAST, SHOWN, STAGES, lessonBrain, stageBrain } from './brain.js';
import { SHELF_MAX, SHOT, createBackroom } from './backroom.js';
import { kimBack, kimMenu, kimOff, kimTake } from './cutPlaza.js';
import { kc } from './hook.js';
import { RIM, RIM_DAY, faceOf, tiltHead } from './darkLook.js';
import { LESSONS } from './lessons.js';
import { begin, learned, lost, prog, save, sync, won } from './progress.js';
import { canChat, kimChat } from '../residents/kimChat.js';
import { closeWin, guide, hideAll, hideGuide, menuWin, resultWin, say } from './ui.js';

const OUT = SOLO ? '처음 화면으로' : '광장으로';
const SOFT_AFTER = 3; // 이만큼 지면 '조금 살살'
let room = null; // 빵집 장치 (backroom.js)
let host = null; // 광장 쪽 { go(시작 함수, 배경 꾸미기), rally(), look }
let cur = null; // 지금 판 { kind: 'stage'|'lesson', n, easy, tok, over }
let near = false; // 광장의 김제빵 앞에서 바로 이어지는 시작
let menuOn = false, gate = false, tok = 0, last = 0, step = 0; // gate = 빵집을 짓는 중 (창을 열어만 뒀을 땐 내 배경 그대로)
const bakery = () => ({ ...myEquip(), bg: 'bg_bakery' });
kc.look = () => (gate || cur ? bakery() : null); // 배경은 늘 빵집, 탁구대·공은 내 것

// ───── 순서대로 하는 연출: beat(초) — 화면을 누르면 다음으로 ─────
let beats = null;
const beat = (sec, id, fixed = false) => new Promise((ok, no) => { beats = { t: sec, id, fixed, done: () => { beats = null; (id === tok ? ok : no)(id === tok ? undefined : 'stop'); } }; });
const next = (e) => { if (beats && !beats.fixed && !e.target.closest?.('button')) beats.done(); };
addEventListener('pointerdown', next, true);
const scene = (f) => f().catch((e) => { if (e !== 'stop') console.warn('[kimch]', e); });

// ───── 메뉴 ─────
export function openMenu(h, auto = false) { // auto = 바로 수업 1 (탁구 안내 창) · { stage: n } = 바로 n단계 (탁구 첫 화면)
  if (h) host = h;
  menuOn = true;
  let win = null;
  const close = () => { menuOn = gate = false; closeWin(); };
  const launch = async (fn) => {
    if (cur) { fn(); return; } // 이미 경기 화면
    closeWin(); win = null; gate = true; // 🎬 반죽을 내려놓고 프라이팬을 집는 동안 가게를 지음 (cutPlaza.js)
    if (!await kimTake()) return;
    for (let i = 0; i < 100 && (world.arenaId !== 'bakery' || world.arenaBusy); i++) { if (i === 6) say('', { small: '가게 문 여는 중' }); await new Promise((r) => setTimeout(r, 100)); if (!menuOn) return; }
    say(''); near = true; host.go(fn, bakery()); near = false; kimOff(); menuOn = gate = false;
  };
  const rally = async () => { if (cur) { close(); leave(); host.rally(true); return; } closeWin(); win = null; if (await kimTake()) { host.rally(false); kimOff(); menuOn = false; } };
  const draw = () => { win = menuWin({ side: !cur, onStage: (n) => launch(() => startStage(n)), onLesson: (k) => launch(() => startLesson(k)), onRally: rally, onTalk: !SOLO && !cur && canChat() ? () => { close(); kimOff(); kimChat(); } : null, onClose: () => { close(); if (cur) exit(); else kimOff(); } }); };
  if (!cur) kimMenu(close);
  if (auto) launch(() => (auto.stage ? startStage(auto.stage) : startLesson(1))); else draw();
  const s0 = prog().stage, l0 = prog().lessons;
  sync().then(() => { if (menuOn && win && !document.getElementById('kc-win')?.hidden && (prog().stage !== s0 || prog().lessons !== l0)) draw(); });
}
// 장치·글 치우기 (경기 화면은 그대로)
function leave() { tok++; RIM.value = RIM_DAY; beats?.done(); cur = null; hideAll(); room?.show(false); document.documentElement.classList.remove('kc-on'); }
// 판을 끝낸 뒤 광장으로: 김제빵이 한마디 (중간에 나가면 말없이)
function bye() { const c = cur; if (c?.ended) kimBack({ kind: c.kind, n: c.n, win: c.win, dark: c.kind === 'stage' && !!STAGES[c.n - 1].dark }); }
kc.quit = () => { closeWin(); menuOn = gate = false; if (cur) leave(); else hideAll(); }; // 🏓 탁구 입구: 사람 상대가 정해져 하던 것을 멈춤 (경기 화면은 부른 쪽이 닫음)
function exit() { bye(); leave(); menuOn = false; stopGame(); show('lobby'); }

// ───── 경기 만들기 ─────
function build(mode, names, look, brain, extra = {}) {
  initAudio(); hideAll(); stopGame(); show('hud'); tok++; beats?.done();
  const id = tok, me = { ...myEquip(), ...(extra.noPose ? { emote: [] } : null) };
  let afterT = 0;
  const g = new Game(world, {
    mySide: 0, mode, names, looks: [[me], [look]], best: 0, code: `kimch${id}`, humans: ['me'], myId: 'me',
    hud: { ...hud, resultTime(d, up, o) { const left = hud.resultTime(d, up, o); clearTimeout(afterT); afterT = setTimeout(() => { if (tok === id) extra.after?.(); }, left * 1000); } },
    send: { toss: (s, t, x, slot, charge) => match?.toss(s, t, x, slot, false, charge), swing: (s, t, dir, sw, slot, spin, power) => match?.swing(s, t, dir, sw, slot, null, spin, power) },
  });
  g.solo = 'kimch'; g.paused = true; document.documentElement.classList.add('kc-on');
  setGame(g);
  aiStart(); markStep('kim'); // 랠리 시계 시작(서버) · 🧭 처음 할 일
  let hits = 0; // 이번 랠리에서 내가 친 횟수 → 🧭 김제빵의 부탁 (185)
  const count = (ev) => {
    if (ev.type === 'shot' && ev.side === 0) hits++;
    if (ev.type !== 'point' && ev.type !== 'rallyEnd') return;
    kimchRally(hits).then(() => { if (tok === id && !extra.noPose) npcDoneToast(); }); hits = 0; // 9·10단계는 알림을 안 띄움 (광장에서 뜸)
  };
  setMatch(new Match({ mode, bots: [{ side: 1, slot: 0 }], brain, botServe: extra.botServe, chanceFrom: extra.chanceFrom, fxOf: (s, slot) => game?.fxOf(s, slot) || 'basic', emit: (ev) => { if (ev.type === 'gameOver' && !extra.noPose) ev.best = game?.rec.pickBest(); /* 🎬 명장면 (9·10단계는 자기 결말) */ game?.onEvent(ev); count(ev); if (tok === id) extra.on?.(ev); } }));
  hud.stats(g.stats);
  room ||= createBackroom(world);
  menuOn = false;
  return id;
}
const go = () => { game.paused = false; room.shot(null); say(''); match.start(performance.now() / 1000); };
const settled = async (id) => { while (waveMoving() || !game) await beat(0.1, id, true); }; // 광장 → 빵집 물결이 끝난 뒤

// ───── 단계 ─────
function startStage(n, easy = false) {
  const st = STAGES[n - 1], p = prog(), dark = st.dark || 0;
  const id = build('1v1', [myNick(), st.rank], st.look, stageBrain(st, { easy }), {
    noPose: !!dark, botServe: () => botCharge(Math.min(1, 0.3 + 0.1 * n)), /* 높은 단계일수록 빠른 서브 */ on: (ev) => onStageEvent(ev, st), after: () => finish(st),
  });
  cur = { kind: 'stage', n, easy, id, got: null, win: false, dark, mine: 0, all: 0 };
  world.team[1][0].setTag(dark ? st.rank : `${st.rank} 김제빵`);
  begin(n);
  room.show(true); room.resetTurn(); room.shot(null); if (!dark) room.light(0, true);
  room.door(p.stage >= SHOWN); room.peek(false); room.plate(dark === 2, myNick());
  const breads = Math.min(SHELF_MAX, dark ? Math.max(9, p.breads + 1) : p.breads + 1);
  room.setBreads(breads, !!dark);
  if (near && !dark) room.shot(SHOT.kim, true); // 광장에서 보던 김제빵 → 불꽃 고리 → 빵집의 김제빵
  scene(async () => {
    await settled(id);
    if (!dark) {
      room.shot(SHOT.kim); say(st.line, { big: `${n}단계 ${st.rank}`, small: easy ? '이번엔 조금 살살 할게요' : `잘 통하는 기술: ${st.weak}` });
      await beat(3.4, id); go(); return;
    }
    const again = p.seen[n]; p.seen[n] = 1; save();
    if (dark === 1) await night(id, again); else await truth(id, again);
    go();
  });
}
// 9단계 시작: 불이 하나씩 꺼지고, 화덕 불빛만 남음
async function night(id, again) {
  if (again) { room.light(1, true); room.turnBreads(2, true); room.shot(SHOT.kim); say('또 오셨네요.', { big: '밤의 김제빵', red: true }); await beat(2.4, id); return; }
  room.light(0, true); say('가게 문은 닫았습니다.'); await beat(1.8, id);
  for (const k of [0.35, 0.65, 1]) { thud(); room.light(k, true); room.flicker(0.18); await beat(0.75, id); }
  say('뒷문은 열어 보지 말라고, 분명히 적어 뒀는데.', { red: true }); room.shot(SHOT.shelf); await beat(3, id);
  say('밀가루를 산 기록이 없다고요? 필요가 없었거든요.', { red: true }); room.turnBreads(3); await beat(3.6, id);
  room.shot(SHOT.kim); say('', { big: '밤의 김제빵', red: true }); await beat(2, id);
}
// 10단계 시작: 내 이름이 적힌 빈 접시
async function truth(id, again) {
  room.light(1, true); room.turnBreads(99, true);
  if (again) { room.shot(SHOT.plate); say('접시는 치우지 않았어.', { red: true }); await beat(2.4, id); room.shot(SHOT.kim); say('', { big: '흑막 김제빵', red: true }); await beat(1.6, id); return; }
  room.shot(SHOT.kim); say(`대기 화면에서부터 보고 있었어, ${myNick()}.`, { red: true }); await beat(3.6, id);
  room.shot(SHOT.shelf); say('나에게 진 사람들이 다 어디로 갔는지, 궁금했지?', { red: true }); await beat(3.8, id);
  room.shot(SHOT.plate); thud(); say('한 자리가 비어 있어.', { red: true }); await beat(3.4, id);
  room.shot(SHOT.kim); say('', { big: '흑막 김제빵', red: true }); await beat(2, id);
}
const NIGHT = ['밤마다 오븐에서 탁구공 소리가 났죠. 저였습니다.', '제가 만드는 게 정말 빵일까요?', '돌아보지 마세요. 빵이 보고 있어요.', '눈이요? 한 번도 깜박인 적이 없습니다.', '따뜻하죠? 오븐을 켜 뒀거든요.'];
const DEEP = ['이 웃는 얼굴은 언제나 같은 각도야.', '반죽은 이미 해 놨어.', '빵들이 네 자리를 데워 놨대.', '눈을 깜박이면 놓칠 텐데.', '뒷문은 안에서는 안 열려.'];

function onStageEvent(ev, st) {
  if (ev.type === 'point' && st.dark) {
    const k = ev.score[0] + ev.score[1]; cur.mine = ev.score[0]; cur.all = k;
    faceOf(world.team[1][0]).level?.(Math.min(4, cur.mine) / 4); // 내가 딸수록 9는 흘러내리고 10은 금이 감
    room.turnBreads(2); room.flicker(0.22); // 점수가 날 때마다, 안 보는 사이에 몇 개가 더 이쪽을 봄
    const done = Math.max(...ev.score) >= 5 && Math.abs(ev.score[0] - ev.score[1]) >= 2;
    if (!done && k % 2 === 1) say((st.dark === 1 ? NIGHT : DEEP)[((k - 1) / 2) % 5], { sec: 2.3, red: true });
  }
  if (ev.type === 'gameOver') {
    const w = ev.winner === 0; cur.win = w; cur.ended = true;
    if (w) { cur.done = won(st.n).then((r) => { cur && (cur.got = r); if (r.title) runAchCheck(); }); cur.first = !cur.got; } else { cur.lose = lost(st.n); if (!st.dark) room.setBreads(Math.min(SHELF_MAX, prog().breads + 1)); }
    if (st.dark === 2) cur.show = scene(() => (w ? ending(tok) : eaten(tok)));
    else if (st.dark) say(w ? '아침이 오네요. 오늘은.' : '문은 잠가 뒀습니다.', { sec: 2.6, red: true });
  }
}
async function eaten(id) { room.shot(SHOT.plate); await beat(1.1, id, true); thud(); room.breadOnPlate(); say('맛있게 구워 줄게.', { red: true }); await beat(2.4, id); }
async function ending(id) {
  room.shot(SHOT.plate); await beat(1, id, true);
  const c = world.team[1][0]; crash(); room.breakPlate(); await beat(0.9, id, true); // 이름 접시가 깨지고
  room.shot(SHOT.kim); await beat(1.3, id, true); crash(); faceOf(c).shatter?.(); await beat(1.5, id, true); // 똑같이 가면도 깨짐. 어둠 속 눈만 남았다가
  cur && (cur.dark = 0); room.light(0, true); room.flicker(0.5); room.setBreads(0); room.door(false); // 불이 켜지면 늘 보던 김제빵
  applyLook(c, AI_LOOK); dressMatchChar(c, true); c.setTag(AI_NAME);
  await beat(1.2, id, true); room.shot(SHOT.kim); say('아깝다. 반죽은 다 해 놨는데.'); await beat(3, id);
}

// 결과 화면(승리 포즈)이 끝난 뒤: 다음에 할 일
async function finish(st) {
  const id = tok, c = cur, menu = { t: '단계 고르기', fn: () => { closeWin(); openMenu(null); } }, out = { t: OUT, text: true, fn: exit };
  if (c.win) await Promise.race([c.done, new Promise((r) => setTimeout(r, 4000))]);
  if (id !== tok) return;
  await c.show; // 10단계 결말이 다 끝난 뒤에
  if (id !== tok) return;
  if (c.win && st.n === SHOWN && !prog().seen.door) { prog().seen.door = 1; save(); await scene(() => backDoor(id)); if (id !== tok) return; }
  beats = null; say('');
  if (c.win) {
    const n = st.n + 1, more = n <= LAST;
    resultWin({ title: more ? `${st.n}단계 통과` : '김제빵을 이겼어요', say: st.win || (more ? '' : '아깝다. 반죽은 다 해 놨는데.'), tip: st.dark && c.got?.coins && account.shop?.kim !== null ? '이 차림을 꾸미기에서 살 수 있어요' : '', got: c.got || { fail: true }, titleGot: c.got?.title ? '뒷문을 연 자' : '', dark: more && n > SHOWN,
      acts: [...(more ? [{ t: n === SHOWN + 1 ? '뒷문으로 들어가기' : `${n}단계 ${STAGES[n - 1].rank}`, main: true, fn: () => startStage(n) }] : [{ t: OUT, main: true, fn: exit }]), menu, ...(more ? [out] : [])], esc: exit });
  } else {
    const soft = !st.dark && c.lose >= SOFT_AFTER;
    resultWin({ title: '아쉬워요', say: st.lose || '', tip: st.dark ? '' : `잘 통하는 기술: ${st.weak}`, dark: !!st.dark,
      acts: [{ t: '다시 도전', main: true, fn: () => startStage(st.n, c.easy) }, ...(soft && !c.easy ? [{ t: '살살 해 주세요', fn: () => startStage(st.n, true) }] : []), menu, out], esc: exit });
  }
}
// 8단계를 처음 깸: 뒷문이 저절로 열림
async function backDoor(id) {
  $hide(); room.shot(SHOT.door); await beat(1.4, id, true);
  room.flicker(0.4); thud(); await beat(0.6, id, true);
  creak(); room.door(true); await beat(1.9, id, true);
  room.light(0.55); room.peek(true); await beat(1.1, id, true);
  say('뒷문이 열렸다.', { red: true }); await beat(0.9, id, true); room.peek(false); await beat(1.4, id, true);
}
const $hide = () => { document.getElementById('result')?.classList.add('hidden'); };

// ───── 수업 ─────
function startLesson(k) {
  const L = LESSONS[k - 1]; let i = 0, n = 0, inc = null;
  const id = build('ai', [myNick(), AI_NAME], AI_LOOK, lessonBrain((b) => L.steps[i]?.feed?.(b) || ''), {
    chanceFrom: L.chanceFrom,
    on(ev) {
      if (ev.type === 'serveReady') inc = null;
      if (ev.type !== 'shot' || i >= L.steps.length) return;
      if (ev.side === 0 && ev.rally > 1) {
        const l = match.last, s = { ...l, inc, block: l.grade === 'block' && Math.abs(l.dt) <= WIN.perfect };
        if (L.steps[i].ok(s)) {
          n++; playUI('point');
          if (n >= L.steps[i].need) { guide(k, i, n, skip); const j = i; setTimeout(() => { if (tok === id && i === j) { i++; n = 0; if (i < L.steps.length) guide(k, i, 0, skip); else done(); } }, 700); } else guide(k, i, n, skip);
        }
      }
      inc = ev.kind;
    },
  });
  cur = { kind: 'lesson', n: k, id };
  room.show(true); room.setBreads(0); room.door(false); room.plate(false); room.light(0, true);
  const nextWin = (title, got) => {
    const more = k < LESSONS.length;
    hideGuide(); game.paused = true; setMatch(null); cur.ended = true;
    resultWin({ title, got, acts: [more ? { t: `수업 ${k + 1} ${LESSONS[k].name}`, main: true, fn: () => startLesson(k + 1) } : { t: `${Math.min(prog().stage + 1, SHOWN)}단계 도전`, main: true, fn: () => startStage(Math.min(prog().stage + 1, SHOWN)) }, { t: '단계 고르기', fn: () => { closeWin(); openMenu(null); } }, { t: OUT, text: true, fn: exit }], esc: exit });
  };
  const skip = () => { if (tok === id) nextWin(`수업 ${k} 건너뜀`, null); };
  async function done() { hideGuide(); const got = await learned(k); if (tok === id) nextWin(`수업 ${k} 끝`, got); }
  scene(async () => { await settled(id); go(); guide(k, 0, 0, skip); });
}

// ───── 소리 (덤: 대부분 무음으로 함) ─────
function noise(f0, f1, dur, vol, type = 'lowpass') {
  const b = audioBus(); if (!b) return; const t = b.ctx.currentTime, s = b.ctx.createBufferSource(), f = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  s.buffer = b.noise; s.loop = true; f.type = type; f.Q.value = type === 'bandpass' ? 14 : 1; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(b.out); s.start(t); s.stop(t + dur);
}
const thud = () => noise(240, 60, 0.35, 0.5), creak = () => { noise(420, 760, 1.5, 0.35, 'bandpass'); }, crash = () => { noise(5200, 2600, 0.5, 0.35, 'highpass'); };

// ───── 매 프레임 (main.js) ─────
kc.before = () => room?.camReset(); // 경기 카메라 계산 전
kc.cam = () => { if (cur) room?.cam(step); }; // step = 이번 프레임 길이 (frame이 먼저 돌아 적어 둠)
kc.frame = (now) => {
  const dt = step = Math.min(0.05, now - last); last = now;
  if (cur && game?.solo !== 'kimch') { if (!game && curScreen === 'lobby') bye(); leave(); } // 나가기 단추·Esc로 끝남
  if (beats && (beats.t -= dt) <= 0) beats.done();
  if (!cur || !room) return;
  room.root.visible = room.st.on && !waveMoving() && world.arenaId === 'bakery';
  room.tick(dt, now);
  RIM.value = RIM_DAY + 0.46 * room.dark; if (cur.dark) stare(cur);
};
// 9·10단계: 공이 아니라 늘 나(카메라)를 봄. 점수가 날 때마다 고개가 더 기욺 (9와 10은 반대쪽). 보기만
function stare({ dark, all }) {
  const c = world.team[1][0], p = c.group.position, e = world.camera.position, dx = e.x - p.x, dz = Math.max(0.5, e.z - p.z), cl = (v, m) => Math.max(-m, Math.min(m, v));
  tiltHead(c, cl(Math.atan2(dx, dz), 0.6), (dark === 1 ? 1 : -1) * (0.05 + 0.045 * Math.min(7, all)), cl(Math.atan2(e.y - 1.17, dz), 0.25));
}
if (import.meta.env.DEV) window.__kc = { exit, startStage, startLesson, openMenu, get room() { return room; }, get cur() { return cur; }, prog, save, host: (h) => { host = h; } };

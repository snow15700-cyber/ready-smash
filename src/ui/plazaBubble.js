// 경기장 거품 (docs/dev/plaza.md 16장): 경기 중인 탁구대 둘레 원(6m) 안으로 걸어 들어가면 자동으로 관전 +
// 광장이 그 경기의 방장 배경으로 바뀐다(🚪 경기장 문, 0.7초). 원(8m) 밖으로 나가면 다시 광장.
// - 선수 부담 0: 그 경기 채널은 듣기만(명단에도 안 들어가고 아무것도 안 보냄). 관전자 수는 관중석 채널 명단으로(선수는 듣기만).
// - 원 안에서는 광장처럼 걸어 다니며 보고(3인칭 카메라), '🪑 관중석에 앉기'를 누르면 관중석 내 자리 1인칭.
// - 같은 원 안 관전자끼리는 걷는 모습이 보인다(광장 채널). 응원(박수 등)은 그 사람 머리 위 말풍선.
// - 기존 관전 화면(고정 카메라 시점들)은 이것으로 바뀌었다.
import * as THREE from 'three';
import { myEquip, myTitle } from '../account.js';
import { titleText } from '../achievements.js';
import { initAudio, playCrowd, playGate, playUI } from '../audio.js';
import { BUBBLE_IN, BUBBLE_OUT, PLAZA } from '../arena-plaza.js';
import { clearGrade } from '../plazaGrade.js';
import { armCut, hiddenOf, prepCut, setCut } from '../bubbleFx.js';
import { pnow, plap, pmark } from '../perfProbe.js';
import { Game } from '../game.js';
import { victoryCamOn } from '../victory.js';
import { dressMatchChar } from '../motion/bend.js';
import { applyLook, arenaOf } from '../items.js';
import { AI_LOOK, AI_NAME, KIM_ID } from '../match.js';
import { joinRoom } from '../net.js';
import { DOOR_T, createArenaDoor } from './arenaDoor.js';
import { fireBand } from '../plazaView.js';
import { measureWalls } from '../arenaWalls.js';
import { CHAR_Z } from '../scene.js';
import { CHEERS, cheerHooks, cheerState, crowdJoin, crowdLeave, pickCheerTeam, sendCheer } from './cheer.js';
import { introHooks } from './intro.js';
import { myId } from './room.js';
import { $, QUIET_M, esc, myNemesis, myNick, world } from './state.js';
import { VT_AT, isVt, tName } from '../tableIds.js';

const JOIN_WAIT = 6000; // 이 안에 경기 소식(방장)이 안 오면 그만
const failed = new Map(); // 경기 코드 → 붙기 실패한 시각 (채널에 들락날락하지 않게)
export const bub = {
  phase: 'off', // off · join(채널 붙는 중, 아직 광장) · in(문이 닫히고 열리는 중) · inside · out(쉼터만: 마을로 가는 문이 닫히는 중)
  t: -1, r: null, code: '', link: null, game: null, members: [], hostM: null, sawHost: false,
  offs: [], live: false, seated: false, score: [0, 0], over: null, joinAt: 0, gone: 0,
};
// 🚪 경기장 문 (cutscene.md 4-6장): 경기 시작·끝, 김제빵, 관전, 마을 쉼터. 아래 '경기장 문' 칸. hold = 화면 그리기를 멈춤(문이 닫히는 동안 마지막 장면 그대로)
let mw = { on: false, enter: true, hold: false, q: 0, look: null };
const mwOut = () => mw.on && !mw.enter;
export const bubbleArena = () => bub.phase === 'in' || bub.phase === 'inside' || bub.phase === 'out'; // 경기장을 그리는 중 (관전)
export const bubbleLook = () => (mwOut() ? mw.look : bubbleArena() || bub.phase === 'join' ? bub.hostM?.look || null : null);
export const bubbleSeated = () => bub.phase === 'inside' && bub.seated;
export const doorMoving = () => mw.on; // 🚪 문이 닫히기 시작해서 다 열릴 때까지
let view = null;
// plaza.js가 연결: walk(광장 좌표) = 거기로 걷기 (원 안에 들어왔는데 벽 밖이면 방 안으로)
export const bubbleHooks = { walk: null };
const cutMe = new THREE.Vector3();
const myIdRef = () => myId;
// ───── 걸을 수 있는 범위 (경기장 좌표 네모, src/arenaWalls.js) ─────
// 광장 좌표 ↔ 경기장 좌표 (그 탁구대가 원점, plaza.js setFrame과 같은 90° 돌림)
// 🏓 마을 쉼터(번호 100+, village.md 31장)는 광장에 없는 탁구대 → 광장 탁구대 하나의 자리를 빌림 (사람은 plaza.js가 층으로 나눔: 서로 안 보임)
const at = (t) => (isVt(t) ? VT_AT : t);
const toA = (t, p) => { const T = PLAZA.tables[at(t)]; return [p[1] - T.z, -(p[0] - T.x)]; };
const toP = (t, a) => { const T = PLAZA.tables[at(t)]; return [T.x - a[1], T.z + a[0]]; };
let wallsOf = null, wallsRoot = null;
function walls() {
  if (!world.arena) return null;
  if (wallsRoot !== world.arena.root) { wallsRoot = world.arena.root; wallsOf = world.arena.walls || measureWalls(world.arena.root); }
  return wallsOf;
}
const PLAY = { x: 1.7, z: CHAR_Z + 0.9 }; // 선수가 치는 자리 (관전자는 못 들어감)
const inRect = (a, w, pad = 0) => a[0] > w.x0 + pad && a[0] < w.x1 - pad && a[1] > w.z0 + pad && a[1] < w.z1 - pad;
// 걷기 길을 벽에서 자르기: from·to = 광장 좌표. 벽 밖으로 가려 하면 벽 앞까지 + exit(거품을 나감)
export function bubbleClip(from, to) {
  const w = (bub.phase === 'in' || bub.phase === 'inside') && walls(); // 나가는 중엔 자르지 않음
  if (!w) return { to, exit: false };
  const f = toA(bub.t, from);
  let a = toA(bub.t, to);
  // 선수 자리 안이면 그 바깥 가장자리로
  if (Math.abs(a[0]) < PLAY.x && Math.abs(a[1]) < PLAY.z) a = Math.abs(a[0]) / PLAY.x > Math.abs(a[1]) / PLAY.z ? [Math.sign(a[0] || 1) * PLAY.x, a[1]] : [a[0], Math.sign(a[1] || 1) * PLAY.z];
  if (inRect(a, w)) return { to: toP(bub.t, a), exit: false };
  // 벽에 처음 닿는 곳 (from은 안쪽)
  let k = 1;
  for (const [i, lo, hi] of [[0, w.x0, w.x1], [1, w.z0, w.z1]]) {
    const d = a[i] - f[i];
    if (d > 1e-6 && a[i] > hi) k = Math.min(k, (hi - f[i]) / d);
    if (d < -1e-6 && a[i] < lo) k = Math.min(k, (lo - f[i]) / d);
  }
  k = Math.max(0, k - 0.02);
  return { to: toP(bub.t, [f[0] + (a[0] - f[0]) * k, f[1] + (a[1] - f[1]) * k]), exit: true };
}
// 카메라: 경기장 안에서는 벽 바로 안쪽까지만 (높이는 거의 그대로 — 가리는 물건은 투명 구멍으로)
function camClamp(me, cam) {
  const w = walls();
  if (!w) return 1;
  const m = toA(bub.t, me), c = toA(bub.t, cam);
  if (inRect(c, w, -0.4)) return 1;
  let k = 1;
  for (const [i, lo, hi] of [[0, w.x0 - 0.4, w.x1 + 0.4], [1, w.z0 - 0.4, w.z1 + 0.4]]) {
    const d = c[i] - m[i];
    if (d > 1e-6 && c[i] > hi) k = Math.min(k, (hi - m[i]) / d);
    if (d < -1e-6 && c[i] < lo) k = Math.min(k, (lo - m[i]) / d);
  }
  return Math.max(0.3, k);
}
// 벽에 닿아 나감: 다시 8m 밖으로 나갈 때까지 이 경기 거품에 안 들어감
export function bubbleLeave() {
  if (bub.phase === 'off') return;
  bub.block = bub.code;
  beginOut();
}

// 관전 범위 테두리 (11/28 사용자 요청): 원 안에서도 어디까지 걸어 다니며 볼 수 있는지 — 광장에서 본 둘레 고리와 같은 무늬.
// 범위 = 벽 네모(walls) ∩ 나가기 원 8m (그 밖을 누르면 광장으로 나감). 세상 원점 = 그 탁구대
const edge = fireBand(0.96, 1.04, 24);
edge.rotation.x = 0; edge.visible = false; edge.material.opacity = 0;
world.scene.add(edge);
bub.edge = edge; // 점검용
let edgeOf = null;
function edgeShape(w) {
  if (edgeOf === w) return;
  edgeOf = w;
  const N = 256, pos = [], uv = [], idx = [];
  let s = 0, prev = null;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let r = BUBBLE_OUT;
    if (w) {
      if (dx > 1e-6) r = Math.min(r, w.x1 / dx); else if (dx < -1e-6) r = Math.min(r, w.x0 / dx);
      if (dz > 1e-6) r = Math.min(r, w.z1 / dz); else if (dz < -1e-6) r = Math.min(r, w.z0 / dz);
    }
    const p = [dx * r, dz * r];
    if (prev) s += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    prev = p;
    const u = (s / (Math.PI * 2 * BUBBLE_IN)) * 4; // 들어갈 때 고리와 같은 무늬 간격
    pos.push(dx * (r - 0.45), 0, dz * (r - 0.45), dx * (r + 0.05), 0, dz * (r + 0.05));
    uv.push(u, 0, u, 1);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  edge.geometry.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  edge.geometry = g;
}
let edgeT = 0;
function edgeFrame(now, on) {
  const dt = Math.min(0.1, Math.max(0, now - edgeT)); edgeT = now;
  const k = on ? Math.min(1, edge.material.opacity + dt / 0.6) : 0; // 0.6초 동안 나타남
  edge.material.opacity = k;
  edge.visible = k > 0;
  if (!edge.visible) return;
  edgeShape(walls());
  edge.material.map.offset.x = now * 0.06; // 천천히 돎
}

// 관전 경기 화면 글자는 광장 막대로 (경기 화면 #hud는 안 씀)
const quietHud = {
  score(s) { bub.score = [...s]; renderBar(); }, stats() {}, hint() {}, turn() {}, judge() {}, toast() {},
  watchOver(winner, score) { bub.over = { winner, score: [...score] }; bub.score = [...score]; renderBar(); playUI('win'); },
  gameOver() {},
};

// ───── 들어가기 · 나가기 ─────
function start(t, r) {
  stop();
  initAudio();
  door.prepare();
  Object.assign(bub, { phase: 'join', t, r, code: r.code, leave: false, members: [], hostM: null, sawHost: false, offs: [], live: false, seated: false, score: r.score || [0, 0], over: null, joinAt: performance.now(), gone: 0, vicCam: false });
  const me = { id: myId, nick: myNick(), at: Date.now() };
  const code = r.code;
  bub.link = joinRoom(code, me, {
    onMsg: (m) => { if (bub.code === code) onMsg(m); },
    onMembers: (list) => { if (bub.code === code) onMembers(list); },
    onStatus: () => {},
  }, { listen: true });
  // 관전자 수: 관중석 채널 명단에 들어간다 (선수는 듣기만 → '👀 관중 N명')
  crowdJoin(code, { ...me, team: null, look: myEquip(), title: myTitle(), titleX: myNemesis() });
}
// 경기장으로 (방장 꾸미기를 알고 배경이 준비되면)
function beginIn() {
  bub.phase = 'in';
  pmark('경기장 거품 들어감');
  if (!isVt(bub.t)) runDoor({ enter: true, t: DOOR_T.watch }); // 🏓 마을 쉼터: 문은 마을 화면 쪽이 (shelterPlay.js) → 여기선 바로 경기장
  const n = names();
  bub.game = new Game(world, { mySide: 0, mode: bub.r.mode, hud: quietHud, spectator: true, names: n.names, playerNames: n.per, playerTitles: n.tl, looks: [[{}, {}], [{}, {}]], code: bub.code, humans: bub.r.pl.filter((p) => p.id !== KIM_ID).map((p) => p.id), send: { toss() {}, swing() {} } });
  bub.game.view = 'free';
  setLooks();
  world.crowd.setFirstPerson(true); // 관중석의 내 캐릭터는 숨김 (걸어 다니는 내가 나)
  view.setFrame(at(bub.t), !isVt(bub.t));
  view.setCamClamp(camClamp);
  // 원(6m) 안이지만 방(실내 배경) 밖이면 방 안으로 몇 걸음
  const w = walls(), me = bub.mePos && toA(bub.t, bub.mePos);
  if (w && me && !inRect(me, w, 0.2)) bubbleHooks.walk?.(toP(bub.t, [Math.max(w.x0 + 0.6, Math.min(w.x1 - 0.6, me[0])), Math.max(w.z0 + 0.6, Math.min(w.z1 - 0.6, me[1]))]));
  cutPrep();
  renderBar();
}
function beginOut() {
  if (bub.phase === 'out') return;
  if (bub.phase === 'join') { stop(); return; }
  if (mw.on && mw.enter && !isVt(bub.t)) { bub.leave = true; return; } // 들어가는 문이 다 열린 뒤에 나감
  bub.seated = false;
  view.setCamOff(false);
  if (isVt(bub.t)) { bub.phase = 'out'; renderBar(); return; } // 🏓 경기장은 그대로 두고, 문이 닫히면 shelterPlay.js가 stop()
  const look = bub.hostM?.look || null;
  stop();
  runDoor({ enter: false, look, t: DOOR_T.watch });
}
export function stop() {
  if (bub.phase === 'off') return;
  if (mw.on && mw.enter) dropDoor();
  bub.link?.leave();
  bub.link = null;
  crowdLeave();
  if (bub.game) { bub.game.destroy(); bub.game = null; }
  world.crowd.setFirstPerson(false);
  world.crowd.setShown(false);
  world.setBall([0, -9, 0], false);
  world.ring.visible = false; world.aim.visible = false;
  bub.phase = 'off';
  bub.code = '';
  bub.seated = false;
  view?.setCamOff(false);
  view?.setCamClamp(null);
  view?.setFrame(null, !isVt(bub.t));
  view?.setFilter(null);
  view?.setPlazaBits(true);
  if (aw) { setCut(aw, false); armCut(aw, false); } // 구멍 셰이더를 끔: 켜 두면 이 배경에서 경기하는 내내 그래픽 카드가 가려진 곳까지 칠함
  world.renderer.shadowMap.needsUpdate = true;
  edgeFrame(0, false);
  renderBar();
}

// ───── 경기 소식 (관전과 같은 방식: 듣기만) ─────
function onMembers(list) {
  bub.members = list;
  const host = list.find((m) => m.host);
  if (host) { bub.sawHost = true; bub.hostM = host; }
  if (bub.game) {
    const n = names();
    bub.game.names = n.names; bub.game.playerNames = n.per; bub.game.playerTitles = n.tl;
    setLooks();
  }
  renderBar();
}
// 선수 꾸미기 입히기 + 경기에도 알려 줌 (승리 포즈 = 감정표현 4칸, src/victory.js)
function setLooks() {
  for (const p of bub.r.pl) { const lk = lookOf(p.id), c = world.team[p.side][p.slot]; applyLook(c, lk); dressMatchChar(c); bub.game.looks[p.side][p.slot] = lk; }
}
const lookOf = (id) => (id === KIM_ID ? AI_LOOK : bub.members.find((m) => m.id === id)?.look || {});
function names() {
  const nick = (id) => (id === KIM_ID ? AI_NAME : bub.members.find((m) => m.id === id)?.nick || '선수');
  const pl = bub.r.pl;
  const per = [[], []], tl = [[], []];
  for (const p of pl) { per[p.side][p.slot] = nick(p.id); const m = bub.members.find((x) => x.id === p.id); tl[p.side][p.slot] = m ? titleText(m.title, m.titleX) : ''; }
  return { names: [0, 1].map((s) => pl.filter((p) => p.side === s).sort((a, b) => a.slot - b.slot).map((p) => nick(p.id)).join('·')), per, tl };
}
function clock(hostT) {
  bub.offs.push(hostT - performance.now() / 1000);
  if (bub.offs.length > 30) bub.offs.shift();
  if (bub.game) bub.game.offset = Math.max(...bub.offs);
}
function onMsg(m) {
  if (!m) return;
  if (m.k === 'pong' && typeof m.th === 'number') { clock(m.th); return; }
  if (m.k === 'vpose') { // 🙋 이긴 사람이 고른 승리 포즈 (victory.js)
    const p = bub.r?.pl?.find((x) => x.id === m.from);
    if (p && bub.game && typeof m.id === 'string') bub.game.onPose(p.side, p.slot || 0, m.id);
    return;
  }
  if (m.k === 'fskip') { bub.game?.fin?.skip(m.from, m.p); return; } // 🎬 경기 끝 연출 건너뛰기
  if (m.k !== 'ev' || !m.ev || typeof m.ev !== 'object') return;
  const ev = m.ev;
  // 시계: 방장이 소식마다 실어 보내는 '보낸 시각' th (선수끼리 시계 맞추기는 직접 길로만 가서 여기선 거의 안 들림, room.js pingHost)
  if (typeof m.th === 'number') clock(m.th);
  else if (typeof ev.t === 'number' && (ev.type === 'shot' || ev.type === 'toss')) clock(ev.t);
  if (Array.isArray(ev.score) && ev.score.length === 2) { bub.score = ev.score.map((v) => v | 0); renderBar(); }
  if (!bub.game) return;
  if (!bub.live) {
    if (ev.type !== 'serveReady') return; // 다음 서브부터 그린다
    bub.live = true;
    bub.game.score = [...bub.score];
  }
  bub.game.onEvent(ev);
}

// ───── 벽 투명 구멍 (관전하는 동안만 켬) ─────
let aw = null, awRoot = null;
function cutPrep() {
  if (awRoot !== world.arena.root) { awRoot = world.arena.root; aw = prepCut(awRoot); }
  armCut(aw, true);
}
// 경기 시작 전 미리 준비: 문이 열릴 때 처음 그리는 경기장 때문에 오래 기다리지 않게, 대기실·김제빵 탁구대로 갈 때 배경 그림·셰이더를 뒤에서 만들어 둠
// (부를 때마다 한 단계, 배경마다 한 번. 덜 끝났으면 문이 닫힌 동안 마저). 상태는 경기 중과 같게 = 광장 숨김 (빛 개수가 같아야 같은 셰이더)
let warmedRoot = null, arenaWarm = null, restWarm = null;
export function warmWave() {
  if (!world.plaza || !world.arena || warmedRoot === world.arena.root || !world.plazaOn || mw.on || bub.phase !== 'off') return;
  const t = pnow(), root = world.arena.root;
  if (arenaWarm !== root) { // ① 지금 보이는 물건
    door.prepare();
    if (world.warmArena()) { arenaWarm = root; pmark('경기 준비① 배경 셰이더 주문'); }
    plap('경기 배경 미리 준비 ① 배경 그림 올리기', t);
    return;
  }
  if (restWarm !== root) { // ② 숨어 있는 물건까지 (경기 중 처음 보일 때 멈추지 않게) 12개씩 차례로
    if (restWarm === 'wait') return;
    const all = [...hiddenOf(root).children];
    restWarm = 'wait';
    pmark(`경기 준비② 숨은 물건 셰이더 ${all.length}개 주문`);
    const next = () => {
      if (!all.length || !world.plaza || world.arena?.root !== root) { restWarm = root; pmark('경기 준비② 끝'); return; }
      const part = new THREE.Scene();
      for (const o of all.splice(0, 12)) part.add(o);
      const shown = [world.plaza.root.visible, root.visible];
      world.plaza.root.visible = false; root.visible = true; // compileAsync는 여기서 바로 빛을 셈
      const p = world.renderer.compileAsync(part, world.camera, world.scene);
      world.plaza.root.visible = shown[0]; root.visible = shown[1];
      p.catch(() => {}).then(() => requestAnimationFrame(next));
    };
    next();
    plap('경기 배경 미리 준비 ② 숨은 물건 셰이더', t);
    return;
  }
  warmedRoot = root;
}
// 🎒 경기 준비물 가방(matchPrep.js): 지금 배경으로 경기 시작 준비가 다 끝났나
export const waveReady = () => !!world.arena && warmedRoot === world.arena.root;
// 관전하는 동안: 광장 하늘(plazaSky)이 매 프레임 넣는 하늘·빛 대신 경기장 것 (광장 일은 그대로 돌아서 그 뒤에 덮어씀)
const hemi = world.scene.children.find((o) => o.isHemisphereLight), sun = world.scene.children.find((o) => o.isDirectionalLight);
function arenaEnv() {
  const a = world.arena, s = world.scene;
  if (!a) return;
  s.background = new THREE.Color(a.sky);
  s.fog = new THREE.Fog(s.background, a.fog[0], a.fog[1]);
  hemi.color.set(a.light.hemi[0]); hemi.groundColor.set(a.light.hemi[1]); hemi.intensity = a.light.hemi[2];
  sun.color.set(a.light.sun[0]); sun.intensity = a.light.sun[1];
  clearGrade(); // 경기장 색감은 scene.js render가 그리기 바로 앞에 넣음
  if (world.camera.far < 300) { world.camera.far = 300; world.camera.updateProjectionMatrix(); }
}

// ───── 🚪 경기장 문 (cutscene.md 4-6장): 경기 시작·관전 들어가기 = 광장 → 경기장, 끝·나가기 = 경기장 → 광장, 마을 쉼터 = 마을 ↔ 경기장 ─────
// 문이 닫히는 동안은 3D를 안 그려서 마지막 장면이 그대로 남고, 그 뒤에서 광장·경기장이 평소 길(scene.js setPlaza)로 통째로 바뀐다.
// 다 가린 뒤 새 장면을 몇 장 그려 보고(처음 그릴 때의 멈칫은 문 뒤에) 연다. 두 세상을 같이 그리는 순간이 없음. 네트워크 0
const door = createArenaDoor();
const DOOR_WAIT = 2.5; // 초. 새 장면이 매끄러워지기를 기다리는 한도 (닫히고 나서)
const ZOOM = 0.84; // 열릴 때 넓게 보다가 당겨짐 = 문을 지나 들어가는 느낌
const tableOf = (t) => (t === 'kim' ? PLAZA.kim : t == null ? null : PLAZA.tables[t]); // 'kim' = 김제빵 탁구대
let drawn = 0, calm = 0, drawAt = 0; // 문 뒤에서 그린 장수 · 그중 이어서 매끄러웠던 장수
// swap = 다 가렸을 때 할 일 · done = 문이 다 열린 뒤(중간에 치워도 둘 다 꼭 한 번씩 부름) · other = 다가갈 다른 화면 · still = 새 장면이 이 3D가 아님(마을): 문 내내 안 그림
function runDoor({ enter, look = null, crowd = false, t: T = enter ? DOOR_T.match : DOOR_T.back, swap = null, done = null, other = null, still = false }) {
  dropDoor();
  const me = mw = { on: true, enter, hold: true, q: 0, look, openAt: 0, swap, done }, canvas = other || world.renderer.domElement;
  pmark(enter ? '경기장 문 닫힘 (들어감)' : '경기장 문 닫힘 (나옴)');
  document.body.classList.add('door-hold'); // 닫히는 동안 새 화면의 글자·단추가 먼저 뜨지 않게
  if (enter) document.body.classList.add('mwave');
  me.push = canvas.animate?.([{ transform: 'none' }, { transform: 'scale(1.07)' }], { duration: T.close * 1000, easing: 'ease-in', fill: 'forwards' }); // 멈춘 장면으로 살짝 다가감
  door.run({
    t: T,
    swap: async () => {
      if (mw !== me) return;
      me.push?.cancel(); me.hold = still; me.q = 0.5; document.body.classList.remove('door-hold'); drawn = calm = 0; drawAt = 0;
      doSwap(me);
      const until = performance.now() + DOOR_WAIT * 1000, frame = () => new Promise((r) => requestAnimationFrame(r));
      if (still) for (let n = 0, last = performance.now(); mw === me && n < 3 && last < until;) { await frame(); const w = performance.now(); n = w - last < 100 ? n + 1 : 0; last = w; }
      else while (mw === me && performance.now() < until && !(drawn > 3 && calm > 1 && world.arena && !(enter && world.arenaBusy))) await new Promise((r) => setTimeout(r, 16));
    },
    on: (e) => {
      if (mw !== me) return;
      if (e === 'shut') playGate(false);
      if (e === 'open') { me.q = 0.7; me.openAt = performance.now(); me.len = T.open * 1000 + 250; playGate(true); if (crowd) playCrowd('roar', 0.6, null, 8, false); pmark('경기장 문 열림'); }
      if (e === 'end') endDoor();
    },
  }).catch(() => { if (mw === me) dropDoor(); });
}
const doSwap = (me) => { const f = me.swap; me.swap = null; f?.(); };
function endDoor() {
  const me = mw;
  me.push?.cancel();
  mw = { on: false, enter: true, hold: false, q: 0, look: null };
  document.body.classList.remove('mwave', 'door-hold');
  doSwap(me); me.done?.();
}
function dropDoor() { if (!mw.on) return; door.stop(); endDoor(); } // 바로 치움
export const shelterDoor = runDoor; // 🏓 마을 쉼터 (games/village/shelterPlay.js)
// main.js가 그리기 바로 앞에 부름. false = 이번엔 그리지 않음(문이 닫히는 중)
let zoomed = false;
export function doorDraw() {
  if (mw.on && mw.hold) return false;
  const k = mw.on ? (mw.openAt ? Math.min(1, (performance.now() - mw.openAt) / mw.len) : 0) : 1, cam = world.camera;
  if (k < 1 || zoomed) { zoomed = k < 1; cam.zoom = 1 - (1 - ZOOM) * (1 - k) ** 2; cam.updateProjectionMatrix(); }
  if (mw.on && !mw.openAt) { const n = performance.now(); calm = drawAt && n - drawAt < 100 ? calm + 1 : 0; drawAt = n; drawn++; }
  return true;
}
// 김제빵 혼자 하기 (19장 ⓓ): VS 소개가 없어 문을 지나면 바로 경기 카메라
export function aiWaveStart() { introHooks.waveStart('kim'); }
// 경기 시작: VS 소개가 시작될 때 (intro.js). t = 탁구대 번호
introHooks.waveStart = (t) => {
  if (!view || !world.plaza || !world.plazaOn || !tableOf(t) || bub.phase !== 'off') return false;
  runDoor({ enter: true, crowd: t !== 'kim' });
  return true;
};
introHooks.waveStop = () => { if (mw.on && mw.enter) dropDoor(); };
// 경기 끝: 광장으로 돌아올 때 (plaza.js roomHooks.onEnd). look = 그 경기 방장 꾸미기 (문이 다 열릴 때까지 그 경기장을 그대로 둠 — 내 배경으로 다시 짓기는 그 뒤)
export function matchWaveOut(t, look, cut = null) { // cut = 광장이 보이자마자 콘텐츠가 맡을 카메라 (🍞 김제빵 챌린지 끝)
  if (!view || !world.plaza || !tableOf(t) || bub.phase !== 'off') { dropDoor(); return; }
  if (!cut) view.setFocus(null, true); // 시작할 때 김제빵을 보던 카메라가 남아 있으면 내 뒤로
  runDoor({ enter: false, look });
}

// ───── 매 프레임 (광장이 보일 때, src/ui/plaza.js plazaFrame) ─────
// me = 내 자리(광장 좌표), busy[t] = 경기 중 정보, ok = 거품에 들어갈 수 있는 상태(광장 채널·탁구대에 안 섬 등)
export function bubbleFrame(v, now, dt, me, busy, ok) {
  view = v;
  if (mwOut()) return; // 🚪 광장으로 돌아오는 문이 열리는 중
  const dist = (t) => Math.hypot(me[0] - PLAZA.tables[at(t)].x, me[1] - PLAZA.tables[at(t)].z);
  // 들어가기
  bub.mePos = me;
  if (bub.phase === 'off') {
    // 벽에 닿아 나온 경기는 8m 밖으로 한 번 나간 뒤에야 다시 들어감
    if (bub.block && !busy.some((r, t) => r?.code === bub.block && dist(t) < BUBBLE_OUT)) bub.block = '';
    if (!ok) return;
    busy.forEach((r, t) => { if (bub.phase === 'off' && r && r.code !== bub.block && dist(t) < BUBBLE_IN && !(performance.now() - (failed.get(r.code) || -1e9) < 10000)) start(t, r); });
    return;
  }
  const r = busy[bub.t];
  const inside = dist(bub.t) < BUBBLE_OUT;
  // 나가기: 원 밖 / 그 경기가 끝나 선수들이 돌아감(경기 정보가 1.5초 넘게 없음) / 다른 경기로 바뀜
  if (!r || r.code !== bub.code) bub.gone ||= performance.now(); else bub.gone = 0;
  const ended = bub.gone && performance.now() - bub.gone > 1500;
  if (!ok || !inside || ended || (bub.leave && !mw.on)) beginOut();
  if (bub.phase === 'off') return; // 붙는 중(join)에 취소돼 이미 다 정리됨 — 아래로 가면 숨긴 경기장이 다시 켜져 광장에 겹쳐 남음
  if (bub.phase === 'join') {
    if (performance.now() - bub.joinAt > JOIN_WAIT) { failed.set(bub.code, performance.now()); stop(); return; } // 방장 소식이 없음 → 이 경기는 10초 동안 다시 안 붙음
    // 방장 꾸미기를 알고(배경), 그 배경이 다 지어지면 들어감
    // (배경을 못 짓는 경우를 대비해 3.5초 지나면 지금 배경으로라도)
    if (bub.hostM && world.arena && (world.arenaId === (arenaOf(bub.hostM.look) || 'gym') || performance.now() - bub.joinAt > 3500)) beginIn();
    return;
  }
  arenaEnv();
  view.setPlazaBits(false);
  // 원 안에서는 원 안 사람만 보인다 (광장에 있는 사람이 경기장 위에 떠 보이지 않게)
  const T = PLAZA.tables[at(bub.t)];
  view.setFilter((f, p) => Math.hypot(p[0] - T.x, p[1] - T.z) < BUBBLE_OUT + 0.5);
  if (bub.phase === 'in' && !mw.on) { bub.phase = 'inside'; renderBar(); }
  edgeFrame(now, bub.phase === 'inside' && !bub.seated);
  // 벽 투명 구멍: 카메라와 내 캐릭터 사이를 가리는 경기장 벽·물건은 그 자리만 뚫어서 (관중석에 앉았을 땐 끔)
  if (aw) {
    const mf = view.figs.get(myIdRef()), on = !bub.seated && !!mf && (bub.phase === 'inside' || bub.phase === 'in');
    if (on) cutMe.set(mf.c.group.position.x, 1.0, mf.c.group.position.z).applyMatrix4(view.root.matrixWorld);
    setCut(aw, on, world.camera.position, cutMe);
  }
  // 경기 그리기 (공·선수·관중석 시점)
  if (bub.game) {
    // 🏆 승리 포즈 동안은 경기 쪽이 카메라를 잡음 (모든 사람이 같은 구도, src/victory.js) — 끝나면 원래대로
    const fin = !!bub.game.fin?.frame(); // 🎬 명장면 (ui/finale.js)
    const vc = fin || victoryCamOn(bub.game.vic, now + bub.game.offset);
    if (vc !== !!bub.vicCam) { bub.vicCam = vc; view.setCamOff(vc || bub.seated); }
    if (!fin) bub.game.update(now + bub.game.offset);
    for (const side of world.team) for (const c of side) if (c.group.visible) c.tickOutfit(now, dt);
  }
}

// ───── 아래 막대: 점수 · 관전자 수 · 관중석에 앉기 · 응원 ─────
function renderBar() {
  const el = $('pz-bub');
  if (!el) return;
  const on = bub.phase === 'inside' || bub.phase === 'in';
  el.classList.toggle('hidden', !on);
  document.body.classList.toggle('pz-bubble', bubbleArena());
  if (!on) return;
  const n = bub.game ? bub.game.names : names().names;
  const cs = cheerState();
  if (QUIET_M) { // 📱 위 = 두 사람과 점수(이름을 누르면 응원), 아래 = 앉아서 보기·응원 (styles/quietMobileMatch.css)
    const nm = (t) => `<button type="button" class="wb-n t${t}${cs.team === t ? ' on' : ''}" data-team="${t}" aria-pressed="${cs.team === t}"><b>${esc(n[t] || (t ? 'B팀' : 'A팀'))}</b><small>${cs.team === t ? '응원 중' : '응원하기'}</small></button>`;
    el.innerHTML = `<div class="wb-top">${nm(0)}<div class="wb-sc">${bub.score[0]}<i>:</i>${bub.score[1]}</div>${nm(1)}<p class="wb-info">${tName(bub.t).replace(/^[^\p{L}\p{N}]+/u, '')}, 관중 ${cs.n}명</p>${bub.over ? `<p class="wb-over">${esc(n[bub.over.winner] || '')} 승리!</p>` : ''}</div>`
      + `<div class="wb-row${isVt(bub.t) ? ' vt' : ''}"><button type="button" class="wb-t" data-bub="seat">${bub.seated ? '일어나기' : '앉아서 보기'}</button>${isVt(bub.t) ? '<button type="button" class="wb-t" data-bub="exit">마을로</button><button type="button" class="wb-t" data-bub="say">채팅</button>' : ''}`
      + Object.entries(CHEERS).map(([k, c]) => `<button type="button" data-cheer="${k}" data-emoji aria-label="${c.text.replace(/[^가-힣]/g, '') || '박수'}"${cs.cool ? ' disabled' : ''}>${c.text.slice(0, 2)}</button>`).join('') + '</div>';
    return;
  }
  const result = bub.over ? `<b class="pzb-over">🏆 ${esc(n[bub.over.winner] || '')} 승리!</b>` : '';
  el.innerHTML = `<div class="pzb-top"><span class="pzb-t">${tName(bub.t)}</span><span class="pzb-sc"><em class="t0">${esc(n[0] || 'A팀')}</em> <b>${bub.score[0]} : ${bub.score[1]}</b> <em class="t1">${esc(n[1] || 'B팀')}</em></span><span class="pzb-eye">👀 ${cs.n}명</span>${result}</div>`
    + `<div class="pzb-row"><button type="button" class="small pzb-seat" data-bub="seat">${bub.seated ? '🚶 일어나기' : '🪑 관중석에 앉기'}</button>${isVt(bub.t) ? '<button type="button" class="small" data-bub="exit">🏘️ 마을로</button>' : ''}`
    + [0, 1].map((t) => `<button type="button" class="small${cs.team === t ? ' on' : ''}" data-team="${t}" data-emoji>${t ? '💙' : '🧡'}</button>`).join('')
    + Object.entries(CHEERS).map(([k, c]) => `<button type="button" class="small" data-cheer="${k}" data-emoji${cs.cool ? ' disabled' : ''}>${c.text.slice(0, 2)}</button>`).join('') + '</div>';
}
cheerHooks.game = () => bub.game;
cheerHooks.onList = renderBar;
cheerHooks.onCheer = (id, text) => view?.say(id, text);
$('pz-bub').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.bub === 'seat') { playUI('click'); setSeated(!bub.seated); return; }
  if (b.dataset.bub === 'exit') { playUI('click'); bubbleLeave(); return; }
  if (b.dataset.bub === 'say') { $('btn-say').click(); return; } // 📱 쉼터 관전엔 아래 줄이 없어서 여기에 채팅
  if (b.dataset.team) { playUI('click'); pickCheerTeam(+b.dataset.team); return; }
  if (b.dataset.cheer) sendCheer(b.dataset.cheer);
});
// 관중석에 앉기: 관중석 내 자리 1인칭 (경기 쪽 시점). 바닥을 누르면 일어나서 걷는다
export function setSeated(on) {
  if (bub.phase !== 'inside' || !bub.game) return;
  bub.seated = !!on;
  bub.game.view = on ? 'me' : 'free';
  view.setCamOff(on);
  world.crowd.setShown(on);
  if (!on) world.crowd.setFirstPerson(true);
  renderBar();
}
export const matchWaveDebug = () => mw; // 점검용·김제빵 챌린지 끝(cutPlaza.js): 경기장 문 상태 (q = 0 닫히는 중 · 0.5 닫힘 · 0.7 열리는 중)

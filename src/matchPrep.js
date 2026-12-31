// 🎒 경기 준비물 가방 (docs/dev/optimization.md 13번, 12/16 기획 — 1~3단계)
// ⚡ 빠른 매치가 잡힌 순간(0초)·일반 탁구대 자리가 다 찬 순간·김제빵을 누른 순간부터 경기 시작 전까지, 그 경기에 나올 것(방장 배경·탁구대·공, 선수 2~4명 꾸미기)을 미리 준비해
// 경기 중 '처음 나오는 것'을 그 자리에서 만드느라 멈칫하는 일을 없앤다. 겉모습·판정은 그대로
//  · 0~6초(카운트다운): 가벼운 것만 — 배경 코드 받기, 전설 연출 그림 받기. 낚시 리듬·09시 운전이 멈추면 안 됨(같은 계산 줄)
//  · GO 뒤 화면이 까만 동안(randomMatch.js done): 무거운 것 — 방장 배경 짓기, 탁구대·공, 선수 꾸미기 입히기
//    (일반 탁구대 = 내가 자리에 도착해 멈춰 선 뒤 · 김제빵 = 누른 순간 — 둘 다 카운트다운이 없고 걷기만 멈춘 때)
//  · 그 뒤: 셰이더(그래픽 카드가 따로 만듦)·그림 올리기를 프레임마다 조금씩 + 경기 시작 물결 준비(plazaBubble.js warmWave)
//  · 경기가 시작돼도(VS 소개 동안) 남은 셰이더 준비는 계속. 경기가 끝나면 가방을 내려놓음
// 경기가 시작되면 game.js가 같은 꾸미기를 다시 입히는데, 같은 아이템이면 건너뜀(items.js applyLook)
import { bakedFree } from './charBake.js';
import { dressMatchChar } from './motion/bend.js';
import { applyLook, arenaOf, ballOf, smashFx, tableOf } from './items.js';
import { pmark } from './perfProbe.js';
import { FINISH } from './smashFinish.js';
import { plazaApi } from './ui/plazaAddons.js';
import { bub, warmWave, waveFxObjs, waveReady } from './ui/plazaBubble.js';
import { game, world } from './ui/state.js';

const OFF = /[?&]prep=0/.test(location.search); // ?prep=0 = 예전처럼 (비교용)
const KEEP_MS = 40000; // keep이 없으면(빠른 매치·김제빵) 이만큼 지나도 경기가 안 시작되면 가방을 내려놓음 (빠른 매치 15초 기다리기보다 넉넉히)
// bag: { key, players: [{id, side, slot, me}], looks: Map id → 장착, host: 방장 장착, mode, at, keep, heavy, waveDone, played }
let bag = null;
const inGameFn = () => !!game || !!plazaApi.inGame?.();
// 같은 경기인지: 선수(자리)와 방장이 같으면 같은 가방 (빠른 매치 순간이동 뒤 탁구대 자리가 다 찬 것으로 보여도 다시 안 쌈)
const keyOf = (players, hostId) => players.map((p) => `${p.id}:${p.side}${p.slot || 0}`).sort().join(',') + '/' + hostId;

// 가방이 아직 쓸모 있나: 경기가 시작됐다 끝났거나 · 자리를 떠났거나(keep) · 오래 안 시작되면 내려놓음
function alive() {
  const b = bag;
  if (!b) return false;
  if (inGameFn()) b.played = true;
  else if (b.played || (b.keep ? !b.keep() : performance.now() - b.at > KEEP_MS)) { stop(); return false; }
  return true;
}

// 지금 들고 있는 경기의 방장 장착 (main.js가 배경·탁구대·공을 고를 때 씀 — 방에 아직 방장 정보가 안 왔을 때도 같은 것)
export function prepLook() {
  if (!alive() || bag.played || bub.phase !== 'off') return null; // 경기 중엔 방(room.hostM)·game.js 것 · 관전 거품 안이면 그 경기 것
  return bag.heavy ? bag.host : null; // 무거운 짓기는 GO 어두운 화면부터 (그 전엔 광장 배경 그대로)
}
export const prepBusy = () => alive() && !(bag.played && !world.prepLeft); // 경기 중엔 남은 셰이더 준비가 끝날 때까지만 보여 줌
export const prepLeft = () => (bag ? (bag.heavy ? world.prepLeft + (bag.waveDone || bag.played ? 0 : 1) : 1) : 0);
export const prepSame = (players, hostId) => !!bag && alive() && bag.key === keyOf(players, hostId);

// ① 짝이 정해짐. players = [{id, side, slot, me}] · looks = id → 장착 · hostId = 방장(자리 시각이 가장 이른 사람)
// keep = 가방을 들고 있을 조건(일반 탁구대: 그 탁구대에 서 있는 동안). 같은 경기면 그대로(다시 안 쌈). 가방을 켰으면 true
export function prepStart({ players, looks, hostId, mode, keep = null }) {
  if (OFF) return false;
  if (prepSame(players, hostId)) return true;
  stop();
  bag = { key: keyOf(players, hostId), players, looks, host: looks.get(hostId) || {}, mode, keep, at: performance.now(), heavy: false, waveDone: false, played: false };
  pmark(`🎒 준비물 가방 시작 (${mode} ${players.length}명)`);
  // 가벼운 것: 배경 코드(arenas.js) 받기 · 전설 스매시 컷신 그림 받기 (그림 풀기는 브라우저가 따로)
  if ((arenaOf(bag.host) || 'gym') !== 'gym') world.loadArenas?.();
  for (const k of cutKinds(bag)) world.smashCut?.preload?.(k, true); // 그림 파일만 (그림 만들기는 GO 뒤)
  return true;
}

// 이 경기 선수들이 장착한 전설·신화 스매시 (컷신·마무리가 있는 것)
const cutKinds = (b) => [...new Set(b.players.map((p) => smashFx(b.looks.get(p.id))))].filter((k) => FINISH[k]);

// ② GO 뒤 화면이 까만 동안 (randomMatch.js done → 순간이동 직전): 무거운 짓기를 한 번에
export function prepHeavy() {
  const b = bag;
  if (!b || b.heavy || !alive() || bub.phase !== 'off') return; // 관전 거품 중엔 경기 캐릭터를 거품이 씀 (일반 탁구대는 나중에 다시 부름)
  b.heavy = true;
  const t0 = performance.now();
  world.setArena(arenaOf(b.host)); // 다른 배경이면 짓고 셰이더 준비가 끝나면 바꿔 끼움 (scene.js setArena)
  world.setBallSkin(ballOf(b.host));
  world.setTable(tableOf(b.host));
  for (const p of b.players) {
    const c = world.team[p.side]?.[p.slot || 0];
    if (!c) continue;
    const solid = !p.me && b.mode !== '2v2'; // game.js와 같게
    if (!solid && bakedFree(c)) applyLook(c, {});
    applyLook(c, b.looks.get(p.id));
    if (p.me) c.setOpacity(0.38, 0.9); // 경기 중 내 캐릭터는 반투명 (game.js와 같게 — 반투명 재질 셰이더도 미리)
    else c.setOpacity(1, 1); // 다른 선수는 진하게 (전에 반투명으로 쓰였을 수도 있음)
    dressMatchChar(c, solid); // 조각 합쳐 가볍게 (optimization.md 17번)
  }
  pmark(`🎒 무거운 준비 ${Math.round(performance.now() - t0)}ms (배경·탁구대·공·꾸미기)`);
  afterHeavy(b);
}

// ③ 셰이더·그림: 배경을 바꿔 끼운 뒤(셰이더 준비가 끝나야 바뀜) 선수·탁구대·공 → 경기 시작 물결 준비
function afterHeavy(b) {
  const want = arenaOf(b.host) || 'gym', t0 = performance.now();
  const tick = () => {
    if (bag !== b) return;
    const wait = (world.arenaId !== want || world.arenaPending) && performance.now() - t0 < 10000; // (주소 ?bg=로 배경을 고정했으면 안 바뀜 → 10초 뒤 그냥)
    if (wait && !world.arenaPending && want !== 'gym') world.setArena(want); // 배경 코드가 늦게 왔으면 지금 짓기
    if (wait) { requestAnimationFrame(tick); return; }
    // 선수·탁구대·공 (물결 때·경기 중) → 전설·신화가 있으면 선수·공 🎬 컷신 무대 상태 + 내 캐릭터 진한 것(VS 소개·내 컷신 동안 진하게)
    // 차례대로: 셰이더는 준비하는 그 순간의 재질 상태(반투명인지)로 만들어짐. 자주 쓰는 것(평소 반투명한 나)부터
    // 💥 스매시 연출 소품(2단계): 기본 스매시도 쓰는 것(모으기 장식·꼬리)이 같이 있어 늘 경기 중 상태로 · 전설·신화가 있으면 🎬 컷신 무대 상태도
    // (❗ 예고·💫 마무리는 경기 중 화면, 🎬 컷신은 전용 무대 — 친 사람·공·컷신 소품만 보이고 가로등 빛 0개)
    const kinds = cutKinds(b);
    world.prepTextures(kinds.map((k) => world.smashCut?.preload?.(k)));
    const chars = b.players.map((p) => world.team[p.side]?.[p.slot || 0]?.group);
    const meP = b.players.find((p) => p.me), me = meP && world.team[meP.side]?.[meP.slot || 0];
    const myCut0 = !!me; // 내 캐릭터 진한 것: 경기 소개(VS) 동안 · 내 컷신 동안 (intro.js·game.js cutOpaque)
    world.prepObjects([world.table, world.ball, ...waveFxObjs(), ...chars])
      .then(() => {
        if (bag !== b) return null;
        const myCut = myCut0 && !inGameFn(); // 경기 화면이 벌써 보이면 내 캐릭터를 진하게 바꾸지 않음 (깜빡 보임)
        if (myCut) me.setOpacity(1, 1);
        return Promise.all([kinds.length ? world.prepObjects([...chars, world.ball], ['stage']) : null, myCut ? world.prepObjects([me.group], ['wave', 'game']) : null])
          .finally(() => { if (myCut && !game?.cutOpaque) me.setOpacity(0.38, 0.9); }); // 되돌리기 (내 컷신 중이면 game.js가 되돌림)
      })
      .then(() => { if (bag === b) pmark('🎒 선수·탁구대·공 준비 끝'); });
    world.prepObjects(world.smashObjs, kinds.length ? ['game', 'stage'] : ['game'])
      .then(() => { if (bag === b) pmark(`🎒 스매시 연출 준비 끝 (${kinds.join('·') || '기본'})`); });
    waveLoop(b);
  };
  tick();
}
// 경기 시작 물결 준비 (plazaBubble.js warmWave — 부를 때마다 한 단계, 끝나면 아무것도 안 함). 가방이 없을 때(?prep=0)만 예전처럼 main.js(대기실)·plaza.js가 부름
function waveLoop(b) {
  const step = () => {
    if (bag !== b) return;
    warmWave();
    if (waveReady()) { b.waveDone = true; pmark('🎒 경기 시작 물결 준비 끝'); }
    else if (!inGameFn()) requestAnimationFrame(step); // 못 끝나고 경기가 시작되면 예전처럼 그때 준비
  };
  requestAnimationFrame(step);
}

// 매칭 깨짐·경기 시작·시간 넘김: 가방만 내려놓음 (준비한 것은 남아도 됨)
export function stop() {
  if (!bag) return;
  bag = null;
}

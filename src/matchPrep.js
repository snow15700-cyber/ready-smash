// 🎒 경기 준비물 가방 (docs/dev/optimization.md 13번, 12/16 기획 — 1단계)
// ⚡ 빠른 매치가 잡힌 순간(0초)부터 경기 시작 전까지, 그 경기에 나올 것(방장 배경·탁구대·공, 선수 2~4명 꾸미기)을 미리 준비해
// 경기 중 '처음 나오는 것'을 그 자리에서 만드느라 멈칫하는 일을 없앤다. 겉모습·판정은 그대로
//  · 0~6초(카운트다운): 가벼운 것만 — 배경 코드 받기, 전설 연출 그림 받기. 낚시 리듬·09시 운전이 멈추면 안 됨(같은 계산 줄)
//  · GO 뒤 화면이 까만 동안(randomMatch.js done): 무거운 것 — 방장 배경 짓기, 탁구대·공, 선수 꾸미기 입히기
//  · 그 뒤: 셰이더(그래픽 카드가 따로 만듦)·그림 올리기를 프레임마다 조금씩 + 경기 시작 물결 준비(plazaBubble.js warmWave)
// 경기가 시작되면 game.js가 같은 꾸미기를 다시 입히는데, 같은 아이템이면 건너뜀(items.js applyLook)
import { applyLook, arenaOf, ballOf, smashFx, tableOf } from './items.js';
import { pmark } from './perfProbe.js';
import { plazaApi } from './ui/plazaAddons.js';
import { warmWave, waveFxObjs, waveReady } from './ui/plazaBubble.js';
import { world } from './ui/state.js';

const OFF = /[?&]prep=0/.test(location.search); // ?prep=0 = 예전처럼 (비교용)
const KEEP_MS = 40000; // 이만큼 지나도 경기가 안 시작되면 가방을 내려놓음 (빠른 매치 15초 기다리기보다 넉넉히)
// bag: { players: [{id, side, slot, me}], looks: Map id → 장착, host: 방장 장착, mode, at, heavy, left }
let bag = null;
const inGameFn = () => !!plazaApi.inGame?.();

// 지금 들고 있는 경기의 방장 장착 (main.js가 배경·탁구대·공을 고를 때 씀 — 방에 아직 방장 정보가 안 왔을 때도 같은 것)
export function prepLook() {
  if (!bag) return null;
  if (performance.now() - bag.at > KEEP_MS || inGameFn()) { stop(); return null; }
  return bag.heavy ? bag.host : null; // 무거운 짓기는 GO 어두운 화면부터 (그 전엔 광장 배경 그대로)
}
export const prepBusy = () => !!bag;
export const prepLeft = () => (bag ? (bag.heavy ? world.prepLeft + (bag.waveDone ? 0 : 1) : 1) : 0);

// ① 0초: 짝이 정해짐. players = [{id, side, slot}] · looks = id → 장착 · hostId = 방장(자리 시각이 가장 이른 사람)
export function prepStart({ players, looks, hostId, mode }) {
  stop();
  if (OFF) return;
  bag = { players, looks, host: looks.get(hostId) || {}, mode, at: performance.now(), heavy: false, waveDone: false };
  pmark(`🎒 준비물 가방 시작 (${players.length}명)`);
  // 가벼운 것: 배경 코드(arenas.js) 받기 · 전설 스매시 컷신 그림 받기 (그림 풀기는 브라우저가 따로)
  if ((arenaOf(bag.host) || 'gym') !== 'gym') world.loadArenas?.();
  for (const p of players) world.smashCut?.preload?.(smashFx(looks.get(p.id)));
}

// ② GO 뒤 화면이 까만 동안 (randomMatch.js done → 순간이동 직전): 무거운 짓기를 한 번에
export function prepHeavy() {
  const b = bag;
  if (!b || b.heavy) return;
  b.heavy = true;
  const t0 = performance.now();
  world.setArena(arenaOf(b.host)); // 다른 배경이면 짓고 셰이더 준비가 끝나면 바꿔 끼움 (scene.js setArena)
  world.setBallSkin(ballOf(b.host));
  world.setTable(tableOf(b.host));
  for (const p of b.players) {
    const c = world.team[p.side]?.[p.slot || 0];
    if (!c) continue;
    applyLook(c, b.looks.get(p.id));
    if (p.me) c.setOpacity(0.38, 0.9); // 경기 중 내 캐릭터는 반투명 (game.js와 같게 — 반투명 재질 셰이더도 미리)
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
    const objs = [world.table, world.ball, ...waveFxObjs()];
    for (const p of b.players) objs.push(world.team[p.side]?.[p.slot || 0]?.group);
    world.prepObjects(objs).then(() => { if (bag === b) pmark('🎒 선수·탁구대·공 준비 끝'); });
    waveLoop(b);
  };
  tick();
}
// 경기 시작 물결 준비 (plazaBubble.js warmWave — 부를 때마다 한 단계, 끝나면 아무것도 안 함). 방에 들어가면 main.js도 부름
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

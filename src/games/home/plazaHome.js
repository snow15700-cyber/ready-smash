// 🏠 내 집 들어가기 (docs/dev/home.md 2단계) — 광장 왼쪽 아래 [🏠 내 집] 버튼 → 문 열림 → 집 장면(homeView.js) → [🚪 광장으로] → 섬 차고 앞.
//  · 집이 없으면 버튼이 [🏠 내 집 사기] → 섬 🏢 부동산으로 걸어가서 창을 엶 · 손님(로그인 안 함)은 버튼 없음(Q13)
//  · 집에 있는 동안 광장 3D는 쉼(main.js body.home-on) · 광장 채널은 그대로 → 내 상태 칸 'hm'(1 = 집에 있음, ⚠️ 바꾸지 않기)
//    다른 사람 화면: 광장에서 내 캐릭터가 안 보이고, 👥 사람 목록에 '🏠 집에 있음'(탁구 초대 버튼 없음, Q17). 놀러 가기는 5단계
//  · 경기·낚시·대어잡이·09시 중에는 못 들어감(하던 것 먼저)
import { account, loadHome, myEquip } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { myNick } from '../../ui/state.js';
import { playUI } from '../../audio.js';
import { addon, addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';
import { watchIcons } from '../../emojiIcons.js';
import { HOUSE_PLANS } from './plans.js';
import { SIZE_NAME } from './rules.js';
import { REALTY_FRONT } from './plazaRealty.js';

export const GARAGE_FRONT = toWorld(ISLAND_BUILDINGS.garage, 0, 3.4); // 섬 차고 셔터 앞 돌길 (나올 때 서는 곳)
const OPEN_MS = 900, CLOSE_MS = 380;
const $ = (id) => document.getElementById(id);

let cover = null, view = null, inHome = false, mode = 'own', modelId = '', moving = false, homeLoad = { busy: false, at: -1e9 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 지금 들어가면 안 되는 이유 (없으면 '')
function busyWhy() {
  if (plazaApi.busy?.()) return '🏓 경기를 마치고 들어갈 수 있어요';
  const bc = document.body.classList;
  if (bc.contains('cover-on')) return '🚗 출근길을 마치고 들어갈 수 있어요';
  if (addons().some((a) => a.id !== 'home' && a.takesOver?.())) return '🎣 하던 것을 마치고 들어갈 수 있어요';
  if (addon('bigfishCrew')?.state?.()) return '🐋 배에서 내린 뒤 들어갈 수 있어요';
  return '';
}

function build() {
  cover = document.createElement('div');
  cover.id = 'home-cover';
  cover.className = 'home-cover';
  cover.innerHTML = `<canvas class="hm-cv"></canvas>
    <div class="hm-top"><span class="hm-pill hm-name"></span><button type="button" class="hm-pill hm-pov" title="시점 전환 (휠 확대/축소로도 가능)">👁️ 3인칭</button></div>
    <p class="hm-help"></p>
    <button type="button" class="hm-exit">🚪 광장으로</button>
    <div class="hm-door"><div class="hm-frame"><i class="hm-panel"><b></b></i></div></div>`;
  document.body.appendChild(cover);
  watchIcons(cover);
  cover.querySelector('.hm-exit').addEventListener('click', () => { playUI('click'); leave(); });
  cover.querySelector('.hm-pov').addEventListener('click', () => { playUI('click'); view?.setFP(!view.isFP()); });
  const touch = matchMedia('(pointer: coarse)').matches;
  cover.querySelector('.hm-help').textContent = touch ? '끌어서 돌리기 · 두 손가락으로 가까이/멀리 · 누른 곳으로 걷기' : '끌어서 돌리기 · 휠 가까이/멀리 · 클릭하거나 WASD로 걷기';
}
const setPov = (fp) => { const b = cover?.querySelector('.hm-pov'); if (b) b.textContent = fp ? '👁️ 1인칭' : '👁️ 3인칭'; };

async function enter() {
  if (inHome || moving) return;
  if (!account.loggedIn) { hud.toast('🔒 로그인하면 내 집을 가질 수 있어요', 2200); return; }
  const why = busyWhy();
  if (why) { hud.toast(why, 2200); return; }
  if (!account.home) {
    const r = await loadHome();
    if (r.status !== 'ok') { hud.toast(r.status === 'guest' ? '🔒 로그인하면 내 집을 가질 수 있어요' : '잠깐 연결이 안 돼요. 다시 눌러 주세요', 2200); return; }
  }
  const plan = HOUSE_PLANS.find((p) => p.id === account.home?.house);
  if (!plan) { // 집이 없음 → 부동산으로
    hud.toast('🏢 아직 집이 없어요 · 섬의 부동산에서 살 수 있어요', 2400);
    addon('realty')?.spots?.realestate?.();
    return;
  }
  await go(plan, 'own');
}
// 🏡 모델 하우스 구경 (부동산 창 [👀 들어가 보기]) — 안 산 집도 혼자 들어가 걸어 보기 · 손님도 됨 · 내 집이면 그냥 내 집으로
async function visit(id) {
  if (inHome || moving) return;
  const plan = HOUSE_PLANS.find((p) => p.id === id);
  if (!plan) return;
  const why = busyWhy();
  if (why) { hud.toast(why, 2200); return; }
  await go(plan, account.loggedIn && account.home?.house === id ? 'own' : 'model');
}
async function go(plan, m) {
  mode = m; modelId = plan.id;
  moving = true;
  if (!cover) build();
  if (plazaApi.seat?.()) plazaApi.unseat?.(); // 탁구대 자리에서 내려옴
  cover.querySelector('.hm-name').textContent = `${m === 'model' ? '🏡 모델 하우스' : '🏠'} ${plan.name} · ${SIZE_NAME[plan.size]}`;
  cover.querySelector('.hm-exit').textContent = m === 'model' ? '🏢 부동산으로' : '🚪 광장으로';
  cover.classList.toggle('model', m === 'model');
  cover.classList.remove('door-open');
  cover.classList.add('on', 'door-shut'); // 문이 닫힌 막이 먼저 덮음
  playUI('click');
  await wait(260);
  document.body.classList.add('home-on'); // main.js: 광장 3D 쉬기
  inHome = true;
  plazaApi.sendInfo?.(); // 다른 사람에게 '🏠 집에 있음'
  try {
    view?.dispose();
    const { createHomeView } = await import('./homeView.js');
    // 들어갈 때마다 새 그림판 (나올 때 그래픽 연결을 완전히 놓아서, 같은 그림판은 다시 못 씀)
    const cv = document.createElement('canvas'); cv.className = 'hm-cv';
    cover.querySelector('.hm-cv').replaceWith(cv);
    view = createHomeView(cv, { plan, look: myEquip(), nick: myNick(), onPov: setPov });
    setPov(false);
    view.start();
  } catch (e) {
    console.error(e);
    hud.toast('집을 불러오지 못했어요. 다시 눌러 주세요', 2400);
    moving = false;
    await leave(true);
    return;
  }
  await wait(80);
  cover.classList.remove('door-shut');
  cover.classList.add('door-open'); // 문이 열리며 막이 걷힘
  await wait(OPEN_MS);
  cover.classList.remove('door-open');
  moving = false;
}

// quiet: 알림 없이 · stay: 차고 앞으로 옮기지 않음(⚡ 빠른 매치처럼 다른 곳으로 옮겨 가는 중)
async function leave(quiet = false, stay = false) {
  if (!inHome || (moving && !quiet)) return;
  moving = true;
  cover.classList.add('door-shut');
  await wait(CLOSE_MS);
  view?.dispose(); view = null;
  inHome = false;
  document.body.classList.remove('home-on');
  const model = mode === 'model';
  if (!stay) plazaApi.jump?.(model ? REALTY_FRONT : GARAGE_FRONT); // 내 집 = 섬 차고 앞 · 모델 하우스 = 부동산 진열창 앞 (카메라도 거기로)
  plazaApi.sendInfo?.();
  await wait(60);
  cover.classList.add('fade-out');
  await wait(320);
  cover.classList.remove('on', 'door-shut', 'fade-out');
  moving = false;
  if (model && !stay) { if (!quiet) addon('realty')?.reopen?.(modelId); } // 부동산 창을 그 집으로 다시 열기
  else if (!quiet) hud.toast('🏓 광장으로 나왔어요 · 섬 차고 앞', 1800);
}

// 광장 왼쪽 아래 버튼: 손님은 숨김 · 집이 없으면 '🏠 내 집 사기'
let btnKey = '';
function renderBtn() {
  const b = $('btn-home');
  if (!b) return;
  const has = account.home?.house, key = !account.loggedIn ? 'guest' : has ? 'home' : account.home ? 'buy' : 'home';
  if (key === btnKey) return;
  btnKey = key;
  b.classList.toggle('hidden', key === 'guest');
  b.textContent = key === 'buy' ? '🏠 내 집 사기' : '🏠 내 집';
}
$('btn-home')?.addEventListener('click', () => { playUI('click'); enter(); });

function frame() {
  // 로그인한 사람은 집이 있는지 한 번 알아 둠 (버튼 글자 — 안 되면 30초 뒤 다시)
  if (account.loggedIn && !account.home && !homeLoad.busy && performance.now() - homeLoad.at > 30000) {
    homeLoad.busy = true; homeLoad.at = performance.now();
    loadHome().catch(() => {}).finally(() => { homeLoad.busy = false; });
  }
  renderBtn();
}

registerAddon({
  id: 'home',
  key: 'hm', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 내 집에 있음
  state: () => (inHome ? (mode === 'model' ? 2 : 1) : null), // 1 = 내 집 · 2 = 🏡 모델 하우스 구경
  clean: (v) => (v === 1 || v === 2 ? v : null),
  away: (p) => !!p.hm, // 광장에서 그 사람 캐릭터를 안 그림
  whoRow: (p) => (p.hm === 1 ? { where: '🏠 집에 있음' } : p.hm === 2 ? { where: '🏡 모델 하우스 구경 중' } : null), // 놀러 가기 버튼은 5단계
  visit,
  yieldTo: () => { if (inHome) leave(true, true); }, // ⚡ 빠른 매치 GO 등 다른 일이 화면을 가져갈 때
  frame,
  hidden: renderBtn,
});

export const homeDebug = { enter, visit, leave, get mode() { return mode; }, get view() { return view?.debug; }, get inHome() { return inHome; } };

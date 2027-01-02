// 게임 시작점: 화면별 파일(src/ui/)을 모두 불러오고, 매 프레임 루프를 돌린다.
// 화면별 파일은 불러오는 순간 자기 버튼을 연결하므로, 다른 곳에서 안 쓰는 파일도 여기서 꼭 불러야 한다.
// 글꼴 Pretendard(화면 글자용, 쓰는 글자 묶음만 받음). 로고는 Jua 그대로
import { Vector3 } from 'three';
import { crashDebug } from './ui/crash.js'; // 🛟 그래픽 실패·오류 안내 (HANDOVER L-15) — 맨 처음에 불러야 다른 파일 오류도 잡음
import './ui/keyGuard.js'; // ⌨️ 창이 열린 동안 글쇠가 광장으로 안 새게 (다른 keydown보다 먼저 등록)
import { offlineDebug } from './ui/offline.js'; // 📡 인터넷 끊김 안내 (HANDOVER P-08)
import { noticeDebug } from './ui/notice.js'; // 📢 관리자 공지 띠 (HANDOVER A-06, SQL 96)
import { watchIcons } from './emojiIcons.js';
import { PERF_ON, estep, pevent, pnow, plap, probe, hold as perfHold } from './perfProbe.js';
import { qualPicked } from './plazaLook.js';
import { createPerfPanel } from './ui/perfPanel.js';
import { SEASON_WINTER } from './xmas/flag.js';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
{ const q = new URLSearchParams(location.search); const u = parseFloat(q.get('ui')); if (u > 0.3 && u <= 1.5) document.documentElement.style.setProperty('--ui-scale', u); if (q.get('cta') === 'tactile') document.documentElement.classList.add('cta-tactile'); } // 🔍 ?ui=1 예전 크기 · ?cta=tactile 입체 눌림감 비교
if (SEASON_WINTER) document.documentElement.classList.add('xmas-theme'); // 🎄 연말 겨울 유리 테마 (docs/dev/xmas.md)
import { startFloor } from './campusFloor.js';
import { preloadModels } from './campusModels.js';
import './ui/login.js';
import './ui/mobileWin.js'; // 📱 휴대폰 창: 올라온 키보드만큼 비켜 주기 (quiet-mobile.md 5장)
import { dressHooks } from './ui/dress.js';
import { toStage } from './ui/mobileStage.js';
import './ui/titles.js';
import './ui/lobbyList.js';
import './ui/breakPill.js';
import './ui/missions.js';
import './ui/anniv.js'; // 🎂 오픈 한 달 기념 도장판 (docs/dev/anniversary.md)
import './ui/freeGacha.js';
import './ui/firstSteps.js'; // 🧭 처음 할 일 카드 (새로 가입한 회원, E-07)
import { boardsPrep } from './ui/plazaBoards.js';
import { goalDebug } from './ui/teamGoal.js'; // 🤝 다 같이 목표 (accounts.md 8-2)
import './ui/plaza.js';
import { SOLO } from './solo/flag.js';
import { AI_LOOK } from './match.js';
import { fadeArena, soloStand, standing } from './solo/stand.js';
import { enterSolo, soloCam, soloLook } from './solo/home.js'; // 🏓 탁구만 여는 입구 /pingpong/ (docs/dev/pingpong-solo.md)
import './ui/seat.js'; // 🪑 중복 접속: 같은 아이디는 나중에 켠 화면만 (accounts.md 1-2)
import './ui/soundBtn.js';
import './ui/hoverSfx.js'; // 🖱️ 주요 버튼 마우스 호버 '틱' 소리 (design.md 1-1장)
import './ui/cmdPalette.js'; // ⌘ Ctrl+K 빠른 이동 커맨드 팔레트
import { guessStart, homeDue, noteStart } from './ui/startPlace.js';
import { account, loadHome, autoLogin, buyItem, equipItem, gacha, myEquip, testBan, testCoins } from './account.js';
import { audioOn, initAudio, prepAudio, playUI, setEcho, setListener, setQuiet } from './audio.js';
import { applyLook, arenaOf, ballOf, tableOf } from './items.js';
import { prepBusy, prepLook } from './matchPrep.js';
import { createLobbyDemo } from './lobbyDemo.js';
import { createPaddleDrop } from './paddleDrop.js';
import { IS_TEST, ONLINE } from './net.js';
import { CHAR_Z } from './scene.js';
import { aiCoins, clearAiCoins } from './ui/ai.js';
import { crowd } from './ui/cheer.js';
import { hud } from './ui/hud.js';
import { entryDebug, entrySplash } from './ui/entrySplash.js';
import { INTRO, intro, introFrame } from './ui/intro.js';
import { replayFrame, replayOn } from './ui/replayView.js';
import { checkDaily, showLobby, showLogin } from './ui/login.js';
import { endRoom, room } from './ui/room.js';
import { curScreen, show, stopGame } from './ui/screen.js';
import { $, game, match, preview, world } from './ui/state.js';
import { smoothstep as ease } from './util.js';
import { plazaDebug, plazaFrame } from './ui/plaza.js';
import { tickMythicPreview } from './mythicEmotes/preview.js';
import { addon } from './ui/plazaAddons.js';
import { fishAfterRender, fishDebug } from './ui/fishing.js'; // 광장 낚시 (fishing.md 12장)
import { catsDebug } from './games/cats/plazaCats.js'; // 🐱 선착장 고양이 (cats.md)
import { propsDebug } from './games/props/plazaProps.js'; // 🚚🥤🪑 광장 물건 상호작용 (plaza.md 10장)
import { townDebug } from './games/props/clockBakery.js'; // 🕰️ 시계탑 종 · 🥖 빵집 빵 (plaza.md 10장 ③)
import { sightsDebug } from './games/props/sights.js'; // ⛲ 분수 동전 · 🔭 망원경 (plaza.md 10장 ④)
import { installDebug } from './ui/install.js'; // 📲 앱 설치 단추·말풍선 (plaza.md 10-3 ③)
import { fullscreenDebug } from './ui/fullscreen.js'; // ⛶ 전체화면 단추·안내 (plaza.md 10-3)
import './ui/settings.js'; // ⚙️ 설정: 화면 돌리기 좌우·상하 반전 (plaza/basics.md 1장)
import { rmDebug } from './ui/randomMatch.js'; // 🔀 랜덤 매칭 (modes.md 6장)
import { qmDebug } from './ui/quickMatch.js'; // ⚡ 빠른 매치 1단계 시안 (modes.md 6-0, ?qm=A|B|C)
import { duoDebug, duoLook, duoStage } from './ui/duo.js'; // 🏓 가상 탁구대: 탁구 입구 대결·친구 초대 (modes.md 6-1장)
import './ui/myPortrait.js'; // 🪪 내 증명사진 → 📝 필기 노트 라이어 프로필 (memo.md 3장)
import { quietDebug } from './ui/quietHud.js'; // 🌙 조용한 HUD: 광장·겨울 마을 PC 메인 메뉴 (design.md 4장)
import './ui/glow.js'; // ✨ 하루 첫 입장·광장 사람 늘면 은은하게 깜빡 (design.md 7장)
import { commuteDebug } from './games/commute/plazaCommute.js'; // 🚗 주차장 → 09시까지 출근하세요 (commute.md)
import { realtyDebug } from './games/home/plazaRealty.js'; // 🏢 서쪽 섬 부동산 → 집 사기 창 (docs/dev/home.md 7단계)
import { carupDebug, carupPrep } from './games/carup/plazaCarup.js'; // 🚗 섬 강화 전시대·강화 창 (docs/dev/carup.md 4-1)
import { rideDebug } from './games/island/plazaRide.js'; // 🚗 새 광장 섬 드라이브 (docs/dev/plaza/redesign.md)
import './games/home/garageSign.js'; // 🪧 섬 전시대 위 안내 상자 (docs/dev/village.md 26-9)
import { plazaFieldDebug } from './field/plazaField.js'; import { villageFieldDebug } from './field/villageField.js'; // 👟 광장 발소리·물결·바람 (docs/dev/plaza/sound.md)
import { stealthDebug } from './games/stealth/plazaStealth.js'; // 📦 쉿, 낚시 금지 (docs/dev/stealth-fishing.md, 테스트에서만 켜짐)
import { lureDebug } from './games/stealth/lure.js'; // 🕵️ 예고: 바닥 물건
import { guardsDebug } from './games/guards/plazaGuards.js'; // 👮 광장 경비원 셋
import { residentsDebug } from './games/residents/plazaResidents.js'; // 🏘️ 광장 주민 넷 (docs/dev/residents.md)
import { studyDebug } from './games/study/plazaStudy.js'; // 📖 독서실 들어가기 (docs/dev/study.md)
import { museumDebug } from './games/museum/plazaMuseum.js'; // 🏛️ 역사관 들어가기 (docs/dev/museum.md)
import { starsDebug } from './games/stars/plazaStars.js'; // 🌟 소원 별자리: 별 고리 → 밤하늘 소원 (docs/dev/stars.md)
import './games/tips/plazaTips.js'; // 📖 길잡이 책 → 팁 창 (docs/dev/tips.md)
import { nearEDebug } from './ui/plazaNearE.js'; // ⌨️ 광장 E 상호작용 (plaza/basics.md 1-2)
import { npcDebug } from './games/npc/plazaNpc.js'; // 🧭 숨은 단골들 (docs/dev/npc.md)
import { furnDebug } from './games/home/plazaFurn.js'; // 🛋️ 서쪽 섬 가구점 → 가구점 창 (docs/dev/home.md 3단계)
import { homeDebug } from './games/home/plazaHome.js'; // 🏠 내 집 들어가기 — 광장 왼쪽 아래 [🏠 내 집] (docs/dev/home.md 2단계)
import { bfBoatDebug } from './games/bigfish/plazaBoat.js'; // 🐋 대어잡이 배 — 광장 선착장 (bigfish.md 8-7)
import { bfCrewDebug } from './games/bigfish/plazaCrew.js'; // 🐋 배에 타기 → 출항 → 덮개로 대어잡이 (bigfish.md 8-7 ②)
import { xmasWishDebug } from './xmas/wishes.js'; // 🎄 연말 중앙 트리 소원 달기/보기 (docs/dev/xmas.md 2단계)
import { xmasSnowDebug } from './xmas/snowball.js'; // ❄️ 연말 광장 눈싸움 (docs/dev/xmas.md 3단계)
import { xmasAdventDebug } from './xmas/advent.js'; // 🎁 트리 아래 매일 선물 상자(출석) (docs/dev/xmas.md 6단계)
import './xmas/missionsWatch.js'; // 🎄 광장 크리스마스 미션 감시(둘레길·모닥불, 115)
import { xmasTeaserDebug } from './xmas/teaser.js'; // 🎁 연말 예고: 분수 위 포장 상자 + D-day (docs/dev/xmas.md 7장)
import { news3Debug } from './ui/news3.js'; // 🌅 새해 맞이 대단장 (docs/dev/xmas.md 9-3장)
import { xmasNewsDebug } from './xmas/news.js'; // ❄️ 겨울 맞이 대단장 안내 창 (docs/dev/xmas.md 9장)
if (import.meta.env.DEV && new URLSearchParams(location.search).has('film')) import('./dev/film.js'); // 🎬 촬영 모드 (개발용만, 대단장 움직이는 카드 녹화)
import { photoAfterRender, photoDebug } from './ui/photoCam.js'; // 📸 사진 찍기 (docs/dev/xmas.md 7단계, 영구)
import { albumDebug } from './ui/photoAlbum.js'; // 📁 앨범
import { photoPhoneDebug } from './ui/photoPhone.js'; // 📱 찍는 동안 폰 들기 (7-4)
import { fourCutDebug } from './ui/fourcutMaker.js'; // 🖼️ 네컷 만들기 (7-3b)
import { xmasCarolDebug } from './xmas/carol.js'; // 🎵 트리 주변 캐럴 오르골 + 정각 캐럴 (docs/dev/xmas.md 3단계)
import { bubbleArena, bubbleLook, bubbleSeated, darkFrame, doorDraw, doorMoving, warmWave } from './ui/plazaBubble.js';
import { kc } from './games/kimch/hook.js';

const lobbyDemo = createLobbyDemo();
dressHooks.smashDemo = (look, cut) => lobbyDemo.smash(look, cut);
dressHooks.smashBusy = () => lobbyDemo.cutting; // 🔴 뽑기 신화 컷신이 끝났는지 // cut = { label } → 🎬 전설 컷신 // 💥 꾸미기 🏓 스매시 연출 보여 주기 (shop.md 8장 ②)
const paddleDrop = dressHooks.paddleDrop = createPaddleDrop(world); // 🎰 신화 탁구채 뽑기 등장 장면
const LOBBY_QUIET = 0.4; // 로비 배경 랠리 소리 크기 (경기 중 소리를 1로 볼 때)
// 브라우저는 사람이 한 번 누르기 전에는 소리를 못 낸다: 첫 클릭·키 입력에 소리를 켠다
const unlockAudio = () => { initAudio(); if (!audioOn()) return; removeEventListener('pointerdown', unlockAudio); removeEventListener('keydown', unlockAudio); }; // 켜진 것을 본 뒤에 그만 (휴대폰은 첫 누름에 안 켜질 수 있음)
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);
if (IS_TEST) {
  document.body.classList.add('is-test');
  const tag = document.createElement('div');
  tag.textContent = '🧪 테스트 버전';
  tag.style.cssText = 'position:fixed;top:calc(8px + var(--notice-h, 0px));left:50%;transform:translateX(-50%);z-index:9999;padding:4px 12px;border-radius:999px;background:#ffcc00;color:#222;font:bold 13px sans-serif;pointer-events:none;';
  document.body.appendChild(tag);
}
if (!ONLINE) { $('mode-note').classList.remove('hidden'); $('mode-note').title = '서버 설정이 없어 로컬 테스트 모드예요 (같은 브라우저의 탭끼리만 연결)'; }
if (!ONLINE) $('login-offline').classList.remove('hidden');
/* ───────── 버튼 ───────── */

function exitGame() {
  playUI('click');
  if (room) endRoom('quit'); // 경기 중에 나가면 광장으로 (탁구대 자리에서도 내려온다)
  else {
    stopGame();
    show('lobby');
    if (aiCoins) { hud.toast(`혼자 하기로 🪙 +${aiCoins} 코인`, 2400); clearAiCoins(); }
  }
}
$('exit').addEventListener('click', exitGame);
let rankMod = null, rankLoad = null;
$('btn-rank').addEventListener('click', async () => {
  playUI('click');
  try {
    rankMod ||= await (rankLoad ||= import('./ui/rank.js'));
    rankMod.openRank('wins');
  } catch (e) { rankLoad = null; console.warn('[rank]', e); }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && game && !room) exitGame();
});
// 꾸미기(배경·탁구대·탁구공 입어 보기) 카메라: 랠리하는 내 캐릭터의 등 뒤 가까이 (x: 패널을 피해 캐릭터를 화면 왼쪽으로 비키는 정도)
// follow: 캐릭터가 좌우로 움직일 때 카메라가 따라가는 빠르기
const PV = { x: 0.75, y: 1.45, back: 2.7, lookY: 0.85, follow: 2.5 };
// 얼굴 고르기: 카메라가 캐릭터 둘레를 돌아 앞으로 가서 얼굴을 가까이 비춘다 (사용자 확정)
const PV_FRONT = { y: 1.32, dist: 1.85, lookY: 0.98, x: 0.5, turn: 0.9 };
const camBlend = { f: 0, x: 0, last: 0, fov: 0 }; // f: 0 = 등 뒤, 1 = 앞(얼굴) · fov = 스매시 당김 전 화각
// 💥 꾸미기 스매시 보여 주기: 화각을 몇 도 좁힐지, 공 쪽을 얼마나 볼지 (world.smashZoom 0~1, lobbyDemo.js)
const PV_SMASH = { fov: 12, look: 0.5 };
const smashLookAt = new Vector3();

function dressCam(now) {
  setQuiet(LOBBY_QUIET);
  world.setFocus(0);
  setEcho(0);
  const me = world.team[0][0];
  // 광장(꾸미기 창)에서 배경·탁구대·탁구공을 입어 보러 막 넘어왔으면 카메라는 바로 캐릭터 자리에
  if (now - camBlend.last > 0.3) { camBlend.f = preview?.front ? 1 : 0; camBlend.x = me.group.position.x; }
  const dt = Math.min(0.1, now - camBlend.last || 0.016);
  camBlend.last = now;
  camBlend.x += (me.group.position.x - camBlend.x) * (1 - Math.exp(-dt * PV.follow));
  // 등 뒤(θ = 0) ↔ 앞(θ = π): 캐릭터 둘레를 돌아서 간다 (몸을 뚫고 지나가지 않게)
  const fTarget = preview?.front ? 1 : 0;
  camBlend.f += Math.sign(fTarget - camBlend.f) * Math.min(Math.abs(fTarget - camBlend.f), dt / PV_FRONT.turn);
  const fk = ease(camBlend.f), th = fk * Math.PI;
  const R = PV.back + (PV_FRONT.dist - PV.back) * fk;
  const side = preview?.center ? 0 : innerWidth < 760 ? 0.1 : PV.x + (PV_FRONT.x - PV.x) * fk; // 패널을 피해 캐릭터를 화면 왼쪽으로 (신화 컷신은 중앙)
  const rx = Math.cos(th), rz = -Math.sin(th); // 카메라 오른쪽 방향
  const cx = camBlend.x + rx * side, cz = CHAR_Z + rz * side; // 보는 점 (캐릭터에서 화면 오른쪽으로 비킴)
  world.camera.position.set(cx + Math.sin(th) * R, PV.y + (PV_FRONT.y - PV.y) * fk, cz + Math.cos(th) * R);
  const z = world.smashZoom || 0, cam = world.camera;
  const ms = toStage([camBlend.x + Math.sin(th) * R, PV.y + (PV_FRONT.y - PV.y) * fk, CHAR_Z + Math.cos(th) * R], [camBlend.x, PV.lookY + (PV_FRONT.lookY - PV.lookY) * fk, CHAR_Z], 2); // 📱 판에 안 가린 자리에
  if (ms) { cam.position.set(...ms.pos); smashLookAt.set(...ms.look); }
  else smashLookAt.set(cx, PV.lookY + (PV_FRONT.lookY - PV.lookY) * fk, cz);
  if (z > 0.001) smashLookAt.lerp(world.ball.position, PV_SMASH.look * z);
  cam.lookAt(smashLookAt);
  if (z <= 0.001 && camBlend.fov) { cam.fov = camBlend.fov; camBlend.fov = 0; cam.updateProjectionMatrix(); }
  else if (z > 0.001) { camBlend.fov ||= cam.fov; cam.fov = camBlend.fov - PV_SMASH.fov * z; cam.updateProjectionMatrix(); }
  world.ring.visible = false;
  world.aim.visible = false;
  applyLook(me, preview ? preview.look : myEquip());
  applyLook(world.team[1][0], SOLO ? AI_LOOK : {});
  for (const s of [0, 1]) {
    world.team[s][0].group.visible = true;
    world.team[s][0].setOpacity(1, 1);
    world.team[s][0].setTag(null);
    world.team[s][1].group.visible = false;
  }
  if (paddleDrop.on) { lobbyDemo.stopSmash(world); setQuiet(0.9); paddleDrop.frame(now); const p = cam.position, e = cam.matrixWorld.elements; setListener([p.x, p.y, p.z], [e[0], e[1], e[2]]); return; }
  // 배경 랠리 소리: 꾸미기 화면에서, 카메라 자리에서 듣는 것처럼 작게
  const cp = world.camera.position;
  setListener([cp.x, cp.y, cp.z], [1, 0, 0]);
  const rallySound = !$('lobby').classList.contains('hidden') || !$('dress').classList.contains('hidden');
  lobbyDemo.update(now, world.chars, world, rallySound);
}
// 처음 열면: 접속 화면(entrySplash) 뒤에서 자동 로그인·광장(또는 내 집) 준비를 끝낸 뒤 입장
let plazaPrep = null, entryPlazaHooked = false; // 로딩 창 뒤 광장 통째 준비 (plazaWarm.js)
let entryHome = false; // 🏠 집에서 시작할 것 같아 광장을 안 짓고 집만 준비하는 중 (광장은 처음 나갈 때 막 뒤에서 — plazaHome.js needPlaza)
let entryOther = false; // [광장에서 시작하기]를 누름
function toPlazaStart() { // 집 대신 광장에서 시작 (누름 · 집 준비가 안 됨)
  if (entryOther) return;
  entryOther = true; addon('home')?.drop?.(); entrySplash.setPlace('plaza');
  if (entryPlazaHooked) prepPlaza();
}
function prepPlaza() {
  if (SOLO) { entrySplash.setPlazaReady(); entrySplash.setPrep(1); return; } // 🏓 광장을 안 지음
  if (plazaPrep || !entrySplash.active) return;
  plazaPrep = { stop() { plazaPrep.off = true; } };
  (world.plaza.ready || Promise.resolve()).finally(() => {
    entrySplash.setPlazaReady();
    if (entrySplash.active && !plazaPrep.off) (carupPrep(), estep('차 전시대 지음')); // 🚗 섬 전시대도 같이 (걷다가 처음 지으면 0.2초 멈칫)
    if (entrySplash.active && !plazaPrep.off) boardsPrep();
    if (entrySplash.active && !plazaPrep.off) plazaPrep = world.warmPlaza({ onProgress: (k) => entrySplash.setPrep(k) });
  });
}
async function prepHome() { // 🏠 집에서 시작 (docs/dev/entry.md): 집만 준비 (광장은 아직 안 지음)
  const ok = await addon('home')?.prepare((k) => entrySplash.setHome(k));
  if (ok) entrySplash.setHome(1); else toPlazaStart();
}
const startAt = SOLO ? 'plaza' : guessStart();
if (startAt === 'home') import('./games/home/homeView.js').catch(() => {}); // 로그인을 기다리는 동안 집 코드를 미리 받음
else if (!SOLO) { startFloor(); preloadModels(); } // 광장을 짓는 동안 바닥 무늬(일꾼)·소품 모델을 나란히
entrySplash.init({ at: startAt, onOther: toPlazaStart, onEnter: (r, at) => {
  plazaPrep?.stop(); // 아주 느려서 다 못 끝낸 채 들어가면 그만 (작은 칸에 그리는 게 화면에 보이지 않게)
  if (SOLO) { enterSolo(r); if (r === 'ok') checkDaily(); return; }
  if (r === 'ok') { showLobby(); if (at === 'home') addon('home').arrive(); checkDaily(); noteStart(); }
  else showLogin(r === 'error' ? '서버에 연결하지 못해 자동 로그인을 못 했어요. 다시 로그인하거나 손님으로 해 주세요' : '');
} });
(async () => {
  const r = await autoLogin();
  if (r === 'ok' && arenaOf(myEquip()) && arenaOf(myEquip()) !== 'gym') world.loadArenas(); // 내 경기 배경 코드를 미리 (입장 뒤가 아니라 로딩 창 뒤에서 짓게)
  if (SOLO) { entrySplash.setPlace('plaza'); entrySplash.setAuthDone(r); return; }
  if (r === 'ok' && entrySplash.active && homeDue()) await Promise.race([loadHome().catch(() => {}), new Promise((q) => setTimeout(q, 5000))]); // 집이 있나 (집에서 시작할 차례일 때만 물어봄)
  if (!entryOther) entrySplash.setPlace(r === 'ok' && entrySplash.active && homeDue() && account.home?.house ? 'home' : 'plaza');
  entrySplash.setAuthDone(r);
})();
/* ───────── 매 프레임 ───────── */
let shadowT = -1e9, shadowSun = null;
const shadowLast = { tx: 1e9, tz: 1e9, dx: 0, dy: 0, dz: 0 };
function loop() {
  // 뽑기 연출 화면(src/gachaShop.js)이 화면을 다 덮는 동안에는 뒤의 3D 장면을 쉬게 한다 (느린 PC)
  // 화면을 다 덮는 덮개(🚗 09시 게임 iframe, src/games/commute/plazaCommute.js)가 있는 동안도 같이 쉼 — 광장 채널 메시지는 그대로 오가고, 덮개를 걷으면 그 자리
  // 📁 사진 앨범·네컷 창(src/ui/photoAlbum.js, body.photo-cover)도 같이 쉼
  // ❄️ 겨울 맞이 대단장 창(src/ui/newsWin.js, body.news-cover)도 같이 쉼 — 흐린 배경 + 영상 여러 개 + 3D가 한꺼번에 돌면 약한 노트북 그래픽이 버거움(12/14)
  const bc = document.body.classList;
  if (!window.__smashPause && darkFrame(performance.now() / 1000)) { requestAnimationFrame(loop); return; } // 💡 경기장으로 넘어가며 어두워지는 0.6초: 이전 세상만 그림 (ui/plazaBubble.js)
  // 🏠 내 집(src/games/home/plazaHome.js, body.home-on)도 같이 쉼 — 집 장면은 따로 그림
  if (!game && !match && !bc.contains('myth-cut') && (bc.contains('gacha-on') || bc.contains('cover-on') || bc.contains('photo-cover') || bc.contains('news-cover') || bc.contains('star-cover') || (bc.contains('home-on') && !bc.contains('tt-join')))) { requestAnimationFrame(loop); return; }
  // 접속 화면(src/ui/entrySplash.js): 준비 중이거나 누르기를 기다리는 동안엔 뒤 3D를 쉬게 한다
  // 집에서 시작하는 화면이면 광장은 짓지 않음. 어디서 시작할지가 광장으로 바뀌면(집 없음·[광장에서 시작하기]) 그때 아래로 내려가 지음
  if (!SOLO && entrySplash.active && !world.plaza && !entrySplash.booting) {
    if (entrySplash.at === 'home') {
      if (!entryHome) { entryHome = true; prepAudio(); entrySplash.start(); entrySplash.placed.then((at) => { if (at === 'home' && !entryOther) prepHome(); }); }
      requestAnimationFrame(loop); return;
    }
  } else if (entrySplash.pause3D()) { requestAnimationFrame(loop); return; }
  // 점검용(scripts/check.cjs): 쉬고 있는 탭은 그리기를 멈춤 — 헤드리스 브라우저는 그래픽 카드 없이 그려서 여러 탭이 동시에 광장을 그리면 다른 탭이 멈춘다. 일반 사용자는 안 씀
  if (window.__smashPause) { requestAnimationFrame(loop); return; }
  const now = performance.now() / 1000;
  if (perf && !bc.contains('tt-join')) perf.use(); // 🏠 내 집·마을에서 돌아옴 → 다시 광장·경기를 잼
  if (perf) perf.begin(now);
  if (game || $('dress').classList.contains('hidden') || (SOLO && standing())) { // 💥 꾸미기를 떠나면 스매시 보여 주기 정리 (당긴 화각도 원래대로)
    lobbyDemo.stopSmash(world); paddleDrop.stop();
    if (camBlend.fov) { world.camera.fov = camBlend.fov; camBlend.fov = 0; world.camera.updateProjectionMatrix(); }
  }
  // 내 스윙 판단을 먼저 끝내고 나서 경기 판정 (느린 PC에서도 늦게 친 공이 버려지지 않게)
  let pt = pnow();
  if (game && !replayOn()) game.decideHit(now + game.offset);
  if (match && !replayOn()) match.update(now); // 🎬 다시 보는 동안(혼자 하기)은 쉼
  kc.frame?.(now); // 🍞 김제빵 챌린지 (games/kimch/run.js — 김제빵 탁구대를 누른 뒤에만)
  plap('경기 판정', pt);
  // 광장 로비 (src/ui/plaza.js): 광장 채널 붙기/빠지기는 매 프레임 확인, 광장이 보이면 광장을 그린다
  const inPlaza = plazaFrame(now);
  // 광장만 보일 때는 그림자를 카메라(그림자 칸)·해가 실제로 움직였을 때만 다시 그린다 (가만히 있을 때 0.5초마다 '툭' 끊김 제거)
  const sm = world.renderer.shadowMap;
  if (inPlaza && !game && !bubbleArena() && !world.arena?.root.visible) {
    sm.autoUpdate = false;
    const sun = shadowSun || (shadowSun = world.scene.children.find((o) => o.isDirectionalLight));
    const st = sun?.target.position, sp = sun?.position;
    const moved = !st || Math.hypot(st.x - shadowLast.tx, st.z - shadowLast.tz) >= 3.0;
    const sunMoved = !sp || !st || Math.hypot((sp.x - st.x) - shadowLast.dx, (sp.y - st.y) - shadowLast.dy, (sp.z - st.z) - shadowLast.dz) >= 0.45;
    const need = shadowT < 0 || !sun?.shadow.map || ((moved || sunMoved) && now - shadowT >= 0.35) || now - shadowT >= 5.0;
    if (need) {
      shadowT = now;
      if (st && sp) { shadowLast.tx = st.x; shadowLast.tz = st.z; shadowLast.dx = sp.x - st.x; shadowLast.dy = sp.y - st.y; shadowLast.dz = sp.z - st.z; }
      sm.needsUpdate = true; pevent('그림자 다시 그림');
    }
  }
  else { sm.autoUpdate = true; shadowT = -1e9; }
  // 위치가 있는 소리 크기: 경기·대기실(연습 스윙)은 그대로, 로비·꾸미기 배경 랠리는 작게
  if (game) {
    setQuiet(1);
    pt = pnow();
    kc.before?.();
    if (!(intro && introFrame(now)) && !replayFrame(now)) {
      game.update(now + game.offset); // 연출 중엔 introFrame이 그린다
      kc.cam?.(now); // 🍞 김제빵 챌린지 연출 카메라
    }
    plap('경기 화면', pt);
  }
  else if (inPlaza) {
    setQuiet(bubbleArena() ? 1 : LOBBY_QUIET); // 경기장 거품 안: 경기 소리 그대로
    world.setFocus(0);
    setEcho(0);
    const cp = world.camera.position, e = world.camera.matrixWorld.elements;
    setListener([cp.x, cp.y, cp.z], [e[0], e[1], e[2]]); // 카메라 자리에서 듣기 (오른쪽 = 카메라 x축)
  }
  else { pt = pnow(); if (SOLO && duoStage(now)) soloCam(now); else if (!SOLO || !soloStand(now)) { dressCam(now); if (SOLO && curScreen !== 'dress') soloCam(now); } plap('꾸미기 화면', pt); }
  // 움직이는 옷(전설 효과·병아리 파닥): 보이는 캐릭터만
  const odt = Math.min(0.1, now - (loop.last || now));
  loop.last = now;
  pt = pnow();
  for (const side of world.team) for (const c of side) if (c.group.visible) c.tickOutfit(now, odt);
  plap('옷 움직임', pt);
  // 🎒 빠른 매치가 잡혔으면(matchPrep.js) GO 뒤부터 그 경기 방장 것 — 방에 방장 정보가 오기 전에도 (예전엔 그사이 체육관을 지었다가 다시 지음)
  // 배경: 방(대기실·경기)에서는 방장이 장착한 배경을 모두에게, 그 밖(로비·꾸미기·혼자 하기)은 내 것(입어 보는 중이면 그것)
  const arenaLook = room ? room.hostM?.look || prepLook() : kc.look() || prepLook() || bubbleLook() || (SOLO ? duoLook() || soloLook() : preview && !game ? preview.look : myEquip()); // 경기장 거품 안이면 그 경기 방장 것
  pt = pnow();
  world.setArena(arenaOf(arenaLook)); if (SOLO) fadeArena();
  plap('배경 바꾸기·짓기', pt); pt = pnow();
  if (room && !prepBusy()) warmWave(); // 대기실: 경기 배경·물결 그림 준비를 미리 (첫 경기 시작 때 멈춤 없게) — 🎒 가방이 있으면 가방이 함 (matchPrep.js)
  world.setBallSkin(ballOf(arenaLook)); // 탁구공도 배경처럼: 방에서는 방장 것
  world.setTable(tableOf(arenaLook)); // 탁구대도 (방장 것)
  plap('경기 준비·공·탁구대', pt); pt = pnow();

  world.crowd.setShown(!!game || bubbleSeated()); // 관중석은 경기 화면에서만 (경기장 거품에서는 관중석에 앉았을 때만)
  world.crowd.update(world.slowClock(now)); // 관중석 (관중이 없으면 바로 끝남). 💥 스매시 멈춤 동안 느려지는 시계
  plap('관중석', pt);
  if (bc.contains('tt-join')) { /* 👀 마을 쉼터 관전에 붙는 중: 경기장만 짓고 그리진 않음 (마을 화면이 덮고 있음, village.md 31장) */ }
  else { // 📦 쉿, 낚시 금지 컷신 그림(body.st-cut)이 화면을 다 덮는 동안은 그리기만 쉼 (소리·움직임은 그대로)
    tickMythicPreview(now, curScreen === 'dress' || bc.contains('myth-cut'));
    const draw = doorDraw() && (game || match || !bc.contains('st-cut')); // 💡 마을 쉼터에서 넘어가며 어두워지는 동안은 안 그림
    if (!perf) { if (draw) world.render(); } else { if (perf.beforeRender(now) && draw) world.render(); perf.afterRender(); }
  }
  if (entrySplash.active) {
    if (!entryPlazaHooked && (SOLO ? world.arenaId === 'bakery' && !world.arenaBusy : world.plaza)) {
      entryPlazaHooked = true;
      prepAudio(); // 로딩 그림은 일꾼이 따로 그려서 여기서 멈춰도 안 보임
      entrySplash.placed.then((at) => (at === 'home' && !entryOther ? entryHome || prepHome() : prepPlaza()));
    }
    entrySplash.start();
    if (world.isWarm && !world.arenaBusy) entrySplash.markWarmFrame(); // 내 경기 배경까지 지어진 뒤부터 셈
  }
  pt = pnow();
  photoAfterRender(); // 📸 사진 찍기: 셔터 누른 프레임을 그린 바로 뒤에 담기 (켜지 않으면 바로 돌아감)
  fishAfterRender(); // 낚시 중: 찌 확대 창·낚시 화면 글자
  plap('사진·낚시 화면 글자', pt);
  if (perf) perf.frame(now, game ? (doorMoving() || intro ? 'start' : $('result').classList.contains('hidden') && match?.phase !== 'over' ? 'match' : 'over') : inPlaza ? 'plaza' : 'etc', game);
  glassGuard(now);
  requestAnimationFrame(loop);
}

// 유리(흐림) 효과 지킴이: 로비가 떠 있는 동안 2초씩 프레임을 재서, 두 번 연달아 40fps 아래면
// 흐림을 끄고 진한 반투명 패널로 바꾼다(html.lite-glass, 이 브라우저에 기억). 내장 그래픽 노트북 렉 방지.
// ?glass=0 이면 항상 끔, ?glass=1 이면 항상 켬(시험용).
const GLASS = (() => {
  const q = new URLSearchParams(location.search).get('glass');
  let saved = null; try { saved = localStorage.getItem('smash-lite-glass'); } catch {}
  const lite = q === '0' || (q !== '1' && saved === '1');
  document.documentElement.classList.toggle('lite-glass', lite);
  return { lite, watch: !lite && q !== '1', t0: 0, n: 0, last: 0, shownAt: 0, slow: 0 };
})();
function glassGuard(now) {
  const g = GLASS;
  if (!g.watch || perfHold.on || qualPicked()) return; // 화질을 직접 골랐으면 그대로 (plazaLook.js)
  if (document.getElementById('lobby').classList.contains('hidden') || now - g.last > 0.5) { g.t0 = 0; g.n = 0; g.shownAt = 0; g.last = now; return; } // 로비가 아니거나 탭을 다녀옴 → 다시
  g.last = now;
  if (!g.shownAt) g.shownAt = now;
  if (now - g.shownAt < 3) return; // 막 뜬 직후(로딩·셰이더 준비)는 빼고
  if (!g.t0) { g.t0 = now; g.n = 0; return; }
  g.n++;
  if (now - g.t0 < 2) return;
  const fps = g.n / (now - g.t0);
  g.t0 = now; g.n = 0;
  g.slow = fps < 40 ? g.slow + 1 : 0;
  if (g.slow >= 2) {
    g.watch = false; g.lite = true;
    document.documentElement.classList.add('lite-glass');
    try { localStorage.setItem('smash-lite-glass', '1'); } catch {}
  }
}

// 🔎 렉 찾기 판 (?fps=1, optimization.md 9번): 프레임·계산·그래픽카드 시간 + 껐다 켜기 + 끊김 기록 (src/ui/perfPanel.js)
const perf = PERF_ON ? createPerfPanel(world) : null; probe.panel = perf;
requestAnimationFrame(loop);
// 86: 디버그 훅은 ?debug 파라미터가 있거나 개발 모드일 때만 노출한다 (출시 빌드에서는 숨김).
// check.cjs 브라우저 테스트는 ?debug=1로 페이지를 연다.
if (new URLSearchParams(location.search).has('debug') || import.meta.env.DEV) window.__smash = { stars: starsDebug, field: plazaFieldDebug, vfield: villageFieldDebug, stealth: stealthDebug, lure: lureDebug, guards: guardsDebug, residents: residentsDebug, ride: rideDebug, npc: npcDebug, nearE: nearEDebug, museum: museumDebug, study: studyDebug, carup: carupDebug, crash: crashDebug, offline: offlineDebug, notice: noticeDebug, entry: entryDebug, rm: rmDebug, duo: duoDebug, qm: qmDebug, goal: goalDebug, plaza: plazaDebug, fish: fishDebug, cats: catsDebug, props: propsDebug, town: townDebug, sights: sightsDebug, commute: commuteDebug, realty: realtyDebug, furn: furnDebug, home: homeDebug, bfBoat: bfBoatDebug, bfCrew: bfCrewDebug, xmasWish: xmasWishDebug, xmasSnow: xmasSnowDebug, xmasCarol: xmasCarolDebug, xmasAdvent: xmasAdventDebug, xmasTeaser: xmasTeaserDebug, xmasNews: xmasNewsDebug, news3: news3Debug, photo: photoDebug, album: albumDebug, fourcut: fourCutDebug, photoPhone: photoPhoneDebug, full: fullscreenDebug, install: installDebug, PV, INTRO, world, testBan, shop: { testCoins, gacha, buyItem, equipItem, myEquip }, get intro() { return intro; }, get game() { return game; }, get match() { return match; }, get room() { return room; }, get crowd() { return crowd; } };
// 창·버튼의 이모지 → 단색 선 아이콘 (design.md 1장). 말하기 문구(.pz-chat)는 data-emoji로 그대로
// 2단계: 알림 글(토스트)·업적 알림·경기 화면·VS 소개도 (응원 버튼·팀 색 하트는 data-emoji로 그대로)
for (const id of ['lobby', 'login', 'pin-change', 'rank', 'dress', 'updates', 'howto', 'rec-nudge', 'toast', 'ach-pop', 'hud', 'vs-intro']) watchIcons(document.getElementById(id));

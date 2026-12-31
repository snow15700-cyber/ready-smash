// 🐋 대어잡이 1단계 시안 페이지 (bigfish.html) — 나 + CPU 2(횟집 사장님), 광장·서버·온라인 연결 없음
// 조작: 스페이스 또는 화면 클릭(휴대폰은 터치) 하나. ⚙️ = 난이도 숫자(tune.js TUNE)를 바로 바꿔 보기 · 주소로도(?bpm=110&shrink=3)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { DEFAULTS, PER_ACT, TUNE, TUNE_INFO, at, readUrl, setTune, toUrl } from './tune.js';
import { REWARDS, SCHED_KEYS, createGame, depthLabel } from './game.js';
import { makeWorld } from './world.js';
import { SA, drawHud } from './hud.js';
import { initSound, setSoundOn } from '../fishing/sound.js';
import { TUNE as FISH_TUNE } from '../fishing/data.js';
import { hasVoice } from './sound.js';
import { initAudio } from '../../audio.js';
import { EMOTES } from '../../emotes.js';
import { ANGLER } from './boss.js';
import { createOnline } from './online.js';
import { ONLINE } from '../../net.js';
import { account, autoLogin, bfClear, bfFame, bfHome, bfJoin, bfLost, bfPose, myEquip, myTitle } from '../../account.js';
import { ACH, titleText } from '../../achievements.js';
import { emoteSlots } from '../../items.js';
import { BIG_FISH, bfTierOfCm, fameDate, fameNames } from './fish.js';
import { quiet, quietM } from '../fishing/ring.js';
import { plain, qS } from './quietDraw.js';

const params = new URLSearchParams(location.search);
readUrl();
const ME = 1; // 내 칸 = 가운데
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;

// ── 3D
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const dprMax = () => Math.min(IS_TOUCH ? 1.5 : 2, devicePixelRatio || 1);
// ⚡ 최적화(12/8): 화면 선명도 자동 — 버벅이면(2초 평균 45장/초 아래) 한 단계 낮춤 2 → 1.5 → 1.25 → 1 → 0.85, 오래 매끄러우면 한 단계 올림.
// 주소 ?dpr=1.25 = 그 값으로 고정(자동 끔) · ?autodpr=0 = 자동 끔(예전처럼 최대)
const DPR_FIX = +params.get('dpr') || 0, DPR_AUTO = !DPR_FIX && params.get('autodpr') !== '0';
const DPR_STEPS = [2, 1.5, 1.25, 1, 0.85]; // 0.85 = 3D만 살짝 흐리게 (글자 HUD는 1 아래로 안 내림)
let dprCap = 9; // 자동으로 낮춘 한도 (9 = 안 낮춤)
const dprNow = () => (DPR_FIX ? Math.min(DPR_FIX, devicePixelRatio || 1) : Math.min(dprMax(), dprCap));
renderer.setPixelRatio(dprNow());
const GEAR = [0, 1, 2].map((i) => ({ rod: (params.get('rod') || '').split(',')[params.get('rod')?.includes(',') ? i : i - ME], bob: (params.get('bob') || '').split(',')[params.get('bob')?.includes(',') ? i : i - ME] })); // ?rod=rod_whale&bob=bob_octo = 내 칸만 · 쉼표로 셋이면 칸마다 (낚시 아이템 시안)
const world = makeWorld(renderer, { me: ME, boss: params.get('boss'), gear: GEAR }); // 🍣 사장님 모습: 판마다 무작위 (?boss=a|b|c 면 고정)
const G = createGame({ world, me: ME, gear: GEAR });
// 이름표: 시안이라 계정 연결 전 — 나 = '나', CPU = 횟집 사장님 (칭호 자리 보기용)
world.setNames(G.names.map((n, i) => (i === ME ? '나' : n)), G.names.map((n, i) => (i === ME ? '' : '🍣 횟집')));
G.auto = params.get('auto') === '1';
G.preview = params.get('roulette') === '1'; // 🎰 룰렛 미리 보기: 사장님들도 아무거나 투표 (혼자 시안에서 룰렛을 보려고)
window.__bigfish = { G, TUNE, world };
// 😀 내 감정표현 4칸 (📸 기념사진 포즈): 시안은 기본 4개 · 주소 ?emote=v,heart,dance,angler (계정 연결 때 옷장 4칸으로)
if (params.get('emote')) G.mySlots = params.get('emote').split(',').map((k) => k.trim().replace(/^emote_/, '')).filter((k) => EMOTES[k]).slice(0, 4);
if (!G.mySlots.length) G.mySlots = ['v'];
const urlEmote = !!params.get('emote');
// 👤 계정 (광장에서 로그인한 그대로): 이름 · 꾸미기(몸·머리·얼굴) · 칭호 · 감정표현 4칸(📸 포즈). 손님은 시작 창 '내 이름' + 기본 몸 + 기본 4칸
const meName = () => (account.loggedIn ? account.nick : null);
const myLookNow = () => { if (!account.loggedIn) return null; const e = myEquip(); return { body: e.body, head: e.head, face: e.face, acc: e.acc, rod: e.rod, bob: e.bob }; }; // rod·bob = 🎣 낚싯대·찌 · acc = 악세사리(🦸 영웅 가면 등, 12/16 — 예전엔 안 넘어감)
const myTitleNow = () => (account.loggedIn ? titleText(myTitle(), account.player?.nemesis) : '');

const hud = document.getElementById('hud'), hg = hud.getContext('2d');
// 📱 노치·홈 막대 (quiet-mobile.md 9장): 광장 덮개(iframe) 안에선 env()가 0이라 바깥 창에서 잼 → 캔버스 SA + css --sa-*
function readSafe() {
  let doc = document; try { if (window.parent !== window) doc = window.parent.document; } catch { /* 다른 주소면 여기서 */ }
  const e = doc.createElement('div'); e.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; doc.body.append(e);
  const c = doc.defaultView.getComputedStyle(e); for (const [k, n] of [['t', 'Top'], ['r', 'Right'], ['b', 'Bottom'], ['l', 'Left']]) { SA[k] = parseFloat(c['padding' + n]) || 0; document.documentElement.style.setProperty('--sa-' + k, SA[k] + 'px'); }
  e.remove();
}
function resize() {
  const w = innerWidth, h = innerHeight, d = dprNow(), hd = quietM() ? Math.min(d < 1.25 ? 1.5 : 2, devicePixelRatio || 1) : Math.max(Math.min(1, devicePixelRatio || 1), d); // 글자 HUD는 1 아래로 안 내림 · 📱 작은 글자가 번지지 않게 1.5~2
  if (quietM()) readSafe();
  renderer.setPixelRatio(d);
  renderer.setSize(w, h, false);
  document.documentElement.style.setProperty('--qh-s', qS(w, h).toFixed(3));
  hud.width = w * hd; hud.height = h * hd; hg.setTransform(hd, 0, 0, hd, 0, 0);
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

// ── 시작·결과 창
const $ = (id) => document.getElementById(id);
// 🌙 조용한 모양: 창 안 글에서 그림 글자를 뺌 (글이 바뀔 때마다 부름). 예전 모양이면 아무것도 안 함
function tidy(...els) {
  if (!quiet()) return;
  for (const el of els) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { if (n.parentElement.closest('.v-sname, .awWho, .who, .crRow b, .seat, #polCap2')) continue; /* 사람 이름은 그대로 */ const t = n.data, a = t.replace(/(?![★◀▶])\p{Extended_Pictographic}\uFE0F? ?/gu, ''); if (a !== t) n.data = a; }
  }
}
const tierTxt = (t) => (t ? ' ' + (quiet() ? t.label : t.icon) : ''); // 🏆 → '월척'
if (quiet()) {
  tidy($('start'), $('fame'), $('lobby'), $('rejoin'), $('vote'), $('result'));
  $('lbCopy').textContent = '복사'; $('startMsg').innerHTML = $('startMsg').innerHTML.replace('(주황 테두리)', '(가운데)');
  if (quietM()) { $('gear').textContent = '숫자'; $('startMsg').innerHTML = "<b>내 칸</b>에 원이 오면, 줄어드는 원이 닿을 때 화면을 눌러요.<br><b>'!'</b>가 뜨면 넷을 세고 <b>다섯째 박에 한 방</b>. Perfect만 돼요.<br>2막부터 보라 띠는 꾹 눌렀다가 점선 끝에서 떼요.<br>3막 반격은 세 칸 모두 막아야 해요.<br>막마다 10초쯤 연습을 먼저 하고, 잡으면 돌아갈지 더 깊이 갈지 골라요."; } // 📱 짧게
  document.fonts?.load("700 40px 'Gowun Batang'", '출항제막연습잔잔한바다의거인황혼표류자최종전설이깨어난').catch(() => {}); // 캔버스 제목 글꼴 미리
}
let seed = params.get('seed') ? +params.get('seed') >>> 0 : null;
// 몇 막부터 (시안 테스트용, 사용자 12/5): 시작 창의 1막·2막·3막 단추 · 주소 ?act=2
let from = Math.min(2, Math.max(0, (+params.get('act') || 1) - 1));
function begin(sameSeed = false) {
  initSound(); setSoundOn(FISH_TUNE.sound); initAudio(); // initAudio = 감정표현 효과음(📸)
  const s = sameSeed && G.run ? G.run.seed : seed ?? ((Math.random() * 1e9) >>> 0);
  seed = null; // 주소의 씨앗은 첫 판만
  G.net = null; G.vid = null; G.solo = false; G.toL = G.toG = (x) => x; // 혼자 연습 (나 + 사장님 둘) — 업적 없음
  G.humans = [ME]; G.names = ['사장님', '나', '사장님'];
  G.names = ['사장님', meName() || '나', '사장님'];
  world.dressLanes(s, [ME], (x) => x, [, myLookNow()]); world.setNames(G.names, ['🍣 횟집', myTitleNow(), '🍣 횟집']); G.start(s, from);
  $('seedNow').textContent = s;
  $('start').classList.add('hide'); $('result').classList.add('hide');
}
$('go').addEventListener('click', () => begin());
for (const b of document.querySelectorAll('.actPick button')) b.addEventListener('click', () => { from = +b.dataset.a; syncAct(); });
const syncAct = () => { for (const b of document.querySelectorAll('.actPick button')) b.classList.toggle('on', +b.dataset.a === from); $('again').textContent = `같은 순서로 ${from + 1}막부터`; };
syncAct();
$('again').addEventListener('click', () => begin(true));
$('fresh').addEventListener('click', () => begin(false));
function showResult() {
  voyage.clear(); // 🌐 판이 끝남 → 다시 타기 안 물음
  if (G.plaza) toPlaza({ ev: 'done' });
  const r = G.result, s = r.stats;
  const got = r.caught.map((a) => REWARDS[a]).join(' · ');
  const soloNote = G.solo ? ' · 혼자 출항은 연습이라 명예의 전당에는 안 올라가요' : '';
  if (r.outcome === 'all') { $('rTitle').textContent = '🐋 세 막 모두 잡았다!'; $('rSub').textContent = `가져가는 것: ${got}${soloNote}`; }
  else if (r.outcome === 'kept') { $('rTitle').textContent = '🎣 들고 돌아왔다'; $('rSub').textContent = `가져가는 것: ${got}${soloNote}`; }
  else {
    $('rTitle').textContent = '💥 툭… 줄이 끊어졌다';
    $('rSub').textContent = `${r.lostAt + 1}막 시간 안에 못 끌어올렸어요 (수심 ${depthLabel(G.R.depth, G.R.need)}까지)` + (G.solo ? (r.lost.length && account.loggedIn ? ' · 앞 막까지 번 코인은 그대로 받아요' : '') : r.lost.length ? ` · 걸어 둔 ${r.lost.map((a) => REWARDS[a]).join(' ')}의 기록은 사라졌어요${G.net && account.loggedIn ? ' (코인은 그대로 받아요)' : ''}` : '');
  }
  showCoins();
  // 📸 기념사진 폴라로이드: 마지막에 잡은 물고기 + 크기·등급 · 날짜 · 같이 탄 사람 · 그 전에 잡은 것(방생)
  const cmTag = (a) => {
    const v = r.sizes[a]; if (!v) return '';
    const t = bfTierOfCm(a, v);
    return ` ${v}cm${tierTxt(t)}`;
  };
  const pol = $('polaroid');
  $('result').classList.toggle('pic', !!(r.photo && r.caught.length)); // 🌙 사진이 있으면 왼쪽 사진 · 오른쪽 글
  if (r.photo && r.caught.length) {
    const last = r.caught[r.caught.length - 1], d = new Date();
    $('polImg').src = r.photo;
    $('polCap').textContent = `${REWARDS[last]}${cmTag(last)}!`;
    $('polCap2').textContent = `${d.getMonth() + 1}/${d.getDate()} · ${G.names.join(' · ')}`;
    $('polCap3').textContent = r.caught.length > 1 ? `그 전에 잡은 것: ${r.caught.slice(0, -1).map((a) => REWARDS[a] + cmTag(a)).join(' · ')}` : '';
    tidy(pol);
    pol.dataset.cap = $('polCap').textContent; pol.dataset.cap2 = $('polCap2').textContent; pol.dataset.cap3 = $('polCap3').textContent;
    pol.classList.remove('hide'); pol.style.animation = 'none'; void pol.offsetWidth; pol.style.animation = '';
  } else pol.classList.add('hide');
  // 🎬 4단계 영화 엔딩 크레딧 (주연 · 선장 · 잡은 물고기 · 날짜)
  const d = new Date();
  const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const seatLabel = (g) => {
    const l = G.toL(g);
    return G.names[l] || seatNames[g] || '사장님';
  };
  const isHumanSeat = (g) => G.cur[g] !== 'b';
  const humanSeats = [0, 1, 2].filter(isHumanSeat);
  const castList = [...new Set(humanSeats.map(seatLabel))];
  if (G.solo) castList.push(ANGLER.name);
  if (humanSeats.length < 3) castList.push('횟집 사장님');
  let captainName = G.names[ME] || '선장';
  if (G.net) {
    const st = online.state();
    captainName = st.members?.find((m) => m.id === st.hostId)?.nick || captainName;
  }
  const fishCredits = r.caught.length
    ? r.caught.map((a) => `${REWARDS[a]}${cmTag(a)}`).join(' · ')
    : `${REWARDS[r.lostAt ?? r.act] || '대어'} (아쉽게 놓침)`;
  $('rCredits').innerHTML = `
    <div class="crHead">${quiet() ? '엔딩 크레딧' : '🎬 END CREDITS'}</div>
    <div class="crRow"><span>주연</span><b>${esc(castList.join(' · '))}</b></div>
    <div class="crRow"><span>선장</span><b>${esc(captainName)}</b></div>
    <div class="crRow"><span>출연 대어</span><b>${esc(quiet() ? plain(fishCredits) : fishCredits)}</b></div>
    <div class="crRow"><span>촬영일</span><b>${dateStr}</b></div>`;
  // 🏆 4단계 B급 어워드 6종 (기록이 있는 항목 위주로 깔끔하게 배정)
  const aw = r.award;
  const awardDefs = [
    ['🏆 오늘의 주연', aw?.bangP, (n) => `한 방 ${n}회`],
    ['🛟 최고의 구조대', aw?.covers, (n) => `나이스 커버 ${n}회`],
    ['📣 응원단장', aw?.boosts, (n) => `응원 ${n}회`],
    ['🌊 입수 장인', aw?.falls, (n) => `시원한 입수 ${n}회`],
    ['🎰 도박왕', aw?.goMax, (n) => (n >= 2 ? `더 깊이 ${n}연속!` : "'더 깊이' 승부사")],
    ['💪 연타왕', aw?.mash, (n) => `끌어올려 연타 ${n}번`],
  ];
  const awRows = [];
  for (const [title, arr, fmt] of awardDefs) {
    if (!Array.isArray(arr)) continue;
    const best = Math.max(0, ...arr);
    if (best <= 0) continue;
    let winners = [0, 1, 2].filter((g) => arr[g] === best);
    const humanWinners = winners.filter(isHumanSeat);
    if (humanWinners.length) winners = humanWinners;
    const names = [...new Set(winners.map(seatLabel))].join('·');
    awRows.push(`<div class="aw"><span class="awTitle">${title}</span><span class="awWho">${esc(names)} · ${fmt(best)}</span></div>`);
  }
  $('rAwards').innerHTML = awRows.join('');
  $('rAwards').classList.toggle('hide', awRows.length === 0);
  $('rStats').innerHTML = `
    <div><b>한 방</b> ${s.chances}번 기회 · <span class="p">Perfect ${s.bangP}</span> · <span class="g">Good ${s.bangG}</span> · <span class="m">놓침 ${s.bangM}</span></div>
    <div><b>버티기</b> <span class="p">Perfect ${s.P}</span> · <span class="g">Good ${s.G}</span> · <span class="m">휘청 ${s.M}</span></div>
    ${s.counters ? `<div><b>반격</b> ${s.counters}번 · <span class="g">다 막음 ${s.counters - (s.counterLost || 0)}</span> · <span class="m">밀림 ${s.counterLost || 0}</span></div>` : ''}
    <div class="seed">씨앗 ${r.seed} (같은 씨앗 = 같은 순서)</div>`;
  const on = !!G.net; // 🌐 온라인: 같은 배로 다시(대기실) · 혼자 연습 단추는 숨김
  for (const id of ['again', 'fresh']) $(id).classList.toggle('hide', on);
  document.querySelector('#result .actPick').classList.toggle('hide', on);
  $('toLobby').classList.toggle('hide', !on);
  $('toLobby').textContent = G.plaza ? '🏠 광장으로' : online.isHost() ? '⛵ 같은 배로 다시 (대기실)' : '⛵ 대기실로';
  tidy($('result'));
  $('result').classList.remove('hide');
}
// 💾 폴라로이드 통째 저장 (사용자 확정 12/5): 하얀 테두리 + 손글씨까지 한 장(png) — 휴대폰은 공유 창(갤러리 저장·카톡), PC는 내려받기
async function savePolaroid() {
  const pol = $('polaroid'), img = $('polImg'); if (!img.src) return;
  await document.fonts.load('700 40px Gaegu').catch(() => {});
  const W = 800, P = 40, S = W - P * 2, c = document.createElement('canvas'), x = c.getContext('2d');
  const lines = [[pol.dataset.cap, 58, '#2a2f3a'], [pol.dataset.cap2, 34, '#5b6475'], [pol.dataset.cap3, 28, '#8a91a0']].filter((l) => l[0]);
  c.width = W; c.height = P + S + 26 + lines.reduce((a, l) => a + l[1] * 1.25, 0) + 30;
  x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, W, c.height);
  x.filter = 'saturate(1.08) contrast(1.04) sepia(.08)'; x.drawImage(img, P, P, S, S); x.filter = 'none';
  x.textAlign = 'center'; x.textBaseline = 'top';
  let y = P + S + 26;
  for (const [t, sz, col] of lines) { x.font = `700 ${sz}px Gaegu, Jua, sans-serif`; x.fillStyle = col; x.fillText(t, W / 2, y, W - P * 2); y += sz * 1.25; }
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const d = new Date(), name = `대어잡이_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: '대어잡이 기념사진' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
$('polSave').addEventListener('click', savePolaroid);
// 📸 포즈 고르기 단추 (기념사진, 내 감정표현 4칸) — 키보드 1~4
function buildPose() {
  $('posePick').innerHTML = G.mySlots.map((k, i) => `<button type="button" data-k="${k}"><span class="emo">${EMOTES[k].emo || '😀'}</span><span>${EMOTES[k].name}</span><kbd>${i + 1}</kbd></button>`).join('');
  for (const b of document.querySelectorAll('#posePick button')) { b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('click', () => G.photoPick(b.dataset.k)); }
}
buildPose();
function syncPose() { const C = G.cine; $('posePick').classList.toggle('hide', !(G.mode === 'cine' && C?.kind === 'photo' && C.ph.open && C.ph.tp == null)); }
// ── 🌐 온라인: 방 코드 4자리로 2~3명이 한 배에 (bigfish.md 8-5, 사용자 확정 12/5 — 사람 2명 이상만 출항, 빈자리는 사장님)
const NICK_KEY = 'smash-nick';
$('nick').value = (() => { try { return localStorage.getItem(NICK_KEY) || ''; } catch { return ''; } })();
const myNick = () => { if (meName()) return meName(); const v = $('nick').value.trim().slice(0, 8) || '선원'; try { localStorage.setItem(NICK_KEY, v); } catch {} return v; };
let seatNames = {}, seatCrew = {}, curSeed = 0;
const online = createOnline({
  lobby: renderLobby,
  start: beginOnline,
  msg: (m) => G.recv(m),
  seat: (g, st, from) => G.setSeat(g, st, from),
  beatFor: (g) => G.beatFor(g),
  rejoinKey: () => G.rejoinKey(),
  selfOut: () => { G.release(); G.stop(); waitBar('🙈 탭을 비운 동안 내 칸은 빈칸(놓침)이에요'); },
  waiting: () => { G.stop(); for (const id of ['start', 'result', 'lobby', 'rejoin']) $(id).classList.add('hide'); if (G.plaza) toPlaza({ ev: 'rejoined' }); waitBar('🐋 다시 탔어요! <b>다음 막부터</b> 내 차례예요 · 잠깐 기다려요'); },
  resume: resumeOnline,
  over: (t, lobby) => {
    waitBar(null); G.stop(); voyage.clear();
    if (G.plaza) { online.leave(); return toPlaza({ ev: 'abort', why: '⛵ ' + (t || '이미 끝난 판이에요') }); }
    if (lobby) return;
    for (const id of ['result', 'lobby', 'rejoin']) $(id).classList.add('hide');
    $('startMsg').textContent = t; $('start').classList.remove('hide');
  },
  busy: (t) => { waitBar(null); voyage.clear(); if (online.busyHook) return online.busyHook(t); $('lobby').classList.add('hide'); $('startMsg').textContent = t; $('start').classList.remove('hide'); },
  error: (t) => (G.plaza ? (online.leave(), window.parent.postMessage({ smash: 'bf', ev: 'abort', why: '⛵ ' + t }, location.origin)) : toast(t)),
  toLobby: () => { clearTimeout(startT); waitBar(null); voyage.clear(); G.stop(); G.result = null; $('result').classList.add('hide'); renderLobby(online.state()); },
});
G.online = online;
$('mkRoom').addEventListener('click', () => { initSound(); online.create(myNick(), { look: myLookNow(), title: myTitleNow() }); $('start').classList.add('hide'); });
$('joinBtn').addEventListener('click', () => { const c = $('codeIn').value.trim(); if (c.length < 4) return toast('코드 4자리를 넣어요'); initSound(); online.join(c, myNick(), { look: myLookNow(), title: myTitleNow() }); $('start').classList.add('hide'); });
$('codeIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('joinBtn').click(); });
$('nick').addEventListener('keydown', (e) => e.stopPropagation());
$('lbLeave').addEventListener('click', () => { clearTimeout(startT); voyage.clear(); online.leave(); G.net = null; $('lobby').classList.add('hide'); $('start').classList.remove('hide'); });
$('lbGo').addEventListener('click', () => { if (!online.start({ seed: (Math.random() * 1e9) >>> 0, from, tune: JSON.stringify(TUNE), vid: newVid() })) toast('사람이 2명 이상이어야 출항해요'); });
$('lbCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(online.code); toast('코드를 복사했어요'); } catch { /* 안 됨 */ } });
$('toLobby').addEventListener('click', () => { if (G.plaza) return plazaBack(); online.toLobby(); });
function renderLobby(st) {
  if (!st.code) return;
  if (G.plaza) return; // 🐋 광장 배: 대기실 없이 바로 (광장 배 위가 대기실)
  if (st.playing) return; // 출항 중엔 대기실을 안 보임 (출항 3초 전 카운트는 beginOnline이)
  if (G.mode !== 'idle') return; // 판·결과 창 중엔 그대로 (선장이 '대기실로' 하면 toLobby)
  $('result').classList.add('hide'); $('start').classList.add('hide'); $('lobby').classList.remove('hide');
  $('lbCode').textContent = st.code;
  const byseat = {}; for (const m of st.members) if (st.seats[m.id] != null) byseat[st.seats[m.id]] = m;
  $('lbSeats').innerHTML = [0, 1, 2].map((s) => { const m = byseat[s]; return `<div class="seat${m ? ' on' : ''}${m?.id === st.me ? ' me' : ''}">${m ? `${quiet() ? '' : m.id === st.hostId ? '👑 ' : '🙋 '}${esc(m.nick)}${m.id === st.me ? ' (나)' : ''}${quiet() && m.id === st.hostId ? '<small>선장</small>' : ''}` : quiet() ? '빈자리 (사장님)' : '🍣 빈자리 (사장님)'}</div>`; }).join('');
  const n = Object.keys(byseat).length;
  $('lbGo').classList.toggle('hide', !st.isHost);
  $('lbGo').disabled = n < 2;
  queueMicrotask(() => tidy($('lbMsg')));
  $('lbMsg').innerHTML = (st.isHost ? (n < 2 ? '친구에게 코드를 알려 주세요 · <b>2명 이상</b>이면 출항할 수 있어요' : `${n}명 탔어요! 빈자리는 횟집 사장님이 채워요`) : st.synced ? '선장(👑)이 출항하면 시작해요' : '⏱️ 서버 시계 맞추는 중…') + (account.loggedIn ? `<br><small>🏆 막을 잡으면 업적·사장님 옷 → ${esc(account.nick)}</small>` : '<br><small>손님은 업적을 못 받아요 (광장에서 로그인하면 받아요)</small>') + (st.online ? '' : '<br><i>(서버 설정이 없는 곳이라 같은 브라우저 탭끼리만 돼요)</i>');
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 출항 소식(m)으로 판 준비: 선장의 숫자 · 내 자리 → 화면 가운데 · 이름·꾸미기 (출항 · 다시 타기 같이 씀)
function netSetup(m) {
  initSound(); setSoundOn(FISH_TUNE.sound); initAudio();
  if (m.tune) { const t = JSON.parse(m.tune); for (const k of Object.keys(t)) if (k in TUNE) TUNE[k] = t[k]; buildPanel(); } // 선장의 숫자 그대로
  if (G.plaza) { TUNE.cine = 1; TUNE.photo = 1; } // 🐋 광장 배: 출항·귀항 장면은 광장에서 보여 줌 (장면 시간은 그대로 써서 모두 같이)
  const my = online.mySeat ?? 1;
  G.toL = (g) => (g - my + 4) % 3; G.toG = (l) => (l + my + 2) % 3; // 내 자리 → 화면 가운데(1)
  G.net = { host: online.isHost, send: online.send, shared: online.shared, local: online.local };
  seatNames = m.names || {}; seatCrew = m.crew || {}; curSeed = m.seed;
  G.vid = m.vid || null; G.solo = !!m.solo;
  if (G.solo) { /* 🎣 혼자 배는 다시 탈 수 없음 (받아 줄 선원이 없음) */ } else if (G.plaza) toPlaza({ ev: 'voyage', code: online.code, id: online.id }); else voyage.save();
}
// 🌐 다시 탐: 선장이 보내 준 판 상태로 그 막부터 (사용자 확정 12/7 '다음 막부터')
function resumeOnline(m) {
  netSetup(m.start);
  for (const id of ['start', 'result', 'lobby', 'rejoin']) $(id).classList.add('hide');
  waitBar(null);
  G.resume({ ...m.game, at: online.local(m.game.at) });
  toast('🐋 다시 내 차례!');
}
function beginOnline(m) {
  netSetup(m);
  if (G.plaza) { plazaOutEnd = online.local(m.at) + G.CINE.out; G.plazaTick?.(); }
  if (G.vid) setTimeout(() => bfJoin(m.vid, guestKey).then((r) => { if (r.status !== 'ok') console.warn('[대어잡이] 배 타기(서버)', r.status); }), (online.mySeat ?? 0) * 1500); // 자리마다 1.5초씩 띄움(가짜 서버는 탭끼리 저장이 늦게 보여 겹칠 수 있어서 — 진짜 서버는 상관없음) · 🏆 서버에 '이 배 탔어요' (supabase/73)
  G.run = null; G.initSeats(m.seats);
  for (const id of ['start', 'result']) $(id).classList.add('hide');
  // ⛵ 출항 신호 3초 뒤 다 같이 시작 (모두 소식을 받을 시간) — 그동안 대기실에 3·2·1
  const t = online.local(m.at), tick = () => {
    const left = t - performance.now() / 1000;
    if (left > 0.05) { $('lbMsg').innerHTML = `⛵ <b>${Math.ceil(left)}</b>초 뒤 출항!`; tidy($('lbMsg')); $('lbGo').classList.add('hide'); startT = setTimeout(tick, Math.min(250, left * 1000)); return; }
    $('lobby').classList.add('hide');
    G.start(m.seed, m.from || 0, t);
    $('seedNow').textContent = m.seed;
  };
  clearTimeout(startT); tick();
}
let startT = 0;
// ── 🏆 막 클리어 업적 (supabase/73, 사용자 확정 12/5): 출항 때 선장이 배 번호(vid)를 정함 → 탄 사람마다 서버에 '탔어요'(손님도 사람 수에 셈)
//    막을 잡으면 각자 서버에 알림 → 서버가 사람 2명 이상·막 순서·시간·크기를 확인하고 업적 + 사장님 옷. 손님·혼자 연습은 없음
const guestKey = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const newVid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
// 로그인돼 있으면 이름 칸 = 계정 이름(못 바꿈) · 📸 포즈 = 옷장 감정표현 4칸 (비어 있으면 기본 4개, 주소 ?emote= 가 먼저)
autoLogin().then(() => {
  loadFame(); // 📏 명예의 전당 (로그인했으면 내 기록도)
  if (!account.loggedIn) return;
  $('nick').value = account.nick; $('nick').readOnly = true; $('nick').title = '광장에서 로그인한 이름';
  const mine = emoteSlots(myEquip()).filter(Boolean).map((id) => id.replace(/^emote_/, '')).filter((k) => EMOTES[k]);
  if (!urlEmote && mine.length) { G.mySlots = mine; buildPose(); }
  if (G.mode === 'idle') { world.dressLanes(0, [ME], (x) => x, [, myLookNow()]); world.setNames(['사장님', account.nick, '사장님'], ['🍣 횟집', myTitleNow(), '🍣 횟집']); }
});
// ── 📏 크기 명예의 전당 (supabase/74, 사용자 확정 12/6): 들고 돌아온 물고기만 · 배 하나 = 한 칸 · 크기 순 위 10칸 · 전체 기간
async function loadFame() {
  const f = await bfFame(), list = $('fameList'), mine = $('fameMine');
  if (!f) { list.innerHTML = '<li class="msg">명예의 전당을 불러오지 못했어요</li>'; mine.textContent = ''; return; }
  list.innerHTML = f.rows.length ? f.rows.map((r) => {
    const tier = bfTierOfCm(r.act - 1, r.cm);
    return `<li class="${r.me ? 'me' : ''}"><span class="no${r.rank <= 3 ? ' m' + r.rank : ''}">${r.rank}</span>`
      + `<span class="fish">${BIG_FISH[r.act - 1]?.title || '🐟'}${tierTxt(tier)} <small>· ${r.act}막</small></span><span class="cm">${r.cm}<small>cm</small></span>`
      + `<span class="who">${fameNames(r, esc)} · ${fameDate(r.at)}</span></li>`;
  }).join('')
    : '<li class="msg">아직 들고 돌아온 물고기가 없어요.<br>첫 번째 이름을 올려 보세요!</li>';
  const myTier = f.me ? bfTierOfCm(f.me.act - 1, f.me.cm) : null;
  mine.innerHTML = !account.loggedIn ? '로그인하면 이름을 올릴 수 있어요 (손님은 같이 타기만)'
    : f.me ? `내 최고 <b>${f.me.rank}위</b> · ${BIG_FISH[f.me.act - 1]?.title || ''} ${f.me.cm}cm${tierTxt(myTier)}` : '같이 잡고 선착장까지 들고 오면 올라가요';
  tidy(list, mine);
}
$('fameBtn').addEventListener('click', () => { $('fame').classList.add('open'); loadFame(); });
document.querySelector('#fame .close').addEventListener('click', () => $('fame').classList.remove('open'));
let clearP = Promise.resolve();
G.onCatch = (a, cm) => {
  if (!G.net || !G.vid || !account.loggedIn) return;
  clearP = bfClear(G.vid, a + 1, cm).then((r) => {
    for (const n of r.new || []) { const x = ACH[n.id]; if (x) toast(`🏆 업적 「${x.name}」 +${n.coins}코인${x.prize ? ` + 🎁 ${x.prize}` : ''}`, 4500); }
    if (r.status === 'order') toast('테스트로 중간 막부터 시작한 배라 업적은 안 나와요', 3500);
    else if (!['ok', 'done'].includes(r.status)) console.warn('[대어잡이] 막 클리어(서버)', r.status);
  });
};
// 💰 판마다 코인 (supabase/105, 사용자 확정 12/13): 결과 창 한 줄. 서버 답이 결과 창보다 늦으면 답이 올 때 다시 그림
let payRes = null; // null = 아직/해당 없음 · { status, pay }
const BONUS_NAME = { 20: '🏆 월척', 50: '🐋 대물', 100: '👑 괴물' };
function showCoins() {
  const el = $('rCoins'); if (!el) return;
  let h = '';
  if (G.net && !account.loggedIn) h = '<small>손님은 코인을 못 받아요 (광장에서 로그인하면 받아요)</small>';
  else if (payRes?.status === 'ok' && payRes.pay) {
    const p = payRes.pay;
    const why = (G.solo ? '혼자 출항 · ' : '') + (p.kind === 'lost' ? (p.act > 1 ? `${p.act - 1}막까지 번 코인 ${p.base}` : '출항 참여') : `${p.act}막 귀항 ${p.base}`) + (p.bonus ? ` + ${BONUS_NAME[p.bonus] || '크기'} 보너스 ${p.bonus}` : '');
    h = `💰 <b>+${p.coins}코인</b> <small>(${why})</small>`
      + (payRes.new || []).map((n) => (ACH[n.id] ? `<br>🏆 업적 「${esc(ACH[n.id].name)}」 +${n.coins}코인 · 칭호 [${esc(ACH[n.id].title)}]` : '')).join(''); // 106
  } else if (payRes?.status === 'alone') h = `<small>${G.solo ? '혼자 출항 코인은 아직 준비 중이에요' : '이 배는 코인이 나오지 않았어요'}</small>`;
  else if (payRes === 'wait') h = '<small>💰 코인 확인 중…</small>';
  el.innerHTML = h; tidy(el); el.classList.toggle('hide', !h);
}
const gotPay = (what) => (r) => {
  payRes = r;
  if (r.status !== 'ok') console.warn(`[대어잡이] ${what}(서버)`, r.status);
  for (const n of r.new || []) { const x = ACH[n.id]; if (x) toast(`🏆 업적 「${x.name}」 +${n.coins}코인`, 4500); } // 106 업적 8개
  if (G.mode === 'result') showCoins();
  return r;
};
let homeP = null; // 귀항 기록 약속 (140 포즈는 이 뒤에)
// 🏠 들고 돌아옴(🎣 돌아가기 · 3막까지 다 잡음) → 📏 크기 명예의 전당 (supabase/74) + 💰 귀항 코인 (105). 막 클리어 알림이 끝난 뒤에
G.onHome = (a) => {
  payRes = null; homeP = null;
  if (!G.net || !G.vid || !account.loggedIn) return;
  const vid = G.vid; payRes = 'wait';
  homeP = clearP.then(() => bfHome(vid, a + 1)).then(gotPay('들고 돌아옴'));
  homeP.then((r) => { if (r.status === 'ok') loadFame(); });
};
// 📸 기념사진 포즈 → 서버에 (140, 집 🐋 폴라로이드가 이 포즈로 다시 그림) — 귀항 기록(homeP)이 끝난 뒤에
G.onPose = (id) => {
  if (!G.net || !G.vid || !account.loggedIn || !homeP) return;
  const vid = G.vid;
  homeP.then((r) => r.status === 'ok' && bfPose(vid, id));
};
// 💥 줄이 끊김 → 💰 1막은 출항 참여, 2·3막은 앞 막까지 번 코인 그대로 (105·188)
G.onLost = (a) => {
  payRes = null;
  if (!G.net || !G.vid || !account.loggedIn) return;
  const vid = G.vid; payRes = 'wait';
  clearP.then(() => bfLost(vid, a + 1)).then(gotPay('줄 끊김'));
};
// ── 🐋 광장 배에서 왔을 때 (bigfish.md 8-7 ②, 사용자 확정 12/6): 주소 ?plaza=1&room=코드&host=1|0&n=선원 수&nick=이름
//  &solo=1 = 🎣 혼자 출항하기 (연습, bigfish.md 9장): 낚시 영감 + 횟집 사장님과 바로 출항
//  광장 배 위가 대기실 → 여기선 바로 방에 들어가 선장이 모두 모이면(또는 8초 뒤 2명 이상) 출항. 출항·귀항 장면은 광장(덮개 밖)이 보여 줌 —
//  장면이 바뀔 때마다 광장에 알림(postMessage 'bf': scene 'out'·'home'·null) · 결과 창 '🏠 광장으로' = back
const PLAZA = params.get('plaza') === '1' && window.parent !== window;
let plazaOutEnd = 0, plazaScene = 'wait', plazaSceneT = 0, warmS = 0, wasHid = false;
const toPlaza = (m) => { try { window.parent.postMessage({ smash: 'bf', ...m }, location.origin); } catch { /* 안 됨 */ } };
function plazaBack() { online.leave(); G.net = null; toPlaza({ ev: 'back' }); }
if (PLAZA) {
  G.plaza = true;
  G.CINE.home = 14; // 광장에서 배가 들어오는 시간 (항구 앞바다부터 + 4초 돌아 묶임, plazaCrew.js)
  G.CINE.out = 8; // 광장에서 배가 떠나는 장면 (+ 3초 카운트) — 🎬 카메라가 배 뒤 → 등대 옆 → 수평선까지 보도록 4.4초에서 늘림 (사용자 B안 12/7)
  for (const id of ['start', 'fame', 'gear']) $(id).style.display = 'none';
  document.querySelector('.tag')?.remove(); // 🧪 '시안' 딱지는 혼자 연습 페이지에만
  const code = params.get('room') || '', solo = params.get('solo') === '1', n = solo ? 1 : Math.min(3, Math.max(2, +params.get('n') || 2)), t0 = performance.now();
  const rejoinId = params.get('rejoin') || '';
  const abort = (why) => { online.leave(); toPlaza({ ev: 'abort', why }); };
  online.busyHook = abort;
  autoLogin().catch(() => {}).finally(() => {
    const nick = meName() || (params.get('nick') || '선원').slice(0, 8);
    if (rejoinId) {
      initSound(); setSoundOn(FISH_TUNE.sound); initAudio();
      waitBar('🐋 배를 찾는 중…');
      online.join(code, nick, { look: myLookNow(), title: myTitleNow() }, rejoinId);
      return; // 🔁 광장 배에서 다시 타기: 출항 기다리기 타이머 건너뜀
    }
    online.join(code, nick, { look: myLookNow(), title: myTitleNow() });
    const wait = setInterval(() => {
      if (online.playing) return clearInterval(wait);
      const st = online.state(), got = Object.keys(st.seats).length, el = performance.now() - t0;
      if (st.isHost && st.synced && (got >= n || (el > 8000 && got >= 2))) { clearInterval(wait); online.start({ seed: (Math.random() * 1e9) >>> 0, from: 0, tune: JSON.stringify(TUNE), vid: newVid(), ...(solo ? { solo: 1 } : {}) }); }
      else if (el > 20000) { clearInterval(wait); abort('⛵ 선원이 모이지 않아 출항을 못 했어요'); }
    }, 400);
  });
  // 장면 알림 (매 프레임 loop에서)
  G.plazaTick = () => {
    if (online.out) return; // 🌐 다시 타려고 기다리는 중 (광장 장면은 그대로)
    let sc = null, left = 0, fish = null, cm = null;
    const now = performance.now() / 1000;
    if (online.playing && G.mode === 'idle' && plazaOutEnd) { sc = 'out'; left = plazaOutEnd - now; } // 출항 3초 전 ~ 출항 장면
    else if (G.mode === 'cine' && G.cine?.kind === 'out') { sc = 'out'; left = plazaOutEnd - now; }
    else if (G.mode === 'cine' && G.cine?.kind === 'home') { sc = 'home'; left = G.CINE.home; fish = G.R?.caught ? BIG_FISH[G.R.a]?.id || null : null; cm = fish ? G.R.size || null : null; }
    else if (!online.playing && G.mode === 'idle') return; // 아직 출항 전
    if (sc === plazaScene) return;
    plazaScene = sc; plazaSceneT = now;
    toPlaza({ ev: 'scene', s: sc, left, fish, cm, bar: TUNE.cineBar }); // bar = 광장 장면에도 같은 검은 띠
  };
}

// ⚡ 광장 장면이 보이는 동안(출항 준비·출항·귀항) 덮개 뒤 대어잡이는 안 그림 (12/23 — 전엔 안 보이는데도 같이 그려 광장이 반토막 속도로 끊겼음)
//  출항 준비 때 셰이더를 뒤에서 준비하고 한 장만 미리 그려 둠 · 화면이 하얘질 때(끝나기 1초 전)부터 다시 그림
function behindPlaza() {
  if (!PLAZA || params.get('rejoin') && plazaScene === 'wait') return false;
  const now = performance.now() / 1000;
  if (plazaScene === 'wait') {
    if (warmS === 0) { warmS = 1; Promise.race([world.warm(), new Promise((r) => setTimeout(r, 3000))]).then(() => { warmS = 2; }); }
    if (warmS === 2) { warmS = 3; return false; }
    return true;
  }
  if (plazaScene === 'out') return now < plazaOutEnd - 0.9;
  if (plazaScene === 'home') return now > plazaSceneT + 0.9 && now < plazaSceneT + G.CINE.home - 1;
  return false;
}
// 🌐 칸마다 모습·이름표 (game.js가 자리 상태를 바꿀 때마다): 사람(h)·빈칸(e, 탭 숨김) = 그 사람 꾸미기 · 사장님(b) = 사장님
G.onHumans = () => {
  if (!G.net) return;
  const stL = (l) => G.cur[G.toG(l)], people = [0, 1, 2].filter((l) => stL(l) !== 'b');
  const crewOf = (l) => seatCrew[G.toG(l)] || {};
  world.dressLanes(curSeed, people, G.toG, [0, 1, 2].map((l) => crewOf(l).look || null), G.solo ? 'angler' : null); // 🎽 사람 칸 = 그 사람 꾸미기 (출항 때 받은 것)
  if (PLAZA && plazaScene === 'wait') world.warm(); // 갈아입은 옷도 미리
  G.names = [0, 1, 2].map((l) => (people.includes(l) ? (l === ME ? meName() || seatNames[G.toG(l)] || '나' : seatNames[G.toG(l)] || '선원') : G.solo && l === 0 ? ANGLER.name : '사장님'));
  world.setNames(G.names, G.names.map((_, l) => (stL(l) === 'e' ? '🙈 자리 비움' : people.includes(l) ? crewOf(l).title || '' : G.solo && l === 0 ? ANGLER.title : '🍣 횟집')));
};
// 🌐 선장: 다시 타는 사람의 막이 시작됨 → 판 상태를 보내 줌 · 그 전에 판이 끝나면 '끝났어요'
G.onRejoinStart = (gs, info) => { for (const g of gs) online.resumeTo(g, G.snapshot(info)); };
G.onRejoinOver = (gs) => { for (const g of gs) online.overTo(g); };

// 🎰 투표 단추 (내 칸 아래) — 키보드: ← 또는 1 = 돌아가기 · → 또는 2 = 더 깊이
for (const b of document.querySelectorAll('#vote button')) {
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', () => G.castVote(b.dataset.v));
}
// ⏭️ 연습 건너뛰기 (탁구 인트로와 같은 모양): 사람 모두 누르면 바로 진짜 막 · 점 = 누른 사람 수(CPU 안 셈)
$('skipBtn').addEventListener('pointerdown', (e) => e.stopPropagation());
$('skipBtn').addEventListener('click', () => G.skip());
function syncSkip() {
  const R = G.R, on = G.mode === 'play' && !!R?.tut && !R.done;
  $('skip').classList.toggle('hide', !on);
  if (!on) return;
  const n = G.humans.length, k = R.skips.size, mine = R.skips.has(ME);
  const key = `${n}/${k}/${mine}`; if ($('skip').dataset.k === key) return; $('skip').dataset.k = key;
  $('skipBtn').disabled = mine;
  $('skipBtn').innerHTML = mine ? '다른 사람 기다리는 중' : '건너뛰기 <span class="ar">▶▶</span>';
  $('skipDots').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('');
}
function syncVote() {
  const V = G.vote, on = !!V && (G.mode === 'vote' || G.mode === 'roulette');
  $('vote').classList.toggle('hide', !on);
  if (!on) { $('vote').dataset.k = ''; return; }
  const act = G.R?.a ?? 0, next = Math.min(2, act + 1);
  const cm = G.R?.size || 0, tier = cm ? bfTierOfCm(act, cm) : null;
  const now = performance.now() / 1000;
  const left = G.mode === 'vote' && !V.decided ? Math.max(0, Math.ceil(V.end - now)) : 0;
  const sp = V.spin, spinLane = sp && !V.decided ? sp.steps[Math.max(0, sp.k)] : -1, winLane = V.decided?.lane ?? -1;
  const vKey = `${G.mode}|${act}|${cm}|${left}|${V.votes.join(',')}|${spinLane}|${winLane}|${V.decided ? (V.decided.go ? 1 : 0) : -1}|${G.humans.join(',')}|${G.names.join(',')}`;
  if ($('vote').dataset.k === vKey) return;
  $('vote').dataset.k = vKey;

  const fishName = BIG_FISH[act]?.title || REWARDS[act] || '대어';
  $('vEyebrow').textContent = quiet() ? `${act + 1}막 끝` : `🎬 INTERMISSION · ${act + 1}막 완료`;
  if (V.decided) {
    $('vTitle').textContent = V.decided.go ? '🔥 묻고 더블로 간다!!' : V.decided.lane < 0 ? '⛵ 아무도 안 골라 귀항!' : '⛵ 안전하게 귀항한다!';
    $('vTimer').textContent = quiet() ? '' : '✓';
    $('vTimer').classList.remove('urgent');
  } else if (G.mode === 'roulette') {
    $('vTitle').textContent = '🎰 운명의 룰렛 회전 중…';
    $('vTimer').textContent = '🎰';
    $('vTimer').classList.remove('urgent');
  } else {
    $('vTitle').textContent = '다음 막으로 진행할까요?';
    $('vTimer').textContent = String(left);
    $('vTimer').classList.toggle('urgent', left >= 1 && left <= 3);
  }
  $('vCaught').textContent = cm ? `방금 잡은 대어 · ${fishName} ${cm}cm${tier ? ` ${tier.icon} ${tier.label}` : ''}` : `방금 잡은 대어 · ${fishName}`;
  $('vBackTag').textContent = cm ? `${fishName} ${cm}cm 기록 확정` : `${fishName} 기록 확정`;
  $('vNextTag').textContent = next === 1
    ? `다음 막 · 🐡 개복치 · ${at('bpm', 1)} BPM · 줄 풀림(꾹)`
    : `최종막 · 🏓 핑퐁 고래 · ${at('bpm', 2)} BPM · 3인 반격·폭풍`;
  $('vTazza').textContent = next === 2 ? '“여기까지 왔는데… 묻고 더블로 가!”' : '“신사답게 행동해… 더 깊은 바다로 간다.”';

  for (const b of document.querySelectorAll('#vote .v-card')) {
    const isGo = b.dataset.v === 'go';
    b.disabled = G.mode !== 'vote' || !!V.decided;
    const picked = V.decided ? (isGo === !!V.decided.go) : (V.votes[ME] === b.dataset.v);
    b.classList.toggle('on', picked);
    b.classList.toggle('dim', !!V.decided && !picked);
  }

  $('vCrew').innerHTML = [0, 1, 2].map((i) => {
    const cpu = i !== ME && !V.fakePick[i] && !G.humans.includes(i);
    const v = V.votes[i];
    const cls = ['v-slot', i === ME ? 'me' : '', cpu ? 'cpu' : '', v === 'back' ? 'pick-back' : v === 'go' ? 'pick-go' : '', i === spinLane ? 'spin' : '', i === winLane ? 'win' : ''].filter(Boolean).join(' ');
    const pickTxt = cpu ? '투표 안 함' : v === 'go' ? '🔥 더블!' : v === 'back' ? '⛵ 귀항' : '고르는 중…';
    const nm = esc(G.names[i] || (i === ME ? '나' : '사장님'));
    const meTag = i === ME ? '<em>나</em>' : '';
    const winTag = i === winLane ? '<span class="v-winTag">★ 확정!</span>' : '';
    return `<div class="${cls}">${winTag}<div class="v-sname">${nm}${meTag}</div><div class="v-spick">${pickTxt}</div></div>`;
  }).join('');
  tidy($('vote'));
}

// ── 조작: 스페이스 · 클릭/터치
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input')) return;
  if (G.mode === 'cine' && G.cine?.kind === 'photo' && G.cine.ph.open && /^[1-4]$/.test(e.key) && G.mySlots[+e.key - 1]) return G.photoPick(G.mySlots[+e.key - 1]);
  if (G.mode === 'vote' && !G.vote?.decided) {
    if (e.code === 'ArrowLeft' || e.key === '1') G.castVote('back');
    if (e.code === 'ArrowRight' || e.key === '2') G.castVote('go');
  }
  if (e.code === 'Space') {
    e.preventDefault(); if (e.repeat) return;
    if (G.mode === 'play') G.press();
    else if (G.mode === 'cine') G.skipCine();
    else if (G.mode === 'idle' && !$('start').classList.contains('hide')) begin();
  }
});
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (G.mode === 'play') G.press(); else if (G.mode === 'cine') G.skipCine(); else if (online.out) initSound(); });
// 떼기 (2막 줄 풀림: 꾹 누르다 끝 원에서 뗌) — 화면 밖에서 떼도 알게 창 전체에서 들음
addEventListener('keyup', (e) => { if (e.code === 'Space') G.release(); });
addEventListener('pointerup', () => G.release());
addEventListener('pointercancel', () => G.release());
addEventListener('blur', () => G.release());
// 탭을 떠나면 그 판은 멈춤 (박자가 어긋나니까) — 🌐 온라인은 판이 계속 감: 내 칸은 빈칸(놓침), 돌아오면 저절로 다시 타기 → 다음 막부터 나 (online.js)
//  12/13: 크롬·엣지는 창 크기를 바꿀 때 '숨김'을 잠깐 알려 줌 → 2초 넘게 계속 숨었을 때만 멈춤 (online.js HIDE_GRACE와 같음)
let hideT = 0;
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && online.out) waitBar('🐋 배로 돌아가는 중…');
  clearTimeout(hideT);
  if (document.hidden) hideT = setTimeout(() => {
    if (document.hidden && !G.net && (G.mode === 'play' || G.mode === 'vote' || G.mode === 'roulette' || G.mode === 'cine')) { G.stop(); $('startMsg').textContent = '탭을 떠나서 판을 멈췄어요. 다시 시작해요!'; $('start').classList.remove('hide'); }
  }, 2000);
});

// ── 그리기 루프
let last = 0;
const perf = { sum: 0, n: 0, good: 0, calm: 0, locked: false };
function autoDpr(ft) {
  if (!DPR_AUTO || document.hidden || ft <= 0 || ft > 1000) return; // 탭 숨김·멈춤 뒤 긴 틈(1초+)은 안 셈
  perf.sum += ft; perf.n++;
  if (perf.sum < 2000) return;
  const avg = perf.sum / perf.n; perf.sum = 0; perf.n = 0;
  if (perf.calm > 0) { perf.calm--; return; } // 바꾼 뒤 2칸(4초)은 지켜보기만
  const cur = dprNow();
  if (avg > 22 && cur > DPR_STEPS.at(-1) + 0.01) { // 45장/초 아래 → 한 단계 낮춤
    dprCap = DPR_STEPS.find((d) => d < cur - 0.01) ?? DPR_STEPS.at(-1);
    if (perf.good >= 5) perf.locked = true; // 올렸다가 다시 버벅이면 더는 안 올림
    perf.good = 0; perf.calm = 2; resize(); console.info('[bigfish] 화면 선명도 낮춤 →', dprNow(), `(평균 ${avg.toFixed(1)}ms)`);
  } else if (avg < 17.5 && dprCap < 9 && !perf.locked) { // 매끄러움이 10초 이어지면 한 단계 올림
    if (++perf.good < 5) return;
    const up = [...DPR_STEPS].reverse().find((d) => d > cur + 0.01);
    dprCap = !up || up >= dprMax() ? 9 : up; perf.calm = 2; resize(); console.info('[bigfish] 화면 선명도 올림 →', dprNow());
  } else perf.good = 0;
}
renderer.setAnimationLoop((ms) => {
  const hid = behindPlaza();
  if (hid) { perf.sum = perf.n = 0; perf.calm = 1; } else if (last && !wasHid) autoDpr(ms - last); // 안 그리는 동안은 선명도도 안 바꿈
  wasHid = hid;
  const rdt = last ? Math.max(0, Math.min(0.05, (ms - last) / 1000)) : 0; last = ms;
  const dt = G.frame(rdt);
  if (G.mode === 'result' && $('result').classList.contains('hide')) showResult();
  syncVote(); syncSkip(); syncPose(); G.plazaTick?.();
  const live = G.mode === 'play' && G.R && !G.R.done;
  const actTheme = G.mode === 'cine' && G.cine?.kind === 'out' ? (G.run?.from ?? 0) : (G.R?.a ?? 0);
  // 💥 실패(줄 끊김) 컷: 천천히 저채도/흑백으로 (어둡게 하지 않고 채도만 빼기!)
  if (G.mode === 'cine' && G.cine?.kind === 'fail') {
    const ft = Math.max(0, performance.now() / 1000 - G.cine.t0);
    const sat = Math.max(0.08, 1 - Math.min(1, Math.max(0, (ft - 0.2) / 1.15)) * 0.92);
    canvas.style.filter = `saturate(${sat.toFixed(2)})`;
  } else if (canvas.style.filter) canvas.style.filter = '';
  world.update(dt, { act: actTheme, focusLane: live ? (G.R.focusLane ?? -1) : -1, spikeStep: live ? (G.R.spikeStep ?? -1) : -1, counterWarn: live ? !!G.R.counterWarn : false, spb: G.R?.sch?.spb ?? 0.5, depth: G.R ? (G.R.depth * 3) / G.R.need : 0, pulse: G.R?.pulse ?? 0, accent: G.R?.accent, hype: G.R?.hypeV ?? 0, mist: G.R?.fogV ?? 0, beat: live ? G.R.lastBeat : null });
  if (hid) return;
  world.render(innerWidth, innerHeight);
  drawHud(hg, innerWidth, innerHeight, G, world);
});

// ── ⚙️ 난이도 숫자 (tune.js TUNE) — 바꾸면 바로 적용. 순서표가 바뀌는 값(빠르기·곡 길이·간격·CPU)은 같은 씨앗으로 새 판
const panel = $('panel');
$('gear').addEventListener('click', () => panel.classList.toggle('open'));
for (const el of [panel, $('gear')]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
function buildPanel() {
  const rows = Object.entries(TUNE_INFO).map(([k, [name, unit]]) => {
    const per = PER_ACT.includes(k);
    const v = (a) => (Array.isArray(TUNE[k]) ? TUNE[k][a] : TUNE[k]);
    const box = (a) => `<input type="number" step="any" data-k="${k}" ${a !== null ? `data-a="${a}"` : ''} value="${a === null ? TUNE[k] : v(a)}" title="${a !== null ? `${a + 1}막` : ''}">`;
    const changed = JSON.stringify(TUNE[k]) !== JSON.stringify(DEFAULTS[k]);
    return `<div class="row${changed ? ' changed' : ''}"><label>${name}${unit ? ` <i>${unit}</i>` : ''}${SCHED_KEYS.includes(k) ? ' <i>↻</i>' : ''}</label><span>${per ? [0, 1, 2].map(box).join('') : box(null)}</span></div>`;
  });
  $('tuneRows').innerHTML = `<div class="row head"><label></label><span>${['1막', '2막', '3막'].map((x) => `<em>${x}</em>`).join('')}</span></div>` + rows.join('');
  $('voiceNote').textContent = hasVoice() ? '' : '(이 브라우저엔 한국어 목소리가 없어 똑딱 소리만)';
}
buildPanel();
panel.addEventListener('change', (e) => {
  const inp = e.target.closest('input[data-k]'); if (!inp) return;
  const k = inp.dataset.k;
  setTune(k, inp.value, inp.dataset.a !== undefined ? +inp.dataset.a : null);
  history.replaceState(null, '', location.pathname + (toUrl() ? '?' + toUrl() : ''));
  buildPanel();
  if (SCHED_KEYS.includes(k) && G.mode === 'play') { G.startAct(G.R.a, k === 'tut' ? !!TUNE.tut : G.R.tut); toast('순서가 바뀌는 값이라 이 막을 같은 씨앗으로 다시!'); }
});
$('reset').addEventListener('click', () => {
  for (const k of Object.keys(DEFAULTS)) TUNE[k] = JSON.parse(JSON.stringify(DEFAULTS[k]));
  history.replaceState(null, '', location.pathname); buildPanel();
  if (G.mode === 'play') G.startAct(G.R.a, G.R.tut);
});
$('rouletteBtn').addEventListener('click', () => { G.preview = !G.preview; syncPreview(); });
const syncPreview = () => { $('rouletteBtn').textContent = G.preview ? '🎰 룰렛 미리 보기: 켬' : '🎰 룰렛 미리 보기: 끔'; };
syncPreview();
$('copyUrl').addEventListener('click', async () => {
  const url = location.origin + location.pathname + (toUrl() ? '?' + toUrl() : '');
  try { await navigator.clipboard.writeText(url); toast('주소를 복사했어요 — 이 숫자 그대로 열려요'); } catch { prompt('이 주소를 복사하세요', url); }
});
$('soundBtn').addEventListener('click', () => { FISH_TUNE.sound = !FISH_TUNE.sound; initSound(); setSoundOn(FISH_TUNE.sound); $('soundBtn').textContent = FISH_TUNE.sound ? '🔊 소리 켬' : '🔇 소리 끔'; });
let toastT = 0;
function toast(msg, ms = 2200) { const t = $('toast'); t.textContent = quiet() ? plain(msg) : msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

// ── 🌐 다시 타기 (사용자 확정 12/7, bigfish.md 8-5): 이 컴퓨터가 탔던 배를 기억 → 새로고침·창 닫음 뒤 '다시 타시겠어요?'
//    판이 끝날 때까지 탈 수 있음 (판이 끝나면 지움). 광장 배는 plazaCrew.js가 기억·창을 맡음
$('waitBar').addEventListener('pointerdown', (e) => e.stopPropagation());
$('waitBar').addEventListener('click', (e) => {
  if (!e.target.closest('button[data-out]') || !G.plaza) return;
  waitBar(null); online.leave(); G.net = null; toPlaza({ ev: 'abort', why: '🏠 광장으로 돌아왔어요' });
});
function waitBar(html) {
  const b = $('waitBar');
  b.classList.toggle('hide', !html);
  if (html) { b.innerHTML = `<span>${html}</span>` + (G.plaza ? '<button type="button" data-out="1">🏠 광장으로</button>' : ''); tidy(b); }
}
const voyage = {
  KEY: 'bf-voyage',
  // 탭(sessionStorage, 새로고침에도 남음) + 컴퓨터(localStorage, 창을 닫아도 남음) 두 곳에 — 같은 브라우저 탭끼리 시험할 때 탭마다 제 것을 먼저
  save() { const v = JSON.stringify({ code: online.code, id: online.id, nick: myNick(), t: Date.now() }); for (const st of [sessionStorage, localStorage]) try { st.setItem(this.KEY, v); } catch { /* 안 됨 */ } },
  load() { for (const st of [sessionStorage, localStorage]) try { const v = JSON.parse(st.getItem(this.KEY) || 'null'); if (v) return v; } catch { /* 안 됨 */ } return null; },
  clear() { for (const st of [sessionStorage, localStorage]) try { st.removeItem(this.KEY); } catch { /* 안 됨 */ } },
};
setInterval(() => { if (!G.plaza && online.playing && G.net && G.mode !== 'result') voyage.save(); }, 5000); // 탄 동안 '아직 탔어요' 시각을 새로
{
  const v = !PLAZA && voyage.load();
  if (v && v.code && Date.now() - v.t < 10 * 60 * 1000) {
    $('start').classList.add('hide'); $('rejoin').classList.remove('hide');
    $('rjMsg').innerHTML = `배 코드 <b>${esc(v.code)}</b> · 아직 바다에 있으면<br><b>다음 막부터</b> 다시 같이 해요 (그동안은 사장님이 대신)`;
    $('rjGo').addEventListener('click', () => { initSound(); $('rejoin').classList.add('hide'); waitBar('🐋 배를 찾는 중…'); online.join(v.code, v.nick, { look: myLookNow(), title: myTitleNow() }, v.id); });
    $('rjNo').addEventListener('click', () => { voyage.clear(); $('rejoin').classList.add('hide'); $('start').classList.remove('hide'); });
  } else if (v) voyage.clear();
}

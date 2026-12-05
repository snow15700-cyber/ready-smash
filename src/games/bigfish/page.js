// 🐋 대어잡이 1단계 시안 페이지 (bigfish.html) — 나 + CPU 2(횟집 사장님), 광장·서버·온라인 연결 없음
// 조작: 스페이스 또는 화면 클릭(휴대폰은 터치) 하나. ⚙️ = 난이도 숫자(tune.js TUNE)를 바로 바꿔 보기 · 주소로도(?bpm=110&shrink=3)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { DEFAULTS, PER_ACT, TUNE, TUNE_INFO, readUrl, setTune, toUrl } from './tune.js';
import { REWARDS, SCHED_KEYS, createGame, depthLabel } from './game.js';
import { makeWorld } from './world.js';
import { drawHud } from './hud.js';
import { initSound, setSoundOn } from '../fishing/sound.js';
import { TUNE as FISH_TUNE } from '../fishing/data.js';
import { openSyncCal } from '../fishing/syncCal.js';
import { hasVoice } from './sound.js';
import { initAudio } from '../../audio.js';
import { EMOTES } from '../../emotes.js';

const params = new URLSearchParams(location.search);
readUrl();
const ME = 1; // 내 칸 = 가운데

// ── 3D
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const world = makeWorld(renderer, { me: ME, boss: params.get('boss') }); // 🍣 사장님 모습: 판마다 무작위 (?boss=a|b|c 면 고정)
const G = createGame({ world, me: ME });
// 이름표: 시안이라 계정 연결 전 — 나 = '나', CPU = 횟집 사장님 (칭호 자리 보기용)
world.setNames(G.names.map((n, i) => (i === ME ? '나' : n)), G.names.map((n, i) => (i === ME ? '' : '🍣 횟집')));
G.auto = params.get('auto') === '1';
G.preview = params.get('roulette') === '1'; // 🎰 룰렛 미리 보기: 사장님들도 아무거나 투표 (혼자 시안에서 룰렛을 보려고)
window.__bigfish = { G, TUNE, world };
// 😀 내 감정표현 4칸 (📸 기념사진 포즈): 시안은 기본 4개 · 주소 ?emote=v,heart,dance,angler (계정 연결 때 옷장 4칸으로)
if (params.get('emote')) G.mySlots = params.get('emote').split(',').map((k) => k.trim().replace(/^emote_/, '')).filter((k) => EMOTES[k]).slice(0, 4);
if (!G.mySlots.length) G.mySlots = ['v'];

const hud = document.getElementById('hud'), hg = hud.getContext('2d');
function resize() {
  const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio);
  renderer.setSize(w, h, false);
  hud.width = w * d; hud.height = h * d; hg.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize); resize();

// ── 시작·결과 창
const $ = (id) => document.getElementById(id);
let seed = params.get('seed') ? +params.get('seed') >>> 0 : null;
// 몇 막부터 (시안 테스트용, 사용자 12/5): 시작 창의 1막·2막·3막 단추 · 주소 ?act=2
let from = Math.min(2, Math.max(0, (+params.get('act') || 1) - 1));
function begin(sameSeed = false) {
  initSound(); setSoundOn(FISH_TUNE.sound); initAudio(); // initAudio = 감정표현 효과음(📸)
  const s = sameSeed && G.run ? G.run.seed : seed ?? ((Math.random() * 1e9) >>> 0);
  seed = null; // 주소의 씨앗은 첫 판만
  world.dressBosses(s); G.start(s, from);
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
  const r = G.result, s = r.stats;
  const got = r.caught.map((a) => REWARDS[a]).join(' · ');
  if (r.outcome === 'all') { $('rTitle').textContent = '🐋 세 막 모두 잡았다!'; $('rSub').textContent = `가져가는 것: ${got}`; }
  else if (r.outcome === 'kept') { $('rTitle').textContent = '🎣 들고 돌아왔다'; $('rSub').textContent = `가져가는 것: ${got}`; }
  else {
    $('rTitle').textContent = '💥 툭… 줄이 끊어졌다';
    $('rSub').textContent = `${r.lostAt + 1}막 시간 안에 못 끌어올렸어요 (수심 ${depthLabel(G.R.depth, G.R.need)}까지)` + (r.lost.length ? ` · 걸어 둔 ${r.lost.map((a) => REWARDS[a]).join(' ')}까지 전부 잃었어요` : '');
  }
  // 📸 기념사진 폴라로이드: 마지막에 잡은 물고기 + 크기 · 날짜 · 같이 탄 사람 · 그 전에 잡은 것(방생)
  const pol = $('polaroid');
  if (r.photo && r.caught.length) {
    const last = r.caught[r.caught.length - 1], d = new Date(), cm = (a) => (r.sizes[a] ? ` ${r.sizes[a]}cm` : '');
    $('polImg').src = r.photo;
    $('polCap').textContent = `${REWARDS[last]}${cm(last)}!`;
    $('polCap2').textContent = `${d.getMonth() + 1}/${d.getDate()} · ${G.names.map((n, i) => (i === ME ? '나' : n)).join(' · ')}`;
    $('polCap3').textContent = r.caught.length > 1 ? `그 전에 잡은 것: ${r.caught.slice(0, -1).map((a) => REWARDS[a] + cm(a)).join(' · ')}` : '';
    pol.dataset.cap = $('polCap').textContent; pol.dataset.cap2 = $('polCap2').textContent; pol.dataset.cap3 = $('polCap3').textContent;
    pol.classList.remove('hide'); pol.style.animation = 'none'; void pol.offsetWidth; pol.style.animation = '';
  } else pol.classList.add('hide');
  $('rStats').innerHTML = `
    <div><b>한 방</b> ${s.chances}번 기회 · <span class="p">Perfect ${s.bangP}</span> · <span class="g">Good ${s.bangG}</span> · <span class="m">놓침 ${s.bangM}</span></div>
    <div><b>버티기</b> <span class="p">Perfect ${s.P}</span> · <span class="g">Good ${s.G}</span> · <span class="m">휘청 ${s.M}</span></div>
    ${s.counters ? `<div><b>반격</b> ${s.counters}번 · <span class="g">다 막음 ${s.counters - (s.counterLost || 0)}</span> · <span class="m">밀림 ${s.counterLost || 0}</span></div>` : ''}
    <div class="seed">씨앗 ${r.seed} (같은 씨앗 = 같은 순서)</div>`;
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
  $('posePick').innerHTML = G.mySlots.map((k, i) => `<button type="button" data-k="${k}"><span class="emo">${EMOTES[k].emo || '😀'}</span>${EMOTES[k].name}<kbd>${i + 1}</kbd></button>`).join('');
  for (const b of document.querySelectorAll('#posePick button')) { b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('click', () => G.photoPick(b.dataset.k)); }
}
buildPose();
function syncPose() { const C = G.cine; $('posePick').classList.toggle('hide', !(G.mode === 'cine' && C?.kind === 'photo' && C.ph.open && C.ph.tp == null)); }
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
  const on = G.mode === 'vote' && !G.vote?.decided;
  $('vote').classList.toggle('hide', !on);
  if (on) for (const b of document.querySelectorAll('#vote button')) b.classList.toggle('on', G.vote.votes[ME] === b.dataset.v);
}

// ── 조작: 스페이스 · 클릭/터치
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input')) return;
  if (G.mode === 'cine' && G.cine?.kind === 'photo' && G.cine.ph.open && /^[1-4]$/.test(e.key) && G.mySlots[+e.key - 1]) return G.photoPick(G.mySlots[+e.key - 1]);
  if (G.mode === 'vote') {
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
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (G.mode === 'play') G.press(); else if (G.mode === 'cine') G.skipCine(); });
// 떼기 (2막 줄 풀림: 꾹 누르다 끝 원에서 뗌) — 화면 밖에서 떼도 알게 창 전체에서 들음
addEventListener('keyup', (e) => { if (e.code === 'Space') G.release(); });
addEventListener('pointerup', () => G.release());
addEventListener('pointercancel', () => G.release());
addEventListener('blur', () => G.release());
// 탭을 떠나면 그 판은 멈춤 (박자가 어긋나니까 — 온라인에서는 CPU가 이어받을 예정, 문서 6장)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (G.mode === 'play' || G.mode === 'vote' || G.mode === 'roulette' || G.mode === 'cine')) { G.stop(); $('startMsg').textContent = '탭을 떠나서 판을 멈췄어요. 다시 시작해요!'; $('start').classList.remove('hide'); }
});

// ── 그리기 루프
let last = performance.now();
renderer.setAnimationLoop((ms) => {
  const rdt = Math.min(0.05, (ms - last) / 1000); last = ms;
  const dt = G.frame(rdt);
  if (G.mode === 'result' && $('result').classList.contains('hide')) showResult();
  syncVote(); syncSkip(); syncPose();
  const live = G.mode === 'play' && G.R && !G.R.done;
  world.update(dt, { depth: G.R ? (G.R.depth * 3) / G.R.need : 0, pulse: G.R?.pulse ?? 0, accent: G.R?.accent, hype: G.R?.hypeV ?? 0, mist: G.R?.fogV ?? 0, beat: live ? G.R.lastBeat : null });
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
$('syncBtn').addEventListener('click', () => { if (G.mode !== 'play') openSyncCal(); else toast('판이 끝난 뒤에 열 수 있어요'); });
$('soundBtn').addEventListener('click', () => { FISH_TUNE.sound = !FISH_TUNE.sound; initSound(); setSoundOn(FISH_TUNE.sound); $('soundBtn').textContent = FISH_TUNE.sound ? '🔊 소리 켬' : '🔇 소리 끔'; });
let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

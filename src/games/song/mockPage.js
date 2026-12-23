// 🎼 심해 합주 1단계 노래 시안 (song-mock.html, docs/dev/bigfish-song.md): 듣기만 — 판정 없음
//  · 파트 네 개(드럼·베이스·멜로디·반주)를 같은 순간에 틀고, 파트마다 크기만 0/1로 → '놓치면 그 악기만 사라짐'이 어떤 느낌인지
//  · A·B는 길이가 똑같아서 듣는 도중에 바꿔도 같은 자리에서 이어짐
//  · 소리·시각표(public/song/)는 scripts/song/render.py가 만듦
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';

const $ = (id) => document.getElementById(id);
const PARTS = ['drums', 'bass', 'melody'], ALL = [...PARTS, 'back'];
const COLOR = { drums: '#ff6b5e', bass: '#5aa2ff', melody: '#ffd166' };
const FALL = 2.2; // 노트가 하늘 꼭대기에서 수면까지 내려오는 시간(초)
const LEAD = 0.08;

const on = { drums: true, bass: true, melody: true, back: true };
let ver = 'a', ac = null, out = null, score = null, bufs = {}, nodes = null, playing = false, t0 = 0, at = 0, sim = false, token = 0;
const holes = { drums: 0, bass: 0, melody: 0 }; // 놓친 흉내: 이 시각(노래 초)까지 꺼짐
const cursor = { drums: 0, bass: 0, melody: 0 };

function audio() {
  if (ac) return ac;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createDynamicsCompressor(); // 네 파트를 더했을 때 넘치지 않게 하는 안전장치
  out.threshold.value = -3; out.ratio.value = 12; out.attack.value = 0.002; out.release.value = 0.1; out.knee.value = 2;
  out.connect(ac.destination);
  return ac;
}
const now = () => (playing ? Math.max(0, ac.currentTime - t0) : at);

const waits = {};
function load(v) { // 편곡 하나(파일 4개) 받기 — 고른 것만
  return (waits[v] ??= Promise.all(ALL.map(async (p) => {
    const r = await fetch(`/song/${v}-${p}.mp3`); if (!r.ok) throw new Error(`${p} ${r.status}`);
    return [p, await audio().decodeAudioData(await r.arrayBuffer())];
  })).then((x) => { bufs[v] = Object.fromEntries(x); }).catch((e) => { delete waits[v]; throw e; }));
}

const gainOf = (p, t) => (on[p] && !(sim && holes[p] > t) ? 1 : 0);
function stopNodes() {
  if (!nodes) return;
  for (const { s, g } of Object.values(nodes)) { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, 0.01); s.stop(ac.currentTime + 0.08); }
  nodes = null;
}
function start(from) {
  stopNodes();
  const when = ac.currentTime + LEAD;
  t0 = when - from; nodes = {};
  for (const p of ALL) {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = bufs[ver][p]; g.gain.value = gainOf(p, from); s.connect(g); g.connect(out); s.start(when, from);
    nodes[p] = { s, g, v: g.gain.value };
  }
  playing = true;
  for (const p of PARTS) { holes[p] = 0; cursor[p] = score[p].findIndex((n) => n[0] >= from); if (cursor[p] < 0) cursor[p] = score[p].length; }
}
function applyGains(t) {
  if (!nodes) return;
  for (const p of ALL) { const v = gainOf(p, t); if (nodes[p].v !== v) { nodes[p].v = v; nodes[p].g.gain.setTargetAtTime(v, ac.currentTime, v ? 0.006 : 0.03); } }
}

async function play() {
  if (playing) { at = now(); stopNodes(); playing = false; return ui(); }
  audio(); const my = ++token;
  $('play').disabled = true; $('play').textContent = '불러오는 중';
  try { await ac.resume(); await load(ver); } catch (e) { console.error(e); $('msg').textContent = '소리 파일을 못 받았어요. 새로고침해 주세요.'; $('play').disabled = false; return ui(); }
  if (my !== token) return;
  $('play').disabled = false; $('msg').textContent = '';
  if (at >= score.length - 0.2) at = 0;
  start(at); ui();
}
async function setVer(v) {
  if (v === ver) return;
  ver = v; ui();
  if (!playing) return;
  $('msg').textContent = '다른 편곡을 불러오는 중';
  try { await load(v); } catch (e) { console.error(e); $('msg').textContent = '소리 파일을 못 받았어요. 새로고침해 주세요.'; return; }
  $('msg').textContent = '';
  if (ver === v && playing) start(now());
}
function seek(t) { at = t; if (playing) start(t); ui(); }
function toggle(p) { on[p] = !on[p]; applyGains(now()); ui(); }

function ui() {
  $('play').textContent = playing ? '멈추기' : '듣기';
  for (const b of document.querySelectorAll('.ver button')) b.setAttribute('aria-pressed', b.dataset.v === ver);
  for (const b of document.querySelectorAll('#parts button')) { b.setAttribute('aria-pressed', on[b.dataset.p]); b.querySelector('small').textContent = on[b.dataset.p] ? '켜짐' : '꺼짐'; }
  $('sim').setAttribute('aria-pressed', sim); $('back').setAttribute('aria-pressed', on.back);
}

// ── 하늘: 파트마다 한 칸, 그 파트의 진짜 음이 별똥별처럼 떨어짐 (나중 게임 노트가 아니라 악보 그대로)
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, H = 0, D = 1;
new ResizeObserver(() => { const r = cv.getBoundingClientRect(); D = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * D; cv.height = H * D; }).observe(cv);
const lanes = { drums: (n) => ({ 36: 0.5, 38: 0.3, 37: 0.3, 39: 0.3 }[n[1]] ?? (n[1] === 42 || n[1] === 46 || n[1] === 51 || n[1] === 54 ? 0.78 : 0.14)), bass: (n) => 0.14 + ((n[2] - 30) / 20) * 0.72, melody: (n) => 0.1 + ((n[2] - 47) / 23) * 0.8 };
const small = (n) => [42, 46, 51, 54].includes(n[1]); // 하이햇 같은 잔소리는 작은 점
const splash = [];
function draw(t, dt) {
  g.setTransform(D, 0, 0, D, 0, 0);
  const sea = H * 0.86, sky = g.createLinearGradient(0, 0, 0, sea);
  sky.addColorStop(0, '#14305c'); sky.addColorStop(1, '#4a7bb8'); g.fillStyle = sky; g.fillRect(0, 0, W, sea);
  g.fillStyle = '#0f2a52'; g.fillRect(0, sea, W, H - sea);
  const cw = Math.min(300, W / 3), x0 = (W - cw * 3) / 2;
  PARTS.forEach((p, i) => {
    const x = x0 + cw * i, live = gainOf(p, t), notes = score[p];
    g.fillStyle = COLOR[p]; g.globalAlpha = live ? 0.9 : 0.25; g.fillRect(x + 8, sea - 2, cw - 16, 4);
    for (let k = firstAfter(notes, t); k < notes.length && notes[k][0] < t + FALL; k++) {
      const n = notes[k], q = 1 - (n[0] - t) / FALL, y = q * sea, nx = x + 14 + lanes[p](n) * (cw - 28), r = p === 'drums' && small(n) ? 2.5 : 6;
      g.globalAlpha = (live ? 1 : 0.3) * Math.min(1, q * 4);
      g.beginPath(); g.arc(nx, y, r, 0, 7); g.fill();
      g.globalAlpha *= 0.35; g.fillRect(nx - r * 0.35, y - r * 5, r * 0.7, r * 5);
    }
    if (playing) for (; cursor[p] < notes.length && notes[cursor[p]][0] <= t; cursor[p]++) { // 수면에 닿음 → 물보라 · 놓치는 흉내
      const n = notes[cursor[p]];
      if (sim && holes[p] <= t && Math.random() < (p === 'drums' ? 0.022 : 0.05)) holes[p] = t + 0.35 + Math.random() * 0.9;
      if (gainOf(p, t) && !(p === 'drums' && small(n))) splash.push({ x: x + 14 + lanes[p](n) * (cw - 28), c: COLOR[p], a: 1 });
    }
  });
  for (let i = splash.length - 1; i >= 0; i--) {
    const s = splash[i]; s.a -= dt * 3; if (s.a <= 0) { splash.splice(i, 1); continue; }
    g.globalAlpha = s.a; g.strokeStyle = s.c; g.lineWidth = 2.5; g.beginPath(); g.ellipse(s.x, sea, 8 + (1 - s.a) * 26, 3 + (1 - s.a) * 7, 0, 0, 7); g.stroke();
  }
  g.globalAlpha = 1;
}
function firstAfter(a, t) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m][0] < t) lo = m + 1; else hi = m; } return lo; }

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let last = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - last) / 1000); last = ms;
  if (playing && now() >= score.length) { stopNodes(); playing = false; at = 0; ui(); }
  const t = now(); draw(t, dt); applyGains(t);
  $('pos').style.left = `${(t / score.length) * 100}%`;
  $('time').textContent = `${mmss(t)} / ${mmss(score.length)}`;
  let k = 0; score.sections.forEach((s, i) => { if (t >= s.t - 1e-3) k = i; });
  [...$('seek').querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', i === k));
}

async function init() {
  score = await (await fetch('/song/score.json')).json();
  score.sections.forEach((s, i) => {
    const b = document.createElement('button'), end = score.sections[i + 1]?.t ?? score.length;
    b.textContent = s.name; b.title = `${s.name} 구간부터 듣기`; b.style.flex = `${end - s.t} 1 0`;
    b.onclick = () => seek(s.t); $('seek').insertBefore(b, $('pos'));
  });
  $('play').disabled = false; ui(); requestAnimationFrame(frame);
}
$('play').onclick = play;
document.querySelector('.ver').onclick = (e) => { const v = e.target.closest('button')?.dataset.v; if (v) setVer(v); };
$('parts').onclick = (e) => { const p = e.target.closest('button')?.dataset.p; if (p) toggle(p); };
$('back').onclick = () => toggle('back');
$('sim').onclick = () => { sim = !sim; for (const p of PARTS) holes[p] = 0; applyGains(now()); ui(); };
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); if (!$('play').disabled) play(); }
  else if (/^[123]$/.test(e.key)) toggle(PARTS[e.key - 1]);
});
addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); }); // 단추에 초점이 있어도 두 번 안 눌리게
init().catch((e) => { console.error(e); $('msg').textContent = '악보를 못 받았어요. 새로고침해 주세요.'; });
if (import.meta.env.DEV) window.__song = { now, get nodes() { return nodes; }, get bufs() { return bufs; }, on, holes, get playing() { return playing; }, get ac() { return ac; }, get out() { return out; } };

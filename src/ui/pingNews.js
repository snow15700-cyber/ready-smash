// 🏓 탁구 새 규칙 안내 창 (docs/dev/gameplay-spin.md 9장) — 원래 하던 사람이 접속하면 한 번. 모양 src/styles/pingNews.css
//  그림 = 게임 화면 사진(public/pingnews/table.jpg) 위에 진짜 경기와 같은 계산(match.js computeShot)으로 공 길을 그림
import { computeShot } from '../match.js';
import { ballPos, TY } from '../physics.js';
import { playUI } from '../audio.js';
import { account } from '../account.js';
import { prog, sync } from '../games/kimch/progress.js';
import { addon, plazaApi, registerAddon } from './plazaAddons.js';
import { openByUrl } from './newsWin.js';
import { IS_MOBILE } from './state.js';

const KEY = 'smash-pingnews-seen';
const W = 1200, H = 900;
// 배경 사진(public/pingnews/table.jpg)을 찍은 카메라 그대로
const CAM = { p: [0, 2.15, 3.7], l: [0, 0.62, -0.35], fov: 42 };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const norm = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const F = norm(sub(CAM.l, CAM.p)), RT = norm(cross(F, [0, 1, 0])), UP = cross(RT, F), K = H / 2 / Math.tan((CAM.fov * Math.PI) / 360);
const proj = (q) => { const d = sub(q, CAM.p), z = dot(d, F); return [W / 2 + (dot(d, RT) / z) * K, H / 2 - (dot(d, UP) / z) * K, K / z]; };

const START = [0, 0.98, 1.5];
function shot(spin, dir, power) {
  const s = computeShot({ mode: 'ai', seed: 5, shotIdx: 1, rally: 2, segs: [{ t0: 0, p: START, v: [0, 0, 0], rest: true }], serve: false, side: 0, t: 0, grade: 'perfect', dir, hold: 0, spin, power });
  return { at: (t) => ballPos(s.segs, Math.min(t, s.next.t)), end: s.next.t };
}
// ang = 미는 방향(12시에서 도) · push = 미는 데 걸리는 시간 · how = 마우스 옆 글자 · gauge = 막대 높이(0.5 = 평소). 스핀은 빠르기와 상관없어 막대 없음
// 스핀은 민 쪽의 반대로 (stroke.js readFive): 9시로 밀면 dir·spin = 1
const SHOTS = () => ({
  spin: { ...shot(1, 1, 0.5), ang: -90, push: 0.32, col: '#b8e6ff', how: '옆으로' },
  pang: { ...shot(0, 0, 1), ang: 0, push: 0.13, col: '#ffd48a', how: '빠르게', gauge: 0.95 },
  tok: { ...shot(0, 0, 0), ang: 0, push: 0.75, col: '#fff6e2', how: '천천히', gauge: 0.26 },
});
let S = null;

function path(g, pts, col, w, a = 1) {
  g.globalAlpha = a; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) { const p = proj(pts[i - 1]), q = proj(pts[i]); g.lineWidth = (w * q[2]) / 300; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
  g.globalAlpha = 1;
}
function ball(g, q, k = 1) {
  const [x, y, s] = proj(q);
  if (Math.abs(q[0]) < 0.76 && Math.abs(q[2]) < 1.37) { const [a, b, c] = proj([q[0], TY, q[2]]); g.fillStyle = '#0a10305c'; g.beginPath(); g.ellipse(a, b, c * 0.034, c * 0.014, 0, 0, 7); g.fill(); }
  const r = s * 0.034 * k; g.fillStyle = '#fff'; g.strokeStyle = '#2b2438'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
}
function arrow(g, x, y, ang, len, col, w, a = 1) {
  g.save(); g.translate(x, y); g.rotate((ang * Math.PI) / 180); g.lineCap = g.lineJoin = 'round';
  for (const [c, lw] of [['#1e182d', w + 9], [col, w]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.moveTo(-w * 1.9, -len + w * 1.9); g.lineTo(0, -len); g.lineTo(w * 1.9, -len + w * 1.9); g.stroke(); }
  g.restore(); g.globalAlpha = 1;
}
function mouse(g, x, y, down, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineWidth = 5; g.strokeStyle = '#2b2438'; g.fillStyle = '#fffaf0';
  g.beginPath(); g.roundRect(-34, -48, 68, 100, 34); g.fill();
  if (down) { g.save(); g.clip(); g.fillStyle = '#e8553f'; g.fillRect(-34, -48, 34, 44); g.restore(); }
  g.beginPath(); g.roundRect(-34, -48, 68, 100, 34); g.moveTo(-34, -4); g.lineTo(34, -4); g.moveTo(0, -48); g.lineTo(0, -4); g.stroke(); g.restore();
}
function label(g, s, x, y, size, col, font) {
  g.font = `700 ${size}px ${font}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#1e182d'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
}
// 빠르기 막대: 가운데 '평소' 눈금을 넘으면 팡!, 못 넘으면 톡
function gauge(g, x, y, h, v, col) {
  g.fillStyle = '#1e182de6'; g.beginPath(); g.roundRect(x - 19, y - h - 7, 38, h + 14, 6); g.fill();
  g.fillStyle = '#efe0c233'; g.fillRect(x - 12, y - h, 24, h);
  g.fillStyle = col; g.fillRect(x - 12, y - h * v, 24, h * v);
  g.lineCap = 'butt'; g.strokeStyle = '#1e182d'; g.lineWidth = 10; g.beginPath(); g.moveTo(x - 20, y - h / 2); g.lineTo(x + 26, y - h / 2); g.stroke();
  g.strokeStyle = '#fff6e2'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 18, y - h / 2); g.lineTo(x + 24, y - h / 2); g.stroke();
  label(g, '평소', x + 56, y - h / 2 + 9, 26, '#fff6e2', FONT);
}
const FONT = "'Pretendard Variable', Pretendard, sans-serif", SERIF = "'Gowun Batang', 'Nanum Myeongjo', serif";
const SLOW = 1.7, REST = 0.9, WAIT = 0.5;
const lenOf = (s) => WAIT + s.push + s.end * SLOW + REST;
// 한 장면: 마우스를 밀면서 딸깍 → 공이 날아감. 시계는 실제의 1.7배 느리게(셋 다 똑같아 공 빠르기 차이는 진짜)
function scene(g, s, t) {
  const side = s.gauge == null, MX = side ? 1010 : 915, MY = 810, L = 150, a = (s.ang * Math.PI) / 180;
  const u = Math.max(0, Math.min(1, (t - WAIT) / s.push)), f = (t - WAIT - s.push) / SLOW, at = (k) => [MX + Math.sin(a) * L * k, MY - Math.cos(a) * L * k];
  if (f > 0) { const n = Math.min(f, s.end); path(g, Array.from({ length: 41 }, (_, i) => s.at((n * i) / 40)), s.col, 13, 0.9); }
  arrow(g, MX, MY, s.ang, L + 85, s.col, 13, 0.35 + 0.65 * u);
  if (s.gauge > 0.5 && u > 0 && f < 0.3) for (const k of [0, 0.35, 0.68]) if (k < u) { g.globalAlpha = 0.18 + k * 0.4; mouse(g, ...at(k), false, 1.05); g.globalAlpha = 1; } // 빠를 때 잔상
  mouse(g, ...at(u), u >= 0.98 && f < 0.25, 1.05);
  if (side) label(g, s.how, MX - 75, MY - 85, 44, s.col, SERIF);
  else { gauge(g, MX + 100, MY + 30, 170, s.gauge * u, s.col); label(g, s.how, MX + 112, MY - 168, 44, s.col, SERIF); }
  ball(g, s.at(Math.max(0, f)));
}
// 사진은 CSS 배경(pingNews.css)이고 여기엔 움직이는 것만 (약한 노트북에서 가볍게)
function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(1.5, devicePixelRatio), w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d', { willReadFrequently: true }), k = Math.max(w / W, h / H);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  g.setTransform(k, 0, 0, k, (w - W * k) / 2, h - H * k); return g;
}

// ───── 창 ─────
const ROWS = [['spin', '스핀', '옆으로 밀면 민 쪽의 반대로 크게 휘어요.'], ['pang', '팡!', '위로 평소보다 빠르게 밀면 빠른 공이 나가요.'], ['tok', '톡', '위로 천천히 밀면 느린 공이 나가요.']];
let el = null, pin = null, t0 = 0, raf = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const isOpen = () => !!el && !el.classList.contains('hidden');
const size = () => el?.style.setProperty('--pn-s', Math.min(1.15, innerWidth / 1400, innerHeight / 760));
function build() {
  el = document.createElement('div');
  el.id = 'pingnews'; el.className = 'howto-pop pn-pop hidden';
  el.innerHTML = `<div class="pn-win" role="dialog" aria-modal="true" aria-labelledby="pn-t"><canvas aria-hidden="true"></canvas><div class="pn-side">
    <h2 id="pn-t">탁구 치는 법이<br>새로워졌어요</h2>
    <div class="pn-rows">${ROWS.map(([k, t, d]) => `<button type="button" class="pn-row" data-k="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>
    <ul class="pn-note"><li>랠리 <i>10</i>, <i>20</i>, <i>30</i>번마다 판정이 더 엄격해져요.</li><li>블록은 이제 처음부터 상대 찬스볼이 돼요. Perfect로 막아야 안전해요.</li></ul>
    <div class="pn-acts"><button type="button" class="pn-later">나중에</button><button type="button" class="pn-main">김제빵에게 배우기</button></div></div></div>`;
  document.body.appendChild(el);
  el.querySelector('.pn-later').onclick = () => { playUI('click'); close(); };
  el.querySelector('.pn-main').onclick = () => { playUI('click'); close(); learn().catch((e) => console.warn('[pingnews]', e)); };
  el.querySelectorAll('.pn-row').forEach((b) => { b.onclick = () => { playUI('click'); pin = b.dataset.k; t0 = performance.now(); if (still.matches) frame(); }; }); // 누르면 그것만 반복
  addEventListener('resize', () => { if (isOpen()) { size(); if (still.matches) frame(); } });
  addEventListener('keydown', (e) => { // 뒤 화면(걷기·E)으로 글쇠가 새지 않게
    if (!isOpen()) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }, true);
}
let last = 0;
function frame() {
  if (!isOpen()) return;
  if (!still.matches) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); if (performance.now() - last < 30) return; last = performance.now(); } // 1초에 30장이면 충분
  let t = (performance.now() - t0) / 1000, k = pin;
  if (still.matches) { k ||= 'spin'; t = WAIT + S[k].push + S[k].end * SLOW * 0.7; } // 움직임 줄이기: 멈춘 그림
  else if (k) t %= lenOf(S[k]);
  else { // 하나를 두 번씩, 차례로
    t %= ROWS.reduce((s, [r]) => s + lenOf(S[r]) * 2, 0);
    for (const [r] of ROWS) { k = r; const n = lenOf(S[r]) * 2; if (t < n) break; t -= n; }
    t %= lenOf(S[k]);
  }
  el.querySelectorAll('.pn-row').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
  scene(fit(el.querySelector('canvas')), S[k], t);
}
export async function openPingNews() {
  if (isOpen()) return;
  if (!el) build();
  S ||= SHOTS();
  import('../games/kimch/run.js').catch(() => {}); // [배우기]를 누르면 바로 시작하게 미리 받기
  pin = null; t0 = performance.now(); size();
  el.style.zIndex = document.body.classList.contains('home-on') ? 62 : 40; // 집·마을 화면 위
  el.classList.remove('hidden'); document.body.classList.add('news-cover'); // 떠 있는 동안 뒤 3D 쉬기
  el.querySelector('.pn-main').focus({ preventScroll: true });
  frame();
}
function close() { el.classList.add('hidden'); document.body.classList.remove('news-cover'); cancelAnimationFrame(raf); markPingSeen(); }
registerAddon({ id: 'pingNews', yieldTo: () => { if (el && !el.classList.contains('hidden')) close(); } }); // ⚡ 읽는 중에 매칭되면 닫힘
// 수업 1로 바로. 집·마을이면 광장으로 나간 뒤
async function learn() {
  if (document.body.classList.contains('home-on')) { await addon('home')?.leave?.(); if (document.body.classList.contains('home-on')) return; }
  plazaApi.learnKim?.();
}

export function markPingSeen() { try { localStorage.setItem(KEY, '1'); } catch { /* 무시 */ } }
const due = () => { try { return !IS_MOBILE && !localStorage.getItem(KEY) && !prog().lessons && !prog().stage; } catch { return false; } };
// 접속하면 한 번 (ui/login.js autoNews) → 열었나. 다른 PC에서 이미 배운 사람이면 안 띄우게 서버 진행을 잠깐 확인
export async function pingAuto() {
  if (!due()) return false;
  if (account.loggedIn) await Promise.race([sync().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  if (!due() || !(document.body.classList.contains('home-on') || !document.getElementById('lobby').classList.contains('hidden')) || document.querySelector('.howto-pop:not(.hidden)')) return false;
  openPingNews();
  return true;
}
// 업데이트 창 위 '다시 보기'
export const pingCard = () => (IS_MOBILE ? '' : '<button type="button" class="un-link" data-news="ping"><span class="nm">탁구 치는 법 다시 보기</span></button>');
openByUrl('pingnews', openPingNews);

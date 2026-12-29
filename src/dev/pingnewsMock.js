// 🏓 탁구 새 규칙 안내 창 3안 시안 (pingnews-mock.html). 공 길은 진짜 경기와 같은 계산(match.js computeShot)
import { computeShot } from '../match.js';
import { ballPos, TY } from '../physics.js';

const Q = new URLSearchParams(location.search), HOLD_T = Q.has('t') ? +Q.get('t') : null;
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
  const end = s.next.t, at = (t) => ballPos(s.segs, Math.min(t, end));
  return { at, end, pts: Array.from({ length: 41 }, (_, i) => at((end * i) / 40)) };
}
// 스핀은 민 쪽의 반대로 (stroke.js readFive): 9시로 밀면 dir·spin = 1
// ang = 미는 방향(12시에서 도), push = 미는 데 걸리는 시간
const S = {
  spin: { ...shot(1, 1, 0.5), ang: -90, push: 0.32, col: '#b8e6ff' },
  spinR: { ...shot(-1, -1, 0.5), ang: 90, push: 0.32, col: '#b8e6ff' },
  pang: { ...shot(0, 0, 1), ang: 0, push: 0.16, col: '#ffd48a' },
  tok: { ...shot(0, 0, 0), ang: 0, push: 0.5, col: '#fff6e2' },
  left: { ...shot(0, -1, 0), ang: -32, push: 0.4, col: '#fff6e2' },
  right: { ...shot(0, 1, 0), ang: 32, push: 0.4, col: '#fff6e2' },
};
window.__shots = S;
const pic = new Image(); pic.src = '/pingnews/table.jpg'; await pic.decode();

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
const SLOW = 1.7, REST = 0.9;
const lenOf = (s) => 0.5 + s.push + s.end * SLOW + REST;
// 한 장면: 마우스를 밀면서 딸깍 → 공이 날아감. 시계는 실제의 1.7배 느리게(셋 다 똑같이라 빠르기 차이는 진짜)
function scene(g, s, t) {
  const MX = s.ang < -60 ? 1040 : 960, MY = 800, L = 150, a = (s.ang * Math.PI) / 180, u = Math.max(0, Math.min(1, (t - 0.5) / s.push)), f = (t - 0.5 - s.push) / SLOW;
  g.drawImage(pic, 0, 0, W, H);
  if (f > 0) { const n = Math.min(f, s.end), pts = []; for (let i = 0; i <= 40; i++) pts.push(s.at((n * i) / 40)); path(g, pts, s.col, 13, 0.9); }
  arrow(g, MX, MY, s.ang, L + 85, s.col, 13, 0.35 + 0.65 * u);
  mouse(g, MX + Math.sin(a) * L * u, MY - Math.cos(a) * L * u, u >= 0.98 && f < 0.25, 1.15);
  ball(g, s.at(Math.max(0, f)));
}
function fit(cv) { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); const w = Math.round(r.width * d), h = Math.round(r.height * d); if (cv.width !== w) { cv.width = w; cv.height = h; } const g = cv.getContext('2d'), k = Math.max(w / W, h / H); g.setTransform(k, 0, 0, k, (w - W * k) / 2, (h - H * k) * (cv.dataset.y ?? 1)); return g; }

const BTN = '<div class="acts"><button class="later" type="button">나중에</button><button class="main" type="button">김제빵에게 배우기</button></div>';
const HEAD = '탁구 치는 법이 새로워졌어요', BLOCK = '누르기만 하는 블록은 이제 Perfect일 때만 안전해요.', COIN = '수업을 끝까지 들으면 하나에 20코인을 받아요.';
const T = { spin: ['스핀', '옆으로 밀면 민 쪽의 반대로 크게 휘어요.'], pang: ['팡!', '위로 평소보다 빠르게 밀면 빠른 공이 나가요.'], tok: ['톡', '위로 평소처럼 밀면 느린 공이 나가요.'] };
const KEYS = ['spin', 'pang', 'tok'];
const V = {
  a: { name: 'A 세 칸 나란히', w: 1240, html: `<div class="win a"><h1>${HEAD}</h1><p class="sub">미는 방향과 빠르기로 공이 달라져요.</p><div class="three">${KEYS.map((k) => `<div><canvas data-k="${k}"></canvas><h2>${T[k][0]}</h2><p>${T[k][1]}</p></div>`).join('')}</div><div class="foot"><p class="note">${BLOCK}<br>${COIN}</p>${BTN}</div></div>`,
    draw(el, t) { const all = Math.max(...KEYS.map((k) => lenOf(S[k]))); el.querySelectorAll('canvas').forEach((c) => scene(fit(c), S[c.dataset.k], t % all)); } },
  b: { name: 'B 크게 하나씩', w: 1240, html: `<div class="win b"><canvas></canvas><div class="side"><h1>${HEAD.replace('법이 ', '법이<br>')}</h1><div class="rows">${KEYS.map((k) => `<button type="button" class="row" data-k="${k}"><b>${T[k][0]}</b><span>${T[k][1]}</span></button>`).join('')}</div><p class="note">${BLOCK}<br>${COIN}</p>${BTN}</div></div>`,
    draw(el, t) { const ls = KEYS.map((k) => lenOf(S[k]) * (this.pin ? 1 : 2)); let i = 0, r = t % ls.reduce((x, y) => x + y); while (r > ls[i]) r -= ls[i++]; const k = this.pin || KEYS[i]; if (this.pin) r = t; el.querySelectorAll('.row').forEach((b) => b.classList.toggle('on', b.dataset.k === k)); scene(fit(el.querySelector('canvas')), S[k], r % lenOf(S[k])); } },
  c: { name: 'C 한 장 그림', w: 1160, html: `<div class="win c"><canvas data-y="0.5"></canvas><div class="top"><h1>${HEAD}</h1><p class="sub">어느 쪽으로 미느냐가 공을 정해요. 위로 빠르게 밀면 팡!, 평소처럼 밀면 톡.</p></div><div class="bot"><p class="note">${BLOCK}<br>${COIN}</p>${BTN}</div></div>`,
    draw(el, t) {
      const g = fit(el.querySelector('canvas')), L = ['spin', 'left', 'tok', 'right', 'spinR'], one = 2.4, n = Math.floor(t / one) % 5, r = t % one, MX = W / 2, MY = 655;
      g.drawImage(pic, 0, 0, W, H);
      L.forEach((k, i) => path(g, S[k].pts, S[k].col, i === n ? 14 : 7, i === n ? 1 : 0.4));
      L.forEach((k, i) => arrow(g, MX, MY, S[k].ang, Math.abs(S[k].ang) > 60 ? 190 : 165, i === n ? '#ffd48a' : '#efe0c2', 11, i === n ? 1 : 0.8));
      mouse(g, MX, MY, r < 0.3, 0.95); ball(g, S[L[n]].at(Math.max(0, r - 0.15) / 1.7));
      g.font = "700 34px 'Gowun Batang', serif"; g.textAlign = 'center'; g.lineJoin = 'round';
      for (const [s, x, y] of [['스핀', MX - 250, MY + 12], ['스핀', MX + 250, MY + 12]]) { g.lineWidth = 9; g.strokeStyle = '#1e182d'; g.strokeText(s, x, y); g.fillStyle = '#efe0c2'; g.fillText(s, x, y); }
    } },
};
let cur = V[Q.get('v')] ? Q.get('v') : 'a', t0 = performance.now();
const wrap = document.getElementById('wrap'), pick = document.getElementById('pick');
function show(v) {
  cur = v; t0 = performance.now(); V.b.pin = null; wrap.innerHTML = V[v].html;
  pick.innerHTML = Object.entries(V).map(([k, x]) => `<button type="button" data-v="${k}" class="${k === v ? 'on' : ''}">${x.name}</button>`).join('');
  wrap.querySelectorAll('.row').forEach((b) => { b.onclick = () => { V.b.pin = b.dataset.k; t0 = performance.now(); }; });
}
pick.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); };
const size = () => document.body.style.setProperty('--s', Math.min(1.15, innerWidth / 1600, innerHeight / 860));
addEventListener('resize', size); size(); show(cur); await document.fonts.load("700 34px 'Gowun Batang'", '스핀').catch(() => {});
(function loop() { V[cur].draw(wrap, HOLD_T ?? (performance.now() - t0) / 1000); requestAnimationFrame(loop); })();

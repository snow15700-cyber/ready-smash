// 🌑 9·10단계 김제빵 새 차림 시안 (/kimch-mock.html, docs/dev/kimch-dark.md) — 진짜 게임의 빵집·불 꺼짐 장치 안에 세움. 저장·서버 없음
// 주소: ?who=9|10|2 · &old=1(지금 차림) · &view=near|play|day|turn · &pt=0~4(점수) · &eye=0(9단계 눈빛 끔) · &yaw=0.6 · &shot=1(단추 숨김)
import { createWorld, CHAR_Z } from '../../scene.js';
import { applyLook } from '../../items.js';
import './look.js';
import { DARK_LOOK, RIM, faceOf, tiltHead } from './darkLook.js';
import { STAGES } from './brain.js';
import { SHOT, createBackroom } from './backroom.js';
import night from '../../../docs/dev/ref/kimch/night.webp';
import mind from '../../../docs/dev/ref/kimch/mastermind.webp';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
const st = { who: +(q.get('who') || 2), old: q.get('old') === '1', view: q.get('view') || 'near', pt: +(q.get('pt') || 0), eye: q.get('eye') !== '0', ref: false };
const bare = q.get('shot') === '1'; if (bare) document.body.classList.add('shot');
const w = createWorld($('cv')); w.ring.visible = w.aim.visible = false;
await w.loadArenas(); w.setArena('bakery');
const room = createBackroom(w); room.show(true); room.setBreads(11, true); room.turnBreads(99, true); room.plate(true, '내 이름');
const chars = [w.team[1][0], w.team[1][1]];
for (const c of w.team[0]) c.group.visible = false;
let yaw = +(q.get('yaw') || 0), drag = null;
$('cv').onpointerdown = (e) => { drag = e.clientX; }; addEventListener('pointermove', (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.01; drag = e.clientX; } }); addEventListener('pointerup', () => { drag = null; });

function dress() {
  const floor = st.view === 'turn' || st.view === 'day', two = st.who === 2, ns = two ? [9, 10] : [st.who];
  chars.forEach((c, i) => {
    const n = ns[i]; c.group.visible = !!n; if (!n) return;
    applyLook(c, st.old ? STAGES[n - 1].look : DARK_LOOK[n]); c.setOpacity(1, 1); c.n = n;
    c.group.position.set(two ? (i ? 0.5 : -0.5) : 0, 0, floor ? 2.7 : -CHAR_Z); // 온몸은 탁구대에 안 가리는 내 쪽 바닥에서
    const f = faceOf(c); f.level?.(st.pt / 4); if (f.eyes) f.eyes.visible = n === 10 || st.eye;
  });
  const day = st.view === 'day'; room.light(day ? 0 : 1, true); RIM.value = day ? 0.04 : 0.5;
  const turn = { pos: [0, 1.05, 2.7 + (two ? 2.5 : 2.3)], look: [0, bare ? 0.74 : 0.5, 2.7], fov: bare ? 40 : 52 }, near = two ? { pos: [0.1, 1.12, -0.35], look: [0, 0.95, -CHAR_Z], fov: 42 } : SHOT.kim;
  room.shot(st.view === 'play' ? null : st.view === 'near' ? near : turn); room.st.k = st.view === 'play' ? 0 : 0.999; room.st.pos = room.st.look = null; // 옮겨 가지 않고 바로
  $('ref').hidden = !st.ref; $('ref').src = st.who === 10 ? mind : night;
  $('note').textContent = st.old ? '지금 게임에 있는 차림' : st.pt ? '내가 점수를 딸수록 9단계는 흘러내리고, 10단계는 금이 갑니다' : '9단계의 반죽이 구워져 10단계의 접시가 된, 같은 존재의 전과 후';
}
function ui() {
  const row = (label, list, key) => { const d = document.createElement('div'); d.className = 'row'; d.append(Object.assign(document.createElement('span'), { textContent: label }), ...list.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.className = st[key] === v ? 'on' : ''; b.onclick = () => { st[key] = v; if (key === 'view') yaw = 0; dress(); ui(); }; return b; })); return d; };
  $('rows').replaceChildren(
    row('누구', [[2, '둘 나란히'], [9, '밤의 김제빵'], [10, '흑막 김제빵']], 'who'), row('차림', [[false, '새 차림'], [true, '지금 차림']], 'old'),
    row('장면', [['near', '가까이'], ['play', '경기 거리'], ['turn', '온몸(끌어서 돌리기)'], ['day', '밝은 곳']], 'view'), row('점수', [0, 1, 2, 3, 4].map((n) => [n, `${n}점`]), 'pt'),
    row('눈빛', [[true, '9단계도 붉은 눈'], [false, '그림처럼 빈 눈']], 'eye'), row('그림', [[false, '숨기기'], [true, '참고 그림 같이 보기']], 'ref'));
}
while (w.arenaBusy) { w.updateCamera(0, 0, 0.016, 0); w.render(); await new Promise((r) => setTimeout(r, 30)); }
dress(); ui();
let last = 0;
window.__km = { w, room, st, dress, chars, RIM, ready: true };
requestAnimationFrame(function loop(ms) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000), now = ms / 1000; last = ms;
  for (const c of chars) if (c.group.visible) {
    c.group.rotation.y = Math.PI + yaw; c.arm.rotation.set(-0.359, -0.35, 0, 'YXZ'); c.tickOutfit(now, dt);
    if (!st.old) tiltHead(c, 0, (c.n === 9 ? 1 : -1) * (0.05 + st.pt * 0.07)); // 점수마다 고개가 더 기욺 (10은 반대쪽)
  }
  w.setFocus?.(0); room.camReset(); w.camera.aspect = innerWidth / innerHeight; w.updateCamera(0, 0, Math.max(dt, 0.001), 0); room.tick(dt, now); room.cam(dt); w.render();
});

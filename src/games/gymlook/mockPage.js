// 🏫 체육관 그래픽 시안 페이지 /gym-mock.html (docs/dev/graphics.md 1단계). 진짜 게임 장면(scene.js)을 그대로 쓰고 배경만 갈아 끼움
//   주소: ?v=1~5 (1 지금 · 2 빛 · 3 빛+재질 · 4 빛+재질+반사 · 5 물건까지) &cam=play|other|room &shot=1(단추 숨기고 멈춤)
import * as THREE from 'three';
import { createWorld, CHAR_Z } from '../../scene.js';
import { applyLook } from '../../items.js';
import { AI_LOOK, AI_NAME } from '../../match.js';
import { BALL_R } from '../../balls.js';
import { TY } from '../../physics.js';
import { makeTable } from '../../tables.js';
import { setGrade } from '../../plazaGrade.js';
import { buildGymLook, dressTable } from './build.js';

const Q = new URLSearchParams(location.search), SHOT = Q.has('shot');
const LOOKS = [
  { name: '① 지금' },
  { name: '② 빛', tex: false, gloss: 0 },
  { name: '③ 빛 + 재질', tex: true, gloss: 0 },
  { name: '④ 빛 + 재질 + 반사', tex: true, gloss: 1 },
  { name: '⑤ 그림처럼 물건까지', tex: true, gloss: 1, props: true },
];
const CAMS = [['play', '경기 화면'], ['other', '맞은편 선수 화면'], ['room', '둘러보기']];
let v = Math.min(5, Math.max(1, +Q.get('v') || 4)), cam = Q.get('cam') || 'play';

const world = createWorld(document.getElementById('c'));
const { scene, camera, renderer } = world;
const hemi = scene.children.find((o) => o.isHemisphereLight), sun = scene.children.find((o) => o.isDirectionalLight);
const keep = { fog: scene.fog, bg: scene.background, hemi: [hemi.color.clone(), hemi.groundColor.clone(), hemi.intensity], sun: [sun.color.clone(), sun.intensity, sun.position.clone()] };
const plank = world.arena.root.children[0].material.map; // 지금 마루 그림
const banner = world.arena.root.children.at(-1).material.map; // 무대 위 현수막
const made = {};
let table = null;

async function setLook(n) {
  v = n;
  const L = LOOKS[n - 1];
  if (n > 1 && !made[n]) { const g = (made[n] = buildGymLook({ ...L, plank, banner })); g.job = g.ready.then(() => { g.captureEnv(renderer); if (!L.gloss) g.u.uGloss.value = 0; scene.add(g.root); }); }
  if (n > 1) await made[n].job;
  if (v !== n) return;
  for (const k in made) made[k].root.visible = +k === n;
  world.arena.root.visible = n === 1;
  if (table) { scene.remove(table); table = null; }
  world.table.visible = n === 1;
  if (n > 1) { table = makeTable('blue'); dressTable(table, made[n].u); scene.add(table); }
  // 선수·공에 닿는 빛도 방에 맞춤: 위에서 따뜻하게, 아래에서 마루 빛
  const now = n === 1;
  hemi.color.copy(keep.hemi[0]); hemi.groundColor.copy(keep.hemi[1]); hemi.intensity = keep.hemi[2];
  sun.color.copy(keep.sun[0]); sun.intensity = keep.sun[1]; sun.position.copy(keep.sun[2]); sun.shadow.radius = 1;
  if (!now) { hemi.color.set('#fff6e8'); hemi.groundColor.set('#c08a5c'); hemi.intensity = 2.0; sun.color.set('#ffedd0'); sun.intensity = 1.9; sun.position.set(-1.6, 9, 1.8); sun.shadow.radius = 5; }
  scene.fog = now ? keep.fog : new THREE.Fog('#e9d9bd', 24, 90);
  scene.background = now ? keep.bg : new THREE.Color('#3b2c20');
  world.ball.traverse((o) => { for (const m of [].concat(o.material || [])) { m.toneMapped = now; m.needsUpdate = true; } }); // 공은 색보정에서 빼서 늘 하얗게
  document.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', +b.dataset.v === n));
  window.__gym = { world, made, v: n, ready: true };
}

// 색감: 밝은 곳 따뜻하게 · 그늘 살짝 차갑게 · 가장자리 조금 어둡게 (광장과 같은 계산)
const GRADE = { amt: 0.72, exposure: 1.02, vig: 0.22, shade: '#eef0fb', high: '#fff9ee' };

const [me, op] = world.chars;
applyLook(op, AI_LOOK); op.setTag(AI_NAME); me.setOpacity(0.38, 0.9);
let fN = 0, fT = 0;
let az = 0.55, el = 0.2, dist = 9, tm = 0, last = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (!SHOT) tm += dt;
  // 공: 서로 주고받기 (보여 주기용 포물선)
  const T = 0.72, k = tm / T + (SHOT ? +(Q.get('t') || 0.62) : 0), f = k % 1, back = (k | 0) % 2, z0 = back ? -1.75 : 1.75, x0 = Math.sin((k | 0) * 1.7) * 0.45, x1 = Math.sin(((k | 0) + 1) * 1.7) * 0.45;
  const z = z0 * (1 - 2 * f), b = 0.72, h = f < b ? 1.02 + 0.55 * f / b - (1.02 + 0.55 - TY - BALL_R) * (f / b) ** 2 : TY + BALL_R + Math.sin(((f - b) / (1 - b)) * 1.7) * 0.22;
  const x = x0 + (x1 - x0) * f;
  world.setBall([x, h, z]);
  const mx = Math.sin(Math.floor((k + 1) / 2) * 2 * 1.7) * 0.45, ox = Math.sin((Math.floor(k / 2) * 2 + 1) * 1.7) * 0.45;
  for (const [c, tx, s] of [[me, mx, 1], [op, ox, -1]]) { const w = tx - 0.38 * s; c.group.position.x += (w - c.group.position.x) * (SHOT ? 1 : 1 - Math.exp(-dt * 7)); c.group.position.z = s * CHAR_Z; }
  me.group.visible = op.group.visible = true;
  const side = cam === 'other' ? 1 : 0, mine = side ? op : me;
  if (cam === 'room') { camera.position.set(Math.sin(az) * Math.cos(el) * dist, 0.9 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist); if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); } camera.lookAt(0, 1.3, 0); }
  else world.updateCamera(side, mine.group.position.x, SHOT ? 9 : dt, x);
  me.setOpacity(cam === 'play' ? 0.38 : 1, cam === 'play' ? 0.9 : 1); op.setOpacity(cam === 'other' ? 0.38 : 1, cam === 'other' ? 0.9 : 1);
  if (v > 1) setGrade(renderer, GRADE);
  world.render();
  fN++; if (now - fT > 1000) { document.getElementById('fps').textContent = `${Math.round((fN * 1000) / (now - fT))} fps`; fT = now; fN = 0; }
}

for (const [id, list, on] of [['looks', LOOKS.map((l, i) => [i + 1, l.name]), (k) => setLook(+k)], ['cams', CAMS, (k) => setCam(k)]]) {
  const el2 = document.getElementById(id);
  for (const [k, name] of list) { const b = document.createElement('button'); b.textContent = name; b.dataset[id === 'looks' ? 'v' : 'cam'] = k; b.onclick = () => on(k); el2.append(b); }
}
function setCam(k) { cam = k; document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === k)); document.getElementById('hint').textContent = k === 'room' ? '끌어서 돌리기 · 휠로 가까이' : '숫자 1~5로 바로 비교'; }
const cv = document.getElementById('c');
cv.addEventListener('pointerdown', (e) => cv.setPointerCapture(e.pointerId));
cv.addEventListener('pointermove', (e) => { if (e.buttons && cam === 'room') { az -= e.movementX * 0.005; el = Math.min(0.75, Math.max(0.02, el + e.movementY * 0.004)); } });
cv.addEventListener('wheel', (e) => { dist = Math.min(10.4, Math.max(3, dist + e.deltaY * 0.006)); }, { passive: true });
addEventListener('keydown', (e) => { if (e.key >= '1' && e.key <= '5') setLook(+e.key); });
if (SHOT) document.body.classList.add('shot');
if (Q.has('az')) az = +Q.get('az'); if (Q.has('el')) el = +Q.get('el'); if (Q.has('dist')) dist = +Q.get('dist');
setCam(cam); setLook(v); requestAnimationFrame(frame);

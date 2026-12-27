// 📖 팁 구조물 시안 (tips-mock.html, docs/dev/tips.md) — 게임과 연결 없음. 진짜 광장 섬의 낚시터 자리에 세워 봄 (다른 놀이의 상징을 만들 때 씀)
// 주소: ?v=book|three(책 셋: 탁구·낚시·09시) · &time=day|dusk|night · &win=1 (팁 창) · &far=1 (멀리서) · &shot=1 (단추 숨김)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { makeSky } from '../village/sky.js';
import { LAYOUT } from '../island/layouts.js';
import { buildIsland } from '../island/build.js';
import { bakeSnow, REAL } from '../island/real.js';
import { book } from './stand.js';
import { openTips } from './tipsWin.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id); if (q.get('shot') === '1') document.body.classList.add('shot');
const VIEWS = { book: '낚시', three: '책 셋 나란히' }, TIMES = { day: '낮', dusk: '해 질 무렵', night: '밤' };
const canvas = $('cv'), ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: q.get('shot') === '1' }), PR = Math.min(devicePixelRatio, 2); ren.setPixelRatio(PR); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.3, 1100), sky = makeSky(scene, TIMES[q.get('time')] ? q.get('time') : 'dusk');
Object.assign(sky.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(-3.7, 0, 35); sky.sun.shadow.mapSize.set(2048, 2048);
const orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.49; orbit.minDistance = 2.5; orbit.maxDistance = 60;
const [X, Z] = LAYOUT.put.fishBoard, me = makeCharacter('#e0333c'), body = me.root || me.group || me, spot = new THREE.Group(); let v = VIEWS[q.get('v')] ? q.get('v') : 'book', world = null, far = q.get('far') === '1', nk = -1; scene.add(body, spot);

function show() {
  nk = -1; spot.clear(); const three = v === 'three', y = world.land?.Y?.(X, Z) ?? world.walkY(X, Z);
  (three ? ['paddle', 'bobber', 'wheel'] : ['bobber']).forEach((k, i, a) => { const s = book(k); s.position.set((i - (a.length - 1) / 2) * 3.6, 0, 0); spot.add(s); });
  spot.position.set(X, y, Z); spot.rotation.y = Math.PI; body.position.set(X - (three ? 5.6 : 1.9), y, Z - 1.6); body.rotation.y = -0.5; // 앞 = 북쪽(광장 쪽)
  const d = far ? 17 : three ? 9.5 : 5.6; cam.position.set(X + (three ? 0 : d * 0.34), y + (far ? 5 : 2.5), Z - d); orbit.target.set(X, y + 1.5, Z); ui();
}
const groups = [], group = (items, on, f) => { const g = document.createElement('div'); g.className = 'g'; for (const [k, t] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(k); ui(); }; g.append(b); groups.push([b, () => on() === k]); } $('nav').append(g); };
group(Object.entries(VIEWS), () => v, (k) => { if ((k === 'three') !== (v === 'three')) { const u = new URL(location.href); u.searchParams.set('v', k); location.href = u; return; } v = k; show(); }); group(Object.entries(TIMES), () => sky.kind, (k) => sky.setTime(k)); group([['far', '멀리서 보기']], () => (far ? 'far' : ''), () => { far = !far; show(); }); group([['win', '팁 창 열기']], () => '', () => openTips(document.body, 'fishing'));
function ui() { for (const [b, f] of groups) b.classList.toggle('on', f()); $('fwd').hidden = true; $('stat').textContent = ''; $('hint').textContent = '끌면 돌려 보고, 휠로 가까이 가요'; }
function loop(ms) {
  requestAnimationFrame(loop); const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !world) return; if (canvas.width !== Math.floor(w * PR) || canvas.height !== Math.floor(h * PR)) { ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  orbit.update(); world.smoke.tick(ms / 1000, PR * (h / 700)); world.real.tick(ms / 1000, cam); const k = world.halo.visible ? Math.min(1, world.halo.material.opacity * 1.15) : 0; if (k !== nk) { nk = k; world.real.night(k); spot.traverse((o) => { o.userData.nightFx?.(k); for (const m of [].concat(o.material || [])) if (m.userData.glow) m.emissiveIntensity = m.userData.glow[0] + (m.userData.glow[1] - m.userData.glow[0]) * k; }); } world.water.tick(ms / 1000, k); sky.tick?.(ms / 1000, 0.016, cam); ren.render(scene, cam);
}
setTimeout(async () => {
  LAYOUT.empty = 'fishBoard'; REAL.fishBoard.box = [q.get('v') === 'three' ? 6 : 2, 1.9]; world = buildIsland(scene, 'winter'); // 옛 낚시 게시판 자리에 세움 await world.real.ready; world.root.updateMatrixWorld(true); bakeSnow(ren, scene, world.real); sky.bind({ ...world, skin: null }); if (world.farPic) world.farPic.visible = false;
  show(); $('load').hidden = true; if (q.get('win') === '1') openTips(document.body, 'fishing', { level: +(q.get('lv') || 0) }); requestAnimationFrame(loop); setTimeout(() => { document.body.dataset.ready = '1'; }, 300); window.__tips = { scene, world, cam, orbit, spot };
}, 30);

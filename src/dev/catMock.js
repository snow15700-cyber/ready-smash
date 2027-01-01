// 🐱 새 고양이 시안 (cat-mock.html, docs/dev/cats.md '새 고양이'): 털 6종·옷 한눈에 → 고양이를 누르면 그 고양이의 동작 모아 보기 → 누르면 크게 · 지금 고양이와 비교. 게임에는 아직 안 들어감
// 주소: ?cat=black(그 고양이 동작들) · ?wear=bell,ribbon,hat · ?p=groom(동작 하나 크게) · ?cmp=1(지금 고양이와 비교) · ?far=1(광장 거리) · ?yaw=0.6 · ?t=1.5(그 순간에 멈춤)
import * as THREE from 'three';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { CAT_IDS, COATS, makeCat, setCatWear } from '../games/cats/models.js';
import { CLIMB_H, POSES, TAP_AT, WEARS, makeNewCat } from '../games/cats/newCat.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const freeze = Q.has('t') ? +Q.get('t') : null;
const S = { mask: Q.get('mask') === '1', id: CAT_IDS.includes(Q.get('cat')) ? Q.get('cat') : Q.has('p') ? 'cheese' : null, wear: Object.fromEntries((Q.get('wear') || '').split(',').filter((k) => WEARS.includes(k)).map((k) => [k, true])), p: POSES.some((p) => p[0] === Q.get('p')) ? Q.get('p') : null, cmp: Q.get('cmp') === '1', far: Q.get('far') === '1', yaw: +(Q.get('yaw') || (Q.has('p') || Q.has('cat') ? 0.55 : 0.35)), pitch: 0.16 };
// 지금 고양이가 할 수 있는 비슷한 동작 (없으면 앉아 있음)
const OLD = { sit: ['sit'], walk: ['walk'], come: ['walk', 1], loaf: ['loaf'], belly: ['belly'], tap: ['tap'], eat: ['nod'] };

const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setScissorTest(true);
const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
// 동작마다 곁에 놓는 것 (시안에서만)
const lam = (c) => new THREE.MeshLambertMaterial({ color: c }), put = (g, geo, c, x, y, z) => { const m = new THREE.Mesh(geo, lam(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const PROPS = {
  eat(g) { put(g, new THREE.CylinderGeometry(0.13, 0.1, 0.07, 28), '#5f8fc9', 0, 0.035, 0.52); put(g, new THREE.CylinderGeometry(0.11, 0.11, 0.01, 28), '#8a5a3c', 0, 0.07, 0.52); },
  climb(g) { put(g, new THREE.BoxGeometry(0.75, CLIMB_H, 0.6), '#b98a5a', 0, CLIMB_H / 2, 0.24); },
  rub(g) { put(g, new THREE.CapsuleGeometry(0.17, 0.75, 8, 24), '#efe6d8', 0.56, 0.55, 0.2); },
  knead(g) { put(g, new THREE.CylinderGeometry(0.5, 0.53, 0.05, 40), '#9db7d9', 0, 0.0, 0.06); },
  claw(g) { put(g, new THREE.CylinderGeometry(0.08, 0.08, 0.95, 24), '#cdb083', 0, 0.475, 0.43); put(g, new THREE.CylinderGeometry(0.22, 0.22, 0.04, 30), '#8a6a4a', 0, 0.02, 0.43); },
  tap(g) { const b = put(g, new THREE.SphereGeometry(0.045, 20, 14), '#ff9d3c', 0, 0.045, 0.42); return (u) => { const v = Math.max(0, u - TAP_AT), k = 1 - Math.exp(-v * 2.2), back = Math.max(0, Math.min(1, (u - 2.6) / 0.5)); b.position.z = 0.42 + 0.5 * k * (1 - back); b.rotation.x = b.position.z * 20; }; },
  hunt(g) { const b = put(g, new THREE.SphereGeometry(0.045, 20, 14), '#ff9d3c', 0, 0.045, 0.46); return (u) => { b.position.x = u < 2 ? Math.sin(u * 3) * 0.05 : 0; }; },
};
function makeCell(cat, pose) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9dcc6');
  scene.add(new THREE.HemisphereLight('#fff7ea', '#b98f62', 1.7));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.7); sun.position.set(-2, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.4, bottom: -1.2, near: 1, far: 10 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), lam('#d9b98c')); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  cat.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) o.castShadow = true; });
  const turn = new THREE.Group(); scene.add(turn); turn.add(cat);
  const tick = pose && PROPS[pose]?.(turn);
  return { scene, cat, turn, tick, pose };
}
const VIEW = { climb: 0.6, claw: 0.55, belly: -0.55, sleep: -0.2, tap: 0.3, hunt: 0.3, stretch: 0.35 }; // 잘 보이는 쪽으로 더 돌려 놓기
const made = new Map(), cellOf = (id, k) => { const mask = id === 'siamese' && S.mask && k !== 'old', key = id + k + mask; if (!made.has(key)) made.set(key, k === 'old' ? makeCell(makeCat(id)) : makeCell(makeNewCat(id, mask && { mask: 0xb08a6c }), k)); const c = made.get(key); if (k === 'old') setCatWear(c.cat, S.wear); else c.cat.userData.wear(S.wear); return c; };
let cells = [];
function build() {
  if (!S.id) { // 털 6종 한눈에 (비교를 켜면 윗줄 = 지금 고양이)
    $('stage').className = S.cmp ? 'coats cmp' : 'coats'; $('caps').style.gridTemplateColumns = '';
    cells = (S.cmp ? ['old', 'sit'] : ['sit']).flatMap((k) => CAT_IDS.map((id) => {
      const c = cellOf(id, k), el = document.createElement('button'); el.className = 'cell';
      const cap = document.createElement('span'); cap.append(COATS[id].name, Object.assign(document.createElement('small'), { textContent: S.cmp ? (k === 'old' ? '지금' : '새 고양이') : '눌러서 동작 보기' })); el.append(cap);
      el.onclick = () => { if (!moved) { S.id = id; S.p = null; build(); } }; return Object.assign(c, { el });
    }));
    $('caps').replaceChildren(...cells.map((c) => c.el)); return bar();
  }
  const grid = !S.p, stage = $('stage'), keys = grid ? POSES.map((p) => p[0]) : S.cmp ? ['old', S.p] : [S.p];
  stage.className = grid ? 'grid' : ''; $('caps').style.gridTemplateColumns = grid ? '' : `repeat(${keys.length}, 1fr)`;
  cells = keys.map((k) => {
    const c = cellOf(S.id, k), P = POSES.find((p) => p[0] === k), el = document.createElement(grid ? 'button' : 'div'); el.className = 'cell';
    const cap = document.createElement('span'); cap.append(k === 'old' ? '지금 고양이' : S.cmp && !grid ? '새 고양이' : P[1], Object.assign(document.createElement('small'), { textContent: k === 'old' ? (OLD[S.p] ? '' : '없는 동작이에요') : P[4] })); el.append(cap);
    if (grid) el.onclick = () => { if (!moved) { S.p = k; build(); } };
    return Object.assign(c, { el });
  });
  $('caps').replaceChildren(...cells.map((c) => c.el)); bar();
}
function bar() {
  const b = (label, on, fn) => { const e = document.createElement('button'); e.textContent = label; e.className = on ? 'on' : ''; e.setAttribute('aria-pressed', on); e.onclick = () => { fn(); build(); }; return e; };
  const line = () => document.createElement('i'), step = (d) => { const i = POSES.findIndex((p) => p[0] === S.p); S.p = POSES[(i + d + POSES.length) % POSES.length][0]; };
  const look = (label, yaw) => b(label, Math.abs(S.yaw - yaw) < 0.02, () => { S.yaw = yaw; });
  const wears = [['bell', '방울'], ['ribbon', '리본'], ['hat', '산타 모자']].map(([k, n]) => b(n, !!S.wear[k], () => { S.wear = { ...S.wear, [k]: !S.wear[k] }; }));
  const mask = b('샴 얼굴 무늬', S.mask, () => { S.mask = !S.mask; });
  if (!S.id) return $('bar').replaceChildren(...wears, line(), look('앞', 0.35), look('옆', 1.45), look('뒤', 2.75), line(), b('지금 고양이와 비교', S.cmp, () => { S.cmp = !S.cmp; }), mask);
  $('bar').replaceChildren(b('털 6종 보기', false, () => { S.id = null; S.p = null; S.cmp = false; S.far = false; S.yaw = 0.35; }), line(), ...CAT_IDS.map((id) => b(COATS[id].name, S.id === id, () => { S.id = id; })), line(), ...wears, ...(S.id === 'siamese' ? [mask] : []), line(), b('동작 모두 보기', !S.p, () => { S.p = null; }), ...(S.p ? [line(), b('이전 동작', false, () => step(-1)), b('다음 동작', false, () => step(1)), line(), b('지금 고양이와 비교', S.cmp, () => { S.cmp = !S.cmp; }), b('광장에서 보는 거리', S.far, () => { S.far = !S.far; })] : []));
}
let drag = null, moved = false;
const stage = $('stage');
stage.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, S.yaw, S.pitch]; moved = false; });
addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (!moved && Math.hypot(dx, dy) < 6) return; if (!S.p && S.id && e.pointerType === 'touch') { moved = true; return; } moved = true; S.yaw = drag[2] + dx * 0.01; S.pitch = Math.max(0.02, Math.min(1.3, drag[3] + dy * 0.006)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { drag = null; });

let clock = 0, last = performance.now(), W = 0, Hh = 0;
function draw(t) {
  const box = stage.getBoundingClientRect(), w = stage.clientWidth, h = stage.clientHeight;
  if (w !== W || h !== Hh) R.setSize((W = w), (Hh = h), false);
  R.setScissor(0, 0, w, h); R.setClearColor('#1e182d'); R.clear();
  for (const c of cells) {
    const r = c.el.getBoundingClientRect(), x = r.left - box.left, y = h - (r.bottom - box.top);
    if (r.bottom < box.top || r.top > box.bottom) continue; // 안 보이는 칸은 안 그림
    if (c.pose) { c.cat.userData.anim(t, c.pose); c.tick?.(c.cat.userData.u); }
    else { const o = OLD[S.p] || ['sit']; c.cat.userData.fx.tailUp = o[1] ? 1 : 0; c.cat.userData.anim(t, o[0]); }
    const coats = !S.id, asp = r.width / r.height, climb = (c.pose || S.p) === 'climb', up = climb ? 0.58 : 0.4, d = (S.far && S.p ? 9 : climb ? 4.5 : 3.1) * Math.max(1, 0.95 / asp);
    cam.aspect = asp; cam.updateProjectionMatrix(); cam.position.set(0, up + Math.sin(S.pitch) * d, Math.cos(S.pitch) * d); cam.lookAt(0, up - 0.05, 0);
    c.turn.rotation.y = S.yaw + (VIEW[c.pose || S.p] || 0); R.setViewport(x, y, r.width, r.height); R.setScissor(x, y, r.width, r.height); R.render(c.scene, cam);
  }
}
function loop(now) { clock += Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; draw(freeze ?? clock); requestAnimationFrame(loop); }
build();
window.__cat = { S, build, draw, R, get cells() { return cells; } };
if (freeze == null) requestAnimationFrame(loop); else { draw(0); draw(freeze); window.ready = 1; }

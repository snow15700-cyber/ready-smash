// 🎣 낚싯대·찌 아이템 0단계 시안 (fish-items.html, docs/dev/fishing/items.md 5장) — 모양·반응을 고르는 페이지. 게임 규칙·서버 없음
// 주소: ?tab=rod|bob · ?rod=rod_whale · ?bob=bob_octo · ?view=all|turn|back|front
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { makeFace } from '../../faces.js';
import { hidePaddle, makeBobber, makeLine, makeRod, makeSplashes } from './world.js';
import { ROD_LIST } from './rods.js';
import { BOB_LIST } from './bobs.js';
import { makeWhaleCatch } from './pingWhale.js';
import { makeModel } from './models.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const GRADE = { rare: ['고급', 'rare', '#6ea0ff'], legend: ['전설', 'legend', '#ffc23a'], myth: ['신화', 'myth', '#ff5a68'], basic: ['기본', 'rare', '#cfd8e6'] };
const DESC = {
  '': '지금 게임에 있는 기본 모양이에요. 비교용입니다.',
  rod_scallion: '당기면 잎이 휘청휘청 흔들려요.', rod_selfie: '물고기를 잡는 순간 휴대폰이 번쩍, 찰칵!', rod_broom: '당기면 솔이 부스스 벌어져요.', rod_skewer: '박자를 맞추면 탁구채가 아래부터 하나씩 빙글 돌아요.', rod_bamboo: '박자를 맞추면 잎이 팔랑팔랑 떨어져요.',
  rod_guitar: '박자를 맞추면 줄이 빛나고 음표가 튀어나와요. 진짜 낚시로 해 보면 멜로디와 낚시 소리가 일렉기타로 바뀌고, 줄에 전기가 흘러요.', rod_eq: '불빛 8칸이 박자마다 솟고, 연속으로 맞출수록 높이 머물러요. 진짜 낚시에서는 소리가 클럽 신시사이저로 바뀌고, 물 위로 소리 막대가 솟아요.', rod_galaxy: '대 속에 별이 흐르고, 박자를 맞추면 별똥별이 끝까지 달려가요. 진짜 낚시에서는 소리가 오르골과 종으로 바뀌고, 하늘에서 별똥별이 떨어져요.', rod_coral: '물방울이 떠다니고, 박자를 맞추면 소용돌이쳐 올라가요. 진짜 낚시에서는 소리가 가야금과 물방울로 바뀌고, 물에 소용돌이가 돌며 진주가 튀어요.',
  rod_whale: '작은 고래가 낚싯대를 돌며 헤엄치고, 잡는 순간 큰 고래가 물고기를 받쳐 올려요. 진짜 낚시에서는 소리가 합창과 고래 노래로 바뀌고, 물줄기가 솟아요.',
  bob_carrot: '물에 꽂힌 당근.', bob_duck: '물 위의 고무 오리.', bob_shrimp: '비스듬히 뜬 새우튀김.', bob_pong: '주황 탁구공.', bob_lolli: '소용돌이 막대사탕.',
  bob_octo: "막대를 껴안고 자다가, 날아갈 때와 '!' 진짜 입질 뒤에만 눈을 번쩍 떠요.", bob_light: '등불이 물에 비치고, 박자를 맞추면 환해져요.', bob_mirror: '물 위에 색 점이 퍼지고, 박자를 맞추면 빨리 돌아요.',
};
const RODS = [{ id: '', name: '기본', grade: 'basic' }, ...ROD_LIST], BOBS = [{ id: '', name: '기본', grade: 'basic' }, ...BOB_LIST];
const has = (L, id) => L.some((x) => x.id === id);
const st = { tab: q.get('tab') === 'bob' ? 'bob' : 'rod', rod: has(ROD_LIST, q.get('rod')) ? q.get('rod') : 'rod_scallion', bob: has(BOB_LIST, q.get('bob')) ? q.get('bob') : 'bob_carrot', view: ['all', 'turn', 'back', 'front'].includes(q.get('view')) ? q.get('view') : 'all' };

// ── 장면: 낮 하늘 + 나무 선착장 + 잔잔한 물 (파도는 진짜 화면 링크에서)
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe2f7); scene.fog = new THREE.Fog(0xcfe8fb, 40, 160);
const hemi = new THREE.HemisphereLight(0xfffaf0, 0x9fb08a, 1.5), sun = new THREE.DirectionalLight(0xfff1dc, 1.8); // 광장과 같은 빛
sun.position.set(-7, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 50 });
scene.add(hemi, sun);
const WY = -1.1;
const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2f8fcc, roughness: 0.35 })); water.rotation.x = -Math.PI / 2; water.position.y = WY; water.receiveShadow = true; scene.add(water);
const dockG = new THREE.Group(); scene.add(dockG);
for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 5), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xc79a68 : 0xbd8e5c, roughness: 0.9 })); m.position.set((i - 11.5) * 0.48, -0.06, -1.6); m.receiveShadow = true; dockG.add(m); }
const splash = makeSplashes(scene);
const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 300), zoom = new THREE.PerspectiveCamera(30, 1, 0.05, 200);

// ── 모두 보기: 세워 둔 낚싯대 줄 · 물에 뜬 찌 줄
const rackG = new THREE.Group(), floatG = new THREE.Group(); scene.add(rackG, floatG);
const rack = RODS.map((r, i) => { const o = makeRod(r.id); o.root.position.set((i - (RODS.length - 1) / 2) * 0.62, 0.33, 0); o.root.rotation.y = 0.75; o.pose(0, 0); rackG.add(o.root); return { ...r, o }; }); // 릴이 비스듬히 보이게
const floats = BOBS.map((b, i) => { const o = makeBobber(b.id); o.position.set((i - (BOBS.length - 1) / 2) * 0.52, WY, 6); floatG.add(o); return { ...b, o }; });
// ── 들고 있는 모습
const hold = new THREE.Group(); scene.add(hold);
const me = makeCharacter('#e0333c'); hidePaddle(me); me.setFace(makeFace('dots')); me.group.rotation.y = Math.PI; hold.add(me.group);
const line = makeLine(); hold.add(line.line);
const whale = makeWhaleCatch(scene), fish = makeModel('seabream'); fish.visible = false; scene.add(fish);
let rod = null, bob = null;
function dress() {
  const kill = (g) => { g.parent?.remove(g); g.traverse((o) => { o.geometry?.dispose?.(); if (o.material && !o.isSprite) o.material.dispose(); }); };
  if (rod?.id0 !== st.rod) { if (rod) { rod.ungrip(me.hands); kill(rod.root); } rod = makeRod(st.rod); rod.id0 = st.rod; rod.place(0); me.group.add(rod.root); rod.grip(me.hands); }
  if (bob?.id0 !== st.bob) { if (bob) kill(bob); bob = makeBobber(st.bob); bob.id0 = st.bob; hold.add(bob); }
}
// ── 움직임
const A = { kick: 0, bend: 0.08, want: 0.08, pitch: -0.95, pv: 0, dip: 0, dv: 0, real: 0, combo: 0, heat: 0, catchT: -1, side: 1, twitch: [] };
const catching = () => A.catchT >= 0;
const targets = () => (st.view === 'all' ? (st.tab === 'rod' ? rack.map((r) => r.o) : []) : [rod]);
const bobs = () => (st.view === 'all' ? floats.map((f) => f.o) : [bob]);
const ACT = {
  pull: () => { A.want = A.want > 0.3 ? 0.08 : 0.7; ui(); },
  hit: () => { A.kick = 1; A.pv += 7; A.combo++; A.heat = Math.min(3, A.heat + 0.5); A.last = 1.6; for (const r of targets()) r.hit(true); for (const b of bobs()) b.userData.hit?.(true); if (st.view !== 'all') splash.burst(0, WY, BZ(), 12, 0.8); },
  land: () => { if (catching()) return; if (st.view === 'all') { rack.forEach((r) => r.o.caught()); return; } A.catchT = 0; A.want = 0.7; rod.caught(); splash.burst(0, WY, BZ(), 40, 1.5); if (st.rod === 'rod_whale') whale.start(3); },
  tok: () => { A.dv += 3.2; for (const b of bobs()) splash.ring(b.position.x, WY, b.position.z, 0.6); },
  wig: () => { A.twitch = [0, 0.3, 0.6].map((d) => T + d); },
  real: () => { A.real = 1.6; for (const b of bobs()) splash.burst(b.position.x, WY, b.position.z, 8, 0.5); },
};
const BZ = () => (st.view === 'front' ? 2.2 : 5.4); // 찌까지 거리 (대어잡이는 가까움)
let T = 0, orb = { yaw: 2.6, pitch: 0.12, d: 4.6 };
const tipW = new THREE.Vector3(), to = new THREE.Vector3(), V = new THREE.Vector3();
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
function step(dt) {
  T += dt;
  A.kick = Math.max(0, A.kick - dt * 5); A.last = Math.max(0, (A.last || 0) - dt); if (!A.last) A.heat = Math.max(0, A.heat - dt);
  A.bend += (A.want - A.bend) * Math.min(1, dt * 9);
  A.pv += ((A.want > 0.3 ? -0.75 : -0.95) - A.pitch) * 140 * dt - A.pv * 11 * dt; A.pitch += A.pv * dt;
  while (A.twitch.length && A.twitch[0] < T) { A.twitch.shift(); A.dv += 2.6; }
  A.real = Math.max(0, A.real - dt);
  if (A.real > 0) { A.dip += (1 - A.dip) * Math.min(1, dt * 14); A.dv = 0; } else { A.dv += (-A.dip * 300 - A.dv * 14) * dt; A.dip += A.dv * dt; }
  const s = { heat: A.heat, pulse: Math.max(0, 1 - ((T * 1.8) % 1) * 2) };
  const bend = cl(A.bend + A.kick * 0.35, -0.3, 1.2), all = st.view === 'all';
  rackG.visible = all && st.tab === 'rod'; floatG.visible = all && st.tab === 'bob'; hold.visible = !all; dockG.visible = !(all && st.tab === 'bob');
  if (rackG.visible) for (const r of rack) { r.o.pose(A.want > 0.3 ? -0.05 : 0, A.want > 0.3 ? bend : 0); r.o.tick(T, dt, s); r.o.reelHandle.rotation.x -= dt * A.kick * 12; }
  if (floatG.visible) for (const f of floats) { f.o.position.y = WY - A.dip * 0.95; float(f.o, dt); }
  if (hold.visible) {
    rod.pose(A.pitch + A.kick * 0.25, bend, A.want > 0.3 ? Math.sin(T * 1.4) * 0.3 : 0); rod.tick(T, dt, s); rod.reelHandle.rotation.x -= dt * (A.want > 0.3 ? 6 : 0) + dt * A.kick * 30;
    me.tickOutfit?.(T, dt); me.group.updateMatrixWorld(true); rod.tip.getWorldPosition(tipW);
    bob.position.set(0, WY - (catching() || A.want > 0.3 ? Math.max(0.55, A.dip) : A.dip) * 0.95, BZ()); float(bob, dt); bob.visible = !catching();
    to.set(0, bob.position.y + 0.8, BZ()); if (catching()) to.copy(fish.position);
    line.set(tipW, to, A.want > 0.3 || catching() ? 0.12 : 0.6, 0, T);
  }
  if (catching()) { // 물고기가 솟아 앞으로 (session.js tickLand와 비슷한 길이)
    A.catchT += dt; const k = cl(A.catchT / 1.1, 0, 1), e = 1 - (1 - k) ** 3;
    fish.visible = true; fish.scale.setScalar(1.5); fish.position.set(-0.3 * e, WY + (1.9 - WY) * e + Math.sin(k * Math.PI) * 1.6, BZ() + (2.0 - BZ()) * e); fish.rotation.set(Math.sin(A.catchT * 25) * 0.25 * (1 - k), st.view === 'front' ? -0.4 : Math.PI / 2 + 0.5, 0);
    whale.tick(T, dt, k, fish.position, WY, st.view === 'front' ? 0.5 : Math.PI + 0.4);
    if (A.catchT > 2.6) { A.catchT = -1; fish.visible = false; A.want = 0.08; whale.stop(); }
  }
  splash.update(dt);
}
function float(b, dt) { b.rotation.set(Math.sin(T * 1.3 + b.position.x) * 0.07, b === bob && st.view === 'back' ? Math.PI - 0.35 : 0, Math.cos(T * 1.1 + b.position.x) * 0.07); b.userData.glow.material.opacity = 0.6 + 0.4 * Math.sin(T * 5); b.userData.alert?.(A.real > 0 || A.kick > 0.1); b.userData.tick?.(T, dt, WY - b.position.y); }
function view() {
  const W = innerWidth, H = innerHeight, asp = W / H; cam.aspect = asp; cam.clearViewOffset();
  if (st.view === 'all') { // 줄 전체가 들어오게 물러남 (세로 화면은 좌우로 끌기)
    const rodT = st.tab === 'rod', w = asp < 0.9 ? (rodT ? 3.2 : 2.2) : (rodT ? 9 : 6.2), h = rodT ? 3.9 : 2.1; cam.fov = 30;
    const d = Math.max(h, w / asp) / (2 * Math.tan(Math.PI / 12)), x = asp < 0.9 ? cl(pan, -2.6, 2.6) : 0, zz = rodT ? 0 : 6, y = rodT ? 1.2 : WY + 0.27;
    cam.position.set(x, y + (rodT ? 0.7 : 0.9), zz + d); cam.lookAt(x, y, zz);
  } else if (st.view === 'turn') { cam.fov = 38; const c = Math.cos(orb.pitch), d = orb.d * (asp < 0.9 ? 1.35 : 1); V.set(0.1, 1.55, 0.35); cam.position.set(V.x + Math.sin(orb.yaw) * d * c, Math.max(0.15, V.y + Math.sin(orb.pitch) * d), V.z + Math.cos(orb.yaw) * d * c); cam.lookAt(V); }
  else if (st.view === 'back') { cam.fov = asp < 1 ? 72 : 55; cam.position.set(0.95, 2.15, -3); cam.lookAt(-0.4, WY + 0.4, 11); } // 광장 혼자 낚시 카메라와 같은 자리
  else { cam.fov = asp < 0.9 ? 52 : 42; cam.position.set(0.4, 1.95, 7.6); cam.lookAt(0, -0.2, 1); }
  cam.updateProjectionMatrix();
  // 정보 창·단추가 가리지 않게 가운데를 조금 위로
  if (H > 500) cam.setViewOffset(W, H, W > 900 ? (st.view === 'all' ? -Math.round(W * 0.045) : -60) : 0, Math.round(H * (st.view === 'all' ? 0.07 : asp < 0.9 ? 0.11 : 0.05)), W, H);
}
let pan = 0, last = performance.now();
function draw(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
  step(dt); view();
  const W = innerWidth, H = innerHeight;
  renderer.setViewport(0, 0, W, H); renderer.render(scene, cam);
  const z = st.view === 'back' && st.tab === 'bob' && !catching(); $('ring').style.display = z ? 'block' : 'none';
  if (z) { // 게임의 찌 확대 창과 같은 카메라
    const s = Math.round(cl(Math.min(W, H) * 0.34, 130, 260)), x = W - s - 16, y = 16;
    Object.assign($('ring').style, { left: x - 4 + 'px', top: y - 4 + 'px', width: s + 8 + 'px', height: s + 8 + 'px' });
    zoom.position.set(0, WY + 0.55, BZ() - 2.6); zoom.lookAt(0, WY + 0.3, BZ());
    ring(s, x, H - y - s);
  }
}
// 동그란 확대 창: 화면에 그린 뒤 동그라미 밖은 원래 그림이 보이게 (스텐실 대신 따로 그려 붙이기)
const zc = document.createElement('canvas'), zr = $('ring'); zr.append(zc); Object.assign(zc.style, { width: '100%', height: '100%', borderRadius: '50%', display: 'block' });
const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace });
function ring(s) {
  const p = Math.round(s * Math.min(2, devicePixelRatio)); if (rt.width !== p) { rt.setSize(p, p); zc.width = zc.height = p; }
  zoom.aspect = 1; zoom.updateProjectionMatrix();
  renderer.setScissorTest(false); renderer.setViewport(0, 0, s, s); renderer.render(scene, zoom);
  zc.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - p, p, p, 0, 0, p, p);
  renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.render(scene, cam); // 화면은 다시 그림
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize); resize();

// ── 단추
const btn = (txt, on, fn, col) => { const b = document.createElement('button'); if (col) { const i = document.createElement('i'); i.style.background = col; b.append(i); } b.append(txt); if (on) b.className = 'on'; b.onclick = fn; return b; };
function ui() {
  dress();
  const rodT = st.tab === 'rod', L = rodT ? RODS : BOBS, cur = L.find((x) => x.id === st[st.tab]), all = st.view === 'all';
  document.querySelectorAll('#top button').forEach((b) => b.classList.toggle('on', b.dataset.tab === st.tab));
  $('items').replaceChildren(...L.map((x) => btn(x.name, !all && x.id === cur.id, () => { st[st.tab] = x.id; if (all) st.view = rodT ? 'turn' : 'back'; ui(); }, GRADE[x.grade][2])));
  $('view').replaceChildren(...[['all', '모두 보기'], ['turn', '돌려 보기'], ['back', '혼자 낚시 화면'], ['front', '대어잡이 화면']].map(([k, n]) => btn(n, st.view === k, () => { st.view = k; ui(); })));
  $('act').replaceChildren(...(rodT ? [['pull', A.want > 0.3 ? '힘 빼기' : '당기기'], ['hit', '박자 맞추기'], ['land', '잡기!']] : [['tok', '톡'], ['wig', '꿈틀'], ['real', "진짜 '!'"], ['hit', '박자 맞추기']]).map(([k, n]) => btn(n, false, ACT[k])));
  const link = `rod=${st.rod}&bob=${st.bob}`, g = GRADE[cur.grade], I = $('info');
  const LG = ROD_LIST.filter((x) => x.grade !== 'rare').map((x) => x.id), li = LG.indexOf(st.rod), band = rodT && li >= 0 ? [LG[(li + 1) % LG.length], st.rod, LG[(li + 2) % LG.length]].join(',') : ''; // 가운데 = 나
  I.innerHTML = all ? `<h1>${rodT ? '낚싯대' : '찌'} 시안</h1><p style="margin:0">아래에서 하나를 고르면 크게 볼 수 있어요. 점 색 = 등급 (파랑 고급 · 노랑 전설${rodT ? ' · 빨강 신화' : ''})</p>`
    : `<h1>${cur.name}<small class="${g[1]}">${g[0]}</small></h1><p style="margin:0">${DESC[cur.id]}</p><div class="links"><a class="b" target="_blank" href="fishing.html?${link}">진짜 낚시로 해 보기</a><a class="b" target="_blank" href="bigfish.html?${link}">대어잡이로 해 보기</a>${band ? `<a class="b" target="_blank" href="bigfish.html?rod=${band}">대어잡이 — 셋이 다른 전설 낚싯대로</a>` : ''}</div>`;
}
for (const b of document.querySelectorAll('#top button')) b.onclick = () => { st.tab = b.dataset.tab; ui(); };
let ptr = null;
$('c').addEventListener('pointerdown', (e) => { ptr = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => { if (!ptr) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr = { x: e.clientX, y: e.clientY }; pan -= dx * 0.006; if (st.view === 'turn') { orb.yaw -= dx * 0.009; orb.pitch = cl(orb.pitch + dy * 0.006, -0.35, 1.2); } });
addEventListener('pointerup', () => { ptr = null; });
$('c').addEventListener('wheel', (e) => { orb.d = cl(orb.d * (1 + e.deltaY * 0.001), 1.2, 9); }, { passive: true });
window.__items = { st, A, ACT, orb, ui, step, draw, renderer, scene, cam, get rod() { return rod; }, get bob() { return bob; }, rack, floats, makeRod, me };
ui();
renderer.setAnimationLoop(draw);

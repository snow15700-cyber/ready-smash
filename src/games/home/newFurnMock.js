// 🏠 3-5단계 🛋️ 새 가구 시안 (home-mock.html ?v=N-…) — AI 참고 그림(N-1·N-2·N-3)과 나란히 + 집에 놓은 모습
import * as THREE from 'three';
import { HOUSE_PLANS } from './plans.js';
import { NEW_FURNITURE, makeNewFurniture } from './furnitureNew.js';
import { makeFurniture } from './furniture.js';
import { SHOW_FURNITURE, makeShowFurniture } from './furnitureShow.js';
import { TANK_BUILD, TANK_SAMPLE } from './furnitureTank.js';
import { PHOTO_FURNITURE, PHOTO_SAMPLE, makePhotoFurniture } from './furniturePhoto.js';
import { COL, rbox, toon, wall } from './homeBuild.js';
import { addHomeGarage, garageSpot } from './homeGarage.js';
import { buildGarage } from './plazaBuildings.js';
import { HOME_CARS } from './homeCars.js';

const Y = 0.05, WALL_Y = 1.55;
const byId = Object.fromEntries([...NEW_FURNITURE, ...SHOW_FURNITURE, ...PHOTO_FURNITURE].map((f) => [f.id, f]));
const SHOW = new Set(SHOW_FURNITURE.map((f) => f.id)), PHOTO = new Set(PHOTO_FURNITURE.map((f) => f.id));
function put(root, id, x, z, ry = 0, y, data) {
  if (TANK_BUILD[id]) { const f = new THREE.Group(); TANK_BUILD[id](f, data); f.position.set(x, y ?? Y, z); f.rotation.y = ry; f.traverse((o) => { if (o.isMesh && !o.userData.ns) { o.castShadow = true; o.receiveShadow = true; } }); root.add(f); return f; }
  const f = PHOTO.has(id) ? makePhotoFurniture(id, data) : SHOW.has(id) ? makeShowFurniture(id, data) : byId[id] ? makeNewFurniture(id, data) : makeFurniture(id);
  f.position.set(x, y ?? (byId[id]?.wall ? WALL_Y : Y), z); f.rotation.y = ry; root.add(f);
  return f;
}
function label(text) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(43,42,51,0.82)'; g.beginPath(); g.roundRect(4, 6, 312, 60, 30); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 30px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 160, 37);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(1.25, 0.28, 1); s.renderOrder = 6;
  return s;
}
const plan = (id) => HOUSE_PLANS.find((p) => p.id === id);

// 그림처럼 가구를 줄지어 놓은 판 (spots = [id, x, z])
function sheet(k, spots, w, d, cam, data) {
  const root = k.root;
  rbox(root, w + 0.4, 0.24, d + 0.4, toon(COL.slab), 0, -0.12, 0, 0.08);
  rbox(root, w, 0.05, d, toon(0xf8efdf), 0, 0.025, 0, 0.02);
  k.rooms.push({ name: '', x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2, area: 0 });
  for (const [id, x, z] of spots) {
    const it = byId[id];
    if (it.wall) { wall(root, [x - it.w / 2 - 0.15, z], [x + it.w / 2 + 0.15, z], { h: 1.7, paint: COL.cream }); put(root, id, x, z + 0.08, 0, 1.05, data); }
    else put(root, id, x, z, 0, undefined, data);
    const s = label(`${it.icon} ${it.name}`); s.position.set(x, 0.1, z + Math.max(it.d, 0.5) / 2 + 0.45); root.add(s);
  }
  return { spawn: [0, 0], noChar: true, cam };
}

export const NEW_FURN_VIEWS = [
  { id: 'N-1', size: 'N', ref: 'N-1', name: '생활 가구 8', note: '소파·낮은 탁자·책장·옷걸이 / TV장·서랍장·식탁 세트·벽시계(지금 시각)',
    build: (k) => sheet(k, [['sofa', -4.2, -1.3], ['coffeeTable', -1.4, -1.3], ['bookshelf', 1.4, -1.5], ['coatRack', 4.1, -1.4],
      ['tvStand', -4.2, 1.9], ['drawers', -1.4, 1.9], ['dining', 1.4, 1.8], ['wallClock', 4.1, 1.4]], 10.6, 6.6,
    { target: [0, 0.5, 0.3], dir: [0.3, 0.85, 1], dist: 17 }) },
  { id: 'N-2', size: 'N', ref: 'N-2', name: '🏓 탁구장 세트 5', note: '탁구대 탁자 · 네트 칸막이 · 탁구공 등(천장) · 탁구채 의자 · 점수판 시계(위 시계 = 지금 시각)',
    build: (k) => sheet(k, [['ppTable', -2.5, -0.9], ['netDivider', 0, -1.0], ['scoreClock', 2.4, -1.5], ['paddleChair', -1.3, 1.6], ['ballLamp', 1.5, 1.6]], 7.4, 6.0,
    { target: [0, 0.9, 0.3], dir: [0.3, 0.75, 1], dist: 13 }) },
  { id: 'N-3', size: 'N', ref: 'N-3', name: '❄️ 겨울 오두막 세트 5', note: '돌 벽난로(불이 일렁임) · 흔들의자(천천히 흔들림) · 구름 털 러그 · 장작 더미 · 벽 선반(스노볼에 눈)',
    build: (k) => sheet(k, [['fireplace', -2.5, -1.1], ['rockingChair', 0, -0.9], ['wallShelf', 2.4, -1.5], ['firewood', -1.3, 1.6], ['furRug', 1.5, 1.6]], 7.4, 6.0,
    { target: [0, 0.6, 0.3], dir: [0.3, 0.75, 1], dist: 12.5 }) },
  { id: 'N-4', size: 'N', ref: 'N-1', name: '투룸에 놓기', note: '거실 = 생활 가구 · 침실 = ❄️ 겨울 오두막 (크기 비교용 — 캐릭터 키 1.35m)',
    build(k) {
      plan('2-A').build(k);
      const r = k.root;
      put(r, 'sofa', -2.5, -1.95); put(r, 'coffeeTable', -2.5, -0.5); put(r, 'tvStand', -2.5, 2.1, Math.PI);
      put(r, 'bookshelf', 0.05, -2.2); put(r, 'drawers', -0.75, -2.2); put(r, 'coatRack', 0.6, 1.9);
      put(r, 'dining', -4.0, 1.4); put(r, 'wallClock', -4.0, -2.42);
      put(r, 'fireplace', 3.0, -2.2); put(r, 'furRug', 3.0, -0.9); put(r, 'rockingChair', 4.4, -0.8, -Math.PI / 2 - 0.4);
      put(r, 'firewood', 1.65, -2.2); put(r, 'wallShelf', 1.08, 0.2, Math.PI / 2); put(r, 'bed', 3.5, 1.4, Math.PI / 2);
      return { spawn: [-1.0, 0.7] };
    } },
  { id: 'N-5', size: 'N', ref: 'N-2', name: '원룸에 🏓 세트', note: '탁구대 탁자 위에 탁구공 등 · 탁구채 의자 · 네트 칸막이 · 점수판 시계',
    build(k) {
      plan('1-A').build(k);
      const r = k.root;
      put(r, 'ppTable', -0.3, 0.2); put(r, 'ballLamp', -0.3, 0.2);
      put(r, 'paddleChair', -1.8, -1.6, 0.4); put(r, 'netDivider', 1.9, -0.6, Math.PI / 2);
      put(r, 'scoreClock', -0.9, -2.17); put(r, 'plant', -2.1, 1.8); put(r, 'rug', 1.2, 1.3);
      return { spawn: [1.0, 1.2] };
    } },
  // 🏆 6단계 전시 (E-1 그림과 나란히)
  { id: 'E-1', size: 'E', ref: 'E-1', name: '🏓 탁구 전시 3', note: '탁구채 벽걸이(가진 탁구채 3개·고급 이상 빛남) · 트로피 장(★★★ 금·★★ 은·★ 동) · 기록 액자(글자는 보기 값)',
    build: (k) => sheet(k, [['paddleRack', -2.4, -1.1], ['trophyCase', 0, -0.8], ['recordFrame', 2.4, -1.1]], 7.4, 3.4,
      { target: [0, 0.8, -0.9], dir: [0.3, 0.42, 1], dist: 10.5 }) },
  { id: 'E-2', size: 'E', ref: 'E-1', name: '전설 탁구채·꽉 찬 장', note: '전설 탁구채(프라이팬·통기타·고무 오리)가 걸린 모습 · 트로피 12자리 꽉 참',
    build: (k) => sheet(k, [['paddleRack', -2.4, -1.1], ['trophyCase', 0, -0.8], ['recordFrame', 2.4, -1.1]], 7.4, 3.4,
      { target: [0, 0.8, -0.9], dir: [0.3, 0.42, 1], dist: 10.5 },
      { paddles: ['paddle_pan', 'paddle_guitar', 'paddle_duck'], cups: { g: 6, s: 5, b: 9 }, rec: [['총 승리', '317승'], ['랭킹', '1위'], ['김제빵 랠리', '2048']] }) },
  { id: 'E-3', size: 'E', ref: 'E-1', name: '막 산 모습(기록 없음)', note: '기본 탁구채 1개만 · 업적 없음 = 흐린 컵 하나 · 기록 0',
    build: (k) => sheet(k, [['paddleRack', -2.4, -1.1], ['trophyCase', 0, -0.8], ['recordFrame', 2.4, -1.1]], 7.4, 3.4,
      { target: [0, 0.8, -0.9], dir: [0.3, 0.42, 1], dist: 10.5 },
      { paddles: [null, 'paddle_red', null], cups: {}, rec: [['총 승리', '0승'], ['랭킹', '-'], ['김제빵 랠리', '0']] }) },
  { id: 'E-5', size: 'E', ref: 'E-1', name: '📚 도감 책장', note: '도감 0% · 60%(보기 값) · 100%(금빛 책) — 기존 책장이 도감 책장으로',
    build(k) {
      const r = sheet(k, [], 7.4, 3.4, { target: [0, 0.9, -0.8], dir: [0.25, 0.3, 1], dist: 9.5 });
      put(k.root, 'bookshelf', -2.2, -0.8, 0, undefined, { dex: { got: 0, total: 30 } });
      put(k.root, 'bookshelf', 0, -0.8, 0, undefined, { dex: { got: 18, total: 30 } });
      put(k.root, 'bookshelf', 2.2, -0.8, 0, undefined, { dex: { got: 30, total: 30 } });
      return r;
    } },
  { id: 'E-6', size: 'E', ref: 'E-2', name: '🐟 수조', note: '물고기 크기 = cm 비례(가장 큰 것이 수조에 꽉 차게) · 문 위 명패 = 가장 대단한 한 마리 — 물고기는 보기 값',
    build(k) {
      const r = sheet(k, [], 7.4, 3.4, { target: [-0.2, 0.5, -0.8], dir: [0.25, 0.45, 1], dist: 6.2 });
      const lab = (t, x) => { const s = label(t); s.scale.multiplyScalar(0.8); s.position.set(x, 0.1, -0.1); k.root.add(s); };
      const now = Date.now();
      put(k.root, 'tank', -1.5, -0.8, 0, undefined, { fish: [{ f: 'mackerel', cm: 48.2, c: now, top: true, wk: 4 }] }); lab('작은 수조 (1마리 · 명패)', -1.5);
      put(k.root, 'tank', -0.1, -0.8, 0, undefined, { fish: [] }); lab('빈 작은 수조', -0.1);
      put(k.root, 'tankBig', 1.05, -0.8, 0, undefined, { fish: [{ f: 'dragon', cm: 262.4, c: now, top: true, wk: 1 }, { f: 'mackerel', cm: 40 }, { f: 'octopus', cm: 70 }] }); lab('큰 수조 (3마리 · 262cm 용왕)', 1.05);
      return r;
    } },
  { id: 'E-7', size: 'E', ref: 'E-2', name: '빈 수조 · 원룸에 놓기', note: '물고기를 아직 안 넣은 모습(물방울·수초만) · 원룸 벽 앞 큰 수조',
    build(k) {
      plan('1-A').build(k);
      const r = k.root;
      put(r, 'tankBig', -0.6, -2.05, 0, undefined, { fish: TANK_SAMPLE.tankBig }); put(r, 'tank', -2.05, -0.6, Math.PI / 2, undefined, { fish: [] });
      put(r, 'rug', -0.6, 0.4); put(r, 'plant', -2.1, 1.8);
      return { spawn: [0.4, 0.2] };
    } },
  { id: 'E-4', size: 'E', ref: 'E-1', name: '원룸에 놓기', note: '방 장면 느낌 — 벽걸이·액자는 벽에, 트로피 장은 벽 앞에',
    build(k) {
      plan('1-A').build(k);
      const r = k.root;
      put(r, 'trophyCase', -2.2, -0.4, Math.PI / 2); put(r, 'paddleRack', -1.5, -2.17); put(r, 'recordFrame', -0.2, -2.17);
      put(r, 'paddleChair', 1.2, -0.6, -0.5); put(r, 'rug', -0.6, 0.6); put(r, 'plant', -2.1, 1.8);
      return { spawn: [-0.4, 0.4] };
    } },
  // 🐋 6-5 대어잡이 폴라로이드 (참고 E-3) — 사진 속 장면은 지금 시안용 그림 · ③단계에서 귀항 기록으로 다시 그림
  { id: 'E-10', size: 'E', ref: 'E-3', name: '🐋 폴라로이드 액자·보드', note: '🖼️ 한 장 액자(폭 0.5) · 📌 코르크 보드(폭 1.0, 5장) · 오른쪽 둘 = 아직 사진이 없을 때 · 사진 속은 시안용 그림',
    build(k) {
      const r = sheet(k, [['photoFrame', -1.8, -1.1], ['photoBoard', -0.55, -1.1]], 5.6, 3.0, { target: [0.08, 1.05, -1.0], dir: [0.06, 0.12, 1], dist: 7.2 });
      const empty = { photos: [] };
      for (const [id, x] of [['photoFrame', 0.75], ['photoBoard', 1.95]]) {
        const it = byId[id]; wall(k.root, [x - it.w / 2 - 0.15, -1.1], [x + it.w / 2 + 0.15, -1.1], { h: 1.7, paint: COL.cream }); put(k.root, id, x, -1.02, 0, 1.05, empty);
      }
      const s = label('사진 없을 때'); s.position.set(1.35, 0.1, -0.2); k.root.add(s);
      return r;
    } },
  { id: 'E-11', size: 'E', ref: 'E-3', name: '🐋 원룸에 걸기', note: '방 장면 느낌 — 수조 위 벽에 보드 · 옆에 한 장 액자 (크기 비교용 캐릭터 키 1.35m)',
    build(k) {
      plan('1-A').build(k);
      const r = k.root;
      put(r, 'tankBig', -0.6, -2.05, 0, undefined, { fish: TANK_SAMPLE.tankBig }); put(r, 'photoBoard', -0.6, -2.17, 0, 1.75, PHOTO_SAMPLE());
      put(r, 'photoFrame', -1.75, -2.17, 0, 1.6, { photos: PHOTO_SAMPLE().photos.slice(1) });
      put(r, 'rug', -0.6, 0.4); put(r, 'plant', -2.1, 1.8);
      return { spawn: [0.2, 0.2] };
    } },
  { id: 'E-12', size: 'E', ref: 'E-3', name: '🐋 기록으로 다시 그린 사진', note: '귀항 기록(옷·포즈·막·cm)으로 장면을 다시 그린 진짜 사진 — 보기 기록 5장 (3명 · 2명+사장님 · 손님) · 보드 + 액자',
    build(k) {
      const r = sheet(k, [], 5.6, 3.0, { target: [0.08, 1.05, -1.0], dir: [0.06, 0.12, 1], dist: 6.4 });
      const now = Date.now(), day = 864e5;
      const P = (nick, equip, pose, me, g) => ({ nick, equip, pose, me: !!me, g: !!g });
      const recs = [
        { v: 'a', act: 3, cm: 812, at: now, crew: [P('가나', { body: 'body_uniform', head: 'head_cap', face: 'face_happy' }, 'paddleUp', 1), P('다라', { body: 'body_pe', head: 'head_cat' }, 'heart'), P('마바', { head: 'head_party' }, 'clap')] },
        { v: 'b', act: 2, cm: 455, at: now - day, crew: [P('가나', { body: 'body_uniform', head: 'head_cap', face: 'face_happy' }, 'v', 1), P('사아', { body: 'body_vest', head: 'head_beanie' }, 'thumb')] },
        { v: 'c', act: 1, cm: 402, at: now - 2 * day, crew: [P('가나', { body: 'body_pe' }, 'flex', 1), P('손님', {}, null, 0, 1), P('자차', { head: 'head_sprout' }, 'hello')] },
        { v: 'd', act: 3, cm: 640, at: now - 3 * day, crew: [P('가나', { body: 'body_monpe', head: 'head_band' }, 'muscle', 1), P('카타', { body: 'body_undershirt' }, 'bow')] },
        { v: 'e', act: 1, cm: 365, at: now - 4 * day, crew: [P('가나', {}, 'v', 1), P('파하', { head: 'head_cap' }, 'v')] },
      ];
      (async () => {
        const { drawPhoto, photoCaption } = await import('./photoScene.js');
        const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setPixelRatio(1); ren.setSize(320, 320, false); ren.outputColorSpace = THREE.SRGBColorSpace;
        const snap = (sc, cm, px) => { ren.setSize(px, px, false); ren.render(sc, cm); const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(ren.domElement, 0, 0); return c; };
        const photos = [];
        for (const rec of recs) photos.push({ img: await drawPhoto(rec, snap), ...photoCaption(rec) });
        ren.dispose(); ren.forceContextLoss?.();
        window.__photos = photos.map((p) => p.img);
        for (const [id, x, data] of [['photoFrame', -1.3, { photos: photos.slice(0, 1) }], ['photoBoard', 0.55, { photos }]]) {
          const it = byId[id]; wall(k.root, [x - it.w / 2 - 0.15, -1.1], [x + it.w / 2 + 0.15, -1.1], { h: 1.7, paint: COL.cream }); put(k.root, id, x, -1.02, 0, 1.05, data);
        }
      })();
      return r;
    } },
  // 🚗 6-4 집 앞 차고 (참고 0-4 = 광장 섬 차고와 같은 모양) — &plan=2-A &car=suv 로 바꿔 보기
  { id: 'E-8', size: 'E', ref: '0-4', name: '🚗 집 옆 차고', note: '집 오른쪽 바깥에 섬 차고와 같은 차고 · 내가 고른 09시 차 한 대 (&plan=·&car=로 바꿔 보기)',
    build(k) {
      const q = new URLSearchParams(location.search);
      const info = (plan(q.get('plan')) || plan('1-B')).build(k) || {};
      addHomeGarage(k, q.get('car') || 'roadster');
      let x0 = 1e9, z1 = -1e9; for (const r of k.rooms) { x0 = Math.min(x0, r.x0); z1 = Math.max(z1, r.z1); }
      const [gx] = garageSpot(k), cx = (x0 + gx + 2.6) / 2;
      return { ...info, cam: { target: [cx, 0.8, z1 - 2.2], dir: [0.42, 0.75, 1], dist: (gx + 2.6 - x0) * 1.55 + 4 } };
    } },
  { id: 'E-9', size: 'E', ref: '0-4', name: '🚗 차 6대', note: '09시 차 6대를 차고에 넣은 모습 (로드스터 · SUV · 해치백 · 드리프트 · 타임 · 눈썰매)',
    build(k) {
      HOME_CARS.forEach((c, i) => {
        const g = buildGarage({ light: false, car: c.id, open: true }); g.position.set((i - 2.5) * 5.4, 0, 0); k.root.add(g);
        const s = label(c.name); s.scale.multiplyScalar(2.2); s.position.set((i - 2.5) * 5.4, 4.1, 2.2); k.root.add(s);
      });
      rbox(k.root, 34, 0.2, 10, toon(COL.grass), 0, -0.12, 1.5, 0.06);
      return { noChar: true, cam: { target: [0, 0.9, 1], dir: [0.1, 0.38, 1], dist: 46 } };
    } },
];

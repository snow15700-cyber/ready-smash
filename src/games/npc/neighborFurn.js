// 🏠 이웃이 된 단골의 가구 (docs/dev/npc.md 12장) — 가구점 '이웃의 가구' 칸(다섯 번째 부탁까지 끝낸 단골 것만 삼, 서버 SQL 192가 확인) · 내 집 · 그 단골의 집 · 시안(home-mock.html ?v=K-…)
//  규칙은 home/furniture.js와 같음: 원점 = 바닥 칸 가운데 · 앞 = +z · 책상 위에 올리는 가구. 누르면 g.userData.tap()
import * as THREE from 'three';
import { canvasTex } from '../../arena-kit.js';
import { rbox, toon } from '../home/homeBuild.js';
import { C, cyl, ball } from '../home/furnKit.js';
import { KID_FURN, PENGUIN_FURN } from './neighborFurnVillage.js';
import { ANGLER_FURN, BUTLER_FURN } from './neighborFurnPlaza.js';
import { BAKER_FURN, STAR_FURN } from './neighborFurnLast.js';

const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], W = 512, H = 200, NAP = 3, two = (n) => String(n).padStart(2, '0');
// 일곱 조각 숫자 하나 (왼쪽 위 x, y · 폭 w · 높이 h)
function digit(g, n, x, y, w, h, on, off) {
  const t = h * 0.13, m = h / 2, k = t * 0.16, hor = (yy) => [[x + k + t / 2, yy], [x + t + k, yy - t / 2], [x + w - t - k, yy - t / 2], [x + w - k - t / 2, yy], [x + w - t - k, yy + t / 2], [x + t + k, yy + t / 2]];
  const ver = (xx, a, b) => [[xx, a + k], [xx + t / 2, a + k + t / 2], [xx + t / 2, b - k - t / 2], [xx, b - k], [xx - t / 2, b - k - t / 2], [xx - t / 2, a + k + t / 2]], L = x + t / 2, R = x + w - t / 2, T = y + t / 2, B = y + h - t / 2, M = y + m;
  const P = { a: hor(T), g: hor(M), d: hor(B), f: ver(L, T, M), b: ver(R, T, M), e: ver(L, M, B), c: ver(R, M, B) };
  for (const s of 'abcdefg') { g.fillStyle = SEG[n].includes(s) ? on : off; g.beginPath(); P[s].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.fill(); }
}
// 화면: 평소 = 지금 시각(쌍점이 1초마다 깜빡) · 누르면 3초 '5분만 더' · 아침 9시~9시 10분 = 붉은 '지각'이 번갈아
//  at = 시각을 정해 둘 때 · only = 한 화면만 보일 때 'nap'·'late'·'time' (둘 다 시안용) → { mesh, tick, tap }
function screen(w, h, col, at, only) {
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); let key = '', nap = 0;
  const tex = canvasTex(W, H, () => {}), g = tex.image.getContext('2d'); mat.map = tex; mesh.userData.live = true;
  const word = (s, c) => { g.fillStyle = c; g.font = '800 118px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, W / 2, H / 2 + 6); };
  const tick = () => {
    const d = at || new Date(), ms = Date.now(), blink = ms % 1000 < 500, late = d.getHours() === 9 && d.getMinutes() < 10, show = only ? only : ms < nap ? 'nap' : late && ms % 4000 < 1500 ? 'late' : 'time', k = show + d.getHours() + ':' + d.getMinutes() + (show === 'time' && blink);
    if (k === key) return; key = k; const c = late ? '#ff7a66' : col;
    g.fillStyle = '#1d1c2a'; g.fillRect(0, 0, W, H);
    if (show === 'nap') word('5분만 더', col); else if (show === 'late') word('지각', c);
    else { const s = two(d.getHours()) + two(d.getMinutes()), X = [34, 138, 282, 386]; for (let i = 0; i < 4; i++) digit(g, +s[i], X[i], 30, 88, 140, c, 'rgba(255,255,255,.055)'); g.fillStyle = blink ? c : 'rgba(255,255,255,.055)'; for (const y of [76, 124]) { g.beginPath(); g.arc(254, y, 9, 0, 7); g.fill(); } }
    tex.needsUpdate = true;
  };
  tick(); return { mesh, tick, tap: () => { nap = Date.now() + NAP * 1000; } };
}
// 누르면 시계가 몸을 한 번 움찔
const wire = (g, b, s, press) => { let t0 = -9, t1 = 0; g.userData.tick = (t) => { t1 = t; s.tick(); const k = t - t0, q = k < 0.5 ? Math.exp(-k * 9) : 0; b.scale.set(1 + q * 0.06, 1 - q * 0.12, 1 + q * 0.06); if (press) press.position.y = press.userData.y - (k < 0.14 ? 0.014 : 0); }; g.userData.tap = () => { t0 = t1; s.tap(); }; };

export const LATE_CLOCKS = {
  // A 안대 쓴 시계: 둥글고 통통한 몸 + 이마로 올린 보라 안대
  A(g, at, only) {
    const b = new THREE.Group(); g.add(b); const body = toon(0xfbf3e2), dark = toon(0x2b2a3c), pu = toon(0x7b6bb5), pd = toon(0x5d4f95);
    rbox(b, 0.42, 0.24, 0.17, body, 0, 0.15, 0, 0.075); rbox(b, 0.35, 0.15, 0.02, dark, 0, 0.128, 0.08, 0.03);
    for (const x of [-0.13, 0.13]) ball(b, 0.032, toon(C.wood), x, 0.026, 0.01);
    const s = screen(0.315, 0.123, '#9fe0c0', at, only); s.mesh.position.set(0, 0.128, 0.0915); b.add(s.mesh);
    const m = new THREE.Group(); m.position.set(0, 0.247, -0.008); m.rotation.x = -0.3; b.add(m);
    for (const x of [-1, 1]) { const e = rbox(m, 0.165, 0.085, 0.035, pu, x * 0.076, 0, 0.078, 0.016); e.rotation.z = -x * 0.05; const lid = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 14, Math.PI), toon(0xffffff)); lid.rotation.z = Math.PI; lid.position.set(x * 0.078, 0.01, 0.098); m.add(lid); }
    rbox(b, 0.405, 0.026, 0.158, pd, 0, 0.232, -0.006, 0.012); wire(g, b, s);
  },
  // B 서류가방 시계: 남색 가방 + 손잡이 + 삐져나온 빨간 넥타이
  B(g, at, only) {
    const b = new THREE.Group(); g.add(b); const nv = toon(0x3d4d74), nd = toon(0x2f3d5c), gold = toon(0xe0b04a), red = toon(C.red);
    rbox(b, 0.44, 0.27, 0.13, nv, 0, 0.145, 0, 0.035); rbox(b, 0.452, 0.022, 0.142, nd, 0, 0.222, 0, 0.008); rbox(b, 0.36, 0.148, 0.02, toon(0xfbf3e2), 0, 0.122, 0.062, 0.02);
    const s = screen(0.325, 0.122, '#ffd27a', at, only); s.mesh.position.set(0, 0.122, 0.0735); b.add(s.mesh);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.013, 8, 20, Math.PI), nd); h.position.set(0, 0.278, 0); h.castShadow = true; b.add(h);
    for (const x of [-0.14, 0.14]) rbox(b, 0.042, 0.036, 0.014, gold, x, 0.224, 0.074, 0.006);
    const tie = new THREE.Group(); tie.position.set(0.19, 0.285, 0.03); tie.rotation.z = -0.5; b.add(tie); rbox(tie, 0.045, 0.05, 0.02, red, 0, 0, 0, 0.008); // 가방 틈으로 나온 넥타이
    const tail = rbox(b, 0.055, 0.15, 0.014, red, 0.236, 0.2, 0.03, 0.006); tail.rotation.z = 0.16; const tip = rbox(b, 0.039, 0.039, 0.0135, red, 0.248, 0.127, 0.03, 0.004); tip.rotation.z = 0.16 + Math.PI / 4;
    for (const x of [-0.16, 0.16]) rbox(b, 0.05, 0.02, 0.12, nd, x, 0.008, 0, 0.006); wire(g, b, s);
  },
  // C 나무 막대 시계: 낮고 넓은 나무 몸 + 위에 큰 빨간 '5분만 더' 단추 + 구름
  C(g, at, only) {
    const b = new THREE.Group(); g.add(b); const wd = toon(C.wood), sk = toon(0x7fb2e5), wh = toon(0xffffff);
    rbox(b, 0.46, 0.2, 0.15, wd, 0, 0.115, 0, 0.03); rbox(b, 0.41, 0.155, 0.02, toon(0x2b2a3c), 0, 0.115, 0.07, 0.02); rbox(b, 0.48, 0.022, 0.17, toon(C.woodDark), 0, 0.011, 0, 0.008);
    const s = screen(0.375, 0.1465, '#ffffff', at, only); s.mesh.position.set(0, 0.115, 0.0815); b.add(s.mesh);
    cyl(b, 0.07, 0.074, 0.022, toon(C.cream), -0.1, 0.222, 0, 24); const btn = cyl(b, 0.056, 0.058, 0.04, toon(C.red), -0.1, 0.246, 0, 24); btn.userData.y = 0.246;
    const cl = new THREE.Group(); cl.position.set(0.12, 0.25, 0); b.add(cl); for (const [x, y, r] of [[-0.05, -0.008, 0.034], [0, 0.008, 0.046], [0.052, -0.006, 0.036]]) ball(cl, r, wh, x, y, 0, 16); rbox(cl, 0.15, 0.03, 0.06, wh, 0, -0.024, 0, 0.014);
    for (const x of [-0.17, 0.17]) cyl(b, 0.02, 0.022, 0.01, sk, x, 0.002, 0, 12); wire(g, b, s, btn);
  },
};

// home/furniture.js FURNITURE 목록 끝에 붙음. npc = 누구의 가구인가 (값은 rules.js FURN_PRICE)
const CLOCK = { icon: '⏰', w: 0.5, d: 0.5, on: true, npc: 'late' };
export const NPC_FURNITURE = [
  { id: 'clockMask', name: '안대 쓴 시계', ...CLOCK, h: 0.3, note: '지금 시각을 알려 주는 전자시계 · 누르면 "5분만 더" · 바닥이나 책상 위에' },
  { id: 'clockBag', name: '서류가방 시계', ...CLOCK, h: 0.35, note: '넥타이가 삐져나온 가방 모양 전자시계 · 누르면 "5분만 더" · 바닥이나 책상 위에' },
  { id: 'clockWood', name: '나무 시계', ...CLOCK, h: 0.3, note: '큰 단추와 구름이 달린 전자시계 · 누르면 "5분만 더" · 바닥이나 책상 위에' },
  { id: 'mirrorBall', name: '미러볼', icon: '🪩', w: 0.5, d: 0.5, h: 2.6, hang: true, npc: 'penguin', note: '천장에 매다는 미러볼 · 켜면 12초 동안 빛 점이 방을 돌아요 · 길을 막지 않아요' },
  { id: 'penguinRack', name: '펭귄 옷걸이', icon: '🐧', w: 0.5, d: 0.5, h: 1.65, npc: 'penguin', note: '걸어 둔 펭귄 옷 · 건드리면 아무도 없는데 날개를 파닥여요' },
  { id: 'miniSnowman', name: '안 녹는 눈사람', icon: '⛄', w: 0.5, d: 0.5, h: 0.5, on: true, npc: 'snowkid', note: '찌를 때마다 표정이 바뀌어요(다섯 가지) · 바닥이나 책상 위에' },
  { id: 'hideBucket', name: '숨바꼭질 양동이', icon: '🪣', w: 0.5, d: 0.5, h: 0.45, on: true, npc: 'snowkid', note: '들추면 안에 숨은 눈덩이가 빼꼼 · 바닥이나 책상 위에' },
  { id: 'fishChair', name: '캠핑 낚시 의자', icon: '🎣', w: 1, d: 1, h: 1, npc: 'angler', note: '앉아서 낚싯대를 드리우는 의자 · 앉으면 입질이 와요(물고기는 안 잡혀요)' },
  { id: 'fishBucket', name: '물고기 양동이', icon: '🐟', w: 0.5, d: 0.5, h: 0.35, on: true, npc: 'angler', note: '들여다보면 물고기가 퐁 튀어 올라요 · 바닥이나 책상 위에' },
  { id: 'catTower', name: '나비넥타이 캣타워', icon: '🐈', w: 0.5, d: 0.5, h: 1, npc: 'butler', note: '내 고양이가 맨 위에 올라가 자요 · 건드리면 방울이 흔들려요' },
  { id: 'silverDish', name: '은쟁반 밥상', icon: '🍽️', w: 0.5, d: 0.5, h: 0.25, on: true, npc: 'butler', note: '은뚜껑을 열면 고양이 만찬이 나와요 · 바닥이나 책상 위에' },
  { id: 'breadOven', name: '작은 빵 오븐', icon: '🍞', w: 0.5, d: 0.5, h: 0.4, on: true, npc: 'baker', note: '누르면 빵이 부풀고 문이 열려요 · 바닥이나 책상 위에' },
  { id: 'breadCushion', name: '소보로빵 방석', icon: '🥯', w: 1, d: 1, h: 0.45, npc: 'baker', note: '앉으면 폭신하게 눌리고 부스러기가 톡톡 튀어요' },
  { id: 'starLamp', name: '별자리 무드등', icon: '🌌', w: 0.5, d: 0.5, h: 0.4, on: true, npc: 'star', note: '켜면 12초 동안 밤하늘이 둥글게 떠올라 별자리가 돌아요 · 바닥이나 책상 위에' },
  { id: 'starScope', name: '별똥별 망원경', icon: '🔭', w: 0.5, d: 0.5, h: 1.3, npc: 'star', note: '들여다보면 하늘을 훑고 별똥별이 하나 지나가요' },
];
export const NPC_BUILD = { clockMask: (g) => LATE_CLOCKS.A(g), clockBag: (g) => LATE_CLOCKS.B(g), clockWood: (g) => LATE_CLOCKS.C(g),
  mirrorBall: (g) => PENGUIN_FURN.A(g), penguinRack: (g) => PENGUIN_FURN.B(g), miniSnowman: (g) => KID_FURN.A(g), hideBucket: (g) => KID_FURN.B(g),
  fishChair: (g) => ANGLER_FURN.A(g), fishBucket: (g) => ANGLER_FURN.B(g), catTower: (g) => BUTLER_FURN.A(g), silverDish: (g) => BUTLER_FURN.B(g),
  breadOven: (g) => BAKER_FURN.A(g), breadCushion: (g) => BAKER_FURN.B(g), starLamp: (g) => STAR_FURN.A(g), starScope: (g) => STAR_FURN.B(g) };

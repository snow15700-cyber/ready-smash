// 감정표현 1단계 시안 (emotes.html, docs/dev/emotes.md) — 일반 9개 + 고급 8개. 한 캔버스에 칸마다 잘라 그림 (hands.html과 같은 방식)
// 주소: ?t=3 시각 고정 · ?hold=1 포즈에서 멈춤(스크린샷용) · ?view=back 뒤에서 · ?body=bear 몸 · ?face=happy 얼굴 · ?hand=1.3 손 크기 · ?near=1 가까이 · ?big=5 그 칸 크게
import * as THREE from 'three';
import { makeCharacter } from './scene.js';
import { applyLook } from './items.js';
import { FACE_LIST } from './faces.js';
import { EMOTES, EMOTE_IDS, playEmote, emoteCurve, emoteSfx, TIME } from './emotes.js';
import { initAudio, playEmoteSfx } from './audio.js';

const params = new URLSearchParams(location.search);
const fixedT = params.has('t') ? Number(params.get('t')) : null;
const grid = document.getElementById('grid'), canvas = document.getElementById('c'), bar = document.getElementById('bar');
const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
r.setPixelRatio(Math.min(devicePixelRatio, 2));
r.outputColorSpace = THREE.SRGBColorSpace;
r.setScissorTest(true);
await document.fonts.load('40px Jua').catch(() => {});

const BODIES = [['body_none', '흰 몸'], ['body_uniform', '유니폼'], ['body_padding', '롱패딩'], ['body_knight', '기사 갑옷'], ['body_penguin', '펭귄'], ['body_bear', '곰 인형탈']];
const FACES = [['face_none', '없음'], ...FACE_LIST.slice(0, 5).map(({ id, name }) => ['face_' + id, name])];
const opt = {
  body: params.get('body') ? 'body_' + params.get('body') : 'body_none',
  face: params.get('face') ? 'face_' + params.get('face') : 'face_dots',
  view: params.get('view') || 'front',
  hold: params.get('hold') === '1',
  hand: Number(params.get('hand') || 1),
  near: params.get('near') === '1',
  sound: false, // 소리: 크게 본 칸(두 번 누른 칸)만
};
const HOLD = 2.6, IDLE = 0.6; // 한 바퀴: 쉬기 → 준비·포즈 → 유지 2.6초 → 돌아오기 → 쉬기
const cells = [], people = [];

function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c8a0, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(3, 6, -5); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.9); fill.position.set(-3, 4, 5); scene.add(fill);
}
function floor(scene, rad, col = 0xd9d3c6) { const f = new THREE.Mesh(new THREE.CircleGeometry(rad, 48), new THREE.MeshLambertMaterial({ color: col })); f.rotation.x = -Math.PI / 2; scene.add(f); }
function person(id, offset = 0, cellRef = null) {
  const c = makeCharacter('#e0333c');
  c.setHold(true); // 광장처럼 탁구채를 몸 옆에
  applyLook(c, { body: opt.body, face: opt.face });
  const p = { c, id, offset, e: null, cell: cellRef, a: 0 };
  people.push(p);
  return p;
}
// 옷·얼굴을 바꾸면 손 색 등이 바뀌므로 감정표현을 새로 검
function restyle() {
  for (const p of people) { p.e?.clear(); p.e = null; applyLook(p.c, { body: opt.body, face: opt.face }); }
}
function step(p, t) {
  if (!p.e) p.e = playEmote(p.c, p.id, { handScale: opt.hand });
  const d = EMOTES[p.id], go = d.go ?? TIME.go, cycle = IDLE + TIME.ready + (d.len ?? go + HOLD) + TIME.back + IDLE;
  if (opt.hold || fixedT != null && params.get('hold') !== '0') { p.e.tick(t, 1, 0, d.len ? (params.has('a') ? Number(params.get('a')) : t % d.len) : 0); return; } // 고급은 ?a=초 로 그 순간에서 멈춤
  const { k, dip, a } = emoteCurve(p.id, ((t + p.offset) % cycle) - IDLE, HOLD);
  // 고급 소리: 소리를 켰고 그 칸을 크게 봤을 때만 (여러 칸이 한꺼번에 울리지 않게)
  if (opt.sound && p.cell?.el.classList.contains('big') && a > p.a) for (const kind of emoteSfx(p.id, p.a, a)) playEmoteSfx(kind);
  p.a = a;
  p.e.tick(t, k, dip, a);
}
const section = (title, sub) => { const h = document.createElement('h2'); h.className = 'sec'; h.innerHTML = `${title} <small>${sub}</small>`; grid.appendChild(h); };
function cell(no, label, sub, setup) {
  const el = document.createElement('div'); el.className = 'cell';
  el.innerHTML = `<span>${no ? `<i>${no}</i>` : ''}${label}</span><small>${sub}</small>`; grid.appendChild(el);
  const scene = new THREE.Scene(); lights(scene);
  const holder = new THREE.Group(); scene.add(holder);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const c = { el, no, scene, holder, cam, yaw: 0, drag: null, ticks: [], view: null };
  setup(c);
  el.addEventListener('pointerdown', (e) => { c.drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (c.drag != null) { c.yaw += (e.clientX - c.drag) * 0.012; c.drag = e.clientX; } });
  el.addEventListener('pointerup', () => { c.drag = null; });
  el.addEventListener('dblclick', () => el.classList.toggle('big'));
  if (params.get('big') === String(no)) el.classList.add('big');
  cells.push(c);
  return c;
}
const look = (cam, pos, at) => { cam.position.set(...pos); cam.lookAt(...at); };

// ── 일반 9개 (캐릭터 앞 = -z → '앞에서'는 카메라가 -z 쪽)
const sec = { common: () => section('😎 일반 — 멈춘 포즈', '얼굴은 각자 낀 얼굴 그대로 · 탁구채는 동작하는 동안 쏙 숨김(탁구채 번쩍만 들고 함)'),
  rare: () => section('🕺 고급 — 3초 움직이는 동작 + 소리', '위 \'소리 켜기\'를 누르고 칸을 두 번 눌러 크게 보면 그 칸 소리가 나요'),
  legend: () => section('🌟 전설 — 동작 + 내 주변 배경 효과', '17~23 + 25 · 소리는 위 \'소리 켜기\' 후 칸을 두 번 눌러 크게') };
const SUB = {
  v: '오른손 브이 · 몸 살짝 기울임', thumb: '오른손 엄지 척 · 왼손 허리', heart: '머리 위에서 양손 하트 · 좌우로 살랑', bow: '45° 꾸벅 · 두 손 모으기',
  flex: '막대기 팔이 쑥 · 머리 옆 주먹 (부들부들)', paddleUp: '탁구채를 머리 위로', hello: '얼굴 옆에서 손 흔들기', backThumb: '뒤돌아 엄지로 등 가리키기 · 어깨 너머로 봄', gyaru: '거꾸로 브이 · 앞으로 숙이고 갸웃',
  muscle: '왼팔 알통 → 오른팔 알통 → 양손 허리로 가슴 펴기 · 흡! 3번', dance: '양손 머리 위 · 0.5초마다 좌우로 통통 · 신나는 리듬',
  clap: '깡총 3번 · 박수 6번', spinPaddle: '손가락 끝에서 세운 탁구채가 바람개비처럼 빙글 · 휙휙', shoulder: '양손 어깨 높이 · 들썩들썩 · 장구 장단',
  doze: '고개가 스르르 → 번쩍 2번 · Zzz · 드르렁', twirl: '제자리 한 바퀴 → 멈칫 → 양손 하늘로 · 짠!', slump: '털썩 주저앉아 바닥을 쿵쿵쿵',
};
Object.assign(SUB, {
  siu: '달려와서 웅크렸다 점프하며 반 바퀴 → 쿵 착지 · 양손 아래로 쫙 · 금빛 SIUUUUUU · 충격파 · 외침 녹음', trophy: '아래에서 트로피를 꺼내 머리 위로 통통 · 금가루 · 빛기둥 · 팡파레',
  stage: '양손 들고 좌우로 · 뒤에서 폭죽 5발 · 색종이 · 함성', t1: '쉿! · 뒤에서 T1 깃발이 솟아 펄럭 · 폭죽',
  charge: '웅크려 부들부들 → 펑! → 둥실 · 번개 오라 · 바닥 빛 · 우우웅 → 펑', mvp: '단상이 솟아 올려 줌 · MVP 깃발 · 손 흔들기 · 박수',
  disco: '한 손 하늘 가리키며 엉덩이 흔들기 · 미러볼 · 바닥 색 조명 · 낚시 록 자리 비트', angler: '낚싯대로 버팀 → 확 당김 → 황금 탁구공 물고기를 머리 위로 · 릴 → 첨벙',
});
let lastGrade = null;
for (const id of EMOTE_IDS) {
  const d = EMOTES[id];
  if (d.grade !== lastGrade) { lastGrade = d.grade; sec[d.grade](); }
  cell(d.no, `${d.emo} ${d.name}`, SUB[id] || '', (c) => {
    floor(c.scene, d.grade === 'legend' ? 2.2 : 1.2);
    const p = person(id, 0, c); c.holder.add(p.c.group);
    if (id === 'siu') p.c.group.position.z = 1; // 앞으로 2m 달려오므로 칸 가운데서 착지하게
    c.ticks.push((t) => step(p, t));
    c.view = () => {
      const far = d.grade === 'legend' && !opt.near; // 전설: 점프·깃발·폭죽까지 보이게 멀리
      const z = opt.near ? 2.0 : far ? 6.2 : 3.4, at = opt.near ? 1.15 : far ? 1.4 : 0.82, y = opt.near ? 1.35 : far ? 1.7 : 1.3, s = opt.view === 'back' ? 1 : -1; // 가까이 = 윗몸·손만
      look(c.cam, [0.15 * s * (opt.near ? 1 : 3.3), y, z * s], [0, at, 0]);
    };
  });
}

// ── 광장 거리에서 (8.5m) — 등급마다 한 줄로 동시에
section('🔭 광장 카메라 거리', '실제 광장처럼 멀리서 — 이 거리에서도 무슨 동작인지 알아보이나요?');
for (const [grade, label] of [['common', '일반 9개 한꺼번에'], ['rare', '고급 8개 한꺼번에'], ['legend', '전설 한꺼번에']]) cell(0, label, '왼쪽부터 ' + EMOTE_IDS.filter((id) => EMOTES[id].grade === grade).map((id) => EMOTES[id].no).join('·') + '번', (c) => {
  c.el.classList.add('big'); c.el.style.height = '46vh';
  floor(c.scene, 40);
  const ids = EMOTE_IDS.filter((id) => EMOTES[id].grade === grade);
  ids.forEach((id, i) => {
    const p = person(id, i * 0.15); c.holder.add(p.c.group);
    p.c.group.position.set(-(i - (ids.length - 1) / 2) * 1.15, 0, 0); // 앞에서 볼 때 왼쪽부터 번호 순서 (캐릭터 오른쪽 = +x가 화면 왼쪽)
    c.ticks.push((t) => step(p, t));
  });
  c.cam.fov = 50; c.noSpin = true;
  c.view = () => (opt.view === 'back' ? look(c.cam, [0, 1.1 + Math.sin(0.42) * 8.5, Math.cos(0.42) * 8.5], [0, 1.1, 0]) : look(c.cam, [0, 1.1 + Math.sin(0.42) * 8.5, -Math.cos(0.42) * 8.5], [0, 1.1, 0]));
});

// ── 단추 줄
function buttons() {
  bar.innerHTML = '';
  const grp = (label, list, key, after) => {
    const b = document.createElement('b'); b.textContent = label; bar.appendChild(b);
    for (const [v, name] of list) {
      const e = document.createElement('button'); e.textContent = name; if (opt[key] === v) e.className = 'on';
      e.onclick = () => { opt[key] = v; after?.(); buttons(); };
      bar.appendChild(e);
    }
  };
  grp('몸', BODIES, 'body', restyle);
  grp('얼굴', FACES, 'face', restyle);
  grp('보기', [['front', '앞에서'], ['back', '뒤에서 (광장 카메라)']], 'view');
  grp('거리', [[false, '온몸'], [true, '가까이 (손)']], 'near');
  grp('감정표현 때 손 크기', [[1, '그대로 4.5cm'], [1.3, '1.3배'], [1.6, '1.6배']], 'hand', restyle);
  grp('움직임', [[false, '반복 재생'], [true, '포즈에서 멈춤']], 'hold');
  grp('소리 (고급, 크게 본 칸만)', [[false, '끔'], [true, '🔊 켜기']], 'sound', () => initAudio());
}
buttons();

const wrap = canvas.parentElement;
let simT = 0, lastMs = null;
const clock = () => (fixedT ?? simT);
function frame(ms) {
  if (lastMs != null) simT += (ms - lastMs) / 1000;
  lastMs = ms;
  const t = clock();
  const W = wrap.clientWidth, H = wrap.clientHeight;
  if (canvas.width !== Math.round(W * r.getPixelRatio()) || canvas.height !== Math.round(H * r.getPixelRatio())) r.setSize(W, H, false);
  r.setScissor(0, 0, W, H); r.clear();
  const wr = wrap.getBoundingClientRect();
  for (const p of people) p.c.tickOutfit(t, 1 / 60);
  for (const c of cells) {
    const b = c.el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) continue;
    const x = b.left - wr.left, y = H - (b.bottom - wr.top);
    r.setViewport(x, y, b.width, b.height); r.setScissor(x, y, b.width, b.height);
    c.cam.aspect = b.width / b.height; c.view(); c.cam.updateProjectionMatrix();
    c.holder.rotation.y = c.yaw + (c.drag == null && fixedT == null && !c.noSpin ? Math.sin(simT * 0.35) * 0.25 : 0);
    for (const f of c.ticks) f(t);
    r.render(c.scene, c.cam);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__emotes = { cells, opt, people, restyle };

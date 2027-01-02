// 🧭 숨은 단골들 0단계 시안 (/npc-mock.html, docs/dev/npc.md 8장) — 모습·말하기·수첩을 보고 고르는 페이지. 게임 규칙·서버 없음
// 주소: ?view=all|talk|book|item|new|grade · ?npc=baker… · ?stage=0~4 (0 처음 만남 · 1 부탁 · 2 하는 중 · 3 다 했을 때 · 4 모두 끝) · ?step=1~5
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { makeOutfit } from '../../outfits.js';
import { makeHat } from '../../hats.js';
import { makeFace } from '../../faces.js';
import { hidePaddle } from '../fishing/world.js';
import { talkBubble } from '../village/kid.js';
import { NPC, NPCS } from './data.js';
import { createNpc } from './people.js';
import { FINE } from './fine/index.js';
import { gradeCss, gradeFx, gradeRow, gradeText, setGrade } from './gradeMock.js';
import { STAGE } from './mockScenes.js';
import { bookHtml, talkHtml } from './talkUi.js';
import { PICS } from './pics.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui'), css = document.createElement('style'); document.head.append(css);
css.textContent = `html,body{margin:0;height:100%;overflow:hidden;background:#1e182d}#c{position:fixed;inset:0;width:100%;height:100%;display:block;cursor:grab}
.mk{position:fixed;left:0;right:0;top:0;zoom:var(--s);padding:26px 40px 80px;display:flex;align-items:flex-start;gap:34px;font:500 18px/1.4 'Pretendard Variable',Pretendard,sans-serif;color:#eadfca;pointer-events:none}.mk::before{content:'';position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#17142ad9,#17142a99 34%,#17142a00 41%,#17142a00 59%,#17142a99 64%,#17142ad9);-webkit-mask:linear-gradient(#000 45%,#0000);mask:linear-gradient(#000 45%,#0000)}.mk2::before{display:none}.mk.flat::before{background:#17142ab8}
.mk>*{pointer-events:auto}.mk h1{margin:0;font:700 25px/1.2 'Gowun Batang',Batang,serif;color:#efe0c2}.mk button{all:unset;box-sizing:border-box;cursor:pointer;padding:3px 0 5px;color:#d9cdb8;text-shadow:0 1px 2px #120e20e6,0 0 8px #120e20aa}.mk button:hover{color:#fff3d8}.mk button.on{color:#efe0c2;box-shadow:inset 0 -2px #ffd48a}.mk button:focus-visible{outline:2px solid #fff3d8}
.mk .g{display:flex;gap:20px}.mk .sp{flex:1}.mk2{top:62px;padding-top:8px;gap:22px;font-size:17px}
.ft{position:fixed;left:0;right:0;bottom:0;height:46%;background:linear-gradient(#17142a00,#17142aa6);pointer-events:none}.nm{position:fixed;white-space:nowrap;transform:translate(-50%,0);text-align:center;pointer-events:none;color:#efe0c2;font:700 21px/1.35 'Gowun Batang',Batang,serif;text-shadow:0 1px 2px #120e20e6,0 0 6px #120e20aa,0 0 14px #120e20aa;zoom:var(--s)}.nm small{display:block;font:500 15px/1.4 'Pretendard Variable',Pretendard,sans-serif;color:#eadfca}` + gradeCss;
const pick = (v, L, d) => (L.includes(v) ? v : d);
const st = { view: pick(q.get('view'), ['all', 'talk', 'book', 'item', 'new', 'grade'], 'all'), how: pick(q.get('how'), ['npc', 'wear'], 'npc'), near: pick(q.get('near'), ['full', 'top', 'low'], 'full'), npc: NPC[q.get('npc')] ? q.get('npc') : 'baker', sel: 'baker', stage: Math.min(4, Math.max(0, +q.get('stage') || 0)), step: Math.min(4, Math.max(0, (+q.get('step') || 1) - 1)), hello: 0, talking: true, prog: pick(q.get('prog'), ['start', 'mid', 'full'], 'mid') };

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.05, 200), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun);
sun.position.set(-5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 30 }); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004;
const light = (L) => { scene.background = new THREE.Color(L.bg); scene.fog = new THREE.Fog(...L.fog); hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; };

const people = Object.fromEntries(NPCS.map((n) => [n.id, createNpc(n.id)])), bub = talkBubble(); scene.add(bub.s);
// 보상을 우리 캐릭터가 입으면: 머리만 · 옷만 · 둘 다
const wear = {}; function wearers(id) { return wear[id] ||= [['hat'], ['outfit'], ['hat', 'outfit']].map((L) => { const c = makeCharacter('#e0333c'), r = new THREE.Group(), n = NPC[id]; hidePaddle(c); if (L.includes('outfit')) c.setOutfit(makeOutfit(n.look.outfit, c)); if (L.includes('hat')) c.setHat(makeHat(n.look.hat, c)); c.setFace(makeFace('dots')); c.group.rotation.y = Math.PI; r.add(c.group); return { r, c }; }); }
// 👗 새 옷 (npc-fine.md): 전 모습과 나란히 · 보상으로 입은 모습(머리만·옷만·둘 다). 만든 사람만 단추가 나옴
const fineIds = Object.keys(FINE), fine = {}; function fines(id, how) { return fine[id + how] ||= how === 'npc' ? [0, 1].map((f) => { const p = createNpc(id, false, !!f); return { r: p.root, c: p.char, p, fx: f ? gradeFx(p.root, id) : null }; }) : [['hat'], ['outfit'], ['hat', 'outfit']].map((L) => { const c = makeCharacter('#e0333c'), r = new THREE.Group(); hidePaddle(c); if (L.includes('outfit')) c.setOutfit(makeOutfit(FINE[id], c)); if (L.includes('hat')) c.setHat(makeHat(FINE[id], c)); c.setFace(makeFace('dots')); c.group.rotation.y = Math.PI; r.add(c.group); return { r, c, fx: gradeFx(r, id, L.map((x) => (x === 'hat' ? 'head' : 'body'))) }; }); }
// 그리는 횟수(그림자 빼고)와 삼각형
const weigh = (o) => { let n = 0, t = 0; o.updateMatrixWorld(true); o.traverseVisible((m) => { if (!m.isMesh && !m.isSprite) return; if (m.parent === o && m.material.transparent) return; n += [].concat(m.material).length; const g = m.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; }); return [n, t]; };
const sets = {}; let cur = null;
const stageOf = (k) => { if (!sets[k]) { const g = new THREE.Group(); sets[k] = { g, tick: STAGE[k].build(g), def: STAGE[k] }; } return sets[k]; };

// 수첩 그림: 게임도 같은 파일을 씀 (scripts/npc-pics.cjs로 찍음)
const pics = PICS;
const PROG = { start: { baker: { found: 1, step: 0, on: 1, prog: 34 } }, mid: { baker: { found: 1, step: 2, on: 1, prog: 41 }, late: { found: 1, step: 1, on: 1, prog: 6 }, angler: { found: 1, step: 3, on: 0, prog: 0 }, penguin: { found: 1, step: 1, on: 1, prog: 10 } }, full: Object.fromEntries(NPCS.map((n) => [n.id, { found: 1, step: 5 }])) };

const STAGES = ['처음 만남', '부탁할 때', '하는 중', '다 했을 때', '모두 끝난 뒤'];
function lines() { // 지금 할 말 · 단추
  const n = NPC[st.npc], Q = n.quests[st.step];
  if (st.stage === 0) return { stage: 'hello', line: n.hello[st.hello], btn: st.hello < n.hello.length - 1 ? '듣기' : '어떤 부탁인데요?' };
  if (st.stage === 1) return { stage: 'offer', line: Q[3], btn: '들어줄게요', prog: 0 };
  if (st.stage === 2) return { stage: 'doing', line: n.idle, btn: '더 하고 올게요', prog: Q[1] > 1 ? Math.floor(Q[1] * 0.4) : 0 };
  if (st.stage === 3) return { stage: 'done', line: Q[4], btn: '보상 받기', prog: Q[1] };
  return { stage: 'end', line: n.idle2 || n.idle, btn: '또 올게요' };
}
function next() {
  const n = NPC[st.npc]; if (!st.talking) { st.talking = true; return draw(); }
  if (st.stage === 0) { if (st.hello < n.hello.length - 1) st.hello++; else { st.stage = 1; st.step = 0; } } else if (st.stage === 1) st.stage = 2; else if (st.stage === 2) st.stage = 3; else if (st.stage === 3) { if (st.step < 4) { st.step++; st.stage = 1; } else st.stage = 4; } else st.talking = false; draw();
}
const tab = (k, v, t) => `<button data-${k}="${v}" class="${String(st[k]) === String(v) ? 'on' : ''}">${t}</button>`;
function draw() {
  if (st.view === 'new' && !FINE[st.npc]) st.npc = fineIds[0];
  const key = st.view === 'new' || st.view === 'grade' ? 'all' : st.view === 'all' || st.view === 'item' ? 'all' : st.npc;
  if (cur?.key !== key + st.view + st.npc + st.how) {
    if (cur) scene.remove(cur.g, ...cur.who); const S = stageOf(key), who = []; light(S.def.light); scene.add(S.g);
    if (st.view === 'all') NPCS.forEach((n, i) => { const p = people[n.id].root; p.position.set((i - 3) * 1.1, 0, Math.abs(i - 3) * 0.1); p.rotation.y = -(i - 3) * 0.05; who.push(p); });
    else if (st.view === 'grade') NPCS.forEach((n, i) => { const { r } = fines(n.id, 'npc')[1]; r.position.set((i - 3) * 1.1, 0, Math.abs(i - 3) * 0.1); who.push(r); });
    else if (st.view === 'new') { const F = fines(st.npc, st.how), m = (F.length - 1) / 2; F.forEach(({ r }, i) => { r.position.set((i - m) * 1.2, 0, 0); who.push(r); }); }
    else if (st.view === 'item') wearers(st.npc).forEach(({ r }, i) => { r.position.set((i - 1) * 1.25, 0, 0); r.rotation.y = -(i - 1) * 0.1 - 0.2; who.push(r); });
    else { const p = people[st.npc].root; p.position.set(0, 0, 0); p.rotation.y = -0.2; who.push(p); }
    scene.add(...who); cur = { key: key + st.view + st.npc + st.how, g: S.g, who, tick: S.tick }; spin = 0;
  }
  const L = lines(), n = NPC[st.npc], nav = `<div class="g">${NPCS.map((x) => tab('npc', x.id, x.name)).join('')}</div>`; let h = `<div class="mk ${st.view === 'talk' ? '' : 'flat'}"><h1>숨은 단골들 시안</h1><div class="g">${tab('view', 'all', '모두 보기')}${tab('view', 'talk', '말하기')}${tab('view', 'item', '보상 입어 보기')}${tab('view', 'book', '단골 수첩')}${tab('view', 'new', '새 옷')}${tab('view', 'grade', '등급 고르기')}</div><span class="sp"></span>${st.view === 'book' ? `<div class="g">${tab('prog', 'start', '막 시작했을 때')}${tab('prog', 'mid', '중간')}${tab('prog', 'full', '모두 끝냈을 때')}</div>` : ''}</div>`;
  if (st.view === 'talk' || st.view === 'item') h += `<div class="mk mk2">${nav}<span class="sp"></span>${st.view === 'talk' ? `<div class="g">${STAGES.map((t, i) => tab('stage', i, t)).join('')}</div>${st.stage > 0 && st.stage < 4 ? `<div class="g">${[0, 1, 2, 3, 4].map((i) => tab('step', i, i + 1)).join('')}</div>` : ''}` : ''}</div>`;
  if (st.view === 'new') { const kg = (i) => { const [a, t] = weigh(fines(st.npc, 'npc')[i].r); return `그리기 ${a}번, 삼각형 ${(t / 10000).toFixed(1)}만 개`; }; h += `<div class="mk mk2"><div class="g">${NPCS.filter((x) => FINE[x.id]).map((x) => tab('npc', x.id, x.name)).join('')}</div><span class="sp"></span><div class="g">${tab('how', 'npc', '전과 나란히')}${tab('how', 'wear', '보상으로 입기')}</div><div class="g">${tab('near', 'full', '전체')}${tab('near', 'top', '머리 가까이')}${tab('near', 'low', '옷 가까이')}</div></div><div class="ft"></div>` + (st.how === 'npc' ? [['전 모습', kg(0)], ['새 모습', kg(1)]] : [['머리만', ''], ['옷만', ''], ['둘 다', '']]).map(([a, b], i) => `<div class="nm" data-w="${i}">${a}<small>${b}</small></div>`).join(''); }
  if (st.view === 'grade') h += `<div class="mk mk2"><span>머리와 옷의 등급을 따로 골라 보세요. 반짝임은 느낌만 보는 예시예요.</span><span class="sp"></span><button data-copy="1">고른 등급 복사하기</button></div><div class="ft"></div>` + NPCS.map((x) => `<div class="nm" data-nm="${x.id}">${x.name}${gradeRow(x.id)}</div>`).join('');
  bub.s.visible = false;
  if (st.view === 'talk' && st.talking) { h += talkHtml({ npc: n, ...L, step: st.stage ? st.step : null }); bub.set(L.line); }
  if (st.view === 'book') { h += bookHtml(PROG[st.prog], pics, st.sel); }
  if (st.view === 'all' || st.view === 'item') h += '<div class="ft"></div>';
  if (st.view === 'all') h += NPCS.map((x) => `<div class="nm" data-nm="${x.id}">${x.name}<small>${x.role}</small></div>`).join('');
  if (st.view === 'item') h += [['머리만', n.items.head + ', 세 번째 부탁'], ['옷만', n.items.body + ', 마지막 부탁'], ['둘 다', '']].map(([a, b], i) => `<div class="nm" data-w="${i}">${a}<small>${b}</small></div>`).join('');
  ui.innerHTML = h;
}
ui.addEventListener('click', (e) => {
  if (st.view === 'book') { const o = e.target.closest('.nb-one'); if (o) { st.sel = o.dataset.npc; return draw(); } }
  const gp = e.target.closest('[data-gp]'); if (gp) { setGrade(...gp.dataset.gp.split('|')); return draw(); }
  const cp = e.target.closest('[data-copy]'); if (cp) { const say = (t) => { cp.textContent = t; }; if (navigator.clipboard) navigator.clipboard.writeText(gradeText()).then(() => say('복사했어요'), () => say('복사하지 못했어요')); else say('복사하지 못했어요'); return; }
  const b = e.target.closest('[data-act],[data-view],[data-npc],[data-stage],[data-step],[data-prog],[data-how],[data-near]'); if (!b) return; const d = b.dataset;
  if (d.act === 'next') return next(); if (d.act === 'close') { if (st.view === 'book') st.view = 'all'; else st.talking = false; return draw(); }
  for (const k of ['view', 'npc', 'prog', 'how', 'near']) if (d[k]) st[k] = d[k]; if (d.stage) st.stage = +d.stage; if (d.step) st.step = +d.step; if (d.npc) { st.stage = st.view === 'talk' ? 0 : st.stage; st.step = 0; } st.hello = 0; st.talking = true; draw();
});
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'KeyE' && st.view === 'talk') next(); if (e.code === 'Escape') { if (st.view === 'book') st.view = 'all'; else st.talking = false; draw(); } if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { const i = NPCS.findIndex((n) => n.id === st.npc); st.npc = NPCS[(i + (e.code === 'ArrowRight' ? 1 : 6)) % 7].id; st.stage = st.hello = st.step = 0; st.talking = true; draw(); } });
let spin = 0, drag = null; const cv = renderer.domElement; // 끌면 돌려 보기 · 모두 보기에서 누르면 그 사람
cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, m: 0 }; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (!drag) return; const d = e.clientX - drag.x; drag.x = e.clientX; drag.m += Math.abs(d); spin += d * 0.008; });
cv.addEventListener('pointerup', (e) => { if (drag?.m < 5 && st.view === 'all') { let best = null, bd = 90; const v = new THREE.Vector3(); for (const n of NPCS) { v.copy(people[n.id].root.position).setY(0.8).project(cam); const d = Math.abs((v.x * 0.5 + 0.5) * innerWidth - e.clientX); if (d < bd) { bd = d; best = n.id; } } if (best) { st.npc = best; st.view = 'talk'; st.stage = st.hello = st.step = 0; st.talking = true; draw(); } } drag = null; });
function resize() { const s = Math.min(1.25, Math.max(0.5, Math.min(innerWidth / 1600, innerHeight / 900))); document.documentElement.style.setProperty('--s', s); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); draw();

const v3 = new THREE.Vector3(), label = (el, x, z) => { if (!el) return; v3.set(x, -0.06, z).project(cam); const s = +getComputedStyle(document.documentElement).getPropertyValue('--s') || 1; el.style.left = `${((v3.x * 0.5 + 0.5) * innerWidth) / s}px`; el.style.top = `${((0.5 - v3.y * 0.5) * innerHeight) / s}px`; };
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt; const talk = st.view === 'talk', sleep = st.stage === 2 || st.stage === 4;
  cam.fov = 32; const wide = Math.max(1, 1.72 / cam.aspect);
  if (st.view === 'all' || st.view === 'grade') { cam.position.set(0, 1.5, 8.3 * wide); cam.lookAt(0, 0.62, 0); } else if (st.view === 'item') { cam.position.set(0, 1.35, 5.2 * wide); cam.lookAt(0, 0.72, 0); } else { const H = people[st.npc].h, d = (900 * H) / (st.view === 'talk' ? 420 : 520) / 0.573; cam.position.set(0, 1.3, d); cam.lookAt(0, H * 0.26, 0); } // 머리 끝 = 화면 위 130, 발 = 550쯤 (900 기준)
  const nw = st.view === 'new' && fines(st.npc, st.how); if (nw) { const n = st.near, w = Math.max(1, 1.5 / cam.aspect); cam.fov = 26; cam.position.set(0, n === 'top' ? 1.4 : n === 'low' ? 0.85 : 1.25, (n === 'full' ? 5 : nw.length > 2 ? 3.9 : 2.9) * w); cam.lookAt(0, n === 'top' ? 1.28 : n === 'low' ? 0.5 : 0.72, 0); }
  cam.updateProjectionMatrix(); cur.tick?.(T, dt, cam);
  if (st.view === 'grade') NPCS.forEach((n, i) => { const { r, p, fx } = fines(n.id, 'npc')[1]; p.tick(T, dt); fx(T); r.rotation.y = -(i - 3) * 0.05 + spin; label(ui.querySelector(`[data-nm="${n.id}"]`), r.position.x, 0.6); });
  if (nw) nw.forEach(({ r, c, p, fx }, i) => { fx?.(T); if (p) p.tick(T, dt); else { c.tickOutfit(T, dt); c.hands?.sway(T); } r.rotation.y = spin; const el = ui.querySelector(`[data-w="${i}"]`); label(el, r.position.x, 0.4); if (st.near !== 'full' && el) el.style.top = `${(innerHeight - 90) / (+getComputedStyle(document.documentElement).getPropertyValue('--s') || 1)}px`; });
  if (st.view === 'item') wearers(st.npc).forEach(({ r, c }, i) => { c.tickOutfit(T, dt); c.hands?.sway(T); r.rotation.y = -(i - 1) * 0.1 - 0.2 + spin; label(ui.querySelector(`[data-w="${i}"]`), r.position.x, 0.4); });
  else for (const n of NPCS) { const p = people[n.id]; if (!p.root.parent) continue; p.tick(T, dt, talk && st.talking && !(sleep && n.id !== 'baker')); if (talk) p.root.rotation.y = -0.2 + spin; if (st.view === 'all') { p.root.rotation.y = -(NPCS.indexOf(n) - 3) * 0.05 + spin; label(ui.querySelector(`[data-nm="${n.id}"]`), p.root.position.x, 0.6); } }
  if (bub.s.visible) { bub.s.position.set(0, people[st.npc].h + 0.06, 0); bub.fit(cam, dt); }
  renderer.render(scene, cam); if (!window.__stop) requestAnimationFrame(frame);
}
requestAnimationFrame(frame); window.__npc = { st, draw, next, weigh, fines, spin: (v) => { spin = v; } };

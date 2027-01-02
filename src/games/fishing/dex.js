// 🐟 도감 (fishing.md 9장): 잡은 종·잡은 수·가장 큰 cm. 못 잡은 칸 = 검은 그림자 + 조건 아이콘. 물고기·잡동사니 탭.
// 줄 나누기 (12/13 사용자, 옷장처럼): 🎄 크리스마스 한정(맨 위) · 기본 물고기 · 🐋 대어잡이(참치·개복치·핑퐁 고래, 서버 110 'bigfish')
// 손님: 이 브라우저(localStorage)에만 기록. 로그인: 서버 도감만(useServerDex) — 이 브라우저 기록은 안 보이고 안 섞음.
import { watchIcons } from '../../emojiIcons.js';
import * as THREE from 'three';
import { GRADE } from './data.js';
import { COND, JUNK, SPECIES } from './rules.js';
import { scoreOfCm, sizeTier } from './rules.js';
import { makeModel } from './models.js';
import { SEASON_XMAS } from '../../xmas/flag.js';
import { xmasLeftText } from '../../xmas/ending.js';
import { BIG_FISH, bfTierOfCm } from '../bigfish/fish.js';
import { makeBigFish } from '../bigfish/models.js';
import { STEALTH } from '../stealth/flag.js';
import { fishKinds, prog, sync as stealthSync } from '../stealth/progress.js';
import { FISH as SNEAK } from '../stealth/rules.js';

// 🐋 대어잡이 물고기 3종 (막 1~3). 도감 칸 모양만 — 잡은 기록은 서버(110)가 막마다 { n, best }
const BIG = BIG_FISH.map((b, i) => ({ ...b, kind: 'big', act: i + 1 }));
const BIG_IDS = new Set(BIG.map((b) => b.id));
// 📦 쉿, 낚시 금지 10종 (stealth-fishing.md 4장): 수는 그 놀이의 서버 기록(191), 손님은 그 기기. 놀이가 켜진 곳에서만 보임
const SNEAKS = STEALTH ? Object.entries(SNEAK).map(([id, f]) => ({ id, name: f.name, grade: ['common', 'rare', 'legend'][f.big || 0] })) : [];
let bigDex = {}; // 막 → { n, best }

const KEY = 'fishing-dex', PKEY = 'fishing-sim-paddles';
let dex = {}, paddles = [];
try { dex = JSON.parse(localStorage.getItem(KEY) || '{}'); paddles = JSON.parse(localStorage.getItem(PKEY) || '[]'); } catch { /* 저장 안 됨 */ }
let online = false, records = {};
// 로그인하면 서버 도감만 보여 줌 (12/5 🐞: 서버 도감을 못 받아 오면 이 브라우저(손님) 기록이 대신 보이고, 그동안 잡은 것도 이 브라우저에 쌓여 기기마다 도감이 달랐음)
// srv: '' 손님 | 'loading' 받아 오는 중 | 'ok' | 'fail' 못 받아 옴(도감을 다시 열면 다시 시도)
let srv = '', fetcher = null, importer = null, pulling = null, seen = new Set();
const IKEY = 'fishing-dex-imported'; // 이 기기의 도감을 서버로 한 번 보냈음 (72)
export function setServerDex(r) { online = true; srv = 'ok'; bigDex = Object.fromEntries((r.bigfish || []).map((x) => [x.act, { n: x.n, best: +x.best }])); seen = new Set(r.seen || []); dex = Object.fromEntries((r.dex || []).map((x) => [x.id, { n: x.n, best: +x.best }])); records = Object.fromEntries((r.records || []).map((x) => [x.id, x])); }
// 로그인했을 때 부름: 바로 이 브라우저 기록을 치우고(보이지도 섞이지도 않게) 서버 도감을 받아 옴. fetch = account.fishDex
// imp = account.fishDexImport: 받아 온 뒤 이 기기에만 있던 종류를 '예전에 잡아 봤음'으로 한 번 보냄 (72, 종류만 — 수·cm·랭킹·업적은 그대로)
export function useServerDex(fetch, imp) {
  if (!online) { online = true; dex = {}; records = {}; seen = new Set(); bigDex = {}; }
  fetcher = fetch; importer = imp || null;
  return refreshDex();
}
// 서버 도감 다시 받기 (못 받으면 1초·2초 쉬고 두 번 더)
export function refreshDex() {
  if (!fetcher) return Promise.resolve(false);
  if (pulling) return pulling;
  if (srv !== 'ok') srv = 'loading';
  if (dexOpen()) render();
  pulling = (async () => {
    for (let i = 0; i < 3; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 1000 * i));
      const d = await fetcher().catch(() => null);
      if (d) { setServerDex(d); await importLocal(); return true; }
    }
    if (srv !== 'ok') srv = 'fail';
    return false;
  })().finally(() => { pulling = null; if (dexOpen()) render(); });
  return pulling;
}
async function importLocal() {
  if (!importer) return;
  try { if (localStorage.getItem(IKEY)) return; } catch { return; }
  let local = {};
  try { local = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* 못 읽음 */ }
  const ok = new Set([...SPECIES, ...JUNK].map((s) => s.id));
  const ids = Object.keys(local).filter((id) => ok.has(id) && local[id]?.n > 0 && !dex[id]?.n && !seen.has(id));
  if (ids.length) { const r = await importer(ids).catch(() => null); if (!r) return; setServerDex(r); } // 실패하면 다음에 다시
  try { localStorage.setItem(IKEY, '1'); } catch { /* 저장 안 됨 */ }
}
// 서버가 '잡았다'를 받아 준 물고기·잡동사니만 화면 도감에 더함 (서버가 알려 준 최고 cm)
export function applyServerCatch(id, best) {
  if (!online) return;
  const e = dex[id] || { n: 0, best: 0 };
  e.n++; e.best = Math.max(e.best, +best || 0);
  dex[id] = e;
  if (dexOpen()) render();
}
const save = () => { if (online) return; try { localStorage.setItem(KEY, JSON.stringify(dex)); localStorage.setItem(PKEY, JSON.stringify(paddles)); } catch { /* 저장 안 됨 */ } };

export const dexHave = () => SPECIES.filter((s) => dex[s.id]?.n > 0).length; // 💬 채팅 '도감 O/O' (ui/plazaChat.js)
export const fishCount = () => SPECIES.reduce((n, s) => n + (dex[s.id]?.n || 0), 0);
export const ownedPaddles = () => paddles;
// 잡은 것 기록 → { first: 도감에 처음, rec: 그 종 최고 기록 } (물고기·잡동사니)
// 로그인 중이면 화면 도감은 안 바꾸고 미리 보기만 (서버가 받아 주면 applyServerCatch로 더함 — 서버에 안 남은 것이 도감에 보이지 않게)
export function recordCatch(c, cm) {
  const e = dex[c.id] || { n: 0, best: 0 };
  const first = !e.n, rec = c.kind === 'fish' && cm > e.best;
  if (online) return { first, rec, best: rec ? cm : e.best };
  e.n++; if (rec) e.best = cm;
  dex[c.id] = e; save();
  return { first, rec, best: e.best };
}
export function addPaddle(id) { if (!paddles.includes(id)) { paddles.push(id); save(); } }

// ── 작은 그림 (처음 한 번 찍어 둠). sil = 검은 그림자
let snapR = null;
const cache = {};
// 📦 쉿, 낚시 금지 물고기는 미리 찍어 둔 그림(stealth/fishpics, 놀이 중에 찍으면 한 장에 0.06초 멈칫). 모양을 바꾸면 node scripts/stealth-fish-pics.cjs
const BAKED = Object.fromEntries(Object.entries(import.meta.glob('../stealth/fishpics/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(20, -5), v]));
export function modelImage(id, sil = false, px = 180, fresh = false) { // fresh = 그림 파일을 안 쓰고 새로 찍음
  const key = `${id}/${sil}/${px}`, baked = !fresh && px === 180 && BAKED[sil ? `${id}-dark` : id];
  if (cache[key] && !fresh) return cache[key];
  if (baked) { const im = new Image(); im.src = baked; return (cache[key] = im); }
  if (!snapR) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8fb4d0, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(1.5, 3, 4); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20); cam.position.set(0, 0.25, 2.2); cam.lookAt(0, 0.03, 0);
    snapR = { renderer, scene, cam, silMat: new THREE.MeshBasicMaterial({ color: 0x1d2a3e }) };
  }
  const { renderer, scene, cam, silMat } = snapR;
  renderer.setSize(px, px, false);
  const m = BIG_IDS.has(id) ? makeBigFish(id) : makeModel(id), holder = new THREE.Group();
  holder.add(m); holder.rotation.y = m.userData.faceZ || JUNK.some((j) => j.id === id) ? 0 : -0.55;
  m.userData.anim?.(0.7);
  if (sil) m.traverse((o) => { if (o.isSprite) o.visible = false; });
  scene.add(holder);
  scene.overrideMaterial = sil ? silMat : null;
  renderer.setClearColor(0, 0); renderer.render(scene, cam);
  scene.overrideMaterial = null; scene.remove(holder);
  const img = new Image(); img.src = renderer.domElement.toDataURL(); if (fresh) return img;
  cache[key] = img;
  return img;
}

// 🐟 옆모습 그림 (🏠 수조 '자세히 보기' — 키 비교·자): 머리 → 오른쪽 · 결과 { src, frac(그림 가로 중 몸길이 비율), hr(높이/길이) }
const sideCache = {};
export function sideImage(id, px = 480) {
  const key = `${id}/${px}`;
  if (sideCache[key]) return sideCache[key];
  modelImage(id, false, 8); // 그림판 준비
  const { renderer, scene } = snapR;
  const m = BIG_IDS.has(id) ? makeBigFish(id) : makeModel(id), holder = new THREE.Group(), turn = new THREE.Group();
  turn.add(m); holder.add(turn);
  if (m.userData.faceZ) turn.rotation.y = Math.PI / 2;
  m.userData.anim?.(0.7);
  m.traverse((o) => { if (o.isSprite) o.visible = false; });
  const box = new THREE.Box3().setFromObject(holder), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const L = Math.max(sz.x, 1e-3), hr = sz.y / L;
  // 가로 2 : 세로 1 그림 · 몸길이 = 가로 90% (너무 높으면 줄임)
  const s = Math.min(0.9 / L, 0.45 / Math.max(sz.y, 1e-3));
  turn.position.sub(c); holder.scale.setScalar(s);
  const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.25, -0.25, -10, 10); cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0);
  renderer.setSize(px, px / 2, false);
  scene.add(holder); renderer.setClearColor(0, 0); renderer.render(scene, cam); scene.remove(holder);
  const out = { src: renderer.domElement.toDataURL(), frac: L * s, hr };
  return (sideCache[key] = out);
}

// ── 도감 화면
const css = `
#dex { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.45); backdrop-filter: blur(4px); font-family: Jua, 'Pretendard Variable', sans-serif; }
#dex.open { display: flex; }
#dex .box { width: min(760px, calc(100vw - 36px)); max-height: calc(100vh - 64px); max-height: calc(100dvh - 72px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); display: flex; flex-direction: column; border-radius: 22px; background: rgba(15,25,50,.82); border: 1px solid rgba(255,255,255,.18); color: #fff; overflow: hidden; }
#dex .top { display: flex; align-items: center; gap: 8px; padding: 14px 16px 10px; }
#dex .top h3 { margin: 0; font-size: 22px; font-weight: 400; flex: 1; white-space: nowrap; }
#dex .tabs { display: flex; gap: 6px; }
#dex .top h3 small { font-size: 14px; color: rgba(255,255,255,.65); margin-left: 6px; }
#dex .tabs button, #dex .x { font: inherit; font-size: 15px; border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.08); color: #fff; border-radius: 99px; padding: 6px 14px; cursor: pointer; }
#dex .tabs button { white-space: nowrap; }
#dex .tabs button.on { background: #FF8A1F; border-color: #FF8A1F; }
#dex .x { padding: 6px 12px; }
#dex .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); grid-auto-rows: max-content; align-content: start; gap: 10px; padding: 4px 16px 16px; overflow-y: auto; }
#dex .card { position: relative; border-radius: 16px; padding: 6px 6px 8px; text-align: center; background: linear-gradient(180deg, rgba(191,230,251,.25), rgba(143,208,242,.12)); border: 2px solid rgba(255,255,255,.12); transition: transform .16s var(--ease-out), border-color .16s var(--ease-out); }
@media (hover: hover) and (pointer: fine) {
  #dex .card:hover { transform: translate3d(0, -3px, 0); border-color: rgba(255,255,255,.32); }
  #dex .card:hover .rev { opacity: 1; transform: none; }
}
#dex .card .rev { position: absolute; left: 6px; right: 6px; top: calc(100% - 62px); padding: 2px 6px; border-radius: 8px; font-family: 'Pretendard Variable', sans-serif; font-size: 10px; font-weight: 700; color: #fff; background: rgba(11,22,51,.84); opacity: 0; transform: translate3d(0, 4px, 0); transition: opacity .15s var(--ease-out), transform .15s var(--ease-out); pointer-events: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dex .card.skel-card { pointer-events: none; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 8px; }
#dex .card.skel-card .sk-img { width: 100%; aspect-ratio: 1; border-radius: 12px; }
#dex .card.skel-card .sk-ln { width: 72%; height: 11px; border-radius: 6px; }
#dex .card.rare { background: linear-gradient(180deg, rgba(110,160,255,.35), rgba(90,140,240,.15)); }
#dex .card.legend { background: linear-gradient(180deg, rgba(255,214,90,.45), rgba(255,170,60,.18)); border-color: rgba(255,210,90,.5); }
#dex .card.bf { background: linear-gradient(180deg, rgba(70,200,230,.35), rgba(40,110,200,.18)); border-color: rgba(120,220,255,.4); }
#dex .sep { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; font-size: 14px; color: rgba(255,255,255,.7); margin-top: 6px; }
#dex .sep::after { content: ''; flex: 1; height: 2px; border-radius: 2px; background: rgba(255,255,255,.2); }
#dex .sep.first { margin-top: 0; }
#dex .sep.xmas { color: #ff9b8f; }
#dex .sep.xmas::after { background: linear-gradient(90deg, #e0554a, #3fae6e); }
#dex .sep.bf { color: #8fe3ff; }
#dex .sep.bf::after { background: linear-gradient(90deg, #5ad1ff, rgba(90,209,255,.15)); }
#dex .card.junk { background: linear-gradient(180deg, rgba(160,220,195,.3), rgba(120,200,170,.12)); }
#dex .card.no { opacity: .85; }
#dex .card img { width: 100%; aspect-ratio: 1; display: block; }
#dex .n { font-size: 15px; margin-top: 2px; }
#dex .s { font-family: 'Pretendard Variable', sans-serif; font-size: 11px; font-variant-numeric: tabular-nums; color: rgba(255,255,255,.75); margin-top: 2px; min-height: 14px; }
#dex .cond { position: absolute; right: 8px; top: 6px; font-size: 18px; }
#dex .gr { position: absolute; left: 8px; top: 8px; font-family: 'Pretendard Variable', sans-serif; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px; color: #0b1633; }
#dex .big { color: #ffd23a; }
/* 휴대폰 (좁은 화면): 탭은 둘째 줄로 — 글자가 쪼개지지 않게 */
@media (max-width: 520px) { #dex .top { flex-wrap: wrap; } #dex .tabs { order: 3; width: 100%; } #dex .tabs button { flex: 1; } }
`;
let el = null, tab = 'fish';
function build() {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'dex';
  el.innerHTML = `<div class="box"><div class="top"><h3>📖 도감<small></small></h3><div class="tabs"><button data-t="fish">🐟 물고기</button> <button data-t="junk">🥾 잡동사니</button></div><button class="x">✕</button></div><div class="grid"></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  for (const ev of ['pointerdown', 'pointerup', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeDex();
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; render(); }
  });
}
const PEEK = new URLSearchParams(location.search).get('dex') === '1'; // 시험용: ?dex=1이면 못 잡은 종도 모양·이름 미리 보기
let lastDexKey = '';
function card(s, anim, idx) {
  const e = dex[s.id], old = !e?.n && seen.has(s.id), got = !!e?.n || old, show = got || PEEK, junk = s.kind === 'junk'; // old = 예전에 잡아 봤음(72, 수·cm 없음)
  const d = document.createElement('div'); d.className = `card ${junk ? 'junk' : s.grade}${show ? '' : ' no'}${anim ? ' stagger-in' : ''}`;
  if (anim) d.style.setProperty('--i', Math.min(idx, 11));
  d.appendChild(modelImage(s.id, !show).cloneNode());
  const gr = junk ? '' : `<span class="gr" style="--g:${GRADE[s.grade].color};background:var(--g)">${GRADE[s.grade].label}</span>`;
  const cond = s.cond && s.id !== 'xm_dev' ? `<span class="cond" title="${COND[s.cond].label}">${COND[s.cond].icon}</span>` : '';
  const tier = !junk && got && !old ? sizeTier(scoreOfCm(s.id, e.best)) : null; // 등급은 그 물고기 보통 크기 대비 (fishing.md 13장)
  const sub = !got ? (s.cond && s.id !== 'xm_dev' ? COND[s.cond].label : '아직 못 잡았어요') : old ? '예전에 잡았어요' : junk ? `${e.n}개` : `${e.n}마리 · 최고 <span class="${tier ? 'big' : ''}">${e.best}cm${tier ? ' ' + tier.icon : ''}</span>`;
  const rec = records[s.id] ? `<div class="s">👑 ${records[s.id].nick.replace(/[<>&]/g, '')} ${+records[s.id].cm}cm</div>` : ''; // 어종별 기록 1명 (서버)
  const revTxt = !got ? (s.cond && s.id !== 'xm_dev' ? COND[s.cond].label : '미발견') : old ? '예전에 잡았어요' : junk ? `수집 ${e.n}개` : `${GRADE[s.grade].label} · ${s.cond && s.id !== 'xm_dev' ? COND[s.cond].label : '상시'}`;
  d.insertAdjacentHTML('beforeend', `${gr}${cond}<div class="rev">${revTxt}</div><div class="n">${show ? s.name : '???'}</div><div class="s">${sub}</div>${rec}`);
  return d;
}
// 🐋 대어잡이 칸: 잡은 수 · 최고 cm(등급 아이콘) · 못 잡았으면 그림자 + '대어잡이에서'
function bigCard(b, anim, idx) {
  const e = bigDex[b.act], got = !!e?.n, show = got || PEEK;
  const d = document.createElement('div'); d.className = `card bf${show ? '' : ' no'}${anim ? ' stagger-in' : ''}`;
  if (anim) d.style.setProperty('--i', Math.min(idx, 11));
  d.appendChild(modelImage(b.id, !show).cloneNode());
  const tier = got ? bfTierOfCm(b.act - 1, e.best) : null;
  const sub = !got ? `대어잡이 ${b.act}막에서` : `${e.n}마리 · 최고 <span class="${tier ? 'big' : ''}">${e.best}cm${tier ? ' ' + tier.icon : ''}</span>`;
  d.insertAdjacentHTML('beforeend', `<span class="gr" style="--g:#5ad1ff;background:var(--g)">${b.grade}</span><span class="cond" title="대어잡이">🐋</span><div class="rev">${got ? `${b.grade} · 대어잡이 ${b.act}막` : `협동 ${b.act}막`}</div><div class="n">${show ? b.name : '???'}</div><div class="s">${sub}</div>`);
  return d;
}
function sneakCard(s, anim, idx) {
  const n = prog().fish[s.id] || 0, show = n > 0 || PEEK, d = document.createElement('div'); d.className = `card ${s.grade}${show ? '' : ' no'}${anim ? ' stagger-in' : ''}`;
  if (anim) d.style.setProperty('--i', Math.min(idx, 11));
  d.appendChild(modelImage(s.id, !show).cloneNode());
  d.insertAdjacentHTML('beforeend', `<span class="gr" style="--g:${GRADE[s.grade].color};background:var(--g)">${GRADE[s.grade].label}</span><div class="n">${show ? s.name : '???'}</div><div class="s">${n ? `${n}마리 배달` : '광장 호수에서 몰래'}</div>`);
  return d;
}
// 👨‍💻 개발자 물고기는 연말이 끝나도 낚임(SQL 117) → 기본 줄에, 🎄 표시 없이
const xmasOnly = (s) => s.cond === 'xmas' && s.id !== 'xm_dev';
const sep = (g, text, cls = '') => g.insertAdjacentHTML('beforeend', `<div class="sep ${cls}">${text}</div>`);
// 📚 도감 책장(🏠 내 집 6-2): 물고기 탭 '잡은 것 / 전체' — 도감 창 위 숫자와 같게. srv = 서버 도감을 받았나
export function dexProgress() {
  const list = SPECIES.filter((s) => !xmasOnly(s) || SEASON_XMAS || dex[s.id]?.n || seen.has(s.id));
  return { got: list.filter((s) => dex[s.id]?.n || seen.has(s.id)).length + BIG.filter((b) => bigDex[b.act]?.n).length + (SNEAKS.length && fishKinds()), total: list.length + BIG.length + SNEAKS.length, ok: srv === 'ok' || !online };
}
function render() {
  const raw = tab === 'fish' ? SPECIES : JUNK;
  const list = raw.filter((s) => !xmasOnly(s) || SEASON_XMAS || dex[s.id]?.n || seen.has(s.id));
  const xmas = list.filter(xmasOnly), base = list.filter((s) => !xmasOnly(s));
  const big = tab === 'fish' ? BIG : [], sneak = tab === 'fish' ? SNEAKS : [];
  const note = !online ? '' : srv === 'loading' ? ' · 불러오는 중…' : srv === 'fail' ? ' · ⚠️ 못 불러옴(다시 열면 재시도)' : '';
  const got = list.filter((s) => dex[s.id]?.n || seen.has(s.id)).length + big.filter((b) => bigDex[b.act]?.n).length + (sneak.length && fishKinds());
  el.querySelector('small').textContent = `${got} / ${list.length + big.length + sneak.length}${note}`;
  el.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const g = el.querySelector('.grid'); g.innerHTML = '';
  if (online && srv === 'loading') {
    lastDexKey = '';
    g.innerHTML = Array.from({ length: 8 }, () => '<div class="card skel-card" aria-hidden="true"><span class="skel sk-img"></span><span class="skel sk-ln"></span></div>').join('');
    return;
  }
  const dexKey = `${tab}:${srv}`;
  const anim = dexKey !== lastDexKey;
  lastDexKey = dexKey;
  let idx = 0;
  // 줄 나누기 (옷장처럼): 🎄 크리스마스 한정 맨 위 → 기본 → 🐋 대어잡이
  if (xmas.length) {
    sep(g, `🎄 크리스마스 한정${xmasLeftText() ? ` · 12/31까지만 잡혀요 (${xmasLeftText()})` : ''}`, 'xmas first');
    for (const s of xmas) g.appendChild(card(s, anim, idx++));
  }
  if (xmas.length || big.length) sep(g, tab === 'fish' ? '🐟 기본 물고기' : '🥾 기본 잡동사니', xmas.length ? '' : 'first');
  for (const s of base) g.appendChild(card(s, anim, idx++));
  if (big.length) {
    sep(g, '🐋 대어잡이', 'bf');
    for (const b of big) g.appendChild(bigCard(b, anim, idx++));
  }
  if (sneak.length) {
    sep(g, '쉿, 낚시 금지', 'st');
    for (const s of sneak) g.appendChild(sneakCard(s, anim, idx++));
  }
}
export function openDex() { if (!el) build(); lastDexKey = ''; render(); el.classList.add('open'); if (srv === 'fail') refreshDex(); if (SNEAKS.length) stealthSync().then(() => { if (dexOpen()) render(); }); }
export function closeDex() { el?.classList.remove('open'); }
export const dexOpen = () => !!el?.classList.contains('open');

// 뽑기 화면: 일본 가챠샵 (docs/dev/gacha-shop.md, 12/25 사용자 확정). 장면은 gachaShopScene.js, 여기는 진행·단추·소리.
// 결과는 서버가 먼저 정하고(src/account.js의 gacha), 이 화면은 그 결과를 보여 주는 연출만 한다. 건너뛰기 없음.
// 1회: 동전 → 손잡이를 끌어 한 바퀴 → 흰 캡슐이 툭 → 집으면 저절로 색이 오름(흰 → 보라 → 금 → 진홍, 등급만큼만) → 톡톡톡 → 아이템
// 10회: 흰 캡슐 10개가 쟁반으로 → 차례로 색이 오름 → 하나씩 눌러 열기. '모두 열기'는 금·진홍만 남긴다(사용자 확정)
// 전설·신화: 금색으로 오르는 순간 기계 등이 모두 꺼짐 → 열리면 등이 가운데부터 차례로 켜짐. 신화는 열리는 순간 그 스매시의 3D 컷신.
// **색이 오르기 전에는 등급이 새면 안 됨**: 손잡이·떨어지는 속도·불빛·소리는 등급과 상관없이 똑같이.
//
// 쓰는 법: openGacha(cfg) → playGacha(results, pity) (results: [{ it, grade, dup, pieces }]) → (나가기·한 번 더는 cfg.onExit·onAgain)
//   cfg: { pool, coins(), free(), price {1,10}, pity, onAgain(n), onExit(), onMyth(it, hide), onDone(results), start: 처음에 단추부터, auto·speed: 점검용 }
// 3D를 못 만들거나 도중에 꺼지면(gachaBroken) 결과 목록만 보여 주고, 다음 뽑기는 예전 2D 화면(gachaShow.js)이 대신함 (ui/dress.js loadGacha)
import * as THREE from 'three';
import './gachaShop.css';
import * as A from './audio.js';
import { CAPC, GC, lerp, load, makeShop, smallSrc } from './gachaShopScene.js';
import { CATS, GRADES, isHigh, POOLS } from './items.js';
import { lite } from './plazaLook.js';
import { noteGL } from './ui/crash.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const E = { out: (k) => 1 - (1 - k) ** 3, io: (k) => k * k * (3 - 2 * k), in: (k) => k * k, back: (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, lin: (k) => k };
const TURN = Math.PI * 2; // 손잡이를 돌려야 하는 만큼

let cfg = {}, PRICE = { 1: 100, 10: 900 };
let active = false, broken = false, pity = null, nextPity = null, nowT = 0;
let mode = 'idle'; // idle(서버 기다림) | busy | turn(손잡이) | pick(캡슐 집기) | open(두드리기) | tap(쟁반) | wait | mythCut | done
let results = [], count = 1, X = null, S = null; // X = 장면 · S = 진행 (처음 열 때 한 번 만듦)
const el = {};

/* ───────── 화면 (글자·단추) ───────── */
function buildDom() {
  const root = document.createElement('div');
  root.id = 'gacha-show'; root.className = 'gshop hidden';
  root.innerHTML = `<canvas class="gp-cv"></canvas><div class="gp-shade"></div><div class="gp-flash"></div>
    <div class="gp-ui">
      <div class="gp-place"><b>뽑기방</b><span></span></div>
      <div class="gp-coins"></div>
      <div class="gp-res"></div>
      <div class="gp-sum gs-hide"></div>
      <div class="gp-dock"><div class="gp-hint"></div><div class="gp-row"><div class="gs-btns"></div><button id="gacha-exit" class="gs-hide">나가기</button></div></div>
    </div>`;
  document.body.appendChild(root);
  const q = (s) => root.querySelector(s);
  Object.assign(el, { root, cv: q('.gp-cv'), flash: q('.gp-flash'), sub: q('.gp-place span'), coins: q('.gp-coins'), res: q('.gp-res'), sum: q('.gp-sum'), hint: q('.gp-hint'), btns: q('.gs-btns'), exit: q('#gacha-exit') });
  el.exit.addEventListener('click', () => { A.initAudio(); A.playUI('click'); cfg.onExit?.(); });
  el.btns.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    A.initAudio();
    if (b.dataset.go) { A.playUI('click'); waitGacha(); cfg.onAgain?.(+b.dataset.go); } else if (b.dataset.act === 'all') S?.openAll();
  });
}
const hint = (t) => { el.hint.textContent = t; };
const isFree = (n) => (cfg.free?.() ?? 0) >= n; // 무료 뽑기가 남아 있으면 그 횟수만큼은 코인 대신 '무료'
const canBuy = (n) => isFree(n) || (cfg.coins?.() ?? Infinity) >= PRICE[n];
function setButtons(kind) { // start 처음 | again 끝난 뒤 | ten 쟁반 | '' 없음
  const b = (n, label, main) => `<button data-go="${n}"${main ? ' class="main"' : ''}${canBuy(n) ? '' : ' disabled'}>${label}<small>${isFree(n) ? '무료' : `<i class="gp-coin"></i>${PRICE[n]}`}</small></button>`;
  const other = count === 1 ? 10 : 1;
  el.btns.innerHTML = kind === 'start' ? b(1, '한 번 뽑기', true) + b(10, '열 번 뽑기') : kind === 'again' ? b(count, count === 1 ? '한 번 더' : '열 번 더', true) + b(other, other === 1 ? '한 번 뽑기' : '열 번 뽑기') : kind === 'ten' ? '<button data-act="all">모두 열기</button>' : '';
  el.exit.classList.toggle('gs-hide', !(kind === 'start' || kind === 'again')); // 여는 중에는 숨김 (결과는 이미 저장돼 있지만 실수로 끊지 않게)
  renderTop();
}
function renderTop() {
  const c = cfg.coins?.(), f = cfg.free?.() ?? 0;
  el.coins.innerHTML = c == null || c === Infinity ? '' : `<i class="gp-coin"></i>${c.toLocaleString()}${f > 0 ? `<span>무료 ${f}회</span>` : ''}`;
  el.sub.textContent = [POOLS[cfg.pool]?.name || '', pity ? `전설 보장까지 ${Math.max(0, pity.max - pity.used)}번` : ''].filter(Boolean).join(' · ');
}
const gotText = (r) => (r.dup ? `이미 있어서 조각 +${r.pieces}` : '새로 얻어서 옷장에 넣었어요');
function showRes(r) {
  el.res.className = 'gp-res'; if (!r) return;
  el.res.innerHTML = `<small class="g-${r.grade}">${GRADES[r.grade]?.name || ''}${CATS[r.it.cat] ? ` · ${CATS[r.it.cat].name}` : ''}</small><b>${esc(r.it.name)}</b><span>${gotText(r)}</span>`;
  void el.res.offsetWidth; el.res.className = 'gp-res on';
}
function showSum() { // 결과 목록 (10회, 또는 3D가 꺼졌을 때)
  el.sum.innerHTML = `<h3>${results.length > 1 ? '열 번 뽑은 결과' : '뽑은 결과'}</h3><ul${results.length > 1 ? '' : ' class="one"'}>${results.map((r) => {
    const src = smallSrc(r.it);
    return `<li class="g-${r.grade}">${src ? `<img src="${src}" alt=""${r.it.cat === 'bg' ? ' class="bg"' : ''}>` : '<i class="no"></i>'}<b>${esc(r.it.name)}</b><span>${r.dup ? `조각 +${r.pieces}` : '새로 얻음'}</span></li>`;
  }).join('')}</ul>`;
  el.sum.classList.remove('gs-hide');
}
// 1600×900에서 잰 크기를 화면에 맞춰 줄이고 키움 (quietHud.js와 같은 방식). 세로 휴대폰은 따로
function fit() { el.root?.style.setProperty('--s', innerWidth < 760 && innerHeight > innerWidth ? 0.78 : Math.max(0.6, Math.min(1.25, innerWidth / 1600, innerHeight / 900)).toFixed(3)); }
function finish(list = count > 1) {
  mode = 'done'; if (nextPity) pity = nextPity;
  if (list) { showRes(null); showSum(); }
  hint(''); setButtons('again'); cfg.onDone?.(results);
}
function showFlash(col) { el.flash.style.background = col; el.flash.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.15 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); }

/* 🔴 신화 컷신 동안: 이 화면을 숨기고 뒤 3D(꾸미기 랠리)를 돌림 — 다시 뽑기·끝내기로 끊겨도 꼭 되돌림 */
let cutHidden = false;
function unhideCut() {
  cutHidden = false; el.root.style.visibility = ''; document.body.classList.remove('myth-cut');
  if (mode === 'mythCut') { el.root.style.pointerEvents = ''; if (active) document.body.classList.add('gacha-on'); }
}

/* ───────── 진행 ───────── */
function create() {
  X = makeShop(el.cv, lite.step >= 3);
  const { cam, scene, spots, dist, lamps, lampM, setShop, dial, flap, coin, arrow, veil, tray, TR, slot, conf, cf, confetti, stir, makeCap, tint, kill, itemPic, itemPaddle, glowT, key, C } = X;
  let gen = 0, next = null, turned = 0, props = [], caps10 = [], shake = 0, lampOn = null, dialA = 0, lastTick = 0, keyTo = 1.1;
  const tws = new Set();
  const tw = (dur, fn, ease = E.io) => new Promise((res) => tws.add({ t: 0, dur, fn, ease, res, gen }));
  const wait = (s) => tw(s, () => {});
  const setVeil = (v, dur = 0.6) => { const a = veil.material.opacity; veil.visible = true; return tw(dur, (k) => { veil.material.opacity = lerp(a, v, k); veil.visible = veil.material.opacity > 0.01; }); };
  const waitTap = (m) => { mode = m; return new Promise((r) => { next = r; if (cfg.auto) setTimeout(() => { if (next === r) act(); }, 450); }); };
  function act() { const n = next; if (n) { next = null; n(); } }

  // 카메라
  const camP = new THREE.Vector3(0, 0.22, 6.5), camL = new THREE.Vector3(0, 0.12, 0);
  const VIEW = { near: [[0, 0.06, 2.75], [0, 0, 0]], dial: [[0, -0.02, 2.05], [0, -0.13, 0]], out: [[0, -0.12, 1.55], [0, -0.38, 0]], open: [[0, 0.06, 2.75], [0, 0.02, 0]], tray: [[0, 0.86, 3.35], [0, -0.72, 1.12]] };
  function go(name, dur = 0.9) {
    const a = camP.clone(), b = camL.clone(), P = new THREE.Vector3(...VIEW[name][0]), L = new THREE.Vector3(...VIEW[name][1]);
    P.sub(L).multiplyScalar(Math.max(1, 1.25 / cam.aspect)).add(L); // 세로 화면이면 뒤로
    return tw(dur, (k) => { camP.lerpVectors(a, P, k); camL.lerpVectors(b, L, k); });
  }

  // 불빛
  function setLamp(k) { setShop(k); lampM.color.setScalar(lerp(0.03, 1, k)); } // 기계 등 전부
  async function lightsOut() { A.playGacha('dark'); for (const [k, d] of [[0.55, 0.05], [0.8, 0.06], [0.2, 0.08], [0.35, 0.05], [0, 0.25]]) { const a = X.shopK; await tw(d, (q) => setLamp(lerp(a, k, q))); } }
  const lightsOn = (dur) => { const a = X.shopK; return tw(dur, (k) => setLamp(lerp(a, 1, k))); };
  function lampWave(hex) { lampOn = { t: 0, col: C(hex) }; lampM.color.setScalar(1); } // 가운데부터 차례로 등급 색
  function lampReset() { lampOn = null; spots.forEach((_, i) => lamps.setColorAt(i, C(0xfff6df))); lamps.instanceColor.needsUpdate = true; }

  function reset() {
    unhideCut();
    gen++; tws.clear(); next = null; drag = null; mode = 'idle';
    props.forEach(kill); props = []; caps10 = []; keyTo = 1.1;
    tray.visible = conf.visible = coin.visible = arrow.visible = veil.visible = false; veil.material.opacity = 0;
    lampReset(); setLamp(1); showRes(null); el.sum.classList.add('gs-hide'); hint(''); setButtons('');
  }

  /* 한 판 */
  async function play(list) {
    reset(); mode = 'busy'; const my = gen, dead = () => gen !== my;
    for (const r of list) if (isHigh(r.grade)) prePic(r);
    await go('near', camP.z > 3.4 ? 0.9 : 0.4); if (dead()) return;
    coin.visible = true; A.playGacha('coin');
    await tw(0.34, (k) => { coin.position.set(lerp(-0.62, -0.31, k), lerp(-0.42, -0.12, k) + Math.sin(k * 3.14) * 0.08, lerp(0.7, 0.12, k)); coin.rotation.y = k * Math.PI * 1.5; }, E.out); if (dead()) return;
    await tw(0.16, (k) => { coin.position.z = lerp(0.12, -0.02, k); }, E.in); if (dead()) return; coin.visible = false;
    turned = 0; arrow.visible = true; go('dial', 0.6);
    hint(list.length === 1 ? '손잡이를 잡고 오른쪽으로 돌려요' : '손잡이를 돌리면 열 개가 쏟아져요');
    await waitTap('turn'); if (dead()) return; mode = 'busy'; arrow.visible = false; hint('');
    if (list.length === 1) await one(list[0], dead); else await ten(list, dead);
  }
  function turnBy(d) { // 한쪽으로만 도는 톱니
    if (mode !== 'turn' || d <= 0) return;
    const was = turned; turned = Math.min(TURN, turned + d); dialA -= turned - was;
    const n = Math.floor(turned / (Math.PI / 6)); if (n !== lastTick) { lastTick = n; A.playGacha('tick'); if (n % 2) { A.playGacha('rattle'); stir(0.8); } }
    if (turned >= TURN) { lastTick = 0; act(); }
  }
  const halfTurn = () => { let was = 0; return tw(0.42, (k) => { turnBy((k - was) * Math.PI * 1.02); was = k; }); }; // 누르기만 해도 반 바퀴

  // 구멍 안에서 툭 떨어져 앞으로 굴러 나옴
  function newCap() { const c = makeCap(); c.visible = false; scene.add(c); props.push(c); return c; } // 떨어지기 전엔 숨김 (안 그러면 원래 크기로 화면 가득 잠깐 보임)
  async function drop(c, r, sp = 1) {
    c.scale.setScalar(r); c.position.set(0, -0.3, -0.2); c.visible = true; const y0 = -0.528 + r; let hit = false;
    await tw(0.3 * sp, (k) => c.position.set(0, lerp(-0.3, y0, k * k), -0.2), E.lin); A.playGacha('knock');
    await tw(0.42 * sp, (k) => { c.position.set(0, y0 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.035 * (1 - k), lerp(-0.2, -0.03, k)); c.rotation.x = k * 2.6; flap.rotation.x = -Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.45; if (k > 0.5 && !hit) { hit = true; A.playGacha('knock2'); } }, E.out);
  }
  async function one(r, dead) {
    const c = newCap(); go('out', 0.5); await wait(0.12); await drop(c, 0.066); if (dead()) return;
    hint('캡슐을 집어요'); await waitTap('pick'); if (dead()) return; mode = 'busy'; hint(''); A.playUI('click');
    go('open', 0.75); setVeil(0.4);
    const a = c.position.clone(), sx = c.rotation.x; // 손에 든 것처럼 눈앞으로
    await tw(0.75, (k) => { flap.rotation.x = -Math.sin(Math.min(1, k * 2.4) * Math.PI) * 0.9; c.position.set(0, lerp(a.y, 0.03, k) + Math.sin(k * 3.14) * 0.04, lerp(a.z, 1.5, Math.min(1, k * 1.05))); c.scale.setScalar(lerp(0.066, 0.17, k)); c.rotation.set(lerp(sx, 0.28, k), k * 0.6, lerp(0, -0.14, k)); }); if (dead()) return;
    await reveal(c, r.grade, dead); if (dead()) return;
    await openCap(c, r, dead); if (dead()) return;
    showRes(r); mode = 'busy'; await wait(isHigh(r.grade) ? 1.6 : 0.5); if (!dead()) finish();
  }

  /* 캡슐 색 오르기 (12/25 사용자 확정 '가만히 두면 색이 변하게') */
  const colA = new THREE.Color();
  function tremble(c, dur, amp) { const z = c.rotation.z; A.playGacha('rattle'); return tw(dur, (k) => { c.rotation.z = z + Math.sin(k * dur * 62) * amp * Math.sin(k * Math.PI); }, E.lin); }
  function rise(c, grade, soft = false) { // 한 단계: 틈에서 빛이 터지며 색이 바뀜 (금·진홍 소리는 떨릴 때 미리 시작해서 이 순간에 터짐)
    const { m, um } = c.P, [lo, up] = CAPC[grade].map(C), m0 = m.color.clone(), u0 = um.color.clone(), s0 = c.scale.x, hot = isHigh(grade), mt = m.metalness, big = grade === 'myth' ? 0.19 : hot ? 0.13 : 0.08;
    if (hot) shake = (grade === 'myth' ? 0.055 : 0.03) * (soft ? 0.6 : 1); else A.playGacha(soft ? 'ting' : 'upRare');
    return tw(hot ? 0.5 : 0.38, (k) => {
      const q = E.out(Math.min(1, k * 1.8)); m.color.copy(colA.lerpColors(m0, lo, q)); m.emissive.copy(m.color); m.metalness = lerp(mt, hot ? 0.3 : 0, q); um.color.lerpColors(u0, up, q);
      tint(c, GC[grade], k < 0.25 ? k * 4 : lerp(1, 0.22, (k - 0.25) / 0.75)); c.P.glow.material.opacity *= 2.2; c.scale.setScalar(s0 * (1 + Math.sin(k * Math.PI) * big));
    }, E.lin);
  }
  const toGold = (L) => { A.playGacha('upLegend'); return Promise.all([...L.map((c) => tremble(c, 0.6, 0.1)), lightsOut()]); }; // 떨리며 기계 등이 꺼짐
  const toMyth = (L) => { A.playGacha('upMyth'); return Promise.all(L.map((c) => tremble(c, 0.55, 0.15))); };
  async function reveal(c, g, dead) { // 1회: 눈앞에 든 채로. 처음 떨림은 모든 등급이 똑같음
    await wait(0.15); await tremble(c, 0.5, 0.06); if (dead() || g === 'common') return;
    await rise(c, 'rare'); if (dead() || g === 'rare') return;
    await wait(0.25); await toGold([c]); if (dead()) return; await rise(c, 'legend'); if (dead() || g === 'legend') return;
    await wait(0.45); await toMyth([c]); if (!dead()) await rise(c, 'myth');
  }
  async function revealTen(dead) { // 10회: 다 같이 떨림 → 고급부터 하나씩 보라 → 전설·신화는 마지막에 크게
    const of = (f) => caps10.filter((q) => f(q.r.grade)).map((q) => q.c), hot = of(isHigh), myth = of((g) => g === 'myth'), up = (L, g) => Promise.all(L.map((c) => rise(c, g, true)));
    await wait(0.2); await Promise.all(caps10.map((q) => tremble(q.c, 0.45, 0.06))); if (dead()) return;
    await Promise.all(of((g) => g === 'rare').map(async (c, i) => { await wait(i * 0.18); if (!dead()) await rise(c, 'rare', true); })); if (dead() || !hot.length) return;
    await wait(0.35); await up(hot, 'rare'); await wait(0.2); await toGold(hot); if (dead()) return; await up(hot, 'legend');
    if (myth.length && !dead()) { await wait(0.45); await toMyth(myth); if (!dead()) await up(myth, 'myth'); }
    await wait(0.3); if (!dead()) await lightsOn(0.5);
  }

  /* 열기 */
  const SZ = 0.36, UP = 0.14; // 눈앞에 나온 아이템 크기 · 캡슐보다 위로 (아래 이름과 겹치지 않게)
  const PIC = new Map(); // 전설 탁구채 3D는 미리 만들고 그림 준비(셰이더)를 뒤에서 끝내 둠
  function prePic(r) {
    if (!isHigh(r.grade) || r.it.cat !== 'paddle' || PIC.has(r.it.id)) return;
    try { const p = itemPaddle(r.it); PIC.set(r.it.id, p); scene.add(p); X.renderer.compileAsync?.(scene, cam).catch(() => {}); scene.remove(p); } catch { /* 그림으로 대신 */ }
  }
  function newPic(r, at, s) { const m = PIC.get(r.it.id) || itemPic(r.it); PIC.delete(r.it.id); m.position.copy(at); m.scale.setScalar(s * 0.25); m.userData.bob = null; scene.add(m); props.push(m); return m; }
  async function openCap(c, r, dead) { // 톡톡톡 → 뚜껑이 열리며 아이템
    const g = r.grade, P = c.P, base = c.rotation.z, pos = c.position.clone(), s0 = c.scale.x, hi = isHigh(g);
    for (let i = 0; i < 3; i++) {
      hint(['캡슐을 톡톡톡 두드려 열어요', '한 번 더', hi ? '열려요' : '마지막'][i]);
      await waitTap('open'); if (dead()) return; mode = 'busy';
      A.playGacha(i ? 'twist' : 'capCrack'); if (i === 2 && hi) A.playGacha('riser');
      const k0 = P.seam.material.opacity, amp = 0.05 + i * 0.04;
      await tw(i < 2 ? 0.3 : hi ? 0.75 : 0.22, (k) => {
        tint(c, GC[g], lerp(k0, [0.35, 0.75, 1][i], k)); P.up.rotation.y = -(i + k) * 0.75; P.up.position.y = 0.05 * (i + k);
        const w = Math.sin(k * 26) * (i === 2 ? 1 : 1 - k) * amp; c.rotation.z = base + w; c.scale.setScalar(s0 * (1 - Math.sin(k * 3.14) * 0.05)); if (i === 2) c.position.x = pos.x + w * 0.06;
      }, E.lin); if (dead()) return;
    }
    hint('');
    if (g === 'myth' && (r.it.cat === 'smash' || r.it.cat === 'emote' || r.it.cat === 'paddle' || r.it.cat === 'body') && cfg.onMyth) { await cutScene(r, dead); if (dead()) return; }
    A.playGacha('capPop'); A.playGacha(hi ? 'shine' : 'pop');
    const m = newPic(r, pos, SZ); P.roll.visible = false;
    let halo = null;
    if (hi) {
      shake = 0.03; lampWave(GC[g]); tw(1.2, (k) => setShop(lerp(0, 0.6, k))); setVeil(0.5, 1); A.playGacha('choir');
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: GC[g], transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); halo.position.set(0, pos.y + UP, pos.z - 0.1); halo.renderOrder = 1; scene.add(halo); props.push(halo); m.userData.halo = halo;
      wait(0.38).then(() => { if (dead()) return; confetti(g === 'myth' ? [0xe2425a, 0xffb3a8, 0xfff0d8, 0xb8243c] : [0xffc24a, 0xfff0d0, 0xe8866a, 0x8fb8d8]); A.playCrowd('roar', 0.5, null, 8); });
      if (m.userData.keep) { keyTo = 4.5; m.userData.t0 = nowT; wait(1.5).then(() => { if (dead()) return; m.userData.swing = nowT; A.playHit('perfect', null, null, r.it.sound); }); } // 전설 탁구채: 돌며 나와 한 번 휘두름
    }
    await tw(0.62, (k) => {
      const o = E.out(k), b = E.back(k);
      if (halo) { halo.material.opacity = 0.5 * o; halo.scale.setScalar(0.5 + 0.75 * o); }
      P.up.position.set(o * 1.9, 0.15 + o * 2.0 - k * k * 0.9, -o * 0.6); P.up.rotation.set(k * 2.2, -2.2, -k * 2.6); P.um.opacity = 0.5 * (1 - k * k);
      P.lo.position.set(0, -k * k * 3.4, 0); P.lo.rotation.z = -o * 0.3; tint(c, GC[g], 1 - k);
      m.position.set(0, pos.y + b * UP, pos.z + 0.02); m.scale.setScalar(SZ * (0.25 + 0.75 * b));
    }, E.lin); if (dead()) return;
    P.up.visible = P.lo.visible = false; m.userData.bob = pos.y + UP;
    return m;
  }
  // 🔴 신화: 열리는 순간 진홍 섬광 → 이 화면을 걷고 그 스매시의 3D 컷신(dress.js mythCut) → 다시 덮고 이어서 등장
  async function cutScene(r, dead) {
    mode = 'mythCut'; showFlash('#c2142f'); A.playGacha('shine');
    el.root.style.pointerEvents = 'none';
    document.body.classList.remove('gacha-on'); // 뒤 3D가 그림 준비를 시작 (컷신 직전 멈칫 줄이기)
    try { await cfg.onMyth(r.it, () => { if (dead() || !active) return; cutHidden = true; el.root.style.visibility = 'hidden'; document.body.classList.add('myth-cut'); }); } catch { /* 컷신을 못 해도 뽑기는 이어감 */ }
    if (dead() || !active) return;
    unhideCut(); mode = 'busy';
  }

  /* 10회 */
  async function ten(list, dead) {
    tray.visible = true; go('out', 0.4); await wait(0.25); if (dead()) return;
    const jobs = list.map(async (r, i) => {
      const c = newCap(); caps10.push({ c, r, open: false });
      await wait(i * 0.17); if (dead()) return; stir(0.5); A.playGacha('tick'); await drop(c, 0.066, 0.55); if (dead()) return;
      const a = c.position.clone(), b = slot(i); let h = false;
      await tw(0.6, (k) => { const f = Math.min(1, k / 0.72), y = f < 1 ? lerp(a.y, b.y, f * f) + Math.sin(f * 3.14) * 0.2 : b.y + Math.sin((k - 0.72) / 0.28 * 3.14) * 0.05; if (f === 1 && !h) { h = true; A.playGacha('knock2'); } c.position.set(lerp(a.x, b.x, E.out(k)), y, lerp(a.z, b.z, E.out(k))); c.scale.setScalar(lerp(0.066, TR, k)); c.rotation.set(2.6 + k * 4, i, lerp(0, 0.3, k)); }, E.lin);
      const x0 = c.rotation.x; await tw(0.2, (k) => c.rotation.set(lerp(x0, 6.633, k), lerp(i, 0.3, k), lerp(0.3, (i % 3 - 1) * 0.18, k)));
    });
    wait(0.75).then(() => { if (!dead()) go('tray', 1.1); });
    await Promise.all(jobs); if (dead()) return;
    await revealTen(dead); if (!dead()) tenReady();
  }
  const low = () => caps10.filter((q) => !q.open && !isHigh(q.r.grade));
  function tenReady() {
    const left = caps10.filter((q) => !q.open);
    if (!left.length) { mode = 'busy'; hint(''); setButtons(''); const my = gen; wait(1.1).then(() => { if (gen === my) finish(); }); return; }
    mode = 'tap'; hint(low().length ? '캡슐을 눌러 열어요' : '빛나는 캡슐이 남았어요. 눌러서 열어요'); setButtons(low().length ? 'ten' : '');
    if (cfg.auto) wait(0.9).then(() => (low().length ? openAll() : openTray(left[0])));
  }
  async function popSmall(q) { // 일반·고급: 그 자리에서 바로
    q.open = true; const { c, r } = q, P = c.P, p = c.position.clone(), my = gen; A.playGacha('capCrack'); tint(c, GC[r.grade], 1);
    await tw(0.14, (k) => { P.up.rotation.y = -k * 1.2; }); if (gen !== my) return; A.playGacha('capPop'); if (r.grade === 'rare') A.playGacha('ting');
    const m = q.m = newPic(r, p, 0.33); P.roll.visible = false;
    await tw(0.45, (k) => { const o = E.out(k); P.up.position.set(o * 1.2, o * 1.6, -o); P.up.rotation.z = -k * 2; P.um.opacity = 0.5 * (1 - k); tint(c, GC[r.grade], 1 - k); m.position.set(p.x, p.y + E.back(k) * 0.17, p.z + 0.03); m.scale.setScalar(0.33 * (0.2 + 0.8 * E.back(k))); }, E.lin);
    P.up.visible = false; m.userData.bob = p.y + 0.17;
  }
  async function openTray(q) {
    if (mode !== 'tap' || q.open) return;
    if (!isHigh(q.r.grade)) { popSmall(q).then(() => { if (mode === 'tap') tenReady(); }); return; }
    // 전설·신화: 눈앞으로 가져와서 톡톡톡
    mode = 'busy'; hint(''); setButtons(''); q.open = true; const my = gen, dead = () => gen !== my, { c, r } = q, home = c.position.clone(), rot = c.rotation.clone();
    await lightsOut(); if (dead()) return; go('open', 0.8); setVeil(0.35);
    caps10.forEach((o) => { if (o !== q) { o.c.visible = false; if (o.m) o.m.visible = false; } });
    await tw(0.8, (k) => { c.position.set(lerp(home.x, 0, k), lerp(home.y, 0.03, k) + Math.sin(k * 3.14) * 0.1, lerp(home.z, 1.5, k)); c.scale.setScalar(lerp(TR, 0.17, k)); c.rotation.set(lerp(rot.x, 6.563, k), lerp(rot.y, 0.6, k), lerp(rot.z, -0.14, k)); }); if (dead()) return;
    tray.visible = false; const m = q.m = await openCap(c, r, dead); if (dead()) return;
    showRes(r); await wait(1.4); if (dead()) return; hint('화면을 눌러 계속'); await waitTap('wait'); if (dead()) return;
    // 다시 쟁반으로
    mode = 'busy'; hint(''); showRes(null); conf.visible = false; tray.visible = true; keyTo = 1.1;
    m.userData.bob = home.y + 0.17; m.position.set(home.x, home.y + 0.17, home.z + 0.03); m.scale.setScalar(0.33); if (m.userData.halo) m.userData.halo.visible = false;
    c.position.copy(home); c.scale.setScalar(TR); c.rotation.copy(rot); c.P.lo.position.set(0, 0, 0); c.P.lo.rotation.z = 0; c.P.lo.visible = true;
    caps10.forEach((o) => { o.c.visible = true; if (o.m) o.m.visible = true; }); lampReset(); lightsOn(0.6); setVeil(0, 0.4); await go('tray', 0.7); if (!dead()) tenReady();
  }
  async function openAll() {
    if (mode !== 'tap') return; mode = 'busy'; setButtons(''); hint(''); const my = gen;
    await Promise.all(low().map(async (q, i) => { await wait(i * 0.13); if (gen === my) await popSmall(q); })); if (gen === my) tenReady();
  }

  /* 입력: 손잡이 끌기 · 누르기 · 스페이스 */
  const ray = new THREE.Raycaster(), P2 = new THREE.Vector2(), dialPos = new THREE.Vector3(0, -0.17, 0.08); let drag = null;
  const scr = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
  el.cv.addEventListener('pointerdown', (e) => {
    A.initAudio();
    if (mode === 'turn') { const [x, y] = scr(dialPos); drag = { x, y, a: Math.atan2(e.clientY - y, e.clientX - x), sum: 0 }; try { el.cv.setPointerCapture(e.pointerId); } catch { /* 그만 */ } return; }
    if (mode === 'tap') {
      P2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(P2, cam); let best = null, bd = 0.2;
      for (const q of caps10) if (!q.open) { const d = ray.ray.distanceToPoint(q.c.position); if (d < bd) { bd = d; best = q; } }
      if (best) openTray(best); return;
    }
    act();
  });
  el.cv.addEventListener('pointermove', (e) => {
    if (!drag || mode !== 'turn') return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) < 14) return;
    const a = Math.atan2(dy, dx), d = Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)); drag.a = a; drag.sum += Math.abs(d); if (Math.abs(d) < 1.2) turnBy(d);
  });
  const up = () => { if (drag && mode === 'turn' && drag.sum < 0.12) halfTurn(); drag = null; };
  el.cv.addEventListener('pointerup', up); el.cv.addEventListener('pointercancel', up);
  window.addEventListener('keydown', (e) => {
    if (!active || e.code !== 'Space' || mode === 'mythCut') return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; A.initAudio();
    if (mode === 'turn') halfTurn(); else if (mode === 'tap') openAll(); else if (mode === 'done') el.btns.querySelector('.main:not(:disabled)')?.click(); else act();
  }, true);

  /* 매 프레임 */
  let px = lite.step >= 3 ? 0.8 : lite.step ? 1 : Math.min(devicePixelRatio || 1, 1.25), slow = 0, seen = 0;
  function size() { X.renderer.setPixelRatio(px); X.renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  function watch(ms) { // 느린 PC: 40장 평균이 34ms를 넘으면 선명도 → 그림자 순서로 줄임
    if (ms > 250) return; slow += ms; if (++seen < 40) return; const avg = slow / seen; slow = seen = 0;
    if (avg < 34) return; if (px > 0.7) { px = Math.max(0.65, px * 0.8); size(); } else if (X.sun.castShadow) X.sun.castShadow = false;
  }
  const cM = new THREE.Matrix4(), cE = new THREE.Euler(), cQ = new THREE.Quaternion(), one3 = new THREE.Vector3(1, 1, 1), tmpC = new THREE.Color();
  function frame(raw) {
    const dt = Math.min(0.1, raw) * (cfg.speed || 1), t = nowT; watch(raw * 1000);
    for (const w of [...tws]) { if (w.gen !== gen) { tws.delete(w); continue; } w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.ease(k)); if (k === 1) { tws.delete(w); w.res(); } }
    if (cutHidden) return; // 컷신 중엔 뒤 3D만
    if (cfg.auto && mode === 'turn') turnBy(dt * 7);
    dial.rotation.z = dialA; if (arrow.visible) { arrow.rotation.z = -t * 0.9; arrow.material.opacity = 0.65 + Math.sin(t * 4) * 0.25; }
    if (X.awake > 0) { X.awake -= dt; X.pile(dt); X.drawPile(); }
    if (lampOn) { lampOn.t += dt * 3.2; for (let i = 0; i < spots.length; i++) { const k = Math.max(0, Math.min(1, lampOn.t - dist[i])), w = 0.72 + 0.28 * Math.sin(t * 5 - dist[i] * 2); lamps.setColorAt(i, tmpC.copy(lampOn.col).multiplyScalar(k * w + 0.03)); } lamps.instanceColor.needsUpdate = true; }
    key.intensity += (keyTo - key.intensity) * Math.min(1, dt * 4);
    for (const o of props) {
      const u = o.userData;
      if (u.keep) { // 전설 탁구채: 빠르게 돌다 느려져 앞을 봄 → '휘익' 한 번
        const q = t - (u.t0 ?? t), k = E.out(Math.min(1, q / 1.6)), s = u.swing ? (t - u.swing) / 0.45 : 1, w = s < 1 ? Math.sin(s * Math.PI) : 0;
        o.rotation.set(-0.12 + w * 0.5, (1 - k) * Math.PI * 4 + Math.sin(q * 0.9) * 0.35 * k, 0.3 + Math.sin(q * 1.3) * 0.04 - w * 0.9); u.tick?.(t);
      }
      if (u.bob != null) { o.position.y = u.bob + Math.sin(t * 2.1 + o.position.x * 3) * 0.008; if (!u.keep) o.lookAt(cam.position); }
    }
    if (conf.visible) { for (let i = 0; i < cf.length; i++) { const c = cf[i]; c.v.y -= 1.5 * dt; c.v.multiplyScalar(Math.max(0, 1 - 1.1 * dt)); c.p.addScaledVector(c.v, dt); c.r += c.w * dt; conf.setMatrixAt(i, cM.compose(c.p, cQ.setFromEuler(cE.set(c.r, c.r * 0.7, i)), one3)); } conf.instanceMatrix.needsUpdate = true; }
    shake = Math.max(0, shake - dt * 0.06); cam.position.copy(camP); cam.position.x += Math.sin(t * 0.5) * 0.02 + (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; cam.lookAt(camL);
    X.renderer.render(scene, cam);
  }
  return {
    play, reset, size, frame, openAll, near: () => go('near', camP.z > 5 ? 1.3 : 0.6),
    far: () => { camP.set(0, 0.22, 6.5); camL.set(0, 0.12, 0); },
    turn: () => { if (mode === 'turn') turnBy(TURN); }, // 점검용: 한 번에 돌리기
    dbg: { caps: () => props.filter((c) => c.P && c.visible).map((c) => [c.scale.x, c.position.z, c.P.m.color.getHexString()]), lamp: () => X.shopK, grades: () => caps10.map((q) => [q.r.grade, q.c.P.m.color.getHexString()]), dial: () => scr(dialPos), left: () => { const q = caps10.find((o) => !o.open); return q && scr(q.c.position); }, info: () => ({ ...X.renderer.info.render, tex: X.renderer.info.memory.textures, px }) },
  };
}

let last = 0, raf = 0;
function loop(ms) {
  raf = 0; if (!active || broken) return;
  const dt = last ? (ms - last) / 1000 : 0.016; last = ms; nowT += Math.min(0.1, dt);
  S.frame(dt); raf = requestAnimationFrame(loop);
}
// 3D가 꺼짐(그래픽 리셋): 결과는 이미 서버가 정했으니 목록으로 보여 주고, 다음 뽑기부터는 예전 2D 화면
function lost() {
  if (broken) return; broken = true; noteGL('뽑기 3D 꺼짐');
  if (!active) return;
  unhideCut(); showRes(null); el.root.classList.add('flat');
  if (results.length && mode !== 'idle') finish(true);
}

/* ───────── 밖에서 부르는 것 ───────── */
// 꾸미기의 뽑기 탭을 열 때 미리 만들어 둠 (누르는 순간 멈칫하지 않게). 3D를 못 만들면 false
export function prepareGacha() {
  if (S || broken) return !broken;
  if (!el.root) buildDom();
  try {
    S = create();
    el.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost(); });
    window.addEventListener('resize', () => { fit(); if (active && !broken) S.size(); });
    X.renderer.compileAsync?.(X.scene, X.cam).catch(() => {});
  } catch (e) { console.warn('뽑기 3D를 만들지 못했어요', e); broken = true; }
  if (broken) { el.root.remove(); el.root = null; }
  return !broken;
}
export const gachaBroken = () => broken;
export function openGacha(c = {}) {
  cfg = c; if (c.price) PRICE = c.price; pity = c.pity ?? null; nextPity = null;
  results = []; count = 1;
  if (!prepareGacha()) return;
  active = true; el.root.classList.remove('hidden'); document.body.classList.add('gacha-on'); // main.js: 연출 중에는 뒤의 3D 장면을 그리지 않는다
  fit(); X.setPool(c.pool || 'char'); S.size(); S.far(); last = 0;
  if (c.start) { S.reset(); mode = 'done'; S.near(); setButtons('start'); } else waitGacha();
  if (!raf) raf = requestAnimationFrame(loop);
}
export function waitGacha() { // 서버 결과 기다리는 중
  if (!active) return; if (broken) { el.sum.classList.add('gs-hide'); mode = 'idle'; setButtons(''); return; }
  S.reset(); setButtons(''); hint('뽑는 중'); S.near();
}
export function playGacha(list, newPity = null) { // 결과 받음 → 동전부터
  if (!active) return;
  A.initAudio(); results = list; count = list.length; nextPity = newPity;
  for (const r of list) load(smallSrc(r.it));
  if (broken) { finish(true); return; }
  S.play(list);
}
export function gachaError(msg) { // 뽑기 실패 (코인 모자람·서버 오류)
  mode = 'done'; setButtons(results.length ? 'again' : 'start'); hint(String(msg).replace(/^\p{Extended_Pictographic}\s*/u, ''));
}
export function closeGacha() {
  if (!active) return;
  active = false; if (!broken) S.reset(); mode = 'idle';
  el.root.style.pointerEvents = ''; el.root.classList.add('hidden'); document.body.classList.remove('gacha-on');
  if (broken) el.root.remove(); // 다음부터는 예전 화면이 같은 이름(#gacha-show)을 씀
}
// 나가기 준비: 뒤의 3D가 다시 돌게 하되(그림 준비용) 이 화면은 덮은 채로, 누르기는 막음 → 준비가 끝나면 closeGacha (dress.js)
export function uncoverBehind() {
  if (!active) return;
  el.root.style.pointerEvents = 'none'; document.body.classList.remove('gacha-on');
}
export const gachaState = { get active() { return active; }, get mode() { return mode; } };
// 자동 점검용: 손잡이를 한 번에 돌리기 · 바로 결과로 (화면에는 이런 버튼이 없다)
export const gachaTurn = () => S?.turn();
export function gachaFinishNow() { if (active && !broken && mode !== 'done' && results.length) { S.reset(); finish(); } }
export const gachaDebug = () => S?.dbg;
// 🛟 그래픽 리셋 기록용 (ui/crash.js가 꺼진 순간 읽음): 지금 단계·연 뒤 초·뽑은 수·나가는 중
window.__gachaInfo = () => ({ active, mode, t: Math.round(nowT), n: count, exiting: el.root?.style.pointerEvents === 'none' });

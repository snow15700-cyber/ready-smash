// 🌑 9·10단계 차림 아이템 시안 (/kimch-items.html, docs/dev/kimch-dark.md 4장) — 아이템 8개를 하나씩. 저장·서버 없음
// 주소: ?id=kd_plate · &view=item|wear|set|mix · &lost=0~4 · &dark=1 · &clear=0(못 깬 사람)|9|10
import * as THREE from 'three';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { makeCharacter } from '../../scene.js';
import { ITEM, ITEMS, GRADES, applyLook, makePaddle, paddleImage, headImage, outfitImage, accImage } from '../../items.js';
import { makeHat } from '../../hats.js';
import { makeOutfit } from '../../outfits.js';
import { makeAcc } from '../../accs.js';
import { createFx } from '../../fx.js';
import { initAudio, playHit } from '../../audio.js';
import { RIM, RIM_DAY, faceOf } from './darkLook.js';
import { DARK_ITEMS } from './darkItems.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), SLOT = { head: '머리', acc: '악세사리', body: '몸', paddle: '탁구채' };
const st = { id: q.get('id') || 'kd_plate', view: q.get('view') || 'item', lost: +(q.get('lost') || 0), dark: q.get('dark') === '1', clear: +(q.get('clear') ?? 10), mix: 1 };
const cur = () => DARK_ITEMS.find((i) => i.id === st.id) || DARK_ITEMS[0], open = (i) => st.clear >= i.stage;

const R = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio)); R.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20), sky = new THREE.HemisphereLight('#ffffff', '#b98f62', 2.2), sun = new THREE.DirectionalLight('#ffffff', 1.4), fire = new THREE.PointLight('#ff4a18', 0, 6);
sun.position.set(1, 2, 3); fire.position.set(-0.9, 1.1, -1.1); scene.add(sky, sun, fire);
const black = new THREE.MeshBasicMaterial({ color: '#08060a', side: THREE.DoubleSide }), turn = new THREE.Group(); scene.add(turn);
const ch = makeCharacter('#e0333c'); turn.add(ch.group); ch.group.rotation.y = Math.PI;
const fx = createFx(scene);
let solo = null, at = [0, 0.7, 0], dist = 3, zoom = 1, yaw = +(q.get('yaw') || 0.35), swing = 1, drag = null;

// 아이템 하나만: 만든 부품을 가운데에 놓음
function makeSolo(it) {
  const part = it.cat === 'paddle' ? { group: makePaddle(it.id) } : (it.cat === 'head' ? makeHat : it.cat === 'body' ? makeOutfit : makeAcc)(it.id, { swingT: -1, group: new THREE.Group() });
  const g = new THREE.Group(); g.add(part.group); if (it.cat !== 'paddle') part.group.rotation.y = Math.PI; g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()); part.group.position.sub(c);
  return { g, part, size: box.getSize(new THREE.Vector3()).length() };
}
const pick = (cat) => { const a = ITEMS.filter((i) => i.cat === cat && i.sale !== false && !i.pool?.includes('xmas') && i.grade !== 'default'); return a[(st.mix * 37) % a.length]?.id; };
function dress() {
  const it = cur(), only = st.view === 'item' || !open(it); // 못 깬 사람은 입어 볼 수 없음
  if (solo) { turn.remove(solo.g); solo = null; }
  ch.group.visible = !only; $('stage').classList.toggle('dark', st.dark && open(it)); scene.overrideMaterial = open(it) ? null : black;
  const dk = st.dark; sky.intensity = dk ? 0.34 : 2.2; sun.intensity = dk ? 0.25 : 1.4; fire.intensity = dk ? 5 : 0; RIM.value = dk ? 0.5 : RIM_DAY;
  if (only) { solo = makeSolo(it); turn.add(solo.g); solo.part.group.userData.level?.(st.lost / 4); at = [0, 0, 0]; dist = solo.size * (it.cat === 'body' ? 2.15 : 2.5); return; }
  const look = {};
  if (st.view === 'set') for (const o of DARK_ITEMS) { if (o.stage === it.stage) look[o.cat] = o.id; } else { if (st.view === 'mix') for (const c of ['body', 'head', 'face', 'paddle']) look[c] = pick(c); look[it.cat] = it.id; }
  applyLook(ch, look); ch.setOpacity(1, 1); faceOf(ch).level?.(st.lost / 4);
  const full = st.view !== 'wear'; at = full ? [0, 0.78, 0] : { head: [0, 1.24, 0], acc: [0, 1.16, 0], body: [0, 0.56, 0], paddle: [-0.22, 0.86, 0] }[it.cat]; dist = full ? 3.9 : { head: 1.9, acc: 1.5, body: 2.7, paddle: 1.7 }[it.cat];
}
const thumb = {}, imgOf = (it) => (thumb[it.id] ||= { paddle: paddleImage, head: headImage, body: outfitImage, acc: accImage }[it.cat](ITEM[it.id], 192));
const btn = (label, on, fn) => { const b = document.createElement('button'); b.textContent = label; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; };
const row = (el, label, list, key) => { el.className = 'row'; const s = document.createElement('span'); s.textContent = label; el.replaceChildren(s, ...list.map(([v, n]) => btn(n, st[key] === v, () => { if (key === 'view') { if (v === 'mix') st.mix++; zoom = 1; } st[key] = v; draw(); }))); return el; };
function draw() {
  const it = cur(), ok = open(it), div = () => document.createElement('div');
  row($('r-who'), '보는 사람', [[10, '10단계까지 깸'], [9, '9단계까지 깸'], [0, '아직 못 깸']], 'clear');
  $('grid').replaceChildren(...[9, 10].flatMap((n) => {
    const h = document.createElement('h2'), d = div(), yes = st.clear >= n; d.className = 'cards'; h.innerHTML = yes ? `${n === 9 ? '밤의 김제빵' : '흑막 김제빵'} <small>네 개 모두 ${n === 9 ? '2,000' : '4,000'}코인</small>` : '???';
    d.append(...DARK_ITEMS.filter((i) => i.stage === n).map((i) => { const b = document.createElement('button'); b.className = `card ${yes ? i.grade : 'lock'}${i === it ? ' sel' : ''}`; b.innerHTML = `<img alt="" src="${imgOf(i)}"><b>${yes ? i.name : '???'}</b>${yes ? `<i>${i.price.toLocaleString()}</i>` : ''}`; b.onclick = () => { st.id = i.id; zoom = 1; draw(); }; return b; }));
    return [h, d];
  }));
  $('info').className = it.grade; $('nm').textContent = ok ? it.name : '???'; $('meta').innerHTML = ok ? `<em>${GRADES[it.grade].name}</em>, ${SLOT[it.cat]}, <strong>${it.price.toLocaleString()}</strong>코인` : SLOT[it.cat];
  $('hint').textContent = it.hint; $('eff').textContent = ok ? it.effect || '특별한 효과는 없어요' : ''; $('hit').hidden = !ok || it.cat !== 'paddle';
  const rows = ok ? [row(div(), '모습', [['item', '아이템만'], ['wear', '이것만 입기'], ['set', '한 벌'], ['mix', '다른 옷과 섞기']], 'view'), row(div(), '조명', [[false, '밝은 곳'], [true, '어두운 빵집']], 'dark')] : [];
  if (ok && (it.cat === 'acc' || st.view === 'set')) rows.push(row(div(), '잃은 점수', [0, 1, 2, 3, 4].map((n) => [n, `${n}점`]), 'lost'));
  $('rows').replaceChildren(...rows); dress();
}
$('hit').onclick = () => { initAudio(); playHit('perfect', null, null, 'pan'); swing = 0; if (cur().grade === 'legend') { const p = new THREE.Vector3(); (solo ? solo.g : ch.paddleModel).getWorldPosition(p); fx.hit('kd_pan10', p.toArray(), 'perfect', 1); } };
$('cv').onpointerdown = (e) => { drag = e.clientX; $('cv').setPointerCapture(e.pointerId); }; $('cv').onpointermove = (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.01; drag = e.clientX; } }; $('cv').onpointerup = $('cv').onpointercancel = () => { drag = null; };
$('cv').addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.min(1.8, Math.max(0.45, zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
draw();
let last = 0, W = 0, H = 0;
window.__ki = { st, draw, ready: true };
requestAnimationFrame(function loop(ms) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000), t = ms / 1000; last = ms;
  const w = $('stage').clientWidth, h = $('stage').clientHeight; if (w !== W || h !== H) { W = w; H = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  swing = Math.min(1, swing + dt / 0.35); const k = Math.sin(swing * Math.PI);
  turn.rotation.y = yaw; if (solo) { solo.part.update?.(t, dt); solo.g.rotation.x = -k * 0.5; } else { ch.arm.rotation.set(-0.359 - k * 0.7, -0.35, 0, 'YXZ'); ch.tickOutfit(t, dt); }
  const d = dist * zoom * Math.max(1, 0.8 / cam.aspect) * (H / Math.max(1, H - $('ctl').offsetHeight)); cam.position.set(at[0], at[1] + d * 0.1, d); cam.lookAt(...at); const cut = $('ctl').offsetHeight; cam.setViewOffset(W, H, 0, cut / 2, W, H); fx.update(dt); R.render(scene, cam);
});

// 🌙 머리 위 이름표·칭호·말풍선 '조용한 모양' (docs/dev/design.md 4-7장, 12/25 사용자 확정 B안) — PC(html.quiet-hud)·휴대폰(html.quiet-m). ?hud=old는 예전 알약 그대로
//  · 이름 = 상자 없이 크림색 글자 + 짙은 테두리, 나 = 금색 밑줄, 다음에 칠 사람(2대2) = 금색 글자 + 밑줄 · 칭호 = 고운바탕 + 양옆 작은 마름모 · 말 = 크림색 판
import * as THREE from 'three';
import { pxRatio } from './plazaLook.js';
import { seriesTitle } from './titleColors.js';

const root = document.documentElement.classList;
export const QUIET = () => root.contains('quiet-hud') || root.contains('quiet-m'); // 3D 위 글자·이름표·문 열기 안내
export const QUIET_PC = () => root.contains('quiet-hud'); // 창·HUD처럼 CSS와 짝인 것 (휴대폰은 단계마다 옮김, quiet-mobile.md)
export const UI = "'Pretendard Variable', Pretendard, sans-serif", SERIF = "'Gowun Batang', 'Nanum Myeongjo', Batang, serif";
export const INK = '#efe0c2', INK2 = '#eadfca', GOLD = '#ffd48a', PLATE = '#efe0c2', PLATE_INK = '#3a2c3f';
const K = 0.000664; // 그림 1칸 = 화면 크기 (sizeAttenuation 끈 스프라이트)
// 📱 눕힌 휴대폰: 이름표는 화면 높이에 맞춰 작아져서 못 읽게 됨 → 낮은 화면에서만 키움. 돌리면 떠 있는 것을 다시 그림
const LOW = () => (root.contains('quiet-m') ? Math.min(1.6, Math.max(1, 480 / innerHeight)) : 1), tags = new Map();
let turnT = 0, lowWas = LOW();
addEventListener('resize', () => { if (root.contains('quiet-m')) { clearTimeout(turnT); turnT = setTimeout(() => { if (LOW() === lowWas) return; lowWas = LOW(); for (const [r, f] of tags) { const s = r.deref(); if (s?.parent) f(s); else tags.delete(r); } }, 250); } });
const keepTag = (sp, f) => { if (!root.contains('quiet-m')) return; const r = (sp.userData.wr ||= new WeakRef(sp)); if (!tags.has(r) && tags.size > 80) for (const k of tags.keys()) if (!k.deref()?.parent) tags.delete(k); tags.set(r, f); };
const pen = document.createElement('canvas').getContext('2d'); // 글자 폭 재기
export const wide = (font, t) => { pen.font = font; return pen.measureText(t).width; };

// 글꼴을 다 받은 뒤 한 번 더 그리기 (안 그러면 첫 이름표가 기본 글꼴로 남음). 글꼴은 글자 묶음마다 따로 오므로 쓸 글자를 같이 넘김
const seen = new Set();
export function whenFonts(text, fonts, redraw) {
  if (!document.fonts || fonts.every((f) => seen.has(f) && document.fonts.check(f, text))) return;
  let n = 0;
  const go = () => Promise.all(fonts.map((f) => document.fonts.load(f, text).then((l) => { if (l.length) seen.add(f); return l.length; })))
    .then((l) => { if (l.every(Boolean)) redraw(); else if (n++ < 5) setTimeout(go, 1500); else redraw(); }).catch(() => {});
  go();
}

// 스프라이트 그림판을 글자 크기에 맞춤: W×H칸, 화면 점과 비슷한 촘촘함으로 (흐리지도 깨지지도 않게)
export function paint(sp, W, H, draw, { k = K, cy = 0, s = 0 } = {}) {
  const m = sp.material.map, c = m.image, q = s || Math.min(2.4, Math.max(1, Math.round(k * innerHeight * pxRatio() * 1.5 * 4) / 4)), w = Math.ceil(W * q), h = Math.ceil(H * q);
  if (c.width !== w || c.height !== h) { m.dispose(); c.width = w; c.height = h; m.generateMipmaps = false; m.minFilter = THREE.LinearFilter; } // 크기가 바뀌면 새로 올림
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(q, 0, 0, q, 0, 0);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; draw(g, W, H); m.needsUpdate = true;
  sp.scale.set(W * k, H * k, 1); sp.center.set(0.5, cy);
}
// 상자 없는 글자: 짙은 테두리 + 은은한 그림자 (눈밭에서도 읽힘)
export function ink(g, t, x, y, col, k = 1) {
  g.save(); g.shadowColor = 'rgba(18,14,32,.85)'; g.shadowBlur = 7 * k; g.strokeStyle = 'rgba(24,18,38,.82)'; g.lineWidth = 6 * k; g.strokeText(t, x, y); g.shadowBlur = 0; g.fillStyle = col; g.fillText(t, x, y); g.restore();
}
// 크림색 판 + 꼬리 (말풍선)
export function plate(g, x, y, w, h, tip = 12, r = 9) {
  g.save(); g.fillStyle = PLATE; g.shadowColor = 'rgba(18,14,32,.45)'; g.shadowBlur = 8; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.shadowBlur = 0;
  if (tip) { const m = x + w / 2; g.beginPath(); g.moveTo(m - 9, y + h - 1); g.lineTo(m, y + h - 1 + tip); g.lineTo(m + 9, y + h - 1); g.fill(); } g.restore();
}
// 긴 말은 가운데쯤에서 두 줄로 (띄어쓰기가 없으면 글자 사이에서)
export function twoLines(font, text, max) {
  if (wide(font, text) <= max) return [text];
  let best = Math.ceil(text.length / 2), bd = 1e9;
  for (const m of text.matchAll(/ /g)) { const d = Math.max(wide(font, text.slice(0, m.index)), wide(font, text.slice(m.index + 1))); if (d < bd) { bd = d; best = m.index; } }
  return [text.slice(0, best).trim(), text.slice(best).trim()];
}

const NAME = `700 36px ${UI}`, SUB = `600 24px ${UI}`, TITLE = `700 29px ${SERIF}`, SAY = `600 32px ${UI}`;
const star = (g, x, y, r, a) => { // 금빛 칭호의 작은 별 (a = 반짝 0~1)
  if (a < 0.03) return; g.save(); g.translate(x, y); g.rotate(a * Math.PI / 4); g.globalAlpha = a; g.fillStyle = '#ffe9b8'; g.beginPath();
  for (let i = 0; i < 8; i++) { const q = (i % 2 ? r * 0.28 : r) * a, n = i * Math.PI / 4 - Math.PI / 2; g.lineTo(Math.cos(n) * q, Math.sin(n) * q); } g.fill(); g.restore();
};
// 🧭 숨은 단골들의 두 칭호 (npc.md 6장, 12/25 사용자 확정): 'snow' 축제의 주인공 = 눈 쌓인 빨간 글자 + 눈송이 · 'stars' 부탁은 저에게 = 글자를 감싼 일곱 별 별자리
const DIPPER = [[-0.56, 2], [-0.36, -25], [-0.16, -31], [0.02, -24], [0.2, -33], [0.38, -26], [0.57, 0]];
const NPC_FX = {
  snow(g, text, x, y, w, t) {
    const q = g.createLinearGradient(0, y - 15, 0, y + 14); for (const [k, c] of [[0, '#ffffff'], [0.3, '#ffffff'], [0.36, '#ff8a78'], [1, '#f0564e']]) q.addColorStop(k, c); ink(g, text, x, y, q);
    g.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(x - w / 2 - 8 + ((i * 53 + t * 4) % (w + 16)), y - 26 + ((i * 31 + t * 8) % 44), 1.2 + (i % 3) * 0.5, 0, 7); g.fill(); }
  },
  stars(g, text, x, y, w, t) {
    const q = g.createLinearGradient(0, y - 15, 0, y + 15), P = DIPPER.map(([a, b]) => [x + a * (w + 10), y + b]); for (const [k, c] of [[0, '#fff6da'], [0.5, '#cfd3ff'], [1, '#a994f5']]) q.addColorStop(k, c); ink(g, text, x, y, q);
    g.save(); g.strokeStyle = '#dfe0ffb0'; g.lineWidth = 1.6; g.shadowColor = '#120e20'; g.shadowBlur = 4; g.beginPath(); P.forEach((p) => g.lineTo(...p)); g.stroke();
    P.forEach(([X, Y], i) => { const k = 0.6 + 0.4 * Math.sin(t * 2.6 + i * 1.7), r = 5 + 4 * k; g.shadowColor = '#ffe9a8'; g.shadowBlur = 9 * k; g.fillStyle = '#fff3c9'; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4 - Math.PI / 2, z = j % 2 ? r * 0.3 : r; g.lineTo(X + Math.cos(a) * z, Y + Math.sin(a) * z); } g.fill(); }); g.restore();
  },
};
const mixA = new THREE.Color(), mixB = new THREE.Color(), WHITE = new THREE.Color('#ffffff');
// 🎨 시리즈 칭호 (titleColors.js): 왼쪽 → 오른쪽 색 글자 + 같은 색 마름모. ★★★만 번짐 + 지나가는 빛
function series(g, text, s, x, y, w, t) {
  const x0 = x - w / 2, q = g.createLinearGradient(x0, 0, x0 + w, 0), n = s.c.length - 1, T = 3.2, at = -0.25 + Math.min(1, Math.max(0, ((t % T) / T - 0.3) / 0.45)) * 1.5;
  for (let i = 0; i <= 20; i++) { const u = i / 20, j = Math.min(n - 1, Math.floor(u * n)); mixA.set(s.c[j]).lerp(mixB.set(s.c[j + 1]), u * n - j); if (s.n === 3) mixA.lerp(WHITE, 0.9 * Math.max(0, 1 - Math.abs(u - at) / 0.13)); q.addColorStop(u, `#${mixA.getHexString()}`); }
  if (s.n === 3) { g.save(); g.shadowColor = s.glow; g.shadowBlur = 20; g.globalAlpha = 0.75; g.strokeStyle = s.glow; g.lineWidth = 5; g.strokeText(text, x, y); g.restore(); }
  ink(g, text, x, y, q); g.save(); g.shadowColor = '#120e20'; g.shadowBlur = 4;
  for (const [d, c] of [[-1, s.c[0]], [1, s.c[n]]]) { g.save(); g.fillStyle = c; g.translate(x + d * (w / 2 + 15), y + 1); g.rotate(Math.PI / 4); g.fillRect(-3.5, -3.5, 7, 7); g.restore(); } g.restore();
}
// 특별 칭호는 글자 자체가 빛남: 'gold' = 금빛 글자 + 빛줄기 + 별 · 'last' = 밤하늘→전조등 빛 글자 + 눈
function title(g, text, fx, x, y, w, t) {
  g.font = TITLE; const sr = seriesTitle(text); if (sr) { series(g, text, sr, x, y, w, t); return; }
  if (NPC_FX[fx]) { NPC_FX[fx](g, text, x, y, w, t); return; }
  const x0 = x - w / 2, q = g.createLinearGradient(x0, 0, x0 + w, 0);
  if (!fx) { // 보통 칭호: 양옆 작은 마름모
    ink(g, text, x, y, INK2); g.save(); g.shadowColor = '#120e20'; g.shadowBlur = 4; g.fillStyle = '#efe0c2cc';
    for (const s of [-1, 1]) { g.save(); g.translate(x + s * (w / 2 + 15), y + 1); g.rotate(Math.PI / 4); g.fillRect(-3.5, -3.5, 7, 7); g.restore(); } g.restore(); return;
  }
  const gold = fx === 'gold', T = gold ? 2.4 : 4.8, k = (t % T) / T, p = gold ? (k - 0.35) / 0.4 : (k - 0.12) / 0.48, at = -0.25 + Math.min(1, Math.max(0, p)) * 1.5; // 빛줄기 자리
  const base = gold ? [[0, '#ffc861'], [1, '#ffc861']] : [[0, '#bcd0ff'], [0.5, '#dfe7ff'], [0.75, '#fff1cf'], [1, '#ffbe78']], lit = gold ? '#fffbe6' : '#fffdf2', mix = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i <= 20; i++) { const u = i / 20; let j = 0; while (j < base.length - 2 && u > base[j + 1][0]) j++; mix.set(base[j][1]).lerp(b.set(base[j + 1][1]), (u - base[j][0]) / (base[j + 1][0] - base[j][0])).lerp(b.set(lit), Math.max(0, 1 - Math.abs(u - at) / 0.2)); q.addColorStop(u, `#${mix.getHexString()}`); }
  ink(g, text, x, y, q);
  if (gold) { const tw = (d) => Math.sin((((t + d) % 1.6) / 1.6) * Math.PI); star(g, x0 + w + 11, y - 13, 10, tw(0)); star(g, x0 - 10, y + 7, 8, tw(0.53)); star(g, x0 + w * 0.45, y - 21, 6, tw(1.06)); return; }
  g.fillStyle = '#ffffffd9'; for (let i = 0; i < 15; i++) { const X = x0 - 6 + ((((i * 71 - t * 3) % (w + 12)) + w + 12) % (w + 12)), Y = y - 20 + ((i * 37 + t * (5 + (i * 7) % 5)) % 40); g.beginPath(); g.arc(X, Y, 1.3 + (i % 3) * 0.5, 0, 7); g.fill(); }
}
// 이름표 (scene.js setTag). on = true 나 · 'next' 다음에 칠 사람
export function drawQuietTag(sp, text, on, ttl, fx, t, guest) {
  keepTag(sp, (s) => drawQuietTag(s, text, on, ttl, fx, t, guest));
  const rdy = / ✅$/.test(text), name = rdy ? text.slice(0, -2) : text, tails = [guest && ['손님', '#cfc3b0'], rdy && ['준비', GOLD]].filter(Boolean);
  const nw = wide(NAME, name), gw = tails.reduce((a, [s]) => a + wide(SUB, s) + 9, 0), tw = ttl ? wide(TITLE, ttl) : 0, W = Math.max(nw + gw, tw + 40) + 36, H = ttl ? (fx === 'stars' ? 128 : 112) : 66, y = H - 32;
  paint(sp, W, H, (g) => {
    let x = (W - nw - gw) / 2; g.font = NAME; ink(g, name, x + nw / 2, y, on === 'next' ? GOLD : on ? '#fff6df' : INK);
    if (on) { g.save(); g.shadowColor = 'rgba(18,14,32,.9)'; g.shadowBlur = 5; g.fillStyle = GOLD; g.fillRect(x, y + 23, nw, 4); g.restore(); }
    x += nw; g.font = SUB; for (const [s, col] of tails) { const w = wide(SUB, s); ink(g, s, x + 9 + w / 2, y + 4, col, 0.8); x += w + 9; }
    if (ttl) title(g, ttl, fx, W / 2, y - 46, tw, t);
  }, { k: K * LOW() * (sp.userData.small ? 0.8 : 1), cy: 32 / H }); // small = 관중석 (crowd.js)
}
export function watchTagFonts(text, ttl, redraw) { whenFonts(`${text}손님준비`, [NAME, SUB], redraw); if (ttl) whenFonts(ttl, [TITLE], redraw); }

// 말풍선 (crowd.js bubble): 이름표 바로 위, 칭호가 있으면 그 위
export function drawQuietBubble(sp, text) {
  const L = twoLines(SAY, text, 520), tw = Math.min(600, Math.max(...L.map((l) => wide(SAY, l)))), W = tw + 60, h = 16 + L.length * 40, H = h + 30;
  const go = () => paint(sp, W, H, (g) => { plate(g, 10, 8, W - 20, h); g.font = SAY; g.fillStyle = PLATE_INK; L.forEach((l, i) => g.fillText(l, W / 2, 8 + 29 + i * 40, 600)); }, { k: K * LOW(), cy: (8 - (sp.parent?.userData.tagTitle ? 84 : 42)) / H });
  sp.userData.said = text; go(); whenFonts(text, [SAY], () => { if (sp.userData.said === text) go(); });
}
// 장소 말풍선 (plazaView.js spotBubble): 꼬리 끝이 그 자리
export function drawQuietSpot(sp, text) {
  const L = twoLines(SAY, text, 560), W = Math.min(1000, Math.max(...L.map((l) => wide(SAY, l)))) + 64, h = 20 + L.length * 42, H = h + 24;
  const go = () => paint(sp, W, H, (g) => { plate(g, 8, 8, W - 16, h, 14); g.font = SAY; g.fillStyle = PLATE_INK; L.forEach((l, i) => g.fillText(l, W / 2, 8 + 32 + i * 42, 1000)); }, { k: K * LOW() });
  sp.userData.said = text; go(); whenFonts(text, [SAY], () => { if (sp.userData.said === text) go(); });
}

// ── 물건 위 글자 (세상 크기 스프라이트: 가구점 이름·값, 마을 '○○의 집') ──
// lines = [[글자, 글꼴 px, 색, 고운바탕?]] · h = 세상 높이(m) · bar = 아래 금색 밑줄(내 집)
export function worldText(lines, h, bar = false) {
  const F = (l) => `${l[3] ? 700 : 600} ${l[1]}px ${l[3] ? SERIF : UI}`, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(document.createElement('canvas')), transparent: true, fog: false }));
  s.material.map.colorSpace = THREE.SRGBColorSpace;
  const go = () => {
    const w = lines.map((l) => wide(F(l), l[0])), W = Math.max(...w) + 32, H = lines.reduce((a, l) => a + l[1] * 1.28, 0) + (bar ? 26 : 16);
    paint(s, W, H, (g) => { let y = 8; for (const l of lines) { y += l[1] * 0.64; g.font = F(l); ink(g, l[0], W / 2, y, l[2], 1.1); y += l[1] * 0.64; } if (bar) { g.shadowColor = '#120e20'; g.shadowBlur = 5; g.fillStyle = GOLD; g.fillRect((W - w[0]) / 2, y + 2, w[0], 4); } }, { k: h / H, cy: 0.5, s: 2 });
  };
  go(); whenFonts(lines.map((l) => l[0]).join(''), [...new Set(lines.map((l) => F(l)))], go); return s;
}
// 고양이·친구 옆에 톡 뜨는 짧은 글자 (냥! · ♥ · zzz): 흰 테두리 대신 짙은 테두리
export const popInk = (g, t, x, y, col, px = 44) => { g.font = `700 ${px}px ${UI}`; g.lineJoin = 'round'; ink(g, t, x, y, col, 0.9); };

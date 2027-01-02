// 광장 20장 ② 기능: 움직이는 글자판 (광장이 보일 때 ui/plaza.js plazaFrame이 매 프레임 부름, 실제 일은 1초에 한 번 이하)
//  · 시계탑: 네 면 시계 = 한국 시간, 앞면 판 = 쉬는 시간 안내 (src/breaks.js — 보여 주기만, 코인은 서버가 정함)
import { CanvasTexture, SRGBColorSpace } from 'three';
import { clockTex } from '../arena-kit.js';
import { breakLines, nowMs } from '../breaks.js';
import { world } from './state.js';

const FONT = (px) => `bold ${px}px Jua, sans-serif`;
let last = 0, clockKey = '', plateKey = '';
const objs = { faces: [], plate: null, root: null };

function find(root) {
  if (objs.root === root) return;
  objs.root = root;
  objs.faces = []; objs.plate = null;
  root.traverse((o) => {
    if (o.name === 'clock-face') objs.faces.push(o);
    else if (o.name === 'clock-plate') objs.plate = o;
  });
  clockKey = plateKey = '';
}
// 판 그림: 그림판·그림(텍스처)을 판마다 하나만 두고 다시 그림. 글자가 많은 판을 그래픽 카드 쪽 그림판에 그리면 되읽느라 멈칫해서 willReadFrequently
const tex = new Map();
function paint(mesh, w, h, draw) {
  let t = tex.get(mesh);
  if (!t) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true });
    t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    tex.set(mesh, t);
  }
  const g = t.image.getContext('2d');
  const fill = g.fillText;
  g.fillText = (s, ...a) => { for (const c of String(s)) words.add(c); fill.call(g, s, ...a); };
  g.save(); g.clearRect(0, 0, w, h); draw(g, w, h); g.restore();
  delete g.fillText;
  t.needsUpdate = true;
  const m = mesh.material, old = m.map;
  if (old === t) return;
  m.map = t; m.needsUpdate = true;
  old?.dispose();
}

// 🚪 접속 화면 뒤에서 미리 (main.js·plazaHome.js): 들어간 뒤 첫 판을 그리느라 0.1초 멈칫하던 것 (optimization.md 18번)
export function boardsPrep() {
  const now = () => { last = -1e9; boardsFrame(performance.now() / 1000); };
  words.clear(); now();
  // 글꼴(Jua)은 쓰는 글자만 그때그때 받음 → 아직이면 온 뒤 한 번 더 그림 (안 그러면 기본 글꼴로 남음)
  const t = [...words].join(''), f = FONT(50);
  if (t && document.fonts && !document.fonts.check(f, t)) document.fonts.load(f, t).then((l) => { if (l.length) { plateKey = ''; now(); } }).catch(() => {});
}
const words = new Set(); // 방금 그린 글자들

export function boardsFrame(now) {
  const root = world.plaza?.root;
  if (!root || now - last < 1) return;
  last = now;
  find(root);
  // 시계 (한국 시간, 1분에 한 번 다시 그림)
  const k = new Date(nowMs() + 9 * 3600e3), hh = k.getUTCHours(), mm = k.getUTCMinutes();
  const ck = `${hh}:${mm}`;
  if (ck !== clockKey && objs.faces.length) {
    clockKey = ck;
    const face = clockTex(hh, mm);
    const mats = new Set(objs.faces.map((f) => f.material));
    for (const m of mats) { const old = m.map; m.map = face; m.emissiveMap = face; m.needsUpdate = true; if (old && old !== face) old.dispose(); }
  }
  // 쉬는 시간 판
  const lines = breakLines();
  const pk = lines.join('|');
  if (pk !== plateKey && objs.plate) {
    plateKey = pk;
    paint(objs.plate, 360, 160, (g, w, h) => {
      g.fillStyle = '#0b1020'; g.fillRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffe08a'; g.font = FONT(46); g.fillText(lines[0], w / 2, 50, w - 20);
      g.fillStyle = '#9fe0ff'; g.font = FONT(38); g.fillText(lines[1], w / 2, 112, w - 20);
    });
  }
}
// 점검·디버그용
export const boardsDebug = { get objs() { return objs; }, get keys() { return { clockKey, plateKey }; } };

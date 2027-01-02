// 광장 20장 ② 기능: 움직이는 글자판 (광장이 보일 때 ui/plaza.js plazaFrame이 매 프레임 부름, 실제 일은 1초에 한 번 이하)
//  · 시계탑: 네 면 시계 = 한국 시간, 앞면 판 = 쉬는 시간 안내 (src/breaks.js — 보여 주기만, 코인은 서버가 정함)
//  · 본관 전광판: 🤝 다 같이 목표만 (accounts.md 8-2, 사용자 확정 12/2 — 예전 경기 점수·랭킹 1등·월척·출근왕은 뺌)
//    숫자는 ui/teamGoal.js가 1분마다 불러온 goal.data
import { ACH } from '../achievements.js';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { clockTex } from '../arena-kit.js';
import { breakLines, nowMs } from '../breaks.js';
import { goalDeadline } from '../teamGoal.js';
import { goal } from './teamGoal.js';
import { world } from './state.js';

const FONT = (px) => `bold ${px}px Jua, sans-serif`;
let last = 0, clockKey = '', plateKey = '', boardKey = '';
const objs = { faces: [], plate: null, board: null, root: null };

function find(root) {
  if (objs.root === root) return;
  objs.root = root;
  objs.faces = []; objs.plate = null; objs.board = null;
  root.traverse((o) => {
    if (o.name === 'clock-face') objs.faces.push(o);
    else if (o.name === 'clock-plate') objs.plate = o;
    else if (o.name === 'scoreboard') objs.board = o;
  });
  clockKey = plateKey = boardKey = '';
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
  if (t && document.fonts && !document.fonts.check(f, t)) document.fonts.load(f, t).then((l) => { if (l.length) { plateKey = boardKey = ''; now(); } }).catch(() => {});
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
  // 전광판: 🤝 다 같이 목표 (제목 · 🎣·🚗 게이지 두 줄 · 보상과 함께한 사람)
  if (!objs.board) return;
  const d = goal.data, wk = d?.week;
  const bk = wk ? JSON.stringify([wk.id, d.fish, d.runs, d.people, d.done, d.ended, wk.approved]) : d ? 'none' : 'wait';
  if (bk === boardKey) return;
  boardKey = bk;
  paint(objs.board, 1024, 384, (g, w, h) => {
    g.fillStyle = '#0b1020'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff8a3d'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!wk) {
      g.fillStyle = '#ffe08a'; g.font = FONT(56); g.fillText('🤝 다 같이 목표', w / 2, 150, w - 60);
      g.fillStyle = '#9fe0ff'; g.font = FONT(42); g.fillText(d ? '다음 목표를 준비하고 있어요' : '불러오는 중…', w / 2, 240, w - 60);
      return;
    }
    // 제목 줄
    const head = d.done ? '🎉 다 같이 목표 달성!' : d.ended ? '🤝 이번 주는 아쉽게 못 채웠어요' : `🤝 다 같이 목표 · ${goalDeadline(wk.ends_at)}`;
    g.fillStyle = d.done ? '#ffd23d' : '#ffe08a'; g.font = FONT(50); g.fillText(head, w / 2, 58, w - 60);
    // 게이지 두 줄
    const bar = (y, icon, label, n, max, unit, color) => {
      const x0 = 250, x1 = 690, r = 22, k = Math.min(n / max, 1);
      g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = FONT(44); g.fillText(`${icon} ${label}`, 46, y, 200);
      g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.roundRect(x0, y - r, x1 - x0, r * 2, r); g.fill();
      if (k > 0) { g.fillStyle = k >= 1 ? '#5ee08a' : color; g.beginPath(); g.roundRect(x0, y - r, Math.max((x1 - x0) * k, r * 2), r * 2, r); g.fill(); }
      g.textAlign = 'right'; g.fillStyle = k >= 1 ? '#5ee08a' : '#ffffff'; g.font = FONT(44);
      g.fillText(`${Math.min(n, 9999)} / ${max}${unit}${k >= 1 ? ' ✔' : ''}`, w - 40, y, w - 40 - x1 - 24);
      g.textAlign = 'center';
    };
    bar(142, '🎣', '물고기', d.fish, wk.fish_goal, '', '#3db4ff');
    bar(218, '🚗', '주행', d.runs, wk.run_goal, '', '#ff8a3d');
    // 아래 줄: 보상 · 함께한 사람
    g.fillStyle = 'rgba(255,138,61,.6)'; g.fillRect(60, h - 104, w - 120, 3);
    const title = ACH[wk.title]?.title || '';
    g.fillStyle = '#ffd6a0'; g.font = FONT(40);
    const wait = d.done && wk.approved === false; // 60: 달성했지만 운영자 허락 전
    g.fillText(wait ? `🎁 보상은 곧 나눠 드려요 · 함께한 사람 ${d.people}명` : `🎁 무료 뽑기 ${wk.pulls}회 + 칭호 [${title}] · 함께한 사람 ${d.people}명`, w / 2, h - 52, w - 60);
  });
}
// 점검·디버그용
export const boardsDebug = { get objs() { return objs; }, get keys() { return { clockKey, plateKey, boardKey }; } };

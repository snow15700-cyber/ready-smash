// 🤝 '인사·악수' 시안 (motion-mock.html ?view=greet): 경기 소개(ui/intro.js)와 같은 자리·시간·카메라로 처음부터 이어 보기 + 악수만 되풀이
import { INTRO_T, NOD_AT } from './greetTime.js';
import { CHAR_Z } from '../scene.js';
import { holdPose } from '../ui/stage.js';
import { GREET, greetCam, greetEnd, greetNod, greetPair } from '../motion/greet.js';

export const GREET_CELLS = [ // [이름, 설명, 옷들(내 편·상대, 2대2는 넷), 이어 보기]
  ['1대1', '상대 소개 → 우리 소개 → 악수 → 3·2·1', ['', ''], true], ['2대2', '네 명: 탁구대 양옆에서 두 쌍이 같이', ['', '', '', ''], true],
  ['악수', '두꺼운 옷끼리', ['padding', 'gimbap'], false], ['꾸벅', '손 없는 옷끼리', ['bear', 'penguin'], false], ['꾸벅', '한 명만 손 없는 옷', ['', 'chick'], false],
];
const I = INTRO_T, ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const lerp = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k);
export const greetLen = (c) => (c.full ? I.end - I.vs : 2.6);

export function setupGreet(c, chars, full) {
  c.full = full; c.chars = chars; // 0,1 = 우리 편(+z) · 2,3 = 상대 (1대1은 0·1 = 우리·상대)
  c.teams = chars.length === 4 ? [[chars[0], chars[1]], [chars[2], chars[3]]] : [[chars[0]], [chars[1]]];
  for (const ch of chars) ch.setHold(true);
  c.scene.traverse((o) => { if (o.isDirectionalLight) o.position.set(3, 5, 0.4); });
  if (full) { c.view.style.position = 'relative'; c.over = document.createElement('div'); c.over.className = 'gr-over'; c.over.innerHTML = '<i></i><b class="us">나</b><b class="op">상대</b><span></span>'; c.view.append(c.over); }
}
function shake(c, u, sx) {
  const [A, B] = c.teams;
  A.forEach((a, i) => greetPair(a, B[i], u, { x: sx * 1.15 * (i ? -1 : 1) }));
}
export function stepGreet(c, t0, cam) {
  const two = c.teams[0].length > 1, sx = 1;
  let pos, look;
  if (!c.full) { const u = Math.min(t0, GREET.len); shake(c, u, sx); ({ pos, look } = greetCam(u * 0.55, sx, false)); }
  else {
    const t = t0 + I.vs, ph = t < I.p2 ? 1 : t < I.p3 ? 2 : t < I.cd ? 3 : 4;
    if (ph === 3) { shake(c, t - I.p3, sx); ({ pos, look } = greetCam(t - I.p3, sx, two)); }
    else {
      c.teams.forEach((T, s) => T.forEach((ch, i) => {
        const m = s ? -1 : 1, at = (s ? I.vs : I.p2) + I.swing + I.gap * i;
        greetEnd(ch); ch.arm.position.set(0.27, 0.8, 0); ch.arm.rotation.order = 'XYZ';
        ch.group.position.set(two ? (i ? 0.45 : -0.45) * m : 0, 0, m * CHAR_Z); ch.group.rotation.y = s ? Math.PI : 0;
        ch.stSwing = at; holdPose(ch, t, i + s * 2); if (t < at) { ch.body.rotation.set(0, 0, 0); ch.arm.rotation.set(-0.15, -0.25, 0.12); }
        greetNod(ch, t - at - NOD_AT);
      }));
      if (ph < 3) { const s = ph === 1 ? 1 : 0, m = s ? -1 : 1, k = ease(ph === 1 ? (t - I.vs) / (I.p2 - I.vs) : (t - I.p2) / (I.p3 - I.p2)), d = I.far + (I.near - I.far) * k;
        pos = [(0.3 - 0.6 * k) * m, I.y, m * (CHAR_Z - d)]; look = [0, I.lookY, m * CHAR_Z]; }
      else { const k = ease(t - I.cd), x0 = c.teams[0][0].group.position.x; pos = lerp([4.7, 2.5, 0], [x0 + 0.9, 1.65, CHAR_Z + 1.45], k); look = lerp([0, 0.15, 0], [x0 * 0.5, 0.81, -0.7], k); }
    }
    const [flash, us, op, txt] = c.over.children, since = t - (ph === 2 ? I.p2 : ph === 3 ? I.p3 : ph === 4 ? I.cd : -9);
    flash.style.opacity = Math.max(0, 1 - since / 0.35);
    us.style.opacity = ph >= 2 ? (ph === 4 ? 0.45 : 1) : 0; op.style.opacity = ph === 4 ? 0.45 : 1;
    const word = ph === 3 && t > I.p3 + 0.75 ? 'VS' : ph === 4 ? String(3 - Math.floor(t - I.cd)) : ''; if (txt.textContent !== word) txt.textContent = word;
    txt.className = ph === 3 ? 'vs' : 'num';
  }
  cam.fov = 45; cam.position.set(...pos); cam.lookAt(...look);
}

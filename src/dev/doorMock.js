// 🚪 경기장 문 시안 페이지 (door-mock.html). 점검용 주소: ?style=slide &speed=fast|slow
import { initAudio, playCrowd, playGate } from '../audio.js';
import { DOOR_T, createArenaDoor } from '../ui/arenaDoor.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const OPT = {
  style: [['swing', '여닫이'], ['slide', '양옆에서 미닫이']],
  speed: [['fast', '빠르게'], ['mid', '보통'], ['slow', '느긋하게']],
  late: [['0', '없음'], ['0.5', '0.5초'], ['1.5', '1.5초']],
  sound: [['1', '켬'], ['0', '끔']],
};
const S = { style: 'swing', speed: 'mid', late: '0', sound: '1' }, K = { fast: 0.75, mid: 1, slow: 1.35 };
for (const k in OPT) {
  const row = document.querySelector(`[data-k=${k}]`);
  if (OPT[k].some(([v]) => v === Q.get(k))) S[k] = Q.get(k);
  for (const [v, name] of OPT[k]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.className = S[k] === v ? 'on' : '';
    b.onclick = () => { S[k] = v; for (const x of row.querySelectorAll('button')) x.classList.toggle('on', x === b); };
    row.append(b);
  }
}
const door = createArenaDoor(document.body), plaza = $('plaza'), arena = $('arena');
door.prepare();
let inArena = false;
const show = (a) => { inArena = a; arena.classList.toggle('off', !a); plaza.classList.toggle('off', a); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function go(kind) {
  if (door.busy) return;
  if (S.sound === '1') initAudio();
  const to = kind !== 'back';
  if (inArena === to) { show(!to); await wait(350); } // 늘 맞는 쪽에서 출발
  const k = K[S.speed], T = DOOR_T[kind], t = { close: T.close * k, hold: T.hold * k, open: T.open * k }, from = to ? plaza : arena, dest = to ? arena : plaza;
  $('lab').classList.add('busy');
  const t0 = performance.now(), snd = S.sound === '1';
  const push = from.animate([{ transform: 'none' }, { transform: 'scale(1.07)' }], { duration: t.close * 1000, easing: 'ease-in', fill: 'forwards' });
  await door.run({ t, style: S.style,
    swap: async () => {
      const late = +S.late * 1000;
      if (late) { const e = performance.now() + late; while (performance.now() < e); } // 일부러 화면 계산을 멈춤 = 느린 노트북 흉내
      show(to); push.cancel();
    },
    on: (e) => {
      if (e === 'shut' && snd) { playGate(false); if (to) playCrowd('roar', 0.18, null, 6, false); }
      if (e === 'open') {
        dest.animate([{ transform: 'scale(1.14)' }, { transform: 'none' }], { duration: t.open * 1000 + 250, easing: 'cubic-bezier(.2,.6,.3,1)' });
        if (snd) { playGate(true); if (to) playCrowd('roar', 0.6, null, 8, false); }
      }
    } });
  $('lab').classList.remove('busy');
  $('msg').innerHTML = `이번 길이 <b>${((performance.now() - t0) / 1000).toFixed(2)}초</b>`;
}
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);
$('fold').onclick = () => { $('fold').textContent = $('lab').classList.toggle('hide') ? '펴기' : '접기'; };
addEventListener('keydown', (e) => { if (e.code !== 'Space' || e.repeat) return; e.preventDefault(); document.activeElement?.blur?.(); go(inArena ? 'back' : 'match'); });
window.__door = { door, go, S };

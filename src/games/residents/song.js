// 🎸 기타등등의 노래 (docs/dev/residents.md 7-4): 파일 없이 코드로 만든 통기타 + 글자마다 또박또박 부르는 노래(한 곡은 진짜 가사, 두 곡은 아무말). 숫자 계산만(three·소리 장치 없음) → 점검 스크립트에서도 그대로 씀
//  한 곡 = 12마디 48박 = 23.6초(공연 동작 a 한 번 24초). 박자는 기타 치는 손(moves.js sin(t·6.4) = 두 박), 길게 뽑는 음은 뒤로 젖히는 때(4.6~7.4초마다)에 맞춤
const { sin, cos, PI, exp, floor, min, max, pow, tanh } = Math;
export const SR = 24000, BEAT = PI / 6.4, SONG_S = 48 * BEAT + 0.4;
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = (s) => N[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s.at(-1) + 1), hz = (m) => 440 * pow(2, (m - 69) / 12);
// 코드: [낮은 음, 다섯째 낮은 음, 위 세 줄]
const CH = { C: 'C3 G2 E4 C4 G3', Am: 'A2 E3 E4 C4 A3', Am7: 'A2 E3 E4 C4 G3', Dm7: 'D3 A2 F4 C4 A3', F: 'F2 C3 F4 C4 A3', G: 'G2 D3 G4 B3 G3', G7: 'G2 D3 F4 B3 G3', D: 'D3 A2 F#4 D4 A3', Em: 'E2 B2 G4 B3 G3', E7: 'E2 B2 D4 B3 G#3' };
// 노래: 글자(소리 나는 대로: 이름을 → 이르믈),음,박 · '-,박' = 쉼 · swing = 뒤 박을 늦추는 만큼
export const SONGS = [
  { name: '관객은 눈사람', txt: '오늘도 나는 노래해/호수야 들리니/관객은 눈사람 하나/그래도 고마워/내 이름을 몰라도 돼/내일 또 만나요~', ch: 'Em C G D Em C G D C D Em Em', swing: 0, vib: 1, drive: true, sing: `-,1 오,G4,.5 늘,G4,.5 도,A4,.5 나,B4,.5 는,A4,.5 노,G4,.5 래,G4,1 해,E4,1.5 -,.5 호,E4,.5 수,G4,.5
    야,A4,.5 들,B4,1 리,A4,.5 니,D5,3 -,2 관,G4,.5 개,G4,.5 근,B4,1 눈,B4,.5 사,A4,.5 람,G4,1 하,E4,1 나,G4,2 -,.5 그,E4,.5 래,G4,.5 도,A4,.5
    고,D5,1 마,B4,1 워,A4,3 -,2 내,B4,.5 이,B4,.5 르,C5,1 믈,B4,.5 몰,A4,.5 라,G4,1 도,E4,1 돼,A4,1.5 -,.5 내,F#4,.5 일,A4,.5 또,D5,.5 만,D5,.5 나,E5,1 요,B4,5 -,2` },
  { name: '기타 등등', txt: '빠두비 두바 뚜바두비/빠두요 호오/땅가당 가당고 멍멍바루/기타 등등 응/빠두비 두바요 따다라 다두/예이에~', ch: 'G G C D G Em Am D C D G G', swing: 0.12, vib: 0.7, sing: `-,1 빠,D4,.5 두,G4,.5 비,B4,1 두,A4,.5 바,G4,.5 뚜,B4,1 바,A4,.5 두,G4,.5 비,E4,1 -,1
    빠,E4,.5 두,G4,.5 요,A4,1 호,C5,3 오,A4,2 -,1 땅,B4,.5 가,B4,.5 당,D5,1 가,B4,.5 당,A4,.5 고,G4,1 멍,B4,.5 멍,A4,.5 바,G4,1 루,E4,1 -,1
    기,C4,.5 타,E4,.5 등,A4,1 등,C5,3 응,A4,2 -,1 빠,E4,.5 두,G4,.5 비,C5,1 두,B4,.5 바,C5,.5 요,D5,1 따,A4,.5 다,B4,.5 라,C5,.5 다,A4,.5 두,F#4,1 -,1 예,G4,.5 이,A4,.5 에,B4,5 -,2` },
  { name: '배고픈 발라드', txt: '우루루 베무/사라무 에이/보리누메라 누마니/호빠앙 우우/배고파요 진짜루/우우우~', ch: 'Am Em F C Am Em F E7 F G Am Am', swing: 0, vib: 1.5, sing: `-,2 우,A4,1 루,C5,1 루,B4,1.5 베,G4,.5 무,E4,1 -,1
    사,F4,.5 라,A4,.5 무,C5,1 에,C5,3 이,G4,2 -,1 보,A4,1 리,B4,.5 누,C5,.5 메,D5,1 라,C5,1 누,B4,1 마,G4,1 니,E4,1 -,1
    호,F4,.5 빠,A4,.5 앙,C5,1 우,B4,3 우,G#4,2 -,1 배,A4,1 고,C5,1 파,A4,1 요,F4,1 진,G4,1 짜,B4,1 루,D5,1 -,1 우,C5,3 우,B4,1 우,A4,2 -,2` },
];
const when = (b, sw) => { const f = b - floor(b); return (b + (f > 0.4 && f < 0.6 ? sw : 0)) * BEAT; };
export function notesOf(i) { // → [{ c 글자, m 음, t 시작 초, d 길이 초 }]
  const s = SONGS[i], out = []; let b = 0; for (const w of s.sing.trim().split(/\s+/)) { const [c, p, l] = w.split(','); if (c === '-') { b += +p; continue; } const t = when(b, s.swing); b += +l; out.push({ c, m: midi(p), t, d: when(b, s.swing) - t }); } out.beats = b; return out;
}
// 지금 부르는 가사 한 줄 (말풍선) : 쉼표 사이가 한 줄
const lines = SONGS.map((S, i) => { const L = []; for (const n of notesOf(i)) { const p = L.at(-1); if (!p || n.t - p.end > 0.05) L.push({ t: n.t, end: n.t + n.d }); else p.end = n.t + n.d; } return S.txt.split('/').map((t, k) => ({ ...L[k], s: t })); });
export const lyricAt = (i, u) => lines[i].find((l) => u > l.t - 0.15 && u < l.end + 0.2)?.s || '';
// ── 목소리: 성대 소리(낮은 남자 목 + 숨소리)를 입 모양(울림 다섯)에 통과시킴. 통기타 팝처럼 담백하고 살짝 허스키하게
//  또렷하게 들리는 비결 = 낮은 음(모음이 잘 갈림) · 자음은 박자보다 먼저, 모음이 박자에 딱 · 터지는 소리 앞은 잠깐 조용히 · 자음마다 입 모양이 미끄러짐 · 노래하는 동안 기타를 낮춤
const DOWN = 12; // 악보보다 한 옥타브 낮게 부름
export const V = { a: [780, 1300, 2550], eo: [600, 960, 2550], o: [430, 760, 2450], u: [340, 830, 2350], eu: [370, 1380, 2400], i: [290, 2200, 2950], e: [520, 1850, 2600] };
const MED = [['a'], ['e'], ['i', 'a'], ['i', 'e'], ['eo'], ['e'], ['i', 'eo'], ['i', 'e'], ['o'], ['u', 'a'], ['u', 'e'], ['u', 'e'], ['i', 'o'], ['u'], ['u', 'eo'], ['u', 'e'], ['u', 'i'], ['i', 'u'], ['eu'], ['eu', 'i'], ['i']]; // 가운뎃소리 21개
// 첫소리 19개: [조용한 초, 바람 초, 바람 크기, 바람 높이, 입 모양이 미끄러져 나오는 둘째 울림(0 = 없음), 콧소리 초]
const INI = [[0.045, 0.022, 0.8, 1900, 2000, 0], [0.06, 0.012, 1, 2000, 2000, 0], [0, 0, 0, 0, 1650, 0.075], [0.045, 0.014, 0.6, 2700, 1750, 0], [0.06, 0.01, 0.7, 2800, 1750, 0], [0.012, 0, 0, 0, 1500, 0], [0, 0, 0, 0, 850, 0.075], [0.045, 0.015, 0.7, 1000, 800, 0], [0.06, 0.01, 0.9, 1100, 800, 0], [0.01, 0.07, 0.2, 3900, 1700, 0], [0.015, 0.08, 0.26, 4000, 1700, 0], [0, 0, 0, 0, 0, 0], [0.04, 0.03, 0.34, 3200, 1900, 0], [0.06, 0.02, 0.42, 3300, 1900, 0], [0.045, 0.055, 0.34, 3300, 1900, 0], [0.045, 0.06, 0.7, 1900, 2000, 0], [0.045, 0.045, 0.45, 2800, 1750, 0], [0.045, 0.055, 0.6, 1100, 800, 0], [0, 0.07, 0.4, 1500, 0, 0]];
export const ease = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); };
export const syl = (c) => { const q = c.charCodeAt(0) - 0xac00; return { k: INI[floor(q / 588)], r: floor(q / 588) === 5, med: MED[floor((q % 588) / 28)], nasal: [4, 16, 21].includes(q % 28), stop: [1, 7, 17, 19].includes(q % 28), el: q % 28 === 8 }; };
export const lead = (c) => { const { k } = syl(c); return k[0] + k[1] + k[5]; }; // 모음 앞에 필요한 초
function* voice(out, n, next, vib, rnd) {
  const { k: [gap, air, amp, tone, locus, nose], r, med, nasal, stop, el } = syl(n.c), A = V[med[0]], B = V[med.at(-1)], f0 = hz(n.m - DOWN), long = n.d > 1, touch = next && next.t - n.t - n.d < 0.02;
  const end = n.d - (touch ? lead(next.c) + (syl(next.c).k[5] || syl(next.c).r ? -0.02 : syl(next.c).k[4] ? 0 : 0.012) : 0.03) - (stop ? 0.05 : 0), from = -nose, N0 = floor((end - from) * SR), on = floor((n.t + from) * SR);
  if (air) { let y = 0, y2 = 0; const w = 2 * sin(PI * min(0.3, tone / SR)), M = floor(air * SR), t0 = floor((n.t - air) * SR); for (let j = 0; j < M; j++) { const x = rnd() * 2 - 1, u = j / M; y += w * y2; y2 += w * (x - y - 0.55 * y2); if (t0 + j >= 0) out[t0 + j] += y2 * amp * 0.34 * (air < 0.03 ? exp(-u * 2.2) : sin(PI * min(1, 0.12 + u * 0.88))) * min(1, j / 20); } }
  const c1 = new Float64Array(5), c2 = new Float64Array(5), g = new Float64Array(5), z1 = new Float64Array(5), z2 = new Float64Array(5); let ph = 0, vp = 0, hp = 0, air1 = 0;
  for (let j = 0; j < N0; j++) {
    const i = on + j; if (i >= out.length) break; if (i < 0) continue; if (j % 3000 === 0) yield; const s = from + j / SR, left = end - s;
    if (j % 48 === 0) { // 입 모양은 2ms마다
      const gl = med.length > 1 ? ease((s - 0.02) / 0.1) : 1, go = locus ? ease(s / 0.05) : 1, hum = max(nose ? 1 - ease((s + 0.012) / 0.02) : 0, nasal ? ease((0.13 - left) / 0.05) : 0);
      for (let q = 0; q < 5; q++) {
        let f = q < 3 ? A[q] + (B[q] - A[q]) * gl : [0, 0, 0, 3500, 4300][q], bw = [75, 95, 140, 220, 300][q]; if (q === 1 && locus) f = locus + (f - locus) * (0.35 + 0.65 * go); if (q === 0) f *= 0.62 + 0.38 * (locus ? ease((s + 0.01) / 0.035) : 1);
        if (el) f += ([360, 1500, 2800, 3500, 4300][q] - f) * ease((0.11 - left) / 0.06); // ㄹ 받침
        if (hum) { f += ([260, 1150, 2300, 3300, 4200][q] - f) * hum; bw += [30, 260, 300, 400, 500][q] * hum; }
        const e = exp((-PI * bw) / SR); c2[q] = -e * e; c1[q] = 2 * e * cos((2 * PI * f) / SR); g[q] = 1 - c1[q] - c2[q];
      }
      hp = (1 - 0.45 * hum) * (r ? 1 - 0.8 * max(0, 1 - Math.abs(s - 0.012) / 0.014) : 1);
    }
    vp += (2 * PI * 5.1) / SR; const semi = -0.9 * exp(-max(0, s) / 0.045) + 0.2 * vib * sin(vp) * ease((s - 0.45) / 0.4) - (long ? 0.8 * ease((0.09 - left) / 0.09) : 0); ph += (f0 * pow(2, semi / 12)) / SR; if (ph >= 1) ph -= 1;
    const op = ph < 0.62 ? ph / 0.62 : 0, flow = op ? op * (2 - 3 * op) * 1.35 : 0, w = rnd() * 2 - 1, breath = air1 * (0.05 + 0.07 * (op ? op * (1 - op) * 4 : 0)) * (1 + (long ? 1.2 * ease((0.35 - left) / 0.35) : 0)); air1 += 0.42 * (w - air1); // 성대가 열린 동안 숨이 샘 = 허스키
    let y = flow + breath; for (let q = 0; q < 5; q++) { const o = g[q] * y + c1[q] * z1[q] + c2[q] * z2[q]; z2[q] = z1[q]; z1[q] = o; y = o; }
    out[i] += y * 0.5 * hp * min(1, (s - from) / (nose ? 0.02 : 0.01)) * ease(left / (long ? 0.13 : 0.022)) * (long ? 1 - 0.3 * ease(s / n.d) : 1);
  }
}
// ── 통기타: 줄을 튕긴 소리 (카플러스-스트롱)
function pluck(out, m, t, v, rnd, len = 1.5) {
  const f = hz(m), P = SR / f - 0.5, n = floor(P) + 2, buf = new Float32Array(n), a = floor(P), b = P - a; let lp = 0; for (let j = 0; j < n; j++) { lp += 0.42 * (rnd() * 2 - 1 - lp); buf[j] = lp; } const mid = floor(n * 0.2), raw = buf.slice(); for (let j = 0; j < n; j++) buf[j] = raw[j] - 0.8 * raw[(j + mid) % n];
  const g = pow(0.001, 1 / (f * (m < 52 ? 3.2 : 2.1))), t0 = floor(t * SR), L = floor(len * SR); let w = 0, prev = 0;
  for (let j = 0; j < L && t0 + j < out.length; j++) { const r1 = buf[(w - a + n * 2) % n], r2 = buf[(w - a - 1 + n * 2) % n], x = r1 + (r2 - r1) * b, y = j < n ? buf[w] : g * 0.5 * (x + prev); prev = x; buf[w] = y; w = (w + 1) % n; out[t0 + j] += y * v * min(1, (L - j) / (0.08 * SR)); }
}
// 굽기: 조금씩 쉬어 가며 계산하는 발전기 → 마지막에 소리(Float32Array) 하나
export function* bake(i, part = 'all') {
  let sd = 77 + i * 991; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }, s = SONGS[i], G = new Float32Array(floor(SONG_S * SR)), O = new Float32Array(G.length), ch = s.ch.split(' ').map((c) => CH[c].split(' ').map(midi));
  if (part !== 'voice') for (let bar = 0; bar < 12; bar++) {
    const [b1, b2, x, y, z] = ch[bar], P = bar === 11 ? [[0, b1, 0.5], [0.06, z, 0.36], [0.12, y, 0.36], [0.18, x, 0.4]] : s.drive ? [[0, b1, 0.52], [0.5, y, 0.26], [0.52, x, 0.24], [1, z, 0.34], [1.02, y, 0.32], [1.04, x, 0.32], [1.5, b1, 0.36], [2, x, 0.26], [2.25, y, 0.24], [2.5, b2, 0.42], [3, z, 0.34], [3.02, y, 0.32], [3.04, x, 0.32], [3.5, y, 0.28], [3.52, x, 0.26]] : [[0, b1, 0.5], [0.5, z, 0.26], [1, y, 0.32], [1.02, x, 0.3], [1.5, z, 0.24], [2, b2, 0.44], [2.5, y, 0.26], [3, z, 0.3], [3.02, x, 0.32], [3.5, y, 0.24]];
    for (const [b, m, v] of P) { pluck(G, m, when(bar * 4 + b, s.swing) + 0.01, v * (0.9 + rnd() * 0.2), rnd, bar === 11 ? 2.3 : m < 52 ? 1.5 : 1.1); yield; }
    // 기타 통을 북처럼: 첫·셋째 박 둥, 둘째·넷째 박 톡(쉭 소리 없이) (혼자서 밴드처럼)
    if (bar < 11) for (const b of [0, 1, 2, 3]) { const t0 = floor(when(bar * 4 + b, 0) * SR); let w = 0, w2 = 0; for (let j = 0; j < 1900; j++) { const x = rnd() * 2 - 1; w += 0.5 * (x - w); G[t0 + j] += b % 2 ? (w2 += 0.3 * (w - w2)) * 0.3 * exp(-j / 200) + 0.16 * sin(j * 0.055) * exp(-j / 220) : 0.34 * sin(j * 0.024 * (1 + 0.5 * exp(-j / 200))) * exp(-j / 480); } yield; }
  }
  if (part !== 'guitar') { const L = notesOf(i); for (let k = 0; k < L.length; k++) { yield* voice(O, L[k], L[k + 1], s.vib, rnd); yield; } }
  let vp = 0.001; for (let j = 0, a = 0, b = 0, l1 = 0, l2 = 0; j < O.length; j++) { const x = O[j]; a += 0.28 * (x - a); b += 0.03 * (x - b); l1 += 0.66 * (x + 0.9 * (x - a) - 0.5 * b - l1); l2 += 0.66 * (l1 - l2); O[j] = l2; vp = max(vp, Math.abs(O[j])); if (j % 20000 === 0) yield; } // 또렷하게: 가운데 소리를 올리고 웅웅거림과 쉭쉭거림(치찰음)을 줄임
  const even = (x) => tanh((x / vp) * 2.6) * 0.62; let duck = 0;
  const d = floor(0.11 * SR), d2 = floor(0.173 * SR); for (let j = 0; j < O.length; j++) { O[j] = even(O[j]); duck += (Math.abs(O[j]) > duck ? 0.01 : 0.00012) * (Math.abs(O[j]) - duck); O[j] += G[j] * 0.5 * (1 - min(0.55, duck * 1.3)); if (part === 'all') O[j] += (j > d ? O[j - d] * 0.1 : 0) + (j > d2 ? O[j - d2] * 0.07 : 0); if (j % 20000 === 0) yield; }
  let pk = 0; for (let j = 0; j < O.length; j++) { pk = max(pk, Math.abs(O[j])); if (j % 40000 === 0) yield; } for (let j = 0; j < O.length; j++) { O[j] = tanh((O[j] / (pk || 1)) * 1.5) * 0.85 * min(1, (O.length - j) / 4800); if (j % 20000 === 0) yield; } return O;
}
// ── 틀기: bus() = { ctx, out } | null. 매 프레임 play(곡, 몇 초째, 크기 0~1, 왼쪽 −1 ~ 오른쪽 1) 또는 rest()
export function createSinger(bus) {
  const bufs = [], raw = []; let job = null, src = null, g = null, pan = null, cur = -1, t0 = 0;
  const cut = () => { if (!src) return; const c = g.context; g.gain.setTargetAtTime(0, c.currentTime, 0.06); src.stop(c.currentTime + 0.35); src = null; cur = -1; };
  // 한 번에 4ms씩(느린 PC는 시간의 15%까지), 화면 그리기 사이사이에 구움. 한 번에 한 곡, 구운 것은 남겨 둠
  let was = 0; function work() { const t = performance.now(), ms = min(30, max(4, (t - was) * 0.15)); was = t; while (performance.now() - t < ms) { const r = job.it.next(); if (r.done) { raw[job.i] = r.value; job = null; return; } } setTimeout(work, 8); }
  const want = (i) => { if (!raw[i] && !job) { job = { i, it: bake(i) }; was = performance.now(); setTimeout(work, 0); } };
  function ready(i, B) { if (bufs[i]) return bufs[i]; if (!raw[i]) { want(i); return null; } const b = B.ctx.createBuffer(1, raw[i].length, SR); b.copyToChannel(raw[i], 0); raw[i] = true; return (bufs[i] = b); }
  return {
    get on() { return cur; }, get ready() { return raw.map((b) => !!b); }, get level() { return g?.gain.value ?? 0; },
    prep: want,
    play(i, u, vol, side = 0) {
      const B = bus(); if (!B || B.ctx.state !== 'running' || vol <= 0.005 || u >= SONG_S - 0.1) { cut(); return; } const b = ready(i, B); if (!b) return; const c = B.ctx;
      if (cur !== i || Math.abs(c.currentTime - t0 - u) > 0.25) { cut(); src = c.createBufferSource(); src.buffer = b; g = c.createGain(); g.gain.value = 0; pan = c.createStereoPanner(); src.connect(g).connect(pan).connect(B.out); src.start(c.currentTime, max(0, u)); t0 = c.currentTime - u; cur = i; const me = src; me.onended = () => { if (src === me) { src = null; } }; }
      if (src) { g.gain.setTargetAtTime(vol, c.currentTime, 0.08); pan.pan.setTargetAtTime(side, c.currentTime, 0.1); }
    },
    rest: cut,
  };
}

// 🎸 기타등등의 노래 (docs/dev/residents.md 7-4): 파일 없이 코드로 만든 통기타 + 글자마다 짧게 끊어 부르는 아무말 노래. 숫자 계산만(three·소리 장치 없음) → 점검 스크립트에서도 그대로 씀
//  한 곡 = 12마디 48박 = 23.6초(공연 동작 a 한 번 24초). 박자는 기타 치는 손(moves.js sin(t·6.4) = 두 박), 길게 뽑는 음은 뒤로 젖히는 때(4.6~7.4초마다)에 맞춤
const { sin, cos, PI, exp, floor, min, max, pow, tanh } = Math;
export const SR = 24000, BEAT = PI / 6.4, SONG_S = 48 * BEAT + 0.4;
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = (s) => N[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s.at(-1) + 1), hz = (m) => 440 * pow(2, (m - 69) / 12);
// 코드: [낮은 음, 다섯째 낮은 음, 위 세 줄]
const CH = { C: 'C3 G2 E4 C4 G3', Am: 'A2 E3 E4 C4 A3', Am7: 'A2 E3 E4 C4 G3', Dm7: 'D3 A2 F4 C4 A3', F: 'F2 C3 F4 C4 A3', G: 'G2 D3 G4 B3 G3', G7: 'G2 D3 F4 B3 G3', D: 'D3 A2 F#4 D4 A3', Em: 'E2 B2 G4 B3 G3', E7: 'E2 B2 D4 B3 G#3' };
// 노래: 글자,음,박 · '-,박' = 쉼 · swing = 뒤 박을 늦추는 만큼
export const SONGS = [
  { name: '나비보베', ch: 'C Am7 Dm7 G7 C Am7 F G7 F G7 C C', swing: 0, vib: 1, sing: `-,2 나,E4,.5 비,G4,.5 보,A4,1 베,G4,1 따,E4,.5 우,D4,.5 라,C4,1 -,1
    나,D4,.5 비,F4,.5 두,A4,1 라,C5,3 아,B4,2 -,1 나,E4,.5 비,G4,.5 보,C5,1 베,B4,.5 따,A4,.5 우,G4,1 메,A4,1 루,G4,.5 두,E4,.5 와,C4,1.5 -,.5
    도,F4,.5 레,A4,.5 미,C5,1 야,D5,4 아,B4,1 -,1 나,A4,.5 비,A4,.5 보,C5,1 베,A4,1 따,F4,1 우,G4,1 루,A4,.5 바,B4,.5 디,D5,1 -,1 다,C5,6 -,2` },
  { name: '기타 등등', ch: 'G G C D G Em Am D C D G G', swing: 0.12, vib: 0.7, sing: `-,1 빠,D4,.5 두,G4,.5 비,B4,1 두,A4,.5 바,G4,.5 뚜,B4,1 바,A4,.5 두,G4,.5 비,E4,1 -,1
    빠,E4,.5 두,G4,.5 요,A4,1 호,C5,3 오,A4,2 -,1 땅,B4,.5 가,B4,.5 당,D5,1 가,B4,.5 당,A4,.5 고,G4,1 멍,B4,.5 멍,A4,.5 바,G4,1 루,E4,1 -,1
    기,C4,.5 타,E4,.5 등,A4,1 등,C5,3 응,A4,2 -,1 빠,E4,.5 두,G4,.5 비,C5,1 두,B4,.5 바,C5,.5 요,D5,1 따,A4,.5 다,B4,.5 라,C5,.5 다,A4,.5 두,F#4,1 -,1 예,G4,.5 이,A4,.5 에,B4,5 -,2` },
  { name: '배고픈 발라드', ch: 'Am Em F C Am Em F E7 F G Am Am', swing: 0, vib: 1.5, sing: `-,2 우,A4,1 루,C5,1 루,B4,1.5 베,G4,.5 무,E4,1 -,1
    사,F4,.5 라,A4,.5 무,C5,1 에,C5,3 이,G4,2 -,1 보,A4,1 리,B4,.5 누,C5,.5 메,D5,1 라,C5,1 누,B4,1 마,G4,1 니,E4,1 -,1
    호,F4,.5 빠,A4,.5 앙,C5,1 우,B4,3 우,G#4,2 -,1 배,A4,1 고,C5,1 파,A4,1 요,F4,1 진,G4,1 짜,B4,1 루,D5,1 -,1 우,C5,3 우,B4,1 우,A4,2 -,2` },
];
const when = (b, sw) => { const f = b - floor(b); return (b + (f > 0.4 && f < 0.6 ? sw : 0)) * BEAT; };
export function notesOf(i) { // → [{ c 글자, m 음, t 시작 초, d 길이 초 }]
  const s = SONGS[i], out = []; let b = 0; for (const w of s.sing.trim().split(/\s+/)) { const [c, p, l] = w.split(','); if (c === '-') { b += +p; continue; } const t = when(b, s.swing); b += +l; out.push({ c, m: midi(p), t, d: when(b, s.swing) - t }); } out.beats = b; return out;
}
// ── 목소리: 배음을 더해 만들고, 글자의 모음대로 입 모양(울림 셋)을 입힘. 높고 짧게 = 귀여운 아무말
const V = { a: [880, 1450, 2900], eo: [640, 1080, 2800], o: [470, 830, 2700], u: [370, 900, 2500], eu: [400, 1450, 2600], i: [320, 2450, 3200], e: [560, 2000, 2850] };
const MED = [['a'], ['e'], ['i', 'a'], ['i', 'e'], ['eo'], ['e'], ['i', 'eo'], ['i', 'e'], ['o'], ['u', 'a'], ['u', 'e'], ['u', 'e'], ['i', 'o'], ['u'], ['u', 'eo'], ['u', 'e'], ['u', 'i'], ['i', 'u'], ['eu'], ['eu', 'i'], ['i']]; // 가운뎃소리 21개
const INI = ['k', 'kk', 'n', 't', 'tt', 'r', 'm', 'p', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'kh', 'th', 'ph', 'h']; // 첫소리 19개
const STOP = { k: [0.02, 0.35, 1500], kk: [0.035, 0.5, 1700], t: [0.018, 0.4, 2800], tt: [0.035, 0.55, 3200], p: [0.02, 0.3, 700], pp: [0.035, 0.45, 800], s: [0.06, 0.4, 5200], ss: [0.07, 0.5, 5600], j: [0.03, 0.45, 3600], jj: [0.04, 0.55, 4000], ch: [0.055, 0.5, 4000], kh: [0.045, 0.45, 1700], th: [0.045, 0.5, 3200], ph: [0.045, 0.35, 900], h: [0.05, 0.22, 1400] }; // 바람 소리 [초, 크기, 높이]
const ease = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); };
function* voice(out, n, vib, rnd) {
  const q = n.c.charCodeAt(0) - 0xac00, ini = INI[floor(q / 588)], med = MED[floor((q % 588) / 28)], nasal = [4, 16, 21].includes(q % 28), A = V[med[0]], B = V[med.at(-1)], st = STOP[ini], soft = ini === 'n' || ini === 'm';
  const t0 = floor(n.t * SR), on = st ? st[0] : 0, L = floor(max(0.1, n.d * (n.d > 1 ? 0.97 : 0.84)) * SR), f0 = hz(n.m), H = min(14, floor(4600 / f0)), ph = new Float32Array(H + 1), am = new Float32Array(H + 1);
  if (st) { let y = 0, y2 = 0; const w = 2 * sin(PI * min(0.16, st[2] / SR)), M = floor(on * SR); for (let j = 0; j < M; j++) { const x = rnd() * 2 - 1; y += w * y2; y2 += w * (x - y - 0.7 * y2); const at = t0 + j; if (at < out.length) out[at] += y2 * st[1] * 0.22 * sin((PI * (j + 1)) / M); } }
  const from = floor(on * SR * 0.7), sc = ini === 'r' ? -0.9 : soft ? -0.5 : -0.35; let vp = 0;
  for (let j = from; j < L; j++) {
    const s = (j - from) / SR, left = (L - j) / SR, i = t0 + j; if (i >= out.length) break; if (j % 3000 === 0) yield;
    if ((j - from) % 48 === 0) { // 입 모양·크기는 2ms마다
      const g = med.length > 1 ? ease(s / 0.11) : 1, tail = nasal ? ease((0.14 - left) / 0.07) : 0, hum = max(soft ? 1 - ease((s - 0.035) / 0.03) : 0, tail), dip = ini === 'r' ? 1 - 0.75 * max(0, 1 - Math.abs(s - 0.025) / 0.02) : 1;
      for (let h = 1; h <= H; h++) {
        const f = f0 * h; let a = 0.05; for (let k = 0; k < 3; k++) { const c = A[k] + (B[k] - A[k]) * g, bw = [110, 150, 230][k], d = (f - c) / bw; a += [1, 0.62, 0.3][k] / (1 + d * d); }
        const m = (h === 1 ? 0.5 : 0.1 / h); am[h] = (a * (1 - hum) + m * hum) * dip / pow(h, 0.35);
      }
    }
    vp += (2 * PI * 5.6) / SR; const p = pow(2, (sc * exp(-s / 0.03) + 0.28 * vib * sin(vp) * ease((s - 0.3) / 0.35) - 0.5 * ease((0.05 - left) / 0.05) * (n.d > 1 ? 1 : 0)) / 12), step = (2 * PI * f0 * p) / SR;
    let y = 0; for (let h = 1; h <= H; h++) { ph[h] += step * h; if (ph[h] > 2 * PI) ph[h] -= 2 * PI; y += am[h] * sin(ph[h]); }
    out[i] += y * 0.2 * min(1, s / 0.012) * ease(left / (n.d > 1 ? 0.12 : 0.03)) * (n.d > 1 ? 1 - 0.25 * ease(s / n.d) : 1);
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
    const [b1, b2, x, y, z] = ch[bar], P = bar === 11 ? [[0, b1, 0.5], [0.06, z, 0.36], [0.12, y, 0.36], [0.18, x, 0.4]] : [[0, b1, 0.5], [0.5, z, 0.26], [1, y, 0.32], [1.02, x, 0.3], [1.5, z, 0.24], [2, b2, 0.44], [2.5, y, 0.26], [3, z, 0.3], [3.02, x, 0.32], [3.5, y, 0.24]];
    for (const [b, m, v] of P) { pluck(G, m, when(bar * 4 + b, s.swing) + 0.01, v * (0.9 + rnd() * 0.2), rnd, bar === 11 ? 2.3 : m < 52 ? 1.5 : 1.1); yield; }
    if (bar < 11) for (const b of [1, 3]) { const t0 = floor(when(bar * 4 + b, 0) * SR); for (let j = 0; j < 900; j++) G[t0 + j] += 0.1 * sin(j * 0.03) * exp(-j / 190); } // 통을 톡
  }
  if (part !== 'guitar') for (const n of notesOf(i)) { yield* voice(O, n, s.vib, rnd); yield; }
  const d = floor(0.11 * SR), d2 = floor(0.173 * SR); for (let j = 0; j < O.length; j++) { O[j] += G[j] * 0.62; if (part === 'all') O[j] += (j > d ? O[j - d] * 0.1 : 0) + (j > d2 ? O[j - d2] * 0.07 : 0); if (j % 20000 === 0) yield; }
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

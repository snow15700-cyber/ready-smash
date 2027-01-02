// 🤠 총소리 파일 만들기: node scripts/gunshot.cjs → src/sounds/gun-a·b·c.mp3 (ffmpeg 필요)
// 실제 총성의 순서대로 겹침: 충격파(1~2ms) → 화약 가스 잡음(높은 소리부터 빨리 죽음) → 낮은 '쿵' → 마이크가 눌리는 찌그러짐 → 바닥·벽에 튕긴 소리 → 멀리 퍼지는 메아리
const fs = require('fs'), { execFileSync } = require('child_process'), SR = 44100;
const KIND = {
  a: { seed: 7, T: 0.0016, crack: 0.9, gas: 1.25, gasLen: 0.05, top: 11000, mid: 0.95, boom: 0.85, boomLen: 0.062, f0: 64, drive: 3.4, early: 0.5, tail: 0.2, room: 0.84, damp: 0.42, len: 1.5 }, // 묵직한 대구경, 넓은 벌판
  b: { seed: 21, T: 0.0009, crack: 1.5, gas: 1.1, gasLen: 0.03, top: 15000, mid: 0.7, boom: 0.6, boomLen: 0.06, f0: 88, drive: 2.8, early: 0.42, tail: 0.14, room: 0.8, damp: 0.25, len: 1.2 }, // 날카롭게 찢어지는
  c: { seed: 42, T: 0.0021, crack: 0.5, gas: 1.1, gasLen: 0.04, top: 6500, mid: 1.1, boom: 0.9, boomLen: 0.055, f0: 74, drive: 2.6, early: 0.3, tail: 0.07, room: 0.7, damp: 0.5, len: 0.8 }, // 짧고 둔탁한
};
function make(o) {
  let s = o.seed * 7919; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; };
  const N = Math.round(o.len * SR), dry = new Float64Array(N), pre = 0.004, st = { g: 0, g2: 0, h: 0, b1: 0, b2: 0, m1: 0, m2: 0 }, k1 = (f) => 1 - Math.exp(-2 * Math.PI * f / SR);
  const wave = (t, T) => (t < 0 ? 0 : (1 - t / T) * Math.exp(-t / T)); // 충격파(프리들랜더 파형)
  for (let i = 0; i < N; i++) {
    const t = i / SR - pre; if (t < 0) continue;
    const n = rnd(), n2 = rnd(), on = 1 - Math.exp(-t / 0.00025);
    const fc = 380 + o.top * Math.exp(-t / (o.gasLen * 0.55)), a = k1(Math.min(18000, fc)); st.g += a * (n - st.g); st.g2 += a * (st.g - st.g2);
    const gas = st.g2 * (Math.exp(-t / (o.gasLen * 0.28)) + 0.34 * Math.exp(-t / o.gasLen) + 0.07 * Math.exp(-t / (o.gasLen * 3.4))) * on * (1 + 0.35 * Math.sin(t * 910 + 3 * st.b1));
    st.h += k1(3200) * (n2 - st.h); const hiss = (n2 - st.h) * (Math.exp(-t / 0.0035) + 0.16 * Math.exp(-t / 0.02)) * on;
    const fm = 2 * Math.sin(Math.PI * 620 / SR); st.m1 += fm * st.m2; st.m2 += fm * (n - st.m1 - 0.9 * st.m2); const mid = st.m2 * Math.exp(-t / (o.gasLen * 0.8));
    const fb = 2 * Math.sin(Math.PI * o.f0 * 1.5 / SR); st.b1 += fb * st.b2; st.b2 += fb * (n2 - st.b1 - 0.55 * st.b2);
    const thump = Math.sin(2 * Math.PI * (o.f0 * t + o.f0 * 0.022 * (1 - Math.exp(-t / 0.016)))) * Math.exp(-t / o.boomLen) * (1 - Math.exp(-t / 0.002));
    const x = 2.2 * (wave(t, o.T) - 0.55 * wave(t - 0.0031, o.T * 1.3)) + 1.9 * o.gas * gas + 1.1 * o.crack * hiss + 0.8 * o.mid * mid + o.boom * (0.75 * thump + 2.4 * st.b1 * Math.exp(-t / o.boomLen));
    dry[i] = Math.tanh(x * o.drive) / 1.02;
  }
  // 바닥·벽에서 튕긴 소리: 늦을수록 먹먹하게
  const wet = new Float64Array(N);
  for (let r = 0; r < 11; r++) { const d = Math.round((0.007 + 0.0105 * r + 0.006 * Math.abs(rnd())) * SR), g = o.early * 0.62 ** (r * 0.62) * (rnd() > 0 ? 1 : -1), a = k1(5200 / (1 + r * 0.45)); let y = 0; for (let i = d; i < N; i++) { y += a * (dry[i - d] - y); wet[i] += y * g; } }
  // 퍼지는 메아리(되먹임 지연 8개 + 번짐 3개)
  let t = new Float64Array(N);
  for (const d of [1687, 1601, 2053, 2251, 2399, 2677, 2903, 3167]) { const b = new Float64Array(d); let lp = 0; for (let i = 0, j = 0; i < N; i++) { const y = b[j]; lp += (1 - o.damp) * (y - lp); b[j] = (dry[i] * 0.5 + wet[i]) * 0.5 + lp * o.room; t[i] += y; j = (j + 1) % d; } }
  for (const d of [556, 441, 149]) { const b = new Float64Array(d), q = new Float64Array(N); for (let i = 0, j = 0; i < N; i++) { const y = b[j], v = t[i] + y * 0.5; b[j] = v; q[i] = y - 0.5 * v; j = (j + 1) % d; } t = q; }
  let hp = 0, top = 0; const out = new Float64Array(N);
  for (let i = 0; i < N; i++) { const v = dry[i] + wet[i] + o.tail * t[i]; hp += k1(28) * (v - hp); out[i] = (v - hp) * Math.min(1, (N - i) / (0.25 * SR)) ; top = Math.max(top, Math.abs(out[i])); }
  return out.map((v) => v / top * 0.95);
}
const wav = (x) => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; };
for (const [k, o] of Object.entries(KIND)) {
  const x = make(o), f = `${__dirname}/../src/sounds/gun-${k}`; fs.writeFileSync(f + '.wav', wav(x)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f + '.wav', '-b:a', '128k', f + '.mp3']); fs.unlinkSync(f + '.wav');
  const db = (a, b) => { let e = 0; const i0 = Math.round((a + 0.004) * SR), i1 = Math.min(x.length, Math.round((b + 0.004) * SR)); for (let i = i0; i < i1; i++) e += x[i] * x[i]; return (10 * Math.log10(e / (i1 - i0) + 1e-12)).toFixed(0); };
  const zc = (a, b) => { let c = 0; for (let i = Math.round(a * SR); i < b * SR; i++) if (x[i] * x[i - 1] < 0) c++; return Math.round(c / (b - a) / 2); };
  console.log(k, 'dB 0-10/10-30/30-80/80-200/200-400/400-700ms:', db(0, .01), db(.01, .03), db(.03, .08), db(.08, .2), db(.2, .4), db(.4, .7), '| 밝기Hz', zc(.005, .015), zc(.02, .05), zc(.1, .2));
}

// ☄️ 황금 건틀렛 소리 만들기: node scripts/gloveshot.cjs → src/sounds/glove.mp3(쿵) · glove-grip.mp3(쿠궁, 부술 때·깨어날 때) (ffmpeg 필요)
// 주먹으로 행성을 치는 느낌: 아주 낮은 '쿵'(높이가 뚝 떨어짐) + 노트북 스피커에서도 들리게 150~400Hz 몸통 + 속이 꽉 찬 바위의 먹먹한 울림 + 돌가루가 낮게 우르르 + 땅이 길게 웅. 쇠·가죽의 높은 소리는 없음
const fs = require('fs'), { execFileSync } = require('child_process'), SR = 44100, TAU = Math.PI * 2;
let seed = 4177; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; }, r01 = () => rnd() * 0.5 + 0.5;
const k1 = (f) => 1 - Math.exp(-TAU * f / SR);
function slap(out, at, amp, len, lo, hi) { let a = 0, b = 0; const i0 = Math.round(at * SR), A = k1(hi), B = k1(lo); for (let i = i0; i < Math.min(out.length, i0 + len * 9 * SR); i++) { const t = (i - i0) / SR; a += A * (rnd() - a); b += B * (a - b); out[i] += amp * (a - b) * (Math.exp(-t / (len * 0.3)) + 0.35 * Math.exp(-t / len)) * Math.min(1, t / 0.0003); } }
function thump(out, at, amp, f0, drop, len) { const i0 = Math.round(at * SR); let ph = 0; for (let i = i0; i < Math.min(out.length, i0 + len * 9 * SR); i++) { const t = (i - i0) / SR; ph += TAU * (f0 + drop * Math.exp(-t / 0.011)) / SR; out[i] += amp * Math.sin(ph) * Math.exp(-t / len) * Math.min(1, t / 0.0008); } }
function room(dry, early, tail, size) { // 가까운 벽 반사(늦을수록 먹먹) + 짧은 울림
  const N = dry.length, out = Float64Array.from(dry), wet = new Float64Array(N);
  for (let r = 0; r < 9; r++) { const d = Math.round((0.005 + 0.0083 * r + 0.005 * r01()) * size * SR), g = early * 0.7 ** r * (rnd() > 0 ? 1 : -1), a = k1(5000 / (1 + r * 0.5)); let y = 0; for (let i = d; i < N; i++) { y += a * (dry[i - d] - y); wet[i] += y * g; } }
  for (const d of [1423, 1601, 1867, 2053, 2251, 2399]) { const b = new Float64Array(d); let lp = 0; for (let i = 0, j = 0; i < N; i++) { const y = b[j]; lp += 0.5 * (y - lp); b[j] = (dry[i] + wet[i]) * 0.3 + lp * 0.74; out[i] += y * tail; j = (j + 1) % d; } }
  for (let i = 0; i < N; i++) out[i] += wet[i]; return out;
}
function done(x, drive) { let hp = 0, top = 0; const N = x.length, o = new Float64Array(N); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < N; i++) { const v = Math.tanh(x[i] / m * drive); hp += k1(28) * (v - hp); o[i] = (v - hp) * Math.min(1, (N - i) / (0.15 * SR)); top = Math.max(top, Math.abs(o[i])); } return o.map((v) => v / top * 0.95); }
// 바위 몸통: 높이가 안 맞는 낮은 울림 여럿, 빨리 죽어서 '텅'이 아니라 '툭'
function rock(out, at, amp, size) { for (const [f, a, d] of [[151, 1, 0.055], [212, 0.7, 0.042], [287, 0.5, 0.03], [391, 0.3, 0.02]]) thump(out, at, amp * a * (0.85 + 0.3 * r01()), f / size, 30, d * size); }
function boom(x, t, a, size) { // 한 번의 '쿵'
  thump(x, t, 1.25 * a, 47 / size, 88, 0.15 * size); thump(x, t, 0.75 * a, 92 / size, 70, 0.07 * size); rock(x, t, 0.5 * a, size);
  slap(x, t, 2.4 * a, 0.02, 60, 420); slap(x, t, 0.7 * a, 0.006, 200, 1300); // 부딪힘
  for (let i = 0; i < 26; i++) { const d = 0.03 + 0.4 * r01() ** 1.6; slap(x, t + d, 0.5 * a * (1 - d * 2) * r01(), 0.007 + 0.008 * r01(), 110, 620); } // 돌가루
  slap(x, t + 0.012, 0.8 * a, 0.2, 25, 130); // 땅울림
}
const KIND = {
  glove() { const x = new Float64Array(0.9 * SR); boom(x, 0.004, 1, 1); return done(room(x, 0.3, 0.07, 1.5), 2.1); },
  'glove-grip'() { const x = new Float64Array(1.1 * SR); boom(x, 0.004, 1, 1.08); boom(x, 0.135, 0.62, 1.25); return done(room(x, 0.3, 0.08, 1.7), 2.1); },
};
const wav = (x) => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; };
for (const [k, f] of Object.entries(KIND)) {
  const x = f(), p = `${__dirname}/../src/sounds/${k}`; fs.writeFileSync(p + '.wav', wav(x)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', p + '.wav', '-b:a', '112k', p + '.mp3']); fs.unlinkSync(p + '.wav');
  const db = (a, b) => { let e = 0; const i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let i = i0; i < i1; i++) e += x[i] * x[i]; return (10 * Math.log10(e / (i1 - i0) + 1e-12)).toFixed(0); };
  const band = (lo, hi) => { let a = 0, b = 0, e = 0; for (const v of x) { a += k1(hi) * (v - a); b += k1(lo) * (a - b); e += (a - b) ** 2; } return (10 * Math.log10(e / x.length + 1e-12)).toFixed(0); };
  console.log(k, 'dB 20-120/120-500/2000-8000Hz:', band(20, 120), band(120, 500), band(2000, 8000));
  console.log(k, 'dB 0-14/14-34/34-84/84-200/200-400ms:', db(0, .014), db(.014, .034), db(.034, .084), db(.084, .2), db(.2, .4), fs.statSync(p + '.mp3').size + 'B');
}

// ☄️ 황금 장갑 소리 만들기: node scripts/gloveshot.cjs → src/sounds/glove.mp3(치는 소리) · glove-grip.mp3(꽉 쥐는 소리) (ffmpeg 필요)
// 실제로 쇠판을 댄 가죽 장갑으로 칠 때의 순서대로 겹침: 가죽 '착'(잡음 12ms) → 손 무게의 낮은 '퍽' → 공이 눌렸다 펴지는 '톡' → 쇠판들이 저마다 다른 높이로 짧게 울리고 서로 부딪혀 달그락 → 바닥·벽 반사
const fs = require('fs'), { execFileSync } = require('child_process'), SR = 44100, TAU = Math.PI * 2;
let seed = 4177; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; }, r01 = () => rnd() * 0.5 + 0.5;
const k1 = (f) => 1 - Math.exp(-TAU * f / SR);
// 쇠판 하나 = 높이가 안 맞는 울림 여럿(높을수록 빨리 죽음). 가죽에 붙어 있어 종처럼 길게 안 울림
function plate(out, at, f0, amp, ring, n = 7) { for (let m = 0; m < n; m++) { const f = f0 * [1, 1.52, 2.19, 2.76, 3.61, 4.47, 5.4][m] * (1 + 0.03 * rnd()), a = amp * (0.55 + 0.45 * r01()) / (1 + m * 0.55), d = ring * (0.7 + 0.5 * r01()) / (1 + f / 2600), ph = r01() * TAU, i0 = Math.round(at * SR); if (f > 11000) continue; for (let i = i0; i < Math.min(out.length, i0 + d * 9 * SR); i++) { const t = (i - i0) / SR; out[i] += a * Math.sin(TAU * f * t + ph) * Math.exp(-t / d) * Math.min(1, t / 0.0004); } } }
function slap(out, at, amp, len, lo, hi) { let a = 0, b = 0; const i0 = Math.round(at * SR), A = k1(hi), B = k1(lo); for (let i = i0; i < Math.min(out.length, i0 + len * 9 * SR); i++) { const t = (i - i0) / SR; a += A * (rnd() - a); b += B * (a - b); out[i] += amp * (a - b) * (Math.exp(-t / (len * 0.3)) + 0.35 * Math.exp(-t / len)) * Math.min(1, t / 0.0003); } }
function thump(out, at, amp, f0, drop, len) { const i0 = Math.round(at * SR); let ph = 0; for (let i = i0; i < Math.min(out.length, i0 + len * 9 * SR); i++) { const t = (i - i0) / SR; ph += TAU * (f0 + drop * Math.exp(-t / 0.011)) / SR; out[i] += amp * Math.sin(ph) * Math.exp(-t / len) * Math.min(1, t / 0.0008); } }
function room(dry, early, tail, size) { // 가까운 벽 반사(늦을수록 먹먹) + 짧은 울림
  const N = dry.length, out = Float64Array.from(dry), wet = new Float64Array(N);
  for (let r = 0; r < 9; r++) { const d = Math.round((0.005 + 0.0083 * r + 0.005 * r01()) * size * SR), g = early * 0.7 ** r * (rnd() > 0 ? 1 : -1), a = k1(5000 / (1 + r * 0.5)); let y = 0; for (let i = d; i < N; i++) { y += a * (dry[i - d] - y); wet[i] += y * g; } }
  for (const d of [1423, 1601, 1867, 2053, 2251, 2399]) { const b = new Float64Array(d); let lp = 0; for (let i = 0, j = 0; i < N; i++) { const y = b[j]; lp += 0.5 * (y - lp); b[j] = (dry[i] + wet[i]) * 0.3 + lp * 0.74; out[i] += y * tail; j = (j + 1) % d; } }
  for (let i = 0; i < N; i++) out[i] += wet[i]; return out;
}
function done(x, drive) { let hp = 0, top = 0; const N = x.length, o = new Float64Array(N); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < N; i++) { const v = Math.tanh(x[i] / m * drive); hp += k1(35) * (v - hp); o[i] = (v - hp) * Math.min(1, (N - i) / (0.15 * SR)); top = Math.max(top, Math.abs(o[i])); } return o.map((v) => v / top * 0.95); }
const KIND = {
  glove() { const x = new Float64Array(0.9 * SR), t = 0.004; slap(x, t, 2.6, 0.013, 350, 4200); slap(x, t + 0.001, 0.9, 0.03, 120, 900); thump(x, t, 1.15, 92, 95, 0.042); thump(x, t, 0.35, 205, 60, 0.02); plate(x, t, 1060, 0.13, 0.012, 3); // 공
    plate(x, t + 0.0006, 610, 0.3, 0.085); plate(x, t + 0.0011, 940, 0.24, 0.07); plate(x, t + 0.0019, 1370, 0.15, 0.06, 5);
    for (const [d, f, a] of [[0.0075, 1810, 0.1], [0.013, 1240, 0.09], [0.019, 2260, 0.07], [0.029, 1640, 0.05], [0.041, 2050, 0.03]]) { plate(x, t + d, f, a, 0.035, 5); slap(x, t + d, a * 1.2, 0.003, 2500, 9000); } // 마디 판이 달그락
    return done(room(x, 0.34, 0.1, 1), 1.9); },
  'glove-grip'() { const x = new Float64Array(0.7 * SR), t = 0.004; // 손가락이 차례로 감기며 철커덕 → 꽉
    for (let i = 0; i < 46; i++) slap(x, t + 0.002 + i * 0.0021 + 0.0012 * r01(), 0.16 * (0.4 + 0.6 * r01()), 0.0022, 500, 2600); // 가죽이 뿌드득
    [[0, 1510, 0.2], [0.021, 1730, 0.22], [0.039, 1390, 0.24], [0.06, 1950, 0.22], [0.078, 1160, 0.3]].forEach(([d, f, a]) => { plate(x, t + d, f, a, 0.03, 6); slap(x, t + d, a * 2.2, 0.004, 1500, 8000); });
    slap(x, t + 0.1, 1.5, 0.014, 200, 2600); thump(x, t + 0.1, 0.85, 105, 70, 0.035); plate(x, t + 0.101, 690, 0.26, 0.06); return done(room(x, 0.3, 0.1, 0.9), 1.6); },
};
const wav = (x) => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; };
for (const [k, f] of Object.entries(KIND)) {
  const x = f(), p = `${__dirname}/../src/sounds/${k}`; fs.writeFileSync(p + '.wav', wav(x)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', p + '.wav', '-b:a', '112k', p + '.mp3']); fs.unlinkSync(p + '.wav');
  const db = (a, b) => { let e = 0; const i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let i = i0; i < i1; i++) e += x[i] * x[i]; return (10 * Math.log10(e / (i1 - i0) + 1e-12)).toFixed(0); };
  console.log(k, 'dB 0-14/14-34/34-84/84-200/200-400ms:', db(0, .014), db(.014, .034), db(.034, .084), db(.084, .2), db(.2, .4), fs.statSync(p + '.mp3').size + 'B');
}

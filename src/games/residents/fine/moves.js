// 🦴 허리가 휘는 동작 (docs/dev/residents.md 7-1, 뼈대 = src/motion/bend.js). 값의 뜻은 people.js MOVES와 같고 더해진 것:
// fwd + 앞으로 숙임 · side + 오른쪽 · tw + 왼쪽으로 비틂 · sq 웅크림(1 = 그대로) · gz 얼굴은 앞을 봄(0~1). 손·물건 자리는 가슴 기준이라 허리를 저절로 따라감
const { sin, cos, abs, max, min, PI } = Math, sm = (u) => { u = min(1, max(0, u)); return u * u * (3 - 2 * u); }, span = (t, a, b, e = 0.25) => sm((t - a) / e) * (1 - sm((t - b) / e));
const back = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; // 살짝 넘쳤다 돌아옴
const hit = (u, n, l) => { const k = (u % n) / l; return k < 1 ? sin(k * PI) : 0; }; // n초마다 l초 동안 반짝
export const FINE = {
  sleuth: {
    face: 'snoop',
    hold(o, t) { const b = sin(t * 1.5); o.fwd = 0.06 + b * 0.015; o.sq = 0.985 + b * 0.012; o.side = 0.05 * sin(t * 0.55); o.tw = 0.1 * sin(t * 0.55 + 0.7); o.R = [0.22, 0.93 + b * 0.006, -0.3]; o.pr = [-0.15, 0, 0.1]; o.L = [-0.235, 0.66, -0.13]; o.hy = -0.1 * sin(t * 0.55 + 0.7); },
    talk(o, t) { const k = sin(t * 2.3); o.fwd += 0.1 + 0.05 * sin(t * 4.6); o.side += 0.1 * k; o.tw += 0.16 * k; o.L = [-0.26, 0.9 + 0.05 * sin(t * 4.6), -0.24]; o.hz = -0.07 * k; o.hx = 0.05 + 0.04 * sin(t * 4.6); },
    wave(o, t) { const k = span(t, 0, 2.6, 0.25), s = sin(t * 13), d = k * span(t, 0.2, 1.1, 0.25); this.talk(o, t); o.tw *= 1 - k; o.hy = k * 0.3 * (span(t, 0.1, 0.6, 0.15) - span(t, 0.6, 1.1, 0.15)); o.fwd += k * (0.12 - o.fwd); o.sq -= d * 0.05; o.L = [o.L[0] + k * (-0.3 + 0.05 * s - o.L[0]), o.L[1] + k * (1.16 - o.L[1]), o.L[2] + k * (-0.22 - o.L[2])]; }, // 좌우를 살피고 작고 빠르게
    // 살금살금: 웅크리고 한 발씩 무게를 옮김 → 인기척에 벌떡, 허리를 비틀어 홱홱
    walk(o, t, ph) { const u = t % 4.4, st = span(u, 2.7, 4.2, 0.16), go = 1 - st, s = sin(ph), look = u < 3.45 ? 1 : -1; o.v = go * (0.45 + 0.85 * abs(cos(ph)));
      o.fwd = go * (0.5 + 0.07 * sin(ph * 2)) - st * 0.13; o.sq = 1 - go * (0.13 - 0.06 * abs(s)) + st * 0.03; o.side = go * s * 0.2 + st * look * -0.08; o.tw = go * cos(ph) * 0.16 + st * look * 0.62; o.rz = -go * s * 0.035; o.y = go * abs(s) * 0.022; o.hx = go * 0.36 + st * 0.05; o.hy = st * look * 0.42 + go * sin(t * 1.3) * 0.16; o.gz = 0.15;
      o.R = [0.21, 0.93 + go * s * 0.03, -0.3 - go * 0.02]; o.L = [-0.25 + st * 0.1, 0.8 + go * (0.06 - s * 0.05) + st * 0.16, -0.24 - go * cos(ph) * 0.05]; },
    // 허리를 푹 숙여 바닥을 훑고 → 코앞까지 → 벌떡 젖히며 "이거다!"
    a(o, t) { const u = t % 7, d = span(u, 0.25, 4.95, 0.6), s = sin((u - 0.5) * 1.75) * d, near = span(u, 3.1, 4.7, 0.4), e = u > 4.95 && u < 6.8 ? min(1, (u - 4.95) / 0.4) : 0, j = e ? back(e) * (1 - sm((u - 6.4) / 0.4)) : 0;
      o.fwd = d * (0.86 + near * 0.3) - j * 0.24; o.sq = 1 - d * (0.1 + near * 0.13) + j * 0.03; o.tw = -s * 0.6; o.side = s * 0.22; o.z = d * 0.07; o.hx = d * 0.34 - near * 0.1 + j * 0.12; o.hz = s * 0.14; o.R = [0.1 - s * 0.03, 0.93 + near * 0.04, -0.36 + near * 0.03]; o.pr = [-0.25 - near * 0.2, 0, 0.12]; o.L = [-0.1, 0.62, 0.25];
      if (u > 4.95) { o.R = [0.25, 0.84, -0.22]; o.L = [-0.24, 0.98 + j * 0.27, -0.12]; o.y = e < 1 ? sin(e * PI) * 0.07 : 0; o.face = 'shout'; o.fx = ['!', '#ffd23f', 1, 0.8]; } },
    // 덤불 뒤에 쪼그려 앉아 좌우로 허리를 꺾어 엿봄
    b(o, t) { const u = t % 6, p = span(u, 1.0, 2.5, 0.32) - span(u, 3.5, 5.0, 0.32), k = abs(p), sh = (1 - k) * sin(t * 15) * 0.006; o.sq = 0.66 + 0.1 * k; o.fwd = 0.34 - 0.18 * k; o.side = p * 0.66; o.tw = p * 0.34; o.hz = p * 0.2; o.hy = -p * 0.3 + k * sin(t * 5) * 0.12; o.hx = 0.12; o.sR = 0; o.B = [-p * 0.17 + sh, 0.96 - k * 0.1, -0.36]; o.pb = [-0.2, 0, p * 0.45 + sh * 3]; o.R = [0.19 - p * 0.17, 0.82 - k * 0.1, -0.33]; o.L = [-0.19 - p * 0.17, 0.82 - k * 0.1, -0.33]; },
    bush: 1,
  },
  // 🎤 온몸으로 중계: 공을 좇아 허리를 비틀고, 골이 터지면 뒤로 활처럼 휨
  caster: {
    face: 'shout',
    hold(o, t) { const b = sin(t * 2.2); o.fwd = -0.05 + b * 0.02; o.sq = 0.99 + b * 0.012; o.tw = 0.12 * sin(t * 0.9); o.side = 0.05 * sin(t * 0.9 + 1); o.R = [0.1, 1.0, -0.275]; o.pr = [0.35, 0, 0.25]; o.L = [-0.32, 0.86 + sin(t * 3.1) * 0.06, -0.2 + cos(t * 2.3) * 0.05]; },
    talk(o, t) { const k = sin(t * 2.6), e = abs(sin(t * 5.2)); o.fwd += 0.1 * e; o.side += 0.13 * k; o.tw += 0.2 * k; o.hx = 0.08 * e; o.hz = 0.06 * k; o.L = [-0.33 - 0.04 * e, 0.94 + 0.13 * e, -0.24]; },
    walk(o, t, ph) { const s = sin(ph), c = cos(ph); o.y = abs(s) * 0.05; o.sq = 0.95 + abs(s) * 0.07; o.fwd = -0.1 + 0.05 * abs(c); o.side = s * 0.13; o.tw = c * 0.16 + 0.35 * sin(t * 1.1); o.hy = 0.3 * sin(t * 1.1); o.L = [-0.32, 0.86 + c * 0.1, -0.16 - c * 0.1]; },
    wave(o, t) { const k = span(t, 0, 2.6, 0.3), s = sin(t * 10), b = abs(sin(t * 5)); this.talk(o, t); o.fwd += k * (0.06 - o.fwd); o.side += k * (-0.08 + 0.05 * s - o.side); o.tw *= 1 - k; o.hx = k * 0.05 + (1 - k) * o.hx; o.hz = -0.1 * k; o.y = k * b * 0.05; o.L = [o.L[0] + k * (-0.34 + 0.13 * s - o.L[0]), o.L[1] + k * (1.34 - 0.03 * b - o.L[1]), o.L[2] + k * (-0.14 - o.L[2])]; }, // 나를 보고 손을 크게 흔듦 → 말하기로 이어짐
    a(o, t) { const c = t % 8, g = span(c, 5.6, 7.5, 0.25), w = span(c, 4.5, 5.55, 0.5), q = sin(t * 3.4) * (1 - g), e = abs(q); o.tw = q * 0.62; o.hy = q * 0.3; o.side = -q * 0.14; o.fwd = 0.16 + w * 0.3 - g * 0.5; o.sq = 0.95 - w * 0.12 + g * 0.09; o.hx = 0.05 + w * 0.2 + g * 0.16; o.L = [-0.32 + q * 0.05, 0.94 + e * 0.1, -0.26]; if (g > 0.1) { o.y = abs(sin(t * 8)) * 0.1; o.L = [-0.29, 1.36 + sin(t * 12) * 0.03, -0.04]; o.fx = ['!', '#ffd23f', 2, 1.1]; } },
    b(o, t) { const k = abs(sin(t * 6.5)), s = sin(t * 3.25); o.ry = (t * 2.2) % (PI * 2); o.y = k * 0.16; o.sq = 0.9 + k * 0.14; o.fwd = -0.2 - k * 0.08; o.side = s * 0.26; o.hx = 0.14; o.hz = -s * 0.1; o.R = [0.28, 1.33 + sin(t * 13) * 0.03, -0.04]; o.L = [-0.28, 1.35 - sin(t * 13) * 0.03, -0.04]; o.pr = [0, 0, -0.3]; o.fx = ['★', '#ffd23f', 3, 1]; },
  },
  // 🧘 뒷짐 지고 미끄러지듯 · 허공 스윙 뒤 허리가 삐끗
  master: {
    face: 'calm',
    hold(o, t) { const b = sin(t * 0.9); o.fwd = 0.07 + b * 0.015; o.sq = 0.985 + b * 0.014; o.side = 0.03 * sin(t * 0.5); o.L = [-0.07, 0.6, 0.285]; o.R = [0.08, 0.6, 0.29]; o.pr = [0.5, 0, 2.6]; },
    talk(o, t) { const k = sin(t * 1.3); o.fwd += 0.07 + 0.06 * sin(t * 2.6); o.side += 0.06 * k; o.L = [-0.12, 0.84 + 0.03 * k, -0.33]; o.hx = -0.05 + 0.06 * sin(t * 2.6); o.hz = 0.05 * k; },
    wave(o, t) { const k = span(t, 0, 3, 0.5), s = sin(t * 4.5); this.talk(o, t); o.fwd += k * (0.16 - o.fwd); o.hx = 0.06 * k + (1 - k) * o.hx; o.L = [o.L[0] + k * (-0.33 + 0.06 * s - o.L[0]), o.L[1] + k * (1.14 - o.L[1]), o.L[2] + k * (-0.2 - o.L[2])]; }, // 고개를 숙이며 느리게
    walk(o, t) { const b = sin(t * 1.6); o.y = 0.012 + b * 0.012; o.fwd = 0.13 + b * 0.02; o.side = 0.06 * sin(t * 0.8); o.tw = 0.16 * sin(t * 0.5); o.hy = 0.14 * sin(t * 0.5); o.hx = 0.05; },
    a(o, t, ph, h) { const b = sin(t * 1.3); o.y = 0.2 + b * 0.045; o.sq = 0.93 - b * 0.02; o.fwd = 0.02 + b * 0.03; o.side = 0.07 * sin(t * 0.65); o.R = [0.23, 0.5, -0.24]; o.L = [-0.23, 0.5, -0.24]; o.sR = 0; h.orbit = 1; o.hx = -0.08; },
    b(o, t) { const u = t % 7.5, w = sm(u / 2.8) * (1 - sm((u - 2.9) / 0.14)), s = sm((u - 2.9) / 0.14) * (1 - sm((u - 3.7) / 0.3)), p = span(u, 3.9, 7, 0.3), q = sin(t * 9) * 0.02;
      o.tw = -w * 0.85 + s * 0.8 + p * 0.1; o.side = w * 0.16 - s * 0.12 + p * 0.24; o.fwd = 0.06 + w * 0.06 + s * 0.3 + p * (0.78 + q); o.sq = 1 - w * 0.12 + s * 0.03 - p * 0.09; o.hy = w * 0.5 - s * 0.35; o.R = [0.3 + w * 0.05 - s * 0.34 - p * 0.12, 0.84 + w * 0.3 + s * 0.06 - p * 0.14, -0.22 + w * 0.22 - s * 0.14]; o.pr = [-0.4 + w * 0.9 - s * 0.7, 0, -w * 0.5 + s * 0.7]; o.L = [-0.27, 0.84, -0.24];
      if (p > 0.3) { o.L = [-0.09, 0.62, 0.27]; o.face = 'ache'; o.hx = 0.42; o.fx = ['!', '#ff8d7a', 1, 1]; } },
  },
  // 📦 상자 무게에 휘청이며 뛰기
  courier: {
    face: 'rush',
    hold(o, t) { const b = sin(t * 4.2); o.fwd = -0.07 + b * 0.015; o.sq = 0.97 + b * 0.014; o.side = 0.06 * sin(t * 1.4); o.B = [0, 0.69, -0.365]; o.R = [0.225, 0.63, -0.36]; o.L = [-0.225, 0.63, -0.36]; o.sL = 0; },
    talk(o, t) { const k = sin(t * 3.1); o.fwd += 0.07 * abs(k); o.side += 0.13 * k; o.tw = 0.14 * k; o.hx = 0.1; o.hz = 0.08 * k; o.pb = [0, 0, -0.06 * k]; },
    wave(o, t) { const k = span(t, 0, 2.6, 0.2), s = sin(t * 12), b = abs(sin(t * 6)); this.talk(o, t); o.y = k * b * 0.08; o.tw *= 1 - k; o.B = [0.05 * k, 0.69, -0.365]; o.pb = [0, 0, 0.1 * k * s]; o.L = [o.L[0] + k * (-0.33 + 0.14 * s - o.L[0]), o.L[1] + k * (1.34 - o.L[1]), o.L[2] + k * (-0.12 - o.L[2])]; }, // 상자를 한 손에 안고 폴짝폴짝
    walk(o, t, ph) { const s = sin(ph), c = cos(ph), e = abs(s); o.y = e * 0.09; o.sq = 0.91 + e * 0.11; o.fwd = 0.2 + 0.06 * c * s; o.side = s * 0.17; o.tw = c * 0.2; o.hx = 0.12; o.hy = 0.3 * sin(t * 2.3) - c * 0.1; o.B[1] += sin(ph * 2 + 0.6) * 0.022; o.pb = [-0.14, 0, -s * 0.12]; },
    a(o, t) { const u = t % 6, l = sin(t * 2.2), d = 1 - sm((u - 2.8) / 0.4) + sm((u - 5.7) / 0.3); o.B = [0.52, 0.135, -0.02]; o.pb = [0, 0.35, 0]; o.down = 1; o.sL = 1; o.L = [-0.11, 0.93, -0.33]; o.pl = [-0.25, PI, 0]; o.fwd = d * 0.34; o.hx = -d * 0.1; o.side = d * 0.06 * sin(t * 4); o.sq = 0.97; if (u < 3) { o.R = [0.06, 0.84 + sin(t * 6) * 0.02, -0.38]; o.hy = 0.1 + sin(t * 5) * 0.08; } else { o.R = [0.17, 1.24 + sin(t * 9) * 0.01, -0.15]; o.tw = l * 0.72; o.hy = l * 0.4; o.side = -l * 0.1; o.fwd = -0.06; } },
    b(o, t) { const u = t % 5.5, j = u < 0.7 ? sin((u / 0.7) * PI) : 0, s = span(u, 0.7, 2.8, 0.15), d = span(u, 3, 5.2, 0.45); o.y = j * 0.2; o.sq = 1 + j * 0.05 - d * 0.17; o.fwd = -0.1 - j * 0.16 + d * 0.6; o.tw = s * sin(t * 11) * 0.24; o.hy = s * sin(t * 11) * 0.28; o.hx = s * 0.1 - d * 0.12; o.side = d * 0.1 * sin(t * 2); o.B[1] += j * 0.08 + d * 0.03; o.face = d > 0.4 ? 'ache' : 'panic'; if (u < 2.6) o.fx = ['?', '#ffd23f', 3, 1.1]; },
  },
  // ☕ 굽은 등으로 종종, 호호 불 때 잔 쪽으로 몸을 기울임
  granny: {
    face: 'warm',
    hold(o, t) { const b = sin(t * 1.3); o.fwd = 0.2 + b * 0.015; o.sq = 0.97 + b * 0.012; o.side = 0.04 * sin(t * 0.7); o.hx = 0.14; o.R = [0.16, 0.8, -0.32]; o.L = [-0.08, 0.62, 0.32]; o.fx = ['~', '#fff', 3, 0.5]; o.fire = 0; },
    talk(o, t) { const k = sin(t * 1.9); o.fwd += 0.06 + 0.05 * sin(t * 3.8); o.side += 0.09 * k; o.hz = 0.09 * k; o.hx += 0.05 * sin(t * 3.8); o.L = [-0.26, 0.82 + 0.05 * sin(t * 3.8), -0.28]; },
    wave(o, t) { const k = span(t, 0, 2.8, 0.3), s = sin(t * 6.5); this.talk(o, t); o.hx = 0.08 * k + (1 - k) * o.hx; o.L = [o.L[0] + k * (-0.3 + 0.07 * s - o.L[0]), o.L[1] + k * (1.06 - o.L[1]), o.L[2] + k * (-0.24 - o.L[2])]; }, // 이리 오라고 느긋하게
    walk(o, t, ph) { const s = sin(ph); o.y = abs(s) * 0.016; o.sq = 0.945 + abs(s) * 0.03; o.fwd = 0.34; o.side = s * 0.15; o.tw = cos(ph) * 0.1; o.hx = 0.24; o.hz = -s * 0.05; },
    a(o, t) { const u = t % 7, up = span(u, 0.5, 4.4, 0.5), sip = span(u, 2.6, 4.2, 0.35), ah = span(u, 4.8, 6.6, 0.4); o.L = [-0.07, 0.82 + up * 0.11, -0.33]; o.R = [0.07, 0.82 + up * 0.12 + sip * 0.06, -0.33 + sip * 0.03]; o.pr = [sip * 0.5, 0, 0]; o.fwd = 0.2 + up * (1 - sip) * (0.2 + 0.03 * sin(t * 7)) - sip * 0.2 - ah * 0.1; o.sq = 0.97 - up * (1 - sip) * 0.04 + ah * 0.02; o.side = ah * 0.14 * sin((u - 4.8) * 3.4); o.hz = ah * 0.1 * sin((u - 4.8) * 3.4); o.hx = 0.14 - up * (1 - sip) * 0.05; o.face = up > 0.5 && sip < 0.5 ? 'blow' : 'warm'; },
    b(o, t) { const k = span(t % 5, 2.4, 4.6, 0.3), r = sin(t * 6) * k; o.sR = 0; o.fwd = 0.44 + 0.03 * sin(t * 1.1); o.sq = 0.86 + 0.01 * sin(t * 2); o.side = 0.08 * sin(t * 1.1); o.hx = 0.2; o.R = [0.12 - k * 0.06, 0.76 + r * 0.02, -0.4]; o.L = [-0.12 + k * 0.06, 0.76 - r * 0.02, -0.4]; o.fx = null; o.fire = 1; },
  },
  // 🎸 기타를 안고 몸으로 박자 타기
  singer: {
    face: 'cool',
    hold(o, t) { const s = sin(t * 6.4), k = sin(t * 1.6); o.side = k * 0.1; o.tw = k * 0.08; o.fwd = 0.04; o.sq = 0.985 + 0.012 * sin(t * 3.2); o.hz = -k * 0.07; o.B = [0.05, 0.58, -0.285]; o.pb = [0, 0, -0.34]; o.R = [0.15, 0.58 + s * 0.045, -0.375]; o.L = [-0.24, 0.68, -0.36]; },
    talk(o, t) { const k = sin(t * 2); o.side += 0.08 * k; o.fwd += 0.08 * abs(k); o.hx = 0.06; o.hy = 0.12 * k; },
    wave(o, t) { const k = span(t, 0, 2.8, 0.3), s = sin(t * 8); this.talk(o, t); o.y = k * abs(sin(t * 4)) * 0.03; o.side += k * 0.05 * s; o.L = [o.L[0] + k * (-0.34 + 0.12 * s - o.L[0]), o.L[1] + k * (1.3 - o.L[1]), o.L[2] + k * (-0.14 - o.L[2])]; }, // 기타에서 손을 떼고 박자 맞춰
    walk(o, t, ph) { const s = sin(ph), c = cos(ph); o.y = abs(s) * 0.035; o.sq = 0.95 + abs(s) * 0.05; o.side = s * 0.22; o.tw = c * 0.16; o.fwd = -0.07; o.hz = -s * 0.1; o.hy = sin(t * 0.7) * 0.22; o.fx = ['♪', '#ffe3a1', 1, 0.6]; },
    a(o, t) { const s = sin(t * 3.2), e = span(t % 8, 4.6, 7.4, 0.6); o.side = s * (0.26 - e * 0.1); o.tw = cos(t * 3.2) * 0.16; o.sq = 0.95 + abs(s) * 0.05; o.fwd = 0.13 - e * 0.52; o.hx = 0.08 + e * 0.14; o.hz = -s * 0.1; o.face = 'sing'; o.fx = ['♪', '#ffe3a1', 3, 0.7]; }, // 절정에서 뒤로 휘며 길게 뽑음
    b(o, t) { const u = t % 6.5, k = span(u, 0.2, 4.4, 0.3); if (u < 4.6) { o.R = [0.17, 1.25 + sin(t * 10) * 0.02, -0.13]; o.side = 0.22 * k; o.tw = -0.16 * k + sin(u * 1.2) * 0.1; o.fwd = -0.06 * k; o.sq = 0.97; o.hz = -0.16 * k; o.hx = 0.14 * k; o.face = 'blank'; o.fx = ['?', '#e6dccb', 1, 0.5]; } else { const j = sin(min(1, (u - 4.6) / 0.4) * PI); o.y = j * 0.1; o.fwd = -0.16; o.side = 0.16 * sin(t * 6.4); o.face = 'sing'; o.fx = ['♪', '#ffe3a1', 2, 1]; } },
  },
  // 📰 몸이 먼저 나가는 취재
  reporter: {
    face: 'scoop',
    hold(o, t) { o.fwd = 0.13 + 0.02 * sin(t * 2.4); o.sq = 0.98 + 0.012 * sin(t * 2.4); o.tw = 0.09 * sin(t * 1.1); o.L = [-0.1, 0.84, -0.35]; o.pl = [0.9, 0, 0.1]; o.R = [0.02 + sin(t * 17) * 0.024, 0.91 + cos(t * 13) * 0.012, -0.33]; o.pr = [-0.5, 0, -0.55]; o.B = [0, 0.67, -0.27]; },
    talk(o, t) { const k = sin(t * 3); o.fwd += 0.12 * abs(k); o.side = 0.11 * k; o.tw += 0.12 * k; o.hx = 0.12; o.hz = 0.07 * k; },
    wave(o, t) { const k = span(t, 0, 2.8, 0.3), s = sin(t * 12); this.talk(o, t); o.y = k * abs(sin(t * 6)) * 0.06; o.pl = [0.9 * (1 - k), 0, 0.1 + 0.3 * k * s]; o.L = [o.L[0] + k * (-0.33 + 0.1 * s - o.L[0]), o.L[1] + k * (1.3 - o.L[1]), o.L[2] + k * (-0.16 - o.L[2])]; }, // 수첩을 든 채 흔들기
    walk(o, t, ph) { const s = sin(ph), c = cos(ph), u = t % 3, lk = u < 1.9 ? 0 : sin((u - 1.9) * 5.7); o.y = abs(s) * 0.05; o.sq = 0.93 + abs(s) * 0.07; o.fwd = u < 1.9 ? 0.36 : 0.1; o.side = s * 0.12; o.tw = c * 0.14 + lk * 0.5; o.hy = lk * 0.35; o.hx = u < 1.9 ? 0.05 : 0.08; },
    a(o, t) { const u = t % 5; if (u < 2) { const k = sm(u / 0.35); o.fwd = 0.13 + k * 0.4; o.side = -k * 0.15; o.tw = k * 0.25; o.hx = k * 0.3; o.hz = k * 0.12; o.z = -k * 0.03; o.R = [0.1, 0.95, -0.5]; o.pr = [1.3, 0, 0]; } else { o.fwd = 0.24 + sin(t * 9) * 0.02; o.sq = 0.95 + abs(sin(t * 9)) * 0.02; o.hx = -0.12 + sin(t * 9) * 0.04; o.side = 0.05 * sin(t * 4.5); if (u > 2.1 && u < 3.4) o.fx = ['!', '#ffd23f', 1, 1.1]; } },
    b(o, t, ph, h) { const u = t % 3.6, up = span(u, 0.3, 2.7, 0.22), k = sin(u * 2.4); o.sL = o.sR = 0; o.sq = 1 - up * 0.15; o.fwd = 0.08 + up * 0.14; o.side = up * k * 0.38; o.tw = up * k * 0.16; o.hz = -up * k * 0.08; o.B = [0, 0.67 + up * 0.475, -0.27]; o.R = [0.115, 0.66 + up * 0.48, -0.29]; o.L = [-0.115, 0.66 + up * 0.46, -0.29]; h.flash = max(hit(u - 1.5 + 3.6, 3.6, 0.2), hit(u - 2.15 + 3.6, 3.6, 0.2)); },
  },
  // 😴 흐물흐물: 졸음에 허리부터 무너짐
  poet: {
    face: 'woozy',
    hold(o, t) { const b = sin(t * 0.9); o.fwd = 0.13 + b * 0.03; o.sq = 0.95 + b * 0.015; o.side = 0.09 * sin(t * 0.6); o.hx = -0.08; o.hz = 0.08 * sin(t * 0.6 - 0.7); o.L = [-0.17, 0.7, -0.32]; o.pl = [0.9, 0, 0.3]; o.R = [0.28, 0.64, -0.12]; o.pr = [0, 0, 0.4]; },
    talk(o, t) { const k = sin(t * 1.1); o.side += 0.12 * k; o.fwd += 0.05 * sin(t * 2.2); o.hz += 0.08 * k; o.R = [0.3, 0.86 + 0.06 * k, -0.24]; },
    wave(o, t) { const k = span(t, 0, 2.8, 0.3), s = sin(t * 3.4); this.talk(o, t); o.hz += 0.05 * k * s; o.pl = [0.9 * (1 - k), 0, 0.3]; o.L = [o.L[0] + k * (-0.3 + 0.07 * s - o.L[0]), o.L[1] + k * (1.04 - o.L[1]), o.L[2] + k * (-0.26 - o.L[2])]; }, // 반쯤 감긴 눈으로 흐느적
    walk(o, t, ph) { const s = sin(ph * 0.5), e = abs(s); o.side = s * 0.34; o.tw = cos(ph * 0.5) * 0.12; o.x = s * 0.04; o.y = e * 0.018; o.sq = 0.92 + e * 0.04; o.fwd = 0.27 + 0.06 * sin(t * 0.8); o.hx = -0.05; o.hz = sin(ph * 0.5 - 0.6) * 0.18; o.v = 0.6 + 0.4 * e; o.fx = ['z', '#bcd4f5', 1, 0.35]; },
    a(o, t) { const u = t % 7.5, k = sm(u / 5.4) ** 1.6; if (u < 5.5) { o.side = k * 0.72 + sin(t * 1.3) * 0.03; o.fwd = 0.13 + k * 0.3; o.tw = -k * 0.2; o.rz = -k * 0.07; o.sq = 0.95 - k * 0.11; o.hx = -0.16; o.hz = -k * 0.2; o.face = 'doze'; o.fx = ['z', '#bcd4f5', 3, 0.45]; o.R = [0.27, 0.6 - k * 0.05, -0.08]; } else { const v = u - 5.5, j = back(min(1, v / 0.35)) * (1 - sm((v - 1.5) / 0.4)); o.y = v < 0.3 ? sin((v / 0.3) * PI) * 0.12 : 0; o.face = 'panic'; o.fwd = -0.18 * j; o.sq = 0.95 + 0.08 * j; o.tw = sin(v * 6) * 0.4; o.hy = sin(v * 6) * 0.3; o.hx = 0.05; o.side = 0; o.R = [0.3, 0.9, -0.16]; o.fx = u < 6.4 ? ['!', '#ffd23f', 1, 1.2] : null; } },
    b(o, t) { const u = t % 8, r = span(u, 0.3, 3.7, 0.5), z = span(u, 4.2, 7.5, 0.7), k = sin(t * 1.4); o.L = [-0.12, 0.88 - z * 0.14, -0.34]; o.pl = [-0.3 * r + z * 0.7, PI, 0]; o.R = [0.31, 0.74 + r * 0.5 - z * 0.12, -0.2]; o.pr = [0, 0, -r * 0.5]; o.fwd = 0.13 - r * 0.3 + z * (0.62 + 0.03 * sin(t * 1.3)); o.side = r * 0.14 * k + z * 0.1; o.tw = r * 0.2 * k; o.sq = 0.95 + r * 0.05 - z * 0.06; o.hx = r * 0.1 - z * 0.08; o.face = z > 0.45 ? 'doze' : 'woozy'; if (z > 0.5) o.fx = ['z', '#bcd4f5', 3, 0.45]; },
  },
};

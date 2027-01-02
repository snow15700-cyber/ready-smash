// 🦴 허리가 휘는 동작 (docs/dev/residents.md 7-1, 뼈대 = src/motion/bend.js). 값의 뜻은 people.js MOVES와 같고 더해진 것:
// fwd + 앞으로 숙임 · side + 오른쪽 · tw + 왼쪽으로 비틂 · sq 웅크림(1 = 그대로) · gz 얼굴은 앞을 봄(0~1). 손·물건 자리는 가슴 기준이라 허리를 저절로 따라감
const { sin, cos, abs, max, min, PI } = Math, sm = (u) => { u = min(1, max(0, u)); return u * u * (3 - 2 * u); }, span = (t, a, b, e = 0.25) => sm((t - a) / e) * (1 - sm((t - b) / e));
const back = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; // 살짝 넘쳤다 돌아옴
export const FINE = {
  sleuth: {
    face: 'snoop',
    hold(o, t) { const b = sin(t * 1.5); o.fwd = 0.06 + b * 0.015; o.sq = 0.985 + b * 0.012; o.side = 0.05 * sin(t * 0.55); o.tw = 0.1 * sin(t * 0.55 + 0.7); o.R = [0.22, 0.93 + b * 0.006, -0.3]; o.pr = [-0.15, 0, 0.1]; o.L = [-0.235, 0.66, -0.13]; o.hy = -0.1 * sin(t * 0.55 + 0.7); },
    talk(o, t) { const k = sin(t * 2.3); o.fwd += 0.1 + 0.05 * sin(t * 4.6); o.side += 0.1 * k; o.tw += 0.16 * k; o.L = [-0.26, 0.9 + 0.05 * sin(t * 4.6), -0.24]; o.hz = -0.07 * k; o.hx = 0.05 + 0.04 * sin(t * 4.6); },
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
};

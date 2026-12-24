// 🐧 얼음 클럽 춤 순서 (docs/dev/iceclub.md 5장) — 화면(three) 없음 · 박자(beat)만 넣으면 누구 화면에서나 같은 자세
// 박자 b는 노래의 몇 번째 박인지(소수). 정수 = 쿵 하는 순간 → 몸이 가장 낮음
// 🎵 노래 네 곡 (12/24 사용자가 고름, public/club, 56kbps 모노로 줄이고 크기를 -15LUFS로 맞춤 — iceclub.md 4장)
// len = 파일 길이(초) · grid = [초, 박] 표(사이는 곧게 이음 — party 두 곡은 빠르기가 126.9 → 128.8로 조금씩 변해서) · drops = 터지는 박(8의 배수) · calm = 박자가 비는 조용한 구간 [박, 박]
export const LIST = [
  { src: '/club/disco.mp3', name: 'Disco', by: 'sub_clair', len: 141.087, grid: [[0.022, 0], [140.711, 272]], drops: [32, 64, 128, 192, 232], calm: [[104, 124]] },
  { src: '/club/party.mp3', name: 'Party Music', by: 'Aurec', len: 110.524, grid: [[0.028, 0], [7.598, 16], [15.146, 32], [22.686, 48], [30.22, 64], [37.744, 80], [45.258, 96], [52.759, 112], [60.25, 128], [67.734, 144], [75.211, 160], [82.684, 176], [90.149, 192], [97.602, 208], [105.032, 224]], drops: [40, 72, 136, 168, 208], calm: [[0, 32], [104, 132]] },
  { src: '/club/night.mp3', name: 'Night Club', by: 'AtlasAudio', len: 214.491, grid: [[0.021, 0], [212.48, 432]], drops: [16, 48, 112, 144, 176, 304, 336, 368], calm: [[0, 12], [80, 108], [272, 300]] },
  { src: '/club/party2.mp3', name: 'Party Music', by: 'Kiravale', len: 198.06, grid: [[0.035, 0], [7.598, 16], [15.156, 32], [22.711, 48], [30.263, 64], [37.812, 80], [45.357, 96], [52.898, 112], [60.434, 128], [67.965, 144], [75.49, 160], [83.011, 176], [90.526, 192], [98.037, 208], [105.544, 224], [113.047, 240], [120.546, 256], [128.042, 272], [135.534, 288], [143.021, 304], [150.503, 320], [157.979, 336], [165.449, 352], [172.912, 368], [180.369, 384], [187.822, 400], [195.275, 416]], drops: [64, 96, 128, 192, 256, 336, 384], calm: [[288, 332]] },
]; // 이 순서로 끝없이 되풀이
const along = (g, v, a, b) => { let i = 1; while (i < g.length - 1 && g[i][a] < v) i++; const p = g[i - 1], q = g[i]; return p[b] + ((v - p[a]) * (q[b] - p[b])) / (q[a] - p[a]); }; // 표에서 찾기 (끝 바깥은 같은 기울기로)
export const beatAt = (song, sec) => along(song.grid, sec, 0, 1);
export const secAt = (song, beat) => along(song.grid, beat, 1, 0);
// 이 순간(서버 시계 ms) 모두가 듣는 곳 → { song, sec, seed }. 시계만 같으면 언제 들어와도 같은 곡 같은 초
export function nowPlaying(ms) {
  const all = LIST.reduce((a, q) => a + q.len, 0), t = ms / 1000, turn = Math.floor(t / all); let sec = t - turn * all, i = 0;
  while (i < LIST.length - 1 && sec >= LIST[i].len) sec -= LIST[i++].len;
  return { song: LIST[i], i, sec, seed: (turn * LIST.length + i) % 100000 };
}

const { PI, sin, cos, max, min, floor, abs } = Math, TAU = PI * 2;
const clamp = (t) => max(0, min(1, t)), S = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const down = (b) => 0.5 + 0.5 * cos(TAU * b); // 1 = 박자에 가장 낮게
const side = (b) => { const s = cos(PI * b); return Math.sign(s) * Math.pow(abs(s), 0.6); }; // 박마다 왼쪽·오른쪽 (끝에서 살짝 머묾)
const hop = (t, h, d = 0.8) => (t < 0 || t > d ? 0 : h * 4 * (t / d) * (1 - t / d)); // t = 뛴 뒤 몇 박

// 자세: x 옆으로 · y 뜬 높이 · yaw 돌기 · roll 옆 기울기 · pitch 앞(+)·뒤 · sq 눌림(+)·늘어남(−) · hx·hy·hz 고개 · wl·wr 날개 벌림(0 붙임 ~ 2.6 만세) · fl·fr 발 들기 · sl 배 깔고 엎드림(0~1)
const KEYS = ['x', 'y', 'yaw', 'roll', 'pitch', 'sq', 'hx', 'hy', 'hz', 'wl', 'wr', 'fl', 'fr', 'sl'];
const pose = (o) => { const p = {}; for (const k of KEYS) p[k] = o[k] || 0; return p; };

// u = 이 춤이 시작된 뒤 박 (0~8) · b = 노래 박 · o = 원을 도는 차례(0~1)
const MOVES = {
  step: (u, b) => { const s = side(b), d = down(b); return pose({ x: s * 0.07, roll: -s * 0.2, sq: d * 0.12, hz: s * 0.13, hx: d * 0.1, wl: 0.45 + max(0, s) * 0.5, wr: 0.45 + max(0, -s) * 0.5, fl: max(0, -s) * 0.12, fr: max(0, s) * 0.12 }); },
  flap: (u, b) => { const f = 0.5 - 0.5 * cos(TAU * b * 2), t = mod(b, 1); return pose({ y: hop(t, 0.09, 0.7), sq: down(b) * 0.16, hx: -0.22, roll: 0.07 * side(b / 2), wl: 0.7 + f * 1.35, wr: 0.7 + f * 1.35 }); },
  tail: (u, b) => { // 뒤돌아 꽁지 씰룩
    const yaw = u >= 7.7 ? 0 : S(u / 0.8) * PI + S((u - 7) / 0.7) * PI, k = S((u - 0.7) / 0.3) * (1 - S((u - 6.8) / 0.3)), w = sin(TAU * b);
    return pose({ yaw: yaw + k * w * 0.26, roll: k * w * 0.27, x: -k * w * 0.07, pitch: k * 0.3, sq: down(b) * 0.1, hx: -k * 0.18, hy: k * 0.75 * (u < 4 ? 1 : -1) * S(abs(u - 4) / 0.4), wl: 0.5 + k * 0.6, wr: 0.5 + k * 0.6, fl: k * max(0, w) * 0.05, fr: k * max(0, -w) * 0.05 }); },
  twirl: (u, b) => { // 두 박 뒤뚱 → 한 바퀴 → 날개 쫙
    const v = mod(u, 4); if (v < 1.6) { const p = MOVES.step(u, b); for (const n of KEYS) p[n] *= S(v / 0.4) * 0.999; p.wl += 0.45 * (1 - S(v / 0.4)); p.wr += 0.45 * (1 - S(v / 0.4)); const k = S((v - 1.2) / 0.4); p.sq += k * 0.12; p.wl += (0.1 - p.wl) * k; p.wr += (0.1 - p.wr) * k; return p; }
    const e = S((v - 1.7) / 1.2), up = S((v - 2.6) / 0.3) * (1 - S((v - 3.6) / 0.4));
    return pose({ yaw: v < 2.95 ? e * TAU : 0, y: hop(v - 1.7, 0.2, 1.2), sq: 0.24 * (1 - S((v - 1.6) / 0.2)) - 0.1 * up + 0.16 * down(b) * S((v - 2.8) / 0.2), hx: -0.25 * up, wl: 0.1 + 2.2 * up + 0.35 * S((v - 3.6) / 0.4), wr: 0.1 + 2.2 * up + 0.35 * S((v - 3.6) / 0.4) }); },
  wave: (u, b, o) => { // 파도타기: 네 박에 한 바퀴
    const t = mod(b - o * 4, 4), pre = S((t - 3.5) / 0.5), up = S(t / 0.15) * (1 - S((t - 0.7) / 0.4)), s = side(b);
    return pose({ y: hop(t, 0.42, 0.9), sq: (t > 0.9 ? 0.1 * down(b) : -0.12 * up) + (t < 1 ? 1 - S(t / 0.15) : pre) * 0.2 + (t > 0.85 && t < 1.2 ? 0.16 * (1 - abs(t - 1.02) / 0.18) : 0), roll: -s * 0.07 * (1 - up), hx: -0.2 * up, wl: 0.4 + 2.1 * up, wr: 0.4 + 2.1 * up }); },
  jump: (u, b) => { const t = mod(b, 1), k = 1 - S(u / 7) * 0.35, s = side(b); return pose({ y: hop(t, (u < 1 ? 0.62 : 0.34) * k, 0.86), sq: down(b) * 0.2 - 0.1 * sin(PI * t), roll: -s * 0.08, hx: -0.18, wl: 1.9 + 0.55 * sin(PI * t), wr: 1.9 + 0.55 * sin(PI * t) }); },
  crouch: (u, b) => { const k = S(u / 3.4), j = sin(TAU * b * 4) * 0.03 * k; return pose({ x: j, sq: 0.06 + k * 0.27, hx: k * 0.28, roll: j, wl: 0.15 - k * 0.1, wr: 0.15 - k * 0.1 }); }, // 터지기 직전 네 박
  sway: (u, b) => { const s = sin(PI * b * 0.5); return pose({ roll: s * 0.12, hz: -s * 0.1, hx: 0.05, wl: 0.3, wr: 0.3, sq: 0.03 * down(b) }); }, // 조용한 데
};
MOVES.look = (u, b) => { const t = u / 8, h = sin(TAU * t) * 0.85; return pose({ hy: h, hz: h * 0.12, sq: 0.05 * down(b), wl: 0.25 + 0.12 * down(b), wr: 0.25 + 0.12 * down(b), roll: 0.03 * side(b / 2) }); }; // 두리번두리번
export const MOVE_NAMES = { step: '뒤뚱 스텝', flap: '날개 파닥', tail: '꽁지 흔들기', twirl: '빙글', wave: '파도타기', jump: '점프' };
const ORDER = ['step', 'flap', 'twirl', 'tail', 'wave'];

// 지금 박에 무슨 춤인가 → [이름, 시작 박, 끝 박]
export function moveAt(song, b) {
  const D = song.drops; let last = -1, next = Infinity; for (const d of D) { if (d <= b) last = d; else { next = d; break; } }
  if (next - b <= 4) return ['crouch', next - 4, next];
  const c = (last < 0 || b >= last + 8) && song.calm.find(([p, q]) => b < q && b >= p); if (c) { const a = floor(b / 8) * 8; return ['sway', a, min(a + 8, c[1], next - 4)]; }
  if (last < 0) last = 0; // 첫 터짐 앞
  else if (b < last + 8) return ['jump', last, last + 8];
  const k = floor((b - last) / 8), n = D.indexOf(last) + 1, a = last + k * 8, z = min(a + 8, next - 4, song.calm.find(([p]) => p > b)?.[0] ?? Infinity); return [z - a < 8 ? 'step' : ORDER[mod(k + n * 2, 5)], a, z]; // 네 박만 남으면 뒤돌지 않는 춤
}
const lerp = (p, q, k) => { const o = {}; for (const n of KEYS) o[n] = p[n] + (q[n] - p[n]) * k; return o; };
// 춤이 바뀌기 직전 0.35박은 다음 춤과 섞음 · 웅크림 → 점프만 바로(0.12박)
function flow(song, b, f) { // f(춤, 시작한 뒤 박, 노래 박, 시작 박)
  const [m, a, z] = moveAt(song, b), p = f(m, b - a, b, a);
  if (m === 'jump' && b - a < 0.12) return lerp(f('crouch', 4, b, a - 4), p, S((b - a) / 0.12));
  if (z - b > 0.35 || m === 'crouch') return p;
  const [m2, a2] = moveAt(song, z + 0.001); return lerp(p, f(m2, max(0, b - a2), b, a2), S(1 - (z - b) / 0.35));
}
// 걷는 자세: 반 박마다 한 걸음 뒤뚱 · 배 미끄럼: 폴짝 엎드려 쭉
const waddle = (b) => { const s = side(b * 2), d = down(b * 2); return pose({ roll: -s * 0.2, hz: s * 0.14, pitch: 0.08, sq: d * 0.06, wl: 0.6 + s * 0.15, wr: 0.6 - s * 0.15, fl: max(0, -s) * 0.13, fr: max(0, s) * 0.13 }); };
const belly = (w, b) => { const k = S(w.since / 0.55) * (1 - S((0.75 - w.left) / 0.6)); return pose({ sl: k, y: hop(w.since, 0.3, 0.6) + hop(0.75 - w.left, 0.25, 0.65), roll: 0.12 * sin(PI * b) * k, wl: 0.5 + 0.5 * k + 0.12 * sin(TAU * b) * k, wr: 0.5 + 0.5 * k - 0.12 * sin(TAU * b) * k }); };
// i번째 펭귄(파도 차례 o)의 자세. w = walkAt 결과 · own(시작 박, 다 같이 추는 춤) = 저마다 추는 춤 · only = 그 춤만 되풀이(시안에서 골라 보기)
export function danceAt(song, beat, i, o, { w = null, own = null, only = null } = {}) {
  const b = beat - (i % 3) * 0.025; // 조금씩 늦게 → 기계처럼 안 보임
  if (only === 'jump') { const u = mod(b, 16); return u >= 12 ? MOVES.crouch(u - 12, b) : u < 8 ? MOVES.jump(u, b) : MOVES.step(0, b); }
  if (only) return MOVES[only](mod(b, 8), b, o);
  const p = flow(song, b, (m, u, q, a) => MOVES[own && ORDER.includes(m) ? own(a, m) : m](u, q, o));
  return w?.go > 0 ? lerp(p, w.mode === 'slide' ? belly(w, b) : waddle(b), w.go) : p;
}
// 🏒 골! 만세: p에 k만큼 섞음 (c = 골 뒤 몇 초, 초마다 두 번 남짓 폴짝)
export const cheerPose = (p, c, k) => lerp(p, MOVES.jump(1, c * 2.3), k);
// 🎧 DJ: 한 날개는 헤드폰, 한 날개는 판 긁기 · 터지면 만세
const djMix = (b) => { const d = down(b), s = sin(PI * b * 0.5); return pose({ roll: s * 0.06, sq: d * 0.09, hx: d * 0.24, hy: s * 0.3, wl: 2.35, wr: 0.75 + 0.3 * sin(TAU * b * 2) }); };
export const djAt = (song, beat) => flow(song, beat, (m, u, b) => (m === 'jump' || m === 'crouch' ? MOVES[m](u, b) : djMix(b)));

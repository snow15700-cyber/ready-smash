// 점을 부드러운 줄로 잇기 (새 광장 섬 — 찻길·둘레선·사람 길이 같이 씀, three 없음)
export const spline = (pts, closed, per) => { // 점을 부드럽게 이음 (Catmull-Rom). 셋째 값(물가)도 같이
  const n = pts.length, o = [], at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = per || Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]))); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)).concat((b[2] ?? 0) + ((c[2] ?? 0) - (b[2] ?? 0)) * t)); } }
  if (!closed) o.push(pts[n - 1].slice()); return o;
};

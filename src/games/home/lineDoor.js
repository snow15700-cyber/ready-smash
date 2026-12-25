// 🌙 집 ↔ 광장 '선 그림' (docs/dev/design.md 4-9장, 12/25 사용자 시안 A): 준비되는 만큼 집(광장 갈 때는 탁구대)이 선으로 그려지고, 다 되면 문(탁구대 위)이 열림
//  접속 화면 2안(ui/entryShow.js)과 짝 — 같은 자리·같은 굵기. 화면(document)을 안 씀 → 일꾼(lineDoorWorker.js)이 그대로 불러 그림
//  at 'home' = 땅 → 왼벽 → 오른벽 → 지붕 → 불 · 'plaza' = 탁구대 판 세 번 → 네트 → 다리와 공
export const N = 5, CLOSE = 0.46, OPEN = { home: 1, plaza: 0.85 }; // 준비 단계 수 · 닫히는/열리는 시간(초)
const BG = '#1e182d', INK = '#efe0c2', GOLD = '#ffd48a';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const io = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2), near = (v, to, rate, dt) => mix(v, to, 1 - Math.exp(-rate * dt));

/* cv = 그림판 · say = { swing: 1 } 문이 열리기 시작 · { done: 'close' | 'open' } */
export function createLineDoor(cv, say) {
  const x = cv.getContext('2d');
  let W = 1, H = 1, D = 1, S = 1, at = 'home', mode = 'off', t = 0, n = 0, L = [], wide = 0, go = false, calm = false, last = 0;

  const line = (a, b, k = 1, w = 4) => { if (k < 0.02) return; x.lineWidth = w * S; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(mix(a[0], b[0], k), mix(a[1], b[1], k)); x.stroke(); };
  const groundY = () => H * (at === 'home' ? 0.6 : 0.56);
  // 위아래 두 장 (dy = 벌어진 만큼): 닫힐 때(둘 다) · 광장이 열릴 때
  function halves(y, dy) { x.fillStyle = BG; x.fillRect(0, 0, W, y - dy); x.fillRect(0, y + dy, W, H); line([0, y - dy], [W, y - dy]); line([0, y + dy], [W, y + dy]); }

  function plaza(p) { // p = 열린 만큼 (0~1)
    const cx = W / 2, y = groundY(), hw = Math.min(330 * S, W * 0.42), hit = clamp(p / 0.3), open = io(clamp((p - 0.3) / 0.7));
    if (open > 0) { halves(y, open * Math.max(y, H - y) * 1.02); return; }
    x.fillStyle = BG; x.fillRect(0, 0, W, H);
    const w = mix(hw * (0.12 + 0.88 * (L[0] + L[1] + L[2]) / 3), cx + 20, Math.max(wide, io(hit)));
    line([cx - w, y], [cx + w, y], 1, 5);
    x.globalAlpha = 1 - hit; line([cx, y], [cx, y - 40 * S], L[3]);
    for (const s of [-1, 1]) line([cx + s * hw * 0.72, y], [cx + s * hw * 0.72, y + 118 * S], L[4]);
    if (L[4] > 0) { const q = L[4], h = q < 0.62 ? 1 - (q / 0.62) ** 2 : 0.16 * Math.sin((q - 0.62) / 0.38 * Math.PI); x.globalAlpha *= clamp(q * 5); x.fillStyle = INK; x.beginPath(); x.arc(cx - hw * 0.4, y - 14 * S - h * 150 * S, 11 * S, 0, 7); x.fill(); } // 공이 톡 떨어짐
    x.globalAlpha = 1;
  }
  function home(p) {
    const cx = W / 2, y = groundY(), w = 150 * S, h = 130 * S, top = y - h - 96 * S, dw = 62 * S, dh = 92 * S;
    const swing = io(clamp(p / 0.3)), open = clamp((p - 0.12) / 0.88), sc = (Math.max(W / dw, H / dh) * 1.2) ** io(open), my = mix(y - dh / 2, H / 2, io(open)); // 문이 열리면서 그 문으로 들어감
    const z = (a, b) => [(a - cx) * sc + cx, (b - y + dh / 2) * sc + my], d0 = z(cx - dw / 2, y - dh), d1 = z(cx + dw / 2, y);
    x.fillStyle = BG; x.beginPath(); x.rect(0, 0, W, H); if (swing > 0) x.rect(d1[0], d0[1], (d0[0] - d1[0]) * swing, d1[1] - d0[1]); x.fill('evenodd');
    x.fillStyle = GOLD; x.globalAlpha = L[4]; if (swing < 1) x.fillRect(d0[0], d0[1], (d1[0] - d0[0]) * (1 - swing), d1[1] - d0[1]);
    const out = 1 - clamp(open * 2.2); x.globalAlpha = L[4] * out; if (out > 0) { const a = z(cx + 66 * S, y - 108 * S), b = z(cx + 114 * S, y - 60 * S); x.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    x.globalAlpha = 1; const g = Math.max(wide, io(clamp(open * 1.6))), gw = mix(mix(40, 200, L[0]) * S, cx + 20, g); line([cx - gw, d1[1]], [cx + gw, d1[1]]); // 땅
    if (swing > 0) { line([d0[0], d1[1]], d0); line(d0, [d1[0], d0[1]]); line([d1[0], d0[1]], d1); } // 문틀
    if (out <= 0) return; x.globalAlpha = out;
    const l = (a, b, c, d, k) => line(z(a, b), z(c, d), k);
    l(cx - w, y, cx - w, y - h, L[1]); l(cx + w, y, cx + w, y - h, L[2]);
    for (const s of [-1, 1]) l(cx + s * (w + 26 * S), y - h + 16 * S, cx, top, L[3]);
    x.globalAlpha = 1;
  }

  function draw() {
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); if (mode === 'off') return;
    x.strokeStyle = INK; x.lineCap = x.lineJoin = 'round'; x.globalAlpha = 1;
    if (mode === 'close') { const y = groundY(); halves(y, (1 - io(clamp(t / CLOSE))) * Math.max(y, H - y) * 1.02); return; }
    const p = mode === 'open' ? clamp(t / (calm ? 0.25 : OPEN[at])) : 0;
    if (calm && p > 0) { (at === 'home' ? home : plaza)(0); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = p; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; return; }
    (at === 'home' ? home : plaza)(p);
  }
  return {
    size([w, h, d]) { W = w; H = h; D = d; S = clamp(Math.min(W / 1600, H / 900), 0.5, 1.25); cv.width = Math.round(W * D); cv.height = Math.round(H * D); draw(); },
    start(o) { at = o.at; calm = o.calm; n = 0; go = false; L = Array(N).fill(0); t = 0; mode = o.close && !calm ? 'close' : 'wait'; wide = mode === 'close' ? 1 : 0; draw(); if (o.close && calm) say({ done: 'close' }); },
    step(k) { n = Math.max(n, k); },
    go() { n = N; go = true; },
    off() { mode = 'off'; draw(); },
    get on() { return mode !== 'off'; },
    frame(now) { // now = 초
      const dt = Math.min(0.05, Math.max(0, now - (last || now))); last = now; if (mode === 'off') { last = 0; return; }
      t += dt;
      if (mode === 'close' && t >= CLOSE) { mode = 'wait'; say({ done: 'close' }); }
      if (mode === 'wait') {
        wide = wide < 0.004 ? 0 : near(wide, 0, 9, dt);
        for (let i = 0; i < N; i++) { // 된 단계 = 끝까지 · 지금 하는 단계 = 천천히 조금만 (멈춘 것처럼 안 보이게)
          if (i && L[i - 1] < 0.6) break;
          if (i < n) L[i] = L[i] > 0.996 ? 1 : near(L[i], 1, 11, dt); else { if (i < N - 1) L[i] = near(L[i], 0.45, 0.3, dt); break; }
        }
        if (go && !wide && L.every((q) => q === 1)) { mode = 'open'; t = 0; say({ swing: 1 }); }
      }
      draw();
      if (mode === 'open' && t >= (calm ? 0.25 : OPEN[at])) { mode = 'off'; draw(); say({ done: 'open' }); }
    },
  };
}

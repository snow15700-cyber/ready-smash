// 🕸️ 소원 마인드맵 — 옵시디언 '그래프 보기'처럼 (docs/dev/xmas.md '소원 창 새로 꾸미기', 12/13 사용자 확정:
// 오너먼트 종류 4개로 묶음 · 밤하늘 배경 · 목록 보기는 따로 남김). 2D 캔버스, 창이 열렸을 때만 돌아감.
//   가운데 🎄 → 🔴⭐🍬🎁 가지 4개 → 소원 점(공감 많을수록 큼 · 내 것 금테 · 새것 반짝)
//   끌기(점 = 그 점만, 빈 곳 = 화면 이동) · 휠/두 손가락 = 확대 · 마우스 올리면 이어진 선만 밝게 · 누르면 onPick(wish)
// 모양 시안 3가지(wishmap.html ?v=): a 별자리 · b 옵시디언 · c 은하
export const MAP_STYLES = {
  a: { name: '✨ 별자리', node: 'star', link: 'thin', hub: 'orb', sky: 'deep', labels: false },
  b: { name: '🕸️ 옵시디언', node: 'dot', link: 'solid', hub: 'ring', sky: 'flat', labels: true },
  c: { name: '🌌 은하', node: 'glow', link: 'curve', hub: 'nebula', sky: 'aurora', labels: false },
};

export const ORN_GROUPS = [
  { id: 'ball', icon: '🔴', label: '빨간 방울', color: '#FF6B6B' },
  { id: 'star', icon: '⭐', label: '황금 별', color: '#FAB95B' },
  { id: 'cane', icon: '🍬', label: '지팡이', color: '#F2F2F2' },
  { id: 'gift', icon: '🎁', label: '미니 선물', color: '#7FD1AE' },
];
const GROUP = Object.fromEntries(ORN_GROUPS.map((g, i) => [g.id, { ...g, i }]));

const TAU = Math.PI * 2;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

export function createWishMap(canvas, { style = 'a', onPick = null, onHover = null } = {}) {
  const S = MAP_STYLES[style] || MAP_STYLES.a;
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, skyGrad = null;
  let nodes = [], links = [], byId = new Map();
  let cam = { x: 0, y: 0, z: 1 };
  let hover = null, drag = null, pan = null, running = false, raf = 0, last = 0, heat = 1, t = 0;
  const pointers = new Map();
  let pinch = null;
  // 밤하늘 별 (배경, 화면 크기 따라 다시 만듦)
  let sky = [];
  let follow = null; // 카메라가 따라가는 중 (fit / 소원 하나)
  // 소원이 많아져도 매 프레임 createRadialGradient를 수백 번 만들지 않도록 색별 글로우 스프라이트를 1회만 구워 재사용
  const glowCache = {}, orbCache = {};
  const makeSpr = (sz, fn) => { const c = document.createElement('canvas'); c.width = c.height = sz; fn(c.getContext('2d'), sz / 2); return c; };
  const glowSpr = (hex) => (glowCache[hex] ||= makeSpr(64, (g, m) => {
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, rgba(hex, 1)); gr.addColorStop(1, rgba(hex, 0));
    g.fillStyle = gr; g.fillRect(0, 0, m * 2, m * 2);
  }));
  const orbSpr = (hex) => (orbCache[hex] ||= makeSpr(64, (g, m) => {
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, rgba(hex, 0.75)); gr.addColorStop(1, rgba(hex, 0));
    g.fillStyle = gr; g.fillRect(0, 0, m * 2, m * 2);
  }));
  function fitTarget() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const N of nodes) { const r = N.r * 1.6 + (N.kind === 'hub' ? 14 : 0); x0 = Math.min(x0, N.x - r); y0 = Math.min(y0, N.y - r); x1 = Math.max(x1, N.x + r); y1 = Math.max(y1, N.y + r); }
    if (!isFinite(x0)) return null;
    const z = Math.min((W - 24) / (x1 - x0), (H - 72) / (y1 - y0));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 8 / Math.max(z, 0.4), z: Math.max(0.4, Math.min(2.2, z)) };
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (S.sky === 'flat') { skyGrad.addColorStop(0, '#0f1724'); skyGrad.addColorStop(1, '#141d2c'); }
    else { skyGrad.addColorStop(0, '#060b1a'); skyGrad.addColorStop(0.55, '#0c1838'); skyGrad.addColorStop(1, '#1a2448'); }
    sky = Array.from({ length: Math.round(W * H / 2600) }, (_, i) => ({
      x: hash('x' + i) * W, y: hash('y' + i) * H, r: 0.3 + hash('r' + i) * 1.1, p: hash('p' + i) * TAU, s: 0.6 + hash('s' + i) * 1.6,
    }));
  }

  function setWishes(list, { fresh = null } = {}) {
    const old = byId;
    nodes = []; links = []; byId = new Map();
    const root = { id: '@tree', kind: 'root', x: 0, y: 0, vx: 0, vy: 0, r: 26, fixed: true };
    nodes.push(root); byId.set(root.id, root);
    const hubs = ORN_GROUPS.map((g, i) => {
      const a = -Math.PI / 2 + (i + 0.5) * TAU / 4;
      const p = old.get('@' + g.id);
      const n = { id: '@' + g.id, kind: 'hub', g, x: p?.x ?? Math.cos(a) * 150, y: p?.y ?? Math.sin(a) * 150, vx: 0, vy: 0, r: 15, count: 0, home: a };
      nodes.push(n); byId.set(n.id, n); links.push({ a: root, b: n, len: 150, k: 0.06 });
      return n;
    });
    for (const w of list) {
      const hub = byId.get('@' + (GROUP[w.ornament] ? w.ornament : 'ball'));
      hub.count++;
      const p = old.get(w.id);
      const a = hub.home + (hash(w.id) - 0.5) * 2.2, d = 60 + hash(w.id + 'd') * 110;
      const n = {
        id: w.id, kind: 'wish', w, g: hub.g, hub,
        x: p?.x ?? hub.x + Math.cos(a) * d, y: p?.y ?? hub.y + Math.sin(a) * d, vx: 0, vy: 0,
        r: 3.2 + Math.min(9, Math.sqrt(w.likes || 0) * 1.7), tw: hash(w.id + 't') * TAU,
        born: (fresh && w.id === fresh) || (!p && old.size > 0) ? performance.now() : 0,
      };
      nodes.push(n); byId.set(n.id, n);
      links.push({ a: hub, b: n, len: 46 + n.r * 2, k: 0.035 });
    }
    heat = 1;
  }

  // ── 힘 (반발 · 용수철 · 가운데로 · 마찰). 소원 300개 = 4만 쌍 정도, 식으면 거의 멈춤 ──
  function step(dt) {
    const n = nodes.length;
    const rep = S.node === 'dot' ? 900 : 700;
    for (let i = 0; i < n; i++) {
      const A = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const B = nodes[j];
        let dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy;
        if (d2 > 90000) continue; // 300px 넘으면 무시
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        const big = (A.kind !== 'wish' ? 3 : 1) * (B.kind !== 'wish' ? 3 : 1);
        const f = rep * big / d2 * heat;
        const d = Math.sqrt(d2), fx = dx / d * f, fy = dy / d * f;
        A.vx -= fx; A.vy -= fy; B.vx += fx; B.vy += fy;
      }
    }
    for (const L of links) {
      const dx = L.b.x - L.a.x, dy = L.b.y - L.a.y, d = Math.hypot(dx, dy) || 1;
      const f = (d - L.len) * L.k * heat, fx = dx / d * f, fy = dy / d * f;
      L.a.vx += fx; L.a.vy += fy; L.b.vx -= fx; L.b.vy -= fy;
    }
    // 가지는 제 방향 쪽으로 살짝 (네 갈래가 겹치지 않게)
    for (const N of nodes) {
      if (N.kind === 'hub') { N.vx += (Math.cos(N.home) * 170 - N.x) * 0.004; N.vy += (Math.sin(N.home) * 170 - N.y) * 0.004; }
      N.vx -= N.x * 0.0006; N.vy -= N.y * 0.0006;
      if (N.fixed || N === drag?.node) { N.vx = N.vy = 0; continue; }
      // 살랑 (옵시디언처럼 아주 조금 계속 움직임)
      if (N.kind === 'wish') { N.vx += Math.cos(t * 0.6 + N.tw) * 0.02; N.vy += Math.sin(t * 0.5 + N.tw) * 0.02; }
      N.vx *= 0.82; N.vy *= 0.82;
      N.x += N.vx * dt * 60; N.y += N.vy * dt * 60;
    }
    heat = Math.max(0.12, heat * 0.992);
  }

  // ── 좌표 ──
  const toScreen = (x, y) => [W / 2 + (x - cam.x) * cam.z, H / 2 + (y - cam.y) * cam.z];
  const toWorld = (sx, sy) => [(sx - W / 2) / cam.z + cam.x, (sy - H / 2) / cam.z + cam.y];
  function pick(sx, sy) {
    const [x, y] = toWorld(sx, sy);
    let best = null, bd = Infinity;
    for (const N of nodes) {
      const d = Math.hypot(N.x - x, N.y - y), hit = N.r + 6 / cam.z;
      if (d < hit && d < bd) { best = N; bd = d; }
    }
    return best;
  }
  const near = (N) => {
    if (!N) return null;
    const s = new Set([N]);
    for (const L of links) { if (L.a === N) s.add(L.b); if (L.b === N) s.add(L.a); }
    if (N.kind === 'wish') { s.add(N.hub); s.add(byId.get('@tree')); }
    return s;
  };

  // ── 그리기 ──
  function drawSky() {
    ctx.fillStyle = skyGrad || '#0c1838'; ctx.fillRect(0, 0, W, H);
    if (S.sky === 'aurora') {
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 20) {
          const y = H * (0.18 + k * 0.07) + Math.sin(x * 0.006 + t * 0.25 + k * 1.7) * 26 + Math.sin(x * 0.013 - t * 0.18) * 12;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = k === 1 ? 'rgba(127,209,174,.10)' : 'rgba(120,170,255,.08)';
        ctx.lineWidth = 46 - k * 10; ctx.stroke();
      }
    }
    // 배경 별 — 화면 이동하면 아주 조금 따라옴 (깊이감)
    const ox = -cam.x * 0.05, oy = -cam.y * 0.05;
    for (const s of sky) {
      const a = (S.sky === 'flat' ? 0.25 : 0.5) + Math.sin(t * s.s + s.p) * 0.3;
      ctx.fillStyle = `rgba(234,240,255,${Math.max(0.05, a)})`;
      ctx.beginPath(); ctx.arc(((s.x + ox) % W + W) % W, ((s.y + oy) % H + H) % H, s.r, 0, TAU); ctx.fill();
    }
  }

  function drawLinks(lit) {
    for (const L of links) {
      const on = !lit || (lit.has(L.a) && lit.has(L.b));
      const col = L.b.g?.color || '#EAE0CF';
      const [x1, y1] = toScreen(L.a.x, L.a.y), [x2, y2] = toScreen(L.b.x, L.b.y);
      const hubLink = L.a.kind === 'root';
      let a = hubLink ? 0.5 : S.link === 'thin' ? 0.22 : 0.3;
      if (lit) a = on ? 0.85 : 0.05;
      ctx.strokeStyle = S.link === 'solid' ? `rgba(200,210,230,${a})` : rgba(col, a);
      ctx.lineWidth = (hubLink ? 2 : S.link === 'thin' ? 0.7 : 1) * Math.min(1.6, Math.max(0.7, cam.z));
      ctx.beginPath(); ctx.moveTo(x1, y1);
      if (S.link === 'curve') {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, nx = -(y2 - y1) * 0.18, ny = (x2 - x1) * 0.18;
        ctx.quadraticCurveTo(mx + nx, my + ny, x2, y2);
      } else ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  function drawStar(x, y, r, col, a) {
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r * 0.42 : r, an = i * Math.PI / 4 - Math.PI / 2;
      i ? ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr) : ctx.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawNodes(lit, now) {
    for (const N of nodes) {
      const [x, y] = toScreen(N.x, N.y);
      if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
      const dim = lit && !lit.has(N);
      const zr = Math.max(0.75, Math.min(1.8, cam.z));
      if (N.kind === 'root') {
        const r = N.r * zr, R = r * 2.6;
        ctx.globalAlpha = 0.55; ctx.drawImage(glowSpr('#ffd678'), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1;
        ctx.fillStyle = '#1f5b45'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#EAE0CF'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = `${Math.round(r * 1.1)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji"`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎄', x, y + 1);
        continue;
      }
      if (N.kind === 'hub') {
        const r = N.r * zr, col = N.g.color, a = dim ? 0.25 : 1;
        if (S.hub === 'nebula' || S.hub === 'orb') {
          const R = r * (S.hub === 'nebula' ? 5 : 3);
          ctx.globalAlpha = 0.35 * a; ctx.drawImage(glowSpr(col), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1;
        }
        ctx.fillStyle = S.hub === 'ring' ? `rgba(20,28,44,${a})` : rgba(col, 0.9 * a);
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(S.hub === 'ring' ? col : '#FFFFFF', 0.9 * a); ctx.lineWidth = 2; ctx.stroke();
        ctx.font = `${Math.round(r * 1.05)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji"`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = a; ctx.fillText(N.g.icon, x, y + 1);
        ctx.font = '600 12px Pretendard, system-ui, sans-serif'; ctx.fillStyle = '#EAE0CF';
        ctx.fillText(`${N.g.label} ${N.count}`, x, y + r + 13); ctx.globalAlpha = 1;
        continue;
      }
      // 소원 점
      const w = N.w, col = N.g.color;
      let r = N.r * zr;
      const born = N.born ? Math.min(1, (now - N.born) / 900) : 1;
      if (born < 1) r *= 0.3 + born * 0.7 + Math.sin(born * Math.PI) * 0.6;
      const tw = 0.75 + Math.sin(t * 1.7 + N.tw) * 0.25;
      const a = dim ? 0.18 : 1;
      const isHover = N === hover;
      if (S.node === 'star') {
        const R = r * 3.2;
        ctx.globalAlpha = 0.45 * a * tw; ctx.drawImage(glowSpr(col), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1;
        drawStar(x, y, r * 1.5, '#FFFFFF', a * (0.7 + tw * 0.3));
        ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
      } else if (S.node === 'glow') {
        const R = r * 2.4;
        ctx.globalAlpha = a; ctx.drawImage(orbSpr(col), x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = rgba(col, 0.92 * a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
      if (w.is_mine) { // 내 소원 = 금테
        ctx.strokeStyle = `rgba(250,185,91,${a})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, TAU); ctx.stroke();
      }
      if (born < 1) { // 새 소원 = 퍼지는 고리
        ctx.strokeStyle = rgba(col, 1 - born); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r + born * 26, 0, TAU); ctx.stroke();
      }
      if (isHover) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, TAU); ctx.stroke(); }
      // 이름 글자: 옵시디언 모양은 크게 보면 닉네임, 마우스 올린 점은 늘 글 앞부분
      if (isHover || (S.labels && cam.z > 1.35 && !dim)) {
        const txt = isHover ? clip(w.text, 22) : w.nick;
        ctx.font = `${isHover ? 700 : 500} ${isHover ? 13 : 11}px Pretendard, system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        if (isHover) {
          const tw2 = ctx.measureText(txt).width + 16;
          ctx.fillStyle = 'rgba(12,20,36,.82)'; roundRect(x - tw2 / 2, y + r + 8, tw2, 22, 11); ctx.fill();
          ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y + r + 12);
        } else { ctx.fillStyle = 'rgba(234,224,207,.75)'; ctx.fillText(txt, x, y + r + 4); }
      }
    }
  }
  const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n) + '…' : String(s));
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; t += dt;
    step(dt);
    if (follow) {
      const g = follow.kind === 'fit' ? fitTarget() : { x: follow.node.x, y: follow.node.y, z: follow.z };
      const k = 1 - Math.exp(-dt * 8);
      if (g) { cam.x += (g.x - cam.x) * k; cam.y += (g.y - cam.y) * k; cam.z += (g.z - cam.z) * k; }
      if (now > follow.until) follow = null;
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky();
    const lit = near(hover);
    drawLinks(lit);
    drawNodes(lit, now);
  }

  // ── 손 ──
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function onDown(e) {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, pos(e));
    if (pointers.size === 2) { // 두 손가락 = 확대
      const [p1, p2] = [...pointers.values()];
      pinch = { d: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]), z: cam.z }; drag = pan = null; return;
    }
    follow = null;
    const [sx, sy] = pos(e), N = pick(sx, sy);
    if (N && !N.fixed) { drag = { node: N, moved: 0, sx, sy }; heat = Math.max(heat, 0.5); }
    else pan = { sx, sy, cx: cam.x, cy: cam.y, moved: 0, node: N };
  }
  function onMove(e) {
    const p = pos(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if (pinch && pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      cam.z = Math.max(0.4, Math.min(3, pinch.z * Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / pinch.d)); return;
    }
    const [sx, sy] = p;
    if (drag) {
      const [x, y] = toWorld(sx, sy);
      drag.node.x = x; drag.node.y = y; drag.moved += Math.hypot(sx - drag.sx, sy - drag.sy); drag.sx = sx; drag.sy = sy;
      heat = Math.max(heat, 0.35);
    } else if (pan) {
      cam.x = pan.cx - (sx - pan.sx) / cam.z; cam.y = pan.cy - (sy - pan.sy) / cam.z;
      pan.moved = Math.hypot(sx - pan.sx, sy - pan.sy);
    } else {
      const N = pick(sx, sy);
      if (N !== hover) { hover = N; canvas.style.cursor = N && N.kind === 'wish' ? 'pointer' : 'grab'; onHover?.(N?.w || null); }
    }
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    const clickNode = drag && drag.moved < 6 ? drag.node : pan && pan.moved < 6 ? pan.node : null;
    if (clickNode?.kind === 'wish') { hover = clickNode; onPick?.(clickNode.w); }
    else if (!clickNode && pan && pan.moved < 6) onPick?.(null);
    drag = pan = null;
  }
  function onWheel(e) {
    e.preventDefault();
    follow = null;
    const [sx, sy] = pos(e), [wx, wy] = toWorld(sx, sy);
    cam.z = Math.max(0.4, Math.min(3, cam.z * Math.exp(-e.deltaY * 0.0015)));
    const [nx, ny] = toWorld(sx, sy); cam.x += wx - nx; cam.y += wy - ny;
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', () => { if (!drag && !pan) { hover = null; onHover?.(null); } });
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';

  const api = {
    setWishes,
    start() { if (running) return; resize(); running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resize,
    // 한 번에 자리 잡게 (처음 열 때 흔들림 줄이기)
    settle(n = 160) { for (let i = 0; i < n; i++) { t += 1 / 60; step(1 / 60); } },
    // 그 소원으로 날아가서 1.2초 동안 따라감 (움직이는 점이라)
    focus(id) { const N = byId.get(id); if (N) { hover = N; follow = { kind: 'node', node: N, z: Math.max(cam.z, 1.5), until: performance.now() + 1200 }; } },
    reset() { api.fit(); },
    // 그물 전체가 창 안에 들어오게 (위·아래 버튼 줄 자리 비움)
    // 그물 전체가 창에 꽉 차게 — 1.5초 동안 부드럽게 따라 맞춤 (그물이 자리 잡는 동안). 손대면 멈춤
    fit() {
      if (!W) resize();
      const g = fitTarget(); if (!g) return;
      cam = g; follow = { kind: 'fit', until: performance.now() + 1500 };
    },
    get zoom() { return cam.z; },
    set zoom(z) { follow = null; cam.z = Math.max(0.4, Math.min(3, z)); },
  };
  return api;
}

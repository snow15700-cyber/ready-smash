// 🐋 대어잡이 화면 글자·원 (2D 캔버스, 3D 위에 겹침)
//  칸마다: 기본 원 + 줄어드는 원(혼자 낚시와 같은 약속 — fishing/ring.js로 같이 그림) · 판정 · '!' · 하나·둘·셋·넷
//  2막 줄 풀림 = 시작 원 ~ 점선 끝 원 사이 보라 띠(혼자 낚시 발라드 긴 원과 같은 그림) · 💤 쉬는 중
//  가운데 위: 수심계(300m → 200 → 100 → 수면) · 막·빠르기 · 곡 남은 시간
import { TUNE, at } from './tune.js';
import { ACT_CHAPTERS, REWARDS, depthLabel } from './game.js';
import { laneRects } from './layout.js';
import { uiScale, zoomAt } from '../../util.js';
import { drawBaseRing, drawBurst, drawHoldBand, drawNoteRing, glass, heatColor, mix, outText, quiet, quietM, rr, SERIF } from '../fishing/ring.js';
import { PRE, Q, bar as qBar, fishMark, fitPx, hintBand, hintBandM, qS, soft, splitLines, word } from './quietDraw.js'; // 🌙 조용한 모양 (PC, html.quiet-hud)

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const RING = '#ffb02e', BANG = '#ffd23a', CTR = '#ff5a4a', RELAY = '#38d9ff', HEAVE = '#3ee08a', CHEER = '#ffe066'; // 버티기 · 한 방 · 반격(3막) · 릴레이 · 다 같이 영차 · 응원하기
const BANG_Q = '#ffd347'; // 큰 느낌표 노랑 (원 색과 짝)
const UI = (w, px) => `${w} ${Math.round(px)}px 'Pretendard Variable', system-ui, sans-serif`;
const out = (g, txt, x, y, px, col, lw, serif = false) => (quiet() ? word(g, txt, x, y, px, col, serif) : outText(g, txt, x, y, px, col, lw));
const HINT_DOTS = [['🟠', RING], ['🔵', RELAY], ['🟡', BANG], ['🟣', '#d9c2ff'], ['🟢', HEAVE], ['🔴', CTR]]; // 설명 띠 앞 고리 색
// 📱 휴대폰 (html.quiet-m, quiet-mobile.md 9장): 글자 크기는 휴대폰 기준 따로 · SA = 노치·홈 막대 (page.js resize가 잼)
export const SA = { t: 0, r: 0, b: 0, l: 0 };
export function mBox(W, H) {
  if (!quietM()) return null;
  const land = W > H && H <= 560 && W >= 480, s = Math.min(W, H) >= 700 ? 1.15 : land ? 0.68 : 0.8 * clamp(W / 360, 0.9, 1.12);
  return { land, s, top: SA.t + 112 * s }; // top = 수심계 아래 끝
}
const TXT_M = { '다 같이 연타! (스페이스 · 클릭)': '화면을 빠르게 두드려요!' }; // 키보드 말 대신
// 떠오르는 글자 하나: 작은 설명 줄 = 그림자 글자 · 막 제목(banner)·잡은 순간 = 고운바탕 · 나머지 외침 = 색 + 단단한 그림자
function drawMsg(g, m, u, big = false, maxW = 0) {
  let px = m.size * u;
  if (maxW) { // 📱 안 읽히게 작아지거나 폭을 넘지 않게
    const small = m.lane < 0 && m.size <= 26, t = TXT_M[m.txt] || m.txt; px = fitPx(g, t, small ? (p) => PRE(500, p) : big || m.tag === 'banner' ? SERIF : (p) => PRE(800, p), Math.max(small ? 14 : 13, px), maxW);
    if (small) return soft(g, t, 0, 0, PRE(500, px), m.color === '#ffffff' || m.color === '#fff' ? Q.ink : m.color);
  }
  if (quiet() && m.lane < 0 && m.size <= 26) return soft(g, m.txt, 0, 0, PRE(500, Math.round(px)), m.color === '#ffffff' || m.color === '#fff' ? Q.ink : m.color);
  out(g, m.txt, 0, 0, px, m.color, Math.max(4, px * 0.16), big || m.tag === 'banner');
}

// 🎬 안 A 분할선·내 칸 마감: 생짜 흰 막대 대신 짙은 다크 프레임(6px + 얇은 하이라이트) + 내 칸 코너 브래킷·은은한 글로우
function drawSplitFrame(g, W, H, rects, me, alpha = 1, prog = 1, showMe = true) {
  if (alpha <= 0.01 || prog <= 0.01) return;
  if (quiet()) return splitLines(g, W, H, rects, me, alpha, prog, showMe);
  const port = rects[0].portrait;
  g.save();
  g.globalAlpha = alpha;
  const drawV = (x, y0, len) => {
    const h = len * prog, sy = y0 + (len - h) / 2;
    g.fillStyle = 'rgba(10,18,34,.92)'; g.fillRect(Math.round(x) - 3, sy, 6, h);
    g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(Math.round(x), sy, 1, h);
  };
  const drawH = (y, x0, len) => {
    const w = len * prog, sx = x0 + (len - w) / 2;
    g.fillStyle = 'rgba(10,18,34,.92)'; g.fillRect(sx, Math.round(y) - 3, w, 6);
    g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(sx, Math.round(y), w, 1);
  };
  if (!port) {
    drawV(rects[1].x, 0, H);
    drawV(rects[2].x, 0, H);
  } else {
    const mr = rects[me], tops = rects.filter((r) => r.top);
    const splitX = Math.max(tops[0].x, tops[1].x);
    drawV(splitX, 0, mr.y);
    drawH(mr.y, 0, W);
  }
  if (showMe) {
    const r = rects[me], pad = 6;
    const bx = r.x + pad, by = r.y + pad, bw = r.w - pad * 2, bh = r.h - pad * 2;
    // 은은한 주황 내부 글로우 + 얇은 테두리
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,138,31,.18)'; rr(g, bx, by, bw, bh, 12); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,154,54,.72)'; rr(g, bx, by, bw, bh, 12); g.stroke();
    // 뷰파인더 스타일 4코너 브래킷
    const arm = Math.round(clamp(Math.min(bw, bh) * 0.085, 16, 28));
    const corners = [
      [bx, by, 1, 1], [bx + bw, by, -1, 1],
      [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1],
    ];
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [cx, cy, dx, dy] of corners) {
      g.beginPath(); g.moveTo(cx, cy + dy * arm); g.lineTo(cx, cy); g.lineTo(cx + dx * arm, cy);
      g.lineWidth = 7; g.strokeStyle = 'rgba(10,18,34,.65)'; g.stroke();
      g.lineWidth = 4; g.strokeStyle = '#FF8A1F'; g.stroke();
    }
  }
  g.restore();
}

let tutShade = 0; // 📖 연습 양옆 그늘 진하기 (0~1, 부드럽게 바뀜)
export function drawHud(g, W, H, G, world) {
  g.clearRect(0, 0, W, H);
  if (G.mode === 'cine' && G.cine) return drawCine(g, W, H, G);
  if (G.mode === 'result' && G.plaza) return; // 🐋 광장 배: 결과 창 뒤는 선착장 모습만
  const rects = laneRects(W, H, G.me), port = rects[0].portrait;
  const u = port ? clamp(Math.min(W * 1.15, H) / 720, 0.62, 1.05) : rects[G.me].u;
  const R = G.R, S = R?.sch, rt = R ? G.rtNow() : 0, qt = quiet(), M = mBox(W, H), K = M ? M.s : qS(W, H), fl = (px) => (M ? Math.max(13, px) : px); // M = 📱 · fl = 휴대폰에서 글자 바닥 13px · qt = 🌙 조용한 모양 · K = 그 글자 크기 배율

  // 🎬 막 사이 시네마틱 투표·룰렛: 플레이 HUD(수심계·원·분할선)는 걷어내고 21:9 검은 영화 띠 + 은은한 가장자리 비네팅만
  if (G.vote && (G.mode === 'vote' || G.mode === 'roulette')) {
    const bar = port ? Math.min(H * 0.065, 44) : cineBarH(W, H, TUNE.cineBar || 21);
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    vg.addColorStop(0, 'rgba(8,14,28,0)');
    vg.addColorStop(1, 'rgba(6,10,22,.46)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
    return;
  }

  // 🎬 2단계 마지막 한 방 '풀스크린 철퍼덕': 3칸 분할이 21:9 넓은 1화면으로 합쳐짐
  if (G.mode === 'play' && R?.finalSplat && R.caught) {
    const el = Math.max(0, rt - R.finalSplat.t0), merge = clamp(el / 0.28, 0, 1);
    const bar = cineBarH(W, H, TUNE.cineBar || 21) * (1 - (1 - merge) ** 3);
    if (merge < 1) drawSplitFrame(g, W, H, rects, G.me, 1 - merge, 1, false);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
    for (const m of G.msgs) {
      const r = m.lane < 0 ? null : rects[m.lane];
      const x = r ? r.cx : W / 2, k = m.t / m.life;
      const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : k < 0.22 ? 1.1 - (k - 0.12) : 1;
      g.save(); g.globalAlpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1; g.translate(x, Math.max(bar + 48 * u, H * m.y) - k * m.rise); g.scale(pop, pop);
      drawMsg(g, m, u, true, M ? (r && !r.portrait ? r.w : W) - 24 : 0);
      g.restore();
    }
    if (R.flash > 0) { g.fillStyle = `rgba(255,255,255,${R.flash * 0.42})`; g.fillRect(0, 0, W, H); }
    return;
  }

  // 칸: 번쩍(당김·'!') · 안 A 분할 프레임 · 내 칸 브래킷
  for (let i = 0; i < 3; i++) {
    const f = R?.laneFx[i], r = rects[i];
    if (f && f.flash > 0) { g.fillStyle = `rgba(${f.col},${Math.min(0.35, f.flash * 0.3)})`; g.fillRect(r.x, r.y, r.w, r.h); }
  }
  drawSplitFrame(g, W, H, rects, G.me, 1, 1, true);
  // 이름·칭호 = 머리 위(world.setNames, 광장처럼 — 사용자 12/5)
  if (!R) return;

  // 📖 막 연습(튜토리얼): 화면 양옆을 살짝 어둡게 → '지금은 연습'이 한눈에 (사용자 12/7). 진짜 막이 되면 0.4초쯤에 걷힘
  tutShade += ((R.tut && !R.done ? 1 : 0) - tutShade) * 0.12;
  if (tutShade > 0.01) {
    const sw = W * (port ? Math.min(0.14, TUNE.tutShadeW) : TUNE.tutShadeW), a = TUNE.tutShade * tutShade;
    for (const [x0, x1] of [[0, sw], [W, W - sw]]) {
      const sg = g.createLinearGradient(x0, 0, x1, 0);
      const sc = qt ? '30,22,40' : '6,12,30'; sg.addColorStop(0, `rgba(${sc},${a})`); sg.addColorStop(0.45, `rgba(${sc},${a * 0.55})`); sg.addColorStop(1, `rgba(${sc},0)`);
      g.fillStyle = sg; g.fillRect(Math.min(x0, x1), 0, sw, H);
    }
  }

  // 🔥 열기(물고기가 가까워질수록 — 혼자 낚시 '달아오름'과 같은 색): 화면 가장자리 빛이 박마다 숨쉼 · 큰 박엔 더 · 칸마다 기본 원 둘레 빛
  const hv = (R.hypeV || 0) * 3, hc = heatColor(hv), beatK = R.pulse * (R.accent ? 1.6 : 1);
  if (hv > 0.02) {
    const a = Math.min(1, hv / 3) * (0.3 + beatK * 0.18);
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.hypot(W, H) / 2);
    vg.addColorStop(0, `rgba(${hc},0)`); vg.addColorStop(1, `rgba(${hc},${a})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    if (hv > 2 && R.accent && R.pulse > 0.5) { g.fillStyle = `rgba(255,255,255,${(R.pulse - 0.5) * 0.12 * (hv - 2)})`; g.fillRect(0, 0, W, H); } // 마지막 단계: 마디 첫 박에 화면이 살짝 번쩍
  }

  // 🌊🐳 3막 방해 (2e): 배경만 가림 — 원은 이 위에 그려서 보임. 물안개 = 하얀 안개 · 물벼락 = 하얀 물보라가 확 덮었다 흘러내림
  const fogV = R.fogV || 0;
  // 🐳 물안개 때 줄어드는 원 진하기: 남은 몫 k가 fogFrom → fogTo 사이에서 1 → fogMin (기본 원에 닿기 전에 사라짐)
  // 원마다 한 번 정함: 줄어들기 시작한 박(start)이 물안개 구간 안이면 그 원은 끝까지 물안개 규칙 (안개가 끼는·걷히는 중이라고 중간에 바뀌지 않게 — 12/5 '들쭉날쭉' 고침)
  //  물안개 원 진하기 = 줄어든 몫 p(0 막 나타남 ~ 1 닿음): 0~fogFrom(30%) 그대로 · ~fogTo(85%) 점점 옅어짐 · 그 뒤 안 보임(fogMin) (사용자 확정 12/5)
  const fogs = R.fogs || [];
  const fogged = (e, key, start) => { if (e[key] !== undefined) return e[key]; const on = fogs.some((f) => start >= f.from && start < f.to); if (rt >= S.timeOf(start)) e[key] = on; return on; }; // 시작 박이 지나야 굳힘
  // 나타나기: 보통 원은 줄어드는 길의 첫 ⅓ 동안 천천히 진해짐 → 물안개 원은 그러면 '꽉 찬' 때가 한순간뿐이라 안 보임(12/5 '아예 안 보여' 원인) → 물안개 원은 첫 8%에 바로 진해짐
  const appear = (on, k) => clamp((1 - k) / (on ? 0.08 : 1 / 3), 0, 1);
  const fogFade = (on, k) => on ? TUNE.fogMin + (1 - TUNE.fogMin) * clamp((TUNE.fogTo - (1 - k)) / Math.max(0.01, TUNE.fogTo - TUNE.fogFrom), 0, 1) : 1;
  if (fogV > 0.01) {
    const fg = g.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, `rgba(240,248,255,${0.55 * fogV})`); fg.addColorStop(0.55, `rgba(240,248,255,${0.35 * fogV})`); fg.addColorStop(1, `rgba(240,248,255,${0.5 * fogV})`);
    g.fillStyle = fg; g.fillRect(0, 0, W, H);
  }
  if (R.wave) {
    const k = (rt - R.wave.t) / R.wave.life;
    if (k >= 1 || k < 0) { if (k >= 1) R.wave = null; }
    else {
      const a = k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88, drop = k * H * 0.25;
      g.fillStyle = `rgba(235,247,255,${0.82 * a})`; g.fillRect(0, 0, W, H);
      g.fillStyle = `rgba(255,255,255,${0.9 * a})`;
      for (let j = 0; j < 46; j++) { const px = ((j * 137.5) % 100) / 100 * W, py = ((j * 61.8) % 100) / 100 * H + drop * (0.5 + (j % 5) / 5), r = (18 + (j * 7) % 40) * u; g.beginPath(); g.ellipse(px, py, r, r * 1.3, 0, 0, 7); g.fill(); }
    }
  }
  // 기본 원 + 줄어드는 원 (칸마다 — 모바일 2+1에서도 칸별 중심·크기에 맞춤)
  for (let i = 0; i < 3; i++) {
    const lr = rects[i], x = lr.cx, cy = lr.cy, br = lr.br, lu = lr.u, mine = lr.mine;
    const maxR = Math.min(lr.w * 0.47, lr.h * 0.45);
    const pk = mine ? G.pressFx : 0, pt = 1 - pk, squash = pk > 0 ? -0.14 * Math.sin(pt * Math.PI * 2) * (1 - pt * 0.6) : 0;
    const pr = br * (1 + R.pulse * 0.12 + squash);
    if (pk > 0) { g.fillStyle = `rgba(255,255,255,${pk * 0.28})`; g.beginPath(); g.arc(x, cy, pr, 0, 7); g.fill(); }
    if (hv > 0.02) { // 기본 원 둘레 빛 (열기)
      const gr = g.createRadialGradient(x, cy, pr * 0.9, x, cy, pr * (1.5 + hv * 0.25 + beatK * 0.25));
      gr.addColorStop(0, `rgba(${hc},${Math.min(1, hv / 2) * (0.5 + R.pulse * 0.3) * (qt ? 0.55 : 1)})`); gr.addColorStop(1, `rgba(${hc},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, cy, pr * 2.6, 0, 7); g.fill();
    }
    if (R.hypeFlash > 0) { const k = 1 - R.hypeFlash; g.globalAlpha = R.hypeFlash; g.lineWidth = 6 * lu; g.strokeStyle = `rgb(${hc})`; g.beginPath(); g.arc(x, cy, pr * (1 + k * 3), 0, 7); g.stroke(); g.globalAlpha = 1; } // 한 단계 오를 때 빛 고리
    g.globalAlpha = mine ? 1 : 0.82;
    drawBaseRing(g, x, cy, pr, lu, { pulse: R.pulse, rim: hv > 0.5 ? `rgb(${mix('255,255,255', hc, Math.min(1, (hv - 0.5) / 2) * 0.6)})` : mine ? '#ffffff' : 'rgba(255,255,255,.85)' });
    g.globalAlpha = 1;
    if (R.done) continue;
    let inLabel = null; // 🔵🟢 원 안 글자(12/8 '무슨 원인지 모르겠다'): 이 칸에서 가장 먼저 닿을 릴레이·영차 원 하나만
    for (const e of R.evs) {
      if (e.lane !== i) continue;
      if (e.kind === 'reel' && e.tail === null) { // 줄 풀림: 시작 원 ~ 끝 원 띠. 시작을 맞추면 기본 원부터 띠가 밝게 (꾹 누르는 중)
        const a = e.act, ap = Math.max(0.05, S.timeOf(at('shrink', a))), kH = (e.t - rt) / ap, kT = (e.tEnd - rt) / ap;
        if (kH <= 1) {
          const rad = (k) => Math.min(br * (1 + clamp(k, 0, 1.15) * (at('ringStart', a) - 1)), maxR);
          const sh = at('shrink', a);
          const fh = fogged(e, 'fog', e.beat - sh);
          g.globalAlpha = appear(fh, kH) * (e.res ? fogFade(fogged(e, 'fogT', e.end - sh), kT) : fogFade(fh, kH)); // 물안개: 꾹 시작 원 · 꾹 누르는 중엔 끝 원(뗄 때)도 흐려짐
          drawHoldBand(g, x, cy, e.res ? pr : rad(kH), rad(kT), lu, { held: !!e.res, tail: kT <= 1.15 });
          g.globalAlpha = 1;
        }
      }
      if (e.res) continue;
      const spike = e.kind === 'spike', ctr = e.kind === 'counter', hvEv = e.kind === 'heave', rel = e.kind === 'relay', a = e.act;
      const beats = spike ? Math.min(at('spikeShrink', a), e.beat - e.bang) : (ctr || hvEv) ? e.beat - e.warn : at('shrink', a); // 반격·영차 원은 예고부터 줄어듦
      const t0 = S.timeOf(e.beat - beats), k = (e.t - rt) / Math.max(0.05, e.t - t0);
      if (k > 1 || k < -0.3) continue;
      const big = spike ? at('spikeRingStart', a) : at('ringStart', a);
      const r = Math.min(br * (1 + Math.max(0, k) * (big - 1)), maxR);
      // 🐳 물안개: 당김·꾹 시작·반격·릴레이·영차 원이 줄어들수록 흐려짐. 기본 원·'!' 원은 또렷
      const fo = !spike && fogged(e, 'fog', e.beat - beats), fade = fogFade(fo, k);
      const col = spike ? (e.boost >= 2 ? '#ff9e2c' : e.boost >= 1 ? '#fff08a' : BANG) : ctr ? CTR : hvEv ? HEAVE : rel ? RELAY : RING;
      const fill = ctr ? 'rgba(255,90,74,.12)' : hvEv ? 'rgba(62,224,138,.14)' : spike && e.boost >= 1 ? 'rgba(255,230,110,.22)' : undefined;
      drawNoteRing(g, x, cy, r, lu * (spike ? (e.boost >= 1 ? 1.28 : 1.15) : 1), col, { big: spike || ctr || hvEv, alpha: appear(fo, k) * fade, fill });
      if ((rel || hvEv) && !inLabel && k >= -0.15) inLabel = { e, a: appear(fo, k) * fade };
    }
    if (inLabel) { // 기본 원 가운데: 릴레이 = 순서 번호(전체 순서 1·2·3…) · 영차 = '영차!'
      const { e } = inLabel, rel = e.kind === 'relay';
      g.globalAlpha = Math.max(0.35, inLabel.a);
      if (rel) out(g, `${e.ri + 1}`, x, cy + 2 * lu, br * 1.15, '#bff3ff', 6 * lu);
      else out(g, '영차!', x, cy + 2 * lu, M ? Math.max(11, br * 0.62) : br * 0.62, '#c8ffd9', 5 * lu);
      g.globalAlpha = 1;
    }
    // 📣 '!' 응원하기 작은 원 (둘·셋 박, '!' 안 받은 칸 — 안 눌러도 벌칙 없음)
    let hasCheer = false;
    for (const c of R.cheers || []) {
      if (c.lane !== i || c.hit !== null || c.sp.res) continue;
      const beats = 1.2, t0 = S.timeOf(c.beat - beats), k = (c.t - rt) / Math.max(0.05, c.t - t0);
      if (k > 1 || k < -0.25) continue;
      hasCheer = true;
      const r = Math.min(br * 0.85 * (1 + Math.max(0, k) * 2.1), maxR * 0.9);
      drawNoteRing(g, x, cy, r, lu * 0.85, CHEER, { alpha: clamp((1 - k) / 0.25, 0, 1) * 0.92 });
    }
    if (hasCheer) out(g, '📣 응원하기!', x, cy + br + 32 * lu, fl(16 * lu), '#ffe875', 4);
  }
  // 판정 (맞춘 원) + Perfect 불꽃 — 혼자 낚시 ring.js 그대로 유지 (안 A)
  for (const e of R.marks) {
    const kk = (rt - e.at) / 0.5; if (kk > 1 || kk < 0) continue;
    const lr = rects[e.lane], x = lr.cx, cy = lr.cy, br = lr.br, lu = lr.u, mine = lr.mine, spike = e.big;
    const col = e.res === 'Perfect' ? '#ffb02e' : e.res === 'Good' ? '#7fe3a0' : '#c9d3e0';
    g.globalAlpha = 1 - kk;
    out(g, e.res, x, cy - br - 22 * lu - kk * 20, fl((e.res === 'Perfect' ? 28 : 24) * lu * (spike ? 1.3 : 1)), col, 5);
    if (mine && e.res !== 'Perfect' && Math.abs(e.d) < 0.29) out(g, e.d < 0 ? `◀ ${e.res === 'Miss' ? '너무' : '조금'} 빨라요` : `${e.res === 'Miss' ? '너무' : '조금'} 늦어요 ▶`, x, cy + br + 24 * lu + kk * 10, fl(15 * lu), e.d < 0 ? '#8fd0ff' : '#ffb3a0', 4);
    if (e.res !== 'Miss') { g.lineWidth = 4; g.strokeStyle = col; g.beginPath(); g.arc(x, cy, br * (1 + kk * 0.8), 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    if (e.res === 'Perfect') drawBurst(g, x, cy, br, lu, kk, spike);
  }
  // '!' (긴장 4박 동안 그 칸 위에 큰 느낌표 + 📣 응원 성공 시 금빛 광채·응원 빛줄기)
  for (const e of R.evs) {
    if (e.kind !== 'spike' || R.done) continue;
    const t0 = S.timeOf(e.bang); if (rt < t0 || rt > e.t + 0.15 || e.res) continue;
    const sr = rects[e.lane], sx = sr.cx, scy = sr.cy, sbr = sr.br, su = sr.u;
    if (e.boost >= 1) {
      const glow = g.createRadialGradient(sx, scy, sbr * 0.6, sx, scy, sbr * 2.5);
      glow.addColorStop(0, e.boost >= 2 ? `rgba(255,160,45,${qt ? 0.36 : 0.55})` : `rgba(255,230,110,${qt ? 0.3 : 0.48})`);
      glow.addColorStop(1, 'rgba(255,215,70,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(sx, scy, sbr * 2.5, 0, 7); g.fill();
      g.save(); g.strokeStyle = e.boost >= 2 ? 'rgba(255,175,60,.72)' : 'rgba(255,232,120,.62)'; g.lineWidth = 5 * su; g.setLineDash([12 * su, 8 * su]);
      for (let l = 0; l < 3; l++) if (l !== e.lane && !R.evs.some((x) => x.kind === 'spike' && x.bang === e.bang && x.lane === l)) { // 응원한 칸에서만 빛줄기
        const lr = rects[l];
        g.beginPath(); g.moveTo(lr.cx, lr.cy); g.quadraticCurveTo((lr.cx + sx) / 2, Math.min(lr.cy, scy) - 44 * su, sx, scy); g.stroke();
      }
      g.restore();
    }
    const pop = rt - t0 < 0.12 ? 0.5 + (rt - t0) / 0.12 * 0.7 : 1.2 - Math.min(0.2, (rt - t0 - 0.12));
    const badgeY = M ? (port && !sr.top ? sr.y + Math.min(92 * su, sr.h * 0.18) : Math.max(M.top + 40 * su, sr.y + sr.h * (port ? 0.42 : 0.36))) : port ? sr.y + (sr.top ? Math.max(76, sr.h * 0.34) : Math.min(92 * su, sr.h * 0.18)) : (qt ? 168 : 136) * su;
    g.save(); g.translate(M?.land ? sx - sr.w * 0.3 : sx, badgeY); g.scale(pop, pop); // 📱 눕히면 '하나·둘'과 안 겹치게 왼쪽으로
    if (qt) { word(g, '!', 0, 0, (e.boost >= 1 ? 128 : 112) * su, e.boost >= 2 ? '#ff9428' : BANG_Q); g.restore(); continue; } // 동그라미 없이 큰 느낌표 하나 (응원받으면 더 크게)
    g.fillStyle = e.boost >= 2 ? '#ff9428' : e.boost >= 1 ? '#ffe875' : '#ffd23a'; g.beginPath(); g.arc(0, 0, (e.boost >= 1 ? 38 : 34) * su, 0, 7); g.fill();
    g.lineWidth = 5 * su; g.strokeStyle = e.boost >= 1 ? '#fff7d0' : 'rgba(10,25,45,.7)'; g.stroke();
    out(g, e.boost >= 1 ? '📣!' : '!', 0, 2 * su, (e.boost >= 1 ? 34 : 50) * su, '#ffffff', 6);
    g.restore();
  }
  // 💪 '끌어올려!!' 연타 게이지 (12/8): 화면 가운데 큰 막대(40%·70% 눈금) + 남은 시간 + 칸마다 누른 수
  if (R.mash && qt) drawMashQuiet(g, W, H, G, rects, u, port, M?.land);
  else if (R.mash) {
    const M = R.mash, v = M.view, k = v.gauge, lo = TUNE.mashLo ?? 0.4, hi = TUNE.mashHi ?? 0.7;
    const bw = Math.min(W * 0.62, 640 * u), bh = 30 * u, bx = W / 2 - bw / 2, by = H * (port ? 0.36 : 0.4);
    const shake = !M.fin && G.pressFx > 0 ? G.pressFx * 3 * u : 0;
    g.save(); g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    g.fillStyle = 'rgba(8,20,40,.72)'; rr(g, bx - 6 * u, by - 6 * u, bw + 12 * u, bh + 12 * u, (bh + 12 * u) / 2); g.fill();
    const col = k >= 1 ? '#ffd23a' : k >= hi ? '#ffb02e' : k >= lo ? '#ff8a3a' : '#ff6a5a';
    if (k > 0) { g.fillStyle = col; rr(g, bx, by, Math.max(bh, bw * k), bh, bh / 2); g.fill(); }
    if (k >= 1) { g.globalAlpha = 0.5 + 0.5 * Math.sin(performance.now() / 80); g.lineWidth = 4 * u; g.strokeStyle = '#fff7c0'; rr(g, bx - 6 * u, by - 6 * u, bw + 12 * u, bh + 12 * u, (bh + 12 * u) / 2); g.stroke(); g.globalAlpha = 1; }
    for (const f of [lo, hi]) { const x = bx + bw * f; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x - 1.5 * u, by - 4 * u, 3 * u, bh + 8 * u); } // 40%·70% 눈금 (주사위 글자는 안 보임, 사용자 12/8)
    out(g, `${Math.round(k * 100)}%`, W / 2, by + bh / 2 + 1, 22 * u, '#ffffff', 5);
    if (!M.fin) out(g, `${v.left.toFixed(1)}초`, bx + bw + 46 * u, by + bh / 2, 20 * u, '#ffffff', 4);
    g.restore();
    for (let l = 0; l < 3; l++) { // 칸마다 누른 수 (기본 원 아래)
      const lr = rects[l], n = v.taps[G.toG ? G.toG(l) : l] || 0;
      out(g, `💪 ${n}`, lr.cx, lr.cy + lr.br + 30 * lr.u, 22 * lr.u, l === G.me ? '#ffd23a' : '#ffffff', 5);
    }
  }
  // 💤 쉬는 중 (2막 쉬는 제약: 한 방 친 사람 · 꾹 버틴 사람) — 머리 위 이름표 위
  for (const rs of R.rests) {
    if (R.done || rt < S.timeOf(rs.from) || rt >= S.timeOf(rs.to)) continue;
    const lr = rects[rs.lane], lu = lr.u;
    const hp = world.toScreen(rs.lane, world.tagPos(rs.lane), W, H);
    const x = lr.cx, y = M && lr.mine && (port || !R.tut) ? (port ? lr.y + 56 : lr.cy + lr.br + 24) : Math.max(lr.y + (M && lr.y < M.top ? M.top + 12 : lr.top ? 68 : 26), hp.y - 54 * lu); // 📱 내 칸: 말풍선 아래 (눕히면 원 아래)
    if (qt) { soft(g, rs.why === 'reel' ? "쉬는 중 · 다음 '!' 패스" : '한숨 돌리는 중', x, y, PRE(500, Math.round(18 * Math.max(0.8, lu))), '#dcc9ff'); continue; }
    g.font = UI(800, 13 * lu + 1); const txt = rs.why === 'reel' ? (lr.top ? "💤 다음 '!' 패스" : "💤 쉬는 중 · 다음 '!' 패스") : '💤 한숨 돌리는 중', tw = g.measureText(txt).width + 18;
    g.fillStyle = 'rgba(120,90,200,.78)'; rr(g, x - tw / 2, y - 12 * lu, tw, 24 * lu, 12 * lu); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + 1);
  }
  // 💬 머리 위 말풍선 ('에이…', 빈 박자 응원 추임새)
  for (const bb of R.bubbles || []) {
    const k = bb.t / bb.life; if (k >= 1) continue;
    const lr = rects[bb.lane], lu = lr.u;
    const hp = world.toScreen(bb.lane, world.tagPos(bb.lane), W, H);
    const x = clamp(lr.cx, lr.x + 48, lr.x + lr.w - 48), y = Math.max(lr.y + (M && lr.y < M.top ? M.top + 12 : lr.top ? 68 : 26), hp.y - 48 * lu) - k * 14 * lu;
    const a = k < 0.12 ? k / 0.12 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    g.save(); g.globalAlpha = a;
    if (qt) {
      const bp = fl(Math.round(19 * lu)); g.font = PRE(600, bp); const tw = g.measureText(bb.txt).width + (M ? bp * 1.35 : 26 * lu), bh = M ? bp * 1.8 : 34 * lu;
      g.fillStyle = 'rgba(30,24,45,.91)'; rr(g, x - tw / 2, y - bh / 2, tw, bh, 4); g.fill();
      g.beginPath(); g.moveTo(x - 6 * lu, y + bh / 2); g.lineTo(x + 6 * lu, y + bh / 2); g.lineTo(x, y + bh / 2 + 7 * lu); g.closePath(); g.fill();
      g.fillStyle = Q.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(bb.txt, x, y + 1); g.restore(); continue;
    }
    g.font = UI(800, 16 * lu + 1); const tw = Math.max(52 * lu, g.measureText(bb.txt).width + 24 * lu), bh = 28 * lu;
    g.fillStyle = 'rgba(255,255,255,.94)'; g.strokeStyle = 'rgba(20,35,65,.35)'; g.lineWidth = 2;
    rr(g, x - tw / 2, y - bh / 2, tw, bh, 14 * lu); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 6 * lu, y + bh / 2 - 1); g.lineTo(x + 6 * lu, y + bh / 2 - 1); g.lineTo(x, y + bh / 2 + 8 * lu); g.closePath(); g.fill();
    g.fillStyle = '#1b2a44'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(bb.txt, x, y + 1);
    g.restore();
  }
  // 떠오르는 글자 (칸 가운데 · lane −1 = 화면 가운데)
  for (const m of G.msgs) {
    const lr = m.lane < 0 ? null : rects[m.lane], lu = lr ? lr.u : u;
    let x = lr ? lr.cx : W / 2, baseY; const k = m.t / m.life;
    if (lr) {
      const ly = m.y + (m.y > 0.25 && m.y < 0.6 ? TUNE.ringY - 0.6 : 0);
      baseY = lr.y + lr.h * clamp(ly, 0.2, 0.86);
      if (M && ly < 0.35) { // 📱 수심계 아래로 · 내 칸은 가운데 큰 글자가 떠 있으면 비켜서 왼쪽 위로
        if (lr.mine && G.msgs.some((n) => n.lane < 0 && n.tag !== 'hint' && n.y < 0.5)) { baseY = port ? lr.y + 28 : M.top + 14; x -= lr.w * 0.3; }
      }
    } else {
      // 세로 모바일에서 중앙 공용 배너는 내 칸 위쪽(수심계·가로선과 안 겹치게)
      baseY = port ? (m.y > 0.6 ? rects[G.me].y + rects[G.me].h * 0.86 : rects[G.me].y + rects[G.me].h * clamp(m.y, 0.18, 0.48)) : H * m.y;
      if (M) baseY = m.tag === 'hint' ? H - SA.b - (M.land ? 34 : 60 * K) : M.land && m.y < 0.6 ? M.top + 22 + H * Math.max(0, m.y - 0.21) : baseY; // 📱 설명 띠 = 맨 아래 · 눕히면 수심계 아래부터
    }
    if (M && lr) baseY = Math.max(baseY, M.top + 12 + k * m.rise);
    const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : k < 0.22 ? 1.1 - (k - 0.12) : 1;
    g.save(); g.globalAlpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1; g.translate(x, baseY - k * m.rise); g.scale(pop, pop);
    if (m.tag === 'hint' && !quiet()) { // 📖 연습 설명: 어두운 띠 위에 또렷하게 (12/8)
      g.font = UI(800, m.size * lu); const tw = Math.min(W * 0.96, g.measureText(m.txt).width * 1.08 + 44 * lu), th = m.size * lu * 1.6;
      g.fillStyle = 'rgba(8,20,40,.72)'; rr(g, -tw / 2, -th / 2, tw, th, th / 2); g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(143,224,255,.7)'; g.stroke();
    }
    if (M && m.tag === 'hint') hintBandM(g, m.txt, M.land ? 14.5 : 19 * K, M.land ? W - 2 * Math.max(SA.l, SA.r) : W, HINT_DOTS);
    else if (quiet() && m.tag === 'hint') hintBand(g, m.txt, m.size * lu * 0.92, W, HINT_DOTS); else drawMsg(g, m, lu, false, M ? (lr ? lr.w : W) - 20 : 0);
    g.restore();
  }
  // 🎬 2단계 '!' 4박 집중 모드: 위아래 검은 영화 띠 살짝 좁혀 들어옴 · 한 방 Perfect 순간 확 열리며 번쩍 (수심계·원은 안 가림)
  if (R.focusV > 0.01) {
    const fb = Math.min(H * (port ? 0.045 : 0.075), port ? 36 : 58) * R.focusV;
    g.fillStyle = `rgba(0,0,0,${0.88 * R.focusV})`;
    g.fillRect(0, 0, W, fb); g.fillRect(0, H - fb, W, fb);
  }
  if (R.focusOpen > 0.01) {
    const ob = Math.min(H * 0.04, 32) * R.focusOpen;
    g.fillStyle = `rgba(255,245,190,${R.focusOpen * 0.45})`;
    g.fillRect(0, 0, W, ob); g.fillRect(0, H - ob, W, ob);
  }
  // 한 방 성공: 화면 번쩍
  if (R.flash > 0) { g.fillStyle = `rgba(255,255,255,${R.flash * 0.35})`; g.fillRect(0, 0, W, H); }

  if (qt) drawDepthQuiet(g, W, G, R, S, rt, K, hv, beatK, hc);
  // 수심계 (가운데 위 — 세로 모바일에선 좁아지지 않게 W - 28까지 확장 + 컴팩트 높이)
  else {
    zoomAt(g, uiScale(), W / 2, 0); // 🔍 수심계 창 크기 80% (design.md 6-2)
    const w = port ? Math.min(310, W - 46) : Math.min(300, W * 0.36);
    const padX = port ? 12 : 14, boxH = port ? 52 : 64, x = W / 2 - w / 2, y = port ? 8 : 14;
    glass(g, x - padX, y, w + padX * 2, boxH, port ? 14 : 18);
    g.font = UI(800, port ? 11.5 : 13); g.fillStyle = 'rgba(255,255,255,.88)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const bet = G.run?.caught.length ? ` · 걸어 둔 ${G.run.caught.map((a) => REWARDS[a]).join(' ')}` : '';
    const titleTxt = R.tut ? `📖 ${R.a + 1}막 연습 · ${S.bpm} BPM${bet}` : `🐋 ${R.a + 1}막 ${REWARDS[R.a]} · ${S.bpm} BPM${bet}`;
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,18,38,.72)'; g.lineWidth = 3;
    g.strokeText(titleTxt, W / 2, y + (port ? 13 : 15), w + padX * 1.6);
    g.fillText(titleTxt, W / 2, y + (port ? 13 : 15), w + padX * 1.6);
    const n = R.need + 1, y2 = y + (port ? 34 : 42);
    g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, x, y2 - 3, w, 6, 3); g.fill();
    const fill = clamp(R.depth / (n - 1), 0, 1);
    g.fillStyle = hv > 0.02 ? `rgb(${mix('127,227,160', hc, Math.min(1, hv / 2))})` : '#7fe3a0'; rr(g, x, y2 - 3, w * fill, 6, 3); g.fill();
    for (let i = 0; i < n; i++) {
      const px = x + (w * i) / (n - 1), done = i <= R.depth;
      g.fillStyle = done ? '#7fe3a0' : 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(px, y2, port ? 5 : 6, 0, 7); g.fill();
      g.font = UI(700, port ? 10 : 11); g.fillStyle = done ? '#fff' : 'rgba(255,255,255,.72)';
      g.lineWidth = 2.5; g.strokeText(depthLabel(i, R.need), px, y2 + (port ? 12 : 14));
      g.fillText(depthLabel(i, R.need), px, y2 + (port ? 12 : 14));
    }
    g.font = UI(400, (port ? 15 : 17) + hv * 1.2 + beatK * hv * 0.8); g.fillText(hv > 2 ? '🔥' : '🐟', x + w * fill, y2 - (port ? 10 : 12) - beatK * Math.min(2, hv)); // 가까워질수록 크게 · 박마다 통통
    // 막 남은 시간 (얇은 막대)
    const end = S.timeOf(S.total), left = clamp(1 - rt / end, 0, 1);
    const ty = y + boxH + 4;
    g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, x - padX, ty, w + padX * 2, 5, 2.5); g.fill();
    g.fillStyle = left < 0.15 ? '#ff7a6a' : 'rgba(255,255,255,.8)'; if (!R.ot) { rr(g, x - padX, ty, (w + padX * 2) * left, 5, 2.5); g.fill(); }
    else { g.globalAlpha = 0.2 + 0.8 * R.pulse; g.fillStyle = '#ff7a6a'; rr(g, x - padX, ty, w + padX * 2, 5, 2.5); g.fill(); g.globalAlpha = 1; } // 추가시간: 글자 없이 빨간 막대가 박마다 깜빡 (사용자 12/5)
    g.restore();
  }
  // 안내 (처음 몇 박)
  if (!R.tut && rt < S.timeOf(8) && rt > S.timeOf(-1)) { // 연습 땐 파란 안내 글이 대신
    g.globalAlpha = 0.9;
    const tipTxt = port ? '내 칸(아래)에 원이 오면 · 닿을 때 터치!' : '내 칸에 원이 오면 · 원이 닿을 때 스페이스(클릭)';
    if (M) soft(g, port ? '아래 내 칸에 원이 닿을 때 화면을 눌러요' : '가운데 칸에 원이 닿을 때 화면을 눌러요', W / 2, H - SA.b - (M.land ? 26 : 44 * K), PRE(500, M.land ? 14 : 19 * K));
    else if (qt) soft(g, tipTxt, W / 2, H - 74 * K, PRE(500, Math.round(24 * K)));
    else out(g, tipTxt, W / 2, H - (port ? 46 : 92 * u + 14), (port ? 15 : 17 * u), '#fff', 5);
    g.globalAlpha = 1;
  }
}

// 🌙 수심계 (조용한 모양): 상자 없이 — 왼쪽 '1막 참치' · 오른쪽 빠르기·걸어 둔 것 / 얇은 막대 위를 물고기 그림자가 수면으로 / 수심 글자 / 남은 시간 줄
function drawDepthQuiet(g, W, G, R, S, rt, K, hv, beatK, hc) {
  const top = g.createLinearGradient(0, 0, 0, 150 * K);
  top.addColorStop(0, 'rgba(30,22,40,.62)'); top.addColorStop(1, 'rgba(30,22,40,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 150 * K);
  zoomAt(g, K, W / 2, 0); if (quietM()) g.translate(0, SA.t / K - (SA.t ? 8 : 10)); // 📱 노치 아래
  const w = Math.min(430, W / K - 40), x = W / 2 - w / 2, y = 62, n = R.need + 1;
  const bet = G.run?.caught.length ? `걸어 둔 ${G.run.caught.map((a) => REWARDS[a]).join(' ')} · ` : '';
  soft(g, R.tut ? `${R.a + 1}막 연습` : `${R.a + 1}막 ${REWARDS[R.a]}`, x, 29, SERIF(27), Q.ink, 'left');
  soft(g, `${bet}${S.bpm} BPM`, x + w, 31, PRE(400, 18), Q.sub, 'right');
  const fill = clamp(R.depth / (n - 1), 0, 1);
  qBar(g, x, y, w, 5, fill, hv > 0.02 ? `rgb(${mix('255,212,138', hc, Math.min(1, hv / 2) * 0.7)})` : Q.gold);
  for (let i = 0; i < n; i++) {
    const px = x + (w * i) / (n - 1), done = i <= R.depth;
    g.fillStyle = 'rgba(24,16,34,.75)'; g.fillRect(px - 2.5, y - 5, 5, 15); g.fillStyle = done ? Q.gold : Q.ink; g.fillRect(px - 1, y - 3.5, 2, 12);
    soft(g, depthLabel(i, R.need), px, y + 25, PRE(i === R.depth ? 700 : 400, 17), i === R.depth ? Q.gold : Q.sub, i ? (i === n - 1 ? 'right' : 'center') : 'left');
  }
  fishMark(g, x + w * fill, y + 2, 1 + hv * 0.08 + beatK * hv * 0.05, Q.gold); // 가까워질수록 크게 · 박마다 통통
  // 남은 시간: 얇은 줄 (15% 아래면 빨강 · 추가시간 = 박마다 깜빡, 사용자 12/5)
  const left = clamp(1 - rt / S.timeOf(S.total), 0, 1), ty = y + 43;
  if (R.ot) g.globalAlpha = 0.2 + 0.8 * R.pulse;
  g.fillStyle = 'rgba(24,16,34,.5)'; g.fillRect(x - 1, ty - 1, w + 2, 4);
  g.fillStyle = R.ot || left < 0.15 ? Q.red : 'rgba(239,224,194,.8)'; g.fillRect(x, ty, R.ot ? w : w * left, 2);
  g.globalAlpha = 1;
  g.restore();
}
// 🌙 연타 막대 (조용한 모양): 각진 막대 + 40%·70% 눈금, 아래 왼쪽 % · 오른쪽 남은 초, 칸마다 누른 수
function drawMashQuiet(g, W, H, G, rects, u, port, land = false) {
  const M = G.R.mash, v = M.view, k = v.gauge, lo = TUNE.mashLo ?? 0.4, hi = TUNE.mashHi ?? 0.7;
  const w = Math.min(W * 0.62, 640 * u), h = 20 * u, x = W / 2 - w / 2, y = H * (port ? 0.36 : land ? 0.485 : 0.4), sh = !M.fin && G.pressFx > 0 ? G.pressFx * 3 * u : 0;
  g.save(); g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  g.fillStyle = 'rgba(30,24,45,.88)'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = k >= hi ? Q.gold : k >= lo ? '#ffab6b' : Q.red; g.fillRect(x, y, w * k, h);
  if (k >= 1) { g.globalAlpha = 0.5 + 0.5 * Math.sin(performance.now() / 80); g.lineWidth = 3 * u; g.strokeStyle = '#fff3dc'; g.strokeRect(x - 4, y - 4, w + 8, h + 8); g.globalAlpha = 1; }
  g.fillStyle = Q.ink; for (const f of [lo, hi]) g.fillRect(x + w * f - 1, y - 8 * u, 2, h + 16 * u);
  if (land) { soft(g, `${Math.round(k * 100)}%`, x - 14, y + h / 2, PRE(700, 19), k >= hi ? Q.gold : '#fff3dc', 'right'); if (!M.fin) soft(g, `${v.left.toFixed(1)}초`, x + w + 14, y + h / 2, PRE(500, 16), Q.ink, 'left'); } // 📱 눕히면 막대 양옆에
  else soft(g, `${Math.round(k * 100)}%`, x, y + h + 26 * u, PRE(700, Math.round(30 * u)), k >= hi ? Q.gold : '#fff3dc', 'left');
  if (!land && !M.fin) soft(g, `${v.left.toFixed(1)}초`, x + w, y + h + 25 * u, PRE(500, Math.round(24 * u)), Q.ink, 'right');
  g.restore();
  for (let l = 0; l < 3; l++) { const r = rects[l]; soft(g, `${v.taps[G.toG ? G.toG(l) : l] || 0}번`, r.cx, r.cy + r.br + 30 * r.u, PRE(700, Math.max(quietM() ? 15 : 0, Math.round(24 * r.u))), l === G.me ? Q.gold : Q.ink); }
}

// 🎬 이어지는 장면 (2f + 1단계 영화 연출): 한 화면 — 위 큰 글씨 · 위아래 영화 띠 · 처음·끝 하얗게 번짐 · '클릭/스페이스로 건너뛰기'
const CINE_TXT = {
  out: [[0, '⛵ 출항!', '선착장을 떠나 깊은 바다로'], [2.2, '🌊 초대어를 찾아서…', '']],
  encounter: [[1.08, '제 1 막 · 심해의 그림자', '세 낚싯줄이 동시에 묵직해졌다…']],
  fail: [[0.65, '“…놓쳤다.”', '바다는 아무 일도 없었다는 듯 고요했다']],
};
// 🎬 위아래 검은 띠 높이(px): 화면을 ratio:9 극장 화면처럼 (사용자 12/7) — 이미 그보다 넓은 화면은 얇게(6%), 세로 휴대폰은 20%까지만
export function cineBarH(W, H, ratio) {
  if (!ratio) return H * 0.09;
  return Math.max(H * 0.06, Math.min(H * 0.2, (H - W * 9 / ratio) / 2));
}
function drawCine(g, W, H, G) {
  const C = G.cine, t = performance.now() / 1000 - C.t0, M = mBox(W, H), u = M ? (M.land ? H / 500 : Math.min(W, 700) / 560) : Math.min(W, H * 1.4) / 900;
  const film = C.kind !== 'photo' && TUNE.cineBar; // 출항·조우·귀항·더 깊이·실패 = 진짜 검은 띠가 스르륵 (📸 사진은 예전 얇은 띠 — 아래 포즈 단추)
  const splitK = C.kind === 'encounter' ? clamp((t - (C.dur - 0.55)) / 0.55, 0, 1) : 0;
  const slide = C.kind === 'encounter'
    ? Math.min(1, t / 0.35, 1 - splitK)
    : film ? Math.min(1, t / 0.6, Math.max(0, (C.dur - t) / 0.5)) : Math.min(1, t / 0.4, (C.dur - t) / 0.4 + 0.3);
  const bar = cineBarH(W, H, film ? TUNE.cineBar : 0) * (film ? 1 - (1 - Math.max(0, slide)) ** 3 : Math.max(0, slide));
  // 🐋 조우 컷 끝 0.55초: 검은 띠가 걷히며 1화면이 스르륵 3칸(모바일 2+1)으로 분할!
  if (splitK > 0) {
    const rects = laneRects(W, H, G.me), e = splitK * splitK * (3 - 2 * splitK);
    drawSplitFrame(g, W, H, rects, G.me, e, e, true);
  }
  g.fillStyle = film ? '#000' : 'rgba(8,16,30,.85)'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
  let lines = CINE_TXT[C.kind];
  if (C.kind === 'home') {
    lines = G.R?.caught
      ? [[0, '그리고… 전설은 돌아왔다', ''], [2.4, '🎉 무사히 도착!', '선착장이 술렁이기 시작했다']]
      : [[0, '…빈 배로 돌아왔다', '선착장으로 돌아가요'], [2.4, '다음엔 꼭 잡자…', '']];
  }
  if (C.kind === 'photo') { // 📸 선착장으로 → 포즈 고르기(남은 초) → 하나·둘·찰칵
    const P = C.ph, X = G.PH;
    lines = [[0, '📸 다 같이 기념사진!', '선착장에 내려서 찰칵']];
    if (P.tp == null && t >= X.hop) lines.push([X.hop, '포즈를 골라요!', `${Math.max(1, Math.ceil(X.hop + X.pick - t))}초 · 아래에서 골라요`]);
    if (P.tp != null) lines.push([P.tp, '하나…', ''], [P.tp + X.snap * 0.4, '둘…', ''], [P.tp + X.snap, '찰칵!', '']);
  }
  if (C.kind === 'deeper') lines = [[0, '🐟 고마워, 잘 가!', '잡은 물고기는 바다로 — 보상은 그대로 걸고'], [2.6, ACT_CHAPTERS[C.next] || `🌊 더 깊은 바다로… ${C.next + 1}막`, `${REWARDS[C.next]}을 찾아서`]];
  const cur = (lines || []).filter((l) => t >= l[0]).pop();
  if (cur && M) { // 📱 글자가 화면 폭을 넘지 않게
    const f = C.kind === 'fail' ? 56 : 50; cur[3] = fitPx(g, cur[1], SERIF, f * u, W - 36) ; cur[4] = fitPx(g, cur[2], (p) => PRE(400, p), Math.max(14, 22 * u), W - 36);
  }
  if (cur && splitK < 0.7) {
    const k = Math.min(1, (t - cur[0]) / 0.35), fadeOut = splitK > 0 ? 1 - splitK / 0.7 : 1;
    const y = C.kind === 'fail' ? H * 0.48 : C.kind === 'encounter' ? bar + 42 * u + (1 - k) * 16 * u : quiet() && C.kind === 'photo' ? bar + 44 * u : Math.max(H * 0.2, bar + 50 * u) + (1 - k) * 20 * u; // 띠가 두꺼워도 글씨는 띠 아래
    g.globalAlpha = k * fadeOut;
    if (quiet()) { soft(g, cur[1], W / 2, y, SERIF(M ? cur[3] : (C.kind === 'fail' ? 56 : 50) * u)); if (cur[2]) soft(g, cur[2], W / 2, y + (C.kind === 'fail' ? 60 : 52) * u, PRE(M ? 500 : 400, M ? cur[4] : Math.round(22 * u)), Q.sub); g.globalAlpha = 1; }
    else {
    out(g, cur[1], W / 2, y, (C.kind === 'fail' ? 62 : 54) * u, C.kind === 'encounter' ? '#fff3c4' : '#ffffff', 8 * u);
    if (cur[2]) out(g, cur[2], W / 2, y + (C.kind === 'encounter' ? 46 : 52) * u, 24 * u, C.kind === 'fail' ? '#d8e0ec' : '#cfe8ff', 5 * u);
    g.globalAlpha = 1;
    }
  }
  if (bar > 12) {
    g.font = UI(600, Math.max(11, 14 * u)); g.textAlign = 'right'; g.textBaseline = 'middle';
    const skipNote = G.net && G.humans.length > 1 && C.skips?.size ? ` (${C.skips.size}/${G.humans.length})` : '';
    if (M) soft(g, C.kind === 'photo' && C.ph.open ? '' : `화면을 누르면 넘어가요${skipNote}`, W / 2, bar < 34 ? H - Math.max(bar, SA.b) - 13 : Math.min(H - bar / 2, H - SA.b - 14), PRE(400, M.land ? 12.5 : 14), bar < 34 ? Q.sub : Q.dim);
    else if (quiet()) { g.font = PRE(400, Math.round(19 * qS(W, H))); g.fillStyle = Q.dim; g.fillText(`클릭이나 스페이스로 건너뛰기${skipNote}`, W - 54 * qS(W, H), H - bar / 2); }
    else {
    const txt = `클릭 / 스페이스로 건너뛰기 ▶▶${skipNote}`;
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(8,14,28,.72)'; g.strokeText(txt, W - 20 * u, H - bar / 2);
    g.fillStyle = 'rgba(255,255,255,.88)'; g.fillText(txt, W - 20 * u, H - bar / 2);
    }
  }
  let fade = C.kind === 'encounter'
    ? Math.max(0, 1 - t / 0.28) // 조우 컷 끝은 분할로 자연스럽게 이어짐 (하얀 번쩍 없음)
    : Math.max(0, 1 - t / 0.35, 1 - (C.dur - t) / 0.35);
  if (C.kind === 'photo' && C.ph.snapT != null) fade = Math.max(fade, 1 - (t - C.ph.snapT) / 0.45); // 📸 찰칵 번쩍
  if (fade > 0) { g.fillStyle = `rgba(240,248,255,${fade * 0.9})`; g.fillRect(0, 0, W, H); }
}

// 🐋 대어잡이 화면 글자·원 (2D 캔버스, 3D 위에 겹침)
//  칸마다: 기본 원 + 줄어드는 원(혼자 낚시와 같은 약속 — fishing/ring.js로 같이 그림) · 판정 · '!' · 하나·둘·셋·넷
//  2막 줄 풀림 = 시작 원 ~ 점선 끝 원 사이 보라 띠(혼자 낚시 발라드 긴 원과 같은 그림) · 💤 쉬는 중
//  가운데 위: 수심계(300m → 200 → 100 → 수면) · 막·빠르기 · 곡 남은 시간
import { TUNE, at } from './tune.js';
import { ACT_CHAPTERS, REWARDS, depthLabel } from './game.js';
import { drawBaseRing, drawBurst, drawHoldBand, drawNoteRing, glass, heatColor, mix, outText, rr } from '../fishing/ring.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const RING = '#ffb02e', BANG = '#ffd23a', CTR = '#ff5a4a', RELAY = '#38d9ff', HEAVE = '#3ee08a', CHEER = '#ffe066'; // 버티기 · 한 방 · 반격(3막) · 릴레이 · 다 같이 영차 · 힘 보태기
const UI = (w, px) => `${w} ${Math.round(px)}px 'Pretendard Variable', system-ui, sans-serif`;

let tutShade = 0; // 📖 연습 양옆 그늘 진하기 (0~1, 부드럽게 바뀜)
export function drawHud(g, W, H, G, world) {
  g.clearRect(0, 0, W, H);
  if (G.mode === 'cine' && G.cine) return drawCine(g, W, H, G);
  const lw = W / 3, u = clamp(Math.min(lw * 1.5, H) / 720, 0.62, 1.25), br = 34 * u, cy = H * TUNE.ringY;
  const R = G.R, S = R?.sch, rt = R ? G.rtNow() : 0;
  const cx = (i) => lw * i + lw / 2;

  // 🎬 2단계 마지막 한 방 '풀스크린 철퍼덕': 3칸 분할이 21:9 넓은 1화면으로 합쳐짐
  if (G.mode === 'play' && R?.finalSplat && R.caught) {
    const el = Math.max(0, rt - R.finalSplat.t0), merge = clamp(el / 0.28, 0, 1);
    const bar = cineBarH(W, H, TUNE.cineBar || 21) * (1 - (1 - merge) ** 3);
    if (merge < 1) {
      g.fillStyle = `rgba(255,255,255,${0.75 * (1 - merge)})`;
      for (let i = 1; i < 3; i++) g.fillRect(Math.round(lw * i) - 2, 0, 4, H);
    }
    g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
    for (const m of G.msgs) {
      const x = m.lane < 0 ? W / 2 : cx(m.lane), k = m.t / m.life;
      const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : k < 0.22 ? 1.1 - (k - 0.12) : 1;
      g.save(); g.globalAlpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1; g.translate(x, Math.max(bar + 48 * u, H * m.y) - k * m.rise); g.scale(pop, pop);
      outText(g, m.txt, 0, 0, m.size * u, m.color, Math.max(4, m.size * u * 0.16));
      g.restore();
    }
    if (R.flash > 0) { g.fillStyle = `rgba(255,255,255,${R.flash * 0.42})`; g.fillRect(0, 0, W, H); }
    return;
  }

  // 칸: 번쩍(당김·'!') · 칸 사이 선 · 내 칸 테두리
  for (let i = 0; i < 3; i++) {
    const f = R?.laneFx[i];
    if (f && f.flash > 0) { g.fillStyle = `rgba(${f.col},${Math.min(0.35, f.flash * 0.3)})`; g.fillRect(lw * i, 0, lw, H); }
  }
  g.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 1; i < 3; i++) g.fillRect(Math.round(lw * i) - 2, 0, 4, H);
  {
    const x = lw * G.me;
    g.lineWidth = 5; g.strokeStyle = '#FF8A1F'; rr(g, x + 5, 5, lw - 10, H - 10, 16); g.stroke();
  }
  // 이름·칭호 = 머리 위(world.setNames, 광장처럼 — 사용자 12/5)
  if (!R) return;

  // 📖 막 연습(튜토리얼): 화면 양옆을 살짝 어둡게 → '지금은 연습'이 한눈에 (사용자 12/7). 진짜 막이 되면 0.4초쯤에 걷힘
  tutShade += ((R.tut && !R.done ? 1 : 0) - tutShade) * 0.12;
  if (tutShade > 0.01) {
    const sw = W * TUNE.tutShadeW, a = TUNE.tutShade * tutShade;
    for (const [x0, x1] of [[0, sw], [W, W - sw]]) {
      const sg = g.createLinearGradient(x0, 0, x1, 0);
      sg.addColorStop(0, `rgba(6,12,30,${a})`); sg.addColorStop(0.45, `rgba(6,12,30,${a * 0.55})`); sg.addColorStop(1, 'rgba(6,12,30,0)');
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
  // 기본 원 + 줄어드는 원 (칸마다)
  for (let i = 0; i < 3; i++) {
    const x = cx(i), mine = i === G.me;
    const pk = mine ? G.pressFx : 0, pt = 1 - pk, squash = pk > 0 ? -0.14 * Math.sin(pt * Math.PI * 2) * (1 - pt * 0.6) : 0;
    const pr = br * (1 + R.pulse * 0.12 + squash);
    if (pk > 0) { g.fillStyle = `rgba(255,255,255,${pk * 0.28})`; g.beginPath(); g.arc(x, cy, pr, 0, 7); g.fill(); }
    if (hv > 0.02) { // 기본 원 둘레 빛 (열기)
      const gr = g.createRadialGradient(x, cy, pr * 0.9, x, cy, pr * (1.5 + hv * 0.25 + beatK * 0.25));
      gr.addColorStop(0, `rgba(${hc},${Math.min(1, hv / 2) * (0.5 + R.pulse * 0.3)})`); gr.addColorStop(1, `rgba(${hc},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, cy, pr * 2.6, 0, 7); g.fill();
    }
    if (R.hypeFlash > 0) { const k = 1 - R.hypeFlash; g.globalAlpha = R.hypeFlash; g.lineWidth = 6 * u; g.strokeStyle = `rgb(${hc})`; g.beginPath(); g.arc(x, cy, pr * (1 + k * 3), 0, 7); g.stroke(); g.globalAlpha = 1; } // 한 단계 오를 때 빛 고리
    g.globalAlpha = mine ? 1 : 0.8;
    drawBaseRing(g, x, cy, pr, u, { pulse: R.pulse, rim: hv > 0.5 ? `rgb(${mix('255,255,255', hc, Math.min(1, (hv - 0.5) / 2) * 0.6)})` : mine ? '#ffffff' : 'rgba(255,255,255,.85)' });
    g.globalAlpha = 1;
    if (R.done) continue;
    for (const e of R.evs) {
      if (e.lane !== i) continue;
      if (e.kind === 'reel' && e.tail === null) { // 줄 풀림: 시작 원 ~ 끝 원 띠. 시작을 맞추면 기본 원부터 띠가 밝게 (꾹 누르는 중)
        const a = e.act, ap = Math.max(0.05, S.timeOf(at('shrink', a))), kH = (e.t - rt) / ap, kT = (e.tEnd - rt) / ap;
        if (kH <= 1) {
          const rad = (k) => Math.min(br * (1 + clamp(k, 0, 1.15) * (at('ringStart', a) - 1)), lw * 0.47);
          const sh = at('shrink', a);
          const fh = fogged(e, 'fog', e.beat - sh);
          g.globalAlpha = appear(fh, kH) * (e.res ? fogFade(fogged(e, 'fogT', e.end - sh), kT) : fogFade(fh, kH)); // 물안개: 꾹 시작 원 · 꾹 누르는 중엔 끝 원(뗄 때)도 흐려짐
          drawHoldBand(g, x, cy, e.res ? pr : rad(kH), rad(kT), u, { held: !!e.res, tail: kT <= 1.15 });
          g.globalAlpha = 1;
        }
      }
      if (e.res) continue;
      const spike = e.kind === 'spike', ctr = e.kind === 'counter', hvEv = e.kind === 'heave', rel = e.kind === 'relay', a = e.act;
      const beats = spike ? Math.min(at('spikeShrink', a), e.beat - e.bang) : (ctr || hvEv) ? e.beat - e.warn : at('shrink', a); // 반격·영차 원은 예고부터 줄어듦
      const t0 = S.timeOf(e.beat - beats), k = (e.t - rt) / Math.max(0.05, e.t - t0);
      if (k > 1 || k < -0.3) continue;
      const big = spike ? at('spikeRingStart', a) : at('ringStart', a);
      const r = Math.min(br * (1 + Math.max(0, k) * (big - 1)), lw * 0.47);
      // 🐳 물안개: 당김·꾹 시작·반격·릴레이·영차 원이 줄어들수록 흐려짐. 기본 원·'!' 원은 또렷
      const fo = !spike && fogged(e, 'fog', e.beat - beats), fade = fogFade(fo, k);
      const col = spike ? (e.boost >= 2 ? '#ff9e2c' : e.boost >= 1 ? '#fff08a' : BANG) : ctr ? CTR : hvEv ? HEAVE : rel ? RELAY : RING;
      const fill = ctr ? 'rgba(255,90,74,.12)' : hvEv ? 'rgba(62,224,138,.14)' : spike && e.boost >= 1 ? 'rgba(255,230,110,.22)' : undefined;
      drawNoteRing(g, x, cy, r, u * (spike ? (e.boost >= 1 ? 1.28 : 1.15) : 1), col, { big: spike || ctr || hvEv, alpha: appear(fo, k) * fade, fill });
      if (rel && k >= 0) outText(g, ['①', '②', '③'][e.ri] || '', x, cy - r - 12 * u, 16 * u, '#7ce8ff', 4);
    }
    // ⚡ 3단계 '!' 힘 보태기 작은 응원 원 (둘·셋 박, 옆 동료 칸 — 안 눌러도 벌칙 없음)
    let hasCheer = false;
    for (const c of R.cheers || []) {
      if (c.lane !== i || c.hit !== null || c.sp.res) continue;
      const beats = 1.2, t0 = S.timeOf(c.beat - beats), k = (c.t - rt) / Math.max(0.05, c.t - t0);
      if (k > 1 || k < -0.25) continue;
      hasCheer = true;
      const r = Math.min(br * 0.85 * (1 + Math.max(0, k) * 2.1), lw * 0.42);
      drawNoteRing(g, x, cy, r, u * 0.85, CHEER, { alpha: clamp((1 - k) / 0.25, 0, 1) * 0.92 });
    }
    if (hasCheer) outText(g, '🤝 힘 보태기!', x, cy + br + 36 * u, 16 * u, '#ffe875', 4);
  }
  // 판정 (맞춘 원) + Perfect 불꽃
  for (const e of R.marks) {
    const kk = (rt - e.at) / 0.5; if (kk > 1 || kk < 0) continue;
    const x = cx(e.lane), mine = e.lane === G.me, spike = e.big;
    const col = e.res === 'Perfect' ? '#ffb02e' : e.res === 'Good' ? '#7fe3a0' : '#c9d3e0';
    g.globalAlpha = 1 - kk;
    outText(g, e.res, x, cy - br - 22 * u - kk * 20, (e.res === 'Perfect' ? 28 : 24) * u * (spike ? 1.3 : 1), col, 5);
    if (mine && e.res !== 'Perfect' && Math.abs(e.d) < 0.29) outText(g, e.d < 0 ? `◀ ${e.res === 'Miss' ? '너무' : '조금'} 빨라요` : `${e.res === 'Miss' ? '너무' : '조금'} 늦어요 ▶`, x, cy + br + 24 * u + kk * 10, 15 * u, e.d < 0 ? '#8fd0ff' : '#ffb3a0', 4);
    if (e.res !== 'Miss') { g.lineWidth = 4; g.strokeStyle = col; g.beginPath(); g.arc(x, cy, br * (1 + kk * 0.8), 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    if (e.res === 'Perfect') drawBurst(g, x, cy, br, u, kk, spike);
  }
  // '!' (긴장 4박 동안 그 칸 위에 큰 느낌표 + 🤝 우정 충전 시 금빛 광채·합동 빛줄기)
  for (const e of R.evs) {
    if (e.kind !== 'spike' || R.done) continue;
    const t0 = S.timeOf(e.bang); if (rt < t0 || rt > e.t + 0.15 || e.res) continue;
    const sx = cx(e.lane);
    if (e.boost >= 1) {
      const glow = g.createRadialGradient(sx, cy, br * 0.6, sx, cy, br * 2.5);
      glow.addColorStop(0, e.boost >= 2 ? 'rgba(255,160,45,.55)' : 'rgba(255,230,110,.48)');
      glow.addColorStop(1, 'rgba(255,215,70,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(sx, cy, br * 2.5, 0, 7); g.fill();
      g.save(); g.strokeStyle = e.boost >= 2 ? 'rgba(255,175,60,.72)' : 'rgba(255,232,120,.62)'; g.lineWidth = 5 * u; g.setLineDash([12 * u, 8 * u]);
      for (let l = 0; l < 3; l++) if (l !== e.lane) { g.beginPath(); g.moveTo(cx(l), cy); g.quadraticCurveTo((cx(l) + sx) / 2, cy - 54 * u, sx, cy); g.stroke(); }
      g.restore();
    }
    const pop = rt - t0 < 0.12 ? 0.5 + (rt - t0) / 0.12 * 0.7 : 1.2 - Math.min(0.2, (rt - t0 - 0.12));
    g.save(); g.translate(sx, 136 * u); g.scale(pop, pop);
    g.fillStyle = e.boost >= 2 ? '#ff9428' : e.boost >= 1 ? '#ffe875' : '#ffd23a'; g.beginPath(); g.arc(0, 0, (e.boost >= 1 ? 38 : 34) * u, 0, 7); g.fill();
    g.lineWidth = 5 * u; g.strokeStyle = e.boost >= 1 ? '#fff7d0' : 'rgba(10,25,45,.7)'; g.stroke();
    outText(g, e.boost >= 1 ? '🤝!' : '!', 0, 2 * u, (e.boost >= 1 ? 34 : 50) * u, '#ffffff', 6);
    g.restore();
  }
  // 💤 쉬는 중 (2막 쉬는 제약: 한 방 친 사람 · 꾹 버틴 사람) — 머리 위 이름표 위
  for (const rs of R.rests) {
    if (R.done || rt < S.timeOf(rs.from) || rt >= S.timeOf(rs.to)) continue;
    const hp = world.toScreen(rs.lane, world.tagPos(rs.lane), W, H), x = cx(rs.lane), y = Math.max(110, hp.y - 62 * u);
    g.font = UI(800, 13 * u + 1); const txt = rs.why === 'reel' ? "💤 쉬는 중 · 다음 '!' 패스" : '💤 한숨 돌리는 중', tw = g.measureText(txt).width + 20;
    g.fillStyle = 'rgba(120,90,200,.75)'; rr(g, x - tw / 2, y - 12 * u, tw, 24 * u, 12 * u); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + 1);
  }
  // 💬 머리 위 말풍선 ('에이…', 빈 박자 응원 추임새)
  for (const bb of R.bubbles || []) {
    const k = bb.t / bb.life; if (k >= 1) continue;
    const hp = world.toScreen(bb.lane, world.tagPos(bb.lane), W, H);
    const x = clamp(cx(bb.lane), 60, W - 60), y = Math.max(106, hp.y - 54 * u) - k * 14 * u;
    const a = k < 0.12 ? k / 0.12 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    g.save(); g.globalAlpha = a;
    g.font = UI(800, 16 * u + 1); const tw = Math.max(54 * u, g.measureText(bb.txt).width + 26 * u), bh = 30 * u;
    g.fillStyle = 'rgba(255,255,255,.94)'; g.strokeStyle = 'rgba(20,35,65,.35)'; g.lineWidth = 2;
    rr(g, x - tw / 2, y - bh / 2, tw, bh, 14 * u); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 6 * u, y + bh / 2 - 1); g.lineTo(x + 6 * u, y + bh / 2 - 1); g.lineTo(x, y + bh / 2 + 8 * u); g.closePath(); g.fill();
    g.fillStyle = '#1b2a44'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(bb.txt, x, y + 1);
    g.restore();
  }
  // 떠오르는 글자 (칸 가운데 · lane −1 = 화면 가운데)
  for (const m of G.msgs) {
    const x = m.lane < 0 ? W / 2 : cx(m.lane), k = m.t / m.life;
    const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : k < 0.22 ? 1.1 - (k - 0.12) : 1;
    g.save(); g.globalAlpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1; g.translate(x, H * (m.y + (m.lane >= 0 && m.y > 0.25 && m.y < 0.6 ? TUNE.ringY - 0.6 : 0)) - k * m.rise); g.scale(pop, pop); // 칸 글자는 원·찌를 따라 내려감 (머리 위 이름표와 안 겹치게)
    outText(g, m.txt, 0, 0, m.size * u, m.color, Math.max(4, m.size * u * 0.16));
    g.restore();
  }
  // 🎬 2단계 '!' 4박 집중 모드: 위아래 검은 영화 띠 살짝 좁혀 들어옴 · 한 방 Perfect 순간 확 열리며 번쩍 (수심계·원은 안 가림)
  if (R.focusV > 0.01) {
    const fb = Math.min(H * 0.075, 58) * R.focusV;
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

  // 수심계 (가운데 위)
  {
    const w = Math.min(300, W * 0.36), x = W / 2 - w / 2, y = 14;
    glass(g, x - 14, y, w + 28, 64, 18);
    g.font = UI(800, 13); g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const bet = G.run?.caught.length ? `  ·  ${G.vote ? '잡은 것' : '걸어 둔'} ${G.run.caught.map((a) => REWARDS[a]).join(' ')}` : '';
    g.fillText(R.tut ? `📖 ${R.a + 1}막 연습 (벌칙 없음)  ·  ${S.bpm} BPM${bet}` : `🐋 ${R.a + 1}막 ${REWARDS[R.a]}  ·  ${S.bpm} BPM${bet}`, W / 2, y + 15);
    const n = R.need + 1, y2 = y + 42;
    g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, x, y2 - 3, w, 6, 3); g.fill();
    const fill = clamp(R.depth / (n - 1), 0, 1);
    g.fillStyle = hv > 0.02 ? `rgb(${mix('127,227,160', hc, Math.min(1, hv / 2))})` : '#7fe3a0'; rr(g, x, y2 - 3, w * fill, 6, 3); g.fill();
    for (let i = 0; i < n; i++) {
      const px = x + (w * i) / (n - 1), done = i <= R.depth;
      g.fillStyle = done ? '#7fe3a0' : 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(px, y2, 6, 0, 7); g.fill();
      g.font = UI(700, 11); g.fillStyle = done ? '#fff' : 'rgba(255,255,255,.7)';
      g.fillText(depthLabel(i, R.need), px, y2 + 14);
    }
    g.font = UI(400, 17 + hv * 1.2 + beatK * hv * 0.8); g.fillText(hv > 2 ? '🔥' : '🐟', x + w * fill, y2 - 12 - beatK * Math.min(2, hv)); // 가까워질수록 크게 · 박마다 통통
    // 막 남은 시간 (얇은 막대) — 투표 중엔 투표 남은 시간
    const V = G.vote, end = S.timeOf(S.total), left = V ? (G.mode === 'vote' ? clamp((V.end - performance.now() / 1000) / TUNE.voteSec, 0, 1) : 0) : clamp(1 - rt / end, 0, 1);
    g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, x - 14, y + 70, w + 28, 5, 2.5); g.fill();
    g.fillStyle = left < 0.15 ? '#ff7a6a' : 'rgba(255,255,255,.8)'; if (!R.ot || V) { rr(g, x - 14, y + 70, (w + 28) * left, 5, 2.5); g.fill(); }
    else { g.globalAlpha = 0.2 + 0.8 * R.pulse; g.fillStyle = '#ff7a6a'; rr(g, x - 14, y + 70, w + 28, 5, 2.5); g.fill(); g.globalAlpha = 1; } // 추가시간: 글자 없이 빨간 막대가 박마다 깜빡 (사용자 12/5)
  }
  if (G.vote) drawVote(g, W, H, G, lw, u, cx);
  // 안내 (처음 몇 박)
  else if (!R.tut && rt < S.timeOf(8) && rt > S.timeOf(-1)) { // 연습 땐 파란 안내 글이 대신
    g.globalAlpha = 0.9; outText(g, '내 칸에 원이 오면 · 원이 닿을 때 스페이스(클릭)', W / 2, H - 92 * u - 14, 17 * u, '#fff', 5); g.globalAlpha = 1;
  }
}

// 🎰 투표·룰렛 (3-1장): 칸 위에 표(🌊 더 깊이 · 🎣 돌아가기 · … 아직), 룰렛이 도는 칸은 번쩍, 멈춘 칸은 금색 테두리
function drawVote(g, W, H, G, lw, u, cx) {
  const V = G.vote, now = performance.now() / 1000;
  const sp = V.spin, k = sp ? Math.max(0, sp.k) : -1, on = sp ? sp.steps[k] : -1, stopped = V.decided?.lane ?? -1;
  // 룰렛 불빛
  for (let i = 0; i < 3; i++) {
    if (i === on && !V.decided) { g.fillStyle = 'rgba(255,230,120,.28)'; g.fillRect(lw * i, 0, lw, H); g.lineWidth = 8; g.strokeStyle = '#ffe27a'; rr(g, lw * i + 8, 8, lw - 16, H - 16, 18); g.stroke(); }
    if (i === stopped) { const p = 0.5 + 0.5 * Math.sin(now * 12); g.fillStyle = `rgba(255,215,70,${0.18 + p * 0.12})`; g.fillRect(lw * i, 0, lw, H); g.lineWidth = 10; g.strokeStyle = '#ffd23a'; rr(g, lw * i + 8, 8, lw - 16, H - 16, 18); g.stroke(); }
  }
  // 칸마다 표
  for (let i = 0; i < 3; i++) {
    const v = V.votes[i], cpu = i !== G.me && !V.fakePick[i] && !G.humans.includes(i);
    const x = cx(i), y = H * 0.2;
    g.fillStyle = cpu ? 'rgba(15,25,50,.35)' : v === 'go' ? 'rgba(60,140,230,.9)' : v === 'back' ? 'rgba(255,150,40,.92)' : 'rgba(15,25,50,.55)';
    g.beginPath(); g.arc(x, y, 40 * u, 0, 7); g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    outText(g, cpu ? '—' : v === 'go' ? '🌊' : v === 'back' ? '🎣' : '…', x, y + 2, (cpu ? 30 : 38) * u, '#fff', 4);
    if (!cpu) outText(g, v === 'go' ? '더 깊이' : v === 'back' ? '돌아가기' : '고르는 중', x, y + 56 * u, 17 * u, '#fff', 4);
    else outText(g, '투표 안 함', x, y + 56 * u, 14 * u, 'rgba(255,255,255,.75)', 4);
  }
  // 가운데 질문
  if (G.mode === 'vote' && !V.decided) {
    const left = Math.max(0, Math.ceil(V.end - now));
    outText(g, `🎰 더 깊이 갈까? ${left}`, W / 2, H * 0.42, 34 * u, '#ffd23a', 6);
    outText(g, '🌊 더 깊이 = 지금 잡은 것을 걸고 더 큰 물고기 · 실패하면 전부 잃어요', W / 2, H * 0.42 + 36 * u, 15 * u, '#fff', 4);
  } else if (G.mode === 'roulette' && !V.decided) outText(g, '🎰 뚜루루루…', W / 2, H * 0.42, 34 * u, '#ffe27a', 6);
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
  const C = G.cine, t = performance.now() / 1000 - C.t0, u = Math.min(W, H * 1.4) / 900;
  const film = C.kind !== 'photo' && TUNE.cineBar; // 출항·조우·귀항·더 깊이·실패 = 진짜 검은 띠가 스르륵 (📸 사진은 예전 얇은 띠 — 아래 포즈 단추)
  const splitK = C.kind === 'encounter' ? clamp((t - (C.dur - 0.55)) / 0.55, 0, 1) : 0;
  const slide = C.kind === 'encounter'
    ? Math.min(1, t / 0.35, 1 - splitK)
    : film ? Math.min(1, t / 0.6, Math.max(0, (C.dur - t) / 0.5)) : Math.min(1, t / 0.4, (C.dur - t) / 0.4 + 0.3);
  const bar = cineBarH(W, H, film ? TUNE.cineBar : 0) * (film ? 1 - (1 - Math.max(0, slide)) ** 3 : Math.max(0, slide));
  // 🐋 조우 컷 끝 0.55초: 검은 띠가 걷히며 1화면이 스르륵 3칸으로 분할!
  if (splitK > 0) {
    const lw = W / 3, e = splitK * splitK * (3 - 2 * splitK);
    g.save();
    g.fillStyle = `rgba(255,255,255,${0.75 * e})`;
    const hh = H * e;
    for (let i = 1; i < 3; i++) g.fillRect(Math.round(lw * i) - 2, (H - hh) / 2, 4, hh);
    g.globalAlpha = e;
    g.lineWidth = 5; g.strokeStyle = '#FF8A1F'; rr(g, lw * G.me + 5, 5, lw - 10, H - 10, 16); g.stroke();
    g.restore();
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
  if (cur && splitK < 0.7) {
    const k = Math.min(1, (t - cur[0]) / 0.35), fadeOut = splitK > 0 ? 1 - splitK / 0.7 : 1;
    const y = C.kind === 'fail' ? H * 0.48 : C.kind === 'encounter' ? bar + 42 * u + (1 - k) * 16 * u : Math.max(H * 0.2, bar + 50 * u) + (1 - k) * 20 * u; // 띠가 두꺼워도 글씨는 띠 아래
    g.globalAlpha = k * fadeOut;
    outText(g, cur[1], W / 2, y, (C.kind === 'fail' ? 62 : 54) * u, C.kind === 'encounter' ? '#fff3c4' : '#ffffff', 8 * u);
    if (cur[2]) outText(g, cur[2], W / 2, y + (C.kind === 'encounter' ? 46 : 52) * u, 24 * u, C.kind === 'fail' ? '#d8e0ec' : '#cfe8ff', 5 * u);
    g.globalAlpha = 1;
  }
  if (bar > 12) {
    g.font = UI(600, 14 * u); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.72)';
    const skipNote = G.net && G.humans.length > 1 && C.skips?.size ? ` (${C.skips.size}/${G.humans.length})` : '';
    g.fillText(`클릭 / 스페이스로 건너뛰기 ▶▶${skipNote}`, W - 20 * u, H - bar / 2);
  }
  let fade = C.kind === 'encounter'
    ? Math.max(0, 1 - t / 0.28) // 조우 컷 끝은 분할로 자연스럽게 이어짐 (하얀 번쩍 없음)
    : Math.max(0, 1 - t / 0.35, 1 - (C.dur - t) / 0.35);
  if (C.kind === 'photo' && C.ph.snapT != null) fade = Math.max(fade, 1 - (t - C.ph.snapT) / 0.45); // 📸 찰칵 번쩍
  if (fade > 0) { g.fillStyle = `rgba(240,248,255,${fade * 0.9})`; g.fillRect(0, 0, W, H); }
}

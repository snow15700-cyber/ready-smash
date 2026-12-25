// 낚시 화면 (2D 캔버스, 3D 위에 겹침) — 리듬 방식 (fishing.md 8장)
//  준비: 꾹 누르는 동안 예상 범위(옅은 흰 부채꼴 + 지금 세기 흰 호) · 떨어질 자리 · 세기 막대(박 눈금) · 붉어짐(17장) · 기포 표시 / 입질: 찌 확대 창 테두리 · '!' / 줄다리기: 가운데 기본 원 + 줄어드는 원 · 거리 게이지
//  공통: 의성어 · 판정 · 집중선 컷인 · 도장 '쾅' · 결과 카드 (소리 없이도 손맛)
import * as THREE from 'three';
import { GRADE } from './data.js';
// 줄어드는 원 색 (등급 색과 따로 — 희귀는 바다 파랑에 묻혀 연분홍, 12/2 사용자 확정)
const RING_COLOR = { common: '#ffb02e', rare: '#F8BED7', legend: GRADE.legend.color };
import { CATCH, GENRE_LABEL, PADDLE_DUP_PIECES, castDist, castMax, ineName, landingPoint } from './rules.js';
const mNow = (S) => Math.round(castDist(S.power, castMax(S.standX, S.standZ))); // 지금 세기로 몇 m (항구 마당 끝은 7m까지)
import { seaHeight } from './world.js';
import { stars } from './market.js';
import { SEA_Y } from '../../campusLayout.js';
import { uiScale, zoomAt } from '../../util.js';
import { drawBaseRing, drawBurst, drawHoldBand, drawNoteRing, glass, heatColor, mix, outText, quiet, rr, SERIF } from './ring.js';

const JUA = (px) => `${Math.round(px)}px Jua, 'Pretendard Variable', sans-serif`;
const UI = (w, px) => `${w} ${Math.round(px)}px 'Pretendard Variable', system-ui, sans-serif`;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const v = new THREE.Vector3();
// 🌙 조용한 모양 (design.md 4-3장, 광장 PC): 상자 없이 글자 + 그림자, 이모지 없음. 크기는 1600×900에서 잰 값 × qS
const C = { ink: '#efe0c2', sub: '#eadfca', gold: '#ffd48a', dim: '#c9bda9', dark: '#3a2c3f' };
const qS = (W, H) => clamp(Math.min(W / 1600, H / 900), 0.68, 1.25);
const plain = (t) => String(t).replace(/(?![★◀▶])\p{Extended_Pictographic}\uFE0F?\s*/gu, '').replace(/ {2,}/g, ' ').trim();
function soft(g, t, x, y, font, col, align = 'center') { // 그림자 글자 (밝은 하늘·바다 위에서도 읽히게 두 번)
  g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col;
  g.shadowColor = 'rgba(24,16,34,.9)'; g.shadowBlur = 9; g.shadowOffsetY = 1; g.fillText(t, x, y); g.fillText(t, x, y); g.restore();
}
function bar(g, x, y, w, h, k, col) { // 얇은 막대: 어두운 바닥 + 채운 만큼
  g.save(); g.shadowColor = 'rgba(24,16,34,.8)'; g.shadowBlur = 6; g.fillStyle = 'rgba(239,224,194,.38)'; g.fillRect(x, y, w, h); g.restore();
  g.fillStyle = col; g.fillRect(x, y, w * k, h);
}
function fishMark(g, x, y, s, col) { // 물고기 그림자 하나 (무슨 물고기인지는 비밀) — 왼쪽(나)을 봄
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = 'rgba(30,20,40,.85)'; g.lineWidth = 2.5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-13, 0); g.bezierCurveTo(-7, -9, 4, -8, 8, -1.5); g.lineTo(15, -7); g.lineTo(13, 0); g.lineTo(15, 7); g.lineTo(8, 1.5); g.bezierCurveTo(4, 8, -7, 9, -13, 0); g.closePath(); g.stroke(); g.fill(); g.restore();
}

// 찌 확대 창 자리 (오른쪽 아래, 화면 좌표 · 위에서부터)
export function zoomRect(W, H) {
  if (quiet()) { const q = qS(W, H), s = Math.round(230 * q); return { x: Math.round(W - s - 54 * q), y: Math.round(H - s - 60 * q), s }; }
  const k = uiScale(), s = Math.round(clamp(Math.min(W, H) * 0.3, 130, 220) * k); // 🔍 창 크기·여백도 화면 80%에 맞춤
  return { x: W - s - 16 * k, y: H - s - (W < 560 ? 130 : 100) * k, s };
}
// 줄다리기 기본 원 자리 (화면 가운데 조금 아래, 사용자 확정)
const baseAt = (W, H) => ({ x: W / 2, y: H * 0.6 });

export function drawHud(g, W, H, { S, TUNE, camera, zoomCam, zoom, caught }) {
  g.clearRect(0, 0, W, H);
  const m = Math.min(W, H), u = clamp(m / 720, 0.7, 1.3), Q = quiet(), K = Q ? qS(W, H) : uiScale(); // K = 🔍 창·안내 글 크기(판정·의성어·도장 같은 연출은 그대로)
  const proj = (p, cam = camera, rect = null) => {
    v.copy(p).project(cam);
    if (rect) return { x: rect.x + (v.x + 1) / 2 * rect.s, y: rect.y + (1 - v.y) / 2 * rect.s, ok: v.z < 1 };
    return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 };
  };
  const out = (txt, x, y, px, col, lw = 6, font = '') => outText(g, Q ? plain(txt) : txt, x, y, px, col, lw, font);

  // 기포 표시 (모두가 보는 곳) + 남은 시간
  for (const b of ['ready', 'cast', 'wait'].includes(S.mode) ? S.bubbles : []) {
    const p = proj(new THREE.Vector3(b.x, seaHeight(b.x, b.z, S.now) + 1.6, b.z));
    if (!p.ok) continue;
    g.globalAlpha = b.fade;
    out(`${Q ? '기포' : '🫧'} ${Math.ceil(b.left)}초`, p.x, p.y + Math.sin(S.now * 2) * 3, 18 * u, '#e6fbff', 4);
    g.globalAlpha = 1;
  }
  if (S.bubbleNote && S.mode !== 'fight' && S.mode !== 'land') {
    const a = clamp(Math.min(S.bubbleNote.t * 4, (3 - S.bubbleNote.t) * 2), 0, 1);
    g.globalAlpha = a;
    const txt = S.bubbleNote.mine || !S.bubbleNote.genre ? '🫧 내 앞에 기포! 거기까지 꾹 눌러 던져요' : `🫧 ${GENRE_LABEL[S.bubbleNote.genre]} 자리 바다에 기포가 올라와요`; // 13-3 🫧 어느 자리인지
    zoomAt(g, K, W / 2, 0);
    g.font = UI(700, clamp(m * 0.026, 12, 16)); const tw = g.measureText(txt).width + 28;
    if (Q) soft(g, plain(txt), W / 2, 66, UI(500, 24), '#d6f4ff');
    else { glass(g, W / 2 - tw / 2, 58, tw, 34, 17); g.fillStyle = '#bff3ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, 76); }
    g.restore(); g.globalAlpha = 1;
  }

  // 기 모으기(17장): 화면 전체가 조금씩 붉어짐(가장자리부터) + 박마다 숨 쉬듯
  if (S.chargeV > 0.01) {
    const pulse = S.B ? S.B.pulse * S.B.pulse : 0, a = S.chargeV * (0.32 + pulse * 0.18);
    const grd = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    grd.addColorStop(0, `rgba(255,60,30,${a * 0.12})`); grd.addColorStop(1, `rgba(230,20,20,${a})`);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
  }
  // 예상 범위 (17장, 11/27 사용자 요청 '세련되게'): 끝까지 모으면 닿는 부채꼴 전체 = 옅은 흰 면(약 10%) + 가는 테두리,
  //   (물결을 안 따라 평평하게) 지금 세기 = 은은하게 빛나는 흰 호(누를수록 앞으로), 모은 만큼은 아주 살짝 더 밝게. 방향 = 떨어질 자리까지 가는 흰 선 + 거리 글자
  if (S.mode === 'ready' && S.charge) {
    const fade = clamp((S.now - S.charge.t0) / 0.18, 0, 1), beat = S.B ? S.B.pulse * S.B.pulse : 0, full = S.power >= 1;
    const at = (aim, pw) => { const L = landingPoint(S.standX, aim, pw, S.standZ); return proj(new THREE.Vector3(L.x, SEA_Y, L.z)); }; // 평평한 바다 높이 (물결 따라 출렁이지 않게, 11/27 사용자 요청)
    const arc = (pw) => { const pts = []; for (let i = 0; i <= 24; i++) pts.push(at(-1 + i / 12, pw)); return pts; };
    const inner = arc(0), outer = arc(S.power), max = arc(1);
    const path = (pts, move = true) => pts.forEach((q, i) => (i || !move ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
    const band = (o, i) => { g.beginPath(); path(o); for (let k = i.length - 1; k >= 0; k--) g.lineTo(i[k].x, i[k].y); g.closePath(); };
    if ([...inner, ...max].every((q) => q.ok)) {
      g.save(); g.globalAlpha = fade; g.lineJoin = 'round'; g.lineCap = 'round';
      band(max, inner); g.fillStyle = 'rgba(255,255,255,.10)'; g.fill(); // 끝까지 닿는 범위 전체
      g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke();
      band(outer, inner); g.fillStyle = `rgba(255,255,255,${0.07 + beat * 0.04})`; g.fill(); // 지금까지 모은 만큼
      g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 10 + beat * 8; // 지금 세기 호 (빛나는 흰 선)
      g.lineWidth = (full ? 3 : 2.2) + beat * 1.2; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); path(outer); g.stroke();
      g.shadowBlur = 0;
      const p0 = at(S.aim, 0), p1 = at(S.aim, S.power); // 방향: 가장 가까운 곳 → 떨어질 자리
      if (p0.ok && p1.ok) {
        const lg = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,255,255,.75)');
        g.lineWidth = 1.5; g.strokeStyle = lg; g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        g.font = UI(700, 13 * u); g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,20,38,.78)'; g.strokeText(`${mNow(S)}m`, p1.x, p1.y - 12 * u);
        g.fillStyle = 'rgba(255,255,255,.95)'; g.fillText(`${mNow(S)}m`, p1.x, p1.y - 12 * u);
      }
      g.restore();
    }
  }
  // 준비: 떨어질 자리 표시 (누르는 동안 방향·세기를 따라 움직임, 안 누를 때는 보는 쪽 중간에 흐리게)
  if (S.mode === 'ready' && !S.follow) {
    const on = !!S.charge;
    const L = landingPoint(S.standX, S.aim, on ? S.power : 0.5, S.standZ);
    const p = proj(new THREE.Vector3(L.x, seaHeight(L.x, L.z, S.now), L.z));
    if (p.ok) {
      const r = (on ? 13 : 9) * u * (1.15 - S.power * 0.35), pulse = 1 + Math.sin(S.now * 6) * 0.08;
      g.save(); g.translate(p.x, p.y); g.scale(pulse, pulse);
      g.lineWidth = 3; g.strokeStyle = 'rgba(10,25,45,.45)'; g.beginPath(); g.ellipse(0, 0, r, r * 0.45, 0, 0, 7); g.stroke();
      g.lineWidth = 2; g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(0, 0, r, r * 0.45, 0, 0, 7); g.stroke();
      g.fillStyle = on ? '#fff' : 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(0, 0, 3, 1.6, 0, 0, 7); g.fill();
      g.restore();
    }
    // 세기 막대 (누르는 동안): 가까이 ~ 멀리, 박 눈금(4박이면 3줄)
    if (S.charge || S.power > 0.01) {
      const tw = 180 * u, ch = 12 * u, x0 = W / 2 - tw / 2, y0 = H - (W < 560 ? 168 : 128); // 휴대폰은 손가락·화면 아래 막대에 안 가리게 더 위로
      if (Q) { // 거리 숫자 하나 + 얇은 막대 (박 눈금)
        const w = 300, x = W / 2 - w / 2, y = H - 112, nb = TUNE.chargeBeats || 4;
        zoomAt(g, K, W / 2, H);
        soft(g, `${mNow(S)}m`, W / 2, y - 30, UI(700, 38), S.power >= 1 ? C.gold : C.ink);
        bar(g, x, y, w, 5, clamp(S.power, 0, 1), S.power >= 1 ? C.gold : C.ink);
        g.fillStyle = 'rgba(30,20,40,.7)'; for (let i = 1; i < nb; i++) g.fillRect(x + w * i / nb - 1, y, 2, 5);
        g.restore();
      } else {
      zoomAt(g, K, W / 2, H);
      glass(g, x0 - 12, y0 - 26, tw + 24, ch + 36, 12);
      g.font = UI(700, 12); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`세기 ${mNow(S)}m`, W / 2, y0 - 13);
      g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('가까이', x0, y0 - 13);
      g.textAlign = 'right'; g.fillText('멀리', x0 + tw, y0 - 13);
      g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, x0, y0, tw, ch, 6); g.fill();
      const grd = g.createLinearGradient(x0, 0, x0 + tw, 0); grd.addColorStop(0, '#7fe3a0'); grd.addColorStop(0.5, '#ffd23a'); grd.addColorStop(1, '#FF8A1F');
      g.fillStyle = grd; rr(g, x0, y0, tw * clamp(S.power, 0, 1), ch, 6); g.fill();
      const nb = TUNE.chargeBeats || 4; g.fillStyle = 'rgba(10,25,45,.45)';
      for (let i = 1; i < nb; i++) g.fillRect(x0 + tw * i / nb - 1, y0, 2, ch);
      g.restore();
      }
    }
  }

  // 진짜 입질: 찌 위 '!' (큰 화면)
  if (S.alertT >= 0 && S.mode === 'wait') {
    const p = proj(S.bob.clone().add(new THREE.Vector3(0, 1.4, 0)));
    const s = S.alertT < 0.1 ? 0.5 + S.alertT * 8 : 1 + Math.sin(S.alertT * 40) * 0.06;
    if (p.ok) { g.save(); g.translate(p.x, p.y); g.scale(s, s); out('!', 0, 0, 72 * u, '#FF8A1F', 10); g.restore(); }
  }

  // 찌 확대 창 테두리 (동그랗게: 네모 안쪽 원 밖을 가림)
  if (zoom) {
    const z = zoomRect(W, H), cx = z.x + z.s / 2, cy = z.y + z.s / 2, r = z.s / 2 - 2;
    const jx = (Math.random() - 0.5) * S.zshake * 0.6, jy = (Math.random() - 0.5) * S.zshake * 0.6;
    if (Q) { // 네모 그림틀 (귀퉁이를 안 가림)
      g.save(); g.translate(jx, jy);
      g.lineWidth = 7; g.strokeStyle = 'rgba(30,20,40,.55)'; g.strokeRect(z.x, z.y, z.s, z.s);
      g.lineWidth = S.alertT >= 0 ? 5 : 2; g.strokeStyle = S.alertT >= 0 ? C.gold : C.ink; g.strokeRect(z.x, z.y, z.s, z.s);
      g.restore();
    } else {
    g.fillStyle = 'rgba(15,25,50,.9)'; // 네모 귀퉁이를 유리 틀로 가려서 동그란 창
    g.beginPath(); g.rect(z.x - 1, z.y - 1, z.s + 2, z.s + 2); g.arc(cx, cy, r, 0, Math.PI * 2, true); g.fill('evenodd');
    g.lineWidth = 5; g.strokeStyle = S.alertT >= 0 ? '#FF8A1F' : 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(cx + jx, cy + jy, r, 0, 7); g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(10,25,45,.4)'; g.beginPath(); g.arc(cx + jx, cy + jy, r + 3, 0, 7); g.stroke();
    g.font = UI(700, 11); g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,16,30,.68)'; g.strokeText('찌 확대', cx, z.y + 3); g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText('찌 확대', cx, z.y + 3);
    }
    if (S.alertT >= 0) { const s = 1 + Math.sin(S.alertT * 40) * 0.08; g.save(); g.translate(cx, z.y + z.s * 0.28); g.scale(s, s); out('!', 0, 0, z.s * 0.32, '#FF8A1F', 8); g.restore(); }
  }

  // 줄다리기: 거리 게이지 + 기본 원 + 줄어드는 원
  if (S.mode === 'fight' && S.R) {
    const R = S.R, b = baseAt(W, H), br = 36 * u;
    // 색 달아오름(16장 C 2단계): 화면 가장자리 빛 — 겹(R.heatV 0~3)이 오를수록 진하고, 박마다 살짝 밝아짐
    const hv = R.heatV || 0, hc = heatColor(hv);
    if (hv > 0.02) {
      const a = Math.min(1, hv / 3) * (0.22 + R.pulse * 0.12 * (R.pulseAmp || 1));
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.38, W / 2, H / 2, Math.hypot(W, H) / 2);
      vg.addColorStop(0, `rgba(${hc},0)`); vg.addColorStop(1, `rgba(${hc},${a})`);
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
    }
    // 거리 게이지 (위): 왼쪽 🎣 = 잡음 · 오른쪽 🌊 = 도망
    const dw = Math.min(320, W - 140), dx = W / 2 - dw / 2, dy = W < 560 ? 100 : 64; // 휴대폰은 위 표시와 안 겹치게
    if (Q) { // 얇은 선 위의 물고기 그림자: 왼쪽 끝 = 잡음 · 오른쪽 끝 = 도망 (달아날수록 붉게)
      const w = 440, x = W / 2 - w / 2, y = 62;
      R.shown = R.shown === undefined ? R.dist : R.shown + (R.dist - R.shown) * 0.2;
      const f = clamp(R.shown / 100, 0, 1), col = f > 0.8 ? '#ff7a5c' : f < 0.25 ? C.gold : C.ink;
      zoomAt(g, K, W / 2, 0);
      bar(g, x, y - 1.5, w, 3, f, col);
      g.fillStyle = C.ink; g.fillRect(x + w * 0.6 - 1, y - 7, 2, 14);
      soft(g, '잡기', x - 16, y, UI(500, 19), C.sub, 'right'); soft(g, '도망', x + w + 16, y, UI(500, 19), C.sub, 'left');
      fishMark(g, x + w * f, y, 1.25, col);
      g.restore();
    } else {
    zoomAt(g, K, W / 2, 0);
    glass(g, dx - 40, dy - 16, dw + 80, 32, 16);
    const grd = g.createLinearGradient(dx, 0, dx + dw, 0); grd.addColorStop(0, '#7fe3a0'); grd.addColorStop(0.6, '#ffd23a'); grd.addColorStop(1, '#ff5a4a');
    g.fillStyle = grd; g.globalAlpha = 0.85; rr(g, dx, dy - 3, dw, 6, 3); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(dx + dw * 0.6, dy - 8); g.lineTo(dx + dw * 0.6, dy + 8); g.stroke();
    g.font = JUA(20); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText('🎣', dx - 22, dy); g.fillText('🌊', dx + dw + 22, dy);
    R.shown = R.shown === undefined ? R.dist : R.shown + (R.dist - R.shown) * 0.2;
    g.fillText('❓', dx + dw * clamp(R.shown / 100, 0, 1), dy); // 무슨 물고기인지는 잡을 때까지 비밀
    g.restore();
    }
    if (S.t > 0.4 || S.stage > 0) {
      // 기본 원 (박자마다 두근)
      // 누른 순간 '꾹' 눌렸다가 튀어나옴(R.press 1 → 0): 처음엔 작아졌다가 살짝 넘쳐서 돌아옴
      const pk = R.press || 0, pt = 1 - pk, squash = pk > 0 ? -0.14 * Math.sin(pt * Math.PI * 2) * (1 - pt * 0.6) : 0;
      const pr = br * (1 + R.pulse * 0.12 + squash);
      if (pk > 0) { g.fillStyle = `rgba(255,255,255,${pk * 0.28})`; g.beginPath(); g.arc(b.x, b.y, pr, 0, 7); g.fill(); }
      if (hv > 0.02) { // 기본 원 둘레 빛 (색 달아오름)
        const gr = g.createRadialGradient(b.x, b.y, pr * 0.9, b.x, b.y, pr * (1.5 + hv * 0.15 + R.pulse * 0.15));
        gr.addColorStop(0, `rgba(${hc},${Math.min(1, hv / 2) * (0.5 + R.pulse * 0.3)})`); gr.addColorStop(1, `rgba(${hc},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, pr * 2, 0, 7); g.fill();
      }
      if (R.heatFlash > 0) { const k = 1 - R.heatFlash; g.globalAlpha = R.heatFlash; g.lineWidth = 6 * u; g.strokeStyle = `rgb(${hc})`; g.beginPath(); g.arc(b.x, b.y, pr * (1 + k * 2.2), 0, 7); g.stroke(); g.globalAlpha = 1; } // 한 겹 오를 때 빛 고리
      drawBaseRing(g, b.x, b.y, pr, u, { rim: hv > 0.5 ? `rgb(${mix('255,255,255', hc, Math.min(1, (hv - 0.5) / 2) * 0.6)})` : '#ffffff', pulse: R.pulse });
      // 줄어드는 원 (다가오는 노트들) — 시간은 리듬 시계(R.rt). 마지막 큰 노트는 굵은 금색, 3박 동안 천천히
      const rt = R.rt ?? 0;
      for (const n of R.notes) {
        if (n.len && n.tail === null) { // 발라드 긴 노트(13-3): 시작 원 ~ 끝 원(점선) 사이 띠. 시작을 맞추면 기본 원부터 띠가 밝게 (꾹 누르는 중)
          const kH = (n.t - rt) / n.appr, kT = (n.tEnd - rt) / n.appr;
          if (kH > 1) continue;
          const held = R.hold === n, rad = (k) => br * (1 + clamp(k, 0, 1.15) * 2.4);
          const rIn = held || n.res ? br : rad(kH), rOut = rad(kT);
          g.globalAlpha = clamp((1 - kH) * 3, 0, 1);
          drawHoldBand(g, b.x, b.y, rIn, rOut, u, { held, tail: kT <= 1.15 }); // ring.js (대어잡이 2막과 같이 씀)
          g.globalAlpha = 1;
        }
        if (n.res) continue;
        const k = (n.t - rt) / n.appr; // 1 → 0
        if (k > 1 || k < -0.3) continue;
        const r = br * (1 + Math.max(0, k) * (n.fin ? 3.2 : 2.4));
        drawNoteRing(g, b.x, b.y, r, u, n.fin ? '#ffd23a' : RING_COLOR[R.song.grade], { big: n.fin, alpha: clamp((1 - k) * 3, 0, 1) });
      }
      // 판정 글자 (맞춘 노트)
      for (const n of R.notes) {
        if (!n.res) continue;
        const k = clamp((rt - n.at) / 0.5, 0, 1);
        g.globalAlpha = 1 - k;
        const col = n.res === 'Perfect' ? '#ffb02e' : n.res === 'Good' ? '#7fe3a0' : '#c9d3e0';
        out(n.combo ? `Perfect ×${n.combo}` : n.res, b.x, b.y - br - 22 * u - k * 20, (n.res === 'Perfect' ? 30 + Math.min(4, n.combo || 0) * 2 : 26) * u, n.combo >= 3 ? '#ffd23a' : col, 5);
        const how = n.res === 'Miss' ? '너무' : '조금';
        if (n.ea) out(n.ea === 'early' ? `◀ ${how} 빨라요` : `${how} 늦어요 ▶`, b.x, b.y + br + 24 * u + k * 10, 16 * u, n.ea === 'early' ? '#8fd0ff' : '#ffb3a0', 4); // 빠름·늦음
        if (n.res !== 'Miss') { g.lineWidth = 4; g.strokeStyle = col; g.beginPath(); g.arc(b.x, b.y, br * (1 + k * 0.8), 0, 7); g.stroke(); }
        g.globalAlpha = 1;
      }
      // Perfect: 원이 터지며 불꽃
      if (R.burst && R.burst.p) drawBurst(g, b.x, b.y, br, u, R.burst.t / 0.5, R.burst.big);
    }
  }

  // 의성어·글자 (zoom: 찌 확대 창 안 위쪽)
  const zr = zoom ? zoomRect(W, H) : null;
  for (const x of S.texts) {
    let p;
    if (x.zoom) { if (!zr) continue; p = { x: zr.x + zr.s / 2, y: zr.y + zr.s * 0.22 }; }
    else if (x.at) { p = proj(x.at); if (!p.ok) continue; } else p = { x: x.sx * W, y: x.sy * H };
    const k = x.t / x.life;
    const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : k < 0.22 ? 1.1 - (k - 0.12) : 1;
    const a = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
    const sx = (Math.random() - 0.5) * x.shake * 2, sy = (Math.random() - 0.5) * x.shake * 2;
    g.save(); g.globalAlpha = a; g.translate(p.x + sx, p.y + sy - k * x.rise); g.scale(pop, pop);
    out(x.txt, 0, 0, x.size * u, x.color, Math.max(4, x.size * u * 0.16));
    g.restore();
  }

  // 판정 (챔질)
  if (S.judge) {
    const J = S.judge, k = J.t;
    const pop = k < 0.1 ? 0.5 + k * 6 : k < 0.2 ? 1.1 - (k - 0.1) : 1;
    g.save(); g.globalAlpha = k > 0.8 ? 1 - (k - 0.8) / 0.3 : 1; g.translate(W / 2, H * 0.22); g.scale(pop, pop);
    out(J.txt, 0, 0, 46 * u, J.color, 8);
    if (J.sub) { g.font = UI(700, 15 * u); g.lineWidth = 4; g.strokeStyle = 'rgba(10,25,45,.7)'; g.strokeText(J.sub, 0, 36 * u); g.fillStyle = '#fff'; g.fillText(J.sub, 0, 36 * u); }
    g.restore();
  }

  // 집중선 컷인 (단계가 오를 때 "무겁다!" · 잡을 때 희귀·전설 공개)
  if (S.cutin && S.cutin.t < (S.cutin.dur || 1)) {
    const C = S.cutin, k = C.t / (C.dur || 1); // 단계가 오를 때는 짧게(0.6초)·덜 어둡게 — 첫 원이 잘 보이게
    const a = k < 0.1 ? k / 0.1 : k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
    g.save(); g.globalAlpha = a;
    g.fillStyle = `rgba(0,0,0,${C.dim ?? 0.35})`; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H / 2);
    for (let i = 0; i < 70; i++) {
      const ang = (i / 70) * Math.PI * 2 + Math.sin(i * 7.3) * 0.05;
      const r0 = m * (0.28 + ((i * 37) % 10) / 40), r1 = Math.hypot(W, H);
      g.fillStyle = i % 3 ? 'rgba(255,255,255,.85)' : C.color;
      g.beginPath(); g.moveTo(Math.cos(ang - 0.006) * r0, Math.sin(ang - 0.006) * r0); g.lineTo(Math.cos(ang - 0.02) * r1, Math.sin(ang - 0.02) * r1); g.lineTo(Math.cos(ang + 0.02) * r1, Math.sin(ang + 0.02) * r1); g.closePath(); g.fill();
    }
    const slide = k < 0.15 ? (1 - k / 0.15) * W * 0.6 : 0;
    if (C.dy) g.translate(0, C.dy * H); // 크기 컷인은 아래쪽에 (도장 아래)
    out(C.txt, slide, -10 * u, 70 * u, C.color, 10, Q ? SERIF(70 * u) : '');
    out(C.sub, -slide, 48 * u, 30 * u, '#fff', 6);
    g.restore();
  }

  // 도장 '쾅'
  if (S.stamp && S.mode === 'land') {
    const k = S.stamp.t, big = S.stamp.tier ? { big: 1.15, huge: 1.35, monster: 1.6 }[S.stamp.tier.id] : 1, sc = (k < 0.12 ? 2.4 - (k / 0.12) * 1.4 : 1) * big;
    g.save(); g.translate(W / 2, H * 0.6); g.rotate(-0.08); g.scale(sc, sc); // 물고기(위쪽)를 안 가리게 아래로 g.globalAlpha = Math.min(1, k * 8);
    const st = Q ? plain(S.stamp.txt) : S.stamp.txt;
    g.font = Q ? SERIF(38 * u) : JUA(40 * u); const tw = g.measureText(st).width + 40 * u;
    g.fillStyle = 'rgba(255,250,240,.92)'; rr(g, -tw / 2, -32 * u, tw, 64 * u, Q ? 4 : 10); g.fill();
    g.lineWidth = 5; g.strokeStyle = '#d23a2a'; rr(g, -tw / 2 + 5, -27 * u, tw - 10, 54 * u, Q ? 2 : 8); g.stroke();
    g.fillStyle = '#d23a2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(st, 0, 2);
    g.restore();
  }

  // 안내 문구 (아래)
  const E = S.ev;
  const hints = {
    ready: S.follow ? '' : S.charge ? (S.power >= 1 ? '최대! 놓으면 던져요' : S.charge.key ? '꾹… 오래 누를수록 멀리 · ←→ 방향' : '꾹… 오래 누를수록 멀리 · 누른 쪽으로')
      : S.hint?.txt || '꾹 눌러 힘 모으기 → 떼면 던지기 · 끌면 둘러보기',
    cast: '',
    wait: S.alertT >= 0 ? '지금!' : E || S.evI >= 0 ? "참기… '!'가 뜨면 누르기" : "기다려요… '!'가 뜨면 누르기",
    fight: S.R && (S.R.rt ?? 0) > S.R.t0 - 2 * S.R.spb ? '원이 닿을 때 누르기 · 박자에 맞춰' : '',
    land: '',
    result: S.t > 0.7 ? (S.result?.swap && S.result.swap.state !== 'done' ? '넣을지 놓아줄지 골라 주세요' : '꾹 눌러 다시 던지기 · 땅을 톡 누르면 걸어가요') : '',
  };
  const hint = hints[S.mode];
  if (hint && Q) {
    if (!document.querySelector('#fish-chat .pz-qbar:not(.hidden)')) { // 채팅 줄을 연 동안은 비켜 줌
    const now = /지금/.test(hint);
    zoomAt(g, K, W / 2, H); soft(g, hint, W / 2, H - 58, UI(now ? 800 : 500, now ? 36 : 23), now ? C.gold : C.ink); g.restore();
    }
  } else if (hint) {
    g.font = UI(700, clamp(m * 0.032, 14, 20));
    const tw = g.measureText(hint).width + 34, th = 40, hy = H - (W < 560 ? 104 : 74);
    zoomAt(g, K, W / 2, H);
    glass(g, W / 2 - tw / 2, hy - th / 2, tw, th, th / 2);
    g.fillStyle = /지금/.test(hint) ? '#FF8A1F' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(hint, W / 2, hy + 1);
    g.restore();
  }

  if (S.mode === 'result' && S.result) (Q ? drawResultQ : drawResult)(g, W, H, S, u);

  if (Q) { zoomAt(g, K, 0, 0); const gl = document.getElementById('fish-genre')?.dataset.g; soft(g, `${gl ? `${gl}, ` : ''}잡은 물고기 ${caught}마리`, 54, 112, UI(400, 22), C.sub, 'left'); g.restore(); if (S.flash > 0) { g.fillStyle = `rgba(255,255,255,${S.flash * 0.5})`; g.fillRect(0, 0, W, H); } return; } // 자리 이름(.fish-genre) 바로 아래
  zoomAt(g, K, 0, 0);
  g.font = UI(600, 12); g.textAlign = 'left'; g.textBaseline = 'top';
  g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,20,38,.72)'; g.strokeText(`잡은 물고기 ${caught}마리`, 18, 52 + (+document.body.dataset.qmFish || 0));
  g.fillStyle = 'rgba(255,255,255,.95)'; g.fillText(`잡은 물고기 ${caught}마리`, 18, 52 + (+document.body.dataset.qmFish || 0)); // ⚡ 빠른 매치 판이 왼쪽 위에 있으면 그 아래로 (ui/quickMatch.js fishOffset)
  g.restore();

  if (S.flash > 0) { g.fillStyle = `rgba(255,255,255,${S.flash * 0.5})`; g.fillRect(0, 0, W, H); }
}

// 서버(로그인)에서 받은 것 한 줄
const resultCoins = (R, c) => c.kind === 'fish' ? (R.bagged ? `🎒 가방에 넣었어요 ${R.bagN}/30 · 🍣 횟집에서 팔아요` : R.capped ? '🎒 가방이 꽉 차고 오늘 판매 한도도 다 차서 놓아줬어요' : `${R.sold ? `🎒 가방이 꽉 차서 ${R.ws ? '도매가로' : '바로'} 팔았어요 · ` : ''}🪙 +${R.coins}코인${R.bonus ? ' (☕ +50%)' : ''}`) : c.kind === 'paddle' ? (R.pieces ? `🧩 조각 +${R.pieces}` : '🎽 옷장에 들어갔어요!') : '🪙 코인 0 (잡동사니)';

// 🌙 결과 카드: 짙은 보라 한 장 · 이름만 고운바탕 · 숫자·새 기록만 금색 · 등급은 등급 색 글자
function drawResultQ(g, W, H, S) {
  const R = S.result, k = qS(W, H), a = clamp(S.t * 4, 0, 1), pop = (0.94 + 0.06 * Math.min(1, S.t * 5)) * k;
  const ask = R.ok && R.swap, c = R.c, fish = c?.kind === 'fish', junk = c?.kind === 'junk', paddle = c?.kind === 'paddle';
  const L = []; // 아래쪽 글 줄: [글, 글꼴, 색, 줄 높이]
  if (R.ok) {
    if (R.q != null) L.push([`${stars(R.q)}   값 ×${R.qx}`, UI(600, 21), R.q ? C.gold : C.dim, 36]);
    L.push([`리듬 정확도 ${R.acc ?? 100}%  ·  Perfect ${R.perfects}  ·  Good ${R.hits - R.perfects}  ·  Miss ${R.misses}`, UI(400, 16), C.sub, 27]);
    const line = fish ? `보통의 ${R.times}배${R.rec ? '' : `  ·  이 물고기 최고 ${R.best}cm`}` : junk ? '도감에 넣었어요 · 코인 0' : c.dup ? `이미 있어서 조각 ${PADDLE_DUP_PIECES}개` : R.coins != null ? '' : '옷장에 들어가요 (로그인하면)';
    if (line) L.push([line, UI(400, 16), C.sub, 27]);
    const note = R.srvNote || (R.coins == null || ask ? '' : resultCoins(R, c));
    if (note) L.push([plain(note), UI(600, 17), R.srvNote ? '#ff9f8a' : C.gold, 40]);
  }
  const cw = 440, ch = R.ok ? 236 + L.reduce((s, l) => s + l[3], 0) + (ask ? 142 : 0) : R.regret ? 170 : 134, top = -ch / 2, cy = H * 0.45;
  R.card = { x: W / 2 - (cw / 2) * pop, y: cy - (ch / 2) * pop, w: cw * pop, h: ch * pop }; // 카드 위를 톡 = 카드 닫기 (session.js onCard)
  g.save(); g.globalAlpha = a; g.translate(W / 2, cy); g.scale(pop, pop);
  g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = 'rgba(30,24,45,.96)'; rr(g, -cw / 2, top, cw, ch, 6); g.fill(); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const put = (t, y, font, col) => { g.font = font; g.fillStyle = col; g.fillText(t, 0, y); };
  if (!R.ok) {
    put(R.title, top + 50, SERIF(30), C.ink); put(R.sub, top + 92, UI(400, 17), C.sub);
    if (R.regret) put(R.regret, top + 130, UI(600, 18), GRADE[R.grade].color);
    g.restore(); return;
  }
  g.font = UI(600, 16); g.textAlign = 'left'; g.fillStyle = paddle ? '#ffc21a' : junk ? '#9fd3c0' : GRADE[c.grade].color;
  g.fillText((paddle ? '전설 탁구채' : junk ? '잡동사니' : GRADE[c.grade].label) + (R.near ? '  ·  기포' : ''), -cw / 2 + 24, top + 30);
  const mark = R.first ? '처음 잡았어요' : fish && R.rec ? '새 기록' : '';
  if (mark) { g.textAlign = 'right'; g.fillStyle = C.gold; g.fillText(mark, cw / 2 - 24, top + 30); }
  g.textAlign = 'center';
  if (R.img?.complete && R.img.naturalWidth) g.drawImage(R.img, -62, top + 44, 124, 124);
  else { g.font = '64px sans-serif'; g.fillStyle = '#fff'; g.fillText(c.emoji, 0, top + 106); }
  if (fish) { // 이름 옆 크기 = 숫자라서 금색 (한 줄로 가운데)
    const cm = `${R.cm}cm${R.tier ? ` ${R.tier.label}` : ''}`;
    g.font = SERIF(30); const nw = g.measureText(c.name).width; g.font = UI(700, 26); const x = -(nw + 12 + g.measureText(cm).width) / 2;
    g.textAlign = 'left'; g.fillStyle = R.tier ? R.tier.color : C.gold; g.fillText(cm, x + nw + 12, top + 191);
    g.font = SERIF(30); g.fillStyle = C.ink; g.fillText(c.name, x, top + 190); g.textAlign = 'center';
  } else put(junk ? `에이… ${ineName(c.name)}` : `${c.name}!`, top + 190, SERIF(30), C.ink);
  let y = top + 218; for (const [t, font, col, h] of L) { put(t, y + h / 2, font, col); y += h; }
  if (ask) drawSwapQ(g, W, cy, R, cw, y + 4, pop);
  g.restore();
}
function drawSwapQ(g, W, cy, R, cw, y0, pop) {
  const w = R.swap, o = CATCH[w.id], coin = (p) => `${Math.round(p) / 10}코인`;
  g.fillStyle = 'rgba(239,224,194,.15)'; g.fillRect(-cw / 2 + 24, y0, cw - 48, 1);
  if (w.state === 'done') { g.font = UI(600, 18); g.fillStyle = C.gold; g.fillText(plain(w.msg), 0, y0 + 66); w.btns = null; return; }
  g.font = UI(400, 16); g.fillStyle = C.sub; g.fillText('가방이 꽉 차고 오늘 판매 한도도 다 찼어요.', 0, y0 + 24);
  g.fillText(`가장 싼 ${o?.name || w.id} ${stars(w.q)}(${coin(w.p)}) 대신 이걸(${coin(w.p_in)}) 넣을까요?`, 0, y0 + 48);
  const bw = (cw - 60) / 2, bh = 42, by = y0 + 70; w.btns = [];
  g.save(); if (w.state === 'busy') g.globalAlpha *= 0.5;
  for (const [bx, label, k] of [[-bw - 6, '가방에 넣기', 'yes'], [6, '놓아주기', 'no']]) {
    rr(g, bx, by, bw, bh, 5);
    if (k === 'yes') { g.fillStyle = C.ink; g.fill(); } else { g.lineWidth = 1; g.strokeStyle = 'rgba(239,224,194,.36)'; g.stroke(); }
    g.font = UI(k === 'yes' ? 700 : 500, 17); g.fillStyle = k === 'yes' ? C.dark : C.ink; g.fillText(label, bx + bw / 2, by + bh / 2 + 1);
    w.btns.push({ k, x: W / 2 + bx * pop, y: cy + by * pop, w: bw * pop, h: bh * pop }); // 화면 좌표 (session.js swapPress)
  }
  g.restore();
}

function drawResult(g, W, H, S, u) {
  const R = S.result;
  const a = clamp(S.t * 4, 0, 1), pop = (0.9 + 0.1 * Math.min(1, S.t * 5)) * uiScale(); // 🔍 카드 크기(넣기·놓아주기 단추 자리도 pop으로 따라감)
  const SW = R.ok && R.swap ? 92 : 0; // 61 🎒 바꿔 넣기 물어보기 칸
  const cw = Math.min(340, W - 32), ch = R.ok ? (R.coins != null || R.srvNote ? 356 : 326) + SW : 160;
  R.card = { x: W / 2 - (cw / 2) * pop, y: H * 0.45 - (ch / 2) * pop, w: cw * pop, h: ch * pop }; // 카드 위를 톡 = 카드 닫기 (session.js onCard)
  g.save(); g.globalAlpha = a; g.translate(W / 2, H * 0.45); g.scale(pop, pop);
  glass(g, -cw / 2, -ch / 2, cw, ch, 24);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (R.ok) {
    const c = R.c, fish = c.kind === 'fish';
    const chip = c.kind === 'paddle' ? { label: '🏓 전설 탁구채', color: '#ffc21a' } : c.kind === 'junk' ? { label: '잡동사니', color: '#9fd3c0' } : GRADE[c.grade];
    g.font = UI(800, 13); const gt = chip.label + (R.near ? ' · 🫧 기포' : ''); const gw = g.measureText(gt).width + 18;
    g.fillStyle = chip.color; rr(g, -gw / 2, -ch / 2 + 16, gw, 22, 11); g.fill();
    g.fillStyle = '#0b1633'; g.fillText(gt, 0, -ch / 2 + 27);
    if (R.first) { // 도감에 처음
      g.font = UI(800, 12); const nt = '📖 NEW'; const nw = g.measureText(nt).width + 14;
      g.fillStyle = '#ff5a7a'; rr(g, cw / 2 - nw - 12, -ch / 2 + 16, nw, 22, 11); g.fill(); g.fillStyle = '#fff'; g.fillText(nt, cw / 2 - nw / 2 - 12, -ch / 2 + 27);
    }
    g.save(); g.translate(0, -28 - SW / 2); // 가운데 내용(그림~크기 배지)을 위로 — 별 줄이 들어가 카드가 커져서
    if (R.img?.complete && R.img.naturalWidth) g.drawImage(R.img, -50, -84, 100, 100);
    else { g.font = '54px sans-serif'; g.fillText(c.emoji, 0, -34); }
    g.font = JUA(26); g.fillStyle = '#fff';
    g.fillText(fish ? `${c.name} ${R.cm}cm` : c.kind === 'junk' ? `에이… ${ineName(c.name)}` : `${c.name}!`, 0, 32);
    if (R.q != null) { // ⭐ 품질 별 (7장): 별 + 값 배율 — 크기 등급(월척·대물·괴물)과 따로
      g.font = JUA(24); const st = stars(R.q), sw = g.measureText(st).width;
      g.font = UI(800, 14); const qt = `  품질 값 ×${R.qx}`, qw = g.measureText(qt).width;
      g.textAlign = 'left';
      g.font = JUA(24); g.fillStyle = R.q ? '#ffd23a' : 'rgba(255,255,255,.45)'; g.fillText(st, -(sw + qw) / 2, 62);
      g.font = UI(800, 14); g.fillStyle = R.q ? '#ffe9a8' : 'rgba(255,255,255,.7)'; g.fillText(qt, -(sw + qw) / 2 + sw, 63);
      g.textAlign = 'center';
    }
    g.font = UI(600, 13); g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillText(`리듬 정확도 ${R.acc ?? 100}% · Perfect ${R.perfects} · Good ${R.hits - R.perfects} · Miss ${R.misses}`, 0, 88);
    const line = fish ? `보통의 ${R.times}배${R.rec ? '' : ` · 이 물고기 최고 ${R.best}cm`}` : c.kind === 'junk' ? '도감에 넣었어요 · 코인 0' : c.dup ? `이미 있어서 → 조각 ${PADDLE_DUP_PIECES}개` : R.coins != null ? '' : '옷장에 들어가요 (로그인하면)';
    g.fillText(line, 0, 108);
    const badge = R.tier ? `${R.tier.icon} ${R.tier.label}!` : fish && R.rec && !R.first ? '🏆 새 기록!' : '';
    if (badge) {
      g.font = UI(800, 14); const tw = g.measureText(badge).width + 22;
      g.fillStyle = R.tier ? R.tier.color : '#FF8A1F'; rr(g, -tw / 2, 120, tw, 26, 13); g.fill();
      g.fillStyle = R.tier ? '#2a1a00' : '#fff'; g.fillText(badge, 0, 133);
    }
    g.restore();
    if (R.coins != null || R.srvNote) { // 서버(로그인)에서 받은 코인
      g.font = UI(800, 14); g.fillStyle = R.srvNote ? '#ff9a9a' : '#ffd23a';
      if (SW) drawSwap(g, W, H, R, cw, ch, pop);
      else g.fillText(R.srvNote || resultCoins(R, c), 0, ch / 2 - 22);
    }
  } else {
    g.font = JUA(28); g.fillStyle = '#fff'; g.fillText(R.title, 0, -26);
    g.font = UI(600, 14); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(R.sub, 0, 10);
    if (R.regret) { g.font = JUA(18); g.fillStyle = GRADE[R.grade].color; g.fillText(R.regret, 0, 44); }
  }
  g.restore();
}

// 61 🎒 가방이 꽉 차고 오늘 한도도 끝 + 방금 잡은 게 가방에서 가장 싼 것보다 비쌈 → [넣기] [놓아주기] (fishing.md 7장)
// 단추 자리는 화면 좌표로 R.swap.btns에 (session.js press가 씀)
function drawSwap(g, W, H, R, cw, ch, pop) {
  const w = R.swap, o = CATCH[w.id], coin = (p) => `${Math.round(p) / 10}코인`;
  const y0 = ch / 2 - 112;
  g.font = UI(800, 13); g.fillStyle = '#ffb27a';
  g.fillText('🎒 가방이 꽉 차고 오늘 판매 한도도 다 찼어요', 0, y0);
  if (w.state === 'done') {
    g.font = UI(800, 14); g.fillStyle = '#ffd23a';
    g.fillText(w.msg, 0, y0 + 30);
    w.btns = null; return;
  }
  g.font = UI(700, 13); g.fillStyle = '#fff';
  g.fillText(`가방에서 가장 싼 ${o?.emoji || '🐟'} ${o?.name || w.id} ${stars(w.q)}(${coin(w.p)})를`, 0, y0 + 22);
  g.fillText(`놓아주고 이걸(${coin(w.p_in)}) 넣을까요?`, 0, y0 + 41);
  const bw = (cw - 48) / 2, bh = 34, by = y0 + 56, busy = w.state === 'busy';
  const btn = [[-bw - 6, '🎒 넣기', '#FF8A1F', 'yes'], [6, '🌊 놓아주기', 'rgba(255,255,255,.18)', 'no']];
  w.btns = [];
  for (const [bx, label, col, k] of btn) {
    g.save(); if (busy) g.globalAlpha *= 0.5;
    g.fillStyle = col; rr(g, bx, by, bw, bh, 17); g.fill();
    g.font = UI(800, 15); g.fillStyle = '#fff'; g.fillText(label, bx + bw / 2, by + bh / 2 + 1);
    g.restore();
    // 카드는 (W/2, H*0.45)에서 pop배 → 화면 좌표
    w.btns.push({ k, x: W / 2 + bx * pop, y: H * 0.45 + by * pop, w: bw * pop, h: bh * pop });
  }
}

// 색 달아오름 색: 겹 0~3 → 주황(1) · 분홍(2) · 금색(3) 사이를 부드럽게. 'r,g,b' 글자로 돌려줌

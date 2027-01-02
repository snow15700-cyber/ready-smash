// 🏆 신화 감정표현(=승리 포즈) 레지스트리 & 런너 (src/mythicEmotes/index.js)
// - 8종 공식 신화 스매시의 '승리 에필로그' 확장 컷신
// - victory.js (1v1/2v2 승리), plaza (제자리 3D), dress.js / gachaShop.js (옷장·상점·뽑기 풀 컷신 프리뷰) 공용 진입점
import { createCutsceneStage, createPlazaCtx } from './stage.js';
import winter from './winter.js';
import samurai from './samurai.js';
import western from './western.js';
import bakery from './bakery.js';
import fishing from './fishing.js';
import neon from './neon.js';
import meteor from './meteor.js';
import triangle from './triangle.js';

export const MYTH_PLAZA_COOLDOWN = 12; // 광장 신화 감정표현 쿨타임(초)
export const MYTH_PLAZA_RADIUS = 14;   // 광장 주변 효과음 반경(m)

export const MYTHIC_EMOTE_LIST = [
  winter,
  samurai,
  western,
  bakery,
  fishing,
  neon,
  meteor,
  triangle,
];

export const MYTHIC_EMOTES = Object.fromEntries(MYTHIC_EMOTE_LIST.map((d) => [d.id, d]));

export const isMythicEmote = (id) => !!(id && MYTHIC_EMOTES[id]);
export const getMythicEmote = (id) => (id ? MYTHIC_EMOTES[id] || null : null);

/**
 * 승리 / 옷장·상점·뽑기 프리뷰 풀 컷신 시작
 * @param {string} id - 'myth_winter' 등
 * @param {object} opts - createCutsceneStage 옵션 (world|scene/camera/renderer, winner, teammate, losers, meta, sound, reducedMotion, overlayContainer, mode)
 */
export function playMythicVictory(id, opts = {}) {
  const def = MYTHIC_EMOTES[id];
  if (!def) return null;
  const len = def.len ?? 6.0;
  const stage = createCutsceneStage({
    ...opts,
    bgKind: def.theme,
    bgFallback: def.palette,
    len,
  });

  let runner = null;
  try {
    runner = def.playVictory(stage.ctx) || {};
  } catch (err) {
    console.error(`[mythicEmotes] playVictory error (${id}):`, err);
    stage.dispose();
    return null;
  }

  let lastT = 0;
  let cleared = false;

  return {
    id,
    def,
    len,
    ctx: stage.ctx,
    tick(elapsed, dtOverride = null) {
      if (cleared) return;
      const t = Math.max(0, Math.min(len, elapsed));
      const dt = dtOverride != null ? dtOverride : Math.max(0, t - lastT);
      lastT = t;
      try {
        runner.tick?.(t, dt);
      } catch (err) {
        console.error(`[mythicEmotes] tick error (${id}):`, err);
      }
    },
    clear() {
      if (cleared) return;
      cleared = true;
      try { runner.clear?.(); } catch { /* ignore */ }
      stage.dispose();
    },
  };
}

/**
 * 광장 제자리 3D 연출 시작 (카메라·배경·2D 오버레이 점유 금지)
 * @param {object} char - makeCharacter 인스턴스
 * @param {string} id - 'myth_winter' 등
 * @param {object} opts - { sound, reducedMotion }
 */
export function playMythicPlaza(char, id, opts = {}) {
  const def = MYTHIC_EMOTES[id];
  if (!def || !char) return null;
  const len = def.plazaLen ?? 4.0;
  const plaza = createPlazaCtx(char, { ...opts, len });

  let runner = null;
  try {
    runner = def.playPlaza(plaza.ctx) || {};
  } catch (err) {
    console.error(`[mythicEmotes] playPlaza error (${id}):`, err);
    plaza.dispose();
    return null;
  }

  let lastT = 0;
  let cleared = false;

  return {
    id,
    def,
    len,
    ctx: plaza.ctx,
    tick(elapsed, dtOverride = null) {
      if (cleared) return;
      const t = Math.max(0, Math.min(len, elapsed));
      const dt = dtOverride != null ? dtOverride : Math.max(0, t - lastT);
      lastT = t;
      try {
        runner.tick?.(t, dt);
      } catch (err) {
        console.error(`[mythicEmotes] plaza tick error (${id}):`, err);
      }
    },
    clear() {
      if (cleared) return;
      cleared = true;
      try { runner.clear?.(); } catch { /* ignore */ }
      plaza.dispose();
    },
  };
}

/* ───────────── 상점 · 옷장 · 뽑기 썸네일 / 스와치 ───────────── */
const badgeCache = new Map();

export function mythicEmoteImage(it, px = 128) {
  const def = MYTHIC_EMOTES[it?.emote];
  if (!def) return '';
  const key = `${def.id}/${px}`;
  if (badgeCache.has(key)) return badgeCache.get(key);

  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const g = c.getContext('2d');
  const [c0, c1, c2] = def.palette || ['#1a0b2e', '#9b2c5c', '#ffd6a5'];

  // 배경 그라데이션
  const bg = g.createLinearGradient(0, 0, px, px);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.55, c1);
  bg.addColorStop(1, c2);
  g.fillStyle = bg;
  g.fillRect(0, 0, px, px);

  // 중앙 빛무리
  const rad = g.createRadialGradient(px * 0.5, px * 0.45, px * 0.05, px * 0.5, px * 0.45, px * 0.52);
  rad.addColorStop(0, 'rgba(255,255,255,0.45)');
  rad.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = rad;
  g.fillRect(0, 0, px, px);

  // 외곽 신화 금빛 테두리
  g.strokeStyle = 'rgba(255,228,168,0.85)';
  g.lineWidth = Math.max(2, px * 0.04);
  g.strokeRect(g.lineWidth * 0.5, g.lineWidth * 0.5, px - g.lineWidth, px - g.lineWidth);

  // 중앙 심볼 이모지
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.round(px * 0.46)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = Math.round(px * 0.08);
  g.fillText(def.emo, px * 0.5, px * 0.47);

  // 하단 MYTH 배지
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(10,8,20,0.62)';
  const bh = Math.round(px * 0.2);
  g.fillRect(0, px - bh, px, bh);
  g.fillStyle = '#ffe9b8';
  g.font = `800 ${Math.round(px * 0.11)}px Pretendard,sans-serif`;
  g.fillText('MYTHIC', px * 0.5, px - bh * 0.48);

  const url = c.toDataURL();
  badgeCache.set(key, url);
  return url;
}

export function mythicEmoteSwatchHtml(it) {
  const src = mythicEmoteImage(it, 128);
  if (!src) return `<span class="sw emote">${it?.emo || '★'}</span>`;
  return `<span class="myth-shine"><img class="sw img" src="${src}" alt="" /></span>`;
}

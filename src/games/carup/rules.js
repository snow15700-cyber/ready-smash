// 🚗 '강화하시고, 출발!' 강화 규칙 & 피파온라인 확률표 (docs/dev/carup.md 1·2·3-1장)
//  - 3단계 서버(SQL)에서도 그대로 재사용할 순수 JS 모듈
import { tierOfLevel } from './levels.js';

export const PART_COST = 5; // ⚙️ 부품 1회 비용
export const PROTECT_MIN_LV = 5; // 5강에서 도전할 때부터 코인으로 보호
export const PROTECT_COSTS = [500, 600, 700, 800, 900, 1000, 1100, 1200]; // 지금 단계 5강 … 12강 (서버 supabase/171과 같게)
export const PROTECT_DAY_MAX = 12; // 하루 보호 번수
export const TICKET_REFUND = 200; // 옛 보호권 1장 → 코인
export const DENT_DROP = 3; // 보호 없이 3단계 이상 떨어지면 찌그러짐
export const ANNOUNCE_START_LV = 11; // 10→11강 이상 시작 시 광장 상단 '도전 예고'
export const NOTIFY_SUCCESS_LV = 8; // 8강 이상 성공 시 광장 상단 알림
export const NOTIFY_FAIL_MIN_LV = 6; // 보호 없이 6강 이상에서 3단계 이상 하락 시 광장 알림
export const BONUS_BY_TIER = { basic: 0, bronze: 5, silver: 10, gold: 15, platinum: 20 };
export const CARUP_CARS = ['roadster', 'suv', 'light', 'drift', 'time']; // 눈썰매('sleigh') 제외
export const MAX_LV = 13;
export const DAY_PARTS_MAX = 300;
// 158: 실제로 걸리는 시간 기준 — 09시 1분 약 15개, 나머지 1분 약 10개 (carup.md 5-6). 서버 supabase/158_carup_parts.sql과 같게
export const SEC_PER_PART = 3; // 09시 3초에 1개 · 짧게 끝난 탁구도
export const COMMUTE_PARTS_RUN_MAX = 60; // 무한 3분
export const MATCH_PARTS = 50;
export const FISH_PARTS = 7;
export const BIGFISH_PARTS_HOME = [30, 50, 70]; // 1·2·3막 귀항
export const carupLostParts = (secs) => Math.max(10, Math.min(60, Math.floor(secs / 6))); // 대어잡이 줄이 끊겨도 배를 탄 시간만큼 1분에 10개

export function carupCommuteParts(secs, bonusPct = 0, endless = false) {
  const s = Math.max(0, Number(secs) || 0), base = Math.min(Math.floor((endless ? s : Math.min(s, 60)) / SEC_PER_PART), COMMUTE_PARTS_RUN_MAX);
  const bonus = bonusPct > 0 && base > 0 ? Math.ceil((base * bonusPct) / 100) : 0;
  return { base, bonus, total: base + bonus };
}

export function carupCommuteCoinBonus(baseCoins, bonusPct = 0) {
  return bonusPct > 0 && baseCoins > 0 ? Math.ceil((baseCoins * bonusPct) / 100) : 0;
}

export const carupMatchParts = (secs) => Math.max(0, Math.min(MATCH_PARTS, Math.floor(secs / SEC_PER_PART)));

// key = 현재 단계 (1..12) → 다음 단계 도전
// failDrops[i] = 실패 시 (i + 1)강으로 떨어질 확률(%) — 합계 100
export const ENHANCE_TABLE = {
  1: { rate: 1.00, failDrops: [] },
  2: { rate: 0.81, failDrops: [100] },
  3: { rate: 0.64, failDrops: [65, 35] },
  4: { rate: 0.50, failDrops: [45, 40, 15] },
  5: { rate: 0.26, failDrops: [35, 40, 25] },
  6: { rate: 0.15, failDrops: [10, 32, 36, 22] },
  7: { rate: 0.07, failDrops: [4, 10, 30, 35, 21] },
  8: { rate: 0.05, failDrops: [2, 4, 10, 28, 35, 21] },
  9: { rate: 0.04, failDrops: [1, 2, 4, 10, 28, 34, 21] },
  10: { rate: 0.03, failDrops: [1, 1, 2, 4, 10, 28, 34, 20] },
  11: { rate: 0.02, failDrops: [1, 1, 1, 2, 4, 9, 28, 34, 20] },
  12: { rate: 0.01, failDrops: [1, 1, 1, 1, 2, 4, 9, 27, 34, 20] },
};

export function bonusPctForCar(lv, dented = false) {
  if (dented) return 0;
  return BONUS_BY_TIER[tierOfLevel(lv).id] || 0;
}

export function failSummary(lv) {
  const row = ENHANCE_TABLE[lv];
  if (!row || !row.failDrops.length) {
    return { minLv: lv, maxLv: lv, dentChancePct: 0, drops: [] };
  }
  const drops = row.failDrops.map((pct, i) => {
    const toLv = i + 1;
    return { toLv, pct, isDent: lv - toLv >= DENT_DROP };
  });
  const dentChancePct = drops.filter((d) => d.isDent).reduce((s, d) => s + d.pct, 0);
  return {
    minLv: drops[0].toLv,
    maxLv: drops[drops.length - 1].toLv,
    dentChancePct,
    drops,
  };
}

function pickDrop(lv, failDrops, rnd) {
  const roll = rnd() * 100;
  let acc = 0;
  for (let i = 0; i < failDrops.length; i++) {
    acc += failDrops[i];
    if (roll < acc) return i + 1;
  }
  return failDrops.length;
}

/**
 * 한 번 강화 판정 (브라우저 시안용, 나중엔 서버 SQL이 동일 로직 실행)
 * force: null | 'ok' | 'mild_fail' | 'dent_fail'
 */
export function rollEnhance({ lv, dented = false, useTicket = false, force = null }, rnd = Math.random) {
  const row = ENHANCE_TABLE[lv];
  if (!row) return null;

  const canProtect = lv >= PROTECT_MIN_LV && useTicket;
  let ok;
  if (force === 'ok') ok = true;
  else if (force === 'mild_fail' || force === 'dent_fail') ok = row.rate >= 1;
  else ok = rnd() < row.rate;

  if (ok) {
    return {
      ok: true,
      fromLv: lv,
      toLv: lv + 1,
      drop: 0,
      protected: false,
      dented: false,
      becameDented: false,
      recovered: Boolean(dented),
      usedProtection: canProtect,
    };
  }

  if (canProtect) {
    return {
      ok: false,
      fromLv: lv,
      toLv: lv,
      drop: 0,
      protected: true,
      dented: Boolean(dented),
      becameDented: false,
      recovered: false,
      usedProtection: true,
    };
  }

  let toLv;
  const maxDropLv = row.failDrops.length;
  if (force === 'dent_fail') {
    const dentTargets = [];
    for (let i = 0; i < row.failDrops.length; i++) {
      if (lv - (i + 1) >= DENT_DROP) dentTargets.push(i + 1);
    }
    if (dentTargets.length) {
      // 자연스러운 3~4단계 하락 우선 (가능하면 lv - 3)
      toLv = dentTargets.includes(lv - DENT_DROP) ? lv - DENT_DROP : dentTargets[dentTargets.length - 1];
    } else {
      toLv = 1;
    }
  } else if (force === 'mild_fail') {
    toLv = maxDropLv; // 가장 덜 떨어지는 단계(1~2단계 하락)
  } else {
    toLv = pickDrop(lv, row.failDrops, rnd);
  }

  const drop = Math.max(0, lv - toLv);
  const becameDented = drop >= DENT_DROP;
  return {
    ok: false,
    fromLv: lv,
    toLv,
    drop,
    protected: false,
    dented: Boolean(dented) || becameDented,
    becameDented,
    recovered: false,
    usedProtection: false,
  };
}

/**
 * 뒤 전시대 상위 3대 계산:
 *  - 사람당 제일 높은 차 1대씩 (서로 다른 3명)
 *  - 동률이면 먼저 달성한 사람 우선 (achievedAt 오름차순)
 *  - 떨어진 차도 현재 단계 그대로 자연 반영 (3위 안이면 찌그러진 모습 유지)
 */
export function computeTop3(playerEntry, npcs = []) {
  const bestByOwner = new Map();
  const consider = (e) => {
    if (!e || !e.owner) return;
    const prev = bestByOwner.get(e.owner);
    if (
      !prev ||
      e.lv > prev.lv ||
      (e.lv === prev.lv && (e.achievedAt ?? 0) < (prev.achievedAt ?? 0))
    ) {
      bestByOwner.set(e.owner, { ...e });
    }
  };
  if (Array.isArray(playerEntry)) playerEntry.forEach(consider);
  else if (playerEntry) consider(playerEntry);
  for (const n of npcs) consider(n);

  return [...bestByOwner.values()]
    .sort((a, b) => (b.lv - a.lv) || ((a.achievedAt ?? 0) - (b.achievedAt ?? 0)))
    .slice(0, 3);
}

// 🏅 업적 (서버 pingpong__carup_ach = supabase/157_carup_ach.sql과 같게) — st = 지금까지의 강화 기록을 센 것
export function carupStat(st, carId, res) {
  st.n = (st.n || 0) + 1; st.best = Math.max(st.best || 1, res.toLv);
  if (res.protected) st.guard = (st.guard || 0) + 1;
  if (res.becameDented) st.dent = true;
  if (res.recovered) st.fix = true;
  if (res.fromLv >= 6 && res.toLv === 1) st.zero = true;
  st.run ||= {}; st.run[carId] = res.ok ? (st.run[carId] || 0) + 1 : 0;
  return st;
}
export function carupAch(st, carId, cars) {
  const ok = [];
  for (const lv of [5, 8, 11, 13]) if (st.best >= lv) ok.push('cu_lv' + lv);
  if (st.n >= 100) ok.push('cu_try100');
  if (st.run?.[carId] >= 5) ok.push('cu_streak5');
  if (CARUP_CARS.every((id) => (cars[id]?.lv || 1) >= 5)) ok.push('cu_all5');
  if (st.guard >= 10) ok.push('cu_guard10');
  if (st.dent) ok.push('cu_dent');
  if (st.fix) ok.push('cu_fix');
  if (st.zero) ok.push('cu_zero');
  return ok;
}

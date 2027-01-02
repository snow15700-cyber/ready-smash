// 로컬 가짜 서버: 서버 설정(VITE_SUPABASE_URL)이 없을 때(로컬 테스트·npm run check) src/account.js의 call()이 대신 부른다.
// 브라우저 localStorage('smash-local-db')에 저장. ⚠️ 서버 SQL(supabase/NN_*.sql) 규칙을 바꾸면 여기도 같은 규칙으로.
import { store, validPin, AI_HITS_PER_COIN } from './account.js';
import * as SR from './games/stealth/rules.js';
import { gachaMyth, BOSS_SETS, ITEMS, ITEM, GRADES, GACHA_PRICE, poolPity, EMOTE_SLOTS, inPool, isHigh } from './items.js';
import { SEASON_XMAS } from './xmas/flag.js';
import { XMAS_GIFTS, xmasDupCoins } from './xmas/rewards.js'; // 100 🎄 선물 + 이미 가졌으면 코인
import { ACH, REWARD, GAG_PADDLES } from './achievements.js';
// 업적과 같이 주는 아이템 (supabase/70 pingpong_ach_items와 같게): 🐋 대어잡이 막 클리어 = 사장님 옷 몸 + 머리
const ACH_ITEMS = Object.fromEntries(BOSS_SETS.map((b) => [b.ach, ['body_' + b.outfit, 'head_' + b.hat]]));
// 159 🧭 김제빵 부탁: 랠리가 끝날 때마다
function npcRally(p, hits) { const r = p.npc?.baker; if (!r?.at || r.step >= 5) return null; r.n = rallyCount(r.step, r.n, hits); return { id: 'baker', n: r.n, goal: npcGoal('baker', r.step) }; }
const resOk = (p, id) => !['late', 'angler', 'butler', 'penguin', 'snowkid', 'star'].includes(id) || p.npc?.[id]?.step >= 5 || new URLSearchParams(globalThis.location?.search || '').has('npchome'); // ?npchome=1 = 다 끝낸 것처럼 (npc/neighbor.js TRY) · 203 🧭 단골은 다섯 번째 부탁까지 끝내야 수다
function achItems(p, id) { for (const it of ACH_ITEMS[id] || []) { p.owned ||= []; if (!p.owned.includes(it)) p.owned.push(it); } }
import { boostAt, breakAt, breakBonusAt, nowMs } from './breaks.js';
import { BEST_DAYS, DAY_TURNS as RES_TURNS, EST_USD as RES_EST, MONTH_USD as RES_USD, editMemos, kstDay, showMemos } from './games/residents/ai/rules.js'; // 200 💬 AI 주민
import { studyLocal } from './games/study/rules.js';
import { koreaDay, missionsFor, MISSION_ALL, MISSION_COIN, MISSION_XMAS_ALL, xmasMissionsOn } from './missions.js';
import { SERIES, SERIES_NEED, seriesHave, setOf, setAmount, setLabel } from './sets.js';
import { seriesTitle } from './titleColors.js';
import { SET_CATS, SET_ICONS, lookOf } from './outfitSets.js';
import * as FR from './games/fishing/rules.js';
import * as MK from './games/fishing/market.js';
import { GEAR, gearState } from './games/fishing/gear.js'; // 165
import * as CR from './games/cats/rules.js';
import { FOOD_FX, FOOD_LABEL, LUCKY_CAN, PLAZA_USE, foodPct } from './games/props/rules.js';
import * as CM from './games/commute/rules.js';
import { FURN_NPC as HOME_FURN_NPC, FURN_PRICE as HOME_FURN_PRICE, STARTER as HOME_STARTER, SETS as HOME_SETS, SURF_PRICE as HOME_SURF_PRICE, TANK_CAP as HOME_TANK_CAP, PHOTO_CAP as HOME_PHOTO_CAP } from './games/home/rules.js'; // 123·136 🛋️ 가구 값·묶음
import { GOAL_WEEKS, goalRunOk } from './teamGoal.js';
import { bfHomeCoins, bfLostPay, bfSizeBonus } from './games/bigfish/coins.js'; // 105 🐋 대어잡이 판마다 코인
import { isBadNick } from './nickRules.js';
import { FOUND as NPC_FOUND, NPC, BIG as NPC_BIG, OPEN as NPC_OPEN, PARTIES as NPC_PARTIES, allStep, REWARDS as NPC_REWARDS, DID_OF as NPC_DID_OF, catCount, didCount, fishCount, goalOf as npcGoal, starCount, rallyCount, runCount } from './games/npc/data.js'; // 159 🧭 숨은 단골들
import { CATS as LIAR_CATS } from './games/memo/words.js'; // 132 🕵️ 라이어 제시어
import { ANNIV_STAMPS, ANNIV_GOAL, ANNIV_TIERS, ANNIV_EVENT_SID, ANNIV_FOODS, ANNIV_START, ANNIV_END, ANNIV_CLAIM_END, annivOn } from './anniv/rules.js'; // 128 🎂 한 달 도장판 // 86: 닉네임 금칙어 (서버 pingpong__bad_nick과 같게)
import {
  CARUP_CARS, MAX_LV as CARUP_MAX_LV, PART_COST as CARUP_PART_COST, PROTECT_COSTS as CARUP_PROTECT_COSTS,
  TICKET_REFUND as CARUP_TICKET_REFUND,
  PROTECT_MIN_LV as CARUP_PROTECT_MIN_LV, DENT_DROP as CARUP_DENT_DROP,
  NOTIFY_SUCCESS_LV as CARUP_NOTIFY_SUCCESS_LV, NOTIFY_FAIL_MIN_LV as CARUP_NOTIFY_FAIL_MIN_LV,
  DAY_PARTS_MAX as CARUP_DAY_PARTS_MAX,
  FISH_PARTS as CARUP_FISH_PARTS,
  BIGFISH_PARTS_HOME as CARUP_BF_HOME_PARTS, carupLostParts,
  bonusPctForCar as carupBonusPctCalc, rollEnhance as carupRollEnhance,
  carupCommuteParts, carupMatchParts, carupCommuteCoinBonus, carupStat, carupAch,
} from './games/carup/rules.js'; // 155 🚗 자동차 강화

// 49 🚚 광장 음식 효과: at 시각에 남아 있으면 kind의 %
const foodAt = (p, kind, at, won = false) => (p?.food && (p.foodUntil || 0) > at ? foodPct(p.food, kind, won) : 0);

// 155 🚗 자동차 강화 로컬 상태 도우미 (supabase/155_carup.sql과 같은 규칙)
function carupEnsure(p) {
  const w = (p.carup ||= { parts: 0, day: null, dayParts: 0, dayOtherParts: 0, cars: {}, log: [], logSeq: 0 });
  if (w.tickets) p.coins = (p.coins || 0) + w.tickets * CARUP_TICKET_REFUND; // 171: 옛 보호권 → 코인
  w.tickets = 0; return w;
}
function carupBonusPct(p, carId) {
  if (!CARUP_CARS.includes(carId)) return 0;
  const c = p?.carup?.cars?.[carId];
  return carupBonusPctCalc(c?.lv || 1, !!c?.dented);
}
function carupGrantParts(p, amount, source, now) {
  if (!p || !(amount > 0)) return 0;
  const w = carupEnsure(p);
  const today = koreaDay(now);
  const vDay = w.day === today ? w.dayParts || 0 : 0;
  const vOther = w.day === today ? w.dayOtherParts || 0 : 0;
  const isOther = source !== 'commute';
  const rem = Math.max(0, CARUP_DAY_PARTS_MAX - vDay); // 158: 하루 300만
  const give = Math.min(Math.floor(amount), rem);
  if (give > 0 || w.day !== today) {
    w.parts = (w.parts || 0) + give;
    w.day = today;
    w.dayParts = vDay + give;
    w.dayOtherParts = vOther + (isOther ? give : 0);
  }
  return give;
}
function carupTop3(db, now) {
  const best = [];
  for (const pl of Object.values(db.players || {})) {
    if (pl.bannedUntil && pl.bannedUntil > now) continue;
    let pick = null;
    for (const carId of CARUP_CARS) {
      const c = pl.carup?.cars?.[carId];
      if (!c || (c.lv || 1) < 2) continue;
      const at = c.achievedAt || 0;
      if (!pick || c.lv > pick.lv || (c.lv === pick.lv && (at < pick.at || (at === pick.at && carId < pick.car_id)))) {
        pick = { player_id: pl.id, nick: pl.nick, car_id: carId, lv: c.lv, dented: !!c.dented, at };
      }
    }
    if (pick) best.push(pick);
  }
  best.sort((a, b) => (b.lv - a.lv) || (a.at - b.at) || (a.car_id < b.car_id ? -1 : a.car_id > b.car_id ? 1 : 0) || (a.player_id < b.player_id ? -1 : a.player_id > b.player_id ? 1 : 0));
  return best.slice(0, 3).map(({ nick, car_id, lv, dented, at }) => ({ nick, car_id, lv, dented, achieved_at: new Date(at).toISOString() }));
}
function carupStateJson(p, db, now) {
  const w = carupEnsure(p);
  const today = koreaDay(now);
  const ownedList = p.cm?.cars || ['roadster'];
  return {
    wallet: {
      parts: w.parts || 0,
      part_cost: CARUP_PART_COST,
      day_parts: w.day === today ? w.dayParts || 0 : 0,
      day_parts_max: CARUP_DAY_PARTS_MAX,
      day_other_parts: w.day === today ? w.dayOtherParts || 0 : 0,
      day_other_max: CARUP_DAY_PARTS_MAX,
      protect_costs: [...CARUP_PROTECT_COSTS],
    },
    cars: CARUP_CARS.map((carId) => {
      const c = w.cars?.[carId];
      const lv = c?.lv || 1;
      const dented = !!c?.dented;
      return {
        car_id: carId,
        lv,
        dented,
        owned: carId === 'roadster' || ownedList.includes(carId),
        bonus_pct: carupBonusPctCalc(lv, dented),
        achieved_at: c?.achievedAt ? new Date(c.achievedAt).toISOString() : null,
      };
    }),
    top3: carupTop3(db, now),
    recent: (w.log || []).slice(0, 15),
  };
}

// 한국 월요일 0시 (이번 주 월척)
// 180 🚗 09시 순위: 길 하나, 한 사람 한 줄(가장 멀리 간 초). 이번 주는 판 기록에서
function cmRanks(db, course, week) {
  const by = new Map(), put = (k, x) => { if (!by.has(k) || by.get(k).secs < x.secs) by.set(k, x); };
  if (week) { const t = fishWeekStart(Date.now()); for (const r of Object.values(db.cmRuns || {})) if (r.course === course && r.fin >= t && !r.dropped && r.secs >= 0.1) put(r.pid, { pid: r.pid, secs: r.secs, car: r.car, at: r.fin }); }
  else for (const x of [...(db.cmTop || []), ...(db.cmFame || []).map((f) => ({ ...f, secs: f.eb || 60, at: f.ebAt || f.clearedAt }))]) if (x.course === course) put(x.pid || x.dev, x);
  const L = [...by.values()].sort((x, y) => y.secs - x.secs || x.at - y.at);
  return L.map((x) => { const q = x.pid && Object.values(db.players).find((y) => y.id === x.pid);
    return { pid: x.pid, name: q ? q.nick : x.nick, tag: x.pid ? null : x.tag || null, secs: x.secs, car: x.car, at: x.at, title: q?.title || null, rank: 1 + L.filter((y) => y.secs > x.secs).length }; });
}
function fishWeekStart(now) {
  const k = new Date(now + 9 * 3600e3), dow = (k.getUTCDay() + 6) % 7; // 월요일 0
  return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - dow) - 9 * 3600e3;
}
// 이번 주 1등 한 마리 (점수가 같으면 먼저 잡은 것) — 바다 술렁임은 이 기록이 세워진 뒤 지난 날 수
function fishWeekTop(db, now) {
  const since = fishWeekStart(now);
  let top = null;
  for (const l of db.fishLog || []) if (l.at >= since && (!top || l.cm > top.cm)) top = l; // 39: 1등 = 가장 긴 것
  return top;
}
// 로컬 가짜 서버의 낚시 (28·34와 같은 규칙)
// 41: 가방 칸 = 종류 × 별 — 열쇠 'id|별'(41 전 열쇠 'id'는 ★ 1개). 순서 = 서버(id → 별 많은 것)
const bagKey = (id, q) => `${id}|${q}`;
const bagSplit = (k) => { const [id, q] = k.split('|'); return { id, q: q == null ? MK.QUAL_DEF : +q }; };
// 138 🎒 한 마리씩 크기: p.fishOne = [{i, id, q, cm, at}] · 크기 모름 = 칸의 n − 줄 수
const oneOf = (p, id, q) => (p.fishOne || []).filter((o) => o.id === id && o.q === q);
const bagList = (p) => Object.entries(p.fishBag || {}).filter(([, n]) => n > 0).map(([k, n]) => ({ ...bagSplit(k), n }))
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : b.q - a.q))
  .map((b) => ({ ...b, one: oneOf(p, b.id, b.q).sort((x, y) => y.cm - x.cm || x.i - y.i).map((o) => ({ i: o.i, cm: o.cm, at: new Date(o.at).toISOString() })) }));
const bagHas = (p, id, q) => (p.fishBag?.[bagKey(id, q)] || 0) + (q === MK.QUAL_DEF ? p.fishBag?.[id] || 0 : 0);
// 칸의 n이 줄면 남는 줄 정리 (138 트리거와 같게): 크기 모름 먼저, 그다음 가운데 크기부터 (같으면 나중 것)
const oneTrim = (p, id, q) => {
  const rows = oneOf(p, id, q), n = bagHas(p, id, q);
  if (rows.length <= n) return;
  const cms = rows.map((o) => o.cm).sort((a, b) => a - b), L = cms.length, mid = L % 2 ? cms[(L - 1) / 2] : (cms[L / 2 - 1] + cms[L / 2]) / 2;
  const drop = new Set([...rows].sort((a, b) => Math.abs(a.cm - mid) - Math.abs(b.cm - mid) || b.i - a.i).slice(0, rows.length - n));
  p.fishOne = p.fishOne.filter((o) => !drop.has(o));
};
const oneAdd = (p, id, q, cm) => { p.fishOneId = (p.fishOneId || 0) + 1; (p.fishOne ||= []).push({ i: p.fishOneId, id, q, cm, at: nowMs() }); };
const bagTake = (p, id, q, k) => { // 옛 열쇠('id')도 ★로 같이 셈
  for (const key of [bagKey(id, q), ...(q === MK.QUAL_DEF ? [id] : [])]) {
    const t = Math.min(k, p.fishBag[key] || 0); p.fishBag[key] -= t; k -= t;
    if (p.fishBag[key] <= 0) delete p.fishBag[key];
  }
  oneTrim(p, id, q);
};
const bagN = (p) => MK.bagCount(bagList(p));
// 40: 오늘(한국 날짜) 물고기를 팔아 받은 코인
const fishUsed = (p) => (p.fishDay === koreaDay(nowMs()) ? p.fishDayCoins || 0 : 0);
const addFishDay = (p, c) => { const u = fishUsed(p), d = koreaDay(nowMs()); if (p.fishDay !== d) p.fishDayN = 0; p.fishDay = d; p.fishDayCoins = u + c; }; // 64: 날짜가 바뀌면 오늘 잡은 수도 0
const FISH_ACH = ['fish10', 'fish_all', 'junk_all', 'fish_bread', 'fish_big', 'fish_legend', 'fish_perf10', 'fish_dev'];
// 44 🛒: 회차마다 팔린 수 기록 db.fishSold[회차][물고기][사람] = 마리 (팔기 + 꽉 찬 가방)
function addSold(db, p, id, n) {
  const per = MK.periodKey(MK.period(nowMs()));
  const t = ((db.fishSold ||= {})[per] ||= {});
  (t[id] ||= {})[p.id] = (t[id][p.id] || 0) + n;
}
// 지난 회차들(지금 회차 빼고, 최근 9회차)의 [{ p, f, n, k }] — 서버 pingpong_fish_news의 sold
function soldRows(db) {
  const cur = MK.periodKey(MK.period(nowMs()));
  const keys = Object.keys(db.fishSold || {}).map(Number).filter((k) => k < cur).sort((x, y) => y - x);
  for (const k of keys.slice(20)) delete db.fishSold[k];
  const out = [];
  for (const k of keys.slice(0, 9)) for (const [f, by] of Object.entries(db.fishSold[k])) out.push({ p: k, f, n: Object.values(by).reduce((x, y) => x + y, 0), k: Object.keys(by).length });
  return out;
}
// 165 🎣 낚시 아이템 해금 진행 (서버 pingpong__gear_prog와 같게)
const gearProg = (p, db) => ({
  fish: Object.entries(p.fishDex || {}).reduce((s, [id, e]) => s + (FR.CATCH[id]?.kind === 'fish' ? e.n : 0), 0), combo: p.achN?.fish_combo || 0,
  home3: Object.values(db.bfVoy || {}).filter((v) => v.got?.[p.id]?.[3]?.home).length, ach: GEAR.map((g) => g.unlock).filter((u) => u.ach && !u.home3 && p.ach?.[u.ach]).map((u) => u.ach),
});
function localFish(fn, a, p, db, now) {
  if (fn === 'pingpong_fish_cast') {
    // 86: 던지기 쿨다운 5초 (서버와 같게)
    if (p.fishCastAt && now - p.fishCastAt < 5000) return { status: 'too_soon', wait: Math.ceil((5000 - (now - p.fishCastAt)) / 1000) };
    const pt = FR.landingPoint(a.p_x == null ? 13 : +a.p_x, +a.p_aim || 0, a.p_power ?? 0.5, a.p_z == null ? undefined : +a.p_z); // 36: 서는 곳·판 넘기기는 landingPoint 안에서
    const near = FR.bubbleNear(pt.x, pt.z, FR.activeBubbles(nowMs() / 1000, 'normal'));
    const owned = (p.owned || []).filter((id) => [...FR.LEGEND_PADDLES, ...FR.XMAS_LEGEND_PADDLES].some(([x]) => x === id));
    const c = FR.rollCatch(near, { owned, genre: FR.standGenre(a.p_x == null ? 13 : +a.p_x, a.p_z == null ? undefined : +a.p_z), cond: { break: !!breakAt(nowMs()), night: FR.isNight(nowMs()), rain: !!a.p_rain, xmas: SEASON_XMAS } });
    let size = { cm: 0, s: 0 };
    if (c.kind === 'fish') { // 34: 보통 크기 × 배율 + 행운 주사위 (초보자 10마리 3번 · 오늘 첫 3마리 2번 · 이번 주 1등이 안 깨진 날 수만큼 +1, 최대 +4)
      const day = new Date(nowMs() + 9 * 3600e3).toISOString().slice(0, 10);
      const dayN = p.fishDay === day ? p.fishDayN || 0 : 0; // 66: 오늘 '잡은' 수 (잡을 때 셈)
      if (p.fishLuck?.d !== day) p.fishLuck = { d: day, next: FR.LUCK.day - 1 + FR.luckGap() }; // 66: 첫 3마리 뒤 10~19마리마다
      const top = fishWeekTop(db, now);
      const dice = FR.luckDice({ caught: (db.fishLog || []).filter((l) => l.pid === p.id).length, dayN, next: p.fishLuck.next, recordDays: top ? (now - top.at) / 86400e3 : 0 });
      size = FR.fishSize(c.id, dice);
    }
    p.fishCast = { id: Math.random().toString(36).slice(2), kind: c.kind, item: c.id, grade: c.grade, cm: size.cm, s: size.s, dup: !!c.dup, near, at: now };
    p.fishCastAt = now; // 86: 쿨다운 5초
    const { at, ...cast } = p.fishCast;
    return { status: 'ok', cast };
  }
  if (fn === 'pingpong_fish_finish_c') { // 165: _ws + Perfect 최고 연속 기록 (등급에서 나올 수 있는 음표 수로 자름)
    const c = p.fishCast, r = localFish('pingpong_fish_finish_ws', a, p, db, now);
    if (r.status !== 'ok' || !r.caught) return r;
    const n = c.kind === 'fish' ? Math.min(Math.max(0, a.p_combo | 0), { common: 15, rare: 45 }[c.grade] || 75) : 0;
    if (n > (p.achN.fish_combo || 0)) p.achN.fish_combo = n;
    return { ...r, gear: gearProg(p, db) };
  }
  if (fn === 'pingpong_fish_finish' || fn === 'pingpong_fish_finish_ws') {
    const ws = fn === 'pingpong_fish_finish_ws'; // 153: 꽉 찬 가방 저절로 팔기 = 도매가
    // 86: 서버는 행 잠금으로 동시 잡기를 막는다. 로컬은 싱글 스레드라 잠금이 필요 없다.
    const c = p.fishCast;
    if (!c || c.id !== a.p_cast) return { status: 'no_cast' };
    p.fishCast = null; p.fishSwap = null; // 61: 지난번 물어보던 것은 놓아줌
    p.achN ||= {};
    if (!a.p_ok) { p.achN.fish_pr = 0; return { status: 'ok', caught: false, player: null }; }
    const stage = c.kind === 'junk' ? 'junk' : c.grade;
    if ((now - c.at) / 1000 < FR.MIN_SEC[stage]) return { status: 'too_fast' };
    const carParts = (c.kind === 'fish' || c.kind === 'paddle') ? carupGrantParts(p, CARUP_FISH_PARTS, 'fish', now) : 0; // 155
    // 35: 물고기는 가방에, 꽉 찼으면 그 자리에서 지금 시세로 (분당 주머니는 안 씀)
    let base = 0, brk = 0, brkPct = 50, bagged = false, sold = false;
    const q = Math.min(3, Math.max(0, Math.round(a.p_q ?? MK.QUAL_DEF) || 0)); // 41: 별은 범위만 자름
    p.fishBag ||= {};
    if (c.kind === 'fish') {
      if (bagN(p) < MK.BAG_MAX) { const k = bagKey(c.item, q); p.fishBag[k] = (p.fishBag[k] || 0) + 1; oneAdd(p, c.item, q, c.cm); bagged = true; }
      else { // 꽉 참 → 바로 지금 시세(× 별 배율)로 (쉬는 시간 보너스 없음 · 172: 하루 한도 없음)
        base = Math.floor((ws ? MK.wsPrice(c.item) : MK.priceOf(c.item, nowMs(), q)) / 10); // 153: 도매가
        sold = true; addFishDay(p, base); if (!ws) addSold(db, p, c.item, 1);
      }
    }
    const total = base + brk;
    let first = false, rec = false, pieces = 0, best = 0;
    if (c.kind === 'paddle') {
      p.owned ||= [];
      if (p.owned.includes(c.item)) pieces = FR.PADDLE_DUP_PIECES; else p.owned.push(c.item);
    } else {
      p.fishDex ||= {};
      const e = p.fishDex[c.item];
      first = !e; rec = c.kind === 'fish' && (first || c.cm > e.best);
      p.fishDex[c.item] = { n: (e?.n || 0) + 1, best: Math.max(e?.best || 0, c.cm), at: rec ? now : e?.at || null };
      best = p.fishDex[c.item].best;
      if (c.kind === 'fish') {
        (db.fishLog ||= []).push({ pid: p.id, id: c.item, cm: c.cm, s: c.s ?? c.cm, at: now });
        const day = koreaDay(nowMs()), dn = p.fishDay === day ? p.fishDayN || 0 : 0; // 66 🍀: 잡으면 오늘 수 +1
        if (p.fishDay !== day) p.fishDayCoins = 0; // (64 트리거와 같게)
        p.fishDay = day; p.fishDayN = dn + 1;
        if (p.fishLuck?.d === day && dn >= p.fishLuck.next) while (p.fishLuck.next <= dn) p.fishLuck.next += FR.luckGap();
      }
    }
    const run = a.p_perfect ? (p.achN.fish_pr || 0) + 1 : 0;
    p.achN.fish_pr = run;
    p.coins = (p.coins || 0) + total;
    p.pieces = (p.pieces || 0) + pieces;
    const dex = Object.keys(p.fishDex || {});
    const ok = {
      fish10: dex.filter((id) => FR.CATCH[id]?.kind === 'fish').length >= 10,
      fish_all: FR.SPECIES.filter((s) => s.cond !== 'xmas').every((s) => dex.includes(s.id)),
      junk_all: FR.JUNK.filter((s) => s.cond !== 'xmas').every((s) => dex.includes(s.id)),
      fish_bread: c.item === 'baguette', fish_big: c.kind === 'fish' && (c.s ?? c.cm) >= FR.BIG_CM, fish_legend: c.kind === 'fish' && c.grade === 'legend', fish_dev: c.item === 'xm_dev', fish_perf10: run >= 10,
    };
    p.ach ||= {};
    const fresh = [];
    for (const id of FISH_ACH) if (ok[id] && !p.ach[id]) { p.ach[id] = new Date(now).toISOString(); p.coins += REWARD[ACH[id].grade]; achItems(p, id); fresh.push({ id, coins: REWARD[ACH[id].grade] }); }
    const { at, ...cast } = c;
    return { status: 'ok', caught: true, cast, q: c.kind === 'fish' ? q : null, coins: total, bonus: Math.min(brk, total), bonus_pct: brkPct, capped: false, day_coins: fishUsed(p), day_cap: null, bagged, sold, ws: sold && !!ws, bag: bagList(p), first, rec, best, big: c.kind === 'fish' && (c.s ?? c.cm) >= FR.BIG_CM, pieces, swap: null, car_parts: carParts, new: fresh };
  }
  if (fn === 'pingpong_fish_swap') { // 61 🎒: 가방에서 가장 싼 1마리를 놓아주고 넣기 (p_yes) · 아니면 방금 잡은 것을 놓아줌
    const s = p.fishSwap; p.fishSwap = null;
    if (!s || p.fishCast || now - s.at > 600e3) return { status: 'none', bag: bagList(p) };
    if (!a.p_yes) return { status: 'ok', kept: false, bag: bagList(p) };
    const ms = nowMs();
    let out = null;
    if (bagN(p) >= MK.BAG_MAX) {
      const ch = MK.cheapestIn(bagList(p), ms);
      if (MK.priceOf(ch.id, ms, ch.q) >= MK.priceOf(s.item, ms, s.q)) return { status: 'not_cheaper', bag: bagList(p) };
      bagTake(p, ch.id, ch.q, 1); out = { id: ch.id, q: ch.q };
    }
    const k = bagKey(s.item, s.q); p.fishBag[k] = (p.fishBag[k] || 0) + 1;
    if (typeof s.cm === 'number') oneAdd(p, s.item, s.q, s.cm); // 138
    return { status: 'ok', kept: true, out, bag: bagList(p) };
  }
  if (fn === 'pingpong_fish_sell') {
    const items = bagList(p).filter((b) => (a.p_fish == null || b.id === a.p_fish) && (a.p_q == null || b.q === a.p_q)).map((b) => [b.id, b.n, b.q]);
    const day = { day_coins: fishUsed(p), day_cap: null };
    if (!items.length) return { status: 'empty', bag: bagList(p), ...day };
    // 40: 비싼 것부터 (쉬는 시간 보너스 없음)
    const r = MK.sellPlan(items, nowMs());
    if (!r.sold.length) return { status: 'capped', kept: r.kept, bag: bagList(p), ...day };
    for (const [id, k, , q] of r.sold) { bagTake(p, id, q, k); addSold(db, p, id, k); }
    const fp = foodAt(p, 'fish', now), fb = fp ? Math.ceil((r.coins * fp) / 100) : 0; // 49 🐟·🥫
    p.coins = (p.coins || 0) + r.coins + fb;
    addFishDay(p, r.coins + fb);
    return { status: 'ok', coins: r.coins + fb, bonus: 0, bonus_pct: 0, food: fb > 0 ? p.food : null, food_coins: fb, food_pct: fp, sold: r.sold.map(([id, n, price, q]) => ({ id, q, n, price })), kept: r.kept, bag: bagList(p), day_coins: fishUsed(p), day_cap: null };
  }
  if (fn === 'pingpong_fish_wholesale') { // 153 🎒 가방에서 도매로 팔기 (늘 같은 값 · 🛒 팔린 수·간식 보너스 없음)
    const day = { day_coins: fishUsed(p), day_cap: null };
    if (a.p_n != null && a.p_n < 1) return { status: 'bad' };
    if (!bagList(p).some((b) => a.p_fish == null || b.id === a.p_fish)) return { status: 'empty', bag: bagList(p), ...day };
    const r = MK.wsPlan(bagList(p), { id: a.p_fish, n: a.p_n });
    if (!r.sold.length) return { status: 'capped', kept: r.kept, bag: bagList(p), ...day };
    for (const [id, k, , q] of r.sold) bagTake(p, id, q, k);
    p.coins = (p.coins || 0) + r.coins;
    addFishDay(p, r.coins);
    return { status: 'ok', coins: r.coins, sold: r.sold.map(([id, n, price, q]) => ({ id, q, n, price })), kept: r.kept, bag: bagList(p), day_coins: fishUsed(p), day_cap: null };
  }
  if (fn === 'pingpong_fish_sell_one') { // 138 🍣 한 마리만 골라 팔기 (p_id = 그 물고기 · 없으면 그 칸의 크기 모름 1마리)
    const day = { day_coins: fishUsed(p), day_cap: null };
    let id = a.p_fish, q = a.p_q, o = null;
    if (a.p_id != null) { o = (p.fishOne || []).find((x) => x.i === a.p_id); if (!o) return { status: 'no_fish', bag: bagList(p) }; id = o.id; q = o.q; }
    else if (!id || !Number.isInteger(q) || q < 0 || q > 3) return { status: 'bad' };
    const n = bagHas(p, id, q);
    if (n <= 0 || (!o && n <= oneOf(p, id, q).length)) return { status: 'no_fish', bag: bagList(p) };
    const price = MK.priceOf(id, nowMs(), q), coins = Math.floor(price / 10);
    if (price <= 0) return { status: 'capped', bag: bagList(p), ...day };
    if (o) p.fishOne = p.fishOne.filter((x) => x !== o);
    bagTake(p, id, q, 1); addSold(db, p, id, 1);
    const fp = foodAt(p, 'fish', now), fb = fp ? Math.ceil((coins * fp) / 100) : 0;
    p.coins = (p.coins || 0) + coins + fb;
    addFishDay(p, coins + fb);
    return { status: 'ok', coins: coins + fb, food: fb > 0 ? p.food : null, food_coins: fb, food_pct: fp, sold: [{ id, q, n: 1, price, cm: o?.cm ?? null }], kept: 0, bag: bagList(p), day_coins: fishUsed(p), day_cap: null };
  }
  if (fn === 'pingpong_fish_bag') return { status: 'ok', bag: bagList(p), day_coins: fishUsed(p), day_cap: null };
  if (fn === 'pingpong_fish_dex') {
    const recs = {};
    for (const q of Object.values(db.players)) for (const [id, e] of Object.entries(q.fishDex || {})) {
      if (FR.CATCH[id]?.kind !== 'fish' || !e.best) continue;
      if (!recs[id] || e.best > recs[id].cm || (e.best === recs[id].cm && (e.at || 0) < recs[id].at)) recs[id] = { id, nick: q.nick, cm: e.best, at: e.at || 0 };
    }
    // 110 🐋 대어잡이: 들고 돌아온 막마다 횟수·가장 큰 cm (명예의 전당과 같게)
    const bf = {};
    for (const v of Object.values(db.bfVoy || {})) if (v.crew.length > 1) for (const [act, g] of Object.entries((p && v.got?.[p.id]) || {})) if (g.home) {
      const e = (bf[act] ||= { act: +act, n: 0, best: 0 }); e.n++; e.best = Math.max(e.best, g.cm);
    }
    return { status: 'ok', dex: Object.entries(p?.fishDex || {}).map(([id, e]) => ({ id, n: e.n, best: e.best })), records: Object.values(recs).map(({ at, ...r }) => r), bigfish: Object.values(bf).sort((x, y) => x.act - y.act) };
  }
  if (fn === 'pingpong_fish_rank') {
    if (!['week', 'all'].includes(a.p_kind)) return [];
    const since = a.p_kind === 'week' ? fishWeekStart(now) : -Infinity;
    const sc = (l) => l.s ?? l.cm; // 배율 표시용
    const best = {};
    for (const l of db.fishLog || []) if (l.at >= since && (!best[l.pid] || l.cm > best[l.pid].cm)) best[l.pid] = l; // 39: 길이(cm) 순서
    const byId = Object.fromEntries(Object.values(db.players).map((q) => [q.id, q]));
    const rows = Object.values(best).filter((l) => byId[l.pid]).sort((x, y) => y.cm - x.cm || x.at - y.at).slice(0, 50)
      .map((l) => { const q = byId[l.pid]; return { nick: q.nick, title: q.title || null, title_x: q.achN?.nemesis || null, value: l.cm, x: FR.timesOf(sc(l)), fish: l.id }; });
    rows.forEach((x, i) => { x.rank = i && rows[i - 1].value === x.value ? rows[i - 1].rank : i + 1; });
    return rows;
  }
  if (fn === 'pingpong_fish_rank_all') { // 80: 잡은 물고기 한 마리 = 한 칸, 위 100칸, 내 순위 = 내 칸 중 가장 높은 것
    if (!['week', 'all'].includes(a.p_kind)) return { status: 'bad' };
    const since = a.p_kind === 'week' ? fishWeekStart(now) : -Infinity;
    const byId = Object.fromEntries(Object.values(db.players).map((q) => [q.id, q]));
    const all = (db.fishLog || []).filter((l) => l.at >= since && byId[l.pid]).sort((x, y) => y.cm - x.cm || x.at - y.at);
    const ranked = all.map((l, i) => ({ l, rank: 0, i }));
    ranked.forEach((x, i) => { x.rank = i && ranked[i - 1].l.cm === x.l.cm ? ranked[i - 1].rank : i + 1; });
    const rows = ranked.slice(0, 100).map(({ l, rank }) => { const q = byId[l.pid];
      return { rank, nick: q.nick, title: q.title || null, title_x: q.achN?.nemesis || null, value: l.cm, x: FR.timesOf(l.s ?? l.cm), fish: l.id, at: new Date(l.at).toISOString(), me: !!p && l.pid === p.id }; });
    const mine = p && ranked.find((x) => x.l.pid === p.id);
    return { status: 'ok', rows, me: mine ? { rank: mine.rank, value: mine.l.cm } : null };
  }
  return null;
}

/* ───────── 로컬 테스트용 가짜 서버 (서버 함수와 같은 규칙) ───────── */
// pingpong_ach_people과 같은 규칙 (천적·복수·짝꿍)
function localAchPeople(p, a, now, grant, db) {
  if (!['1v1', '2v2'].includes(a.p_mode)) return { status: 'bad' };
  if (!(p.achAt > now - 30000) || p.achN.peopleAt === p.achAt) return { status: 'too_soon' };
  p.achN.peopleAt = p.achAt;
  const ids = [];
  const h = a.p_mode === '1v1' && a.p_opp && db.h2h[p.id + '>' + a.p_opp];
  if (h) {
    h[2] = a.p_won ? 0 : (h[2] || 0) + 1; // [승, 패, 지금 연패]
    if (!a.p_won && h[2] >= 5) {
      ids.push('nemesis');
      if (!p.achN.nemesis && !p.ach.nemesis) p.achN.nemesis = Object.values(db.players).find((x) => x.id === a.p_opp)?.nick;
    }
    if (a.p_won && h[1] >= 3) ids.push('revenge');
  }
  if (a.p_mode === '2v2' && a.p_won && a.p_mate && a.p_mate !== p.id && Object.values(db.players).some((x) => x.id === a.p_mate)) {
    p.achN.duo ||= {};
    p.achN.duo[a.p_mate] = (p.achN.duo[a.p_mate] || 0) + 1;
  }
  grant(ids);
  return { status: 'ok' };
}
// pingpong_ach_match와 같은 규칙 (한 경기 업적은 grant, 누적 숫자는 p.achN)
function localAchMatch(p, a, now, grant) {
  const s = a.p_s || {};
  const n = (k, hi) => Math.min(Math.max(Number.isFinite(s[k]) ? Math.floor(s[k]) : 0, 0), hi);
  const N = p.achN;
  if (a.p_mode === 'ai') {
    if (n('aizero', 1) && !(p.achAt > now - 1000)) { N.aizero = (N.aizero || 0) + 1; p.achAt = now; }
    return { status: 'ok' };
  }
  if (!['1v1', '2v2'].includes(a.p_mode)) return { status: 'bad' };
  if (p.achAt > now - 10000) return { status: 'too_soon' };
  p.achAt = now;
  const won = !!a.p_won, two = a.p_mode === '2v2';
  const hits = n('hits', 300), perfects = Math.min(n('perfects', 300), hits), me = n('scoreMe', 50), opp = n('scoreOpp', 50);
  const paddle = p.equip?.paddle;
  const ok = {
    perf3: n('perfMax', 300) >= 3, perf10: n('perfMax', 300) >= 10, perf70: hits > 10 && perfects >= hits * 0.7,
    block3: n('blockPts', 50) >= 3, zigzag: n('zig', 1) === 1, oneway: n('dirMax', 300) >= 15,
    noblock: won && hits > 0 && n('blocks', 300) === 0, smash1: n('smashes', 300) >= 1, smashback: n('smashBack', 300) >= 1,
    santa: n('given', 300) >= 5, rally15: n('rallyMax', 1000) >= 15, rally30: n('rallyMax', 1000) >= 30,
    servesafe: won && n('serves', 50) >= 1 && n('serveFaults', 50) === 0, tosser: n('tossMax', 100) >= 3, windserve: n('serveFaults', 50) >= 3,
    comeback: won && n('maxDeficit', 50) >= 3, shutout: won && me >= 5 && opp === 0, blown: !won && n('led40', 1) === 1,
    zero: !won && me === 0 && opp >= 5, whiff3: n('whiffLost', 50) >= 3,
    carry: two && n('teamPts', 50) >= 4 && n('myPts', 50) >= n('teamPts', 50) * 0.8, bus: two && won && n('myPts', 50) === 0,
    early9: won && new Date(now + 9 * 3600e3).getUTCHours() < 9,
  };
  const add = (k, v) => { N[k] = (N[k] || 0) + v; };
  add('perfects', perfects); add('centers', Math.min(n('centers', 300), hits)); add('smash_pts', n('smashPts', 50));
  add('quick', n('quickPts', 50)); add('aces', n('aces', 50)); add('deuce_wins', won && n('deuce', 1) ? 1 : 0);
  add('duck_wins', won && paddle === 'paddle_duck' ? 1 : 0);
  add('bread_perf', ['paddle_toast', 'paddle_baguette', 'paddle_donut', 'paddle_waffle', 'paddle_pizza'].includes(paddle) ? perfects : 0);
  const today = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  N.day_n = (N.day === today ? N.day_n || 0 : 0) + 1; N.day = today;
  let run = N.chance_run || 0;
  for (const c of (Array.isArray(s.chances) ? s.chances : []).slice(0, 50)) {
    if (c === 1) { run++; if (run >= 10) ok.chance10 = true; } else run = 0;
  }
  N.chance_run = run;
  const dn = n('dtN', 300);
  add('dt_n', dn); add('dt_sum', Math.round(Math.max(Math.min(Number(s.dtSum) || 0, dn * 150), -dn * 150)));
  grant(Object.keys(ok).filter((id) => ok[id]));
  return { status: 'ok' };
}

// 59 🤝 다 같이 목표 (supabase/59_team_goal.sql과 같은 규칙): 그 주의 물고기·10초 넘는 09시 판을 세고, 채운 주에 거든 사람에게 무료 뽑기 + 칭호
function goalWeeks(db, now) {
  db.goalStart ||= {};
  return GOAL_WEEKS.map((w) => ({ ...w, start: w.start ?? (db.goalStart[w.id] ||= now), approved: w.approved !== false || !!db.goalOk?.[w.id] })); // 시작 = 가짜 서버가 처음 부른 때
}
function goalCount(db, w) {
  const f = (db.fishLog || []).filter((l) => l.at >= w.start && l.at < w.end);
  const r = Object.values(db.cmRuns || {}).filter((x) => x.fin && x.fin >= w.start && x.fin < w.end && !x.dropped && goalRunOk(x.secs, w.runSecs));
  return { fish: f.length, runs: r.length, ids: new Set([...f, ...r].map((x) => x.pid)) };
}
const goalDone = (c, w) => c.fish >= w.fishGoal && c.runs >= w.runGoal;
const weekJson = (w) => ({ id: w.id, starts_at: new Date(w.start).toISOString(), ends_at: new Date(w.end).toISOString(), fish_goal: w.fishGoal, run_goal: w.runGoal, run_secs: w.runSecs, pulls: w.pulls, title: w.title, approved: w.approved });
function localGoal(fn, a, p, db, now, pj) {
  const weeks = goalWeeks(db, now);
  db.goalGot ||= {};
  const got = (w) => !!(p && db.goalGot[w.id]?.[p.id]);
  if (fn === 'pingpong_goal_status') {
    const w = weeks.filter((x) => x.start <= now && x.end > now).sort((x, y) => y.start - x.start)[0]
      || weeks.filter((x) => x.end <= now).sort((x, y) => y.end - x.end)[0];
    if (!w) return { status: 'ok', week: null, now: new Date(now).toISOString() };
    const c = goalCount(db, w);
    const todo = p ? weeks.filter((x) => x.start <= now && x.approved && !got(x)).filter((x) => { const k = goalCount(db, x); return k.ids.has(p.id) && goalDone(k, x); })
      .map((x) => ({ week: x.id, pulls: x.pulls, title: x.title })) : [];
    return { status: 'ok', now: new Date(now).toISOString(), week: weekJson(w), fish: c.fish, runs: c.runs, people: c.ids.size, done: goalDone(c, w),
      ended: w.end <= now, me: p ? { in: c.ids.has(p.id), got: got(w) } : null, todo };
  }
  // pingpong_goal_claim
  if (!p) return { status: 'no_session' };
  const w = weeks.find((x) => x.id === a.p_week);
  if (!w || w.start > now) return { status: 'bad' };
  const c = goalCount(db, w);
  if (!goalDone(c, w)) return { status: 'not_done' };
  if (!c.ids.has(p.id)) return { status: 'not_in' };
  if (!w.approved) return { status: 'wait' }; // 60
  if (got(w)) return { status: 'already' };
  (db.goalGot[w.id] ||= {})[p.id] = now;
  p.free = (p.free ?? 50) + w.pulls;
  p.ach ||= {};
  const fresh = !p.ach[w.title];
  if (fresh) p.ach[w.title] = new Date(now).toISOString();
  return { status: 'ok', week: w.id, pulls: w.pulls, title: w.title, new_title: fresh, free: p.free, player: pj(p) };
}

const LOCAL_DB = 'smash-local-db';
// 90 🎄 소원 문장 금칙어 (supabase/90 pingpong__bad_text와 같게, 닉네임 목록보다 좁음) · 크리스마스 끝나는 날(db.xmasEnd = 'YYYY-MM-DD', 없으면 안 끝남)
const BAD_TEXT = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새끼', '미친놈', '미친년', '지랄', '섹스', 'fuck', 'shit', 'bitch'];
const isBadText = (t) => { const flat = String(t || '').toLowerCase().replace(/[\s_.,!?~\-0-9]/g, ''); return BAD_TEXT.some((w) => flat.includes(w)); };
const xmasEnded = (db, now) => /^\d{4}-\d{2}-\d{2}$/.test(db.xmasEnd || '') && koreaDay(now) > db.xmasEnd;
// 103 🎄 소원 하루 최대 개수 (supabase/103 wish_daily_max, 로컬은 db.wishDailyMax로 바꿔 시험, 기본 5)
const wishDailyMax = (db) => Math.min(50, Math.max(1, Number(db.wishDailyMax) || 5));

// 89 🔑 복구 코드 (supabase/89_recover_code.sql과 같은 규칙). 틀린 횟수·잠금은 로그인과 같은 칸(fail·lockCount·lockedUntil)
const RECOVER_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const recoverNew = () => Array.from({ length: 8 }, () => RECOVER_ABC[Math.floor(Math.random() * 31)]).join('');
const recoverShow = (c) => c.slice(0, 4) + '-' + c.slice(4);
function recoverFail(p, now, wrong) {
  p.fail = (p.fail || 0) + 1;
  if (p.fail < 5) return { status: wrong, left: 5 - p.fail };
  const lockMin = (p.lockCount || 0) === 0 ? 5 : (p.lockCount || 0) === 1 ? 30 : 60;
  p.fail = 0; p.lockCount = (p.lockCount || 0) + 1; p.lockedUntil = now + lockMin * 60000;
  return { status: 'locked', wait: lockMin * 60 };
}
// 95 ⛔ 정지 (supabase/95와 같은 규칙): p.bannedUntil = 시각(ms) | BAN_FOREVER(무기한, JSON에 남게 큰 숫자). PIN·코드가 맞을 때만 banned를 알려 줌
const BAN_FOREVER = 8.64e15;
const isBanned = (p, now) => (p?.bannedUntil || 0) > now;
const bannedOut = (p) => ({ status: 'banned', forever: p.bannedUntil >= BAN_FOREVER, until: p.bannedUntil >= BAN_FOREVER ? null : new Date(p.bannedUntil).toISOString() });
function localRecover(fn, a, p, now) {
  if (fn === 'pingpong_recover_info') return p ? { status: 'ok', has: !!p.recover, made_at: p.recoverAt || null } : { status: 'no_session' };
  if (!p) return { status: fn === 'pingpong_recover' ? 'no_user' : 'no_session' };
  if (p.lockedUntil > now) return { status: 'locked', wait: Math.ceil((p.lockedUntil - now) / 1000) };
  if (fn === 'pingpong_recover_code') {
    if (a.p_pin !== p.pin) return recoverFail(p, now, 'wrong_pin');
    p.recover = recoverNew(); p.recoverAt = new Date(now).toISOString(); p.fail = 0;
    return { status: 'ok', code: recoverShow(p.recover) };
  }
  if (!p.recover) return { status: 'no_code' };
  if (!validPin(a.p_new_pin || '')) return { status: 'bad_pin' };
  if (String(a.p_code || '').replace(/[\s-]/g, '').toUpperCase() !== p.recover) return recoverFail(p, now, 'wrong_code');
  if (isBanned(p, now)) { p.fail = 0; return bannedOut(p); } // 95: 정지 중엔 아무것도 안 바꿈
  p.pin = a.p_new_pin; p.fail = 0; p.lockCount = 0; p.lockedUntil = 0;
  p.recover = recoverNew(); p.recoverAt = new Date(now).toISOString();
  return { status: 'ok', code: recoverShow(p.recover) };
}

// ── 128 🎂 한 달 기념 도장판 (supabase/128과 같은 규칙) ──
// 로컬은 지난 기록이 다 남지 않아서 Ⓐ 칸은 그 함수가 성공할 때 바로 표시(annivHook), Ⓑ 시작 사진은 기간 안 처음 볼 때 찍음.
// p.anniv = { base: { cats: {id: 점수}, snowDown }, st: { 칸: { n, at, upd } }, got: { 단계: 시각 } }
function annivInit(p) {
  if (!p.anniv) p.anniv = { base: { cats: Object.fromEntries(Object.entries(p.cats || {}).map(([k, c]) => [k, c.pts || 0])), snowDown: p.achN?.snow_down || 0 }, st: {}, got: {} };
  return p.anniv;
}
function annivMark(p, sid, n, max = false) {
  const st = annivInit(p).st, s = (st[sid] ||= { n: 0 });
  if (s.at) return;
  s.n = max ? Math.max(s.n, n) : n;
  if (s.n >= ANNIV_GOAL[sid]) s.at = nowMs();
}
function annivEval(p) { // Ⓑ 칸 (서버 pingpong__anniv_eval)
  if (nowMs() < ANNIV_START) return;
  const an = annivInit(p);
  if (nowMs() < ANNIV_END) {
    annivMark(p, 'snow5', Math.min(5, Math.max(0, (p.achN?.snow_down || 0) - (an.base.snowDown || 0))), true);
    const cats = Object.entries(p.cats || {}), heart = (v) => Math.min(5, Math.floor((v || 0) / 10));
    if (cats.some(([id, c]) => heart(c.pts) > heart(an.base.cats[id])) || cats.filter(([, c]) => (c.pts || 0) >= 50).length >= 6) annivMark(p, 'cat_heart', 1);
  }
}
const annivDone = (p) => Object.entries(p.anniv?.st || {}).filter(([, s]) => s.at).map(([k]) => k);
function annivJson(p, before, pj, extra = {}) {
  const st = p.anniv?.st || {}, done = annivDone(p);
  return {
    status: 'ok', start: new Date(ANNIV_START).toISOString(), end: new Date(ANNIV_END).toISOString(), claim_end: new Date(ANNIV_CLAIM_END).toISOString(), now: new Date(nowMs()).toISOString(),
    stamps: ANNIV_STAMPS.map(({ id, goal }) => ({ id, goal, cur: Math.min(st[id]?.n || 0, goal), done: !!st[id]?.at, at: st[id]?.at ? new Date(st[id].at).toISOString() : null })),
    count: done.length, got: Object.keys(p.anniv?.got || {}).map(Number).sort(), tiers: ANNIV_TIERS,
    new: done.filter((k) => !before.includes(k)), player: pj(p), ...extra,
  };
}
function localAnniv(fn, a, p, db, now, pj) {
  const before = annivDone(p);
  if (fn === 'pingpong_anniv') { annivEval(p); return annivJson(p, before, pj); }
  if (fn === 'pingpong_anniv_event') {
    if (nowMs() < ANNIV_START) return { status: 'not_yet' };
    if (nowMs() >= ANNIV_END) return { status: 'ended' };
    const sid = ANNIV_EVENT_SID[a.p_kind];
    if (!sid) return { status: 'bad_kind' };
    const val = Math.min(Math.max(a.p_val | 0, 0), 9999), s = annivInit(p).st[sid];
    if (!s?.at) {
      if (a.p_kind === 'ai20') {
        if (!p.aiAt || p.aiAt < now - 120e3) return { status: 'stale' }; // 방금(2분 안) 김제빵 랠리를 기록한 사람만
        annivMark(p, sid, val, true);
      } else if (a.p_kind === 'rally30') {
        if (!Object.values(db.matches || {}).some((m) => (m.players?.[p.id]?.claimAt || 0) > now - 300e3)) return { status: 'stale' }; // 방금(5분 안) 결과를 낸 경기
        annivMark(p, sid, Math.min(val, 500), true);
      } else if (a.p_kind === 'cheer') {
        if ((s?.upd || 0) > now - 1500) return { status: 'busy' }; // 1.5초에 한 번만
        annivMark(p, sid, (s?.n || 0) + 1);
      } else annivMark(p, sid, 1);
      p.anniv.st[sid].upd = now;
    }
    annivEval(p);
    return annivJson(p, before, pj);
  }
  if (fn === 'pingpong_anniv_claim') {
    const t = a.p_tier | 0, tier = ANNIV_TIERS[t - 1];
    if (!tier || a.p_tier !== t) return { status: 'bad' };
    if (nowMs() >= ANNIV_CLAIM_END) return { status: 'ended' };
    annivEval(p);
    const have = annivDone(p).length;
    if (have < tier.need) return { status: 'not_enough', have, need: tier.need };
    if (p.anniv.got[t]) return { status: 'already' };
    p.anniv.got[t] = now;
    p.coins = (p.coins || 0) + tier.coins;
    p.free = (p.free ?? 50) + tier.free;
    return annivJson(p, before, pj, { claimed: { tier: t, coins: tier.coins, free: tier.free } });
  }
  return { status: 'error' };
}
// 다른 함수가 성공한 뒤: Ⓐ 칸 표시 (서버는 같은 것을 지난 기록에서 셈)
function annivHook(fn, a, out, db) {
  if (!annivOn(nowMs()) || !out || out.status !== 'ok') return false;
  const p = db.players?.[db.sessions?.[a.p_token]];
  if (!p) return false;
  if (fn === 'pingpong_plaza_buy' && ANNIV_FOODS.includes(a.p_item)) annivMark(p, 'food', 1);
  else if (fn === 'pingpong_fish_sell' || fn === 'pingpong_fish_sell_one' || fn === 'pingpong_fish_wholesale') annivMark(p, 'fish_sell', 1);
  else if (fn === 'pingpong_cat_feed' || fn === 'pingpong_cat_pet') annivMark(p, 'cat_care', 1);
  else if (fn === 'pingpong_xmas_wish_save') annivMark(p, 'wish', 1);
  else if (fn === 'pingpong_xmas_wish_like' && out.liked) annivMark(p, 'like3', (p.anniv?.st?.like3?.n || 0) + 1);
  else if (fn === 'pingpong_bf_home') { annivMark(p, 'bf_home', 1); annivMark(p, 'bf_act3', out.pay?.act || 0, true); }
  else if (fn === 'pingpong_match_result') {
    const m = db.matches?.[a.p_match];
    if (m?.mode === '2v2' && m.players?.[p.id]?.claim != null) annivMark(p, 'duo', 1); else return false;
  } else if (fn === 'pingpong_commute_finish') {
    const r = db.cmRuns?.[a.p_run];
    if (!r) return false;
    if (r.course === 'evening' || r.course === 'night') annivMark(p, 'cm_ride', Math.min(45, Math.floor(r.secs || 0)), true); // 129: 45초 버티기
    if (r.course === 'gaiden') annivMark(p, 'neon60', Math.min(60, Math.floor(r.secs || 0)), true);
  } else return false;
  return true;
}

// 128: 바깥 입구 — 도장판 시작 사진(고양이·눈덩이가 바뀌기 전)과 Ⓐ 칸 표시를 앞뒤로
// 132 🕵️ 라이어 게임 (supabase/132_memo_liar.sql과 같게)
function localLiar(fn, a, p, now, db, byNick, pj) {
  db.liar ||= {};
  const day = koreaDay(now);
  const shuffle = (x) => { x = [...x]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const nickOf = (id) => Object.values(db.players).find((x) => x.id === id)?.nick || null;
  const dayGames = (id) => Object.values(db.liar).reduce((s, g) => s + (g.pl[id]?.day === day ? 1 : 0), 0);
  const dayCoins = (id) => Object.values(db.liar).reduce((s, g) => s + (g.pl[id]?.day === day ? g.pl[id].coins || 0 : 0), 0);
  const view = (g) => {
    const ids = Object.keys(g.pl).sort((x, y) => (g.pl[x].ord ?? 0) - (g.pl[y].ord ?? 0) || (nickOf(x) < nickOf(y) ? -1 : 1));
    const r = { status: 'ok', game: g.id, phase: g.phase, cat: g.cat, n: g.n, mode: g.mode || 'normal', order: ids.map(nickOf), top: g.top ? nickOf(g.top) : null, voted: ids.filter((i) => g.pl[i].vote).length };
    if (g.phase === 'end') {
      const cnt = {};
      for (const i of ids) if (g.pl[i].vote) cnt[g.pl[i].vote] = (cnt[g.pl[i].vote] || 0) + 1;
      Object.assign(r, { win: g.win, why: g.why, word: g.word, guess: g.guess || null, fool: !!g.fool, fake: g.fool ? g.fake : null, liar: g.liar ? nickOf(g.liar) : null,
        votes: Object.entries(cnt).map(([id, n]) => ({ nick: nickOf(id), n })).sort((x, y) => y.n - x.n || (x.nick < y.nick ? -1 : 1)) });
    }
    if (p && g.pl[p.id]) Object.assign(r, { joined: true, me: { coins: g.pl[p.id].coins ?? null, day_games: dayGames(p.id), day_coins: dayCoins(p.id), day_cap: null }, coins: p.coins || 0 });
    return r;
  };
  const end = (g, win, why) => {
    if (g.phase === 'end') return;
    Object.assign(g, { phase: 'end', win, why });
    if (win === 'none') return;
    for (const id of Object.keys(g.pl).sort()) {
      const pay = 30 + 10 * g.n + ((id === g.liar) === (win === 'liar') ? 20 + 5 * g.n : 0);
      Object.assign(g.pl[id], { coins: pay, day });
      const pl = Object.values(db.players).find((x) => x.id === id);
      if (pl && pay) pl.coins = (pl.coins || 0) + pay;
    }
  };
  if (!p) return { status: 'no_session' };
  if (fn === 'pingpong_liar_start') {
    const cat = a.p_cat === 'any' ? LIAR_CATS[Math.floor(Math.random() * LIAR_CATS.length)].id : a.p_cat;
    if (!LIAR_CATS.some((c) => c.id === cat)) return { status: 'bad' };
    const mode = a.p_mode ?? 'normal'; // 133 🤪 바보 라이어
    if (!['normal', 'fool', 'mix'].includes(mode)) return { status: 'bad' };
    const id = 'lg-' + Math.random().toString(36).slice(2, 10);
    db.liar[id] = { id, cat, mode, phase: 'join', n: 0, at: now, pl: { [p.id]: {} } };
    for (const [k, g] of Object.entries(db.liar)) if (now - g.at > 864e5) delete db.liar[k]; // 로컬은 하루 지난 판 정리
    return view(db.liar[id]);
  }
  const g = db.liar[a.p_game];
  if (!g) return { status: 'no_game' };
  const mine = g.pl[p.id];
  if (fn === 'pingpong_liar_join') {
    if (mine) return view(g);
    if (g.phase !== 'join' || now > g.at + 60e3) return { status: 'late' };
    g.pl[p.id] = {};
    return view(g);
  }
  if (fn === 'pingpong_liar_guess') {
    if (g.liar !== p.id) return { status: 'not_liar' };
    if (g.phase !== 'guess' || now > g.guessAt + 50e3) return { status: 'phase' };
    const w = String(a.p_word || '').trim().slice(0, 20), flat = (x) => x.toLowerCase().replace(/[\s_.,!?~\-]/g, ''); // 주관식: 띄어쓰기·대소문자·기호 무시
    if (!w) return { status: 'bad' };
    g.guess = w;
    const ok = flat(w) === flat(g.word);
    end(g, ok ? 'liar' : 'city', ok ? 'guessed' : 'missed');
    return view(g);
  }
  if (!mine) return { status: 'not_player' };
  const ids = Object.keys(g.pl);
  if (fn === 'pingpong_liar_deal') {
    if (g.phase === 'join') {
      if (now < g.at + 2000) return { status: 'wait' };
      if (ids.length < 3) end(g, 'none', 'few');
      else {
        shuffle(ids).forEach((id, i) => { g.pl[id].ord = i + 1; });
        const words = LIAR_CATS.find((c) => c.id === g.cat).words;
        const word = words[Math.floor(Math.random() * words.length)];
        const fool = g.mode === 'fool' || (g.mode === 'mix' && Math.random() < 0.5); // 133: 바보 판 = 라이어도 같은 분류의 다른 낱말
        const others = words.filter((w) => w !== word);
        Object.assign(g, { phase: 'talk', n: ids.length, dealt: now, liar: ids[Math.floor(Math.random() * ids.length)], word, fool, fake: fool ? others[Math.floor(Math.random() * others.length)] : null });
      }
    }
    return view(g);
  }
  if (fn === 'pingpong_liar_role') {
    if (g.phase === 'join' || !g.liar) return { status: 'wait' };
    if (g.liar === p.id && g.fool) return { status: 'ok', liar: false, word: g.fake }; // 바보 라이어 = 시민과 같은 모양
    return { status: 'ok', liar: g.liar === p.id, word: g.liar === p.id ? null : g.word };
  }
  if (fn === 'pingpong_liar_vote_open') {
    if (g.phase === 'talk') { if (now < g.dealt + 4000 * g.n) return { status: 'too_fast' }; Object.assign(g, { phase: 'vote', voteAt: now }); }
    return view(g);
  }
  if (fn === 'pingpong_liar_vote') {
    if (g.phase !== 'vote') return { status: 'phase' };
    const t = byNick(a.p_nick);
    if (!t || !g.pl[t.id] || t.id === p.id) return { status: 'bad' };
    mine.vote = t.id;
    return view(g);
  }
  if (fn === 'pingpong_liar_tally') {
    if (g.phase === 'vote') {
      if (now < g.voteAt + 8e3 && ids.some((i) => !g.pl[i].vote)) return { status: 'wait' };
      const cnt = {};
      for (const i of ids) if (g.pl[i].vote) cnt[g.pl[i].vote] = (cnt[g.pl[i].vote] || 0) + 1;
      const mx = Math.max(0, ...Object.values(cnt)), tops = Object.keys(cnt).filter((k) => cnt[k] === mx);
      if (!mx || tops.length > 1) end(g, 'liar', 'tie');
      else if (tops[0] !== g.liar) { g.top = tops[0]; end(g, 'liar', 'wrong'); }
      else Object.assign(g, { phase: 'guess', top: tops[0], guessAt: now });
    } else if (g.phase === 'guess') {
      if (now < g.guessAt + 38e3) return { status: 'wait' };
      end(g, 'city', 'timeout');
    } else if (g.phase !== 'end') return { status: 'wait' };
    return view(g);
  }
  if (fn === 'pingpong_liar_abort') {
    if (g.phase === 'join' || g.phase === 'talk') end(g, 'none', 'left');
    return view(g);
  }
  return { status: 'error' };
}

function localTele(fn, a, p, now, db, byNick, pj) { // 145 🎨 텔레스트레이션 (30+5n · 투표 보너스 최고의 그림/오답 각 +15)
  db.tele ||= {};
  const day = new Date(now + 9 * 36e5).toISOString().slice(0, 10);
  const nickOf = (id) => Object.values(db.players).find((x) => x.id === id)?.nick || '?';
  const dayGames = (id) => Object.values(db.tele).reduce((s, g) => s + (g.pl[id]?.day === day ? 1 : 0), 0);
  const dayCoins = (id) => Object.values(db.tele).reduce((s, g) => s + (g.pl[id]?.day === day ? g.pl[id].coins || 0 : 0), 0);
  const tallyMap = (g, field) => {
    const cnt = {};
    for (const id of Object.keys(g.pl)) if (g.pl[id][field]) cnt[g.pl[id][field]] = (cnt[g.pl[id][field]] || 0) + 1;
    const mx = Math.max(0, ...Object.values(cnt));
    const wins = mx > 0 ? Object.keys(cnt).filter((k) => cnt[k] === mx) : [];
    const votes = Object.entries(cnt).map(([id, n]) => ({ nick: nickOf(id), n })).sort((x, y) => y.n - x.n || (x.nick < y.nick ? -1 : 1));
    return { wins, nicks: wins.map(nickOf).sort(), votes };
  };
  const view = (g) => {
    const ids = Object.keys(g.pl);
    const r = {
      status: 'ok', game: g.id, phase: g.phase, n: g.n,
      players: ids.map(nickOf).sort(),
      voted_draw: ids.filter((id) => g.pl[id].vd).length,
      voted_guess: ids.filter((id) => g.pl[id].vg).length,
    };
    if (g.phase === 'end') {
      const dm = tallyMap(g, 'vd'), gm = tallyMap(g, 'vg');
      Object.assign(r, { why: g.why, best_draw: g.bestDraw || dm.nicks, best_guess: g.bestGuess || gm.nicks, draw_votes: dm.votes, guess_votes: gm.votes });
    }
    if (p && g.pl[p.id]) Object.assign(r, { joined: true, me: { coins: g.pl[p.id].coins ?? null, bonus: g.pl[p.id].bonus ?? null, day_games: dayGames(p.id), day_coins: dayCoins(p.id), day_cap: null }, coins: p.coins || 0 });
    return r;
  };
  const end = (g, why) => {
    if (g.phase === 'end') return;
    Object.assign(g, { phase: 'end', why });
    if (why === 'few' || why === 'left') return;
    const dm = tallyMap(g, 'vd'), gm = tallyMap(g, 'vg');
    g.bestDraw = dm.nicks; g.bestGuess = gm.nicks;
    for (const id of Object.keys(g.pl).sort()) {
      const pay = 30 + 5 * g.n + (dm.wins.includes(id) ? 15 : 0) + (gm.wins.includes(id) ? 15 : 0);
      const b = pay > 0 ? (dm.wins.includes(id) ? 15 : 0) + (gm.wins.includes(id) ? 15 : 0) : 0;
      Object.assign(g.pl[id], { coins: pay, bonus: b, day });
      const pl = Object.values(db.players).find((x) => x.id === id);
      if (pl && pay) pl.coins = (pl.coins || 0) + pay;
    }
  };
  if (!p) return { status: 'no_session' };
  if (fn === 'pingpong_tele_start') {
    const id = 'tg-' + Math.random().toString(36).slice(2, 10);
    db.tele[id] = { id, phase: 'join', n: 0, at: now, pl: { [p.id]: {} } };
    for (const [k, g] of Object.entries(db.tele)) if (now - g.at > 864e5) delete db.tele[k];
    return view(db.tele[id]);
  }
  const g = db.tele[a.p_game];
  if (!g) return { status: 'no_game' };
  const mine = g.pl[p.id];
  if (fn === 'pingpong_tele_join') {
    if (mine) return view(g);
    if (g.phase !== 'join' || now > g.at + 60e3) return { status: 'late' };
    g.pl[p.id] = {};
    return view(g);
  }
  if (!mine) return { status: 'not_player' };
  const ids = Object.keys(g.pl);
  if (fn === 'pingpong_tele_deal') {
    if (g.phase === 'join') {
      if (now < g.at + 2000) return { status: 'wait' };
      if (ids.length < 3) end(g, 'few');
      else Object.assign(g, { phase: 'play', n: ids.length, dealt: now });
    }
    return view(g);
  }
  if (fn === 'pingpong_tele_vote_open') {
    if (g.phase === 'play') {
      if (now < g.dealt + 4000 * g.n) return { status: 'too_fast' };
      Object.assign(g, { phase: 'vote', voteAt: now });
    }
    return view(g);
  }
  if (fn === 'pingpong_tele_vote') {
    if (g.phase !== 'vote') return { status: 'phase' };
    const dn = String(a.p_best_draw || '').trim(), gn = String(a.p_best_guess || '').trim();
    if (dn) {
      const td = byNick(dn);
      if (!td || td.id === p.id || !g.pl[td.id]) return { status: 'bad' };
      mine.vd = td.id;
    }
    if (gn) {
      const tg = byNick(gn);
      if (!tg || tg.id === p.id || !g.pl[tg.id]) return { status: 'bad' };
      mine.vg = tg.id;
    }
    return view(g);
  }
  if (fn === 'pingpong_tele_tally') {
    if (g.phase === 'vote') {
      if (now < g.voteAt + 2e3 && ids.some((i) => !g.pl[i].vd || !g.pl[i].vg)) return { status: 'wait' };
      end(g, 'ok');
    } else if (g.phase !== 'end') return { status: 'wait' };
    return view(g);
  }
  if (fn === 'pingpong_tele_abort') {
    if (g.phase === 'join' || g.phase === 'play') end(g, 'left');
    return view(g);
  }
  return { status: 'error' };
}

export function localServer(fn, a) {
  if (annivOn(nowMs()) && (fn === 'pingpong_cat_feed' || fn === 'pingpong_cat_pet' || fn === 'pingpong_xmas_snow')) annivTouch(a, (p) => { annivInit(p); return true; });
  const out = localServerCore(fn, a);
  if (out && typeof out.then !== 'function') annivTouch(a, null, fn, out);
  return out;
}
function annivTouch(a, f, fn, out) {
  try {
    const db = JSON.parse(store.get(LOCAL_DB)) || {};
    const ok = f ? (() => { const p = db.players?.[db.sessions?.[a.p_token]]; return p ? f(p) : false; })() : annivHook(fn, a, out, db);
    if (ok) store.set(LOCAL_DB, JSON.stringify(db));
  } catch { /* 도장판 기록이 안 돼도 게임은 그대로 */ }
}
function localServerCore(fn, a) {
  let db;
  try { db = JSON.parse(store.get(LOCAL_DB)) || {}; } catch { db = {}; }
  db.players ||= {};
  // 102: 🦸 영웅 가면 머리 칸 → 악세사리 칸 (supabase/102와 같게)
  for (const p of Object.values(db.players)) if (p.equip?.head === 'head_mask') { p.equip = { ...p.equip, acc: 'head_mask' }; delete p.equip.head; }
  db.sessions ||= {};
  const save = () => store.set(LOCAL_DB, JSON.stringify(db));
  const key = (n) => String(n || '').trim().toLowerCase();
  const newToken = (k) => { const t = Math.random().toString(36).slice(2) + Date.now().toString(36); db.sessions[t] = k; return t; };
  const now = Date.now();
  db.h2h ||= {};
  const me = () => { const p = db.players[db.sessions[a.p_token]]; return isBanned(p, now) ? undefined : p; }; // 95: 정지된 사람 토큰 = no_session
  const pj = (p) => ({ id: p.id, nick: p.nick, wins_1v1: p.w1 || 0, losses_1v1: p.l1 || 0, wins_2v2: p.w2 || 0, losses_2v2: p.l2 || 0, best_rally: p.best || 0, coins: p.coins || 0, win_streak: p.streak || 0, pieces: p.pieces || 0, equip: p.equip || {}, title: p.title || null, nemesis: p.achN?.nemesis || null,
    food: (p.foodUntil || 0) > now ? p.food : null, food_left: (p.foodUntil || 0) > now ? Math.ceil((p.foodUntil - now) / 1000) : 0 }); // 49
  const shopOut = (p, extra = {}) => ({ status: 'ok', player: pj(p), owned: p.owned || [], pity: { char: p.pityChar || 0, arena: p.pityArena || 0, xmas: p.pityXmas || 0 }, free: p.free ?? 50, gear: gearProg(p, db), kim: p.kimch?.stage || 0, off: db.saleOff.filter((id) => ITEM[id]?.pool !== 'xmas'), ...extra }); // free: 무료 뽑기 50회(25) · off: 판매 중지(98)
  // 98 🏷️ 관리자 하나씩 판매 중지: db.saleOff = 꺼 둔 아이템 id (로컬엔 관리자 화면이 없어 시험용 local_test_sale로만 바꿈)
  db.saleOff ||= [];
  const localSale = (i) => i.grade !== 'default' && i.sale !== false && !db.saleOff.includes(i.id);
  const onSale = (pool, grade) => ITEMS.filter((i) => inPool(i, pool) && localSale(i) && (!grade || i.grade === grade)); // 🔴 신화도 자기 통에서만 (SQL 204)
  const localPoolOpen = (pool) => ITEMS.some((i) => i.pool === pool && i.grade === 'common' && localSale(i));
  // 105·106 🐋 대어잡이 판마다 코인 + 업적: 한 배에 한 번 · 하루(한국 날짜) 합 4000까지 (supabase/147 pingpong__bf_pay와 같게)
  // 140 📸 그 배에 탄 사람 모두의 지금 모습을 (아직 없으면) 적어 둠 — 손님은 '손님'
  const bfPlayer = (id) => Object.values(db.players).find((x) => x.id === id);
  function bfLookSnap(v) {
    v.look ||= {};
    for (const k of v.crew) { const pl = bfPlayer(k); v.look[k] ||= { nick: pl?.nick ?? '손님', equip: { ...(pl?.equip || {}) }, pose: null }; }
  }
  function bfPay(p, v, kind, act, base, bonus) {
    const day = koreaDay(nowMs()), used = () => (p.bfDay === day ? p.bfDayCoins || 0 : 0);
    v.pay ||= {};
    let pay = v.pay[p.id];
    const fresh = [];
    let carParts = 0; // 155
    if (!pay) {
      const coins = base + bonus;
      pay = v.pay[p.id] = { kind, act, base, bonus, coins };
      p.bfDayCoins = used() + coins; p.bfDay = day; p.coins = (p.coins || 0) + coins;
      carParts = carupGrantParts(p, kind === 'home' ? (CARUP_BF_HOME_PARTS[act - 1] || 30) : carupLostParts((now - v.at) / 1000), 'bigfish', now); // 155·158
      // 106 🏅 업적 8개: 출항 수 · 1막 귀항 수 · 같이 탄 사람(로그인, 10명까지)은 achN에
      const n = (p.achN ||= {}), ok = [];
      n.bf_voy = (n.bf_voy || 0) + 1;
      if (kind === 'home' && act === 1) n.bf_safe = (n.bf_safe || 0) + 1;
      n.bf_mates ||= [];
      for (const k of v.crew) if (!k.startsWith('g:') && k !== p.id && n.bf_mates.length < 10 && !n.bf_mates.includes(k)) n.bf_mates.push(k);
      if (kind === 'home' && act === 3) ok.push('bf_home3');
      if (kind === 'home' && bonus >= 100) ok.push('bf_monster');
      if (kind === 'lost' && act >= 2) ok.push('bf_bust');
      if ((n.bf_safe || 0) >= 5) ok.push('bf_safe5');
      if (n.bf_voy >= 10) ok.push('bf_voy10');
      if (n.bf_voy >= 30) ok.push('bf_voy30');
      if (n.bf_mates.length >= 10) ok.push('bf_mates10');
      if (kind === 'home' && act === 3 && v.crew.length >= 3) ok.push('bf_full3');
      p.ach ||= {};
      for (const id of ok) if (!p.ach[id] && ACH[id]) { p.ach[id] = new Date(now).toISOString(); p.coins += REWARD[ACH[id].grade]; fresh.push({ id, coins: REWARD[ACH[id].grade] }); }
    }
    return { status: 'ok', player: pj(p), got: Object.entries(p.ach || {}).map(([x, at]) => ({ id: x, at })), new: fresh, car_parts: carParts,
      pay: { ...pay, cut: false, day_coins: used(), day_cap: null } };
  }
  const h2h = (p, opp) => { const h = db.h2h[p.id + '>' + opp] || [0, 0]; return { wins: h[0], losses: h[1] }; };
  if (fn === 'pingpong_goal_status' || fn === 'pingpong_goal_claim') { // 59 🤝 다 같이 목표
    const out = localGoal(fn, a, a.p_token ? me() : null, db, now, pj);
    save();
    return out;
  }
  // 104 ❄️ 눈싸움 업적: 지난번 부른 뒤 1.5초마다 1번(+1, 최대 40) · 하루(한국 날짜) 맞힘·맞음 각 100번 · 쓰러뜨림 ≤ 맞힘 · 3연속은 누적 3번 넘어야
  if (fn === 'pingpong_xmas_snow') {
    const p = me();
    if (!p) return { status: 'no_session' };
    if (xmasEnded(db, now)) return { status: 'ended' };
    const n = (p.achN ||= {}), day = koreaDay(now), t = now / 1000;
    if (n.snow_day !== day) { n.snow_day = day; n.snow_dh = 0; n.snow_dg = 0; }
    const cap = Math.min(40, Math.max(0, Math.floor((t - (n.snow_t || 0)) / 1.5) + 1));
    const cl = (v) => Math.max(0, Math.floor(+v || 0));
    const h = Math.min(cl(a.p_hit), cap, 100 - n.snow_dh), g = Math.min(cl(a.p_got), cap * 2, 100 - n.snow_dg), d = Math.min(cl(a.p_down), h);
    if (h || g) {
      n.snow_t = t; n.snow_dh += h; n.snow_dg += g;
      n.snow_hit = (n.snow_hit || 0) + h; n.snow_got = (n.snow_got || 0) + g; n.snow_down = (n.snow_down || 0) + d;
      if (a.p_combo3 === true && h >= 1 && n.snow_hit >= 3) n.snow_c3 = 1;
    }
    fn = 'pingpong_achievements'; a = { p_token: a.p_token }; // 아래 업적 확인 표(xm_)에서 지급
  }
  // 13의 경기 업적 함수 → 11·12의 규칙 (입장해서 결과를 낸 경기에 한 번씩만)
  if (fn === 'pingpong_ai_ach') { fn = 'pingpong_ach_match'; a = { p_token: a.p_token, p_mode: 'ai', p_won: false, p_s: a.p_s }; }
  if (fn === 'pingpong_match_ach' || fn === 'pingpong_match_people') {
    const p = me();
    const m = db.matches?.[a.p_match];
    const mp = m && p && m.players[p.id];
    if (!p) return { status: 'no_session' };
    if (!mp || !mp.at || (fn === 'pingpong_match_people' && !mp.ach)) return { status: 'no_match' };
    const flag = fn === 'pingpong_match_ach' ? 'ach' : 'people';
    if (mp[flag]) return { status: 'too_soon' };
    mp[flag] = true;
    save();
    // 18: 상대 쪽에 로그인한 사람이 없으면(손님) 이긴 경기도 승리 업적에 안 넣는다
    const hasOpp = Object.entries(m.players).some(([id, x]) => id !== p.id && x.side !== mp.side);
    const won = mp.won && hasOpp;
    if (fn === 'pingpong_match_ach') {
      const s = { ...(a.p_s || {}) };
      if (mp.won && !hasOpp) delete s.led40;
      fn = 'pingpong_ach_match'; a = { p_token: a.p_token, p_mode: m.mode, p_won: won, p_s: s };
    }
    else {
      const other = (same) => Object.entries(m.players).find(([id, x]) => id !== p.id && (x.side === mp.side) === same)?.[0] || null;
      fn = 'pingpong_ach_people';
      a = { p_token: a.p_token, p_mode: m.mode, p_won: won, p_opp: m.mode === '1v1' ? other(false) : null, p_mate: m.mode === '2v2' ? other(true) : null };
    }
  }
  if (fn === 'pingpong_cat_list' || fn === 'pingpong_cat_feed' || fn === 'pingpong_cat_wear' || fn === 'pingpong_cat_pet') { // 37·38·58 🐱 고양이 (서버와 같은 규칙)
    const p = me();
    if (!p) return { status: 'no_session' };
    p.cats ||= {};
    const ms = nowMs(), list = () => Object.entries(p.cats).sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, c]) => ({ id, pts: c.pts, outfit: c.outfit || {}, wait: Math.max(0, Math.ceil(((c.fedAt || 0) + CR.FEED_GAP_MS - ms) / 1000)), pw: Math.max(0, Math.ceil(((c.petAt || 0) + CR.FEED_GAP_MS - ms) / 1000)), half: !!c.half }));
    if (fn === 'pingpong_cat_list') return { status: 'ok', cats: list() };
    if (fn === 'pingpong_cat_wear') {
      const o = CR.OUTFITS.find((x) => x.slot === a.p_slot);
      if (!o) return { status: 'bad_slot' };
      if (!CR.CAT_IDS.includes(a.p_cat)) return { status: 'bad_cat' };
      const c = p.cats[a.p_cat];
      if (a.p_on) {
        if (!CR.canWear(c?.pts, a.p_slot)) return { status: 'locked', need: o.heart };
        c.outfit = { ...(c.outfit || {}), [a.p_slot]: true };
      } else if (c?.outfit) delete c.outfit[a.p_slot];
      save();
      return { status: 'ok', cats: list() };
    }
    if (!CR.CAT_IDS.includes(a.p_cat)) return { status: 'bad_cat' };
    const c = p.cats[a.p_cat];
    if (fn === 'pingpong_cat_pet') { // 58 ✋ 쓰다듬기: ½점(두 번 = 1점), 고양이마다 1시간에 한 번
      if (c?.petAt && ms - c.petAt < CR.FEED_GAP_MS) { c.touchAt = now; save(); return { status: 'wait', wait: Math.ceil((c.petAt + CR.FEED_GAP_MS - ms) / 1000), cats: list() }; } // 161 🧭 고양이 집사: 1시간이 안 지나도 인사는 셈
      const before = c?.pts || 0, pts = before + (c?.half ? 1 : 0);
      p.cats[a.p_cat] = { ...(c || {}), pts, half: !c?.half, petAt: ms, touchAt: now };
      save();
      return { status: 'ok', pts, half: !c?.half, up: CR.heartOf(pts) > CR.heartOf(before), cats: list() };
    }
    if (c?.fedAt && ms - c.fedAt < CR.FEED_GAP_MS) return { status: 'wait', wait: Math.ceil((c.fedAt + CR.FEED_GAP_MS - ms) / 1000), cats: list() };
    const cheap = MK.cheapestIn(bagList(p), ms), fish = cheap?.id; // 41: 가장 싼 칸(별 값으로)
    if (!fish) return { status: 'no_fish', bag: bagList(p) };
    bagTake(p, fish, cheap.q, 1);
    const before = c?.pts || 0;
    p.cats[a.p_cat] = { ...(c || {}), pts: before + 1, fedAt: ms };
    { const r = p.npc?.butler; if (r?.at && r.step >= 1 && r.step <= 3) r.n = Math.min(npcGoal('butler', r.step), r.n + 1); } // 161 🧭 밥 부탁
    save();
    return { status: 'ok', fish, pts: before + 1, up: CR.heartOf(before + 1) > CR.heartOf(before), cats: list(), bag: bagList(p) };
  }
  if (fn === 'pingpong_fish_news') { // 43 📰: 회차마다 처음 알린 날씨 하나
    const per = MK.periodKey(MK.period(nowMs()));
    db.fishNews ||= {};
    if (MK.WXS.includes(a.p_wx) && !db.fishNews[per]) db.fishNews[per] = a.p_wx;
    const keys = Object.keys(db.fishNews).map(Number).sort((x, y) => y - x);
    for (const k of keys.slice(12)) delete db.fishNews[k];
    save();
    return { status: 'ok', period: per, news: keys.slice(0, 12).map((k) => ({ p: k, wx: db.fishNews[k] })), sold: soldRows(db) };
  }
  if (fn.startsWith('pingpong_fish_')) {
    MK.setNewsWx(Object.entries(db.fishNews || {}).map(([p, wx]) => ({ p, wx }))); // 팔 때 값 = 저장된 회차 날씨로
    MK.setSold(soldRows(db)); // 44: 지난 회차 팔린 수로
    const p = me();
    if (!p && !fn.startsWith('pingpong_fish_rank') && fn !== 'pingpong_fish_dex') return { status: 'no_session' };
    const r = localFish(fn, a, p, db, now);
    if (r && !Array.isArray(r) && p && (fn === 'pingpong_fish_finish' || fn === 'pingpong_fish_finish_ws' || fn === 'pingpong_fish_finish_c' || fn === 'pingpong_fish_sell' || fn === 'pingpong_fish_sell_one' || fn === 'pingpong_fish_wholesale') && r.status === 'ok') r.player = pj(p);
    save();
    return r;
  }
  if (fn.startsWith('pingpong_anniv')) { // 128 🎂 한 달 도장판
    const p = me(), r = p ? localAnniv(fn, a, p, db, now, pj) : { status: 'no_session' };
    save();
    return r;
  }
  let out;
  if (fn === 'pingpong_login') {
    const p = db.players[key(a.p_nick)];
    if (!p) out = { status: 'no_user' };
    else if (p.lockedUntil > now) out = { status: 'locked', wait: Math.ceil((p.lockedUntil - now) / 1000) };
    else if (p.pin !== a.p_pin) {
      p.fail = (p.fail || 0) + 1;
      if (p.fail >= 5) {
        // 86: 잠금 누진제 (1번째 5분 · 2번째 30분 · 3번째 이상 60분, 서버와 같게)
        const lockMin = (p.lockCount || 0) === 0 ? 5 : (p.lockCount || 0) === 1 ? 30 : 60;
        p.fail = 0; p.lockCount = (p.lockCount || 0) + 1; p.lockedUntil = now + lockMin * 60000;
        out = { status: 'locked', wait: lockMin * 60 };
      } else out = { status: 'wrong_pin', left: 5 - p.fail };
    } else if (isBanned(p, now)) { p.fail = 0; p.lockCount = 0; p.lockedUntil = 0; out = bannedOut(p); } // 95
    else { p.fail = 0; p.lockCount = 0; p.lockedUntil = 0; out = { status: 'ok', token: newToken(key(a.p_nick)), player: pj(p) }; }
  } else if (fn === 'local_test_ban') { // 시험용 ⛔ 정지 (진짜 서버는 관리자 pingpong_admin_ban). p_days 1·7·0(무기한)·-1(풀기)
    const p = db.players[key(a.p_nick)], d = a.p_days | 0;
    if (!p) out = { status: 'not_found' };
    else {
      p.bannedUntil = d < 0 ? 0 : d === 0 ? BAN_FOREVER : now + d * 86400e3;
      if (d >= 0) for (const t of Object.keys(db.sessions)) if (db.sessions[t] === key(a.p_nick)) delete db.sessions[t]; // 들어와 있던 기기 로그아웃
      out = d < 0 ? { status: 'ok' } : { ...bannedOut(p), status: 'ok' };
    }
  } else if (fn === 'pingpong_signup') {
    const n = String(a.p_nick || '').trim();
    if (n.length < 1 || n.length > 10) out = { status: 'bad_nick' };
    else if (isBadNick(n)) out = { status: 'bad_nick' }; // 86: 금칙어 닉네임 (서버와 같게)
    else if (!validPin(a.p_pin || '')) out = { status: 'bad_pin' };
    else if (db.players[key(n)]) out = { status: 'taken' };
    else { const p = db.players[key(n)] = { id: 'local-' + key(n), nick: n, pin: a.p_pin }; out = { status: 'ok', token: newToken(key(n)), player: pj(p) }; }
  } else if (fn === 'pingpong_recover_code' || fn === 'pingpong_recover_info' || fn === 'pingpong_recover') { // 89 🔑 복구 코드 (N-04, 서버와 같은 규칙 · 로컬은 평문 저장)
    out = localRecover(fn, a, fn === 'pingpong_recover' ? db.players[key(a.p_nick)] : me(), now);
    if (out.status === 'ok' && fn === 'pingpong_recover') {
      const p = db.players[key(a.p_nick)];
      for (const t of Object.keys(db.sessions)) if (db.sessions[t] === key(a.p_nick)) delete db.sessions[t];
      out = { ...out, token: newToken(key(a.p_nick)), player: pj(p) };
    }
  } else if (fn === 'pingpong_guest_nick') { // 87 👤 손님 닉네임 검사 (N-01)
    const n = String(a.p_nick || '').trim();
    out = { status: n.length < 1 || n.length > 10 || isBadNick(n) ? 'bad_nick' : db.players[key(n)] ? 'taken' : 'ok' };
  } else if (fn === 'pingpong_me') {
    out = me() ? { status: 'ok', player: pj(me()) } : { status: 'no_session' };
  } else if (fn === 'pingpong_chat_me') { // 69 💬 채팅 숫자 문구: 오늘 승패·오늘 잡은 수·가장 긴 물고기·09시 무한 최고
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const dayStart = Date.parse(koreaDay(now) + 'T00:00:00+09:00');
      let w = 0, l = 0, fish = null;
      for (const m of Object.values(db.matches || {})) { const y = m.players?.[p.id]; if (y && y.at >= dayStart && typeof y.won === 'boolean') { if (y.won) w++; else l++; } }
      for (const [id, e] of Object.entries(p.fishDex || {})) if (FR.CATCH[id]?.kind === 'fish' && e.best > 0 && (!fish || e.best > fish.cm)) fish = { id, cm: e.best };
      out = { status: 'ok', w, l, fish_n: p.fishDay === koreaDay(now) ? p.fishDayN || 0 : 0, fish, eb: p.cm?.eb || {} };
    }
  } else if (fn === 'pingpong_change_pin') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else if (a.p_old_pin == null) out = { status: 'need_old_pin' }; // 86: 구 클라이언트는 현재 PIN을 안 보냄
    else if (a.p_old_pin !== p.pin) out = { status: 'wrong_pin' }; // 86: 기존 PIN 검증 (서버와 같게, 로컬은 평문 비교)
    else if (!validPin(a.p_new_pin || '')) out = { status: 'bad_pin' };
    else {
      p.pin = a.p_new_pin;
      const mine = db.sessions[a.p_token];
      for (const t of Object.keys(db.sessions)) if (db.sessions[t] === mine && t !== a.p_token) delete db.sessions[t];
      out = { status: 'ok' };
    }
  } else if (fn === 'pingpong_bf_join') { // 73 🐋 대어잡이 배 타기 (supabase/73과 같은 규칙)
    const p = me(), k = p ? p.id : /^[a-z0-9]{6,16}$/.test(a.p_guest || '') ? 'g:' + a.p_guest : null;
    db.bfVoy ||= {};
    if (!a.p_voyage || !k) out = { status: 'bad' };
    else {
      const v = db.bfVoy[a.p_voyage] ||= { at: now, crew: [], got: {} };
      if (v.crew.includes(k)) out = { status: 'ok' };
      else if (v.at < now - 30000) out = { status: 'late' };
      else if (v.crew.length >= 3) out = { status: 'full' };
      else { v.crew.push(k); out = { status: 'ok' }; }
    }
  } else if (fn === 'pingpong_bf_clear') { // 73·74·78 막 클리어 → 업적 + 사장님 옷 (업적은 사람 2명 이상만, 190 · 막 순서 · 시간 · 크기 자르기 · 돌아온 배는 끝)
    const p = me(), v = db.bfVoy?.[a.p_voyage], act = a.p_act, got = v && p && (v.got[p.id] ||= {});
    const LO = [140, 168, 208], HI = [7000, 8400, 10400], SINCE = [25, 55, 95], GAP = [0, 20, 35]; // 78: 혼자 낚시 파레토 크기 범위 (사용자 12/7)
    if (!p) out = { status: 'no_session' };
    else if (![1, 2, 3].includes(act)) out = { status: 'bad' };
    else if (!v || !v.crew.includes(p.id)) out = { status: 'no_voyage' };
    else if (now > v.at + 40 * 60e3) out = { status: 'too_old' };
    else if (got[act]) out = { status: 'done' };
    else if (Object.values(got).some((g) => g.home)) out = { status: 'home' };
    else if (act > 1 && !got[act - 1]) out = { status: 'order' };
    else if ((act > 1 && now < got[act - 1].at + GAP[act - 1] * 1000) || now < v.at + SINCE[act - 1] * 1000) out = { status: 'too_fast' };
    else {
      const cm = Math.min(HI[act - 1], Math.max(LO[act - 1], Math.round(+a.p_cm || LO[act - 1])));
      got[act] = { at: now, cm };
      p.ach ||= {};
      const id = 'bf_act' + act, fresh = [];
      if (v.crew.length > 1 && !p.ach[id] && ACH[id]) { p.ach[id] = new Date(now).toISOString(); p.coins = (p.coins || 0) + REWARD[ACH[id].grade]; achItems(p, id); fresh.push({ id, coins: REWARD[ACH[id].grade] }); }
      out = { status: 'ok', player: pj(p), got: Object.entries(p.ach).map(([x, at]) => ({ id: x, at })), new: fresh, cm };
    }
  } else if (fn === 'pingpong_bf_fame' || fn === 'pingpong_bf_fame_all') { // _all(80) = 위 100칸 // 74 📏 크기 명예의 전당: 들고 돌아온 물고기만, 배 하나 = 한 칸, 크기 순 위 10칸 (손님도 봄)
    const p = me(), byId = Object.fromEntries(Object.values(db.players).map((q) => [q.id, q]));
    const all = [];
    for (const v of Object.values(db.bfVoy || {})) {
      if (v.crew.length < 2) continue; // 190: 🎣 혼자 출항은 연습
      const home = v.crew.filter((k) => byId[k]).map((k) => ({ k, g: Object.values(v.got[k] || {}).find((g) => g.home) })).filter((x) => x.g);
      if (!home.length) continue;
      const act = Math.max(...home.map((x) => +Object.keys(v.got[x.k]).find((n) => v.got[x.k][n] === x.g)));
      all.push({ cm: Math.max(...home.map((x) => x.g.cm)), act, at: Math.min(...home.map((x) => x.g.home)), names: home.map((x) => byId[x.k].nick),
        guests: v.crew.filter((k) => k.startsWith('g:')).length, me: !!p && home.some((x) => x.k === p.id) });
    }
    all.sort((x, y) => y.cm - x.cm || x.at - y.at);
    all.forEach((x, i) => { x.rank = i + 1; x.at = new Date(x.at).toISOString(); });
    const mine = all.find((x) => x.me);
    out = { status: 'ok', rows: all.slice(0, fn === 'pingpong_bf_fame_all' ? 100 : 10), me: mine ? { rank: mine.rank, cm: mine.cm, act: mine.act } : null };
  } else if (fn.startsWith('pingpong_liar_')) { // 132 🕵️ 라이어 게임 (supabase/132와 같은 규칙: 서버가 라이어·제시어, 30+10n · 이긴 쪽 +20+5n)
    out = localLiar(fn, a, me(), now, db, (n) => Object.values(db.players).find((x) => key(x.nick) === key(n)), pj);
  } else if (fn.startsWith('pingpong_tele_')) { // 145 🎨 텔레스트레이션 (30+5n · 투표 보너스 각 +15)
    out = localTele(fn, a, me(), now, db, (n) => Object.values(db.players).find((x) => key(x.nick) === key(n)), pj);
  } else if (fn === 'pingpong_bf_home') { // 74·105 🏠 들고 돌아왔어요 (그 막을 잡았고 그 뒤 막은 안 잡음) → 귀항 코인 + 크기 보너스
    const p = me(), v = db.bfVoy?.[a.p_voyage], got = p && v?.got[p.id], act = a.p_act;
    const done = got && Object.entries(got).find(([, g]) => g.home);
    if (!p) out = { status: 'no_session' };
    else if (![1, 2, 3].includes(act)) out = { status: 'bad' };
    else if (v.pay?.[p.id]?.kind === 'lost') out = { status: 'lost' };
    else if (done) out = bfPay(p, v, 'home', +done[0], bfHomeCoins(+done[0], v.crew.length), bfSizeBonus(done[0] - 1, done[1].cm));
    else if (!got?.[act] || Object.keys(got).some((k) => +k > act)) out = { status: 'no_catch' };
    else { got[act].home = now; out = bfPay(p, v, 'home', act, bfHomeCoins(act, v.crew.length), bfSizeBonus(act - 1, got[act].cm)); }
    if (out.status === 'ok') bfLookSnap(v); // 140 📸 탄 사람 모두 그때 모습
  } else if (fn === 'pingpong_bf_pose') { // 140 📸 기념사진 포즈 (귀항한 배에서만)
    const p = me(), v = db.bfVoy?.[a.p_voyage];
    if (!p) out = { status: 'no_session' };
    else if (!/^[A-Za-z0-9_]{1,32}$/.test(a.p_pose || '')) out = { status: 'bad' };
    else if (!v || !Object.values(v.got[p.id] || {}).some((g) => g.home)) out = { status: 'no_voyage' };
    else { bfLookSnap(v); v.look[p.id].pose = a.p_pose; out = { status: 'ok' }; }
  } else if (fn === 'pingpong_bf_photos') { // 140 🖼️ 내 귀항 기념사진 목록 (최근 60) — 140 전 기록은 지금 모습
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const rows = [];
      for (const [id, v] of Object.entries(db.bfVoy || {})) {
        const h = Object.entries(v.got[p.id] || {}).find(([, g]) => g.home);
        if (!h) continue;
        rows.push({ v: id, act: +h[0], cm: h[1].cm, at: h[1].home, crew: v.crew.map((k) => {
          const lk = v.look?.[k], pl = bfPlayer(k);
          return { nick: lk?.nick ?? pl?.nick ?? '손님', equip: lk?.equip ?? pl?.equip ?? {}, pose: lk?.pose ?? null, me: k === p.id, g: k.startsWith('g:') };
        }) });
      }
      rows.sort((x, y) => y.at - x.at);
      out = { status: 'ok', rows: rows.slice(0, 60).map((r) => ({ ...r, at: new Date(r.at).toISOString() })) };
    }
  } else if (fn === 'pingpong_bf_lost') { // 105 💥 줄이 끊김 → 1막 참여 80 (160, 2분 30초가 안 된 배는 50) · 2·3막은 앞 막 귀항 코인 그대로 (188 · 앞 막은 다 잡았고 그 막부터는 안 잡음)
    const p = me(), v = db.bfVoy?.[a.p_voyage], act = a.p_act, got = (v && p && v.got[p.id]) || {}, GAP = [0, 20, 35];
    if (!p) out = { status: 'no_session' };
    else if (![1, 2, 3].includes(act)) out = { status: 'bad' };
    else if (!v || !v.crew.includes(p.id)) out = { status: 'no_voyage' };
    else if (v.pay?.[p.id]) out = bfPay(p, v, 'lost', act, ...bfLostPay(act, got[act - 1]?.cm, now - v.at, v.crew.length));
    else if (now > v.at + 40 * 60e3) out = { status: 'too_old' };
    else if (Object.values(got).some((g) => g.home)) out = { status: 'home' };
    else if (Object.keys(got).filter((k) => +k < act).length !== act - 1 || Object.keys(got).some((k) => +k >= act)) out = { status: 'order' };
    else if (now < v.at + 25000 || (act > 1 && now < got[act - 1].at + GAP[act - 1] * 1000)) out = { status: 'too_fast' };
    else out = bfPay(p, v, 'lost', act, ...bfLostPay(act, got[act - 1]?.cm, now - v.at, v.crew.length));
  } else if (fn === 'pingpong_match_join') {
    const p = me();
    db.matches ||= {};
    if (!p) out = { status: 'no_session' };
    else if (!a.p_match || !['1v1', '2v2'].includes(a.p_mode) || ![0, 1].includes(a.p_side)) out = { status: 'bad' };
    else {
      const m = db.matches[a.p_match] ||= { mode: a.p_mode, at: now, players: {} };
      if (m.mode !== a.p_mode) out = { status: 'mode' };
      else if (m.players[p.id]) out = { status: 'ok' };
      else if (m.at < now - 30000) out = { status: 'late' };
      else if (Object.values(m.players).filter((x) => x.side === a.p_side).length >= (m.mode === '1v1' ? 1 : 2)) out = { status: 'full' };
      else { db.joinSeq = (db.joinSeq || 0) + 1; m.players[p.id] = { side: a.p_side, joined: db.joinSeq }; out = { status: 'ok' }; } // joined = 입장 순서
    }
  } else if (fn === 'pingpong_match_kim') {
    const p = me();
    const m = db.matches?.[a.p_match];
    if (!p) out = { status: 'no_session' };
    else if (!m || !m.players[p.id]) out = { status: 'no_match' };
    else if (m.mode !== '2v2') out = { status: 'mode' };
    else if (m.at < now - 30000) out = { status: 'late' };
    else { m.kim = true; out = { status: 'ok' }; }
  } else if (fn === 'pingpong_match_result') {
    const p = me();
    const m = db.matches?.[a.p_match];
    const mp = m && p && m.players[p.id];
    if (!p) out = { status: 'no_session' };
    else if (typeof a.p_won !== 'boolean') out = { status: 'bad' };
    else if (!mp) out = { status: 'no_match' };
    else if (mp.at) out = { status: 'done' };
    else if (m.at > now - 25000) out = { status: 'too_fast' };
    else if (m.at < now - 3600e3) out = { status: 'too_old' };
    else if (a.p_pts != null && (a.p_pts < 0 || a.p_pts > 200)) out = { status: 'bad' };
    // 107: 나가서 끝난 판인데 둘이 합쳐 5점도 안 했으면 기록·코인 없음
    else if (a.p_quit && (a.p_pts | 0) < 5) { mp.at = now; out = { status: 'short' }; }
    // 18: 이 경기 뒤에 다른 경기에 또 입장했으면 결과를 낼 수 없다 (32: 이미 결과를 말해 두고 기다리던 중이면 그대로)
    else if (mp.claim == null && Object.entries(db.matches).some(([id, x]) => id !== a.p_match && x.players[p.id]?.joined > (mp.joined || 0))) out = { status: 'stale' };
    else {
      // 32: 처음 말한 결과만 쓴다. 상대 쪽에 로그인한 사람이 있으면 말이 맞아야 정산 (supabase/32_fair_results.sql과 같은 규칙)
      if (mp.claim == null) { mp.claim = a.p_won; mp.claimAt = now; }
      const wonSide = mp.claim ? mp.side : 1 - mp.side;
      if (m.winner == null) m.winner = wonSide; else if (m.winner !== wonSide) m.disputed = true;
      const opps = Object.entries(m.players).filter(([, x]) => x.side !== mp.side).map(([id]) => id).sort();
      const hasOpp = opps.length > 0;
      const said = Object.values(m.players).filter((x) => x.claim != null);
      const sideOf = (x) => (x.claim ? x.side : 1 - x.side);
      const conflict = hasOpp && said.some((x) => sideOf(x) !== wonSide);
      const agreed = hasOpp && said.some((x) => x.side !== mp.side && sideOf(x) === wonSide);
      if (hasOpp && !conflict && !agreed && mp.claimAt > now - 20000) {
        save();
        return { status: 'wait', left: Math.ceil((20000 - (now - mp.claimAt)) / 1000) };
      }
      const disputed = conflict;
      const quit = !!a.p_quit; // 107: 경기 중 누가 나가서 끝난 판
      const forfeit = quit && hasOpp && !conflict && !agreed; // 107: 1대1 기권 = 남은 사람 말대로 승패
      const timeoutSettle = hasOpp && !conflict && !agreed && !forfeit; // 86: 상대 무보고 20초 타임아웃 정산
      a = { ...a, p_won: mp.claim && !disputed && !timeoutSettle };
      // 27: 김제빵 낀 판(표시 + 로그인 입장 3명 이하)은 전적·랭킹·연승 X, 코인은 보통 2대2와 같게
      const kim = !!m.kim && Object.keys(m.players).length <= 3;
      const rec = (agreed || forfeit) && !kim && !disputed; // 86: agreed 판만 전적·랭킹·연승에 · 107: 기권 판도
      const okey = m.mode + ':' + (opps.join(',') || 'guest');
      const dayStart = Date.parse(new Date(now + 9 * 3600e3).toISOString().slice(0, 10) + 'T00:00:00+09:00');
      const played = Object.values(db.matches).filter((x) => { const y = x.players[p.id]; return y && y.okey === okey && y.at >= dayStart; }).length;
      // 18: 손님 상대 = 승수 X, 코인 하루 5판까지 / 같은 상대 = 1~5판 보통, 6~10판 참여만, 11판째부터 0
      const full = played < 5, join = hasOpp ? played < 10 : played < 5;
      const coinsOnly = timeoutSettle || disputed; // 86: 타임아웃·분쟁 판은 참여 코인만
      p.lastMatch = now;
      const f = (m.mode === '1v1' ? '1' : '2');
      if (rec) {
        if (a.p_won) p['w' + f] = (p['w' + f] || 0) + 1; else p['l' + f] = (p['l' + f] || 0) + 1;
        p.streak = a.p_won ? (p.streak || 0) + 1 : 0;
      }
      // 107: 참여 30(160: 50, 2분 30초가 안 된 판은 30) · 승리 +50 / 패배 +30 · 퍼펙트 3연속 15씩(한 판 100까지) · 랠리 10회 10씩(한 판 100까지) · 2·4·6…연승 +15
      const clamp = (n, mx) => Math.min(mx, Math.max(0, n | 0));
      const nPerf = clamp(a.p_perfect3, 7), nRally = clamp(a.p_rally10, 10);
      const long = mp.claimAt - m.at >= 150e3; // 160
      const items = join ? [long ? { label: '경기 참여', coins: 50 } : { label: '경기 참여 (2분 30초가 안 된 판)', coins: 30 }] : [];
      if (full && !coinsOnly) {
        items.push(a.p_won ? { label: '승리', coins: 50 } : { label: '패배', coins: 30 });
        if (nPerf) items.push({ label: `퍼펙트 3연속 ×${nPerf}`, coins: Math.min(15 * nPerf, 100) });
        if (nRally) items.push({ label: `랠리 10회 이상 ×${nRally}`, coins: Math.min(10 * nRally, 100) });
        if (rec && a.p_won && p.streak % 2 === 0) items.push({ label: `${p.streak}연승`, coins: 15 });
      } else if (join) {
        if (!coinsOnly) items.push({ label: '같은 상대 오늘 6판째부터는 참여 코인만', coins: 0 }); // 88: 타임아웃·분쟁 판은 아래 '⏰'·'⚠️' 줄만
      } else items.push({ label: hasOpp ? '같은 상대와는 하루 10판까지만 코인' : '손님 상대는 하루 5판까지만 코인', coins: 0 });
      if (disputed) items.push({ label: '⚠️ 서로 이겼다고 해서 승패 없이 끝났어요', coins: 0 });
      else if (quit) items.push({ label: a.p_won ? '🏃 상대가 나가서 그때 점수로 정산했어요' : '🏃 우리 팀이 나가서 그때 점수로 정산했어요', coins: 0 });
      else if (timeoutSettle) items.push({ label: '⏰ 상대가 결과를 보내지 않아 참여 코인만 받았어요', coins: 0 });
      else if (kim) items.push({ label: '🤖 김제빵 낀 판은 전적·랭킹에 안 들어가요', coins: 0 });
      else if (!hasOpp) items.push({ label: '손님 상대 경기는 승수에 안 들어가요', coins: 0 });
      // 19: 쉬는 시간 보너스 (경기 시작이나 끝이 평일 쉬는 시간이면 +50%, 올림). 가짜 서버는 ?clock= 시각을 따른다
      // 24: 세트 보너스 (supabase/24_sets.sql과 같은 규칙: 퍼센트는 이 판 코인 합에 붙고 올림, 완전 세트 = 2배)
      // 107: 보너스는 모두 더하기 — 세트 %·음식 %·쉬는 시간 %·이벤트 %가 다 같은 기본 코인(base)에 붙는다
      const base = items.reduce((s, i) => s + i.coins, 0);
      const st = setOf(p.equip);
      let brkPct = 50;
      if (st && !st.set.noBonus && !coinsOnly) { // 86: 타임아웃·분쟁 판은 세트 보너스도 없음 · 204: 전용 칭호 세트는 코인 보너스 없음
        const k = st.set.kind, amt = setAmount(st.set, st.full), sum = items.reduce((s, i) => s + i.coins, 0);
        const pctOf = (n) => Math.ceil((n * amt) / 100);
        let sb = 0;
        if (k === 'win' && a.p_won && sum > 0) sb = pctOf(sum);
        else if (k === 'coin' && sum > 0) sb = pctOf(sum); // 114: 휴가 중 = 탁구 코인 +25%
        else if (k === 'perfect' && full && nPerf > 0 && sum > 0) sb = pctOf(sum);
        else if (k === 'rally' && full && nRally > 0 && sum > 0) sb = pctOf(sum);
        else if (k === 'lose' && !a.p_won && !disputed && join) sb = amt;
        else if (k === 'streak' && full && rec && a.p_won && p.streak % 2 === 0) sb = amt; // 107: 2연승마다
        if (sb > 0) items.push({ label: setLabel(st.set, st.full) + (k === 'lose' || k === 'streak' ? '' : ` +${amt}%`), coins: sb });
      }
      const clk = nowMs() - Date.now();
      // 49 🚚 음식 효과 (경기 시작이나 끝에 남아 있으면) — 쉬는 시간과 더하기 (둘 다 base에 붙음)
      const fp = Math.max(foodAt(p, 'match', m.at, a.p_won), foodAt(p, 'match', now, a.p_won));
      if (base > 0 && fp > 0 && !coinsOnly) items.push({ label: `${FOOD_LABEL[p.food]} +${fp}%`, coins: Math.ceil((base * fp) / 100) }); // 86: 타임아웃·분쟁 판은 음식 보너스도 없음
      const bst = boostAt(m.at + clk) || boostAt(now + clk); // 77: 🎉 이번 주 +150% (그동안 쉬는 시간 보너스 없음)
      if (base > 0 && bst && !coinsOnly) items.push({ label: `🎉 이번 주 +${bst.pct}%`, coins: Math.ceil((base * bst.pct) / 100) });
      else if (base > 0 && !coinsOnly && (breakBonusAt(m.at + clk) || breakBonusAt(now + clk))) items.push({ label: `☕ 쉬는 시간 +${brkPct}%`, coins: Math.ceil((base * brkPct) / 100) });
      let total = items.reduce((s, i) => s + i.coins, 0);
      const mDay = koreaDay(now), mUsed = p.matchDay === mDay ? p.matchDayCoins || 0 : 0;
      p.matchDay = mDay; p.matchDayCoins = mUsed + total;
      p.coins = (p.coins || 0) + total;
      Object.assign(mp, { at: now, won: a.p_won, okey });
      // 107: 나가서 끝난 판이 전적에 들어가면, 진 쪽에서 결과를 안 보낸 사람(= 나간 사람)을 패배로 (코인 없음, 연승 끊김)
      if (quit && rec) {
        const loseSide = a.p_won ? 1 - mp.side : mp.side, winSide = 1 - loseSide;
        const lkey = m.mode + ':' + (Object.entries(m.players).filter(([, x]) => x.side === winSide).map(([id]) => id).sort().join(',') || 'guest');
        for (const [id, x] of Object.entries(m.players)) {
          if (id === p.id || x.side !== loseSide || x.claim != null || x.at) continue;
          Object.assign(x, { claim: false, claimAt: now, at: now, won: false, okey: lkey });
          const lp = db.players?.[id] || Object.values(db.players || {}).find((q) => q.id === id);
          if (lp) { lp['l' + f] = (lp['l' + f] || 0) + 1; lp.streak = 0; }
          if (m.mode === '1v1') (db.h2h[id + '>' + p.id] ||= [0, 0])[1]++;
        }
      }
      const opp = m.mode === '1v1' && !disputed && !timeoutSettle ? opps[0] : null; // 86: 타임아웃 정산도 상대 전적에 안 셈
      if (opp) {
        const h = db.h2h[p.id + '>' + opp] ||= [0, 0];
        h[a.p_won ? 0 : 1]++;
      }
      const carParts = join && !disputed ? carupGrantParts(p, carupMatchParts((now - m.at) / 1000), 'match', now) : 0; // 155·158
      out = { status: 'ok', disputed, timeout: timeoutSettle, quit, capped: false, match_day_coins: mUsed + total, match_day_max: null, car_parts: carParts, player: pj(p), h2h: opp ? h2h(p, opp) : null, coins: { total, items } };
    }
  } else if (fn === 'pingpong_daily') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const today = new Date(now + 9 * 3600e3).toISOString().slice(0, 10); // 한국 시간 날짜
      let got = 0, extra = {};
      if (p.daily !== today) {
        const yest = new Date(now + 9 * 3600e3 - 86400e3).toISOString().slice(0, 10);
        p.achN ||= {};
        p.achN.days = (p.achN.days || 0) + 1;
        p.achN.days_run = p.daily === yest ? (p.achN.days_run || 0) + 1 : 1;
        p.daily = today; p.coins = (p.coins || 0) + 20; got = 20;
        // 24: '동네 할매' 세트 = 하루 첫 접속 +15 (완전 +30)
        const st = setOf(p.equip);
        if (st?.set.kind === 'daily') { const sb = setAmount(st.set, st.full); p.coins += sb; got += sb; extra = { set: setLabel(st.set, st.full), set_coins: sb }; }
      }
      out = { status: 'ok', coins: got, ...extra, player: pj(p) };
    }
  } else if (fn === 'pingpong_missions' || fn === 'pingpong_mission_sync' || fn === 'pingpong_mission_match' || fn === 'pingpong_mission_cheer' || fn === 'pingpong_mission_event') {
    // 115: 오늘의 미션 v2 (09시·탁구·낚시 각 1개 + 🎄 2개, 개인별 배정, B안 보상 — supabase/115_missions_v2.sql과 같게)
    const p = me();
    const day = koreaDay(now);
    const dayStart = Date.parse(day + 'T00:00:00+09:00');
    const xmasEnd = db.xmasEnd || null;
    const xmasOn = xmasMissionsOn(day) && !(xmasEnd && /^\d{4}-\d{2}-\d{2}$/.test(xmasEnd) && day > xmasEnd);
    if (!p) out = { status: 'no_session' };
    else {
      const hasNeon = () => ['morning', 'evening', 'night'].filter((c) => (p.commute?.clears || []).includes(c)).length >= 2;
      if (p.mission?.d !== day || p.mission?.v !== 2) {
        p.mission = { v: 2, d: day, done: [], cheer: 0, snow: 0, neon: hasNeon(), xmas: xmasOn };
      } else if (!!p.mission.xmas !== xmasOn) {
        p.mission.xmas = xmasOn;
      }
      const ms = p.mission;
      const today = missionsFor(p.id, day, !!ms.neon, !!ms.xmas);
      const isXmasFish = (fid) => FR.FISH.find((f) => f.id === fid)?.cond === 'xmas';
      const cmToday = () => Object.values(db.cmRuns || {}).filter((r) => r.pid === p.id && r.fin && !r.dropped && r.fin >= dayStart);
      const fishToday = () => (db.fishLog || []).filter((l) => l.pid === p.id && l.at >= dayStart);
      const bfToday = () => Object.values(db.bfVoyages || {}).some((v) => v.pay?.[p.id] && koreaDay(v.pay[p.id].at || 0) === day);
      const wishToday = () => (db.xmasWishes || []).some((w) => w.pid === p.id && (w.createdAt || 0) >= dayStart);
      const wishLikesToday = () => {
        let n = 0;
        const likes = db.xmasWishLikes || {};
        const likeAt = db.xmasWishLikeAt || {};
        for (const [wid, arr] of Object.entries(likes)) {
          if (arr.includes(p.id) && (likeAt[`${wid}:${p.id}`] ?? dayStart) >= dayStart) n++;
        }
        return n;
      };
      const giftToday = () => !!(db.xmasAdvent?.rows?.[p.id] || []).some((r) => r.day === day);

      const mj = () => {
        const nCm = today.includes('cm_run2') ? cmToday().length : 0;
        const nNeon = today.includes('cm_neon2') ? cmToday().filter((r) => r.course === 'gaiden').length : 0;
        const nFish = (today.includes('fish_3') || today.includes('fish_5')) ? fishToday().length : 0;
        const nLike = today.includes('xm_wish') ? wishLikesToday() : 0;
        const progOf = (id) => {
          if (id === 'cm_run2') return [Math.min(nCm, 2), 2];
          if (id === 'cm_neon2') return [Math.min(nNeon, 2), 2];
          if (id === 'fish_3') return [Math.min(nFish, 3), 3];
          if (id === 'fish_5') return [Math.min(nFish, 5), 5];
          if (id === 'cheer3') return [Math.min(ms.cheer || 0, 3), 3];
          if (id === 'xm_snow5') return [Math.min(ms.snow || 0, 5), 5];
          if (id === 'xm_wish') return [Math.min(nLike, 3), 3];
          return [null, null];
        };
        return {
          day, xmas: today.length >= 5,
          list: today.map((id, idx) => {
            const [cur, goal] = progOf(id);
            return { id, done: ms.done.includes(id), xmas: idx >= 3, cur, goal };
          }),
          cheer: ms.cheer || 0, snow: ms.snow || 0,
        };
      };
      const grant = (ids) => {
        const hadBase = today.slice(0, 3).every((id) => ms.done.includes(id));
        const hadXmas = today.length >= 5 && today.slice(3, 5).every((id) => ms.done.includes(id));
        const fresh = [...new Set(ids)].filter((id) => today.includes(id) && !ms.done.includes(id));
        ms.done.push(...fresh);
        let coins = 0, baseNow = false, xmasNow = false, setCoins = 0;
        if (fresh.length) {
          coins = fresh.length * MISSION_COIN;
          if (!hadBase && today.slice(0, 3).every((id) => ms.done.includes(id))) { baseNow = true; coins += MISSION_ALL; }
          if (today.length >= 5 && !hadXmas && today.slice(3, 5).every((id) => ms.done.includes(id))) { xmasNow = true; coins += MISSION_XMAS_ALL; }
          const st = setOf(p.equip);
          setCoins = coins > 0 && st?.set.kind === 'mission' ? Math.ceil((coins * setAmount(st.set, st.full)) / 100) : 0;
          coins += setCoins;
          p.coins = (p.coins || 0) + coins;
        }
        return { new: fresh, all: baseNow, xmas_all: xmasNow, coins, set_coins: setCoins };
      };
      const syncDb = () => {
        const ok = [];
        const cms = cmToday();
        const fl = fishToday();
        for (const id of today) {
          if (ms.done.includes(id)) continue;
          if (id === 'cm_run1' && cms.length >= 1) ok.push(id);
          else if (id === 'cm_run2' && cms.length >= 2) ok.push(id);
          else if (id === 'cm_30s' && cms.some((r) => r.secs >= 30)) ok.push(id);
          else if (id === 'cm_60s' && cms.some((r) => r.secs >= 60)) ok.push(id);
          else if (id === 'cm_neon1' && cms.some((r) => r.course === 'gaiden')) ok.push(id);
          else if (id === 'cm_neon2' && cms.filter((r) => r.course === 'gaiden').length >= 2) ok.push(id);
          else if (id === 'cm_neon30' && cms.some((r) => r.course === 'gaiden' && r.secs >= 30)) ok.push(id);
          else if (id === 'cm_neon60' && cms.some((r) => r.course === 'gaiden' && r.secs >= 60)) ok.push(id);
          else if (id === 'fish_3' && fl.length >= 3) ok.push(id);
          else if (id === 'fish_5' && fl.length >= 5) ok.push(id);
          else if (id === 'fish_xmas' && fl.some((l) => isXmasFish(l.id))) ok.push(id);
          else if (id === 'fish_sell' && p.fishDay === day && (p.fishDayCoins || 0) > 0) ok.push(id);
          else if (id === 'bf_play' && bfToday()) ok.push(id);
          else if (id === 'xm_wish' && (wishToday() || wishLikesToday() >= 3)) ok.push(id);
          else if (id === 'xm_gift' && giftToday()) ok.push(id);
        }
        return grant(ok);
      };

      if (fn === 'pingpong_missions' || fn === 'pingpong_mission_sync') {
        const g = syncDb();
        out = { status: 'ok', ...g, missions: mj(), player: pj(p) };
      } else if (fn === 'pingpong_mission_cheer') {
        let g = { new: [], all: false, xmas_all: false, coins: 0, set_coins: 0 };
        if (today.includes('cheer3') && !ms.done.includes('cheer3') && now - (ms.cheerAt || 0) >= 1500) {
          ms.cheer = (ms.cheer || 0) + 1; ms.cheerAt = now;
          if (ms.cheer >= 3) g = grant(['cheer3']);
        }
        out = { status: 'ok', ...g, missions: mj(), player: pj(p) };
      } else if (fn === 'pingpong_mission_event') {
        const kind = a.p_kind;
        if (!['xm_snow2', 'xm_snow3', 'xm_snow5', 'xm_snowdown', 'xm_trail', 'xm_photo', 'xm_campfire'].includes(kind)) {
          out = { status: 'bad' };
        } else {
          let g = { new: [], all: false, xmas_all: false, coins: 0, set_coins: 0 };
          if (today.includes(kind) && !ms.done.includes(kind)) {
            if (kind === 'xm_snow5') {
              if (now - (ms.snowAt || 0) >= 1200) {
                ms.snow = (ms.snow || 0) + 1; ms.snowAt = now;
                if (ms.snow >= 5) g = grant(['xm_snow5']);
              }
            } else g = grant([kind]);
          }
          out = { status: 'ok', ...g, missions: mj(), player: pj(p) };
        }
      } else {
        const m = db.matches?.[a.p_match];
        const mp = m && m.players[p.id];
        if (!mp || !mp.at || mp.at < dayStart) out = { status: 'no_match' };
        else if (mp.mission) out = { status: 'done' };
        else {
          mp.mission = true;
          const oppsOf = (x, y) => Object.entries(x.players).filter(([, z]) => z.side !== y.side).map(([id]) => id);
          const opps = oppsOf(m, mp);
          const ok = [];
          if (opps.length) {
            const before = new Set(), all = new Set();
            for (const [id, x] of Object.entries(db.matches)) {
              const y = x.players[p.id];
              if (!y || !y.at || y.at < dayStart) continue;
              for (const o of oppsOf(x, y)) { all.add(o); if (id !== a.p_match) before.add(o); }
            }
            if (opps.some((o) => !before.has(o))) ok.push('new_opp');
            if (all.size >= 3) ok.push('opp3');
            if (m.mode === '2v2') ok.push('duo');
            if (mp.won) ok.push('win1');
            if ((a.p_rally10 | 0) > 0) ok.push('rally10');
            if ((a.p_perfect3 | 0) > 0) ok.push('perf3');
          }
          out = { status: 'ok', ...grant(ok), missions: mj(), player: pj(p) };
        }
      }
    }
  } else if (fn === 'pingpong_plaza_buy') { // 49 🚚 광장 음식 사기
    const p = me(), f = FOOD_FX[a.p_item];
    const u = a.p_item === 'coin' || a.p_item === 'scope' ? PLAZA_USE[a.p_item] : null, day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
    if (!p) out = { status: 'no_session' };
    else if (u) { // 50 ⛲ 분수 · 🔭 망원경
      if ((p.plazaAt || 0) > now - PLAZA_USE.gap) out = { status: 'busy', player: pj(p) };
      else if ((p.coins || 0) < u.price) out = { status: 'coins', price: u.price, player: pj(p) };
      else {
        const n = p.luckyDay === day ? p.luckyN || 0 : 0;
        const luck = !!u.luck && n < u.luckMax && (Math.random() < u.luck || /[?&]luck=1/.test(globalThis.location?.search || ''));
        p.coins -= u.price; p.plazaAt = now;
        if (luck) { p.food = 'lucky'; p.foodUntil = now + FOOD_FX.lucky.min * 60e3; p.luckyDay = day; p.luckyN = n + 1; }
        out = { status: 'ok', item: a.p_item, price: u.price, luck, left: luck ? FOOD_FX.lucky.min * 60 : 0, player: pj(p) };
      }
    }
    else if (!f || !f.price) out = { status: 'bad_item' };
    else if (p.food === a.p_item && (p.foodUntil || 0) > now + f.min * 60e3 - 2000) out = { status: 'busy', player: pj(p) };
    else {
      const lucky = a.p_item === 'can' && Math.random() < LUCKY_CAN, price = lucky ? 0 : f.price;
      if ((p.coins || 0) < price) out = { status: 'coins', price, player: pj(p) };
      else {
        p.coins -= price; p.food = a.p_item; p.foodUntil = now + f.min * 60e3;
        out = { status: 'ok', item: a.p_item, price, lucky, left: f.min * 60, player: pj(p) };
      }
    }
  } else if (fn === 'pingpong_commute_today') { // 53 🚗 오늘의 출근왕
    const day = koreaDay(now);
    const best = Object.values(db.cmRuns || {}).filter((r) => r.fin && !r.dropped && r.secs > 0 && koreaDay(r.fin) === day).sort((x, y) => y.secs - x.secs || x.fin - y.fin)[0];
    out = best ? { nick: Object.values(db.players).find((x) => x.id === best.pid)?.nick, course: best.course, mode: best.mode, secs: best.secs } : null;
    save();
    return out;
  } else if (fn === 'pingpong_commute_rank') { // 180 🚗 순위 하나로 · 이번 주 (손님도)
    const p = me(), c = a.p_course;
    if (!CM.CM_COURSES.includes(c)) out = { status: 'bad' };
    else {
      const all = cmRanks(db, c, !!a.p_week), mine = p && all.find((x) => x.pid === p.id), up = mine && all.filter((x) => x.secs > mine.secs).pop();
      out = { status: 'ok', course: c, week: !!a.p_week, total: all.length, secs: all.filter((x) => x !== mine).slice(0, 1000).map((x) => x.secs),
        rows: all.slice(0, 100).map((x) => ({ rank: x.rank, name: x.name, tag: x.tag, secs: x.secs, car: x.car, at: new Date(x.at).toISOString(), me: x === mine, title: x.title, title_x: null })),
        me: mine ? { rank: mine.rank, secs: mine.secs, up: up ? { name: up.name, secs: up.secs } : null } : null };
    }
  } else if (fn.startsWith('pingpong_friend') || fn === 'pingpong_commute_friend_rank') { // 187 👥 친구 (줄 = { a 신청한 사람, b, st: ask | ok | no })
    const p = me(), F = (db.friends ||= []), nickOf = (id) => Object.values(db.players).find((x) => x.id === id)?.nick;
    const by = (n) => Object.values(db.players).find((x) => x.nick.trim().toLowerCase() === String(n || '').trim().toLowerCase());
    const row = (y) => F.find((f) => (f.a === p?.id && f.b === y) || (f.b === p?.id && f.a === y)), other = (f) => (f.a === p.id ? f.b : f.a);
    const okIds = (id) => F.filter((f) => f.st === 'ok' && (f.a === id || f.b === id)).map((f) => (f.a === id ? f.b : f.a));
    const make = (y) => { if (okIds(p.id).length >= 100 || okIds(y).length >= 100) return 'full'; const f = row(y); if (f) f.st = 'ok'; else F.push({ a: y, b: p.id, st: 'ok' }); return 'ok'; };
    if (fn === 'pingpong_friend_code') {
      const y = Object.values(db.players).find((x) => x.friendCode && x.friendCode === a.p_code), f = y && p && row(y.id);
      out = !y ? { status: 'none' } : { nick: y.nick, status: p && y.id === p.id ? 'self' : f?.st === 'ok' ? 'already' : !a.p_add ? 'peek' : !p ? 'no_session' : f?.st === 'no' && f.a === p.id ? 'no' : make(y.id) };
    } else if (!p) out = { status: 'no_session' };
    else if (fn === 'pingpong_friends') {
      p.friendCode ||= (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '0000000000').slice(0, 10);
      const L = F.filter((f) => f.a === p.id || f.b === p.id), pick = (g) => L.filter(g).map((f) => nickOf(other(f))).filter(Boolean);
      out = { status: 'ok', code: p.friendCode, friends: pick((f) => f.st === 'ok').sort(), asks: pick((f) => f.st === 'ask' && f.b === p.id), sent: pick((f) => f.st === 'ask' && f.a === p.id) };
    } else if (fn === 'pingpong_commute_friend_rank') {
      const c = a.p_course, ids = new Set([p.id, ...okIds(p.id)]);
      if (!CM.CM_COURSES.includes(c)) out = { status: 'bad' };
      else {
        const all = cmRanks(db, c, false).filter((x) => ids.has(x.pid)), rk = (x) => 1 + all.filter((y) => y.secs > x.secs).length, mine = all.find((x) => x.pid === p.id), up = mine && all.filter((x) => x.secs > mine.secs).pop();
        out = { status: 'ok', course: c, friends: ids.size - 1, total: all.length, secs: all.filter((x) => x !== mine).map((x) => x.secs),
          rows: all.map((x) => ({ rank: rk(x), name: x.name, tag: null, secs: x.secs, car: x.car, at: new Date(x.at).toISOString(), me: x === mine, title: x.title, title_x: null })),
          me: mine ? { rank: rk(mine), secs: mine.secs, up: up ? { name: up.name, secs: up.secs } : null } : null };
      }
    } else {
      const y = by(a.p_nick), f = y && row(y.id);
      if (fn === 'pingpong_friend_ask') {
        if (!y) out = { status: 'no_user' };
        else if (y.id === p.id) out = { status: 'self' };
        else if (f?.st === 'ok') out = { status: 'already' };
        else if (f?.st === 'ask' && f.b === p.id) out = { status: make(y.id) };
        else if (f && f.a === p.id) out = { status: 'sent' };
        else if (F.filter((x) => x.a === p.id && x.st === 'ask').length >= 30) out = { status: 'many' };
        else { if (f) Object.assign(f, { a: p.id, b: y.id, st: 'ask' }); else F.push({ a: p.id, b: y.id, st: 'ask' }); out = { status: 'sent' }; }
      } else if (fn === 'pingpong_friend_answer') {
        if (!f || f.st !== 'ask' || f.b !== p.id) out = { status: 'none' };
        else if (a.p_yes) out = { status: make(y.id) };
        else { f.st = 'no'; out = { status: 'no' }; }
      } else if (f?.st === 'ask' && f.a === p.id) { F.splice(F.indexOf(f), 1); out = { status: 'ok' }; }
      else if (f?.st === 'ok') { Object.assign(f, { a: y.id, b: p.id, st: 'no' }); out = { status: 'ok' }; }
      else out = { status: 'none' };
    }
  } else if (fn === 'pingpong_commute_log') { // 184 이용 기록: 가짜 서버는 받기만
    out = { status: 'ok' };
  } else if (fn.startsWith('pingpong_commute_guest_')) { // 177 손님의 방금 한 판 → 가입하면 올리기
    const g = (db.cmGuest ||= {}), r = g[a.p_run], p = me();
    if (fn === 'pingpong_commute_guest_start') {
      if (!['morning', 'evening', 'night'].includes(a.p_course) || !CM.CM_MODES.includes(a.p_mode)) out = { status: 'bad' };
      else {
        for (const x of Object.values(g)) if (!x.by && now - x.at > 864e5) delete g[x.id];
        const id = Math.random().toString(36).slice(2) + now.toString(36);
        g[id] = { id, course: a.p_course, mode: a.p_mode, at: now };
        out = { status: 'ok', run: id };
      }
    } else if (fn === 'pingpong_commute_guest_finish') {
      if (!r || r.by) out = { status: 'none' };
      else if (r.fin) out = { status: 'done', secs: r.secs };
      else { r.fin = now; r.secs = Math.floor(Math.min(Math.max(+a.p_secs || 0, 0), (now - r.at) / 1000 + CM.CM_SLACK, 3600) * 10) / 10; r.seed = a.p_seed; r.trail = a.p_trail; out = { status: 'ok', secs: r.secs }; }
    } else if (!p) out = { status: 'no_session' };
    else if (Object.values(g).some((x) => x.by === p.id)) out = { status: 'used' };
    else if (!r || r.by || !r.fin || now - r.fin > 30 * 60e3) out = { status: 'none' };
    else {
      r.by = p.id; (db.cmRuns ||= {})[r.id] = { id: r.id, pid: p.id, course: r.course, mode: r.mode, car: 'roadster', pet: null, at: now - r.secs * 1000 };
      save();
      return localServerCore('pingpong_commute_finish', { p_token: a.p_token, p_run: r.id, p_secs: r.secs, p_stat: { seed: r.seed, trail: r.trail } });
    }
  } else if (fn.startsWith('pingpong_commute_ghost_')) { // 179 유령 차 1대1
    const G = (db.cmGhosts ||= {}), p = me();
    if (fn === 'pingpong_commute_ghost_get') {
      const g = G[a.p_code];
      if (g) { g.used = now; out = { status: 'ok', name: g.name, course: g.course, car: g.car, secs: g.secs, seed: g.seed, trail: g.trail }; } else out = { status: 'none' };
    } else if (!a.p_run || !(a.p_seed >= 0) || !/^[1-9a-z](?:[LRJDST][0-9a-z]{1,5})*X[0-9a-z]{1,6}$/.test(a.p_trail || '') || a.p_trail.length > 12000) out = { status: 'bad' };
    else {
      let r = p && db.cmRuns?.[a.p_run], who = null, name;
      if (r && r.pid === p.id && r.fin) { who = p.id; name = p.nick; }
      else { r = db.cmGuest?.[a.p_run]; name = CM.cmFameName(a.p_name || '') || '친구'; }
      if (!r?.fin || !(r.secs >= 1)) out = { status: 'none' };
      else {
        const old = Object.entries(G).find(([, g]) => g.run === a.p_run);
        for (const [c, g] of Object.entries(G)) if (now - g.used > 60 * 864e5) delete G[c];
        const code = old ? old[0] : Array.from({ length: 10 }, () => '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 62)]).join('');
        G[code] ||= { run: a.p_run, pid: who, name, course: r.course, car: who ? r.car : 'roadster', secs: r.secs, seed: a.p_seed, trail: a.p_trail, at: now, used: now };
        if (who) Object.entries(G).filter(([, g]) => g.pid === who).sort((x, y) => y[1].at - x[1].at).slice(100).forEach(([c]) => { delete G[c]; });
        out = { status: 'ok', code };
      }
    }
  } else if (fn.startsWith('pingpong_commute_')) { // 51·52·53 🚗 09시 → 코인 · 차·반려동물 · 업적
    const p = me(), today = koreaDay(now), used = p && p.cmDay === today ? p.cmDayCoins || 0 : 0;
    const sv = p && (p.cm ||= { cars: ['roadster'], pets: ['corgi'], pet: 'corgi', names: {}, time: {}, st: { jumps: 0, slows: 0, quotes: 0, ee: 0, mclear: false }, pulls: 0 });
    const save = () => JSON.parse(JSON.stringify({ cars: sv.cars, pets: sv.pets, pet: sv.pet, names: sv.names, time: sv.time, st: sv.st, best: sv.best || {}, eb: sv.eb || {}, clears: sv.clears || [] }));
    db.cmTop ||= []; db.cmFame ||= []; // 54: TOP 10 · 명예의 전당 ({ course, pid | old, nick, tag, … })
    const cmGrant = (extra) => { // 53: 업적 (서버 pingpong__cm_ach)
      p.ach ||= {}; const fresh = [];
      for (const id of [...extra, ...CM.cmSaveAch(sv)]) if (ACH[id] && !p.ach[id]) { p.ach[id] = new Date(now).toISOString(); p.coins = (p.coins || 0) + REWARD[ACH[id].grade]; achItems(p, id); fresh.push({ id, coins: REWARD[ACH[id].grade] }); }
      return fresh;
    };
    if (!p) out = { status: 'no_session' };
    else if (fn === 'pingpong_commute_linked') out = { status: 'ok', linked: Object.values(db.cmMoves || {}).some((x) => x.pid === p.id) }; // 170
    else if (fn === 'pingpong_commute_me') out = { status: 'ok', day_coins: used, day_max: null, player: pj(p), save: save() };
    else if (fn === 'pingpong_commute_start') {
      if (!CM.CM_COURSES.includes(a.p_course) || !CM.CM_MODES.includes(a.p_mode) || !CM.CM_CARS.includes(a.p_car)) out = { status: 'bad' };
      else if (a.p_course === 'gaiden' && a.p_mode !== 'endless') out = { status: 'bad' }; // 75: 네온 출근길은 무한모드만
      else if (a.p_course === 'gaiden' && !CM.cmNeonOpen(sv.clears)) out = { status: 'locked' };   // 178: 출근길을 클리어해야
      else if (!sv.cars.includes(a.p_car)) out = { status: 'not_owned' };
      else {
        db.cmRuns ||= {};
        for (const r of Object.values(db.cmRuns)) if (r.pid === p.id && !r.fin) r.dropped = true; // 한 번에 한 판만
        const id = Math.random().toString(36).slice(2) + now.toString(36);
        db.cmRuns[id] = { id, pid: p.id, course: a.p_course, mode: a.p_mode, car: a.p_car, pet: sv.pets.includes(a.p_pet) ? a.p_pet : null, at: now };
        const mine = Object.values(db.cmRuns).filter((r) => r.pid === p.id).sort((x, y) => y.at - x.at);
        for (const r of mine.slice(300)) delete db.cmRuns[r.id];
        out = { status: 'ok', run: id };
      }
    } else if (fn === 'pingpong_commute_finish') {
      const r = db.cmRuns?.[a.p_run];
      if (!r || r.pid !== p.id || r.dropped) out = { status: 'none' };
      else if (r.fin) out = { status: 'done', secs: r.secs, coins: r.coins, car_bonus_pct: 0, car_coins: 0, car_parts: 0, player: pj(p), save: save(), new: [] };
      else {
        const s = Math.floor(Math.min(Math.max(+a.p_secs || 0, 0), (now - r.at) / 1000 + CM.CM_SLACK, 3600) * 10) / 10;
        const why = CM.cmDoubt(r.course, s, a.p_stat); // 181 보류: 버린 판으로 두면 순위·미션이 안 셈
        if (why) { Object.assign(r, { fin: now, secs: s, coins: 0, dropped: true, held: why }); out = { status: 'held', secs: s, coins: 0, course: r.course, mode: r.mode, new: [], player: pj(p), save: save() }; }
        else {
        const bp = boostAt(nowMs()) ? 150 : 0;
        const b0 = Math.floor(Math.round((r.mode === 'endless' ? s : Math.min(s, 60)) * 10) / 15);
        const cmBase = (r.car === 'roadster' || r.car === 'sleigh') ? Math.floor(b0 * 1.2) : b0;
        const cb = carupBonusPct(p, r.car); // 155
        const carCoin = carupCommuteCoinBonus(cmBase, cb);
        const raw = CM.cmCoins(s, r.car, r.mode, bp) + carCoin, give = raw;
        Object.assign(r, { fin: now, secs: s, coins: give });
        p.cmDay = today; p.cmDayCoins = used + give;
        p.coins = (p.coins || 0) + give;
        const carParts = carupGrantParts(p, carupCommuteParts(s, cb, r.mode === 'endless').total, 'commute', now); // 155
        const st = CM.cmRunStat(a.p_stat, s, r.car); // 52: 입양 조건 기록 (판마다 상한)
        sv.st.jumps += st.j; sv.st.slows += st.sl; sv.st.quotes = Math.min(sv.st.quotes + st.q, 999);
        if (r.course === 'evening' && r.mode === 'endless') sv.st.ee++;
        if (r.course === 'morning' && s >= 60) sv.st.mclear = true;
        if (r.pet && sv.pets.includes(r.pet)) sv.time[r.pet] = Math.round(((sv.time[r.pet] || 0) + (r.mode === 'endless' ? s : Math.min(s, 60))) * 10) / 10;
        // 53: 판 수 · 처음 클리어 · 무한 최고 기록 · 업적
        sv.clears ||= []; sv.eb ||= {}; sv.runs = (sv.runs || 0) + 1;
        const firstClear = s >= 60 && !sv.clears.includes(r.course), prev = sv.eb[r.course] || 0, rec = r.mode === 'endless' && s >= 60 && s > prev;
        if (firstClear) sv.clears.push(r.course);
        if (rec) sv.eb[r.course] = s;
        // 54·180: 최고 기록 · 순위(60초 전 = cmTop, 60초부터 = cmFame, 닉네임으로 저절로)
        sv.best ||= {};
        if (Math.min(s, 60) > (sv.best[r.course] || 0)) sv.best[r.course] = Math.min(s, 60);
        let topNew = false, fameUp = false;
        if (CM.cmTopRun(s)) {
          const t = db.cmTop.find((x) => x.course === r.course && x.pid === p.id);
          if (!t) { db.cmTop.push({ course: r.course, pid: p.id, secs: s, car: r.car, at: now }); topNew = true; }
          else if (t.secs < s) { Object.assign(t, { secs: s, car: r.car, at: now }); topNew = true; }
        }
        if (s >= 60) {
          const fm = db.cmFame.find((x) => x.course === r.course && x.pid === p.id), eb = r.mode === 'endless' ? s : null;
          if (!fm) { db.cmFame.push({ course: r.course, pid: p.id, name: p.nick, car: r.car, clearedAt: now, eb, ebAt: eb && now }); fameUp = true; }
          else if (eb && (fm.eb || 0) < eb) { Object.assign(fm, { eb, ebAt: now, car: r.car }); fameUp = true; }
        }
        const fresh = cmGrant(CM.cmRunAch(s, r.mode, r.course));
        out = { status: 'ok', secs: s, coins: give, raw, day_coins: used + give, day_max: null, capped: false,
          car_bonus_pct: cb, car_coins: carCoin, car_parts: carParts,
          course: r.course, mode: r.mode, first_clear: firstClear, rec, prev, top_new: topNew, fame_up: fameUp, new: fresh, player: pj(p), save: save() };
        }
      }
    } else if (fn === 'pingpong_commute_story_me') out = { status: 'ok', ends: [...(p.storyEnds || [])] }; // 152 ❄️ 마지막 퇴근길
    else if (fn === 'pingpong_commute_story_start') {
      p.storyRun = { id: Math.random().toString(36).slice(2) + now.toString(36), at: now };
      out = { status: 'ok', run: p.storyRun.id };
    } else if (fn === 'pingpong_commute_story_finish') {
      const r = p.storyRun, n = a.p_ending;
      if (![1, 2, 3, 4].includes(n) || !(a.p_hits >= 0)) out = { status: 'bad' };
      else if (!r || r.id !== a.p_run) out = { status: 'none' };
      else if (r.fin) out = { status: 'done', ending: r.fin, coins: r.coins, ends: [...p.storyEnds], new: [], player: pj(p) };
      else if (now - r.at < CM.CM_STORY_MIN * 1000) out = { status: 'short' };
      else {
        p.storyEnds ||= [];
        const first = !p.storyEnds.includes(n);
        if (first) { p.storyEnds.push(n); p.storyEnds.sort(); p.coins = (p.coins || 0) + CM.CM_STORY_COIN; }
        Object.assign(r, { fin: n, coins: first ? CM.CM_STORY_COIN : 0 });
        const fresh = cmGrant(CM.cmStoryAch(n, a.p_hits, p.storyEnds));
        out = { status: 'ok', ending: n, first, coins: r.coins, ends: [...p.storyEnds], new: fresh, player: pj(p) };
      }
    } else if (fn === 'pingpong_commute_buy_car') { // 180 차 정가
      const price = CM.CM_CAR_PRICE[a.p_car];
      if (!price) out = { status: 'bad' };
      else if (sv.cars.includes(a.p_car)) out = { status: 'owned', player: pj(p), save: save() };
      else if ((p.coins || 0) < price) out = { status: 'coins', price, player: pj(p), save: save() };
      else { p.coins -= price; sv.cars.push(a.p_car); const ach = cmGrant([]); out = { status: 'ok', car: a.p_car, price, ach, player: pj(p), save: save() }; }
    } else if (fn === 'pingpong_commute_adopt') {
      const price = CM.cmPetPrice(sv.st, a.p_pet, sv, SEASON_XMAS);
      if (price == null) out = { status: 'bad' };
      else if (sv.pets.includes(a.p_pet)) out = { status: 'owned', player: pj(p), save: save() };
      else if ((p.coins || 0) < price) out = { status: 'coins', price, player: pj(p), save: save() };
      else { p.coins -= price; sv.pets.push(a.p_pet); sv.pet = a.p_pet; const ach = cmGrant([]); out = { status: 'ok', pet: a.p_pet, price, ach, player: pj(p), save: save() }; }
    } else if (fn === 'pingpong_commute_pet') {
      if (a.p_pet != null && !sv.pets.includes(a.p_pet)) out = { status: 'not_owned', save: save() };
      else if (a.p_do === 'ride') { sv.pet = a.p_pet ?? null; out = { status: 'ok', save: save() }; }
      else if (a.p_do === 'name' && a.p_pet) {
        const nm = CM.cmCleanName(a.p_name);
        if (nm.length < 2) out = { status: 'bad_name', save: save() };
        else { sv.names[a.p_pet] = nm; out = { status: 'ok', save: save() }; }
      } else out = { status: 'bad' };
    } else if (fn === 'pingpong_commute_move') { // 55·56 📦 이사 링크 (2-5): 옛 09시 데이터 합치기 · 옛 랭킹 줄 잇기
      const dev = String(a.p_data?.d || '').toLowerCase();
      db.cmMoves ||= {};
      // 56: 계정 하나에 기기 3대까지 · 같은 기기는 같은 계정으로 다시 옮기기 가능 · 기기 하나는 계정 하나에만
      const usedBy = db.cmMoves[dev], again = !!usedBy && usedBy.pid === p.id, nDev = Object.values(db.cmMoves).filter((x) => x.pid === p.id).length;
      if (!['peek', 'go'].includes(a.p_do) || !CM.cmDevOk(dev)) out = { status: 'bad' };
      else if (usedBy && !again) out = { status: 'used', at: new Date(usedBy.at).toISOString() };
      else if (!again && nDev >= CM.CM_MOVE_DEVICES) out = { status: 'full', devices: nDev };
      else {
        const m = CM.cmMoveClean(a.p_data);
        // 56 💰 옛 크레딧 반값 (옛 서버 크레딧은 db.cmOldCr[기기 ID] — 로컬에선 시험할 때 직접 넣음)
        db.cmOldCr ||= {};
        const srv = db.cmOldCr[dev] ?? null, devPaid = again ? usedBy.coins || 0 : 0;
        const acctPaid = Object.values(db.cmMoves).filter((x) => x.pid === p.id).reduce((t, x) => t + (x.coins || 0), 0);
        const give = CM.cmMoveCoins(m.cr, srv, devPaid, acctPaid);
        const credit = (paid) => ({ give, link: m.cr, srv, paid, max: CM.CM_MOVE_COIN_MAX });
        const oldTop = db.cmTop.filter((x) => x.dev === dev), oldFame = db.cmFame.filter((x) => x.dev === dev);
        if (a.p_do === 'peek') out = { status: 'ok', data: m, again, devices: nDev, credit: credit(acctPaid), top: oldTop.length, fame: oldFame.length };
        else {
          sv.cars.push(...m.cars.filter((x) => !sv.cars.includes(x)));
          sv.pets.push(...m.pets.filter((x) => !sv.pets.includes(x)));
          sv.names = { ...m.names, ...sv.names };
          for (const [k, t] of Object.entries(m.time)) sv.time[k] = Math.max(t, sv.time[k] || 0);
          sv.best ||= {}; sv.eb ||= {}; sv.clears ||= [];
          for (const [k, t] of Object.entries(m.best)) sv.best[k] = Math.max(t, sv.best[k] || 0);
          for (const [k, t] of Object.entries(m.eb)) sv.eb[k] = Math.max(t, sv.eb[k] || 0);
          for (const c of m.clears) if (!sv.clears.includes(c)) sv.clears.push(c);
          sv.runs = Math.max(sv.runs || 0, m.st.runs);
          for (const k of ['jumps', 'quotes', 'slows', 'ee']) sv.st[k] = Math.max(sv.st[k], m.st[k]);
          sv.st.mclear ||= sv.clears.includes('morning');
          for (const o of oldTop) { // 같은 코스에 둘이면 더 좋은 쪽만
            const t = db.cmTop.find((x) => x.course === o.course && x.pid === p.id);
            if (!t) Object.assign(o, { pid: p.id, dev: null, nick: null, tag: null });
            else { if (o.secs > t.secs) Object.assign(t, { secs: o.secs, car: o.car, at: o.at }); db.cmTop.splice(db.cmTop.indexOf(o), 1); }
          }
          for (const o of oldFame) {
            const f = db.cmFame.find((x) => x.course === o.course && x.pid === p.id);
            if (!f) Object.assign(o, { pid: p.id, dev: null, nick: null, tag: null });
            else {
              const better = (o.eb || 0) > (f.eb || 0);
              Object.assign(f, { name: o.name, clearedAt: Math.min(f.clearedAt, o.clearedAt) }, better ? { eb: o.eb, ebAt: o.ebAt, car: o.car } : {});
              db.cmFame.splice(db.cmFame.indexOf(o), 1);
            }
            if (!sv.clears.includes(o.course)) { sv.clears.push(o.course); sv.best[o.course] = 60; if (o.course === 'morning') sv.st.mclear = true; }
          }
          db.cmMoves[dev] = { pid: p.id, at: now, data: m, coins: devPaid + give };
          p.coins = (p.coins || 0) + give;
          out = { status: 'ok', again, devices: nDev + (again ? 0 : 1), credit: credit(acctPaid + give), top: oldTop.length, fame: oldFame.length, ach: cmGrant([]), player: pj(p), save: save() };
        }
      }
    } else out = { status: 'bad' };
  } else if (fn === 'pingpong_ai_start') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else { p.aiAt = now; out = { status: 'ok' }; }
  } else if (fn === 'pingpong_ai_rally') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const allowed = p.aiAt ? Math.floor((now - p.aiAt) / 1200) + 1 : 0; // 32: 1.2초에 1번
      const hits = Math.min(Math.max(a.p_hits | 0, 0), allowed, 9999); // 118: 랠리 한 번 최대 9999
      const total = (p.aiRem || 0) + hits;
      p.best = Math.min(Math.max(p.best || 0, hits), (p.best || 0) + 500); // 118: 1회 호출당 +500까지 (서버와 같게, 86: +100)
      const got = Math.floor(total / AI_HITS_PER_COIN);
      p.aiRem = total % AI_HITS_PER_COIN;
      p.aiAt = now;
      // 24: '꿀잠' 세트 = 혼자 하기 코인 +15% (완전 +30%) / '휴가 중' = 쉬는 시간 +75% (완전 +100%)
      const st = setOf(p.equip);
      const sb = (st?.set.kind === 'ai' || st?.set.kind === 'coin') && got > 0 ? Math.ceil((got * setAmount(st.set, st.full)) / 100) : 0; // 114: 휴가 중도
      const bst = boostAt(nowMs());
      const brkPct = bst ? bst.pct : 50;
      const brk = got > 0 && (bst || breakBonusAt(nowMs())) ? // 12/14: 쉬는 시간 +50% 폐기(SQL 113)
        Math.ceil((got * brkPct) / 100) : 0; // 19: 쉬는 시간 +50% · 107: 더하기
      const today = koreaDay(now), used = p.aiDay === today ? p.aiDayCoins || 0 : 0;
      const fp = foodAt(p, 'ai', now), fb = got > 0 && fp ? Math.ceil((got * fp) / 100) : 0; // 49 🥤·🥫 · 107: 더하기
      const raw = got + sb + brk + fb, give = raw;
      p.aiDay = today; p.aiDayCoins = used + give;
      p.coins = (p.coins || 0) + give;
      out = { status: 'ok', coins: give, bonus: give < raw ? 0 : brk, bonus_pct: brkPct, set: sb && give === raw ? setLabel(st.set, st.full) : null, set_coins: give === raw ? sb : 0,
        food: fb > 0 && give === raw ? p.food : null, food_coins: give === raw ? fb : 0, food_pct: fp,
        day_coins: used + give, day_max: null, capped: false, npc: npcRally(p, hits), player: pj(p) };
    }
  } else if (fn === 'pingpong_kimch_rally') { // 185 챌린지 랠리 → 김제빵 부탁 (코인·기록 없음)
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const hits = Math.min(Math.max(a.p_hits | 0, 0), p.aiAt ? Math.floor((now - p.aiAt) / 1200) + 1 : 0, 9999);
      p.aiAt = now; out = { status: 'ok', npc: hits > 0 ? npcRally(p, hits) : null };
    }
  } else if (fn === 'pingpong_kimch') { // 183 🍞 김제빵을 이겨라 — SQL과 같은 규칙
    const p = me(), n = a.p_n, act = a.p_act;
    if (!p) out = { status: 'no_session' };
    else if (!['me', 'start', 'win', 'lesson'].includes(act) || !Number.isInteger(n) || (act === 'lesson' && !(n >= 1 && n <= 4)) || ((act === 'start' || act === 'win') && !(n >= 1 && n <= 10))) out = { status: 'bad' };
    else {
      const K = (p.kimch ||= { stage: 0, lessons: 0, cur: null, at: 0 }); let c = 0, title = null, bad = '';
      if (act === 'lesson') { if (!(K.lessons & (1 << (n - 1)))) c = 20; K.lessons |= 1 << (n - 1); }
      else if (act !== 'me' && n > K.stage + 1) bad = 'locked';
      else if (act === 'start') { K.cur = n; K.at = now; }
      else if (act === 'win') {
        if (K.cur !== n) bad = 'not_started'; else if (K.at > now - 15000) bad = 'fast';
        else {
          if (n === K.stage + 1) { c = [60, 60, 100, 100, 140, 140, 200, 200, 300, 400][n - 1]; K.stage = n; if (n === 10) { (p.ach ||= {}).kim_door ||= new Date(now).toISOString(); title = 'kim_door'; } }
          K.cur = null; K.at = 0;
        }
      }
      if (c) p.coins = (p.coins || 0) + c;
      out = bad ? { status: bad } : { status: 'ok', stage: K.stage, lessons: K.lessons, got: { coins: c, title }, player: pj(p) };
    }
  } else if (fn === 'pingpong_stealth') { // 191 📦 쉿, 낚시 금지 — SQL과 같은 규칙
    const p = me(), act = a.p_act, key = String(a.p_key || ''), n = a.p_n, star = a.p_star, ep = /^s([1-9]|10)$/.test(key) ? +key.slice(1) : 0;
    if (!p) out = { status: 'no_session' };
    else if (!['me', 'start', 'win'].includes(act)) out = { status: 'bad' };
    else {
      const K = (p.stealth ||= { stars: [], orders: [], fish: {}, jobs: 0, best: 0, cur: null, run: [], at: 0 }), o = !ep && Object.hasOwn(SR.ORDERS, key) ? SR.ORDERS[key] : null, need = (ep ? SR.EPISODES[ep - 1] : o)?.job === 'give' ? 0 : (ep ? SR.EPISODES[ep - 1] : o)?.need || 1;
      let c = 0, title = null, item = null, bad = ''; if (K.stars.length >= 10 && K.orders.length !== 3) K.orders = SR.dealOrders();
      if (act !== 'me') {
        if (!ep && !o) bad = 'bad'; else if (ep ? ep > K.stars.length + 1 : K.stars.length < 10 || !K.orders.includes(key)) bad = 'locked';
        else if (act === 'start') { K.pend = SR.nextRun(K.pend, K.run.length === 5 && K.at ? Math.min(Math.max(n || 0, 0), 5, Math.floor((now - K.at) / 5000)) : 0); Object.assign(K, { cur: key, at: now, run: ep === 9 ? SR.rollRun(true) : need ? [...K.pend] : [] }); } // 196
        else if (!(star >= 1 && star <= 3) || !(n >= need && n <= K.run.length)) bad = 'bad'; else if (K.cur !== key || !K.at) bad = 'not_started'; else if (now < K.at + (8 + 5 * n) * 1000) bad = 'fast';
        else {
          const got = K.run.slice(0, n); for (const k of got) K.fish[k] = (K.fish[k] || 0) + 1;
          if (ep && ep === K.stars.length + 1) { c = SR.STORY_COINS[ep - 1]; K.stars.push(star); if (ep === 5 || ep === 10) (p.ach ||= {})[title = 'stealth' + ep] ||= new Date(now).toISOString(); if (ep === 10) { item = 'head_stealth_box'; p.owned ||= []; if (!p.owned.includes(item)) p.owned.push(item); K.orders = SR.dealOrders(); } }
          else if (ep) K.stars[ep - 1] = Math.max(K.stars[ep - 1], star); else { c = SR.payOf(o, got.map((k) => SR.FISH[k].big || 0), star); K.orders = SR.dealOrders(K.orders, key); K.jobs++; K.best = Math.max(K.best, c); }
          if (K.run.length === 5) K.pend = SR.nextRun(K.pend, n); K.cur = null; K.run = []; K.at = 0;
        }
      }
      if (c) p.coins = (p.coins || 0) + c;
      out = bad ? { status: bad } : { status: 'ok', stars: K.stars, orders: K.orders, fish: K.fish, jobs: K.jobs, best: K.best, gold: K.stars.reduce((x, y) => x + y, 0) === 30, run: act === 'start' ? K.run : null, keep: true, got: { coins: c, title, item }, player: pj(p) };
    }
  } else if (fn === 'pingpong_npc_did') { // 163 🏔️ 마을 셋: 화면이 알려 준 일 (너무 빠르면 거절)
    const p = me(), id = Object.hasOwn(NPC_DID_OF, a.p_kind) ? NPC_DID_OF[a.p_kind] : null, r = id && p?.npc?.[id];
    if (!p) out = { status: 'no_session' }; else if (!id || !Number.isInteger(a.p_n)) out = { status: 'bad' }; else if (!r) out = { status: 'skip' };
    else { const x = didCount(id, r, a.p_kind, a.p_n, now); out = x.status === 'ok' ? { ...x, id, step: r.step, n: r.n, goal: npcGoal(id, r.step), got: r.got || [] } : x; }
  } else if (/^pingpong_npc_(me|meet|take|claim|party)$/.test(fn)) { // 159·161 🧭 숨은 단골들 (npc.md) — SQL과 같은 규칙
    const p = me(), id = a.p_npc, act = fn.slice(13);
    if (!p) out = { status: 'no_session' };
    else {
      const N = (p.npc ||= {}); let got = null, bad = '';
      const evalLate = () => { const r = N.late; if (r?.at && r.step < 5) r.n = runCount(r.step, r.n, Object.values(db.cmRuns || {}).filter((x) => x.pid === p.id && x.fin && !x.dropped && x.at >= r.at)); };
      const evalMore = () => { // 161
        const f = N.angler, c = N.butler;
        if (f?.at && f.step < 5) { const L = (db.fishLog || []).filter((x) => x.pid === p.id && x.at >= f.at).map((x) => ({ grade: FR.CATCH[x.id]?.grade, s: x.s ?? x.cm })); f.n = fishCount(f.step, f.n, L); f.big = f.step === 4 ? L.filter((x) => x.s >= NPC_BIG).length : null; }
        { const s = N.star; if (s?.at && s.step === 4) s.n = starCount(s.n, Object.entries(N).filter(([k, x]) => k !== 'star' && x.step >= 5).length); } // 163
        if (c?.at && c.step < 5) c.n = catCount(c.step, c.n, Object.values(p.cats || {}).map((x) => ({ pts: x.pts, touch: x.touchAt || 0 })), c.at);
      };
      evalLate(); evalMore();
      const r = Object.hasOwn(N, id) ? N[id] : null;
      if (act === 'party') { // 164 🎉 겨울 잔치·완전 정복
        const E = Object.hasOwn(NPC_PARTIES, a.p_kind) ? NPC_PARTIES[a.p_kind] : null;
        if (!E) bad = 'bad'; else if (allStep(N, NPC_OPEN, E.step) < NPC_OPEN.length) bad = 'not_yet'; else if (p.npcParty?.[E.id]) bad = 'already';
        else { (p.npcParty ||= {})[E.id] = 1; p.free = (p.free ?? 50) + E.free; const title = 'npc_' + E.id; p.ach ||= {}; p.ach[title] ||= new Date(now).toISOString(); got = { npc: E.id, step: E.step, coins: 0, free: E.free, title }; }
      } else if (act === 'meet') {
        if (!NPC_OPEN.includes(id)) bad = 'bad';
        else if (!r) { N[id] = { found: now, step: 0, at: 0, n: 0 }; if (NPC[id].hidden) { p.coins = (p.coins || 0) + NPC_FOUND.coins; got = { npc: id, step: 0, coins: NPC_FOUND.coins, free: 0 }; } }
      } else if (act !== 'me' && !r) bad = 'not_found';
      else if (act === 'take') { if (!r.at && r.step < 5) Object.assign(r, { at: now, n: 0, big: null }); evalMore(); }
      else if (act === 'claim') {
        if (!r.at || r.step >= 5 || r.n < npcGoal(id, r.step)) bad = 'not_yet';
        else {
          const w = NPC_REWARDS[r.step], item = w.item === 'head' || w.item === 'body' ? `${w.item}_npc_${id}` : null, title = w.item === 'title' ? 'npc_' + id : null;
          p.coins = (p.coins || 0) + w.coins; p.free = (p.free ?? 50) + (w.free || 0);
          if (item) { p.owned ||= []; if (!p.owned.includes(item)) p.owned.push(item); }
          if (title) { p.ach ||= {}; p.ach[title] ||= new Date(now).toISOString(); }
          Object.assign(r, { step: r.step + 1, at: 0, n: 0, big: null });
          got = { npc: id, step: r.step, coins: w.coins, free: w.free || 0, item, title };
        }
      }
      out = bad ? { status: bad } : { status: 'ok', open: NPC_OPEN, party: { party: !!p.npcParty?.party, master: !!p.npcParty?.master }, npc: Object.entries(N).map(([k, x]) => ({ id: k, step: x.step, on: !!x.at, n: x.n, goal: npcGoal(k, x.step), big: x.big ?? null, got: x.at && x.did >= x.at ? x.got || [] : [] })), ...(got ? { got } : {}), player: pj(p) };
    }
  } else if (fn === 'local_test_coins') {
    const p = me();
    if (p) p.coins = (p.coins || 0) + (a.p_n | 0);
    out = p ? shopOut(p) : { status: 'no_session' };
  } else if (fn === 'local_test_sale') { // 시험용: 아이템 하나 판매 켜기/끄기 (진짜 서버는 관리자 화면 🏷️ 아이템 탭, 98)
    db.saleOff = a.p_on ? db.saleOff.filter((x) => x !== a.p_item) : [...new Set([...db.saleOff, a.p_item])];
    out = { status: 'ok', off: db.saleOff };
  } else if (fn === 'local_test_titles') { // 시험용: 🎨 시리즈 칭호 모두 (코인 없음)
    const p = me();
    if (p) { p.ach ||= {}; for (const x of Object.values(ACH)) if (seriesTitle(x.title)) p.ach[x.id] ||= new Date().toISOString(); }
    out = p ? { status: 'ok', player: pj(p), got: Object.entries(p.ach).map(([id, at]) => ({ id, at })), new: [] } : { status: 'no_session' };
  } else if (fn === 'local_test_emotes') { // 시험용: 감정표현 모두 (진짜 서버는 운영자 SQL, 67 맨 아래)
    const p = me();
    if (p) { p.owned ||= []; for (const it of ITEMS) if (it.cat === 'emote' && !p.owned.includes(it.id)) p.owned.push(it.id); }
    out = p ? shopOut(p) : { status: 'no_session' };
  } else if (fn === 'pingpong_equip_emotes') { // 67: 4칸, 가진 감정표현만, 같은 것 두 번 X, 다 비우면 emote 지움
    const p = me(), list = a.p_items;
    if (!p) out = { status: 'no_session' };
    else if (!Array.isArray(list) || list.length > EMOTE_SLOTS) out = { status: 'bad' };
    else {
      const arr = Array.from({ length: EMOTE_SLOTS }, (_, i) => list[i] ?? null), ids = arr.filter(Boolean);
      if (new Set(ids).size !== ids.length) out = { status: 'bad' };
      else if (ids.some((id) => !(p.owned || []).includes(id) || ITEM[id]?.cat !== 'emote')) out = { status: 'not_owned' };
      else { p.equip = { ...p.equip }; if (ids.length) p.equip.emote = arr; else delete p.equip.emote; out = shopOut(p); }
    }
  } else if (fn === 'pingpong_shop') {
    const p = me();
    out = p ? shopOut(p) : { status: 'no_session' };
  } else if (fn === 'pingpong_gacha') {
    const p = me();
    if (p && db.shopClosed && !(db.shopTesters || []).includes(p.id)) { out = { status: 'shop_closed' }; save(); return out; } // 96 🚨 상점 닫기 (120: 테스트 계정 db.shopTesters는 예외)
    const cost = GACHA_PRICE[a.p_count];
    if (!p) out = { status: 'no_session' };
    else if (!cost || !['char', 'arena', 'xmas'].includes(a.p_pool)) out = { status: 'bad' };
    else if (!ITEMS.some((i) => i.pool === a.p_pool && localSale(i))) out = { status: 'empty' };
    else if (!localPoolOpen(a.p_pool)) out = { status: 'closed' }; // 일반 아이템이 들어오기 전엔 잠시 닫힘 (16_gacha_open.sql)
    else if ((p.free ?? 50) < a.p_count && (p.coins || 0) < cost) out = { status: 'no_coins' };
    else {
      // 무료 뽑기(25): 남은 무료 횟수가 뽑을 횟수만큼 있으면 코인 대신
      const useFree = (p.free ?? 50) >= a.p_count;
      p.free = (p.free ?? 50) - (useFree ? a.p_count : 0);
      p.owned ||= [];
      const key = a.p_pool === 'char' ? 'pityChar' : a.p_pool === 'arena' ? 'pityArena' : 'pityXmas';
      const pityMax = poolPity(a.p_pool);
      let pity = p[key] || 0;
      const results = [];
      for (let i = 0; i < a.p_count; i++) {
        const r = Math.random();
        // 126: 신화 2% (일반에서) · 천장은 '전설 이상'(그때도 신화 2%) · 판매 중인 신화가 없으면 천장이면 전설, 아니면 일반
        // 131: 신화를 이미 가진 사람은 0.5% (줄어든 만큼 일반으로, 10연 도중에 나와도 다음부터)
        const M = p.owned.some((id) => gachaMyth(ITEM[id])) ? 0.005 : GRADES.myth.rate, L = GRADES.legend.rate;
        let g = r < M ? 'myth' : pity + 1 >= pityMax ? 'legend' : r < M + L ? 'legend' : r < M + L + GRADES.rare.rate ? 'rare' : 'common';
        if (g === 'myth' && !onSale(a.p_pool, 'myth').length) g = pity + 1 >= pityMax ? 'legend' : 'common';
        if (!onSale(a.p_pool, g).length) g = ['common', 'rare', 'legend'].find((x) => onSale(a.p_pool, x).length);
        const list = onSale(a.p_pool, g);
        const it = list[Math.floor(Math.random() * list.length)].id;
        pity = isHigh(g) ? 0 : pity + 1;
        const dup = p.owned.includes(it);
        if (!dup) p.owned.push(it);
        const got = dup ? GRADES[g].dup : 0;
        p.pieces = (p.pieces || 0) + got;
        results.push({ item: it, grade: g, dup, pieces: got });
      }
      p[key] = pity;
      if (!useFree) p.coins -= cost;
      p.achN ||= {};
      p.achN.gacha = (p.achN.gacha || 0) + a.p_count;
      out = shopOut(p, { results, used_free: useFree });
    }
  } else if (fn === 'pingpong_buy') {
    const p = me();
    if (p && db.shopClosed && !(db.shopTesters || []).includes(p.id)) { out = { status: 'shop_closed' }; save(); return out; } // 96 🚨 상점 닫기 (120: 테스트 계정 db.shopTesters는 예외)
    const it = ITEM[a.p_item];
    if (!p) out = { status: 'no_session' };
    else if (it?.kimch) { // 198 🌑 김제빵 차림: 그 단계를 깬 사람만 · 코인만
      if (a.p_pay !== 'coins') out = { status: 'bad' };
      else if ((p.kimch?.stage || 0) < it.kimch) out = { status: 'locked' };
      else if ((p.owned ||= []).includes(it.id)) out = { status: 'owned' };
      else if ((p.coins || 0) < it.price) out = { status: 'no_coins' };
      else { p.coins -= it.price; p.owned.push(it.id); out = shopOut(p); }
    }
    else if (!it || !localSale(it) || !['coins', 'pieces'].includes(a.p_pay)) out = { status: 'bad' }; // 서버: on_sale인 것만 (98 판매 중지 포함)
    else if ((p.owned ||= []).includes(it.id)) out = { status: 'owned' };
    else if (it.gear && !gearState(it.gear, gearProg(p, db)).open) out = { status: 'locked' }; // 165 🎣
    else {
      const field = a.p_pay, cost = a.p_pay === 'coins' ? GRADES[it.grade].buy : GRADES[it.grade].pieces;
      if ((p[field] || 0) < cost) out = { status: a.p_pay === 'coins' ? 'no_coins' : 'no_pieces' };
      else { p[field] -= cost; p.owned.push(it.id); out = shopOut(p); }
    }
  } else if (fn === 'pingpong_equip') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else if (a.p_item == null) { p.equip = { ...p.equip }; delete p.equip[a.p_cat]; out = shopOut(p); }
    else if (!(p.owned || []).includes(a.p_item) || ITEM[a.p_item]?.cat !== a.p_cat) out = { status: 'not_owned' };
    else { p.equip = { ...p.equip, [a.p_cat]: a.p_item }; out = shopOut(p); }
  } else if (fn === 'pingpong_home_get' || fn === 'pingpong_home_buy') { // 122 🏢 집 사기: 가격은 크기로(서버와 같게) · 한 채만(이사) · 상점 닫기면 못 삼
    const p = me(), H = ['1-A', '1-B', '1-C', '2-A', '2-B', '2-C', '3-A', '3-B'], PRICE = { 1: 2980, 2: 6980, 3: 14980 };
    const price = H.includes(a.p_house) ? PRICE[a.p_house[0]] : null;
    if (!p) out = { status: 'no_session' };
    else if (fn === 'pingpong_home_get') out = { status: 'ok', house: p.house || null, moves: p.houseMoves || 0, layout: p.homeLayout || [], lver: p.homeLver || 0, deco: p.homeDeco || [], car: p.homeCar || 'roadster', cats: p.homeCats || (p.homeCat ? [p.homeCat] : []), win: p.homeWin || null, wyaw: p.homeWyaw || 0, ...homeLot(db, p) };
    else if (!price) out = { status: 'bad' };
    else if (db.shopClosed && !(db.shopTesters || []).includes(p.id)) out = { status: 'shop_closed' };
    else if (p.house === a.p_house) out = { status: 'same', house: p.house };
    else if ((p.coins || 0) < price) out = { status: 'coins', price, coins: p.coins || 0 };
    else {
      const old = p.house || null;
      p.coins -= price; p.house = a.p_house; if (old) { p.houseMoves = (p.houseMoves || 0) + 1; p.homeLayout = []; p.homeDeco = []; p.homeLver = (p.homeLver || 0) + 1; } // 124: 이사하면 놓은 가구 비움 · 135: 벽지·바닥도
      out = { status: 'ok', house: p.house, coins: p.coins, price, moved_from: old };
    }
  } else if (fn === 'pingpong_home_village') { // 150 🏘️ 그 동에 사는 사람들
    const P = Object.values(db.players || {}).filter((q) => q.house).map((q) => ({ ...homeLot(db, q), house: q.house, nick: q.nick }));
    out = Number.isInteger(a.p_dong) && a.p_dong > 0 ? { status: 'ok', dong: a.p_dong, dongs: Math.max(1, ...P.map((q) => q.dong)), homes: P.filter((q) => q.dong === a.p_dong).map(({ lot, house, nick }) => ({ lot, house, nick })) } : { status: 'bad' };
  } else if (fn === 'pingpong_home_save') { // 124 ✏️ 꾸미기 저장: 집 있어야 · 40개까지 · 가진 개수 안 · 집 바닥 네모 안(0.25m 단위 정수) · 모르는 칸 버림
    const p = me(), L = a.p_layout, MAX = 40, FURN = Object.keys(HOME_FURN_PRICE); // 136: 새 가구도 · 묶음(starter·set_*)은 못 놓음
    const BOX = { '1-A': [-10, -9, 10, 9], '1-B': [-10, -10, 10, 10], '1-C': [-10, -9, 14, 9], '2-A': [-20, -10, 20, 10], '2-B': [-16, -16, 12, 14], '2-C': [-20, -10, 20, 10], '3-A': [-20, -14, 20, 14], '3-B': [-26, -14, 26, 14] };
    const int = (v) => typeof v === 'number' && Number.isInteger(v);
    if (!p) out = { status: 'no_session' };
    else if (!Array.isArray(L) || JSON.stringify(L).length > 8000) out = { status: 'bad' };
    else if (!p.house) out = { status: 'no_house' };
    else if (L.length > MAX) out = { status: 'too_many', max: MAX };
    else {
      const b = BOX[p.house], need = {}, clean = [];
      for (const e of L) {
        const r = e?.r ?? 0;
        if (!e || !FURN.includes(e.f) || !int(e.x) || !int(e.z) || !int(r) || r < 0 || r > 3 || e.x < b[0] || e.x > b[2] || e.z < b[1] || e.z > b[3]) { out = { status: 'bad' }; break; }
        need[e.f] = (need[e.f] || 0) + 1;
        const row = { f: e.f, x: e.x, z: e.z, r, t: e.t === 1 ? 1 : 0 };
        if (e.f === 'paddleRack' && e.p != null) { // 137 🏓 벽걸이: 탁구채 3칸 · 가진 것만(빨강은 누구나)
          if (!Array.isArray(e.p) || e.p.length > 3 || e.p.some((q) => q !== null && (typeof q !== 'string' || !q.startsWith('paddle_') || q.length > 40))) { out = { status: 'bad' }; break; }
          const lackP = e.p.find((q) => q && q !== 'paddle_red' && !(p.owned || []).includes(q));
          if (lackP) { out = { status: 'not_owned', f: lackP }; break; }
          row.p = e.p.slice();
        }
        if (HOME_PHOTO_CAP[e.f] && e.p != null) { // 141 🐋 폴라로이드: 걸 귀항 사진(배 번호) · 액자 1 · 보드 5 · 내가 들고 돌아온 배만
          const UU = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
          if (!Array.isArray(e.p) || e.p.length > HOME_PHOTO_CAP[e.f] || e.p.some((q) => q !== null && (typeof q !== 'string' || !UU.test(q)))) { out = { status: 'bad' }; break; }
          if (e.p.some((q) => q && !Object.values(db.bfVoy?.[q]?.got?.[p.id] || {}).some((g) => g.home))) { out = { status: 'not_owned', f: 'photo' }; break; }
          row.p = e.p.slice();
        }
        if (HOME_TANK_CAP[e.f] && int(e.n) && e.n >= 1 && e.n <= 40 && !clean.some((c) => c.f === e.f && c.n === e.n)) row.n = e.n; // 138 🐟 수조 번호
        clean.push(row);
      }
      if (!out) for (const c of clean) if (HOME_TANK_CAP[c.f] && !c.n) { let i = 1; while (clean.some((d) => d.f === c.f && d.n === i)) i++; c.n = i; } // 번호 없으면 빈 번호
      if (!out) {
        const lack = Object.keys(need).find((f) => need[f] > (p.furn?.[f] || 0));
        if (lack) out = { status: 'not_owned', f: lack };
        else { p.homeLayout = clean; p.homeLver = (p.homeLver || 0) + 1; out = { status: 'ok', layout: clean, lver: p.homeLver }; }
      }
    }
  } else if (fn === 'pingpong_home_tank') { // 138 🐟 수조: 놓인 수조(종류·번호)에만 · 작은 3·큰 8 · 가방에서 −1 · 놓아주기 = 지움(코인 없음)
    const p = me(), wk0 = fishWeekStart(nowMs()); // 명패: top = 내 최고 기록 · wk = 이번 주에 잡았으면 이번 주 월척 순위
    const list = () => (p.homeFish || []).map((h) => ({ ...h, top: h.cm != null && h.cm >= (p.fishDex?.[h.f]?.best || 0),
      wk: h.cm != null && Date.parse(h.c) >= wk0 ? 1 + (db.fishLog || []).filter((l) => l.at >= wk0 && l.cm > h.cm).length : null }));
    if (!p) out = { status: 'no_session' };
    else if (a.p_op === 'list') out = { status: 'ok', fish: list() };
    else if (a.p_op === 'put') {
      const max = HOME_TANK_CAP[a.p_kind], o = a.p_id != null ? (p.fishOne || []).find((x) => x.i === a.p_id) : null;
      const f = o ? o.id : a.p_fish, q = o ? o.q : a.p_q; // 138: p_id = 가방 속 그 물고기 · 없으면 그 칸의 크기 모름 1마리
      p.fishBag ||= {};
      if (!max || !Number.isInteger(a.p_n) || (a.p_id == null && (!f || !Number.isInteger(q) || q < 0 || q > 3))) out = { status: 'bad' };
      else if (!p.house || !(p.homeLayout || []).some((e) => e.f === a.p_kind && e.n === a.p_n)) out = { status: 'no_tank' };
      else if ((p.homeFish || []).filter((h) => h.k === a.p_kind && h.n === a.p_n).length >= max) out = { status: 'full', max };
      else if ((a.p_id != null && !o) || bagHas(p, f, q) <= (o ? 0 : oneOf(p, f, q).length)) out = { status: 'no_fish', bag: bagList(p) };
      else {
        if (o) p.fishOne = p.fishOne.filter((x) => x !== o);
        bagTake(p, f, q, 1);
        p.homeFishId = (p.homeFishId || 0) + 1;
        (p.homeFish ||= []).push({ id: p.homeFishId, k: a.p_kind, n: a.p_n, f, q, cm: o?.cm ?? null, c: o ? new Date(o.at).toISOString() : null });
        out = { status: 'ok', fish: list(), bag: bagList(p) };
      }
    } else if (a.p_op === 'free') {
      const i = (p.homeFish || []).findIndex((h) => h.id === a.p_id);
      if (i < 0) out = { status: 'no_fish', fish: list() };
      else { p.homeFish.splice(i, 1); out = { status: 'ok', fish: list() }; }
    } else out = { status: 'bad' };
  } else if (fn === 'pingpong_home_car') { // 139·156 🚗 내 차: 09시 차 6대 중 · 가진 차만(로드스터는 누구나) · 집 없어도
    const p = me(), CARS = ['roadster', 'suv', 'light', 'drift', 'time', 'sleigh'];
    if (!p) out = { status: 'no_session' };
    else if (!CARS.includes(a.p_car)) out = { status: 'bad' };
    else if (a.p_car !== 'roadster' && !(p.cm?.cars || ['roadster']).includes(a.p_car)) out = { status: 'not_owned' };
    else { p.homeCar = a.p_car; out = { status: 'ok', car: a.p_car }; }
  } else if (fn === 'pingpong_home_win') { // 149 🌅 창밖: 가진 바깥 경기장(bg_*)만 · 없음(null) = 마을 · 구도 0~345 · 15°씩 · 집 있어야
    const p = me(), WINS = ['commute', 'evening', 'picnic', 'beach', 'snow'], w = a.p_win || null, y = a.p_yaw;
    if (!p) out = { status: 'no_session' };
    else if (!Number.isInteger(y) || y < 0 || y > 345 || y % 15 || (w && !WINS.includes(w))) out = { status: 'bad' };
    else if (!p.house) out = { status: 'no_house' };
    else if (w && !(p.owned || []).includes('bg_' + w)) out = { status: 'not_owned' };
    else { p.homeWin = w; p.homeWyaw = y; out = { status: 'ok', win: w, wyaw: y }; }
  } else if (fn === 'pingpong_home_cats') { // 144 🐱 우리 집 고양이들: ♥6(60점) 고양이 여러 마리 · 집 있어야 · p_on false = 빼기
    const p = me(), c = a.p_cat, on = a.p_on;
    if (!p) out = { status: 'no_session' };
    else if (!CR.CAT_IDS.includes(c) || typeof on !== 'boolean') out = { status: 'bad' };
    else if (!p.house) out = { status: 'no_house' };
    else if (on && (p.cats?.[c]?.pts || 0) < CR.PER_HEART * CR.HOME_CAT_HEART) out = { status: 'locked', need: CR.HOME_CAT_HEART };
    else {
      const L = (p.homeCats || (p.homeCat ? [p.homeCat] : [])).filter((x) => x !== c);
      if (on) L.push(c);
      p.homeCats = L; p.homeCat = null; out = { status: 'ok', cats: L };
    }
  } else if (fn === 'pingpong_home_deco') { // 135 🎨 방마다 벽지·바닥: 집 있어야 · 방 수 안 · w = w_*, f = f_* · 가진 것만 · 모르는 칸 버림
    const p = me(), D = a.p_deco, ROOMS = { '1-A': 1, '1-B': 1, '1-C': 2, '2-A': 2, '2-B': 2, '2-C': 2, '3-A': 3, '3-B': 3 };
    const SURF = ['w_cream', 'w_mint', 'w_sky', 'w_blush', 'w_stripe', 'w_dot', 'w_plank', 'w_pong', 'f_oak', 'f_pale', 'f_walnut', 'f_check', 'f_carpet', 'f_table'];
    if (!p) out = { status: 'no_session' };
    else if (!Array.isArray(D) || JSON.stringify(D).length > 1000) out = { status: 'bad' };
    else if (!p.house) out = { status: 'no_house' };
    else if (D.length > ROOMS[p.house]) out = { status: 'bad' };
    else {
      const clean = [];
      for (const e of D) {
        if (e != null && typeof e !== 'object') { out = { status: 'bad' }; break; }
        const one = {};
        for (const k of ['w', 'f']) {
          const v = e?.[k];
          if (v == null) continue;
          if (typeof v !== 'string' || !v.startsWith(k + '_') || !SURF.includes(v)) { out = { status: 'bad' }; break; }
          if (!(p.furn?.[v] > 0)) { out = { status: 'not_owned', id: v }; break; }
          one[k] = v;
        }
        if (out) break;
        clean.push(one);
      }
      if (!out) { p.homeDeco = clean; p.homeLver = (p.homeLver || 0) + 1; out = { status: 'ok', deco: clean, lver: p.homeLver }; }
    }
  } else if (fn === 'pingpong_furn_get' || fn === 'pingpong_furn_buy') { // 123 🛋️ 가구 사기: 가격은 서버 · 스타터팩 한 번만 · 가구마다 40까지 · 상점 닫기·판매 중지면 못 삼
    const p = me(), PRICE = { ...HOME_FURN_PRICE, starter: HOME_STARTER.price }; // 136: 새 가구 18 + 세트 묶음
    for (const [k, v] of Object.entries(HOME_SETS)) PRICE[k] = v.price;
    for (const id of ['w_cream', 'w_mint', 'w_sky', 'w_blush', 'w_stripe', 'w_dot', 'w_plank', 'w_pong', 'f_oak', 'f_pale', 'f_walnut', 'f_check', 'f_carpet', 'f_table']) PRICE[id] = HOME_SURF_PRICE; // 125 🎨 벽지·바닥 (하나만, 136 = 1,000)
    const surf = /^[wf]_/.test(a.p_id || '');
    const PACKS = { starter: HOME_STARTER.items, ...Object.fromEntries(Object.entries(HOME_SETS).map(([k, v]) => [k, v.items])) }, MAX = 40, off = db.furnOff || [];
    const pack = Object.hasOwn(PACKS, a.p_id || '') ? PACKS[a.p_id] : null;
    p && (p.furnSets ||= []);
    const res = () => ({ furn: { ...(p.furn || {}) }, starter: !!p.furnStarter, sets: [...p.furnSets].sort() });
    const price = Object.hasOwn(PRICE, a.p_id || '') ? PRICE[a.p_id] : 0;
    const hadPack = () => (a.p_id === 'starter' ? p.furnStarter : p.furnSets.includes(a.p_id));
    if (!p) out = { status: 'no_session' };
    else if (fn === 'pingpong_furn_get') out = { status: 'ok', ...res(), off: [...off] };
    else if (!price) out = { status: 'bad' };
    else if (db.shopClosed && !(db.shopTesters || []).includes(p.id)) out = { status: 'shop_closed' };
    else if (off.includes(a.p_id)) out = { status: 'off' };
    else if (HOME_FURN_NPC[a.p_id] && !(p.npc?.[HOME_FURN_NPC[a.p_id]]?.step >= 5) && !new URLSearchParams(location.search).has('npchome')) out = { status: 'locked' }; // 192 🏠 이웃의 가구 (?npchome=1 = 시험, neighbor.js)
    else if (pack && hadPack()) out = { status: 'had' };
    else if (surf && (p.furn?.[a.p_id] || 0) >= 1) out = { status: 'had' };
    else if (!pack && (p.furn?.[a.p_id] || 0) >= MAX) out = { status: 'max', max: MAX };
    else if ((p.coins || 0) < price) out = { status: 'coins', price, coins: p.coins || 0 };
    else {
      const got = pack || [a.p_id];
      p.coins -= price; p.furn ||= {};
      for (const id of got) p.furn[id] = Math.min((p.furn[id] || 0) + 1, surf ? 1 : MAX);
      if (a.p_id === 'starter') p.furnStarter = true; else if (pack) p.furnSets.push(a.p_id);
      out = { status: 'ok', ...res(), coins: p.coins, price, got };
    }
  } else if (fn.startsWith('pingpong_outfit_set')) { // 119 👕 옷 세트 3칸: 저장 = 서버의 지금 장착 복사 · 입기 = 가진 것만, 없는 것은 그 칸 그대로 + skipped
    const p = me(), slot = a.p_slot;
    const list = () => Object.entries(p.outfitSets || {}).map(([k, v]) => ({ slot: +k, look: v.look, icon: v.icon })).sort((x, y) => x.slot - y.slot);
    const okSlot = Number.isInteger(slot) && slot >= 1 && slot <= 3;
    if (!p) out = { status: 'no_session' };
    else if (fn === 'pingpong_outfit_sets_get') out = { status: 'ok', sets: list() };
    else if (fn === 'pingpong_outfit_set_save' || fn === 'pingpong_outfit_set_icon') {
      if (!okSlot || !SET_ICONS.includes(a.p_icon)) out = { status: 'bad' };
      else if (fn === 'pingpong_outfit_set_icon' && !p.outfitSets?.[slot]) out = { status: 'empty' };
      else {
        p.outfitSets = { ...p.outfitSets, [slot]: { look: fn === 'pingpong_outfit_set_save' ? lookOf(p.equip) : p.outfitSets[slot].look, icon: a.p_icon } };
        out = { status: 'ok', sets: list() };
      }
    } else if (fn === 'pingpong_outfit_set_wear') {
      const set = okSlot ? p.outfitSets?.[slot] : null;
      if (!okSlot) out = { status: 'bad' };
      else if (!set) out = { status: 'empty' };
      else {
        const eq = { ...p.equip }, skipped = [];
        for (const c of SET_CATS) {
          const id = set.look[c];
          if (id == null) delete eq[c];
          else if ((p.owned || []).includes(id) && ITEM[id]?.cat === c) eq[c] = id;
          else skipped.push(id);
        }
        p.equip = eq;
        out = shopOut(p, { skipped });
      }
    } else out = { status: 'bad' };
  } else if (fn === 'pingpong_rm_skill') { // 62 🔀 랜덤 매칭 실력: 전체 승률(2승 2패 깔고) 반 + 최근 10판(1승 1패 깔고) 반, 김제빵 판 빼고
    const skill = {};
    for (const id of [...new Set((a.p_ids || []).filter(Boolean))].slice(0, 8)) {
      const rs = Object.values(db.matches || {}).filter((m) => !m.kim).map((m) => m.players[id]).filter((y) => y && y.won != null).sort((x, y) => (y.at || 0) - (x.at || 0));
      const w = (l) => l.filter((y) => y.won).length, r10 = rs.slice(0, 10);
      skill[id] = Math.round((((w(rs) + 2) / (rs.length + 4)) * 0.5 + ((w(r10) + 1) / (r10.length + 2)) * 0.5) * 1000) / 1000;
    }
    out = { status: 'ok', skill };
  } else if (fn === 'pingpong_h2h') {
    out = me() ? { status: 'ok', h2h: h2h(me(), a.p_opp) } : { status: 'no_session' };
  } else if (fn === 'pingpong_ranking') {
    const rows = Object.values(db.players).map((p) => pj(p))
      .map((p) => (a.p_kind === 'wins'
        ? { nick: p.nick, title: p.title, title_x: p.nemesis, value: p.wins_1v1 + p.wins_2v2, w1: p.wins_1v1, w2: p.wins_2v2 }
        : { nick: p.nick, title: p.title, title_x: p.nemesis, value: p.best_rally }))
      .filter((x) => x.value > 0)
      .sort((x, y) => y.value - x.value || (x.nick < y.nick ? -1 : 1))
      .slice(0, 50);
    rows.forEach((x, i) => { x.rank = i && rows[i - 1].score === x.score ? rows[i - 1].rank : i + 1; });
    return rows;
  } else if (fn === 'pingpong_my_ranks') { // 116 🏆 광장 오른쪽 위 내 순위 3칸 (탁구 · 낚시 이번 주 · 09시)
    const p = me();
    if (!p) return { status: 'no_session' };
    const wins = (p.wins_1v1 || 0) + (p.wins_2v2 || 0);
    const pingpong = wins > 0 ? { rank: 1 + Object.values(db.players).filter((q) => (q.wins_1v1 || 0) + (q.wins_2v2 || 0) > wins).length, wins } : null;
    const since = fishWeekStart(now);
    const weekLogs = (db.fishLog || []).filter((l) => l.at >= since);
    const myFish = weekLogs.filter((l) => l.pid === p.id);
    const maxCm = myFish.length ? Math.max(...myFish.map((l) => l.cm)) : null;
    const fish = maxCm != null ? { rank: 1 + weekLogs.filter((l) => l.cm > maxCm).length, cm: maxCm } : null;
    let cm = null; // 187: 전체에서 길 넷 중 가장 높은 것
    for (const course of ['gaiden', 'night', 'evening', 'morning']) { const m = cmRanks(db, course, false).find((x) => x.pid === p.id); if (m && (!cm || m.rank < cm.rank)) cm = { rank: m.rank, course, week: false }; }
    return { status: 'ok', pingpong, fish, cm };
  } else if (fn === 'pingpong_achievements' || fn === 'pingpong_set_title' || fn === 'pingpong_ach_match' || fn === 'pingpong_ach_people') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      p.ach ||= {};
      p.achN ||= {};
      const fresh = [];
      const grant = (ids) => {
        for (const id of ids) {
          if (p.ach[id] || !ACH[id]) continue;
          p.ach[id] = new Date(now).toISOString();
          p.coins = (p.coins || 0) + REWARD[ACH[id].grade];
          achItems(p, id);
          fresh.push({ id, coins: REWARD[ACH[id].grade] });
        }
      };
      if (fn === 'pingpong_ach_match') out = localAchMatch(p, a, now, grant);
      if (fn === 'pingpong_ach_people') out = localAchPeople(p, a, now, grant, db);
      if ((fn === 'pingpong_ach_match' || fn === 'pingpong_ach_people') && out.status !== 'ok') { /* too_soon 등 */ }
      else if (fn !== 'pingpong_set_title') {
        const N = (k) => p.achN[k] || 0;
        const w = (p.w1 || 0) + (p.w2 || 0), l = (p.l1 || 0) + (p.l2 || 0);
        const hs = Object.entries(db.h2h).filter(([k]) => k.startsWith(p.id + '>')).map(([, h]) => h);
        const owned = p.owned || [];
        const ok = {
          win1: w >= 1, win30: w >= 30, win100: w >= 100, games50: w + l >= 50, wl10: w >= 10 && l >= 10,
          streak5: (p.streak || 0) >= 5, streak10: (p.streak || 0) >= 10,
          meet5: hs.length >= 5, beat10: hs.filter((h) => h[0] > 0).length >= 10, rival10: hs.some((h) => h[0] + h[1] >= 10),
          ai20: (p.best || 0) >= 20, ai50: (p.best || 0) >= 50, ai100: (p.best || 0) >= 100,
          own10: owned.length >= 10, legend1: owned.some((id) => isHigh(ITEM[id]?.grade)),
          gag15: GAG_PADDLES.every((id) => owned.includes(id)),
          perf500: N('perfects') >= 500, center300: N('centers') >= 300, smash30: N('smash_pts') >= 30, chance10: N('chance_run') >= 10,
          quick5: N('quick') >= 5, ace20: N('aces') >= 20, deuce5: N('deuce_wins') >= 5, aizero: N('aizero') >= 5,
          duck10: N('duck_wins') >= 10, bread100: N('bread_perf') >= 100, day20: N('day_n') >= 20,
          gacha100: N('gacha') >= 100, days5: N('days_run') >= 5, days20: N('days') >= 20,
          duo5: Object.values(p.achN.duo || {}).some((v) => v >= 5),
          xm_snowhit10: N('snow_hit') >= 10, xm_snowhit100: N('snow_hit') >= 100, xm_snowgot20: N('snow_got') >= 20, // 104 ❄️
          xm_snowdown5: N('snow_down') >= 5, xm_snow3: N('snow_c3') >= 1,
          early: N('dt_n') >= 50 && N('dt_sum') / N('dt_n') < -50, late: N('dt_n') >= 50 && N('dt_sum') / N('dt_n') > 50,
        };
        grant(Object.keys(ok).filter((id) => ok[id]));
        // 24: 세트 칭호 (지금 입은 세트 / 완전 세트)
        const st = setOf(p.equip);
        if (st) grant(['set_' + st.set.id, ...(st.full ? ['setfull_' + st.set.id] : [])]);
        grant(SERIES.filter((x) => seriesHave(x, new Set(owned)) >= SERIES_NEED).map((x) => 'done_series_' + x.k)); // 207: 시리즈 완성 ★★★
        out = { status: 'ok' };
      } else if (a.p_ach != null && !p.ach[a.p_ach]) out = { status: 'not_owned' };
      else { p.title = a.p_ach; out = { status: 'ok' }; }
      if (out.status === 'ok') out = { status: 'ok', player: pj(p), got: Object.entries(p.ach).map(([id, at]) => ({ id, at })), new: fresh };
    }
  } else if (fn === 'pingpong_xmas_wishes_list') {
    const p = a.p_token ? me() : null;
    const list = (db.xmasWishes ||= []);
    const likes = (db.xmasWishLikes ||= {});
    const reps = (db.xmasWishReports ||= {}); // 91 🚩 신고: 소원 id → 신고한 사람 id들
    const sorted = [...list].filter((w) => !w.hidden && !isBadText(w.text) && (w.anonymous || !isBadNick(w.nickname))) // 90: 욕설 소원 빼기
      .sort((x, y) => (y.created_at || 0) - (x.created_at || 0)).slice(0, 1000); // 103: 단 순서 = 단 때
    const no = new Map([...list].sort((x, y) => (x.created_at || 0) - (y.created_at || 0)).map((w, i) => [w.id, i + 1])); // 197: 처음부터 센 번호 (숨긴 것까지)
    const fmt = (w) => {
      const lk = likes[w.id] || [];
      return {
        id: w.id,
        no: no.get(w.id),
        nick: w.anonymous ? '익명' : w.nickname,
        anonymous: !!w.anonymous,
        ornament: w.ornament,
        text: w.text,
        likes: lk.length,
        liked: !!(p && lk.includes(p.id)),
        is_mine: !!(p && w.player_id === p.id),
        reported: !!(p && (reps[w.id] || []).includes(p.id)), // 91
        has_photo: !!(db.xmasWishPhotos || {})[w.id], // 109
        updated_at: new Date(w.updated_at || now).toISOString(),
      };
    };
    // 103: 한 사람 여러 개 — mine = 내 가장 최근 소원 + 하루 개수·기다릴 초·숨겨진 수
    const myRows = p ? list.filter((w) => w.player_id === p.id).sort((x, y) => (y.created_at || 0) - (x.created_at || 0)) : [];
    const mineRow = myRows[0] || null;
    const mine = mineRow ? {
      id: mineRow.id,
      ornament: mineRow.ornament,
      text: mineRow.text,
      anonymous: !!mineRow.anonymous,
      likes: (likes[mineRow.id] || []).length,
      hidden: !!mineRow.hidden, // 91
      updated_at: new Date(mineRow.updated_at || now).toISOString(),
    } : null;
    const kday = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10), today = kday(now);
    const last = mineRow ? mineRow.created_at || 0 : 0;
    out = { status: 'ok', wishes: sorted.map(fmt), mine, ended: false, // 197: 크리스마스 뒤에도 계속
      my_today: myRows.filter((w) => kday(w.created_at || 0) === today).length, my_max: wishDailyMax(db),
      my_wait: last && now - last < 30e3 ? Math.ceil((last + 30e3 - now) / 1000) : 0,
      my_hidden: myRows.filter((w) => w.hidden).length, my_count: myRows.length };
  } else if (fn === 'pingpong_xmas_wish_save') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const text = String(a.p_text || '').replace(/[\r\n\t]+/g, ' ').trim();
      if (text.length < 1) out = { status: 'empty' };
      else if (text.length > 60) out = { status: 'too_long' };
      else if (isBadText(text)) out = { status: 'bad_text' }; // 90
      else {
        const orn = ['ball', 'star', 'cane', 'gift'].includes(a.p_ornament) ? a.p_ornament : 'ball';
        const anon = !!a.p_anonymous;
        const list = (db.xmasWishes ||= []);
        const likes = (db.xmasWishLikes ||= {});
        // 103: 늘 새 소원 (고치기 없음) · 한국 날짜 하루 wishDailyMax개 · 30초 간격 (첫 소원 선물은 197에서 끝)
        const kday = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
        const mine = list.filter((w) => w.player_id === p.id);
        const nToday = mine.filter((w) => kday(w.created_at || 0) === kday(now)).length, max = wishDailyMax(db);
        const last = Math.max(0, ...mine.map((w) => w.created_at || 0));
        if (nToday >= max) { out = { status: 'limit', max, today: nToday }; return out; }
        if (last && now - last < 30e3) { out = { status: 'wait', wait: Math.ceil((last + 30e3 - now) / 1000) }; return out; }
        const isNew = true;
        const row = { id: 'wish-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36), player_id: p.id, rewarded: false, created_at: now };
        list.push(row);
        row.nickname = p.nick;
        row.anonymous = anon;
        row.ornament = orn;
        row.text = text;
        row.updated_at = now;
        const lk = likes[row.id] || [];
        out = {
          status: 'ok',
          is_new: isNew,
          reward: null,
          reward_owned: false,
          reward_coins: 0,
          today: nToday + 1,
          max,
          player: pj(p),
          wish: {
            id: row.id,
            no: list.length,
            nick: row.anonymous ? '익명' : row.nickname,
            anonymous: row.anonymous,
            ornament: row.ornament,
            text: row.text,
            likes: lk.length,
            liked: lk.includes(p.id),
            is_mine: true,
            updated_at: new Date(row.updated_at).toISOString(),
          },
        };
      }
    }
  } else if (fn === 'pingpong_xmas_wish_photo_add') { // 109 📷 (supabase/109과 같은 규칙)
    const p = me(), photos = (db.xmasWishPhotos ||= {}), ph = String(a.p_photo || '');
    const row = (db.xmasWishes ||= []).find((w) => w.id === a.p_wish_id);
    if (!p) out = { status: 'no_session' };
    else if (ph.length > 160000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(ph)) out = { status: 'bad_photo' };
    else if (!row || row.player_id !== p.id) out = { status: 'not_found' };
    else if (now - (row.created_at || 0) > 10 * 60e3) out = { status: 'too_late' };
    else if (photos[row.id]) out = { status: 'already' };
    else { photos[row.id] = ph; out = { status: 'ok', wish_id: row.id }; }
  } else if (fn === 'pingpong_xmas_wish_photo') { // 109 📷 보기 (숨긴 소원은 안 보임)
    const row = (db.xmasWishes || []).find((w) => w.id === a.p_wish_id), ph = (db.xmasWishPhotos || {})[a.p_wish_id];
    out = row && !row.hidden && ph ? { status: 'ok', photo: ph } : { status: 'not_found' };
  } else if (fn === 'pingpong_xmas_wish_report') { // 91 🚩 소원 신고 (supabase/91과 같은 규칙, 기준 db.xmasHideReports || 3)
    const p = me(), row = (db.xmasWishes ||= []).find((w) => w.id === a.p_wish_id);
    const reps = ((db.xmasWishReports ||= {})[a.p_wish_id] ||= []);
    if (!p) out = { status: 'no_session' };
    else if (!row) out = { status: 'not_found' };
    else if (row.player_id === p.id) out = { status: 'own' };
    else if (reps.includes(p.id)) out = { status: 'already', hidden: !!row.hidden };
    else {
      reps.push(p.id);
      row.reports = reps.length;
      if (reps.length >= Math.max(db.xmasHideReports || 3, 1)) row.hidden = true;
      out = { status: 'ok', wish_id: row.id, hidden: !!row.hidden };
    }
  } else if (fn === 'pingpong_carup_top3') { // 155 🚗 자동차 강화 상위 3대 (손님도)
    out = { status: 'ok', rows: carupTop3(db, now) };
  } else if (fn === 'pingpong_carup_me') { // 155 🚗 내 자동차 강화 상태
    const p = me();
    if (p) { const w = carupEnsure(p); if (!w.gift) { w.gift = { n: 40, seen: false }; w.parts += 40; } } // 173: 로컬은 선물을 기본 40개로
    out = p ? { status: 'ok', coins: p.coins || 0, ...carupStateJson(p, db, now) } : { status: 'no_session' };
  } else if (fn === 'pingpong_carup_gift') { // 173 🎁 부품 선물 알림 (한 번만)
    const p = me();
    if (!p) out = { status: 'no_session' };
    else { const w = carupEnsure(p), n = w.gift && !w.gift.seen ? w.gift.n : 0; if (w.gift) w.gift.seen = true; out = { status: 'ok', parts: n }; }
  } else if (fn === 'pingpong_carup_enhance') { // 155 🚗 강화 판정
    const p = me(), carId = a.p_car, useTicket = !!a.p_use_ticket;
    if (!p) out = { status: 'no_session' };
    else if (!CARUP_CARS.includes(carId)) out = { status: 'bad' };
    else if (carId !== 'roadster' && !(p.cm?.cars || ['roadster']).includes(carId)) out = { status: 'not_owned' };
    else {
      const w = carupEnsure(p);
      const c = (w.cars[carId] ||= { lv: 1, dented: false, achievedAt: now });
      const cost = useTicket ? CARUP_PROTECT_COSTS[c.lv - CARUP_PROTECT_MIN_LV] : 0; // 171 코인 보호
      if (c.lv >= CARUP_MAX_LV) out = { status: 'max_lv', lv: c.lv };
      else if (useTicket && c.lv < CARUP_PROTECT_MIN_LV) out = { status: 'bad_protect' };
      else if (useTicket && a.p_price == null) out = { status: 'no_ticket', tickets: 0 };
      else if (useTicket && a.p_price !== cost) out = { status: 'price', price: cost };
      else if (useTicket && db.shopClosed && !(db.shopTesters || []).includes(p.id)) out = { status: 'shop_closed' };
      else if ((w.parts || 0) < CARUP_PART_COST) out = { status: 'no_parts', need: CARUP_PART_COST, parts: w.parts || 0 };
      else if (useTicket && (p.coins || 0) < cost) out = { status: 'no_coins', price: cost, coins: p.coins || 0 };
      else {
        const res = carupRollEnhance({ lv: c.lv, dented: !!c.dented, useTicket });
        c.lv = res.toLv;
        c.dented = res.dented;
        if (res.toLv !== res.fromLv) c.achievedAt = now;
        w.parts = (w.parts || 0) - CARUP_PART_COST;
        if (useTicket) { p.coins -= cost; }
        w.log ||= [];
        w.logSeq = (w.logSeq || 0) + 1;
        w.log.unshift({
          id: w.logSeq, car_id: carId, from_lv: res.fromLv, to_lv: res.toLv,
          ok: res.ok, protected: res.protected, used_ticket: useTicket,
          became_dented: res.becameDented, recovered: res.recovered, at: new Date(now).toISOString(),
        });
        if (w.log.length > 15) w.log.length = 15;
        const fresh = []; p.ach ||= {}; // 157: 업적
        for (const id of carupAch(carupStat(w.stat ||= {}, carId, res), carId, w.cars)) if (ACH[id] && !p.ach[id]) { p.ach[id] = new Date(now).toISOString(); p.coins = (p.coins || 0) + REWARD[ACH[id].grade]; fresh.push({ id, coins: REWARD[ACH[id].grade] }); }
        const notifyOk = res.ok && res.toLv >= CARUP_NOTIFY_SUCCESS_LV;
        const notifyFail = !res.ok && !res.protected && res.fromLv >= CARUP_NOTIFY_FAIL_MIN_LV && res.drop >= CARUP_DENT_DROP;
        out = {
          status: 'ok', car_id: carId, ok: res.ok, from_lv: res.fromLv, to_lv: res.toLv,
          drop: res.drop, protected: res.protected, used_ticket: useTicket,
          dented: res.dented, became_dented: res.becameDented, recovered: res.recovered,
          cost, notify_success: notifyOk, notify_fail: notifyFail,
          coins: p.coins || 0, player: pj(p), new: fresh, ...carupStateJson(p, db, now),
        };
      }
    }
  } else if (fn === 'pingpong_notice') { // 96 📢 공지 + 상점 닫기 (로컬은 db.notice·db.shopClosed, 기본 없음)
    const n = db.notice && db.notice.text && (!db.notice.until || db.notice.until > now) ? db.notice : null;
    out = { status: 'ok', notice: n, shop_closed: !!db.shopClosed };
  } else if (fn === 'pingpong_report') { // 95 🚩 광장 신고 (supabase/95와 같은 규칙: 로그인만, 같은 사람 하루 1번, 하루 10명, 사유 4종, 100자)
    const p = me(), tn = String(a.p_target_nick || '').trim(), day = koreaDay(now);
    const reps = (db.reports ||= []).filter((r) => r.from === p?.id && r.day === day);
    if (!p) out = { status: 'no_session' };
    else if (!tn || tn.length > 20 || !['swear', 'spam', 'fake', 'etc'].includes(a.p_kind) || String(a.p_text || '').length > 100) out = { status: 'bad' };
    else if (key(tn) === key(p.nick)) out = { status: 'own' };
    else if (reps.some((r) => r.target === key(tn))) out = { status: 'already' };
    else if (reps.length >= 10) out = { status: 'too_many' };
    else { db.reports.push({ from: p.id, target: key(tn), nick: tn, kind: a.p_kind, text: String(a.p_text || '').trim(), day, at: now }); out = { status: 'ok' }; }
  } else if (fn === 'pingpong_museum_counts') { // 167 🏛️ 역사관 숫자: 결과가 난 경기 수 · 모두가 낚은 물고기 수(잡동사니 빼고)
    out = { status: 'ok', games: Object.values(db.matches || {}).filter((m) => !m.kim && Object.values(m.players || {}).some((y) => y.won != null)).length,
      fish: Object.values(db.players).reduce((s, q) => s + Object.entries(q.fishDex || {}).reduce((k, [id, e]) => k + (FR.CATCH[id]?.kind === 'fish' ? e.n || 0 : 0), 0), 0) };
  } else if (fn.startsWith('pingpong_study_')) { out = studyLocal(fn, a, me(), now, Object.values(db.players)); // 175·176 📖 공부 시간·같이 앉기 (games/study/rules.js, supabase와 같은 규칙)
  } else if (fn === 'pingpong_feedback') { // 166 📮 건의·버그 제보 (supabase/166과 같은 규칙: 로그인만, 2~500자, 같은 글 하루 1번, 하루 10개)
    const p = me(), tx = String(a.p_text || '').trim(), day = koreaDay(now);
    const mine = (db.feedbacks ||= []).filter((r) => r.from === p?.id && r.day === day);
    if (!p) out = { status: 'no_session' };
    else if (!['bug', 'idea', 'etc'].includes(a.p_kind) || tx.length < 2 || tx.length > 500) out = { status: 'bad' };
    else if (mine.some((r) => r.text === tx)) out = { status: 'already' };
    else if (mine.length >= 10) out = { status: 'too_many' };
    else { db.feedbacks.push({ from: p.id, kind: a.p_kind, text: tx, info: a.p_info || null, day, at: now }); out = { status: 'ok' }; }
  } else if (fn.startsWith('pingpong_res_') || fn === 'local_res_skip' || fn === 'local_res_memos') { // 200·201 💬 AI 주민 (supabase/200과 같은 규칙: 동의 · 하루 30마디 · 실패는 10번까지 돌려줌 · 한 달 한도와 하루 몫 · 진짜 대답만 신고). 서버 비밀만 없음
    const p = me(), R = (db.res ||= { on: true, agrees: {}, turns: [], days: {}, reports: [] }), day = koreaDay(now);
    const mine = R.turns.filter((t) => t.from === p?.id && t.day === day), bad = mine.filter((t) => t.state === 'fail').length, used = mine.length - bad + Math.max(bad - 10, 0);
    const [y, m, d] = day.split('-').map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate(), before = Object.entries(R.days).reduce((s, [k, v]) => s + (k.slice(0, 7) === day.slice(0, 7) && k < day ? v : 0), 0);
    const cap = Math.max(RES_USD - before, 0) / (last - d + 1), today = R.days[day] || 0;
    // 201 💛 친구: 만난 날 수(하루 한 번)·별명·기억(진짜는 잠가 둠, 여기는 내 브라우저라 그냥 둠). 60일 지나면 지움
    const FR = (R.friends ||= {}), dayN = (x) => Date.parse(x) / 86400000; for (const f of Object.values(FR)) if (f.talk < now - 60 * 86400000) f.memos = [];
    if (!p && fn !== 'pingpong_res_end') out = { status: 'no_session' }; // 끝내기는 열쇠 없이 (진짜는 서버 비밀)
    else if (fn === 'pingpong_res_me') out = { status: 'ok', on: R.on && today < cap, agreed: R.agrees[p.id]?.v >= 4, left: Math.max(RES_TURNS - used, 0) };
    else if (fn === 'pingpong_res_agree') { if (!(R.agrees[p.id]?.v >= 4)) R.agrees[p.id] = { at: now, v: 4 }; out = { status: 'ok' }; }
    else if (fn === 'pingpong_res_begin') {
      if (!resOk(p, a.p_res)) out = { status: 'bad' };
      else if (!(R.agrees[p.id]?.v >= 4)) out = { status: 'agree' };
      else if (!R.on) out = { status: 'off' };
      else if (used >= RES_TURNS) out = { status: 'daily' };
      else if (today + RES_EST > cap) out = { status: 'budget' };
      else { const id = crypto.randomUUID(); R.turns = R.turns.filter((t) => t.at > now - 8 * 86400000); R.turns.push({ id, from: p.id, res: a.p_res, day, at: now, est: RES_EST, state: 'open' }); R.days[day] = today + RES_EST; const f = FR[`${p.id}:${a.p_res}`]; if (f) f.talk = now; out = { status: 'ok', ticket: id, left: RES_TURNS - 1 - used, days: f?.days || 0, known: (f?.memos || []).map((m) => m.memo) }; }
    } else if (fn === 'pingpong_res_end') {
      const t = R.turns.find((q) => q.id === a.p_ticket && q.state === 'open');
      if (!t) out = { status: 'not_found' };
      else { t.state = a.p_hash ? 'ok' : 'fail'; t.hash = a.p_hash; R.days[t.day] = Math.max((R.days[t.day] || 0) - t.est + (a.p_usd ?? t.est), 0); out = { status: 'ok' }; }
    } else if (fn === 'pingpong_res_friend') {
      const act = a.p_act, k = `${p.id}:${a.p_res}`, f = FR[k]; out = { status: 'ok' };
      if (act !== 'me' && !resOk(p, a.p_res)) out = { status: 'bad' };
      else if (act === 'meet') { if (!f) FR[k] = { days: 1, last: day, pet: null }; else if (f.last !== day) { f.days++; f.last = day; } }
      else if (act === 'pet') { if (!(f?.days >= BEST_DAYS)) out = { status: 'not_yet' }; else f.pet = a.p_val === 'yes' ? '에이스' : ''; }
      else if (act === 'forget') delete FR[k];
      if (out.status === 'ok') out.friends = Object.fromEntries(Object.entries(FR).filter(([q]) => q.startsWith(`${p.id}:`)).map(([q, v]) => [q.slice(p.id.length + 1), { days: v.days, gap: v.last ? dayN(day) - dayN(v.last) : null, pet: v.pet, has: !!v.memos?.length }]));
    } else if (fn === 'local_res_memos') { // 진짜는 api/resident.js + pingpong_res_box
      const k = `${p.id}:${a.p_res}`, L = FR[k]?.memos || [], n = kstDay(now), N = a.p_act === 'me' ? null : editMemos(L, a.p_act, a.p_val, n); if (N) { (FR[k] ||= { days: 0, last: null, pet: null }).memos = N; FR[k].talk = now; } out = { status: 'ok', done: !!N, memos: showMemos(N || L, n) };
    } else if (fn === 'local_res_skip') { // 시험용: 하루 지난 것처럼
      const f = FR[`${p.id}:${a.p_res}`], ago = (x, n) => new Date(Date.parse(x) - n * 86400000).toISOString().slice(0, 10);
      if (f) { f.last = ago(f.last || day, 1); f.days = Math.max(f.days, a.p_n | 0); for (const m of f.memos || []) m.day--; } out = { status: 'ok' };
    } else if (fn === 'pingpong_res_report') {
      const t = R.turns.find((q) => q.id === a.p_ticket && q.from === p.id && q.state === 'ok');
      if (!t || t.hash !== `${a.p_q}\n${a.p_a}`) out = { status: 'bad' };
      else if (R.reports.some((r) => r.turn === t.id)) out = { status: 'already' };
      else { R.reports.push({ from: p.id, turn: t.id, res: t.res, q: a.p_q, a: a.p_a, at: now }); out = { status: 'ok' }; }
    }
  } else if (fn === 'pingpong_xmas_wish_like') {
    const p = me();
    if (!p) out = { status: 'no_session' };
    else {
      const list = (db.xmasWishes ||= []);
      const row = list.find((w) => w.id === a.p_wish_id);
      if (!row || row.hidden) out = { status: 'not_found' };
      else {
        const likes = (db.xmasWishLikes ||= {});
        const arr = (likes[row.id] ||= []);
        const i = arr.indexOf(p.id);
        let liked;
        const likeAt = (db.xmasWishLikeAt ||= {});
        if (i >= 0) { arr.splice(i, 1); delete likeAt[`${row.id}:${p.id}`]; liked = false; }
        else { arr.push(p.id); likeAt[`${row.id}:${p.id}`] = now; liked = true; }
        out = { status: 'ok', wish_id: row.id, liked, likes: arr.length };
      }
    }
  } else if (fn === 'pingpong_xmas_gift_status' || fn === 'pingpong_xmas_gift_open' || fn === 'local_xmas_skip_day') {
    // 🎄 6단계 매일 선물 상자 (supabase/84_xmas_advent.sql와 같은 규칙). 로컬은 advent_on 늘 켬.
    // 하루 1번 · N번째 = N×100코인 · 10번까지 · 5·10번째 특별 보상은 db.xmasAdventReward[5|10] (기본 = XMAS_GIFTS(100), 'sleigh' = 눈썰매) · 이미 가졌으면 대신 코인
    const ad = (db.xmasAdvent ||= { shift: 0, rows: {} });
    const today = koreaDay(nowMs() + (ad.shift || 0) * 86400e3);
    const p = a.p_token ? me() : null;
    const rows = p ? (ad.rows[p.id] ||= []) : [];
    if (fn === 'local_xmas_skip_day') { ad.shift = (ad.shift || 0) + 1; out = { status: 'ok', today: koreaDay(nowMs() + ad.shift * 86400e3) }; }
    else if (fn === 'pingpong_xmas_gift_status') {
      out = { status: 'ok', on: !xmasEnded(db, now), ended: xmasEnded(db, now), count: rows.length, opened_today: rows.some((r) => r.day === today), days: rows, max: 10, today };
    } else if (!p) out = { status: 'no_session' };
    else if (xmasEnded(db, now)) out = { status: 'ended' }; // 90
    else if (rows.some((r) => r.day === today)) out = { status: 'already' };
    else if (rows.length >= 10) out = { status: 'done' };
    else {
      const n = rows.length + 1, coins = n * 100;
      let special = null, owned = false;
      const cfg = (n === 5 || n === 10) ? (db.xmasAdventReward || XMAS_GIFTS)[n] : null;
      if (cfg === 'sleigh') {
        special = 'sleigh';
        const sv = (p.cm ||= { cars: ['roadster'], pets: ['corgi'], pet: 'corgi', names: {}, time: {}, st: { jumps: 0, slows: 0, quotes: 0, ee: 0, mclear: false }, pulls: 0 });
        owned = sv.cars.includes('sleigh');
        if (!owned) sv.cars.push('sleigh');
      } else if (cfg) {
        special = cfg;
        p.owned ||= [];
        owned = p.owned.includes(cfg);
        if (!owned) p.owned.push(cfg);
      }
      const bonus = owned ? xmasDupCoins(special) : 0; // 100
      rows.push({ n, day: today, coins, special });
      p.coins = (p.coins || 0) + coins + bonus;
      out = { status: 'ok', n, coins, special, already_owned: owned, bonus, player: pj(p) };
    }
  } else if (fn === 'pingpong_logout') {
    delete db.sessions[a.p_token];
    out = { status: 'ok' };
  } else if (fn === 'pingpong_seat') { // 151 🪑 중복 접속: 나중에 켠 화면만
    const p = me(), k = p && `${p.id}|${a.p_env}`;
    db.seats ||= {};
    if (!['main', 'test'].includes(a.p_env) || !/^[a-z0-9]{8,40}$/.test(a.p_seat || '')) out = { status: 'bad' };
    else if (!p) out = { status: 'no_session' };
    else if (a.p_take) { db.seats[k] = a.p_seat; out = { status: 'ok' }; }
    else out = { status: !db.seats[k] || db.seats[k] === a.p_seat ? 'ok' : 'taken' };
  } else if (fn === 'pingpong_logout_all') { // 86: 이 사람의 모든 기기 로그인 지우기
    const mine = db.sessions[a.p_token];
    if (!mine || !db.players[mine]) out = { status: 'no_session' };
    else {
      for (const t of Object.keys(db.sessions)) if (db.sessions[t] === mine) delete db.sessions[t];
      out = { status: 'ok' };
    }
  }
  save();
  return out || { status: 'error' };
}
// 150 🏘️ 땅 나누기 (서버 트리거와 같은 규칙): 1동부터 그 크기의 빈 땅, 가운데 번호부터 · 크기가 같으면 그대로
function homeLot(db, p) {
  if (!p.house) return { dong: null, lot: null };
  if (p.homeLot?.[0] === p.house[0]) return { dong: p.homeDong, lot: p.homeLot };
  const n = p.house[0] === '3' ? 6 : 8, mid = n / 2 + 1, order = Array.from({ length: n }, (_, i) => i + 1).sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid) || x - y);
  const used = new Set(Object.values(db.players || {}).filter((q) => q !== p && q.house && q.homeLot?.[0] === q.house[0]).map((q) => q.homeDong + '/' + q.homeLot));
  for (let d = 1; ; d++) for (const i of order) { const lot = `${p.house[0]}-${i}`; if (!used.has(d + '/' + lot)) { p.homeDong = d; p.homeLot = lot; return { dong: d, lot }; } }
}

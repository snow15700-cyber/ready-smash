// 🚪 친구 놀러 오기 (docs/dev/home.md 5단계 5-1) — 집 채널(net.js joinHome) 한 개를 주인·손님이 같이 씀.
//  · 집 코드 = 주인이 집에 들어갈 때마다 새로 만든 무작위 6자 → 광장 상태 칸 'hc'로 알림(👥 목록 [🚪 놀러 가기])
//  · 명단(presence, 들어올 때 한 번) = { id(광장 id), nick, look, title, g(손님), own(주인 1), at }
//  · 메시지: 'q'(손님: 집 보여 주세요) → 'hd'(주인: 집 모습 + 전시 기록) · 'w'·'p'(걷기: 갈 길·선 자리, homeWalk.js) · 'use'(가구에 앉음·일어남) · 'lt'(손님이 불 켜고 끔)·'lts'(주인: 집 불 전부) · 'mug'(잔을 듦·내려놓음)·'snow'(스노볼 흔듦) · 'emo'(감정표현) · 'bye'(주인 나감)
//  · 받은 것은 믿지 않고 모양·길이를 확인 (보기만 다름 — 서버 기록은 안 바뀜). 집 모습은 주인 화면이 보낸 것 (서버를 안 거침: 주인이 있을 때만이라)
import { cleanLook } from '../carup/lookCode.js';
import { joinHome } from '../../net.js';
import { CAT_IDS, OUTFITS } from '../cats/rules.js';
import { HOUSE_PLANS } from './plans.js';
import { FURN_BY_ID } from './homeDeco.js';
import { ITEM } from '../../items.js';
import { SPECIES } from '../fishing/rules.js';

export const HOME_MAX = 6; // 주인 포함 (Q11)
export const OWNER_WAIT = 20000; // 주인이 명단에서 빠져도 이만큼은 기다림 (새로고침·잠깐 끊김)

const CODE_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
export function makeHomeCode() { let c = ''; for (let i = 0; i < 6; i++) c += CODE_CH[(Math.random() * CODE_CH.length) | 0]; return c; }
export const cleanCode = (v) => (typeof v === 'string' && /^[a-z0-9]{6}$/.test(v) ? v : null);

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
const okId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 16;
const okLook = (v) => (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length < 1200 ? v : {});

// 명단 한 줄 → 사람 (모양이 틀리면 null)
export function cleanPerson(m) {
  if (!m || !okId(m.id)) return null;
  return { id: m.id, nick: str(m.nick, 10) || '플레이어', look: okLook(m.look), title: str(m.title, 40), guest: m.g === 1, own: m.own === 1, at: fin(m.at) ? m.at : Date.now() };
}

// ── 주인이 보낸 집 모습 'hd' 검사 → { plan, layout, deco, car, sh } | null
const UU = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FISH_IDS = new Set(SPECIES.map((f) => f.id));
export const showKey = (f, x, z) => `${f}:${x}:${z}`; // 놓인 자리 (layout 단위 = 0.25m 정수)
function cleanShow(f, d) {
  if (!d || typeof d !== 'object') return null;
  if (f === 'paddleRack') return { paddles: (Array.isArray(d.paddles) ? d.paddles : []).slice(0, 3).map((q) => (typeof q === 'string' && /^paddle_/.test(q) && ITEM[q] ? q : null)) };
  if (f === 'trophyCase') { const c = d.cups || {}; return { cups: { g: int(c.g, 0, 60) ?? 0, s: int(c.s, 0, 60) ?? 0, b: int(c.b, 0, 60) ?? 0 } }; }
  if (f === 'recordFrame') return { rec: (Array.isArray(d.rec) ? d.rec : []).slice(0, 3).map((r) => [str(r?.[0], 12), str(r?.[1], 16)]) };
  if (f === 'bookshelf') { const x = d.dex || {}, total = int(x.total, 1, 999) ?? 1; return { dex: { got: Math.min(total, int(x.got, 0, 999) ?? 0), total } }; }
  if (f === 'tank' || f === 'tankBig') return { fish: (Array.isArray(d.fish) ? d.fish : []).slice(0, 3).filter((h) => h && FISH_IDS.has(h.f)).map((h) => ({ f: h.f, cm: fin(h.cm) && h.cm > 0 && h.cm < 5000 ? h.cm : null, c: str(String(h.c ?? ''), 40) || null, top: !!h.top, wk: int(h.wk, 1, 99) })) };
  if (f === 'photoFrame' || f === 'photoBoard') return { rows: (Array.isArray(d.rows) ? d.rows : []).slice(0, 5).map(cleanPhotoRow) };
  return null;
}
function cleanPhotoRow(r) {
  if (!r || typeof r !== 'object' || !UU.test(r.v) || !int(r.act, 1, 3) || !fin(r.cm) || r.cm <= 0 || r.cm > 5000) return null;
  const crew = (Array.isArray(r.crew) ? r.crew : []).slice(0, 3).map((c) => ({ nick: str(c?.nick, 10) || '손님', equip: okLook(c?.equip), pose: typeof c?.pose === 'string' && /^[A-Za-z0-9_]{1,32}$/.test(c.pose) ? c.pose : null, me: !!c?.me, g: !!c?.g }));
  return { v: r.v, act: r.act, cm: r.cm, at: str(r.at, 40), crew };
}
export function cleanHome(m) {
  if (!m || typeof m !== 'object' || JSON.stringify(m).length > 60000) return null;
  const plan = HOUSE_PLANS.find((p) => p.id === m.plan);
  if (!plan || !Array.isArray(m.layout)) return null;
  const layout = [];
  for (const e of m.layout.slice(0, 40)) {
    if (!e || !FURN_BY_ID[e.f] || int(e.x, -60, 60) == null || int(e.z, -60, 60) == null) continue;
    const row = { f: e.f, x: e.x, z: e.z, r: int(e.r, 0, 3) ?? 0, t: e.t === 1 ? 1 : 0 };
    if (Array.isArray(e.p)) row.p = e.p.slice(0, 5).map((q) => (typeof q === 'string' && q.length <= 40 ? q : null));
    if (int(e.n, 1, 40)) row.n = e.n;
    layout.push(row);
  }
  const deco = (Array.isArray(m.deco) ? m.deco : []).slice(0, 8).map((e) => { const o = {}; if (typeof e?.w === 'string' && /^w_[a-z0-9_]{1,20}$/.test(e.w)) o.w = e.w; if (typeof e?.f === 'string' && /^f_[a-z0-9_]{1,20}$/.test(e.f)) o.f = e.f; return o; });
  const sh = {};
  if (m.sh && typeof m.sh === 'object') for (const e of layout) { const k = showKey(e.f, e.x, e.z), d = cleanShow(e.f, m.sh[k]); if (d) sh[k] = d; }
  // 🐱 6-6 우리 집 고양이 { id, o(옷: bell·ribbon…) } | null
  // 🐱 우리 집 고양이들 (6-6 · 여러 마리, 겹친 id·모르는 고양이는 버림)
  const cats = [];
  for (const c of Array.isArray(m.cats) ? m.cats.slice(0, CAT_IDS.length) : []) {
    if (!c || !CAT_IDS.includes(c.id) || cats.some((q) => q.id === c.id)) continue;
    cats.push({ id: c.id, wear: Object.fromEntries(OUTFITS.filter((x) => c.o?.[x.slot] === true).map((x) => [x.slot, true])) });
  }
  const win = ['commute', 'evening', 'picnic', 'beach', 'snow'].includes(m.win) ? m.win : null, wyaw = win ? (int(m.wyaw, 0, 345) ?? 0) - ((int(m.wyaw, 0, 345) ?? 0) % 15) : 0; // 🌅 창밖 (SQL 148)
  return { plan, layout, deco, car: typeof m.car === 'string' && /^[a-z0-9_]{1,24}$/.test(m.car) ? m.car : 'roadster', lk: cleanLook(m.lk), win, wyaw, sh, nick: str(m.nick, 10) || '친구', cats, ...cleanLand(m) };
}

// 🏘️ 주인 집이 있는 동·땅 (150) — 모르면 null (대표 자리에 지음)
const cleanLand = (m) => (int(m.dong, 1, 9999) && typeof m.lot === 'string' && /^[1-3]-[1-8]$/.test(m.lot) ? { dong: m.dong, lot: m.lot } : { dong: null, lot: null });

// ── 집 채널 하나 (주인·손님 같이). me = { id, nick, look, title, g, own }
//  onPeople([사람…]) = 나 빼고 · onMsg(m) = 다듬지 않은 메시지 (보낸 사람 id는 m.id)
//  join = 다른 채널에 붙을 때 (🏘️ 마을, villageLink.js)
export function openHomeLink(code, me, { onPeople, onMsg }, join = (a, b) => joinHome(code, a, b)) {
  let list = [];
  const link = join((raw) => {
    list = raw.map(cleanPerson).filter(Boolean);
    onPeople(list.filter((p) => p.id !== me.id));
  }, (m) => { if (m && typeof m === 'object' && okId(m.id) && m.id !== me.id) onMsg(m); });
  const at = Date.now();
  const track = () => link.track({ id: me.id, nick: me.nick, look: me.look, title: me.title, g: me.g ? 1 : 0, own: me.own ? 1 : 0, at });
  let sent = JSON.stringify(me.look); track();
  return {
    at,
    // 명단 전체 (나 포함) — 먼저 들어온 순서
    all: () => [...list].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)),
    send: (m) => link.send({ ...m, id: me.id }),
    relook(look) { const k = JSON.stringify(look); if (k !== sent) { sent = k; me.look = JSON.parse(k); track(); } }, // 👕 집에서 옷을 갈아입음
    leave() { link.leave(); },
  };
}
// 🚪 5-2 문 규칙: 1 = 🔓 누구나 · 2 = 🔔 두드리기(주인이 들여보냄) · 3 = 🔒 잠금(초대한 사람만) — 광장 상태 칸 'hdr' (⚠️ 숫자 바꾸지 않기)
export const DOOR = { 1: { ic: '🔓', name: '누구나' }, 2: { ic: '🔔', name: '두드리기' }, 3: { ic: '🔒', name: '잠금' } };
export const cleanDoor = (v) => (v === 1 || v === 2 || v === 3 ? v : null);
export const KNOCK_WAIT = 10000; // 주인이 10초 안에 답 없으면 '다음에'
// 주인이 보낸 '들어온 손님' 명단 → id 배열 | null
export function cleanIds(a) {
  if (!Array.isArray(a) || a.length > HOME_MAX) return null;
  return a.filter(okId);
}
// 받은 이름 (두드린 사람이 'q'에 실어 보낸 닉네임 — 명단이 늦게 올 때만 씀)
export const cleanNick = (v) => (typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').slice(0, 12) : '');
// 받은 걷기 'p' → [x, z, yaw] (m 단위) | null
export function cleanPos(m, max = 3000) {
  if (int(m.x, -max, max) == null || int(m.z, -max, max) == null) return null;
  return [m.x / 100, m.z / 100, fin(m.y) ? m.y : null];
}

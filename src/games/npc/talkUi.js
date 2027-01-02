// 🧭 숨은 단골들 — 말하기 화면 + 단골 수첩 (design.md 0장 조용한 모양). 화면 조각만: 무엇을 보일지는 부르는 쪽이 넘김
import './npc.css';
import { LEAD } from './hints.js';
import { FOUND, MASTER, NPC, NPCS, PARTY, REWARDS, allStep, fmt } from './data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const NUM = ['첫 번째', '두 번째', '세 번째', '네 번째', '마지막'];
// 보상 한 줄 → [글, 금색으로 쓸 것인가]
export function rewardParts(n, i) {
  const r = REWARDS[i], L = [`<b>${fmt(r.coins)}</b>코인`]; if (r.free) L.push(`무료 뽑기 <b>${r.free}</b>회`);
  if (r.item === 'title') L.push(`칭호 ‘${esc(n.title)}’`); else if (r.item) L.push(esc(n.items[r.item])); return L;
}
const more = (big) => (big == null ? '' : ` (지금 ${big}마리)`); // 낚시 영감 ⑤: 대물 대신 모으는 월척
const bar = (v, max) => `<span class="nq-bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></span>`;

// 말하기: v = { npc, step(0~4)|null, prog, stage:'hello'|'offer'|'doing'|'done'|'got'|'end', btn, got: [작은 글, 큰 글, 덧말], subs: [[하는 일, 글]] }  (할 말은 그 사람 머리 위 말풍선 = 부르는 쪽)
export function talkHtml(v) {
  const n = v.npc, q = v.step != null ? n.quests[v.step] : null; let mid = '';
  if (v.got) mid = `<div class="nq-ask"><small>${esc(v.got[0])}</small><strong>${v.got[1]}</strong>${v.got[2] ? `<p>${esc(v.got[2])}</p>` : ''}</div>`;
  else if (q && ['offer', 'doing', 'done'].includes(v.stage)) {
    mid = `<div class="nq-ask"><small>${NUM[v.step]} 부탁</small><strong>${esc(q[0])}</strong>${v.stage === 'offer' ? '' : `<div class="nq-prog">${bar(v.prog, q[1])}<span><b>${fmt(v.prog)}</b> / ${fmt(q[1])}${q[2]}</span></div>`}${q[5] ? `<p>${esc(q[5])}${more(v.stage === 'offer' ? null : v.big)}</p>` : ''}<p>${rewardParts(n, v.step).join('<i>·</i>')}</p></div>`;
  }
  const subs = v.subs || (v.stage === 'offer' ? [['close', '나중에']] : []);
  return `<div class="nq-talk"><div class="nq-who"><h2>${esc(n.name)}</h2><span>${esc(n.role)}</span></div>${mid}
    <div class="nq-acts"><button class="nq-main" data-act="next"${v.busy ? ' disabled' : ''}><kbd>E</kbd>${esc(v.btn)}</button>${subs.map(([k, t]) => `<button class="nq-sub" data-act="${k}">${esc(t)}</button>`).join('')}</div></div>`;
}

// 수첩: s = { id: { found, step(끝낸 수 0~5), on(받았나), prog, rows(별 보는 사람의 수수께끼 [[글, 찾았나]]) } } · pics = { id: 얼굴 그림 주소 } · sel = 고른 사람 · ids = 지금 나와 있는 사람
// more = { log(나눈 이야기를 펼쳤나), open(못 찾은 사람의 소문들 — hints.js openRumors), told(id) → [③ 소문, ⑤ 소문] }
// 못 찾은 사람은 모두 똑같은 빈 그림자. 들은 소문만 적힘(12/27 사용자), 장소는 찾은 뒤에만 보임
const SHADOW = '<svg class="nb-who" viewBox="0 0 66 74" aria-hidden="true"><circle cx="33" cy="30" r="15"/><path d="M7 74c0-17 11-26 26-26s26 9 26 26z"/></svg>';
// 맨 아래 줄: 잔치·정복 (모두 나와 있을 때만). got = 받았나 { party, master } | null
const goals = (s, ids, got) => (ids.length < NPCS.length ? '' : `<footer>${[PARTY, MASTER].map((e) => { const k = allStep(s, ids, e.step); return `<div><strong>${esc(e.name)}</strong><span>모두의 ${NUM[e.step - 1]} 부탁까지</span>${got?.[e.id] ? '<em>받았어요</em>' : k === ids.length ? '<em>김제빵에게 가 보세요</em>' : `<span><b>${k}</b> / ${ids.length}명</span>`}</div>`; }).join('')}</footer>`);
// 나눈 이야기: 이미 들은 말만 (첫인사 → 부탁하는 말 → 다 했을 때 말 → 소문)
function logHtml(n, me, told) {
  const say = (t) => `<p>${esc(t)}</p>`, part = (h, L) => `<section><h4>${h}</h4>${L.map(say).join('')}</section>`;
  return `<div class="nb-log">${part('처음 만난 날', n.hello)}${n.quests.map((q, i) => (i < me.step || (i === me.step && me.on) ? part(`${NUM[i]} 부탁`, [q[3], ...(i < me.step ? [q[4]] : []), ...(i < me.step && told?.[i === 2 ? 0 : i === 4 ? 1 : 9] ? [LEAD[n.id], told[i === 2 ? 0 : 1]] : [])]) : '')).join('')}</div>`;
}
export function bookHtml(s, pics, sel, ids = NPCS.map((n) => n.id), got = null, x2 = {}) {
  const all = ids.map((id) => NPC[id]), L = [...all.filter((n) => s[n.id]?.found), ...all.filter((n) => !s[n.id]?.found).map(() => null)]; // 못 찾은 사람은 뒤에 이름 없이
  const hid = all.filter((n) => n.hidden), found = hid.filter((n) => s[n.id]?.found).length, n = s[sel]?.found ? NPC[sel] : sel?.[0] === '?' && L.includes(null) ? null : L[0], me = (n && s[n.id]) || {};
  const R = x2.open || [], lostN = L.filter((x) => !x).length, pick = Math.min(lostN - 1, +(sel?.slice(1) || 0)), rumor = R[pick]; let k = 0; // 소문을 들은 칸이 먼저
  const list = L.map((x) => {
    if (!x) { const i = k++; return `<button class="nb-one dark ${!n && i === pick ? 'on' : ''}" data-npc="?${i}">${SHADOW}<span><b>아직 못 찾은 단골</b>${R[i] ? '<small>소문을 들었어요</small>' : ''}</span></button>`; }
    const m = s[x.id], ready = m.on && m.prog >= x.quests[m.step]?.[1];
    return `<button class="nb-one ${x === n ? 'on' : ''}" data-npc="${x.id}"><img src="${pics[x.id] || ''}" alt=""><span><b>${esc(x.name)}</b><small>${ready ? '<em>다 했어요, 돌아가 보세요</em>' : m.step >= 5 ? '부탁을 모두 들어줬어요' : m.on ? esc(x.quests[m.step][0]) : '새 부탁이 있어요'}</small></span><span class="nb-dots">${x.quests.map((_, i) => `<i class="${i < (m.step || 0) ? 'on' : ''}"></i>`).join('')}</span></button>`;
  }).join('');
  const side = n
    ? `<div class="nb-head"><img src="${pics[n.id] || ''}" alt=""><div><h3>${esc(n.name)}</h3><p>${esc(n.role)}</p><p class="dim">${me.home ? '겨울 마을로 이사했어요' : `${esc(n.map)}, ${esc(n.place)}`}</p></div><button class="nq-sub" data-act="log">${x2.log ? '부탁 보기' : '나눈 이야기'}</button></div>
      ${x2.log ? logHtml(n, me, x2.told?.(n.id)) : `<ol class="nb-steps">${n.quests.map((q, i) => { const st = i < me.step ? 'done' : i === me.step ? 'now' : 'later'; return `<li class="${st}"><span class="num">${i + 1}</span><div><strong>${st === 'later' ? '아직 비밀' : esc(q[0])}</strong>${st === 'now' && me.on ? `<div class="nq-prog">${bar(me.prog, q[1])}<span><b>${fmt(me.prog)}</b> / ${fmt(q[1])}${q[2]}</span></div>${q[5] ? `<small>${esc(q[5])}${more(me.big)}</small>` : ''}` : ''}${st === 'now' && !me.on ? '<small>찾아가서 말을 걸면 부탁을 들을 수 있어요</small>' : ''}</div><p>${st === 'done' ? '받았어요' : rewardParts(n, i).join('<br>')}</p>${st === 'now' && me.rows ? `<ul class="nb-riddle">${me.rows.map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${esc(t)}${ok ? '<b>찾았어요</b>' : ''}</li>`).join('')}</ul>` : ''}</li>`; }).join('')}</ol>`}`
    : `<div class="nb-hint">${SHADOW}<h3>아직 못 찾은 단골</h3>${rumor ? rumor.map((r) => `<p>${esc(r.text)}</p><small>${esc(NPC[r.who].name)}에게 들었어요</small>`).join('') : '<p>어디에 있는지는 아무도 몰라요.</p><small>단골의 세 번째, 마지막 부탁을 끝내면 소문을 들을 수 있어요</small>'}<small>찾으면 <b>${FOUND.coins}</b>코인</small></div>`;
  return `<div class="nb-back" data-act="close"></div><section class="nb" role="dialog" aria-label="단골 수첩"><header><h2>단골 수첩</h2><p>숨은 단골 <b>${found}</b> / ${hid.length}명</p><button class="nq-sub" data-act="close">닫기</button></header><div class="nb-body"><nav>${list}</nav><div class="nb-side">${side}</div></div>${goals(s, ids, got)}</section>`;
}

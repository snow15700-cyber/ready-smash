// 🧭 숨은 단골들 — 말하기 화면 + 단골 수첩 (design.md 0장 조용한 모양). 화면 조각만: 무엇을 보일지는 부르는 쪽이 넘김
import './npc.css';
import { FOUND, NPCS, REWARDS, fmt } from './data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const NUM = ['첫 번째', '두 번째', '세 번째', '네 번째', '마지막'];
// 보상 한 줄 → [글, 금색으로 쓸 것인가]
export function rewardParts(n, i) {
  const r = REWARDS[i], L = [`<b>${fmt(r.coins)}</b>코인`]; if (r.free) L.push(`무료 뽑기 <b>${r.free}</b>회`);
  if (r.item === 'title') L.push(`칭호 ‘${esc(n.title)}’`); else if (r.item) L.push(esc(n.items[r.item])); return L;
}
const bar = (v, max) => `<span class="nq-bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></span>`;

// 말하기: v = { npc, line, step(0~4)|null, prog, stage:'hello'|'offer'|'doing'|'done'|'end', btn, style:'A'|'B' }
export function talkHtml(v) {
  const n = v.npc, q = v.step != null ? n.quests[v.step] : null; let mid = '';
  if (q && v.stage !== 'hello' && v.stage !== 'end') {
    mid = `<div class="nq-ask"><small>${NUM[v.step]} 부탁</small><strong>${esc(q[0])}</strong>${v.stage === 'offer' ? '' : `<div class="nq-prog">${bar(v.prog, q[1])}<span><b>${fmt(v.prog)}</b> / ${fmt(q[1])}${q[2]}</span></div>`}<p>${rewardParts(n, v.step).join('<i>·</i>')}</p></div>`;
  }
  return `<div class="nq-talk ${v.style}"><div class="nq-who"><h2>${esc(n.name)}</h2><span>${esc(n.role)}</span></div>${v.style === 'B' ? `<p class="nq-line">${esc(v.line)}</p>` : ''}${mid}
    <div class="nq-acts"><button class="nq-main" data-act="next"><kbd>E</kbd>${esc(v.btn)}</button>${v.stage === 'offer' ? '<button class="nq-sub" data-act="close">나중에</button>' : ''}</div></div>`;
}

// 수첩: s = { id: { found, step(끝낸 수 0~5), on(받았나), prog } } · pics = { id: 그림 주소 } · sel = 고른 사람
export function bookHtml(s, pics, sel) {
  const found = NPCS.filter((n) => n.hidden && s[n.id]?.found).length, total = NPCS.filter((n) => n.hidden).length, n = NPCS.find((x) => x.id === sel) || NPCS[0], me = s[n.id] || {};
  const list = NPCS.map((x) => { const m = s[x.id] || {}, ready = m.on && m.prog >= x.quests[m.step]?.[1]; return `<button class="nb-one ${x.id === n.id ? 'on' : ''} ${m.found ? '' : 'dark'}" data-npc="${x.id}"><img src="${pics[x.id + '_b'] || ''}" alt=""><span><b>${m.found ? esc(x.name) : '아직 못 찾은 단골'}</b><small>${!m.found ? esc(x.map) + ' 어딘가' : ready ? '<em>다 했어요, 돌아가 보세요</em>' : m.step >= 5 ? '부탁을 모두 들어줬어요' : m.on ? esc(x.quests[m.step][0]) : '새 부탁이 있어요'}</small></span><span class="nb-dots">${x.quests.map((_, i) => `<i class="${i < (m.step || 0) ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('');
  const side = me.found
    ? `<div class="nb-head"><img src="${pics[n.id + '_b'] || ''}" alt=""><div><h3>${esc(n.name)}</h3><p>${esc(n.role)}</p><p class="dim">${esc(n.map)}, ${esc(n.place)}</p></div></div>
      <ol class="nb-steps">${n.quests.map((q, i) => { const st = i < me.step ? 'done' : i === me.step ? 'now' : 'later'; return `<li class="${st}"><span class="num">${i + 1}</span><div><strong>${st === 'later' ? '아직 비밀' : esc(q[0])}</strong>${st === 'now' && me.on ? `<div class="nq-prog">${bar(me.prog, q[1])}<span><b>${fmt(me.prog)}</b> / ${fmt(q[1])}${q[2]}</span></div>${q[5] ? `<small>${esc(q[5])}</small>` : ''}` : ''}${st === 'now' && !me.on ? '<small>찾아가서 말을 걸면 부탁을 들을 수 있어요</small>' : ''}</div><p>${st === 'done' ? '받았어요' : rewardParts(n, i).join('<br>')}</p></li>`; }).join('')}</ol>`
    : `<div class="nb-hint"><img class="dark" src="${pics[n.id] || ''}" alt=""><h3>아직 못 찾은 단골</h3><p>${esc(n.hint)}</p><small>가까이 가면 소리가 들려요. 찾으면 <b>${FOUND.coins}</b>코인</small></div>`;
  return `<div class="nb-back" data-act="close"></div><section class="nb"><header><h2>단골 수첩</h2><p>숨은 단골 <b>${found}</b> / ${total}명</p><button class="nq-sub" data-act="close">닫기</button></header><div class="nb-body"><nav>${list}</nav><div class="nb-side">${side}</div></div><footer>모두의 세 번째 부탁까지 들어주면 김제빵의 겨울 잔치가 열려요.</footer></section>`;
}

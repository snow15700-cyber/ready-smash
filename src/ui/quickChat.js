// 💬 광장 빠른 채팅 화면 — 로켓 리그식 (docs/dev/chat.md 0장 · 4장 1단계)
// - 💬 채팅 단추 = 작은 키캡 줄 [1 💬][2 ↩][3 🏓]…[0 😀] 보이기/숨기기
// - 숫자(또는 키캡 누르기) = 그 분류 목록 → 목록이 열린 채 숫자 = 그 문구를 바로 보냄 (확인 없음)
// - PC는 줄이 닫혀 있어도 숫자 키로 바로 열림 · Esc = 닫기 · 가만히 6초면 목록 닫힘
// - 2번 = 15m 안에서 8초 안에 나한테 온 말에 대답 (그동안 2 키캡이 노랗게 빛남)
// - 🙋 콜 단추 (2단계): '같이 하자' 말이 오면 말한 사람 발밑에 [🏓 콜!] + 8초 막대 → 누르면(= `2`→`1`) 대답 + 그 자리로 걸어감 · `2`→`2` 거절이면 단추 닫힘
import { account, myEquip } from '../account.js';
import { ITEM, emoteSlots, swatch } from '../items.js';
import { ic } from '../icons.js';
import { CATS, SLOT_A, SLOT_Q, answerListFor, callButtons, meaningOf, myPhrase, phraseHint, phraseText, sceneList } from './plazaChat.js';
import { $, IS_MOBILE, esc } from './state.js';

const HEAR_M = 15, HEAR_MS = 8000, IDLE_MS = 6000;

// deps = { say(c) → true면 보냄, canKey() → 지금 숫자 키를 받아도 되나, ctx() → 장면, emote(key) → true면 함, openCloset(), click(),
//          screenOf(id) → [x, y] 화면 자리(발밑) | null, accept(id, c) → 초대 수락 행동(걸어가기·탁구대 서기) }
export function initQuickChat(deps) {
  const list = $('pz-phrases');
  const bar = document.createElement('div');
  bar.id = 'pz-qbar';
  bar.className = 'pz-qbar hidden';
  bar.setAttribute('data-emoji', '');
  const wide = (k) => k === 1 || k === 2; // 1·2만 글자까지 (나머지는 그림만 — 작게)
  bar.innerHTML = CATS.map((c) => `<button type="button" class="qk${wide(c.k) ? ' wide' : ''}" data-qk="${c.k}" title="${c.name}"><b>${c.k}</b><span>${c.ic}</span>${wide(c.k) ? `<em>${c.name}</em>` : ''}</button>`).join('');
  list.after(bar); // 목록 바로 아래 (❄️ 눈싸움 단추가 💬 단추를 줄로 감싸도 괜찮게)
  list.classList.add('pz-qlist');

  let open = null; // 열린 분류 번호 | null
  let items = []; // 지금 목록의 [{ c } | { emo }]
  let heard = null; // { id, nick, c, t, mine }
  let myLast = null; // 내가 마지막으로 한 말 번호 (대답이 내 초대에 온 건지 보려고)
  let idle = 0, heardTimer = 0, byBtn = false;
  let pop = null; // 🙋 콜 단추 { el, id, c, t }

  function dropPop() { pop?.el.remove(); pop = null; }
  function showPop(h) {
    dropPop();
    const btns = callButtons(h.c);
    if (!btns) return;
    const el = document.createElement('div');
    el.className = 'pz-callpop';
    el.setAttribute('data-emoji', '');
    el.innerHTML = btns.map((c, i) => `<button type="button" data-cb="${c}"${i === 0 ? ' class="go"' : ''}>${esc(phraseText(String(c)) || '')}</button>`).join('') + '<i></i>';
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cb]');
      if (!b) return;
      e.stopPropagation();
      deps.click();
      reply(+b.dataset.cb);
    });
    document.body.appendChild(el);
    pop = { el, id: h.id, c: h.c, t: h.t };
    place();
  }
  // 대답 보내기 (2번 목록·콜 단추 같이): 수락이면 행동까지 · 무엇이든 대답하면 콜 단추 닫힘
  function reply(c) {
    const h = fresh();
    if (!deps.say(c)) return false;
    myLast = c;
    if (h) {
      if (meaningOf(h.c) === 'invite' && meaningOf(String(c)) === 'accept') deps.accept(h.id, h.c);
      heard = null;
    }
    dropPop();
    paintKeys();
    return true;
  }
  function place() {
    if (!pop) return;
    if (Date.now() - pop.t > HEAR_MS) { dropPop(); return; }
    const xy = deps.screenOf(pop.id);
    if (!xy) { pop.el.style.display = 'none'; return; }
    const zk = pop.el.currentCSSZoom || 1; // 🔍 화면 80%(uiScale.css)면 자리 숫자도 나눔
    pop.el.style.display = '';
    pop.el.style.left = `${xy[0] / zk}px`;
    pop.el.style.top = `${xy[1] / zk}px`;
  }

  const barShown = () => !bar.classList.contains('hidden');
  const fresh = () => (heard && Date.now() - heard.t < HEAR_MS ? heard : null);
  function showBar(on) { bar.classList.toggle('hidden', !on); if (!on) closeList(); }
  function closeList() { open = null; list.classList.add('hidden'); clearTimeout(idle); paintKeys(); }
  function poke() { clearTimeout(idle); idle = setTimeout(() => { if (!list.matches(':hover')) { closeList(); if (!byBtn) showBar(false); } else poke(); }, IDLE_MS); }
  function paintKeys() {
    for (const b of bar.querySelectorAll('[data-qk]')) b.classList.toggle('on', +b.dataset.qk === open);
    bar.querySelector('[data-qk="2"]').classList.toggle('hear', !!fresh());
  }

  function row(n, c, tag) {
    const p = myPhrase(c);
    return p ? `<button type="button" class="ql" data-qn="${n}"><b>${n}</b><span>${esc(p.text)}</span>${tag ? `<i>${tag}</i>` : ''}</button>`
      : `<button type="button" class="ql off" disabled><b>${n}</b><span>${esc(phraseHint(c))}</span>${tag ? `<i>${tag}</i>` : ''}</button>`;
  }
  function render(k) {
    const cat = CATS.find((c) => c.k === k);
    let head = cat.title || `${cat.ic} ${cat.name}`, sub = '', body = '';
    items = [];
    if (k === 1) {
      const s = sceneList(deps.ctx());
      sub = `<span class="qs">${esc(s.label)}</span>`;
      items = s.list.map((c) => ({ c }));
      body = s.list.map((c, i) => row(i + 1, c, SLOT_Q[i])).join('');
    } else if (k === 2) {
      const h = fresh();
      const l = answerListFor(h);
      if (h) sub = `<div class="qto">↩ ${esc(h.nick)}님에게 — "${esc(phraseText(String(h.c), h.v) || '')}"</div>`;
      items = l.map((c) => ({ c }));
      body = l.map((c, i) => row(i + 1, c, SLOT_A[i])).join('');
    } else if (cat.emote) {
      if (!account.loggedIn) body = '<p class="qmsg">로그인하면 감정표현을 쓸 수 있어요</p>';
      else {
        const slots = emoteSlots(myEquip());
        slots.forEach((id, i) => {
          const it = id && ITEM[id];
          items.push(it ? { emo: it.emote } : {});
          body += it ? `<button type="button" class="ql emo g-${it.grade}" data-qn="${i + 1}"><b>${i + 1}</b>${swatch(it)}<span>${esc(it.name)}</span></button>`
            : `<button type="button" class="ql off" disabled><b>${i + 1}</b><span>빈칸</span></button>`;
        });
        body += `<button type="button" class="ql go" data-qdress>${ic('hand')} 옷장에서 바꾸기</button>`;
      }
    } else {
      items = cat.list.map((c) => ({ c }));
      body = cat.list.map((c, i) => row(i + 1, c)).join('');
    }
    const keyTip = IS_MOBILE ? '' : '<p class="qtip">숫자 = 바로 보내기 · Esc = 닫기</p>';
    list.innerHTML = `<div class="qh"><b>${k}</b>${esc(head)}${k === 1 ? sub : ''}</div>${k === 2 ? sub : ''}${body}${keyTip}`;
  }
  function openCat(k) {
    if (open === k) { closeList(); return; }
    open = k;
    render(k);
    list.classList.remove('hidden');
    if (!barShown()) showBar(true);
    paintKeys();
    poke();
  }
  function choose(n) {
    const it = items[n - 1];
    if (!it) return false;
    if (it.emo) { if (deps.emote(it.emo)) done(); return true; }
    if (!it.c || !myPhrase(it.c)) return false;
    if (open === 2) { if (reply(it.c)) done(); return true; }
    if (deps.say(it.c)) { myLast = it.c; done(); }
    return true;
  }
  function done() { closeList(); if (!byBtn) showBar(false); }

  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-qk]');
    if (!b) return;
    e.stopPropagation();
    deps.click();
    openCat(+b.dataset.qk);
  });
  list.addEventListener('click', (e) => {
    if (e.target.closest('[data-qdress]')) { deps.click(); done(); deps.openCloset(); return; }
    const b = e.target.closest('[data-qn]');
    if (b) { e.stopPropagation(); choose(+b.dataset.qn); }
  });
  list.addEventListener('pointermove', poke, { passive: true });
  $('btn-say').addEventListener('click', (e) => {
    e.stopPropagation();
    deps.click();
    if (barShown()) { byBtn = false; showBar(false); } else { byBtn = true; showBar(true); }
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.pz-chat')) { byBtn = false; showBar(false); } });

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.code === 'Escape' && (open !== null || barShown())) { byBtn = false; showBar(false); return; }
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (!m || !deps.canKey()) return;
    const n = +m[1];
    e.preventDefault();
    if (open !== null && n >= 1 && n <= items.length) { choose(n); return; } // 목록이 열린 채 숫자 = 바로 보냄
    openCat(n);
  }, true); // 창(window) 먼저 받기 — 다른 곳이 Esc를 막아도 채팅은 닫히게

  return {
    // 누가 말함 (ui/plaza.js onMsg). 15m 안이면 2번 대답 대상
    heard(p, c, v, dist) {
      if (!(dist <= HEAR_M)) return;
      heard = { id: p.id, nick: p.nick, c, v, t: Date.now(), mine: myLast };
      clearTimeout(heardTimer);
      heardTimer = setTimeout(paintKeys, HEAR_MS + 30);
      const k2 = bar.querySelector('[data-qk="2"]');
      k2.classList.remove('hear'); void k2.offsetWidth; // 막대 다시 처음부터
      paintKeys();
      if (open === 2) render(2);
      if (callButtons(c)) showPop(heard); else if (pop && pop.id === p.id) dropPop();
    },
    frame() { if (pop) place(); }, // 광장 매 프레임 (단추가 있을 때만 일함)
    close() { byBtn = false; showBar(false); },
    hide() { byBtn = false; showBar(false); dropPop(); }, // 광장을 떠날 때
  };
}

import { ic } from '../icons.js';
import { account, myEquip } from '../account.js';
import { noteMatch } from './plazaChat.js';
import { setOf, setAmount } from '../sets.js';
import { tierOf } from '../physics.js';
import { BOOST, boostAt, breakBonusAt } from '../breaks.js';
import { aiCoins } from './ai.js';
import { crowdRoar } from './cheer.js';
import { backToRoom, playerNames, room, saveResult } from './room.js';
import { $, QUIET_M, esc, game } from './state.js';
import { countUp } from '../util.js';

const GRADE_TEXT = { perfect: 'PERFECT!', good: 'GOOD', bad: 'BAD', block: 'BLOCK', miss: 'MISS', rising: 'RISING!', drop: 'DROP', counter: 'COUNTER!' };
let toastTimer = 0;

let lastScore = null; // 점수가 바뀌면 관중 함성

// 넘김식 점수판 숫자 카드: 위 반(새 숫자) · 아래 반(옛 숫자) 위에서 날개 두 장이 차례로 넘어감 (CSS .fc.go)
const flipCard = (side) => `<div class="fc" data-side="${side}"><div class="fh up"><span></span></div><div class="fh dn"><span></span></div><div class="fh up f1"><span></span></div><div class="fh dn f2"><span></span></div></div>`;
function setFlip(el, val) {
  if (!el) return;
  const v = String(val), old = el.dataset.v;
  const [up, dn, f1, f2] = el.querySelectorAll('span');
  el.classList.toggle('two', v.length > 1 || (old || '').length > 1);
  if (old === v) return;
  el.dataset.v = v;
  clearTimeout(el._t);
  el.classList.remove('go');
  if (old === undefined) { up.textContent = dn.textContent = v; return; } // 처음엔 넘기지 않고 바로
  up.textContent = f2.textContent = v;
  dn.textContent = f1.textContent = old;
  void el.offsetWidth; // 애니메이션 다시 시작
  el.classList.add('go');
  el._t = setTimeout(() => { dn.textContent = v; el.classList.remove('go'); el.classList.toggle('two', v.length > 1); }, 460);
}
let lastRally = -1, lastRallyHot = false, lastRallyLv = 0;
export const resetScore = () => { lastScore = null; lastRally = -1; lastRallyHot = false; lastRallyLv = 0; };
let resultTimer = 0, resultTick = 0, resultUp = 0, resultBack = 0, resultAt = 0;

// 방금 받은 코인 (경기 결과 아래 — 경기 끝 결과 화면과 광장 탁구대 자리 판이 같이 씀)
export function coinsHTML(r) {
  if (!account.loggedIn) return '<small>로그인하면 경기마다 코인을 모을 수 있어요</small>';
  const c = r.coins;
  if (!c && r.noCoins) return ''; // 기록이 안 남는 판 (너무 빨리 끝남 등 — 알림으로 이유를 보여 줌)
  if (!c) return r.checking ? '<small>상대 결과 확인 중…</small>' : '<small>코인 정산 중…</small>';
  const line = (list) => list.map((i) => `${esc(i.label).replace(/^☕\s*/, ic('coffee') + ' ')}${i.coins ? ` +${i.coins}` : ''}`).join(' · ');
  const mis = c.items.filter((i) => i.mission);
  return `<b><i class="coin-dot"></i> <span class="c-num">+${c.total}</span> 코인</b><small>${line(c.items.filter((i) => !i.mission))}</small>`
    + (mis.length ? `<span class="rc-mission">${ic('target')} 미션 달성! ${line(mis)}</span>` : '');
}

export const hud = {
  score(s, deuce) {
    if (!game) return;
    const me = game.mySide, op = 1 - me;
    if (lastScore && (lastScore[0] !== s[0] || lastScore[1] !== s[1])) crowdRoar();
    const myLabel = game.spectator ? esc(game.names[me]) : game.mode === '2v2' ? '우리 팀' : '나';
    const box = $('scoreboard');
    const key = `${me}|${myLabel}|${game.names[op]}`;
    if (box.dataset.key !== key || !box.firstChild) { // 넘김식 점수판 틀은 한 번만 만들고, 숫자 카드만 넘김
      const col = (side, label) => `<div class="sb-col t${side}">${flipCard(side)}<div class="sb-name"><i></i><b>${label}</b></div></div>`;
      box.innerHTML = '<div class="sbA"><i class="sb-ring l"></i><i class="sb-ring r"></i>'
        + col(me, myLabel) + '<i class="sb-colon">:</i>' + col(op, esc(game.names[op]))
        + '<em class="sb-deuce hidden">듀스!</em></div>';
      box.dataset.key = key;
    }
    for (const side of [0, 1]) setFlip(box.querySelector(`.fc[data-side="${side}"]`), s[side]);
    box.querySelector('.sb-deuce').classList.toggle('hidden', !deuce);
    lastScore = [...s];
  },
  stats(st) {
    if (!game) return;
    const isHot = st.rally >= 6; // 랠리 6회부터 몰입 연출과 함께 🔥
    const hot = isHot ? ' hot' : '';
    const lv = game.mode === 'ai' ? 0 : tierOf(st.rally); // 랠리 단계 10·20·30회 (판정이 빡빡해짐, 혼자 하기는 없음)
    const fire = isHot ? ic('flame').repeat(Math.max(1, lv)) + ' ' : '';
    const box = $('stats');
    let card = box.querySelector('.st-rally');
    if (!card) {
      box.innerHTML = '<div class="st-rally"><span></span><b></b></div>';
      card = box.querySelector('.st-rally');
      card.dataset.label = '';
      card.dataset.rally = '';
    }
    const baseCls = `st-rally${hot}${lv ? ` lv${lv}` : ''}`;
    const labelHtml = `${fire}랠리`;
    if (card.dataset.label !== labelHtml) {
      card.querySelector('span').innerHTML = labelHtml;
      card.dataset.label = labelHtml;
    }
    const numEl = card.querySelector('b');
    const rVal = String(st.rally);
    if (card.dataset.rally !== rVal) {
      numEl.textContent = rVal;
      card.dataset.rally = rVal;
    }
    const inc = lastRally >= 0 && st.rally > lastRally;
    const tierUp = lastRally >= 0 && ((isHot && !lastRallyHot) || lv > lastRallyLv);
    if (inc) {
      numEl.classList.remove('bump');
      void numEl.offsetWidth;
      numEl.classList.add('bump');
    } else if (st.rally === 0) {
      numEl.classList.remove('bump');
    }
    if (tierUp) {
      card.className = baseCls;
      void card.offsetWidth;
      card.className = `${baseCls} tier-pop`;
    } else if (card.className !== `${baseCls} tier-pop` || st.rally === 0) {
      card.className = baseCls;
    }
    lastRally = st.rally;
    lastRallyHot = isHot;
    lastRallyLv = lv;
    let proEl = box.querySelector('.st-pro');
    let sub = box.querySelector('.st-sub');
    if (game.pro) {
      if (!proEl) {
        proEl = document.createElement('span');
        proEl.className = 'st-pro';
        proEl.textContent = '숙련자';
        box.insertBefore(proEl, sub || null);
      }
    } else if (proEl) {
      proEl.remove();
    }
    if (game.mode === 'ai') {
      const subHtml = game.pro
        ? `<span>${ic('trophy')} 이번 판 최고 ${st.best}</span><span>${ic('sparkle')} Perfect ${st.perfects}</span><span class="pro-note">숙련자 연습 · 기록 미반영</span>`
        : (() => {
          const aiSet = setOf(myEquip()); // 24: 세트 보너스 (꿀잠 = 혼자 하기 +15%, 휴가 중 = 탁구 코인 +25% — 12/14)
          return `<span>${ic('trophy')} 최고 ${st.best}</span><span>${ic('sparkle')} Perfect ${st.perfects}</span>${account.loggedIn ? `<span class="coin"><i class="coin-dot"></i> +${aiCoins}</span>` : ''}${account.loggedIn && boostAt() ? `<span class="brk">${ic('gift')} 이번 주 +${BOOST.pct}%</span>` : ''}${account.loggedIn && !boostAt() && breakBonusAt() ? `<span class="brk">${ic('coffee')} 쉬는 시간 +${aiSet?.set.kind === 'break' ? 50 + setAmount(aiSet.set, aiSet.full) : 50}%</span>` : ''}${account.loggedIn && (aiSet?.set.kind === 'ai' || aiSet?.set.kind === 'coin') ? `<span class="brk">${ic('sparkle')} ${esc(aiSet.set.name)} +${setAmount(aiSet.set, aiSet.full)}%</span>` : ''}`;
        })();
      if (!sub) { sub = document.createElement('div'); sub.className = 'st-sub'; box.appendChild(sub); }
      if (sub.dataset.h !== subHtml) { sub.innerHTML = subHtml; sub.dataset.h = subHtml; }
    } else if (sub) {
      sub.remove();
    }
  },
  hint(text) { $('hint').textContent = QUIET_M ? text.replace('클릭해서', '눌러서').replace('마우스를 누른 채로', '손가락을 댄 채') : text; }, // 📱 손가락 말로
  turn(text) {
    const el = $('turn');
    el.className = '';
    void el.offsetWidth; // 애니메이션 다시 시작
    el.textContent = text;
    el.className = 'show';
  },
  judge(grade, text) {
    const el = $('judge');
    el.className = '';
    void el.offsetWidth; // 애니메이션 다시 시작
    el.textContent = text || GRADE_TEXT[grade];
    el.className = `show ${grade}`;
  },
  toast(text, ms = 1800) {
    const el = $('toast');
    el.textContent = QUIET_M ? text.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '') : text; // 📱 그림 글자 없이
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  },
  // 경기 끝 결과 화면 (emotes.md 4단계): ① 가운데 결과 띠(결과 + 내 정산) + 이긴 사람 도열 → ② upAt초에 띠가 위로 올라가 작고 살짝 투명하게,
  // 이긴 사람 승리 포즈 (3D는 src/victory.js). 길이는 이긴 사람이 포즈를 고른 뒤에 정해져서 resultTime으로 따로 받음
  gameOver(win, score) {
    const me = game.mySide;
    const el = $('result');
    hud.hint(''); // 결과 띠 뒤로 '서브 토스' 안내가 비치지 않게
    $('hud').classList.add('over'); // 결과 화면 동안 위 점수판·랠리 칸 숨김 (점수는 아래 띠에, 승리 포즈 글자가 가려지지 않게)
    el.className = win ? 'win' : 'lose';
    clearTimeout(resultUp); clearTimeout(resultTimer); clearTimeout(resultBack);
    resultAt = performance.now();
    $('result-title').textContent = win ? '🏆 승리!' : '😢 아쉬워요';
    $('result-score').textContent = `${score[me]} : ${score[1 - me]}`;
    const r0 = room;
    const coins = $('result-coins');
    let lastCoinsHtml = null;
    const showCoins = () => {
      const h = r0 ? coinsHTML(r0) : '';
      if (h === lastCoinsHtml) return;
      lastCoinsHtml = h;
      coins.innerHTML = h;
      const tot = r0?.coins?.total, numEl = coins.querySelector('.c-num');
      if (numEl && tot > 0) countUp(numEl, 0, tot, { ms: 520, prefix: '+' });
    };
    showCoins();
    clearInterval(resultTick);
    resultTick = setInterval(showCoins, 250); // 정산이 늦게 오면 '정산 중…' → 코인으로 바뀜
    if (room) {
      saveResult(room.mode, win, game.stats, game.achSummary(score));
      noteMatch(win, game.ach?.rallyMax); // 💬 채팅 '경기 끝' 장면·'랠리 O회' (ui/plazaChat.js)
      room.final = { win, me, score: [score[0], score[1]], names: playerNames() }; // 📜 광장 기록 창 '○○님이 ○○님을 이겼어요' (ui/plaza.js onEnd)
      room.result = win ? `🏆 승리! ${score[me]} : ${score[1 - me]}` : `😢 패배 ${score[me]} : ${score[1 - me]}`;
    }
  },
  // 결과 화면 길이(dur초)·띠가 위로 올라가는 시각(upAt초, null이면 안 올라감) — 둘 다 gameOver부터 셈. 끝나면 광장으로
  // opts.myth = true면 컷신 동안 결과 띠를 숨겼다가 opts.showAt초(마지막 ~2초)에 작게 재노출
  resultTime(dur, upAt = null, opts = null) {
    const el = $('result'), past = (performance.now() - resultAt) / 1000;
    clearTimeout(resultUp); clearTimeout(resultTimer); clearTimeout(resultBack);
    if (opts?.myth) {
      el.classList.add('hidden');
      const showMs = Math.max(0, (opts.showAt ?? Math.max(0, dur - 2)) - past) * 1000;
      resultUp = setTimeout(() => { el.classList.remove('hidden'); el.classList.add('up'); }, showMs);
    } else if (upAt != null) {
      resultUp = setTimeout(() => el.classList.add('up'), Math.max(0, upAt - past) * 1000);
    }
    resultTimer = setTimeout(() => { el.classList.add('hidden'); $('hud').classList.remove('over'); clearInterval(resultTick); }, Math.max(0, dur - past) * 1000 - 100);
    const r0 = room;
    if (r0) resultBack = setTimeout(() => { if (room === r0 && room.inGame) backToRoom(); }, Math.max(0, dur - past) * 1000);
  },
};

// ⚔️ 검 강화 칸 (docs/dev/sword.md 3장) — 채팅 칸 안에 들어가는 화면. 결과는 api가 정함(시안 = 브라우저, 나중 = 서버)
//  api: { state(): { lv, funny, money, best, tries, funnies }, forge(): Promise<{ ok, lv, funny, changed }>, sell(): Promise<{ gain }> }
import './sword.css';
import { createForge } from './forge.js';
import { LEVELS, MAX, DANGER, FUNNY, fullName } from './rules.js';

const won = (n) => n.toLocaleString('ko-KR');
const pct = (r) => `${Math.round(r * 100)}%`;

export function mountForge(el, api) {
  el.innerHTML = `<div class="sw"><div class="sw-fig"><div class="sw-pic" title="망치질 중에 누르면 바로 결과가 나와요"><canvas width="110" height="116"></canvas></div><div class="sw-cap"></div></div>
    <div class="sw-info"><div class="sw-top"><span>남은 예산 <b class="sw-money"></b></span><span class="sw-stat"></span></div>
    <table></table><div class="sw-btns"><button class="pri"></button><button class="sell"></button></div><div class="sw-msg"></div><div class="sw-log"></div></div></div>`;
  const q = (s) => el.querySelector(s), box = q('.sw'), pic = q('.sw-pic');
  const forge = createForge(q('canvas')), go = q('.pri'), sell = q('.sell'), msg = q('.sw-msg'), log = q('.sw-log');
  let busy = false, sure = 0;

  // ── 표·단추 ──
  function render() {
    const s = api.state(), next = LEVELS[s.lv + 1], cur = LEVELS[s.lv];
    q('.sw-cap').textContent = `그림 1. 작업대 — ${fullName(s.lv, s.funny)}${s.funny ? ` (${FUNNY[s.funny].perk})` : ''}`;
    q('.sw-money').textContent = `${won(s.money)}원`;
    q('.sw-stat').textContent = s.tries ? `강화 ${won(s.tries)}번 · 최고 +${s.best}` : '';
    const rows = [`<tr class="now"><td>지금</td><td><b>${fullName(s.lv, s.funny)}</b></td><td class="n">${won(cur.sell)}</td></tr>`];
    if (next) {
      const nm = s.lv + 1 <= s.best ? next.name : '???'; // 아직 못 본 검은 이름을 숨김
      rows.push(`<tr><td>성공 <b>${pct(next.rate)}</b></td><td>${nm} +${s.lv + 1}</td><td class="n">${won(next.sell)}</td></tr>`);
      if (next.rate < 1) rows.push(s.lv + 1 >= DANGER
        ? `<tr><td class="risk">실패 <b>${pct(1 - next.rate)}</b></td><td class="risk">웃긴 검 +${s.lv - 1}</td><td class="n">${won(LEVELS[s.lv - 1].sell)}</td></tr>`
        : `<tr><td>실패 <b>${pct(1 - next.rate)}</b></td><td>그대로 (돈만 씀)</td><td class="n">${won(cur.sell)}</td></tr>`);
    }
    q('table').innerHTML = `<tr><th></th><th>도구</th><th class="n">파는 값</th></tr>${rows.join('')}`;
    const poor = next && s.money < next.cost;
    go.disabled = busy || !next || poor;
    go.innerHTML = !next ? '최고 단계<small>더 올릴 수 없어요</small>' : `강화하기<small>${poor ? `${won(next.cost - s.money)}원 모자라요` : `비용 ${won(next.cost)}원`}</small>`;
    sell.disabled = busy || !cur.sell;
    sell.classList.toggle('sure', sure > 0 && !busy);
    sell.innerHTML = !cur.sell ? '팔기<small>팔 수 없어요</small>' : sure > 0 && !busy ? '정말 팔기<small>검이 없어져요</small>' : `팔기<small>+${won(cur.sell)}원</small>`;
    pic.classList.toggle('busy', busy);
  }
  function say(text, cls = '') { msg.className = `sw-msg ${cls}`; msg.textContent = text; }
  function note(text) {
    const d = new Date(), row = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span');
    a.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; b.textContent = text;
    row.append(a, b); log.prepend(row);
    while (log.children.length > 40) log.lastChild.remove();
  }
  const calm = () => { clearTimeout(sure); sure = 0; };

  async function doForge() {
    if (busy) return;
    const from = api.state();
    if (!LEVELS[from.lv + 1] || from.money < LEVELS[from.lv + 1].cost) return;
    calm(); busy = true;
    const before = fullName(from.lv, from.funny), res = await api.forge();
    if (!res) { busy = false; render(); say('연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); return; }
    // 결과가 나오기 전에는 표에 결과를 안 보여 줌(돈만 먼저 줄어듦)
    go.disabled = sell.disabled = true; pic.classList.add('busy'); q('.sw-money').textContent = `${won(api.state().money)}원`;
    say(from.lv + 1 >= DANGER ? '김제빵이 숨을 참고 두드리는 중…' : '두드리는 중…');
    await forge.hammer(res, () => {
      render();
      const after = fullName(res.lv, res.funny);
      if (res.ok) { say(`${after} 완성! 지금 팔면 ${won(LEVELS[res.lv].sell)}원이에요.`, 'good'); note(`${before} → ${after}`); }
      else if (res.changed) { const f = FUNNY[res.funny]; say(`뿅! 검이 ${f.name}${f.josa} 변했어요. 다음에 성공하면 멋진 검으로 돌아와요.`, 'bad'); note(`${before} → ${after} (변함)`); }
      else { say('깡! 실패했지만 검은 그대로예요. 돈만 썼어요.', 'bad'); note(`${before} 실패 (그대로)`); }
    });
    busy = false; render();
    if (document.activeElement === document.body) go.focus({ preventScroll: true });
  }
  async function doSell() {
    const s = api.state();
    if (busy || !LEVELS[s.lv].sell) return;
    if (s.lv >= DANGER - 1 && !sure) { sure = setTimeout(() => { sure = 0; render(); }, 3000); render(); return; } // 비싼 검은 한 번 더 물어봄
    calm(); busy = true;
    const before = fullName(s.lv, s.funny), r = await api.sell();
    if (!r) { busy = false; render(); say('연결이 잠깐 끊겼어요. 다시 눌러 주세요.'); return; }
    go.disabled = sell.disabled = true; say('비싸게 사 갈 손님에게 포장하는 중…');
    await forge.sell(r.gain);
    busy = false; render(); say(`${won(r.gain)}원을 받았어요. 연습용 목검으로 다시 시작해요.`, 'good'); note(`${before} 판매 +${won(r.gain)}`);
  }
  go.onclick = doForge; sell.onclick = doSell; pic.onclick = () => busy && forge.skip();

  // ── 크기: 칸 폭·높이에 맞춤 ──
  function fit() {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const wide = w >= 480;
    box.classList.toggle('wide', wide); box.classList.toggle('tight', wide ? h < 285 : h < 500);
    pic.style.height = wide ? '' : `${Math.max(176, Math.min(260, h - 256))}px`;
    forge.resize(pic.clientWidth, pic.clientHeight);
  }
  const ro = new ResizeObserver(fit); ro.observe(el);
  const vis = () => forge.pause(document.hidden || !el.clientWidth);
  document.addEventListener('visibilitychange', vis);

  function sync(text) { const s = api.state(); calm(); forge.set(s); render(); if (text) say(text); }
  sync('검을 강화해 보세요. 비싸게 팔고 새로 시작할지, 더 도전할지는 내 마음대로!');
  fit(); vis();
  return { forge, render, sync, note, fit, pause: vis, doForge, get busy() { return busy; }, destroy() { ro.disconnect(); document.removeEventListener('visibilitychange', vis); forge.pause(true); } };
}

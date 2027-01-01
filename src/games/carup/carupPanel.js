// 🚗 강화 창·고르는 창·연출 글자 (docs/dev/carup.md 4-1 · 화면 모양 = docs/dev/design.md 0장 '조용한 모양', src/styles/quietCarup.css)
//  화면만 그림: 서버 부르기·3D는 plazaCarup.js
import { CM_CAR_PRICE } from '../commute/rules.js';
import { CARUP_CARS, CARUP_LEVELS, MAX_LEVEL } from './levels.js';
import { ENHANCE_TABLE, PART_COST, PROTECT_MIN_LV, bonusPctForCar, DENT_DROP } from './rules.js';

export const SHORT_NAME = { roadster: '로드스터', suv: 'SUV', light: '해치백', drift: '드리프트', time: '타임', sleigh: '눈썰매' };
const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
const fit = (el) => { const f = () => { const w = innerWidth, h = innerHeight; el.style.setProperty('--cu-s', Math.max(0.68, Math.min(1.25, w * 10 < h * 11 ? Math.max(0.85, Math.min(w / 760, h / 960)) : Math.min(w / 1600, h / 900))).toFixed(3)); }; f(); addEventListener('resize', f); }; // 세로로 긴 창은 글자가 너무 작아지지 않게
const pct = (p) => (p > 0 && p < 1 ? '1% 미만' : `${p < 10 && p % 1 ? +p.toFixed(1) : Math.round(p)}%`);
// 이번 강화로 갈 수 있는 단계마다의 확률 [{ lv, p, ok, dent }] · 좁은 화면에선 groups로 묶어 두세 줄
function odds(lv, ok, prot) {
  const out = [{ lv: lv + 1, p: ok, ok: true }], no = 100 - ok; if (!no) return out;
  if (prot) return [...out, { lv, p: no, keep: true }];
  ENHANCE_TABLE[lv].failDrops.forEach((d, i) => { if (d) out.push({ lv: i + 1, p: (no * d) / 100, dent: lv - i - 1 >= DENT_DROP }); });
  return out;
}
function groups(odd) {
  const g = (k, list, t) => { if (!list.length) return []; const L = list.map((o) => o.lv), a = Math.min(...L), b = Math.max(...L); return [{ k, p: list.reduce((n, o) => n + o.p, 0), t: t(a === b ? `${a}강` : `${a}~${b}강`) }]; };
  return [...g('ok', odd.filter((o) => o.ok), (n) => `성공 · ${n}`), ...g('keep', odd.filter((o) => o.keep), (n) => `실패 · ${n} 그대로`), ...g('', odd.filter((o) => !o.ok && !o.keep && !o.dent), (n) => `실패 · ${n}으로`), ...g('dent', odd.filter((o) => o.dent), (n) => `크게 실패 · ${n}으로, 찌그러짐`)];
}

// 코인 보호: 지금 단계에서 드는 값·할 수 있는지 (carup.md 5-8). 값은 서버가 준 것 (없으면 = 서버가 아직 옛 버전)
export function guardOf(w, lv, coins) {
  const cost = w?.protect_costs?.[lv - PROTECT_MIN_LV] || 0;
  const why = lv < PROTECT_MIN_LV ? `${PROTECT_MIN_LV}강부터 할 수 있어요` : !cost ? '아직 준비 중이에요' : coins < cost ? `코인이 모자라요 (${fmt(cost)}코인 필요)` : '';
  return { cost, why, can: !why };
}

// ── 고르는 창: 내 차 고르기(타고 다닐 차 = 전시대에 서는 차) + [차 강화하기] / [섬 드라이브](새 광장 섬만, on.ride) / [겨울 마을 출발]
//  on = { up, go, x, car(차) } · render({ guest, car(지금 내 차), cars: [{ id, lv, dented, own }]|null, fail })
let choice = null;
export const choiceOpen = () => !!choice;
export function closeChoice() { choice?.el.remove(); choice = null; }
export function openChoice(on) {
  closeChoice();
  const el = document.createElement('div'); el.id = 'carup-choice'; el.className = 'cu-root'; choice = { el };
  el.innerHTML = '<div class="cu-card" role="dialog" aria-label="내 차"></div>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (b?.disabled) return;
    if (b?.dataset.car) on.car(b.dataset.car); else if (e.target === el) on.x(); else if (b) on[b.dataset.do]?.();
  });
  fit(el); document.body.append(el); let first = true;
  return (s) => {
    const at = document.activeElement?.closest?.('#carup-choice') && document.activeElement.dataset.car, mine = s.cars?.find((c) => c.id === s.car);
    el.firstChild.innerHTML = `<h2>내 차</h2>
      ${s.guest ? '<p>강화는 로그인하면 할 수 있어요. 손님은 구경할 수 있어요.</p>' : `<p>타고 다닐 차를 고르세요. 여기에도 이 차가 서 있어요.</p>
      ${s.cars ? `<div class="cu-cars" role="radiogroup" aria-label="내 차">${s.cars.map((c) => `<button type="button" role="radio" data-car="${c.id}" aria-checked="${c.id === s.car}" class="${c.id === s.car ? 'on' : ''}${c.own ? '' : ' lock'}${c.dented ? ' dent' : ''}"><span>${SHORT_NAME[c.id]}</span><b>${!c.own ? (CM_CAR_PRICE[c.id] ? `${fmt(CM_CAR_PRICE[c.id])}코인` : '출석 선물') : c.lv ? `강화 ${c.lv}강` : '강화 없음'}</b></button>`).join('')}</div>
      <p class="cu-dim">${mine && !mine.lv ? '눈썰매는 타고 다닐 수만 있고 강화는 안 돼요.' : s.cars.every((c) => c.own) ? '' : s.cars.every((c) => c.own || !CM_CAR_PRICE[c.id]) ? '흐린 차는 아직 없는 차예요.' : '흐린 차는 아직 없는 차예요. 주차장의 09시까지 출근하세요 > [차]에서 사요.'}</p>` : `<p class="cu-dim">${s.fail ? '내 차를 불러오지 못했어요. 창을 닫고 다시 눌러 주세요.' : '내 차를 불러오는 중…'}</p>`}`}
      <button type="button" class="${s.guest ? 'cu-rim' : 'cu-main'}" data-do="up"${s.guest ? ' disabled' : ''}>차 강화하기</button>
      ${on.ride ? '<button type="button" class="cu-rim" data-do="ride">타고 섬 드라이브</button>' : ''}
      <button type="button" class="${s.guest ? 'cu-main' : 'cu-rim'}" data-do="go">타고 겨울 마을 가기</button>
      <button type="button" class="cu-text" data-do="x">닫기</button>`;
    if (at) el.querySelector(`[data-car="${at}"]`)?.focus({ preventScroll: true }); else if (first) el.querySelector('.cu-main')?.focus({ preventScroll: true });
    first = false;
  };
}

// ── 강화 창 + 연출 글자. on = { close, pick(차), ride(), guard(), go() }
export function createPanel(on) {
  const el = document.createElement('div'); el.id = 'carup'; el.className = 'cu-root';
  el.innerHTML = `<div class="cu-shade"></div><div class="cu-vig"></div><div class="cu-desat"></div><div class="cu-flash"></div>
  <div class="cu-panel"><header class="cu-top"><h1>차 강화</h1><div class="cu-res"></div><button type="button" class="cu-text cu-back" data-do="close">← 광장으로</button></header>
  <div class="cu-tabs" role="tablist"></div><div class="cu-body"></div></div>
  <div class="cu-impact" hidden><b></b><span></span></div>
  <div class="cu-roll" hidden><div></div><small></small></div>
  <div class="cu-strip" hidden><b></b><i><u></u></i><em>보호</em></div>
  <div class="cu-gift" hidden><div class="cu-giftcard" role="dialog" aria-modal="true" aria-labelledby="cu-gift-t"><h2 id="cu-gift-t">강화 부품 선물</h2><p>플레이 횟수에 비례해서<br>강화 부품 <b class="gold"></b>를 선물로 넣어드렸어요.</p><button type="button" class="cu-main" data-do="gift">확인</button></div></div>`;
  const q = (s) => el.querySelector(s), body = q('.cu-body'), tabs = q('.cu-tabs'), res = q('.cu-res'), vig = q('.cu-vig'), des = q('.cu-desat'), fl = q('.cu-flash'), imp = q('.cu-impact'), roll = q('.cu-roll'), strip = q('.cu-strip'), gift = q('.cu-gift');
  let rKey = '', iKey = '', cells = [];
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.car) on.pick(b.dataset.car); else on[b.dataset.do]?.();
  });
  fit(el); document.body.append(el);

  // s = { data: {wallet, cars, recent}|null, coins, car(보고 있는 차), ride(내 차), guard, busy, playing, fail }
  function render(s) {
    el.classList.toggle('playing', !!s.playing);
    const w = s.data?.wallet, C = Object.fromEntries((s.data?.cars || []).map((c) => [c.car_id, c]));
    res.innerHTML = w ? `<span>부품 <b>${fmt(w.parts)}</b></span><span>코인 <b>${fmt(s.coins)}</b></span>` : '';
    if (!w) { tabs.innerHTML = ''; body.innerHTML = `<p class="cu-dim">${s.fail ? '강화 정보를 불러오지 못했어요.' : '불러오는 중…'}</p>${s.fail ? '<button type="button" class="cu-main" data-do="reload">다시 불러오기</button>' : ''}`; return; }
    tabs.innerHTML = CARUP_CARS.map(({ id }) => { const c = C[id], own = !!c?.owned; return `<button type="button" role="tab" data-car="${id}" aria-selected="${s.car === id}" class="${s.car === id ? 'on' : ''}${c?.dented ? ' dent' : ''}${own ? '' : ' lock'}"${s.busy ? ' disabled' : ''}><span>${SHORT_NAME[id]}</span><b>${own ? `${c.lv}강` : '잠김'}</b></button>`; }).join('');
    const c = C[s.car] || { lv: 1 }, lv = c.lv, L = CARUP_LEVELS[lv], next = lv < MAX_LEVEL ? lv + 1 : 0;
    if (!c.owned) { body.innerHTML = `<div class="cu-row3 one"><div class="cu-info"><h2>아직 없는 차예요</h2><p>09시까지 출근하세요의 [차]에서 ${CM_CAR_PRICE[s.car]}코인에 사면 강화할 수 있어요.</p></div></div>`; return; }
    const row = next ? ENHANCE_TABLE[lv] : null, ok = row ? Math.round(row.rate * 100) : 0, g = guardOf(w, lv, s.coins), prot = !!next && s.guard && g.can;
    const poor = w.parts < (w.part_cost || PART_COST), odd = next ? odds(lv, ok, prot) : [], dent = odd.some((o) => o.dent);
    const b0 = bonusPctForCar(lv, !!c.dented), b1 = next ? bonusPctForCar(next) : b0;
    body.innerHTML = `
      <div class="cu-ladder" aria-hidden="true">${Array.from({ length: MAX_LEVEL }, (_, i) => { const n = i + 1, o = odd.find((x) => x.lv === n); return `<div class="${n === lv ? 'now' : n === next ? 'next' : n < lv ? 'past' : ''}${o?.dent ? ' dent' : ''}"><small>${o ? `${o.ok ? '성공' : '실패'} ${pct(o.p)}` : n === lv ? '지금' : ''}</small><u></u><b>${n}${n === lv ? '강' : ''}</b></div>`; }).join('')}</div>
      ${next ? `<div class="cu-key">${groups(odd).map((g) => `<div class="${g.k}"><span>${g.t}</span><b>${pct(g.p)}</b></div>`).join('')}</div>` : ''}
      <div class="cu-row3${next ? '' : ' one'}">
        <div class="cu-info"><h2>${next ? `${next}강 · ${CARUP_LEVELS[next].label}` : `${lv}강 · 가장 높은 단계예요`}</h2><p class="cu-desc">${next ? CARUP_LEVELS[next].desc : L.desc}</p>
          <p>09시 보너스 ${b1 === b0 ? `<b>+${b0}%</b>` : `+${b0}% → <b class="gold">+${b1}%</b>`}</p>
          ${c.dented ? '<p class="bad">찌그러졌어요. 다음 강화에 성공하면 말끔해져요.</p>' : dent ? '<p class="bad cu-warn">빨간 칸까지 떨어지면 찌그러져요.</p>' : prot ? `<p class="blue cu-warn">실패해도 ${lv}강 그대로예요.</p>` : ''}
          ${s.ride === s.car ? '' : `<button type="button" class="cu-rim cu-ride" data-do="ride"${s.busy ? ' disabled' : ''}>이 차를 내 차로</button>`}</div>
        ${next ? `<div class="cu-act"><div class="cu-tick"><button type="button" class="cu-check${prot ? ' on' : ''}" aria-pressed="${prot}" data-do="guard"${!g.can || s.busy ? ' disabled' : ''}><i></i><span><b>코인으로 보호${g.cost ? ` · ${fmt(g.cost)}코인` : ''}</b><small>${g.why || '실패해도 안 떨어져요'}</small></span></button></div>
          <button type="button" class="cu-main cu-go" data-do="go"${s.busy || poor ? ' disabled' : ''}>${s.busy ? '강화 준비 중…' : poor ? `부품이 모자라요 (${w.part_cost || PART_COST}개 필요)` : `${next}강 도전하기<small>부품 ${w.part_cost || PART_COST}개${prot ? ` · ${fmt(g.cost)}코인` : ''} 사용</small>`}</button></div>` : ''}
        <div class="cu-side"><p>09시에서는 다른 게임보다 부품이 <b class="gold">50%</b> 더 모여요.</p><p class="cu-dim">오늘 모은 부품 ${fmt(w.day_parts)}/${fmt(w.day_parts_max)}</p>
          <div class="cu-log">${(s.data.recent || []).slice(0, 3).map((r) => `<div><span>${SHORT_NAME[r.car_id] || ''} ${r.protected ? `${r.from_lv}강` : `${r.from_lv} → ${r.to_lv}강`}</span><span class="${r.ok ? 'gold' : r.protected ? 'blue' : 'bad'}">${r.ok ? (r.recovered ? '성공 · 복구' : '성공') : r.protected ? '코인 보호' : r.became_dented ? '찌그러짐' : '실패'}</span></div>`).join('')}</div></div>
      </div>`;
  }

  // 연출 중 글자·화면 어둠 (매 프레임). f = applyForgeFrame 결과 | null(끝)
  function anim(plan, f) {
    if (!f || !f.hud.active) { vig.style.opacity = des.style.opacity = fl.style.opacity = 0; strip.hidden = roll.hidden = imp.hidden = true; rKey = iKey = ''; return; }
    const h = f.hud; vig.style.opacity = f.dimAmt.toFixed(3); des.style.opacity = f.desatAmt.toFixed(3); fl.style.opacity = Math.min(0.8, f.flashAmt * 0.8).toFixed(3);
    strip.hidden = false; strip.children[0].textContent = `${h.fromLv} → ${h.targetLv}강`; strip.querySelector('u').style.width = `${Math.round(h.progress * 100)}%`; strip.children[2].hidden = !h.shieldOn;
    roll.hidden = !h.roulette;
    if (h.roulette) {
      const { minLv, maxLv, dentThresholdLv: D, curLvFloat } = h.roulette, k = `${minLv}:${maxLv}:${D}`;
      if (k !== rKey) { rKey = k; cells = []; const box = roll.children[0]; box.textContent = ''; for (let lv = minLv; lv <= maxLv; lv++) { const d = document.createElement('span'); if (lv <= D) d.className = 'dent'; d.textContent = lv; box.append(d); cells.push([lv, d]); } roll.children[1].textContent = D >= minLv ? `${minLv === D ? D : `${minLv}~${D}`}강으로 떨어지면 찌그러져요` : ''; }
      const hi = Math.round(curLvFloat); for (const [lv, d] of cells) d.classList.toggle('hit', lv === hi);
    }
    imp.hidden = !h.impact;
    if (h.impact) { const k = h.impact.kind + h.impact.text; if (k !== iKey) { iKey = k; imp.className = `cu-impact ${h.impact.kind}`; imp.children[0].textContent = h.impact.text; imp.children[1].textContent = h.impact.text.includes(h.impact.sub) ? '' : h.impact.sub; void imp.offsetWidth; imp.classList.add('pop'); } } else iKey = '';
  }
  const giftOff = () => { if (gift.hidden) return false; gift.hidden = true; q('.cu-panel').inert = false; return true; };
  on.gift = giftOff;
  return { el, render, anim, giftOff, giftOn(n) { gift.querySelector('b').textContent = `${fmt(n)}개`; gift.hidden = false; q('.cu-panel').inert = true; gift.querySelector('button').focus({ preventScroll: true }); }, show(v) { el.classList.toggle('on', v); if (!v) anim(null, null); } };
}

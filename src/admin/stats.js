// 📊 통계 탭 (SQL 97 pingpong_admin_stats) — 보기만.
// 맨 위 지금 합계 · 날마다(작은 막대 그래프 + 표) · 코인이 어디서 생기고 어디로 갔나(sources).
// ⚠️ 코인·접속 기록은 97을 실행한 때부터 쌓임 (그 전 날은 0으로 보임).
import { api } from './api.js';
import { esc, num } from './ui.js';
import { EXTRA_SRC_NAME } from './world.js';

let days = 14;

// 코인 기록 src(바꾼 함수 이름, pingpong_ 뺀 것) → 쉬운 말. 모르는 건 그대로 보여 줌
export const SRC_NAME = {
  sql: 'SQL 직접 고침',
  gacha: '뽑기', buy: '아이템 사기', plaza_buy: '광장 음식·물건 사기', home_buy: '🏢 집 사기·이사', furn_buy: '🛋️ 가구 사기',
  fish_sell: '물고기 판매', fish_sell_one: '물고기 한 마리 판매', fish_finish: '낚시', fish_finish_ws: '낚시', fish_finish_c: '낚시', fish_cast: '낚시 던지기', fish_swap: '낚시 가방 바꾸기',
  match_result: '경기', finish_match: '경기 끝', match_finish: '경기 끝', record_match: '경기 기록', record_rally: '랠리 기록',
  match_kim: '김제빵 경기', ai_start: '김제빵 경기 시작', ai_rally: '김제빵 랠리', ai_ach: '김제빵 업적',
  achievements: '업적', ach_match: '업적(경기)', match_ach: '업적(경기)',
  daily: '매일 보너스', missions: '미션', mission_match: '미션(경기)', mission_cheer: '미션(응원)',
  goal_claim: '다 같이 목표 보상',
  admin_coins: '관리자 지급·회수', admin_delete: '관리자 계정 지우기',
  signup: '가입', set_title: '칭호', equip: '장착', rm_skill: '스킬 빼기',
  cat_feed: '고양이 밥', cat_pet: '고양이 쓰다듬기', cat_wear: '고양이 꾸미기',
  commute_finish: '09시 완주', commute_gacha: '09시 뽑기(옛)', commute_buy_car: '09시 차 사기', commute_rank: '09시 순위 보기', commute_import: '09시 기록 옮겨 오기', commute_import_credits: '09시 옮겨 오기(코인)',
  commute_adopt: '09시 반려동물 입양', commute_pet: '09시 반려동물', commute_move: '09시 이사', commute_guest_claim: '09시 손님 기록 올리기', commute_ghost_save: '09시 도전장 보내기', commute_ghost_get: '09시 도전장 열기', commute_start: '09시 출발',
  bf_home: '대어잡이 보상', bf_clear: '대어잡이 끝', bf_join: '대어잡이 참가',
  xmas_gift_open: '🎄 선물 상자', xmas_wish_save: '🎄 소원', xmas_wish_like: '🎄 소원 공감',
  ...EXTRA_SRC_NAME,
};
export const srcName = (s) => SRC_NAME[s] || s;

// 날마다 볼 것 [키, 이름, 단위]
const METRICS = [
  ['active', '접속', '명'], ['new_players', '새 회원', '명'], ['matches', '경기', '판'], ['fish', '물고기', '마리'],
  ['coins_in', '코인 생김', ''], ['coins_out', '코인 사라짐', ''], ['pulls_used', '무료 뽑기 사용', '번'],
];

const md = (d) => { const [, m, dd] = String(d).split('-'); return `${+m}/${+dd}`; };
// 한국 날짜(YYYY-MM-DD)의 요일
const dow = (d) => '일월화수목금토'[(new Date(`${d}T12:00:00Z`).getUTCDay())];

// 작은 막대 그래프 하나 (한 가지 값, 날마다 막대 하나)
function miniChart(rows, key, label, unit) {
  const vals = rows.map((r) => +r[key] || 0);
  const max = Math.max(...vals, 0);
  const total = vals.reduce((a, b) => a + b, 0);
  return `
    <figure class="adm-mini" aria-label="${esc(label)} 날마다">
      <figcaption><span>${esc(label)}</span><b>${num(total)}${unit}</b><span class="adm-dim">합계</span></figcaption>
      <div class="adm-bars" style="--n:${rows.length}">
        ${rows.map((r, i) => {
          const v = vals[i];
          const h = max ? Math.max(v ? 3 : 0, Math.round((v / max) * 100)) : 0;
          return `<div class="adm-bar" tabindex="0" data-tip="${esc(`${md(r.day)}(${dow(r.day)}) ${label} ${num(v)}${unit}`)}"><i style="height:${h}%"></i></div>`;
        }).join('')}
      </div>
      <div class="adm-bars-axis"><span>${rows.length ? md(rows[0].day) : ''}</span><span>최고 ${num(max)}${unit}</span><span>${rows.length ? md(rows[rows.length - 1].day) : ''}</span></div>
    </figure>`;
}

function statsHtml(r) {
  const rows = Array.isArray(r.days) ? r.days : [];
  const now = r.now || {};
  const src = Array.isArray(r.sources) ? r.sources : [];
  const sumIn = src.reduce((a, x) => a + (+x.coins_in || 0), 0);
  const sumOut = src.reduce((a, x) => a + (+x.coins_out || 0), 0);
  return `
    <section class="adm-card">
      <h2>📊 지금 합계</h2>
      <div class="adm-tiles">
        <div class="adm-tile"><span>회원 수</span><b>${num(now.players)}</b><span class="adm-dim">명</span></div>
        <div class="adm-tile"><span>코인 합계</span><b>${num(now.coins_sum)}</b><span class="adm-dim">모든 회원이 가진 코인</span></div>
        <div class="adm-tile"><span>무료 뽑기</span><b>${num(now.free_pulls_sum)}</b><span class="adm-dim">남은 무료 뽑기 합계</span></div>
        <div class="adm-tile"><span>조각</span><b>${num(now.pieces_sum)}</b><span class="adm-dim">조각 합계</span></div>
      </div>
    </section>

    <section class="adm-card">
      <div class="adm-head"><h2>📅 날마다</h2>
        <div class="adm-seg">${[7, 14, 30].map((d) => `<label><input type="radio" name="st-days" value="${d}" ${d === days ? 'checked' : ''}> ${d}일</label>`).join('')}</div></div>
      <p class="adm-info">ℹ️ 접속·코인·무료 뽑기 기록은 <b>97번 SQL을 실행한 때부터</b> 쌓여요. 그 전 날은 0으로 보여요(경기·물고기·새 회원은 예전 것도 있어요).
        접속 = 그날 들어온 <b>회원</b> 수(손님은 안 셈). 날짜는 한국 시간 기준.</p>
      <div class="adm-minis">${METRICS.map(([k, l, u]) => miniChart(rows, k, l, u)).join('')}</div>
      <details class="adm-more" open><summary>표</summary>
        <div class="adm-scroll"><table class="adm-tbl adm-num">
          <thead><tr><th>날짜</th>${METRICS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
          <tbody>${rows.slice().reverse().map((x) => `<tr><td>${md(x.day)} (${dow(x.day)})</td>${METRICS.map(([k]) => `<td>${num(+x[k] || 0)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
      </details>
    </section>

    <section class="adm-card">
      <h2>💰 코인이 어디서 생기고 어디로 갔나 <span class="adm-dim">(최근 ${days}일 합계)</span></h2>
      ${src.length ? `
      <p class="adm-dim">생김 <b>+${num(sumIn)}</b> · 사라짐 <b>−${num(sumOut)}</b> · 차이 <b>${sumIn - sumOut >= 0 ? '+' : '−'}${num(Math.abs(sumIn - sumOut))}</b>
        <span class="adm-dim">(조각·무료 뽑기만 바뀐 줄은 코인 0으로 '번'에만 들어가요)</span></p>
      <div class="adm-scroll"><table class="adm-tbl adm-num">
        <thead><tr><th>어디서</th><th>코인 생김</th><th>코인 사라짐</th><th>번</th></tr></thead>
        <tbody>${src.map((x) => `<tr><td>${esc(srcName(x.src))}${SRC_NAME[x.src] ? ` <code class="adm-dim">${esc(x.src)}</code>` : ''}</td>
          <td>${+x.coins_in ? `+${num(x.coins_in)}` : '<span class="adm-dim">—</span>'}</td>
          <td>${+x.coins_out ? `−${num(x.coins_out)}` : '<span class="adm-dim">—</span>'}</td>
          <td>${num(x.n)}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="adm-dim">이 기간에 코인 기록이 아직 없어요.</p>'}
    </section>`;
}

// 막대에 마우스·손가락을 대면 날짜·값 풍선
function bindTips(box) {
  let tip = box.querySelector('.adm-tip');
  if (!tip) { tip = document.createElement('div'); tip.className = 'adm-tip'; tip.hidden = true; box.appendChild(tip); }
  const show = (el) => {
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    tip.style.left = `${r.left + r.width / 2 - b.left}px`;
    tip.style.top = `${r.top - b.top - 6}px`;
  };
  box.querySelectorAll('.adm-bar').forEach((el) => {
    el.onmouseenter = el.onfocus = () => show(el);
    el.onmouseleave = el.onblur = () => { tip.hidden = true; };
  });
}

export async function renderStats(box, ctx) {
  box.innerHTML = '<p class="adm-loading">불러오는 중…</p>';
  const r = await api.stats(days);
  if (r.status === 'no_admin') return ctx.kick();
  if (location.hash.slice(1).split('/')[0] !== 'stats') return; // 기다리는 동안 탭을 옮겼으면 그리지 않기
  if (r.status !== 'ok') { box.innerHTML = '<section class="adm-card"><p class="adm-bad">통계를 불러오지 못했어요. 잠시 뒤 ↻ 새로고침.</p></section>'; return; }
  box.innerHTML = statsHtml(r);
  box.style.position = 'relative';
  bindTips(box);
  box.querySelectorAll('[name=st-days]').forEach((el) => { el.onchange = () => { days = +el.value; renderStats(box, ctx); }; });
}

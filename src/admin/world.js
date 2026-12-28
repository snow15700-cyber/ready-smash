// 🌍 광장·마을 운영 & 이상 징후 탭 (renderWorld) + 사람 자세히 활동 카드 (playerWorldHtml / fillPlayerWorld)
// 통계·강화·집·낚시·단골·미니게임 현황과 24시간 이상 징후(코인 급증·누적 신고·분쟁 경기)를 한눈에 본다.
import { api, getClient } from './api.js';
import { esc, kst, num, pill } from './ui.js';
import { liveCardHtml, bindLive } from './live.js';

let days = 14;

// 새 코인 기록 src(pingpong_ 뺀 이름) → 쉬운 한글 말 (stats.js SRC_NAME에 합쳐서 씀)
export const EXTRA_SRC_NAME = {
  carup_buy_ticket: '🚗 강화 보호권 구매',
  carup_enhance: '🚗 자동차 강화(코인 보호)',
  carup_gift: '🎁 강화 부품 선물',
  fish_wholesale: '🐟 낚시 가방 도매 판매',
  home_save: '🏠 내 집 꾸미기',
  home_win: '🪟 내 집 창밖',
  liar_tally: '🕵️ 라이어 게임',
  tele_tally: '🎨 텔레스트레이션',
  npc_claim: '🧭 숨은 단골 보상',
  npc_party: '🎉 단골 잔치 보상',
  commute_story_finish: '❄️ 마지막 퇴근길 엔딩',
  anniv_claim: '🎂 오픈 한 달 도장판',
  bf_lost: '🐋 대어잡이 실패 보상',
};

// 3D 모듈을 불러오지 않기 위해 가벼운 이름 표를 따로 둠 (homeCars.js · plans.js · plazaHome.js 기준)
const CAR_NAME = {
  roadster: '기본 로드스터',
  suv: '튼튼한 SUV',
  light: '경량 해치백',
  drift: '드리프트 머신',
  time: '타임 컨트롤러',
  sleigh: '루돌프 눈썰매',
};
const HOUSE_NAME = {
  '1-A': '바닷가 오두막 (원룸)',
  '1-B': '네모 원룸',
  '1-C': 'ㄱ자 원룸 + 창가 자리',
  '2-A': '나란히 투룸',
  '2-B': '앞뒤 투룸',
  '2-C': '모서리 통창 투룸',
  '3-A': 'ㄱ자 거실 쓰리룸',
  '3-B': '가운데 거실 쓰리룸',
};
const WIN_NAME = {
  commute: '출근길',
  evening: '퇴근길',
  picnic: '소풍길',
  beach: '해변',
  snow: '눈 오는 밤',
};

const carLabel = (id) => CAR_NAME[id] || id || '알 수 없음';
const houseLabel = (id) => HOUSE_NAME[id] || id || '알 수 없음';
const winLabel = (id) => WIN_NAME[id] || id || '';
const personHref = (id) => `#people/${encodeURIComponent(id)}`;
const personLink = (id, nick) => (id
  ? `<a class="adm-link" href="${esc(personHref(id))}">${esc(nick || id)}</a>`
  : esc(nick || '알 수 없음'));
const pct = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : null);
const signed = (n) => (+n ? `<span class="${n > 0 ? 'adm-up' : 'adm-down'}">${n > 0 ? '+' : '−'}${num(Math.abs(n))}</span>` : '<span class="adm-dim">—</span>');

function alertsSection(alerts) {
  const topEarners = Array.isArray(alerts.top_coin_earners_24h) ? alerts.top_coin_earners_24h : [];
  const multiReps = Array.isArray(alerts.recent_multi_reports) ? alerts.recent_multi_reports : [];
  const disputes = +alerts.recent_disputes_7d || 0;
  const hasWarn = multiReps.length > 0 || disputes > 0;
  const leader = topEarners[0] || null;

  return `
    <section class="adm-card">
      <div class="adm-head">
        <h2>⚠️ 이상 징후 & 운영 알림 ${hasWarn
          ? `<span class="adm-pill bad">확인 필요</span>`
          : `<span class="adm-pill on">이상 없음</span>`}</h2>
        <div class="adm-btns">
          <a class="adm-btn ghost sm" href="#reports">🚩 신고 탭</a>
          <a class="adm-btn ghost sm" href="#disputes">⚖️ 다툼 탭</a>
        </div>
      </div>

      <div class="adm-tiles">
        <div class="adm-tile">
          <span>24시간 신고 2건+ 누적</span>
          <b>${num(multiReps.length)}<span class="adm-dim"> 명</span></b>
          <span class="adm-dim">${multiReps.length > 0
            ? `<span class="adm-pill bad">경고 · 즉시 확인</span>`
            : `<span class="adm-pill on">정상</span>`}</span>
        </div>
        <div class="adm-tile">
          <span>최근 7일 분쟁 경기</span>
          <b>${num(disputes)}<span class="adm-dim"> 건</span></b>
          <span class="adm-dim">${disputes > 0
            ? `<span class="adm-pill half">주의 · 다툼 탭 확인</span>`
            : `<span class="adm-pill on">정상</span>`}</span>
        </div>
        <div class="adm-tile">
          <span>24시간 최다 코인 획득</span>
          <b>${leader ? `+${num(leader.coins_in)}` : '—'}</b>
          <span class="adm-dim">${leader ? personLink(leader.player_id, leader.nick) : '기록 없음'}</span>
        </div>
      </div>

      <h3 class="adm-subhead">🚩 24시간 내 신고 2건 이상 누적 유저</h3>
      ${multiReps.length ? `
        <p class="adm-warn-line">⚠️ 같은 사람에게 24시간 안에 신고가 2건 이상 들어왔어요. 신고 탭에서 내용을 확인해 주세요.</p>
        <div class="adm-scroll"><table class="adm-tbl adm-num">
          <thead><tr><th class="adm-l">대상</th><th>신고 수</th><th class="adm-l">대상 키</th></tr></thead>
          <tbody>${multiReps.map((x) => `
            <tr>
              <td class="adm-l">${personLink(x.target_id, x.target_nick || x.target_key)}</td>
              <td><span class="adm-pill bad">${num(x.cnt)}건</span></td>
              <td class="adm-l"><code class="adm-dim">${esc(x.target_key)}</code></td>
            </tr>`).join('')}</tbody>
        </table></div>`
        : '<p class="adm-dim">✅ 최근 24시간 동안 신고가 2건 이상 누적된 유저가 없어요.</p>'}

      <h3 class="adm-subhead">💰 24시간 코인 획득 TOP 10</h3>
      ${topEarners.length ? `
        <div class="adm-scroll"><table class="adm-tbl adm-num">
          <thead><tr><th class="adm-l">순위</th><th class="adm-l">닉네임</th><th>획득</th><th>사용</th><th>순증감</th><th>기록</th></tr></thead>
          <tbody>${topEarners.map((x, i) => {
            const cIn = +x.coins_in || 0;
            const cOut = +x.coins_out || 0;
            return `<tr>
              <td class="adm-l adm-dim">${i + 1}</td>
              <td class="adm-l">${personLink(x.player_id, x.nick)}</td>
              <td>${cIn ? `<span class="adm-up">+${num(cIn)}</span>` : '<span class="adm-dim">—</span>'}</td>
              <td>${cOut ? `<span class="adm-down">−${num(cOut)}</span>` : '<span class="adm-dim">—</span>'}</td>
              <td>${signed(cIn - cOut)}</td>
              <td>${num(x.n)}건</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>`
        : '<p class="adm-dim">최근 24시간 안에 코인 획득 기록이 아직 없어요.</p>'}
    </section>`;
}

function carupSection(carup) {
  const topCars = Array.isArray(carup.top_cars) ? carup.top_cars : [];
  const attempts = +carup.attempts || 0;
  const successes = +carup.successes || 0;
  const rate = pct(successes, attempts);

  return `
    <section class="adm-card">
      <h2>🚗 자동차 강화 현황</h2>
      <div class="adm-tiles">
        <div class="adm-tile">
          <span>전체 부품 합계</span>
          <b>${num(carup.parts_sum)}</b>
          <span class="adm-dim">모든 회원이 가진 부품</span>
        </div>
        <div class="adm-tile">
          <span>강화 시도 <span class="adm-dim">(${days}일)</span></span>
          <b>${num(attempts)}</b>
          <span class="adm-dim">회</span>
        </div>
        <div class="adm-tile">
          <span>강화 성공률 <span class="adm-dim">(${days}일)</span></span>
          <b>${rate == null ? '—' : `${rate}%`}</b>
          <span class="adm-dim">성공 ${num(successes)}회</span>
        </div>
        <div class="adm-tile">
          <span>부품 선물 수령</span>
          <b>${num(carup.gift_claimed)}</b>
          <span class="adm-dim">명</span>
        </div>
      </div>

      <h3 class="adm-subhead">🏆 최고 강화 Top 15</h3>
      ${topCars.length ? `
        <div class="adm-scroll"><table class="adm-tbl adm-num">
          <thead><tr><th class="adm-l">순위</th><th class="adm-l">닉네임</th><th class="adm-l">차량</th><th>단계</th><th class="adm-l">상태</th><th>달성 시각</th></tr></thead>
          <tbody>${topCars.map((x, i) => `
            <tr>
              <td class="adm-l adm-dim">${i + 1}</td>
              <td class="adm-l">${personLink(x.player_id, x.nick)}</td>
              <td class="adm-l">${esc(carLabel(x.car_id))} ${CAR_NAME[x.car_id] ? `<code class="adm-dim">${esc(x.car_id)}</code>` : ''}</td>
              <td><b>${num(x.lv)}강</b></td>
              <td class="adm-l">${x.dented ? '<span class="adm-pill bad">찌그러짐</span>' : '<span class="adm-pill on">멀쩡함</span>'}</td>
              <td>${kst(x.achieved_at)}</td>
            </tr>`).join('')}</tbody>
        </table></div>`
        : '<p class="adm-dim">아직 강화 기록이 없어요.</p>'}
    </section>`;
}

function homeSection(home) {
  const byHouse = (Array.isArray(home.by_house) ? home.by_house.slice() : [])
    .sort((a, b) => (+b.n || 0) - (+a.n || 0));
  const total = byHouse.reduce((s, x) => s + (+x.n || 0), 0) || (+home.owners || 0);

  return `
    <section class="adm-card">
      <h2>🏠 내 집 & 겨울 마을</h2>
      <div class="adm-tiles">
        <div class="adm-tile">
          <span>집 보유 회원</span>
          <b>${num(home.owners)}</b>
          <span class="adm-dim">명</span>
        </div>
        <div class="adm-tile">
          <span>총 보유 가구</span>
          <b>${num(home.furn_total)}</b>
          <span class="adm-dim">개</span>
        </div>
        <div class="adm-tile">
          <span>우리 집 고양이</span>
          <b>${num(home.cats_total)}</b>
          <span class="adm-dim">마리</span>
        </div>
        <div class="adm-tile">
          <span>수조 물고기</span>
          <b>${num(home.tank_total)}</b>
          <span class="adm-dim">마리</span>
        </div>
      </div>

      <h3 class="adm-subhead">🏘️ 집 종류별 분포</h3>
      ${byHouse.length ? `
        <div class="adm-scroll"><table class="adm-tbl adm-num">
          <thead><tr><th class="adm-l">집 종류</th><th>보유 수</th><th>비율</th></tr></thead>
          <tbody>${byHouse.map((x) => {
            const p = pct(+x.n || 0, total);
            return `<tr>
              <td class="adm-l">${esc(houseLabel(x.house))} ${HOUSE_NAME[x.house] ? `<code class="adm-dim">${esc(x.house)}</code>` : ''}</td>
              <td><b>${num(x.n)}</b>채</td>
              <td>${p == null ? '—' : `${p}%`}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>`
        : '<p class="adm-dim">아직 집을 산 회원이 없어요.</p>'}
    </section>`;
}

function activitySection(fishing, npc, minigames) {
  const sellN = +fishing.sell_n || 0;
  const wholesaleN = +fishing.wholesale_n || 0;
  const salesTotal = sellN + wholesaleN;
  const sellPct = pct(sellN, salesTotal);
  const wsPct = pct(wholesaleN, salesTotal);
  const voyages = +fishing.bf_voyages || 0;
  const home3 = +fishing.bf_home3 || 0;
  const home3Pct = pct(home3, voyages);

  return `
    <section class="adm-card">
      <h2>🎣 낚시·항구·대어 & 🧭 단골·📝 미니게임 <span class="adm-dim">(최근 ${days}일)</span></h2>

      <h3 class="adm-subhead">🎣 낚시 · 항구 · 대어</h3>
      <div class="adm-tiles">
        <div class="adm-tile">
          <span>기간 내 낚시 횟수</span>
          <b>${num(fishing.catches)}</b>
          <span class="adm-dim">회</span>
        </div>
        <div class="adm-tile">
          <span>횟집 시세 vs 가방 도매</span>
          <b>${num(sellN)} <span class="adm-dim">:</span> ${num(wholesaleN)}</b>
          <span class="adm-dim">${salesTotal > 0 ? `시세 ${sellPct}% · 도매 ${wsPct}% (총 ${num(salesTotal)}건)` : '판매 기록 없음'}</span>
        </div>
        <div class="adm-tile">
          <span>대어잡이 출항</span>
          <b>${num(voyages)}</b>
          <span class="adm-dim">회</span>
        </div>
        <div class="adm-tile">
          <span>대어 3막 귀항</span>
          <b>${num(home3)}</b>
          <span class="adm-dim">${home3Pct == null ? '출항 기록 없음' : `출항 대비 ${home3Pct}%`}</span>
        </div>
      </div>

      <h3 class="adm-subhead">🧭 숨은 단골 · 📝 미니게임</h3>
      <div class="adm-tiles">
        <div class="adm-tile">
          <span>단골 참여 회원</span>
          <b>${num(npc.active_players)}</b>
          <span class="adm-dim">명</span>
        </div>
        <div class="adm-tile">
          <span>단골 보상 수령</span>
          <b>${num(npc.total_claims)}</b>
          <span class="adm-dim">건</span>
        </div>
        <div class="adm-tile">
          <span>라이어 게임</span>
          <b>${num(minigames.liar_games)}</b>
          <span class="adm-dim">판</span>
        </div>
        <div class="adm-tile">
          <span>텔레스트레이션</span>
          <b>${num(minigames.tele_games)}</b>
          <span class="adm-dim">판</span>
        </div>
      </div>
    </section>`;
}

function worldHtml(r) {
  return `
    ${liveCardHtml()}
    <section class="adm-card">
      <div class="adm-head">
        <h2>🌍 광장·마을 모니터링</h2>
        <div class="adm-seg">${[7, 14, 30].map((d) => `<label><input type="radio" name="wd-days" value="${d}" ${d === days ? 'checked' : ''}> ${d}일</label>`).join('')}</div>
      </div>
      <p class="adm-dim">강화·집·낚시·단골·미니게임 현황과 최근 24시간 이상 징후를 한눈에 볼 수 있어요. (이상 징후 알림은 선택한 기간과 관계없이 24시간 / 7일 기준)</p>
    </section>
    ${alertsSection(r.alerts || {})}
    ${carupSection(r.carup || {})}
    ${homeSection(r.home || {})}
    ${activitySection(r.fishing || {}, r.npc || {}, r.minigames || {})}`;
}

export async function renderWorld(box, ctx) {
  box.innerHTML = `${liveCardHtml()}<p class="adm-loading">불러오는 중…</p>`;
  bindLive(box, getClient);
  const r = await api.world(days);
  if (r.status === 'no_admin') return ctx.kick();
  if (location.hash.slice(1).split('/')[0] !== 'world') return; // 기다리는 동안 탭을 옮겼으면 그리지 않기
  if (r.status !== 'ok') {
    box.innerHTML = `${liveCardHtml()}<section class="adm-card"><p class="adm-bad">광장·마을 현황을 불러오지 못했어요. 잠시 뒤 ↻ 새로고침해 주세요.</p></section>`;
    bindLive(box, getClient);
    return;
  }
  box.innerHTML = worldHtml(r);
  bindLive(box, getClient);
  box.querySelectorAll('[name=wd-days]').forEach((el) => {
    el.onchange = () => { days = +el.value; renderWorld(box, ctx); };
  });
}

// ── 👥 사람 자세히(#people/<id>) 안에 끼워 넣는 광장·마을 활동 카드 ──
export const playerWorldHtml = () => `
  <section class="adm-card" id="adm-p-world">
    <h2>🌍 광장·마을 활동 <span class="adm-dim">(강화·집·낚시·단골)</span></h2>
    <div class="adm-world-body"><p class="adm-dim">불러오는 중…</p></div>
  </section>`;

export function fillPlayerWorld(box, data) {
  const body = box.querySelector('#adm-p-world .adm-world-body');
  if (!body) return;
  if (!data || data.status !== 'ok') {
    body.innerHTML = '<p class="adm-bad">광장·마을 활동 정보를 불러오지 못했어요.</p>';
    return;
  }

  const carup = data.carup || {};
  const cars = (Array.isArray(carup.cars) ? carup.cars.slice() : []).sort((a, b) => (+b.lv || 0) - (+a.lv || 0));
  const log = Array.isArray(carup.log) ? carup.log : [];
  const home = data.home || null;
  const fish = data.fish || {};
  const npc = data.npc || {};

  const addr = home && (home.dong != null || home.lot != null)
    ? `${home.dong != null ? `${num(home.dong)}동 ` : ''}${home.lot != null ? `${num(home.lot)}번지` : ''}`.trim()
    : '';

  const carsHtml = cars.length
    ? cars.map((x) => `<div><b>${esc(carLabel(x.car_id))}</b> ${num(x.lv)}강${x.dented ? ' <span class="adm-pill bad">찌그러짐</span>' : ''}${x.achieved_at ? ` <span class="adm-dim">· ${kst(x.achieved_at)}</span>` : ''}</div>`).join('')
    : '<span class="adm-dim">아직 강화한 차량이 없어요.</span>';

  const homeHtml = home
    ? `<b>${esc(houseLabel(home.house))}</b> ${HOUSE_NAME[home.house] ? `<code class="adm-dim">${esc(home.house)}</code>` : ''}${addr ? ` <span class="adm-dim">· ${esc(addr)}</span>` : ''}
      <div>가구 <b>${num(home.furn_count)}</b>개 · 수조 <b>${num(home.tank_fish)}</b>마리 · 고양이 <b>${num(home.cats_count)}</b>마리${home.win ? ` <span class="adm-dim">· 창밖 ${esc(winLabel(home.win))}</span>` : ''}</div>`
    : '<span class="adm-dim">아직 집 없음</span>';

  const logNotes = (x) => {
    const badges = [];
    if (x.protected) badges.push('<span class="adm-pill on">보호권</span>');
    if (x.became_dented) badges.push('<span class="adm-pill bad">찌그러짐</span>');
    if (x.recovered) badges.push('<span class="adm-pill half">복구</span>');
    return badges.length ? badges.join(' ') : '<span class="adm-dim">—</span>';
  };

  body.innerHTML = `
    <table class="adm-kv">
      <tr>
        <th>🚗 자동차 강화</th>
        <td>
          부품 <b>${num(carup.parts ?? 0)}</b>개 · 천장 <b>${num(carup.pity ?? 0)}</b>
          ${carsHtml}
        </td>
      </tr>
      <tr>
        <th>🏠 내 집</th>
        <td>${homeHtml}</td>
      </tr>
      <tr>
        <th>🎣 낚시</th>
        <td>누적 <b>${num(fish.total_caught ?? 0)}</b>마리 · 도감 <b>${num(fish.dex_count ?? 0)}</b>종 · 대어 3막 귀항 <b>${num(fish.home3 ?? 0)}</b>회 · 보유 장비 <b>${num(fish.gear_owned ?? 0)}</b>개</td>
      </tr>
      <tr>
        <th>🧭 숨은 단골</th>
        <td>만난 단골 <b>${num(npc.met ?? 0)}</b>명 · 보상 수령 <b>${num(npc.claimed ?? 0)}</b>건</td>
      </tr>
    </table>
    <details class="adm-more">
      <summary>최근 강화 로그 <span class="adm-dim">(${log.length}건)</span></summary>
      ${log.length ? `
        <div class="adm-scroll"><table class="adm-tbl adm-num">
          <thead><tr><th class="adm-l">언제</th><th class="adm-l">차량</th><th>단계 변화</th><th class="adm-l">결과</th><th class="adm-l">비고</th></tr></thead>
          <tbody>${log.map((x) => `
            <tr>
              <td class="adm-l">${kst(x.at)}</td>
              <td class="adm-l">${esc(carLabel(x.car_id))}</td>
              <td>${num(x.from_lv)}강 → <b>${num(x.to_lv)}강</b></td>
              <td class="adm-l">${pill(!!x.ok, '성공', '실패')}</td>
              <td class="adm-l">${logNotes(x)}</td>
            </tr>`).join('')}</tbody>
        </table></div>`
        : '<p class="adm-dim">최근 강화 기록이 없어요.</p>'}
    </details>`;
}

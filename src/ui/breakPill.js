// 쉬는 시간 보너스 알림 (src/breaks.js). 코인은 서버가 서버 시계로 정하고, 이 알림은 이 PC 시계로 보여 주기만 한다.
// 광장: 화면 위 가운데 큰 띠 / 혼자 하기: 경기 화면 랠리 카드 아래 (hud.js)
// 사용자 확정: '×1.5' 말고 '+50%'로 통일, 곧 없어질 수 있다는 말('한시적') 넣기
import { BOOST, boostAt, breakBonusAt, nowMs } from '../breaks.js'; // 12/14: 쉬는 시간 +50% 폐기 → 띠 안 뜸
import { ic } from '../icons.js';
import { $ } from './state.js';

const minsLeft = (b) => Math.max(1, Math.ceil((b.end - nowMs()) / 60000));

function render() {
  const banner = $('break-banner');
  // 🎉 이번 주 +150% (사용자 확정 12/6, 12/13까지): 쉬는 시간 +50% 띠 대신 늘 보임
  if (boostAt()) {
    const days = Math.max(1, Math.ceil((BOOST.end - nowMs()) / 86400e3));
    banner.classList.remove('hidden');
    banner.innerHTML = `<span class="bb-ico">${ic('gift')}</span><div><div class="bb-main">이번 주 코인 <b>+${BOOST.pct}%</b></div>`
      + `<div class="bb-sub">탁구(혼자 하기 · 1대1 · 2대2) · 🚗 09시 모두 · <b>${BOOST.until}까지</b><em>${ic('hourglass')} ${days}일 남음</em></div></div>`;
    return;
  }
  const b = breakBonusAt();
  banner.classList.toggle('hidden', !b);
  if (!b) return;
  const left = minsLeft(b);
  banner.innerHTML = `<span class="bb-ico">${ic('coffee')}</span><div><div class="bb-main">쉬는 시간 코인 <b>+50%</b></div>`
    + `<div class="bb-sub">혼자 하기 · 1대1 · 2대2 모두 · <b>${left}분 남음</b><em>${ic('hourglass')} 한시적 이벤트</em></div></div>`;
}
render();
setInterval(render, 5000);

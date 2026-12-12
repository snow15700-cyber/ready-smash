// 💰 한 사람의 코인 기록 (👥 사람 자세히 맨 아래, SQL 97 pingpong_admin_coin_log) — 보기만, 최근 50줄.
// 코인·조각·무료 뽑기가 바뀔 때마다 서버 트리거가 남긴 줄. 97을 실행한 때부터 쌓임.
import { api } from './api.js';
import { esc, kst, num } from './ui.js';
import { srcName, SRC_NAME } from './stats.js';

export const coinLogHtml = () => `
  <section class="adm-card" id="adm-coinlog">
    <h2>💰 코인 기록 <span class="adm-dim">(최근 50줄)</span></h2>
    <p class="adm-dim">코인·조각·무료 뽑기가 바뀔 때마다 한 줄씩 남아요. <b>97번 SQL을 실행한 때(12/12)부터</b> 쌓여서 그 전 것은 없어요.</p>
    <div class="adm-coinlog-body"><p class="adm-dim">불러오는 중…</p></div>
  </section>`;

// +/− 숫자 (0이면 흐린 —)
const delta = (n) => (+n ? `<span class="${n > 0 ? 'adm-up' : 'adm-down'}">${n > 0 ? '+' : '−'}${num(Math.abs(n))}</span>` : '<span class="adm-dim">—</span>');

export async function loadCoinLog(box, ctx, id) {
  const body = box.querySelector('#adm-coinlog .adm-coinlog-body');
  if (!body) return;
  const r = await api.coinLog(id, 50);
  if (r.status === 'no_admin') return ctx.kick();
  if (!body.isConnected) return; // 기다리는 동안 다른 화면으로 옮겼으면 그리지 않기
  if (r.status !== 'ok') { body.innerHTML = '<p class="adm-bad">코인 기록을 불러오지 못했어요. ↻ 새로고침을 눌러 주세요.</p>'; return; }
  const rows = Array.isArray(r.rows) ? r.rows : [];
  if (!rows.length) { body.innerHTML = '<p class="adm-dim">아직 기록이 없어요(97 실행 뒤로 코인이 바뀐 적이 없어요).</p>'; return; }
  body.innerHTML = `
    <div class="adm-scroll"><table class="adm-tbl adm-num">
      <thead><tr><th>언제</th><th class="adm-l">어디서</th><th>코인</th><th>조각</th><th>무료 뽑기</th><th>남은 코인</th></tr></thead>
      <tbody>${rows.map((x) => `<tr>
        <td>${kst(x.at)}</td>
        <td class="adm-l">${esc(srcName(x.src))}${SRC_NAME[x.src] ? ` <code class="adm-dim">${esc(x.src)}</code>` : ''}</td>
        <td>${delta(+x.coins)}</td><td>${delta(+x.pieces)}</td><td>${delta(+x.free_pulls)}</td>
        <td><b>${num(x.coins_after)}</b></td></tr>`).join('')}</tbody>
    </table></div>`;
}

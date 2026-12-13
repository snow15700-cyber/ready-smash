// ⚖️ 다툼 경기 탭 (SQL 96 pingpong_admin_disputes) — 보기만.
// 두 쪽이 서로 '이겼다'(또는 서로 '졌다')고 보낸 판(matches.disputed). 코인·전적은 서버가 이미 '참여 코인만'으로 정산함.
import { api } from './api.js';
import { esc, kst, num } from './ui.js';

let days = 14;

const claimHtml = (c) => (c === true ? '<span class="adm-pill on">🏆 이겼다</span>'
  : c === false ? '<span class="adm-pill bad">졌다</span>'
  : '<span class="adm-pill off">안 보냄</span>');

// 한 팀(side) 사람들
const sideHtml = (players, side) => {
  const ps = players.filter((p) => +p.side === side);
  if (!ps.length) return '<span class="adm-dim">—</span>';
  return ps.map((p) => `<div class="adm-claim"><b>${esc(p.nick)}</b> ${claimHtml(p.claim)}</div>`).join('');
};

export async function renderDisputes(box, ctx) {
  if (!box.querySelector('.adm-disputes')) {
    box.innerHTML = `
      <section class="adm-card adm-disputes">
        <div class="adm-head"><h2>⚖️ 다툼 경기</h2>
          <label class="adm-dim">최근 <select id="adm-dis-days" class="adm-input adm-sel">${[7, 14, 30, 90].map((d) => `<option value="${d}" ${d === days ? 'selected' : ''}>${d}일</option>`).join('')}</select></label></div>
        <p class="adm-dim"><b>보기만</b> 하는 목록이에요. 경기가 끝나고 사람들이 보낸 결과가 서로 안 맞는 판이에요(예: 두 쪽 모두 <b>'이겼다'</b>, 2v2에서 팀원끼리 다름).
          이런 판은 서버가 이미 <b>승리 보상 없이 참여 코인만</b> 주도록 정산했어요 — 따로 할 일은 없어요.
          같은 사람이 자주 보이면 👥 사람 탭에서 닉네임으로 찾아 살펴봐 주세요.</p>
        <div id="adm-dis-body"><p class="adm-dim">불러오는 중…</p></div>
      </section>`;
    box.querySelector('#adm-dis-days').onchange = (e) => { days = +e.target.value; renderDisputes(box, ctx); };
  }
  const body = box.querySelector('#adm-dis-body');
  body.innerHTML = '<p class="adm-dim">불러오는 중…</p>';
  const r = await api.disputes(days, 200);
  if (r.status === 'no_admin') return ctx.kick();
  if (!box.querySelector('#adm-dis-body')) return; // 기다리는 동안 탭을 옮겼으면 그리지 않기
  if (r.status !== 'ok') { body.innerHTML = '<p class="adm-bad">불러오지 못했어요. 잠시 뒤 다시 해 주세요.</p>'; return; }
  const rows = Array.isArray(r.rows) ? r.rows : [];
  if (!rows.length) { body.innerHTML = `<p class="adm-dim">최근 ${days}일 동안 다툼 경기가 없어요 👍</p>`; return; }
  body.innerHTML = `
    <p class="adm-dim">최근 ${days}일 · <b>${num(rows.length)}</b>판${rows.length >= 200 ? ' (200판까지만 보여요)' : ''}</p>
    <div class="adm-scroll"><table class="adm-tbl adm-dis">
      <thead><tr><th>날짜</th><th>종류</th><th>A 팀 (보낸 결과)</th><th>B 팀 (보낸 결과)</th></tr></thead>
      <tbody>${rows.map((m) => {
        const ps = Array.isArray(m.players) ? m.players : [];
        return `<tr>
          <td>${kst(m.at)}</td>
          <td><span class="adm-pill ${m.mode === '2v2' ? 'half' : 'off'}">${esc(m.mode)}</span>${m.kim ? ' <span class="adm-dim">🍞 김제빵</span>' : ''}</td>
          <td>${sideHtml(ps, 0)}</td>
          <td>${sideHtml(ps, 1)}</td></tr>`;
      }).join('')}</tbody></table></div>`;
}

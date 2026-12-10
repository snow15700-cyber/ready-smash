// 🚩 신고 탭 (SQL 95 pingpong_admin_reports · pingpong_admin_report_done)
// 안 본 신고 목록 → 대상 닉네임을 누르면 그 사람 자세히(#people/<id>) → '처리함'(이유 + 확인 창).
// 자동 정지는 없음 — 정지·코인 등은 사람 탭에서.
import { api } from './api.js';
import { esc, kst, num } from './ui.js';
import { openChange } from './change.js';
import { KIND } from './people.js';

let openOnly = true;

// 탭 이름 옆 빨간 숫자 (안 본 신고 수)
export function setCount(n) {
  const a = document.querySelector('.adm-tabs [data-tab=reports]');
  if (!a) return;
  a.querySelector('.adm-count')?.remove();
  if (+n > 0) a.insertAdjacentHTML('beforeend', `<span class="adm-count">${+n > 99 ? '99+' : num(n)}</span>`);
}
export async function refreshCount() {
  const r = await api.reports(true, 1);
  if (r.status === 'ok') setCount(r.open);
}

export async function renderReports(box, ctx) {
  if (!box.querySelector('.adm-reports')) {
    box.innerHTML = `
      <section class="adm-card adm-reports">
        <div class="adm-head"><h2>🚩 신고</h2>
          <div class="adm-seg">
            <label><input type="radio" name="rep-open" value="1" ${openOnly ? 'checked' : ''}> 안 본 것만</label>
            <label><input type="radio" name="rep-open" value="0" ${openOnly ? '' : 'checked'}> 모두 (최근 200개)</label>
          </div></div>
        <p class="adm-dim">로그인한 사람만 신고할 수 있어요(같은 사람은 하루 1번). <b>자동으로 정지되지 않아요</b> — 대상 닉네임을 눌러 그 사람 화면에서 정지·코인 등을 하고, 다 봤으면 '처리함'을 눌러 주세요.</p>
        <div id="adm-rep-body"><p class="adm-dim">불러오는 중…</p></div>
      </section>`;
    box.querySelectorAll('[name=rep-open]').forEach((el) => { el.onchange = () => { openOnly = el.value === '1'; renderReports(box, ctx); }; });
  }
  const r = await api.reports(openOnly, openOnly ? 200 : 200);
  if (r.status === 'no_admin') return ctx.kick();
  const body = box.querySelector('#adm-rep-body');
  if (!body) return;
  if (r.status !== 'ok') { body.innerHTML = '<p class="adm-bad">불러오지 못했어요. 잠시 뒤 다시 해 주세요.</p>'; return; }
  setCount(r.open);
  const rows = Array.isArray(r.rows) ? r.rows : [];
  if (!rows.length) { body.innerHTML = `<p class="adm-dim">${openOnly ? '안 본 신고가 없어요 👍' : '신고가 없어요.'}</p>`; return; }
  body.innerHTML = `
    <p class="adm-dim">${openOnly ? `안 본 신고 <b>${num(r.open)}</b>개` : `최근 ${rows.length}개 · 안 본 것 ${num(r.open)}개`}</p>
    <div class="adm-scroll"><table class="adm-tbl adm-rep">
      <thead><tr><th>언제</th><th>대상</th><th>사유</th><th>내용</th><th>신고한 사람</th><th>처리</th></tr></thead>
      <tbody>${rows.map((x) => `
        <tr class="${x.status === 'open' ? '' : 'quiet'}">
          <td>${kst(x.at)}</td>
          <td>${x.target_id
            ? `<a class="adm-link" href="#people/${encodeURIComponent(x.target_id)}">${esc(x.target_nick)}</a>`
            : `<b>${esc(x.target_nick)}</b> <span class="adm-pill off" title="회원이 아니라 사람 탭에 없어요">손님</span>`}
            ${x.target_banned ? '<span class="adm-pill bad">정지 중</span>' : ''}
            ${+x.target_open > 1 ? `<div class="adm-dim">이 사람 안 본 신고 ${num(x.target_open)}개</div>` : ''}</td>
          <td>${esc(KIND[x.kind] || x.kind)}</td>
          <td class="adm-why">${x.text ? esc(x.text) : '<span class="adm-dim">—</span>'}</td>
          <td>${esc(x.from)}</td>
          <td class="adm-act">${x.status === 'open'
            ? `<button class="adm-btn blue sm" data-done="${esc(x.id)}" type="button">처리함</button>`
            : `<span class="adm-dim">처리함 · ${esc(x.done_by || '')} ${kst(x.done_at)}${x.note ? `<br>${esc(x.note)}` : ''}</span>`}</td>
        </tr>`).join('')}</tbody>
    </table></div>
    <p class="adm-dim">손님(회원 아님)은 계정이 없어 정지·지우기를 할 수 없어요. 확인했으면 '처리함'만 눌러 주세요.</p>`;
  body.querySelectorAll('[data-done]').forEach((b) => {
    const x = rows.find((y) => String(y.id) === b.dataset.done);
    b.onclick = () => onDone(x, box, ctx);
  });
}

async function onDone(x, box, ctx) {
  if (!x) return;
  const r = await openChange({
    title: `🚩 신고 #${esc(x.id)} 처리함`,
    now: `<b>${esc(x.target_nick)}</b> · ${esc(KIND[x.kind] || x.kind)}${x.text ? ` · "${esc(x.text)}"` : ''} <span class="adm-dim">(${esc(x.from)}의 신고)</span>`,
    preview: () => ({ html: '처리함 <span class="adm-dim">(안 본 목록에서 빠져요)</span>', value: true }),
    note: '처리함은 되돌릴 수 없어요. 적은 이유는 이 신고의 메모로도 남아요. 대상에게 따로 알림이 가지는 않아요.',
    reasonHint: '예: 확인함 — 하루 정지 / 문제없음',
    okLabel: '처리함',
    run: (_v, reason) => api.reportDone(x.id, reason),
  });
  if (r?.status === 'already') return ctx.after({ status: 'ok' }, '이미 처리된 신고였어요');
  return ctx.after(r, `신고 #${x.id}을(를) 처리했어요`);
}

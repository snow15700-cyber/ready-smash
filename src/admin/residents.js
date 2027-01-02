// 💬 AI 주민 탭 (SQL 200 pingpong_admin_res · _switch · _done, docs/dev/residents.md 7-5): 이번 달 금액 · 끄고 켜기 · 신고한 대화만 (주민이 기억하는 이야기는 잠가 두고 여기서 안 보여 줌 — 동의 글에 그렇게 알림)
import { api } from './api.js';
import { openChange } from './change.js';
import { esc, kst, num, pill } from './ui.js';
import { RES } from '../games/residents/data.js';

const usd = (v) => `$${(+v || 0).toFixed(+v && +v < 0.1 ? 4 : 2)}`, onOff = (v) => pill(!!v, '켜짐', '꺼짐');
let openOnly = true;
function setCount(n) {
  const a = document.querySelector('.adm-tabs [data-tab=residents]'); if (!a) return;
  a.querySelector('.adm-count')?.remove(); if (+n > 0) a.insertAdjacentHTML('beforeend', `<span class="adm-count">${+n > 99 ? '99+' : num(n)}</span>`);
}
export async function refreshResidentCount() { const r = await api.residents(true); if (r.status === 'ok') setCount(r.open); }

export async function renderResidents(box, ctx) {
  if (!box.querySelector('.adm-residents')) box.innerHTML = '<section class="adm-card adm-residents"><p class="adm-dim">불러오는 중…</p></section>';
  const want = openOnly, r = await api.residents(want); if (r.status === 'no_admin') return ctx.kick();
  const sec = box.querySelector('.adm-residents'); if (!sec || want !== openOnly) return; // 기다리는 동안 탭·보기를 바꿨음
  if (r.status !== 'ok') { sec.innerHTML = '<h2>💬 AI 주민</h2><p class="adm-bad">불러오지 못했어요. 서버 SQL 200을 실행했는지 확인하고 잠시 뒤 다시 해 주세요.</p>'; return; }
  setCount(r.open); const rows = Array.isArray(r.rows) ? r.rows : [];
  sec.innerHTML = `
    <div class="adm-head"><h2>💬 AI 주민</h2><button class="adm-btn ${r.on ? 'red' : 'blue'}" id="res-sw" type="button">${r.on ? 'AI 끄기' : 'AI 켜기'}</button></div>
    ${r.ready ? '' : '<p class="adm-bad">서버 비밀(RES_AI_SECRET)을 아직 안 만들었어요. 켜도 AI가 대답하지 않아요.</p>'}
    <table class="adm-tbl"><tbody>
      <tr><th>AI 대화</th><td>${onOff(r.on)}</td></tr>
      <tr><th>이번 달 쓴 금액</th><td><b>${usd(r.used_month)}</b> / ${usd(r.month_usd)}</td></tr>
      <tr><th>오늘 쓴 금액</th><td><b>${usd(r.used_today)}</b> / 오늘 몫 ${usd(r.today_cap)}</td></tr>
      <tr><th>오늘 대화</th><td>${num(r.people_today)}명이 ${num(r.turns_today)}마디${+r.fails_today ? `, 대답 실패 ${num(r.fails_today)}번` : ''}</td></tr>
    </tbody></table>
    <p class="adm-dim">금액은 게임이 어림한 값이에요. 정확한 금액은 구글 AI Studio에서 확인해 주세요. 끄거나 한도를 넘으면 주민은 미리 써 둔 말을 해요.</p>
    <div class="adm-head"><h2>신고한 대화</h2><div class="adm-seg">
      <label><input type="radio" name="res-open" value="1" ${openOnly ? 'checked' : ''}> 안 본 것만</label><label><input type="radio" name="res-open" value="0" ${openOnly ? '' : 'checked'}> 모두 (최근 200개)</label></div></div>
    ${rows.length ? `<div class="adm-scroll"><table class="adm-tbl adm-rep"><thead><tr><th>언제</th><th>주민</th><th>한 말</th><th>AI의 대답</th><th>신고한 사람</th><th>처리</th></tr></thead><tbody>${rows.map((x) => `
      <tr class="${x.status === 'open' ? '' : 'quiet'}"><td>${kst(x.at)}</td><td>${esc(RES[x.res]?.name || x.res)}</td><td>${esc(x.q)}</td><td>${esc(x.a)}</td><td><a class="adm-link" href="#people/${encodeURIComponent(x.from_id)}">${esc(x.from)}</a></td>
      <td class="adm-act">${x.status === 'open' ? `<button class="adm-btn blue sm" data-done="${esc(x.id)}" type="button">처리함</button>` : `<span class="adm-dim">처리함 · ${esc(x.done_by || '')} ${kst(x.done_at)}${x.note ? `<br>${esc(x.note)}` : ''}</span>`}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="adm-dim">${openOnly ? '안 본 신고가 없어요.' : '아직 신고가 없어요.'}</p>`}`;
  sec.querySelectorAll('[name=res-open]').forEach((el) => { el.onchange = () => { openOnly = el.value === '1'; renderResidents(box, ctx); }; });
  sec.querySelector('#res-sw').onclick = async () => {
    const on = !r.on, q = await openChange({ title: `💬 AI 대화 ${on ? '켜기' : '끄기'}`, now: onOff(r.on), preview: () => ({ html: onOff(on), value: on }), okLabel: on ? '켜기' : '끄기',
      note: on ? '실제 서비스와 테스트 버전에 함께 적용돼요. 켜면 대화한 만큼 AI 요금이 나가요.' : '실제 서비스와 테스트 버전에 함께 적용돼요. 이야기 중이던 사람도 다음 마디부터 미리 써 둔 말을 들어요.', run: (v, reason) => api.residentSwitch(v, reason) });
    return ctx.after(q, `AI 대화를 ${on ? '켰어요' : '껐어요'}`);
  };
  sec.querySelectorAll('[data-done]').forEach((b) => { const x = rows.find((y) => String(y.id) === b.dataset.done); b.onclick = async () => {
    const q = await openChange({ title: `💬 신고 #${esc(x.id)} 처리함`, now: `"${esc(x.a)}"`, preview: () => ({ html: '처리함 <span class="adm-dim">(안 본 목록에서 빠져요)</span>', value: true }), note: '처리함은 되돌릴 수 없어요. 신고한 사람에게 알림은 가지 않아요.', reasonHint: '예: 지시 글 고치기 / 문제없음', okLabel: '처리함', run: (_v, reason) => api.residentDone(x.id, reason) });
    return ctx.after(q?.status === 'already' ? { status: 'ok' } : q, `신고 #${x.id}을(를) 처리했어요`); }; });
}

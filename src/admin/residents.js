// 💬 AI 주민 탭 (SQL 200 pingpong_admin_res · _switch · _done, docs/dev/residents.md 7-5): 이번 달 금액 · 끄고 켜기 · 신고한 대화 · 💛 주민이 기억하는 것(SQL 201 pingpong_admin_res_memos, 펴 보면 바꾼 기록에 남음)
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
    : `<p class="adm-dim">${openOnly ? '안 본 신고가 없어요.' : '아직 신고가 없어요.'}</p>`}
    <div class="adm-memos"></div>`;
  renderMemos(sec.querySelector('.adm-memos'), ctx);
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

// 💛 주민이 기억하는 것: 메모가 있는 사람 목록 → [보기]를 눌러야 글이 나옴
let find = '', shown = null; // shown = 펴 본 사람 { id, friends }
async function renderMemos(el, ctx) {
  const r = await api.residentMemos(null, find); if (r.status === 'no_admin') return ctx.kick(); if (!el.isConnected) return;
  const head = '<div class="adm-head"><h2>💛 주민이 기억하는 것</h2></div>';
  if (r.status !== 'ok') { el.innerHTML = `${head}<p class="adm-dim">아직 볼 수 없어요. 서버 SQL 201을 실행했는지 확인해 주세요.</p>`; return; }
  const rows = Array.isArray(r.rows) ? r.rows : [];
  const open = () => Object.entries(shown.friends).map(([k, f]) => `<b>${esc(RES[k]?.name || k)}</b> <span class="adm-dim">만난 날 ${num(f.days)}일${f.pet ? `, 별명 ${esc(f.pet)}` : ''}</span><ul>${(f.memos || []).map((m) => `<li>${esc(m.memo)} <span class="adm-dim">다음에 할 말: "${esc(m.line)}"${m.told ? ' (이미 꺼냄)' : ''}</span></li>`).join('') || '<li class="adm-dim">적어 둔 것이 없어요.</li>'}</ul>`).join('');
  el.innerHTML = `${head}<p class="adm-dim">[보기]를 누르면 누가 누구 것을 봤는지 바꾼 기록에 남아요. 본인이 지운 것과 60일이 지난 것은 여기서도 사라져요.</p>
    <form class="adm-memo-find"><input type="search" maxlength="10" placeholder="닉네임 찾기" aria-label="닉네임 찾기" value="${esc(find)}"> <button class="adm-btn blue sm">찾기</button></form>
    ${rows.length ? `<div class="adm-scroll"><table class="adm-tbl"><thead><tr><th>사람</th><th>메모</th><th>마지막 대화</th><th></th></tr></thead><tbody>${rows.map((x) => `
      <tr><td><a class="adm-link" href="#people/${encodeURIComponent(x.id)}">${esc(x.nick)}</a></td><td>${num(x.n)}줄</td><td>${kst(x.last)}</td><td class="adm-act"><button class="adm-btn blue sm" data-memo="${esc(x.id)}" type="button">${shown?.id === x.id ? '접기' : '보기'}</button></td></tr>
      ${shown?.id === x.id ? `<tr><td colspan="4">${open()}</td></tr>` : ''}`).join('')}</tbody></table></div>`
    : `<p class="adm-dim">${find ? '그 닉네임으로 적어 둔 것이 없어요.' : '아직 적어 둔 것이 없어요.'}</p>`}<p class="adm-bad" role="alert"></p>`;
  el.querySelector('form').onsubmit = (e) => { e.preventDefault(); find = el.querySelector('input').value.trim(); shown = null; renderMemos(el, ctx); };
  el.querySelectorAll('[data-memo]').forEach((b) => { b.onclick = async () => {
    const id = b.dataset.memo; if (shown?.id === id) { shown = null; return renderMemos(el, ctx); } b.disabled = true;
    const q = await api.residentMemos(id); if (q.status === 'no_admin') return ctx.kick(); if (q.status !== 'ok') { b.disabled = false; el.querySelector('.adm-bad').textContent = '불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'; return; }
    shown = { id, friends: q.friends || {} }; renderMemos(el, ctx); }; });
}

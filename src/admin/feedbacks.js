// 📮 건의·버그 탭 (SQL 166 pingpong_admin_feedbacks · pingpong_admin_feedback_done, docs/dev/feedback.md)
// 게임 메뉴 '건의·버그 제보'로 온 글 → 읽고 '처리함'(메모 + 확인 창). 보낸 사람에게 알림은 가지 않음.
// 글·기기 정보는 브라우저가 보낸 것이라 모두 esc()로 글자로만 보여 준다.
import { api } from './api.js';
import { esc, kst, num } from './ui.js';
import { openChange } from './change.js';

const KIND = { bug: '버그', idea: '건의', etc: '기타' };
let openOnly = true;

function setCount(n) {
  const a = document.querySelector('.adm-tabs [data-tab=feedbacks]');
  if (!a) return;
  a.querySelector('.adm-count')?.remove();
  if (+n > 0) a.insertAdjacentHTML('beforeend', `<span class="adm-count">${+n > 99 ? '99+' : num(n)}</span>`);
}
export async function refreshFeedbackCount() {
  const r = await api.feedbacks(true, 1);
  if (r.status === 'ok') setCount(r.open);
}

// 브라우저 이름표(user agent) → 짧은 글
function device(ua) {
  const s = String(ua || '');
  const os = /iPhone/.test(s) ? '아이폰' : /iPad/.test(s) ? '아이패드' : /Android/.test(s) ? '안드로이드' : /Windows/.test(s) ? '윈도우' : /Mac OS/.test(s) ? '맥' : /CrOS/.test(s) ? '크롬북' : /Linux/.test(s) ? '리눅스' : '';
  const b = [['엣지', /Edg\w*\/(\d+)/], ['삼성 인터넷', /SamsungBrowser\/(\d+)/], ['웨일', /Whale\/(\d+)/], ['파이어폭스', /(?:Firefox|FxiOS)\/(\d+)/], ['크롬', /(?:Chrome|CriOS)\/(\d+)/], ['사파리', /Version\/(\d+).*Safari/]]
    .map(([n, re]) => (re.exec(s) ? `${n} ${re.exec(s)[1]}` : '')).find(Boolean) || '';
  return [os, b].filter(Boolean).join(' · ') || '알 수 없는 기기';
}
function infoHtml(i) {
  if (!i || typeof i !== 'object') return '<span class="adm-dim">—</span>';
  const errs = Array.isArray(i.errors) ? i.errors : [];
  const line = [device(i.ua), i.screen, i.place, i.ver === 'test' ? '테스트 버전' : ''].filter(Boolean).map(esc).join(' · ');
  return `<div>${line}</div>
    <details class="adm-fb-more"><summary>${errs.length ? `최근 오류 ${num(errs.length)}개` : '자세히 (오류 없음)'}</summary>
      <code>${esc(i.ua || '')}</code>
      ${errs.map((e) => `<div><b>${kst(e?.t)}</b> ${esc(e?.msg)}<pre>${esc(e?.stack)}</pre></div>`).join('')}
    </details>`;
}

export async function renderFeedbacks(box, ctx) {
  if (!box.querySelector('.adm-feedbacks')) {
    box.innerHTML = `
      <section class="adm-card adm-feedbacks">
        <div class="adm-head"><h2>📮 건의·버그</h2>
          <div class="adm-seg">
            <label><input type="radio" name="fb-open" value="1" ${openOnly ? 'checked' : ''}> 안 본 것만</label>
            <label><input type="radio" name="fb-open" value="0" ${openOnly ? '' : 'checked'}> 모두 (최근 200개)</label>
          </div></div>
        <p class="adm-dim">게임 메뉴의 '건의·버그 제보'로 온 글이에요(로그인한 사람만, 하루 10개까지). 기기 정보와 오류는 버그 제보에만 붙어요. 다 봤으면 '처리함'을 눌러 주세요.</p>
        <div id="adm-fb-body"><p class="adm-dim">불러오는 중…</p></div>
      </section>`;
    box.querySelectorAll('[name=fb-open]').forEach((el) => { el.onchange = () => { openOnly = el.value === '1'; renderFeedbacks(box, ctx); }; });
  }
  const want = openOnly;
  const r = await api.feedbacks(want, 200);
  if (r.status === 'no_admin') return ctx.kick();
  const body = box.querySelector('#adm-fb-body');
  if (!body || want !== openOnly) return; // 기다리는 동안 탭·보기를 바꿨으면 그리지 않기
  if (r.status !== 'ok') { body.innerHTML = '<p class="adm-bad">불러오지 못했어요. 서버 SQL 166을 실행했는지 확인하고 잠시 뒤 다시 해 주세요.</p>'; return; }
  setCount(r.open);
  const rows = Array.isArray(r.rows) ? r.rows : [];
  if (!rows.length) { body.innerHTML = `<p class="adm-dim">${openOnly ? '안 본 제보가 없어요.' : '아직 온 제보가 없어요.'}</p>`; return; }
  body.innerHTML = `
    <p class="adm-dim">${openOnly ? `안 본 제보 <b>${num(r.open)}</b>개` : `최근 ${rows.length}개 · 안 본 것 ${num(r.open)}개`}</p>
    <div class="adm-scroll"><table class="adm-tbl adm-rep adm-fb">
      <thead><tr><th>언제</th><th>종류</th><th>내용</th><th>보낸 사람</th><th>기기</th><th>처리</th></tr></thead>
      <tbody>${rows.map((x) => `
        <tr class="${x.status === 'open' ? '' : 'quiet'}">
          <td>${kst(x.at)}</td>
          <td>${esc(KIND[x.kind] || x.kind)}</td>
          <td class="adm-fb-text">${esc(x.text)}</td>
          <td><a class="adm-link" href="#people/${encodeURIComponent(x.from_id)}">${esc(x.from)}</a></td>
          <td class="adm-fb-info">${infoHtml(x.info)}</td>
          <td class="adm-act">${x.status === 'open'
            ? `<button class="adm-btn blue sm" data-done="${esc(x.id)}" type="button">처리함</button>`
            : `<span class="adm-dim">처리함 · ${esc(x.done_by || '')} ${kst(x.done_at)}${x.note ? `<br>${esc(x.note)}` : ''}</span>`}</td>
        </tr>`).join('')}</tbody>
    </table></div>`;
  body.querySelectorAll('[data-done]').forEach((b) => {
    const x = rows.find((y) => String(y.id) === b.dataset.done);
    b.onclick = () => onDone(x, ctx);
  });
}

async function onDone(x, ctx) {
  if (!x) return;
  const short = String(x.text).length > 80 ? `${String(x.text).slice(0, 80)}…` : x.text;
  const r = await openChange({
    title: `📮 제보 #${esc(x.id)} 처리함`,
    now: `${esc(KIND[x.kind] || x.kind)} · "${esc(short)}" <span class="adm-dim">(${esc(x.from)})</span>`,
    preview: () => ({ html: '처리함 <span class="adm-dim">(안 본 목록에서 빠져요)</span>', value: true }),
    note: '처리함은 되돌릴 수 없어요. 적은 메모는 관리자만 볼 수 있고, 보낸 사람에게 알림은 가지 않아요.',
    reasonHint: '예: 고침 / 다음 업데이트에 넣기 / 안 하기로 함',
    okLabel: '처리함',
    run: (_v, reason) => api.feedbackDone(x.id, reason),
  });
  if (r?.status === 'already') return ctx.after({ status: 'ok' }, '이미 처리된 제보였어요');
  return ctx.after(r, `제보 #${x.id}을(를) 처리했어요`);
}

// 🛠️ 관리자 '바꾸기' 창 — 바꾸기 전에 꼭: 지금 값 → 바뀔 값 보여 주기 + 이유 입력(2자 이상) + 진짜 서비스 경고 + 확인 버튼.
// openChange({ title, now, input?, preview?, note?, run }) → 바꾸면 서버 결과, 취소하면 null
//  · input: 값 넣는 칸 HTML (없으면 켜기/끄기처럼 바뀔 값이 정해진 것)
//  · preview(box) → { html, value, err } : 지금 입력으로 바뀔 값 (err가 있으면 버튼 잠김)
//  · run(value, reason) → 서버 호출 Promise
//  · inputLabel: 넣는 칸 이름 · reasonHint: 이유 칸 예시 글
//  · danger: 빨간 테두리(계정 지우기처럼 되돌릴 수 없는 것)
//  · reason: 이유 칸에 미리 넣을 글 (되돌리기 = "되돌리기: #id")
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MSG = {
  need_reason: '이유를 2자 이상 적어 주세요.',
  bad: '서버가 값이 이상하다고 했어요. (없는 아이템 id · 날짜 형식 · 숫자 범위를 확인해 주세요)',
  not_found: '그 사람(또는 신고)을 찾을 수 없어요. 이미 지워졌을 수 있어요.',
  bad_nick: '닉네임은 1~10자이고, 금칙어(욕설·운영자·관리자 등)는 쓸 수 없어요.',
  taken: '다른 사람이 이미 쓰고 있는 닉네임이에요. (대문자·소문자만 다른 것도 같은 이름으로 쳐요)',
  same: '지금 닉네임과 똑같아요.',
  item_locked: '크리스마스 아이템·업적 보상 옷은 하나씩 바꿀 수 없어요.',
  error: '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.',
};

export function openChange({ title, now, input = '', preview, note = '', reason = '', okLabel = '진짜로 바꾸기', danger = false, inputLabel = '바꿀 값', reasonHint = '예: 12/24 크리스마스 오픈', run }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'adm-modal' + (danger ? ' danger' : '');
    wrap.innerHTML = `
      <form class="adm-card adm-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${title}</h2>
        <table class="adm-kv adm-diff">
          <tr><th>지금</th><td>${now}</td></tr>
          ${input ? `<tr><th>${esc(inputLabel)}</th><td class="adm-input-cell">${input}</td></tr>` : ''}
          <tr><th>바뀐 뒤</th><td class="adm-after"></td></tr>
        </table>
        ${note ? `<div class="adm-info">${note}</div>` : ''}
        <label class="adm-field">왜 바꾸나요? <span class="adm-dim">(2자 이상, 변경 기록에 남아요)</span>
          <input class="adm-input adm-reason" maxlength="200" placeholder="${esc(reasonHint)}" value="${esc(reason)}"></label>
        <p class="adm-warn-line">⚠️ 진짜 서비스에 <b>바로</b> 적용돼요 (test 주소도 같은 DB)</p>
        <p class="adm-msg" role="alert"></p>
        <div class="adm-row">
          <button class="adm-btn ghost adm-cancel" type="button">취소</button>
          <button class="adm-btn red adm-ok" type="submit" disabled>${esc(okLabel)}</button>
        </div>
      </form>`;
    document.body.appendChild(wrap);
    const form = wrap.querySelector('form');
    const after = wrap.querySelector('.adm-after');
    const reasonEl = wrap.querySelector('.adm-reason');
    const ok = wrap.querySelector('.adm-ok');
    const msg = wrap.querySelector('.adm-msg');
    let cur = { value: undefined };
    let busy = false;

    const update = () => {
      cur = preview(wrap) || {};
      after.innerHTML = cur.err ? `<span class="adm-bad">${esc(cur.err)}</span>` : cur.html;
      ok.disabled = busy || !!cur.err || reasonEl.value.trim().length < 2;
    };
    const close = (r) => { document.removeEventListener('keydown', onKey); wrap.remove(); resolve(r); };
    const onKey = (e) => { if (e.key === 'Escape' && !busy) close(null); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('input', update);
    wrap.addEventListener('change', update);
    wrap.querySelector('.adm-cancel').onclick = () => { if (!busy) close(null); };
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && !busy) close(null); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      update();
      if (ok.disabled) return;
      busy = true; ok.disabled = true; msg.textContent = '바꾸는 중…';
      const r = await run(cur.value, reasonEl.value.trim());
      busy = false;
      if (r.status === 'ok' || r.status === 'no_admin' || r.status === 'already') return close(r); // already = 그새 다른 관리자가 처리함
      msg.textContent = MSG[r.status] || MSG.error;
      update();
    });
    update();
    (wrap.querySelector('.adm-input-cell input, .adm-input-cell select') || reasonEl).focus();
  });
}

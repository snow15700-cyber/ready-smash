// 🎄 소원 탭 (SQL 103 pingpong_admin_wishes · _wish_edit · _wish_hide · _wish_delete · 109 📷 _wish_photo · _wish_photo_delete)
// 사람들은 소원을 여러 개 달 수 있고 고칠 수 없음(하루 5개) → 고치기·숨기기·지우기는 여기서만.
// 바꿀 때마다 이유(2자 이상) + 확인 창, 변경 기록에 남음.
import { api } from './api.js';
import { esc, kst, num } from './ui.js';
import { openChange } from './change.js';

let query = '';
let hiddenOnly = false;

const ORN = { ball: '🔴', star: '⭐', cane: '🍬', gift: '🎁' };

export async function renderWishes(box, ctx) {
  if (!box.querySelector('.adm-wishes')) {
    box.innerHTML = `
      <section class="adm-card adm-wishes">
        <div class="adm-head"><h2>🎄 소원</h2>
          <div class="adm-seg">
            <label><input type="radio" name="wish-hid" value="0" ${hiddenOnly ? '' : 'checked'}> 모두</label>
            <label><input type="radio" name="wish-hid" value="1" ${hiddenOnly ? 'checked' : ''}> 숨긴 것만</label>
          </div></div>
        <p class="adm-dim">사람들은 소원을 하루 5개까지 달 수 있고 <b>스스로 고칠 수 없어요</b>. 고치기·숨기기·지우기는 여기서만 해요.
          신고가 정해진 수(⚙️ 설정값 '🚩 소원 숨김 신고 수')만큼 모이면 저절로 숨겨지고, '되살리기'를 누르면 신고 수가 0부터 다시 세져요.
          익명 소원도 여기서는 진짜 닉네임이 보여요(다른 사람에겐 말하지 않기).</p>
        <form class="adm-search" id="adm-wq-form">
          <input class="adm-input" id="adm-wq" value="${esc(query)}" placeholder="닉네임이나 소원 글 일부 (비우면 최근 200개)" autocomplete="off" spellcheck="false">
          <button class="adm-btn blue" type="submit">찾기</button>
        </form>
        <div id="adm-w-body"><p class="adm-dim">불러오는 중…</p></div>
      </section>`;
    box.querySelectorAll('[name=wish-hid]').forEach((el) => { el.onchange = () => { hiddenOnly = el.value === '1'; renderWishes(box, ctx); }; });
    box.querySelector('#adm-wq-form').addEventListener('submit', (e) => { e.preventDefault(); query = box.querySelector('#adm-wq').value.trim(); renderWishes(box, ctx); });
  }
  const r = await api.wishes(query, hiddenOnly, 200);
  if (r.status === 'no_admin') return ctx.kick();
  const body = box.querySelector('#adm-w-body');
  if (!body) return;
  if (r.status !== 'ok') {
    body.innerHTML = '<p class="adm-bad">불러오지 못했어요. 서버 SQL 103을 실행했는지 확인하고, 잠시 뒤 다시 해 주세요.</p>';
    return;
  }
  const rows = Array.isArray(r.rows) ? r.rows : [];
  const head = `<p class="adm-dim">전체 <b>${num(r.total)}</b>개 · 숨김 ${num(r.hidden)}개${query ? ` · '${esc(query)}' 찾은 것 ${rows.length}개` : ''}</p>`;
  if (!rows.length) { body.innerHTML = head + `<p class="adm-dim">${hiddenOnly ? '숨긴 소원이 없어요 👍' : '소원이 없어요.'}</p>`; return; }
  body.innerHTML = head + `
    <div class="adm-scroll"><table class="adm-tbl adm-rep">
      <thead><tr><th>단 때</th><th>누가</th><th>소원</th><th>공감</th><th>신고</th><th>상태</th><th>바꾸기</th></tr></thead>
      <tbody>${rows.map((w) => `
        <tr class="${w.hidden ? 'quiet' : ''}">
          <td>${kst(w.created_at)}</td>
          <td>${w.player_id ? `<a class="adm-link" href="#people/${encodeURIComponent(w.player_id)}">${esc(w.nick)}</a>` : esc(w.nick)}
            ${w.anonymous ? '<span class="adm-pill off" title="다른 사람에겐 익명의 산타로 보여요">익명</span>' : ''}</td>
          <td class="adm-why">${ORN[w.ornament] || ''} ${esc(w.text)}${w.has_photo ? `<div class="adm-wph" data-wph="${esc(w.id)}"><button class="adm-btn ghost sm" data-w="photo" data-id="${esc(w.id)}" type="button">📷 사진 보기</button></div>` : ''}</td>
          <td>${num(w.likes)}</td>
          <td>${+w.reports ? `<b>${num(w.reports)}</b>` : '<span class="adm-dim">0</span>'}</td>
          <td>${w.hidden ? '<span class="adm-pill bad">숨김</span>' : '<span class="adm-pill on">보임</span>'}</td>
          <td class="adm-act">
            <button class="adm-btn ghost sm" data-w="edit" data-id="${esc(w.id)}" type="button">✏️ 고치기</button>
            <button class="adm-btn ghost sm" data-w="hide" data-id="${esc(w.id)}" type="button">${w.hidden ? '👁️ 되살리기' : '🙈 숨기기'}</button>
            ${w.has_photo ? `<button class="adm-btn ghost sm" data-w="phdel" data-id="${esc(w.id)}" type="button">📷 사진만 지우기</button>` : ''}
            <button class="adm-btn red sm" data-w="del" data-id="${esc(w.id)}" type="button">🗑️ 지우기</button>
          </td>
        </tr>`).join('')}</tbody>
    </table></div>`;
  body.querySelectorAll('[data-w]').forEach((b) => {
    const w = rows.find((x) => String(x.id) === b.dataset.id);
    const k = b.dataset.w;
    if (k === 'photo') { b.onclick = () => showPhoto(w, b, ctx); return; }
    b.onclick = () => (k === 'edit' ? onEdit : k === 'hide' ? onHide : k === 'phdel' ? onPhotoDelete : onDelete)(w, ctx);
  });
}

// 📷 109: 사진 보기 (숨긴 소원도) — 그 칸에 작게, 누르면 새 탭에서 크게
async function showPhoto(w, btn, ctx) {
  if (!w) return;
  btn.disabled = true; btn.textContent = '불러오는 중…';
  const r = await api.wishPhoto(w.id);
  if (r.status === 'no_admin') return ctx.kick();
  const box = btn.parentElement;
  if (r.status !== 'ok' || !/^data:image\/jpeg;base64,/.test(r.photo || '')) { box.innerHTML = '<span class="adm-dim">사진이 없어요(지워졌을 수 있어요)</span>'; return; }
  const img = new Image();
  img.src = r.photo; img.alt = '소원 사진'; img.title = '누르면 크게';
  img.style.cssText = 'display:block;max-width:260px;max-height:180px;margin-top:6px;border-radius:8px;cursor:zoom-in';
  img.onclick = () => { const wv = window.open(); if (wv) { wv.document.title = '소원 사진'; const im = wv.document.createElement('img'); im.src = r.photo; im.style.maxWidth = '100%'; wv.document.body.appendChild(im); } };
  box.replaceChildren(img);
}

async function onPhotoDelete(w, ctx) {
  if (!w) return;
  const r = await openChange({
    title: '📷 사진만 지우기',
    now: `${who(w)} · "${esc(w.text)}" · 사진 있음`,
    preview: () => ({ html: '사진 없음 <span class="adm-dim">(글·공감은 그대로)</span>', value: true }),
    note: '<b>되돌릴 수 없어요.</b> 글은 괜찮은데 사진만 문제일 때 써요. 소원을 통째로 가리려면 \'숨기기\'를 써 주세요.',
    reasonHint: '예: 다른 사람 얼굴이 허락 없이 찍힘',
    okLabel: '사진 지우기',
    danger: true,
    run: (_v, reason) => api.wishPhotoDelete(w.id, reason),
  });
  return ctx.after(r, '사진을 지웠어요');
}

const who = (w) => `<b>${esc(w.nick)}</b>${w.anonymous ? ' <span class="adm-dim">(익명)</span>' : ''}`;

async function onEdit(w, ctx) {
  if (!w) return;
  const r = await openChange({
    title: '✏️ 소원 고치기',
    now: `${who(w)} · "${esc(w.text)}"`,
    inputLabel: '고친 글',
    input: `<input class="adm-input adm-v" maxlength="60" value="${esc(w.text)}" style="width:100%" autocomplete="off">`,
    preview: (box) => {
      const v = box.querySelector('.adm-v').value.replace(/[\r\n\t]+/g, ' ').trim();
      if (!v) return { err: '한 글자 이상 적어 주세요' };
      if (v.length > 60) return { err: '60자까지 적을 수 있어요' };
      if (v === w.text) return { err: '글이 그대로예요' };
      return { html: `"${esc(v)}" <span class="adm-dim">(${v.length}/60)</span>`, value: v };
    },
    note: '쓴 사람에게 따로 알림은 가지 않아요. 고치기 전 글은 변경 기록에 남아요.',
    reasonHint: '예: 쓴 사람이 오타 고쳐 달라고 함',
    okLabel: '고치기',
    run: (v, reason) => api.wishEdit(w.id, v, reason),
  });
  return ctx.after(r, '소원을 고쳤어요');
}

async function onHide(w, ctx) {
  if (!w) return;
  const hide = !w.hidden;
  const r = await openChange({
    title: hide ? '🙈 소원 숨기기' : '👁️ 소원 되살리기',
    now: `${who(w)} · "${esc(w.text)}" · ${w.hidden ? '숨김' : '보임'}${+w.reports ? ` · 신고 ${num(w.reports)}` : ''}`,
    preview: () => ({ html: hide ? '숨김 <span class="adm-dim">(트리·목록에서 안 보여요)</span>' : '보임 <span class="adm-dim">(신고 수도 0으로)</span>', value: hide }),
    note: hide ? '쓴 사람에게는 \'내 소원이 숨겨졌어요\' 안내가 보여요. 언제든 되살릴 수 있어요.' : '되살리면 이 소원의 신고 기록이 지워져서, 다시 신고가 모여야 숨겨져요.',
    reasonHint: hide ? '예: 다른 사람 놀리는 글' : '예: 잘못 숨겨짐 — 문제없는 글',
    okLabel: hide ? '숨기기' : '되살리기',
    run: (v, reason) => api.wishHide(w.id, v, reason),
  });
  return ctx.after(r, hide ? '소원을 숨겼어요' : '소원을 되살렸어요');
}

async function onDelete(w, ctx) {
  if (!w) return;
  const r = await openChange({
    title: '🗑️ 소원 지우기',
    now: `${who(w)} · "${esc(w.text)}" · 공감 ${num(w.likes)}`,
    preview: () => ({ html: '<b>지워짐</b> <span class="adm-dim">(공감·신고도 같이)</span>', value: true }),
    note: '<b>되돌릴 수 없어요.</b> 글은 변경 기록에만 남아요. 잠깐 가리기만 하려면 \'숨기기\'를 써 주세요. 지워도 그 사람의 오늘 단 개수는 그대로예요.',
    reasonHint: '예: 개인 정보(전화번호)가 적혀 있음',
    okLabel: '지우기',
    danger: true,
    run: (_v, reason) => api.wishDelete(w.id, reason),
  });
  return ctx.after(r, '소원을 지웠어요');
}

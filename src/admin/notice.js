// 📢 공지 한 줄 (관리자 🛠️ 운영 탭 맨 위) — 서버 = supabase/96_notice_shop_switch.sql
//  · 지금 공지: pingpong_notice() (게임과 같은 함수, 만료됐으면 null)
//  · 쓰기: pingpong_admin_notice(글 1~120자, info 파랑 / warn 주황, 1~168시간 또는 0 = 지울 때까지) · 지우기 = 빈 글
//  · 변경 기록 action 'notice' → 되돌리기 = 그때 글·종류로(시간은 0 = 지울 때까지)
import { api } from './api.js';
import { openChange } from './change.js';
import { esc, kst, empty } from './ui.js';

const LEVEL = { info: '파랑 (안내)', warn: '주황 (주의)' };
const MAX = 120;

// 서버와 같게: 연속 공백 → 한 칸, 앞뒤 공백 빼기. 글자 수는 코드포인트 기준(char_length)
export const cleanText = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const len = (t) => [...t].length;

let cur = null; // 마지막으로 불러온 공지 {text, level, until} 또는 null

// 게임 화면 위에 뜨는 모습 흉내
const banner = (text, level) => `<div class="adm-banner ${level === 'warn' ? 'warn' : 'info'}">📢 ${esc(text)}</div>`;
const untilTxt = (until) => (until ? `<b>${kst(until)}</b>까지 <span class="adm-dim">(지나면 저절로 사라져요)</span>` : '<b>지울 때까지</b> 계속 떠요');
const noticeHtml = (n) => (n?.text ? `${banner(n.text, n.level)}<div class="adm-dim">${esc(LEVEL[n.level] || n.level)} · ${untilTxt(n.until)}</div>` : '<span class="adm-pill off">공지 없음</span>');

export async function loadNotice() {
  const r = await api.notice();
  if (r.status !== 'ok') return { ok: false };
  cur = r.notice || null;
  return { ok: true, notice: cur, shopClosed: !!r.shop_closed };
}

export function noticeCardHtml(res) {
  return `
    <section class="adm-card" id="adm-notice">
      <h2>📢 공지 한 줄</h2>
      <p class="adm-dim">게임 화면 위에 한 줄로 떠요(게임은 들어올 때 + 5분마다 확인 → 바꾸면 최대 5분 뒤에 보여요).</p>
      ${res.ok ? `<div class="adm-notice-now">${noticeHtml(res.notice)}</div>
      <div class="adm-btns">
        <button class="adm-btn blue" data-notice="write" type="button">✏️ ${res.notice ? '공지 바꾸기' : '공지 쓰기'}</button>
        ${res.notice ? '<button class="adm-btn ghost" data-notice="clear" type="button">🗑️ 공지 지우기</button>' : ''}
      </div>` : '<p class="adm-bad">지금 공지를 불러오지 못했어요. ↻ 새로고침을 눌러 주세요.</p>'}
    </section>`;
}

// 쓰기 창의 넣는 칸
function writeInput(n) {
  const lv = n?.level === 'warn' ? 'warn' : 'info';
  return `
    <textarea class="adm-input adm-nt" rows="2" maxlength="300" placeholder="예: 오늘 17시~17시 10분 서버 점검이 있어요" style="width:100%;resize:vertical">${esc(n?.text || '')}</textarea>
    <div class="adm-dim adm-nt-count"></div>
    <div class="adm-seg">
      <label><input type="radio" name="adm-nl" value="info" ${lv === 'info' ? 'checked' : ''}> <span class="adm-dot info"></span>파랑 (안내)</label>
      <label><input type="radio" name="adm-nl" value="warn" ${lv === 'warn' ? 'checked' : ''}> <span class="adm-dot warn"></span>주황 (주의)</label>
    </div>
    <div class="adm-hours">
      <input type="number" class="adm-input adm-nh" min="0" max="168" step="1" value="${n?.until ? 24 : 0}" style="width:6em"> 시간 동안
      ${[1, 3, 24, 72, 0].map((h) => `<button class="adm-btn ghost sm" data-h="${h}" type="button">${h ? `${h}시간` : '지울 때까지'}</button>`).join('')}
      <div class="adm-dim">1~168시간(7일) · <b>0 = 지울 때까지</b></div>
    </div>`;
}

async function writeNotice(ctx) {
  const p = openChange({
    title: '📢 공지 쓰기', now: noticeHtml(cur), inputLabel: '새 공지', input: writeInput(cur),
    reasonHint: '예: 서버 점검 안내',
    preview: (box) => {
      const t = cleanText(box.querySelector('.adm-nt').value);
      const n = len(t);
      const cnt = box.querySelector('.adm-nt-count');
      cnt.textContent = `${n} / ${MAX}자`;
      cnt.classList.toggle('adm-bad', n > MAX);
      const lv = box.querySelector('input[name="adm-nl"]:checked')?.value || 'info';
      const hs = box.querySelector('.adm-nh').value.trim();
      if (!n) return { err: '공지 글을 적어 주세요 (지우려면 "공지 지우기" 버튼)' };
      if (n > MAX) return { err: `${MAX}자까지만 돼요 (지금 ${n}자)` };
      if (!/^\d{1,3}$/.test(hs) || +hs > 168) return { err: '시간은 0~168 사이 숫자예요 (0 = 지울 때까지)' };
      const h = +hs;
      return {
        html: noticeHtml({ text: t, level: lv, until: h ? new Date(Date.now() + h * 36e5) : null }),
        value: { t, lv, h },
      };
    },
    note: '바꾸면 지금 공지는 <b>바로 바뀌어요</b>(한 번에 하나만). 끝나는 시간은 <b>누른 때부터</b> 세요.',
    okLabel: '공지 올리기',
    run: (v, reason) => api.adminNotice(v.t, v.lv, v.h, reason),
  });
  const box = [...document.querySelectorAll('.adm-modal')].pop();
  const hours = box.querySelector('.adm-nh');
  box.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', () => {
    hours.value = b.dataset.h;
    hours.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  return ctx.after(await p, '공지를 올렸어요');
}

async function clearNotice(ctx) {
  const r = await openChange({
    title: '🗑️ 공지 지우기', now: noticeHtml(cur),
    preview: () => ({ html: noticeHtml(null), value: true }),
    note: '게임 화면에서 공지가 사라져요(최대 5분 뒤). 변경 기록에서 되돌릴 수 있어요.',
    reasonHint: '예: 점검 끝남', okLabel: '진짜로 지우기',
    run: (_v, reason) => api.adminNotice('', 'info', 0, reason),
  });
  return ctx.after(r, '공지를 지웠어요');
}

export function bindNotice(box, ctx) {
  box.querySelectorAll('[data-notice]').forEach((b) => {
    b.onclick = () => (b.dataset.notice === 'write' ? writeNotice(ctx) : clearNotice(ctx));
  });
}

// ── 변경 기록 ──
// 기록의 전/후 {text, level, until} → 글
export function noticeLogVal(v) {
  if (!v || !('text' in v)) return null;
  if (!v.text) return empty;
  const lv = v.level === 'warn' ? 'warn' : 'info';
  return `<span class="adm-dot ${lv}"></span>${esc(v.text)} <span class="adm-dim">· ${v.until ? `${kst(v.until)}까지` : '지울 때까지'}</span>`;
}

// 되돌리기: 그때 글·종류로, 시간은 0(지울 때까지). 그때 글이 없었으면 = 지우기
export function noticeUndoPlan(row) {
  const b = row.before;
  if (!b || !('text' in b)) return null;
  const t = cleanText(b.text);
  const lv = b.level === 'warn' ? 'warn' : 'info';
  const same = t ? cur?.text === t && (cur?.level || 'info') === lv && !cur?.until : !cur;
  return {
    title: t ? '📢 그때 공지로 되돌리기' : '📢 공지 지우기로 되돌리기',
    now: noticeHtml(cur),
    html: noticeHtml(t ? { text: t, level: lv, until: null } : null),
    note: t && b.until ? `그때는 <b>${kst(b.until)}</b>까지였지만, 되돌리면 <b>지울 때까지</b> 떠요. 필요하면 다시 써서 시간을 정해 주세요.` : '',
    same,
    run: (reason) => api.adminNotice(t, lv, 0, reason),
  };
}

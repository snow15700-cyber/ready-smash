// 관리자 화면 공용 도우미 (글자 안전하게 · 한국 시간 · 알약 · 알림)
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const kst = (t, withTime = true) => {
  if (!t) return '—';
  if (t === 'infinity') return '무기한';
  const d = new Date(t);
  if (isNaN(d)) return esc(t);
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) });
};
export const empty = '<span class="adm-empty">비어 있음</span>';
export const pill = (on, yes = '켜짐', no = '꺼짐') => `<span class="adm-pill ${on ? 'on' : 'off'}">${on ? yes : no}</span>`;
export const num = (n) => (n == null ? '—' : Number(n).toLocaleString('ko-KR'));

export function toast(text) {
  document.querySelector('.adm-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'adm-toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

export function debounce(fn, ms = 150) {
  let t = 0;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

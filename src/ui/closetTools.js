// 🗂️ 옷장 정리 도구 한 줄 (docs/dev/cosmetics-series.md 7장 ③): [가진 것만] · 등급 · 정렬. 고른 것은 이 기기에 기억
import { GRADES, GRADE_ORDER, ITEMS } from '../items.js';

const KEY = 'smash-closet-tools', SORTS = { high: '높은 등급 순', fresh: '새로 나온 순', name: '이름 순' };
const S = { own: false, grade: 'all', sort: 'high' };
try { const v = JSON.parse(localStorage.getItem(KEY)) || {}; S.own = v.own === true; if (GRADE_ORDER.includes(v.grade)) S.grade = v.grade; if (Object.hasOwn(SORTS, v.sort)) S.sort = v.sort; } catch { /* 저장이 막힌 브라우저 */ }
const at = new Map(ITEMS.map((i, n) => [i.id, n])); // 목록에서 뒤에 있을수록 나중에 나온 것
const rank = (i) => (i.grade === 'default' ? 9 : GRADE_ORDER.indexOf(i.grade)); // 기본은 늘 맨 앞
const by = {
  high: (a, b) => rank(b) - rank(a) || at.get(a.id) - at.get(b.id),
  fresh: (a, b) => at.get(b.id) - at.get(a.id),
  name: (a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }),
};

// 목록을 거르고 줄 세움. 기본 아이템은 등급을 골라도 남김 (벗을 수 있게)
// secret(i) = 아직 등급도 비밀인 것(???): 등급을 고르면 뺌 (등급이 드러나지 않게)
export const arrange = (list, owns, secret = () => false) => list.filter((i) => (!S.own || owns(i.id)) && (S.grade === 'all' || i.grade === 'default' || (i.grade === S.grade && !secret(i))))
  .sort((a, b) => (b.grade === 'default') - (a.grade === 'default') || by[S.sort](a, b));
// 가진 것 / 없는 것 제목으로 나눠 그리기
export function splitOwned(list, owns, card) {
  return [[list.filter((i) => owns(i.id)), '가진 것'], [list.filter((i) => !owns(i.id)), '없는 것']]
    .map(([l, t]) => (l.length ? `<li class="grid-sep">${t} ${l.filter((i) => i.grade !== 'default').length}</li>${l.map(card).join('')}` : '')).join('');
}
// 고른 조건에 맞는 것이 없을 때 (기본 아이템만 남아도)
export const emptyNote = (list) => (list.some((i) => i.grade !== 'default') || (!S.own && S.grade === 'all') ? ''
  : `<li class="empty-msg">${S.grade === 'all' ? '아직 가진 것이 없어요' : `${S.own ? '가진 것 중에 ' : ''}${GRADES[S.grade].name} 등급이 없어요`}<button type="button" data-ct-reset>모두 보기</button></li>`);

// 도구 줄을 grid 바로 위에 만듦. onChange = 다시 그리기 → 돌려준 함수(보일지) 로 켜고 끔
export function closetTools(grid, onChange) {
  const el = Object.assign(document.createElement('div'), { id: 'closet-tools', className: 'hidden' });
  const opts = (o, now) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === now ? ' selected' : ''}>${n}</option>`).join('');
  const mark = () => { // 고른 것만 표시를 바꿈 (다시 그리면 누르던 자리를 잃음)
    const own = el.querySelector('[data-ct-own]'), grade = el.querySelector('[data-ct="grade"]');
    own.classList.toggle('on', S.own); own.setAttribute('aria-pressed', S.own);
    grade.value = S.grade; grade.classList.toggle('on', S.grade !== 'all'); el.querySelector('[data-ct="sort"]').value = S.sort;
  };
  const draw = () => {
    el.innerHTML = `<button type="button" data-ct-own aria-pressed="false">가진 것만</button>`
      + `<select data-ct="grade" aria-label="등급 고르기">${opts({ all: '모든 등급', ...Object.fromEntries([...GRADE_ORDER].reverse().map((g) => [g, GRADES[g].name])) }, S.grade)}</select>`
      + `<select data-ct="sort" aria-label="정렬">${opts(SORTS, S.sort)}</select>`;
    mark();
  };
  const set = (v) => {
    Object.assign(S, v);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장이 막힌 브라우저 */ }
    mark(); onChange(); grid.scrollTop = 0;
  };
  el.addEventListener('click', (e) => { if (e.target.closest('[data-ct-own]')) set({ own: !S.own }); });
  el.addEventListener('change', (e) => { const k = e.target.dataset.ct; if (k) set({ [k]: e.target.value }); });
  grid.addEventListener('click', (e) => { if (e.target.closest('[data-ct-reset]')) set({ own: false, grade: 'all' }); });
  grid.before(el); draw();
  return (on) => el.classList.toggle('hidden', !on);
}

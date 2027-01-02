// 🗂️ 뽑기 창에서 무엇이 나오는지 보여 주기 (docs/dev/cosmetics-series.md 7장 ②): 신화 그림 한 줄 + [전체 보기] 등급별 목록
// 글자(HTML)만 만든다. 고르기·창 바꾸기는 dress.js, 모양은 styles/poolList.css
import { CATS, GRADES, GRADE_ORDER, swatch } from '../items.js';
import { ic } from '../icons.js';
import { esc } from './state.js';

const count = (list, owns) => `<em>${list.filter((i) => owns(i.id)).length}</em>/${list.length}`;
const card = (it, { owns, sel }) => {
  const have = owns(it.id);
  return `<li class="card g-${it.grade}${have ? '' : ' un'}${sel === it.id ? ' sel' : ''}" data-id="${it.id}">${have ? `<span class="corner on">${ic('check')}</span>` : ''}${swatch(it)}<span class="nm">${esc(it.name)}</span><i class="bar"></i></li>`;
};

// 뽑기 창 안: 이 통의 신화(없으면 전설) 한 줄 + 전체 보기 단추. kinds = 나오는 종류 글
export function poolPeek(items, o) {
  const top = ['myth', 'legend'].find((g) => items.some((i) => i.grade === g)), list = items.filter((i) => i.grade === top);
  return (top ? `<div class="pl-head"><span class="pl-g g-${top}">${GRADES[top].name}</span><small>${o.kinds(top)}</small><span class="pl-n">${count(list, o.owns)}</span></div><ul class="pl-row">${list.map((i) => card(i, o)).join('')}</ul>` : '')
    + `<button type="button" class="pl-all" data-pool-all><span>전체 보기</span><span class="pl-n">${count(items, o.owns)}</span>${ic('back')}</button>`;
}

// 전체 목록: 종류 탭 + 등급마다 제목(확률 · 가진 수)과 그림
export function poolList(items, cat, o) {
  const cats = Object.keys(CATS).filter((c) => items.some((i) => i.cat === c)), now = cats.includes(cat) ? cat : 'all';
  const shown = now === 'all' ? items : items.filter((i) => i.cat === now);
  return `<button type="button" class="pl-back" data-pool-back>${ic('back')}<span>뽑기로</span><span class="pl-n">${count(items, o.owns)}</span></button>`
    + `<div class="pl-tabs">${['all', ...cats].map((c) => `<button type="button" data-pool-cat="${c}" class="${c === now ? 'on' : ''}" aria-pressed="${c === now}">${c === 'all' ? '전체' : CATS[c].name}</button>`).join('')}</div>`
    + `<div class="pl-scroll">${[...GRADE_ORDER].reverse().map((g) => {
      const list = shown.filter((i) => i.grade === g);
      return list.length ? `<div class="pl-head"><span class="pl-g g-${g}">${GRADES[g].name}</span><small>${o.rate(g)}%</small><span class="pl-n">${count(list, o.owns)}</span></div><ul class="pl-grid">${list.map((i) => card(i, o)).join('')}</ul>` : '';
    }).join('')}</div>`;
}

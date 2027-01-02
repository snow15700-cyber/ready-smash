// 업데이트 내역 창 내용 (docs/dev/design.md 5장 · 모양 src/styles/updWin.css) — 창 열고 닫기·점·바로가기는 login.js
//  넓은 화면: 왼쪽 날짜 목록 + 오른쪽 그날 소식 · 좁은 화면(휴대폰·세로로 긴 창): 그날 소식 한 장, [지난 소식]을 누르면 목록
import { playUI } from '../audio.js';
import { iconize } from '../emojiIcons.js';
import { funLine } from './funLines.js';

const plain = (s) => (s || '').replace(/^[^\p{L}\p{N}]+/u, ''); // 앞 이모지 떼기
const first = (d) => d.split('<br>')[0].replace(/^· /, '').match(/^.*?[요다!]\.?(?= |$)|^.*$/)[0]; // 접었을 때 = 첫 문장
let top = () => {};
export const updWinTop = () => top(); // 창을 새로 열 때: 최신 소식 맨 위부터

export function createUpdWin(box, UPDATES, { links, extra }) {
  let day = 0, fun = ''; // fun = 맨 아래 사소한 문구 (창을 열 때마다 하나)
  box.innerHTML = `<div class="un-links">${links}</div>
    <button type="button" class="un-more" aria-expanded="false">지난 소식</button>
    <nav class="un-days" aria-label="날짜">${UPDATES.map((u, i) => `<button type="button" data-day="${i}"><small>${u.date}</small><span>${plain(u.tag)}</span></button>`).join('')}</nav>
    <div class="un-page"></div>`;
  const page = box.querySelector('.un-page'), more = box.querySelector('.un-more'), days = [...box.querySelectorAll('[data-day]')];
  const pick = (on) => { box.classList.toggle('pick', on); more.textContent = on ? '돌아가기' : '지난 소식'; more.setAttribute('aria-expanded', String(on)); };
  function show(i) {
    day = i; const u = UPDATES[i]; pick(false);
    for (const [k, b] of days.entries()) { b.classList.toggle('on', k === i); b.setAttribute('aria-current', String(k === i)); }
    page.innerHTML = `<h3>${plain(u.tag) || u.date}</h3><p class="un-when">${u.date}</p>${extra(u)}
      ${u.big.map(([, t, d], k) => { const s = first(d); return s === d ? `<div class="un-it"><b>${t}</b><p>${iconize(d)}</p></div>` : `<button type="button" class="un-it${k ? '' : ' open'}" aria-expanded="${!k}"><b>${t}</b><p class="s">${iconize(s)}</p><p class="d">${iconize(d)}</p></button>`; }).join('')}
      ${u.small.length ? `<details class="un-small"><summary>자잘한 고침 ${u.small.length}가지</summary><ul>${u.small.map((t) => `<li>${t}</li>`).join('')}</ul></details>` : ''}<p class="un-fun">${fun}</p>`;
    page.scrollTop = 0;
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b === more) { playUI('click'); pick(!box.classList.contains('pick')); } else if (b.dataset.day) { playUI('click'); show(+b.dataset.day); } else if (b.classList.contains('un-it')) { playUI('click'); b.setAttribute('aria-expanded', String(b.classList.toggle('open'))); }
  });
  top = () => { fun = funLine('updates'); show(0); box.querySelector('.un-days').scrollTop = 0; };
  show(day);
}

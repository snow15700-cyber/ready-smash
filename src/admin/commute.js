// 🚗 09시 기록 탭 (SQL 181, docs/dev/commute/endless.md 3-7): 서버가 보류한 이상한 기록 통과·지우기 + 이미 올라간 순위에서 지우기 + 엄격 스위치
import { api } from './api.js';
import { esc, kst, num } from './ui.js';
import { openChange } from './change.js';

const COURSE = { morning: '출근길', evening: '퇴근길', night: '여행길', gaiden: '네온 출근길' };
const CAR = { roadster: '로드스터', suv: 'SUV', light: '해치백', drift: '드리프트', time: '타임', sleigh: '눈썰매' };
const WHY = {
  new_ver: '서버가 아직 모르는 새 길 규칙으로 달렸어요', no_trail: '달린 자취가 없는데 아주 길어요', bad_trail: '자취가 엉터리예요', time: '자취보다 기록이 길어요',
  skill: '그 차가 못 하는 점프·보험·감속을 썼어요', still: '거의 안 움직였는데 오래 버텼어요', hits: '차를 뚫고 지나갔어요',
};
let course = 'morning', week = true;
const wrote = (r) => `${esc(COURSE[r.course] || r.course)} <b>${esc(r.secs)}초</b>`;

function setCount(n) {
  const a = document.querySelector('.adm-tabs [data-tab=commute]');
  if (!a) return;
  a.querySelector('.adm-count')?.remove();
  if (+n > 0) a.insertAdjacentHTML('beforeend', `<span class="adm-count">${+n > 99 ? '99+' : num(n)}</span>`);
}
export async function refreshCommuteCount() { const r = await api.commute(null, true); if (r.status === 'ok') setCount(r.open); }

export async function renderCommute(box, ctx) {
  const c = course, w = week, r = await api.commute(c, w);
  if (r.status === 'no_admin') return ctx.kick();
  if (location.hash.slice(1).split('/')[0] !== 'commute' || c !== course || w !== week) return; // 기다리는 동안 바꿨으면 그리지 않기
  if (r.status !== 'ok') { box.innerHTML = '<section class="adm-card"><h2>🚗 09시 기록</h2><p class="adm-bad">불러오지 못했어요. 서버 SQL 181을 실행했는지 확인해 주세요.</p></section>'; return; }
  setCount(r.open);
  const who = (id, n) => `<a class="adm-link" href="#people/${encodeURIComponent(id)}">${esc(n)}</a>`;
  box.innerHTML = `
    <section class="adm-card">
      <h2>🚗 확인할 기록 ${num(r.open)}개</h2>
      <p class="adm-dim">서버가 이상하다고 본 판이에요. 순위와 코인에 아직 안 들어갔어요. 통과시키면 원래 받을 코인과 순위가 그대로 들어가요.</p>
      ${r.held.length ? `<div class="adm-scroll"><table class="adm-tbl">
        <thead><tr><th>언제</th><th>누구</th><th>기록</th><th>차</th><th>왜</th><th>처리</th></tr></thead>
        <tbody>${r.held.map((x) => `<tr class="${x.status === 'open' ? '' : 'quiet'}">
          <td>${kst(x.at)}</td><td>${who(x.player_id, x.nick)}${x.times > 1 ? ` <span class="adm-dim">(보류 ${num(x.times)}번)</span>` : ''}</td>
          <td>${wrote(x)}</td><td>${esc(CAR[x.car] || x.car)}</td><td>${esc(WHY[x.why] || x.why)}</td>
          <td class="adm-act">${x.status === 'open'
            ? `<button class="adm-btn blue sm" data-pass="${esc(x.id)}" type="button">통과</button> <button class="adm-btn red sm" data-no="${esc(x.id)}" type="button">지우기</button>`
            : `<span class="adm-dim">${x.status === 'pass' ? '통과' : '지움'} · ${esc(x.done_by || '')} ${kst(x.done_at)}${x.note ? `<br>${esc(x.note)}` : ''}</span>`}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="adm-dim">확인할 기록이 없어요.</p>'}
    </section>
    <section class="adm-card">
      <div class="adm-head"><h2>올라간 순위 (30명까지)</h2>
        <div class="adm-seg">${Object.entries(COURSE).map(([k, n]) => `<label><input type="radio" name="cm-c" value="${k}" ${k === c ? 'checked' : ''}> ${n}</label>`).join('')}</div>
        <div class="adm-seg"><label><input type="radio" name="cm-w" value="1" ${w ? 'checked' : ''}> 이번 주</label><label><input type="radio" name="cm-w" value="0" ${w ? '' : 'checked'}> 전체</label></div></div>
      ${r.rows.length ? `<div class="adm-scroll"><table class="adm-tbl"><thead><tr><th>순위</th><th>누구</th><th>기록</th><th>차</th><th>언제</th><th></th></tr></thead>
        <tbody>${r.rows.map((x, i) => `<tr><td>${num(x.rank)}</td><td>${x.player_id ? who(x.player_id, x.name) : esc(x.name || '')}</td><td><b>${esc(x.secs)}초</b></td><td>${esc(CAR[x.car] || x.car || '')}</td><td>${kst(x.at)}</td>
          <td class="adm-act">${x.player_id ? `<button class="adm-btn red sm" data-drop="${i}" type="button">지우기</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="adm-dim">아직 기록이 없어요.</p>'}
    </section>
    <section class="adm-card">
      <h2>엄격하게 보기: ${r.strict ? '켜짐' : '꺼짐'}</h2>
      <p class="adm-dim">달린 자취를 안 보낸 판을 ${r.strict ? '60초부터' : '180초부터(네온 출근길은 빼고)'} 보류하고 있어요. 새 09시가 본 서비스에 올라간 뒤에 켜세요. 그 전에 켜면 옛 화면으로 달린 60초 넘는 기록이 모두 보류돼요.</p>
      <button class="adm-btn blue" id="cm-strict" type="button">${r.strict ? '끄기' : '켜기'}</button>
    </section>`;
  box.querySelectorAll('[name=cm-c]').forEach((e) => { e.onchange = () => { course = e.value; renderCommute(box, ctx); }; });
  box.querySelectorAll('[name=cm-w]').forEach((e) => { e.onchange = () => { week = e.value === '1'; renderCommute(box, ctx); }; });
  const judge = (id, pass) => async () => {
    const x = r.held.find((y) => String(y.id) === id);
    const o = await openChange({ title: `🚗 ${esc(x.nick)}님 기록 ${pass ? '통과' : '지우기'}`, now: `${wrote(x)} <span class="adm-dim">(${esc(WHY[x.why] || x.why)})</span>`,
      preview: () => ({ html: pass ? '순위와 코인에 들어감' : '순위와 코인에 안 들어감', value: true }), note: '되돌릴 수 없어요. 통과시킨 기록은 아래 순위에서 지울 수 있지만 코인은 남아요.',
      reasonHint: pass ? '예: 실제로 잘하는 사람' : '예: 꾸민 기록', okLabel: pass ? '통과' : '지우기', danger: !pass, run: (_v, why) => api.commuteHeld(x.id, pass, why) });
    return ctx.after(o?.status === 'already' ? { status: 'ok' } : o, o?.status === 'already' ? '이미 처리한 기록이었어요' : pass ? `통과시켰어요 (코인 ${num(o?.coins)})` : '지웠어요');
  };
  box.querySelectorAll('[data-pass]').forEach((b) => { b.onclick = judge(b.dataset.pass, true); });
  box.querySelectorAll('[data-no]').forEach((b) => { b.onclick = judge(b.dataset.no, false); });
  box.querySelectorAll('[data-drop]').forEach((b) => { b.onclick = async () => {
    const x = r.rows[+b.dataset.drop];
    const o = await openChange({ title: `🚗 ${esc(x.name)}님 순위에서 지우기`, now: wrote({ course: c, secs: x.secs }), preview: () => ({ html: `${esc(x.secs)}초 이상인 판을 모두 지우고, 남은 판 중 가장 좋은 기록으로`, value: true }),
      note: '되돌릴 수 없어요. 이미 받은 코인은 그대로예요(사람 칸에서 따로 바꿀 수 있어요).', reasonHint: '예: 꾸민 기록', okLabel: '지우기', danger: true, run: (_v, why) => api.commuteDrop(x.player_id, c, x.secs, why) });
    return ctx.after(o?.status === 'already' ? { status: 'ok' } : o, o?.status === 'already' ? '이미 없는 기록이에요' : o?.left ? `지웠어요. 남은 기록 ${o.left}초` : '지웠어요');
  }; });
  box.querySelector('#cm-strict').onclick = async () => {
    const o = await openChange({ title: '🚗 엄격하게 보기', now: r.strict ? '켜짐' : '꺼짐', preview: () => ({ html: r.strict ? '꺼짐' : '켜짐', value: true }), reasonHint: '예: 새 09시를 본 서비스에 올림', run: (_v, why) => api.commuteStrict(!r.strict, why) });
    return ctx.after(o, r.strict ? '껐어요' : '켰어요');
  };
}

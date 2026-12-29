// 📈 09시 이용 탭 (SQL 184, docs/dev/commute/endless.md 3-11) — 보기만. 몇 명이 와서 어디서 떠나는지, 어떤 기기에서 느린지, 무슨 오류가 나는지
// 사람 = 브라우저 하나 (계정·닉네임과 잇지 않음). 브라우저가 보낸 값이라 참고용.
import { api } from './api.js';
import { esc, kst, num } from './ui.js';

const COURSE = { morning: '출근길', evening: '퇴근길', night: '여행길', gaiden: '네온 출근길' };
const PF = { ios: '아이폰', android: '안드로이드', pc: 'PC', etc: '그 밖' }, APP = { kakao: '카톡 안', insta: '인스타 안', naver: '네이버 안', threads: '스레드 안', etc: '다른 앱 안' };
const SRC = { plaza: '광장', challenge: '친구 도전장' };
let days = 7, test = false;
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '');
const of = (a, b) => `${num(a)} <span class="adm-dim">${pct(a, b)}</span>`;
const md = (d) => { const [, m, dd] = String(d).split('-'); return `${+m}/${+dd}`; };
const table = (head, rows, none) => (rows.length ? `<div class="adm-scroll"><table class="adm-tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<p class="adm-dim">${none}</p>`);

export async function renderCommuteUse(box, ctx) {
  const d = days, t = test, r = await api.commuteUse(d, t);
  if (r.status === 'no_admin') return ctx.kick();
  if (location.hash.slice(1).split('/')[0] !== 'cmuse' || d !== days || t !== test) return; // 기다리는 동안 바꿨으면 그리지 않기
  if (r.status !== 'ok') { box.innerHTML = '<section class="adm-card"><h2>📈 09시 이용</h2><p class="adm-bad">불러오지 못했어요. 서버 SQL 184를 실행했는지 확인해 주세요.</p></section>'; return; }
  const none = '아직 기록이 없어요.';
  box.innerHTML = `
    <section class="adm-card">
      <div class="adm-head"><h2>📈 날마다</h2>
        <div class="adm-seg">${[7, 30, 90].map((n) => `<label><input type="radio" name="cu-d" value="${n}" ${n === d ? 'checked' : ''}> ${n}일</label>`).join('')}</div>
        <div class="adm-seg"><label><input type="radio" name="cu-t" value="0" ${t ? '' : 'checked'}> 본 서비스</label><label><input type="radio" name="cu-t" value="1" ${t ? 'checked' : ''}> 내 PC·미리보기</label></div></div>
      <p class="adm-dim">사람은 브라우저 하나를 한 명으로 세요. %는 그날 온 사람 중 비율이에요. '다음 날 또 옴'은 이틀이 지나야 나와요.</p>
      ${table(['날짜', '온 사람', '처음 온 사람', '출발', '한 판 끝냄', '3판 이상', '모두 몇 판', '다음 날 또 옴', '가입', '보내기'],
        r.days.map((x) => [md(x.day), `<b>${num(x.people)}</b>`, of(x.fresh, x.people), of(x.went, x.people), of(x.ran, x.people), of(x.ran3, x.people), num(x.runs), x.back == null ? '' : of(x.back, x.people), num(x.signups), num(x.sends)]), none)}
    </section>
    <section class="adm-card"><h2>들어온 길</h2>
      <p class="adm-dim">홍보 링크 뒤에 <b>?from=이름</b>을 붙이면(영어·숫자) 여기서 따로 보여요. 예: /until09/?from=shorts1</p>
      ${table(['어디서', '사람', '한 판 끝냄', '3판 이상', '가입'], r.sources.map((x) => [esc(x.src ? SRC[x.src] || x.src : '주소로 바로'), num(x.people), of(x.ran, x.people), of(x.ran3, x.people), num(x.signups)]), none)}
    </section>
    <section class="adm-card"><h2>길마다</h2>
      ${table(['길', '판', '사람', '가운데 기록', '6초 안에 끝', '60초 넘김', '나가서 끝'], r.courses.map((x) => [COURSE[x.course] || esc(x.course), num(x.runs), num(x.people), `${esc(x.mid)}초`, of(x.early, x.runs), of(x.over60, x.runs), of(x.gone, x.runs)]), none)}
    </section>
    <section class="adm-card"><h2>기기마다</h2>
      <p class="adm-dim">'첫 화면까지'는 열고 나서 달릴 수 있게 되기까지예요. '느린 판'은 1초에 30장보다 적게 그린 판이에요.</p>
      ${table(['기기', '사람', '첫 화면까지', '첫 화면을 봄', '1초에 그린 장수', '느린 판'], r.devices.map((x) => [`${PF[x.pf] || esc(x.pf)}${x.app ? `, ${APP[x.app] || esc(x.app)}` : ''}`, num(x.people), x.load == null ? '' : `${esc(x.load)}초`, of(x.ready, x.opened), x.fps == null ? '' : num(x.fps), of(x.slow, x.runs)]), none)}
    </section>
    <section class="adm-card"><h2>오류</h2>
      ${table(['무엇', '사람', '번', '기기', '버전', '마지막'], r.errors.map((x) => [esc(x.msg), num(x.people), num(x.n), esc(x.pf), esc(x.v || ''), kst(x.last)]), '오류가 없어요.')}
    </section>`;
  box.querySelectorAll('[name=cu-d]').forEach((e) => { e.onchange = () => { days = +e.value; renderCommuteUse(box, ctx); }; });
  box.querySelectorAll('[name=cu-t]').forEach((e) => { e.onchange = () => { test = e.value === '1'; renderCommuteUse(box, ctx); }; });
}

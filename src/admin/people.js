// 👥 사람 탭 (SQL 95 pingpong_admin_players · pingpong_admin_player)
// 주소 #people = 찾기 목록, #people/<id> = 그 사람 자세히 (새로고침·뒤로 가기·신고 탭에서 바로 열기)
import { api } from './api.js';
import { esc, kst, num, pill } from './ui.js';

export const KIND = { swear: '욕설', spam: '도배', fake: '사칭', etc: '기타' };

let query = '';
let rows = null; // 마지막 찾기 결과

const banPill = (p) => (p.banned
  ? `<span class="adm-pill bad">정지 ${p.ban_forever ? '무기한' : `~${kst(p.banned_until)}`}</span>`
  : '');
const reportPill = (n) => (+n ? `<span class="adm-pill half">🚩 신고 ${num(n)}</span>` : '');

export async function renderPeople(box, ctx) {
  const id = location.hash.split('/')[1];
  if (id) return renderPerson(box, ctx, decodeURIComponent(id));
  box.innerHTML = `
    <section class="adm-card">
      <h2>👥 사람 찾기</h2>
      <form class="adm-search" id="adm-q-form">
        <input class="adm-input" id="adm-q" value="${esc(query)}" placeholder="닉네임 일부 (비우면 최근 접속 30명)" autocomplete="off" spellcheck="false">
        <button class="adm-btn blue" type="submit">찾기</button>
      </form>
      <div id="adm-q-body"><p class="adm-dim">불러오는 중…</p></div>
    </section>`;
  const form = box.querySelector('#adm-q-form');
  form.addEventListener('submit', (e) => { e.preventDefault(); query = box.querySelector('#adm-q').value.trim(); search(box, ctx); });
  if (rows) drawRows(box); // 목록으로 돌아왔을 때 바로 보이게
  search(box, ctx);
}

async function search(box, ctx) {
  const r = await api.players(query);
  if (r.status === 'no_admin') return ctx.kick();
  const body = box.querySelector('#adm-q-body');
  if (!body) return;
  if (r.status !== 'ok') { body.innerHTML = '<p class="adm-bad">불러오지 못했어요. 잠시 뒤 다시 해 주세요.</p>'; return; }
  rows = Array.isArray(r.rows) ? r.rows : [];
  drawRows(box);
}

function drawRows(box) {
  const body = box.querySelector('#adm-q-body');
  if (!body) return;
  if (!rows.length) { body.innerHTML = `<p class="adm-dim">${query ? `'${esc(query)}'이(가) 들어간 닉네임이 없어요.` : '아직 회원이 없어요.'}</p>`; return; }
  body.innerHTML = `
    <p class="adm-dim">${query ? `'${esc(query)}' 찾은 결과` : '최근 접속한 순서'} · ${rows.length}명${rows.length >= 30 ? ' (최대 30명까지 보여요)' : ''} · 손님은 회원이 아니라 안 나와요</p>
    <div class="adm-scroll"><table class="adm-tbl adm-people">
      <thead><tr><th>닉네임</th><th>코인</th><th>판 수</th><th>마지막 접속</th><th>가입</th><th></th></tr></thead>
      <tbody>${rows.map((p) => `
        <tr data-id="${esc(p.id)}" tabindex="0">
          <td><b>${esc(p.nick)}</b></td><td>${num(p.coins)}</td><td>${num(p.games)}</td>
          <td>${kst(p.last_seen)}</td><td>${kst(p.created_at, false)}</td>
          <td>${banPill(p)} ${reportPill(p.open_reports)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  body.querySelectorAll('tr[data-id]').forEach((tr) => {
    const go = () => { location.hash = `people/${encodeURIComponent(tr.dataset.id)}`; };
    tr.onclick = go;
    tr.onkeydown = (e) => { if (e.key === 'Enter') go(); };
  });
}

async function renderPerson(box, ctx, id) {
  if (!box.querySelector('.adm-person')) box.innerHTML = '<p class="adm-loading">불러오는 중…</p>';
  const r = await api.player(id);
  if (r.status === 'no_admin') return ctx.kick();
  if (decodeURIComponent(location.hash.split('/')[1] || '') !== id) return; // 기다리는 동안 다른 화면으로 옮겼으면 그리지 않기
  if (r.status === 'not_found') {
    box.innerHTML = `<section class="adm-card"><h2>그 사람을 찾을 수 없어요</h2><p class="adm-dim">계정이 지워졌을 수 있어요.</p>
      <a class="adm-btn ghost" href="#people">← 목록으로</a></section>`;
    return;
  }
  if (r.status !== 'ok' || !r.player) {
    box.innerHTML = `<section class="adm-card"><h2>불러오지 못했어요</h2><a class="adm-btn ghost" href="#people">← 목록으로</a></section>`;
    return;
  }
  const p = r.player;
  const reps = Array.isArray(p.reports) ? p.reports : [];
  const locked = p.locked_until && new Date(p.locked_until) > Date.now();
  box.innerHTML = `
    <section class="adm-card adm-person">
      <div class="adm-head">
        <h2>👤 ${esc(p.nick)} ${banPill(p)} ${reportPill(p.open_reports)}</h2>
        <a class="adm-btn ghost sm" href="#people">← 목록으로</a>
      </div>
      <table class="adm-kv">
        <tr><th>🪙 코인</th><td><b>${num(p.coins)}</b> <span class="adm-dim">· 조각 ${num(p.pieces)} · 무료 뽑기 ${num(p.free_pulls)}</span></td></tr>
        <tr><th>🏓 전적</th><td>1대1 ${num(p.wins_1v1)}승 ${num(p.losses_1v1)}패 · 2대2 ${num(p.wins_2v2)}승 ${num(p.losses_2v2)}패 <span class="adm-dim">(모두 ${num(p.games)}판)</span></td></tr>
        <tr><th>🎒 가진 아이템</th><td>${num(p.items)}개</td></tr>
        <tr><th>⛔ 정지</th><td>${p.banned ? `${p.ban_forever ? '<b>무기한</b>' : `<b>${kst(p.banned_until)}</b>까지`}${p.ban_reason ? ` <span class="adm-dim">· 이유: ${esc(p.ban_reason)}</span>` : ''}` : pill(false, '', '정지 아님')}</td></tr>
        <tr><th>🔑 PIN</th><td>${locked ? `<span class="adm-pill half">틀려서 잠김 ~${kst(p.locked_until)}</span>` : pill(false, '', '잠김 없음')} <span class="adm-dim">· 복구 코드 ${p.has_recover ? '있음' : '없음'}</span></td></tr>
        <tr><th>📱 로그인된 기기</th><td>${num(p.sessions)}개</td></tr>
        <tr><th>📅 가입 · 마지막 접속</th><td>${kst(p.created_at)} · ${kst(p.last_seen)}</td></tr>
        <tr><th>🚩 이 사람이 한 신고</th><td>${num(p.reported_by_me)}번</td></tr>
      </table>
    </section>

    <section class="adm-card">
      <h2>🚩 이 사람에 대한 신고 <span class="adm-dim">(최근 20개)</span></h2>
      ${reps.length ? `<div class="adm-scroll"><table class="adm-tbl">
        <thead><tr><th>언제</th><th>신고한 사람</th><th>사유</th><th>내용</th><th>상태</th></tr></thead>
        <tbody>${reps.map((x) => `<tr><td>${kst(x.at)}</td><td>${esc(x.from)}</td><td>${esc(KIND[x.kind] || x.kind)}</td>
          <td class="adm-why">${x.text ? esc(x.text) : '<span class="adm-dim">—</span>'}</td>
          <td>${x.status === 'open' ? '<span class="adm-pill half">안 봄</span>' : pill(false, '', '처리함')}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="adm-dim">신고가 없어요.</p>'}
    </section>`;
}

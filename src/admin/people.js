// 👥 사람 탭 (SQL 95 pingpong_admin_players · pingpong_admin_player)
// 주소 #people = 찾기 목록, #people/<id> = 그 사람 자세히 (새로고침·뒤로 가기·신고 탭에서 바로 열기)
import { api } from './api.js';
import { coinLogHtml, loadCoinLog } from './coinLog.js';
import { esc, kst, num, pill } from './ui.js';
import { openChange } from './change.js';
import { isBadNick } from '../nickRules.js'; // 130 ✏️ 닉네임 바꾸기 미리 검사 (서버 86과 같은 목록)
import { playerItemsAndGachaHtml, fillPlayerItemsAndGacha } from './gacha.js';
import { playerWorldHtml, fillPlayerWorld } from './world.js';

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
        <input class="adm-input" id="adm-q" list="adm-q-list" value="${esc(query)}" placeholder="닉네임 일부 (비우면 최근 접속 30명)" autocomplete="off" spellcheck="false">
        <datalist id="adm-q-list"></datalist>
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
  const dl = box.querySelector('#adm-q-list');
  if (dl && rows.length) {
    const nicks = [...new Set(rows.map((p) => p.nick).filter(Boolean))];
    dl.innerHTML = nicks.map((n) => `<option value="${esc(n)}"></option>`).join('');
  }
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
    ${actionsHtml(p)}

    <section class="adm-card">
      <h2>🚩 이 사람에 대한 신고 <span class="adm-dim">(최근 20개)</span></h2>
      ${reps.length ? `<div class="adm-scroll"><table class="adm-tbl">
        <thead><tr><th>언제</th><th>신고한 사람</th><th>사유</th><th>내용</th><th>상태</th></tr></thead>
        <tbody>${reps.map((x) => `<tr><td>${kst(x.at)}</td><td>${esc(x.from)}</td><td>${esc(KIND[x.kind] || x.kind)}</td>
          <td class="adm-why">${x.text ? esc(x.text) : '<span class="adm-dim">—</span>'}</td>
          <td>${x.status === 'open' ? '<span class="adm-pill half">안 봄</span>' : pill(false, '', '처리함')}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="adm-dim">신고가 없어요.</p>'}
    </section>
    ${playerWorldHtml()}
    ${playerItemsAndGachaHtml()}
    ${coinLogHtml()}`;
  wireActions(box, ctx, p);
  loadCoinLog(box, ctx, id); // 💰 코인 기록 (SQL 97) — 따로 불러와서 채움
  loadPlayerExtra(box, ctx, id); // 🌍 광장·마을 + 🎒 보유 아이템·뽑기 기록 (SQL 174)
}

async function loadPlayerExtra(box, ctx, id) {
  const r = await api.playerExtra(id);
  if (r.status === 'no_admin') return ctx.kick();
  if (decodeURIComponent(location.hash.split('/')[1] || '') !== id || !box.isConnected) return;
  fillPlayerWorld(box, r);
  fillPlayerItemsAndGacha(box, r);
}

// ───────── 2단계: 바꾸기 (코인 · 정지/풀기 · 임시 PIN · ✏️ 닉네임 · 계정 지우기) ─────────
// 모두 openChange 창(지금 → 바뀐 뒤 · 이유 2자 이상 · 진짜 서비스 경고)을 거친다.
const DAYS = [[1, '하루'], [7, '일주일'], [0, '무기한']];
const banText = (forever, until) => (forever ? '<b>무기한</b> 정지' : `<b>${kst(until)}</b>까지 정지`);

export function actionsHtml(p) {
  return `
    <section class="adm-card adm-actions">
      <h2>🛠️ 바꾸기 <span class="adm-dim">(모두 이유가 필요하고, 변경 기록에 남아요)</span></h2>
      <div class="adm-btns">
        <button class="adm-btn blue" data-pact="coins" type="button">🪙 코인 주기 · 빼기</button>
        <button class="adm-btn ${p.banned ? 'ghost' : 'red'}" data-pact="ban" type="button">⛔ ${p.banned ? '정지 기간 바꾸기' : '정지하기'}</button>
        ${p.banned ? `<button class="adm-btn blue" data-pact="unban" type="button">✅ 정지 풀기</button>` : ''}
        <button class="adm-btn ghost" data-pact="pin" type="button">🔑 임시 PIN 만들기</button>
        <button class="adm-btn ghost" data-pact="rename" type="button">✏️ 닉네임 바꾸기</button>
      </div>
    </section>
    <section class="adm-card adm-danger">
      <h2>🗑️ 계정 지우기</h2>
      <p>코인·아이템·전적·낚시·09시 기록·소원까지 <b>모두 완전히 지워져요. 되돌릴 수 없어요.</b> 같은 닉네임으로 다시 가입할 수 있게 돼요.</p>
      <button class="adm-btn red" data-pact="delete" type="button">🗑️ ${esc(p.nick)} 계정 지우기…</button>
    </section>`;
}

export function wireActions(box, ctx, p) {
  box.querySelectorAll('[data-pact]').forEach((b) => { b.onclick = () => onPersonAction(b.dataset.pact, ctx, p); });
}

async function onPersonAction(act, ctx, p) {
  const who = `<b>${esc(p.nick)}</b>`;
  if (act === 'coins') {
    const r = await openChange({
      title: `🪙 ${esc(p.nick)} 코인 주기 · 빼기`,
      now: `${num(p.coins)} 코인`,
      input: `<div class="adm-seg"><label><input type="radio" name="sign" value="1" checked> 주기 (+)</label>
        <label><input type="radio" name="sign" value="-1"> 빼기 (−)</label></div>
        <input type="number" class="adm-input adm-v" min="1" max="10000" step="1" placeholder="1 ~ 10,000" style="width:10em"> 코인`,
      preview: (box) => {
        const n = Number(box.querySelector('.adm-v').value);
        if (!Number.isInteger(n) || n < 1 || n > 10000) return { err: '1 ~ 10,000 사이 숫자를 넣어 주세요' };
        const sign = +box.querySelector('[name=sign]:checked').value;
        const after = Math.max(0, (+p.coins || 0) + sign * n);
        const cut = sign < 0 && n > +p.coins;
        return { html: `<b>${num(after)}</b> 코인 <span class="adm-dim">(${sign > 0 ? '+' : '−'}${num(n)}${cut ? ` → 0 아래로는 안 내려가서 실제로는 −${num(p.coins)}` : ''})</span>`, value: sign * n };
      },
      note: '한 번에 1 ~ 10,000개. 빼서 0 아래가 되면 0에서 멈춰요. 변경 기록에서 되돌릴 수 있어요.',
      reasonHint: '예: 낚시 오류 보상 · 잘못 준 코인 회수',
      run: (v, reason) => api.coins(p.id, v, reason),
    });
    return ctx.after(r, r?.status === 'ok' ? `${p.nick} 코인: ${num(r.coins)} (${r.delta > 0 ? '+' : ''}${num(r.delta)})` : '');
  }
  if (act === 'ban') {
    const r = await openChange({
      title: `⛔ ${esc(p.nick)} 정지${p.banned ? ' 기간 바꾸기' : '하기'}`,
      now: p.banned ? banText(p.ban_forever, p.banned_until) : '정지 아님',
      input: `<div class="adm-seg">${DAYS.map(([d, t], i) => `<label><input type="radio" name="days" value="${d}" ${i === 0 ? 'checked' : ''}> ${t}</label>`).join('')}</div>`,
      preview: (box) => {
        const d = +box.querySelector('[name=days]:checked').value;
        return { html: d === 0 ? banText(true) : banText(false, new Date(Date.now() + d * 864e5)), value: d };
      },
      note: `정지하면 ${who}은(는) <b>바로 로그아웃</b>되고 로그인할 수 없어요. 게임 화면엔 '이용이 정지됐어요(~까지)'만 나오고, <b>적은 이유는 관리자만</b> 봐요. ${p.banned ? '이미 정지 중이면 지금부터 새 기간으로 바뀌어요.' : ''}`,
      reasonHint: '예: 채팅 욕설 반복 (관리자만 봐요)',
      run: (v, reason) => api.ban(p.id, v, reason),
    });
    return ctx.after(r, `${p.nick}을(를) 정지했어요`);
  }
  if (act === 'unban') {
    const r = await openChange({
      title: `✅ ${esc(p.nick)} 정지 풀기`,
      now: banText(p.ban_forever, p.banned_until),
      preview: () => ({ html: '정지 아님', value: true }),
      note: '풀면 바로 다시 로그인할 수 있어요.',
      reasonHint: '예: 반성함 · 잘못 정지함',
      run: (_v, reason) => api.unban(p.id, reason),
    });
    return ctx.after(r, `${p.nick} 정지를 풀었어요`);
  }
  if (act === 'pin') {
    const r = await openChange({
      title: `🔑 ${esc(p.nick)} 임시 PIN 만들기`,
      now: '지금 PIN (관리자도 볼 수 없어요)',
      preview: () => ({ html: '새 4자리 숫자 (만들면 한 번만 보여 줘요)', value: true }),
      note: `PIN을 잊었을 때 써요. 만들면 ${who}의 <b>모든 기기가 로그아웃</b>되고 잠김도 풀려요. 나온 4자리를 <b>본인에게 알려 주고</b>, 본인이 로그인 뒤 PIN을 바꾸게 해 주세요. 임시 PIN은 기록에 남지 않아요.`,
      okLabel: '임시 PIN 만들기',
      reasonHint: '예: 본인이 PIN을 잊었다고 연락함',
      run: (_v, reason) => api.pinReset(p.id, reason),
    });
    if (r?.status === 'ok') await showPin(p.nick, r.pin);
    return ctx.after(r, `${p.nick} 임시 PIN을 만들었어요`);
  }
  if (act === 'rename') { // 130 ✏️ — 서버도 같은 검사(1~10자·금칙어·겹침)
    const r = await openChange({
      title: `✏️ ${esc(p.nick)} 닉네임 바꾸기`,
      now: who,
      input: `<input class="adm-input adm-v" maxlength="10" placeholder="새 닉네임 (1~10자)" autocomplete="off" spellcheck="false" style="width:100%">`,
      inputLabel: '새 닉네임',
      preview: (box) => {
        const v = box.querySelector('.adm-v').value.trim();
        if (!v) return { err: '새 닉네임을 넣어 주세요' };
        if (v.length > 10) return { err: '10자까지예요' };
        if (isBadNick(v)) return { err: '금칙어가 들어 있어요' };
        if (v === p.nick) return { err: '지금 닉네임과 똑같아요' };
        return { html: `<b>${esc(v)}</b>`, value: v };
      },
      note: `랭킹·전적·낚시·09시 기록은 <b>저절로 새 이름</b>으로 보여요. 🎄 소원 닉네임·다른 사람의 천적 칭호·신고 기록도 같이 바뀌어요(09시 명예의 전당 이름은 본인이 따로 지은 것이라 그대로).<br>
        바꾸면 ${who}의 <b>모든 기기가 로그아웃</b>돼요. <b>새 닉네임 + 원래 PIN</b>으로 로그인하라고 본인에게 알려 주세요. 변경 기록에서 되돌릴 수 있어요.`,
      okLabel: '닉네임 바꾸기',
      reasonHint: '예: 본인 요청 · 부적절한 이름',
      run: (v, reason) => api.rename(p.id, v, reason),
    });
    return ctx.after(r, r?.status === 'ok' ? `닉네임을 바꿨어요: ${r.old} → ${r.nick} (새 닉네임 + 원래 PIN으로 로그인)` : '');
  }
  if (act === 'delete') {
    const r = await openChange({
      title: `🗑️ ${esc(p.nick)} 계정 지우기`,
      now: `코인 ${num(p.coins)} · 아이템 ${num(p.items)}개 · ${num(p.games)}판`,
      input: `<input class="adm-input adm-v" placeholder="닉네임을 똑같이 입력" autocomplete="off" spellcheck="false" style="width:100%">`,
      preview: (box) => {
        const v = box.querySelector('.adm-v').value;
        if (v.trim() !== p.nick) return { err: `확인하려면 닉네임 '${p.nick}'을(를) 똑같이 입력해 주세요` };
        return { html: '<b class="adm-bad">계정이 완전히 사라짐</b>', value: v.trim() };
      },
      note: `<b class="adm-bad">⚠️ 되돌릴 수 없어요.</b> ${who}의 코인·아이템·전적·낚시·09시 기록·소원이 <b>모두</b> 지워져요(변경 기록엔 지우기 전 닉네임·코인·판 수만 남아요). 같은 닉네임으로 다시 가입할 수 있게 돼요.`,
      okLabel: '영원히 지우기',
      inputLabel: '닉네임 확인',
      danger: true,
      reasonHint: '예: 본인 요청',
      run: (v, reason) => api.deletePlayer(p.id, v, reason),
    });
    if (r?.status === 'ok') { location.hash = 'people'; }
    return ctx.after(r, `${p.nick} 계정을 지웠어요`);
  }
}

// 임시 PIN을 크게 보여 주는 창 (닫으면 다시 볼 수 없음)
function showPin(nick, pin) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'adm-modal';
    wrap.innerHTML = `
      <div class="adm-card adm-dialog adm-pin" role="dialog" aria-modal="true" aria-label="임시 PIN">
        <h2>🔑 ${esc(nick)}의 임시 PIN</h2>
        <div class="adm-pin-num">${esc(pin)}</div>
        <p><b>본인에게 알려 주세요.</b> 로그인한 뒤 ⚙ 내 계정 → PIN 바꾸기로 새 PIN을 정하게 해 주세요.</p>
        <p class="adm-dim">이 창을 닫으면 다시 볼 수 없어요(기록에도 안 남아요). 잊었으면 임시 PIN을 한 번 더 만들면 돼요.</p>
        <div class="adm-row"><button class="adm-btn red" type="button">알려 줬어요, 닫기</button></div>
      </div>`;
    document.body.appendChild(wrap);
    const btn = wrap.querySelector('button');
    btn.focus();
    btn.onclick = () => { wrap.remove(); resolve(); };
  });
}

// ───────── 변경 기록: 사람 줄 보기 · 되돌리기 (admin.js logVal·undoPlan에서 부름) ─────────
const untilText = (u) => (!u ? '정지 아님' : u === 'infinity' ? '무기한 정지' : new Date(u) <= Date.now() ? `정지 끝남 (${kst(u)})` : `~${kst(u)} 정지`);

export function playerLogVal(action, v) {
  if (action === 'player_coins' && 'coins' in v) return `${num(v.coins)} 코인${v.delta != null ? ` <span class="adm-dim">(${v.delta > 0 ? '+' : ''}${num(v.delta)})</span>` : ''}`;
  if ((action === 'player_ban' || action === 'player_unban') && 'banned_until' in v) return esc(untilText(v.banned_until));
  if (action === 'player_delete' && v.nick) return `코인 ${num(v.coins)} · ${num(v.games)}판`;
  if (action === 'player_rename' && v.nick != null) return `<b>${esc(v.nick)}</b>`;
  if (action === 'player_pin_reset' || action === 'report_done') return '';
  return null;
}

// 되돌리기: player_coins → delta 반대로 · player_ban → 풀기 · player_unban → 다시 정지. 나머지는 null(버튼 없음)
export function playerUndoPlan(row) {
  const b = row.before || {}, a = row.after || {};
  const nick = esc(row.target);
  if (row.action === 'player_coins' && a.id && a.delta != null) {
    const d = -Number(a.delta);
    if (!d) return { none: '그때 코인이 바뀌지 않았어요(0에서 멈춤).' };
    return {
      title: `🪙 ${nick} 코인 ${d > 0 ? '돌려주기' : '다시 빼기'}`,
      now: `#${esc(row.id)}에서 ${a.delta > 0 ? '+' : ''}${num(a.delta)}`,
      html: `${d > 0 ? '+' : '−'}${num(Math.abs(d))} 코인 <span class="adm-dim">(지금 코인에서)</span>`,
      note: d < 0 ? '지금 코인이 그보다 적으면 0에서 멈춰요.' : '',
      run: (reason) => api.coins(a.id, d, reason),
    };
  }
  if (row.action === 'player_ban' && a.id) {
    const prev = b.banned_until && (b.banned_until === 'infinity' || new Date(b.banned_until) > new Date(row.at));
    return {
      title: `✅ ${nick} 정지 풀기`, now: esc(untilText(a.banned_until)), html: '정지 아님',
      note: prev ? `그 전에도 정지 중이었어요(${esc(untilText(b.banned_until))}). 이 버튼은 <b>풀기만</b> 해요 — 필요하면 사람 탭에서 다시 정지해 주세요.` : '',
      run: (reason) => api.unban(a.id, reason),
    };
  }
  if (row.action === 'player_rename' && b.id && b.nick) {
    return {
      title: `✏️ 닉네임 되돌리기`, now: `<b>${esc(a.nick)}</b> <span class="adm-dim">(#${esc(row.id)} 때 바꾼 이름 — 그 뒤 또 바뀌었으면 지금 이름)</span>`,
      html: `<b>${esc(b.nick)}</b>`,
      note: '그사이 다른 사람이 그 이름으로 가입했으면 되돌릴 수 없어요. 이 사람의 모든 기기가 로그아웃돼요.',
      run: (reason) => api.rename(b.id, b.nick, reason),
    };
  }
  if (row.action === 'player_unban' && b.id) {
    const u = b.banned_until;
    if (!u || (u !== 'infinity' && new Date(u) <= Date.now())) return { none: '그 정지는 이미 끝났을 시간이에요.' };
    const forever = u === 'infinity';
    const left = forever ? 0 : (new Date(u) - Date.now()) / 864e5;
    const days = forever ? 0 : left <= 3 ? 1 : 7; // 서버는 하루·일주일·무기한만 → 가까운 쪽
    return {
      title: `⛔ ${nick} 다시 정지`, now: '정지 아님 (풀린 뒤)',
      html: forever ? '<b>무기한</b> 정지' : `<b>${days === 1 ? '하루' : '일주일'}</b> 정지 <span class="adm-dim">(~${kst(new Date(Date.now() + days * 864e5))})</span>`,
      note: forever ? '' : `원래는 ${kst(u)}까지였어요. 서버는 하루·일주일·무기한만 돼서 가까운 <b>${days === 1 ? '하루' : '일주일'}</b>로 정지해요. 바로 로그아웃돼요.`,
      run: (reason) => api.ban(b.id, days, reason),
    };
  }
  return null;
}

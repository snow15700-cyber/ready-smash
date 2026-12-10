// 🛠️ 관리자 화면 (admin.html) — HANDOVER A-01·A-07, 서버 = supabase/94_admin_base.sql
// 1단계: 로그인 + 상태판(읽기만). 가벼운 일반 웹 페이지(3D 없음).
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './admin.css';
import { ONLINE, session, api } from './api.js';
import { openChange } from './change.js';

const app = document.getElementById('adm-app');

// ── 작은 도우미 ──
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kst = (t, withTime = true) => {
  if (!t) return '—';
  const d = new Date(t);
  if (isNaN(d)) return esc(t);
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) });
};
const empty = '<span class="adm-empty">비어 있음</span>';
const pill = (on, yes = '켜짐', no = '꺼짐') => `<span class="adm-pill ${on ? 'on' : 'off'}">${on ? yes : no}</span>`;

// ── 로그인 화면 ──
function showLogin(msg = '') {
  app.innerHTML = `
    <form class="adm-card adm-login" id="adm-login" autocomplete="on">
      <h1>🛠️ 관리자</h1>
      <p class="adm-sub">준비하시고, 스매시! 운영 화면</p>
      <label class="adm-field">관리자 이름<input id="adm-name" name="username" autocomplete="username" maxlength="20" required></label>
      <label class="adm-field">비밀번호<input id="adm-pass" name="password" type="password" autocomplete="current-password" required></label>
      <p class="adm-msg" id="adm-login-msg" role="alert">${esc(msg)}</p>
      <button class="adm-btn red" id="adm-login-btn" type="submit">로그인</button>
      <p class="adm-note">창(탭)을 닫으면 저절로 로그아웃돼요 · 8시간 지나면 다시 로그인</p>
    </form>`;
  const form = document.getElementById('adm-login');
  const msgEl = document.getElementById('adm-login-msg');
  const btn = document.getElementById('adm-login-btn');
  document.getElementById('adm-name').focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('adm-name').value.trim();
    const pass = document.getElementById('adm-pass').value;
    if (!name || !pass) return;
    btn.disabled = true; msgEl.textContent = '확인하는 중…';
    const r = await api.login(name, pass);
    btn.disabled = false;
    if (r.status === 'ok') {
      session.set({ token: r.token, name: r.name, expires: r.expires });
      showBoard();
    } else if (r.status === 'locked') {
      const m = Math.max(1, Math.ceil((r.wait || 900) / 60));
      msgEl.textContent = `비밀번호를 여러 번 틀려서 잠겼어요. ${m}분 뒤에 다시 해 주세요.`;
    } else if (r.status === 'bad') {
      msgEl.textContent = '이름이나 비밀번호가 맞지 않아요. (5번 틀리면 15분 잠겨요)';
      document.getElementById('adm-pass').select();
    } else {
      msgEl.textContent = '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.';
    }
  });
}

// ── 상태판 ──
const CONFIG_ROWS = [
  ['advent_on', '🎁 선물 상자 (매일 출석)', (v) => pill(v === 'true')],
  ['xmas_end', '📅 크리스마스 마지막 날', (v) => (v ? `${esc(v)} <span class="adm-dim">(다음 날 0시부터 소원·공감·선물 상자 막힘)</span>` : `${empty} <span class="adm-dim">(끝나는 날 없음)</span>`)],
  ['wish_reward_item_id', '🌟 소원 첫 보상 아이템', (v) => (v ? `<code>${esc(v)}</code>` : empty)],
  ['advent_reward_5', '🎁 출석 5번째 특별 보상', (v) => (v ? `<code>${esc(v)}</code>` : empty)],
  ['advent_reward_10', '🎁 출석 10번째 특별 보상', (v) => (v ? `<code>${esc(v)}</code>` : empty)],
  ['wish_hide_reports', '🚩 소원 숨김 신고 수', (v) => (v ? `${esc(v)}명` : `${empty} <span class="adm-dim">(서버 기본값)</span>`)],
];

function boardHtml(s) {
  const me = session.get();
  const sale = s.xmas_sale || {};
  const saleOn = +sale.on || 0, saleAll = +sale.all || 0;
  const saleTxt = saleOn === 0 ? pill(false, '', '판매 안 함') : saleOn >= saleAll ? pill(true, '판매 중') : `<span class="adm-pill half">일부만 판매</span>`;
  const cfg = s.xmas_config || {};
  const known = new Set(CONFIG_ROWS.map((r) => r[0]));
  const extra = Object.keys(cfg).filter((k) => !known.has(k));
  const weeks = Array.isArray(s.goal_weeks) ? s.goal_weeks : [];
  const now = Date.now();

  return `
    <header class="adm-top">
      <h1>🛠️ 관리자</h1>
      <div class="adm-me">
        <span><b>${esc(me?.name || s.admin)}</b> 님 · ${kst(me?.expires)}까지</span>
        <button class="adm-btn ghost" id="adm-refresh" type="button">↻ 새로고침</button>
        <button class="adm-btn ghost" id="adm-logout" type="button">로그아웃</button>
      </div>
    </header>

    <section class="adm-card">
      <h2>🎄 크리스마스</h2>
      <div class="adm-info">
        <b>화면 숨김 스위치와 따로 놀아요.</b> 여기서 바꾸는 건 <b>서버(DB)</b> 쪽 — 뽑기·한정 물고기·루돌프 판매, 선물 상자, 보상, 끝나는 날.
        게임 화면에 크리스마스가 <b>보이느냐</b>는 <code>?xmas=1</code> / 코드의 <code>flag</code>로 따로 정해져요.
        끝낼 때 순서: ① 마지막 날 넣기 → ② 끝난 날 판매 끄기 + 선물 상자 끄기 → ③ 화면 <code>flag</code> 끄고 배포 → ④ 업데이트 카드로 안내
        (<code>docs/dev/sql-to-run.md</code> '🛑 크리스마스 끝내기').
      </div>
      <table class="adm-kv">
        <tr><th>🛍️ 크리스마스 아이템 판매<div class="adm-dim">뽑기 · 한정 물고기 · 루돌프</div></th><td>${saleTxt} <span class="adm-dim">${saleOn} / ${saleAll}개 판매 중</span></td>
          <td class="adm-act">${saleOn < saleAll ? `<button class="adm-btn blue sm" data-act="sale" data-on="1" type="button">모두 켜기</button>` : ''}${saleOn > 0 ? `<button class="adm-btn ghost sm" data-act="sale" data-on="0" type="button">모두 끄기</button>` : ''}</td></tr>
        <tr><th>⏰ 지금 끝난 상태?<div class="adm-dim">마지막 날로 저절로 정해짐</div></th><td>${s.xmas_ended ? pill(true, '끝남 (마지막 날 지남)') : pill(false, '', '아직 안 끝남')}</td><td></td></tr>
        ${CONFIG_ROWS.map(([k, label, fmt]) => `<tr><th>${label}</th><td>${fmt(cfg[k])}</td>
          <td class="adm-act"><button class="adm-btn ${k === 'advent_on' && cfg[k] !== 'true' ? 'blue' : 'ghost'} sm" data-act="cfg" data-key="${k}" type="button">${k === 'advent_on' ? (cfg[k] === 'true' ? '끄기' : '켜기') : '바꾸기'}</button></td></tr>`).join('')}
        ${extra.map((k) => `<tr><th><code>${esc(k)}</code></th><td>${cfg[k] == null ? empty : `<code>${esc(cfg[k])}</code>`}</td><td></td></tr>`).join('')}
      </table>
    </section>

    <section class="adm-card">
      <h2>🤝 다 같이 목표 (주간)</h2>
      ${weeks.length ? `
      <div class="adm-scroll"><table class="adm-tbl">
        <thead><tr><th>주</th><th>기간</th><th>물고기</th><th>09시</th><th>참여</th><th>목표 달성</th><th>보상 허락</th><th>받은 사람</th></tr></thead>
        <tbody>${weeks.map((w) => {
          const c = w.counts || {};
          const live = new Date(w.starts_at) <= now && now < new Date(w.ends_at);
          return `<tr class="${live ? 'live' : ''}">
            <td><code>${esc(w.id)}</code>${live ? ' <span class="adm-pill on">진행 중</span>' : ''}</td>
            <td>${kst(w.starts_at)} ~<br>${kst(w.ends_at)}</td>
            <td>${esc(c.fish ?? '—')}</td><td>${esc(c.runs ?? '—')}</td><td>${esc(c.people ?? '—')}명</td>
            <td>${pill(!!w.done, '달성', '아직')}</td>
            <td>${pill(!!w.approved, '허락함', '안 함')}
              <button class="adm-btn ${w.approved ? 'ghost' : 'blue'} sm" data-act="goal" data-week="${esc(w.id)}" type="button">${w.approved ? '허락 취소' : '허락하기'}</button></td>
            <td>${esc(w.got ?? 0)}명</td></tr>`;
        }).join('')}</tbody>
      </table></div>` : `<p class="adm-dim">주간 목표가 아직 없어요.</p>`}
    </section>

    <section class="adm-card">
      <h2>🎉 코인 부스트</h2>
      <table class="adm-kv"><tr><th>지금 탁구·09시 코인 추가</th><td>${+s.boost_pct ? `<b>+${esc(s.boost_pct)}%</b>` : pill(false, '', '없음')}</td></tr></table>
      <p class="adm-dim">부스트 기간은 서버 함수에 정해져 있어 여기서 못 바꿔요(보기만).</p>
    </section>

    <p class="adm-foot adm-dim">바꾼 것은 모두 서버의 변경 기록에 남아요 (누가·언제·전→후·이유). 마지막으로 불러온 때: ${kst(new Date())}</p>`;
}

async function showBoard() {
  if (!session.get()?.token) return showLogin();
  if (!app.querySelector('.adm-top')) app.innerHTML = '<p class="adm-loading">불러오는 중…</p>';
  const s = await api.state();
  if (s.status === 'no_admin') { session.set(null); return showLogin('로그인이 끝났어요. 다시 로그인해 주세요.'); }
  if (s.status !== 'ok') {
    app.innerHTML = `<section class="adm-card"><h2>서버에 연결하지 못했어요</h2><p>잠시 뒤 다시 해 주세요.</p>
      <button class="adm-btn blue" id="adm-refresh" type="button">↻ 다시 불러오기</button></section>`;
    document.getElementById('adm-refresh').onclick = showBoard;
    return;
  }
  app.innerHTML = boardHtml(s);
  lastState = s;
  document.getElementById('adm-refresh').onclick = showBoard;
  app.querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => onAction(b.dataset); });
  document.getElementById('adm-logout').onclick = async () => {
    await api.logout();
    session.set(null);
    showLogin('로그아웃했어요.');
  };
}

// ── 2단계: 스위치 (바꾸기 전에 openChange 창에서 이유 + 확인) ──
let lastState = null;

function toast(text) {
  document.querySelector('.adm-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'adm-toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// 창이 닫힌 뒤: 바꿨으면 알림 + 상태판 다시 불러오기, 로그인이 끝났으면 로그인 화면
async function after(r, okText) {
  if (!r) return;
  if (r.status === 'no_admin') { session.set(null); return showLogin('로그인이 끝났어요. 다시 로그인해 주세요.'); }
  toast(okText);
  await showBoard();
}

const fmtCfg = (key, v) => (CONFIG_ROWS.find((r) => r[0] === key)?.[2] || ((x) => (x ? `<code>${esc(x)}</code>` : empty)))(v || null);
const ITEM_RE = /^[a-z0-9_]{1,60}$/;

// 설정값마다: 넣는 칸 + 바뀔 값 계산
function cfgEditor(key, cur) {
  if (key === 'advent_on') {
    const next = cur === 'true' ? 'false' : 'true';
    return {
      preview: () => ({ html: fmtCfg(key, next), value: next }),
      note: next === 'true'
        ? '켜면 크리스마스 화면이 보이는 사람은 <b>매일 선물 상자</b>를 열 수 있어요(코인 지급). 화면에 보이느냐는 <code>?xmas=1</code>/<code>flag</code>가 따로 정해요.'
        : '끄면 선물 상자를 더 못 열어요. 이미 받은 기록은 그대로 남아요.',
    };
  }
  if (key === 'xmas_end') {
    return {
      input: `<input type="date" class="adm-input adm-v" value="${esc(cur || '')}">
        <label class="adm-check"><input type="checkbox" class="adm-none" ${cur ? '' : 'checked'}> 끝나는 날 없음 (비우기)</label>`,
      preview: (box) => {
        if (box.querySelector('.adm-none').checked) return { html: fmtCfg(key, null), value: '' };
        const v = box.querySelector('.adm-v').value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { err: '날짜를 골라 주세요 (또는 "끝나는 날 없음")' };
        return { html: fmtCfg(key, v), value: v };
      },
      note: '<b>마지막 날</b>(한국 날짜)을 넣어요. 그 <b>다음 날 0시</b>부터 소원 달기·공감·선물 상자가 서버에서 막혀요(소원 보기는 돼요).',
    };
  }
  if (key === 'wish_hide_reports') {
    return {
      input: `<input type="number" min="1" max="99" step="1" class="adm-input adm-v" value="${esc(cur || '')}" style="width:8em"> 명`,
      preview: (box) => {
        const v = box.querySelector('.adm-v').value.trim();
        if (!/^[1-9][0-9]?$/.test(v)) return { err: '1~99 사이 숫자를 넣어 주세요' };
        return { html: `${v}명`, value: v };
      },
      note: '서로 다른 사람 이만큼이 신고하면 그 소원이 목록에서 숨겨져요.',
    };
  }
  // 보상 아이템 (wish_reward_item_id · advent_reward_5 · advent_reward_10)
  const sleighOk = key !== 'wish_reward_item_id';
  return {
    input: `<input class="adm-input adm-v" value="${esc(cur || '')}" placeholder="아이템 id (예: acc_xmas_holly)" spellcheck="false" autocomplete="off" style="width:100%">
      ${sleighOk ? `<button class="adm-btn ghost sm adm-sleigh" type="button">🛷 루돌프 눈썰매 (sleigh)</button>` : ''}
      <button class="adm-btn ghost sm adm-clear" type="button">비우기 (보상 없음)</button>`,
    preview: (box) => {
      const v = box.querySelector('.adm-v').value.trim();
      if (v && !ITEM_RE.test(v)) return { err: '아이템 id는 영어 소문자·숫자·_ 만 돼요' };
      return { html: fmtCfg(key, v), value: v };
    },
    setup: (box) => {
      const inp = box.querySelector('.adm-v');
      const fill = (v) => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
      box.querySelector('.adm-sleigh')?.addEventListener('click', () => fill('sleigh'));
      box.querySelector('.adm-clear').addEventListener('click', () => fill(''));
    },
    note: `아이템 id가 진짜 있는지는 서버가 확인해요(없으면 '값이 이상해요'). 아이템 id는 <code>src/items.js</code>·SQL의 영어 이름이에요.${sleighOk ? ' <code>sleigh</code> = 09시 루돌프 눈썰매.' : ''}`,
  };
}

async function onAction(d) {
  const s = lastState;
  if (!s) return;
  if (d.act === 'sale') {
    const on = d.on === '1';
    const all = +s.xmas_sale?.all || 0, cnt = +s.xmas_sale?.on || 0;
    const r = await openChange({
      title: on ? '🛍️ 크리스마스 아이템 판매 모두 켜기' : '🛍️ 크리스마스 아이템 판매 모두 끄기',
      now: `${cnt} / ${all}개 판매 중`,
      preview: () => ({ html: `<b>${on ? all : 0} / ${all}개</b> 판매 중`, value: on }),
      note: on
        ? '서버에서 크리스마스 뽑기·한정 물고기·루돌프가 <b>열려요</b>. 게임 화면에 크리스마스가 <b>보이느냐</b>는 <code>?xmas=1</code>/<code>flag</code>가 따로 정해요.'
        : '서버에서 크리스마스 뽑기·한정 물고기·루돌프가 <b>닫혀요</b>. 이미 산 아이템은 그대로 남아요.',
      run: (v, reason) => api.xmasSale(v, reason),
    });
    return after(r, on ? '크리스마스 판매를 켰어요' : '크리스마스 판매를 껐어요');
  }
  if (d.act === 'cfg') {
    const key = d.key;
    const cur = s.xmas_config?.[key] ?? null;
    const label = CONFIG_ROWS.find((r) => r[0] === key)?.[1] || key;
    const ed = cfgEditor(key, cur);
    const p = openChange({
      title: `${label} 바꾸기`, now: fmtCfg(key, cur), input: ed.input, note: ed.note, preview: ed.preview,
      run: (v, reason) => api.xmasConfig(key, v, reason),
    });
    if (ed.setup) ed.setup([...document.querySelectorAll('.adm-modal')].pop());
    return after(await p, `${label.replace(/^\S+\s/, '')}을(를) 바꿨어요`);
  }
  if (d.act === 'goal') {
    const w = (s.goal_weeks || []).find((x) => x.id === d.week);
    if (!w) return;
    const on = !w.approved;
    const ended = new Date(w.ends_at) <= Date.now();
    const r = await openChange({
      title: `🤝 ${esc(w.id)} 보상 ${on ? '허락하기' : '허락 취소'}`,
      now: pill(!!w.approved, '허락함', '안 함'),
      preview: () => ({ html: pill(on, '허락함', '안 함'), value: on }),
      note: on
        ? `허락하면 목표를 달성한 주의 참여자가 보상을 <b>받을 수 있어요</b>. 지금 목표: ${w.done ? '<b>달성</b>' : '<b>아직 달성 전</b>'}.${ended ? ' 이미 끝난 주라도 허락하면 지금부터 받을 수 있어요(받는 마감 없음).' : ''}`
        : `취소하면 아직 안 받은 사람은 못 받아요. 이미 받은 ${esc(w.got ?? 0)}명은 그대로예요.`,
      run: (v, reason) => api.goalApprove(w.id, v, reason),
    });
    return after(r, on ? `${w.id} 보상을 허락했어요` : `${w.id} 보상 허락을 취소했어요`);
  }
}

// ── 시작 ──
if (!ONLINE) {
  app.innerHTML = `<section class="adm-card adm-login"><h1>🛠️ 관리자</h1>
    <p>관리자 화면은 <b>온라인에서만 돼요.</b></p>
    <p class="adm-dim">서버 설정(<code>VITE_SUPABASE_URL</code>·<code>VITE_SUPABASE_ANON_KEY</code>)이 없는 로컬 테스트에서는 쓸 수 없어요.
    test 미리보기 주소나 진짜 주소 뒤에 <code>/admin.html</code>을 붙여 열어 주세요.</p></section>`;
} else if (session.get()?.token) {
  showBoard();
} else {
  showLogin();
}

// 🛠️ 관리자 화면 (admin.html) — HANDOVER A-01·A-07, 서버 = supabase/94_admin_base.sql
// 탭: 🛠️ 운영(상태판·스위치·변경 기록) · 🏷️ 아이템(items.js, SQL 98 하나씩 판매 중지) · 👥 사람(people.js, SQL 95) · 🚩 신고 · ⚖️ 다툼(disputes.js, SQL 96 보기만) · 📊 통계(stats.js, SQL 97 보기만). 운영 탭 맨 위 🚨 상점 닫기(shop.js)·📢 공지(notice.js). 가벼운 일반 웹 페이지(3D 없음).
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './admin.css';
import { ONLINE, session, api } from './api.js';
import { openChange } from './change.js';
import { esc, kst, empty, pill, toast } from './ui.js';
import { renderPeople, playerLogVal, playerUndoPlan } from './people.js';
import { renderReports, refreshCount } from './reports.js';
import { refreshCommuteCount, renderCommute } from './commute.js';
import { renderCommuteUse } from './commuteUse.js';
import { refreshFeedbackCount, renderFeedbacks } from './feedbacks.js';
import { refreshResidentCount, renderResidents } from './residents.js';
import { renderWishes } from './wishes.js';
import { renderDisputes } from './disputes.js';
import { renderStats } from './stats.js';
import { shopCardHtml, bindShop, shopLogVal, shopUndoPlan } from './shop.js';
import { loadNotice, noticeCardHtml, bindNotice, noticeLogVal, noticeUndoPlan } from './notice.js';
import { renderItems, loadItems, itemLogVal, itemLogName, itemUndoPlan } from './items.js';
import { renderGachaFeed } from './gacha.js';
import { renderWorld } from './world.js';
import { stopLive } from './live.js';

const app = document.getElementById('adm-app');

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

function boardHtml(s, n) {
  const sale = s.xmas_sale || {};
  const saleOn = +sale.on || 0, saleAll = +sale.all || 0;
  const saleTxt = saleOn === 0 ? pill(false, '', '판매 안 함') : saleOn >= saleAll ? pill(true, '판매 중') : `<span class="adm-pill half">일부만 판매</span>`;
  const cfg = s.xmas_config || {};
  const known = new Set(CONFIG_ROWS.map((r) => r[0]));
  const extra = Object.keys(cfg).filter((k) => !known.has(k));
  const weeks = Array.isArray(s.goal_weeks) ? s.goal_weeks : [];
  const now = Date.now();

  return `
    ${shopCardHtml(n)}

    ${noticeCardHtml(n)}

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

    <section class="adm-card" id="adm-log">
      <div class="adm-head"><h2>📜 변경 기록</h2>
        <label class="adm-dim">최근 <select id="adm-log-n" class="adm-input adm-sel">${[50, 200, 500].map((n) => `<option ${n === logLimit ? 'selected' : ''}>${n}</option>`).join('')}</select>줄</label></div>
      <p class="adm-dim">누가·언제·무엇을·전→후·이유. 지울 수 없어요. '되돌리기'는 그 줄의 <b>'전' 값</b>으로 다시 바꿔요(되돌린 것도 새 줄로 남아요).</p>
      <div id="adm-log-body"><p class="adm-dim">불러오는 중…</p></div>
    </section>

    <p class="adm-foot adm-dim">바꾼 것은 모두 서버의 변경 기록에 남아요 (누가·언제·전→후·이유). 마지막으로 불러온 때: ${kst(new Date())}</p>`;
}

// ── 틀: 머리줄 + 탭 (주소 #ops · #world · #gacha · #items · #people · #reports · #feedbacks · #wishes · #disputes · #stats 로 기억) ──
const TABS = [['ops', '🛠️ 운영'], ['world', '🌍 광장·마을'], ['gacha', '🎰 뽑기'], ['items', '🏷️ 아이템'], ['people', '👥 사람'], ['reports', '🚩 신고'], ['feedbacks', '📮 건의·버그'], ['residents', '💬 AI 주민'], ['commute', '🚗 09시 기록'], ['cmuse', '📈 09시 이용'], ['wishes', '🎄 소원'], ['disputes', '⚖️ 다툼'], ['stats', '📊 통계']];
let tab = 'ops';
const readTab = () => { const h = location.hash.slice(1).split('/')[0]; tab = TABS.some((t) => t[0] === h) ? h : 'ops'; };

function kick(msg = '로그인이 끝났어요. 다시 로그인해 주세요.') { stopLive(); session.set(null); showLogin(msg); }

function frame() {
  if (document.getElementById('adm-tab')) {
    app.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    return document.getElementById('adm-tab');
  }
  const me = session.get();
  app.innerHTML = `
    <header class="adm-top">
      <h1>🛠️ 관리자</h1>
      <div class="adm-me">
        <span><b>${esc(me?.name)}</b> 님 · ${kst(me?.expires)}까지</span>
        <button class="adm-btn ghost" id="adm-refresh" type="button">↻ 새로고침</button>
        <button class="adm-btn ghost" id="adm-logout" type="button">로그아웃</button>
      </div>
    </header>
    <nav class="adm-tabs">${TABS.map(([k, label]) => `<a href="#${k}" data-tab="${k}" class="${k === tab ? 'on' : ''}">${label}</a>`).join('')}</nav>
    <div id="adm-tab" class="adm-tab"></div>`;
  document.getElementById('adm-refresh').onclick = showBoard;
  document.getElementById('adm-logout').onclick = async () => {
    await api.logout();
    kick('로그아웃했어요.');
  };
  const warn = document.getElementById('adm-warn');
  if (warn) {
    const syncWarnH = () => document.documentElement.style.setProperty('--adm-warn-h', `${warn.offsetHeight}px`);
    syncWarnH();
    if (!frame._warnBound) {
      frame._warnBound = true;
      let wt = 0;
      addEventListener('resize', () => { clearTimeout(wt); wt = setTimeout(syncWarnH, 120); });
    }
  }
  return document.getElementById('adm-tab');
}

const ctx = { kick, after: (r, okText) => after(r, okText) };

// 지금 탭 그리기 (바꾼 뒤·새로고침도 여기로)
async function showBoard() {
  if (!session.get()?.token) return showLogin();
  readTab();
  if (tab !== 'world') stopLive();
  const box = frame();
  if (tab !== 'reports') refreshCount(); // 다른 탭에서도 🚩 옆 안 본 신고 수
  if (tab !== 'feedbacks') refreshFeedbackCount(); // 📮 옆 안 본 제보 수
  if (tab !== 'residents') refreshResidentCount(); // 💬 옆 안 본 대화 신고 수
  if (tab !== 'commute') refreshCommuteCount(); // 🚗 옆 확인할 기록 수
  if (tab === 'commute') return renderCommute(box, ctx);
  if (tab === 'cmuse') return renderCommuteUse(box, ctx);
  if (tab === 'world') return renderWorld(box, ctx);
  if (tab === 'gacha') return renderGachaFeed(box, ctx);
  if (tab === 'reports') return renderReports(box, ctx);
  if (tab === 'feedbacks') return renderFeedbacks(box, ctx);
  if (tab === 'residents') return renderResidents(box, ctx);
  if (tab === 'people') return renderPeople(box, ctx);
  if (tab === 'items') return renderItems(box, ctx);
  if (tab === 'wishes') return renderWishes(box, ctx);
  if (tab === 'disputes') return renderDisputes(box, ctx);
  if (tab === 'stats') return renderStats(box, ctx);
  return showOps(box);
}

async function showOps(box) {
  if (!box.querySelector('.adm-card')) box.innerHTML = '<p class="adm-loading">불러오는 중…</p>';
  const [s, n] = await Promise.all([api.state(), loadNotice(), loadItems()]); // loadItems: 🏷️ 기록 되돌리기에 지금 판매 상태가 필요
  if (s.status === 'no_admin') return kick();
  if (tab !== 'ops') return; // 기다리는 동안 탭을 옮겼으면 그리지 않기
  if (s.status !== 'ok') {
    box.innerHTML = `<section class="adm-card"><h2>서버에 연결하지 못했어요</h2><p>잠시 뒤 다시 해 주세요.</p>
      <button class="adm-btn blue" id="adm-retry" type="button">↻ 다시 불러오기</button></section>`;
    document.getElementById('adm-retry').onclick = showBoard;
    return;
  }
  box.innerHTML = boardHtml(s, n);
  lastState = s;
  bindShop(box, ctx);
  bindNotice(box, ctx);
  box.querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => onAction(b.dataset); });
  document.getElementById('adm-log-n').onchange = (e) => { logLimit = +e.target.value; loadLog(); };
  loadLog();
}

window.addEventListener('hashchange', () => { if (session.get()?.token && document.getElementById('adm-tab')) showBoard(); });

// ── 2단계: 스위치 (바꾸기 전에 openChange 창에서 이유 + 확인) ──
let lastState = null;

// 창이 닫힌 뒤: 바꿨으면 알림 + 상태판 다시 불러오기, 로그인이 끝났으면 로그인 화면
async function after(r, okText) {
  if (!r) return;
  if (r.status === 'no_admin') return kick();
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

// ── 3단계: 변경 기록 + 되돌리기 ──
let logLimit = 50;
let logRows = [];

const ACTION_NAME = {
  login: '로그인', login_locked: '로그인 잠김', admin_set: '관리자 만들기·비밀번호', admin_drop: '관리자 지우기',
  xmas_sale: '🛍️ 크리스마스 판매', xmas_config: '⚙️ 설정값', goal_approve: '🤝 주간 목표 허락',
  player_coins: '🪙 코인', player_ban: '⛔ 정지', player_unban: '✅ 정지 풀기', player_pin_reset: '🔑 임시 PIN', player_rename: '✏️ 닉네임 바꾸기',
  player_delete: '🗑️ 계정 지우기', report_done: '🚩 신고 처리함', feedback_done: '📮 제보 처리함', res_switch: '💬 AI 대화 끄고 켜기', res_done: '💬 대화 신고 처리함', res_memo_view: '💛 주민의 기억 보기', commute_held: '🚗 09시 보류 확인', commute_drop: '🚗 09시 기록 지우기', commute_strict: '🚗 09시 엄격하게', notice: '📢 공지', shop_closed: '🚨 상점 닫기', item_sale: '🏷️ 아이템 판매',
  wish_edit: '🎄 소원 고치기', wish_hide: '🎄 소원 숨기기·되살리기', wish_delete: '🎄 소원 지우기',
};
const cfgLabel = (k) => CONFIG_ROWS.find((r) => r[0] === k)?.[1] || k;

// 기록의 전/후 값 → 사람이 읽는 글
function logVal(action, v) {
  if (v == null) return '<span class="adm-dim">—</span>';
  if (action === 'xmas_sale' && 'on_sale' in v) return `${esc(v.on_sale)}개 판매`;
  if (action === 'xmas_config' && 'value' in v) return v.value == null || v.value === '' ? empty : `<code>${esc(v.value)}</code>`;
  if (action === 'goal_approve' && 'approved' in v) return pill(!!v.approved, '허락함', '안 함');
  if (action === 'shop_closed') { const sv = shopLogVal(v); if (sv != null) return sv; }
  if (action === 'item_sale') { const iv = itemLogVal(v); if (iv != null) return iv; }
  if (action === 'notice') { const nv = noticeLogVal(v); if (nv != null) return nv; }
  if (/^wish_/.test(action) && 'wish' in v) return `${'hidden' in v ? (v.hidden ? '숨김 ' : '보임 ') : ''}${v.text != null ? `"${esc(v.text)}"` : ''}` || '—';
  if (action === 'report_done' && 'report' in v) return `#${esc(v.report)} ${v.status === 'open' ? '안 봄' : '처리함'}`;
  if (/^commute_/.test(action)) return 'on' in v ? (v.on ? '켜짐' : '꺼짐') : `${esc(v.course)} ${v.secs == null ? '없음' : esc(v.secs) + '초'} ${{ open: '확인 전', pass: '통과', drop: '지움' }[v.status] || ''}`;
  if (action === 'res_switch' && 'ai_on' in v) return pill(!!v.ai_on, '켜짐', '꺼짐');
  if (action === 'res_done' && 'res_report' in v) return `#${esc(v.res_report)} ${v.status === 'open' ? '안 봄' : '처리함'}`;
  if (action === 'feedback_done' && 'feedback' in v) return `#${esc(v.feedback)} ${v.status === 'open' ? '안 봄' : '처리함'}`;
  const pv = playerLogVal(action, v);
  if (pv != null) return pv || '<span class="adm-dim">—</span>';
  return `<code>${esc(JSON.stringify(v))}</code>`;
}

// 이 줄을 되돌리는 방법 (없으면 null + 이유)
function undoPlan(row) {
  const b = row.before;
  if (row.action === 'xmas_sale' && b && 'on_sale' in b) {
    const on = +b.on_sale > 0;
    const all = +lastState?.xmas_sale?.all || 0;
    return {
      title: `🛍️ 크리스마스 판매 ${on ? '모두 켜기' : '모두 끄기'}로 되돌리기`,
      now: `${+lastState?.xmas_sale?.on || 0} / ${all}개 판매 중`,
      html: `<b>${on ? all : 0} / ${all}개</b> 판매 중`,
      note: on && all && +b.on_sale < all ? `그때는 ${esc(b.on_sale)}개만 판매 중이었어요. 이 버튼은 <b>모두</b> 켜요(일부만 켜기는 못 해요).` : '',
      same: (+lastState?.xmas_sale?.on > 0) === on && (!on || +lastState.xmas_sale.on >= all),
      run: (reason) => api.xmasSale(on, reason),
    };
  }
  if (row.action === 'xmas_config' && b && 'value' in b && row.target) {
    const key = row.target;
    let v = b.value ?? '';
    let note = '';
    if (key === 'advent_on' && v === '') { v = 'false'; note = '그때는 값이 비어 있었어요(= 꺼짐). <code>false</code>(끄기)로 되돌려요.'; }
    if (key === 'wish_hide_reports' && v === '') return { none: '그때는 비어 있었어요(서버 기본값). 비우기는 못 해서 직접 숫자를 정해 주세요.' };
    const cur = lastState?.xmas_config?.[key] ?? '';
    return {
      title: `${cfgLabel(key)} 되돌리기`, now: fmtCfg(key, cur), html: fmtCfg(key, v), note,
      same: String(cur) === String(v),
      run: (reason) => api.xmasConfig(key, v, reason),
    };
  }
  if (row.action === 'goal_approve' && b && 'approved' in b && row.target) {
    const w = (lastState?.goal_weeks || []).find((x) => x.id === row.target);
    if (!w) return { none: '그 주가 지금 목록에 없어요.' };
    const on = !!b.approved;
    return {
      title: `🤝 ${esc(w.id)} 보상 ${on ? '허락하기' : '허락 취소'}로 되돌리기`,
      now: pill(!!w.approved, '허락함', '안 함'), html: pill(on, '허락함', '안 함'),
      note: on ? '' : `취소하면 아직 안 받은 사람은 못 받아요. 이미 받은 ${esc(w.got ?? 0)}명은 그대로예요.`,
      same: !!w.approved === on,
      run: (reason) => api.goalApprove(w.id, on, reason),
    };
  }
  if (row.action === 'notice') return noticeUndoPlan(row);
  if (row.action === 'shop_closed') return shopUndoPlan(row);
  if (row.action === 'item_sale') return itemUndoPlan(row);
  return playerUndoPlan(row); // 사람 줄(코인·정지·풀기). 로그인·임시 PIN·지우기·신고 처리 등은 null = 버튼 없음
}

// 사람 줄(player_* · report_done · feedback_done)이면 대상 닉네임 — 살아 있는 계정이면 누르면 그 사람 자세히
function personLink(r) {
  if (!/^player_|^(report|feedback|res)_done$/.test(r.action) || !r.target) return '';
  const id = r.after?.id || r.before?.id;
  return r.action !== 'player_delete' && id ? ` <a class="adm-link" href="#people/${encodeURIComponent(id)}">${esc(r.target)}</a>` : ` <b>${esc(r.target)}</b>`;
}

function logHtml(rows) {
  if (!rows.length) return '<p class="adm-dim">아직 기록이 없어요.</p>';
  return `<div class="adm-scroll"><table class="adm-tbl adm-log">
    <thead><tr><th>#</th><th>언제</th><th>누가</th><th>무엇을</th><th>전 → 후</th><th>이유</th><th></th></tr></thead>
    <tbody>${rows.map((r) => {
      const plan = undoPlan(r);
      const what = `${esc(ACTION_NAME[r.action] || r.action)}${r.action === 'xmas_config' ? `<div class="adm-dim">${esc(cfgLabel(r.target))}</div>` : r.target && r.action === 'goal_approve' ? ` <code>${esc(r.target)}</code>` : r.target && r.action === 'item_sale' ? itemLogName(r.target) : r.target && /^wish_/.test(r.action) ? ` <b>${esc(r.target)}</b>` : personLink(r)}`;
      const diff = r.before == null && r.after == null ? '<span class="adm-dim">—</span>' : `${logVal(r.action, r.before)} → ${logVal(r.action, r.after)}`;
      const btn = !plan ? '' : plan.none ? `<span class="adm-dim" title="${esc(plan.none)}">되돌릴 수 없음</span>`
        : `<button class="adm-btn ghost sm" data-undo="${esc(r.id)}" type="button">↶ 되돌리기</button>`;
      return `<tr class="${plan ? '' : 'quiet'}"><td class="adm-dim">${esc(r.id)}</td><td>${kst(r.at)}</td><td>${esc(r.admin)}</td>
        <td>${what}</td><td>${diff}</td><td class="adm-why">${esc(r.reason)}</td><td class="adm-act">${btn}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

async function loadLog() {
  const box = document.getElementById('adm-log-body');
  if (!box) return;
  const r = await api.log(logLimit);
  if (r.status === 'no_admin') return kick();
  if (r.status !== 'ok') { box.innerHTML = '<p class="adm-bad">변경 기록을 불러오지 못했어요.</p>'; return; }
  logRows = Array.isArray(r.rows) ? r.rows : [];
  box.innerHTML = logHtml(logRows);
  box.querySelectorAll('[data-undo]').forEach((b) => { b.onclick = () => onUndo(+b.dataset.undo); });
}

async function onUndo(id) {
  const row = logRows.find((x) => +x.id === id);
  const plan = row && undoPlan(row);
  if (!plan || plan.none) return;
  const r = await openChange({
    title: plan.title, now: plan.now,
    preview: () => ({ html: plan.html, value: true }),
    note: `#${esc(row.id)} (${kst(row.at)} · ${esc(row.admin)}) 이전 값으로 돌아가요.${plan.same ? ' <b>지금 이미 그 값이에요</b> — 바꿔도 달라지는 건 없고 기록만 남아요.' : ''}${plan.note ? '<br>' + plan.note : ''}`,
    reason: `되돌리기: #${row.id}`, okLabel: '진짜로 되돌리기',
    run: (_v, reason) => plan.run(reason),
  });
  return after(r, `#${row.id}을(를) 되돌렸어요`);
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

// 🚨 상점 닫기 스위치 (관리자 🛠️ 운영 탭 맨 위) — 서버 = supabase/96_notice_shop_switch.sql
//  · 지금 상태: pingpong_notice()의 shop_closed (notice.js loadNotice가 같이 받아 옴)
//  · 바꾸기: pingpong_admin_shop(p_closed) → 켜면 뽑기(캐릭터·경기장·크리스마스)·아이템 직접 사기가 shop_closed (코인·조각 안 빠짐)
//  · 변경 기록 action 'shop_closed' {closed} → 되돌리기 = before.closed로
import { api } from './api.js';
import { openChange } from './change.js';

let cur = null; // 마지막으로 불러온 상태 (true = 닫힘, null = 못 불러옴)

const STOPS = '뽑기(캐릭터·경기장·크리스마스)와 아이템 사기가 <b>모두 멈춰요</b>';
const KEEPS = '장착·낚시 물고기 팔기·음식·09시 뽑기는 그대로 돼요. 뽑기·사기를 누른 사람은 코인·조각이 <b>안 빠져요</b>.';
const stateHtml = (closed) => (closed
  ? '<span class="adm-pill bad">🚨 상점 닫힘</span> <span class="adm-dim">뽑기·아이템 사기 멈춤</span>'
  : '<span class="adm-pill on">상점 열림</span> <span class="adm-dim">평소대로</span>');

export function shopCardHtml(res) {
  cur = res.ok ? !!res.shopClosed : null;
  if (cur == null) {
    return `<section class="adm-card adm-shop"><h2>🚨 상점 닫기 스위치</h2>
      <p class="adm-bad">지금 상태를 불러오지 못했어요. ↻ 새로고침을 눌러 주세요.</p></section>`;
  }
  return `
    <section class="adm-card adm-shop ${cur ? 'closed' : ''}" id="adm-shop">
      <div class="adm-shop-row">
        <div>
          <h2>🚨 상점 닫기 스위치</h2>
          <p class="adm-shop-state">${cur ? '🚨 지금 <b>상점이 닫혀 있어요</b> — 뽑기·아이템 사기가 멈춘 상태' : '지금 상점은 <b>열려 있어요</b> (평소대로)'}</p>
        </div>
        <button class="adm-toggle ${cur ? 'on' : ''}" data-shop type="button" role="switch" aria-checked="${cur}" aria-label="상점 닫기">
          <span class="adm-toggle-knob"></span><span class="adm-toggle-txt">${cur ? '닫힘' : '열림'}</span>
        </button>
      </div>
      <p class="adm-shop-warn">⚠️ 켜면 ${STOPS}. 뽑기에 문제가 생겼을 때만 쓰는 비상 스위치예요.</p>
    </section>`;
}

function openShop(closed) {
  return openChange({
    title: closed ? '🚨 상점 닫기' : '✅ 상점 다시 열기',
    now: stateHtml(cur),
    preview: () => ({ html: stateHtml(closed), value: closed }),
    note: closed
      ? `닫으면 ${STOPS}. ${KEEPS}<br>크리스마스 뽑기만 막으려면 이 스위치 대신 아래 '🛍️ 크리스마스 아이템 판매 끄기'를 써 주세요.`
      : '열면 뽑기·아이템 사기가 바로 다시 돼요.',
    danger: closed,
    reasonHint: closed ? '예: 뽑기 결과가 이상함 — 확인 중' : '예: 문제 고침',
    okLabel: closed ? '진짜로 상점 닫기' : '상점 다시 열기',
    run: (v, reason) => api.adminShop(v, reason),
  });
}

export function bindShop(box, ctx) {
  const b = box.querySelector('[data-shop]');
  if (!b) return;
  b.onclick = async () => {
    const closed = !cur;
    ctx.after(await openShop(closed), closed ? '🚨 상점을 닫았어요' : '상점을 다시 열었어요');
  };
}

// ── 변경 기록 ──
export function shopLogVal(v) {
  if (!v || !('closed' in v)) return null;
  return v.closed ? '<span class="adm-pill bad">닫힘</span>' : '<span class="adm-pill on">열림</span>';
}

export function shopUndoPlan(row) {
  const b = row.before;
  if (!b || !('closed' in b) || cur == null) return null;
  const closed = !!b.closed;
  return {
    title: closed ? '🚨 상점 닫기로 되돌리기' : '✅ 상점 열기로 되돌리기',
    now: stateHtml(cur), html: stateHtml(closed),
    note: closed ? `되돌리면 ${STOPS}.` : '',
    same: cur === closed,
    run: (reason) => api.adminShop(closed, reason),
  };
}

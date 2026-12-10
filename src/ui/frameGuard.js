// 🚪 09시·대어잡이 덮개(iframe)가 안 열릴 때 빠져나오기 (docs/public-launch/HANDOVER.md E-06)
//  · 2초 넘게 걸리면 덮개 가운데 '불러오는 중…' 카드 + [광장으로 돌아가기] · Esc (불러오는 동안만 — 게임 중 Esc로 판이 날아가지 않게)
//  · 15초 안에 못 열거나, 열렸는데 엉뚱한 쪽(404 등)이면 onFail → 덮개를 걷고 알림
//  · 열렸는지는 같은 주소라 iframe 안 문서를 직접 본다: 그 페이지에만 있는 표시(marker)가 있으면 성공
// 쓰는 법: const stop = guardFrame(iframe, coverDiv, { label, marker, onBack, onFail }) — 덮개를 걷을 때 stop()
const SHOW_AFTER = 2000, GIVE_UP = 15000, WRONG_PAGE = 1500;
export function guardFrame(frame, cover, { label, marker, onBack, onFail }) {
  const t0 = performance.now();
  let card = null, done = false, completeAt = 0;
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(); onBack(); } };
  function finish() {
    if (done) return;
    done = true;
    clearInterval(iv);
    removeEventListener('keydown', onKey);
    card?.remove();
    card = null;
  }
  function showCard() {
    card = document.createElement('div');
    card.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-family:var(--font-ui,'Pretendard Variable',system-ui,sans-serif)";
    card.innerHTML = `<div style="pointer-events:auto;width:min(300px,calc(100vw - 32px));box-sizing:border-box;padding:22px 22px 18px;border-radius:20px;text-align:center;color:#fff;background:rgba(28,38,66,.94);border:1px solid rgba(255,255,255,.32);box-shadow:0 16px 40px rgba(0,0,0,.3)">
<div class="fg-spin" style="width:28px;height:28px;margin:4px auto 8px;border-radius:50%;border:3px solid rgba(255,255,255,.25);border-top-color:#ff9a52"></div>
<div style="margin:0 0 6px;font-size:18px;font-weight:700"></div>
<div style="font-size:14px;line-height:1.55;color:#dfe6f5">인터넷이 느리면 조금 걸릴 수 있어요</div>
<button type="button" style="cursor:pointer;margin-top:14px;border-radius:999px;padding:9px 18px;font:700 15px inherit;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.32)">🏓 광장으로 돌아가기 <span style="font-size:11px;opacity:.75;margin-left:4px">Esc</span></button></div>`;
    card.querySelector('div > div:nth-child(2)').textContent = label;
    card.querySelector('button').onclick = () => { finish(); onBack(); };
    card.querySelector('.fg-spin').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 900, iterations: Infinity });
    cover.appendChild(card);
  }
  function ok() {
    try {
      const d = frame.contentDocument;
      if (!d || d.location.href === 'about:blank') return null;
      if (d.readyState === 'loading') return null;
      if (d.querySelector(marker)) return true;
      if (d.readyState === 'complete') { completeAt ||= performance.now(); if (performance.now() - completeAt > WRONG_PAGE) return false; } // 다 받았는데 표시가 없음 = 엉뚱한 페이지
      return null;
    } catch { return null; } // 아직 못 봄
  }
  const iv = setInterval(() => {
    if (done) return;
    if (!frame.isConnected) return finish();
    const r = ok();
    if (r === true) { finish(); try { frame.contentWindow.focus(); } catch { /* 안 됨 */ } return; }
    const t = performance.now() - t0;
    if (r === false || t > GIVE_UP) { finish(); onFail(); return; }
    if (!card && t > SHOW_AFTER) showCard();
  }, 250);
  addEventListener('keydown', onKey);
  return finish;
}

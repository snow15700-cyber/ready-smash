// 📱 휴대폰 창 (docs/dev/quiet-mobile.md 5장) — 올라온 키보드만큼 비켜 주기. 모양은 styles/quietMobileWin.css
//  <html>에 --kb(아래를 가린 높이) · --vvt/--vvh(진짜 보이는 자리의 위·높이) · 클래스 kb-on(글자 칸을 쓰는 중이고 키보드가 올라옴)
//  크기가 바뀔 때만 다시 잰다: 글자 칸에서 손을 떼는 순간 배치가 바뀌면 누르던 단추가 빗나감
import { $, QUIET_M } from './state.js';

const root = document.documentElement, vv = window.visualViewport;
const KB = 110; // 이보다 많이 줄면 키보드 (주소창이 나왔다 들어가는 것은 60~100px)
const full = new Map(); // 화면 폭 → 그 방향에서 본 가장 큰 높이
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && !/^(checkbox|range|button)$/.test(document.activeElement.type);

function fit() {
  if (vv.scale > 1.05) return; // 손가락으로 확대한 것
  const w = Math.round(vv.width), h = vv.height, on = root.classList.contains('kb-on');
  if (!typing()) full.set(w, Math.max(h, innerHeight));
  const top = full.get(w) || Math.max(h, innerHeight, 0), kb = typing() && top - h > KB;
  root.style.setProperty('--kb', `${kb ? Math.max(0, Math.round(innerHeight - h - vv.offsetTop)) : 0}px`);
  root.style.setProperty('--vvt', `${kb ? Math.round(vv.offsetTop) : 0}px`);
  root.style.setProperty('--vvh', kb ? `${Math.round(h)}px` : '100%');
  root.classList.toggle('kb-on', kb);
  if (kb && !on) document.activeElement.scrollIntoView({ block: 'nearest' });
}
if (QUIET_M && vv) {
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
  fit();
  document.querySelector('#login .lb-sub').textContent = '손가락 하나로 즐기는 탁구';
  $('btn-nudge-later').textContent = '나중에 (메뉴의 설정에서 만들 수 있어요)';
  $('login-nick').placeholder = '닉네임 10글자까지';
}

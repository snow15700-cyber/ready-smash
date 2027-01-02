// 🏓 탁구만 여는 입구 (docs/dev/pingpong-solo.md): 주소가 /pingpong/ 이면 광장을 짓지 않고 탁구 첫 화면으로
export const SOLO = /^\/pingpong(\/|$)/.test(location.pathname);
if (SOLO) document.documentElement.classList.add('solo');

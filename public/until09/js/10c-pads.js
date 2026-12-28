/* 10c-pads.js — 조작 단추 시안 3가지 (?pad=1|2|3, 사용자가 고르기 전. 고르면 그 모양만 남기고 이 파일은 지움)
   모양만 다르고 누르면 하는 일은 같음 */
(function () {
    const v = new URLSearchParams(location.search).get('pad'); if (!/^[123]$/.test(v || '')) return;
    const box = document.getElementById('controls'); box.dataset.pad = v;
    const set = (id, svg) => { const b = document.getElementById(id); b.querySelector('svg').outerHTML = svg; if (b.classList.contains('mid')) b.insertAdjacentHTML('beforeend', '<i class="ticks"></i>'); };
    const line = (w, h, d) => `<svg viewBox="0 0 ${w} ${h}"><path d="${d}"/></svg>`;
    if (v === '3') {   // 도로 노면 표시 그대로: 좌회전 · 직진 · 우회전
        const L = 'M62 170V88Q62 71 47 71H42V97L2 57L42 17V43H50Q80 43 80 86V170Z';
        set('leftBtn', line(100, 170, L)); set('rightBtn', `<svg viewBox="0 0 100 170"><path transform="translate(100 0) scale(-1 1)" d="${L}"/></svg>`);
        set('jumpBtn', line(100, 170, 'M41 170V74H20L50 0L80 74H59V170Z')); set('skillBtn', line(100, 170, 'M41 0V96H20L50 170L80 96H59V0Z'));
    } else {
        set('leftBtn', line(30, 54, 'M27 3L4 27L27 51')); set('rightBtn', line(30, 54, 'M3 3L26 27L3 51'));
        set('jumpBtn', line(54, 30, 'M3 27L27 4L51 27')); set('skillBtn', line(54, 30, 'M3 3L27 26L51 3'));
    }
})();

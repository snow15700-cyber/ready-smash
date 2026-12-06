// 09시 재디자인 5단계: 창·버튼 글의 이모지 → 단색 선 아이콘 (광장과 같은 src/emojiIcons.js, commute/redesign.md 6장)
//  · 묶음 파일 js/lib/emoji-icons.js = `npm run until09-icons` 로 만듦 (src/emojiIcons.js를 고치면 다시)
//  · 말풍선(반려동물·김부장 잔소리)·게임 중 시계는 그대로 — 지켜보지 않음
(function () {
    if (!document.documentElement.classList.contains('ui-g') || !window.EmojiIcons) return;
    const ids = ['lobbyScreen', 'toastMsg', 'endScreen', 'timeBanner',
        'rankModal', 'newsModal', 'noticeModal', 'tieModal', 'nickModal', 'adoptModal', 'gachaModal'];
    ids.forEach(id => { const el = document.getElementById(id); if (el) EmojiIcons.watchIcons(el); });
})();

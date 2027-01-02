// 🎨 시리즈 칭호 색 (docs/dev/cosmetics-series.md 6장): 글자색만으로 시리즈를 구분. ★ 두 색 · ★★ 세 색 · ★★★ 세 색 + 번짐 + 지나가는 빛
// 이름표(quietTag.js)와 창 속 칭호(ui/state.js pillHtml)가 같이 씀. 색은 왼쪽 → 오른쪽, 어두운 밤·눈밭 어디서나 읽히게 밝은 색만
export const SERIES_COLORS = {
  winter: { c: [['#f2fdff', '#7fd6ff'], ['#ffffff', '#86dcff', '#5ea4ff'], ['#d9fbff', '#5fd0ff', '#8f9dff']], glow: '#3fb4ff' },
  triangle: { c: [['#f1e6ff', '#b793ff'], ['#ffffff', '#c49bff', '#8f6bff'], ['#e6c8ff', '#a66bff', '#ff8bf0']], glow: '#8d4dff' },
  samurai: { c: [['#ffe3dc', '#ff6b6b'], ['#ffffff', '#ff8078', '#ff3f4e'], ['#ffc2a8', '#ff4450', '#ff7ab0']], glow: '#ff2338' },
  western: { c: [['#ffe9c4', '#f2a05a'], ['#fff0cc', '#ffab52', '#e8743a'], ['#ffdf8a', '#ff9638', '#ff6a3c']], glow: '#ff7a1c' },
  bakery: { c: [['#fffdf2', '#ffdf70'], ['#ffffff', '#ffe98c', '#ffc22e'], ['#ffffff', '#ffe45c', '#ffb300']], glow: '#ffcf2e' },
  fishing: { c: [['#e4fff8', '#5fdcc6'], ['#f0fffb', '#63e6cf', '#36c3d6'], ['#7df5dc', '#9fe8ff', '#ff9ec4']], glow: '#24cdb6' },
  neon: { c: [['#8af4ff', '#ff9be0'], ['#5df1ff', '#b39bff', '#ff62c6'], ['#3ff0ff', '#a06bff', '#ff3fb4']], glow: '#ff38b8' },
  meteor: { c: [['#dcb8ff', '#ffab78'], ['#c795ff', '#ff86a0', '#ffa95a'], ['#b070ff', '#ff5f86', '#ffc043']], glow: '#ff6a22' },
};
// 시리즈마다 ★ · ★★ · ★★★ 칭호 글자 (업적 목록 achievements.js의 칭호와 같아야 색이 입혀짐)
export const SERIES_TITLES = {
  winter: ['빙결의 계승자', '서리 왕관의 주인', '영원한 겨울의 군주'],
  triangle: ['공허의 사제', '결계의 수호자', '삼위일체 대사제'],
  samurai: ['적뢰의 검객', '칠흑의 검호', '천뢰일섬 검성'],
  western: ['황혼의 보안관', '현상금 사냥꾼', '하이눈의 전설'],
  bakery: ['동네 빵집 사장님', '미슐랭 셰프', '반숙의 신'],
  fishing: ['선착장 냥집사', '치즈 냥의 선택', '고양이 떼의 대장'],
  neon: ['사이버 라이더', '심야의 질주자', '네온 시티의 지배자'],
  meteor: ['성좌의 수호자', '운석을 두른 자', '별의 심판자'],
};
const BY_TEXT = new Map(Object.entries(SERIES_TITLES).flatMap(([k, l]) => l.map((t, i) => [t, { k, n: i + 1, c: SERIES_COLORS[k].c[i], glow: SERIES_COLORS[k].glow }])));
export const seriesTitle = (text) => BY_TEXT.get(text) || null; // { k 시리즈, n 1~3, c 색들, glow 번짐 } — 시리즈 칭호가 아니면 null

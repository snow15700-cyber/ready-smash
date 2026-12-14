// 👕 옷 세트 3칸 (🏠 내 집 1단계, docs/dev/home.md · 서버 supabase/119_outfit_sets.sql)
// 두 목록은 SQL의 pingpong__outfit_cats() · pingpong__outfit_icons()와 같게 둔다.
export const SET_SLOTS = 3;
export const SET_CATS = ['body', 'head', 'face', 'acc', 'paddle', 'ball', 'table', 'bg', 'smash'];
export const SET_ICONS = ['👕', '😎', '⭐', '🔥', '🏓', '🎣', '🎄', '💤'];
export const SET_ICON_START = ['👕', '😎', '⭐']; // 처음 저장할 때 칸마다 기본 아이콘
// 장착 정보에서 세트에 들어가는 칸만
export const lookOf = (equip) => Object.fromEntries(SET_CATS.filter((c) => typeof equip?.[c] === 'string').map((c) => [c, equip[c]]));

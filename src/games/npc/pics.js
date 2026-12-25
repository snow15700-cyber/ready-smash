// 🧭 단골 수첩 얼굴 그림 (pics/<id>.webp) — 모습을 바꾸면 node scripts/npc-pics.cjs로 다시 찍기 (vite를 --port 5199로 켜 둔 채)
export const PICS = Object.fromEntries(Object.entries(import.meta.glob('./pics/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, u]) => [k.match(/(\w+)\.webp$/)[1], u]));

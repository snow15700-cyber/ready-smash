// 뽑기 화면 시안·연습 페이지 (gacha-mock.html): 진짜 뽑기 화면(gachaShop.js)을 그대로 쓰되 코인·옷장·서버와 연결 안 됨
// 신화 컷신은 게임 안에서만 나옴 (여기서는 진홍 섬광 뒤 바로 등장)
import * as G from './gachaShop.js';
import { initAudio } from './audio.js';
import { forSale, ITEM, ITEMS } from './items.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
let want = Q.get('g') || 'random', pool = Q.get('pool') || 'char', coins = 4820;
const grade = (g) => { const r = Math.random(); return g !== 'random' ? g : r < 0.68 ? 'common' : r < 0.93 ? 'rare' : r < 0.98 ? 'legend' : 'myth'; };
function roll(g) {
  const gr = grade(g), of = (p) => ITEMS.filter((t) => t.grade === gr && forSale(t) && (!p || t.pool === p)), l = of(pool).length ? of(pool) : of();
  const it = l[Math.floor(Math.random() * l.length)], dup = Math.random() < 0.3;
  return { it, grade: gr, dup, pieces: { common: 1, rare: 3, legend: 20, myth: 60 }[gr] };
}
function draw(n) {
  const list = Array.from({ length: n }, () => roll(n === 1 ? want : 'random'));
  if (n > 1 && want !== 'random') list[3] = roll(want); else if (n > 1 && !list.some((r) => r.grade !== 'common')) list[6] = roll('rare');
  if (ITEM[Q.get('item')]) list[0] = { it: ITEM[Q.get('item')], grade: ITEM[Q.get('item')].grade, dup: false, pieces: 0 };
  coins -= n === 1 ? 100 : 900; G.playGacha(list, { used: 12, max: 60 });
}
const LAB = [['random', '실제 확률'], ['common', '일반'], ['rare', '고급'], ['legend', '전설'], ['myth', '신화']];
const lab = () => { $('lab').innerHTML = LAB.map(([k, t]) => `<button data-g="${k}" class="${want === k ? 'on' : ''}">${t}</button>`).join(''); };
$('lab').addEventListener('click', (e) => { const g = e.target.dataset.g; if (!g) return; initAudio(); want = g; lab(); draw(1); });
lab();
G.openGacha({ pool, coins: () => coins, free: () => 0, price: { 1: 100, 10: 900 }, pity: { used: 12, max: 60 }, onAgain: draw, onExit: () => location.reload(), auto: Q.get('auto') === '1', speed: Math.min(4, +Q.get('speed') || 1) });
draw(+Q.get('n') || 1);
window.__gm = G; // 점검용

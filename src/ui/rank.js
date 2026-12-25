import { ic } from '../icons.js';
import { account, bfFameAll, commuteBoard, fishDex, fishDexImport, getFishRankAll, getRanking } from '../account.js';
import { CM_COURSES, CM_COURSE_NAME } from '../games/commute/rules.js';
import { CATCH } from '../games/fishing/rules.js';
import { BIG_FISH, bfTierOfCm, fameDate, fameNames } from '../games/bigfish/fish.js';
import { playUI } from '../audio.js';
import { closeWindow, show } from './screen.js';
import { $, QUIET_M, esc, tpill } from './state.js';
import { flipList } from '../util.js';

/* ───────── 랭킹 ───────── */
const RANK = {
  wins: { desc: '1v1 + 2v2 승리 합계', unit: '승', empty: '아직 이긴 사람이 없어요. 첫 1등이 되어 보세요!', join: '친구와 경기에서 이겨 보세요!' },
  rally: { desc: '혼자 하기(AI 상대) 최장 랠리', unit: '회', empty: '아직 기록이 없어요. 혼자 하기로 첫 기록을 세워 보세요!', join: '혼자 하기로 기록을 세워 보세요!' },
  // 낚시 월척 (80_rank_all_catches.sql): 잡은 물고기 한 마리 = 한 칸(한 사람이 여러 칸, 사용자 요청 12/8), 위 100칸. 이번 주(월요일마다 새로) / 역대
  fish: { desc: '', unit: 'cm', empty: '아직 낚은 사람이 없어요. 바다 선착장에서 첫 월척을!', join: '바다 선착장에서 낚시해 보세요!' },
  // 🚗 09시까지 출근하세요 (54_commute_rank.sql, commute.md 6장 2-4): 코스마다 👑 명예의 전당(60초 클리어 · 무한모드 기록 순) / 😭 아깝게 놓친 TOP 10
  // 🐋 다 같이 대어잡이 📏 크기 명예의 전당 (74_bigfish_fame.sql, bigfish.md 8-6): 들고 돌아온 물고기 한 마리 = 한 칸, 같이 탄 사람 이름 모두, 위 100칸(80)
  bf: { desc: '🐋 다 같이 대어잡이 — 선착장에 들고 돌아온 물고기 크기 순', unit: 'cm', empty: '아직 들고 돌아온 물고기가 없어요. 첫 번째 이름을 올려 보세요!', join: '친구와 배를 타고 들고 돌아와 보세요!' },
  cm: { desc: '', unit: '초', empty: '아직 기록이 없어요. 광장 🚗 주차장에서 첫 기록을!', join: '광장 🚗 주차장에서 달려 보세요!' },
};
let cmCourse = 'morning', cmKind = 'fame';
// 09시 줄 → 랭킹 줄 모양 { rank, nick, who(이름 html), title, title_x, value, me, sub }
// 이름: 탁구 계정 줄은 탁구 닉네임, 옛 09시 줄은 '닉네임#태그' (사용자 확정 11/29) · 명예의 전당은 남긴 이름이 크게
const cmDate = (iso) => { const d = new Date(iso); return iso ? `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}` : ''; };
const cmWho = (r) => `${esc(r.name)}${r.tag ? `<small class="cm-tag">#${esc(r.tag)}</small>` : ''}`;
async function cmRows() {
  const b = await commuteBoard(cmCourse);
  if (!b) return null;
  const one = (v) => (Math.floor(Number(v) * 10) / 10).toFixed(1);
  const rows = cmKind === 'fame'
    ? b.fame.map((r) => ({ rank: r.rank, nick: r.fame_name, who: esc(r.fame_name), title: r.title, title_x: r.title_x, me: r.me, value: one(r.endless_best ?? 60),
        sub: `<small>${cmWho(r)} · ${r.endless_best != null ? '♾️ ' : ''}${cmDate(r.endless_at || r.cleared_at)}</small>` }))
    : b.top.map((r) => ({ rank: r.rank, nick: r.name, who: cmWho(r), title: r.title, title_x: r.title_x, me: r.me, value: one(r.secs), sub: `<small>${cmDate(r.at)}</small>` }));
  const mine = cmKind === 'fame' ? rows.find((r) => r.me) : b.me_top && { rank: b.me_top.rank, value: one(b.me_top.secs) };
  return { rows, mine };
}
// 🐟 월척: 서버가 내 줄(me)과 내 가장 높은 순위를 알려 줌
async function fishRows() {
  const f = await getFishRankAll(fishKind);
  return f && { rows: f.rows, mine: f.me };
}
async function bfRows() {
  const f = await bfFameAll();
  if (!f) return null;
  const rows = f.rows.map((r) => {
    const tier = bfTierOfCm(r.act - 1, r.cm);
    return { rank: r.rank, nick: r.names[0] || '?', who: fameNames(r, esc), me: r.me, value: r.cm,
      sub: `<small>${BIG_FISH[r.act - 1]?.title || '🐟'}${tier ? ` ${tier.icon}${tier.label}` : ''} · ${r.act}막 · ${fameDate(r.at)}</small>` };
  });
  return { rows, mine: f.me && { rank: f.me.rank, value: f.me.cm } };
}
let fishKind = 'week';
let rankKind = 'wins';
let rankReq = 0;
let lastListKind = '';
async function showRank(kind = rankKind) {
  rankKind = kind;
  for (const k of ['wins', 'rally', 'fish', 'bf', 'cm']) $(`rank-tab-${k}`).classList.toggle('on', k === kind);
  $('rank-desc').textContent = RANK[kind].desc;
  if (kind === 'fish') { // 이번 주 / 역대 고르기
    $('rank-desc').innerHTML = ['week', 'all'].map((k) => `<button class="rank-sub${k === fishKind ? ' on' : ''}" data-fk="${k}">${k === 'week' ? '이번 주 월척 (월요일마다 새로)' : '역대 월척'}</button>`).join(' ')
      + ' <button class="rank-sub" data-dex="1">📖 내 도감</button>'; // 도감도 명예의 전당에서 (낚시 12장 ④)
  }
  if (kind === 'cm') { // 코스 고르기 + 명예의 전당 / TOP 10
    $('rank-desc').innerHTML = `<span class="cm-row">${CM_COURSES.map((c) => `<button class="rank-sub${c === cmCourse ? ' on' : ''}" data-cc="${c}">${CM_COURSE_NAME[c]}</button>`).join(' ')}</span>`
      + `<span class="cm-row">${[['fame', '👑 명예의 전당'], ['top', '😭 아깝게 놓친 TOP 10']].map(([k, t]) => `<button class="rank-sub${k === cmKind ? ' on' : ''}" data-ck="${k}">${t}</button>`).join(' ')}</span>`
      + `<small class="cm-hint">${cmKind === 'fame' ? '60초를 버티면 이름을 남겨요 · ♾️ 무한모드 기록 순' : '60초 직전까지 버틴 기록 (일반 모드)'}</small>`;
  }
  const list = $('rank-list'), podium = $('rank-podium'), meBar = $('rank-me');
  const sameKind = kind === lastListKind && !!list.querySelector('li[data-rk]');
  if (!sameKind) {
    podium.innerHTML = '';
    meBar.innerHTML = '';
    list.innerHTML = Array.from({ length: 4 }, (_, i) => `<li class="msg-row" aria-hidden="true" style="padding:10px 12px;gap:10px"><span class="skel" style="width:28px;height:20px"></span><span class="skel" style="width:32px;height:32px;border-radius:50%"></span><span class="skel" style="flex:1;height:16px;opacity:${(1 - i * 0.16).toFixed(2)}"></span><span class="skel" style="width:52px;height:18px"></span></li>`).join('');
  }
  show('rank');
  const req = ++rankReq;
  const srvMe = kind === 'cm' || kind === 'bf' || kind === 'fish'; // 서버가 내 줄·내 순위를 알려 주는 것(09시·대어·월척)
  const cm = kind === 'cm' ? await cmRows() : kind === 'bf' ? await bfRows() : kind === 'fish' ? await fishRows() : null;
  const rows = srvMe ? cm?.rows : await getRanking(kind);
  if (req !== rankReq) return; // 그 사이 탭을 바꿨으면 버림
  if (!rows) { lastListKind = ''; list.innerHTML = '<li class="msg-row">랭킹을 불러오지 못했어요 (인터넷 연결 확인)</li>'; return; }
  const myNick = account.loggedIn ? account.nick : null;
  const isMe = (r) => (srvMe ? !!r.me : r.nick === myNick); // 09시·대어·월척은 서버가 알려 줌 (옛 줄은 닉네임이 같아도 내 것이 아님)
  const who = (r) => r.who ?? esc(r.nick);
  const unit = RANK[kind].unit;
  const MEDAL = ['', '<i class="mdl m1">1</i>', '<i class="mdl m2">2</i>', '<i class="mdl m3">3</i>']; // 금·은·동 동그라미 (새 디자인: 이모지 대신)
  const av = (nick) => `<em class="av">${esc([...nick][0] || '?')}</em>`;
  const sub = (r) => (kind === 'cm' || kind === 'bf' ? r.sub : kind === 'wins' ? `<small>1v1 ${r.w1}승 · 2v2 ${r.w2}승</small>` : kind === 'fish' ? `<small>${CATCH[r.fish]?.emoji || '🐟'} ${esc(CATCH[r.fish]?.name || '')}${r.x != null ? ` · 보통의 ${+r.x}배` : ''}${r.at ? ` · ${cmDate(r.at)}` : ''}</small>` : '');

  // 1~3등: 시상대 (가운데 1등, 왼쪽 2등, 오른쪽 3등). 비어 있으면 '?' 자리
  const top = rows.slice(0, 3);
  podium.innerHTML = [1, 0, 2].map((i) => {
    const r = top[i];
    if (!r) return `<div class="pod p${i + 1} empty"><em class="av">?</em><b>비어 있어요</b><div class="block">${i + 1}</div></div>`;
    const me = isMe(r) ? ' me' : '';
    return `<div class="pod p${i + 1}${me}"><span class="medal">${MEDAL[r.rank] || r.rank}</span>${av(r.nick)}`
      + `${tpill(r.title, r.title_x)}<b>${who(r)}</b><span class="val">${r.value}<small>${unit}</small></span>${sub(r)}<div class="block">${r.rank}</div></div>`;
  }).join('');
  podium.classList.toggle('hidden', !rows.length);

  // 4등부터: 목록 (같은 탭 갱신이면 FLIP으로 순위 이동)
  const rest = rows.slice(3);
  const seen = new Map();
  const keyFor = (r) => { const base = r.nick || '?'; const c = (seen.get(base) || 0) + 1; seen.set(base, c); return `${base}#${c}`; };
  const writeList = () => {
    if (!rows.length) list.innerHTML = `<li class="msg-row">${RANK[kind].empty}</li>`;
    else list.innerHTML = rest.map((r) => `<li class="${isMe(r) ? 'me' : ''}" data-rk="${esc(keyFor(r))}"><span class="no">${MEDAL[r.rank] || r.rank}</span>${av(r.nick)}`
      + `<span class="who">${tpill(r.title, r.title_x)}${who(r)}${sub(r)}</span><span class="val">${r.value}<small>${unit}</small></span></li>`).join('');
  };
  if (sameKind) flipList(list, 'li[data-rk]', (el) => el.dataset.rk, writeList);
  else writeList();
  lastListKind = rows.length ? kind : '';

  if (QUIET_M && !sameKind) document.querySelector('.rank-panel').scrollTop = 0; // 📱 1등부터 한 줄로 이어 밀어 보기 (내 순위는 맨 아래에 늘 보임)
  // 내 줄이 목록 아래쪽에 있으면 보이게 스크롤 (여러 칸이면 가장 높은 것)
  if (!sameKind) {
    list.scrollTop = 0;
    const myRow = list.querySelector('li.me');
    if (myRow) list.scrollTop = Math.max(0, myRow.offsetTop - list.clientHeight / 2 + myRow.offsetHeight / 2);
  }

  // 맨 아래: 내 순위
  const mine = srvMe ? account.loggedIn && cm.mine : myNick && rows.find((r) => r.nick === myNick);
  if (!account.loggedIn) meBar.innerHTML = `${ic('user')} 로그인하면 랭킹에 이름을 올릴 수 있어요`;
  else if (mine) meBar.innerHTML = `<span>내 순위</span><b>${mine.rank}위</b><span class="val">${mine.value}${unit}</span>`;
  else meBar.innerHTML = `<span>아직 순위에 없어요</span><span class="hint">${RANK[kind].join}</span>`;
}
export function openRank(kind = 'wins', opts = null) {
  if (opts?.fishKind) fishKind = opts.fishKind;
  if (opts?.cmCourse) cmCourse = opts.cmCourse;
  if (opts?.cmKind) cmKind = opts.cmKind;
  return showRank(kind);
}
$('rank-tab-wins').addEventListener('click', () => { playUI('click'); showRank('wins'); });
$('rank-tab-rally').addEventListener('click', () => { playUI('click'); showRank('rally'); });
$('rank-tab-fish').addEventListener('click', () => { playUI('click'); showRank('fish'); });
$('rank-tab-cm').addEventListener('click', () => { playUI('click'); showRank('cm'); });
$('rank-tab-bf').addEventListener('click', () => { playUI('click'); showRank('bf'); });
$('rank-desc').addEventListener('click', (e) => {
  if (e.target.closest('[data-dex]')) { playUI('click'); openFishDex(); return; }
  const c = e.target.closest('[data-cc],[data-ck]');
  if (c) { playUI('click'); if (c.dataset.cc) cmCourse = c.dataset.cc; if (c.dataset.ck) cmKind = c.dataset.ck; showRank('cm'); return; }
  const b = e.target.closest('[data-fk]'); if (!b) return; playUI('click'); fishKind = b.dataset.fk; showRank('fish'); });
// 📖 낚시 도감 (서버 기록 + 어종별 기록 1명). 손님이면 이 브라우저 기록
async function openFishDex() {
  const dex = await import('../games/fishing/dex.js');
  if (account.loggedIn) dex.useServerDex(fishDex, fishDexImport); // 받아 오는 동안엔 '불러오는 중…' (이 브라우저 기록은 안 보임)
  dex.openDex();
}
$('btn-rank-back').addEventListener('click', () => { playUI('click'); closeWindow(); });

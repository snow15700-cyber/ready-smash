// 앱 아이콘 시안 4개 → a~d.svg + 비교판 sheet.png (node docs/dev/ref/icon/gen.cjs)
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const { bat } = { bat: fs.readFileSync(path.join(__dirname, '../../../../src/ui/quietIcons.js'), 'utf8').match(/bat: \['[^']+', '([^']+)'/)[1] };
const INK = '#2c2438';
const defs = (k) => `<defs>
<linearGradient id="${k}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3d6b"/><stop offset="1" stop-color="#241c36"/></linearGradient>
<linearGradient id="${k}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf0d6"/><stop offset="1" stop-color="#dcc498"/></linearGradient>
<linearGradient id="${k}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd48a"/><stop offset="1" stop-color="#f59a4a"/></linearGradient>
<radialGradient id="${k}b" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f4f0f2"/><stop offset="1" stop-color="#bfb6cf"/></radialGradient>
<linearGradient id="${k}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ee4a3c"/><stop offset="1" stop-color="#c22a2c"/></linearGradient></defs>`;
const svg = (k, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs(k)}${body}</svg>`;
// 얼굴(탁구공 머리): 반지름 100 기준, 가운데 0,0
const ball = (k) => `<circle r="100" fill="url(#${k}b)"/>`;
const smile = `<g fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"><path d="M-57 14q17-26 34 0M23 14q17-26 34 0"/></g><path d="M-21 32h42q0 32-21 32t-21-32z" fill="${INK}"/><path d="M-12 55q12-12 24 0-5 9-12 9t-12-9z" fill="#ee6a5c"/><g fill="#f58f86" opacity=".6"><ellipse cx="-66" cy="36" rx="14" ry="9"/><ellipse cx="66" cy="36" rx="14" ry="9"/></g>`;
const wink = `<path d="M23 16q17-24 34 0" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><ellipse cx="-39" cy="8" rx="13" ry="18" fill="${INK}"/><circle cx="-34" cy="1" r="5" fill="#fff"/><path d="M-19 38q19 22 40-3" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><g fill="#f58f86" opacity=".6"><ellipse cx="-66" cy="36" rx="14" ry="9"/><ellipse cx="66" cy="36" rx="14" ry="9"/></g>`;
const band = (k) => `<path d="M-93-37Q0-6 93-37L77-64Q0-38-77-64z" fill="url(#${k}r)"/><path d="M-88-44Q0-15 88-44" fill="none" stroke="#fff" stroke-width="6" opacity=".9"/>`;
const knot = (k) => `<g fill="url(#${k}r)"><path d="M84-52l52-26 6 28z"/><path d="M84-48l48 14-14 24z"/><circle cx="87" cy="-49" r="13"/></g>`;
const at = (x, y, s, b, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${b}</g>`;
// 탁구채: 판 가운데 0,0, 손잡이 아래로
const pad = (k) => `<path d="M-19 78h38l7 100q0 12-12 12h-28q-12 0-12-12z" fill="#e2a868"/><path d="M-5 84h10l3 104h-16z" fill="#fbd9a0"/><path d="M-48 78H48Q24 92 20 122h-40Q-24 92-48 78z" fill="#e2a868"/><path d="M0-108c60 0 98 42 98 98 0 44-24 78-52 92H-46C-74 68-98 34-98-10c0-56 38-98 98-98z" fill="url(#${k}r)"/><path d="M-70-34q12-40 52-50" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".35"/>`;
const hand = (k) => `<circle r="46" fill="url(#${k}b)"/><g fill="none" stroke="#a79dbb" stroke-width="6" stroke-linecap="round"><path d="M-42-10q20 9 40 0M-44 10q20 9 40 0"/></g>`;
const out = {
  a: svg('a', `<rect width="512" height="512" fill="url(#an)"/>${at(246, 272, 1.72, knot('a') + ball('a') + smile + band('a'))}`),
  b: svg('b', `<rect width="512" height="512" fill="url(#bo)"/>${at(200, 236, 1.42, ball('b') + smile + band('b'), -6)}${at(388, 262, .92, pad('b') + at(0, 150, 1.12, hand('b')), 16)}`),
  c: svg('c', `<rect width="512" height="512" fill="url(#cn)"/><g fill="none" stroke="#ffd48a" stroke-linecap="round" stroke-width="15"><path d="M96 124L150 168M62 218l64 14M176 66l28 58"/></g>${at(268, 262, 1.6, pad('c'), 38)}${at(296, 226, 1.02, ball('c') + wink)}`),
  d: svg('d', `<rect width="512" height="512" fill="url(#dn)"/><circle cx="256" cy="256" r="204" fill="#e9d6b0"/><circle cx="256" cy="256" r="194" fill="${INK}"/><circle cx="256" cy="256" r="181" fill="url(#dc)"/><svg x="116" y="112" width="280" height="280" viewBox="0 0 512 512"><path d="${bat}" fill="#3a2c3f"/></svg>${at(326, 326, .62, `<circle r="112" fill="#e6d3ab"/>` + ball('d') + smile + band('d'))}`),
};
const names = { a: 'A 탁구공 얼굴', b: 'B 얼굴 + 떠 있는 손', c: 'C 스매시 순간', d: 'D 보내 준 그림 + 얼굴' };
for (const k in out) fs.writeFileSync(path.join(__dirname, k + '.svg'), out[k]);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1180, height: 470 }, deviceScaleFactor: 2 });
  const im = (k, s, r) => `<div style="width:${s}px;height:${s}px;border-radius:${r}px;overflow:hidden;flex:none">${out[k]}</div>`;
  await p.setContent(`<style>body{margin:0;background:#eceaf0;font:600 19px "Noto Sans CJK KR","Noto Sans KR",sans-serif;color:#2c2438;display:flex;gap:28px;padding:34px;box-sizing:border-box;justify-content:center}svg{display:block}.r{display:flex;gap:18px;align-items:center;justify-content:center;margin-top:24px}.n{margin:16px 0 0;text-align:center}</style>` + Object.keys(out).map((k) => `<div>${im(k, 250, 56)}<div class="n">${names[k]}</div><div class="r">${im(k, 64, 15)}${im(k, 32, 7)}${im(k, 16, 3)}</div></div>`).join(''));
  await p.screenshot({ path: path.join(__dirname, 'sheet.png') }); await b.close();
})();

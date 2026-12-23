// 💬 신화 스매시 컷신 대사 자막 (12/15 사용자 대사·Claude 추천 방식 확정, smash-legend.md)
// 컷신(약 3.2초) 안에서만 화면 위쪽 자막으로 한 글자씩 빠르게. 짧은 버전·마무리 장면에는 없음(받는 사람이 공을 봐야 함).
// '…'가 있으면 앞부분 = 작게 속삭이듯(0.35~1.55초), 뒷부분 = 크게 외치듯(1.6초~끝 0.3초 전). 없으면 한 줄을 크게.
// 보기만 다름: 판정·시간은 그대로 (smashCut.js가 frame마다 부름). 목소리는 없음.
export const CUT_LINES = {
  winter: '숨결마저 백색의 침묵 속에 잠들어라… 시간마저 얼어붙는 영겁의 동토!',
  samurai: '네 녀석이 벤 줄도 모른 채 운명은 이미 갈라졌다… 인과를 베어 가르는 칠흑의 발도.',
  western: '속죄할 시간은 끝났다. 방아쇠가 당겨지는 순간, 너의 죄를 심판하리니… 황혼의 지평선을 꿰뚫는 단죄의 탄환!',
  bakery: '황금빛 태양핵을 터뜨리는 작열의 철판!',
  fishing: '토스 앤 스파이크 - !',
  neon: '마천루의 네온을 찢는 불가역의 지옥철!',
  meteor: '신들이여, 이 땅의 오만을 내려다보라. 멸망의 궤적이 지금 이곳에 새겨지리니… 천공의 옥좌에서 내려꽂히는 종말의 성흔!',
  triangle: '빛과 어둠, 그리고 공허가 교차하는 곳… 감히 신의 영역을 넘보지 마라. 만물을 삼각의 심연에 봉인하는 절대 성역!',
  blackout: '불 좀 꺼줄래, 내 공 좀 보게.',
  incursion: ['끝이 다가오는군....', '질서는 붕괴 끝에 완성되는 법....', '모든 세계의 끝은 하나뿐이다'],
  prism: '어둠 속에 숨은 죄악이여, 단 한 줄기의 직선 아래 재가 되어 사라져라… 모든 어둠을 소각하는 단죄의 안광!',
};
// 대사 색 (띠 색과 맞춤): [글자 빛, 테두리]
const GLOW = {
  winter: '#4ee0ff', samurai: '#ff3a4e', western: '#ffb347', bakery: '#ffcf3a',
  fishing: '#38d2e8', neon: '#ff38b8', meteor: '#b04cff', triangle: '#c07bff',
  blackout: '#ff2448', incursion: '#00ff7f', prism: '#ffd84d',
};
// 시간표 (컷신 시작부터 초): 앞부분 [나타남, 다 씀, 사라짐] · 뒷부분 [나타남, 다 씀] · 끝 = D - 0.3
const T1 = [0.35, 1.15, 1.55], T2 = [1.6, 2.3];
// 위로 더 올리는 컷신 (12/15 사용자: 별의 심판·결계 장면을 가림) → 위 검은 띠(8.5vh) 안에, 큰 줄은 작은 줄 자리로 올라감
const UP = { meteor: true, triangle: true, prism: true };
// 상단 레터박스 단독 표시(무대~애니 컷인 동안 또렷하게): [나타남, 다 씀, 사라짐 시작, 완전 사라짐]
const MID = {
  blackout: [0.18, 0.58, 1.48, 1.64],
  incursion: [0.18, 0.72, 1.48, 1.64],
};

const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));

export function createCutLine() {
  let el = null, cur = null;
  function make() {
    if (el || typeof document === 'undefined') return el;
    el = document.createElement('div');
    el.id = 'smash-line';
    // 위 영화 띠(9.5vh) 바로 아래 (필살기 띠는 화면 아래쪽 62~87%라 피함) · 옷장 창·컷신 2D보다 위
    el.style.cssText = 'position:fixed;left:4vw;right:4vw;top:11.5vh;pointer-events:none;z-index:60;display:none;text-align:center;font-family:"Black Han Sans",Jua,sans-serif;word-break:keep-all;line-height:1.25;padding:1.2vh 2vw;background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,.5),rgba(0,0,0,.28) 45%,rgba(0,0,0,0) 72%);';
    el.innerHTML = '<div class="a" style="font-size:min(2.7vh,4.2vw);color:#f2f2f2;letter-spacing:.04em;"></div><div class="b" style="font-size:min(4.4vh,6.4vw);color:#fff;letter-spacing:.03em;margin-top:.5vh;"></div>';
    el.a = el.querySelector('.a'); el.b = el.querySelector('.b');
    document.body.appendChild(el);
    return el;
  }
  return {
    start(kind) {
      const raw = CUT_LINES[kind];
      const line = Array.isArray(raw) ? raw[Math.floor(Math.random() * raw.length)] : raw;
      if (!line || !make()) { cur = null; return; }
      const i = line.indexOf('…');
      const a = i < 0 ? '' : line.slice(0, i + 1).trim(), b = i < 0 ? line : line.slice(i + 1).trim();
      const mid = MID[kind] || null;
      cur = { a: Array.from(a), b: Array.from(b), na: -1, nb: -1, up: !!UP[kind], mid };
      el.style.top = mid ? '5.2vh' : cur.up ? '.6vh' : '11.5vh';
      el.style.padding = cur.up ? '.4vh 2vw' : mid ? '.6vh 2.4vw' : '1vh 2.4vw';
      el.style.transform = mid ? 'translateY(-50%)' : '';
      el.style.background = mid ? 'linear-gradient(90deg,transparent 10%,rgba(0,0,0,.92) 26%,rgba(0,0,0,.92) 74%,transparent 90%)' : 'radial-gradient(ellipse at 50% 50%,rgba(0,0,0,.5),rgba(0,0,0,.28) 45%,rgba(0,0,0,0) 72%)';
      el.a.style.display = mid ? 'none' : '';
      el.b.style.fontSize = mid ? 'min(4.7vh,6.6vw)' : cur.up ? 'min(4.4vh,2.6vw)' : 'min(4.4vh,6.4vw)'; // 띠 안 한 줄에 (긴 대사도)
      el.b.style.letterSpacing = mid ? '.06em' : '.03em';
      el.b.style.whiteSpace = cur.up ? 'nowrap' : '';
      const g = GLOW[kind] || '#fff';
      el.a.style.textShadow = `0 0 .5vh #000, 0 0 1.4vh ${g}aa`;
      el.b.style.textShadow = mid
        ? `.3vh .3vh 0 ${g}, -.2vh -.2vh 0 #000, .2vh -.2vh 0 #000, -.2vh .2vh 0 #000, 0 0 1.6vh ${g}cc`
        : `0 0 .25vh #000, 0 0 .25vh #000, 0 0 1.8vh ${g}, 0 0 4vh ${g}88`;
      el.a.textContent = ''; el.b.textContent = '';
      el.style.display = 'block';
    },
    frame(e, D) {
      if (!cur || !el) return;
      const c = cur, end = D - 0.3;
      if (c.mid) {
        const [m0, m1, m2, m3] = c.mid;
        const nb = Math.round(c.b.length * lin(e, m0, m1));
        if (nb !== c.nb) { c.nb = nb; el.b.textContent = c.b.slice(0, nb).join(''); }
        el.b.style.transform = `scale(${(0.98 + 0.02 * lin(e, m0, m0 + 0.25)).toFixed(3)})`;
        el.style.opacity = e < m0 ? '0' : String(Math.min(lin(e, m0, m0 + 0.1), 1 - lin(e, m2, m3)));
        return;
      }
      // 한 줄짜리는 앞부분 자리에서 크게 시작
      const b0 = c.a.length ? T2[0] : 0.5, b1 = c.a.length ? T2[1] : 1.3;
      const na = Math.round(c.a.length * lin(e, T1[0], T1[1])), nb = Math.round(c.b.length * lin(e, b0, b1));
      if (na !== c.na) { c.na = na; el.a.textContent = c.a.slice(0, na).join(''); }
      if (nb !== c.nb) { c.nb = nb; el.b.textContent = c.b.slice(0, nb).join(''); }
      el.a.style.opacity = String(1 - lin(e, T1[2], T1[2] + 0.2));
      if (c.up) el.a.style.display = c.a.length && e < b0 ? '' : 'none';
      const pop = lin(e, b0, b0 + 0.12); // 뒷부분이 나올 때 살짝 커졌다 돌아옴
      el.b.style.transform = `scale(${1 + (1 - pop) * 0.12})`;
      el.style.opacity = String(1 - lin(e, end - 0.15, end));
    },
    stop() { cur = null; if (el) el.style.display = 'none'; },
  };
}

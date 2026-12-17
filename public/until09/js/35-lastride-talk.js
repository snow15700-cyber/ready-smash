/* 35-lastride-talk.js — '마지막 퇴근길' 이야기 화면 (12/17, 1단계)
   34번 시간표를 받아 t초 모습을 그림: 영화 자막 · 📞 통화 칩 · 재난 문자 · 표지판 · 내비 · 문자(휴대폰) · 쪽지
   · [💬 사랑해] 버튼 · 갈림길 고르기 · 하얀 화면 · 아빠 문자 잠금 화면 · 마지막 카드.
   가볍게: DOM은 처음 한 번 만들고, 글이 바뀔 때만 고침(매 프레임 새로 만들지 않음).
   쓰는 법: const talk = makeLastrideTalk(document.body, { onChoice(key, t), onFork(route) });
            talk.setTimeline(buildLastrideTimeline(...)); talk.render(t, { route, picks, signal }) → { scene }
            picks = { mom, fear, send } (null = 아직 안 고름 → 버튼 보임)
   효과음: const sfx = makeLastrideSfx(audioContext); sfx.play('ring')
   docs/dev/commute/lastride.md 4장 */
(function () {
const WHO = {
    me: { tag: '나', cls: 'me' }, mom: { tag: '엄마', cls: 'mom' }, dad: { tag: '아빠', cls: 'dad' },
    him: { tag: '그 사람', cls: 'him' }, dj: { tag: '📻', cls: 'dj' }, dir: { tag: '', cls: 'dir' }, mem: { tag: '아빠', cls: 'mem' },
};
const CALL_NAME = { mom: '엄마', him: '그 사람', daughter: '딸' };
const CSS = `
#lrt{position:fixed;inset:0;pointer-events:none;z-index:30;font-family:"Pretendard Variable",Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
#lrt .fade{transition:opacity .45s ease,transform .45s ease}
#lrt .off{opacity:0;transform:translateY(6px)}
.lrt-sub{position:absolute;left:50%;bottom:19%;transform:translateX(-50%);max-width:min(720px,92vw);text-align:center;font-size:clamp(16px,2.1vw,21px);font-weight:600;line-height:1.5;letter-spacing:-.01em;text-shadow:0 1px 3px rgba(0,0,0,.9),0 0 18px rgba(0,0,0,.65);word-break:keep-all}
.lrt-sub.off{transform:translateX(-50%) translateY(6px)}
.lrt-sub .tag{display:inline-block;margin-right:.5em;padding:1px 8px;border-radius:9px;font-size:.66em;font-weight:800;vertical-align:.16em;background:rgba(0,0,0,.45);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);text-shadow:none}
.lrt-sub.me .tag{color:#e6ebf5}.lrt-sub.me{color:#f4f6fb}
.lrt-sub.mom .tag{color:#ffb79c}.lrt-sub.dad .tag{color:#a9c9ff}.lrt-sub.him .tag{color:#ffd58a}
.lrt-sub.dj{color:#d6eadf;font-weight:500}.lrt-sub.dj .tag{color:#b8e0c8;background:none;box-shadow:none;padding:0 2px}
.lrt-sub.dir{color:rgba(210,220,236,.78);font-weight:500;font-style:italic;font-size:clamp(14px,1.7vw,17px)}
.lrt-sub.mem{color:rgba(190,200,220,.62);font-style:italic}.lrt-sub.mem .tag{color:rgba(169,201,255,.7)}
.lrt-chip{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(10,14,22,.62);box-shadow:0 4px 14px rgba(0,0,0,.3),inset 0 0 0 1px rgba(255,255,255,.2);font-size:13.5px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.lrt-chip.off{transform:translateX(-50%) translateY(-6px)}
.lrt-chip .ic{font-size:15px}.lrt-chip .sub{font-weight:600;color:rgba(255,255,255,.6);font-size:12px}
.lrt-chip.ring .ic{animation:lrtRing .5s ease-in-out infinite}
.lrt-chip.bad{color:#ffb3b3}.lrt-chip.radio{color:#cfe6d8;font-weight:600}
.lrt-bars{display:inline-flex;gap:2px;align-items:flex-end;height:12px}.lrt-bars i{width:3px;border-radius:1px;background:rgba(255,255,255,.22)}
.lrt-bars i.on{background:#fff}.lrt-bars i:nth-child(1){height:4px}.lrt-bars i:nth-child(2){height:6.5px}.lrt-bars i:nth-child(3){height:9px}.lrt-bars i:nth-child(4){height:12px}
@keyframes lrtRing{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(14deg)}}
.lrt-notice{position:absolute;left:50%;top:64px;transform:translateX(-50%);width:min(440px,90vw);padding:12px 14px;border-radius:16px;background:rgba(28,30,38,.9);box-shadow:0 10px 30px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.14);font-size:14px;line-height:1.5}
.lrt-notice.off{transform:translateX(-50%) translateY(-10px)}
.lrt-notice b{display:block;font-size:11.5px;color:#ff8f8f;letter-spacing:.04em;margin-bottom:3px}
.lrt-sign{position:absolute;left:50%;top:15%;transform:translateX(-50%);padding:10px 16px 11px;border-radius:9px;background:#1f6b45;box-shadow:0 0 0 3px #e9f2ec inset,0 10px 26px rgba(0,0,0,.45);font-size:15px;font-weight:800;text-align:center;line-height:1.55;white-space:nowrap}
.lrt-sign.off{transform:translateX(-50%) translateY(-8px)}
.lrt-sign .rows{display:flex;gap:16px;font-size:13px;font-weight:700;margin-top:3px}.lrt-sign .rows span{opacity:.92}
.lrt-nav{position:absolute;left:16px;bottom:31%;max-width:min(300px,60vw);padding:9px 12px;border-radius:12px;background:rgba(14,30,48,.82);box-shadow:inset 0 0 0 1px rgba(120,190,255,.35);font-size:13px;font-weight:700;color:#cfe8ff}
.lrt-note{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%) rotate(-2deg);padding:18px 20px;min-width:200px;background:#f4ecd6;color:#3b3226;border-radius:3px;box-shadow:0 12px 30px rgba(0,0,0,.55);font-size:17px;line-height:1.6;white-space:pre-line;font-weight:600}
.lrt-note.off{transform:translate(-50%,-50%) rotate(-2deg) translateY(8px)}
.lrt-choice{position:absolute;left:50%;bottom:30%;transform:translateX(-50%);pointer-events:auto;border:0;cursor:pointer;display:flex;align-items:center;gap:10px;padding:11px 22px 11px 14px;border-radius:999px;background:rgba(255,236,226,.14);color:#fff;font:inherit;font-size:18px;font-weight:800;box-shadow:0 0 0 1.5px rgba(255,190,160,.75) inset,0 0 26px rgba(255,150,110,.35)}
.lrt-choice.off{transform:translateX(-50%) translateY(8px);pointer-events:none}
.lrt-choice svg{width:30px;height:30px;transform:rotate(-90deg)}.lrt-choice circle{fill:none;stroke-width:3}
.lrt-choice .k{font-size:11px;font-weight:700;color:rgba(255,255,255,.55);margin-left:4px}
.lrt-fork{position:absolute;left:50%;top:26%;transform:translateX(-50%);pointer-events:auto;display:flex;flex-direction:column;align-items:center;gap:8px}
.lrt-fork.off{pointer-events:none}
.lrt-fork .q{font-size:14px;font-weight:700;color:rgba(255,255,255,.82);text-shadow:0 1px 3px #000}
.lrt-fork .bs{display:flex;gap:8px}.lrt-fork button{border:0;cursor:pointer;padding:9px 13px;border-radius:12px;font:inherit;font-weight:800;font-size:14px;color:#fff;background:rgba(10,14,22,.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)}
.lrt-fork button.sel{background:#ff9a62;color:#20100a}
.lrt-phone{position:absolute;right:16px;top:50%;transform:translateY(-50%);width:min(250px,40vw);border-radius:22px;padding:10px 10px 12px;background:rgba(12,16,24,.78);box-shadow:0 14px 36px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.16)}
.lrt-phone.off{transform:translateY(-50%) translateX(10px)}
.lrt-phone .hd{display:flex;align-items:center;justify-content:space-between;padding:2px 6px 8px;font-size:13px;font-weight:800;border-bottom:1px solid rgba(255,255,255,.1);margin-bottom:8px}
.lrt-phone .ms{display:flex;flex-direction:column;gap:6px;min-height:40px}
.lrt-phone .m{max-width:84%;padding:7px 10px;border-radius:14px;font-size:13.5px;line-height:1.42;word-break:keep-all;animation:lrtIn .35s ease}
.lrt-phone .m.them{align-self:flex-start;background:rgba(255,255,255,.14);border-bottom-left-radius:4px}
.lrt-phone .m.mine{align-self:flex-end;background:#ffb27a;color:#2a1408;border-bottom-right-radius:4px}
.lrt-phone .st{align-self:flex-end;font-size:10.5px;font-weight:700;color:#ffd54d;margin-top:-3px}
.lrt-phone .st.fail{color:#ff8a8a}.lrt-phone .st.read{color:rgba(255,255,255,.45)}.lrt-phone .st.wait{color:rgba(255,255,255,.55)}
.lrt-phone .compose{margin-top:8px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.08);font-size:13.5px;min-height:20px}
.lrt-phone .compose .cur{display:inline-block;width:1.5px;height:14px;background:#fff;vertical-align:-2px;margin-left:1px;animation:lrtBlink 1s steps(1) infinite}
@keyframes lrtIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes lrtBlink{50%{opacity:0}}
.lrt-white{position:absolute;inset:0;background:#f4f7fb;opacity:0}
.lrt-lock{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:14vh;background:radial-gradient(120% 80% at 50% 0%,#e9eef6,#cfd8e6);color:#1d2430;transition:opacity 1.2s ease}
.lrt-lock .tm{font-size:clamp(54px,10vw,92px);font-weight:300;letter-spacing:-.03em;line-height:1}
.lrt-lock .dt{font-size:14px;font-weight:600;opacity:.6;margin:8px 0 34px}
.lrt-lock .nt{width:min(360px,86vw);padding:12px 14px;border-radius:18px;background:rgba(255,255,255,.62);box-shadow:0 6px 20px rgba(40,50,70,.15);font-size:14.5px;line-height:1.45}
.lrt-lock .nt .h{display:flex;justify-content:space-between;font-size:12px;font-weight:700;opacity:.55;margin-bottom:3px}
.lrt-card{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#05070b;font-size:clamp(20px,3vw,28px);font-weight:600;letter-spacing:-.01em;color:#f0f2f6;transition:opacity 1.6s ease}
@media (max-width:640px){.lrt-sub{bottom:24%}.lrt-phone{width:min(210px,56vw);right:8px;top:38%}.lrt-nav{bottom:36%}}
`;

function makeLastrideTalk(parent, opts) {
    opts = opts || {};
    if (!document.getElementById('lrt-css')) {
        const st = document.createElement('style'); st.id = 'lrt-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    const root = document.createElement('div'); root.id = 'lrt';
    root.innerHTML = `
      <div class="lrt-white"></div>
      <div class="lrt-chip fade off"></div>
      <div class="lrt-notice fade off"></div>
      <div class="lrt-sign fade off"></div>
      <div class="lrt-nav fade off"></div>
      <div class="lrt-note fade off"></div>
      <div class="lrt-phone fade off"><div class="hd"></div><div class="ms"></div><div class="compose" hidden></div></div>
      <div class="lrt-fork fade off"><div class="q">갈림길 — 차선을 고르세요</div><div class="bs">
        <button data-r="river">← 강변 우회로</button><button data-r="big">↑ 시내 큰길</button><button data-r="short">→ 내비 지름길</button></div></div>
      <button class="lrt-choice fade off" type="button"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" stroke="rgba(255,255,255,.18)"/><circle class="rg" cx="16" cy="16" r="13" stroke="#ffc3a6" stroke-dasharray="81.7" stroke-dashoffset="0" stroke-linecap="round"/></svg><span class="tx">💬 사랑해</span><span class="k">Enter</span></button>
      <div class="lrt-sub fade off"></div>
      <div class="lrt-lock" style="opacity:0;display:none"></div>
      <div class="lrt-card" style="opacity:0;display:none"></div>`;
    parent.appendChild(root);
    const $ = s => root.querySelector(s);
    const el = { sub: $('.lrt-sub'), chip: $('.lrt-chip'), notice: $('.lrt-notice'), sign: $('.lrt-sign'), nav: $('.lrt-nav'), note: $('.lrt-note'),
        phone: $('.lrt-phone'), hd: $('.lrt-phone .hd'), ms: $('.lrt-phone .ms'), compose: $('.lrt-phone .compose'),
        fork: $('.lrt-fork'), choice: $('.lrt-choice'), ring: $('.lrt-choice .rg'), choiceTx: $('.lrt-choice .tx'), white: $('.lrt-white'), lock: $('.lrt-lock'), card: $('.lrt-card') };
    let lastT = 0, choiceKey = null;
    el.choice.addEventListener('click', () => {
        if (!choiceKey) return;
        if (opts.onChoice) opts.onChoice(choiceKey, lastT);
        else if (choiceKey === 'mom' && opts.onLove) opts.onLove(lastT);
    });
    el.fork.querySelectorAll('button').forEach(b => b.addEventListener('click', () => opts.onFork && opts.onFork(b.dataset.r)));

    const cache = {};
    const put = (k, node, html) => { if (cache[k] !== html) { cache[k] = html; node.innerHTML = html; } };
    const show = (k, node, on) => { const v = on ? 1 : 0; if (cache['v' + k] !== v) { cache['v' + k] = v; node.classList.toggle('off', !on); } };
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    let tl = [];

    function render(t, st) {
        st = st || {}; lastT = t;
        let scene = null, line = null, call = null, notice = null, sign = null, nav = null, note = null, choice = null, fork = null,
            white = null, lock = null, card = null, type = null;
        const sms = [];
        for (const e of tl) {
            if (e.t > t) break;
            switch (e.type) {
                case 'scene': scene = e.name; break;
                case 'line': if (t < e.t + e.dur) line = e; break;
                case 'call': call = e; break;
                case 'notice': if (t < e.t + e.dur) notice = e; break;
                case 'sign': if (t < e.t + e.dur) sign = e; break;
                case 'nav': if (t < e.t + e.dur) nav = e; break;
                case 'note': if (t < e.t + e.dur) note = e; break;
                case 'choice': if (t < e.until) choice = e; break;
                case 'forkAsk': if (t < e.until) fork = e; break;
                case 'sms': sms.push(e); break;
                case 'white': white = e; break;
                case 'lock': if (t < e.until) lock = e; break;
                case 'card': if (t < e.until) card = e; break;
                case 'type': type = e; break;
            }
        }
        // 자막
        if (line) {
            const w = WHO[line.who] || WHO.dir;
            put('sub', el.sub, (w.tag ? `<span class="tag">${w.tag}</span>` : '') + esc(line.text));
            if (cache.subc !== w.cls) { cache.subc = w.cls; el.sub.className = 'lrt-sub fade ' + w.cls; cache.vsub = -1; }
        }
        show('sub', el.sub, !!line);
        // 통화 칩 (통화가 없을 때 DJ가 말하면 📻)
        let chip = '', chipCls = '';
        if (call) {
            const nm = call.label || CALL_NAME[call.who] || '';
            const age = t - call.t;
            if (call.phase === 'ring') { chip = `<span class="ic">📞</span>${nm}<span class="sub">${call.missed ? '부재중 ' + call.missed + '통 · ' : ''}전화 오는 중…</span>`; chipCls = 'ring'; }
            else if (call.phase === 'on') { chip = `<span class="ic">📞</span>${nm}<span class="sub">${mmss(age)}</span>${bars(st.signal)}`; }
            else if (age < 3.2) {
                if (call.phase === 'end') chip = `<span class="ic">📵</span>통화 종료<span class="sub">${mmss(call.secs || 0)}</span>`;
                else if (call.phase === 'drop') { chip = `<span class="ic">📵</span>통화 연결이 끊겼습니다`; chipCls = 'bad'; }
                else if (call.phase === 'fail') { chip = `<span class="ic">📵</span>${nm}<span class="sub">연결 실패</span>`; chipCls = 'bad'; }
            }
        }
        if (!chip && line && line.who === 'dj') { chip = `<span class="ic">📻</span>심야 라디오${bars(st.signal)}`; chipCls = 'radio'; }
        if (chip) { put('chip', el.chip, chip); if (cache.chipc !== chipCls) { cache.chipc = chipCls; el.chip.className = 'lrt-chip fade ' + chipCls; cache.vchip = -1; } }
        show('chip', el.chip, !!chip);
        // 재난 문자 · 표지판 · 내비 · 쪽지
        if (notice) put('notice', el.notice, `<b>⚠ 긴급재난문자 · 지금</b>${esc(notice.text.replace(/^\[긴급재난문자\]\s*/, ''))}`);
        show('notice', el.notice, !!notice);
        if (sign) put('sign', el.sign, `${esc(sign.text)}<div class="rows"><span>← 강변 우회로</span><span>↑ 시내 큰길</span><span>→ 신도시</span></div>`);
        show('sign', el.sign, !!sign);
        if (nav) put('nav', el.nav, '🧭 ' + esc(nav.text));
        show('nav', el.nav, !!nav);
        if (note) put('note', el.note, esc(note.text));
        show('note', el.note, !!note);
        // 버튼([사랑해] · [나는 무서워] · ③ [사랑해])
        const key = choice && (choice.key || 'mom');
        const picked = !choice ? true : st.picks ? st.picks[key] != null : key === 'mom' ? st.love != null : false;
        const ch = !!choice && !picked;
        choiceKey = ch ? key : null;
        if (ch) put('choiceTx', el.choiceTx, '💬 ' + esc(choice.text));
        if (ch) el.ring.setAttribute('stroke-dashoffset', (81.7 * Math.min(1, (t - choice.t) / (choice.until - choice.t))).toFixed(1));
        show('choice', el.choice, ch);
        // 갈림길 고르기(시안에서만 — 게임에선 차선으로)
        const fk = fork && opts.forkButtons;
        if (fk) el.fork.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.r === st.route));
        show('fork', el.fork, !!fk);
        // 휴대폰(문자) — 마지막 문자가 온 대화방
        renderPhone(t, sms, type);
        // 하얀 화면 · 잠금 화면 · 카드
        el.white.style.opacity = white ? Math.min(1, (t - white.t) / 1.2).toFixed(3) : '0';
        if (lock) {
            put('lock', el.lock, `<div class="tm">9:00</div><div class="dt">오후</div><div class="nt"><div class="h"><span>💬 ${esc(lock.from)}</span><span>${esc(lock.time)}</span></div>${esc(lock.text)}</div>`);
            el.lock.style.display = ''; el.lock.style.opacity = Math.min(1, (t - lock.t) / 1.2).toFixed(3);
        } else el.lock.style.display = 'none';
        if (card) {
            put('card', el.card, esc(card.text));
            el.card.style.display = ''; el.card.style.opacity = Math.min(1, (t - card.t) / 1.6).toFixed(3);
        } else el.card.style.display = 'none';
        return { scene };
    }
    function bars(n) {
        n = n == null ? 4 : n;
        return `<span class="lrt-bars">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
    }
    function renderPhone(t, sms, type) {
        if (type) {   // 에필로그: 아빠 휴대폰, 한 글자씩 쓰기
            const sent = t >= type.sentAt;
            const k = Math.max(0, Math.min(type.text.length, Math.floor((t - type.t) / ((type.sentAt - type.t - 1.5) / type.text.length))));
            put('hd', el.hd, `<span>${esc(type.to)}</span><span style="opacity:.5;font-size:11px">아빠 휴대폰</span>`);
            put('ms', el.ms, sent ? `<div class="m mine">${esc(type.text)}</div><div class="st read">${esc(type.time)} · 전송됨</div>` : '');
            el.compose.hidden = sent;
            if (!sent) put('cp', el.compose, esc(type.text.slice(0, k)) + '<span class="cur"></span>');
            show('phone', el.phone, true);
            return;
        }
        el.compose.hidden = true;
        if (!sms.length) { show('phone', el.phone, false); return; }
        const room = sms[sms.length - 1].to || 'him';
        const list = sms.filter(m => (m.to || 'him') === room).slice(-4);
        let html = '';
        for (const m of list) {
            const mine = m.from === 'me';
            html += `<div class="m ${mine ? 'mine' : 'them'}">${esc(m.text)}</div>`;
            if (mine) {
                if (m.sending) html += `<div class="st wait">◌ 전송 중…</div>`;
                else if (m.failAt != null) html += t < m.failAt ? `<div class="st wait">◌ 전송 중…</div>` : `<div class="st fail">⚠ 전송 실패</div>`;
                else if (m.readAt != null) html += t < m.readAt ? `<div class="st">1</div>` : `<div class="st read">읽음</div>`;
            }
        }
        put('hd', el.hd, `<span>${room === 'mom' ? '엄마' : '그 사람'}</span><span style="opacity:.5;font-size:11px">문자</span>`);
        put('ms', el.ms, html);
        show('phone', el.phone, true);
    }
    return {
        setTimeline(list) { tl = list; for (const k in cache) delete cache[k]; },
        render,
        get root() { return root; },
        destroy() { root.remove(); },
    };
}

// ── 효과음 (Web Audio로 직접 만듦, 파일 없음) ──
function makeLastrideSfx(ac, dest) {
    const out = ac.createGain(); out.gain.value = 0.55; out.connect(dest || ac.destination);
    const tone = (f, t0, d, type, g, f2) => {
        const o = ac.createOscillator(), a = ac.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
        a.gain.setValueAtTime(0, t0); a.gain.linearRampToValueAtTime(g || 0.2, t0 + 0.012); a.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
        o.connect(a); a.connect(out); o.start(t0); o.stop(t0 + d + 0.05);
    };
    let nbuf = null;
    const noise = (t0, d, g, ftype, f, f2) => {
        if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const c = nbuf.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
        const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = true;
        const fl = ac.createBiquadFilter(); fl.type = ftype || 'lowpass'; fl.frequency.setValueAtTime(f || 800, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + d);
        const a = ac.createGain(); a.gain.setValueAtTime(0, t0); a.gain.linearRampToValueAtTime(g, t0 + 0.02); a.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
        s.connect(fl); fl.connect(a); a.connect(out); s.start(t0); s.stop(t0 + d + 0.05);
    };
    // 시동 모터 '끼릭': 낮은 톱니파를 빠르게 떨게
    const crank = (t0, d) => {
        const o = ac.createOscillator(), a = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), lp = ac.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = 95; lfo.frequency.value = 11; lg.gain.value = 0.09;
        lp.type = 'lowpass'; lp.frequency.value = 900;
        a.gain.setValueAtTime(0, t0); a.gain.linearRampToValueAtTime(0.1, t0 + 0.05); a.gain.setValueAtTime(0.1, t0 + d - 0.1); a.gain.linearRampToValueAtTime(0, t0 + d);
        lfo.connect(lg); lg.connect(a.gain); o.connect(lp); lp.connect(a); a.connect(out);
        o.start(t0); lfo.start(t0); o.stop(t0 + d + 0.05); lfo.stop(t0 + d + 0.05);
    };
    const S = {
        buzz(t) { for (let i = 0; i < 2; i++) { tone(150, t + i * 0.55, 0.38, 'square', 0.05); noise(t + i * 0.55, 0.38, 0.05, 'lowpass', 220); } },
        switch(t) { noise(t, 0.05, 0.25, 'highpass', 2500); tone(1200, t, 0.03, 'square', 0.05); },
        crankFail(t) { crank(t, 0.75); crank(t + 1.05, 0.85); },
        crankOk(t) { crank(t, 0.5); const o = ac.createOscillator(), a = ac.createGain(), lp = ac.createBiquadFilter();
            o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t + 0.5); o.frequency.exponentialRampToValueAtTime(42, t + 1.6); lp.type = 'lowpass'; lp.frequency.value = 260;
            a.gain.setValueAtTime(0, t + 0.5); a.gain.linearRampToValueAtTime(0.22, t + 0.62); a.gain.exponentialRampToValueAtTime(0.02, t + 3.2); a.gain.linearRampToValueAtTime(0, t + 3.4);
            o.connect(lp); lp.connect(a); a.connect(out); o.start(t + 0.5); o.stop(t + 3.5); },
        ring(t) { for (let i = 0; i < 3; i++) { const b = t + i * 1.25; tone(659, b, 0.35, 'triangle', 0.16); tone(988, b + 0.18, 0.4, 'triangle', 0.13); tone(784, b + 0.4, 0.5, 'triangle', 0.12); } },
        pickup(t) { tone(880, t, 0.08, 'sine', 0.12); },
        hangup(t) { for (let i = 0; i < 3; i++) tone(480, t + i * 0.22, 0.13, 'sine', 0.12); },
        drop(t) { noise(t, 0.25, 0.12, 'bandpass', 1800); S.hangup(t + 0.25); },
        fail(t) { tone(425, t, 0.55, 'sine', 0.1); tone(425, t + 0.9, 0.55, 'sine', 0.1); },
        chime(t) { tone(1319, t, 0.25, 'sine', 0.12); tone(1760, t + 0.12, 0.35, 'sine', 0.1); },
        brake(t) { noise(t, 0.9, 0.16, 'lowpass', 1400, 200); },
    };
    return {
        play(name) { const f = S[name]; if (f && ac.state === 'running') f(ac.currentTime + 0.01); },
        set volume(v) { out.gain.value = v; },
    };
}

window.makeLastrideTalk = makeLastrideTalk;
window.makeLastrideSfx = makeLastrideSfx;
})();

'use strict';
/* ❄️ 마지막 퇴근길 — 새 놀이 방식(만드는 중, docs/dev/commute/lastride-warm.md). ?warm=1 일 때만 읽음
   1단계 = 장면 둘을 거칠게: esc 다리 탈출 · walk 눈보라 걷기 (글은 모두 임시. 3단계에서 28-lastride-script.js로 옮김)
   앞쪽 절반 LRWarmView = 보이는 것(lastride-look.js가 부름) · 뒤쪽 절반 LRWarm = 놀이(lastride-look-play.js가 부름)
   S.ct 떨어진 다리 토막 { 토막 번호: 떨어진 때 } · S.col 무너짐의 앞끝(m) · S.pits 꺼지는 차선 · S.rocks 떨어지는 얼음 · S.w 걷기 값
   ?bat=0~40 걷기에서 남은 배터리(=통화 시간, 기본 40) */
const LRW = { SL: 11, WARN: 1.75, GR: 9.8, H0: 15, PIT: 7, clamp: (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease: k => k * k * (3 - 2 * k) };

/* ═════════ 보이는 것 ═════════ */
window.LRWarmView = ({ T, U, LIB, Bag, scene, solid, spot, FALL, cam, mirror, home, WIN, SCENES, charm }) => {
const { SL, WARN, GR, H0, clamp, ease } = LRW, FAR = Array.from({ length: 8 }, () => new T.Vector4(1e9, 1e9, 0, 0));
const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
/* 구멍 속에 보이는 것은 구멍에 안 지워지는 재질로 */
const inner = new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uHl: { value: FAR }, uGap: { value: new T.Vector2(1e9, 1e9) } }), vertexShader: solid.vertexShader, fragmentShader: solid.fragmentShader, side: T.DoubleSide });
const many = (n, m) => { const l = [m]; m.visible = false; m.frustumCulled = false; for (let i = 1; i < n; i++) { const c = m.clone(); c.frustumCulled = false; scene.add(c); l.push(c); } return l; };
const lips = many(8, (() => { // 꺼진 자리 건너편의 부러진 단면: 콘크리트 + 삐져나온 철근
    const b = new Bag(); b.box(5.4, .34, .9, 0, -.20, -.3, 0x9aa8c0); b.box(5.0, 1.1, .5, 0, -.85, -.5, 0x566178); for (let i = 0; i < 9; i++) b.box(.07, .07, 1.2, -2.1 + i * .52, -.42 - (i % 3) * .16, .35, 0x7a4a34, 0, (i * 37 % 7 - 3) * .05, (i * 53 % 9 - 4) * .07);
    for (const s of [-1, 1]) b.box(.3, 1.2, 7.4, s * 2.35, -.75, 3.4, 0x475268); b.box(4.7, .1, 7.6, 0, -3.2, 3.4, 0x020308, 1); return b.mesh(inner); })());
const slabs = many(4, (() => { const b = new Bag(); b.box(3.7, .5, 3.0, 0, -.25, 1.7, 0x6d7a92); b.box(3.4, .5, 2.9, .1, -.25, -1.6, 0x616d85); return b.mesh(inner); })()); // 아래로 떨어지는 토막
const rocks = many(8, (() => { // 얼음덩이
    const b = new Bag(), add = (r, x, y, z, a, c) => b.add(new T.IcosahedronGeometry(r, 0), new T.Matrix4().makeRotationFromEuler(new T.Euler(a, a * 2.1, a * .7)).setPosition(x, y, z), c); add(.95, 0, .55, 0, .4, 0xa9c8ee); add(.6, .95, .35, .3, 1.3, 0xc4dcf6); add(.55, -.9, .30, .2, 2.2, 0x8fb2de); add(.4, .2, .25, 1.0, 3.1, 0xd3e6fa); return b.mesh(inner); })());
const rings = many(8, (() => { // 얼음 길에 비친, 떨어지는 얼음의 반짝임(여기로 떨어진다는 표시)
    const m = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: U.uT }, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform float uK,uT;varying vec2 vU;void main(){float r=length(vU),R=mix(.92,.42,uK),a=smoothstep(.13,.0,abs(r-R))*.8+smoothstep(R,.0,r)*.55*uK;a*=min(1.,uK*5.)*(.8+.2*sin(uT*26.));gl_FragColor=vec4(vec3(.42,.66,1.)*a,1.);}' })); scene.add(m); return m; })());
for (const m of rings.slice(1)) m.material = m.material.clone(), m.material.uniforms.uT = U.uT; for (const m of rings) m.renderOrder = 4;

/* ── 걷기 화면에 덮는 그림: 가장자리부터 어는 성에 · 날리는 눈 결 · 입김 · 촛불이 있는 쪽의 따뜻한 빛 ── */
const wu = { uN: U.uN, uT: U.uT, uAsp: U.uAsp, uCold: { value: 0 }, uBlow: { value: 0 }, uBr: { value: 0 }, uSide: { value: 0 }, uDk: { value: 0 } }, ui = new T.Scene();
{ const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: wu, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D uN;uniform float uT,uAsp,uCold,uBlow,uBr,uSide,uDk;varying vec2 vU;
void main(){vec2 q=vec2(vU.x*uAsp,vU.y);float e=min(min(vU.x,1.-vU.x)*uAsp,min(vU.y,1.-vU.y)*1.15);
 float big=texture2D(uN,q*.55).r,mid=texture2D(uN,q*1.9+.3).g,fine=texture2D(uN,q*7.).b;vec2 w=q+(vec2(texture2D(uN,q*.8).g,texture2D(uN,q*.8+.37).b)-.5)*.16;
 float nee=max(0.,max(1.-abs(texture2D(uN,w*vec2(3.1,2.2)).r-.5)*26.,.8-abs(texture2D(uN,w.yx*vec2(5.7,4.1)+.2).g-.5)*20.))*(.3+1.*fine);        // 바늘 모양 결정
 float r=uCold*.40,k=smoothstep(r+.03,r-.13,e+(big-.5)*.24+(mid-.5)*.12-nee*.05*step(.02,uCold))*smoothstep(.0,.12,uCold);
 vec3 c=mix(vec3(.17,.19,.225),vec3(.50,.54,.60),clamp(nee*.75+(fine-.35)*.5+(mid-.5)*.3,0.,1.));float a=k*(.58+.30*nee+.25*(mid-.5));
 float s1=texture2D(uN,vec2(q.x*.8-uT*2.1,q.y*4.2+uT*.45)).r,s2=texture2D(uN,vec2(q.x*1.7-uT*3.9,q.y*9.+uT*.9)).g,s3=texture2D(uN,vec2(q.x*.22-uT*1.1,q.y*.9+uT*.2)).b,g=min(1.,uBlow*(.52+.42*smoothstep(.30,.75,s3)+.26*smoothstep(.42,.78,s1)+.16*smoothstep(.5,.8,s2)));   // 옆으로 쓸려 가는 눈
 vec3 gc=vec3(.36,.385,.43)*(.62+.35*s3+.30*s1);c=(c*a+gc*g*(1.-a))/max(.001,a+g*(1.-a));a=a+g*(1.-a);
 vec2 b=(vU-vec2(.5,.16))/vec2(.34/uAsp*1.5,.36);float br=uBr*smoothstep(1.1,.0,dot(b,b)+(texture2D(uN,q*.9+vec2(0.,-uT*.12)).r-.5)*1.1)*.55;c=mix(vec3(.60,.64,.70),c,a*(1.-br)/max(.001,a*(1.-br)+br));a=a+br*(1.-a);                          // 입김
 float sd=abs(uSide)*smoothstep(.42,.0,uSide>0.?1.-vU.x:vU.x)*(.75+.25*sin(uT*3.))*exp(-pow((vU.y-.55)*2.2,2.));c=mix(vec3(1.,.50,.18),c,a*(1.-sd*.5)/max(.001,a*(1.-sd*.5)+sd*.5));a=a+sd*.5*(1.-a);
 gl_FragColor=vec4(mix(c,vec3(0.),uDk),max(a,uDk));}` })); m.frustumCulled = false; ui.add(m); }

/* 하늘·안개 */
const S2 = { esc: Object.assign({}, SCENES.bridge), walk: Object.assign({}, SCENES.last, { fog: [.050, .066, .108], lo: [.040, .056, .100], hi: [.010, .016, .040], st: .06, stc: .22, fk: 1.05, snow: .8 }) };
function look(n, st, v) {
    if (n === 'esc') { const k = clamp(st.off / .9), q = (a, m) => [a[0] * mix(1, m, k), a[1] * mix(1, m, k), a[2] * mix(1, m * 1.12, k)], c = S2.esc; v.uGf = .006; v.fog = q(c.fog, .26); v.glow = q(c.glow, .1); v.lo = q(c.lo, .5); v.hi = q(c.hi, .5); v.uNt = 1 + .25 * k; v.uCo = 1 - .5 * k; v.uStc = c.stc * (1 - .55 * k); v.uFk = 1 - .2 * k; } // 정전돼도 길은 보이게 다리 장면보다 덜 어둡게
    if (n === 'walk') { const w = st.w || { blow: 0, fin: 0, out: 0 }, b = w.blow, f = w.fin; v.uCo = .3; v.uFk = mix(mix(1.05, .8, f), 11, b); v.uGf = mix(.001, .055, b); v.uWh = .9 * b; v.fog = mix3(v.fog, [.20, .22, .26], b); v.uNt = mix(1.0, 1.15, f); v.uSt = mix(S2.walk.st, .4, b) - .16 * f; v.snow = mix(mix(.8, .25, f), 1, b); v.uCov = 1.5; }
}
/* 카메라·거울 */
let at0 = 0, at1 = null;
function frame(st, cur) {
    if (mirror.at !== at1) at0 = mirror.at; const up = cur === 'esc' ? st.mup || 0 : 0, k = (mirror.mk || 1) * (1 + .5 * up); mirror.scale.set(k, k, 1); charm.scale.setScalar(.84 * (1 - .62 * up)); /* 장갑이 길을 가리지 않게 */ mirror.at = at1 = at0 + 24 * (mirror.mk || 1) * up; // 쫓길 때는 룸미러가 1.5배
    U.uGs.value = 0; U.uDs.value = cur === 'walk' ? 1 : 0; if (cur === 'esc') U.uBm.value *= 1 + .5 * clamp(st.off); if (cur !== 'walk') return;
    const w = st.w; U.uVil.value = 0; if (st.dead) U.uBm.value = 0; U.uGs.value = w.gs; if (!w.out) return;
    const z = home.position.z, dx = WIN.a[0] + home.position.x - (st.x - .35), aim = Math.atan2(dx, -z), y = 1.55 - .55 * w.duck + Math.abs(Math.sin(w.ph)) * .055 * w.go - .03 * w.go, sway = Math.sin(w.ph) * .018 * w.go;
    cam.position.set(st.x - .35 + sway * 1.6, y, 0); const lift = Math.atan2(WIN.a[1] * .45, Math.max(12, -z)); cam.rotation.set(lift - .02 - .20 * w.duck - .05 * w.blow + Math.sin(st.t * 1.4) * .006 + Math.sin(st.t * 27) * .004 * w.blow, -(aim + w.yaw) + Math.sin(st.t * 21) * .003 * w.blow, sway * .5, 'YXZ');
    U.uV.value = 1 + 26 * w.blow; wu.uCold.value = w.cold; wu.uBlow.value = w.blow * .8; wu.uBr.value = w.br; wu.uSide.value = w.side; wu.uDk.value = 0;
}
/* ── 다리: 뒤에서 따라오는 무너짐 · 앞의 구멍 · 떨어지는 얼음 ── */
const h = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const sink = (st, d) => { const t = st.ct && st.ct[Math.floor(d / SL)]; return t == null ? 0 : 4.2 * (st.t - t) ** 2; };
FALL.extra = (st, dir, { sparks, puff, put }) => {
    for (const l of [lips, slabs, rocks, rings]) for (const m of l) m.visible = false; const hl = U.uHl.value; for (const v of hl) v.set(1e9, 1e9, 0, 0); if (!st.ct) return;
    const Z = p => dir > 0 ? st.d - p : p - st.d; let i = 0;
    for (const p of st.pits) { if (p.d1 < st.d - 6 || p.t == null || i > 7) continue; const q = st.t - p.t, op = q - p.wait; hl[i].set(p.d0, p.d1, p.x, op > 0 ? 1 : clamp(q / p.wait) * .98 + .01);
        if (dir > 0) { const z = Z(p.d1); for (let k = 0; k < 3; k++) sparks((q + k * .31) % 1.1, p.x + (h(k, p.x + 9) - .5) * 4, .1, z + 7 * h(k, 3), op > 0 ? 5 : 9, 40 + k, .55); const f = .5 + .5 * Math.sin(st.t * 31 + p.d0) * Math.sin(st.t * 13); for (const s of [-1, 1]) spot(p.x + s * 2.1, .15, z + (s > 0 ? 6.6 : .3), 1, .50, .16, op > 0 ? .8 + .6 * f : 1.0 + 1.3 * f); // 끊어진 전선 불꽃: 어두워도 자리가 보이게
            if (op > 0) { lips[i].visible = true; lips[i].position.set(p.x, 0, z - .35); if (op < 1.6) { const m = slabs[i % 4]; m.visible = true; m.position.set(p.x, -.05 - 4.6 * op * op, z + 3.5); m.rotation.set(-.35 * op * op, 0, (h(p.d0, 1) - .5) * 1.1 * op); } puff(op, p.x, .2, z + 3.5, 16, 700 + i, 3.6, 1.6, 1.7, .85, .42); } } i++; }
    i = 0; for (const r of st.rocks) { if (r.t == null || r.d < st.d - 8 || i > 7) continue; const q = st.t - r.t, z = Z(r.d); if (dir < 0) continue; const m = rocks[i], y = r.gone ? 0 : Math.max(0, H0 - .5 * GR * q * q); m.visible = true; m.position.set(r.x + (r.sx || 0), y, z); m.scale.setScalar(r.gone ? .55 : 1); m.rotation.set(y > 0 ? q * 2.2 : 0, h(r.d, 5) * 6 + (y > 0 ? q : 0), 0); m.updateMatrix();
        if (q < WARN) { const g = rings[i]; g.visible = true; g.position.set(r.x, .04, z); g.material.uniforms.uK.value = clamp(q / WARN); for (let k = 0; k < 5; k++) { const u = (q * 1.6 + h(k, 6)) % 1, c = .8 * (1 - u); put(r.x + (h(k, 7) - .5) * 2.4, y + 1 + u * 5, z, .5 * c, .75 * c, 1 * c, 0, 1, k + q * 7, .16); } const nr = clamp((-z - 9) / 14); spot(r.x, Math.max(.6, y), z, .16 * nr, .27 * nr, .45 * nr, 1.2); } else { const u = q - WARN; puff(u, r.x, .2, z, 12, 800 + i, 3.0, 1.0, 1.1, .55, .34); for (let k = 0; k < 16 && u < 1; k++) { const a = h(k, 11) * 6.28, v = 2 + 5 * h(k, 12), Y = .2 + (2 + 4 * h(k, 13)) * u - 4.9 * u * u; if (Y > .05) put(r.x + Math.cos(a) * v * u, Y, z + Math.sin(a) * v * u, .55, .78, 1, .6, 1, k + u * 9, .17); } const nr = clamp((-z - 9) / 14); spot(r.x + (r.sx || 0), .8, z, .09 * nr, .15 * nr, .25 * nr, 1.1); } i++; }
    if (st.col == null) return; const E = Math.floor(st.col / SL), edge = E * SL; if (st.col > 0) FALL.gap.set(-1e6, edge); if (dir > 0 || st.col <= 0) return;
    /* 룸미러: 앞끝에서 가까운 토막 12개가 차례로 떨어짐 */
    FALL.deck.visible = true; FALL.deck.scale.z = -1; FALL.deck.position.z = edge - st.d; U.uNt.value = Math.max(U.uNt.value, .8);
    FALL.chunks.forEach((m, k) => { const n = E - 1 - k, t0 = st.ct[n], u = t0 == null ? -1 : st.t - t0, y = 4.2 * u * u; m.visible = u >= 0 && y < 17; if (!m.visible) return; m.position.set((h(n, 8) - .5) * u * 1.5, -y, (k + .5) * SL); m.rotation.set((h(n, 9) > .5 ? 1 : -1) * .2 * u * u, 0, (h(n, 10) - .5) * .7 * u); });
    for (let k = 0; k < 7; k++) { const n = E - 1 - k, t0 = st.ct[n]; if (t0 == null) continue; const u = st.t - t0, z = (n + .5) * SL - st.d; puff(u, (h(n, 11) - .5) * 10, .2, z, 9, 500 + n % 40, 6.5, 1.5, 2.4, .8, .36); puff(u - 1.6, 0, -9, z, 8, 520 + n % 40, 9, 7.5, 2.6, 1, .40); if (n % 2 === 0) sparks(u, (n % 4 ? 1 : -1) * 9.4, 1.4, z, 14, 540 + n % 40, 1.3); }
    const TW = Math.floor((edge - 60) / 160) * 160 + 60, tt = st.ct[Math.floor(TW / SL)], tq = tt == null ? -1 : st.t - tt; FALL.uCt.value.set(TW, Math.max(0, tq)); FALL.tower.visible = tq > 0 && tq < 5; if (FALL.tower.visible) { const k = clamp(tq / 3.4); FALL.tower.position.set(0, -16 * k * k, edge - TW); FALL.tower.rotation.set(-1.15 * k * k, 0, .28 * k * k); sparks(tq - .15, -8, 12, TW - st.d, 30, 560, 2); sparks(tq - .6, 8, 16, TW - st.d, 30, 561, 2); }
};
return { SCENES: S2, look, frame, sink, ui };
};

/* ═════════ 놀이 ═════════ */
{ const looks = document.getElementById('looks'), first = looks.querySelector('[data-scene]'); for (const [k, t] of [['esc', '★ 다리 탈출'], ['walk', '★ 눈보라 걷기']]) { const b = document.createElement('button'); b.dataset.scene = k; b.textContent = t; looks.insertBefore(b, first); }
  const s = document.createElement('style'); s.textContent = `
body.walk #phone:not(.up), body.run #phone:not(.up) { transform: translateY(130%); }
body.warm #looks [data-scene]:not([data-scene=esc]):not([data-scene=walk]) { display: none; } body.run #looks { opacity: 0; pointer-events: none; }
#wk { display: none; } body.walk #wk.on { display: block; }
#wk button { position: fixed; bottom: max(22px, env(safe-area-inset-bottom)); width: clamp(84px, 17vh, 128px); height: clamp(84px, 17vh, 128px); border-radius: 50%; border: 2px solid rgba(255, 208, 138, .45); background: rgba(12, 14, 22, .5); color: #f6ecdc; font: inherit; font-size: 15px; line-height: 1.35; font-weight: 650; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: pointer; }
#wk button small { display: block; font-size: 12px; font-weight: 400; opacity: .75; } #wk button.held { background: rgba(255, 190, 110, .3); border-color: #ffd08a; }
#wk .duck { left: max(26px, env(safe-area-inset-left)); } #wk .go { right: max(26px, env(safe-area-inset-right)); } #wk .duck.ask { animation: wkAsk .5s infinite alternate; } @keyframes wkAsk { to { background: rgba(255, 180, 90, .5); box-shadow: 0 0 34px rgba(255, 190, 110, .6); } }
#wdo { position: fixed; left: 50%; bottom: 13vh; transform: translateX(-50%); display: none; font: inherit; font-size: clamp(17px, 2.2vw, 22px); color: #fff; padding: .7em 1.6em; border-radius: 99px; border: 1px solid rgba(255, 208, 138, .6); background: rgba(12, 14, 22, .84); cursor: pointer; } #wdo.on { display: block; }`; document.head.append(s); document.body.classList.add('warm');
  const w = document.createElement('div'); w.id = 'wk'; w.innerHTML = '<button class="duck" type="button">웅크려<br>입김<small>Space</small></button><button class="go" type="button">걷기<small>↑</small></button>'; const d = document.createElement('button'); d.id = 'wdo'; d.type = 'button'; document.body.append(w, d); }

window.LRWarm = C => {
const { SL, WARN, PIT, clamp, ease } = LRW, { $, Q, V, A, LANES, BASE, SIG, wait, until, sub, say, replies, pickReply, send, fade, rows, phoneUp, thread, reunion, bat, eta, start, AUTO } = C;
BASE.esc = BASE.bridge; BASE.walk = BASE.last + 4; SIG.esc = [1, 27]; SIG.walk = [1, 40];
/* ── 숫자 한 곳 ── */
const E = { dark: 105, boom: 205, first: 312, land: 82 * SL, slow: 13, fast: 19, keep: 45, from: 64, warnPit: 2.7, waitPit: 1.0, warnRock: 2.7 };   // land 902m. 빠르기 m/초 · 미리 알리는 때 초
const K = { len: 100, calm: 22, walk: 1.75, turn: 1.15, every: 8, warn: 1.3, blow: [3, 4], back: 1.5, cold: .17, warm: .16 };
const LINES = ['나 창가야. 초 켜 놨어. 보여?', '바람 세게 불면 그냥 앉아 있어. 천천히 와도 돼.', '라면 물 올려 놨다. 너 오면 바로 넣게.', '…나 말 많지. 끊기면 심심할까 봐.', '장갑은 꼈지? 하나는 나 줘. 바꿔 끼기로 했잖아.', '다 오면 문자해. 문 열어 놓을게.'];
const end = t => { $('end').querySelector('p').textContent = t; $('end').classList.add('on', 'dark'); }, hint = (t, sec) => { const e = $('hint'), S = C.S; e.textContent = t; e.classList.remove('off'); wait(sec).then(() => S === C.S && e.classList.add('off')); };

/* ───────── 길 놓기 ───────── */
function layout(name) {
    const S = C.S; document.body.classList.remove('run'); S.wm = 1; S.d0 = 0; S.t0 = S.t; S.fx = []; S.cars = [];
    if (name === 'esc') {
        S.stop = S.stopZ = E.land + 95; S.segs = [{ name: 'esc', from: -1e6, to: E.land }, { name: 'last', from: E.land, to: 1e6 }]; S.pits = []; S.rocks = []; S.ct = {}; S.col = null; S.mup = 0;
        let id = Math.random() * 16 | 0; const car = (l, d) => S.cars.push({ x: LANES[l] + (Math.random() - .5) * .7, lane: l, d, r: Math.random() < .5 ? (Math.random() - .5) * .9 : Math.PI + (Math.random() - .5) * .6, v: 0, haz: 1, id: id++, ph: Math.random() * 6.3, bs: 4.5 + Math.random() * 1.5 });
        for (const [l, d] of [[1, 70], [0, 74], [2, 118], [3, 121], [1, 166]]) car(l, d);                                       // 몸 풀기: 늘 같은 자리
        const at = []; for (let d = E.first; d < E.land - 24;) { at.push(d); d += 45 - 9 * (d - E.first) / (E.land - E.first) + Math.random() * 3; }   // 뒤로 갈수록 촘촘히 45 → 36m
        let n = 0; rows(at.length, r => Math.min(.5, .08 + r * .04), (r, l) => { const k = (n++ + (Math.random() * 1.6 | 0)) % 3, d = at[r] + (Math.random() - .5) * 5, x = LANES[l]; if (k === 0) car(l, d); else if (k === 1) S.pits.push({ x, d0: d - PIT / 2, d1: d + PIT / 2, t: null, wait: E.waitPit }); else S.rocks.push({ x, d, t: null }); });
        S.fx.push({ k: 'cable', at: 540 });
    } else {
        S.stop = S.stopZ = 60 + K.len + 13; S.segs = [{ name: 'walk', from: -1e6, to: 1e6 }]; S.mk = { home: S.stop, wall: 46 }; S.x = -2; S.v = 6; S.cd = S.lit = 1; S.dark = 9; S.off = 1.02; S.lm = new Array(12).fill(0); S.lb = new Array(12).fill(0);
        S.w = { out: 0, on: 0, yaw: 0, drift: 0, cold: .12, blow: 0, pre: 0, fin: 0, duck: 0, br: 0, go: 0, ph: 0, gs: 0, side: 0, lost: 0, next: 6.5, still: 0, T: 0, gusts: 0, duckOk: 0, turned: 0 };
    }
}

/* ───────── 다리 탈출 ───────── */
const boom = (id, k, sh = 0) => { A.fall(id, k); if (sh) C.S.shake = Math.max(C.S.shake, sh); };
async function esc() {
    const S = C.S; S.thru = 1; S.esc = 1; S.slide = 1; S.land = 1; S.k0 = 0; S.top = E.slow; S.best = 99; S.bumps = 0; S.caught = 0; $('phone').classList.remove('nav'); hint('← →  차선 옮기기 · 휴대폰은 화면 왼쪽/오른쪽 누르기', 7);
    await until(() => S.d > E.dark); S.dark = 1; A.blackout(); S.blk = S.t;                                                         // 도시 정전
    await until(() => S.d > E.boom); document.body.classList.add('run'); boom('rumble', 1, .8); boom('boom', 1); S.jv += 6; await wait(.35);
    S.col = Math.floor((S.d - E.from) / SL) * SL; S.colV = 0; S.glT = S.t; S.ct[S.col / SL - 1] = S.t; boom('groan', 1, .5);            // 시선이 룸미러로 1.2초
    await wait(.5); S.run = 1; await wait(1.2); hint('무너진다! 뒤를 보지 말고 피해요', 3);
    await until(() => S.d > E.land + 5); S.esc2 = 1; S.run = 0; S.top = 9; S.land = 0; boom('crash', .8, .6); boom('splash', 1); boom('splash', .8);
    await wait(1.5); A.hush(); await wait(.9); S.top = 0; await until(() => S.v < .3); S.v = 0; S.esc = 0; await wait(1.6); A.scene('esc'); document.body.classList.remove('run'); await wait(.7);
    say('방금 큰 소리 났는데. 괜찮아?'); phoneUp(true); await wait(1.2); const o = await pickReply([{ label: '응. 다리 건넜어' }, { label: '괜찮아. 너는?' }]); await send(o.label); await replies([{ type: 'msg', text: '다행이다. 천천히 와', delay: 1200 }]); await wait(2); phoneUp(false); await wait(1);
    await fade(true); start('walk');
}
function bump(kind, x) { // 구멍·얼음을 밟음: 덜컹하고 느려짐
    const S = C.S; S.bumps++; S.safe = S.t + .9; S.shake = 1; S.rec = 1; S.brk = S.t + .25; S.v = Math.max(7, S.v * .42); S.jv += 13; S.kv += (Math.random() < .5 ? -1 : 1) * 5; A.hit(); boom(kind === 'pit' ? 'crash' : 'glass', .8);
}
function stepEsc(S, dt) {
    if (S.dark && S.blk) for (let i = 0; i < 12; i++) { const q = S.t - S.blk - i * .05; if (q > .5) S.lm[i] = S.lb[i] = 0; else if (q > 0 && Math.sin(q * 60) > 0) S.lm[i] *= .2; }
    if (S.glT) { const q = S.t - S.glT, a = clamp(q / .35) * clamp((1.55 - q) / .4); S.gl = ease(a) * .85; if (q > 2) S.glT = 0; }
    S.mup += ((S.run ? 1 : 0) - S.mup) * Math.min(1, dt * 2); if (S.run) S.top += (E.fast - S.top) * Math.min(1, dt * 1.4);
    for (const c of S.cars) if (c.dead && c.hit === 'rear' && c.d > S.d) { const to = c.to || 1; if (Math.abs(c.x - S.x) < 2.3) c.x += to * dt * 8; }           // 들이받은 차는 옆으로 튕겨 길이 막히지 않게
    const sp = Math.max(12, S.v);
    for (const p of S.pits) { if (p.t == null) { if (p.d0 - S.d < sp * E.warnPit) { p.t = S.t; boom('snap', .7); boom('zap', .5); } continue; } if (!p.fell && S.t - p.t > p.wait) { p.fell = 1; boom('thump', .7, .25); } if (p.fell && !p.hit && S.t > S.safe && S.d > p.d0 - .8 && S.d < p.d1 - .5 && Math.abs(S.x - p.x) < 1.9) { p.hit = 1; bump('pit'); } }
    for (const r of S.rocks) { if (r.t == null) { if (r.d - S.d < sp * E.warnRock) { r.t = S.t; boom('glass', .35); } continue; } const u = S.t - r.t - WARN; if (!r.fell && u > 0) { r.fell = 1; boom('glass', .9, .22); A.fall('thump', .5); } if (r.fell && !r.gone && S.t > S.safe && Math.abs(r.d - S.d - 1.4) < 2 && Math.abs(S.x - r.x) < 1.95) { r.gone = 1; r.sx = (S.x > r.x ? -1 : 1) * 2.6; bump('rock'); } }
    if (S.col == null || S.d > E.land + 40) return; /* ── 따라오는 무너짐: 깨끗이 달리면 55m쯤 뒤, 부딪히면 가까워짐 ── */
    const g = S.d - S.col, want = S.hold > S.t ? 0 : S.run ? (g > 70 ? 21 : g > E.keep ? 19 + (g - E.keep) * .1 : g < 24 ? 16.2 : 17.5) : S.esc2 ? 15 : 8; S.colV += (want - S.colV) * Math.min(1, dt * 3); const was = Math.floor(S.col / SL); S.col = Math.min(E.land, S.col + S.colV * dt); if (S.run) S.best = Math.min(S.best, g);
    for (let n = was; n < Math.floor(S.col / SL); n++) { S.ct[n] = S.t; const k = clamp(1.15 - g / 85, .2, 1); boom(n % 2 ? 'thump' : 'crash', .25 + .7 * k, .10 + .5 * k * k); if (n % 5 === 0) boom('rumble', .5 + .5 * k); if ((n + 2) % 4 === 0) A.fall('splash', .4 + .4 * k); if (Math.abs(n * SL - Math.round((n * SL - 60) / 160) * 160 - 60) < SL) { boom('groan', 1, .5); boom('twang', .8); } }
    if (g < 45 && S.run) S.shake = Math.max(S.shake, .5 * (1 - g / 45));
    if (g < 7 && S.run && !(S.hold > S.t)) { // 따라잡힘: 뒷바퀴가 걸렸다 가까스로 빠져나옴. 끝나지 않음
        S.caught++; S.hold = S.t + 3.4; S.safe = S.t + 2.4; S.brk = S.t + .9; S.v = 5; S.lift = S.t; S.shake = 1; S.jv -= 16; S.kv += 7; boom('crash', 1, 1); boom('groan', 1); A.skid(1); const G = C.G; G.pen = Math.min(35, G.pen + 5); eta(true); G.bat = (G.bat ?? 27) - 10; bat(Math.max(1, G.bat)); $('pen').classList.remove('on'); void $('pen').offsetWidth; $('pen').classList.add('on');
    }
    if (S.lift) { const q = S.t - S.lift; S.pitch = .13 * clamp(q / .2) * clamp((1.3 - q) / .4); if (q > 1.4) { S.lift = 0; S.pitch = 0; } }
}

/* ───────── 눈보라 걷기 ───────── */
const key = { go: 0, duck: 0, l: 0, r: 0 }, btn = { go: $('wk').querySelector('.go'), duck: $('wk').querySelector('.duck') }, CODE = { ArrowUp: 'go', KeyW: 'go', Space: 'duck', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
const walking = () => C.S && C.S.w && C.S.w.on, press = (k, v) => { key[k] = v; if (btn[k]) btn[k].classList.toggle('held', !!v); };
addEventListener('keydown', e => { const k = CODE[e.code]; if (!k || !walking()) return; e.preventDefault(); press(k, 1); }); addEventListener('keyup', e => { const k = CODE[e.code]; if (k) press(k, 0); }); addEventListener('blur', () => { for (const k in key) press(k, 0); });
for (const k in btn) { btn[k].onpointerdown = e => { e.preventDefault(); try { btn[k].setPointerCapture(e.pointerId); } catch (x) {} press(k, 1); }; btn[k].onpointerup = btn[k].onpointercancel = btn[k].onlostpointercapture = () => press(k, 0); btn[k].oncontextmenu = e => e.preventDefault(); }
let drag = null; $('cv').addEventListener('pointerdown', e => { if (walking()) { drag = [e.pointerId, e.clientX]; } }); addEventListener('pointermove', e => { if (!drag || drag[0] !== e.pointerId || !walking()) return; const w = C.S.w, dx = e.clientX - drag[1]; drag[1] = e.clientX; w.yaw = clamp(w.yaw - dx / innerWidth * 1.9, -1.2, 1.2); if (Math.abs(dx) > 1) w.turned = 1; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && drag[0] === e.pointerId) drag = null; }); // 화면을 끌면 고개가 돌아감(풍경을 잡고 끄는 느낌)
const tap = label => new Promise(ok => { const S = C.S, b = $('wdo'), go = () => { if (S !== C.S || !b.classList.contains('on')) return; b.classList.remove('on'); b.onclick = S.key = null; b.blur(); ok(); }; b.textContent = label; b.classList.add('on'); b.onclick = S.key = go; if (AUTO >= 0) go(); });
async function walk() {
    const S = C.S, w = S.w, G = C.G, B0 = clamp(Q.has('bat') ? +Q.get('bat') : 40, 0, 40); for (const k in key) press(k, 0); $('wdo').classList.remove('on'); $('wk').classList.remove('on'); S.thru = 1; S.top = 6; S.v = 6; bat(Math.max(1, B0)); $('phone').classList.remove('nav'); $('hint').classList.add('off');
    for (const [z, h] of V.BANKS.slice(0, -1)) if (z < S.mk.wall - 3) until(() => S.d > S.mk.wall - z - 3).then(() => { S.jv += 2 + h * 8; S.shake = Math.max(S.shake, .12 + h * .35); A.plow(.35 + h); });
    await until(() => S.d > S.mk.wall - 27); S.top = 3.6; await until(() => S.d > S.mk.wall - 9.4); S.top = 0; S.dead = 1; A.stall(); S.jv += 9; await until(() => S.v < .1); S.v = 0; S.cab = .34; await wait(1.4);
    sub('저 불까지만 걸으면 된다.', 'think', 3); await wait(1); await tap('차 문을 연다'); $('fade').classList.add('on'); A.creak(); await wait(1.2); A.carDoor(); await wait(.8);
    w.out = 1; S.cab = null; S.d = 60; S.top = 0; S.v = 0; S.shake = 0; $('wk').classList.add('on'); await wait(.3); $('fade').classList.remove('on'); w.on = 1; w.T = 0; hint('↑ 꾹 = 촛불을 보고 걷기', 5); call(S, w, B0);
    await until(() => w.pre > 0); hint('Space 꾹 = 웅크려 입김 불기', 4.5); const n = w.gusts; await until(() => w.gusts > n && w.blow < .05); if (Math.abs(w.yaw) > .16) hint('← → 로 촛불을 다시 찾기 · 휴대폰은 화면 끌기', 5);
    await until(() => S.stop - S.d < K.calm + 13); w.calm = 1; sub(''); await until(() => S.stop - S.d < 13.2); w.on = 0; S.top = 0; S.v = 0; for (const k in key) press(k, 0); $('wk').classList.remove('on'); $('hint').classList.add('off'); await wait(1.4);
    G.arr = Math.min(1438, BASE.walk + 6 + G.pen); bat(1); thread('♥'); phoneUp(true); await wait(1); const Y = C.L0.yesterday; await pickReply([{ label: Y.arrive }]); await send(Y.arrive); await replies([{ type: 'msg', text: Y.open, delay: 900 }]); await wait(1.8); phoneUp(false); await wait(.8);
    await reunion(); A.hush(); await fade(true); await wait(1); end('여기까지가 1단계예요 (다리 탈출 · 눈보라 걷기)');
}
async function call(S, w, n) { // 남긴 배터리 1% = 통화 1초. 마지막 1%는 '다 왔어'를 보낼 몫
    if (n < 2) return; await wait(3); A.pickup(); const t0 = S.t, left = () => n - (S.t - t0); (async () => { for (;;) { const b = Math.max(1, Math.round(left())); bat(b); if (b <= 1 || !w.on) break; await wait(1); } })(); S.line = 1; await wait(.8);
    for (const l of LINES) { await until(() => !(w.pre > 0) && w.blow < .15 || left() < 1); if (left() < 3 || !w.on) break; const d = Math.min(left() - .3, 1.9 + l.length * .085); sub('그  ' + l, 'say', d); await wait(d + 1.1); }
    await until(() => left() < .5 || !w.on); if (!w.on) return; S.line = 0; sub(''); A.hang(); await wait(1.4); if (w.on) sub('…끊겼다.', 'think', 2.4);
}
function stepWalk(S, dt) {
    const w = S.w; w.gs += dt * (1 + 24 * w.blow); if (!w.on) { w.go += -w.go * Math.min(1, dt * 5); w.duck += -w.duck * Math.min(1, dt * 4); w.br = Math.max(0, w.br - dt); w.blow = Math.max(0, w.blow - dt); w.cold = Math.max(0, w.cold - dt * .05); if (w.calm) w.yaw += -w.yaw * Math.min(1, dt * 2); return; }
    w.T += dt; const left = S.stop - 13 - S.d, P = clamp(1 - left / K.len), duck = !!key.duck, go = !!key.go && !duck, power = (1 - .75 * clamp((w.still - 30) / 15)) * (1 - .8 * clamp((w.T - 85) / 35)); if (!key.go) w.still += dt;  // 오래 멈춰 있거나 오래 걸리면 바람이 약해짐
    /* 바람: 알림(소리) → 몰아침 → 쉼 */
    if (w.calm) { w.fin = Math.min(1, w.fin + dt / 3); w.pre = 0; w.end = 0; } else if (!w.end && !w.pre) { if ((w.next -= dt) < 0) { w.pre = .001; btn.duck.classList.add('ask'); if (w.cold > .6) hint('바람이 온다! Space 꾹 = 웅크리기', 3); A.fall('rumble', .22 * power); } } else if (w.pre) { w.pre += dt; if (w.pre > K.warn) { w.pre = 0; w.end = S.t + K.blow[0] + (K.blow[1] - K.blow[0]) * P; w.dir = Math.random() < .5 ? -1 : 1; w.gusts++; w.hit = 0; } } else if (S.t > w.end) { w.end = 0; w.next = K.every - 1.2 * P; btn.duck.classList.remove('ask'); }
    const on = !!w.end, tgt = (on ? 1 : w.pre ? .10 * w.pre / K.warn : 0) * (on ? Math.max(.35, power) : 1); w.blow += (tgt - w.blow) * Math.min(1, dt * (tgt > w.blow ? 4 : 1.6));
    w.duck += ((duck ? 1 : 0) - w.duck) * Math.min(1, dt * 7);
    if (on) { w.yaw += w.dir * dt * power * (duck ? .10 : .27); if (!duck) { w.cold += dt * K.cold * power; if (!w.hit) { w.hit = 1; S.shake = .5; } } else w.cold -= dt * .04; }
    else if (duck) w.cold -= dt * K.warm; else w.cold += dt * (go ? .012 : .008) * (w.calm ? -3 : 1);
    w.cold = clamp(w.cold, 0, 1);
    /* 고개: ← → 로 돌리고, 가까우면 저절로 맞음 */
    const tn = (key.r ? 1 : 0) - (key.l ? 1 : 0); if (tn) w.turned = 1; w.yaw = clamp(w.yaw + tn * K.turn * dt, -1.2, 1.2); if (!tn && !on && Math.abs(w.yaw) < .20) w.yaw += -w.yaw * Math.min(1, dt * 1.6);
    const off = Math.abs(w.yaw) > .45 && !on && w.blow < .3; w.lost = off ? w.lost + dt : 0; w.side += ((w.lost > 1.2 ? -Math.sign(w.yaw) : 0) - w.side) * Math.min(1, dt * 2.5);  // 한동안 못 찾으면 촛불이 있는 쪽 가장자리가 은은하게 밝아짐
    /* 걸음 */
    const aim = clamp(1.25 - Math.abs(w.yaw) * 2.4), sp = K.walk * (1 - .35 * w.cold) * (1 - .22 * P * (1 - w.fin)); S.top = on && !duck ? -K.back * power : go && !on ? sp * aim : 0; if (left <= 0) S.top = 0; if (S.d < 60 && S.top < 0) S.top = 0;
    const g = go && S.v > .1 ? 1 : 0; w.go += (g - w.go) * Math.min(1, dt * 6); if (g) { const p0 = w.ph; w.ph += dt * (2.6 + 1.7 * S.v); if (Math.floor(p0 / Math.PI) !== Math.floor(w.ph / Math.PI)) A.step(1 - .3 * w.cold); }
    if (duck) { const c = (S.t % 1.9) / 1.9; if (!w.bt || S.t - w.bt > 1.9) { w.bt = S.t; A.breath(1); } const u = (S.t - w.bt) / 1.9; w.br = clamp(u * 5) * Math.pow(1 - u, 1.3); } else { const u = (S.t % 3.2) / 3.2; w.br += ((u < .3 ? .22 : 0) - w.br) * Math.min(1, dt * 3); }
}
return { layout, scene: { esc, walk }, step(dt) { const S = C.S; if (S.name === 'esc') stepEsc(S, dt); else if (S.name === 'walk') stepWalk(S, dt); }, key, E, K };
};

'use strict';
/* ❄️ 마지막 퇴근길 — 무너지는 연출 (docs/dev/commute/lastride.md '무너지는 연출')
   시내: 세로 간판이 뜯겨 떨어짐 · 높은 층 창문이 깨져 쏟아짐 / 외곽: 전봇대가 줄줄이 기울고 동네 불이 꺼짐 · 눈 무게에 지붕이 내려앉음
   모두 길가에서만 일어나고 내 차에는 닿지 않음. 모양은 '시작한 뒤 몇 초'(q)로만 정해져서 앞 화면과 룸미러가 늘 같음.
   st.fx = [{ k 종류, at 선 자리(m), s 왼쪽 -1·오른쪽 1, t 시작한 때(없으면 아직) }] */
window.LRFall = ({ T, U, LIB, mat, solid, Bag, reps, cityL, spot, scene }) => {
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), h = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, G = 9.8;
const own = o => new T.ShaderMaterial({ uniforms: Object.assign({}, U, o.uniforms), vertexShader: LIB + o.vs, fragmentShader: LIB + o.fs, side: T.DoubleSide, transparent: !!o.tr });
const group = () => { const g = new T.Group(); g.visible = false; scene.add(g); return g; };

/* ───────── 시내 큰 것: 세로 간판 ───────── */
const SH = 5.8, SW = 1.5, SY = 5.2, sign = group(), body = new T.Group(), hang = new T.Group(), uSl = { value: 1 }, uCol = { value: 2 }; sign.add(body, hang); {
    const b = new Bag(); b.box(SW + .12, SH + .12, .30, 0, SH / 2, 0, 0x59606e); b.box(SW + .3, .16, .4, 0, SH + .1, 0, 0xc6d2e4); for (const y of [.5, SH - .5]) b.box(.5, .09, .09, .95, y, 0, 0x3a4150); body.add(b.mesh(solid));
    const f = new T.Mesh(new T.PlaneGeometry(SW, SH).translate(0, SH / 2, .16), own({ uniforms: { uSl, uCol }, vs: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fs: `uniform sampler2D uSg;uniform float uSl,uCol;varying vec2 vU;varying vec3 vW;void main(){vec3 c=texture2D(uSg,vec2((uCol+.02+vU.x*.96)/8.,vU.y)).rgb;
 float tube=.75+.25*sin(vU.y*6.283*3.);gl_FragColor=vec4(fogIt(c*(mix(.16,1.2*tube,uSl)+lightAt(vW)*.35),vW,.0036),1.);}` })); f.frustumCulled = false; body.add(f);
    const w = new Bag(); for (const y of [SY + .5, SY + SH - .5]) w.box(.55, .1, .1, 0, y, 0, 0x3a4150); let a = V(.1, SY + SH - .5, 0); for (let i = 1; i < 7; i++) { const e = V(.1 - i * .12, SY + SH - .5 - i * .42, Math.sin(i) * .1); w.rod(a, e, .025, 0x15171e); a = e; } hang.add(w.mesh(solid)); // 벽에 남은 받침과 늘어진 전선
}
const signAt = (q, s, edge) => { // 1.9초까지 매달려 흔들리다 떨어짐 → 옆으로 떨어져 → 뒤로 넘어감
    const x0 = s * (edge - 1.05), u = q - .5, f = q - 1.75, D = .86; let r = 0, y = SY, x = x0, tip = 0;
    if (u > 0) r = .40 * (1 - Math.exp(-4 * u) * Math.cos(8.5 * u)); if (f > 0) { const k = clamp(f / D); r = .40 + (Math.PI / 2 - .40) * k * k; y = Math.max(SY - G * f * f / 2 * 1.2, SW / 2 + .18); x = x0 + s * .5 * k; }
    const g = f - D; if (g > 0) { y = SW / 2 + .18 + .22 * Math.abs(Math.sin(g * 9)) * Math.exp(-g * 7); const k = clamp((g - .15) / .5); tip = -1.42 * k * k + (g > .65 ? .10 * Math.exp(-(g - .65) * 8) * Math.abs(Math.sin((g - .65) * 14)) : 0); y += (.36 - SW / 2 - .02) * k; }
    return { x, y, r: r * s, tip };
};

/* ───────── 시내 작은 것: 높은 층 창문 셋 ───────── */
const glass = group(), uq = { value: -1 }; { // 건물 벽의 창 자리에 꼭 맞춤(한 칸 3.1 × 2.9m)
    const P = [], A = []; for (let i = 0; i < 3; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(0, (.33 + b * .57) * 2.9, (i + .14 + a * .74) * 3.1); A.push(a, b, i); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(A, 3));
    const m = new T.Mesh(g, own({ uniforms: { uq }, vs: 'attribute vec3 aU;varying vec3 vU,vW;void main(){vU=aU;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fs: `uniform float uq;varying vec3 vU,vW;void main(){float q=uq-vU.z*.16;if(q<0.)discard;vec2 p=vU.xy,e=min(p,1.-p);float a=atan(p.y-.5,p.x-.5),j=.05+.30*pow(abs(fract(a*2.1+vU.z*.37)-.5)*2.,1.5)*(.4+.6*h1(vec2(floor(a*2.1+vU.z*.37),vU.z)));
 float d=min(e.x,e.y),fl=step(.5,fract(sin(floor(uq*19.))*43.7))*exp(-uq*.7);vec3 in_=mix(vec3(.018,.024,.045),vec3(.85,.52,.24),fl*.7),gl=vec3(.34,.43,.58);
 vec3 c=d<j?mix(gl,vec3(.80,.90,1.),smoothstep(j-.05,j,d)):in_;gl_FragColor=vec4(fogIt(c,vW,.0034),1.);}` })); m.frustumCulled = false; glass.add(m);
}

/* ───────── 외곽 큰 것: 전봇대 줄. 늘 서 있다가 uPa(첫 전봇대 자리)부터 네 개가 기욺 ───────── */
const uPa = { value: -1e6 }, uLn = { value: [0, 0, 0, 0] }, uBk = { value: [0, 0, 0, 0] }, PX = -13.2, LEAN = [-.52, 1.44, -.40, -.60], poles = (() => {
    const b = new Bag(), Z = [], X = [], tag = (z0, z1, t, x) => { const n = b.p.length / 3 - Z.length / 3; for (let i = 0; i < n; i++) { Z.push(z0, z1, t); X.push(x); } };
    for (let k = 0; k < 3; k++) for (let z = 0; z < 320; z += 40) { const o = 20 - k * 320 - z; // 전봇대: 밑동을 가운데로 돎
        b.box(.26, 9.6, .26, 0, 4.8, 0, 0x33343e); for (const y of [8.9, 8.1]) b.box(y > 8.5 ? 2.4 : 1.7, .14, .14, 0, y, 0, 0x33343e); for (const x of [-1.1, 0, 1.1]) b.box(.09, .22, .09, x, 9.06, 0, 0x8d96a6); if (z % 80 === 0) { b.box(.62, .95, .55, .55, 6.9, 0, 0x4a5160); b.box(.7, .10, .62, .55, 7.42, 0, 0x33343e); } tag(o, o, 0, 0);
        if (k < 2) for (const x of [-1.1, 0, 1.1]) for (let i = 0; i < 10; i++) { const n = b.p.length / 3; for (const [dx, dy] of [[0, .022], [.022, 0]]) { for (const [t, e] of [[i, -1], [i + 1, -1], [i + 1, 1], [i, -1], [i + 1, 1], [i, 1]]) { b.p.push(e * dx, e * dy, 0); b.n.push(0, dx ? 1 : 0, dx ? 0 : 1); b.c.push(.012, .014, .02, 0); Z.push(o, o - 40, t / 10); X.push(x + 10); } } } }
    const g = new T.BufferGeometry(), f = (n, a, c) => g.setAttribute(n, new T.Float32BufferAttribute(a, c)); f('position', b.p, 3); f('normal', b.n, 3); f('aC', b.c, 4); f('aZ', Z, 3); f('aX', X, 1);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uPa, uLn, uBk }), side: T.DoubleSide, fragmentShader: solid.fragmentShader, vertexShader: LIB + `attribute vec4 aC;attribute vec3 aZ;attribute float aX;uniform float uPa,uLn[4],uBk[4];varying vec4 vC;varying vec3 vW,vN;
float ix(float z){return floor((uClip.z*(uD-z-modelMatrix[3].z)-uPa)/40.+.5);}float ln(float i){return i<0.||i>3.?0.:uLn[int(i)];}
vec3 up(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}
void main(){vC=aC;vec3 p;float ia=ix(aZ.x),ib=ix(aZ.y);vN=normal;
 if(aX<5.){p=up(position,ln(ia));vN=up(normal,ln(ia));p+=vec3(${PX.toFixed(1)},0.,aZ.x);}
 else{float t=aZ.z,i=min(ia,ib),k=i<0.||i>3.?0.:uBk[int(i)];vec3 a=up(vec3(aX-10.,9.16,0.),ln(ia))+vec3(0.,0.,aZ.x),b=up(vec3(aX-10.,9.16,0.),ln(ib))+vec3(0.,0.,aZ.y);
  p=mix(a,b,t);p.y-=4.4*t*(1.-t);
  if(k>0.){vec3 o=t<.5?a:b;float l=(t<.5?t:1.-t)*40.,d=min(l,max(o.y-.12,0.)),r=l-d,w=sin(uT*1.7+aX*2.+l*.3)*.05*d*k;vec3 g=vec3(o.x+w,o.y-d,o.z+(t<.5?-r:r));p=mix(p,g,k);}
  p+=position+vec3(${PX.toFixed(1)},0.,0.);p.y=max(p.y,.06);}
 vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}` })); m.frustumCulled = false; scene.add(m); reps.push([m, 320]); return m;
})();
const lean = (i, u) => { if (u <= 0) return 0; const D = Math.abs(LEAN[i]) > 1 ? 1.35 : .75, k = u / D; return LEAN[i] * (k < 1 ? k * k * (k < .5 ? .8 + .4 * k : 1) : 1 + .16 * Math.exp(-3.2 * (u - D)) * Math.sin(8 * (u - D)) * (Math.abs(LEAN[i]) > 1 ? -Math.abs(1) * .4 : 1)); }, WAVE = i => .15 + (3 - i) * .5; // 먼 것부터 나에게로

/* ───────── 외곽 작은 것: 눈 무게에 내려앉는 지붕 ───────── */
const HW = 10, HH = 3.1, HD = 9, house = group(), slabs = [], lit = new T.Group(); {
    const b = new Bag(), W = 0x46424a; b.box(HW, HH, .25, 0, HH / 2, HD / 2, W); b.box(HW, HH, .25, 0, HH / 2, -HD / 2, W); for (const s of [-1, 1]) b.box(.25, HH, HD, s * HW / 2, HH / 2, 0, W); b.box(HW + 1.2, .5, HD + 1.6, 0, .06, 0, 0xaab6ca); b.box(1.1, 2.1, .1, 0, 1.05, HD / 2 + .14, 0x2c2a33); b.box(.8, 2.2, .8, HW * .28, HH + 1.6, -2, 0x57505a); house.add(b.mesh(solid));
    const w = new Bag(); for (const s of [-1, 1]) w.box(1.8, 1.25, .06, s * 3, 1.7, HD / 2 + .15, 0xffb45e, 1); w.box(.06, 1.2, 2.2, HW / 2 + .15, 1.7, .5, 0xffb45e, 1); lit.add(w.mesh(solid)); house.add(lit);
    for (const s of [-1, 1]) { const g = new T.Group(), r = new Bag(), L = 6.05; r.box(L, .18, HD + 1, -s * L / 2, 0, 0, 0x2f2d36); r.box(L + .1, .42, HD + 1.2, -s * L / 2, .29, 0, 0xb4c0d4); const t = new T.Shape(); t.moveTo(-s * .4, -.08); t.lineTo(-s * L, -.08); t.lineTo(-s * L * .92, -2.5); t.closePath(); r.add(new T.ShapeGeometry(t), new T.Matrix4().makeTranslation(0, 0, HD / 2 - .2), W); g.position.set(s * (HW / 2 + .5), HH, 0); g.add(r.mesh(solid)); house.add(g); slabs.push([g, s]); }
}
const slab = u => { const A = .41; if (u <= 0) return A; if (u < 1) return A - .10 * u * u - .012 * Math.sin(u * 40) * u; const f = u - 1; return f < .42 ? A - .10 - .62 * (f / .42) * (f / .42) : -.31 + .05 * Math.exp(-(f - .42) * 6) * Math.sin((f - .42) * 18); };

/* ───────── 불꽃·유리·눈가루: 점 묶음 한 번. 색은 더해짐(a 0)·덮음(a) ───────── */
const N = 420, bp = new Float32Array(N * 3), bc = new Float32Array(N * 4), bk = new Float32Array(N * 3); let n = 0; const bits = (() => {
    const g = new T.BufferGeometry(); for (const [k, a, c] of [['position', bp, 3], ['aC', bc, 4], ['aK', bk, 3]]) g.setAttribute(k, new T.BufferAttribute(a, c));
    const m = mat(`attribute vec4 aC;attribute vec3 aK;uniform float uPs;varying vec4 vC;varying vec2 vK;void main(){vK=aK.xy;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(420.,aK.z*uPs*1.75/max(1.,-v.z));float f=exp(-pow(-v.z*.0042*uFk,1.35));vC=aC*f;}`,
`varying vec4 vC;varying vec2 vK;void main(){vec2 p=(gl_PointCoord-.5)*2.;float c=cos(vK.y),s=sin(vK.y);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);float a;
 if(vK.x<.5)a=smoothstep(1.,.0,abs(p.x))*smoothstep(.16,.02,abs(p.y));                                        // 불꽃: 가는 줄
 else if(vK.x<1.5)a=step(p.y*.9+abs(p.x)*1.3,.45)*step(-.55,p.y+p.x*.25);                                     // 유리: 뾰족한 조각
 else{float r=length(p),k=texture2D(uN,p*.16+vK.y).r;a=smoothstep(1.,.15,r+(k-.5)*.9);a*=a;}                    // 눈가루
 if(a<.01)discard;gl_FragColor=vC*a;}`, { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const p = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; p.visible = false; scene.add(p); return p;
})();
U.uPs = U.uPs || { value: 620 };
const put = (x, y, z, r, g, b, a, kind, ang, size) => { if (n >= N) return; bp.set([x, y, z], n * 3); bc.set([r, g, b, a], n * 4); bk.set([kind, ang, size], n * 3); n++; };
function sparks(q, x, y, z, num, seed, pow = 1) { if (q < 0 || q > 1.45) return; for (let i = 0; i < num; i++) { const L = .55 + .85 * h(i, seed), k = q / L; if (k > 1) continue; const a = h(i, seed + 1) * 6.283, v = (1.2 + 8.5 * h(i, seed + 2)) * pow, vx = Math.cos(a) * v * .8, vy = Math.sin(a) * v * .7 + 1.5, vz = (h(i, seed + 3) - .3) * 3, Y = y + vy * q - G * q * q / 2; if (Y < .1) continue; const e = Math.min(1, (1 - k) * 1.6) * 1.5; put(x + vx * q, Y, z + vz * q, e, e * (.62 - .30 * k), e * (.24 - .20 * k), 0, 0, Math.atan2(vy - G * q, vx), .50 + .35 * (1 - k)); } }
function puff(q, x, y, z, num, seed, w, up = 1, dur = 2.6, bright = .55, dense = .34) { if (q < 0 || q > dur) return; const k = q / dur, o = 1 - Math.exp(-q * 3.2); for (let i = 0; i < num; i++) { const a = h(i, seed) * 6.283, r = w * (.3 + .7 * h(i, seed + 1)) * o, al = dense * (1 - k) * (1 - k) * Math.min(1, q * 9), b = bright * (.8 + .4 * h(i, seed + 4)); put(x + Math.cos(a) * r, Math.max(.2, y + up * (.3 + 1.7 * h(i, seed + 2)) * o - q * .12), z + Math.sin(a) * r * .5, .80 * b * al, .90 * b * al, 1.1 * b * al, al, 2, h(i, seed + 3), (.55 + .9 * h(i, seed + 5)) * (.6 + 1.3 * o) * Math.min(1.4, w * .5)); } }
function shards(q, x, y, z, s, seed) { // 깨져 나와 반짝이며 쏟아지고, 땅에서 한 번 튐
    if (q < 0 || q > 6) return; for (let i = 0; i < 44; i++) { const vx = -s * (.4 + 3.2 * h(i, seed)), vy = 1.6 * h(i, seed + 1) - .4, vz = (h(i, seed + 2) - .4) * 2.4, y0 = y + (h(i, seed + 3) - .5) * 1.4, z0 = z + (h(i, seed + 4) - .5) * 2.1; const tl = (vy + Math.sqrt(vy * vy + 2 * G * (y0 - .2))) / G, w = q - tl; let Y = y0 + vy * q - G * q * q / 2, t = q; if (w > 0) { const v = 2.6 * h(i, seed + 5); Y = .2 + Math.max(0, v * w - G * w * w / 2); t = tl + Math.min(w, 2 * v / G) * .7; }
        const tw = .35 + .65 * Math.pow(Math.abs(Math.sin(q * (w > .6 ? 1.5 : 9 + 8 * h(i, seed + 6)) + i)), 6) * 1.6, f = clamp((6 - q) / 2), c = tw * f; put(x + vx * t, Y, z0 + vz * t, .60 * c, .74 * c, .95 * c, .55 * f, 1, i + (w > 0 ? 0 : q * (4 + 9 * h(i, seed + 7))), .16 + .26 * h(i, seed + 8)); } }

/* ───────── 어디서 일어날지: 문자·방송이 없는 두 토막에 하나씩. 판마다 자리와 순서가 바뀜 ───────── */
const SLOT = { city: [.28, .62], out: [.27, .57] };
function plan(st, name) { // 장면이 놓일 때 한 번
    st.fx = (st.fx || []).filter(f => f.at > st.d - 400); if (!SLOT[name]) return; const L = st.stop - st.d0, [a, b] = Math.random() < .5 ? SLOT[name] : [...SLOT[name]].reverse(), J = () => Math.random() * 14;
    if (name === 'city') {
        const near = (d, ok) => { let best = null; for (const [x, z, w, H, D] of cityL) { if (Math.abs(x) > 30) continue; for (let r = 0; r < 4; r++) { const c = r * 640 - z, s = Math.sign(x), e = Math.abs(x) - w / 2, m = ok(c, D, H, s, e, Math.abs(c - d)); if (m != null && (!best || m < best[0])) best = [m, c, D, H, s, e]; } } return best; };
        /* 간판은 폰에 안 가리는 왼쪽 */ const p = near(st.d0 + a * L + 62 + J(), (c, D, H, s, e, g) => s < 0 && H > SY + SH + 1 ? g + Math.random() * 6 : null); { // 이미 있는 간판(21m마다 좌우 번갈아)과 겹치지 않는 자리
            const [, c, D, , s, e] = p; let at = c, far = -1; for (let o = -D / 2 + 1.5; o < D / 2 - 1; o += 1) { const m = (((c + o - 12 - (s > 0 ? 21 : 0)) % 42) + 42) % 42, g = Math.min(m, 42 - m); if (g > far) { far = g; at = c + o; } } st.fx.push({ k: 'sign', at, s, e, col: Math.random() * 8 | 0 }); }
        const w = near(st.d0 + b * L + 66 + J(), (c, D, H, s, e, g) => H > 17 ? g + Math.random() * 6 : null) || p; st.fx.push({ k: 'glass', at: w[1], s: w[4], e: w[5], z: -w[2] / 2 + 3.1, y: 2.9 * (w[3] > 20 ? 3 + (Math.random() * 2 | 0) : 3) });
    } else { st.fx.push({ k: 'poles', from: st.d0 + a * L, to: st.d0 + (a + .075) * L, at: 1e9 }, { k: 'roof', at: st.d0 + b * L + 88 + J(), s: -1, x: 19.6 + Math.random() * 1.5 }); }
}
/* 소리: [시작 뒤 초, 이름, 세기] · 흔들림: [초, 세기] */
const CUE = { sign: [[.02, 'zap', .6], [.5, 'snap', 1], [.55, 'groan', 1], [1.15, 'zap', .8], [1.75, 'snap', .8], [2.61, 'crash', 1, .55], [3.2, 'crash', .5, .15], [4.1, 'zap', .5]], glass: [[0, 'glass', .8], [.16, 'glass', .6], [.32, 'glass', .7], [1.45, 'glass', 1, .15], [1.62, 'glass', .7]],
    poles: [[.15, 'boom', .5], [.65, 'boom', .7], [1.15, 'boom', .8], [1.65, 'groan', 1], [1.7, 'boom', 1], [2.4, 'zap', 1, .3], [2.55, 'crash', .5, .45], [3.0, 'dark', 1]], roof: [[.1, 'groan', .8], [1.05, 'snap', .8], [1.45, 'thump', 1, .4]] };
function step(st, A) { // st.calm = 무너지는 동안 눈보라가 잠깐 잦아듦(보이게) // 때가 되면 시작 + 소리
    st.calm = false; for (const f of st.fx || []) {
        if (f.t == null) { const g = f.at - st.d, w = st.gust || 0; if (st.v < 5 && !st.calm || st.t < (st.brk || 0)) continue; // 서 있거나 막 부딪힌 때는 기다림
            if (f.k === 'poles') { if (st.d > f.from - 65) st.calm = true; if (st.d < f.from || (w > .24 && st.d < f.to)) continue; f.at = Math.ceil((st.d + 58 - 20) / 40) * 40 + 20; } // 눈보라가 잦아든 틈에
            else if (f.k === 'roof' && g < 128 && (st.calm = true), f.k === 'roof' ? g > 88 || (w > .17 && g > 70) : g > (f.k === 'sign' ? 70 : 58)) continue; if (f.at - st.d < 16) continue; f.t = st.t; f.c = 0; }
        const q = st.t - f.t, C = CUE[f.k]; if (st.name === 'out' && q < 4.5) st.calm = true; while (f.c < C.length && q >= C[f.c][0]) { const [, id, k, sh] = C[f.c++]; A.fall(id, k); if (sh) st.shake = Math.max(st.shake || 0, sh); }
    }
}

const flash = (q, t, d = .22) => { const u = q - t; return u < 0 || u > d ? 0 : (1 - u / d) * (Math.sin(u * 90) > -.3 ? 1 : .2); };
/* dir 1 앞 화면 · -1 룸미러(지나온 것이 그대로 남아 있음) */
function draw(st, dir) {
    sign.visible = glass.visible = house.visible = false; uPa.value = -1e6; U.uVil.value = 1; n = 0; let pt = 0;
    for (const f of st.road && st.fx || []) {
        const q = f.t == null ? -1 : st.t - f.t, g = f.at - st.d, z = -dir * g, seen = dir > 0 ? g > -14 && g < 460 : g < -3 && g > -170, set = o => { o.visible = true; o.position.z = z; o.scale.z = dir; }, front = dir > 0 && q >= 0 && q < 9 && g > -8;
        if (f.k === 'poles') { if (q < 0) continue; uPa.value = f.at; for (let i = 0; i < 4; i++) { uLn.value[i] = lean(i, q - WAVE(i)); uBk.value[i] = i === 1 ? 0 : Math.pow(clamp((q - WAVE(i) - .25) / .7), 1.6); }
            U.uVil.value = q < 2.2 ? 1 : q < 3.05 ? (Math.sin(q * 47) * Math.sin(q * 23) > 0 ? .9 : .15) : 0;
            if (front) for (let i = 0; i < 4; i++) { const u = q - WAVE(i), Z = -(f.at + i * 40 - st.d), a = uLn.value[i], X = PX - Math.sin(a) * 9, Y = Math.cos(a) * 9, F = Math.max(flash(u, .22), flash(u, .5, .16), i === 0 ? flash(u, .95, .3) : 0); if (Z > 6) continue;
                if (F > 0) { spot(X, Math.max(.5, Y), Z, .55 * F, .85 * F, 1.1 * F, 26); if (F > pt) { pt = F; U.uPt.value.set(X + 2, Math.max(1, Y), Z + 1.5, 5 * F); U.uPc.value.set(.5, .8, 1.); } }
                sparks(u - .22, X, Y, Z, 26, 11 + i, 1); sparks(u - .95, X, Math.max(.5, Y), Z, 18, 31 + i, .8); puff(u - .1, X, Y - .4, Z, 9, 51 + i, 1.6, .2, 1.8, .5); if (LEAN[i] > 1) puff(u - 1.3, PX - 6, .3, Z, 16, 61 + i, 4.5, 1.5, 3, .5); } continue; }
        if (!seen) continue;
        if (f.k === 'sign') { set(sign); const o = signAt(Math.max(0, q), f.s, f.e), dead = q > 2.6; body.position.set(o.x, o.y, 0); body.rotation.set(o.tip, 0, o.r, 'XYZ'); body.children[0].scale.x = f.s; hang.position.x = f.s * (f.e - .25); hang.scale.x = f.s; hang.visible = q > .5; uCol.value = f.col; uSl.value = q < 0 ? 1 : dead ? 0 : q < 1.75 ? (Math.sin(q * 38) * Math.sin(q * 13 + 1) > -.25 ? 1 : .12) : Math.sin(q * 60) > .2 ? .8 : .05;
            if (front) { const X = f.s * (f.e - .35), top = SY + SH - .5; sparks(q - .5, X, top, z, 34, 1, 1); sparks(q - 1.15, X, top - 1, z, 20, 2, .8); sparks(q - 1.75, X, SY + .5, z, 34, 3, 1.1); sparks(q - 2.62, o.x - f.s * 2.6, .5, z, 46, 4, 1.25); for (const t of [3.3, 4.1, 5.6]) sparks(q - t, X - f.s * .6, top - 2.6, z, 14, t, .6); puff(q - .5, X - f.s * .7, top + .6, z, 10, 5, 1.4, .1, 1.6, .7); puff(q - 2.6, o.x - f.s * 2.8, .3, z, 26, 6, 3.6, 1.1, 2.8, .7);
                const F = Math.max(flash(q, .5), flash(q, 1.15), flash(q, 1.75), flash(q, 2.62, .3), flash(q, 4.1)); if (F > 0) { spot(X - f.s * .3, q > 2.5 && q < 3 ? 1 : top, z + .4, 1.1 * F, .75 * F, .4 * F, 11); if (F > pt) { pt = F; U.uPt.value.set(X - f.s * 1.5, q > 2.5 && q < 3 ? 1.4 : top, z + 1.5, 2.6 * F); U.uPc.value.set(1, .72, .4); } } } }
        if (f.k === 'glass') { if (q < 0) continue; set(glass); glass.position.x = f.s * (f.e - .05); uq.value = q; const m = glass.children[0]; m.position.set(0, f.y, f.z); if (front) for (let i = 0; i < 3; i++) { const Z = z + f.z + (i + .51) * 3.1; shards(q - i * .16, f.s * (f.e - .2), f.y + 1.8, Z, f.s, 100 + i * 9); if (i === 1) { puff(q - 1.45, f.s * (f.e - 2.4), .3, Z, 14, 140, 3, .5, 2, .6); puff(q - .1, f.s * (f.e - .6), f.y + 1.4, Z, 8, 141, 1.8, .2, 1.3, .5); } } }
        if (f.k === 'roof') { set(house); house.position.x = f.s * f.x; slabs.forEach(([o, s], i) => o.rotation.z = -s * slab(q - .1 - i * .1)); lit.visible = q < 1.5 && U.uVil.value > .5 || (q > 1.5 && q < 2.1 && Math.sin(q * 60) > .4); if (front) { const X = f.s * f.x; for (const s of [-1, 1]) puff(q - .25, X + s * 5.6, HH, z + 3, 9, 200 + s, 1.6, -.4, 1.5, .55); puff(q - 1.42, X, HH + .3, z + 1, 70, 210, 7.5, 4.6, 4.5, .72, .62); puff(q - 1.5, X, .8, z + HD / 2 + 1, 30, 220, 8.5, 1.4, 3.6, .66, .5); } }
    }
    if (dir > 0 && st.road) { U.uPt.value.w = 0; if (pt) U.uPt.value.w = pt * 4; }
    bits.visible = n > 0; if (n) { for (let i = n; i < N; i++) bk[i * 3 + 2] = 0; for (const k in bits.geometry.attributes) bits.geometry.attributes[k].needsUpdate = true; }
}
return { poles, plan, step, draw };
};

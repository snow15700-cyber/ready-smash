'use strict';
/* ❄️ 마지막 퇴근길 — 새 놀이 방식의 마지막 길 '얼음 위에서'(docs/dev/commute/lastride-warm.md 5-5). lastride-warm.js가 부름(?warm=1)
   얼어붙은 저수지를 건너 그의 집으로. 누르면 걷고 오래 누르면 빨라짐. 금이 달려오면 멈추고, 지나가면 다시 걸음. 마지막엔 반대로 달림
   앞쪽 절반 LRIceView = 보이는 것 · 뒤쪽 절반 LRIce = 놀이
   S.w = { out 차에서 내림, on 조작됨, m 얼음 위로 온 거리, ev 지금 오는 금, str 발밑에 쌓인 금 0~1, dg 위험한 느낌 0~1, sk 빠진 때, holes 꺼진 자리, run 마지막 달리기, fin 고요 0~1 }
   ?bat=0~40 남은 배터리(=통화 초) · ?at=0~90 얼음 위 그 자리에서 시작(시험용) */
const LRI = { D0: 60, LEN: 90, SHORE: 10, N: 4, H: 8 };

/* ═════════ 보이는 것 ═════════ */
window.LRIceView = ({ T, U, LIB, Bag, scene, solid, cam, home, WIN, road, ground, outM, lampM }) => {
const clamp = LRW.clamp, ease = LRW.ease, mix = (a, b, k) => a + (b - a) * k, V = (x, y, z) => new T.Vector3(x, y, z), far = 1e6;
const u = { uRn: { value: Array.from({ length: LRI.N }, () => new T.Vector4(0, far, 0, 0)) }, uRt: { value: new Array(LRI.N).fill(0) }, uHo: { value: Array.from({ length: LRI.H }, () => new T.Vector4(0, far, 0, 0)) }, uSh: { value: 0 }, uFt: { value: V(0, 0, 0) }, uCd: { value: new T.Vector4() } };
/* 얼음: 검푸른 속 · 얼어붙은 옛 금 · 덮인 눈 · 촛불이 비친 긴 빛줄기 · 달려오는 금(uRn 가로·앞끝·밝기·무늬, uRt 시작점) · 발밑에 번지는 금(uFt 가로·자리·크기) · 꺼진 자리(uHo) */
const lake = new T.Mesh(new T.PlaneGeometry(700, 420, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -190), new T.ShaderMaterial({ uniforms: Object.assign({}, U, u), side: T.DoubleSide,
    vertexShader: LIB + 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: LIB + `uniform vec4 uRn[${LRI.N}],uHo[${LRI.H}],uCd;uniform float uRt[${LRI.N}],uSh;uniform vec3 uFt,uLo;varying vec3 vW;
float path(float s,float k){return (texture2D(uN,vec2(s*.021,k)).r-.5)*3.4+(texture2D(uN,vec2(s*.093,k+.31)).g-.5)*1.7+(abs(fract(s*.37+k)-.5)-.25)*.9;}
void main(){float s=uD-vW.z,sh=(texture2D(uN,vec2(vW.x*.013,.7)).r-.5)*9.+(texture2D(uN,vec2(vW.x*.07,.2)).g-.5)*2.;float ld=smoothstep(-1.,1.5,s-uSh-sh);
 vec2 q=vec2(vW.x,s);float ds=length(vW-cameraPosition),px=max(ds*ds/cameraPosition.y*.0011,.004),pw=ds*.0011+.004;                         // 멀수록 굵게 재서 자글거리지 않게
 float n=texture2D(uN,q*.017).r,m=texture2D(uN,q*.071).g,k=texture2D(uN,q*.31).b,wx=texture2D(uN,q*.05+.4).b;
 float snow=smoothstep(.50,.64,n*.62+m*.30+k*.10)*.92;snow=max(snow,smoothstep(7.,0.,uSh+sh-s+(m-.5)*6.));snow=max(snow,ld);snow=max(snow,smoothstep(8.,0.,s-${LRI.D0 - 6}.+(m-.5)*5.));  // 물가와 군데군데에 눈
 vec3 deep=vec3(.020,.042,.070)*(.7+.9*n)+vec3(.018,.034,.046)*k;
 vec2 w=q+(vec2(m,wx)-.5)*2.2;float c1=abs(texture2D(uN,w*.026).g-.5),c2=abs(texture2D(uN,w.yx*.055+.17).r-.5),lod=clamp(1.-ds*.012,.0,1.);
 float old=smoothstep(.012+px*.05,.0,c1)*.60+smoothstep(.009+px*.09,.0,c2)*.30*lod;old*=.45+.55*k;                                               // 오래전에 얼어붙은 하얀 금
 float bub=smoothstep(.80,.90,texture2D(uN,q*1.3).g)*smoothstep(.5,.62,wx)*lod*.5;
 vec3 a=deep+vec3(.20,.29,.36)*old+vec3(.13,.19,.24)*bub;a=mix(a,vec3(.46,.50,.56)*(.72+.42*k),snow);
 /* 달려오는 금 */
 float hot=0.,dark=0.;for(int i=0;i<${LRI.N};i++){vec4 r=uRn[i];if(r.z<=.003||s>uRt[i])continue;hot+=(1.-ld)*r.z*exp(-(vW.x-r.x)*(vW.x-r.x)*.10)*exp(-(s-r.y)*(s-r.y)*.012)*.70*smoothstep(6.,24.,ds);if(s<r.y)continue; /* 멀리 있을 땐 얼음 밑이 번쩍 */float d=abs(vW.x-r.x-path(s,r.w)),hd=smoothstep(9.,.0,s-r.y);
  float b=abs(texture2D(uN,q*vec2(.21,.13)+r.w).g-.5),tw=smoothstep(.028+px*.10,.0,b)*smoothstep(1.6+1.6*hd,.1,d);                                // 옆으로 튀는 잔금
  hot+=(1.-ld)*r.z*(smoothstep(.030+pw*1.4,.0,d)*(.85+1.6*hd)+tw*(.35+.7*hd)+exp(-d*d*1.4)*hd*.16);dark+=r.z*smoothstep(.09+pw,.02,abs(d-.05));}
 /* 발밑에 번지는 금 */
 vec2 f=q-uFt.xy;float R=length(f),A=atan(f.x,f.y),wb=(texture2D(uN,q*.55).r-.5);
 if(uFt.z>.004&&R<6.){float g=uFt.z*4.6,sp=abs(fract((A/6.2832+.5)*11.+wb*1.5)-.5)*R*.57,ri=abs(fract(R*1.05+wb*1.6)-.5);hot+=smoothstep(g,g*.55,R+wb*1.5)*(smoothstep(.030+pw,.0,sp)*1.15+smoothstep(.05+pw,.0,ri)*step(.45,fract(A*2.7+floor(R*1.05+.5)*.37))*.7)*(.5+.7*uFt.z);}
 /* 꺼진 자리: 검은 물과 부서진 테두리 */
 float wat=0.,rim=0.;for(int i=0;i<${LRI.H};i++){vec4 h=uHo[i];if(h.z<=.01)continue;vec2 e=q-h.xy;float t=atan(e.x,e.y),r=length(e)/h.z+(texture2D(uN,vec2(t*.16+h.w,h.w)).r-.5)*.55+(abs(fract(t*1.4+h.w)-.5)-.25)*.35;wat=max(wat,smoothstep(1.02,.98-pw*.3,r));rim=max(rim,smoothstep(1.45,1.0,r)*(1.-smoothstep(1.,.96,r)));}
 a=mix(a,vec3(.55,.66,.80),rim*.55);a=mix(a,vec3(.004,.008,.014),wat);snow*=1.-wat;
 vec3 L=vec3(.35,.385,.445)*uNt+lightAt(vW);vec3 c=a*L;
 /* 비침: 하늘과 촛불 */
 vec2 bp=(vec2(texture2D(uN,q*.13+uT*.0).r,k)-.5)*(.030+.05*snow)+wat*(vec2(texture2D(uN,q*.35+uT*.05).r,texture2D(uN,q*.35-uT*.04).g)-.5)*.16;vec3 vd=normalize(vW-cameraPosition),rd=reflect(vd,normalize(vec3(bp.x,1.,bp.y*1.3)));
 float fr=pow(1.-max(-vd.y,0.),4.)*(1.-snow*.93);c+=(uLo*1.5+vec3(.010,.016,.028))*fr;
 vec3 cl=normalize(uCd.xyz-vW);float ax=(rd.x/max(-rd.z,.05)-cl.x/max(-cl.z,.05)),ay=(rd.y-cl.y),sk=exp(-ax*ax*900.)*exp(-ay*ay*60.)*.55+exp(-ax*ax*9000.)*exp(-ay*ay*160.)*1.5;c+=vec3(1.,.50,.17)*uCd.w*sk*(1.-snow*.90)*(1.-ld)*(.65+.7*k);
 c+=vec3(.62,.82,1.)*min(hot,2.2)*.62*(1.-wat);c*=1.-min(dark,1.)*.35;
 gl_FragColor=vec4(fogIt(c,vW,.0032),1.);}` })); lake.frustumCulled = false; lake.visible = false; scene.add(lake);

/* 저수지 가의 것들: 얼음 위 자리(m)에 맞춰 놓음 */
const mesh = fn => { const b = new Bag(); fn(b); const m = b.mesh(solid); m.visible = false; m.frustumCulled = false; return m; };
const swan = mesh(b => { // 얼음에 갇힌 오리배: 뒤집어쓴 눈, 살짝 기울어짐
    const W = 0x7f8084, S = 0x9a9b9f; b.box(1.7, .55, 3.0, 0, .20, 0, W); b.box(1.5, .14, 2.6, 0, .53, 0, S); b.box(1.6, .12, 2.0, 0, 1.75, .35, 0x7a5b62); b.box(1.66, .16, 2.06, 0, 1.86, .35, S); for (const s of [-1, 1]) for (const z of [-.5, 1.2]) b.box(.06, 1.2, .06, s * .72, 1.15, z, 0x59616e);
    let p = V(0, .5, -1.35); for (const [y, z] of [[1.0, -1.75], [1.6, -1.72], [2.1, -1.45], [2.42, -1.62]]) { const e = V(0, y, z); b.rod(p, e, .17, W); p = e; } b.box(.36, .32, .5, 0, 2.46, -1.72, W); b.box(.18, .10, .34, 0, 2.40, -2.08, 0xa8693a); b.box(.38, .08, .46, 0, 2.65, -1.70, S); }), swan2 = swan.clone(); scene.add(swan2); swan2.frustumCulled = false;
const bank = mesh(b => { // 건너편 물가: 눈 둔덕 · 마른 갈대 · 겨울나무 · 불 꺼진 집들
    let sd = 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, hump = (x, z, w, h, d, c = 0x8f8f94) => b.add(new T.SphereGeometry(1, 14, 6, 0, 6.3, 0, 1.57), new T.Matrix4().makeScale(w, h, d).setPosition(x, -.1, z), c);
    for (let i = 0; i < 26; i++) { const x = (i - 13) * 9 + r() * 5; if (Math.abs(x) < 7) continue; hump(x, -1 - r() * 5, 5 + r() * 5, .5 + r() * .9, 2.4); }
    for (let i = 0; i < 190; i++) { const x = (r() - .5) * 150; if (Math.abs(x) < 4.5) continue; const z = 2.5 - r() * 4, h = 1.0 + r() * 1.5, l = (r() - .5) * .5; b.rod(V(x, 0, z), V(x + l, h, z + (r() - .5) * .3), .018, 0x5a5140); if (r() > .5) b.box(.07, .28, .07, x + l, h + .06, z, 0x4a3b2c); }
    const go = (a, d, len, w, k) => { const e = a.clone().addScaledVector(d, len); b.rod(a, e, w, 0x1d1e26); if (k) for (let i = 0; i < 3; i++) go(e, d.clone().add(V((r() - .5) * 1.5, r() * .4, (r() - .5))).normalize(), len * (.58 + r() * .2), w * .6, k - 1); };
    for (const [x, z, h] of [[-15, -4, 7.5], [-34, -9, 9], [16, -3, 6.5], [31, -8, 9.5], [-58, -6, 8], [55, -10, 9], [78, -5, 8]]) go(V(x, 0, z), V(0, 1, 0), h * .36, .14, 3);
    for (const [x, z, w, h] of [[-52, -30, 11, 4.4], [-78, -24, 9, 4], [49, -28, 12, 4.6], [84, -34, 10, 4.2], [-104, -30, 12, 5]]) { b.box(w, h, 8, x, h / 2, z, 0x1b202c); const s = new T.Shape(); s.moveTo(-w / 2 - .8, 0); s.lineTo(w / 2 + .8, 0); s.lineTo(0, 2.6); s.closePath(); b.add(new T.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false }), new T.Matrix4().makeTranslation(x, h, z - 4.5), 0x64666c); }
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) hump(s * (62 + r() * 16), 8 + i * 9, 16, 2 + r() * 3.5, 9, 0x3c3e46); }); // 양옆 물가
const sign = (() => { // 들머리의 경고판
    const c = document.createElement('canvas'); c.width = 512; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#6d6a62'; g.fillRect(0, 0, 512, 360); g.fillStyle = '#7d2a22'; g.fillRect(14, 14, 484, 128); g.fillStyle = '#d8d2c4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 92px Pretendard,"Noto Sans KR",sans-serif'; g.fillText('위 험', 256, 82); g.fillStyle = '#1d1b19'; g.font = '700 62px Pretendard,"Noto Sans KR",sans-serif'; g.fillText('얼음 위', 256, 200); g.fillText('들어가지 마시오', 256, 286);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(200,214,236,${Math.random() * .3})`; g.fillRect(Math.random() * 512, 360 - Math.random() ** 3 * 360, 3 + Math.random() * 16, 2 + Math.random() * 5); }
    const o = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(1.5, 1.05), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: 0x4a5670 })); m.position.set(0, 1.75, .06); const b = new Bag(); for (const s of [-1, 1]) b.box(.08, 2.3, .08, s * .55, 1.15, 0, 0x3a3f4a); b.box(1.6, .10, .2, 0, 2.32, 0, 0xb9c6da); const p = b.mesh(solid); o.add(p, m); o.visible = false; scene.add(o); return o; })();
const plates = []; { const g = new Bag(); g.add(new T.CylinderGeometry(1, .92, .16, 6), null, 0x7a8088); g.add(new T.CylinderGeometry(.86, .86, .03, 6), new T.Matrix4().makeTranslation(.03, .09, 0), 0x9c9ea2); const m = g.mesh(solid); m.visible = false; for (let i = 0; i < LRI.H; i++) { const c = i ? m.clone() : m; c.frustumCulled = false; if (i) scene.add(c); plates.push(c); } } // 꺼지며 기우는 얼음판

/* 화면에 덮는 그림: 위험할 때 가장자리가 얼어 옴 · 숨 · 물이 튐 · 까매짐 */
const wu = { uN: U.uN, uT: U.uT, uAsp: U.uAsp, uCold: { value: 0 }, uBr: { value: 0 }, uDk: { value: 0 } }, ui = new T.Scene();
{ const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: wu, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D uN;uniform float uT,uAsp,uCold,uBr,uDk;varying vec2 vU;
void main(){vec2 q=vec2(vU.x*uAsp,vU.y);float e=min(min(vU.x,1.-vU.x)*uAsp,min(vU.y,1.-vU.y)*1.15);
 float big=texture2D(uN,q*.55).r,mid=texture2D(uN,q*1.9+.3).g,fine=texture2D(uN,q*7.).b;vec2 w=q+(vec2(texture2D(uN,q*.8).g,texture2D(uN,q*.8+.37).b)-.5)*.16;
 float nee=max(0.,max(1.-abs(texture2D(uN,w*vec2(3.1,2.2)).r-.5)*26.,.8-abs(texture2D(uN,w.yx*vec2(5.7,4.1)+.2).g-.5)*20.))*(.3+1.*fine);
 float r=uCold*.40,k=smoothstep(r+.03,r-.13,e+(big-.5)*.24+(mid-.5)*.12-nee*.05*step(.02,uCold))*smoothstep(.0,.12,uCold);
 vec3 c=mix(vec3(.17,.19,.225),vec3(.50,.54,.60),clamp(nee*.75+(fine-.35)*.5+(mid-.5)*.3,0.,1.));float a=k*(.58+.30*nee+.25*(mid-.5));
 vec2 b=(vU-vec2(.5,.10))/vec2(.34/uAsp*1.5,.36);float br=uBr*smoothstep(1.1,.0,dot(b,b)+(texture2D(uN,q*.9+vec2(0.,-uT*.12)).r-.5)*1.1)*.5;c=mix(vec3(.60,.64,.70),c,a*(1.-br)/max(.001,a*(1.-br)+br));a=a+br*(1.-a);
 gl_FragColor=vec4(mix(c,vec3(0.),uDk),max(a,uDk));}` })); m.frustumCulled = false; ui.add(m); }

const SC = { fog: [.040, .055, .092], lo: [.040, .058, .104], hi: [.010, .017, .044], st: .05, stc: .30, fk: .62, snow: .45, mtn: .55 };
function look(st, v) { const w = st.w || {}, f = w.fin || 0; v.uCo = .3; v.uCov = 1.5; v.uNt = mix(.95, 1.12, f); if (!w.out) { v.uFk = 1.05; v.uMtn = 0; v.snow = .8; return; } v.uGf = .0015; v.uSt = mix(SC.st, -.14, f); v.snow = mix(SC.snow, .22, f); }
let gone = false; const own = [lake, swan, swan2, bank, sign, ...plates];
function frame(st, cur) {
    if (cur !== 'ice') { if (gone) { gone = false; for (const o of own) o.visible = false; road.visible = true; } return; }
    const w = st.w; gone = true; U.uVil.value = 0; U.uDs.value = w.out ? .55 : 1; U.uGs.value = w.gs; if (st.dead) U.uBm.value = 0; if (!w.out) { for (const o of own) o.visible = false; road.visible = true; return; }
    road.visible = outM.visible = lampM.visible = ground.visible = false; const Z = m => st.d - LRI.D0 - m, z = home.position.z, hy = home.children[1].visible ? WIN.b : WIN.a;
    lake.visible = true; u.uSh.value = LRI.D0 + LRI.LEN; bank.visible = true; bank.position.set(0, 0, Z(LRI.LEN)); u.uCd.value.set(hy[0] + home.position.x + .1, hy[1] - .3, z + .4, (st.cd || 0) * (.9 + .1 * Math.sin(st.t * 7.3) * Math.sin(st.t * 3.1)));
    swan.visible = Z(33) < 6; swan.position.set(5.6, -.12, Z(33)); swan.rotation.set(.03, .9, .10); swan2.visible = Z(61) < 6; swan2.position.set(-7.4, -.2, Z(61)); swan2.rotation.set(-.05, -2.3, -.13); sign.visible = Z(5) < 4; sign.position.set(-4.0, 0, Z(5)); sign.rotation.set(0, .32, .06);
    w.rn.forEach((r, i) => { u.uRn.value[i].set(r.x, r.s, r.a, r.k); u.uRt.value[i] = r.from; }); u.uFt.value.set(st.x - .35, st.d + 1.75, w.str); // 발밑의 금은 눈에 들어오게 조금 앞에
    for (let i = 0; i < LRI.H; i++) { const h = w.holes[i], p = plates[i], q = h ? st.t - h.t : 0; u.uHo.value[i].set(h ? h.x : 0, h ? h.s : far, h ? h.r * ease(clamp(q / .45)) : 0, h ? h.k : 0); p.visible = !!h && !h.foot && q < 2.4; if (!p.visible) continue; const a = Math.min(1.25, q * q * 1.7); p.position.set(h.x, .02 - .32 * q * q, st.d - h.s); p.scale.set(h.r * .86, 1, h.r * .86); p.rotation.set(Math.cos(h.k * 40) * a, h.k * 9, Math.sin(h.k * 40) * a); }
    const x = st.x - .35, sway = Math.sin(w.ph) * .02 * w.go, dx = hy[0] + home.position.x - x, aim = Math.atan2(dx, -z) * (w.shore ? 1 : .6), rn = w.rk || 0, lift = Math.atan2(hy[1] * .45, Math.max(12, -z)) * clamp((w.m - LRI.LEN) / 6), sh = st.shake || 0;
    cam.position.set(x + sway * 1.6 + Math.sin(st.t * 33) * .014 * sh, 1.55 - w.drop + Math.abs(Math.sin(w.ph)) * (.045 + .05 * rn) * w.go - .02 * w.go, 0);
    cam.rotation.set(-.085 - .115 * w.dg * (1 - rn) - .05 * rn + lift - w.drop * .30 + Math.sin(st.t * 1.3) * .004 + Math.sin(st.t * 29) * .010 * sh + Math.sin(st.t * 24) * .0022 * w.dg, -aim + Math.sin(st.t * .7) * .006 + Math.sin(st.t * 21) * .006 * sh, sway * (.5 + rn) + w.drop * .16 * w.side + Math.sin(st.t * 17) * .008 * rn, 'YXZ');
    U.uV.value = 1; wu.uCold.value = .06 + .30 * w.dg + .22 * w.str + w.wet * .5; wu.uBr.value = w.br;
}
/* 튀는 얼음 가루와 물 (lastride-fall.js의 가루 그림을 빌려 씀) */
function draw(st, { puff, put }) {
    const w = st.w; if (!w || !w.out) return; const h = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (const r of w.rn) if (r.a > .05 && r.run) for (let k = 0; k < 9; k++) { const q = (st.t * 2.6 + h(k, 3)) % 1, s = r.s + q * 5, zz = st.d - s; if (zz > -1.5) continue; const c = r.a * (1 - q) * .9, f = 1 + clamp((-zz - 6) / 30) * 3.4; put(r.x + (h(k, 5) - .5) * 1.6 * f, .08 + (.5 + h(k, 7)) * q * (1 - q) * 2.4 * f, zz, .62 * c, .85 * c, 1 * c, 0, 1, k + q * 7, (.05 + .04 * h(k, 8)) * f); }
    w.holes.forEach((o, i) => { const q = st.t - o.t; if (q > 2.2) return; puff(q, o.x, .1, st.d - o.s, 9, 700 + i, o.r * 1.2, .9, 1.1, .30, .22); for (let k = 0; k < 14; k++) { const a = h(k, i) * 6.28, v = (.5 + 1.6 * h(k, 11 + i)) * o.r, y = .05 + (2.2 + 2.6 * h(k, 13 + i)) * q - 4.9 * q * q; if (y > .02 && st.d - o.s < -2.2) put(o.x + Math.cos(a) * v * q * 1.5, y, st.d - o.s + Math.sin(a) * v * q * 1.5, .34, .48, .62, .3, 1, k + q * 9, .035 + .05 * h(k, 17)); } });
}
return { SC, look, frame, draw, ui };
};

/* ═════════ 놀이 ═════════ */
window.LRIce = (C, { hint, end, boom, E }) => {
const { clamp } = LRW, { $, Q, V, A, BASE, wait, until, sub, replies, pickReply, send, fade, phoneUp, thread, reunion, bat, AUTO } = C;
/* ── 숫자 한 곳 ── m · m/초 · 초 */
const K = { v0: .9, v1: 3.1, up: 1.05, slip: 4.4,                    // 걷기 시작 · 다 빨라졌을 때 · 1초에 빨라지는 만큼 · 멈추는 힘(클수록 덜 미끄러짐)
    still: .30, grace: .10, ask: .75, heal: .55,                       // 이보다 느리면 멈춘 것 · 봐주는 시간 · 발밑 금이 버티는 만큼(미끄러진 m) · 1초에 아무는 만큼
    call: 13, cut: 65, run: 74, runV: 3.9, colV: 2.55, back: 5.5,      // 통화 시작 · 아무리 늦어도 끊기는 곳 · 꺼지기 시작하는 곳 · 달리는 빠르기 · 따라오는 빠르기 · 처음 거리
    lost: 5, sink: 3 };                                              // 빠지면 잃는 배터리 · 빠져 있는 시간
const LINES = ['나 창가야. 초 켜 놨어. 보여?', '라면 물 올려 놨다. 너 오면 바로 넣게.', '…지금 무슨 소리야? 너 밖이야?', '장갑은 꼈지? 하나는 나 줘. 바꿔 끼기로 했잖아.', '천천히 와도 돼. 나 어디 안 가.', '다 오면 문자해. 문 열어 놓을게.'];
const btn = $('wk').querySelector('.go'); let held = 0;
const walking = () => C.S && C.S.w && C.S.w.on, press = v => { held = v; btn.classList.toggle('held', !!v); }, KEY = { ArrowUp: 1, KeyW: 1, Space: 1, Enter: 1 };
addEventListener('keydown', e => { if (!KEY[e.code] || !walking()) return; e.preventDefault(); if (!held) press(1); }); addEventListener('keyup', e => { if (KEY[e.code]) press(0); }); addEventListener('blur', () => press(0)); document.addEventListener('visibilitychange', () => press(0));
for (const b of [btn, $('cv')]) { b.addEventListener('pointerdown', e => { if (!walking()) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} press(1); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => press(0)); b.addEventListener('contextmenu', e => { if (walking()) e.preventDefault(); }); } // 화면 아무 데나 눌러도 걸음
const tap = label => new Promise(ok => { const S = C.S, b = $('wdo'), go = () => { if (S !== C.S || !b.classList.contains('on')) return; b.classList.remove('on'); b.onclick = S.key = null; b.blur(); ok(); }; b.textContent = label; b.classList.add('on'); b.onclick = S.key = go; if (AUTO >= 0) go(); });

function layout(S) {
    S.stop = S.stopZ = LRI.D0 + LRI.LEN + LRI.SHORE + 13; S.segs = [{ name: 'ice', from: -1e6, to: 1e6 }]; S.mk = { home: S.stop, wall: 46 }; S.x = -2; S.v = 6; S.cd = S.lit = 1; S.dark = 9; S.off = 1.02; S.lm = new Array(12).fill(0); S.lb = new Array(12).fill(0); press(0); document.body.classList.remove('muf');
    S.w = { out: 0, on: 0, m: 0, go: 0, ph: 0, gs: 0, br: 0, dg: 0, str: 0, drop: 0, side: 1, wet: 0, fin: 0, rk: 0, run: 0, shore: 0, T: 0, falls: 0, passed: 0, near: 0, ev: null, next: 0, bag: [], sk: 0, holes: [], bat: 0, line: 0, li: 0, say: null, col: 0, rn: Array.from({ length: LRI.N }, (_, i) => ({ x: 0, s: 1e6, from: 0, a: 0, k: i * .23, run: 0 })), ri: 0 };
}
async function ice() {
    const S = C.S, w = S.w, G = C.G; w.bat = clamp(Q.has('bat') ? +Q.get('bat') : 40, 0, 40); $('wdo').classList.remove('on'); $('wk').classList.remove('on'); S.thru = 1; S.top = 6; S.v = 6; bat(Math.max(1, w.bat)); $('phone').classList.remove('nav'); $('hint').classList.add('off');
    for (const [z, h] of V.BANKS.slice(0, -1)) if (z < S.mk.wall - 3) until(() => S.d > S.mk.wall - z - 3).then(() => { S.jv += 2 + h * 8; S.shake = Math.max(S.shake, .12 + h * .35); A.plow(.35 + h); });
    if (!Q.has('at')) { await until(() => S.d > S.mk.wall - 27); S.top = 3.6; await until(() => S.d > S.mk.wall - 9.4); S.top = 0; S.dead = 1; A.stall(); S.jv += 9; await until(() => S.v < .1); S.v = 0; S.cab = .34; await wait(1.4);
        sub('길은 여기까지. 저수지만 건너면 그 사람 집이다.', 'think', 3.4); await wait(1); await tap('차 문을 연다'); $('fade').classList.add('on'); A.creak(); await wait(1.2); A.carDoor(); await wait(.8); }
    S.dead = 1; S.segs = [{ name: 'lake', from: -1e6, to: 1e6 }]; w.out = 1; S.cab = null; S.d = LRI.D0 + clamp(+Q.get('at') || 0, 0, 89); S.top = S.v = S.shake = S.vx = 0; w.next = S.t + 1e9; $('wk').classList.add('on'); await wait(.5); $('fade').classList.remove('on'); await wait(1.1); w.on = 1; w.T = 0; hint('↑ 꾹 = 걷기 · 휴대폰은 화면 꾹 (오래 누르면 빨라져요)', 5);
    if (w.m < 2) { await until(() => w.m > 5); w.next = S.t; await until(() => w.ev); hint('얼음이 갈라진다! 손을 떼고 멈춰요', 3); await until(() => !w.ev); if (!w.falls) hint('지나갔다. 다시 걸어요', 2.4); } else w.next = S.t + 1.5;
    await until(() => w.m >= LRI.LEN + LRI.SHORE - .1); w.on = 0; press(0); S.v = S.top = 0; $('wk').classList.remove('on'); $('hint').classList.add('off'); await wait(1.4);
    G.arr = Math.min(1438, BASE.ice + 6 + G.pen); bat(1); thread('♥'); phoneUp(true); await wait(1); const Y = C.L0.yesterday; await pickReply([{ label: Y.arrive }]); await send(Y.arrive); await replies([{ type: 'msg', text: Y.open, delay: 900 }]); await wait(1.8); phoneUp(false); await wait(.8);
    await reunion(); A.hush(); await fade(true); await wait(1); end('여기까지가 1단계예요 (다리 탈출 · 얼음 위에서)');
}

/* ───────── 금: 멀리서 울고 → 달려와 → 발밑에 머물다 → 지나감 ───────── */
const KIND = { // T 달려오는 시간 · h 멈춰 있어야 하는 시간 · gap 다음까지
    first: () => ({ T: 2.5, h: 1.8, gap: 2.8 }), slow: () => ({ T: 1.75 + Math.random() * .35, h: 2.0 + Math.random() * .7, gap: 2.4 + Math.random() * 1.7 }),
    quick: () => ({ T: 1.05, h: 1.4, gap: 2.6 + Math.random() * 1.4 }), twice: () => ({ T: 1.5, h: 1.3, gap: .55, then: 'again' }), again: () => ({ T: .85, h: 1.7, gap: 3 + Math.random() }),
    veer: () => ({ T: 1.7, h: 0, veer: 1, gap: .9 + Math.random() * .8 }), echo: () => ({ T: 1.3, h: 0, echo: 1, gap: .8 + Math.random() * 1.4 }) }; // veer 오다가 옆으로 빠짐 · echo 소리만
function come(S, w) {
    let k = w.then; w.then = null; if (!k) { if (!w.n0) k = 'first'; else if (w.m < 38) k = 'slow'; else { if (!w.bag.length) w.bag = ['echo', 'twice', 'quick', 'veer', 'slow', 'quick'].sort(() => Math.random() - .5); k = w.bag.pop(); } } w.n0 = 1;
    const e = w.ev = Object.assign({ k, t: S.t }, KIND[k]()), soft = 1 + .10 * Math.min(3, w.falls); e.T *= soft; w.then = e.then; A.ice('sing', k === 'echo' ? 1 : .8, 1.15 - .2 * Math.random()); if (e.echo) return;
    const r = e.r = w.rn[w.ri++ % LRI.N]; r.x = S.x - .35 + (Math.random() - .5) * .9; r.k = Math.random(); r.from = S.d + 62; r.s = S.d + 60; r.a = 1; r.run = 1; r.vx = 0; e.tick = 0;
}
function fall(S, w) { // 한 발이 빠짐
    w.sk = S.t; w.falls++; w.str = 1; w.side = Math.random() < .5 ? -1 : 1; S.v = 0; S.shake = 1; w.bat = Math.max(w.line || w.li === 0 ? 1 : 0, w.bat - K.lost); if (!w.shut) bat(Math.max(1, Math.round(w.bat))); hole(S, w, S.x - .35 + w.side * .5, S.d + 1.5, .85, 1); boom('glass', 1); boom('splash', 1); boom('crash', .4); if (w.ev) { w.ev.h = 0; w.ev.T = 0; } if (w.falls === 1) hint(w.run ? '멈추면 꺼져요! 계속 달려요' : '금이 발밑에 있을 땐 움직이면 빠져요', 3);
}
function hole(S, w, x, s, r, foot) { const o = { x, s, r, t: S.t, k: Math.random(), foot }; if (w.holes.length >= LRI.H) w.holes.shift(); w.holes.push(o); }
function step(S, dt) {
    const w = S.w; w.gs += dt; if (!w.out) return; w.m = S.d - LRI.D0; const v0 = S.v, on = w.on && !w.sk;
    for (const r of w.rn) if (!r.run) r.a = Math.max(0, r.a - dt * .55); w.str = Math.max(0, w.str - dt * (w.sk ? .25 : K.heal)); w.wet = Math.max(0, w.wet - dt * .4); w.br = Math.max(0, w.br - dt * .55);
    /* 빠져 있는 동안: 쑥 → 허우적 → 올라옴 */
    if (w.sk) { const q = S.t - w.sk; w.drop = .62 * clamp(q / .12) * (1 - LRW.ease(clamp((q - 1.5) / 1.0))) + (q > .3 && q < 1.6 ? .05 * Math.sin(q * 11) : 0); if (q < .2) w.wet = 1; S.v = 0; if (q > K.sink) { w.sk = 0; w.drop = 0; w.str = 0; if (w.run) w.col = Math.min(w.col, w.m - 4.5); else w.next = Math.max(w.next, S.t + 1.6); } }
    /* 걸음: 오래 누르면 빨라지고, 떼면 미끄러지다 섬 */
    const go = on && held, top = w.shore ? 1.35 : w.run ? K.runV : K.v1; if (go) S.v = S.v < K.v0 ? Math.min(K.v0, S.v + dt * 5) : Math.min(top, S.v + dt * (w.run ? 3.2 : K.up)); else if (!w.sk) S.v = Math.max(0, S.v - dt * K.slip); if (S.v > top) S.v -= Math.min(S.v - top, dt * 3); S.top = S.v;
    const g = S.v > .2 && held ? 1 : 0; w.go += (g - w.go) * Math.min(1, dt * 7); if (g) { const p = w.ph; w.ph += dt * (3.0 + 2.0 * S.v); if (Math.floor(p / Math.PI) !== Math.floor(w.ph / Math.PI)) { A.step(w.shore ? .9 : .55 + .12 * S.v); if (!w.shore && Math.random() < .25) A.ice('tick', .12, 1.5); } }
    w.rk += ((w.run && !w.shore ? 1 : 0) - w.rk) * Math.min(1, dt * 3); if (!w.on) return; w.T += dt;
    /* 금 */
    const e = w.ev; let hot = 0, want = 0; if (!e && !w.run && !w.shore && S.t >= w.next && !w.sk && w.m < K.run - 5) come(S, w);
    if (e) { const q = S.t - e.t, r = e.r, u = clamp(q / Math.max(.01, e.T)); if (e.echo) { want = .15; if (q > e.T) done(S, w, e); }
        else if (e.veer) { want = .3 * (1 - u) + .1; r.s = S.d + 60 * (1 - .72 * Math.pow(u, 1.3)); if (u >= 1) { r.run = 0; A.ice('tick', .5, .8); done(S, w, e); } }
        else if (u < 1) { want = .25 + .5 * u; r.s = S.d + .6 + 59 * (1 - Math.pow(u, 1.45)); }
        else { hot = q < e.T + e.h; want = 1; if (!e.in) { e.in = 1; r.s = S.d - 4; A.ice('tick', 1, .8); A.fall('glass', .30); S.shake = Math.max(S.shake, .35); w.str = Math.max(w.str, .22); e.beat = S.t + .25; } r.s = Math.min(r.s, S.d - 4); if (hot && S.t > e.beat) { e.beat = S.t + 3.3; A.ice('heart', 1); } if (!hot) { r.run = 0; w.passed++; if (e.max > .55) w.near++; done(S, w, e); } }
        if (r && r.run && u < 1 && S.t > e.tick) { e.tick = S.t + .16 - .09 * u; A.ice('tick', .10 + .55 * u * u, .9 + .7 * Math.random()); } } // 가까워질수록 촘촘하고 크게
    if (hot && !w.sk) { if (S.v > K.still && S.t > e.t + e.T + K.grace) { const s0 = w.str; w.str += (S.v * dt / K.ask) * (go ? 1.25 : .8) + dt * (K.heal + .15); e.max = Math.max(e.max || 0, w.str); if (Math.floor(s0 * 6) !== Math.floor(w.str * 6)) { A.ice('tick', .5 + .5 * w.str, 1.2); S.shake = Math.max(S.shake, .25); } if (w.str >= 1) { fall(S, w); hot = 0; } } else w.str = Math.max(w.str, .20); }
    w.dg += (want - w.dg) * Math.min(1, dt * (want > w.dg ? 5 : 2.6));
    /* 마지막: 규칙이 뒤집힘. 멈추면 꺼짐 */
    if (!w.run && w.m >= K.run && !e) { w.run = 1; w.col = w.m - K.back; w.hs = w.m; hush(w); boom('rumble', 1, .8); boom('crash', .8); A.ice('sing', 1.3, .75); hint('얼음이 꺼진다! 멈추지 말고 달려요', 3); btn.classList.add('ask'); for (let i = 0; i < LRI.N; i++) { const r = w.rn[i]; r.x = S.x + (i - 1.5) * 1.5; r.k = Math.random(); r.s = S.d - 6; r.from = S.d + 2; r.a = .9; r.run = 1; } }
    if (w.run && !w.shore) { for (const r of w.rn) r.from = Math.min(LRI.D0 + LRI.LEN + 2, r.from + dt * (S.v + 7)); if (!w.sk) w.col += dt * K.colV; const gap = w.m - w.col; w.str = Math.max(w.str, clamp(1.0 - gap / 5) * .9); S.shake = Math.max(S.shake, .18 + .3 * clamp(1 - gap / 6)); w.dg += (.6 - w.dg) * Math.min(1, dt * 4);
        if (w.m > w.hs && w.m < LRI.LEN - 5) { w.hs = w.m + 1.5 + Math.random() * .7; const s = Math.random() < .5 ? -1 : 1, r = .7 + Math.random() * 1.0; hole(S, w, S.x - .35 + s * (r + .75 + Math.random() * 1.8), S.d + 4.5 + Math.random() * 4, r); boom(Math.random() < .5 ? 'thump' : 'crash', .5, .5); A.fall('splash', .55); }
        if (gap < .4 && !w.sk) fall(S, w); }
    if (!w.shore && w.m >= LRI.LEN) { w.shore = 1; w.run = 0; w.ev = null; w.str = 0; btn.classList.remove('ask'); for (const r of w.rn) r.run = 0; boom('splash', .5); hush(w); $('hint').classList.add('off'); }
    if (w.shore) { w.fin = Math.min(1, w.fin + dt / 3); w.dg += -w.dg * Math.min(1, dt * 2); if (!w.bt || S.t - w.bt > 3.4) { w.bt = S.t; w.br = .7; A.breath(1); } } else if (go && !w.run && S.v > 1.6 && S.t - (w.bt || 0) > 2.3) { w.bt = S.t; w.br = .35; }
    talk(S, w, dt);
}
function done(S, w, e) { w.ev = null; w.next = S.t + e.gap; }
/* ───────── 통화: 멈춰 있을 때만 그의 목소리가 들림. 움직이면 발소리에 묻힘 ───────── */
function hush(w) { if (!w.line) return; w.line = 0; w.shut = 1; C.S.line = 0; w.say = null; sub(''); document.body.classList.remove('muf'); A.hang(); bat(1); if (w.m < K.run) wait(1.2).then(() => { if (w.on && !w.run) sub('…끊겼다.', 'think', 2.2); }); }
function talk(S, w, dt) {
    if (!w.line) { if (!w.shut && w.m > K.call && w.bat >= 3 && !w.ev && !w.sk) { w.line = 1; w.li = 0; S.line = 1; w.ns = S.t + .9; A.pickup(); } return; }
    w.bat -= dt; const b = Math.max(1, Math.round(w.bat)); if (b !== w.bs) { w.bs = b; bat(b); } if (w.bat < 1.2 || w.m > K.cut) return hush(w);
    const still = S.v < K.still && !w.sk; document.body.classList.toggle('muf', !!w.say && !still);
    if (!w.say) { if (S.t > w.ns && w.li < LINES.length && w.bat > 2.5) { const t = LINES[w.li++]; w.say = { h: 0, d: 1.0 + t.length * .062 }; sub('그  ' + t, 'say'); if (w.li === 1) hint('멈춰 있을 때만 그의 목소리가 들려요', 3.4); } }
    else { if (still) w.say.h += dt; if (w.say.h >= w.say.d) { w.say = null; w.ns = S.t + .7; sub(''); document.body.classList.remove('muf'); if (w.li >= LINES.length) wait(.4).then(() => hush(w)); } }
}
return { layout, ice, step, K, press };
};

/* ❄️ 마지막 퇴근길 — 화면(B 영화 느낌 확정 12/22, docs/dev/commute/lastride.md 12-4)
   바깥 3D 6장면(시내·외곽·갈림길·강 다리·편의점·마지막 길) + 차 안 그림 한 장 + 영화 색감 한 번.
   이야기·조작은 lastride-look-play.js. 여기서 내보내는 것: window.LRLook { setScene, frame, spotOf, SCENES, renderer, resize } */
(() => {
'use strict';
const Q = new URLSearchParams(location.search), $ = i => document.getElementById(i), WARM = !!window.LRWarmView; // WARM: ?warm=1 새 놀이 방식(lastride-warm.js)
const T = THREE, W = 1920, H = 1080;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const CPU = { willReadFrequently: true };                                          // 큰 그림은 CPU로 그려야 GPU가 안 막힘
const renderer = new T.WebGLRenderer({ canvas: $('cv'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.autoClear = false; renderer.info.autoReset = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 16 / 9, 0.3, 1600);

/* ───────── 미리 구워 두는 무늬 ───────── */
function noiseTex(n) { // 이어지는 구름 무늬 (r·g·b = 서로 다른 fbm)
    const out = new Uint8Array(n * n * 4);
    for (let c = 0; c < 3; c++) {
        const acc = new Float32Array(n * n);
        for (let o = 0, f = 4, a = 0.5; o < 6; o++, f *= 2, a *= 0.5) {
            const g = Array.from({ length: f * f }, rnd);
            for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
                const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0, s = t => t * t * (3 - 2 * t), a1 = s(u - i), b1 = s(v - j);
                const G = (p, q) => g[(q % f) * f + p % f];
                acc[y * n + x] += a * ((G(i, j) * (1 - a1) + G(i + 1, j) * a1) * (1 - b1) + (G(i, j + 1) * (1 - a1) + G(i + 1, j + 1) * a1) * b1);
            }
        }
        for (let i = 0; i < n * n; i++) out[i * 4 + c] = Math.max(0, Math.min(255, (acc[i] - 0.18) * 400));
    }
    for (let i = 3; i < out.length; i += 4) out[i] = 255;
    return tile(out, n, T.LinearFilter);
}
function tile(d, n, f) {
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = f; t.minFilter = f; t.needsUpdate = true; return t;
}
const NOISE = noiseTex(256);

/* ───────── 바깥 세상 ───────── */
/* 장면별 숫자표: fog 안개색 · glow 지평선 온기 · lo/hi 하늘 아래/위 · sky [시작,끝 높이] · st 폭풍 벽 높이 · stc 벽 밝기 · mtn 산 · wh 하얗게 덮임 · fk 안개 짙기 · lamp 가로등 · shop 가게 불빛 · cov 길에 쌓인 눈 · snow 눈 양 */
const SCENES = {
    office: { fog: [.40, .41, .47], glow: [.16, .09, .03], lo: [.70, .66, .66], hi: [.34, .37, .47], sky: [-.02, .5], st: -.02, stc: 1.1, mtn: 0, wh: 0, fk: .9, lamp: .5, shop: 1, cov: .8, snow: .45 },
    table:  { fog: [.075, .10, .165], glow: [0, 0, 0], lo: [.052, .076, .145], hi: [.012, .020, .055], sky: [.05, .5], st: .02, stc: .8, mtn: 0, wh: 0, fk: .75, lamp: 0, shop: 0, cov: .8, snow: .6 },
    room:   { fog: [.075, .10, .165], glow: [0, 0, 0], lo: [.052, .076, .145], hi: [.012, .020, .055], sky: [.05, .5], st: .02, stc: .8, mtn: 0, wh: 0, fk: .75, lamp: 0, shop: 0, cov: .8, snow: .6 },
    yest:   { fog: [.085, .090, .165], glow: [.34, .17, .07], lo: [.20, .165, .27], hi: [.018, .028, .085], sky: [-.02, .42], st: -.06, stc: .5, mtn: 0, wh: 0, fk: .45, lamp: 1, shop: 1, cov: .22, snow: 0 }, // 어제: 맑은 저녁, 별
    city:   { fog: [.235, .19, .27], glow: [.46, .20, .05], lo: [.66, .33, .20], hi: [.045, .06, .16], sky: [-.02, .40], st: -.06, stc: .5, mtn: 0, wh: 0, fk: .8, lamp: 1, shop: 1, cov: .40, snow: .3 },
    out:    { fog: [.23, .28, .39], glow: [.10, .06, .015], lo: [.10, .14, .25], hi: [.016, .028, .075], sky: [.12, .5], st: .035, stc: .95, mtn: 1, wh: 0, fk: 1, lamp: .8, shop: 0, cov: 1.0, snow: 1 },
    cross:  { fog: [.225, .275, .385], glow: [.07, .045, .01], lo: [.075, .11, .20], hi: [.016, .028, .075], sky: [.12, .5], st: .055, stc: .95, mtn: 1, wh: 0, fk: 1.1, lamp: .8, shop: 0, cov: 1.05, snow: .8 },
    bridge: { fog: [.235, .285, .385], glow: [.10, .055, .01], lo: [.075, .11, .21], hi: [.018, .03, .08], sky: [.2, .5], st: 0, stc: 1, mtn: 0, wh: 0, fk: 1, lamp: 1, shop: 0, cov: .8, snow: .65 },
    // 다리에서 정전된 뒤로는 세상이 캄캄함: 내 전조등과, 저 끝의 불빛 하나뿐
    shut:   { fog: [.046, .058, .085], glow: [0, 0, 0], lo: [.030, .042, .076], hi: [.008, .014, .036], sky: [.2, .6], st: .10, stc: .20, mtn: 0, wh: 0, fk: 1.3, lamp: 0, shop: 0, cov: 1.4, snow: .75 },
    store:  { fog: [.044, .055, .080], glow: [0, 0, 0], lo: [.028, .038, .068], hi: [.008, .013, .032], sky: [.2, .6], st: .16, stc: .17, mtn: 0, wh: 0, fk: 1.4, lamp: 0, shop: 0, cov: 1.5, snow: .8 },
    last:   { fog: [.024, .031, .049], glow: [0, 0, 0], lo: [.017, .023, .040], hi: [.006, .009, .021], sky: [0, .6], st: .10, stc: .10, mtn: 0, wh: 0, fk: 1.2, lamp: 0, shop: 0, cov: 1.5, snow: 1 },
    lost:   { fog: [.25, .28, .335], glow: [0, 0, 0], lo: [.19, .225, .29], hi: [.12, .155, .22], sky: [0, .6], st: 1, stc: .62, mtn: 0, wh: 1, fk: 4.2, lamp: 0, shop: 0, cov: 1.5, snow: 1 } // 대피소로 갔던 길의 끝(엔딩 ③): 불빛도 길도 안 보이는 눈보라
};
const v3 = () => ({ value: new T.Vector3() });
const U = { uT: { value: 0 }, uD: { value: 0 }, uX: { value: 0 }, uOff: { value: 0 }, uRed: { value: 0 }, uRedZ: { value: -400 }, uBlink: { value: 0 }, uN: { value: NOISE }, uAsp: { value: 16 / 9 }, uSg: { value: null }, uLm: { value: new Array(12).fill(1) }, uNt: { value: 1 }, uNg: { value: 1 },
    uFog: v3(), uGlow: v3(), uLo: v3(), uHi: v3(), uSky: { value: new T.Vector2() }, uSt: { value: 0 }, uStc: { value: 1 }, uMtn: { value: 0 }, uWh: { value: 0 }, uFk: { value: 1 }, uLamp: { value: 1 }, uShop: { value: 0 }, uCov: { value: .8 }, uIn: { value: 0 }, uSn: { value: new T.Vector2() }, uSkyW: { value: 0 }, uCa: { value: 0 }, uPt: { value: new T.Vector4() }, uPc: v3(), uBm: { value: 1 }, uClip: { value: new T.Vector3(-1e6, 1e6, 1) }, uYw: { value: 0 }, uVil: { value: 1 }, uGap: { value: new T.Vector2(1e9, 1e9) } };
if (WARM) U.uGs = { value: 0 }, U.uDs = { value: 0 }, /* 눈밭의 푸른 기를 누름(걷기) */ U.uHl = { value: Array.from({ length: 8 }, () => new T.Vector4(1e9, 1e9, 0, 0)) }, U.uHw = { value: new Array(8).fill(2.1) }; /* 구멍 반너비 */ // 다리 탈출에서 꺼진 차선: [시작 m, 끝 m, 가로 자리, 1이면 뚫림]
const LIB = `
uniform float uT,uD,uX,uOff,uRed,uRedZ,uBlink,uFk,uLamp,uShop,uCov; uniform sampler2D uN; uniform vec3 uFog,uGlow,uPc; uniform vec4 uPt; uniform float uBm,uYw,uVil; uniform vec2 uGap; uniform vec3 uClip;
bool cut(float z){float s=uClip.z*(uD-z);return s<uClip.x||s>uClip.y;} // 이 풍경이 있는 길 구간(m) 밖인가 (z: 앞 화면 1, 룸미러 -1)
${WARM ? `uniform vec4 uHl[8];uniform float uHw[8];bool pit(vec3 w){if(w.y>3.)return false;float s=uClip.z*(uD-w.z),j=sin(w.x*3.1)*.45+sin(w.x*7.7+s)*.2,k=sin(s*2.3)*.3+sin(s*6.1)*.14;for(int i=0;i<8;i++){vec4 h=uHl[i];if(h.w>=1.&&s+j>h.x&&s+j<h.y&&abs(w.x-h.z)+k<uHw[i])return true;}return false;}` : ''}
bool hole(vec3 w){${WARM ? 'if(pit(w))return true;' : ''}float s=uClip.z*(uD-w.z)+sin(w.x*1.9)*.5+sin(w.x*5.3)*.25;return s>uGap.x&&s<uGap.y;} // 무너져 뚫린 다리 구간
const vec3 AMB=vec3(1.,.66,.32);
uniform float uLm[12],uNt,uNg;float lmp(float z){return uLm[int(clamp(floor((mod(uD,40.)-z)/40.+.5),0.,11.))];} // 가로등 하나하나의 밝기(다리에서 하나씩 꺼짐)
float h1(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
${WARM ? 'uniform float uDs;' : ''}
vec3 fogIt(vec3 c,vec3 w,float k){${WARM ? 'c.b=min(c.b,mix(9.,max(c.r,c.g)*1.22,uDs));' : ''}float d=length(w-cameraPosition);return mix(c,uFog+uGlow*exp(-abs(w.x)*.02),1.-exp(-pow(d*k*uFk,1.35)));}
float lamps(vec3 w){float z=mod(w.z-uD+20.,40.)-20.;vec2 a=vec2(abs(w.x)-8.2,w.y-7.6);return uLamp*lmp(w.z)/(1.+(dot(a,a)+z*z)*.055);}
float beam(vec3 w){float c=cos(uYw),sn=sin(uYw),d=(w.x-uX)*sn-w.z*c;float l=((w.x-uX)*c+w.z*sn)/(1.6+max(d,0.)*.17);return uBm*smoothstep(2.,9.,d)*exp(-d*.038)*exp(-l*l*1.5);}
vec3 lightAt(vec3 w){vec3 q=w-uPt.xyz;
 return AMB*lamps(w)*1.7+vec3(1.,.86,.62)*beam(w)*1.25+vec3(1.,.13,.05)*uRed*.75/(1.+pow(distance(w,vec3(0.,6.,uRedZ)),2.)*.012)
 +uPc*uPt.w/(1.+dot(q,q)*.035)+vec3(1.,.70,.40)*uShop*.55*smoothstep(7.,14.,abs(w.x))*exp(-max(w.y,0.)*.25);}
`;
const mat = (vs, fs, o = {}) => new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: LIB + vs, fragmentShader: LIB + fs, side: T.DoubleSide }, o));

/* 촛불 하나: 심지 끝이 (0,0), q는 m 단위. k 세기 · s 흔들림이 서로 다르게 */
const FLAME = `vec3 flame(vec2 q,float k,float s){float w=texture2D(uN,vec2(uT*.19+s,s*.7)).r-.5,b=texture2D(uN,vec2(s,uT*.43)).g-.5,H=.050*(1.+b*.30),y=q.y/H,R=.0200*pow(clamp(y,0.,1.),.5)*pow(1.-clamp(y,0.,1.),.75);
 float x=abs(q.x-w*.045*clamp(y,0.,1.5)*clamp(y,0.,1.5)),i=smoothstep(R+.0012,R*.45,x)*step(0.,y)*step(y,1.),d=length(vec2(q.x,(q.y-.02)*.85));
 vec3 c=mix(vec3(1.,.44,.09),vec3(1.,.88,.56),smoothstep(R,0.,x)*smoothstep(.02,.35,y));c=mix(vec3(.16,.26,.95)*.6,c,smoothstep(.02,.22,y));
 return (c*i*1.7+vec3(1.,.50,.17)*(.34*exp(-d*34.)+.085*exp(-d*9.))*(1.+b*.5))*k;}
`;
const flick = (t, s) => .93 + .05 * Math.sin(t * 7.3 + s) * Math.sin(t * 2.9 + s * 3) + .03 * Math.sin(t * 13.1 + s * 5); // 촛불이 방을 비추는 밝기의 흔들림

/* 도형을 하나로 합치는 작은 도구 (그리기 횟수 줄이기) */
class Bag {
    constructor() { this.p = []; this.n = []; this.c = []; }
    add(geo, m, col, glow = 0) {
        const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m);
        if (!this.smooth || /Box|Plane|Shape|Extrude/.test(geo.type)) g.computeVertexNormals(); // smooth: 둥근 물건은 매끈하게
        this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
        const c = new T.Color(col); for (let i = 0; i < g.attributes.position.count; i++) this.c.push(c.r, c.g, c.b, glow);
    }
    tint(geo, m, fn, glow) { // 점마다 색(또는 무늬 자리)을 따로: fn(x, y, z) → [r, g, b]
        const p = geo.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...fn(p.getX(i), p.getY(i), p.getZ(i))); geo.setAttribute('cc', new T.Float32BufferAttribute(c, 3)); const k = this.c.length; this.add(geo, m, 0, glow);
        const q = geo.index ? geo.index.array : [...Array(p.count).keys()]; for (let i = 0; i < q.length; i++) for (let j = 0; j < 3; j++) this.c[k + i * 4 + j] = c[q[i] * 3 + j];
    }
    box(w, h, d, x, y, z, col, glow, rz = 0, rx = 0) { this.add(new T.BoxGeometry(w, h, d), new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, 0, rz)).setPosition(x, y, z), col, glow); }
    rod(a, b, r, col) {
        const d = b.clone().sub(a), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
        this.add(new T.CylinderGeometry(r, r, d.length(), 5, 1, true), new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1)), col);
    }
    mesh(m) {
        const g = new T.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n));
        f('position', this.p, 3); f('normal', this.n, 3); f('aC', this.c, 4);
        const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o;
    }
}
/* 공통 재질: 위를 보는 면엔 눈, 가로등·전조등 빛, glow: 1=항상 켜짐 2=비상등 3=빨간불 */
const solid = mat(`attribute vec4 aC;varying vec4 vC;varying vec3 vW,vN;
void main(){vC=aC;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec4 vC;varying vec3 vW,vN;void main(){if(cut(vW.z)||hole(vW))discard;
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 float sn=smoothstep(.45,.75,n.y+(texture2D(uN,vec2(vW.x,vW.z-uD)*.13).r-.5)*.4);
 vec3 a=mix(vC.rgb,vec3(.74,.80,.90),sn*step(vC.a,.5)*clamp(uCov+.05,0.,1.));
 vec3 c=a*(vec3(.24,.30,.44)*uNt*(.65+.45*n.y)+lightAt(vW)*(.55+.45*max(0.,max(n.y,n.z))));
 c=min(c,.45+(c-.45)*.42*step(.45,c));
 float g=vC.a;if(g>3.5)c=vC.rgb*mix(.10,1.35,lmp(vW.z));else if(g>2.5)c=mix(vC.rgb*.12,vec3(1.35,.22,.12),uRed);else if(g>1.5)c=mix(vC.rgb*.25,vec3(1.4,.62,.12),uBlink);else if(g>1.1)c=vC.rgb*mix(.05,1.35,uVil);else if(g>.5)c=vC.rgb*1.35; // 1.2 = 동네 창문(정전되면 꺼짐)
 gl_FragColor=vec4(fogIt(c,vW,g>.5?.0021:.0042),1.);}`);

// 하늘 + 산 + 다가오는 하얀 벽
const sky = new T.Mesh(new T.PlaneGeometry(5200, 2200), mat(`varying vec2 vP;varying vec3 vR;void main(){vP=position.xy/900.;vR=vec3(position.xy,-900.)*mat3(viewMatrix);gl_Position=projectionMatrix*vec4(position.x,position.y+25.,-900.,1.);}`,
`uniform vec3 uLo,uHi;uniform vec2 uSky;uniform float uSt,uStc,uMtn,uWh,uCa,uSkyW;varying vec2 vP;varying vec3 vR;float f(vec2 p){return texture2D(uN,p).r;}
void main(){vec2 p=mix(vP,vec2(atan(vR.x,-vR.z),vR.y/length(vR.xz)),uSkyW);float t=uT*.0016; // uSkyW: 고개를 돌려도 하늘은 제자리
 vec3 c=mix(uLo,uHi,smoothstep(uSky.x,uSky.y,p.y));
 float st=step(.9985,h1(floor(p*420.)))*smoothstep(.4,.6,p.y);c+=st*.35+uCa*vec3(.85,.92,1.)*step(.9965,h1(floor(p*330.)))*(.35+.65*h1(floor(p*330.)+7.))*smoothstep(.02,.2,p.y);
 vec2 w=vec2(f(p*vec2(.35,.5)+t),texture2D(uN,p*.45-t*.7).g)-.5;
 float big=f(vec2(p.x*.16+.31+t*.5,.2)),mid=f(p*vec2(.55,.7)+w*.35+vec2(t,t*2.)),det=texture2D(uN,p*vec2(1.5,1.9)+w*.5+vec2(0.,t*4.)).g;
 float top=uSt+.135+big*.09+(mid-.5)*.15+(det-.5)*.05+.05*smoothstep(-.5,.5,p.x);
 float b=smoothstep(top+.012,top-.045,p.y),rim=smoothstep(top-.11,top,p.y),sh=clamp(mid*.8+det*.45-.12,0.,1.);
 vec3 wall=mix(vec3(.21,.27,.40),vec3(.70,.77,.87),smoothstep(.2,.75,sh)*(.45+.55*rim));
 wall=mix(wall,vec3(.90,.92,.95),rim*rim*smoothstep(.35,.7,sh)*.75)*uStc+uGlow*.35*(1.-rim);
 float cur=texture2D(uN,vec2(p.x*1.6+w.x*.2,p.y*.10+t*6.)).b;                         // 벽 아래로 쏟아지는 눈 장막
 wall=mix(wall,vec3(.42,.49,.61)*(.75+.5*cur)*uStc,smoothstep(.13,.01,p.y)*.8);
 c=mix(c,wall,b);c+=vec3(.05,.07,.10)*smoothstep(top+.16,top,p.y)*(1.-b);
 float m1=.045+.10*f(vec2(p.x*.22+.7,.61))+.03*texture2D(uN,vec2(p.x*.9,.3)).g,m2=.01+.085*f(vec2(p.x*.4+.2,.17))+.02*texture2D(uN,vec2(p.x*1.7,.8)).g;
 c=mix(c,uFog*.72+vec3(.05,.06,.08)*smoothstep(m1-.05,m1,p.y),uMtn*smoothstep(m1+.002,m1-.002,p.y));
 c=mix(c,uFog*.48,uMtn*smoothstep(m2+.002,m2-.002,p.y));
 c=mix(c,uFog*1.08+uGlow*1.3*exp(-abs(p.x)*1.3),smoothstep(.10,-.01,p.y)*(.9-uMtn*.35));
 float g1=texture2D(uN,vec2(p.x*.5-t*40.,p.y*.9+t*14.)).r,g2=texture2D(uN,vec2(p.x*1.1-t*90.,p.y*1.6+t*20.)).g; // 눈보라: 옆으로 쓸려 가는 결
 c=mix(c,uFog*(.72+.36*g1+.22*g2),uWh);
 gl_FragColor=vec4(c,1.);}`, { depthWrite: false, depthTest: false }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

// 얼어 가는 강
const WY = -13;
const river = new T.Mesh(new T.PlaneGeometry(2600, 1000).rotateX(-Math.PI / 2).translate(0, WY, -480), mat(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`varying vec3 vW;void main(){if(cut(vW.z))discard;vec2 q=vec2(vW.x,vW.z-uD);
 float n=texture2D(uN,q*.006).r,m=texture2D(uN,q*.021).g,e=abs(texture2D(uN,q*.013).b-.5);
 vec3 c=mix(vec3(.035,.06,.12),vec3(.12,.17,.27),texture2D(uN,vec2(q.x*.02,q.y*.09)).r);
 float ice=smoothstep(.42,.52,n*.65+m*.35);c=mix(c,vec3(.44,.53,.66)*(.7+.5*m),ice);c*=1.-.5*smoothstep(.02,.0,e)*ice;
 gl_FragColor=vec4(fogIt(c,vW,.0034),1.);}`, { depthWrite: false }));
river.renderOrder = -9; river.frustumCulled = false; scene.add(river);

// 건물 (한 묶음, 640m마다 되풀이). 불이 하나씩 꺼짐. shop = 1층 가게
function blocks(list, base, shop) {
    const P = [], N = [], B = [], E = [], LOOP = 640;
    list.forEach(([x, z, w, h, d], id) => {
        for (let k = 0; k < 2; k++) {
            const g = new T.BoxGeometry(w, h, d).toNonIndexed(), a = g.attributes, zz = z - k * LOOP;
            for (let i = 0; i < a.position.count; i++) {
                const px = a.position.getX(i), py = a.position.getY(i), pz = a.position.getZ(i), nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i);
                P.push(px + x, py + h / 2 + base, pz + zz); E.push(zz, d / 2); N.push(nx, ny, nz);
                B.push(Math.abs(nx) > 0.5 ? pz + d / 2 : px + w / 2, py + h / 2, id * 7.13 + Math.abs(nx) * 3, h);
            }
        }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(B, 4)); g.setAttribute('aE', new T.Float32BufferAttribute(E, 2));
    const vs = r => `attribute vec4 aB;attribute vec2 aE;varying vec4 vB;varying vec3 vW,vN;void main(){vB=aB;vN=normal;vec3 p=position;float lz=mod(uD,640.);p.z+=lz;${r ? 'p.y=2.*' + WY.toFixed(1) + '-p.y;' : ''}vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(cut(aE.x+lz-aE.y)||cut(aE.x+lz+aE.y))gl_Position=vec4(0.,0.,2.,1.);}`; // 구간 밖 건물은 통째로 뺌
    const win = `vec2 cell=vec2(3.1,2.9);vec2 q=vB.xy/cell,id=floor(q),f=fract(q);vec2 aa=fwidth(q);float far=clamp(max(aa.x,aa.y)*1.6-.25,0.,1.);
 float r=h1(id+bz*17.),on=step(.30,r)*step(uOff,h1(id*1.7+bz*5.+3.));float edge=step(vB.y,vB.w-3.);
 vec3 wc=mix(vec3(1.,.66,.30),vec3(1.,.84,.58),h1(id+9.+bz));if(h1(id+4.+bz)>.86)wc=vec3(.66,.82,1.);wc=mix(wc,vec3(1.,.50,.17)*(.62+.14*sin(uT*3.1+r*40.)),smoothstep(.76,.86,uOff));`; // 정전 뒤 남은 창 = 촛불
    const m1 = new T.Mesh(g, mat(vs(0), `varying vec4 vB;varying vec3 vW,vN;void main(){float bz=floor(vB.z*100.+.5)*.01;${win}
 float bx=smoothstep(.16-aa.x,.16+aa.x,f.x)*smoothstep(.86+aa.x,.86-aa.x,f.x),by=smoothstep(.34-aa.y,.34+aa.y,f.y)*smoothstep(.88+aa.y,.88-aa.y,f.y);float w=bx*by;
 float mull=smoothstep(.02,.05+aa.x,abs(f.x-.51)),slab=smoothstep(.12+aa.y,.05,f.y)*(1.-far);
 vec3 a=mix(vec3(.105,.13,.20),vec3(.15,.18,.26),abs(vN.x))*(.8+.4*h1(vec2(bz,1.)))+vec3(.02,.035,.06)*(vB.y/vB.w);
 a=mix(a,vec3(.40,.47,.60),slab*.75);a=mix(a,vec3(.045,.06,.10),w*(1.-far*.6));
 vec3 lit=wc*(.75+.5*r)*(.72+.28*f.y)*mull;a=mix(a,lit*1.15,edge*on*mix(w,.30,far));
 ${shop ? `a+=a*lightAt(vW)*.5;if(vB.y<4.4){float sc=floor(vB.x/5.),sx=fract(vB.x/5.),k=h1(vec2(sc,bz*3.)),open=step(.36,k);
  vec3 sg=k<.52?vec3(1.,.30,.16):k<.68?vec3(1.,.72,.22):k<.84?vec3(.30,.80,.62):vec3(.42,.62,1.);
  float g3=vB.x*2.6,txt=smoothstep(.12,.2,fract(g3))*smoothstep(.95,.85,fract(g3))*step(.22,h1(floor(vec2(g3,k*40.))))*step(.2,sx)*step(sx,.8)*smoothstep(3.36,3.42,vB.y)*smoothstep(3.94,3.88,vB.y)*(.55+.45*step(.12,abs(vB.y-3.66)));
  float inn=step(.05,sx)*step(sx,.95),sh2=.86+.14*smoothstep(.04,.10,abs(fract(vB.y*1.25)-.5)),blob=texture2D(uN,vec2(vB.x*.06+k,vB.y*.05)).g;
  vec3 gl=mix(vec3(1.,.74,.44),vec3(1.,.90,.70),fract(k*9.))*(.34+.17*vB.y)*(.55+.75*blob)*sh2*smoothstep(.0,.02,abs(sx-.5)),cl=vec3(.11,.12,.16)*(.7+.3*step(.5,fract(vB.y*5.)));
  a=vB.y>3.1?mix(vec3(.08,.09,.13),mix(sg*.55,vec3(1.,.96,.88),txt),open*inn):vB.y>.35?mix(cl,gl,open*inn):vec3(.12,.13,.18);}` : ''}
 if(vN.y>.5)a=vec3(.52,.60,.74);
 gl_FragColor=vec4(fogIt(a,vW,.0034),1.);}`)); m1.frustumCulled = false; scene.add(m1);
    const out = [m1];
    if (!shop) { const m2 = new T.Mesh(g, mat(vs(1), `varying vec4 vB;varying vec3 vW,vN;void main(){if(vN.y>.5)discard;float bz=floor(vB.z*100.+.5)*.01;${win}
 float n=texture2D(uN,vec2(vW.x*.03,(vW.z-uD)*.01+vW.y*.05+uT*.02)).g;
 gl_FragColor=vec4(wc*edge*on*smoothstep(.1,.5,f.x)*smoothstep(.95,.6,f.x)*.42*smoothstep(.3,.65,n)*exp(-length(vW-cameraPosition)*.004),1.);}`,
        { transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false })); m2.renderOrder = -8; m2.frustumCulled = false; scene.add(m2); out.push(m2); }
    return out;
}
const aptL = [], cityL = [];
for (const s of [-1, 1]) for (let i = 0; i < 20; i++) aptL.push([s * (62 + rnd() * 26 + (i % 3) * 34), -i * 32 - rnd() * 12, 13 + rnd() * 7, 30 + rnd() * 34 - (i % 3 ? 0 : 12), 22 + rnd() * 16]);
for (const s of [-1, 1]) for (let i = 0; i < 32; i++) { const w = 12 + rnd() * 6; cityL.push([s * (16 + w / 2 + rnd() * 1.2), -i * 20 - 6, w, 12 + rnd() * 26, 17 + rnd() * 2.4]); if (i % 2) cityL.push([s * (44 + rnd() * 12), -i * 20, 20, 42 + rnd() * 40, 24]); }
const apts = blocks(aptL, WY + 1.5, 0), city = blocks(cityL, 0, 1);

// 도로
const road = new T.Mesh(new T.PlaneGeometry(21, 640, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -300), mat(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`varying vec3 vW;void main(){if(hole(vW))discard;vec2 q=vec2(vW.x,vW.z-uD);float far=smoothstep(30.,130.,-vW.z);
 float n=texture2D(uN,q*vec2(.09,.025)).r,m=texture2D(uN,q*vec2(.35,.12)).g,k=texture2D(uN,q*.021).b;
 float l=abs(mod(q.x+8.,4.)-2.);                                   // 차선 한가운데 0, 바퀴 자국은 0.8 근처
 float track=smoothstep(.55,.12,abs(l-.85)+(m-.5)*.28);
 float cover=clamp(uCov-track*(.75-.35*smoothstep(1.,1.5,uCov))+(n-.5)*.9+smoothstep(7.4,8.6,abs(q.x))*.8,0.,1.);
 vec3 asp=vec3(.050,.062,.092)*(.8+.5*m),snow=vec3(.43,.50,.64)*(.80+.34*m);
 float w=max(fwidth(q.x),.02),ln=abs(mod(q.x+2.,4.)-2.),ed=abs(abs(q.x)-8.);                                   // 차로 사이(-4·0·4) 점선 3개 + 길 양쪽 끝 실선
 float line=max(smoothstep(.08+w,.08,ln)*step(abs(q.x),6.)*step(fract(q.y/9.),.5),smoothstep(.08+w,.08,ed));
 vec3 a=mix(asp,snow,cover);a=mix(a,vec3(.80,.80,.78),line*.35*(1.-cover*.7));
 ${WARM ? `float rm=0.,ck=0.,sd=uClip.z*(uD-vW.z);for(int i=0;i<8;i++){vec4 h=uHl[i];if(h.w<=0.)continue;float e=max(abs(vW.x-h.z)-uHw[i],max(h.x-sd,sd-h.y));
  if(h.w>=1.)rm=max(rm,smoothstep(.95,.1,e));else{float z=abs(texture2D(uN,q*.10).r-.5),y=abs(texture2D(uN,q*.23+.4).g-.5);ck=max(ck,max(smoothstep(.10+w,.02,abs(e+.1+(m-.5)*.5)),step(e,.0)*max(smoothstep(.045,.0,z),smoothstep(.03,.0,y)))*min(1.,h.w*2.5));}} // 갈라지는 금 · 부서진 가장자리
 a=mix(a,vec3(.86,.90,.98),rm*.85);a=mix(a,vec3(.006,.008,.014),ck);` : ''}
 vec3 L=vec3(.26,.32,.46)*uNt+lightAt(vW);vec3 c=a*L;${WARM ? 'c+=a*rm*.16;' : ''}
 float wet=(1.-cover);                                              // 언 길에 비친 빛
 float lx=exp(-pow(abs(abs(vW.x)-6.6)*.55,2.));float lz=.55+.45*cos((vW.z-uD)*.157);
 c+=AMB*uLamp*lmp(vW.z)*lx*lz*.30*(wet*.9+.12)*smoothstep(-4.,-40.,vW.z);
 c+=vec3(1.,.14,.07)*uRed*exp(-pow(vW.x*.24,2.))*smoothstep(uRedZ-30.,uRedZ+4.,vW.z)*exp((uRedZ-vW.z)*.022)*(.10+.6*wet);
 gl_FragColor=vec4(fogIt(c,vW,.0042),1.);}`)); road.frustumCulled = false; scene.add(road);

// 다리: 난간·가로등·주탑·줄 (160m마다 되풀이)
const bridge = (() => {
    const b = new Bag(), v = (x, y, z) => new T.Vector3(x, y, z), S1 = 0x2b3448, S2 = 0x394560;
    for (let k = 0; k < 5; k++) {
        const o = 20 - k * 160;
        for (const s of [-1, 1]) {
            b.box(0.9, 0.5, 160, s * 9.4, 0.12, o - 80, S2); b.box(0.13, 0.13, 160, s * 9.7, 1.25, o - 80, S2); b.box(0.09, 0.09, 160, s * 9.7, 0.85, o - 80, S1);
            for (let z = 0; z < 160; z += k < 2 ? 2.5 : 8) b.box(0.11, 1.05, 0.11, s * 9.7, 0.72, o - z, S1);
            const top = v(s * 4.6, 46, o - 80);
            b.rod(v(s * 11.6, -14, o - 80), v(s * 10.4, 16, o - 80), 1.15, S2); b.rod(v(s * 10.4, 16, o - 80), top, 0.95, S2);
        }
        b.box(20.5, 1.7, 1.7, 0, 15.6, o - 80, S2); b.box(9.4, 1.6, 1.6, 0, 45.5, o - 80, S2); b.box(0.5, 0.5, 0.5, 0, 47, o - 80, 0xff4433, 1);
    }
    return b.mesh(solid);
})();
/* 되풀이되는 것(period m마다)을 화면 앞쪽까지 여러 벌 */
const reps = []; // [mesh, period]
const rep = (period, n, fn) => { const b = new Bag(); for (let k = 0; k < n; k++) fn(b, 20 - k * period, k); const m = b.mesh(solid); reps.push([m, period]); return m; };
reps.push([bridge, 160]);
const S1 = 0x2b3448, S2 = 0x394560, V = (x, y, z) => new T.Vector3(x, y, z);
const lampM = rep(40, 14, (b, o) => { for (const s of [-1, 1]) { b.box(0.17, 8, 0.17, s * 9.5, 4, o - 20, S1); b.box(1.7, 0.12, 0.2, s * 8.7, 7.9, o - 20, S1, 0, -s * 0.14); b.box(0.8, 0.09, 0.3, s * 8.1, 7.75, o - 20, 0xffc27a, 4); } });
// 겨울나무: 가지가 갈라지는 나무 하나
function tree(b, x, z, h) {
    const go = (a, dir, len, r, dep) => { const e = a.clone().addScaledVector(dir, len); b.rod(a, e, r, 0x2a2930); if (dep) for (let i = 0; i < (dep > 2 ? 3 : 2); i++) go(e, dir.clone().add(V((rnd() - 0.5) * 1.5, rnd() * 0.35, (rnd() - 0.5) * 1.2)).normalize(), len * (0.6 + rnd() * 0.2), r * 0.6, dep - 1); };
    go(V(x, 0, z), V(0, 1, 0), h * 0.36, 0.13, 3);
}
// 시내: 인도·가로수·세로 간판
const cityM = rep(160, 4, (b, o, k) => { for (const s of [-1, 1]) { b.box(6.4, 0.22, 160, s * 13, 0.05, o - 80, 0x3a3f50); b.box(0.35, 0.3, 160, s * 9.7, 0.06, o - 80, 0x555b6e); if (k < 2) for (let z = 40; z < 160; z += 40) tree(b, s * 11.4, o - z, 5.5); } });
const signM = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d', CPU);
    [['약국', '#0d6b4a'], ['치킨', '#a82a16'], ['노래방', '#7a2b8e'], ['김밥', '#c07a12'], ['꽃집', '#b0466a'], ['안경', '#1d56a8'], ['호프', '#b85a12'], ['세탁', '#227a8c']].forEach(([t, col], i) => { g.fillStyle = '#e9e4da'; g.fillRect(i * 128 + 4, 4, 120, 504); g.fillStyle = col; g.fillRect(i * 128 + 11, 11, 106, 490); g.fillStyle = '#fff6e4'; g.font = '800 92px Pretendard, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((ch, j) => g.fillText(ch, i * 128 + 64, 256 + (j - (t.length - 1) / 2) * 130)); });
    U.uSg.value = new T.CanvasTexture(c); const P = [], Uv = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, n = (i * 5 + (i >> 2)) % 8, x = s * 14.9, z = -i * 21 - 12 - k * 640, y = 5 + (i * 7 % 5) * 0.9, on = i * 3 % 7 < 5 ? 1 : 0; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(x - 0.65 + a * 1.3, y + b * 5, z); Uv.push((n + 0.02 + a * 0.96) / 8, b, on); } }
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g2.setAttribute('aU', new T.Float32BufferAttribute(Uv, 3));
    const m = new T.Mesh(g2, mat(`attribute vec3 aU;varying vec3 vU,vW;void main(){vU=aU;vW=position+vec3(0.,0.,mod(uD,640.));gl_Position=cut(vW.z)?vec4(0.,0.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.);}`, `uniform sampler2D uSg;varying vec3 vU,vW;void main(){vec3 c=texture2D(uSg,vU.xy).rgb;gl_FragColor=vec4(fogIt(c*mix(.22,1.15,vU.z),vW,.0036),1.);}`)); m.frustumCulled = false; scene.add(m); return m;
})();
// 외곽: 눈밭·집·나무·전봇대·가드레일
const ground = new T.Mesh(new T.PlaneGeometry(900, 640).rotateX(-Math.PI / 2).translate(0, -0.12, -300), mat(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`varying vec3 vW;void main(){if(cut(vW.z))discard;vec2 q=vec2(vW.x,vW.z-uD);float n=texture2D(uN,q*.013).r,m=texture2D(uN,q*.09).g;vec3 a=vec3(.50,.57,.72)*(.66+.45*n+.22*m);gl_FragColor=vec4(fogIt(a*(vec3(.30,.36,.50)*uNg+lightAt(vW)),vW,.0042),1.);}`));
ground.frustumCulled = false; scene.add(ground);
const outM = rep(320, 3, (b, o, k) => {
    for (const s of [-1, 1]) {
        b.box(0.08, 0.34, 320, s * 9.75, 0.68, o - 160, 0x8a94a8); for (let z = 0; z < 320; z += k ? 16 : 4) b.box(0.12, 0.8, 0.12, s * 9.8, 0.35, o - z, 0x5a6376);
        for (let i = 0; i < 7; i++) { // 박공지붕 집
            const w = 7 + rnd() * 4, h = 2.8 + rnd() * 2.6, d = 7 + rnd() * 5, x = s * (22 + rnd() * 46), z = o - 20 - i * 44 - rnd() * 20; b.box(w, h, d, x, h / 2, z, [0x3b3a44, 0x46424a, 0x353d4e][i % 3]);
            const r = new T.Shape(); r.moveTo(-w / 2 - 0.5, 0); r.lineTo(w / 2 + 0.5, 0); r.lineTo(0, 2.2); r.closePath(); b.add(new T.ExtrudeGeometry(r, { depth: d + 1, bevelEnabled: false }), new T.Matrix4().makeTranslation(x, h, z - d / 2 - 0.5), 0xaab4c8);
            if (rnd() < 0.6) for (const e of [-1, 1]) if (rnd() < 0.75) b.box(1.7, 1.2, 0.06, x + e * w * 0.24, 1.7, z + d / 2 + 0.04, 0xffb45e, 1.2);
        }
        if (k < 2) for (let i = 0; i < 9; i++) tree(b, s * (12.5 + rnd() * 16), o - 15 - i * 34 - rnd() * 16, 5 + rnd() * 5);
    }
});
const photo = (cv, w, h, k) => { const t = new T.CanvasTexture(cv); t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uM: { value: t }, uK: { value: k } }), side: T.DoubleSide, vertexShader: LIB + `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: LIB + `uniform sampler2D uM;uniform float uK;varying vec2 vU;varying vec3 vW;void main(){vec4 c=texture2D(uM,vU);if(c.a<.5)discard;gl_FragColor=vec4(fogIt(c.rgb*uK,vW,.0021),1.);}` })); m.frustumCulled = false; return m; };
// 갈림길: 길 위 큰 초록 표지판 (칸을 직접 고름). 엄마와 통화 안 했으면 셋째 칸은 눈에 덮여 안 보임
const gate = new T.Group(); scene.add(gate); let signCv, signTex;
{
    const b = new Bag(); for (const s of [-1, 1]) b.box(0.4, 8.6, 0.4, s * 9.2, 4.3, 0, 0x4a5468); b.box(18.8, 0.3, 0.3, 0, 8.2, -0.2, 0x4a5468); b.box(18.8, 0.3, 0.3, 0, 5.4, -0.2, 0x4a5468); b.box(15.2, 0.35, 0.5, 0, 8.55, 0, 0xc8d2e2); gate.add(b.mesh(solid));
    signCv = document.createElement('canvas'); signCv.width = 1536; signCv.height = 352; const m = photo(signCv, 15, 3.44, 0.85); m.position.set(0, 6.8, 0.1); signTex = m.material.uniforms.uM.value; gate.add(m);
}
function drawSign(parents, hot) {
    const g = signCv.getContext('2d', CPU); g.clearRect(0, 0, 1536, 352);
    [['시청', '지하 대피소', '다리 건너 9 km', 'L'], ['강 건너', '한강대교', '3.5 km', 'U'], ['남쪽 마을', '국도 7', '다리 건너 12 km', 'R']].forEach(([a, b2, c, d], i) => {
        const x = i * 512 + 6; g.fillStyle = hot === i ? '#1c9a68' : '#0f6b48'; g.beginPath(); g.roundRect(x, 6, 500, 340, 22); g.fill(); g.lineWidth = 7; g.strokeStyle = '#e8efe9'; g.beginPath(); g.roundRect(x + 13, 19, 474, 314, 14); g.stroke();
        g.save(); g.translate(x + 92, 176); g.rotate({ L: -Math.PI / 2, U: 0, R: Math.PI / 2 }[d]); g.fillStyle = '#f4f8f3'; g.beginPath(); g.moveTo(0, -84); g.lineTo(52, -22); g.lineTo(18, -22); g.lineTo(18, 82); g.lineTo(-18, 82); g.lineTo(-18, -22); g.lineTo(-52, -22); g.closePath(); g.fill(); g.restore();
        g.fillStyle = '#f4f8f3'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 ${a.length > 3 ? 70 : 86}px Pretendard, "Noto Sans KR", sans-serif`; g.fillText(a, x + 170, 146); g.font = '600 48px Pretendard, "Noto Sans KR", sans-serif'; g.fillText(b2, x + 172, 214); g.fillStyle = '#ffe28a'; if (c.length > 9) g.font = g.font.replace('48px', '42px'); g.fillText(c, x + 172, 286);
        const cover = i === 2 && !parents ? 330 : 26 + i * 9; g.fillStyle = '#c3cfe0'; g.beginPath(); g.moveTo(x, 6); for (let k = 0; k <= 20; k++) g.lineTo(x + k * 25, cover + Math.sin(k * 1.3 + i) * 9 + Math.sin(k * 0.5) * 8); g.lineTo(x + 500, 6); g.closePath(); g.fill();
    }); signTex.needsUpdate = true;
}
// 편의점: 정전된 길가, 계산대에 초 하나
const SHOP = window.LRShop({ T, U, mat, CPU, FLAME, flick }), shop = SHOP.group, items = SHOP.items; scene.add(shop); shop.position.set(12.6, 0, -11); shop.rotation.y = -0.7; // 모양은 lastride-shop.js
const item = (kind) => { // 핫팩·초콜릿·귤 그림(그의 방 상 위)
    const c = document.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d', CPU), R = (col, x, y, w, h, r) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'hotpack') { R('#c8402c', 38, 40, 116, 140, 14); R('#f3b04a', 50, 62, 92, 60, 10); g.fillStyle = '#7a1f14'; g.font = '900 40px Pretendard, "Noto Sans KR", sans-serif'; g.fillText('핫팩', 96, 94); R('#e8705a', 38, 40, 116, 10, 5); R('#ffd9a0', 60, 138, 72, 8, 4); R('#ffd9a0', 60, 154, 50, 8, 4); }
    else if (kind === 'choco') { R('#4a2a1c', 26, 78, 140, 102, 10); R('#c9973f', 26, 78, 58, 102, 10); g.fillStyle = '#f6e3bd'; g.font = '800 26px Pretendard, "Noto Sans KR", sans-serif'; g.fillText('초콜릿', 124, 130); g.strokeStyle = '#a87a2c'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(42 + i * 15, 82); g.lineTo(38 + i * 15, 176); g.stroke(); } }
    else for (const [x, y] of [[62, 146], [126, 148], [95, 100]]) { const q = g.createRadialGradient(x - 10, y - 12, 4, x, y, 36); q.addColorStop(0, '#ffc566'); q.addColorStop(1, '#e27a18'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); R('#4f7a34', x - 4, y - 38, 9, 8, 3); }
    return c;
};
// 마지막 길 끝: 정전된 동네에 촛불 켠 창 하나. homeA 그의 빌라(3층 창) · homeB 본가(외딴집)
const home = new T.Group(), homeA = new T.Group(), homeB = new T.Group(), WIN = { a: [-3.5, 7.35, .06], b: [-1.6, 3.4, .06] }; scene.add(home); home.add(homeA, homeB); homeB.visible = false;
const candleWin = (w, h, cups, lamp) => { // 촛불 하나로 밝은 창: 창턱의 초, 커튼에 번진 빛
    const c = document.createElement('canvas'); c.width = 768; c.height = 560; const g = c.getContext('2d', CPU), cx = cups ? 452 : 384, l = g.createRadialGradient(cx, 372, 8, cx, 350, 560); l.addColorStop(0, '#f2b45e'); l.addColorStop(.16, '#d4863a'); l.addColorStop(.42, '#94501f'); l.addColorStop(.75, '#4e2612'); l.addColorStop(1, '#23120c'); g.fillStyle = l; g.fillRect(0, 0, 768, 560); if (lamp) { const q = g.createRadialGradient(384, 60, 20, 384, 120, 640); q.addColorStop(0, '#fff0c4'); q.addColorStop(.35, '#ffd68c'); q.addColorStop(1, '#c98440'); g.fillStyle = q; g.fillRect(0, 0, 768, 560); } // lamp = 어제, 전등을 켠 같은 창
    for (const s of [0, 1]) { g.save(); if (s) { g.translate(768, 0); g.scale(-1, 1); } const q = g.createLinearGradient(0, 0, 190, 0); q.addColorStop(0, 'rgba(70,28,12,.95)'); q.addColorStop(1, 'rgba(196,104,48,.80)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(176, 0); g.bezierCurveTo(168, 220, 96, 330, 112, 560); g.lineTo(0, 560); g.fill(); g.strokeStyle = 'rgba(60,20,8,.5)'; g.lineWidth = 6; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(i * 35, 0); g.bezierCurveTo(i * 33, 210, i * 19, 330, i * 22, 560); g.stroke(); } g.restore(); }
    if (cups) for (const [x, col] of [[270, '#5c2016'], [346, '#22344c']]) { g.fillStyle = col; g.beginPath(); g.roundRect(x, 452, 50, 60, 8); g.fill(); g.strokeStyle = col; g.lineWidth = 9; g.beginPath(); g.arc(x + (x < 300 ? -4 : 54), 482, 14, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,190,110,.55)'; g.fillRect(x + 42, 456, 5, 52); } // 창턱의 컵 두 개
    if (!lamp) { g.fillStyle = '#f3d9a8'; g.beginPath(); g.roundRect(cx - 17, 420, 34, 92, 5); g.fill(); { const q = g.createLinearGradient(0, 420, 0, 512); q.addColorStop(0, 'rgba(255,196,96,.9)'); q.addColorStop(1, 'rgba(150,84,40,.9)'); g.fillStyle = q; g.fillRect(cx - 17, 420, 34, 92); }
    { const q = g.createRadialGradient(cx, 392, 4, cx, 392, 130); q.addColorStop(0, 'rgba(255,244,200,1)'); q.addColorStop(.2, 'rgba(255,206,116,.75)'); q.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = q; g.fillRect(cx - 140, 250, 280, 280); } g.fillStyle = '#fffbe6'; g.beginPath(); g.moveTo(cx, 352); g.bezierCurveTo(cx + 20, 388, cx + 14, 414, cx, 416); g.bezierCurveTo(cx - 14, 414, cx - 20, 388, cx, 352); g.fill(); } // 불꽃
    g.fillStyle = '#2c1a10'; g.fillRect(0, 512, 768, 48); g.fillRect(0, 0, 768, 16); g.fillRect(0, 0, 16, 560); g.fillRect(752, 0, 16, 560); g.fillRect(cups ? 560 : 176, 0, 14, 560);
    if (!lamp) for (const [x, y] of [[0, 560], [768, 560], [0, 0], [768, 0]]) { const q = g.createRadialGradient(x, y, 10, x, y, 190); q.addColorStop(0, 'rgba(120,130,150,.30)'); q.addColorStop(1, 'rgba(120,130,150,0)'); g.fillStyle = q; g.fillRect(0, 0, 768, 560); } // 모서리 성에
    return photo(c, w, h, 1.2);
};
const winA = candleWin(2.3, 1.68, 1), winB = candleWin(4.9, 2.94, 0); winA.position.set(...WIN.a); homeA.add(winA); winB.position.set(...WIN.b); homeB.add(winB);
const winY = candleWin(2.3, 1.68, 1, 1), litY = (() => { // 어제: 그의 창은 전등 빛, 이웃 창 몇 개와 현관도 켜져 있음
    const c = document.createElement('canvas'), k = 80; c.width = 17 * k; c.height = 12.6 * k; const g = c.getContext('2d', CPU), P = (x, y, w, h, a, b) => { const X = (x - w / 2 + 8.5) * k, Y = (12.6 - y - h / 2) * k, q = g.createLinearGradient(0, Y, 0, Y + h * k); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(X, Y, w * k, h * k); g.fillStyle = '#3a2c22'; if (w > 1.2) g.fillRect(X + w * .60 * k, Y, 6, h * k); };
    for (const [x, f, w, a, b] of [[-7, 1, 1.7, '#ffdf9e', '#c98a48'], [-7, 3, 1.7, '#cfe0f2', '#7f95ad'], [6.6, 0, 2.3, '#ffd28a', '#b8743a'], [6.6, 2, 2.3, '#ffe6b4', '#d09a58'], [-3.5, 0, 2.3, '#e8b878', '#9a5c34']]) P(x, .5 + f * 2.9 + 1.05, w, 1.64, a, b); for (const f of [1, 2, 3]) P(2.4, .7 + f * 2.9, .96, .86, '#ffe9c0', '#d8a868'); for (const s of [-1, 1]) P(2.4 + s * .57, 1.26, 1.06, 2.36, '#ffe4ae', '#dc9c54');
    const m = photo(c, 17, 12.6, .8); m.position.set(0, 6.3, .125); return m; })();
const litD = (() => { // 오늘: 그가 초를 들고 내려와 현관 유리문 안에 섬. 불 말고는 안 보임
    const c = document.createElement('canvas'), g = c.getContext('2d', CPU); c.width = 512; c.height = 560; g.fillStyle = '#0a0706'; g.fillRect(0, 0, 512, 560); const l = g.createRadialGradient(330, 300, 6, 330, 330, 400); l.addColorStop(0, '#ffe2a4'); l.addColorStop(.07, '#f0a04a'); l.addColorStop(.30, '#8a4a20'); l.addColorStop(.7, '#34190d'); l.addColorStop(1, '#120a08'); g.fillStyle = l; g.fillRect(10, 8, 236, 544); g.fillRect(266, 8, 236, 544);
    g.strokeStyle = 'rgba(214,226,245,.30)'; for (const x of [10, 266]) for (let i = 0; i < 26; i++) { g.lineWidth = 1 + i % 3; g.beginPath(); const y = 552 - i * i * .55; g.moveTo(x, y); g.lineTo(x + 40 + (i * 53 % 90), y + 18 - (i * 31 % 40)); g.stroke(); } // 문 아래에 얼어붙은 성에
    g.fillStyle = '#3a2c22'; g.fillRect(232, 260, 8, 90); g.fillRect(272, 260, 8, 90); const m = photo(c, 2.3, 2.42, 1); m.position.set(2.4, 1.27, .13); return m; })(); litD.visible = false;
winY.position.set(...WIN.a); homeA.add(litD); homeA.add(winY, litY); winY.visible = litY.visible = false;
{ // 그의 빌라: 붉은 벽돌 4층. 다른 창은 모두 꺼져 있음
    const b = new Bag(), BR = 0x6a4238, FR = 0x9aa3b1, GL2 = 0x0b1019, FH = 2.9, y0 = .5; b.box(17, 12.6, 9, 0, 6.3, -4.56, BR); b.box(17.4, .9, 9.4, 0, 12.7, -4.56, 0x7b8390); for (let f = 1; f < 5; f++) b.box(17.16, .20, .30, 0, y0 + f * FH - .32, 0, 0x8a919d);
    const win = (x, f, w = 2.3, ac = 0) => { const y = y0 + f * FH + 1.05; if (Math.abs(x - WIN.a[0]) < .1 && f === 2) { b.box(w + .24, .10, .16, x, WIN.a[1] + .90, .06, FR); for (const s of [-1, 1]) b.box(.10, 1.78, .16, x + s * (w / 2 + .05), WIN.a[1], .06, FR); b.box(w + .5, .14, .42, x, WIN.a[1] - .92, .16, 0xb8c0cc); return; }
        b.box(w + .2, 1.84, .10, x, y, 0, FR); b.box(w, 1.64, .06, x, y, .05, GL2, .4); b.box(.07, 1.64, .08, x + w * .12, y, .06, FR); b.box(w + .4, .12, .34, x, y - .95, .12, 0xb8c0cc); if (ac) { b.box(.86, .62, .36, x + w / 2 + .72, y - .62, .22, 0xaab1ba); b.box(.44, .44, .02, x + w / 2 + .64, y - .62, .41, 0x3b414b); } };
    for (let f = 0; f < 4; f++) { win(-7, f, 1.7, f % 2); win(-3.5, f, 2.3, f !== 2); win(6.6, f, 2.3, (f + 1) % 2); if (f) { b.box(1.1, 1.0, .10, 2.4, y0 + f * FH + .2, 0, FR); b.box(.96, .86, .06, 2.4, y0 + f * FH + .2, .05, GL2, .4); } }
    b.box(2.5, 2.7, .12, 2.4, 1.36, .02, 0x4a4f58); for (const s of [-1, 1]) b.box(1.06, 2.36, .06, 2.4 + s * .57, 1.26, .08, GL2, .4); b.box(3.3, .18, 1.5, 2.4, 2.92, .7, 0x808a98); b.box(3.0, .16, 1.2, 2.4, .08, .6, 0x808a98); // 현관
    for (const x of [-5.3, .35]) b.box(.12, 12, .12, x, 6, .08, 0x8f7a55); b.box(1.6, 1.3, 1.6, -5, 13.7, -4, 0x4a6b86);                                       // 가스 배관 · 옥상 물탱크
    for (const [x, w, h, z, c] of [[-19.5, 14, 9.6, -3.4, 0x4b4f59], [19.5, 15, 15.2, -5, 0x5b4a44]]) { b.box(w, h, 9, x, h / 2, z - 4.5, c); for (let f = 0; f < h / FH - 1; f++) for (const k of [-1, 0, 1]) { b.box(2.0, 1.5, .10, x + k * w * .3, y0 + f * FH + 1.1, z, FR); b.box(1.84, 1.34, .06, x + k * w * .3, y0 + f * FH + 1.1, z + .05, GL2, .4); } } // 옆 빌라들
    const drift = (x, w, h, z) => { const g = new T.SphereGeometry(1, 18, 8, 0, 6.3, 0, 1.57); b.add(g, new T.Matrix4().makeScale(w, h, 1.3).setPosition(x, 0, z), 0xb4c0d4); }; drift(-6, 3.6, .75, .4); drift(-1.4, 2.2, .5, .5); drift(6.2, 3.2, .85, .4); homeA.add(b.mesh(solid));
}
{ // 본가: 국도 끝의 외딴집. 문 앞 등은 꺼져 있고 창에만 촛불
    const b = new Bag(); b.box(15, 7.5, 8, 0, 3.75, -4.1, 0x39404f); const r = new T.Shape(); r.moveTo(-8.4, 0); r.lineTo(8.4, 0); r.lineTo(0, 4.2); r.closePath(); b.add(new T.ExtrudeGeometry(r, { depth: 9.4, bevelEnabled: false }), new T.Matrix4().makeTranslation(0, 7.5, -8.8), 0x9aa6bb); b.box(1.7, 2.7, 0.1, 4.6, 1.35, 0, 0x4a2f22); b.box(0.5, 0.36, 0.14, 4.6, 2.9, 0.05, 0x6a5a48); b.box(2.4, 0.2, 1.4, 4.6, 0.1, 0.7, 0x808aa0); b.box(5.3, 0.2, 0.35, -1.6, 1.85, 0.1, 0xb8c4d6); homeB.add(b.mesh(solid));
}
const pane = (w, h, d, r) => { const s = new T.Shape(); s.moveTo(-w / 2 + r, 0); s.lineTo(w / 2 - r, 0); s.quadraticCurveTo(w / 2, 0, w / 2, r); s.lineTo(w / 2, h - r); s.quadraticCurveTo(w / 2, h, w / 2 - r, h); s.lineTo(-w / 2 + r, h); s.quadraticCurveTo(-w / 2, h, -w / 2, h - r); s.lineTo(-w / 2, r); s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }); };
const at = (x, y, z, ry = 0, rx = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
/* ───────── 프롤로그: 불 꺼진 사무실 (창밖은 게임 속 시내 그대로) ───────── */
const FL = 11.6, office = new T.Group(); office.position.y = FL; scene.add(office);
Object.assign(U, { uMon: { value: 1 }, uDesk: { value: 1 }, uTv: { value: 1 } });
{
    // 실내 재질: 창문 빛(차가움) + 벽 TV + 내 모니터 + 책상 스탠드(따뜻함)
    const indoor = mat(`attribute vec4 aC;varying vec4 vC;varying vec3 vP,vN,vE;uniform float uMon,uDesk,uTv;void main(){vC=aC;vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec4 vC;varying vec3 vP,vN,vE;uniform float uMon,uDesk,uTv;
vec3 pt(vec3 l,vec3 n,vec3 c,float r){vec3 d=l-vP;float q=dot(d,d);return c*(max(dot(n,d)/sqrt(q),0.)*.85+.15)/(1.+q*r);}
void main(){vec3 n=normalize(vN),e=normalize(vE);if(dot(n,e)<0.)n=-n;
 float g=texture2D(uN,vP.xz*.7).r*.5+texture2D(uN,vP.xy*.9).g*.5;
 vec3 w=vec3(clamp(vP.x,-5.,5.)*.7,1.95,-9.)-vP;float wd=length(w);
 vec3 L=vec3(.062,.072,.100)+vec3(.62,.68,.80)*(max(dot(n,w)/wd,0.)*.9+.10)*12./(7.+wd*wd);
 L+=pt(vec3(-2.6,2.05,-5.6),n,vec3(.50,.66,1.),.35)*uTv*.42*step(-6.1,vP.z)+pt(vec3(-.62,1.13,-.86),n,vec3(.55,.75,1.),7.)*uMon*.9*step(-1.05,vP.z)+pt(vec3(.88,1.17,-1.0),n,vec3(1.,.62,.28),9.)*uDesk*1.7;
 vec3 c=vC.rgb*(.75+.5*g)*L;
 vec3 r=reflect(-e,n);float hz=(-9.-vP.z)/min(r.z,-.001);vec2 h=vP.xy+r.xy*hz;                                    // 책상·바닥에 비친 창
 float s=step(r.z,-.05)*smoothstep(.6,1.1,h.y)*smoothstep(3.1,2.6,h.y)*smoothstep(8.6,7.6,abs(h.x))*(.35+.65*smoothstep(.05,.12,abs(fract(h.x/2.4)-.5)));
 c+=vec3(.55,.62,.78)*s*pow(1.-max(dot(n,e),0.),3.)*.75*step(.8,n.y)*vC.a;
 c+=vC.rgb*vec3(.75,.88,1.15)*pow(1.-max(dot(n,e),0.),3.)*smoothstep(.0,-.6,-dot(-e,w)/wd)*2.2/(1.+wd*.12)*step(vP.y,2.5);                // 창을 등진 의자·코트의 테두리 빛
 if(vC.a>1.5)c=mix(c,vC.rgb*mix(1.25,.55,smoothstep(1.15,1.25,vP.y)),uDesk);
 gl_FragColor=vec4(c,1.);}`);
    const b = new Bag(), D = 0x8a7a68, M = 0x2b2f38, G = 0x6d7480, hi = .9;
    b.box(20, .1, 14, 0, -.05, -3, 0x59606e, .35); b.box(20, .1, 14, 0, 3.15, -3, 0xb9bec8); b.box(.2, 3.2, 14, -7.4, 1.6, -3, 0xa7adb8); b.box(.2, 3.2, 14, 7.4, 1.6, -3, 0xa7adb8);
    b.box(16, .82, .3, 0, .41, -9, 0x8d94a1); b.box(16, .4, .3, 0, 2.95, -9, 0x8d94a1); b.box(16, .05, .5, 0, .85, -8.9, 0xc8cdd6, 1); for (let i = -3; i <= 3; i++) b.box(.12, 2, .16, i * 2.4, 1.8, -9, 0x3a3f4b); b.box(16, .06, .12, 0, 2.3, -9, 0x3a3f4b);
    for (let z = 0; z < 4; z++) for (const x of [-3.6, 0, 3.6]) { b.box(1.3, .04, .32, x, 3.08, -1.4 - z * 2, 0xdfe3ea); }
    for (let i = 0; i < 5; i++) b.box(.22, .28, .22, -7 + i * 3.4 + (i % 2) * .4, .98, -8.85, [0x7a5a44, 0x54606e][i % 2]);
    const rod = (x0, y0, z0, x1, y1, z1, r, c) => b.rod(V(x0, y0, z0), V(x1, y1, z1), r, c);
    const chair = (x, z, a, coat) => { const m = at(x, 0, z, a), add = (g, k, c) => b.add(g, m.clone().multiply(k), c);
        add(new T.BoxGeometry(.48, .09, .46), at(0, .46, 0), 0x3d4452); add(pane(.46, .56, .06, .1), at(0, .60, .22, 0, .12), 0x3d4452); add(new T.CylinderGeometry(.03, .03, .4, 6), at(0, .25, 0), M); add(new T.BoxGeometry(.05, .3, .04), at(0, .52, .26), M);
        for (let i = 0; i < 5; i++) add(new T.BoxGeometry(.3, .04, .05).translate(.15, 0, 0), at(0, .06, 0, i * 1.257), M);
        if (coat) { const s = new T.Shape(); s.moveTo(-.13, .70); s.quadraticCurveTo(-.27, .68, -.31, .5); s.lineTo(-.37, .02); s.lineTo(-.25, 0); s.lineTo(-.22, .2); s.lineTo(-.25, -.3); s.quadraticCurveTo(0, -.35, .25, -.3); s.lineTo(.22, .2); s.lineTo(.25, 0); s.lineTo(.37, .02); s.lineTo(.31, .5); s.quadraticCurveTo(.27, .68, .13, .70); s.quadraticCurveTo(0, .62, -.13, .70); add(new T.ExtrudeGeometry(s, { depth: .1, bevelSize: .015, bevelThickness: .02, bevelSegments: 2 }), at(0, .52, .24, 0, .12), 0xc08a52); add(new T.TorusGeometry(.10, .028, 6, 14, 3.1), at(0, 1.2, .27, 0, -.9), 0x9a6a3c); add(new T.BoxGeometry(.012, .62, .012), at(0, .82, .385, 0, .12), 0x6f4a2a); } };
    const desk = (x, z, i) => { b.box(1.5, .04, .74, x, .73, z, D, hi); for (const s of [-1, 1]) b.box(.04, .72, .68, x + s * .71, .36, z, G); b.box(1.5, .42, .03, x, .94, z - .37, 0x5b6675); // 책상·칸막이·모니터(꺼짐)
        b.add(pane(.56, .34, .03, .02), at(x + (i % 2 ? .18 : -.14), .90, z - .16, i % 3 * .12 - .1), M); b.box(.05, .17, .05, x + (i % 2 ? .18 : -.14), .83, z - .17, M); b.box(.22, .02, .16, x + (i % 2 ? .18 : -.14), .76, z - .16, M); if (i % 2) b.box(.21, .06 + i % 3 * .03, .29, x - .5, .79, z - .05, 0xd9dbe0); };
    let i = 0; for (const z of [-3.2, -5, -6.8]) for (const x of [-3.7, -1.6, 1.6, 3.7]) { desk(x, z, i); i === 2 ? chair(1.22, -2.35, .22, true) : chair(x + [.1, -.3, .15, .4][i % 4], z + .62 + (i % 3) * .1, [.2, -.6, 0, 1.1, -.25][i % 5]); i++; }
    // 내 자리
    b.box(2.3, .05, .86, 0, .72, -1.0, D, hi); b.add(pane(.66, .40, .03, .02), at(-.62, .92, -1.12, .16), M); b.box(.05, .2, .05, -.62, .84, -1.13, M); b.box(.26, .02, .18, -.62, .755, -1.12, M); b.box(.44, .02, .14, -.52, .76, -.74, 0x3a3f4a, .6);
    b.add(new T.CylinderGeometry(.042, .036, .1, 18), at(-.1, .795, -.92), 0xd6cfc2); b.add(new T.TorusGeometry(.03, .008, 6, 12), at(-.05, .795, -.92), 0xd6cfc2);
    b.add(new T.CylinderGeometry(.075, .08, .02, 20), at(1.0, .755, -1.12), M); rod(1.0, .76, -1.12, 1.04, 1.12, -1.2, .009, M); rod(1.04, 1.12, -1.2, .89, 1.24, -1.02, .009, M); b.add(new T.CylinderGeometry(.03, .085, .1, 20, 1, true), at(.88, 1.2, -1.0), 0xe07a34, 2); // 스탠드
    b.box(.3, .015, .21, .2, .753, -1.02, 0xe6e2d8, .2); b.box(.28, .012, .2, .22, .766, -1.0, 0xf2eee4, .2);
    for (let q = 0; q < 4; q++) b.add(pane(.46 - q * .025, .034, .20 - q * .008, .016), at(.44 + (q % 2) * .012, .748 + q * .031, -.92 + (q % 2) * .01, .12 + q * .03), [0x7c241d, 0x93302a, 0x87291f, 0xa5392e][q]);
    b.add(pane(.17, .30, .022, .008), at(.34, .775, -.80, .12, 1.5), 0x9c3228); for (let q = 0; q < 9; q++) b.add(new T.BoxGeometry(.008, .008, .06), at(.272 + q * .0185, .757, -.475 - q * .002, .12 + (q % 3 - 1) * .1), 0xb24a3c); // 빨간 목도리
    b.add(new T.TorusGeometry(.022, .004, 5, 16), at(.0, .752, -.72, 0, 1.5), 0xd9dde4); b.box(.03, .01, .075, .03, .755, -.68, 0x1a1c22); b.box(.012, .006, .06, -.02, .753, -.68, 0xe0c890); // 차 열쇠
    office.add(b.mesh(indoor));
    const screen = (cv, w, h, x, y, z, ry, uni, tint) => { const t = new T.CanvasTexture(cv); t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uM: { value: t } }), vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D uM;uniform float ${uni},uT;varying vec2 vU;void main(){vec3 c=texture2D(uM,vU).rgb;gl_FragColor=vec4(mix(vec3(.012,.016,.026),c*${tint}*(.97+.03*sin(vU.y*300.+uT*20.)),${uni}),1.);}` })); m.position.set(x, y, z); m.rotation.y = ry; m.frustumCulled = false; office.add(m); };
    const C = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', CPU)]; }, F = 'Pretendard, "Noto Sans KR", sans-serif';
    { // 뉴스: 다가오는 하얀 소용돌이 지도
        const [c, g] = C(1024, 576), l = g.createLinearGradient(0, 0, 0, 576); l.addColorStop(0, '#16356e'); l.addColorStop(1, '#0a1c42'); g.fillStyle = l; g.fillRect(0, 0, 1024, 576);
        g.strokeStyle = 'rgba(150,190,255,.16)'; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(k * 80, 0); g.lineTo(k * 80, 576); g.moveTo(0, k * 60); g.lineTo(1024, k * 60); g.stroke(); }
        g.fillStyle = '#4d7a63'; g.beginPath(); g.moveTo(560, 40); g.bezierCurveTo(640, 90, 620, 150, 680, 230); g.bezierCurveTo(720, 310, 700, 380, 640, 400); g.bezierCurveTo(580, 420, 560, 370, 570, 310); g.bezierCurveTo(500, 260, 560, 200, 510, 150); g.bezierCurveTo(480, 90, 500, 40, 560, 40); g.fill();
        g.globalCompositeOperation = 'lighter'; for (let a = 0; a < 1500; a++) { const k = rnd(), th = k * 11 + (a % 3) * 2.09 + rnd() * .5, r = 18 + k * 330, x = 400 + Math.cos(th) * r * 1.15, y = 190 + Math.sin(th) * r * .8, s = 14 + rnd() * 34, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(200,220,255,${.10 * (1.15 - k)})`); q.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); } g.globalCompositeOperation = 'source-over';
        g.fillStyle = '#b3201c'; g.fillRect(0, 436, 1024, 92); g.fillStyle = '#fff'; g.fillRect(24, 452, 130, 60); g.fillStyle = '#b3201c'; g.font = `900 46px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('긴급', 89, 484); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 48px ${F}`; g.fillText('오늘 밤 자정 전후 기온 급강하', 178, 484); g.fillStyle = '#101a30'; g.fillRect(0, 528, 1024, 48); g.fillStyle = '#c9d6ee'; g.font = `600 26px ${F}`; g.fillText('17:52   기상청 긴급 발표   ·   전국 한파 특보', 24, 553);
        screen(c, 1.86, 1.05, -2.6, 2.12, -5.86, .3, 'uTv', '1.05'); const t = new Bag(); t.add(pane(1.94, 1.13, .06, .02), at(-2.6, 1.555, -5.94, .3), 0x1a1c22); t.rod(V(-2.62, 2.6, -5.93), V(-2.62, 3.12, -5.93), .03, 0x2b2f38); office.add(t.mesh(indoor));
    }
    { // 내 모니터: 쓰다 만 표
        const [c, g] = C(512, 312); g.fillStyle = '#e8edf4'; g.fillRect(0, 0, 512, 312); g.fillStyle = '#2f6b52'; g.fillRect(0, 0, 512, 30); for (let y = 0; y < 13; y++) for (let x = 0; x < 6; x++) { g.strokeStyle = '#c3ccd8'; g.strokeRect(x * 86, 40 + y * 21, 86, 21); if (y < 7 && rnd() < .8) { g.fillStyle = y ? '#6b7686' : '#39414e'; g.fillRect(x * 86 + 8, 47 + y * 21, 20 + rnd() * 48, 7); } } g.strokeStyle = '#2f6b52'; g.lineWidth = 3; g.strokeRect(86, 187, 86, 21);
        screen(c, .62, .36, -.62 + .034 * Math.sin(.16), 1.12, -1.12 + .034, .16, 'uMon', '.40');
    }
}
/* ───────── 엔딩 ①·②: 그의 방 창가. 정전이라 빛은 상 위의 초(uRL)와 창턱의 초(uHt) 둘뿐 (창밖은 강 건너 아파트 3D 그대로, 남은 촛불이 하나씩 꺼짐) ───────── */
const room = new T.Group(), room1 = new T.Group(), room2 = new T.Group(), RP = [-40, 8, 0], RY = -0.86; room.position.set(...RP); room.rotation.y = RY; const mits = new T.Group(), bowls = new T.Group(), pot = new T.Group(); room.add(room1, room2, mits, bowls, pot); scene.add(room); const roomItem = {}, phones = []; // phones: 세로 화면에선 상 가운데로 모음
Object.assign(U, { uRL: { value: 1 }, uHt: { value: 1 }, uRW: v3(), uPx: { value: .5 }, uPeel: { value: 0 }, uPhA: { value: 0 }, uPhB: { value: 0 }, uRf: { value: 0 }, uTr: { value: 0 }, uTwo: { value: new T.Vector2() }, uStm: { value: 1 }, uSt2: { value: 0 } });
{
    const vsR = 'varying vec3 vP,vE;varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normal;vP=position;vec4 w=modelMatrix*vec4(position,1.);vE=(cameraPosition-w.xyz)*mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}';
    const RC = Math.cos(RY).toFixed(5), RS = Math.sin(RY).toFixed(5);
    Object.assign(U, { uSm: { value: [] }, uSv: { value: [] } });
    // a: 0~1.4 윤기 · 2 초(r = 아래 0 ~ 심지 1, g = 창턱의 초면 1) · 5 나무 상 · 6 뜨개(rgb = 무늬 자리) · 4 체크무늬 담요(rg = 천 위의 자리) · 7 라면 국물(rgb = 자리) · 9 마루
    const inside = mat(`attribute vec4 aC;varying vec4 vC;varying vec3 vP,vN,vE;vec3 loc(vec3 v){return vec3(${RC}*v.x-(${RS})*v.z,v.y,${RS}*v.x+${RC}*v.z);}
void main(){vC=aC;vec4 w=modelMatrix*vec4(position,1.);vP=loc(w.xyz-vec3(${RP.map(v => v.toFixed(2)).join(',')}));vN=loc(mat3(modelMatrix)*normal);vE=loc(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec4 vC;varying vec3 vP,vN,vE;uniform float uRL,uHt,uPhA,uPhB,uPx;uniform vec3 uRW;uniform sampler2D uSm[3];uniform mat4 uSv[3];vec3 e,n,gn;float gl,pw,ca,sa;
const vec3 LL=vec3(-.36,.70,-1.64),LH=vec3(.26,.86,-2.72),LC=vec3(.3,2.,.3); // 상 위의 초 · 창턱의 초 · 천장에 되비친 빛
float dp(sampler2D s,vec2 u){return dot(texture2DLodEXT(s,u,0.).rgb,vec3(1.,1./255.,1./65025.))*8.;}
float shd(sampler2D s,mat4 m,vec3 l,float w){vec3 p=vP+gn*.007;if(dot(gn,l-p)<0.)return 0.;float d=distance(p,l);vec4 q=m*vec4(p,1.);if(q.w<.05)return 1.;vec2 u=q.xy/q.w*.5+.5;if(u.x<.01||u.y<.01||u.x>.99||u.y>.99)return 1.;
 float o=0.,k=0.;mat2 R=mat2(ca,sa,-sa,ca);for(int i=0;i<4;i++){float a=float(i)*1.5708+.4;float z=dp(s,u+R*vec2(cos(a),sin(a))*w*.8);if(z<d-.012){o+=z;k+=1.;}}
 if(k<.5)return 1.;float r=clamp((d-o/k)/(o/k)*1.6,.06,1.)*w,t=0.;for(int i=0;i<9;i++){float f=float(i)+.5,a=f*2.4;t+=step(d-.012,dp(s,u+R*vec2(cos(a),sin(a))*sqrt(f/9.)*r));}return t/9.;} // 멀리 떨어질수록 흐린 그림자
vec3 pt(vec3 l,vec3 c,float r,float s){vec3 d=l-vP;float q=dot(d,d);d/=sqrt(q);return c*(.15+s*(max(dot(n,d),0.)*.95+gl*pow(max(dot(n,normalize(d+e)),0.),pw)*2.5))/(1.+q*r);}
void main(){n=normalize(vN);e=normalize(vE);if(dot(n,e)<0.)n=-n;gn=n;float A=vC.a;gl=A<1.45?A:0.;pw=60.;vec3 al=vC.rgb;float fz=0.,rf=gl;
 float an=h1(gl_FragCoord.xy)*6.283;ca=cos(an);sa=sin(an);
 float g=texture2D(uN,vP.xz*1.1).r*.5+texture2D(uN,vP.xy*1.3).g*.5;
 if(abs(A-5.)<.4||abs(A-9.)<.4){vec2 q=abs(n.y)>.5?vP.xz:vec2(vP.x,vP.y+vP.z);float fl=step(7.,A);if(fl>.5)q=vec2(vP.z,vP.x);float id=fl*floor(q.y/.15),tn=h1(vec2(id,3.7));q.x+=tn*7.;
  float w=texture2D(uN,vec2(q.x*.16,q.y*1.3)+tn).r,fi=texture2D(uN,vec2(q.x*.7,q.y*13.)+tn).g,ri=.5+.5*sin((q.y*60.+w*26.));al*=(.74+.30*w+.34*(fi-.5))*mix(1.,.80,ri*ri*ri)*(fl>.5?.72+.4*tn:1.5);
  if(fl>.5){float se=abs(fract(q.y/.15)-.5)*.15;al*=1.-.75*smoothstep(.0715,.0745,se);}gl=.16+.22*fi;rf=mix(.55,.35,fl);pw=16.;n=normalize(n+vec3((fi-.5)*.05,0.,(w-.5)*.03));}
 else if(abs(A-6.)<.4){vec2 q=(vC.rg-.5)*.2;float cu=1.-abs(vC.b-.5)*2.;vec3 k0=mix(vec3(.62,.10,.065),vec3(.085,.19,.42),step(.6,vC.b)),cr=vec3(.86,.77,.62);
  vec2 st=vec2(q.x/.0088,q.y/.0072);float f=abs(fract(st.x)-.5)*2.,v=st.y+f*.6,s=fract(v),ed=smoothstep(0.,.3,s)*smoothstep(1.,.72,s)*smoothstep(0.,.22,f)*smoothstep(1.,.8,f);
  float iv=floor(v),iu=floor(st.x),pa=0.;if(iv<-8.5&&iv>-15.5){float c=abs(iv+12.);pa=step(abs(mod(iu,6.)-3.+.0),3.-c)*step(mod(iu+c,2.),.5);if(c>2.5)pa=1.;pa*=step(abs(q.x),.052);}
  al=mix(k0,cr,pa)*(.42+.80*ed);float rb=.5+.5*cos(q.x/.0098*6.283);al=mix(al,cr*(.40+.62*rb)*(.85+.15*sin(q.y/.0042*6.283)),step(.5,cu));al*=.82+.36*texture2D(uN,q*21.).g;fz=.5;n=normalize(n+vec3((f-.5)*.35*(1.-cu),0.,(s-.5)*.45*(1.-cu)));}
 else if(abs(A-7.)<.4){vec2 q=(vC.rg-.5)*.2;al=mix(vec3(.50,.15,.035),vec3(.34,.085,.02),smoothstep(.05,.095,length(q)));gl=1.1;rf=1.;pw=90.;
  for(int i=0;i<2;i++){vec2 c=q/(i==0?.013:.007)+float(i)*5.3,id=floor(c),o=fract(c)-.5-(vec2(h1(id),h1(id+9.))-.5)*.45;float r=.16+.26*h1(id+4.),d=length(o)/r,on=step(.38,h1(id+2.));al=mix(al,vec3(.86,.42,.10),on*smoothstep(1.,.8,d)*.55);al+=vec3(.9,.55,.2)*on*smoothstep(.16,.0,abs(d-.9))*.35;n=normalize(n+vec3(o.x,0.,o.y)*on*step(d,1.)*.35);}} // 떠 있는 기름
 float sL=1.,sH=1.,sC=1.;if(uRL>.01){sL=shd(uSm[0],uSv[0],LL,.020);sC=shd(uSm[2],uSv[2],LC,.030);}if(uHt>.01)sH=shd(uSm[1],uSv[1],LH,.022);
 vec3 L=vec3(.010,.013,.022)+vec3(.040,.025,.015)*(uRL+uHt*.5)+uRW*.16+pt(LC,vec3(1.,.66,.40),.30,sC)*uRL*.20;
 L+=pt(LL,vec3(1.,.64,.35),1.9,sL)*uRL*1.5+pt(LH,vec3(1.,.63,.34),1.15,sH)*uHt*1.3+pt(vec3(.2,1.45,-2.95),uRW,.35,1.)
  +pt(vec3(-uPx,.62,-1.2),vec3(.50,.68,1.),7.,1.)*uPhA*.6+pt(vec3(uPx,.62,-1.2),vec3(.50,.68,1.),7.,1.)*uPhB*.6;
 vec3 c=al*(A>4.?1.:.78+.44*g)*L;float ne=max(dot(n,e),0.);c+=al*L*fz*pow(1.-ne,2.)*1.6;                                   // 털실 보풀
 if(rf>.25&&A<20.){vec3 r=reflect(-e,n);if(r.z<-.02){float t=(-2.93-vP.z)/r.z;vec3 h=vP+r*t;float w=smoothstep(-1.26,-1.18,h.x)*smoothstep(1.64,1.56,h.x)*smoothstep(.60,.70,h.y)*smoothstep(2.2,2.1,h.y)*(1.-smoothstep(.05,.03,abs(h.x-.42)))*step(.02,t);
  c+=(vec3(.05,.08,.17)+uRW*.9+vec3(.5,.34,.16)*smoothstep(.62,.75,texture2D(uN,h.xy*1.7).r)*smoothstep(1.5,1.,h.y)*uRL)*w*rf*(.05+.95*pow(1.-ne,4.));}} // 창이 비침
 if(abs(A-4.)<.4){vec2 q=vC.rg,g=abs(fract(q/.17)-.5)*2.,f=abs(fract(q/.17+.5)-.5)*2.;float w=.86+.14*sin(q.x*520.)*sin(q.y*520.),bd=(smoothstep(.50,.56,g.x)+smoothstep(.50,.56,g.y))*.5,ln=max(smoothstep(.93,.96,f.x),smoothstep(.93,.96,f.y));
  vec3 a=mix(vec3(.86,.78,.62),vec3(.40,.17,.12),bd*.86);a=mix(a,vec3(.92,.86,.70),ln*.5);c=a*L*w*(.62+.38*texture2D(uN,q*2.7).r*1.4);} // 체크무늬 담요
 if(abs(A-2.)<.4){float k=vC.g>.5?uHt:uRL,h=vC.r;c=vec3(.78,.70,.57)*L*.8+vec3(1.,.55,.23)*k*(.10+1.1*h*h*h);} // 촛농: 불꽃 가까이가 속에서 비침
 gl_FragColor=vec4(c,1.);}`);
    /* 그림자: 방은 안 움직이므로 불빛 셋(상의 초·창턱의 초·천장)에서 본 깊이를 한 번만 그려 둠 */
    const dm = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uL: { value: new T.Vector3() } }, vertexShader: 'attribute vec4 aC;varying vec3 vP;varying float vA;void main(){vA=aC.a;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec3 vP;varying float vA;uniform vec3 uL;void main(){if(abs(vA-2.)<.4)discard;float d=min(distance(vP,uL)/8.,.9999);vec3 e=fract(d*vec3(1.,255.,65025.));e.xy-=e.yz/255.;gl_FragColor=vec4(e,1.);}' });
    const lights = [[[-.36, .70, -1.64], [-.1, .2, -1.2], 130, .05], [[.26, .86, -2.72], [0, .35, -1.4], 128, .06], [[.3, 2, .3], [0, .3, -1.7], 100, .3]].map(([p, t, fov, near]) => { const c = new T.PerspectiveCamera(fov, 1, near, 9); c.position.set(...p); c.lookAt(...t); c.updateMatrixWorld(); const tg = new T.WebGLRenderTarget(1024, 1024, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); U.uSm.value.push(tg.texture); U.uSv.value.push(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); return [c, tg]; });
    room.depthMat = dm;
    room.shade = () => { const ds = new T.Scene(), old = renderer.getClearColor(new T.Color()).clone(), oa = renderer.getClearAlpha(); room.traverse(o => { if (o.material !== inside || (o.parent !== room && !o.parent.visible)) return; const m = new T.Mesh(o.geometry, dm); m.position.copy(o.position); m.rotation.copy(o.rotation); m.frustumCulled = false; ds.add(m); });
        renderer.setClearColor(0xffffff, 1); for (const [c, tg] of lights) { dm.uniforms.uL.value.copy(c.position); renderer.setRenderTarget(tg); renderer.clear(); renderer.render(ds, c); } renderer.setRenderTarget(null); renderer.setClearColor(old, oa); };
    const smooth = () => Object.assign(new Bag(), { smooth: 1 }), b = smooth(), W1 = 0xb9ab98, WD = 0x8a6242, bx = (...a) => b.box(...a);
    bx(5.4, .05, 5, 0, -.025, -1, 0x7d5a3e, 9); bx(5.3, .10, .02, 0, .05, -2.885, 0xd8cbb6, .4); bx(5.3, .012, .03, 0, .104, -2.88, 0xe3d8c4, .5); bx(5.4, .05, 5, 0, 2.62, -1, W1); bx(.05, 2.7, 5, -2.6, 1.3, -1, W1); bx(.05, 2.7, 5, 2.7, 1.3, -1, W1);
    bx(1.4, 2.7, .12, -1.95, 1.3, -2.96, W1); bx(1.1, 2.7, .12, 2.2, 1.3, -2.96, W1); bx(3, .62, .12, .2, .30, -2.96, W1); bx(3, .5, .12, .2, 2.42, -2.96, W1);
    bx(3.04, .035, .30, .2, .617, -2.80, 0xd8cbb6, .3); for (const [x, w] of [[-1.24, .07], [.42, .045], [1.64, .07]]) bx(w, 1.6, .07, x, 1.4, -2.92, 0xcfc4b2); bx(2.95, .06, .07, .2, 2.17, -2.92, 0xcfc4b2);
    for (const [x, w] of [[-1.36, .52], [1.78, .50]]) { const g = new T.PlaneGeometry(w, 2.25, 40, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin((a.getX(i) + w) * 62) * .035 + Math.sin(a.getX(i) * 21) * .02); b.add(g, at(x, 1.33, -2.70), 0xb58a68); }
    b.rod(V(-1.75, 2.46, -2.7), V(2.15, 2.46, -2.7), .014, 0x5a4334);
    const cyl = (r1, r2, h, x, y, z, c, a, n = 24, open) => b.add(new T.CylinderGeometry(r1, r2, h, n, 1, !!open), at(x, y, z), c, a);
    const mug = (x, c, s) => { cyl(.044, .040, .105, x, .69, -2.76, c, .8); cyl(.038, .038, .004, x, .744, -2.76, 0x2a1a12, 1); b.add(new T.TorusGeometry(.030, .008, 8, 16), at(x + s * .05, .69, -2.76), c, .6); }; mug(-.13, 0xa8402e, -1); mug(.07, 0x3c628e, 1); // 컵 두 개(빨강·파랑, 마지막 길의 그 창)
    bx(1.5, .03, .74, 0, .4575, -1.36, WD, 5); bx(1.49, .014, .73, 0, .436, -1.36, WD, 5); bx(1.36, .05, .02, 0, .405, -1.03, 0x6d4c33, 5); for (const s of [-1, 1]) for (const z of [-1.66, -1.06]) bx(.05, .43, .05, s * .68, .215, z, 0x6d4c33); // 낮은 상
    // 초 두 개: 상 위 접시의 초 · 창턱의 굵은 초(마지막 길에서 보이던 그 불)
    const candle = (r1, h, x, y, z, k) => { b.tint(new T.CylinderGeometry(r1, r1 * 1.05, h, 28, 6), at(x, y + h / 2, z), (a, c) => [c / h + .5, k, 0], 2); for (let i = 0; i < 5; i++) { const a = i * 1.9 + k, l = h * (.25 + (i % 3) * .16); b.tint(new T.CylinderGeometry(.0035, .0045, l, 8, 3), at(x + Math.cos(a) * r1, y + h - l / 2 - .002, z + Math.sin(a) * r1), (p, c) => [1 - (.5 - c / l) * l / h, k, 0], 2); } cyl(.0011, .0011, .016, x, y + h + .007, z, 0x15100c, .2, 6); cyl(r1 * 1.9, r1 * 1.5, .012, x, y + .006, z, k ? 0x8d6a4a : 0xc9c2b4, .8, 36); };
    candle(.021, .185, -.36, .4735, -1.64, 0); candle(.036, .195, .26, .6350, -2.74, 1);
    bx(.5, .52, 1.1, 1.36, .26, -.95, 0x5a5f68); // 소파 팔걸이
    cyl(.05, .04, .09, 1.12, .68, -2.78, 0xb9714e); for (let i = 0; i < 9; i++) { const a = i * .7, l = .10 + (i % 3) * .04; b.rod(V(1.12, .72, -2.78), V(1.12 + Math.cos(a) * l * .7, .74 + l, -2.78 + Math.sin(a) * .05), .006, 0x4f7a4a); }
    room.add(b.mesh(inside));
    const tex = (w, h, W2, H2, x, y, z, rz, fn) => { const c = document.createElement('canvas'); c.width = W2; c.height = H2; fn(c.getContext('2d', CPU)); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uM: { value: new T.CanvasTexture(c) } }), vertexShader: vsR, fragmentShader: 'uniform sampler2D uM;uniform float uRL,uHt;uniform vec3 uRW;varying vec2 vU;void main(){gl_FragColor=vec4(texture2D(uM,vU).rgb*(vec3(.03,.035,.05)+vec3(.34,.24,.15)*uRL+vec3(.22,.08,.03)*uHt+uRW*.2),1.);}' })); m.position.set(x, y, z); m.rotation.z = rz; room.add(m); };
    tex(.34, .24, 340, 240, -1.93, 1.52, -2.89, -.05, g => { g.fillStyle = '#f3ede0'; g.fillRect(0, 0, 340, 240); const l = g.createLinearGradient(0, 14, 0, 226); l.addColorStop(0, '#8fc7e6'); l.addColorStop(.45, '#d7eef2'); l.addColorStop(.46, '#2f86b0'); l.addColorStop(.75, '#58b3c4'); l.addColorStop(.77, '#f2e2b8'); l.addColorStop(1, '#e6cf98'); g.fillStyle = l; g.fillRect(14, 14, 312, 212); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); for (let x = 14; x <= 326; x += 8) g.lineTo(x, 130 + i * 18 + Math.sin(x * .06 + i * 2) * 3); g.stroke(); } }); // 바다 엽서
    for (const [x, r] of [[-1.98, .06], [-1.85, -.03]]) tex(.11, .21, 110, 210, x, 1.25, -2.885, r, g => { g.fillStyle = '#e9e0cc'; g.fillRect(0, 0, 110, 210); g.fillStyle = '#b5543a'; g.fillRect(0, 0, 110, 58); g.fillStyle = '#8b8172'; for (let i = 0; i < 4; i++) g.fillRect(14, 82 + i * 22, 82 - i * 14, 6); g.setLineDash([5, 5]); g.strokeStyle = '#8b8172'; g.beginPath(); g.moveTo(0, 170); g.lineTo(110, 170); g.stroke(); }); // 전시 표 두 장
    // 초 옆에 말리는 장갑 두 켤레(한 짝씩 따로 = 바꿔 놓을 수 있게)
    { let q; const M4 = () => new T.Matrix4();
        const loft = (m, nt, f, flag) => { const nu = 26, p = [], ix = []; for (let j = 0; j <= nt; j++) { const o = f(j / nt); for (let i = 0; i <= nu; i++) { const a = i / nu * 6.2832, s = Math.sin(a); p.push(o.x + Math.cos(a) * o.w * (o.dx || 1), .004 + o.h * (s > 0 ? 1 + s * .9 : 1 + s * .55), o.z - Math.cos(a) * o.w * (o.dz || 0)); } } for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b2 = a + nu + 1; ix.push(a, b2, a + 1, b2, b2 + 1, a + 1); }
            const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); q.tint(g, m, (x, y, z) => [x / .2 + .5, z / .2 + .5, flag], 6); };
        const mit = (c, f) => { q = smooth(); const m = at(0, 0, 0).multiply(M4().makeScale(1.08, 1.1, 1.2)); // 손등이 도톰하고 끝이 둥근 벙어리장갑
            loft(m, 22, t => { const e = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .62) / .38) ** 2)); return { x: 0, z: -.006 - .148 * t, w: (.036 + .013 * Math.min(1, t * 3)) * Math.max(.03, e), h: (.0125 + .0045 * Math.sin(t * 2.6)) * Math.max(.05, e) }; }, c);
            loft(m, 14, t => { const e = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .55) / .45) ** 2)), d = .062 * t; return { x: f * (.028 + d * .62), z: -.046 - d * .85, w: .0225 * Math.max(.05, e), h: .0125 * Math.max(.06, e), dx: .8, dz: f * .55 }; }, c);
            loft(m, 8, t => ({ x: 0, z: .032 - .040 * t, w: .041 + .003 * Math.sin(t * 3.14), h: .0145 + .002 * Math.sin(t * 3.14) }), .5); const o = q.mesh(inside); mits.add(o); };
        mit(0, -1); mit(0, 1); mit(1, -1); mit(1, 1); }
    // ① 상 끝에서 둘 앞으로 넓게 펼친 담요 한 장
    { const q = smooth(), g = new T.PlaneGeometry(2.3, 1.02, 110, 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - .10, u = p.getY(i) / 1.02 + .5, z = -1.13 + u * 1.02 + .035 * Math.sin(x * 2.3 + .6), k = Math.min(1, u * 9); p.setXYZ(i, x + .02 * Math.sin(z * 8), .477 + k * (.026 + .017 * Math.sin(x * 4.6 + z * 3.4) + .009 * Math.sin(x * 10.3 - z * 7.5) + .004 * Math.sin(x * 21 + z * 15)) - Math.max(0, u - .16) ** 2 * .10, z); } g.computeVertexNormals();
        const uv = g.attributes.uv, n = p.count; let c = 0; q.tint(g, new T.Matrix4(), () => { const k = c++ % n, U1 = uv.getX(k) * 2.3, V1 = (1 - uv.getY(k)) * 1.02; return [U1, V1, 0]; }, 4); room1.add(q.mesh(inside)); }
    // ② 다 불은 라면 두 그릇, 물잔 두 개, 폰 두 대 · 개어 둔 채 아무도 안 덮은 담요
    { const q = smooth(), fold = () => { q.add(pane(.54, .05, 1.0, .024), at(1.36, .515, -1.42), 0xc9a468); for (let i = 0; i < 9; i++) q.box(.545, .004, .035, 1.36, .567, -1.36 + i * .105, 0x9b5a38); q.box(.03, .30, .96, 1.085, .40, -.94, 0xc9a468); }, prof = [[.045, 0], [.05, .012], [.085, .035], [.106, .078], [.101, .078], [.08, .038], [.0, .02]].map(p => new T.Vector2(...p));
        fold(); room2.add(q.mesh(inside)); for (const s of [-1, 1]) { const q = smooth(), x = 0, z = 0; q.add(new T.LatheGeometry(prof, 36), at(x, .473, z), s < 0 ? 0xc9c2b4 : 0xb9b4aa, .7); q.tint(new T.CircleGeometry(.0965, 40).applyMatrix4(new T.Matrix4().makeRotationX(-Math.PI / 2)), at(x, .5335, z), (a, c, d) => [a / .2 + .5, d / .2 + .5, 0], 7); q.add(new T.TorusGeometry(.1035, .0028, 8, 48), at(x, .5515, z, 0, Math.PI / 2), s < 0 ? 0xa8402e : 0x3c628e, 1);
            for (const k of [-1, 1]) { const ex = x + k * .036 + .008, ez = z + .030 - k * .012; q.add(new T.SphereGeometry(.024, 24, 14), at(ex, .5385, ez, k).multiply(new T.Matrix4().makeScale(1.25, .44, 1)), 0xf4ecdc, .9); q.add(new T.SphereGeometry(.0125, 20, 12), at(ex, .5450, ez).multiply(new T.Matrix4().makeScale(1, .55, 1)), 0xf09a28, 1.3); } // 계란 두 개
            for (let i = 0; i < 34; i++) { const a = rnd() * 6.3, r = rnd() * .055, t = new T.TorusGeometry(.018 + rnd() * .026, .0042, 5, 14, 2.2 + rnd() * 3.4); q.add(t, at(x + Math.cos(a) * r, .537 + rnd() * .010, z + Math.sin(a) * r, 0, -Math.PI / 2 + (rnd() - .5) * .5).multiply(new T.Matrix4().makeRotationZ(rnd() * 6)), [0xe7c98a, 0xdcb873, 0xf0d9a4][i % 3], .5); }
            for (let i = 0; i < 13; i++) q.add(new T.TorusGeometry(.0062, .0019, 5, 12), at(x + (rnd() - .5) * .12, .5475 + rnd() * .003, z - .02 + (rnd() - .5) * .09, 0, -Math.PI / 2 + (rnd() - .5) * .6), i % 3 ? 0x6fa844 : 0xb9cf8a, .6); for (const k of [0, .016]) q.rod(V(x - .10 + k, .478, z + .135), V(x + .11 + k, .478, z + .150), .0032, 0x7a4a2c); bowls.add(q.mesh(inside)); }
        for (const s of [-1, 1]) { const p = smooth(); p.add(pane(.076, .152, .008, .012), at(0, .474, -1.16, s * -.18, -Math.PI / 2), 0x15171c, 1); const m = p.mesh(inside); phones.push([m, s, 0]); room2.add(m); }
        for (const [s, u] of [[-1, 'uPhA'], [1, 'uPhB']]) { const m = new T.Mesh(new T.PlaneGeometry(.068, .143), new T.ShaderMaterial({ uniforms: U, vertexShader: vsR, fragmentShader: `uniform float ${u};varying vec2 vU;void main(){float l=step(.12,vU.y)*step(vU.y,.17)*step(.1,vU.x)*step(vU.x,.8);float b=step(.3,vU.y)*step(fract(vU.y*7.),.6)*step(vU.x,.45+.4*fract(floor(vU.y*7.)*.37));vec3 c=vec3(.16,.21,.33)+vec3(.30,.36,.46)*b*.6+vec3(.75,.80,.9)*l*.7;gl_FragColor=vec4(mix(vec3(.006,.007,.010),c*1.35,${u}),1.);}` })); m.rotation.set(-Math.PI / 2, s * -.18, 0, 'YXZ'); m.position.set(0, .4835, -1.16 - Math.cos(.18) * .076); phones.push([m, s, -Math.sin(s * -.18) * .076]); room2.add(m); }
        const gls = (x, z, tr) => { const o = { uniforms: Object.assign({}, U, { uK: { value: tr } }), transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: vsR };
            const side = new T.Mesh(new T.CylinderGeometry(.036, .031, .105, 32, 1, true), new T.ShaderMaterial(Object.assign({ fragmentShader: 'uniform float uRL,uPhA,uPhB;uniform vec3 uRW;varying vec3 vN,vE;varying vec2 vU;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vE))),2.2);float w=step(vU.y,.72);vec3 c=(vec3(1.,.72,.45)*uRL+uRW*1.4+vec3(.4,.55,.9)*(uPhA+uPhB)*.3)*.75+.02;float hl=smoothstep(.03,.0,abs(vU.x-.12))+.5*smoothstep(.02,.0,abs(vU.x-.58));gl_FragColor=vec4(c,f*.75+.05+w*.05+hl*.5+step(.975,vU.y)*.4);}' }, o))); side.position.set(x, .526, z); side.renderOrder = 3;
            const wat = new T.Mesh(new T.CircleGeometry(.034, 40), new T.ShaderMaterial(Object.assign({ fragmentShader: 'uniform float uT,uTr,uK,uRL;uniform vec3 uRW;varying vec2 vU;varying vec3 vE;void main(){vec2 q=(vU-.5)*2.;float r=length(q),k=uTr*uK*(.6+.4*sin(uT*2.3));float s=cos(r*24.-uT*19.)*k;vec2 g=(q/max(r,.05))*s*.42;float l=pow(max(0.,1.-length(q+g*1.4-vec2(.35,.42))*.9),3.);float ring=smoothstep(.25,1.,s)*(1.-r*.4);vec3 c=vec3(1.,.72,.44)*uRL*(.16+l*1.1+ring*.55)+uRW*(.25+l*.7+ring*.5);gl_FragColor=vec4(c,.55+.3*ring);}' }, o))); wat.position.set(x, .550, z); wat.rotation.x = -Math.PI / 2; wat.renderOrder = 2; room2.add(side, wat); };
        gls(.0, -1.235, 1); gls(.365, -1.27, 0); }
    { // ① 휴대용 버너 위의 양은냄비 · 상에 엎어 둔 내 폰
        const q = smooth(), x = .45, z = -1.45, G2 = 0xd8a53a; q.box(.25, .040, .20, x, .494, z, 0x2f343d, .7); q.box(.07, .030, .20, x + .155, .489, z, 0x23272e, .7); q.add(new T.CylinderGeometry(.016, .016, .014, 20), at(x + .155, .492, z + .106, 0, Math.PI / 2), 0xb9bec8, 1.2); q.add(new T.CylinderGeometry(.048, .052, .012, 24), at(x, .520, z), 0x15171c, .6);
        q.add(new T.LatheGeometry([[0, 0], [.080, 0], [.088, .008], [.092, .078], [.097, .080], [.097, .084], [.088, .092], [.03, .104], [0, .105]].map(p => new T.Vector2(...p)), 44), at(x, .528, z), G2, 1.3); q.add(new T.SphereGeometry(.012, 16, 10), at(x, .641, z), 0x1c1c20, 1); for (const s of [-1, 1]) q.add(new T.TorusGeometry(.021, .0045, 8, 16), at(x + s * .108, .590, z, 0, Math.PI / 2), G2, 1.2); pot.add(q.mesh(inside));
        const p = smooth(); p.add(pane(.076, .152, .008, .012), at(.63, .474, -1.215, -.2, -Math.PI / 2), 0x15171c, 1); room1.add(p.mesh(inside)); }
    const MIT = [[[-.43, -1.24, .30], [-.285, -1.20, -.02], [-.08, -1.22, .10], [.075, -1.24, -.30]], [[-.70, -1.33, .16], [-.605, -1.31, -.04], [-.495, -1.32, .06], [-.40, -1.31, -.10]]];
    room.lay = o => { // 고른 일에 따라 상 위가 바뀜: ramen 라면을 덜어 옴 · swap 장갑 한 짝씩 바꿈
        const one = room1.visible, tall = cam.aspect < 1, k = [one, tall, o.ramen, o.swap].join(); if (room.laid === k) return; room.laid = k; room.shaded = ''; bowls.visible = !one || !!o.ramen; pot.visible = one && !o.ramen;
        bowls.children.forEach((m, i) => m.position.set(one ? (i ? .49 : .26) - (tall ? .04 : 0) : i ? .215 : -.215, 0, one ? -1.42 : -1.44)); const p = MIT[one ? 0 : 1], q = o.swap ? [0, 3, 2, 1] : [0, 1, 2, 3]; mits.children.forEach((m, i) => { const a = p[q[i]]; m.position.set(a[0], .474, a[1]); m.rotation.y = a[2]; }); };
    for (const k of ['hotpack', 'choco']) { const m = photo(item(k), .15, .15, .42); m.position.set(.27, .478, -1.62); m.rotation.set(-Math.PI / 2, 0, -.2); room.add(m); roomItem[k] = m; }
    // 유리: 서리 + 촛불 둘이 비침 + 입김 자리 두 개
    const pl = (w, h, x, y, z, fs, ord) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: vsR, fragmentShader: 'uniform sampler2D uN;uniform float uT,uRL,uRf,uHt,uStm;uniform vec2 uTwo;uniform vec3 uRW;varying vec2 vU;varying vec3 vP,vE;' + FLAME + fs })); m.position.set(x, y, z); m.renderOrder = ord; room.add(m); return m; };
    pl(2.86, 1.56, .2, 1.40, -2.93, `void main(){vec2 p=vec2(vP.x+.2,vP.y+1.4);float ed=min(min(vP.x+1.43,1.43-vP.x),min(vP.y+.78,.78-vP.y))/.78;
 vec2 wp=p*900.+(vec2(texture2D(uN,p*.9).g,texture2D(uN,p*.9+.37).b)-.5)*420.;float nee=max(1.-abs(texture2D(uN,wp*.0052).r-.5)*11.,(1.-abs(texture2D(uN,wp.yx*.0098+.2).g-.5)*10.)*.8);nee=max(nee,0.);
 float big=texture2D(uN,p*.55).r,mid=texture2D(uN,p*2.6).g;float two=exp(-pow(length(p-vec2(-.17,1.16))/.115,4.))*uTwo.x+exp(-pow(length(p-vec2(.10,1.18))/.115,4.))*uTwo.y; // x 그의 자리 · y 내 자리
 float v=ed+(big-.5)*.5+(mid-.5)*.3-nee*.12+two*(.75+.12*sin(uT*1.3)),g=uRf*1.7-.1,a=smoothstep(g,g-.32,v)*smoothstep(0.,.08,uRf);
 vec3 c=mix(vec3(.12,.16,.24),vec3(.27,.33,.44),clamp(nee*.45+mid*.55+texture2D(uN,p*9.).b*.25,0.,1.))+vec3(.07,.045,.025)*uRL*(.5+nee)+uRW*.8;
 vec2 v2=vE.xy/vE.z;vec3 rf=flame(p-v2*.19-vec2(.26,.838),uHt,1.)*.42+flame(p-v2*1.29-vec2(-.36,.675),uRL,2.)*.30; // 거울에 비친 자리 = 유리 너머 같은 거리
 gl_FragColor=vec4(c*a+rf*(1.-a*.7),a*.9+max(rf.r,0.)*.25);}`, 1).material.blending = T.CustomBlending;
    const gm = room.children[room.children.length - 1].material; gm.blendSrc = T.OneFactor; gm.blendDst = T.OneMinusSrcAlphaFactor;
    for (const [x, y, z, u, q] of [[-.36, .675, -1.64, 'uRL', 2], [.26, .838, -2.74, 'uHt', 1]]) pl(.5, .5, x, y + .06, z, `void main(){gl_FragColor=vec4(flame(vec2((vU.x-.5)*.5,(vU.y-.5)*.5+.06),${u},${q}.),1.);}`, 5).material.blending = T.AdditiveBlending; // 불꽃
    pl(.62, .78, -.03, 1.12, -2.755, `void main(){vec2 q=vec2((vU.x-.5)*.62,vU.y);float t=uT*.10,w=texture2D(uN,vec2(vU.x*.5,vU.y*.55-t)).r-.5,k=smoothstep(.0,.62,q.y);float a=0.;for(int i=0;i<2;i++){float s=i==0?-1.:1.;float x=q.x-s*.10*(1.-k)-w*.22*q.y-.018*sin(q.y*9.-uT*.9+s*(1.-k)*2.);a+=exp(-pow(x/(.012+.045*q.y),2.));}
 a*=smoothstep(.0,.06,q.y)*pow(1.-q.y,1.4)*(.55+.9*texture2D(uN,vec2(vU.x*1.3,vU.y*.9-t*1.8)).g);gl_FragColor=vec4(vec3(.95,.80,.66)*(.35+.65*uRL)+uRW*.4,a*.34*uStm);}`, 2);
    pl(.80, .46, 0, .775, -1.44, `uniform float uSt2;void main(){float a=0.,t=uT*.13;for(int i=0;i<2;i++){float s=i==0?-1.:1.,w=texture2D(uN,vec2(vU.x*.7+s*.3,vU.y*.6-t)).r-.5,x=(vU.x-.5)*.8-s*.215-w*.16*vU.y;a+=exp(-pow(x/(.03+.05*vU.y),2.))*(.4+texture2D(uN,vec2(vU.x*2.1,vU.y*.8-t*1.5)).g);}a*=smoothstep(0.,.12,vU.y)*pow(1.-vU.y,1.6);gl_FragColor=vec4(vec3(1.,.78,.58)*(.2+.8*uRL),a*.22*uSt2);}`, 4);
}
/* ───────── 엔딩 ④: 본가 식탁 (내 자리에서. 정전이라 꺼진 전등 밑에 랜턴을 걸어 둠. 그릇마다 랜턴 그림자, 창밖 먼 언덕에 촛불 하나만 끝까지 켜짐) ───────── */
const dining = new T.Group(), TP = [0, .45, 0], egg2 = new T.Group(), peeled = new T.Group(), bagOf = new T.Group(); dining.position.set(...TP); scene.add(dining); dining.add(egg2, peeled, bagOf); let clockHands = null;
{
    const Y = .74, LZ = -.96, occ = [], b = Object.assign(new Bag(), { smooth: 1 }), bx = (...a) => b.box(...a), sc = (x, y, z) => new T.Matrix4().makeScale(x, y, z), rz = a => new T.Matrix4().makeRotationZ(a);
    const cyl = (r1, r2, h, x, y, z, c, a, n = 28, open, bag = b) => bag.add(new T.CylinderGeometry(r1, r2, h, n, 1, !!open), at(x, y, z), c, a), lathe = (pts, x, y, z, c, a, bag = b) => bag.add(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 40), at(x, y, z), c, a);
    // 방
    bx(4.4, .05, 4.4, 0, -.025, -.6, 0x7a5638, .15); bx(4.4, .05, 4.4, 0, 2.5, -.6, 0xd9cdb6); for (const s of [-1, 1]) bx(.05, 2.6, 4.4, s * 2.15, 1.25, -.6, 0xcdbd9c);
    bx(1.2, 2.6, .12, -1.55, 1.25, -2.66, 0xcdbd9c); bx(1.2, 2.6, .12, 1.55, 1.25, -2.66, 0xcdbd9c); bx(1.9, .98, .12, 0, .49, -2.66, 0xcdbd9c); bx(1.9, .46, .12, 0, 2.31, -2.66, 0xcdbd9c);
    bx(2.0, .035, .22, 0, .985, -2.56, 0xe6dac2, .3); for (const [x, w] of [[-.93, .07], [0, .045], [.93, .07]]) bx(w, 1.12, .06, x, 1.53, -2.62, 0xe0d4bc); bx(1.9, .06, .06, 0, 2.07, -2.62, 0xe0d4bc);
    for (const s of [-1, 1]) { const g = new T.PlaneGeometry(.42, 1.22, 40, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 74) * .028 + Math.sin(a.getX(i) * 23) * .016); b.add(g, at(s * 1.02, 1.56, -2.50), 0xc79a5c); } b.rod(V(-1.32, 2.17, -2.5), V(1.32, 2.17, -2.5), .012, 0x6b4a2e);
    bx(1.0, .80, .42, -1.42, .40, -2.36, 0xa88460, .2); bx(1.04, .03, .46, -1.42, .815, -2.36, 0xd8cdb8, .5); for (const x of [-1.66, -1.18]) { bx(.44, .66, .01, x, .40, -2.145, 0xb8946c, .2); bx(.09, .012, .018, x, .66, -2.13, 0x4a3626, .8); }
    // 밥솥(정전이라 불 꺼짐) · 주전자 · 창가의 작은 화분
    b.add(new T.SphereGeometry(.15, 32, 20), at(-1.36, .93, -2.34).multiply(sc(1, .82, 1)), 0xe9e4d8, .8); bx(.13, .07, .02, -1.36, .90, -2.195, 0x35383e, .8); cyl(.05, .05, .02, -1.36, 1.055, -2.34, 0xb9b4a8, .8); bx(.012, .012, .006, -1.33, .905, -2.182, 0x3a2018);
    cyl(.05, .08, .13, -1.72, .90, -2.34, 0xb9bcc0, 1); b.add(new T.TorusGeometry(.06, .007, 8, 24, Math.PI), at(-1.72, .965, -2.34), 0x4a3626, .5);
    for (const [x, c] of [[-.62, 0xb9714e], [-.44, 0xd6cbb6]]) { cyl(.045, .036, .08, x, 1.043, -2.56, c); for (let i = 0; i < 10; i++) { const a = i * 2.4, l = .07 + (i % 3) * .03; b.rod(V(x, 1.08, -2.56), V(x + Math.cos(a) * l * .6, 1.09 + l, -2.56 + Math.sin(a) * .04), .005, 0x54804a); } }
    // 문틀에 새긴 키: 자랄 때마다 한 줄 + 옷걸이의 가디건
    bx(.09, 2.2, .05, 1.20, 1.1, -2.58, 0xb08a62, .2); bx(.09, 2.2, .05, 2.02, 1.1, -2.58, 0xb08a62, .2); bx(.91, .09, .05, 1.61, 2.2, -2.58, 0xb08a62, .2); bx(.74, 2.12, .03, 1.61, 1.06, -2.60, 0x9a7650, .2); b.add(new T.SphereGeometry(.026, 16, 12), at(1.32, 1.0, -2.56), 0xc9a45a, 1.2);
    // 꺼진 전등 + 그 아래 걸어 둔 랜턴
    b.rod(V(0, 2.36, LZ), V(0, 2.5, LZ), .005, 0x2a2420); cyl(.05, .17, .13, 0, 2.29, LZ, 0x9a5a34, .2, 40, true); b.rod(V(0, 2.03, LZ), V(0, 2.25, LZ), .003, 0x1c1814); b.add(new T.TorusGeometry(.055, .004, 6, 24, Math.PI), at(0, 1.975, LZ), 0x6a6f76, 1);
    cyl(.030, .052, .035, 0, 1.965, LZ, 0x7d2f22, .9); cyl(.056, .056, .012, 0, 1.942, LZ, 0x7d2f22, .9); cyl(.046, .046, .105, 0, 1.885, LZ, 0xffd9a0, 2, 32, true); b.add(new T.SphereGeometry(.018, 16, 12), at(0, 1.872, LZ).multiply(sc(.8, 1.7, .8)), 0xffd9a0, 4); cyl(.056, .060, .030, 0, 1.818, LZ, 0x7d2f22, .9); for (const a of [.4, 1.97, 3.54, 5.11]) b.rod(V(Math.cos(a) * .054, 1.83, LZ + Math.sin(a) * .054), V(Math.cos(a) * .054, 1.94, LZ + Math.sin(a) * .054), .0022, 0x5a5f66);
    // 식탁
    bx(1.56, .035, 1.04, 0, Y - .0175, -.94, 0xa06f44, .7); for (const s of [-1, 1]) for (const z of [-.50, -1.38]) bx(.06, .71, .06, s * .70, .352, z, 0x7d5535); bx(1.4, .07, .025, 0, .68, -.47, 0x7d5535);
    const put = (x, z, r) => occ.push([x, z, r]);
    // 뚝배기 찌개: 받침 · 그릇 · 두부 · 파 · 호박
    put(0, LZ, .125); cyl(.125, .125, .014, 0, Y + .007, LZ, 0x9a7040, .2); lathe([[.0, .014], [.082, .014], [.108, .04], [.117, .085], [.119, .098], [.108, .099], [.104, .085], [.10, .078]], 0, Y, LZ, 0x2c2220, 1.4); for (const s of [-1, 1]) bx(.04, .016, .045, s * .128, Y + .082, LZ, 0x2c2220, 1.2);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .02 + .022 * Math.sqrt(i); b.add(new T.BoxGeometry(.030, .022, .026), at(Math.cos(a) * r, Y + .084 + (i % 3) * .003, LZ + Math.sin(a) * r, a, (i % 2 ? .16 : -.12)), 0xf1e6cc, .8); } for (let i = 0; i < 16; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * .085; b.add(new T.TorusGeometry(.006, .0021, 6, 12), at(Math.cos(a) * r, Y + .095, LZ + Math.sin(a) * r, 0, -Math.PI / 2 + (rnd() - .5) * .5), i % 2 ? 0x7fb04a : 0x4f8a3a, .8); } for (let i = 0; i < 4; i++) { const a = i * 1.7 + .5; b.add(new T.CylinderGeometry(.017, .017, .006, 18, 1, false, 0, 3.4), at(Math.cos(a) * .072, Y + .088, LZ + Math.sin(a) * .072, a, .2), 0xc9d28a, .7); }
    // 밥 세 그릇
    const grain = new T.OctahedronGeometry(.0062, 0), rice = (x, z, bag = b) => { put(x, z, .062); lathe([[0, .004], [.030, .004], [.033, 0], [.034, .010], [.052, .030], [.0605, .058], [.0575, .0585], [.050, .035]], x, Y, z, 0xe8e2d4, 1); bag.add(new T.SphereGeometry(.055, 28, 10, 0, 7, 0, 1.5), at(x, Y + .046, z).multiply(sc(1, .52, 1)), 0xeee9dc, .3); for (let i = 0; i < 130; i++) { const u = Math.sqrt(rnd()) * .053, a = rnd() * 6.3; bag.add(grain, at(x + Math.cos(a) * u, Y + .046 + .0286 * Math.sqrt(Math.max(0, 1 - (u / .055) ** 2)) + .001, z + Math.sin(a) * u, rnd() * 6, rnd() - .5).multiply(sc(1.25, .62, .62)), [0xfaf6ea, 0xf1ebdb, 0xffffff][i % 3], .9); } };
    const MY = [-.075, -.63]; rice(...MY); rice(-.37, -.98); rice(.37, -.98);
    // 계란말이 한 조각
    const egg = (bag, m) => { const M = m.clone().multiply(sc(1.18, 1, .86)); bag.add(new T.CylinderGeometry(.0235, .0235, .018, 26), M, 0xd8923a, .3); bag.add(new T.CylinderGeometry(.0222, .0222, .0186, 26), M, 0xefb95c, .3); for (const [r, l, a] of [[.0172, 5.4, .3], [.0112, 5.2, 2.2], [.0054, 4.6, 4]]) bag.add(new T.TorusGeometry(r, .0011, 5, 26, l), M.clone().multiply(at(0, .0094, 0, 0, -Math.PI / 2)).multiply(rz(a)), 0xa8642a, .3); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .004 + .0052 * Math.sqrt(i); bag.box ? bag.add(new T.BoxGeometry(.0028, .0012, .0022), M.clone().multiply(at(Math.cos(a) * r, .0098, Math.sin(a) * r, a)), i % 2 ? 0x4f8a3a : 0xe0702c) : 0; } };
    const dish = (x, z, r, c = 0xe6e0d2) => { put(x, z, r); lathe([[0, .005], [r * .6, .005], [r * .64, 0], [r * .7, .006], [r, .019], [r * .98, .021], [r * .7, .010], [0, .009]], x, Y, z, c, 1); };
    dish(.20, -.80, .088); for (let i = 0; i < 5; i++) egg(b, at(.147 + i * .027, Y + .029, -.80 + (i % 2 ? .003 : -.003), 0, 0).multiply(rz(-.95)).multiply(new T.Matrix4().makeRotationY(1.57)));
    egg(b, at(MY[0] - .020, Y + .0815, MY[1] + .010, .3, .16)); { const q = Object.assign(new Bag(), { smooth: 1 }); egg(q, at(MY[0] + .022, Y + .0845, MY[1] - .012, -.5, .06).multiply(rz(-.12))); egg2.bag = q; }
    // 김치 · 김 · 콩나물
    dish(-.21, -.79, .070, 0xd9d2c4); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .009 * Math.sqrt(i), g = new T.PlaneGeometry(.034, .024, 5, 3), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 190 + i) * .0035 + rnd() * .002); b.add(g, at(-.21 + Math.cos(a) * r, Y + .020 + (26 - i) * .0008, -.79 + Math.sin(a) * r, a, -1.2 + rnd() * .5), [0xc23a1e, 0xd9582c, 0xa92a16, 0xe8b483][i % 4], 1.1); }
    dish(-.17, -1.24, .070); for (let i = 0; i < 26; i++) { const a = rnd() * 6.3, r = rnd() * .036; b.add(new T.TorusGeometry(.013 + rnd() * .014, .0017, 5, 12, 2 + rnd() * 2), at(-.17 + Math.cos(a) * r, Y + .018 + rnd() * .014, -1.24 + Math.sin(a) * r, rnd() * 6, -1.3 + rnd() * .6), 0xeadfa8, .8); if (i % 2) b.add(new T.SphereGeometry(.0046, 8, 6), at(-.17 + Math.cos(a) * r * 1.2, Y + .030 + rnd() * .006, -1.24 + Math.sin(a) * r * 1.2), 0xe6c64a, .8); }
    dish(.17, -1.24, .074, 0xd9d2c4); for (let i = 0; i < 9; i++) b.add(new T.BoxGeometry(.062, .0009, .046), at(.17 + (rnd() - .5) * .008, Y + .013 + i * .0016, -1.24 + (rnd() - .5) * .008, (rnd() - .5) * .3, (rnd() - .5) * .03), 0x1c2a1c, 1.3);
    // 수저 세 벌 · 보리차
    const set = (x, z, r) => { const m = at(x, Y + .002, z, r), W = (g, q, c) => b.add(g, m.clone().multiply(q), c, 1.5); W(new T.SphereGeometry(.018, 18, 10), at(0, .002, -.078).multiply(sc(.95, .22, 1.25)), 0xc9ccd0); W(new T.BoxGeometry(.0052, .0022, .135), at(0, .003, .010), 0xc9ccd0); for (const k of [.019, .027]) W(new T.BoxGeometry(.0032, .0032, .185), at(k, .002, -.004, k === .019 ? .03 : 0), 0xbfc2c8); }; set(.052, -.60, -.04); set(-.475, -.96, 1.5); set(.475, -.96, -1.5);
    const cup = (x, z) => { put(x, z, .034); lathe([[0, .004], [.026, .004], [.028, 0], [.031, .02], [.034, .074], [.032, .0745], [.029, .056]], x, Y, z, 0xcfd6d2, 1.2); cyl(.0302, .0302, .002, x, Y + .058, z, 0x9a6428, 1.4); }; cup(.185, -.625); cup(-.52, -1.16); cup(.52, -1.16);
    // 접어 둔 신문과 돋보기안경 (아빠 자리)
    bx(.21, .010, .15, .62, Y + .005, -1.33, 0xcfc8b8); for (let i = 0; i < 6; i++) bx(.075, .0008, .005, .57 + (i % 2) * .09, Y + .0106, -1.375 + (i >> 1) * .026, 0x6e6a62); for (const s of [-1, 1]) b.add(new T.TorusGeometry(.017, .0016, 6, 22), at(.62 + s * .021, Y + .020, -1.31, 0, -1.2), 0x2b2320, 1.2);
    // 내 폰
    put(.31, -.66, .05); b.add(pane(.076, .152, .008, .012), at(.31, Y, -.59, -.14, -Math.PI / 2), 0x15171c, 1);
    // 귤 봉지에서 나온 귤들 · 까서 놓아 준 귤
    const tang = Object.assign(new Bag(), { smooth: 1 }), tg = (bag, x, y, z, r, a) => { bag.add(new T.SphereGeometry(r, 26, 18), at(x, y, z, a, .3).multiply(sc(1, .86, 1)), 0xf08a1e, .7); bag.add(new T.CylinderGeometry(.0035, .0045, .004, 7), at(x, y + r * .84, z), 0x4f7a34); };
    put(-.55, -1.33, .11); lathe([[0, .006], [.06, .006], [.085, .02], [.115, .05], [.111, .051], [.08, .024]], -.55, Y, -1.33, 0xa77f4e, .3, tang); [[-.59, .045, -1.35], [-.51, .045, -1.36], [-.55, .046, -1.28], [-.55, .092, -1.33]].forEach(([x, y, z], i) => tg(tang, x, Y + y, z, .037, i));
    const PX = -.235, PZ = -.655, pq = Object.assign(new Bag(), { smooth: 1 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566, s = new T.Shape(); s.moveTo(-.012, 0); s.bezierCurveTo(-.026, .02, -.018, .044, 0, .056); s.bezierCurveTo(.018, .044, .026, .02, .012, 0); const g = new T.ShapeGeometry(s, 8), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getY(k) ** 2 * 5); pq.add(g, at(PX, Y + .002, PZ, a, -Math.PI / 2), 0xf0a24a, .5); } for (let i = 0; i < 10; i++) { const a = i * .6283; pq.add(new T.SphereGeometry(.0125, 12, 10), at(PX + Math.sin(a) * .0145, Y + .023, PZ + Math.cos(a) * .0145, a).multiply(sc(.62, 1.55, 1.15)), i % 2 ? 0xf59a2c : 0xf7a63e, 1); }
    const mt = mat(`attribute vec4 aC;varying vec4 vC;varying vec3 vP,vN,vE;void main(){vC=aC;vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vE=(cameraPosition-w.xyz)*mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec4 vC;varying vec3 vP,vN,vE;uniform float uRL,uPhA,uPeel;uniform vec3 uRW;vec3 e,n;float gl;
vec3 pt(vec3 l,vec3 c,float r){vec3 d=l-vP;float q=dot(d,d);d/=sqrt(q);return c*(max(dot(n,d),0.)*.9+.1+gl*pow(max(dot(n,normalize(d+e)),0.),70.)*2.2)/(1.+q*r);}
float bl(float s,vec3 o){vec2 c=o.xy+(o.xy-vec2(0.,${LZ.toFixed(2)}))*.09;float d=length(vP.xz-c);return s*(1.-.62*smoothstep(o.z*1.42,o.z*.86,d))*(1.-.28*smoothstep(o.z*2.2,o.z*.9,d));}
void main(){n=normalize(vN);e=normalize(vE);if(dot(n,e)<0.)n=-n;gl=vC.a<1.6?vC.a:0.;
 float top=step(${(Y - .003).toFixed(3)},vP.y)*step(vP.y,${(Y + .0006).toFixed(4)})*step(.5,n.y),sh=1.;vec3 al=vC.rgb;
 if(top>.5){${occ.map(o => `sh=bl(sh,vec3(${o.map(v => v.toFixed(3)).join(',')}));`).join('')}sh=mix(sh,bl(sh,vec3(${PX},${PZ},.036)),uPeel);
  float g=texture2D(uN,vP.xz*vec2(.55,7.)).r,g2=texture2D(uN,vP.xz*vec2(1.7,31.)).g;al*=.74+.42*g+.20*g2;gl*=.12+.45*g2;}
 else{float g=texture2D(uN,vP.xz*1.1).r*.5+texture2D(uN,vP.xy*1.3).g*.5;al*=.84+.32*g;if(vP.y<.70&&abs(vP.x)<1.1&&vP.z>-1.75)sh=.45;if(vP.y>${Y}.&&vP.y<.90&&vP.z>-1.5)sh=.72+.28*smoothstep(${Y},${Y}+.05,vP.y);sh*=.55+.45*smoothstep(0.,.5,min(min(2.12-abs(vP.x),vP.z+2.62+.25),2.47-vP.y+.2));}
 vec3 L=vec3(.012,.015,.024)+vec3(.072,.045,.026)*uRL*(.5+.5*sh)+uRW*.20;
 L+=pt(vec3(0.,1.80,${LZ.toFixed(2)}),vec3(1.,.71,.42),1.35)*uRL*1.9*sh+pt(vec3(0.,1.7,-2.3),uRW,.4)+pt(vec3(.3,1.9,.8),vec3(1.,.66,.40),.35)*uRL*.13+pt(vec3(.31,.86,-.66),vec3(.50,.68,1.),9.)*uPhA*.55;
 vec3 c=al*L;if(vC.a>3.5)c=vec3(1.,.80,.52)*mix(.08,1.5,uRL);else if(vC.a>2.5)c=vC.rgb*.9;else if(vC.a>1.6)c=mix(c,vec3(1.,.62,.28)*mix(1.25,.55,smoothstep(.0,.055,abs(vP.y-1.872))),uRL);
 gl_FragColor=vec4(c,1.);}`.replace(/\.74\./g, '.74'));
    dining.add(b.mesh(mt)); egg2.add(egg2.bag.mesh(mt)); peeled.add(pq.mesh(mt)); bagOf.add(tang.mesh(mt));
    const vs = 'varying vec3 vP,vE,vN;varying vec2 vU;void main(){vU=uv;vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
    const pl = (g, x, y, z, fs, o = {}, ord = 2) => { const m = new T.Mesh(g, new T.ShaderMaterial(Object.assign({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: vs, fragmentShader: 'uniform sampler2D uN;uniform float uT,uRL,uRf,uOff,uWh,uPhA;uniform vec3 uRW,uFog;varying vec2 vU;varying vec3 vP,vE,vN;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}' + fs }, o))); m.position.set(x, y, z); m.renderOrder = ord; dining.add(m); return m; };
    pl(new T.CircleGeometry(.104, 48), 0, Y + .084, LZ, `void main(){vec2 q=(vU-.5)*2.;float n=texture2D(uN,q*.35+uT*.012).r,b=0.;for(int i=0;i<7;i++){float k=float(i),t=uT*(1.1+.23*k)+k*.7,c=floor(t);vec2 o=(vec2(h(vec2(c,k)),h(vec2(k,c+3.)))-.5)*1.4;float r=.05+.09*fract(t),d=length(q-o);b+=(smoothstep(r+.03,r,d)-smoothstep(r,r-.04,d)*.75)*(1.-fract(t));}
 vec3 c=mix(vec3(.42,.10,.03),vec3(.78,.27,.07),n)*(.16+.75*uRL)+vec3(1.,.72,.45)*uRL*(.35*b+.5*pow(texture2D(uN,q*.9-uT*.03).g,6.))+uRW*.12;gl_FragColor=vec4(c,1.);}`, { transparent: false, depthWrite: true }, 0).rotation.x = -Math.PI / 2;
    pl(new T.PlaneGeometry(.068, .143), .31 + .0106, Y + .0095, -.59 - .0753, `void main(){float l=step(.62,vU.y)*step(vU.y,.76)*step(.08,vU.x)*step(vU.x,.92);gl_FragColor=vec4(mix(vec3(.006,.007,.010),vec3(.14,.19,.31)+vec3(.55,.60,.70)*l,uPhA),1.);}`, { transparent: false, depthWrite: true }, 0).rotation.set(-Math.PI / 2, -.14, 0, 'YXZ');
    const steam = (w, hh, x, y, z, k) => pl(new T.PlaneGeometry(w, hh), x, y + hh / 2, z, `void main(){float x=(vU.x-.5)*2.,y=vU.y,t=uT*.16;float w=texture2D(uN,vec2(vU.x*.4,y*.45-t)).r-.5;x+=w*1.5*y+.12*sin(y*6.-uT*.8);float a=exp(-pow(x/(.24+.42*y),2.))*smoothstep(0.,.10,y)*pow(1.-y,1.3)*(.25+1.3*pow(texture2D(uN,vec2(vU.x*.8,y*.7-t*1.7)).g,1.6))*smoothstep(1.,.7,abs(vU.x-.5)*2.);gl_FragColor=vec4(vec3(1.,.86,.70)*(.10+.75*uRL)+uRW*.3,a*${k});}`, {}, 4);
    steam(.36, .62, 0, Y + .09, LZ, '.55'); steam(.12, .22, MY[0], Y + .08, MY[1], '.26'); steam(.12, .22, -.37, Y + .08, -.98, '.24'); steam(.12, .22, .37, Y + .08, -.98, '.24');
    // 유리: 김 서림 + 랜턴이 비침 · 창밖 먼 언덕(남은 촛불이 꺼지고 하나만 남음)
    pl(new T.PlaneGeometry(1.86, 1.1), 0, 1.53, -2.64, `void main(){vec2 p=vP.xy;float ed=min(.93-abs(p.x),min(p.y+.55,(.55-p.y)*1.6));float n=texture2D(uN,p*.7).r,m=texture2D(uN,p*3.1).g;float a=smoothstep(.34+uRf*.5,.02,ed+(n-.5)*.34+(m-.5)*.08)*(.55+.35*m);float d=texture2D(uN,vec2(p.x*6.,p.y*.35)).b;a*=1.-.55*smoothstep(.66,.74,d)*step(p.y,.1);
 vec2 l=(p-vec2(0.,.46))/vec2(.055,.075);vec3 rf=vec3(1.,.66,.36)*uRL*(.24*exp(-dot(l,l)*1.2)+.05*exp(-dot(l,l)*.06));gl_FragColor=vec4(mix(vec3(.13,.17,.26),vec3(.30,.27,.27),uRL*.5)+uRW*.7+rf*2.,clamp(a*.8+rf.r,0.,1.));}`, {}, 1);
    pl(new T.PlaneGeometry(150, 30), 0, 10, -70, `void main(){vec2 p=vec2(vU.x*150.,vU.y*30.);float r=9.+7.*texture2D(uN,vec2(p.x*.0042,.3)).r+2.*texture2D(uN,vec2(p.x*.03,.7)).g,k=smoothstep(r+.25,r-.25,p.y);vec3 c=mix(vec3(.030,.045,.095),uFog*.62,smoothstep(r,0.,p.y)*.8+.25*uWh);
 vec2 g=vec2(1.7,1.15),id=floor(p/g),f=(fract(p/g)-.5)*g;float on=step(.80,h(id))*step(p.y,r-1.2)*step(2.4,p.y)*smoothstep(0.,.03,h(id+7.)*.97-uOff);vec2 o=(vec2(h(id+2.),h(id+5.))-.5)*.7;float d=length((f-o)*vec2(1.,1.2));
 vec3 L=vec3(1.,.55,.21)*(.62+.3*h(id+3.))*on*(smoothstep(.17,.10,d)+.20*exp(-d*d*9.));float q=length(p-vec2(71.2,8.4));L+=vec3(1.,.64,.30)*(smoothstep(.24,.13,q)*1.5+.55*exp(-q*q*1.6)+.16*exp(-q*q*.16)*smoothstep(.5,1.,uOff));gl_FragColor=vec4(c+L*(1.-.9*uWh),k);}`, {}, -5);
    // 벽: 시계 · 달력 · 키 재던 금 · 어릴 때 그린 우리 집
    const wall = (w, hh, W2, H2, x, y, z, r, fn) => { const c = document.createElement('canvas'); c.width = W2; c.height = H2; const g = c.getContext('2d', CPU); fn(g); const tx = new T.CanvasTexture(c); tx.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, hh), new T.ShaderMaterial({ transparent: true, uniforms: Object.assign({}, U, { uM: { value: tx } }), vertexShader: vs, fragmentShader: 'uniform sampler2D uM;uniform float uRL;uniform vec3 uRW;varying vec2 vU;void main(){vec4 t=texture2D(uM,vU);gl_FragColor=vec4(t.rgb*(vec3(.03,.035,.05)+vec3(.34,.215,.12)*uRL+uRW*.25),t.a);}' })); m.position.set(x, y, z); m.rotation.z = r; dining.add(m); return [g, tx]; }, F = 'Pretendard, "Noto Sans KR", sans-serif';
    clockHands = (min => { const [g, tx] = min; return v => { g.clearRect(0, 0, 256, 256); g.fillStyle = '#6b4a2e'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(128, 128, 106, 0, 7); g.fill(); g.fillStyle = '#3a2c20'; g.font = `700 26px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i < 13; i++) g.fillText(i, 128 + Math.sin(i * Math.PI / 6) * 86, 130 - Math.cos(i * Math.PI / 6) * 86); g.strokeStyle = '#2a1f16'; g.lineCap = 'round'; for (const [a, l, w] of [[v / 720 * Math.PI * 2, 48, 9], [v / 60 * Math.PI * 2, 74, 5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); } tx.needsUpdate = true; }; })(wall(.27, .27, 256, 256, -1.52, 1.86, -2.585, 0, () => { }));
    wall(.24, .32, 240, 320, -1.24, 1.42, -2.584, .01, g => { g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, 240, 320); g.fillStyle = '#b5402a'; g.fillRect(0, 0, 240, 62); g.fillStyle = '#fff'; g.font = `800 34px ${F}`; g.textAlign = 'center'; g.fillText('12월', 120, 44); g.font = `600 19px ${F}`; for (let d = 1; d < 32; d++) { const k = d + 1, x = 24 + (k % 7) * 32, y = 98 + (k / 7 | 0) * 40; g.fillStyle = k % 7 ? '#4a4036' : '#b5402a'; g.fillText(d, x, y); if (d === 24) { g.strokeStyle = '#c8371f'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - 7, 17, 15, .2, .3, 6.9); g.stroke(); } } });
    wall(.34, .25, 340, 250, -1.60, 1.36, -2.584, -.03, g => { g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, 340, 250); g.lineCap = g.lineJoin = 'round'; const l = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(p => g.lineTo(p[0] + Math.random() * 3, p[1] + Math.random() * 3)); g.stroke(); }; for (let i = 0; i < 16; i++) l('#6aa84f', 7, [[10 + i * 20, 226], [24 + i * 20, 212]]); l('#a3552e', 7, [[110, 212], [110, 122], [226, 122], [226, 212], [110, 212]]); l('#d0402c', 9, [[92, 126], [168, 62], [246, 126], [92, 126]]); for (let i = 0; i < 6; i++) l('#e0563c', 7, [[118 + i * 16, 116], [150 + i * 6, 82]]); l('#e9b43a', 8, [[128, 144], [156, 144], [156, 170], [128, 170], [128, 144]]); l('#e9b43a', 11, [[134, 157], [150, 157]]); l('#6b4a2e', 7, [[182, 212], [182, 160], [208, 160], [208, 212]]); l('#f0a830', 9, [[292, 40], [306, 52], [294, 64], [280, 52], [292, 40]]); for (let i = 0; i < 6; i++) l('#f0a830', 5, [[293 + Math.cos(i) * 24, 52 + Math.sin(i) * 24], [293 + Math.cos(i) * 36, 52 + Math.sin(i) * 36]]); l('#d96a9a', 9, [[60, 206], [60, 184]]); });
    wall(.085, .80, 85, 800, 1.20, 1.18, -2.553, 0, g => { g.strokeStyle = '#4a2f1a'; g.fillStyle = '#4a2f1a'; g.font = `700 25px ${F}`; [['고3', 60], ['중3', 130], ['중1', 215], ['6', 300], ['5', 372], ['4', 430], ['3', 496], ['2', 552], ['1', 618], ['7살', 690], ['5살', 770]].forEach(([t, y], i) => { g.lineWidth = 4; g.beginPath(); g.moveTo(0, y); g.lineTo(i % 3 ? 34 : 44, y - 2); g.stroke(); g.fillText(t, 40, y - 6); }); });
}
/* ───────── 시청 지하 대피소: 내려진 셔터 ───────── */
const shut = new T.Group(); scene.add(shut); let paper;
{
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d', CPU), F = 'Pretendard, "Noto Sans KR", sans-serif';
    g.fillStyle = '#4a5262'; g.fillRect(0, 0, 2048, 1024); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '20,26,38' : '150,165,190'},${rnd() * .06})`; g.fillRect(rnd() * 2048, rnd() * 1024, 30 + rnd() * 160, 4 + rnd() * 40); }
    g.fillStyle = '#1b2f55'; g.fillRect(250, 70, 1548, 170); g.strokeStyle = '#8fa5cc'; g.lineWidth = 5; g.strokeRect(264, 84, 1520, 142); g.fillStyle = '#dfe8f8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 104px ${F}`; g.fillText('시청 지하 대피소', 980, 160); g.save(); g.translate(1590, 158); g.beginPath(); g.moveTo(0, 52); g.lineTo(-46, 0); g.lineTo(-17, 0); g.lineTo(-17, -52); g.lineTo(17, -52); g.lineTo(17, 0); g.lineTo(46, 0); g.fill(); g.restore();
    g.fillStyle = '#161a23'; g.fillRect(230, 290, 1588, 734); for (let y = 300; y < 1010; y += 26) { const l = g.createLinearGradient(0, y, 0, y + 26); l.addColorStop(0, '#9aa5b8'); l.addColorStop(.35, '#7b8699'); l.addColorStop(.8, '#4d5668'); l.addColorStop(1, '#262c38'); g.fillStyle = l; g.fillRect(250, y, 1548, 26); } g.fillStyle = '#2b313d'; g.fillRect(250, 984, 1548, 40);
    g.save(); g.translate(1010, 590); g.rotate(-.045); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26; g.shadowOffsetY = 10; g.fillStyle = '#20242e'; g.fillRect(-270, -165, 540, 330); g.restore(); // 종이 그림자. 종이는 닫힌 시각이 판마다 달라 따로 붙임(paper)
    g.globalCompositeOperation = 'multiply'; const v = g.createRadialGradient(1000, 700, 120, 1000, 640, 1050); v.addColorStop(0, '#fff6e2'); v.addColorStop(.45, '#a7abb8'); v.addColorStop(1, '#2c3448'); g.fillStyle = v; g.fillRect(0, 0, 2048, 1024); g.globalCompositeOperation = 'source-over'; // 전조등이 닿은 자리
    for (const [w, y, h] of [[1548, 262, 26], [2048, 0, 30]]) { g.fillStyle = '#b9c6da'; g.beginPath(); g.moveTo(1024 - w / 2, y + 14); for (let i = 0; i <= 40; i++) g.lineTo(1024 - w / 2 + w * i / 40, y - 6 + Math.sin(i * 1.9) * 6); g.lineTo(1024 + w / 2, y + h); g.lineTo(1024 - w / 2, y + h); g.fill(); }
    const m = photo(c, 15, 7.5, 1); m.position.set(0, 3.7, 0); shut.add(m);
    { // 눈에 젖어 번진 안내 종이 + 닫힌 시각
        const pc = document.createElement('canvas'); pc.width = 640; pc.height = 400; const p = pc.getContext('2d', CPU), pm = photo(pc, 640 / 2048 * 15, 400 / 1024 * 7.5, .92); pm.position.set(-.10, 3.13, .03); pm.rotation.z = .045; shut.add(pm); let was;
        paper = t => { if (t === was) return; was = t; p.clearRect(0, 0, 640, 400); p.save(); p.translate(320, 200); p.fillStyle = '#e9e2cf'; p.fillRect(-272, -168, 544, 336); for (let i = 0; i < 14; i++) { const x = -230 + rnd() * 460, y = -20 + rnd() * 170, q = p.createRadialGradient(x, y, 0, x, y, 74); q.addColorStop(0, 'rgba(110,120,140,.20)'); q.addColorStop(1, 'rgba(110,120,140,0)'); p.fillStyle = q; p.fillRect(-272, -168, 544, 336); } p.fillStyle = '#cdbf90'; p.fillRect(-304, -186, 92, 36); p.fillRect(212, -186, 92, 36);
            p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = '#8e2a24'; p.font = `900 104px ${F}`; p.fillText(t, 0, -72); p.fillStyle = '#23242a'; p.font = `900 112px ${F}`; p.fillText('수용 완료', 0, 58); p.strokeStyle = 'rgba(35,36,42,.30)'; p.lineWidth = 5; for (const [x, l] of [[-150, 34], [-60, 48], [52, 30], [160, 44]]) { p.beginPath(); p.moveTo(x, 106); p.lineTo(x + 3, 106 + l); p.stroke(); } p.restore(); pm.material.uniforms.uM.value.needsUpdate = true; }; paper('20:35'); }
    const b = new Bag(); b.box(15.4, 7.6, 5, 0, 3.75, -2.6, 0x3f4757); b.box(16, .5, 6, 0, 7.7, -2.1, 0xaab6ca); for (const s of [-1, 1]) { b.box(14, 3.2, 4, s * 14.6, 1.6, -3, 0x39414f); b.box(14.3, .3, 4.4, s * 14.6, 3.3, -3, 0xaab6ca); } b.box(15, .5, 1.1, 0, .1, .4, 0xaab6ca);
    b.box(.62, .8, .3, -3.6, .55, 2.6, 0x7a3630, 0, .08); b.box(.66, .12, .34, -3.63, .99, 2.6, 0xc3cedf, 0, .08); b.rod(V(-3.85, .98, 2.6), V(-3.88, 1.3, 2.6), .02, 0x22262f); b.rod(V(-3.45, 1.0, 2.6), V(-3.48, 1.33, 2.6), .02, 0x22262f); b.rod(V(-3.9, 1.3, 2.6), V(-3.46, 1.33, 2.6), .02, 0x22262f); // 두고 간 여행 가방
    for (const s of [-1, 1]) for (const [x, y] of [[2.2, 0], [3.4, .5], [4.7, 1.1], [6, 1.9]]) b.box(.22, .06, .42, s * x + s * .2, .04, 3 + y * 1.4, 0x39465e, 0, 0); // 돌아간 발자국
    shut.add(b.mesh(solid));
}
/* 대피소로 갔던 길의 끝: 차로를 가로막은 눈 둔덕이 점점 높아지고, 마지막 것에 바퀴가 묻힘. [끝에서 거꾸로 몇 m, 높이] */
const BANKS = [[142, .16], [122, .22], [103, .30], [86, .36], [70, .44], [55, .52], [41, .60], [28, .70], [15, .85], [0, 1.62]], banks = new T.Group(); scene.add(banks); banks.visible = false;
{ const b = new Bag(), hump = (x, w, h, z, d) => b.add(new T.SphereGeometry(1, 20, 8, 0, 6.3, 0, 1.57), new T.Matrix4().makeScale(w, h, d).setPosition(x, 0, z), 0xdce6f6, .10); BANKS.forEach(([z, h], i) => { const s = i % 2 ? 1 : -1; hump(-2 + s * .5, 3.4 + h * 2, h, z, 1.5 + h * 1.6); hump(-2 - s * 4.6, 4.4, h * 1.35, z + 1.4, 2.1 + h); hump(-2 + s * 6.4, 4.2, h * 1.2, z - 1.2, 2 + h); }); const m = b.mesh(solid); m.frustumCulled = false; banks.add(m); }
// 신호등(빨간불에서만 앞에 섬)
const signal = (() => { const b = new Bag(); b.box(0.26, 7, 0.26, 9.1, 3.5, 0, 0x2b3448); b.box(9.4, 0.18, 0.18, 4.6, 6.7, 0, 0x2b3448); b.box(2.5, 0.85, 0.3, 0, 6.5, 0.05, 0x0e1016);
    const c = (x, col, g) => b.add(new T.CircleGeometry(0.31, 18), new T.Matrix4().makeTranslation(x, 6.5, 0.24), col, g); c(-0.78, 0xff3020, 3); c(0, 0x3a2f12, 0.4); c(0.78, 0x123a26, 0.4); return b.mesh(solid); })();
// 차: 옆모습을 둥글게 뽑아낸 세단 (멈춘 차 2대는 비스듬히 + 비상등)
function car(col, haz, van) {
    const b = new Bag(), sh = (pts) => { const s = new T.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new T.Vector2(...p))); s.closePath(); return s; };
    const ex = (s, w, bev, x = 0) => { const g = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 14 }); g.rotateY(-Math.PI / 2); g.translate(x + w / 2 - bev, 0, 0); return g; };
    if (van) { b.add(ex(sh([[-2.3, .42], [-2.42, 1.1], [-1.75, 1.95], [-1.0, 2.12], [1.9, 2.12], [2.28, 1.9], [2.3, .6], [2.2, .34], [0, .3], [-2.2, .32]]), 1.84, 0.12), null, col); b.add(new T.PlaneGeometry(1.4, .62), new T.Matrix4().makeTranslation(0, 1.55, 2.33), 0x0b0f18, 0.5); }
    else { b.add(ex(sh([[-2.2, .42], [-2.25, .8], [-2.1, 1.0], [-1.2, 1.05], [0.9, 1.02], [2.05, .86], [2.2, .6], [2.15, .34], [0, .3], [-2.1, .32]]), 1.76, 0.12), null, col);
    b.add(ex(sh([[-1.75, 1.0], [-1.2, 1.4], [-.5, 1.5], [.25, 1.42], [1.05, 1.0], [0, .95], [-1.6, .96]]), 1.42, 0.13), null, col);
    b.add(new T.PlaneGeometry(1.16, .42), new T.Matrix4().makeRotationX(-0.88).setPosition(0, 1.22, 1.56), 0x0b0f18, 0.5); }
    for (const s of [-1, 1]) {
        for (const z of [-1.4, 1.4]) b.add(new T.CylinderGeometry(.33, .33, .22, 16), new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * .78, .33, z), 0x0b0c10, 0.5);
        b.box(.42, .13, .06, s * .6, .8, 2.24, haz ? 0xff8a20 : 0xff2a18, haz ? 2 : 1);
    }
    b.box(.46, .13, .05, 0, .58, 2.27, 0x9aa3b4, 0.5);
    return b.mesh(solid);
}
const pool = { mv: [0x7a2c2e, 0x8b93a2, 0x2f4a72, 0x3c3f49, 0xa9a08e, 0x274a44].map((c, i) => car(c, 0, i === 3 || i === 4)), st: [0x7f8794, 0x35507a, 0x5b3a34, 0x6f7a6a].map((c, i) => car(c, 1, i === 3)) };

for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const m = pool.mv[i].clone(); pool.mv.push(m); pool.mv[i].parent.add(m); }
for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const m = pool.st[i].clone(); pool.st.push(m); pool.st[i].parent.add(m); }
for (const m of pool.st) { const o = m.material; m.material = new T.ShaderMaterial({ uniforms: Object.assign({}, o.uniforms, { uBlink: { value: 1 } }), vertexShader: o.vertexShader, fragmentShader: o.fragmentShader, side: o.side, transparent: o.transparent, depthWrite: o.depthWrite }); } // 비상등은 차마다 따로 깜빡임 // 막히는 시내: 같은 모양을 나눠 써서 24대까지

// 번짐 빛 (가로등·미등·신호) — 점 묶음 한 번
U.uGf = { value: .003 }; U.uPs = { value: 620 }; const GL = 110, gPos = new Float32Array(GL * 3), gCol = new Float32Array(GL * 4), glow = (() => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(gPos, 3)); g.setAttribute('aC', new T.BufferAttribute(gCol, 4));
    const p = new T.Points(g, mat(`attribute vec4 aC;uniform float uGf,uPs;varying vec3 vC;void main(){vC=aC.rgb;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(260.,aC.a*uPs/max(1.,-v.z));vC*=exp(v.z*uGf);}`,
        `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-r);gl_FragColor=vec4(vC*(a*a*a*.7+smoothstep(.16,.05,r)*.8),1.);}`, { transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    p.frustumCulled = false; p.renderOrder = 5; scene.add(p); return p;
})();
let gi = 0; const spot = (x, y, z, r, g, b, s) => { if (gi >= GL) return; gPos.set([x, y, z], gi * 3); gCol.set([r, g, b, s], gi * 4); gi++; };

// 눈: 달리는 만큼 길게 늘어나는 눈송이 (움직임은 그래픽 칩이 계산)
U.uV = { value: 12 }; let snowGeo;
{
    const n = 4200, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = rnd(); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); snowGeo = g;
    const o = new T.Mesh(g, mat(`uniform float uV,uAsp,uIn;uniform vec2 uSn;attribute vec4 aS;${WARM ? 'uniform float uGs;' : ''}varying vec2 vU;varying vec4 vC;void main(){vU=position.xy;
 vec3 b=vec3(46.,20.,78.);float sp=.7+aS.w;vec3 p=aS.xyz*b;p.y-=uT*2.1*sp;p.z+=uD*1.+uT*3.${WARM ? '+uGs' : ''};p.x+=uT*1.3*sp+sin(uT*.7+aS.w*40.)*.5;p=mod(p,b)-vec3(23.,2.,78.);if(uIn>0.){p.xy+=uSn;p.z+=20.;}else p.x+=cameraPosition.x;
 vec3 d=vec3(-1.3,2.1*sp,-(uV+3.))*.022;vec4 A=projectionMatrix*viewMatrix*vec4(p,1.),B=projectionMatrix*viewMatrix*vec4(p+d,1.);
 vec2 a=A.xy/A.w,e=B.xy/B.w,dir=(e-a)*vec2(uAsp,1.);float L=length(dir);dir=L>1e-5?dir/L:vec2(0.,1.);float r=(.028+.03*aS.w)/A.w*2.;vec2 nn=vec2(-dir.y,dir.x);
 vec2 q=a*vec2(uAsp,1.)+dir*(position.y*(L+2.*r)-r)+nn*position.x*r;gl_Position=(viewMatrix*vec4(p,1.)).z>-uIn||A.w<1.6||B.w<1.?vec4(2.,2.,2.,1.):vec4(q/vec2(uAsp,1.),A.z/A.w,1.);
 vec3 li=vec3(.40,.47,.60)*(.18+.82*uNg)+lightAt(p)*1.1;vC=vec4(li,min(1.,r*620.)*smoothstep(78.,40.,-p.z)*.8*mix(1.,.6,step(.06,L)));}`,
        `varying vec2 vU;varying vec4 vC;void main(){float a=smoothstep(1.,.2,abs(vU.x))*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y);gl_FragColor=vec4(vC.rgb,a*vC.a);}`, { transparent: true, depthWrite: false }));
    o.frustumCulled = false; o.renderOrder = 6; scene.add(o);
}

/* ───────── 차 안: 1920×1080 그림 한 장 ───────── */
const inCv = document.createElement('canvas'); inCv.width = W; inCv.height = H;
(function paintCabin() {
    const g = inCv.getContext('2d', CPU), P = s => new Path2D(s);
    const lin = (x0, y0, x1, y1, ...st) => { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => l.addColorStop(o, c)); return l; };
    const rad = (x, y, r0, r, ...st) => { const l = g.createRadialGradient(x, y, r0, x, y, r); st.forEach(([o, c]) => l.addColorStop(o, c)); return l; };
    const glass = P('M330 96 C760 58 1420 58 1790 92 C1812 96 1822 112 1826 140 L1885 690 C1888 722 1872 734 1840 734 C1380 700 860 700 452 742 C424 744 412 732 404 708 L302 134 C298 110 306 98 330 96Z');
    const side = P('M0 40 C80 60 150 92 176 150 L292 690 C298 722 288 742 262 750 L0 800Z');
    g.fillStyle = lin(0, 0, 0, H, [0, '#17130f'], [0.12, '#2b231d'], [0.7, '#231c19'], [1, '#100d0d']); g.fillRect(0, 0, W, H);
    // 천장 결 + 햇빛가리개
    g.fillStyle = lin(0, 0, 0, 96, [0, '#120f0d'], [1, '#30271f']); g.beginPath(); g.roundRect(420, -30, 560, 92, 26); g.fill(); g.beginPath(); g.roundRect(1290, -30, 480, 88, 26); g.fill();
    // 앞기둥: 바깥 푸른빛 + 안쪽 주황빛
    const pil = P('M176 150 L302 134 L404 708 L292 690Z M150 60 L330 96 L302 134 L176 150Z'); g.fillStyle = lin(180, 400, 370, 370, [0, '#3a4356'], [0.18, '#221f20'], [0.7, '#2f2721'], [1, '#57412e']); g.fill(pil);
    g.globalCompositeOperation = 'destination-out'; g.fill(glass); g.fill(side); g.globalCompositeOperation = 'source-over';
    // 성에: 유리 가장자리에서 자라남
    for (const [pa, pts] of [[glass, [[330, 96, 1790, 92, 34], [1826, 140, 1885, 690, 90], [452, 742, 1840, 734, 60], [404, 708, 302, 134, 95]]], [side, [[176, 150, 292, 690, 60], [0, 800, 262, 750, 90], [0, 40, 176, 150, 70]]]]) {
        g.save(); g.clip(pa);
        for (const [x0, y0, x1, y1, d] of pts) {
            const L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, n = L * 1.5 | 0;
            for (let i = 0; i < n; i++) {
                const t = rnd(), corner = Math.pow(Math.abs(t - 0.5) * 2, 3), q = Math.pow(rnd(), 2.4) * d * (0.55 + corner * 1.9), x = x0 + (x1 - x0) * t + nx * q, y = y0 + (y1 - y0) * t + ny * q, r = 5 + rnd() * 26 * (1 - q / d / 2.6);
                g.fillStyle = rad(x, y, 0, r, [0, `rgba(214,228,244,${0.03 + rnd() * 0.10})`], [1, 'rgba(214,228,244,0)']); g.fillRect(x - r, y - r, r * 2, r * 2);
                if (rnd() < 0.3) { g.strokeStyle = `rgba(232,241,252,${0.12 + rnd() * 0.25})`; g.lineWidth = 0.8 + rnd(); const a = Math.atan2(ny, nx) + (rnd() - 0.5) * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5); g.stroke(); }
            }
        }
        g.restore();
    }
    g.lineWidth = 9; g.strokeStyle = '#0b0a0b'; g.stroke(glass); g.stroke(P('M0 40 C80 60 150 92 176 150 L292 690 C298 722 288 742 262 750 L0 800')); g.lineWidth = 2; g.strokeStyle = 'rgba(150,175,215,.28)'; g.stroke(glass);
    // 왼쪽 거울
    g.save(); g.fillStyle = '#121318'; g.beginPath(); g.roundRect(-40, 560, 232, 142, 46); g.fill(); g.fillStyle = lin(0, 575, 0, 690, [0, '#1c2740'], [0.55, '#5c6d8c'], [0.6, '#8795ad'], [1, '#4d5a74']); g.beginPath(); g.roundRect(-30, 574, 208, 114, 36); g.fill();
    g.fillStyle = rad(70, 634, 0, 40, [0, 'rgba(255,190,110,.8)'], [1, 'rgba(255,190,110,0)']); g.fillRect(20, 594, 100, 80); g.restore();
    // 대시보드
    const dash = P('M0 800 L262 750 C330 742 390 760 440 752 C500 700 800 690 866 748 C1150 722 1600 724 1920 756 L1920 1080 L0 1080Z');
    g.fillStyle = lin(0, 720, 0, 1080, [0, '#3a3130'], [0.1, '#29211e'], [0.45, '#1d1715'], [1, '#0e0b0b']); g.fill(dash);
    g.lineWidth = 3; g.strokeStyle = 'rgba(158,182,222,.42)'; g.stroke(P('M262 750 C330 742 390 760 440 752 C500 700 800 690 866 748 C1150 722 1600 724 1920 756'));
    g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(P('M880 838 C1200 812 1600 816 1920 842')); g.strokeStyle = 'rgba(255,190,120,.16)'; g.stroke(P('M880 841 C1200 815 1600 819 1920 845'));
    // 계기판
    g.fillStyle = '#0a0807'; g.fill(P('M418 1080 C410 860 440 762 652 756 C868 762 898 860 890 1080Z'));
    g.fillStyle = rad(655, 930, 20, 300, [0, 'rgba(255,140,48,.22)'], [1, 'rgba(255,140,48,0)']); g.fillRect(360, 720, 600, 360);
    const gauge = (x, y, r, n, step) => {
        g.fillStyle = rad(x, y, r * 0.2, r, [0, '#1d120a'], [0.85, '#120b07'], [1, '#2c1d12']); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.lineWidth = 2; g.strokeStyle = 'rgba(255,176,96,.45)'; g.stroke(); g.shadowColor = '#ff8a2a'; g.shadowBlur = 12; g.fillStyle = '#ffbd75'; g.font = '600 19px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let i = 0; i <= n * 2; i++) { const a = 2.45 + (i / (n * 2)) * 4.52, big = i % 2 === 0; g.lineWidth = big ? 3.5 : 1.5; g.strokeStyle = '#ffa95a'; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93); g.lineTo(x + Math.cos(a) * r * (big ? 0.8 : 0.86), y + Math.sin(a) * r * (big ? 0.8 : 0.86)); g.stroke(); if (big) g.fillText(i / 2 * step, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62); }
        g.shadowBlur = 0;
    };
    gauge(540, 900, 98, 8, 1); gauge(766, 900, 98, 8, 20);
    g.fillStyle = '#ffb469'; g.font = '700 22px Pretendard, sans-serif'; g.shadowColor = '#ff8a2a'; g.shadowBlur = 10; g.font = '600 15px Pretendard, sans-serif'; g.fillText('바깥', 653, 826); g.shadowBlur = 0;
    // 송풍구 + 라디오
    const vent = (x, y, w, h) => { g.fillStyle = '#0b0909'; g.beginPath(); g.roundRect(x, y, w, h, 16); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,196,140,.2)'; g.stroke(); for (let i = 1; i < 5; i++) { g.fillStyle = lin(0, y + h * i / 5 - 5, 0, y + h * i / 5 + 5, [0, '#4a3c33'], [1, '#17110f']); g.fillRect(x + 12, y + h * i / 5 - 4, w - 24, 7); } };
    vent(1076, 962, 150, 80); vent(296, 842, 104, 78); vent(1660, 872, 170, 80);
    g.fillStyle = '#120c08'; g.beginPath(); g.roundRect(1000, 860, 226, 70, 12); g.fill(); g.strokeStyle = 'rgba(255,180,110,.3)'; g.stroke();
    g.fillStyle = '#ffa04a'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 16; g.font = '700 34px Pretendard, sans-serif'; g.fillText('FM 91.9', 1113, 897); g.shadowBlur = 0;
    // 조수석: 접어 둔 빨간 목도리 (엄마가 묻는 그 목도리)
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const y = 1082 - i * 17; g.lineWidth = 34; g.strokeStyle = ['#2c100f', '#3d1614', '#4b1b18', '#5a221c', '#6b2b22'][i]; g.beginPath(); g.moveTo(1590 + i * 9, y); g.bezierCurveTo(1690, y - 26, 1780, y + 8, 1900 - i * 6, y - 14); g.stroke(); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,190,150,.2)'; for (let i = 0; i < 34; i++) { const x = 1622 + i * 8; g.beginPath(); g.moveTo(x, 996 + Math.sin(i / 6) * 6); g.lineTo(x + 4, 1024 + Math.sin(i / 6) * 6); g.stroke(); } g.restore();
    // 거치대
    g.fillStyle = '#0a0909'; g.beginPath(); g.roundRect(1330, 1010, 96, 90, 18); g.fill();
    // 재질: 대시보드의 오돌토돌한 결 · 핸들 가죽 주름과 바느질 · 계기판 유리
    { const bump = (path, n, a) => { const c = document.createElement('canvas'); c.width = 384; c.height = 256; const t = c.getContext('2d', CPU); for (let i = 0; i < n; i++) { const x = rnd() * 384, y = rnd() * 256, k = 1 + rnd() * 1.6; t.fillStyle = `rgba(0,0,0,${a * (.4 + rnd())})`; t.fillRect(x, y + k * .7, k * 1.5, k); t.fillStyle = `rgba(255,226,200,${a * .55 * rnd()})`; t.fillRect(x, y, k * 1.5, k * .7); } g.fillStyle = g.createPattern(c, 'repeat'); g.fill(path); }; // 작은 조각 하나를 이어 붙임
        const hood = P('M418 1080 C410 860 440 762 652 756 C868 762 898 860 890 1080Z'), dashOnly = new Path2D(dash); bump(dashOnly, 3400, .16);
        g.fillStyle = '#0a0807'; g.fill(hood); g.fillStyle = rad(655, 930, 20, 300, [0, 'rgba(255,140,48,.22)'], [1, 'rgba(255,140,48,0)']); g.save(); g.clip(hood); g.fillRect(360, 720, 600, 360); g.restore(); gauge(540, 900, 98, 8, 1); gauge(766, 900, 98, 8, 20);
        g.textAlign = 'center'; g.fillStyle = '#ffb469'; g.font = '700 22px Pretendard, sans-serif'; g.shadowColor = '#ff8a2a'; g.shadowBlur = 10; g.font = '600 15px Pretendard, sans-serif'; g.fillText('바깥', 653, 826); g.shadowBlur = 0;
        for (const x of [540, 766]) { g.lineWidth = 5; g.strokeStyle = lin(0, 800, 0, 1000, [0, '#8f8a88'], [.35, '#2a2523'], [.7, '#14100f'], [1, '#6b5a4c']); g.beginPath(); g.arc(x, 900, 101, 0, 7); g.stroke(); g.save(); g.beginPath(); g.arc(x, 900, 96, 0, 7); g.clip(); g.fillStyle = lin(x - 90, 806, x + 20, 930, [0, 'rgba(190,212,255,.20)'], [.5, 'rgba(190,212,255,.05)'], [.52, 'rgba(190,212,255,0)']); g.fillRect(x - 98, 800, 196, 130); g.restore(); }
        g.lineWidth = 5; g.strokeStyle = lin(420, 0, 890, 0, [0, '#1a1513'], [.3, '#5c5250'], [.55, '#7c7476'], [1, '#1a1513']); g.stroke(P('M430 900 C440 790 480 768 652 764 C826 768 868 790 878 900'));                             // 계기판 덮개 테
        const ic = (x, y, c, d) => { g.save(); g.translate(x, y); g.strokeStyle = c; g.lineWidth = 2; g.shadowColor = c; g.shadowBlur = 7; g.stroke(P(d)); g.restore(); }; ic(631, 880, '#6fb6ff', 'M0 -9V9M-8 -4.5L8 4.5M-8 4.5L8 -4.5'); ic(670, 880, '#ffb347', 'M-9 7L0 -9L9 7ZM0 -3V2M0 4.5V5');                      // 얼음 주의 · 경고등
        // 목도리: 굵게 뜬 코 + 술
        g.save(); g.beginPath(); g.rect(1560, 960, 360, 120); g.clip(); for (let r0 = 0; r0 < 5; r0++) { const y0 = 1074 - r0 * 19, lum = .30 + r0 * .085; for (let i = 0; i < 40; i++) { const x = 1592 + r0 * 9 + i * 9.2, y = y0 - Math.sin(i / 9 + r0 * .4) * 9 - i * .25; for (const k of [-1, 1]) { g.save(); g.translate(x + k * 2.1, y); g.rotate(k * .55); g.fillStyle = `rgb(${150 * lum | 0},${46 * lum | 0},${38 * lum | 0})`; g.beginPath(); g.ellipse(0, 0, 3.1, 10.5, 0, 0, 7); g.fill(); g.fillStyle = `rgba(255,180,150,${.07 + r0 * .035})`; g.beginPath(); g.ellipse(-.8, -3, 1, 5, 0, 0, 7); g.fill(); g.restore(); } } g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(1590, y0 + 7, 330, 3); }
        g.lineCap = 'round'; for (let i = 0; i < 15; i++) { g.lineWidth = 4; g.strokeStyle = i % 2 ? '#5d201b' : '#74302a'; const y = 1004 + i * 5; g.beginPath(); g.moveTo(1606 - i * .6, y); g.quadraticCurveTo(1586, y + 3, 1572 + rnd() * 8, y + 12 + rnd() * 6); g.stroke(); } g.restore(); }
    // 온기: 계기판과 히터의 주황, 폰의 푸른빛
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = rad(700, 1000, 60, 620, [0, 'rgba(255,140,60,.20)'], [1, 'rgba(255,140,60,0)']); g.fillRect(0, 700, W, 380);
    g.fillStyle = rad(1378, 820, 120, 360, [0, 'rgba(120,155,235,.22)'], [1, 'rgba(120,155,235,0)']); g.fillRect(1000, 600, 800, 480); g.globalCompositeOperation = 'source-over';
})();
const inTex = new T.CanvasTexture(inCv); inTex.minFilter = T.LinearFilter; inTex.generateMipmaps = false;
const ui = new T.Scene(), uiCam = new T.OrthographicCamera(0, W, 0, H, -10, 10); // y 아래로
const flat = (tex, w, h) => { const g = new T.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); return new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide })); };
const bar = (w, h, col) => { const g = new T.PlaneGeometry(w, h).translate(w / 2, 0, 0); return new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide })); };
const wipers = [[620, 742, 560], [1290, 726, 540]].map(([x, y, l]) => { const m = bar(l, 11, 0x07080b); m.position.set(x, y, 0); m.renderOrder = 1; ui.add(m); return m; });
const cabin = flat(inTex, W, H); Object.assign(U, { uLs: { value: 0 }, uLp: { value: 0 }, uAm: v3(), uDrop: { value: 0 }, uBreath: { value: 0 }, uCo: { value: 1 } });
/* 바깥 빛이 차 안으로: 가로등을 지날 때마다 주황빛이 앞유리로 들어와 대시보드를 훑고, 앞기둥·룸미러 그림자가 같이 지나감. 빨간불이면 붉게 */
function lightIn(m, at, tint = '') { m.onBeforeCompile = sh => { for (const k of ['uLs', 'uLp', 'uAm', 'uRed', 'uN', 'uCo']) sh.uniforms[k] = U[k]; sh.vertexShader = sh.vertexShader.replace('void main() {', `varying vec2 vQ;void main() {vQ=${at};`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec2 vQ;uniform float uLs,uLp,uRed,uCo;uniform vec3 uAm;uniform sampler2D uN;void main() {`).replace('#include <map_fragment>', `#include <map_fragment>
 vec2 p=vQ;${tint}float up=smoothstep(1080.,735.,p.y)*step(690.,p.y),rf=smoothstep(120.,0.,p.y);                        // 위를 보는 면(대시보드·핸들 위쪽), 천장
 float y0=mix(700.,1230.,uLp),bd=exp(-pow((p.y-y0)/150.,2.)),x0=mix(1240.,2050.,uLp),sl=p.x-(p.y-740.)*mix(-.55,.9,uLp);     // 빛 띠가 앞 → 내 쪽으로
 vec2 gq=(p-vec2(653.,905.))/vec2(235.,120.);float gg=smoothstep(.75,1.25,dot(gq,gq));                               // 계기판은 덮개 안이라 바깥 빛이 안 닿음
 float pil=1.-.8*smoothstep(34.,12.,abs(sl-mix(1060.,1190.,uLp)))*step(700.,p.y),fr=smoothstep(330.,440.,sl)*smoothstep(1900.,1790.,sl);
 vec3 L=vec3(1.,.60,.26)*uLs*(up*bd*pil*fr*1.9*gg+up*.18+rf*.4*(1.-uLp)+.06);
 L+=vec3(1.,.10,.06)*uRed*(up*.75*gg*smoothstep(1010.,740.,p.y)+rf*.3+.03)+uAm*(up*1.5+.25);
 diffuseColor.rgb*=mix(1.,uCo,max(smoothstep(-.03,.05,diffuseColor.b-diffuseColor.r),step(p.x,196.)*step(556.,p.y)*step(p.y,706.))); // 바깥 빛을 받는 성에·왼쪽 거울
 float lm=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb+=(diffuseColor.rgb*.8+lm*.25)*L*smoothstep(.62,.25,lm);`); }; m.customProgramCacheKey = () => at; }
lightIn(cabin.material, 'position.xy+vec2(960.,540.)'); cabin.position.set(W / 2, H / 2, 0); cabin.scale.set(1.012, 1.02, 1); cabin.renderOrder = 2; ui.add(cabin);
/* 유리 안쪽: 히터에 녹은 성에가 물방울로 맺히고 흘러내림 + 내 입김이 서렸다 사라짐 */
const wet = (() => { const c = document.createElement('canvas'); c.width = 1920; c.height = 760; const g = c.getContext('2d', CPU), drop = (x, y, a, b) => { // R 어두운 위쪽 · G 밝은 아래쪽 · A 모양
        g.save(); g.translate(x, y); g.scale(a, b); const l = g.createLinearGradient(0, -1, 0, 1); l.addColorStop(0, 'rgba(120,10,0,.75)'); l.addColorStop(.5, 'rgba(30,90,0,.28)'); l.addColorStop(1, 'rgba(0,255,0,.85)'); g.fillStyle = l; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.fillStyle = 'rgba(0,255,255,.95)'; g.beginPath(); g.arc(-.34, -.42, .18, 0, 7); g.fill(); g.restore(); };
    for (let i = 0; i < 400; i++) { const side = rnd(), x = side < .62 ? 440 + rnd() * 1400 : side < .8 ? 345 + rnd() * 110 : 1720 + rnd() * 130, y = side < .62 ? 735 - Math.pow(rnd(), 1.9) * 210 : 130 + rnd() * 560, r0 = 1.2 + Math.pow(rnd(), 3) * 6.5; drop(x, y, r0, r0 * (1 + rnd() * .35)); }
    for (let i = 0; i < 11; i++) { let x = [520, 610, 760, 905, 1010, 1180, 1330, 1450, 1560, 1690, 1800][i] + rnd() * 40, y = 420 + rnd() * 160; const y1 = y + 90 + rnd() * 120; g.lineCap = 'round'; for (; y < y1; y += 5) { const nx = x + (rnd() - .5) * 3; g.lineWidth = 3.2; g.strokeStyle = 'rgba(20,90,0,.11)'; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, y + 5); g.stroke(); x = nx; if (rnd() < .10) drop(x + rnd() * 3, y, 1.6, 2); } drop(x, y, 5, 7.5); }
    const t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; t.generateMipmaps = false; const m = new T.Mesh(new T.PlaneGeometry(1920, 760).translate(960, 380, 0), new T.ShaderMaterial({ uniforms: Object.assign({ uW: { value: t } }, U), transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform sampler2D uW,uN;uniform float uT,uDrop,uBreath,uLs,uRed;uniform vec3 uFog,uGlow;varying vec2 vP;
void main(){vec2 p=vP;vec4 w=texture2D(uW,vec2(p.x/1920.,1.-p.y/760.));vec3 li=uFog*vec3(1.6,1.95,2.1)+uGlow*.4+vec3(1.,.62,.28)*uLs*.3+vec3(1.,.12,.06)*uRed*.22;
 float a=w.a*uDrop;vec3 c=(li*(w.g/max(w.a,.01))*.75+vec3(.9,.95,1.)*step(.5,w.b)*.35)*a;a*=.75;
 vec2 q=(p-vec2(660.,560.))/vec2(330.,190.);float d=dot(q,q),n=texture2D(uN,p*.0021+vec2(0.,uT*.004)).r,m=texture2D(uN,p*.008).g;float f=uBreath*smoothstep(1.15,.0,d+(n-.5)*.7)*(.80+.3*m);          // 입김
 c=c*(1.-f*.3)+(uFog*1.15+vec3(.05,.06,.07)+vec3(1.,.5,.2)*uLs*.10)*f*(1.-a);a=a+f*(1.-a);gl_FragColor=vec4(c,a);}` })); m.renderOrder = 1.2; ui.add(m); return m; })();
// 엔딩 ③: 유리가 얼고(uFr) 눈이 쌓임(uPi). 가운데 입김이 닿은 자리만 늦게 언다
Object.assign(U, { uFr: { value: 0 }, uPi: { value: 0 }, uNi: { value: 0 } });
const ice = (() => { const m = new T.Mesh(new T.PlaneGeometry(W, H).translate(W / 2, H / 2, 0), new T.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=position.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uN;uniform float uFr,uPi,uNi,uT;varying vec2 vP;float n(vec2 p){return texture2D(uN,p).r;}
void main(){vec2 p=vP;float side=step(p.x,300.);
 float ed=mix(min(min(p.x-330.,1870.-p.x)*.9,min(p.y-92.,742.-p.y)*1.25),min(min(292.-p.x,p.x+1165.),min(p.y-60.,790.-p.y)),side)/330.;
 float br=.10*smoothstep(-.2,1.,sin(uT*1.5));vec2 q=(p-vec2(960.,360.))/vec2(330.,190.);                                    // 입김
 float big=n(p*.0011),mid=texture2D(uN,p*.0042).g,fine=texture2D(uN,p*vec2(.017,.013)).b;
 vec2 wp=p+(vec2(texture2D(uN,p*.0016).g,texture2D(uN,p*.0016+.37).b)-.5)*520.;float nee=max(1.-abs(texture2D(uN,wp*.0052).r-.5)*11.,(1.-abs(texture2D(uN,wp.yx*.0098+.2).g-.5)*10.)*.8);nee=max(nee,0.)*(.6+.6*fine); // 바늘 모양 결정
 float v=ed+(big-.5)*.55+(mid-.5)*.35-nee*.10+(.42+br)*exp(-dot(q,q))*(1.-side)+.36*side*exp(-dot((p-vec2(-560.,400.))/vec2(270.,180.),(p-vec2(-560.,400.))/vec2(270.,180.)));
 float g=uFr*1.75-.12,a=smoothstep(g,g-.34,v)*smoothstep(0.,.06,uFr);
 vec3 c=mix(vec3(.30,.38,.52),vec3(.66,.74,.86),clamp(nee*.55+fine*.5+mid*.25,0.,1.))*mix(1.,.30,uNi);
 a*=.62+.38*clamp(nee+fine*.6+uFr-.4,0.,1.);
 float top=752.-uPi*600.-(n(vec2(p.x*.0006,.31))-.4)*260.*uPi-(texture2D(uN,vec2(p.x*.0023,.62)).g-.5)*34.;float s=smoothstep(top-6.,top+16.,p.y);                               // 유리에 쌓인 눈
 vec3 sn=mix(vec3(.62,.69,.80),vec3(.10,.13,.20),smoothstep(top,top+230.,p.y))*(.93+.14*fine)*mix(1.,.34,uNi);
 c=mix(c,sn,s);a=max(a,s*step(.01,uPi));gl_FragColor=vec4(c,a);}` })); m.renderOrder = 1.5; m.visible = false; ui.add(m); return m; })();
/* 운전석 왼쪽 문(엔딩 ③에서 고개를 돌려 봄): 앞 그림 왼쪽 끝에 경첩처럼 붙은 판. 좌표는 앞 그림에서 왼쪽으로 펼친 그대로(x -1500~0) */
const DF = (H / 2) / Math.tan(25 * Math.PI / 180), DA = 1.287, uiEye = new T.PerspectiveCamera(); uiEye.matrixAutoUpdate = false;
const door = (() => {
    const c = document.createElement('canvas'); c.width = 1500; c.height = 1800; const g = c.getContext('2d', CPU), P = s => new Path2D(s); g.translate(1500, 300);
    const lin = (x0, y0, x1, y1, ...st) => { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, k]) => l.addColorStop(o, k)); return l; }, rad = (x, y, r, a, b) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, a); l.addColorStop(1, b); return l; }, rr = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const win = P('M20 40 L-1030 60 C-1110 62 -1134 96 -1140 150 L-1164 700 C-1168 768 -1140 796 -1080 797 L20 800Z');
    g.fillStyle = lin(0, -300, 0, 800, [0, '#14100e'], [.3, '#2b231d'], [1, '#221b18']); g.fillRect(-1500, -300, 1500, 1800);
    g.fillStyle = lin(-1500, 0, -1165, 0, [0, '#0d0b0b'], [.7, '#1d1816'], [1, '#33291f']); g.fillRect(-1500, -300, 335, 1800);                                   // 가운데 기둥 + 안전띠
    g.save(); g.lineWidth = 66; g.strokeStyle = '#2a2c31'; g.beginPath(); g.moveTo(-1330, -300); g.bezierCurveTo(-1320, 300, -1360, 900, -1420, 1500); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(170,185,210,.22)'; for (const k of [-28, -10, 10, 28]) { g.beginPath(); g.moveTo(-1330 + k, -300); g.bezierCurveTo(-1320 + k, 300, -1360 + k, 900, -1420 + k, 1500); g.stroke(); } g.restore();
    g.globalCompositeOperation = 'destination-out'; g.fill(win); g.globalCompositeOperation = 'source-over'; g.save(); g.beginPath(); g.rect(-1500, -300, 1494, 1800); g.clip(); g.lineWidth = 13; g.strokeStyle = '#0b0a0b'; g.stroke(win); g.lineWidth = 2; g.strokeStyle = 'rgba(150,175,215,.30)'; g.stroke(win); g.restore();
    rr(-40, 560, 232, 142, 46, '#121318'); rr(-30, 574, 208, 114, 36, lin(0, 575, 0, 690, [0, '#1c2740'], [.55, '#5c6d8c'], [.6, '#8795ad'], [1, '#4d5a74']));   // 앞 그림에서 이어지는 거울
    // 문 안쪽 판
    g.fillStyle = lin(0, 800, 0, 1500, [0, '#4a4040'], [.05, '#332a27'], [.16, '#241d1a'], [.45, '#1b1513'], [1, '#0b0909']); g.fillRect(-1172, 806, 1172, 700);
    g.fillStyle = lin(0, 804, 0, 868, [0, '#6a6f80'], [.22, '#463f42'], [1, '#221b19']); g.fillRect(-1172, 804, 1172, 58); g.lineWidth = 3; g.strokeStyle = 'rgba(172,196,236,.5)'; g.stroke(P('M-1172 806 L0 806')); g.setLineDash([11, 8]); g.lineWidth = 2; g.strokeStyle = 'rgba(214,190,160,.34)'; g.stroke(P('M-1160 852 L0 852')); g.setLineDash([]);
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke(P('M-1172 1012 C-800 1002 -400 996 0 1000')); g.strokeStyle = 'rgba(160,180,215,.13)'; g.stroke(P('M-1172 1016 C-800 1006 -400 1000 0 1004'));
    rr(-1060, 762, 18, 46, 8, lin(-1060, 0, -1042, 0, [0, '#3b3d44'], [.4, '#a4acba'], [1, '#2a2b30']));                                                         // 잠금 핀
    rr(-742, 880, 348, 112, 50, '#070606'); g.lineWidth = 4; g.strokeStyle = lin(0, 880, 0, 992, [0, '#141212'], [1, '#6d6a70']); g.beginPath(); g.roundRect(-742, 880, 348, 112, 50); g.stroke(); g.fillStyle = rad(-560, 930, 190, 'rgba(70,82,110,.35)', 'rgba(0,0,0,0)'); g.fillRect(-742, 880, 348, 112); // 손잡이 홈
    g.fillStyle = rad(-660, 1130, 640, 'rgba(0,0,0,.65)', 'rgba(0,0,0,0)'); g.fillRect(-1172, 1100, 1172, 260);
    rr(-1090, 1052, 900, 96, 44, lin(0, 1052, 0, 1148, [0, '#6b6063'], [.10, '#40363a'], [.45, '#2a2220'], [1, '#120e0d'])); g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = 'rgba(214,190,160,.28)'; g.stroke(P('M-1050 1078 L-230 1078')); g.setLineDash([]); // 팔걸이
    for (const x of [-430, -340]) { rr(x, 1062, 66, 30, 9, '#0a0909'); rr(x + 5, 1064, 56, 18, 7, lin(0, 1064, 0, 1082, [0, '#5b5a60'], [1, '#26242a'])); g.fillStyle = '#ff9a4a'; g.fillRect(x + 28, 1086, 10, 3); }                                    // 창문 단추
    rr(-1120, 1270, 800, 260, 40, '#070606'); rr(-1010, 1236, 210, 200, 6, '#8d8674'); rr(-990, 1222, 200, 200, 6, '#b1a88f'); g.strokeStyle = '#6f7f8f'; g.lineWidth = 3; g.stroke(P('M-980 1250 L-900 1262 L-860 1240 L-800 1268 M-930 1226 L-900 1262')); rr(-1130, 1310, 820, 260, 40, lin(0, 1310, 0, 1500, [0, '#4a4040'], [.05, '#2a2220'], [1, '#0d0a0a'])); // 접은 지도가 꽂힌 주머니
    g.fillStyle = '#0a0808'; g.beginPath(); g.arc(-160, 1300, 116, 0, 7); g.fill(); g.fillStyle = 'rgba(120,125,140,.5)'; for (let y = -96; y < 100; y += 16) for (let x = -96; x < 100; x += 16) if (x * x + y * y < 9800) g.fillRect(-160 + x, 1300 + y, 4, 4);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = rad(60, 960, 520, 'rgba(255,140,60,.26)', 'rgba(255,140,60,0)'); g.fillRect(-500, 500, 500, 900); g.fillStyle = lin(0, 800, 0, 1160, [0, 'rgba(140,168,224,.46)'], [1, 'rgba(110,140,200,0)']); g.fillRect(-1172, 800, 1172, 360); // 계기판 빛 + 창빛
    for (let i = 0; i < 420; i++) { const x = -rnd() * 1170, y = 806 + Math.pow(rnd(), 3) * 90, r = 3 + rnd() * 16; g.fillStyle = rad(x, y, r, `rgba(214,228,244,${.05 + rnd() * .16})`, 'rgba(214,228,244,0)'); g.fillRect(x - r, y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over'; // 문틈으로 번진 성에
    const t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; t.generateMipmaps = false; const m = flat(t, 1500, 1800); m.geometry.translate(-750, 600, 0); m.scale.y = 1.02; m.rotation.y = DA; m.renderOrder = 2.2; ui.add(m); return m;
})();
const doorIce = new T.Mesh(new T.PlaneGeometry(1500, 1080).translate(-750, 540, 0), ice.material); doorIce.rotation.y = DA; doorIce.renderOrder = 1.6; ui.add(doorIce);
const lever = (() => { // 당기는 손잡이: 앞쪽 끝을 축으로 움직임
    const c = document.createElement('canvas'); c.width = 300; c.height = 90; const g = c.getContext('2d', CPU), l = g.createLinearGradient(0, 14, 0, 74); l.addColorStop(0, '#e2e8f2'); l.addColorStop(.25, '#a3abb9'); l.addColorStop(.6, '#5e6573'); l.addColorStop(1, '#23252b'); g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.roundRect(8, 24, 286, 58, 28); g.fill(); g.fillStyle = l; g.beginPath(); g.moveTo(30, 18); g.lineTo(268, 12); g.quadraticCurveTo(292, 14, 292, 42); g.quadraticCurveTo(292, 70, 266, 72); g.lineTo(30, 62); g.quadraticCurveTo(10, 58, 10, 40); g.quadraticCurveTo(10, 20, 30, 18); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 23); g.lineTo(266, 17); g.stroke();
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(232,241,252,${.1 + rnd() * .3})`; g.fillRect(14 + rnd() * 270, 18 + Math.pow(rnd(), 2) * 34, 1 + rnd() * 4, 1 + rnd() * 2); }
    const m = flat(new T.CanvasTexture(c), 300, 90); m.geometry.translate(-140, 0, 0); m.rotation.order = 'YXZ'; m.renderOrder = 3; ui.add(m); return m; })();
const onDoor = (x, y) => new T.Vector3(x * Math.cos(DA) - 8, y, -x * Math.sin(DA)); for (const m of [door, doorIce]) m.position.copy(onDoor(0, 0)); lever.position.copy(onDoor(-420, 936));
for (const [y, h, c] of [[-360, 730, 0x17130f], [1438, 730, 0x0e0b0b]]) { const m = bar(W + 40, h, c); m.position.set(-20, y, 0); m.renderOrder = 1.9; ui.add(m); m.userData.ext = 1; } const doorOnly = [door, doorIce, lever, ...ui.children.filter(m => m.userData.ext)];
/* 고개 돌린 만큼(k 0~1) 차 안을 봄. 0이면 앞 그림과 똑같음 */
function turnHead(k, pull, bob) {
    for (const m of doorOnly) m.visible = k > 0; if (!k) return null; doorIce.visible = ice.visible;
    door.position.y = -10.8 + bob; lever.position.y = 936 + bob; lever.rotation.set(0, DA - pull * .30, pull * .07); door.rotation.y = DA + pull * .010;
    uiEye.projectionMatrix.makePerspective((uiCam.left - W / 2) / DF, (uiCam.right - W / 2) / DF, (uiCam.top - H / 2) / DF, (uiCam.bottom - H / 2) / DF, 1, 9000); uiEye.projectionMatrixInverse.copy(uiEye.projectionMatrix).invert();
    uiEye.matrix.makeRotationFromEuler(new T.Euler(.09 * k, TURN() * k, 0, 'YXZ')).setPosition(W / 2, H / 2, DF); uiEye.matrixWorld.copy(uiEye.matrix); uiEye.matrixWorldInverse.copy(uiEye.matrix).invert(); return uiEye;
}
const TURN = () => cam.aspect < 1.3 ? 1.16 : .98, uiAt = v => { v.project(uiEye); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
/* 핸들: 따로 떼어 그려서 차선을 옮길 때 실제로 돌아감(st.wh). 가죽·바느질·살은 같이 돌고, 테에 앉은 빛(rim)은 제자리에 머묾 */
const wheelTint = `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.55,.235),.20*max(0.,1.-max(0.,length(p-vec2(700.,1000.))-60.)/560.));`;
const wheel = (() => {
    const N = 860, RR = 372, page = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', CPU); g.translate(N / 2, N / 2); g.lineCap = 'round'; return [c, g]; }, ring = (g, r, w, col, a = 0, b = 7) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke(); };
    const [c, g] = page(), lin = (y0, y1, ...st) => { const l = g.createLinearGradient(0, y0, 0, y1); st.forEach(([o, k]) => l.addColorStop(o, k)); return l; };
    ring(g, RR, 58, '#080707'); const wl = g.createRadialGradient(0, 0, RR - 25, 0, 0, RR + 25); [[0, '#0e0b0a'], [.2, '#2a2220'], [.55, '#4b423f'], [.72, '#5d5552'], [.88, '#2e2826'], [1, '#0f0c0c']].forEach(([o, k]) => wl.addColorStop(o, k)); ring(g, RR, 48, wl);
    for (let b = 0; b < 12; b++) { g.lineWidth = .8; g.strokeStyle = b < 7 ? `rgba(0,0,0,${.14 + b * .034})` : `rgba(255,226,205,${.03 + (b - 7) * .016})`; g.beginPath(); for (let i = 0; i < 1500; i++) { const a = -1.57 + (rnd() - .5) * 4.8, q = RR - 23 + rnd() * 46, x = Math.cos(a) * q, y = Math.sin(a) * q, l = 1.5 + rnd() * 3.5, t = rnd() * 6.3; g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); } g.stroke(); } // 가죽 주름
    g.lineCap = 'butt'; for (const [a0, a1] of [[-2.02, -1.80], [-1.34, -1.12]]) ring(g, RR, 46, 'rgba(214,190,170,.055)', a0, a1); // 손이 닿아 반들해진 자리
    for (const a of [-2.42, -.72]) { ring(g, RR, 47, 'rgba(0,0,0,.55)', a - .006, a + .006); ring(g, RR, 47, 'rgba(255,226,205,.10)', a + .006, a + .011); } g.lineCap = 'round'; // 가죽 이음매: 돌아가는 게 보임
    ring(g, RR - 15, 2.4, 'rgba(0,0,0,.6)'); for (let i = 0; i < 312; i++) { const a = i * .02014; for (const k of [-1, 1]) { g.lineWidth = 2; g.strokeStyle = k < 0 ? 'rgba(202,168,132,.62)' : 'rgba(150,116,88,.55)'; g.beginPath(); g.moveTo(Math.cos(a) * (RR - 15), Math.sin(a) * (RR - 15)); g.lineTo(Math.cos(a + .009) * (RR - 15 + k * 5), Math.sin(a + .009) * (RR - 15 + k * 5)); g.stroke(); } }
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = lin(-120, -62, [0, '#3a302c'], [.2, '#231c1a'], [1, '#120e0e']); g.fillRect(-352, -120, 704, 58); g.fillRect(-36, 0, 72, 350); g.globalCompositeOperation = 'source-over';
    g.fillStyle = lin(-178, 0, [0, '#4a3f3b'], [.12, '#2c2421'], [1, '#141010']); g.beginPath(); g.roundRect(-150, -178, 300, 250, 70); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-132, -160, 264, 214, 58); g.stroke();
    const [c2, g2] = page(); ring(g2, RR + 17, 4, 'rgba(164,188,228,.34)', -2.35, -.95); ring(g2, RR - 22, 6, 'rgba(255,150,70,.20)', -2.2, -.9);
    const put = (cv, o) => { const m = flat(new T.CanvasTexture(cv), N, N); m.position.set(649, 1180, 0); m.scale.set(1.012, 1.02, 1); m.renderOrder = o; ui.add(m); return m; }, m = put(c, 3.2); m.rim = put(c2, 3.3); lightIn(m.material, '(modelMatrix*vec4(position,1.)).xy', wheelTint); return m;
})();
const needles = [[540, 900], [766, 900]].map(([x, y]) => { const m = bar(78, 4.5, 0xff7a3a); m.position.set(x, y, 0); m.renderOrder = 3; ui.add(m); return m; });
/* 룸미러: 진짜로 뒤를 비춤. 바깥 풍경은 앞쪽에만 있으므로, 거울 카메라는 앞을 보되 길을 거꾸로 흘려(uD = -d) '멀어지는 뒷길'을 만들고, 지나온 차를 앞뒤로 뒤집어 놓음(거울이라 좌우는 그대로).
   작은 그림(480×128)에 두 번에 한 번만 그림. 비교 ?mirror=0 = 안 그림 */
const mirror = new T.Group(), mrt = new T.WebGLRenderTarget(480, 128, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }), mcam = new T.PerspectiveCamera(13, 480 / 128, .3, 1600); ui.add(mirror); mirror.renderOrder = 3;
const REAR = Q.get('mirror') === '0' ? [] : ['city', 'out', 'cross', 'bridge']; let mTurn = 0;
const mirrorGlass = (() => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 320; const g = c.getContext('2d', CPU), l = g.createLinearGradient(0, 214, 0, 306); l.addColorStop(0, '#2c2826'); l.addColorStop(.12, '#141213'); l.addColorStop(1, '#0a090a');
    g.fillStyle = '#0e0d0e'; g.fillRect(149, 0, 22, 230); g.fillStyle = l; g.beginPath(); g.roundRect(15, 214, 290, 92, 34); g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(158,182,222,.22)'; g.stroke();
    const f = flat(new T.CanvasTexture(c), 320, 320); f.geometry.translate(0, -100, 0); f.renderOrder = 3.4; mirror.add(f);
    const m = new T.Mesh(new T.PlaneGeometry(268, 72), new T.ShaderMaterial({ uniforms: { uM: { value: mrt.texture }, uOn: { value: 0 }, uFog: U.uFog, uLs: U.uLs, uN: U.uN, uCo: U.uCo }, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 vP;uniform sampler2D uM,uN;uniform float uOn,uLs,uCo;uniform vec3 uFog;float bx(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){float o=smoothstep(.7,-.7,bx(vP,vec2(134.,36.),26.));if(o<.01)discard;
 vec3 c=texture2D(uM,vec2(vP.x/268.+.5,.5-vP.y/72.)).rgb;                       // 뒤에 비친 길
 float w=bx(vP-vec2(0.,-1.),vec2(127.-vP.y*.10,33.),20.),h=min(bx(vP-vec2(-70.,38.),vec2(18.,11.),7.),bx(vP-vec2(74.,38.),vec2(18.,11.),7.)); // 뒷유리 테 · 뒷자리 머리받침
 c=1.-exp(-(c*2.1+vec3(.010,.014,.024)));c*=smoothstep(2.,-10.,w)*.25+.75;c=mix(vec3(.022,.019,.020)+vec3(1.,.6,.26)*uLs*.05,c,smoothstep(1.,-1.,w)*smoothstep(-1.,1.,h));
 vec3 ice=mix(vec3(.30,.36,.45),vec3(.42,.49,.59),texture2D(uN,vP*.006).r);c=mix(ice*(.6+uFog*.8)*uCo*uCo,c,uOn);c+=vec3(.10,.13,.19)*smoothstep(-20.,-36.,vP.y)*.5*uCo;
 gl_FragColor=vec4(c,o);}` })); m.renderOrder = 3.5; mirror.add(m); return m;
})();
const keep = { lo: new T.Vector3(), glow: new T.Vector3() };
function rearView(st) {
    const rv = !REAR.includes('city') ? 0 : st.road && !st.e ? Math.max(LK.rv, Math.min(1, (st.gl || 0) * 3)) : 0, ow = LK.ow; mirrorGlass.material.uniforms.uOn.value = rv; if (rv < .02 || (mTurn++ % 2 && !st.gl)) return; if ((st.gl || st.mup) && mrt.height < 256) mrt.setSize(960, 256); /* 크게 볼 땐 또렷하게 */ span(st, -1);
    const sn = snowGeo.instanceCount, as = U.uAsp.value; keep.lo.copy(U.uLo.value); keep.glow.copy(U.uGlow.value);
    U.uNt.value = 0; U.uT.value = st.t; U.uD.value = -st.d; U.uV.value = -st.v; U.uX.value = st.x; U.uOff.value = st.off; U.uRed.value = 0; U.uBm.value = 0; U.uAsp.value = mcam.aspect; U.uPs.value = 420 * mrt.height / 128; { const k = U.uShop.value; U.uLo.value.multiplyScalar(1 - .5 * k); U.uGlow.value.multiplyScalar(1 - .55 * k); } // 노을은 앞쪽 하늘에만
    U.uPt.value.set(st.x, .7, -5, st.t < (st.brk || 0) ? .5 : .16); U.uPc.value.set(1, .10, .04); // 내 미등
    for (let i = 0; i < 12; i++) U.uLm.value[i] = st.lb ? st.lb[i] : 1;
    signal.visible = gate.visible = shop.visible = shut.visible = home.visible = banks.visible = false; snowGeo.instanceCount = Math.min(sn, 700); for (const [m, p] of reps) m.position.z = (p - st.d % p) % p;
    gi = 0; const z0 = (40 - st.d % 40) % 40; if (lampM.visible) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const l = U.uLm.value[i]; if (l > .02 && z0 - i * 40 < -4 && inSpan(lampM, st.d + z0 - i * 40)) spot(s * 8.1, 7.6, z0 - i * 40, l, .60 * l, .25 * l, 5.2); }
    FALL.draw(st, -1); for (const k in pool) for (const m of pool[k]) m.visible = false;
    for (const c of st.cars) { const z = c.d - st.d; if (z > -3 || z < -140) continue; const k = c.haz && !c.dim ? 'st' : 'mv', m = pool[k][(c.id || 0) % pool[k].length]; if (m.visible) continue;
        m.visible = true; const dn = st.ct ? WV.sink(st, c.d) : FALL.sink(st, c.d); if (dn > 16) { m.visible = false; continue; } m.position.set(c.x, -dn, z); m.rotation.set(dn * .05, Math.PI - (c.r || 0), dn * .03); if (c.dim) continue; const cs = Math.cos(c.r || 0), sn2 = Math.sin(c.r || 0), e = cs > 0 ? 1 : -1, b = Math.sin(st.t * (c.bs || 5.2) + (c.ph || 0)) > -.1 ? 1 : .05, hz = c.haz || c.hz; if (k === 'st') m.material.uniforms.uBlink.value = b;
        for (const s of [-.62, .62]) hz ? spot(c.x + s * cs - e * 2.35 * sn2, .75 - dn, z + e * 2.35 * cs + s * sn2, 1, .5 * b, .08, 3.4 * b) : spot(c.x + s * cs - 2.35 * sn2, .68, z + 2.35 * cs + s * sn2, 1, .86, .62, 5.5); } // 따라오는 차 = 전조등, 버려진 차 = 비상등
    for (let i = gi; i < GL; i++) gCol[i * 4 + 3] = 0; glow.geometry.attributes.position.needsUpdate = glow.geometry.attributes.aC.needsUpdate = true;
    const up = Math.max(st.gl || 0, st.mup || 0); mcam.position.set(st.x * (1 - .5 * up), 1.6 + 3.2 * up, 0); /* 바라볼 땐 뚫린 바닥이 보이게 조금 높이서 */ mcam.rotation.set(-.018 - .062 * up + Math.sin(st.t * 9) * .0008 * st.v / 13, st.vx * .010, 0); mcam.updateMatrixWorld();
    renderer.setRenderTarget(mrt); renderer.clear(); renderer.render(scene, mcam); renderer.setRenderTarget(null); renderer.info.render.frame++; // 프레임 번호를 넘겨야 앞 화면을 그릴 때 불빛 자리(glow)를 새로 올림(안 넘기면 뒤쪽 불빛이 앞 화면에 섞여 깜빡임)
    U.uClip.value.z = 1; snowGeo.instanceCount = sn; U.uAsp.value = as; U.uBm.value = 1; U.uPs.value = 620; U.uPt.value.w = 0; U.uLo.value.copy(keep.lo); U.uGlow.value.copy(keep.glow);
}
// 룸미러에 걸린 벙어리장갑 한 켤레 (둘의 흔적)
const charm = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d', CPU); g.strokeStyle = '#d9c9ae'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 0); g.lineTo(46, 128); g.moveTo(64, 0); g.lineTo(84, 146); g.stroke();
    const mit = (x, y, a, col, hi) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.roundRect(-19, 14, 38, 50, 19); g.fill(); g.beginPath(); g.ellipse(21, 34, 9, 15, 0.5, 0, 7); g.fill(); g.fillStyle = '#efe3cf'; g.beginPath(); g.roundRect(-20, 0, 40, 18, 7); g.fill(); g.fillStyle = hi; for (let i = 0; i < 3; i++) g.fillRect(-13 + i * 10, 33, 5, 5); g.restore(); };
    mit(44, 124, 0.12, '#b8402f', '#f0d9b8'); mit(86, 142, -0.1, '#37567e', '#f0d9b8');
    const t = new T.CanvasTexture(c), m = flat(t, 96, 192); m.geometry.translate(0, 96, 0); m.position.set(0, 30, 0); m.scale.set(.84, .84, 1); m.renderOrder = 4; mirror.add(m); return m;
})();

const dashItems = {}; for (const k of ['hotpack', 'choco', 'tangerine']) { const m = flat(SHOP.shoot(renderer, k), 150, 150); m.position.set(1690, 690, 0); m.renderOrder = 5; m.visible = false; ui.add(m); dashItems[k] = m; }
/* 계기판의 바깥 온도: 밤이 깊을수록 내려감(-12° → -40°) */
const thermo = (() => { const c = document.createElement('canvas'); c.width = 240; c.height = 80; const g = c.getContext('2d', CPU), t = new T.CanvasTexture(c), m = flat(t, 120, 40); m.position.set(653, 850, 0); m.renderOrder = 3; ui.add(m); let v = null;
    return { m, set(n) { if (n === v) return; v = n; g.clearRect(0, 0, 240, 80); g.fillStyle = '#ffb469'; g.font = '700 44px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff8a2a'; g.shadowBlur = 20; g.fillText(n + '°', 120, 40); t.needsUpdate = true; } }; })(); thermo.set(-12);
const engine = (() => { // 계기판의 엔진 경고등
    const c = document.createElement('canvas'); c.width = 240; c.height = 160; const g = c.getContext('2d', CPU); g.strokeStyle = g.fillStyle = '#ff8a2c'; g.lineWidth = 11; g.lineJoin = 'round'; g.shadowColor = '#ff5a10'; g.shadowBlur = 26; for (let i = 0; i < 2; i++) { g.stroke(new Path2D('M70 58H98L112 44H152L166 60H184V76H198V62H212V112H198V98H184L168 122H96L80 106H70Z')); g.stroke(new Path2D('M112 28H150M131 28V44M46 60V104M46 82H70')); } g.stroke(new Path2D('M136 58L118 84H146L128 108'));
    const m = flat(new T.CanvasTexture(c), 84, 56); m.position.set(653, 948, 0); m.renderOrder = 3; m.visible = false; ui.add(m); return m; })();
const radioOff = (() => { const c = document.createElement('canvas'); c.width = 210; c.height = 56; const g = c.getContext('2d', CPU); g.fillStyle = '#120c08'; g.fillRect(0, 0, 210, 56); g.fillStyle = '#6b3c18'; g.font = '700 34px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('– – . –', 105, 30); const m = flat(new T.CanvasTexture(c), 210, 56); m.position.set(1113, 895, 0); m.renderOrder = 3; ui.add(m); return m; })();

/* ───────── 영화 색감 (화면 한 번) ───────── */
let rt, rw, rh, cover = { s: 1, x: 0, y: 0 };
const PU = { tD: { value: null }, uRes: { value: new T.Vector2() }, uF: { value: 0 } };
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: PU, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform sampler2D tD;uniform vec2 uRes;uniform float uF;
float h(float n){return fract(sin(n*.137+1.7)*43758.5453);}
void main(){vec3 c=texture2D(tD,vUv).rgb;vec2 d=(vUv-.5)*.0016;c.r=texture2D(tD,vUv+d).r;c.b=texture2D(tD,vUv-d).b;
 vec3 b=texture2D(tD,vUv,5.5).rgb;c+=max(texture2D(tD,vUv,3.5).rgb-.35,0.)*.28+max(b-.18,0.)*.42;            // 빛 번짐
 c=min(c,1.);float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*vec3(.88,1.0,1.14),(1.-l)*.5);c=mix(c,c*c*(3.-2.*c),.45);        // 그늘은 푸르게, 대비
 c+=(h(dot(floor(vUv*uRes),vec2(12.9898,78.233))+uF)-.5)*.045;                                              // 필름 알갱이
 vec2 v=vUv-.5;c*=1.-dot(v,v)*.55;gl_FragColor=vec4(c,1.);}` })); quad.frustumCulled = false; const post = new T.Scene(); post.add(quad);

function resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), q = +(Q.get('q') || 1);
    const ph = Math.min(1080, h * dpr) * q, pw = ph * w / h; renderer.setSize(Math.round(pw), Math.round(ph), false);
    const ih = Math.min(810, ph); rw = Math.round(ih * w / h); rh = Math.round(ih);
    if (rt) rt.dispose(); rt = new T.WebGLRenderTarget(rw, rh, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true }); PU.tD.value = rt.texture; PU.uRes.value.set(pw, ph);
    // 차 안 그림은 화면을 꽉 채움. 세로 화면이면 핸들~폰이 보이게 오른쪽으로 맞춤
    const s = Math.max(w / W, h / H), cx = w / h < 1.3 ? 1000 : W / 2, x = Math.min(0, Math.max(w - W * s, w / 2 - cx * s)), y = h - H * s; cover = { s, x, y };
    uiCam.left = -x / s; uiCam.right = (w - x) / s; uiCam.top = -y / s; uiCam.bottom = (h - y) / s; uiCam.updateProjectionMatrix();
    cam.aspect = w / h; cam.updateProjectionMatrix(); U.uAsp.value = w / h;
    const vt = Math.max(0, -y / s), mk = 1.2 * Math.min(1.25, Math.max(1, .6 / s)); mirror.at = Math.max(92, vt + 46 * mk + 12); mirror.position.set(1132, mirror.at, 0); mirror.scale.set(mk, mk, 1); mirror.mk = mk; // 휴대폰 가로는 위가 잘리므로 거울을 내리고 조금 키움
    document.documentElement.style.setProperty('--mb', y + (mirror.at + 46 * mk) * s + 'px');
    const st = document.documentElement.style, ps = Math.max(s, 158 / 276), pw2 = 276 * ps, ph2 = 540 * ps;
    let px = x + 1378 * s - pw2 / 2, py = y + 1046 * s - ph2; px = Math.min(px, w - pw2 - 8);
    const short = w > h && h < 520; if (short) { px = w - pw2 - 8 - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sar')) || 0); py = h - ph2 + 10; } // 휴대폰 가로: 옆 차로를 안 가리게 오른쪽 끝에
    document.body.classList.toggle('short', short); document.documentElement.style.setProperty('--sw', px + 'px');
    const us = Math.min((h * 0.86) / ph2, (w * 0.86) / pw2, 1.75);
    st.setProperty('--s', ps); st.setProperty('--px', px + 'px'); st.setProperty('--py', py + 'px'); st.setProperty('--top', Math.max(0, y) + 'px');
    const tx = w / h < 1.3 ? w / 2 : w * 0.74; st.setProperty('--us', us); st.setProperty('--ux', (tx - px - pw2 / 2) + 'px'); st.setProperty('--uy', (h * 0.95 - py - ph2) + 'px');
}
addEventListener('resize', resize); resize();

/* ───────── 장면 바꾸기 · 매 프레임 ───────── */
shut.rotation.y = 1.25; // 길 왼쪽에 비스듬히
const FALL = window.LRFall({ T, U, LIB, mat, solid, Bag, reps, cityL, spot, scene }); // 무너지는 연출: lastride-fall.js
const SHOW = { yest: [...city, cityM, signM, lampM, ground, home], table: [ground, dining], room: [river, ...apts, room], office: [...city, signM, office], shut: [ground, shut], city: [...city, cityM, signM, lampM], out: [ground, outM, FALL.poles, lampM], cross: [ground, outM, FALL.poles, lampM, gate], bridge: [river, ...apts, bridge, FALL.cables, lampM], store: [ground, shop], last: [ground, home] };
const WV = WARM ? window.LRWarmView({ T, U, LIB, Bag, scene, solid, spot, FALL, cam, mirror, home, WIN, SCENES, charm, road, ground, outM, lampM }) : null; if (WV) SHOW.esc = SHOW.bridge, SHOW.ice = [ground, home], Object.assign(SCENES, WV.SCENES); // 새 놀이 방식
const tmp = new T.Vector3(), tmpY = new T.Vector3(0, 1, 0); let cur = 'bridge', base = null;
function setScene(n, o = {}) {
    cur = n; const c = SCENES[n === 'last' && o.lost ? 'lost' : n]; base = c; for (const k in SHOW) for (const m of SHOW[k]) m.visible = false; for (const m of SHOW[n]) m.visible = true;
    U.uFog.value.set(...c.fog); U.uGlow.value.set(...c.glow); U.uLo.value.set(...c.lo); U.uHi.value.set(...c.hi); U.uSky.value.set(...c.sky);
    for (const [k, v] of [['uSt', c.st], ['uStc', c.stc], ['uMtn', c.mtn], ['uWh', c.wh], ['uFk', c.fk], ['uLamp', c.lamp], ['uShop', c.shop], ['uCov', c.cov]]) U[k].value = v;
    U.uSkyW.value = ['room', 'table', 'last', 'ice'].includes(n) ? 1 : 0; if (n === 'office') U.uSn.value.set(0, FL - 7.6); if (n === 'room') U.uSn.value.set(RP[0], RP[1] - 8); if (n === 'table') U.uSn.value.set(TP[0], TP[1] - 7.7); // 실내에서 본 눈도 제자리
    snowGeo.instanceCount = Math.round(4200 * c.snow); radioOff.visible = ['last', 'store', 'shut'].includes(n); U.uIn.value = n === 'office' ? 9 : n === 'room' || n === 'table' ? 3.2 : 0; ui.visible = !['office', 'room', 'table'].includes(n); road.visible = n !== 'room' && n !== 'table'; if (n === 'table') { bagOf.visible = o.item === 'tangerine'; clockHands(o.clock || 1412); } apts[1].material.depthTest = n === 'room'; if (n === 'room') { room1.visible = o.end === 1; room2.visible = o.end !== 1; for (const k in roomItem) roomItem[k].visible = o.item === k; U.uStm.value = o.end === 1 ? 1 : 0; } U.uPt.value.w = 0;
    winY.visible = litY.visible = n === 'yest'; winA.visible = n !== 'yest'; for (const m of lands) m.span = ALL; prep({ sign: 1, shop: 1, parents: o.parents });
    for (const k in dashItems) dashItems[k].visible = o.item === k;
}
/* ── 이어지는 길: 시내 → 외곽 → … → 마지막 길을 한 번도 끊지 않고 달림 ──
   st.segs = [{ name, from, to }] 길 위의 풍경 구간(m) · st.mk = { gate, shut, shop, home } 하나뿐인 것이 선 자리(m) · st.bl = { from, to, a, b } 하늘·안개·눈이 a~b m 사이에서 서서히 바뀜 */
const LAND = { city: [...city, cityM, signM, lampM], out: [ground, outM, FALL.poles, lampM], cross: [ground, outM, FALL.poles, lampM], bridge: [river, ...apts, bridge, FALL.cables, lampM], shut: [ground], store: [ground], last: [ground, lampM] }, lands = (WV && (LAND.esc = LAND.bridge, LAND.ice = [ground, outM, lampM], LAND.lake = [ground]), [...new Set(Object.values(LAND).flat())]), ALL = [-1e6, 1e6];
for (const m of lands) { m.span = ALL; m.onBeforeRender = () => { U.uClip.value.x = m.span[0]; U.uClip.value.y = m.span[1]; U.uGap.value.copy(FALL.gap); m.material.uniformsNeedUpdate = true; }; m.onAfterRender = () => { U.uClip.value.x = -1e6; U.uClip.value.y = 1e6; U.uGap.value.set(1e9, 1e9); m.material.uniformsNeedUpdate = true; }; }
road.onBeforeRender = () => { U.uGap.value.copy(FALL.gap); road.material.uniformsNeedUpdate = true; }; road.onAfterRender = () => { U.uGap.value.set(1e9, 1e9); road.material.uniformsNeedUpdate = true; };
const inSpan = (m, d) => d >= m.span[0] && d <= m.span[1];
function span(st, dir) { // 지금 보이는 구간의 풍경만 켬. dir 1 앞 · -1 룸미러
    U.uClip.value.z = dir; if (!st.road) return; const a = dir > 0 ? st.d - 30 : st.d - 300, b = dir > 0 ? st.d + 620 : st.d + 10;
    for (const m of lands) { let g = null; for (const s of st.segs) { if (!LAND[s.name].includes(m) || s.to < a || s.from > b) continue; if (!g) g = [s.from, s.to]; else if (s.from <= g[1] + 1) g[1] = s.to; } m.visible = !!g; if (g) m.span = g; }
}
const COLD = { yest: 0, city: .25, out: .55, cross: .6, bridge: .7, shut: .85, store: .8, last: 1, lost: 1 }, NARROW = { cross: 80, store: 80, shut: 80 }, RV = { yest: 1, city: 1, out: 1, cross: 1, bridge: 1 }, SW = { shut: 1, store: 1, last: 1, lost: 1 }, NT = { shut: .36, store: .32, last: .24, lost: .7 }, CO = { shut: .46, store: .42, last: .27, lost: .8 }; // NT 정전 뒤 바깥의 어둑한 빛 · CO 차 안에 드는 바깥 빛
if (WV) { Object.assign(COLD, { esc: .7, ice: 1 }); RV.esc = 1; SW.ice = 1; Object.assign(NT, { ice: .62 }); }
/* 한 장면의 하늘·안개·눈 숫자. 외곽은 눈보라 세기(gust), 다리는 꺼진 불(off)에 따라 달라짐 */
function look(n, st) {
    if (n === 'last' && st.noHome) n = 'lost'; const c = SCENES[n], v = { fog: c.fog, glow: c.glow, lo: c.lo, hi: c.hi, sky: c.sky, uSt: c.st, uStc: c.stc, uMtn: c.mtn, uWh: c.wh, uFk: c.fk, uLamp: c.lamp, uShop: c.shop, uCov: c.cov, uNt: NT[n] || 1, uCo: CO[n] || 1, uGf: n === 'last' ? .002 : .003, uSkyW: SW[n] || 0, snow: c.snow, cold: COLD[n], rv: RV[n] || 0, fov: NARROW[n] || 66, ow: 0 };
    if (n === 'out') { const w = st.gust || 0, F = c.fog; v.ow = 1; v.uFk = 1.4 + 10 * w; v.uWh = .85 * w; v.uGf = .006 + .008 * w; v.fog = [mix(F[0], .30, w), mix(F[1], .345, w), mix(F[2], .435, w)]; v.uSt = mix(c.st, .5, w); } // 눈보라: 몰아칠 때(gust 1)는 차가 코앞에서야 보이고 불빛만 먼저 번져 보임
    if (n === 'bridge') { const k = Math.min(1, st.off / .72), q = (a, m) => [a[0] * mix(1, m, k), a[1] * mix(1, m, k), a[2] * mix(1, m * 1.12, k)]; v.uGf = .007; v.fog = q(c.fog, .2); v.glow = q(c.glow, .1); v.lo = q(c.lo, .45); v.hi = q(c.hi, .5); v.uNt = 1 - .62 * k; v.uCo = 1 - .5 * k; v.uStc = c.stc * (1 - .62 * k); } // 가로등이 꺼져 갈수록 하늘도 안개도 어두워져 내 전조등만 남음
    if (WV) WV.look(n, st, v);
    return v;
}
let LK = look('city', {});
function weather(st) {
    const B = st.bl, k0 = B ? Math.min(1, Math.max(0, (st.d - B.a) / (B.b - B.a))) : 1, k = k0 * k0 * (3 - 2 * k0); LK = look(B ? B.to : cur, st);
    if (k < 1) { const A = look(B.from, st); for (const q in LK) LK[q] = typeof LK[q] === 'number' ? mix(A[q], LK[q], k) : LK[q].map((x, i) => mix(A[q][i], x, k)); }
    U.uFog.value.set(...LK.fog); U.uGlow.value.set(...LK.glow); U.uLo.value.set(...LK.lo); U.uHi.value.set(...LK.hi); U.uSky.value.set(...LK.sky); for (const q in LK) if (q[0] === 'u') U[q].value = LK[q]; snowGeo.instanceCount = Math.round(4200 * LK.snow); U.uNg.value = LK.uNt;
}
/* 달리는 중에 다음 장면으로 넘어감(화면은 그대로, 이름만 바뀜) · 앞에 나올 것 미리 준비 */
function enter(n, lost) { cur = n; base = SCENES[n === 'last' && lost ? 'lost' : n]; radioOff.visible = ['last', 'store', 'shut'].includes(n); }
function prep(o) { if (o.sign) drawSign(o.parents, -1); if (o.shop) { items.choco.visible = SHOP.sets.choco.visible = !o.parents; items.tangerine.visible = SHOP.sets.tangerine.visible = !!o.parents; items.hotpack.visible = true; homeA.visible = !o.parents; homeB.visible = !!o.parents; } }
/* st: { t 시간, d 달린 거리, x 가로, vx, v 빠르기, off 꺼진 불 0~1, red 빨간불 0~1, stopZ 멈출 곳까지 남은 거리, cars, yaw, shake } */
function frame(st) {
    renderer.info.reset(); rearView(st); span(st, 1); if (st.road && !st.e) weather(st); U.uYw.value = st.road ? st.yaw || 0 : 0; U.uBm.value = st.beam == null ? 1 : st.beam; if (!st.road) U.uCo.value = 1;
    U.uT.value = st.t; U.uD.value = st.d; U.uX.value = st.x; U.uOff.value = st.off; U.uRed.value = st.red; U.uV.value = st.v; U.uBlink.value = Math.sin(st.t * 5.2) > -0.1 ? 1 : 0.05;
    const sz = -st.stopZ - 17; U.uRedZ.value = sz; signal.position.z = sz; signal.visible = !!st.signal && sz < 5; for (const [m, p] of reps) m.position.z = st.d % p;
    if (st.road) { const on = (o, x, at, ok = 1) => { const z = st.d - at; o.visible = ok && at != null && z < 14 && z > -460; o.position.set(x, 0, z); }, M = st.mk; on(gate, 0, M.gate); on(shut, -17.5, M.shut); on(shop, 12.6, M.shop); on(banks, 0, M.wall, (cur === 'last' && !!st.noHome) || (cur === 'ice' && !st.w.out)); on(home, -1, M.home, (cur === 'last' && !st.noHome) || cur === 'yest' || cur === 'ice'); }
    gi = 0; if (st.road && lampM.visible) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const l = st.lm ? st.lm[i] : 1; if (l > .02 && inSpan(lampM, st.d - st.d % 40 + i * 40)) spot(s * 8.1, 7.6, -(i * 40) + (st.d % 40), l, 0.60 * l, 0.25 * l, 5.2); }
    FALL.draw(st, 1); for (const k in pool) for (const m of pool[k]) m.visible = false; const fk = U.uFk.value, far = fk > 3 ? -150 : fk > 2 ? -260 : -420, ow = st.road ? LK.ow : 0;
    for (const c of st.cars) { const z = st.d - c.d, k = c.haz && !c.dim ? 'st' : 'mv'; if (z > 7 || z < far) continue; const m = pool[k][(c.id || 0) % pool[k].length]; if (m.visible) continue; m.visible = true; m.position.set(c.x, 0, z); m.rotation.set(0, c.r || 0, 0); const cs = Math.cos(c.r || 0), sn = Math.sin(c.r || 0), b = Math.sin(st.t * (c.bs || 5.2) + (c.ph || 0)) > -.1 ? 1 : .05, le = cs < 0 ? -2.35 : 2.35,  br = c.brake ? 1.7 : 1, hz = (c.haz && !c.dim) || c.hz, big = mix(1, .75 + Math.min(1, Math.max(0, (-z - 8) / 28)) * (.75 + 1.1 * (st.gust || 0)), ow); // 눈보라에선 비상등이 번져 보임
        if (k === 'st') m.material.uniforms.uBlink.value = b;
        if (c.dim) { for (const s of [-0.6, 0.6]) spot(c.x + s * cs + le * sn, 0.8, z + le * cs - s * sn, .5, .05, .03, .8); continue; }
        for (const s of [-0.6, 0.6]) spot(c.x + s * cs + le * sn, 0.8, z + le * cs - s * sn, 1, hz ? 0.5 * b : 0.12, hz ? 0.08 : 0.06, hz ? big * Math.max(1.5 * b, c.brake ? 1.3 : 0) : 1.1 * br);
        if (c.sig && Math.sin(st.t * 10.5) > -.15) spot(c.x + c.sig * .86 * cs + 2.3 * sn, 0.86, z + 2.3 * cs - c.sig * .86 * sn, 1, .52, .08, 2.3); } // 깜빡이
    if (signal.visible) spot(-0.78, 6.5, sz + 0.4, 1, 0.14, 0.07, 4.2 * st.red);
    if (cur === 'yest') { const z = home.position.z, o = st.open || 0, far = Math.max(0, st.stopZ) * .02; U.uCa.value = .8; winY.material.uniforms.uK.value = .95; litY.material.uniforms.uK.value = .72 + .30 * o; spot(-4.5, 7.4, z + .5, .9, .62, .30, 1.3 + far); spot(1.4, 1.7, z + .6, 1, .72, .38, 2.2 + 4.5 * o + far); U.uPt.value.set(1.4, 1.8, z + 2, .30 + .5 * o); U.uPc.value.set(1, .68, .36); }
    else if (home.visible) { const w = (st.cd || 0) * flick(st.t, 1), [x, y] = homeA.visible ? WIN.a : WIN.b, z = home.position.z; winA.material.uniforms.uK.value = winB.material.uniforms.uK.value = (1.2 - .34 * (st.win || 0)) * w; const cy = y - (homeA.visible ? .35 : .6); const g = w * (1 - .88 * (st.win || 0)); spot(x - 1, cy, z + .5, g, .60 * g, .23 * g, 1.7 + Math.max(0, st.stopZ) * .028); { const q = homeA.visible ? (st.glow || 0) * (.42 + .58 * (st.open || 0)) * flick(st.t, 3) : 0; litD.visible = q > .004; litD.material.uniforms.uK.value = 1.25 * q; if (q > .004) spot(1.76, 1.32, z + .5, q, .60 * q, .23 * q, 1.0 + 2.2 * (st.open || 0)); } U.uPt.value.set(x - 1, y, z + 1.6, .30 * w); U.uPc.value.set(1, .56, .22); } // 세상에 불빛 하나
    if (shop.visible) { const z = shop.position.z, w = flick(st.t, 4), k = Math.min(1, Math.max(0, (-z - 14) / 40)); spot(13.2, 1.32, z - .4, w, .60 * w, .24 * w, 3.0 * k); spot(13.07, 2.6, z - 6.0, .20, .70, .42, 2.0 * k); U.uPt.value.set(12.4, 1.5, z + 1.4, .30 * w); U.uPc.value.set(1, .62, .30); } // 계산대의 초 하나 · 비상등
    for (let i = gi; i < GL; i++) gCol[i * 4 + 3] = 0; glow.geometry.attributes.position.needsUpdate = glow.geometry.attributes.aC.needsUpdate = true;
    if (!st.road) { U.uGf.value = .003; U.uNt.value = U.uNg.value = 1; } for (let i = 0; i < 12; i++) U.uLm.value[i] = st.lm ? st.lm[i] : 1;
    const e0 = st.e, br = st.v / 13, sh = st.shake || 0, bob = Math.sin(st.t * 9) * 0.006 * br + Math.sin(st.t * 1.3) * 0.008 + Math.sin(st.t * 31) * 0.014 * sh, jo = st.j || 0, ro = st.k || 0; // jo 앞으로 쏠림 · ro 옆으로 쏠림(부딪혔을 때)
    cam.position.set(st.x - 0.35 + ro * .10, 1.72 + bob - Math.abs(jo) * .03, -jo * .22); cam.rotation.set(-0.028 + (st.pitch || 0) - jo * .055, -st.vx * 0.006 - (st.yaw || 0), st.vx * 0.004 - ro * .035 + Math.sin(st.t * 23) * 0.004 * sh, 'YXZ'); // 눈높이 1.72m (차선 폭 4m 기준)
    if (cur === 'office') { // 천천히 다가가는 카메라. 세로 화면이면 TV를 먼저 보다가 책상으로 돌아옴
        const k = Math.min(1, st.t / 34), look = st.look || 0, tall = cam.aspect < 1; cam.position.set(0, FL + 1.36, .55 - .38 * k * (2 - k)); cam.rotation.set(-.075 - look * .03 + Math.sin(st.t * .6) * .0015, (tall ? .36 : .075) * (1 - look), 0, 'YXZ');
        U.uTv.value = .9 + .1 * Math.sin(st.t * 3.1) * Math.sin(st.t * 7.7); U.uMon.value += ((st.mon === 0 ? 0 : 1) - U.uMon.value) * .35; U.uDesk.value += ((st.lampOff ? 0 : 1) - U.uDesk.value) * .3;
    }
    if ((cur === 'room' || cur === 'table') && st.r) { // 앉은 눈높이. r: 보는 곳(yaw·pitch·fwd)과 불·서리·하얘짐
        const r = st.r, tb = cur === 'table', O = tb ? TP : RP, ry = tb ? 0 : RY, a = ry + r.yaw, f = r.fwd; if (tb) { egg2.visible = r.egg > .5; peeled.visible = r.peel > .5; U.uPeel.value = r.peel; } tmp.set(Math.sin(st.t * .5) * .004, (tb ? 1.27 : 1.0) + Math.sin(st.t * 1.25) * .003, -f).applyAxisAngle(tmpY, ry); cam.position.set(O[0] + tmp.x, O[1] + tmp.y, O[2] + tmp.z); cam.rotation.set(r.pitch, a, 0, 'YXZ');
        const w = r.white; U.uRL.value = r.lamp * flick(st.t, 2); U.uHt.value = r.heat * flick(st.t, 1); U.uRf.value = r.fr; U.uTwo.value.set(r.him || 0, r.me || 0); U.uTr.value = r.tr; U.uPx.value = cam.aspect < 1 ? .2 : .5; for (const [m, s, o] of phones) m.position.x = s * U.uPx.value + o; U.uPhA.value = r.phA; U.uPhB.value = r.phB; U.uOff.value = r.off; U.uSt2.value = !tb && room2.visible ? Math.max(0, 1 - st.t / 48) : 0; if (!tb) room.lay(st.rm || {}); if (!tb && room.shaded !== U.uPx.value + '' + room1.visible) { room.shaded = U.uPx.value + '' + room1.visible; room.shade(); }
        U.uRW.value.set(.035 + 1.0 * w, .055 + 1.05 * w, .11 + 1.1 * w); U.uWh.value = w; U.uFk.value = .75 + w * 9; U.uSt.value = .02 + w * .5; U.uFog.value.set(.075 + .805 * w, .10 + .81 * w, .165 + .785 * w);
    }
    const turn = cur === 'last' && st.r ? st.r.turn : 0; if (turn) { cam.rotation.y += TURN() * turn; cam.rotation.x -= .09 * turn; }
    if (WV) WV.frame(st, cur);
    const zk = st.zoom || 0; if (zk) { tmp.set(3.1 * zk * Math.sin(st.yaw), 0, -3.1 * zk * Math.cos(st.yaw)); cam.position.add(tmp); } if (shop.visible) SHOP.tick(st.t);
    cam.fov = (cam.aspect < 1 ? (st.road ? LK.fov : 66) : 50) - (st.r && st.r.zm || 0); cam.clearViewOffset(); uiCam.clearViewOffset(); U.uPs.value = 620; cam.updateMatrixWorld(); if (zk) closeUp(zk); else if (st.gl) toMirror(st.gl); else if (st.win && home.visible) toWindow(st.win, st.door || 0); else if (st.door && home.visible) toWindow(st.door, 1);
    const cyc = (st.t % 3.4) / 1.5, a = cyc < 1 && !st.dead && cur !== 'yest' ? Math.sin(cyc * Math.PI) * (1 - (st.zoom || 0)) : 0; wipers[0].rotation.z = -0.03 - a * 1.75; wipers[1].rotation.z = -0.02 - a * 1.75;
    needles[0].rotation.z = 2.45 + 4.52 * (st.dead ? 0 : 0.1 + br * 0.2 + Math.sin(st.t * 7) * 0.002); needles[1].rotation.z = 2.45 + 4.52 * br * 0.29;
    cabin.position.y = H / 2 + bob * 160; thermo.m.position.y = 850 + bob * 160; thermo.m.visible = !st.dead || !!st.e; if (st.temp != null) thermo.set(st.temp); engine.visible = !!st.warn && (Math.sin(st.t * 5.5) > -.35 || st.t - st.warn > 9); engine.position.y = 948 + bob * 160; mirror.position.y = mirror.at + bob * 90; wheel.rotation.z = st.wh || 0; wheel.position.y = wheel.rim.position.y = 1180 + bob * 160; charm.rotation.z = Math.sin(st.t * 2.1) * 0.05 * (0.3 + br) + st.vx * 0.05 + Math.sin(st.t * 9) * 0.30 * sh + ro * .25;
    { // 가로등과의 거리로 빛 띠 자리(uLp 0 앞 → 1 내 뒤). 정차 중엔 그 자리에 머무름
        const lp = ((st.d % 40) + 14) % 40 / 40; U.uLp.value = Math.min(1, lp / .55); U.uLs.value = (st.road ? U.uLamp.value : 0) * (st.lm ? st.lm[Math.floor((st.d + 14) / 40) - Math.floor(st.d / 40)] : 1 - st.off) * Math.max(0, Math.sin(Math.PI * Math.min(1, lp / .55))) * .8; U.uAm.value.copy(U.uFog.value).multiplyScalar(e0 ? 0 : .55);
        const cold = st.road ? LK.cold : 0, cy = (st.t % 4.6) / 4.6, up = cy < .22 ? cy / .22 : Math.pow(1 - (cy - .22) / .78, 1.6); U.uBreath.value = e0 ? 0 : cold * up * .30; U.uDrop.value = e0 ? .35 : .55 + .35 * cold; }
    PU.uF.value = Math.floor(st.t * 24) % 97;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); const eye = turnHead(turn, st.pull || 0, bob * 160); const zz = 1 + .055 * Math.max(0, jo) + .02 * Math.min(1, Math.abs(ro)); if (!eye && (zz > 1.0002 || uiCam.zoom !== 1)) { uiCam.zoom = zz; uiCam.updateProjectionMatrix(); } renderer.render(cur === 'ice' && st.w.out ? WV.ui : ui, eye || uiCam); renderer.setRenderTarget(null); renderer.render(post, uiCam);
}
/* 엔딩 ③ 차 안: e = { fr 성에, pi 쌓인 눈, nt 어두워짐, calm 바람이 잠깐 멎음, cab 차 안 밝기 } */
const mix = (a, b, k) => a + (b - a) * k, tint = new Map();
function wreck(e, dim = 1) { // dim = 시동을 끈 뒤 계기판이 어두워짐
    ice.visible = !!e; U.uCa.value = 0; const cab = e ? e.cab : dim; U.uFr.value = e ? e.fr : 0; U.uPi.value = e ? e.pi : 0; U.uNi.value = e ? e.nt : 0; if (e) U.uNt.value = U.uNg.value = NT.lost * mix(1, .55, e.nt);
    for (const m of [...ui.children, ...mirror.children]) if (m.material && m.material.color && !wipers.includes(m)) { if (!tint.has(m)) tint.set(m, m.material.color.clone()); const b = tint.get(m), q = m.parent === mirror || m === dashItems.hotpack || m === dashItems.choco || m === dashItems.tangerine ? cab * mix(.55, 1, U.uCo.value) : cab; m.material.color.setRGB(b.r * q, b.g * mix(q, q / cab, .04), b.b * mix(q, q / cab, .10)); }
    if (!e) return; const D = [.085, .11, .175], C = [.05, .075, .15];
    U.uFog.value.set(...base.fog.map((v, i) => mix(mix(v, D[i], e.nt), C[i], e.calm))); U.uWh.value = mix(1, .0, e.calm); U.uFk.value = mix(4.2, 1.5, e.calm); U.uSt.value = mix(base.st, -.17, e.calm); U.uCa.value = e.calm;
    U.uLo.value.set(...base.lo.map((v, i) => mix(v, [.10, .15, .28][i], e.calm))); U.uHi.value.set(...base.hi.map((v, i) => mix(v, [.012, .022, .07][i], e.calm)));
}
/* 3D 속 물건의 화면 자리(누르는 곳을 얹기 위해): 표지판 칸 0~2, 편의점 물건 */
function spotOf(k) {
    const at = (o, x, y, z) => { tmp.set(x, y, z); o.localToWorld(tmp); tmp.project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; };
    if (k === 'door') { const a = uiAt(onDoor(-755, 870)), b = uiAt(onDoor(-385, 1002)); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }; }
    scene.updateMatrixWorld();
    if (typeof k === 'number') { const a = at(gate, -7.5 + k * 5, 8.5, 0.1), b = at(gate, -2.5 + k * 5, 5.1, 0.1); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }; }
    if (k === 'shut') { const a = at(shut, -2.3, 4.5, .1), b = at(shut, 2.1, 1.7, .1); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }; } // 셔터 두드리기
    if (k === 'front') { const a = at(home, 1.2, 2.6, .1), b = at(home, 3.6, .1, .1); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }; }
    if (k[0] === '@') { const one = room1.visible, [x, y, z, w, h] = { '@mit': one ? [-.18, .49, -1.30, .66, .12] : [-.55, .49, -1.40, .40, .12], '@ramen': one ? [.45, .56, -1.45, .32, .20] : [0, .52, -1.44, .66, .12], '@call': one ? [.63, .478, -1.25, .13, .10] : [U.uPx.value, .478, -1.23, .13, .10], '@still': [.86, 1.06, -2.9, 1.1, .5], '@breath': [.10, 1.18, -2.9, .34, .34] }[k], a = at(room, x - w / 2, y + h / 2, z), b = at(room, x + w / 2, y - h / 2, z), W = Math.max(b[0] - a[0], 44), H = Math.max(b[1] - a[1], 44); return { x: Math.max(8, Math.min(innerWidth - W - 8, (a[0] + b[0] - W) / 2)), y: (a[1] + b[1] - H) / 2, w: W, h: H }; } // 그의 방 물건
    const c = SHOP.SPOT[k], a = at(shop, c[0] - c[3] / 2, c[1] + c[4] / 2, c[2]), b = at(shop, c[0] + c[3] / 2, c[1] - c[4] / 2, c[2]); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] };
}
/* 그래픽 프로그램을 화면을 세우지 않고 미리 준비: 한꺼번에 맡겨 두고(다른 일꾼이 만듦) 다 됐는지만 가끔 물어봄.
   three r128은 맡기자마자 결과를 물어봐서 멈추므로, 그 질문만 막아 두고 넘어감(나중에 그릴 때 다시 물어봄) */
const warm = async () => {
    const gl = renderer.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'), all = [], seen = new Set(), stop = {}, real = gl.getProgramParameter, cam0 = new T.PerspectiveCamera(), s = new T.Scene(); renderer.debug.checkShaderErrors = false;
    for (const g of [scene, ui, post]) g.traverse(o => { if (o.material && o.geometry) all.push(o); }); { const m = new T.Mesh(room.children.find(o => o.geometry).geometry, room.depthMat); all.push(m); }
    let t0 = performance.now(); const breathe = async () => { if (performance.now() - t0 > 10) { await new Promise(ok => setTimeout(ok)); t0 = performance.now(); } };
    const put = o => { const c = o.clone(false); c.visible = true; c.frustumCulled = false; s.add(c); return c; };
    if (ext) { // 한꺼번에 맡기고 기다림
        for (const o of all) { if (seen.has(o.material)) continue; seen.add(o.material); const c = put(o); gl.getProgramParameter = function (p, k) { if (k === gl.ACTIVE_UNIFORMS) throw stop; return real.call(gl, p, k); }; try { renderer.compile(s, cam0); } catch (e) { if (e !== stop) throw e; } finally { delete gl.getProgramParameter; } s.remove(c); await breathe(); }
        const end = performance.now() + 30000; while (renderer.info.programs.some(p => !gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)) && performance.now() < end) await new Promise(ok => setTimeout(ok, 40));
    }
    const tg = new T.WebGLRenderTarget(4, 4); for (const o of all) { const c = put(o); renderer.setRenderTarget(tg); renderer.render(s, cam0); renderer.setRenderTarget(null); s.remove(c); await breathe(); } tg.dispose(); // 아주 작게 한 번씩 그려 모양·그림도 미리 올림(장면 옮길 때 안 멈추게)
};
/* 계산대로 다가가 보기: 창밖과 차 안을 같은 자리·같은 배율로 당김(k 0~1). 핫팩부터 문까지는 늘 다 보이게 */
function closeUp(k) {
    scene.updateMatrixWorld(); const at = (x, y) => { tmp.set(x, y, -.9); shop.localToWorld(tmp); tmp.project(cam); return [(tmp.x + 1) / 2, (1 - tmp.y) / 2]; }, a = at(-1.0, 1.5), b = at(3.05, 1.5), z = 1 + (Math.max(1, Math.min(2.5, .92 / (b[0] - a[0]))) - 1) * k, w = innerWidth, h = innerHeight, s = 1 / z, c = at(1.02, 1.42);
    const x = Math.min(1 - s, Math.max(0, mix(.5, c[0], k) - s / 2)), y = Math.min(1 - s, Math.max(0, mix(.5, c[1], k) - s / 2)); for (const q of [cam, uiCam]) q.setViewOffset(w, h, x * w, y * h, w * s, h * s); U.uPs.value = 620 * z; return z;
}
/* 룸미러로 시선이 감(k 0~1): 창밖과 차 안을 같은 자리·같은 배율로 당김 */
function toMirror(k) {
    const w = innerWidth, h = innerHeight, C = cover, mw = 268 * mirror.scale.x * C.s, z = 1 + (Math.min(3.4, Math.max(1.3, .6 * w / mw)) - 1) * k, s = 1 / z, px = (C.x + mirror.position.x * C.s) / w, py = (C.y + mirror.position.y * C.s) / h;
    const x = Math.min(1 - s, Math.max(0, mix(.5, px, k) - s / 2)), y = Math.min(1 - s, Math.max(0, mix(.5, py, k) - s * mix(.5, .42, k))); for (const q of [cam, uiCam]) q.setViewOffset(w, h, x * w, y * h, w * s, h * s); U.uPs.value = 620 * z;
}
/* 마지막 길 끝: 시동을 끄고 촛불 켠 창을 올려다봄(k 0~1) */
function toWindow(k, door) { // door 0 = 창 → 1 = 현관
    const n = door || 0, W = homeA.visible ? WIN.a : WIN.b, x = mix(W[0], 1.6, n), y = mix(W[1], 2.6, n), w = innerWidth, h = innerHeight; scene.updateMatrixWorld(); tmp.set(x, y, .1); home.localToWorld(tmp); tmp.project(cam); const z = 1 + mix(homeA.visible ? 3.3 : 1.7, 1.3, n) * k, s = 1 / z;
    const ox = Math.min(1 - s, Math.max(0, mix(.5, (tmp.x + 1) / 2, k) - s / 2)), oy = Math.min(1 - s, Math.max(0, mix(.5, (1 - tmp.y) / 2, k) - s / 2)); for (const q of [cam, uiCam]) q.setViewOffset(w, h, ox * w, oy * h, w * s, h * s); U.uPs.value = 620 * z;
}
/* 고개를 돌리면 폰도 오른쪽으로 비켜남(px) */
const phoneDx = k => k > 0 ? uiAt(new T.Vector3(1378, 796, 0))[0] - (cover.x + 1378 * cover.s) : 0;
window.LRLook = { warm, phoneDx, setScene, enter, prep, fall: FALL, frame, wreck, spotOf, drawSign, paper, BANKS, takeItem: k => { if (items[k]) { items[k].visible = false; dashItems[k].visible = true; } }, SCENES, renderer, resize };
})();

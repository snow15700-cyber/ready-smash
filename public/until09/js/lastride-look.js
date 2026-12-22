/* ❄️ 마지막 퇴근길 — 화면 시안 '강 다리 21:30' (docs/dev/commute/lastride.md 12-4)
   /until09/lastride-look.html?look=oil|film|crayon  &t=초(그 시각에서 멈춤) &pick=1~3 &ui=0 &q=0.7(해상도)
   바깥(3D)을 작은 그림판에 그린 뒤, 붓질/크레파스를 '한 번에' 입힌다. 차 안은 미리 그려 둔 그림 한 장. */
(() => {
'use strict';
const Q = new URLSearchParams(location.search), $ = i => document.getElementById(i);
const T = THREE, W = 1920, H = 1080;
let look = ['oil', 'film', 'crayon'].includes(Q.get('look')) ? Q.get('look') : 'oil';
const FREEZE = Q.has('t') ? +Q.get('t') : null;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
if (Q.get('ui') === '0') document.body.classList.add('noui');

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
/* 붓자국 지도: 칸마다 '내 붓자국의 한가운데까지 거리'(r·g)와 붓털 높이(b) → 색을 가운데서 가져오면 진짜 붓질이 됨 */
function strokeTex(n) {
    const d = new Uint8Array(n * n * 4), R = 64;
    for (let k = 0; k < 5200; k++) {
        const cx = rnd() * n, cy = rnd() * n, L = 20 + rnd() * 34, w = 5 + rnd() * 8;
        const an = Math.sin(cx / n * 6.28) * 0.5 + Math.cos(cy / n * 6.28) * 0.4 + (rnd() - 0.5) * 0.9, c = Math.cos(an), s = Math.sin(an);
        const br = Array.from({ length: 28 }, () => rnd()), e = 1 + rnd() * 0.6;
        for (let y = -L | 0; y <= L; y++) for (let x = -L | 0; x <= L; x++) {
            const u = (x * c + y * s) / L, v = (-x * s + y * c) / w;
            if (Math.abs(v) > 1 || u * u * u * u + v * v > 0.7 + 0.3 * br[((v + 1) * 13) | 0] * e) continue;
            const i = ((((cy + y) % n + n) % n | 0) * n + (((cx + x) % n + n) % n | 0)) * 4;
            d[i] = 128 - x / R * 127; d[i + 1] = 128 - y / R * 127;
            d[i + 2] = 90 + br[((v + 1) * 13) | 0] * 110 + (1 - v * v) * 40; d[i + 3] = 255;
        }
    }
    return tile(d, n, T.NearestFilter);
}
const NOISE = noiseTex(256), STROKE = strokeTex(1024);

/* ───────── 바깥 세상 ───────── */
const U = { uT: { value: 0 }, uD: { value: 0 }, uX: { value: 0 }, uOff: { value: 0 }, uRed: { value: 0 }, uRedZ: { value: -400 }, uBlink: { value: 0 }, uN: { value: NOISE }, uAsp: { value: 16 / 9 } };
const LIB = `
uniform float uT,uD,uX,uOff,uRed,uRedZ,uBlink; uniform sampler2D uN;
const vec3 FOG=vec3(.235,.285,.385), AMB=vec3(1.,.66,.32);
float h1(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 fogIt(vec3 c,vec3 w,float k){float d=length(w-cameraPosition);return mix(c,FOG+vec3(.10,.055,.01)*exp(-abs(w.x)*.02),1.-exp(-pow(d*k,1.35)));}
float lamps(vec3 w){float z=mod(w.z-uD+20.,40.)-20.;vec2 a=vec2(abs(w.x)-8.2,w.y-7.6);return 1./(1.+(dot(a,a)+z*z)*.055);}
float beam(vec3 w){float d=-w.z;float l=(w.x-uX)/(1.6+max(d,0.)*.17);return smoothstep(2.,9.,d)*exp(-d*.038)*exp(-l*l*1.5);}
vec3 lightAt(vec3 w){return AMB*lamps(w)*1.7+vec3(1.,.86,.62)*beam(w)*1.25+vec3(1.,.13,.05)*uRed*.75/(1.+pow(distance(w,vec3(0.,6.,uRedZ)),2.)*.012);}
`;
const mat = (vs, fs, o = {}) => new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: LIB + vs, fragmentShader: LIB + fs, side: T.DoubleSide }, o));

/* 도형을 하나로 합치는 작은 도구 (그리기 횟수 줄이기) */
class Bag {
    constructor() { this.p = []; this.n = []; this.c = []; }
    add(geo, m, col, glow = 0) {
        const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m);
        g.computeVertexNormals();
        this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
        const c = new T.Color(col); for (let i = 0; i < g.attributes.position.count; i++) this.c.push(c.r, c.g, c.b, glow);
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
`varying vec4 vC;varying vec3 vW,vN;void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 float sn=smoothstep(.45,.75,n.y+(texture2D(uN,vec2(vW.x,vW.z-uD)*.13).r-.5)*.4);
 vec3 a=mix(vC.rgb,vec3(.74,.80,.90),sn*step(vC.a,.5));
 vec3 c=a*(vec3(.24,.30,.44)*(.65+.45*n.y)+lightAt(vW)*(.55+.45*max(0.,max(n.y,n.z))));
 float g=vC.a;if(g>2.5)c=mix(vC.rgb*.12,vec3(1.35,.22,.12),uRed);else if(g>1.5)c=mix(vC.rgb*.25,vec3(1.4,.62,.12),uBlink);else if(g>.5)c=vC.rgb*1.35;
 gl_FragColor=vec4(fogIt(c,vW,g>.5?.0021:.0042),1.);}`);

// 하늘 + 다가오는 하얀 벽
const sky = new T.Mesh(new T.PlaneGeometry(5200, 2200), mat(`varying vec2 vP;void main(){vP=position.xy/900.;gl_Position=projectionMatrix*viewMatrix*vec4(position.xy+vec2(cameraPosition.x,0.),-900.,1.);}`,
`varying vec2 vP;float f(vec2 p){return texture2D(uN,p).r;}
void main(){vec2 p=vP;float t=uT*.0016;
 vec3 c=mix(vec3(.075,.11,.21),vec3(.018,.03,.08),smoothstep(.2,.5,p.y));
 float st=step(.9985,h1(floor(p*420.)))*smoothstep(.5,.7,p.y);c+=st*.35;
 vec2 w=vec2(f(p*vec2(.35,.5)+t),texture2D(uN,p*.45-t*.7).g)-.5;
 float big=f(vec2(p.x*.16+.31+t*.5,.2)),mid=f(p*vec2(.55,.7)+w*.35+vec2(t,t*2.)),det=texture2D(uN,p*vec2(1.5,1.9)+w*.5+vec2(0.,t*4.)).g;
 float top=.135+big*.09+(mid-.5)*.15+(det-.5)*.05+.05*smoothstep(-.5,.5,p.x);
 float b=smoothstep(top+.012,top-.045,p.y);
 float rim=smoothstep(top-.11,top,p.y);
 float sh=clamp(mid*.8+det*.45-.12,0.,1.);
 vec3 wall=mix(vec3(.21,.27,.40),vec3(.70,.77,.87),smoothstep(.2,.75,sh)*(.45+.55*rim));
 wall=mix(wall,vec3(.90,.92,.95),rim*rim*smoothstep(.35,.7,sh)*.75);
 float cur=texture2D(uN,vec2(p.x*1.6+w.x*.2,p.y*.10+t*6.)).b;                         // 벽 아래로 쏟아지는 눈 장막
 wall=mix(wall,vec3(.42,.49,.61)*(.75+.5*cur),smoothstep(.13,.01,p.y)*.8);
 c=mix(c,wall,b);c+=vec3(.05,.07,.10)*smoothstep(top+.16,top,p.y)*(1.-b);
 c=mix(c,FOG*1.08+vec3(.13,.07,.01)*exp(-abs(p.x)*1.3),smoothstep(.10,-.01,p.y)*.9);
 gl_FragColor=vec4(c,1.);}`, { depthWrite: false, depthTest: false }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

// 얼어 가는 강
const WY = -13;
const river = new T.Mesh(new T.PlaneGeometry(2600, 1000).rotateX(-Math.PI / 2).translate(0, WY, -480), mat(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`varying vec3 vW;void main(){vec2 q=vec2(vW.x,vW.z-uD);
 float n=texture2D(uN,q*.006).r,m=texture2D(uN,q*.021).g,e=abs(texture2D(uN,q*.013).b-.5);
 vec3 c=mix(vec3(.035,.06,.12),vec3(.12,.17,.27),texture2D(uN,vec2(q.x*.02,q.y*.09)).r);
 float ice=smoothstep(.42,.52,n*.65+m*.35);c=mix(c,vec3(.44,.53,.66)*(.7+.5*m),ice);c*=1.-.5*smoothstep(.02,.0,e)*ice;
 gl_FragColor=vec4(fogIt(c,vW,.0034),1.);}`, { depthWrite: false }));
river.renderOrder = -9; river.frustumCulled = false; scene.add(river);

// 강가 아파트 (한 묶음, 640m마다 되풀이). 불이 하나씩 꺼짐
{
    const P = [], N = [], B = [];
    const LOOP = 640;
    const list = [];
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) list.push([s * (62 + rnd() * 26 + (i % 3) * 34), -i * 32 - rnd() * 12, 13 + rnd() * 7, 30 + rnd() * 34 - (i % 3 ? 0 : 12), 22 + rnd() * 16]);
    list.forEach(([x, z, w, h, d], id) => {
        for (let k = 0; k < 2; k++) {
            const g = new T.BoxGeometry(w, h, d).toNonIndexed(), a = g.attributes, zz = z - k * LOOP;
            for (let i = 0; i < a.position.count; i++) {
                const px = a.position.getX(i), py = a.position.getY(i), pz = a.position.getZ(i), nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i);
                P.push(px + x, py + h / 2 + WY + 1.5, pz + zz); N.push(nx, ny, nz);
                B.push(Math.abs(nx) > 0.5 ? pz + d / 2 : px + w / 2, py + h / 2, id * 7.13 + Math.abs(nx) * 3, h);
            }
        }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(B, 4));
    const vs = r => `attribute vec4 aB;varying vec4 vB;varying vec3 vW,vN;void main(){vB=aB;vN=normal;vec3 p=position;p.z+=mod(uD,640.);${r ? 'p.y=2.*' + WY.toFixed(1) + '-p.y;' : ''}vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
    const win = `vec2 cell=vec2(3.1,2.9);vec2 q=vB.xy/cell,id=floor(q),f=fract(q);vec2 aa=fwidth(q);float far=clamp(max(aa.x,aa.y)*1.6-.25,0.,1.);
 float r=h1(id+vB.z*17.),on=step(.30,r)*step(uOff,h1(id*1.7+vB.z*5.+3.));float edge=step(vB.y,vB.w-3.);
 vec3 wc=mix(vec3(1.,.66,.30),vec3(1.,.84,.58),h1(id+9.+vB.z));if(h1(id+4.+vB.z)>.86)wc=vec3(.66,.82,1.);`;
    const m1 = new T.Mesh(g, mat(vs(0), `varying vec4 vB;varying vec3 vW,vN;void main(){${win}
 float bx=smoothstep(.16-aa.x,.16+aa.x,f.x)*smoothstep(.86+aa.x,.86-aa.x,f.x),by=smoothstep(.34-aa.y,.34+aa.y,f.y)*smoothstep(.88+aa.y,.88-aa.y,f.y);float w=bx*by;
 float mull=smoothstep(.02,.05+aa.x,abs(f.x-.51));
 float slab=smoothstep(.12+aa.y,.05,f.y)*(1.-far);
 vec3 a=mix(vec3(.105,.13,.20),vec3(.15,.18,.26),abs(vN.x))*(.8+.4*h1(vec2(vB.z,1.)))+vec3(.02,.035,.06)*(vB.y/vB.w);
 a=mix(a,vec3(.40,.47,.60),slab*.75);a=mix(a,vec3(.045,.06,.10),w*(1.-far*.6));
 vec3 lit=wc*(.75+.5*r)*(.72+.28*f.y)*mull;a=mix(a,lit*1.15,edge*on*mix(w,.30,far));
 if(vN.y>.5)a=vec3(.52,.60,.74);
 gl_FragColor=vec4(fogIt(a,vW,.0034),1.);}`)); m1.frustumCulled = false; scene.add(m1);
    const m2 = new T.Mesh(g, mat(vs(1), `varying vec4 vB;varying vec3 vW,vN;void main(){if(vN.y>.5)discard;${win}
 float n=texture2D(uN,vec2(vW.x*.03,(vW.z-uD)*.01+vW.y*.05+uT*.02)).g;
 gl_FragColor=vec4(wc*edge*on*smoothstep(.1,.5,f.x)*smoothstep(.95,.6,f.x)*.42*smoothstep(.3,.65,n)*exp(-length(vW-cameraPosition)*.004),1.);}`,
        { transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false })); m2.renderOrder = -8; m2.frustumCulled = false; scene.add(m2);
}

// 도로
const road = new T.Mesh(new T.PlaneGeometry(21, 640, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -300), mat(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`varying vec3 vW;void main(){vec2 q=vec2(vW.x,vW.z-uD);float far=smoothstep(30.,130.,-vW.z);
 float n=texture2D(uN,q*vec2(.09,.025)).r,m=texture2D(uN,q*vec2(.35,.12)).g,k=texture2D(uN,q*.021).b;
 float l=abs(mod(q.x+8.,4.)-2.);                                   // 차선 한가운데 0, 바퀴 자국은 0.8 근처
 float track=smoothstep(.55,.12,abs(l-.85)+(m-.5)*.28);
 float cover=clamp(.80-track*.75+(n-.5)*.9+smoothstep(7.4,8.6,abs(q.x))*.8,0.,1.);
 vec3 asp=vec3(.050,.062,.092)*(.8+.5*m),snow=vec3(.43,.50,.64)*(.80+.34*m);
 float line=smoothstep(.10,.05,abs(mod(q.x+8.,4.)-0.)-.0)*step(abs(q.x),7.)*step(fract(q.y/9.),.5);
 line=max(line,smoothstep(.10,.05,abs(abs(mod(q.x+6.,4.)-2.)-2.))*step(abs(q.x),6.5)*step(fract(q.y/9.),.5));
 vec3 a=mix(asp,snow,cover);a=mix(a,vec3(.80,.80,.78),line*.35*(1.-cover*.7));
 vec3 L=vec3(.26,.32,.46)+lightAt(vW);vec3 c=a*L;
 float wet=(1.-cover);                                              // 언 길에 비친 빛
 float lx=exp(-pow(abs(abs(vW.x)-6.6)*.55,2.));float lz=.55+.45*cos((vW.z-uD)*.157);
 c+=AMB*lx*lz*.30*(wet*.9+.12)*smoothstep(-4.,-40.,vW.z);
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
            for (let z = 20; z < 160; z += 40) { b.box(0.17, 8, 0.17, s * 9.5, 4, o - z, S1); b.box(1.7, 0.12, 0.2, s * 8.7, 7.9, o - z, S1, 0, -s * 0.14); b.box(0.8, 0.09, 0.3, s * 8.1, 7.75, o - z, 0xffc27a, 1); }
            const top = v(s * 4.6, 46, o - 80);
            b.rod(v(s * 11.6, -14, o - 80), v(s * 10.4, 16, o - 80), 1.15, S2); b.rod(v(s * 10.4, 16, o - 80), top, 0.95, S2);
            for (let i = 1; i <= 7; i++) for (const e of [-1, 1]) b.rod(v(s * (4.9 + (7 - i) * 0.28), 44 - (7 - i) * 2.6, o - 80), v(s * 10.1, 0.6, o - 80 + e * i * 10.6), 0.09, 0x6b7a96);
        }
        b.box(20.5, 1.7, 1.7, 0, 15.6, o - 80, S2); b.box(9.4, 1.6, 1.6, 0, 45.5, o - 80, S2); b.box(0.5, 0.5, 0.5, 0, 47, o - 80, 0xff4433, 1);
    }
    return b.mesh(solid);
})();
// 신호등(빨간불에서만 앞에 섬)
const signal = (() => { const b = new Bag(); b.box(0.26, 7, 0.26, 9.1, 3.5, 0, 0x2b3448); b.box(9.4, 0.18, 0.18, 4.6, 6.7, 0, 0x2b3448); b.box(2.5, 0.85, 0.3, 0, 6.5, 0.05, 0x0e1016);
    const c = (x, col, g) => b.add(new T.CircleGeometry(0.31, 18), new T.Matrix4().makeTranslation(x, 6.5, 0.24), col, g); c(-0.78, 0xff3020, 3); c(0, 0x3a2f12, 0.4); c(0.78, 0x123a26, 0.4); return b.mesh(solid); })();
// 차: 옆모습을 둥글게 뽑아낸 세단 (멈춘 차 2대는 비스듬히 + 비상등)
function car(col, haz) {
    const b = new Bag(), sh = (pts) => { const s = new T.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new T.Vector2(...p))); s.closePath(); return s; };
    const ex = (s, w, bev, x = 0) => { const g = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 14 }); g.rotateY(-Math.PI / 2); g.translate(x + w / 2 - bev, 0, 0); return g; };
    b.add(ex(sh([[-2.2, .42], [-2.25, .8], [-2.1, 1.0], [-1.2, 1.05], [0.9, 1.02], [2.05, .86], [2.2, .6], [2.15, .34], [0, .3], [-2.1, .32]]), 1.76, 0.12), null, col);
    b.add(ex(sh([[-1.75, 1.0], [-1.2, 1.4], [-.5, 1.5], [.25, 1.42], [1.05, 1.0], [0, .95], [-1.6, .96]]), 1.42, 0.13), null, col);
    b.add(new T.PlaneGeometry(1.16, .42), new T.Matrix4().makeRotationX(-0.88).setPosition(0, 1.22, 1.56), 0x0b0f18, 0.6 * 0 + 0.51 - 0.01);
    for (const s of [-1, 1]) {
        for (const z of [-1.4, 1.4]) b.add(new T.CylinderGeometry(.33, .33, .22, 16), new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * .78, .33, z), 0x0b0c10, 0.5);
        b.box(.42, .13, .06, s * .6, .8, 2.24, haz ? 0xff8a20 : 0xff2a18, haz ? 2 : 1);
    }
    b.box(.46, .13, .05, 0, .58, 2.27, 0x9aa3b4, 0.5);
    return b.mesh(solid);
}
const cars = [{ m: car(0x7f8794, 1), x: 2, d: 150, r: 0.16, v: 0 }, { m: car(0x35507a, 1), x: -6, d: 245, r: -0.3, v: 0 }, { m: car(0x6e2a2c, 0), x: 6, d: 62, r: 0, v: 11 }];

// 번짐 빛 (가로등·미등·신호) — 점 묶음 한 번
const GL = 44, gPos = new Float32Array(GL * 3), gCol = new Float32Array(GL * 4), glow = (() => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(gPos, 3)); g.setAttribute('aC', new T.BufferAttribute(gCol, 4));
    const p = new T.Points(g, mat(`attribute vec4 aC;varying vec3 vC;void main(){vC=aC.rgb;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(260.,aC.a*620./max(1.,-v.z));vC*=exp(v.z*.003);}`,
        `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-r);gl_FragColor=vec4(vC*(a*a*a*.7+smoothstep(.16,.05,r)*.8),1.);}`, { transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    p.frustumCulled = false; p.renderOrder = 5; scene.add(p); return p;
})();
let gi = 0; const spot = (x, y, z, r, g, b, s) => { if (gi >= GL) return; gPos.set([x, y, z], gi * 3); gCol.set([r, g, b, s], gi * 4); gi++; };

// 눈: 달리는 만큼 길게 늘어나는 눈송이 (움직임은 그래픽 칩이 계산)
U.uV = { value: 12 };
{
    const n = 2600, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = rnd(); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const o = new T.Mesh(g, mat(`uniform float uV,uAsp;attribute vec4 aS;varying vec2 vU;varying vec4 vC;void main(){vU=position.xy;
 vec3 b=vec3(46.,20.,78.);float sp=.7+aS.w;vec3 p=aS.xyz*b;p.y-=uT*2.1*sp;p.z+=uD*1.+uT*3.;p.x+=uT*1.3*sp+sin(uT*.7+aS.w*40.)*.5;p=mod(p,b)-vec3(23.,2.,78.);p.x+=cameraPosition.x;
 vec3 d=vec3(-1.3,2.1*sp,-(uV+3.))*.022;vec4 A=projectionMatrix*viewMatrix*vec4(p,1.),B=projectionMatrix*viewMatrix*vec4(p+d,1.);
 vec2 a=A.xy/A.w,e=B.xy/B.w,dir=(e-a)*vec2(uAsp,1.);float L=length(dir);dir=L>1e-5?dir/L:vec2(0.,1.);float r=(.028+.03*aS.w)/A.w*2.;vec2 nn=vec2(-dir.y,dir.x);
 vec2 q=a*vec2(uAsp,1.)+dir*(position.y*(L+2.*r)-r)+nn*position.x*r;gl_Position=A.w<1.6||B.w<1.?vec4(2.,2.,2.,1.):vec4(q/vec2(uAsp,1.),A.z/A.w,1.);
 vec3 li=vec3(.40,.47,.60)+lightAt(p)*1.1;vC=vec4(li,min(1.,r*620.)*smoothstep(78.,40.,-p.z)*.8*mix(1.,.6,step(.06,L)));}`,
        `varying vec2 vU;varying vec4 vC;void main(){float a=smoothstep(1.,.2,abs(vU.x))*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y);gl_FragColor=vec4(vC.rgb,a*vC.a);}`, { transparent: true, depthWrite: false }));
    o.frustumCulled = false; o.renderOrder = 6; scene.add(o);
}

/* ───────── 차 안: 1920×1080 그림 한 장 ───────── */
const inCv = document.createElement('canvas'); inCv.width = W; inCv.height = H;
(function paintCabin() {
    const g = inCv.getContext('2d'), P = s => new Path2D(s);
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
    g.lineWidth = 9; g.strokeStyle = '#0b0a0b'; g.stroke(glass); g.stroke(side); g.lineWidth = 2; g.strokeStyle = 'rgba(150,175,215,.28)'; g.stroke(glass);
    // 왼쪽 거울
    g.save(); g.fillStyle = '#121318'; g.beginPath(); g.roundRect(-40, 560, 232, 142, 46); g.fill(); g.fillStyle = lin(0, 575, 0, 690, [0, '#1c2740'], [0.55, '#5c6d8c'], [0.6, '#8795ad'], [1, '#4d5a74']); g.beginPath(); g.roundRect(-30, 574, 208, 114, 36); g.fill();
    g.fillStyle = rad(70, 634, 0, 40, [0, 'rgba(255,190,110,.8)'], [1, 'rgba(255,190,110,0)']); g.fillRect(20, 594, 100, 80); g.restore();
    // 룸미러
    g.fillStyle = '#0e0d0e'; g.fillRect(1118, 0, 22, 70); g.beginPath(); g.roundRect(985, 44, 290, 92, 34); g.fill();
    g.fillStyle = lin(0, 54, 0, 126, [0, '#141a2a'], [0.5, '#3b4560'], [0.56, '#8a6a4c'], [1, '#2a2d3a']); g.beginPath(); g.roundRect(996, 54, 268, 72, 26); g.fill();
    for (let i = 0; i < 9; i++) { const x = 1020 + rnd() * 220; g.fillStyle = rad(x, 92, 0, 7, [0, 'rgba(255,205,140,.85)'], [1, 'rgba(255,205,140,0)']); g.fillRect(x - 8, 84, 16, 16); }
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
    g.fillStyle = '#ffb469'; g.font = '700 22px Pretendard, sans-serif'; g.shadowColor = '#ff8a2a'; g.shadowBlur = 10; g.fillText('-31°', 653, 850); g.font = '600 15px Pretendard, sans-serif'; g.fillText('바깥', 653, 826); g.shadowBlur = 0;
    // 송풍구 + 라디오
    const vent = (x, y, w, h) => { g.fillStyle = '#0b0909'; g.beginPath(); g.roundRect(x, y, w, h, 16); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,196,140,.2)'; g.stroke(); for (let i = 1; i < 5; i++) { g.fillStyle = lin(0, y + h * i / 5 - 5, 0, y + h * i / 5 + 5, [0, '#4a3c33'], [1, '#17110f']); g.fillRect(x + 12, y + h * i / 5 - 4, w - 24, 7); } };
    vent(1076, 962, 150, 80); vent(296, 842, 104, 78); vent(1660, 872, 170, 80);
    g.fillStyle = '#120c08'; g.beginPath(); g.roundRect(1000, 860, 226, 70, 12); g.fill(); g.strokeStyle = 'rgba(255,180,110,.3)'; g.stroke();
    g.fillStyle = '#ffa04a'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 16; g.font = '700 34px Pretendard, sans-serif'; g.fillText('FM 91.9', 1113, 897); g.shadowBlur = 0;
    // 핸들: 닳은 가죽, 위쪽에 푸른 빛·아래쪽에 계기판 빛
    g.save(); g.translate(653, 1168); g.lineCap = 'round';
    g.lineWidth = 58; g.strokeStyle = '#080707'; g.beginPath(); g.arc(0, 6, 372, 0, 7); g.stroke();
    g.lineWidth = 48; g.strokeStyle = lin(0, -400, 0, -200, [0, '#423a38'], [0.5, '#2a2321'], [1, '#191412']); g.beginPath(); g.arc(0, 0, 372, 0, 7); g.stroke();
    g.lineWidth = 5; g.strokeStyle = 'rgba(164,188,228,.45)'; g.beginPath(); g.arc(0, 0, 389, -2.35, -0.95); g.stroke();
    g.lineWidth = 5; g.strokeStyle = 'rgba(255,160,80,.38)'; g.beginPath(); g.arc(0, 0, 350, -2.2, -0.9); g.stroke();
    for (let i = 0; i < 70; i++) { const a = -2.7 + i * 0.034; g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(Math.cos(a) * 356, Math.sin(a) * 356); g.lineTo(Math.cos(a + 0.012) * 366, Math.sin(a + 0.012) * 366); g.stroke(); }
    g.fillStyle = lin(0, -170, 0, 0, [0, '#332a27'], [1, '#141010']); g.beginPath(); g.roundRect(-150, -178, 300, 220, 70); g.fill(); g.fillRect(-340, -120, 680, 58); g.restore();
    // 조수석: 접어 둔 빨간 목도리 (엄마가 묻는 그 목도리)
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const y = 1082 - i * 17; g.lineWidth = 34; g.strokeStyle = ['#2c100f', '#3d1614', '#4b1b18', '#5a221c', '#6b2b22'][i]; g.beginPath(); g.moveTo(1590 + i * 9, y); g.bezierCurveTo(1690, y - 26, 1780, y + 8, 1900 - i * 6, y - 14); g.stroke(); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,190,150,.2)'; for (let i = 0; i < 34; i++) { const x = 1622 + i * 8; g.beginPath(); g.moveTo(x, 996 + Math.sin(i / 6) * 6); g.lineTo(x + 4, 1024 + Math.sin(i / 6) * 6); g.stroke(); } g.restore();
    // 거치대
    g.fillStyle = '#0a0909'; g.beginPath(); g.roundRect(1330, 1010, 96, 90, 18); g.fill();
    // 온기: 계기판과 히터의 주황, 폰의 푸른빛
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = rad(700, 1000, 60, 620, [0, 'rgba(255,140,60,.20)'], [1, 'rgba(255,140,60,0)']); g.fillRect(0, 700, W, 380);
    g.fillStyle = rad(1378, 820, 120, 360, [0, 'rgba(120,155,235,.22)'], [1, 'rgba(120,155,235,0)']); g.fillRect(1000, 600, 800, 480); g.globalCompositeOperation = 'source-over';
})();
const inTex = new T.CanvasTexture(inCv); inTex.minFilter = T.LinearFilter; inTex.generateMipmaps = false;
const ui = new T.Scene(), uiCam = new T.OrthographicCamera(0, W, 0, H, -10, 10); // y 아래로
const flat = (tex, w, h) => { const g = new T.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); return new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide })); };
const bar = (w, h, col) => { const g = new T.PlaneGeometry(w, h).translate(w / 2, 0, 0); return new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide })); };
const wipers = [[620, 742, 560], [1290, 726, 540]].map(([x, y, l]) => { const m = bar(l, 11, 0x07080b); m.position.set(x, y, 0); m.renderOrder = 1; ui.add(m); return m; });
const cabin = flat(inTex, W, H); cabin.position.set(W / 2, H / 2, 0); cabin.renderOrder = 2; ui.add(cabin);
const needles = [[540, 900], [766, 900]].map(([x, y]) => { const m = bar(78, 4.5, 0xff7a3a); m.position.set(x, y, 0); m.renderOrder = 3; ui.add(m); return m; });
// 룸미러에 걸린 벙어리장갑 한 켤레 (둘의 흔적)
const charm = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#d9c9ae'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 0); g.lineTo(46, 128); g.moveTo(64, 0); g.lineTo(84, 146); g.stroke();
    const mit = (x, y, a, col, hi) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.roundRect(-19, 14, 38, 50, 19); g.fill(); g.beginPath(); g.ellipse(21, 34, 9, 15, 0.5, 0, 7); g.fill(); g.fillStyle = '#efe3cf'; g.beginPath(); g.roundRect(-20, 0, 40, 18, 7); g.fill(); g.fillStyle = hi; for (let i = 0; i < 3; i++) g.fillRect(-13 + i * 10, 33, 5, 5); g.restore(); };
    mit(44, 124, 0.12, '#b8402f', '#f0d9b8'); mit(86, 142, -0.1, '#37567e', '#f0d9b8');
    const t = new T.CanvasTexture(c), m = flat(t, 96, 192); m.geometry.translate(0, 96, 0); m.position.set(1130, 128, 0); m.renderOrder = 4; ui.add(m); return m;
})();

/* ───────── 그림체 입히기 (화면 한 번) ───────── */
let rt, rw, rh, cover = { s: 1, x: 0, y: 0 };
const PU = { tD: { value: null }, tS: { value: STROKE }, tN: { value: NOISE }, tI: { value: inTex }, uRes: { value: new T.Vector2() }, uF: { value: 0 }, uCov: { value: new T.Vector4() } };
const POST = {
    oil: `vec2 j=out_*vec2(h(uF),h(uF+7.))*1024.;
 vec4 a=texture2D(tS,(p*.62+j)/1024.);vec3 A=S(a.rg,1./.62);
 vec4 b=texture2D(tS,(p*1.55+j*1.7+311.)/1024.);vec3 B=S(b.rg,1./1.55);
 vec3 raw=texture2D(tD,vUv).rgb;float need=smoothstep(.04,.13,length(A-B)+length(B-raw)*.6);
 vec3 c=mix(A,B,max(need,1.-out_));c=mix(c,raw,max(smoothstep(.10,.34,length(B-raw))*.75,(1.-out_)*.62));
 vec2 e=vec2(1.4,1.4);float hh=mix(a.b-texture2D(tS,(p*.62+j+e)/1024.).b,b.b-texture2D(tS,(p*1.55+j*1.7+311.+e)/1024.).b,need);
 float l=L(c);c+=hh*(.05+.20*l);                                           // 물감 두께
 c+=max(texture2D(tD,vUv,4.).rgb-.3,0.)*.3+B5(vUv)*.10;c=mix(vec3(L(c)),c,.93);c=mix(c,c*c*(3.-2.*c),.35);
 c*=.97+.06*texture2D(tN,p/300.).g;`,
    film: `vec3 c=texture2D(tD,vUv).rgb;vec2 d=(vUv-.5)*.0016;c.r=texture2D(tD,vUv+d).r;c.b=texture2D(tD,vUv-d).b;
 c+=max(texture2D(tD,vUv,3.5).rgb-.35,0.)*.28+max(B5(vUv)-.18,0.)*.45;
 float l=L(c);c=mix(c,c*vec3(.88,1.0,1.14),(1.-l)*.5);c=mix(c,c*c*(3.-2.*c),.45);
 c+=(h(dot(floor(vUv*uRes),vec2(12.9898,78.233))+uF)-.5)*.045;`,
    crayon: `vec2 j=vec2(h(uF),h(uF+3.))*512.;vec2 w=(texture2D(tN,(p+j)/230.).rg-.5)*mix(5.,9.,out_);
 vec4 b=texture2D(tS,(p*1.1+j)/1024.);vec2 q=vUv+w/uP;vec3 c=mix(S(b.rg*.4+.301,1./1.1),texture2D(tD,q,1.).rgb,.5);
 float gr=(texture2D(tN,(p+j)/190.).b-.5)*.75+(b.b-.65)*.5;                         // 크레파스가 종이에 덜 묻은 자리
 float l=clamp(pow(L(c),.72)*1.12+gr*.16,0.,.999);float warm=smoothstep(.02,.16,c.r-c.b);
 float k=floor(l*5.);vec3 cool=k<1.?vec3(.045,.06,.12):k<2.?vec3(.085,.15,.30):k<3.?vec3(.22,.38,.58):k<4.?vec3(.55,.70,.82):vec3(.93,.93,.88);
 vec3 hot=k<1.?vec3(.09,.05,.06):k<2.?vec3(.32,.13,.10):k<3.?vec3(.72,.29,.12):k<4.?vec3(.95,.60,.20):vec3(1.,.87,.55);
 c=mix(cool,hot,step(.5,warm+gr*.3));
 vec2 e=2.6/uP;float gx=L(texture2D(tD,q+vec2(e.x,0.),1.).rgb)-L(texture2D(tD,q-vec2(e.x,0.),1.).rgb),gy=L(texture2D(tD,q+vec2(0.,e.y),1.).rgb)-L(texture2D(tD,q-vec2(0.,e.y),1.).rgb);
 float ln=smoothstep(.17,.27,length(vec2(gx,gy))*mix(1.5,1.,out_)+gr*.12);c=mix(c,vec3(.03,.03,.06),ln*.95);
 c+=gr*.13;`
};
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const post = new T.Scene(); post.add(quad);
const pm = {}; for (const k in POST) pm[k] = new T.ShaderMaterial({ uniforms: PU, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform sampler2D tD,tS,tN,tI;uniform vec2 uRes;uniform float uF;uniform vec4 uCov;
float h(float n){return fract(sin(n*.137+1.7)*43758.5453);}float L(vec3 c){return dot(c,vec3(.3,.59,.11));}vec3 B5(vec2 u){return texture2D(tD,u,5.5).rgb;}
vec2 uP;vec3 S(vec2 rg,float k){return texture2D(tD,vUv+(rg-.502)*vec2(1.,1.)*128.*.92*k/uP).rgb;}
void main(){uP=vec2(1080.*uRes.x/uRes.y,1080.);vec2 p=vUv*uP;
 vec2 iu=(vec2(vUv.x,1.-vUv.y)*uRes-uCov.xy)/uCov.zw;float out_=1.-smoothstep(.55,.95,texture2D(tI,vec2(iu.x,1.-iu.y)).a);
 ${POST[k]}
 vec2 v=vUv-.5;c*=1.-dot(v,v)*.55;gl_FragColor=vec4(c,1.);}` });

function setLook(k) { look = k; quad.material = pm[k]; document.body.classList.remove('oil', 'film', 'crayon'); document.body.classList.add(k); document.querySelectorAll('[data-look]').forEach(b => b.classList.toggle('sel', b.dataset.look === k)); }
document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { setLook(b.dataset.look); b.blur(); });

function resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), q = +(Q.get('q') || 1);
    const ph = Math.min(1080, h * dpr) * q, pw = ph * w / h; renderer.setSize(Math.round(pw), Math.round(ph), false);
    const ih = Math.min(810, ph); rw = Math.round(ih * w / h); rh = Math.round(ih);
    if (rt) rt.dispose(); rt = new T.WebGLRenderTarget(rw, rh, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true }); PU.tD.value = rt.texture; PU.uRes.value.set(pw, ph);
    // 차 안 그림은 화면을 꽉 채움. 세로 화면이면 핸들~폰이 보이게 오른쪽으로 맞춤
    const s = Math.max(w / W, h / H), cx = w / h < 1.3 ? 1000 : W / 2, x = Math.min(0, Math.max(w - W * s, w / 2 - cx * s)), y = h - H * s; cover = { s, x, y };
    uiCam.left = -x / s; uiCam.right = (w - x) / s; uiCam.top = -y / s; uiCam.bottom = (h - y) / s; uiCam.updateProjectionMatrix();
    const k = pw / w; PU.uCov.value.set(x * k, y * k, W * s * k, H * s * k);
    cam.aspect = w / h; cam.updateProjectionMatrix(); U.uAsp.value = w / h;
    const st = document.documentElement.style, ps = Math.max(s, 158 / 276), pw2 = 276 * ps, ph2 = 500 * ps;
    let px = x + 1378 * s - pw2 / 2, py = y + 1046 * s - ph2; px = Math.min(px, w - pw2 - 8);
    const us = Math.min((h * 0.86) / ph2, (w * 0.86) / pw2, 1.75);
    st.setProperty('--s', ps); st.setProperty('--px', px + 'px'); st.setProperty('--py', py + 'px'); st.setProperty('--top', Math.max(0, y) + 'px');
    const tx = w / h < 1.3 ? w / 2 : w * 0.74; st.setProperty('--us', us); st.setProperty('--ux', (tx - px - pw2 / 2) + 'px'); st.setProperty('--uy', (h * 0.95 - py - ph2) + 'px');
}
addEventListener('resize', resize);

/* ───────── 이야기 한 토막 (대본 3구간 '그의 집 길') ───────── */
const OPTS = [
    { t: '늦잠 자고 브런치 가자. 그 계란 맛있는 데', r: ['거기 줄 한 시간인데 ㅎㅎ', '그래 가자. 내가 줄 설게', '내일'] },
    { t: '…내일이 있을까', honest: 1, r: ['몰라', '솔직히 나도 모르겠어', '나 사실 아까부터 손이 계속 떨려', '보고 싶어'] },
    { t: '아무것도 안 해도 돼. 같이만 있자', r: ['응', '그게 제일 좋다'] }
];
const LANES = [-6, -2, 2, 6], STOP = 178; // 빨간불까지 거리(m)
let S;
function reset() { S = { t: 0, d: 0, v: 13, x: -2, lane: 1, off: 0.02, ev: [], pick: 0, pickT: 0, red: 0, hit: 0, end: 0 }; $('chat').innerHTML = ''; $('opts').innerHTML = ''; $('draft').textContent = ''; $('reply').classList.remove('on'); $('phone').classList.remove('up'); $('radio').classList.remove('on'); $('hint').classList.remove('off');
    [['라면 물 올려놓을까', 'he'], ['아 근데 너 오려면 아직 멀었지', 'he'], ['물 다 졸겠다 ㅎㅎ', 'he'], ['가고 있어', 'me'], ['응', 'he']].forEach(m => say(...m)); at(1.2, () => radio('…강 수면이 얼기 시작했다는 제보가… 지금 이 방송을 듣고 계신 분들…')); at(6, () => $('hint').classList.add('off'));
    at(5.5, () => dots(1)); at(8.5, () => dots(0)); at(10.2, () => dots(1)); at(12.2, () => dots(0)); at(8, () => radio('')); at(10, () => radio('…사랑하는 사람과… (지지직)')); at(14, () => radio('')); }
const at = (t, f) => S.ev.push([t, f]);
function say(t, who) { dots(0, 1); const p = document.createElement('p'); p.className = who; p.textContent = t; $('chat').append(p); while ($('chat').children.length > 7) $('chat').firstChild.remove(); }
function dots(on, now) { const o = $('chat').querySelector('.dots:not(.gone)'); if (on) { if (o) return; const p = document.createElement('p'); p.className = 'he dots'; p.innerHTML = '<i></i><i></i><i></i>'; $('chat').append(p); } else if (o) { if (now || FREEZE != null) o.remove(); else { o.classList.add('gone'); setTimeout(() => o.remove(), 500); } } }
function radio(t) { if (t) $('radio').textContent = t; $('radio').classList.toggle('on', !!t); }
function stopScene() {
    S.stopAt = S.t; $('phone').classList.add('up'); radio('');
    at(S.t + 1.2, () => dots(1)); at(S.t + 3, () => say('아니야 조심히 와', 'he')); at(S.t + 4.8, () => say('근데 우리 내일 뭐 할까', 'he'));
    at(S.t + 6, () => { $('reply').classList.add('on'); OPTS.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o.t; b.onclick = () => choose(i); $('opts').append(b); }); if (Q.has('pick')) choose(+Q.get('pick') - 1); });
}
function choose(i) { // 고르면 글자가 하나씩 써짐. 솔직한 말은 다 쓰고도 2초 망설임
    if (S.pick || !OPTS[i]) return; const o = OPTS[i]; S.pick = i + 1; $('opts').innerHTML = ''; let t = S.t + 0.3;
    for (let k = 1; k <= o.t.length; k++) at(t += 0.075, () => { $('draft').textContent = o.t.slice(0, k); });
    if (o.honest) { for (let k = o.t.length - 1; k >= 1; k--) at((k === o.t.length - 1 ? t += 2 : t += 0.05), () => { $('draft').textContent = o.t.slice(0, k); }); for (let k = 2; k <= o.t.length; k++) at(t += 0.09, () => { $('draft').textContent = o.t.slice(0, k); }); t += 0.5; }
    at(t += 0.5, () => { $('draft').textContent = ''; $('reply').classList.remove('on'); say(o.t, 'me'); });
    t += 1; at(t, () => dots(1)); t += o.honest ? 3.5 : 1.6; o.r.forEach((m, k) => { at(t, () => say(m, 'he')); if (k < o.r.length - 1) at(t + 0.7, () => dots(1)); t += 1.9; });
    at(t + 1.4, () => { S.go = 1; $('phone').classList.remove('up'); });
}
const move = k => { if (S.v > 2) S.lane = Math.max(0, Math.min(3, S.lane + k)); };
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1); if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1); const n = '123'.indexOf(e.key); if (n >= 0 && $('opts').children[n]) choose(n); });
$('cv').addEventListener('pointerdown', e => move(e.clientX < innerWidth / 2 ? -1 : 1));
$('again').onclick = () => { reset(); $('again').blur(); };

let vx = 0;
function step(dt) {
    S.t += dt; for (let i = 0; i < S.ev.length; i++) if (S.ev[i][0] <= S.t) { S.ev.splice(i, 1)[0][1](); i--; }
    const left = STOP - S.d, want = S.go ? 13 : Math.min(13, Math.sqrt(Math.max(0, left) * 2 * 2.6)); S.v += (want - S.v) * Math.min(1, dt * (S.go ? 0.7 : 5)); if (!S.go && left < 0.25) S.v = 0; S.d += S.v * dt;
    if (!S.go && S.v < 0.4 && !S.stopAt) stopScene();
    S.red += ((S.go || left > 125 ? 0 : 1) - S.red) * Math.min(1, dt * 6);
    vx += ((LANES[S.lane] - S.x) * 5 - vx * 3.4) * dt; S.x += vx * dt; // 언 길: 살짝 밀렸다 돌아옴
    S.off = Math.min(0.72, 0.02 + S.t * 0.011);
}
function pose() {
    U.uT.value = S.t; U.uD.value = S.d; U.uX.value = S.x; U.uOff.value = S.off; U.uRed.value = S.red; U.uV.value = S.v; U.uBlink.value = Math.sin(S.t * 5.2) > -0.1 ? 1 : 0.05;
    const sz = -(STOP - S.d) - 17; U.uRedZ.value = sz; signal.position.z = sz; signal.visible = sz < 5; bridge.position.z = S.d % 160;
    gi = 0; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) spot(s * 8.1, 7.6, -(i * 40) + (S.d % 40), 1, 0.60, 0.25, 5.2);
    for (const c of cars) { const z = -(c.d + c.v * S.t - S.d); c.m.position.set(c.x, 0, z); c.m.rotation.y = c.r; c.m.visible = z < 6 && z > -420; if (c.m.visible) for (const s of [-0.6, 0.6]) spot(c.x + s * Math.cos(c.r) + 2.3 * Math.sin(c.r), 0.8, z + 2.35 * Math.cos(c.r) - s * Math.sin(c.r), 1, c.v ? 0.12 : 0.5 * U.uBlink.value, c.v ? 0.06 : 0.08, c.v ? 1.1 : 1.5 * U.uBlink.value); }
    if (signal.visible) spot(-0.78, 6.5, sz + 0.4, 1, 0.14, 0.07, 4.2 * S.red);
    for (let i = gi; i < GL; i++) gCol[i * 4 + 3] = 0; glow.geometry.attributes.position.needsUpdate = glow.geometry.attributes.aC.needsUpdate = true;
    const br = S.v / 13, bob = Math.sin(S.t * 9) * 0.006 * br + Math.sin(S.t * 1.3) * 0.008;
    cam.position.set(S.x - 0.35, 1.72 + bob, 0); cam.rotation.set(-0.028, -vx * 0.006, vx * 0.004, 'YXZ'); // 눈높이 1.72m (차선 폭 4m 기준)
    cam.fov = cam.aspect < 1 ? 66 : 50; cam.updateProjectionMatrix();
    const cyc = (S.t % 3.4) / 1.5, a = cyc < 1 ? Math.sin(cyc * Math.PI) : 0; wipers[0].rotation.z = -0.03 - a * 1.75; wipers[1].rotation.z = -0.02 - a * 1.75;
    needles[0].rotation.z = 2.45 + 4.52 * (0.1 + br * 0.2 + Math.sin(S.t * 7) * 0.002); needles[1].rotation.z = 2.45 + 4.52 * br * 0.29;
    cabin.position.y = H / 2 + bob * 160; charm.rotation.z = Math.sin(S.t * 2.1) * 0.05 * (0.3 + br) + vx * 0.05;
    $('ph-time').textContent = '21:' + String(30 + Math.floor(S.t / 20)).padStart(2, '0');
}
function draw() {
    PU.uF.value = FREEZE != null ? 3 : Math.floor(S.t * (look === 'film' ? 24 : 8));
    renderer.info.reset(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.render(ui, uiCam);
    renderer.setRenderTarget(null); renderer.render(post, uiCam);
}
let last = 0, fn = 0, ft = 0;
function loop(now) {
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; if (FREEZE == null) step(dt); pose(); draw();
    fn++; ft += raw; if (ft > 1) { $('perf').textContent = `${Math.round(fn / ft)}fps · 그리기 ${renderer.info.render.calls}번 · 삼각형 ${(renderer.info.render.triangles / 1000).toFixed(1)}천`; fn = ft = 0; }
    if (FREEZE == null) requestAnimationFrame(loop);
}
reset(); resize(); setLook(look);
if (FREEZE != null) for (let i = 0; i < FREEZE * 30; i++) step(1 / 30);
window.__look = { get S() { return S; }, renderer, choose };
document.fonts.ready.then(() => requestAnimationFrame(t => { last = t; loop(t); document.body.dataset.ready = '1'; }));
})();

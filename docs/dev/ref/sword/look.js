const mode=new URLSearchParams(location.search).get('v')||'gray';
const W=292,H=186,L=new Float32Array(W*H),D=new Uint8Array(W*H),K=new Array(W*H).fill(null);
// L darkness 0..1, D=1 -> dither ok, K = accent colour
const px=(x,y,l,d=1,k=null)=>{x|=0;y|=0;if(x<0||y<0||x>=W||y>=H||l==null)return;const i=y*W+x;L[i]=l;D[i]=d;K[i]=k};
const get=(x,y)=>L[y*W+x];
const rect=(x,y,w,h,l,d=1,k)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)px(x+i,y+j,typeof l==='function'?l(i/w,j/h,i,j):l,d,k)};
const box=(x,y,w,h,l,d=1,o=1)=>{rect(x,y,w,h,o,0);rect(x+1,y+1,w-2,h-2,l,d)};
const line=(x0,y0,x1,y1,l,t=1,k)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0;for(let i=0;i<=n;i++){const x=Math.round(x0+(x1-x0)*i/n),y=Math.round(y0+(y1-y0)*i/n);for(let a=0;a<t;a++)for(let b=0;b<t;b++)px(x+a,y+b,l,0,k)}};
const poly=(pts,f,d=1,o=1)=>{const ys=pts.map(p=>p[1]),y0=Math.floor(Math.min(...ys)),y1=Math.ceil(Math.max(...ys));for(let y=y0;y<=y1;y++){const xs=[];for(let i=0;i<pts.length;i++){const[a,b]=pts[i],[c,e]=pts[(i+1)%pts.length];if((b<=y&&e>y)||(e<=y&&b>y))xs.push(a+(y-b)*(c-a)/(e-b))}xs.sort((a,b)=>a-b);for(let i=0;i<xs.length;i+=2)for(let x=Math.round(xs[i]);x<=Math.round(xs[i+1]);x++)px(x,y,typeof f==='function'?f(x,y):f,d)}if(o!=null)pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];line(...p,...q,o)})};
const shadow=(cx,cy,rx,ry,a=.45)=>{for(let y=-ry;y<=ry;y++)for(let x=-rx;x<=rx;x++)if(x*x/rx/rx+y*y/ry/ry<=1){const X=cx+x|0,Y=cy+y|0;if(X>=0&&Y>=0&&X<W&&Y<H)px(X,Y,Math.max(a,get(X,Y)),1)}};
// rotated shape: f(u,v) -> level | [level,dither,colour] | null
const rot=(cx,cy,ang,r,f)=>{const c=Math.cos(ang),s=Math.sin(ang);for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){const u=x*c+y*s,v=-x*s+y*c,q=f(u,v);if(q==null)continue;Array.isArray(q)?px(cx+x,cy+y,...q):px(cx+x,cy+y,q,0)}};
const spr=(x,y,rows,m,flip)=>rows.forEach((r,j)=>[...r].forEach((ch,i)=>{if(ch==='.'||ch===' ')return;const v=m[ch];if(v==null)return;const X=flip?x+r.length-1-i:x+i;Array.isArray(v)?px(X,y+j,...v):px(X,y+j,v,0)}));
// ---------- room
rect(0,0,W,46,(u,v)=>mode==='1bit'?.075:.10+.10*v);
for(let x=0;x<W;x+=1)px(x,40,.5,0);rect(0,41,W,4,.30);for(let x=0;x<W;x++)px(x,45,.8,0);
rect(0,46,W,H-46,(u,v,i,j)=>mode==='1bit'?0:.02+.05*(1-v));
for(let y=46,s=9;y<H;y+=s,s+=1.6)for(let x=0;x<W;x++)px(x,y|0,.22,0);
for(let k=-14;k<=14;k++){const x0=146+k*17,x1=146+k*31;const n=H-46;for(let i=0;i<n;i++){const x=x0+(x1-x0)*i/n;if(i%1===0)px(Math.round(x),46+i,.22,0)}}
// notice board
box(10,6,46,27,.28);box(14,10,13,17,0,0,.6);for(let i=0;i<5;i++)line(16,13+i*3,24-(i%2)*3,13+i*3,.55);box(30,9,11,12,0,0,.6);line(32,12,38,12,.55);line(32,15,37,15,.55);box(32,23,19,8,0,0,.6);line(34,26,48,26,.55);box(43,9,10,11,.1,0,.6);px(20,9,1,0);px(35,8,1,0);px(47,8,1,0);
// clock
for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++){const r=Math.hypot(x,y);if(r<=8.2)px(74+x,17+y,r>6.8?1:0,0)}line(74,17,74,12,1);line(74,17,78,19,1);[[0,-6],[6,0],[0,6],[-6,0]].forEach(([a,b])=>px(74+a,17+b,.6,0));
// cabinet + water cooler
box(236,8,30,38,.32);for(let i=0;i<3;i++){box(239,11+i*11,24,9,.2);line(248,15+i*11,254,15+i*11,1)}box(240,2,9,6,.55);box(250,0,8,8,.15);
box(272,20,15,26,.12);box(273,5,13,15,(u,v)=>.18+.25*v);line(276,8,276,16,0);px(276,27,1,0);px(282,27,1,0);line(276,31,283,31,1);
// ---------- danger fan (red hatch)
const ox=146,oy=104;for(let y=oy+2;y<H-3;y++)for(let x=40;x<250;x++){const dx=x-ox,dy=y-oy+22;if(Math.abs(dx)<dy*.82){const e=Math.abs(Math.abs(dx)-dy*.82)<1.3||y>H-5;const h=(x+y)%6<2;if(e)px(x,y,.5,0,'#d93025');else if(h)px(x,y,.3,0,'#f2a59d');else px(x,y,0,0,'#fdeeec')}}
// ---------- printer boss
shadow(146,108,70,9,.5);
// power cord tail
let pcx=212,pcy=92;for(let t=0;t<1;t+=.004){const x=206+46*t+10*Math.sin(t*7),y=94-52*t+10*Math.sin(t*9);for(let a=-1;a<=2;a++)for(let b=-1;b<=2;b++)if(a===-1||b===-1||a===2||b===2){}line(x,y,x+2,y,1,2);pcx=x;pcy=y}
rot(pcx+4|0,pcy-5|0,-1.0,14,(u,v)=>{if(u>-6&&u<5&&Math.abs(v)<5.2){const e=u<-5||u>4||Math.abs(v)>4.2;return e?1:.35}if(u>=5&&u<11&&(Math.abs(v-2.5)<1.1||Math.abs(v+2.5)<1.1))return u>10||Math.abs(Math.abs(v)-2.5)>.6?1:.2});
// left arm = paper tray with claws
poly([[88,70],[66,62],[60,74],[86,86]],(x,y)=>.35+.2*((y-62)/24));poly([[70,58],[84,64],[80,72],[64,66]],0,0);line(70,62,79,66,.6);line(68,65,76,69,.6);
// body back/top
poly([[92,40],[200,40],[208,52],[84,52]],(x,y)=>.16+.1*((x-84)/124));
// feeder + paper stack
poly([[108,14],[184,14],[192,40],[100,40]],(x,y)=>.30+.22*((x-100)/92));for(let i=0;i<5;i++)poly([[116+i,4+i*2],[172+i*2,2+i*2],[176+i*2,24],[114+i,24]],0,0);
for(let i=0;i<4;i++)line(126,13+i*3,160-(i%2)*9,12+i*3,.55);line(104,34,188,34,1);rect(106,28,80,5,.75);for(let i=0;i<13;i++)line(109+i*6,28,109+i*6,32,.35);
// steam
[[96,30,5],[91,22,4],[95,14,3],[199,31,5],[205,22,4],[201,13,3]].forEach(([x,y,r])=>{for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){const q=Math.hypot(a,b);if(q<=r+.3)px(x+a,y+b,q>r-.8?.7:0,0)}});
// front face
rect(82,52,128,54,1,0);rect(83,53,126,52,(u,v)=>.22+.20*u+.22*v*v);rect(83,53,126,2,.02,0);rect(83,55,2,48,.05,0);rect(205,55,3,50,.62);
// panel: lcd + buttons + sticker
box(172,56,30,13,.7);rect(174,58,17,9,0,0);for(let i=0;i<4;i++)line(182-i,60+i,182+i,60+i,1);line(178,65,186,65,1);px(182,62,0,0);[[194,59],[198,59],[194,64],[198,64]].forEach(([x,y],i)=>rect(x,y,3,3,i===3?1:0,0));
rot(98,97,-.16,16,(u,v)=>Math.abs(u)<12&&Math.abs(v)<4.5?(Math.abs(u)>11||Math.abs(v)>3.6?1:(Math.abs(v)<1.1&&Math.abs(u)<9&&(u|0)%3?1:0)):null);
for(let i=0;i<5;i++){line(88,60+i*3,98,60+i*3,1);line(88,61+i*3,98,61+i*3,.05)}
// cracks
line(108,53,112,57,1);line(112,57,110,60,1);line(110,60,114,63,1);line(201,80,205,84,1);line(205,84,202,88,1);
// eyes
const eye=(cx,cy,s)=>{for(let y=-9;y<=9;y++)for(let x=-12;x<=12;x++){const r=x*x/144+y*y/81;const lid=y< -4 - s*x*.42+1;if(r<=1.02&&!lid)px(cx+x,cy+y,r>.80?1:0,0)}
 for(let x=-14;x<=14;x++){const y=Math.round(-4-s*x*.42);for(let t=-4;t<=1;t++)px(cx+x,cy+y+t,1,0)}
 for(let y=-4;y<=5;y++)for(let x=-4;x<=4;x++)if(x*x+y*y<=20)px(cx+x+s*-3*-1,cy+y+2,1,0);px(cx+s*3-2,cy+0,0,0);px(cx+s*3-1,cy+0,0,0);px(cx+s*3-2,cy+1,0,0);line(cx-7,cy+9,cx+6,cy+9,.6)};
eye(122,70,-1);eye(162,72,1);
// mouth
poly([[106,82],[186,82],[192,88],[186,104],[106,104],[100,88]],(x,y)=>.92,0);for(let i=0;i<9;i++){const x=107+i*9;poly([[x,83],[x+7,83],[x+4,91-(i%2)]],0,0,null);poly([[x+3,103],[x+9,103],[x+6,97+(i%2)]],0,0,null)}
// tongue paper
poly([[124,90],[168,90],[174,122],[166,126],[158,121],[150,127],[142,122],[134,127],[126,122],[118,125]],(x,y)=>y<96?.35:.02,1);for(let i=0;i<7;i++)line(128-i*.8,97+i*3.4,162-(i%3)*8,97+i*3.4,.6);poly([[150,108],[164,107],[165,117],[151,118]],.5);
// toner drool
[[112,104,9],[182,104,12],[104,99,5]].forEach(([x,y,n])=>{line(x,y,x,y+n,1,2);rect(x-1,y+n,4,3,1,0)});
// drawers / feet
rect(88,106,24,4,1,0);rect(180,106,24,4,1,0);
// anger mark
[[214,44]].forEach(([x,y])=>{[[0,0,5,-4],[0,0,1,-6],[9,0,4,-4]].forEach(()=>{});line(x,y+3,x+3,y+3,1,2);line(x+3,y,x+3,y+3,1,2);line(x+7,y,x+7,y+3,1,2);line(x+7,y+3,x+10,y+3,1,2);line(x,y+7,x+3,y+7,1,2);line(x+3,y+7,x+3,y+10,1,2);line(x+7,y+7,x+10,y+7,1,2);line(x+7,y+7,x+7,y+10,1,2)});
// ---------- flying papers
[[112,140,.5,9],[150,146,-.35,10],[186,136,.9,9],[132,168,-.7,11],[176,170,.2,11],[98,160,1.1,8]].forEach(([x,y,a,s])=>{for(let t=-s;t<=s;t++)for(let q=-2;q<=2;q++)if(t*t/s/s+q*q/4<=1)px(x+t,y+s+4+q,.55,1);rot(x,y,a,18,(u,v)=>{const w=s*1.0,h=s*.72;if(Math.abs(u)>w||Math.abs(v)>h)return null;if(Math.abs(u)>w-1||Math.abs(v)>h-1)return 1;if(u>w-4&&v<-h+4&&u-w+4>-(v+h)+3)return .5;return Math.abs(((v+20)%3)-1)<.5&&u>-w+3&&u<w-4?.6:0});line(x-3,y-s-3,x-2,y-s-7,.6);line(x+2,y-s-3,x+3,y-s-6,.6)});
// ---------- people
const body=['....########....','..##hhhhhhhh##..','.#hhhhhhhhhhhh#.','.#hhjjhhhhhhhh#.','#hhjhhhhhhhhhhh#','#hhhhhshhhhshhh#','#hhshsssshssshh#','#hssssssssssssh#','##sssEEssssEEs##','.#sssEEssssEEs#.','.#scsssssssscs#.','..#sssssmmsss#..','...##ssssss##...','..#oow####woo#..','.#oooowooowooo#.','#so#ooowwwooo#os','#ss#oooobbooo#ss','.##ooooobbooo##.','..#oooooooooo#..','..#pppppppppp#..','..#pppp##pppp#..','..#ppp#..#ppp#..','..####....####..'];
const long=body.map((r,i)=>i>=7&&i<=13?r.replace(/^(\.*)#/,m=>m.slice(0,-1)+'#').split('').map((c,x)=>(x<2||x>13)&&i<13?(x===0||x===15?'#':'h'):c).join(''):r);
const man=(x,y,o,rows=body)=>{shadow(x+8,y+22,10,3,.45);spr(x,y,rows,{'#':1,h:[o.h,0],j:[o.j??0,0],s:0,c:[mode==='1bit'?0:.25,0],E:1,m:1,o:[o.o,o.d??1],w:0,b:[.5,0],p:[o.p,0]},o.f)};
// weapons
const sword=(x,y,a,n,w,k)=>rot(x,y,a,n+14,(u,v)=>{if(k&&u>6&&u<n+5&&Math.abs(v)<w+3.5&&Math.abs(v)>w-.2&&((u*1.3+v*2)|0)%5<2)return[0,0,'#f9ab00'];const tip=u>n-w*1.5?(n-u)/1.5:w;if(u>=7&&u<=n&&Math.abs(v)<=tip){if(Math.abs(v)>tip-1.1||u<8)return 1;if(Math.abs(v)<.7&&u<n-w*2)return .55;return v>0?[k?0:.22,0,k?'#fde293':null]:0}if(u>=4&&u<7&&Math.abs(v)<=w+3)return u<5||u>6||Math.abs(v)>w+2?1:.4;if(u>=-5&&u<4&&Math.abs(v)<=1.6)return Math.abs(v)>1||((u+9)|0)%2?1:.4;if(u<-5&&u>-9&&Math.hypot(u+7,v)<2.6)return Math.hypot(u+7,v)>1.6?1:.2;return null});
const leek=(x,y,a)=>rot(x,y,a,52,(u,v)=>{if(u>-7&&u<=-2)return Math.abs(v)<3&&((v*2+20)|0)%3===0?1:null;if(u>-2&&u<=22){const w=2.9-(u<0?1:0);if(Math.abs(v)>w)return null;return Math.abs(v)>w-1||u<-1?1:(v>.3?.18:0)}if(u>22&&u<48){const t=(u-22)/26;for(const s of[-1,0,1]){const c=s*t*8.5+(s===0?Math.sin(u*.3)*.8:0),w=2.7*(1-t*.65);if(Math.abs(v-c)<w)return Math.abs(v-c)>w-1?1:[.62,1]}}return null});
const fish=(x,y,a)=>rot(x,y,a,24,(u,v)=>{const w=5.6*Math.sqrt(Math.max(0,1-(u*u)/196));if(Math.abs(u)<14&&Math.abs(v)<w){if(Math.abs(v)>w-1)return 1;if(Math.hypot(u+9,v+1)<1.6)return Math.hypot(u+9,v+1)<.8?1:0;if(Math.abs(u+5.5)<.6)return .7;if(v<-.3)return((u+Math.sin(v*2)*1.5+30)|0)%4<2&&u>-4?1:.35;return 0}if(u>=12&&u<20&&Math.abs(v)<(u-11)*.8&&!(u>16&&Math.abs(v)<(u-16)))return u>18.6||Math.abs(v)>(u-11)*.8-1?1:.45;return null});
// me, mid-swing with arc
for(let t=-2.45;t<-.35;t+=.006)for(let r=49;r<58;r+=.5){const f=(t+2.45)/2.1;if(r>58-9*f){const x=70+Math.cos(t)*r*.86,y=96+Math.sin(t)*r*.86;if(((r*1.2+t*26)|0)%3||f>.55)px(x,y,f>.8?0:.0,0,f>.35?'#fde293':null)}}
man(48,88,{h:.95,j:0,o:.72,p:.95});sword(66,102,-.62,46,4.6,1);
// hit burst
[[104,70]].forEach(([x,y])=>{for(let k=0;k<10;k++){const a=k*Math.PI/5,r=k%2?7:14;poly([[x+Math.cos(a-.22)*4,y+Math.sin(a-.22)*4],[x+Math.cos(a)*r,y+Math.sin(a)*r],[x+Math.cos(a+.22)*4,y+Math.sin(a+.22)*4]],0,0)}for(let b=-4;b<=4;b++)for(let a=-4;a<=4;a++)if(Math.hypot(a,b)<4.6)px(x+a,y+b,0,0)});
man(226,102,{h:.35,j:0,o:.12,p:.6,f:1});leek(226,117,-2.55);
man(26,146,{h:.7,j:.2,o:.4,p:.85});sword(43,160,-1.0,22,2.4,0);
// fallen: paper mummy
shadow(238,172,26,4,.5);rect(214,157,32,15,1,0);rect(213,159,1,11,1,0);rect(215,158,30,13,0,0);for(let i=0;i<7;i++)line(217+i*4,158,214+i*4+4,170,i%2?1:.45);line(246,166,252,172,1);line(252,172,249,176,1);
{const hd=long.slice(0,13);hd.forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='.')return;const X=258-j+0,Y=156+i;const m={'#':1,h:[.5,0],j:[0,0],s:0,c:0,E:0,m:1};const v=m[c];Array.isArray(v)?px(X,Y,...v):px(X,Y,v,0)}));[[161,0],[168,0]].forEach(([y])=>{px(249,y-1,1,0);px(251,y-1,1,0);px(250,y,1,0);px(249,y+1,1,0);px(251,y+1,1,0)})}
[[262,150],[270,153],[254,149]].forEach(([x,y])=>{line(x-2,y,x+2,y,1);line(x,y-2,x,y+2,1)});fish(266,179,.12);
// small monsters: runaway eraser, paper cup
const er=['..############..','.#wwwwww######..','#wwwwwww#dddd#..','#wEwwEww#dddd#..','#wwwwwww#dddd#..','#wwmmwww#dddd#..','#wwwwwww#dddd#..','.##############.','...#......#.....','..##.....##.....'];spr(6,112,er,{'#':1,w:0,E:1,m:1,d:[.6,0]});line(1,116,4,116,.6);line(0,120,3,120,.6);shadow(14,123,8,1,.5);
const cup=['..########..','.#wwwwwwww#.','.##########.','.#wwwwwwww#.','.#wEwwwwEw#.','.#wEwwwwEw#.','..#wwmmww#..','..#dddddd#..','..#dddddd#..','...######...','...#....#...','..##....##..'];spr(268,92,cup,{'#':1,w:0,E:1,m:1,d:[.45,0]});shadow(274,104,6,1,.5);
// numbers
const F={'0':'757','1':'','2':''};const G={1:['.#.','##.','.#.','.#.','###'],2:['##.','..#','.#.','#..','###'],3:['##.','..#','.#.','..#','##.'],7:['###','..#','.#.','.#.','.#.'],8:['###','#.#','###','#.#','###'],'-':['...','...','###','...','...'],'!':['.#.','.#.','.#.','...','.#.']};
const num=(x,y,s,z,k)=>[...s].forEach((c,n)=>{for(const pass of[1,0])G[c].forEach((r,j)=>[...r].forEach((q,i)=>{if(q!=='#')return;const X=x+n*4*z+i*z,Y=y+j*z;if(pass)rect(X-1,Y-1,z+2,z+2,0,0);else rect(X,Y,z,z,1,0,k)}))});
num(6,60,'312!',3);num(258,62,'187',2);
// ---------- render
const B=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]],g=document.getElementById('c').getContext('2d'),im=g.createImageData(W,H);
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,t=(B[y%4][x%4]+.5)/16;let c;if(K[i])c=hex(K[i]);else if(mode==='1bit'){const l=L[i];const on=D[i]?l*.92>t:l>.52||(l>.15&&l<=.52&&(x+y)%2===0&&l>.3);c=on?[28,28,30]:[255,255,255];if(!D[i]&&Math.abs(l-.22)<.001)c=[(x+y)%3?255:150,(x+y)%3?255:150,(x+y)%3?255:150]}else{const n=6;let q=L[i]*n;q=D[i]?Math.floor(q+t*.9):Math.round(q);q=Math.min(n,q);const v=Math.round(255-q*(255-26)/n);c=[v,v,v]}
im.data.set([...c,255],i*4)}g.putImageData(im,0,0);

// ❄️ 겨울 맞이 대단장 2 사진 찍기 (docs/dev/xmas.md 9-2장) — npx vite --port 5199 를 켜 둔 채 node scripts/news2/home.cjs (4:3 카드) → /tmp 아래 news2-raw/*.png
const { chromium } = require('playwright'), fs=require('fs');const OUT=require('os').tmpdir()+'/news2-raw/';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:320,height:240}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.route('**/blank.html',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));await p.goto('http://localhost:5199/blank.html');
const out=await p.evaluate(async()=>{
 const THREE=await import('/node_modules/.vite/deps/three.js'),{HOUSE_PLANS}=await import('/src/games/home/plans.js'),{houseKit,setGrid}=await import('/src/games/home/homeBuild.js'),{makeFurniture}=await import('/src/games/home/furniture.js'),N=await import('/src/games/home/furnitureNew.js'),SH=await import('/src/games/home/furnitureShow.js'),{TANK_BUILD,TANK_SAMPLE}=await import('/src/games/home/furnitureTank.js'),{makeCat}=await import('/src/games/cats/models.js'),{makeCharacter}=await import('/src/scene.js'),{applyLook}=await import('/src/items.js'),{addHands}=await import('/src/hands.js'),{playEmote}=await import('/src/emotes.js');
 const nid=new Set(N.NEW_FURNITURE.map(f=>f.id)),sid=new Set(SH.SHOW_FURNITURE.map(f=>f.id));
 const ren=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});ren.setSize(1600,1200,false);ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFShadowMap;
 const res={};
 for(const V of ['homeA']){
 const sc=new THREE.Scene();sc.background=new THREE.Color('#26365f');
 sc.add(new THREE.HemisphereLight('#fff3de','#c08d60',V==='homeB'?1.15:1.5));const sun=new THREE.DirectionalLight('#ffe6bf',V==='homeB'?1.25:1.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:50});sun.position.set(-2.5,12,8);sc.add(sun);
 const k=houseKit(),r=k.root;HOUSE_PLANS.find(q=>q.id==='1-A').build(k);setGrid(k,false);sc.add(r);
 if(V==='homeB'){const pl=new THREE.PointLight('#ff9a4a',9,5,1.6);pl.position.set(1.9,.7,-1.3);sc.add(pl);const p2=new THREE.PointLight('#ffd9a0',7,7,1.5);p2.position.set(-.5,2.3,.4);sc.add(p2);}
 const put=(id,x,z,ry=0,y,data)=>{let f;if(TANK_BUILD[id]){f=new THREE.Group();TANK_BUILD[id](f,data);f.traverse(o=>{if(o.isMesh&&!o.userData.ns){o.castShadow=o.receiveShadow=true}})}else f=sid.has(id)?SH.makeShowFurniture(id,data):nid.has(id)?N.makeNewFurniture(id,data):makeFurniture(id);f.position.set(x,y??.05,z);f.rotation.y=ry;r.add(f);return f};
 put('fireplace',1.9,-1.98);put('firewood',2.2,-.95,-Math.PI/2);put('bookshelf',-2.2,-1.5,Math.PI/2,undefined,{dex:{got:22,total:30}});put('tankBig',-2.2,.1,Math.PI/2,undefined,{fish:TANK_SAMPLE.tankBig});put('paddleRack',-2.42,.1,Math.PI/2,1.75);put('trophyCase',-2.2,1.5,Math.PI/2,undefined,{cups:{g:4,s:3,b:4}});
 put('furRug',.75,-.55);put('rockingChair',1.85,.45,-Math.PI/2-.5);put('plant',.35,-1.95);
 const P=[[{body:'body_xmas_knit',head:'head_xmas_antler',face:'face_happy'},-.95,.75,'heart',-.05],[{body:'body_padding',head:'head_beanie',face:'face_sparkle'},-.75,-1.35,'hello',.1],[{body:'body_overalls',head:'head_cat',face:'face_blush'},.35,.95,'v',-.1]];
 const cam=new THREE.PerspectiveCamera(30,4/3,.1,200);const T=new THREE.Vector3(-.1,.95,-.35);cam.position.copy(T).add(new THREE.Vector3(.32,.5,1).normalize().multiplyScalar(8.9));cam.lookAt(T);
 for(const [l,x,z,em,yaw] of P){const c=makeCharacter('#e0333c');applyLook(c,l);c.hands=c.hands||addHands(c);c.setHold?.(true);r.add(c.group);c.group.position.set(x,.05,z);c.group.rotation.y=Math.atan2(cam.position.x-x,cam.position.z-z)+Math.PI+yaw;c.group.updateMatrixWorld(true);const e=playEmote(c,em);for(let t=0;t<1;t+=.05)e.tick(5+t,Math.min(1,t*4),0,Math.min(.99,t+.25));}
 const cat=makeCat('cheese');const g=cat.group||cat.root||cat;g.scale.setScalar(0.75);g.position.set(.8,.12,-.5);g.rotation.y=.3;r.add(g);cat.tick?.(1,.05);
 r.traverse(o=>o.userData.tick?.(3));for(let i=0;i<3;i++){r.traverse(o=>o.userData.tick?.(3+i*.05));ren.render(sc,cam);}
 res[V]=ren.domElement.toDataURL('image/png');}
 return res;});
for(const [k,u] of Object.entries(out))fs.writeFileSync(OUT+k+'.png',Buffer.from(u.split(',')[1],'base64'));await b.close()})().catch(e=>{console.log(e);process.exit(1)});

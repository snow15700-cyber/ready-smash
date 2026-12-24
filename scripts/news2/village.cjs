// ❄️ 겨울 맞이 대단장 2 사진 찍기 (docs/dev/xmas.md 9-2장) — npx vite --port 5199 를 켜 둔 채 node scripts/news2/village.cjs [장면,장면] → /tmp 아래 news2-raw/*.png
// 마을 사진: 시안 페이지의 실제 마을 장면에 캐릭터를 세우고 찍기
const { chromium } = require('playwright'), fs=require('fs');
const OUT=require('os').tmpdir()+'/news2-raw/';fs.mkdirSync(OUT,{recursive:true}); const only=process.argv[2]?.split(',');
const P={
 A:{body:'body_padding',head:'head_beanie',face:'face_happy'}, B:{body:'body_xmas_knit',head:'head_xmas_muff',face:'face_blush'},
 C:{body:'body_penguin',face:'face_happy'}, D:{body:'body_uniform',head:'head_band',face:'face_sparkle'},
 E:{body:'body_starpj',head:'head_nightcap',face:'face_wink'}, F:{body:'body_xmas_santa',head:'head_xmas_santa',face:'face_happy'},
 G:{body:'body_overalls',head:'head_cat',face:'face_sparkle'}, H:{body:'body_bungeo',face:'face_star'} };
// who: [look, x, z, yaw(보는 쪽), emote, ice]
const SHOTS={
 villB:{time:'night',cam:[0,2.3,33],at:[0,2.25,-30],fov:44,who:[['A',-2.1,25.9,0.15,'hello'],['B',-0.8,25.4,0.05,'heart'],['F',0.7,25.5,-0.05,'v'],['G',2.0,26,-0.2,'hello']]},
 villW:{time:'night',W:2000,H:1250,cam:[-1.2,2.7,34.5],at:[-1,2.5,-30],fov:37,who:[['H',-4.6,26.2,.1,'dance'],['A',-3.2,26.0,0.15,'hello'],['B',-1.9,25.5,0.05,'heart'],['F',-0.5,25.5,-0.05,'v'],['G',0.9,25.8,-0.1,'hello'],['D',2.2,26.0,-.1,'v']]},
 rinkW:{time:'night',W:1800,H:620,cam:[0.5,1.9,13],at:[0.1,1.2,0],fov:18.5,who:[['G',-3.6,2.6,0.2,'hello',1],['D',-2.3,3.6,0.1,'v',1],['B',2.3,3.6,-0.1,'dance',1],['A',3.5,2.8,-0.2,'hello',1]]},
 rinkA:{time:'night',cam:[0.7,2.1,12.4],at:[-0.1,1.45,0],fov:40,who:[['G',-2.5,5.3,0.2,'hello',1],['D',-1.1,6.1,0.1,'v',1],['B',0.9,6.0,-0.1,'dance',1],['A',2.5,5.3,-0.2,'hello',1]]},
};
(async()=>{const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:320,height:240}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/fonts\.(googleapis|gstatic)/,r=>r.fulfill({status:200,body:''}));
await p.goto('http://localhost:5199/village-mock.html?shot=1&time=night');await p.waitForFunction(()=>window.__village?.world,null,{timeout:120000});
for(const [k,s] of Object.entries(SHOTS)){ if(only&&!only.includes(k))continue;
 const u=await p.evaluate(async({s,P})=>{
  const V=window.__village,{scene,ren,cam,sky,club}=V;const {makeCharacter}=await import('/src/scene.js'),{applyLook}=await import('/src/items.js'),{addHands}=await import('/src/hands.js'),{playEmote}=await import('/src/emotes.js'),{addBlades,LIFT}=await import('/src/games/village/skate.js'),{walkY}=await import('/src/games/village/map.js');
  for(const g of window.__ppl||[])scene.remove(g);window.__ppl=[];
  sky.setTime(s.time,true);for(let i=0;i<5;i++)sky.tick(.2,10+i);
  for(const [l,x,z,yaw,em,ice] of s.who){const c=makeCharacter('#e0333c');applyLook(c,P[l]);if(!c.hands)c.hands=addHands(c);c.setHold?.(true);scene.add(c.group);window.__ppl.push(c.group);
   let y=ice?-0.22:walkY(x,z);if(ice){addBlades(c.group).visible=true;y+=LIFT||0;}c.group.position.set(x,y,z);c.group.rotation.y=Math.atan2(s.cam[0]-x,s.cam[2]-z)+yaw+(s.flip?0:Math.PI);c.group.updateMatrixWorld(true);
   if(em){const e=playEmote(c,em);for(let t=0;t<1.0;t+=.05)e.tick(5+t,Math.min(1,t*4),0,Math.min(.99,t+.25));}c.tickOutfit?.(3,.05);}
  const R0=ren.getSize(new (await import('/node_modules/.vite/deps/three.js')).Vector2());
  const W=s.W||1600,H=s.H||1200;ren.setPixelRatio(1);ren.setSize(W,H,false);const cc=cam.clone();cc.fov=s.fov;cc.aspect=W/H;cc.position.set(...s.cam);cc.lookAt(...s.at);cc.updateProjectionMatrix();cc.updateMatrixWorld(true);
  if(club){const n=V.now();club.tick(n.song,s.beat??41.5,{seed:n.seed,dt:.05,t:s.t??3,night:s.time==='night'?1:.5,px:1.6,near:[]});}
  V.world.smoke.tick(30,1.7);scene.traverse(o=>{if(o.isPoints&&o.tick)o.tick(20,cc,1.7)});
  const Vs=scene.children.find(o=>o.isPoints);Vs?.tick?.(20,cc,1.7);
  ren.render(scene,cc);const u=ren.domElement.toDataURL('image/png');ren.setSize(320,240,false);return u;},{s,P});
 fs.writeFileSync(OUT+k+'.png',Buffer.from(u.split(',')[1],'base64'));console.log(k);}
await b.close()})().catch(e=>{console.log(e);process.exit(1)});

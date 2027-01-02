// 공 종류별: 뒤로 뺌 · 닿는 순간 · 떠난 뒤 .05/.12/.3초. 인자 = eye hand old
const { chromium } = require('playwright'); const { execSync } = require('child_process');
(async () => { const [,, eye, hand, old = '0', kinds = 'tok,pang,spin,block,serve,smash'] = process.argv, near = eye === 'near';
  const b = await chromium.launch({ args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 600, height: 400 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type()==='error' && !/net::|Failed to load/.test(m.text()) && console.log('CON', m.text().slice(0,400)));
  await p.route(/jsdelivr|fonts\./, r => r.fulfill({ status: 200, body: '' }));
  await p.goto(`http://localhost:5199/paddle-mock.html?v=slash&t=0.02&shot=1&w=${process.env.W||'revolver'}&eye=${eye}&hand=${hand}&old=${old}&n=${near ? 9 : 1}`); await p.waitForFunction(() => window.__pad, null, { timeout: 25000 }); await p.waitForTimeout(800);
  for (const k of kinds.split(',')) for (const [i, off] of (k === 'smash' ? [-0.25, -0.001, 0.03, 0.08, 0.28] : [-0.1, -0.001, 0.05, 0.1, 0.28]).entries()) {
    const d = await p.evaluate(([k, off]) => { const P = __pad, W = P.w, r0 = W.render; const R = W.renderer, rr = R.render; R.render = () => {}; P.st.k = k; P.at(0.02); const S = () => P.S; let n = 0; while (!S().hit && performance.now() / 1000 < S().ex.t + Math.min(0, off) - 1/120 && n++ < 400) P.step(1/60); if (off > -0.05 || k === 'smash') { while (!S().hit && n++ < 400) P.step(1/60); while (performance.now() / 1000 < S().t0 + off - 1/120 && n++ < 600) P.step(1/60); } R.render = rr; W.render();
      const c = P.chars.find((c) => c.paddleModel); c.group.updateMatrixWorld(true); return c.paddleModel.localToWorld(c.group.position.clone().set(0,0,0)).distanceTo(W.ball.position).toFixed(3); }, [k, off]);
    if (off === -0.001) console.log(eye, hand, k, d); await p.screenshot({ path: `${process.env.OUT || "/tmp"}/s_${eye}_${hand}_${k}_${i}.png` });
  } await b.close();
  execSync(`python3 -c "
from PIL import Image,ImageDraw
ks='${kinds}'.split(',')
im=Image.new('RGB',(5*360,len(ks)*240))
for r,k in enumerate(ks):
  for i in range(5):
    t=Image.open('${process.env.OUT || "/tmp"}/s_${eye}_${hand}_%s_%d.png'%(k,i)).convert('RGB').resize((360,240));ImageDraw.Draw(t).text((4,4),k+str(i),fill='yellow');im.paste(t,(i*360,r*240))
im.save('${process.env.OUT || "/tmp"}/S_${eye}_${hand}${process.env.TAG||''}.png')"`);
})();

// 그리는 횟수·삼각형·한 프레임 계산 시간: 기본 채 / 지금 전설 채 / 칼(평소·20회)
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', e => console.log('ERR', e.message)); await p.route(/jsdelivr|fonts\./, r => r.fulfill({ status: 200, body: '' }));
  await p.goto('http://localhost:5199/paddle-mock.html?v=slash&t=0.02&shot=1&eye=near&k=pang'); await p.waitForFunction(() => window.__pad, null, { timeout: 25000 }); await p.waitForTimeout(500);
  console.log(JSON.stringify(await p.evaluate(async () => { const { PADDLE_MODELS } = await import('/src/paddles.js'); const { makeKatana } = await import('/src/mythPaddles.js'); const { makeRevolver } = await import('/src/mythGun.js'); const { lite } = await import('/src/plazaLook.js'); lite.step = 0;
    const tell = (m, prep) => { prep?.(m); for (let i = 0; i < 60; i++) m.userData.tick?.(50 + i / 60, 1 / 60); let d = 0, t = 0, tex = new Set(); m.traverseVisible((o) => { if (!o.isMesh && !o.isSprite && !o.isPoints) return; const ms = [].concat(o.material); d += ms.length; if (o.geometry && o.isMesh) { const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } for (const x of ms) for (const k of ['map','emissiveMap']) if (x[k]) tex.add(x[k]); });
      const a = new Date().getTime(); for (let i = 0; i < 20000; i++) m.userData.tick?.(60 + i / 60, 1 / 60); return { draws: d, tris: Math.round(t), tex: tex.size, tickUs: ((new Date().getTime() - a) / 20).toFixed(1) }; };
    const out = { 총: tell(makeRevolver()), 총20: tell(makeRevolver(), (m) => m.userData.setRally(20)), 칼: tell(makeKatana()), 칼20: tell(makeKatana(), (m) => m.userData.setRally(20)) };
    for (const k of ['duck']) try { out[k] = tell(PADDLE_MODELS[k]()); } catch (e) { out[k] = 'x'; } return out; })).replace(/\},/g, '},\n')); await b.close(); })();

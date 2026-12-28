/* 09시 잠금화면·반려동물 앱의 동그란 사진 찍기 (public/until09/img/pets/*.jpg)
   반려동물을 더하거나 모양을 바꾸면: public 폴더를 8123으로 띄운 뒤  node scripts/until09-petpics.cjs */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '../public/until09/img/pets/');
(async () => {
    const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
    const p = await b.newPage({ viewport: { width: 400, height: 400 } });
    await p.goto('http://127.0.0.1:8123/until09/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof animationId !== 'undefined' && animationId, null, { timeout: 25000 });
    await p.waitForTimeout(2500);
    const ids = await p.evaluate(() => { cancelAnimationFrame(animationId); window.requestAnimationFrame = () => 0; selectedTheme = 'night'; applyTheme(); hidePetBubble(); return PET_IDS; });
    for (const id of ids) {
        const d = await p.evaluate(id => {
            userData.pet = id; refreshLobbyCar(true);
            const o = PetKit.current; for (let i = 0; i < 20; i++) { updateLobby(1 / 30); PetKit.tick(i / 30, 0, 1 / 30); }
            scene.updateMatrixWorld(true);
            const bx = new THREE.Box3().setFromObject(o.holder), c = bx.getCenter(new THREE.Vector3()), s = bx.getSize(new THREE.Vector3());
            // 몸은 앞(-z)을 봄 → 앞 오른쪽에서, 머리(위쪽 절반)를 크게
            const r = Math.min(1.5, Math.max(s.x, s.y * 0.8)), t = new THREE.Vector3(c.x, bx.max.y - r * 0.5, c.z - (s.z > 2 ? s.z * 0.25 : 0));
            const m = PetKit.mountPoint(); if (!o.def.puller) o.holder.rotation.y = m.win ? o.holder.rotation.y : (o.def.faceSign > 0 ? Math.PI : 0);
            const a = m.win ? 1.9 : 0.5;
            camera.clearViewOffset(); camera.aspect = 1; camera.fov = 24; camera.position.set(t.x - Math.sin(a) * r * 3.2, t.y + r * 0.35, t.z - Math.cos(a) * r * 3.2); camera.lookAt(t); camera.updateProjectionMatrix();
            renderer.setPixelRatio(1); renderer.setSize(160, 160, false); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.86);
        }, id);
        fs.writeFileSync(OUT + id + '.jpg', Buffer.from(d.split(',')[1], 'base64'));
    }
    console.log(ids.join()); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

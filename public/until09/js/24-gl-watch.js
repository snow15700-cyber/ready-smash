// 🩺 3D 화면 진단 (12/6 '네온 출근길에서 화면이 하얗게 / 깜빡' 제보 — 그 기기에서 원인을 알려고)
//  · 그래픽 메모리 부족으로 3D가 꺼지면(context lost) · 셰이더(그래픽 프로그램)가 안 만들어지면 화면 위에 작은 알림 + 오른쪽 아래 진단 글
(function () {
    const box = document.createElement('div');
    box.id = 'glDiag';
    box.style.cssText = 'position:absolute;right:6px;bottom:6px;z-index:300;max-width:70%;padding:4px 8px;border-radius:8px;background:rgba(0,0,0,.75);color:#fff;font:600 10.5px/1.4 sans-serif;pointer-events:none;display:none;white-space:pre-wrap';
    document.getElementById('game-container').appendChild(box);
    const notes = [];
    const note = t => { if (notes.includes(t)) return; notes.push(t); box.textContent = '🩺 ' + notes.slice(-4).join('\n🩺 '); box.style.display = 'block'; };
    let lost = 0;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost++; Use.err('3D가 꺼짐'); note(`3D 꺼짐 ${lost}번 (그래픽 메모리 부족)`); try { showToast('⚠️ 그래픽 메모리가 부족해 3D가 잠깐 꺼졌어요'); } catch (er) {} });
    canvas.addEventListener('webglcontextrestored', () => note('3D 다시 켜짐'));
    const ce = console.error;
    console.error = function (...a) {
        const m = a.map(String).join(' ');
        if (/WebGL|THREE\.|shader|GL_/i.test(m)) note('그래픽 오류: ' + m.replace(/\s+/g, ' ').slice(0, 90));
        return ce.apply(this, a);
    };
    try {
        const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
        window.__glInfo = { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', vtxUniforms: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), webgl2: renderer.capabilities.isWebGL2 };
        if (new URLSearchParams(location.search).has('gl')) note(`GPU ${__glInfo.gpu} · 꼭짓점 칸 ${__glInfo.vtxUniforms} · WebGL${__glInfo.webgl2 ? 2 : 1}`);
    } catch (e) {}
})();

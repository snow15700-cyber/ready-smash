/* 06b-merge.js — 그리기 횟수 줄이기 도구 (12/27 렉 고치기, docs/dev/commute/gaiden.md 3-12장)
   모양은 그대로, 같은 재질끼리 한 덩어리로 합쳐 그래픽카드에 보내는 횟수만 줄임.
     MergeKit.group(root)            움직이지 않는 묶음(차·차선) 안의 조각을 재질별로 합침 (userData.keep = 따로 둠)
     MergeKit.scrollBatch(items, …)  흐르는 풍경: 물체마다 흐르고 숨는 규칙은 그대로 두고 그리기만 합침 */
(function () {
const v = new THREE.Vector3(), nm = new THREE.Matrix3();

// 재질 하나에 모을 그릇
const bucket = () => ({ pos: [], nor: [], uv: [], idx: [] });
// mesh의 (재질별) 조각을 matrix 자리로 옮겨 담음. 담은 [재질, 시작, 개수] 목록을 돌려줌
function pour(mesh, matrix, buckets) {
    const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, I = g.index, out = [];
    const many = Array.isArray(mesh.material), total = I ? I.count : P.count;
    const groups = many ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    nm.getNormalMatrix(matrix);
    const flip = matrix.determinant() < 0;
    groups.forEach(gr => {
        const mat = many ? mesh.material[gr.materialIndex] : mesh.material;
        if (!buckets.has(mat)) buckets.set(mat, bucket());
        const b = buckets.get(mat), map = new Map(), from = b.idx.length;
        const vert = i => {
            if (map.has(i)) return map.get(i);
            const k = b.pos.length / 3; map.set(i, k);
            v.fromBufferAttribute(P, i).applyMatrix4(matrix); b.pos.push(v.x, v.y, v.z);
            if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.nor.push(v.x, v.y, v.z); } else b.nor.push(0, 1, 0);
            if (T) b.uv.push(T.getX(i), T.getY(i)); else b.uv.push(0, 0);
            return k;
        };
        const end = Math.min(total, gr.start + gr.count);
        for (let i = gr.start; i < end; i += 3) {
            const t = [0, 1, 2].map(j => vert(I ? I.getX(i + j) : i + j));
            if (flip) t.reverse();
            b.idx.push(t[0], t[1], t[2]);
        }
        out.push([mat, from, b.idx.length - from]);
    });
    return out;
}
function attrs(geo, b) {
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
}
const plain = o => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh;
const kept = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (p.userData.keep || !p.visible) return true; return false; };

function group(root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4();
    const sets = [new Map(), new Map()], list = [];   // [그림자 없음, 그림자 있음]
    root.traverse(o => { if (o !== root && plain(o) && !kept(o, root)) list.push(o); });
    list.forEach(o => pour(o, rel.multiplyMatrices(inv, o.matrixWorld), sets[o.castShadow ? 1 : 0]));
    const old = new Set(list.map(o => o.geometry));
    list.forEach(o => { if (!o.parent) return; const hold = o.children.filter(c => !list.includes(c)); hold.forEach(c => root.attach(c)); o.parent.remove(o); });
    old.forEach(g => g.dispose());
    sets.forEach((set, cast) => set.forEach((b, mat) => {
        const geo = new THREE.BufferGeometry(); attrs(geo, b); geo.setIndex(b.idx); geo.computeBoundingSphere(); geo.userData.shared = true;
        const m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; root.add(m);
    }));
    return root;
}

/* 흐르는 풍경 합치기
   items = position.z가 매 프레임 같은 만큼 커지고 지나가면 span만큼 뒤로 가는 물체들, visible = 지금 보일지.
   items는 계산용으로 그대로 쓰고(스프라이트·반투명처럼 못 합치는 것은 그 안에 남음), 합친 덩어리는
   '몇 칸 어긋났나'마다 하나씩 두어 같은 자리에 그림. 보이는 물체가 바뀐 때만 그릴 목록을 다시 씀.
   mix(06c-road-mix.js)를 주면 섞이는 물체들: 한 칸 = 토막 길이, 합칠 때 자리는 섞기 전 자리(userData.home).
   이때는 덩어리를 하나만 두고, 새로 나타난 토막의 꼭짓점 z를 옮겨 적음 (약 1초에 한 번) → 재질마다 한 번에 그림 */
function scrollBatch(items, parent, span, mix) {
    const step = mix ? mix.SEG : span, TURNS = mix ? 1 : 3, slot = new Map();   // 어긋난 칸 → 덩어리 번호
    const buckets = new Map(), info = [];
    parent.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert(), rel = new THREE.Matrix4();
    items.forEach(o => {
        const parts = [], list = [];
        if (mix) o.position.z = o.userData.home;
        const vis = o.visible; o.visible = true; o.updateMatrixWorld(true);
        o.traverse(c => { if (plain(c) && !kept(c, o)) list.push(c); });
        list.forEach(c => parts.push(...pour(c, rel.multiplyMatrices(inv, c.matrixWorld), buckets)));
        list.forEach(c => { if (c !== o) c.parent.remove(c); c.geometry.dispose(); });
        o.visible = vis;
        let left = 0; o.traverse(c => { if (c !== o && (c.isMesh || c.isSprite || c.isLine || c.isPoints)) left++; });
        if (!left && list.length && o.parent) o.parent.remove(o);
        info.push({ o, z0: o.position.z, parts, key: null });
    });
    const sets = new Map();   // 재질 → { src, turns: [덩어리들] }
    buckets.forEach((b, mat) => {
        const base = new THREE.BufferGeometry(); attrs(base, b);
        const src = new Uint32Array(b.idx);
        const turns = Array.from({ length: TURNS }, () => {
            const geo = new THREE.BufferGeometry();
            ['position', 'normal', 'uv'].forEach(k => geo.setAttribute(k, base.attributes[k]));
            const ix = new THREE.BufferAttribute(new Uint32Array(src.length), 1); ix.setUsage(THREE.DynamicDrawUsage); geo.setIndex(ix); geo.setDrawRange(0, 0);
            const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; parent.add(m);
            return m;
        });
        sets.set(mat, { src, turns, z: mix && Float32Array.from({ length: base.attributes.position.count }, (_, i) => base.attributes.position.getZ(i)) });
    });
    function shift([mat, from, n], dz) {   // 한 물체의 꼭짓점을 dz만큼 옮긴 자리로
        const S = sets.get(mat), pos = S.turns[0].geometry.attributes.position;
        let lo = Infinity, hi = -1; for (let i = from; i < from + n; i++) { const v = S.src[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
        for (let v = lo; v <= hi; v++) pos.setZ(v, S.z[v] + dz);
        pos.needsUpdate = true;
    }
    function sync() {
        if (!info.length) return;
        const s = mix ? mix.S : (((info[0].o.position.z - info[0].z0) % span) + span) % span, dirty = new Set();
        info.forEach(t => {
            const key = t.o.visible ? Math.round((t.o.position.z - t.z0 - s) / step) : null;
            if (key !== t.key) { t.key = key; t.parts.forEach(p => dirty.add(p[0])); }
        });
        if (dirty.size) {
            const live = new Set(info.map(t => t.key)); live.delete(null);
            slot.forEach((n, k) => { if (!live.has(k)) slot.delete(k); });
            live.forEach(k => { if (slot.has(k)) return; const used = new Set(slot.values()); let n = 0; while (used.has(n)) n++; slot.set(k, mix ? 0 : n); });
            if (mix) info.forEach(t => { if (t.key != null && t.key !== t.at) { t.at = t.key; t.parts.forEach(p => shift(p, t.key * step)); } });
            const order = info.filter(t => t.key != null).sort((a, b) => b.o.position.z - a.o.position.z);   // 가까운 것부터 (가려진 곳을 덜 칠함)
            const fill = new Map(); dirty.forEach(m => fill.set(m, new Array(TURNS).fill(0)));
            order.forEach(t => t.parts.forEach(([mat, from, n]) => {
                const f = fill.get(mat); if (!f) return;
                const S = sets.get(mat), k = slot.get(t.key);
                S.turns[k].geometry.index.array.set(S.src.subarray(from, from + n), f[k]); f[k] += n;
            }));
            fill.forEach((f, mat) => sets.get(mat).turns.forEach((m, k) => {
                m.visible = f[k] > 0; m.geometry.setDrawRange(0, f[k]);
                if (f[k]) { m.geometry.index.updateRange.count = f[k]; m.geometry.index.needsUpdate = true; }
            }));
        }
        if (mix) sets.forEach(S => { S.turns[0].position.z = s; });
        else slot.forEach((n, k) => sets.forEach(S => { S.turns[n].position.z = s + k * step; }));
    }
    if (mix) mix.move(0);
    sync();
    return { sync };
}
window.MergeKit = { group, scrollBatch };
})();

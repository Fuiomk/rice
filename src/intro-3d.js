import * as THREE from './vendor/three.module.min.js';

/* =========================================================================
   fuiomk @ BNE 个人终端 — Three.js 3D 极简几何星网背景
   - 双层线框二十面体 + 3D 空间星座连线节点矩阵
   - 实时联动全站明暗模式（Light/Dark）与四角色主题色
   - 极低功耗：低面数几何体 + 隐藏标签页自动休眠 + WebGL 失败静默降级
   ========================================================================= */

const ACCENT_HEX = {
    reimu: 0xe11d48,
    cirno: 0x0ea5e9,
    marisa: 0xd97706,
    yuyuko: 0x9333ea,
};

function getThemeColors() {
    const accentKey = document.documentElement.dataset.accent || 'reimu';
    const isDark = document.documentElement.dataset.theme === 'dark';
    const accent = ACCENT_HEX[accentKey] || ACCENT_HEX.reimu;
    return {
        accent,
        isDark,
        wireOpacity: isDark ? 0.24 : 0.16,
        lineOpacity: isDark ? 0.22 : 0.14,
        nodeOpacity: isDark ? 0.72 : 0.5,
    };
}

function initIntro3D() {
    const host = document.getElementById('intro3dBg');
    if (!host) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (_) {
        return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0, 0, 12);

    const cfg = getThemeColors();
    const targetAccent = new THREE.Color(cfg.accent);
    const currentAccent = new THREE.Color(cfg.accent);

    // 1. Two floating subtle wireframe polyhedra framing the left/right edges
    const polyGroup = new THREE.Group();
    scene.add(polyGroup);

    const wireMatA = new THREE.MeshBasicMaterial({
        color: currentAccent,
        wireframe: true,
        transparent: true,
        opacity: cfg.wireOpacity,
    });
    const polyLeft = new THREE.Mesh(new THREE.IcosahedronGeometry(2.7, 1), wireMatA);
    polyLeft.position.set(-7.6, 2.2, -3.5);
    polyGroup.add(polyLeft);

    const wireMatB = new THREE.MeshBasicMaterial({
        color: currentAccent,
        wireframe: true,
        transparent: true,
        opacity: cfg.wireOpacity * 0.85,
    });
    const polyRight = new THREE.Mesh(new THREE.OctahedronGeometry(2.3, 1), wireMatB);
    polyRight.position.set(7.8, -2.4, -4.2);
    polyGroup.add(polyRight);

    // 2. 3D Floating Constellation Nodes + Proximity Edges
    const NODE_COUNT = 72;
    const nodes = [];
    const nodePos = new Float32Array(NODE_COUNT * 3);
    for (let i = 0; i < NODE_COUNT; i++) {
        const x = (Math.random() - 0.5) * 22;
        const y = (Math.random() - 0.5) * 14;
        const z = (Math.random() - 0.5) * 8 - 2;
        nodes.push({
            x, y, z,
            vx: (Math.random() - 0.5) * 0.22,
            vy: (Math.random() - 0.5) * 0.18,
            vz: (Math.random() - 0.5) * 0.14,
        });
        nodePos[i * 3] = x;
        nodePos[i * 3 + 1] = y;
        nodePos[i * 3 + 2] = z;
    }

    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
    const nodeMat = new THREE.PointsMaterial({
        color: currentAccent,
        size: 0.12,
        transparent: true,
        opacity: cfg.nodeOpacity,
        depthWrite: false,
    });
    const nodePoints = new THREE.Points(nodeGeo, nodeMat);
    scene.add(nodePoints);

    const MAX_LINKS = 260;
    const linkPos = new Float32Array(MAX_LINKS * 6);
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
    linkGeo.setDrawRange(0, 0);
    const linkMat = new THREE.LineBasicMaterial({
        color: currentAccent,
        transparent: true,
        opacity: cfg.lineOpacity,
        depthWrite: false,
    });
    const linkLines = new THREE.LineSegments(linkGeo, linkMat);
    scene.add(linkLines);

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    function syncTheme() {
        const next = getThemeColors();
        targetAccent.setHex(next.accent);
        wireMatA.opacity = next.wireOpacity;
        wireMatB.opacity = next.wireOpacity * 0.85;
        nodeMat.opacity = next.nodeOpacity;
        linkMat.opacity = next.lineOpacity;
    }

    const mo = new MutationObserver(syncTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-accent', 'data-theme'] });

    window.addEventListener('pointermove', (e) => {
        pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        pointerY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    }, { passive: true });

    function resize() {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }
    window.addEventListener('resize', resize, { passive: true });
    resize();

    // Hide duplicate 2D petals on intro page when 3D WebGL is active
    document.querySelectorAll('.gensokyo-petals').forEach((el) => { el.style.display = 'none'; });

    let rafId = 0;
    let lastNow = performance.now();

    function tick(now) {
        if (document.hidden) {
            rafId = 0;
            return;
        }
        const dt = Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;

        currentAccent.lerp(targetAccent, Math.min(1, dt * 4));
        wireMatA.color.copy(currentAccent);
        wireMatB.color.copy(currentAccent);
        nodeMat.color.copy(currentAccent);
        linkMat.color.copy(currentAccent);

        smoothX += (pointerX - smoothX) * Math.min(1, dt * 3.5);
        smoothY += (pointerY - smoothY) * Math.min(1, dt * 3.5);
        camera.position.x = smoothX * 0.9;
        camera.position.y = smoothY * 0.6;
        camera.lookAt(0, 0, -1);

        polyLeft.rotation.x += dt * 0.14;
        polyLeft.rotation.y += dt * 0.2;
        polyRight.rotation.x -= dt * 0.16;
        polyRight.rotation.y += dt * 0.15;

        const pAttr = nodeGeo.getAttribute('position');
        for (let i = 0; i < NODE_COUNT; i++) {
            const n = nodes[i];
            n.x += n.vx * dt;
            n.y += n.vy * dt;
            n.z += n.vz * dt;
            if (n.x > 11 || n.x < -11) n.vx *= -1;
            if (n.y > 7 || n.y < -7) n.vy *= -1;
            if (n.z > 2 || n.z < -6) n.vz *= -1;
            pAttr.setXYZ(i, n.x, n.y, n.z);
        }
        pAttr.needsUpdate = true;

        // Recompute proximity constellation links
        let segs = 0;
        const maxDistSq = 3.6 * 3.6;
        for (let i = 0; i < NODE_COUNT && segs < MAX_LINKS; i++) {
            const a = nodes[i];
            for (let j = i + 1; j < NODE_COUNT && segs < MAX_LINKS; j++) {
                const b = nodes[j];
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const dz = a.z - b.z;
                if (dx * dx + dy * dy + dz * dz < maxDistSq) {
                    const o = segs * 6;
                    linkPos[o] = a.x;
                    linkPos[o + 1] = a.y;
                    linkPos[o + 2] = a.z;
                    linkPos[o + 3] = b.x;
                    linkPos[o + 4] = b.y;
                    linkPos[o + 5] = b.z;
                    segs++;
                }
            }
        }
        linkGeo.setDrawRange(0, segs * 2);
        linkGeo.getAttribute('position').needsUpdate = true;

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(tick);
    }

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !rafId) {
            lastNow = performance.now();
            rafId = requestAnimationFrame(tick);
        }
    });

    rafId = requestAnimationFrame(tick);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIntro3D);
} else {
    initIntro3D();
}

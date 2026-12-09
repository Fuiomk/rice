import * as THREE from './vendor/three.module.min.js';

/* =========================================================================
   幻想乡 · Three.js 3D 结界星仪 & 角色圣物交互舞台
   - 五位角色专属 3D 圣物（芙兰七彩晶翼 / 灵梦阴阳玉御札 / 琪露诺六瓣冰晶 /
     魔理沙八卦星核 / 幽幽子反魂蝶阵）
   - 程序化 1024px 东方结界魔法阵 CanvasTexture + 陀螺能量环
   - 自定义 GLSL 樱花光尘粒子场 + 动态结界波纹地平线网格
   - 支持点击 3D 符卡冲击波 + 全屏 360° 拖拽/缩放沉浸观赏模式
   ========================================================================= */

const HERO_PROFILES = {
    flandre: {
        seal: '紅魔',
        primary: 0xf43f5e,
        secondary: 0xfbbf24,
        glow: 0xff6b9d,
        petalA: 0xff85a1,
        petalB: 0xfef08a,
        ringColor: 0xfb7185,
        waveColor: 0xe11d48,
    },
    reimu: {
        seal: '博丽',
        primary: 0xe11d48,
        secondary: 0xffffff,
        glow: 0xff94b2,
        petalA: 0xffb3c7,
        petalB: 0xffe4ec,
        ringColor: 0xf43f5e,
        waveColor: 0xbe123c,
    },
    cirno: {
        seal: '氷精',
        primary: 0x0ea5e9,
        secondary: 0xa5f3fc,
        glow: 0x38bdf8,
        petalA: 0x7dd3fc,
        petalB: 0xe0f2fe,
        ringColor: 0x38bdf8,
        waveColor: 0x0284c7,
    },
    marisa: {
        seal: '魔理',
        primary: 0xf59e0b,
        secondary: 0xfef08a,
        glow: 0xfcd34d,
        petalA: 0xfde047,
        petalB: 0xffffff,
        ringColor: 0xfbbf24,
        waveColor: 0xd97706,
    },
    yuyuko: {
        seal: '幽冥',
        primary: 0xa855f7,
        secondary: 0xf5d0fe,
        glow: 0xd946ef,
        petalA: 0xf9a8d4,
        petalB: 0xd8b4fe,
        ringColor: 0xc084fc,
        waveColor: 0x9333ea,
    },
};

const FLANDRE_WING_COLORS = [
    0x38bdf8, // cyan
    0x3b82f6, // blue
    0xa855f7, // purple
    0xf43f5e, // crimson
    0xf97316, // orange
    0xfacc15, // yellow
    0x22c55e, // emerald
];

function createMagicCircleTexture(sealChar, hexColor) {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;
    const col = new THREE.Color(hexColor);
    const rgb = `${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}`;

    ctx.clearRect(0, 0, size, size);

    // Subtle radial aura (fades cleanly to 0 before plane edge)
    const grad = ctx.createRadialGradient(c, c, 24, c, c, c * 0.86);
    grad.addColorStop(0, `rgba(${rgb}, 0.24)`);
    grad.addColorStop(0.48, `rgba(${rgb}, 0.08)`);
    grad.addColorStop(0.78, `rgba(${rgb}, 0.03)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, c * 0.86, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(${rgb}, 0.92)`;
    ctx.shadowColor = `rgba(${rgb}, 0.85)`;
    ctx.shadowBlur = 14;

    // Outer double ring
    [468, 444, 378, 358, 224, 152].forEach((r, idx) => {
        ctx.lineWidth = idx === 0 || idx === 2 ? 4 : 2;
        ctx.beginPath();
        ctx.arc(c, c, r, 0, Math.PI * 2);
        ctx.stroke();
    });

    // Dashed energy ring
    ctx.save();
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(255, 255, 255, 0.72)`;
    ctx.beginPath();
    ctx.arc(c, c, 412, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 8-pointed Touhou sacred star (two rotated squares)
    const drawPolygon = (sides, radius, rot, lw) => {
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i <= sides; i++) {
            const a = rot + (i / sides) * Math.PI * 2;
            const x = c + Math.cos(a) * radius;
            const y = c + Math.sin(a) * radius;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
    };
    drawPolygon(4, 356, 0, 3);
    drawPolygon(4, 356, Math.PI / 4, 3);
    drawPolygon(8, 224, Math.PI / 8, 2);

    // 48 cardinal + compass ticks around the outer band
    for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const inner = i % 6 === 0 ? 444 : 454;
        ctx.lineWidth = i % 6 === 0 ? 3.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * inner, c + Math.sin(a) * inner);
        ctx.lineTo(c + Math.cos(a) * 468, c + Math.sin(a) * 468);
        ctx.stroke();
    }

    // 8 mini orbital nodes around ring
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const nx = c + Math.cos(a) * 358;
        const ny = c + Math.sin(a) * 358;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(nx, ny, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${rgb}, 0.9)`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(nx, ny, 19, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Rune glyphs along the band
    const glyphs = ['博', '麗', '結', '界', '幻', '想', '符', '卡'];
    ctx.font = '700 28px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    for (let i = 0; i < glyphs.length; i++) {
        const a = (i / glyphs.length) * Math.PI * 2 - Math.PI / 2;
        ctx.save();
        ctx.translate(c + Math.cos(a) * 412, c + Math.sin(a) * 412);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(glyphs[i], 0, 0);
        ctx.restore();
    }

    // Center seal mark
    ctx.font = '900 84px "Noto Serif SC", serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillText(sealChar || '幻想', c, c + 4);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function createYinYangTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const r = size / 2;

    // White base
    ctx.fillStyle = '#fff5f7';
    ctx.fillRect(0, 0, size, size);

    // Crimson half
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(r, r, r, -Math.PI / 2, Math.PI / 2);
    ctx.fill();

    // Top crimson lobe
    ctx.beginPath();
    ctx.arc(r, r * 0.5, r * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Bottom white lobe
    ctx.fillStyle = '#fff5f7';
    ctx.beginPath();
    ctx.arc(r, r * 1.5, r * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Dots
    ctx.fillStyle = '#fff5f7';
    ctx.beginPath();
    ctx.arc(r, r * 0.5, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(r, r * 1.5, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createOfudaTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff8f5';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 108, 236);
    ctx.fillStyle = '#be123c';
    ctx.font = '900 44px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('博', 64, 72);
    ctx.fillText('麗', 64, 132);
    ctx.fillText('封', 64, 192);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function buildStarGeometry(outerR = 0.28, innerR = 0.12, depth = 0.08) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 2,
    });
}

function buildCoreRelic(heroKey, profile) {
    const group = new THREE.Group();
    group.userData.heroKey = heroKey;
    group.userData.animParts = [];

    if (heroKey === 'flandre') {
        // Central scarlet crystal prism
        const coreMat = new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            emissive: 0x9f1239,
            emissiveIntensity: 0.9,
            roughness: 0.14,
            metalness: 0.55,
            flatShading: true,
        });
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), coreMat);
        group.add(core);

        const wire = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.92, 0),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, wireframe: true, transparent: true, opacity: 0.45 })
        );
        group.add(wire);
        group.userData.animParts.push({ mesh: wire, kind: 'spinReverse' });

        // Iconic 7-color floating crystal wings arc!
        const wingMatBase = new THREE.OctahedronGeometry(0.22, 0);
        FLANDRE_WING_COLORS.forEach((col, i) => {
            const t = (i - 3) / 3; // -1 .. +1
            const angle = t * 1.42;
            const radius = 1.78 + Math.abs(t) * 0.26;
            const shardMat = new THREE.MeshStandardMaterial({
                color: col,
                emissive: col,
                emissiveIntensity: 0.72,
                roughness: 0.12,
                metalness: 0.35,
                flatShading: true,
            });
            const shard = new THREE.Mesh(wingMatBase, shardMat);
            shard.scale.set(0.56, 1.5, 0.42);
            const bx = Math.sin(angle) * radius;
            const by = Math.cos(angle) * 0.78 - 0.12;
            const bz = -Math.abs(t) * 0.52;
            shard.position.set(bx, by, bz);
            shard.rotation.z = -angle * 0.72;
            group.add(shard);
            group.userData.animParts.push({ mesh: shard, kind: 'bob', baseY: by, phase: i * 0.75 });
        });
        return group;
    }

    if (heroKey === 'reimu') {
        // 3D Yin-Yang Orb + 4 Orbiting Ofuda Talismans
        const yyTex = createYinYangTexture();
        const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.76, 36, 36),
            new THREE.MeshStandardMaterial({
                map: yyTex,
                emissive: 0x881337,
                emissiveIntensity: 0.35,
                roughness: 0.18,
                metalness: 0.25,
            })
        );
        group.add(orb);
        group.userData.animParts.push({ mesh: orb, kind: 'spinSlow' });

        const ofudaTex = createOfudaTexture();
        const ofudaGeo = new THREE.BoxGeometry(0.32, 0.62, 0.025);
        const ofudaMat = new THREE.MeshStandardMaterial({
            map: ofudaTex,
            emissive: 0xf43f5e,
            emissiveIntensity: 0.25,
            roughness: 0.35,
        });
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const card = new THREE.Mesh(ofudaGeo, ofudaMat);
            card.position.set(Math.cos(a) * 1.48, Math.sin(a) * 0.25, Math.sin(a) * 1.48);
            card.lookAt(0, 0, 0);
            group.add(card);
            group.userData.animParts.push({ mesh: card, kind: 'orbit', radius: 1.48, angle: a, speed: 0.65 });
        }
        return group;
    }

    if (heroKey === 'cirno') {
        // 6-petal crystalline ice diamond core
        const iceMat = new THREE.MeshStandardMaterial({
            color: 0xbae6fd,
            emissive: 0x0284c7,
            emissiveIntensity: 0.72,
            roughness: 0.08,
            metalness: 0.45,
            flatShading: true,
        });
        const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), iceMat);
        group.add(core);

        const crystalGeo = new THREE.ConeGeometry(0.18, 0.95, 4);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const pivot = new THREE.Group();
            const spike = new THREE.Mesh(crystalGeo, iceMat);
            spike.position.y = 1.15;
            pivot.add(spike);
            pivot.rotation.z = a;
            group.add(pivot);
            group.userData.animParts.push({ mesh: spike, kind: 'pulseY', baseY: 1.15, phase: i * 1.05 });
        }
        return group;
    }

    if (heroKey === 'marisa') {
        // Mini-Hakkero golden octagonal core + 5 orbiting 3D stars
        const hakkeroMat = new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xd97706,
            emissiveIntensity: 0.78,
            roughness: 0.2,
            metalness: 0.68,
            flatShading: true,
        });
        const hakkero = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.28, 8), hakkeroMat);
        hakkero.rotation.x = Math.PI / 2;
        group.add(hakkero);

        const starGeo = buildStarGeometry(0.26, 0.11, 0.06);
        starGeo.center();
        const starColors = [0xfef08a, 0x38bdf8, 0xf43f5e, 0xa855f7, 0x4ade80];
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const sMat = new THREE.MeshStandardMaterial({
                color: starColors[i],
                emissive: starColors[i],
                emissiveIntensity: 0.75,
                roughness: 0.15,
                metalness: 0.4,
            });
            const star = new THREE.Mesh(starGeo, sMat);
            star.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
            group.add(star);
            group.userData.animParts.push({ mesh: star, kind: 'starSpin', angle: a, radius: 1.42 });
        }
        return group;
    }

    // yuyuko: Sakura-violet lotus crystal + 6 animated flapping 3D spirit butterflies
    const lotusMat = new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.8,
        roughness: 0.16,
        metalness: 0.4,
        flatShading: true,
    });
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 0), lotusMat);
    group.add(core);

    const wingGeo = new THREE.CircleGeometry(0.24, 5);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const bGroup = new THREE.Group();
        const bMat = new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xf9a8d4 : 0xd8b4fe,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.88,
        });
        const leftW = new THREE.Mesh(wingGeo, bMat);
        leftW.position.x = -0.14;
        leftW.scale.set(1, 1.3, 1);
        const rightW = new THREE.Mesh(wingGeo, bMat);
        rightW.position.x = 0.14;
        rightW.scale.set(1, 1.3, 1);
        bGroup.add(leftW, rightW);
        bGroup.position.set(Math.cos(a) * 1.45, Math.sin(a * 2) * 0.45, Math.sin(a) * 1.45);
        group.add(bGroup);
        group.userData.animParts.push({
            mesh: bGroup,
            leftW,
            rightW,
            kind: 'butterfly',
            angle: a,
            radius: 1.45,
            phase: i * 1.1,
        });
    }
    return group;
}

function initGensokyo3D() {
    const heroSection = document.getElementById('heroStage') || document.querySelector('.stage-hero');
    const host = document.getElementById('hero3dHost');
    if (!heroSection || !host) return;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
    } catch (_) {
        return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x09090d, 0.044);

    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
    camera.position.set(0, 0.45, 8.2);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.5);
    rimLight.position.set(4, 6, 5);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xf43f5e, 3.8, 15, 1.35);
    coreLight.position.set(0, 0.5, 1.4);
    scene.add(coreLight);

    // Master Relic Stage Group (monumental upper-center focal point)
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // 1. Sacred Magic Circle Plane
    let activeHeroKey = 'flandre';
    let profile = HERO_PROFILES[activeHeroKey];

    const circleGeo = new THREE.PlaneGeometry(5.8, 5.8);
    const circleMat = new THREE.MeshBasicMaterial({
        map: createMagicCircleTexture(profile.seal, profile.primary),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
    });
    const magicCircle = new THREE.Mesh(circleGeo, circleMat);
    magicCircle.position.z = -1.0;
    stageGroup.add(magicCircle);

    // 2. Three Counter-Rotating Gyroscopic Energy Rings + Satellite Familiar Orbs
    const gyroGroup = new THREE.Group();
    stageGroup.add(gyroGroup);

    const ringConfigs = [
        { r: 2.08, tube: 0.022, tiltX: 0.65, tiltY: 0.25, speed: 0.42 },
        { r: 2.42, tube: 0.015, tiltX: -0.55, tiltY: 0.72, speed: -0.31 },
        { r: 2.78, tube: 0.011, tiltX: 0.95, tiltY: -0.4, speed: 0.22 },
    ];
    const rings = [];
    const ringMaterials = [];
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    ringConfigs.forEach((cfg, idx) => {
        const pivot = new THREE.Group();
        pivot.rotation.set(cfg.tiltX, cfg.tiltY, 0);
        const mat = new THREE.MeshStandardMaterial({
            color: profile.ringColor,
            emissive: profile.primary,
            emissiveIntensity: 0.95,
            roughness: 0.2,
            metalness: 0.7,
            transparent: true,
            opacity: 0.8 - idx * 0.12,
        });
        ringMaterials.push(mat);
        const torus = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 12, 96), mat);
        pivot.add(torus);

        for (let s = 0; s < 2; s++) {
            const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), orbMat);
            const a = s * Math.PI + idx;
            sat.position.set(Math.cos(a) * cfg.r, Math.sin(a) * cfg.r, 0);
            pivot.add(sat);
        }
        gyroGroup.add(pivot);
        rings.push({ pivot, speed: cfg.speed });
    });

    // 3. Character-Specific Core Artifact
    const coreHolder = new THREE.Group();
    stageGroup.add(coreHolder);
    let currentCore = buildCoreRelic(activeHeroKey, profile);
    coreHolder.add(currentCore);
    let morphScale = 1;
    let morphImpulse = 0;

    // 4. Custom GLSL Undulating 3D Energy Horizon Wave Mesh
    const waveUniforms = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(profile.waveColor) },
        uHighlight: { value: new THREE.Color(profile.secondary) },
        uPulse: { value: 0 },
    };
    const waveGeo = new THREE.PlaneGeometry(26, 16, 76, 46);
    const waveMat = new THREE.ShaderMaterial({
        uniforms: waveUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        wireframe: true,
        vertexShader: `
            uniform float uTime;
            uniform float uPulse;
            varying float vElev;
            varying float vDist;
            void main() {
                vec3 p = position;
                float d = length(p.xy);
                float w1 = sin(p.x * 0.45 + uTime * 0.85) * cos(p.y * 0.4 - uTime * 0.65) * 0.44;
                float w2 = sin(d * 1.1 - uTime * 2.1) * (0.14 + uPulse * 0.65);
                p.z += w1 + w2;
                vElev = p.z;
                vDist = d;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uHighlight;
            varying float vElev;
            varying float vDist;
            void main() {
                float fade = smoothstep(12.0, 2.0, vDist);
                vec3 col = mix(uColor, uHighlight, smoothstep(-0.35, 0.55, vElev));
                float alpha = fade * (0.14 + smoothstep(-0.2, 0.6, vElev) * 0.22);
                gl_FragColor = vec4(col, alpha);
            }
        `,
    });
    const horizonWave = new THREE.Mesh(waveGeo, waveMat);
    horizonWave.rotation.x = -Math.PI * 0.44;
    horizonWave.position.set(0, -2.55, -2.2);
    scene.add(horizonWave);

    // 5. Custom GLSL 3D Spirit Stardust
    const PARTICLE_COUNT = 1050;
    const pPos = new Float32Array(PARTICLE_COUNT * 3);
    const pScale = new Float32Array(PARTICLE_COUNT);
    const pSeed = new Float32Array(PARTICLE_COUNT);
    const pMix = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const r = 1.6 + Math.pow(Math.random(), 0.72) * 12.0;
        const theta = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.5) * 10.0;
        pPos[i * 3] = Math.cos(theta) * r;
        pPos[i * 3 + 1] = y;
        pPos[i * 3 + 2] = Math.sin(theta) * r - 1.5;
        pScale[i] = 0.55 + Math.random() * 2.1;
        pSeed[i] = Math.random() * 100.0;
        pMix[i] = Math.random();
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aScale', new THREE.BufferAttribute(pScale, 1));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
    pGeo.setAttribute('aMix', new THREE.BufferAttribute(pMix, 1));

    const particleUniforms = {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uColorA: { value: new THREE.Color(profile.petalA) },
        uColorB: { value: new THREE.Color(profile.petalB) },
        uPointer: { value: new THREE.Vector2(0, 0) },
    };

    const pMat = new THREE.ShaderMaterial({
        uniforms: particleUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
            uniform float uTime;
            uniform float uPixelRatio;
            uniform vec2 uPointer;
            attribute float aScale;
            attribute float aSeed;
            attribute float aMix;
            varying float vMix;
            varying float vAlpha;
            void main() {
                vec3 p = position;
                float angle = uTime * (0.07 + aMix * 0.07) + aSeed * 0.05;
                float s = sin(angle);
                float c = cos(angle);
                p.xz = mat2(c, -s, s, c) * p.xz;
                p.y = mod(p.y + 5.0 - uTime * (0.16 + aMix * 0.24) + aSeed, 10.0) - 5.0;
                p.x += sin(uTime * 0.85 + aSeed) * 0.22 + uPointer.x * 0.3;
                p.y += uPointer.y * 0.22;

                vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aSeed * 3.1);
                gl_PointSize = aScale * 24.0 * uPixelRatio * (1.0 / -mvPosition.z) * (0.8 + 0.35 * twinkle);
                vMix = aMix;
                vAlpha = twinkle * smoothstep(20.0, 4.0, -mvPosition.z);
            }
        `,
        fragmentShader: `
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            varying float vMix;
            varying float vAlpha;
            void main() {
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float core = smoothstep(0.5, 0.06, d);
                float halo = pow(1.0 - d * 2.0, 2.2);
                vec3 col = mix(uColorA, uColorB, vMix);
                col += vec3(0.32) * smoothstep(0.22, 0.0, d);
                gl_FragColor = vec4(col, (core * 0.42 + halo * 0.72) * vAlpha);
            }
        `,
    });
    const spiritParticles = new THREE.Points(pGeo, pMat);
    scene.add(spiritParticles);

    // 6. Click / Spell-Card Burst Shockwaves
    const bursts = [];
    const shockGeo = new THREE.RingGeometry(0.18, 0.26, 64);

    function triggerBurst(originVec = null) {
        const origin = originVec ? originVec.clone() : stageGroup.position.clone();

        const shockMat = new THREE.MeshBasicMaterial({
            color: profile.glow,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const ring = new THREE.Mesh(shockGeo, shockMat);
        ring.position.copy(origin);
        ring.lookAt(camera.position);
        scene.add(ring);

        const N = 48;
        const pos = new Float32Array(N * 3);
        const vel = [];
        for (let i = 0; i < N; i++) {
            pos[i * 3] = origin.x;
            pos[i * 3 + 1] = origin.y;
            pos[i * 3 + 2] = origin.z;
            const phi = Math.acos(2 * Math.random() - 1);
            const theta = Math.random() * Math.PI * 2;
            const spd = 1.8 + Math.random() * 3.4;
            vel.push(new THREE.Vector3(
                Math.sin(phi) * Math.cos(theta) * spd,
                Math.sin(phi) * Math.sin(theta) * spd,
                Math.cos(phi) * spd
            ));
        }
        const bGeo = new THREE.BufferGeometry();
        bGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const bMat = new THREE.PointsMaterial({
            color: profile.secondary,
            size: 0.14,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const pts = new THREE.Points(bGeo, bMat);
        scene.add(pts);

        bursts.push({ ring, shockMat, pts, bGeo, bMat, vel, age: 0, maxAge: 1.05 });
        waveUniforms.uPulse.value = 1.0;
        morphImpulse = Math.max(morphImpulse, 0.9);
    }

    const targetColors = {
        primary: new THREE.Color(profile.primary),
        secondary: new THREE.Color(profile.secondary),
        ring: new THREE.Color(profile.ringColor),
        wave: new THREE.Color(profile.waveColor),
        petalA: new THREE.Color(profile.petalA),
        petalB: new THREE.Color(profile.petalB),
    };

    function setHero(heroKey) {
        const key = heroKey in HERO_PROFILES ? heroKey : 'flandre';
        const changed = key !== activeHeroKey;
        activeHeroKey = key;
        profile = HERO_PROFILES[key];

        targetColors.primary.setHex(profile.primary);
        targetColors.secondary.setHex(profile.secondary);
        targetColors.ring.setHex(profile.ringColor);
        targetColors.wave.setHex(profile.waveColor);
        targetColors.petalA.setHex(profile.petalA);
        targetColors.petalB.setHex(profile.petalB);

        const oldMap = circleMat.map;
        circleMat.map = createMagicCircleTexture(profile.seal, profile.primary);
        circleMat.needsUpdate = true;
        if (oldMap) oldMap.dispose();

        if (changed) {
            coreHolder.remove(currentCore);
            currentCore.traverse((obj) => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
                    else obj.material.dispose();
                }
            });
            currentCore = buildCoreRelic(key, profile);
            coreHolder.add(currentCore);
            morphScale = 0.28;
            morphImpulse = 1.3;
            triggerBurst(stageGroup.position);
        }
    }

    // Direct 360° inertial drag orbit + subtle cursor parallax on the opening stage
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let orbitYaw = 0;
    let orbitPitch = 0.06;
    let targetYaw = 0;
    let targetPitch = 0.06;
    let dragging = false;
    let dragMoved = false;
    let lastClientX = 0;
    let lastClientY = 0;

    function updateLayout() {
        const rect = heroSection.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        particleUniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);

        const isWide = w >= 820;
        stageGroup.position.set(0, isWide ? 0.56 : 0.85, 0);
        stageGroup.scale.setScalar(isWide ? 1.04 : 0.78);
    }

    heroSection.addEventListener('pointermove', (e) => {
        const rect = heroSection.getBoundingClientRect();
        pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointerY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);

        if (dragging) {
            const dx = e.clientX - lastClientX;
            const dy = e.clientY - lastClientY;
            if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
            targetYaw -= dx * 0.0075;
            targetPitch = Math.max(-0.55, Math.min(0.65, targetPitch + dy * 0.0055));
            lastClientX = e.clientX;
            lastClientY = e.clientY;
        }
    }, { passive: true });

    heroSection.addEventListener('pointerdown', (e) => {
        if (e.target.closest('a, button, input, .relic-segmented')) return;
        dragging = true;
        dragMoved = false;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
    });

    window.addEventListener('pointerup', (e) => {
        if (!dragging) return;
        dragging = false;
        if (!dragMoved && heroSection.contains(e.target) && !e.target.closest('a, button, input, .relic-segmented')) {
            const rect = heroSection.getBoundingClientRect();
            const ndc = new THREE.Vector2(
                ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
                -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
            );
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(ndc, camera);
            const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
            const hit = new THREE.Vector3();
            if (raycaster.ray.intersectPlane(plane, hit)) {
                triggerBurst(hit);
            } else {
                triggerBurst(stageGroup.position);
            }
        }
    });

    document.addEventListener('gensokyo:herochange', (e) => {
        if (e.detail && e.detail.hero) setHero(e.detail.hero);
    });

    let inView = true;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            inView = entries.some((en) => en.isIntersecting);
            if (inView && !document.hidden && !rafId) {
                lastNow = performance.now();
                rafId = requestAnimationFrame(tick);
            }
        }, { threshold: 0.02 });
        io.observe(heroSection);
    }

    window.addEventListener('resize', updateLayout, { passive: true });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && inView && !rafId) {
            lastNow = performance.now();
            rafId = requestAnimationFrame(tick);
        }
    });

    function tick(now) {
        if (document.hidden || !inView) {
            rafId = 0;
            return;
        }
        const dt = Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;
        elapsed += dt;

        smoothX += (pointerX - smoothX) * Math.min(1, dt * 4);
        smoothY += (pointerY - smoothY) * Math.min(1, dt * 4);
        orbitYaw += (targetYaw - orbitYaw) * Math.min(1, dt * 5.5);
        orbitPitch += (targetPitch - orbitPitch) * Math.min(1, dt * 5.5);

        const radius = 8.4;
        const yaw = orbitYaw + smoothX * 0.14;
        const pitch = orbitPitch + smoothY * 0.08;
        camera.position.x = Math.sin(yaw) * Math.cos(pitch) * radius;
        camera.position.y = Math.sin(pitch) * radius + 0.35;
        camera.position.z = Math.cos(yaw) * Math.cos(pitch) * radius;
        camera.lookAt(0, stageGroup.position.y * 0.65, 0);

        const lerpAmt = Math.min(1, dt * 3.5);
        coreLight.color.lerp(targetColors.primary, lerpAmt);
        coreLight.intensity = 3.4 + Math.sin(elapsed * 2.4) * 0.55 + morphImpulse * 2.2;
        waveUniforms.uColor.value.lerp(targetColors.wave, lerpAmt);
        waveUniforms.uHighlight.value.lerp(targetColors.secondary, lerpAmt);
        particleUniforms.uColorA.value.lerp(targetColors.petalA, lerpAmt);
        particleUniforms.uColorB.value.lerp(targetColors.petalB, lerpAmt);
        ringMaterials.forEach((m) => {
            m.color.lerp(targetColors.ring, lerpAmt);
            m.emissive.lerp(targetColors.primary, lerpAmt);
        });

        magicCircle.rotation.z = -elapsed * 0.16;
        const speedBoost = 1 + morphImpulse * 4.0;
        rings.forEach((r) => {
            r.pivot.rotation.z += dt * r.speed * speedBoost;
            r.pivot.rotation.y += dt * r.speed * 0.42 * speedBoost;
        });

        morphScale += (1 - morphScale) * Math.min(1, dt * 6.5);
        morphImpulse = Math.max(0, morphImpulse - dt * 1.6);
        coreHolder.scale.setScalar(morphScale);
        coreHolder.rotation.y += dt * (0.42 + morphImpulse * 3.4);
        coreHolder.position.y = Math.sin(elapsed * 1.7) * 0.12;

        const parts = currentCore.userData.animParts || [];
        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (p.kind === 'spinReverse') {
                p.mesh.rotation.y -= dt * 0.85;
                p.mesh.rotation.x += dt * 0.4;
            } else if (p.kind === 'spinSlow') {
                p.mesh.rotation.z += dt * 0.52;
            } else if (p.kind === 'bob') {
                p.mesh.position.y = p.baseY + Math.sin(elapsed * 2.3 + p.phase) * 0.09;
                p.mesh.rotation.y += dt * 1.3;
            } else if (p.kind === 'orbit') {
                const a = p.angle + elapsed * p.speed;
                p.mesh.position.set(Math.cos(a) * p.radius, Math.sin(a * 2) * 0.25, Math.sin(a) * p.radius);
                p.mesh.lookAt(0, 0, 0);
            } else if (p.kind === 'pulseY') {
                p.mesh.position.y = p.baseY + Math.sin(elapsed * 2.6 + p.phase) * 0.08;
            } else if (p.kind === 'starSpin') {
                const a = p.angle + elapsed * 0.68;
                p.mesh.position.set(Math.cos(a) * p.radius, Math.sin(a) * p.radius, Math.sin(a * 2) * 0.28);
                p.mesh.rotation.z = elapsed * 2.0;
            } else if (p.kind === 'butterfly') {
                const a = p.angle + elapsed * 0.52;
                p.mesh.position.set(Math.cos(a) * p.radius, Math.sin(elapsed * 1.8 + p.phase) * 0.4, Math.sin(a) * p.radius);
                p.mesh.rotation.y = -a;
                const flap = Math.sin(elapsed * 11 + p.phase) * 0.72;
                p.leftW.rotation.y = flap;
                p.rightW.rotation.y = -flap;
            }
        }

        waveUniforms.uTime.value = elapsed;
        waveUniforms.uPulse.value = Math.max(0, waveUniforms.uPulse.value - dt * 1.4);
        particleUniforms.uTime.value = elapsed;
        particleUniforms.uPointer.value.set(smoothX, smoothY);

        for (let i = bursts.length - 1; i >= 0; i--) {
            const b = bursts[i];
            b.age += dt;
            const t = b.age / b.maxAge;
            if (t >= 1) {
                scene.remove(b.ring, b.pts);
                b.shockMat.dispose();
                b.bGeo.dispose();
                b.bMat.dispose();
                bursts.splice(i, 1);
                continue;
            }
            const easeOut = 1 - Math.pow(1 - t, 3);
            b.ring.scale.setScalar(1 + easeOut * 14);
            b.shockMat.opacity = (1 - t) * 0.85;

            const attr = b.bGeo.getAttribute('position');
            for (let j = 0; j < b.vel.length; j++) {
                const v = b.vel[j];
                attr.setXYZ(
                    j,
                    attr.getX(j) + v.x * dt * (1 - t * 0.55),
                    attr.getY(j) + v.y * dt * (1 - t * 0.55),
                    attr.getZ(j) + v.z * dt * (1 - t * 0.55)
                );
            }
            attr.needsUpdate = true;
            b.bMat.opacity = 1 - t;
        }

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(tick);
    }

    const activeTab = document.querySelector('#heroRelicSegment [aria-selected="true"]');
    if (activeTab && activeTab.dataset.hero) {
        setHero(activeTab.dataset.hero);
    }

    updateLayout();
    lastNow = performance.now();
    rafId = requestAnimationFrame(tick);

    window.GENSOKYO_3D = Object.freeze({
        setHero,
        triggerBurst: () => triggerBurst(stageGroup.position),
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGensokyo3D);
} else {
    initGensokyo3D();
}

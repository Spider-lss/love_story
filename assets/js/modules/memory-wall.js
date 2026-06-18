(function() {
    'use strict';

function initMemoryWall() {
    const stage = document.getElementById('memoryWall');
    if (!stage) return;
    if (stage.__memoryWallReady) return;

    const dataNode = document.getElementById('memory-wall-data');
    const cluster = stage.querySelector('.memory-wall-cluster');
    const empty = stage.querySelector('.memory-wall-empty');
    const hint = stage.querySelector('.memory-wall-hint');
    const fallbackSrc = '/assets/images/Coverloaderror.jpg';

    if (!dataNode) return;

    let sourcePhotos = [];
    try {
        sourcePhotos = JSON.parse(dataNode.textContent || '[]');
    } catch (error) {
        sourcePhotos = [];
    }

    sourcePhotos = sourcePhotos.filter(function (photo) {
        return photo && photo.src;
    });

    if (!sourcePhotos.length) {
        if (empty) empty.textContent = '\u8fd8\u6ca1\u6709\u53ef\u4ee5\u5c55\u793a\u7684\u7167\u7247';
        return;
    }

    if (!window.THREE) {
        if (empty) {
            empty.style.display = 'block';
            empty.textContent = '3D \u76f8\u518c\u52a0\u8f7d\u5931\u8d25\uff0c\u8bf7\u5237\u65b0\u9875\u9762\u6216\u68c0\u67e5\u7f51\u7edc';
        }
        return;
    }

    stage.__memoryWallReady = true;
    if (empty) empty.style.display = 'none';
    if (cluster) cluster.innerHTML = '';
    stage.classList.add('memory-wall-three');
    if (hint) hint.textContent = '\u62d6\u62fd\u65cb\u8f6c \u00b7 \u70b9\u51fb\u7167\u7247\u9884\u89c8';

    const THREE = window.THREE;
    const viewer = createMemoryWallViewer(stage, sourcePhotos, fallbackSrc);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 2000);
    const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
    });
    const heartGroup = new THREE.Group();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const photoMeshes = [];
    const clock = new THREE.Clock();
    const baseNormal = new THREE.Vector3(0, 0, 1);

    let targetRotX = -0.12;
    let targetRotY = 0;
    let currentRotX = targetRotX;
    let currentRotY = targetRotY;
    let isDragging = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let dragDistance = 0;
    let suppressClick = false;
    let zoomScale = 1.0;
    let targetZoom = 1.0;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'memory-wall-three-canvas';
    stage.appendChild(renderer.domElement);
    scene.add(heartGroup);

    if (THREE.SRGBColorSpace && renderer.outputColorSpace !== undefined) {
        renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    function escapeText(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function createMemoryWallViewer(stageEl, photos, fallback) {
        const viewerEl = document.createElement('div');
        viewerEl.className = 'memory-wall-viewer';
        viewerEl.setAttribute('aria-hidden', 'true');
        viewerEl.innerHTML =
            '<div class="memory-wall-viewer-backdrop"></div>' +
            '<div class="memory-wall-viewer-panel" role="dialog" aria-modal="true" aria-label="\u7167\u7247\u9884\u89c8">' +
                '<button class="memory-wall-viewer-close" type="button" aria-label="\u5173\u95ed\u9884\u89c8"><i class="fas fa-times"></i></button>' +
                '<button class="memory-wall-viewer-nav memory-wall-viewer-prev" type="button" aria-label="\u4e0a\u4e00\u5f20"><i class="fas fa-chevron-left"></i></button>' +
                '<figure class="memory-wall-viewer-figure">' +
                    '<img src="" alt="">' +
                    '<figcaption>' +
                        '<strong></strong>' +
                        '<span></span>' +
                        '<small></small>' +
                        '<a class="memory-wall-viewer-link" href="#">\u8fdb\u5165\u76f8\u518c</a>' +
                    '</figcaption>' +
                '</figure>' +
                '<button class="memory-wall-viewer-nav memory-wall-viewer-next" type="button" aria-label="\u4e0b\u4e00\u5f20"><i class="fas fa-chevron-right"></i></button>' +
            '</div>';
        stageEl.appendChild(viewerEl);

        const img = viewerEl.querySelector('img');
        const title = viewerEl.querySelector('figcaption strong');
        const desc = viewerEl.querySelector('figcaption span');
        const date = viewerEl.querySelector('figcaption small');
        const link = viewerEl.querySelector('.memory-wall-viewer-link');
        const close = viewerEl.querySelector('.memory-wall-viewer-close');
        const prev = viewerEl.querySelector('.memory-wall-viewer-prev');
        const next = viewerEl.querySelector('.memory-wall-viewer-next');
        const backdrop = viewerEl.querySelector('.memory-wall-viewer-backdrop');
        let selected = 0;
        let open = false;

        function render() {
            const photo = photos[selected] || photos[0];
            if (!photo) return;
            img.src = photo.src;
            img.alt = photo.title || '\u7231\u60c5\u76f8\u518c';
            title.textContent = photo.title || '\u7231\u60c5\u76f8\u518c';
            desc.textContent = photo.description || '\u6536\u85cf\u5728\u8fd9\u672c\u76f8\u518c\u91cc\u7684\u77ac\u95f4';
            date.textContent = photo.date || '\u6211\u4eec\u7684\u8bb0\u5fc6';
            link.href = photo.url || '#';
        }

        function show(index) {
            selected = (index + photos.length) % photos.length;
            open = true;
            render();
            viewerEl.classList.add('is-open');
            viewerEl.setAttribute('aria-hidden', 'false');
            stageEl.classList.add('is-viewing');
            if (close) close.focus({ preventScroll: true });
        }

        function hide() {
            open = false;
            viewerEl.classList.remove('is-open');
            viewerEl.setAttribute('aria-hidden', 'true');
            stageEl.classList.remove('is-viewing');
        }

        function adjacent(direction) {
            selected = (selected + direction + photos.length) % photos.length;
            render();
        }

        img.addEventListener('error', function () {
            if (img.src.indexOf(fallback) === -1) img.src = fallback;
        });
        close.addEventListener('click', hide);
        backdrop.addEventListener('click', hide);
        prev.addEventListener('click', function () { adjacent(-1); });
        next.addEventListener('click', function () { adjacent(1); });
        document.addEventListener('keydown', function (event) {
            if (!open) return;
            if (event.key === 'Escape') hide();
            if (event.key === 'ArrowLeft') adjacent(-1);
            if (event.key === 'ArrowRight') adjacent(1);
        });

        return {
            open: show,
            isOpen: function () { return open; }
        };
    }

    function roundedRect(ctx, x, y, width, height, radius) {
        const r = Math.min(radius, width / 2, height / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + width, y, x + width, y + height, r);
        ctx.arcTo(x + width, y + height, x, y + height, r);
        ctx.arcTo(x, y + height, x, y, r);
        ctx.arcTo(x, y, x + width, y, r);
        ctx.closePath();
    }

    function drawImageCover(ctx, img, x, y, width, height) {
        const scale = Math.max(width / img.width, height / img.height);
        const sw = width / scale;
        const sh = height / scale;
        const sx = (img.width - sw) / 2;
        const sy = (img.height - sh) / 2;
        ctx.drawImage(img, sx, sy, sw, sh, x, y, width, height);
    }

    function createPhotoTexture(photo) {
        const canvas = document.createElement('canvas');
        const width = 256;
        const height = 336;
        const ctx = canvas.getContext('2d');
        const texture = new THREE.CanvasTexture(canvas);
        canvas.width = width;
        canvas.height = height;

        if (THREE.SRGBColorSpace) {
            texture.colorSpace = THREE.SRGBColorSpace;
        }

        function drawPlaceholder() {
            ctx.clearRect(0, 0, width, height);
            roundedRect(ctx, 8, 8, width - 16, height - 16, 26);
            ctx.fillStyle = 'rgba(255,255,255,0.96)';
            ctx.fill();
            roundedRect(ctx, 22, 24, width - 44, height - 66, 20);
            const gradient = ctx.createLinearGradient(22, 24, width - 22, height - 42);
            gradient.addColorStop(0, '#ffe4ef');
            gradient.addColorStop(0.55, '#f7fbff');
            gradient.addColorStop(1, '#dff8f4');
            ctx.fillStyle = gradient;
            ctx.fill();
            ctx.fillStyle = '#ff5b91';
            ctx.font = 'bold 56px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('\u2665', width / 2, height / 2 - 12);
            texture.needsUpdate = true;
        }

        drawPlaceholder();

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
            ctx.clearRect(0, 0, width, height);
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetY = 8;
            roundedRect(ctx, 8, 8, width - 16, height - 16, 26);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.restore();
            roundedRect(ctx, 20, 22, width - 40, height - 58, 19);
            ctx.save();
            ctx.clip();
            drawImageCover(ctx, img, 20, 22, width - 40, height - 58);
            ctx.restore();
            roundedRect(ctx, 20, 22, width - 40, height - 58, 19);
            ctx.strokeStyle = 'rgba(255,255,255,0.86)';
            ctx.lineWidth = 6;
            ctx.stroke();
            texture.needsUpdate = true;
        };
        img.onerror = function () {
            if (img.src.indexOf(fallbackSrc) === -1) {
                img.src = fallbackSrc;
            }
        };
        img.src = photo.src || fallbackSrc;

        return texture;
    }

    function implicitHeart(radius, vertical, theta) {
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const b = cos * cos + 2.25 * sin * sin;
        const c = cos * cos + 0.1125 * sin * sin;
        const a = b * radius * radius + vertical * vertical - 1;
        return a * a * a - c * radius * radius * vertical * vertical * vertical;
    }

    function solveRadius(vertical, theta) {
        const maxRadius = 1.84;
        const steps = 54;
        let prevR = 0;
        let prevF = implicitHeart(prevR, vertical, theta);
        let lastInside = prevF <= 0 ? 0 : null;
        let low = null;
        let high = null;

        for (let step = 1; step <= steps; step++) {
            const r = (maxRadius * step) / steps;
            const f = implicitHeart(r, vertical, theta);
            if (f <= 0) lastInside = r;
            if (lastInside !== null && prevF <= 0 && f > 0) {
                low = prevR;
                high = r;
                break;
            }
            prevR = r;
            prevF = f;
        }

        if (low === null || high === null) return lastInside;

        for (let i = 0; i < 12; i++) {
            const mid = (low + high) / 2;
            if (implicitHeart(mid, vertical, theta) <= 0) low = mid;
            else high = mid;
        }

        return low;
    }

    function surfaceNormal(x, depth, vertical) {
        const a = x * x + 2.25 * depth * depth + vertical * vertical - 1;
        const a2 = a * a;
        const z2 = vertical * vertical;
        const z3 = z2 * vertical;
        const nx = 6 * x * a2 - 2 * x * z3;
        const nd = 13.5 * depth * a2 - 0.225 * depth * z3;
        const ny = 6 * vertical * a2 - 3 * x * x * z2 - 0.3375 * depth * depth * z2;
        const length = Math.hypot(nx, nd, ny) || 1;
        return new THREE.Vector3(nx / length, ny / length, (nd / length) * 0.86).normalize();
    }

    function generateHeartSurface(count, scale, depthScale) {
        const points = [];
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));
        const frontCount = Math.round(count * 0.62);
        const backCount  = Math.round(count * 0.22);
        const rimCount   = count - frontCount - backCount;
        const thickness  = scale * (depthScale ? 8.6 : 8.0);

        // Heart parametric: x in [-1,1] range scaled, y offset down
        function heart2d(theta) {
            const s = Math.sin(theta);
            const x = 16 * s * s * s;
            const y = 13 * Math.cos(theta)
                    -  5 * Math.cos(2 * theta)
                    -  2 * Math.cos(3 * theta)
                    -      Math.cos(4 * theta);
            return { x: x, y: y };
        }

        // Numerical tangent at boundary for normal computation
        function heart2dTangent(theta) {
            const dt = 0.001;
            const a = heart2d(theta - dt);
            const b = heart2d(theta + dt);
            const tx = (b.x - a.x) / (2 * dt);
            const ty = (b.y - a.y) / (2 * dt);
            const len = Math.hypot(tx, ty) || 1;
            return { tx: tx / len, ty: ty / len };
        }

        // For a face point: compute how much the surface tilts away from the camera
        // based on its radial position (fill) and the boundary normal direction.
        // fill=0 → center (bulges maximally toward camera, normal = +z)
        // fill=1 → edge  (rim, normal points fully outward in XY)
        function addFace(index, total, side) {
            const theta  = (index * goldenAngle) % (Math.PI * 2);
            const bnd    = heart2d(theta);
            const tang   = heart2dTangent(theta);
            const fill   = Math.sqrt((index + 0.5) / total);
            const inset  = 0.18 + fill * 0.80;
            const x = bnd.x * inset * scale;
            const y = (bnd.y - 1.2) * inset * scale;

            // Bulge profile: high at center, zero at rim
            const bulge  = Math.pow(Math.max(0.0, 1.0 - fill * fill), 0.58);
            const z      = side * thickness * (0.16 + bulge * 0.84);

            // Outward boundary normal (perpendicular to tangent, pointing away from center)
            // tang rotated 90°: outward = (-ty, tx) but we want the one pointing away
            // from the heart centre (0,0), so choose sign accordingly.
            const nx_bnd = -tang.ty;  // perpendicular to tangent
            const ny_bnd =  tang.tx;
            // ensure it points away from center (dot with position should be >= 0)
            const dot    = nx_bnd * bnd.x + ny_bnd * bnd.y;
            const sign   = dot >= 0 ? 1 : -1;

            // Blend: at fill=0 (center) the card faces straight out (z-axis);
            // at fill=1 (rim) the card tilts along the outward boundary normal.
            // Also apply side sign for front (+z) vs back (-z).
            const tiltBlend = fill * 0.62;  // 0 at center, 0.62 at rim
            const normal = new THREE.Vector3(
                sign * nx_bnd * tiltBlend,
                sign * ny_bnd * tiltBlend * 0.72,
                side * (1.0 - tiltBlend * 0.55)
            ).normalize();

            points.push({
                position: new THREE.Vector3(x, y, z),
                normal:   normal,
                roll:     ((index % 9) - 4) * 0.010
            });
        }

        for (let i = 0; i < frontCount; i++) {
            addFace(i, frontCount, 1);
        }
        for (let i = 0; i < backCount; i++) {
            addFace(i + Math.floor(frontCount / 3), backCount, -1);
        }

        // Rim cards: placed right on the edge boundary, facing outward
        for (let i = 0; i < rimCount; i++) {
            const theta  = (i / Math.max(rimCount, 1)) * Math.PI * 2;
            const bnd    = heart2d(theta);
            const next   = heart2d(theta + 0.018);
            const side   = i % 2 === 0 ? 1 : -1;
            const x = bnd.x * 0.985 * scale;
            const y = (bnd.y - 1.2) * 0.985 * scale;
            const z = side * thickness * 0.58;

            // Outward tangent-derived normal
            const tx = (next.x - bnd.x) * scale;
            const ty = (next.y - bnd.y) * scale;
            const tLen = Math.hypot(tx, ty) || 1;
            // Rotate tangent 90° to get outward normal
            const onx = -ty / tLen;
            const ony =  tx / tLen;
            const dot = onx * bnd.x + ony * bnd.y;
            const s   = dot >= 0 ? 1 : -1;
            const outward = new THREE.Vector3(
                s * onx * 0.82,
                s * ony * 0.72,
                side * 0.38
            ).normalize();

            points.push({
                position: new THREE.Vector3(x, y, z),
                normal:   outward,
                roll:     ((i % 5) - 2) * 0.007
            });
        }

        return points.slice(0, count);
    }

    function buildScene() {
        const box = stage.getBoundingClientRect();
        const isMobile = box.width < 680;
        const minCount = isMobile ? 180 : 310;
        const maxCount = isMobile ? 230 : 380;
        const repeatFactor = sourcePhotos.length < 8 ? 64 : 18;
        const totalCards = Math.max(minCount, Math.min(maxCount, sourcePhotos.length * repeatFactor));
        const scale = Math.min(
            isMobile ? 7.6 : 10.7,
            Math.max(isMobile ? 6.4 : 8.8, Math.min(box.width / 62, box.height / 36))
        );
        const cardWidth = isMobile ? 14.5 : 18.5;
        const cardHeight = cardWidth * 1.32;
        const depthScale = isMobile ? 0.72 : 0.82;
        const points = generateHeartSurface(totalCards, scale, depthScale);

        photoMeshes.splice(0, photoMeshes.length);
        while (heartGroup.children.length) {
            const child = heartGroup.children.pop();
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (child.material.map) child.material.map.dispose();
                child.material.dispose();
            }
        }

        points.forEach(function (point, index) {
            const photoIndex = index % sourcePhotos.length;
            const photo = sourcePhotos[photoIndex];
            const geometry = new THREE.PlaneGeometry(cardWidth, cardHeight);
            const texture = createPhotoTexture(photo);
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                opacity: 0.98,
                side: THREE.FrontSide,
                depthTest: true,
                depthWrite: true
            });
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.copy(point.position);
            mesh.quaternion.setFromUnitVectors(baseNormal, point.normal);
            mesh.rotateZ(point.roll);
            mesh.userData.photoIndex = photoIndex;
            mesh.userData.originalScale = 1;
            heartGroup.add(mesh);
            photoMeshes.push(mesh);
        });

        camera.aspect = box.width / Math.max(box.height, 1);
        camera.position.set(0, 0, isMobile ? 560 : 700);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        renderer.setSize(box.width, box.height, false);
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function lerp(current, target, amount) {
        return current + (target - current) * amount;
    }

    function pickPhoto(event) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(photoMeshes, false);
        if (hits.length) {
            viewer.open(hits[0].object.userData.photoIndex || 0);
        }
    }

    stage.addEventListener('pointerdown', function (event) {
        if (viewer.isOpen() || event.button !== 0) return;
        isDragging = true;
        dragDistance = 0;
        suppressClick = false;
        downX = event.clientX;
        downY = event.clientY;
        lastX = event.clientX;
        lastY = event.clientY;
        stage.classList.add('is-dragging');
        try {
            stage.setPointerCapture(event.pointerId);
        } catch (error) {
            // Ignore unsupported pointer capture.
        }
    });

    stage.addEventListener('pointermove', function (event) {
        if (!isDragging || viewer.isOpen()) return;
        const dx = event.clientX - lastX;
        const dy = event.clientY - lastY;
        lastX = event.clientX;
        lastY = event.clientY;
        dragDistance = Math.hypot(event.clientX - downX, event.clientY - downY);
        if (dragDistance > 6) suppressClick = true;
        targetRotY += dx * 0.008;
        targetRotX = clamp(targetRotX + dy * 0.006, -0.82, 0.82);
    });

    function endDrag(event) {
        if (!isDragging) return;
        isDragging = false;
        stage.classList.remove('is-dragging');
        if (!suppressClick && event) pickPhoto(event);
        try {
            if (event && typeof event.pointerId !== 'undefined') {
                stage.releasePointerCapture(event.pointerId);
            }
        } catch (error) {
            // Pointer capture may already be released.
        }
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('lostpointercapture', function () {
        isDragging = false;
        stage.classList.remove('is-dragging');
    });

    // Scroll-to-zoom on the memory wall stage
    stage.addEventListener('wheel', function (event) {
        event.preventDefault();
        const delta = event.deltaY > 0 ? -0.08 : 0.08;
        targetZoom = Math.max(0.4, Math.min(2.2, targetZoom + delta));
    }, { passive: false });

    function animate() {
        const elapsed = clock.getElapsedTime();
        currentRotX = lerp(currentRotX, targetRotX, 0.12);
        currentRotY = lerp(currentRotY, targetRotY, 0.12);
        zoomScale = lerp(zoomScale, targetZoom, 0.1);
        heartGroup.rotation.x = currentRotX + Math.sin(elapsed * 0.55) * 0.018;
        heartGroup.rotation.y = currentRotY;
        heartGroup.rotation.z = Math.sin(elapsed * 0.4) * 0.008;
        heartGroup.scale.setScalar(zoomScale);

        const viewing = viewer.isOpen();
        photoMeshes.forEach(function (mesh, index) {
            const pulse = viewing ? 0.86 : 1 + Math.sin(elapsed * 1.2 + index * 0.17) * 0.018;
            mesh.scale.setScalar(pulse);
            mesh.material.opacity = viewing ? 0.24 : 0.98;
        });

        renderer.render(scene, camera);
        requestAnimationFrame(animate);
    }

    buildScene();
    if (window.ResizeObserver) {
        const observer = new ResizeObserver(buildScene);
        observer.observe(stage);
    } else {
        window.addEventListener('resize', buildScene);
    }
    requestAnimationFrame(animate);
}

function initPetalRain() {
    const section = document.querySelector('.memory-wall-section');
    if (!section) return;
    if (section.__petalRainReady) return;
    section.__petalRainReady = true;

    // 鍑忓急鍔ㄧ敾鐨勭敤鎴疯缃娴?    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'petal-rain-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    section.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let petals = [];
    let rafId = null;
    let lastTime = 0;

    // Petal colors 鈥?soft romantic palette
    const petalColors = [
        'rgba(255,182,193,0.82)',  // light pink
        'rgba(255,143,171,0.78)',  // rose
        'rgba(255,213,227,0.88)',  // blush
        'rgba(255,100,150,0.70)',  // hot pink
        'rgba(253,233,241,0.90)',  // pale pink
        'rgba(255,160,200,0.76)',  // medium pink
        'rgba(251,207,232,0.85)',  // soft pink
        'rgba(255,121,168,0.72)',  // vibrant pink
    ];

    function resize() {
        const rect = section.getBoundingClientRect();
        canvas.width  = rect.width;
        canvas.height = rect.height;
    }

    function createPetal() {
        const w = canvas.width;
        const h = canvas.height;
        // Restrict petals to left 30% and right 30% for an atmospheric frame effect
        const side = Math.random() < 0.5 ? 'left' : 'right';
        const x = side === 'left'
            ? Math.random() * w * 0.32
            : w * 0.68 + Math.random() * w * 0.32;
        return {
            x: x,
            y: -20,
            size: 7 + Math.random() * 9,
            speedY: 0.6 + Math.random() * 0.9,
            speedX: (Math.random() - 0.5) * 0.5,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.04,
            sway: Math.random() * Math.PI * 2,
            swaySpeed: 0.015 + Math.random() * 0.015,
            swayAmp: 18 + Math.random() * 22,
            color: petalColors[Math.floor(Math.random() * petalColors.length)],
            opacity: 0.6 + Math.random() * 0.4,
            h: h
        };
    }

    function drawPetal(p) {
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        // Draw a simple teardrop / petal shape
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.8, -p.size * 0.4, p.size * 0.7, p.size * 0.5, 0, p.size * 0.9);
        ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.5, -p.size * 0.8, -p.size * 0.4, 0, -p.size);
        ctx.closePath();
        ctx.fill();
        // Glossy highlight
        ctx.globalAlpha = p.opacity * 0.35;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(-p.size * 0.18, -p.size * 0.35, p.size * 0.22, p.size * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    let spawnTimer = 0;
    const maxPetals = 55;
    const spawnInterval = 280; // ms between spawns

    function animate(now) {
        const dt = now - lastTime;
        lastTime = now;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        spawnTimer += dt;
        if (spawnTimer >= spawnInterval && petals.length < maxPetals) {
            petals.push(createPetal());
            spawnTimer = 0;
        }

        petals = petals.filter(function (p) {
            p.sway += p.swaySpeed;
            p.x += p.speedX + Math.sin(p.sway) * p.swayAmp * 0.012;
            p.y += p.speedY;
            p.rotation += p.rotSpeed;
            p.opacity = Math.max(0, p.opacity - (p.y > p.h * 0.82 ? 0.012 : 0));
            drawPetal(p);
            return p.y < p.h + 30 && p.opacity > 0.01;
        });

        rafId = requestAnimationFrame(animate);
    }

    resize();
    window.addEventListener('resize', resize);
    lastTime = performance.now();
    rafId = requestAnimationFrame(animate);

    // Pause when section is out of view
    if (window.IntersectionObserver) {
        const obs = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) {
                    if (!rafId) {
                        lastTime = performance.now();
                        rafId = requestAnimationFrame(animate);
                    }
                } else {
                    if (rafId) {
                        cancelAnimationFrame(rafId);
                        rafId = null;
                    }
                }
            });
        }, { threshold: 0.1 });
        obs.observe(section);
    }
}

    function bootMemoryWall() {
        initMemoryWall();
        initPetalRain();
    }

    if (window.App && typeof window.App.register === 'function') {
        window.App.register('albums', bootMemoryWall);
    }

function onReady(fn) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
        fn();
    }
}


    onReady(function() {
        if (!window.App || window.App.getPage() === 'albums') {
            bootMemoryWall();
        }
    });

    document.addEventListener('app:asset-loaded', function() {
        if (window.THREE && (!window.App || window.App.getPage() === 'albums')) {
            bootMemoryWall();
        }
    });
})();

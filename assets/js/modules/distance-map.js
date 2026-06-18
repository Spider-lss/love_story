(function() {
    'use strict';

function initDistanceMap() {
    var trigger = document.querySelector('[data-distance-map]');
    if (!trigger) return;
    if (trigger.__distanceMapReady) return;
    trigger.__distanceMapReady = true;

    var modal = null;
    var activeData = null;
    var resizeHandler = null;
    var mapZoomDelta = 0;
    var mapPanX = 0;
    var mapPanY = 0;
    var mapDragging = false;
    var mapLastX = 0;
    var mapLastY = 0;

    function getTriggerData() {
        return {
            distanceKm: trigger.getAttribute('data-distance-km') || '',
            user1Name: trigger.getAttribute('data-user1-name') || 'You',
            user1Avatar: trigger.getAttribute('data-user1-avatar') || '',
            user1Place: trigger.getAttribute('data-user1-place') || '',
            user1Lat: parseFloat(trigger.getAttribute('data-user1-lat') || '0'),
            user1Lng: parseFloat(trigger.getAttribute('data-user1-lng') || '0'),
            user2Name: trigger.getAttribute('data-user2-name') || 'Ta',
            user2Avatar: trigger.getAttribute('data-user2-avatar') || '',
            user2Place: trigger.getAttribute('data-user2-place') || '',
            user2Lat: parseFloat(trigger.getAttribute('data-user2-lat') || '0'),
            user2Lng: parseFloat(trigger.getAttribute('data-user2-lng') || '0')
        };
    }

    function ensureModal() {
        if (modal) return modal;

        modal = document.createElement('div');
        modal.className = 'distance-map-modal';
        modal.setAttribute('aria-hidden', 'true');
        modal.innerHTML =
            '<div class="distance-map-overlay" data-distance-close></div>' +
            '<div class="distance-map-shell" role="dialog" aria-modal="true" aria-label="Distance map">' +
                '<button type="button" class="distance-map-close" data-distance-close aria-label="Close distance map">' +
                    '<i class="fas fa-xmark"></i>' +
                '</button>' +
                '<div class="distance-map-stage">' +
                    '<div class="distance-map-glow distance-map-glow-left"></div>' +
                    '<div class="distance-map-glow distance-map-glow-right"></div>' +
                    '<div class="distance-map-panel">' +
                        '<div class="distance-map-person distance-map-person-left">' +
                            '<img class="distance-map-avatar distance-map-avatar-left" alt="">' +
                            '<div class="distance-map-meta">' +
                                '<strong class="distance-map-name distance-map-name-left"></strong>' +
                                '<span class="distance-map-place distance-map-place-left"></span>' +
                            '</div>' +
                        '</div>' +
                        '<div class="distance-map-center">' +
                            '<span class="distance-map-center-icon"><i class="fas fa-location-dot"></i></span>' +
                            '<strong class="distance-map-km"></strong>' +
                            '<span class="distance-map-unit">KM</span>' +
                        '</div>' +
                        '<div class="distance-map-person distance-map-person-right">' +
                            '<div class="distance-map-meta distance-map-meta-right">' +
                                '<strong class="distance-map-name distance-map-name-right"></strong>' +
                                '<span class="distance-map-place distance-map-place-right"></span>' +
                            '</div>' +
                            '<img class="distance-map-avatar distance-map-avatar-right" alt="">' +
                        '</div>' +
                    '</div>' +
                    '<div class="distance-map-canvas">' +
                        '<div class="distance-real-map distance-tile-map" aria-hidden="true">' +
                            '<div class="distance-tile-layer"></div>' +
                            '<svg class="distance-route-svg"></svg>' +
                            '<div class="distance-map-marker distance-map-marker-left">' +
                                '<span class="distance-map-pin"></span>' +
                                '<span class="distance-map-marker-avatar"><img alt=""></span>' +
                                '<strong></strong>' +
                            '</div>' +
                            '<div class="distance-map-marker distance-map-marker-right">' +
                                '<span class="distance-map-pin"></span>' +
                                '<span class="distance-map-marker-avatar"><img alt=""></span>' +
                                '<strong></strong>' +
                            '</div>' +
                            '<div class="distance-map-controls" aria-label="\u5730\u56fe\u7f29\u653e\u63a7\u4ef6">' +
                                '<button type="button" data-distance-zoom-in aria-label="\u653e\u5927\u5730\u56fe"><span aria-hidden="true">+</span></button>' +
                                '<button type="button" data-distance-zoom-out aria-label="\u7f29\u5c0f\u5730\u56fe"><span aria-hidden="true">-</span></button>' +
                                '<button type="button" data-distance-zoom-reset aria-label="\u91cd\u7f6e\u5730\u56fe\u7f29\u653e"><span aria-hidden="true">\u21ba</span></button>' +
                            '</div>' +
                            '<div class="distance-map-attribution">\u9ad8\u5fb7\u5730\u56fe</div>' +
                        '</div>' +
                        '<div class="distance-map-loading">\u5730\u56fe\u52a0\u8f7d\u4e2d...</div>' +
                    '</div>' +
                    '<div class="distance-map-caption">' +
                        '<strong>\u60c5\u4fa3\u6a21\u5f0f</strong>' +
                        '<span>\u65e0\u8bba\u76f8\u9694\u591a\u8fdc\uff0c\u5fc3\u59cb\u7ec8\u5728\u4e00\u8d77</span>' +
                    '</div>' +
                '</div>' +
            '</div>';

        document.body.appendChild(modal);
        modal.addEventListener('click', function (event) {
            var zoomIn = event.target && event.target.closest('[data-distance-zoom-in]');
            var zoomOut = event.target && event.target.closest('[data-distance-zoom-out]');
            var zoomReset = event.target && event.target.closest('[data-distance-zoom-reset]');
            if (zoomIn || zoomOut || zoomReset) {
                event.preventDefault();
                event.stopPropagation();
                if (zoomIn) {
                    mapZoomDelta = Math.min(4, mapZoomDelta + 1);
                } else if (zoomOut) {
                    mapZoomDelta = Math.max(-3, mapZoomDelta - 1);
                } else {
                    mapZoomDelta = 0;
                    mapPanX = 0;
                    mapPanY = 0;
                }
                if (activeData) {
                    drawScene(activeData);
                }
                return;
            }
            if (event.target && event.target.hasAttribute('data-distance-close')) {
                closeModal();
            }
        });

        var mapNode = modal.querySelector('.distance-tile-map');
        if (mapNode) {
            mapNode.addEventListener('wheel', function (event) {
                if (!activeData) return;
                event.preventDefault();
                mapZoomDelta = event.deltaY < 0
                    ? Math.min(4, mapZoomDelta + 1)
                    : Math.max(-3, mapZoomDelta - 1);
                drawScene(activeData);
            }, { passive: false });
            mapNode.addEventListener('pointerdown', function (event) {
                if (event.target && event.target.closest('.distance-map-controls')) return;
                mapDragging = true;
                mapLastX = event.clientX;
                mapLastY = event.clientY;
                mapNode.classList.add('is-dragging');
                try {
                    mapNode.setPointerCapture(event.pointerId);
                } catch (error) {}
            });
            mapNode.addEventListener('pointermove', function (event) {
                if (!mapDragging || !activeData) return;
                mapPanX += event.clientX - mapLastX;
                mapPanY += event.clientY - mapLastY;
                mapLastX = event.clientX;
                mapLastY = event.clientY;
                drawScene(activeData);
            });
            function endMapDrag(event) {
                if (!mapDragging) return;
                mapDragging = false;
                mapNode.classList.remove('is-dragging');
                try {
                    if (event && typeof event.pointerId !== 'undefined') {
                        mapNode.releasePointerCapture(event.pointerId);
                    }
                } catch (error) {}
            }
            mapNode.addEventListener('pointerup', endMapDrag);
            mapNode.addEventListener('pointercancel', endMapDrag);
            mapNode.addEventListener('lostpointercapture', endMapDrag);
        }

        return modal;
    }

    function populateModal(data) {
        var node = ensureModal();
        node.querySelector('.distance-map-name-left').textContent = data.user1Name;
        node.querySelector('.distance-map-name-right').textContent = data.user2Name;
        node.querySelector('.distance-map-place-left').textContent = data.user1Place || '\u8fd9\u91cc';
        node.querySelector('.distance-map-place-right').textContent = data.user2Place || '\u90a3\u91cc';
        node.querySelector('.distance-map-km').textContent = data.distanceKm;

        [
            ['.distance-map-avatar-left', data.user1Avatar, data.user1Name],
            ['.distance-map-avatar-right', data.user2Avatar, data.user2Name]
        ].forEach(function (entry) {
            var el = node.querySelector(entry[0]);
            if (!el) return;
            el.src = entry[1];
            el.alt = entry[2];
        });
    }

    function drawScene(data) {
        var node = ensureModal();
        var mapEl = node.querySelector('.distance-tile-map');
        var tileLayer = node.querySelector('.distance-tile-layer');
        var svg = node.querySelector('.distance-route-svg');
        var markerLeft = node.querySelector('.distance-map-marker-left');
        var markerRight = node.querySelector('.distance-map-marker-right');
        var loading = node.querySelector('.distance-map-loading');
        if (!mapEl || !tileLayer || !svg || !markerLeft || !markerRight) {
            return;
        }

        var rect = mapEl.getBoundingClientRect();
        var width = Math.max(320, rect.width || 1000);
        var height = Math.max(260, rect.height || 620);
        var tileSize = 256;
        var hasValidCoords = isFinite(data.user1Lat) && isFinite(data.user1Lng) &&
            isFinite(data.user2Lat) && isFinite(data.user2Lng);

        function clamp(value, min, max) {
            return Math.max(min, Math.min(max, value));
        }

        function project(lat, lng, zoom) {
            var sin = Math.sin(lat * Math.PI / 180);
            sin = Math.min(Math.max(sin, -0.9999), 0.9999);
            var scale = tileSize * Math.pow(2, zoom);
            return {
                x: (lng + 180) / 360 * scale,
                y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale
            };
        }

        function chooseZoom() {
            if (!hasValidCoords) return 7;
            var paddingX = width < 640 ? 115 : 230;
            var paddingY = width < 640 ? 135 : 210;
            for (var zoom = 12; zoom >= 4; zoom -= 1) {
                var p1 = project(data.user1Lat, data.user1Lng, zoom);
                var p2 = project(data.user2Lat, data.user2Lng, zoom);
                if (Math.abs(p1.x - p2.x) <= width - paddingX &&
                    Math.abs(p1.y - p2.y) <= height - paddingY) {
                    return zoom;
                }
            }
            return 4;
        }

        function curvePoint(start, end, t) {
            var control = {
                x: (start.x + end.x) / 2,
                y: Math.min(start.y, end.y) - Math.min(150, Math.max(80, Math.abs(start.x - end.x) * 0.18))
            };
            var mt = 1 - t;
            return {
                x: mt * mt * start.x + 2 * mt * t * control.x + t * t * end.x,
                y: mt * mt * start.y + 2 * mt * t * control.y + t * t * end.y
            };
        }

        function tileUrl(x, y, zoom) {
            var server = 1 + Math.abs(x + y) % 4;
            return '//webrd0' + server + '.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x=' +
                x + '&y=' + y + '&z=' + zoom;
        }

        function fallbackTileUrl(x, y, zoom) {
            var server = ['a', 'b', 'c'][Math.abs(x + y) % 3];
            return '//' + server + '.tile.openstreetmap.org/' + zoom + '/' + x + '/' + y + '.png';
        }

        var zoom = clamp(chooseZoom() + mapZoomDelta, 4, 14);
        var user1World = hasValidCoords ? project(data.user1Lat, data.user1Lng, zoom) : { x: 0, y: 0 };
        var user2World = hasValidCoords ? project(data.user2Lat, data.user2Lng, zoom) : { x: tileSize * 2, y: tileSize };
        var center = {
            x: (user1World.x + user2World.x) / 2,
            y: (user1World.y + user2World.y) / 2
        };
        var start = {
            x: user1World.x - center.x + width / 2 + mapPanX,
            y: user1World.y - center.y + height / 2 + mapPanY
        };
        var end = {
            x: user2World.x - center.x + width / 2 + mapPanX,
            y: user2World.y - center.y + height / 2 + mapPanY
        };
        if (!hasValidCoords || (Math.abs(start.x - end.x) < 80 && Math.abs(start.y - end.y) < 60)) {
            start = { x: width * 0.28, y: height * 0.58 };
            end = { x: width * 0.72, y: height * 0.38 };
        }

        tileLayer.innerHTML = '';
        if (loading) {
            loading.classList.remove('hidden');
            loading.textContent = '\u5730\u56fe\u52a0\u8f7d\u4e2d...';
        }
        var minTileX = Math.floor((center.x - width / 2 - mapPanX) / tileSize) - 1;
        var maxTileX = Math.floor((center.x + width / 2 - mapPanX) / tileSize) + 1;
        var minTileY = Math.floor((center.y - height / 2 - mapPanY) / tileSize) - 1;
        var maxTileY = Math.floor((center.y + height / 2 - mapPanY) / tileSize) + 1;
        var tileCount = 0;
        var loadedCount = 0;
        var maxTile = Math.pow(2, zoom);
        for (var tx = minTileX; tx <= maxTileX; tx += 1) {
            for (var ty = minTileY; ty <= maxTileY; ty += 1) {
                if (ty < 0 || ty >= maxTile) continue;
                var wrappedX = ((tx % maxTile) + maxTile) % maxTile;
                var img = document.createElement('img');
                img.className = 'distance-map-tile';
                img.setAttribute('data-map-tile', '1');
                img.alt = '';
                img.decoding = 'async';
                img.loading = 'eager';
                img.style.left = (tx * tileSize - center.x + width / 2 + mapPanX) + 'px';
                img.style.top = (ty * tileSize - center.y + height / 2 + mapPanY) + 'px';
                img.src = tileUrl(wrappedX, ty, zoom);
                img.dataset.fallbackSrc = fallbackTileUrl(wrappedX, ty, zoom);
                tileCount += 1;
                img.onload = function () {
                    loadedCount += 1;
                    if (loading && loadedCount >= Math.min(4, tileCount)) {
                        loading.classList.add('hidden');
                    }
                };
                img.onerror = function () {
                    if (this.dataset && this.dataset.fallbackSrc && this.src !== this.dataset.fallbackSrc) {
                        this.src = this.dataset.fallbackSrc;
                        this.dataset.fallbackSrc = '';
                        return;
                    }
                    this.classList.add('distance-map-tile-error');
                    loadedCount += 1;
                    if (loading && loadedCount >= Math.min(4, tileCount)) {
                        loading.classList.add('hidden');
                    }
                };
                tileLayer.appendChild(img);
            }
        }
        setTimeout(function () {
            if (loading) loading.classList.add('hidden');
        }, 1400);

        svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
        var controlX = (start.x + end.x) / 2;
        var controlY = Math.min(start.y, end.y) - Math.min(150, Math.max(80, Math.abs(start.x - end.x) * 0.18));
        var routePath = 'M ' + start.x.toFixed(1) + ' ' + start.y.toFixed(1) +
            ' Q ' + controlX.toFixed(1) + ' ' + controlY.toFixed(1) +
            ' ' + end.x.toFixed(1) + ' ' + end.y.toFixed(1);
        var hearts = '';
        for (var i = 1; i <= 11; i += 1) {
            var p = curvePoint(start, end, i / 12);
            hearts += '<text class="distance-fast-heart" x="' + p.x.toFixed(1) + '" y="' + p.y.toFixed(1) +
                '" style="animation-delay:' + (i * 0.14).toFixed(2) + 's">\u2665</text>';
        }

        svg.innerHTML =
            '<defs>' +
                '<linearGradient id="distanceFastRoute" x1="0" y1="0" x2="1" y2="0">' +
                    '<stop offset="0%" stop-color="#ff6b9a"/>' +
                    '<stop offset="55%" stop-color="#ff3f8f"/>' +
                    '<stop offset="100%" stop-color="#8b5cf6"/>' +
                '</linearGradient>' +
                '<filter id="distanceFastGlow"><feGaussianBlur stdDeviation="9" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
            '</defs>' +
            '<path class="distance-fast-route-shadow" d="' + routePath + '"/>' +
            '<path class="distance-fast-route" d="' + routePath + '"/>' +
            '<circle class="distance-fast-node" cx="' + start.x.toFixed(1) + '" cy="' + start.y.toFixed(1) + '" r="10"/>' +
            '<circle class="distance-fast-node distance-fast-node-end" cx="' + end.x.toFixed(1) + '" cy="' + end.y.toFixed(1) + '" r="10"/>' +
            '<g filter="url(#distanceFastGlow)">' + hearts + '</g>';

        [
            [markerLeft, start, data.user1Avatar, data.user1Name, data.user1Place || '\u8fd9\u91cc'],
            [markerRight, end, data.user2Avatar, data.user2Name, data.user2Place || '\u90a3\u91cc']
        ].forEach(function (entry) {
            var marker = entry[0];
            var point = entry[1];
            var img = marker.querySelector('img');
            var label = marker.querySelector('strong');
            marker.style.left = point.x + 'px';
            marker.style.top = point.y + 'px';
            if (img) {
                img.src = entry[2];
                img.alt = entry[3];
            }
            if (label) {
                label.textContent = entry[4];
            }
        });
    }

    function closeModal() {
        var node = ensureModal();
        node.classList.remove('active');
        node.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('distance-map-open');
        if (resizeHandler) {
            window.removeEventListener('resize', resizeHandler);
            resizeHandler = null;
        }
    }

    function openModal() {
        activeData = getTriggerData();
        mapZoomDelta = 0;
        mapPanX = 0;
        mapPanY = 0;
        populateModal(activeData);
        var node = ensureModal();
        node.classList.add('active');
        node.setAttribute('aria-hidden', 'false');
        document.body.classList.add('distance-map-open');
        drawScene(activeData);
        if (resizeHandler) {
            window.removeEventListener('resize', resizeHandler);
        }
        resizeHandler = function () {
            if (activeData) {
                drawScene(activeData);
            }
        };
        window.addEventListener('resize', resizeHandler);
        var closeBtn = node.querySelector('.distance-map-close');
        if (closeBtn) {
            closeBtn.focus();
        }
    }

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && modal && modal.classList.contains('active')) {
            closeModal();
        }
    });

    trigger.addEventListener('click', openModal);
}

function onReady(fn) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
        fn();
    }
}


    onReady(initDistanceMap);
    document.addEventListener('app:page-ready', initDistanceMap);
})();

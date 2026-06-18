/**
 * 涓籎avaScript鏂囦欢
 */

// WebP 鏀寔鎺㈡祴锛堢敤浜庢噿鍔犺浇鏃朵紭鍏堝姞杞?WebP锛?window.__supportsWebP = false;
(function() {
    try {
        var img = new Image();
        img.onload = function () {
            if (img.width > 0 && img.height > 0) {
                window.__supportsWebP = true;
            }
        };
        img.onerror = function () {
            window.__supportsWebP = false;
        };
        // 涓€涓瀬灏忕殑 WebP 娴嬭瘯鍥剧墖锛?x1锛?        img.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
    } catch (e) {
        window.__supportsWebP = false;
    }
})();

window.App = window.App || (function() {
    var registry = {};
    var currentPage = '';

    function getPage(root) {
        var scope = root && root.querySelector ? root : document;
        var main = scope.querySelector('.page-main') || document.querySelector('.page-main');
        return main ? (main.getAttribute('data-page') || '') : '';
    }

    function run(name, root, page) {
        if (typeof registry[name] !== 'function') return;
        try {
            registry[name](root || document, page || currentPage);
        } catch (error) {
            console.error('[App] init failed:', name, error);
        }
    }

    return {
        register: function(name, init) {
            if (!name || typeof init !== 'function') return;
            registry[name] = init;
        },
        initPage: function(root) {
            currentPage = getPage(root);
            run('common', root, currentPage);
            run(currentPage, root, currentPage);
            document.dispatchEvent(new CustomEvent('app:page-ready', {
                detail: { page: currentPage, root: root || document }
            }));
        },
        getPage: function() {
            return currentPage || getPage(document);
        }
    };
})();

window.App.register('common', function() {
    initAnimations();
    initLazyLoading();
    initAlbumImagePrefetch();
    initAlbumFrontUpload();
    initLoveCounter();
    initStatCounters();
    initHeroCarousel();
    initMasonryLayout();
    initInteractiveAnimations();
    initHomeSectionAnimations();
    initPageAnimations();
});

// Page init
document.addEventListener('DOMContentLoaded', function() {
    initPageLoader();
    initToastSystem();
    initHeaderBannerLazyLoad();
    initHeartCursorTrail();
    window.App.initPage(document);
});

/**
 * 棣栭〉 Hero 杞挱鍥? */
function initHeroCarousel() {
    var carousel = document.getElementById('heroCarousel');
    if (!carousel) return;
    if (carousel.__heroCarouselReady) return;
    carousel.__heroCarouselReady = true;
    var slides = carousel.querySelectorAll('.hero-slide');
    var dots   = carousel.querySelectorAll('.hero-dot');
    if (slides.length <= 1) return;
    var current = 0, total = slides.length, timer = null, paused = false;
    function goTo(idx) {
        slides[current].classList.remove('hero-slide-active');
        dots[current] && dots[current].classList.remove('hero-dot-active');
        current = (idx + total) % total;
        var s = slides[current];
        s.style.animation = 'none'; void s.offsetWidth; s.style.animation = '';
        s.classList.add('hero-slide-active');
        dots[current] && dots[current].classList.add('hero-dot-active');
    }
    function startTimer() {
        clearInterval(timer);
        timer = setInterval(function () { if (!paused) goTo(current + 1); }, 6000);
    }
    dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
            goTo(parseInt(dot.getAttribute('data-idx'), 10)); startTimer();
        });
    });
    carousel.addEventListener('mouseenter', function () { paused = true; });
    carousel.addEventListener('mouseleave', function () { paused = false; });
    carousel.addEventListener('touchstart',  function () { paused = true; }, { passive: true });
    carousel.addEventListener('touchend',    function () { paused = false; startTimer(); }, { passive: true });
    startTimer();
}

/**
 * 椤堕儴姘旀场閫氱煡绯荤粺
 */
function initToastSystem() {
    function getToastContainer() {
        var container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        return container;
    }
    window.showToast = function(message, type) {
        if (!message) return;
        var container = getToastContainer();
        var toast = document.createElement('div');
        var msg = document.createElement('div');
        type = type || 'info';
        toast.className = 'toast' + (type ? ' toast-' + type : '');
        msg.className = 'toast-message';
        msg.textContent = message;
        toast.appendChild(msg);
        container.appendChild(toast);
        toast.addEventListener('click', function () {
            toast.classList.add('toast-hide');
            setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 220);
        });
        var dur = type === 'error' ? 5200 : 3600;
        setTimeout(function () { toast.classList.add('toast-hide'); }, dur);
        setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, dur + 260);
    };
    var alerts = document.querySelectorAll('.alert.alert-error, .alert.alert-success');
    alerts.forEach(function (el) {
        var text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text) { el.style.display = 'none'; return; }
        window.showToast(text, el.classList.contains('alert-error') ? 'error' : 'success');
        el.style.display = 'none';
    });
}

/**
 * 椤甸潰鍔犺浇鍔ㄧ敾 - 浼樺寲鐗? */
function initAlbumFrontUpload() {
    var triggers = document.querySelectorAll('[data-album-upload]');
    if (!triggers.length) return;

    var modal = null;

    function toast(message, type) {
        if (window.showToast) {
            window.showToast(message, type || 'info');
        } else {
            alert(message);
        }
    }

    function ensureModal() {
        if (modal) return modal;

        modal = document.createElement('div');
        modal.className = 'album-upload-modal';
        modal.innerHTML = '' +
            '<div class="album-upload-dialog" role="dialog" aria-modal="true" aria-labelledby="album-upload-title">' +
                '<button type="button" class="album-upload-close" aria-label="关闭上传窗口"><i class="fas fa-xmark"></i></button>' +
                '<div class="album-upload-heading">' +
                    '<span><i class="fas fa-images"></i> 爱情相册</span>' +
                    '<h3 id="album-upload-title">上传照片</h3>' +
                    '<p>把这一刻放进相册里，稍后会自动出现在照片墙中。</p>' +
                '</div>' +
                '<form class="album-upload-form">' +
                    '<input type="hidden" name="album_id" value="">' +
                    '<input type="hidden" name="_token" value="">' +
                    '<label class="album-upload-drop">' +
                        '<input type="file" name="images[]" accept="image/jpeg,image/png,image/gif,image/webp" multiple>' +
                        '<span class="album-upload-drop-icon"><i class="fas fa-cloud-arrow-up"></i></span>' +
                        '<strong>选择照片</strong>' +
                        '<small>支持 JPG、PNG、GIF、WebP，可一次多选</small>' +
                    '</label>' +
                    '<div class="album-upload-file-list" aria-live="polite"></div>' +
                    '<label class="album-upload-desc">' +
                        '<span>照片描述</span>' +
                        '<textarea name="description" maxlength="255" rows="3" placeholder="写一句只有你们懂的话，可留空"></textarea>' +
                    '</label>' +
                    '<button type="submit" class="album-upload-submit">' +
                        '<i class="fas fa-heart"></i>' +
                        '<span>上传到相册</span>' +
                    '</button>' +
                '</form>' +
            '</div>';

        document.body.appendChild(modal);

        var closeBtn = modal.querySelector('.album-upload-close');
        var form = modal.querySelector('.album-upload-form');
        var fileInput = modal.querySelector('input[type="file"]');
        var fileList = modal.querySelector('.album-upload-file-list');
        var submitBtn = modal.querySelector('.album-upload-submit');

        function closeModal() {
            modal.classList.remove('active');
            document.body.classList.remove('album-upload-open');
            form.reset();
            fileList.textContent = '';
            submitBtn.disabled = false;
            submitBtn.querySelector('span').textContent = '\u4e0a\u4f20\u5230\u76f8\u518c';
        }

        closeBtn.addEventListener('click', closeModal);
        modal.addEventListener('click', function (event) {
            if (event.target === modal) {
                closeModal();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && modal.classList.contains('active')) {
                closeModal();
            }
        });

        fileInput.addEventListener('change', function () {
            var files = Array.from(fileInput.files || []);
            if (!files.length) {
                fileList.textContent = '';
                return;
            }

            var totalSize = files.reduce(function (sum, file) {
                return sum + file.size;
            }, 0);
            var sizeMb = (totalSize / 1024 / 1024).toFixed(1);
            fileList.textContent = '已选择 ' + files.length + ' 张，约 ' + sizeMb + 'MB';
        });

        form.addEventListener('submit', function (event) {
            event.preventDefault();

            if (!fileInput.files || !fileInput.files.length) {
                toast('请先选择要上传的照片', 'error');
                return;
            }

            var formData = new FormData(form);
            submitBtn.disabled = true;
            submitBtn.querySelector('span').textContent = '正在上传...';

            fetch('/api/album_upload.php', {
                method: 'POST',
                body: formData,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                },
                credentials: 'same-origin'
            })
                .then(function (response) {
                    return response.json().catch(function () {
                        return { success: false, message: '上传响应异常，请稍后重试' };
                    });
                })
                .then(function (data) {
                    if (!data || !data.success) {
                        throw new Error((data && data.message) || '上传失败，请稍后重试');
                    }

                    toast(data.message || '照片上传成功', 'success');
                    setTimeout(function () {
                        window.location.reload();
                    }, 650);
                })
                .catch(function (error) {
                    submitBtn.disabled = false;
                    submitBtn.querySelector('span').textContent = '\u4e0a\u4f20\u5230\u76f8\u518c';
                    toast(error.message || '上传失败，请稍后重试', 'error');
                });
        });

        modal.__openAlbumUpload = function (trigger) {
            var albumId = trigger.getAttribute('data-album-id') || '';
            var albumName = trigger.getAttribute('data-album-name') || '爱情相册';
            var token = trigger.getAttribute('data-csrf-token') || '';

            form.reset();
            fileList.textContent = '';
            form.querySelector('input[name="album_id"]').value = albumId;
            form.querySelector('input[name="_token"]').value = token;
            modal.querySelector('#album-upload-title').textContent = '\u4e0a\u4f20\u5230 ' + albumName;
            submitBtn.disabled = false;
            submitBtn.querySelector('span').textContent = '\u4e0a\u4f20\u5230\u76f8\u518c';
            modal.classList.add('active');
            document.body.classList.add('album-upload-open');
            setTimeout(function () {
                fileInput.focus();
            }, 80);
        };

        return modal;
    }

    triggers.forEach(function (trigger) {
        trigger.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            ensureModal().__openAlbumUpload(trigger);
        });
    });
}

function initPageLoader() {
    const loader = document.createElement('div');
    loader.className = 'page-loader';
    loader.innerHTML = `
        <div class="loader-content">
            <div class="triple-spinner"></div>
            <div class="loader-text">\u9875\u9762\u52a0\u8f7d\u4e2d...</div>
        </div>
    `;
    document.body.appendChild(loader);

    // 榛樿鍦ㄩ〉闈㈠畬鍏ㄥ氨缁墠锛屼笉瑙﹀彂鐪熷疄鍥剧墖鍔犺浇
    if (typeof window.__pageReadyForImages === 'undefined') {
        window.__pageReadyForImages = false;
    }
    // 鐩稿唽璇︽儏椤靛浘鐗囨彁鍓嶅姞杞芥爣璁帮細鍦?window.load 瑙﹀彂鍚庣疆涓?true锛?
    // 杩欐牱鐩稿唽鍥剧墖鍙互鍦ㄥ姞杞藉姩鐢绘贰鍑轰箣鍓嶅氨寮€濮嬭姹傘€?
    if (typeof window.__pageReadyForAlbumImages === 'undefined') {
        window.__pageReadyForAlbumImages = false;
    }

    let loaderClosed = false;

    function closeLoader() {
        if (loaderClosed) return;
        loaderClosed = true;

        loader.classList.add('fade-out');
        setTimeout(() => {
            if (loader.parentNode) {
                loader.remove();
            }

            // 鏍囪椤甸潰宸插噯澶囧ソ锛屽彲浠ュ紑濮嬪姞杞芥噿鍔犺浇鍥剧墖
            window.__pageReadyForImages = true;

            // 閫氱煡鎵€鏈変緷璧栤€滈〉闈㈠浘鐗囧氨缁€濈殑缁勪欢锛堜緥濡傞椤靛ぇ鍥捐儗鏅級鍙互寮€濮嬪姞杞?
            try {
                if (typeof document !== 'undefined' && typeof document.dispatchEvent === 'function') {
                    let evt;
                    if (typeof Event === 'function') {
                        evt = new Event('pageReadyForImages');
                    } else if (document.createEvent) {
                        evt = document.createEvent('Event');
                        evt.initEvent('pageReadyForImages', true, true);
                    }
                    if (evt) {
                        document.dispatchEvent(evt);
                    }
                }
            } catch (e) {
                // 蹇界暐浜嬩欢娲惧彂閿欒锛岄伩鍏嶅奖鍝嶄富娴佺▼
            }

            // 濡傛灉鏈夊湪姝や箣鍓嶅凡缁忚繘鍏ヨ鍙ｄ絾琚€滄寕璧封€濈殑鎳掑姞杞藉浘鐗囷紝杩欓噷涓€娆℃€цЕ鍙?
            if (typeof window.__flushPendingLazyImages === 'function') {
                window.__flushPendingLazyImages();
            }

            // 鏂囩珷姝ｆ枃鍐呭浘鐗囷細鐐瑰嚮鏀惧ぇ棰勮锛堝鐢ㄧ浉鍐岀伅绠辨牱寮忥級
            try {
                var articleImages = document.querySelectorAll('.article-detail .article-content img');
                if (articleImages.length) {
                    var imageList = Array.prototype.slice.call(articleImages);
                    var lightbox = document.getElementById('lightbox');

                    // 鑻ュ綋鍓嶉〉闈㈡病鏈夌浉鍐岀伅绠辩粨鏋勶紝鍒欎负鏂囩珷鍔ㄦ€佸垱寤轰竴涓粎鏀寔鍗曞紶棰勮鐨勭畝鍖栫増
                    if (!lightbox) {
                        lightbox = document.createElement('div');
                        lightbox.id = 'lightbox';
                        lightbox.className = 'lightbox';
                        lightbox.innerHTML = '' +
                            '<span class=\"lightbox-close\">&times;</span>' +
                            '<div class=\"lightbox-inner\">' +
                                '<div class=\"lightbox-card\"><img id=\"lightbox-img\" src=\"\" alt=\"\"></div>' +
                            '</div>';
                        document.body.appendChild(lightbox);
                    }

                    var lightboxImg   = document.getElementById('lightbox-img');
                    var closeIcon     = lightbox.querySelector('.lightbox-close');
                    function openArticleLightbox(imgEl) {
                        if (!imgEl || !lightboxImg) return;
                        var src = imgEl.currentSrc || imgEl.dataset.src || imgEl.src;
                        if (!src) return;
                        lightboxImg.src = src;
                        lightbox.classList.add('active');
                    }

                    function closeArticleLightbox() {
                        lightbox.classList.remove('active');
                    }

                    imageList.forEach(function (img) {
                        img.addEventListener('click', function (e) {
                            e.stopPropagation();
                            openArticleLightbox(img);
                        });
                    });

                    lightbox.addEventListener('click', function (e) {
                        if (e.target === lightbox) {
                            closeArticleLightbox();
                        }
                    });

                    if (closeIcon) {
                        closeIcon.addEventListener('click', function (e) {
                            e.stopPropagation();
                            closeArticleLightbox();
                        });
                    }

                    // ESC 鍏抽棴鏂囩珷鐏
                    document.addEventListener('keydown', function (e) {
                        if (e.key === 'Escape' && lightbox.classList.contains('active')) {
                            closeArticleLightbox();
                        }
                    });
                }
            } catch (e) {
                // 蹇界暐鏂囩珷鍥剧墖鐏缁戝畾澶辫触
            }
        }, 600);
    }

    // 姝ｅ父鎯呭喌锛氱瓑 window.load 鍚庣暐寰欢杩熷啀鍏抽棴
    window.addEventListener('load', function() {
        // 涓€鏃?window.load 瑙﹀彂锛屽氨鍏佽鐩稿唽璇︽儏椤靛浘鐗囧紑濮嬪姞杞斤紝
        // 鍒╃敤鍔犺浇鍔ㄧ敾灞曠ず鏈熼棿杩欐鏃堕棿灏芥棭鍑嗗濂藉浘鐗囥€?
        window.__pageReadyForAlbumImages = true;
        if (typeof window.__flushPendingAlbumImages === 'function') {
            window.__flushPendingAlbumImages();
        }
        setTimeout(closeLoader, 200);
    });

    // 鍏滃簳鏂规锛氬嵆浣?window.load 闀挎椂闂翠笉瑙﹀彂锛屼篃寮哄埗鍦ㄦ渶澶ф椂闀垮悗鍏抽棴鍔犺浇鍔ㄧ敾
    // 閬垮厤鍥犱负澶栭儴璧勬簮锛堝绗笁鏂瑰瓧浣?CDN 鍥剧墖锛夋寕璧峰鑷撮〉闈竴鐩村仠鐣欏湪鈥滈〉闈㈠姞杞戒腑鈥︹€?
    const MAX_LOADER_DURATION = 8000; // ms
    setTimeout(closeLoader, MAX_LOADER_DURATION);
}

/**
 * 鍒濆鍖栧崱鐗囪繘鍏ュ姩鐢?
 */
function initAnimations() {
    const cards = document.querySelectorAll(
        '.glass-card, .event-card, .article-card, .album-card, .article-card-large, ' +
        '.article-card-large, .event-pill, .stat-card, .home-message-card'
    );

    // 瀹氫箟鍔ㄧ敾绫诲瀷鏁扮粍锛堟洿鑷劧鐨勫姩鐢伙級
    const animationTypes = [
        'fadeInUp',
        'fadeInDown',
        'fadeInLeft',
        'fadeInRight',
        'slideInUp',
        'slideInDown',
        'slideInLeft',
        'slideInRight',
        'zoomIn',
        'scaleIn'
    ];

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                const card = entry.target;

                // 鐩稿唽鍗＄墖鍜岄椤电暀瑷€鍗＄墖鐢辩€戝竷娴佸竷灞€鍑芥暟鍗曠嫭澶勭悊锛岃繖閲岀洿鎺ヨ烦杩?
                if ((card.classList.contains('album-card') &&
                     card.closest('.albums-masonry')) ||
                    // 鐣欒█鍗＄墖锛堥椤甸瑙堝拰鐣欒█澧欓〉锛夌粺涓€浜ょ粰鐎戝竷娴佸竷灞€澶勭悊娣″叆鍔ㄧ敾
                    (card.classList.contains('home-message-card') &&
                     (card.closest('.home-messages-masonry') || card.closest('.messages-masonry'))) ||
                    (card.classList.contains('message-item') &&
                     card.closest('.messages-masonry'))) {
                    return;
                }

                // 棣栭〉鍔ㄦ€佸崱鐗囷細浣跨敤涓嶈鍒欐粦鍏ュ姩鐢伙紝鍗曠嫭澶勭悊锛屼笉涓庡叾浠栧姩鐢诲啿绐?
                if (card.classList.contains('article-card-large')) {
                    // 涓嶈鍒欐粦鍏ワ細鍜岀浉鍐屽崱鐗囩€戝竷娴佷竴鏍风殑鏁堟灉 - 杞诲井涓嬬Щ+閫忔槑锛岀劧鍚庢粦鍏?
                    // 姣忎釜鍗＄墖鏈夐殢鏈虹殑寤惰繜鍜岃交寰殑宸﹀彸鍋忕Щ锛屽垱閫犱笉瑙勫垯鎰?
                    const baseOffsetY = 18;
                    const randomExtraY = Math.random() * 12; // 棰濆 Y 浣嶇Щ锛?-12px锛?
                    const offsetY = baseOffsetY + randomExtraY;
                    const direction = Math.random() > 0.5 ? 1 : -1;
                    const offsetX = direction * (Math.random() * 8); // 宸﹀彸杞诲井鍋忕Щ锛?-8px锛?
                    const delay = index * 80 + Math.random() * 40; // 鍩虹寤惰繜 + 闅忔満寤惰繜锛?-40ms锛?
                    // 绔嬪嵆娓呴櫎鎵€鏈夊彲鑳藉瓨鍦ㄧ殑鍔ㄧ敾绫诲拰鏍峰紡锛岀‘淇濆彧鎵ц涓€娆″姩鐢?
                    card.classList.remove('animate-ready', 'animate-in', 'animate-fadeInUp', 'animate-fadeInDown', 'animate-dynamic-card');
                    card.removeAttribute('style');
                    card.setAttribute('data-animation-handled', 'true');

                    // 璁剧疆鍒濆鐘舵€?
                    card.style.opacity = '0';
                    card.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
                    card.style.transition = `opacity 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${delay}ms, transform 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${delay}ms`;

                    requestAnimationFrame(() => {
                        setTimeout(() => {
                            card.style.opacity = '1';
                            card.style.transform = 'translate3d(0, 0, 0)';
                            card.classList.add('animate-in', 'animate-dynamic-card');
                            setTimeout(() => {
                                card.classList.add('animation-complete');
                                card.style.transition = '';
                            }, 600 + delay);
                        }, 50);
                    });

                    observer.unobserve(card);
                    return; // 鎻愬墠杩斿洖锛屼笉鎵ц鍚庣画鐨勯€氱敤鍔ㄧ敾
                }

                // 鏍规嵁鍗＄墖绫诲瀷閫夋嫨涓嶅悓鐨勫姩鐢伙紙鏇磋嚜鐒剁殑鍔ㄧ敾锛?
                let animationType;
                if (card.classList.contains('event-pill')) {
                    // 浜嬩欢鍗＄墖锛氬師鍦颁笂涓嬬炕杞?
                    animationType = 'flipInY';
                } else if (card.classList.contains('stat-card')) {
                    // 缁熻鍗＄墖锛氱缉鏀捐繘鍏?
                    animationType = 'zoomIn';
                } else {
                    // 鍏朵粬鍗＄墖锛氫粠鍔ㄧ敾鏁扮粍涓惊鐜€夋嫨
                    animationType = animationTypes[index % animationTypes.length];
                }

                // 閫氱敤绫诲姩鐢?
                requestAnimationFrame(() => {
                    setTimeout(() => {
                        // 娣诲姞鍔ㄧ敾绫?
                        card.classList.add('animate-in', `animate-${animationType}`);
                        // 鍔ㄧ敾瀹屾垚鍚庣Щ闄ill-change浠ラ噴鏀捐祫婧?
                        setTimeout(() => {
                            card.classList.add('animation-complete');
                        }, card.classList.contains('event-pill') ? 800 : 600); // flipInY鍔ㄧ敾鏄?.8s
                    }, index * 80);
                });

                observer.unobserve(card);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    cards.forEach((card) => {
        // 鍔ㄦ€佸崱鐗囦笉娣诲姞 animate-ready 绫伙紝閬垮厤CSS鍔ㄧ敾绫诲啿绐?
        if (!card.classList.contains('article-card-large')) {
            // 浜嬩欢鍗＄墖锛氬彧娣诲姞绫伙紝涓嶈缃唴鑱旀牱寮忥紝璁〤SS瀹屽叏鎺у埗
            if (card.classList.contains('event-pill')) {
                // 纭繚鍒濆鐘舵€佹槸闅愯棌鐨勶紙鐢盋SS鎺у埗锛?
                card.style.visibility = 'visible'; // 淇濇寔鍙鎬э紝浣唎pacity鐢盋SS鎺у埗
            }
            card.classList.add('animate-ready');
        }
        observer.observe(card);
    });
}

/**
 * 鍒濆鍖栨噿鍔犺浇
 */
function initLazyLoading() {
    const images = document.querySelectorAll('img[data-src]');

    // 鐢ㄤ簬璁板綍鍦ㄩ〉闈㈡湭瀹屽叏灏辩华鏃讹紝宸茬粡杩涘叆瑙嗗彛浣嗗皻鏈湡姝ｅ姞杞界殑鍥剧墖
    const pendingImages = new Set();

    if (typeof window.__pageReadyForImages === 'undefined') {
        window.__pageReadyForImages = false;
    }
    // 鐩稿唽璇︽儏椤靛浘鐗囧厑璁稿湪鍔犺浇鍔ㄧ敾浠嶆樉绀烘椂鎻愬墠鍔犺浇锛?
    // 閫氳繃鍗曠嫭鐨勬爣璁颁笌鏅€氬浘鐗囧尯鍒嗗紑銆?
    if (typeof window.__pageReadyForAlbumImages === 'undefined') {
        window.__pageReadyForAlbumImages = false;
    }

    // 涓烘噿鍔犺浇鍥剧墖璁剧疆涓€涓渶灏忓彲鎰熺煡鐨勮繃娓℃椂闂达紝閬垮厤鍦ㄦ瀬蹇綉缁滀笅鈥滅灛绉烩€?
    const MIN_FADE_DURATION = 180; // ms

    function loadLazyImage(img, observer) {
        if (!img || !img.dataset) return;

        // 璁板綍寮€濮嬭繘鍏ユ噿鍔犺浇闃舵鐨勬椂闂?
        if (!img.dataset.lazyStart) {
            img.dataset.lazyStart = String(Date.now());
        }

        // 鎳掑姞杞芥椂鍐嶆爣璁颁负 lazy-image锛屼繚鐣欏崰浣嶅浘鍙
        img.classList.add('lazy-image');

        const handleLoad = () => {
            const start = parseInt(img.dataset.lazyStart || Date.now(), 10);
            const elapsed = Date.now() - start;
            const remaining = Math.max(0, MIN_FADE_DURATION - elapsed);

            setTimeout(() => {
                img.classList.add('image-loaded');
                delete img.dataset.lazyStart;

                // 濡傛灉璇ュ浘鐗囨槸閫氳繃棰勫彇鏂瑰紡鍔犺浇鐨勶紝鍔犺浇瀹屾垚鍚庡彲瀹夊叏閲婃斁 objectURL
                if (img.dataset.prefetchedUrl) {
                    try {
                        URL.revokeObjectURL(img.dataset.prefetchedUrl);
                    } catch (e) {
                        // 蹇界暐閲婃斁閿欒锛岄伩鍏嶅奖鍝嶄富娴佺▼
                    }
                    delete img.dataset.prefetchedUrl;
                }

                // 鐩稿唽璇︽儏椤电€戝竷娴侊細鍦ㄧ浉鍐屽浘鐗囩湡姝ｅ姞杞藉畬鎴愬苟鏍囪涓?image-loaded 鍚庯紝
                // 涓诲姩閫氱煡鐎戝竷娴佸竷灞€杩涜涓€娆￠噸鎺掞紝閬垮厤鎳掑姞杞藉悗楂樺害鍙樺寲瀵艰嚧鐨勫崱鐗囬噸鍙犮€?
                const wall = img.closest('.album-photo-wall');
                if (wall) {
                    try {
                        let evt;
                        if (typeof Event === 'function') {
                            evt = new Event('albumPhotoLoaded');
                        } else if (document.createEvent) {
                            evt = document.createEvent('Event');
                            evt.initEvent('albumPhotoLoaded', true, true);
                        }
                        if (evt) {
                            document.dispatchEvent(evt);
                        }
                    } catch (e) {
                        // 蹇界暐浜嬩欢娲惧彂閿欒锛岄伩鍏嶅奖鍝嶄富娴佺▼
                    }
                }
            }, remaining);
        };

        const isAlbumImage = img.closest('.album-photo-media') || img.closest('.album-grid-item');

        if (isAlbumImage) {
            // 鐩稿唽鐩稿叧鍥剧墖锛氬彧鍦ㄧ湡姝ｇ殑 data-src 鍔犺浇瀹屾垚鍚庡啀鏍囪 image-loaded
            img.addEventListener('load', handleLoad, { once: true });
        } else {
            // 鍏朵粬鍥剧墖锛氬鏋滃凡缁忕紦瀛樺畬鎴愶紝鐩存帴瑙﹀彂娣″叆锛涘惁鍒欑瓑寰?load 浜嬩欢
            if (img.complete && img.naturalWidth !== 0) {
                handleLoad();
            } else {
                img.addEventListener('load', handleLoad, { once: true });
            }
        }

        // 鐩爣 URL锛氫紭鍏堥€夋嫨 WebP锛屽叾娆″洖閫€鍒板師濮?URL銆?
        let targetUrl = img.dataset.src || '';
        const webpUrl = img.dataset.srcWebp || '';

        // 濡傛灉宸叉湁閫氳繃 fetch 棰勫彇鐨勭粨鏋滐紝浼樺厛浣跨敤棰勫彇 URL锛堥€氬父涓烘渶缁堝疄闄呰姹傜殑 URL锛?
        const prefetchedUrl = img.dataset.prefetchedUrl;
        if (prefetchedUrl) {
            targetUrl = prefetchedUrl;
        } else if (webpUrl && window.__supportsWebP) {
            targetUrl = webpUrl;

            // 濡傛灉 WebP 鍔犺浇澶辫触锛屼紭鍏堝洖閫€鍒板師濮?data-src
            const fallback = img.dataset.src || '';
            if (fallback) {
                img.addEventListener('error', function handleError() {
                    img.removeEventListener('error', handleError);
                    img.src = fallback;
                });
            }
        }

        if (targetUrl) {
            img.src = targetUrl;
        }

        img.removeAttribute('data-src');

        if (observer) {
            observer.unobserve(img);
        }
    }

    const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                const isAlbumImage = img.closest('.album-photo-media') || img.closest('.album-grid-item');

                // 濡傛灉椤甸潰杩樻病鍑嗗濂藉姞杞藉浘鐗囷紝鍒欏皢鍏跺姞鍏ュ緟鍔犺浇闃熷垪锛岀瓑鍔犺浇鍔ㄧ敾缁撴潫鍚庡啀缁熶竴瑙﹀彂
                if (!window.__pageReadyForImages) {
                    // 鐩稿唽璇︽儏椤靛浘鐗囷細鍦?window.load 涔嬪悗鍗冲彲寮€濮嬪姞杞斤紝
                    // 涓嶅繀绛夊姞杞藉姩鐢诲畬鍏ㄦ秷澶憋紝浠庤€屽湪缃戠粶鑹ソ鏃跺敖鍙兘鎻愬墠鍑嗗濂藉浘鐗囥€?
                    if (isAlbumImage && window.__pageReadyForAlbumImages) {
                        loadLazyImage(img, imageObserver);
                        return;
                    } else {
                        pendingImages.add(img);
                        return;
                    }
                }

                loadLazyImage(img, imageObserver);
            }
        });
    }, {
        // 鏇翠弗鏍肩殑鎳掑姞杞斤細浠呭湪鎺ヨ繎瑙嗗彛鏃舵墠瑙﹀彂鍔犺浇
        root: null,
        rootMargin: '0px 0px 150px 0px',
        threshold: 0.01
    });

    images.forEach(img => imageObserver.observe(img));

    // 鎻愪緵涓€涓叏灞€鏂规硶锛屼緵椤甸潰鍔犺浇鍔ㄧ敾缁撴潫鍚庤皟鐢細
    // 灏嗕箣鍓嶈繘鍏ヨ鍙ｄ絾琚寕璧风殑鍥剧墖涓€娆℃€цЕ鍙戠湡姝ｅ姞杞?
    window.__flushPendingLazyImages = function() {
        if (!window.__pageReadyForImages) return;
        pendingImages.forEach((img) => {
            loadLazyImage(img, imageObserver);
            pendingImages.delete(img);
        });
    };

    // 鎻愪緵涓€涓粎閽堝鐩稿唽璇︽儏椤靛浘鐗囩殑鍒锋柊鏂规硶锛屽湪 window.load 涔嬪悗鍗冲彲璋冪敤锛?
    // 璁╁凡缁忚繘鍏ヨ鍙ｇ殑鐩稿唽鍥剧墖鍦ㄥ姞杞藉姩鐢讳粛鏄剧ず鏃跺氨寮€濮嬪姞杞姐€?
    window.__flushPendingAlbumImages = function() {
        pendingImages.forEach((img) => {
            const isAlbumImage = img.closest('.album-photo-media') || img.closest('.album-grid-item');
            if (isAlbumImage) {
                loadLazyImage(img, imageObserver);
                pendingImages.delete(img);
            }
        });
    };
}

/**
 * 鐩稿唽璇︽儏椤靛浘鐗囬鍙栵細鍦ㄤ笉闃诲 window.load 鐨勫墠鎻愪笅锛?
 * 鎻愬墠閫氳繃 fetch 棰勫彇棣栧睆闄勮繎鐨勭浉鍐屽浘鐗囷紝鎻愬崌濂界綉鍦烘櫙涓嬬殑棣栧睆浣撻獙銆?
 */
function initAlbumImagePrefetch() {
    if (typeof window.fetch !== 'function' || typeof window.Blob === 'undefined') {
        return;
    }

    const wall = document.querySelector('.album-photo-wall');
    if (!wall) return;

    const candidates = wall.querySelectorAll('.album-photo-media img[data-src]');
    if (!candidates.length) return;

    const PREFETCH_LIMIT = 8; // 棰勫彇鍓?8 寮犵浉鍐屽浘鐗?
    let count = 0;

    candidates.forEach((img) => {
        if (count >= PREFETCH_LIMIT) return;
        let url = img.dataset.src || '';
        const webpUrl = img.dataset.srcWebp || '';
        if (window.__supportsWebP && webpUrl) {
            url = webpUrl;
        }
        if (!url) return;

        count++;

        // 閬垮厤閲嶅棰勫彇
        if (img.dataset.prefetching === '1' || img.dataset.prefetchedUrl) {
            return;
        }
        img.dataset.prefetching = '1';

        fetch(url, { cache: 'force-cache' })
            .then(function (resp) {
                if (!resp.ok) {
                    throw new Error('album image prefetch failed');
                }
                return resp.blob();
            })
            .then(function (blob) {
                const objectUrl = URL.createObjectURL(blob);
                img.dataset.prefetchedUrl = objectUrl;
            })
            .catch(function () {
                // 棰勫彇澶辫触鏃朵笉褰卞搷姝ｅ父鎳掑姞杞斤紝蹇界暐閿欒
            })
            .finally(function () {
                delete img.dataset.prefetching;
            });
    });
}

/**
 * 鍏ㄧ珯鍥剧墖鍔犺浇澶辫触鏃剁殑缁熶竴鍏滃簳锛氫娇鐢ㄦ湰鍦?Coverloaderror 鍥?
 */
function initImageErrorFallback() {
    const FALLBACK_SRC = '/assets/images/Coverloaderror.jpg';

    function onError(e) {
        const img = e.target;
        if (!img || img.tagName !== 'IMG') return;
        if (img.dataset && img.dataset.mapTile === '1') return;

        // 宸茬粡鏄厹搴曞浘锛屾垨娌℃湁 src 鏃朵笉澶勭悊
        if (!img.src || img.src.indexOf('Coverloaderror.jpg') !== -1) return;

        // 濡傛灉褰撳墠 src 鏄?webp锛岃€?data-src 杩樻湁鍘熷鏍煎紡锛屽厛鍥為€€鍒板師濮?data-src
        if (img.dataset && img.dataset.src && img.src !== img.dataset.src) {
            img.src = img.dataset.src;
            return;
        }

        // 鏈€缁堝厹搴曪細浣跨敤鏈湴 Coverloaderror 鍥?
        img.src = FALLBACK_SRC;
    }

    // 鎹曡幏闃舵鐩戝惉鎵€鏈?IMG 鐨?error 浜嬩欢锛岄伩鍏嶉€愪釜缁?
    document.addEventListener('error', onError, true);
}

/**
 * 棣栭〉澶у浘鎳掑姞杞斤紙canvas 鐗堬級锛?
 * 浣跨敤闅愯棌鐨?Image 棰勫姞杞?+ canvas 涓€娆℃€х粯鍒讹紝瀹屽叏閬垮厤鈥滃垎鍧?鍒嗘鈥濇樉绀猴紝
 * 鐒跺悗鍦?canvas 涓婂仛浠庢ā绯婂埌娓呮櫚鐨勭嚎鎬ц繃娓°€?
 */
function initHeaderBannerLazyLoad() {
    const banner = document.querySelector('.header-background[data-bg]');
    if (!banner) return;

    const url = banner.getAttribute('data-bg');
    if (!url) return;

    // 鍒涘缓 canvas锛岀敤鏉ユ壙杞芥渶缁堢敾闈?
    let canvas = banner.querySelector('.header-image-canvas');
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'header-image-canvas';
        const overlay = banner.querySelector('.header-overlay');
        if (overlay && overlay.parentNode === banner) {
            banner.insertBefore(canvas, overlay);
        } else {
            banner.insertBefore(canvas, banner.firstChild);
        }
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return;
    }

    let loadedImg = null;

    function handleImageReady(img) {
        if (!img || !img.naturalWidth || !img.naturalHeight) return;

        loadedImg = img;
        try {
            drawCoverImage(loadedImg);
        } catch (e) {
            // 缁樺埗寮傚父鏃朵繚鎸佽儗鏅壊锛岄伩鍏嶆姤閿欐墦鏂悗缁€昏緫
        }

        banner.removeAttribute('data-bg');
        banner.__bgLoaded = true;
        banner.__bgLoading = false;
        banner.__pendingBg = false;

        // 鍥剧墖宸茬粡缁樺埗鍒?canvas 鍚庯紝鍐嶈Е鍙戜粠楂樻柉妯＄硦鍒版竻鏅扮殑绾挎€ц繃娓?
        requestAnimationFrame(function () {
            canvas.classList.add('header-image-canvas-loaded');
        });

        // 鍥剧墖鍔犺浇瀹屾垚鍚庯紝鐩戝惉绐楀彛灏哄鍙樺寲锛屾寜 cover 瑙勫垯閲嶆柊缁樺埗涓€娆?
        if (!banner.__headerCanvasResizeBound) {
            banner.__headerCanvasResizeBound = true;
            let resizeTimer = null;
            window.addEventListener('resize', function () {
                if (!loadedImg) return;
                if (resizeTimer) clearTimeout(resizeTimer);
                resizeTimer = setTimeout(function () {
                    drawCoverImage(loadedImg);
                }, 150);
            });
        }
    }

    function drawCoverImage(img) {
        if (!img || !img.naturalWidth || !img.naturalHeight) return;

        const dpr = window.devicePixelRatio || 1;
        const rect = banner.getBoundingClientRect();
        const targetWidth = Math.max(1, Math.round(rect.width * dpr));
        const targetHeight = Math.max(1, Math.round(rect.height * dpr));

        canvas.width = targetWidth;
        canvas.height = targetHeight;

        // 璁?CSS 灏哄淇濇寔涓庡鍣ㄤ竴鑷达紝閬垮厤楂?DPI 涓嬬殑鎷変几妯＄硦
        canvas.style.width = rect.width + 'px';
        canvas.style.height = rect.height + 'px';

        const imgRatio = img.naturalWidth / img.naturalHeight;
        const targetRatio = targetWidth / targetHeight;

        let drawWidth, drawHeight;
        if (imgRatio > targetRatio) {
            // 鍥剧墖鏇村锛屼互楂樺害涓哄熀鍑嗚鍓?
            drawHeight = targetHeight;
            drawWidth = drawHeight * imgRatio;
        } else {
            // 鍥剧墖鏇寸獎锛屼互瀹藉害涓哄熀鍑嗚鍓?
            drawWidth = targetWidth;
            drawHeight = drawWidth / imgRatio;
        }

        const dx = (targetWidth - drawWidth) / 2;
        const dy = (targetHeight - drawHeight) / 2;

        ctx.clearRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, dx, dy, drawWidth, drawHeight);
    }

    // 鐩存帴閫氳繃 Image 鍔犺浇锛氫綔涓?fetch 澶辫触鏃剁殑鍏滃簳鏂规
    function startLoad() {
        if (banner.__bgLoaded || banner.__bgLoading) return;

        banner.__bgLoading = true;

        const loaderImg = new Image();
        loaderImg.decoding = 'async';

        loaderImg.onload = function () {
            handleImageReady(loaderImg);
        };

        loaderImg.onerror = function () {
            // 鍑洪敊鎯呭喌涓嬩笉鍙嶅閲嶈瘯锛屼繚鐣欑函榛戣儗鏅紝閬垮厤褰卞搷鍏朵粬閫昏緫
            banner.__bgLoading = false;
            banner.__bgLoaded = true;
            banner.__pendingBg = false;
            banner.removeAttribute('data-bg');
        };

        loaderImg.src = url;
    }

    // 浣跨敤 fetch 鎻愬墠璇锋眰澶у浘鏁版嵁锛岄伩鍏嶉樆濉?window.load锛?
    // 鐒跺悗鍦ㄥ唴瀛樹腑瑙ｇ爜骞朵竴娆℃€х粯鍒跺埌 canvas銆?
    function startFetch() {
        if (banner.__bgLoaded || banner.__bgLoading) return;

        // 娴忚鍣ㄤ笉鏀寔 fetch 绛夌壒鎬ф椂锛岄€€鍥炲埌鐩存帴 Image 鍔犺浇
        if (typeof window.fetch !== 'function' || typeof window.Blob === 'undefined') {
            startLoad();
            return;
        }

        banner.__bgLoading = true;

        fetch(url, { cache: 'force-cache' })
            .then(function (resp) {
                if (!resp.ok) {
                    throw new Error('banner image fetch failed');
                }
                return resp.blob();
            })
            .then(function (blob) {
                const objectUrl = URL.createObjectURL(blob);
                const img = new Image();
                img.decoding = 'async';

                img.onload = function () {
                    URL.revokeObjectURL(objectUrl);
                    handleImageReady(img);
                };

                img.onerror = function () {
                    URL.revokeObjectURL(objectUrl);
                    // fetch 鎴愬姛浣嗚В鐮佸け璐ユ椂锛岄€€鍥炲埌鐩存帴 Image 鍔犺浇
                    banner.__bgLoading = false;
                    banner.__bgLoaded = false;
                    startLoad();
                };

                img.src = objectUrl;
            })
            .catch(function () {
                // fetch 澶辫触鏃堕€€鍥炲埌鐩存帴 Image 鍔犺浇
                banner.__bgLoading = false;
                banner.__bgLoaded = false;
                startLoad();
            });
    }

    // 椤甸潰鑴氭湰鍒濆鍖栧悗灏辩珛鍗冲紑濮嬮€氳繃 fetch 鍚庡彴鍔犺浇澶у浘锛?
    // 涓嶄緷璧?window.load锛屼篃涓嶄細闃诲鍔犺浇鍔ㄧ敾鐨勭粨鏉熴€?
    startFetch();
}

/**
 * 鎭嬬埍澶╂暟璁℃暟鍔ㄦ晥
 */
function initLoveCounter() {
    const counter = document.querySelector('.counter-number');
    if (!counter) return;
    if (counter.__loveCounterReady) return;
    counter.__loveCounterReady = true;

    const target = parseInt(counter.dataset.target || counter.textContent, 10);
    if (!target || isNaN(target)) return;

    let start = 0;
    const duration = 1600; // 鍔ㄧ敾鎬绘椂闀匡紙ms锛?
    const startTime = performance.now();

    function update(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out
        const value = Math.floor(start + (target - start) * eased);
        counter.textContent = value.toString();
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            counter.textContent = target.toString();
        }
    }

    // 杞诲井寤惰繜锛岃甯冨眬鍏堢ǔ瀹?
    setTimeout(() => requestAnimationFrame(update), 300);
}

/**
 * 缁熻鍗＄墖鏁板瓧涓庤繘搴︽潯鍔ㄦ晥
 */
function initStatCounters() {
    const numbers = document.querySelectorAll('.stat-number');
    if (!numbers.length) return;

    numbers.forEach((el) => {
        if (el.__statCounterReady) return;
        el.__statCounterReady = true;
        const target = parseInt(el.dataset.target || el.textContent, 10);
        if (!target || isNaN(target)) return;

        const bar = el.parentElement.querySelector('.stat-progress-bar');
        const duration = 1200;
        const startTime = performance.now();
        const start = 0;

        function update(now) {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const value = Math.floor(start + (target - start) * eased);
            el.textContent = value.toString();

            if (bar) {
                const percent = Math.min(target, 100);
                bar.style.width = (percent * eased) + '%';
            }

            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }

        requestAnimationFrame(update);
    });
}

/**
 * 鏄剧ず鎻愮ず娑堟伅
 */
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: rgba(255, 255, 255, 0.9);
        backdrop-filter: blur(20px);
        border-radius: 10px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        z-index: 10000;
        animation: slideIn 0.3s ease;
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/**
 * 鏍煎紡鍖栨棩鏈?
 */
function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return minutes + '\u5206\u949f\u524d';
    if (hours < 24) return hours + '\u5c0f\u65f6\u524d';
    if (days < 30) return `${days}天前`;

    return date.toLocaleDateString('zh-CN');
}

// 娣诲姞鍔ㄧ敾鏍峰紡
const style = document.createElement('style');
style.textContent = `
    /* Toast 鍔ㄧ敾 */
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }

    /* 婕傛诞鐖卞績鍔ㄧ敾 */
    .floating-heart {
        position: fixed;
        bottom: -40px;
        font-size: 1.2rem;
        color: rgba(255, 138, 181, 0.25);
        pointer-events: none;
        z-index: 1;
        animation: floatUp 12s linear infinite;
    }

    @keyframes floatUp {
        0% {
            transform: translate3d(0, 0, 0) scale(0.8);
            opacity: 0;
        }
        20% {
            opacity: 1;
        }
        80% {
            opacity: 0.8;
        }
        100% {
            transform: translate3d(0, -120vh, 0) scale(1.2);
            opacity: 0;
        }
    }

    /* 椤甸潰鍔犺浇鍔ㄧ敾锛氫笁鐜棆杞姞杞藉櫒 */
    .page-loader {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(248, 250, 252, 0.96);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        transition: opacity 0.6s ease;
        overflow: hidden;
    }

    .page-loader.fade-out {
        opacity: 0;
        pointer-events: none;
    }

    .loader-content {
        position: relative;
        text-align: center;
        z-index: 1;
    }

    .loader-text {
        color: #6b7280;
        font-size: 0.9rem;
        margin-top: 1rem;
        animation: pulse 1.5s ease-in-out infinite;
    }

    @keyframes pulse {
        0%, 100% { opacity: 0.6; transform: translateY(0); }
        50% { opacity: 1; transform: translateY(-1px); }
    }

    /* triple-spinner 鏍峰紡锛堝熀浜庣ず渚嬫牱寮忥紝鏀逛负娴呰壊涓婚锛?*/
    .triple-spinner {
        display: block;
        position: relative;
        width: 120px;
        height: 120px;
        border-radius: 50%;
        border: 5px solid transparent;
        border-top: 5px solid #ff8ab5;
        animation: spin 1.8s linear infinite;
    }

    .triple-spinner::before,
    .triple-spinner::after {
        content: "";
        position: absolute;
        border-radius: 50%;
        border: 5px solid transparent;
    }

    .triple-spinner::before {
        top: 10px;
        left: 10px;
        right: 10px;
        bottom: 10px;
        border-top-color: #fb7185;
        animation: spin 2.3s linear infinite;
    }

    .triple-spinner::after {
        top: 22px;
        left: 22px;
        right: 22px;
        bottom: 22px;
        border-top-color: #fbbf24;
        animation: spin 1.4s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }

    /* 鍗＄墖鍔ㄧ敾鍩虹 */
    .animate-ready {
        opacity: 0;
    }

    /* 娣″叆涓婃粦 - 浣跨敤GPU鍔犻€燂紙鏀炬參鑺傚锛?*/
    .animate-ready.animate-fadeInUp {
        transform: translate3d(0, 40px, 0);
    }
    .animate-ready.animate-in.animate-fadeInUp {
        opacity: 1;
        transform: translate3d(0, 0, 0);
        transition: opacity 1s ease-out, transform 1s ease-out;
    }
    .animate-ready.animate-in.animate-fadeInUp.animation-complete {
        transition: none;
    }

    /* 鐩稿唽鍗＄墖鐗规畩浼樺寲 - 浣跨敤绠€鍗曟贰鍏ワ紝閬垮厤鍋跺彂鍔ㄧ敾澶辨晥 */
    .albums-masonry .album-card.animate-ready {
        opacity: 0;
        transform: translate3d(0, 0, 0);
        transition: opacity 0.45s ease-out, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .albums-masonry .album-card.animate-ready.animate-in {
        opacity: 1;
        transform: translate3d(0, 0, 0);
    }

    /* 纭繚鐩稿唽鍗＄墖鐨刪over transition濮嬬粓鐢熸晥锛屼笌鏂囩珷鍗＄墖淇濇寔涓€鑷?*/
    .album-card {
        transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) !important, box-shadow 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) !important, border-color 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
    }

    /* 娣″叆涓嬫粦 */
    .animate-ready.animate-fadeInDown {
        transform: translateY(-30px);
    }
    .animate-ready.animate-in.animate-fadeInDown {
        opacity: 1;
        transform: translateY(0);
        animation: fadeInDown 1.1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 娣″叆宸︽粦 */
    .animate-ready.animate-fadeInLeft {
        transform: translateX(-30px);
    }
    .animate-ready.animate-in.animate-fadeInLeft {
        opacity: 1;
        transform: translateX(0);
        animation: fadeInLeft 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 娣″叆鍙虫粦 */
    .animate-ready.animate-fadeInRight {
        transform: translateX(30px);
    }
    .animate-ready.animate-in.animate-fadeInRight {
        opacity: 1;
        transform: translateX(0);
        animation: fadeInRight 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* Y杞寸炕杞紙涓婁笅缈昏浆锛?*/
    .animate-ready.animate-flipInY {
        transform: perspective(1000px) rotateY(90deg);
        opacity: 0;
        visibility: visible;
    }
    .animate-ready.animate-in.animate-flipInY {
        opacity: 1 !important;
        animation: flipInY 0.8s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;
    }


    /* 缂╂斁杩涘叆 */
    .animate-ready.animate-zoomIn {
        transform: scale(0.5);
    }
    .animate-ready.animate-in.animate-zoomIn {
        opacity: 1;
        animation: zoomIn 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 缂╂斁杩涘叆锛堝彟涓€绉嶏級 */
    .animate-ready.animate-scaleIn {
        transform: scale(0.8);
    }
    .animate-ready.animate-in.animate-scaleIn {
        opacity: 1;
        animation: scaleIn 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 涓婃粦杩涘叆 */
    .animate-ready.animate-slideInUp {
        transform: translateY(50px);
    }
    .animate-ready.animate-in.animate-slideInUp {
        opacity: 1;
        animation: slideInUp 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 涓嬫粦杩涘叆 */
    .animate-ready.animate-slideInDown {
        transform: translateY(-50px);
    }
    .animate-ready.animate-in.animate-slideInDown {
        opacity: 1;
        animation: slideInDown 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 宸︽粦杩涘叆 */
    .animate-ready.animate-slideInLeft {
        transform: translateX(-50px);
    }
    .animate-ready.animate-in.animate-slideInLeft {
        opacity: 1;
        animation: slideInLeft 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* 鍙虫粦杩涘叆 */
    .animate-ready.animate-slideInRight {
        transform: translateX(50px);
    }
    .animate-ready.animate-in.animate-slideInRight {
        opacity: 1;
        animation: slideInRight 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }


    /* 鍥剧墖鍔犺浇鍔ㄧ敾锛氫粎浣滅敤浜庢噿鍔犺浇鍥剧墖锛岄伩鍏嶅奖鍝嶅叾浠栨櫘閫氬浘鐗?
       鍗犱綅鍥惧拰鐪熷疄鍥剧墖鍏辩敤鍚屼竴涓?<img>锛岃繘鍏ユ噿鍔犺浇闃舵鏃朵笉鍐嶆妸鍥剧墖闅愯棌锛?
       鑰屾槸閫氳繃杞诲井妯＄硦 + 閫忔槑搴︽贰鍏ユ帶鍒惰繃娓℃椂闀?*/
    img.lazy-image {
        opacity: 0.6;
        filter: blur(6px);
        transform: scale(1.02);
        transition:
            opacity 0.28s ease,
            filter 0.4s ease,
            transform 0.4s ease;
    }

    /* 鎳掑姞杞藉浘鐗囧姞杞藉畬鎴愶細浠庤交寰ā绯婇€愭笎鍙樻竻鏅板苟缂╁洖 */
    img.lazy-image.image-loaded {
        opacity: 1;
        filter: blur(0);
        transform: scale(1);
    }

    /* 鎸夐挳娉㈢汗鏁堟灉 */
    .ripple-effect {
        position: absolute;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.6);
        transform: scale(0);
        animation: ripple 0.6s ease-out;
        pointer-events: none;
    }

    @keyframes ripple {
        to {
            transform: scale(4);
            opacity: 0;
        }
    }

    /* 鍩虹鍔ㄧ敾鍏抽敭甯?*/
    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translate3d(0, 30px, 0);
        }
        to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
        }
    }

    @keyframes fadeInDown {
        from {
            opacity: 0;
            transform: translateY(-30px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    @keyframes fadeInLeft {
        from {
            opacity: 0;
            transform: translateX(-30px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }

    @keyframes fadeInRight {
        from {
            opacity: 0;
            transform: translateX(30px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }


    /* 缂╂斁杩涘叆 - 鏇磋嚜鐒讹紝浣跨敤GPU鍔犻€?*/
    @keyframes zoomIn {
        from {
            opacity: 0;
            transform: scale3d(0.9, 0.9, 1);
        }
        to {
            opacity: 1;
            transform: scale3d(1, 1, 1);
        }
    }

    @keyframes scaleIn {
        from {
            opacity: 0;
            transform: scale3d(0.95, 0.95, 1);
        }
        to {
            opacity: 1;
            transform: scale3d(1, 1, 1);
        }
    }

    /* 婊戝叆鍔ㄧ敾 */
    @keyframes slideInUp {
        from {
            opacity: 0;
            transform: translateY(50px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    @keyframes slideInDown {
        from {
            opacity: 0;
            transform: translateY(-50px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    @keyframes slideInLeft {
        from {
            opacity: 0;
            transform: translateX(-50px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }

    @keyframes slideInRight {
        from {
            opacity: 0;
            transform: translateX(50px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }

    /* Y杞寸炕杞姩鐢伙紙涓婁笅缈昏浆锛?*/
    @keyframes flipInY {
        from {
            opacity: 0;
            transform: perspective(1000px) rotateY(90deg);
        }
        to {
            opacity: 1;
            transform: perspective(1000px) rotateY(0deg);
        }
    }


    /* 杩囨浮鍔ㄧ敾澧炲己 */
    .glass-card:not(.home-message-card):not(.message-item),
    .article-card-large {
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .btn,
    .btn-view,
    .section-view-btn {
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        position: relative;
        overflow: hidden;
    }

    /* 鎮仠鏁堟灉澧炲己 */
    .glass-card:not(.home-message-card):not(.message-item):hover,
    .article-card-large:hover {
        box-shadow: 0 12px 40px rgba(255, 138, 181, 0.2);
    }

    /* 鍔犺浇鐘舵€?*/
    .btn.loading {
        pointer-events: none;
        opacity: 0.7;
    }

    .btn.loading::after {
        content: '';
        position: absolute;
        width: 16px;
        height: 16px;
        top: 50%;
        left: 50%;
        margin-left: -8px;
        margin-top: -8px;
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top-color: rgba(255, 255, 255, 1);
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }
`;
document.head.appendChild(style);

// 鍒濆鍖栧叏灞€鍥剧墖閿欒鍏滃簳
document.addEventListener('DOMContentLoaded', function () {
    try {
        initImageErrorFallback();
    } catch (e) {
        console.warn('初始化图片错误兜底失败', e);
    }
});

/**
 * 妗岄潰绔儗鏅紓娴埍蹇?- 宸茬鐢?
 */
function initFloatingHearts() {
    // 宸茬鐢ㄦ紓娴埍蹇冨姩鐢?
    return;
}

/**
 * 鍒濆鍖栫€戝竷娴佸竷灞€ - 浣跨敤JavaScript缁濆瀹氫綅锛屾敮鎸佸涓鍣?
 */
function initMasonryLayout() {
    // 鐩稿唽璇︽儏椤靛浘鐗囩€戝竷娴?
    initMasonryForContainer('.album-photo-wall', '.album-photo-item', 24);
    // 鐩稿唽鍗＄墖 Masonry锛氬鍔犲瀭鐩撮棿璺濓紝閬垮厤涓婁笅涓よ璐村お杩?
    initMasonryForContainer('.albums-masonry', '.album-card');
    // 澶勭悊棣栭〉鐣欒█鍗＄墖锛堜娇鐢ㄤ笌鐣欒█澧欑浉鍚岀殑娣″叆鍔ㄧ敾锛屼絾淇濇寔鍘熸湁鏍呮牸甯冨眬锛?
    initMasonryForContainer('.home-messages-masonry', '.message-card');
    // 澶勭悊鐣欒█澧欓〉闈㈢殑鐣欒█鍗＄墖
    initMasonryForContainer('.messages-masonry', '.message-item');
}

/**
 * 涓烘寚瀹氬鍣ㄥ垵濮嬪寲鐎戝竷娴佸竷灞€
 * @param {string} containerSelector
 * @param {string} cardSelector
 * @param {number} [verticalGap] 鍙€夛細鍨傜洿闂磋窛锛坧x锛夛紝涓嶄紶鍒欏拰姘村钩闂磋窛鐩稿悓
 */
function initMasonryForContainer(containerSelector, cardSelector, verticalGap) {
    const masonryContainer = document.querySelector(containerSelector);
    if (!masonryContainer) return;

    // 绉婚櫎鍐茬獊鐨勭被
    if (containerSelector === '.albums-masonry') {
        masonryContainer.classList.remove('albums-grid');
    }

    // 璁剧疆瀹瑰櫒涓虹浉瀵瑰畾浣?
    masonryContainer.style.position = 'relative';
    masonryContainer.style.width = '100%';

    const cards = Array.from(masonryContainer.querySelectorAll(cardSelector));
    if (cards.length === 0) return;

    // 涓哄崱鐗囨坊鍔犲姩鐢荤被
    cards.forEach(card => {
        if (!card.classList.contains('animate-ready')) {
            card.classList.add('animate-ready');
        }
    });

    function layoutMasonry() {
        const containerWidth = masonryContainer.offsetWidth;
        let gapH = 32; // 榛樿姘村钩闂磋窛锛坧x锛?
        // 鐩稿唽璇︽儏椤碉細绋嶅井缂╁皬姘村钩闂磋窛锛岃鍥剧墖鏇村ぇ銆佹洿绱у噾
        if (containerSelector === '.album-photo-wall') {
            gapH = 24;
        }
    const gapV = typeof verticalGap === 'number' ? verticalGap : gapH; // 垂直间距（px）
        let columnCount;

        // 鏍规嵁灞忓箷瀹藉害纭畾鍒楁暟
        if (containerSelector === '.album-photo-wall') {
            // 鐩稿唽璇︽儏椤碉細澶у睆 3 鍒楋紝涓睆 2 鍒楋紝灏忓睆 1 鍒?
            if (window.innerWidth >= 1200) {
                columnCount = 3;
            } else if (window.innerWidth >= 768) {
                columnCount = 2;
            } else {
                columnCount = 1;
            }
        } else {
            if (window.innerWidth >= 1200) {
                columnCount = 3;
            } else if (window.innerWidth >= 768) {
                columnCount = 2;
            } else {
                columnCount = 1;
            }
        }

        const columnWidth = (containerWidth - (gapH * (columnCount - 1))) / columnCount;
        const columns = Array(columnCount).fill(0);

        // 浣跨敤requestAnimationFrame浼樺寲鎬ц兘
        requestAnimationFrame(() => {
            cards.forEach(function(card, index) {
                // 鎵惧埌鏈€鐭殑鍒?
                const shortestColumnIndex = columns.indexOf(Math.min(...columns));
                const left = shortestColumnIndex * (columnWidth + gapH);
                const top = columns[shortestColumnIndex];

                // 璁剧疆鍗＄墖浣嶇疆鍜屽搴?
                card.style.position = 'absolute';
                card.style.left = left + 'px';
                card.style.top = top + 'px';
                card.style.width = columnWidth + 'px';
                card.style.marginBottom = '0';

                // 鏇存柊鍒楅珮搴︼紙浣跨敤offsetHeight鑾峰彇瀹為檯楂樺害锛?
                columns[shortestColumnIndex] += card.offsetHeight + gapV;
            });

            // 璁剧疆瀹瑰櫒楂樺害
            masonryContainer.style.height = Math.max(...columns) + 'px';
        });
    }

    // 绛夊緟鍥剧墖鍔犺浇骞跺湪鍔犺浇杩囩▼涓娆￠噸鎺掞紝閬垮厤闀垮浘绐佺劧鍑虹幇
    const images = masonryContainer.querySelectorAll('img');
    let layoutScheduled = false;

    function scheduleLayout() {
        if (layoutScheduled) return;
        layoutScheduled = true;
        // 寤惰繜甯冨眬锛岀‘淇滵OM宸叉覆鏌擄紝骞跺皢澶氭瑙﹀彂鍚堝苟
        setTimeout(() => {
            layoutMasonry();
            layoutScheduled = false;
        }, 60);
    }

    if (images.length === 0) {
        scheduleLayout();
    } else {
        images.forEach(function(img) {
            if (img.complete && img.naturalWidth !== 0) {
                // 宸插姞杞界殑鍥剧墖绔嬪嵆鍙備笌棣栨甯冨眬
                scheduleLayout();
            } else {
                img.addEventListener('load', scheduleLayout);
                img.addEventListener('error', scheduleLayout);
            }
        });
        // 鍒濆涔熷畨鎺掍竴娆″竷灞€锛屼互渚垮厛娓叉煋鏂囧瓧绛夊唴瀹?
        scheduleLayout();
    }

    // 鐩稿唽璇︽儏椤电€戝竷娴侊細鐩戝惉鎳掑姞杞藉畬鎴愬悗娲惧彂鐨勪簨浠讹紝閲嶆柊甯冨眬锛岄伩鍏嶆噿鍔犺浇鍚庨珮搴﹀彉鍖栧鑷寸殑閲嶅彔
    if (containerSelector === '.album-photo-wall') {
        document.addEventListener('albumPhotoLoaded', scheduleLayout);

        // 棰濆淇濋櫓锛氬湪鐢ㄦ埛蹇€熸粴鍔ㄦ椂涔熻Е鍙戝竷灞€閲嶆帓锛岄伩鍏嶆瀬绔儏鍐典笅鍑虹幇鐭殏鐨勯噸鍙?
        let scrollTimer = null;
        window.addEventListener('scroll', function () {
            if (scrollTimer) return;
            scrollTimer = setTimeout(function () {
                scrollTimer = null;
                scheduleLayout();
            }, 80);
        });
    }

    // 甯冨眬瀹屾垚鍚庤Е鍙戝崱鐗囧姩鐢?
    function triggerAnimations() {
        setTimeout(() => {
            const containerCards = Array.from(
                masonryContainer.querySelectorAll(cardSelector + '.animate-ready:not(.animate-in)')
            );

            // 涓虹暀瑷€鍗＄墖鎵撲贡涓€涓挱鏀鹃『搴忥紝鍒堕€犳洿鑷劧鐨勪笉瑙勫垯杩涘叆鏁堟灉
            const shuffledIndexes = containerCards.map((_, i) => i);
            for (let i = shuffledIndexes.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffledIndexes[i], shuffledIndexes[j]] = [shuffledIndexes[j], shuffledIndexes[i]];
            }

            containerCards.forEach((card, index) => {
                // 鍒ゆ柇鏄惁涓虹暀瑷€鍗＄墖锛堥椤垫垨鐣欒█澧欓〉闈級
                const isMessageCard = card.classList.contains('home-message-card') ||
                                     card.classList.contains('message-item') ||
                                     card.closest('.home-messages-masonry') ||
                                     card.closest('.messages-masonry');

                if (isMessageCard) {
                    // 鐣欒█鍗＄墖锛氬彧鍋氶€忔槑搴︽贰鍏ワ紝閬垮厤涓?hover 浣嶇Щ鍔ㄧ敾鍙犲姞
                    card.style.opacity = '0';
                    card.style.transition = 'opacity 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)';

                    // 鍩虹寤惰繜鎸夋墦涔卞悗鐨勯『搴忔潵锛岃拷鍔犲皯閲忛殢鏈烘姈鍔紝璁╁嚭鐜拌妭濂忔洿鑷劧
                    const sequenceIndex = shuffledIndexes[index];
                    const baseDelay = sequenceIndex * 80;
                    const jitter = Math.random() * 70; // 0-70ms 杞诲井鎶栧姩
                    const delay = baseDelay + jitter;

                    setTimeout(() => {
                        requestAnimationFrame(() => {
                            card.style.opacity = '1';
                            card.classList.add('animate-in');
                            setTimeout(() => {
                                card.classList.add('animation-complete');
                                card.style.removeProperty('transition');
                                void card.offsetHeight;
                            }, 600);
                        });
                    }, delay);
                } else {
                    // 鐩稿唽鍗＄墖锛氱畝鍖栦负娣″叆
                    card.style.opacity = '0';
                    card.style.transition = 'opacity 0.4s ease-out';

                    setTimeout(() => {
                        requestAnimationFrame(() => {
                            card.style.opacity = '1';
                            card.classList.add('animate-in');
                            setTimeout(() => {
                                card.classList.add('animation-complete');
                                card.style.transition = '';
                            }, 400);
                        });
                    }, index * 80);
                }
            });
        }, 200);
    }

    // 鍖呰９layoutMasonry鍑芥暟锛屽湪甯冨眬瀹屾垚鍚庤Е鍙戝姩鐢?
    const originalLayoutMasonry = layoutMasonry;

    const useScrollTriggeredAnimation =
        containerSelector === '.albums-masonry' ||
        containerSelector === '.home-messages-masonry' ||
        containerSelector === '.messages-masonry';

    if (useScrollTriggeredAnimation) {
        // 鐩稿唽 & 鐣欒█鐎戝竷娴侊細浼樺厛鍋氶潤榛樺竷灞€锛岀瓑瀵瑰簲鍖哄煙杩涘叆瑙嗗彛鍚庡啀瑙﹀彂涓€娆℃贰鍏ュ姩鐢?
        layoutMasonry = function() {
            originalLayoutMasonry();
        };

        if ('IntersectionObserver' in window) {
            const sectionObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        triggerAnimations();
                        observer.unobserve(masonryContainer);
                    }
                });
            }, {
                root: null,
                threshold: 0.1
            });

            sectionObserver.observe(masonryContainer);
        } else {
            // 鍏煎涓嶆敮鎸?IntersectionObserver 鐨勭幆澧冿細淇濇寔鍘熸湁绔嬪嵆鍔ㄧ敾琛屼负
            layoutMasonry = function() {
                originalLayoutMasonry();
                setTimeout(triggerAnimations, 300);
            };
        }
    } else {
        // 鍏朵粬鐎戝竷娴佸鍣細淇濇寔鍘熸湁甯冨眬瀹屾垚鍚庣珛鍗宠Е鍙戝姩鐢?
        layoutMasonry = function() {
            originalLayoutMasonry();
            setTimeout(triggerAnimations, 300);
        };
    }

    // 鐩戝惉绐楀彛澶у皬鍙樺寲
    let resizeTimer;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function() {
            layoutMasonry();
        }, 250);
    });

    if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
            scheduleLayout();
        });
        ro.observe(masonryContainer);
    }

    // 瀛椾綋鍔犺浇瀹屾垚鍚庨噸鏂板竷灞€锛岄伩鍏嶈嚜瀹氫箟瀛椾綋鍔犺浇瀵艰嚧鍗＄墖楂樺害鍙樺寲鑰屾湭閲嶆柊璁＄畻鐎戝竷娴佷綅缃?
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready
            .then(() => {
                scheduleLayout();
            })
            .catch(() => {
                // 蹇界暐瀛椾綋鍔犺浇閿欒锛岄伩鍏嶅奖鍝嶆甯稿竷灞€
            });
    }
}

/**
 * 鏍规嵁灞忓箷瀹藉害鑾峰彇鍒楁暟
 */
function getColumnCount() {
    const width = window.innerWidth;
    if (width >= 1200) return '3';
    if (width >= 768) return '2';
    return '1';
}

/**
 * 鍒濆鍖栫敤鎴蜂氦浜掑姩鐢?
 */
function initInteractiveAnimations() {
    // 鎸夐挳鐐瑰嚮娉㈢汗鏁堟灉 - 浼樺寲鐗?
    const buttons = document.querySelectorAll('.btn, .btn-view, .section-view-btn, .page-link');
    buttons.forEach(btn => {
        if (btn.__interactiveRippleReady) return;
        btn.__interactiveRippleReady = true;
        btn.addEventListener('click', function(e) {
            const ripple = document.createElement('span');
            ripple.className = 'ripple-effect';

            const rect = btn.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height) * 2;
            const x = e.clientX - rect.left - size / 2;
            const y = e.clientY - rect.top - size / 2;

            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = x + 'px';
            ripple.style.top = y + 'px';

            if (getComputedStyle(btn).position === 'static') {
                btn.style.position = 'relative';
            }
            btn.style.overflow = 'hidden';
            btn.appendChild(ripple);

            // 浣跨敤requestAnimationFrame浼樺寲
            requestAnimationFrame(() => {
                ripple.classList.add('ripple-active');
            });

            setTimeout(() => {
                ripple.classList.add('ripple-fade');
                setTimeout(() => ripple.remove(), 400);
            }, 200);
        });
    });

    // 鍗＄墖鎮仠鏁堟灉澧炲己 - 鏇存祦鐣呯殑鍔ㄧ敾
    // 鎺掗櫎鏂囩珷璇︽儏椤电殑鍐呭鍖哄煙銆佺暀瑷€鍖哄煙鍜屽悗鍙伴〉闈?
    const cards = document.querySelectorAll('.glass-card, .article-card-large, .album-card, .event-card');
    cards.forEach(card => {
        if (card.__interactiveHoverReady) return;
        card.__interactiveHoverReady = true;
        // 鎺掗櫎瀵艰埅鎸夐挳锛堜娇鐢–SS鍔ㄧ敾锛?
        if (card.classList.contains('nav-button') ||
            card.closest('.nav-buttons')) {
            return;
        }

        // 鎺掗櫎鐩稿唽鍗＄墖锛堜娇鐢–SS鍔ㄧ敾锛岄伩鍏嶅啿绐侊級
        if (card.classList.contains('album-card')) {
            return;
        }

        // 鎺掗櫎鍚庡彴椤甸潰
        if (document.body.classList.contains('admin-body') ||
            card.closest('.admin-body') ||
            card.closest('.admin-layout')) {
            return;
        }

        // 鎺掗櫎鏂囩珷璇︽儏椤电殑鎵€鏈夊厓绱狅紙鍖呮嫭鎵€鏈夊瓙鍏冪礌锛?
        if (card.classList.contains('article-detail') ||
            card.classList.contains('comments-section') ||
            card.classList.contains('article-detail-content') ||
            card.classList.contains('comment-item') ||
            card.classList.contains('comment-form') ||
            card.classList.contains('article-tags') ||
            card.classList.contains('tag') ||
            card.closest('.article-detail') ||
            card.closest('.comments-section') ||
            card.closest('.article-detail-content') ||
            card.closest('.comment-item') ||
            card.closest('.comment-form') ||
            (document.querySelector('.article-detail') && card.closest('section.content-section'))) {
            return;
        }

        // 鎺掗櫎鐣欒█澧欓〉闈㈢殑鍏冪礌鍜岄椤电暀瑷€鍗＄墖
        if (card.classList.contains('message-form') ||
            card.classList.contains('message-item') ||
            card.classList.contains('home-message-card') ||
            card.closest('.message-form') ||
            card.closest('.messages-list') ||
            card.closest('.message-item') ||
            card.closest('.home-messages-masonry') ||
            card.closest('.messages-masonry')) {
            return;
        }

        // 浣跨敤鏇翠紭闆呯殑缂撳姩鍑芥暟
        if (!card.style.transition) {
            card.style.transition = 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)';
        }

        card.addEventListener('mouseenter', function() {
            requestAnimationFrame(() => {
                this.style.transform = 'translate3d(0, -6px, 0) scale3d(1.02, 1.02, 1)';
                this.style.boxShadow = '0 16px 32px rgba(0, 0, 0, 0.15)';
            });
        });
        card.addEventListener('mouseleave', function() {
            requestAnimationFrame(() => {
                this.style.transform = 'translate3d(0, 0, 0) scale3d(1, 1, 1)';
                this.style.boxShadow = '';
            });
        });
    });

    // 鍥剧墖鍔犺浇鍔ㄧ敾 - 浼樺寲鐗?
    const images = document.querySelectorAll('img:not([data-no-animate])');
    images.forEach(img => {
        if (img.__interactiveImageReady) return;
        img.__interactiveImageReady = true;
        img.style.opacity = '0';
        img.style.transition = 'opacity 0.5s cubic-bezier(0.4, 0, 0.2, 1)';

        if (img.complete) {
            requestAnimationFrame(() => {
                img.style.opacity = '1';
                img.classList.add('image-loaded');
            });
        } else {
            img.addEventListener('load', function() {
                requestAnimationFrame(() => {
                    this.style.opacity = '1';
                    this.classList.add('image-loaded');
                });
            });
            img.addEventListener('error', function() {
                this.style.opacity = '1';
            });
        }
    });

    // 閾炬帴鎮仠鏁堟灉
    const links = document.querySelectorAll('a:not(.btn):not(.btn-view)');
    links.forEach(link => {
        link.style.transition = 'color 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    });
}

/**
 * 棣栭〉鍖哄潡婊戝叆鍔ㄧ敾 - 鍖哄潡绠€鍗曡繘鍏ワ紝鍗＄墖鐙珛鍔ㄧ敾
 */
function initHomeSectionAnimations() {
    const sections = document.querySelectorAll('.love-day-section, .content-section, .albums-section');

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                const section = entry.target;

                // 鍖哄潡鏈韩浣跨敤绠€鍗曠殑娣″叆鍔ㄧ敾锛屼笉澶稿紶
                section.style.animation = `fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) both`;
                section.style.opacity = '1';

                // 鍖哄潡鍐呯殑鍗＄墖浼氶€氳繃 initAnimations 鐙珛鍔ㄧ敾
                // 杩欓噷鍙渶瑕佽鍖哄潡鍙鍗冲彲

                sectionObserver.unobserve(section);
            }
        });
    }, {
        threshold: 0.05,
        rootMargin: '0px 0px -50px 0px'
    });

    sections.forEach(section => {
        section.style.opacity = '0';
        sectionObserver.observe(section);
    });
}

/**
 * 閫氱敤椤甸潰鍔ㄧ敾鍒濆鍖?- 閫傜敤浜庢墍鏈夐〉闈?
 */
function initPageAnimations() {
    // 椤甸潰瀹瑰櫒娣″叆锛堢浉鍐岃鎯呴〉涓嶅仛鏁翠綋娣″叆锛岄伩鍏嶄笌鍥剧墖鍔犺浇鏁堟灉鍙犲姞锛?
    const isAlbumDetailPage = document.body && document.body.classList.contains('page-album-detail');
    const mainContent = document.querySelector('.page-main, main, .content-section');
    if (mainContent && !isAlbumDetailPage) {
        mainContent.style.opacity = '0';
        mainContent.style.transform = 'translateY(20px)';
        mainContent.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)';

        requestAnimationFrame(() => {
            mainContent.style.opacity = '1';
            mainContent.style.transform = 'none';
        });
    }

    // 琛ㄥ崟鍏冪礌鍔ㄧ敾
    const forms = document.querySelectorAll('form');
    forms.forEach((form, index) => {
        form.style.opacity = '0';
        form.style.transform = 'translateY(15px)';
        form.style.transition = `opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s, transform 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s`;

        setTimeout(() => {
            form.style.opacity = '1';
            form.style.transform = 'translateY(0)';
        }, 100 + index * 100);
    });

    // 杈撳叆妗嗚仛鐒﹀姩鐢?
    const inputs = document.querySelectorAll('input, textarea, select');
    inputs.forEach(input => {
        input.style.transition = 'border-color 0.3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)';

        input.addEventListener('focus', function() {
            this.style.boxShadow = '0 0 0 3px rgba(255, 138, 181, 0.1)';
        });

        input.addEventListener('blur', function() {
            this.style.boxShadow = '';
        });
    });

    // 鍒楄〃椤瑰姩鐢?
    // 鎺掗櫎棣栭〉鍔ㄦ€佸崱鐗囷紙.article-card-large锛夛紝瀹冧滑鐢?initAnimations() 鍗曠嫭澶勭悊
    const allListItems = document.querySelectorAll('.article-list-large > div, .events-list > div, .message-list > div, .comment-list > div');
    const listItems = Array.from(allListItems).filter(item => {
        // 瀹屽叏鎺掗櫎鍖呭惈 article-card-large 鐨勫鍣?
        return !item.querySelector('.article-card-large');
    });

    if (listItems.length > 0) {
        const listObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    const item = entry.target;
                    // 鍙岄噸妫€鏌ワ細濡傛灉鍖呭惈 article-card-large锛岃烦杩?
                    if (item.querySelector('.article-card-large')) {
                        listObserver.unobserve(item);
                        return;
                    }
                    setTimeout(() => {
                        item.style.opacity = '1';
                        item.style.transform = 'translateY(0)';
                    }, index * 50);
                    listObserver.unobserve(item);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -30px 0px'
        });

        listItems.forEach((item, index) => {
            // 鍐嶆妫€鏌ワ細濡傛灉鍖呭惈 article-card-large锛岃烦杩?
            if (item.querySelector('.article-card-large')) {
                return;
            }
            item.style.opacity = '0';
            item.style.transform = 'translateY(20px)';
            item.style.transition = 'opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1), transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)';
            listObserver.observe(item);
        });
    }

    // 鍒嗛〉鎸夐挳鍔ㄧ敾
    const pagination = document.querySelectorAll('.pagination a, .page-link');
    pagination.forEach((link, index) => {
        link.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
        link.addEventListener('mouseenter', function() {
            this.style.transform = 'translate3d(0, -2px, 0) scale3d(1.05, 1.05, 1)';
            this.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
        });
        link.addEventListener('mouseleave', function() {
            this.style.transform = 'translate3d(0, 0, 0) scale3d(1, 1, 1)';
            this.style.boxShadow = '';
        });
    });

    // 绌虹姸鎬佸姩鐢?
    const emptyStates = document.querySelectorAll('.empty-state');
    emptyStates.forEach(state => {
        state.style.opacity = '0';
        state.style.transform = 'scale(0.9)';
        state.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)';

        setTimeout(() => {
            state.style.opacity = '1';
            state.style.transform = 'scale(1)';
        }, 300);
    });

    // 鏂囩珷璇︽儏椤靛姩鐢?
    const articleDetail = document.querySelector('.article-detail');
    if (articleDetail) {
        articleDetail.style.opacity = '0';
        articleDetail.style.transform = 'translateY(20px)';
        articleDetail.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)';

        setTimeout(() => {
            articleDetail.style.opacity = '1';
            articleDetail.style.transform = 'translateY(0)';
        }, 100);
    }

    // 鍥剧墖缃戞牸鍔ㄧ敾
    const imageGrids = document.querySelectorAll('.album-grid img, .image-grid img');
    imageGrids.forEach((img, index) => {
        img.style.opacity = '0';
        img.style.transform = 'scale(0.95)';
        img.style.transition = `opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.05}s, transform 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.05}s`;

        if (img.complete) {
            setTimeout(() => {
                img.style.opacity = '1';
                img.style.transform = 'scale(1)';
            }, 200 + index * 50);
        } else {
            img.addEventListener('load', function() {
                setTimeout(() => {
                    this.style.opacity = '1';
                    this.style.transform = 'scale(1)';
                }, index * 50);
            });
        }
    });

    // 评论页动画
    const comments = document.querySelectorAll('.comment-item, .comment');
    comments.forEach((comment, index) => {
        comment.style.opacity = '0';
        comment.style.transform = 'translateX(-20px)';
        comment.style.transition = `opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s, transform 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s`;
        setTimeout(() => {
            comment.style.opacity = '1';
            comment.style.transform = 'translateX(0)';
        }, 200 + index * 100);
    });

    // 事件卡片动画（events.php页面）
    const eventPills = document.querySelectorAll('.event-pill');
    if (eventPills.length > 0 && !document.querySelector('.love-day-section')) {
        eventPills.forEach((pill, index) => {
            pill.style.opacity = '0';
            pill.style.transform = 'translateY(30px) rotateX(10deg)';
            pill.style.transition = `opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s, transform 0.6s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s`;
            setTimeout(() => {
                pill.style.opacity = '1';
                pill.style.transform = 'translateY(0) rotateX(0deg)';
            }, 100 + index * 100);
        });
    }
}
function initHeartCursorTrail() {
    if (!window.matchMedia) {
        return;
    }

    if (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }

    const colors = [
        '#ff1744',
        '#ff2d95',
        '#ff4d00',
        '#ffea00',
        '#00e676',
        '#00b0ff',
        '#7c4dff',
        '#ff00ff'
    ];
    const maxHearts = 96;
    const particles = [];
    let lastSpawn = 0;
    let rafId = null;
    let lastFrame = performance.now();

    function randomBetween(min, max) {
        return min + Math.random() * (max - min);
    }

    function removeParticle(particle) {
        if (!particle || !particle.el) {
            return;
        }

        if (particle.el.parentNode) {
            particle.el.parentNode.removeChild(particle.el);
        }

        const index = particles.indexOf(particle);
        if (index !== -1) {
            particles.splice(index, 1);
        }
    }

    function renderParticle(particle, now, dt) {
        const age = now - particle.createdAt;
        const progress = Math.min(age / particle.life, 1);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const fadeIn = Math.min(progress / 0.16, 1);
        const fadeOut = progress > 0.68 ? 1 - ((progress - 0.68) / 0.32) : 1;

        particle.vx *= Math.pow(0.992, dt / 16.67);
        particle.vy += particle.gravity * dt;
        particle.vy *= Math.pow(0.996, dt / 16.67);
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.rotation += particle.spin * dt;

        const sway = Math.sin(age * particle.swaySpeed + particle.swaySeed) * particle.swaySize * easeOut;
        const scale = particle.scale * (0.72 + Math.sin(Math.min(progress, 0.65) * Math.PI) * 0.34);
        const opacity = Math.max(0, fadeIn * fadeOut);

        particle.el.style.opacity = opacity;
        particle.el.style.transform =
            'translate(-50%, -50%) translate3d(' +
            (particle.x + sway).toFixed(2) + 'px, ' +
            particle.y.toFixed(2) + 'px, 0) ' +
            'rotate(' + particle.rotation.toFixed(2) + 'deg) ' +
            'scale(' + scale.toFixed(3) + ')';

        if (progress >= 1) {
            removeParticle(particle);
        }
    }

    function animate(now) {
        const dt = Math.min(now - lastFrame, 34);
        lastFrame = now;

        for (let i = particles.length - 1; i >= 0; i--) {
            renderParticle(particles[i], now, dt);
        }

        if (particles.length) {
            rafId = requestAnimationFrame(animate);
        } else {
            rafId = null;
        }
    }

    function ensureAnimation() {
        if (!rafId) {
            lastFrame = performance.now();
            rafId = requestAnimationFrame(animate);
        }
    }

    function createHeart(x, y, burst) {
        const heart = document.createElement('span');
        const size = randomBetween(burst ? 18 : 14, burst ? 32 : 26);
        const angle = randomBetween(Math.PI * 1.08, Math.PI * 1.92);
        const speed = randomBetween(burst ? 0.16 : 0.08, burst ? 0.32 : 0.2);
        const particle = {
            el: heart,
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - randomBetween(0.03, 0.12),
            gravity: randomBetween(0.00022, 0.00042),
            spin: randomBetween(-0.12, 0.12),
            rotation: randomBetween(-28, 28),
            scale: randomBetween(0.86, 1.28),
            swaySeed: randomBetween(0, Math.PI * 2),
            swaySpeed: randomBetween(0.004, 0.007),
            swaySize: randomBetween(5, 18),
            life: randomBetween(burst ? 2100 : 1850, burst ? 3100 : 2700),
            createdAt: performance.now()
        };

        heart.className = 'cursor-heart-trail';
        heart.textContent = '\u2665';
        heart.style.fontSize = size + 'px';
        heart.style.color = colors[Math.floor(Math.random() * colors.length)];

        document.body.appendChild(heart);
        particles.push(particle);

        if (particles.length > maxHearts) {
            removeParticle(particles.shift());
        }

        ensureAnimation();
    }

    document.addEventListener('pointermove', function (event) {
        if (event.pointerType && event.pointerType !== 'mouse') {
            return;
        }

        if (event.target && event.target.closest && event.target.closest('.memory-wall-section')) {
            return;
        }

        const now = performance.now();
        if (now - lastSpawn < 30) {
            return;
        }

        lastSpawn = now;
        createHeart(event.clientX, event.clientY, false);
    }, { passive: true });

    document.addEventListener('pointerdown', function (event) {
        if (event.pointerType && event.pointerType !== 'mouse') {
            return;
        }

        if (event.target && event.target.closest && event.target.closest('.memory-wall-section')) {
            return;
        }

        for (let i = 0; i < 5; i++) {
            setTimeout(function () {
                createHeart(
                    event.clientX + randomBetween(-8, 8),
                    event.clientY + randomBetween(-8, 8),
                    true
                );
            }, i * 22);
        }
    }, { passive: true });
}

/**
 * 鑺辩摚椋樿惤鍔ㄧ敾锛堜粎鍦?memory-wall-section 涓や晶锛? */

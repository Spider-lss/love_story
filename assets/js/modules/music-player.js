(function() {
    'use strict';

function initBackgroundMusicPlayer() {
    var shell = document.getElementById('bgmPlayerShell');
    var container = document.getElementById('bgmAPlayer');
    var emptyState = document.getElementById('bgmPlayerEmpty');
    var trigger = document.getElementById('bgmVinylTrigger');
    var closeBtn = document.getElementById('bgmPanelClose');
    var vinylCover = document.getElementById('bgmVinylCover');
    var controlDock = document.getElementById('bgmControlDock');
    var prevBtn = document.getElementById('bgmPrevBtn');
    var playBtn = document.getElementById('bgmPlayBtn');
    var nextBtn = document.getElementById('bgmNextBtn');
    var listBtn = document.getElementById('bgmListBtn');
    if (!shell || !container || !trigger) return;
    if (shell.__bgmPlayerReady) return;
    shell.__bgmPlayerReady = true;

    var PLAYLIST_URL = '/assets/music/playlist.json';
    var STORE_KEY = 'iloveday:bgm:v1';
    var currentAudio = [];

    function setVisible(el, visible) {
        if (!el) return;
        if (visible) {
            el.removeAttribute('hidden');
        } else {
            el.setAttribute('hidden', 'hidden');
        }
    }

    function setExpanded(expanded) {
        shell.classList.toggle('is-expanded', expanded);
        trigger.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        trigger.setAttribute('aria-label', expanded ? '\u6536\u8d77\u80cc\u666f\u97f3\u4e50' : '\u5c55\u5f00\u80cc\u666f\u97f3\u4e50');
    }

    function setTriggerCover(item) {
        if (!vinylCover) return;
        var cover = item && typeof item.cover === 'string' ? item.cover.trim() : '';
        if (cover) {
            vinylCover.style.backgroundImage = 'url("' + cover.replace(/"/g, '\\"') + '")';
            vinylCover.classList.add('has-cover');
        } else {
            vinylCover.style.backgroundImage = '';
            vinylCover.classList.remove('has-cover');
        }
    }

    function clampVolume(value, fallback) {
        var number = Number(value);
        if (!Number.isFinite(number)) return fallback;
        return Math.max(0, Math.min(1, number));
    }

    function readSavedState(remember) {
        if (!remember) return {};
        try {
            return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
        } catch (e) {
            return {};
        }
    }

    function writeSavedState(payload, remember) {
        if (!remember) return;
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(payload));
        } catch (e) {
            // Storage can be unavailable in private browsing.
        }
    }

    function showEmpty(message) {
        var subText = emptyState ? emptyState.querySelector('.bgm-empty-sub') : null;
        if (subText && message) {
            subText.textContent = message;
        }
        container.innerHTML = '';
        setVisible(shell, true);
        setVisible(emptyState, true);
        setVisible(controlDock, false);
        setTriggerCover(null);
        shell.classList.add('is-ready', 'is-empty');
    }

    function normalizeAudio(audio) {
        if (!Array.isArray(audio)) return [];
        return audio
            .filter(function (item) {
                return item && typeof item.url === 'string' && item.url.trim();
            })
            .map(function (item) {
                return {
                    name: item.name || '\u672a\u547d\u540d\u6b4c\u66f2',
                    artist: item.artist || '\u672a\u77e5\u827a\u4eba',
                    url: item.url,
                    cover: item.cover || '',
                    lrc: item.lrc || ''
                };
            });
    }

    fetch(PLAYLIST_URL, { cache: 'no-store' })
        .then(function (response) {
            if (!response.ok) {
                throw new Error('playlist');
            }
            return response.json();
        })
        .then(function (config) {
            config = config || {};
            if (config.enabled === false) {
                setVisible(shell, false);
                return;
            }

            if (typeof window.APlayer !== 'function') {
                showEmpty('\u97f3\u4e50\u7ec4\u4ef6\u672a\u52a0\u8f7d');
                return;
            }

            var audio = normalizeAudio(config.audio);
            currentAudio = audio;
            if (!audio.length) {
                if (config.showWhenEmpty !== false) {
                    showEmpty('\u8bf7\u5148\u914d\u7f6e\u6b4c\u66f2\u5217\u8868');
                }
                return;
            }

            var remember = config.remember !== false;
            var saved = readSavedState(remember);
            var defaultVolume = clampVolume(config.defaultVolume, 0.5);
            var volume = clampVolume(saved.volume, defaultVolume);
            var currentIndex = Number.isInteger(saved.index) ? saved.index : 0;
            var shouldAutoplay = config.autoplay === true;

            setVisible(shell, true);
            setVisible(emptyState, false);
            setVisible(controlDock, true);
            shell.classList.remove('is-empty');
            setTriggerCover(audio[currentIndex] || audio[0]);

            var player = new APlayer({
                container: container,
                audio: audio,
                autoplay: shouldAutoplay,
                fixed: false,
                mini: false,
                mutex: true,
                loop: config.loop || 'all',
                order: config.order || 'list',
                preload: 'metadata',
                volume: volume,
                theme: config.theme || '#c79b7a',
                listFolded: true,
                listMaxHeight: '220px',
                lrcType: Number.isInteger(config.lrcType) ? config.lrcType : 3
            });

            if (currentIndex > 0 && currentIndex < audio.length && player.list && typeof player.list.switch === 'function') {
                try {
                    player.list.switch(currentIndex);
                } catch (e) {
                    currentIndex = 0;
                }
            }

            function saveState() {
                var listIndex = player.list && Number.isInteger(player.list.index) ? player.list.index : currentIndex;
                writeSavedState({
                    index: listIndex,
                    volume: player.audio ? player.audio.volume : volume
                }, remember);
            }

            function saveSoon() {
                window.clearTimeout(shell.__bgmSaveTimer);
                shell.__bgmSaveTimer = window.setTimeout(saveState, 120);
            }

            if (typeof player.on === 'function') {
                player.on('listswitch', function (data) {
                    if (data && Number.isInteger(data.index)) {
                        currentIndex = data.index;
                    }
                    setTriggerCover(currentAudio[currentIndex]);
                    saveSoon();
                });
                player.on('play', function () {
                    shell.classList.add('is-playing');
                    setPlayButton(true);
                    saveSoon();
                });
                player.on('pause', function () {
                    shell.classList.remove('is-playing');
                    setPlayButton(false);
                    saveSoon();
                });
                player.on('ended', function () {
                    shell.classList.remove('is-playing');
                    setPlayButton(false);
                    saveSoon();
                });
            }

            if (player.audio && typeof player.audio.addEventListener === 'function') {
                player.audio.addEventListener('volumechange', saveSoon);
            }

            function setPlayButton(playing) {
                if (!playBtn) return;
                playBtn.setAttribute('aria-label', playing ? '\u6682\u505c' : '\u64ad\u653e');
                playBtn.innerHTML = playing ? '<i class="fas fa-pause"></i>' : '<i class="fas fa-play"></i>';
            }

            if (prevBtn) {
                prevBtn.addEventListener('click', function () {
                    if (typeof player.skipBack === 'function') {
                        player.skipBack();
                    }
                });
            }

            if (playBtn) {
                playBtn.addEventListener('click', function () {
                    if (typeof player.toggle === 'function') {
                        player.toggle();
                    } else if (player.audio) {
                        if (player.audio.paused) {
                            player.audio.play();
                        } else {
                            player.audio.pause();
                        }
                    }
                });
            }

            function tryAutoplay() {
                if (!shouldAutoplay) return;
                try {
                    var result = typeof player.play === 'function'
                        ? player.play()
                        : (player.audio && typeof player.audio.play === 'function' ? player.audio.play() : null);
                    if (result && typeof result.catch === 'function') {
                        result.catch(function () {
                            shell.classList.add('is-autoplay-blocked');
                            setPlayButton(false);
                        });
                    }
                } catch (e) {
                    shell.classList.add('is-autoplay-blocked');
                    setPlayButton(false);
                }
            }

            if (nextBtn) {
                nextBtn.addEventListener('click', function () {
                    if (typeof player.skipForward === 'function') {
                        player.skipForward();
                    }
                });
            }

            if (listBtn) {
                listBtn.addEventListener('click', function () {
                    if (player.list && typeof player.list.toggle === 'function') {
                        player.list.toggle();
                        return;
                    }
                    var menu = container.querySelector('.aplayer-icon-menu');
                    if (menu) menu.click();
                });
            }

            shell.classList.add('is-ready');
            setPlayButton(false);
            window.setTimeout(tryAutoplay, 300);
        })
        .catch(function () {
            showEmpty('\u6b4c\u5355\u6587\u4ef6\u8bfb\u53d6\u5931\u8d25');
        });

    trigger.addEventListener('click', function () {
        setExpanded(!shell.classList.contains('is-expanded'));
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', function () {
            setExpanded(false);
            trigger.focus();
        });
    }

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && shell.classList.contains('is-expanded')) {
            setExpanded(false);
        }
    });

    document.addEventListener('click', function (event) {
        if (!shell.classList.contains('is-expanded')) return;
        if (shell.contains(event.target)) return;
        setExpanded(false);
    });
}

function onReady(fn) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
        fn();
    }
}


    onReady(initBackgroundMusicPlayer);
})();

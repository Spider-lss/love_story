(function() {
    'use strict';

    if (!window.fetch || !window.history || !window.DOMParser || !window.App) {
        return;
    }

    var MAIN_SELECTOR = '.page-main';
    var pageCache = new Map();
    var activeController = null;
    var isNavigating = false;

    function normalizeUrl(url) {
        var parsed = new URL(url, window.location.href);
        parsed.hash = '';
        return parsed.href;
    }

    function assetKey(url) {
        var parsed = new URL(url, window.location.href);
        parsed.hash = '';
        parsed.search = '';
        return parsed.href;
    }

    function canHandleLink(link, event) {
        if (!link || !link.href) return false;
        if (event.defaultPrevented || event.button !== 0) return false;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
        if (link.target && link.target !== '_self') return false;
        if (link.hasAttribute('download') || link.closest('[data-no-pjax]')) return false;

        var url;
        try {
            url = new URL(link.href, window.location.href);
        } catch (error) {
            return false;
        }

        if (url.origin !== window.location.origin) return false;
        if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return false;
        if (url.pathname.indexOf('/admin') === 0 || url.pathname.indexOf('/api/') === 0) return false;
        if (/\/(?:login|logout|install)\.php$/i.test(url.pathname)) return false;
        if (/\.(?:jpg|jpeg|png|gif|webp|svg|ico|mp3|ogg|mp4|webm|pdf|zip|rar|7z)$/i.test(url.pathname)) return false;

        return true;
    }

    function findCurrentMain() {
        return document.querySelector(MAIN_SELECTOR);
    }

    function collectInlineStyles(doc) {
        return Array.prototype.slice.call(doc.body.querySelectorAll('style'))
            .map(function(style) {
                return style.textContent || '';
            })
            .filter(Boolean);
    }

    function collectInlineScripts(doc) {
        return Array.prototype.slice.call(doc.body.querySelectorAll('script:not([src])'))
            .filter(function(script) {
                var type = (script.getAttribute('type') || '').trim().toLowerCase();
                return !type || type === 'text/javascript' || type === 'application/javascript' || type === 'module';
            })
            .map(function(script) {
                return {
                    type: script.getAttribute('type') || '',
                    code: script.textContent || ''
                };
            })
            .filter(function(script) {
                return script.code.trim();
            });
    }

    function ensureStyles(doc) {
        var links = Array.prototype.slice.call(doc.querySelectorAll('link[rel~="stylesheet"][href]'));
        var promises = [];

        links.forEach(function(link) {
            var key = assetKey(link.href);
            var exists = Array.prototype.some.call(document.querySelectorAll('link[rel~="stylesheet"][href]'), function(existing) {
                return assetKey(existing.href) === key;
            });

            if (exists) return;

            promises.push(new Promise(function(resolve) {
                var clone = document.createElement('link');
                clone.rel = 'stylesheet';
                clone.href = link.href;
                clone.media = link.media || 'all';
                clone.onload = resolve;
                clone.onerror = resolve;
                document.head.appendChild(clone);
            }));
        });

        return Promise.all(promises);
    }

    function ensureScripts(doc) {
        var scripts = Array.prototype.slice.call(doc.querySelectorAll('script[src]'));

        return scripts.reduce(function(chain, script) {
            return chain.then(function() {
                var key = assetKey(script.src);
                var exists = Array.prototype.some.call(document.querySelectorAll('script[src]'), function(existing) {
                    return assetKey(existing.src) === key;
                });

                if (exists) return Promise.resolve();

                return new Promise(function(resolve) {
                    var clone = document.createElement('script');
                    clone.async = false;
                    Array.prototype.forEach.call(script.attributes, function(attr) {
                        if (attr.name === 'src' || attr.name === 'onerror') return;
                        clone.setAttribute(attr.name, attr.value);
                    });

                    var fallbackMatch = (script.getAttribute('onerror') || '').match(/this\.src=['"]([^'"]+)['"]/);
                    var fallbackSrc = fallbackMatch ? fallbackMatch[1] : '';
                    var triedFallback = false;
                    var resolved = false;
                    var timeoutId = null;
                    var timeoutMs = /^https?:\/\//i.test(script.src) ? 3500 : 8000;

                    function emitLoaded() {
                        document.dispatchEvent(new CustomEvent('app:asset-loaded', {
                            detail: { src: clone.src }
                        }));
                    }

                    function finish() {
                        if (resolved) return;
                        resolved = true;
                        window.clearTimeout(timeoutId);
                        emitLoaded();
                        resolve();
                    }

                    function armTimeout() {
                        window.clearTimeout(timeoutId);
                        timeoutId = window.setTimeout(function() {
                            if (fallbackSrc && !triedFallback) {
                                triedFallback = true;
                                clone.src = fallbackSrc;
                                armTimeout();
                                return;
                            }
                            finish();
                        }, timeoutMs);
                    }

                    clone.onload = finish;
                    clone.onerror = function() {
                        if (fallbackSrc && !triedFallback) {
                            triedFallback = true;
                            clone.src = fallbackSrc;
                            armTimeout();
                            return;
                        }
                        finish();
                    };
                    clone.src = script.src;
                    armTimeout();
                    document.body.appendChild(clone);
                });
            });
        }, Promise.resolve());
    }

    function applyInlineStyles(styles) {
        document.querySelectorAll('style[data-pjax-style]').forEach(function(style) {
            style.remove();
        });

        styles.forEach(function(css) {
            var style = document.createElement('style');
            style.setAttribute('data-pjax-style', 'true');
            style.textContent = css;
            document.head.appendChild(style);
        });
    }

    function runInlineScripts(scripts) {
        scripts.forEach(function(item) {
            var script = document.createElement('script');
            if (item.type) script.type = item.type;
            script.text = item.code;
            document.body.appendChild(script);
            script.remove();
        });
    }

    function extractPage(doc, url) {
        var nextMain = doc.querySelector(MAIN_SELECTOR);
        if (!nextMain) {
            throw new Error('Missing main content');
        }

        return {
            url: normalizeUrl(url),
            title: doc.title || document.title,
            bodyClass: doc.body ? doc.body.className : '',
            mainHTML: nextMain.outerHTML,
            inlineStyles: collectInlineStyles(doc),
            inlineScripts: collectInlineScripts(doc)
        };
    }

    function renderPage(page, options) {
        var currentMain = findCurrentMain();
        if (!currentMain) {
            window.location.href = page.url;
            return;
        }

        applyInlineStyles(page.inlineStyles || []);

        var wrapper = document.createElement('div');
        wrapper.innerHTML = page.mainHTML;
        var nextMain = wrapper.firstElementChild;
        currentMain.replaceWith(nextMain);

        document.title = page.title;
        if (typeof page.bodyClass === 'string') {
            document.body.className = page.bodyClass;
        }

        runInlineScripts(page.inlineScripts || []);
        window.App.initPage(document);

        if (!options || options.scroll !== false) {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
        }
    }

    function fetchPage(url) {
        var cacheKey = normalizeUrl(url);
        var cached = pageCache.get(cacheKey);
        if (cached) {
            return Promise.resolve(cached);
        }

        if (activeController) {
            activeController.abort();
        }
        activeController = new AbortController();

        return fetch(url, {
            credentials: 'same-origin',
            headers: {
                'X-PJAX': 'true',
                'X-Requested-With': 'XMLHttpRequest'
            },
            signal: activeController.signal
        })
            .then(function(response) {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.text();
            })
            .then(function(html) {
                var doc = new DOMParser().parseFromString(html, 'text/html');
                return ensureStyles(doc)
                    .then(function() {
                        return ensureScripts(doc);
                    })
                    .then(function() {
                        var page = extractPage(doc, url);
                        pageCache.set(cacheKey, page);
                        return page;
                    });
            });
    }

    function navigate(url, options) {
        if (isNavigating) return;
        isNavigating = true;
        document.documentElement.classList.add('is-pjax-loading');

        fetchPage(url)
            .then(function(page) {
                renderPage(page, { scroll: !options || options.scroll !== false });
                if (!options || options.push !== false) {
                    history.pushState({ pjax: true, url: page.url }, page.title, page.url);
                }
            })
            .catch(function(error) {
                if (error && error.name === 'AbortError') return;
                window.location.href = url;
            })
            .finally(function() {
                isNavigating = false;
                document.documentElement.classList.remove('is-pjax-loading');
            });
    }

    document.addEventListener('click', function(event) {
        var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
        if (!canHandleLink(link, event)) return;
        event.preventDefault();
        navigate(link.href, { push: true, scroll: true });
    });

    window.addEventListener('popstate', function(event) {
        if (event.state && event.state.pjax && event.state.url) {
            navigate(event.state.url, { push: false, scroll: true });
            return;
        }
        navigate(window.location.href, { push: false, scroll: true });
    });

    if (!history.state || !history.state.pjax) {
        history.replaceState({ pjax: true, url: normalizeUrl(window.location.href) }, document.title, window.location.href);
    }
})();

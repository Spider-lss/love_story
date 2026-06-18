    </main>

    <footer class="main-footer">
        <div class="footer-content">
            <?php
            $icpBeian = '';
            $footerCopyright = '';
            if (isset($db) && is_object($db)) {
                try {
                    $row = $db->fetch("SELECT value FROM settings WHERE `key` = 'icp_beian'");
                    if ($row && !empty($row['value'])) {
                        $icpBeian = $row['value'];
                    }
                    $row = $db->fetch("SELECT value FROM settings WHERE `key` = 'site_footer_copyright'");
                    if ($row && !empty($row['value'])) {
                        $footerCopyright = $row['value'];
                    }
                } catch (Exception $e) {
                    // Ignore optional footer setting failures.
                }
            } elseif (class_exists('Database')) {
                try {
                    $db = Database::getInstance();
                    $row = $db->fetch("SELECT value FROM settings WHERE `key` = 'icp_beian'");
                    if ($row && !empty($row['value'])) {
                        $icpBeian = $row['value'];
                    }
                    $row = $db->fetch("SELECT value FROM settings WHERE `key` = 'site_footer_copyright'");
                    if ($row && !empty($row['value'])) {
                        $footerCopyright = $row['value'];
                    }
                } catch (Exception $e) {
                    // Ignore optional footer setting failures.
                }
            }

            if (!empty($icpBeian)):
            ?>
            <p class="footer-beian">
                <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
                    <?php echo e($icpBeian); ?>
                </a>
            </p>
            <?php endif; ?>
            <?php if (!empty($footerCopyright)): ?>
            <p><?php echo e($footerCopyright); ?></p>
            <?php else: ?>
            <p>Copyright &copy; <?php echo date('Y'); ?> <?php echo e(isset($siteTitle) ? $siteTitle : SITE_NAME); ?> All Rights Reserved.</p>
            <?php endif; ?>
        </div>
    </footer>

    <div class="bgm-player-shell" id="bgmPlayerShell" hidden>
        <button class="bgm-vinyl-trigger" id="bgmVinylTrigger" type="button" aria-label="&#23637;&#24320;&#32972;&#26223;&#38899;&#20048;" aria-expanded="false">
            <span class="bgm-vinyl-disc">
                <span class="bgm-vinyl-cover" id="bgmVinylCover">
                    <i class="fas fa-music"></i>
                </span>
            </span>
        </button>
        <section class="bgm-player-panel" id="bgmPlayerPanel" aria-label="&#32972;&#26223;&#38899;&#20048;&#25773;&#25918;&#22120;">
            <button class="bgm-panel-close" id="bgmPanelClose" type="button" aria-label="&#25910;&#36215;&#32972;&#26223;&#38899;&#20048;">
                <i class="fas fa-chevron-down"></i>
            </button>
            <div class="bgm-player-empty" id="bgmPlayerEmpty" hidden>
                <span class="bgm-empty-cover"><i class="fas fa-music"></i></span>
                <span class="bgm-empty-main">&#32972;&#26223;&#38899;&#20048;</span>
                <span class="bgm-empty-sub">&#25226;&#27468;&#26354;&#25918;&#36827; assets/music &#21518;&#21363;&#21487;&#25773;&#25918;</span>
            </div>
            <div id="bgmAPlayer" class="bgm-aplayer"></div>
            <div class="bgm-control-dock" id="bgmControlDock" hidden>
                <button class="bgm-control-btn" id="bgmPrevBtn" type="button" aria-label="&#19978;&#19968;&#39318;">
                    <i class="fas fa-backward-step"></i>
                </button>
                <button class="bgm-control-btn bgm-control-play" id="bgmPlayBtn" type="button" aria-label="&#25773;&#25918;">
                    <i class="fas fa-play"></i>
                </button>
                <button class="bgm-control-btn" id="bgmNextBtn" type="button" aria-label="&#19979;&#19968;&#39318;">
                    <i class="fas fa-forward-step"></i>
                </button>
                <button class="bgm-control-btn" id="bgmListBtn" type="button" aria-label="&#27468;&#26354;&#21015;&#34920;">
                    <i class="fas fa-list-ul"></i>
                </button>
            </div>
        </section>
    </div>

    <?php
    $analyticsCode = '';
    try {
        if (isset($db) && is_object($db)) {
            $row = $db->fetch("SELECT value FROM settings WHERE `key` = 'site_analytics_code'");
        } elseif (class_exists('Database')) {
            $db  = Database::getInstance();
            $row = $db->fetch("SELECT value FROM settings WHERE `key` = 'site_analytics_code'");
        } else {
            $row = null;
        }
        if ($row && !empty($row['value'])) {
            $analyticsCode = $row['value'];
        }
    } catch (Exception $e) {
        // Ignore optional analytics setting failures.
    }

    if (!empty($analyticsCode)) {
        echo $analyticsCode;
    }
    ?>

    <?php if (!empty($needsThree)): ?>
    <script src="https://cdn.bootcdn.net/ajax/libs/three.js/r128/three.min.js"
            onerror="this.onerror=null;this.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';"></script>
    <?php endif; ?>
    <script src="<?php echo e(asset('/assets/js/main.js')); ?>"></script>
    <script src="<?php echo e(asset('/assets/vendor/aplayer/APlayer.min.js')); ?>"></script>
    <script src="<?php echo e(asset('/assets/js/modules/music-player.js')); ?>"></script>
    <?php if (!empty($needsThree)): ?>
    <script src="<?php echo e(asset('/assets/js/modules/memory-wall.js')); ?>"></script>
    <?php endif; ?>
    <script src="<?php echo e(asset('/assets/js/modules/distance-map.js')); ?>"></script>
    <script src="<?php echo e(asset('/assets/js/modules/pjax.js')); ?>"></script>
</body>
</html>

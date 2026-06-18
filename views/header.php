<?php
// 确保顶部使用的变量已定义，避免未定义变量报错
if (!isset($currentUser)) {
    $currentUser = null;
}
if (!isset($partner)) {
    $partner = null;
}
if (!isset($albumHeaderMood)) {
    $albumHeaderMood = '';
}

// 头部展示用情侣头像（即使未登录也尽量显示）
$headerUser1 = null;
$headerUser2 = null;

// 优先使用当前登录用户与其伴侣
if ($currentUser && $partner) {
    $headerUser1 = $currentUser;
    $headerUser2 = $partner;
} else {
    // 未登录或未能获取伴侣时，从数据库中直接读取 user1 / user2
    $headerDb = null;
    if (isset($db) && is_object($db)) {
        $headerDb = $db;
    } elseif (class_exists('Database')) {
        try {
            $headerDb = Database::getInstance();
        } catch (Exception $e) {
            $headerDb = null;
        }
    }

    if ($headerDb) {
        try {
            $users = $headerDb->fetchAll("SELECT * FROM users WHERE role IN ('user1','user2') AND status = 'active'");
            if ($users) {
                $roleMap = [];
                foreach ($users as $u) {
                    if (!empty($u['role'])) {
                        $roleMap[$u['role']] = $u;
                    }
                }
                if (isset($roleMap['user1']) && isset($roleMap['user2'])) {
                    $headerUser1 = $roleMap['user1'];
                    $headerUser2 = $roleMap['user2'];
                }
            }
        } catch (Exception $e) {
            // 忽略头像对读取失败
        }
    }
}

// 获取数据库连接
$headerDb = null;
if (isset($db) && is_object($db)) {
    $headerDb = $db;
} elseif (class_exists('Database')) {
    try {
        $headerDb = Database::getInstance();
    } catch (Exception $e) {
        $headerDb = null;
    }
}

// 从设置表读取网站标题与网站描述
$siteTitle = SITE_NAME; // 默认值
$siteDescription = '';
if ($headerDb) {
    try {
        $row = $headerDb->fetch("SELECT value FROM settings WHERE `key` = 'site_title'");
        if ($row && !empty($row['value'])) {
            $siteTitle = $row['value'];
        }

        $row = $headerDb->fetch("SELECT value FROM settings WHERE `key` = 'site_description'");
        if ($row && !empty($row['value'])) {
            $siteDescription = $row['value'];
        }
    } catch (Exception $e) {
        // 忽略读取失败的异常，使用默认值
    }
}

// 首页顶部大图：默认从设置表读取；如果外部已经传入 $homeBannerImage（例如相册详情页），则不再覆盖
if (!isset($homeBannerImage)) {
    $homeBannerImage = '';
    if ($headerDb) {
        try {
            $row = $headerDb->fetch("SELECT value FROM settings WHERE `key` = 'home_banner_image'");
            if ($row) {
                // 只要存在这一条设置记录，就不再使用默认图片；
                // 用户可以通过清空该设置来实现“无大图”效果
                if (!empty($row['value'])) {
                    $homeBannerImage = $row['value'];
                }
            } else {
                // 完全没有 home_banner_image 记录时（全新安装且未保存设置），使用预设默认大图（静态资源）
                $homeBannerImage = '/assets/images/default_hero.jpg';
            }
        } catch (Exception $e) {
            // 忽略顶部图片读取失败的异常
        }
    }

    // 新版：根据不同形式的路径补全为可直接在前端使用的地址
    if ($homeBannerImage !== '') {
        // 已经是绝对 URL 或协议相对 URL，原样使用
        if (strpos($homeBannerImage, 'http://') === 0 ||
            strpos($homeBannerImage, 'https://') === 0 ||
            strpos($homeBannerImage, '//') === 0) {
            // do nothing
        // 以 / 开头：视为站点根路径，例如 /assets/images/default_hero.jpg
        } elseif (strpos($homeBannerImage, '/') === 0) {
            // 保留为根路径，前端将相对当前域名加载
            // 如有需要，也可以改为 BASE_URL . $homeBannerImage
        // 其它情况：视为 uploads 下面的相对路径
        } else {
            $homeBannerImage = UPLOAD_URL . ltrim($homeBannerImage, '/');
        }
    }
}

// 页面标题：如果未设置，则只显示网站标题；如果设置了，则显示"页面标题 - 网站标题"
$pageTitle = isset($pageTitle) ? $pageTitle : '';
$fullTitle = $pageTitle ? $pageTitle . ' - ' . $siteTitle : $siteTitle;

// 页面描述：允许单页通过 $pageDescription 覆盖，未设置则使用全站网站描述
$pageDescription = isset($pageDescription) ? (string) $pageDescription : '';
if ($pageDescription === '') {
    $pageDescription = $siteDescription;
}

// 根据页面类型设置 body class
$bodyClass = '';
if (!empty($isAlbumDetail)) {
    $bodyClass = 'page-album-detail';
} elseif (!empty($isArticleDetail)) {
    $bodyClass = 'page-article-detail';
}

$pageKey = isset($pageKey) ? (string) $pageKey : '';
if ($pageKey === '') {
    $scriptName = basename($_SERVER['SCRIPT_NAME'] ?? '');
    $pageKeyMap = [
        'index.php' => 'home',
        'albums.php' => 'albums',
        'album.php' => 'albumDetail',
        'articles.php' => 'articles',
        'article.php' => 'article',
        'messages.php' => 'messages',
        'events.php' => 'events',
        'login.php' => 'login',
    ];
    $pageKey = $pageKeyMap[$scriptName] ?? preg_replace('/\.php$/', '', $scriptName);
}
?>
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo e($fullTitle); ?></title>
    <?php if (!empty($pageDescription)): ?>
    <meta name="description" content="<?php echo e($pageDescription); ?>">
    <meta property="og:description" content="<?php echo e($pageDescription); ?>">
    <?php endif; ?>
    <meta property="og:title" content="<?php echo e($fullTitle); ?>">
    <link rel="stylesheet" href="<?php echo e(asset('/assets/vendor/aplayer/APlayer.min.css')); ?>">
    <link rel="stylesheet" href="<?php echo e(asset('/assets/css/style.css')); ?>">
    <?php if (!empty($isArticleDetail)): ?>
    <link rel="stylesheet" href="<?php echo e(asset('/assets/css/article-detail.css')); ?>">
    <?php endif; ?>
    <link rel="stylesheet" href="https://cdn.bootcdn.net/ajax/libs/font-awesome/6.4.0/css/all.min.css"
          onerror="this.onerror=null;this.href='https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';">
</head>
<body<?php if (!empty($bodyClass)): ?> class="<?php echo e($bodyClass); ?>"<?php endif; ?>>
    <div class="top-nav">
        <div class="top-nav-inner">
            <a href="/" class="top-nav-logo">
                <span class="top-nav-logo-main">Love Story</span>
                <span class="top-nav-logo-sub">属于我们的故事</span>
            </a>
            <div class="top-nav-user">
                <?php if ($currentUser): ?>
                    <a href="/admin/" class="top-nav-link">管理后台</a>
                    <a href="/logout.php" class="top-nav-link">退出登录</a>
                <?php else: ?>
                    <a href="/login.php" class="top-nav-link">登录</a>
                <?php endif; ?>
            </div>
        </div>
    </div>

    <?php
    // ── Hero Carousel: 收集轮播图图片 ──────────────────────────────
    // 仅在非专辑详情页时显示轮播效果
    $heroBannerSlides = [];

    if (empty($isAlbumDetail) && empty($isArticleDetail)) {
        // 1. 主 banner 图
        if (!empty($homeBannerImage)) {
            $heroBannerSlides[] = $homeBannerImage;
        } else {
            $heroBannerSlides[] = '/assets/images/default_hero.jpg';
        }

        // 2. 读取后台手动挑选的固定轮播图，作为第 2-6 张
        if ($headerDb) {
            try {
                $slidesRow = $headerDb->fetch("SELECT value FROM settings WHERE `key` = 'home_banner_slides'");
                $sliderRows = ($slidesRow && !empty($slidesRow['value']))
                    ? json_decode($slidesRow['value'], true)
                    : [];
                if (!is_array($sliderRows)) {
                    $sliderRows = [];
                }
                foreach ($sliderRows as $srow) {
                    $spath = trim((string) $srow);
                    if ($spath === '') {
                        continue;
                    }
                    if (strpos($spath, 'http://') === 0 ||
                        strpos($spath, 'https://') === 0 ||
                        strpos($spath, '//') === 0 ||
                        strpos($spath, '/') === 0) {
                        // Absolute URLs and site-root paths can be used directly.
                    } else {
                        $spath = upload_url($spath);
                    }
                    if (!in_array($spath, $heroBannerSlides)) {
                        $heroBannerSlides[] = $spath;
                    }
                    if (count($heroBannerSlides) >= 6) {
                        break;
                    }
                }
            } catch (Exception $e) {
                // 忽略固定轮播图读取失败
            }
        }
    }

    $heroDistanceText = '';
    $heroDistanceMap = null;
    if (empty($isAlbumDetail) && empty($isArticleDetail) && $headerDb) {
        try {
            $distanceRows = $headerDb->fetchAll(
                "SELECT `key`, `value` FROM settings
                 WHERE `key` IN (
                    'distance_enabled',
                    'distance_manual_km',
                    'distance_user1_lat',
                    'distance_user1_lng',
                    'distance_user2_lat',
                    'distance_user2_lng',
                    'distance_user1_place',
                    'distance_user2_place'
                 )"
            );
            $distanceSettings = [];
            foreach ($distanceRows as $distanceRow) {
                $distanceSettings[$distanceRow['key']] = $distanceRow['value'];
            }

            if (($distanceSettings['distance_enabled'] ?? '0') === '1') {
                $manualDistance = trim((string) ($distanceSettings['distance_manual_km'] ?? ''));
                $lat1 = $distanceSettings['distance_user1_lat'] ?? '';
                $lng1 = $distanceSettings['distance_user1_lng'] ?? '';
                $lat2 = $distanceSettings['distance_user2_lat'] ?? '';
                $lng2 = $distanceSettings['distance_user2_lng'] ?? '';
                $hasDistanceCoords = is_numeric($lat1) && is_numeric($lng1) && is_numeric($lat2) && is_numeric($lng2);

                if ($manualDistance !== '' && is_numeric($manualDistance) && (float) $manualDistance >= 0) {
                    $heroDistanceText = number_format((float) $manualDistance, 1);
                } elseif ($hasDistanceCoords) {
                    $lat1Rad = deg2rad((float) $lat1);
                    $lat2Rad = deg2rad((float) $lat2);
                    $deltaLat = deg2rad((float) $lat2 - (float) $lat1);
                    $deltaLng = deg2rad((float) $lng2 - (float) $lng1);
                    $a = sin($deltaLat / 2) * sin($deltaLat / 2)
                        + cos($lat1Rad) * cos($lat2Rad) * sin($deltaLng / 2) * sin($deltaLng / 2);
                    $distanceKm = 6371.0088 * 2 * atan2(sqrt($a), sqrt(max(0, 1 - $a)));
                    $heroDistanceText = number_format($distanceKm, 1);
                }

                if ($hasDistanceCoords && $heroDistanceText !== '' && $headerUser1 && $headerUser2) {
                    $heroDistanceMap = [
                        'km' => $heroDistanceText,
                        'user1_name' => $headerUser1['nickname'] ?? 'You',
                        'user1_avatar' => $headerUser1['avatar'] ?? '/assets/images/default-avatar.svg',
                        'user1_place' => trim((string) ($distanceSettings['distance_user1_place'] ?? '')),
                        'user1_lat' => (float) $lat1,
                        'user1_lng' => (float) $lng1,
                        'user2_name' => $headerUser2['nickname'] ?? 'Ta',
                        'user2_avatar' => $headerUser2['avatar'] ?? '/assets/images/default-avatar.svg',
                        'user2_place' => trim((string) ($distanceSettings['distance_user2_place'] ?? '')),
                        'user2_lat' => (float) $lat2,
                        'user2_lng' => (float) $lng2,
                    ];
                }
            }
        } catch (Throwable $e) {
            $heroDistanceText = '';
            $heroDistanceMap = null;
        }
    }
    ?>

    <header class="main-header<?php echo (!empty($isAlbumDetail) || !empty($isArticleDetail)) ? ' main-header-page' : ' main-header-hero'; ?>">
<?php if (!empty($isAlbumDetail) || !empty($isArticleDetail)): ?>
        <?php /* 专辑/文章详情页：沿用原来的静态大图样式 */ ?>
        <div class="header-background"<?php if (!empty($homeBannerImage)): ?> data-bg="<?php echo e($homeBannerImage); ?>"<?php endif; ?>>
            <div class="header-overlay"></div>
            <div class="header-content">
                <?php if (!empty($isAlbumDetail)): ?>
                    <div class="welcome-text album-header-text">
                        <h1><?php echo e($albumHeaderTitle ?? $siteTitle); ?></h1>
                        <div class="album-header-tags">
                            <?php if (!empty($albumHeaderDate)): ?>
                                <span class="album-header-tag">
                                    <i class="fas fa-calendar-alt"></i>
                                    <?php echo e(is_string($albumHeaderDate) ? date('Y-m-d', strtotime($albumHeaderDate)) : date('Y-m-d', $albumHeaderDate)); ?>
                                </span>
                            <?php endif; ?>
                            <?php if (!empty($albumHeaderAuthor)): ?>
                                <span class="album-header-tag">
                                    <i class="fas fa-user"></i>
                                    <?php echo e($albumHeaderAuthor); ?>
                                </span>
                            <?php endif; ?>
                            <?php if (!empty($albumHeaderMood)): ?>
                                <span class="album-header-tag album-header-tag-mood">
                                    <i class="fas fa-heart"></i>
                                    <?php echo e($albumHeaderMood); ?>
                                </span>
                            <?php endif; ?>
                            <?php
                            $showLockForEncryptedAlbum = isset($albumIsEncryptedForGuest) && $albumIsEncryptedForGuest;
                            ?>
                            <?php if ($showLockForEncryptedAlbum): ?>
                                <span class="album-header-tag">
                                    <i class="fas fa-lock"></i>
                                    加密相册
                                </span>
                            <?php else: ?>
                                <?php
                                $imgCount   = isset($albumHeaderImageCount)
                                    ? (int) $albumHeaderImageCount
                                    : (isset($albumHeaderCount) ? (int) $albumHeaderCount : 0);
                                $videoCount = isset($albumHeaderVideoCount) ? (int) $albumHeaderVideoCount : 0;
                                ?>
                                <?php if ($imgCount > 0): ?>
                                    <span class="album-header-tag">
                                        <i class="fas fa-images"></i>
                                        已上传 <?php echo $imgCount; ?> 张照片
                                    </span>
                                <?php else: ?>
                                    <span class="album-header-tag">
                                        <i class="fas fa-images"></i>
                                        未上传图片
                                    </span>
                                <?php endif; ?>
                                <?php if ($videoCount > 0): ?>
                                    <span class="album-header-tag">
                                        <i class="fas fa-video"></i>
                                        已上传 <?php echo $videoCount; ?> 个视频
                                    </span>
                                <?php endif; ?>
                            <?php endif; ?>
                        </div>
                    </div>
                <?php elseif ($headerUser1 && $headerUser2): ?>
                <div class="avatar-pair">
                    <div class="avatar-container">
                        <img src="<?php echo e($headerUser1['avatar']); ?>" alt="<?php echo e($headerUser1['nickname']); ?>" class="avatar">
                        <div class="avatar-label"><?php echo e($headerUser1['nickname']); ?></div>
                    </div>
                    <div class="heart-icon">
                        <i class="fas fa-heart"></i>
                    </div>
                    <div class="avatar-container">
                        <img src="<?php echo e($headerUser2['avatar']); ?>" alt="<?php echo e($headerUser2['nickname']); ?>" class="avatar">
                        <div class="avatar-label"><?php echo e($headerUser2['nickname']); ?></div>
                    </div>
                </div>
                <?php else: ?>
                <div class="welcome-text">
                    <h1><?php echo e($siteTitle); ?></h1>
                    <p>记录我们的小小点滴</p>
                </div>
                <?php endif; ?>
            </div>
        </div>

<?php else: ?>
        <?php /* ── 首页 / 普通页面：全屏轮播 Hero ─────────────────────── */ ?>
        <div class="hero-carousel" id="heroCarousel">
            <?php /* 轮播图层 */ ?>
            <div class="hero-slides" id="heroSlides">
                <?php foreach ($heroBannerSlides as $idx => $slideUrl): ?>
                <div class="hero-slide<?php echo $idx === 0 ? ' hero-slide-active' : ''; ?>"
                     style="background-image: url('<?php echo e($slideUrl); ?>')">
                </div>
                <?php endforeach; ?>
            </div>

            <?php /* 渐变遮罩 */ ?>
            <div class="hero-overlay"></div>

            <?php /* 情侣头像 + 爱心 */ ?>
            <div class="hero-content">
                <?php if ($headerUser1 && $headerUser2): ?>
                <?php if ($heroDistanceText !== ''): ?>
                <?php if ($heroDistanceMap): ?>
                <button
                    type="button"
                    class="hero-distance-badge hero-distance-button"
                    data-distance-map
                    data-distance-km="<?php echo e($heroDistanceMap['km']); ?>"
                    data-user1-name="<?php echo e($heroDistanceMap['user1_name']); ?>"
                    data-user1-avatar="<?php echo e($heroDistanceMap['user1_avatar']); ?>"
                    data-user1-place="<?php echo e($heroDistanceMap['user1_place']); ?>"
                    data-user1-lat="<?php echo e((string) $heroDistanceMap['user1_lat']); ?>"
                    data-user1-lng="<?php echo e((string) $heroDistanceMap['user1_lng']); ?>"
                    data-user2-name="<?php echo e($heroDistanceMap['user2_name']); ?>"
                    data-user2-avatar="<?php echo e($heroDistanceMap['user2_avatar']); ?>"
                    data-user2-place="<?php echo e($heroDistanceMap['user2_place']); ?>"
                    data-user2-lat="<?php echo e((string) $heroDistanceMap['user2_lat']); ?>"
                    data-user2-lng="<?php echo e((string) $heroDistanceMap['user2_lng']); ?>"
                    aria-label="打开相聚距离地图">
                    <span class="hero-distance-icon"><i class="fas fa-location-arrow"></i></span>
                    <span>相距</span>
                    <strong><?php echo e($heroDistanceText); ?></strong>
                    <em>km</em>
                </button>
                <?php else: ?>
                <div class="hero-distance-badge" aria-label="相聚距离 <?php echo e($heroDistanceText); ?> 公里">
                    <span class="hero-distance-icon"><i class="fas fa-location-arrow"></i></span>
                    <span>相距</span>
                    <strong><?php echo e($heroDistanceText); ?></strong>
                    <em>km</em>
                </div>
                <?php endif; ?>
                <?php endif; ?>
                <div class="hero-couple">
                    <div class="hero-avatar-wrap hero-avatar-left">
                        <div class="hero-avatar-ring">
                            <img src="<?php echo e($headerUser1['avatar']); ?>"
                                 alt="<?php echo e($headerUser1['nickname']); ?>"
                                 class="hero-avatar-img">
                        </div>
                        <span class="hero-avatar-name"><?php echo e($headerUser1['nickname']); ?></span>
                    </div>

                    <div class="hero-heart-center">
                        <div class="hero-heart-icon">
                            <i class="fas fa-heart"></i>
                        </div>
                        <?php if (!empty($loveStartDate)): ?>
                        <div class="hero-days-badge">
                            <span class="hero-days-num" id="heroDaysBadge"><?php echo isset($daysTogether) ? $daysTogether : ''; ?></span>
                            <span class="hero-days-unit">天</span>
                        </div>
                        <?php endif; ?>
                    </div>

                    <div class="hero-avatar-wrap hero-avatar-right">
                        <div class="hero-avatar-ring">
                            <img src="<?php echo e($headerUser2['avatar']); ?>"
                                 alt="<?php echo e($headerUser2['nickname']); ?>"
                                 class="hero-avatar-img">
                        </div>
                        <span class="hero-avatar-name"><?php echo e($headerUser2['nickname']); ?></span>
                    </div>
                </div>

                <?php if (!empty($loveStartDate)): ?>
                <p class="hero-tagline">
                    <?php echo e($siteTitle); ?> · 在一起的第 <strong id="heroDaysText"><?php echo isset($daysTogether) ? $daysTogether : ''; ?></strong> 天
                </p>
                <?php else: ?>
                <p class="hero-tagline"><?php echo e($siteTitle); ?></p>
                <?php endif; ?>

                <?php elseif (!empty($siteTitle)): ?>
                <div class="hero-title-only">
                    <h1><?php echo e($siteTitle); ?></h1>
                    <p>记录我们的小小点滴</p>
                </div>
                <?php endif; ?>
            </div>

            <?php /* 轮播指示点 */ ?>
            <?php if (count($heroBannerSlides) > 1): ?>
            <div class="hero-dots" id="heroDots">
                <?php foreach ($heroBannerSlides as $idx => $s): ?>
                <button class="hero-dot<?php echo $idx === 0 ? ' hero-dot-active' : ''; ?>"
                        data-idx="<?php echo $idx; ?>"
                        aria-label="切换到第 <?php echo $idx + 1; ?> 张背景图">
                </button>
                <?php endforeach; ?>
            </div>
            <?php endif; ?>
        </div>
<?php endif; ?>

        <div class="header-wave">
            <svg class="waves" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
                 viewBox="0 24 150 28" preserveAspectRatio="none" shape-rendering="auto">
                <defs>
                    <path id="gentle-wave"
                          d="M-160 44c30 0 58-18 88-18s58 18 88 18 58-18 88-18 58 18 88 18v44h-352z"></path>
                </defs>
                <g class="parallax">
                    <use xlink:href="#gentle-wave" x="48" y="0" fill="rgba(255,255,255,0.7)"></use>
                    <use xlink:href="#gentle-wave" x="48" y="3" fill="rgba(255,255,255,0.5)"></use>
                    <use xlink:href="#gentle-wave" x="48" y="5" fill="rgba(255,255,255,0.3)"></use>
                    <use xlink:href="#gentle-wave" x="48" y="7" fill="#ffffff"></use>
                </g>
            </svg>
        </div>
    </header>

    <nav class="main-nav">
        <div class="nav-buttons">
            <a href="/articles.php" class="nav-button gradient-green">
                <span class="nav-button-kicker">Diary</span>
                <span class="nav-button-icon"><i class="fas fa-book-open"></i></span>
                <span class="nav-button-title">点点滴滴</span>
                <span class="nav-button-text">把日常写成只属于我们的章节</span>
                <span class="nav-button-arrow" aria-hidden="true"><i class="fas fa-arrow-right"></i></span>
            </a>
            <a href="/messages.php" class="nav-button gradient-pink">
                <span class="nav-button-kicker">Whisper</span>
                <span class="nav-button-icon"><i class="fas fa-comment-dots"></i></span>
                <span class="nav-button-title">留言墙</span>
                <span class="nav-button-text">留一句此刻想说的温柔</span>
                <span class="nav-button-arrow" aria-hidden="true"><i class="fas fa-arrow-right"></i></span>
            </a>
            <a href="/albums.php" class="nav-button gradient-blue">
                <span class="nav-button-kicker">Gallery</span>
                <span class="nav-button-icon"><i class="fas fa-images"></i></span>
                <span class="nav-button-title">爱情相册</span>
                <span class="nav-button-text">收藏每一帧心动的光</span>
                <span class="nav-button-arrow" aria-hidden="true"><i class="fas fa-arrow-right"></i></span>
            </a>
            <a href="/events.php" class="nav-button gradient-purple">
                <span class="nav-button-kicker">Milestone</span>
                <span class="nav-button-icon"><i class="fas fa-calendar-check"></i></span>
                <span class="nav-button-title">纪念事件</span>
                <span class="nav-button-text">记住我们靠近的那些日期</span>
                <span class="nav-button-arrow" aria-hidden="true"><i class="fas fa-arrow-right"></i></span>
            </a>
        </div>
    </nav>

    <main class="page-main" data-page="<?php echo e($pageKey); ?>">

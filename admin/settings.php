<?php
header('Content-Type: text/html; charset=UTF-8');
mb_internal_encoding('UTF-8');
mb_http_output('UTF-8');

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../core/Database.php';
require_once __DIR__ . '/../core/Auth.php';
require_once __DIR__ . '/../core/helpers.php';

$auth = new Auth();
$auth->requireLogin();
$db          = Database::getInstance();
$currentUser = $auth->getCurrentUser();

$error   = '';
$success = '';

$settings     = $db->fetchAll("SELECT `key`, `value` FROM settings");
$settingsData = [];
foreach ($settings as $setting) {
    $settingsData[$setting['key']] = $setting['value'];
}

if (isset($_GET['success']) && $_GET['success'] === '1') {
    $success = '设置保存成功';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();

    if (!empty($settingsData['home_banner_image']) && strpos($settingsData['home_banner_image'], '/banners/') !== false) {
        if (strpos($settingsData['home_banner_image'], UPLOAD_URL) === 0) {
            $oldPath = str_replace(UPLOAD_URL, '', $settingsData['home_banner_image']);
            deleteFile($oldPath);
        }
        $_POST['settings']['home_banner_image'] = '';
        $settingsData['home_banner_image'] = '';
    }

    if (isset($_FILES['home_banner_image']) && $_FILES['home_banner_image']['error'] === UPLOAD_ERR_OK) {
        $upload = uploadFile($_FILES['home_banner_image'], 'hero_covers');
        if (!empty($upload['success'])) {
            if (!empty($settingsData['home_banner_image'])) {
                $oldPath = $settingsData['home_banner_image'];
                if (strpos($oldPath, UPLOAD_URL) === 0) {
                    $oldPath = str_replace(UPLOAD_URL, '', $oldPath);
                }
                deleteFile($oldPath);
            }
            $_POST['settings']['home_banner_image'] = $upload['path'];
        } else {
            $error = $upload['message'] ?? '首页大图上传失败';
        }
    }

    $existingSlidesJson = $settingsData['home_banner_slides'] ?? '[]';
    $existingSlides = json_decode($existingSlidesJson, true) ?: [];

    if (!empty($_POST['delete_banner_slides']) && is_array($_POST['delete_banner_slides'])) {
        foreach ($_POST['delete_banner_slides'] as $delPath) {
            $delPath = (string) $delPath;
            if (strpos($delPath, UPLOAD_URL) === 0) {
                deleteFile(str_replace(UPLOAD_URL, '', $delPath));
            } elseif ($delPath !== '' && strpos($delPath, 'http') !== 0) {
                deleteFile(ltrim($delPath, '/'));
            }

            $existingSlides = array_values(array_filter($existingSlides, function ($slidePath) use ($delPath) {
                return $slidePath !== $delPath;
            }));
        }
    }

    if (!empty($_FILES['banner_slides']['name'][0])) {
        foreach ($_FILES['banner_slides']['name'] as $index => $fileName) {
            if ($_FILES['banner_slides']['error'][$index] !== UPLOAD_ERR_OK) {
                continue;
            }

            $singleFile = [
                'name' => $_FILES['banner_slides']['name'][$index],
                'type' => $_FILES['banner_slides']['type'][$index],
                'tmp_name' => $_FILES['banner_slides']['tmp_name'][$index],
                'error' => $_FILES['banner_slides']['error'][$index],
                'size' => $_FILES['banner_slides']['size'][$index],
            ];

            $upload = uploadFile($singleFile, 'hero_covers');
            if (!empty($upload['success'])) {
                $slidePath = UPLOAD_URL . ltrim($upload['path'], '/');
                if (!in_array($slidePath, $existingSlides, true)) {
                    $existingSlides[] = $slidePath;
                }
            }
        }
    }

    $existingSlides = array_slice($existingSlides, 0, 5);
    $_POST['settings']['home_banner_slides'] = json_encode(
        array_values($existingSlides),
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    if (!$error && !empty($_POST['settings']) && is_array($_POST['settings'])) {
        $booleanKeys = [
            'image_optimize_enabled',
            'video_upload_ignore_site_limit',
            'turnstile_enabled',
            'distance_enabled',
        ];
        foreach ($booleanKeys as $boolKey) {
            if (!isset($_POST['settings'][$boolKey])) {
                $_POST['settings'][$boolKey] = '0';
            }
        }

        if (isset($_POST['settings']['max_upload_size_mb'])) {
            $maxUploadMb = (int) $_POST['settings']['max_upload_size_mb'];
            if ($maxUploadMb < 1 || $maxUploadMb > 50) {
                $error = '单文件上传大小必须在 1MB 到 50MB 之间';
            } else {
                $_POST['settings']['max_upload_size_mb'] = (string) $maxUploadMb;
            }
        }

        $distanceNumericKeys = [
            'distance_manual_km' => [0, 50000],
            'distance_user1_lat' => [-90, 90],
            'distance_user1_lng' => [-180, 180],
            'distance_user2_lat' => [-90, 90],
            'distance_user2_lng' => [-180, 180],
        ];
        foreach ($distanceNumericKeys as $distanceKey => $range) {
            if (!array_key_exists($distanceKey, $_POST['settings'])) {
                continue;
            }

            $distanceValue = trim((string) $_POST['settings'][$distanceKey]);
            if ($distanceValue === '') {
                $_POST['settings'][$distanceKey] = '';
                continue;
            }

            if (!is_numeric($distanceValue)) {
                $error = '相聚距离中的经纬度和公里数必须填写数字';
                break;
            }

            $distanceFloat = (float) $distanceValue;
            if ($distanceFloat < $range[0] || $distanceFloat > $range[1]) {
                $error = '相聚距离中的经纬度或公里数超出了允许范围';
                break;
            }

            $_POST['settings'][$distanceKey] = (string) $distanceFloat;
        }

        foreach (['distance_user1_place', 'distance_user2_place'] as $distancePlaceKey) {
            if (array_key_exists($distancePlaceKey, $_POST['settings'])) {
                $_POST['settings'][$distancePlaceKey] = mb_substr(
                    trim((string) $_POST['settings'][$distancePlaceKey]),
                    0,
                    40,
                    'UTF-8'
                );
            }
        }

        if (!$error && isset($_POST['settings']['turnstile_enabled']) && $_POST['settings']['turnstile_enabled'] === '1') {
            $tsSiteKey   = trim((string) ($_POST['settings']['turnstile_site_key'] ?? ''));
            $tsSecretKey = trim((string) ($_POST['settings']['turnstile_secret_key'] ?? ''));
            if ($tsSiteKey === '' || $tsSecretKey === '') {
                $error = '启用 Turnstile 前，请先填写完整的 Site Key 和 Secret Key。';
            } else {
                $_POST['settings']['turnstile_site_key'] = $tsSiteKey;
                $_POST['settings']['turnstile_secret_key'] = $tsSecretKey;
            }
        }
    }

    if (!$error && !empty($_POST['settings']) && is_array($_POST['settings'])) {
        if (array_key_exists('love_date', $_POST['settings'])) {
            $loveDateInput = trim((string) $_POST['settings']['love_date']);
            if ($loveDateInput === '') {
                $_POST['settings']['love_date'] = '';
            } else {
                $normalized = str_replace(' ', 'T', $loveDateInput);
                $dt = date_create($normalized);
                if ($dt instanceof DateTime) {
                    $_POST['settings']['love_date'] = $dt->format('Y-m-d H:i:s');
                } else {
                    $error = '恋爱开始时间格式不正确，请重新选择。';
                }
            }
        }
    }

    if (!$error && !empty($_POST['settings']) && is_array($_POST['settings'])) {
        foreach ($_POST['settings'] as $key => $value) {
            $existing = $db->fetch("SELECT id FROM settings WHERE `key` = :key", ['key' => $key]);
            if ($existing) {
                $db->update('settings', [
                    'value' => $value,
                    'updated_at' => date('Y-m-d H:i:s'),
                ], '`key` = :key', ['key' => $key]);
            } else {
                $db->insert('settings', [
                    'key' => $key,
                    'value' => $value,
                    'updated_at' => date('Y-m-d H:i:s'),
                ]);
            }
        }
    }

    if (!$error) {
        header('Location: settings.php?success=1');
        exit;
    }

    $settings     = $db->fetchAll("SELECT `key`, `value` FROM settings");
    $settingsData = [];
    foreach ($settings as $setting) {
        $settingsData[$setting['key']] = $setting['value'];
    }
}

$adminPage = 'settings';
include __DIR__ . '/header.php';
?>

    <section class="admin-page-title">
        <h1>系统设置</h1>
        <p>管理站点基础信息、首页展示和备案信息</p>
    </section>

    <?php if ($error): ?>
        <div class="admin-card" style="margin-bottom:0.75rem;background:rgba(248,113,113,0.05);border:1px solid rgba(248,113,113,0.35);">
            <div style="display:flex;align-items:center;gap:0.5rem;color:#b91c1c;font-size:0.9rem;">
                <i class="fas fa-exclamation-circle"></i>
                <span><?php echo e($error); ?></span>
            </div>
        </div>
    <?php endif; ?>

    <?php if ($success): ?>
        <div class="admin-card" style="margin-bottom:0.75rem;background:rgba(34,197,94,0.05);border:1px solid rgba(34,197,94,0.35);">
            <div style="display:flex;align-items:center;gap:0.5rem;color:#15803d;font-size:0.9rem;">
                <i class="fas fa-check-circle"></i>
                <span><?php echo e($success); ?></span>
            </div>
        </div>
    <?php endif; ?>

    <form method="POST" enctype="multipart/form-data" novalidate>
        <?php echo csrf_field(); ?>

        <section class="admin-grid" style="margin-bottom:0.75rem;">
            <div class="admin-card">
                <div class="admin-card-header">
                    <div>
                        <div class="admin-card-title">基础信息</div>
                        <div class="admin-card-subtitle">站点标题与描述、登录安全</div>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">网站标题</label>
                    <input
                        type="text"
                        name="settings[site_title]"
                        value="<?php echo e($settingsData['site_title'] ?? SITE_NAME); ?>"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                </div>

                <div class="form-group">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">网站描述</label>
                    <textarea
                        name="settings[site_description]"
                        style="width:100%;min-height:80px;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;resize:vertical;"><?php echo e($settingsData['site_description'] ?? ''); ?></textarea>
                </div>

                <hr style="border:none;border-top:1px dashed rgba(148,163,184,0.5);margin:0.75rem 0;">

                <div class="form-group" style="margin-bottom:0.5rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">Cloudflare Turnstile 登录验证</label>
                    <?php
                    $turnstileEnabled   = $settingsData['turnstile_enabled'] ?? '0';
                    $turnstileSiteKey   = $settingsData['turnstile_site_key'] ?? '';
                    $turnstileSecretKey = $settingsData['turnstile_secret_key'] ?? '';
                    ?>
                    <label class="switch">
                        <input
                            type="checkbox"
                            name="settings[turnstile_enabled]"
                            value="1"
                            <?php echo $turnstileEnabled === '1' ? 'checked' : ''; ?>>
                        <span class="switch-track">
                            <span class="switch-thumb"></span>
                        </span>
                        <span class="switch-label">启用 Cloudflare Turnstile 登录验证</span>
                    </label>
                    <p style="margin:0.25rem 0 0;font-size:0.78rem;color:var(--text-light);">
                        启用后，登录或注册时需要通过 Turnstile 验证，建议配合 Cloudflare 保护站点安全。
                    </p>
                </div>

                <div class="form-group" style="margin-bottom:0.5rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">Turnstile Site Key</label>
                    <input
                        type="text"
                        name="settings[turnstile_site_key]"
                        value="<?php echo e($turnstileSiteKey); ?>"
                        placeholder="在 Cloudflare Turnstile 控制台中获取"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                </div>

                <div class="form-group">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">Turnstile Secret Key</label>
                    <input
                        type="text"
                        name="settings[turnstile_secret_key]"
                        value="<?php echo e($turnstileSecretKey); ?>"
                        placeholder="在 Cloudflare Turnstile 控制台中获取"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                    <div style="margin-top:0.2rem;font-size:0.78rem;color:var(--text-light);">
                        Secret Key 仅用于服务器端验证，切勿公开。
                    </div>
                </div>
            </div>

            <div class="admin-card">
                <div class="admin-card-header">
                    <div>
                        <div class="admin-card-title">恋爱与首页</div>
                        <div class="admin-card-subtitle">恋爱开始日期、相聚距离与首页大图</div>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">恋爱开始时间</label>
                    <?php
                    $loveDateRaw = $settingsData['love_date'] ?? '';
                    $loveDateValue = '';
                    if ($loveDateRaw !== '') {
                        $normalized = str_replace(' ', 'T', $loveDateRaw);
                        $dt = date_create($normalized);
                        if ($dt instanceof DateTime) {
                            $loveDateValue = $dt->format('Y-m-d\TH:i:s');
                        }
                    }
                    ?>
                    <input
                        type="datetime-local"
                        step="1"
                        name="settings[love_date]"
                        value="<?php echo e($loveDateValue); ?>"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                    <div style="margin-top:0.2rem;font-size:0.78rem;color:var(--text-light);">
                        用于计算“在一起多少天”，支持精确到秒。
                    </div>
                </div>

                <?php $distanceEnabled = $settingsData['distance_enabled'] ?? '0'; ?>
                <div class="form-group" style="margin-bottom:0.75rem;padding:0.75rem;border-radius:0.9rem;background:rgba(15,23,42,0.025);border:1px solid rgba(148,163,184,0.28);">
                    <label class="switch">
                        <input
                            type="checkbox"
                            name="settings[distance_enabled]"
                            value="1"
                            <?php echo $distanceEnabled === '1' ? 'checked' : ''; ?>>
                        <span class="switch-track">
                            <span class="switch-thumb"></span>
                        </span>
                        <span class="switch-label">显示相聚距离</span>
                    </label>
                    <div style="margin-top:0.6rem;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.6rem;">
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            手动距离（km，优先显示）
                            <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="50000"
                                name="settings[distance_manual_km]"
                                value="<?php echo e($settingsData['distance_manual_km'] ?? ''); ?>"
                                placeholder="例如 546.9"
                                style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                        <div style="font-size:0.78rem;color:var(--text-light);line-height:1.6;align-self:end;">
                            留空时会根据下面两组经纬度自动计算。填写地点名称后，前台距离地图会显示对应城市标签。
                        </div>
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            你的地点名称
                            <input type="text" name="settings[distance_user1_place]" value="<?php echo e($settingsData['distance_user1_place'] ?? ''); ?>" placeholder="Shanghai - Sunny" maxlength="40" style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            另一半的地点名称
                            <input type="text" name="settings[distance_user2_place]" value="<?php echo e($settingsData['distance_user2_place'] ?? ''); ?>" placeholder="Beijing - Cloudy" maxlength="40" style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            你的纬度
                            <input type="number" step="0.000001" min="-90" max="90" name="settings[distance_user1_lat]" value="<?php echo e($settingsData['distance_user1_lat'] ?? ''); ?>" placeholder="31.230416" style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            你的经度
                            <input type="number" step="0.000001" min="-180" max="180" name="settings[distance_user1_lng]" value="<?php echo e($settingsData['distance_user1_lng'] ?? ''); ?>" placeholder="121.473701" style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            另一半的纬度
                            <input type="number" step="0.000001" min="-90" max="90" name="settings[distance_user2_lat]" value="<?php echo e($settingsData['distance_user2_lat'] ?? ''); ?>" placeholder="39.904200" style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                        <label style="display:block;font-size:0.82rem;color:var(--text-light);">
                            另一半的经度
                            <input type="number" step="0.000001" min="-180" max="180" name="settings[distance_user2_lng]" value="<?php echo e($settingsData['distance_user2_lng'] ?? ''); ?>" placeholder="116.407396" style="width:100%;margin-top:0.25rem;padding:0.5rem 0.65rem;border-radius:0.7rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;">
                        </label>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">首页大图地址</label>
                    <?php
                    $hasHomeBannerSetting = array_key_exists('home_banner_image', $settingsData);
                    $homeBannerSetting = $hasHomeBannerSetting ? $settingsData['home_banner_image'] : '/assets/images/default_hero.jpg';
                    ?>
                    <input
                        type="text"
                        name="settings[home_banner_image]"
                        value="<?php echo e($homeBannerSetting); ?>"
                        placeholder="图片 URL / 外链图片地址"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                </div>

                <div class="form-group">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">首页大图上传</label>
                    <input type="file" name="home_banner_image" accept="image/*" style="font-size:0.85rem;">
                    <?php
                    $bannerMaxBytes = get_max_upload_size_bytes();
                    $bannerMaxMb    = round($bannerMaxBytes / 1024 / 1024, 1);
                    ?>
                    <div style="margin-top:0.2rem;font-size:0.78rem;color:var(--text-light);">
                        建议使用横向大图，宽度不小于 1200 像素，单文件最大约 <?php echo $bannerMaxMb; ?>MB。
                    </div>
                </div>
            </div>
        </section>

        <?php
        $slidesJson = $settingsData['home_banner_slides'] ?? '[]';
        $slidesList = array_slice(json_decode($slidesJson, true) ?: [], 0, 5);
        ?>
        <section class="admin-grid" style="margin-bottom:0.75rem;">
            <div class="admin-card" style="grid-column:1/-1;">
                <div class="admin-card-header">
                    <div>
                        <div class="admin-card-title">首页轮播图管理</div>
                        <div class="admin-card-subtitle">手动挑选最多 5 张固定图片，作为首页第 2 到第 6 张轮播图</div>
                    </div>
                </div>

                <?php if (!empty($slidesList)): ?>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:0.75rem;margin-bottom:1rem;">
                    <?php foreach ($slidesList as $slideUrl): ?>
                    <div style="position:relative;border-radius:12px;overflow:hidden;aspect-ratio:16/9;background:#f3f4f6;">
                        <img src="<?php echo e($slideUrl); ?>" alt="轮播图" style="width:100%;height:100%;object-fit:cover;display:block;">
                        <label style="position:absolute;top:6px;right:6px;display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:rgba(239,68,68,0.88);cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.25);" title="勾选后保存即可删除">
                            <input type="checkbox" name="delete_banner_slides[]" value="<?php echo e($slideUrl); ?>" style="display:none;">
                            <i class="fas fa-trash-can" style="color:#fff;font-size:0.72rem;"></i>
                        </label>
                    </div>
                    <?php endforeach; ?>
                </div>
                <?php else: ?>
                <p style="margin:0 0 0.75rem;font-size:0.85rem;color:var(--text-light);">
                    当前还没有额外轮播图，首页只会显示主 Banner 图。
                </p>
                <?php endif; ?>

                <div class="form-group">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">添加固定轮播图（可一次多选，最多共 5 张）</label>
                    <input type="file" name="banner_slides[]" accept="image/*" multiple style="font-size:0.85rem;">
                    <?php
                    $bannerMaxBytes2 = get_max_upload_size_bytes();
                    $bannerMaxMb2    = round($bannerMaxBytes2 / 1024 / 1024, 1);
                    ?>
                    <div style="margin-top:0.2rem;font-size:0.78rem;color:var(--text-light);">
                        建议 16:9 横向大图，宽度不小于 1200px，单文件最大约 <?php echo $bannerMaxMb2; ?>MB。
                    </div>
                </div>
            </div>
        </section>

        <section class="admin-grid">
            <div class="admin-card">
                <div class="admin-card-header">
                    <div>
                        <div class="admin-card-title">上传与其他</div>
                        <div class="admin-card-subtitle">上传限制、图片压缩、备案号等信息</div>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">图片压缩与 WebP 优化</label>
                    <?php $imageOptimizeEnabled = $settingsData['image_optimize_enabled'] ?? '1'; ?>
                    <label class="switch">
                        <input
                            type="checkbox"
                            name="settings[image_optimize_enabled]"
                            value="1"
                            <?php echo $imageOptimizeEnabled === '1' ? 'checked' : ''; ?>>
                        <span class="switch-track">
                            <span class="switch-thumb"></span>
                        </span>
                        <span class="switch-label">启用图片压缩与 WebP 优化（推荐）</span>
                    </label>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">单文件最大上传大小（MB）</label>
                    <?php
                    $maxUploadSizeMb = $settingsData['max_upload_size_mb'] ?? '';
                    if ($maxUploadSizeMb === '' || !is_numeric($maxUploadSizeMb)) {
                        $maxUploadSizeMb = 15;
                    }
                    $serverUploadLimitMb = null;
                    $serverLimits = [];
                    foreach (['upload_max_filesize', 'post_max_size'] as $iniKey) {
                        $val = ini_get($iniKey);
                        if ($val !== false && function_exists('parse_php_size_to_bytes')) {
                            $serverLimits[] = parse_php_size_to_bytes($val);
                        }
                    }
                    if (!empty($serverLimits)) {
                        $serverUploadLimitMb = round(min($serverLimits) / 1024 / 1024, 1);
                    }
                    ?>
                    <input
                        type="number"
                        name="settings[max_upload_size_mb]"
                        min="1"
                        max="50"
                        value="<?php echo e($maxUploadSizeMb); ?>"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                    <div style="margin-top:0.2rem;font-size:0.78rem;color:var(--text-light);">
                        默认 15MB，取值范围 1 到 50MB。
                        <?php if ($serverUploadLimitMb !== null): ?>
                            当前服务器硬上限约 <?php echo $serverUploadLimitMb; ?>MB。
                        <?php endif; ?>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <?php $videoIgnoreLimit = $settingsData['video_upload_ignore_site_limit'] ?? '0'; ?>
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">视频上传大小限制</label>
                    <label class="switch">
                        <input
                            type="checkbox"
                            name="settings[video_upload_ignore_site_limit]"
                            value="1"
                            <?php echo $videoIgnoreLimit === '1' ? 'checked' : ''; ?>>
                        <span class="switch-track">
                            <span class="switch-thumb"></span>
                        </span>
                        <span class="switch-label">视频上传仅受服务器限制</span>
                    </label>
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">网站底部版权信息</label>
                    <input
                        type="text"
                        name="settings[site_footer_copyright]"
                        value="<?php echo e($settingsData['site_footer_copyright'] ?? ''); ?>"
                        placeholder="例如：Copyright © 2026 I Love Day"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">网站备案号</label>
                    <input
                        type="text"
                        name="settings[icp_beian]"
                        value="<?php echo e($settingsData['icp_beian'] ?? ''); ?>"
                        placeholder="例如：粤ICP备2025079898号-1"
                        style="width:100%;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.9rem;">
                </div>

                <div class="form-group" style="margin-bottom:0.75rem;">
                    <label style="display:block;font-size:0.85rem;margin-bottom:0.25rem;">统计代码（可选）</label>
                    <textarea
                        name="settings[site_analytics_code]"
                        placeholder="在这里粘贴统计平台提供的代码"
                        style="width:100%;min-height:120px;padding:0.55rem 0.75rem;border-radius:0.75rem;border:1px solid rgba(148,163,184,0.6);font-size:0.86rem;resize:vertical;"><?php echo e($settingsData['site_analytics_code'] ?? ''); ?></textarea>
                </div>
            </div>

            <div class="admin-card">
                <div class="admin-card-header">
                    <div>
                        <div class="admin-card-title">保存设置</div>
                        <div class="admin-card-subtitle">确认无误后保存</div>
                    </div>
                </div>

                <p style="font-size:0.85rem;color:var(--text-light);margin-bottom:0.75rem;">
                    保存后，新设置会立即生效。涉及首页资源的修改，刷新前台页面即可看到结果。
                </p>

                <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;">
                    <i class="fas fa-save"></i>
                    <span>保存设置</span>
                </button>
            </div>
        </section>
    </form>

<?php include __DIR__ . '/footer.php'; ?>

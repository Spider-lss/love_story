<?php
// 前台相册图片上传接口
header('Content-Type: application/json; charset=UTF-8');
mb_internal_encoding('UTF-8');
mb_http_output('UTF-8');

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../core/Database.php';
require_once __DIR__ . '/../core/Auth.php';
require_once __DIR__ . '/../core/helpers.php';

if (function_exists('migrate_schema_if_needed')) {
    migrate_schema_if_needed();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Invalid request'], 405);
}

$auth = new Auth();

if (!csrf_verify($_POST['_token'] ?? null)) {
    jsonResponse(['success' => false, 'message' => '页面已过期，请刷新后重试'], 403);
}

if (!$auth->isLoggedIn()) {
    jsonResponse(['success' => false, 'message' => '请先登录后再上传照片'], 401);
}

$db = Database::getInstance();
$currentUser = $auth->getCurrentUser();
$partner = $auth->getPartner();

$albumId = isset($_POST['album_id']) ? (int) $_POST['album_id'] : 0;
if ($albumId <= 0) {
    jsonResponse(['success' => false, 'message' => '相册不存在'], 400);
}

$album = $db->fetch("SELECT * FROM albums WHERE id = :id", ['id' => $albumId]);
if (!$album) {
    jsonResponse(['success' => false, 'message' => '相册不存在'], 404);
}

try {
    $db->query("
        CREATE TABLE IF NOT EXISTS `album_permissions` (
            `album_id` int(11) NOT NULL COMMENT '相册ID',
            `allow_partner_edit` tinyint(1) NOT NULL DEFAULT 1 COMMENT '是否允许另一半编辑与上传',
            `updated_at` datetime DEFAULT NULL COMMENT '更新时间',
            PRIMARY KEY (`album_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='相册权限表';
    ");
} catch (Throwable $e) {
    // 权限表创建失败时，沿用默认允许另一半上传的行为。
}

try {
    $db->query("
        CREATE TABLE IF NOT EXISTS `album_image_uploads` (
            `image_id` int(11) NOT NULL COMMENT '图片ID',
            `user_id` int(11) NOT NULL COMMENT '上传用户ID',
            `created_at` datetime NOT NULL COMMENT '记录创建时间',
            PRIMARY KEY (`image_id`),
            KEY `user_id` (`user_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='相册图片上传者映射';
    ");
} catch (Throwable $e) {
    // 只影响上传者展示，不阻断上传主流程。
}

$allowPartnerEdit = 1;
try {
    $permRow = $db->fetch(
        "SELECT allow_partner_edit FROM album_permissions WHERE album_id = :album_id",
        ['album_id' => $albumId]
    );
    if ($permRow) {
        $allowPartnerEdit = (int) $permRow['allow_partner_edit'];
    }
} catch (Throwable $e) {
    $allowPartnerEdit = 1;
}

$currentUserId = (int) ($currentUser['id'] ?? 0);
$partnerId = (int) ($partner['id'] ?? 0);
$ownerId = (int) ($album['user_id'] ?? 0);
$isOwner = $currentUserId > 0 && $ownerId === $currentUserId;
$isPartnerUser = $currentUserId > 0 && $partnerId > 0 && $ownerId === $partnerId;

if (!$isOwner && !($isPartnerUser && $allowPartnerEdit)) {
    jsonResponse(['success' => false, 'message' => '你没有权限上传到这个相册'], 403);
}

if (empty($_FILES['images'])) {
    jsonResponse(['success' => false, 'message' => '请选择要上传的照片'], 400);
}

$description = trim($_POST['description'] ?? '');
$description = $description !== '' ? mb_substr($description, 0, 255) : null;

$files = $_FILES['images'];
$names = is_array($files['name']) ? $files['name'] : [$files['name']];
$types = is_array($files['type']) ? $files['type'] : [$files['type']];
$tmpNames = is_array($files['tmp_name']) ? $files['tmp_name'] : [$files['tmp_name']];
$errors = is_array($files['error']) ? $files['error'] : [$files['error']];
$sizes = is_array($files['size']) ? $files['size'] : [$files['size']];

$uploaded = [];
$failed = 0;
$imageOptimizeEnabled = get_setting('image_optimize_enabled', '1');
$keepOriginalAlbum = !empty($album['keep_original_quality']);
$maxFiles = 24;

foreach ($tmpNames as $key => $tmpName) {
    if (count($uploaded) >= $maxFiles) {
        break;
    }

    if (($errors[$key] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $failed++;
        continue;
    }

    $file = [
        'name'     => $names[$key] ?? 'photo.jpg',
        'type'     => $types[$key] ?? '',
        'tmp_name' => $tmpName,
        'error'    => $errors[$key] ?? UPLOAD_ERR_OK,
        'size'     => $sizes[$key] ?? 0,
    ];

    $upload = uploadFile($file, 'albums/' . $albumId);
    if (empty($upload['success'])) {
        $failed++;
        continue;
    }

    $thumbnailPath = null;
    if (!empty($upload['path'])) {
        $relative = ltrim($upload['path'], '/');
        $thumbnailRelative = preg_replace('#^(.*/)([^/]+)$#', '$1thumbs/$2', $relative);
        if ($thumbnailRelative && $thumbnailRelative !== $relative) {
            $thumbAbs = rtrim(UPLOAD_DIR, '/\\') . '/' . $thumbnailRelative;
            if (is_file($thumbAbs)) {
                $thumbnailPath = $thumbnailRelative;
            }
        }
    }

    $markOptimized = ((string) $imageOptimizeEnabled === '1' && !$keepOriginalAlbum);
    $now = date('Y-m-d H:i:s');

    $imageId = $db->insert('album_images', [
        'album_id'       => $albumId,
        'image_path'     => $upload['path'],
        'thumbnail_path' => $thumbnailPath,
        'is_optimized'   => $markOptimized ? 1 : 0,
        'skip_optimize'  => 0,
        'description'    => $description,
        'sort_order'     => 0,
        'created_at'     => $now,
    ]);

    if (!empty($imageId) && $currentUserId > 0) {
        try {
            $db->query("
                INSERT INTO album_image_uploads (image_id, user_id, created_at)
                VALUES (:image_id, :user_id, :created_at)
                ON DUPLICATE KEY UPDATE
                    user_id = VALUES(user_id),
                    created_at = VALUES(created_at)
            ", [
                'image_id'   => $imageId,
                'user_id'    => $currentUserId,
                'created_at' => $now,
            ]);
        } catch (Throwable $e) {
            // 忽略上传者映射写入失败。
        }
    }

    if (empty($album['cover_image'])) {
        try {
            $db->update('albums', [
                'cover_image' => $upload['path'],
                'updated_at'  => $now,
            ], 'id = :id', ['id' => $albumId]);
            $album['cover_image'] = $upload['path'];
        } catch (Throwable $e) {
            // 封面更新失败不影响图片上传。
        }
    } else {
        try {
            $db->update('albums', ['updated_at' => $now], 'id = :id', ['id' => $albumId]);
        } catch (Throwable $e) {
            // 忽略更新时间失败。
        }
    }

    $uploaded[] = [
        'id' => (int) $imageId,
        'path' => $upload['path'],
        'src' => upload_url($upload['path']),
        'thumbnail' => $thumbnailPath ? upload_url($thumbnailPath) : upload_url($upload['path']),
    ];
}

if (empty($uploaded)) {
    jsonResponse([
        'success' => false,
        'message' => $failed > 0 ? '上传失败，请检查图片格式和大小' : '请选择要上传的照片',
    ], 400);
}

$message = '成功上传 ' . count($uploaded) . ' 张照片';
if ($failed > 0) {
    $message .= '，有 ' . $failed . ' 张未成功';
}

jsonResponse([
    'success' => true,
    'uploaded' => count($uploaded),
    'items' => $uploaded,
    'message' => $message,
]);

<?php
require __DIR__ . '/config/config.php';
require __DIR__ . '/core/Database.php';

$db = Database::getInstance();

$db->query("SET NAMES utf8mb4");

$db->query(
    "UPDATE users SET nickname = ?, avatar = '/assets/images/default-avatar.svg', status = 'active' WHERE username = ?",
    ['你', 'love1']
);
$db->query(
    "UPDATE users SET nickname = ?, avatar = '/assets/images/default-avatar.svg', status = 'active' WHERE username = ?",
    ['另一半', 'love2']
);

$settings = [
    'site_title' => 'I Love Day',
    'site_description' => '记录我们的每一个小小点滴',
    'love_date' => '2024-02-14',
];

foreach ($settings as $key => $value) {
    $exists = $db->fetch("SELECT id FROM settings WHERE `key` = ?", [$key]);
    if ($exists) {
        $db->query("UPDATE settings SET value = ?, updated_at = NOW() WHERE `key` = ?", [$value, $key]);
    } else {
        $db->insert('settings', [
            'key' => $key,
            'value' => $value,
            'description' => '',
            'updated_at' => date('Y-m-d H:i:s'),
        ]);
    }
}

$db->query("DELETE FROM events WHERE user_id = 1");
$db->query("DELETE FROM articles WHERE user_id = 1");
$db->query("DELETE FROM messages WHERE user_id = 1 AND guest_nickname IN ('站点', '?', '??')");

$db->insert('events', [
    'user_id' => 1,
    'title' => '故事开始',
    'description' => '从这一天开始，我们把普通日子也认真收藏。',
    'event_date' => '2024-02-14',
    'icon' => 'heart',
    'is_important' => 1,
    'is_recurring' => 1,
    'sort_order' => 1,
    'created_at' => date('Y-m-d H:i:s'),
]);

$db->insert('events', [
    'user_id' => 1,
    'title' => '第一次远行',
    'description' => '把陌生城市走成了共同记忆。',
    'event_date' => '2025-01-01',
    'icon' => 'map',
    'is_important' => 1,
    'is_recurring' => 0,
    'sort_order' => 2,
    'created_at' => date('Y-m-d H:i:s'),
]);

$db->insert('articles', [
    'user_id' => 1,
    'title' => '第一篇日记',
    'content' => '<p>这里可以写下你们的故事、旅行、纪念日和每天的小心情。</p>',
    'type' => 'diary',
    'is_encrypted' => 0,
    'tags' => '开始,日记',
    'status' => 'published',
    'created_at' => date('Y-m-d H:i:s'),
]);

$db->insert('messages', [
    'user_id' => 1,
    'guest_nickname' => '站点',
    'content' => 'I Love Day 已经在本地复现完成。',
    'is_public' => 1,
    'status' => 'published',
    'created_at' => date('Y-m-d H:i:s'),
]);

echo "UTF-8 data repaired.\n";

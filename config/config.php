<?php

declare(strict_types=1);

$localPath = __DIR__ . '/config.local.php';
$local = file_exists($localPath) ? require $localPath : [];
if (!is_array($local)) {
    $local = [];
}

return array_merge([
    'app_name' => 'Pabean Hub',
    'timezone' => 'Asia/Jakarta',
    'db' => array_merge([
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'pabean_hub',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') !== false ? getenv('DB_PASS') : '',
        'charset' => 'utf8mb4',
    ], $local['db'] ?? []),
    'kurs_source_url' => 'https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak',
    'kurs_auto_sync_hours' => 6,
], array_diff_key($local, ['db' => true]));

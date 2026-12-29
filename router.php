<?php

declare(strict_types=1);

/**
 * Router untuk PHP built-in development server:
 *   php -S 127.0.0.1:8000 router.php
 *
 * Hanya melayani file statis dari allowlist ekstensi di public/.
 * Semua file .php (termasuk /index.php) selalu dieksekusi lewat front controller.
 */
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$publicDir = __DIR__ . '/public';
$publicRoot = realpath($publicDir);
$targetFile = realpath($publicDir . $uriPath);

$mimeMap = [
    'css' => 'text/css; charset=UTF-8',
    'js' => 'application/javascript; charset=UTF-8',
    'svg' => 'image/svg+xml',
    'png' => 'image/png',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'ico' => 'image/x-icon',
    'woff2' => 'font/woff2',
];

if (
    $uriPath !== '/'
    && $publicRoot !== false
    && $targetFile !== false
    && str_starts_with($targetFile, $publicRoot . DIRECTORY_SEPARATOR)
    && is_file($targetFile)
) {
    $ext = strtolower(pathinfo($targetFile, PATHINFO_EXTENSION));
    if (isset($mimeMap[$ext])) {
        header('Content-Type: ' . $mimeMap[$ext]);
        readfile($targetFile);
        return true;
    }
}

require $publicDir . '/index.php';
return true;

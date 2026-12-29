<?php

declare(strict_types=1);

$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$publicDir = __DIR__ . '/public';
$fullPath = realpath($publicDir . $uriPath);

$allowedExtensions = [
    'css', 'js', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'ico', 'webp',
    'woff', 'woff2', 'ttf', 'eot', 'map', 'json',
];

if (
    $uriPath !== '/'
    && $fullPath !== false
    && str_starts_with($fullPath, realpath($publicDir) . DIRECTORY_SEPARATOR)
    && is_file($fullPath)
) {
    $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
    if (in_array($ext, $allowedExtensions, true)) {
        $mime = [
            'css' => 'text/css; charset=utf-8',
            'js' => 'application/javascript; charset=utf-8',
            'svg' => 'image/svg+xml',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'ico' => 'image/x-icon',
            'webp' => 'image/webp',
            'woff' => 'font/woff',
            'woff2' => 'font/woff2',
            'ttf' => 'font/ttf',
            'eot' => 'application/vnd.ms-fontobject',
            'map' => 'application/json',
            'json' => 'application/json; charset=utf-8',
        ];
        header('Content-Type: ' . ($mime[$ext] ?? 'application/octet-stream'));
        readfile($fullPath);
        return true;
    }
}

require $publicDir . '/index.php';
return true;

<?php

declare(strict_types=1);

define('APP_ROOT', dirname(__DIR__));
define('DB_PATH', getenv('PABEAN_DB_PATH') ?: APP_ROOT . '/database/pabean_hub.sqlite');

date_default_timezone_set('Asia/Jakarta');

if (PHP_SAPI !== 'cli') {
    if (!headers_sent()) {
        header('X-Frame-Options: SAMEORIGIN');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
    }

    if (session_status() === PHP_SESSION_NONE) {
        session_set_cookie_params([
            'httponly' => true,
            'samesite' => 'Lax',
            'path' => '/',
        ]);
        session_start();
    }
}

spl_autoload_register(static function (string $class): void {
    $prefix = 'PabeanHub\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = substr($class, strlen($prefix));
    $path = APP_ROOT . '/src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($path)) {
        require $path;
    }
});

require_once APP_ROOT . '/src/helpers.php';

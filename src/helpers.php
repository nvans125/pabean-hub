<?php

declare(strict_types=1);

function e(mixed $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}

function verify_csrf(): bool
{
    $submitted = $_POST['csrf_token'] ?? '';
    $expected = $_SESSION['csrf_token'] ?? '';
    return is_string($submitted) && is_string($expected) && $expected !== '' && hash_equals($expected, $submitted);
}

function flash_set(string $message, string $type = 'success'): void
{
    $_SESSION['flash'][] = ['message' => $message, 'type' => $type];
}

function flash_pull_all(): array
{
    $messages = $_SESSION['flash'] ?? [];
    unset($_SESSION['flash']);
    return is_array($messages) ? $messages : [];
}

function page_url(string $page, array $params = []): string
{
    $query = array_merge(['page' => $page], $params);
    return '/?' . http_build_query($query);
}

function redirect(string $url): never
{
    header('Location: ' . $url);
    exit;
}

function generate_id(string $prefix): string
{
    return $prefix . '-' . base_convert((string) (int) (microtime(true) * 1000), 10, 36) . '-' . bin2hex(random_bytes(2));
}

function get_str(array $source, string $key, string $default = ''): string
{
    $val = $source[$key] ?? $default;
    return is_scalar($val) ? trim((string) $val) : $default;
}

function get_float(array $source, string $key, float $default = 0.0): float
{
    $raw = $source[$key] ?? null;
    if ($raw === null || $raw === '') {
        return $default;
    }
    if (is_numeric($raw)) {
        return (float) $raw;
    }
    return $default;
}

function get_int(array $source, string $key, int $default = 0): int
{
    return (int) round(get_float($source, $key, (float) $default));
}

<?php

declare(strict_types=1);

$config = require __DIR__ . '/../src/bootstrap.php';

use PabeanHub\Controllers\ActionController;
use PabeanHub\Database;
use PabeanHub\Domain\CompanyRules;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\ReminderService;
use PabeanHub\Repositories\WorkspaceRepository;

$dbError = null;
$repo = null;
try {
    $pdo = Database::connect($config);
    $repo = new WorkspaceRepository($pdo);
} catch (\Throwable $e) {
    $dbError = $e->getMessage();
}

if ($repo !== null && $_SERVER['REQUEST_METHOD'] === 'POST') {
    (new ActionController($repo, $config))->handle();
    exit;
}

// Handle CSV / JSON exports
if ($repo !== null && isset($_GET['export'])) {
    $type = (string) $_GET['export'];
    if ($type === 'csv') {
        $comp = isset($_GET['company']) ? strtoupper((string) $_GET['company']) : null;
        $projects = $repo->getAllProjects($comp ?: null);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="pabean-hub-projects-' . date('Y-m-d') . '.csv"');
        echo Format::buildProjectsCsv($projects);
        exit;
    }
    if ($type === 'json') {
        header('Content-Type: application/json; charset=utf-8');
        header('Content-Disposition: attachment; filename="pabean-hub-backup-' . date('Y-m-d') . '.json"');
        echo json_encode($repo->exportBackupArray(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        exit;
    }
}

$page = (string) ($_GET['page'] ?? 'overview');
$allowedPages = ['overview', 'projects', 'reminders', 'rates', 'calculator', 'hscode', 'cbm', 'settings'];
if (!in_array($page, $allowedPages, true)) {
    $page = 'overview';
}

$companies = CompanyRules::companies();
$settings = [];
$projects = [];
$exchangeRates = [];
$ratesMap = ['IDR' => 1.0, 'USD' => 18430.0];
$hsCodes = [];
$calculations = [];
$reminders = ['doc_incomplete' => [], 'closing_alerts' => [], 'eta_alerts' => [], 'total_count' => 0, 'critical_count' => 0];
$flashes = flash_pull();

if ($repo !== null) {
    // Auto-update Kurs Pajak from Kemenkeu when stale
    $repo->syncKursPajakIfStale((int) ($config['kurs_auto_sync_hours'] ?? 6), false, $config['kurs_source_url']);
    $settings = $repo->getSettings();
    $projects = $repo->getAllProjects();
    $exchangeRates = $repo->getExchangeRates();
    $ratesMap = $repo->getRatesMap();
    $hsCodes = $repo->getHsCodes();
    $calculations = $repo->getCalculations();
    $etaWindow = max(1, (int) ($settings['eta_reminder_days'] ?? 7));
    $reminders = ReminderService::buildReminders($projects, $etaWindow);
}

$companyRulesJson = json_encode([
    'companies' => CompanyRules::companies(),
    'options' => CompanyRules::options(),
], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);

require __DIR__ . '/../templates/layout.php';

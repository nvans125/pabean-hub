<?php

declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';

use PabeanHub\Controllers\ActionController;
use PabeanHub\Database;
use PabeanHub\Domain\Format;
use PabeanHub\Repositories\WorkspaceRepository;

$db = new Database();
$repo = new WorkspaceRepository($db);
$controller = new ActionController($repo);

// File download routes (CSV / JSON backup)
if (isset($_GET['export'])) {
    if ($controller->handleDownload((string) $_GET['export'])) {
        exit;
    }
}

// POST mutation dispatcher (CSRF-verified)
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $controller->handlePost();
}

$allowedPages = [
    'overview' => 'Ringkasan Operasional',
    'projects' => 'Tracking Project & Closing',
    'shipments' => 'Shipment PIB / PEB',
    'checklist' => 'Checklist & Lartas',
    'calculator' => 'Kalkulator Bea Masuk & PDRI',
    'hscode' => 'Referensi HS Code',
    'cbm' => 'CBM & Kontainer',
    'partners' => 'Relasi & Importir',
    'quotation' => 'Penawaran Jasa PPJK',
    'settings' => 'Data & Pengaturan',
];

$page = (string) ($_GET['page'] ?? 'overview');
if (!array_key_exists($page, $allowedPages)) {
    $page = 'overview';
}
$pageTitle = $allowedPages[$page];

// Common workspace data for layout + views
$shipments = $repo->getShipments();
$partners = $repo->getPartners();
$hsCodes = $repo->getHsCodes();
$ndpbmRates = $repo->getSetting('ndpbm_rates', ['USD' => 15850, 'EUR' => 17120, 'CNY' => 2195, 'JPY' => 103.5, 'SGD' => 11840, 'KRW' => 11.4, 'IDR' => 1]);
$company = $repo->getSetting('company', ['name' => 'PT Pabean Nusantara Logistik', 'default_pic' => 'Admin PPJK']);
$quotation = $repo->getSetting('quotation', ['items' => []]);
$savedCalculations = $repo->getSavedCalculations();

$activeShipments = array_values(array_filter($shipments, static fn (array $s): bool => $s['status'] !== 'DONE'));
$criticalCount = 0;
foreach ($activeShipments as $s) {
    $ft = Format::freeTimeStatus($s);
    if ($s['lane'] === 'MERAH' || in_array($ft['urgency'], ['CRITICAL', 'OVERDUE'], true)) {
        $criticalCount++;
    }
}

$detailId = get_str($_GET, 'detail');
$detailShipment = $detailId !== '' ? $repo->getShipment($detailId) : null;

$editId = get_str($_GET, 'edit');
$editShipment = $editId !== '' ? $repo->getShipment($editId) : null;
$showShipmentModal = isset($_GET['new_shipment']) || $editShipment !== null;

$flashes = flash_pull_all();

require APP_ROOT . '/templates/partials/badges.php';
require APP_ROOT . '/templates/layout.php';

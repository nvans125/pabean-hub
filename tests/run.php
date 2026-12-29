<?php

declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';

use PabeanHub\Database;
use PabeanHub\Domain\CbmMath;
use PabeanHub\Domain\CustomsMath;
use PabeanHub\Domain\Format;
use PabeanHub\Repositories\WorkspaceRepository;

$passed = 0;
$failed = 0;

function assertEq(mixed $actual, mixed $expected, string $label): void
{
    global $passed, $failed;
    if ($actual === $expected) {
        $passed++;
        echo "  PASS  {$label}\n";
    } else {
        $failed++;
        echo "  FAIL  {$label} (expected " . var_export($expected, true) . ', got ' . var_export($actual, true) . ")\n";
    }
}

function assertApprox(float $actual, float $expected, float $delta, string $label): void
{
    global $passed, $failed;
    if (abs($actual - $expected) <= $delta) {
        $passed++;
        echo "  PASS  {$label}\n";
    } else {
        $failed++;
        echo "  FAIL  {$label} (expected ~{$expected}, got {$actual})\n";
    }
}

echo "Running Pabean Hub PHP tests...\n";

// 1. CustomsMath
assertEq(CustomsMath::roundUpThousand(0), 0, 'roundUpThousand(0) == 0');
assertEq(CustomsMath::roundUpThousand(1001), 2000, 'roundUpThousand(1001) == 2000');

$calc = CustomsMath::calculate([
    'incoterm' => 'FOB',
    'ndpbm' => 15000,
    'freight' => 2000,
    'auto_insurance' => true,
    'ppn_mode' => 'DPP_NILAI_LAIN',
    'pph22_mode' => 'API_2_5',
    'use_fta' => true,
    'items' => [
        ['hs_code' => '8504.40.90', 'description' => 'Inverter', 'goods_value' => 18000, 'bm_mfn_rate' => 10, 'bm_fta_rate' => 0, 'bmt_rate' => 0],
    ],
    'local_charges' => [['label' => 'PPJK', 'amount_idr' => 5000000]],
    'total_units' => 100,
]);
assertApprox($calc['effective_insurance'], 100.0, 0.01, 'FOB auto insurance 0.5%');
assertEq($calc['cif_idr'], 301500000, 'CIF IDR calculation');
assertEq($calc['mfn_totals']['bm_idr'], 30150000, 'MFN BM 10%');
assertEq($calc['active_totals']['ppn_idr'], 33165000, 'PPN DPP Nilai Lain (efektif 11%)');
assertEq($calc['active_totals']['pph22_idr'], 7538000, 'PPh 22 API 2.5% rounded up to Rp 1.000');

// 2. CbmMath
$cbm = CbmMath::calculate([
    ['length_cm' => 50, 'width_cm' => 40, 'height_cm' => 50, 'qty' => 200, 'weight_per_carton_kg' => 10],
]);
assertApprox($cbm['total_cbm'], 20.0, 0.001, 'CBM calculation');
assertApprox($cbm['air_volumetric_kg'], 3333.33, 0.1, 'Air volumetric weight (/6000)');
assertEq($cbm['containers'][0]['fits_single'], true, '20GP single fit');

// 3. Format & Free Time
assertEq(Format::idr(14493500), 'Rp 14.493.500', 'IDR formatting');
$ft = Format::freeTimeStatus(['status' => 'BILLING', 'direction' => 'import', 'discharge_date' => '2026-12-20', 'free_time_days' => 7], '2026-12-25');
assertEq($ft['urgency'], 'CRITICAL', 'Free time critical urgency');
assertEq($ft['label'], 'Sisa 2 hr', 'Free time Indonesian label');

// 4. SQLite Repository CRUD (in-memory)
$db = new Database(':memory:');
$repo = new WorkspaceRepository($db);
$seeded = $repo->getShipments();
assertEq(count($seeded), 6, 'SQLite auto-seeds 6 shipments');

$newId = $repo->saveShipment([
    'project_name' => 'Impor Mesin Uji Bekasi',
    'project_code' => '',
    'target_closing_date' => '2027-01-10',
    'direction' => 'import', 'doc_type' => 'PIB 2.0', 'no_aju' => '000020-TEST-001',
    'nopen' => '', 'nopen_date' => '', 'bl_awb' => 'TESTBL001', 'bl_date' => '2026-12-28',
    'container_no' => 'mscu1234567', 'container_size' => '40HC', 'mode' => 'SEA_FCL',
    'vessel_flight' => 'TEST VESSEL', 'importer_name' => 'PT Uji Coba',
    'counterparty_name' => 'Test Supplier', 'country' => 'China', 'pol' => 'Shanghai',
    'pod' => 'Tanjung Priok', 'incoterm' => 'FOB', 'commodity' => 'Mesin Uji',
    'hs_code' => '8422.40.00', 'currency' => 'USD', 'cif_value' => 10000,
    'estimated_duty_idr' => 25000000, 'billing_code' => '', 'billing_paid' => false,
    'eta' => '2026-12-30', 'discharge_date' => '', 'free_time_days' => 7,
    'sppb_npe_date' => '', 'lane' => 'BELUM', 'status' => 'DRAFT', 'pic' => 'Tester', 'notes' => '',
], 'tpl-bc20-umum');

$fetched = $repo->getShipment($newId);
assertEq($fetched['project_name'], 'Impor Mesin Uji Bekasi', 'Project name saved cleanly');
assertEq(str_starts_with($fetched['project_code'], 'PRJ-'), true, 'Project code auto-generated');
assertEq($fetched['container_no'], 'MSCU1234567', 'Container uppercased on save');
assertEq(count($fetched['checklist']), 12, 'PIB BC 2.0 checklist auto-created (12 items)');

$firstItemId = $fetched['checklist'][0]['id'];
$toggled = $repo->toggleChecklistItem($firstItemId);
assertEq((int) $toggled['checked'], 1, 'Checklist item toggled to checked');

$addedItemId = $repo->addChecklistItem($newId, 'SKI BPOM Khusus', true, 'LARTAS');
assertEq(count($repo->getShipment($newId)['checklist']), 13, 'Custom PIB document added');
$repo->deleteChecklistItem($addedItemId);
assertEq(count($repo->getShipment($newId)['checklist']), 12, 'Checklist item deleted cleanly');

$repo->setProjectClosing($newId, true);
$closed = $repo->getShipment($newId);
assertEq($closed['status'], 'DONE', 'Project marked Closing / Selesai');
assertEq($closed['closed_at'] !== '', true, 'Project closed_at date stamped');

$repo->setProjectClosing($newId, false);
assertEq($repo->getShipment($newId)['closed_at'], '', 'Project reopened clears closed_at');

$repo->deleteShipment($newId);
assertEq($repo->getShipment($newId), null, 'Shipment deleted cleanly');

$csv = Format::buildShipmentsCsv($seeded);
assertEq(str_starts_with($csv, "\xEF\xBB\xBF"), true, 'CSV starts with UTF-8 BOM');
assertEq(str_contains($csv, 'Nama Project'), true, 'CSV includes Nama Project header');

echo "\nResults: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);

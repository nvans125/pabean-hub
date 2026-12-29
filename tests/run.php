<?php

declare(strict_types=1);

$config = require __DIR__ . '/../src/bootstrap.php';

use PabeanHub\Database;
use PabeanHub\Domain\CbmMath;
use PabeanHub\Domain\CompanyRules;
use PabeanHub\Domain\CustomsMath;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\ReminderService;
use PabeanHub\Repositories\WorkspaceRepository;
use PabeanHub\Services\KursPajakService;

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

function assertSame(mixed $expected, mixed $actual, string $label): void
{
    assertTrue($expected === $actual, $label . ($expected === $actual ? '' : ' (expected ' . var_export($expected, true) . ', got ' . var_export($actual, true) . ')'));
}

echo "=== Unit Tests ===\n";

// 1. CompanyRules
$companies = CompanyRules::companies();
assertSame(['AA', 'AMA', 'SIM'], array_keys($companies), 'Exact 3 importer companies exist (AA, AMA, SIM)');
assertSame('PT. Artha Adipersada', $companies['AA']['name'], 'AA company name exact');
assertSame('PT. Agro Mandiri Abadi', $companies['AMA']['name'], 'AMA company name exact');
assertSame('CV. Sarana Inti Maju', $companies['SIM']['name'], 'SIM company name exact');

$options = CompanyRules::options();
$aaDocs = array_column($options['AA_BC23']['docs'], null, 'code');
assertSame(['BL', 'INVPL', 'ECOO', 'SURAT_KEPUTUSAN', 'LS'], array_keys($aaDocs), 'AA BC 2.3 docs exact');
assertSame(1, $aaDocs['SURAT_KEPUTUSAN']['auto'], 'AA SURAT_KEPUTUSAN is auto-filled');
assertSame(1, $aaDocs['SURAT_KEPUTUSAN']['checked'], 'AA SURAT_KEPUTUSAN is pre-checked');
assertSame('BC25', $aaDocs['LS']['group'], 'AA LS belongs to BC25 group');
assertSame(0, $aaDocs['LS']['needed'], 'AA LS inactive until BC 2.5 enabled');

$amaSkiDocs = array_column($options['AMA_SKI']['docs'], 'code');
assertSame(['BL', 'INVPL', 'ECOO', 'SKI'], $amaSkiDocs, 'AMA Opsi 1 (SKI) docs exact');

$amaKarDocs = array_column($options['AMA_KARANTINA']['docs'], 'code');
assertSame(['BL', 'INVPL', 'ECOO', 'COA', 'PHYTO', 'HEALTH', 'PRIOR'], $amaKarDocs, 'AMA Opsi 2 (Karantina) docs exact');

$simDocs = array_column($options['SIM_BC20']['docs'], null, 'code');
assertSame(['BL', 'INVPL', 'ECOO', 'LARTAS_DI'], array_keys($simDocs), 'SIM BC 2.0 docs exact');
assertSame(0, $simDocs['LARTAS_DI']['needed'], 'SIM LARTAS_DI defaults to optional (not needed)');

assertSame('SPPB', CompanyRules::laneLabel('HIJAU', 'BC 2.3'), 'BC 2.3 HIJAU lane maps to SPPB');
assertSame('SPPB', CompanyRules::laneLabel('BELUM', 'BC 2.3'), 'BC 2.3 BELUM lane maps to SPPB');
assertSame('SPPB', CompanyRules::laneLabel('HIJAU', 'BC 2.5'), 'BC 2.5 HIJAU lane maps to SPPB');
assertSame('SPJK', CompanyRules::laneLabel('KUNING', 'BC 2.5'), 'BC 2.5 KUNING lane maps to SPJK');
assertSame('SPJM', CompanyRules::laneLabel('MERAH', 'BC 2.5'), 'BC 2.5 MERAH lane maps to SPJM');
assertSame('Jalur Hijau', CompanyRules::laneLabel('HIJAU', 'BC 2.0'), 'BC 2.0 HIJAU lane stays Jalur Hijau');
assertSame('HIJAU', CompanyRules::normalizeLaneForDoc('BC 2.3', 'BELUM'), 'BC 2.3 normalizes lane to HIJAU');
assertSame('CIF', CompanyRules::normalizeIncotermForDoc('BC 2.5', 'FOB'), 'BC 2.5 normalizes incoterm to CIF');
assertSame('FOB', CompanyRules::normalizeIncotermForDoc('BC 2.0', 'FOB'), 'BC 2.0 preserves incoterm');

// 2. Format & docProgress
$prog = Format::docProgress([
    ['doc_label' => 'BL', 'is_needed' => 1, 'is_required' => 1, 'is_checked' => 1],
    ['doc_label' => 'INVPL', 'is_needed' => 1, 'is_required' => 1, 'is_checked' => 0],
    ['doc_label' => 'LARTAS DI', 'is_needed' => 0, 'is_required' => 1, 'is_checked' => 0],
]);
assertSame(2, $prog['total'], 'docProgress ignores is_needed=0');
assertSame(1, $prog['done'], 'docProgress counts checked docs');
assertSame(1, $prog['missing_required'], 'docProgress counts missing required docs');
assertSame(50, $prog['pct'], 'docProgress computes percentage');
assertSame(5, Format::daysDiff('2026-12-30', '2026-12-25'), 'daysDiff positive');
assertSame(-2, Format::daysDiff('2026-12-23', '2026-12-25'), 'daysDiff negative');
assertTrue(str_starts_with(Format::buildProjectsCsv([]), "\xEF\xBB\xBF"), 'CSV starts with UTF-8 BOM');

// 3. CustomsMath
$calc = CustomsMath::calculate([
    'incoterm' => 'FOB',
    'ndpbm' => 16000,
    'freight' => 1000,
    'auto_insurance' => true,
    'use_fta' => true,
    'ppn_mode' => 'DPP_NILAI_LAIN',
    'pph22_mode' => 'API_2_5',
    'total_units' => 100,
    'items' => [
        ['hs_code' => '8471.30.20', 'goods_value' => 10000, 'bm_mfn' => 10, 'bm_fta' => 0, 'bmt' => 0],
    ],
    'local_charges' => [
        ['amount_idr' => 5000000],
    ],
]);
assertSame(11055.0, round($calc['cif_foreign'], 2), 'CustomsMath FOB + freight + 0.5% auto insurance');
assertSame(0.0, $calc['total_bm_idr'], 'CustomsMath FTA 0% BM applied');
assertTrue($calc['fta_savings_idr'] > 0, 'CustomsMath calculates FTA savings');
assertTrue($calc['total_landed_cost_idr'] > $calc['cif_idr'], 'CustomsMath landed cost includes billing & local charges');

// 4. CbmMath
$cbm = CbmMath::calculate([
    ['length_cm' => 100, 'width_cm' => 100, 'height_cm' => 100, 'qty' => 20, 'weight_kg' => 500],
]);
assertSame(20.0, $cbm['total_cbm'], 'CbmMath volume calculation');
assertSame(10000.0, $cbm['total_kg'], 'CbmMath weight calculation');
assertTrue(str_contains($cbm['recommendation'], "20' GP"), 'CbmMath recommends 20GP for 20 m3');

// 5. ReminderService
$reminders = ReminderService::buildReminders([
    [
        'id' => 1,
        'company_code' => 'AA',
        'stage' => 'SUBMIT_BC',
        'eta_date' => '2026-12-30',
        'discharge_date' => null,
        'target_closing_date' => '2026-12-27',
        'has_bc25' => 0,
        'bc25_status' => 'BELUM',
        'documents' => [
            ['doc_label' => 'BL', 'is_needed' => 1, 'is_required' => 1, 'is_checked' => 0],
            ['doc_label' => 'SURAT KEPUTUSAN', 'is_needed' => 1, 'is_required' => 1, 'is_checked' => 1],
        ],
    ],
    [
        'id' => 2,
        'company_code' => 'SIM',
        'stage' => 'CLOSING',
        'eta_date' => '2026-12-20',
        'discharge_date' => null,
        'target_closing_date' => '2026-12-21',
        'documents' => [
            ['doc_label' => 'ECOO', 'is_needed' => 1, 'is_required' => 1, 'is_checked' => 0],
        ],
    ],
], 7, '2026-12-29');

assertSame(1, count($reminders['doc_incomplete']), 'Reminder detects incomplete docs on active project');
assertSame(2, count($reminders['closing_alerts']), 'Reminder detects overdue closing and closed-with-missing-docs');
assertSame(1, count($reminders['eta_alerts']), 'Reminder detects upcoming ETA within 7 days');

// 6. KursPajakService HTML parser (including JPY per-100 normalization)
$sampleHtml = <<<'HTML'
<!doctype html><html><body>
<p>KMK Nomor 61/MK/EF.2/2026</p>
<p>Tanggal berlaku: 23 Desember 2026 - 29 Desember 2026</p>
<table><tbody>
  <tr><td>1</td><td>Dolar Amerika Serikat USD</td><td>18.430,00</td><td>25,50</td></tr>
  <tr><td>2</td><td>Yen Jepang JPY</td><td>11.387,84</td><td>-12,00</td></tr>
  <tr><td>3</td><td>Euro EUR</td><td>19.742,31</td><td>0,00</td></tr>
</tbody></table>
</body></html>
HTML;

$parsed = KursPajakService::parseHtml($sampleHtml);
assertTrue($parsed['ok'] === true, 'KursPajakService parses valid Kemenkeu HTML');
assertSame('KMK Nomor 61/MK/EF.2/2026', $parsed['kmk_number'], 'KursPajakService extracts KMK number');
assertSame('23 Desember 2026 - 29 Desember 2026', $parsed['effective_period'], 'KursPajakService extracts effective period');
$rateMap = [];
foreach ($parsed['rates'] as $r) {
    $rateMap[$r['currency_code']] = $r;
}
assertSame(18430.0, $rateMap['USD']['rate_idr'], 'KursPajakService USD parsed accurately');
assertSame(100, $rateMap['JPY']['unit'], 'KursPajakService marks JPY unit=100');
assertSame(113.8784, round($rateMap['JPY']['rate_idr'], 4), 'KursPajakService normalizes JPY per 1 Yen');
assertTrue(isset($rateMap['IDR']), 'KursPajakService appends IDR base row');

// 7. Optional MySQL integration tests
if (getenv('RUN_DB_TESTS') === '1') {
    echo "\n=== MySQL Integration Tests ===\n";
    $testDb = getenv('DB_TEST_NAME') ?: (string) $config['db']['name'];
    $dbCfg = $config;
    $dbCfg['db']['name'] = $testDb;

    $pdo = Database::connect($dbCfg);
    $repo = new WorkspaceRepository($pdo);

    assertSame(3, count($repo->getCompanies()), 'MySQL seeded 3 companies');

    // Create AA project
    $aaId = $repo->createProject([
        'company_code' => 'AA',
        'option_code' => 'AA_BC23',
        'project_name' => 'TEST AA BC23 Project',
        'eta_date' => date('Y-m-d', strtotime('+2 days')),
        'target_closing_date' => date('Y-m-d', strtotime('+5 days')),
        'has_bc25' => 0,
    ]);
    $aaProj = $repo->getProjectById($aaId);
    assertTrue($aaProj !== null, 'AA project created in MySQL');
    $aaDocsMap = array_column($aaProj['documents'], null, 'doc_code');
    assertSame(1, (int) $aaDocsMap['SURAT_KEPUTUSAN']['is_auto_filled'], 'MySQL AA SURAT_KEPUTUSAN auto_filled=1');
    assertSame(1, (int) $aaDocsMap['SURAT_KEPUTUSAN']['is_checked'], 'MySQL AA SURAT_KEPUTUSAN checked=1');
    assertSame(0, (int) $aaDocsMap['LS']['is_needed'], 'MySQL AA LS needed=0 before BC 2.5');

    // Enable BC 2.5 on AA project
    $repo->updateBc25($aaId, 1, '000025-TEST', 'PROSES');
    $aaProj2 = $repo->getProjectById($aaId);
    $aaDocsMap2 = array_column($aaProj2['documents'], null, 'doc_code');
    assertSame(1, (int) $aaDocsMap2['LS']['is_needed'], 'MySQL AA LS becomes needed=1 when BC 2.5 enabled');

    // Create AMA Opsi 1 (SKI) and Opsi 2 (Karantina)
    $ama1Id = $repo->createProject([
        'company_code' => 'AMA',
        'option_code' => 'AMA_SKI',
        'project_name' => 'TEST AMA SKI',
    ]);
    $ama1 = $repo->getProjectById($ama1Id);
    assertSame(4, count($ama1['documents']), 'MySQL AMA Opsi 1 creates 4 docs');

    $ama2Id = $repo->createProject([
        'company_code' => 'AMA',
        'option_code' => 'AMA_KARANTINA',
        'project_name' => 'TEST AMA Karantina',
    ]);
    $ama2 = $repo->getProjectById($ama2Id);
    assertSame(7, count($ama2['documents']), 'MySQL AMA Opsi 2 creates 7 docs');

    // Create SIM project & toggle LARTAS_DI
    $simId = $repo->createProject([
        'company_code' => 'SIM',
        'option_code' => 'SIM_BC20',
        'project_name' => 'TEST SIM BC20',
        'needs_lartas_di' => 0,
    ]);
    $sim = $repo->getProjectById($simId);
    $simDocsMap = array_column($sim['documents'], null, 'doc_code');
    assertSame(0, (int) $simDocsMap['LARTAS_DI']['is_needed'], 'MySQL SIM LARTAS_DI starts unneeded');
    $simAfter = $repo->toggleDocumentNeeded((int) $simDocsMap['LARTAS_DI']['id'], 1);
    $simDocsAfter = array_column($simAfter['documents'], null, 'doc_code');
    assertSame(1, (int) $simDocsAfter['LARTAS_DI']['is_needed'], 'MySQL SIM LARTAS_DI toggled to needed=1');

    // Toggle BL document check
    $blId = (int) $simDocsAfter['BL']['id'];
    $simChecked = $repo->toggleDocument($blId, true);
    $blRow = array_column($simChecked['documents'], null, 'doc_code')['BL'];
    assertSame(1, (int) $blRow['is_checked'], 'MySQL toggleDocument marks BL checked');

    // Cleanup test rows
    foreach ([$aaId, $ama1Id, $ama2Id, $simId] as $tid) {
        $repo->deleteProject($tid);
    }
    assertTrue($repo->getProjectById($aaId) === null, 'MySQL deleteProject removes test rows');

    // Optional live Kemenkeu check
    if (getenv('RUN_LIVE_KURS_TEST') === '1') {
        $sync = $repo->syncKursPajakIfStale(0, true, $config['kurs_source_url']);
        assertTrue(!empty($sync['ok']), 'Live Kemenkeu Kurs Pajak sync succeeded: ' . ($sync['message'] ?? ''));
        $rates = $repo->getRatesMap();
        assertTrue(($rates['USD'] ?? 0) > 10000, 'Live USD Kurs Pajak > 10.000');
        assertTrue(($rates['JPY'] ?? 0) > 50 && ($rates['JPY'] ?? 0) < 500, 'Live JPY normalized per 1 Yen');
    }
} else {
    echo "\n(Set RUN_DB_TESTS=1 to run MySQL integration tests.)\n";
}

echo "\nSummary: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);

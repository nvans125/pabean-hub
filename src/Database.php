<?php

declare(strict_types=1);

namespace PabeanHub;

use PabeanHub\Domain\CompanyRules;
use PDO;

final class Database
{
    private static ?PDO $pdo = null;

    public static function connect(array $config): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $db = $config['db'];
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=%s',
            $db['host'],
            $db['port'],
            $db['name'],
            $db['charset'] ?? 'utf8mb4'
        );

        $pdo = new PDO($dsn, (string) $db['user'], (string) $db['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

        self::migrate($pdo);
        self::seedDefaults($pdo);
        self::$pdo = $pdo;

        return $pdo;
    }

    public static function migrate(PDO $pdo): void
    {
        $schemaPath = __DIR__ . '/../database/schema.sql';
        if (!is_file($schemaPath)) {
            return;
        }
        $sql = file_get_contents($schemaPath);
        if ($sql === false) {
            return;
        }
        foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
            if ($stmt !== '') {
                $pdo->exec($stmt);
            }
        }
    }

    public static function seedDefaults(PDO $pdo): void
    {
        // Always ensure the 3 exact importer companies exist
        $stmtComp = $pdo->prepare(
            'INSERT INTO companies (code, name, short_label, default_doc_type, description, accent_color, sort_order)
             VALUES (:code, :name, :short_label, :default_doc_type, :description, :accent_color, :sort_order)
             ON DUPLICATE KEY UPDATE
               name = VALUES(name),
               short_label = VALUES(short_label),
               default_doc_type = VALUES(default_doc_type),
               description = VALUES(description),
               accent_color = VALUES(accent_color),
               sort_order = VALUES(sort_order)'
        );
        foreach (CompanyRules::companies() as $c) {
            $stmtComp->execute($c);
        }

        // Default settings
        $defaultSettings = [
            'eta_reminder_days' => '7',
            'auto_sync_kurs' => '1',
            'kurs_last_sync' => '',
            'kurs_kmk' => '',
            'kurs_period' => '',
            'kurs_status' => 'Belum disinkronkan',
        ];
        $stmtSet = $pdo->prepare(
            'INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES (:k, :v)'
        );
        foreach ($defaultSettings as $k => $v) {
            $stmtSet->execute(['k' => $k, 'v' => $v]);
        }

        // Seed exchange rate fallback only if table is empty
        $rateCount = (int) $pdo->query('SELECT COUNT(*) FROM exchange_rates')->fetchColumn();
        if ($rateCount === 0) {
            $now = date('Y-m-d H:i:s');
            $fallbackRates = [
                ['USD', 'Dolar Amerika Serikat (USD)', 18430.00, 1, 18430.00, 0.00],
                ['EUR', 'Euro (EUR)', 19742.31, 1, 19742.31, 0.00],
                ['CNY', 'Yuan Renminbi Tiongkok (CNY)', 2746.63, 1, 2746.63, 0.00],
                ['SGD', 'Dolar Singapura (SGD)', 14163.61, 1, 14163.61, 0.00],
                ['JPY', 'Yen Jepang (JPY)', 11387.84, 100, 113.8784, 0.00],
                ['KRW', 'Won Korea (KRW)', 13.74, 1, 13.74, 0.00],
                ['MYR', 'Ringgit Malaysia (MYR)', 4408.36, 1, 4408.36, 0.00],
                ['AUD', 'Dolar Australia (AUD)', 11862.64, 1, 11862.64, 0.00],
                ['GBP', 'Poundsterling Inggris (GBP)', 23592.58, 1, 23592.58, 0.00],
                ['IDR', 'Rupiah Indonesia', 1.00, 1, 1.00, 0.00],
            ];
            $stmtRate = $pdo->prepare(
                'INSERT INTO exchange_rates
                 (currency_code, currency_name, rate_raw, unit, rate_idr, change_idr, kmk_number, effective_period, source, fetched_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($fallbackRates as $r) {
                $stmtRate->execute([
                    $r[0], $r[1], $r[2], $r[3], $r[4], $r[5],
                    'Data awal (klik Update Kurs)', 'Menunggu sinkronisasi Kemenkeu', 'Default Lokal', $now,
                ]);
            }
        }

        // Seed sample HS codes if empty
        $hsCount = (int) $pdo->query('SELECT COUNT(*) FROM hs_codes')->fetchColumn();
        if ($hsCount === 0) {
            $hsRows = [
                ['8504.40.90', 'Konverter statis lainnya (inverter, power supply, adaptor industri)', 'Elektronik & Mesin', 5, 0, 'ACFTA (Form E)', 0, 11, 2.5, 7.5, 0, '', 'BL, INVPL, ECOO, Brosur Teknis', 'Siapkan datasheet voltase bila diperlukan klarifikasi.', 0],
                ['7208.39.90', 'Besi atau baja bukan paduan canai panas (HRC) dalam gulungan', 'Baja & Logam', 15, 5, 'ACFTA / IJEPA', 10, 11, 2.5, 7.5, 1, 'Kemendag (PI), LS', 'BL, INVPL, ECOO, PI, LS, Mill Test Cert', 'Periksa potensi BMT/BMAD sesuai negara asal.', 0],
                ['3901.20.00', 'Polietilena (HDPE) dalam bentuk asal, berat jenis >= 0,94', 'Kimia & Plastik', 10, 0, 'ATIGA / ACFTA', 0, 11, 2.5, 7.5, 0, '', 'BL, INVPL, ECOO, CoA, MSDS', 'Pastikan bukan limbah plastik.', 0],
                ['2304.00.90', 'Bungkil dan residu padat lainnya dari ekstraksi minyak kedelai', 'Agro & Pakan', 0, 0, 'MFN / FTA', 0, 11, 2.5, 7.5, 1, 'Karantina / Kementan', 'BL, INVPL, ECOO, COA, PHYTO, HEALTH, PRIOR', 'Wajib dokumen karantina lengkap sebelum tiba.', 0],
                ['3304.99.90', 'Produk perawatan kulit / bahan kosmetik lainnya', 'Bahan & Kosmetik', 15, 0, 'AKFTA (Form AK)', 0, 11, 2.5, 7.5, 1, 'BPOM (SKI)', 'BL, INVPL, ECOO, SKI BPOM, CoA', 'Ajukan SKI sebelum SPPB agar tidak kena penumpukan.', 0],
                ['8422.40.00', 'Mesin pengemas atau pembungkus lainnya', 'Mesin Industri', 5, 0, 'ACFTA / IJEPA', 0, 11, 2.5, 7.5, 0, '', 'BL, INVPL, ECOO, Manual Book', 'Mesin bekas wajib izin PI & LS.', 0],
                ['0904.11.20', 'Lada / produk pertanian & rempah (bahan pangan)', 'Agro & Pangan', 5, 0, 'ATIGA (Form D)', 0, 11, 2.5, 7.5, 1, 'Karantina / BPOM', 'BL, INVPL, ECOO, COA, PHYTO, HEALTH, PRIOR', 'Perhatikan masa berlaku Phytosanitary & Prior Notice.', 0],
            ];
            $stmtHs = $pdo->prepare(
                'INSERT INTO hs_codes
                 (code, description, category, bm_mfn, bm_fta, fta_scheme, bmt, ppn, pph22_api, pph22_non_api, is_lartas, lartas_agencies, required_docs, notes, is_custom)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($hsRows as $row) {
                $stmtHs->execute($row);
            }
        }

        // Seed 4 realistic importer projects across the 3 companies if projects table is empty
        $projCount = (int) $pdo->query('SELECT COUNT(*) FROM projects')->fetchColumn();
        if ($projCount === 0) {
            self::seedSampleProjects($pdo);
        }
    }

    public static function seedSampleProjects(PDO $pdo): void
    {
        $today = date('Y-m-d');
        $d = static fn(int $offset): string => date('Y-m-d', strtotime("{$offset} days", strtotime($today)));

        $samples = [
            [
                'company_code' => 'AA',
                'project_code' => 'AA-2026-001',
                'project_name' => 'Impor Bahan Baku Baja Kawasan Berikat Batch 01',
                'option_code' => 'AA_BC23',
                'doc_type' => 'BC 2.3',
                'has_bc25' => 1,
                'bc25_no_aju' => '000025-014829-' . date('Ymd') . '-000201',
                'bc25_status' => 'PROSES',
                'no_aju' => '000023-014829-' . date('Ymd') . '-000101',
                'nopen' => '230914',
                'nopen_date' => $d(-4),
                'bl_number' => 'COSU6391827410',
                'container_no' => 'CSNU7482910',
                'container_size' => '40HC',
                'vessel_name' => 'COSCO HARMONY / V.042E',
                'supplier_name' => 'Shanghai Metal Corp.',
                'origin_country' => 'China',
                'pol' => 'Shanghai, CN',
                'pod' => 'Tanjung Priok, ID',
                'incoterm' => 'FOB',
                'commodity' => 'Cold Rolled Steel Sheet',
                'hs_code' => '7208.39.90',
                'currency' => 'USD',
                'cif_value' => 48500.00,
                'estimated_duty_idr' => 0.00,
                'billing_code' => '',
                'billing_paid' => 0,
                'eta_date' => $d(2),
                'discharge_date' => null,
                'free_time_days' => 7,
                'target_closing_date' => $d(6),
                'closed_at' => null,
                'lane' => 'HIJAU',
                'stage' => 'BILLING_PERIKSA',
                'notes' => 'BC 2.3 sudah terbit; segera lengkapi ECOO & LS untuk penyelesaian BC 2.5.',
                'doc_overrides' => [
                    'BL' => ['checked' => 1, 'needed' => 1, 'ref' => 'COSU6391827410'],
                    'INVPL' => ['checked' => 1, 'needed' => 1, 'ref' => 'INV-SMC-2601'],
                    'ECOO' => ['checked' => 0, 'needed' => 1, 'ref' => ''],
                    'SURAT_KEPUTUSAN' => ['checked' => 1, 'needed' => 1, 'ref' => 'SK-AA-2026/KB'],
                    'LS' => ['checked' => 0, 'needed' => 1, 'ref' => ''],
                ],
            ],
            [
                'company_code' => 'AMA',
                'project_code' => 'AMA-2026-001',
                'project_name' => 'Impor Bahan Baku Pangan SKI Batch 04',
                'option_code' => 'AMA_SKI',
                'doc_type' => 'BC 2.0',
                'has_bc25' => 0,
                'bc25_no_aju' => '',
                'bc25_status' => 'BELUM',
                'no_aju' => '000020-029114-' . date('Ymd') . '-000102',
                'nopen' => '419208',
                'nopen_date' => $d(-3),
                'bl_number' => 'OOLU2738192014',
                'container_no' => 'OOLU8821044',
                'container_size' => '40GP',
                'vessel_name' => 'OOCL SINGAPORE / V.118S',
                'supplier_name' => 'K-Food Ingredient Co., Ltd.',
                'origin_country' => 'Korea Selatan',
                'pol' => 'Busan, KR',
                'pod' => 'Tanjung Priok, ID',
                'incoterm' => 'CIF',
                'commodity' => 'Bahan Baku Pangan Olahan',
                'hs_code' => '3304.99.90',
                'currency' => 'USD',
                'cif_value' => 32800.00,
                'estimated_duty_idr' => 98500000.00,
                'billing_code' => '820261229118204',
                'billing_paid' => 1,
                'eta_date' => $d(-2),
                'discharge_date' => $d(-1),
                'free_time_days' => 7,
                'target_closing_date' => $d(-1),
                'closed_at' => null,
                'lane' => 'KUNING',
                'stage' => 'SPPB_BONGKAR',
                'notes' => 'Menunggu nomor SKI final untuk arsip closing.',
                'doc_overrides' => [
                    'BL' => ['checked' => 1, 'needed' => 1, 'ref' => 'OOLU2738192014'],
                    'INVPL' => ['checked' => 1, 'needed' => 1, 'ref' => 'INV-KFI-882'],
                    'ECOO' => ['checked' => 1, 'needed' => 1, 'ref' => 'AK-2026-00921'],
                    'SKI' => ['checked' => 0, 'needed' => 1, 'ref' => ''],
                ],
            ],
            [
                'company_code' => 'AMA',
                'project_code' => 'AMA-2026-002',
                'project_name' => 'Impor Rempah & Bungkil Kedelai Karantina',
                'option_code' => 'AMA_KARANTINA',
                'doc_type' => 'BC 2.0',
                'has_bc25' => 0,
                'bc25_no_aju' => '',
                'bc25_status' => 'BELUM',
                'no_aju' => '000020-029114-' . date('Ymd') . '-000103',
                'nopen' => '',
                'nopen_date' => null,
                'bl_number' => 'MAEU992104821',
                'container_no' => 'MSKU4412980',
                'container_size' => '20GP',
                'vessel_name' => 'MAERSK RUBICON / V.091W',
                'supplier_name' => 'Vietnam Agri Exports JSC',
                'origin_country' => 'Vietnam',
                'pol' => 'Ho Chi Minh, VN',
                'pod' => 'Tanjung Perak, ID',
                'incoterm' => 'CFR',
                'commodity' => 'Bungkil Kedelai / Bahan Agro',
                'hs_code' => '2304.00.90',
                'currency' => 'USD',
                'cif_value' => 27400.00,
                'estimated_duty_idr' => 64200000.00,
                'billing_code' => '',
                'billing_paid' => 0,
                'eta_date' => $d(5),
                'discharge_date' => null,
                'free_time_days' => 10,
                'target_closing_date' => $d(9),
                'closed_at' => null,
                'lane' => 'BELUM',
                'stage' => 'PERSIAPAN',
                'notes' => 'Follow up Phytosanitary, Health Cert, dan submit Prior Notice sebelum kapal tiba.',
                'doc_overrides' => [
                    'BL' => ['checked' => 1, 'needed' => 1, 'ref' => 'MAEU992104821'],
                    'INVPL' => ['checked' => 1, 'needed' => 1, 'ref' => 'INV-VAE-301'],
                    'ECOO' => ['checked' => 1, 'needed' => 1, 'ref' => 'D-2026-4412'],
                    'COA' => ['checked' => 1, 'needed' => 1, 'ref' => 'COA-2026-19'],
                    'PHYTO' => ['checked' => 0, 'needed' => 1, 'ref' => ''],
                    'HEALTH' => ['checked' => 0, 'needed' => 1, 'ref' => ''],
                    'PRIOR' => ['checked' => 0, 'needed' => 1, 'ref' => ''],
                ],
            ],
            [
                'company_code' => 'SIM',
                'project_code' => 'SIM-2026-001',
                'project_name' => 'Impor Inverter & Panel Kontrol Industri',
                'option_code' => 'SIM_BC20',
                'doc_type' => 'BC 2.0',
                'has_bc25' => 0,
                'bc25_no_aju' => '',
                'bc25_status' => 'BELUM',
                'no_aju' => '000020-018842-' . date('Ymd') . '-000104',
                'nopen' => '417811',
                'nopen_date' => $d(-12),
                'bl_number' => 'SITU492817300',
                'container_no' => 'SITU6612093',
                'container_size' => '40HC',
                'vessel_name' => 'SITC SHANGHAI / V.241E',
                'supplier_name' => 'Shenzhen Huaxing Power Co., Ltd.',
                'origin_country' => 'China',
                'pol' => 'Shekou, CN',
                'pod' => 'Tanjung Priok, ID',
                'incoterm' => 'FOB',
                'commodity' => 'Inverter & Power Supply Industri',
                'hs_code' => '8504.40.90',
                'currency' => 'USD',
                'cif_value' => 54200.00,
                'estimated_duty_idr' => 121400000.00,
                'billing_code' => '820261218442190',
                'billing_paid' => 1,
                'eta_date' => $d(-11),
                'discharge_date' => $d(-10),
                'free_time_days' => 14,
                'target_closing_date' => $d(-5),
                'closed_at' => $d(-5),
                'lane' => 'HIJAU',
                'stage' => 'CLOSING',
                'notes' => 'Pengeluaran selesai lancar. Lartas DI tidak dibutuhkan untuk HS 8504.40.90.',
                'doc_overrides' => [
                    'BL' => ['checked' => 1, 'needed' => 1, 'ref' => 'SITU492817300'],
                    'INVPL' => ['checked' => 1, 'needed' => 1, 'ref' => 'INV-HXP-2026'],
                    'ECOO' => ['checked' => 1, 'needed' => 1, 'ref' => 'E-2026-88321'],
                    'LARTAS_DI' => ['checked' => 0, 'needed' => 0, 'ref' => ''],
                ],
            ],
        ];

        $stmtProj = $pdo->prepare(
            'INSERT INTO projects
             (company_code, project_code, project_name, option_code, doc_type, has_bc25, bc25_no_aju, bc25_status,
              no_aju, nopen, nopen_date, bl_number, container_no, container_size, vessel_name, supplier_name,
              origin_country, pol, pod, incoterm, commodity, hs_code, currency, cif_value, estimated_duty_idr,
              billing_code, billing_paid, eta_date, discharge_date, free_time_days, target_closing_date,
              closed_at, lane, stage, notes)
             VALUES
             (:company_code, :project_code, :project_name, :option_code, :doc_type, :has_bc25, :bc25_no_aju, :bc25_status,
              :no_aju, :nopen, :nopen_date, :bl_number, :container_no, :container_size, :vessel_name, :supplier_name,
              :origin_country, :pol, :pod, :incoterm, :commodity, :hs_code, :currency, :cif_value, :estimated_duty_idr,
              :billing_code, :billing_paid, :eta_date, :discharge_date, :free_time_days, :target_closing_date,
              :closed_at, :lane, :stage, :notes)'
        );
        $stmtDoc = $pdo->prepare(
            'INSERT INTO project_documents
             (project_id, doc_group, doc_code, doc_label, is_required, is_needed, is_checked, is_auto_filled, doc_ref, checked_at, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );

        $options = CompanyRules::options();
        foreach ($samples as $s) {
            $overrides = $s['doc_overrides'];
            unset($s['doc_overrides']);
            $stmtProj->execute($s);
            $pid = (int) $pdo->lastInsertId();
            $tplDocs = $options[$s['option_code']]['docs'] ?? [];
            foreach ($tplDocs as $idx => $doc) {
                $ov = $overrides[$doc['code']] ?? [];
                $needed = isset($ov['needed']) ? (int) $ov['needed'] : (int) $doc['needed'];
                $checked = isset($ov['checked']) ? (int) $ov['checked'] : (int) $doc['checked'];
                $ref = (string) ($ov['ref'] ?? '');
                $stmtDoc->execute([
                    $pid,
                    $doc['group'],
                    $doc['code'],
                    $doc['label'],
                    (int) $doc['required'],
                    $needed,
                    $checked,
                    (int) $doc['auto'],
                    $ref,
                    $checked === 1 ? date('Y-m-d H:i:s') : null,
                    $idx + 1,
                ]);
            }
        }
    }
}

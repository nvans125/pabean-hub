<?php

declare(strict_types=1);

namespace PabeanHub;

use PDO;
use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;

final class Database
{
    private PDO $pdo;

    public function __construct(string $dbPath = DB_PATH)
    {
        if ($dbPath !== ':memory:') {
            $dir = dirname($dbPath);
            if (!is_dir($dir)) {
                mkdir($dir, 0775, true);
            }
        }

        $this->pdo = new PDO('sqlite:' . $dbPath, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

        $this->pdo->exec('PRAGMA foreign_keys = ON');
        if ($dbPath !== ':memory:') {
            $this->pdo->exec('PRAGMA journal_mode = WAL');
        }

        $this->migrate();
        if ($this->isEmpty()) {
            $this->seed();
        }
    }

    public function pdo(): PDO
    {
        return $this->pdo;
    }

    public function resetToSeed(): void
    {
        $this->pdo->beginTransaction();
        try {
            $this->pdo->exec('DELETE FROM checklist_items');
            $this->pdo->exec('DELETE FROM shipments');
            $this->pdo->exec('DELETE FROM partners');
            $this->pdo->exec('DELETE FROM hs_codes');
            $this->pdo->exec('DELETE FROM saved_calculations');
            $this->pdo->exec('DELETE FROM settings');
            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
        $this->seed();
    }

    private function migrate(): void
    {
        $this->pdo->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS shipments (
                id TEXT PRIMARY KEY,
                project_code TEXT NOT NULL DEFAULT '',
                project_name TEXT NOT NULL DEFAULT '',
                target_closing_date TEXT NOT NULL DEFAULT '',
                closed_at TEXT NOT NULL DEFAULT '',
                direction TEXT NOT NULL DEFAULT 'import',
                doc_type TEXT NOT NULL DEFAULT 'PIB 2.0',
                no_aju TEXT NOT NULL DEFAULT '',
                nopen TEXT NOT NULL DEFAULT '',
                nopen_date TEXT NOT NULL DEFAULT '',
                bl_awb TEXT NOT NULL DEFAULT '',
                bl_date TEXT NOT NULL DEFAULT '',
                container_no TEXT NOT NULL DEFAULT '',
                container_size TEXT NOT NULL DEFAULT '40HC',
                mode TEXT NOT NULL DEFAULT 'SEA_FCL',
                vessel_flight TEXT NOT NULL DEFAULT '',
                importer_name TEXT NOT NULL,
                counterparty_name TEXT NOT NULL DEFAULT '',
                country TEXT NOT NULL DEFAULT '',
                pol TEXT NOT NULL DEFAULT '',
                pod TEXT NOT NULL DEFAULT '',
                incoterm TEXT NOT NULL DEFAULT 'FOB',
                commodity TEXT NOT NULL,
                hs_code TEXT NOT NULL DEFAULT '',
                packages INTEGER NOT NULL DEFAULT 0,
                gross_weight_kg REAL NOT NULL DEFAULT 0,
                cbm REAL NOT NULL DEFAULT 0,
                currency TEXT NOT NULL DEFAULT 'USD',
                cif_value REAL NOT NULL DEFAULT 0,
                estimated_duty_idr INTEGER NOT NULL DEFAULT 0,
                billing_code TEXT NOT NULL DEFAULT '',
                billing_paid INTEGER NOT NULL DEFAULT 0,
                eta TEXT NOT NULL DEFAULT '',
                discharge_date TEXT NOT NULL DEFAULT '',
                free_time_days INTEGER NOT NULL DEFAULT 7,
                sppb_npe_date TEXT NOT NULL DEFAULT '',
                lane TEXT NOT NULL DEFAULT 'BELUM',
                status TEXT NOT NULL DEFAULT 'DRAFT',
                pic TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS checklist_items (
                id TEXT PRIMARY KEY,
                shipment_id TEXT NOT NULL,
                label TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'WAJIB',
                required INTEGER NOT NULL DEFAULT 1,
                checked INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS partners (
                id TEXT PRIMARY KEY,
                type TEXT NOT NULL DEFAULT 'IMPORTIR',
                name TEXT NOT NULL,
                pic TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                email TEXT NOT NULL DEFAULT '',
                country TEXT NOT NULL DEFAULT 'Indonesia',
                city TEXT NOT NULL DEFAULT '',
                npwp TEXT NOT NULL DEFAULT '',
                nib TEXT NOT NULL DEFAULT '',
                api_type TEXT NOT NULL DEFAULT '',
                status_tag TEXT NOT NULL DEFAULT 'REGULER',
                address TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS hs_codes (
                id TEXT PRIMARY KEY,
                code TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Umum',
                bm_mfn REAL NOT NULL DEFAULT 0,
                bm_fta REAL NOT NULL DEFAULT 0,
                fta_scheme TEXT NOT NULL DEFAULT 'ACFTA',
                bmt REAL NOT NULL DEFAULT 0,
                ppn REAL NOT NULL DEFAULT 11,
                pph22_api REAL NOT NULL DEFAULT 2.5,
                pph22_non_api REAL NOT NULL DEFAULT 7.5,
                is_lartas INTEGER NOT NULL DEFAULT 0,
                lartas_agencies TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                is_custom INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS saved_calculations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                currency TEXT NOT NULL,
                ndpbm REAL NOT NULL,
                cif_foreign REAL NOT NULL,
                total_billing_idr INTEGER NOT NULL,
                total_landed_cost_idr INTEGER NOT NULL,
                fta_applied INTEGER NOT NULL DEFAULT 0,
                savings_idr INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS settings (
                setting_key TEXT PRIMARY KEY,
                setting_value TEXT NOT NULL
            );
        SQL);

        $this->ensureProjectColumns();
    }

    private function ensureProjectColumns(): void
    {
        $cols = [];
        foreach ($this->pdo->query('PRAGMA table_info(shipments)')->fetchAll() as $info) {
            $cols[(string) $info['name']] = true;
        }
        $additions = [
            'project_code' => "TEXT NOT NULL DEFAULT ''",
            'project_name' => "TEXT NOT NULL DEFAULT ''",
            'target_closing_date' => "TEXT NOT NULL DEFAULT ''",
            'closed_at' => "TEXT NOT NULL DEFAULT ''",
        ];
        foreach ($additions as $name => $definition) {
            if (!isset($cols[$name])) {
                $this->pdo->exec("ALTER TABLE shipments ADD COLUMN {$name} {$definition}");
            }
        }

        // Backfill nama project pada data contoh lama agar langsung siap dipakai
        $today = Format::todayIso();
        $backfill = [
            'shp-101' => ['PRJ-2026-101', 'Impor Inverter Shenzhen Batch 04', Format::addDaysIso($today, 2), ''],
            'shp-102' => ['PRJ-2026-102', 'Pengadaan Skincare Korea Q4', Format::addDaysIso($today, 3), ''],
            'shp-103' => ['PRJ-2026-103', 'Impor HRC Baja Yokohama', Format::addDaysIso($today, 10), ''],
            'shp-104' => ['PRJ-2026-104', 'Ekspor Kopi Arabika Hamburg', Format::addDaysIso($today, 4), ''],
            'shp-105' => ['PRJ-2026-105', 'Impor HDPE Resin Thailand', Format::addDaysIso($today, -6), Format::addDaysIso($today, -5)],
            'shp-106' => ['PRJ-2026-106', 'Urgent Sparepart Mesin Haneda', Format::addDaysIso($today, 1), ''],
        ];
        $stmt = $this->pdo->prepare(<<<'SQL'
            UPDATE shipments
            SET project_code = ?, project_name = ?, target_closing_date = ?, closed_at = ?
            WHERE id = ? AND project_name = ''
        SQL);
        foreach ($backfill as $id => [$code, $name, $target, $closed]) {
            $stmt->execute([$code, $name, $target, $closed, $id]);
        }
    }

    private function isEmpty(): bool
    {
        $count = (int) $this->pdo->query('SELECT COUNT(*) FROM settings')->fetchColumn();
        return $count === 0;
    }

    private function seed(): void
    {
        $today = Format::todayIso();
        $todayCompact = str_replace('-', '', $today);

        $this->pdo->beginTransaction();
        try {
            // Settings
            $ndpbm = [
                'USD' => 15850,
                'EUR' => 17120,
                'CNY' => 2195,
                'JPY' => 103.5,
                'SGD' => 11840,
                'KRW' => 11.4,
                'IDR' => 1,
            ];
            $company = [
                'name' => 'PT Pabean Nusantara Logistik',
                'tagline' => 'PPJK Resmi & Konsultan Kepabeanan Export-Import',
                'ppjk_license' => 'KEP-412/WBC.08/2023',
                'npwp' => '01.882.441.7-043.000',
                'address' => 'Jl. Raya Pelabuhan No. 18, Tanjung Priok, Jakarta Utara 14310',
                'phone' => '+62 21-4390-8812 / +62 812-3456-7890',
                'email' => 'ops@pabeannusantara.co.id',
                'bank_info' => 'BCA KCP Sunter — 419-002-8812 a.n. PT Pabean Nusantara Logistik',
                'default_pic' => 'Andi Saputra',
            ];
            $quotation = [
                'quote_no' => 'QT/PPJK/' . substr($today, 0, 4) . '/' . substr($today, 5, 2) . '/014',
                'date' => $today,
                'valid_days' => 14,
                'client_name' => 'PT Sinar Baja Mandiri',
                'client_pic' => 'Hendra Wijaya',
                'reference_no' => 'BL: COSU6391827410',
                'route' => 'Shekou (CN) → Tanjung Priok (ID)',
                'container_info' => '1 × 40HC (FCL Impor — PIB BC 2.0)',
                'apply_ppn_jasa' => true,
                'notes' => 'Biaya resmi (Bea Masuk, PPN, PPh 22, D/O Pelayaran, Storage TPS) ditagihkan sesuai kuitansi resmi (at-cost) di luar fee jasa PPJK.',
                'items' => [
                    ['description' => 'Jasa Pengurusan PPJK & Submit PIB (CEISA 4.0)', 'unit' => 'dokumen', 'qty' => 1, 'unit_price_idr' => 1750000, 'taxable' => true],
                    ['description' => 'EDI / Handling & Administrasi Dokumen', 'unit' => 'shipment', 'qty' => 1, 'unit_price_idr' => 450000, 'taxable' => true],
                    ['description' => 'Trucking Trailer 40HC (Priok → Jababeka II)', 'unit' => 'trip', 'qty' => 1, 'unit_price_idr' => 3650000, 'taxable' => true],
                    ['description' => 'Estimasi D/O, THC & Adm Pelayaran (at-cost)', 'unit' => 'kontainer', 'qty' => 1, 'unit_price_idr' => 5800000, 'taxable' => false],
                    ['description' => 'Estimasi Penumpukan TPS & Lift On/Off (at-cost)', 'unit' => 'kontainer', 'qty' => 1, 'unit_price_idr' => 2200000, 'taxable' => false],
                ],
            ];

            $setStmt = $this->pdo->prepare('INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)');
            $setStmt->execute(['ndpbm_rates', json_encode($ndpbm, JSON_UNESCAPED_UNICODE)]);
            $setStmt->execute(['company', json_encode($company, JSON_UNESCAPED_UNICODE)]);
            $setStmt->execute(['quotation', json_encode($quotation, JSON_UNESCAPED_UNICODE)]);

            // HS Codes
            $hsStmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO hs_codes (id, code, description, category, bm_mfn, bm_fta, fta_scheme, bmt, ppn, pph22_api, pph22_non_api, is_lartas, lartas_agencies, notes, is_custom)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            SQL);
            $hsSeed = [
                ['hs-84713020', '8471.30.20', 'Laptop, notebook dan mesin pengolah data otomatis portabel lainnya', 'Elektronik & IT', 0, 0, 'ACFTA (Form E)', 0, 11, 2.5, 7.5, 1, 'Kemendag (PI/LS), Komdigi (Postel/SDPPI)', 'Periksa ketentuan TKDN & pengecualian Postel terbaru di INSW sebelum pengapalan.', 0],
                ['hs-85044090', '8504.40.90', 'Konverter statis lainnya (inverter, power supply, adaptor industri)', 'Elektronik & Mesin', 5, 0, 'ACFTA (Form E)', 0, 11, 2.5, 7.5, 0, '', 'Siapkan datasheet voltase & fungsi untuk klarifikasi PFPD jika terkena jalur kuning.', 0],
                ['hs-72083990', '7208.39.90', 'Besi atau baja bukan paduan canai panas (HRC) dalam gulungan, lainnya', 'Baja & Logam', 15, 5, 'ACFTA / IJEPA', 10, 11, 2.5, 7.5, 1, 'Kemendag (PI Besi/Baja), Kemenperin (Pertek), LS', 'Contoh item berpotensi terkena BMT/BMAD tergantung negara asal & pabrikan.', 0],
                ['hs-39012000', '3901.20.00', 'Polietilena (HDPE) dalam bentuk asal, berat jenis ≥ 0,94', 'Kimia & Plastik', 10, 0, 'ATIGA (Form D)', 0, 11, 2.5, 7.5, 0, '', 'Cek spesifikasi melt flow & pastikan bukan limbah plastik.', 0],
                ['hs-84224000', '8422.40.00', 'Mesin pengemas atau pembungkus lainnya (termasuk heat-shrink)', 'Mesin Industri', 5, 0, 'ACFTA / IJEPA', 0, 11, 2.5, 7.5, 0, '', 'Khusus mesin bekas (bukan baru), wajib izin PI & LS Kemendag.', 0],
                ['hs-62046290', '6204.62.90', 'Celana panjang & pendek wanita dari kapas (garmen/tekstil)', 'Tekstil & Garmen', 25, 0, 'ATIGA (Form D)', 0, 11, 2.5, 7.5, 1, 'Kemendag (PI Tekstil/TPT), LS, SNI (bila bayi)', 'Waspadai aturan BMTP / kuota PI dan pelabuhan masuk khusus barang tertentu.', 0],
                ['hs-33049990', '3304.99.90', 'Produk perawatan kulit / kosmetik lainnya', 'Kosmetik & F&B', 15, 0, 'AKFTA (Form AK)', 0, 11, 2.5, 7.5, 1, 'BPOM (NIE & SKI), LS Kosmetik, Halal', 'Wajib ajukan SKI BPOM sebelum SPPB agar tidak tertahan penumpukan di TPS.', 0],
                ['hs-87089999', '8708.99.99', 'Bagian & aksesori lainnya untuk kendaraan bermotor', 'Otomotif', 10, 0, 'IJEPA / ATIGA', 0, 11, 2.5, 7.5, 0, '', 'Beberapa komponen keselamatan (ban, kaca, velg) wajib SNI tersendiri.', 0],
                ['hs-09011120', '0901.11.20', 'Kopi Arabika biji mentah, tidak disangrai, tidak dihilangkan kafeinnya', 'Ekspor Komoditas', 5, 0, 'Ekspor (BC 3.0)', 0, 0, 0, 0, 1, 'Barantan (Karantina Tumbuhan), SKA Kemendag', 'Contoh komoditas ekspor unggulan; cek persyaratan buyer & bea keluar (bila berlaku).', 0],
                ['hs-94036090', '9403.60.90', 'Perabotan kayu lainnya (furnitur ruang tamu/kantor)', 'Ekspor Manufaktur', 15, 0, 'Ekspor (BC 3.0)', 0, 0, 0, 0, 1, 'KLHK / SVLK (V-Legal)', 'Dokumen V-Legal wajib terhubung ke INSW sebelum NPE dapat diterbitkan.', 0],
            ];
            foreach ($hsSeed as $row) {
                $hsStmt->execute($row);
            }

            // Partners
            $pStmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO partners (id, type, name, pic, phone, email, country, city, npwp, nib, api_type, status_tag, address, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            SQL);
            $partnerSeed = [
                ['prt-imp-1', 'IMPORTIR', 'PT Sinar Baja Mandiri', 'Hendra Wijaya', '+62 812-8890-1122', 'purchasing@sinarbajamandiri.co.id', 'Indonesia', 'Bekasi', '01.482.910.4-407.000', '9120304821928', 'API-P', 'MITA', 'Kawasan Industri Jababeka II Blok RR-12, Cikarang, Bekasi', 'Rutin impor HRC & komponen mesin 4-6 kontainer/bulan via Tanjung Priok.'],
                ['prt-imp-2', 'IMPORTIR', 'CV Lintas Kosmetika Nusantara', 'Nadia Putri', '+62 811-2233-4498', 'ops@lintaskosmetika.id', 'Indonesia', 'Surabaya', '02.774.129.8-604.000', '0220109948271', 'API-U', 'PRIORITAS', 'Jl. Rungkut Industri Raya No. 45, Surabaya', 'Importir produk skincare Korea. Pastikan SKI BPOM & LS terbit sebelum ETA.'],
                ['prt-imp-3', 'IMPORTIR', 'PT Nusantara Kopi Ekspor', 'Dimas Pratama', '+62 813-7700-5541', 'export@nusantarakopi.co.id', 'Indonesia', 'Medan', '03.118.490.2-121.000', '8120201129483', 'API-U', 'REGULER', 'Jl. Krakatau Ujung No. 88, Medan Timur', 'Rutin ekspor Arabika Gayo ke Hamburg & Yokohama via Belawan.'],
                ['prt-sup-1', 'SUPPLIER', 'Shenzhen Huaxing Power Co., Ltd.', 'Mei Lin', '+86 755-8291-0032', 'sales@huaxingpower.cn', 'China', 'Shenzhen', '', '', '', '', 'Baoan Hi-Tech Park Bldg B-7, Shenzhen, Guangdong', 'Terbitkan e-Form E langsung dari CCPIT. Lead time produksi 18 hari.'],
                ['prt-sup-2', 'SUPPLIER', 'K-Derm Labs Inc.', 'Min-Jae Park', '+82 2-558-9021', 'export@kdermlabs.kr', 'Korea Selatan', 'Seoul', '', '', '', '', 'Teheran-ro 312, Gangnam-gu, Seoul', 'Mendukung SKA Form AK & CoA per batch untuk pengajuan SKI BPOM.'],
                ['prt-fwd-1', 'FORWARDER', 'PT Samudra Lintas Logistik', 'Rudi Hartono', '+62 815-9921-4033', 'cs@samudralintas.co.id', 'Indonesia', 'Jakarta Utara', '01.992.340.1-043.000', '', '', '', 'Jl. Yos Sudarso Kav. 24, Sunter Jaya, Tanjung Priok', 'Free time standar 14 hari D/D untuk rute China-Priok (kontrak rate bulanan).'],
            ];
            foreach ($partnerSeed as $row) {
                $pStmt->execute($row);
            }

            // Shipments & Checklists
            $sStmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO shipments (
                    id, direction, doc_type, no_aju, nopen, nopen_date, bl_awb, bl_date,
                    container_no, container_size, mode, vessel_flight, importer_name, counterparty_name,
                    country, pol, pod, incoterm, commodity, hs_code, packages, gross_weight_kg, cbm,
                    currency, cif_value, estimated_duty_idr, billing_code, billing_paid,
                    eta, discharge_date, free_time_days, sppb_npe_date, lane, status, pic, notes,
                    created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?
                )
            SQL);

            $cStmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO checklist_items (id, shipment_id, label, category, required, checked, sort_order)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            SQL);

            $shipmentSeeds = [
                [
                    'data' => ['shp-101', 'import', 'PIB 2.0', "000020-014829-{$todayCompact}-000104", '418920', Format::addDaysIso($today, -2), 'COSU6391827410', Format::addDaysIso($today, -14), 'CSNU7482910', '40HC', 'SEA_FCL', 'COSCO HARMONY / V.042E', 'PT Sinar Baja Mandiri', 'Shenzhen Huaxing Power Co., Ltd.', 'China', 'Shekou, CN (CNSHK)', 'Tanjung Priok, ID (IDTPP)', 'FOB', 'Inverter & Power Supply Industri (120 palet)', '8504.40.90', 120, 14850, 54.6, 'USD', 68400, 149520000, '820261228194820', 0, Format::addDaysIso($today, -5), Format::addDaysIso($today, -5), 7, '', 'KUNING', 'BILLING', 'Andi Saputra', 'Menunggu pembayaran billing & klarifikasi datasheet voltase PFPD. Free time tinggal 2 hari!', Format::addDaysIso($today, -10), $today],
                    'tpl' => 'tpl-bc20-fta',
                    'checked' => 6,
                ],
                [
                    'data' => ['shp-102', 'import', 'PIB 2.0', "000020-027741-{$todayCompact}-000211", '418955', Format::addDaysIso($today, -3), 'HDMUBUS920144', Format::addDaysIso($today, -16), 'HMMU4091822', '20GP', 'SEA_FCL', 'HMM ALGECIRAS / V.011W', 'CV Lintas Kosmetika Nusantara', 'K-Derm Labs Inc.', 'Korea Selatan', 'Busan, KR (KRPUS)', 'Tanjung Perak, ID (IDSUB)', 'CIF', 'Produk Perawatan Kulit & Serum (850 karton)', '3304.99.90', 850, 9200, 23.4, 'USD', 54200, 121840000, '820261226112034', 1, Format::addDaysIso($today, -8), Format::addDaysIso($today, -8), 7, '', 'MERAH', 'INSPECTION', 'Siti Rahma', 'Jalur Merah (cek fisik). Jadwal bahandle besok pagi jam 09:00 di TPS Teluk Lamong. Pastikan SKI BPOM terlampir.', Format::addDaysIso($today, -12), $today],
                    'tpl' => 'tpl-bc20-lartas',
                    'checked' => 5,
                ],
                [
                    'data' => ['shp-103', 'import', 'PIB 2.0', "000020-014829-{$todayCompact}-000309", '', '', 'MAEU260918274', Format::addDaysIso($today, -4), 'MSKU9102837', '40GP', 'SEA_FCL', 'MAERSK EINDHOVEN / V.619S', 'PT Sinar Baja Mandiri', 'Nippon Alloy Trading Ltd.', 'Jepang', 'Yokohama, JP (JPYOK)', 'Tanjung Priok, ID (IDTPP)', 'CFR', 'Hot Rolled Coil / Baja Gulungan (8 coils)', '7208.39.90', 8, 24200, 29.8, 'JPY', 7850000, 238400000, '', 0, Format::addDaysIso($today, 4), '', 14, '', 'BELUM', 'DRAFT', 'Andi Saputra', 'Masih menunggu revisi LS (Laporan Surveyor) & original Form IJEPA dari Tokyo.', Format::addDaysIso($today, -5), $today],
                    'tpl' => 'tpl-bc20-lartas',
                    'checked' => 3,
                ],
                [
                    'data' => ['shp-104', 'export', 'PEB 3.0', "000030-031184-{$todayCompact}-000088", '094412', Format::addDaysIso($today, -1), 'HLCUBEL26128890', Format::addDaysIso($today, 1), 'HLXU8820194', '20GP', 'SEA_FCL', 'HAPAG EXPRESS / V.208N', 'PT Nusantara Kopi Ekspor', 'Hanseatic Coffee Roasters GmbH', 'Jerman', 'Belawan, ID (IDBLW)', 'Hamburg, DE (DEHAM)', 'FOB', 'Biji Kopi Arabika Gayo Grade 1 (320 karung goni)', '0901.11.20', 320, 19200, 26.5, 'EUR', 112000, 0, '', 1, Format::addDaysIso($today, 2), '', 0, Format::addDaysIso($today, -1), 'HIJAU', 'RELEASED', 'Rizky Hidayat', 'NPE sudah terbit. Phytosanitary & Fumigation selesai, tinggal konfirmasi draft B/L.', Format::addDaysIso($today, -7), $today],
                    'tpl' => 'tpl-peb-ekspor',
                    'checked' => 7,
                ],
                [
                    'data' => ['shp-105', 'import', 'PIB 2.0', "000020-014829-{$todayCompact}-000095", '417204', Format::addDaysIso($today, -7), 'OOLU271928374', Format::addDaysIso($today, -20), 'OOLU8812034', '40HC', 'SEA_FCL', 'OOCL INDONESIA / V.104E', 'PT Sinar Baja Mandiri', 'Thai Polymer Corp.', 'Thailand', 'Laem Chabang, TH (THLCH)', 'Tanjung Priok, ID (IDTPP)', 'CIF', 'HDPE Resin Pellet (960 sak)', '3901.20.00', 960, 24000, 48.2, 'USD', 28800, 62560000, '820261221992014', 1, Format::addDaysIso($today, -9), Format::addDaysIso($today, -9), 10, Format::addDaysIso($today, -6), 'MITA_AEO', 'DONE', 'Andi Saputra', 'Pengeluaran lancar via jalur MITA, empty return selesai ke depo Marunda.', Format::addDaysIso($today, -15), Format::addDaysIso($today, -5)],
                    'tpl' => 'tpl-bc20-fta',
                    'checked' => 8,
                ],
                [
                    'data' => ['shp-106', 'import', 'PIB 2.0', "000020-027741-{$todayCompact}-000318", '419102', Format::addDaysIso($today, -1), '126-99182740', Format::addDaysIso($today, -2), 'AIR-LCL', 'AIR', 'AIR', 'GA 875 / HND-CGK', 'PT Sinar Baja Mandiri', 'Tokyo Automation Parts', 'Jepang', 'Haneda, JP (HND)', 'Soekarno-Hatta, ID (CGK)', 'EXW', 'Sparepart Sensor & PCB Mesin Kemasan (6 karton)', '8422.40.00', 6, 84, 0.42, 'JPY', 640000, 9850000, '820261228881203', 1, $today, $today, 3, $today, 'HIJAU', 'RELEASED', 'Siti Rahma', 'Urgent line-down part! Sudah SPPB, armada blind van menuju Cargo Soetta jam 14:00.', Format::addDaysIso($today, -3), $today],
                    'tpl' => 'tpl-bc20-umum',
                    'checked' => 9,
                ],
            ];

            foreach ($shipmentSeeds as $seed) {
                $sStmt->execute($seed['data']);
                $shpId = $seed['data'][0];
                $tpl = Constants::CHECKLIST_TEMPLATES[$seed['tpl']] ?? Constants::CHECKLIST_TEMPLATES['tpl-bc20-umum'];
                foreach ($tpl['items'] as $idx => $item) {
                    $cStmt->execute([
                        "{$shpId}-chk-{$idx}",
                        $shpId,
                        $item['label'],
                        $item['category'],
                        $item['required'] ? 1 : 0,
                        $idx < $seed['checked'] ? 1 : 0,
                        $idx,
                    ]);
                }
            }

            // Isi nama & target closing project bawaan
            $pUpd = $this->pdo->prepare('UPDATE shipments SET project_code = ?, project_name = ?, target_closing_date = ?, closed_at = ? WHERE id = ?');
            $pSeeds = [
                'shp-101' => ['PRJ-2026-101', 'Impor Inverter Shenzhen Batch 04', Format::addDaysIso($today, 2), ''],
                'shp-102' => ['PRJ-2026-102', 'Pengadaan Skincare Korea Q4', Format::addDaysIso($today, 3), ''],
                'shp-103' => ['PRJ-2026-103', 'Impor HRC Baja Yokohama', Format::addDaysIso($today, 10), ''],
                'shp-104' => ['PRJ-2026-104', 'Ekspor Kopi Arabika Hamburg', Format::addDaysIso($today, 4), ''],
                'shp-105' => ['PRJ-2026-105', 'Impor HDPE Resin Thailand', Format::addDaysIso($today, -6), Format::addDaysIso($today, -5)],
                'shp-106' => ['PRJ-2026-106', 'Urgent Sparepart Mesin Haneda', Format::addDaysIso($today, 1), ''],
            ];
            foreach ($pSeeds as $sid => [$pCode, $pName, $pTarget, $pClosed]) {
                $pUpd->execute([$pCode, $pName, $pTarget, $pClosed, $sid]);
            }

            // Saved calculation history seed
            $calcStmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO saved_calculations (id, title, created_at, currency, ndpbm, cif_foreign, total_billing_idr, total_landed_cost_idr, fta_applied, savings_idr)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            SQL);
            $calcStmt->execute([
                'calc-seed-1',
                'Inverter Shenzhen (Form E vs MFN)',
                Format::addDaysIso($today, -2),
                'USD',
                15850,
                68400,
                149520000,
                1252910000,
                1,
                61664000,
            ]);

            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }
}

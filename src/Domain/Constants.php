<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class Constants
{
    public const STATUS_ORDER = [
        'DRAFT',
        'DOC_COMPLETE',
        'SUBMITTED',
        'BILLING',
        'INSPECTION',
        'RELEASED',
        'DONE',
    ];

    public const STATUS_LABELS = [
        'DRAFT' => 'Draft Dokumen',
        'DOC_COMPLETE' => 'Dokumen Lengkap',
        'SUBMITTED' => 'Submit CEISA',
        'BILLING' => 'Kode Billing',
        'INSPECTION' => 'Pemeriksaan',
        'RELEASED' => 'SPPB / NPE',
        'DONE' => 'Closing / Selesai',
    ];

    public const LANE_LABELS = [
        'BELUM' => 'Belum Tetap',
        'HIJAU' => 'Jalur Hijau',
        'KUNING' => 'Jalur Kuning',
        'MERAH' => 'Jalur Merah',
        'MITA_AEO' => 'MITA / AEO',
    ];

    public const DOC_TYPES = ['PIB 2.0', 'BC 2.3', 'BC 1.6', 'PEB 3.0', 'BC 2.5', 'BC 4.0'];
    public const CURRENCIES = ['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW', 'IDR'];
    public const INCOTERMS = ['FOB', 'CIF', 'CFR', 'EXW', 'DAP', 'DDP'];
    public const CONTAINER_SIZES = ['20GP', '40GP', '40HC', 'LCL', 'AIR'];

    public const PARTNER_TYPE_LABELS = [
        'IMPORTIR' => 'Importir / Klien',
        'SUPPLIER' => 'Supplier / Buyer',
        'FORWARDER' => 'Forwarder / Trucking',
        'PPJK_AGENT' => 'Agen PPJK',
    ];

    public const PPN_MODES = [
        'DPP_NILAI_LAIN' => ['nominal' => 0.12, 'multiplier' => 11 / 12, 'label' => 'PPN 12% × DPP 11/12 (efektif 11%)'],
        'PPN_11' => ['nominal' => 0.11, 'multiplier' => 1.0, 'label' => 'PPN 11%'],
        'PPN_12' => ['nominal' => 0.12, 'multiplier' => 1.0, 'label' => 'PPN 12% (Mewah / Penuh)'],
        'BEBAS' => ['nominal' => 0.0, 'multiplier' => 1.0, 'label' => 'PPN Bebas / DTP (0%)'],
    ];

    public const PPH22_MODES = [
        'API_2_5' => ['rate' => 0.025, 'label' => 'API (2,5%)'],
        'NON_API_7_5' => ['rate' => 0.075, 'label' => 'Non-API (7,5%)'],
        'KHUSUS_7_5' => ['rate' => 0.075, 'label' => 'Barang Tertentu (7,5%)'],
        'KHUSUS_10' => ['rate' => 0.10, 'label' => 'Barang Tertentu (10%)'],
        'BEBAS_0' => ['rate' => 0.0, 'label' => 'Bebas / SKB (0%)'],
    ];

    public const CHECKLIST_TEMPLATES = [
        'tpl-bc20-umum' => [
            'name' => 'Impor Umum (PIB BC 2.0)',
            'direction' => 'import',
            'description' => 'Standar kelengkapan dokumen impor PIB BC 2.0 hingga SPPB dan closing.',
            'items' => [
                ['label' => 'Commercial Invoice', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Packing List', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Bill of Lading (B/L) / Air Waybill (AWB)', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Polis / Sertifikat Asuransi', 'category' => 'KEPABEANAN', 'required' => false],
                ['label' => 'Bukti Pembayaran (T/T, L/C, atau Sales Contract)', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'Surat Kuasa PPJK & Copy NIB/NPWP/API', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'SKA / COO (Form E/D/AK/IJEPA/RCEP jika pakai FTA)', 'category' => 'SKA_FTA', 'required' => false],
                ['label' => 'Dokumen Lartas (PI / LS / SKI BPOM / SNI / Karantina)', 'category' => 'LARTAS', 'required' => false],
                ['label' => 'Notice of Arrival (NOA) & Invoice D/O Pelayaran', 'category' => 'LOGISTIK', 'required' => true],
                ['label' => 'Draft PIB CEISA 4.0 (Disetujui Importir)', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'Bukti Bayar Kode Billing (BM, PPN, PPh 22 / NTPN)', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'SPPB & Surat Jalan Pengeluaran Kontainer', 'category' => 'LOGISTIK', 'required' => true],
            ],
        ],
        'tpl-bc20-fta' => [
            'name' => 'Impor Preferensi SKA / FTA (Form E / D / AK / IJEPA)',
            'direction' => 'import',
            'description' => 'Tambahan dokumen wajib agar tarif preferensi Bea Masuk FTA tidak ditolak / terkena notul.',
            'items' => [
                ['label' => 'Commercial Invoice (sesuai nilai di SKA)', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Packing List', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Bill of Lading / Through B/L', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'SKA / COO Asli atau e-COO (Form E/D/AK/IJEPA/RCEP)', 'category' => 'SKA_FTA', 'required' => true],
                ['label' => 'Verifikasi Direct Consignment / Certificate of Non-Manipulation (jika transhipment)', 'category' => 'SKA_FTA', 'required' => false],
                ['label' => 'Cek kesesuaian HS Code 6/8 digit & Third Party Invoicing (kolom 13/10)', 'category' => 'SKA_FTA', 'required' => true],
                ['label' => 'Bukti Transfer Bank / L/C (antisipasi DNP)', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'Surat Kuasa PPJK & Persetujuan Draft PIB', 'category' => 'KEPABEANAN', 'required' => true],
            ],
        ],
        'tpl-bc20-lartas' => [
            'name' => 'Impor Lartas (PI, LS, BPOM, SNI, Karantina)',
            'direction' => 'import',
            'description' => 'Checklist ekstra untuk komoditas larangan & pembatasan sesuai portal INSW.',
            'items' => [
                ['label' => 'Commercial Invoice & Packing List', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'B/L atau AWB', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Persetujuan Impor (PI) Kemendag / Rekomendasi Teknis', 'category' => 'LARTAS', 'required' => true],
                ['label' => 'Laporan Surveyor (LS) dari Sucofindo / KSO SCISI', 'category' => 'LARTAS', 'required' => true],
                ['label' => 'SKI BPOM / SPPT SNI / Sertifikat Postel (sesuai HS)', 'category' => 'LARTAS', 'required' => false],
                ['label' => 'Sertifikat Karantina (Phytosanitary / Health / Vet Cert)', 'category' => 'LARTAS', 'required' => false],
                ['label' => 'Verifikasi Kuota PI & Pelabuhan Masuk Sesuai Izin', 'category' => 'LARTAS', 'required' => true],
                ['label' => 'Bukti Bayar Billing & Draft PIB', 'category' => 'KEPABEANAN', 'required' => true],
            ],
        ],
        'tpl-peb-ekspor' => [
            'name' => 'Ekspor Umum (PEB BC 3.0)',
            'direction' => 'export',
            'description' => 'Kelengkapan dokumen ekspor dari booking kapal hingga terbit NPE dan SKA ekspor.',
            'items' => [
                ['label' => 'Commercial Invoice Ekspor', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Packing List', 'category' => 'WAJIB', 'required' => true],
                ['label' => 'Shipping Instruction (SI) & Booking Confirmation', 'category' => 'LOGISTIK', 'required' => true],
                ['label' => 'VGM (Verified Gross Mass) & Container Seal No.', 'category' => 'LOGISTIK', 'required' => true],
                ['label' => 'Draft PEB BC 3.0 (Cek Kurs & HS Code)', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'Nota Pelayanan Ekspor (NPE)', 'category' => 'KEPABEANAN', 'required' => true],
                ['label' => 'V-Legal / SVLK / Phytosanitary / Health Cert (jika wajib)', 'category' => 'LARTAS', 'required' => false],
                ['label' => 'Draft & Final B/L / AWB', 'category' => 'LOGISTIK', 'required' => true],
                ['label' => 'Pengajuan SKA Ekspor (e-SKA Kemendag)', 'category' => 'SKA_FTA', 'required' => false],
            ],
        ],
    ];

    public const CONTAINER_SPECS = [
        [
            'code' => '20GP',
            'label' => "20' Standard (GP)",
            'inner_dims' => '589 × 235 × 239 cm',
            'practical_cbm' => 28.0,
            'max_cbm' => 33.2,
            'max_payload_kg' => 21700.0,
        ],
        [
            'code' => '40GP',
            'label' => "40' Standard (GP)",
            'inner_dims' => '1203 × 235 × 239 cm',
            'practical_cbm' => 58.0,
            'max_cbm' => 67.7,
            'max_payload_kg' => 26500.0,
        ],
        [
            'code' => '40HC',
            'label' => "40' High Cube (HC)",
            'inner_dims' => '1203 × 235 × 269 cm',
            'practical_cbm' => 68.0,
            'max_cbm' => 76.4,
            'max_payload_kg' => 26300.0,
        ],
    ];
}

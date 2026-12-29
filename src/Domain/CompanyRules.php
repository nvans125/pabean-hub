<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class CompanyRules
{
    public const STAGE_ORDER = [
        'PERSIAPAN',
        'SUBMIT_BC',
        'PROSES_LANJUT',
        'BILLING_PERIKSA',
        'SPPB_BONGKAR',
        'CLOSING',
    ];

    public const LANE_LABELS = [
        'BELUM' => 'Belum Tetap',
        'HIJAU' => 'Jalur Hijau',
        'KUNING' => 'Jalur Kuning',
        'MERAH' => 'Jalur Merah',
        'MITA_AEO' => 'MITA / AEO',
    ];

    public const BC25_LANE_LABELS = [
        'BELUM' => 'Belum Penjaluran',
        'HIJAU' => 'SPPB',
        'KUNING' => 'SPJK',
        'MERAH' => 'SPJM',
    ];

    public static function laneLabel(string $lane, ?string $docType = null): string
    {
        if ($docType === 'BC 2.3' && ($lane === 'HIJAU' || $lane === 'BELUM')) {
            return 'SPPB';
        }
        if ($docType === 'BC 2.5') {
            return self::BC25_LANE_LABELS[$lane] ?? (self::LANE_LABELS[$lane] ?? $lane);
        }
        return self::LANE_LABELS[$lane] ?? $lane;
    }

    public static function normalizeLaneForDoc(string $docType, string $lane): string
    {
        if ($docType === 'BC 2.3') {
            return 'HIJAU';
        }
        return in_array($lane, ['BELUM', 'HIJAU', 'KUNING', 'MERAH', 'MITA_AEO'], true) ? $lane : 'BELUM';
    }

    public static function normalizeIncotermForDoc(string $docType, string $incoterm): string
    {
        if ($docType === 'BC 2.5') {
            return 'CIF';
        }
        return in_array($incoterm, ['FOB', 'CIF', 'CFR', 'EXW', 'DAP', 'DDP'], true) ? $incoterm : 'FOB';
    }

    public static function companies(): array
    {
        return [
            'AA' => [
                'code' => 'AA',
                'name' => 'PT. Artha Adipersada',
                'short_label' => 'AA',
                'default_doc_type' => 'BC 2.3',
                'description' => 'Impor BC 2.3 (Surat Keputusan otomatis terisi) dengan lanjutan BC 2.5 (dokumen LS).',
                'accent_color' => '#0d7377',
                'sort_order' => 1,
            ],
            'AMA' => [
                'code' => 'AMA',
                'name' => 'PT. Agro Mandiri Abadi',
                'short_label' => 'AMA',
                'default_doc_type' => 'BC 2.0',
                'description' => 'Impor BC 2.0 dengan 2 opsi: Lartas SKI atau jalur Karantina (COA, Phyto, Health, Prior).',
                'accent_color' => '#138462',
                'sort_order' => 2,
            ],
            'SIM' => [
                'code' => 'SIM',
                'name' => 'CV. Sarana Inti Maju',
                'short_label' => 'SIM',
                'default_doc_type' => 'BC 2.0',
                'description' => 'Impor BC 2.0 (BL, INVPL, ECOO) serta Lartas DI opsional jika dibutuhkan.',
                'accent_color' => '#1d4ed8',
                'sort_order' => 3,
            ],
        ];
    }

    public static function options(): array
    {
        return [
            'AA_BC23' => [
                'company_code' => 'AA',
                'label' => 'BC 2.3 (Lanjutan BC 2.5 + LS)',
                'doc_type' => 'BC 2.3',
                'hint' => 'Dokumen BL, INVPL, ECOO, dan SURAT KEPUTUSAN (otomatis terisi). Bagian BC 2.5 (LS) tersedia di dalam project.',
                'docs' => [
                    ['group' => 'UTAMA', 'code' => 'BL', 'label' => 'BL (Bill of Lading)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'INVPL', 'label' => 'INVPL (Invoice & Packing List)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'ECOO', 'label' => 'ECOO (e-COO / SKA)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'SURAT_KEPUTUSAN', 'label' => 'SURAT KEPUTUSAN', 'required' => 1, 'needed' => 1, 'checked' => 1, 'auto' => 1],
                    ['group' => 'BC25', 'code' => 'LS', 'label' => 'LS (Laporan Surveyor — untuk BC 2.5)', 'required' => 1, 'needed' => 0, 'checked' => 0, 'auto' => 0],
                ],
            ],
            'AMA_SKI' => [
                'company_code' => 'AMA',
                'label' => 'Opsi 1 — BC 2.0 Lartas SKI',
                'doc_type' => 'BC 2.0',
                'hint' => 'Untuk impor BC 2.0 PT. Agro Mandiri Abadi yang menggunakan lartas SKI.',
                'docs' => [
                    ['group' => 'UTAMA', 'code' => 'BL', 'label' => 'BL (Bill of Lading)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'INVPL', 'label' => 'INVPL (Invoice & Packing List)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'ECOO', 'label' => 'ECOO (e-COO / SKA)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'SKI', 'label' => 'SKI (Surat Keterangan Impor)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                ],
            ],
            'AMA_KARANTINA' => [
                'company_code' => 'AMA',
                'label' => 'Opsi 2 — BC 2.0 Karantina',
                'doc_type' => 'BC 2.0',
                'hint' => 'Untuk impor BC 2.0 PT. Agro Mandiri Abadi yang mengharuskan dokumen karantina lengkap.',
                'docs' => [
                    ['group' => 'UTAMA', 'code' => 'BL', 'label' => 'BL (Bill of Lading)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'INVPL', 'label' => 'INVPL (Invoice & Packing List)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'ECOO', 'label' => 'ECOO (e-COO / SKA)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'COA', 'label' => 'COA (Certificate of Analysis)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'PHYTO', 'label' => 'PHYTO (Phytosanitary Certificate)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'HEALTH', 'label' => 'HEALTH (Health Certificate)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'PRIOR', 'label' => 'PRIOR (Prior Notice)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                ],
            ],
            'SIM_BC20' => [
                'company_code' => 'SIM',
                'label' => 'BC 2.0 (Lartas DI Opsional)',
                'doc_type' => 'BC 2.0',
                'hint' => 'Dokumen BL, INVPL, ECOO wajib. LARTAS DI bisa diaktifkan jika dibutuhkan untuk project ini.',
                'docs' => [
                    ['group' => 'UTAMA', 'code' => 'BL', 'label' => 'BL (Bill of Lading)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'INVPL', 'label' => 'INVPL (Invoice & Packing List)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'ECOO', 'label' => 'ECOO (e-COO / SKA)', 'required' => 1, 'needed' => 1, 'checked' => 0, 'auto' => 0],
                    ['group' => 'UTAMA', 'code' => 'LARTAS_DI', 'label' => 'LARTAS DI (Jika Dibutuhkan)', 'required' => 1, 'needed' => 0, 'checked' => 0, 'auto' => 0],
                ],
            ],
        ];
    }

    public static function optionsForCompany(string $companyCode): array
    {
        return array_filter(
            self::options(),
            static fn(array $opt): bool => $opt['company_code'] === $companyCode
        );
    }

    public static function stageLabels(string $companyCode): array
    {
        if ($companyCode === 'AA') {
            return [
                'PERSIAPAN' => '1. Dok. BC 2.3',
                'SUBMIT_BC' => '2. Submit BC 2.3',
                'PROSES_LANJUT' => '3. Masuk KB/TPB',
                'BILLING_PERIKSA' => '4. BC 2.5 & LS',
                'SPPB_BONGKAR' => '5. SPPB / Keluar',
                'CLOSING' => '6. Closing',
            ];
        }

        return [
            'PERSIAPAN' => '1. Persiapan Dok.',
            'SUBMIT_BC' => '2. Submit BC 2.0',
            'PROSES_LANJUT' => '3. Validasi / Jalur',
            'BILLING_PERIKSA' => '4. Billing & Bayar',
            'SPPB_BONGKAR' => '5. SPPB & Bongkar',
            'CLOSING' => '6. Closing',
        ];
    }

    public static function stageShortLabel(string $companyCode, string $stage): string
    {
        $labels = self::stageLabels($companyCode);
        return $labels[$stage] ?? $stage;
    }

    public static function defaultOptionForCompany(string $companyCode): string
    {
        return match ($companyCode) {
            'AA' => 'AA_BC23',
            'AMA' => 'AMA_SKI',
            'SIM' => 'SIM_BC20',
            default => 'AMA_SKI',
        };
    }

    public static function companyName(string $companyCode): string
    {
        return self::companies()[$companyCode]['name'] ?? $companyCode;
    }
}

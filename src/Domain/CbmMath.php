<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class CbmMath
{
    public const CONTAINERS = [
        '20GP' => ['label' => "20' GP", 'cbm' => 28.0, 'max_kg' => 21700.0],
        '40GP' => ['label' => "40' GP", 'cbm' => 58.0, 'max_kg' => 26700.0],
        '40HC' => ['label' => "40' HC", 'cbm' => 68.0, 'max_kg' => 26500.0],
    ];

    public static function calculate(array $rows): array
    {
        $totalCbm = 0.0;
        $totalKg = 0.0;
        $totalCartons = 0;

        foreach ($rows as $r) {
            $l = max(0.0, (float) ($r['length_cm'] ?? 0));
            $w = max(0.0, (float) ($r['width_cm'] ?? 0));
            $h = max(0.0, (float) ($r['height_cm'] ?? 0));
            $qty = max(0, (int) ($r['qty'] ?? 0));
            $wt = max(0.0, (float) ($r['weight_kg'] ?? 0));
            $totalCbm += ($l * $w * $h * $qty) / 1_000_000.0;
            $totalKg += $wt * $qty;
            $totalCartons += $qty;
        }

        $airVol = ($totalCbm * 1_000_000.0) / 6000.0;
        $seaWm = max($totalCbm, $totalKg / 1000.0);

        $rec = 'Rekomendasi: Sea LCL (volume relatif kecil)';
        if ($totalCbm >= 15 && $totalCbm <= 28 && $totalKg <= 21700) {
            $rec = "Rekomendasi: 1 × 20' GP FCL";
        } elseif ($totalCbm > 28 && $totalCbm <= 58 && $totalKg <= 26700) {
            $rec = "Rekomendasi: 1 × 40' GP FCL";
        } elseif ($totalCbm > 58 && $totalCbm <= 68 && $totalKg <= 26500) {
            $rec = "Rekomendasi: 1 × 40' HC FCL";
        } elseif ($totalCbm > 68 || $totalKg > 26500) {
            $cnt = max((int) ceil($totalCbm / 68.0), (int) ceil($totalKg / 26500.0));
            $rec = "Rekomendasi: {$cnt} × 40' HC FCL";
        }

        $utilization = [];
        foreach (self::CONTAINERS as $key => $spec) {
            $cbmPct = min(999.0, ($totalCbm / $spec['cbm']) * 100.0);
            $kgPct = min(999.0, ($totalKg / $spec['max_kg']) * 100.0);
            $utilization[$key] = [
                'label' => $spec['label'],
                'cbm_pct' => round($cbmPct, 1),
                'kg_pct' => round($kgPct, 1),
                'cbm_cap' => $spec['cbm'],
                'kg_cap' => $spec['max_kg'],
            ];
        }

        return [
            'total_cbm' => round($totalCbm, 3),
            'total_kg' => round($totalKg, 1),
            'total_cartons' => $totalCartons,
            'air_volumetric_kg' => round($airVol, 1),
            'air_chargeable_kg' => round(max($totalKg, $airVol), 1),
            'sea_wm' => round($seaWm, 2),
            'recommendation' => $rec,
            'utilization' => $utilization,
        ];
    }
}

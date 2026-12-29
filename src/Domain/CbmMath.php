<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class CbmMath
{
    public static function calculate(array $rows): array
    {
        $rowMetrics = [];
        $totalCartons = 0;
        $totalCbm = 0.0;
        $totalWeightKg = 0.0;

        foreach ($rows as $row) {
            $qty = max(0, (int) ($row['qty'] ?? 0));
            $l = max(0.0, (float) ($row['length_cm'] ?? 0));
            $w = max(0.0, (float) ($row['width_cm'] ?? 0));
            $h = max(0.0, (float) ($row['height_cm'] ?? 0));
            $wt = max(0.0, (float) ($row['weight_per_carton_kg'] ?? 0));

            $rowCbm = (($l * $w * $h) / 1_000_000.0) * $qty;
            $rowWeight = $wt * $qty;

            $totalCartons += $qty;
            $totalCbm += $rowCbm;
            $totalWeightKg += $rowWeight;

            $rowMetrics[] = [
                'row_cbm' => $rowCbm,
                'row_weight_kg' => $rowWeight,
            ];
        }

        $airVolumetricKg = ($totalCbm * 1_000_000.0) / 6000.0;
        $airChargeableKg = max($totalWeightKg, $airVolumetricKg);
        $seaLclChargeableWm = ($totalCbm == 0.0 && $totalWeightKg == 0.0)
            ? 0.0
            : max(1.0, $totalCbm, $totalWeightKg / 1000.0);

        $containers = [];
        foreach (Constants::CONTAINER_SPECS as $spec) {
            $volFill = ($totalCbm / $spec['practical_cbm']) * 100.0;
            $wtFill = ($totalWeightKg / $spec['max_payload_kg']) * 100.0;
            $byVol = (int) ceil($totalCbm / $spec['practical_cbm']);
            $byWt = (int) ceil($totalWeightKg / $spec['max_payload_kg']);
            $needed = max($byVol, $byWt, ($totalCbm > 0 || $totalWeightKg > 0) ? 1 : 0);
            $fitsSingle = $totalCbm <= $spec['practical_cbm'] && $totalWeightKg <= $spec['max_payload_kg'];

            $containers[] = [
                'spec' => $spec,
                'volume_fill_pct' => $volFill,
                'weight_fill_pct' => $wtFill,
                'containers_needed' => $needed,
                'fits_single' => $fitsSingle,
            ];
        }

        $recommendation = 'Masukkan dimensi karton untuk melihat rekomendasi kontainer.';
        if ($totalCbm > 0 || $totalWeightKg > 0) {
            if ($totalCbm <= 14.0 && $totalWeightKg <= 10000.0) {
                $recommendation = sprintf(
                    'Rekomendasi: Sea LCL (%.2f R/T W/M)%s.',
                    $seaLclChargeableWm,
                    $airChargeableKg <= 150 ? ' atau Air Freight jika mendesak' : ''
                );
            } elseif ($containers[0]['fits_single']) {
                $recommendation = sprintf(
                    "Rekomendasi: 1 × 20' GP (utilisasi ruang %.0f%%, berat %.0f%%).",
                    $containers[0]['volume_fill_pct'],
                    $containers[0]['weight_fill_pct']
                );
            } elseif ($containers[1]['fits_single']) {
                $recommendation = sprintf(
                    "Rekomendasi: 1 × 40' GP (utilisasi ruang %.0f%%, berat %.0f%%).",
                    $containers[1]['volume_fill_pct'],
                    $containers[1]['weight_fill_pct']
                );
            } elseif ($containers[2]['fits_single']) {
                $recommendation = sprintf(
                    "Rekomendasi: 1 × 40' HC (utilisasi ruang %.0f%%, berat %.0f%%).",
                    $containers[2]['volume_fill_pct'],
                    $containers[2]['weight_fill_pct']
                );
            } else {
                $recommendation = sprintf(
                    "Rekomendasi: %d × 40' HC (kapasitas praktis terlampaui untuk 1 kontainer).",
                    $containers[2]['containers_needed']
                );
            }
        }

        return [
            'total_cartons' => $totalCartons,
            'total_cbm' => $totalCbm,
            'total_weight_kg' => $totalWeightKg,
            'air_volumetric_kg' => $airVolumetricKg,
            'air_chargeable_kg' => $airChargeableKg,
            'sea_lcl_chargeable_wm' => $seaLclChargeableWm,
            'containers' => $containers,
            'recommendation' => $recommendation,
            'row_metrics' => $rowMetrics,
        ];
    }
}

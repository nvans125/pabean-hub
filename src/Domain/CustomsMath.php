<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class CustomsMath
{
    /**
     * Pembulatan ke atas ke kelipatan Rp 1.000 sesuai konvensi billing DJBC/CEISA.
     */
    public static function roundUpThousand(float $value): int
    {
        if (!is_finite($value) || $value <= 0.0) {
            return 0;
        }
        return (int) (ceil($value / 1000.0) * 1000);
    }

    /**
     * Hitung Bea Masuk, BMT, Cukai, Nilai Impor, PPN, PPnBM, PPh 22, komparasi MFN vs FTA & Landed Cost.
     */
    public static function calculate(array $input): array
    {
        $incoterm = (string) ($input['incoterm'] ?? 'FOB');
        $ndpbm = max(0.0, (float) ($input['ndpbm'] ?? 0));
        $inlandOrigin = max(0.0, (float) ($input['inland_origin'] ?? 0));
        $freight = max(0.0, (float) ($input['freight'] ?? 0));
        $insurance = max(0.0, (float) ($input['insurance'] ?? 0));
        $autoInsurance = (bool) ($input['auto_insurance'] ?? true);
        $ppnMode = (string) ($input['ppn_mode'] ?? 'DPP_NILAI_LAIN');
        $pph22Mode = (string) ($input['pph22_mode'] ?? 'API_2_5');
        $useFta = (bool) ($input['use_fta'] ?? false);
        $items = is_array($input['items'] ?? null) ? $input['items'] : [];
        $localCharges = is_array($input['local_charges'] ?? null) ? $input['local_charges'] : [];
        $totalUnits = max(1, (int) ($input['total_units'] ?? 1));

        $totalGoodsForeign = 0.0;
        foreach ($items as $item) {
            $totalGoodsForeign += max(0.0, (float) ($item['goods_value'] ?? 0));
        }

        $effectiveInland = 0.0;
        $effectiveFreight = 0.0;
        $effectiveInsurance = 0.0;

        if ($incoterm === 'EXW') {
            $effectiveInland = $inlandOrigin;
            $effectiveFreight = $freight;
            $effectiveInsurance = $autoInsurance
                ? ($totalGoodsForeign + $effectiveInland + $effectiveFreight) * 0.005
                : $insurance;
        } elseif ($incoterm === 'FOB') {
            $effectiveFreight = $freight;
            $effectiveInsurance = $autoInsurance
                ? ($totalGoodsForeign + $effectiveFreight) * 0.005
                : $insurance;
        } elseif ($incoterm === 'CFR') {
            $effectiveInsurance = $autoInsurance ? $totalGoodsForeign * 0.005 : $insurance;
        }

        $cifForeign = $totalGoodsForeign + $effectiveInland + $effectiveFreight + $effectiveInsurance;
        $cifIdr = (int) round($cifForeign * $ndpbm);

        $lines = [];
        $mfnTotals = self::emptyBreakdown();
        $ftaTotals = self::emptyBreakdown();

        foreach ($items as $item) {
            $val = max(0.0, (float) ($item['goods_value'] ?? 0));
            $share = $totalGoodsForeign > 0 ? $val / $totalGoodsForeign : 0.0;
            $allocFreight = ($effectiveInland + $effectiveFreight) * $share;
            $allocIns = $effectiveInsurance * $share;
            $lineCifForeign = $val + $allocFreight + $allocIns;
            $lineCifIdr = (int) round($lineCifForeign * $ndpbm);

            $bmMfnRate = max(0.0, (float) ($item['bm_mfn_rate'] ?? 0));
            $bmFtaRate = max(0.0, (float) ($item['bm_fta_rate'] ?? 0));
            $bmtRate = max(0.0, (float) ($item['bmt_rate'] ?? 0));
            $cukaiIdr = max(0, (int) round((float) ($item['cukai_idr'] ?? 0)));
            $ppnbmRate = max(0.0, (float) ($item['ppnbm_rate'] ?? 0));

            $mfn = self::computeTaxesForLine($lineCifIdr, $bmMfnRate, $bmtRate, $cukaiIdr, $ppnbmRate, $ppnMode, $pph22Mode);
            $fta = self::computeTaxesForLine($lineCifIdr, $bmFtaRate, $bmtRate, $cukaiIdr, $ppnbmRate, $ppnMode, $pph22Mode);

            $mfnTotals = self::addBreakdown($mfnTotals, $mfn);
            $ftaTotals = self::addBreakdown($ftaTotals, $fta);

            $lines[] = [
                'hs_code' => (string) ($item['hs_code'] ?? ''),
                'description' => (string) ($item['description'] ?? ''),
                'goods_value' => $val,
                'cif_foreign' => $lineCifForeign,
                'cif_idr' => $lineCifIdr,
                'mfn' => $mfn,
                'fta' => $fta,
            ];
        }

        $activeTotals = $useFta ? $ftaTotals : $mfnTotals;
        $savingsIdr = max(0, $mfnTotals['total_billing_idr'] - $ftaTotals['total_billing_idr']);

        $localTotalIdr = 0;
        foreach ($localCharges as $lc) {
            $localTotalIdr += max(0, (int) round((float) ($lc['amount_idr'] ?? 0)));
        }

        $totalLandedCostIdr = $cifIdr + $activeTotals['total_billing_idr'] + $localTotalIdr;
        $unitLandedCostIdr = (int) round($totalLandedCostIdr / $totalUnits);
        $effectiveTaxRatePct = $cifIdr > 0 ? ($activeTotals['total_billing_idr'] / $cifIdr) * 100.0 : 0.0;

        return [
            'total_goods_foreign' => $totalGoodsForeign,
            'effective_inland' => $effectiveInland,
            'effective_freight' => $effectiveFreight,
            'effective_insurance' => $effectiveInsurance,
            'cif_foreign' => $cifForeign,
            'cif_idr' => $cifIdr,
            'lines' => $lines,
            'mfn_totals' => $mfnTotals,
            'fta_totals' => $ftaTotals,
            'active_totals' => $activeTotals,
            'savings_idr' => $savingsIdr,
            'local_charges_total_idr' => $localTotalIdr,
            'total_landed_cost_idr' => $totalLandedCostIdr,
            'unit_landed_cost_idr' => $unitLandedCostIdr,
            'effective_tax_rate_pct' => $effectiveTaxRatePct,
        ];
    }

    private static function computeTaxesForLine(
        int $cifIdr,
        float $bmRatePct,
        float $bmtRatePct,
        int $cukaiIdr,
        float $ppnbmRatePct,
        string $ppnMode,
        string $pph22Mode
    ): array {
        $bmIdr = self::roundUpThousand($cifIdr * ($bmRatePct / 100.0));
        $bmtIdr = self::roundUpThousand($cifIdr * ($bmtRatePct / 100.0));
        $nilaiImporIdr = $cifIdr + $bmIdr + $bmtIdr + $cukaiIdr;

        $ppnSpec = Constants::PPN_MODES[$ppnMode] ?? Constants::PPN_MODES['DPP_NILAI_LAIN'];
        $ppnIdr = self::roundUpThousand($nilaiImporIdr * $ppnSpec['multiplier'] * $ppnSpec['nominal']);
        $ppnbmIdr = self::roundUpThousand($nilaiImporIdr * ($ppnbmRatePct / 100.0));

        $pphSpec = Constants::PPH22_MODES[$pph22Mode] ?? Constants::PPH22_MODES['API_2_5'];
        $pph22Idr = self::roundUpThousand($nilaiImporIdr * $pphSpec['rate']);

        return [
            'bm_idr' => $bmIdr,
            'bmt_idr' => $bmtIdr,
            'cukai_idr' => $cukaiIdr,
            'nilai_impor_idr' => $nilaiImporIdr,
            'ppn_idr' => $ppnIdr,
            'ppnbm_idr' => $ppnbmIdr,
            'pph22_idr' => $pph22Idr,
            'total_billing_idr' => $bmIdr + $bmtIdr + $cukaiIdr + $ppnIdr + $ppnbmIdr + $pph22Idr,
        ];
    }

    private static function emptyBreakdown(): array
    {
        return [
            'bm_idr' => 0,
            'bmt_idr' => 0,
            'cukai_idr' => 0,
            'nilai_impor_idr' => 0,
            'ppn_idr' => 0,
            'ppnbm_idr' => 0,
            'pph22_idr' => 0,
            'total_billing_idr' => 0,
        ];
    }

    private static function addBreakdown(array $a, array $b): array
    {
        foreach ($a as $k => $v) {
            $a[$k] = $v + ($b[$k] ?? 0);
        }
        return $a;
    }
}

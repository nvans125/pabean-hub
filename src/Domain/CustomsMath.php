<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class CustomsMath
{
    public static function ceilThousand(float $value): float
    {
        if ($value <= 0) {
            return 0.0;
        }
        return ceil($value / 1000.0) * 1000.0;
    }

    public static function effectivePpnRate(string $mode): float
    {
        return match ($mode) {
            'PPN_11' => 11.0,
            'DPP_NILAI_LAIN' => 12.0 * (11.0 / 12.0),
            'PPN_12' => 12.0,
            default => 0.0,
        };
    }

    public static function pph22Rate(string $mode): float
    {
        return match ($mode) {
            'API_2_5' => 2.5,
            'NON_API_7_5', 'KHUSUS_7_5' => 7.5,
            'KHUSUS_10' => 10.0,
            default => 0.0,
        };
    }

    public static function calculate(array $input): array
    {
        $incoterm = strtoupper((string) ($input['incoterm'] ?? 'FOB'));
        $ndpbm = max(0.0, (float) ($input['ndpbm'] ?? 0));
        $freight = max(0.0, (float) ($input['freight'] ?? 0));
        $inlandOrigin = max(0.0, (float) ($input['inland_origin'] ?? 0));
        $insuranceInput = max(0.0, (float) ($input['insurance'] ?? 0));
        $autoInsurance = !empty($input['auto_insurance']);
        $useFta = !empty($input['use_fta']);
        $ppnRate = self::effectivePpnRate((string) ($input['ppn_mode'] ?? 'DPP_NILAI_LAIN'));
        $pphRate = self::pph22Rate((string) ($input['pph22_mode'] ?? 'API_2_5'));
        $totalUnits = max(1, (int) ($input['total_units'] ?? 1));
        $items = $input['items'] ?? [];
        $localCharges = $input['local_charges'] ?? [];

        $goodsTotal = 0.0;
        foreach ($items as $row) {
            $goodsTotal += max(0.0, (float) ($row['goods_value'] ?? 0));
        }

        $includeInland = $incoterm === 'EXW';
        $includeFreight = in_array($incoterm, ['EXW', 'FOB'], true);
        $includeInsurance = in_array($incoterm, ['EXW', 'FOB', 'CFR'], true);

        $effInland = $includeInland ? $inlandOrigin : 0.0;
        $effFreight = $includeFreight ? $freight : 0.0;
        $effInsurance = $includeInsurance
            ? ($autoInsurance ? ($goodsTotal + $effInland + $effFreight) * 0.005 : $insuranceInput)
            : 0.0;

        $cifForeign = $goodsTotal + $effInland + $effFreight + $effInsurance;
        $cifIdr = $cifForeign * $ndpbm;

        $sumBm = 0.0;
        $sumBmt = 0.0;
        $sumCukai = 0.0;
        $sumPpnbm = 0.0;
        $sumPpn = 0.0;
        $sumPph = 0.0;
        $sumMfnBilling = 0.0;
        $rows = [];

        foreach ($items as $row) {
            $goods = max(0.0, (float) ($row['goods_value'] ?? 0));
            $share = $goodsTotal > 0 ? $goods / $goodsTotal : 0.0;
            $itemCifForeign = $goods + ($effInland + $effFreight + $effInsurance) * $share;
            $itemCifIdr = $itemCifForeign * $ndpbm;

            $bmMfnRate = max(0.0, (float) ($row['bm_mfn'] ?? 0));
            $bmFtaRate = max(0.0, (float) ($row['bm_fta'] ?? $bmMfnRate));
            $bmRate = $useFta ? $bmFtaRate : $bmMfnRate;
            $bmtRate = max(0.0, (float) ($row['bmt'] ?? 0));
            $cukai = max(0.0, (float) ($row['cukai_idr'] ?? 0));
            $ppnbmRate = max(0.0, (float) ($row['ppnbm_rate'] ?? 0));

            $bm = self::ceilThousand($itemCifIdr * ($bmRate / 100.0));
            $bmMfn = self::ceilThousand($itemCifIdr * ($bmMfnRate / 100.0));
            $bmt = self::ceilThousand($itemCifIdr * ($bmtRate / 100.0));
            $nilaiImpor = $itemCifIdr + $bm + $bmt + $cukai;
            $nilaiImporMfn = $itemCifIdr + $bmMfn + $bmt + $cukai;

            $ppn = self::ceilThousand($nilaiImpor * ($ppnRate / 100.0));
            $pph = self::ceilThousand($nilaiImpor * ($pphRate / 100.0));
            $ppnbm = self::ceilThousand($nilaiImpor * ($ppnbmRate / 100.0));

            $mfnPpn = self::ceilThousand($nilaiImporMfn * ($ppnRate / 100.0));
            $mfnPph = self::ceilThousand($nilaiImporMfn * ($pphRate / 100.0));
            $mfnPpnbm = self::ceilThousand($nilaiImporMfn * ($ppnbmRate / 100.0));

            $sumBm += $bm;
            $sumBmt += $bmt;
            $sumCukai += $cukai;
            $sumPpnbm += $ppnbm;
            $sumPpn += $ppn;
            $sumPph += $pph;
            $sumMfnBilling += ($bmMfn + $bmt + $cukai + $mfnPpn + $mfnPph + $mfnPpnbm);

            $rows[] = [
                'hs_code' => (string) ($row['hs_code'] ?? ''),
                'description' => (string) ($row['description'] ?? ''),
                'item_cif_idr' => $itemCifIdr,
                'bm_rate_used' => $bmRate,
                'bm_idr' => $bm,
                'bmt_idr' => $bmt,
                'nilai_impor_idr' => $nilaiImpor,
                'ppn_idr' => $ppn,
                'pph22_idr' => $pph,
                'subtotal_billing_idr' => $bm + $bmt + $cukai + $ppn + $pph + $ppnbm,
            ];
        }

        $localTotal = 0.0;
        foreach ($localCharges as $lc) {
            $localTotal += max(0.0, (float) ($lc['amount_idr'] ?? 0));
        }

        $totalBilling = $sumBm + $sumBmt + $sumCukai + $sumPpnbm + $sumPpn + $sumPph;
        $totalLanded = $cifIdr + $totalBilling + $localTotal;

        return [
            'cif_foreign' => $cifForeign,
            'cif_idr' => $cifIdr,
            'effective_inland' => $effInland,
            'effective_freight' => $effFreight,
            'effective_insurance' => $effInsurance,
            'total_bm_idr' => $sumBm,
            'total_bmt_idr' => $sumBmt,
            'total_cukai_idr' => $sumCukai,
            'total_ppnbm_idr' => $sumPpnbm,
            'total_ppn_idr' => $sumPpn,
            'total_pph22_idr' => $sumPph,
            'total_billing_idr' => $totalBilling,
            'total_local_charges_idr' => $localTotal,
            'total_landed_cost_idr' => $totalLanded,
            'landed_per_unit_idr' => $totalLanded / $totalUnits,
            'mfn_billing_idr' => $sumMfnBilling,
            'fta_savings_idr' => max(0.0, $sumMfnBilling - $totalBilling),
            'rows' => $rows,
        ];
    }
}

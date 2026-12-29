import type { CalcItemRow, Incoterm, LocalCharge, Pph22Mode, PpnMode } from '../types/exim';

export interface CustomsCalcInput {
  incoterm: Incoterm;
  ndpbm: number;
  inlandOrigin: number;
  freight: number;
  insurance: number;
  autoInsurance: boolean;
  ppnMode: PpnMode;
  pph22Mode: Pph22Mode;
  useFta: boolean;
  items: CalcItemRow[];
  localCharges: LocalCharge[];
  totalUnits: number;
}

export interface TaxBreakdown {
  bmIdr: number;
  bmtIdr: number;
  cukaiIdr: number;
  nilaiImporIdr: number;
  ppnIdr: number;
  ppnbmIdr: number;
  pph22Idr: number;
  totalBillingIdr: number;
}

export interface LineCalcResult {
  id: string;
  hsCode: string;
  description: string;
  goodsValue: number;
  allocatedFreight: number;
  allocatedInsurance: number;
  cifForeign: number;
  cifIdr: number;
  mfn: TaxBreakdown;
  fta: TaxBreakdown;
}

export interface CustomsCalcResult {
  totalGoodsForeign: number;
  effectiveInland: number;
  effectiveFreight: number;
  effectiveInsurance: number;
  cifForeign: number;
  cifIdr: number;
  lines: LineCalcResult[];
  mfnTotals: TaxBreakdown;
  ftaTotals: TaxBreakdown;
  activeTotals: TaxBreakdown;
  savingsIdr: number;
  localChargesTotalIdr: number;
  totalLandedCostIdr: number;
  unitLandedCostIdr: number;
  effectiveTaxRatePct: number;
}

/**
 * Pembulatan ke atas ke kelipatan Rp 1.000 sesuai konvensi billing DJBC/CEISA.
 */
export function roundUpThousand(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value / 1000) * 1000;
}

export function getPpnRate(mode: PpnMode): { nominalRate: number; dppMultiplier: number; label: string } {
  switch (mode) {
    case 'PPN_11':
      return { nominalRate: 0.11, dppMultiplier: 1, label: 'PPN 11%' };
    case 'DPP_NILAI_LAIN':
      return { nominalRate: 0.12, dppMultiplier: 11 / 12, label: 'PPN 12% × DPP 11/12 (efektif 11%)' };
    case 'PPN_12':
      return { nominalRate: 0.12, dppMultiplier: 1, label: 'PPN 12% (Mewah / Penuh)' };
    case 'BEBAS':
      return { nominalRate: 0, dppMultiplier: 1, label: 'PPN Bebas / DTP (0%)' };
  }
}

export function getPph22Rate(mode: Pph22Mode): { rate: number; label: string } {
  switch (mode) {
    case 'API_2_5':
      return { rate: 0.025, label: 'API (2,5%)' };
    case 'NON_API_7_5':
      return { rate: 0.075, label: 'Non-API (7,5%)' };
    case 'KHUSUS_7_5':
      return { rate: 0.075, label: 'Barang Tertentu (7,5%)' };
    case 'KHUSUS_10':
      return { rate: 0.1, label: 'Barang Tertentu (10%)' };
    case 'BEBAS_0':
      return { rate: 0, label: 'Bebas / SKB (0%)' };
  }
}

function computeTaxesForLine(
  cifIdr: number,
  bmRatePct: number,
  bmtRatePct: number,
  cukaiIdr: number,
  ppnbmRatePct: number,
  ppnMode: PpnMode,
  pph22Mode: Pph22Mode
): TaxBreakdown {
  const bmIdr = roundUpThousand(cifIdr * (Math.max(0, bmRatePct) / 100));
  const bmtIdr = roundUpThousand(cifIdr * (Math.max(0, bmtRatePct) / 100));
  const safeCukai = Math.max(0, Math.round(cukaiIdr));
  const nilaiImporIdr = Math.round(cifIdr) + bmIdr + bmtIdr + safeCukai;

  const ppnSpec = getPpnRate(ppnMode);
  const ppnIdr = roundUpThousand(nilaiImporIdr * ppnSpec.dppMultiplier * ppnSpec.nominalRate);
  const ppnbmIdr = roundUpThousand(nilaiImporIdr * (Math.max(0, ppnbmRatePct) / 100));

  const pphSpec = getPph22Rate(pph22Mode);
  const pph22Idr = roundUpThousand(nilaiImporIdr * pphSpec.rate);

  const totalBillingIdr = bmIdr + bmtIdr + safeCukai + ppnIdr + ppnbmIdr + pph22Idr;

  return {
    bmIdr,
    bmtIdr,
    cukaiIdr: safeCukai,
    nilaiImporIdr,
    ppnIdr,
    ppnbmIdr,
    pph22Idr,
    totalBillingIdr,
  };
}

function sumBreakdowns(list: TaxBreakdown[]): TaxBreakdown {
  return list.reduce<TaxBreakdown>(
    (acc, item) => ({
      bmIdr: acc.bmIdr + item.bmIdr,
      bmtIdr: acc.bmtIdr + item.bmtIdr,
      cukaiIdr: acc.cukaiIdr + item.cukaiIdr,
      nilaiImporIdr: acc.nilaiImporIdr + item.nilaiImporIdr,
      ppnIdr: acc.ppnIdr + item.ppnIdr,
      ppnbmIdr: acc.ppnbmIdr + item.ppnbmIdr,
      pph22Idr: acc.pph22Idr + item.pph22Idr,
      totalBillingIdr: acc.totalBillingIdr + item.totalBillingIdr,
    }),
    {
      bmIdr: 0,
      bmtIdr: 0,
      cukaiIdr: 0,
      nilaiImporIdr: 0,
      ppnIdr: 0,
      ppnbmIdr: 0,
      pph22Idr: 0,
      totalBillingIdr: 0,
    }
  );
}

export function calculateCustomsDuty(input: CustomsCalcInput): CustomsCalcResult {
  const safeNdpbm = Math.max(0, input.ndpbm);
  const safeItems = input.items.length > 0 ? input.items : [];
  const totalGoodsForeign = safeItems.reduce((sum, item) => sum + Math.max(0, item.goodsValue), 0);

  let effectiveInland = 0;
  let effectiveFreight = 0;
  let effectiveInsurance = 0;

  if (input.incoterm === 'EXW') {
    effectiveInland = Math.max(0, input.inlandOrigin);
    effectiveFreight = Math.max(0, input.freight);
    effectiveInsurance = input.autoInsurance
      ? (totalGoodsForeign + effectiveInland + effectiveFreight) * 0.005
      : Math.max(0, input.insurance);
  } else if (input.incoterm === 'FOB') {
    effectiveFreight = Math.max(0, input.freight);
    effectiveInsurance = input.autoInsurance
      ? (totalGoodsForeign + effectiveFreight) * 0.005
      : Math.max(0, input.insurance);
  } else if (input.incoterm === 'CFR') {
    effectiveInsurance = input.autoInsurance
      ? totalGoodsForeign * 0.005
      : Math.max(0, input.insurance);
  }

  const totalAdditions = effectiveInland + effectiveFreight + effectiveInsurance;
  const cifForeign = totalGoodsForeign + totalAdditions;
  const cifIdr = Math.round(cifForeign * safeNdpbm);

  const lines: LineCalcResult[] = safeItems.map((item) => {
    const val = Math.max(0, item.goodsValue);
    const share = totalGoodsForeign > 0 ? val / totalGoodsForeign : 0;
    const allocatedFreight = (effectiveInland + effectiveFreight) * share;
    const allocatedInsurance = effectiveInsurance * share;
    const lineCifForeign = val + allocatedFreight + allocatedInsurance;
    const lineCifIdr = Math.round(lineCifForeign * safeNdpbm);

    return {
      id: item.id,
      hsCode: item.hsCode,
      description: item.description,
      goodsValue: val,
      allocatedFreight,
      allocatedInsurance,
      cifForeign: lineCifForeign,
      cifIdr: lineCifIdr,
      mfn: computeTaxesForLine(
        lineCifIdr,
        item.bmMfnRate,
        item.bmtRate,
        item.cukaiIdr,
        item.ppnbmRate,
        input.ppnMode,
        input.pph22Mode
      ),
      fta: computeTaxesForLine(
        lineCifIdr,
        item.bmFtaRate,
        item.bmtRate,
        item.cukaiIdr,
        item.ppnbmRate,
        input.ppnMode,
        input.pph22Mode
      ),
    };
  });

  const mfnTotals = sumBreakdowns(lines.map((l) => l.mfn));
  const ftaTotals = sumBreakdowns(lines.map((l) => l.fta));
  const activeTotals = input.useFta ? ftaTotals : mfnTotals;
  const savingsIdr = Math.max(0, mfnTotals.totalBillingIdr - ftaTotals.totalBillingIdr);

  const localChargesTotalIdr = input.localCharges.reduce(
    (sum, c) => sum + Math.max(0, Math.round(c.amountIdr)),
    0
  );
  const totalLandedCostIdr = cifIdr + activeTotals.totalBillingIdr + localChargesTotalIdr;
  const safeUnits = input.totalUnits > 0 ? input.totalUnits : 1;
  const unitLandedCostIdr = Math.round(totalLandedCostIdr / safeUnits);
  const effectiveTaxRatePct = cifIdr > 0 ? (activeTotals.totalBillingIdr / cifIdr) * 100 : 0;

  return {
    totalGoodsForeign,
    effectiveInland,
    effectiveFreight,
    effectiveInsurance,
    cifForeign,
    cifIdr,
    lines,
    mfnTotals,
    ftaTotals,
    activeTotals,
    savingsIdr,
    localChargesTotalIdr,
    totalLandedCostIdr,
    unitLandedCostIdr,
    effectiveTaxRatePct,
  };
}
